// FILE: src/jsGames/Meowdoku/MDSound.js
/**
 * MDSound — SoundManager gốc (scripts/module/sound/sound_manager.gd) cho clone Meowdoku.
 *
 * Tiếng theo Kind (tên enum gốc) -> OGG gốc ở res/Meowdoku/<đường dẫn res> (tools/md_sound.py). Kind không có đường
 * dẫn trong _SOUND_PATHS (MARK_WRONG_LOW, LEVEL_FAIL_LOW, RANK_CAT_COLLECT, giọng S9 / S11) thì gốc không có player
 * -> im (sound_manager.gd:312-316), giữ y vậy.
 *   MDSound.play('MARK_X')                 // play(kind, min_interval_sec) — tắt "sound" trong Setting thì im
 *   MDSound.playPeopleVoice('VOICE_NICE_S6') // giọng đọc combo — theo công tắc "voice" (is_people_on)
 *   MDSound.playPath('assets/audio/sfx/x.ogg') // track audio của AnimationPlayer
 * Mức: AudioStreamPlayer gốc volume_db 0 = biên độ 1; SoundPool của cocos để mặc định 0,5 rồi nhân gain playEffect
 * (kẹp ở 1) nên gain = 1 / 0,5. Godot phát clip mono ra cả hai loa ở nguyên mức (không luật pan) — SoundPool cũng vậy.
 * Nhạc nền: bgm_test = 8 -> (PANDOKU) bgm_bamboo.ogg lặp liền bằng hai bản (mục nhạc nền dưới), công tắc Music
 * trong Setting mặc định BẬT (PANDOKU 02/11; gốc tắt — MDAB bgm_test nhóm 8 state 1); nhạc
 * tạm dừng trong lúc các tiếng _BGM_PAUSE_SFX_KINDS kêu (sound_manager.gd:252-255, :465-481) và khi quảng cáo toàn
 * màn hiện (:445-454).
 * Công tắc đọc qua MDSound.prefs() (MDState gán): {sound, voice, music}.
 */
var MDSound = (function () {
    var DIR = 'res/Meowdoku/';
    var SFX = 'assets/audio/sfx/';
    // sound_manager.gd:100-164 (_SOUND_PATHS)
    var PATHS = {
        BOARD_ENTER: 'board_enter_1', MARK_X: 'mark_x_2', UNMARK_X: 'unmark_x_2', MARK_CAT: 'mark_cat',
        MARK_WRONG: 'mark_wrong_1', USE_HINT: 'use_hint', ALL_CLEARED: 'all_cleared', LEVEL_WIN: 'level_win',
        LEVEL_FAIL: 'level_fail', BTN_CLICK: 'btn_click_2', DLG_OPEN: 'dlg_open_1', CLAP: 'tile_handlike_clip',
        BLOW_TRUMPET: 'tile_handlike_genius',
        // PANDOKU 02/11: bỏ COMBO / COMBO_VOICE / PASS_PAGE_SETTLE (không ai phát) + MARK_X_SOFT_1 / 2 (mark_sound = 0 -> MARK_X)
        // — ogg đã xoá
        // PANDOKU lõi (anh 01/11): bỏ RANK_* (xếp hạng đã bỏ) + AUTO_X_* (chưa port) — file ogg đã xoá; play() khoá thiếu = im
        VOICE_NICE_S6: 'combo_nice_s6', VOICE_GREAT_S6: 'combo_great_s6', VOICE_PERFECT_S6: 'combo_perfect_s6',
        VOICE_EXCELLENT_S6: 'combo_excellent_s6', VOICE_AMAZING_S6: 'combo_amazing_s6',
        VOICE_UNBELIEVABLE_S6: 'combo_unbelievable_s6', VOICE_UNREAL_S10: 'combo_unreal_s10',
        VOICE_INSANE_S10: 'combo_insane_s10', VOICE_EPIC_S10: 'combo_epic_s10',
        VOICE_BREATHTAKING_S10: 'combo_breathtaking_s10',
        MEOW_SINGLE: 'meow_single', MEOW_CRESC_1: 'meow_cresc_1', MEOW_CRESC_2: 'meow_cresc_2',
        MEOW_CRESC_3: 'meow_cresc_3', MEOW_CRESC_4: 'meow_cresc_4', MEOW_CRESC_5: 'meow_cresc_5',
        MEOW_CRESC_6: 'meow_cresc_6', MEOW_CRESC_7: 'meow_cresc_7', MEOW_RAND_1: 'meow_rand_1',
        MEOW_RAND_2: 'meow_rand_2', MEOW_RAND_3: 'meow_rand_3', MEOW_RAND_4: 'meow_rand_4', MEOW_RAND_5: 'meow_rand_5',
        MEOW_RAND_6: 'meow_rand_6', MEOW_RAND_7: 'meow_rand_7',
        PASS_ANIM_CAT_WIN_1: 'pass_anim_cat_win_1', PASS_ANIM_CAT_WIN_2: 'pass_anim_cat_win_2',
        PASS_ANIM_CAT_WIN_3: 'pass_anim_cat_win_3'
    };
    // sound_manager.gd:252-255 — nhạc nền tạm dừng trong lúc các tiếng này kêu
    var BGM_PAUSE = { BOARD_ENTER: 1, LEVEL_WIN: 1, PASS_ANIM_CAT_WIN_1: 1, PASS_ANIM_CAT_WIN_2: 1, PASS_ANIM_CAT_WIN_3: 1 };
    // PANDOKU 02/11: bài rừng tre thay tiếng mưa gốc (bgm_test = 8 -> bgm_rain.ogg); tools/md_music.py
    var BGM_PATH = 'assets/audio/bgm/bgm_bamboo.ogg';
    // tiếng mưa gốc rất khẽ (RMS -40 dB), tiếng đặt ô / gạch của game cũng khẽ (-21..-31 dB): nhạc (RMS -17 dB)
    // phát ở 0,22 ~ -30 dB, nằm dưới tiếng chơi
    var BGM_VOL = 0.22;
    var POOL_VOL = 0.5;

    var _last = {}, _silent = false, _ids = {}, _preloaded = false;
    var _bgmStarted = false, _bgmPaused = {}, _bgmPending = {};
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;

    function prefs() { return MDSound.prefs ? MDSound.prefs() : { sound: true, voice: true, music: false }; }
    function native() { return typeof cc !== 'undefined' && cc.audioEngine; }
    function pathOf(kind) { var p = PATHS[kind]; return p ? SFX + p + '.ogg' : null; }
    function length(path) {
        var d = typeof MDSoundData !== 'undefined' ? MDSoundData[path] : null;
        return d ? d[0] : 0;
    }
    function now() { return Date.now() / 1000; }
    function effect(path) {
        if (!native()) return -1;
        try { return cc.audioEngine.playEffect(DIR + path, false, 1, 0, 1 / POOL_VOL); } catch (e) { return -1; }
    }

    /** Nạp sẵn mọi tiếng (Cocos2dxSound phát tiếng chưa nạp là giải mã ngay trên luồng GL — khựng). */
    function preload() {
        if (_preloaded || !native()) return;
        _preloaded = true;
        for (var k in PATHS) {
            if (!PATHS.hasOwnProperty(k)) continue;
            try { cc.audioEngine.preloadEffect(DIR + pathOf(k)); } catch (e) {}
        }
    }

    /** SoundManager.play(kind, min_interval_sec) — sound_manager.gd:307-329. */
    function play(kind, minInterval) {
        if (_silent || !prefs().sound) return;
        var p = pathOf(kind);
        if (!p) return;
        var t = now();
        if (minInterval > 0 && _last[kind] !== undefined && t - _last[kind] < minInterval) return;
        _last[kind] = t;
        if (BGM_PAUSE[kind]) pauseBgmDuring(kind, length(p));
        _ids[kind] = effect(p);
    }
    /** play_people_voice — sound_manager.gd:373-383 (công tắc giọng đọc, không chặn khoảng cách). */
    function playPeopleVoice(kind) {
        if (_silent || !prefs().voice) return;
        var p = pathOf(kind);
        if (!p) return;
        _ids[kind] = effect(p);
    }
    /** Tiếng theo đường dẫn res (track audio của animation) — theo công tắc sound. */
    function playPath(path) {
        if (_silent || !prefs().sound || !path) return;
        effect(String(path).replace(/^res:\/\//, ''));
    }
    function stop(kind) {
        var id = _ids[kind];
        if (id === undefined || id < 0 || !native()) return;
        try { cc.audioEngine.stopEffect(id); } catch (e) {}
        _ids[kind] = -1;
    }

    // ------------------------------------------------------------------ nhạc nền
    /*
     * PANDOKU 02/11 (anh: "80s và phải loop mượt mà, không khựng ở đoạn loop"): tiếng mưa gốc -> bài rừng tre
     * bgm_bamboo.ogg (tools/md_music.py) = vòng M_LOOP giây (32 ô nhịp 96 BPM) + 1,5 s nhạc thật nối sau điểm B.
     * Không dùng play2d(.., loop = true): Android = OpenSL URI player -> MediaPlayer.setLooping, hết file mới tua về 0
     * và giải mã lại, chỗ nối hở. Tự lặp bằng HAI bản cùng file (chép bộ lặp RoyalMatchSound của Farm Match):
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc M_LOOP: mở bản `nxt` âm lượng 0, cho chạy tới vị trí M_WARM
     *     trong nhạc (bộ giải mã đã ấm) rồi dừng, nhớ vị trí p của nó;
     *  2. cur tới M_LOOP + p - lat: resume nxt — từ đây hai bản phát cùng một chỗ trong nhạc; trong M_XF giây hạ cur,
     *     nâng nxt, xong thì stop cur, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (trung vị lệch 60-180 ms sau resume, mỗi vòng tối đa 30 ms).
     * ĐÃ THỬ canh lại (pause nxt rồi resume lần nữa): resume lần hai trễ thêm 40-60 ms mỗi lần — đừng làm lại.
     * Tạm dừng nhạc (tiếng vào bàn / thắng, quảng cáo, đếm ngược...) = pause cả hai bản (_mHold), hết lý do thì phát tiếp.
     * Không có jsb.AudioEngine (web / test): cc.audioEngine.playMusic(.., true).
     */
    var M_PATH = DIR + BGM_PATH;
    var M_LOOP = 2559959 / 32000;         // md_music.py in "vòng ... (mẫu 2559959)"
    // M_WARM: bản sau dừng ở p ~ M_WARM giây trong nhạc nên chỗ hoà [p, p + M_XF] rơi vào quãng lặng 0,84-1,12 s sau A
    // (giữa nốt 0,83 và nốt yếu 0,98 s) — lệch resume vài chục ms giữa hai nốt khó nghe hơn hẳn trên phách
    var M_PREP = 3.0, M_WARM = 0.86, M_XF = 0.12;
    var _m = { want: 0, lv: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0,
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
        _m.lv += Math.max(-dt * 1.25, Math.min(dt * 1.25, _m.want - _m.lv));
        var v = _m.lv;
        if (_m.want <= 0 && _m.lv <= 0.001) { _mStop(); return; }

        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('MDSound nhac: ban dang phat tat o ' + Math.round(_m.tc * 1000) + ' ms, st ' + _m.st +
                   ', ban sau ' + (_mAlive(_m.nxt) ? 'con' : 'khong'));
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
                // hết chỗ (24 bản AudioEngine) thì play2d trả -1: thử lại khung sau, đừng nối với bản không có
                var id = AE.play2d(M_PATH, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            _mSetVol(_m.cur, v);
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM trong nhạc, không đếm bằng đồng hồ (Pie64 mở bản mới 130 ms tới
            // > 500 ms); quá M_PREP - 0,5 s vẫn chưa tới (máy kẹt) thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) {}
            if (tn >= M_WARM || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            _mSetVol(_m.cur, v);
            // đọc lại vị trí bản chờ mỗi khung: ngay sau pause() số đọc còn cũ
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) {}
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
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) {}
                cc.log('MDSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) + ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
            }
            if (f >= 1 && _m.meas) {
                _mKill(_m.cur);
                _m.cur = _m.nxt; _m.nxt = -1; _m.st = 0;
            }
        }
    }

    function _mStop() {
        if (_m.iv !== null) { clearInterval(_m.iv); _m.iv = null; }
        _mKill(_m.cur); _mKill(_m.nxt);
        _m.cur = _m.nxt = -1; _m.st = 0; _m.lv = 0; _m.last = 0; _m.tc = 0; _m.held = false;
        if (_m.fb) { try { cc.audioEngine.stopMusic(true); cc.audioEngine.setMusicVolume(1); } catch (e) {} _m.fb = false; }
    }

    /** Dừng / mở lại cả hai bản (tạm dừng nhạc nền của gốc). Đang dừng thì _mTick đứng yên. */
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

    function shouldPlayBgm() { return _bgmStarted && prefs().music; }
    function applyBgm() {
        if (!native()) return;
        if (!shouldPlayBgm()) { stopBgmTrack(); return; }
        var paused = false;
        for (var k in _bgmPaused) if (_bgmPaused.hasOwnProperty(k)) { paused = true; break; }
        if (!AE) {
            try {
                if (!_m.fb) { cc.audioEngine.setMusicVolume(BGM_VOL); cc.audioEngine.playMusic(M_PATH, true); _m.fb = true; }
                if (paused) cc.audioEngine.pauseMusic(); else cc.audioEngine.resumeMusic();
            } catch (e) {}
            return;
        }
        _m.want = BGM_VOL;
        if (_m.cur < 0) {
            _m.cur = AE.play2d(M_PATH, false, 0);
            _m.st = 0; _m.lv = 0; _m.last = 0; _m.held = false;
        }
        if (_m.cur >= 0 && _m.iv === null) _m.iv = setInterval(_mTick, 0);
        _mHold(paused);
    }
    function stopBgmTrack() { _m.want = 0; _mStop(); }
    /** start_bgm (sound_manager.gd:406-412): gọi lúc vào game. */
    function startBgm() { _bgmStarted = true; applyBgm(); }
    /** set_bgm_paused(paused, key) — nhiều lý do cùng lúc, hết lý do mới phát tiếp. */
    function setBgmPaused(paused, key) {
        if (paused) _bgmPaused[key] = true; else delete _bgmPaused[key];
        applyBgm();
    }
    /** _pause_bgm_during: dừng nhạc tới khi tiếng kêu xong (finished của player gốc ~ độ dài clip). */
    function pauseBgmDuring(kind, dur) {
        if (!_bgmStarted) return;
        var key = 'sfx_' + kind;
        setBgmPaused(true, key);
        if (_bgmPending[kind]) return;
        _bgmPending[kind] = true;
        setTimeout(function () { delete _bgmPending[kind]; setBgmPaused(false, key); }, Math.max(0, dur) * 1000);
    }

    return {
        PATHS: PATHS,
        prefs: null,
        preload: preload,
        play: play,
        playPeopleVoice: playPeopleVoice,
        playPath: playPath,
        stop: stop,
        /** get_sound_length(kind): độ dài clip (giây), 0 nếu không có. */
        length: function (kind) { var p = pathOf(kind); return p ? length(p) : 0; },
        setSilent: function (v) { _silent = !!v; },
        startBgm: startBgm,
        setBgmPaused: setBgmPaused,
        refreshBgm: applyBgm,
        /** Rời game: dừng hết, trả âm lượng nhạc mặc định cho game khác trong app. */
        stopAll: function () {
            stopBgmTrack();
            _bgmStarted = false;
            _bgmPaused = {};
            if (native()) { try { cc.audioEngine.setMusicVolume(1); cc.audioEngine.stopAllEffects(); } catch (e) {} }
        }
    };
})();
