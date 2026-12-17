// FILE: src/jsGames/ManorMysteries/MNProgress.js
/**
 * LÕI giữ chân (anh chốt "Làm hết" 02/12; đề xuất docs/GAMES/ManorMysteries_de_xuat_giu_chan.md) - KHÔNG giao diện.
 * Dữ liệu nằm trong hồ sơ MNSave: p.meta (thêm trường, hồ sơ cũ tự bù). Giao diện ghép sau khi anh duyệt mockup gc_s*.
 *
 *   ngày      MNProgress.today() -> chỉ số ngày theo giờ máy; giờ máy lùi thì giữ ngày lớn nhất đã thấy (chống lùi giờ)
 *   [1]       daily() / dailySolve() / canRescue() / rescue() - vụ hôm nay (pack tháng daily/YYYYMM.json), chuỗi ngày, quà 7 bước
 *   [2]       starsFor(h, wrong) / recordStars(lv, i, s) / totalStars() / chest() / claimChest(x2)
 *   [3]       casebook(lv) / suspects() - suy từ solved + pack (MNLevels)
 *   [4]       xp(), rank(), addXp(n) -> lên hạng; badges() / newBadges()
 *   [5]       missions() / claimMission(i) - 3 việc mỗi ngày, tiến độ qua onSolve / onX / onHint
 *   [6]       hintPool() / takePoolHint() - kho chung tối đa 3, +1 mỗi 2 giờ (CHƯA nối vào bàn: đổi kinh tế khi ghép UI)
 *   [7]       chapterOf(lv, i) / chapter(c) - 10 vụ / chương theo thứ tự TẤT CẢ
 *   [8]       event() - sự kiện theo mùa (Noel 2026: 01/12 - 31/12), eventSolve(i)
 *   sự kiện   onSolve({lv, idx, h, wrong, first, daily}) / onWrong() / onX() / onHint() - bàn gọi, bọc try (không làm hỏng ván)
 */
var MNProgress = (function () {
    var DAY = 86400000, HINT_MAX = 3, HINT_REGEN = 3 * 3600 * 1000,      // anh 14/12: kho hồi chậm lại (2 h -> 3 h / gợi ý)
        CHEST_STARS = 15, CHAPTER = 10;
    var XP_LV = { veryeasy: 10, easy: 15, medium: 20, hard: 30, expert: 40 }, XP_DAILY = 25;
    var RANKS = [{ id: 'rookie', xp: 0 }, { id: 'constable', xp: 150 }, { id: 'sergeant', xp: 500 }, { id: 'inspector', xp: 1200 },
                 { id: 'chief', xp: 2500 }];
    // quà theo bước chuỗi (mục 9 gộp vào mục 1): s = khiên, h = gợi ý
    var GIFTS = [{ s: 1 }, { h: 1 }, { s: 1 }, { h: 1 }, { s: 2 }, { h: 2 }, { s: 3, h: 2, chest: true }];
    var RANK_GIFT = { s: 5, h: 2 }, CHEST_GIFT = { s: 3, h: 2 };
    // huy hiệu: điều kiện trên thống kê st
    var BADGES = [
        { id: 'first', f: function (st) { return st.solved >= 1; } },
        { id: 'solve10', f: function (st) { return st.solved >= 10; } },
        { id: 'solve50', f: function (st) { return st.solved >= 50; } },
        { id: 'solve150', f: function (st) { return st.solved >= 150; } },
        { id: 'nohint10', f: function (st) { return st.noHint >= 10; } },
        { id: 'perfect10', f: function (st) { return st.perfect >= 10; } },
        { id: 'expert5', f: function (st) { return (st.byLv.expert || 0) >= 5; } },
        { id: 'streak7', f: function (st, m) { return m.daily.best >= 7; } },
        { id: 'streak30', f: function (st, m) { return m.daily.best >= 30; } },
        { id: 'daily10', f: function (st) { return st.daily >= 10; } },
        { id: 'stars100', f: function () { return totalStars() >= 100; } },
        { id: 'xmas', f: function (st, m) {      // giải đủ 10 vụ Noel ở MỘT mùa bất kỳ (sự kiện lặp mỗi năm, khoá xmas<năm>)
            for (var k in m.ev) if (m.ev.hasOwnProperty(k) && /^xmas\d{4}$/.test(k) && countKeys(m.ev[k].done) >= 10) return true;
            return false; } }
    ];
    // bộ việc ngày: ev = loại sự kiện, lv = lọc mức, c = điều kiện ('nohint' | 'perfect'), g = cần, r = thưởng
    var MISSIONS = [
        { id: 'solve2', ev: 'solve', g: 2, r: { s: 1 } },
        { id: 'solve3', ev: 'solve', g: 3, r: { s: 2 } },
        { id: 'easy2', ev: 'solve', lv: ['veryeasy', 'easy'], g: 2, r: { s: 1 } },
        { id: 'medium1', ev: 'solve', lv: ['medium'], g: 1, r: { h: 1 } },
        { id: 'hard1', ev: 'solve', lv: ['hard', 'expert'], g: 1, r: { s: 2 } },
        { id: 'nohint1', ev: 'solve', c: 'nohint', g: 1, r: { h: 1 } },
        { id: 'perfect1', ev: 'solve', c: 'perfect', g: 1, r: { s: 1, h: 1 } },
        { id: 'x20', ev: 'x', g: 20, r: { h: 1 } },
        { id: 'daily1', ev: 'daily', g: 1, r: { s: 1 } }
    ];
    // sự kiện Giáng sinh LẶP MỖI NĂM (anh 16/12 "sửa để lịch năm nào cũng như vậy"): 01/12 năm Y -> hết tháng 2 năm Y+1 (28 / 29),
    // ngoài mùa thì nút sảnh EVENT SOON. Mùa có khoá riêng xmas<Y> (tiến độ / quà làm lại mỗi năm; mùa đầu xmas2026 giữ tiến độ cũ),
    // cùng gói 10 vụ levels/event/xmas2026.json.
    var XMAS_N = 10, XMAS_LV = 'event/xmas2026';
    function xmasSeason(t) {
        var q = ymd(t), Y = q.m === 12 ? q.y : q.m <= 2 ? q.y - 1 : -1;
        if (Y < 0) return null;
        return { id: 'xmas' + Y, a: dayOf(Y, 12, 1), b: dayOf(Y + 1, 3, 1) - 1, n: XMAS_N };
    }

    var _now = null;          // harness: đặt giờ giả (ms)

    function now() { return _now !== null ? _now : Date.now(); }
    function countKeys(o) { var n = 0; for (var k in o) if (o.hasOwnProperty(k)) n++; return n; }

    function meta() {
        var p = MNSave.get(), m = p.meta;
        if (!m || typeof m !== 'object') m = p.meta = {};
        if (typeof m.maxDay !== 'number') m.maxDay = 0;
        if (!m.daily || typeof m.daily !== 'object') m.daily = {};
        var d = m.daily;
        if (typeof d.last !== 'number') d.last = -9;
        d.streak = d.streak | 0; d.best = d.best | 0; d.gift = d.gift | 0;
        if (!d.days || typeof d.days !== 'object') d.days = {};
        if (typeof d.resc !== 'number') d.resc = -9;
        m.chest = m.chest | 0;
        m.xp = Math.max(0, m.xp | 0);
        m.rank = m.rank | 0;
        if (!m.badges || typeof m.badges !== 'object') m.badges = {};
        if (!m.st || typeof m.st !== 'object') m.st = {};
        var st = m.st;
        ['solved', 'noHint', 'perfect', 'daily', 'x', 'hints', 'wrong'].forEach(function (k) { st[k] = st[k] | 0; });
        if (!st.byLv || typeof st.byLv !== 'object') st.byLv = {};
        if (!m.ms || typeof m.ms !== 'object') m.ms = { day: -1, list: [] };
        if (!m.hp || typeof m.hp !== 'object') m.hp = { n: HINT_MAX, t: now() };
        m.hb = m.hb | 0;                         // gợi ý thưởng (rương / quà / nhiệm vụ / lên hạng) - dùng trước kho hồi
        if (!m.ch || typeof m.ch !== 'object') m.ch = { seen: {} };
        if (!m.ev || typeof m.ev !== 'object') m.ev = {};
        return m;
    }
    function save() { MNSave.flush(); }

    // ---------------------------------------------------------------- ngày (giờ máy địa phương, chống lùi)
    function rawDay(ms) { var t = ms === undefined ? now() : ms; return Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY); }
    function today() {
        var m = meta(), d = rawDay();
        if (d < m.maxDay) return m.maxDay;      // lùi giờ: giữ ngày lớn nhất đã thấy
        if (d > m.maxDay) { m.maxDay = d; save(); }
        return d;
    }
    function ymd(day) { var t = new Date(day * DAY); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
    function dayOf(y, mo, d) { return Math.floor(Date.UTC(y, mo - 1, d) / DAY); }
    function pad(n) { return (n < 10 ? '0' : '') + n; }

    // ---------------------------------------------------------------- [1] vụ hôm nay + chuỗi + quà 7 bước
    /**
     * Gói vụ ngày cho (năm y, tháng mo, ngày d). Anh 15/12 "không có vụ án hàng ngày - nhìn mất cân đối": gói theo tháng có hạn
     * (levels/daily/202612..202712) -> tháng chưa có gói thì DÙNG LẠI gói cùng tháng của năm gần nhất (trước rồi sau), ngày vượt số vụ
     * của gói (29/2) thì quay vòng. Thẻ VỤ ÁN HẰNG NGÀY không bao giờ biến mất.
     */
    function dailyPack(y, mo, d) {
        var p = y + pad(mo);
        if (typeof MNLevels === 'undefined' || MNLevels.count('daily/' + p) >= d) return { pack: p, idx: d };
        for (var k = 1; k <= 30; k++) for (var sg = -1; sg <= 1; sg += 2) {
            var q = (y + sg * k) + pad(mo), n = MNLevels.count('daily/' + q);
            if (n > 0) return { pack: q, idx: ((d - 1) % n) + 1 };
        }
        return { pack: p, idx: d };
    }
    function daily() {
        var m = meta(), d = m.daily, t = today(), q = ymd(t), dp = dailyPack(q.y, q.m, q.d);
        var alive = d.last === t || d.last === t - 1;
        return { day: t, y: q.y, m: q.m, d: q.d, pack: dp.pack, idx: dp.idx, done: !!d.days[t], streak: alive ? d.streak : 0,
                 best: d.best, broken: !alive && d.streak > 0, gift: GIFTS[d.gift % GIFTS.length], giftStep: d.gift % GIFTS.length };
    }
    /** Vụ ngày (lv 'daily/YYYYMM', idx = ngày) là vụ HÔM NAY và hôm nay chưa giải -> true (tính chuỗi + XP lần đầu). */
    function dailyFirst(lv, idx) { var d = daily(); return lv === 'daily/' + d.pack && idx === d.idx && !d.done; }
    /** Giải vụ hôm nay (lần đầu trong ngày): chuỗi +1 / về 1, trả quà bước chuỗi (đã cộng). */
    function dailySolve() {
        var m = meta(), d = m.daily, t = today();
        if (d.days[t]) return null;
        d.streak = d.last === t - 1 ? d.streak + 1 : 1;
        d.last = t;
        d.days[t] = 1;
        d.best = Math.max(d.best, d.streak);
        var g = GIFTS[d.gift % GIFTS.length];
        d.gift++;
        give(g);
        for (var k in d.days) if (d.days.hasOwnProperty(k) && +k < t - 70) delete d.days[k];      // lịch chỉ cần ~2 tháng
        m.st.daily++;
        mission('daily', {});
        addXp(XP_DAILY);
        save();
        return { streak: d.streak, gift: g };
    }
    /** Cứu chuỗi (video): lỡ ĐÚNG 1 ngày, mỗi lần đứt cứu 1 lần. */
    function canRescue() { var d = meta().daily, t = today(); return d.streak > 0 && d.last === t - 2 && d.resc !== d.last; }
    function rescue() {
        if (!canRescue()) return false;
        var d = meta().daily, t = today();
        d.resc = t - 1;
        d.last = t - 1;
        save();
        return true;
    }

    // ---------------------------------------------------------------- [2] sao + rương sao
    function starsFor(h, wrong) { return 1 + (h ? 0 : 1) + (wrong ? 0 : 1); }
    function stars(lv, idx) { var r = MNSave.get().solved[lv][idx]; return r ? (r.s || 1) : 0; }
    function recordStars(lv, idx, s) {
        var r = MNSave.get().solved[lv][idx];
        if (!r) return 0;
        var old = r.s || 1;
        if (s > old || !r.s) r.s = Math.max(old, s);
        save();
        return r.s;
    }
    function totalStars() {
        var p = MNSave.get(), n = 0;
        for (var lv in p.solved) if (p.solved.hasOwnProperty(lv)) for (var k in p.solved[lv]) if (p.solved[lv].hasOwnProperty(k)) n += p.solved[lv][k].s || 1;
        return n;
    }
    function chest() {
        var m = meta(), tot = totalStars(), got = Math.floor(tot / CHEST_STARS);
        return { stars: tot, ready: Math.max(0, got - m.chest), have: tot - got * CHEST_STARS, need: CHEST_STARS, gift: CHEST_GIFT };
    }
    // rương CHƯƠNG (anh 14/12 "rương cạnh thanh tiến độ phải tính theo thành tích chương đó"): mở khi phá xong cả chương, mỗi chương 1 lần
    function chapChest(c) {
        var ch = chapter(c), m = meta();
        if (!m.cch || typeof m.cch !== 'object') m.cch = {};
        return { have: ch.done, need: ch.n, ready: ch.complete && !m.cch[c], claimed: !!m.cch[c], gift: CHEST_GIFT, c: c };
    }
    function claimChapChest(c, x2) {
        if (!chapChest(c).ready) return null;
        meta().cch[c] = 1;
        var g = { s: CHEST_GIFT.s * (x2 ? 2 : 1), h: CHEST_GIFT.h * (x2 ? 2 : 1) };
        give(g);
        save();
        return g;
    }
    /** Rương chương ĐÃ MỞ (nhận quà gốc) -> xem video nhận thêm 1 lần nữa (= x2), chỉ 1 lần / chương. */
    function chapChestX2(c) {
        var m = meta();
        if (!m.cch || !m.cch[c]) return null;
        if (!m.cchx || typeof m.cchx !== 'object') m.cchx = {};
        if (m.cchx[c]) return null;
        m.cchx[c] = 1;
        give(CHEST_GIFT);
        save();
        return CHEST_GIFT;
    }
    function claimChest(x2) {
        var m = meta();
        if (chest().ready <= 0) return null;
        m.chest++;
        var g = { s: CHEST_GIFT.s * (x2 ? 2 : 1), h: CHEST_GIFT.h * (x2 ? 2 : 1) };
        give(g);
        save();
        return g;
    }

    // ---------------------------------------------------------------- thưởng chung
    function give(g) {
        if (!g) return;
        if (g.s) MNSave.addShields(g.s);
        if (g.h) meta().hb += g.h;
    }

    // ---------------------------------------------------------------- [3] sổ tay
    /** Hồ sơ vụ của mức lv: [{idx, title, solved, stars, murderer}] (thủ phạm chỉ khi đã giải). */
    function casebook(lv) {
        var out = [], n = MNLevels.count(lv);
        for (var i = 1; i <= n; i++) {
            var s = MNSave.isSolved(lv, i), info = MNLevels.info ? MNLevels.info(lv, i) : null;
            out.push({ idx: i, title: info ? info.title : '', solved: s, stars: stars(lv, i), murderer: s ? culprit(info) : null });
        }
        return out;
    }
    function culprit(info) { return info && info.chars && info.chars[info.murderer] ? info.chars[info.murderer].name : null; }
    /** Nghi phạm: tên -> số lần là thủ phạm trong vụ đã giải (lật mặt khi > 0). */
    function suspects() {
        var out = {}, p = MNSave.get();
        for (var lv in p.solved) if (p.solved.hasOwnProperty(lv)) for (var k in p.solved[lv]) if (p.solved[lv].hasOwnProperty(k)) {
            var who = culprit(MNLevels.info ? MNLevels.info(lv, +k) : null);
            if (who) out[who] = (out[who] || 0) + 1;
        }
        return out;
    }

    // ---------------------------------------------------------------- [4] XP / hạng / huy hiệu
    function rankOf(xp) { var r = 0; for (var i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) r = i; return r; }
    function rank() {
        var m = meta(), r = rankOf(m.xp), nx = RANKS[r + 1];
        return { idx: r, id: RANKS[r].id, xp: m.xp, from: RANKS[r].xp, to: nx ? nx.xp : RANKS[r].xp, next: nx ? nx.id : null };
    }
    /** Cộng XP; lên hạng thì tặng quà hạng (đã cộng) và trả {from, to}. */
    function addXp(n) {
        var m = meta(), r0 = rankOf(m.xp);
        m.xp += Math.max(0, n | 0);
        var r1 = rankOf(m.xp);
        if (r1 > m.rank) { m.rank = r1; give(RANK_GIFT); save(); return { from: r0, to: r1, gift: RANK_GIFT }; }
        save();
        return null;
    }
    function badges() {
        var m = meta(), out = [];
        for (var i = 0; i < BADGES.length; i++) out.push({ id: BADGES[i].id, got: !!m.badges[BADGES[i].id] });
        return out;
    }
    /** Huy hiệu vừa đạt (ghi lại, mỗi cái báo 1 lần). */
    function newBadges() {
        var m = meta(), out = [];
        for (var i = 0; i < BADGES.length; i++) {
            var b = BADGES[i];
            if (!m.badges[b.id] && b.f(m.st, m)) { m.badges[b.id] = today(); out.push(b.id); }
        }
        if (out.length) save();
        return out;
    }

    // ---------------------------------------------------------------- [5] nhiệm vụ ngày
    function missions() {
        var m = meta(), t = today();
        if (m.ms.day !== t) {
            // chọn 3 việc khác nhau theo ngày (máy nào cùng ngày cũng giống), luôn có 1 việc "giải" dễ đạt
            var pool = MISSIONS.slice(), pick = [], seed = (t * 2654435761) >>> 0;
            var rnd = function () { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
            pick.push(pool.splice(rnd() < 0.5 ? 0 : 2, 1)[0]);
            while (pick.length < 3) pick.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
            m.ms = { day: t, list: pick.map(function (q) { return { id: q.id, n: 0, ok: false }; }) };
            save();
        }
        return m.ms.list.map(function (it) {
            var q = def(it.id);
            return { id: it.id, n: Math.min(it.n, q.g), g: q.g, r: q.r, done: it.n >= q.g, claimed: it.ok };
        });
    }
    function def(id) { for (var i = 0; i < MISSIONS.length; i++) if (MISSIONS[i].id === id) return MISSIONS[i]; return MISSIONS[0]; }
    function mission(ev, info) {
        var m = meta();
        if (m.ms.day !== today()) missions();
        for (var i = 0; i < m.ms.list.length; i++) {
            var it = m.ms.list[i], q = def(it.id);
            if (q.ev !== ev || it.ok) continue;
            if (q.lv && q.lv.indexOf(info.lv) < 0) continue;
            if (q.c === 'nohint' && info.h) continue;
            if (q.c === 'perfect' && (info.h || info.wrong)) continue;
            it.n += info.k || 1;
        }
    }
    function claimMission(i) {
        var m = meta(), list = missions(), it = list[i];
        if (!it || !it.done || it.claimed) return null;
        m.ms.list[i].ok = true;
        give(it.r);
        save();
        return it.r;
    }

    // ---------------------------------------------------------------- [6] kho gợi ý hồi theo giờ
    function hintPool() {
        var m = meta(), hp = m.hp, t = now();
        if (t < hp.t) hp.t = t;                                   // lùi giờ: tính lại từ bây giờ
        if (hp.n >= HINT_MAX) { hp.n = HINT_MAX; hp.t = t; }
        else {
            var add = Math.floor((t - hp.t) / HINT_REGEN);
            if (add > 0) { hp.n = Math.min(HINT_MAX, hp.n + add); hp.t = hp.n >= HINT_MAX ? t : hp.t + add * HINT_REGEN; }
        }
        return { n: hp.n, bonus: m.hb, max: HINT_MAX, next: hp.n >= HINT_MAX ? 0 : HINT_REGEN - (t - hp.t), regen: HINT_REGEN };
    }
    /** Lấy 1 gợi ý: gợi ý thưởng trước, rồi kho hồi. false = hết (xem video). */
    function takePoolHint() {
        var m = meta(), s = hintPool();
        if (m.hb > 0) { m.hb--; save(); return true; }
        if (s.n <= 0) return false;
        if (m.hp.n >= HINT_MAX) m.hp.t = now();
        m.hp.n--;
        save();
        return true;
    }

    /** Lịch tháng hiện tại cho popup VỤ HÔM NAY: ngày 1..cuối tháng, đã giải vụ ngày đó chưa, hôm nay. */
    function calendar() {
        var m = meta(), t = today(), q = ymd(t), t1 = t - (q.d - 1), n = new Date(Date.UTC(q.y, q.m, 0)).getUTCDate(), days = [];
        for (var i = 0; i < n; i++) days.push({ d: i + 1, done: !!m.daily.days[t1 + i], today: t1 + i === t });
        return { y: q.y, m: q.m, days: days };
    }
    /** ms tới nửa đêm (giờ máy) - nhiệm vụ ngày mới. */
    function msToNextDay() { var t = now(), loc = t - new Date(t).getTimezoneOffset() * 60000; return (Math.floor(loc / DAY) + 1) * DAY - loc; }
    /** Cheat "gợi ý = 0": xả gợi ý thưởng + kho (đồng hồ hồi chạy lại từ bây giờ). */
    function cheatDrainHints() { var m = meta(); m.hb = 0; m.hp = { n: 0, t: now() }; save(); }

    // ---------------------------------------------------------------- [7] chương
    function chapterOf(lv, idx) {
        var o = MNData.LEVEL_ORDER, g = 0;
        for (var i = 0; i < o.length && o[i] !== lv; i++) g += MNLevels.count(o[i]);
        return Math.floor((g + idx - 1) / CHAPTER) + 1;
    }
    /** Vụ CHỐT = vụ cuối của chương (mức thường, không vụ ngày / sự kiện). Trả số chương hoặc 0. */
    function keyCaseOf(lv, idx) {
        if (MNData.LEVEL_ORDER.indexOf(lv) < 0) return 0;
        var c = chapterOf(lv, idx), cs = chapter(c).cases, k = cs[cs.length - 1];
        return k && k.lv === lv && k.idx === idx ? c : 0;
    }
    function chapters() {
        var o = MNData.LEVEL_ORDER, all = 0;
        for (var i = 0; i < o.length; i++) all += MNLevels.count(o[i]);
        return Math.ceil(all / CHAPTER);
    }
    /** Chương c: [{lv, idx}] + số đã giải; cur = chương đầu chưa xong. */
    function chapter(c) {
        var o = MNData.LEVEL_ORDER, list = [], g = 0, done = 0;
        for (var i = 0; i < o.length; i++) for (var k = 1; k <= MNLevels.count(o[i]); k++, g++) {
            if (Math.floor(g / CHAPTER) + 1 !== c) continue;
            list.push({ lv: o[i], idx: k });
            if (MNSave.isSolved(o[i], k)) done++;
        }
        return { c: c, cases: list, done: done, n: list.length, complete: list.length > 0 && done === list.length, seen: !!meta().ch.seen[c] };
    }
    var _cc = { p: null, k: '', v: 1 };
    function curChapter() {
        var n = chapters(), S = MNSave.get();
        if (S.cheat && S.cheat.chAll) return n;        // cheat MỞ HẾT CHƯƠNG (gói test): mọi nhà sáng trên bản đồ
        // nhớ đệm theo (hồ sơ, số vụ đã giải): isOpen hỏi cho mọi thẻ HỒ SƠ (150 x quét 15 chương)
        var key = MNSave.totalSolved() + '|' + n;
        if (_cc.p === S && _cc.k === key) return _cc.v;
        var v = n;
        for (var c = 1; c <= n; c++) if (!chapter(c).complete) { v = c; break; }
        _cc.p = S; _cc.k = key; _cc.v = v;
        return v;
    }
    function seeChapter(c) { meta().ch.seen[c] = 1; save(); }

    // ---------------------------------------------------------------- [8] sự kiện mùa
    function event() {
        var t = today();
        var E = xmasSeason(t);
        if (!E || t < E.a || t > E.b) return null;
        var m = meta(), e = m.ev[E.id];
        if (!e) {                               // mùa mới: bỏ bàn dở của mùa trước (cùng gói vụ event/xmas2026)
            e = m.ev[E.id] = { done: {} };
            if (E.id !== 'xmas2026') for (var i = 1; i <= E.n; i++) if (MNSave.cur(XMAS_LV, i)) MNSave.setCur(XMAS_LV, i, null);
            save();
        }
        return { id: E.id, n: E.n, done: countKeys(e.done), left: E.b - t, solved: function (k) { return !!e.done[k]; } };
    }
    function eventSolve(idx) {
        var e = event();
        if (!e) return false;
        var m = meta(), rec = m.ev[e.id];
        if (rec.done[idx]) return false;
        rec.done[idx] = today();
        save();
        return true;
    }

    // ---------------------------------------------------------------- sự kiện từ bàn chơi
    /** Giải xong vụ: o = {lv, idx, h, wrong, first, daily}. Trả tóm tắt (sao, XP, lên hạng, huy hiệu mới, quà ngày). */
    function onSolve(o) {
        var m = meta(), st = m.st, s = starsFor(o.h, o.wrong), out = { stars: s, xp: 0 };
        if (!o.daily && !o.dl) out.best = recordStars(o.lv, o.idx, s);
        if (o.first) {
            st.solved++;
            st.byLv[o.lv] = (st.byLv[o.lv] || 0) + 1;
            if (!o.h) st.noHint++;
            if (s === 3) st.perfect++;
            out.xp = Math.round((XP_LV[o.lv] || 10) * (o.h ? 1 : 1.5));
            out.rankUp = addXp(out.xp);
        }
        mission('solve', { lv: o.lv, h: o.h, wrong: o.wrong });
        if (o.daily) out.daily = dailySolve();
        out.badges = newBadges();
        save();
        return out;
    }
    function onWrong() { meta().st.wrong++; save(); }
    function onX() { var m = meta(); m.st.x++; mission('x', {}); save(); }
    function onHint() { meta().st.hints++; save(); }

    return { today: today, ymd: ymd, dayOf: dayOf, daily: daily, dailySolve: dailySolve, dailyFirst: dailyFirst, canRescue: canRescue, rescue: rescue,
             starsFor: starsFor, stars: stars, recordStars: recordStars, totalStars: totalStars, chest: chest, claimChest: claimChest, chapChest: chapChest, claimChapChest: claimChapChest, chapChestX2: chapChestX2,
             casebook: casebook, suspects: suspects, rank: rank, addXp: addXp, badges: badges, newBadges: newBadges, RANKS: RANKS,
             missions: missions, claimMission: claimMission, hintPool: hintPool, takePoolHint: takePoolHint, cheatDrainHints: cheatDrainHints, calendar: calendar, msToNextDay: msToNextDay,
             chapterOf: chapterOf, keyCaseOf: keyCaseOf, chapters: chapters, chapter: chapter, curChapter: curChapter, seeChapter: seeChapter,
             event: event, eventSolve: eventSolve, onSolve: onSolve, onWrong: onWrong, onX: onX, onHint: onHint, meta: meta,
             GIFTS: GIFTS, BADGES: BADGES, MISSIONS: MISSIONS, RANK_GIFT: RANK_GIFT, give: give,
             _setNow: function (t) { _now = t; } };
})();
