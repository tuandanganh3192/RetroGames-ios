// FILE: src/jsGames/MonsterHunter/MHReward.js
/**
 * MHReward — thưởng cuối lượt "PICK AND KEEP" (GAMEPLAY-RULES 2.10, ECONOMY 342-395).
 *
 * 9 quả bóng đều là KẸO của các loài đã bắt trong lượt. Thứ tự mở ĐỊNH SẴN: sắp tốt -> xấu,
 * vài món tốt được "nhảy lên trước" theo bảng xác suất, rồi đảo ngược — nên lượt pick thứ k
 * luôn nhận phần tử k, bất kể người chơi chạm quả nào.
 */
var MHReward = (function () {
    var BALLS = 9;
    // chanceJumpFrontByTier (PlaySceneInit ctor): hàng = vị trí 0..8, cột = sao 1..5
    var T1 = [[60, 45, 30, 18, 10], [50, 35, 27, 15, 9], [45, 30, 25, 15, 7], [40, 35, 30, 14, 6], [30, 60, 20, 8, 5],
              [10, 30, 15, 3, 0], [10, 8, 0, 0, 0], [40, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
    var T2 = [[50, 49, 30, 25, 12], [40, 38, 37, 18, 9], [39, 33, 28, 18, 7], [35, 37, 35, 16, 6], [25, 66, 35, 12, 5],
              [10, 44, 18, 8, 0], [10, 18, 12, 0, 0], [20, 5, 3, 0, 0], [0, 0, 0, 0, 0]];
    var T3 = [[30, 49, 40, 25, 14], [30, 40, 40, 18, 11], [30, 35, 28, 18, 7], [20, 50, 35, 16, 6], [10, 70, 35, 12, 5],
              [10, 44, 18, 8, 0], [5, 20, 12, 0, 0], [0, 5, 3, 0, 0], [0, 0, 0, 0, 0]];
    var T4 = [[20, 65, 70, 50, 18], [20, 45, 60, 35, 15], [20, 40, 45, 20, 11], [5, 45, 40, 20, 10], [5, 80, 40, 12, 9],
              [5, 40, 35, 10, 0], [3, 28, 20, 5, 0], [0, 10, 0, 0, 0], [0, 0, 0, 0, 0]];

    /** scoreToKeepingDChance: xác suất GẠCH loài hạng D khỏi danh sách sau khi rút trúng. */
    function keepDChance(score, rng) {
        if (score <= 120) return 0.62 * MHRules.randFloat(rng, 0.9, 1.05);
        if (score <= 190) return 0.38;
        if (score <= 290) return 0.20;
        if (score <= 370) return 0.05;
        return 0;
    }

    function build(caught, score, rng) {
        var ids = [], id, k;
        for (id in caught) if (caught[id] > 0) ids.push(+id);
        if (!ids.length) return [];
        ids.sort(function (a, b) { return a - b; });
        var keepD = keepDChance(score, rng), avail = ids.slice(), list = [];
        // GetRewardMonsterIdList: loài không phải D bị gạch sau khi rút; hết loài thì làm lại danh sách
        for (k = 0; k < BALLS; k++) {
            if (!avail.length) avail = ids.slice();
            var i = MHRules.randInt(rng, 0, avail.length), pick = avail[i], tier = MHData.monsters[pick].tier;
            if (tier !== 0 || rng() < keepD) avail.splice(i, 1);
            list.push({ id: pick, tier: tier, qty: MHRules.randInt(rng, 1, MHRules.maxRewardQty(caught[pick]) + 1) });
        }
        // GetRewardList_SortedOrderFromBestToWorst: tier trước, rồi số kẹo
        list.sort(function (a, b) { return a.tier !== b.tier ? b.tier - a.tier : b.qty - a.qty; });
        // GetPickedOrder: món ở vị trí i có xác suất đổi chỗ với một món phía sau, rồi đảo ngược
        var T = score <= 180 ? T1 : (score <= 280 ? T2 : (score <= 340 ? T3 : T4));
        for (k = 0; k < BALLS - 1; k++) {
            var star = MHRules.TIER_STAR[list[k].tier];
            if (MHRules.randInt(rng, 0, 100) < T[k][star - 1]) {
                var j = MHRules.randInt(rng, k + 1, BALLS), tmp = list[k];
                list[k] = list[j]; list[j] = tmp;
            }
        }
        list.reverse();
        return list;
    }

    return { BALLS: BALLS, build: build, keepDChance: keepDChance };
})();
