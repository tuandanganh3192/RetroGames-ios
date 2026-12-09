/**
 * BlockBlastSoundEngine.js — tiếng + nhạc nền của Block Blast.
 *
 * Bản trước sinh tiếng 8-bit bằng code (bộ mã WAV viết tay, ghi .wav ra thư mục
 * ghi được) và không có nhạc. Reskin Pixel arcade (01/11/2026) thay bằng file
 * thật: ZPS Media / ElevenLabs, anh duyệt 85 credit, cắt + cân âm lượng + nối
 * vòng lặp bằng `python tools/bb_audio.py` vào res/BlockBlast/snd/:
 *
 *   bb_pick / bb_place   nhấc mảnh (tách cao) / đặt mảnh (thịch trầm) — tiếng
 *                        phát nhiều nhất, mỗi lượt một cặp, nên ngắn và chắc
 *   bb_deny              thả vào chỗ không đặt được
 *   bb_clear0..5         nổ hàng, SÁU BẬC cao độ ngũ cung theo chuỗi (xem playClear)
 *   bb_multi             nổ >= 2 hàng cùng lúc
 *   bb_boardClear        dọn sạch bàn
 *   bb_gameOver / bb_start / bb_best   hết cửa đặt / vào ván / kỷ lục mới
 *   bb_coin              xu vào ví (mua skin, nhận nhiệm vụ, điểm danh)
 *   bb_swap / bb_hammer / bb_undo      ba trợ giúp: đổi bộ mảnh, búa, hoàn lượt
 *   m_lobby / m_game     nhạc nền ~55 s lặp liền: sảnh (100 BPM, nhẹ) / trong ván
 *                        (118 BPM, vui mà không rộn — game cần tập trung). File =
 *                        vòng + 1,5 s nhạc thật nối sau B, lặp bằng hai bản (mục
 *                        NHẠC NỀN LẶP LIỀN)
 *
 * Game theo lượt, tiếng thưa: mỗi lượt chỉ một hành động. Nên mỗi loại sự kiện
 * một tiếng riêng hẳn, và kênh thông tin quan trọng nhất là CHUỖI: người chơi
 * nhìn bàn chứ không nhìn con số chuỗi ở HUD, tiếng nổ sáng dần lên theo chuỗi
 * là tai biết trước mắt.
 *
 * Nhạc ở mức MUSIC_VOL: game không có nút tắt nhạc, nhạc phải nằm dưới tiếng
 * game. Sảnh phát m_lobby, ván chơi phát m_game; rời hẳn Block Blast
 * (BlockBlastGameScene.onExit) thì stopMusic.
 *
 * Không chỗ nào trong game gọi cc.director.pause() (LEAVE GAME? của sảnh bỏ pause
 * từ 05/11, xem bbLeavePopup) nên bộ lặp không cần hold. Thêm popup nào pause
 * director thì phải dừng / chạy lại hai bản nhạc theo (scheduler đứng là _mTick
 * đứng, bản đang phát chạy hết file mà không ai nối).
 *
 * Phát bằng cc.audioEngine cho cả bản native lẫn trình duyệt. Tiếng hiệu ứng nạp
 * sẵn ở init: Cocos2dxSound phát tiếng chưa nạp là giải mã ngay trên luồng GL,
 * cú đặt mảnh đầu tiên khựng một khung.
 */
var BlockBlastSoundEngine = (function () {

    var DIR = 'res/BlockBlast/snd/';
    var CLEAR_COUNT = 6;    // bb_clear0..5 (tools/bb_audio.py CLEAR_STEPS)
    var NAMES = ['pick', 'place', 'deny', 'multi', 'boardClear', 'gameOver', 'start', 'best', 'coin',
                 'swap', 'hammer', 'undo'];
    var MUSIC = { lobby: DIR + 'm_lobby.ogg', game: DIR + 'm_game.ogg' };
    var MUSIC_VOL = 0.5;
    // nhạc lặp liền: [số mẫu của vòng ở 24 kHz, M_WARM giây] — tools/bb_audio.py in ra (dòng LOOPS), dựng lại nhạc
    // thì chép lại
    var LOOPS = { lobby: [1324800, 0.18], game: [1366680, 0.39] };
    var M_SR = 24000;

    var _ready = false;
    var _music = null;   // đường dẫn bài đang phát, null = im

    function _ae() {
        return (typeof cc !== 'undefined' && cc.audioEngine) ? cc.audioEngine : null;
    }

    function _path(name) { return DIR + 'bb_' + name + '.ogg'; }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp PFSound / MinesweeperSoundEngine (gốc RoyalMatchSound, luật anh 02/11 "loop mượt mà, không khựng ở
     * đoạn loop"). Không dùng playMusic(.., true): trên Android đó là MediaPlayer.setLooping, hết file mới tua về 0
     * và giải mã lại, chỗ nối hở một quãng. File m_* = vòng + 1,5 s nhạc thật nối sau B. Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị
     *     trí p của nó;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine (web): playMusic
     * như cũ.
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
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
            cc.log('BlockBlastSound nhac: ban dang phat tat, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _mSetVol(_m.nxt, v);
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
                // hết kênh AudioEngine thì play2d trả -1: thử lại khung sau, đừng nối với bản không có
                var id = AE.play2d(_m.path, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM (máy mở bản mới lúc nhanh lúc chậm); kẹt quá thì dừng luôn cho kịp mốc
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
                cc.log('BlockBlastSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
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

    /** Mở bản đầu của bài `path` (lp = dòng LOOPS). false = hết kênh AudioEngine, nhạc im. */
    function _loopStart(path, lp) {
        _m.path = path; _m.loop = lp[0] / M_SR; _m.warm = lp[1];
        _m.cur = AE.play2d(path, false, MUSIC_VOL);
        _m.st = 0; _m.last = 0;
        if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
        return _m.cur >= 0;
    }

    function _play(name) {
        var ae = _ae();
        if (!ae) return;
        try { ae.playEffect(_path(name), false); } catch (e) {}
    }

    return {
        init: function () {
            if (_ready) return;
            var ae = _ae();
            if (!ae) return;
            var i;
            for (i = 0; i < NAMES.length; i++) {
                try { ae.preloadEffect(_path(NAMES[i])); } catch (e) {}
            }
            for (i = 0; i < CLEAR_COUNT; i++) {
                try { ae.preloadEffect(_path('clear' + i)); } catch (e) {}
            }
            _ready = true;
        },

        /**
         * streak = số lượt liên tiếp có nổ, ĐÃ tính cả lượt này (1 = lượt đầu).
         * Sáu bậc ngũ cung trưởng (C-D-E-G-A-C): bậc nào ghép bậc nào cũng không ra
         * quãng nghịch, chuỗi dài nghe ra giai điệu đi lên. Kẹp ở bậc cao nhất:
         * chuỗi 7 và chuỗi 20 nghe giống nhau là chấp nhận được, cả hai đều đã là
         * "rất giỏi" — mà thang cao độ thì hết bậc.
         */
        playClear: function (streak) {
            var lv = (streak || 1) - 1;
            if (lv < 0) lv = 0;
            if (lv > CLEAR_COUNT - 1) lv = CLEAR_COUNT - 1;
            _play('clear' + lv);
        },

        playPick:       function () { _play('pick');       },
        playPlace:      function () { _play('place');      },
        playDeny:       function () { _play('deny');       },
        playMulti:      function () { _play('multi');      },
        playBoardClear: function () { _play('boardClear'); },
        playGameOver:   function () { _play('gameOver');   },
        playStart:      function () { _play('start');      },
        playBest:       function () { _play('best');       },
        playCoin:       function () { _play('coin');       },
        playSwap:       function () { _play('swap');       },
        playHammer:     function () { _play('hammer');     },
        playUndo:       function () { _play('undo');       },

        /**
         * Nhạc 'lobby' | 'game'. Đang phát đúng bài thì để yên (dựng lại sảnh,
         * chơi lại ván mới không được cắt nhạc chạy lại từ đầu).
         */
        playMusic: function (key) {
            var ae = _ae();
            var p = MUSIC[key];
            if (!ae || !p || _music === p) return;
            _loopStop();    // đổi bài sảnh <-> ván: dừng hẳn cả hai bản của bài cũ
            try {
                if (AE && LOOPS[key]) {
                    ae.stopMusic();
                    if (_loopStart(p, LOOPS[key])) _music = p;
                    return;
                }
                ae.setMusicVolume(MUSIC_VOL);
                ae.playMusic(p, true);
                _music = p;
            } catch (e) {
                cc.log('BlockBlastSound: khong phat duoc nhac ' + p + ': ' + e);
            }
        },

        /** Tắt nhạc: dừng hẳn cả hai bản của bộ lặp + hẹn giờ của nó (rời hẳn Block Blast). */
        stopMusic: function () {
            var ae = _ae();
            _music = null;
            _loopStop();
            if (ae) { try { ae.stopMusic(); } catch (e) {} }
        },

        /** Tắt tiếng hiệu ứng đang kêu (rời ván). Nhạc do playMusic / stopMusic lo. */
        stopAll: function () {
            var ae = _ae();
            if (ae) { try { ae.stopAllEffects(); } catch (e) {} }
        }
    };
})();
