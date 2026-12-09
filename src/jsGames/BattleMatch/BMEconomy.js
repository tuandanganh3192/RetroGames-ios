// FILE: src/jsGames/BattleMatch/BMEconomy.js
/**
 * BMEconomy — luật kinh tế meta của Battle Match (bản sao Battle Match 3, vCube 1.1.0): thưởng màn, rương, quà ngày,
 * summon / level-up / enhance quái, park, special offer, đảo gem, rương quà trong trận.
 * Thuần JS, không cocos: trạng thái đọc / ghi qua BMProfile, công thức tĩnh dùng chung BMRules (F, roundUnity, randInt,
 * weightedIndex, maxStar, maxLevel, lvUpPrice, stars, keyRoll, levelReward), mọi ngẫu nhiên đi qua tham số rng() trả [0, 1).
 * Nạp sau BMData, BMRules, BMProfile.
 *
 * Quy ước Unity: Random.Range(int a, b) = BMRules.randInt (a == b trả a, KHÔNG rút số); Random.Range(float a, b) =
 * a + rng() * (b - a) làm tròn float32; Mathf.Lerp kẹp t vào [0, 1] (disassembly 0xA410CC); RoundToInt làm tròn nửa
 * về số chẵn. Thẻ thưởng {type, id, qty}: type = UniversalItemType (BMRules.ITEM), id = id quái hoặc ItemTextEnum.
 *
 * Lỗi bản gốc đã SỬA ở đây (ghi kèm chỗ sửa): GetRandomQuatityEach thiếu (base - 1) món ở cọc cuối; GetMonsterStoneInfo
 * đếm đá T2 bằng số đá T1 (và đọc vượt mảng ở 6 sao). Lỗi ở hồ sơ (park) ghi ở BMProfile.
 */
var BMEconomy = (function () {
    var D = BMData, C = BMData.mc, R = BMRules, P = BMProfile, F = BMRules.F;
    var T = BMRules.ITEM;
    var HOUR = 3600000, MIN = 60000;
    var api = {};

    // Mảng hằng <PrivateImplementationDetails> (đọc ở global-metadata.dat theo offset trong dump.cs)
    var HEART_QTY = [5, 10, 15, 20];          // E483D17F... (0x371053): tim thêm vào rương chìa / quà ngày
    var HEART_W = [40, 12, 8, 5];             // F19D7DBF... (0x371063): trọng số GetRandomIndex
    var BONUS_TOKEN_W = [10, 7, 2];           // BE0299BB... (0x3710E7): basetype 1/2/3 của token thưởng xem video
    var HEART_ID = 21;                        // ItemTextEnum.Heart
    var FLASIRE = 86;                         // GetChestRewardList: raretype cuối = 10 -> +1 token Flasire
    var DAILY_MONSTER = 52, DAILY_MONSTER_W = [85, 15];   // ShowDailyReward ngày 5: Blastdragin x1 (85) / x2 (15)
    var SKIP_REFRESH_GEM = 10;                // LevelMapPopupManager.OnRefreshBtnClicked 0x36F5F8: skipPrice = 0xA
    var PARK_COLLECTS_PER_STONE = 5;          // GetParkState 0x3219A8: số lần thu vàng >= 5 -> thu đá
    var PARK_MAX_STAR = 5;                    // ParkInfoPopupManager.SetParkData 0x2EC6C0: nút nâng bật khi sao < 5
    var GEM_ISLAND_MIN = 15, GEM_ISLAND_GEM = 10;   // FreeGemIslandBehavior .ctor 0x33A23C (delayShowAdsInMin, gemAmount)
    var GIFT_MIN = 4;                         // MatchInGameGiftManager.MeetShowGiftCondition 0x37F688: TotalMinutes > 4
    // ParkState (ENUMS)
    var PS = { WAIT_COIN: 0, COLLECT_COIN: 1, COLLECT_STONE: 2, NOT_ENOUGH_MONSTER: 3, READY_TO_OPEN: 4 };
    api.PARK_STATE = PS;
    api.HEART_QTY = HEART_QTY; api.HEART_W = HEART_W; api.BONUS_TOKEN_W = BONUS_TOKEN_W;
    api.SKIP_REFRESH_GEM = SKIP_REFRESH_GEM; api.PARK_MAX_STAR = PARK_MAX_STAR;

    // id quái theo thứ tự dataArray MatchMonsterData (index == monsterid, 0..86)
    var IDS = Object.keys(D.match).map(Number).sort(function (a, b) { return a - b; });

    /** Random.Range(float a, float b). */
    function randF(rng, a, b) { return F(a + rng() * (b - a)); }
    /** Mathf.Lerp 0xA410CC: t kẹp [0, 1], a + (b - a) * t (float32). */
    function lerp(a, b, t) {
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        return F(F(a) + F(F(F(b) - F(a)) * F(t)));
    }
    /** DatabaseCenter.IsMonsterEnable 0x31BE38: id >= 1 và MonsterData.enablestate == 1. */
    function enabled(id) { var m = D.monsters[id]; return id >= 1 && !!m && m.on === true; }

    // =============================== rương: GetChestRewardList 0x31D118 + hàm phụ ===============================

    /**
     * DatabaseCenter.GetDivision 0x31E0BC: số cọc. n = 1; tổng > 2 thì n = RoundToInt(Lerp(2, 7, (tổng - 3) / 97));
     * rồi n < tổng VÀ Random.Range(0f, 1f) < 0.4 -> n + 1 (n >= tổng thì không rút số).
     */
    function division(rng, total) {
        var n = 1;
        if (2 < total) n = R.roundUnity(lerp(2, 7, F(F(F(total) - 3) / 97)));
        if (n < total && randF(rng, 0, 1) < F(0.4)) n++;
        return n;
    }
    /**
     * DatabaseCenter.GetRandomQuatityEach 0x31E1D8: base = 3 (tổng < 3n -> 2, tổng < 2n -> 1); max = tổng - base * n;
     * cọc i < n - 1: r = Range(0, max), cọc = r + base, max -= r; cọc cuối = phần còn lại.
     * SỬA lỗi gốc: gốc ghi cọc cuối = max + 1, nên tổng nhận = tổng - base + 1 (popup rương hiện "COMMON TOKENS x12"
     * mà chỉ nhận 10); ở đây cọc cuối = max + base, tổng đúng bằng số hiện. Số lần rút ngẫu nhiên không đổi.
     */
    function splitQuantity(rng, total, n) {
        var base = 3, max, out = [], i, r;
        if (total < n * 3) base = 2;
        if (total < n * 2) base = 1;
        max = total - base * n;
        for (i = 0; i < n - 1; i++) {
            r = R.randInt(rng, 0, max);
            out.push(r + base);
            max -= r;
        }
        if (n >= 1) out.push(max + base);
        return out;
    }
    /**
     * SetMonsterByStarTypeAndExpLvReqDictionary 0x31DC38: danh sách 1..10 theo basetype, duyệt dataArray từ CUỐI về
     * đầu, lấy quái bật và minlevelappear < cấp người chơi.
     */
    function starTypeLists(expLv) {
        var L = {}, bt, i, id;
        for (bt = 1; bt <= 10; bt++) L[bt] = [];
        for (i = IDS.length - 1; i >= 0; i--) {
            id = IDS[i];
            if (enabled(id) && D.match[id].minlv < expLv) L[D.match[id].bt].push(id);
        }
        return L;
    }
    /** DatabaseCenter.InitStarType 0x31B5F0 (monsterByStarType): mọi quái bật theo basetype, dataArray tăng dần từ index 1. */
    function starTypeAll() {
        var L = {}, bt, i, id;
        for (bt = 1; bt <= 10; bt++) L[bt] = [];
        for (i = 1; i < IDS.length; i++) {
            id = IDS[i];
            if (enabled(id)) L[D.match[id].bt].push(id);
        }
        return L;
    }
    /**
     * GetRandomMonsterByStarType 0x31E32C: basetype rỗng thì lùi xuống basetype thấp hơn; r = Range(0, count);
     * count > 1 mà trùng quái vừa bốc (lastRandomMonsterId, giữ trong st) thì bốc lại tới khi khác.
     * (Gốc lùi tới key 0 thì ném KeyNotFoundException; không xảy ra vì basetype 1 luôn có quái minlevelappear 0.)
     */
    function randomMonsterByStarType(rng, lists, bt, st) {
        var list, id;
        while (bt >= 1 && lists[bt].length < 1) bt--;
        if (bt < 1) return 0;
        list = lists[bt];
        id = list[R.randInt(rng, 0, list.length)];
        if (list.length > 1 && id === st.last) {
            do { id = list[R.randInt(rng, 0, list.length)]; } while (id === st.last);
        }
        st.last = id;
        return id;
    }
    /** RemoveDuplicateItem 0x31E564: i tăng dần, j từ cuối về i + 1; cùng type + id thì cộng qty vào thẻ i, bỏ thẻ j. */
    function removeDuplicates(list) {
        var i, j;
        for (i = 0; i < list.length; i++) {
            for (j = list.length - 1; j > i; j--) {
                if (list[i].type === list[j].type && list[i].id === list[j].id) {
                    list[i].qty += list[j].qty;
                    list.splice(j, 1);
                }
            }
        }
        return list;
    }
    function piles(rng, total, make, out) {
        var n = division(rng, total), q = splitQuantity(rng, total, n), i;
        for (i = 0; i < n; i++) out.push(make(q[i]));
    }
    /**
     * DatabaseCenter.GetChestRewardList 0x31D118, đúng thứ tự rút số của gốc (ci = index MatchChestData:
     * 0 Treasure, 1 Magic, 2 Mystic, 3 Free, 4 Daily):
     *  1. dựng danh sách quái theo cấp người chơi (SetMonsterByStarTypeAndExpLvReqDictionary);
     *  2. decor: chia orbquan thành cọc, mỗi cọc id = Range(22, 30)               -> {ITEM, id, q};
     *  3. stonequan[0] > 0: đá T1, id = Range(1, 9); stonequan[1] > 0: đá T2, id = Range(9, 17)  -> {STONE, id, q};
     *  4. lastRandomMonsterId = -1; token thường: mỗi cọc basetype = normtype[Range(0, len)]      -> {MONSTER, id, q};
     *  5. token hiếm: mỗi cọc basetype = raretype[GetRandomIndex(rarechance)] (lastRandom KHÔNG đặt lại);
     *  6. raretype cuối = 10 (Mystic) -> thêm Flasire (86) x1;   7. RemoveDuplicateItem.
     */
    function chestRewardList(ci, rng) {
        var c = D.chests[ci], out = [], st = { last: -1 }, lists = starTypeLists(P.xpLevel());
        piles(rng, c.orb, function (q) { return { type: T.ITEM, id: R.randInt(rng, 22, 30), qty: q }; }, out);
        if (c.stone[0] > 0) piles(rng, c.stone[0], function (q) { return { type: T.STONE, id: R.randInt(rng, 1, 9), qty: q }; }, out);
        if (c.stone[1] > 0) piles(rng, c.stone[1], function (q) { return { type: T.STONE, id: R.randInt(rng, 9, 17), qty: q }; }, out);
        st.last = -1;
        piles(rng, c.ntok, function (q) {
            var bt = c.ntype[R.randInt(rng, 0, c.ntype.length)];
            return { type: T.MONSTER, id: randomMonsterByStarType(rng, lists, bt, st), qty: q };
        }, out);
        piles(rng, c.rtok, function (q) {
            var bt = c.rtype[R.weightedIndex(rng, c.rchance)];
            return { type: T.MONSTER, id: randomMonsterByStarType(rng, lists, bt, st), qty: q };
        }, out);
        if (c.rtype[c.rtype.length - 1] === 10) out.push({ type: T.MONSTER, id: FLASIRE, qty: 1 });
        return removeDuplicates(out);
    }
    api.division = division;
    api.splitQuantity = splitQuantity;
    api.starTypeLists = starTypeLists;
    api.starTypeAll = starTypeAll;
    api.randomMonsterByStarType = randomMonsterByStarType;
    api.removeDuplicates = removeDuplicates;
    api.chestRewardList = chestRewardList;

    /** Thẻ tim của rương chìa / quà ngày: HEART_QTY[GetRandomIndex(HEART_W)] (rút SAU GetChestRewardList). */
    function heartCard(rng) { return { type: T.HEART, id: HEART_ID, qty: HEART_QTY[R.weightedIndex(rng, HEART_W)] }; }

    /** BuyMonsterPopupManager.OnClickBuy 0x2C68C0: đủ gem (HaveEnoughGem) -> SubtractGem(price) rồi GetChestRewardList; thiếu -> null. */
    api.buyChest = function (ci, rng) {
        var price = D.chests[ci].price;
        if (P.gem() < price) return null;
        P.subGem(price);
        return chestRewardList(ci, rng);
    };
    /** Đủ keyreqperchest (3) chìa mới mở được rương chìa (AdsShopItemManager.OnClickWatchAd 0x2A7B54, GemIslandBehavior 0x358F64). */
    api.freeChestReady = function () { return P.item(P.KEY_ITEM) >= C.keyreqperchest; };
    /**
     * AdsShopItemManager.OpenFreeChest 0x2A78A4: GetChestRewardList(MatchChestData[3] Free) + thẻ tim, rồi trừ 3 chìa.
     * Popup thưởng có nút token thưởng xem video (bonusCardOption = true -> bonusToken).
     */
    api.openFreeChest = function (rng) {
        if (!api.freeChestReady()) return null;
        var list = chestRewardList(3, rng);
        list.push(heartCard(rng));
        P.addItem(P.KEY_ITEM, -C.keyreqperchest);
        return list;
    };
    /**
     * TutorialGiveFourthMember.ShowDailyReward 0x27B648 (cũng chạy ở OnApplicationFocus 0x27B630): cần maxMatLv != 0;
     * dailyCode / 10 != DayOfYear -> ngày = dailyCode % 10 + 1 (% 10 >= maxDailyDays thì về 1), dailyCode = ngày + DayOfYear * 10;
     * quà = GetChestRewardList(MatchChestData[4] Daily) + thẻ tim; ngày 5 thêm Blastdragin (52) x (GetRandomIndex([85, 15]) + 1).
     * Bỏ ngày không mất chuỗi (chỉ so DayOfYear). Trả null nếu hôm nay đã nhận. Popup có nút token thưởng xem video.
     */
    api.dailyReward = function (rng) {
        var code, today, day, list;
        if (P.maxLevelIndex() === 0) return null;
        code = P.dailyCode();
        today = P.dayOfYear();
        if (R.trunc(code / 10) === today) return null;
        day = code % 10 + 1;
        if (P.MAX_DAILY_DAYS <= code % 10) day = 1;
        P.setDailyCode(day + today * 10);
        list = chestRewardList(4, rng);
        list.push(heartCard(rng));
        if (day === P.MAX_DAILY_DAYS) {
            list.push({ type: T.MONSTER, id: DAILY_MONSTER, qty: R.weightedIndex(rng, DAILY_MONSTER_W) + 1 });
        }
        return { day: day, rewards: list };
    };
    /**
     * UniversalRewardPopup.OnFinishWatchingRewardAds 0x28E0DC (token thưởng xem video): basetype = GetRandomIndex([10, 7, 2]) + 1,
     * id = monsterByStarType[basetype][Range(0, count)] (mọi quái bật, không lọc cấp) -> {MONSTER, id, 1}.
     */
    api.bonusToken = function (rng) {
        var list = starTypeAll()[R.weightedIndex(rng, BONUS_TOKEN_W) + 1];
        return { type: T.MONSTER, id: list[R.randInt(rng, 0, list.length)], qty: 1 };
    };

    // =============================== thưởng màn + áp thưởng ===============================

    /**
     * DatabaseCenter.GetLevelRewardList 0x31E8B8: DayOfYear khác kQuotaDay -> kQuotaDay = hôm nay, keyleft = maxkeyperday (8);
     * rồi keyRoll (Range(0, 100) LUÔN rút; còn quota và r < 70 -> rơi chìa, keyleft - 1) và BMRules.levelReward
     * (token, orb, chìa, quái park, vàng, exp — thứ tự thẻ của gốc).
     */
    api.levelRewardList = function (li, rng) {
        var day = P.dayOfYear(), roll;
        if (day !== P.keyQuotaDay()) { P.setKeyQuotaDay(day); P.setKeysLeftToday(C.maxkeyperday); }
        roll = R.keyRoll(rng, P.keysLeftToday());
        if (roll.drop) P.setKeysLeftToday(roll.left);
        var list = R.levelReward(li, roll.drop);
        // việc 19: gem 3 sao lần đầu (winLevel vừa ghi nhận cho đúng màn này) — thẻ GEM cuối danh sách, lấy một lần
        if (api.star3Pending === li) {
            list.push({ type: R.ITEM.GEM, id: 0, qty: R.ADSHOP.star3Gem });
            api.star3Pending = -1;
        }
        return list;
    };
    /** Màn vừa thắng lần đầu đạt 3 sao chờ thẻ gem (-1 = không có); winLevel ghi, levelRewardList đọc rồi xoá. */
    api.star3Pending = -1;
    /**
     * UniversalRewardPopup.UpdateDatabase(reward) 0x28D6F4 (bảng nhảy 0x11845A0), áp MỘT thẻ:
     * MONSTER AddCandies; ITEM / STONE mItem[id] += qty (kẹp 0); KEY mItem17; GOLD AddGold; GEM AddSmallNumOfGem;
     * EXP AddExp; HEART AddHeart; QUEST (quái park) -> park ĐẦU TIÊN (index tăng dần) có monsterid == id.
     * Trả true nếu là thẻ EXP và exp >= mốc (cờ xpLevelupFlag).
     */
    api.applyReward = function (r) {
        var i;
        switch (r.type) {
            case T.MONSTER: P.addTokens(r.id, r.qty); break;
            case T.ITEM: case T.STONE: P.addItem(r.id, r.qty); break;
            case T.KEY: P.addItem(P.KEY_ITEM, r.qty); break;
            case T.GOLD: P.addGold(r.qty); break;
            case T.GEM: P.addGem(r.qty); break;
            case T.EXP: P.addExp(r.qty); return P.targetExp() <= P.exp();
            case T.HEART: P.addHeart(r.qty); break;
            case T.QUEST:
                for (i = 0; i < D.parks.length; i++) if (D.parks[i].mon === r.id) { P.addParkMonsters(i, r.qty); break; }
                break;
        }
        return false;
    };
    /**
     * UniversalRewardPopup.Init 0x28CF44 -> UpdateDatabase() 0x28D1DC: áp cả danh sách theo thứ tự lúc MỞ popup.
     * xpLevelUp = có thẻ EXP và exp >= mốc: OnContinueBtnClicked 0x28E4A0 mở XpLevelupPopup (BMProfile.xpLevelUp, MỘT cấp).
     */
    api.applyRewards = function (list) {
        var i, up = false;
        for (i = 0; i < list.length; i++) if (api.applyReward(list[i])) up = true;
        return { xpLevelUp: up };
    };

    // =============================== bản đồ màn ===============================

    /** LevelMapPopupManager.OnBattleBtnClicked 0x36F2E0: màn > maxMatLv -> 'locked'; tim < heartcost -> 'heart'; còn lại trừ 5 tim, 'ok'. */
    api.startLevel = function (li) {
        if (li > P.maxLevelIndex()) return 'locked';
        if (P.heart() < C.heartcost) return 'heart';
        P.addHeart(-C.heartcost);
        return 'ok';
    };
    /**
     * TournamentGameoverPopupManager.Init 0x277F30, nhánh thắng: sao (BMRules.stars) -> SetMatchLevelStar (chỉ tăng, kéo
     * totalMaStar), SetMaxUnlockedMatchLevelIndex(li + 1), SetStartRefreshLevel(li); li < màn cuối mà màn sau khác chapter ->
     * SetMaxUnlockedArea(chapter + 1). Thưởng: levelRewardList (OnRewardBtnClicked 0x279300) rồi applyRewards. Trả sao.
     */
    api.winLevel = function (li, turns) {
        var L = D.levels, s = R.stars(turns, L[li]), old = P.levelStar(li);
        P.setLevelStar(li, s);
        // Việc 19 (anh 09/11, bỏ IAP gem): +ADSHOP.star3Gem gem LẦN ĐẦU màn này đạt 3 sao — thẻ GEM nối vào danh sách thưởng của
        // trận này (levelRewardList, popup thưởng cộng lúc mở). Chỉ xét sao cũ < 3 và sao mới = 3 NGAY TRẬN NÀY; màn đã 3 sao từ
        // trước (hồ sơ cũ) không cộng hồi tố: hồ sơ cũ có thể đã 3 sao hàng chục màn, cộng một cục hàng trăm gem không gắn với
        // trận nào vừa chơi, lệch kinh tế (rương Bronze 500 gem) — nguồn gem này là thưởng cho nỗ lực đạt 3 sao, không phải quà
        // cập nhật. 79 màn -> tối đa 790 gem cả hành trình.
        api.star3Pending = (old < 3 && s === 3) ? li : -1;
        P.setMaxLevelIndex(li + 1);
        P.startRefresh(li);
        if (li < L.length - 1 && L[li + 1].ch !== L[li].ch) P.setMaxArea(L[li].ch + 1);
        return s;
    };
    /** SetFocusIsland 0x36D64C: nút Quick Loot hiện khi màn KHÔNG đang làm mới và đã 3 sao. */
    api.canQuickLoot = function (li) { return !P.isRefreshing(li) && P.levelStar(li) === 3; };
    /**
     * OnQuickLootBtnClicked 0x36EE4C: tim < heartcost -> null (mở AddHeartPopup); còn lại AddHeart(-5), SetStartRefreshLevel(li),
     * trả GetLevelRewardList(li) (người gọi đưa vào applyRewards như popup thưởng).
     */
    api.quickLoot = function (li, rng) {
        if (P.heart() < C.heartcost) return null;
        P.addHeart(-C.heartcost);
        P.startRefresh(li);
        // việc 19: thẻ gem 3 sao chỉ đi theo popup thưởng của TRẬN vừa thắng, không theo Quick Loot (màn đã 3 sao sẵn)
        api.star3Pending = -1;
        return api.levelRewardList(li, rng);
    };
    /** OnRefreshBtnClicked 0x36F5F8 + <>m__0 0x36FBFC: đủ 10 gem -> SubtractGem(10), StopRefreshLevel(li); thiếu -> false. */
    api.skipRefresh = function (li) {
        if (P.gem() < SKIP_REFRESH_GEM) return false;
        P.subGem(SKIP_REFRESH_GEM);
        P.stopRefresh(li);
        return true;
    };
    /**
     * DatabaseCenter.GetStarInfoByChapter 0x3213AC (ch tính từ 0): ch < GetMaxAvailalbeArea -> cộng 3 sao tối đa và sao đã
     * đạt của mọi màn có chapter == ch + 1; ngược lại {earned 0, total 60} (city "COMING SOON").
     */
    api.starInfoByChapter = function (ch) {
        var L = D.levels, earned = 0, total = 0, i;
        if (ch >= P.maxAvailableArea()) return { earned: 0, total: 60 };
        for (i = L.length - 1; i >= 0; i--) {
            if (L[i].ch === ch + 1) { total += 3; earned += P.levelStar(i); }
        }
        return { earned: earned, total: total };
    };

    // =============================== quái: summon / level-up / enhance ===============================

    /** DatabaseCenter.GetRequiredCandyQuantityToUnlock 0x31CAA4: unlocktokenreqtomaxstar[maxstar của basetype]. */
    api.unlockTokens = function (id) { return C.unlocktokenreqtomaxstar[R.maxStar(id)]; };
    /**
     * GameTools.GetMissingTokenConvertToGem 0x34D7EC: ceilf(float(thiếu) * 103.548 * recomul(basetype) * 0.01), từng phép
     * float32 (disassembly: vmul theo đúng thứ tự trên).
     */
    api.missingTokenGem = function (id, n) {
        var reco = D.basetypes[D.match[id].bt].reco;
        return Math.ceil(F(F(F(F(n) * F(103.548)) * F(reco)) * F(0.01)));
    };
    /**
     * MonsterInfoPopupManager.OnUnlockBtnClicked 0x2DF39C: cần unlockTokens; đủ -> summon; thiếu mà có > 0 token -> đổi phần
     * thiếu ra gem (hộp "Not enough TOKENS! Replace with gems", <>m__0 0x2E0340 soát gem >= giá); 0 token -> không summon
     * ("Collect TOKENS in battles or chests to summon!"). reason: '' | 'caught' | 'token' | 'gem'.
     */
    api.summonCheck = function (id) {
        var need = api.unlockTokens(id), have = P.tokens(id), gem = 0, reason = '';
        if (P.isCaught(id)) reason = 'caught';
        else if (have < need) {
            if (have <= 0) reason = 'token';
            else { gem = api.missingTokenGem(id, need - have); if (P.gem() < gem) reason = 'gem'; }
        }
        return { need: need, have: have, gem: gem, ok: reason === '', reason: reason };
    };
    /**
     * UnlockMonsterPopupManager.Init 0x290858: AddToPokedex(id, Caught); token < cần -> AddCandies(-có) + SubtractGem(đổi gem
     * phần thiếu), đủ -> AddCandies(-cần); đội < 5 người -> UpdateMyTeamMember(số người hiện có, id).
     * Coroutine UnlockSequence MoveNext 0x2918DC: AddExp(expreward = 10). Trả null nếu summonCheck không cho.
     */
    api.summon = function (id) {
        var c = api.summonCheck(id), n;
        if (!c.ok) return null;
        P.setDex(id, P.CAUGHT);
        if (c.have < c.need) {
            P.addTokens(id, -c.have);
            P.subGem(api.missingTokenGem(id, c.need - c.have));
        } else {
            P.addTokens(id, -c.need);
        }
        // gốc: đội chưa đủ -> quái vừa triệu hồi vào ô số (số con đang có) — đội liền nên đó là ô trống đầu. fb0911 việc 16 (X gỡ
        // quái -> đội có lỗ): vào ô TRỐNG ĐẦU TIÊN (không ghi đè quái đang ở ô đó)
        n = P.team().indexOf(0);
        if (P.teamCount() < P.MAX_TEAM && n >= 0) P.updateTeam(n, id);
        P.addExp(C.expreward);
        return { xpLevelUp: P.targetExp() <= P.exp() };
    };
    /** MonsterInfoPopupManager.SetupData 0x2DDE00: cấp tối đa = maxlevelperstar * sao hiện tại. */
    api.maxLevel = function (id) { return R.maxLevel(P.star(id)); };
    /**
     * MonsterInfoPopupManager.OnLevelupBtnClicked 0x2DF968 (+ SetupData / SetTokenText): cần Caught và lv < cấp tối đa;
     * vàng = 250 + 90 * (lv - 1), token = 3 * sao (BMRules.lvUpPrice). Đủ cả hai -> lên; thiếu token -> gem = đổi token
     * thiếu (+ CeilToInt(vàng thiếu * 0.06f) nếu thiếu cả vàng); chỉ thiếu vàng -> gem = CeilToInt(vàng thiếu * 0.06f)
     * (SignalManager.OpenDialogReplaceGoldWithGem 0x4872EC). Cần gem >= tổng. reason: '' | 'locked' | 'max' | 'gem'.
     */
    api.levelUpCheck = function (id) {
        var lv = P.level(id), star = P.star(id), price = R.lvUpPrice(lv, star), have = P.tokens(id), gold = P.gold(), gem = 0;
        var reason = '';
        if (!P.isCaught(id)) reason = 'locked';
        else if (lv >= R.maxLevel(star)) reason = 'max';
        else {
            if (have < price.token) gem = api.missingTokenGem(id, price.token - have);
            if (gold < price.gold) gem += P.goldGemCost(price.gold - gold);
            if (P.gem() < gem) reason = 'gem';
        }
        return { gold: price.gold, token: price.token, gem: gem, ok: reason === '', reason: reason };
    };
    /**
     * OpenLevelUpPopupCmd.Execute 0x2E9D9C (= LevelupPopupManager.Init 0x37002C), nhánh level-up: SetPokemonLevel(lv + 1);
     * AddGold(-giá) (vàng thiếu tự trừ gem trong AddGold); token đủ -> AddCandies(-cần), thiếu -> AddCandies(-có) +
     * SubtractGem(đổi gem phần thiếu). Trả false nếu levelUpCheck không cho.
     */
    api.levelUp = function (id) {
        var c = api.levelUpCheck(id), have;
        if (!c.ok) return false;
        P.setLevel(id, P.level(id) + 1);
        have = P.tokens(id);
        P.addGold(-c.gold);
        if (c.token <= have) {
            P.addTokens(id, -c.token);
        } else {
            P.addTokens(id, -have);
            P.subGem(api.missingTokenGem(id, c.token - have));
        }
        return true;
    };
    /**
     * DatabaseCenter.GetMonsterStoneInfo 0x31CDB0: đá T1 hệ e (= eletype, ItemTextEnum 1..8) cần enhacestonereq[sao - 1];
     * sao > 2 thêm đá T2 (8 + e) cần enhacestonereq[sao - 3]. -> [{type, need, have}].
     * SỬA lỗi gốc: (1) gốc ghi số đá ĐANG CÓ của dòng T2 bằng số đá T1 (GetMatchItemQuantity(e)), nên EvolvePopup hiện sai
     * và HaveEnoughStones cho lên sao khi đủ T1 dù 0 đá T2; ở đây đếm đúng mItem[8 + e]. (2) 6 sao đọc enhacestonereq[5]
     * vượt mảng (5 phần tử; không với tới vì 6 sao là max); ở đây kẹp về phần tử cuối.
     */
    api.stoneInfo = function (id) {
        var e = D.match[id].ele, star = P.star(id), req = C.enhacestonereq, last = req.length - 1;
        var t2 = C.itemappearorder.length + e;
        var out = [{ type: e, need: req[Math.min(star - 1, last)], have: P.item(e) }];
        if (star > 2) out.push({ type: t2, need: req[Math.min(star - 3, last)], have: P.item(t2) });
        return out;
    };
    /**
     * Lên sao: nút ENHANCE hiện khi sao != maxstar (SetupData), OnEnhanceBtnClicked 0x2DF238 cần Caught, EvolvePopupManager.
     * OnEnhanceBtnClicked 0x32B22C cần HaveEnoughStones 0x32AFA8 (mọi dòng có >= cần). Không đòi level tối đa.
     * reason: '' | 'locked' | 'max' | 'stone'.
     */
    api.enhanceCheck = function (id) {
        var stones = api.stoneInfo(id), reason = '', i;
        if (!P.isCaught(id)) reason = 'locked';
        else if (P.star(id) >= R.maxStar(id)) reason = 'max';
        else for (i = 0; i < stones.length; i++) if (stones[i].have < stones[i].need) { reason = 'stone'; break; }
        return { stones: stones, ok: reason === '', reason: reason };
    };
    /** OpenLevelUpPopupCmd.Execute 0x2E9D9C, nhánh isEnhancement: AddMatchItemQuantity(đá, -cần) từng dòng, SetPokemonStar(sao + 1). */
    api.enhance = function (id) {
        var c = api.enhanceCheck(id), i;
        if (!c.ok) return false;
        for (i = 0; i < c.stones.length; i++) P.addItem(c.stones[i].type, -c.stones[i].need);
        P.setStar(id, P.star(id) + 1);
        return true;
    };

    // =============================== park ===============================

    /** DatabaseCenter.GetMaxUnlockedParkIndex_baseOnStar 0x321584: park cuối liền mạch từ 0 có starrequire <= tổng sao. */
    api.parkUnlockedMax = function () {
        var s = P.totalStars(), n = D.parks.length, i;
        for (i = 1; i < n; i++) if (D.parks[i].star > s) return i - 1;
        return n - 1;
    };
    /**
     * Số liệu trại i ở sao `star` (popup nâng cấp đợt 2 so trước -> sau; cùng luật với các hàm dưới): coin = vàng một lần
     * thu (parkCoin), stone = số đá mỗi lần thu đá sau 5 lần thu vàng (parkCollectStone), mon = quái cần để mở trại
     * (parkOpen), delay = phút chờ thu (parkDelay).
     */
    api.parkStats = function (i, star) {
        var k = D.parks[i];
        return { coin: k.coin * star + P.parkBonusCoin(i), stone: star, mon: P.parkMonsterReq(star),
                 delay: k.inc * (star - 1) + k.delay };
    };
    /** Phút chờ thu vàng: basecollectdelay + delayinc * (sao - 1) (GetParkState). */
    api.parkDelay = function (i) { return api.parkStats(i, P.parkStar(i)).delay; };
    /**
     * DatabaseCenter.GetParkState 0x3219A8: đang chờ thu -> TotalMinutes(bây giờ - parkColT) >= phút chờ ? COLLECT_COIN :
     * WAIT_COIN; không chờ: số lần thu >= 5 -> COLLECT_STONE; quái park >= 2 * sao + 4 -> READY_TO_OPEN, còn lại
     * NOT_ENOUGH_MONSTER.
     */
    api.parkState = function (i) {
        if (P.parkCollecting(i)) {
            return api.parkDelay(i) <= P.minutesSince(P.parkCollectTime(i)) ? PS.COLLECT_COIN : PS.WAIT_COIN;
        }
        if (P.parkColCount(i) >= PARK_COLLECTS_PER_STONE) return PS.COLLECT_STONE;
        return P.parkMonsterReq(P.parkStar(i)) <= P.parkMonsters(i) ? PS.READY_TO_OPEN : PS.NOT_ENOUGH_MONSTER;
    };
    /** Vàng một lần thu: coinreward * sao + bonusCoin. */
    api.parkCoin = function (i) { return D.parks[i].coin * P.parkStar(i) + P.parkBonusCoin(i); };
    /**
     * ParkIslandBehavior.OnReadyBtnClicked 0x2F0B18 (= ParkInfoPopupManager.OnCollectBtnClicked 0x2EE600 nút openPark):
     * parkColT = bây giờ, bật trạng thái chờ thu, trừ 2 * sao + 4 quái park. Chỉ ở READY_TO_OPEN; force = gọi thẳng hàm gốc
     * như tutorial Tut3 (<InitTut3_FirstQuest_openPark>m__1 0x280380): hàm không xét trạng thái, thiếu quái vẫn mở
     * (AddParkMonsterQuantity kẹp về 0).
     */
    api.parkOpen = function (i, force) {
        if (!force && api.parkState(i) !== PS.READY_TO_OPEN) return false;
        P.setParkCollectTime(i);
        P.setParkCollecting(i, true);
        P.addParkMonsters(i, -P.parkMonsterReq(P.parkStar(i)));
        return true;
    };
    /**
     * ParkIslandBehavior.OnCollectBtnClicked 0x2F0DF8 (= popup nút collectCoin): AddExp(expreward 10), AddGold(parkCoin),
     * IncreaseParkColCount, tắt trạng thái chờ, ResetParkBonusCoin. Chỉ ở COLLECT_COIN. xpLevelUp: hiệu ứng EXP bay xong
     * thì CollectEffect (MoveNext 0x2D23EC) mở XpLevelupPopup khi exp >= mốc.
     */
    api.parkCollectCoin = function (i) {
        var gold, exp = C.expreward;
        if (api.parkState(i) !== PS.COLLECT_COIN) return null;
        gold = api.parkCoin(i);
        P.addExp(exp);
        P.addGold(gold);
        P.incParkColCount(i);
        P.setParkCollecting(i, false);
        P.resetParkBonusCoin(i);
        return { gold: gold, exp: exp, xpLevelUp: P.targetExp() <= P.exp() };
    };
    /** DatabaseCenter.GetEnhanceStoneType 0x321CBC: k <= 8 -> itemappearorder[k - 1]; k > 8 -> itemappearorder[k - 9] + 8. */
    api.enhanceStoneType = function (k) {
        var a = C.itemappearorder, off = a.length < k ? a.length : 0;
        return a[k - off - 1] + off;
    };
    /** ParkIslandBehavior.OnCollectStoneBtnClicked 0x2F1414: ResetParkColCount, +sao viên đá GetEnhanceStoneType(stonetypereward). */
    api.parkCollectStone = function (i) {
        var type, qty;
        if (api.parkState(i) !== PS.COLLECT_STONE) return null;
        P.resetParkColCount(i);
        type = api.enhanceStoneType(D.parks[i].stone);
        qty = P.parkStar(i);
        P.addItem(type, qty);
        return { type: type, qty: qty };
    };
    /** Đồ trang trí cần để nâng sao: decor k id = itemappearorder[decoreq[k] - 1] + 21, cần baseparkdecoreq[k] << (sao - 1). */
    api.parkDeco = function (i) {
        var star = P.parkStar(i), d = D.parks[i].decor, out = [], k, id;
        for (k = 0; k < d.length; k++) {
            id = C.itemappearorder[d[k] - 1] + 21;
            out.push({ id: id, need: C.baseparkdecoreq[k] << (star - 1), have: P.item(id) });
        }
        return out;
    };
    /** DatabaseCenter.IsParkReadyToUpgrade 0x3216D0: đủ mọi món decor (không xét cấp người chơi). */
    api.parkDecoReady = function (i) {
        var d = api.parkDeco(i), k;
        for (k = 0; k < d.length; k++) if (d[k].have < d[k].need) return false;
        return true;
    };
    /**
     * ParkUpgradePopup.Init 0x2F28E4: cần cấp người chơi >= sao + lvupgradereq - 1 (thiếu thì ẩn nút, hiện "Current level {0}")
     * và đủ decor (haveEnoughDecoReq); nút nâng chỉ có khi sao < 5. reason: '' | 'max' | 'level' | 'deco'.
     */
    api.parkUpgradeCheck = function (i) {
        var star = P.parkStar(i), lv = star + D.parks[i].lvreq - 1, reason = '';
        if (star >= PARK_MAX_STAR) reason = 'max';
        else if (P.xpLevel() < lv) reason = 'level';
        else if (!api.parkDecoReady(i)) reason = 'deco';
        return { level: lv, deco: api.parkDeco(i), ok: reason === '', reason: reason };
    };
    /** ParkUpgradePopup.OnUpgradeBtnClicked 0x2F37EC: trừ từng món decor, SetParkStar(sao + 1). */
    api.parkUpgrade = function (i) {
        var c = api.parkUpgradeCheck(i), k;
        if (!c.ok) return false;
        for (k = 0; k < c.deco.length; k++) P.addItem(c.deco[k].id, -c.deco[k].need);
        P.setParkStar(i, P.parkStar(i) + 1);
        return true;
    };

    // =============================== special offer / đảo gem / rương quà trong trận ===============================

    /** Mã khung giờ SpecialOfferScrollElement.IsBundleAvailable 0x41D9D0: DayOfYear * 10 + (giờ < 8 ? 1 : giờ < 16 ? 2 : 3). */
    api.offerTimeCode = function () {
        var h = new Date(P.now()).getHours();
        return P.dayOfYear() * 10 + (h < 8 ? 1 : (h < 16 ? 2 : 3));
    };
    /**
     * IsBundleAvailable 0x41D9D0: sang khung mới -> SOFFER_TIMECODE = mã, LAST_BUNDLEID = Range(0, số bundle), xoá cờ
     * BoughtSpecialOffer (8), LASTTIME_OFFER_BUNDLE = đầu khung (bây giờ - giờ - phút - giây, giữ phần mili giây như gốc;
     * + 8 giờ nếu 8 <= giờ < 16, + 16 giờ nếu giờ > 15). Trả !cờ 8 (đã mua thì ẩn tới khung sau).
     */
    api.specialOffer = function (rng) {
        var code = api.offerTimeCode(), now, d, h, t;
        if (code !== P.offerCode()) {
            P.setOfferCode(code);
            P.setOfferBundle(R.randInt(rng, 0, D.bundles.length));
            P.setFlag(P.FLAG_BOUGHT_OFFER, false);
            now = P.now(); d = new Date(now); h = d.getHours();
            t = now - h * HOUR - d.getMinutes() * MIN - d.getSeconds() * 1000;
            if ((h & ~7) === 8) t += 8 * HOUR;
            if (15 < h) t += 16 * HOUR;
            P.setOfferTime(t);
        }
        return !P.flag(P.FLAG_BOUGHT_OFFER);
    };
    /** BundleShopItemManager.SetGemAndPriceData 0x2C4DCC: hết hạn = LASTTIME_OFFER_BUNDLE (mặc định bây giờ) + bundlehourduration giờ. */
    api.offerEndTime = function () { return P.offerTime() + D.constants.bundlehourduration * HOUR; };
    /** FreeGemIslandBehavior.Update 0x33A694: đảo hiện khi đã > 15 phút từ LASTTIME_OFFER_GEMADS (cộng điều kiện video đã tải). */
    api.gemIslandDue = function () {
        // việc 19: đảo gem dùng chung bộ đếm FREE GEMS của Shop (BMAdShop 'gem': 8 lượt / ngày, hồi 3 phút) thay 15 phút gốc
        if (typeof BMAdShop !== 'undefined' && BMAdShop) return BMAdShop.state('gem') === 'ready';
        return GEM_ISLAND_MIN < P.minutesSince(P.gemAdTime());
    };
    /**
     * IncentivizedResultComplete 0x33ABD4: xem xong video -> cộng gem, LASTTIME_OFFER_GEMADS = bây giờ. Việc 19: +1 lượt 'gem'
     * của BMAdShop, số gem = gemAmount(lượt) (+20, lượt 4 / 8 +50); hết lượt thì không cộng (trả 0).
     */
    api.claimGemIsland = function () {
        var n = GEM_ISLAND_GEM, nth;
        if (typeof BMAdShop !== 'undefined' && BMAdShop) {
            nth = BMAdShop.use('gem');
            n = nth > 0 ? BMAdShop.gemAmount(nth) : 0;
        }
        if (n > 0) P.addGem(n);
        P.setGemAdTime();
        return n;
    };
    /** MeetShowGiftCondition 0x37F688 (trừ điều kiện video đã tải): màn index > 0 và đã > 4 phút từ LIngameG. */
    api.ingameGiftDue = function (li) { return li > 0 && GIFT_MIN < P.minutesSince(P.giftTime()); };

    return api;
})();
