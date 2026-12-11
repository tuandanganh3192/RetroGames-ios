// FILE: src/jsGames/CardSnd/CardSnd.js
/**
 * AM THANH CHUNG GAME BAI RESKIN (anh 03/11/2026: "background music lobby/in game khac nhau va hop theme. Cac sound
 * co gang tan dung lai, vi du chia bai, vut bai, thang, thua,... Chi gen moi trong nhung truong hop khong the dung lai")
 * ---------------------------------------------------------------------------------------------------------------
 * - Tieng chung MOI game bai: res/CardSnd/s_<ten><i>.ogg (scratch-mh/card-audio/card_sound.py). Bai: deal / flip /
 *   shuffle / toss / pick / meld / fanfare gen ZPS 03/11; coin / win / lose / click lay lai tu thu vien ZPS cua cac
 *   reskin truoc, tick cua Skewer Sort.
 * - Nhac: moi theme 2 bai (sanh / ban), theme truyen { path, loop } vao CardSnd.music(). File = vong `loop` giay
 *   (80 s) + 1,5 s nhac that sau diem B.
 * - File nay GIONG HET nhau tren moi nhanh reskin game bai (CdnUpdater nap moi duong dan mot lan moi phien app).
 *
 * NHAC NEN LAP LIEN - chep cach cua RMSound (Farm Match, anh 02/11 "80s va phai loop muot ma, khong khung"):
 * khong dung play2d(.., loop = true) (Android = MediaPlayer.setLooping, ho cho noi). Hai ban cung file: ban dang
 * phat `cur` con M_PREP giay toi moc `loop` thi mo ban `nxt` am luong 0, cho chay toi M_WARM roi pause; cur toi
 * loop + p - lat thi resume nxt, hoa M_XF giay, stop cur, doi vai. `lat` hoc dan + luu theo may (chung key voi
 * game casual: cung duong am thanh). Doi bai (sanh <-> ban): bai cu ha dan ~0,3 s roi bai moi len dan.
 */
var CardSnd = (function () {

    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);
    var DIR = 'res/CardSnd/';
    // so ban moi tieng (chon ngau nhien cho do nham) - khop card_sound.py
    var FILES = { deal: 3, flip: 2, shuffle: 2, toss: 3, pick: 2, meld: 2, fanfare: 2, coin: 1, win: 1, lose: 1,
                  click: 1, tick: 1 };
    // cua so chan lap (ms): chia bai / xu bay ra lien tuc thi khong chong tieng
    var GAP = { deal: 45, flip: 40, toss: 60, pick: 50, coin: 80, click: 60, tick: 200 };
    var KEY = 'card_snd';
    var _on = { sfx: true, music: true }, _ready = false, _last = {};

    try {
        var _s = cc.sys.localStorage.getItem(KEY);
        if (_s) { var _o = JSON.parse(_s); _on.sfx = _o.sfx !== false; _on.music = _o.music !== false; }
    } catch (e) {}

    function _file(name, i) { return DIR + 's_' + name + (FILES[name] > 1 ? i : '') + '.ogg'; }

    function _init() {
        if (_ready || !isNative) return;
        _ready = true;
        // file < 128 KB: AudioEngine giai ma san ra PCM -> phat khong tre
        for (var fn in FILES) {
            if (!FILES.hasOwnProperty(fn)) continue;
            for (var fi = 0; fi < FILES[fn]; fi++) {
                try { cc.audioEngine.preloadEffect(_file(fn, fi)); } catch (e) {}
            }
        }
    }

    /** Phat tieng `name` (ban `i`; bo trong = ngau nhien). Tat sfx / web / harness: im. */
    function _play(name, i) {
        if (!_on.sfx || !isNative || !FILES[name]) return;
        var now = Date.now();
        if (GAP[name] && _last[name] && now - _last[name] < GAP[name]) return;
        _last[name] = now;
        if (!_ready) _init();
        var n = FILES[name];
        if (i === undefined) i = Math.floor(Math.random() * n);
        try { cc.audioEngine.playEffect(_file(name, Math.min(n - 1, Math.max(0, i))), false); } catch (e) {}
    }

    // == NHAC NEN LAP LIEN ===============================================================================
    var AE = (typeof jsb !== 'undefined' && jsb.AudioEngine) ? jsb.AudioEngine : null;
    // M_WARM: ban sau dung o p ~ M_WARM giay trong nhac -> cho hoa roi vao dau vong (khong tren phach manh)
    var M_PREP = 3.0, M_WARM = 0.20, M_XF = 0.12;
    var _m = { path: null, loop: 80, want: 0, lv: 0, dk: 1, duckTo: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03,
               t: 0, rt: 0, ds: [], meas: false, last: 0, tc: 0, dt: 1 / 60, iv: null, fb: false, pend: null };
    var LAT_KEY = 'casual_music_lat2';
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) {}

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) {} } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) {} } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        var dk = now < _m.duckTo ? 0.3 : 1;
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        _m.dk += Math.max(-dt * 4, Math.min(dt * 1.5, dk - _m.dk));
        var v = _m.lv * _m.dk;
        if (_m.want <= 0 && _m.lv <= 0.001) {
            _mStop();
            if (_m.pend) { var pd = _m.pend; _m.pend = null; _mStart(pd.path, pd.loop, pd.vol); }
            return;
        }
        if (!_mAlive(_m.cur)) {
            cc.log('CardSnd nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.cur = _m.nxt;
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(_m.path, false, v);
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(_m.cur);
        _m.tc = tc;
        if (_m.st === 0) {
            _mSetVol(_m.cur, v);
            if (tc >= _m.loop - M_PREP) {
                var id = AE.play2d(_m.path, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            _mSetVol(_m.cur, v);
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tn >= M_WARM || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            _mSetVol(_m.cur, v);
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) {}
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
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) {}
                cc.log('CardSnd nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
                       Math.round(_m.lat * 1000) + ' ms');
            }
            if (f >= 1 && _m.meas) {
                _mKill(_m.cur);
                _m.cur = _m.nxt; _m.nxt = -1; _m.st = 0;
            }
        }
    }

    function _mStop() {
        if (_m.iv !== null) { clearInterval(_m.iv); _m.iv = null; }
        if (AE) { _mKill(_m.cur); _mKill(_m.nxt); }
        _m.cur = _m.nxt = -1; _m.st = 0; _m.lv = 0; _m.last = 0; _m.tc = 0;
        if (_m.fb) { try { cc.audioEngine.stopMusic(true); cc.audioEngine.setMusicVolume(1); } catch (e) {} _m.fb = false; }
        _m.path = null;
    }

    function _mStart(path, loop, vol) {
        _m.path = path; _m.loop = loop || 80; _m.want = vol;
        if (!AE) {
            try { cc.audioEngine.setMusicVolume(vol); cc.audioEngine.playMusic(path, true); _m.fb = true; } catch (e) {}
            return;
        }
        _m.cur = AE.play2d(path, false, 0);
        _m.st = 0; _m.lv = 0; _m.last = 0;
        if (_m.cur >= 0 && _m.iv === null) _m.iv = setInterval(_mTick, 0);
    }

    /**
     * Nhac: `track` = { path, loop } (null = tat dan), `vol` 0..1. Cung bai thi chi chinh am luong (doi man khong
     * phat lai tu dau); khac bai thi bai cu ha dan roi bai moi len.
     */
    function _music(track, vol) {
        if (!isNative) return;
        if (!track || !_on.music || !(vol > 0)) {
            _m.pend = null;
            if (_m.fb) { _mStop(); return; }
            _m.want = 0;
            return;
        }
        if (_m.path === track.path) {
            _m.pend = null;
            _m.want = vol;
            if (_m.fb) { try { cc.audioEngine.setMusicVolume(vol); } catch (e) {} }
            else if (_m.iv === null && _m.cur >= 0) _m.iv = setInterval(_mTick, 0);
            return;
        }
        if (_m.path && (_m.cur >= 0 || _m.fb)) {
            if (_m.fb) { _mStop(); _mStart(track.path, track.loop, vol); return; }
            _m.pend = { path: track.path, loop: track.loop, vol: vol };
            _m.want = 0;
            return;
        }
        _mStart(track.path, track.loop, vol);
    }

    return {
        init: _init,
        play: _play,
        music: _music,
        /** Ha nhac `ms` mili giay cho tieng ket (thang / thua / TONK) noi len. */
        duck: function (ms) { _m.duckTo = Date.now() + (ms || 3000); },
        /** Roi game bai: tat nhac ngay, dung moi tieng. */
        stopAll: function () {
            _m.pend = null;
            if (isNative) {
                _mStop();
                try { cc.audioEngine.stopAllEffects(); } catch (e) {}
            }
        },
        isOn: function (k) { return !!_on[k]; },
        /** Bat / tat `k` ('sfx' | 'music'), luu theo may. Tat nhac thi ha dan ngay. */
        setOn: function (k, v) {
            _on[k] = !!v;
            try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_on)); } catch (e) {}
            if (k === 'music' && !v) { _m.pend = null; _m.want = 0; }
        }
    };
})();
