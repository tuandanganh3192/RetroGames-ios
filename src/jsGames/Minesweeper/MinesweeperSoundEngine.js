/**
 * MinesweeperSoundEngine.js — âm thanh Minesweeper (Hầm mỏ đào vàng): 10 tiếng + 1 bài nhạc ZPS Media (ElevenLabs,
 * anh 01/11/2026), OGG trong res/Minesweeper/sound/ do tools/ms_sound.py dựng. Thay bộ tiếng 8-bit tự tổng hợp cũ (ghi
 * WAV ra thư mục ghi được).
 *
 * Giữ từ bản cũ:
 *  - reveal0/1/2 : MỘT tiếng đào nắn 3 cao độ, xoay vòng. LÝ DO: đào kêu vài lần mỗi giây suốt ván; mọi lần y hệt
 *    nhau thì sau 30 giây tai bắt đầu khó chịu. Xoay vòng phá sự đơn điệu mà không mất nhận diện.
 *  - chord : tiếng riêng (hai nhát cuốc gõ đá), khác đào thường — chord chỉ mở vài ô kề.
 *  - newbest : to hơn win thường để người chơi nhận ra kỷ lục.
 *
 * Nhạc: một bài (m_cave, hang mỏ vàng — anh 05/11 chê bài banjo m_mine "không hợp theme mine") chạy suốt từ sảnh
 * sang bàn chơi — vào cảnh thì phát, rời hẳn cảnh (MinesweeperGameScene.onExit) thì stopAll tắt nhạc + tiếng, nhả
 * tiếng đã nạp. Lặp liền bằng hai bản hoà nhau ở chỗ nối (mục NHẠC NỀN LẶP LIỀN, chép bộ lặp Game2048SoundEngine).
 */
var MinesweeperSound = (function () {

    var DIR = 'res/Minesweeper/sound/';
    var NAMES = ['reveal0', 'reveal1', 'reveal2', 'reveal_multi', 'chord', 'flag', 'unflag', 'explode', 'win',
                 'newbest', 'gameover', 'click'];
    var REVEALS = 3;
    var MUSIC_VOL = 0.45;         // nhạc ElevenLabs to sát trần; game đố cần tập trung nên để thấp
    var isNative = !!(typeof cc !== 'undefined' && cc.sys && cc.sys.isNative);
    var _inited = false, _revTurn = 0;

    function _file(n) { return DIR + n + '.ogg'; }

    function init() {
        if (_inited) return;
        _inited = true;
        try {
            for (var i = 0; i < NAMES.length; i++) cc.audioEngine.preloadEffect(_file(NAMES[i]));
        } catch (e) { cc.log('MinesweeperSound.init: ' + e); }
    }

    function _play(n) {
        try { cc.audioEngine.playEffect(_file(n), false); } catch (e) { /* thiếu tiếng thì thôi */ }
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Anh 02/11: "80s và phải loop mượt mà, không khựng ở đoạn loop". Chép bộ lặp Game2048SoundEngine (gốc
     * RoyalMatchSound) + chốt resumeAll của GalaxyWingSoundEngine.
     *
     * m_cave.ogg = vòng M_LOOP giây (32 ô nhịp ở 96 BPM) + 1,5 s nhạc thật nối sau B (tools/ms_sound.py). Không dùng
     * playMusic(.., true): trên Android đó là MediaPlayer.setLooping, hết file mới tua về 0 và giải mã lại, chỗ nối hở
     * một quãng. Tự lặp bằng HAI bản cùng file:
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc M_LOOP: mở bản `nxt` âm lượng 0, cho chạy tới vị trí M_WARM
     *     trong nhạc rồi dừng, nhớ vị trí p của nó;
     *  2. cur tới M_LOOP + p - lat: resume nxt — hai bản phát cùng một chỗ trong nhạc (đuôi sau B giống đầu vòng A);
     *     trong M_XF giây hạ cur, nâng nxt, xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung key mọi game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần, Pie64 02/11).
     * Không có jsb.AudioEngine (web / test): cc.audioEngine.playMusic(.., true).
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PATH = DIR + 'm_cave.ogg';
    var M_LOOP = 2559949 / 32000;         // ms_sound.py in "vòng ... (mẫu 2559949)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc nên chỗ hoà [p, p + M_XF] rơi vào quãng lặng 0,36-0,48 s
    // (nốt kế vào ở 0,48 s) — lệch resume vài chục ms giữa hai nốt khó nghe hơn hẳn trên phách
    var M_PREP = 3.0, M_WARM = 0.36, M_XF = 0.12;
    var _m = { want: 0, lv: 0, dk: 1, duckTo: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0,
               ds: [], meas: false, last: 0, tc: 0, dt: 1 / 60, iv: null, fb: false, held: false };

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
        // âm lượng: lv tiến về want (vào / ra ~0,4 s), dk = hạ nhạc lúc tiếng nổ / thắng / thua / kỷ lục kêu
        var dk = now < _m.duckTo ? 0.3 : 1;
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        _m.dk += Math.max(-dt * 4, Math.min(dt * 1.5, dk - _m.dk));
        var v = _m.lv * _m.dk;
        if (_m.want <= 0 && _m.lv <= 0.001) { _mStop(); return; }

        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('MinesweeperSound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.cur = _m.nxt;
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(M_PATH, false, v);
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(_m.cur);
        _m.tc = tc;
        if (_m.st === 0) {
            _mSetVol(_m.cur, v);
            if (tc >= M_LOOP - M_PREP) {
                // hết kênh AudioEngine thì play2d trả -1: thử lại khung sau, đừng nối với bản không có
                var id = AE.play2d(M_PATH, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            _mSetVol(_m.cur, v);
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM trong nhạc, không đếm bằng đồng hồ (máy mở bản mới lúc nhanh lúc
            // chậm); quá M_PREP - 0,5 s vẫn chưa tới (máy kẹt) thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tn >= M_WARM || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            _mSetVol(_m.cur, v);
            // app ra nền rồi vào lại: AudioEngine::resumeAll() mở luôn cả bản đang chờ -> dừng lại nó
            try { if (AE.getState(_m.nxt) === 1) AE.pause(_m.nxt); } catch (e) {}
            // đọc lại vị trí bản chờ mỗi khung: ngay sau pause() số đọc còn cũ
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) {}
            // mốc rơi vào nửa khung tới thì resume ngay khung này (lệch tối đa nửa khung)
            if (tc + _m.dt * 0.5 >= M_LOOP + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) {}
                _m.st = 3; _m.rt = now; _m.ds = []; _m.meas = false;
            }
        } else {
            var el = now - _m.rt, f = Math.min(1, el / (M_XF * 1000));
            _mSetVol(_m.nxt, v * f);
            _mSetVol(_m.cur, v * (1 - f));
            if (!_m.meas && el >= 60) _m.ds.push((tc - M_LOOP) - AE.getCurrentTime(_m.nxt));
            if (!_m.meas && el >= 180 && _m.ds.length) {
                _m.ds.sort(function (x, y) { return x - y; });
                var d = _m.ds[_m.ds.length >> 1];
                // lat âm = resume muộn hơn; mỗi vòng học tối đa 30 ms (lệch lớn thường là sự cố một lần)
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) {}
                cc.log('MinesweeperSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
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
    }

    /** Bật nhạc nền (đang phát thì để yên, không phát lại từ đầu). */
    function music() {
        _m.want = MUSIC_VOL;
        if (!isNative) return;
        if (!AE) {
            if (_m.fb) return;
            try {
                cc.audioEngine.setMusicVolume(MUSIC_VOL);
                cc.audioEngine.playMusic(M_PATH, true);
                _m.fb = true;
            } catch (e) { cc.log('MinesweeperSound.music: ' + e); }
            return;
        }
        if (_m.cur < 0) {
            _m.cur = AE.play2d(M_PATH, false, 0);
            _m.st = 0; _m.lv = 0; _m.last = 0;
        }
        if (_m.cur >= 0 && _m.iv === null) _m.iv = setInterval(_mTick, 0);
    }

    /**
     * cc.director.pause() dừng luôn scheduler, tức _mTick đứng mà nhạc vẫn chạy — để lâu thì bản đang phát chạy hết
     * file mà không ai nối. Dừng hẳn cả hai bản theo, mở lại thì phát tiếp đúng chỗ. Popup nào pause director thì PHẢI
     * gọi cặp hold(true) / hold(false) theo. Từ 05/11 không còn đường nào gọi: msLeavePopup (chỉ mở ở sảnh) bỏ pause
     * để hộp nảy + lấp lánh được, nhạc chạy tiếp dưới hộp; hàm giữ lại cho popup sau này buộc phải pause.
     */
    function hold(on) {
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

    /** Tiếng kết (nổ / thắng / thua / kỷ lục): hạ nhạc ~3 s cho tiếng nổi lên. */
    function _duck() { _m.duckTo = Date.now() + 3000; }

    function stopAll() {
        _m.want = 0;
        _mStop();
        try {
            cc.audioEngine.stopAllEffects();
            for (var i = 0; i < NAMES.length; i++) cc.audioEngine.unloadEffect(_file(NAMES[i]));
        } catch (e) { cc.log('MinesweeperSound.stopAll: ' + e); }
        _inited = false;
    }

    return {
        init: init,
        music: music,
        hold: hold,
        stopAll: stopAll,

        // Xoay vòng 3 cao độ để tránh tiếng lặp lại 30 giây
        reveal: function () {
            _play('reveal' + _revTurn);
            _revTurn = (_revTurn + 1) % REVEALS;
        },

        reveal_multi: function () { _play('reveal_multi'); },
        chord:        function () { _play('chord');        },
        flag:         function () { _play('flag');         },
        unflag:       function () { _play('unflag');       },
        explode:      function () { _duck(); _play('explode');  },
        win:          function () { _duck(); _play('win');      },
        newbest:      function () { _duck(); _play('newbest');  },
        gameover:     function () { _duck(); _play('gameover'); },
        click:        function () { _play('click');        }
    };
})();
