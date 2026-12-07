// FILE: src/jsGames/BattleMatch/BMSound.js
/**
 * BMSound — nhạc nền + tiếng hiệu ứng của Battle Match (AudioClip gốc Battle Match 3, OGG trong res/BattleMatch/sound,
 * tools/bm_sound.py). Engine chép từ Monster Catch; bảng (MUSIC, BASE_VOL, PITCH_VAR, MONO_SRC, COMMON) theo
 * SoundManager (Sound Manager Pro) trong LoadingScene của Battle Match 3 — prepool / sfxGroups / capAmount / crossDuration
 * trùng hệt bản Monster Catch, chỉ khác danh sách clip (55 storedSFXs).
 *
 * Tên tiếng đúng tên clip gốc; tiếng item/popup/trận lấy theo chuỗi SoundManager.PlaySFX trong mã gốc (ItemSkill0..2,
 * *PopupManager, MatchState*...). Tiếng gắn AudioSource trên prefab hiệu ứng gốc (2D_PickItem_01 = SFX_PickItem_01,
 * mức 0,5) phát qua BMParticle lúc bật prefab.
 * Bật tắt theo BMProfile.sound() / music() (một cờ IS_MUTE như gốc).
 */
var BMSound = (function () {
    /**
     * soundConnections của SoundManager gốc: nạp scene nào thì phát nhạc đó (crossDuration 1 s). Battle Match 3 build
     * Unity 2018.2.6f1, ba scene LoadingScene / StartScene / MatchScene. Gọi crossTo(tên scene) lúc dựng scene.
     * endgame: popup kết trận gốc (OpenTournamentGameoverPopupCmd / TournamentGameoverPopupManager.Init) gọi
     * SoundManager.Play(endgameMusic, true) với endgameMusic = playSceneMusic (trường prefab, không thuộc soundConnections),
     * lặp tới khi rời trận — cả sau hồi sinh. battleMusic = breakerBgMusic thì mã gốc không đọc (không ship).
     */
    var MUSIC = { LoadingScene: 'Soaring 12s HARP LOOP', StartScene: 'Soaring 12s HARP LOOP',
                  MatchScene: 'Casual Title PIANO LOOP', endgame: 'playSceneMusic' };
    var CROSS = 1;      // SoundManager.crossDuration
    // ít nhất bấy nhiêu giây giữa hai lần phát cùng một tiếng (nhiều đạn / block cùng khung). Gốc chặn bằng capAmount 3
    // (tối đa 3 bản cùng clip) + sfxGroups EggCap 3 (sfx_click_egg) / CatchCap 1 (sfx_catch); engine giữ cách chặn GAP.
    var GAP = 0.06;
    var _last = {}, _music = null, _preloaded = false, _vol = 1;
    /**
     * Nhạc nền đi jsb.AudioEngine (OpenSL, nhiều bản cùng lúc) để đổi bản như SoundManager gốc: soundConnections theo
     * scene (MUSIC), nạp scene có bản khác thì crossfade crossDuration 1 s — bản cũ giảm thẳng về 0, bản mới phát lại
     * TỪ ĐẦU 0 -> mức nhạc; cùng bản thì phát tiếp (đo trên máy gốc Monster Catch 08/10, cùng SoundManager: QUIT, nhạc
     * trận 0,15 -> 0 trong ~1 s, nhạc sảnh vào từ 0:00 đúng lúc hủy scene trận). Mức là biên độ tuyến tính (OpenSL
     * 2000 log10 v mB) như MediaPlayer.
     * _tr: các bản đang kêu {name, id, v, f: {from, to, t, dur, stop}, + trạng thái bộ lặp}; bản cuối chưa bị tắt dần là
     * bản chính. Không có jsb.AudioEngine (test, web) thì một bản qua cc.audioEngine, đổi bản tức thì.
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var _tr = [];

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Unity lặp AudioSource.loop liền mẫu; play2d(.., true) của bản port thì không: OGG nhạc >= 128000 B nên AudioEngine
     * Android phát bằng UrlAudioPlayer, lặp = OpenSL SetLoop, hết file mới tua về 0 và giải mã lại, chỗ nối hở một quãng
     * (luật anh 02/11 "loop mượt mà, không khựng ở đoạn loop"). Chép bộ lặp PFSound / MinesweeperSoundEngine (gốc
     * RoyalMatchSound). File nhạc = CẢ clip gốc (vòng giữ đúng độ dài clip Unity) + 1,5 s đầu clip nối sau B
     * (tools/bm_sound.py). Mỗi bản `tr` trong _tr tự lặp bằng HAI bản AudioEngine cùng file:
     *  1. bản đang phát tr.id còn M_PREP giây tới mốc vòng: mở bản tr.nxt âm lượng 0, chạy tới M_WARM rồi dừng, nhớ vị trí p;
     *  2. tr.id tới vòng + p - lat: resume tr.nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ bản cũ nâng bản
     *     mới theo mức tr.v (lượt tắt / hiện dần của crossTo vẫn chạy), đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Chạy theo khung trong tick() (scene gọi mỗi
     * khung), không hẹn giờ riêng: rời game thì stopAll dừng hết mọi bản. Battle Match không gọi cc.director.pause (xem
     * BMBattlePopups) nên không cần dừng / chạy lại theo; thêm popup nào pause director thì phải làm (scheduler đứng là
     * tick đứng, bản đang phát chạy hết file mà không ai nối). Bản không có trong LOOPS: play2d(.., true) như cũ.
     */
    // [số mẫu của vòng ở 44,1 kHz = nguyên clip gốc, M_WARM giây] — tools/bm_sound.py in ra và soát
    var LOOPS = { 'Casual Title PIANO LOOP': [1612801, 0.35], 'Soaring 12s HARP LOOP': [529200, 0.40],
                  'playSceneMusic': [865964, 0.16] };
    var M_SR = 44100, M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
    var _ml = { lat: -0.03, last: 0, dt: 1 / 60 };
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _ml.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) {}

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) {} } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) {} } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    /** Một khung của bộ lặp cho bản tr (đang trong _tr, có dòng LOOPS). */
    function _mTrack(tr, now) {
        var v = tr.v, loop = tr.lp[0] / M_SR;
        if (!_mAlive(tr.id)) {                      // bản đang phát hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('BMSound nhac: ban dang phat tat (' + tr.name + '), st ' + tr.st);
            if (tr.st >= 2 && _mAlive(tr.nxt)) {
                try { AE.resume(tr.nxt); } catch (e) {}
                _mSetVol(tr.nxt, v);
                tr.id = tr.nxt;
            } else {
                _mKill(tr.nxt);
                tr.id = AE.play2d(BMArt.sound(tr.name), false, v);
            }
            tr.nxt = -1; tr.st = 0;
            return;
        }
        var tc = AE.getCurrentTime(tr.id);
        if (tr.st === 0) {
            if (tc >= loop - M_PREP) {
                // hết kênh AudioEngine thì play2d trả -1: thử lại khung sau, đừng nối với bản không có
                var id = AE.play2d(BMArt.sound(tr.name), false, 0);
                if (id >= 0) { tr.nxt = id; tr.st = 1; tr.t = now; }
            }
        } else if (tr.st === 1) {
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM (máy mở bản mới lúc nhanh lúc chậm); kẹt quá thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(tr.nxt); } catch (e) {}
            if (tn >= tr.lp[1] || now - tr.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(tr.nxt); tr.p = AE.getCurrentTime(tr.nxt); } catch (e) { tr.p = 0; }
                tr.st = 2;
            }
        } else if (tr.st === 2) {
            // app ra nền rồi vào lại: AudioEngine::resumeAll() mở luôn cả bản đang chờ -> dừng lại nó
            try { if (AE.getState(tr.nxt) === 1) AE.pause(tr.nxt); } catch (e) {}
            // đọc lại vị trí bản chờ mỗi khung: ngay sau pause() số đọc còn cũ
            try { tr.p = AE.getCurrentTime(tr.nxt); } catch (e) {}
            // mốc rơi vào nửa khung tới thì resume ngay khung này (lệch tối đa nửa khung)
            if (tc + _ml.dt * 0.5 >= loop + tr.p - _ml.lat) {
                try { AE.resume(tr.nxt); } catch (e) {}
                tr.st = 3; tr.rt = now; tr.ds = []; tr.meas = false;
            }
        } else {
            var el = now - tr.rt, f = Math.min(1, el / (M_XF * 1000));
            _mSetVol(tr.nxt, v * f);
            _mSetVol(tr.id, v * (1 - f));
            if (!tr.meas && el >= 60) tr.ds.push((tc - loop) - AE.getCurrentTime(tr.nxt));
            if (!tr.meas && el >= 180 && tr.ds.length) {
                tr.ds.sort(function (x, y) { return x - y; });
                var d = tr.ds[tr.ds.length >> 1];
                // lat âm = resume muộn hơn; mỗi vòng học tối đa 30 ms (lệch lớn thường là sự cố một lần)
                _ml.lat = Math.max(-0.25, Math.min(0.25, _ml.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                tr.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_ml.lat * 1000) / 1000)); } catch (e) {}
                cc.log('BMSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' +
                       Math.round(_ml.lat * 1000) + ' ms, p ' + Math.round(tr.p * 1000) + ' ms');
            }
            if (f >= 1 && tr.meas) {
                _mKill(tr.id);
                tr.id = tr.nxt; tr.nxt = -1; tr.st = 0;
            }
        }
    }

    function _mTick() {
        var now = Date.now();
        var dt = _ml.last ? Math.min(0.1, (now - _ml.last) / 1000) : 1 / 60;
        _ml.last = now;
        _ml.dt += (dt - _ml.dt) * 0.2;
        for (var i = 0; i < _tr.length; i++) if (_tr[i].lp) _mTrack(_tr[i], now);
    }
    /**
     * Nạp sẵn lúc vào game: mọi tiếng hiệu ứng ship (54). SoundManager gốc nằm trong LoadingScene (sống suốt app), cả 55
     * storedSFXs preloadAudioData = true nên Unity giải mã hết ngay lúc mở (50 clip ship; 5 clip không bao giờ phát nằm
     * trong SKIP của bm_sound.py); SFX_PickItem_01 (AudioSource prefab), SFX_Buff_02, SFX_Rain_01 (AudioSource hiệu ứng)
     * và sfx_click_x31 (cụm trộn sẵn của clone) cũng nạp luôn. Cocos2dxSound phát tiếng
     * chưa nạp là chờ giải mã ngay trên luồng GL (Monster Catch đo 09/10: khựng 0,25 s) nên nạp hết một lần.
     */
    var COMMON = ['SFX_Buff_01', 'SFX_Buff_02', 'SFX_Buff_03', 'SFX_DarkHit_01', 'SFX_Dead_02', 'SFX_EarthMagic_02',
                  'SFX_FireHit_01', 'SFX_Hit_09', 'SFX_PickItem_01', 'SFX_PunchAttack_01', 'SFX_Rain_01', 'SFX_Spawn_01',
                  'SFX_WaterMagic_01', 'SFX_WaterMagic_03', 'SFX_WindMagic_02', 'SFX_WindMagic_03', 'sfx_buy_confirm',
                  'sfx_buy_gem', 'sfx_catch', 'sfx_click', 'sfx_click_egg', 'sfx_click_positive', 'sfx_click_x31',
                  'sfx_drop_gem', 'sfx_egg_breed', 'sfx_evolve', 'sfx_getin_ball', 'sfx_item_freezer', 'sfx_item_meteor',
                  'sfx_item_storm', 'sfx_levelup', 'sfx_lose', 'sfx_not_enough_gem', 'sfx_openPkb', 'sfx_rightGes',
                  'sfx_skill_ready', 'sfx_startAttack', 'sfx_tie0', 'sfx_unlock_area', 'sfx_victory', 'sfx_win2',
                  'skill_SpiderAttack', 'skill_beam', 'skill_boom', 'skill_bubble', 'skill_bubble_hit', 'skill_concentrate',
                  'skill_electric', 'skill_flamethrow', 'skill_hit_burned', 'skill_lightning', 'skill_melee1',
                  'skill_projectile', 'skill_tie'];
    // ItemSkill0 / 1 / 2 gốc (itemSkillDatas 0 meteorEffectWrapper ...): PlaySFX đúng ba tiếng này theo thứ tự
    var ITEM = ['sfx_item_meteor', 'sfx_item_storm', 'sfx_item_freezer'];
    /**
     * SoundManager (Sound Manager Pro) trong LoadingScene gốc: sfxBaseVolumes / sfxPitchVariations theo clip (in lại bằng
     * tools/bm_sound.py). PlaySFXBase: volume = volumeSFX (1) x baseVolume; pitch = SoundManagerTools.Vary(1, biến thiên)
     * = Random.Range(1 - v, 1 + v), mặc định autoPitchVariation 0,05 — mỗi lần phát một cao độ (Monster Catch đo 08/10
     * trên máy gốc: tiếng nút tab 1,01 / 1,03 / 1,04).
     */
    var BASE_VOL = { sfx_catch: 0.5, skill_bubble_hit: 0.2, sfx_rightGes: 0.15 };
    // sfx_click_x31 đã trộn sẵn 31 cao độ (tools/bm_sound.py): phát nguyên
    var PITCH_VAR = { SFX_Spawn_01: 0.1, sfx_click_x31: 0 };
    /**
     * Mức ra loa: Unity phát qua FMOD, clip MONO đặt giữa bị chia theo luật pan công suất không đổi (mỗi kênh x0,7071,
     * -3 dB), clip STEREO giữ nguyên mức. Đo 08/10 trên BlueStacks với Monster Catch (cùng bộ SoundManager; thu loopback,
     * so với WAV gốc, cùng âm lượng máy): gốc mono 0,206 (sfx_click, sfx_click_egg, skill_melee1, sfx_skill_ready),
     * stereo 0,282 (sfx_item_freezer), nhạc nền mức 0,5 ra 0,145 — tức 1 đơn vị ~0,29, mono ~0,7071 đơn vị.
     * OGG hiệu ứng của clone đều là mono (tools/bm_sound.py trộn hai kênh), nên mức nhân theo số kênh của clip GỐC.
     * Danh sách dưới đây là các AudioClip gốc 1 kênh của Battle Match 3; bm_sound.py báo lệch nếu bộ tiếng đổi.
     */
    var MONO_SRC = { sfx_buy_confirm: 1, sfx_click: 1, sfx_click_egg: 1, sfx_click_positive: 1, sfx_drop_gem: 1,
                     sfx_egg_breed: 1, sfx_not_enough_gem: 1, sfx_skill_ready: 1, sfx_tie0: 1, sfx_unlock_area: 1,
                     sfx_victory: 1, skill_beam: 1, skill_bubble_hit: 1, skill_concentrate: 1, skill_electric: 1,
                     skill_hit_burned: 1, skill_melee1: 1, skill_tie: 1 };
    /**
     * Cocos2dxSound (SoundPool) để âm lượng hiệu ứng mặc định 0,5 rồi nhân gain của playEffect, nên gain = mức / 0,5
     * (Monster Catch trước 08/10 để gain 1 = 0,5: click mono nhỏ hơn gốc 1,27-1,33 lần, tiếng stereo ~1,8 lần).
     * Nhạc nền đi MediaPlayer đặt thẳng mức gốc (setMusicVolume) và đo đã khớp, không bù.
     */
    var POOL_VOL = 0.5;
    // SoundPool của cocos chỉ 5 luồng: tiếng click chồng (nhiều tween tắt cùng lúc) giữ tối đa 4, chừa luồng cho tiếng khác
    var MAX_CLICKS = 4;
    // từ 10 tiếng trở lên 4 luồng mức 1 không đủ (trần ~8 đơn vị): phát cụm trộn sẵn 31 tiếng (trần 32 voice của Unity)
    var BURST = 'sfx_click_x31', BURST_N = 31, BURST_FROM = 10;
    function effect(name, looping, boost) {
        var v = name in PITCH_VAR ? PITCH_VAR[name] : 0.05, pitch = 1 - v + 2 * v * Math.random();
        var vol = (BASE_VOL[name] !== undefined ? BASE_VOL[name] : 1) * (MONO_SRC[name] ? Math.SQRT1_2 : 1) * (boost || 1);
        // SoundPool kẹp mức cuối (0,5 x gain) ở 1
        return cc.audioEngine.playEffect(BMArt.sound(name), looping, pitch, 0, Math.min(vol, 1) / POOL_VOL);
    }

    function native() { return typeof cc !== 'undefined' && cc.audioEngine; }
    function on() { return BMProfile.sound(); }

    function preload() {
        if (_preloaded || !native()) return;
        _preloaded = true;
        for (var i = 0; i < COMMON.length; i++) {
            try { cc.audioEngine.preloadEffect(BMArt.sound(COMMON[i])); } catch (e) {}
        }
    }
    /**
     * Nạp sẵn thêm một danh sách tiếng (Unity nạp AudioClip cùng scene): SoundPool phát tiếng chưa nạp thì chờ giải mã
     * ngay trên luồng GL (Monster Catch đo 09/10: đạn đầu tiên của trận khựng 0,25 s). COMMON đã gồm mọi tiếng ship.
     */
    function preloadList(names) {
        if (!native()) return;
        for (var i = 0; i < names.length; i++) {
            try { cc.audioEngine.preloadEffect(BMArt.sound(names[i])); } catch (e) {}
        }
    }
    /**
     * free = phát mọi lần như PlaySFX gốc, không chặn GAP (chạm trứng liên tục: mỗi chạm một tiếng).
     * boost = nhân thêm mức (tiếng click chồng, xem clicks).
     */
    function play(name, free, boost) {
        if (!name || !on() || !native()) return;
        var now = Date.now() / 1000;
        if (!free && _last[name] && now - _last[name] < GAP) return;
        _last[name] = now;
        try { effect(name, false, boost); } catch (e) {}
    }
    /** SoundManager.PlaySFX(tên, loop true): phát lặp tới khi stopEffects (StopSFX) dừng mọi tiếng. */
    function loop(name) {
        if (!name || !on() || !native()) return;
        try { effect(name, true); } catch (e) {}
    }
    /** SoundManager.StopSFX: dừng mọi tiếng hiệu ứng đang kêu (cả tiếng lặp). */
    function stopEffects() {
        if (!native()) return;
        try { cc.audioEngine.stopAllEffects(); } catch (e) {}
    }
    function main() {
        for (var i = _tr.length - 1; i >= 0; i--) if (!(_tr[i].f && _tr[i].f.stop)) return _tr[i];
        return null;
    }
    function setVol(tr, v) {
        tr.v = v;
        // bộ lặp đang hoà hai bản (st 3): _mTrack chia mức tr.v cho hai bản ngay trong khung này
        if (AE && tr.st === 3) return;
        try { if (AE) AE.setVolume(tr.id, v); else cc.audioEngine.setMusicVolume(v); } catch (e) {}
    }
    function startTrack(name, v) {
        // lp: dòng LOOPS = tự lặp liền bằng hai bản (play2d không lặp); nxt / st / p / t / rt / ds / meas: trạng thái bộ lặp
        var tr = { name: name, id: -1, v: v, f: null, lp: AE && LOOPS[name] || null, nxt: -1, st: 0, p: 0, t: 0, rt: 0,
                   ds: [], meas: false };
        try {
            if (AE) tr.id = AE.play2d(BMArt.sound(name), !tr.lp, v);
            else { cc.audioEngine.setMusicVolume(v); cc.audioEngine.playMusic(BMArt.sound(name), true); }
        } catch (e) {}
        _tr.push(tr);
        return tr;
    }
    /** Dừng hẳn bản tr: cả bản đang phát lẫn bản chờ nối của bộ lặp. */
    function stopTrack(tr) {
        var k = _tr.indexOf(tr);
        if (k >= 0) _tr.splice(k, 1);
        try { if (AE) { _mKill(tr.id); _mKill(tr.nxt); } else cc.audioEngine.stopMusic(); } catch (e) {}
        tr.nxt = -1; tr.st = 0;
    }
    function playing(tr) {
        if (!tr) return false;
        try { return AE ? tr.id >= 0 && AE.getState(tr.id) >= 0 : cc.audioEngine.isMusicPlaying(); } catch (e) { return false; }
    }
    function fade(tr, to, dur, stop) { tr.f = { from: tr.v, to: to, t: 0, dur: dur, stop: !!stop }; }

    /** Phát bản `which` ngay ở mức nhạc (bản đang kêu đúng nó thì để yên); tắt nhạc trong Setting thì chỉ nhớ tên. */
    function music(which) {
        if (!native()) return;
        var name = MUSIC[which] || which, m = main();
        if (!BMProfile.music()) { stopMusic(); _music = name; return; }
        if (_music === name && m && m.name === name && playing(m)) return;
        _music = name;
        stopMusic();
        startTrack(name, _vol);
    }
    /**
     * Nạp scene có soundConnection `which` (tên scene trong MUSIC, hoặc tên clip): cùng bản đang kêu thì phát tiếp; khác
     * thì crossfade dur giây (mặc định CROSS; bản cũ về 0 rồi dừng, bản mới phát từ đầu 0 -> mức nhạc). Chưa có bản
     * nào (mở game) thì chỉ hiện dần.
     */
    function crossTo(which, dur) {
        if (dur === undefined) dur = CROSS;
        if (!native()) return;
        var name = MUSIC[which] || which, m = main();
        _music = name;
        if (!BMProfile.music()) { stopMusic(); return; }
        if (m && m.name === name && playing(m)) return;
        if (!AE) { music(which); return; }
        for (var i = 0; i < _tr.length; i++) fade(_tr[i], 0, dur, true);
        fade(startTrack(name, 0), _vol, dur, false);
    }
    function stopMusic() {
        if (!native()) return;
        while (_tr.length) stopTrack(_tr[_tr.length - 1]);
        if (AE) { try { cc.audioEngine.stopMusic(); } catch (e) {} }
    }
    /**
     * SoundManager.SetVolumeMusic gốc: sảnh 0,5 (StartSceneManager.Start, OpenningPoppupManager lần mở đầu). Mã Battle
     * Match 3 không có chỗ hạ nhạc nào khác đang chạy (GameoverRevivePopupManager / BreedPopupManager còn sót từ bộ mã
     * chung nhưng không có prefab UI). Bản chính đang hiện dần thì đổi đích của lượt hiện.
     */
    function musicVolume(v) {
        _vol = v;
        if (!native()) return;
        var m = main();
        if (!m) return;
        if (m.f) m.f.to = v;
        else setVol(m, v);
    }
    /** SoundManager.StopMusic gốc (CrossoutAll, crossDuration 1 s): mọi bản giảm thẳng về 0 trong dur giây rồi dừng. */
    function fadeOutMusic(dur) {
        if (dur === undefined) dur = CROSS;
        for (var i = 0; i < _tr.length; i++) fade(_tr[i], 0, dur, true);
    }
    /**
     * SoundManager.Play(clip, loop) gốc (Crossin 1 s): nhạc `which` phát lại TỪ ĐẦU, âm lượng 0 -> v (maxMusicVolume
     * sảnh 0,5) thẳng trong dur giây (mặc định CROSS). Gốc gọi ở popup kết trận với endgameMusic (xem MUSIC).
     */
    function fadeInMusic(which, v, dur) {
        if (dur === undefined) dur = CROSS;
        if (!native()) return;
        stopMusic();
        _vol = v;
        _music = MUSIC[which] || which;
        if (!BMProfile.music()) return;
        fade(startTrack(_music, 0), v, dur, false);
    }
    /** Chạy dần các lượt nhạc tắt/hiện + bộ lặp liền (scene game Battle Match gọi mỗi khung). */
    function tick(dt) {
        for (var i = _tr.length - 1; i >= 0; i--) {
            var tr = _tr[i], f = tr.f;
            if (!f) continue;
            f.t += dt;
            var k = Math.min(1, f.t / f.dur);
            setVol(tr, f.from + (f.to - f.from) * k);
            if (k < 1) continue;
            tr.f = null;
            if (f.stop) stopTrack(tr);
        }
        // sau lượt tắt / hiện dần: bộ lặp dùng mức tr.v của chính khung này
        if (AE && _tr.length) _mTick();
        else _ml.last = 0;
    }

    return {
        MUSIC: MUSIC,
        CROSS: CROSS,
        COMMON: COMMON,
        ITEM: ITEM,
        BASE_VOL: BASE_VOL,
        PITCH_VAR: PITCH_VAR,
        MONO_SRC: MONO_SRC,
        preload: preload,
        preloadList: preloadList,
        play: play,
        loop: loop,
        stopEffects: stopEffects,
        music: music,
        crossTo: crossTo,
        stopMusic: stopMusic,
        musicVolume: musicVolume,
        /** Mức nhạc hiện tại (SoundManager.maxMusicVolume): Play(clip) gốc hiện dần tới mức này. */
        volume: function () { return _vol; },
        fadeOutMusic: fadeOutMusic,
        fadeInMusic: fadeInMusic,
        tick: tick,
        /** Bật lại nhạc đang chọn sau khi người chơi mở music trong Setting. */
        refreshMusic: function () { var m = _music; _music = null; if (m) music(m); },
        /** Tắt hết khi rời game (về danh sách game). */
        stopAll: function () {
            stopMusic();
            _vol = 1;
            _music = null;
            if (native()) {
                // game khác trong app dùng cc.audioEngine với âm lượng nhạc mặc định
                try { cc.audioEngine.setMusicVolume(1); cc.audioEngine.stopAllEffects(); } catch (e) {}
            }
        },
        /** ItemSkill k (0 Meteor, 1 Storm, 2 Freezer — chỉ số itemSkillDatas) phát tiếng của nó. */
        item: function (k) { play(ITEM[k]); },
        /**
         * Chỗ gốc phát sfx_click lúc bấm: LowerBarButtonInfos.OnClicked (nút thanh tab) và GameModeSelectorManager
         * (OnLeftBtnClicked / OnRightBtnClicked / ChangeMode); SettingPopupManager là bảng cheat, không xuất.
         */
        click: function () { play('sfx_click', true); },
        /**
         * tk2dUITweenItem.OnDisable: k nút tắt cùng lúc = k tiếng sfx_click chồng nhau, mỗi tiếng cao độ riêng. SoundPool
         * chỉ 5 luồng nên phát tối đa 4 tiếng, mỗi tiếng to thêm sqrt(k / 4) cho đủ năng lượng k tiếng lệch cao độ (kẹp
         * mức 1: từ 8 tiếng trở lên thì thiếu). Monster Catch đo 08/10 (năng lượng dải 4-12 kHz, đơn vị 1 click đơn):
         * QUIT gốc 8,9 / clone 9,4 (k = 9); START gỡ cả sảnh (k ~50) gốc 23-26 (Unity 32 voice); sfx_click.wav của
         * Battle Match 3 trùng mẫu nên cụm dùng lại y hệt. k >= 10: một tiếng sfx_click_x31 (31
         * tiếng trộn sẵn, cắt đỉnh như FMOD), mức sqrt(min(k, 31) / 31) — năng lượng tỉ lệ số tiếng như nhánh 4 luồng.
         */
        clicks: function (k) {
            if (k >= BURST_FROM) { play(BURST, true, Math.sqrt(Math.min(k, BURST_N) / BURST_N)); return; }
            var n = Math.min(k, MAX_CLICKS);
            for (var i = 0; i < n; i++) play('sfx_click', true, Math.sqrt(k / n));
        }
    };
})();
