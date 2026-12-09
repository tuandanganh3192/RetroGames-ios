/**
 * Lines7SoundEngine.js
 * Tiếng cho 7x7 Lines — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * Khung bám theo BrickQuestSoundEngine: IIFE, 22050 Hz mono, bộ mã WAV viết tay,
 * primitive _square/_sine/_sweep/_noise/_tri/_silence/_concat/_mix, đường native
 * ghi .wav ra thư mục ghi được rồi preloadEffect, đường web dựng AudioBuffer.
 *
 * NHƯNG bài toán ở đây NGƯỢC HẲN Brick Quest, nên đừng bê nguyên các con số của
 * file kia sang. Brick Quest có 30 quả bóng nảy cùng lúc, vài trăm tiếng mỗi lượt,
 * nên mọi thứ phải cực ngắn, cực khẽ và phải có cửa sổ chặn. 7x7 Lines là game
 * lượt: một nước đi sinh nhiều nhất BỐN tiếng (chọn, trượt, ăn, thả bóng mới), và
 * giữa hai nước luôn có ít nhất một giây người chơi ngồi nghĩ. Hệ quả:
 *
 *  • Tiếng được dài và dày hơn hẳn (80-400 ms thay vì dưới 40 ms). Không có gì
 *    chồng lên nó cả, ngắn quá thì nghe cụt và rẻ tiền.
 *
 *  • Không cần cửa sổ chặn cho tiếng nào, trừ 'select' — chỉ mình nó là thứ người
 *    chơi có thể bấm liên tiếp thật nhanh khi đang phân vân chọn viên nào.
 *
 *  • Tiếng ĂN đi theo bậc combo. Combo là cơ chế sâu nhất của game (điểm nhân
 *    (combo+1)) nhưng trên màn hình nó chỉ là một con số nhỏ; đưa nó vào cao độ
 *    là cách duy nhất người chơi CẢM được chuỗi đang dài ra mà không phải đọc số.
 *    Mô phỏng cho combo cao nhất là 5, nên thang sáu bậc phủ trọn mọi ván.
 *
 * TIẾNG THẬT + NHẠC NỀN (LINES7 MINIMAL MATTE, anh 02/11)
 * -------------------------------------------------------
 * Một bài điện tử nhẹ 96 BPM (electric piano, synth bass, trống mỏng) + 2 tiếng ElevenLabs (ZPS Media) cắt / nén bằng
 * tools/l7_sound.py -> res/Lines7/snd/. Ăn hàng: MỘT tiếng chuông bóng vỡ nâng cao độ thành đúng 6 bậc trên
 * (s_clear0..5); kỷ lục: s_best. 03/11 (anh: "Làm nốt lines 7 đi nhé"): 12 tiếng còn lại cũng thành file thật
 * (s_select ... s_sweep, xem FILES); sóng tự sinh _defs chỉ còn cho bản web (không có cc.audioEngine). Nhạc lặp liền
 * bằng hai bản hoà nhau ở chỗ nối — xem mục NHẠC NỀN dưới (chép bộ lặp RoyalMatchSound của Farm Match).
 */
var Lines7SoundEngine = (function () {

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

        // Nhấc một viên lên. Rất gọn, hơi khô — nó chỉ xác nhận "máy nghe thấy
        // rồi", không phải một sự kiện. Là tiếng duy nhất người chơi bấm được
        // liên tiếp nên cũng là tiếng duy nhất bị chặn theo cửa sổ.
        select: function () {
            return _tri(880, 0.035, 0.11);
        },

        // Bỏ chọn / chọn sang viên khác. Cùng chất với 'select' nhưng thấp hơn một
        // quãng năm, để hai thao tác ngược nghĩa nghe ra là ngược nhau.
        deselect: function () {
            return _tri(587, 0.035, 0.09);
        },

        // Viên bóng trượt tới đích. Tiếng lướt ngắn đi lên rồi tắt — nghe như vật
        // gì đó vừa đặt xuống đúng chỗ. Đây là tiếng phát nhiều nhất trong ván
        // (mô phỏng: trung vị 254 nước/ván ở người giỏi) nên phải khẽ.
        move: function () {
            return _mix(_sweep(420, 700, 0.075, 0.09), _noise(0.03, 0.03));
        },

        // Bấm vào ô không tới được. Nốt tắt dần rất nhanh, trầm và đục: quy ước
        // "không được" quen tai tới mức không cần dạy.
        blocked: function () {
            return _square(150, 0.075, 0.10, true);
        },

        // Bóng mới rơi xuống bàn. Ba hạt nhỏ nối nhau, đi XUỐNG. Bản gốc thả 3-6
        // viên một lượt; ba hạt là đủ gợi ra "một nhúm", thả sáu hạt thì thành
        // tiếng lạo xạo. Đi xuống vì đây là tin xấu: bàn vừa chật thêm.
        spawn: function () {
            return _concat([
                _tri(700, 0.035, 0.075), _silence(0.022),
                _tri(560, 0.035, 0.075), _silence(0.022),
                _tri(450, 0.055, 0.080)
            ]);
        },

        // Hoàn tác một nước. Tiếng rít ĐI LÙI: quét xuống rồi có một hạt cuối bật
        // lên, nghe như cuốn băng tua ngược.
        undo: function () {
            return _concat([
                _sweep(760, 300, 0.13, 0.13),
                _tri(520, 0.06, 0.10)
            ]);
        },

        // Mua và dùng một booster. Dày, có hai bè quãng năm để nghe "đắt tiền" —
        // người chơi vừa tiêu coin thật, tiếng phải xứng với số tiền đó.
        booster: function () {
            return _concat([
                _mix(_tri(659, 0.055, 0.15), _tri(988, 0.055, 0.09)), _silence(0.012),
                _mix(_tri(880, 0.14, 0.17), _tri(1319, 0.14, 0.10))
            ]);
        },

        // Bấm booster mà không đủ coin. Cố ý dùng lại đúng chất tiếng 'blocked'
        // nhưng thấp hơn nữa: cả hai đều có nghĩa "thao tác này không xảy ra".
        denied: function () {
            return _concat([
                _square(160, 0.055, 0.11, true), _silence(0.015),
                _square(120, 0.085, 0.11, true)
            ]);
        },

        // Vào ván mới
        start: function () {
            return _concat([
                _tri(523, 0.07, 0.16), _silence(0.015),
                _tri(784, 0.13, 0.18)
            ]);
        },

        // Thua
        gameOver: function () {
            return _concat([
                _square(392, 0.16, 0.20, true), _silence(0.04),
                _square(311, 0.16, 0.20, true), _silence(0.04),
                _square(262, 0.16, 0.20, true), _silence(0.04),
                _square(196, 0.42, 0.22, true)
            ]);
        },

        // Phá kỷ lục
        best: function () {
            return _concat([
                _tri(659, 0.08, 0.18), _silence(0.02),
                _tri(880, 0.08, 0.18), _silence(0.02),
                _tri(1319, 0.26, 0.21)
            ]);
        },

        // Nhận coin (điểm danh, hoặc tổng kết cuối ván)
        coin: function () {
            return _concat([
                _tri(1047, 0.045, 0.13), _silence(0.01),
                _tri(1568, 0.10, 0.15)
            ]);
        },

        // Quét sạch bàn cờ. Bản gốc có nhánh riêng cho trường hợp này (j9.i.k():
        // bàn trống thì thả bóng NGAY thay vì chờ lượt sau) nên nó xứng đáng có
        // tiếng riêng. Cực hiếm, nên cho phép dài và hoành tráng.
        sweep: function () {
            return _concat([
                _mix(_tri(784, 0.09, 0.17), _tri(1175, 0.09, 0.10)), _silence(0.015),
                _mix(_tri(1047, 0.09, 0.18), _tri(1568, 0.09, 0.11)), _silence(0.015),
                _mix(_tri(1319, 0.34, 0.20), _tri(1976, 0.34, 0.12))
            ]);
        }
    };

    /**
     * Sáu bậc cao độ cho tiếng ĂN HÀNG, theo combo.
     *
     * Ngũ cung trưởng (C-D-E-G-A-C ở quãng tám 5-6): bậc nào ghép bậc nào cũng
     * không ra quãng nghịch, nên chuỗi ăn liên tiếp nghe thành giai điệu đi lên
     * chứ không thành tiếng động. Cùng lý do với thang combo của Brick Quest.
     *
     * Sáu bậc là đủ và không thừa: mô phỏng 80 ván cho combo cao nhất đúng bằng 5
     * (tức chỉ số bậc 0..5). Làm mười bậc thì bốn bậc trên không ai nghe thấy.
     *
     * Mỗi bậc là hai bè cách nhau quãng năm đúng — tiếng ăn là phần thưởng chính
     * của game, nó phải dày hơn hẳn tiếng trượt bóng (0.09) và tiếng thả (0.08).
     */
    var L7_CLEAR_FREQS = [523, 587, 659, 784, 880, 1047];
    var L7_CLEAR_COUNT = L7_CLEAR_FREQS.length;

    function _makeClear(freq) {
        return function () {
            return _mix(_tri(freq, 0.16, 0.17), _tri(freq * 1.5, 0.16, 0.10));
        };
    }
    for (var ci = 0; ci < L7_CLEAR_COUNT; ci++) {
        _defs['clear' + ci] = _makeClear(L7_CLEAR_FREQS[ci]);
    }

    // ── tiếng thật (res/Lines7/snd, tools/l7_sound.py) ──────
    var SND_DIR = 'res/Lines7/snd/';
    // số bản của mỗi tiếng: clear = 6 bậc combo (cùng L7_CLEAR_FREQS); còn lại mỗi tiếng một file (03/11)
    var FILES = { clear: L7_CLEAR_COUNT, best: 1,
                  select: 1, deselect: 1, move: 1, blocked: 1, spawn: 1, undo: 1,
                  booster: 1, denied: 1, start: 1, gameOver: 1, coin: 1, sweep: 1 };

    function _file(name, i) { return SND_DIR + 's_' + name + (FILES[name] > 1 ? i : '') + '.ogg'; }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'lines7_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}

        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            if (FILES[name]) continue;     // có file thật: khỏi tổng hợp WAV
            var path = dir + 'l7_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('Lines7Sound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        // file < 128 KB: AudioEngine giải mã sẵn ra PCM -> phát không trễ
        for (var fn in FILES) {
            if (!FILES.hasOwnProperty(fn)) continue;
            for (var fi = 0; fi < FILES[fn]; fi++) {
                try { cc.audioEngine.preloadEffect(_file(fn, fi)); } catch (e) {}
            }
        }
        _ready = true;
        cc.log('Lines7Sound: native audio ready, dir=' + dir);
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
     * m_matte.ogg = vòng M_LOOP giây (32 ô nhịp ở 96 BPM, điểm A / B tìm bằng phổ + sóng) + 1,5 s nhạc thật nối sau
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
    var M_PATH = SND_DIR + 'm_matte.ogg';
    var M_LOOP = 2559661 / 32000;         // l7_sound.py in "vòng ... (mẫu 2559661)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc nên chỗ hoà [p, p + M_XF] rơi vào quãng lặng 0,60-0,76 s sau A
    // (sau phách mạnh 0,48 s, trước nốt 0,78 s; thấp hơn ~8 dB) — lệch resume vài chục ms giữa hai nốt khó nghe hơn
    var M_PREP = 3.0, M_WARM = 0.63, M_XF = 0.12;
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
            cc.log('Lines7Sound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st +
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
                cc.log('Lines7Sound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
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
     * cc.director.pause() (popup LEAVE GAME? của sảnh) dừng luôn scheduler, tức _mTick đứng mà nhạc vẫn chạy — để lâu thì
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

    // Cửa sổ chặn DUY NHẤT của file. Người chơi đang phân vân hay rê ngón qua
    // nhiều viên liền; 70 ms cho phép bấm nhanh vẫn kêu mà không thành tiếng rè.
    var _lastSelect = 0;

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        playSelect: function () {
            var t = Date.now();
            if (t - _lastSelect < 70) return;
            _lastSelect = t;
            _playFile('select');
        },

        /**
         * combo = giá trị combo TRƯỚC khi ăn (đúng biến nhân điểm của j9.i.s()).
         * Kẹp ở bậc cao nhất: combo 5 và combo 8 nghe giống nhau là chấp nhận
         * được, cả hai đều đã vượt xa mọi ván mô phỏng.
         */
        playClear: function (combo) {
            var lv = combo || 0;
            if (lv < 0) lv = 0;
            if (lv > L7_CLEAR_COUNT - 1) lv = L7_CLEAR_COUNT - 1;
            _playFile('clear', lv, 'clear' + lv);
        },

        playDeselect: function () { _playFile('deselect'); },
        playMove:     function () { _playFile('move');     },
        playBlocked:  function () { _playFile('blocked');  },
        playSpawn:    function () { _playFile('spawn');    },
        playUndo:     function () { _playFile('undo');     },
        playBooster:  function () { _playFile('booster');  },
        playDenied:   function () { _playFile('denied');   },
        playStart:    function () { _playFile('start');    },
        // thua / kỷ lục: hạ nhạc ~3 s cho tiếng kết nổi lên
        playGameOver: function () { _m.duckTo = Date.now() + 3000; _playFile('gameOver'); },
        playBest:     function () { _m.duckTo = Date.now() + 3000; _playFile('best'); },
        playCoin:     function () { _playFile('coin');     },
        playSweep:    function () { _playFile('sweep');    },

        /** Nhạc nền: sảnh 0,38, trong ván 0,5 (Lines7Lobby / Lines7GameLayer onEnter). Cùng bài, không phát lại. */
        music: function (vol) { _music(vol); },

        /**
         * Lines7GameScene onEnter / onExit. Về sảnh từ ván là runScene cảnh mới cùng lớp (onExit cũ rồi onEnter mới);
         * hết một nhịp mà không còn cảnh Lines7 nào thì đã ra portal -> tắt nhạc ngay.
         */
        sceneEnter: function () { _m.scenes++; },
        sceneExit: function () {
            _m.scenes--;
            setTimeout(function () { if (_m.scenes <= 0) { _m.scenes = 0; _m.want = 0; _mStop(); } }, 0);
        },

        /** Dừng / mở lại nhạc cùng cc.director.pause() / resume(). */
        musicHold: function (on) { _mHold(on); },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
