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
 *
 * TIẾNG THẬT + NHẠC NỀN (FARM MATCH, anh 02/11)
 * ---------------------------------------------
 * 12 tiếng ElevenLabs (ZPS Media, mỗi tiếng một take) + một bài nhạc đồng quê 96 BPM, cắt / nén bằng
 * tools/rm_sound.py -> res/RoyalMatch/snd/. Chỉ khoảnh khắc người chơi CẢM mới là file (ăn, đồ đặc biệt, vỡ rơm,
 * thu vật, xu, xáo bàn, đổi chỗ, thắng, thua); tiếng vụn (tap, drop, click, bad, denied, tick, warn) vẫn sóng tự
 * sinh. Thang ăn giữ nguyên ý trên: một tiếng quả vỡ nâng cao độ thành 6 bậc ngũ cung (s_match0..5). Nhạc lặp
 * liền bằng hai bản hoà nhau ở chỗ nối — xem mục NHẠC NỀN dưới.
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

        // Còn ≤ 5 lượt (FARM MATCH): TÍCH TẮC đồng hồ — "tích" cao, "tắc" trầm hơn, gõ khô
        // và khẽ; kêu một lần sau mỗi nước đi để giục mà không chói.
        tick: function () {
            return _concat([_mix(_noise(0.025, 0.10, 0.8), _tri(1900, 0.03, 0.09)), _silence(0.11),
                            _mix(_noise(0.025, 0.09, 0.8), _tri(1400, 0.03, 0.08))]);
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

    // ── tiếng thật (res/RoyalMatch/snd, tools/rm_sound.py) ───
    var SND_DIR = 'res/RoyalMatch/snd/';
    // số bản của mỗi tiếng: match = 6 bậc dây chuyền, swap = 3 bản lệch cao độ nhẹ (chọn ngẫu nhiên cho đỡ nhàm)
    var FILES = { match: 6, swap: 3, rocket: 1, tnt: 1, ball: 1, prop: 1, crack: 1, collect: 1, coin: 1,
                  shuffle: 1, win: 1, lose: 1 };

    function _file(name, i) { return SND_DIR + 's_' + name + (FILES[name] > 1 ? i : '') + '.ogg'; }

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
        // file < 128 KB: AudioEngine giải mã sẵn ra PCM -> phát không trễ, không khựng luồng GL lần đầu
        for (var fn in FILES) {
            if (!FILES.hasOwnProperty(fn)) continue;
            for (var fi = 0; fi < FILES[fn]; fi++) {
                try { cc.audioEngine.preloadEffect(_file(fn, fi)); } catch (e) {}
            }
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

    /** Tiếng có file thì phát file (bản i; thiếu i thì ngẫu nhiên), web / chưa sẵn thì sóng tự sinh `synth`. */
    function _playFile(name, i, synth) {
        if (!isNative || !_ready) { _play(synth || name); return; }
        var n = FILES[name] || 1;
        if (i === undefined) i = Math.floor(Math.random() * n);
        try { cc.audioEngine.playEffect(_file(name, Math.min(n - 1, Math.max(0, i))), false); } catch (e) {}
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Anh 02/11: "80s và phải loop mượt mà, không khựng ở đoạn loop".
     *
     * m_farm.ogg = vòng M_LOOP giây (32 ô nhịp ở 96 BPM, điểm A / B tìm bằng phổ + sóng) + 1,5 s nhạc thật nối sau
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
    var M_PATH = SND_DIR + 'm_farm.ogg';
    var M_LOOP = 2560292 / 32000;         // rm_sound.py in "vòng ... (mẫu 2560292)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc nên chỗ hoà [p, p + M_XF] rơi vào quãng lặng 0,12-0,37 s
    // sau A (giữa nốt 0,06 và 0,38 s, thấp hơn ~12 dB) — lệch resume vài chục ms giữa hai nốt khó nghe hơn hẳn trên phách
    var M_PREP = 3.0, M_WARM = 0.20, M_XF = 0.12;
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
            cc.log('RMSound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st +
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
                cc.log('RMSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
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
            _playFile('match', lv, 'match' + lv);
        },

        playDrop: function () {
            var t = Date.now();
            if (t - _lastDrop < 45) return;
            _lastDrop = t;
            _play('drop');
        },

        playSwap:    function () { _playFile('swap');    },
        playBad:     function () { _play('bad');     },
        playRocket:  function () { _playFile('rocket');  },
        playTnt:     function () { _playFile('tnt');     },
        playBall:    function () { _playFile('ball');    },
        playProp:    function () { _playFile('prop');    },
        playCrack:   function () { _playFile('crack');   },
        playCollect: function () { _playFile('collect'); },
        playCoin:    function () { _playFile('coin');    },
        playClick:   function () { _play('click');   },
        playDenied:  function () { _play('denied');  },
        playShuffle: function () { _playFile('shuffle'); },
        // thắng / thua: hạ nhạc ~3 s cho tiếng kết nổi lên
        playWin:     function () { _m.duckTo = Date.now() + 3000; _playFile('win');  },
        playLose:    function () { _m.duckTo = Date.now() + 3000; _playFile('lose'); },
        playWarn:    function () { _play('warn');    },
        playTick:    function () { _play('tick');    },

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
            // Hai hiệu ứng trước đây CÂM: cánh quạt đáp xuống nổ, và hai cầu sáng
            // nhập nhau (to nhất game) — mượn tiếng nổ có sẵn.
            else if (t === 'propHit') this.playCrack();
            else if (t === 'ballball') { this.playBall(); this.playTnt(); }
        },

        /** Nhạc nền: sảnh / bảng màn 0,38, trong ván 0,5 (RoyalMatchLobby / RoyalMatchGameLayer onEnter). */
        music: function (vol) { _music(vol); },

        /**
         * RoyalMatchGameScene onEnter / onExit. Đổi màn trong game là runScene cảnh mới cùng lớp (onExit cũ rồi onEnter
         * mới); hết một nhịp mà không còn cảnh Farm Match nào thì đã ra portal -> tắt nhạc ngay.
         */
        sceneEnter: function () { _m.scenes++; },
        sceneExit: function () {
            _m.scenes--;
            setTimeout(function () { if (_m.scenes <= 0) { _m.scenes = 0; _m.want = 0; _mStop(); } }, 0);
        },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
