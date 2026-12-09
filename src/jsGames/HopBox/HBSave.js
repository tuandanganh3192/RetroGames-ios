// FILE: src/jsGames/HopBox/HBSave.js
/**
 * Hồ sơ Chick Carton (HopBox) trong localStorage. Khoá = HBSave.PREFIX + 'profile' (mặc định 'hb_profile'); bản app store
 * riêng sau này (KE-HOACH 12.11: chừa sẵn khoá) đặt biến toàn cục HB_SAVE_PREFIX trước khi nạp game để tách hồ sơ.
 * Chỉ quảng cáo (không IAP): ví xu RIÊNG của game (portal không có ví chung).
 *
 *   HBSave.load(); var p = HBSave.get(); p.coins += 10; HBSave.flush();
 *
 * Trường (mọi trường thiếu được bù từ fresh(), nên thêm trường mới không cần đổi v):
 *   level (màn đang tới, người chơi thấy), coins, boost {magnet, claw, shrinker}, unlocked {..}, seen {mã popup đã hiện},
 *   wins / plays / rescued (bé đã cứu), hardWins, day {k ngày, wins, ach: [ngưỡng đã báo]}, days {n, last} (ngày có mở game),
 *   ach {total, rescued, days, hard, speed} = mốc kế tiếp đã báo tới đâu, streak {cur, last, max, lost}, login {n, last, auto},
 *   gift {k, idx, auto}, dda {tag, hit, miss} (HBDda.state), ads {noticeDay, noticeN, last, rv = số QC thưởng đã xem cả đời},
 *   help {free}, set {music, sound, vibrate}.
 * Đợt 2 (meta màn 11-21, HBMeta): ach.daily (mức DAILY_CLEAR giữ qua ngày), streak.offer / saved (cứu streak),
 *   ev {id kỳ, start, end, n dư mốc, stage, fin (số kỳ đã ăn giải lớn), tb (bảng mốc kỳ này), grand, endless, seen (đã xem Welcome kỳ này), total}
 *   (sự kiện thu thập), cup {season, end, league, last, me, bots [[tên, avatar, điểm]], rank (hạng đã báo), seen, howto,
 *   seed, name} (Duckling Derby), spin {k ngày, n lượt đã quay, st cấp 8 ô, auto (đã tự bật), total} (Lucky Spin),
 *   piggy {id, end, prog, got, ended, cd, show, ex, settle, seen} (heo đất), trial {n} (số lần chơi thử).
 * Ngày = giờ máy (như gốc), khoá 'YYYY-MM-DD' (HBMeta.dayKey).
 */
var HBSave = (function () {
    var PREFIX = (typeof HB_SAVE_PREFIX !== 'undefined' && HB_SAVE_PREFIX) ? HB_SAVE_PREFIX : 'hb_';
    var KEY = PREFIX + 'profile';
    var BOOST = ['magnet', 'claw', 'shrinker'];
    var _p = null;

    function fresh() {
        return {
            v: 1, level: 1, coins: 0, wins: 0, plays: 0, rescued: 0, hardWins: 0,
            boost: { magnet: 0, claw: 0, shrinker: 0 },
            unlocked: { magnet: false, claw: false, shrinker: false },
            seen: {},
            day: { k: '', wins: 0, ach: [] },
            days: { n: 0, last: '' },
            ach: { total: 0, rescued: 0, days: 0, hard: 0, speed: false, daily: 0 },
            streak: { cur: 0, last: '', max: 0, lost: 0, offer: '', saved: 0 },
            login: { n: 0, last: '', auto: '' },
            gift: { k: '', idx: 0, auto: '' },
            dda: { tag: 0, hit: 0, miss: 0 },
            ads: { noticeDay: '', noticeN: 0, last: 0, rv: 0 },
            ev: { id: 0, start: 0, end: 0, n: 0, stage: 0, fin: 0, tb: 0, grand: false, endless: 0, seen: false, total: 0 },
            cup: { season: 0, end: 0, league: 1, last: 0, me: 0, bots: [], rank: 0, seen: false, howto: false, seed: 0, name: '' },
            spin: { k: '', n: 0, st: [1, 1, 1, 1, 1, 1, 1, 1], auto: false, total: 0 },
            piggy: { id: 0, end: 0, prog: 0, got: 0, ended: false, cd: 0, show: 0, ex: 0, settle: 0, seen: false },
            trial: { n: 0 },
            // Pinata (PinataDataManager): cnt lượt thắng đếm (-1 = chưa mở), pend = màn chính đang chờ pinata, pj / pjp = nút
            // Journey đang chờ + số đợt của nút đó (HBMeta.pinataWin)
            pin: { cnt: -1, pend: 0, pj: 0, pjp: 0 },
            help: { free: true },
            set: { music: true, sound: true, vibrate: false }
        };
    }

    function merge(dst, src) {
        var k;
        for (k in src) {
            if (!src.hasOwnProperty(k)) continue;
            if (dst[k] === undefined || dst[k] === null) dst[k] = src[k];
            else if (typeof src[k] === 'object' && !(src[k] instanceof Array) && typeof dst[k] === 'object') merge(dst[k], src[k]);
        }
        return dst;
    }

    function load() {
        if (_p) return _p;
        var raw = null, p = null;
        try { raw = cc.sys.localStorage.getItem(KEY); } catch (e) { raw = null; }
        try { p = raw ? JSON.parse(raw) : null; } catch (e2) { p = null; }
        if (!p || typeof p !== 'object') p = fresh();
        merge(p, fresh());
        fix(p);
        _p = p;
        return _p;
    }

    /** Chuẩn hoá sau khi bù trường: hồ sơ đợt 1 -> đợt 2 (mức DAILY_CLEAR giữ qua ngày; hạt bot + tên người chơi Derby). */
    function fix(p) {
        p.level = Math.max(1, p.level | 0);
        p.coins = Math.max(0, p.coins | 0);
        if (p.day && p.day.ach && p.day.ach.length > (p.ach.daily | 0)) p.ach.daily = p.day.ach.length;
        if (!p.cup.seed) p.cup.seed = 1 + Math.floor(Math.random() * 999999999);
        if (!p.cup.name) p.cup.name = 'Player' + (1000 + Math.floor(Math.random() * 9000));
        if (!(p.spin.st instanceof Array) || p.spin.st.length !== 8) p.spin.st = [1, 1, 1, 1, 1, 1, 1, 1];
        if (!(p.cup.bots instanceof Array)) p.cup.bots = [];
        return p;
    }

    function get() { return _p || load(); }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('HBSave.flush: ' + e); }
    }

    function addCoins(n) { var p = get(); p.coins = Math.max(0, (p.coins | 0) + (n | 0)); return p.coins; }

    function spend(n) {
        var p = get();
        if (p.coins < n) return false;
        p.coins -= n;
        flush();
        return true;
    }

    function addBoost(k, n) { var p = get(); p.boost[k] = Math.max(0, (p.boost[k] | 0) + (n | 0)); return p.boost[k]; }

    function reset() { _p = fresh(); flush(); setTimeOff(0); return _p; }

    // giờ game = giờ máy + độ lệch cheat (anh 26/11 "thêm cheat nhảy sang ngày mới để test qua ngày"); mọi phép tính lịch (ngày
    // đăng nhập, quà ngày, streak, sự kiện, Derby, heo, Journey) đọc HBSave.now(); khoá riêng ngoài hồ sơ, Reset profile về 0
    var TOFF_KEY = PREFIX + 'time_off', _toff = null;
    function timeOff() {
        if (_toff === null) {
            var v = null;
            try { v = cc.sys.localStorage.getItem(TOFF_KEY); } catch (e) { v = null; }
            _toff = +v || 0;
        }
        return _toff;
    }
    function setTimeOff(ms) {
        _toff = ms || 0;
        try { cc.sys.localStorage.setItem(TOFF_KEY, String(_toff)); } catch (e) { cc.log('HBSave.timeOff: ' + e); }
    }
    function now() { return Date.now() + timeOff(); }

    /** Harness: ép hồ sơ (không ghi đĩa). */
    function _set(p) { _p = p ? fix(merge(p, fresh())) : null; }

    return { KEY: KEY, PREFIX: PREFIX, BOOST: BOOST, load: load, get: get, flush: flush, addCoins: addCoins, spend: spend,
             now: now, timeOff: timeOff, setTimeOff: setTimeOff,
             addBoost: addBoost, reset: reset, fresh: fresh, fix: fix, merge: merge, _set: _set };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBSave; }
