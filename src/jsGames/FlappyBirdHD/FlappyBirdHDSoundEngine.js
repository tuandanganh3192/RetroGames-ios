/**
 * FlappyBirdHDSoundEngine.js — tiếng + nhạc nền của Toco Wings.
 *
 * Bản Flappy Bird cũ sinh bảy tiếng 8-bit bằng code (ghi .wav ra thư mục ghi
 * được) và không có nhạc. Reskin Toco Wings (01/11/2026) thay bằng file thật:
 * ZPS Media / ElevenLabs, anh duyệt 59 credit, cắt + cân âm lượng + nối vòng lặp
 * bằng `python tools/fb_audio.py` vào res/FlappyBirdHD/snd/:
 *
 *   fbh_wing    vỗ cánh — tiếng phạch lông rất ngắn, nhỏ nhất (mỗi ván bấm hàng trăm cái)
 *   fbh_point   qua cột — marimba gỗ
 *   fbh_hit     đâm cột totem — tiếng cốp gỗ rỗng
 *   fbh_die     rơi xuống — tiếng huýt trượt dài đi xuống, phát sau hit một nhịp
 *               (khoảng lặng giữa "chạm" và "hết" là chỗ người chơi kịp hiểu mình chết vì gì)
 *   fbh_swoosh  chuyển màn (vào Get Ready, mở bảng thua) — tiếng lá vụt qua
 *   fbh_act2    mốc FBH_ACT2_AT (trời chiều, cột đỏ, khe hẹp) — trống dồn + tiếng chim
 *   fbh_best    kỷ lục mới — marimba + trống thép đi lên
 *   m_day / m_eve  nhạc nền 56 s lặp liền: ban ngày / hoàng hôn. Nhạc đi theo TRỜI
 *               (_night của GameLayer), không theo màn: ván mở đầu bằng trời chiều
 *               (FBHProfile.startsAtNight) thì phát m_eve ngay, sang màn hai đổi m_day.
 *
 * Nhạc ở mức MUSIC_VOL (~55%, như Skewer Sort): nhạc phải nằm dưới tiếng game
 * chứ không đè lên. Nút nhạc góc trên phải (anh 01/11) bật / tắt NHẠC qua
 * setMusicOn (lưu ở FBHProfile.music); tắt thì vẫn nhớ trời đang cần bài nào để
 * bật lại đúng bài. Rời game thì stopAll tắt cả nhạc.
 *
 * 10/11: trên máy nhạc lặp liền bằng hai bản jsb.AudioEngine (mục NHẠC NỀN LẶP
 * LIỀN), không còn playMusic(.., true); trình duyệt vẫn playMusic.
 *
 * Phát bằng cc.audioEngine cho cả bản native lẫn trình duyệt. Tiếng hiệu ứng nạp
 * sẵn ở init: Cocos2dxSound phát tiếng chưa nạp là giải mã ngay trên luồng GL,
 * cú vỗ cánh đầu tiên khựng một khung.
 */
var FlappyBirdHDSoundEngine = (function () {

    var DIR = 'res/FlappyBirdHD/snd/';
    var NAMES = ['wing', 'point', 'hit', 'die', 'swoosh', 'act2', 'best'];
    var MUSIC = { day: DIR + 'm_day.ogg', eve: DIR + 'm_eve.ogg' };
    var MUSIC_VOL = 0.55;

    var _ready = false;
    var _music = null;   // đường dẫn bài đang phát, null = im
    var _want = null;    // trời đang cần nhạc (night true / false), null = không cần nhạc

    function _ae() {
        return (typeof cc !== 'undefined' && cc.audioEngine) ? cc.audioEngine : null;
    }

    function _path(name) { return DIR + 'fbh_' + name + '.ogg'; }

    function _play(name) {
        var ae = _ae();
        if (!ae) return;
        try { ae.playEffect(_path(name), false); } catch (e) {}
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Luật anh 02/11: "nhạc nền phải loop mượt mà, không khựng ở đoạn loop". Chép bộ lặp PFSound / MinesweeperSoundEngine
     * (gốc RoyalMatchSound) + chốt resumeAll của GalaxyWingSoundEngine. playMusic(.., true) trên Android là
     * MediaPlayer.setLooping: hết file mới tua về 0 và giải mã lại, chỗ nối hở một quãng.
     *
     * m_day / m_eve.ogg = vòng + 1,5 s đầu vòng chép nối sau (tools/fb_audio.py). Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới vị trí M_WARM trong nhạc
     *     rồi dừng, nhớ vị trí p của nó (KHÔNG đếm đồng hồ: máy mở bản mới lúc 130 ms lúc > 500 ms);
     *  2. cur tới vòng + p - lat: resume nxt — hai bản phát cùng một chỗ trong nhạc (đuôi sau mốc = đầu vòng); trong
     *     M_XF giây hạ cur, nâng nxt, xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá mọi game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần, Pie64 02/11).
     * Đổi trời (ngày <-> chiều) / nút tắt nhạc / rời game (stopAll): _loopStop dừng hẳn cả hai bản + gỡ setInterval
     * (playMusic cũ cũng cắt ngay, không hạ dần). Toco Wings không có chỗ nào cc.director.pause() (popup riêng dùng
     * _popFreeze, popup hồi sinh không pause) nên không cần giữ nhạc theo director; popup sau này mà pause director thì
     * phải dừng cả hai bản theo (xem hold() của MinesweeperSoundEngine). App ra nền: AudioEngine::pauseAll /
     * resumeAll, bước st 2 dừng lại bản chờ. Không có jsb.AudioEngine (web): playMusic như cũ.
     */
    var AE = (typeof jsb !== 'undefined' && jsb.AudioEngine) ? jsb.AudioEngine : null;
    // đường dẫn bài -> [số mẫu của vòng ở 24 kHz, M_WARM giây] — tools/fb_audio.py in ra (LOOPS ...)
    var LOOPS = {};
    LOOPS[MUSIC.day] = [1344840, 0.59];
    LOOPS[MUSIC.eve] = [1352220, 0.23];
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
            cc.log('FlappyBirdHDSound nhac: ban dang phat tat, st ' + _m.st);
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
                cc.log('FlappyBirdHDSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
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
        _m.path = path; _m.loop = lp[0] / 24000; _m.warm = lp[1];
        _m.cur = AE.play2d(path, false, MUSIC_VOL);
        _m.st = 0; _m.last = 0;
        if (_m.cur < 0) return false;
        _m.iv = setInterval(_mTick, 0);
        return true;
    }

    return {
        init: function () {
            if (_ready) return;
            var ae = _ae();
            if (!ae) return;
            for (var i = 0; i < NAMES.length; i++) {
                try { ae.preloadEffect(_path(NAMES[i])); } catch (e) {}
            }
            _ready = true;
        },

        playWing:   function () { _play('wing');   },
        playPoint:  function () { _play('point');  },
        playHit:    function () { _play('hit');    },
        playDie:    function () { _play('die');    },
        playSwoosh: function () { _play('swoosh'); },
        playAct2:   function () { _play('act2');   },
        playBest:   function () { _play('best');   },

        /**
         * Nhạc theo trời: night = true -> hoàng hôn. Đang phát đúng bài thì để yên
         * (ván mới cùng trời không được cắt nhạc chạy lại từ đầu).
         */
        playMusic: function (night) {
            var ae = _ae();
            _want = !!night;
            if (!ae || !FBHProfile.musicOn()) return;
            var p = night ? MUSIC.eve : MUSIC.day;
            if (_music === p) return;
            try {
                if (AE && LOOPS[p]) {
                    ae.stopMusic();      // như playMusic cũ: thay bài cc.audioEngine đang phát (nếu có)
                    if (_loopStart(p, LOOPS[p])) _music = p;   // không mở được: lần gọi sau thử lại
                    return;
                }
                ae.setMusicVolume(MUSIC_VOL);
                ae.playMusic(p, true);
                _music = p;
            } catch (e) {
                cc.log('FlappyBirdHDSound: khong phat duoc nhac ' + p + ': ' + e);
            }
        },

        stopMusic: function () {
            var ae = _ae();
            _music = null;
            _want = null;
            _loopStop();
            if (ae) { try { ae.stopMusic(); } catch (e) {} }
        },

        musicOn: function () { return FBHProfile.musicOn(); },

        /** Nút nhạc: lưu lựa chọn; tắt = dừng bài đang phát, bật = phát lại bài của trời hiện tại. */
        setMusicOn: function (on) {
            FBHProfile.setMusicOn(on);
            var ae = _ae();
            if (!on) {
                _music = null;
                _loopStop();
                if (ae) { try { ae.stopMusic(); } catch (e) {} }
            } else if (_want !== null) {
                this.playMusic(_want);
            }
        },

        stopAll: function () {
            var ae = _ae();
            if (ae) { try { ae.stopAllEffects(); } catch (e) {} }
            this.stopMusic();
        }
    };
})();
