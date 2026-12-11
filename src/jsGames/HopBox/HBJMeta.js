// FILE: src/jsGames/HopBox/HBJMeta.js
/**
 * Journey "Lantern Trail" (Treasure Journey của gốc) - trạng thái trong hồ sơ, logic THUẦN (không cc -> chạy được trong node,
 * harness `node tools/hopbox_ui/scene-test.js journey`). Luật lấy từ HBJourney (bảng res/HopBox/levels/journey.json), 80 nút
 * của mình ở res/HopBox/journey/journey_80.json (`nodes[i]`, `levels[i]` = bàn nút i + 1, `chests`).
 *
 * Hồ sơ: P.jr tạo lười (KHÔNG sửa HBSave - hồ sơ cũ thiếu trường vẫn chạy):
 *   { v, p (số đợt, 1..), start, end (ms, đợt cycleDays ngày), theme ('desert' = journey_80.json), offset (con trỏ bảng chủ đề:
 *     đợt 1 = 0 -> đúng 80 bàn journey_80.json; hết đợt tiến thêm số nút đã tới như gốc AdvanceThemeLevelCursor = nextOffset ->
 *     nút n = dòng (offset % 400 + n - 1) % 400 của bảng desert, xem nodeOf), reached (nút cao nhất đã mở, từ 1), best {n: sao tốt nhất 0..3 của nút đã qua},
 *     stars (tổng sao TĂNG thêm của đợt = đếm rương), chestIdx (số rương đã mở), paper (mảnh thư journey_note đã có, giữ qua đợt),
 *     tries {n: số lần vào nút}, high (đợt trước đi hết nút -> gốc 100 nút; mình chỉ có 80), seenIntro (đã xem popup giới thiệu
 *     của đợt này), last (nút vừa chơi) }
 * Mốc mở theo quy ước HBMeta (mốc N có khi màn ĐANG TỚI P.level >= N, tức vừa thắng màn N - 1): Journey mở khi P.level >= 28.
 * Hết đợt: đợt mới nối liền (start = end cũ + k chu kỳ), xoá nút / sao / rương / số lần vào; giữ mảnh thư; popup giới thiệu hiện
 * lại (đợt mới = sự kiện mới, đồng hồ 7d).
 * Sao theo giờ CÒN LẠI (HBJourney.stars): > 50 % -> 3, > 25 % -> 2, > 0 -> 1, hết giờ 0 sao nhưng vẫn qua nút.
 * Rương: đếm sao tăng thêm (HBJourney.addedStars), mở mốc nào cộng thưởng NGAY (xu / booster như HBMeta.grant, mảnh thư vào
 * P.jr.paper); Extra Bonus (xem QC) nhân đôi XU của rương (mảnh thư không nhân).
 */
var HBJMeta = (function () {
    var DAY = 86400000, HOUR = 3600000;
    var F_DATA = 'res/HopBox/journey/journey_80.json', F_CFG = 'res/HopBox/levels/journey.json';
    // mã vật phẩm gốc (journey.json items) -> trường hồ sơ
    var ITEM = { 1001: 'coin', 1011: 'magnet', 1012: 'claw', 1013: 'shrinker', 1402: 'paper' };
    var _d = null;

    function log(m) { if (typeof cc !== 'undefined' && cc.log) cc.log(m); }
    function readText(p) {
        if (HBJMeta.readText) return HBJMeta.readText(p);
        if (typeof HBLevels !== 'undefined' && HBLevels.readText) return HBLevels.readText(p);
        var fu = typeof jsb !== 'undefined' && jsb.fileUtils ? jsb.fileUtils : null;
        if (!fu) return '';
        if (fu.isFileExist && !fu.isFileExist(p)) return '';
        return fu.getStringFromFile(p) || '';
    }
    function readJson(p) {
        var t = readText(p);
        if (!t) { log('HBJMeta: thieu ' + p); return null; }
        try { return JSON.parse(t); } catch (e) { log('HBJMeta: JSON hong ' + p + ': ' + e); return null; }
    }
    /** Nạp journey_80.json + bảng luật HBJourney (một lần). Thiếu bảng luật thì dựng tối thiểu từ journey_80 (cùng số gốc). */
    function data() {
        if (_d) return _d;
        _d = readJson(F_DATA) || { theme: 'desert', nodes: [], levels: [], chests: [] };
        if (!_d.theme) _d.theme = 'desert';
        if (!HBJourney.table()) {
            var c = readJson(F_CFG);
            if (!c) {
                c = { open: 28, perCycle: 80, perCycleMore: 100, cycleDays: 7, themeIds: { desert: 2 }, themeOrder: [2], stars: [0.25, 0.5],
                      encourage: [{ first: true, star: 3, key: 'journey_encourage_1', pct: '99.9' },
                                  { first: true, star: -1, key: 'journey_encourage_2', pct: '90' },
                                  { first: false, star: 1, key: 'journey_encourage_3', min: 80, max: 86 },
                                  { first: false, star: 2, key: 'journey_encourage_4', min: 85, max: 91 },
                                  { first: false, star: 3, key: 'journey_encourage_5', pct: '95' },
                                  { first: false, star: 0, key: 'journey_encourage_6', min: 70, max: 81 }],
                      chests: {}, themes: {} };
            }
            HBJourney.load(c);
        }
        var T = HBJourney.table();
        if (!T.chests) T.chests = {};
        if (!T.chests[_d.theme] && _d.chests) T.chests[_d.theme] = _d.chests;
        return _d;
    }
    function cfg() { data(); return HBJourney.table(); }
    function clone(o) { return o ? JSON.parse(JSON.stringify(o)) : o; }
    function nowOf(now) { return now === undefined ? HBSave.now() : now; }

    /** Mở chưa: màn chính đang tới >= 28 (quy ước mốc HBMeta). */
    function open(P) { return (P.level | 0) >= (cfg().open || 28); }

    function fresh(start, p, old) {
        var d = data(), cyc = (cfg().cycleDays || 7) * DAY;
        // con trỏ bảng: đợt mới = cũ + số nút đã tới (gốc JourneyNewDataManager.AdvanceThemeLevelCursor, consumed = LevelId kẹp
        // 1..MaxLevel) - QA_31_450 #6; đợt 1 = 0
        var off = old ? HBJourney.nextOffset(old.offset | 0, old.reached | 0, countOf(old)) : 0;
        return { v: 1, p: p, start: start, end: start + cyc, theme: d.theme, offset: off, reached: 1, best: {}, stars: 0, chestIdx: 0,
                 paper: old ? (old.paper | 0) : 0, tries: {}, high: !!(old && allDone(old)), seenIntro: false, last: 0 };
    }
    /** Số nút của đợt: gốc 80 (người chơi thường) / 100 (đợt trước đi hết); mình có đúng số nút trong journey_80.json. */
    function countOf(J) { var d = data(); return Math.max(0, Math.min(d.nodes.length, HBJourney.perCycle(!!(J && J.high)))); }
    function count(P) { return countOf(P.jr); }
    function allDone(J) { var n = countOf(J); return n > 0 && J.best && J.best[n] !== undefined; }

    /** Trạng thái Journey của hồ sơ (tạo lười; hết đợt thì sang đợt mới nối liền). */
    function ensure(P, now) {
        now = nowOf(now);
        var cyc = (cfg().cycleDays || 7) * DAY, J = P.jr;
        if (!J || typeof J !== 'object' || !(J.end > 0)) { P.jr = fresh(now, 1, null); return P.jr; }
        if (!J.best || typeof J.best !== 'object') J.best = {};
        if (!J.tries || typeof J.tries !== 'object') J.tries = {};
        if (!(J.reached >= 1)) J.reached = 1;
        if (now >= J.end) {
            var k = Math.floor((now - J.end) / cyc) + 1;
            P.jr = fresh(J.end + (k - 1) * cyc, (J.p | 0) + k, J);
        }
        return P.jr;
    }
    /** Giờ còn lại của đợt (ms), kẹp <= độ dài đợt (giờ máy lùi trước đầu đợt không hiện "9d" - test jtime A15). */
    function left(P, now) {
        var J = ensure(P, now);
        return Math.max(0, Math.min((cfg().cycleDays || 7) * DAY, J.end - nowOf(now)));
    }
    /** "7d" / "6d 23h" / "23h 5m" / "5m" (giờ làm tròn LÊN: đợt vừa mở hiện đủ 7d như mockup). */
    function fmtLeft(ms) {
        if (ms >= DAY) {
            var d = Math.floor(ms / DAY), h = Math.ceil((ms - d * DAY) / HOUR);
            if (h >= 24) { d++; h = 0; }
            return h ? d + 'd ' + h + 'h' : d + 'd';
        }
        var m = Math.max(1, Math.ceil(ms / 60000)), hh = Math.floor(m / 60);
        if (m >= 1440) return '1d';
        return hh > 0 ? hh + 'h ' + (m % 60) + 'm' : m + 'm';
    }

    function catsOf(lv) {
        var c = lv && lv.cats ? lv.cats.length : 0, i;
        for (i = 0; lv && lv.disp && i < lv.disp.length; i++) c += lv.disp[i].q ? lv.disp[i].q.length : 0;
        return c;
    }
    /**
     * Dữ liệu nút n của đợt J: { main, time, stars {s3, s2, s1}, diff, cats, src (bàn gốc, CHƯA chép) } hoặc null. Dòng bảng
     * desert r = (offset % 400 + n - 1) % 400: r < 80 -> nút r + 1 của journey_80.json (đợt 1 giữ nguyên J1..J80); r >= 80 ->
     * dòng [màn chính, giờ, giờ less, bé] của bảng: bàn = màn chính cùng số của MÌNH (như gốc Journey dùng màn chuỗi chính; quá
     * số màn mình có thì vòng như màn chính, HBLevels.indexFor), dòng âm (json ngoài chuỗi chính, không có bàn) -> màn |json|;
     * giờ = cột time; sao theo giờ còn lại như make-journey80 (3 sao trước 0,5 T, 2 sao trước 0,75 T).
     */
    function nodeOf(J, n) {
        var d = data(), T = cfg(), off = J ? Math.max(0, J.offset | 0) : 0, tb = T.themes && T.themes[d.theme], row = (n | 0) - 1;
        if (n < 1 || n > d.nodes.length) return null;
        if (off && tb && tb.length) row = HBJourney.rowIndex(d.theme, off, n);
        if (row < d.nodes.length) {
            var nd = d.nodes[row], st = nd.stars || {};
            if (!d.levels[row]) return null;
            return { main: nd.main, time: nd.time, stars: { s3: st.s3, s2: st.s2, s1: st.s1 }, diff: nd.diff | 0, cats: nd.cats | 0,
                     src: d.levels[row] };
        }
        var r = tb[row], m = Math.abs(r[0] | 0) || 1, rec = typeof HBLevels !== 'undefined' && HBLevels.get ? HBLevels.get(m, null) : null;
        if (!rec || !rec.lv) { var k = row % d.nodes.length; rec = { lv: d.levels[k], id: d.nodes[k].main }; }
        var t = r[1] | 0 || 120;
        return { main: rec.id || m, time: t, stars: { s3: Math.floor(t * 0.5), s2: Math.floor(t * 0.75), s1: t }, diff: rec.lv.diff | 0,
                 cats: catsOf(rec.lv), src: rec.lv };
    }
    /** Nút n (1-based) của đợt đang chạy (P tuỳ chọn, mặc định hồ sơ): { n, main, lv (bản SAO bàn), time (s), stars {s3, s2, s1}
     *  (giây đã chơi), diff, cats } hoặc null. */
    function node(n, P) {
        if (!P && typeof HBSave !== 'undefined') P = HBSave.get();
        var x = nodeOf(P ? P.jr : null, n | 0);
        if (!x) return null;
        var lv = clone(x.src);
        if (lv) { lv.journey = 1; if (lv.main === undefined) lv.main = x.main; }
        return { n: n, main: x.main, lv: lv, time: x.time, stars: x.stars, diff: x.diff, cats: x.cats };
    }
    /** 'done' (đã qua, có sao 0..3) | 'current' (đang mở, chưa qua) | 'locked'. */
    function status(P, n) {
        var J = P.jr;
        if (!J) return n === 1 ? 'current' : 'locked';
        if (J.best[n] !== undefined) return 'done';
        return n <= J.reached ? 'current' : 'locked';
    }
    function starsOf(P, n) { var J = P.jr; return J && J.best[n] !== undefined ? J.best[n] | 0 : 0; }
    /** Nút đang tới (nút mở cao nhất chưa qua; đi hết thì nút cuối). */
    function current(P) { var J = P.jr; return J ? Math.min(J.reached, count(P)) : 1; }
    /** Vào nút n (mọi lần vào, kể cả chơi lại): đếm lần thử (câu khen "lần đầu"). */
    function onStart(P, n) {
        var J = P.jr || ensure(P);
        J.tries[n] = (J.tries[n] | 0) + 1;
        J.last = n;
        return J.tries[n];
    }
    function seeIntro(P) { var J = ensure(P); J.seenIntro = true; }

    /** [[mã, số]..] -> { coin, magnet, claw, shrinker, paper } */
    function rewardObj(list) {
        var r = {}, i;
        for (i = 0; list && i < list.length; i++) {
            var k = ITEM[list[i][0]];
            if (k) r[k] = (r[k] || 0) + (list[i][1] | 0);
        }
        return r;
    }
    /** Cộng thưởng rương vào hồ sơ: xu + booster như HBMeta.grant, mảnh thư vào P.jr.paper. */
    function grant(P, list) {
        var r = rewardObj(list);
        if (typeof HBMeta !== 'undefined' && HBMeta.grant) HBMeta.grant(P, r);
        else {
            if (r.coin) P.coins += r.coin;
            var b = ['magnet', 'claw', 'shrinker'];
            for (var i = 0; i < b.length; i++) if (r[b[i]]) P.boost[b[i]] = (P.boost[b[i]] | 0) + r[b[i]];
        }
        if (r.paper && P.jr) P.jr.paper = (P.jr.paper | 0) + r.paper;
        return r;
    }
    /**
     * Extra Bonus rương (đã xem QC): nhân đôi xu + booster (gốc ảnh 116 "x40 + shrinker x1"; cuộn giấy KHÔNG nhân - ảnh 97) ->
     * cộng thêm đúng phần xu / booster của rương. Trả số xu cộng thêm.
     */
    function chestBonus(P, list) {
        var r = rewardObj(list), add = {}, b = ['magnet', 'claw', 'shrinker'], i;
        if (r.coin) add.coin = r.coin;
        for (i = 0; i < b.length; i++) if (r[b[i]]) add[b[i]] = r[b[i]];
        if (typeof HBMeta !== 'undefined' && HBMeta.grant) HBMeta.grant(P, add);
        else {
            if (add.coin) P.coins += add.coin;
            for (i = 0; i < b.length; i++) if (add[b[i]]) P.boost[b[i]] = (P.boost[b[i]] | 0) + add[b[i]];
        }
        return add.coin | 0;
    }
    /** Thanh rương hiện tại: { index (mốc 0-based), progress, target, rewards [[mã, số]..] }. */
    function chest(P) { var J = P.jr || ensure(P); return HBJourney.chest(J.theme, J.stars); }

    /**
     * Thắng nút n sau `secs` giây (giờ chuẩn T = nodes[n-1].time; sao theo giờ CÒN LẠI). items / ducks = vật sự kiện / vịt Derby
     * nhặt được trong màn (bàn đưa vào, có thì cộng vào sự kiện / Derby như màn chính). Trả:
     *   { n, stars, best, added, first (lần vào đầu, chưa chơi lại), newNode (lần đầu qua nút), secs, time, left, next (nút kế, 0 =
     *     hết), encourage {key, pct}, chestBefore / chest ({index, progress, target, rewards} trước / sau), chestsOpened [{index,
     *     rewards, r {coin, ...}}] (đã cộng vào hồ sơ), items, ducks, event [...], rank }
     */
    function onWin(P, n, secs, items, ducks, now, rnd, o) {
        now = nowOf(now);
        o = o || {};
        var J = P.jr || ensure(P, now), nd = nodeOf(J, n);
        var T = nd ? nd.time : 1, rem = T - (+secs || 0), star = HBJourney.stars(rem, T);
        var old = J.best[n], first = (J.tries[n] | 0) <= 1, added = HBJourney.addedStars(old | 0, star), before = J.stars | 0;
        if (old === undefined) added = star;
        J.best[n] = old === undefined ? star : Math.max(old, star);
        var N = countOf(J);
        if (n >= J.reached && n < N) J.reached = n + 1;
        J.stars = before + added;
        J.last = n;
        var opened = HBJourney.chestsOpened(J.theme, before, J.stars), i;
        for (i = 0; i < opened.length; i++) { opened[i].r = grant(P, opened[i].rewards); J.chestIdx = (J.chestIdx | 0) + 1; }
        var res = { n: n, stars: star, best: J.best[n], added: added, first: first, newNode: old === undefined, secs: +secs || 0, time: T,
                    left: Math.max(0, rem), next: n < N ? n + 1 : 0, encourage: HBJourney.encourage(first, star, rnd),
                    chestBefore: HBJourney.chest(J.theme, before), chest: HBJourney.chest(J.theme, J.stars), chestsOpened: opened,
                    items: items | 0, ducks: ducks | 0, event: [], rank: null };
        // vật sự kiện / vịt nhặt trong màn Journey: cộng như màn chính (chỉ khi sự kiện / Derby đang chạy)
        if (typeof HBMeta !== 'undefined') {
            if (res.items > 0 && HBMeta.eventAdd) res.event = HBMeta.eventAdd(P, res.items, now);
            if (res.ducks > 0 && HBMeta.derbyOn && HBMeta.derbyOn(P, now)) res.rank = HBMeta.derbyWin(P, res.ducks, P.level, now);
            // heo đất tính cả lượt thắng Journey (gốc ảnh 111 -> 112 -> 113: J9 xong heo chạm mốc 100 trước Challenge Complete)
            if (HBMeta.piggyWin) res.piggy = HBMeta.piggyWin(P, now);
            // chuỗi ngày (DailyStreakDataManager.AddStreak: lần thắng đầu trong ngày, cả Journey) + bé cứu (FLUFFY_SAVE) - QA_31_450 #5
            P.rescued = (P.rescued | 0) + (o.eaten | 0);
            if (HBMeta.streakWin) {
                if (HBMeta.streakOffer(P, now)) { res.rescue = { cur: P.streak.cur }; HBMeta.streakOffered(P); }
                else res.streak = HBMeta.streakWin(P, now);
            }
            // Pinata: lượt thắng Journey cũng đếm; gom được pinata ở nút này -> Pinata Party trước Challenge Complete
            res.pinata = o.pinata | 0;
            if (HBMeta.pinataWin) HBMeta.pinataWin(P, J.p | 0, n, allDone(J) ? 0 : Math.min(J.reached, N));
        }
        return res;
    }

    function reset() { _d = null; }

    return { DAY: DAY, ITEM: ITEM, data: data, cfg: cfg, open: open, ensure: ensure, left: left, fmtLeft: fmtLeft, node: node, nodeOf: nodeOf,
             count: count, status: status, starsOf: starsOf, current: current, onStart: onStart, seeIntro: seeIntro,
             rewardObj: rewardObj, grant: grant, chestBonus: chestBonus, chest: chest, onWin: onWin, reset: reset, readText: null };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBJMeta; }
