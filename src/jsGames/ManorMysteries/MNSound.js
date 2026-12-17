// FILE: src/jsGames/ManorMysteries/MNSound.js
/**
 * Âm thanh Manor Mysteries: DÙNG LẠI tiếng của studio (ZPS ElevenLabs, lô Attic Stash 20/11 - nguồn hợp lệ của studio,
 * chép sang res/ManorMysteries/sound 30/11, bảng đổi tên ở sổ tay §7): place (đặt người), mark (gạch X),
 * erase, select (chọn thẻ nghi phạm), button, popup, coin, hint, undo, win (CASE SOLVED), wrong (NOT QUITE); nhạc m_lobby2 (sảnh: bài trinh thám vòng 160 s - anh 16/12 chê bài cũ 80 s lặp nhanh, chưa ra chất trinh thám; tên mới để máy không phát bản cũ còn trong bộ nhớ đệm) / m_game (bàn chơi).
 * Anh 15/12: select / mark / win / wrong gen riêng (ElevenLabs cá nhân, tools/mn/sound.py) - select / mark kêu ngay lúc chạm, win nhạc jazz.
 * Thiếu file = im, không lỗi. Bật / tắt theo MNSave.get().set (music / sound). Khối nhạc lặp liền chép ASSound (đã chạy máy).
 *
 *   MNSound.play('place');  MNSound.music(true, 'lobby' | 'game');  MNSound.music(false);  MNSound.stopAll()
 */
var MNSound = (function () {
    var DIR = 'res/ManorMysteries/sound/';
    var NAMES = ['button', 'place', 'mark', 'erase', 'select', 'popup', 'coin', 'hint', 'undo', 'win', 'wrong',
        // tiếng truyện (anh 14/12 "tuning feeling khi chạy truyện"): lật trang, giấy thư, sấm, nốt bí ẩn, cuộn giấy, ghim bần,
        // chuông mảnh di chúc, vút khung truyện, kèn hết chương. Thiếu file = dùng tiếng dự phòng (play2) hoặc im
        'page', 'paper', 'thunder', 'sting', 'scroll', 'pin', 'chime', 'whoosh', 'fanfare'];
    var OPT = { page: 1, paper: 1, thunder: 1, sting: 1, scroll: 1, pin: 1, chime: 1, whoosh: 1, fanfare: 1 };      // tiếng truyện: chưa có file thì im / dự phòng
    var VAR = {};
    var ALT = { fw: 2 };          // pháo hoa CASE SOLVED (anh 15/12): s_fw0 / s_fw1 phát xen kẽ
    var GAP = { place: 0.05, mark: 0.04, erase: 0.05, select: 0.05, button: 0.08, popup: 0.15, coin: 0.1, hint: 0.3, undo: 0.1 };
    var SFX = {}, _last = {}, _alt = {}, _ok = {}, _inited = false;
    (function () {
        var i, k;
        for (i = 0; i < NAMES.length; i++) SFX[NAMES[i]] = [DIR + 's_' + NAMES[i] + '.ogg'];
        SFX.undo = [DIR + 's_erase.ogg'];          // s_undo.ogg giống hệt s_erase (md5) -> bỏ file trùng (kiểm toán dung lượng 07/12)
        for (k in VAR) if (VAR.hasOwnProperty(k)) {
            SFX[k] = [];
            for (i = 0; i < VAR[k]; i++) SFX[k].push(DIR + 's_' + k + i + '.ogg');
        }
        for (k in ALT) if (ALT.hasOwnProperty(k)) {
            SFX[k] = [];
            for (i = 0; i < ALT[k]; i++) SFX[k].push(DIR + 's_' + k + i + '.ogg');
        }
    })();
    // anh 15/12 "nhạc nền sảnh và bàn chơi khác nhau, hợp theme trinh thám": 2 bài ElevenLabs riêng (tools/mn/sound.py cắt vòng
    // đúng ô nhịp, in loop / warm; thay m_manor = m_attic mượn của Attic Stash). Chỗ phát -> bài + âm lượng
    var TRACK = { lobby: { path: DIR + 'm_lobby2.ogg', loop: 160.0044, warm: 0.97 }, game: { path: DIR + 'm_game.ogg', loop: 77.5, warm: 1.05 } };
    // anh 15/12 "gui christmas chưa có nhạc giáng sinh, mượn của skewer": màn sự kiện = m_noel_lobby, bàn sự kiện = m_noel_play của
    // Skewer Sort (vòng = số mẫu 32 kHz / 32000, warm như SSSound.LOOPS; file = vòng + 1,5 s chép đầu vòng như nhạc Manor). Nằm trong
    // nhóm tải sau "xmas" (cdn-parts.json) - chưa tải thì _has() false -> giữ nhạc thường. Âm lượng cân theo LUFS: noel sảnh -16,8 /
    // bàn -15,9 vs Manor sảnh -17,7 x 0,32 / bàn -21,2 x 0,4 -> 0,29 / 0,22
    TRACK.xmas = { path: DIR + 'm_xmas_lobby.ogg', loop: 1396298 / 32000, warm: 0.56 };
    TRACK.xmasGame = { path: DIR + 'm_xmas_game.ogg', loop: 1456976 / 32000, warm: 0.27 };
    var _ev = { lobby: false, game: false };          // màn sự kiện đang mở / bàn đang là vụ sự kiện
    var MUSIC_PATH = TRACK.lobby.path, MUSIC_VOL = { lobby: 0.32, game: 0.4, xmas: 0.29, xmasGame: 0.22 };
    var _kind = 'lobby', _want = false, _vol = 0.38;

    function on(k) {
        var s = typeof MNSave !== 'undefined' ? MNSave.get().set : null;
        return !s || s[k] !== false;
    }

    function _has(path) {
        var v = _ok[path];
        if (v === undefined) {
            try { v = (typeof jsb !== 'undefined' && jsb.fileUtils) ? jsb.fileUtils.isFileExist(path) : false; } catch (e) { v = false; }
            _ok[path] = v;
        }
        return v;
    }

    function init() {
        if (_inited || !cc.audioEngine) return;
        _inited = true;
        // anh 15/12 "lúc nào cũng có tiếng èeee": engine giữ tiếng đã nạp THEO ĐƯỜNG DẪN tới khi tắt app -> CDN thay s_win.ogg (cùng
        // tên) không ăn, máy vẫn phát tiếng win jazz cũ (kèn clarinet kéo dài). JS game nạp lại mỗi lần vào game -> gỡ cache từng
        // tiếng rồi nạp lại: file mới ăn ngay lần vào sau. Chỉ tiếng hiệu ứng (ngắn); nhạc đang phát thì không gỡ (gỡ = tắt nhạc)
        try {
            var un = typeof cc.audioEngine.unloadEffect === 'function';
            for (var k in SFX) if (SFX.hasOwnProperty(k)) {
                for (var i = 0; i < SFX[k].length; i++) if (_has(SFX[k][i])) {
                    if (un) cc.audioEngine.unloadEffect(SFX[k][i]);
                    cc.audioEngine.preloadEffect(SFX[k][i]);
                }
            }
        } catch (e) { cc.log('MNSound.init: ' + e); }
    }

    /** Phát tiếng `name` (biến thể ngẫu nhiên / take xen kẽ nếu có); cùng tiếng trong GAP giây vừa rồi thì bỏ. */
    /** Phát `name` nếu có file, không thì tiếng dự phòng `alt` (tiếng truyện mới chưa có trong gói cũ). */
    function play2(name, alt, pitch) {
        var f = SFX[name];
        if (f && f.length && _has(f[0])) play(name, pitch); else if (alt) play(alt, pitch);
    }

    function play(name, pitch) {
        var f = SFX[name];
        if (!f || !cc.audioEngine || !on('sound')) return;
        init();
        var now = Date.now(), g = (GAP[name] || 0.04) * 1000;
        if (_last[name] && now - _last[name] < g) return;
        _last[name] = now;
        var i = 0;
        if (ALT[name]) { i = (_alt[name] || 0) % f.length; _alt[name] = i + 1; }
        else if (f.length > 1) i = Math.floor(Math.random() * f.length);
        if (!_has(f[i])) return;
        // pitch (0,5..2): "ting" cao dần lúc lật bài; JSB SimpleAudioEngine.playEffect(file, loop, pitch, pan, gain)
        try { if (pitch && pitch !== 1) cc.audioEngine.playEffect(f[i], false, pitch, 0, 1); else cc.audioEngine.playEffect(f[i], false); } catch (e) { cc.log('MNSound: ' + e); }
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp SHSound / BPSound: playMusic(.., true) trên Android là MediaPlayer.setLooping, hết file mới tua về 0,
     * chỗ nối hở. Tự lặp bằng HAI bản cùng file (jsb.AudioEngine):
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới VỊ TRÍ M_WARM trong nhạc
     *     rồi dừng (không đếm đồng hồ: máy mở bản mới lúc nhanh lúc chậm), nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * M_WARM = quãng lặng nhất 0,3-1,1 s đầu vòng (tools/as/sound.py in ra). PHẢI < đuôi 1,5 s - hoà - lat: bản cũ phát
     * tới vòng + M_WARM + hoà, quá đuôi file thì hết bài trước mốc -> nhảy cóc (tools/as/sound-test.js có kiểm). Game không
     * gọi cc.director.pause() nên không cần musicHold (popup chỉ chặn chạm).
     */
    var LOOP = TRACK.lobby.loop, M_WARM = TRACK.lobby.warm;
    function _evKind(kind) {
        var x = kind === 'game' ? 'xmasGame' : 'xmas';
        return _ev[kind] && _has(TRACK[x].path) ? x : kind;
    }
    function _track(kind) { return TRACK[_evKind(kind)] || TRACK.lobby; }
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
    var _m = { cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0, ds: [], meas: false, last: 0, dt: 1 / 60, iv: null };
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) { /* bỏ qua */ }

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) { /* bỏ qua */ } } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) { /* bỏ qua */ } } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        if (_m.cur < 0) return;
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        var v = _vol;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('MNSound nhac: ban dang phat tat, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) { /* bỏ qua */ }
                _m.cur = _m.nxt;
                _mSetVol(_m.cur, v);                // bản chờ mở ở âm lượng 0: không đặt lại là câm tới vòng nối sau
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(MUSIC_PATH, false, v);
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(_m.cur);
        if (_m.st === 0) {
            if (tc >= LOOP - M_PREP) {
                var id = AE.play2d(MUSIC_PATH, false, 0);      // hết kênh AudioEngine thì -1: thử lại khung sau
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM (máy mở bản mới lúc nhanh lúc chậm); kẹt quá thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) { /* bỏ qua */ }
            if (tn >= M_WARM || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            // app ra nền rồi vào lại: AudioEngine::resumeAll() mở luôn cả bản đang chờ -> dừng lại nó
            try { if (AE.getState(_m.nxt) === 1) AE.pause(_m.nxt); } catch (e) { /* bỏ qua */ }
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { /* bỏ qua */ }
            if (tc + _m.dt * 0.5 >= LOOP + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) { /* bỏ qua */ }
                _m.st = 3; _m.rt = now; _m.ds = []; _m.meas = false;
            }
        } else {
            var el = now - _m.rt, f = Math.min(1, el / (M_XF * 1000));
            _mSetVol(_m.nxt, v * f);
            _mSetVol(_m.cur, v * (1 - f));
            if (!_m.meas && el >= 60) _m.ds.push((tc - LOOP) - AE.getCurrentTime(_m.nxt));
            if (!_m.meas && el >= 180 && _m.ds.length) {
                _m.ds.sort(function (x, y) { return x - y; });
                var d = _m.ds[_m.ds.length >> 1];
                // lat âm = resume muộn hơn; mỗi vòng học tối đa 30 ms (lệch lớn thường là sự cố một lần)
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) { /* bỏ qua */ }
                cc.log('MNSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
                       ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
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

    function _playing() { return AE ? _m.cur >= 0 : _want; }

    /** Nhạc nền bật / tắt; kind 'lobby' | 'game' (bỏ trống = giữ chỗ cũ): cùng bài thì chỉ đổi âm lượng, khác bài thì đổi bài. */
    function music(want, kind) {
        if (kind) _kind = kind;
        var tr = _track(_kind), sw = tr.path !== MUSIC_PATH;
        if (sw) { if (_playing()) _loopStop(); _want = false; MUSIC_PATH = tr.path; LOOP = tr.loop; M_WARM = tr.warm; }
        want = !!want && on('music') && !!cc.audioEngine && _has(MUSIC_PATH);
        _vol = MUSIC_VOL[_evKind(_kind)] || 0.4;
        if (!want) {
            _want = false;
            _loopStop();
            try { if (cc.audioEngine) cc.audioEngine.stopMusic(false); } catch (e) { /* bỏ qua */ }
            return;
        }
        if (_want && _playing()) {                  // đang phát: chỉ đổi âm lượng
            if (AE) { if (_m.st < 3) _mSetVol(_m.cur, _vol); }
            else { try { cc.audioEngine.setMusicVolume(_vol); } catch (e) { /* bỏ qua */ } }
            return;
        }
        _want = true;
        _loopStop();
        try {
            if (AE) {
                cc.audioEngine.stopMusic(false);
                _m.cur = AE.play2d(MUSIC_PATH, false, _vol);
                _m.st = 0; _m.last = 0;
                if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
                return;
            }
            cc.audioEngine.setMusicVolume(_vol);
            cc.audioEngine.playMusic(MUSIC_PATH, true);
        } catch (e) { cc.log('MNSound.music: ' + e); }
    }

    /**
     * Rung ngắn (cảm giác chơi 02/12): engine có sẵn jsb.Device.vibrate (Cocos2dxHelper, quyền VIBRATE trong manifest khung) -
     * KHÔNG gọi Java mới. Đi theo công tắc âm thanh (Cài đặt chưa có công tắc rung riêng; thêm phải có mockup).
     */
    function vibrate(ms) {
        if (!on('sound')) return;
        try { if (typeof jsb !== 'undefined' && jsb.Device && typeof jsb.Device.vibrate === 'function') jsb.Device.vibrate((ms || 30) / 1000); } catch (e) {}
    }

    function stopAll() {
        _want = false;
        _loopStop();
        if (!cc.audioEngine) return;
        try {
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.stopMusic(false);
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { cc.log('MNSound: ' + e); }
    }

    /** Mọi file game có thể nạp (harness kiểm tồn tại). */
    function files() {
        var r = [TRACK.lobby.path, TRACK.game.path], k;
        for (k in SFX) if (SFX.hasOwnProperty(k) && !OPT[k]) r = r.concat(SFX[k]);
        return r;
    }
    /** File tiếng truyện (không bắt buộc). */
    function optFiles() {
        var r = [], k;
        for (k in OPT) if (SFX[k]) r = r.concat(SFX[k]);
        return r;
    }

    /** Bật / tắt nhạc Noel cho chỗ phát kind ('lobby' = màn sự kiện, 'game' = bàn vụ sự kiện); đang phát đúng chỗ đó thì đổi bài ngay. */
    function event(kind, on) {
        if (_ev[kind] === !!on) return;
        _ev[kind] = !!on;
        if (_want && _kind === kind) music(true, kind);
    }

    return { SFX: SFX, init: init, play: play, play2: play2, music: music, event: event, vibrate: vibrate, stopAll: stopAll, files: files, optFiles: optFiles };
})();
