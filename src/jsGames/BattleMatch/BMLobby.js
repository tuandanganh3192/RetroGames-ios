// FILE: src/jsGames/BattleMatch/BMLobby.js
/**
 * BMLobby — sảnh Battle Match (StartScene gốc của Battle Match 3): 4 tab nằm ngang SETTINGS / TEAM / BATTLE (bản đồ) /
 * SHOP, vuốt ngang hoặc bấm thanh tab dưới để đổi; bốn thanh trên: vàng + gem (góc phải), EXP + tim (góc trái).
 *
 * Tab dựng từ chính bố cục gốc (HorizontalScrollableArea/Container/<Tab>Layout) — dựng tab BATTLE ngay, ba tab kia dựng
 * dần mỗi khung một tab (màn chờ BMController._loading gọi buildStep). Mỗi tab là đối tượng {node, onFocus(), refresh(),
 * drag?, update?(dt), appFocus?(), focusSection?(s), highlightNew?()} do BMSettingTab / BMTeamTab / BMHomeTab / BMShopTab dựng
 * (new X(lobby, node)); các tab tự nghe sự kiện qua BMPopups.on(id, fn, lobby) (3001 / 3002 / 4 / 5 / 6 / 12...).
 * StartSceneManager.Start 0x41F0E4: SetVolumeMusic(0,5) (BMController._startScene), InitTabs (mỗi tab về 0, SetScreenFit,
 * Init), hai nền đầu SetScreenFit, PlacingTabs 0x41F80C (tab i ở x = extendedScreenWidth x i, LeftOuter -W, RightOuter
 * W x 4), tabScroll.Init (SceneTabScrollWrapper 0x3ADB0C: visible W, content 4W), SceneTabIndicator.Init, SetFocus(2, true).
 * CheckAndUpdateNewDay chỉ đặt thông báo Android (clone không có); voteGamePopupFlag (mời Rate) không chỗ nào bật.
 * Đổi tab = UIScrollableAreaWrapper.SetFocus 0x27FA38: event 3001 ngay, container DOLocalMoveX 0,5 s OutQuad KHÔNG dừng
 * tween cũ (tween tạo sau thắng mỗi khung, tween nào xong cũng bắn 3002), xong mới event 3002.
 * Vuốt = SceneTabScrollWrapper + tk2dUIScrollableArea (đọc thẳng chạm mỗi khung, xem _sw*).
 * Thanh tab = SceneTabIndicator 0x3AD340 + LowerBarButtonInfos: rộng screenWidth / 4 (khung 16:9 an toàn của
 * DatabaseCenter.InitScreenSize, không phải bề ngang mở rộng); ô chọn: nền tụt 0,2 m, icon (con của nền) nhô 0,2 m trong
 * 0,2 s, nền btn_selectdock, hiện chữ. Chấm đỏ: Team = số quái mới (BMTeamTab gọi teamDot), Shop = cờ 1 / 4 (ở đây).
 * Lớp này là "host" của popup sảnh: stage, input, scope, hy, hx, W, topZ, popups, pushPopup(p), refreshTop(), go(k),
 * openShop(), onBack(), barPos(kind), gemFly(...), teamDot(n), shopDot(on), scene.
 * Phím back cứng (onKeyReleased): bản gốc không gọi OnBackAndroidbtnClicked ở đâu (back không làm gì); clone: có popup thì
 * đóng popup trên cùng, đang ở tab khác thì về BATTLE, không thì thoại "Exit" gốc (Yes -> scene.exitGame()).
 */
var BMLobby = cc.Layer.extend({
    TAB_NAMES: ['SettingLayout', 'TeamLayout', 'HomeLayout', 'ShopLayout'],
    BTN_NAMES: ['SettingBtn', 'TeamBtn', 'HomeBtn', 'ShopBtn'],
    N: 4,               // SceneTabScrollWrapper.anchors (BreedLayout tắt sẵn trong scene)
    HOME: 2,
    SHOP: 3,
    W: 1080,            // GameTools.extendedScreenWidth (px) — ctor đặt lại theo bề ngang stage
    SW: 1080,           // GameTools.screenWidth: khung 16:9 trong màn (DatabaseCenter.InitScreenSize 0x31B89C)
    MIN_X: -540,        // GameTools.screenMinX
    BOUND: 0.5,         // UIScrollableAreaWrapper.boundDuration
    VIS: 10.8,          // visibleAreaLength = W (m) — số chia trong lực kéo quá đầu của tk2dUIScrollableArea
    RANGE: 3240,        // contentLength 4 x W - visibleAreaLength W (px)
    MIN_SWIPE: 50,      // SceneTabScrollWrapper.minSwipeDis (pixel màn thật)
    MAX_ANGLE: 30,      // maxSwipeDirAngle (độ quanh trục ngang)

    ctor: function (scene, tab) {
        this._super();
        this.scene = scene;
        this.popups = [];
        this.stage = BMLayout.stage(this, 0, 'StartScene');
        this.hy = this.stage.hy;
        this.hx = this.stage.hx;
        this.W = this.hx * 2; this.VIS = this.W / 100; this.RANGE = this.W * (this.N - 1);
        var sm = BMLobby.screen(this.hx, this.hy);
        this.SW = sm.w; this.MIN_X = sm.minX;
        // điểm cocos -> pixel màn thật (minSwipeDis gốc đo bằng pixel Input.touch)
        var fs = cc.view.getFrameSize();
        this._pxK = fs && fs.width > 0 ? fs.width / cc.winSize.width : 1;
        this.input = new BMLayout.Input(this);
        this.scope = this.input.push(new BMLayout.Scope('lobby'));
        this.scope.modal = true;
        this.topZ = 900;
        this.cur = this.HOME;
        this.tabs = [null, null, null, null];
        this._tw = [];              // tween DOLocalMoveX của container đang chạy (SetFocus)
        this._sw = null;            // chạm đang theo dõi (DetermineSwipeDirection)
        this._lastAnchor = 0;       // lastFocusedAnchorIndex: Init = 0, chỉ GetTheClosestElementToAnchor đổi
        this._inProg = false;       // isSwipeScrollingInProgress: bật lần vuốt đầu, đường của wrapper không tắt lại
        this._down = false;         // isBackgroundButtonDown
        this._pct = 0;              // percent của vùng cuộn: chỉ cập nhật lúc kéo (tween SetFocus không đụng)
        this._press = 0; this._cStart = 0; this._dest = 0;
        // curFocusedSceneTab riêng của từng bên nghe 3002: GemBarIncrementEffect.Start và ShopTabManager.Init đặt 2
        this._gemTab = 2; this._shopTab = 2;
        this._buildContainer();
        this._buildCamera();
        var k = tab === undefined ? this.HOME : tab;
        this._buildTab(k);
        this.go(k, true);
        var self = this;
        // chạm không trúng nút: cuộn dọc của tab đang xem (danh sách Team / Shop)
        this.scope.drag = {
            scrollOver: true,
            began: function (pt) {
                var t = self.tabs[self.cur];
                self._vs = t && t.drag ? t.drag : null;
                return self._vs ? self._vs.began(pt) : false;
            },
            moved: function (pt) { if (self._vs) self._vs.moved(pt); },
            ended: function (pt, cancel) { var v = self._vs; self._vs = null; if (v) v.ended(pt, cancel); }
        };
        // mọi chạm của sảnh (trúng nút hay không): vuốt đổi tab
        this.scope.watch = {
            began: function (pt) { self._swBegan(pt); },
            moved: function (pt) { self._swMoved(pt); },
            ended: function (pt, cancel) { self._swEnded(pt, cancel); }
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                self.onBack();
            }
        }), this);
        // OnApplicationFocus(true) (app quay lại): xem _appFocus
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_show',
            callback: function () { self._appFocus(); }
        }), this);
        this.scheduleUpdate();
        this._intro(k);
    },

    // ------------------------------------------------------------------ wow 05/11 (BM_FX)
    /**
     * Anh 05/11: vào sảnh phải sống động. Cụm hiện lần lượt ~0,9 s: hai cụm thanh trên trượt vào từ hai mép (số vàng / gem
     * đếm từ 0), thanh tab trồi từ đáy, nút tab bung so le, nội dung tab đang xem vào (tab.intro). Chỉ thêm chuyển động —
     * chỗ / tỉ lệ cuối giữ nguyên; nút bấm được ngay (chạm theo toạ độ đang vẽ, tới 0,3 s đã gần chỗ cuối). introSnap() đặt
     * thẳng về đích (tutorial sảnh chốt toạ độ focus ngay khung đầu: BMTutorialLobby gọi lúc bật runningTutFlag).
     */
    _intro: function (k) {
        var F = BMLayout.fx, list = this._fxl = [], i, j = 0;
        F.slide(this._ul, -520, 0, 0.02, list);
        F.slide(this._ur, 520, 0, 0.08, list);
        F.slide(this._low, 0, -320, 0.06, list);
        for (i = 0; i < this.N; i++) {
            if (!this.bar[i] || BMLobby.BAR_TABS.indexOf(i) < 0) continue;
            F.pop(this.bar[i].b, 0.22 + j * BM_FX.STEP, null, list);
            j++;
        }
        this._countTop(0.2);
        var t = this.tabs[k];
        if (t && t.intro) t.intro(0.1, list);
    },
    /** Số vàng / gem đếm từ 0 lên số hồ sơ (gem đang bay thì thôi); _goldText / _setGems không ghi đè khi cùng đích. */
    _countTop: function (d) {
        var F = BMLayout.fx, self = this, b = this.bars, g = BMProfile.gold(), m = BMProfile.gem();
        if (g > 0) {
            this._cntGold = g;
            F.count(b.gold.text, 0, g, { delay: d, done: function () { self._cntGold = null; } });
        }
        if (m > 0 && !this.gem.busy()) {
            this._cntGem = m;
            F.count(b.gem.text, 0, m, { delay: d + 0.05, done: function () { self._cntGem = null; },
                                        fmt: function (v) { return (self._teamOn ? '<color=#FFFFFF>' : '') + v; } });
        }
    },
    /** Popup Daily Reward (BMHomeTab.dailyReward) che lượt vào đầu tiên: đóng popup thì chạy lại từ đầu. */
    replayIntro: function () {
        if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(this)) return;
        this.introSnap();
        this._intro(this.cur);
    },
    /** Dừng hoạt cảnh vào của sảnh, mọi cụm về đúng chỗ, số thật. */
    introSnap: function () {
        BMLayout.fx.settle(this._fxl);
        var b = this.bars;
        if (this._cntGold !== null && this._cntGold !== undefined) { BMLayout.fx.countStop(b.gold.text); this._cntGold = null; }
        if (this._cntGem !== null && this._cntGem !== undefined) { BMLayout.fx.countStop(b.gem.text); this._cntGem = null; }
        this._goldText();
        this._gemTxt = null;
        if (!this.gem.busy()) this._gemText();
    },

    onEnter: function () {
        this._super();
        this.refreshTop();
        var t = this.tabs[this.cur];
        if (t && t.onFocus) t.onFocus();
    },
    onExit: function () {
        if (this.input) this.input.release();
        // GameEventCenter: thôi nghe (sảnh, thanh, tab, popup còn mở)
        for (var i = 0; i < this.popups.length; i++) BMPopups.offOwner(this.popups[i]);
        BMPopups.offOwner(this);
        this._super();
    },

    // ------------------------------------------------------------------ dựng
    _buildContainer: function () {
        this.container = new cc.Node();
        this.stage.addChild(this.container, 0);
        this.tabDefs = [];
        var kids = BMLayout.def('StartScene', 'HorizontalScrollableArea/Container').c || [];
        for (var i = 0; i < this.N; i++) {
            this.tabDefs.push(BMLayout.def('StartScene', 'HorizontalScrollableArea/Container/' + this.TAB_NAMES[i]));
        }
        // nền hai đầu (kéo quá tab đầu / cuối) + mây (mây giữ chỗ trong scene, không theo PlacingTabs)
        for (var k = 0; k < kids.length; k++) {
            var n = kids[k].n;
            if (n !== 'LeftOuter' && n !== 'RightOuter' && n !== 'clouds') continue;
            var node = BMLayout.build(kids[k], { hy: this.hy, hx: this.hx });
            this._coverBg(node);
            this.container.addChild(node, BMLayout.zOrder(kids[k]));
            if (n === 'clouds') { this._clouds(node); continue; }
            BMLayout.fitLayouts(node, this.hy, this.hx);
            node.setPositionX(n === 'LeftOuter' ? -this.W : this.W * this.N);
        }
    },
    /** FullLayoutScaler: nền BG_home đúng cỡ khung tab (rộng W, phủ kín chiều cao máy) — các tab nằm sát nhau. */
    _coverBg: function (root) { BMLayout.cover(root, this.hy, this.W); },
    /**
     * CloudBehavior (8 mây, speed 0,5 m/s = 50 px/s): Start nhớ startLocalPos = chỗ đặt với x = startPoint.x; Update
     * x += spd x dt, qua endPoint.x thì về startLocalPos và spd = speed x Random.Range(0,9, 1,1). Bóng "cloud1 (1)" là
     * con của từng mây.
     */
    _clouds: function (node) {
        this._cloudNode = node;
        var st = BMLayout.find(node, 'cloudStartPoint'), en = BMLayout.find(node, 'cloudEndpoint');
        var x0 = st ? st.getPositionX() : -2500, x1 = en ? en.getPositionX() : 4500, ch = node.getChildren();
        this._cl = [];
        for (var i = 0; i < ch.length; i++) {
            var d = ch[i]._def;
            if (!d || !d.mb || d.mb.indexOf('CloudBehavior') < 0) continue;
            this._cl.push({ n: ch[i], x0: x0, x1: x1, y: ch[i].getPositionY(), spd: 50 });
        }
    },
    _cloudTick: function (dt) {
        var cl = this._cl || [];
        for (var i = 0; i < cl.length; i++) {
            var c = cl[i], x = c.n.getPositionX() + c.spd * dt;
            if (c.x1 < x) {
                x = c.x0;
                c.n.setPositionY(c.y);
                c.spd = 50 * (0.9 + Math.random() * 0.2);
            }
            c.n.setPositionX(x);
        }
    },
    _buildTab: function (i) {
        if (this.tabs[i]) return this.tabs[i];
        var node = BMLayout.build(this.tabDefs[i], { hy: this.hy, hx: this.hx });
        node.setPositionX(this.W * i);            // InitTabs: về 0 + SetScreenFit; PlacingTabs: x = W x i
        this._coverBg(node);
        BMLayout.fitLayouts(node, this.hy, this.hx);
        this.container.addChild(node, BMLayout.zOrder(this.tabDefs[i]));
        var t, self = this, K = [BMSettingTab, BMTeamTab, BMHomeTab, BMShopTab][i];
        var init = function () { t = new K(self, node); };
        // gốc: cả 4 tab là vật của StartScene, InitTabs khởi tạo lúc scene hiện (tween bị Init tắt kêu lúc đó). Dựng trong
        // màn chờ (BMController._loading) thì đếm vào cụm click lúc sảnh hiện; dựng muộn lúc sảnh đang chạy thì không kêu
        if (BMLayout.collecting()) init();
        else BMLayout.quiet(init);
        t.node = node;
        this.tabs[i] = t;
        if (this.bar) this._raiseBar();
        return t;
    },
    /** Nút thanh trên + thanh tab đăng ký lại sau nội dung tab vừa dựng (Scope.hit ưu tiên nút đăng ký sau). */
    _raiseBar: function () {
        var self = this, sc = this.scope;
        this._barsOn(sc, { fixed: true });
        for (var i = 0; i < this.N; i++) (function (k) {
            var b = self.bar[k].b;
            sc.off(b);
            sc.on(b, function () { self._tabBtn(k); }, { fixed: true });
        })(i);
    },
    /**
     * Bốn thanh trên là tk2dUIItem cả thanh (addIcon của GemBar để null): GemBarManager.OnAddGemIconClicked 0x358A0C /
     * CoinBar.OnCoinBarClicked 0x2D1A10 -> openShop; ExpBar.OnExpBarClicked 0x32B81C -> XpLevelInfoPopup tầng 2;
     * HeartBar.OnAddHeartClicked 0x3D2694 -> AddHeartPopup tầng 2.
     */
    _barsOn: function (sc, opt) {
        var self = this, b = this.bars;
        sc.off(b.gem.node); sc.off(b.gold.node); sc.off(b.exp.node); sc.off(b.heart.node);
        sc.on(b.gem.node, function () { self.openShop(); }, opt);
        sc.on(b.gold.node, function () { self.openShop(); }, opt);
        sc.on(b.exp.node, function () { BMPopups.xpInfo(self, 2); }, opt);
        sc.on(b.heart.node, function () { BMPopups.addHeart(self, false, 2); }, opt);
    },
    /** LowerBarButtonInfos.OnClicked 0x37378C: sfx_click rồi SetFocus(tabIndex) (cả khi đang ở tab đó). */
    _tabBtn: function (k) {
        BMSound.click();
        this.go(k);
    },
    _buildCamera: function () {
        var cam = BMLayout.build(BMLayout.def('StartScene', 'tk2dCamera'), { hy: this.hy, hx: this.hx }), self = this;
        this.stage.addChild(cam, 20);
        this.cam = cam;
        // GemBar / goldBtn ở z thế giới -13, expBtn / heartBtn -12: TRƯỚC lớp tối của popup tầng 0-1 (-7 / -11), còn thanh tab
        // (-6) thì sau. Dời hai neo góc trên ra stage ở topZ (trên popup tầng 0-1 từ z 501; camera ở (0, 0) tỉ lệ 1 nên vị
        // trí giữ nguyên); popup tầng 2 trở lên đặt trên topZ (BMLayout.layerZ) nên lớp tối phủ cả các thanh như gốc
        var ur = BMLayout.find(cam, 'Anchor (UpperRight)'), ul = BMLayout.find(cam, 'Anchor (UpperLeft)');
        // wow 05/11: các cụm trượt vào lúc vào sảnh (_intro)
        this._ur = ur; this._ul = ul; this._low = BMLayout.find(cam, 'Anchor (LowerCenter)');
        [ur, ul].forEach(function (a) {
            // cùng khung, nhưng JSB nhả native nếu không ai giữ lúc tách khỏi cha
            if (a.retain) a.retain();
            a.removeFromParent(false);
            self.stage.addChild(a, self.topZ);
            if (a.release) a.release();
        });
        var gem = BMLayout.find(ur, 'GemBar'), gold = BMLayout.find(ur, 'goldBtn');
        var exp = BMLayout.find(ul, 'expBtn'), heart = BMLayout.find(ul, 'heartBtn');
        this.gemBar = gem;
        this.bars = {
            gem: { node: gem, text: BMLayout.find(gem, 'GemQuantity'), icon: BMLayout.find(gem, 'GemIcon') },
            gold: { node: gold, text: BMLayout.find(gold, 'goldQuantity'), icon: BMLayout.find(gold, 'goldIcon') },
            exp: { node: exp, lv: BMLayout.find(exp, 'exp/curLevelText'), text: BMLayout.find(exp, 'expText'),
                   icon: BMLayout.find(exp, 'exp') },
            heart: null
        };
        // Start của từng thanh: GemBarManager 0x358400 (nghe 6), CoinBar 0x2D16EC (12), ExpBar 0x32B46C (13), HeartBar
        // 0x3D1E0C (14; GetHeart lần đầu ghi tim = max vào hồ sơ mới)
        var EV = BMPopups.EV;
        BMPopups.on(EV.GEM, function () { self._gemText(); }, this);
        BMPopups.on(EV.GOLD, function () { self._goldText(); }, this);
        BMPopups.on(EV.EXP, function () { self._expText(); }, this);
        this._gemText(); this._goldText(); this._expText();
        this.heart = this.bars.heart = new BMLobby.HeartBar(this, heart);
        this.gem = new BMLobby.GemFly(this);
        this._barsOn(this.scope, { fixed: true });
        // reskin màn Team (mockup bm_m_team): nút "+" cạnh thanh gem, chỉ hiện ở tab Team. Đợt 3 (anh 06/11 "Btn về menu ...
        // giống các game khác ở bên trái trên"): MỘT nút BACK tròn navBack góc trên trái mọi tab = phím back (onBack: popup
        // trên cùng / tab khác về Journey / Journey hỏi thoát) — thay nút lùi riêng tab Team + nút BACK cột phải Journey
        this._heartNode = heart;
        this._navBack = BMLayout.find(ul, 'navBack');
        this._teamPlus = BMLayout.find(ur, 'teamPlus');
        if (this._navBack) this.scope.on(this._navBack, function () { BMSound.click(); self.onBack(); }, { fixed: true, down: 0.9 });
        // 11/12 (anh): app một game iOS (GameUtils.canLeaveGame false) -> ở tab BATTLE nút BACK chỉ còn hỏi thoát = rời game vô
        // nghĩa -> ẩn nút ở tab đó (ẩn thì Scope không bắt chạm); tab khác vẫn hiện (về BATTLE). Bật / tắt ở _startFocus.
        this._navHideHome = typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame();
        if (this._teamPlus) this.scope.on(this._teamPlus, function () { self.openShop(); }, { fixed: true });
        // thanh tab (nút nằm dưới camera, không phải con vùng cuộn: vuốt tab không bỏ nhấn)
        var tic = BMLayout.find(cam, 'Anchor (LowerCenter)/LowerScrollTab/TabIconContainer');
        var BT = BMLobby.BAR_TABS, bw = this.SW / BT.length, dock = BMArt.size('OfficialSpriteCollection/btn_Unselectdock').w || 210;
        this.bar = [];
        for (var i = 0; i < this.N; i++) {
            var b = BMLayout.find(tic, this.BTN_NAMES[i]);
            var bg = BMLayout.find(b, 'bg'), ic = BMLayout.find(bg, 'TeamIcon'), j = BT.indexOf(i);
            // SceneTabIndicator.Init: btnWidth = screenWidth / 4; LowerBarButtonInfos.Init 0x3733DC: SetSpriteWidth(bgBtn,
            // btnWidth) (scale.x x rộng / bề ngang bounds cục bộ), x = btnWidth x (i + 0,5) + screenMinX. Reskin: chỉ các
            // tab trong BAR_TABS (bỏ Settings), chia đều bề ngang
            if (j < 0) b.setVisible(false);
            b.setPositionX(this.MIN_X + bw * (Math.max(0, j) + 0.5));
            if (b._hit) b._hit = [b._hit[0], b._hit[1], Math.max(b._hit[2], bw), b._hit[3]];     // chạm kín bề ngang ô
            if (bg._vis) bg._vis.setScaleX(bg._vis.getScaleX() * bw / dock);
            var rec = { b: b, bg: bg, icon: ic, text: BMLayout.find(bg, 'buttonText'),
                        bgY: bg.getPositionY(), iconY: ic ? ic.getPositionY() : 0, on: false,
                        sx: bg._vis ? bg._vis.getScaleX() : 1 };
            this.bar.push(rec);
            if (j >= 0) (function (k) { self.scope.on(b, function () { self._tabBtn(k); }, { fixed: true }); })(i);
        }
        // ShopTabManager.SetupShopData 0x3B1118 (Init + mỗi sự kiện 7 UpdateShop): chấm đỏ Shop khi chưa bấm cửa hàng ngày
        // mới (cờ 1) hoặc chưa xem gói ưu đãi (cờ 4); TeamTabManager.Init: SetupRedDotNoti(số quái mới) — BMTeamTab gọi teamDot
        this.shopDotNode = BMLayout.find(this.bar[3].icon, 'RedDotWrapper (1)');
        this.teamDotNode = BMLayout.find(this.bar[1].icon, 'RedDotWrapper');
        // prefab để sẵn "88"; gốc Init đặt lại trước khung đầu — tab Team chưa dựng (dựng dần) thì tắt
        this.teamDot(0);
        BMPopups.on(EV.UPDATE_SHOP, function () { self._shopFlags(); }, this);
        this._shopFlags();
    },
    /**
     * SceneTabIndicator.OnSceneTabIsFocused 0x3AD760 -> LowerBarButtonInfos.SetFocus 0x373528 (đã đúng trạng thái thì thôi):
     * icon (con của nền) DOLocalMoveY tới normal + 0,2 m, chữ hiện, nền DOLocalMoveY tới normal - 0,2 m (0,2 s OutQuad), nền
     * btn_selectdock; bỏ chọn ngược lại (btn_Unselectdock). Đổi spriteId giữ scale tk2d (bề ngang đã nới).
     */
    _focusBar: function (k) {
        for (var i = 0; i < this.N; i++) {
            var r = this.bar[i], on = i === k;
            if (r.on === on) continue;
            r.on = on;
            if (r.icon) {
                r.icon.stopAllActions();
                r.icon.runAction(cc.moveTo(0.2, r.icon.getPositionX(), r.iconY + (on ? BMLobby.TAB_ICON_UP : 0)).easing(cc.easeQuadraticActionOut()));
            }
            if (r.text) r.text.setVisible(on);
            r.bg.stopAllActions();
            r.bg.runAction(cc.moveTo(0.2, r.bg.getPositionX(), r.bgY + (on ? BMLobby.TAB_SEL_UP : 0)).easing(cc.easeQuadraticActionOut()));
            BMPopups.setSprite(r.bg, 'OfficialSpriteCollection/' + (on ? 'btn_selectdock' : 'btn_Unselectdock'));
            if (r.bg._vis) r.bg._vis.setScaleX(r.sx * (on ? BMLobby.TAB_SEL_W : 1));
        }
    },

    // ------------------------------------------------------------------ thanh trên
    /** GemBarManager.OnGemQuantityChanged 0x35866C (displayMode 0): GetGem().ToString(). */
    _gemText: function () { this._setGems(BMProfile.gem()); },
    _setGems: function (v) {
        // wow 05/11: đang đếm lên đúng số này thì để bộ đếm ghi; số khác (gem bay, mua...) thì dừng đếm, ghi số thật
        if (this._cntGem === v) { this._gemTxt = v; return; }
        if (this._cntGem !== null && this._cntGem !== undefined) { BMLayout.fx.countStop(this.bars.gem.text); this._cntGem = null; }
        if (this._gemTxt === v) return;
        this._gemTxt = v;
        BMLayout.setText(this.bars.gem.text, (this._teamOn ? '<color=#FFFFFF>' : '') + v);
    },
    /** CoinBar.OnGoldQuantityChanged 0x2D1944: GetGold().ToString(). */
    _goldText: function () {
        var v = BMProfile.gold();
        if (this._cntGold === v) return;            // wow 05/11: bộ đếm đang lên đúng số này
        if (this._cntGold !== null && this._cntGold !== undefined) { BMLayout.fx.countStop(this.bars.gold.text); this._cntGold = null; }
        BMLayout.setText(this.bars.gold.text, String(v));
    },
    /** ExpBar.OnExpChanged 0x32B680: ExpLevel.ToString(), "{0}/{1}" exp / TargetExp. */
    _expText: function () {
        var P = BMProfile, e = this.bars.exp;
        BMLayout.setText(e.lv, String(P.xpLevel()));
        BMLayout.setText(e.text, P.exp() + '/' + P.targetExp());
    },
    /** Vị trí (px stage) icon của thanh kind ('gem' | 'gold' | 'exp' | 'heart'): GameTools.gemBarPos / coinBarPos / xpBarPos / heartBarPos. */
    barPos: function (kind) {
        var b = this.bars[kind], n = b && b.icon;
        if (!n) return cc.p(0, 0);
        return this.stage.convertToNodeSpace(n.convertToWorldSpace(cc.p(0, 0)));
    },
    /** Chấm đỏ tab TEAM (TeamTabManager.SetupRedDotNoti 0x27497C): n < 1 tắt, không thì bật + số. */
    teamDot: function (n) {
        var d = this.teamDotNode;
        if (!d) return;
        d.setVisible(n >= 1);
        if (n >= 1) BMLayout.setText(BMLayout.find(d, 'newMonsterCountText'), String(n));
    },
    /** Chấm đỏ tab SHOP (redDotNoti của ShopTabManager). */
    shopDot: function (on) { if (this.shopDotNode) this.shopDotNode.setVisible(!!on); },
    /** clickedNewDailyStoreFlag / checkedBundleOffer = cờ 1 / 4; chấm bật khi thiếu một trong hai. */
    _shopFlags: function () {
        this._dailyStore = BMProfile.flag(1);
        this._bundleSeen = BMProfile.flag(4);
        this.shopDot(!this._dailyStore || !this._bundleSeen);
    },
    /**
     * OnApplicationFocus(true) ('game_on_show'): HeartBar 0x3D2740 đọc lại tim (như sự kiện 14); ShopTabManager 0x3B2130
     * bắn sự kiện 7 UpdateShop (SetupShopData: chấm đỏ ở đây + nội dung Shop của tab); tab nào có appFocus() thì gọi.
     */
    _appFocus: function () {
        this.heart.changed();
        BMPopups.trigger(BMPopups.EV.UPDATE_SHOP);
        for (var k = 0; k < this.N; k++) { var t = this.tabs[k]; if (t && t.appFocus) t.appFocus(); }
    },

    // ------------------------------------------------------------------ chuyển tab
    /**
     * UIScrollableAreaWrapper.SetFocus(k, instant): event 3001 ngay; instant = đặt container + 3002 luôn, không thì thêm một
     * tween 0,5 s (không dừng tween đang chạy) và 3002 khi tween đó xong.
     */
    go: function (k, instant) {
        if (k < 0 || k >= this.N) return;
        var t = this._buildTab(k), prev = this.cur;
        this.cur = k;
        this._startFocus(k);
        if (prev !== k && t.onFocus) t.onFocus();
        // wow 05/11: đổi trang thì nội dung trang mới vào lần lượt (vào sảnh thì _intro lo)
        if (!instant && prev !== k && t.intro) t.intro(0.08, null);
        if (instant) {
            this.container.setPositionX(-this.W * k);
            this._focused(k);
            return;
        }
        this._tw.push({ k: k, to: -this.W * k, from: null, t: 0 });
    },
    /** Event 3001 (OnStartFocusAnotherTab): SceneTabIndicator (đăng ký sau cùng nên chạy trước) rồi các bên nghe khác. */
    _startFocus: function (k) {
        this._focusBar(k);
        this._teamBar(k === 1);
        if (this._navBack && this._navHideHome) this._navBack.setVisible(k !== this.HOME);   // 11/12 (anh): xem _buildCamera
        BMPopups.trigger(BMPopups.EV.START_FOCUS, { focusedSceneTab: k });
    },
    /** DOTween: mọi tween của container cập nhật theo thứ tự tạo (tween sau ghi đè), xong tween nào bắn 3002 của tween đó. */
    _tweens: function (dt) {
        if (!this._tw.length) return;
        var list = this._tw.slice();
        for (var i = 0; i < list.length; i++) {
            var w = list[i], at = this._tw.indexOf(w);
            if (at < 0) continue;
            if (w.from === null) w.from = this.container.getPositionX();
            w.t = Math.min(this.BOUND, w.t + dt);
            var e = w.t / this.BOUND;
            this.container.setPositionX(w.from + (w.to - w.from) * e * (2 - e));
            if (w.t >= this.BOUND) {
                this._tw.splice(at, 1);
                this._focused(w.k);
            }
        }
    },
    /**
     * Reskin (mockup bm_m_team): tab Team chỉ còn nút lùi + thanh gem có nút "+"; thanh EXP / tim / vàng ẩn, mây trôi của
     * sảnh ẩn (mockup Team không có). Thanh gem theo mockup Team (khác mockup sảnh): viên thuốc 166 x 59 px mockup
     * (754..920, 27..86) -> 9-slice 149,7 x 53,2 texel, viên ngọc to x1,15 lấn trái mép thanh, số trắng x1,5.
     * Sang tab khác trả lại như sảnh.
     */
    _teamBar: function (on) {
        var b = this.bars;
        if (!b || this._teamOn === on) return;
        this._teamOn = on;
        [b.gold.node, b.exp.node, this._heartNode].forEach(function (n) { if (n) n.setVisible(!on); });
        if (this._teamPlus) this._teamPlus.setVisible(on);
        if (this._cloudNode) this._cloudNode.setVisible(!on);
        var gem = b.gem.node, ic = b.gem.icon, tx = b.gem.text, bg = BMLayout.find(gem, 'bg (1)');
        if (!this._gemHome) {
            this._gemHome = { p: gem.getPosition(), ip: ic ? ic.getPosition() : null, is: ic ? ic.getScaleX() : 1,
                              tp: tx ? tx.getPosition() : null };
        }
        var h = this._gemHome;
        gem.setPosition(on ? cc.p(-275.7, -90.7) : h.p);
        if (ic) { ic.setPosition(on ? cc.p(-25.2, 25.5) : h.ip); ic.setScale(on ? h.is * 1.15 : h.is); }
        // y 25,2 -> 18,4 (fb0611d): chữ số có tx.oy 3,8 (canh giữa mặt viên ở sảnh, bm_layout.py _OY); x1,5 ở Team thì oy
        // phóng theo -> hạ lại cho tâm chữ hoa vào giữa mặt viên Team (đo harness)
        if (tx) { tx.setPosition(on ? cc.p(59.5, 18.4) : h.tp); tx.setScale(on ? 1.5 : 1); }
        if (bg && bg._def && bg._def.dim) BMLayout.sliceSize(bg, on ? 149.7 : bg._def.dim[0], on ? 53.2 : bg._def.dim[1]);
        this._gemTxt = null;
        this._gemText();
    },
    /** Event 3002 (OnFocusSceneTab, SceneTabFocusData lúc trang trượt tới nơi). */
    _focused: function (k) {
        // GemBarIncrementEffect.OnFocusSceneTab 0x358378: sang tab khác -> gem đang chờ bay hết, số = hồ sơ
        if (k !== this._gemTab) this.gem.finish();
        this._gemTab = k;
        // ShopTabManager.OnSceneTabFocused 0x3B1FEC: vào Shop từ tab khác khi chưa đủ hai cờ -> tắt chấm, bật cờ 1 + 4,
        // monsterShop.HighlightNewItems (tab Shop: highlightNew)
        if (this._shopTab !== this.SHOP && k === this.SHOP && !(this._dailyStore && this._bundleSeen)) {
            this.shopDot(false);
            this._dailyStore = this._bundleSeen = true;
            BMProfile.setFlag(1, true);
            BMProfile.setFlag(4, true);
            var st = this.tabs[this.SHOP];
            if (st && st.highlightNew) st.highlightNew();
        }
        this._shopTab = k;
        BMPopups.trigger(BMPopups.EV.FOCUSED, { focusedSceneTab: k });
    },
    /**
     * GemBarManager.OnAddGemIconClicked 0x358A0C / CoinBar.OnCoinBarClicked 0x2D1A10: ChangeTabView 1001 tới mọi popup
     * (người đăng ký sau cùng trước; PopupBase.OnHandleChangeTabView = ClosePopup, popup có onTabChange(data) tự xử và đặt
     * data.allowToChange = false để chặn); còn cho đổi thì SetFocus(3) + vùng cuộn Shop DOLocalMoveY tới mục GemSection
     * (sectionToContainerLocalPos[3], 0,8 s) — tab Shop: focusSection(3).
     */
    openShop: function () {
        var data = { allowToChange: true };
        BMPopups.trigger(BMPopups.EV.CHANGE_TAB, data);
        if (!data.allowToChange) return;
        this.go(this.SHOP);
        var t = this.tabs[this.SHOP];
        if (t && t.focusSection) t.focusSection(3);
    },

    // ------------------------------------------------------------------ vuốt (SceneTabScrollWrapper + tk2dUIScrollableArea)
    /*
     * Gốc đọc Input.touch(0) mỗi khung: DetermineSwipeDirection 0x3ADC64 (mọi pha) quyết hướng một lần khi ngón tay cách
     * điểm chạm đầu từ 50 pixel màn: lệch trục ngang dưới 30 độ thì nhận vuốt và pha khung đó đổi thành Began. Began / Moved /
     * Ended chỉ chạy khi đã nhận và không có popup (popupCount đếm sự kiện 2 / 3); Stationary / Canceled bỏ qua.
     *   Began 0x3ADED0: DOKill container (tween SetFocus chết, không bắn 3002), OnBackgroundButtonDown, sự kiện 4.
     *   Moved:  lệch = -(x - x mốc) (px stage); lần đầu |lệch| > 0,02 m thì bắt đầu trượt; đích = offset mốc + lệch (x 0,5
     *           nếu percent khung trước ngoài [0, 1]); đang giữ mà đích quá đầu thì kéo lại 0,5 x phần quá / 10,8; percent đổi
     *           thì container = -đích.
     *   Ended 0x3ADFA0: (đã nhận, không popup) thả + SetFocus(GetTheClosestElementToAnchor(favorableX)); rồi sự kiện 5 với
     *           MỌI lần nhả tay (kể cả chạm thường). Nếu khung Ended mới đủ 50 px thì nó thành Began (không có 5).
     * Chạm cocos đến theo từng sự kiện nên Moved chỉ ghi vị trí mới nhất, update xử lý mỗi khung một lần (_swFrame). Đoạn di
     * cùng khung với lúc nhả tay không bao giờ được áp, như gốc.
     */
    _swBegan: function (pt) {
        this._sw = { first: pt, en: false, det: false, fav: 0, pt: null };
    },
    /** DetermineSwipeDirection ở pha khác Began: trả true khi vừa nhận vuốt (pha khung này thành Began). */
    _swDetermine: function (s, pt) {
        if (s.det) return false;
        // anh 03/11: "tắt tính năng kéo ngang để sang tab ở sảnh" — chỉ đổi tab bằng thanh tab
        if (!BMLobby.SWIPE_TABS) { s.det = true; return false; }
        var dx = (pt.x - s.first.x) * this._pxK, dy = (pt.y - s.first.y) * this._pxK;
        if (dx * dx + dy * dy < this.MIN_SWIPE * this.MIN_SWIPE) return false;
        s.det = true;
        var ang = Math.atan2(Math.abs(dy), dx) * 180 / Math.PI;      // Vector2.Angle((1, 0), d)
        if (ang < this.MAX_ANGLE || ang > 180 - this.MAX_ANGLE) {
            s.en = true;
            s.fav = dx <= 0 ? -1 : 1;
            return true;
        }
        return false;
    },
    _swMoved: function (pt) {
        if (this._sw) this._sw.pt = pt;
    },
    /** Khung có ngón tay di (pha Moved): update gọi mỗi khung, trước tween. */
    _swFrame: function () {
        var s = this._sw, pt = s && s.pt;
        if (!pt) return;
        s.pt = null;
        if (this._swDetermine(s, pt)) { this._swDown(pt); return; }
        if (s.en && !this.popupCount()) this._swMove(pt);
    },
    _swEnded: function (pt, cancel) {
        var s = this._sw;
        this._sw = null;
        if (!s || cancel) return;
        if (this._swDetermine(s, pt)) { this._swDown(pt); return; }
        if (s.en && !this.popupCount()) {
            this._down = false;                                     // BackgroundButtonRelease
            this.go(this._closest(s.fav));
        }
        BMPopups.trigger(BMPopups.EV.SWIPE_END);
    },
    /** OnTouchBeganHandler (UIScrollableAreaWrapper 0x2875DC) + sự kiện 4 (StartSwipeHorizontal). */
    _swDown: function (pt) {
        if (this.popupCount()) return;
        this._tw.length = 0;
        this._press = this.stage.convertToNodeSpace(pt).x;
        this._cStart = this._dest = -this.container.getPositionX();
        this._down = true;
        this._buildNear();
        BMPopups.trigger(BMPopups.EV.SWIPE_START);
    },
    /** OnTouchMovedHandler: UpdateSwipeScrollDestintationPosition(pos, true) + OnSwipeScrollingInProgress. */
    _swMove: function (pt) {
        var md = -(this.stage.convertToNodeSpace(pt).x - this._press);
        if (!this._inProg && Math.abs(md) > 2) this._inProg = true;
        if (!this._inProg) return;
        if (this._pct < 0 || this._pct > 1) md *= 0.5;
        var d = this._cStart + md, R = this.RANGE;
        if (this._down) {
            if (d < 0) { d += d / this.VIS * -0.5; if (d > 0) d = 0; }
            else if (d > R) { d += (d - R) / this.VIS * -0.5; if (d < R) d = R; }
        }
        this._dest = d;
        var p = d / R;
        if (p !== this._pct) {
            this._pct = p;
            this.container.setPositionX(-d);
        }
    },
    /**
     * GetTheClosestElementToAnchor 0x287970 (favorableX): điểm mốc = tâm màn lệch -favorableX x 0,2 x GameTools.screenWidth
     * (khung 16:9, không phải bề ngang mở rộng); bình phương khoảng cách tới từng tab (vị trí hiện tại), tab khác
     * lastFocusedAnchorIndex nhân 0,22; nhỏ nhất thắng (bằng nhau giữ chỉ số nhỏ) và thành lastFocusedAnchorIndex.
     */
    _closest: function (fav) {
        var ref = -fav * 0.2 * this.SW, cx = this.container.getPositionX(), best = 0, bestV = 0;
        for (var i = 0; i < this.N; i++) {
            var dx = ref - (cx + this.W * i), v = dx * dx;
            if (i !== this._lastAnchor) v *= 0.22;
            if (i === 0 || v < bestV) { bestV = v; best = i; }
        }
        this._lastAnchor = best;
        return best;
    },
    _buildNear: function () {
        if (this.cur > 0 && BMLobby.BAR_TABS.indexOf(this.cur - 1) >= 0) this._buildTab(this.cur - 1);
        if (this.cur < this.N - 1 && BMLobby.BAR_TABS.indexOf(this.cur + 1) >= 0) this._buildTab(this.cur + 1);
    },
    /** Dựng tab kế chưa dựng (màn chờ gọi mỗi khung: kề BATTLE trước); trả true khi vẫn còn tab chưa dựng. */
    buildStep: function () {
        var order = [3, 1, 0].filter(function (k) { return BMLobby.BAR_TABS.indexOf(k) >= 0; }), i;
        for (i = 0; i < order.length; i++) if (!this.tabs[order[i]]) { this._buildTab(order[i]); break; }
        for (i = 0; i < order.length; i++) if (!this.tabs[order[i]]) return true;
        return false;
    },
    update: function (dt) {
        this._swFrame();
        this._tweens(dt);
        // còn tab chưa dựng (sảnh không qua màn chờ) thì dựng dần, mỗi khung một tab (sau khung đầu)
        if (this._warm === undefined) this._warm = 0;
        else if (this._warm < this.N) {
            this.buildStep();
            this._warm++;
        }
        for (var k = 0; k < this.N; k++) { var t = this.tabs[k]; if (t && t.update) t.update(dt); }
        this.gem.update(dt);
        this.heart.update(dt);
        this._cloudTick(dt);
    },

    // ------------------------------------------------------------------ gem bay về thanh gem
    /**
     * GemBarIncrementEffect.AddGemIncrement (gem hồ sơ ĐÃ cộng `added` thì o.applied = added): gem bay về thanh gem.
     * from = node gốc toả (null = giữa màn) hoặc điểm trên stage; n = số viên (kẹp 12 chỉ khi bằng số gem); range = bán kính
     * toả (m, mặc định 1). o: xem BMLobby.GemFly.add.
     */
    gemFly: function (from, added, n, range, o) {
        if (!(added > 0)) { this.refreshTop(); return; }
        o = o || {};
        if (o.applied === undefined) o.applied = added;
        this.gem.add(from, added, n || added, range || 1, o);
    },

    // ------------------------------------------------------------------ host popup
    /** popupCount của SceneTabScrollWrapper / StartSceneManager: popup PopupBase đang mở (BlackCover không tính). */
    popupCount: function () {
        var n = 0;
        for (var i = 0; i < this.popups.length; i++) if (!this.popups[i]._cover) n++;
        return n;
    },
    /**
     * Popup sảnh (BMLayout.Popup / BMPopups.open): đếm vào popups; PopupBase.EssentialInit 0x2DD7A0 bắn sự kiện 2 và nghe
     * ChangeTabView 1001 (onTabChange(data) nếu có, không thì ClosePopup); ClosePopup 0x305E88 bắn 3 và thôi nghe.
     * o.cover = lớp phủ (BlackCover): không phải PopupBase, không sự kiện, không nghe 1001.
     * Nối thêm việc lúc đóng SAU khi push: bọc p.onClose (giữ hàm cũ), như BMPopups.whenClosed.
     */
    pushPopup: function (p, o) {
        var self = this, prev = p.onClose, cover = !!(o && o.cover), EV = BMPopups.EV;
        p._cover = cover;
        this.popups.push(p);
        // thanh trên nằm TRƯỚC popup tầng 0-1 nên vẫn bấm được, đè lên mọi nút của popup; popup tầng 2 trở lên che mất
        if (p.z < this.topZ) this._barsOn(p.scope, { top: true });
        if (!cover) {
            BMPopups.on(EV.CHANGE_TAB, function (data) {
                if (p.closed) return;
                if (p.onTabChange) p.onTabChange(data);
                else p.close();
            }, p);
            BMPopups.trigger(EV.OPEN_POPUP);
        }
        p.onClose = function () {
            var k = self.popups.indexOf(p);
            if (k >= 0) self.popups.splice(k, 1);
            if (!cover) {
                BMPopups.trigger(EV.CLOSE_POPUP);
                BMPopups.offOwner(p);
            }
            if (prev) prev();
        };
        return p;
    },
    /** Bốn thanh trên + mọi tab cập nhật số liệu (sau mua / lên cấp / mở khu). Tim: BMPopups.trigger(EV.HEART). */
    refreshTop: function () {
        // gem còn đang bay thì bộ đếm của GemBarIncrementEffect giữ số (hết gói mới về số hồ sơ, như event 6 gốc)
        if (!this.gem.busy()) this._gemText();
        this._goldText();
        this._expText();
        for (var k = 0; k < this.N; k++) { var t = this.tabs[k]; if (t && t.refresh) t.refresh(); }
    },
    onBack: function () {
        // popup nằm trên cùng (z lớn nhất), không phải popup mở sau cùng
        var top = null;
        for (var i = 0; i < this.popups.length; i++) if (!top || this.popups[i].z >= top.z) top = this.popups[i];
        if (top) { if (top.onBack) top.onBack(); else top.close(); return; }
        // fb0911: tab Team đang chọn quái / ô (BMTeamTab.pickFor / pickSlotFor) -> back = thôi chọn
        var tt = this.tabs[1];
        if (this.cur === 1 && tt && tt.picking && tt.picking()) { tt.pickEnd(); return; }
        if (this.cur !== this.HOME) { this.go(this.HOME); return; }
        this.askQuit();
    },
    /**
     * StartSceneManager.OnBackAndroidbtnClicked 0x41FFDC: DialogFragmentPopupData(2, "Exit", ..., "Yes", Quit, null, "No",
     * mood 1) — Yes (xanh lá, phải) thoát, No / chạm nền chỉ đóng. Application.Quit -> về danh sách game của app. Nút BACK
     * tab Journey (BMSettingTab.journey, đợt 2 thay ngôi nhà) gọi chung.
     */
    askQuit: function () {
        var self = this;
        // wow 05/11: "No" (ở lại) là nút chính thở, sao lấp lánh quanh hộp thoại
        BMPopups.dialog(this, {
            text: 'Are you sure you want to quit?', ok: 'Yes', cancel: 'No', layer: 2, mood: 1, main: 'cancel', wow: 'leave',
            onOk: function () { self.scene.exitGame(); }
        });
    }
});
// reskin (mockup bm_m_lobby): ô tab đang chọn NHÔ lên 20 (gốc tụt 0,2 m) và rộng x1,07, icon theo nền (không nhô thêm)
BMLobby.TAB_SEL_UP = 20;
BMLobby.TAB_ICON_UP = 0;
BMLobby.TAB_SEL_W = 1.07;
// anh 03/11: bỏ tab Settings khỏi thanh tab (thành nút trên tab Journey, BMSettingTab.journey) + tắt vuốt đổi tab
BMLobby.BAR_TABS = [1, 2, 3];
BMLobby.SWIPE_TABS = false;


/**
 * DatabaseCenter.InitScreenSize 0x31B89C: khung màn ScreenExtents (W = 2 hx, H = 2 hy px); lệch tỉ lệ cao / rộng so với 16:9
 * quá 0,1 mà thấp hơn (máy rộng: tablet) thì screenWidth = H x 9 / 16 ở giữa; còn lại (điện thoại dài, gần 16:9) giữ W.
 */
BMLobby.screen = function (hx, hy) {
    var W = hx * 2, H = hy * 2, r = H / W, w = W;
    if (Math.abs(1.7777778 - r) > 0.1 && r < 1.7777778) w = H * 0.0625 * 9;
    return { w: w, minX: -w / 2 };
};

/**
 * HeartBar (heartBtn, góc trái trên): "cur/max" (String.Format "{0}/{1}"). Chưa đầy thì đếm ngược tới tim kế, mỗi 10 s đổi
 * sang đồng hồ "{0:D2}:{1:D2}" ((int)countdown / 60, % 60; giữ 8 s rồi về số tim), đồng hồ cập nhật mỗi 1 s; hết giờ thì đọc
 * lại số tim (GetHeart), đếm lại 480 s.
 *   Start 0x3D1E0C: isShowingHeart, changeDisplayCountdown 10, nghe 14, OnHeartQuantityChanged.
 *   OnHeartQuantityChanged 0x3D2034 (sự kiện 14, OnApplicationFocus): cur = GetHeart, isShowingHeart = true, UpdateData, chữ.
 *   UpdateData 0x3D2448: max = GetMaxHeart, cur = GetHeart, heartRecoInSec = 480; chưa đầy thì countdown = 480 -
 *   fmodf(giây từ HEARDLTIME, 480) + 5 (Ghidra ghi "TotalMinutes_impl" nhưng lệnh gọi 0x3D262C nhảy tới 0xCBF9C0 = chia
 *   ticks cho 1e7 = TotalSeconds, kiểm bằng capstone như GetHeart).
 * Lỗi gốc đã sửa: tim hồi đầy giữa pha đồng hồ thì Update thôi đổi pha (chỉ chạy khi cur < max) nên chữ kẹt "08:00" tới sự
 * kiện 14 kế; clone về pha số tim.
 */
BMLobby.HeartBar = function (lobby, node) {
    this.lobby = lobby;
    this.node = node;
    this.text = BMLayout.find(node, 'heartQuantityText');
    this.icon = BMLayout.find(node, 'heart');
    this.max = 0; this.cur = 0; this.reco = 480; this.cd = 0; this.tcd = 0;
    this.show = true;
    this.cdc = 10;
    var self = this;
    BMPopups.on(BMPopups.EV.HEART, function () { self.changed(); }, lobby);
    this.changed();
};
BMLobby.HeartBar.prototype = {
    changed: function () {
        this.cur = BMProfile.heart();
        this.show = true;
        this._data();
        this._text();
    },
    _data: function () {
        this.max = BMProfile.maxHeart();
        this.cur = BMProfile.heart();
        this.reco = 480;
        if (this.cur < this.max) this.cd = this.reco - BMProfile.heartSecs() % this.reco + 5;
    },
    _text: function () { BMLayout.setText(this.text, this.cur + '/' + this.max); },
    update: function (dt) {
        if (this.cur >= this.max && !this.show) { this.show = true; this.cdc = 10; this._text(); }
        if (this.cur < this.max) {
            this.cd -= dt;
            if (this.cd <= 0) {
                this.cur = BMProfile.heart();
                this._text();
                this.cd = this.reco;
            }
            this.cdc -= dt;
            if (this.cdc <= 0) {
                var was = this.show;
                this.show = !was;
                if (!was) { this._text(); this.cdc = 10; } else this.cdc = 8;
            }
        }
        if (this.show) return;
        this.tcd -= dt;
        if (this.tcd > 0) return;
        var c = Math.floor(Math.max(0, this.cd)), m = Math.floor(c / 60), s = c % 60;
        BMLayout.setText(this.text, (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s);
        this.tcd = 1;
    }
};

/**
 * GemBarIncrementEffect (cùng node GemBar, số prefab: createGemDur 0,5, flyingDur 0,9, minDelayBetweenFlying 0,1,
 * jumpPower 2-3,5 m). Một gói = AddGemIncrement 0x352B94 (vị trí, số gem, số viên, bán kính): số viên kẹp 12 chỉ khi số gem
 * == số viên; GemIncrementalPacketData.ctor 0x35729C: các viên flyingGemSample (con của GemBar: icon_gem 0,6 x GemBar 1,3)
 * toả xoắn ốc DOMove 0,4 s (viên i: hướng lên xoay Lerp(5, 720, i/n) độ, xa Lerp(0,1, bán kính, i/n) m) + DORotate z
 * Random.Range(-30, 30) trong 0,35 s; Update 0x3577C8: chờ 0,5 s rồi cứ 0,1 s bay một viên (CreateFlySequence 0x357F78:
 * DOJump tới GemIcon cao Random.Range(2, 3,5) m, 0,9 s); hết (n - 1) x 0,1 + 0,9 s thì bay nốt và xoá gói. Số trên thanh:
 * gói đầu lấy gem hồ sơ lúc gọi làm gốc (gốc gọi TRƯỚC khi cộng), gói sau chạy tiếp từ số đang hiện, đích cộng dồn, thời gian
 * lấy phần dài hơn; Lerp chỉ chạy ở khung có gói đã qua 0,5 s chờ; hết gói thì sự kiện 6 (thanh gem = hồ sơ).
 * FinishQuickly 0x358140: mọi viên đang chờ bay luôn, xoá gói, sự kiện 6.
 */
BMLobby.GemFly = function (host) {
    this.h = host;
    this.list = [];
    this.jumps = [];
    this.base = this.cur = this.target = 0;
    this.dur = this.cd = 0;
};
BMLobby.GemFly.PACK_FLY = [9, 11, 13, 15, 18, 20];   // packToNumOfFlying (gói gem 0..5)
BMLobby.GemFly.SCALE = 0.6 * 1.3;                     // flyingGemSample ss 0,6, sinh làm con GemBar (scale 1,3)
BMLobby.GemFly.prototype = {
    busy: function () { return this.list.length > 0; },
    /**
     * from = node (toả từ tâm node) hoặc điểm trên stage, null = giữa màn. o = {applied: số gem hồ sơ ĐÃ cộng trước khi gọi,
     * z: z vẽ gem (mặc định host.topZ + 1)}.
     */
    add: function (from, added, flying, range, o) {
        o = o || {};
        var total = flying > 12 && added === flying ? 12 : flying, d = (total - 1) * 0.1 + 0.9;
        if (!this.list.length) {
            this.base = this.cur = BMProfile.gem() - (o.applied || 0);
            this.target = this.base + added;
            this.dur = this.cd = d;
        } else {
            this.base = this.cur;
            this.target += added;
            this.dur = this.cd = Math.max(this.cd, d);
        }
        var ns = this.burst(from, total, range === undefined ? 1 : range, o);
        this.list.push({ delay: 0.5, total: total, flown: 0, dur: d, timer: 0, gems: ns });
    },
    /** AddPackIncrement 0x357138: số viên theo gói k (gốc chạy số theo gem của gói shop k). */
    pack: function (from, k, gems, range, o) { this.add(from, gems, BMLobby.GemFly.PACK_FLY[k], range, o); },
    finish: function () {
        if (!this.list.length) return;
        for (var i = this.list.length - 1; i >= 0; i--) {
            var g = this.list[i].gems;
            while (g.length) this.fly(g.shift());
        }
        this.list.length = 0;
        this.done();
    },
    /** Hết gói: sự kiện 6 (GemBarManager.OnGemQuantityChanged và ai nghe gem). */
    done: function () { BMPopups.trigger(BMPopups.EV.GEM); },
    update: function (dt) {
        var i, j;
        // DOJump (sequence ease OutQuad): e = OutQuad(t / 0,9); x, y = Lerp(đầu, icon, e) + nhảy h x 4e(1 - e)
        for (j = this.jumps.length - 1; j >= 0; j--) {
            var g = this.jumps[j];
            g.t += dt;
            var u = Math.min(1, g.t / 0.9), e = 1 - (1 - u) * (1 - u);
            g.n.setPosition(g.sx + (g.ex - g.sx) * e, g.sy + (g.ey - g.sy) * e + g.h * 4 * e * (1 - e));
            if (u >= 1) { g.n.removeFromParent(true); this.jumps.splice(j, 1); }
        }
        if (!this.list.length) return;
        var active = false;
        for (i = this.list.length - 1; i >= 0; i--) {
            var pk = this.list[i];
            if (pk.delay > 0) { pk.delay -= dt; continue; }
            pk.timer += dt;
            if (pk.timer < pk.dur) {
                if (pk.flown < pk.total && 0.1 * pk.flown < pk.timer) { this.fly(pk.gems.shift()); pk.flown++; }
            } else {
                while (pk.gems.length) this.fly(pk.gems.shift());
                this.list.splice(i, 1);
            }
            active = true;
        }
        if (active && this.cd >= 0) {
            this.cd -= dt;
            var f = Math.max(0, Math.min(1, 1 - this.cd / this.dur));
            this.cur = Math.floor(this.base + (this.target - this.base) * f);
            this.h._setGems(this.cur);
        }
        if (!this.list.length) this.done();
    },
    /** Viên gem bắt đầu nhảy từ chỗ đang đứng tới GemIcon (landingPos). */
    fly: function (n) {
        if (!n) return;
        var t = this.h.barPos('gem');
        n.stopAllActions();
        this.jumps.push({ n: n, sx: n.getPositionX(), sy: n.getPositionY(), ex: t.x, ey: t.y,
                          h: 200 + Math.random() * 150, t: 0 });
    },
    /** n viên toả xoắn ốc từ from (trả node các viên, nằm trên stage). */
    burst: function (from, total, range, o) {
        var h = this.h, st = h.stage, out = [], i;
        var p0 = !from ? cc.p(0, 0) : from.convertToWorldSpace ? st.convertToNodeSpace(from.convertToWorldSpace(cc.p(0, 0))) : from;
        var z = o.z !== undefined ? o.z : h.topZ + 1, sc = BMLobby.GemFly.SCALE;
        for (i = 0; i < total; i++) {
            var f = i / total, ang = (5 + 715 * f) * Math.PI / 180, r = (0.1 + (range - 0.1) * f) * 100;
            var g = BMArt.sprite('OfficialSpriteCollection/icon_gem', [sc, sc]);
            g.setPosition(p0.x, p0.y);
            st.addChild(g, z);
            g.runAction(cc.moveTo(0.4, p0.x - Math.sin(ang) * r, p0.y + Math.cos(ang) * r).easing(cc.easeQuadraticActionOut()));
            g.runAction(cc.rotateTo(0.35, 30 - Math.floor(Math.random() * 60)).easing(cc.easeQuadraticActionOut()));
            out.push(g);
        }
        return out;
    }
};
