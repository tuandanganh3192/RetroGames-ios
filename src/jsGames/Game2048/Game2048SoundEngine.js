/**
 * Game2048SoundEngine.js
 * 8-bit retro sounds for 2048 — cc.audioEngine (JSB/native) + Web Audio API (browser fallback)
 * Pattern mirrors TetrisSoundEngine.js exactly.
 *
 * Điểm khác các engine kia: tiếng ghép ô KHÔNG phải một tiếng duy nhất. Mỗi bậc giá
 * trị một nốt, đi lên theo thang ngũ cung — ghép 4 kêu trầm, ghép 1024 kêu vang cao.
 * Người chơi nghe được mình đang leo tới đâu mà không phải nhìn số, và một nước đi
 * ghép dây chuyền phát ra một câu nhạc đi lên thay vì bốn tiếng "bụp" giống hệt nhau.
 *
 * TIẾNG THẬT + NHẠC NỀN (2048 KHỐI GỖ, anh 02/11)
 * -----------------------------------------------
 * 8 tiếng ElevenLabs (ZPS Media, mỗi tiếng một take) + một bài marimba gỗ 96 BPM, cắt / nén bằng
 * tools/g2_sound.py -> res/Game2048/snd/. Thang ghép giữ nguyên ý trên: MỘT tiếng marimba + gỗ va nâng / hạ cao độ
 * thành 13 bậc ngũ cung (s_merge0..12). Tiếng trượt có 3 bản (3 đoạn khác nhau của cùng một take), chọn ngẫu nhiên.
 * Sóng tự sinh bên dưới chỉ còn cho bản web / lúc file chưa sẵn. Nhạc lặp liền bằng hai bản hoà nhau ở chỗ nối —
 * xem mục NHẠC NỀN dưới (chép bộ lặp RoyalMatchSound của Farm Match).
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

    // ── tiếng thật (res/Game2048/snd, tools/g2_sound.py) ────
    var SND_DIR = 'res/Game2048/snd/';
    // số bản của mỗi tiếng: merge = 13 bậc (cùng MERGE_NOTES), move = 3 bản chọn ngẫu nhiên cho đỡ nhàm
    var FILES = { move: 3, spawn: 1, undo: 1, merge: 13, milestone: 1, win: 1, newbest: 1, gameover: 1 };

    function _file(name, i) { return SND_DIR + 's_' + name + (FILES[name] > 1 ? i : '') + '.ogg'; }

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
        //
        // 02/11: nạp trước FILE tiếng thật (res/Game2048/snd), không nạp .wav tự sinh nữa — trên máy mọi tiếng
        // đã có file, .wav chỉ còn là đường lùi. File < 128 KB: AudioEngine giải mã sẵn ra PCM -> phát không trễ.
        var pre = [];
        for (var fn in FILES) {
            if (!FILES.hasOwnProperty(fn)) continue;
            for (var fi = 0; fi < FILES[fn]; fi++) pre.push(_file(fn, fi));
        }
        var qi = 0;
        var pump = function () {
            for (var k = 0; k < PRELOAD_PER_TICK && qi < pre.length; k++, qi++) {
                try { cc.audioEngine.preloadEffect(pre[qi]); } catch (e) {}
            }
            if (qi < pre.length) setTimeout(pump, 120);
            else cc.log('G2048Sound: nap truoc xong ' + pre.length + ' tieng');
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
     * m_wood.ogg = vòng M_LOOP giây (32 ô nhịp ở 96 BPM, điểm A / B tìm bằng phổ + sóng) + 1,5 s nhạc thật nối sau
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
    var M_PATH = SND_DIR + 'm_wood.ogg';
    var M_LOOP = 2559898 / 32000;         // g2_sound.py in "vòng ... (mẫu 2559898)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc nên chỗ hoà [p, p + M_XF] rơi vào quãng lặng sau nốt marimba
    // 0,25 s (nốt kế 0,40 s yếu, phách mạnh 0,58 s) — lệch resume vài chục ms giữa hai nốt khó nghe hơn hẳn trên phách
    var M_PREP = 3.0, M_WARM = 0.27, M_XF = 0.12;
    var _m = { want: 0, lv: 0, dk: 1, duckTo: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0,
               ds: [], meas: false, last: 0, tc: 0, dt: 1 / 60, iv: null, fb: false, held: false };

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
        // âm lượng: lv tiến về want (vào / ra ~0,4 s), dk = hạ nhạc lúc tiếng thắng / thua / kỷ lục kêu
        var dk = now < _m.duckTo ? 0.3 : 1;
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        _m.dk += Math.max(-dt * 4, Math.min(dt * 1.5, dk - _m.dk));
        var v = _m.lv * _m.dk;
        if (_m.want <= 0 && _m.lv <= 0.001) { _mStop(); return; }

        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('G2048Sound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st +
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
                cc.log('G2048Sound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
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
     * Popup LEAVE GAME? của sảnh: dừng hẳn cả hai bản, đóng hộp thì phát tiếp đúng chỗ. Bản đầu viết vì popup đó
     * cc.director.pause() (scheduler đứng -> _mTick đứng mà nhạc vẫn chạy, để lâu là hết file không ai nối); từ 05/11
     * popup không pause nữa (cần chạy hoạt cảnh) nhưng vẫn giữ nhạc dừng y cũ — _mTick tự đứng khi held.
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

        playMove:  function () { _playFile('move');  },
        playSpawn: function () { _playFile('spawn'); },
        playUndo:  function () { _playFile('undo');  },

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
            _playFile('merge', tier, 'merge' + tier);
        },

        playMilestone: function () { _playFile('milestone'); },
        // kỷ lục / thắng / thua: hạ nhạc ~3 s cho tiếng kết nổi lên
        playNewBest:   function () { _m.duckTo = Date.now() + 3000; _playFile('newbest');  },
        playWin:       function () { _m.duckTo = Date.now() + 3000; _playFile('win');      },
        playGameOver:  function () { _m.duckTo = Date.now() + 3000; _playFile('gameover'); },

        /** Nhạc nền: sảnh 0,38, trong ván 0,5 (Game2048Lobby / Game2048GameLayer onEnter). Cùng bài, không phát lại. */
        music: function (vol) { _music(vol); },

        /** Rời hẳn 2048 (Game2048GameScene.onExit): tắt nhạc ngay. */
        stopMusic: function () { _m.want = 0; _mStop(); },

        /** Dừng / mở lại nhạc khi popup LEAVE GAME? mở / đóng (g2LeavePopup). */
        musicHold: function (on) { _mHold(on); }
    };
})();
