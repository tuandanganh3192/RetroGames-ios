// FILE: src/jsGames/BattleMatch/BMShopTab.js
/**
 * BMShopTab — tab SHOP (tab 3, ShopTabManager gốc) trên bố cục gốc HorizontalScrollableArea/Container/ShopLayout mà sảnh
 * (BMLobby._buildTab) dựng sẵn rồi truyền node vào. Mã gốc decompiled/_global (số theo MonoBehaviour StartScene):
 *   ShopTabManager.Init 0x3B0EFC: nghe 7 (SetupShopData) + 3002 (OnSceneTabFocused 0x3B1FEC: chấm đỏ + HighlightNewItems —
 *     sảnh làm trong BMLobby._focused rồi gọi highlightNew()). Chấm đỏ = !cờ 1 || !cờ 4 (BMLobby._shopFlags nghe 7 TRƯỚC
 *     tab nên chạy SAU, đọc cờ tab vừa đặt).
 *   SetupShopData 0x3B1118 (dựng tab + mỗi sự kiện 7 UpdateShop): Init quái, special offer, item, gem, line theo thứ tự đó
 *     rồi xếp dọc từ mục quái (y cục bộ 0), disBetweenSection 0 (px, 1 m = 100). Gốc: SO = quái - 560; item = SO (- 560 nếu
 *     có gói ưu đãi); gem = item - 1300; line = gem - 1012,6; thẻ rương chìa (con của SO) = line - 560; remove ads = thẻ rương
 *     chìa - 560 - 50; ContentLength = tổng (vùng nhìn 1330: cuộn tối đa = dài - 1330).
 *     VIỆC 19 (anh 09/11/2026, bỏ IAP -> video thưởng, xem BMAdShop / BMShopPopups): mục item còn 4 thẻ một hàng (cao 560 như
 *     mọi mục), mục gem = MỘT thẻ FREE GEMS (cao 560), thẻ Remove Ads bỏ hẳn (bm_layout 'Remove ad Section' off) -> item = SO
 *     (- 560 nếu có gói); gem = item - 560; line = gem - 560; rương chìa = line - 560; dài = 5 x 560 (+ 560 có gói).
 *     Đích cuộn (sectionToContainerLocalPos theo ShopSectionType Monster 0 / SpecialOffer 1 / Item 2 / Gem 3 / Line 4):
 *     container cục bộ - (y mục - y quái) - lề (SO: bản GameObject lùi 1 m; item / gem / line: SetSectionPosition, bản
 *     Vector3 lùi 2 m) -> 0 / 460 / 360 / 920 / 1480 (có gói: 0 / 460 / 920 / 1480 / 2040). "+" thanh gem / OutOfGem cuộn
 *     tới mục 3 = thẻ FREE GEMS.
 *     SetFocus 0x3B1F04: container DOLocalMoveY(đích, 0,8 s) ease mặc định OutQuad, không kẹp, không dừng quán tính khác.
 *   MonsterSectionScrollElement (mục quái): Init lần đầu (SetupMonsterShop 0x2E067C): cao 5,6 m, 3 bản sao thẻ mẫu cùng cha ở
 *     x thế giới = x mẫu + |x mẫu| x i (-293 / 0 / 293), tắt thẻ mẫu (tween OnDisable kêu như gốc), UpdateMonsterShopData;
 *     lần sau chỉ làm lại khi đã quá updateDelayInSecond 28800 s từ lastUpdateMonsterTime.
 *     GetMonsterList 0x2E0C08: mã = DayOfYear x 10 + (giờ < 8 ? 1 : giờ < 16 ? 2 : 3); lastUpdate = đầu khung 8 giờ (bây giờ -
 *     giờ - phút - giây, giữ mili giây; + 8 h nếu 8 <= giờ <= 15, + 16 h nếu giờ > 15); countdown 0; mã khác
 *     LUPDATE_MONLIST_DAY (mặc định -1) thì ghi mã + cờ 1 (clickedNewDailyStore) = false (chấm đỏ: quái mới).
 *     Update 0x2E2094: countdown -= dt, <= 0 thì nạp 60 s, còn = lastUpdate + 8 h - bây giờ: TotalSeconds <= 0 -> sự kiện 7,
 *     không thì "New monsters will appear in {Hours}H:{Minutes:D2}MIN" (getter TimeSpan 0xcbf68c / 0xcbf76c, kiểm capstone).
 *     HighlightNewItems 0x2E1F10: Sequence callback 0 / 0,6 / 1,2 s: SkillButtonRecoverEffect ở chest của thẻ 0 / 1 / 2.
 *   MonsterShopItemManager.Init 0x2E1A94 (thẻ i = shopSlot i = MatchChestData i): 2 "Golden\n<size=70%>Chest" chest_31 /
 *     chest_32, chest scale 1,2; 1 "Silver..." 21 / 22, 1,1; 0 "Bronze..." 11 / 12 (scale giữ). Giá = giá + "<sprite=0>",
 *     màu GetPriceTextColor (thiếu gem outOfGemTextColor, đủ trắng) — tô lại mỗi sự kiện 6 (FirstInit nghe 6).
 *     OnClickBuy 0x2E2984 -> BuyMonsterPopup tầng 0 (BMShopPopups.buyMonster).
 *   SpecialOfferScrollElement.Init 0x41D35C (mỗi setup): bật mục, cao 0; IsBundleAvailable (BMEconomy.specialOffer) -> cao
 *     + 5,6 m, bật thẻ gói, BundleShopItemManager.Init(LAST_BUNDLEID), LASTDAY_OFFERBUNDLE (mặc định -1) khác DayOfYear thì ghi
 *     + cờ 4 (checkedBundleOffer) = false; không có gói thì tắt thẻ gói. Thẻ rương chìa luôn bật, cao + 5,6 m.
 *   BundleShopItemManager: SetChest 0x2C4A00 (chestid 2 "Golden Chest" chest_31 / 32 chestBody scale 1,2 nguồn 4; 1 "Silver
 *     Chest" 21 / 22 1,1 nguồn 3; 0 "Bronze Chest" 11 / 12 scale 1 nguồn 2), SetGemAndPriceData 0x2C4DCC (tên gói gem
 *     I2 Loc, số gem, gempack{k}, hết hạn = LASTTIME_OFFER_BUNDLE + 8 h), countdown 0. Update 0x2C57B4 (thẻ đang bật):
 *     countdown -= dt, <= 0 thì nạp 55 s, còn <= 0 -> sự kiện 7, không thì "(offer end in {Hours}H {Minutes:D2}MIN)".
 *     VIỆC 19: giá "$" -> nút video WATCH + chip "n/5" (BMAdShop 'bundle': 5 video mỗi khung 8 giờ, hồi 1 phút); số gem túi =
 *     BMAdShop.bundleGems(id) (100 / 200 / 300 / 500 thay 400..14.000). Video thứ 5 = OnProductProcessed 0x2C53C8: tắt thẻ,
 *     thưởng = GetChestRewardList(chestid) + thẻ GEM -> UniversalRewardPopup(nguồn rương, tầng 3, bonus false), cờ 8
 *     BoughtSpecialOffer, sự kiện 7.
 *   AdsShopItemManager (thẻ rương chìa): Start 0x2A7184 = InitProgressBar ("{cur}/{3} <sprite=28>", progressBarWrapper scale
 *     x = Clamp01(cur / 3), highlight khi đủ) + 3 ô trưng bày (3) PARK DECO x3, (4) COMMON TOKENS x2 basetype [1], (5) RARE
 *     TOKENS x1 basetype [2, 3, 4]. OnClickWatchAd 0x2A7B54 (không chặn bấm liền): thiếu chìa -> thoại tầng 0 "Collect keys
 *     from battles to open a free chest" / "OK" mood 1; đủ -> GetChestRewardList(Free) + thẻ tim -> UniversalRewardPopup
 *     (nguồn 1, tầng 3, bonus true), trừ 3 chìa, GemIslandBehavior.Init của tab Home (clone: sự kiện 22 KEY), vẽ lại thanh.
 *   ItemSectionScrollElement (mục item) — VIỆC 19: 4 thẻ video một hàng x -330 / -110 / 110 / 330 thu 0,85 (thẻ 0..2 của prefab =
 *     +1 Meteor / Freezer / Revive, thẻ 3 "Total Recall" đổi thành LUCKY BOX ở bm_layout; thẻ 4..8 off): mỗi thẻ 2 lượt / ngày,
 *     hồi 2 phút chung (BMShopPopups.adCard). Không còn giá / sku / 4001.
 *   GemSection — VIỆC 19: thẻ FREE GEMS (bg frame_shop_small + tiêu đề ad_title_gems + đống gem + khay BMShopPopups.adDock
 *     "+20 <gem>", chip n/8 TODAY, "+50 BONUS included!" ở lượt 4 / 8); chung khoá 'gem' với đảo gem tab Home.
 *   LineSectionScrollElement.Init (lần đầu: bật, cao 5,6 m, 3 thẻ x -293 / 0 / 293). LineShopItemManager: Init 0x371D8C
 *     (giá ToStringWithDot(lineprice) + " <sprite=0>", "Fistful / Pouch / Crate of Gold\n<size=150%>" +
 *     ToStringWithDot(goldquantity)); OnLineItemclicked 0x372184: đủ gem -> thoại tầng 3 "Buy <sprite=22>{số vàng}" / nút
 *     "<sprite=0>{giá}" mood 1 (một nút), thiếu -> OutOfGemPopup tầng 0 (không tiếng); OnConfirmBuyGold 0x3725B0:
 *     sfx_buy_gem, SubtractGem, sự kiện 6, AddGold, CollectEffect (số vàng, 10 bản sao goldIcon, toả 1,5 m, từ thẻ tới
 *     goldIcon, Gold).
 *   RemoveAdsScrollElement — VIỆC 19: bỏ hẳn (thẻ + nút removeAdsBtn tab Home: bm_layout off). Cờ 19 RemoveAds chỉ còn đọc ở
 *     hồ sơ cũ (BMBattlePopups.interReady).
 * Clone:
 *   - Mọi đăng ký sự kiện thuộc sảnh (BMPopups.on(id, fn, lobby)): sảnh rời màn là gỡ hết.
 *   - Time.time = đồng hồ tab (this.time, cộng dt mỗi khung); chip / đồng hồ hồi của nút video vẽ lại mỗi AD_TICK giây.
 *   - LUPDATE_MONLIST_DAY / LASTDAY_OFFERBUNDLE: BMProfile chưa có khoá -> giữ trong BMProfile.data().monListDay / offerDay
 *     (thiếu = -1), ghi bằng BMProfile.save().
 *   - GetMonsterList bỏ phần danh sách quái ngẫu nhiên kiểu cũ (shop quái cũ đã tắt) và ResetShopBuyCount (đếm analytics).
 *   - Thiếu BMShopPopups / BMEconomy / BMRules / BMAdShop (test sảnh nạp riêng tab) thì phần đó im: không gói ưu đãi, không nút video.
 * Lỗi gốc đã sửa:
 *   1. Đích cuộn tính lại mỗi setup (theo y nghỉ của container): gốc List.Add mỗi SetupShopData nhưng SetFocus chỉ đọc 5 phần
 *      tử đầu (lần dựng tab), nên gói ưu đãi xuất hiện / biến mất sau đó thì "+" thanh gem cuộn lệch 560 px.
 *   2. Thanh chìa của thẻ rương chìa vẽ lại khi số chìa đổi (soát mỗi khung): gốc chỉ vẽ ở Start, sau khi tự mở rương và khi
 *      đảo rương tab Home mở; chìa đổi trong sảnh bằng đường khác (Quick Loot...) thì thanh đứng số cũ tới lần nạp scene sau.
 * Giao diện tab: {node, drag, onFocus(), refresh(), update(dt), focusSection(s), highlightNew(), setup()}.
 */
var BMShopTab = function (lobby, node) {
    var L = BMLayout, B = BMPopups, EV = B.EV, self = this;
    this.lobby = lobby;
    this.node = node;
    this.time = 0;
    this.adCd = 0;
    var area = L.find(node, 'ShopScrollArea'), cont = L.find(area, 'Container');
    this.area = area;
    this.cont = cont;
    this.y0 = cont.getPositionY();
    this.len = BMShopTab.VISIBLE;
    this.focusY = [0, 0, 0, 0, 0];
    // tk2dUIScrollableArea (dọc): kéo nền / kéo quá nút (scope.drag của sảnh chuyển chạm không trúng nút về đây)
    this.scroll = new L.VScroll(cont, function () { return self.len - BMShopTab.VISIBLE; }, lobby.stage && lobby.stage.K);
    this.drag = this.scroll;
    this._buildMonster(L.find(cont, 'MonsterShopSection'));
    this._buildOffer(L.find(cont, 'SpecialOfferSection'));
    this._buildItems(L.find(cont, 'ItemSection (1)'));
    this._buildGems(L.find(cont, 'GemSection'));
    this._buildLines(L.find(cont, 'LineGestureShopSection'));
    B.on(EV.UPDATE_SHOP, function () { self.setup(); }, lobby);
    B.on(EV.GEM, function () { self._monPrices(); }, lobby);
    this.setup();
    this._adsStart();
    if (lobby._shopFlags) lobby._shopFlags();
};

BMShopTab.VISIBLE = 1330;         // ShopScrollArea VisibleAreaLength 13,3 m
BMShopTab.DIS = 0;                // ShopTabManager.disBetweenSection
BMShopTab.SECTION_H = 560;        // monsterShopHeight / BundleShopItemManager.itemHeight / line 5,6 m
BMShopTab.ITEM_H = 560;           // việc 19: mục item 4 thẻ một hàng (gốc ItemSectionScrollElement.sectionHeight 13 m)
BMShopTab.GEM_H = 560;            // việc 19: thẻ FREE GEMS (gốc mục gem 1012,6)
BMShopTab.CARD_GAP = 293;         // spaceForEachCard 2,93 m (3 thẻ một hàng)
BMShopTab.ROW_H = 350;            // cardHeight / itemHeight 3,5 m
BMShopTab.ITEM_ROW_Y = 155;       // y hàng thẻ item trong content (y thẻ 0 của prefab)
BMShopTab.FOCUS_DUR = 0.8;        // SetFocus: DOLocalMoveY 0,8 s
BMShopTab.MON_DELAY = 28800;      // MonsterSectionScrollElement.updateDelayInSecond
BMShopTab.WINDOW = 8 * 3600000;   // khung 8 giờ của shop quái / gói ưu đãi (ms)
BMShopTab.MON_TICK = 60;          // MonsterSectionScrollElement.Update: nạp 60 s
BMShopTab.BUNDLE_TICK = 55;       // BundleShopItemManager.Update: nạp 55 s
BMShopTab.AD_TICK = 1;            // việc 19: vẽ lại chip / đồng hồ hồi của nút video mỗi 1 s
BMShopTab.HIGHLIGHT_GAP = 0.6;    // HighlightNewItems: AppendInterval 0,6 s
BMShopTab.FX_Z = 10;              // z vẽ hiệu ứng trên stage: trước tab, sau thanh tab (z 20) / thanh trên / popup
BMShopTab.FX_HIGHLIGHT = 'SkillBtnRecoverEffect';   // LevelDesignData.SkillButtonRecoverEffect
BMShopTab.GOLD_RANGE = 150;       // toả 1,5 m
BMShopTab.GOLD_COPIES = 10;
BMShopTab.WHITE = '#ffffffff';
// đợt 3 (anh 06/11 "text đen thùi lũi"): giá chưa đủ ngọc đỏ sẫm #cc0000 trên nút vàng khó đọc -> hồng sáng, viền nâu nút
BMShopTab.OUT_OF_GEM = '#ffa093ff';
BMShopTab.FLAG_NEW_STORE = 1;     // clickedNewDailyStore
BMShopTab.FLAG_BUNDLE_SEEN = 4;   // checkedBundleOffer
BMShopTab.FLAG_REMOVE_ADS = 19;   // RemoveAds: chỉ còn đọc ở hồ sơ cũ (việc 19 bỏ thẻ Remove Ads)
BMShopTab.KEY_TEXT = '<sprite=28>';   // itemToText[Key]
BMShopTab.GEM_TEXT = '<sprite=0>';    // itemToText[Gem]
BMShopTab.GOLD_TEXT = '<sprite=22>';  // itemToText[Gold]
BMShopTab.GOLD_NAMES = ['Fistful of Gold', 'Pouch of Gold', 'Crate of Gold'];
// MonsterShopItemManager.Init: tên, sprite chest / chest (1), scale chest (0 = giữ)
BMShopTab.MON_CHEST = [
    { name: 'Bronze\n<size=70%>Chest', sp: 'chest_11', sp2: 'chest_12', s: 0 },
    { name: 'Silver\n<size=70%>Chest', sp: 'chest_21', sp2: 'chest_22', s: 1.1 },
    { name: 'Golden\n<size=70%>Chest', sp: 'chest_31', sp2: 'chest_32', s: 1.2 }
];
// BundleShopItemManager.SetChest: tên, sprite chestBody / chestLid, scale chestBody, RewardSource
BMShopTab.BUNDLE_CHEST = [
    { name: 'Bronze Chest', sp: 'chest_11', sp2: 'chest_12', s: 1, src: 2 },
    { name: 'Silver Chest', sp: 'chest_21', sp2: 'chest_22', s: 1.1, src: 3 },
    { name: 'Golden Chest', sp: 'chest_31', sp2: 'chest_32', s: 1.2, src: 4 }
];
BMShopTab.FREE_SOURCE = 1;        // RewardSource của rương chìa
BMShopTab.GEM_TYPE = 4;           // UniversalItemType.GEM (thẻ gem thêm vào thưởng gói ưu đãi)
// việc 19: thẻ FREE GEMS trong GemSection (bg frame_shop_small 1006 x 526 như thẻ rương chìa): tiêu đề, đống gem, khay
BMShopTab.GEM_TITLE = [-231.4, 221.2];
BMShopTab.GEM_PILE = [-278, -30];
BMShopTab.GEM_DOCK = [180.2, -22.8];
// việc 19: gói ưu đãi — nút video / chip thay priceDock (bên trái thẻ, dưới giftIcon đã thu 1,1)
BMShopTab.BUNDLE_AD = [-280, -168];
BMShopTab.BUNDLE_CHIP_Y = 58;
/** Nguồn ngẫu nhiên [0, 1) của tab (gói ưu đãi, rương); test thay bằng hàm cố định. */
BMShopTab.rng = function () { return Math.random(); };
/** GameTools.ToStringWithDot = String.Format("{0:n0}"): nhóm nghìn theo văn hoá máy; clone dùng dấu phẩy (en-US). */
BMShopTab.withDot = function (n) {
    var s = String(Math.floor(Math.abs(n))), out = '';
    while (s.length > 3) {
        out = ',' + s.substr(s.length - 3) + out;
        s = s.substr(0, s.length - 3);
    }
    return (n < 0 ? '-' : '') + s + out;
};
/** "{0:D2}". */
BMShopTab.d2 = function (n) { n = Math.floor(n); return n < 10 ? '0' + n : String(n); };
/** TimeSpan (ms, > 0) -> [Hours, Minutes] (thành phần, không phải Total). */
BMShopTab.hm = function (ms) { return [Math.floor(ms / 3600000) % 24, Math.floor(ms / 60000) % 60]; };

BMShopTab.prototype = {
    // ================================================================== giao diện tab
    /** Sảnh vừa chuyển sang tab này (SetFocus, cùng lúc sự kiện 3001). */
    onFocus: function () { this.refresh(); },
    /**
     * Wow 05/11 — vào trang Shop: các mục đang hiện trượt vào từ phải so le (moveBy chỉ trục x: setup dời dọc giữa chừng
     * vẫn đúng chỗ; x cuối giữ nguyên). list không dùng (Shop không có tutorial chốt toạ độ lúc vào sảnh).
     */
    intro: function (t0) {
        var ch = this.cont ? this.cont.getChildren() : [], vis = [], i;
        for (i = 0; i < ch.length; i++) if (ch[i]._def && ch[i].isVisible()) vis.push(ch[i]);
        vis.sort(function (a, b) { return b.getPositionY() - a.getPositionY(); });
        for (i = 0; i < vis.length && i < 4; i++) BMLayout.fx.slideX(vis[i], 420, (t0 || 0) + i * 0.08, 0.38);
    },
    /** Số liệu hồ sơ đổi (lobby.refreshTop): màu giá rương theo gem, thanh chìa, nút video. */
    refresh: function () {
        this._monPrices();
        this._keyBar();
        this._adRefresh();
    },
    /** ShopTabManager.SetupShopData 0x3B1118 (xem đầu file). */
    setup: function () {
        this._monInit();
        this._soInit();
        this._itemsInit();
        this._gemsInit();
        this._linesInit();
        this._layout();
    },
    /** SetFocus(section) 0x3B1F04: container DOLocalMoveY(đích, 0,8 s) OutQuad. s = ShopSectionType (Gem 3 = thẻ FREE GEMS). */
    focusSection: function (s) {
        var y = this.focusY[s], c = this.cont;
        if (y === undefined || !c) return;
        this.scroll.v = 0;
        c.stopAllActions();
        c.runAction(cc.moveTo(BMShopTab.FOCUS_DUR, c.getPositionX(), this.y0 + y).easing(cc.easeQuadraticActionOut()));
    },
    /** MonsterSectionScrollElement.HighlightNewItems 0x2E1F10: hiệu ứng ở rương thẻ 0, 1, 2 cách nhau 0,6 s. */
    highlightNew: function () {
        var self = this, cards = this.mon.cards, gap = BMShopTab.HIGHLIGHT_GAP;
        function fx(i) {
            return cc.callFunc(function () {
                var c = cards[i];
                if (!c || typeof BMParticle === 'undefined') return;
                var p = self._stagePos(c.chest || c.node);
                BMParticle.play(BMShopTab.FX_HIGHLIGHT, self.lobby.stage, p.x, p.y, { z: BMShopTab.FX_Z });
            });
        }
        this.node.runAction(cc.sequence(fx(0), cc.delayTime(gap), fx(1), cc.delayTime(gap), fx(2)));
    },
    update: function (dt) {
        var i;
        this.time += dt;
        this.scroll.update(dt);
        if (this.mon.node) this._monTick(dt);
        if (this.so.node && this.so.node.isVisible()) {
            if (this.bundle.node && this.bundle.node.isVisible()) this._bundleTick(dt);
            if (this.ads.node && this.ads.node.isVisible()) {
                for (i = 0; i < this.ads.cases.length; i++) this.ads.cases[i].update(dt);
            }
        }
        if (BMProfile.item(BMProfile.KEY_ITEM) !== this.ads.keys) this._keyBar();
        this.adCd -= dt;
        if (this.adCd <= 0) { this.adCd = BMShopTab.AD_TICK; this._adRefresh(); }
    },

    // ================================================================== tiện ích
    /** x gốc của node trong tab (= x thế giới gốc lúc InitTabs: tab đặt ở 0; các cha trên đường đều tỉ lệ 1). */
    _wx: function (n) {
        var x = 0;
        for (; n && n !== this.node; n = n.getParent()) x += n.getPositionX();
        return x;
    },
    /** Vị trí (px stage) gốc của node. */
    _stagePos: function (n) {
        var st = this.lobby.stage;
        return st.convertToNodeSpace(n.convertToWorldSpace(cc.p(0, 0)));
    },
    /** 3 thẻ một hàng: x thế giới spaceForEachCard x (i % 3) - spaceForEachCard, hàng i / 3 lùi rowH từ y thẻ 0. */
    _grid: function (cards, rowH) {
        if (!cards.length || !cards[0].node) return;
        var gap = BMShopTab.CARD_GAP, off = this._wx(cards[0].node.getParent()), y0 = cards[0].node.getPositionY();
        for (var i = 0; i < cards.length; i++) {
            if (!cards[i].node) continue;
            cards[i].node.setPosition(gap * (i % 3) - gap - off, y0 - rowH * Math.floor(i / 3));
        }
    },
    _sp: function () { return typeof BMShopPopups !== 'undefined' ? BMShopPopups : null; },
    /** Có BMAdShop + BMShopPopups (nút video dựng được). */
    _ad: function () { return typeof BMAdShop !== 'undefined' && BMAdShop && this._sp() && this._sp().adWidget ? BMAdShop : null; },
    _sound: function (name) { if (typeof BMSound !== 'undefined') BMSound.play(name); },
    _color: function (n, c) { if (n && n._txt && n._txt.setTextColor) n._txt.setTextColor(c); },
    _reward: function (o) {
        var sp = this._sp();
        if (sp) return sp.reward(this.lobby, o);
        return null;
    },
    _now: function () { return BMProfile.now(); },
    /** Đầu khung 8 giờ chứa bây giờ (giữ mili giây như gốc) + mã khung DayOfYear x 10 + 1 / 2 / 3. */
    _window: function () {
        var now = this._now(), d = new Date(now), h = d.getHours(), HOUR = 3600000;
        var t = now - h * HOUR - d.getMinutes() * 60000 - d.getSeconds() * 1000;
        if ((h & ~7) === 8) t += 8 * HOUR;
        if (15 < h) t += 16 * HOUR;
        return { start: t, code: BMProfile.dayOfYear() * 10 + (h < 8 ? 1 : (h < 16 ? 2 : 3)) };
    },
    /** Khoá PlayerPrefs gốc chưa có trong BMProfile: giữ trong hồ sơ (thiếu = def). */
    _pref: function (k, def) {
        var v = BMProfile.data()[k];
        return v === undefined || v === null ? def : v;
    },
    _setPref: function (k, v) { BMProfile.data()[k] = v; BMProfile.save(); },
    /** Mọi nút video của tab vẽ lại (chip, đồng hồ hồi, trạng thái). */
    _adRefresh: function () {
        var i;
        for (i = 0; i < this.items.cards.length; i++) if (this.items.cards[i].ad) this.items.cards[i].ad.refresh();
        if (this.gems.ad) this.gems.ad.refresh();
        if (this.bundle.ad) this.bundle.ad.refresh();
    },

    // ================================================================== mục quái (rương bằng gem)
    _buildMonster: function (sec) {
        var L = BMLayout;
        this.mon = { node: sec, sample: L.find(sec, 'newShopItem'), text: L.find(sec, 'bg/timeRemainText'),
                     cards: [], set: false, h: 0, last: 0, cd: 0 };
    },
    /** MonsterSectionScrollElement.Init -> SetupMonsterShop 0x2E067C. */
    _monInit: function () {
        var m = this.mon, L = BMLayout, i;
        if (!m.node || !m.sample) return;
        if (!m.set) {
            m.set = true;
            m.h = BMShopTab.SECTION_H;
            var s = m.sample, wx = this._wx(s), off = wx - s.getPositionX(), y = s.getPositionY();
            for (i = 0; i < 3; i++) {
                var k = L.build(s._def, {});
                k.setPosition(Math.abs(wx) * i + wx - off, y);
                m.node.addChild(k, L.zOrder(s._def));
                L.restamp(k);
                m.cards.push(this._monCard(k, i));
            }
            s.setVisible(false);
        } else if (!((this._now() - m.last) / 1000 > BMShopTab.MON_DELAY)) return;
        this._monData();
    },
    _monCard: function (k, slot) {
        var L = BMLayout, self = this;
        var c = { node: k, slot: slot, btn: L.find(k, 'bgBtn'), price: L.find(k, 'price'), name: L.find(k, 'monsterNameText'),
                  chest: L.find(k, 'chest'), chest2: L.find(k, 'chest/chest (1)') };
        if (c.btn) this.lobby.scope.on(c.btn, function () { self._monBuy(slot); });
        return c;
    },
    /** UpdateMonsterShopData 0x2E0B54: GetMonsterList rồi Init(i) từng thẻ. */
    _monData: function () {
        this._monList();
        for (var i = 0; i < this.mon.cards.length; i++) this._monCardInit(this.mon.cards[i]);
    },
    /** GetMonsterList 0x2E0C08 (phần còn dùng): khung 8 giờ, countdown 0, khung mới thì cờ 1 = false. */
    _monList: function () {
        var m = this.mon, w = this._window();
        m.last = w.start;
        m.cd = 0;
        if (w.code !== this._pref('monListDay', -1)) {
            this._setPref('monListDay', w.code);
            BMProfile.setFlag(BMShopTab.FLAG_NEW_STORE, false);
        }
    },
    /** MonsterShopItemManager.Init 0x2E1A94. */
    _monCardInit: function (c) {
        var M = BMShopTab.MON_CHEST[c.slot], B = BMPopups;
        BMLayout.setText(c.name, M.name);
        if (c.chest) B.setSprite(c.chest, 'OfficialBackgroundCollection2/' + M.sp);
        if (c.chest2) B.setSprite(c.chest2, 'OfficialBackgroundCollection2/' + M.sp2);
        if (M.s && c.chest) c.chest.setScale(M.s, M.s);
        BMLayout.setText(c.price, BMData.chests[c.slot].price + BMShopTab.GEM_TEXT);
        this._monPrice(c);
    },
    /** OnGemQuantityChanged 0x2E288C: GetPriceTextColor(giá, trắng). */
    _monPrice: function (c) {
        var price = BMData.chests[c.slot].price;
        this._color(c.price, BMProfile.gem() < price ? BMShopTab.OUT_OF_GEM : BMShopTab.WHITE);
    },
    _monPrices: function () {
        for (var i = 0; i < this.mon.cards.length; i++) this._monPrice(this.mon.cards[i]);
    },
    /** OnClickBuy 0x2E2984: OpenBuyMonsterPopupCmd(shopSlot, tầng 0). */
    _monBuy: function (slot) {
        var sp = this._sp();
        if (sp) sp.buyMonster(this.lobby, slot, 0);
    },
    /** Update 0x2E2094. */
    _monTick: function (dt) {
        var m = this.mon;
        m.cd -= dt;
        if (m.cd > 0) return;
        m.cd = BMShopTab.MON_TICK;
        var rem = m.last + BMShopTab.WINDOW - this._now();
        if (!(rem > 0)) { BMPopups.trigger(BMPopups.EV.UPDATE_SHOP); return; }
        var t = BMShopTab.hm(rem);
        BMLayout.setText(m.text, 'New monsters will appear in ' + t[0] + 'H:' + BMShopTab.d2(t[1]) + 'MIN');
    },

    // ================================================================== special offer: gói ưu đãi + rương chìa
    _buildOffer: function (sec) {
        var L = BMLayout, self = this;
        var card = L.find(sec, 'NewLimitedBundleOffer'), bg = L.find(card, 'bg (1)'), dock = L.find(bg, 'GiftListDock');
        var ads = L.find(sec, 'NewFreeGemWatchAds'), abg = L.find(ads, 'bg (1)'), bar = L.find(abg, 'dock/barObj');
        this.so = { node: sec, h: 0, bundle: false };
        this.bundle = { node: card, btn: bg, data: null, id: 0, last: -2, cd: 0, end: 0, src: 2, ad: null,
                        body: L.find(dock, 'chestBody'), lid: L.find(dock, 'chestBody/chestLid'),
                        chestName: L.find(dock, 'ChestName'), packName: L.find(dock, 'GemPackNameText'),
                        packQty: L.find(dock, 'GemPackQuantityText'), pack: L.find(dock, 'gemPack'),
                        time: L.find(dock, 'timeOfferText'), price: null };   // priceDock gốc tắt ở bm_layout (việc 19)
        this.ads = { node: ads, btn: abg, text: L.find(bar, 'progressText'), bar: L.find(bar, 'progressBarWrapper'),
                     hl: L.find(bar, 'highlight'), keys: -1, cases: [], caseNodes: [] };
        ['UniversalShowcase (3)', 'UniversalShowcase (4)', 'UniversalShowcase (5)'].forEach(function (n) {
            self.ads.caseNodes.push(L.find(abg, 'dock/showcaseWrapper/' + n));
        });
        if (bg) this.lobby.scope.on(bg, function () { self._bundleWatch(); });
        if (abg) this.lobby.scope.on(abg, function () { self._watchAd(); });
        // việc 19: nút video WATCH + chip "n/5" thay priceDock (bm_layout off); thẻ chỉ hiện khi gói còn (cờ 8 tắt)
        if (bg && this._ad()) {
            var P2 = BMShopTab.BUNDLE_AD;
            this.bundle.ad = this._sp().adWidget(bg, this.lobby.scope, {
                key: 'bundle', x: P2[0], y: P2[1], w: 230, h: 74, label: 'WATCH', chip: true, chipY: BMShopTab.BUNDLE_CHIP_Y,
                chipW: 150, chipH: 36, stampOn: bg, stampX: P2[0], stampY: P2[1] + 110, stampW: 220, stampH: 56, stampRot: -8,
                onTap: function () { self._bundleWatch(); }
            });
        }
    },
    /** SpecialOfferScrollElement.Init 0x41D35C. */
    _soInit: function () {
        var so = this.so, b = this.bundle, P = BMProfile;
        if (!so.node) return;
        so.node.setVisible(true);
        so.h = 0;
        so.bundle = typeof BMEconomy !== 'undefined' ? !!BMEconomy.specialOffer(BMShopTab.rng) : false;
        if (so.bundle) {
            so.h += BMShopTab.SECTION_H;
            if (b.node) b.node.setVisible(true);
            this._bundleInit(P.offerBundle());
            var day = P.dayOfYear();
            if (day !== this._pref('offerDay', -1)) {
                this._setPref('offerDay', day);
                P.setFlag(BMShopTab.FLAG_BUNDLE_SEEN, false);
            }
        } else if (b.node) b.node.setVisible(false);
        so.h += BMShopTab.SECTION_H;
        if (this.ads.node) this.ads.node.setVisible(true);
    },
    /** BundleShopItemManager.Init 0x2C4840: SetChest + SetGemAndPriceData, countdown 0. Việc 19: túi gem BMAdShop.bundleGems(id). */
    _bundleInit: function (id) {
        var c = this.bundle, d = BMData.bundles[id], B = BMPopups, L = BMLayout, A = this._ad();
        if (!d) return;
        var ch = BMShopTab.BUNDLE_CHEST[d.chest], g = BMData.gemPacks[d.pack];
        c.data = d;
        c.id = id;
        if (ch) {
            L.setText(c.chestName, ch.name);
            if (c.body) {
                B.setSprite(c.body, 'OfficialBackgroundCollection2/' + ch.sp);
                c.body.setScale(ch.s, ch.s);
            }
            if (c.lid) B.setSprite(c.lid, 'OfficialBackgroundCollection2/' + ch.sp2);
            c.src = ch.src;
        } else c.src = d.chest;
        L.setText(c.packName, (BMData.loc && BMData.loc[g.name]) || g.name);
        L.setText(c.packQty, String(A ? A.bundleGems(id) : g.gem));
        if (c.pack) B.setSprite(c.pack, 'OfficialSpriteCollection2/gempack' + d.pack);
        if (c.price) c.price.setVisible(false);
        c.end = BMEconomy.offerEndTime();
        c.cd = 0;
        if (c.ad) c.ad.refresh();
    },
    /** Update 0x2C57B4. */
    _bundleTick: function (dt) {
        var c = this.bundle;
        c.cd -= dt;
        if (c.cd > 0) return;
        c.cd = BMShopTab.BUNDLE_TICK;
        var rem = c.end - this._now();
        if (!(rem > 0)) { BMPopups.trigger(BMPopups.EV.UPDATE_SHOP); return; }
        var t = BMShopTab.hm(rem);
        BMLayout.setText(c.time, '(offer end in ' + t[0] + 'H ' + BMShopTab.d2(t[1]) + 'MIN)');
    },
    /** Việc 19 (thay OnClickBuy 0x2C5320): xem một video của gói; video thứ n (đủ BMRules.ADSHOP.bundle.n) = đã "mua" gói. */
    _bundleWatch: function () {
        var self = this, c = this.bundle, A = this._ad();
        if (!c.data || !A || !c.node || !c.node.isVisible()) return;
        this._sp().watchFor(this.lobby, 'bundle', {
            layer: 0,
            text: function (nth) {
                var left = A.max('bundle') - nth;
                return left > 0 ? 'Thank you! Watch ' + left + ' more video' + (left > 1 ? 's' : '') + ' to claim this offer.' : null;
            },
            grant: function (nth) {
                if (c.ad) c.ad.refresh();
                if (nth >= A.max('bundle')) self._bundleDone();
            },
            onEnd: function () { if (c.ad) c.ad.refresh(); }
        });
    },
    /** OnProductProcessed 0x2C53C8 (việc 19: sau video thứ 5). */
    _bundleDone: function () {
        var c = this.bundle, d = c.data, P = BMProfile, A = this._ad();
        if (this.time - c.last < 2.0) return;
        c.last = this.time;
        if (c.node) c.node.setVisible(false);
        var list = typeof BMEconomy !== 'undefined' ? BMEconomy.chestRewardList(d.chest, BMShopTab.rng) : [];
        list.push({ type: BMShopTab.GEM_TYPE, id: 0, qty: A ? A.bundleGems(c.id) : BMData.gemPacks[d.pack].gem });
        this._reward({ rewards: list, source: c.src, title: null, bonus: false, layer: 3 });
        P.setFlag(P.FLAG_BOUGHT_OFFER, true);
        BMPopups.trigger(BMPopups.EV.UPDATE_SHOP);
    },
    /** AdsShopItemManager.Start 0x2A7184: thanh chìa + 3 ô trưng bày rương Free. */
    _adsStart: function () {
        var sp = this._sp(), a = this.ads, ch = BMData.chests[3], k;
        this._keyBar();
        if (!sp) return;
        for (k = 0; k < a.caseNodes.length; k++) if (a.caseNodes[k]) a.cases.push(new sp.Showcase(a.caseNodes[k]));
        if (a.cases.length < 3) return;
        a.cases[0].init(sp.ITEM, ch.orb, 'RANCH DECO', sp.DECO);
        a.cases[1].init(sp.MONSTER, ch.ntok, 'COMMON TOKENS', sp.monsterList(ch.ntype));
        a.cases[2].init(sp.MONSTER, ch.rtok, 'RARE TOKENS', sp.monsterList(ch.rtype));
    },
    /** InitProgressBar 0x2A75C4. */
    _keyBar: function () {
        var a = this.ads, P = BMProfile, cur = P.item(P.KEY_ITEM), req = BMData.mc.keyreqperchest;
        a.keys = cur;
        BMLayout.setText(a.text, cur + '/' + req + ' ' + BMShopTab.KEY_TEXT);
        if (a.bar) a.bar.setScale(Math.max(0, Math.min(1, cur / req)), 1);
        if (a.hl) a.hl.setVisible(req <= cur);
    },
    /** OnClickWatchAd 0x2A7B54. */
    _watchAd: function () {
        var P = BMProfile, req = BMData.mc.keyreqperchest;
        if (P.item(P.KEY_ITEM) < req) {
            BMPopups.dialog(this.lobby, { text: 'Collect keys from battles to open a free chest', ok: 'OK', mood: 1, layer: 0 });
            return;
        }
        if (typeof BMEconomy === 'undefined') return;
        var list = BMEconomy.openFreeChest(BMShopTab.rng);
        if (!list) return;
        this._reward({ rewards: list, source: BMShopTab.FREE_SOURCE, title: null, bonus: true, layer: 3 });
        // GemIslandBehavior.Init(chìa, 3) của tab Home: clone báo sự kiện KEY cho đảo rương tự vẽ lại
        BMPopups.trigger(BMPopups.EV.KEY);
        this._keyBar();
    },

    // ================================================================== item: 4 thẻ video (việc 19)
    _buildItems: function (sec) {
        var L = BMLayout, content = L.find(sec, 'content'), sp = this._sp(), self = this, k;
        this.items = { node: sec, h: 0, set: false, cards: [] };
        for (k = 0; k < 4; k++) {
            var n = L.find(content, k ? 'itemShopItem (' + k + ')' : 'itemShopItem');
            if (!n) continue;
            var c = { node: n, k: k, ad: null };
            // hồi CHUNG cả 4 thẻ: xong / bỏ ngang một thẻ thì vẽ lại cả hàng ngay
            if (this._ad()) c.ad = sp.adCard(this.lobby, n, this.lobby.scope, k, { layer: 0, z: BMShopTab.FX_Z,
                                                                                 onGot: function () { self._adRefresh(); },
                                                                                 onEnd: function () { self._adRefresh(); } });
            this.items.cards.push(c);
        }
    },
    /** ItemSectionScrollElement.Init 0x470684 (việc 19: 4 thẻ một hàng x -330 / -110 / 110 / 330, thu 0,85). */
    _itemsInit: function () {
        var it = this.items, sp = this._sp(), X = sp ? sp.CARD_X : [-330, -110, 110, 330], S = sp ? sp.CARD_S : 0.85, k;
        if (!it.node) return;
        it.node.setVisible(true);
        if (it.set) return;
        it.set = true;
        it.h = BMShopTab.ITEM_H;
        if (!it.cards.length) return;
        var off = this._wx(it.cards[0].node.getParent());
        for (k = 0; k < it.cards.length; k++) {
            var n = it.cards[k].node;
            n.setPosition(X[it.cards[k].k] - off, BMShopTab.ITEM_ROW_Y);
            n.setScale(S, S);
            n._twK = S;   // nhấn / nhả thẻ (tween bgBtn) giữ 0,85, không bật về 1 (lỗi máy v56)
        }
    },

    // ================================================================== gem: thẻ FREE GEMS (việc 19)
    _buildGems: function (sec) {
        var L = BMLayout, self = this, bg = L.find(sec, 'bg'), sp = this._sp(), S2 = 'OfficialSpriteCollection2/';
        this.gems = { node: sec, bg: bg, h: 0, set: false, ad: null, pile: null };
        if (!bg || !this._ad()) return;
        var t = BMArt.sprite(S2 + 'ad_title_gems', [1.5, 1.5]);
        t.setPosition(BMShopTab.GEM_TITLE[0], BMShopTab.GEM_TITLE[1]);
        bg.addChild(t, 2);
        var pile = this.gems.pile = BMArt.sprite(S2 + 'gempack2', [2.2, 2.2]);
        pile.setPosition(BMShopTab.GEM_PILE[0], BMShopTab.GEM_PILE[1]);
        bg.addChild(pile, 1);
        this.gems.ad = sp.adDock(this.lobby, bg, this.lobby.scope, {
            key: 'gem', x: BMShopTab.GEM_DOCK[0], y: BMShopTab.GEM_DOCK[1], sprite: 0,
            amount: function () { return BMAdShop.nextGem(); },
            onTap: function () { self._gemWatch(); }
        });
        L.fx.breathe(pile, 0.6, 1.06, 1.6);
    },
    /** GemSectionScrollElement.Init 0x3592A0 (việc 19: thẻ FREE GEMS cao 560). */
    _gemsInit: function () {
        var g = this.gems;
        if (!g.node) return;
        g.node.setVisible(true);
        if (g.set) return;
        g.set = true;
        g.h = BMShopTab.GEM_H;
    },
    /** Bấm FREE GEMS: video -> +gem bay từ đống gem về thanh gem (BMShopPopups.watchGem). */
    _gemWatch: function () {
        var self = this;
        if (!this._ad()) return;
        this._sp().watchGem(this.lobby, { layer: 0, from: this.gems.pile, onDone: function () { self._adRefresh(); },
                                          onEnd: function () { self._adRefresh(); } });
    },

    // ================================================================== line: vàng mua bằng gem
    _buildLines: function (sec) {
        var L = BMLayout, self = this, k;
        this.lines = { node: sec, h: 0, set: false, cards: [] };
        for (k = 0; k < 3; k++) {
            var n = L.find(sec, k ? 'newShopItem (' + k + ')' : 'newShopItem');
            this.lines.cards.push({ node: n, price: L.find(n, 'price'), title: L.find(n, 'title') });
            if (n) (function (i) { self.lobby.scope.on(n, function () { self._lineClick(i); }); })(k);
        }
    },
    /** LineSectionScrollElement.Init (lần đầu) + LineShopItemManager.Init 0x371D8C. */
    _linesInit: function () {
        var li = this.lines, C = BMData.constants, L = BMLayout, k;
        if (!li.node || li.set) return;
        li.set = true;
        li.node.setVisible(true);
        li.h = BMShopTab.SECTION_H;
        this._grid(li.cards, 0);
        for (k = 0; k < li.cards.length; k++) {
            L.setText(li.cards[k].price, BMShopTab.withDot(C.lineprice[k]) + ' ' + BMShopTab.GEM_TEXT);
            L.setText(li.cards[k].title, BMShopTab.GOLD_NAMES[k] + '\n<size=150%>' + BMShopTab.withDot(C.goldquantity[k]));
        }
    },
    /** OnLineItemclicked 0x372184. */
    _lineClick: function (k) {
        var C = BMData.constants, price = C.lineprice[k], qty = C.goldquantity[k], self = this, sp;
        if (price <= BMProfile.gem()) {
            BMPopups.dialog(this.lobby, { text: 'Buy ' + BMShopTab.GOLD_TEXT + qty, ok: BMShopTab.GEM_TEXT + price, mood: 1,
                                          layer: 3, onOk: function () { self._buyGold(k); } });
            return;
        }
        sp = this._sp();
        if (sp) sp.outOfGem(this.lobby, 0);
    },
    /** OnConfirmBuyGold 0x3725B0. */
    _buyGold: function (k) {
        var C = BMData.constants, P = BMProfile, c = this.lines.cards[k], lb = this.lobby, qty = C.goldquantity[k];
        this._sound('sfx_buy_gem');
        P.subGem(C.lineprice[k]);
        BMPopups.trigger(BMPopups.EV.GEM);
        P.addGold(qty);
        if (!c.node) return;
        var p = this._stagePos(c.node), gold = lb.bars && lb.bars.gold && lb.bars.gold.icon;
        BMPopups.collect(lb, { x: p.x, y: p.y, to: 'gold', q: qty, n: BMShopTab.GOLD_COPIES, r: BMShopTab.GOLD_RANGE, type: 20,
                               make: this._copier(gold), z: BMShopTab.FX_Z });
    },
    /** ObjectPool.Spawn(mẫu): bản sao giữ tỉ lệ / màu cục bộ của mẫu. */
    _copier: function (s) {
        if (!s || !s._def) return null;
        return function () {
            var k = BMLayout.build(s._def, {});
            k.setVisible(true);
            return k;
        };
    },

    // ================================================================== xếp mục
    /** Phần xếp dọc + ContentLength + đích cuộn của SetupShopData (xem đầu file; lỗi gốc 1). */
    _layout: function () {
        var H = BMShopTab, dis = H.DIS, m = this.mon, so = this.so;
        if (!m.node || !so.node) return;
        var monY = m.node.getPositionY(), soY = monY - m.h - dis, y;
        so.node.setPositionY(soY);
        y = soY;
        if (so.bundle) y = y - H.SECTION_H - dis;
        var itemY = y;
        if (this.items.node) this.items.node.setPositionY(itemY);
        y -= this.items.h - dis;
        var gemY = y;
        if (this.gems.node) this.gems.node.setPositionY(gemY);
        y = y - this.gems.h - dis;
        var lineY = y;
        if (this.lines.node) this.lines.node.setPositionY(lineY);
        y -= this.lines.h;
        var adsY = y - dis;
        if (this.ads.node) this.ads.node.setPositionY(adsY - soY);
        this.len = m.h + so.h + this.items.h + this.gems.h + this.lines.h + dis * 4;
        this.focusY = [0, -(soY - monY) - 100, -(itemY - monY) - 200, -(gemY - monY) - 200, -(lineY - monY) - 200];
    }
};
