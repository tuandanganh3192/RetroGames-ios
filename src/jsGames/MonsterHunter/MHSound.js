// FILE: src/jsGames/MonsterHunter/MHSound.js
/**
 * MHSound — nhạc nền + tiếng hiệu ứng của Monster Catch (AudioClip gốc, OGG trong res/MonsterHunter/sound).
 *
 * Tên tiếng đúng tên clip gốc; tiếng skill/item/popup lấy theo chuỗi SoundManager.PlaySFX trong mã gốc
 * (SkillXX phát qua sự kiện 'sfx' của MHSkills đúng mốc giờ; ItemSkillX / *PopupManager). Tiếng bắt/vào bóng/nét đúng
 * nằm trên prefab hiệu ứng gốc (AudioSource), ở đây phát theo sự kiện trận.
 * Bật tắt theo MHProfile.sound() / music() (Setting tab).
 */
var MHSound = (function () {
    var MUSIC = { lobby: 'StartSceneMusicOfficial', battle: 'playSceneMusic', mining: 'breakerBgMusic' };
    // ít nhất bấy nhiêu giây giữa hai lần phát cùng một tiếng (nét liên tục, nhiều quái cùng vào bóng)
    var GAP = 0.06;
    var _last = {}, _music = null, _preloaded = false, _vol = 1;
    /**
     * Nhạc nền đi jsb.AudioEngine (OpenSL, nhiều bản cùng lúc) để đổi bản như SoundManager gốc: soundConnections theo
     * scene (LoadingScene / StartScene / TutorialScene = StartSceneMusicOfficial, PlayScene = playSceneMusic), nạp scene
     * có bản khác thì crossfade crossDuration 1 s — bản cũ giảm thẳng về 0, bản mới phát lại TỪ ĐẦU 0 -> mức nhạc; cùng
     * bản thì phát tiếp (đo 08/10 trên máy gốc: QUIT, nhạc trận 0,15 -> 0 trong ~1 s, nhạc sảnh vào từ 0:00 đúng lúc
     * hủy PlayScene). Mức là biên độ tuyến tính (OpenSL 2000 log10 v mB) như MediaPlayer trước đây.
     * _tr: các bản đang kêu {name, id, v, f: {from, to, t, dur, stop}}; bản cuối chưa bị tắt dần là bản chính.
     * Không có jsb.AudioEngine (test, web) thì một bản qua cc.audioEngine, đổi bản tức thì.
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var _tr = [];
    /**
     * MỌI clip hiệu ứng (res/MonsterHunter/sound trừ 3 bản nhạc; test nhóm prewarm soát khớp thư mục). SoundManager gốc
     * nằm ở LoadingScene (sống suốt phiên) giữ storedSFXs = cả 56 clip + sfxPrePoolAmounts: Unity nạp hết lúc mở game,
     * không clip nào phải giải mã lúc phát lần đầu. Cocos2dxSound.playEffect với clip CHƯA nạp thì luồng GL đứng chờ
     * SoundPool giải mã (tới LOAD_TIME_OUT 500 ms): item thiên thạch lần đầu trong phiên khựng vì sfx_item_meteor rồi
     * SFX_FireHit_01 (quái cháy), skill lần đầu khựng theo tiếng của nó. preloadEffect thì không chờ (SoundPool.load giải
     * mã trên luồng riêng, theo thứ tự nạp: COMMON của sảnh trước). PCM 22050 Hz mono của cả bộ 3,9 MB, gỡ khi rời game
     * (stopAll).
     */
    var COMMON = ['sfx_click', 'sfx_click_positive', 'sfx_rightGes', 'sfx_getin_ball', 'sfx_catch', 'sfx_drop_gem',
                  'sfx_skill_ready', 'skill_melee1', 'sfx_openPkb', 'SFX_Hit_09', 'sfx_click_x31'];
    var SFX = COMMON.concat(['sfx_item_meteor', 'sfx_item_storm', 'sfx_item_freezer', 'SFX_FireHit_01',
                             'SFX_Buff_01', 'SFX_Buff_02', 'SFX_Buff_03', 'SFX_DarkHit_01', 'SFX_Dead_02', 'SFX_EarthMagic_02',
                             'SFX_PunchAttack_01', 'SFX_Rain_01', 'SFX_Song_02', 'SFX_Spawn_01', 'SFX_WaterMagic_01',
                             'SFX_WaterMagic_03', 'SFX_WindMagic_02', 'SFX_WindMagic_03', 'skill_SpiderAttack', 'skill_beam',
                             'skill_boom', 'skill_bubble', 'skill_bubble_hit', 'skill_concentrate', 'skill_electric',
                             'skill_flamethrow', 'skill_hit_burned', 'skill_lightning', 'skill_projectile', 'skill_tie',
                             'sfx_startAttack', 'sfx_victory', 'sfx_win2', 'sfx_lose', 'sfx_tie0', 'sfx_buy_confirm',
                             'sfx_buy_gem', 'sfx_not_enough_gem', 'sfx_click_egg', 'sfx_egg_breed', 'sfx_evolve',
                             'sfx_levelup', 'sfx_unlock_area']);
    var ITEM = ['sfx_item_meteor', 'sfx_item_storm', 'sfx_item_freezer'];
    /**
     * SoundManager (Sound Manager Pro) trong LoadingScene gốc: sfxBaseVolumes / sfxPitchVariations theo clip.
     * PlaySFXBase: volume = volumeSFX (1) x baseVolume; pitch = SoundManagerTools.Vary(1, biến thiên) =
     * Random.Range(1 - v, 1 + v) — mỗi lần phát một cao độ (đo 08/10 trên máy gốc: tiếng nút tab 1,01 / 1,03 / 1,04).
     */
    var BASE_VOL = { sfx_catch: 0.5, sfx_rightGes: 0.15 };
    // sfx_click_x31 đã trộn sẵn 31 cao độ (tools/mh_sound.py): phát nguyên
    var PITCH_VAR = { SFX_Spawn_01: 0.1, sfx_click_x31: 0 };
    /**
     * Mức ra loa: Unity phát qua FMOD, clip MONO đặt giữa bị chia theo luật pan công suất không đổi (mỗi kênh x0,7071,
     * -3 dB), clip STEREO giữ nguyên mức. Đo 08/10 trên BlueStacks (thu loopback, so với WAV gốc, cùng âm lượng máy):
     * gốc mono 0,206 (sfx_click, sfx_click_egg, skill_melee1, sfx_skill_ready), stereo 0,282 (sfx_item_freezer),
     * nhạc nền mức 0,5 ra 0,145 — tức 1 đơn vị ~0,29, mono ~0,7071 đơn vị.
     * OGG hiệu ứng của clone đều là mono (tools/mh_sound.py trộn hai kênh), nên mức nhân theo số kênh của clip GỐC.
     * Danh sách dưới đây là các AudioClip gốc 1 kênh; mh_sound.py báo lệch nếu bộ tiếng đổi.
     */
    var MONO_SRC = { sfx_buy_confirm: 1, sfx_click: 1, sfx_click_egg: 1, sfx_click_positive: 1, sfx_drop_gem: 1,
                     sfx_egg_breed: 1, sfx_not_enough_gem: 1, sfx_skill_ready: 1, sfx_tie0: 1, sfx_unlock_area: 1,
                     sfx_victory: 1, skill_beam: 1, skill_bubble_hit: 1, skill_concentrate: 1, skill_electric: 1,
                     skill_hit_burned: 1, skill_melee1: 1, skill_tie: 1 };
    /**
     * Cocos2dxSound (SoundPool) để âm lượng hiệu ứng mặc định 0,5 rồi nhân gain của playEffect, nên gain = mức / 0,5
     * (trước 08/10 gain 1 = 0,5: click mono nhỏ hơn gốc 1,27-1,33 lần, tiếng stereo ~1,8 lần).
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
        return cc.audioEngine.playEffect(MHArt.sound(name), looping, pitch, 0, Math.min(vol, 1) / POOL_VOL);
    }

    function native() { return typeof cc !== 'undefined' && cc.audioEngine; }
    function on() { return MHProfile.sound(); }

    /** Mở game (MonsterHunterGameScene.onEnter, trước màn LoadingScene >= 1 s): nạp sẵn cả bộ SFX như SoundManager gốc. */
    function preload() {
        if (_preloaded || !native()) return;
        _preloaded = true;
        for (var i = 0; i < SFX.length; i++) {
            try { cc.audioEngine.preloadEffect(MHArt.sound(SFX[i])); } catch (e) {}
        }
    }
    /** Rời game: trả bộ nhớ SoundPool cho game khác (vào lại thì preload nạp lại). */
    function unload() {
        if (!_preloaded || !native()) return;
        _preloaded = false;
        if (typeof cc.audioEngine.unloadEffect !== 'function') return;
        for (var i = 0; i < SFX.length; i++) {
            try { cc.audioEngine.unloadEffect(MHArt.sound(SFX[i])); } catch (e) {}
        }
    }
    /**
     * Nạp sẵn tiếng của một màn (Unity nạp AudioClip cùng scene): SoundPool phát tiếng chưa nạp thì chờ giải mã ngay trên
     * luồng GL — đo 09/10: đạn đầu tiên của trận Mining khựng 0,25 s.
     */
    function preloadList(names) {
        if (!native()) return;
        for (var i = 0; i < names.length; i++) {
            try { cc.audioEngine.preloadEffect(MHArt.sound(names[i])); } catch (e) {}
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
        try { if (AE) AE.setVolume(tr.id, v); else cc.audioEngine.setMusicVolume(v); } catch (e) {}
    }
    function startTrack(name, v) {
        var tr = { name: name, id: -1, v: v, f: null };
        try {
            if (AE) tr.id = AE.play2d(MHArt.sound(name), true, v);
            else { cc.audioEngine.setMusicVolume(v); cc.audioEngine.playMusic(MHArt.sound(name), true); }
        } catch (e) {}
        _tr.push(tr);
        return tr;
    }
    function stopTrack(tr) {
        var k = _tr.indexOf(tr);
        if (k >= 0) _tr.splice(k, 1);
        try { if (AE) { if (tr.id >= 0) AE.stop(tr.id); } else cc.audioEngine.stopMusic(); } catch (e) {}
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
        if (!MHProfile.music()) { stopMusic(); _music = name; return; }
        if (_music === name && m && m.name === name && playing(m)) return;
        _music = name;
        stopMusic();
        startTrack(name, _vol);
    }
    /**
     * Nạp scene có soundConnection `which`: cùng bản đang kêu thì phát tiếp; khác thì crossfade dur giây (bản cũ về 0
     * rồi dừng, bản mới phát từ đầu 0 -> mức nhạc). Chưa có bản nào (mở game) thì chỉ hiện dần.
     */
    function crossTo(which, dur) {
        if (!native()) return;
        var name = MUSIC[which] || which, m = main();
        _music = name;
        if (!MHProfile.music()) { stopMusic(); return; }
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
     * SoundManager.SetVolumeMusic gốc: sảnh 0,5 (StartSceneManager, OpenningPoppupManager lần mở đầu), popup hồi sinh 0,1,
     * EvolvePopup 0,1 -> 0,5. Bản chính đang hiện dần thì đổi đích của lượt hiện.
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
        for (var i = 0; i < _tr.length; i++) fade(_tr[i], 0, dur, true);
    }
    /**
     * SoundManager.Play(clip, loop) gốc (Crossin 1 s): nhạc `which` phát lại TỪ ĐẦU, âm lượng 0 -> v (maxMusicVolume
     * sảnh 0,5) thẳng trong dur giây.
     */
    function fadeInMusic(which, v, dur) {
        if (!native()) return;
        stopMusic();
        _vol = v;
        _music = MUSIC[which] || which;
        if (!MHProfile.music()) return;
        fade(startTrack(_music, 0), v, dur, false);
    }
    /** Chạy dần các lượt nhạc tắt/hiện (MonsterHunterGameScene gọi mỗi khung). */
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
    }

    return {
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
        /** Tắt hết khi rời game (về danh sách game), gỡ bộ SFX đã nạp. */
        stopAll: function () {
            stopMusic();
            _vol = 1;
            _music = null;
            if (native()) {
                // game khác trong app dùng cc.audioEngine với âm lượng nhạc mặc định
                try { cc.audioEngine.setMusicVolume(1); cc.audioEngine.stopAllEffects(); } catch (e) {}
            }
            unload();
        },
        /** Bộ SFX nạp sẵn (test). */
        SFX: SFX,
        item: function (k) { play(ITEM[k]); },
        /** LowerBarButtonInfos.OnClicked: nút thanh tab là chỗ duy nhất gốc phát sfx_click lúc bấm. */
        click: function () { play('sfx_click', true); },
        /**
         * tk2dUITweenItem.OnDisable: k nút tắt cùng lúc = k tiếng sfx_click chồng nhau, mỗi tiếng cao độ riêng. SoundPool
         * chỉ 5 luồng nên phát tối đa 4 tiếng, mỗi tiếng to thêm sqrt(k / 4) cho đủ năng lượng k tiếng lệch cao độ (kẹp
         * mức 1: từ 8 tiếng trở lên thì thiếu). Đo 08/10 (năng lượng dải 4-12 kHz, đơn vị 1 click đơn): QUIT gốc 8,9 /
         * clone 9,4 (k = 9); START gỡ cả sảnh (k ~50) gốc 23-26 (Unity 32 voice). k >= 10: một tiếng sfx_click_x31 (31
         * tiếng trộn sẵn, cắt đỉnh như FMOD), mức sqrt(min(k, 31) / 31) — năng lượng tỉ lệ số tiếng như nhánh 4 luồng.
         */
        clicks: function (k) {
            if (k >= BURST_FROM) { play(BURST, true, Math.sqrt(Math.min(k, BURST_N) / BURST_N)); return; }
            var n = Math.min(k, MAX_CLICKS);
            for (var i = 0; i < n; i++) play('sfx_click', true, Math.sqrt(k / n));
        }
    };
})();
