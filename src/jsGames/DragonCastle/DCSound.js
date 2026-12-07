// FILE: src/jsGames/DragonCastle/DCSound.js
/**
 * DCSound — am thanh Bomb Knight: Dragon Castle. Ten tieng / nhac giu dung bang cua Bomb Knight 3D (src/audio:
 * tracks.ts / sfx.ts; tools/dc/render-audio.js tung render ban tong hop) -> res/DragonCastle/sound/ m_<MusicId>.ogg,
 * s_<SfxId>[_n].ogg. Nay TOAN BO la ban ZPS (tools/dc/audio.py): no bom + nhac theo Round + boss / tieu de (29/10),
 * tieng hieu ung + nhac ngan + ban do / ao lua (06/11). Moi Round mot bai rieng (ROUND_MUSIC).
 * Bang su kien -> tieng va su kien -> nhac giu dung audio/events.ts + index.ts:
 *  - no bom gop theo tick, toi da 3 tieng / tick, xoay vong 4 bien the (explosion_1..4);
 *  - quai chet: bien the theo thu tu trong cung mot chuoi no (enemy-die_1..8, cao dan len), chuoi qua 5 s thi tinh lai;
 *  - StageCleared -> stage-clear, PlayerDied -> player-out, FireSuitStart -> fire-suit, FireSuitEnd -> tra nhac truoc do;
 *  - no bom / boss chet / lua boss ha nho nhac mot chut (duck cua mixer.ts), tick() tra lai am luong.
 * Nhac man hinh (title, round-map, stage-start, nhac man, game-over, intro, ending) do lop UI goi music(). Nhu ban 3D,
 * tam dung khong tat nhac. Ban render da gom muc nhac mac dinh 0.8 cua ban 3D nen o day de am luong 1.
 * Nhac vong (LOOPS) tu lap lien bang hai ban jsb.AudioEngine (muc NHAC VONG LAP LIEN, 10/11).
 */
var DCSound = (function () {
    var DIR = 'res/DragonCastle/sound/';
    // cau nhac phat mot lan. game-over / intro / ending: tu 06/11 la cau nhac ngan ZPS mo dan cuoi (ban 3D la vong lap tong
    // hop) ma van playMusic lap -> cau nhac, khoang ho, cau nhac lai; 10/11 cho phat mot lan nhu cac cau nhac ngan khac
    var ONCE = { 'stage-start': 1, 'stage-clear': 1, 'player-out': 1, 'battle-win': 1, draw: 1, champion: 1,
                 'game-over': 1, intro: 1, ending: 1 };
    // nhac vong lap lien: [so mau cua vong o 44,1 kHz, M_WARM giay] - tools/dc/audio.py in ra (file = vong + 1,5 s chep
    // dau vong)
    var LOOPS = {
        r1: [1209600, 0.52], r2: [1282909, 0.55], r3: [992250, 0.59], r4: [1058400, 0.60], r5: [1245177, 0.32],
        r6: [1176000, 0.29], r7: [1128960, 0.28], r8: [1227131, 0.57], boss: [1085539, 0.46], 'final-boss': [1058400, 0.25],
        'fire-suit': [1008000, 0.42], 'round-map': [1134000, 0.15], title: [3527750, 0.39]
    };
    var VARIANTS = { explosion: 4, 'enemy-die': 8, bonus: 2, 'boss-shield': 3, skull: 2 };
    var EVENT_SFX = {
        BombPlaced: 'bomb-place', SoftBlockDestroyed: 'soft-break', ItemRevealed: 'item-reveal',
        ItemCollected: 'item-pickup', ItemDestroyed: 'item-destroyed', ExitRevealed: 'exit-reveal', ExitOpened: 'exit-open',
        PenaltySpawn: 'penalty-spawn', PontanWave: 'pontan-wave', EnemyKilled: 'enemy-die', PlayerDied: 'player-die',
        BossHit: 'boss-hit', BossPhase: 'boss-phase', BossKilled: 'boss-die', BossTeleport: 'boss-teleport',
        BossShield: 'boss-shield', BossFlame: 'boss-flame', TimeUp: 'time-up', BonusSpawned: 'bonus', BonusAwarded: 'bonus',
        HiddenItemBlinkStart: 'item-blink', SkullPicked: 'skull', SkullSpread: 'skull'
    };
    var ROUND_MUSIC = { 1: 'r1', 2: 'r2', 3: 'r3', 4: 'r4', 5: 'r5', 6: 'r6', 7: 'r7', 8: 'r8' };
    // [muc nhac khi ha, so giay giu] (manifest.json: duck)
    var DUCK = { explosion: [0.55, 0.5], 'boss-die': [0.45, 1.2], 'boss-flame': [0.7, 0.5] };
    var MUSIC_VOL = 1, CHAIN_AGE = 300;
    var _inited = false, _cur = '', _paused = false, _preSuit = null, _rot = 0, _chains = {}, _last = {}, _duckTo = 0, _duckV = 1;

    function prof() { return typeof DCSave !== 'undefined' ? DCSave.get() : { sfx: true, music: true }; }

    function file(id, n) { return DIR + 's_' + id + (n ? '_' + n : '') + '.ogg'; }

    function init() {
        if (_inited) return;
        _inited = true;
        try {
            for (var k in EVENT_SFX) {
                var id = EVENT_SFX[k], v = VARIANTS[id];
                if (_last['pre_' + id]) continue;
                _last['pre_' + id] = 1;
                if (v) { for (var i = 1; i <= v; i++) cc.audioEngine.preloadEffect(file(id, i)); }
                else cc.audioEngine.preloadEffect(file(id));
            }
            cc.audioEngine.preloadEffect(file('menu-confirm'));
            cc.audioEngine.preloadEffect(file('pause'));
        } catch (e) { cc.log('DCSound.init: ' + e); }
    }

    /** Phat tieng `id` (bien the n neu co). Cung mot tieng dồn trong 40 ms chi phat mot lan. */
    function sfx(id, n) {
        if (!prof().sfx) return;
        var key = id + (n || ''), now = Date.now();
        if (_last[key] && now - _last[key] < 40) return;
        _last[key] = now;
        var v = VARIANTS[id];
        if (v && !n) n = 1;
        if (n && v) n = Math.max(1, Math.min(v, n));
        try { cc.audioEngine.playEffect(file(id, v ? n : 0), false); } catch (e) { /* thieu tieng thi thoi */ }
        if (DUCK[id]) duck(DUCK[id][0], DUCK[id][1]);
    }

    function duck(level, sec) {
        var until = Date.now() + sec * 1000;
        if (level < _duckV || until > _duckTo) {
            _duckTo = Math.max(_duckTo, until);
            if (level < _duckV) {
                _duckV = level;
                try { cc.audioEngine.setMusicVolume(MUSIC_VOL * level); } catch (e) { /* bo qua */ }
            }
        }
    }

    /** Moi khung (man choi): het han duck thi tra am luong nhac. */
    function tick() {
        if (_duckV < 1 && Date.now() >= _duckTo) {
            _duckV = 1;
            try { cc.audioEngine.setMusicVolume(MUSIC_VOL); } catch (e) { /* bo qua */ }
        }
    }

    // ── NHAC VONG LAP LIEN ───────────────────────────────────
    /**
     * Chep bo lap PFSound / MinesweeperSoundEngine (goc RoyalMatchSound, luat anh 02/11 "loop muot ma, khong khung o doan
     * loop"). Khong dung playMusic(.., true) cho nhac vong: tren Android do la MediaPlayer.setLooping, het file moi tua ve
     * 0 va giai ma lai, cho noi ho. File trong LOOPS = vong + 1,5 s chep dau vong. Tu lap bang HAI ban cung file:
     *  1. ban dang phat `cur` con M_PREP giay toi moc vong: mo ban `nxt` am luong 0, chay toi M_WARM roi dung, nho vi tri p;
     *  2. cur toi vong + p - lat: resume nxt (hai ban cung mot cho trong nhac), trong M_XF giay ha cur nang nxt, doi vai;
     *  3. lat = do tre resume, hoc dan + luu theo may (chung khoa voi game casual: cung duong am thanh).
     * DUNG canh lai bang pause / resume lan hai (tre them 40-60 ms moi lan). Khong co jsb.AudioEngine: playMusic nhu cu.
     * Am luong = MUSIC_VOL * _duckV (no bom / boss ha nhac): _mTick dat lai moi khi doi. Game khong goi cc.director.pause
     * (tam dung tran van de nhac chay) nen setInterval khong dung; pauseMusic() dung / chay lai ca hai ban qua _loopHold.
     */
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_SR = 44100, M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
    var _m = { path: '', loop: 0, warm: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0, ds: [], meas: false,
               last: 0, dt: 1 / 60, iv: null, held: false, av: -1 };
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) { /* bo qua */ }

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) { /* bo qua */ } } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) { /* bo qua */ } } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        if (_m.held || _m.cur < 0) return;
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        var v = MUSIC_VOL * _duckV;
        if (!_mAlive(_m.cur)) {                     // cur het vai truoc khi kip noi (khung khung rat dai)
            cc.log('DCSound nhac vong: ban dang phat tat, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) { /* bo qua */ }
                _m.cur = _m.nxt;
                _mSetVol(_m.cur, v);                // ban cho mo o am luong 0 (st 2) / dang nang do (st 3)
                _m.av = v;
            } else {
                _mKill(_m.nxt);
                _m.cur = AE.play2d(_m.path, false, v);
                _m.av = v;
            }
            _m.nxt = -1; _m.st = 0;
            return;
        }
        // duck / tra duck: dat am luong ban dang phat (luc hoa thi nhanh st 3 tu dat)
        if (_m.st < 3 && v !== _m.av) { _mSetVol(_m.cur, v); _m.av = v; }
        var tc = AE.getCurrentTime(_m.cur);
        if (_m.st === 0) {
            if (tc >= _m.loop - M_PREP) {
                // het kenh AudioEngine thi play2d tra -1: thu lai khung sau
                var id = AE.play2d(_m.path, false, 0);
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            // dung ban sau khi no DA CHAY toi M_WARM (may mo ban moi luc nhanh luc cham); ket qua thi dung luon cho kip moc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) { /* bo qua */ }
            if (tn >= _m.warm || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            // app ra nen roi vao lai: AudioEngine::resumeAll() mo luon ca ban dang cho -> dung lai no
            try { if (AE.getState(_m.nxt) === 1) AE.pause(_m.nxt); } catch (e) { /* bo qua */ }
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { /* bo qua */ }
            if (tc + _m.dt * 0.5 >= _m.loop + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) { /* bo qua */ }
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
                // lat am = resume muon hon; moi vong hoc toi da 30 ms (lech lon thuong la su co mot lan)
                _m.lat = Math.max(-0.25, Math.min(0.25, _m.lat + 0.4 * Math.max(-0.03, Math.min(0.03, d))));
                _m.meas = true;
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) { /* bo qua */ }
                cc.log('DCSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
                       ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
            }
            if (f >= 1 && _m.meas) {
                _mKill(_m.cur);
                _m.cur = _m.nxt; _m.nxt = -1; _m.st = 0; _m.av = v;
            }
        }
    }

    function _loopStop() {
        if (_m.iv !== null) { clearInterval(_m.iv); _m.iv = null; }
        if (AE) { _mKill(_m.cur); _mKill(_m.nxt); }
        _m.cur = _m.nxt = -1; _m.st = 0; _m.last = 0; _m.held = false; _m.av = -1;
    }

    function _loopStart(path, lp) {
        _m.path = path; _m.loop = lp[0] / M_SR; _m.warm = lp[1];
        _m.av = MUSIC_VOL * _duckV;
        _m.cur = AE.play2d(path, false, _m.av);
        _m.st = 0; _m.last = 0; _m.held = false;
        if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
    }

    /** Dung / chay lai ca hai ban theo pauseMusic (st 2: nxt dang dung san, de nguyen). */
    function _loopHold(on) {
        if (!AE || _m.cur < 0 || _m.held === !!on) return;
        _m.held = !!on;
        var ids = [_m.cur];
        if (_m.st === 1 || _m.st === 3) ids.push(_m.nxt);
        for (var i = 0; i < ids.length; i++) {
            if (ids[i] < 0) continue;
            try { if (on) AE.pause(ids[i]); else AE.resume(ids[i]); } catch (e) { /* bo qua */ }
        }
        _m.last = 0;
    }

    function music(id, force) {
        if (!force && id === _cur) return;
        _cur = id || '';
        _loopStop();
        try {
            if (!id || !prof().music) { cc.audioEngine.stopMusic(false); return; }
            var path = DIR + 'm_' + id + '.ogg';
            if (AE && LOOPS[id]) {
                cc.audioEngine.stopMusic(false);       // cau nhac ngan (playMusic) dang keu thi tat
                _loopStart(path, LOOPS[id]);
                if (_paused) _loopHold(true);
                return;
            }
            cc.audioEngine.setMusicVolume(MUSIC_VOL * _duckV);
            cc.audioEngine.playMusic(path, !ONCE[id]);
            if (_paused) cc.audioEngine.pauseMusic();
        } catch (e) { cc.log('DCSound.music: ' + e); }
    }

    /** Nhac cua man (app/flow.ts stageMusic): boss / boss cuoi / nhac theo Round. */
    function stageId(world) {
        var st = world.stage;
        if (st.boss) return st.id === '8-8' ? 'final-boss' : 'boss';
        return ROUND_MUSIC[st.round || +String(st.id).split('-')[0]] || 'r1';
    }

    function stageMusic(world) {
        _preSuit = null;
        music(stageId(world), true);
    }

    function killIndex(chainId, tick) {
        var c = _chains[chainId];
        var n = !c || tick - c.tick > CHAIN_AGE ? 1 : c.n + 1;
        _chains[chainId] = { n: n, tick: tick };
        for (var k in _chains) if (tick - _chains[k].tick > CHAIN_AGE) delete _chains[k];
        return n;
    }

    /** Tieng + nhac theo su kien cua mot tick sim. */
    function onEvents(world, events) {
        var ex = 0, i, e;
        for (i = 0; i < events.length; i++) if (events[i].type === 'BombExploded') ex++;
        for (i = 0; i < Math.min(ex, 3); i++) {
            _rot = _rot % 4 + 1;
            _last['explosion' + _rot] = 0;
            sfx('explosion', _rot);
        }
        for (i = 0; i < events.length; i++) {
            e = events[i];
            var id = EVENT_SFX[e.type];
            if (id) {
                if (e.type === 'EnemyKilled') sfx(id, killIndex(e.chainId, world.tick));
                else if (e.type === 'BonusAwarded') sfx(id, 2);
                else if (e.type === 'BossShield') sfx(id, e.on ? 1 : 2);
                else if (e.type === 'SkullSpread') sfx(id, 2);
                else sfx(id);
            }
            switch (e.type) {
            case 'StageCleared': _preSuit = null; music('stage-clear', true); break;
            case 'PlayerDied': if (world.mode === 'story') { _preSuit = null; music('player-out', true); } break;
            case 'FireSuitStart': _preSuit = _cur; music('fire-suit', true); break;
            case 'FireSuitEnd': if (_preSuit !== null) music(_preSuit, true); _preSuit = null; break;
            default: break;
            }
        }
    }

    function pauseMusic(on) {
        _paused = !!on;
        _loopHold(_paused);
        try { if (on) cc.audioEngine.pauseMusic(); else cc.audioEngine.resumeMusic(); } catch (e) { /* bo qua */ }
    }

    /** Sau khi doi bat / tat tieng: tat nhac ngay, hoac phat lai bai dang chon. */
    function applySettings() {
        var c = _cur;
        if (!prof().music) {
            _loopStop();
            try { cc.audioEngine.stopMusic(false); } catch (e) { /* bo qua */ }
        } else if (c) music(c, true);
        if (!prof().sfx) { try { cc.audioEngine.stopAllEffects(); } catch (e2) { /* bo qua */ } }
    }

    function stopAll() {
        _loopStop();
        try {
            cc.audioEngine.stopMusic(true);
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { cc.log('DCSound.stopAll: ' + e); }
        _cur = ''; _paused = false; _preSuit = null; _chains = {}; _duckV = 1; _duckTo = 0;
    }

    return { init: init, sfx: sfx, music: music, stageMusic: stageMusic, onEvents: onEvents, pauseMusic: pauseMusic,
             applySettings: applySettings, stopAll: stopAll, tick: tick };
})();
