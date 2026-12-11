/**
 * StackSoundEngine.js
 * Tiếng 8-bit cho Stack Tower — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * Khung bám nguyên BlockBlastSoundEngine/BrickQuestSoundEngine: IIFE, 22050 Hz
 * mono, bộ mã WAV viết tay, primitive _square/_sine/_sweep/_noise/_tri/_silence/
 * _concat/_mix, đường native ghi .wav ra thư mục ghi được rồi preloadEffect,
 * đường web dựng AudioBuffer.
 *
 * Cái riêng của game NÀY, và nó quyết định gần như cả file:
 *
 *  • Bản gốc dùng ĐÚNG MỘT tiếng cho mọi cú đặt, và cao độ của tiếng ấy đi lên
 *    theo chuỗi đặt khít rồi rơi về đáy khi trượt. Đó không phải trang trí:
 *    người chơi nhìn khối đang bay chứ không nhìn con số combo trên HUD, nên
 *    TAI là kênh duy nhất báo "chuỗi đang dài ra". Vì thế ở đây tiếng đặt khít
 *    có 8 bậc — đúng bằng GameController.ComboMaxCount = 8 của bản gốc.
 *
 *  • Đặt TRƯỢT (bị xén) và đặt KHÍT phải nghe khác hẳn nhau ngay từ 30 ms đầu.
 *    Trượt là tiếng gỗ cụp đục, khít là tiếng chuông trong. Nếu hai tiếng gần
 *    nhau thì cả cơ chế combo mất kênh phản hồi.
 *
 * TIẾNG THẬT + NHẠC NỀN (BÁNH NGỌT, anh 02/11): 9 tiếng ElevenLabs (ZPS Media, mỗi tiếng một take) + một bài tiệm
 * bánh 96 BPM, cắt / nén bằng tools/stk_sound.py -> res/Stack/snd/. Mọi tiếng đều có file; đặt khít = MỘT tiếng kem +
 * chuông nâng cao độ thành 8 bậc ngũ cung (s_perfect0..7) — giữ nguyên cơ chế trên; đặt trượt = nhát dao cắt bông lan
 * (khác hẳn từ đầu). Sóng tự sinh chỉ còn cho web / lúc file chưa sẵn. Nhạc lặp liền bằng hai bản hoà nhau ở chỗ
 * nối — xem mục NHẠC NỀN.
 */
var StackSoundEngine = (function () {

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

        // Đặt trúng nhưng bị xén. Tiếng gỗ cụp: sóng vuông trầm rất ngắn trộn
        // một nhúm nhiễu. Đây là tiếng phát nhiều nhất của game nên phải chắc
        // mà không vang — vang thì tới tầng 30 là màn hình ù tiếng.
        cut: function () {
            return _mix(_square(140, 0.05, 0.15, true), _noise(0.035, 0.08));
        },

        // Mảnh bị xén rơi xuống vực. Quét xuống dài, khẽ — nó là hậu cảnh của
        // tiếng cut chứ không được át tiếng cut.
        drop: function () {
            return _mix(_sweep(420, 90, 0.28, 0.09), _noise(0.10, 0.04));
        },

        // Trượt hẳn, cả khối rơi: cùng chất với drop nhưng dày và dài gấp đôi,
        // để tai biết ngay đây là "hỏng" chứ không phải "xén".
        miss: function () {
            return _mix(_sweep(300, 60, 0.45, 0.17), _noise(0.22, 0.09));
        },

        // Bốn nốt tụt dần — cùng khuôn với Brick Quest / Block Rush / Galaxy
        // Wing. Bốn game trong cùng một app thì tiếng thua nên nhận ra được là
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

        // Khối nở to trở lại sau chuỗi khít dài. Quét NGƯỢC LÊN — mọi tiếng
        // khác trong game đi xuống, nên đi lên đọc ra ngay là "được thêm".
        grow: function () {
            return _mix(_sweep(260, 820, 0.18, 0.14), _noise(0.04, 0.04));
        }
    };

    /**
     * Tám bậc cao độ cho tiếng ĐẶT KHÍT, đi theo độ dài chuỗi.
     *
     * Tám đúng bằng GameController.ComboMaxCount = 8 của bản gốc, không phải
     * con số chọn cho vừa mắt.
     *
     * Ngũ cung trưởng nối hai quãng tám (C-D-E-G-A-C-D-E): bậc nào ghép bậc nào
     * cũng không ra quãng nghịch, nên một chuỗi 8 lượt liên tiếp nghe ra giai
     * điệu đi lên chứ không thành tiếng động. Đây là chỗ tai biết trước mắt.
     *
     * Trộn thêm bội âm bậc hai ở âm lượng 0,06 để tiếng "trong" hẳn, tách bạch
     * với tiếng gỗ cụp của nhánh bị xén.
     */
    var STK_PERFECT_FREQS = [523, 587, 659, 784, 880, 1047, 1175, 1319];
    var STK_PERFECT_COUNT = STK_PERFECT_FREQS.length;

    function _makePerfect(freq) {
        return function () {
            return _mix(_tri(freq, 0.14, 0.18), _tri(freq * 2, 0.09, 0.06));
        };
    }
    for (var ci = 0; ci < STK_PERFECT_COUNT; ci++) {
        _defs['perfect' + ci] = _makePerfect(STK_PERFECT_FREQS[ci]);
    }

    // ── TIẾNG THẬT (res/Stack/snd, tools/stk_sound.py) ───────
    var SND_DIR = 'res/Stack/snd/';
    // số bản: perfect = 8 bậc chuỗi khít; cut / drop = 3 bản lệch cao độ nhẹ, chọn ngẫu nhiên cho đỡ nhàm
    var FILES = { perfect: 8, cut: 3, drop: 3, miss: 1, gameOver: 1, start: 1, best: 1, coin: 1, grow: 1 };

    function _file(name, i) { return SND_DIR + 's_' + name + (FILES[name] > 1 ? i : '') + '.ogg'; }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'stacktower_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}
        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'stk_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('StackSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        // file < 128 KB: AudioEngine giải mã sẵn ra PCM -> phát không trễ, không khựng luồng GL lần đầu
        for (var fn in FILES) {
            if (!FILES.hasOwnProperty(fn)) continue;
            for (var fi = 0; fi < FILES[fn]; fi++) {
                try { cc.audioEngine.preloadEffect(_file(fn, fi)); } catch (e) {}
            }
        }
        _ready = true;
        cc.log('StackSound: native audio ready, dir=' + dir);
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
     * Anh 02/11: "80s và phải loop mượt mà, không khựng ở đoạn loop". Cùng bộ lặp với RoyalMatchSound (Farm Match).
     *
     * m_bakery.ogg = vòng M_LOOP giây (32 ô nhịp ở 96 BPM, điểm A / B tìm bằng phổ + sóng) + 1,5 s nhạc thật nối sau
     * B. Không dùng play2d(.., loop = true): trên Android đó là OpenSL URI player -> MediaPlayer.setLooping, hết
     * file mới tua về 0 và giải mã lại, chỗ nối hở một quãng. Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc M_LOOP: mở bản `nxt` âm lượng 0, cho chạy tới vị trí M_WARM
     *     trong nhạc (bộ giải mã đã ấm) rồi dừng, nhớ vị trí p của nó;
     *  2. cur tới M_LOOP + p - lat: resume nxt — từ đây hai bản phát cùng một chỗ trong nhạc (đuôi sau B giống
     *     đầu vòng A); trong M_XF giây hạ cur, nâng nxt (cùng pha nên hoà tuyến tính), xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy: lệch = (t_cur - M_LOOP) - t_nxt, trung vị các khung 60-180 ms
     *     sau resume, mỗi vòng học tối đa 30 ms (lệch lớn thường là sự cố một lần).
     * Pie64 02/11: không hở lần nào; lệch -1 / -8 / -4 ms (Farm Match), ±20-30 ms có lúc (bước bộ trộn máy ảo).
     * ĐÃ THỬ canh lại (pause nxt rồi resume lần nữa khi lệch > 12 ms): lần resume thứ hai trễ thêm 40-60 ms mỗi
     * lần (-23 -> +38 -> +65 ms) — đừng làm lại.
     * Không có jsb.AudioEngine (web / test): cc.audioEngine.playMusic(.., true).
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PATH = SND_DIR + 'm_bakery.ogg';
    var M_LOOP = 2560118 / 32000;         // stk_sound.py in "vòng ... (mẫu 2560118)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc nên chỗ hoà [p, p + M_XF] rơi vào đuôi tắt dần của nốt 0,22 s
    // (trước nốt kế 0,55 s) — lệch resume vài chục ms giữa hai nốt khó nghe hơn hẳn trên phách
    var M_PREP = 3.0, M_WARM = 0.40, M_XF = 0.12;
    var _m = { want: 0, lv: 0, dk: 1, duckTo: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0,
               ds: [], meas: false, last: 0, tc: 0, dt: 1 / 60, iv: null, fb: false, scenes: 0 };

    // độ bù đã học lưu theo máy (chung mọi game casual: cùng đường âm thanh) -> lần mở sau vòng nối đầu đã chuẩn
    var LAT_KEY = 'casual_music_lat2';     // 2: bỏ số học từ lần thử canh lại (hỏng)
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) {}

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) {} } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) {} } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        // âm lượng: lv tiến về want (vào / ra ~0,4 s), dk = hạ nhạc lúc tiếng thắng / thua kêu
        var dk = now < _m.duckTo ? 0.3 : 1;
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        _m.dk += Math.max(-dt * 4, Math.min(dt * 1.5, dk - _m.dk));
        var v = _m.lv * _m.dk;
        if (_m.want <= 0 && _m.lv <= 0.001) { _mStop(); return; }

        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('StackSound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st +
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
                // hết chỗ (24 bản AudioEngine) thì play2d trả -1: thử lại khung sau, đừng nối với bản không có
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
                cc.log('StackSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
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
        _m.cur = _m.nxt = -1; _m.st = 0; _m.lv = 0; _m.last = 0; _m.tc = 0;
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
         * combo = số lần đặt khít liên tiếp, ĐÃ tính cả lần này (1 = lần đầu).
         * Kẹp ở bậc cao nhất: bản gốc cũng kẹp ở 8 (ComboMaxCount).
         */
        playPerfect: function (combo) {
            var lv = (combo || 1) - 1;
            if (lv < 0) lv = 0;
            if (lv > STK_PERFECT_COUNT - 1) lv = STK_PERFECT_COUNT - 1;
            _playFile('perfect', lv, 'perfect' + lv);
        },

        playCut:      function () { _playFile('cut');      },
        playDrop:     function () { _playFile('drop');     },
        playMiss:     function () { _playFile('miss');     },
        // thua / kỷ lục: hạ nhạc ~3 s cho tiếng kết nổi lên
        playGameOver: function () { _m.duckTo = Date.now() + 3000; _playFile('gameOver'); },
        playStart:    function () { _playFile('start');    },
        playBest:     function () { _m.duckTo = Date.now() + 3000; _playFile('best'); },
        playCoin:     function () { _playFile('coin');     },
        playGrow:     function () { _playFile('grow');     },

        /** Nhạc nền: sảnh 0,38, trong ván 0,5 (StackLobby / StackGameLayer onEnter); 0 = tắt dần. */
        music: function (vol) { _music(vol); },
        /** StackGameScene.onExit: rời game thì tắt ngay (sảnh và ván cùng một cảnh, không runScene ở giữa). */
        stopMusic: function () { _m.want = 0; _mStop(); },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
