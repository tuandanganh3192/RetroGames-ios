/**
 * TwoCarsSoundEngine.js — âm thanh Two Cars: 13 tiếng + 2 bài nhạc ZPS Media (ElevenLabs, anh 31/10/2026), OGG trong
 * res/TwoCars/sound/ do tools/tc_sound.py dựng. Thay bộ tiếng 8-bit tự tổng hợp cũ (ghi WAV ra thư mục ghi được).
 *
 * Hai điều giữ từ bản cũ:
 *
 *  • pickup0..7 cao độ tăng dần. Ăn liên tiếp không hụt thì cao độ leo lên, hụt một cái là rơi về đáy. Đây là thứ DUY
 *    NHẤT báo chuỗi combo — màn hình không có chỗ nào hiện chuỗi, mà cũng không nên có: mắt đang bận chia đôi.
 *
 *  • crash (đâm vào thùng) và miss (để lọt vật ăn) là hai tiếng khác hẳn nhau: hai kiểu chết ngược nhau về cách sửa,
 *    người chơi phải biết ngay mình sai kiểu nào.
 *
 * Nhạc: m_lobby ở sảnh, m_play trong ván, dùng chung cả 4 chủ đề (anh: "music riêng cho lobby và bàn chơi nhưng dùng
 * chung được các theme"). Qua lại sảnh <-> ván chỉ đổi bài khi khác bài đang phát. Rời hẳn Two Cars
 * (TwoCarsGameScene.onExit): stopAll tắt nhạc + tiếng, trả âm lượng nhạc về 1, nhả tiếng đã nạp.
 * 10/11: nhạc lặp liền bằng hai bản jsb.AudioEngine (mục NHẠC NỀN LẶP LIỀN), không còn playMusic(.., true) trên máy.
 */
var TwoCarsSoundEngine = (function () {

    var DIR = 'res/TwoCars/sound/';
    var NAMES = ['swap', 'click', 'levelup', 'crash', 'miss', 'gameover', 'start', 'best', 'buy', 'claim', 'denied'];
    var PICKS = 8;
    var MUSIC_VOL = 0.5;          // nhạc ElevenLabs to sát trần, để nửa cho tiếng ăn / đâm nổi lên
    var _inited = false, _track = null;

    function _file(n) { return DIR + n + '.ogg'; }

    function _all() {
        var a = NAMES.slice();
        for (var p = 0; p < PICKS; p++) a.push('pickup' + p);
        return a;
    }

    function init() {
        if (_inited) return;
        _inited = true;
        try {
            var a = _all();
            for (var i = 0; i < a.length; i++) cc.audioEngine.preloadEffect(_file(a[i]));
        } catch (e) { cc.log('TwoCarsSound.init: ' + e); }
    }

    function _play(n) {
        try { cc.audioEngine.playEffect(_file(n), false); } catch (e) { /* thiếu tiếng thì thôi */ }
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Luật anh 02/11: "nhạc nền phải loop mượt mà, không khựng ở đoạn loop". Chép bộ lặp PFSound / MinesweeperSoundEngine
     * (gốc RoyalMatchSound) + chốt resumeAll của GalaxyWingSoundEngine. playMusic(.., true) trên Android là
     * MediaPlayer.setLooping: hết file mới tua về 0 và giải mã lại, chỗ nối hở một quãng.
     *
     * m_lobby / m_play.ogg = vòng + 1,5 s đầu vòng chép nối sau (tools/tc_sound.py). Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới vị trí M_WARM trong nhạc
     *     rồi dừng, nhớ vị trí p của nó (KHÔNG đếm đồng hồ: máy mở bản mới lúc 130 ms lúc > 500 ms);
     *  2. cur tới vòng + p - lat: resume nxt — hai bản phát cùng một chỗ trong nhạc (đuôi sau mốc = đầu vòng); trong
     *     M_XF giây hạ cur, nâng nxt, xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá mọi game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần, Pie64 02/11).
     * Sảnh <-> ván đổi bài / rời Two Cars (stopAll): _loopStop dừng hẳn cả hai bản + gỡ setInterval (playMusic cũ cũng
     * cắt ngay, không hạ dần). Two Cars không có chỗ nào cc.director.pause() (popup rời game bỏ từ 05/11, popup hồi
     * sinh không pause) nên không cần giữ nhạc theo director; popup sau này mà pause director thì phải dừng cả hai bản
     * theo (xem hold() của MinesweeperSoundEngine). App ra nền: AudioEngine::pauseAll / resumeAll, bước st 2 dừng lại
     * bản chờ. Không có jsb.AudioEngine (web): playMusic như cũ.
     */
    var AE = (typeof jsb !== 'undefined' && jsb.AudioEngine) ? jsb.AudioEngine : null;
    // [số mẫu của vòng ở 32 kHz, M_WARM giây] — tools/tc_sound.py in ra (LOOPS ...)
    var LOOPS = { m_lobby: [1462934, 0.41], m_play: [1680067, 0.45] };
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
            cc.log('TwoCarsSound nhac: ban dang phat tat, st ' + _m.st);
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
                cc.log('TwoCarsSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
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

    /** where: 'lobby' | 'play'. Đang phát đúng bài thì để yên, không phát lại từ đầu. */
    function music(where) {
        var t = where === 'play' ? 'm_play' : 'm_lobby';
        if (t === _track) return;
        _track = t;
        try {
            if (AE && LOOPS[t]) {
                cc.audioEngine.stopMusic(false);     // như playMusic cũ: thay bài cc.audioEngine đang phát (nếu có)
                if (!_loopStart(_file(t), LOOPS[t])) _track = null;   // không mở được: lần gọi sau thử lại
                return;
            }
            cc.audioEngine.setMusicVolume(MUSIC_VOL);
            cc.audioEngine.playMusic(_file(t), true);
        } catch (e) { cc.log('TwoCarsSound.music: ' + e); }
    }

    function stopEffects() {
        try { cc.audioEngine.stopAllEffects(); } catch (e) {}
    }

    function stopAll() {
        _loopStop();
        try {
            cc.audioEngine.stopMusic(true);
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.setMusicVolume(1);
            var a = _all();
            for (var i = 0; i < a.length; i++) cc.audioEngine.unloadEffect(_file(a[i]));
        } catch (e) { cc.log('TwoCarsSound.stopAll: ' + e); }
        _track = null;
        _inited = false;
    }

    return {
        init: init,
        music: music,

        /** chain = số vật ăn liên tiếp, bắt đầu từ 0. */
        playPickup: function (chain) { _play('pickup' + Math.max(0, Math.min(chain, PICKS - 1))); },

        playSwap:     function () { _play('swap');     },
        playLevelUp:  function () { _play('levelup');  },
        playCrash:    function () { _play('crash');    },
        playMiss:     function () { _play('miss');     },
        playGameOver: function () { _play('gameover'); },
        playStart:    function () { _play('start');    },
        playBest:     function () { _play('best');     },
        playClick:    function () { _play('click');    },
        playBuy:      function () { _play('buy');      },
        playClaim:    function () { _play('claim');    },
        playDenied:   function () { _play('denied');   },

        stopEffects: stopEffects,
        stopAll: stopAll
    };
})();
