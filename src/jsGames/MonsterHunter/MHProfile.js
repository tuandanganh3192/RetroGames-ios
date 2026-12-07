// FILE: src/jsGames/MonsterHunter/MHProfile.js
/**
 * MHProfile — hồ sơ lưu máy của Monster Catch và mọi phép kinh tế: gem, kẹo + cấp từng loài,
 * đội hình, mở khu/ô đội, item, tim, gem free, gói đặc biệt. ĐỢT 13 (anh 09/11/2026): không còn IAP (19 SKU giả "cộng
 * hàng ngay + toast" bỏ hẳn) — gem / item / tim / gói ưu đãi đều đổi bằng video thưởng theo hạn mức MHAdShop (trường
 * `ads`, khởi tạo lười; gói ưu đãi mở bằng claimBundle sau đủ video).
 *
 * Một khoá localStorage riêng 'mh_profile' (JSON). Kho lưu và đồng hồ cắm qua
 * MHProfile.storage / MHProfile.now để node test được (tools/mh-tests.js nhóm profile).
 */
var MHProfile = (function () {
    var KEY = 'mh_profile';
    var HEART_MAX = 15, HEART_MS = 480000;
    var _p = null;
    var api = {};

    api.storage = {
        get: function (k) { try { return cc.sys.localStorage.getItem(k); } catch (e) { return null; } },
        set: function (k, v) { try { cc.sys.localStorage.setItem(k, v); } catch (e) {} }
    };
    api.now = function () { return Date.now(); };

    function fresh() {
        return { v: 1, gems: 0, hearts: HEART_MAX, heartAt: 0, items: [1, 1, 1], area: 1, zone: 0,
                 mons: {}, team: [0, 0, 0, 0], slots: [false, true, true, false],
                 best: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], avgGem: 12,
                 starter: 0, tips: {}, sound: true, music: true,
                 bundleWin: -1, bundleIdx: 0, bundleBought: false, bundleDay: -1, bundleSeen: false,
                 msWin: -1, msList: [], msCount: [0, 0, 0], msSeen: false, daily: 7, line: 0, lines: [true, false, false],
                 breed: { res: -1, taps: 0, last: 0 }, firstDay: 0, chall: 0, sstar: [], evData: 0, evTitle: '',
                 tour: null, giftAt: 0 };
    }
    function norm(p) {
        var f = fresh(), k;
        for (k in f) if (p[k] === undefined || p[k] === null) p[k] = f[k];
        if (!(p.sstar instanceof Array)) p.sstar = [];
        while (p.best.length < 11) p.best.push(0);
        while (p.lines.length < 3) p.lines.push(false);
        // cờ 'lvupTut' (GameEventFlag 3) có sau bản đầu: hồ sơ đã từng lên cấp thì coi như đã qua tutorial lên cấp
        // (gốc: lần đầu mở LevelupPopup là bật cờ)
        if (!p.tips.lvupTut) for (k in p.mons) if (p.mons[k] && p.mons[k].lv > 1) { p.tips.lvupTut = 1; break; }
        return p;
    }
    function P() { return _p || api.load(); }
    function save() { api.storage.set(KEY, JSON.stringify(_p)); }
    function mon(id) { var m = P().mons[id]; if (!m) m = P().mons[id] = { lv: 1, candy: 0, st: 0 }; return m; }

    api.load = function () {
        var raw = api.storage.get(KEY), p = null;
        if (raw) { try { p = JSON.parse(raw); } catch (e) { p = null; } }
        _p = norm(p && typeof p === 'object' ? p : fresh());
        return _p;
    };
    api.save = function () { if (_p) save(); };
    api.reset = function () { _p = fresh(); save(); evCache = null; };
    api.data = P;

    // ---- gem ----
    api.gems = function () { return P().gems; };
    api.addGems = function (n) { P().gems = Math.max(0, P().gems + Math.floor(n)); save(); return P().gems; };
    api.spendGems = function (n) { if (P().gems < n) return false; P().gems -= n; save(); return true; };

    // ---- quái: kẹo = vừa là XP vừa là cờ "đã bắt" (ECONOMY 2.2) ----
    api.level = function (id) { var m = P().mons[id]; return m ? m.lv : 1; };
    api.candy = function (id) { var m = P().mons[id]; return m ? m.candy : 0; };
    api.state = function (id) { var m = P().mons[id]; return m ? m.st : 0; };
    api.isCaught = function (id) { var s = api.state(id); return s === 2 || s === 3; };
    api.isNew = function (id) { return api.state(id) === 2; };
    api.markSeen = function (id) { var m = mon(id); if (m.st === 0) { m.st = 1; save(); } };
    api.markSeenNew = function (id) { var m = P().mons[id]; if (m && m.st === 2) { m.st = 3; save(); } };
    /** SetPokemonCurNumOfCandies: có kẹo -> NewCaught (từng Released thì Caught). */
    api.addCandy = function (id, n) {
        var m = mon(id);
        m.candy = Math.max(0, m.candy + n);
        if (m.candy > 0 && m.st !== 2 && m.st !== 3) m.st = m.st === 4 ? 3 : 2;
        save();
        return m.candy;
    };
    api.caughtList = function () {
        var out = [], k;
        for (k in P().mons) if (api.isCaught(+k)) out.push(+k);
        return out.sort(function (a, b) { return a - b; });
    };
    api.levelUpCost = function (id) {
        var t = MHData.monsters[id].tier, lv = api.level(id), sk = MHRules.skillAt(id, lv);
        return { gems: MHRules.levelUpGems(t, lv), candy: sk ? sk.candy : 0, max: lv >= MHRules.maxLevel(t) };
    };
    /**
     * LevelupPopupManager.UpdateDatabase: trừ gem, trừ kẹo, +1 cấp. force = đường tutorial lên cấp (gốc mở LevelupPopup
     * thẳng, không qua bước soát gem của MonsterInfo): thiếu gem thì SubtractGem kẹp về 0 mà vẫn lên cấp.
     */
    api.levelUp = function (id, force) {
        if (!api.isCaught(id)) return { ok: false, why: 'locked' };
        var c = api.levelUpCost(id);
        if (c.max) return { ok: false, why: 'max', need: c };
        if (api.candy(id) < c.candy) return { ok: false, why: 'candy', need: c };
        if (!force && P().gems < c.gems) return { ok: false, why: 'gem', need: c };
        var m = mon(id);
        P().gems = Math.max(0, P().gems - c.gems); m.candy -= c.candy; m.lv++;
        P().tips.lvupTut = 1;     // LevelupPopupManager.Init: lần đầu lên cấp bật GameEventFlag 3 (hết tutorial lên cấp)
        save();
        return { ok: true, lv: m.lv, need: c };
    };
    /** CheckLevelupableMonster: chưa hết cấp và đủ kẹo lên cấp (không xét gem). */
    api.canLevelUp = function (id) {
        if (!api.isCaught(id)) return false;
        var c = api.levelUpCost(id);
        return !c.max && api.candy(id) >= c.candy;
    };
    /** DatabaseCenter.IsAbleToEvolve: có dạng sau (evoid > 0) và dạng đó đang bật. Chưa xét cấp. */
    api.hasEvolution = function (id) {
        var d = MHData.monsters[id], e = d && MHData.monsters[d.evoid];
        return !!(d && d.evoid > 0 && e && e.on);
    };
    /**
     * EvolvePopupManager.UpdateDatabase: trừ evoprice gem; dạng cũ về lv1 + 0 kẹo -> Released (rời bộ sưu tập);
     * dạng mới +1 kẹo (chưa có thì thành NewCaught, từng Released thì Caught) và nhận ô đội của dạng cũ — dạng mới
     * đã đứng ô khác thì ô cũ bỏ trống (UpdateMyTeamMember(pos, -1)).
     */
    api.evolve = function (id) {
        var d = MHData.monsters[id];
        if (!api.isCaught(id)) return { ok: false, why: 'locked' };
        if (!api.hasEvolution(id)) return { ok: false, why: 'none' };
        if (api.level(id) < d.evolv) return { ok: false, why: 'level', lv: d.evolv };
        if (P().gems < d.evoprice) return { ok: false, why: 'gem', price: d.evoprice };
        var p = P(), m = mon(id), e = mon(d.evoid), slot = p.team.indexOf(id);
        p.gems -= d.evoprice;
        m.lv = 1; m.candy = 0; m.st = 4;
        e.candy++;
        if (e.st !== 2 && e.st !== 3) e.st = e.st === 4 ? 3 : 2;
        if (slot >= 0) p.team[slot] = p.team.indexOf(d.evoid) >= 0 ? 0 : d.evoid;
        save();
        return { ok: true, id: d.evoid, price: d.evoprice, slot: slot };
    };

    // ---- đội hình: 4 ô, ô 1-2 miễn phí, ô 0 giá 200, ô 3 giá 1000 (teamposunlock) ----
    api.team = function () { return P().team.slice(); };
    api.slotOpen = function (i) { return !!P().slots[i]; };
    api.unlockSlot = function (i) {
        var price = MHRules.slotPrice(i);
        if (P().slots[i]) return { ok: true, price: 0 };
        if (P().gems < price) return { ok: false, why: 'gem', price: price };
        P().gems -= price; P().slots[i] = true; save();
        return { ok: true, price: price };
    };
    /** Đặt quái vào ô; quái đang đứng ô khác thì hai ô đổi chỗ. id 0 = bỏ trống ô. */
    api.setMember = function (slot, id) {
        var t = P().team;
        if (!P().slots[slot]) return false;
        if (id && !api.isCaught(id)) return false;
        var j = id ? t.indexOf(id) : -1;
        if (j >= 0 && j !== slot) t[j] = t[slot];
        t[slot] = id || 0;
        save();
        return true;
    };
    api.teamForBattle = function () {
        var p = P();
        return p.team.map(function (id, s) { return id && p.slots[s] ? { id: id, lv: api.level(id) } : null; });
    };
    /** Số thành viên ra trận (ô đã mở có quái) — đúng số ô khác null của teamForBattle. */
    api.teamSize = function () {
        var p = P(), n = 0;
        for (var i = 0; i < 4; i++) if (p.team[i] && p.slots[i]) n++;
        return n;
    };
    /**
     * Thêm 12/10 (anh: "nút X gỡ ở góc ô", gốc chỉ thay được quái khác): ô có quái gỡ được khi đội còn thành viên khác —
     * thành viên CUỐI không gỡ (trận cần đội; gốc CheckFirstTimePlayGame đội trống là vào lại tutorial).
     */
    api.canRemoveMember = function (slot) {
        var p = P();
        return !!(p.slots[slot] && p.team[slot]) && api.teamSize() > 1;
    };
    /** Gỡ quái ô `slot`: ô thành TRỐNG, các ô khác giữ nguyên chỗ (không dồn — đội gốc vốn có ô trống ở giữa). */
    api.removeMember = function (slot) {
        if (!api.canRemoveMember(slot)) return false;
        P().team[slot] = 0;
        save();
        return true;
    };

    // ---- khu ----
    api.areaCount = function () { return P().area; };
    api.unlockNextArea = function () {
        var z = P().area;
        if (z >= MHData.cities.length) return { ok: false, why: 'max' };
        var price = MHRules.zonePrice(z);
        if (P().gems < price) return { ok: false, why: 'gem', price: price, zone: z };
        P().gems -= price; P().area = z + 1; save();
        return { ok: true, zone: z, price: price };
    };
    /** GameTools.SetMaxUnlockedArea (mở khu bằng sao Challenge — SafariIslandBehavior.UnlockingZone): không bắn sự kiện 8. */
    api.setArea = function (n) { P().area = n; save(); };
    api.zone = function () { return Math.min(P().zone, P().area - 1); };
    api.setZone = function (z) { P().zone = z; save(); };
    api.best = function (z) { return P().best[z] || 0; };
    api.setBest = function (z, s) { if (s > (P().best[z] || 0)) { P().best[z] = s; save(); return true; } return false; };

    // ---- item (Meteor, Storm, Freezer), tim ----
    api.itemCount = function (i) { return P().items[i] || 0; };
    api.addItem = function (i, n) { P().items[i] = (P().items[i] || 0) + n; save(); };
    api.useItem = function (i) { if (!(P().items[i] > 0)) return false; P().items[i]--; save(); return true; };
    /**
     * Tim (GameTools.GetHeart): "heart" = hearts, LHEART_UPDATE = heartAt (0 = chưa ghi, đọc ra "bây giờ"). Từ 15 trở lên
     * trả số lưu; dưới 15 thì giây trôi từ heartAt (cắt về 0) dưới 481 trả số lưu, không thì + giây / 480 — chạm 15 thì
     * GHI 15, chưa chạm thì chỉ trả (không ghi). Gói mua được vượt 15.
     */
    api.hearts = function () {
        var p = P(), h = p.hearts;
        if (h >= HEART_MAX) return h;
        var s = api.heartSecs(), secs = s < 0 ? Math.ceil(s) : Math.floor(s);
        if (secs < 481) return h;
        var n = Math.floor(secs / (HEART_MS / 1000));
        if (h + n > HEART_MAX - 1) { p.hearts = HEART_MAX; save(); return HEART_MAX; }
        return h + n;
    };
    /**
     * GameTools.AddHeart(q): đọc số LƯU (không cộng phần đang hồi); đang từ 15 trở lên mà sau khi cộng dưới 15 thì
     * LHEART_UPDATE = bây giờ; ghi số lưu + q. Mua tim lúc đang hồi dở thì phần đã hồi mất luôn (gốc vậy).
     */
    api.addHearts = function (q) {
        var p = P(), raw = p.hearts;
        if (raw > HEART_MAX - 1 && raw + q < HEART_MAX) p.heartAt = api.now();
        p.hearts = raw + q;
        save();
        return p.hearts;
    };
    /** TimeSpan.TotalSeconds(bây giờ - LHEART_UPDATE); chưa ghi = 0 (HeartBar/AddHeartPopup.UpdateData đếm ngược theo nó). */
    api.heartSecs = function () { var a = P().heartAt; return a ? (api.now() - a) / 1000 : 0; };
    api.HEART_MAX = HEART_MAX;
    api.HEART_SECS = HEART_MS / 1000;
    api.HEART_COST = 5;      // GameTools.heartCostPerLevel

    // ---- Challenge: CHALLCODE = khu + DayOfYear x 16 (mặc định 0), sao từng màn survival (0..3, mặc định 0) ----
    api.challZone = function () { return (P().chall | 0) & 15; };
    api.challTime = function () { return (P().chall | 0) >> 4; };
    /** GameTools.SaveChallengeZoneIndex(timeCode, zone). */
    api.setChall = function (time, zone) { P().chall = zone + time * 16; save(); };
    api.sstar = function (i) { return (P().sstar[i] | 0) & 3; };
    /** SetSurvivalLevelStar: chỉ ghi khi sao cũ <= sao mới, hoặc forced. */
    api.setSstar = function (i, star, forced) {
        var p = P();
        if (api.sstar(i) <= star || forced) { p.sstar[i] = star & 3; save(); }
    };
    /** EventData (sự kiện quái, HandleRemoteUpdate ghi mỗi lần đảo Challenge Start) + EventTitle. */
    api.eventInt = function () { return P().evData | 0; };
    api.setEvent = function (title, data) { var p = P(); p.evTitle = title; p.evData = data; save(); };
    api.eventTitle = function () { return P().evTitle || ''; };
    api.ZONE_CHALLENGE = 2;      // GameTools.zoneIndexUnlockChallenge: mở từ khi số khu đã mở > 2
    api.TIP_DAILY = 'dailyChall';  // GameEventFlag 18: đã hiện thoại "A new Daily Challenge has started!"
    /** DateTime.DayOfYear theo giờ máy. */
    function dayOfYear(d) {
        return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 86400000) + 1;
    }
    api.dayOfYear = function () { return dayOfYear(new Date(api.now())); };
    /** MonsterEventData.GetBestMonsterId: highmonsterids[0] của dòng CUỐI có chapter = challengeId + 1, không có thì 3. */
    function bestMonster(cid) {
        var S = MHData.survival;
        for (var i = S.length - 1; i >= 0; i--) if (S[i].ch === cid + 1) return S[i].high[0];
        return 3;
    }
    var evCache = null;          // GameTools.monsterEventData (tĩnh)
    /**
     * GameTools.GetMonsterEventData: EventData < 1 -> MonsterEventData() rỗng (0 ngày) mỗi lần gọi; còn không dựng MỘT lần
     * vào biến tĩnh (chỉ RemoveEventData xoá): bit 0 forceEvent, bit 1-4 số ngày, 5-9 challengeId, từ bit 10 ngày bắt đầu
     * (DayOfYear). Giờ bắt đầu = lúc dựng lùi về 0 giờ 0 phút (GIỮ giây, mili giây); DayOfYear < 20 mà DayOfYear + 30 <
     * ngày bắt đầu thì lùi 12 tháng (sự kiện cuối năm trước); rồi cộng (ngày bắt đầu - DayOfYear) ngày.
     */
    api.monsterEvent = function () {
        var n = api.eventInt();
        if (n < 1) return { title: '', startDay: 0, dur: 0, cid: 0, force: false, high: 0, start: 0 };
        if (!evCache) {
            var sday = n >> 10, cid = (n >> 5) & 31, sd = new Date(api.now());
            sd.setHours(0, 0);
            if (dayOfYear(sd) < 20 && dayOfYear(sd) + 30 < sday) sd.setFullYear(sd.getFullYear() - 1);
            sd.setDate(sd.getDate() + (sday - dayOfYear(sd)));
            evCache = { title: api.eventTitle(), startDay: sday, dur: (n >> 1) & 15, cid: cid, force: (n & 1) === 1,
                        high: bestMonster(cid), start: sd.getTime() };
        }
        return evCache;
    };
    /** GameTools.RemoveEventData: EventData = 0, bỏ bản dựng tĩnh. */
    api.removeEvent = function () { P().evData = 0; save(); evCache = null; };
    /** MonsterEventData.HasEvent. */
    api.eventHas = function (e) { return e.dur > 0; };
    /** Số ngày (TotalDays) từ lúc bắt đầu sự kiện tới giờ; âm = chưa tới. */
    api.eventDays = function (e) { return (api.now() - e.start) / 86400000; };
    /** MonsterEventData.IsInEvent: có sự kiện; không ép thì phải mở >= 2 khu; 0 <= TotalDays < số ngày. */
    api.eventIn = function (e) {
        if (!(e.dur > 0)) return false;
        if (!e.force && api.areaCount() < api.ZONE_CHALLENGE) return false;
        var d = api.eventDays(e);
        return d >= 0 && d < e.dur;
    };
    /** GameTools.GetThemeId: challengeIdToTheme (khu 0-10 theo theme khu, 11 = sự kiện Xmas 3). */
    api.themeOf = function (zone) { return zone === 11 ? 3 : (MHData.cities[zone] ? MHData.cities[zone].theme || 0 : 0); };
    /**
     * ChallengeIslandBehavior.Init phần đổi ngày (đã mở Challenge, không trong sự kiện): CHALLCODE khác DayOfYear hôm nay
     * thì rút khu Random(0, số khu đã mở), ghi CHALLCODE, xoá sao (forced) mọi màn từ dòng ĐẦU tới dòng CUỐI của khu đó
     * (không có thì 0), tắt cờ 18 (thoại "A new Daily Challenge has started!"). Trả true nếu vừa đổi.
     */
    api.dailyChallenge = function (rng) {
        var day = api.dayOfYear();
        if (api.challTime() === day) return false;
        var z = MHRules.randInt(rng || Math.random, 0, api.areaCount()), r = api.chapterRows(z + 1), i;
        api.setChall(day, z);
        for (i = Math.max(0, r[0]); i <= Math.max(0, r[1]); i++) api.setSstar(i, 0, true);
        api.setTip(api.TIP_DAILY, false);
        return true;
    };
    /** Dòng đầu / cuối của chapter trong SurvivalLevelConfig (không có: -1 / -1). */
    api.chapterRows = function (ch) {
        var S = MHData.survival, a = -1, b = -1;
        for (var i = 0; i < S.length; i++) if (S[i].ch === ch) { if (a < 0) a = i; b = i; }
        return [a, b];
    };
    /** LevelMapPopupManager.GetMaxUnlockedLevel: từ màn đầu; màn nào trong [đầu, cuối) có sao thì màn sau nó mở. */
    api.maxUnlockedLevel = function (a, b) {
        var m = a;
        for (var i = a; i < b; i++) if (api.sstar(i) > 0) m = i + 1;
        return m;
    };
    /**
     * DatabaseCenter.GetZoneLevelData(s, e): từ dòng ĐẦU của khu s tới dòng CUỐI của khu e (không có thì 0); số màn =
     * cuối - đầu + 1; sao cộng dồn từ màn đầu tới màn 0 sao đầu tiên.
     */
    api.zoneLevelData = function (s, e) {
        var S = MHData.survival, a = 0, b = 0, i, stars = 0;
        for (i = 0; i < S.length; i++) if (S[i].ch - 1 === s) { a = i; break; }
        for (i = S.length - 1; i >= 0; i--) if (S[i].ch - 1 === e) { b = i; break; }
        for (i = a; i <= b; i++) { var k = api.sstar(i); if (!k) break; stars += k; }
        return { num: b - a + 1, stars: stars };
    };

    // ---- quảng cáo: gốc trần adslimit (16) lượt/ngày, trừ lúc BẤM nút (ECONOMY 529-581). Anh bỏ trần 10/10 (Battle
    //      Match gốc cũng không có): chỉ còn điều kiện có sẵn video. Giữ hai hàm để chỗ gọi không đổi ----
    api.adsLeft = function () { return Infinity; };
    api.useAd = function () { return true; };
    // ---- rương quà trong trận (thêm 10/10, theo MatchInGameGiftManager của Battle Match): mốc lần hiện / nhận gần nhất ----
    api.giftAt = function () { return P().giftAt || 0; };
    api.setGiftAt = function (t) { P().giftAt = t; save(); };
    // ---- gem free (đợt 13: hạn mức + hồi 3 phút + bonus lượt 4 / 8 nằm ở MHAdShop khoá 'gem'; các hàm này giữ tên cũ cho
    //      chỗ gọi: đảo gem tab BATTLE, thẻ FREE GEMS Shop, BuyGemPopup) ----
    /** Gem của video kế tiếp (có bonus nếu tới lượt). */
    api.freeGemAmount = function () { return MHAdShop.nextGem(); };
    api.freeGemWait = function () { return MHAdShop.wait('gem'); };
    /** Video xem hết: trừ một lượt, cộng gem của lượt đó, bắt đầu hồi. Trả số gem (0 nếu hết lượt). */
    api.takeFreeGem = function () {
        var n = MHAdShop.nextGem();
        if (!MHAdShop.use('gem')) return 0;
        P().gems += n; save();
        return n;
    };
    /** AdsShopItemManager.FinishWatchAds khi bỏ ngang video: vẫn bắt đầu hồi, không trừ lượt, không có gem. */
    api.endFreeGem = function () { MHAdShop.cancel('gem'); };
    /** GameTools.SetAverageGem: q < 12 bỏ qua; q < avg -> 0,7avg + 0,3q; ngược lại trung bình. */
    api.noteRunGems = function (q) {
        var p = P();
        if (q < 12) return;
        p.avgGem = q < p.avgGem ? 0.7 * p.avgGem + 0.3 * q : (p.avgGem + q) / 2;
        save();
    };

    // ---- shop quái (MonsterSectionScrollElement.GetMonsterList): 3 ô đổi mỗi khung 8 giờ máy (00/08/16); khung mới thì
    //      ghi khung, xoá đếm lượt mua từng ô (giá về mức đầu), tắt cờ 1 "đã xem cửa hàng quái", rồi rút lại theo số khu
    //      đã mở (gốc từ 8 khu ném lỗi, giữ danh sách cũ — đã sửa, xem MHRules.rollMonsterShop) ----
    api.mshop = function (rng) {
        var p = P(), w = MHRules.shopWindow(api.now()), old = p.msList && p.msList.length === 3;
        if (p.msWin !== w.key || !old) {
            p.msWin = w.key; p.msCount = [0, 0, 0]; p.msSeen = false;
            p.msList = MHRules.rollMonsterShop(p.area, rng || Math.random);
            save();
        }
        return { list: p.msList.slice(), endsIn: w.end - api.now(), key: w.key };
    };
    /** Giá loài `id` ở ô `slot`: theo số lần đã mua ở ô đó trong khung (GetMonsterPrice(tier, slot)). */
    api.mshopPrice = function (id, slot) { return MHRules.monsterPrice(MHData.monsters[id].tier, P().msCount[slot] || 0); };
    /** BuyMonsterPopupManager.OnClickBuy: đủ gem thì trừ giá, +1 kẹo (chưa bắt -> NewCaught), +1 lượt mua của ô. */
    api.mshopBuy = function (id, slot) {
        var p = P(), price = api.mshopPrice(id, slot);
        if (p.gems < price) return { ok: false, why: 'gem', price: price };
        p.gems -= price;
        p.msCount[slot] = (p.msCount[slot] || 0) + 1;
        api.addCandy(id, 1);
        return { ok: true, price: price };
    };

    // ---- chấm đỏ tab Shop (ShopTabManager.redDotNoti): hiện khi cờ 1 (đã xem shop quái của khung) hoặc cờ 4 (đã xem gói
    //      ưu đãi trong ngày) đang tắt; vào tab Shop từ tab khác thì bật cả hai ----
    api.shopDotOn = function () { api.mshop(); api.bundle(); var p = P(); return !p.msSeen || !p.bundleSeen; };
    api.markShopSeen = function () {
        var p = P();
        if (!p.msSeen || !p.bundleSeen) { p.msSeen = true; p.bundleSeen = true; save(); }
    };

    // ---- gói đặc biệt: một gói ngẫu nhiên mỗi khung 8 giờ máy (cùng khung shop quái), mua được một lần ----
    api.bundle = function (rng) {
        var p = P(), w = MHRules.shopWindow(api.now());
        if (p.bundleWin !== w.key) {
            p.bundleWin = w.key; p.bundleIdx = MHRules.randInt(rng || Math.random, 0, MHData.bundles.length);
            p.bundleBought = false; save();
        }
        // SpecialOfferScrollElement.Init: gói đang bán mà ngày (DayOfYear) khác LASTDAY_OFFERBUNDLE -> tắt cờ 4
        if (!p.bundleBought && p.bundleDay !== w.doy) { p.bundleDay = w.doy; p.bundleSeen = false; save(); }
        return { idx: p.bundleIdx, cfg: MHData.bundles[p.bundleIdx], bought: p.bundleBought, key: w.key,
                 endsIn: w.end - api.now() };
    };
    /** gem của gói: gốc floor(gem gói gem x 0,75 / 100) x 100 (900 / 1800 / 4800); đợt 13 túi nhỏ MHRules.ADSHOP.bundle.gems (100 / 200 / 400). */
    api.bundleGems = function (cfg) { return MHAdShop.bundleGems(cfg); };
    /** BundleShopItemManager.GetRewardData: danh sách bóng thưởng của gói (kẹo quái theo khu đã mở + túi gem). */
    api.bundleRewards = function (cfg, rng) { return MHRules.bundleRewards(cfg, P().area, api.bundleGems(cfg), rng || Math.random); };
    /**
     * Đợt 13: xem đủ ADSHOP.bundle.n video trong khung -> mở gói (thay IAP sku 7-9): bật cờ đã mua, trả {rewards} = bóng thưởng
     * cộng từng bóng lúc mở (MHRewardBall), như OnPurchaseSuccessfull gốc. Đã mua trong khung thì null.
     */
    api.claimBundle = function (rng) {
        var b = api.bundle(rng);
        if (b.bought) return null;
        var got = { rewards: api.bundleRewards(b.cfg, rng), cfg: b.cfg };
        P().bundleBought = true;
        save();
        return got;
    };

    // ---- Line shop (LineShopItemManager): vệt vẽ 0 Water (có sẵn), 1 Grass (cờ 13), 2 Fire (cờ 14); CLINECODE mặc định 0 ----
    api.lineCode = function () { var p = P(), k = p.line | 0; return k >= 0 && k < 3 && api.lineBought(k) ? k : 0; };
    api.lineBought = function (k) { return k === 0 || !!P().lines[k]; };
    api.linePrice = function (k) { return MHData.constants.lineprice[k]; };
    /**
     * OnLineItemclicked: đang dùng -> không làm gì; đã mua -> chọn; chưa mua mà thiếu gem -> {why: 'gem'} (popup hết gem tầng 1);
     * đủ -> bật cờ, trừ gem, chọn luôn (OnItemSelected -> SetCurLineCode).
     */
    api.lineClick = function (k) {
        var p = P(), price = 0, bought = false;
        if (api.lineBought(k)) {
            if (api.lineCode() === k) return { ok: false, why: 'cur' };
        } else {
            price = api.linePrice(k);
            if (p.gems < price) return { ok: false, why: 'gem', price: price };
            p.lines[k] = true;
            p.gems -= price;
            bought = true;
        }
        p.line = k;
        save();
        return { ok: true, price: price, bought: bought };
    };

    // ---- ấp trứng (BreedTabManager): res = BREEDRESULT (cao x 1000 + thấp, -1 = chưa có mùa), taps = TAPCOUNT,
    //      last = LASTTIME_FHATCH (ms máy, 0 = chưa ghi -> ReadTimestamp trả "bây giờ"), cờ 11 BoostHatchChance = tips.boostHatch ----
    api.breed = function () { var b = P().breed; return { res: b.res, taps: b.taps, last: b.last }; };
    /** CreateNewHatchSeason: TAPCOUNT 0, LASTTIME_FHATCH = bây giờ, tắt cờ 11, ghi cặp mới. */
    api.newBreedSeason = function (res) {
        var p = P();
        p.breed = { res: res, taps: 0, last: api.now() };
        delete p.tips.boostHatch;
        save();
    };
    api.setBreedTaps = function (n) { P().breed.taps = n; save(); };
    /** Cheat gói test (popup CHEAT "HATCH IN 10s"): dời LASTTIME_FHATCH để mùa đang ấp nở sớm (MHBreed.Model.cheatHatch). */
    api.setBreedLast = function (ms) { P().breed.last = ms; save(); };
    api.boostHatch = function () { return !!P().tips.boostHatch; };
    api.setBoostHatch = function () { P().tips.boostHatch = 1; save(); };

    // ---- quà ngày (StartSceneManager.CheckDailyReward): DAILY_REWARD_CODE = số ngày nhận (1..7) + DayOfYear x 10, mặc định 7.
    //      Mỗi lần vào sảnh: DayOfYear khác mã thì sang ngày kế (quá 7 về 1), ghi mã TRƯỚC khi mở popup. Giờ máy (bản gốc dùng
    //      UnbiasedTime chống chỉnh giờ — clone không có) ----
    /** Trả số ngày quà phải mở (1..7) và ghi mã; 0 = hôm nay đã nhận. */
    api.dailyCheck = function () {
        var p = P(), doy = MHRules.shopWindow(api.now()).doy, code = +p.daily || 0;
        if (Math.floor(code / 10) === doy) return 0;
        var n = code % 10 + 1;
        if (n > 7) n = 1;
        p.daily = n + doy * 10;
        save();
        return n;
    };
    /** RewardBallManager.UpdateDatabase: cộng phần thưởng một bóng {t, q, id} (MHRules: t 0 kẹo, 1-2 gem, 4 item, 5 tim). */
    /** Cheat gói test (MHSettingTab): quái đang bật mà chưa bắt thì thành đã bắt (1 kẹo, không gắn NEW). Trả số quái vừa mở. */
    api.cheatUnlockAll = function () {
        var n = 0, k;
        for (k in MHData.monsters) {
            var d = MHData.monsters[k];
            if (!d || !d.on || api.isCaught(+k)) continue;
            var m = mon(+k);
            m.candy = Math.max(1, m.candy);
            m.st = 3;
            n++;
        }
        if (n) save();
        return n;
    };
    api.grant = function (r) {
        switch (r.t) {
        case 0: api.addCandy(r.id, r.q); break;
        case 1: case 2: api.addGems(r.q); break;
        case 4: api.addItem(r.id, r.q); break;
        case 5: api.addHearts(r.q); break;
        }
    };

    // ---- IAP: api.buy(sku) (19 SKU giả, cộng hàng ngay) BỎ ở đợt 13 — gem: takeFreeGem, item: addItem qua video (MHLobbyPopups.
    //      watchFor), tim: addHearts, gói: claimBundle ----

    // ---- ngày chơi: FIRSTDAY + cờ 16 (firstDay 0 = chưa ghi) ----
    /** GameTools.SetFirstDay: OpenningPoppupManager.CheckFirstTimePlayGame gọi khi đội trống, trước khi vào TutorialScene. */
    api.setFirstDay = function () { P().firstDay = api.now(); save(); };
    /** GetNumOfDaySinceStart: chưa ghi thì ghi bây giờ; trả TimeSpan.Days của (bây giờ - FIRSTDAY), cắt về phía 0. */
    api.daysSinceStart = function () {
        if (!P().firstDay) api.setFirstDay();
        var d = (api.now() - P().firstDay) / 86400000;
        return d < 0 ? Math.ceil(d) : Math.floor(d);
    };
    /** GameTools.voteGamePopupFlag: biến tĩnh, không lưu (mở lại app là tắt). Bật khi trận phá kỷ lục trên 79 điểm. */
    var _vote = false;
    api.voteFlag = function (v) { if (v !== undefined) _vote = !!v; return _vote; };

    // ---- khởi đầu, gợi ý, cài đặt ----
    api.starter = function () { return P().starter; };
    /** TutorialScene: quái khởi đầu nhận 1 kẹo, thành Caught, vào ô đội số 1. */
    api.chooseStarter = function (id) {
        var p = P();
        p.starter = id; api.addCandy(id, 1);
        p.team = [0, 0, 0, 0]; p.team[1] = id;
        save();
    };
    /** Booster "No cooldown" mua ở ZoneInfo (cờ HaveNoCooldownItem gốc): dùng một lần ở trận kế tiếp. */
    api.noCooldown = function () { return !!P().ncd; };
    api.setNoCooldown = function (b) { P().ncd = !!b; save(); };
    api.tip = function (name) { return !!P().tips[name]; };
    /** Cờ GameEventFlag (lưu trong tips): on false = tắt cờ. */
    api.setTip = function (name, on) {
        if (on === false) { if (!P().tips[name]) return; delete P().tips[name]; }
        else P().tips[name] = 1;
        save();
    };
    api.sound = function () { return P().sound !== false; };
    api.setSound = function (b) { P().sound = !!b; save(); };
    api.music = function () { return P().music !== false; };
    api.setMusic = function (b) { P().music = !!b; save(); };

    return api;
})();
