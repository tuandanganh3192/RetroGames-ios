// FILE: src/jsGames/BattleMatch/BMProfile.js
/**
 * BMProfile — hồ sơ lưu máy của Battle Match. Một khoá localStorage riêng 'bm_profile' (JSON) thay cho các khoá
 * ObscuredPrefs / PlayerPrefs của bản gốc (tên khoá ở GameTools .cctor 0x34D9B0, ghi kèm từng trường dưới đây).
 * Kho lưu và đồng hồ cắm qua BMProfile.storage / BMProfile.now để node test được (tools/bm-tests.js nhóm profile).
 *
 * Đã có: khung hồ sơ, lần đầu chơi, gem / vàng / item / tim / EXP / quái / đội / pokedex / cờ, tắt tiếng;
 * M3: sao màn + tổng sao, màn / khu đã mở, cửa sổ làm mới màn, quota chìa theo ngày, mã quà ngày, park (int đóng
 * gói y gốc), mốc thời gian special offer / đảo gem / rương quà trong trận. Luật dùng các khoá này ở BMEconomy.
 * Thời gian: BMProfile.now() là ms; DateTime.Now của gốc -> new Date(now) theo giờ máy.
 */
var BMProfile = (function () {
    var KEY = 'bm_profile';
    var _p = null;
    var api = {};
    var DAY = 86400000, HOUR = 3600000, MIN = 60000;

    // ItemTextEnum: đá 1-16, Key 17, decor 22-29, item trận 33-35 (GameTools.AddItemQuantity 0x34AA40)
    api.KEY_ITEM = 17;
    api.METEOR = 33; api.FREEZER = 34; api.REVIVE = 35;
    // PokemonStateInPkdex
    api.UNAVAILABLE = 0; api.SEEN = 1; api.NEW_CAUGHT = 2; api.CAUGHT = 3; api.RELEASED = 4;
    // GameEventFlag dùng tới (đủ bảng ở spec / ECONOMY 8.3): FirstPurchaseFlag 6, BoughtSpecialOffer 8, FirstDay 10
    api.FLAG_FIRST_PURCHASE = 6; api.FLAG_BOUGHT_OFFER = 8; api.FLAG_FIRST_DAY = 10;
    // GameTools .cctor 0x34D9B0: maxNumOfTeamMember 5, maxDailyDays 5, numOfLevelPerRefreshIndex 31
    api.MAX_TEAM = 5; api.MAX_DAILY_DAYS = 5; api.LV_PER_REFRESH_KEY = 31;
    // parkNum{i}: sao 3 bit | trạng thái 1 | bonusCoin 12 | số lần thu 3 | số quái park (bit 19+)
    var PK_STATE_BIT = 3, PK_BONUS_SH = 4, PK_BONUS_MASK = 4095, PK_COL_SH = 16, PK_COL_MASK = 7, PK_MON_SH = 19;
    api.PARK_MON_MAX = 4095;   // (1 << (31 - 19)) - 1

    api.storage = {
        get: function (k) { try { return cc.sys.localStorage.getItem(k); } catch (e) { return null; } },
        set: function (k, v) { try { cc.sys.localStorage.setItem(k, v); } catch (e) {} }
    };
    api.now = function () { return Date.now(); };

    function fresh() {
        return { v: 1,
                 gem: 0,                    // GEM
                 gold: 50,                  // LOGD (GetGold 0x3453FC: mặc định 50)
                 exp: 0, xpLv: 1,           // exp, ExpLv (GetExpLevel 0x345714: mặc định 1)
                 heart: null, heartTs: 0,   // heart (null = chưa ghi: GetHeart ghi max), HEARDLTIME
                 items: {},                 // mItem{n}
                 mons: {},                  // CANDYOF_{id}: { star, lv, tok }; chưa ghi thì mặc định theo basetype
                 dex: {},                   // MY_PKDEX_{k}: trạng thái pokedex theo id
                 team: [0, 0, 0, 0, 0],     // MY_TEAM_MEM_{0..4} (0 = trống)
                 flags: 0,                  // GAMEFLAG (bitmask GameEventFlag)
                 firstDay: 0,               // FIRSTDAY
                 mute: false,               // IS_MUTE (PlayerPrefs thường)
                 matLv: 0,                  // maxMatLv (GetMaxUnlockedMatchLevelIndex 0x347D0C: mặc định 0)
                 lvStar: {},                // MLPREF{li/15} (2 bit/màn) -> { li: sao }
                 totStar: 0,                // totalMaStar
                 area: 1,                   // MAXAREA (GetMaxUnlockedArea 0x347E7C: mặc định 1)
                 lastLv: null,              // LASTPLAYEDINDEX (PlayerPrefs; null = chưa ghi)
                 refT: 0,                   // REFRETIME (ms; 0 = chưa ghi, như ReadTimestamp 0x33A530)
                 refBits: [],               // LVREFRE{li/31}: bit (li % 31)
                 kDay: -1,                  // kQuotaDay (mặc định -1)
                 keyLeft: 0,                // keyleft (mặc định 0)
                 dCode: null,               // dailyCode (null = chưa ghi -> maxDailyDays)
                 parks: {},                 // parkNum{i}: int32 đóng gói (chưa ghi = 1)
                 parkT: {},                 // parkColT{i} (ms)
                 maxPark: 0,                // maxPark
                 offCode: 0,                // SOFFER_TIMECODE
                 offBundle: 0,              // LAST_BUNDLEID
                 offT: 0,                   // LASTTIME_OFFER_BUNDLE (ms)
                 gemAdT: 0,                 // LASTTIME_OFFER_GEMADS (ms)
                 giftT: 0,                  // LIngameG (ms)
                 interT: 0 };               // LAST_INTER_TIME (ms; gốc chỉ đọc, không chỗ nào ghi)
    }
    function norm(p) {
        var f = fresh(), k;
        for (k in f) if (p[k] === undefined || p[k] === null) p[k] = f[k];
        while (p.team.length < 5) p.team.push(0);
        return p;
    }
    function P() { return _p || api.load(); }
    function save() { api.storage.set(KEY, JSON.stringify(_p)); }
    /** GameTools.ReadTimestamp 0x33A530: khoá chưa ghi (giá trị 0) -> mặc định của người gọi. */
    function ts(v, def) { return v ? v : def; }

    api.load = function () {
        var raw = api.storage.get(KEY), p = null;
        if (raw) { try { p = JSON.parse(raw); } catch (e) { p = null; } }
        _p = norm(p && typeof p === 'object' ? p : fresh());
        return _p;
    };
    api.save = function () { if (_p) save(); };
    api.reset = function () { _p = fresh(); save(); };
    api.data = P;

    // ---- gem: AddSmallNumOfGem cộng; SubtractGem kẹp về 0, không soát đủ (UI soát trước) ----
    api.gem = function () { return P().gem; };
    api.addGem = function (n) { P().gem += Math.floor(n); save(); return P().gem; };
    api.subGem = function (n) { P().gem = Math.max(0, P().gem - Math.floor(n)); save(); return P().gem; };
    api.gold = function () { return P().gold; };
    /** AddGold 0x3454C8: vàng sau khi cộng < 0 thì phần thiếu trả bằng gem CeilToInt(|thiếu| x 0,06f) (float32), vàng về 0. */
    api.goldGemCost = function (shortfall) {
        return Math.ceil(Math.fround(Math.fround(Math.abs(shortfall)) * Math.fround(0.06)));
    };
    api.addGold = function (n) {
        var p = P(), g = p.gold + n;
        if (g < 0) { p.gem -= api.goldGemCost(g); g = 0; }
        p.gold = g;
        save();
        return g;
    };

    // ---- EXP / cấp người chơi: cần 75 x cấp (GetTargetExp 0x345904) ----
    api.exp = function () { return P().exp; };
    api.xpLevel = function () { return P().xpLv; };
    api.targetExp = function () { return BMData.mc.expreqinc * P().xpLv; };
    api.addExp = function (n) { P().exp += n; save(); return P().exp; };
    /**
     * XpLevelupPopupManager coroutine 0x2995DC: mốc tính TRƯỚC khi lên cấp; cấp +1; exp -= mốc (giữ dư); tim (đã hồi)
     * dưới max mới thì AddHeart(max - tim); +1 chìa (mItem17); +gemrewardxplvup gem.
     */
    api.xpLevelUp = function () {
        var p = P(), target = api.targetExp(), cur, max;
        p.xpLv += 1;
        p.exp -= target;
        cur = api.heart(); max = api.maxHeart();
        if (cur < max) api.addHeart(max - cur);
        p.items[api.KEY_ITEM] = (p.items[api.KEY_ITEM] || 0) + 1;
        p.gem += BMData.mc.gemrewardxplvup;
        save();
        return p.xpLv;
    };

    // ---- tim: giá trị thô 'heart' + mốc HEARDLTIME; max = baseheart + cấp - 1 (GetMaxHeart 0x345A9C) ----
    api.maxHeart = function () { return BMData.mc.baseheart + P().xpLv - 1; };
    /**
     * GetHeart 0x345B6C: chưa ghi -> ghi max. Thô < max: s = (int) số GIÂY từ mốc (TotalSeconds, ECONOMY lưu ý 1);
     * s > 480 thì cộng (int)(s / 480), chạm max thì ghi thô = max. Phần hồi chưa chạm max KHÔNG ghi, mốc không đổi.
     * Thô >= max (mua tim vượt max) thì không hồi.
     */
    api.heart = function () {
        var p = P(), max = api.maxHeart(), h = p.heart, rec = BMData.mc.heartrecoinsec, s, k;
        if (h === null || h === undefined) { p.heart = max; save(); return max; }
        if (h < max) {
            s = Math.trunc((api.now() - (p.heartTs || api.now())) / 1000);
            if (rec < s) {
                k = Math.floor(s / rec);
                if (max <= k + h) { k = max - h; p.heart = max; save(); }
                h = k + h;
            }
        }
        return h;
    };
    /** Giây từ mốc HEARDLTIME (thanh tim đếm ngược tới tim kế). */
    api.heartSecs = function () { var t = P().heartTs; return t ? (api.now() - t) / 1000 : 0; };
    /** AddHeart 0x345F00: đọc thô (chưa ghi = 0); thô >= max mà thô + q < max thì mốc = bây giờ; thô += q, không kẹp. */
    api.addHeart = function (q) {
        var p = P(), raw = (p.heart === null || p.heart === undefined) ? 0 : p.heart, max = api.maxHeart();
        if (max <= raw && raw + q < max) p.heartTs = api.now();
        p.heart = raw + q;
        save();
        return p.heart;
    };

    // ---- item: AddMatchItemQuantity kẹp về 0 ----
    api.item = function (n) { return P().items[n] || 0; };
    api.addItem = function (n, q) { P().items[n] = Math.max(0, api.item(n) + q); save(); return P().items[n]; };

    // ---- cờ GameEventFlag: bit (flag & 31) của GAMEFLAG ----
    api.flag = function (f) { return (P().flags & (1 << (f & 31))) !== 0; };
    api.setFlag = function (f, on) {
        var b = 1 << (f & 31);
        P().flags = on ? (P().flags | b) : (P().flags & ~b);
        save();
    };

    // ---- quái: CANDYOF_{id}; GetDefaultLevelAndStar 0x31C7FC: sao = minstar basetype, lv = (sao - 1) * 20, tối thiểu 1 ----
    function defStar(id) { var m = BMData.match[id]; return m ? BMData.basetypes[m.bt].min : 1; }
    function mon(id) {
        var m = P().mons[id];
        if (!m) {
            var s = defStar(id);
            m = P().mons[id] = { star: s, lv: Math.max(1, (s - 1) * BMData.mc.maxlevelperstar), tok: 0 };
        }
        return m;
    }
    api.star = function (id) { var m = P().mons[id]; return m ? m.star : defStar(id); };
    api.level = function (id) { var m = P().mons[id]; return m ? m.lv : Math.max(1, (defStar(id) - 1) * BMData.mc.maxlevelperstar); };
    api.tokens = function (id) { var m = P().mons[id]; return m ? m.tok : 0; };
    /** AddCandies 0x34505C (gốc không kẹp; mọi lối gọi của gốc chỉ trừ tối đa số đang có nên kẹp 0 không đổi kết quả). */
    api.addTokens = function (id, n) { var m = mon(id); m.tok = Math.max(0, m.tok + n); save(); return m.tok; };
    /** SetPokemonLevel 0x344B30: thay 7 bit level, sao + token giữ nguyên (khoá chưa ghi thì gán mặc định trước). */
    api.setLevel = function (id, lv) { mon(id).lv = lv; save(); };
    /** SetPokemonStar 0x3448A4: thay 3 bit sao. */
    api.setStar = function (id, s) { mon(id).star = s; save(); };

    // ---- pokedex (AddToPokedex ghi đè trạng thái) + đội ----
    api.dexState = function (id) { return P().dex[id] || 0; };
    api.setDex = function (id, st) { P().dex[id] = st; save(); };
    /** IsCaught 0x3434E0 / 0x344128: (trạng thái | 1) == 3, tức NewCaught hoặc Caught. */
    api.isCaught = function (id) { return (api.dexState(id) | 1) === 3; };
    api.team = function () { return P().team.slice(); };
    /** Ghi thẳng một ô đội (không soát gì). Lối của gốc là updateTeam. */
    api.setTeam = function (pos, id) { P().team[pos] = id; save(); };
    /** GetNumberOfMyTeamMember 0x3431B0: đếm ô có id > 0. */
    api.teamCount = function () {
        var t = P().team, i, n = 0;
        for (i = 0; i < api.MAX_TEAM; i++) if (t[i] > 0) n++;
        return n;
    };
    /** UpdateMyTeamMember 0x34335C: id > 0 mà chưa Caught thì KHÔNG ghi (trả false); id 0 = bỏ khỏi ô. */
    api.updateTeam = function (pos, id) {
        if (id > 0 && !api.isCaught(id)) return false;
        P().team[pos] = id;
        save();
        return true;
    };

    /** SetFirstDay 0x34AE2C: cờ 10, FIRSTDAY = bây giờ, +10 gem, Meteor 1, Freezer 2, Revive 2. */
    api.setFirstDay = function () {
        var p = P();
        p.flags |= 1 << api.FLAG_FIRST_DAY;
        p.firstDay = api.now();
        p.gem += 10;
        p.items[api.METEOR] = (p.items[api.METEOR] || 0) + 1;
        p.items[api.FREEZER] = (p.items[api.FREEZER] || 0) + 2;
        p.items[api.REVIVE] = (p.items[api.REVIVE] || 0) + 2;
        save();
    };
    /**
     * OpenningPoppupManager.CheckFirstTimePlayGame 0x2EB108: đội 5 ô đều trống -> Budlemon(1) / Lilfire(4) / Bubblin(7)
     * vào Caught + ô 0-2, rồi SetFirstDay 0x34AE2C: cờ 10, FIRSTDAY = bây giờ, +10 gem, Meteor 1, Freezer 2, Revive 2.
     * Vàng 50 và tim đầy là giá trị mặc định của khoá, không cộng. Trả về true nếu vừa tạo hồ sơ lần đầu.
     */
    api.firstRun = function () {
        var p = P(), i, ids = [1, 4, 7];
        for (i = 0; i < p.team.length; i++) if (p.team[i] >= 1) return false;
        for (i = 0; i < ids.length; i++) { p.dex[ids[i]] = api.CAUGHT; p.team[i] = ids[i]; }
        api.setFirstDay();
        return true;
    };
    /**
     * GetNumOfDaySinceStart 0x34AF90: chưa có cờ 10 thì gọi SetFirstDay trước (kể cả phần quà); trả về
     * TimeSpan.Days(bây giờ - FIRSTDAY) = số ngày nguyên, cắt về 0 (call 0x34b15c -> 0xcbf64c chia 864e9 tick).
     */
    api.daysSinceStart = function () {
        if (!api.flag(api.FLAG_FIRST_DAY)) api.setFirstDay();
        return Math.trunc((api.now() - P().firstDay) / DAY);
    };
    /**
     * GetPercentageBasedOnUser 0x34BE6C (tỉ lệ interstitial): maxMatLv < 4 -> 0; đã nạp (cờ 6) -> purchase;
     * số ngày từ lần đầu < 3 -> firstDays; còn lại -> free. Gốc gọi (35, 10, 90) sau trận, (30, 0, 95) sau quick loot.
     */
    api.adPercent = function (firstDays, purchase, free) {
        if (api.maxLevelIndex() < 4) return 0;
        if (api.flag(api.FLAG_FIRST_PURCHASE)) return purchase;
        return api.daysSinceStart() < 3 ? firstDays : free;
    };
    /** DateTime.DayOfYear (0x740b1c -> GetDatePart(1)) của BMProfile.now() theo giờ máy. */
    api.dayOfYear = function () {
        var d = new Date(api.now()), y = d.getFullYear();
        return Math.round((new Date(y, d.getMonth(), d.getDate()) - new Date(y, 0, 1)) / DAY) + 1;
    };

    // ---- màn: sao từng màn, tổng sao, màn / khu đã mở ----
    api.maxLevelIndex = function () { return P().matLv; };
    /** SetMaxUnlockedMatchLevelIndex 0x347DA0: chỉ ghi khi lớn hơn giá trị đang có. */
    api.setMaxLevelIndex = function (li) { if (P().matLv < li) { P().matLv = li; save(); } };
    /** GetMatchLevelStar 0x343E48: 2 bit của màn trong MLPREF{li/15}, chưa ghi = 0. */
    api.levelStar = function (li) { return P().lvStar[li] || 0; };
    /** SetMatchLevelStar 0x343C2C: chỉ ghi khi sao mới > sao cũ, và tự gọi AddMatchTotalLevelStar(mới - cũ). */
    api.setLevelStar = function (li, s) {
        var old = api.levelStar(li);
        if (old < s) { P().lvStar[li] = s; api.addTotalStars(s - old); save(); }
    };
    /** GetMatchTotalLevelStar 0x344094 (mặc định 0) / AddMatchTotalLevelStar 0x343FC8 (cộng thẳng). */
    api.totalStars = function () { return P().totStar; };
    api.addTotalStars = function (n) { P().totStar += n; save(); return P().totStar; };
    api.maxArea = function () { return P().area; };
    /** SetMaxUnlockedArea 0x347F48: chỉ ghi khi lớn hơn. */
    api.setMaxArea = function (a) { if (P().area < a) { P().area = a; save(); } };
    /** GetMaxAvailalbeArea 0x348050: chapter của màn cuối MatchLevelConfig (= 3). */
    api.maxAvailableArea = function () { var L = BMData.levels; return L[L.length - 1].ch; };
    /** GetLastPlayedLevelIndex 0x34A4A0 (PlayerPrefs, chưa ghi -> tham số def) / SetLastPlayedLevelIndex 0x34A50C. */
    api.lastPlayed = function (def) { var v = P().lastLv; return v === null || v === undefined ? def : v; };
    api.setLastPlayed = function (li) { P().lastLv = li; save(); };

    // ---- làm mới màn: một đồng hồ chung REFRETIME + bit từng màn LVREFRE{li/31}; ngưỡng levelrefreshdelayhour (4) GIỜ ----
    function refKey(li) { return (li / api.LV_PER_REFRESH_KEY) | 0; }
    function refBit(li) { return 1 << (li % api.LV_PER_REFRESH_KEY); }
    function refHours(def) { return (api.now() - ts(P().refT, def)) / HOUR; }   // TimeSpan.TotalHours (0xcbf8d0)
    /** ResetAllRefreshLevel 0x34C3F0: xoá LVREFRE0..ceil(79/31)-1, KHÔNG ghi REFRETIME. */
    api.resetAllRefresh = function () {
        var p = P(), n = Math.ceil(BMData.levels.length / api.LV_PER_REFRESH_KEY), k;
        for (k = 0; k < n; k++) p.refBits[k] = 0;
        save();
    };
    /** SetStartRefreshLevel 0x34BF9C: REFRETIME (mặc định bây giờ - 3 ngày) đã >= 4 giờ -> xoá hết bit, REFRETIME = bây giờ; rồi bật bit màn. */
    api.startRefresh = function (li) {
        var p = P(), k = refKey(li);
        if (BMData.mc.levelrefreshdelayhour <= refHours(api.now() - 3 * DAY)) { api.resetAllRefresh(); p.refT = api.now(); }
        p.refBits[k] = (p.refBits[k] || 0) | refBit(li);
        save();
    };
    /** IsRefreshingLevel 0x34C608: bit tắt -> false; bit bật mà REFRETIME (mặc định bây giờ - 1 ngày) đã >= 4 giờ -> xoá hết bit, false. */
    api.isRefreshing = function (li) {
        if (((P().refBits[refKey(li)] || 0) & refBit(li)) <= 0) return false;
        if (BMData.mc.levelrefreshdelayhour <= refHours(api.now() - DAY)) { api.resetAllRefresh(); return false; }
        return true;
    };
    /** StopRefreshLevel 0x34C9A8: tắt bit màn (bỏ qua làm mới bằng gem). */
    api.stopRefresh = function (li) {
        var p = P(), k = refKey(li);
        p.refBits[k] = (p.refBits[k] || 0) & ~refBit(li);
        save();
    };
    /** Mốc REFRETIME cho đồng hồ đếm ngược (LevelMapPopupManager.SetFocusIsland 0x36D64C đọc với mặc định bây giờ). */
    api.refreshTime = function () { return ts(P().refT, api.now()); };

    // ---- chìa theo ngày + mã quà ngày ----
    /** GetLastDayUpdateKeyQuota 0x34B434 / Set 0x34B4C8: "kQuotaDay", mặc định -1 (DayOfYear lần đặt lại quota). */
    api.keyQuotaDay = function () { return P().kDay; };
    api.setKeyQuotaDay = function (d) { P().kDay = d; save(); };
    /** GetNumOfKeyLeftPerDay 0x34B560 / Set 0x34B5F4: "keyleft", mặc định 0. */
    api.keysLeftToday = function () { return P().keyLeft; };
    api.setKeysLeftToday = function (n) { P().keyLeft = n; save(); };
    /** GetDailyRewardCode 0x34B68C / Set 0x34B764: "dailyCode" = DayOfYear * 10 + ngày (1..5), mặc định maxDailyDays (5). */
    api.dailyCode = function () { var c = P().dCode; return c === null || c === undefined ? api.MAX_DAILY_DAYS : c; };
    api.setDailyCode = function (c) { P().dCode = c; save(); };

    // ---- park: parkNum{i} giữ đúng int32 đóng gói của gốc (mặc định 1 = sao 1) ----
    function pk(i) { var v = P().parks[i]; return v === undefined || v === null ? 1 : v; }
    function setPk(i, v) { P().parks[i] = v | 0; save(); }
    api.parkRaw = pk;
    /** GetMaxUnlockedParkIndex 0x346314 ("maxPark", mặc định 0) / SetMaxUnlockedParkIndex 0x3463A8 (ghi thẳng). */
    api.maxPark = function () { return P().maxPark; };
    api.setMaxPark = function (i) { P().maxPark = i; save(); };
    /** GetParkStar 0x3469C0: raw & 7. */
    api.parkStar = function (i) { return pk(i) & 7; };
    /** SetParkStar 0x347148: (raw & ~7) + sao (gốc không che sao; sao tối đa 5 nên không tràn). */
    api.setParkStar = function (i, s) { setPk(i, (pk(i) & ~7) + s); };
    /** IsParkCollectingCoinState 0x346D70 / SetPackCollectState 0x346B1C: bit 3. */
    api.parkCollecting = function (i) { return ((pk(i) >> PK_STATE_BIT) & 1) === 1; };
    api.setParkCollecting = function (i, on) { setPk(i, (pk(i) & ~(1 << PK_STATE_BIT)) + (on ? 1 << PK_STATE_BIT : 0)); };
    /** GetParkBonusCoin 0x347584: 12 bit từ bit 4. */
    api.parkBonusCoin = function (i) { return PK_BONUS_MASK & (pk(i) >> PK_BONUS_SH); };
    /** AddParkBonusCoin 0x3472EC: cũ + thêm, trần 4095, không kẹp dưới (gốc: 0 lối gọi). */
    api.addParkBonusCoin = function (i, n) {
        var v = Math.min(api.parkBonusCoin(i) + n, PK_BONUS_MASK);
        setPk(i, (pk(i) & ~(PK_BONUS_MASK << PK_BONUS_SH)) + (v << PK_BONUS_SH));
    };
    /** ResetParkBonusCoin 0x3476E4. SỬA lỗi gốc: hàm gốc chỉ đọc khoá rồi thoát (không ghi); ở đây xoá 12 bit bonus. */
    api.resetParkBonusCoin = function (i) { setPk(i, pk(i) & ~(PK_BONUS_MASK << PK_BONUS_SH)); };
    /** GetParkColCount 0x3479F0: 3 bit từ bit 16 (số lần thu vàng từ lần thu đá trước). */
    api.parkColCount = function (i) { return PK_COL_MASK & (pk(i) >> PK_COL_SH); };
    /** IncreaseParkColCount 0x347814: (raw & ~(7 << 16)) + ((n + 1) << 16) — y gốc (n tối đa 5 vì >= 5 là phải thu đá). */
    api.incParkColCount = function (i) {
        setPk(i, (pk(i) & ~(PK_COL_MASK << PK_COL_SH)) + ((api.parkColCount(i) + 1) << PK_COL_SH));
    };
    /** ResetParkColCount 0x347B58. */
    api.resetParkColCount = function (i) { setPk(i, pk(i) & ~(PK_COL_MASK << PK_COL_SH)); };
    /** GetParkMonsterQuantity 0x346858: raw >> 19 (dịch số học). */
    api.parkMonsters = function (i) { return pk(i) >> PK_MON_SH; };
    /**
     * AddParkMonsterQuantity 0x346440: q = cũ + thêm, âm -> 0, rồi ghi (raw & 0x7FFFF) + (q << 19).
     * SỬA lỗi gốc: gốc chỉ kẹp về 4095 khi q > 10000, nên 4096..10000 tràn int32 thành số âm; ở đây kẹp mọi q > 4095.
     */
    api.addParkMonsters = function (i, n) {
        var q = api.parkMonsters(i) + n;
        if (q < 0) q = 0;
        if (q > api.PARK_MON_MAX) q = api.PARK_MON_MAX;
        setPk(i, (pk(i) & ((1 << PK_MON_SH) - 1)) + (q << PK_MON_SH));
        return q;
    };
    /** GetRequiredMonsterQuan 0x346B10: 2 * sao + 4 quái park cho mỗi lần mở park. */
    api.parkMonsterReq = function (star) { return 2 * star + 4; };
    /** GetParkCollectTime 0x34700C ("parkColT{i}", mặc định bây giờ) / SetParkCollectTime 0x346ED0 (= bây giờ). */
    api.parkCollectTime = function (i) { return ts(P().parkT[i], api.now()); };
    api.setParkCollectTime = function (i) { P().parkT[i] = api.now(); save(); };

    // ---- mốc thời gian quảng cáo / offer (chỉ lưu mốc; ads / IAP không làm) ----
    /** SOFFER_TIMECODE (GetInt mặc định 0) — SpecialOfferScrollElement.IsBundleAvailable 0x41D9D0. */
    api.offerCode = function () { return P().offCode; };
    api.setOfferCode = function (c) { P().offCode = c; save(); };
    /** LAST_BUNDLEID (mặc định 0). */
    api.offerBundle = function () { return P().offBundle; };
    api.setOfferBundle = function (b) { P().offBundle = b; save(); };
    /** LASTTIME_OFFER_BUNDLE: BundleShopItemManager.SetGemAndPriceData 0x2C4DCC đọc với mặc định bây giờ. */
    api.offerTime = function () { return ts(P().offT, api.now()); };
    api.setOfferTime = function (t) { P().offT = t; save(); };
    /** LASTTIME_OFFER_GEMADS: FreeGemIslandBehavior.Start 0x33A308 đọc với mặc định bây giờ - 1 ngày (AddDays 0x7410c8). */
    api.gemAdTime = function () { return ts(P().gemAdT, api.now() - DAY); };
    /** IncentivizedResultComplete 0x33ABD4 ghi = bây giờ. */
    api.setGemAdTime = function () { P().gemAdT = api.now(); save(); };
    /** LIngameG: MeetShowGiftCondition 0x37F688 đọc với mặc định bây giờ - 1 giờ (AddHours 0x741370). */
    api.giftTime = function () { return ts(P().giftT, api.now() - HOUR); };
    /** HideGift 0x37FC64 / OnCancelGiftBtnClicked 0x38015C ghi = bây giờ. */
    api.setGiftTime = function () { P().giftT = api.now(); save(); };
    /** LAST_INTER_TIME: GameAds.IsInterstitialLoaded 0x33D22C đọc với mặc định bây giờ - 1 ngày; gốc không có chỗ ghi. */
    api.interTime = function () { return ts(P().interT, api.now() - DAY); };
    api.setInterTime = function () { P().interT = api.now(); save(); };
    /** Số phút từ mốc t tới bây giờ (TimeSpan.TotalMinutes, hàm 0xcbf960 chia 6e8 tick). */
    api.minutesSince = function (t) { return (api.now() - t) / MIN; };

    // ---- âm thanh: gốc chỉ có MỘT cờ IS_MUTE tắt cả nhạc lẫn tiếng (nút nhạc TourPause giữ vậy). Reskin 03/11 (anh: bỏ tab
    // Settings, popup chỉ Sound + Music): thêm sfxOff / musicOff tắt riêng; mute (IS_MUTE) bật = tắt cả hai.
    api.muted = function () { return !api.sound() && !api.music(); };
    api.setMute = function (on) { var p = P(); p.mute = !!on; p.sfxOff = p.musicOff = false; save(); };
    api.sound = function () { return !P().mute && !P().sfxOff; };
    api.music = function () { return !P().mute && !P().musicOff; };
    /** Bật / tắt riêng tiếng hiệu ứng (đang mute cả hai thì tách ra: nhạc vẫn tắt). */
    api.setSound = function (on) {
        var p = P();
        if (p.mute) { p.mute = false; p.sfxOff = p.musicOff = true; }
        p.sfxOff = !on;
        save();
    };
    /** Bật / tắt riêng nhạc nền. */
    api.setMusic = function (on) {
        var p = P();
        if (p.mute) { p.mute = false; p.sfxOff = p.musicOff = true; }
        p.musicOff = !on;
        save();
    };

    return api;
})();
