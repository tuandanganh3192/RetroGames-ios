// FILE: src/jsGames/MonsterHunter/MHTour.js
/**
 * MHTour — luật Mining (Tournament gốc), thuần dữ liệu, chạy được trong test node:
 *   mùa giải mỗi ngày (GameTools.tournamentBattleInfo / DatabaseCenter.GetNewTournamentBattleInfo), thang hạng 11 -> 1,
 *   đối thủ từng đảo (SetupNextBattleRank + GetTournamentEnemySkillData), thưởng gem (GetBattleRankReward), đảo sảnh
 *   (TournamentIslandBehavior: "MINING AREA N" + "RESET IN hh:mm:00").
 * Hồ sơ: MHProfile.data().tour = { a khu, r hạng, d khoá ngày, m [0, quái chính đảo 1..10], g tổng gem ngày, n số quái,
 *   pw sức con chính, dur oneTurnDuration, g0/g1 số nét min/max, gd gesDifficulty, e [id quái đối thủ, con chính đầu] }
 *   (TOURARENA / TOURRANK / TOURDATE / TOUR_MAINM1..10 / TOURREWARD / TOUR_DUR / TOUR_MINGES / TOUR_MAXGES / TOUR_MON_NUM /
 *   TOUR_MAINPW / TOURGESDIF / TOUR_CUR_MONi gốc). Cờ GameEventFlag 5 (IncreasingTourRank) = tips.tourUp.
 * Mùa mới CHỈ sinh khi mở bản đồ sang ngày khác (CheckNewTournamentSeason) hoặc lần đầu đọc mùa; khu lên tối đa +1 và chỉ
 * khi hạng lưu là 1. Gốc so DayOfYear (bỏ năm): cùng ngày năm sau không sang mùa — lỗi gốc, đã sửa (khoá năm x 1000 + ngày).
 */
var MHTour = (function () {
    var R = MHRules;
    var F = Math.fround || function (x) { return x; };
    var LOWEST = 11;                       // GameTools.tournamentLowestRank
    var SHIELD = 50;                       // GameTools.startTourShieldPw
    // GameTools.tournamentPowerDistribution (blob metadata 0x377DF9): sức quái thứ k = sức con chính x DIST[k]
    var DIST = [1.0, 0.95, 0.92, 0.9, 0.85, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8];
    var api = { LOWEST: LOWEST, SHIELD: SHIELD, DIST: DIST };
    // GameTools.lastScene (0 None, 1 PlayScene, 2 TournamentScene, 3 SurvivalScene) và startTourWithInitShield: tĩnh,
    // không lưu
    api.lastScene = 0;
    api.initShield = false;

    function P() { return MHProfile.data(); }
    function p2(v) { return (v < 10 ? '0' : '') + v; }
    /** Khoá ngày của mùa (UnbiasedTime.Now().DayOfYear gốc, thêm năm). */
    function dayKey() { return new Date(MHProfile.now()).getFullYear() * 1000 + MHProfile.dayOfYear(); }
    api.dayKey = dayKey;

    /** GetCurTournamentArea: mặc định 1, kẹp >= 1. */
    api.area = function () { var t = P().tour; return t && t.a >= 1 ? t.a : 1; };
    /** GetCurTournamentRank: mặc định 11. */
    api.rank = function () { var t = P().tour; return t ? t.r : LOWEST; };
    /** GetLastTournamentDate: chưa có mùa = -1. */
    api.lastDate = function () { var t = P().tour; return t ? t.d : -1; };

    /** Dòng bảng đầu tiên có khu <= arenathreshold (dòng cuối 2e9 nên không bao giờ hụt). */
    function rowOf(rows, a) {
        for (var i = 0; i < rows.length; i++) if (a <= rows[i].th) return i;
        return rows.length - 1;
    }
    function pick(arr, rng) { return arr[R.randInt(rng, 0, arr.length)]; }

    /**
     * SetupNextBattleRank: đảo đối thủ br = hạng - 1 (hạng 1: Random(0, 5) + 1); dòng số liệu No11 (đảo 10) / No2 / No1,
     * đảo 3..9 = Lerp(No2, No11, (br - 2) / 8) từng số; t = (khu - mốc trước) / (mốc - mốc trước) (dòng 0: mốc trước 1);
     * số quái / sức = RoundToInt(Lerp), thời lượng lượt = Lerp, số nét / độ khó = RoundToInt; tổng gem ngày = RoundToInt(
     * Lerp(gem)); đội = con chính đảo br + (số quái - 1) con phụ Random(0, số phụ + 1) (ra ngoài mảng = thêm con chính).
     */
    function setupNext(t, rng) {
        var br = t.r === 1 ? R.randInt(rng, 0, 5) + 1 : t.r - 1;
        var rows = MHData.tour.cfg, i = rowOf(rows, t.a), row = rows[i], prev = i > 0 ? rows[i - 1].th : 1, d, j;
        if (br === 10) d = row.r11;
        else if (br === 2) d = row.r2;
        else if (br === 1) d = row.r1;
        else {
            var u = F(F(br - 2) / F(LOWEST - 3));
            d = [];
            for (j = 0; j < row.r2.length; j++) d.push(R.lerpF(row.r2[j], row.r11[j], u));
        }
        var k = F(F(t.a - prev) / F(row.th - prev));
        t.n = R.roundEven(R.lerpF(d[0], d[1], k));
        t.pw = R.roundEven(R.lerpF(d[2], d[3], k));
        t.dur = R.lerpF(d[4], d[5], k);
        t.g0 = R.roundEven(d[6]);
        t.g1 = R.roundEven(d[7]);
        t.gd = R.roundEven(d[8]);
        t.g = R.roundEven(R.lerpF(row.gem[0], row.gem[1], k));
        var main = t.m[br], subs = MHData.tour.sub[main] || [];
        t.e = [main];
        for (j = 1; j < t.n; j++) {
            var r = R.randInt(rng, 0, subs.length + 1);
            t.e.push(r < subs.length ? subs[r] : main);
        }
        return t;
    }
    /**
     * GetNewTournamentBattleInfo: khu = khu cũ + (hạng cũ 1 ? 1 : 0), hạng 11, hôm nay, tắt cờ 5; quái chính đảo 1..10 rút
     * từ No1..No10data của dòng TournamentRecomendation (No11data không dùng); rồi SetupNextBattleRank (đảo 10).
     */
    function newInfo(rng) {
        var t = { a: api.area() + (api.rank() === 1 ? 1 : 0), r: LOWEST, d: dayKey(), m: [0] };
        MHProfile.setTip('tourUp', false);
        var rec = MHData.tour.rec[rowOf(MHData.tour.rec, t.a)].r;
        for (var k = 1; k <= 10; k++) t.m.push(pick(rec[k - 1], rng));
        return setupNext(t, rng);
    }
    api._setupNext = setupNext;

    /** tournamentBattleInfo (getter): chưa có mùa thì tạo mùa khu 1 hạng 11 hôm nay và lưu. */
    api.info = function (rng) {
        var p = P();
        if (!p.tour) { p.tour = newInfo(rng || Math.random); MHProfile.save(); }
        return p.tour;
    };
    /**
     * CheckNewTournamentSeason (mỗi lần mở bản đồ): đã có mùa mà khác ngày -> mùa mới. Trả null (không đổi) hoặc
     * {promoted: hạng cũ là 1, area: khu mới} cho bảng báo.
     */
    api.checkNewSeason = function (rng) {
        var p = P();
        if (!p.tour || p.tour.d === dayKey()) return null;
        var old = p.tour.r;
        p.tour = newInfo(rng || Math.random);
        MHProfile.save();
        return { promoted: old === 1, area: p.tour.a };
    };

    /**
     * GetBattleRankReward(r): đảo ngoài 1..10 = 2 gem; còn lại RoundToInt(tổng x arenarankrewardratio[10 - r] / tổng tỉ lệ)
     * (float32).
     */
    api.reward = function (t, r) {
        if (r <= 0 || r > LOWEST - 1) return 2;
        var ratio = MHData.constants.arenarankrewardratio, sum = 0, i;
        for (i = 0; i < ratio.length; i++) sum += ratio[i];
        return R.roundEven(F(F(F(t.g) * F(ratio[10 - r])) / F(sum)));
    };

    /**
     * GetTournamentEnemySkillData: từ cấp 1, còn lên được (cấp < maxlvbytier) và sức >= ATK + HP cấp sau thì lên;
     * ATK / HP / DEF = RoundToInt(sức / (ATK + HP cấp đó) x chỉ số) (float32).
     */
    function enemySkill(id, power) {
        var max = R.maxLevel(MHData.monsters[id].tier), cur = R.skillAt(id, 1), lv = 1;
        while (lv < max) {
            var nx = R.skillAt(id, lv + 1);
            if (power < F(nx.atk + nx.hp)) break;
            cur = nx;
            lv++;
        }
        var k = F(power / F(cur.atk + cur.hp));
        return { id: id, lv: lv, power: power, atk: R.roundEven(F(k * cur.atk)), hp: R.roundEven(F(k * cur.hp)),
                 def: R.roundEven(F(k * cur.def)) };
    }
    api.enemySkill = enemySkill;
    /** enemySkillList: đội đối thủ theo thứ tự ra trận — đảo ngược (con phụ cuối ra trước, con chính ra sau cùng). */
    api.enemies = function (t) {
        var out = [];
        for (var k = t.e.length - 1; k >= 0; k--) out.push(enemySkill(t.e[k], F(F(t.pw) * F(DIST[k]))));
        return out;
    };

    /**
     * Thắng (TournamentGameoverPopupManager.Init): thưởng = đảo vừa hạ (hạng - 1, hạng 1 = 2 gem), tiêu đề "RANK n" /
     * "UNRANKED" theo hạng TRƯỚC khi lên; IncreaseTournamentRank (hạng > 1 thì -1, luôn SetupNextBattleRank, lưu); bật cờ 5.
     */
    api.win = function (rng) {
        var t = api.info(rng), rank = t.r, reward = api.reward(t, rank - 1);
        var title = rank > 1 ? 'RANK ' + (rank - 1) : 'UNRANKED';
        if (t.r > 1) t.r--;
        setupNext(t, rng || Math.random);
        MHProfile.setTip('tourUp');
        MHProfile.save();
        return { reward: reward, title: title };
    };

    /** Đảo sảnh: khu hiện = khu + 1 khi mùa lưu khác ngày và đã lên hạng 1 (báo trước lần lên khu sắp tới). */
    api.shownArea = function () {
        var a = api.area();
        return api.lastDate() !== dayKey() && api.rank() === 1 ? a + 1 : a;
    };
    api.islandText = function () { return 'MINING\n<size=135%>AREA ' + api.shownArea(); };
    /** Giây tới 24:00 tính từ đầu phút hiện tại (gốc bỏ phần giây): (23 - giờ) x 3600 + (60 - phút) x 60. */
    api.secsToReset = function () {
        var d = new Date(MHProfile.now());
        return (23 - d.getHours()) * 3600 + (60 - d.getMinutes()) * 60;
    };
    /** "RESET IN {0:D2}:{1:D2}:00": giờ = FloorToInt(t / 3600), phút = FloorToInt(t / 60 - giờ x 60) (float32). */
    api.resetText = function (t) {
        var h = Math.floor(F(F(t) / 3600)), m = Math.floor(F(F(F(t) / 60) - F(h * 60)));
        return 'RESET IN ' + p2(h) + ':' + p2(m) + ':00';
    };
    /**
     * Bộ đếm của đảo (TournamentIslandBehavior.Update): trừ dt; tụt dưới ngưỡng thì (âm: đặt lại theo đồng hồ) ghi chữ và
     * hạ ngưỡng 60 s — chữ đổi mỗi 60 s thời gian game, không bám lại đồng hồ. Trả chữ mới hoặc null; wrapped = lượt này
     * vừa đặt lại (SetupTournament: dựng lại cả chữ khu).
     */
    api.Timer = function () { this.reset(); };
    api.Timer.prototype = {
        reset: function () { this.left = this.next = api.secsToReset(); },
        update: function (dt) {
            this.wrapped = false;
            this.left = F(this.left - dt);
            if (!(this.left < this.next)) return null;
            if (this.left < 0) { this.reset(); this.wrapped = true; }
            this.next = F(this.left - 60);
            return api.resetText(this.left);
        }
    };
    return api;
})();
