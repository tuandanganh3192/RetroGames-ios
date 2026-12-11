// FILE: src/jsGames/BattleMatch/BMRules.js
/**
 * BMRules — luật tĩnh của Battle Match (bản sao Battle Match 3, vCube 1.1.0): không trạng thái, không cocos.
 * Nguồn: GAMEPLAY-RULES.txt (GR), ECONOMY-MONETIZATION.txt (EC) và mã dịch ngược decompiled/_global/*.c
 * (dẫn "Lớp.Hàm" + RVA). Bản gốc là il2cpp ARM 32 bit: số thực là float32 tính từng phép (không gộp FMA), nên
 * mọi công thức ở đây làm tròn float32 sau MỖI phép bằng F() để số hiện ra khớp từng chữ số; Mathf.RoundToInt là
 * làm tròn nửa về số CHẴN (roundUnity), ép (int) là cắt về 0 (trunc).
 *
 * API (thêm so với kế hoạch: F, trunc, randInt, weightedIndex, maxStar, stackPower, waveDelays, nextDelay, keyRoll,
 * KEYS_PER_DAY, ITEM, TIER_STAR):
 *   F(x)                         float32 (Math.fround)
 *   roundUnity(x)                Mathf.RoundToInt: 0.5 -> 0, 1.5 -> 2, 2.5 -> 2, 45.5 -> 46
 *   trunc(x)                     ép (int) của C#
 *   randInt(rng, a, b)           Random.Range(int a, int b): [a, b); b <= a trả a
 *   weightedIndex(rng, w)        GameTools.GetRandomIndex: chỉ số theo trọng số nguyên, không trúng ô nào -> 0
 *   memberStatsRaw(bt, lv, star, expLv, mul)  -> {atk, reco, hp}   (mul = {atk, reco, hp} hệ số loài MatchMonsterData)
 *   memberStats(id, lv, star, expLv)           -> {atk, reco, hp}   (expLv = cấp NGƯỜI CHƠI, GameTools.GetExpLevel)
 *   defaultLvStar(id) -> {lv, star};  maxStar(id);  maxLevel(star);  lvUpPrice(lv, star) -> {gold, token}
 *   TIER_STAR, tierStar(tier)
 *   enemyStats(li, code) -> {id, ele, hp, atk, boss, skill}   (code = mã trong wave: id + 1000 * bit kỹ năng/boss)
 *   effective(atkEle, defEle) -> 1 | 2
 *   stackPower(atk, count, prop) -> int     (power cộng thêm của một member cho một nhóm count ô; prop 1 hoặc 0.6)
 *   comboPower(base, combo) -> int
 *   stars(turns, level) -> 1..3
 *   waveDelays(n, rng) -> [delay của enemy 0..n-1]
 *   nextDelay(delay, alive, rng) -> delay mới
 *   KEYS_PER_DAY; keyRoll(rng, keysLeft) -> {drop, left}
 *   ITEM = {MONSTER, ITEM, KEY, GOLD, GEM, EXP, HEART, QUEST, STONE}
 *   levelReward(li, key) -> [{type, id, qty}]   (key = kết quả keyRoll(...).drop)
 */
var BMRules = (function () {
    var D = BMData, C = BMData.mc;
    var F = Math.fround || function (x) { return x; };
    // DatabaseCenter.InitConfigData: TierGeneralInfo(star) của D, C, B, A, A+, S, S+ (GameTools.GetTierStar đọc .star)
    var TIER_STAR = [1, 2, 3, 4, 4, 5, 5];
    // UniversalItemType (ENUMS.txt)
    var ITEM = { MONSTER: 0, ITEM: 1, KEY: 2, GOLD: 3, GEM: 4, EXP: 5, HEART: 6, QUEST: 7, STONE: 8 };
    // GetLevelRewardList: id thẻ chìa / vàng / exp; orb -> id = itemappearorder[orb - 1] + 0x15
    var KEY_ID = 17, GOLD_ID = 20, EXP_ID = 19, ORB_BASE = 21;

    /** Mathf.RoundToInt (dịch ngược): nửa làm tròn về số chẵn. */
    function roundUnity(v) {
        var f = Math.floor(v), d = v - f;
        if (d > 0.5 || (d === 0.5 && f % 2 !== 0)) f += 1;
        return f === 0 ? 0 : f;     // không trả -0
    }
    function trunc(v) { return v < 0 ? Math.ceil(v) : Math.floor(v); }
    /** Random.Range(int a, int b) của Unity: [a, b); b <= a thì trả a. */
    function randInt(rng, a, b) { return b <= a ? a : a + Math.floor(rng() * (b - a)); }
    /** GameTools.GetRandomIndex(int[] chances): r = Range(0, tổng), quét cộng dồn, không trúng (tổng 0) -> 0. */
    function weightedIndex(rng, w) {
        var sum = 0, i, cum = 0;
        for (i = 0; i < w.length; i++) sum += w[i];
        var r = randInt(rng, 0, sum);
        for (i = 0; i < w.length; i++) {
            if (cum <= r && r < w[i] + cum) return i;
            cum += w[i];
        }
        return 0;
    }

    /**
     * DatabaseCenter.GetMatchMonsterStats (RVA 0x31C224), đúng thứ tự phép float32 của bản gốc:
     *   sao = (star - 1) * 0.25 + 1;  exp = (bonusatkpercentperlv * 0.01) * (expLv - 1) + 1
     *   atk = Round(((((exp * sao) * (baseatk + (lv - 1) * atkinc)) * mul.atk) * 0.01) * bt.atk * 0.01)
     *   reco / hp như atk nhưng KHÔNG nhân exp (GR 3.1). bt = MatchMonsterMultiplier[basetypeid - 1].
     * Bảng tham chiếu GR 3.1 (hệ số loài 100) khớp đủ 12 dòng; dòng lv1 1 sao ra atk 45.5 -> 46 (làm tròn chẵn).
     */
    function memberStatsRaw(bt, lv, star, expLv, mul) {
        var b = D.basetypes[bt];
        var sm = F(F(F(star - 1) * F(0.25)) + 1);
        var em = F(F(F(F(C.bonusatkpercentperlv) * F(0.01)) * F(expLv - 1)) + 1);
        var lvf = F(lv - 1);
        var baseA = F(F(C.baseatk) + F(lvf * F(C.atkinc)));
        var baseR = F(F(C.basereco) + F(lvf * F(C.recoinc)));
        var baseH = F(F(C.basehp) + F(lvf * F(C.hpinc)));
        var c1 = F(0.01);
        return {
            atk: roundUnity(F(F(F(F(F(F(em * sm) * baseA) * F(mul.atk)) * c1) * F(b.atk)) * c1)),
            reco: roundUnity(F(F(F(F(F(sm * baseR) * F(mul.reco)) * c1) * F(b.reco)) * c1)),
            hp: roundUnity(F(F(F(F(F(sm * baseH) * F(mul.hp)) * c1) * F(b.hp)) * c1))
        };
    }
    function memberStats(id, lv, star, expLv) {
        var r = D.match[id];
        return memberStatsRaw(r.bt, lv, star, expLv, r);
    }
    /** DatabaseCenter.GetDefaultLevelAndStar (RVA 0x31C7FC): sao = minstar của basetype, lv = (sao - 1) * 20, 0 -> 1. */
    function defaultLvStar(id) {
        var star = D.basetypes[D.match[id].bt].min, lv = (star - 1) * C.maxlevelperstar;
        return { lv: lv === 0 ? 1 : lv, star: star };
    }
    /**
     * reskin (anh 03/11: "budlemon lại to hơn hẳn flowermon ... trong khi nó cấp thấp hơn"): hệ số cỡ hiển thị quái theo
     * bậc tiến hoá trong chuỗi minevo..maxevo — chuỗi 3 bậc 0,78 / 0,89 / 1, chuỗi 2 bậc 0,84 / 1; quái một bậc theo
     * tier (<= 1: 0,89, còn lại 1). Nhân với cỡ đích của từng màn (BMArt.monPlace).
     */
    function monScale(id) {
        var m = D.monsters[id];
        if (!m) return 1;
        var n = m.maxevo - m.minevo + 1, s = id - m.minevo;
        if (n >= 3) return [0.78, 0.89, 1][Math.min(2, s)];
        if (n === 2) return s ? 1 : 0.84;
        return m.tier <= 1 ? 0.89 : 1;
    }
    /** DatabaseCenter.GetMaxStar: maxstar của basetype. */
    function maxStar(id) { return D.basetypes[D.match[id].bt].max; }
    /** MonsterInfoPopupManager.SetupData (RVA 0x2DDE00): cấp tối đa = maxlevelperstar * sao. */
    function maxLevel(star) { return C.maxlevelperstar * star; }
    /** MonsterInfoPopupManager.SetupData: vàng = baselvupprice + (lv - 1) * lvuppriceincperlevel; token = sao * tokenreqperlv. */
    function lvUpPrice(lv, star) {
        return { gold: C.baselvupprice + (lv - 1) * C.lvuppriceincperlevel, token: star * C.tokenreqperlv };
    }
    function tierStar(t) { return TIER_STAR[t] || 1; }

    /**
     * Một enemy của wave (GR 4.2):
     *  - MatchEnemyTeamManager.SetupWave (RVA 0x37E1C4) truyền maxHp = (int)level.hp, atk = (int)level.atk;
     *  - MatchEnemyManager.Init (RVA 0x3794EC): abilityCode = code / 1000, id = code % 1000, ele = MatchMonsterData[id].eletype,
     *    hp = RoundToInt(maxHp * ((tierStar - 1) * 0.1 + 1)) với tierStar từ MonsterData[id].TIER;
     *  - InitAbilities (RVA 0x37A3D8): bit 1 = boss: hp = RoundToInt(hp * 2.2), atk = (int)(atk * 1.5); bit 0 = có kỹ năng hệ.
     */
    function enemyStats(li, code) {
        var L = D.levels[li], id = code % 1000, ab = Math.floor(code / 1000), mon = D.monsters[id];
        var ts = tierStar(mon ? mon.tier : 0);
        var hp = roundUnity(F(F(trunc(L.hp)) * F(F(F(ts - 1) * F(0.1)) + 1)));
        var atk = trunc(L.atk), boss = (ab & 2) !== 0;
        if (boss) {
            hp = roundUnity(F(F(hp) * F(2.2)));
            atk = trunc(F(F(atk) * F(1.5)));
        }
        return { id: id, ele: D.match[id].ele, hp: hp, atk: atk, boss: boss, skill: (ab & 1) !== 0 };
    }

    /**
     * GameTools.GetEffectiveMultiplier(dam, t1, t2) (GameTools.c ~7472): dam None -> 1; điểm = dấu(chart[dam][t1] - 1)
     * (+ dấu(chart[dam][t2] - 1) khi t2 != None); điểm >= 1 -> x2, còn lại x1 (0.7 vẫn x1). Enemy gọi với t2 = None
     * (MatchEnemyManager.AddDamage), nên chỉ còn chart[atk][def] > 1.
     */
    function effective(a, d) {
        if (a < 0 || a > 8 || d < 0 || d > 8) return 1;
        return D.typeChart[a][d] > 1 ? 2 : 1;
    }
    /** MatchMemberManager.StackPower (RVA 0x3817DC): targetPower += (int)(atkProportion * (float)(attackPw * numOfBlock)). */
    function stackPower(atk, count, prop) {
        return trunc(F(F(prop === undefined ? 1 : prop) * F(atk * count)));
    }
    /**
     * MatchMemberManager.SetCombo (coroutine MoveNext RVA 0x382388): finalAtkPower = targetPower, rồi với i = 1..combo-1
     * targetPower = RoundToInt(final * (i * 0.1 + 1)) — mỗi bước tính lại từ final nên chỉ bước cuối có nghĩa.
     */
    function comboPower(base, combo) {
        if (combo < 2) return base;
        return roundUnity(F(F(base) * F(F(F(combo - 1) * F(0.1)) + 1)));
    }
    /** TournamentGameoverPopupManager (IncreaseStarSequence): sao 1; turn <= star2 -> 2; turn <= star3 -> 3 (xét sau, đè). */
    function stars(turns, l) {
        var s = 1;
        if (turns <= l.star2) s = 2;
        if (turns <= l.star3) s = 3;
        return s;
    }

    /**
     * MatchEnemyTeamManager.SetupWave (RVA 0x37E1C4), GR 4.3:
     *  - n = 1: danh sách [2] (Random < 0.75) hoặc [3]; n > 1: [2, 3, ..., n + 1];
     *  - mỗi phần tử > 1: Random < 0.8 thì trừ 1;
     *  - enemy thứ i (theo thứ tự trong wave) bốc ngẫu nhiên một phần tử còn lại (Range(0, Count)) rồi bỏ nó ra.
     */
    function waveDelays(n, rng) {
        var list = [], out = [], i;
        if (n === 1) list.push(rng() < 0.75 ? 2 : 3);
        else for (i = 2; i <= n + 1; i++) list.push(i);
        for (i = 0; i < list.length; i++) {
            if (list[i] > 1 && rng() < F(0.8)) list[i]--;
        }
        for (i = 0; i < n; i++) {
            var j = randInt(rng, 0, list.length);
            out.push(list[j]);
            list.splice(j, 1);
        }
        return out;
    }
    /**
     * MatchEnemyTeamManager.UpdateTurnDelay (RVA 0x37EE8C) cho MỘT enemy còn sống (gọi lần lượt theo thứ tự enemy):
     * d = delay - 1; d < 1 thì d = max(2, alive + (Random < 0.21 ? 1 : 0)) — chỉ lúc đó mới rút ngẫu nhiên.
     */
    function nextDelay(delay, alive, rng) {
        var d = delay - 1;
        if (d < 1) d = Math.max(2, alive + (rng() < F(0.21) ? 1 : 0));
        return d;
    }

    /**
     * Rơi chìa khi thắng (GetLevelRewardList): r = Range(0, 100); còn quota trong ngày và r < dropkeypercent (70) thì
     * rơi 1 chìa, quota - 1. Rút ngẫu nhiên kể cả khi quota = 0. Đổi ngày (DayOfYear khác ngày lưu) thì người gọi đặt lại
     * quota = KEYS_PER_DAY (maxkeyperday = 8) TRƯỚC khi gọi.
     */
    function keyRoll(rng, keysLeft) {
        var r = randInt(rng, 0, 100), drop = keysLeft > 0 && F(r) < F(C.dropkeypercent);
        return { drop: drop, left: drop ? keysLeft - 1 : keysLeft };
    }
    /**
     * DatabaseCenter.GetLevelRewardList (RVA 0x31E8B8), đúng thứ tự thẻ:
     *  1. token[0] > 0: quái token[0] x token[1];
     *  2. orb > 0: item id itemappearorder[orb - 1] + 21 x 1;
     *  3. chìa (id 17) x 1 nếu key (keyRoll);
     *  4. item park: đếm từng giá trị trong level.item theo thứ tự xuất hiện đầu (Dictionary<int,int>) -> monsterQuest
     *     id ParkConfig[k - 1].monsterid x số lần;
     *  5. vàng (id 20): battlegoldreward, multiplegold > 0 thì RoundToInt(vàng * multiplegold);
     *  6. exp (id 19): expreward, doubleexp > 0 thì RoundToInt(exp * doubleexp).
     */
    function levelReward(li, key) {
        var L = D.levels[li], out = [], cnt = {}, order = [], i;
        if (L.token && L.token[0] > 0) out.push({ type: ITEM.MONSTER, id: L.token[0], qty: L.token[1] });
        if (L.orb > 0) out.push({ type: ITEM.ITEM, id: C.itemappearorder[L.orb - 1] + ORB_BASE, qty: 1 });
        if (key) out.push({ type: ITEM.KEY, id: KEY_ID, qty: 1 });
        for (i = 0; i < (L.item || []).length; i++) {
            var k = L.item[i];
            if (cnt[k] === undefined) { cnt[k] = 0; order.push(k); }
            cnt[k]++;
        }
        for (i = 0; i < order.length; i++) out.push({ type: ITEM.QUEST, id: D.parks[order[i] - 1].mon, qty: cnt[order[i]] });
        var g = C.battlegoldreward, e = C.expreward;
        if (L.gold > 0) g = roundUnity(F(F(g) * F(L.gold)));
        if (L.exp > 0) e = roundUnity(F(F(e) * F(L.exp)));
        out.push({ type: ITEM.GOLD, id: GOLD_ID, qty: g });
        out.push({ type: ITEM.EXP, id: EXP_ID, qty: e });
        return out;
    }

    /**
     * Việc 19 (anh 09/11/2026, bỏ IAP shop -> video thưởng; BMAdShop): hạn mức theo khoá. n = lượt / ngày (bundle: / khung 8 giờ),
     * cd = giây hồi sau mỗi video (item: hồi chung cả mục). gem: +amount mỗi video, lượt chia hết bonusEvery (4 / 8) cộng bonus
     * -> 8 x 20 + 2 x 50 = 260 gem / ngày. bundle.gems = túi gem thay gói IAP theo id BMData.bundles (Bronze / Silver / Silver /
     * Golden; gốc 400 / 1.800 / 6.500 / 14.000 gem bán tiền thật). star3Gem = gem cộng LẦN ĐẦU một màn đạt 3 sao (BMEconomy.winLevel).
     * lag = ms giờ máy được phép lùi mà vẫn coi là bình thường (chống tua giờ).
     */
    var ADSHOP = {
        gem: { n: 8, cd: 180, amount: 20, bonusEvery: 4, bonus: 50 },
        item: { n: 2, cd: 120 },
        heart: { n: 8, cd: 60, qty: 5 },
        bundle: { n: 5, cd: 60, gems: [100, 200, 300, 500] },
        star3Gem: 10,
        lag: 120000
    };

    return {
        ADSHOP: ADSHOP,
        F: F, roundUnity: roundUnity, trunc: trunc, randInt: randInt, weightedIndex: weightedIndex,
        memberStatsRaw: memberStatsRaw, memberStats: memberStats, defaultLvStar: defaultLvStar, maxStar: maxStar, monScale: monScale,
        maxLevel: maxLevel, lvUpPrice: lvUpPrice, TIER_STAR: TIER_STAR, tierStar: tierStar, enemyStats: enemyStats,
        effective: effective, stackPower: stackPower, comboPower: comboPower, stars: stars,
        waveDelays: waveDelays, nextDelay: nextDelay, KEYS_PER_DAY: C.maxkeyperday, keyRoll: keyRoll,
        ITEM: ITEM, levelReward: levelReward
    };
})();
