// FILE: src/jsGames/HopBox/HBBot.js
/**
 * Bot chơi HopBox - cho harness (tools/hopbox/sim-test.js) và nút bot của gói test. Không đụng cc.
 * Mỗi "nước" = một sự kiện (HBSolver.listEvents): kéo hố đi đường êm tới chỗ bước kế tiếp nuốt được bé, rồi bước đó.
 *
 *   var r = HBBot.play(lv, 'greedy' | 'newbie' | 'solver', seed, { maxDrags: 300 });
 *     -> { win, stuck, drags, steps, eaten, ms }
 *   var bot = HBBot.create(board, 'greedy', seed);  bot.next() -> { p, dx, dy } | null   (bước lưới kế tiếp cho nút bot)
 *
 * greedy: chọn sự kiện nuốt nhiều nhất (đầy hố cộng thêm), hoà thì ngẫu nhiên.
 * newbie: 40 % chọn bừa một sự kiện, còn lại như greedy; 10 % dời bừa một hố (người mới hay kéo thử).
 * solver: theo lời giải của HBSolver (mode 'solve').
 * Hết sự kiện: dời chỗ 1 hố (chọn nước mở ra nhiều sự kiện nhất), tối đa 4 lần liền; vẫn hết thì "kẹt" (thua).
 *
 * human: NGƯỜI MỚI thực tế hơn (đo độ khó cho bộ sinh + bảng độ khó gốc / mình - tools/hopbox/measure-hard.js):
 *   - KHÔNG nhìn trước (không thử nước như greedy): chọn ngẫu nhiên có trọng số exp(1.2 x số bé ăn + 2.5 x đầy khay
 *     - 0.5 x quãng kéo êm), chỉ xét nước có quãng kéo <= 5 ô nếu có (khay GẦN trước; xa chỉ khi không còn nước gần);
 *   - hết nước ăn: dời 1 khay (thử 8 nước dời, chọn nước mở nhiều nước ăn nhất - người nhìn thấy khay nào chắn đường);
 *   - dời 5 lần liền vẫn không ăn được = KẸT -> chơi lại từ đầu (tối đa 3 lần).
 *   Trả thêm { firstWin, restarts, relocs }: thắng ngay lần đầu, số lần chơi lại, số lần dời khay.
 */
var HBBot = (function () {

    function scoreEvent(b, e, snap) {
        var before = b.eaten, gl = b.goalLeft(), n;
        n = HBSolver.applyEvent(b, e);
        var sc = n < 0 ? -1e9 : (b.eaten - before) * 10 + (gl - b.goalLeft()) * 25 - n * 0.1 + (b.isWin() ? 1000 : 0);
        b.restore(snap);
        return sc;
    }

    function chooseEvent(b, kind, rng) {
        var evs = HBSolver.listEvents(b, false), k, best = [], bs = -1e18, sc, snap;
        if (!evs.length) { return null; }
        if (kind === 'newbie' && rng.next() < 0.4) { return evs[rng.int(0, evs.length - 1)]; }
        snap = b.snapshot();
        for (k = 0; k < evs.length; k++) {
            sc = scoreEvent(b, evs[k], snap);
            if (sc > bs + 1e-9) { bs = sc; best = [evs[k]]; } else if (Math.abs(sc - bs) <= 1e-9) { best.push(evs[k]); }
        }
        return best[rng.int(0, best.length - 1)];
    }
    function quietMoves(b) {
        var evs = HBSolver.listEvents(b, true), quiet = [], k;
        for (k = 0; k < evs.length; k++) { if (!evs[k].eat.length) { quiet.push(evs[k]); } }
        return quiet;
    }
    function relocateRandom(b, rng) {
        var quiet = quietMoves(b);
        if (!quiet.length) { return -1; }
        return HBSolver.applyEvent(b, quiet[rng.int(0, quiet.length - 1)]);
    }
    // hết nước nuốt: thử tối đa 24 nước dời chỗ, chọn nước mở ra nhiều sự kiện nhất (người chơi dời hố cho hố khác đi qua)
    function relocateSmart(b, rng) {
        var quiet = rng.shuffle(quietMoves(b)), k, best = null, bs = -1, n, snap = b.snapshot();
        for (k = 0; k < quiet.length && k < 24; k++) {
            if (HBSolver.applyEvent(b, quiet[k]) < 0) { b.restore(snap); continue; }
            n = HBSolver.listEvents(b, false).length;
            b.restore(snap);
            if (n > bs) { bs = n; best = quiet[k]; }
        }
        if (!best) { return -1; }
        return HBSolver.applyEvent(b, best);
    }

    // người mới: chọn nước ăn có trọng số, không nhìn trước; khay gần trước
    function pickHuman(b, evs, rng) {
        var k, minL = 1e9, cand = [], ws = [], s = 0, e, L, w, fill, r;
        for (k = 0; k < evs.length; k++) { if (evs[k].path.length < minL) { minL = evs[k].path.length; } }
        var sight = Math.max(5, minL);
        for (k = 0; k < evs.length; k++) {
            e = evs[k]; L = e.path.length;
            if (L > sight) { continue; }
            fill = b.remaining(e.p) <= e.eat.length ? 1 : 0;
            w = Math.exp(1.2 * e.eat.length + 2.5 * fill - 0.5 * L);
            cand.push(e); ws.push(w); s += w;
        }
        r = rng.next() * s;
        for (k = 0; k < cand.length; k++) { r -= ws[k]; if (r <= 0) { return cand[k]; } }
        return cand[cand.length - 1];
    }
    function relocateLook(b, rng, tries, rec) {
        var quiet = rng.shuffle(quietMoves(b)), k, best = null, bs = -1, n, snap = b.snapshot();
        for (k = 0; k < quiet.length && k < tries; k++) {
            if (HBSolver.applyEvent(b, quiet[k]) < 0) { b.restore(snap); continue; }
            n = HBSolver.listEvents(b, false).length + rng.next() * 0.5;
            b.restore(snap);
            if (n > bs) { bs = n; best = quiet[k]; }
        }
        if (!best) { return -1; }
        if (rec) { recordEvent(b, best, rec); }
        return HBSolver.applyEvent(b, best);
    }
    // ghi các bước lưới của 1 sự kiện (trước khi áp) -> lời giải [[id, dx, dy]..]
    function recordEvent(b, e, rec) {
        var k;
        for (k = 0; k < e.path.length; k++) { rec.push([b.pid[e.p], e.path[k][0], e.path[k][1]]); }
        if (e.dx || e.dy) { rec.push([b.pid[e.p], e.dx, e.dy]); }   // sự kiện = quãng êm + bước cuối (applyEvent)
    }
    // Bot "người mới": không nhìn trước, kẹt thì dời khay (thử 8 nước em, chọn nước mở nhiều nước ăn nhất), 5 lần dời liền = chơi
    // lại (tối đa o.restarts). o.look1: "tham lam nhìn 1 bước" - trong các nước ăn, ưu tiên nước để lại NHIỀU nước ăn sau đó.
    // Đếm cấu trúc (so với gốc): dec = số lần quyết định, evSum = tổng số nước ăn có, zero = lần KHÔNG có nước ăn,
    // ep = số đợt kẹt, deep = đợt kẹt phải dời >= 2 khay liền. o.record: trả lời giải của lần thắng (res.sol).
    function playHuman(lv, seed, o) {
        var t0 = Date.now(), rng = HBTune.rng(seed >>> 0), maxR = o.restarts === undefined ? 3 : o.restarts;
        var K = o.relocMax || 5, maxDrags = o.maxDrags || 300, att, b, consec, drags, evs, e, n, rec = null;
        var res = { win: false, firstWin: false, restarts: 0, relocs: 0, relocs1: 0, drags: 0, steps: 0, eaten: 0, total: 0, stuck: false,
            dec: 0, evSum: 0, zero: 0, ep: 0, deep: 0 };
        for (att = 0; att <= maxR; att++) {
            b = HBCore.create(lv, { events: false }); consec = 0; drags = 0;
            rec = o.record ? [] : null;
            res.total = b.totalCats;
            while (!b.isWin() && drags < maxDrags) {
                evs = HBSolver.listEvents(b, false);
                res.dec++; res.evSum += evs.length;
                if (evs.length) {
                    e = o.look1 ? pickLook1(b, evs, rng) : pickHuman(b, evs, rng);
                    if (rec) { recordEvent(b, e, rec); }
                    n = HBSolver.applyEvent(b, e);
                    if (n < 0) { res.bug = true; break; }
                    res.steps += n; drags++; consec = 0;
                    continue;
                }
                res.zero++;
                if (consec === 0) { res.ep++; }
                if (consec === 1) { res.deep++; }
                if (consec >= K) { break; }
                n = relocateLook(b, rng, 8, rec);
                if (n <= 0) { break; }
                res.steps += n; drags++; consec++; res.relocs++;
                if (att === 0) { res.relocs1++; }
            }
            res.drags += drags;
            res.eaten = b.eaten;
            if (b.isWin()) { res.win = true; res.firstWin = att === 0; if (rec) { res.sol = rec; } break; }
            if (res.bug) { break; }
            res.restarts++;
        }
        res.stuck = !res.win;
        res.ms = Date.now() - t0;
        return res;
    }
    // nhìn 1 bước: điểm = như pickHuman + số nước ăn còn lại sau nước đó (thử tối đa 6 nước tốt nhất)
    function pickLook1(b, evs, rng) {
        var snap = b.snapshot(), k, best = null, bs = -1e9, sc, lst = evs.slice(0);
        lst.sort(function (x, y) { return (y.eat.length - y.path.length * 0.3) - (x.eat.length - x.path.length * 0.3); });
        for (k = 0; k < lst.length && k < 6; k++) {
            if (HBSolver.applyEvent(b, lst[k]) < 0) { b.restore(snap); continue; }
            sc = 1.2 * lst[k].eat.length + (b.isWin() ? 100 : HBSolver.listEvents(b, false).length) - 0.3 * lst[k].path.length + rng.next() * 0.8;
            b.restore(snap);
            if (sc > bs) { bs = sc; best = lst[k]; }
        }
        return best || pickHuman(b, evs, rng);
    }

    function play(lv, kind, seed, o) {
        o = o || {};
        if (kind === 'human') { return playHuman(lv, seed, o); }
        var t0 = Date.now(), rng = HBTune.rng(seed >>> 0), b = HBCore.create(lv, { events: false }), drags = 0, steps = 0;
        var maxDrags = o.maxDrags || 400, reloc = 0, e, n, plan = null, pi = 0;
        if (kind === 'solver') {
            var s = HBSolver.create(b, { mode: 'solve', nodes: o.nodes || 200000 });
            s.run();
            if (s.status !== 'solved') { return { win: false, stuck: true, drags: 0, steps: 0, eaten: 0, ms: Date.now() - t0, solver: s.status }; }
            plan = s.plan;
        }
        while (!b.isWin() && drags < maxDrags) {
            if (plan) {
                if (pi >= plan.length) { break; }
                var a = plan[pi++], k2;
                for (k2 = 0; k2 < a.path.length; k2++) {
                    if (!b.tryStep(a.p, a.path[k2][0], a.path[k2][1])) { return fail(); }
                    steps++;
                }
                drags++;
                continue;
            }
            if (kind === 'newbie' && rng.next() < 0.1) {
                n = relocateRandom(b, rng);
                if (n > 0) { steps += n; drags++; continue; }
            }
            e = chooseEvent(b, kind, rng);
            if (!e) {
                if (reloc >= 4) { break; }
                n = relocateSmart(b, rng);
                if (n <= 0) { break; }
                reloc++; steps += n; drags++;
                continue;
            }
            n = HBSolver.applyEvent(b, e);
            if (n < 0) { return fail(); }
            reloc = 0; steps += n; drags++;
        }
        return { win: b.isWin(), stuck: !b.isWin(), drags: drags, steps: steps, eaten: b.eaten, total: b.totalCats, ms: Date.now() - t0 };
        function fail() { return { win: false, stuck: true, bug: true, drags: drags, steps: steps, eaten: b.eaten, ms: Date.now() - t0 }; }
    }

    // bot từng bước cho nút bot trong game: mỗi lần next() trả một bước lưới
    function Bot(board, kind, seed) { this.b = board; this.kind = kind || 'greedy'; this.rng = HBTune.rng(seed >>> 0 || 1); this.q = []; }
    Bot.prototype.next = function () {
        if (!this.q.length) {
            var e = chooseEvent(this.b, this.kind, this.rng), k;
            if (!e) { return null; }
            for (k = 0; k < e.path.length; k++) { this.q.push({ p: e.p, dx: e.path[k][0], dy: e.path[k][1] }); }
            if (e.dx || e.dy) { this.q.push({ p: e.p, dx: e.dx, dy: e.dy }); }
        }
        return this.q.shift();
    };

    return { play: play, create: function (b, kind, seed) { return new Bot(b, kind, seed); } };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBBot; }
