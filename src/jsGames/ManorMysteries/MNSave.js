// FILE: src/jsGames/ManorMysteries/MNSave.js
/**
 * Hồ sơ Manor Mysteries (localStorage 'mn_profile'): xu, vụ đã giải theo mức, vụ đang làm dở (vị trí đặt / X,
 * giây đã chơi, số gợi ý đã dùng), số vụ đã xong (cổng interstitial từ vụ thứ 5), cài đặt, cờ đã xem hướng dẫn.
 *
 *   MNSave.load(); var p = MNSave.get(); p.coins += 30; MNSave.flush();
 *   MNSave.isSolved('easy', 3); MNSave.solve('easy', 3, {t: 120, h: 1}); MNSave.unlockedUpTo('easy') -> số vụ mở được
 * KHIÊN (mockup t6, thay xu 30/11): giải vụ lần đầu +1 khiên (rewarded x2 trên CASE SOLVED +1 nữa), nhiệm vụ / rương / quà cũng
 * cho khiên. Anh 07/12 (Hướng 1 + "khiên = mua gợi ý"): khiên KHÔNG mở vụ nữa - vụ mở theo chương (isOpen); khiên dùng để mua gợi ý
 * khi hết lượt (MNPopups.hintBuy: 3 khiên = 1 gợi ý, hoặc xem video). need / OFF: luật cũ, không còn dùng.
 * Gợi ý (phương án C 02/12): mỗi vụ FREE_HINTS = 1 lượt riêng, rồi gợi ý thưởng + kho chung MNProgress.hintPool, hết thì rewarded.
 * lang: 'en' | 'vi' (MNText.setLang lúc load). cheat (chỉ gói test, MNCheat): {hint: gợi ý miễn phí vô hạn, all: mở mọi vụ}.
 */
var MNSave = (function () {
    var KEY = 'mn_profile', START_COINS = 120, FREE_HINTS = 1;
    var OFF = { veryeasy: 0, easy: 1, medium: 3, hard: 6, expert: 10 };
    var _p = null;

    function fresh() {
        return {
            v: 1, coins: START_COINS, shields: 0, done: 0, playSec: 0, tut: false, intro: 0, tab: 'all',
            solved: { veryeasy: {}, easy: {}, medium: {}, hard: {}, expert: {} },
            cur: {},                                     // 'easy_3' -> {pos: [...], x: [...], t, h} (save cũ có note: bỏ qua)
            set: { sound: true, music: true, autoX: true },
            lang: 'en', cheat: { hint: false, all: false, rv: false }, coach: {}
        };
    }

    function load() {
        if (_p) return _p;
        var raw = null, p = null, k;
        try { raw = cc.sys.localStorage.getItem(KEY); } catch (e) { raw = null; }
        try { p = raw ? JSON.parse(raw) : null; } catch (e2) { p = null; }
        var f = fresh();
        if (!p || typeof p !== 'object') p = f;
        for (k in f) if (f.hasOwnProperty(k) && p[k] === undefined) p[k] = f[k];
        for (k in f.solved) if (f.solved.hasOwnProperty(k) && (!p.solved[k] || typeof p.solved[k] !== 'object')) p.solved[k] = {};
        for (k in f.set) if (f.set.hasOwnProperty(k) && typeof p.set[k] !== 'boolean') p.set[k] = f.set[k];
        if (!p.cur || typeof p.cur !== 'object') p.cur = {};
        if (!TABS[p.tab]) p.tab = 'all';
        if (p.lang !== 'vi') p.lang = 'en';
        // anh 15/12 "đổi sang mặc định là tiếng Anh" (thay luật 12/12 gói test mặc định tiếng Việt): mọi gói mặc định TIẾNG ANH; chỉ ai đã
        // chọn EN / VI trong cheat (langSet) mới theo lựa chọn đó - máy đang tiếng Việt do mặc định cũ tự về tiếng Anh
        if (!p.langSet) p.lang = 'en';
        if (!p.cheat || typeof p.cheat !== 'object') p.cheat = { hint: false, all: false };
        if (!p.coach || typeof p.coach !== 'object') p.coach = {};
        if (typeof MNText !== 'undefined') MNText.setLang(p.lang);
        p.coins = Math.max(0, p.coins | 0);
        _p = p;
        p.shields = Math.max(p.shields | 0, totalSolved());   // hồ sơ cũ (xu): khiên = số vụ đã giải
        p.done = Math.max(0, p.done | 0);
        p.playSec = Math.max(0, +p.playSec || 0);
        _p = p;
        return _p;
    }

    function get() { return _p || load(); }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('MNSave.flush: ' + e); }
    }

    function isSolved(lv, idx) { return !!get().solved[lv][idx]; }
    function solvedCount(lv) { var s = get().solved[lv], n = 0; for (var k in s) if (s.hasOwnProperty(k)) n++; return n; }
    function totalSolved() { var n = 0; for (var i = 0; i < MNData.LEVEL_ORDER.length; i++) n += solvedCount(MNData.LEVEL_ORDER[i]); return n; }

    /** Số khiên mở vụ (lv, idx) khi chưa giải vụ trước. */
    function need(lv, idx) { return (OFF[lv] || 0) + idx - 1; }
    /**
     * Mở vụ (anh 07/12 "Hướng 1"): theo CHƯƠNG - vụ thuộc chương <= chương đang chơi (MNProgress.curChapter: chương đầu chưa xong;
     * cheat MỞ HẾT CHƯƠNG = chương cuối) thì chơi tự do; vụ đã giải luôn mở; cheat MỞ MỌI VỤ mở hết. Bỏ luật khiên / "giải vụ trước".
     */
    function isOpen(lv, idx) {
        if (get().cheat.all || isSolved(lv, idx)) return true;
        if (typeof MNProgress === 'undefined' || !MNProgress.chapterOf) return idx === 1 || isSolved(lv, idx - 1);
        return MNProgress.chapterOf(lv, idx) <= MNProgress.curChapter();
    }

    // tab sảnh (mockup t6): ALL = mọi vụ theo thứ tự mức; EASY = rất dễ 5x5 + dễ 6x6; còn lại một mức
    var TABS = { all: ['veryeasy', 'easy', 'medium', 'hard', 'expert'], easy: ['veryeasy', 'easy'], medium: ['medium'],
                 hard: ['hard'], expert: ['expert'] };
    var TAB_ORDER = ['all', 'easy', 'medium', 'hard', 'expert'];

    /** Vụ nên chơi tiếp ở mức lv: vụ mở đầu tiên chưa giải (0 = đã giải hết). */
    function nextCase(lv, count) {
        for (var i = 1; i <= count; i++) if (!isSolved(lv, i) && isOpen(lv, i)) return i;
        return 0;
    }

    /** Giải xong: ghi kết quả (lần đầu), xoá bài làm dở. Trả true nếu là lần giải đầu. */
    function solve(lv, idx, res) {
        var p = get(), first = !p.solved[lv][idx];
        if (first) p.solved[lv][idx] = { t: res.t | 0, h: res.h | 0 };
        delete p.cur[lv + '_' + idx];
        p.done++;
        flush();
        return first;
    }

    function dailyDone(lv, idx) { var p = get(); delete p.cur[lv + '_' + idx]; p.done++; flush(); }
    function cur(lv, idx) { return get().cur[lv + '_' + idx] || null; }
    function setCur(lv, idx, st) { get().cur[lv + '_' + idx] = st; }

    function addCoins(n) { var p = get(); p.coins = Math.max(0, p.coins + (n | 0)); flush(); return p.coins; }
    function addShields(n) { var p = get(); p.shields = Math.max(0, p.shields + (n | 0)); flush(); return p.shields; }

    /** Xoá hồ sơ (giữ ngôn ngữ đang chọn). */
    function reset() { var l = _p ? _p.lang : 'en', ls = _p ? _p.langSet : 0; _p = fresh(); _p.lang = l; if (ls) _p.langSet = ls; flush(); return _p; }
    function setLang(l) { var p = get(); p.lang = l === 'vi' ? 'vi' : 'en'; p.langSet = 1; MNText.setLang(p.lang); flush(); }
    function _set(p) { _p = p; }

    return { KEY: KEY, FREE_HINTS: FREE_HINTS, load: load, get: get, flush: flush, isSolved: isSolved, solvedCount: solvedCount,
             totalSolved: totalSolved, isOpen: isOpen, nextCase: nextCase, solve: solve, dailyDone: dailyDone, cur: cur, setCur: setCur,
             addCoins: addCoins, addShields: addShields, need: need, TABS: TABS, TAB_ORDER: TAB_ORDER, reset: reset, fresh: fresh, setLang: setLang,
             _set: _set };
})();
