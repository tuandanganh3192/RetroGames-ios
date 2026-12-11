// FILE: src/jsGames/DragonCastle/DCSave.js
/**
 * Ho so Bomb Knight: Dragon Castle (localStorage 'dc_profile'). Ban goc co PASSWORD cho moi man; o day thay bang tu luu:
 * moi lan vao man (the STAGE) ghi lai man + do dang mang (bom, lua, toc do...) + diem + so lan CONTINUE con lai, CONTINUE o
 * tieu de choi tiep tu do. GAME OVER (het mang) thi xoa ban luu: thoat luc do la phai choi lai tu dau (anh chot 29/10).
 * Diem cao nhat (HI), da xem phim mo dau chua, bat / tat tieng. Doi ten khoa la nguoi choi cu mat tien do.
 */
var DCSave = (function () {
    var KEY = 'dc_profile';
    var _p = null;

    function defaults() {
        return { v: 1, hi: 0, best: '1-1', resume: null, intro: false, sfx: true, music: true, runs: 0, cleared: false };
    }

    function load() {
        if (_p) return _p;
        _p = defaults();
        try {
            var s = cc.sys.localStorage.getItem(KEY);
            if (s) {
                var o = JSON.parse(s);
                for (var k in o) if (o.hasOwnProperty(k)) _p[k] = o[k];
            }
        } catch (e) { cc.log('DCSave.load: ' + e); }
        return _p;
    }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('DCSave.flush: ' + e); }
    }

    function get() { return load(); }

    function stageIndex(id) {
        var a = String(id).split('-');
        return (+a[0] - 1) * 8 + (+a[1] - 1);
    }

    /** Vao man `stageId` voi do dang carry (StageCarry cua sim), `continues` = so lan CONTINUE con lai cua chien dich. */
    function atStage(stageId, carry, continues) {
        var p = load();
        p.resume = {
            stageId: stageId, score: carry.score, lives: carry.lives, deaths: carry.deaths, startStageId: carry.startStageId,
            continues: continues,
            loadout: {
                bombs: carry.loadout.bombs, fire: carry.loadout.fire, speed: !!carry.loadout.speed,
                remote: !!carry.loadout.remote, bombPass: !!carry.loadout.bombPass, wallPass: !!carry.loadout.wallPass
            }
        };
        if (stageIndex(stageId) > stageIndex(p.best)) p.best = stageId;
        flush();
    }

    function score(v) {
        var p = load();
        if (v > p.hi) { p.hi = v; flush(); }
    }

    function clearResume() {
        var p = load();
        p.resume = null;
        flush();
    }

    return { load: load, flush: flush, get: get, atStage: atStage, score: score, clearResume: clearResume, stageIndex: stageIndex };
})();

