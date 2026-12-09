// FILE: src/jsGames/SweetDash/SDMeta.js
/**
 * Hệ thống ngoài ván của Gummy Rush (logic THUẦN, không cc — chạy được trong node; giờ lấy qua SDMeta.now() để harness tua):
 *   - MẠNG (LIVES): tối đa 5, mỗi ván trừ 1 lúc bấm PLAY / CHƠI LẠI (hồi sinh trong ván không trừ), hồi 1 mạng mỗi LIFE_SEC
 *     giây kể cả khi tắt game (tính lại theo đồng hồ lúc đọc). Hết mạng = popup "Out of lives" (xem video +1 mạng).
 *     REPORT nghiên cứu không ghi số hồi mạng -> 5 phút / mạng (khớp đồng hồ "4:59" của mockup đã duyệt), để ở CFG.
 *   - CẤP / XP: mỗi ván cộng XP = điểm / 20 (tối thiểu 10); lên cấp cần 200 x cấp XP (cấp 5 cần 1000 như mockup "780 / 1000");
 *     lên cấp nhận GEMS (2, mỗi 5 cấp 8 — kinh tế chốt 02/12, runner-work/eco/SPEC_KINH_TE.md).
 *   - BẢNG XẾP HẠNG TUẦN (cục bộ, không mạng): bạn + 4 đối thủ bot. Điểm bot theo KỶ LỤC của bạn (x 1,30 / 1,12 / 0,86 /
 *     0,70, lệch ngẫu nhiên theo tuần, tăng dần trong tuần); điểm của bạn = điểm cao nhất TRONG TUẦN. Tuần bắt đầu thứ Hai 00:00
 *     giờ máy; sang tuần mới thì làm lại. Tab WORLD 2 / 3 khoá (mở ở cấp 10 / 20 — chưa có nội dung).
 *     THƯỞNG TUẦN: sang tuần mới mà tuần cũ có điểm (best > 0) -> hạng tuần cũ (bot ở cuối tuần, cùng hạt tuần cũ) -> chờ nhận
 *     p.wkPay = { rank, gems: SDData.RANK_GEMS[hạng - 1] } (sảnh bật popup WEEKLY REWARD, claimWeek cộng ngọc + xoá).
 *
 *   SDMeta.lives(p) -> { n, max, next (giây tới mạng sau, 0 = đầy) }   SDMeta.useLife(p) -> true | false
 *   SDMeta.addLife(p)   SDMeta.endRun(p, score, stats) -> { xp, lvUp, gems, lv, done }   SDMeta.ranking(p) -> { rows, left, you }
 *
 * Ngoài ván (02/12, số trong SDData; mọi hàm sửa hồ sơ p tại chỗ, trả mã 'ok' | 'money' | 'level' | 'owned' | 'none' | 'max' |
 * 'limit' hoặc phần thưởng; người gọi tự SDSave.flush()):
 *   hero / thú: buyHero / upHero / useHero, buyPet / upPet / usePet ('' = không thú); mua khi cấp người chơi < row.lv -> 'level'
 *     (kiểm trước tiền), canLv(p, row) hỏi nhanh cho UI
 *   thưởng tuần: claimWeek(p) -> { rank, gems } | 'none'
 *   kho báu: slots(p) (2, ô 3 ở cấp SLOT3_LV), draw(p, 'gems' | 'free' | 'ticket', rnd) -> { id, rar, stars, isNew, up, coins },
 *     freeLeft(p) (giây tới lượt miễn phí), equip(p, ô, id | null)
 *   cửa hàng: shopGift / shopPile / shopVidGems (sau video, giới hạn / ngày), shopBag(p, i) (ngọc -> xu)
 *   nhiệm vụ ngày: missions(p) (5 nhiệm vụ của hôm nay), claimChest(p, i); thành tích: achList(p), claimAch(p, k)
 *   quà ngày: loginState(p) -> { idx, can }, claimLogin(p, x2); boost: buyBoost(p, id), rndBoost(p, rnd), takeBoosts(p)
 */
var SDMeta = (function () {
    var CFG = {
        LIVES_MAX: 5, LIFE_SEC: 300,
        XP_DIV: 20, XP_MIN: 10, XP_STEP: 200,
        GEMS_LV: 2, GEMS_LV5: 8,            // kinh tế chốt 02/12 (SPEC_KINH_TE.md mục 2)
        BOTS: [['Mia', 1.30, 'av_mia'], ['Max', 1.12, 'av_max'], ['Leo', 0.86, 'av_leo'], ['Amy', 0.70, 'av_amy']],
        BOT_BASE: 3000,          // chưa có kỷ lục: bot quanh 3000 điểm
        BOT_GROW: 0.15,          // bot tăng thêm tới 15 % về cuối tuần
        WORLD_LV: [1, 10, 20]    // cấp mở tab WORLD 1 / 2 / 3
    };
    var WEEK_MS = 7 * 86400000;
    var _skew = 0;               // harness: tua đồng hồ (ms)

    function now() { return Date.now() + _skew; }

    function need(lv) { return CFG.XP_STEP * Math.max(1, lv); }

    /** Đọc mạng (tự hồi theo giờ). Sửa p.lives tại chỗ. */
    function lives(p) {
        var L = p.lives, t = now(), ms = CFG.LIFE_SEC * 1000;
        if (!L || typeof L !== 'object') L = p.lives = { n: CFG.LIVES_MAX, t: t };
        L.n = Math.max(0, Math.min(CFG.LIVES_MAX, L.n | 0));
        if (!(L.t > 0) || L.t > t) L.t = t;                   // đồng hồ lùi: tính lại từ bây giờ
        if (L.n >= CFG.LIVES_MAX) { L.t = t; return { n: L.n, max: CFG.LIVES_MAX, next: 0 }; }
        var k = Math.floor((t - L.t) / ms);
        if (k > 0) {
            L.n = Math.min(CFG.LIVES_MAX, L.n + k);
            L.t = L.n >= CFG.LIVES_MAX ? t : L.t + k * ms;
        }
        var next = L.n >= CFG.LIVES_MAX ? 0 : Math.max(1, Math.ceil((L.t + ms - t) / 1000));
        return { n: L.n, max: CFG.LIVES_MAX, next: next };
    }

    function useLife(p) {
        var s = lives(p);
        if (s.n <= 0) return false;
        if (s.n >= CFG.LIVES_MAX) p.lives.t = now();          // đang đầy: đồng hồ hồi bắt đầu từ lúc dùng
        p.lives.n = s.n - 1;
        return true;
    }

    function addLife(p, k) {
        lives(p);
        p.lives.n = Math.min(CFG.LIVES_MAX, p.lives.n + (k || 1));
        if (p.lives.n >= CFG.LIVES_MAX) p.lives.t = now();
    }

    /** "4:59" (giây -> phút:giây). */
    function clock(sec) {
        sec = Math.max(0, Math.ceil(sec));
        var m = Math.floor(sec / 60), s = sec % 60;
        return m + ':' + (s < 10 ? '0' : '') + s;
    }

    /** Hết ván: cộng XP, lên cấp (có thể nhiều cấp), gems; ghi điểm tuần; stats (nếu có) -> thống kê + nhiệm vụ ngày. */
    function endRun(p, score, stats) {
        if (!(p.lv > 0)) p.lv = 1;
        p.xp = Math.max(0, p.xp | 0);
        var gain = Math.max(CFG.XP_MIN, Math.floor((score || 0) / CFG.XP_DIV)), up = 0, gems = 0;
        p.xp += gain;
        while (p.xp >= need(p.lv)) {
            p.xp -= need(p.lv);
            p.lv++;
            up++;
            gems += p.lv % 5 === 0 ? CFG.GEMS_LV5 : CFG.GEMS_LV;
        }
        p.gems = Math.max(0, (p.gems | 0) + gems);
        week(p);
        if (score > p.wk.best) p.wk.best = score | 0;
        var done = stats ? runStats(p, score, stats) : [];
        return { xp: gain, lvUp: up, gems: gems, lv: p.lv, done: done };
    }

    // ================================================================== ngoài ván (SDData)
    /** Mã ngày theo giờ máy: yyyymmdd. */
    function dayId(t) {
        var d = new Date(t === undefined ? now() : t);
        return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    }

    function pay(p, price) {
        if (!price) return true;
        if (price.c) { if ((p.coins | 0) < price.c) return false; p.coins -= price.c; }
        else if (price.g) { if ((p.gems | 0) < price.g) return false; p.gems -= price.g; }
        return true;
    }

    /** Đủ cấp người chơi để mua dòng `row` (row.lv; không có = luôn đủ). */
    function canLv(p, row) { return !row || !row.lv || (p.lv | 0) >= row.lv; }
    function buy(p, map, row) {
        if (!row) return 'none';
        if (map[row.id]) return 'owned';
        if (!canLv(p, row)) return 'level';
        if (!pay(p, row.price)) return 'money';
        map[row.id] = 1;
        return 'ok';
    }
    function up(p, map, id) {
        var lv = map[id] | 0;
        if (!lv) return 'none';
        var c = SDData.upCost(id, lv);
        if (!c) return 'max';
        if ((p.coins | 0) < c) return 'money';
        p.coins -= c;
        map[id] = lv + 1;
        return 'ok';
    }
    function buyHero(p, id) { return buy(p, p.hl, SDData.hero(id)); }
    function upHero(p, id) { return up(p, p.hl, id); }
    function useHero(p, id) { if (!p.hl[id]) return 'none'; p.hero = id; return 'ok'; }
    function buyPet(p, id) { return buy(p, p.pl, SDData.pet(id)); }
    function upPet(p, id) { return up(p, p.pl, id); }
    function usePet(p, id) { if (id && !p.pl[id]) return 'none'; p.pet = id || ''; return 'ok'; }

    // ---- kho báu
    function slots(p) { return (p.lv | 0) >= SDData.SLOT3_LV ? 3 : 2; }
    function freeLeft(p) { return Math.max(0, Math.ceil(((p.tre.free || 0) + SDData.DRAW_FREE_MS - now()) / 1000)); }
    /** Bốc 1 kho báu: how 'gems' (DRAW_GEMS ngọc) | 'free' (sau video, mỗi 3 h) | 'ticket' (vé quà ngày). rnd() -> [0, 1). */
    function draw(p, how, rnd) {
        rnd = rnd || Math.random;
        var T = p.tre;
        if (how === 'free') { if (freeLeft(p) > 0) return 'limit'; T.free = now(); }
        else if (how === 'ticket') { if (T.tickets <= 0) return 'none'; T.tickets--; }
        else { if ((p.gems | 0) < SDData.DRAW_GEMS) return 'money'; p.gems -= SDData.DRAW_GEMS; }
        var r = rnd(), acc = 0, rar = 'common', k;
        for (k in SDData.DRAW_RATE) if (SDData.DRAW_RATE.hasOwnProperty(k)) { acc += SDData.DRAW_RATE[k]; if (r < acc) { rar = k; break; } }
        var pool = [], i;
        for (i = 0; i < SDData.TREASURES.length; i++) if (SDData.TREASURES[i].rar === rar) pool.push(SDData.TREASURES[i].id);
        var id = pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
        var res = { id: id, rar: rar, stars: 1, isNew: false, up: false, coins: 0 };
        if (!T.own[id]) { T.own[id] = 1; T.dup[id] = 0; res.isNew = true; return res; }
        var s = T.own[id];
        if (s >= SDData.STAR_MAX) { res.coins = SDData.RAR[rar].dupCoins; p.coins += res.coins; res.stars = s; return res; }
        T.dup[id] = (T.dup[id] | 0) + 1;
        if (T.dup[id] >= SDData.DUP_NEED[s - 1]) { T.own[id] = s + 1; T.dup[id] = 0; res.up = true; }
        res.stars = T.own[id];
        return res;
    }
    /** Đeo kho báu id vào ô (null = tháo); món đang ở ô khác thì chuyển sang. */
    function equip(p, slot, id) {
        var E = p.tre.eq;
        if (slot < 0 || slot >= slots(p)) return 'limit';
        if (id && !p.tre.own[id]) return 'none';
        for (var i = 0; i < E.length; i++) if (id && E[i] === id) E[i] = null;
        E[slot] = id || null;
        return 'ok';
    }

    // ---- cửa hàng (không IAP)
    function dayState(p) {
        var id = dayId();
        if (!p.day || p.day.id !== id) p.day = { id: id, gift: 0, pile: 0, vg: 0 };
        return p.day;
    }
    function shopGift(p) {
        var d = dayState(p), S = SDData.SHOP.gift;
        if (d.gift >= S.perDay) return 'limit';
        d.gift++; p.coins += S.coins;
        return { coins: S.coins };
    }
    function shopPile(p) {
        var d = dayState(p), S = SDData.SHOP.pile;
        if (d.pile >= S.perDay) return 'limit';
        d.pile++; p.coins += S.coins;
        return { coins: S.coins };
    }
    function shopVidGems(p) {
        var d = dayState(p), S = SDData.SHOP.vidGems;
        if (d.vg >= S.perDay) return 'limit';
        d.vg++; p.gems += S.gems;
        return { gems: S.gems, left: S.perDay - d.vg };
    }
    function shopBag(p, i) {
        var b = SDData.SHOP.bags[i];
        if (!b) return 'none';
        if ((p.gems | 0) < b.gems) return 'money';
        p.gems -= b.gems; p.coins += b.coins;
        return { coins: b.coins };
    }

    // ---- nhiệm vụ ngày + thành tích
    /** 5 nhiệm vụ của hôm nay (chọn tất định theo ngày: cùng ngày cùng bộ), điểm = độ khó. */
    function missions(p) {
        var id = dayId();
        if (p.miss && p.miss.id === id) return p.miss;
        var pool = SDData.MISSIONS.slice(), list = [], i;
        for (i = 0; i < SDData.MISS_DIFF.length && pool.length; i++) {
            var j = Math.floor(rnd(id * 31 + i * 7919) * pool.length), m = pool.splice(j, 1)[0], d = SDData.MISS_DIFF[i];
            list.push({ k: m.k, op: m.op, d: d, goal: m.goal[d - 1], prog: 0, done: false });
        }
        p.miss = { id: id, list: list, pts: 0, chest: [0, 0, 0] };
        return p.miss;
    }
    /** Cộng một ván vào thống kê + nhiệm vụ ngày. Trả danh sách nhiệm vụ vừa xong. */
    function runStats(p, score, s) {
        var st = p.st, k, i;
        var add = { runs: 1, meters: s.meters | 0, candies: s.candies | 0, coins: s.coins | 0, fevers: s.fevers | 0,
                    smash: s.smash | 0, jumps: s.jumps | 0, skill: s.skill | 0, pet: s.pet | 0 };
        for (k in st) if (st.hasOwnProperty(k) && add[k] !== undefined) st[k] += add[k];
        var M = missions(p), done = [];
        for (i = 0; i < M.list.length; i++) {
            var m = M.list[i];
            if (m.done) continue;
            if (m.op === 'max') m.prog = Math.max(m.prog, score | 0);
            else m.prog += add[m.k] | 0;
            if (m.prog >= m.goal) { m.prog = m.goal; m.done = true; M.pts += m.d; done.push(m); }
        }
        return done;
    }
    function claimChest(p, i) {
        var M = missions(p), C = SDData.CHESTS[i];
        if (!C) return 'none';
        if (M.chest[i]) return 'owned';
        if (M.pts < C.at) return 'limit';
        M.chest[i] = 1;
        p.coins += C.coins || 0; p.gems += C.gems || 0;
        return { coins: C.coins || 0, gems: C.gems || 0 };
    }
    function achValue(p, k) {
        if (k === 'best') return p.best | 0;
        if (k === 'heroes') { var n = 0; for (var id in p.hl) if (p.hl.hasOwnProperty(id)) n++; return n; }
        return p.st[k] | 0;
    }
    /** Thành tích: [{ k, tier (đã nhận), goal (bậc kế, 0 = hết), value, ready }]. */
    function achList(p) {
        var out = [];
        for (var i = 0; i < SDData.ACH.length; i++) {
            var a = SDData.ACH[i], t = p.ach[a.k] | 0, goal = a.tiers[t] || 0, v = achValue(p, a.k);
            out.push({ k: a.k, tier: t, goal: goal, value: v, ready: goal > 0 && v >= goal });
        }
        return out;
    }
    function claimAch(p, k) {
        var a = null, i;
        for (i = 0; i < SDData.ACH.length; i++) if (SDData.ACH[i].k === k) a = SDData.ACH[i];
        if (!a) return 'none';
        var t = p.ach[k] | 0, goal = a.tiers[t];
        if (!goal) return 'max';
        if (achValue(p, k) < goal) return 'limit';
        p.ach[k] = t + 1;
        var r = SDData.ACH_PAY[Math.min(t, SDData.ACH_PAY.length - 1)];
        p.coins += r.coins; p.gems += r.gems;
        return { coins: r.coins, gems: r.gems };
    }

    // ---- quà ngày 7 ngày
    function loginState(p) { return { idx: p.login.idx | 0, can: p.login.last !== dayId() }; }
    function claimLogin(p, x2) {
        var L = p.login;
        if (L.last === dayId()) return 'limit';
        var d = SDData.DAILY[(L.idx | 0) % SDData.DAILY.length], k = x2 ? 2 : 1, out = { coins: 0, gems: 0, draw: 0 };
        out.coins = (d.coins || 0) * k; out.gems = (d.gems || 0) * k; out.draw = (d.draw || 0) * k;
        p.coins += out.coins; p.gems += out.gems; p.tre.tickets += out.draw;
        L.last = dayId(); L.idx = ((L.idx | 0) + 1) % SDData.DAILY.length;
        return out;
    }

    // ---- boost trước ván
    function buyBoost(p, id) {
        var b = null;
        for (var i = 0; i < SDData.BOOSTS.length; i++) if (SDData.BOOSTS[i].id === id) b = SDData.BOOSTS[i];
        if (!b) return 'none';
        if (p.ready[id]) return 'owned';
        if ((p.coins | 0) < b.price) return 'money';
        p.coins -= b.price; p.ready[id] = 1;
        return 'ok';
    }
    /** RANDOM BOOST (sau video): 1 loại chưa có trong RND_BOOSTS. Trả id hoặc 'limit'. */
    function rndBoost(p, r) {
        var pool = [];
        for (var i = 0; i < SDData.RND_BOOSTS.length; i++) if (!p.ready[SDData.RND_BOOSTS[i]]) pool.push(SDData.RND_BOOSTS[i]);
        if (!pool.length) return 'limit';
        var id = pool[Math.min(pool.length - 1, Math.floor((r || Math.random)() * pool.length))];
        p.ready[id] = 1;
        return id;
    }
    /** Lấy boost đã mua cho ván này (xoá khỏi hồ sơ). */
    function takeBoosts(p) { var b = p.ready || {}; p.ready = {}; return b; }

    /** Mốc tuần (thứ Hai 00:00 giờ máy). */
    function weekStart(t) {
        var d = new Date(t);
        var day = (d.getDay() + 6) % 7;                      // thứ Hai = 0
        var m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day, 0, 0, 0, 0);
        return m.getTime();
    }

    /** Sang tuần mới: tuần cũ có điểm -> hạng tuần cũ (bot cuối tuần) -> p.wkPay chờ nhận (còn chờ thì cộng dồn ngọc). */
    function week(p) {
        var t = now(), id = weekStart(t);
        if (!p.wk || typeof p.wk !== 'object' || p.wk.id !== id) {
            var old = p.wk && typeof p.wk === 'object' ? p.wk : null;
            if (old && (old.best | 0) > 0 && old.id < id) {
                var rk = table(p, old.id, 1, old.best | 0).you, g = SDData.RANK_GEMS[rk - 1] || 0;
                var prev = p.wkPay && typeof p.wkPay === 'object' ? p.wkPay.gems | 0 : 0;
                p.wkPay = { rank: rk, gems: g + prev };
            }
            p.wk = { id: id, best: 0 };
        }
        return p.wk;
    }

    /** Nhận thưởng tuần đang chờ: cộng ngọc, xoá. */
    function claimWeek(p) {
        week(p);
        var w = p.wkPay;
        if (!w || typeof w !== 'object' || !(w.gems > 0)) { p.wkPay = null; return 'none'; }
        p.gems = (p.gems | 0) + (w.gems | 0);
        p.wkPay = null;
        return { rank: w.rank | 0, gems: w.gems | 0 };
    }

    function rnd(seed) {     // mulberry32 một lần
        var t = (seed + 0x6D2B79F5) | 0;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    /** Bảng tuần: 5 hàng sắp giảm dần. Trả { rows: [{ name, score, av, you }], left: giây tới hết tuần, you: hạng }. */
    function ranking(p) {
        var w = week(p), t = now(), frac = Math.max(0, Math.min(1, (t - w.id) / WEEK_MS));
        var T = table(p, w.id, frac, w.best | 0);
        return { rows: T.rows, left: Math.max(0, Math.floor((w.id + WEEK_MS - t) / 1000)), you: T.you };
    }

    /** Bảng tuần mốc wid ở tiến độ tuần frac (0..1), điểm bạn `best`: { rows (sắp giảm dần), you (hạng) }. */
    function table(p, wid, frac, best) {
        var base = Math.max(CFG.BOT_BASE, p.best | 0), rows = [], i;
        for (i = 0; i < CFG.BOTS.length; i++) {
            var b = CFG.BOTS[i], r = rnd(Math.floor(wid / 1000) + i * 977);
            var sc = base * b[1] * (0.92 + r * 0.16) * (1 + CFG.BOT_GROW * frac);
            rows.push({ name: b[0], score: Math.round(sc / 10) * 10, av: b[2], you: false });
        }
        rows.push({ name: 'You', score: best | 0, av: 'av_you', you: true });
        rows.sort(function (a, b) { return b.score - a.score || (a.you ? -1 : 1); });
        var you = 0;
        for (i = 0; i < rows.length; i++) if (rows[i].you) you = i + 1;
        return { rows: rows, you: you };
    }

    /** "2d 14h" / "5h 12m" / "12m". */
    function left(sec) {
        var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
        if (d > 0) return d + 'd ' + h + 'h';
        if (h > 0) return h + 'h ' + m + 'm';
        return Math.max(1, m) + 'm';
    }

    return { CFG: CFG, now: now, need: need, lives: lives, useLife: useLife, addLife: addLife, clock: clock, endRun: endRun,
             week: week, weekStart: weekStart, ranking: ranking, claimWeek: claimWeek, canLv: canLv, left: left, _skew: function (ms) { _skew += ms; return _skew; },
             dayId: dayId, buyHero: buyHero, upHero: upHero, useHero: useHero, buyPet: buyPet, upPet: upPet, usePet: usePet,
             slots: slots, freeLeft: freeLeft, draw: draw, equip: equip, shopGift: shopGift, shopPile: shopPile,
             shopVidGems: shopVidGems, shopBag: shopBag, missions: missions, runStats: runStats, claimChest: claimChest,
             achList: achList, claimAch: claimAch, loginState: loginState, claimLogin: claimLogin, buyBoost: buyBoost,
             rndBoost: rndBoost, takeBoosts: takeBoosts };
})();
