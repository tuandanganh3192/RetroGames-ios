// FILE: src/jsGames/SweetDash/SDMeta.js
/**
 * Hệ thống ngoài ván của Gummy Rush (logic THUẦN, không cc — chạy được trong node; giờ lấy qua SDMeta.now() để harness tua):
 *   - MẠNG (LIVES): tối đa 5, mỗi ván trừ 1 lúc bấm PLAY / CHƠI LẠI (hồi sinh trong ván không trừ), hồi 1 mạng mỗi LIFE_SEC
 *     giây kể cả khi tắt game (tính lại theo đồng hồ lúc đọc). Hết mạng = popup "Out of lives" (xem video +1 mạng).
 *     REPORT nghiên cứu không ghi số hồi mạng -> 5 phút / mạng (khớp đồng hồ "4:59" của mockup đã duyệt), để ở CFG.
 *   - CẤP / XP: mỗi ván cộng XP = điểm / 20 (tối thiểu 10); lên cấp cần 200 x cấp XP (cấp 5 cần 1000 như mockup "780 / 1000");
 *     lên cấp nhận GEMS (2, mỗi 5 cấp 8 — kinh tế chốt 02/12, runner-work/eco/SPEC_KINH_TE.md).
 *   - BẢNG XẾP HẠNG TUẦN (cục bộ, không mạng): giải 25 người = bạn + 24 bot, tên + avatar đổi mỗi tuần (luật + số: khối LG dưới
 *     weekStart). Điểm của bạn = điểm cao nhất TRONG TUẦN. Tuần bắt đầu thứ Hai 00:00 giờ máy; sang tuần mới thì làm lại.
 *     Chỉ một world (anh 02/12: bỏ tab WORLD).
 *     THƯỞNG TUẦN: sang tuần mới mà tuần cũ có điểm (best > 0) -> hạng tuần cũ (bot ở cuối tuần, cùng hạt + điểm chuẩn tuần cũ)
 *     -> hạng có thưởng (rankGems: 1-5 SDData.RANK_GEMS, 6-10 LG.BAND) thì chờ nhận p.wkPay = { rank, gems } (sảnh bật popup
 *     WEEKLY REWARD, claimWeek cộng ngọc + xoá).
 *
 *   SDMeta.lives(p) -> { n, max, next (giây tới mạng sau, 0 = đầy) }   SDMeta.useLife(p) -> true | false
 *   SDMeta.addLife(p)   SDMeta.endRun(p, score, stats) -> { xp, lvUp, gems, lv, done }   SDMeta.ranking(p) -> { rows, left, you, n }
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
        XP_DIV: 80, XP_MIN: 10, XP_STEP: 200,      // 02/12: điểm / ván 15417 -> 60305 (đường kẹo liền + lưới FEVER, combo giữ lâu) -> 20 thành 80, XP / ván giữ ~770
        GEMS_LV: 2, GEMS_LV5: 8,            // kinh tế chốt 02/12 (SPEC_KINH_TE.md mục 2)
        RANK_N: 25               // bảng xếp hạng tuần: giải 25 người (bạn + 24 bot) — luật + số ở LG (dưới weekStart)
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
    /** Combo ẩn của hero hid vừa kích trong ván: lần ĐẦU -> ghi đã tìm ra + chờ popup SECRET COMBO! ở sảnh (p.cmbNew). Trả true nếu mới. */
    function comboFound(p, hid) {
        p.cmb = p.cmb || {};
        if (!hid || p.cmb[hid]) return false;
        p.cmb[hid] = 1;
        p.cmbNew = hid;
        return true;
    }
    /** Combo của hero hid đã tìm ra chưa. */
    function comboKnown(p, hid) { return !!(p.cmb && p.cmb[hid]); }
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

    // ================================================================== BẢNG XẾP HẠNG TUẦN (giải 25 người, cục bộ)
    /*
     * Tạo động lực (anh 02/12): mỗi tuần một GIẢI CFG.RANK_N = 25 người (bạn + 24 bot); số chỉnh bằng mô phỏng
     * (tools/sd/rank-sim.js: 3 kiểu người chơi x 400 người x 12 tuần, dùng đúng file này):
     *  - Điểm chuẩn R của tuần CHỐT lúc sang tuần (p.wk.ref), không đổi trong tuần -> bạn vừa phá kỷ lục thì bot không nhảy theo.
     *    R mới = R cũ + k x (kỷ lục tuần cũ - R cũ), k = UP khi kỷ lục cao hơn R (theo kịp người tiến bộ), DOWN khi thấp hơn (một tuần
     *    xui không tụt hẳn: người điểm thất thường không trúng hạng 1 vì may); tuần đầu của người mới (cal) R = kỷ lục tuần đó (EMA0);
     *    mỗi tuần bỏ không chơi x IDLE; người mới R = NEW_XP x XP_DIV (~0,4 ván bot giỏi: theo thang điểm kinh tế XP, đổi XP_DIV thì
     *    đổi theo); sàn FLOOR x R người mới.
     *  - Điểm cuối tuần 24 bot = R x LADDER lệch +-JIT theo hạt tuần: trên R chỉ 3 người (1,60 / 1,33 / 1,15 — hạng 1 cao rõ, với tới
     *    khi chơi đều / mạnh lên), sát R dày (khe 4-7 %) -> luôn có người ngay trên trong tầm 1-3 ván, vài người ngay dưới để thấy
     *    mình tiến; chơi như thường lệ thì cuối tuần quanh hạng 4-5.
     *  - Bot "chơi" SES..SES2 lần / tuần, lần đầu ở [0, EARLY] tuần (bình phương: dồn về đầu tuần), đạt Q0..Q1 điểm cuối; các lần
     *    sau tăng dần tới 100 % ở lần cuối (trước LAST tuần). Chưa chơi = 0. Bảng sống: giữa tuần bạn thường đứng cao hơn, đứng yên
     *    thì đối thủ vượt dần về cuối tuần.
     *  - Thưởng: hạng 1-5 SDData.RANK_GEMS (giữ nguyên), hạng 6-10 BAND 2 ngọc (mô phỏng: tổng ngọc / tuần so bảng 5 người cũ
     *    +9..+14 % trong 12 tuần đầu, từ tuần 3: -20..+17 % tuỳ kiểu người chơi).
     *  - Tên: kho NAMES 100 tên; tuần k lấy 24 tên (xáo theo hạt tuần) TRỪ tên của 2 tuần trước (tính lần lượt từ mốc EPOCH, nhớ đệm).
     *    Avatar (anh 02/12: mặt người viền vàng như mockup, Codex vẽ — trang sd_av, SDKit.AVS): mỗi tuần xáo lại, gán theo giới tính
     *    tên (NAME_F / AV_F), không trùng trong tuần; mỗi giới một vòng mặt, tuần k lấy cửa sổ dời nửa vòng -> tuần liền nhau
     *    chỉ trùng ~8 / 24 mặt (avatarsOf).
     */
    var LG = {
        BOTS: CFG.RANK_N - 1,
        LADDER: [1.60, 1.33, 1.15, 1.01, 0.95, 0.90, 0.86, 0.82, 0.79, 0.76, 0.73, 0.70, 0.66, 0.62, 0.58, 0.54, 0.50, 0.45,
                 0.40, 0.35, 0.29, 0.23, 0.17, 0.12],
        JIT: 0.03,
        NEW_XP: 300, UP: 0.8, DOWN: 0.25, EMA0: 1, IDLE: 0.9, FLOOR: 0.4,
        Q0: 0.58, Q1: 0.74, SES: 3, SES2: 7, EARLY: 0.4, LAST: 0.97,
        BAND: [[10, 2]],                     // thưởng theo khoảng hạng sau hạng 5: hạng 6-10 được 2 ngọc
        EPOCH: [2020, 0, 6]                  // thứ Hai mốc đếm tuần (giờ máy; xa về trước: đồng hồ thật luôn sau mốc, tuần liền nhau = số liền nhau)
    };
    // 100 tên ngắn quốc tế (<= 6 chữ, không người nổi tiếng / nhãn hiệu); giới tính ghi ở NAME_F (avatar cùng giới)
    var NAMES = ['Mia', 'Max', 'Leo', 'Amy', 'Kai', 'Nora', 'Theo', 'Lina', 'Omar', 'Yuki', 'Ivan', 'Sofia', 'Ravi', 'Elena', 'Tomas',
        'Hana', 'Felix', 'Zuri', 'Diego', 'Maya',
        'Lucy', 'Sam', 'Ben', 'Ella', 'Arjun', 'Chloe', 'Mateo', 'Ines', 'Noah', 'Aiko', 'Pablo', 'Leila', 'Jonas', 'Rosa', 'Kenji',
        'Alma', 'Hamid', 'Nadia', 'Luca', 'Iris',
        'Emma', 'Oscar', 'Finn', 'Lola', 'Tariq', 'Mei', 'Rafa', 'Greta', 'Sami', 'Anya', 'Bruno', 'Clara', 'Dev', 'Freya', 'Jin',
        'Lea', 'Milo', 'Priya', 'Elias', 'Vera',
        'Zoe', 'Adam', 'Ali', 'Nina', 'Tao', 'Ayla', 'Marco', 'Kira', 'Yusuf', 'Eva', 'Nico', 'Sara', 'Raj', 'Mila', 'Erik',
        'Luna', 'Ezra', 'Dana', 'Pedro', 'Amara',
        'Ruby', 'Jack', 'Sven', 'Lily', 'Kofi', 'Isla', 'Andre', 'Noor', 'Minh', 'Tess', 'Joon', 'Lara', 'Ari', 'Fatma', 'Liam',
        'Suki', 'Ozan', 'Gia', 'Remy', 'Jade'];
    // tên nữ = 1 (cùng thứ tự NAMES; mỗi khối 20 tên: 10 nữ / 10 nam)
    var NAME_F = [1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1,
        1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1,
        1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1,
        1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1,
        1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1];
    // avatar mặt nữ = 1 (cùng thứ tự SDKit.AVS = av.1, av.2 ... trang sd_av, soát tay trên tờ Codex)
    var AV_F = [1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1,
        0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 0, 0];

    /** Dòng ngẫu nhiên có hạt (mulberry32). */
    function stream(seed) {
        var s = seed | 0;
        return function () {
            s = (s + 0x6D2B79F5) | 0;
            var t = Math.imul(s ^ (s >>> 15), s | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    var _ep = 0;
    /** Số thứ tự tuần (mốc wid) kể từ EPOCH; đồng hồ trước mốc thì lấy đối xứng (không âm). */
    function wkIdx(wid) {
        if (!_ep) _ep = new Date(LG.EPOCH[0], LG.EPOCH[1], LG.EPOCH[2], 0, 0, 0, 0).getTime();
        var k = Math.round((wid - _ep) / WEEK_MS);
        return k < 0 ? -k : k;
    }

    var _nm = null;          // nhớ đệm tên: { k: tuần, a: chỉ số tên tuần k, b: tuần k - 1 }
    /** 24 chỉ số tên (NAMES) của tuần k: xáo theo hạt tuần, không trùng tên của tuần k - 1 và k - 2. */
    function namesOf(k) {
        if (!_nm || _nm.k > k) _nm = { k: -1, a: [], b: [] };
        while (_nm.k < k) {
            var j = _nm.k + 1, used = {}, pool = [], r = stream(j * 7919 + 101), i;
            for (i = 0; i < _nm.a.length; i++) used[_nm.a[i]] = 1;
            for (i = 0; i < _nm.b.length; i++) used[_nm.b[i]] = 1;
            for (i = 0; i < NAMES.length; i++) if (!used[i]) pool.push(i);
            for (i = 0; i < LG.BOTS; i++) {
                var x = i + Math.floor(r() * (pool.length - i)), tmp = pool[i];
                pool[i] = pool[x]; pool[x] = tmp;
            }
            _nm = { k: j, a: pool.slice(0, LG.BOTS), b: _nm.a };
        }
        return _nm.a;
    }

    /** Khoá avatar cho 24 bot tuần k (cùng thứ tự tên nm = namesOf(k)): mặt cùng giới với tên, không trùng trong tuần. Mỗi giới:
     *  một vòng mặt cố định (xáo 1 lần), tuần k lấy cửa sổ bắt đầu ở k x nửa vòng -> tuần liền nhau chỉ trùng phần tràn (~8 / 24 mặt,
     *  mức thấp nhất với 40 mặt); trong cửa sổ xáo theo hạt tuần để tên - mặt đổi cặp. Hết mặt cùng giới thì lấy mặt giới kia. */
    function avatarsOf(k, nm) {
        var AV = SDKit.AVS, cyc = [[], []], need = [0, 0], win = [[], []], i, g, x, t, r = stream(k * 15485863 + 3);
        for (i = 0; i < AV.length; i++) cyc[AV_F[i] ? 1 : 0].push(i);
        for (i = 0; i < nm.length; i++) need[NAME_F[nm[i]] ? 1 : 0]++;
        for (g = 0; g < 2; g++) {
            var q = cyc[g], r0 = stream(9173 + g), L = q.length, off = L ? (k * (L >> 1)) % L : 0;
            for (i = L - 1; i > 0; i--) { x = Math.floor(r0() * (i + 1)); t = q[i]; q[i] = q[x]; q[x] = t; }
            for (i = 0; i < L; i++) win[g].push(q[(off + i) % L]);
            var n = Math.min(need[g], L), head = win[g].slice(0, n);
            for (i = n - 1; i > 0; i--) { x = Math.floor(r() * (i + 1)); t = head[i]; head[i] = head[x]; head[x] = t; }
            win[g] = head.concat(win[g].slice(n));
        }
        var out = [], used = {};
        for (i = 0; i < nm.length; i++) {
            g = NAME_F[nm[i]] ? 1 : 0;
            var pick = -1, c;
            while (win[g].length && pick < 0) { c = win[g].shift(); if (!used[c]) pick = c; }
            while (pick < 0 && win[1 - g].length) { c = win[1 - g].shift(); if (!used[c]) pick = c; }
            used[pick] = 1;
            out.push(AV[pick]);
        }
        return out;
    }

    var _lg = null;          // nhớ đệm giải của tuần đang xem
    /** Giải tuần wid với điểm chuẩn ref: 24 bot { id, name, av, fin (điểm cuối tuần), ts (mốc chơi 0..1), qs (tỉ lệ đạt) }. */
    function league(wid, ref) {
        if (_lg && _lg.wid === wid && _lg.ref === ref) return _lg;
        var k = wkIdx(wid), r = stream(k * 104729 + 7), nm = namesOf(k), avs = avatarsOf(k, nm), lad = [], bots = [], i, j;
        for (i = 0; i < LG.BOTS; i++) lad.push(LG.LADDER[i] * (1 + (r() * 2 - 1) * LG.JIT));
        lad.sort(function (a, b) { return b - a; });
        for (i = 0; i < LG.BOTS; i++) {
            var n = LG.SES + Math.floor(r() * (LG.SES2 - LG.SES + 1)), t0 = LG.EARLY * r() * r(), q0 = LG.Q0 + (LG.Q1 - LG.Q0) * r();
            var ts = [t0], qs = [], id = nm[i];
            for (j = 1; j < n; j++) ts.push(t0 + (LG.LAST - t0) * r());
            ts.sort(function (a, b) { return a - b; });
            for (j = 0; j < n; j++) qs.push(q0 + (1 - q0) * Math.pow(j / (n - 1), 0.85));
            bots.push({ id: id, name: NAMES[id], av: avs[i], fin: ref * lad[i], ts: ts, qs: qs });
        }
        _lg = { wid: wid, ref: ref, bots: bots };
        return _lg;
    }

    /** Điểm bot b ở tiến độ tuần frac (0..1): 0 khi chưa chơi lần nào, làm tròn 10. */
    function botAt(b, frac) {
        var n = 0;
        while (n < b.ts.length && b.ts[n] <= frac) n++;
        return n ? Math.round(b.fin * b.qs[n - 1] / 10) * 10 : 0;
    }

    function newRef() { return Math.round(LG.NEW_XP * CFG.XP_DIV); }
    /** Điểm chuẩn hiện có của hồ sơ (bản lưu cũ chưa có ref: 0,85 x kỷ lục; người mới: newRef). */
    function refOf(p) {
        if (p.wk && typeof p.wk === 'object' && p.wk.ref > 0) return p.wk.ref;
        return p.best > 0 ? Math.max(Math.round(newRef() * LG.FLOOR), Math.round(p.best * 0.85)) : newRef();
    }
    /** Điểm chuẩn tuần mới id từ tuần cũ old: EMA kỷ lục tuần cũ, mỗi tuần bỏ không chơi x IDLE; sàn FLOOR x người mới. */
    function nextRef(p, old, id) {
        var r = refOf(p);
        if (old && old.id < id) {
            var gap = Math.max(1, Math.round((id - old.id) / WEEK_MS));
            if ((old.best | 0) > 0) { var e = old.cal ? LG.EMA0 : (old.best > r ? LG.UP : LG.DOWN); r = e * old.best + (1 - e) * r; gap--; }
            r *= Math.pow(LG.IDLE, Math.min(8, gap));
        }
        return Math.max(Math.round(newRef() * LG.FLOOR), Math.round(r));
    }

    /** Ngọc thưởng theo hạng cuối tuần: hạng 1..5 SDData.RANK_GEMS, sau đó theo khoảng hạng LG.BAND [[tới hạng, ngọc], ...]. */
    function rankGems(rk) {
        if (rk >= 1 && rk <= SDData.RANK_GEMS.length) return SDData.RANK_GEMS[rk - 1];
        for (var i = 0; i < LG.BAND.length; i++) if (rk <= LG.BAND[i][0]) return LG.BAND[i][1];
        return 0;
    }

    /** Sang tuần mới: tuần cũ có điểm -> hạng tuần cũ (bot cuối tuần, cùng hạt + điểm chuẩn tuần cũ) -> p.wkPay chờ nhận (còn chờ
     *  thì cộng dồn ngọc); điểm chuẩn tuần mới chốt luôn (p.wk.ref). */
    function week(p) {
        var t = now(), id = weekStart(t);
        if (!p.wk || typeof p.wk !== 'object' || p.wk.id !== id) {
            var old = p.wk && typeof p.wk === 'object' ? p.wk : null;
            if (old && (old.best | 0) > 0 && old.id < id) {
                var rk = table(p, old.id, 1, old.best | 0, refOf(p)).you, g = rankGems(rk);
                var prev = p.wkPay && typeof p.wkPay === 'object' ? p.wkPay.gems | 0 : 0;
                if (g > 0) p.wkPay = { rank: rk, gems: g + prev };      // ngoài hạng có thưởng: không popup (thưởng cũ chờ giữ nguyên)
            }
            p.wk = { id: id, best: 0, ref: nextRef(p, old, id) };
            if (!old && !(p.best > 0)) p.wk.cal = 1;            // người mới: tuần đầu là tuần "dò sức" (tuần sau R theo sát kỷ lục, EMA0)
        } else if (!(p.wk.ref > 0)) p.wk.ref = refOf(p);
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

    var _rk = null;          // nhớ đệm bảng đang hiện: chỉ dựng lại khi tuần / điểm chuẩn / điểm bạn đổi hoặc tới lượt một bot lên điểm
    /** Bảng tuần hiện tại: { rows: 25 hàng [{ name, score, av, tile, you, id }] giảm dần, you: hạng, left: giây tới hết tuần, n }.
     *  Gọi 4 lần / giây ở sảnh: KHÔNG dựng mảng / object mới khi bảng không đổi (rác JS mỗi khung = SIGSEGV trên JSB arm). */
    function ranking(p) {
        var w = week(p), t = now(), frac = Math.max(0, Math.min(1, (t - w.id) / WEEK_MS)), c = _rk;
        if (!c || c.wid !== w.id || c.ref !== w.ref || c.best !== (w.best | 0) || frac >= c.next || frac < c.frac) {
            var T = table(p, w.id, frac, w.best | 0, w.ref);
            c = _rk = { rows: T.rows, you: T.you, n: T.rows.length, next: T.next, wid: w.id, ref: w.ref, best: w.best | 0, frac: frac, left: 0 };
        }
        c.left = Math.max(0, Math.floor((w.id + WEEK_MS - t) / 1000));
        return c;
    }

    /** Bảng tuần mốc wid ở tiến độ tuần frac (0..1), điểm bạn `best`, điểm chuẩn `ref` (bỏ qua: của hồ sơ): { rows (25, giảm
     *  dần; hoà điểm thì bạn đứng trên), you (hạng), next (frac lần bot kế tiếp lên điểm, 2 = hết) }. */
    function table(p, wid, frac, best, ref) {
        var L = league(wid, ref > 0 ? ref : refOf(p)), rows = [], nx = 2, i, j;
        for (i = 0; i < L.bots.length; i++) {
            var b = L.bots[i];
            rows.push({ name: b.name, score: botAt(b, frac), av: b.av, you: false, id: b.id });
            for (j = 0; j < b.ts.length; j++) if (b.ts[j] > frac) { nx = Math.min(nx, b.ts[j]); break; }
        }
        rows.push({ name: 'You', score: best | 0, av: 'ui.av_you', tile: '', you: true, id: -1 });
        rows.sort(function (a, b) { return b.score - a.score || (a.you ? -1 : (b.you ? 1 : a.id - b.id)); });
        var you = 0;
        for (i = 0; i < rows.length; i++) if (rows[i].you) you = i + 1;
        return { rows: rows, you: you, next: nx };
    }

    /** "2d 14h" / "5h 12m" / "12m". */
    function left(sec) {
        var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
        if (d > 0) return d + 'd ' + h + 'h';
        if (h > 0) return h + 'h ' + m + 'm';
        return Math.max(1, m) + 'm';
    }

    return { CFG: CFG, now: now, need: need, lives: lives, useLife: useLife, addLife: addLife, clock: clock, endRun: endRun,
             week: week, weekStart: weekStart, ranking: ranking, claimWeek: claimWeek, canLv: canLv, comboFound: comboFound, comboKnown: comboKnown, left: left, _skew: function (ms) { _skew += ms; return _skew; },
             LG: LG, NAMES: NAMES, NAME_F: NAME_F, AV_F: AV_F, table: table, league: league, namesOf: namesOf, wkIdx: wkIdx,
             avatarsOf: avatarsOf, botAt: botAt, newRef: newRef, nextRef: nextRef, rankGems: rankGems,
             dayId: dayId, buyHero: buyHero, upHero: upHero, useHero: useHero, buyPet: buyPet, upPet: upPet, usePet: usePet,
             slots: slots, freeLeft: freeLeft, draw: draw, equip: equip, shopGift: shopGift, shopPile: shopPile,
             shopVidGems: shopVidGems, shopBag: shopBag, missions: missions, runStats: runStats, claimChest: claimChest,
             achList: achList, claimAch: claimAch, loginState: loginState, claimLogin: claimLogin, buyBoost: buyBoost,
             rndBoost: rndBoost, takeBoosts: takeBoosts };
})();
