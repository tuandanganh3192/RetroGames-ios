// FILE: src/jsGames/BattleMatch/BMHomeTab.js
/**
 * BMHomeTab — tab BATTLE (tab 2, bản đồ) của Battle Match (bản sao Battle Match 3) trên bố cục gốc
 * HorizontalScrollableArea/Container/HomeLayout mà sảnh (BMLobby._buildTab) dựng sẵn rồi truyền node vào: các đảo của
 * LevelListScrollArea/Buttons (Safari zone, chestIsland, FreeGemIsland, rateIsland; ParkIsland + nút báo park do BMParks),
 * nút góc trên (Layout) và mặt nước trôi GonNuoc. Mã gốc decompiled/_global (số theo MonoBehaviour StartScene, m x 100 = px):
 *   HomeTabManager       Init 0x3D2978 rỗng. Nút góc OnShowAchievementClicked 0x3D2B70 / OnShowLeaderboardClicked 0x3D2AF0
 *                        (GPGS) và OnGiftCodeClicked 0x3D2BF0 (GiftCodePopup): spec ẩn cả ba (HIDDEN; ẩn trong BMLayout.quiet
 *                        vì gốc không tắt nút nào nên không kêu OnDisable), các nút còn lại giữ chỗ gốc. SettingIcon /
 *                        highScore tắt sẵn trong scene; removeAdsBtn do tab Shop lo (BMShopTab), AllParkNotiManager do BMParks.
 *   SafariIslandBehavior (Safari zone: nhóm globalZ, tỉ lệ 1,3) .ctor 0x3AAF04: changeIslandDur 0,5, lastTimeChange -1.
 *     Start 0x3AAF38: cityLocalPos = vị trí cityIcon, lockedColor (LevelDesignData #717171), cityIndex = GetMaxUnlockedArea - 1
 *     (BMProfile.maxArea), SetData. Không có Update (peekingDelay / peekingDuration serialize nhưng không dùng).
 *     SetData 0x3AB070 (ci): cityIcon SetSprite("area" + (ci >= GetMaxAvailalbeArea ? 0 : ci)); "coming soon text" bật khi
 *     maxUnlocked <= ci; zoneName "CITY {ci + 1}\n<size=80%>{sao}/{tổng}<sprite=5>" (GetStarInfoByChapter =
 *     BMEconomy.starInfoByChapter); ci < maxAvailable: màu trắng nếu ci < maxUnlocked, không thì lockedColor + chữ "LOCKED";
 *     ci >= maxAvailable: màu đen + "COMING SOON".
 *     OnSafariZoneClicked 0x3AB8C4 (cityIcon và nextCityIcon): ci >= maxUnlocked -> thoại tầng 0 "You must complete all prev
 *     levels before unlocking City {ci + 1}" / "OK" mood 1; không thì LevelMapPopup(ci + 1, tầng 2) (BMLevelMap.open).
 *     OnLeftArrowClicked 0x3AC0E4 / OnRightArrowClicked 0x3ABB1C = ChangeNextCity(-1 / +1) 0x3ABB24: chỉ khi Time.time -
 *     lastTimeChange >= 0,5; next = ci + dấu, < 0 -> maxAvailable, >= maxAvailable + 1 -> 0 (vòng 0..maxAvailable: thấy cả city
 *     COMING SOON); nextCityIcon bật, SetSprite("area" + (next < maxAvailable ? next : 0)), màu next < maxUnlocked trắng /
 *     next == maxAvailable đen / còn lại lockedColor; nextCityIcon đặt ở cityLocalPos + (dấu x screenWidth, 0) rồi DOLocalMove về
 *     cityLocalPos, cityIcon DOLocalMove tới cityLocalPos - (dấu x screenWidth, 0) (0,5 s, OutQuad mặc định DOTween); xong
 *     (<>m__0 0x3AC0F4): tắt nextCityIcon, cityIcon về chỗ, SetData(next). screenWidth = GameTools.screenWidth (lobby.SW), dời
 *     CỤC BỘ (cha tỉ lệ 1,3).
 *   GemIslandBehavior (chestIsland) Init 0x358CC4 (cur, req): "{cur}/{req} <sprite=28>", bar/progressBarWrapper localScale
 *     (Clamp01(cur / req), 1), highlight bật khi req <= cur, chestWrapper BouncingEffect.IsEnabled = req <= cur (set_IsEnabled
 *     0x2BF250: tắt thì Reset, bật khi đang bật thì nảy tiếp). Người gọi Init: AdsShopItemManager.InitProgressBar 0x2A75C4 (Start
 *     của thẻ rương chìa tab Shop + sự kiện 22) và AdsShopItemManager.OnClickWatchAd — clone: lúc dựng tab + sự kiện 22 (KEY).
 *     OnGemIslandClicked 0x358F64: chìa < keyreqperchest (3) -> SetFocus(3, false) (lobby.go(SHOP)) + vùng cuộn Shop
 *     DOLocalMoveY(sectionToContainerLocalPos[4], 0,8 s) (BMShopTab.focusSection(4)); đủ -> AdsShopItemManager.OnClickWatchAd
 *     0x2A7B54: GetChestRewardList(Free) + thẻ tim, trừ 3 chìa (BMEconomy.openFreeChest) -> UniversalRewardPopup(nguồn 1, tầng 3,
 *     bonus true, không tiêu đề, closeWhenFinish false), Init lại đảo + thanh chìa tab Shop (= sự kiện 22).
 *   FreeGemIslandBehavior (FreeGemIsland) .ctor 0x33A23C: delayShowAdsInMin 15, delay 50, gemAmount 10. Start 0x33A308:
 *     countdown 10, island (gemIsland) tắt, lastOfferTime = LASTTIME_OFFER_GEMADS (mặc định bây giờ - 1 ngày).
 *     Update 0x33A694 (chỉ khi đảo chưa hiện): countdown -= dt, <= 0 thì nạp 50 rồi: video thưởng đã tải && TotalMinutes từ
 *     lastOfferTime > 15 (getter 0xCBF960 = ticks / 6e8, kiểm capstone) -> bật đảo (BMEconomy.gemIslandDue).
 *     OnClickWatchAds 0x33A948: thoại tầng 3 "Watch a video to receive free <sprite=0>10" / nút "<sprite=26>" mood 1; OK =
 *     <>m__0 0x33B2FC: nghe 19 / 20 rồi GameAds.ShowRewardBasedVideo 0x33B554 (chưa tải: print "Reward based video ad is not
 *     ready yet" rồi thôi; tải rồi: tắt tiếng + chiếu). IncentivizedResultComplete 0x33ABD4 (xem đủ): tắt đảo, +10 gem
 *     AddSmallNumOfGem (KHÔNG sự kiện 6), ghi LASTTIME_OFFER_GEMADS (BMEconomy.claimGemIsland), thoại tầng 3 "Thank you. Here is
 *     your free gems" / nút "<sprite=0>10" mood 1; OK = <>m__1 0x33B6DC: sfx_buy_gem, sự kiện 6, CollectEffect(10, 6 bản sao,
 *     toả 1 m, từ (0, 0) giữa màn tới gemIcon của GemBar, Gem). Bỏ dở (IncentivezedResultIncomplete 0x33B1B8): chỉ thôi nghe,
 *     đảo vẫn hiện.
 *     VIỆC 19 (anh 09/11/2026): đảo gem dùng CHUNG khoá 'gem' của BMAdShop với thẻ FREE GEMS tab Shop (8 lượt / ngày, hồi 3 phút,
 *     +20 mỗi lượt, +50 thêm ở lượt 4 và 8): đảo hiện khi BMAdShop.state('gem') === 'ready' (BMEconomy.gemIslandDue) và video đã
 *     tải; đang hiện mà lượt bị dùng ở Shop (hết lượt / đang hồi) thì đảo tự ẩn. Thoại mời ghi số của lượt kế (BMAdShop.nextGem);
 *     OK -> BMShopPopups.watchGem (video -> thoại cảm ơn -> +gem, sự kiện 6, gem bay từ đảo về thanh gem). Thiếu BMShopPopups /
 *     BMAdShop (test tab Home nạp riêng) thì đi đường cũ qua BMEconomy.claimGemIsland.
 *   RateIslandBehavior.OnRateIslandClicked 0x3969FC: thoại tầng 0 RATEUS_OFFER (BMData.loc; tiêu đề RATEUS_TITLE — prefab
 *     không có ô tiêu đề), nút "OK" = CallbackOpenStore 0x396BCC (trang Play của game gốc; clone: NativeUtils.rateApp() của
 *     app, theo spec), nút "Later" (LATER) chỉ đóng, mood 0 (Graceful). Hạt 2D_Recovery_01 của đảo (ParticleSystem playOnAwake)
 *     chạy suốt.
 *   WaterDecoBehavior (GonNuoc) speed 0,25 m/s, duration 5,5 s (MonoBehaviour StartScene). Start 0x294C78: gốc = localPosition,
 *     flowFlag true, countdown 0. Update 0x294CD8: chảy -> countdown += dt, x += speed x dt, duration <= countdown thì quay
 *     đầu; quay -> countdown -= dt, x -= speed x dt, countdown <= 0 thì chảy lại và về đúng chỗ gốc.
 *   TutorialGiveFourthMember (StartSceneManager) Start 0x27B5A4 (coroutine, MoveNext 0x281288): yield null; runningTutFlag =
 *     false; InitTut1 / 3 / 35 / 4 / 5 (tutorial sảnh — file khác, qua hooks.start); không tutorial nào chạy -> ShowDailyReward
 *     0x27B648. OnApplicationFocus(true) 0x27B630 khi !runningTutFlag -> ShowDailyReward. ShowDailyReward (BMEconomy.dailyReward:
 *     cần đã qua màn đầu, mỗi ngày một lần) -> UniversalRewardPopup(nguồn 5, tầng 3, bonus true, tiêu đề "DAILY REWARD {ngày}
 *     \n<size=55%>Day 5 contains <size=80%>6<sprite=5> Legendary</size> Tokens"). InitTut1_HomeToBattle 0x27BD2C tắt rateIsland,
 *     keyChestIsland, freeGemIsland (tutHide).
 *
 * Giao diện cho sảnh: {node, onFocus(), refresh(), update(dt), appFocus()} — không có drag (LevelListScrollArea gốc tắt sẵn
 *   tk2dUIScrollableArea: tab không cuộn).
 *   update(dt)     MỌI khung (cả khi tab khác đang hiện: tab gốc luôn active): khung đầu = Start (hạt đảo rate, hooks.start, quà
 *                  ngày); đảo gem, nước; parks.update(dt).
 *   refresh()      sảnh refreshTop: đảo rương chìa + parks.refresh().
 *   appFocus()     'game_on_show' (sảnh chuyển xuống): !tutRunning -> quà ngày. Park tự nghe 'game_on_show' (không chuyển).
 *   dailyReward()  ShowDailyReward: trả popup thưởng hoặc null.
 *   tutHide(on)    InitTut1: ẩn (on) / hiện lại đảo rate, rương chìa, gem.
 *   parks          BMParks.attach(this) (null nếu thiếu BMParks / ParkIsland): tutorial sảnh dùng parks.cityNode() / readyNode() /
 *                  onReady() / openInfo().
 *   BMHomeTab.hooks.start(tab)  (tutorial sảnh gắn vào) chạy các InitTut*, trả true nếu có tutorial đang chạy (runningTutFlag).
 *   tutRunning     runningTutFlag: tutorial sảnh tự đặt lại false khi xong (gốc: <InitTut3_FirstQuest_openPark>m__1 0x280380,
 *                  <InitTut35_levelup>m__4 0x280548, <InitTut4_fourthmem>m__9 0x2809BC) để app quay lại thì có quà ngày.
 *   BMHomeTab.rng  nguồn ngẫu nhiên [0, 1) của rương chìa / quà ngày; test thay bằng hàm cố định.
 * Clone:
 *   - Time.time / Time.deltaTime = đồng hồ tab (this.t), dt kẹp 1/3 s như Time.maximumDeltaTime.
 *   - Video thưởng: BMRewardPopup.ads (cùng cách popup thưởng); thiếu thì coi như chưa tải (đảo gem không hiện).
 *   - Đăng ký sự kiện thuộc sảnh (BMPopups.on(id, fn, lobby)): sảnh rời màn là gỡ.
 *   - refresh() vẽ lại đảo rương chìa: mọi đường đổi chìa đều bắn 22 nên chỉ là chốt an toàn, không thấy khác gốc.
 *   - Thiếu BMEconomy / BMShopPopups / BMRewardPopup / BMLevelMap / BMParks (test sảnh nạp riêng tab): phần đó im, không lỗi.
 * Lỗi bản gốc đã SỬA (đánh số chung với BMRewardPopup / BMLevelMap):
 *   2. Đảo gem: +10 gem cộng thẳng không sự kiện 6, chỉ nút OK của thoại cảm ơn mới bắn 6 (+ CollectEffect); đóng thoại bằng
 *      chạm nền / back / đổi tab thì thanh gem đứng số cũ tới lần sự kiện 6 sau. Các đường đóng đó cũng bắn 6 (không hiệu ứng).
 * Giữ y gốc: city COMING SOON (city 4) và city LOCKED vẫn lật tới được, bấm thì báo "complete all prev levels"; bấm Safari
 * lúc đang lật mở city CŨ (cityIndex chỉ đổi khi tween xong); bấm đảo rương chìa không chặn bấm liền.
 * Không làm: thông báo đẩy cục bộ, analytics (AnalyticRateGame), tắt tiếng trong lúc xem video (như BMRewardPopup), dồn lại
 * hàng nút góc trên sau khi ẩn GPGS / giftcode (giữ chỗ gốc, chừa trống).
 */
var BMHomeTab = function (lobby, node) {
    var L = BMLayout, B = BMPopups, self = this;
    var f = function (p) { return L.find(node, p); };
    this.lobby = lobby;
    this.node = node;
    this.t = 0;                 // Time.time của tab
    this.started = false;       // đã chạy Start (khung đầu)
    this.tutRunning = false;    // runningTutFlag (TutorialGiveFourthMember)
    this.rateFx = null;
    this._buildSafari(f(BMHomeTab.BTNS + 'Safari zone'));
    this._buildChest(f(BMHomeTab.BTNS + 'chestIsland'));
    this._buildGem(f(BMHomeTab.BTNS + 'FreeGemIsland'));
    this._buildRate(f(BMHomeTab.BTNS + 'rateIsland'));
    this._buildWater(f('GonNuoc'));
    // spec: ẩn GPGS (achievement / leaderboard) + giftcode — gốc không tắt nút nào nên ẩn im lặng
    L.quiet(function () {
        BMHomeTab.HIDDEN.forEach(function (p) { var n = f(p); if (n) n.setVisible(false); });
    });
    // AdsShopItemManager.Start -> InitProgressBar -> GemIslandBehavior.Init; sự kiện 22 -> InitProgressBar
    this._chestInit();
    B.on(B.EV.KEY, function () { self._chestInit(); }, lobby);
    this.parks = typeof BMParks !== 'undefined' ? BMParks.attach(this) : null;
    // reskin 03/11: nút Settings / về menu / cheat (cột phải dưới thanh ngọc)
    if (typeof BMSettingTab !== 'undefined' && BMSettingTab.journey) BMSettingTab.journey(lobby, BMLayout.find(node, 'Layout'));
    this._loops();
};

BMHomeTab.BTNS = 'LevelListScrollArea/Buttons/';
// spec 10/10/2026: ẩn nút GPGS (achievement, leaderboard) và giftcode
BMHomeTab.HIDDEN = ['Layout/achievementBtn', 'Layout/leaderboardBtn', 'Layout/giftCodeBtn'];
BMHomeTab.DT_MAX = 1 / 3;           // Time.maximumDeltaTime
BMHomeTab.CHANGE_DUR = 0.5;         // SafariIslandBehavior.changeIslandDur (tween lật + chặn bấm lại)
BMHomeTab.PIN_FADE = 0.12;          // ghim mặt người chơi mờ đi khi lật đảo (reskin 06/11)
BMHomeTab.PIN_TAG = 7306;           // tag action mờ của ghim
BMHomeTab.AREA = 'OfficialSpriteCollection/area';
BMHomeTab.WHITE = '#ffffffff';
BMHomeTab.BLACK = '#000000ff';
BMHomeTab.LOCKED = (BMData.design && BMData.design.colors && BMData.design.colors.lockedColor) || '#717171ff';
BMHomeTab.KEY_TEXT = '<sprite=28>'; // itemToText[Key]
BMHomeTab.SHOP_SECTION = 4;         // OnGemIslandClicked: sectionToContainerLocalPos[4]
BMHomeTab.FREE_SOURCE = 1;          // RewardSource của rương chìa
// fb0911 3b: tiêu đề popup rương đảo (2 dòng như REWARDS sau màn: dòng to trên mặt ruy băng, dòng phụ dưới)
BMHomeTab.CHEST_TITLE = 'REWARDS\n<size=40%>TREASURE CHEST';
// đợt 2 (L1): đảo rương đủ chìa — quầng tia xoay CHEST_RAY_SPD độ/s, tag action CHEST_TAG, 3 lấp lánh quanh rương
// (toạ độ đảo: x, y, cỡ px)
BMHomeTab.CHEST_RAY_SPD = -18;
BMHomeTab.CHEST_TAG = 7307;
BMHomeTab.CHEST_SPARKS = [[-78, 110, 30], [84, 82, 26], [-60, 20, 22]];
BMHomeTab.DAILY_SOURCE = 5;         // RewardSource của quà ngày
BMHomeTab.GEM_FIRST = 10;           // FreeGemIslandBehavior.Start: countdown 10
BMHomeTab.GEM_DELAY = 50;           // delay: nạp lại countdown
BMHomeTab.GEM_AMOUNT = 10;          // gemAmount gốc: chỉ còn dùng khi thiếu BMAdShop (việc 19: BMAdShop.nextGem = 20 / 70)
BMHomeTab.GEM_COPIES = 6;           // CollectEffectData(10, 6, 1 m, ...)
BMHomeTab.GEM_RANGE = 100;          // toả 1 m
BMHomeTab.WATER_SPEED = 25;         // WaterDecoBehavior.speed 0,25 m/s (GonNuoc)
BMHomeTab.WATER_DUR = 5.5;          // duration
// ParticleSystem đặt sẵn trên đảo rate (BMFxData)
BMHomeTab.RATE_FX = 'StartScene/HorizontalScrollableArea/Container/HomeLayout/LevelListScrollArea/Buttons/rateIsland/' +
                    '2D_Recovery_01';
/** Móc của tutorial sảnh: start(tab) chạy InitTut*, trả true nếu có tutorial đang chạy (runningTutFlag). */
BMHomeTab.hooks = { start: null };
/** Nguồn ngẫu nhiên [0, 1) của rương chìa / quà ngày; test thay bằng hàm cố định. */
BMHomeTab.rng = function () { return Math.random(); };
/** tk2dBaseSprite.color = c ('#rrggbbaa') lên hình đang có của node (giữ trong node._col). */
BMHomeTab.color = function (node, c) {
    if (!node) return;
    node._col = c;
    var v = node._vis;
    if (!v) return;
    v.setColor(cc.color(parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)));
    v.setOpacity(c.length >= 9 ? parseInt(c.substr(7, 2), 16) : 255);
};
BMHomeTab.sound = function (name) { if (typeof BMSound !== 'undefined' && BMSound.play) BMSound.play(name); };

BMHomeTab.prototype = {
    // ================================================================== giao diện tab
    /** Sảnh vừa chuyển sang tab này: gốc không làm gì. */
    onFocus: function () {},
    /**
     * Wow 05/11 — vào sảnh / quay lại trang Journey (t0 = trễ đầu, list = nơi ghi node cho lobby.introSnap): biển MONSTER
     * RANCH + sao rơi xuống nảy, chạm thì loé + chùm lấp lánh; đảo trại, đảo Route, bảng trạng thái trại, ba đảo nhỏ, cột nút
     * phải bung so le (chỉ tỉ lệ: tâm đảo không dời, vùng chạm theo tâm). Đảo bung chậm nhất 0,3 s (cho chạm ngay).
     */
    intro: function (t0, list) {
        var F = BMLayout.fx, L = BMLayout, S = BM_FX.STEP, f = function (p) { return L.find(this.node, p); }.bind(this);
        var B = BMHomeTab.BTNS, pk = f(B + 'ParkIsland'), board = pk ? L.find(pk, 'parkBoard') : null;
        t0 = t0 || 0;
        if (board) {
            F.slide(board, 0, 320, t0, list, 0.5);
            F.slide(L.find(pk, 'StarListManager'), 0, 320, t0 + 0.05, list, 0.5);
            // trong nhóm globalZ của đảo trại: dz -3 = trước mọi hình của nhóm (mũi tên -2,4)
            F.flare(pk, board.getPositionX(), board.getPositionY(), 0, { s: 520, delay: t0 + 0.4, op: 200, dz: -3 });
            F.burst(pk, board.getPositionX(), board.getPositionY(), 0, { delay: t0 + 0.42, r: 230, n: 9, s: 52, dz: -3 });
        }
        if (pk) {
            F.pop(L.find(pk, 'parkIslandContent'), t0 + 0.04, { from: 0.3 }, list);
            F.pop(L.find(pk, 'dialog'), t0 + 0.22, null, list);
        }
        F.pop(f(B + 'Safari zone'), t0 + 0.08, { from: 0.3 }, list);
        F.pop(f(B + 'chestIsland'), t0 + 0.14, { from: 0.2 }, list);
        F.pop(f(B + 'rateIsland'), t0 + 0.18, { from: 0.2 }, list);
        F.pop(f(B + 'FreeGemIsland'), t0 + 0.22, { from: 0.2 }, list);
        ['Layout/homeSet', 'Layout/homeCheat', 'Layout/AllParkNotiManager'].forEach(function (p, i) {
            F.pop(f(p), t0 + 0.12 + i * S, null, list);
        });
    },
    /**
     * Wow 05/11 — vòng lặp nhẹ của trang Journey (dựng một lần): nút trạng thái trại bấm được (READY / COLLECT! / thu đá)
     * thở, vệt sáng quét biển MONSTER RANCH, sao lấp lánh quanh biển + trên đảo Route + vài chỗ trên biển, ba đảo nhỏ nhún
     * lệch nhịp.
     */
    _loops: function () {
        var F = BMLayout.fx, L = BMLayout, node = this.node, B = BMHomeTab.BTNS, i;
        var f = function (p) { return L.find(node, p); }, pk = f(B + 'ParkIsland'), sf = f(B + 'Safari zone'), btns = f('LevelListScrollArea/Buttons');
        if (pk) {
            ['dialog/ready obj', 'dialog/collect now obj', 'dialog/collect stone obj'].forEach(function (p, i) {
                F.breathe(L.find(pk, p), 1.0 + i * 0.1);
            });
            var board = L.find(pk, 'parkBoard');
            if (board) {
                F.shine(board, { delay: 1.3, gap: 4.2, dz: -3, op: 150 });
                var bx = board.getPositionX(), by = board.getPositionY();
                [[-205, 70, 40], [190, -40, 34], [150, 95, 26]].forEach(function (q, i) {
                    F.twinkle(pk, bx + q[0], by + q[1], 0, { s: q[2], delay: 1.0 + i * 0.6, dz: -3 });
                });
            }
        }
        if (sf) {
            // đảo Route (tỉ lệ 1,3): quanh đỉnh đảo, dưới biển tên
            [[-150, -120, 30], [165, -175, 26]].forEach(function (q, i) {
                F.twinkle(sf, q[0], q[1], 0, { s: q[2], delay: 1.4 + i * 0.7, dz: -3 });
            });
        }
        if (btns) {
            // mặt biển giữa các đảo (toạ độ Buttons): hạt nhỏ, nghỉ dài
            var sea = [[330, 1290, 28], [-430, 820, 24], [420, 640, 26], [-260, 180, 22], [250, 120, 24]];
            for (i = 0; i < sea.length; i++) F.twinkle(btns, sea[i][0], sea[i][1], 900, { s: sea[i][2], delay: 0.9 + i * 0.45 });
        }
        F.bob(f(B + 'rateIsland'), 0.9, 6, 1.9);
        F.bob(f(B + 'chestIsland'), 1.3, 5, 2.2);
        F.bob(f(B + 'FreeGemIsland'), 1.6, 6, 1.7);
    },
    /** Số liệu hồ sơ đổi (lobby.refreshTop). */
    refresh: function () {
        this._chestInit();
        if (this.parks) this.parks.refresh();
    },
    update: function (dt) {
        var d = Math.min(dt, BMHomeTab.DT_MAX), g = this.gem;
        this.t += d;
        if (!this.started) {
            this.started = true;
            this._start();
        }
        // FreeGemIslandBehavior.Update: GameObject FreeGemIsland bị tắt (Tut1) thì không chạy
        if (g.node && g.node.isVisible()) this._gemTick(d);
        this._waterTick(d);
        if (this.parks) this.parks.update(dt);
    },
    /** TutorialGiveFourthMember.OnApplicationFocus(true) 0x27B630. */
    appFocus: function () {
        if (!this.tutRunning) this.dailyReward();
    },
    /** ShowDailyReward 0x27B648: hôm nay chưa nhận (và đã qua màn đầu) -> UniversalRewardPopup tầng 3. */
    dailyReward: function () {
        if (typeof BMEconomy === 'undefined' || !this._canReward()) return null;
        var d = BMEconomy.dailyReward(BMHomeTab.rng);
        if (!d) return null;
        var lb = this.lobby;
        return this._reward({
            rewards: d.rewards, source: BMHomeTab.DAILY_SOURCE, bonus: true, layer: 3,
            // wow 05/11: popup mở cùng khung đầu nên che hết lượt vào sảnh — đóng popup thì sảnh vào lại (BMLobby.replayIntro)
            onClose: function () { if (lb && lb.replayIntro) lb.replayIntro(); },
            // reskin (mockup bm_m_daily, anh 03/11 "text không đều"): phụ đề một cỡ, "6 * Legendary" tô vàng
            title: 'DAILY REWARD ' + d.day + '\n<size=40%><color=#ffffffff>Day 5 contains <color=#ffd54aff>6' +
                   BMPopups.ITEM_TEXT[32] + ' Legendary<color=#ffffffff> Tokens'
        });
    },
    /** InitTut1_HomeToBattle: rateIsland / keyChestIsland / freeGemIsland SetActive(false) (on = true). */
    tutHide: function (on) {
        [this.rate.node, this.chest.node, this.gem.node].forEach(function (n) { if (n) n.setVisible(!on); });
    },

    // ================================================================== tiện ích
    /** Start của các MonoBehaviour chạy theo khung (coroutine TutorialGiveFourthMember.Start sau yield null). */
    _start: function () {
        this._rateFxStart();
        var h = BMHomeTab.hooks.start;
        this.tutRunning = !!(h && h(this));
        if (!this.tutRunning) this.dailyReward();
    },
    _canReward: function () {
        return typeof BMShopPopups !== 'undefined' || (typeof BMRewardPopup !== 'undefined' && !!BMRewardPopup && !!BMRewardPopup.open);
    },
    /** SignalManager.OpenUniversalRewardPopup (BMShopPopups.reward -> BMRewardPopup.open). */
    _reward: function (o) {
        if (typeof BMShopPopups !== 'undefined') return BMShopPopups.reward(this.lobby, o);
        if (typeof BMRewardPopup !== 'undefined' && BMRewardPopup && BMRewardPopup.open) return BMRewardPopup.open(this.lobby, o);
        return null;
    },
    _ads: function () {
        return typeof BMRewardPopup !== 'undefined' && BMRewardPopup && BMRewardPopup.ads ? BMRewardPopup.ads : null;
    },

    // ================================================================== Safari zone (SafariIslandBehavior)
    _buildSafari: function (root) {
        var L = BMLayout, self = this;
        var s = this.safari = { node: root, city: L.find(root, 'CityIcon'), next: L.find(root, 'nextCityIcon'),
                                name: L.find(root, 'islandTitleFrame/zoneName'), soon: L.find(root, 'coming soon text'),
                                idx: 0, last: -1, pos: cc.p(0, 0), busy: false };
        if (!root) return;
        // Start: cityLocalPos, cityIndex = GetMaxUnlockedArea - 1, SetData
        if (s.city) s.pos = cc.p(s.city.getPositionX(), s.city.getPositionY());
        // reskin (03/11 anh): ghim chân dung trên đảo ROUTE (trainerPin, bm_layout.py RESKIN_ADD) nhún lên xuống như đang
        // trỏ vào vùng đất — 12 cục bộ (x1,3 = 15,6 thiết kế) mỗi chiều 0,6 s
        var pin = s.pin = L.find(root, 'trainerPin');
        s.pinOn = !!pin;
        if (pin) pin.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.6, 0, 12).easing(cc.easeSineInOut()),
                                                            cc.moveBy(0.6, 0, -12).easing(cc.easeSineInOut()))));
        // nút trong cây Safari zone (ParkIsland cũng có OnLeft/RightArrowClicked: không bind trên cả HomeLayout)
        this.lobby.scope.bind(root, {
            OnSafariZoneClicked: function () { self._safariClick(); },
            OnLeftArrowClicked: function () { self._safariChange(-1); },
            OnRightArrowClicked: function () { self._safariChange(1); }
        });
        // reskin (anh 03/11: "ấn mũi tên hay bị vào gui"): vùng chạm đảo (CityIcon x1,71) phủ lên hai mũi tên và đăng ký
        // sau -> mũi tên xét trước
        ['leftArrow', 'rightArrow'].forEach(function (k) { self.lobby.scope.topmost(L.find(root, k)); });
        this._safariSet(BMProfile.maxArea() - 1);
    },
    /** SetData 0x3AB070. */
    _safariSet: function (ci) {
        var s = this.safari, H = BMHomeTab, L = BMLayout, P = BMProfile, unl = P.maxArea(), avail = P.maxAvailableArea();
        var info = typeof BMEconomy !== 'undefined' ? BMEconomy.starInfoByChapter(ci) : { earned: 0, total: 0 };
        s.idx = ci;
        BMPopups.setSprite(s.city, H.AREA + (avail <= ci ? 0 : ci));
        if (s.soon) s.soon.setVisible(unl <= ci);
        L.setText(s.name, 'ROUTE ' + (ci + 1) + '\n<size=80%>' + info.earned + '/' + info.total + BMPopups.ITEM_TEXT[32]);
        // ghim mặt người chơi chỉ đứng trên đảo ĐÃ MỞ (anh 06/11: sang đảo khoá ghim đè chữ LOCKED)
        if (ci < unl) this._pinShow(true);
        if (ci < avail) {
            H.color(s.city, ci < unl ? H.WHITE : H.LOCKED);
            if (!(ci < unl)) L.setText(s.soon, 'LOCKED');
        } else {
            H.color(s.city, H.BLACK);
            L.setText(s.soon, 'COMING SOON');
        }
    },
    /** OnSafariZoneClicked 0x3AB8C4. */
    _safariClick: function () {
        var s = this.safari;
        if (BMProfile.maxArea() <= s.idx) {
            BMPopups.dialog(this.lobby, { text: 'You must complete all prev levels before unlocking Route ' + (s.idx + 1),
                                          ok: 'OK', mood: 1, layer: 0 });
            return;
        }
        if (typeof BMLevelMap !== 'undefined' && BMLevelMap.open) BMLevelMap.open(this.lobby, s.idx + 1, 2);
    },
    /** ChangeNextCity(dấu) 0x3ABB24 + <>m__0 0x3AC0F4. */
    _safariChange: function (dir) {
        var s = this.safari, H = BMHomeTab, P = BMProfile, self = this, cp = s.pos;
        if (!(H.CHANGE_DUR <= this.t - s.last)) return;
        s.last = this.t;
        var unl = P.maxArea(), avail = P.maxAvailableArea(), next = s.idx + dir;
        if (next < 0) next = avail;
        if (avail + 1 <= next) next = 0;
        var sw = this.lobby.SW || (this.lobby.hx ? this.lobby.hx * 2 : 1080), ease = cc.easeQuadraticActionOut;
        // ghim mặt người chơi mờ nhanh khi đảo trượt đi; đảo tới đã mở thì _safariSet cho ghim bung lại, khoá thì ẩn luôn
        this._pinShow(false);
        if (s.next) {
            s.next.setVisible(true);
            BMPopups.setSprite(s.next, H.AREA + (next < avail ? next : 0));
            H.color(s.next, next < unl ? H.WHITE : (next === avail ? H.BLACK : H.LOCKED));
            s.next.stopAllActions();
            s.next.setPosition(cp.x + dir * sw, cp.y);
            s.next.runAction(cc.moveTo(H.CHANGE_DUR, cp.x, cp.y).easing(ease()));
        }
        s.busy = true;
        if (!s.city) { this._safariDone(next); return; }
        s.city.runAction(cc.sequence(cc.moveTo(H.CHANGE_DUR, cp.x - dir * sw, cp.y).easing(ease()),
                                     cc.callFunc(function () { self._safariDone(next); })));
    },
    _safariDone: function (next) {
        var s = this.safari;
        if (s.next) s.next.setVisible(false);
        if (s.city) s.city.setPosition(s.pos.x, s.pos.y);
        s.busy = false;
        this._safariSet(next);
    },
    /**
     * Ghim mặt người chơi (trainerPin) trên đảo Route (anh 06/11: "khi ấn mũi tên sang đảo chưa mở ở sảnh thì navigation mặt
     * người chơi ẩn đi"): on false = mờ nhanh PIN_FADE rồi ẩn; on true (đảo đã mở) = hiện lại, bung từ nhỏ (nhún lên xuống
     * vẫn chạy trên node ghim). Hình là con _vis (độ mờ không lan từ node xuống con trên JSB).
     */
    _pinShow: function (on) {
        var s = this.safari, pin = s.pin, v = pin && pin._vis;
        if (!pin || s.pinOn === on) return;
        s.pinOn = on;
        if (v) v.stopActionByTag(BMHomeTab.PIN_TAG);
        if (!on) {
            if (!v) { pin.setVisible(false); return; }
            var a = cc.sequence(cc.fadeTo(BMHomeTab.PIN_FADE, 0), cc.callFunc(function () { pin.setVisible(false); }));
            a.setTag(BMHomeTab.PIN_TAG);
            v.runAction(a);
            return;
        }
        if (v) v.setOpacity(255);
        pin.setVisible(true);
        BMLayout.fx.pop(pin, 0, { from: 0.3, over: 1.12 });
    },

    // ================================================================== đảo rương chìa (GemIslandBehavior)
    _buildChest: function (root) {
        var L = BMLayout, self = this;
        this.chest = { node: root, text: L.find(root, 'bar/progressText'), bar: L.find(root, 'bar/progressBarWrapper'),
                       hl: L.find(root, 'bar/highlight'), wrap: L.find(root, 'chestWrapper'), on: false, keys: -1,
                       // đợt 2 (L1): thanh chìa (ẩn khi đủ), quầng tia + quầng sáng sau rương, nút vàng OPEN! (bm_layout.py)
                       barN: L.find(root, 'bar'), rays: L.find(root, 'chestRays'), glow: L.find(root, 'chestGlow'),
                       btn: L.find(root, 'openBtn'), sparks: null };
        var g = this.chest.glow && this.chest.glow._vis;
        if (g && g.setBlendFunc && cc.SRC_ALPHA !== undefined) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        if (root) this.lobby.scope.bind(root, { OnGemIslandClicked: function () { self._chestClick(); } });
    },
    /** Init(chìa, keyreqperchest) 0x358CC4. */
    _chestInit: function () {
        var c = this.chest, P = BMProfile, cur = P.item(P.KEY_ITEM), req = BMData.mc.keyreqperchest, on = req <= cur;
        if (!c.node) return;
        c.keys = cur;
        BMLayout.setText(c.text, cur + '/' + req + ' ' + BMHomeTab.KEY_TEXT);
        // reskin (mockup bm_m_lobby): thanh chìa là viên thuốc xanh 9-slice — co bề dài (kéo scaleX làm méo đầu tròn)
        var k = Math.max(0, Math.min(1, cur / req)), pb = c.bar && BMLayout.find(c.bar, 'progressBar');
        if (pb && pb._def && pb._def.sl) BMLayout.sliceSize(pb, pb._def.dim[0] * k);
        else if (c.bar) c.bar.setScale(k, 1);
        // gốc: highlight (chip xanh kéo giãn, FlashingEffect nháy vuông 0,3 s) bật khi đủ chìa + BouncingEffect rương.
        // Đợt 2 (anh 06/11 "nút đủ chìa xấu, nháy xấu", mockup gen/fb0611b/bm_m_chest): highlight tắt hẳn; đủ chìa thì thanh
        // chìa nhường chỗ nút vàng OPEN!, quầng tia xoay + quầng sáng sau rương, lấp lánh, rương nhún bật (_chestFx)
        if (c.hl) c.hl.setVisible(false);
        if (c.barN) c.barN.setVisible(!on);
        // chỉ đổi khi khác (bật lại khi đang bật không chạy lại từ đầu)
        if (c.on !== on) {
            c.on = on;
            this._chestFx(on);
        }
    },
    /** Hoạt cảnh đảo rương đủ chìa (dựng / dừng khi trạng thái đổi; vòng lặp là RepeatForever ngoài cùng). */
    _chestFx: function (on) {
        var c = this.chest, L = BMLayout, F = L.fx, i;
        [c.rays, c.glow, c.btn].forEach(function (n) { if (n) n.setVisible(on); });
        if (c.sparks) c.sparks.forEach(function (n) { if (n) n.setVisible(on); });
        var rv = c.rays && c.rays._vis, gv = c.glow && c.glow._vis, w = c.wrap;
        if (c.rays) L.spin(c.rays, on, BMHomeTab.CHEST_RAY_SPD);
        if (rv) {
            rv.stopActionByTag(BMHomeTab.CHEST_TAG);
            if (on) {
                var ra = cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 230), cc.fadeTo(0.8, 170)));
                ra.setTag(BMHomeTab.CHEST_TAG);
                rv.runAction(ra);
            }
        }
        if (c.glow) {
            c.glow.stopActionByTag(BMHomeTab.CHEST_TAG);
            c.glow.setScale(1);
            if (on) {
                var ga = cc.repeatForever(cc.sequence(cc.scaleTo(0.6, 1.05), cc.scaleTo(0.6, 0.9)));
                ga.setTag(BMHomeTab.CHEST_TAG);
                c.glow.runAction(ga);
            }
        }
        if (gv) {
            gv.stopActionByTag(BMHomeTab.CHEST_TAG);
            if (on) {
                var go = cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 200), cc.fadeTo(0.6, 120)));
                go.setTag(BMHomeTab.CHEST_TAG);
                gv.runAction(go);
            }
        }
        if (w) {
            // rương nhún bật (thay BouncingEffect tuyến tính): bẹp - bật lên 16 px - đáp, nghỉ 1 s; scaleTo tuyệt đối x tỉ lệ gốc
            var s0 = c.wrapS || (c.wrapS = [w.getScaleX(), w.getScaleY(), w.getPositionX(), w.getPositionY()]);
            w.stopActionByTag(BMHomeTab.CHEST_TAG);
            w.setScale(s0[0], s0[1]);
            w.setPosition(s0[2], s0[3]);
            if (on) {
                var hop = cc.repeatForever(cc.sequence(cc.scaleTo(0.12, s0[0] * 1.08, s0[1] * 0.9),
                                                       cc.spawn(cc.scaleTo(0.18, s0[0] * 0.95, s0[1] * 1.08), cc.moveBy(0.18, 0, 16)),
                                                       cc.spawn(cc.scaleTo(0.2, s0[0], s0[1]), cc.moveBy(0.2, 0, -16)),
                                                       cc.delayTime(1.0)));
                hop.setTag(BMHomeTab.CHEST_TAG);
                w.runAction(hop);
            }
        }
        if (on && c.btn && !c.btnFx) {
            c.btnFx = true;
            F.breathe(c.btn, 0, 1.06, 1.2);
            F.shine(c.btn, { gap: 2.2 });
        }
        if (on && !c.sparks && c.node) {
            c.sparks = [];
            var sp = BMHomeTab.CHEST_SPARKS;
            for (i = 0; i < sp.length; i++) c.sparks.push(F.twinkle(c.node, sp[i][0], sp[i][1], 80, { s: sp[i][2], delay: i * 0.5 }));
        }
    },
    /** OnGemIslandClicked 0x358F64 (+ AdsShopItemManager.OnClickWatchAd 0x2A7B54 khi đủ chìa). */
    _chestClick: function () {
        var lb = this.lobby, P = BMProfile, st, list;
        if (P.item(P.KEY_ITEM) < BMData.mc.keyreqperchest) {
            lb.go(lb.SHOP);
            st = lb.tabs[lb.SHOP];
            if (st && st.focusSection) st.focusSection(BMHomeTab.SHOP_SECTION);
            return;
        }
        if (typeof BMEconomy === 'undefined' || !this._canReward()) return;
        list = BMEconomy.openFreeChest(BMHomeTab.rng);
        if (!list) return;
        // fb0911 3b (soát máy v51: "Popup rương ĐẢO SẢNH không có tiêu đề"): ruy băng teal như popup thưởng sau màn
        this._reward({ rewards: list, source: BMHomeTab.FREE_SOURCE, title: BMHomeTab.CHEST_TITLE, bonus: true, layer: 3 });
        // GemIslandBehavior.Init + thanh chìa tab Shop (InitProgressBar) = sự kiện 22
        BMPopups.trigger(BMPopups.EV.KEY);
    },

    // ================================================================== đảo gem xem video (FreeGemIslandBehavior)
    _buildGem: function (root) {
        var self = this, g = this.gem = { node: root, island: BMLayout.find(root, 'gemIsland'), showing: false,
                                         cd: BMHomeTab.GEM_FIRST };
        if (!root) return;
        // Start: island.SetActive(false) (không có tween: không kêu)
        if (g.island) g.island.setVisible(false);
        this.lobby.scope.bind(root, { OnClickWatchAds: function () { self._gemClick(); } });
    },
    /** Update 0x33A694 (đảo chưa hiện). Việc 19: đảo đang hiện mà lượt 'gem' không còn ready (dùng ở Shop) thì ẩn. */
    _gemTick: function (dt) {
        var g = this.gem, A;
        if (g.showing) {
            if (typeof BMEconomy !== 'undefined' && !BMEconomy.gemIslandDue()) this._gemHide();
            return;
        }
        g.cd -= dt;
        if (g.cd > 0) return;
        g.cd = BMHomeTab.GEM_DELAY;
        A = this._ads();
        if (!A || !A.rewardedReady()) return;
        if (typeof BMEconomy === 'undefined' || !BMEconomy.gemIslandDue()) return;
        g.showing = true;
        if (g.island) g.island.setVisible(true);
    },
    _gemHide: function () {
        var g = this.gem;
        g.showing = false;
        if (g.island) g.island.setVisible(false);
    },
    /** Số gem của lượt kế: BMAdShop.nextGem (việc 19), thiếu thì gemAmount gốc. */
    _gemNext: function () {
        return typeof BMAdShop !== 'undefined' && BMAdShop ? BMAdShop.nextGem() : BMHomeTab.GEM_AMOUNT;
    },
    /** OnClickWatchAds 0x33A948. */
    _gemClick: function () {
        var self = this, T = BMPopups.ITEM_TEXT;
        BMPopups.dialog(this.lobby, {
            text: 'Watch a video to receive free ' + T[0] + this._gemNext(), ok: T[18], mood: 1, layer: 3,
            onOk: function () { self._gemWatch(); }
        });
    },
    /** <OnClickWatchAds>m__0 0x33B2FC -> GameAds.ShowRewardBasedVideo 0x33B554. Việc 19: qua BMShopPopups.watchGem (chung FREE GEMS). */
    _gemWatch: function () {
        var A = this._ads(), self = this, g = this.gem;
        var sp = typeof BMShopPopups !== 'undefined' && BMShopPopups && BMShopPopups.watchGem ? BMShopPopups : null;
        if (sp && typeof BMAdShop !== 'undefined' && BMAdShop) {
            sp.watchGem(this.lobby, { layer: 3, from: g.island || g.node, onDone: function () { self._gemHide(); } });
            return;
        }
        if (!A || !A.rewardedReady()) { cc.log('Reward based video ad is not ready yet'); return; }
        A.rewarded(function (ok) {
            // IncentivezedResultIncomplete: chỉ thôi nghe, đảo vẫn hiện
            if (!ok || (self.lobby.isRunning && !self.lobby.isRunning())) return;
            self._gemDone();
        });
    },
    /** IncentivizedResultComplete 0x33ABD4 + <IncentivizedResultComplete>m__1 0x33B6DC (đường cũ, thiếu BMShopPopups). */
    _gemDone: function () {
        var lb = this.lobby, B = BMPopups, EV = B.EV, H = BMHomeTab, n = H.GEM_AMOUNT;
        this._gemHide();
        if (typeof BMEconomy !== 'undefined') n = BMEconomy.claimGemIsland();
        return B.dialog(lb, {
            text: 'Thank you. Here is your free gems', ok: B.ITEM_TEXT[0] + n, mood: 1, layer: 3,
            onOk: function () {
                H.sound('sfx_buy_gem');
                B.trigger(EV.GEM);
                B.collect(lb, { x: 0, y: 0, to: 'gem', q: n, n: H.GEM_COPIES, r: H.GEM_RANGE, type: 0 });
            },
            // SỬA 2: chạm nền / back / đổi tab cũng cho thanh gem đọc lại số (gốc: closeMethod null)
            onCancel: function () { B.trigger(EV.GEM); }
        });
    },

    // ================================================================== đảo rate (RateIslandBehavior)
    _buildRate: function (root) {
        var self = this;
        this.rate = { node: root, fx: BMLayout.find(root, '2D_Recovery_01') };
        if (root) this.lobby.scope.bind(root, { OnRateIslandClicked: function () { self._rateClick(); } });
    },
    /** Hạt 2D_Recovery_01 (playOnAwake, lặp) ở chỗ node của nó trên đảo. */
    _rateFxStart: function () {
        var r = this.rate, ph = r.fx;
        if (!r.node || typeof BMParticle === 'undefined') return;
        this.rateFx = BMParticle.play(BMHomeTab.RATE_FX, r.node, ph ? ph.getPositionX() : 0, ph ? ph.getPositionY() : 0,
                                      { z: ph && ph._def ? BMLayout.zOrder(ph._def) : 0 });
    },
    /** OnRateIslandClicked 0x3969FC; OK = CallbackOpenStore 0x396BCC (clone: NativeUtils.rateApp). */
    _rateClick: function () {
        // reskin (mockup bm_m_rate, anh 03/11 "popup rate sao chưa vẽ lại"): popup RATE US! riêng (BMLayoutData 'ratepopup',
        // bm_layout.py RESKIN_NEW) thay thoại chung RATEUS_OFFER; RATE hoặc chạm một ngôi sao = mở trang store
        // (NativeUtils.rateApp như nút OK cũ), LATER / chạm nền / back = đóng.
        var p = BMPopups.open(this.lobby, 'ratepopup', { layer: 0 });
        function rate() {
            if (p.closed) return;
            p.close();
            if (typeof NativeUtils !== 'undefined' && NativeUtils.rateApp) NativeUtils.rateApp();
        }
        function later() { if (!p.closed) p.close(); }
        p.bind({ OnRateClicked: rate, OnStarClicked: rate, OnLaterClicked: later });
        p.onBack = later;
        // wow 05/11: linh vật bung + loé, chữ, 5 sao bung lần lượt (mỗi sao một chùm lấp lánh) rồi lấp lánh mãi, RATE thở
        var F = BMLayout.fx, f = function (s) { return p.find('frame/' + s); }, t0 = BM_FX.LAND, k;
        F.head(f('head'), t0, { dy: 30 });
        F.popup(p, { t0: t0 + 0.1, items: [f('titleText'), f('subText')], main: null });
        for (k = 0; k < 5; k++) {
            var st = f('star' + k), d = t0 + 0.3 + k * 0.09;
            if (!st) continue;
            F.pop(st, d, { from: 0.2, over: 1.25 });
            F.burst(st.getParent(), st.getPositionX(), st.getPositionY(), 30, { delay: d + 0.12, n: 5, r: 80, s: 30 });
            F.twinkle(st.getParent(), st.getPositionX() + 34, st.getPositionY() + 30, 30, { s: 30, delay: 1.2 + k * 0.5 });
        }
        F.popup(p, { t0: t0 + 0.75, items: [f('laterBtn')], main: f('rateBtn') });
        return p;
    },

    // ================================================================== GonNuoc (WaterDecoBehavior)
    _buildWater: function (n) {
        this.water = { node: n, x0: n ? n.getPositionX() : 0, y0: n ? n.getPositionY() : 0, flow: true, cd: 0 };
    },
    /** Update 0x294CD8 (Vector3.right x speed x dt, cha tỉ lệ 1: cùng trục x cục bộ). */
    _waterTick: function (dt) {
        var w = this.water, n = w.node, d = BMHomeTab.WATER_SPEED * dt;
        if (!n) return;
        if (!w.flow) {
            w.cd -= dt;
            n.setPositionX(n.getPositionX() - d);
            if (w.cd <= 0) {
                w.flow = true;
                n.setPosition(w.x0, w.y0);
            }
        } else {
            w.cd += dt;
            n.setPositionX(n.getPositionX() + d);
            if (BMHomeTab.WATER_DUR <= w.cd) w.flow = false;
        }
    }
};
