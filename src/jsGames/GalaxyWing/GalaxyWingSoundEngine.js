/**
 * GalaxyWingSoundEngine.js
 * Nhạc + tiếng Galaxy Wing (reskin 04/11/2026, anh: "Làm music/sound cho game này, đảm bảo phù hợp theme, nghe đã
 * tai và thật wow").
 *
 * Thay bộ tiếng 8-bit tự sinh (sóng vuông ghi WAV ra thư mục ghi được) bằng file gen ZPS (ElevenLabs) trong
 * res/GalaxyWing/snd/ — dựng bằng scratch-mh/gw-audio/gw_sound.py, prompt ở gw-audio/src/prompts.md:
 *  • s_<tên><i>.ogg: tiếng. Tiếng lặp dày (bắn, địch bắn, trúng, nổ, xu) có 2-3 bản lệch cao độ: ở bậc SSS súng
 *    nhả ~7 phát/giây suốt cả màn, nghe y hệt nhau chừng đó lần thì thành tiếng máy.
 *  • m_lobby / m_battle / m_boss.ogg: nhạc sảnh (110 BPM) / trận (140) / boss (150). File = vòng đúng số ô nhịp
 *    + 1,5 s nhạc thật sau điểm B.
 *  • j_clear / j_victory / j_gameover.ogg: đoạn nhạc kết, phát kèm hạ / tắt nhạc nền.
 * Tiếng < 128 KB: AudioEngine giải mã sẵn ra PCM nên phát không trễ.
 *
 * Giữ nguyên tên API cũ (GameLayer / Lobby / Map / Equip / Missions đang gọi), thêm playUlt / playBuy / playClaim /
 * playClick, nhạc music() / musicHold() / sceneEnter() / sceneExit(), bật tắt setOn('sfx' | 'music') lưu theo máy.
 * Web / harness (không native): im hoàn toàn.
 */
var GalaxyWingSoundEngine = (function () {

    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);
    var DIR = 'res/GalaxyWing/snd/';

    // số bản mỗi tiếng — khớp gw_sound.py
    var FILES = { shoot: 3, eshoot: 2, dive: 1, hit: 2, explode: 3, explodebig: 1, formin: 1, tierup: 1,
                  droneget: 1, playerhit: 1, playerdie: 1, bossalarm: 1, bossphase: 1, stagestart: 1, ult: 1,
                  buy: 1, claim: 1, coin: 2, click: 1 };

    // Cửa sổ chặn (ms). Trong pha đội hình đông có lúc 5-6 con nhả đạn / nổ trong cùng một khung: phát hết thì
    // chồng khít nhau chỉ thành một tiếng to gấp mấy lần, lại ngốn kênh của AudioEngine (hết kênh là nhạc nền
    // không mở được bản nối vòng).
    var GAP = { shoot: 45, eshoot: 70, dive: 120, hit: 35, explode: 50, coin: 70, click: 60, formin: 150 };

    var KEY = 'gw_snd';
    var _on = { sfx: true, music: true }, _ready = false, _last = {}, _turn = {};

    try {
        var _s = cc.sys.localStorage.getItem(KEY);
        if (_s) { var _o = JSON.parse(_s); _on.sfx = _o.sfx !== false; _on.music = _o.music !== false; }
    } catch (e) {}

    function _file(name, i) { return DIR + 's_' + name + (FILES[name] > 1 ? i : '') + '.ogg'; }

    function _init() {
        if (_ready || !isNative) return;
        _ready = true;
        for (var fn in FILES) {
            if (!FILES.hasOwnProperty(fn)) continue;
            for (var fi = 0; fi < FILES[fn]; fi++) {
                try { cc.audioEngine.preloadEffect(_file(fn, fi)); } catch (e) {}
            }
        }
    }

    /**
     * Phát tiếng `name`. Nhiều bản thì: `rot` = xoay vòng (bắn — đều tai), không thì ngẫu nhiên.
     * Tắt sfx / web / harness: im.
     */
    function _play(name, rot) {
        if (!_on.sfx || !isNative || !FILES[name]) return;
        var now = Date.now();
        if (GAP[name] && _last[name] && now - _last[name] < GAP[name]) return;
        _last[name] = now;
        if (!_ready) _init();
        var n = FILES[name], i = 0;
        if (n > 1) {
            if (rot) { i = _turn[name] || 0; _turn[name] = (i + 1) % n; }
            else i = Math.floor(Math.random() * n);
        }
        try { cc.audioEngine.playEffect(_file(name, i), false); } catch (e) {}
    }

    function _playFile(path) {
        if (!_on.sfx || !isNative) return;
        try { cc.audioEngine.playEffect(path, false); } catch (e) {}
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp của RMSound / CardSnd (anh 02/11: "80s và phải loop mượt mà, không khựng ở đoạn loop").
     * Không dùng play2d(.., loop = true): Android = MediaPlayer.setLooping, hết file mới tua về 0, chỗ nối hở.
     * Hai bản cùng file: bản đang phát `cur` còn M_PREP giây tới mốc `loop` thì mở bản `nxt` âm lượng 0, cho chạy
     * tới vị trí `warm` trong nhạc rồi pause; cur tới loop + p - lat thì resume nxt, hoà M_XF giây, stop cur, đổi
     * vai. `lat` học dần + lưu theo máy (chung key với game casual: cùng đường âm thanh). ĐỪNG canh lại bằng
     * pause / resume lần hai (trễ thêm 40-60 ms mỗi lần, Pie64 02/11).
     * Đổi bài (sảnh -> trận -> boss): bài cũ hạ dần ~0,4 s rồi bài mới lên dần.
     */
    var AE = (typeof jsb !== 'undefined' && jsb.AudioEngine) ? jsb.AudioEngine : null;
    // loop = số mẫu vòng / 32000 (gw_sound.py in "vòng ... mẫu"); warm = chỗ hoà rơi vào quãng nhẹ nhất 0,15-0,85 s
    var TRACKS = {
        lobby:  { path: DIR + 'm_lobby.ogg',  loop: 2514000 / 32000, warm: 0.38, vol: 0.42 },
        battle: { path: DIR + 'm_battle.ogg', loop: 2633437 / 32000, warm: 0.30, vol: 0.50 },
        boss:   { path: DIR + 'm_boss.ogg',   loop: 2560368 / 32000, warm: 0.26, vol: 0.55 }
    };
    var M_PREP = 3.0, M_XF = 0.12;
    var _m = { tr: null, want: 0, lv: 0, dk: 1, duckTo: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03,
               t: 0, rt: 0, ds: [], meas: false, last: 0, tc: 0, dt: 1 / 60, iv: null, fb: false, pend: null,
               held: false, scenes: 0 };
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
        var dk = now < _m.duckTo ? 0.3 : 1;
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        _m.dk += Math.max(-dt * 4, Math.min(dt * 1.5, dk - _m.dk));
        var v = _m.lv * _m.dk;
        if (_m.want <= 0 && _m.lv <= 0.001) {
            _mStop();
            if (_m.pend) { var pd = _m.pend; _m.pend = null; _mStart(pd); }
            return;
        }
        var tr = _m.tr;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('GalaxyWingSound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.cur = _m.nxt;
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(tr.path, false, v);
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(_m.cur);
        _m.tc = tc;
        if (_m.st === 0) {
            _mSetVol(_m.cur, v);
            if (tc >= tr.loop - M_PREP) {
                // hết kênh (nổ + bắn dồn) thì play2d trả -1: thử lại khung sau
                var id = AE.play2d(tr.path, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            _mSetVol(_m.cur, v);
            // dừng bản sau khi nó ĐÃ CHẠY tới `warm` trong nhạc, không đếm bằng đồng hồ (máy mở bản mới lúc nhanh
            // lúc chậm); quá M_PREP - 0,5 s vẫn chưa tới thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tn >= tr.warm || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            _mSetVol(_m.cur, v);
            // app ra nền rồi vào lại: AudioEngine::resumeAll() mở luôn cả bản đang chờ -> dừng lại nó
            try { if (AE.getState(_m.nxt) === 1) AE.pause(_m.nxt); } catch (e) {}
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tc + _m.dt * 0.5 >= tr.loop + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.st = 3; _m.rt = now; _m.ds = []; _m.meas = false;
            }
        } else {
            var el = now - _m.rt, f = Math.min(1, el / (M_XF * 1000));
            _mSetVol(_m.nxt, v * f);
            _mSetVol(_m.cur, v * (1 - f));
            if (!_m.meas && el >= 60) _m.ds.push((tc - tr.loop) - AE.getCurrentTime(_m.nxt));
            if (!_m.meas && el >= 180 && _m.ds.length) {
                _m.ds.sort(function (x, y) { return x - y; });
                var d = _m.ds[_m.ds.length >> 1];
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) {}
                cc.log('GalaxyWingSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
                       Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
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
        _m.cur = _m.nxt = -1; _m.st = 0; _m.lv = 0; _m.last = 0; _m.tc = 0; _m.held = false;
        if (_m.fb) { try { cc.audioEngine.stopMusic(true); cc.audioEngine.setMusicVolume(1); } catch (e) {} _m.fb = false; }
        _m.tr = null;
    }

    function _mStart(tr) {
        _m.tr = tr; _m.want = tr.vol;
        if (!AE) {
            try { cc.audioEngine.setMusicVolume(tr.vol); cc.audioEngine.playMusic(tr.path, true); _m.fb = true; } catch (e) {}
            return;
        }
        _m.cur = AE.play2d(tr.path, false, 0);
        _m.st = 0; _m.lv = 0; _m.last = 0;
        if (_m.cur >= 0 && _m.iv === null) _m.iv = setInterval(_mTick, 0);
    }

    /** name = 'lobby' | 'battle' | 'boss' | null (tắt dần). Cùng bài thì không phát lại từ đầu. */
    function _music(name) {
        if (!isNative) return;
        var tr = name ? TRACKS[name] : null;
        if (!tr || !_on.music) {
            _m.pend = null;
            if (_m.fb) { _mStop(); return; }
            _m.want = 0;
            return;
        }
        if (_m.tr === tr) {
            _m.pend = null;
            _m.want = tr.vol;
            if (!_m.fb && _m.iv === null && _m.cur >= 0) _m.iv = setInterval(_mTick, 0);
            return;
        }
        if (_m.tr && (_m.cur >= 0 || _m.fb)) {
            if (_m.fb) { _mStop(); _mStart(tr); return; }
            _m.pend = tr;
            _m.want = 0;
            return;
        }
        _mStart(tr);
    }

    /**
     * cc.director.pause() (GAME PAUSED / LEAVE GAME?) dừng luôn scheduler, tức _mTick đứng mà nhạc vẫn chạy — để
     * lâu thì bản đang phát chạy hết file mà không ai nối. Dừng hẳn cả hai bản theo, mở lại thì phát tiếp đúng chỗ.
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

    function _duck(ms) { _m.duckTo = Date.now() + ms; }

    // ── PUBLIC API ───────────────────────────────────────────
    return {
        init: _init,

        playShoot:      function () { _play('shoot', true); },
        playEnemyShoot: function () { _play('eshoot'); },
        // dive — địch rời đội hình lao xuống: phải nghe thấy TRƯỚC khi nhìn thấy (quãng lao xuống rất ngắn)
        playDive:       function () { _play('dive'); },
        playHit:        function () { _play('hit'); },
        playExplode:    function () { _play('explode'); },
        playExplodeBig: function () { _play('explodebig'); },
        playFormIn:     function () { _play('formin'); },
        playTierUp:     function () { _play('tierup'); },
        playDroneGet:   function () { _play('droneget'); },
        playCoin:       function () { _play('coin'); },
        playPlayerHit:  function () { _play('playerhit'); },
        playPlayerDie:  function () { _duck(2500); _play('playerdie'); },
        playBossAlarm:  function () { _play('bossalarm'); },
        playBossPhase:  function () { _play('bossphase'); },
        playStageStart: function () { _play('stagestart'); },
        playUlt:        function () { _duck(1800); _play('ult'); },
        playBuy:        function () { _play('buy'); },
        playClaim:      function () { _play('claim'); },
        playClick:      function () { _play('click'); },

        // đoạn nhạc kết: qua màn = hạ nhạc trận cho đoạn kết nổi lên; phá đảo / thua = tắt nhạc nền
        playStageClear: function () { _duck(4000); _playFile(DIR + 'j_clear.ogg'); },
        playVictory:    function () { _music(null); _playFile(DIR + 'j_victory.ogg'); },
        playGameOver:   function () { _music(null); _playFile(DIR + 'j_gameover.ogg'); },

        /** Nhạc nền: 'lobby' (sảnh + bản đồ + nâng cấp + nhiệm vụ) | 'battle' | 'boss' | null. */
        music: _music,
        musicHold: function (on) { _mHold(on); },

        /**
         * GalaxyWingGameScene onEnter / onExit. Về sảnh / chơi lại là runScene cảnh mới cùng lớp (onExit cũ rồi
         * onEnter mới); hết một nhịp mà không còn cảnh Galaxy Wing nào thì đã ra danh sách game -> tắt nhạc ngay.
         */
        sceneEnter: function () { _m.scenes++; },
        sceneExit: function () {
            _m.scenes--;
            setTimeout(function () {
                if (_m.scenes <= 0) { _m.scenes = 0; _m.pend = null; _m.want = 0; if (isNative) _mStop(); }
            }, 0);
        },

        isOn: function (k) { return !!_on[k]; },
        /** Bật / tắt `k` ('sfx' | 'music'), lưu theo máy. Tắt nhạc thì hạ dần ngay. */
        setOn: function (k, v) {
            _on[k] = !!v;
            try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_on)); } catch (e) {}
            if (k === 'music' && !v) {
                _m.pend = null; _m.want = 0;
                // đang giữ (GAME PAUSED: scheduler đứng, _mTick không chạy để hạ dần) -> dừng hẳn ngay
                if (_m.held && isNative) _mStop();
            }
        },

        stopAll: function () {
            _m.pend = null;
            if (isNative) {
                _mStop();
                try { cc.audioEngine.stopAllEffects(); } catch (e) {}
            }
        }
    };
})();
