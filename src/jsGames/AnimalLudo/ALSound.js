// FILE: src/jsGames/AnimalLudo/ALSound.js
/**
 * ALSound — âm thanh ANIMAL LUDO: res/AnimalLudo/sound/s_<id>.ogg (tiếng), m_<id>.ogg (nhạc: title, match, win, lose;
 * nhạc ván theo đảo m_isle_<đảo>.ogg; title / win / lose / đảo đều ZPS Media 31/10, 5 đảo đều có bài; m_match chép của Bomb Knight đã gỡ 10/11).
 * Tiếng s_* là ZPS Media 09/11 (tools/al/sound.py). File thiếu thì bỏ qua im lặng.
 * Cùng một tiếng dồn trong 45 ms chỉ phát một lần (nhảy nhiều ô liền nhau không chồng tiếng).
 */
var ALSound = (function () {
    var DIR = 'res/AnimalLudo/sound/';
    var MUSIC_VOL = 0.5, ONCE = { win: 1, lose: 1 };
    var _ok = {}, _cur = '', _last = {}, _inited = false;

    function prof() { return typeof ALSave !== 'undefined' ? ALSave.get() : { sfx: true, music: true }; }

    function _has(path) {
        var v = _ok[path];
        if (v === undefined) v = _ok[path] = ALArt.exists(path);
        return v;
    }

    function init() {
        if (_inited) return;
        _inited = true;
        var pre = ['tick', 'dice', 'hop', 'exit', 'kick', 'fly', 'click', 'combo'];
        try {
            for (var i = 0; i < pre.length; i++) {
                var p = DIR + 's_' + pre[i] + '.ogg';
                if (_has(p)) cc.audioEngine.preloadEffect(p);
            }
        } catch (e) { cc.log('ALSound.init: ' + e); }
    }

    function sfx(id) {
        if (!prof().sfx) return;
        var path = DIR + 's_' + id + '.ogg';
        if (!_has(path)) return;
        var now = Date.now();
        if (_last[id] && now - _last[id] < 45) return;
        _last[id] = now;
        try { cc.audioEngine.playEffect(path, false); } catch (e) { /* thiếu tiếng thì thôi */ }
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * 10/11 (anh: "bài nào lặp ngắt quãng ảnh hưởng trải nghiệm thì sửa"): playMusic(.., true) trên Android là
     * MediaPlayer.setLooping, hết file mới tua về 0, chỗ nối hở. Chép bộ lặp PFSound / MinesweeperSoundEngine.
     * File m_title / m_isle_* = vòng theo ô nhịp + 1,5 s nhạc nối sau vòng (tools/al/music.py in ra LOOPS = [giây vòng,
     * M_WARM]). Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * Ludo không gọi cc.director.pause nên setInterval chạy suốt.
     */
    var LOOPS = {
        title: [44.4397, 0.15], isle_meadow: [51.4304, 0.37], isle_desert: [46.1513, 0.41], isle_frost: [50.4063, 0.32],
        isle_volcano: [52.0000, 0.55], isle_shadow: [49.9945, 0.41]
    };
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
        var v = MUSIC_VOL;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('ALSound nhac: ban dang phat tat, st ' + _m.st);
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
                cc.log('ALSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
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

    function music(id, force) {
        if (!force && id === _cur) return;
        _cur = id || '';
        _loopStop();
        try {
            var path = DIR + 'm_' + id + '.ogg';
            if (!id || !prof().music || !_has(path)) { cc.audioEngine.stopMusic(false); return; }
            if (AE && LOOPS[id]) {
                cc.audioEngine.stopMusic(false);
                _m.path = path; _m.loop = LOOPS[id][0]; _m.warm = LOOPS[id][1];
                _m.cur = AE.play2d(path, false, MUSIC_VOL);
                _m.st = 0; _m.last = 0;
                if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
                return;
            }
            cc.audioEngine.setMusicVolume(MUSIC_VOL);
            cc.audioEngine.playMusic(path, !ONCE[id]);
        } catch (e) { cc.log('ALSound.music: ' + e); }
    }

    /** Có file nhạc m_<id>.ogg không. */
    function hasMusic(id) { return !!id && _has(DIR + 'm_' + id + '.ogg'); }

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

    return { init: init, sfx: sfx, music: music, hasMusic: hasMusic, applySettings: applySettings, stopAll: stopAll };
})();
