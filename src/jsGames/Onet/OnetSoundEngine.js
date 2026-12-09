/**
 * OnetSoundEngine.js
 * Tiếng 8-bit cho Animal Connect — cc.audioEngine (JSB/native) + Web Audio (fallback).
 *
 * ═══ VÌ SAO TỰ TỔNG HỢP CHỨ KHÔNG LẤY ÂM THANH BẢN GỐC ═══
 *
 * Bản gốc CÓ file âm thanh thật: res/raw/ có 6 file (bao gồm một bản nhạc nền
 * ~785 KB). Không lấy về, vì hai lý do đứng độc lập với nhau:
 *  1. Game này giao qua CDN (cloud:true). Ba game casual hiện có đều không ship
 *     một byte audio nào — toàn bộ đều tổng hợp lúc chạy. Thêm 800 KB nhạc vào
 *     gói tải là đổi hẳn hạng mục chi phí của một game mà người chơi có thể chỉ
 *     mở một lần.
 *  2. Nhạc nền có bản quyền riêng, tách khỏi bản quyền của game.
 * Đây là chỗ LỆCH có khai báo, không phải bỏ sót.
 *
 * ═══ 01/11/2026: CÓ NHẠC NỀN + TIẾNG THẬT ═══
 * Anh 01/11: "thêm âm thanh, nhạc nền". Lý do (1) ở trên nhường cho yêu cầu đó, lý do (2) không còn: nhạc là 4 bài
 * ElevenLabs Music (ZPS Media, ta tự tạo, mỗi thế giới một bài) + 10 tiếng ElevenLabs SFX, cắt / nén bằng
 * tools/on_sound.py -> res/Onet/snd/ (OGG mono, tổng ~1,1 MB). Tiếng nào có file thật (ON_SFX_FILES) thì phát file,
 * còn lại (unselect, tick, nấc cao độ của chuỗi ăn) vẫn tổng hợp như cũ. Nhạc: music(thế giới) ở sảnh + HUD bàn chơi
 * (cùng bài -> không phát lại từ đầu khi qua lại), tắt khi rời hẳn game (OnetGameScene.onExit), tôn trọng nút tắt tiếng.
 * 10/11: nhạc lặp liền bằng hai bản jsb.AudioEngine (mục NHẠC NỀN LẶP LIỀN), không còn playMusic(.., true) trên máy.
 *
 * Khung bám nguyên BlockBlastSoundEngine/BrickQuestSoundEngine: IIFE, 22050 Hz
 * mono, bộ mã WAV viết tay, primitive _square/_sine/_sweep/_noise/_tri/_silence/
 * _concat/_mix, đường native ghi .wav ra thư mục ghi được rồi preloadEffect,
 * đường web dựng AudioBuffer.
 *
 * Bài toán âm thanh của game NÀY:
 *
 *  • Nhịp bấm nhanh và ĐỀU: một cặp cứ 1-3 giây suốt 10 phút, 72 cặp một màn.
 *    Tiếng ăn cặp vì thế phải RẤT ngắn và khẽ, ngược hẳn Block Rush (nơi mỗi
 *    lượt chỉ một tiếng nên được phép dày). Tiếng ăn cặp ở đây dài 0,07 s.
 *
 *  • Kênh thông tin quan trọng nhất là CHUỖI (ăn liên tiếp không bấm trượt).
 *    Mắt người chơi đang quét bàn tìm cặp tiếp theo, không nhìn HUD. Nên cao độ
 *    tiếng ăn đi lên theo chuỗi — tai biết trước mắt.
 *
 *  • Game này có thứ ba game kia KHÔNG có: ĐỒNG HỒ. Sắp hết giờ là thông tin
 *    sống còn mà lại nằm ở một thanh mảnh trên đỉnh màn, xa chỗ mắt đang nhìn.
 *    Nên có tiếng tick riêng cho 10 giây cuối (xem playTick).
 */
var OnetSoundEngine = (function () {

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

        // Chạm vào quân thứ nhất (chọn). Rất khẽ, rất ngắn: tiếng này phát
        // nhiều gấp đôi tiếng ăn cặp, nghe rõ là thành tiếng gõ liên hồi.
        select: function () {
            return _tri(880, 0.025, 0.07);
        },

        // Chạm quân thứ hai mà KHÔNG có đường nối. Quãng hai nghịch đi xuống —
        // tai đọc ra "sai" mà không cần học. Vẫn khẽ, vì bấm trượt trong game
        // này là chuyện thường xuyên chứ không phải lỗi nặng.
        deny: function () {
            return _mix(_square(196, 0.07, 0.09, true), _square(185, 0.07, 0.07, true));
        },

        // Bỏ chọn (chạm lại đúng quân đang chọn). Đi xuống một quãng năm.
        unselect: function () {
            return _tri(587, 0.03, 0.06);
        },

        // Xáo bài. Tiếng xào — nhiễu ngắn lặp ba lần, nghe ra "trộn lại".
        shuffle: function () {
            return _concat([
                _noise(0.035, 0.11), _silence(0.02),
                _noise(0.035, 0.12), _silence(0.02),
                _noise(0.05, 0.13)
            ]);
        },

        // Gợi ý. Hai nốt đi lên rất nhẹ, như tiếng "này, nhìn đây".
        hint: function () {
            return _concat([
                _tri(1047, 0.035, 0.11), _silence(0.01),
                _tri(1319, 0.06, 0.12)
            ]);
        },

        // Cộng 30 giây. Quét NGƯỢC LÊN — mọi tiếng "xấu" trong game đi xuống,
        // nên đi lên đọc ra ngay là "được thêm", không cần nhìn đồng hồ.
        addTime: function () {
            return _mix(_sweep(300, 900, 0.20, 0.15), _tri(1568, 0.10, 0.10));
        },

        // Đồng hồ dưới 10 giây. Cực ngắn, cực khô, KHÔNG có đuôi vang: nó phát
        // mỗi giây, hễ có đuôi là 10 tiếng cuối dính vào nhau thành tiếng ù.
        tick: function () {
            return _square(1400, 0.018, 0.09, true);
        },

        // Xong màn. Ba nốt đi lên rồi một cú quét — món thưởng lớn nhất của
        // game, và người chơi phải nhận ra nó ngay cả khi đang không nhìn.
        levelClear: function () {
            return _concat([
                _tri(659, 0.07, 0.20), _silence(0.015),
                _tri(880, 0.07, 0.20), _silence(0.015),
                _mix(_tri(1319, 0.30, 0.22), _sweep(400, 1600, 0.30, 0.10))
            ]);
        },

        // Hết giờ. Bốn nốt tụt dần — giữ nguyên khuôn của Block Rush / Brick
        // Quest / Galaxy Wing: bốn game trong cùng một app thì tiếng thua nên
        // nhận ra được là cùng một nhà.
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

        // Coin vào ví (nhận nhiệm vụ, điểm danh, xong màn).
        coin: function () {
            return _concat([
                _tri(1047, 0.04, 0.15), _silence(0.008),
                _tri(1568, 0.09, 0.16)
            ]);
        }
    };

    /**
     * Tám bậc cao độ cho tiếng ĂN CẶP, đi theo độ dài chuỗi.
     *
     * Ngũ cung trưởng trải hai quãng tám (C-D-E-G-A-C-D-E): bậc nào ghép bậc nào
     * cũng không ra quãng nghịch, nên một chuỗi 8 cặp liên tiếp nghe ra giai
     * điệu đi lên chứ không thành tiếng động.
     *
     * Tám bậc chứ không sáu như Block Rush vì chuỗi ở đây dài hơn hẳn: một màn
     * có 72 cặp và người chơi khá có thể ăn liền chục cặp. Sáu bậc là chạm trần
     * quá sớm, mất luôn thông tin.
     *
     * Chỉ 0,07 s và vol 0,13 — bằng nửa tiếng nổ của Block Rush. Ở đây tiếng
     * phát dày đặc suốt 10 phút, to là thành tra tấn.
     */
    var ON_MATCH_FREQS = [523, 587, 659, 784, 880, 1047, 1175, 1319];
    var ON_MATCH_COUNT = ON_MATCH_FREQS.length;

    function _makeMatch(freq) {
        return function () {
            return _mix(_tri(freq, 0.07, 0.13), _tri(freq * 2, 0.045, 0.05));
        };
    }
    for (var ci = 0; ci < ON_MATCH_COUNT; ci++) {
        _defs['match' + ci] = _makeMatch(ON_MATCH_FREQS[ci]);
    }

    // ── NATIVE (JSB) PATH ────────────────────────────────────
    var _paths = {};
    var _ready = false;

    function _initNative() {
        var dir = jsb.fileUtils.getWritablePath() + 'onet_sounds/';
        try { jsb.fileUtils.createDirectory(dir); } catch (e) {}
        var names = Object.keys(_defs);
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var path = dir + 'on_' + name + '.wav';
            if (!jsb.fileUtils.isFileExist(path)) {
                try {
                    var wav = _toWAV(_defs[name]());
                    jsb.fileUtils.writeDataToFile(wav, path);
                } catch (e) {
                    cc.log('OnetSound: khong ghi duoc ' + name + ': ' + e);
                }
            }
            _paths[name] = path;
            try { cc.audioEngine.preloadEffect(path); } catch (e) {}
        }
        _preloadFiles();
        _ready = true;
        cc.log('OnetSound: native audio ready, dir=' + dir);
    }

    // ── TIẾNG THẬT + NHẠC NỀN (res/Onet/snd, tools/on_sound.py) ──────
    var SND_DIR = 'res/Onet/snd/';
    var ON_SFX_FILES = { select: 1, match: 1, deny: 1, shuffle: 1, hint: 1, addTime: 1, coin: 1, start: 1,
                         levelClear: 1, gameOver: 1 };
    var _musicTheme = null;      // thế giới của bài muốn phát (kể cả khi đang tắt tiếng -> bật lại là phát tiếp)
    var _musicOn = false;        // đang phát thật

    function _preloadFiles() {
        try {
            for (var n in ON_SFX_FILES) cc.audioEngine.preloadEffect(SND_DIR + 's_' + n + '.ogg');
        } catch (e) { cc.log('OnetSound: preload ' + e); }
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Luật anh 02/11: "nhạc nền phải loop mượt mà, không khựng ở đoạn loop". Chép bộ lặp PFSound / MinesweeperSoundEngine
     * (gốc RoyalMatchSound) + chốt resumeAll của GalaxyWingSoundEngine. playMusic(.., true) trên Android là
     * MediaPlayer.setLooping: hết file mới tua về 0 và giải mã lại, chỗ nối hở một quãng.
     *
     * m_<thế giới>.ogg = vòng + 1,5 s đầu vòng chép nối sau (tools/on_sound.py). Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới vị trí M_WARM trong nhạc
     *     rồi dừng, nhớ vị trí p của nó (KHÔNG đếm đồng hồ: máy mở bản mới lúc 130 ms lúc > 500 ms);
     *  2. cur tới vòng + p - lat: resume nxt — hai bản phát cùng một chỗ trong nhạc (đuôi sau mốc = đầu vòng); trong
     *     M_XF giây hạ cur, nâng nxt, xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá mọi game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần, Pie64 02/11).
     * Đổi thế giới / tắt tiếng / rời game: _loopStop dừng hẳn cả hai bản + gỡ setInterval (playMusic cũ cũng cắt ngay,
     * không hạ dần). Onet không còn chỗ nào cc.director.pause() (onLeavePopup bỏ từ 05/11, PAUSE trong ván chỉ đổi
     * _state, nhạc chạy tiếp như cũ) nên không cần giữ nhạc theo director; popup sau này mà pause director thì phải
     * dừng cả hai bản theo (xem hold() của MinesweeperSoundEngine). App ra nền: AudioEngine::pauseAll / resumeAll,
     * bước st 2 dừng lại bản chờ. Không có jsb.AudioEngine (web): playMusic như cũ.
     */
    var AE = (typeof jsb !== 'undefined' && jsb.AudioEngine) ? jsb.AudioEngine : null;
    var MUSIC_VOL = 0.5;
    // [số mẫu của vòng ở 32 kHz, M_WARM giây] — tools/on_sound.py in ra (ON_LOOPS ...)
    var ON_LOOPS = {
        candy: [959744, 0.46], farm: [1033955, 0.59], jungle: [1382442, 0.48], ocean: [1001591, 0.59]
    };
    var M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
    var _m = { path: '', loop: 0, warm: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0, ds: [], meas: false,
               last: 0, dt: 1 / 60, iv: null };
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) {}

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) {} } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) {} } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        if (_m.cur < 0) return;
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        var v = MUSIC_VOL;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('OnetSound nhac: ban dang phat tat, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.cur = _m.nxt;
                _mSetVol(_m.cur, v);
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(_m.path, false, v);
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(_m.cur);
        if (_m.st === 0) {
            if (tc >= _m.loop - M_PREP) {
                // hết kênh AudioEngine thì play2d trả -1: thử lại khung sau, đừng nối với bản không có
                var id = AE.play2d(_m.path, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM; kẹt quá M_PREP - 0,5 s thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tn >= _m.warm || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            // app ra nền rồi vào lại: AudioEngine::resumeAll() mở luôn cả bản đang chờ -> dừng lại nó
            try { if (AE.getState(_m.nxt) === 1) AE.pause(_m.nxt); } catch (e) {}
            // đọc lại vị trí bản chờ mỗi khung: ngay sau pause() số đọc còn cũ
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) {}
            // mốc rơi vào nửa khung tới thì resume ngay khung này (lệch tối đa nửa khung)
            if (tc + _m.dt * 0.5 >= _m.loop + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.st = 3; _m.rt = now; _m.ds = []; _m.meas = false;
            }
        } else {
            var el = now - _m.rt, f = Math.min(1, el / (M_XF * 1000));
            _mSetVol(_m.nxt, v * f);
            _mSetVol(_m.cur, v * (1 - f));
            if (!_m.meas && el >= 60) _m.ds.push((tc - _m.loop) - AE.getCurrentTime(_m.nxt));
            if (!_m.meas && el >= 180 && _m.ds.length) {
                _m.ds.sort(function (x, y) { return x - y; });
                var d = _m.ds[_m.ds.length >> 1];
                // lat âm = resume muộn hơn; mỗi vòng học tối đa 30 ms (lệch lớn thường là sự cố một lần)
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) {}
                cc.log('OnetSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
                       Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
            }
            if (f >= 1 && _m.meas) {
                _mKill(_m.cur);
                _m.cur = _m.nxt; _m.nxt = -1; _m.st = 0;
            }
        }
    }

    function _loopStop() {
        if (_m.iv !== null) { clearInterval(_m.iv); _m.iv = null; }
        if (AE) { _mKill(_m.cur); _mKill(_m.nxt); }
        _m.cur = _m.nxt = -1; _m.st = 0; _m.last = 0;
    }

    /** Phát bài `path` từ đầu bằng bộ lặp (lp = [số mẫu vòng, M_WARM]); false = không mở được bản nào (thiếu kênh / file). */
    function _loopStart(path, lp) {
        _loopStop();
        _m.path = path; _m.loop = lp[0] / 32000; _m.warm = lp[1];
        _m.cur = AE.play2d(path, false, MUSIC_VOL);
        _m.st = 0; _m.last = 0;
        if (_m.cur < 0) return false;
        _m.iv = setInterval(_mTick, 0);
        return true;
    }

    function _music(theme) {
        _musicTheme = theme || _musicTheme;
        if (_muted || !_musicTheme) { _stopMusic(); return; }
        if (_musicOn === _musicTheme) return;
        var path = SND_DIR + 'm_' + _musicTheme + '.ogg';
        try {
            if (AE && ON_LOOPS[_musicTheme]) {
                cc.audioEngine.stopMusic(false);     // như playMusic cũ: thay bài cc.audioEngine đang phát (nếu có)
                if (_loopStart(path, ON_LOOPS[_musicTheme])) _musicOn = _musicTheme;
                return;
            }
            cc.audioEngine.setMusicVolume(MUSIC_VOL);
            cc.audioEngine.playMusic(path, true);
            _musicOn = _musicTheme;
        } catch (e) { cc.log('OnetSound.music: ' + e); }
    }

    function _stopMusic() {
        if (!_musicOn) return;
        _musicOn = false;
        _loopStop();
        try {
            cc.audioEngine.stopMusic(true);
            cc.audioEngine.setMusicVolume(1);        // trả âm lượng nhạc cho portal / game khác
        } catch (e) { cc.log('OnetSound.stopMusic: ' + e); }
    }

    function _playNative(name) {
        if (ON_SFX_FILES[name]) {
            try { cc.audioEngine.playEffect(SND_DIR + 's_' + name + '.ogg', false); } catch (e) {}
            return;
        }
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

    // Tắt tiếng: bản gốc có hai nút riêng cho nhạc nền và hiệu ứng
    // (imageViewSound / imageViewMedia trong layout/game_view.xml). Ở đây không
    // có nhạc nền nên chỉ còn một công tắc, nhưng vẫn giữ cả hai ảnh nút để sảnh
    // hiển thị đúng bộ art gốc.
    var _muted = false;

    function _play(name) {
        if (_muted) return;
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

    return {
        init: function () { if (isNative && !_ready) _initNative(); },

        setMuted: function (v) {
            _muted = !!v;
            if (_muted) _stopMusic(); else _music();
        },

        /** Nhạc nền của thế giới `theme` (jungle / farm / ocean / candy), lặp; đang phát đúng bài thì không đụng. */
        music: function (theme) { _music(theme); },
        /** Rời hẳn game: tắt nhạc, trả âm lượng nhạc về 1. */
        stopMusic: function () { _musicTheme = null; _stopMusic(); },
        muted: function () { return _muted; },

        /**
         * chain = số cặp ăn liên tiếp, ĐÃ tính cả cặp này (1 = cặp đầu).
         * Kẹp ở bậc cao nhất: chuỗi 9 và chuỗi 30 nghe giống nhau là chấp nhận
         * được, cả hai đều đã là "rất giỏi" — mà thang cao độ thì hết bậc.
         */
        playMatch: function (chain) {
            var lv = (chain || 1) - 1;
            if (lv < 0) lv = 0;
            if (lv > ON_MATCH_COUNT - 1) lv = ON_MATCH_COUNT - 1;
            // tiếng ăn thật + từ cặp thứ 2 của chuỗi thêm nốt tổng hợp cao dần (tai biết chuỗi đang lên)
            _play('match');
            if (lv > 0) _play('match' + lv);
        },

        playSelect:     function () { _play('select');     },
        playUnselect:   function () { _play('unselect');   },
        playDeny:       function () { _play('deny');       },
        playShuffle:    function () { _play('shuffle');    },
        playHint:       function () { _play('hint');       },
        playAddTime:    function () { _play('addTime');    },
        playTick:       function () { _play('tick');       },
        playLevelClear: function () { _play('levelClear'); },
        playGameOver:   function () { _play('gameOver');   },
        playStart:      function () { _play('start');      },
        playCoin:       function () { _play('coin');       },

        stopAll: function () {
            if (isNative) { try { cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
