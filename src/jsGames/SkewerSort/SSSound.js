// FILE: src/jsGames/SkewerSort/SSSound.js
/**
 * Âm thanh Skewer Sort: tiếng ngắn ZPS (tools/ss_sfx.py cắt + cân âm lượng, anh "ok gen đi" 06/11/2026) + nhạc nền
 * vòng theo theme (tools/ss_music.py cắt từ 4 bài ZPS, anh duyệt 31/10/2026): m_<halloween|noel>_<lobby|play>.ogg trong
 * res/SkewerSort/sound/. Tiếng chướng ngại (THEMED) có hai bản <tên>_h (Halloween) / <tên>_n (Noel), chọn theo SSArt.theme.
 * Bật/tắt theo hồ sơ (SSSave: sfx, music). Rời game: tắt nhạc, dừng mọi tiếng, trả âm lượng nhạc về 1 (BMSound).
 * Nhạc nền tự lặp liền bằng hai bản jsb.AudioEngine (mục NHẠC NỀN LẶP LIỀN, 10/11).
 */
var SSSound = (function () {
    var DIR = 'res/SkewerSort/sound/';
    var MUSIC_VOL = 0.55;
    // nhạc lặp liền: [số mẫu của vòng ở 32 kHz, M_WARM giây] — tools/ss_music.py in ra (file = vòng + 1,5 s chép đầu vòng)
    var LOOPS = {
        'm_halloween_lobby.ogg': [1706947, 0.41], 'm_halloween_play.ogg': [1096855, 0.58],
        'm_noel_lobby.ogg': [1396298, 0.56], 'm_noel_play.ogg': [1456976, 0.27]
    };
    var NAMES = ['click', 'pick', 'drop', 'match', 'serve', 'arrive', 'coin', 'win', 'lose', 'tick', 'crack', 'tear',
                 'coffin', 'creak', 'boost', 'smash', 'freeze', 'wrong', 'whoosh'];
    // tơ nhện / đá rêu / xác ướp / quan tài <-> băng giá / khối băng / ruy băng quà / lò nướng
    var THEMED = { crack: 1, tear: 1, creak: 1, coffin: 1 };
    var _inited = false, _musicOn = false, _where = 'lobby', _track = null;

    function file(name, th) {
        if (THEMED[name]) name += (th || SSArt.theme) === 'halloween' ? '_h' : '_n';
        return DIR + name + '.ogg';
    }

    function init() {
        if (_inited) return;
        _inited = true;
        try {
            for (var i = 0; i < NAMES.length; i++) {
                var th = THEMED[NAMES[i]] ? ['halloween', 'noel'] : [null];  // đổi theme ở sảnh không cần nạp lại
                for (var j = 0; j < th.length; j++) cc.audioEngine.preloadEffect(file(NAMES[i], th[j]));
            }
        } catch (e) { cc.log('SSSound.init: ' + e); }
    }

    function play(name) {
        if (!SSSave.get().sfx) return;
        try { cc.audioEngine.playEffect(file(name), false); } catch (e) { /* thiếu tiếng thì thôi */ }
    }

    /** Bài theo theme đang chạy (SSArt.theme) + nơi đang đứng: 'lobby' = sảnh, 'play' = bàn chơi. */
    function track(where) {
        var th = SSArt.theme === 'halloween' ? 'halloween' : 'noel';
        return 'm_' + th + '_' + (where === 'play' ? 'play' : 'lobby') + '.ogg';
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp PFSound / MinesweeperSoundEngine (gốc RoyalMatchSound, luật anh 02/11 "loop mượt mà, không khựng ở đoạn
     * loop"). Không dùng playMusic(.., true): trên Android đó là MediaPlayer.setLooping, hết file mới tua về 0 và giải mã
     * lại, chỗ nối hở. File m_* = vòng + 1,5 s chép đầu vòng (tools/ss_music.py). Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * Game không gọi cc.director.pause: tạm dừng ván (SSBoard.onBack) tắt hẳn nhạc bằng music(false) rồi RESUME phát lại
     * từ đầu như bản playMusic cũ, nên không cần giữ / thả hai bản theo popup.
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_SR = 32000, M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
    var _m = { path: '', loop: 0, warm: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0, ds: [], meas: false,
               last: 0, dt: 1 / 60, iv: null };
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
        var v = MUSIC_VOL;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('SSSound nhac nen: ban dang phat tat, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) { /* bỏ qua */ }
                _mSetVol(_m.nxt, v);                // bản chờ mở ở âm lượng 0 (st 2) / đang nâng dở (st 3)
                _m.cur = _m.nxt;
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
                // hết kênh AudioEngine thì play2d trả -1: thử lại khung sau
                var id = AE.play2d(_m.path, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM (máy mở bản mới lúc nhanh lúc chậm); kẹt quá thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) { /* bỏ qua */ }
            if (tn >= _m.warm || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            // app ra nền rồi vào lại: AudioEngine::resumeAll() mở luôn cả bản đang chờ -> dừng lại nó
            try { if (AE.getState(_m.nxt) === 1) AE.pause(_m.nxt); } catch (e) { /* bỏ qua */ }
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { /* bỏ qua */ }
            if (tc + _m.dt * 0.5 >= _m.loop + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) { /* bỏ qua */ }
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
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) { /* bỏ qua */ }
                cc.log('SSSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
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

    function _loopStart(path, lp) {
        _m.path = path; _m.loop = lp[0] / M_SR; _m.warm = lp[1];
        _m.cur = AE.play2d(path, false, MUSIC_VOL);
        _m.st = 0; _m.last = 0;
        if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
    }

    /** on: bật / tắt nhạc (vẫn theo cờ music của hồ sơ). where bỏ trống = giữ nơi lần trước (nút nhạc, chơi tiếp). */
    function music(on, where) {
        if (where) _where = where;
        var want = !!on && SSSave.get().music, t = want ? track(_where) : null;
        if (want === _musicOn && t === _track) return;
        _musicOn = want;
        _track = t;
        _loopStop();                                    // đổi bài (sảnh / bàn chơi / theme) hay tắt: bỏ bộ lặp cũ
        try {
            if (want && AE && LOOPS[t]) { cc.audioEngine.stopMusic(false); _loopStart(DIR + t, LOOPS[t]); }
            else if (want) { cc.audioEngine.setMusicVolume(MUSIC_VOL); cc.audioEngine.playMusic(DIR + t, true); }
            else cc.audioEngine.stopMusic(true);
        } catch (e) { cc.log('SSSound.music: ' + e); }
    }

    function stopAll() {
        _loopStop();
        try {
            cc.audioEngine.stopMusic(true);
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { cc.log('SSSound.stopAll: ' + e); }
        _musicOn = false;
        _track = null;
    }

    return { init: init, play: play, music: music, stopAll: stopAll };
})();
