// FILE: src/jsGames/MonsterHunter/MHShopTab.js
/**
 * MHShopTab — tab SHOP (ShopTabManager gốc), cuộn dọc, các mục xếp nối nhau theo chiều cao (disBetweenSection 0):
 *   MONSTER SHOP   3 thẻ quái (D/C, B, A/A+) đổi lúc 00/08/16 giờ máy, giá leo theo lượt mua từng ô; chạm thẻ mở
 *                  BuyMonsterPopup (MHMonsterShop); "New monsters will appear in xH:yyMIN" ghi lại mỗi 60 s
 *   SPECIAL OFFER  gói bundle 8 giờ (1 bóng hạng cao + n bóng hạng thường + túi gem): ĐỢT 13 thanh "WATCH n/5" — xem đủ 5
 *                  video trong khung thì mở gói (MHRewardBall), túi gem 100 / 200 / 400 (MHRules.ADSHOP.bundle)
 *   FREE GEMS      tấm mỏ gem + khay video "+N gem" (8 lượt/ngày, hồi 3 phút, bonus +50 lượt 4 / 8) — luôn hiện, 4 trạng thái
 *   ITEM SHOP      4 thẻ video: +1 Meteor / Storm / Freezer, LUCKY BOX (+1 ngẫu nhiên); mỗi thẻ 2 lượt/ngày, hồi 2 phút chung
 *   LINE SHOP      3 kiểu vệt vẽ (Water có sẵn, Grass 600, Fire 1800 gem): mua là chọn luôn; vệt trong trận đổi theo
 * ĐỢT 13 (anh 09/11/2026): không còn IAP — mục GEM SHOP 6 gói và 3 gói tim bỏ hẳn, chiều dài cuộn rút lại; mọi nút là video
 * thưởng (MHLobbyPopups.adWidget / adCard / adDock, hạn mức MHAdShop).
 *
 * Vệt xem trước (LineSectionScrollElement.Update gốc): đang ở tab Shop thì mọi chạm (ngón đầu, cả lúc bấm nút / cuộn) vẽ
 * vệt kiểu đang chọn, đời 0,5 s (SetTrail -> SetTrailLifeTime). Vệt nằm trên nội dung tab, dưới thanh tab / gem / popup.
 */
var MHShopTab = function (lobby, node) {
    this.lobby = lobby;
    this.node = node;
    var area = MHLayout.find(node, 'ShopScrollArea');
    this.area = area;
    this.cont = MHLayout.find(area, 'Container');
    this.ms = MHLayout.find(this.cont, 'MonsterShopSection');
    this.so = MHLayout.find(this.cont, 'SpecialOfferSection');
    this.items = MHLayout.find(this.cont, 'ItemSection');
    this.gem = MHLayout.find(this.cont, 'GemSection');
    this.line = MHLayout.find(this.cont, 'LineGestureShopSection');
    this.bundle = MHLayout.find(this.so, 'NewLimitedBundleOffer');
    this.ads = MHLayout.find(this.so, 'NewFreeGemWatchAds');
    // reskin (mockup gen/mc_m2_shop): tấm đá một lớp gọn hơn, thẻ "xem video nhận gem" ngay dưới gói ưu đãi
    var sb = MHLayout.find(this.ms, 'bg');
    this._rs = !!(sb && sb._def && sb._def.sl);
    if (this._rs) { this.MS_H = 455; this.SO_ITEM_H = 445; this.ADS_H = 361; this.LINE_H = 465; }
    if (this.line) this.line.setVisible(true);
    if (this.so) this.so.setVisible(true);
    if (this.gem) this.gem.setVisible(false);     // đợt 13: mục GEM SHOP (6 gói IAP) bỏ
    var self = this, sc = lobby.scope, hy = lobby.hy;
    this._clip(lobby);
    // nút trong vùng cuộn chỉ nhận chạm giữa thanh gem và thanh tab
    var within = function (pt) {
        var lp = lobby.stage.convertToNodeSpace(pt);
        return lp.y > -hy + 200 && lp.y < hy - MHLayout.safeTop() - 130;
    };
    this.within = within;
    // shop quái (SetupMonsterShop): shopItem cũ tắt sẵn; newShopItem là mẫu — nhân 3 bản cách nhau |x thế giới của mẫu|
    // = 2,93 m (ô giữa đúng giữa màn) rồi tắt mẫu. tk2dUITweenItem nằm ở thẻ nên cả thẻ co khi nhấn
    this.msCards = [];
    var tpl = MHLayout.find(this.ms, 'newShopItem'), legacy = MHLayout.find(this.ms, 'shopItem');
    if (legacy) legacy.setVisible(false);
    for (var m = 0; m < 3; m++) (function (k) {
        var cd = MHLayout.build(tpl._def);
        cd.setVisible(true);
        cd.setPosition(tpl.getPositionX() + 293 * k, tpl.getPositionY());
        self.ms.addChild(cd, tpl.getLocalZOrder());
        self.msCards.push(cd);
        sc.on(cd, function () { self.openMonster(k); }, { rect: MHLayout.find(cd, 'bgBtn')._hit, within: within });
    })(m);
    tpl.setVisible(false);
    this.msTimeText = MHLayout.find(this.ms, 'bg/timeRemainText');
    // gói ưu đãi (đợt 13): nút giá -> nút WATCH + thanh tiến độ n/5
    this._bundleSetup();
    // FREE GEMS: khay video của tấm mỏ gem (cùng bộ đếm với đảo gem tab BATTLE)
    this.adsW = MHLobbyPopups.adDock(lobby, MHLayout.find(this.ads, 'bg (1)/dock'), sc, {
        key: 'gem', sprite: 0, within: within, amount: function () { return MHProfile.freeGemAmount(); },
        onTap: function () { MHLobbyPopups.freeGem(lobby, { layer: 0, onDone: function () { self.refresh(); } }); }
    });
    // item shop (đợt 13): 4 thẻ video dựng từ mẫu itemShopItem (mẫu + 8 thẻ IAP gốc tắt)
    var ic = MHLayout.find(this.items, 'content'), tplItem = MHLayout.find(ic, 'itemShopItem');
    if (tplItem) tplItem.setVisible(false);
    this.itemCards = [];
    for (var i = 0; i < 4; i++) {
        this.itemCards.push(MHLobbyPopups.adCard(lobby, ic, sc, i, MHLobbyPopups.CARD_X[i], this.ITEM_ROW_Y, { layer: 0, within: within }));
    }
    this.itemBg = MHLayout.find(ic, 'bg');
    // line shop (LineSectionScrollElement.Init): 3 thẻ dời về cách nhau spaceForEachCard 2,93 m quanh giữa màn
    this.lineCards = [];
    for (var l = 0; l < 3; l++) (function (k) {
        var card = MHLayout.find(self.line, k ? 'newShopItem (' + k + ')' : 'newShopItem');
        if (!card) return;
        card.setPositionX(487 + (k - 1) * 293);
        self.lineCards[k] = card;
        sc.on(card, function () { self.clickLine(k); }, { within: within });
    })(l);
    this._trailSetup();
    this.scroll = new MHLayout.VScroll(this.cont, function () { return self.maxScroll(); }, lobby.stage.K);
    this.drag = this.scroll;
    this._msSetup();
    this.refresh();
};
MHShopTab.prototype = {
    STAR_TIER: [0, 0, 1, 2, 3, 5],    // GetStarToTier: sao 1 D, 2 C, 3 B, 4 A, 5 S
    MS_H: 560,                        // monsterShopHeight 5,6 m
    SO_ITEM_H: 560,                   // SpecialOfferScrollElement.itemHeight = BundleShopItemManager.itemHeight 5,6 m
    LINE_H: 560,                      // lineSectionHeight 5,6 m
    ADS_H: 560,                       // thẻ xem video = itemHeight như gói
    ITEM_BG_H: 440,                   // đợt 13: tấm ITEM SHOP một hàng 4 thẻ (mc_panel neo mép trên, cao 440)
    ITEM_H: 493,                      // chiều cao mục item = tấm + 53 (khe như gốc reskin 1092 / 1145)
    ITEM_ROW_Y: 212,                  // tâm hàng thẻ (mép trên tấm y 425, tiêu đề 429)
    VISIBLE_H: 1330,                  // tk2dUIScrollableArea.visibleAreaLength 13,3 m của ShopScrollArea
    LINE_GREEN: '#00df14ff',          // LineShopItemManager.greencolor (chữ EQUIPPED)
    CLIP_TOP: 112,                    // đợt 16: mép trên vùng cuộn = hy - 112 (đáy thanh HUD back / tim / gem ~ hy - 100)
    /**
     * ĐỢT 16 (máy v54: shop cuộn LỘ ra sau thanh HUD trên cùng — nút WATCH, khung ưu đãi chen giữa các viên tim / gem): Container
     * cuộn chuyển vào khung cắt (MHLayout.clip, stencil chữ nhật vẽ một lần như tab đội) mép trên ngay dưới thanh HUD; dưới
     * để rộng (thanh tab đặc che như cũ). Toạ độ đổi stage -> ShopScrollArea lúc dựng (chỉ phụ thuộc các node giữa hai).
     */
    _clip: function (lobby) {
        var area = this.area, cont = this.cont, st = lobby.stage;
        var top = area.convertToNodeSpace(st.convertToWorldSpace(cc.p(0, lobby.hy - MHLayout.safeTop() - this.CLIP_TOP))).y;   // iOS: HUD hạ tai thỏ
        var bot = area.convertToNodeSpace(st.convertToWorldSpace(cc.p(0, -lobby.hy - 400))).y;
        var cn = MHLayout.clip(area, -4000, bot, 8000, top - bot, cont.getLocalZOrder());
        cont.retain();
        cont.removeFromParent(false);
        cn.addChild(cont);
        cont.release();
        this.clipNode = cn;
    },
    BAR_W: 230, BAR_H: 24,            // thanh WATCH n/5 của gói ưu đãi (rãnh mc_rail + ruột mc_fill, đầu ruột cắt thẳng)
    /**
     * ShopTabManager.SetupShopData (disBetweenSection 0): shop quái, Special Offer (gói nếu chưa mở), FREE GEMS (đợt 13: luôn
     * hiện — hết lượt / đang hồi / không video có trạng thái riêng), ITEM SHOP (một hàng), LINE SHOP. Trả ContentLength.
     */
    layout: function () {
        var y = 0, b = MHProfile.bundle(), bundleOn = !b.bought;
        this.ms.setPositionY(y);
        y -= this.MS_H;
        var soY = y, soH = (bundleOn ? this.SO_ITEM_H : 0) + this.ADS_H;
        this.bundle.setVisible(bundleOn);
        this.ads.setVisible(true);
        this.so.setVisible(true);
        this.so.setPositionY(soY);
        if (bundleOn) y -= this.SO_ITEM_H;
        this.ads.setPositionY(bundleOn ? -this.SO_ITEM_H : 0);
        this.adsY = y;
        y -= this.ADS_H;
        this._itemBg(this.ITEM_BG_H);
        this.items.setPositionY(y);
        y -= this.ITEM_H;
        this.line.setPositionY(y);
        y -= this.LINE_H;
        this.total = this.MS_H + soH + this.ITEM_H + this.LINE_H;
        return this.total;
    },
    _itemBg: function (h) {
        var n = this.itemBg;
        if (!n || this._bgH === h) return;
        this._bgH = h;
        var d = n._def;
        if (n._vis) n._vis.removeFromParent(true);
        n._vis = MHArt.sliced(d.sl, [d.dim[0], h], d.bd, d.an, d.ss);
        n.addChild(n._vis, 0);
        MHLayout.restamp(n._vis);
        // reskin: tấm neo mép trên -> 4 đinh giữa cạnh theo cao mới
        var hw = d.dim[0] / 2 - 14;
        [['mcStudT', 0, -14], ['mcStudB', 0, -h + 14], ['mcStudL', -hw, -h / 2], ['mcStudR', hw, -h / 2]].forEach(function (s) {
            var st = MHLayout.find(n, s[0]);
            if (st) st.setPosition(s[1], s[2]);
        });
    },
    /** Cuộn tối đa = ContentLength - visibleAreaLength (cuộn hết thì dưới mục cuối còn khoảng trống như gốc). */
    maxScroll: function () { return Math.max(0, (this.total || 0) - this.VISIBLE_H); },

    // ------------------------------------------------------------------ shop quái
    /**
     * UpdateMonsterShopData: dựng 3 thẻ theo danh sách của khung (sang khung mới thì MHProfile.mshop rút lại). GetMonsterList
     * đặt countdown = 0 mỗi lần gọi nên chữ giờ ghi lại ngay khung kế.
     */
    _msSetup: function () {
        var s = MHProfile.mshop();
        this._msKey = s.key;
        for (var i = 0; i < 3; i++) MHMonsterShop.card(this.msCards[i], s.list[i], i);
        this._msTick = 0;
    },
    /** Chữ giờ: TimeSpan (đầu khung + 8 giờ - bây giờ) .Hours / .Minutes, cắt lẻ. */
    _msTime: function () {
        var m = Math.floor(Math.max(0, MHProfile.mshop().endsIn) / 60000), mm = m % 60;
        MHLayout.setText(this.msTimeText, 'New monsters will appear in ' + (Math.floor(m / 60) % 24) + 'H:' + (mm < 10 ? '0' : '') + mm + 'MIN');
    },
    /** MonsterShopItemManager.OnClickBuy: BuyMonsterPopup(loài, ô); đóng khi đã mua -> thẻ dựng lại (event 1). */
    openMonster: function (k) {
        var self = this, m = this.msCards[k]._ms;
        if (!m) return;
        MHMonsterShop.buy(this.lobby, m.id, m.slot, { onClose: function (n) { if (n) self._msSetup(); } });
    },
    /** HighlightNewItems (vào Shop khi chấm đỏ đang bật): thẻ 0, nghỉ 0,6 s, thẻ 1, nghỉ 0,6 s, thẻ 2 — mỗi thẻ một
     *  SkillBtnRecoverEffect tại hình quái, thẻ không nảy. */
    highlightNew: function () {
        var self = this, acts = [];
        for (var i = 0; i < 3; i++) (function (k) {
            if (k) acts.push(cc.delayTime(0.6));
            acts.push(cc.callFunc(function () {
                MHMonsterShop.recover(self.ms, MHLayout.find(self.msCards[k], 'Monster/scaleWrapper/monster'), 5000);
            }));
        })(i);
        this.ms.runAction(cc.sequence(acts));
    },

    // ------------------------------------------------------------------ gói ưu đãi
    /**
     * Đợt 13: nút giá cam (priceDock) tắt; thay bằng nút video WATCH (adWidget khoá 'bundle': 5 video / khung 8 giờ, hồi 60 s)
     * ở chỗ nút giá và thanh tiến độ 3 lớp (rãnh mc_rail, ruột mc_fill cắt thẳng, chữ "n/5" đè) ngay dưới. Mỗi video xong: ruột
     * chạy tới nấc mới + số đếm; đủ 5 -> MHProfile.claimBundle -> popup bóng thưởng tầng 0 (quà cộng từng bóng lúc mở) như
     * OnPurchaseSuccessfull gốc, thẻ gói tắt tới khung sau.
     */
    _bundleSetup: function () {
        var self = this, bg = MHLayout.find(this.bundle, 'bg (1)'), pd = MHLayout.find(bg, 'priceDock'), S2 = 'OfficialSpriteCollection2/';
        if (pd) pd.setVisible(false);
        // rương co 0,8 và nhích lên để dưới nó đủ chỗ nút WATCH (tâm -84) + thanh n/5 (tâm -140, đáy -152; lòng tấm tới ~-170)
        var chest = MHLayout.find(bg, 'giftIcon');
        if (chest) { chest.setScale(chest.getScaleX() * 0.8, chest.getScaleY() * 0.8); chest.setPosition(-280, 44); }
        var bx = -276, by = -84;
        this.bundleW = MHLobbyPopups.adWidget(bg, this.lobby.scope, {
            key: 'bundle', x: bx, y: by, w: 230, h: 60, label: 'WATCH', within: this.within, stampOn: bg, stampX: 162, stampY: 5, stampW: 280, stampH: 64, stampRot: -8,
            onTap: function () { self.watchBundle(); }
        });
        var bar = new cc.Node(), W = this.BAR_W, H = this.BAR_H;
        bar.setPosition(bx, by - 56);
        bg.addChild(bar, 6);
        bar.addChild(MHArt.sliced(S2 + 'mc_rail', [W, H], [0.06, 0.06, 0.3, 0.3], 4), 0);
        this.barFill = null;
        this.bar = bar;
        this.barText = MHArt.label('0/5', 22, { font: 'Lilita', ol: [0.16, '#0b3a36ff'], box: [W, H, 4] });
        bar.addChild(this.barText, 2);
        this._barShown = -1;
        this._barSet(MHAdShop.used('bundle'));
    },
    /** Ruột thanh = mc_fill 9-slice rộng theo tỉ lệ n / N, neo trái (đầu cắt thẳng); n = 0 thì không có ruột. */
    _barSet: function (n) {
        var S2 = 'OfficialSpriteCollection2/', N = MHAdShop.max('bundle'), W = this.BAR_W - 10, H = this.BAR_H - 10;
        if (this.barFill) { this.barFill.removeFromParent(true); this.barFill = null; }
        var w = Math.round(W * Math.min(1, n / N));
        if (w > 0) {
            this.barFill = MHArt.sliced(S2 + 'mc_fill', [Math.max(8, w), H], [0.05, 0.05, 0.3, 0.3], 3);
            this.barFill.setPosition(-W / 2, 0);
            this.bar.addChild(this.barFill, 1);
            MHLayout.restamp(this.barFill);
        }
        this.barText.setText(Math.round(n) + '/' + N);
        this._barShown = n;
    },
    /** Ruột chạy từ nấc đang hiện tới n trong MH_FX.barT (từng bước countHz), số đếm theo. */
    _barTo: function (n) {
        var self = this, from = this._barShown < 0 ? 0 : this._barShown, acts = [], steps = Math.max(1, Math.round(MH_FX.barT / MH_FX.countHz));
        if (from === n) return;
        this.bar.stopAllActions();
        for (var i = 1; i <= steps; i++) (function (i) {
            acts.push(cc.delayTime(MH_FX.countHz));
            acts.push(cc.callFunc(function () { var k = i / steps, e = 1 - (1 - k) * (1 - k); self._barSet(from + (n - from) * e); }));
        })(i);
        this.bar.runAction(cc.sequence(acts));
    },
    /** Thẻ bundle: bóng hạng cao (star[0] x qty[0]), bóng thường (star[1] x qty[1]), túi gem, đồng hồ. */
    _bundleCard: function () {
        var b = MHProfile.bundle(), cfg = b.cfg, dock = MHLayout.find(this.bundle, 'bg (1)/GiftListDock');
        var hi = MHLayout.find(dock, 'HigherTierBg (2)'), lo = MHLayout.find(dock, 'LowerTierBg (1)');
        var th = this.STAR_TIER[cfg.star[0]], tl = this.STAR_TIER[cfg.star[1]];
        if (hi._vis) MHArt.tint(hi._vis, MHLobbyPopups.tierColor(th));
        if (lo._vis) MHArt.tint(lo._vis, MHLobbyPopups.tierColor(tl));
        MHLayout.setText(MHLayout.find(hi, 'TierText'), MHRules.TIER_NAME[th]);
        MHLayout.setText(MHLayout.find(lo, 'TierText'), MHRules.TIER_NAME[tl]);
        MHLayout.setText(MHLayout.find(hi, 'higherQuantityText'), cfg.qty[0] + 'x');
        MHLayout.setText(MHLayout.find(lo, 'lowerQuantityText'), cfg.qty[1] + 'x');
        MHLayout.setText(MHLayout.find(dock, 'GemPackNameText'), MHBattlePopups.loc(MHData.gemPacks[cfg.pack].name));
        MHLayout.setText(MHLayout.find(dock, 'GemPackQuantityText'), String(MHProfile.bundleGems(cfg)));
        var gp = MHLayout.find(dock, 'gemPack');
        if (gp && gp._def) MHBattlePopups.setSprite(gp, gp._def.sp.replace(/gempack\d$/, 'gempack' + cfg.pack));
        // bóng thường thứ hai chỉ hiện khi gói có >= 2 bóng thường
        var b2 = MHLayout.find(dock, 'tier b2_ball');
        if (b2) b2.setVisible(cfg.qty[1] >= 2);
        this._bundleTime(b.endsIn);
        this.bundleW.refresh();
        if (this._barShown !== MHAdShop.used('bundle')) this._barTo(MHAdShop.used('bundle'));
    },
    _bundleTime: function (ms) {
        var m = Math.max(0, Math.floor(ms / 60000)), hh = Math.floor(m / 60), mm = m % 60;
        var s = '(offer end in ' + hh + 'H ' + (mm < 10 ? '0' : '') + mm + 'MIN)';
        if (s === this._tText) return;
        this._tText = s;
        MHLayout.setText(MHLayout.find(this.bundle, 'bg (1)/GiftListDock/timeOfferText'), s);
    },
    /** Một video của gói: không thoại; ruột chạy + sfx; đủ N -> mở gói (bóng thưởng tầng 0), cờ đã mua, thẻ gói tắt. */
    watchBundle: function () {
        var self = this, b = MHProfile.bundle();
        if (b.bought) return;
        MHLobbyPopups.watchFor(this.lobby, 'bundle', {
            layer: 0,
            grant: function (nth) {
                self._barTo(nth);
                self.bundleW.refresh();
                if (nth >= MHAdShop.max('bundle')) {
                    var got = MHProfile.claimBundle();
                    if (got) MHRewardBall.open(self.lobby, got.rewards, { layer: 0 });
                    self.lobby.node.runAction(cc.sequence(cc.delayTime(MH_FX.barT), cc.callFunc(function () { self.refresh(); })));
                }
            }
        });
    },

    // ------------------------------------------------------------------ line shop
    /**
     * LineShopItemManager.Init: đã mua + đang dùng "EQUIPPED" xanh lá (greencolor), đã mua "EQUIP" trắng, chưa mua
     * "giá<gem>" trắng (giá không đổi màu theo số gem như thẻ khác).
     */
    _lineCards: function () {
        var cur = MHProfile.lineCode(), key = cur;
        for (var k = 0; k < 3; k++) key += '/' + MHProfile.lineBought(k);
        if (key === this._lineKey) return;
        this._lineKey = key;
        for (var i = 0; i < this.lineCards.length; i++) {
            var t = MHLayout.find(this.lineCards[i], 'price'), s, c = '#ffffffff';
            if (!MHProfile.lineBought(i)) s = MHProfile.linePrice(i) + '<sprite=0>';
            else if (i === cur) { s = '<size=70%>EQUIPPED'; c = this.LINE_GREEN; }
            else s = '<size=70%>EQUIP';
            MHLayout.setText(t, s);
            if (t && t._txt) t._txt.setTextColor(c);
        }
    },
    /**
     * OnLineItemclicked: đang dùng -> thôi; thiếu gem -> popup hết gem tầng 1 (sfx_not_enough_gem); mua -> trừ gem, event 6
     * (thanh gem + các tab), sfx_buy_confirm; rồi OnItemSelected: Init lại 3 thẻ + SetTrail.
     */
    clickLine: function (k) {
        var r = MHProfile.lineClick(k);
        if (!r.ok) {
            if (r.why === 'gem') MHLobbyPopups.outOfGem(this.lobby, r.price, 1);
            return;
        }
        if (r.bought) {
            this.lobby.refreshTop();
            MHSound.play('sfx_buy_confirm');
        }
        this._lineCards();
        this._lineTrail();
    },
    _trailSetup: function () {
        var self = this;
        this.trailRoot = new cc.Node();
        this.lobby.stage.addChild(this.trailRoot, 10);
        this.trails = [null, null, null];
        this.trail = null;
        this._tid = null;
        this._lineTrail();
        // nghe chạm riêng, không nuốt: node con của sảnh nên nhận trước bộ chạm của sảnh, nút / cuộn vẫn chạy
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) { return self._trailBegan(t); },
            onTouchMoved: function (t) { self._trailMoved(t); },
            onTouchEnded: function (t) { self._trailEnded(t); },
            onTouchCancelled: function (t) { self._trailEnded(t); }
        }), this.trailRoot);
    },
    /** SetTrail: mỗi kiểu một bộ vệt như customTrails gốc (vệt kiểu cũ tự tàn), đời 0,5 s. */
    _lineTrail: function () {
        var k = MHProfile.lineCode();
        if (!this.trails[k]) this.trails[k] = MHTrail.create(this.trailRoot, 0, k, 0.5);
        if (this.trail && this.trail !== this.trails[k]) this.trail.emit(false);
        this.trail = this.trails[k];
    },
    /** Chạm xuống: ClearTrail; giữ: SetEmit(true) + vị trí; nhấc: SetEmit(false). Chỉ ngón đầu (Input.GetTouch(0)). */
    _trailBegan: function (t) {
        if (this.lobby.cur !== 3 || this._tid !== null) return false;
        this._tid = t.getID();
        var p = this.lobby.stage.convertToNodeSpace(t.getLocation());
        this.trail.clear();
        this.trail.move(p.x, p.y);
        this.trail.emit(true);
        return true;
    },
    _trailMoved: function (t) {
        if (t.getID() !== this._tid) return;
        var p = this.lobby.stage.convertToNodeSpace(t.getLocation());
        this.trail.move(p.x, p.y);
    },
    _trailEnded: function (t) {
        if (t.getID() !== this._tid) return;
        this._trailMoved(t);
        this._tid = null;
        this.trail.emit(false);
    },

    // ------------------------------------------------------------------ chung
    /** Số liệu đổi (nhận hàng, gem, mở khu, sang ngày): xếp lại mục, thẻ quái chỉ đổi màu giá (OnGemQuantityChanged). */
    refresh: function () {
        this.layout();
        if (!MHProfile.bundle().bought) this._bundleCard();
        this._adsRefresh();
        for (var i = 0; i < this.msCards.length; i++) MHMonsterShop.cardColor(this.msCards[i]);
        this._lineCards();
        this._lineTrail();
    },
    /** Mỗi giây: chữ hồi / trạng thái của mọi nút video (FREE GEMS, 4 thẻ item, gói). */
    _adsRefresh: function () {
        this.adsW.refresh();
        for (var i = 0; i < this.itemCards.length; i++) this.itemCards[i].ad.refresh();
        if (!MHProfile.bundle().bought) this.bundleW.refresh();
    },
    onFocus: function () { this.refresh(); },
    /** Wow 05/11 (MH_FX): vào tab thì thẻ quái, gói ưu đãi, tấm FREE GEMS, 4 thẻ item bung so le (đều trước tapMax). */
    wow: function () {
        var F = MH_FX, L = MHLayout, list = this.msCards.slice();
        list.push(MHLayout.find(this.bundle, 'bg (1)'), MHLayout.find(this.ads, 'bg (1)'));
        L.stagger(list, F.tab0, F.tabStep);
        L.stagger(this.itemCards.slice(), F.tab0 + 0.05, 0.03);
    },
    /** Nút + của thanh gem: cuộn tới tấm FREE GEMS. */
    focusGem: function () {
        this.refresh();
        this.scroll.to(-this.adsY - 40, 0.4);
    },
    update: function (dt) {
        for (var i = 0; i < 3; i++) if (this.trails[i]) this.trails[i].update(dt);
        this.scroll.update(dt);
        // MonsterSectionScrollElement.Update: chữ giờ ghi lại mỗi 60 s
        this._msTick -= dt;
        if (this._msTick <= 0) { this._msTick = 60; this._msTime(); }
        this._t = (this._t || 0) - dt;
        if (this._t > 0) return;
        this._t = 1;
        var b = MHProfile.bundle();
        if (!b.bought) this._bundleTime(b.endsIn);
        this._adsRefresh();
        // sang khung 8 giờ mới (hết giờ -> event 7 -> SetupShopData): rút lại shop quái, chấm đỏ theo cờ 1 / 4
        if (MHProfile.mshop().key !== this._msKey) {
            this._msSetup();
            if (this.lobby.shopDot) this.lobby.shopDot.setVisible(MHProfile.shopDotOn());
        }
        // gói mới / đã mở: dựng lại vị trí
        var key = b.key + '/' + b.idx + '/' + b.bought;
        if (key !== this._key) { this._key = key; this.refresh(); }
    }
};
