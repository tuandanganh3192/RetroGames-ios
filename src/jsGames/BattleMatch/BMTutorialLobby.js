// FILE: src/jsGames/BattleMatch/BMTutorialLobby.js
/**
 * BMTutorialLobby — tutorial sảnh của Battle Match (bản sao Battle Match 3): TutorialGiveFourthMember (MonoBehaviour trên
 * StartSceneManager) theo mã gốc decompiled/_global (dẫn Lớp.Hàm + RVA). Nạp NGAY SAU BMTutorial.js (lúc nạp cần BMTutorial,
 * BMHomeTab; BMLayout, BMLayoutData, BMPopups, BMProfile, BMEconomy, BMData, BMRules, BMMonsterPopups, BMShopPopups,
 * BMParkPopups, BMParks, BMRewardPopup, BMSound đọc lúc gọi).
 *
 *   start(lobby, tab)   Start 0x27B5A4 (coroutine, MoveNext 0x281288) sau yield null: runningTutFlag = false; InitTut1 / 3 / 35 /
 *                       4 / 5 theo thứ tự, mỗi hàm tự xét điều kiện; trả runningTutFlag (true = có tutorial đang chạy). Gắn vào
 *                       BMHomeTab.hooks.start lúc nạp: khung update đầu của tab Home (khung sau khi sảnh hiện = yield null);
 *                       trả false thì tab Home tự ShowDailyReward như gốc. Cũng là BMTutorial.startScene(lobby, tab).
 *                       tab = tab Home (BMHomeTab: node, parks, tutHide, tutRunning); bỏ trống = lobby.tabs[2].
 *   tab.tutRunning      runningTutFlag: bật khi InitTut* chạy; tắt đúng chỗ gốc tắt (Tut3 m__1, Tut35 m__4, Tut4 m__9) + SỬA 3.
 *   lobby._bmTutLobby   lượt Start gần nhất (Run: tut / info / park / buy / reward đang mở, các vị trí đã chốt) — để soát.
 *
 * Mọi vị trí focus chốt LÚC DỰNG danh sách bước như gốc (transform.position, đơn vị m x 100 = px stage, camera ở gốc stage).
 * Nút trong tab chưa hiện (Team / Shop) tính như khi tab đó đang hiện: gốc cộng extendedScreenWidth (InitClickPos: thẻ quái +
 * W; InitTut5: thẻ shop - W) — ở đây dời theo container (lobby.W x k).
 *
 * InitTut1_HomeToBattle 0x27BD2C (GetMaxUnlockedMatchLevelIndex == 0, cờ 12 chưa bật): runningTutFlag; tắt rateIsland /
 *   keyChestIsland / freeGemIsland (tab.tutHide); ParkInfoPopup(park 0, tầng 3, không hiệu ứng sao) mở rồi SetActive(false).
 *   Tầng 4, 9 bước: 1 "Hey there!"; 2 "Welcome to National Park!" vùng sáng ParkIsland - (0, 1 m), tay, bấm = <>m__0 (popup park
 *   SetActive(true)); 3 "..where wild monsters are protected and tourists can visit!"; 4 "Oh no.."; 5 "..all the monsters have run
 *   to the city"; 6 "they'll cause lots of trouble in the city" bấm = <>m__1 (đóng popup park); 7 "OK, here is your first
 *   mission" neo trên; 8 "Head toward the city and catch them all!" neo trên, Safari zone - (0, 1 m), chạm đâu cũng qua; 9 "Can
 *   you team handle this?" neo trên, Safari zone - (0, 1 m), tay, bấm = <InitTut1_HomeToBattle>m__0 0x2802FC (curLevelIndex 0,
 *   UnsubscribeAll, nạp MatchScene: scene.startBattle(0) — không LevelMap, không trừ tim).
 * InitTut3_FirstQuest_openPark 0x27C9A4 (maxMatLv == 1, cờ 14 chưa bật): runningTutFlag; tên = Displayname của quái park 0
 *   (ParkConfig[0].Monsterid); cờ 14 bật NGAY. Tầng 4, 5 bước neo dưới: "Great battle catching those missing {0}", "Look! You have
 *   collected all missing {0} to re-open the National park!", "Tap the ready button!" vùng sáng 'ParkIsland/dialog/ready obj',
 *   tay, bấm = m__1 0x280380 (ParkIslandBehavior.OnReadyBtnClicked — hàm gốc không xét trạng thái: BMEconomy.parkOpen(i, true),
 *   park thiếu quái vẫn mở, số quái kẹp về 0 — rồi runningTutFlag = false), "Now you're in business!!", "Your profits will be
 *   ready soon..".
 * InitTut35_levelup 0x27D098 (maxMatLv == 3, cờ 15 chưa bật): runningTutFlag; InitClickPos(Lilfire 4); vàng < baselvupprice
 *   (250) thì AddGold phần thiếu. Tầng 3, 5 bước neo trên: "Let me show you how to use those tokens!"; "First tap the team tab!"
 *   TeamBtn, tay, bấm = m__2 (SetFocus(1), có trượt); "Tap one the monster with the flashing light" tokenPos, tay, bấm = m__3
 *   (MonsterInfoPopup(4, tầng 2)); "To level up a monster you need 3 tokens!" tokenQuanPos, chạm đâu cũng qua; "Which you have! So
 *   let's level up " + tên, levelupBtnPos, tay, bấm = m__4 0x280548 (cờ 15, OnLevelupBtnClicked, runningTutFlag = false).
 * InitTut4_fourthmem 0x27DED0 (cờ 16 chưa bật, sao màn 5 > 0): đội (GetMyTeamMember, ô > 0) > 3 thì bật cờ 16 rồi thôi (không
 *   tutorial — Tut5 cùng Start có thể chạy ngay); không thì runningTutFlag; InitClickPos(Lileedle 13). Tầng 3, 7 bước neo trên:
 *   "Great job helping the city!"; "Let expand the team"; "First tap the team tab!" TeamBtn, tay, m__5 (SetFocus(1)); "Now tap on
 *   this little buddy." tokenPos, tay, m__6 (MonsterInfoPopup(13, tầng 2)); "To summon {0}, you need {1} tokens!" (tên, cần)
 *   tokenQuanPos, chạm đâu cũng qua; có < cần: "You don't have enough but I will help with that" tokenQuanPos, chạm đâu cũng
 *   qua, bấm = m__7 0x280750 (AddCandies(13, cần - có), CollectEffect(số, số bản sao, 1,5 m, spawnTokenPos (0, 0) -> tokenSprite
 *   của popup, mẫu tokenSprite, None, m__B 0x280AE4: popup tính lại token có / cần + chữ token), không thì "Tokens can be found
 *   in battles or shop" tokenQuanPos, chạm đâu cũng qua; "Now tap the summon button!" unlockBtnPos, tay, onStart m__8 (bật
 *   unlockBtnHighlight), bấm = m__9 0x2809BC (cờ 16, OnUnlockBtnClicked, runningTutFlag = false).
 * InitClickPos 0x27D7F8: SetFocus(2, tức thì); monsterName; curToken; requiredToken = unlocktokenreqtomaxstar[GetMaxStar(id)];
 *   FocusMonsterCard(id) (BMTeamTab.focusCard): tokenPos = thẻ + (extendedScreenWidth, 0); Spawn MonsterInfoPopup rồi
 *   SetActive(false); unlockBtnPos / levelupBtnPos = nút của popup đứng ở chỗ prefab; tokenQuanPos = tokenText + (-0,5 m, 0);
 *   spawnTokenPos = (0, 0, popupUILayerZ[4] - 0,5).
 * InitTut5_fifthmem 0x27E8DC (cờ 16 đã bật, maxMatLv > 9, cờ 17 chưa bật): runningTutFlag; chestData = MatchChestData[0]; danh
 *   sách thưởng dựng sẵn (UniversalItemCardData): ITEM 25 x3, ITEM 29 x2, ITEM 22 x1, STONE 1 x stonequan[0], MONSTER Windball
 *   (16) x normtokenquan, MONSTER 6 x2, MONSTER 17 x2, MONSTER 86 x1; SetFocus(2, tức thì); thẻ newShopItem (MonsterShopItem) -
 *   (extendedScreenWidth, 0); Spawn BuyMonsterPopup rồi SetActive(false); priceText của nó. Tầng 3, 8 bước: "Well done running the
 *   Natural Parks!", "To reward your success, I have a gift for you!" neo trên; "Tap on the Shop tab!" neo trên, ShopBtn, tay,
 *   <>m__0 (SetFocus(3)); "Chests are packed with enhance stones, park decorations,...", "... and rare tokens to summon new team
 *   members!" thẻ shop, chạm đâu cũng qua; "Take these gems & open a chest." thẻ shop, chạm đâu cũng qua, onStart <>m__1 0x280BD0
 *   (cờ 17, sfx_buy_gem, AddSmallNumOfGem(giá rương) — không sự kiện 6 —, CollectEffect(giá, 7 bản, 1,5 m, (0, 0) -> gemIcon,
 *   Gem: sự kiện 6 khi bay xong)); cùng câu, thẻ shop, tay, <>m__2 0x280F54 (BuyMonsterPopup(slot 0, tầng 1) + trượt từ trên);
 *   cùng câu, priceText, tay, <>m__3 0x281030 (SubtractGem(giá), sự kiện 6, sfx_buy_confirm, OnClickClosePopup, UniversalRewardPopup
 *   tầng 2 nguồn 2, danh sách dựng sẵn, closeWhenFinish false, không bonus, không tiêu đề, đóng = InitTut5_1).
 * InitTut5_1_optional_openTeamTab 0x27FE88: đội < maxNumOfTeamMember (5) thì tầng 3, 4 bước neo trên: "Seems like you have
 *   collect enough Windball tokens!", "Lets summon the new team member", "First tap the team tab!" TeamBtn, tay, m__A (SetFocus(1)),
 *   "He looks like a little bird, find him and summon!".
 * Spawn rồi SetActive(false) (MonsterInfoPopup / BuyMonsterPopup): lần đầu prefab trong màn, CreatePool = Instantiate +
 *   SetActive(false) -> tween item đang bật kêu sfx_click, SetActive(false) của tutorial kêu lần nữa; mở lại sau đó (cùng
 *   instance) không kêu: đánh dấu host._made[key] như BMLayout.Popup (firstSpawn).
 * Hiệu ứng bay (CollectEffect) sinh ở z popupUILayerZ[4]: vẽ trên mọi tầng popup (BMLayout.layerZ(lobby, 4)).
 *
 * Lỗi bản gốc đã SỬA:
 *   1. InitTut35: AddGold bù đủ baselvupprice không bắn sự kiện 12 -> thanh vàng đứng số cũ trong khi nút LEVEL UP của
 *      MonsterInfoPopup đã báo đủ vàng. Bắn thêm sự kiện 12 (GOLD).
 *   2. InitTut4 m__7: token cộng ngay nhưng MonsterInfoPopup chỉ cập nhật curToken trong callback m__B (khi token bay tới, ~2,1 s);
 *      bước "Now tap the summon button!" hiện ngay nên bấm sớm thì OnUnlockBtnClicked dùng số cũ: "Not enough TOKENS! Replace with
 *      gems?" (trả gem cho token đã có) rồi tutorial đóng. Cập nhật số token của popup ngay ở m__7; chữ token vẫn đổi lúc bay tới.
 *   3. Tut5 / Tut5_1 không bao giờ tắt runningTutFlag -> app quay lại (OnApplicationFocus) không hiện quà ngày tới khi nạp lại
 *      StartScene. Tắt khi chuỗi Tut5 xong: popup Tut5_1 đóng, hoặc (đội đủ 5) popup thưởng đóng.
 *   4. InitClickPos không thấy thẻ quái (FocusMonsterCard null: quái chưa bắt và 0 token): gốc chỉ LogError "____ tut error, no
 *      token id {id}", mọi vị trí giữ (0, 0) và monsterInfoPopup = null -> bấm "Tap one the monster..." / "Now tap on this little
 *      buddy." ném NullReferenceException trong onClick: bước không qua, phím back không làm gì -> kẹt sảnh. Giữ log và vùng sáng
 *      thẻ ở (0, 0) như gốc; vị trí nút trong popup tính theo prefab, bấm thì mở MonsterInfoPopup như thường.
 *   5. fb0911 việc 16 (X gỡ quái, cheat ALL MONSTERS / +50 TOKENS / +10000 GOLD) — lỗi máy v54 (phiên chính soát 09/11: hồ sơ
 *      cheat bắt hết, X gỡ còn 3 con, thắng màn 5 -> Tut4 chạy, "Now tap the summon button!" chỉ vào popup Lileedle ĐÃ BẮT:
 *      không có nút SUMMON, tay chỉ lên LEVEL UP, kẹt): điều kiện gốc dựa trên luật tự điền đội (đội = min(số quái đã bắt, 5)),
 *      X làm đội ít mà không phải chưa mở rộng đội. Tutorial chờ bấm một nút mà nút đó không có thì tự bỏ qua (bật cờ như đã
 *      xong, không mở popup):
 *      - Tut4: Lileedle (13) đã bắt, hoặc số quái ĐÃ BẮT > 3 (= "đội > 3" của gốc khi đội tự điền), hoặc đội > 3 (giữ gốc).
 *      - Tut35: Lilfire (4) đã cấp tối đa của sao (popup không có LEVEL UP, chỉ biển LEVEL MAXED) -> cờ 15.
 *      - Tut5_1: Windball (16) đã bắt -> không mở, runningTutFlag tắt (như SỬA 3).
 *      - Bước bấm cuối Tut35 / Tut4 chỉ gọi hàm nút khi nút ĐANG HIỆN (LevelupBtn / unlock btn): quái đổi trạng thái giữa
 *        chừng thì tutorial vẫn đóng, không mở LevelUpPopup vượt cấp tối đa / UnlockMonsterPopup cho quái đã bắt.
 *      Hồ sơ đang kẹt giữa Tut4 (cờ 16 chưa bật): mở lại game -> Start xét lại, Lileedle đã bắt -> bật cờ 16, bỏ qua.
 *      Tut1 / Tut3 / Tut5 không chờ nút phụ thuộc quái (đảo, nút tab, thẻ shop, giá rương) — giữ nguyên.
 * Giữ y gốc: Tut3 bật cờ 14 lúc dựng (tắt app giữa chừng thì không hiện lại); Tut5 bật cờ 17 lúc tặng gem (bước 6); gem tặng =
 * giá rương đồng; bước bấm gọi thẳng hàm nút của popup (OnLevelupBtnClicked / OnUnlockBtnClicked: thiếu vàng / token thì thoại
 * thường của popup); Tut1 không trả runningTutFlag (rời sảnh vào trận).
 * Không làm: analytics (AnalyticPassTutorial / Firebase / Unity Analytics: TUT3_1STQUEST, TUT35_LVUP, TUT4_4THMEM,
 * 5_CHEST5THMEM), GameAds.ShowBanner của popup thưởng (m__3).
 */
var BMTutorialLobby = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV, FLAG = BMTutorial.FLAG;
    // TutorialGiveFourthMember: lvupMonsterId 4 (Lilfire), fourthMonsterId 13 (Lileedle), fifthMonsterId 16 (Windball)
    var LVUP_ID = 4, FOURTH_ID = 13, FIFTH_ID = 16;
    var TEAM = 1, HOME = 2, SHOP = 3;           // SceneTab
    var LAYER_HIGH = 4;         // Tut1 / Tut3: UniversalTutorialPopupData(4)
    var LAYER = 3;              // Tut35 / Tut4 / Tut5 / Tut5_1
    var INFO_LAYER = 2;         // MonsterInfoPopupData(id, 2)
    var PARK_LAYER = 3;         // ParkInfoPopupData(0, 3, false)
    var BUY_LAYER = 1;          // BuyMonsterPackageData(0, 1)
    var REWARD_LAYER = 2;       // UniversalRewardPopupData(2)
    var REWARD_SOURCE = 2;      // rewardSource 2: rương đồng (chest_11 / chest_12)
    var CHEST_SLOT = 0;         // MatchChestData[0] (Treasure Chest = BRONZE CHEST, giá 500)
    var FX_LAYER = 4;           // CollectEffect sinh ở z popupUILayerZ[4] (- 0,5)
    var DOWN = 100;             // InitTut1: position - (0, 1 m, ...)
    var QUAN_DX = -50;          // InitClickPos: tokenQuanPos = tokenText.position + (-0,5 m, 0, 0)
    var GIFT_RANGE = 150;       // CollectEffectData(..., 1,5 m, ...) của m__7 (Tut4) và <>m__1 (Tut5)
    var GEM_COPIES = 7;         // <>m__1 (Tut5): 7 bản sao gem
    var GEM = 0, NONE = 36;     // ItemTextEnum
    var INFO_KEY = 'monsterinfopopup', BUY_KEY = 'buymonsterpopup';
    var BTNS = 'LevelListScrollArea/Buttons/';
    var PARK = BTNS + 'ParkIsland', SAFARI = BTNS + 'Safari zone', READY = PARK + '/dialog/ready obj';
    // fb0611d: vùng sáng ôm nút / ô (px, BMTutorial step.hole; đo harness bm-reskin-art/fb0611d: viên ready / to open
    // 410 x 135, nút xanh LEVEL UP 624 x 164, SUMMON 913 x 164, giá rương 772 x 159, thẻ rương shop 236 x 322) + lề ~ 36.
    // fb0911 việc 17: nút popup quái vẽ lại gọn (khối đặc LEVEL UP 547 x 95, SUMMON 863 x 95) -> lỗ 584 x 132 / 900 x 132
    var HOLE_PILL = [446, 172], HOLE_LVUP = [584, 132], HOLE_SUMMON = [900, 132], HOLE_PRICE = [808, 196],
        HOLE_CARD = [272, 358];
    var SHOP_ITEM = 'ShopScrollArea/Container/MonsterShopSection/newShopItem';
    var TAB_BTNS = 'Anchor (LowerCenter)/LowerScrollTab/TabIconContainer/', BTN_NAMES = ['SettingBtn', 'TeamBtn', 'HomeBtn', 'ShopBtn'];
    var INFO_UNLOCK = 'popupBg/Buttons/unlock btn', INFO_LEVELUP = 'popupBg/Buttons/LevelupBtn';
    var INFO_TOKEN = 'popupBg/token/tokenText', BUY_PRICE = 'bg/BuyButton/priceText';
    var ERR = '____ tut error, no token id ';
    // chữ gốc (giữ cả lỗi chính tả)
    var TXT = {
        tut1: ['Hey there!', 'Welcome to the Monster Ranch!', '..where rescued monsters live and trainers can visit!', 'Oh no..',
               '..all the monsters have run to the city', "they'll cause lots of trouble in the city",
               'OK, here is your first mission', 'Head toward the city and catch them all!', 'Can you team handle this?'],
        tut3: ['Great battle catching those missing {0}', 'Look! You have collected all missing {0} to re-open the Monster Ranch!',
               'Tap the ready button!', "Now you're in business!!", 'Your profits will be ready soon..'],
        tut35: ['Let me show you how to use those tokens!', 'First tap the team tab!', 'Tap one the monster with the flashing light',
                'To level up a monster you need 3 tokens!', "Which you have! So let's level up "],
        tut4: ['Great job helping the city!', 'Let expand the team', 'First tap the team tab!', 'Now tap on this little buddy.',
               'To summon {0}, you need {1} tokens!', "You don't have enough but I will help with that",
               'Tokens can be found in battles or shop', 'Now tap the summon button!'],
        tut5: ['Well done running the Monster Ranches!', 'To reward your success, I have a gift for you!', 'Tap on the Shop tab!',
               'Chests are packed with enhance stones, park decorations,...', '... and rare tokens to summon new team members!',
               'Take these gems & open a chest.'],
        tut51: ['Seems like you have collect enough Windball tokens!', 'Lets summon the new team member', 'First tap the team tab!',
                'He looks like a little bird, find him and summon!']
    };

    // ------------------------------------------------------------------ tiện ích
    function sound(name) { if (typeof BMSound !== 'undefined' && BMSound.play) BMSound.play(name); }
    /** String.Format với {0} / {1}. */
    function fmt(s, a, b) {
        s = String(s).split('{0}').join(String(a));
        return b === undefined ? s : s.split('{1}').join(String(b));
    }
    /** Toạ độ host.stage của gốc node + (dx, dy) px thế giới. */
    function sp(lb, node, dx, dy) {
        var p = BMTutorial.stagePos(lb, node, 0, 0);
        return cc.p(p.x + (dx || 0), p.y + (dy || 0));
    }
    /** Như sp nhưng tính như lúc tab k đang hiện (container ở -W x k). */
    function onTab(lb, node, k, dx, dy) {
        var p = sp(lb, node, dx, dy), cx = lb.container ? lb.container.getPositionX() : -lb.W * k;
        return cc.p(p.x - lb.W * k - cx, p.y);
    }
    /** Node của tab Home theo đường dẫn gốc (tính như lúc tab Home đang hiện); không có thì (0, 0). */
    function homePos(lb, root, path, dx, dy) {
        var n = root ? L.find(root, path) : null;
        return n ? onTab(lb, n, HOME, dx, dy) : cc.p(0, 0);
    }
    /** Tab k của sảnh (chưa dựng thì dựng ngay — sảnh không qua màn chờ dựng dần mỗi khung một tab). */
    function tabOf(lb, k) {
        if (lb.tabs && lb.tabs[k]) return lb.tabs[k];
        return lb._buildTab ? lb._buildTab(k) : null;
    }
    /** teamTabBtn / shopTabBtn = TeamBtn / ShopBtn của LowerScrollTab (thanh tab dưới, ngoài vùng cuộn). */
    function tabBtn(lb, k) {
        var r = lb.bar && lb.bar[k], n = r && r.b ? r.b : (lb.cam ? L.find(lb.cam, TAB_BTNS + BTN_NAMES[k]) : null);
        return n ? sp(lb, n, 0, 0) : cc.p(0, 0);
    }
    /** GetMyTeamMember: đếm ô > 0. */
    function teamSize() {
        var t = BMProfile.team(), n = 0;
        for (var i = 0; i < t.length; i++) if (t[i] > 0) n++;
        return n;
    }
    /** SỬA 5: số quái đã bắt (mọi id >= 1 của BMData.monsters) — gốc tự điền đội nên đội = min(số này, 5). */
    function caughtCount() {
        var P = BMProfile, M = BMData.monsters, n = 0, k;
        for (k in M) if (+k >= 1 && P.isCaught(+k)) n++;
        return n;
    }
    /** SỬA 5: popup quái có nút LEVEL UP (đã bắt, chưa cấp tối đa của sao hiện tại). */
    function canLevelUp(id) {
        var P = BMProfile;
        return P.isCaught(id) && P.level(id) < BMRules.maxLevel(P.star(id));
    }
    /** SỬA 5: nút của popup quái đang hiện (bước bấm cuối chỉ gọi hàm nút khi có nút). */
    function btnShown(info, k) {
        return !!(info && !info.closed && info.n && info.n[k] && info.n[k].isVisible());
    }
    /**
     * Vị trí (px stage) điểm (dx, dy) cục bộ của node path trong prefab key khi popup đứng ở chỗ prefab (gốc gắn thẳng vào stage
     * như BMLayout.Popup): ObjectPool.Spawn rồi đọc transform.position (popup chưa hiện, chưa trượt).
     */
    function prefabPos(key, path, dx, dy) {
        var d = BMLayoutData[key], arr = d instanceof Array, chain = arr ? [] : [d], list = arr ? d : ((d && d.c) || []);
        var parts = path.split('/'), i, k, x = dx || 0, y = dy || 0;
        if (!d) return cc.p(0, 0);
        for (i = 0; i < parts.length; i++) {
            var hit = null;
            for (k = 0; k < list.length; k++) if (list[k].n === parts[i]) { hit = list[k]; break; }
            if (!hit) return cc.p(0, 0);
            chain.push(hit);
            list = hit.c || [];
        }
        for (i = chain.length - 1; i >= 0; i--) {
            var c = chain[i], s = c.s || [1, 1], p = c.p || [0, 0], r = (c.r || 0) * Math.PI / 180;
            var ax = x * s[0], ay = y * s[1];
            x = p[0] + ax * Math.cos(r) - ay * Math.sin(r);
            y = p[1] + ax * Math.sin(r) + ay * Math.cos(r);
        }
        return cc.p(x, y);
    }
    /** Số tween item đang bật theo prefab (như BMLayout.defTweens: gốc tính cả khi tắt, con tắt thì bỏ cả nhánh). */
    function tweens(def, root) {
        if (!def || (!root && def.off)) return 0;
        var k = def.tw ? 1 : 0, c = def.c || [];
        for (var i = 0; i < c.length; i++) k += tweens(c[i], false);
        return k;
    }
    /**
     * ObjectPool.Spawn(prefab) rồi SetActive(false): lần đầu trong màn CreatePool (Instantiate + SetActive(false)) kêu một lượt
     * click tween, SetActive(false) của tutorial kêu thêm một lượt; đánh dấu host._made[key] để lần mở sau (SetActive(true) cùng
     * instance) không kêu lại (BMLayout.Popup / firstSpawn đọc cùng sổ này).
     */
    function spawnHidden(lb, key) {
        var made = lb._made || (lb._made = {}), k = tweens(BMLayoutData[key], true), n = made[key] ? k : 2 * k;
        made[key] = true;
        if (n && typeof BMSound !== 'undefined' && BMSound.clicks) BMSound.clicks(n);
    }
    /** ObjectPool.Spawn(objSample) của CollectEffect: bản sao giữ tỉ lệ cục bộ + hình đang có của mẫu (tokenSprite). */
    function copier(s) {
        if (!s || !s._def) return null;
        return function () {
            var k = L.build(s._def, {}), U = typeof BMParks !== 'undefined' && BMParks.util;
            k.setVisible(true);
            if (s._spr && U) U.sprite(k, s._spr);
            return k;
        };
    }
    /** ParkInfoPopup(park 0, tầng 3) dựng rồi SetActive(false) (BMParkPopups o.hidden; reveal() cho hiện). */
    function openPark(lb, tab) {
        var pk = tab && tab.parks;
        if (pk && pk.openInfo) return pk.openInfo(0, PARK_LAYER, { hidden: true });
        if (typeof BMParkPopups !== 'undefined' && BMParkPopups.info) return BMParkPopups.info(lb, 0, PARK_LAYER, { hidden: true });
        return null;
    }
    /** SignalManager.OpenUniversalRewardPopup (BMShopPopups.reward -> BMRewardPopup.open; thiếu cả hai thì cộng thẳng). */
    function reward(lb, o) {
        if (typeof BMShopPopups !== 'undefined' && BMShopPopups.reward) return BMShopPopups.reward(lb, o);
        if (typeof BMRewardPopup !== 'undefined' && BMRewardPopup && BMRewardPopup.open) return BMRewardPopup.open(lb, o);
        if (typeof BMEconomy !== 'undefined') BMEconomy.applyRewards(o.rewards || []);
        if (o.onClose) o.onClose();
        return null;
    }
    /** InitTut5_fifthmem: danh sách thưởng dựng sẵn (UniversalItemCardData: UniversalItemType, id, số). */
    function rigged(ch) {
        return [
            { type: 1, id: 25, qty: 3 }, { type: 1, id: 29, qty: 2 }, { type: 1, id: 22, qty: 1 },
            { type: 8, id: 1, qty: ch.stone[0] }, { type: 0, id: FIFTH_ID, qty: ch.ntok },
            { type: 0, id: 6, qty: 2 }, { type: 0, id: 17, qty: 2 }, { type: 0, id: 86, qty: 1 }
        ];
    }

    // ------------------------------------------------------------------ một lượt Start
    function Run(lobby, tab) {
        this.lb = lobby;
        this.tab = tab || null;
        this.running = false;           // runningTutFlag
        this.name = '';                 // monsterName
        this.cur = 0;                   // curToken
        this.req = 0;                   // requiredToken
        this.tokenPos = cc.p(0, 0);
        this.unlockBtnPos = cc.p(0, 0);
        this.levelupBtnPos = cc.p(0, 0);
        this.tokenQuanPos = cc.p(0, 0);
        this.spawnTokenPos = cc.p(0, 0);
        this.missing = false;           // InitClickPos không thấy thẻ (SỬA 4)
        this.tut = null;                // popup tutorial mở gần nhất (BMTutorial.Tut)
        this.info = null;               // MonsterInfoPopup (Tut35 / Tut4)
        this.park = null;               // ParkInfoPopup (Tut1)
        this.buy = null;                // BuyMonsterPopup (Tut5)
        this.reward = null;             // UniversalRewardPopup (Tut5)
    }
    Run.prototype = {
        setRunning: function (on) {
            // wow 05/11: tutorial chốt toạ độ focus ngay lúc dựng -> hoạt cảnh vào của sảnh về đích trước
            if (on && this.lb && this.lb.introSnap) this.lb.introSnap();
            this.running = on;
            if (this.tab) this.tab.tutRunning = on;
        },
        open: function (steps, layer, onClose) {
            this.tut = BMTutorial.open(this.lb, steps, { layer: layer, onClose: onClose || null });
            return this.tut;
        },
        teamBtn: function () { return tabBtn(this.lb, TEAM); },
        shopBtn: function () { return tabBtn(this.lb, SHOP); },
        /** InitTut1_HomeToBattle 0x27BD2C (đầu file). */
        tut1: function () {
            var P = BMProfile, lb = this.lb, X = TXT.tut1;
            if (P.maxLevelIndex() !== 0 || P.flag(FLAG.TUT1)) return;
            this.setRunning(true);
            if (this.tab && this.tab.tutHide) this.tab.tutHide(true);
            var park = this.park = openPark(lb, this.tab), root = this.tab && this.tab.node;
            var pk = homePos(lb, root, PARK, 0, -DOWN), sf = homePos(lb, root, SAFARI, 0, -DOWN);
            var pin = root ? L.find(root, SAFARI + '/trainerPin') : null;
            this.open([
                { text: X[0] },
                // <InitTut1_HomeToBattle>c__AnonStorey1.<>m__0 0x280B10: parkManager.gameObject.SetActive(true)
                { text: X[1], focus: pk, hand: true, onClick: function () { if (park && park.reveal) park.reveal(); } },
                { text: X[2] }, { text: X[3] }, { text: X[4] },
                // <>m__1 0x280B60: parkManager.ClosePopup()
                { text: X[5], onClick: function () { if (park && !park.closed) park.close(); } },
                { text: X[6], upper: true },
                { text: X[7], upper: true, focus: sf, anywhere: true },
                // <InitTut1_HomeToBattle>m__0 0x2802FC: LoadMatchScene(0) thẳng
                // fb0611d (anh: "tay hướng dẫn bị cô gái che"): ghim mặt người chơi (trainerPin) đứng ngay trên-phải điểm
                // sáng Safari zone -> tay né ghim (BMTutorial._handPlace lật sang chỗ trống)
                { text: X[8], upper: true, focus: sf, hand: true, avoid: [{ node: pin, w: 150, h: 190 }], onClick: function () {
                    if (lb.scene && lb.scene.startBattle) lb.scene.startBattle(0);
                } }
            ], LAYER_HIGH);
        },
        /** InitTut3_FirstQuest_openPark 0x27C9A4 (đầu file). */
        tut3: function () {
            var P = BMProfile, D = BMData, lb = this.lb, self = this, X = TXT.tut3;
            if (P.maxLevelIndex() !== 1 || P.flag(FLAG.TUT3)) return;
            this.setRunning(true);
            var k = D.parks[0], m = k ? D.monsters[k.mon] : null, name = m ? m.name : '';
            P.setFlag(FLAG.TUT3, true);
            var rd = homePos(lb, this.tab && this.tab.node, READY, 0, 0);
            this.open([
                { text: fmt(X[0], name) },
                { text: fmt(X[1], name) },
                { text: X[2], focus: rd, hole: HOLE_PILL, hand: true, onClick: function () { self.ready(); } },
                { text: X[3] },
                { text: X[4] }
            ], LAYER_HIGH);
        },
        /**
         * <InitTut3_FirstQuest_openPark>m__1 0x280380: ParkIslandBehavior.OnReadyBtnClicked 0x2F0B18 — mở park không xét trạng
         * thái (BMEconomy.parkOpen force), hiệu ứng ở ready obj + sfx_skill_ready + sự kiện 15 (parks.onReady: lần mở thứ hai
         * của nó thấy park đã chờ thu nên bỏ qua) — rồi runningTutFlag = false.
         */
        ready: function () {
            var pk = this.tab && this.tab.parks, i = pk && pk.cityIndex ? pk.cityIndex() : 0;
            if (typeof BMEconomy !== 'undefined') BMEconomy.parkOpen(i, true);
            if (pk && pk.onReady) pk.onReady();
            else B.trigger(EV.UPDATE_PARK);
            this.setRunning(false);
        },
        /** InitClickPos 0x27D7F8 (đầu file) + SỬA 4. */
        clickPos: function (id) {
            var D = BMData, P = BMProfile, lb = this.lb, m = D.monsters[id];
            lb.go(HOME, true);
            this.name = m ? m.name : '';
            this.cur = P.tokens(id);
            this.req = D.mc.unlocktokenreqtomaxstar[BMRules.maxStar(id)];
            var team = tabOf(lb, TEAM), card = team && team.focusCard ? team.focusCard(id) : null;
            if (!card) {
                cc.log(ERR + id);
                this.missing = true;
            } else {
                this.tokenPos = onTab(lb, card, TEAM, 0, 0);
                spawnHidden(lb, INFO_KEY);
            }
            this.unlockBtnPos = prefabPos(INFO_KEY, INFO_UNLOCK, 0, 0);
            this.levelupBtnPos = prefabPos(INFO_KEY, INFO_LEVELUP, 0, 0);
            var q = prefabPos(INFO_KEY, INFO_TOKEN, 0, 0);
            this.tokenQuanPos = cc.p(q.x + QUAN_DX, q.y);
            this.spawnTokenPos = cc.p(0, 0);
        },
        /**
         * <InitTut35_levelup>m__3 0x280468 / <InitTut4_fourthmem>m__6 0x280670: MonsterInfoPopup đã Spawn bật lại, EssentialInit(id,
         * tầng 2) + SetupData, cả popup từ trên 1,1 màn trượt về chỗ 0,2 s (= SpawnPopupEffect: BMMonsterPopups.info mở có spawn).
         */
        openInfo: function (id) {
            if (typeof BMMonsterPopups === 'undefined') return null;
            this.info = BMMonsterPopups.info(this.lb, id, { layer: INFO_LAYER });
            return this.info;
        },
        /** InitTut35_levelup 0x27D098 (đầu file). */
        tut35: function () {
            var P = BMProfile, lb = this.lb, self = this, X = TXT.tut35;
            if (P.maxLevelIndex() !== 3 || P.flag(FLAG.TUT35)) return;
            // SỬA 5: Lilfire đã cấp tối đa (cheat vàng + token) -> popup không có LEVEL UP: coi như đã học, bỏ qua
            if (!canLevelUp(LVUP_ID)) { P.setFlag(FLAG.TUT35, true); return; }
            this.setRunning(true);
            this.clickPos(LVUP_ID);
            var base = BMData.mc.baselvupprice, gold = P.gold();
            if (gold < base) {
                P.addGold(base - gold);
                B.trigger(EV.GOLD);                 // SỬA 1
            }
            this.open([
                { text: X[0], upper: true },
                { text: X[1], upper: true, focus: this.teamBtn(), hand: true, onClick: function () { lb.go(TEAM); } },
                { text: X[2], upper: true, focus: this.tokenPos, hand: true, onClick: function () { self.openInfo(LVUP_ID); } },
                { text: X[3], upper: true, focus: this.tokenQuanPos, anywhere: true },
                // m__4 0x280548
                { text: X[4] + this.name, upper: true, focus: this.levelupBtnPos, hole: HOLE_LVUP, hand: true, onClick: function () {
                    P.setFlag(FLAG.TUT35, true);
                    if (btnShown(self.info, 'lvBtn')) self.info.press.levelUp();     // SỬA 5
                    self.setRunning(false);
                } }
            ], LAYER);
        },
        /** InitTut4_fourthmem 0x27DED0 (đầu file). */
        tut4: function () {
            var P = BMProfile, lb = this.lb, self = this, X = TXT.tut4;
            if (P.flag(FLAG.TUT4) || !(P.levelStar(5) > 0)) return;
            // gốc: đội > 3 -> bật cờ 16 rồi thôi. SỬA 5: X gỡ quái làm đội ít mà không phải chưa mở rộng đội -> thêm Lileedle đã
            // bắt (popup không có SUMMON) / số quái đã bắt > 3 (đúng nghĩa "đội > 3" của gốc khi đội tự điền)
            if (teamSize() > 3 || P.isCaught(FOURTH_ID) || caughtCount() > 3) { P.setFlag(FLAG.TUT4, true); return; }
            this.setRunning(true);
            this.clickPos(FOURTH_ID);
            var q = this.tokenQuanPos;
            this.open([
                { text: X[0], upper: true },
                { text: X[1], upper: true },
                { text: X[2], upper: true, focus: this.teamBtn(), hand: true, onClick: function () { lb.go(TEAM); } },
                { text: X[3], upper: true, focus: this.tokenPos, hand: true, onClick: function () { self.openInfo(FOURTH_ID); } },
                { text: fmt(X[4], this.name, this.req), upper: true, focus: q, anywhere: true },
                this.cur < this.req ?
                    { text: X[5], upper: true, focus: q, anywhere: true, onClick: function () { self.gift(); } } :
                    { text: X[6], upper: true, focus: q, anywhere: true },
                { text: X[7], upper: true, focus: this.unlockBtnPos, hole: HOLE_SUMMON, hand: true,
                  // m__8 0x280978: unlockHighlight.SetActive(true)
                  onStart: function () {
                      var n = self.info && !self.info.closed ? self.info.n : null;
                      if (n && n.unlockHi) n.unlockHi.setVisible(true);
                  },
                  // m__9 0x2809BC
                  onClick: function () {
                      P.setFlag(FLAG.TUT4, true);
                      if (btnShown(self.info, 'unlockBtn')) self.info.press.unlock();   // SỬA 5
                      self.setRunning(false);
                  } }
            ], LAYER);
        },
        /** <InitTut4_fourthmem>m__7 0x280750 (đầu file) + SỬA 2. */
        gift: function () {
            var P = BMProfile, lb = this.lb, info = this.info, self = this, add = this.req - this.cur;
            P.addTokens(FOURTH_ID, add);
            if (!info || info.closed) return;
            info.state.cur = P.tokens(FOURTH_ID);   // SỬA 2
            var tok = info.n.tokSprite, to = tok ? sp(lb, tok, 0, 0) : cc.p(0, 0), s = this.spawnTokenPos;
            B.collect(lb, { x: s.x, y: s.y, tx: to.x, ty: to.y, q: add, n: add, r: GIFT_RANGE, type: NONE, make: copier(tok),
                            z: L.layerZ(lb, FX_LAYER), cb: function () { self.tokenText(); } });
        },
        /**
         * <InitTut4_fourthmem>m__B 0x280AE4: popup tính lại có / cần (khoá: unlocktokenreqtomaxstar[sao tối đa], không: sao x
         * tokenreqperlv) và chữ token ("0" khi cấp tối đa). Popup đã đóng thì thôi.
         */
        tokenText: function () {
            var info = this.info, P = BMProfile, C = BMData.mc, M = BMMonsterPopups;
            if (!info || info.closed) return;
            var st = info.state;
            st.cur = P.tokens(st.id);
            st.req = st.locked ? C.unlocktokenreqtomaxstar[st.max] : st.star * C.tokenreqperlv;
            if (st.lv === st.maxLv) L.setText(info.n.tokText, '0');
            else L.setText(info.n.tokText, '<size=120%><color=' + (st.cur < st.req ? M.TOKEN_SHORT : M.TOKEN_OK) + '>' + st.cur +
                                           '</color></size>/' + st.req);
        },
        /** InitTut5_fifthmem 0x27E8DC (đầu file). */
        tut5: function () {
            var P = BMProfile, lb = this.lb, self = this, X = TXT.tut5;
            if (!P.flag(FLAG.TUT4) || !(P.maxLevelIndex() > 9) || P.flag(FLAG.TUT5)) return;
            this.setRunning(true);
            var ch = BMData.chests[CHEST_SLOT], list = rigged(ch);
            lb.go(HOME, true);
            var shop = tabOf(lb, SHOP), item = shop && shop.node ? L.find(shop.node, SHOP_ITEM) : null;
            var it = item ? onTab(lb, item, SHOP, 0, 0) : cc.p(0, 0);
            spawnHidden(lb, BUY_KEY);
            var pr = prefabPos(BUY_KEY, BUY_PRICE, 0, 0);
            this.open([
                { text: X[0], upper: true },
                { text: X[1], upper: true },
                // <>m__0 0x280B8C: SetFocus(3)
                { text: X[2], upper: true, focus: this.shopBtn(), hand: true, onClick: function () { lb.go(SHOP); } },
                { text: X[3], focus: it, hole: HOLE_CARD, anywhere: true },
                { text: X[4], focus: it, hole: HOLE_CARD, anywhere: true },
                { text: X[5], focus: it, hole: HOLE_CARD, anywhere: true, onStart: function () { self.gems(ch); } },
                { text: X[5], focus: it, hole: HOLE_CARD, hand: true, onClick: function () { self.openBuy(); } },
                { text: X[5], focus: pr, hole: HOLE_PRICE, hand: true, onClick: function () { self.buyChest(ch, list); } }
            ], LAYER);
        },
        /** <InitTut5_fifthmem>c__AnonStorey2.<>m__1 0x280BD0 (onStart bước 6, đầu file). */
        gems: function (ch) {
            var P = BMProfile, lb = this.lb;
            P.setFlag(FLAG.TUT5, true);
            sound('sfx_buy_gem');
            P.addGem(ch.price);
            B.collect(lb, { x: 0, y: 0, to: 'gem', q: ch.price, n: GEM_COPIES, r: GIFT_RANGE, type: GEM, z: L.layerZ(lb, FX_LAYER) });
        },
        /** <>m__2 0x280F54: BuyMonsterPopup đã Spawn bật lại với BuyMonsterPackageData(slot 0, tầng 1) + trượt từ trên 1,1 màn 0,2 s. */
        openBuy: function () {
            if (typeof BMShopPopups === 'undefined') return null;
            this.buy = BMShopPopups.buyMonster(this.lb, CHEST_SLOT, BUY_LAYER);
            return this.buy;
        },
        /** <>m__3 0x281030 (đầu file): popup thưởng đóng -> InitTut5_1. */
        buyChest: function (ch, list) {
            var self = this;
            BMProfile.subGem(ch.price);
            B.trigger(EV.GEM);
            sound('sfx_buy_confirm');
            if (this.buy && !this.buy.closed) this.buy.close();
            this.reward = reward(this.lb, { rewards: list, source: REWARD_SOURCE, title: null, bonus: false, layer: REWARD_LAYER,
                                           autoClose: false, onClose: function () { self.tut51(); } });
        },
        /** InitTut5_1_optional_openTeamTab 0x27FE88 (đầu file) + SỬA 3. */
        tut51: function () {
            var P = BMProfile, lb = this.lb, self = this, X = TXT.tut51;
            // SỬA 5: Windball (16) đã bắt -> không còn gì để triệu hồi, bỏ (vẫn tắt runningTutFlag như SỬA 3)
            if (!(P.teamCount() < P.MAX_TEAM) || P.isCaught(FIFTH_ID)) { this.setRunning(false); return; }
            this.open([
                { text: X[0], upper: true },
                { text: X[1], upper: true },
                // m__A 0x280AB4: SetFocus(1)
                { text: X[2], upper: true, focus: this.teamBtn(), hand: true, onClick: function () { lb.go(TEAM); } },
                { text: X[3], upper: true }
            ], LAYER, function () { self.setRunning(false); });
        }
    };

    /** TutorialGiveFourthMember.Start 0x27B5A4 sau yield null (đầu file). */
    function start(lobby, tab) {
        if (!lobby) return false;
        var run = new Run(lobby, tab || (lobby.tabs ? lobby.tabs[HOME] : null));
        lobby._bmTutLobby = run;
        run.setRunning(false);
        run.tut1();
        run.tut3();
        run.tut35();
        run.tut4();
        run.tut5();
        return run.running;
    }

    var api = {
        start: start, Run: Run, TXT: TXT, prefabPos: prefabPos, rigged: rigged, caughtCount: caughtCount, canLevelUp: canLevelUp,
        LVUP_ID: LVUP_ID, FOURTH_ID: FOURTH_ID, FIFTH_ID: FIFTH_ID, LAYER: LAYER, LAYER_HIGH: LAYER_HIGH, INFO_LAYER: INFO_LAYER,
        PARK_LAYER: PARK_LAYER, BUY_LAYER: BUY_LAYER, REWARD_LAYER: REWARD_LAYER, REWARD_SOURCE: REWARD_SOURCE, ERR: ERR
    };
    // StartScene gốc: TutorialGiveFourthMember.Start chạy sau một khung; tab Home gọi móc ở khung update đầu của nó
    BMTutorial.startScene = start;
    if (typeof BMHomeTab !== 'undefined' && BMHomeTab.hooks) {
        BMHomeTab.hooks.start = function (tab) { return start(tab && tab.lobby, tab); };
    }
    return api;
})();
