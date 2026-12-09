// FILE: src/jsGames/HopBox/HBMeta.js
/**
 * Meta của Chick Carton (logic thuần, KHÔNG đụng cc -> chạy được trong node: tools/hopbox_ui/flow-test.js).
 * Mốc mở theo roadmap gốc iOS (tools/hopbox/roadmap.json = KE-HOACH 3b). Quy ước mốc (khớp ảnh gốc): mốc N = có khi màn ĐANG
 * TỚI (P.level) >= N, tức hiện ngay sau khi thắng màn N - 1 (streak 11 -> hiện sau màn 10; magnet 8 -> popup khi vào màn 8).
 *
 * Đợt 1: achievement, Daily Streak (chu kỳ 14 ngày), Login 7 (bảng less), Daily Gift (5 quà / ngày), rương mỗi 10 màn (bảng
 *   less activity_tblevel_cheest_less), thanh rương x/10, +10 xu mỗi màn thắng từ màn 4.
 * Đợt 2 (màn 11-21 + màn thử): sự kiện thu thập "Corn Craze" (13), bảng xếp hạng offline "Duckling Derby" (14), nút QC nhân
 *   rương (15), Extra Bonus kết màn (17), Lucky Spin (18), heo đất QC (25), cứu streak, achievement đủ bộ (6 loại + bước lặp),
 *   màn thử "Try It Early" (cửa sổ sau màn 20), màn Hard / Super Hard (bước 'hard' khi vào màn).
 * Số liệu: NGHIEN-CUU §13 "Meta iOS chi tiết" + Phụ lục C §4–5 + notes/data/_ag1_ketqua.txt, _ag2_ketqua.txt + bảng CFG gốc
 * (extracted/.../TextAsset: activity_tbcollect_reward_3_less / _4_less / _endless, activity_tbspin_wheel_less,
 * activity_tbrankreward, activity_tbrank_league, activity_tbrobotinitial / step250 / step, activity_tbpiggy_rv_bank,
 * game_tbgame_end_rv_reward, activity_tbachi_target). Nhóm A/B của anh = bảng less, spin_upgrade_test 1, rank_league_ab 2 (iOS).
 * Ngày theo giờ máy như gốc; mọi hàm nhận `now` (ms) để harness tua ngày. Hàm có ngẫu nhiên nhận `rnd` (0..1) hoặc tự gieo
 * tất định (HBTune.rng theo hạt) để flow-test lặp lại được.
 */
var HBMeta = (function () {
    var DAY = 86400000, HOUR = 3600000;
    var F = {
        levelComplete: 4,      // win_page_after 4: màn 1-3 thắng xong trượt thẳng sang màn sau
        coins: 4,              // +10 xu mỗi màn thắng từ màn 4 (pack_tbcommon.level_coins)
        login7: 8,             // DailyRewardDataManager.REQUIRED_LEVEL
        gift: 10,              // daily (ActivityDataItem.UnlockLevel)
        streak: 11,            // daily_streak_level
        collect: 13,           // ab collect_open_level
        cup: 14,               // rank_open_level
        chestVideo: 15,        // chest_video_start (rương có nút QC x2 khi màn ĐANG TỚI >= 15)
        extraBonus: 17,        // GameEndGiftRvRules.MinCompletedLevel (màn VỪA XONG >= 17)
        spin: 18,              // spin
        trial: 20,             // FutureMechUILogic.UnlockAfterCompletedLevel (màn VỪA XONG >= 20)
        piggy: 25              // piggy_rv_level / DefaultPiggyUnlockLevel
    };
    // Phần tử (roadmap.elements: level_start_0_iOS) - danh sách đủ cho huy hiệu nút LEVEL + cửa sổ màn thử.
    var ELEMENTS = [['elevator', 7], ['arrow', 15], ['layer', 30], ['combine', 50], ['lock', 70], ['tower', 90], ['star', 110],
                    ['frozen', 130], ['stone', 150], ['crates', 200], ['gate', 250], ['rope', 300], ['floor', 350],
                    ['secret', 400], ['barricade', 450]];
    var BOOSTERS = ['magnet', 'claw', 'shrinker'];
    // Rương bảng less (roadmap.chest.less, màn 9, 19, ... 999; hết bảng lặp chu kỳ 1000): chục xu + booster (m/c/s, 1 cái)
    var CHEST = ('2m 3 1s 2m 2 3 1c 2 1s 1 2m 3 1s 2 2m 3 1c 2 1s 1 2 1c 1 2c 1 3c 1 1s 3s 2 3c 1 2m 2 3m 1c 2 1s 1 2 3c 1 2 ' +
                 '2 3m 1 2c 1 1s 2 1c 1 2c 1 3 1 1s 3s 2 3c 1s 2 2 3m 1 2c 1 1s 2 3c 1s 2 2 3m 1 2s 1m 1 2 1c 1 2s 1 3m 1 1s 3 ' +
                 '2m 3 1c 2 2s 3 1 2c 1 1c 2 3c 1').split(' ');
    var BK = { m: 'magnet', c: 'claw', s: 'shrinker' };
    // Login 7 bảng less (activity_tblogin_7_less): 20 xu / claw / 40 xu / shrinker / 50 xu / magnet / claw + shrinker
    var LOGIN = [{ coin: 20 }, { claw: 1 }, { coin: 40 }, { shrinker: 1 }, { coin: 50 }, { magnet: 1 }, { claw: 1, shrinker: 1 }];
    // Daily Gift (activity_tbdailygift): quà 1 miễn phí, 2-5 xem QC; reset 0h
    var GIFT = [{ coin: 10 }, { coin: 15, claw: 1 }, { coin: 20, shrinker: 1 }, { coin: 25, magnet: 1 }, { coin: 30, claw: 1 }];
    // Achievement (activity_tbachi_target): ngưỡng cố định rồi bước lặp vô tận ("_N"). Khoá hồ sơ giữ tên đợt 1.
    var ACH = {
        daily: [[5, 15, 30, 40, 50], 10],              // DAILY_CLEAR (mức giữ qua ngày -> mỗi mốc 1 lần trong đời)
        total: [[50, 100, 150, 200, 300], 100],        // MAIN_CLEAR
        rescued: [[200, 500, 1000, 1500, 2000, 3000], 1000],   // FLUFFY_SAVE
        days: [[3, 7, 15, 30, 45, 60], 15],            // ACTIVE_DAY
        hard: [[1, 15, 30], 15]                        // HARD_CLEAR
    };
    // thứ tự hiện trong một đợt = achievement_sequence gốc: MAIN 1, SPEED 2, DAILY 3, HARD 4, SAVE 5, ACTIVE 6
    var ACH_ORDER = ['total', 'speed', 'daily', 'hard', 'rescued', 'days'];
    // mã loại theo kit (meta/achv_so/achv_layout.json)
    var ACH_KIT = { total: 'main_clear', daily: 'daily_clear', rescued: 'chick_save', speed: 'speed_clear', days: 'active_day',
                    hard: 'hard_clear' };
    var SPEED_FROM = 12, SPEED_SEC = 60;

    // ---- sự kiện thu thập (CollectDataManager / CollectLifecyclePolicy; bảng less)
    var EV = {
        days: 3,                                       // PeriodDays, tính từ lúc mở kỳ, không nghỉ
        min: 2, max: 3,                                // collect_item_min 2 / max 4 (Random.Range loại cận trên)
        grand: 300,                                    // collect_grand_prize
        endless: 32,                                   // activity_tbcollect_reward_endless: 32 vật / rương
        // [cần, thưởng] từng mốc; dư chuyển sang mốc sau. first = 3_less (12 mốc, 153), later = 4_less (17 mốc, 245)
        first: [[2, { coin: 10 }], [5, { coin: 20 }], [8, { coin: 20 }], [10, { coin: 30 }], [15, { coin: 30 }], [18, { claw: 1 }],
                [3, { coin: 10 }], [8, { coin: 20 }], [12, { coin: 20 }], [18, { claw: 1 }], [24, { coin: 20 }], [30, { magnet: 1 }]],
        more: [[8, { coin: 20 }], [12, { coin: 20 }], [18, { coin: 30 }], [24, { coin: 30 }], [30, { magnet: 1 }]],
        endlessR: [{ claw: 1, coin: 20 }, { shrinker: 1, coin: 20 }, { magnet: 1, coin: 20 }],
        // 4 chủ đề xoay (ActIndex - 1) % 4 (gốc CAKE -> BRUSH -> HAT -> PUZZLE) -> skin mình: bắp -> dâu -> nơ -> hạt giống
        themes: ['corn', 'berry', 'bow', 'seed']
    };
    EV.later = EV.first.concat(EV.more);

    // ---- Duckling Derby (FluffyCupDataManager, offline; iOS rank_league_ab_1 = 2 -> bot league 6..10)
    var CUP = {
        hours: 24, rows: 40, autoH: 2,                 // kỳ 24 h trượt; 40 dòng; +1 điểm / 2 h mọi bot (activity_tbrank_robot_auto)
        color: 5,                                      // LightBlue (GetFluffyCupColor) = màu kit 'turquoise' (vịt con kit xanh nhạt)
        promote: [10, 10, 10, 10, 0], demote: [41, 30, 30, 30, 31],     // activity_tbrank_league
        // điểm đầu bot theo giải (activity_tbrobotinitial league 6..10): trọng số cho 0, 1, 2, ...
        init: [[5, 10, 13, 13, 13, 11, 9, 7, 5, 4, 3, 3, 2, 2],
               [5, 10, 13, 13, 13, 11, 9, 7, 5, 3, 3, 3, 2, 1, 1, 1],
               [5, 10, 13, 13, 13, 11, 9, 7, 5, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1],
               [5, 10, 12, 12, 12, 11, 9, 7, 5, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
               [5, 10, 12, 12, 12, 10, 8, 7, 5, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
        // mỗi lần người chơi thắng, mỗi bot bốc thêm (activity_tbrobotstep250 khi màn < 251, robotstep từ 251)
        step250: [[25, 55, 15, 5], [25, 45, 25, 5], [15, 45, 35, 5], [10, 40, 40, 10], [10, 35, 45, 10]],
        step: [[25, 25, 20, 20, 10], [20, 20, 30, 20, 10], [15, 20, 30, 25, 10], [15, 20, 25, 25, 15], [10, 20, 30, 25, 15]],
        // thưởng hạng 1, 2, 3, 4-10 theo giải (activity_tbrankreward cột league6..10 = league1..5)
        reward: [[{ coin: 80, magnet: 1 }, { coin: 30, shrinker: 1 }, { coin: 20, claw: 1 }, { coin: 20 }],
                 [{ coin: 80, magnet: 1, claw: 1 }, { coin: 80, shrinker: 1 }, { coin: 50, claw: 1 }, { coin: 30 }],
                 [{ coin: 100, magnet: 1, shrinker: 1 }, { coin: 100, shrinker: 1 }, { coin: 50, shrinker: 1 }, { coin: 50 }],
                 [{ coin: 100, magnet: 1, claw: 2 }, { coin: 100, magnet: 1 }, { coin: 80, shrinker: 1 }, { coin: 60 }],
                 [{ coin: 100, magnet: 1, shrinker: 2 }, { coin: 50, shrinker: 1, claw: 1 }, { coin: 100, shrinker: 1 }, { coin: 80 }]],
        avatars: 16                                    // kit event/avatars (avatar_01 = người chơi)
    };

    // ---- Lucky Spin (LuckySpinEvent; activity_tbspin_wheel_less; spin_upgrade_test 1)
    var SPIN = {
        max: 5, ad: 4, bonus: 10,                      // MaxDailyClaimCount 5 (1 miễn phí + 4 QC); SpinUpgradeBonusCoins +10 mỗi lượt
        w: [6, 17, 9, 18, 8, 17, 7, 18],               // trọng số bảng less (thứ tự ô theo chiều kim đồng hồ từ đỉnh)
        // ô: [loại, số theo cấp 1..3] (cột Reward3..5 giống nhau -> 3 bậc); box = hộp quà pack_tbgiftbox 1201..1203
        slot: [['magnet', [1, 2, 3]], ['coin', [10, 20, 30]], ['claw', [1, 2, 3]], ['coin', [15, 30, 45]],
               ['shrinker', [1, 2, 3]], ['coin', [20, 40, 60]], ['box', [1, 2, 3]], ['coin', [25, 50, 75]]],
        box: [{ coin: 100 }, { coin: 100, magnet: 1 }, { coin: 100, shrinker: 1 }]
    };

    // ---- heo đất bản QC (PiggyBankDataManager, activity_tbpiggy_rv_bank; gốc tắt mặc định qua A/B rv_piggy_bank_test - anh muốn có)
    var PIG = {
        gold: 10, extra: 20, days: 7, cd: 10, showCd: 2,   // piggy_rv_coin / piggy_rv_extra_coin / 7 ngày / piggy_bank_cd / SettlementShowCooldownLevels
        // [cần xu trong heo, thưởng xu, cần xem QC]: mốc 1 miễn phí, 2-5 xem QC; nhận lần lượt
        tiers: [[100, 100, 0], [300, 200, 1], [500, 200, 1], [700, 200, 1], [1000, 300, 1]]
    };

    // ---- Extra Bonus kết màn (GameEndGiftRvRules + game_tbgame_end_rv_reward; A/B game_end_gift_rv - ảnh lan6 thấy bật)
    var EB = {
        ads: 3,                                        // MinRewardAdWatchCount: đã xem >= 3 QC thưởng (cả đời)
        tiers: [[60, { coin: 20 }], [150, { claw: 1, coin: 10 }], [240, { shrinker: 1, coin: 10 }], [320, { magnet: 1, coin: 10 }],
                [999999, { magnet: 1, coin: 10 }]]
    };

    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function dayKey(now) {
        var d = new Date(now === undefined ? HBSave.now() : now);
        return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }
    function prevDayKey(now) {
        var d = new Date(now === undefined ? HBSave.now() : now);
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() - 1);
        return dayKey(d.getTime());
    }
    /** 0h hôm sau (giờ máy) - đồng hồ Daily Gift / Spin. */
    function nextMidnight(now) {
        var d = new Date(now === undefined ? HBSave.now() : now);
        d.setHours(24, 0, 0, 0);
        return d.getTime();
    }
    function thr(k, i) {
        var a = ACH[k][0];
        return i < a.length ? a[i] : a[a.length - 1] + ACH[k][1] * (i - a.length + 1);
    }
    function rngOf(s) { return HBTune.rng(HBTune.hash(s)); }
    function wpick(w, r) {
        var t = 0, i;
        for (i = 0; i < w.length; i++) t += w[i];
        var x = r * t;
        for (i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; }
        return w.length - 1;
    }
    /** "2d 23h" / "23h 35m" / "5m" (gốc: ngày + giờ, hoặc giờ + phút). */
    function fmtLeft(ms) {
        var m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
        if (d > 0) return d + 'd ' + h + 'h';
        if (h > 0) return h + 'h ' + (m % 60) + 'm';
        return Math.max(1, m % 60) + 'm';
    }

    /** Sang ngày mới: đếm ngày có mở game, xoá bộ đếm trong ngày. Gọi lúc vào game + trước mỗi lần thắng. */
    function touchDay(P, now) {
        var k = dayKey(now);
        if (P.days.last !== k) { P.days.last = k; P.days.n++; }
        if (P.day.k !== k) { P.day = { k: k, wins: 0, ach: [] }; }
        if (P.gift.k !== k) { P.gift.k = k; P.gift.idx = 0; }
        if (P.spin.k !== k) { P.spin.k = k; P.spin.n = 0; P.spin.st = [1, 1, 1, 1, 1, 1, 1, 1]; }   // ApplyCrossDayReset: xoá cấp ô
        return k;
    }

    function elementAt(level) {
        for (var i = 0; i < ELEMENTS.length; i++) if (ELEMENTS[i][1] === level) return ELEMENTS[i][0];
        return null;
    }
    function elementLevel(k) {
        for (var i = 0; i < ELEMENTS.length; i++) if (ELEMENTS[i][0] === k) return ELEMENTS[i][1];
        return 0;
    }
    /** Huy hiệu phần tử ở nút LEVEL N: phần tử mới nhất đã tới (dự phòng khi không có màn). */
    function badgeFor(level) {
        var k = null;
        for (var i = 0; i < ELEMENTS.length; i++) if (ELEMENTS[i][1] <= level) k = ELEMENTS[i][0];
        return k;
    }
    /**
     * Huy hiệu nút LEVEL N theo NỘI DUNG màn N (NextLevelMechTagProvider / GetMechTagObstacleKind: phần tử có level_start cao
     * nhất có mặt trong màn kế; A/B mech_tag = 1 như máy anh). Không có phần tử nào -> null.
     */
    function mechTag(lv) {
        if (!lv) return null;
        var has = {}, i, p;
        for (i = 0; lv.disp && i < lv.disp.length; i++) has[lv.disp[i].t === 2 ? 'tower' : 'elevator'] = 1;
        for (i = 0; lv.pieces && i < lv.pieces.length; i++) {
            p = lv.pieces[i];
            if (p.arrow) has.arrow = 1;
            if (p.inner) has.layer = 1;
            if (p.lock) has.lock = 1;
            if (p.star) has.star = 1;
            if (p.ice) has.frozen = 1;
            if (p.stone) has.stone = 1;
            if (p.gates && p.gates.length) has.gate = 1;
            if (p.mystery) has.secret = 1;
        }
        if (lv.groups && lv.groups.length) has.combine = 1;
        if (lv.crates && lv.crates.length) has.crates = 1;             // đợt 4: thùng / dây / sàn màu / rào
        if (lv.ropes && lv.ropes.length) has.rope = 1;
        if (lv.floors && lv.floors.length) has.floor = 1;
        if (lv.bars && lv.bars.length) has.barricade = 1;
        var best = null;
        for (i = 0; i < ELEMENTS.length; i++) if (has[ELEMENTS[i][0]]) best = ELEMENTS[i][0];
        return best;
    }

    function chestAt(level) {
        if (level < 9 || (level % 10) !== 9) return null;
        var idx = Math.floor(((level - 9) % 1000) / 10) % CHEST.length, s = CHEST[idx], r = { coin: parseInt(s, 10) * 10 };
        if (s.length > 1) r[BK[s.charAt(s.length - 1)]] = 1;
        return r;
    }
    /** Thanh rương sau khi thắng màn L: v / 10 (rương mở thì 10). */
    function chestBar(level) {
        var v = ((level - 9) % 10 + 10) % 10;
        return { v: v === 0 ? 10 : v, open: v === 0 && level >= 9 };
    }

    /** Cộng phần thưởng {coin, magnet, claw, shrinker} (k = hệ số Extra Bonus). */
    function grant(P, r, k) {
        k = k || 1;
        if (!r) return;
        if (r.coin) P.coins += r.coin * k;
        for (var i = 0; i < BOOSTERS.length; i++) if (r[BOOSTERS[i]]) P.boost[BOOSTERS[i]] += r[BOOSTERS[i]] * k;
    }
    function addR(a, b) {
        var o = {}, k;
        for (k in a) if (a.hasOwnProperty(k)) o[k] = a[k];
        for (k in b) if (b.hasOwnProperty(k)) o[k] = (o[k] || 0) + b[k];
        return o;
    }

    // ================================================================ streak (+ cứu streak)
    function streakReward(cur) {
        var d = ((cur - 1) % 14) + 1, w2 = d > 7, dd = ((d - 1) % 7) + 1;
        if (dd === 2) return { coin: w2 ? 30 : 20 };
        if (dd === 4) return { coin: 40 };
        if (dd === 6) return { magnet: 1 };
        if (dd === 7) return { coin: 50, shrinker: 1 };
        return null;
    }
    /** Thắng màn: chuỗi +1 ở lần thắng đầu tiên mỗi ngày (khi tính năng đã mở). Trả {cur, reward, start} hoặc null. */
    function streakWin(P, now) {
        var k = dayKey(now);
        if (P.streak.last === k) return null;
        var start = P.streak.last !== prevDayKey(now);
        if (start && P.streak.cur > 0) P.streak.lost = P.streak.cur;
        P.streak.cur = start ? 1 : P.streak.cur + 1;
        P.streak.last = k;
        if (P.streak.cur > P.streak.max) P.streak.max = P.streak.cur;
        var r = streakReward(P.streak.cur);
        grant(P, r);
        return { cur: P.streak.cur, reward: r, start: P.streak.cur === 1 };
    }
    /** Chuỗi còn sống không (lần thắng gần nhất là hôm nay hoặc hôm qua). */
    function streakAlive(P, now) {
        return P.streak.cur > 0 && (P.streak.last === dayKey(now) || P.streak.last === prevDayKey(now));
    }
    /**
     * Chuỗi vừa đứt (bỏ >= 1 ngày) và CHƯA mời cứu lần nào cho lần đứt này (DailyStreakDataManager.CanShowProtectPopup: mỗi lần
     * đứt 1 cơ hội, không giới hạn tổng số lần cứu).
     */
    function streakOffer(P, now) {
        return P.level >= F.streak && P.streak.cur > 0 && !streakAlive(P, now) && P.streak.offer !== P.streak.last;
    }
    /** Đánh dấu đã mời cứu cho lần đứt này (hiện popup là tính, đóng app giữa chừng = bỏ). */
    function streakOffered(P) { P.streak.offer = P.streak.last; }
    /** Xem QC cứu (ProtectStreak): lastWin = hôm qua, giữ chuỗi -> phải thắng trong hôm nay. */
    function streakSave(P, now) {
        P.streak.offer = prevDayKey(now);
        P.streak.last = prevDayKey(now);
        P.streak.saved = (P.streak.saved | 0) + 1;
    }
    /** Không cứu (đóng popup): ResetStreak. */
    function streakDrop(P) {
        if (P.streak.cur > 0) P.streak.lost = P.streak.cur;
        P.streak.cur = 0;
    }

    // ================================================================ Login 7 / Daily Gift
    function loginOpen(P) { return P.level >= F.login7; }
    function loginReady(P, now) { return loginOpen(P) && P.login.last !== dayKey(now); }
    function loginDay(P) { return P.login.n % 7; }
    /**
     * Trạng thái 7 thẻ lịch Login khi mở popup: 'got' (đã nhận) / 'today' (nhận được hôm nay) / 'next' (chưa tới). loginDay = thẻ
     * SẼ nhận kế tiếp -> nhận xong trong ngày thì thẻ đó là NGÀY MAI ('next'), không phải đã nhận (TEST_MAY_V6 #1: trước tính
     * `i === day && !ready` là đã nhận -> Ngày 2 có dấu tích ngay sau khi nhận Ngày 1). Vừa nhận ngày 7 (n chia hết 7, chưa sang
     * ngày) -> cả tuần vừa xong đều 'got'; sang ngày thì tuần mới từ ngày 1.
     */
    function loginCells(P, now) {
        var day = loginDay(P), ready = loginReady(P, now), out = [], i;
        var done = (!ready && day === 0 && (P.login.n | 0) > 0) ? 7 : day;
        for (i = 0; i < 7; i++) out.push(i < done ? 'got' : (ready && i === day ? 'today' : 'next'));
        return out;
    }
    function loginClaim(P, now, k) {
        if (!loginReady(P, now)) return null;
        var r = LOGIN[loginDay(P)];
        grant(P, r, k);
        P.login.n++;
        P.login.last = dayKey(now);
        return r;
    }
    function giftOpen(P) { return P.level >= F.gift; }
    function giftIdx(P, now) { touchDay(P, now); return P.gift.idx; }
    function giftReady(P, now) { return giftOpen(P) && giftIdx(P, now) < GIFT.length; }
    function giftClaim(P, now) {
        if (!giftReady(P, now)) return null;
        var r = GIFT[P.gift.idx];
        grant(P, r);
        P.gift.idx++;
        return r;
    }

    // ================================================================ achievement
    /**
     * Mốc vừa đạt (chưa báo) của mọi loại; đánh dấu đã báo. Thứ tự = achievement_sequence gốc. DAILY_CLEAR: tiến độ về 0 mỗi
     * ngày nhưng MỨC giữ (mỗi mốc 1 lần trong đời). Trả [{k, n, kit, i, of}] (i / of = "UNLOCKED i/of").
     */
    function achCheck(P, info) {
        var got = {}, k, i;
        var cnt = { total: P.wins, rescued: P.rescued, days: P.days.n, hard: P.hardWins, daily: P.day.wins };
        for (k in cnt) {
            if (!cnt.hasOwnProperty(k)) continue;
            i = P.ach[k] | 0;
            while (cnt[k] >= thr(k, i)) { (got[k] = got[k] || []).push(thr(k, i)); i++; }
            P.ach[k] = i;
        }
        if (info && !P.ach.speed && info.level >= SPEED_FROM && !info.intro && info.secs > 0 && info.secs <= SPEED_SEC) {
            P.ach.speed = true;
            got.speed = [1];
        }
        var out = [];
        for (i = 0; i < ACH_ORDER.length; i++) {
            k = ACH_ORDER[i];
            if (!got[k]) continue;
            for (var j = 0; j < got[k].length; j++) out.push({ k: k, n: got[k][j], kit: ACH_KIT[k] });
        }
        for (i = 0; i < out.length; i++) { out[i].i = i + 1; out[i].of = out.length; }
        return out;
    }

    // ================================================================ sự kiện thu thập (Corn Craze)
    // bảng mốc chốt lúc mở kỳ: bảng First cho tới khi đã ăn giải lớn ở một kỳ trước (FinishActCount > 0), sau đó Later
    function evTable(P) { return P.ev.tb ? EV.later : EV.first; }
    /** Mở kỳ mới khi tới mốc mà chưa có kỳ / kỳ đã hết (kỳ sau mở ngay, không nghỉ). Trả true nếu vừa mở kỳ mới. */
    function eventEnsure(P, now) {
        if (P.level < F.collect) return false;
        if (P.ev.id && now < P.ev.end) return false;
        P.ev.id = (P.ev.id | 0) + 1;
        P.ev.start = now; P.ev.end = now + EV.days * DAY;
        P.ev.n = 0; P.ev.stage = 0; P.ev.grand = false; P.ev.endless = 0; P.ev.seen = false; P.ev.tb = P.ev.fin > 0 ? 1 : 0;
        return true;
    }
    /** Sự kiện đang chạy (đã tới mốc 13; tự mở kỳ nếu cần). */
    function eventOn(P, now) {
        now = now === undefined ? HBSave.now() : now;
        if (P.level < F.collect) return false;
        eventEnsure(P, now);
        return now < P.ev.end;
    }
    function eventTheme(P) { return EV.themes[((P.ev.id || 1) - 1) % EV.themes.length]; }
    function eventLeft(P, now) { return Math.max(0, P.ev.end - now); }
    /** Mốc đang chạy: {need, have, reward, grand (mốc cuối -> + giải lớn), endless}. */
    function eventGoal(P) {
        var T = evTable(P);
        if (P.ev.stage < T.length) {
            var g = { need: T[P.ev.stage][0], have: P.ev.n, reward: T[P.ev.stage][1], stage: P.ev.stage, of: T.length, grand: P.ev.stage === T.length - 1 };
            if (g.grand) g.reward = addR(g.reward, { coin: EV.grand });
            return g;
        }
        return { need: EV.endless, have: P.ev.n, reward: EV.endlessR[(P.ev.endless | 0) % EV.endlessR.length], stage: P.ev.stage, of: T.length, endless: true };
    }
    /**
     * Màn có rải vật sự kiện / vịt Derby không (gốc ApplyLevelAsset: IsElementGuideLevel -> ClearFluffyCupCfg = CHỈ màn giới
     * thiệu phần tử S; màn S + 1 (cờ lv.trial) là màn thường, vẫn có - QA_31_450 #1; màn đang CHƠI THỬ chặn riêng ở HBBoard
     * (main = !opt.trial); màn có popup mở booster).
     */
    function plainLevel(level, lv) {
        if (!lv || lv.intro) return false;
        for (var i = 0; i < BOOSTERS.length; i++) if (HBTune.boost[BOOSTERS[i]].unlock === level) return false;
        return true;
    }
    /**
     * Chỉ số trong lv.cats của các bé mang vật sự kiện ở màn này (2-3 bé, chọn đều trong bé trên BÀN; loại bé đặc biệt
     * (cats[i] dài hơn 3 = sao / chìa ...) và bé hoá vịt Derby). Tất định theo (kỳ, màn). Gọi sau khi đã đổi màu Derby hay
     * trước đều được (loại cả màu gốc lẫn màu vịt).
     */
    function eventItems(P, level, lv, now) {
        now = now === undefined ? HBSave.now() : now;
        if (!eventOn(P, now) || !plainLevel(level, lv) || !lv.cats) return [];
        var dc = derbyLevelOn(P, level, lv, now) ? derbyPick(lv) : -1, cand = [], i, c;
        for (i = 0; i < lv.cats.length; i++) {
            c = lv.cats[i];
            if (c.length > 3) continue;
            if (dc >= 0 && c[2] === dc) continue;      // bé sẽ hoá vịt (trước derbyApply: màu x; sau: màu 5) -> cùng một tập
            cand.push(i);
        }
        var r = rngOf('hb_ev:' + P.ev.id + ':' + level), n = Math.min(r.int(EV.min, EV.max), cand.length);
        r.shuffle(cand);
        cand = cand.slice(0, n);
        cand.sort(function (a, b) { return a - b; });
        return cand;
    }
    /**
     * Vật sự kiện trong máy nhả: [[d, k], ...]. Gốc KHÔNG gắn vào bé trong máy nhả (CollectDataManager: chỉ bé trên bàn) - con
     * vật ló ở máy nhả trong ảnh 51 / 60 là CÚ (Derby, mọi bé màu chỉ định kể cả trong máy nhả) -> luôn rỗng; giữ API.
     */
    function eventDispItems(P, level, lv, now) { return []; }
    /** Cộng vật sự kiện khi thắng (chỉ khi thắng). Trả danh sách mốc vừa qua [{reward, grand, endless, stage}] (đã cộng thưởng). */
    function eventAdd(P, items, now) {
        var out = [];
        if (!items || !eventOn(P, now)) return out;
        P.ev.n += items;
        P.ev.total = (P.ev.total | 0) + items;
        var guard = 0, g;
        while (guard++ < 50) {
            g = eventGoal(P);
            if (P.ev.n < g.need) break;
            P.ev.n -= g.need;
            grant(P, g.reward);
            out.push({ reward: g.reward, grand: !!g.grand, endless: !!g.endless, stage: g.stage, need: g.need });
            if (g.endless) P.ev.endless = (P.ev.endless | 0) + 1;
            else {
                P.ev.stage++;
                if (g.grand) { P.ev.grand = true; P.ev.fin = (P.ev.fin | 0) + 1; }
            }
        }
        return out;
    }

    // ================================================================ Duckling Derby (bảng xếp hạng offline)
    /** Màu hoá vịt: chỉ số màu lõi (= HBArt.KC / TRAY_RGB) gần xanh nhạt vịt kit nhất = 5 ('turquoise' = LightBlue gốc). */
    function derbyColor() { return CUP.color; }
    /**
     * Màu của màn sẽ hoá vịt (ApplyFluffyCupCfg): có khay + bé màu 5 thì 5; không thì màu khay ĐẦU TIÊN (thứ tự pieces, tính
     * cả lớp trong) có >= 1 bé (bàn hoặc máy nhả). Không có -> -1. Bàn đổi màu đó thành 5 bằng derbyApply.
     */
    /** Bé trong hàng máy nhả: số = màu; mảng [màu, sao, chìa, tay, sc] (HBCore). Thường = không sao / chìa / tay / sc. */
    function qColor(e) { return typeof e === 'number' ? e : e[0]; }
    function qPlain(e) {
        return typeof e === 'number' || (!e[1] && (e.length < 3 || e[2] === null || e[2] < 0) && !e[3] && (e.length < 5 || e[4] === null || e[4] < 0));
    }
    function derbyPick(lv) {
        if (!lv || !lv.pieces) return -1;
        var nb = {}, i, j, c, e, cols = [];
        for (i = 0; lv.cats && i < lv.cats.length; i++) if (lv.cats[i].length <= 3) nb[lv.cats[i][2]] = (nb[lv.cats[i][2]] | 0) + 1;
        for (i = 0; lv.disp && i < lv.disp.length; i++) {
            for (j = 0; lv.disp[i].q && j < lv.disp[i].q.length; j++) {
                e = lv.disp[i].q[j];
                if (qPlain(e)) nb[qColor(e)] = (nb[qColor(e)] | 0) + 1;
            }
        }
        for (i = 0; i < lv.pieces.length; i++) {
            if (lv.pieces[i].star) continue;
            cols.push(lv.pieces[i].c);
            if (lv.pieces[i].inner) cols.push(lv.pieces[i].inner[0]);
        }
        if (cols.indexOf(CUP.color) >= 0 && nb[CUP.color]) return CUP.color;
        for (i = 0; i < cols.length; i++) { c = cols[i]; if (nb[c]) return c; }
        return -1;
    }
    /**
     * Đổi màu màn cho Derby (ReplaceFluffyCupColor): màu derbyPick <-> 5 (đổi chéo cho màn vẫn đúng luật) trên khay (cả lớp
     * trong), bé trên bàn, bé trong máy nhả. Sửa TRỰC TIẾP lv (bản sao của HBLevels.get). Trả số vịt (bé màu 5 thường).
     */
    function derbyApply(lv) {
        var x = derbyPick(lv), y = CUP.color, i, j, n = 0;
        if (x < 0) return 0;
        function sw(c) { return c === x ? y : (c === y ? x : c); }
        if (x !== y) {
            for (i = 0; i < lv.pieces.length; i++) {
                lv.pieces[i].c = sw(lv.pieces[i].c);
                if (lv.pieces[i].inner) lv.pieces[i].inner[0] = sw(lv.pieces[i].inner[0]);
                if (lv.pieces[i].lock) lv.pieces[i].lock[0] = sw(lv.pieces[i].lock[0]);
            }
            // màu phụ (chìa = màu khoá, kéo = màu dây): đổi theo, -1 / null giữ nguyên
            var sw2 = function (c) { return c === null || c === undefined || c < 0 ? c : sw(c); };
            for (i = 0; lv.cats && i < lv.cats.length; i++) {
                var ct = lv.cats[i];
                ct[2] = sw(ct[2]);
                if (ct.length > 4) ct[4] = sw2(ct[4]);
                if (ct.length > 6) ct[6] = sw2(ct[6]);
            }
            for (i = 0; lv.disp && i < lv.disp.length; i++) {
                for (j = 0; lv.disp[i].q && j < lv.disp[i].q.length; j++) {
                    var e = lv.disp[i].q[j];
                    if (typeof e === 'number') { lv.disp[i].q[j] = sw(e); continue; }
                    e[0] = sw(e[0]);                    // bé dạng mảng [màu, sao, chìa, tay, kéo] (trước đây bỏ sót -> lệch màu)
                    if (e.length > 2) e[2] = sw2(e[2]);
                    if (e.length > 4) e[4] = sw2(e[4]);
                }
            }
            for (i = 0; lv.ropes && i < lv.ropes.length; i++) lv.ropes[i].c = sw(lv.ropes[i].c);
            for (i = 0; lv.floors && i < lv.floors.length; i++) lv.floors[i][2] = sw(lv.floors[i][2]);
        }
        for (i = 0; lv.cats && i < lv.cats.length; i++) if (lv.cats[i].length <= 3 && lv.cats[i][2] === y) n++;
        for (i = 0; lv.disp && i < lv.disp.length; i++) {
            for (j = 0; lv.disp[i].q && j < lv.disp[i].q.length; j++) if (qPlain(lv.disp[i].q[j]) && qColor(lv.disp[i].q[j]) === y) n++;
        }
        return n;
    }
    function league(P) { return Math.max(1, Math.min(5, P.cup.league | 0 || 1)); }
    /** Kỳ đầu tiên tạo khi tới mốc 14 (popup Welcome hiện ngay sau, ở bước vào màn). Trả true nếu vừa tạo. */
    function derbyEnsure(P, now) {
        if (P.level < F.cup || P.cup.season) return false;
        derbyNew(P, now);
        return true;
    }
    /** Kỳ mới (NewRankList): +1 season, hết hạn sau 24 h trượt, 39 bot sinh tại máy, điểm mình 0. */
    function derbyNew(P, now) {
        var C = P.cup, Lg = league(P), r = rngOf('hb_cup:' + (C.seed || 1) + ':' + ((C.season | 0) + 1)), i, pool = [];
        C.season = (C.season | 0) + 1;
        C.end = now + CUP.hours * HOUR;
        C.last = now;
        C.me = 0;
        C.seen = false;
        var nN = (typeof HBText !== 'undefined' && HBText.BOTS) ? HBText.BOTS.length : 60;
        for (i = 0; i < nN; i++) pool.push(i);
        r.shuffle(pool);
        C.bots = [];
        var prevAv = 0;
        for (i = 0; i < CUP.rows - 1; i++) {
            var av = 1 + r.int(1, CUP.avatars - 1);               // 2..16 (avatar_01 để cho người chơi)
            if (av === prevAv) av = av === CUP.avatars ? 2 : av + 1;
            prevAv = av;
            C.bots.push([pool[i % pool.length], av, wpick(CUP.init[Lg - 1], r.next())]);
        }
        C.rank = CUP.rows;             // chưa có hạng: lần thắng đầu kỳ luôn hiện bảng (ảnh 33: hạng 35 sau màn 14)
    }
    /** Đua đang chạy (đã có kỳ, chưa hết giờ). Hết giờ thì chờ chốt (derbySettle) ở trang thắng / sảnh. */
    function derbyOn(P, now) {
        now = now === undefined ? HBSave.now() : now;
        if (P.level < F.cup) return false;
        derbyEnsure(P, now);
        return P.cup.season > 0 && now < P.cup.end;
    }
    /** Màn này có vịt không: đua đang chạy + màn thường (không phải màn giới thiệu phần tử / màn thử) + có màu hoá vịt. */
    function derbyLevelOn(P, level, lv, now) {
        now = now === undefined ? HBSave.now() : now;
        return derbyOn(P, now) && !!lv && !lv.intro && derbyPick(lv) >= 0;            // S + 1 (lv.trial) có vịt như gốc
    }
    /** Bot cộng điểm theo giờ (CalAutoAddValue): +1 / 2 h mọi bot; có cộng thì mốc = now (phần lẻ mất như gốc). */
    function derbyTick(P, now) {
        var C = P.cup;
        if (!C.season) return;
        var t = Math.min(now, C.end), a = Math.floor((t - C.last) / (CUP.autoH * HOUR));
        if (a > 0) {
            for (var i = 0; i < C.bots.length; i++) C.bots[i][2] += a;
            C.last = t;
        }
    }
    /** Bảng 40 dòng đã xếp: [{me, name, av, score, id}] - điểm giảm dần; bằng điểm: người chơi trên, bot id lớn trên. */
    function derbyTable(P) {
        var C = P.cup, rows = [{ me: true, id: 1e9, av: 1, score: C.me | 0 }], i;
        for (i = 0; C.bots && i < C.bots.length; i++) rows.push({ me: false, id: C.bots[i][0], av: C.bots[i][1], score: C.bots[i][2] });
        rows.sort(function (a, b) { return (b.score - a.score) || (b.id - a.id); });
        for (i = 0; i < rows.length; i++) rows[i].rank = i + 1;
        return rows;
    }
    function derbyRank(P) {
        var C = P.cup, n = 1;
        for (var i = 0; C.bots && i < C.bots.length; i++) if (C.bots[i][2] > (C.me | 0)) n++;
        return n;
    }
    /** Thắng màn có Derby: bot cộng theo giờ + mỗi bot bốc thêm 1 lượt, mình + số vịt. Trả {from, to} hạng. */
    function derbyWin(P, ducks, level, now) {
        var C = P.cup, Lg = league(P), r = rngOf('hb_cupw:' + C.season + ':' + P.wins), tb = level < 251 ? CUP.step250 : CUP.step;
        var from = C.rank || derbyRank(P);
        derbyTick(P, now);
        for (var i = 0; i < C.bots.length; i++) C.bots[i][2] += wpick(tb[Lg - 1], r.next());
        C.me = (C.me | 0) + (ducks | 0);
        var to = derbyRank(P);
        C.rank = to;
        return { from: from, to: to, up: to < from, score: C.me, add: ducks | 0 };
    }
    /** Thưởng theo hạng ở giải hiện tại (hạng > 10 không thưởng). */
    function derbyReward(lg, rank) {
        if (rank < 1 || rank > 10) return null;
        return CUP.reward[lg - 1][Math.min(3, rank - 1)];
    }
    /**
     * Chốt kỳ đã hết (TrySettleRank): bot cộng giờ tới hết kỳ, xếp hạng, thưởng (cộng ngay), lên / xuống giải, mở kỳ mới ngay.
     * Trả {rank, league, to (giải mới), up, down, reward} hoặc null nếu chưa hết kỳ.
     */
    function derbySettle(P, now) {
        var C = P.cup;
        if (!C.season || now < C.end) return null;
        derbyTick(P, C.end);
        var rank = derbyRank(P), lg = league(P), rw = derbyReward(lg, rank), to = lg;
        if (CUP.promote[lg - 1] > 0 && rank <= CUP.promote[lg - 1]) to = Math.min(5, lg + 1);
        else if (rank >= CUP.demote[lg - 1]) to = Math.max(1, lg - 1);
        grant(P, rw);
        C.league = to;
        var res = { rank: rank, league: lg, to: to, up: to > lg, down: to < lg, reward: rw, season: C.season };
        derbyNew(P, now);
        return res;
    }
    function derbyLeft(P, now) { return Math.max(0, P.cup.end - now); }

    // ================================================================ Lucky Spin
    function spinOpen(P) { return P.level >= F.spin; }
    function spinLeft(P, now) { touchDay(P, now); return Math.max(0, SPIN.max - P.spin.n); }
    function spinFree(P, now) { return spinOpen(P) && spinLeft(P, now) === SPIN.max; }
    function spinCan(P, now) { return spinOpen(P) && spinLeft(P, now) > 0; }
    /** Thưởng ô i ở cấp st (1..5; cột 3..5 như nhau). */
    function spinReward(i, st) {
        var s = SPIN.slot[i], v = s[1][Math.min(3, Math.max(1, st | 0 || 1)) - 1], r = {};
        if (s[0] === 'box') return SPIN.box[v - 1];
        r[s[0]] = v;
        return r;
    }
    /** Quay 1 lượt (rnd 0..1 tuỳ chọn): chọn ô theo trọng số, cộng thưởng ô (cấp hiện tại) + 10 xu, ô đó lên 1 cấp. */
    function spinDo(P, now, rnd) {
        if (!spinCan(P, now)) return null;
        var free = P.spin.n === 0, i = wpick(SPIN.w, rnd === undefined ? Math.random() : rnd), st = P.spin.st[i] || 1;
        var r = spinReward(i, st);
        grant(P, r);
        P.coins += SPIN.bonus;
        P.spin.st[i] = Math.min(5, st + 1);
        P.spin.n++;
        P.spin.total = (P.spin.total | 0) + 1;
        return { slot: i, reward: r, stage: st, bonus: SPIN.bonus, free: free };
    }
    /** Tự bật 1 lần trong đời ở trang thắng khi vừa tới mốc (LuckySpinEvent.CheckGuide, HasShowLuckySpinPanel). */
    function spinAutoDue(P) { return spinOpen(P) && !P.spin.auto; }

    // ================================================================ heo đất (bản QC)
    function piggyOpen(P) { return P.level >= F.piggy; }
    function piggyNew(P, now) {
        var G = P.piggy;
        G.id = (G.id | 0) + 1;
        G.end = now + PIG.days * DAY;
        G.prog = 0; G.got = 0; G.ended = false; G.cd = 0; G.show = 0; G.ex = 0;
    }
    /** Kỳ đang chạy (nút sảnh hiện + đồng hồ). */
    function piggyOn(P, now) { return piggyOpen(P) && P.piggy.id > 0 && !P.piggy.ended && now < P.piggy.end; }
    function piggyFinal() { return PIG.tiers[PIG.tiers.length - 1][0]; }
    /**
     * Thắng màn khi heo đã mở (TryApplyPiggyBankRvSettlement): chưa có kỳ -> mở kỳ 7 ngày; kỳ đã hết -> đếm 10 lần thắng chờ
     * kỳ mới; hết giờ -> đóng kỳ. Đang chạy: +10 xu vào heo (trần mốc cuối); hiện popup khi vừa qua mốc hoặc xen kẽ 1 trận
     * (SettlementShowCooldownLevels). Trả {show, before, after, crossed: [chỉ số mốc]} hoặc null (không có kỳ để cộng).
     */
    function piggyWin(P, now) {
        if (!piggyOpen(P)) return null;
        var G = P.piggy;
        if (!G.id) piggyNew(P, now);
        else if (G.ended) {
            G.cd = Math.min(1e9, (G.cd | 0) + 1);
            if (G.cd < PIG.cd) return null;
            piggyNew(P, now);
        } else if (now >= G.end) {
            G.ended = true; G.cd = 1;
            return null;
        }
        G.settle = (G.settle | 0) + 1;
        var before = G.prog, after = Math.min(piggyFinal(), before + PIG.gold), crossed = [], i;
        for (i = 0; i < PIG.tiers.length; i++) if (before < PIG.tiers[i][0] && PIG.tiers[i][0] <= after) crossed.push(i);
        var show = crossed.length > 0 || (before < piggyFinal() && G.show !== 1);
        G.prog = after;
        G.show = show ? 1 : (G.show | 0) + 1;
        return { show: show, before: before, after: after, crossed: crossed, settle: G.settle };
    }
    /** "Save More": xem QC +20 xu vào heo, 1 lần mỗi lần kết màn (CanAddRvExtraProgress). */
    function piggyExtraCan(P, now) { return piggyOn(P, now) && P.piggy.ex !== P.piggy.settle && P.piggy.prog < piggyFinal(); }
    function piggyExtra(P, now) {
        if (!piggyExtraCan(P, now)) return null;
        var G = P.piggy, before = G.prog;
        G.prog = Math.min(piggyFinal(), G.prog + PIG.extra);
        G.ex = G.settle;
        return { before: before, after: G.prog };
    }
    /** Mốc kế tiếp có nhận được không: {i, need, coin, ad} (nhận lần lượt; mốc 1 miễn phí, 2-5 xem QC) hoặc null. */
    function piggyClaimable(P, now) {
        var G = P.piggy;
        if (!piggyOn(P, now) || G.got >= PIG.tiers.length) return null;
        var t = PIG.tiers[G.got];
        if (G.prog < t[0]) return null;
        return { i: G.got, need: t[0], coin: t[1], ad: !!t[2] };
    }
    /** Nhận mốc kế tiếp (gọi sau khi QC xong nếu mốc cần QC): cộng xu; nhận đủ 5 mốc -> đóng kỳ (AllClaimed). */
    function piggyClaim(P, now) {
        var c = piggyClaimable(P, now);
        if (!c) return null;
        P.coins += c.coin;
        P.piggy.got++;
        if (P.piggy.got >= PIG.tiers.length) { P.piggy.ended = true; P.piggy.cd = 0; }
        return c;
    }
    function piggyLeft(P, now) { return Math.max(0, P.piggy.end - now); }

    // ================================================================ Extra Bonus kết màn
    /** Màn chính vừa xong L, đã xem >= 3 QC thưởng (cả đời), chơi secs giây -> thưởng bậc thời gian (hoặc null). */
    function extraBonus(P, L, secs) {
        if (L < F.extraBonus || (P.ads.rv | 0) < EB.ads) return null;
        var s = Math.max(0, secs | 0);
        for (var i = 0; i < EB.tiers.length; i++) if (s <= EB.tiers[i][0]) return EB.tiers[i][1];
        return EB.tiers[EB.tiers.length - 1][1];
    }

    // ================================================================ màn thử "Try It Early"
    /**
     * Nút "Thử sớm" ở kết màn chính L (FutureMechUILogic.GetEntryInfo): L >= 20; phần tử mới kế tiếp S; cửa sổ từ (phần tử
     * trước + 2) tới S - 3 (không có ở S-2..S+1). Trả {k, S, levels: [S, S + 1], left: S - L - 1} hoặc null.
     */
    function trialOffer(L) {
        if (L < F.trial) return null;
        for (var i = 1; i < ELEMENTS.length; i++) {
            var S = ELEMENTS[i][1], from = Math.max(F.trial, ELEMENTS[i - 1][1] + 2);
            if (L >= from && L <= S - 3) return { k: ELEMENTS[i][0], S: S, levels: [S, S + 1], left: S - L - 1 };
            if (L < from) return null;
        }
        return null;
    }

    // ================================================================ Pinata (lịch)
    /**
     * Lịch Pinata như gốc PinataDataManager (QA_31_450 #2, disasm OnLevelCompleted 0x23ad66c / CanNextLevelGeneratePinata
     * 0x23ad824): mở khi màn SẮP CHƠI > pinata_level 31; lần đầu số đếm = stage - 1 = 2; mỗi lượt thắng (màn chính lẫn Journey)
     * +1, đủ stage 3 thì gắn pinata vào MÀN KẾ nếu màn kế qua lọc (màn chính: không Hard / Super Hard, không phải màn giới thiệu
     * phần tử; nút Journey: luôn qua) - không qua thì giữ số đếm, thử ở lượt sau; đang có màn chờ thì lượt thắng khác không đếm;
     * thắng đúng màn chờ thì về 0. Màn chính 31-450: 96 màn (32, 36, 40, 44, 48, 53 ...), không màn Hard nào.
     */
    var PIN = { from: 31, stage: 3 };
    function pinState(P) {
        if (!P.pin || typeof P.pin !== 'object') P.pin = { cnt: -1, pend: 0, pj: 0, pjp: 0 };
        return P.pin;
    }
    function pinNextOk(nx) {
        if (typeof HBLevels === 'undefined' || !HBLevels.get) return true;
        var r = HBLevels.get(nx, null);
        return !!(r && r.lv && !((r.lv.diff | 0) > 0) && !r.lv.intro);
    }
    /** Sau lượt thắng: j = 0 màn chính (won = màn vừa thắng), j = số đợt Journey (won = nút vừa thắng, next = nút sắp chơi, 0 hết). */
    function pinataWin(P, j, won, next) {
        if ((P.level | 0) <= PIN.from) return;
        var S = pinState(P);
        if (S.cnt < 0) S.cnt = PIN.stage - 1;
        if (S.pj && (!P.jr || (P.jr.p | 0) !== (S.pjp | 0))) { S.pj = 0; S.pjp = 0; }      // đợt Journey có nút chờ đã hết
        if (S.pend || S.pj) {
            if ((!j && S.pend === won) || (j && S.pj === won && S.pjp === j)) { S.pend = 0; S.pj = 0; S.pjp = 0; S.cnt = 0; }
            return;
        }
        S.cnt = Math.max(0, S.cnt) + 1;
        if (S.cnt < PIN.stage) return;
        if (j) { if (next > 0) { S.pj = next; S.pjp = j; S.cnt = 0; } }
        else if (pinNextOk(won + 1)) { S.pend = won + 1; S.cnt = 0; }
    }
    /** Màn này có pinata không: màn chính level / nút Journey jn của đợt p (jn > 0). */
    function pinataAt(P, level, jn, p) {
        var S = P.pin;
        if (!S) return false;
        if (jn > 0) return !!S.pj && S.pj === jn && (S.pjp | 0) === (p | 0);
        return !!S.pend && S.pend === level;
    }

    // ================================================================ thắng màn
    /**
     * Thắng màn L (info {level, secs, eaten, diff, intro, items (vật sự kiện đã gom), ducks (vịt đã gom)}): cộng mọi số đếm,
     * xu, streak, rương, sự kiện, Derby, heo. Trả kết quả cho HBFlow (không tự ghi đĩa: gọi HBSave.flush sau).
     */
    function onWin(P, info, now) {
        now = now === undefined ? HBSave.now() : now;
        touchDay(P, now);
        var L = info.level, res = { level: L, coins: 0, streak: null, rescue: null, chest: null, bar: null, ach: [], event: [],
                                     rank: null, piggy: null, extra: null, trial: null, secs: info.secs | 0, pinata: info.pinata | 0 };
        // Derby / sự kiện tính theo trạng thái lúc chơi (trước khi lên màn)
        var evOn = P.level >= F.collect && P.ev.id > 0 && now < P.ev.end, cupOn = P.level >= F.cup && P.cup.season > 0 && now < P.cup.end;
        P.wins++;
        P.day.wins++;
        P.rescued += info.eaten | 0;
        if (info.diff > 0) P.hardWins++;
        if (L >= F.coins) { res.coins = 10; P.coins += 10; }
        if (L + 1 >= F.streak) {
            if (streakOffer(P, now)) { res.rescue = { cur: P.streak.cur }; streakOffered(P); }
            else res.streak = streakWin(P, now);
        }
        res.bar = chestBar(L);
        if (res.bar.open) { res.chest = chestAt(L); grant(P, res.chest); res.chestVideo = L + 1 >= F.chestVideo; }
        if (P.level <= L) P.level = L + 1;
        pinataWin(P, 0, L, 0);
        if (evOn && info.items > 0) res.event = eventAdd(P, info.items | 0, now);
        if (cupOn) res.rank = derbyWin(P, info.ducks | 0, L + 1, now);     // màn sắp chơi (gốc GetLevelId), như nhánh Journey
        res.piggy = piggyWin(P, now);
        res.page = L >= F.levelComplete;
        res.ach = res.page ? achCheck(P, info) : [];
        res.extra = res.page ? extraBonus(P, L, info.secs) : null;
        res.trial = res.page ? trialOffer(L) : null;
        if (res.trial && P.seen && P.seen['trial_' + res.trial.k]) res.trial = null;     // đã thử rồi thì không mời lại
        return res;
    }

    /** Booster mở ở màn này mà chưa mở: mở + tặng (PropDatas.GetDefaultValue) -> danh sách để hiện "Item Unlocked". */
    function unlockBoosters(P, level) {
        var out = [];
        for (var i = 0; i < BOOSTERS.length; i++) {
            var k = BOOSTERS[i], T = HBTune.boost[k];
            if (!P.unlocked[k] && level >= T.unlock) { P.unlocked[k] = true; P.boost[k] += T.grant; out.push(k); }
        }
        return out;
    }

    return {
        F: F, DAY: DAY, HOUR: HOUR, ELEMENTS: ELEMENTS, BOOSTERS: BOOSTERS, LOGIN: LOGIN, GIFT: GIFT, ACH: ACH, ACH_ORDER: ACH_ORDER,
        ACH_KIT: ACH_KIT, EV: EV, CUP: CUP, SPIN: SPIN, PIG: PIG, EB: EB, SPEED_FROM: SPEED_FROM, SPEED_SEC: SPEED_SEC,
        dayKey: dayKey, prevDayKey: prevDayKey, nextMidnight: nextMidnight, touchDay: touchDay, thr: thr, fmtLeft: fmtLeft,
        elementAt: elementAt, elementLevel: elementLevel, badgeFor: badgeFor, mechTag: mechTag, chestAt: chestAt,
        chestBar: chestBar, grant: grant,
        streakReward: streakReward, streakWin: streakWin, streakAlive: streakAlive, streakOffer: streakOffer,
        streakOffered: streakOffered, streakSave: streakSave, streakDrop: streakDrop,
        PIN: PIN, pinataWin: pinataWin, pinataAt: pinataAt,
        loginOpen: loginOpen, loginReady: loginReady, loginDay: loginDay, loginCells: loginCells, loginClaim: loginClaim,
        giftOpen: giftOpen, giftIdx: giftIdx, giftReady: giftReady, giftClaim: giftClaim,
        achCheck: achCheck,
        eventEnsure: eventEnsure, eventOn: eventOn, eventTheme: eventTheme, eventLeft: eventLeft, eventGoal: eventGoal,
        eventItems: eventItems, eventDispItems: eventDispItems, eventAdd: eventAdd, plainLevel: plainLevel,
        derbyColor: derbyColor, derbyPick: derbyPick, derbyApply: derbyApply, derbyEnsure: derbyEnsure, derbyNew: derbyNew,
        derbyOn: derbyOn, derbyLevelOn: derbyLevelOn, derbyTick: derbyTick, derbyTable: derbyTable, derbyRank: derbyRank,
        derbyWin: derbyWin, derbyReward: derbyReward, derbySettle: derbySettle, derbyLeft: derbyLeft, league: league,
        spinOpen: spinOpen, spinLeft: spinLeft, spinFree: spinFree, spinCan: spinCan, spinReward: spinReward, spinDo: spinDo,
        spinAutoDue: spinAutoDue,
        piggyOpen: piggyOpen, piggyOn: piggyOn, piggyWin: piggyWin, piggyExtraCan: piggyExtraCan, piggyExtra: piggyExtra,
        piggyClaimable: piggyClaimable, piggyClaim: piggyClaim, piggyLeft: piggyLeft, piggyFinal: piggyFinal, piggyNew: piggyNew,
        extraBonus: extraBonus, trialOffer: trialOffer,
        onWin: onWin, unlockBoosters: unlockBoosters
    };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBMeta; }
