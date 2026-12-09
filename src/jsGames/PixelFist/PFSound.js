// FILE: src/jsGames/PixelFist/PFSound.js
/**
 * PFSound — âm thanh PixelFist: res/PixelFist/sound/s_<id>.ogg (tiếng), v_<id>.ogg (giọng xướng: round1..final, fight, ko,
 * perfect, timeup, youwin, youlose, draw), m_<id>.ogg (nhạc: title, select, vs, st_<sàn>, win, lose, ending).
 * Nguồn ZPS 29/10, dựng bằng tools/pf/sound.py; nhạc 9 sàn m_st_<sàn> ZPS 09-10/11, dựng bằng tools/pf/stage_music.py.
 * m_ending dùng lại m_title (ALIAS). File nào chưa có thì bỏ qua im lặng, hỏi tồn tại một lần rồi nhớ.
 * Nhạc nền nhỏ hơn tiếng đánh (MUSIC_VOL); nhạc ngắn VS / thắng / thua phát một lần (ONCE). audioEngine dùng chung với
 * sảnh nên stopAll trả âm lượng nhạc về 1.
 * Tiếng theo sự kiện của PFMatch: onEvents(m, playerIdx) đọc m.evs[0..evN).
 */
var PFSound = (function () {
    var DIR = 'res/PixelFist/sound/';
    var HIT = ['s_hit_l', 's_hit_l', 's_hit_m', 's_hit_h', 's_hit_h'];
    var MUSIC_VOL = 0.6, JINGLE_VOL = 0.9;
    var ONCE = { vs: 1, win: 1, lose: 1 }, ALIAS = { ending: 'title' };
    // nhạc lặp liền (mục NHẠC SÀN LẶP LIỀN): [số mẫu của vòng ở 32 kHz, M_WARM giây] — tools/pf/stage_music.py in ra
    var LOOPS = {
        st_okinawa: [2238032, 0.51], st_hongkong: [2130525, 0.40], st_stadium: [2242809, 0.28], st_rio: [2247709, 0.52],
        st_iga: [2047939, 0.46], st_bangkok: [2258710, 0.38], st_steppe: [2247936, 0.26], st_london: [2242765, 0.23],
        st_arena: [2252650, 0.59],
        title: [1206928, 0.49], select: [697968, 0.29]      // menu 10/11: bản cũ mờ cuối + playMusic lặp hở
    };
    var _ok = {}, _cur = '', _paused = false, _last = {}, _inited = false;

    function prof() { return typeof PFSave !== 'undefined' ? PFSave.get() : { sfx: true, music: true }; }

    function _has(path) {
        var v = _ok[path];
        if (v === undefined) v = _ok[path] = PFArt.exists(path);
        return v;
    }

    function init() {
        if (_inited) return;
        _inited = true;
        var pre = ['s_hit_l', 's_hit_m', 's_hit_h', 's_block', 's_whiff', 's_proj', 's_land', 's_down', 's_grab', 's_super',
            's_menu', 's_cursor'];
        try {
            for (var i = 0; i < pre.length; i++) if (_has(DIR + pre[i] + '.ogg')) cc.audioEngine.preloadEffect(DIR + pre[i] + '.ogg');
        } catch (e) { cc.log('PFSound.init: ' + e); }
    }

    /** Phát `name` (s_xxx tiếng / v_xxx giọng). Cùng một tiếng dồn trong 40 ms chỉ phát một lần. */
    function play(name) {
        if (!prof().sfx) return;
        var path = DIR + name + '.ogg';
        if (!_has(path)) return;
        var now = Date.now();
        if (_last[name] && now - _last[name] < 40) return;
        _last[name] = now;
        try { cc.audioEngine.playEffect(path, false); } catch (e) { /* thiếu tiếng thì thôi */ }
    }

    function sfx(id) { play('s_' + id); }
    function voice(id) { play('v_' + id); }

    // ── NHẠC SÀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp MinesweeperSoundEngine (gốc RoyalMatchSound, luật anh 02/11 "loop mượt mà, không khựng"). Không dùng
     * playMusic(.., true) cho nhạc sàn: trên Android đó là MediaPlayer.setLooping, hết file mới tua về 0, chỗ nối hở.
     * File m_st_* = vòng + 1,5 s nhạc thật nối sau B. Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * Tạm dừng trận không dùng cc.director.pause nên setInterval vẫn chạy; _loopHold dừng cả hai bản.
     */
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
            cc.log('PFSound nhac san: ban dang phat tat, st ' + _m.st);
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
                cc.log('PFSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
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

    function _loopStart(path, lp) {
        _m.path = path; _m.loop = lp[0] / 32000; _m.warm = lp[1];
        _m.cur = AE.play2d(path, false, MUSIC_VOL);
        _m.st = 0; _m.last = 0; _m.held = false;
        if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
    }

    /** Dừng / chạy lại cả hai bản theo tạm dừng trận (st 2: nxt đang dừng sẵn, để nguyên). */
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

    function music(id, force) {
        if (!force && id === _cur) return;
        _cur = id || '';
        _loopStop();
        try {
            var f = ALIAS[id] || id, path = DIR + 'm_' + f + '.ogg';
            if (!id || !prof().music || !_has(path)) { cc.audioEngine.stopMusic(false); return; }
            if (AE && LOOPS[f]) {
                cc.audioEngine.stopMusic(false);
                _loopStart(path, LOOPS[f]);
                if (_paused) _loopHold(true);
                return;
            }
            cc.audioEngine.setMusicVolume(ONCE[f] ? JINGLE_VOL : MUSIC_VOL);
            cc.audioEngine.playMusic(path, !ONCE[f]);
            if (_paused) cc.audioEngine.pauseMusic();
        } catch (e) { cc.log('PFSound.music: ' + e); }
    }

    function pause(on) {
        _paused = on;
        _loopHold(on);
        try { if (on) cc.audioEngine.pauseMusic(); else cc.audioEngine.resumeMusic(); } catch (e) { /* bỏ qua */ }
    }

    function applySettings() {
        if (!prof().music) { _loopStop(); try { cc.audioEngine.stopMusic(false); } catch (e) { /* bỏ qua */ } }
        else if (_cur) music(_cur, true);
    }

    function stopAll() {
        _cur = '';
        _loopStop();
        try {
            cc.audioEngine.stopMusic(false);
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { /* bỏ qua */ }
    }

    /** Tiếng theo sự kiện một khung của trận. me = chỉ số người chơi (giọng YOU WIN / YOU LOSE). */
    function onEvents(m, me) {
        for (var i = 0; i < m.evN; i++) {
            var e = m.evs[i];
            switch (e.k) {
                case 'hit': play(HIT[e.v] || 's_hit_m'); break;
                case 'block': sfx('block'); break;
                case 'move': sfx(e.v >= 2 ? 'special' : 'whiff'); break;
                case 'proj': sfx('proj'); break;
                case 'clash': sfx('clash'); break;
                case 'jump': sfx('jump'); break;
                case 'land': sfx('land'); break;
                case 'down': sfx('down'); break;
                case 'grab': sfx('grab'); break;
                case 'super': sfx('super'); break;
                case 'parry': sfx('parry'); break;
                case 'armor': sfx('armor'); break;
                case 'tele': sfx('tele'); break;
                case 'dizzy': sfx('dizzy'); break;
                case 'counter': voice('counter'); break;
                case 'round': voice(e.v >= 5 ? 'final' : 'round' + e.v); break;
                case 'fight': voice('fight'); break;
                case 'roundko': sfx('ko'); voice('ko'); break;
                case 'timeup': voice('timeup'); break;
                case 'perfect': voice('perfect'); break;
                case 'winpose': voice(e.i === 2 ? 'draw' : e.i === me ? 'youwin' : 'youlose'); break;
            }
        }
    }

    return { init: init, sfx: sfx, voice: voice, music: music, pause: pause, applySettings: applySettings, stopAll: stopAll,
             onEvents: onEvents };
})();
