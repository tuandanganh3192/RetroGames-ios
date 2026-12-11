// FILE: src/jsGames/MonsterHunter/MHLobby.js
/**
 * MHLobby — sảnh Monster Catch (StartScene gốc): 5 tab nằm ngang SETTING / TEAM / BATTLE (đảo) / SHOP / BREED,
 * vuốt ngang hoặc bấm thanh tab dưới để đổi; thanh gem góc phải trên (+ = sang Shop, mục gem). Góc trái trên: nút
 * mũi tên về menu game của app (thêm 12/10, gốc không có): hỏi "Are you sure you want to quit?" như phím back ở HOME.
 *
 * Tab dựng từ chính bố cục gốc (HorizontalScrollableArea/Container/<Tab>Layout) — dựng tab BATTLE ngay, các tab
 * khác dựng dần mỗi khung một tab cho khỏi giật. Mỗi tab là một đối tượng {node, onFocus(), refresh(), drag?}
 * (MHHomeTab, MHTeamTab, MHShopTab, MHSettingTab, BREED = MHBreed.Tab).
 * StartSceneManager.PlacingTabs: tab i ở x = i x W (W = extendedScreenWidth: 1080 px, rộng hơn khi camera FitHeight),
 * nền hai đầu ở -W và 5W.
 * Đổi tab = UIScrollableAreaWrapper.SetFocus: event 3001 ngay (thanh tab, Breed), container DOLocalMoveX 0,5 s OutQuad
 * KHÔNG dừng tween cũ (nhiều tween chạy song song, tween tạo sau thắng mỗi khung, tween nào xong cũng bắn 3002), xong
 * mới event 3002 (gem bay về hết, chấm đỏ Shop, tutorial lên cấp tab Team, trứng nở khi vào Breed).
 * Vuốt = SceneTabScrollWrapper + tk2dUIScrollableArea (đọc thẳng chạm mỗi khung, xem _sw*).
 * Thanh tab = LowerBarButtonInfos gốc: rộng màn/5; ô chọn: nền tụt 0,2 m, icon (con của nền) nhô 0,2 m trong 0,2 s
 * (OutQuad), nền btn_selectdock, hiện chữ.
 * Lớp này cũng là "host" của popup sảnh (stage, input, hy, pushPopup, refreshTop, startBattle, startSurvival) và giữ bộ
 * gem bay về thanh gem (gem = MHRewardBall.GemBar) + thanh tim (MHChallenge.HeartBar). Dựng xong thì xét quà ngày
 * (MHRewardBall.daily).
 * Hoạt cảnh vào sảnh (anh 05/11 "vào sảnh chưa có hiệu ứng, action khiến user wow"; số liệu MH_FX trong MHLayout.js):
 * mỗi lần sảnh hiện (onEnter) nút về menu bung, thanh gem / tim trượt từ phải + gem đếm từ 0, thanh tab trồi lên + nút tab
 * bung so le, nội dung tab đang xem hiện lần lượt (tab.wow). Popup đang che lúc vào (quà ngày, Rate...) thì đợi popup cuối
 * đóng mới chạy (popup mở cùng khung đầu che mất hoạt cảnh). Đổi tab: nội dung tab mới hiện lần lượt trong lúc trượt tới.
 */
var MHLobby = cc.Layer.extend({
    TAB_NAMES: ['SettingLayout', 'TeamLayout', 'HomeLayout', 'ShopLayout', 'BreedLayout'],
    BTN_NAMES: ['SettingBtn', 'TeamBtn', 'HomeBtn', 'ShopBtn', 'BreedBtn'],
    HOME: 2,
    W: 1080,            // GameTools.extendedScreenWidth (px) — ctor đặt lại theo bề ngang stage
    BOUND: 0.5,         // UIScrollableAreaWrapper.boundDuration
    VIS: 10.8,          // visibleAreaLength = W (m) — số chia trong lực kéo quá đầu của tk2dUIScrollableArea
    RANGE: 4320,        // contentLength 5 x W - visibleAreaLength W (px)
    MIN_SWIPE: 50,      // SceneTabScrollWrapper.minSwipeDis (pixel màn thật)
    MAX_ANGLE: 30,      // maxSwipeDirAngle (độ quanh trục ngang)
    // nút mũi tên về menu game (thêm 12/10): hình, tâm trong Anchor (UpperLeft) (px), tỉ lệ, vùng chạm [cx, cy, w, h]
    // reskin (mockup mc_m2_lobby): ô đá vát góc viền mảnh + mũi tên hổ phách (kit Codex gen/m3/kit_hud) 102 x 98, tâm (81, -65)
    BACK_SP: 'OfficialSpriteCollection2/mc_back', BACK_POS: [81, -65], BACK_K: 1, BACK_RECT: [0, 0, 130, 130],
    // nút CHEAT (gói test, góp ý anh 06/11): tấm đá cờ lê + tua vít (kit Codex gen/fb0611/kit_fb) cỡ nút BACK, ngay bên phải
    CHEAT_SP: 'OfficialSpriteCollection2/mc_cheat', CHEAT_POS: [195, -65], CHEAT_RECT: [0, 0, 118, 124],
    // thanh tab: bề ngang mỗi ô (gốc 216 = 1080 / 5); icon ô chọn nhô lên (gốc 0,2 m = 20)
    TAB_W: 216, ICON_UP: 20, SEL_K: 1,
    /*
     * Thanh đá liền mcTabBar (reskin, x0,737): tâm 5 ô và bề ngang LÒNG từng ô đo trên ảnh (rs/mc_tabbar 1444 x 261: lòng
     * x 34-307 / 325-574 / 599-844 / 869-1110 / 1135-1402, y 40-214), đơn vị thiết kế quanh tâm thanh; hai ô đầu / cuối
     * rộng hơn (đầu thanh vát). Góp ý anh 06/11 "nút vàng đè lên nút đen": tấm hổ phách ô chọn = lòng ô + SEL_PAD mỗi bên
     * (chỉ lấn viền của chính ô, không sang ô bên), cao SEL_H, tâm đúng tâm lòng ô; icon ô chọn thu SEL_ICON ở nửa trên
     * tấm, chữ hiện sau khi icon dời xong (SEL_TXT_T) — hết cảnh chữ đè icon lúc đổi tab.
     * Góp ý anh 09/11 "miếng vàng ở tab ko khớp với ô tab": khung btn_selectdock trong atlas là ảnh 533 x 384 co 'contain'
     * vào 210 x 225 (thừa 74 điểm ảnh trong suốt trên / dưới) nên tấm chỉ cao ~2/3 lòng ô, lại vát góc to + kim cương khác
     * dáng lòng ô. Nay tấm MỚI mc_tabsel (Codex gen/fb0911/tabsel, vẽ chung tờ với thanh: vát góc nhỏ đúng dáng lòng ô) dựng
     * 9-slice ĐÚNG cỡ lòng ô đo lại theo mép đá (độ sáng > 58 trên hàng / cột giữa ô): x 34-307 / 333-574 / 599-843 / 869-1109
     * / 1135-1402, y 40-214 (tâm cao hơn tâm ảnh 3,5 điểm ảnh) -> SLOT_X / SLOT_W / SEL_H / SLOT_DY; vát 24 px x 0,554 = 13 đơn
     * vị = vát lòng ô (18 px x 0,737).
     */
    /*
     * ĐỢT 3 (anh 09/11 "Bo và phải khớp với khung, nhờ codex vẽ nếu cần"): thanh + tấm vẽ lại BO TRÒN chung một tờ Codex
     * (mc-reskin-art/gen/fb0911b/kit_tab2, cắt tools/fb0911b_art.py tab): lòng 5 ô (vùng tối liền, rs 1444 x 261) x 43-362 /
     * 382-594 / 615-827 / 847-1057 / 1078-1401, y 50-204, góc bo ~42 px x 0,737 = 31 đơn vị; tấm mc_tabsel 239 x 193 góc
     * ~36 px, px/điểm ảnh 0,8774 -> góc tấm = góc lòng ô. Số cũ (vát góc): SLOT_X [-406.5, -197.9, -0.7, 196.8, 404.3],
     * SLOT_W [201.9, 178.4, 180.6, 177.6, 200.5], SEL_H 129.
     */
    SLOT_X: [-382.9, -172.5, -0.7, 169.5, 381.4], SLOT_W: [235.1, 156.2, 156.2, 154.8, 238.1], SLOT_DY: 0.1,
    SEL_H: 113.5, SEL_ICON: 0.82, SEL_TXT_T: 0.14,
    // gộp nhánh 09/11 (phiên chính: "tấm vàng KHÍT 100% lòng ô ... ±2 px cả 4 phía"): đo render cỡ 1 (harness_b/fb0911/
    // measure_tab.py, lòng ô = vùng đá tối của chính ô lúc không chọn) tấm hụt phải 3 px / dưới 2 px do mép khử răng -> nới
    // SEL_GROW (rộng, cao) điểm thiết kế, tâm giữ nguyên; ô HATCH đo lòng 844-1044 -> SLOT_X / SLOT_W ô 5 +1,5 / +3
    // đợt 3: đo render cỡ 1 (harness_b/bo_tron/measure_tab.py) tấm hụt phải 2 / dưới 4 px, tâm cao hơn lòng 2,5 px (mép khử
    // răng + bóng đáy lòng ô) -> SLOT_DY 0,1 (từ 2,6) và nới SEL_GROW (rộng, cao) 3 / 3
    SEL_GROW: [3, 3],
    SEL_SP: 'OfficialSpriteCollection2/mc_tabsel', SEL_BD: [44 / 239, 44 / 239, 44 / 193, 44 / 193],

    ctor: function (scene, tab) {
        this._super();
        this.scene = scene;
        this.popups = [];
        this.stage = MHLayout.stage(this, 0, 'StartScene');
        this.hy = this.stage.hy;
        this.hx = this.stage.hx;
        // SceneTabScrollWrapper.Init: VisibleAreaLength = extendedScreenWidth, ContentLength = 5 x extendedScreenWidth
        this.W = this.hx * 2; this.VIS = this.W / 100; this.RANGE = this.W * 4;
        // điểm cocos -> pixel màn thật (minSwipeDis gốc đo bằng pixel Input.touch)
        var fs = cc.view.getFrameSize();
        this._pxK = fs && fs.width > 0 ? fs.width / cc.winSize.width : 1;
        this.input = new MHLayout.Input(this);
        this.scope = this.input.push(new MHLayout.Scope('lobby'));
        this.scope.modal = true;
        this.cur = this.HOME;
        this.tabs = [null, null, null, null, null];
        this._tw = [];              // tween DOLocalMoveX của container đang chạy (SetFocus)
        this._sw = null;            // chạm đang theo dõi (DetermineSwipeDirection)
        this._lastAnchor = 0;       // lastFocusedAnchorIndex: Init = 0, chỉ GetTheClosestElementToAnchor đổi
        this._inProg = false;       // isSwipeScrollingInProgress: bật lần vuốt đầu, đường của wrapper không tắt lại
        this._down = false;         // isBackgroundButtonDown
        this._pct = 0;              // percent của vùng cuộn: chỉ cập nhật lúc kéo (tween SetFocus không đụng)
        this._press = 0; this._cStart = 0; this._dest = 0;
        // curFocusedSceneTab riêng của từng bên nghe 3002 (mặc định 0 như field C#)
        this._gemTab = 0; this._shopTab = 0; this._teamTab = 0;
        this._buildContainer();
        this._buildCamera();
        // BreedTabManager.Init (InitTabs): giữ đồng hồ + "!?" trên nút tab dù tab chưa dựng
        this.breed = new MHBreed.Tab(this);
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
        this._keys = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                self.onBack();
            }
        });
        cc.eventManager.addListener(this._keys, this);
        this.scheduleUpdate();
        // StartSceneManager.Start -> CheckDailyReward: mỗi lần dựng sảnh (cả lúc về từ trận), sang ngày mới thì quà ngày kế
        MHRewardBall.daily(this);
        // ...rồi: vừa về từ trận Mining (lastScene 2) mà không có cờ voteGamePopupFlag thì mở bản đồ Mining; không thì cờ
        // (trận vừa phá kỷ lục trên 79 điểm): qua ngày đầu thì mở thoại Rate như bấm đảo Rate, xong tắt cờ dù có mở hay không
        if (!MHProfile.voteFlag() && MHTour.lastScene === 2) MHTourMap.open(this);
        else {
            if (MHProfile.voteFlag() && MHProfile.daysSinceStart() > 0) MHHomeTab.rateUs(this);
            MHProfile.voteFlag(false);
        }
    },

    onEnter: function () {
        this._super();
        MHSound.musicVolume(0.5);      // StartSceneManager.Start: SetVolumeMusic(0.5), trận dùng tiếp mức này
        MHSound.music('lobby');
        try { if (typeof MyGameAds !== 'undefined') MyGameAds.getInstance().hideBanner(); } catch (e) {}
        this.refreshTop();
        var t = this.tabs[this.cur];
        if (t && t.onFocus) t.onFocus();
        this._wowStart();
    },
    onExit: function () {
        if (this.input) this.input.release();
        this._super();
    },

    // ------------------------------------------------------------------ dựng
    _buildContainer: function () {
        this.container = new cc.Node();
        this.stage.addChild(this.container, 0);
        this.tabDefs = [];
        var kids = MHLayout.def('StartScene', 'HorizontalScrollableArea/Container').c || [];
        for (var i = 0; i < 5; i++) this.tabDefs.push(MHLayout.def('StartScene', 'HorizontalScrollableArea/Container/' + this.TAB_NAMES[i]));
        // nền hai đầu (kéo quá tab đầu/cuối) + mây (mây giữ chỗ trong scene, không theo PlacingTabs)
        for (var k = 0; k < kids.length; k++) {
            var n = kids[k].n;
            if (n !== 'LeftOuter' && n !== 'RightOuter' && n !== 'clouds') continue;
            var node = MHLayout.build(kids[k], { hy: this.hy, hx: this.hx });
            this._coverBg(node);
            this.container.addChild(node, MHLayout.zOrder(kids[k]));
            if (n === 'LeftOuter') node.setPositionX(-this.W);
            else if (n === 'RightOuter') node.setPositionX(5 * this.W);
            else this._clouds(node);
        }
    },
    /** FullLayoutScaler: nền BG_home đúng cỡ khung tab (rộng W, phủ kín chiều cao máy) — các tab nằm sát nhau. */
    _coverBg: function (root) { MHLayout.cover(root, this.hy, this.W); },
    /** CloudBehavior: mây trôi sang phải 0,5 m/s, qua điểm cuối thì về điểm đầu. */
    _clouds: function (node) {
        this._cloudNode = node;
        var st = MHLayout.find(node, 'cloudStartPoint'), en = MHLayout.find(node, 'cloudEndpoint');
        var x0 = st ? st.getPositionX() : -2500, x1 = en ? en.getPositionX() : 4500;
        var ch = node.getChildren();
        for (var i = 0; i < ch.length; i++) {
            var c = ch[i];
            if (!/^cloud\d/.test(c.getName())) continue;
            var y = c.getPositionY(), x = c.getPositionX();
            c.runAction(cc.repeatForever(cc.sequence(
                cc.moveTo((x1 - x) / 50, x1, y), cc.place(x0, y), cc.moveTo((x - x0) / 50, x, y))));
        }
    },
    _buildTab: function (i) {
        if (this.tabs[i]) return this.tabs[i];
        var node = MHLayout.build(this.tabDefs[i], { hy: this.hy, hx: this.hx });
        node.setPositionX(this.W * i);            // PlacingTabs
        this._coverBg(node);
        MHLayout.fitLayouts(node, this.hy, this.hx);
        this.container.addChild(node, MHLayout.zOrder(this.tabDefs[i]));
        var t, self = this;
        var init = function () {
            switch (i) {
            case 0: t = new MHSettingTab(self, node); break;
            case 1: t = new MHTeamTab(self, node); break;
            case 2: t = new MHHomeTab(self, node); break;
            case 3: t = new MHShopTab(self, node); break;
            default: t = self.breed.attach(node); break;
            }
        };
        // gốc: cả 5 tab là vật của StartScene, StartSceneManager.Start -> InitTabs khởi tạo lúc scene hiện (tween bị
        // Init tắt kêu lúc đó). Dựng trong màn chờ (MHController._loading) thì đếm vào cụm click lúc sảnh hiện; dựng muộn
        // lúc sảnh đang chạy thì không kêu
        if (MHLayout.collecting()) init();
        else MHLayout.quiet(init);
        t.node = node;
        this.tabs[i] = t;
        if (this.bar) this._raiseBar();
        return t;
    },
    /** Nút thanh tab + nút "+" gem đăng ký lại sau nội dung tab vừa dựng (Scope.hit ưu tiên nút đăng ký sau). */
    _raiseBar: function () {
        var self = this, sc = this.scope, add = MHLayout.find(this.gemBar, 'addIcon');
        sc.off(add);
        sc.on(add, function () { self.openGemShop(); }, { fixed: true });
        if (this.heartBar) {
            sc.off(this.heartBar.add);
            sc.on(this.heartBar.add, function () { self.heartBar.open(); }, { fixed: true });
        }
        for (var i = 0; i < 5; i++) (function (k) {
            var b = self.bar[k].b;
            sc.off(b);
            sc.on(b, function () { self._tabBtn(k); }, { fixed: true });
        })(i);
        this._regBack();
    },
    /** Nút mũi tên về menu game: đăng ký (lại) như nút thanh tab — fixed, đứng sau nội dung tab nên được xét trước. */
    _regBack: function () {
        var self = this;
        if (this.backBtn) {
            this.scope.off(this.backBtn);
            this.scope.on(this.backBtn, function () { self.tapBack(); }, { fixed: true, down: 0.9, rect: this.BACK_RECT });
        }
        if (!this.cheatBtn) return;
        this.scope.off(this.cheatBtn);
        this.scope.on(this.cheatBtn, function () { MHSound.click(); MHSettingTab.cheatPopup(self); },
                      { fixed: true, down: 0.9, rect: this.CHEAT_RECT });
    },
    /**
     * Nút CHEAT (góp ý anh 06/11 "đặt button cheat ở sảnh tab battle, cạnh btn Back về menu"): CHỈ gói test
     * (MHSettingTab.cheatOn), cùng Anchor (UpperLeft) với nút BACK, chỉ hiện ở tab BATTLE (HOME) — đổi tab thì ẩn (ẩn thì
     * chạm không trúng: Scope.hit bỏ node ẩn). Mở popup CHEAT gom mọi cheat (MHSettingTab.cheatPopup).
     */
    _buildCheat: function (anchor) {
        if (!anchor || !MHSettingTab.cheatOn()) return null;
        var n = new cc.Node();
        n.setPosition(this.CHEAT_POS[0], this.CHEAT_POS[1]);
        n.addChild(MHArt.sprite(this.CHEAT_SP, [1, 1]), 0);
        anchor.addChild(n, 5000);
        MHLayout.restamp(n);
        n.setVisible(this.cur === this.HOME);
        return n;
    },
    /**
     * Thêm 12/10 (anh: "Lobby chưa có button trở về menu game"; gốc không có — game khác của app đều có mũi tên góc
     * trái trên, vd RoyalMatchLobby, Lines7Lobby): btn_arrow gốc (mũi tên trái của trang thống kê PausePopup) x1,25 =
     * 74 x 96 px, tâm (68, -67) trong Anchor (UpperLeft) của camera = ngang tâm thanh gem / tim, chỗ nút leaderboard
     * gốc (đã ẩn). Nằm trong camera (z 20): dưới lớp tối của mọi popup, popup mở thì chạm không tới.
     */
    _buildBack: function (anchor) {
        if (!anchor) return null;
        if (!MHSettingTab.canLeave()) return null;   // app "một game" trên iOS: không dựng nút rời game (anh 11/12)
        var n = new cc.Node();
        n.setPosition(this.BACK_POS[0], this.BACK_POS[1]);
        n.addChild(MHArt.sprite(this.BACK_SP, [this.BACK_K, this.BACK_K]), 0);
        anchor.addChild(n, 5000);
        MHLayout.restamp(n);
        return n;
    },
    /** LowerBarButtonInfos.OnClicked: sfx_click rồi SceneTabIndicator.OnTabButtonClicked (cả khi đang ở tab đó). */
    _tabBtn: function (k) {
        MHSound.click();
        this.go(k);
    },
    _buildCamera: function () {
        var cam = MHLayout.build(MHLayout.def('StartScene', 'tk2dCamera'), { hy: this.hy, hx: this.hx });
        this.stage.addChild(cam, 20);
        this.cam = cam;
        // GemBar gốc ở z thế giới -12, TRƯỚC lớp tối của popup tầng 0-1 (z -7/-12) còn thanh tab (-6) thì sau:
        // dựng riêng góc phải trên ở topZ, trên popup tầng 0-1 (z từ 510) để số gem sáng như gốc; popup tầng 2
        // trở lên (LevelUp, mua item từ khu, thoát game...) đặt trên topZ nên lớp tối phủ cả thanh gem như gốc
        MHLayout.find(cam, 'Anchor (UpperRight)').setVisible(false);
        var ur = MHLayout.build(MHLayout.def('StartScene', 'tk2dCamera/Anchor (UpperRight)'), { hy: this.hy, hx: this.hx });
        this.topZ = 900;
        this.stage.addChild(ur, this.topZ);
        this.gemBar = MHLayout.find(ur, 'GemBar');
        this.gem = new MHRewardBall.GemBar(this);
        // HeartBar gốc cùng góc phải trên (cạnh thanh gem, cùng z): "+" -> AddHeartPopup
        var hb = MHLayout.find(ur, 'HeartBar'), self = this;
        this.heartNode = hb;
        this.heartBar = hb ? new MHChallenge.HeartBar(this, hb) : null;
        this.scope.on(MHLayout.find(this.gemBar, 'addIcon'), function () { self.openGemShop(); }, { fixed: true });
        if (this.heartBar) this.scope.on(this.heartBar.add, function () { self.heartBar.open(); }, { fixed: true });
        // thanh tab (nút nằm dưới camera, không phải con vùng cuộn: vuốt tab không bỏ nhấn)
        var tic = MHLayout.find(cam, 'Anchor (LowerCenter)/LowerScrollTab/TabIconContainer');
        this.bar = [];
        // reskin: thanh đá liền mcTabBar (mockup mc_m2_lobby): nút đặt ĐÚNG tâm lòng từng ô của ảnh thanh (SLOT_X)
        var bar = MHLayout.find(tic, 'mcTabBar');
        this._slots = !!bar;
        if (bar) { this.TAB_W = 197; this.ICON_UP = 23; this._barY = bar.getPositionY() + this.SLOT_DY; }
        var W = this.TAB_W;
        for (var i = 0; i < 5; i++) {
            var b = MHLayout.find(tic, this.BTN_NAMES[i]);
            var bg = MHLayout.find(b, 'bg'), ic = MHLayout.find(bg, 'TeamIcon');
            b.setPositionX(this._slots ? this.SLOT_X[i] : W * (i - 2));
            if (bg._vis && !this._slots) bg._vis.setScaleX(bg._vis.getScaleX() * W / 210);
            var rec = { b: b, bg: bg, icon: ic, text: MHLayout.find(bg, 'buttonText'),
                        bgY: bg.getPositionY(), iconY: ic ? ic.getPositionY() : 0, on: false,
                        iconS: ic ? [ic.getScaleX(), ic.getScaleY()] : [1, 1] };
            if (this._slots) this._slotHome(rec, i);
            this.bar.push(rec);
            (function (k) { self.scope.on(b, function () { self._tabBtn(k); }, { fixed: true }); })(i);
        }
        // chấm đỏ Shop (ShopTabManager.SetupShopData): khung shop quái mới (cờ 1) hoặc gói ưu đãi ngày mới (cờ 4)
        this.shopDot = MHLayout.find(this.bar[3].icon, 'RedDotWrapper (1)');
        if (this.shopDot) this.shopDot.setVisible(MHProfile.shopDotOn());
        this.teamDot = MHLayout.find(this.bar[1].icon, 'RedDotWrapper');
        // nút mũi tên về menu game (góc trái trên, xem _buildBack)
        this.backBtn = this._buildBack(MHLayout.find(cam, 'Anchor (UpperLeft)'));
        this.cheatBtn = this._buildCheat(MHLayout.find(cam, 'Anchor (UpperLeft)'));
        this._regBack();
    },
    /**
     * SceneTabIndicator.OnSceneTabIsFocused -> LowerBarButtonInfos.SetFocus (đã đúng trạng thái thì thôi): ô chọn nền tụt
     * 0,2 m (bgFocusLocalPos), icon nhô 0,2 m trong nền (focusLocalPos), DOLocalMoveY tới đích tuyệt đối 0,2 s OutQuad;
     * chữ hiện, nền btn_selectdock. Bỏ chọn ngược lại.
     */
    _focusBar: function (k) {
        if (this._slots) { this._focusSlots(k); return; }
        for (var i = 0; i < 5; i++) {
            var r = this.bar[i], on = i === k;
            if (r.on === on) continue;
            r.on = on;
            r.bg.stopAllActions();
            r.bg.runAction(cc.moveTo(0.2, r.bg.getPositionX(), r.bgY - (on ? 20 : 0)).easing(cc.easeQuadraticActionOut()));
            if (r.icon) {
                r.icon.stopAllActions();
                r.icon.runAction(cc.moveTo(0.2, r.icon.getPositionX(), r.iconY + (on ? this.ICON_UP : 0)).easing(cc.easeQuadraticActionOut()));
            }
            if (r.text) r.text.setVisible(on);
            var sx = r.bg._vis ? r.bg._vis.getScaleX() : 1;
            MHBattlePopups.setSprite(r.bg, on ? 'btn_selectdock' : 'btn_Unselectdock');
            if (r.bg._vis) {
                r.bg._vis.setScaleX(sx * (on ? this.SEL_K : 1));
                r.bg._vis.setScaleY(r.bg._vis.getScaleY() * (on ? this.SEL_K : 1));
                r.bg._vis.setLocalZOrder(-1);
            }
        }
    },

    /**
     * Thanh đá liền: nền ô (bg) dời hẳn về tâm lòng ô (không tụt / nhô như gốc nữa); icon, chữ, đồng hồ, "!?" (con của bg)
     * dời ngược lại để giữ chỗ cũ trên màn.
     */
    _slotHome: function (r, i) {
        var y = this._barY - r.b.getPositionY(), d = y - r.bgY, ch = r.bg.getChildren();
        r.bg.setPositionY(y);
        for (var c = 0; c < ch.length; c++) if (ch[c] !== r.bg._vis && ch[c]._def) ch[c].setPositionY(ch[c].getPositionY() - d);
        r.bgY = y;
        if (r.icon) r.iconY = r.icon.getPositionY();
        // nền ô luôn là btn_Unselectdock (trong suốt); ô chọn hiện tấm mc_tabsel 9-slice đúng lòng ô, dưới icon / chữ
        MHBattlePopups.setSprite(r.bg, 'btn_Unselectdock');
        if (MHArt.has && MHArt.has(this.SEL_SP)) {
            var sel = MHArt.sliced(this.SEL_SP, [this.SLOT_W[i] + this.SEL_GROW[0], this.SEL_H + this.SEL_GROW[1]], this.SEL_BD, 4);
            r.bg.addChild(sel, -2);
            MHLayout.restamp(sel, 0.05);
            sel.setVisible(false);
            r.sel = sel;
            r.selS = [sel.getScaleX(), sel.getScaleY()];
        }
    },
    /**
     * Thanh đá liền (góp ý anh 06/11 "nút vàng đè lên nút đen ... chỉnh lại và test kĩ"): tấm hổ phách co đúng lòng ô +
     * SEL_PAD (thân tấm; kim cương phía trên ngồi lên viền trên của thanh), tâm thân = tâm lòng ô; icon ô chọn nhô ICON_UP + thu
     * SEL_ICON (0,2 s OutQuad như gốc), chữ hiện sau SEL_TXT_T khi icon đã lên. Bỏ chọn: icon về chỗ / cỡ gốc, chữ tắt ngay.
     */
    _focusSlots: function (k) {
        for (var i = 0; i < 5; i++) {
            var r = this.bar[i], on = i === k;
            if (r.on === on) continue;
            r.on = on;
            if (r.icon) {
                r.icon.stopAllActions();
                r.icon.runAction(cc.spawn(
                    cc.moveTo(0.2, r.icon.getPositionX(), r.iconY + (on ? this.ICON_UP : 0)).easing(cc.easeQuadraticActionOut()),
                    cc.scaleTo(0.2, r.iconS[0] * (on ? this.SEL_ICON : 1), r.iconS[1] * (on ? this.SEL_ICON : 1)).easing(cc.easeQuadraticActionOut())));
            }
            if (r.text) {
                r.text.stopAllActions();
                r.text.setVisible(false);
                if (on) r.text.runAction(cc.sequence(cc.delayTime(this.SEL_TXT_T), cc.show()));
            }
            var sel = r.sel;
            if (!sel) continue;
            sel.stopAllActions();
            sel.setVisible(on);
            if (!on) continue;
            // tấm bật nhẹ khi chọn (wow), cỡ cuối đúng lòng ô
            sel.setScale(r.selS[0] * 0.9, r.selS[1] * 0.9);
            sel.runAction(cc.scaleTo(0.16, r.selS[0], r.selS[1]).easing(cc.easeBackOut()));
        }
    },

    // ------------------------------------------------------------------ chuyển tab
    /**
     * UIScrollableAreaWrapper.SetFocus(k, instant): event 3001 ngay; instant = đặt container + 3002 luôn, không thì thêm một
     * tween 0,5 s (không dừng tween đang chạy) và 3002 khi tween đó xong.
     */
    go: function (k, instant) {
        if (k < 0 || k > 4) return;
        var t = this._buildTab(k), prev = this.cur;
        this.cur = k;
        // reskin 03/11: mây trôi (z -5, trước mọi tab) chỉ hiện ở tab Home — trôi qua bảng Team / Shop thành vệt xám bẩn
        // (mockup mc_m2_team / shop không có)
        if (this._cloudNode) this._cloudNode.setVisible(k === this.HOME);
        // nút CHEAT (gói test) chỉ ở tab BATTLE: về BATTLE thì bung lại
        if (this.cheatBtn && this.cheatBtn.isVisible() !== (k === this.HOME)) {
            this.cheatBtn.setVisible(k === this.HOME);
            if (k === this.HOME && this._wowRan) MHLayout.popIn(this.cheatBtn, MH_FX.tab0);
        }
        // rời tab TEAM: huỷ chế độ chọn ô / chọn quái
        if (k !== 1 && this.tabs && this.tabs[1] && this.tabs[1].cancelPick) this.tabs[1].cancelPick();
        // event 3001: SceneTabIndicator, BreedTabManager.OnStartFocusTab (+ tab mới làm tươi số liệu)
        this._focusBar(k);
        this.breed.model.onStartFocus(k);
        if (prev !== k && t.onFocus) t.onFocus();
        // wow 05/11: nội dung tab mới hiện lần lượt trong lúc trang trượt tới (sau khi sảnh đã vào xong)
        if (prev !== k && this._wowRan) this._wowTab(k, false);
        if (instant) {
            this.container.setPositionX(-this.W * k);
            this._focused(k);
            return;
        }
        this._tw.push({ k: k, to: -this.W * k, from: null, t: 0 });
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
    /** Event 3002 (SceneTabFocusData lúc trang trượt tới nơi), các bên nghe theo thứ tự đăng ký gốc. */
    _focused: function (k) {
        // GemBarIncrementEffect.OnFocusSceneTab: sang tab khác -> gem đang chờ bay hết, số = hồ sơ
        if (k !== this._gemTab) this.gem.finish();
        this._gemTab = k;
        // ShopTabManager.OnSceneTabFocused: vào Shop từ tab khác khi cờ 1 hoặc 4 còn tắt -> tắt chấm, bật cờ, ba thẻ quái
        // lần lượt sáng (HighlightNewItems)
        if (this._shopTab !== 3 && k === 3 && MHProfile.shopDotOn()) {
            MHProfile.markShopSeen();
            if (this.shopDot) this.shopDot.setVisible(false);
            var st = this.tabs[3];
            if (st && st.highlightNew) st.highlightNew();
        }
        this._shopTab = k;
        // TeamTabManager.OnSceneTabFocused: vào TEAM từ tab khác -> tutorial lên cấp nếu chưa làm
        if (this._teamTab !== 1 && k === 1) {
            var tt = this.tabs[1];
            if (tt && tt.arrive) tt.arrive();
        }
        this._teamTab = k;
        // BreedTabManager.OnSceneTabFocused: rời Breed lưu số chạm, vào Breed khi trứng đã nở thì mở BreedPopup
        this.breed.model.onFocused(k);
    },
    /**
     * GemBarManager.OnAddGemIconClicked: event ChangeTabView tới mọi popup (PopupBase.OnHandleChangeTabView: đóng); popup
     * có onTabChange tự xử và trả false = chặn đổi tab (BundleAndAdRewardPopup lần đầu mở hết bóng).
     */
    openGemShop: function () {
        var ps = this.popups.slice(), ok = true;
        for (var i = ps.length - 1; i >= 0; i--) {
            if (ps[i].onTabChange) { if (ps[i].onTabChange() === false) ok = false; }
            else ps[i].close();
        }
        if (!ok) return;
        this.go(3);
        var t = this.tabs[3];
        if (t && t.focusGem) t.focusGem();
    },

    // ------------------------------------------------------------------ vuốt (SceneTabScrollWrapper + tk2dUIScrollableArea)
    /*
     * Gốc đọc Input.touch(0) mỗi khung: DetermineSwipeDirection (mọi pha) quyết hướng một lần khi ngón tay cách điểm chạm
     * đầu từ 50 pixel màn: lệch trục ngang dưới 30 độ thì nhận vuốt và pha khung đó đổi thành Began. Began/Moved/Ended chỉ
     * chạy khi đã nhận và không có popup; Stationary / Canceled bỏ qua.
     *   Began:  DOKill container (tween SetFocus chết, không bắn 3002), OnBackgroundButtonDown (mốc ngón tay + offset).
     *   Moved:  lệch = -(x - x mốc) (px stage); lần đầu |lệch| > 0,02 m thì bắt đầu trượt (cờ không bao giờ tắt lại;
     *           OverrideClearAllChildrenPresses đi kèm không bỏ nhấn gì, xem MHLayout clickSlop); đích = offset mốc +
     *           lệch (x 0,5 nếu percent khung trước ngoài [0, 1]); đang giữ mà đích quá đầu thì kéo lại 0,5 x phần quá /
     *           10,8; percent đổi thì container = -đích.
     *   Ended:  thả + SetFocus(GetTheClosestElementToAnchor(favorableX)). Nếu khung Ended mới đủ 50 px thì nó thành Began.
     * Chạm cocos đến theo từng sự kiện nên Moved chỉ ghi vị trí mới nhất, update xử lý mỗi khung một lần (_swFrame). Đoạn di
     * cùng khung với lúc nhả tay không bao giờ được áp, như gốc (đo 08/10: vuốt 150 px gốc kéo 80 px, áp từng sự kiện ra 90).
     */
    _swBegan: function (pt) {
        this._sw = { first: pt, en: false, det: false, fav: 0, pt: null };
    },
    /** DetermineSwipeDirection ở pha khác Began: trả true khi vừa nhận vuốt (pha khung này thành Began). */
    _swDetermine: function (s, pt) {
        if (s.det) return false;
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
        if (s.en && !this.popups.length) this._swMove(pt);
    },
    _swEnded: function (pt, cancel) {
        var s = this._sw;
        this._sw = null;
        if (!s || cancel) return;
        if (this._swDetermine(s, pt)) { this._swDown(pt); return; }
        if (!s.en || this.popups.length) return;
        this._down = false;                                     // BackgroundButtonRelease
        this.go(this._closest(s.fav));
    },
    /** OnTouchBeganHandler. */
    _swDown: function (pt) {
        if (this.popups.length) return;
        this._tw.length = 0;
        this._press = this.stage.convertToNodeSpace(pt).x;
        this._cStart = this._dest = -this.container.getPositionX();
        this._down = true;
        this._buildNear();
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
     * GetTheClosestElementToAnchor(favorableX): điểm mốc = tâm màn lệch -favorableX x 0,2 x screenWidth (về phía tab kế
     * theo hướng vuốt); bình phương khoảng cách tới từng tab (vị trí hiện tại), tab khác lastFocusedAnchorIndex nhân 0,22;
     * nhỏ nhất thắng (bằng nhau giữ chỉ số nhỏ) và thành lastFocusedAnchorIndex.
     */
    _closest: function (fav) {
        var ref = -fav * 0.2 * this.W, cx = this.container.getPositionX(), best = 0, bestV = 0;
        for (var i = 0; i < 5; i++) {
            var dx = ref - (cx + this.W * i), v = dx * dx;
            if (i !== this._lastAnchor) v *= 0.22;
            if (i === 0 || v < bestV) { bestV = v; best = i; }
        }
        this._lastAnchor = best;
        return best;
    },
    _buildNear: function () {
        if (this.cur > 0) this._buildTab(this.cur - 1);
        if (this.cur < 4) this._buildTab(this.cur + 1);
    },
    /** Dựng tab kế chưa dựng (màn chờ gọi mỗi khung); false khi đủ 5 tab. */
    buildStep: function () {
        var order = [3, 1, 0, 4];
        for (var i = 0; i < order.length; i++) {
            if (!this.tabs[order[i]]) { this._buildTab(order[i]); return true; }
        }
        return false;
    },
    update: function (dt) {
        this._swFrame();
        this._tweens(dt);
        if (this._gc) this._gemCount(dt);
        // còn tab chưa dựng (sảnh không qua màn chờ) thì dựng dần, mỗi khung một tab (sau khung đầu)
        if (this._warm === undefined) this._warm = 0;
        else if (this._warm < 5) {
            this.buildStep();
            this._warm++;
        }
        for (var k = 0; k < 5; k++) { var t = this.tabs[k]; if (t && t.update) t.update(dt); }
        this.breed.tick(dt);
        this.gem.update(dt);
        if (this.heartBar) this.heartBar.update(dt);
    },

    // ------------------------------------------------------------------ gem bay về thanh gem
    /**
     * Gem hồ sơ ĐÃ cộng `added` rồi mới gọi (mua gói gem, gem free, quà tutorial lên cấp): gem bay về thanh gem theo
     * GemBarIncrementEffect gốc (MHRewardBall.GemBar). from = node gốc toả (null = giữa màn); n = số viên bay (mặc định =
     * added: kẹp 12; gói gem theo packToNumOfFlying); range = bán kính toả (m, mặc định 1).
     */
    gemFly: function (from, added, n, range) {
        if (!(added > 0)) { this.refreshTop(); return; }
        this.gem.add(from, added, n || added, range || 1, { applied: added });
        this.refreshTop();
    },
    _setGems: function (v) {
        if (this._gemTxt === v) return;
        this._gemTxt = v;
        MHLayout.setText(MHLayout.find(this.gemBar, 'GemQuantity'), String(v));
    },

    // ------------------------------------------------------------------ host popup
    pushPopup: function (p) {
        this.popups.push(p);
        var self = this, prev = p.onClose;
        // thanh gem nằm trên popup tầng 0-1 nên "+" vẫn bấm được, đè lên mọi nút của popup (gốc: đóng hết popup, sang
        // Shop mục gem); popup tầng 2 trở lên che mất thanh gem
        if (p.z < this.topZ) {
            p.scope.on(MHLayout.find(this.gemBar, 'addIcon'), function () { self.openGemShop(); }, { top: true });
            if (this.heartBar) p.scope.on(this.heartBar.add, function () { self.heartBar.open(); }, { top: true });
        }
        p.onClose = function () {
            var k = self.popups.indexOf(p);
            if (k >= 0) self.popups.splice(k, 1);
            if (prev) prev();
            // popup che lúc vào sảnh vừa đóng hết: chạy hoạt cảnh vào bây giờ
            if (self._wowWait && !self.popups.length) self._wowStart();
        };
        return p;
    },

    // ------------------------------------------------------------------ hoạt cảnh vào sảnh (wow 05/11, MH_FX)
    /** Một lần mỗi sảnh; popup đang mở thì đợi (pushPopup.onClose gọi lại khi popup cuối đóng). */
    _wowStart: function () {
        if (this._wowRan) return;
        if (this.popups.length) { this._wowWait = true; return; }
        this._wowWait = false;
        this._wowRan = true;
        var F = MH_FX, L = MHLayout;
        // nút về menu bung; thanh gem / tim trượt từ phải (gem đếm 0 -> số hồ sơ); thanh tab trồi lên, nút tab bung so le
        if (this.backBtn) L.popIn(this.backBtn, F.backIn);
        if (this.cheatBtn && this.cheatBtn.isVisible()) L.popIn(this.cheatBtn, F.backIn + F.navStep);
        L.slideIn(this.gemBar, F.walletIn, F.walletDx, 0, F.walletT);
        if (this.heartNode) L.slideIn(this.heartNode, F.walletIn + F.navStep, F.walletDx, 0, F.walletT);
        if (!this.gem.busy()) { this._gc = { t: -(F.walletIn + 0.1), acc: 1 }; this._setGems(0); }
        L.slideIn(MHLayout.find(this.cam, 'Anchor (LowerCenter)/LowerScrollTab'), 0, 0, -F.navRise, F.navT);
        // chấm đỏ thông báo (Shop / Team) đã nảy sẵn (BouncingEffect gốc) — không thêm nhịp
        for (var i = 0; i < 5; i++) L.popIn(this.bar[i].b, F.navIcon + i * F.navStep);
        this._wowTab(this.cur, true);
    },
    /** Nội dung tab k hiện lần lượt (tab.wow); enter = lần vào sảnh (khởi các vòng lặp nền một lần). */
    _wowTab: function (k, enter) {
        var t = this.tabs[k];
        if (t && t.wow) t.wow(enter);
    },
    /** Gem đếm từ 0 lên số hồ sơ lúc vào sảnh (ghi mỗi MH_FX.countHz); gem bắt đầu bay thì GemBar lo số. */
    _gemCount: function (dt) {
        var g = this._gc, F = MH_FX;
        if (this.gem.busy()) { this._gc = null; return; }
        g.t += dt;
        g.acc += dt;
        if (g.t < 0) return;
        var k = Math.min(1, g.t / F.countT), to = MHProfile.gems();
        if (k < 1 && g.acc < F.countHz) return;
        g.acc = 0;
        this._setGems(k >= 1 ? to : Math.round(to * (1 - (1 - k) * (1 - k))));
        if (k >= 1) this._gc = null;
    },
    /** Thanh gem + mọi tab cập nhật số liệu (sau mua/lên cấp/mở khu). */
    refreshTop: function () {
        // gem còn đang bay thì bộ đếm của GemBar giữ số (hết gói mới về số hồ sơ, như event 6 gốc); đang đếm lúc vào sảnh
        // thì bộ đếm tự tới số hồ sơ
        if (!this.gem.busy() && !this._gc) this._setGems(MHProfile.gems());
        var n = 0, list = MHProfile.caughtList();
        for (var i = 0; i < list.length; i++) if (MHProfile.isNew(list[i])) n++;
        if (this.teamDot) {
            this.teamDot.setVisible(n > 0);
            MHLayout.setText(MHLayout.find(this.teamDot, 'newMonsterCountText'), String(n));
        }
        for (var k = 0; k < 5; k++) { var t = this.tabs[k]; if (t && t.refresh) t.refresh(); }
    },
    startBattle: function (zone) {
        var sc = this.scene;
        var nc = MHProfile.noCooldown();
        if (nc) MHProfile.setNoCooldown(false);
        sc.startBattle(zone, { noCooldown: nc });
    },
    /** BATTLE! ở LevelMapPopup: màn Challenge `level` (chỉ số dòng SurvivalLevelConfig). */
    startSurvival: function (level) { this.scene.startSurvival(level); },
    /** MINE! ở TournamentMapPopup: trận Mining (đối thủ theo tournamentBattleInfo). */
    startMining: function () { this.scene.startMining(); },
    onBack: function () {
        // popup nằm trên cùng (z lớn nhất), không phải popup mở sau cùng: tutorial lên cấp mở MonsterInfo phía sau nó
        var top = null;
        for (var i = 0; i < this.popups.length; i++) if (!top || this.popups[i].z >= top.z) top = this.popups[i];
        if (top) { if (top.onBack) top.onBack(); else top.close(); return; }
        // tab TEAM đang ở chế độ chọn ô / chọn quái (anh 09/11): back = huỷ chọn
        var tt = this.tabs && this.tabs[1];
        if (this.cur === 1 && tt && tt.cancelPick && tt.cancelPick()) return;
        if (this.cur !== this.HOME) { this.go(this.HOME); return; }
        this.confirmExit();
    },
    /**
     * StartSceneManager gốc: "Exit" tầng 2, Yes (xanh, phải) -> MHController.exitGame (GameUtils.backToMainScene = về
     * menu game của app), No / chạm nền chỉ đóng. Phím back ở tab HOME và nút mũi tên góc trái trên (mọi tab) gọi chung.
     */
    confirmExit: function () {
        var self = this;
        MHBattlePopups.dialog(this, {
            text: 'Are you sure you want to quit?', ok: 'Yes', cancel: 'No', layer: 2, leave: true, main: 'cancel',
            onOk: function () { self.scene.exitGame(); }
        });
    },
    /** Chạm nút mũi tên: kêu click như nút thanh tab rồi hỏi thoát (không về tab HOME trước như phím back). */
    tapBack: function () {
        MHSound.click();
        this.confirmExit();
    }
});
