// FILE: src/jsGames/HopBox/HBSound.js
/**
 * Âm thanh Chick Carton (ZPS ElevenLabs 23/11, anh "Ok làm luôn", 164 / 180 credit; prompt: tools/hopbox_audio/prompts.md;
 * cắt + cân âm lượng: tools/hopbox_audio/hb_audio.py). Tiếng res/HopBox/sound/s_<tên>.ogg (mono 32 kHz Vorbis q0), nhạc
 * m_<bài>.ogg (vòng 80 s + 1,5 s nối). Thiếu file = im, không lỗi. Bật / tắt theo HBSave.get().set (music / sound / vibrate).
 *
 *   HBSound.play('hop');  HBSound.music(true, 'lobby' | 'game' | 'jmap' | 'journey' | 'hard');  HBSound.music(false);
 *   HBSound.musicHold(true / false)  (ai gọi cc.director.pause() thì gọi kèm);  HBSound.stopAll();  HBSound.files()
 *
 * Tên tiếng (game đang gọi + sẵn file cho chỗ CHƯA gọi — đánh dấu *):
 *   bàn chơi  drag (nhấc khay), bump* (khay chạm tường / bị chặn), hop (gà nhảy vào ngăn, 3 biến thể ngẫu nhiên), hop_last
 *             (con cuối của khay), coop (gà ra chuồng), layer (lột lớp trong), tray_full (khay đầy; CHUỖI: khay đầy liền nhau
 *             trong 3 s lên cao độ 0 / 2 / 4 / 5 / 7 nửa cung), praise* (chữ khen Good / Great / Amazing), color_done* (hết
 *             một màu), halfway* (= color_done), win, fail* (kẹt, popup Help me; = lose), fox* (cáo màn Hard / Super Hard
 *             _hardIntro; = hard), timer_tick* (Journey còn <= 10 s, mỗi giây), star (sao Journey; CHUỖI 3 bậc trong 1,2 s)
 *   booster   magnet, claw, shrink, bubble (bong bóng QC hiện), map_hole (khoá ô búa), hammer* (mở ô búa; = crate_break)
 *   phần tử   ice_crack, ice_break, key (chìa tới ổ), unlock (ổ bật / mở ô / mở nút), rope_snap, pinata_fly,
 *             pinata_burst, pinata_collect, crate_break*, stone_break*, whack (gậy đập pinata, Pinata Party; = file s_bump, không
 *             gộp chung nhịp chặn 0,25 s của bump - 2 cú đập cách 0,25 s)
 *   giao diện button, popup, coin, chest, gift, ach, rank, spin, streak
 * Nhạc (một bài chạy liền khi chỉ đổi âm lượng): sảnh 'lobby' = m_farm 0,38; ván 'game' = m_farm / m_fox (màn Hard,
 * Super Hard) / m_lantern (Journey) 0,5 — tự chọn theo HBBoard.cur (diff, J); 'jmap' = bản đồ Journey (m_lantern 0,38);
 * 'journey' / 'hard' ép bài. Rung: mặc định TẮT (như gốc trên Android), công tắc trong Cài đặt.
 */
var HBSound = (function () {
    var DIR = 'res/HopBox/sound/';
    var NAMES = ['button', 'popup', 'drag', 'bump', 'hop_last', 'coop', 'layer', 'praise', 'color_done', 'win', 'fail',
                 'fox', 'timer_tick', 'magnet', 'claw', 'shrink', 'bubble', 'map_hole', 'ice_crack', 'ice_break', 'key',
                 'unlock', 'rope_snap', 'pinata_fly', 'pinata_burst', 'pinata_collect', 'crate_break', 'stone_break',
                 'coin', 'chest', 'gift', 'ach', 'rank', 'spin', 'streak'];
    var VAR = { hop: 3 };                            // tên -> số biến thể s_<tên>0..n-1 (chọn ngẫu nhiên)
    var STEP = { tray_full: [5, 3.0], star: [3, 1.2] };   // tên -> [số bậc s_<tên>0..n-1, giây nối chuỗi]
    var ALIAS = { lose: 'fail', help: 'fail', hard: 'fox', halfway: 'color_done', hammer: 'crate_break', tick: 'timer_tick',
                  // phần tử 151-450 (HBElem4, đợt 4): dùng tiếng sẵn có gần nghĩa nhất
                  crate_hit: 'crate_break', rope_cut: 'rope_snap', barricade: 'crate_break', mystery_tick: 'timer_tick',
                  mystery_open: 'unlock' };
    // giây tối thiểu giữa hai lần cùng tiếng (gà đáp dồn cùng khung, xu bay về từng đồng, chạm dồn). hop 0,028 s: gà đáp so le
    // 0,035 s một con (HBAnim.FEEL.stagger) -> mỗi con một tiếng "pop" cao dần (chuỗi), chỉ gộp con đáp CÙNG khung
    var GAP = { hop: 0.028, hop_last: 0.06, coin: 0.1, button: 0.08, popup: 0.15, drag: 0.1, bump: 0.25, coop: 0.08,
                layer: 0.15, tray_full: 0.12, star: 0.1, praise: 0.8, color_done: 0.5, timer_tick: 0.5, key: 0.08,
                unlock: 0.2, ice_crack: 0.1, ice_break: 0.1, rope_snap: 0.1, pinata_collect: 0.1, pinata_fly: 0.1, map_hole: 0.3,
                whack: 0.08 };
    var SFX = {}, _last = {}, _step = {}, _ok = {}, _inited = false;
    (function () {
        var i, k;
        for (i = 0; i < NAMES.length; i++) SFX[NAMES[i]] = [DIR + 's_' + NAMES[i] + '.ogg'];
        for (k in VAR) if (VAR.hasOwnProperty(k)) {
            SFX[k] = [];
            for (i = 0; i < VAR[k]; i++) SFX[k].push(DIR + 's_' + k + i + '.ogg');
        }
        for (k in STEP) if (STEP.hasOwnProperty(k)) {
            SFX[k] = [];
            for (i = 0; i < STEP[k][0]; i++) SFX[k].push(DIR + 's_' + k + i + '.ogg');
        }
        SFX.whack = [DIR + 's_bump.ogg'];            // tên riêng (nhịp chặn riêng), cùng file bump
    })();

    function on(k) {
        try { return HBSave.get().set[k] !== false; } catch (e) { return true; }
    }

    function _has(path) {
        var v = _ok[path];
        if (v === undefined) {
            try { v = (typeof jsb !== 'undefined' && jsb.fileUtils) ? jsb.fileUtils.isFileExist(path) : false; } catch (e) { v = false; }
            _ok[path] = v;
        }
        return v;
    }

    function init() {
        if (_inited || typeof cc === 'undefined' || !cc.audioEngine) return;
        _inited = true;
        try {
            for (var k in SFX) if (SFX.hasOwnProperty(k)) {
                for (var i = 0; i < SFX[k].length; i++) if (_has(SFX[k][i])) cc.audioEngine.preloadEffect(SFX[k][i]);
            }
        } catch (e) { cc.log('HBSound.init: ' + e); }
    }

    /**
     * Phát tiếng `name` (biến thể ngẫu nhiên / bậc chuỗi nếu có); cùng tiếng trong GAP giây vừa rồi thì bỏ. pitch (tuỳ chọn,
     * 0,5-2): cao độ - SimpleAudioEngine Android (SoundPool rate; máy SDK 21 chạy AudioEngine thì bỏ qua cao độ, vẫn kêu).
     * HBAnim dùng cho chuỗi gà vào ổ: mỗi con cao hơn con trước (HBAnim.FEEL.semi).
     */
    function play(name, pitch) {
        name = ALIAS[name] || name;
        var f = SFX[name];
        if (!f || typeof cc === 'undefined' || !cc.audioEngine || !on('sound')) return;
        init();
        var now = Date.now(), g = (GAP[name] || 0.04) * 1000;
        if (_last[name] && now - _last[name] < g) return;
        var i = 0;
        if (STEP[name]) {
            var s = _step[name];
            i = (s !== undefined && now - _last[name] < STEP[name][1] * 1000) ? Math.min(f.length - 1, s + 1) : 0;
            _step[name] = i;
        } else if (f.length > 1) i = Math.floor(Math.random() * f.length);
        _last[name] = now;
        if (!_has(f[i])) return;
        try {
            if (pitch && pitch !== 1) cc.audioEngine.playEffect(f[i], false, Math.max(0.5, Math.min(2, pitch)), 0, 1);
            else cc.audioEngine.playEffect(f[i], false);
        } catch (e) { cc.log('HBSound: ' + e); }
    }

    // ── NHẠC NỀN LẶP LIỀN ───────────────────────────────────
    /**
     * Chép bộ lặp ASSound / BPSound (bản vá 10/11: _mSetVol sau resume, resumeAll -> getState) + musicHold (GalaxyWing):
     * playMusic(.., true) trên Android là MediaPlayer.setLooping, hết file mới tua về 0, chỗ nối hở. Tự lặp bằng HAI bản
     * cùng file (jsb.AudioEngine):
     *  1. bản đang phát `cur` còn M_PREP giây tới mốc vòng: mở bản `nxt` âm lượng 0, chạy tới VỊ TRÍ M_WARM trong nhạc
     *     rồi dừng (không đếm đồng hồ: máy mở bản mới lúc nhanh lúc chậm), nhớ vị trí p;
     *  2. cur tới vòng + p - lat: resume nxt (hai bản cùng một chỗ trong nhạc), trong M_XF giây hạ cur nâng nxt, đổi vai;
     *  3. lat = độ trễ resume, học dần + lưu theo máy (chung khoá với game casual: cùng đường âm thanh).
     * ĐỪNG canh lại bằng pause / resume lần hai (trễ thêm 40-60 ms mỗi lần). Không có jsb.AudioEngine: playMusic như cũ.
     * LOOPS[bài] = [độ dài vòng, M_WARM]: hb_audio.py in ra (M_WARM = quãng lặng nhất 0,3-1,1 s đầu vòng, đo chỗ nối bằng
     * tools/hopbox_audio/loop_seam.py check). M_WARM PHẢI < đuôi 1,5 s - hoà - lat: bản cũ phát tới vòng + M_WARM + hoà,
     * quá đuôi file thì hết bài trước mốc -> nhảy cóc (tools/hopbox_audio/sound-test.js có kiểm).
     * musicHold(true): cc.director.pause() dừng cả bộ đếm setInterval -> bộ lặp đứng mà nhạc vẫn chạy, quá mốc là hết bài;
     * ai dừng director thì gọi musicHold(true) rồi musicHold(false) khi chạy lại (dừng / mở cả hai bản đúng chỗ).
     */
    var LOOPS = { farm: [79.9966, 0.87], lantern: [80.0078, 0.44], fox: [79.9996, 1.02] };
    // chỗ phát -> [bài | null = tự chọn theo bàn đang chơi, âm lượng]
    var WHERE = { lobby: ['farm', 0.38], game: [null, 0.5], jmap: ['lantern', 0.38], journey: ['lantern', 0.5],
                  hard: ['fox', 0.5] };
    var AE = typeof jsb !== 'undefined' && jsb.AudioEngine ? jsb.AudioEngine : null;
    var M_PREP = 3.0, M_XF = 0.12, LAT_KEY = 'casual_music_lat2';
    var _where = 'lobby', _song = '', _want = false, _vol = 0.38;
    var _m = { path: '', loop: 0, warm: 0, cur: -1, nxt: -1, st: 0, p: 0, lat: -0.03, t: 0, rt: 0, ds: [], meas: false,
               last: 0, dt: 1 / 60, iv: null, held: false };
    try {
        var _ls = cc.sys.localStorage.getItem(LAT_KEY);
        if (_ls !== null && _ls !== '' && !isNaN(+_ls)) _m.lat = Math.max(-0.25, Math.min(0.25, +_ls));
    } catch (e) { /* bỏ qua */ }

    function _mSetVol(id, v) { if (id >= 0) { try { AE.setVolume(id, v); } catch (e) { /* bỏ qua */ } } }
    function _mKill(id) { if (id >= 0) { try { AE.stop(id); } catch (e) { /* bỏ qua */ } } }
    function _mAlive(id) { try { return id >= 0 && AE.getState(id) > 0; } catch (e) { return false; } }

    function _mTick() {
        if (_m.cur < 0 || _m.held) return;
        var now = Date.now();
        var dt = _m.last ? Math.min(0.1, (now - _m.last) / 1000) : 1 / 60;
        _m.last = now;
        _m.dt += (dt - _m.dt) * 0.2;
        var v = _vol;
        if (!_mAlive(_m.cur)) {                     // cur hết vai trước khi kịp nối (khựng khung rất dài)
            cc.log('HBSound nhac: ban dang phat tat, st ' + _m.st);
            if (_m.st >= 2 && _mAlive(_m.nxt)) {
                try { AE.resume(_m.nxt); } catch (e) { /* bỏ qua */ }
                _m.cur = _m.nxt;
                _mSetVol(_m.cur, v);                // bản chờ mở ở âm lượng 0: không đặt lại là câm tới vòng nối sau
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
                var id = AE.play2d(_m.path, false, 0);         // hết kênh AudioEngine thì -1: thử lại khung sau
                if (id >= 0) { _m.nxt = id; _m.st = 1; _m.t = now; }
            }
        } else if (_m.st === 1) {
            // dừng bản sau khi nó ĐÃ CHẠY tới M_WARM (máy mở bản mới lúc nhanh lúc chậm); kẹt quá thì dừng luôn cho kịp mốc
            var tn = 0;
            try { tn = AE.getCurrentTime(_m.nxt); } catch (e) { /* bỏ qua */ }
            if (tn >= _m.warm || now - _m.t >= (M_PREP - 0.5) * 1000) {
                try { AE.pause(_m.nxt); _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { _m.p = 0; }
                _m.st = 2;
            }
        } else if (_m.st === 2) {
            // app ra nền rồi vào lại: AudioEngine::resumeAll() mở luôn cả bản đang chờ -> dừng lại nó
            try { if (AE.getState(_m.nxt) === 1) AE.pause(_m.nxt); } catch (e) { /* bỏ qua */ }
            try { _m.p = AE.getCurrentTime(_m.nxt); } catch (e) { /* bỏ qua */ }
            if (tc + _m.dt * 0.5 >= _m.loop + _m.p - _m.lat) {
                try { AE.resume(_m.nxt); } catch (e) { /* bỏ qua */ }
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
                try { cc.sys.localStorage.setItem(LAT_KEY, String(Math.round(_m.lat * 1000) / 1000)); } catch (e) { /* bỏ qua */ }
                cc.log('HBSound nhac noi vong: lech ' + Math.round(d * 1000) + ' ms, lat -> ' + Math.round(_m.lat * 1000) +
                       ' ms, p ' + Math.round(_m.p * 1000) + ' ms');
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
        _m.cur = _m.nxt = -1; _m.st = 0; _m.last = 0; _m.held = false;
    }

    /** Dừng / mở nhạc đúng chỗ cùng lúc director dừng (bộ lặp đứng theo). Không có AudioEngine: pause / resume nhạc nền. */
    function musicHold(h) {
        h = !!h;
        if (!AE) {
            try { if (_want) { if (h) cc.audioEngine.pauseMusic(); else cc.audioEngine.resumeMusic(); } } catch (e) { /* bỏ qua */ }
            return;
        }
        if (_m.cur < 0 || _m.held === h) return;
        _m.held = h;
        var ids = [_m.cur];
        if (_m.st === 1 || _m.st === 3) ids.push(_m.nxt);   // st 2: bản chờ đang dừng sẵn, để nguyên
        for (var i = 0; i < ids.length; i++) {
            if (ids[i] < 0) continue;
            try { if (h) AE.pause(ids[i]); else AE.resume(ids[i]); } catch (e) { /* bỏ qua */ }
        }
        _m.last = 0;
    }

    /** Bài cho ván: Journey -> lantern, màn Hard / Super Hard -> fox, còn lại farm (bàn mới dựng đặt HBBoard.cur trước onEnter). */
    function _gameSong() {
        try {
            var b = typeof HBBoard !== 'undefined' ? HBBoard.cur : null;
            if (b) {
                if (b.J || (b.opt && b.opt.theme === 'journey')) return 'lantern';
                if ((b.diff | 0) > 0) return 'fox';
            }
        } catch (e) { /* bỏ qua */ }
        return 'farm';
    }

    /**
     * Nhạc nền bật / tắt; where 'lobby' | 'game' | 'jmap' | 'journey' | 'hard' (bỏ trống = giữ chỗ cũ). Cùng bài thì chỉ
     * đổi âm lượng (nhạc chạy tiếp không ngắt: sảnh <-> ván thường), khác bài thì đổi bài.
     */
    function music(want, where) {
        if (where && WHERE[where]) _where = where;
        var W = WHERE[_where], song = W[0] || _gameSong(), path = DIR + 'm_' + song + '.ogg';
        want = !!want && on('music') && typeof cc !== 'undefined' && !!cc.audioEngine && _has(path);
        _vol = W[1];
        if (!want) {
            _want = false; _song = '';
            _loopStop();
            try { if (typeof cc !== 'undefined' && cc.audioEngine) cc.audioEngine.stopMusic(false); } catch (e) { /* bỏ qua */ }
            return;
        }
        if (_want && song === _song && (AE ? _m.cur >= 0 : true)) {     // cùng bài đang phát: chỉ đổi âm lượng
            if (AE) { if (_m.st < 3) _mSetVol(_m.cur, _vol); }
            else { try { cc.audioEngine.setMusicVolume(_vol); } catch (e) { /* bỏ qua */ } }
            return;
        }
        _want = true; _song = song;
        _loopStop();
        try {
            if (AE && LOOPS[song]) {
                cc.audioEngine.stopMusic(false);
                _m.path = path; _m.loop = LOOPS[song][0]; _m.warm = LOOPS[song][1];
                _m.cur = AE.play2d(path, false, _vol);
                _m.st = 0; _m.last = 0;
                if (_m.cur >= 0) _m.iv = setInterval(_mTick, 0);
                return;
            }
            cc.audioEngine.setMusicVolume(_vol);
            cc.audioEngine.playMusic(path, true);
        } catch (e) { cc.log('HBSound.music: ' + e); }
    }

    function stopAll() {
        _want = false; _song = '';
        _loopStop();
        if (typeof cc === 'undefined' || !cc.audioEngine) return;
        try {
            cc.audioEngine.stopAllEffects();
            cc.audioEngine.stopMusic(false);
            cc.audioEngine.setMusicVolume(1);
        } catch (e) { cc.log('HBSound: ' + e); }
    }

    function vibrate(ms) {
        try {
            if (!HBSave.get().set.vibrate) return;
            if (typeof cc !== 'undefined' && cc.Device && cc.Device.vibrate) cc.Device.vibrate((ms || 20) / 1000);
        } catch (e) { /* bỏ qua */ }
    }

    /** Mọi file game có thể nạp (harness kiểm tồn tại). */
    function files() {
        var r = [], k;
        for (k in LOOPS) if (LOOPS.hasOwnProperty(k)) r.push(DIR + 'm_' + k + '.ogg');
        for (k in SFX) if (SFX.hasOwnProperty(k)) r = r.concat(SFX[k]);
        return r;
    }

    return { SFX: SFX, ALIAS: ALIAS, init: init, play: play, music: music, musicHold: musicHold, stopAll: stopAll, vibrate: vibrate,
             files: files };
})();
