// FILE: src/jsGames/SandHaul/SHSound.js
/**
 * Âm thanh Sky Sand: Airport Jam (ZPS ElevenLabs 13/11, anh "ok" lô 62 credit; xử lý: tools/sandhaul/sound.py). Tiếng
 * res/SandHaul/sound/s_<tên>.ogg (mono 32 kHz), nhạc m_bgm.ogg (vòng 32 ô @100 BPM = 76,805 s + 1,5 s nối; sảnh + bàn
 * dùng chung bài, chỉ đổi âm lượng). Thiếu file = im, không lỗi. Bật / tắt theo SHSave.get().set (music / sound / vibrate).
 *
 *   SHSound.play('tap');  SHSound.music(true, 'game');  SHSound.flow(n, dt)  (n = số hạt đang bay, mỗi khung)
 *   SHSound.vibrate('full')  (rung khi đầy / cất cánh / húc, theo cài đặt VIBRATE)
 *
 * Tên tiếng: tap (chạm máy bay đi, 3 bản lệch cao độ), blocked (bị chặn, bật lại), bonk (húc nhẹ xe chắn), arrive (vào
 * đường lăn), sand (cát chảy — 3 đoạn, phát lại mỗi 0,22-0,4 s khi có hạt bay, dày hơn theo số hạt: bản gốc RTPC Flowrate =
 * clamp(floor(hạt bay / D) + 1, 1, 100), D = 4 ở nhóm 29), full (đầy 100 %), takeoff, win, lose, coin, button, popup,
 * slot (thêm chỗ), hammer / wand / rainbow (3 đạo cụ; 'booster' = wand; rainbow = tiếng vút xoáy của Shuffle cũ, 16/11).
 */
var SHSound = (function () {
    var DIR = 'res/SandHaul/sound/';
    var NAMES = ['blocked', 'bonk', 'arrive', 'full', 'takeoff', 'win', 'lose', 'coin', 'button', 'popup', 'slot',
                 'hammer', 'wand', 'rainbow'];
    var VAR = { tap: 3, sand: 3 };                  // tên -> số biến thể s_<tên>0..n-1 (chọn ngẫu nhiên)
    var ALIAS = { booster: 'wand' };
    // giây tối thiểu giữa hai lần cùng tiếng (nhiều máy bay vào làn / bấm dồn trong một khung)
    var GAP = { tap: 0.06, arrive: 0.12, blocked: 0.15, bonk: 0.12, full: 0.12, takeoff: 0.25, coin: 0.1, popup: 0.15 };
    var SFX = {}, _last = {}, _ok = {}, _inited = false, _flowT = 0;
    (function () {
        var i, k;
        for (i = 0; i < NAMES.length; i++) SFX[NAMES[i]] = [DIR + 's_' + NAMES[i] + '.ogg'];
        for (k in VAR) if (VAR.hasOwnProperty(k)) {
            SFX[k] = [];
            for (i = 0; i < VAR[k]; i++) SFX[k].push(DIR + 's_' + k + i + '.ogg');
        }
    })();
    // chỗ phát -> âm lượng nhạc (cùng một bài)
    var MUSIC_PATH = DIR + 'm_bgm.ogg', MUSIC_VOL = { lobby: 0.38, game: 0.45 };
    var _kind = 'lobby', _want = false, _vol = 0.38;

    function on(k) { var s = SHSave.get().set; return !!s[k]; }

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
        try {
            for (var k in SFX) if (SFX.hasOwnProperty(k)) {
                for (var i = 0; i < SFX[k].length; i++) if (_has(SFX[k][i])) cc.audioEngine.preloadEffect(SFX[k][i]);
            }
        } catch (e) { cc.log('SHSound.init: ' + e); }
    }

    /**
     * Phát tiếng `name` (biến thể ngẫu nhiên nếu có); cùng tiếng trong GAP giây vừa rồi thì bỏ. gain (0..1, tuỳ chọn) = phát
     * NHỎ hơn (sảnh 16/11: máy bay cất cánh / đụng nhau ở sân kẹt) qua jsb.AudioEngine; không có AudioEngine thì phát thường.
     */
    function play(name, gain) {
        name = ALIAS[name] || name;
        var f = SFX[name];
        if (!f || !cc.audioEngine || !on('sound')) return;
        init();
        var now = Date.now(), g = (GAP[name] || 0.04) * 1000;
        if (_last[name] && now - _last[name] < g) return;
        _last[name] = now;
        var p = f[f.length > 1 ? Math.floor(Math.random() * f.length) : 0];
        if (!_has(p)) return;
        try {
            if (gain !== undefined && gain < 1 && AE) AE.play2d(p, false, Math.max(0, gain));
            else cc.audioEngine.playEffect(p, false);
        } catch (e) { cc.log('SHSound: ' + e); }
    }

    /** Gọi mỗi khung với số hạt đang bay: phát 'sand' định kỳ, nhịp dày hơn khi nhiều hạt (thay cho RTPC của bản gốc). */
    function flow(n, dt) {
        if (n <= 0) { _flowT = 0; return; }
        var D = 4, rt = Math.min(100, Math.max(1, Math.floor(n / D) + 1));
        _flowT -= dt;
        if (_flowT > 0) return;
        _flowT = rt > 40 ? 0.22 : (rt > 10 ? 0.3 : 0.4);
        play('sand');
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp BPSound / ALSound: playMusic(.., true) trên Android là MediaPlayer.setLooping, hết file mới tua về 0,
     * chỗ nối hở. Tự lặp bằng HAI bản cùng file (jsb.AudioEngine):
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * M_WARM = quãng lặng nhất 0,3-3 s đầu vòng (tools/sandhaul/sound.py in ra).
     */
    var LOOP = 76.8050, M_WARM = 1.31;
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
            cc.log('SHSound nhac: ban dang phat tat, st ' + _m.st);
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
                cc.log('SHSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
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

    /** Nhạc nền bật / tắt; kind 'lobby' | 'game' (bỏ trống = giữ chỗ cũ) chỉ đổi âm lượng, bài chạy tiếp không ngắt. */
    function music(want, kind) {
        if (kind) _kind = kind;
        want = !!want && on('music') && _has(MUSIC_PATH) && !!cc.audioEngine;
        _vol = MUSIC_VOL[_kind] || 0.4;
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
        } catch (e) { cc.log('SHSound.music: ' + e); }
    }

    function vibrate(kind) {
        if (!on('vibrate')) return;
        var sec = kind === 'takeoff' ? 0.05 : (kind === 'bump' ? 0.02 : 0.03);
        try { if (cc.Device && cc.Device.vibrate) cc.Device.vibrate(sec); } catch (e) { cc.log('SHSound.vibrate: ' + e); }
    }

    function stopAll() {
        _want = false;
        _loopStop();
        if (!cc.audioEngine) return;
        try {
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.stopMusic(false);
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { cc.log('SHSound: ' + e); }
    }

    return { NAMES: NAMES, init: init, play: play, music: music, flow: flow, vibrate: vibrate, stopAll: stopAll };
})();
