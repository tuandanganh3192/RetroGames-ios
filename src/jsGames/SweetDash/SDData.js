// FILE: src/jsGames/SweetDash/SDData.js
/**
 * Bảng dữ liệu ngoài ván Gummy Rush (mã nội bộ SweetDash; THUẦN, không cc — chạy được trong node):
 *   HEROES (8), PETS (8): độ hiếm common / rare / epic / legendary, giá mở (xu 'c' hoặc ngọc 'g') + lv = cấp người chơi tối thiểu
 *     để mua (kinh tế chốt 02/12, runner-work/eco/SPEC_KINH_TE.md), cấp 1..LV_MAX, nâng cấp bằng
 *     xu (giá cấp n -> n+1 = up x g^(n-1) theo độ hiếm), kỹ năng / năng lực nội suy tuyến tính cấp 1 -> cấp 10 (a -> b).
 *   TREASURES (16): hiệu ứng bị động cộng dồn, sao 1..5 (trùng = lên sao), giá trị x (1 + 0,2 x (sao - 1)); ô đeo 2, ô 3 mở ở cấp
 *     người chơi SLOT3_LV; bốc 30 ngọc hoặc miễn phí bằng video mỗi 3 h; tỉ lệ bốc DRAW_RATE.
 *   SHOP (không IAP): quà ngày video, đống xu video, túi ngọc đổi xu, ngọc bằng video x / ngày.
 *   MISSIONS: 5 nhiệm vụ ngày (điểm theo độ khó, rương ở 3 / 6 / 9 điểm) + thành tích nhiều bậc.
 *   BOOSTS trước ván (xu / video), DAILY quà 7 ngày (x2 bằng video).
 * CẤU TRÚC (cấp tối đa, đường cong giá, tỉ lệ bốc, loại hiệu ứng) học từ bảng cân bằng game cùng thể loại — chỉ cấu trúc + tỉ lệ;
 * mọi tên, số, nội dung là của mình. Bảng nguồn tham khảo + so sánh: docs/GAMES/SweetDash.md mục "Dữ liệu ngoài ván".
 *
 * Tên + độ hiếm theo bộ nhân vật kẹo / gum dáng người (phiên chính 02/12, tờ ý tưởng runner-work/kit2/c_heroes.png, c_pets.png):
 * thường / hiếm (giá xu), sử thi / huyền thoại (giá ngọc).
 *   SDData.hero('mint') -> dòng bảng   SDData.skill('mint', lv) -> { k, every, cd, dur, val }   SDData.upCost('mint', lv) -> xu
 *   SDData.mods(profile, boosts) -> hiệu ứng cho new SDCore.Run(seed, { mods: ... })
 */
var SDData = (function () {
    var LV_MAX = 10, STAR_MAX = 5, SLOT3_LV = 10;
    // nâng cấp: giá cấp n -> n+1 = up x g^(n-1). Tham khảo thể loại: bước cuối / bước đầu ~5 (thường) .. ~1,85 (huyền thoại);
    // mình: 1,22^8 = 4,9 / 1,17^8 = 3,5 / 1,09^8 = 2,0 / 1,08^8 = 1,85
    var RAR = {
        common: { up: 150, g: 1.22, dupCoins: 200 },
        rare: { up: 500, g: 1.17, dupCoins: 500 },
        epic: { up: 900, g: 1.09, dupCoins: 1200 },
        legendary: { up: 1500, g: 1.08, dupCoins: 3000 }
    };
    // kỹ năng: a = cấp 1, b = cấp 10 (nội suy tuyến tính). Thể loại: hồi chiêu giảm ~40 %, độ mạnh tăng ~80 % tới cấp tối đa.
    var HEROES = [
        { id: 'gummy', name: 'GUMMY', rar: 'common', price: null, look: 'bear',
          sk: { k: 'bounce', every: 10, val: [4, 10] }, desc: 'Jelly Bounce: every 10th jump drops {val} candies' },
        { id: 'mint', name: 'MINTY', rar: 'common', price: { c: 1500 }, lv: 3, look: 'minty',
          sk: { k: 'dash', every: 300, dur: [1.2, 2.4] }, desc: 'Mint Dash: dash {dur}s every 300 m' },
        { id: 'choco', name: 'CHOCO KNIGHT', rar: 'rare', price: { c: 4500 }, lv: 12, look: 'knight',
          sk: { k: 'shield', cd: [30, 18] }, desc: 'Choco Shield: block 1 hit, recharge {cd}s' },
        { id: 'toffee', name: 'TOFFEE PIRATE', rar: 'rare', price: { c: 7000 }, lv: 24, look: 'pirate',
          sk: { k: 'coin2', cd: [20, 20], dur: [5, 9] }, desc: 'Treasure Hunt: coins x2 for {dur}s every 20s' },
        { id: 'lolli', name: 'LOLLI WITCH', rar: 'epic', price: { g: 180 }, lv: 34, look: 'witch',
          sk: { k: 'sweet', cd: [40, 26], dur: [3, 3] }, desc: 'Sweet Spell: obstacles turn to candy (3s) every {cd}s' },
        { id: 'cotton', name: 'COTTON FAIRY', rar: 'epic', price: { g: 230 }, lv: 44, look: 'fairy',
          sk: { k: 'glide', val: [320, 200] }, desc: 'Cloud Wings: triple jump, hold jump to glide' },
        { id: 'soda', name: 'SODA NINJA', rar: 'epic', price: { g: 300 }, lv: 56, look: 'ninja',
          sk: { k: 'phase', cd: [35, 22], dur: [2, 3.5] }, desc: 'Fizz Step: pass through obstacles {dur}s every {cd}s' },
        { id: 'queen', name: 'SUGAR QUEEN', rar: 'legendary', price: { g: 480 }, lv: 75, look: 'queen',
          sk: { k: 'royal', val: [3, 8], dur: [1, 3] }, desc: 'Royal Sugar: big candies give {val} coins, FEVER +{dur}s' }
    ];
    // năng lực thú: hồi chiêu thể loại ~20-29 s cấp 1, giảm ~35 % tới cấp tối đa
    var PETS = [
        { id: 'bee', name: 'CUPCAKE BEE', rar: 'common', price: null,
          ab: { k: 'vacuum', cd: [8, 5.2], dur: [1.5, 1.5] }, desc: 'pulls nearby candies every {cd}s' },
        { id: 'owl', name: 'LOLLIPOP OWL', rar: 'common', price: { c: 1000 }, lv: 1,
          ab: { k: 'letter', cd: [28, 18] }, desc: 'brings a missing FEVER letter every {cd}s' },
        { id: 'turtle', name: 'DONUT TURTLE', rar: 'common', price: { c: 3000 }, lv: 8,
          ab: { k: 'heal', cd: [20, 13], val: [8, 14] }, desc: 'heals {val} energy every {cd}s' },
        { id: 'bird', name: 'GUMBALL BIRD', rar: 'rare', price: { c: 5500 }, lv: 18,
          ab: { k: 'coin', cd: [12, 8], val: [2, 4] }, desc: 'brings {val} coins every {cd}s' },
        { id: 'dragon', name: 'GUMMY DRAGON', rar: 'rare', price: { c: 9000 }, lv: 30,
          ab: { k: 'giant', cd: [40, 26], dur: [2, 3.5] }, desc: 'makes you giant {dur}s every {cd}s' },
        { id: 'sheep', name: 'MARSHMALLOW SHEEP', rar: 'epic', price: { g: 200 }, lv: 38,
          ab: { k: 'cushion', val: [1, 2] }, desc: 'saves you from {val} fall(s) per run' },
        { id: 'penguin', name: 'CHOCO-MINT PENGUIN', rar: 'epic', price: { g: 260 }, lv: 50,
          ab: { k: 'points', val: [0.05, 0.15] }, desc: '+{val}% points' },
        { id: 'phoenix', name: 'CANDY-CORN PHOENIX', rar: 'legendary', price: { g: 380 }, lv: 65,
          ab: { k: 'rebirth', val: [0.4, 0.8] }, desc: 'revives you once with {val}% energy' }
    ];
    // kho báu: e = [[loại, giá trị 1 sao], ...]; drainK = giảm tụt máu (tỉ lệ), heartK = bình hồi thêm (tỉ lệ), *P = phần trăm (tỉ lệ),
    // *T = giây, hpAdd = máu tối đa. Huyền thoại 2 hiệu ứng (thể loại: ~nửa đồ hạng cao có >= 2 hiệu ứng).
    var TREASURES = [
        { id: 'sprinkle', name: 'RAINBOW SPRINKLES', rar: 'common', e: [['fvT', 0.4]] },
        // tên theo HÌNH kit k_treasures (pha B, keys.md mục 4: id / hiệu ứng / số giữ nguyên, chỉ đổi tên cho khớp hình)
        { id: 'spoon', name: 'MAGIC FEATHER', rar: 'common', e: [['heartK', 0.1]] },
        { id: 'mitt', name: 'CANDY KEY', rar: 'common', e: [['hpAdd', 6]] },
        { id: 'jar', name: 'SWEET COMPASS', rar: 'common', e: [['coinP', 0.04]] },
        { id: 'whisk', name: 'MAGNET WHISK', rar: 'common', e: [['magT', 1]] },
        { id: 'bell', name: 'FEVER BELL', rar: 'rare', e: [['fvT', 0.8]] },
        { id: 'clock', name: 'CHOCO WATCH', rar: 'rare', e: [['drainK', 0.06]] },
        { id: 'piggy', name: 'LUCKY AMULET', rar: 'rare', e: [['coinP', 0.07]] },
        { id: 'cape', name: 'JELLY SHIELD', rar: 'rare', e: [['invT', 0.3]] },
        { id: 'rocket', name: 'MAGIC ORB', rar: 'rare', e: [['dashT', 0.8]] },
        { id: 'crown', name: 'CANDY CROWN', rar: 'epic', e: [['candyP', 0.06]] },
        { id: 'heart', name: 'HEART LOCKET', rar: 'epic', e: [['hpAdd', 14]] },
        { id: 'hourglass', name: 'JELLY HOURGLASS', rar: 'epic', e: [['drainK', 0.1]] },
        { id: 'mushroom', name: 'GIANT CRYSTAL', rar: 'epic', e: [['giantT', 1.2]] },
        { id: 'star', name: 'WISHING WAND', rar: 'legendary', e: [['fvT', 1.5], ['candyP', 0.05]] },
        { id: 'goldbag', name: 'GOLD MAGNET', rar: 'legendary', e: [['coinP', 0.12], ['magT', 1.5]] }
    ];
    var DRAW_RATE = { common: 0.55, rare: 0.30, epic: 0.12, legendary: 0.03 };   // thể loại không ghi tỉ lệ bốc -> số mình
    var DRAW_GEMS = 30, DRAW_FREE_MS = 3 * 3600000;
    var DUP_NEED = [1, 2, 3, 4];          // số bản trùng để lên sao 2 / 3 / 4 / 5
    var SHOP = {
        gift: { coins: 150, perDay: 1 },              // quà ngày: xem video
        pile: { coins: 100, perDay: 3 },              // đống xu: xem video
        vidGems: { gems: 5, perDay: 2 },              // ngọc bằng video x / 2 mỗi ngày
        bags: [{ gems: 20, coins: 1500 }, { gems: 50, coins: 4000 }, { gems: 120, coins: 10500 }]   // 75 -> 87,5 xu / ngọc
    };
    // nhiệm vụ ngày: op 'add' = cộng dồn trong ngày, 'max' = một ván; goal theo độ khó 1 / 2 / 3 (= điểm)
    var MISSIONS = [
        { k: 'runs', op: 'add', goal: [3, 6, 10], text: 'Play {n} runs' },
        { k: 'meters', op: 'add', goal: [1500, 4000, 8000], text: 'Run {n} m' },
        { k: 'candies', op: 'add', goal: [300, 800, 1500], text: 'Collect {n} candies' },
        { k: 'coins', op: 'add', goal: [60, 150, 300], text: 'Collect {n} coins' },
        { k: 'fevers', op: 'add', goal: [2, 5, 9], text: 'Enter FEVER {n} times' },
        { k: 'score', op: 'max', goal: [5000, 12000, 20000], text: 'Score {n} in one run' },
        { k: 'smash', op: 'add', goal: [5, 15, 30], text: 'Smash {n} obstacles' },
        { k: 'jumps', op: 'add', goal: [100, 250, 500], text: 'Jump {n} times' },
        { k: 'skill', op: 'add', goal: [3, 8, 15], text: 'Use your hero skill {n} times' },
        { k: 'pet', op: 'add', goal: [5, 12, 25], text: 'Pet helps {n} times' }
    ];
    var MISS_DIFF = [1, 2, 2, 2, 3];      // 5 nhiệm vụ / ngày, điểm = độ khó (tổng 10)
    var CHESTS = [{ at: 3, coins: 150, gems: 3 }, { at: 6, coins: 300, gems: 5 }, { at: 9, coins: 300, gems: 8 }];
    // thành tích: bậc tăng ~x15-20 từ đầu tới cuối (thể loại); thưởng theo bậc
    var ACH = [
        { k: 'meters', tiers: [1000, 5000, 20000, 60000, 150000], text: 'Run {n} m in total' },
        { k: 'candies', tiers: [500, 3000, 12000, 40000, 100000], text: 'Collect {n} candies' },
        { k: 'runs', tiers: [10, 50, 150, 400, 1000], text: 'Play {n} runs' },
        { k: 'best', tiers: [5000, 15000, 30000, 60000, 100000], text: 'Best score {n}' },
        { k: 'fevers', tiers: [5, 30, 100, 300, 800], text: 'Enter FEVER {n} times' },
        { k: 'smash', tiers: [20, 100, 400, 1200, 3000], text: 'Smash {n} obstacles' },
        { k: 'heroes', tiers: [2, 4, 6, 8], text: 'Own {n} heroes' }
    ];
    var ACH_PAY = [{ coins: 100, gems: 2 }, { coins: 250, gems: 4 }, { coins: 500, gems: 6 }, { coins: 1000, gems: 10 }, { coins: 2000, gems: 15 }];
    // boost trước ván (1 ván): giá thể loại tỉ lệ 1 : 1 : 2 (cơ bản : cơ bản : xuất phát nhanh); RANDOM = video, 1 trong RND
    // kinh tế chốt 02/12 (runner-work/eco/SPEC_KINH_TE.md): 300 / 150 / 150 (giữ tỉ lệ 2 : 1 : 1, hiệu ứng giữ nguyên)
    var BOOSTS = [
        { id: 'head', name: 'HEAD START', price: 300, m: 350 },         // lướt 350 m đầu
        { id: 'energy', name: 'BIG ENERGY', price: 150, hp: 35 },       // máu tối đa +35 cả ván
        { id: 'magnet', name: 'MAGNET START', price: 150, s: 15 }       // nam châm 15 s đầu
    ];
    var RND_BOOSTS = ['head', 'energy', 'magnet', 'lucky'];             // lucky = xu +25 % cả ván
    var LUCKY_COIN = 0.25;
    // quà ngày 7 ngày (nhận 1 lần / ngày, hết 7 ngày quay lại ngày 1; x2 bằng video)
    var DAILY = [{ coins: 100 }, { coins: 150 }, { gems: 5 }, { coins: 250 }, { draw: 1 }, { coins: 400 }, { gems: 15 }];
    // hết ván: thưởng kẹo = floor(kẹo / CANDY_PER_COIN) xu (SDSave.endRun); thưởng tuần: ngọc theo hạng 1..5 tuần cũ (SDMeta.week)
    var CANDY_PER_COIN = 10;
    var RANK_GEMS = [30, 20, 12, 8, 4];

    var byId = function (arr) { var o = {}; for (var i = 0; i < arr.length; i++) o[arr[i].id] = arr[i]; return o; };
    var H = byId(HEROES), P = byId(PETS), T = byId(TREASURES);

    function lerp(ab, lv) {
        if (!ab) return 0;
        var u = (Math.max(1, Math.min(LV_MAX, lv | 0 || 1)) - 1) / (LV_MAX - 1);
        return ab[0] + (ab[1] - ab[0]) * u;
    }
    function r2(v) { return Math.round(v * 100) / 100; }

    function hero(id) { return H[id] || null; }
    function pet(id) { return P[id] || null; }
    function treasure(id) { return T[id] || null; }

    /** Kỹ năng hero ở cấp lv: { k, every, cd, dur, val } (số đã nội suy). */
    function skill(id, lv) {
        var h = H[id];
        if (!h) return null;
        var s = h.sk;
        return { k: s.k, every: s.every || 0, cd: r2(lerp(s.cd, lv)), dur: r2(lerp(s.dur, lv)),
                 val: s.k === 'bounce' ? Math.round(lerp(s.val, lv)) : r2(lerp(s.val, lv)) };
    }
    /** Năng lực thú ở cấp lv. */
    function ability(id, lv) {
        var p = P[id];
        if (!p) return null;
        var a = p.ab, v = lerp(a.val, lv);
        if (a.k === 'cushion') v = (lv | 0) >= LV_MAX ? 2 : 1;
        else if (a.k === 'coin') v = Math.round(v);
        else v = r2(v);
        return { k: a.k, cd: r2(lerp(a.cd, lv)), dur: r2(lerp(a.dur, lv)), val: v };
    }
    /** Giá nâng cấp cấp lv -> lv + 1 (xu); 0 = đã tối đa. */
    function upCost(id, lv) {
        var row = H[id] || P[id];
        if (!row || lv >= LV_MAX) return 0;
        var R = RAR[row.rar];
        return Math.round(R.up * Math.pow(R.g, Math.max(0, lv - 1)) / 10) * 10;
    }
    /** Tổng xu nâng từ cấp 1 lên tối đa. */
    function upTotal(id) { var s = 0; for (var lv = 1; lv < LV_MAX; lv++) s += upCost(id, lv); return s; }
    /** Giá trị hiệu ứng kho báu theo sao. */
    function treVal(v, stars) { return v * (1 + 0.2 * (Math.max(1, Math.min(STAR_MAX, stars | 0 || 1)) - 1)); }

    /**
     * Hiệu ứng cho một ván từ hồ sơ p (hero / pet đang dùng + cấp, kho báu đang đeo + sao) và boost b ({ head, energy, magnet,
     * lucky } true/false — SDMeta.takeBoosts). Hồ sơ mặc định (Gummy cấp 1, không thú) -> chỉ kỹ năng nảy (không đổi vật lý).
     */
    function mods(p, b) {
        var M = { sk: null, pet: null, fvT: 0, hpAdd: 0, coinP: 0, candyP: 0, drainK: 1, magT: 0, giantT: 0, dashT: 0, heartK: 1,
                  invT: 0, head: 0, energy: 0, magStart: 0, hero: 'gummy', petId: '' };
        p = p || {};
        var hid = H[p.hero] ? p.hero : 'gummy';
        M.hero = hid;
        M.sk = skill(hid, (p.hl && p.hl[hid]) || 1);
        if (p.pet && P[p.pet] && p.pl && p.pl[p.pet]) {
            M.pet = ability(p.pet, p.pl[p.pet]);
            M.petId = p.pet;
            if (M.pet.k === 'points') { M.candyP += M.pet.val; M.pet.cd = 0; }
        }
        var tr = p.tre || {}, eq = tr.eq || [], seen = {};
        for (var i = 0; i < eq.length; i++) {
            var t = T[eq[i]];
            if (!t || seen[t.id] || !(tr.own && tr.own[t.id])) continue;
            seen[t.id] = 1;
            if (i >= 2 && (p.lv | 0) < SLOT3_LV) continue;
            for (var j = 0; j < t.e.length; j++) {
                var k = t.e[j][0], v = treVal(t.e[j][1], tr.own[t.id]);
                if (k === 'drainK') M.drainK *= 1 - v;
                else if (k === 'heartK') M.heartK += v;
                else M[k] += v;
            }
        }
        b = b || {};
        if (b.head) M.head = BOOSTS[0].m;
        if (b.energy) M.energy = BOOSTS[1].hp;
        if (b.magnet) M.magStart = BOOSTS[2].s;
        if (b.lucky) M.coinP += LUCKY_COIN;
        return M;
    }

    return { LV_MAX: LV_MAX, STAR_MAX: STAR_MAX, SLOT3_LV: SLOT3_LV, RAR: RAR, HEROES: HEROES, PETS: PETS, TREASURES: TREASURES,
             DRAW_RATE: DRAW_RATE, DRAW_GEMS: DRAW_GEMS, DRAW_FREE_MS: DRAW_FREE_MS, DUP_NEED: DUP_NEED, SHOP: SHOP,
             MISSIONS: MISSIONS, MISS_DIFF: MISS_DIFF, CHESTS: CHESTS, ACH: ACH, ACH_PAY: ACH_PAY, BOOSTS: BOOSTS,
             RND_BOOSTS: RND_BOOSTS, LUCKY_COIN: LUCKY_COIN, DAILY: DAILY, CANDY_PER_COIN: CANDY_PER_COIN, RANK_GEMS: RANK_GEMS,
             hero: hero, pet: pet, treasure: treasure, skill: skill, ability: ability, upCost: upCost, upTotal: upTotal,
             treVal: treVal, mods: mods };
})();
