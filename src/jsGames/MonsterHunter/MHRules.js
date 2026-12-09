// FILE: src/jsGames/MonsterHunter/MHRules.js
/**
 * MHRules — luật tĩnh của Monster Catch: không trạng thái, không cocos.
 * Mọi con số dẫn nguồn trong GAMEPLAY-RULES.txt / ECONOMY-MONETIZATION.txt (bản gốc Poke Clash).
 */
var MHRules = (function () {
    var C = MHData.constants;
    var TIER_STAR = [1, 2, 3, 4, 4, 5, 5];
    var TIER_NAME = ['D', 'C', 'B', 'A', 'A+', 'S', 'S+'];
    // GameTools.elementText / elementTextShort (.cctor): hệ 5 là "FLY" ở cả hai bảng
    var ELE_TEXT = ['NORMAL', 'FIRE', 'WATER', 'ELECTRIC', 'GRASS', 'FLY', 'LIGHT', 'GROUND', 'DARK'];
    var ELE_SHORT = ['NOR', 'FIR', 'WAT', 'ELE', 'GRA', 'FLY', 'LIG', 'GRO', 'DAR'];
    // GameTools.GetMonsterRadiusByTier
    var RADIUS = [0.75, 0.95, 1.25, 1.5, 1.5, 1.5, 1.5];
    // DatabaseCenter.InitConfigData: giá lên cấp (gem) theo tier, nội suy theo cấp
    var LVUP = [[15, 40], [80, 280], [120, 540], [300, 650], [390, 740], [500, 800], [700, 1000]];
    // gesDifToMinIndex/MaxIndex theo GestureDifficultyType 0..13 (easySet0..3, easyMix, hardSet1, level1..8)
    var GES = [[1, 2], [1, 4], [1, 6], [1, 8], [1, 11], [9, 11],
               [1, 3], [1, 4], [1, 5], [1, 6], [1, 8], [1, 9], [1, 10], [1, 11]];
    // MonsterType -> cột CityConfig; RareMon0/1/2 lấy phần tử 0/1/2 của raremon (GAMEPLAY-RULES 2.2.4)
    var POOL = ['weakmon', 'hardmon', 'ex2mon', 'raremon', 'raremon', 'raremon', 'ex3mon',
                'looplow', 'loopmid', 'loophigh', 'legendary', 'subbosshard', 'subbosshigh', 'boss'];
    // GetMaxRewardMonsterQuantity: từ d con trở lên thì tối đa bấy nhiêu kẹo một bóng (d < 5: đúng d)
    var QSTEP = [[5, 2], [10, 3], [20, 4], [30, 5], [40, 6], [50, 7], [60, 8], [70, 9], [100, 12], [300, 15], [600, 40]];

    /** Random.Range(int a, int b): [a, b); b <= a trả a (máy gốc 09/10: Range(2, 1) ra 2 — khu 11 con thứ hai có gem). */
    function randInt(rng, a, b) { return b <= a ? a : a + Math.floor(rng() * (b - a)); }
    function randFloat(rng, a, b) { return a + rng() * (b - a); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    // số học float32 của C# (để số hiện ra khớp từng chữ số với bản gốc)
    var F = Math.fround || function (x) { return x; };
    /** Mathf.Lerp trên float32, t kẹp 0..1. */
    function lerpF(a, b, t) {
        t = F(Math.max(0, Math.min(1, t)));
        return F(F(a) + F(F(F(b) - F(a)) * t));
    }
    /** Math.Round(v, d) của bản il2cpp này (Math::Round2 dịch ngược libil2cpp.so): nửa làm tròn VỀ 0, nên DPS
     *  0,75 của Lilfire hiện 0.7 trên máy gốc (.NET thường ra 0.8). */
    function round2(v, d) {
        var p = Math.pow(10, d), x = v * p;
        return (v >= 0 ? Math.ceil(x - 0.5) : Math.floor(x + 0.5)) / p;
    }
    /** Mathf.RoundToInt (dịch ngược): nửa làm tròn về số CHẴN (10.5 -> 10, 1.5 -> 2). */
    function roundEven(v) {
        var f = Math.floor(v), d = v - f;
        return d > 0.5 || (d === 0.5 && f % 2 !== 0) ? f + 1 : f;
    }
    /** Mathf.FloorToInt trên ARM: vcvt ra 0 với NaN (0/0 của quái tắt Bigfuring), bão hoà với vô cực. */
    function floorToInt(v) {
        if (v !== v) return 0;
        return Math.max(-2147483648, Math.min(2147483647, Math.floor(v)));
    }
    /** float.ToString() của C#: 7 chữ số có nghĩa, bỏ số 0 thừa (1.8f -> "1.8"). */
    function fstr(v) { return String(parseFloat(F(v).toPrecision(7))); }

    function randomGesture(diff, rng) {
        var r = GES[diff] || GES[0], v = randInt(rng, r[0], r[1] + 1);
        if (v === 7) return 6;       // zapLine không xuất hiện: GetRandomGesture đổi sang gamma
        if (v === 9) return 10;      // doubleWLine -> sol
        return v;
    }

    /** GenerateGestureList: còn > 1 mạng thì hiện 5 ký hiệu, mạng cuối hiện đúng số HP còn lại. */
    function sessionSymbols(hp, diff, rng) {
        var n = Math.min(5, Math.max(0, hp)), out = [];
        for (var i = 0; i < n; i++) out.push(randomGesture(diff, rng));
        return out;
    }

    /** SetupCandidateMonster: cột rỗng thì rơi về subbosshard->hardmon, subbosshigh->loophigh, legendary->boss. */
    function pool(city, mt) {
        var col = POOL[mt];
        if (!city || !col) return [];
        var a = city[col] || [];
        if (mt >= 3 && mt <= 5) a = a.length > mt - 3 ? [a[mt - 3]] : [];
        if (!a.length && mt === 11) a = city.hardmon || [];
        if (!a.length && mt === 12) a = city.loophigh || [];
        if (!a.length && mt === 10) a = city.boss || [];
        return a;
    }

    function halfWidth(tier, hp) {
        var h = hp <= 1 ? 0.5 : (hp === 2 ? 1.0 : 1.6);
        return Math.max(RADIUS[tier] || 0.75, h);
    }
    function maxLevel(tier) { return C.maxlvbytier[TIER_STAR[tier]] || 1; }
    /** DatabaseCenter.GetLevelupPrice: (RoundToInt(Lerp(min,max,(lv-1)/(maxLv-1))) / 10) * 10. */
    function levelUpGems(tier, lv) {
        var r = LVUP[tier] || LVUP[0], m = maxLevel(tier), t = m > 1 ? (lv - 1) / (m - 1) : 0;
        return Math.floor(Math.round(lerp(r[0], r[1], t)) / 10) * 10;
    }

    /**
     * DatabaseCenter.GetSkillData: cấp trùng dòng mốc thì lấy nguyên dòng, không thì Mathf.Lerp (float32) giữa hai
     * dòng mốc; candy/lp (lvupprice: gốc lấy làm gem tutorial lên cấp tặng — clone tặng đúng giá thoại, không dùng)/hp/atk/
     * def (int)Lerp, cooldown và giá trị lẻ Math.Round(.., 1),
     * giá trị nguyên RoundToInt.
     * Cấp kẹp 1..99.
     */
    function skillAt(id, lv) {
        var rows = MHData.skillRows[id], i;
        if (!rows || !rows.length) return null;
        lv = Math.max(1, Math.min(99, lv));
        var a = rows[0], b = rows[rows.length - 1];
        for (i = 0; i < rows.length; i++) if (rows[i].lv <= lv) a = rows[i];
        for (i = rows.length - 1; i >= 0; i--) if (rows[i].lv >= lv) b = rows[i];
        if (b.lv < a.lv) b = a;
        if (b.lv === a.lv) {
            return { lv: lv, candy: a.candy, lp: a.lp || 0, cooldown: a.cd, values: a.v.slice(), hp: a.hp || 0,
                     atk: a.atk || 0, def: a.def || 0 };
        }
        var t = F(F(lv - a.lv) / F(b.lv - a.lv)), vals = [];
        for (i = 0; i < a.v.length; i++) {
            var v = lerpF(a.v[i], b.v[i] !== undefined ? b.v[i] : a.v[i], t);
            vals.push(a.int.indexOf(i) >= 0 ? roundEven(v) : round2(v, 1));
        }
        return { lv: lv, candy: Math.floor(lerpF(a.candy, b.candy, t)), lp: Math.floor(lerpF(a.lp || 0, b.lp || 0, t)),
                 cooldown: round2(lerpF(a.cd, b.cd, t), 1), values: vals,
                 hp: Math.floor(lerpF(a.hp || 0, b.hp || 0, t)), atk: Math.floor(lerpF(a.atk || 0, b.atk || 0, t)),
                 def: Math.floor(lerpF(a.def || 0, b.def || 0, t)) };
    }

    // ------------------------------------------------------------------ bảng chỉ số popup thông tin quái
    var CC_NAME = ['Stun', 'Freeze', 'Slow', 'Push Back', 'Tie', 'Stiffen', 'Sleep'];   // GameTools.ccTypeIndexToName
    /** Sprite ô chỉ số theo SkillElementType (3 CastTime và 11 ArenaDef gốc không bao giờ đặt). */
    var STAT_ICON = ['sEle_dam', 'sEle_dps', 'sEle_radius', 'sEle_clock', 'sEle_clock', 'sEle_cc', 'sEle_ccDur',
                     'sEle_special', 'sEle_cooldown', 'sEle_heart', 'sEle_atk', 'sEle_shield'];
    /**
     * MonsterInfoPopupManager.SetSkillData: các ô chỉ số theo thứ tự ô, [{t: SkillElementType, v, cct?, fmt?}].
     * Damage theo độ dài stotaldam (1: V[s0] hoặc chính s0 khi >= 10000; 2: V[s0]*V[s1];
     * 3: V[s0]*FloorToInt(V[s1]/V[s2]+1); 4: thêm *V[s3]); DPS = Damage / V[sduration].
     */
    function skillStats(id, lv) {
        var mon = MHData.monsters[id], st = mon && mon.st, sk = skillAt(id, lv), out = [];
        if (!st || !sk) return out;
        var V = sk.values, d = st.dam, dmg = 0;
        function at(k) { return V[k] !== undefined ? F(V[k]) : 0; }
        if (d.length && d[0] >= 0) {
            if (d.length === 1) dmg = d[0] < 10000 ? at(d[0]) : d[0];
            else if (d.length === 2) dmg = F(at(d[0]) * at(d[1]));
            else {
                dmg = F(at(d[0]) * floorToInt(F(F(at(d[1]) / at(d[2])) + 1)));
                if (d.length >= 4) dmg = F(dmg * at(d[3]));
            }
            out.push({ t: 0, v: dmg });
        }
        if (dmg > 0 && st.dps >= 0 && st.dur >= 0) out.push({ t: 1, v: F(dmg / at(st.dur)) });
        if (st.rad >= 0) out.push({ t: 2, v: at(st.rad) });
        if (st.dur >= 0) out.push({ t: 4, v: at(st.dur) });
        if (st.cc >= 0) out.push({ t: 5, v: at(st.cc), cct: st.cct });
        if (st.ccd >= 0) out.push({ t: 6, v: at(st.ccd), cct: st.cct });
        if (st.spc >= 0) out.push({ t: 7, v: st.spc < 10000 ? at(st.spc) : st.spc, fmt: st.spf });
        if (sk.cooldown > 0) out.push({ t: 8, v: F(sk.cooldown) });
        if (sk.hp > 0) out.push({ t: 9, v: sk.hp });
        if (sk.atk > 0) out.push({ t: 10, v: sk.atk });
        return out;
    }
    /**
     * Chữ một ô chỉ số (SkillElementManager.Init). nx = giá trị cùng loại ở cấp sau khi đủ kẹo lên cấp (không thì
     * undefined): khác giá trị hiện tại thì thêm "<color=#00FF17>+/-chênh" (+ đơn vị s / m / %) và ô nhấp nháy.
     * Mọi mẫu có dấu cách trước phần xem trước, nên không xem trước thì chữ kết thúc bằng dấu cách (như gốc).
     * prev (việc 11, màn lên cấp): e là giá trị cấp MỚI, phần xanh = e.v - prev (cấp cũ) thay cho xem trước nx.
     */
    function statText(e, nx, prev) {
        var add = '', d = prev !== undefined ? prev : nx, neg = prev !== undefined ? e.v < prev : nx < e.v;
        if (d !== undefined && Math.abs(e.v - d) > 1.401298e-45) {
            add = '<color=#00FF17>' + (neg ? '-' : '+') + fstr(round2(Math.abs(F(e.v - d)), 1));
            if (e.t === 3 || e.t === 4 || e.t === 6 || e.t === 8) add += 's';
            else if (e.t === 5) add += e.cct === 3 ? 'm' : '%';
        }
        var v = fstr(e.v), big = '\n<size=120%>';
        switch (e.t) {
        case 0: return 'Damage' + big + (e.v === 10000 ? 'Infinity' : v) + ' ' + add;
        case 1: return 'DPS' + big + fstr(round2(e.v, 1)) + ' ' + add;
        case 2: return 'Radius' + big + v + ' ' + add;
        case 4: return 'Duration' + big + v + 's ' + add;
        case 5: return CC_NAME[e.cct] + big + v + (e.cct === 3 ? 'm' : '%') + ' ' + add;
        case 6: return CC_NAME[e.cct] + ' Duration' + big + v + 's ' + add;
        case 7:
            var sv = e.v < 10000 ? '<size=120%>' + v : (e.v === 10000 ? '<size=120%>All' : '');
            return String(e.fmt).replace('{0}', '\n').replace('{1}', sv + add);
        case 8: return 'Cooldown' + big + v + 's ' + add;
        case 9: return 'Mining HP' + big + v + ' ' + add;
        case 10: return 'Mining Atk' + big + v + ' ' + add;
        }
        return '';
    }

    // ------------------------------------------------------------------ shop quái (MonsterSectionScrollElement)
    /**
     * Khung đổi hàng theo giờ MÁY (UnbiasedTime.Now): 00-08, 08-16, 16-24. key = DayOfYear x 10 + 1/2/3
     * (LUPDATE_MONLIST_DAY gốc), start = đầu khung (lastUpdateMonsterTime), end = start + 8 giờ.
     */
    function shopWindow(ms) {
        var d = new Date(ms), y = d.getFullYear(), w = Math.floor(d.getHours() / 8);
        var doy = Math.round((new Date(y, d.getMonth(), d.getDate()) - new Date(y, 0, 1)) / 86400000) + 1;
        var start = new Date(y, d.getMonth(), d.getDate(), w * 8).getTime();
        return { key: doy * 10 + w + 1, doy: doy, start: start, end: start + 8 * 3600000 };
    }
    /**
     * DatabaseCenter.GetMonsterDictByTier: loài đang bật, đúng số sao, gặp được khi đã mở `area` khu: id <= 9 (bộ
     * khởi đầu), befoundat 0..area, hoặc befoundat -1 mà là dạng tiến hoá của loài id - 1 có befoundat <= area.
     */
    function shopPool(star, area) {
        var M = MHData.monsters, out = [], k;
        for (k in M) {
            var m = M[k], pre = M[m.id - 1];
            if (!m.on || TIER_STAR[m.tier] !== star) continue;
            if (m.id <= 9 || (m.at >= 0 && m.at <= area) || (m.at === -1 && pre && pre.evoid === m.id && pre.at <= area)) out.push(m.id);
        }
        return out.sort(function (a, b) { return a - b; });
    }
    /**
     * GetMonsterList khi sang khung mới: ô 0 = hạng D (chancetierdbyarea[khu] %) hoặc C, ô 1 = B, ô 2 = S
     * (chancetiersbyarea[khu] %, khi có loài S) hoặc A / A+. Hạng không có loài thì lấy loài cố định như gốc (D 10, C 11,
     * B 12, A 3). `area` = MAXAREA (số khu đã mở). Hai bảng tỉ lệ gốc chỉ 8 phần tử: gốc đọc vượt mảng từ 8 khu, ném
     * sau khi đã sang khung mới -> danh sách cũ giữ mãi + vỡ tab Shop/Breed lần nạp sảnh đầu mỗi khung — LỖI GỐC, clone
     * sửa (anh 09/10): khu vượt mảng lấy phần tử cuối.
     */
    function rollMonsterShop(area, rng) {
        var cd = C.chancetierdbyarea, cs = C.chancetiersbyarea;
        function pick(star, fb) { var p = shopPool(star, area); return p.length ? p[randInt(rng, 0, p.length)] : fb; }
        var first = rng() * 100 < cd[Math.min(area, cd.length - 1)] ? pick(1, 10) : pick(2, 11);
        var b = pick(3, 12), s = shopPool(5, area);
        var last = rng() * 100 < cs[Math.min(area, cs.length - 1)] && s.length ? s[randInt(rng, 0, s.length)] : pick(4, 3);
        return [first, b, last];
    }
    /**
     * GameTools.GetMonsterPrice (float32): K x 0,903^n x (mul x 1,082^n x (1,082^(n+1) - 1) / 0,075) x 0,981, lên số
     * nguyên (CeilToInt) rồi cắt xuống bội 10 (D, C) / 100 (B) / 1000 (A trở lên). mul = monsterpricemultiplier theo
     * sao, K = 1,2 với A+, n = số lần đã mua ở ô đó trong khung (D 90, 180, 280...; C 150, 300...).
     */
    function monsterPrice(tier, n) {
        var mul = F(C.monsterpricemultiplier[TIER_STAR[tier] - 1]), k = F(tier === 4 ? 1.2 : 1);
        var a = F(Math.pow(F(1.082), n)), b = F(Math.pow(F(1.082), n + 1)), c = F(Math.pow(F(0.903), n));
        var v = F(F(F(k * c) * F(F(F(mul * a) * F(b - 1)) / F(0.075))) * F(0.981));
        var step = tier < 2 ? 10 : (tier === 2 ? 100 : 1000);
        return Math.floor(Math.ceil(v) / step) * step;
    }

    // ------------------------------------------------------------------ phần thưởng của popup bóng thưởng (RewardData)
    // t: 0 kẹo quái (id, q con), 1 gói gem (id = gói, q gem), 2 gem, 3 quái ngẫu nhiên, 4 item (id 0 Meteor, 1 Storm,
    // 2 Freezer), 5 tim
    var R_MONSTER = 0, R_GEMPACK = 1, R_GEM = 2, R_ITEM = 4, R_HEART = 5;
    // StartSceneManager.CheckDailyReward: quái ngày 2/5/7 (bộ khởi đầu) và quái thêm ngày 7 (PrivateImplementationDetails)
    var DAILY_MON = [1, 4, 7], DAILY_MON7 = [10, 11, 13, 14, 19, 17];
    /**
     * BundleShopItemManager.GetRandomMonsterFromList: rút một chỉ số; trúng đúng loài loại trừ thì lấy loài KẾ (hết danh
     * sách thì về đầu) — không rút lại.
     */
    function pickFrom(ids, ex, rng) {
        if (!ids.length) return -1;
        var i = randInt(rng, 0, ids.length);
        if (ids[i] === ex) i++;
        return ids[i < ids.length ? i : 0];
    }
    /**
     * BundleShopItemManager.GetRewardData: mỗi cặp (sao, số con) của gói rút Random(0, 1) < GetSplitChance (0 với < 2 con,
     * còn lại min(1, Lerp(0,04; 0,7; số/20))) thì chia hai loài: (int)(số x Random(0,38; 0,5)) (tối thiểu 1) con loài a +
     * phần còn lại loài b (b khác a theo pickFrom), không thì cả số cho một loài. Loài lấy theo GetMonsterDictByTier
     * (shopPool: loài gặp được khi đã mở `area` khu). Cuối cùng túi gem {t 1, id gói, q gems}.
     */
    function bundleRewards(cfg, area, gems, rng) {
        var out = [], k;
        for (k = 0; k < 2; k++) {
            var q = cfg.qty[k], pool = shopPool(cfg.star[k], area);
            if (!pool.length || !(q > 0)) continue;
            var ch = q < 2 ? 0 : Math.min(1, lerpF(0.04, 0.7, q / 20));
            if (rng() < ch) {
                var part = Math.max(1, Math.floor(q * randFloat(rng, 0.38, 0.5)));
                var a = pickFrom(pool, -1, rng), b = pickFrom(pool, a, rng);
                out.push({ t: R_MONSTER, q: part, id: a }, { t: R_MONSTER, q: q - part, id: b });
            } else out.push({ t: R_MONSTER, q: q, id: pickFrom(pool, -1, rng) });
        }
        out.push({ t: R_GEMPACK, q: gems, id: cfg.pack });
        return out;
    }
    /**
     * Quà ngày thứ n (1..7) của chu kỳ 7 ngày: gem min(2n + 8, 20); tim 5 ngày 3/6/7 khi đã mở hơn 2 khu
     * (zoneIndexUnlockChallenge); ngày 2/5/7 thêm 1 kẹo quái khởi đầu ngẫu nhiên; ngày 7 thêm 1 kẹo quái hiếm, 1 Storm
     * và 1 item ngẫu nhiên.
     */
    function dailyRewards(n, area, rng) {
        var out = [{ t: R_GEM, q: Math.min(n * 2 + 8, 20), id: 0 }];
        if (area > 2 && n < 8 && ((1 << n) & 200)) out.push({ t: R_HEART, q: 5, id: 0 });
        if (n < 8 && ((1 << n) & 0xa4)) {
            out.push({ t: R_MONSTER, q: 1, id: DAILY_MON[randInt(rng, 0, DAILY_MON.length)] });
            if (n === 7) {
                out.push({ t: R_MONSTER, q: 1, id: DAILY_MON7[randInt(rng, 0, DAILY_MON7.length)] });
                out.push({ t: R_ITEM, q: 1, id: 1 });
                out.push({ t: R_ITEM, q: 1, id: randInt(rng, 0, 3) });
            }
        }
        return out;
    }

    // ------------------------------------------------------------------ ấp trứng (BreedTabManager)
    // .ctor: hatchPercentageByTier / maxHatchPercentageByTier (%, theo tier D..S+), maxAllowedTap 1000, saveTapDelay 3 s,
    // GameTools.eggHatchDurationInMinute 180, baseTimePrice 150, boostPercentage 70
    var HATCH_BASE = [100, 25, 12, 7, 3, 2, 0.5], HATCH_MAX = [100, 87, 55, 36, 28, 18, 9];
    var BREED = { MAX_TAP: 1000, SAVE_DELAY: 3, HATCH_MIN: 180, TIME_PRICE: 150, BOOST: 70, BASE: HATCH_BASE, MAX: HATCH_MAX };
    /**
     * GetHigherTierPercentage: % hiện tại cur đã vượt trần của tier (chỉ sau Boost 70% ở tier trần < 70) thì giữ nguyên,
     * không thì Lerp(base, max, số chạm / 1000) trên float32.
     */
    function hatchPct(tier, taps, cur) {
        var mx = HATCH_MAX[tier];
        if (cur > mx) return cur;
        return lerpF(HATCH_BASE[tier], mx, F(F(taps) / F(BREED.MAX_TAP)));
    }
    /** GetBoostPercentagePrice(true): giá gốc = CeilToInt(mul x 0,082 / 0,075 x 0,981), mul = monsterpricemultiplier theo sao. */
    function boostBase(tier) {
        var mul = F(C.monsterpricemultiplier[TIER_STAR[tier] - 1]);
        return Math.ceil(F(F(F(mul * F(0.082)) / F(0.075)) * F(0.981)));
    }
    /** Giá Boost ở p%: max(1, RoundToInt(base x (70 - p + 10) / 100)). */
    function boostPrice(base, p) {
        return Math.max(1, roundEven(F(F(F(base) * F(F(BREED.BOOST - p) + 10)) / 100)));
    }
    /** GetBoostTimePrice: ms = mốc nở - bây giờ; max(1, RoundToInt(giây x 150 / 10800)) (quá giờ: 1). */
    function finishPrice(ms) {
        var secs = F(ms / 1000);
        return Math.max(1, roundEven(F(F(secs * BREED.TIME_PRICE) / F(BREED.HATCH_MIN * 60))));
    }
    /** OnBoostButtonClicked: tier có trần > 70 (chỉ C) thì đổi số chạm thành mức cho đúng 70% (C: 726). -1 = không đổi. */
    function boostTaps(tier) {
        var mx = HATCH_MAX[tier], b = HATCH_BASE[tier];
        if (!(BREED.BOOST < mx)) return -1;
        return roundEven(lerpF(0, BREED.MAX_TAP, F(F(BREED.BOOST - b) / F(mx - b))));
    }
    /**
     * CreateNewHatchSeason: ô đội bắt đầu ngẫu nhiên rồi dò tới ô có quái (vòng lại); quái hạng D -> bạn ghép ngẫu nhiên hạng C;
     * còn lại Random(0, 1) >= 0,6 hoặc đã là dạng đầu (id <= minevo) -> quái ngẫu nhiên ở tier Random(0, tier) (theo sao,
     * GetMonsterDictByTier = shopPool), không thì dạng trước ngẫu nhiên Random(minevo, id). Tier bạn ghép cao hơn thì đổi chỗ.
     * Đội trống: gốc lặp vô tận — trả null.
     */
    function breedPair(team, area, rng) {
        var M = MHData.monsters, i = randInt(rng, 0, team.length), key = 0, n;
        for (n = 0; n < team.length; n++) {
            key = team[i];
            if (key > 0) break;
            i++;
            if (i > 3) i = 0;
        }
        if (!(key > 0)) return null;
        function atTier(t) { var l = shopPool(TIER_STAR[t], area); return l[randInt(rng, 0, l.length)]; }
        var m = M[key], max = m.tier, partner;
        if (max === 0) partner = atTier(1);
        else if (rng() >= 0.6 || key <= m.minevo) partner = atTier(randInt(rng, 0, max));
        else partner = randInt(rng, m.minevo, key);
        return max < M[partner].tier ? { hi: partner, lo: key } : { hi: key, lo: partner };
    }
    /** FinishHatching: p >= 70 thì trừ 8 (ghi lại p); Random(0, 100) >= p -> loài thấp. Trả {p, high}. */
    function hatchRoll(p, roll) {
        if (BREED.BOOST <= p) p = F(p - 8);
        return { p: p, high: !(p <= roll) };
    }
    /** TimeSpan Hours/Minutes/Seconds (ms >= 0), {0:D2}. */
    function pad2(v) { return (v < 10 ? '0' : '') + v; }
    function clock(ms) {
        return pad2(Math.floor(ms / 3600000) % 24) + ':' + pad2(Math.floor(ms / 60000) % 60) + ':' + pad2(Math.floor(ms / 1000) % 60);
    }
    function clockHM(ms) { return pad2(Math.floor(ms / 3600000) % 24) + ':' + pad2(Math.floor(ms / 60000) % 60); }

    /** GetNumOfPick: chỉ số ngưỡng đầu tiên lớn hơn điểm. */
    function pickCount(score) {
        var th = C.rewardthreshold;
        for (var i = 0; i < th.length; i++) if (score < th[i]) return i;
        return th.length;
    }
    function maxRewardQty(d) {
        if (d < 5) return Math.max(1, d);
        var v = 2;
        for (var i = 0; i < QSTEP.length; i++) if (d >= QSTEP[i][0]) v = QSTEP[i][1];
        return v;
    }
    function morePickPrice(k) { var m = C.onemorepickpricemul; return m[Math.min(k, m.length - 1)]; }
    function zonePrice(z) { var c = MHData.cities[z]; return c ? c.price : 0; }
    function slotPrice(i) { return C.teamposunlock[i] || 0; }

    // ---- quảng cáo thêm 10/10 (anh duyệt) ----
    /**
     * Rương quà trong trận Safari, theo MatchInGameGiftManager của Battle Match: hiện khi đã quá 4 phút từ lần trước và có
     * video; thôi / xem dở / bỏ qua thì ẩn, đếm lại 4 phút. Trận thời gian thực không có "lượt" như Battle Match nên: trận
     * chạy ít nhất RUN giây mới hiện, hiện SHOW giây không ai chạm thì ẩn. Quà = 1 item trận ngẫu nhiên (0-2).
     */
    var GIFT = { WAIT: 240, RUN: 15, SHOW: 15 };
    function giftDue(now, last, run) { return run >= GIFT.RUN && now - last >= GIFT.WAIT * 1000; }
    function giftItem(rng) { return randInt(rng, 0, 3); }
    /**
     * fullreviveprice[khu]. Mảng gốc chỉ 8 phần tử: gốc đọc vượt mảng ở khu 9-12 (popup thua ném IndexOutOfRange giữa
     * Init, hồi cả đội miễn phí không giới hạn) — LỖI GỐC, clone sửa (anh 09/10): khu vượt mảng lấy phần tử cuối (100).
     */
    function fullRevivePrice(z) { var a = C.fullreviveprice; return a[Math.max(0, Math.min(z, a.length - 1))]; }
    /**
     * min/maxdelaydropgem[khu] nguyên như gốc: khu 10 (0, 16), khu 11 (0, 0). Đặt lại ra 0 thì MHBattle._gemRoll khởi tạo
     * lại (gốc kẹt ở 0, hết gem mọi khu tới khi tắt app — lỗi đã sửa).
     */
    function gemDropRange(z) { return [C.mindelaydropgem[z], C.maxdelaydropgem[z]]; }

    /**
     * ElementInfoManager.SetDetailBox: duyệt hàng X của MonsterTypeChart (hệ ĐÁNH), chart[X][ele] > 1 thì thêm vào
     * "Weak against: ", < 1 thì vào "Resistant against: "; hai dòng nối bằng "\n\n". Gốc ghi mỗi hệ elementText[X] + ", "
     * nên thừa dấu phẩy cuối dòng ("FIRE, FLY,") — đợt 15 (ảnh máy v53) nối bằng ", " bỏ phẩy cuối; dòng rỗng (NORMAL không
     * khắc gì) ghi "NONE" thay vì để trống sau dấu hai chấm.
     */
    function elementDetail(ele) {
        var ch = MHData.typeChart, weak = [], res = [];
        for (var x = 0; x < ch[0].length; x++) {
            var m = ch[x][ele];
            if (m > 1) weak.push(ELE_TEXT[x]);
            else if (m < 1) res.push(ELE_TEXT[x]);
        }
        return 'Weak against: ' + (weak.join(', ') || 'NONE') + '\n\nResistant against: ' + (res.join(', ') || 'NONE');
    }

    /**
     * ĐỢT 13 (anh 09/11/2026, PHAN_TICH_IAP_SANG_ADS.md mục ANH CHỐT): shop không còn IAP, mọi món đổi bằng video thưởng với
     * hạn mức theo NGÀY MÁY (MHAdShop). Hằng để chỉnh sau qua CDN:
     *   gem    FREE GEMS (thẻ Shop + đảo gem + BuyGemPopup chung một bộ đếm): n lượt/ngày, hồi cd giây; mỗi video
     *          round(mul x avgGem) kẹp [min, max]; lượt thứ bonusEvery, 2 x bonusEvery... thêm bonus gem
     *   item   thẻ +1 Meteor / Storm / Freezer / LUCKY BOX (ngẫu nhiên 1 trong 3): n lượt/ngày MỖI THẺ, hồi cd chung cả mục
     *   heart  +qty tim một video (AddHeartPopup): n lượt/ngày
     *   bundle gói ưu đãi: xem đủ n video trong khung 8 giờ (MHRules.shopWindow) thì mở gói; túi gem theo gói pack 0..5
     */
    var ADSHOP = {
        gem: { n: 8, cd: 180, mul: 1.5, min: 20, max: 60, bonusEvery: 4, bonus: 50 },
        item: { n: 2, cd: 120, cards: 4 },
        heart: { n: 6, cd: 60, qty: 5 },
        bundle: { n: 5, cd: 60, gems: [100, 100, 200, 400, 400, 400] },
        lag: 120000      // giờ máy lùi quá lag ms so với mốc đã thấy = tua giờ: không sang ngày mới, hồi kẹp về đủ cd
    };

    return {
        ADSHOP: ADSHOP,
        TIER_STAR: TIER_STAR, TIER_NAME: TIER_NAME, RADIUS: RADIUS, ELE_TEXT: ELE_TEXT, ELE_SHORT: ELE_SHORT,
        elementDetail: elementDetail,
        EASY_MIX: 4, HARD_SET1: 5, MIX_AFTER: 229, maxPick: C.maxpick,
        randInt: randInt, randFloat: randFloat, lerp: lerp,
        randomGesture: randomGesture, sessionSymbols: sessionSymbols, pool: pool,
        radius: function (tier) { return RADIUS[tier] || 0.75; },
        halfWidth: halfWidth, maxLevel: maxLevel, levelUpGems: levelUpGems, skillAt: skillAt,
        skillStats: skillStats, statText: statText, STAT_ICON: STAT_ICON, round2: round2, fstr: fstr,
        pickCount: pickCount, maxRewardQty: maxRewardQty, morePickPrice: morePickPrice,
        zonePrice: zonePrice, slotPrice: slotPrice, fullRevivePrice: fullRevivePrice,
        gemDropRange: gemDropRange, shopWindow: shopWindow, shopPool: shopPool, rollMonsterShop: rollMonsterShop,
        monsterPrice: monsterPrice, pickFrom: pickFrom, bundleRewards: bundleRewards, dailyRewards: dailyRewards,
        lerpF: lerpF, roundEven: roundEven, BREED: BREED, hatchPct: hatchPct, boostBase: boostBase, boostPrice: boostPrice,
        finishPrice: finishPrice, boostTaps: boostTaps, breedPair: breedPair, hatchRoll: hatchRoll, clock: clock, clockHM: clockHM,
        /** Gem một video FREE GEMS: gốc round(1,5 x avgGem) (GetFreeGemAmount); đợt 13 kẹp [ADSHOP.gem.min, max]. */
        freeGemAmount: function (avg) {
            var g = ADSHOP.gem;
            return Math.max(g.min, Math.min(g.max, Math.round(avg * g.mul)));
        },
        GIFT: GIFT, giftDue: giftDue, giftItem: giftItem,
        ITEM_NAME: ['Meteor', 'Storm', 'Freezer'],     // chữ thẻ BuyItemPopup gốc
        VIDEO_HEARTS: ADSHOP.heart.qty,     // tim một video ở AddHeartPopup (thêm 10/10) = giá một lượt Challenge (heartCostPerLevel)
        isBossType: function (mt) { return mt >= 10; }
    };
})();
