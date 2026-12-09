// FILE: src/jsGames/BrewPop/BPSound.js
/**
 * Âm thanh Brew Pop!. Nhạc (ZPS ElevenLabs, vòng 32 ô @96 BPM + 1,5 s nhạc nối sau vòng): bàn chơi m_hut.ogg (12/11,
 * anh "Làm nhạc luôn nhé", tools: bp-art/audio/bp_music.py), sảnh riêng m_lobby.ogg (13/11, anh "Dùng cách nào trải nghiệm
 * tốt nhất nhé" = nhạc sảnh riêng như gốc + giọng riêng 9 khách). Tiếng s_<tên>.ogg: 66 file (tools/bp_sound.py cắt + cân
 * âm lượng từ bản ZPS); tiếng vụn lặp nhiều có biến thể (VAR: chọn ngẫu nhiên), tiếng dồn trong một khung thì chặn bằng
 * khoảng cách tối thiểu (GAP). Cài đặt nhạc / tiếng / rung ở BPSave.get().set (popup PAUSED).
 */
var BPSound = (function () {
    var DIR = 'res/BrewPop/snd/';
    var NAMES = ['bell', 'bo_auto', 'bo_pick', 'bo_shift', 'bo_stack', 'box', 'chain', 'chest', 'click', 'coin', 'coins',
                 'confetti', 'crate', 'day', 'dish', 'done', 'drink', 'eat', 'fail', 'fly', 'gem', 'hard', 'heart', 'ice',
                 'lock', 'logo', 'lose', 'merge', 'newthing', 'popup', 'popup_close', 'reward', 'saveme', 'scene', 'serve',
                 'st_board', 'st_cauldron', 'st_coat', 'st_filler', 'st_griddle', 'tab', 'upgrade', 'warn', 'win'];
    var CHARS = ['goblin', 'fairy', 'wizard', 'hood', 'knight', 'cat', 'dragon', 'ogre', 'owl'];
    var VAR = { pick: 3, land: 3 };                  // tên -> số biến thể s_<tên>0..n-1
    // sao popup thắng: tiếng "ting" nấu xong; cối / lồng pha lê (thực đơn thuốc cũ) không còn file -> tiếng thớt / bột
    var ALIAS = { star: 'done', st_mortar: 'st_board', st_infuser: 'st_coat',
                  // trạm tiệm 2-3 (17/11) mượn tiếng trạm tiệm 1 gần nhất: xay / bào = thớt, pha / lắc = vòi, lò / khuôn = vỉ,
                  // máy xay sinh tố = chảo
                  st_grinder: 'st_board', st_maker: 'st_filler', st_oven: 'st_griddle', st_conemaker: 'st_griddle',
                  st_blender: 'st_cauldron', st_shaver: 'st_board', st_mixer: 'st_filler' };
    // giây tối thiểu giữa hai lần cùng tiếng (một lần chạm nhả nhiều món / nhiều thùng hạ cùng khung)
    var GAP = { pick: 0.07, land: 0.06, fail: 0.25, crate: 0.25, fly: 0.12, merge: 0.08, coin: 0.12, ice: 0.15,
                chain: 0.15, lock: 0.15, done: 0.1, dish: 0.12, serve: 0.1, bell: 0.4, warn: 1.0, coins: 0.3,
                st_cauldron: 1.2, st_filler: 1.2, st_griddle: 1.2, st_board: 1.2, st_coat: 1.2 };   // trạm nấu liên tục: thưa ra
    var SFX = {}, _last = {};
    (function () {
        var i, k;
        for (i = 0; i < NAMES.length; i++) SFX[NAMES[i]] = [DIR + 's_' + NAMES[i] + '.ogg'];
        for (k in VAR) if (VAR.hasOwnProperty(k)) {
            SFX[k] = [];
            for (i = 0; i < VAR[k]; i++) SFX[k].push(DIR + 's_' + k + i + '.ogg');
        }
        for (i = 0; i < CHARS.length; i++) {
            SFX['v_' + CHARS[i] + '_ok'] = [DIR + 's_v_' + CHARS[i] + '_ok.ogg'];
            SFX['v_' + CHARS[i] + '_bad'] = [DIR + 's_v_' + CHARS[i] + '_bad.ogg'];
        }
    })();
    // chỗ phát -> [bài, âm lượng]
    var MUSIC = { lobby: ['lobby', 0.38], game: ['hut', 0.5] };
    var _cur = null, _song = '', _vol = 0.5, _ok = {}, _inited = false;

    function set() { return (typeof BPSave !== 'undefined' && BPSave.get().set) || { music: 1, sound: 1, vib: 1 }; }

    function _has(path) {
        var v = _ok[path];
        if (v === undefined) {
            try { v = (typeof jsb !== 'undefined' && jsb.fileUtils) ? jsb.fileUtils.isFileExist(path) : true; } catch (e) { v = false; }
            _ok[path] = v;
        }
        return v;
    }

    function init() {
        if (_inited || !cc.audioEngine) return;
        _inited = true;
        try {
            for (var k in SFX) if (SFX.hasOwnProperty(k)) {
                for (var i = 0; i < SFX[k].length; i++) if (_has(SFX[k][i])) cc.audioEngine.preloadEffect(SFX[k][i]);
            }
        } catch (e) { cc.log('BPSound.init: ' + e); }
    }

    /** Phát tiếng `name` (biến thể ngẫu nhiên nếu có); cùng tiếng trong GAP giây vừa rồi thì bỏ. */
    function play(name) {
        name = ALIAS[name] || name;
        var f = SFX[name];
        if (!f || !cc.audioEngine || !set().sound) return;
        var now = Date.now(), g = (GAP[name] || 0.04) * 1000;
        if (_last[name] && now - _last[name] < g) return;
        _last[name] = now;
        try { cc.audioEngine.playEffect(f[f.length > 1 ? Math.floor(Math.random() * f.length) : 0], false); } catch (e) { /* thiếu tiếng thì thôi */ }
    }

    /** Giọng khách: nhân vật `ch` vui (ok) / giận. */
    function voice(ch, ok) { play('v_' + ch + (ok ? '_ok' : '_bad')); }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp ALSound / MinesweeperSoundEngine: playMusic(.., true) trên Android là MediaPlayer.setLooping, hết file
     * mới tua về 0, chỗ nối hở. Tự lặp bằng HAI bản cùng file (jsb.AudioEngine):
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * M_WARM = quãng lặng nhất 0,3-3 s đầu vòng (bp_music.py).
     */
    var LOOPS = { hut: [80.0010, 1.71], lobby: [79.9934, 2.83] };
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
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
        var v = _vol;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('BPSound nhac: ban dang phat tat, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) { /* bỏ qua */ }
                _m.cur = _m.nxt;
                _mSetVol(_m.cur, v);                // bản chờ mở ở âm lượng 0: không đặt lại là câm tới vòng nối sau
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
                cc.log('BPSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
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

    /** Nhạc nền theo chỗ ('lobby' / 'game'); null = tắt. Cùng bài thì chỉ đổi âm lượng (nhạc chạy tiếp). */
    function music(kind, force) {
        _cur = kind;
        var M = kind ? MUSIC[kind] : null;
        if (!M || !set().music) { _song = ''; _loopStop(); try { cc.audioEngine.stopMusic(false); } catch (e) { /* bỏ qua */ } return; }
        _vol = M[1];
        if (!force && M[0] === _song) {
            if (AE && _m.cur >= 0) {
                if (_m.st < 3) _mSetVol(_m.cur, _vol);
            } else {
                try { cc.audioEngine.setMusicVolume(_vol); } catch (e) { /* bỏ qua */ }
            }
            return;
        }
        _song = M[0];
        _loopStop();
        try {
            var path = DIR + 'm_' + M[0] + '.ogg';
            if (!_has(path)) { cc.audioEngine.stopMusic(false); return; }
            if (AE && LOOPS[M[0]]) {
                cc.audioEngine.stopMusic(false);
                _m.path = path; _m.loop = LOOPS[M[0]][0]; _m.warm = LOOPS[M[0]][1];
                _m.cur = AE.play2d(path, false, _vol);
                _m.st = 0; _m.last = 0;
                if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
                return;
            }
            cc.audioEngine.setMusicVolume(_vol);
            cc.audioEngine.playMusic(path, true);
        } catch (e) { cc.log('BPSound.music: ' + e); }
    }

    function applySettings() { music(_cur, true); }

    function vibrate(ms) {
        if (!set().vib) return;
        try { if (typeof jsb !== 'undefined' && jsb.Device && jsb.Device.vibrate) jsb.Device.vibrate((ms || 30) / 1000); } catch (e) {}
    }

    function stopAll() {
        _cur = null; _song = '';
        _loopStop();
        try {
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.stopMusic(false);
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { /* bỏ qua */ }
    }

    return { init: init, play: play, voice: voice, music: music, applySettings: applySettings, vibrate: vibrate,
             stopAll: stopAll };
})();
