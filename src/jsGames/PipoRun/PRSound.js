// FILE: src/jsGames/PipoRun/PRSound.js
/**
 * Âm thanh Super Pipo Run (engine mới PRWorld, 11/11/2026): engine đẩy tên sự kiện mỗi khung (world.ev), onEvents đổi ra
 * tiếng / câu nhạc; nhạc khu theo theme của khu (sự kiện 'area'). Tiếng hiệu ứng + câu nhạc ngắn ZPS (tools/pipo/sfx.py),
 * nhạc nền sáng tác mới ZPS / ElevenLabs (tools/pipo/music.py), lặp liền bằng hai bản (mục NHẠC NỀN LẶP LIỀN).
 * "Sắp hết giờ": sau câu nhạc báo giờ, nhạc khu phát bản nhanh (*_fast, ffmpeg atempo).
 * Bật / tắt MUSIC trong bảng tạm dừng: setMusic(on) — bật lại thì nhạc khu (hoặc nhạc sao) chạy lại khi đóng bảng (anh 11/11:
 * "chọn music off thì tắt, chọn lại on thì music không bật lại").
 */
var PRSound = (function () {
    var DIR = 'res/PipoRun/sound/';
    // sự kiện engine -> tiếng
    var SFX = { jump: 'jump_small', jumpbig: 'jump_big', bump: 'bump', bumpwall: 'bump', stomp: 'stomp', kick: 'kick',
                cannon: 'blast', throw: 'fireball',
                pipe: 'pipe', shrink: 'pipe', shoot: 'fireball', pole: 'flagpole', coin: 'coin', itemup: 'sprout',
                vine: 'vine', bossfire: 'flame', tick: 'tick', grow: 'powerup', powerup: 'powerup', '1up': 'oneup',
                bossfall: 'boss_fall', bossdie: 'boss_fall', bosshit: 'kick', 'break': 'brick', bridge: 'bump',
                valve: 'kick', spring: 'jump_big', swim: 'stomp', firework: 'blast', fwlaunch: 'fireball', pipeclear: 'coin' };
    var THEME = { day: 'm_ground', night: 'm_ground', water: 'm_water', cave: 'm_under', castle: 'm_castle' };
    var JINGLE_S = { j_hurry: 2.0, j_death: 2.73, j_clear: 5.62, j_castle: 5.0, j_gameover: 5.87, j_victory: 6.59 };
    var MUSIC_VOL = 0.6, JINGLE_VOL = 0.9;
    var _inited = false, _theme = '', _star = false, _hurry = false, _cur = '', _on = true, _last = {}, _jEnd = 0,
        _playing = false;

    function prof() { return typeof PRSave !== 'undefined' ? PRSave.get() : { sfx: true, music: true }; }

    function init() {
        if (_inited) return;
        _inited = true;
        var all = ['pause', 'click', 'select', 'j_death', 'j_gameover'], k;
        for (k in SFX) if (all.indexOf(SFX[k]) < 0) all.push(SFX[k]);
        try { for (var i = 0; i < all.length; i++) cc.audioEngine.preloadEffect(DIR + all[i] + '.ogg'); }
        catch (e) { cc.log('PRSound.init: ' + e); }
    }

    function play(name) {
        if (!prof().sfx) return;
        var now = Date.now();
        if (_last[name] && now - _last[name] < 40) return;      // cùng tiếng dồn trong 1-2 khung: phát một lần
        _last[name] = now;
        try { cc.audioEngine.playEffect(DIR + name + '.ogg', false); } catch (e) { /* thiếu tiếng thì thôi */ }
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * 10/11 (anh: "bài nào lặp ngắt quãng ảnh hưởng trải nghiệm thì sửa"): playMusic(.., true) trên Android là
     * MediaPlayer.setLooping, hết file mới tua về 0, chỗ nối hở — vòng dưới nước cũ 7,5 s là cứ 7,5 s khựng một lần.
     * Chép bộ lặp PFSound / MinesweeperSoundEngine. File m_* = vòng + 1,5 s nhạc nối sau vòng (tools/pipo/music.py in ra
     * LOOPS = [giây vòng, M_WARM]). Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * PRPlay không dùng cc.director.pause nên setInterval vẫn chạy; tạm dừng thì _loopHold dừng cả hai bản.
     */
    var LOOPS = {
        m_ground: [46.0010, 0.30], m_ground_fast: [36.8008, 0.54], m_water: [60.0096, 0.52], m_water_fast: [48.0077, 0.15],
        m_under: [74.9957, 0.37], m_under_fast: [59.9966, 0.29], m_castle: [75.4276, 0.54], m_castle_fast: [60.3421, 0.25],
        m_star: [21.8092, 0.41], m_title: [24.0004, 0.39]
    };
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
    var _m = { path: '', loop: 0, warm: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0, ds: [], meas: false,
               last: 0, dt: 1 / 60, iv: null, held: false };
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) { /* bỏ qua */ }

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) { /* bỏ qua */ } } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) { /* bỏ qua */ } } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        if (_m.held || _m.cur < 0) return;
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        var v = MUSIC_VOL;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('PRSound nhac: ban dang phat tat, st ' + _m.st);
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
                cc.log('PRSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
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
        _m.cur = _m.nxt = -1; _m.st = 0; _m.last = 0; _m.held = false;
    }

    /** Dừng / chạy lại cả hai bản theo tạm dừng (st 2: nxt đang dừng sẵn, để nguyên). */
    function _loopHold(on) {
        if (!AE || _m.cur < 0 || _m.held === !!on) return;
        _m.held = !!on;
        var ids = [_m.cur];
        if (_m.st === 1 || _m.st === 3) ids.push(_m.nxt);
        for (var i = 0; i < ids.length; i++) {
            if (ids[i] < 0) continue;
            try { if (on) AE.pause(ids[i]); else AE.resume(ids[i]); } catch (e) { /* bỏ qua */ }
        }
        _m.last = 0;
    }

    function music(name, loop) {
        if (name === _cur) return;
        _cur = name;
        _loopStop();
        try {
            _playing = false;
            if (!name || !prof().music || !_on) { cc.audioEngine.stopMusic(false); return; }
            _playing = true;
            var lp = loop && AE ? LOOPS[name] : null;
            if (lp) {
                cc.audioEngine.stopMusic(false);
                _m.path = DIR + name + '.ogg'; _m.loop = lp[0]; _m.warm = lp[1];
                _m.cur = AE.play2d(_m.path, false, MUSIC_VOL);
                _m.st = 0; _m.last = 0;
                if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
                return;
            }
            cc.audioEngine.setMusicVolume(MUSIC_VOL);
            cc.audioEngine.playMusic(DIR + name + '.ogg', !!loop);
        } catch (e) { cc.log('PRSound.music: ' + e); }
    }

    /**
     * Câu nhạc sự kiện (chết, hết ván, qua màn, lâu đài, sắp hết giờ): bật nhạc thì phát ở kênh nhạc, to hơn nhạc nền.
     * Tắt nhạc mà bật tiếng thì vẫn phát qua kênh tiếng hiệu ứng — bản gốc không có nút tắt nhạc, chết mà im là mất
     * hẳn tiếng thua (anh báo 28/10).
     */
    function jingle(name) {
        _cur = '';
        _loopStop();
        if (!name) { try { cc.audioEngine.stopMusic(false); } catch (e) { /* bỏ qua */ } return; }
        try {
            if (prof().music && _on) {
                _cur = name;
                cc.audioEngine.setMusicVolume(JINGLE_VOL);
                cc.audioEngine.playMusic(DIR + name + '.ogg', false);
                return;
            }
            cc.audioEngine.stopMusic(false);
        } catch (e) { cc.log('PRSound.jingle: ' + e); }
        play(name);
    }

    /** Nhạc nền đang phải phát (sao > khu; sắp hết giờ thì bản nhanh). */
    function areaTrack() {
        if (_star) return 'm_star';
        var n = THEME[_theme] || '';
        if (n && _hurry) n += '_fast';
        return n;
    }

    /** Câu nhạc; back = true: hết câu thì trả nhạc khu (báo giờ), false: giữ im (chết / qua màn). */
    function jingleThen(name, back) {
        jingle(name);
        _jEnd = back ? Date.now() + (JINGLE_S[name] || 2) * 1000 : 0;
        if (!back) _hold = true;
    }
    var _hold = false;

    function _area() { if (!_jEnd && !_hold) { _cur = ''; music(areaTrack(), true); } }

    /** Sự kiện engine của một khung. */
    function onEvents(wd) {
        for (var i = 0; i < wd.evN; i++) {
            var ev = wd.ev[i], s = SFX[ev];
            if (s) play(s);
            switch (ev) {
                case 'area': _theme = wd.area.theme; _star = wd.p.star > PRFeel.STAR_MUSIC_LEFT; _hold = false; _area(); break;
                case 'star': _star = true; _area(); break;
                case 'starend': _star = false; _area(); break;
                case 'hurry': _hurry = true; jingleThen('j_hurry', true); break;
                case 'die': _star = false; jingleThen('j_death', false); break;
                case 'clearmusic': _star = false; jingleThen('j_clear', false); break;
                case 'worldclear':
                    _star = false;
                    jingleThen(wd.level === PRLevels.order[PRLevels.order.length - 1] ? 'j_victory' : 'j_castle', false);
                    break;
            }
        }
    }

    /** Mỗi khung: câu nhạc báo giờ xong thì trả nhạc khu (bản nhanh). */
    function update() {
        if (_jEnd && Date.now() >= _jEnd) { _jEnd = 0; _cur = ''; music(areaTrack(), true); }
    }

    function gameOver() { _star = false; jingleThen('j_gameover', false); }

    function newGame() { _theme = ''; _star = false; _hurry = false; _cur = ''; _jEnd = 0; _hold = false; }
    function newLevel() { _hurry = false; _star = false; _jEnd = 0; _hold = false; }

    function pause(on) {
        _on = !on;
        _loopHold(on);
        try {
            if (on) cc.audioEngine.pauseMusic(); else cc.audioEngine.resumeMusic();
        } catch (e) { /* bỏ qua */ }
        // bật lại MUSIC lúc đang tạm dừng: music() đã bỏ qua vì _on = false -> mở lúc đóng bảng
        if (!on && prof().music && !_playing && !_jEnd && !_hold) { _cur = ''; music(areaTrack(), true); }
    }

    /** Nút MUSIC (bảng tạm dừng / sảnh). */
    function setMusic(on) {
        if (!on) {
            _loopStop();
            try { cc.audioEngine.stopMusic(false); } catch (e) { /* bỏ qua */ }
            _playing = false;
            return;
        }
        if (_on && !_jEnd && !_hold) { _cur = ''; music(areaTrack(), true); }
    }

    function stopAll() {
        _loopStop();
        try {
            cc.audioEngine.stopMusic(true);
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { cc.log('PRSound.stopAll: ' + e); }
        _cur = ''; _theme = ''; _star = false; _on = true; _jEnd = 0; _playing = false; _hold = false;
    }

    function refreshMusic() { setMusic(prof().music); }

    return { init: init, play: play, music: music, onEvents: onEvents, update: update, gameOver: gameOver,
             newGame: newGame, newLevel: newLevel, pause: pause, setMusic: setMusic, stopAll: stopAll,
             refreshMusic: refreshMusic };
})();
