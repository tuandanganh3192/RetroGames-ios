// FILE: src/jsGames/MonsterHunter/MHChallenge.js
/**
 * MHChallenge — Daily Challenge của Monster Catch ở sảnh, dựng từ StartScene / prefab gốc:
 *   on / off / trigger    GameEventCenter gốc cho sự kiện 8 (mở khu) và 12 (số tim đổi); đổi màn (LoadScene) gốc gọi
 *                         UnsubscribeAll -> reset() (MHController gọi trước khi dựng màn mới)
 *   Island(home, node)    ChallengeIslandBehavior: đảo "DAILY CHALLENGE" ở tab BATTLE + băng rôn sự kiện Xmas
 *   HeartBar(lobby, node) HeartBar: "tim/15" + đồng hồ hồi tim ở thanh trên sảnh
 *   addHeart(host, showOut, layer)  AddHeartPopup: khay video +5 tim (đợt 13: 3 gói tim IAP bỏ; 6 lượt/ngày MHAdShop 'heart')
 *   levelMap(host, chapter, layer)  LevelMapPopup: các màn của khu Challenge, cuộn dọc, BATTLE! 5 tim
 *   universalItem(node, type, id, locked)  UniversalItem: phần thưởng màn (kẹo quái / gem / tim / ổ khoá)
 * Trận Challenge và popup thắng/thua: MHBattleLayer chế độ survival + MHSurvival.
 */
var MHChallenge = (function () {
    var B = MHBattlePopups, P = MHProfile;
    var EV_UNLOCK = 8, EV_HEART = 12;
    var WHITE = '#ffffffff', BLACK = '#000000ff', YELLOW = '#ffeb04ff';   // Color.white / black / yellow
    // RemoteConfig mặc định (HandleRemoteUpdate): EventData 0x5956F = ép sự kiện, 7 ngày, Challenge 11 (khu Xmas), từ ngày 357
    var XMAS_TITLE = 'Xmas Event', XMAS_DATA = 0x5956f;
    var DAY = 86400000;

    // ------------------------------------------------------------------ GameEventCenter (8, 12)
    var subs = {};
    function on(id, fn) { (subs[id] || (subs[id] = [])).push(fn); return fn; }
    function off(id, fn) {
        var l = subs[id], k = l ? l.indexOf(fn) : -1;
        if (k >= 0) l.splice(k, 1);
    }
    function trigger(id) {
        var l = (subs[id] || []).slice();
        for (var i = 0; i < l.length; i++) l[i]();
    }
    function reset() { subs = {}; }
    /** OnApplicationFocus(true): nghe "game_on_show" (AppDelegate) gắn theo node, node bị gỡ là thôi nghe. */
    function onShow(node, fn) {
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_show', callback: function () { fn(); }
        }), node);
    }
    /** Nối thêm việc lúc đóng popup (host.pushPopup đã móc onClose của nó). */
    function whenClosed(p, fn) {
        var prev = p.onClose;
        p.onClose = function () { fn(); if (prev) prev(); };
    }

    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function trunc(x) { return x < 0 ? Math.ceil(x) : Math.floor(x); }
    /** TimeSpan: Days / Hours / Minutes cắt về phía 0. */
    function span(ms) {
        var s = trunc(ms / 1000);
        return { d: trunc(s / 86400), h: trunc(s / 3600) % 24, m: trunc(s / 60) % 60 };
    }
    /** tk2d giữ màu sprite qua SetSprite: nhớ màu đã tô để tô lại sau khi đổi hình. */
    function tint(n, col) {
        if (!n) return;
        n._col = col;
        if (n._vis) MHArt.tint(n._vis, col);
    }
    function sprite(n, name) {
        if (!n) return;
        B.setSprite(n, name);
        if (n._col && n._vis) MHArt.tint(n._vis, n._col);
    }

    // ------------------------------------------------------------------ UniversalItem
    var UI_SPRITE = { 1: 'OfficialSpriteCollection/icon_gem', 2: 'OfficialSpriteCollection/icon_heart', 3: 'OfficialSpriteCollection/Lock' };
    /**
     * UniversalItem.Init(loại, id, khoá): tắt cả hai hình, tô cả hai màu khoá ? đen : trắng; 0 = kẹo quái (monsterSprite
     * PokemonCollection/id), 1 gem, 2 tim, 3 ổ khoá (itemSprite); loại khác không hiện gì.
     */
    function universalItem(node, type, id, locked) {
        if (!node) return;
        var sw = MHLayout.find(node, 'scaleWrapper') || node;
        var it = MHLayout.find(sw, 'itemSprite'), ms = MHLayout.find(sw, 'monsterSprite'), col = locked ? BLACK : WHITE;
        if (it) it.setVisible(false);
        if (ms) ms.setVisible(false);
        tint(it, col);
        tint(ms, col);
        if (type === 0 && ms) { sprite(ms, 'PokemonCollection/' + id); ms.setVisible(true); }
        else if (UI_SPRITE[type] && it) { sprite(it, UI_SPRITE[type]); it.setVisible(true); }
    }

    // ------------------------------------------------------------------ đảo Challenge
    /**
     * ChallengeIslandBehavior. Start: HandleRemoteUpdate (EventTitle + EventData mặc định, đọc lại sự kiện, băng rôn) rồi
     * Init, nghe sự kiện 8 (mở khu) -> Init. Init: số khu đã mở <= 2 là khoá (hai khung + đảo tô lockedColor, ẩn tên, hiện
     * "UNLOCK AT ZONE 3"; đảo giữ hình prefab area3), không thì trắng + "DAILY CHALLENGE"; băng rôn; đang trong sự kiện thì
     * thôi; không thì sang ngày mới rút khu Challenge (MHProfile.dailyChallenge) và đảo theo theme khu đó.
     * Update: có sự kiện thì cứ 100 s xét lại: còn hơn 6 ngày mới tới thì thôi, quá hạn thì xoá sự kiện + Init, không thì
     * dựng lại băng rôn.
     */
    function Island(home, node) {
        this.home = home;
        this.node = node;
        this.f1 = MHLayout.find(node, 'frameMapBehind');
        this.f2 = MHLayout.find(this.f1, 'frameMapFront');
        this.name = MHLayout.find(this.f1, 'mapName');
        this.icon = MHLayout.find(node, 'CityIcon');
        this.noti = MHLayout.find(node, 'unlock noti');
        this.ev = MHLayout.find(node, 'EventObject');
        this.evText = MHLayout.find(this.ev, 'EventTitle/EventTitleText');
        this.cd = 100;
        P.setEvent(XMAS_TITLE, XMAS_DATA);
        this.e = P.monsterEvent();
        this._event();
        this.init();
        var self = this;
        on(EV_UNLOCK, function () { self.init(); });
    }
    Island.prototype = {
        init: function () {
            var e = this.e = P.monsterEvent(), area = P.areaCount(), locked = area <= P.ZONE_CHALLENGE;
            var col = locked ? MHData.colors.lockedColor : WHITE;
            tint(this.f1, col);
            tint(this.f2, col);
            tint(this.icon, col);
            if (this.name) this.name.setVisible(!locked);
            if (this.noti) this.noti.setVisible(locked);
            MHLayout.setText(this.name, 'daily\n<size=135%>challenge');
            this._event();
            if (locked || P.eventIn(e)) return;
            P.dailyChallenge();
            sprite(this.icon, 'OfficialSpriteCollection/area' + P.themeOf(P.challZone()));
        },
        /**
         * InitMonsterEvent: tắt băng rôn; có sự kiện, chưa quá hạn và còn tối đa 6 ngày mới tới thì hiện (ép sự kiện: hiện tên
         * đảo, ẩn "UNLOCK AT"). Đang trong sự kiện: khu Challenge hôm nay = khu sự kiện, đảo theo theme đó, hai khung màu
         * islandEventColor, "EVENT CHALLENGE".
         */
        _event: function () {
            var e = this.e;
            if (this.ev) this.ev.setVisible(false);
            if (!P.eventHas(e)) return;
            var d = P.eventDays(e);
            if (e.dur < d || trunc(d) < -6) return;
            if (e.force) {
                if (this.name) this.name.setVisible(true);
                if (this.noti) this.noti.setVisible(false);
            }
            if (this.ev) this.ev.setVisible(true);
            if (P.eventIn(e)) {
                P.setChall(P.dayOfYear(), e.cid);
                sprite(this.icon, 'OfficialSpriteCollection/area' + P.themeOf(e.cid));
                tint(this.f1, MHData.colors.islandEventColor);
                tint(this.f2, MHData.colors.islandEventColor);
                tint(this.icon, WHITE);
                MHLayout.setText(this.name, 'event\n<size=135%>challenge');
            }
            this._banner(d);
        },
        /**
         * UpdateMonsterEventBanner: chưa tới (TotalDays < 0) -> TimeSpan.Days < -1 thì "in N days" (N = CeilToInt(|(float)
         * TotalDays|)), không thì "in N hours" (CeilToInt(|(float)TotalHours|)); đang diễn ra -> "end in [Nd ]H hours"
         * (Days / Hours của thời gian còn lại, Days < 1 thì bỏ phần ngày).
         */
        _banner: function (d) {
            var e = this.e, s, F = Math.fround || function (x) { return x; };
            if (d < 0) {
                if (trunc(d) < -1) s = e.title + '\n<size=80%>in ' + Math.ceil(Math.abs(F(d))) + ' days';
                else s = e.title + '\n<size=80%>in ' + Math.ceil(Math.abs(F((P.now() - e.start) / 3600000))) + ' hours';
            } else {
                var t = span(e.start + e.dur * DAY - P.now());
                s = e.title + '\n<size=80%>end in ' + (t.d < 1 ? '' : t.d + 'd ') + t.h + ' hours';
            }
            MHLayout.setText(this.evText, s);
        },
        update: function (dt) {
            if (!P.eventHas(this.e)) return;
            this.cd -= dt;
            if (this.cd > 0) return;
            this.cd = 100;
            var d = P.eventDays(this.e);
            if (trunc(d) < -6) return;
            if (this.e.dur < d) { P.removeEvent(); this.init(); }
            else this._event();
        },
        /** OnIslandClicked: chưa mở Challenge và không trong sự kiện -> thoại tầng 0; không thì LevelMapPopup khu hôm nay, tầng 2. */
        click: function () {
            var host = this.home.lobby;
            if (P.areaCount() <= P.ZONE_CHALLENGE && !P.eventIn(this.e)) {
                B.dialog(host, { text: ' Unlock zone 3 to play this game mode.', ok: 'OK', layer: 0 });
                return;
            }
            levelMap(host, P.challZone() + 1, 2);
        }
    };

    // ------------------------------------------------------------------ thanh tim
    /**
     * HeartBar (thanh tim cạnh thanh gem, cùng tầng thanh gem): hiện khi số khu đã mở > 2 hoặc đang trong sự kiện ép
     * (OnUnlockZone, sự kiện 8). Chữ "tim/15". Chưa đầy thì mỗi 10 s đổi sang đồng hồ "mm:ss" tới lần hồi tim kế (giữ 8 s rồi
     * về số tim), đồng hồ cập nhật mỗi 1 s; hết giờ thì đọc lại số tim, đếm lại 480 s. Đầy rồi thì thôi đổi — đang hiện đồng
     * hồ thì đứng luôn ở đó (gốc vậy). "+" -> AddHeartPopup tầng 1 không có dòng "Not enough hearts".
     */
    function HeartBar(lobby, node) {
        this.lobby = lobby;
        this.node = node;
        this.text = MHLayout.find(node, 'heartQuantity');
        this.add = MHLayout.find(node, 'addIcon');
        this.show = true; this.cdc = 10; this.tcd = 0; this.cur = 0; this.max = P.HEART_MAX; this.cd = 0;
        var self = this;
        on(EV_HEART, function () { self.changed(); });
        on(EV_UNLOCK, function () { self.unlock(); });
        onShow(node, function () { self.changed(); });
        this.unlock();
    }
    HeartBar.prototype = {
        /** OnUnlockZone. */
        unlock: function () {
            var e = P.monsterEvent(), vis = P.areaCount() > P.ZONE_CHALLENGE || (P.eventIn(e) && e.force);
            this.node.setVisible(vis);
            if (vis) this.changed();
        },
        /** OnHeartQuantityChanged: UpdateData (đồng hồ = 480 - phần dư giây đã trôi + 5) + SetHeartText. */
        changed: function () {
            this.cur = P.hearts();
            this.max = P.HEART_MAX;
            if (this.cur < this.max) this.cd = P.HEART_SECS - P.heartSecs() % P.HEART_SECS + 5;
            this._text();
        },
        _text: function () { MHLayout.setText(this.text, this.cur + '/' + this.max); },
        /** "+" nằm trên popup tầng 0-1 như "+" thanh gem: nút của tầng đó (MHLobby.pushPopup). */
        open: function () { addHeart(this.lobby, false, 1); },
        update: function (dt) {
            if (!MHLayout.shown(this.node)) return;
            // đầy tim giữa pha đồng hồ (mua gói / video / hồi đủ): gốc đứng lại ở pha đó, chữ kẹt "mm:ss" thay vì "15/15"
            // — lỗi gốc, đã sửa: về pha số tim
            if (this.cur >= this.max && !this.show) { this.show = true; this.cdc = 10; this._text(); }
            if (this.cur < this.max) {
                this.cd -= dt;
                if (this.cd <= 0) {
                    this.cur = P.hearts();
                    this._text();
                    this.cd = P.HEART_SECS;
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
            var c = Math.floor(this.cd);
            MHLayout.setText(this.text, pad2(Math.floor(c / 60)) + ':' + pad2(c % 60));
            this.tcd = 1;
        }
    };

    // ------------------------------------------------------------------ AddHeartPopup
    /**
     * AddHeartPopup (mở có hiệu ứng, tầng layer). ĐỢT 13 (anh 09/11): 3 gói tim IAP (Heart Pack 1-3: 10 / 35 / 130 tim) BỎ; giữa
     * khung frame_shop_small là tim to + khay video "+VIDEO_HEARTS <sprite=3>" (ô dock của tấm FREE GEMS Shop, MHLobbyPopups.adDock
     * khoá 'heart': MHRules.ADSHOP.heart.n lượt/ngày, hồi cd giây; chip n/N TODAY; hết lượt -> tem DAILY LIMIT, nút TOMORROW; đang
     * hồi -> đồng hồ mm:ss; không video -> NO VIDEO). Thanh tim "tim/15" và đồng hồ hồi tim (ẩn khi đầy; tới 0 thì đọc lại số
     * tim, đếm lại 480 s), dòng "Not enough hearts" khi showOut (mở từ BATTLE! / RETRY / NEXT BATTLE thiếu tim). Nghe sự kiện 12
     * tới lúc đóng. Chạm nền đóng. ĐỢT 16: tiêu đề dải FREE HEARTS + tim (mc_title_hearts, thay dải ITEM SHOP + lọ thuốc), đồng
     * hồ hồi tim thành dòng "Next heart in mm:ss" trong khung dưới tim to (chữ trắng trơn dưới thanh tim trên cùng tắt).
     * Luồng video (MHLobbyPopups.watchFor): BlackCover ngay dưới thoại SUCCESS tầng layer + 1 "You've watched a video and received
     * 5 <sprite=3>!" — OK hay chạm nền đều nhận (+5 tim, sfx_buy_gem, sự kiện 12); bỏ ngang: hồi, không trừ lượt; không mở được
     * video: lớp phủ tự hết giờ ("Service unavailable").
     */
    // đợt 16 / 16b: cột trái lòng khung frame_shop_small (lòng x -419..-50 = mép khay video, đinh vàng trái x -403..-355 ở
    // y +166..+129 và -111..-159, đáy lòng -180): tim to x2,7 + dòng "Next heart in mm:ss" cùng tâm cột NEXT_X; chữ tự co trong
    // hộp NEXT_W -> mép chữ cách đinh / viền / khay >= 16
    var HEART_SS = 2.7, NEXT_X = -205, HEART_Y = 30, NEXT_Y = -102, NEXT_W = 250, NEXT_H = 40;
    // đợt 16b: thanh tim riêng của popup (layout/upperBg/heart bar) — popup không qua fitLayouts (lay gốc 100 x 100 hỏng) nên
    // upperBg nằm theo tâm màn: >= 18:9 rơi xuống dưới HUD thành bộ đếm tim THỨ HAI. Neo mép trên (lệch như 1920: hy - 960),
    // sảnh có HUD tim vẽ TRÊN popup (tầng 0-1, z < topZ) -> ẩn; popup trên HUD (tầng 2+) -> đặt TRÙNG viên tim HUD (cùng kiểu
    // mc_gembar, tools/mh_reskin.py); trận (không HUD tim) -> giữa ngang, hạ BAR_DROP xuống dưới hàng HUD trận (viên item trái
    // / gem phải mờ dưới lớp tối, gốc viên tim đè đầu viên item).
    var UPPER_H0 = 960, BAR_DROP = 90;
    var FREE_DOCK = 'HorizontalScrollableArea/Container/ShopLayout/ShopScrollArea/Container/SpecialOfferSection/' +
                    'NewFreeGemWatchAds/bg (1)/dock';
    function hudBar(host, p, bar) {
        var ub = p.find('layout/upperBg'), hud = host.heartBar && host.heartBar.node;
        if (ub && host.hy) ub.setPositionY(ub.getPositionY() + host.hy - MHLayout.safeTop() - UPPER_H0);   // iOS: dưới tai thỏ
        if (!bar) return;
        if (!hud || !MHLayout.shown(hud)) { bar.setPosition(0, bar.getPositionY() - BAR_DROP); return; }
        if (host.topZ && p.z < host.topZ) { bar.setVisible(false); return; }
        var w = hud.convertToWorldSpace(cc.p(0, 0)), at = bar.getParent().convertToNodeSpace(w);
        bar.setPosition(at.x, at.y);
    }
    function addHeart(host, showOut, layer) {
        var p = MHLobbyPopups.open(host, 'addheartpopup', { layer: layer });
        var bar = p.find('layout/upperBg/heart bar'), cdText = MHLayout.find(bar, 'countdown'), qty = MHLayout.find(bar, 'heartQuantity');
        var st = { cur: 0, max: P.HEART_MAX, cd: 0, tcd: 0 }, n = MHRules.VIDEO_HEARTS;
        p.show('layout/upperBg/outOfHeartText', !!showOut);
        hudBar(host, p, bar);
        ['itemShopItem (9)', 'itemShopItem (10)', 'itemShopItem (11)'].forEach(function (c) { p.show('content/' + c, false); });
        p.bind({ ClosePopup: function () { p.close(); } });
        // tim to trái + khay video phải (như tấm FREE GEMS: mỏ gem | ô "Watch a video")
        var content = p.find('content'), d = MHLayout.def('StartScene', FREE_DOCK), dock = MHLayout.build(d);
        dock.setPosition(150, -42);
        dock.setVisible(true);
        content.addChild(dock, MHLayout.zOrder(d));
        MHLayout.restamp(dock);
        var heart = MHArt.sprite('OfficialSpriteCollection2/icon_heart', [HEART_SS, HEART_SS]);
        heart.setPosition(NEXT_X, HEART_Y);
        content.addChild(heart, 2);
        MHLayout.restamp(heart);
        // đợt 16 (máy v54): đồng hồ hồi tim gốc là chữ trắng trơn "08:00" lơ lửng dưới thanh tim trên cùng -> tắt; giờ hồi tim
        // kế nằm TRONG khung, dưới tim to, có nhãn: "Next heart in 08:00", ẩn khi tim đầy
        if (cdText) cdText.setVisible(false);
        var nextT = MHArt.text({ t: '', f: 'Lilita', fs: 28, c: '#ffffffff', al: 5, wrap: 0, auto: [18, 28],
                                 ol: [0.16, '#3a0d12ff'] }, [NEXT_W, NEXT_H, 4]);
        nextT.setPosition(NEXT_X, NEXT_Y);
        content.addChild(nextT, 2);
        MHLayout.restamp(nextT);
        function nextText(c) {
            nextT.setText('Next heart in ' + pad2(Math.floor(c / 60)) + ':' + pad2(c % 60));
        }
        var vid = MHLobbyPopups.adDock(host, dock, p, {
            key: 'heart', sprite: 3, amount: function () { return n; },
            onTap: function () {
                MHLobbyPopups.watchFor(host, 'heart', {
                    layer: layer,
                    text: function () { return "You've watched a video and received " + n + ' <sprite=3>!'; },
                    grant: function () { P.addHearts(n); trigger(EV_HEART); vid.refresh(); }
                });
            }
        });
        function data() {
            st.max = P.HEART_MAX;
            st.cur = P.hearts();
            nextT.setVisible(st.cur < st.max);
            st.cd = P.HEART_SECS - P.heartSecs() % P.HEART_SECS + 5;
            nextText(Math.floor(st.cd));
        }
        function text() { MHLayout.setText(qty, st.cur + '/' + st.max); }
        var sub = on(EV_HEART, function () { data(); text(); });
        whenClosed(p, function () { off(EV_HEART, sub); });
        onShow(p.node, function () { data(); text(); });
        data();
        text();
        var vt = 1;
        p.node.schedule(function (dt) {
            // khay video: trạng thái / đồng hồ hồi soát mỗi giây
            vt -= dt;
            if (vt <= 0) { vt = 1; vid.refresh(); }
            if (st.cur >= st.max) return;
            st.cd -= dt;
            if (st.cd <= 0) { st.cur = P.hearts(); text(); st.cd = P.HEART_SECS; }
            st.tcd -= dt;
            if (st.tcd > 0) return;
            nextText(Math.floor(st.cd));
            st.tcd = 1;
        }, 0);
        p.onBack = function () { p.close(); };
        // wow 05/11 (MH_FX): tiêu đề, tim to, khay video bung so le; tim to thở nhẹ
        MHLayout.popIn(p.find('content/Sprite8'), MH_FX.body0 - 0.04, { from: 0.4 });
        MHLayout.popBreathe(heart, MH_FX.body0, MH_FX.breatheSoft);
        MHLayout.popIn(dock, MH_FX.body0 + MH_FX.step);
        return p;
    }

    // ------------------------------------------------------------------ LevelMapPopup
    var ISLAND_H = 300;      // islandHeight 3 m
    var VIS_M = 5.15;        // visibleAreaLength của tk2dUIScrollableArea (m): số chia lực kéo quá đầu
    var STAR_GAP = 35;       // StarListManager.disBtwStar 0,35 m
    var FOCUS_TAG = 7401;
    /**
     * Che phần hình nằm trong mask (DepthMask gốc: che vật phía sau trong khung) — khung cắt ngược quanh hình của node.
     * Nhóm globalZ (grp): khung cắt, hình và lớp stencil cùng một globalZ cho lệnh vẽ đi liền nhau.
     */
    function maskOut(node, mask) {
        var d = mask && mask._def, v = node && node._vis;
        if (!d || !d.mask || !v) return;
        var mx = mask.getPositionX(), my = mask.getPositionY(), w = d.mask[0] / 2, h = d.mask[1] / 2;
        var st = new cc.DrawNode(), wc = cc.color(255, 255, 255, 255);
        st.drawPoly([cc.p(mx - w, my - h), cc.p(mx + w, my - h), cc.p(mx + w, my + h), cc.p(mx - w, my + h)], wc, 0, wc);
        var cn = new cc.ClippingNode(st);
        cn.setInverted(true);
        v.retain();
        v.removeFromParent(false);
        cn.addChild(v);
        v.release();
        node.addChild(cn, 0);
        MHLayout.restamp(cn);
        st.setGlobalZOrder(cn.getGlobalZOrder());
    }
    /**
     * StarListManager.Init(sao, 3): mẫu + 2 bản sao cùng cha, x = (i - 1) x 0,35 m (y, z giữ của mẫu); cả 3 tô Color.yellow
     * rồi từ sao thứ `cur` trở đi tô đen.
     */
    function starList(list, cur) {
        var sample = MHLayout.find(list, 'StarManager');
        if (!sample) return;
        var stars = [sample], i;
        for (i = 1; i < 3; i++) {
            var c = MHLayout.build(sample._def);
            list.addChild(c, sample.getLocalZOrder());
            MHLayout.restamp(c);
            stars.push(c);
        }
        for (i = 0; i < 3; i++) {
            stars[i].setPosition((i - 1) * STAR_GAP, sample.getPositionY());
            stars[i].setVisible(true);
            var sp = MHLayout.find(stars[i], 'Sprite0');
            if (sp && sp._vis) MHArt.tint(sp._vis, i < cur ? YELLOW : BLACK);
        }
    }
    /** LevelMapIslandBehavior.Init(dòng, khoá, màn): số màn, phần thưởng ở hộp nhỏ (đen khi khoá), 3 sao, ẩn chữ Endless. */
    function islandInit(w, row, locked, idx) {
        MHLayout.setText(MHLayout.find(w, 'levelText'), String(row.lv));
        universalItem(MHLayout.find(w, 'smallDialog/UniversalItem (1)'), row.it, row.rid, locked);
        var sl = MHLayout.find(w, 'StarListManager');
        if (sl) { sl.setVisible(true); starList(sl, P.sstar(idx)); }
        var et = MHLayout.find(w, 'EndlessText');
        if (et) et.setVisible(false);
    }
    /**
     * LevelMapPopupManager (vật của StartScene: mở / đóng không hiệu ứng, tầng layer). Khu Challenge `chapter` (1..12):
     * các màn xếp dọc cách 3 m, màn đầu dưới cùng, đảo islandDock theo theme khu; màn mở tới màn sau màn có sao cuối cùng
     * (GetMaxUnlockedLevel), màn khoá: phần thưởng tô đen. "Zone N / sao/tối đa". Mở ra: đặt ngay đảo màn mở cao nhất vào
     * giữa (ngang kiếm chéo), ẩn hộp nhỏ của nó, hiện hộp REWARD; lần đầu thì thoại "A new Daily Challenge has started!".
     * Cuộn (tk2dUIScrollableArea trục dọc, vùng chạm 412 x 1521 px quanh cột đảo): chạm xuống hiện lại hộp nhỏ của đảo đang
     * chọn, ẩn hộp REWARD; kéo theo ngón tay (quá 0,02 m mới trượt, quá đầu thì kéo nặng dần); thả tay thì hút về đảo gần
     * kiếm chéo nhất (0,15 s). BATTLE!: màn khoá -> thoại; thiếu 5 tim -> AddHeartPopup "Not enough hearts"; đủ -> trừ 5 tim,
     * vào trận Challenge. Bản gốc trừ gem máy lậu (khác gói com.vcube.pokeclash) — clone bỏ.
     * Đảo là vật dùng lại suốt phiên sảnh: hộp nhỏ đã ẩn của đảo nào giữ nguyên lần mở sau (host._lm), như gốc.
     */
    function levelMap(host, chapter, layer) {
        var p = MHLobbyPopups.open(host, 'levelmappopup', { layer: layer, effect: false });
        MHLayout.fitLayouts(p.node, host.hy);
        MHLayout.cover(p.node, host.hy);
        var S = host._lm || (host._lm = { hid: {}, made: 1, pct: 0 });
        var e = P.monsterEvent();
        var lay = p.find('Layout'), dlg = p.find('rewardDialog'), anchor = p.find('crossSword');
        var area = p.find('allislandsScrollArea'), cont = MHLayout.find(area, 'container');
        var sample = MHLayout.find(cont, 'islandWrapper');
        var btnText = MHLayout.find(lay, 'gradient and btns/btn battle/battleBtnText');
        // InitEventBanner
        (function banner() {
            var eo = MHLayout.find(lay, 'gradient and btns/EventObj');
            if (!eo) return;
            eo.setVisible(false);
            if (!P.eventHas(e)) return;
            var d = P.eventDays(e);
            if (d > e.dur || trunc(d) < -6) return;
            eo.setVisible(true);
            var t = span(d < 0 ? e.start - P.now() : e.start + e.dur * DAY - P.now());
            MHLayout.setText(MHLayout.find(eo, 'EventDescTExt'), e.title + '\n<size=80%>' + (d < 0 ? 'Starts' : 'Ends') + ' in ' +
                             t.d + ' days ' + t.h + 'h ' + t.m + 'mins');
            var em = MHLayout.find(eo, 'eventMonster'), mon = MHData.monsters[e.high], col = MHLobbyPopups.tierColor(mon.tier);
            B.setSprite(em, 'PokemonCollection/' + e.high);
            maskOut(em, MHLayout.find(em, 'mask'));
            tint(MHLayout.find(em, 'ring'), col);
            var tb = MHLayout.find(em, 'tierBg');
            tint(tb, col);
            MHLayout.setText(MHLayout.find(tb, 'tierText'), '<size=50%>TIER</size>\n' + MHRules.TIER_NAME[mon.tier]);
        })();
        // InitNumOfLevel + GetMaxUnlockedLevel
        var r = P.chapterRows(chapter), start = r[0], end = r[1], num = end + 1 - start;
        var maxOpen = P.maxUnlockedLevel(start, end), cur = start;
        // đảo: mẫu + bản sao cùng cha (bản sao lấy theo mẫu lúc sinh: cả trạng thái hộp nhỏ), dư thì tắt
        var isl = [sample], i;
        while (isl.length < num) {
            var c = MHLayout.build(sample._def);
            cont.addChild(c, sample.getLocalZOrder());
            if (isl.length >= S.made) { S.hid[isl.length] = S.hid[0]; S.made = isl.length + 1; }
            isl.push(c);
        }
        var theme = P.themeOf(chapter - 1), y0 = cont.getPositionY();
        for (i = 0; i < isl.length; i++) {
            var w = isl[i];
            w.setVisible(i < num);
            if (i >= num) continue;
            w.setPosition(0, -ISLAND_H * (num - 1 - i));
            MHLayout.restamp(w, 0.9);          // localPosition z -0,1 (prefab -1)
            var sd = MHLayout.find(w, 'smallDialog');
            if (sd) sd.setVisible(!S.hid[i]);
            B.setSprite(MHLayout.find(w, 'island'), 'OfficialBackgroundCollection/islandDock' + theme);
            islandInit(w, MHData.survival[start + i], maxOpen < start + i, start + i);
        }
        var range = ISLAND_H * (num - 1) - VIS_M * 100;   // ContentLength - visibleAreaLength
        var zd = P.zoneLevelData(chapter - 1, chapter - 1);
        MHLayout.setText(MHLayout.find(lay, 'chapterText'), 'Zone ' + chapter + '\n<size=80%>' + zd.stars + '/' + zd.num * 3 + ' <sprite=4>');

        /** SetRewardDialog: phần thưởng màn (đen khi khoá) + "x N". */
        function reward(lv) {
            var row = MHData.survival[lv];
            universalItem(MHLayout.find(dlg, 'UniversalItem'), row.it, row.rid, maxOpen < lv);
            MHLayout.setText(MHLayout.find(dlg, 'reward quantity text'), 'x ' + row.q);
        }
        /** SetFocusIsland: container về chỗ đảo `lv` nằm ở gốc (ngay / DOLocalMove OutQuad), ẩn hộp nhỏ của nó, hiện REWARD. */
        function focus(lv, now, dur) {
            var to = y0 + ISLAND_H * (start + num - 1 - lv);
            cont.stopActionByTag(FOCUS_TAG);
            if (now) cont.setPositionY(to);
            else {
                var a = cc.moveTo(dur, cont.getPositionX(), to).easing(cc.easeQuadraticActionOut());
                a.setTag(FOCUS_TAG);
                cont.runAction(a);
            }
            cur = lv;
            var sd = MHLayout.find(isl[lv - start], 'smallDialog');
            if (sd) sd.setVisible(false);
            S.hid[lv - start] = true;
            if (dlg) dlg.setVisible(true);
            reward(lv);
            MHLayout.setText(btnText, lv <= maxOpen ? 'BATTLE! ' + P.HEART_COST + ' <sprite=3>' : 'LOCKED');
        }
        /** FindNearestIslandLevelIndex: đảo có y thế giới gần kiếm chéo nhất (bằng nhau giữ đảo dưới). */
        function nearest() {
            var fy = anchor.convertToWorldSpace(cc.p(0, 0)).y, best = 0, bd = -1;
            for (var k = 0; k < num; k++) {
                var dy = Math.abs(fy - isl[k].convertToWorldSpace(cc.p(0, 0)).y);
                if (bd < 0 || dy < bd) { bd = dy; best = k; }
            }
            return start + best;
        }
        // cuộn: vùng chạm của allislandsScrollArea; tk2d giữ percent của lần kéo trước (S.pct), SetFocus không đổi nó
        var box = area._hit, drag = null;
        p.scope.drag = {
            began: function (pt) {
                var lp = area.convertToNodeSpace(pt);
                if (!box || Math.abs(lp.x - box[0]) > box[2] / 2 || Math.abs(lp.y - box[1]) > box[3] / 2) return false;
                // OnStartScrolling
                if (cur >= start && cur <= end) {
                    var sd = MHLayout.find(isl[cur - start], 'smallDialog');
                    if (sd) sd.setVisible(true);
                    S.hid[cur - start] = false;
                }
                if (dlg) dlg.setVisible(false);
                cont.stopActionByTag(FOCUS_TAG);
                drag = { y: lp.y, c0: cont.getPositionY() - y0, on: false };
                return true;
            },
            moved: function (pt) {
                if (!drag) return;
                var md = area.convertToNodeSpace(pt).y - drag.y;
                if (!drag.on && Math.abs(md) > 2) drag.on = true;
                if (!drag.on) return;
                if (S.pct < 0 || S.pct > 1) md *= 0.5;
                var d = drag.c0 + md;
                if (d < 0) { d += d / VIS_M * -0.5; if (d > 0) d = 0; }
                else if (d > range) { d += (d - range) / VIS_M * -0.5; if (d < range) d = range; }
                var pc = range ? d / range : 0;
                if (pc !== S.pct) { S.pct = pc; cont.setPositionY(y0 + d); }
            },
            ended: function () {
                if (!drag) return;
                drag = null;
                focus(nearest(), false, 0.15);      // OnStopScrolling
            }
        };
        p.bind({
            OnCloseBtnClicked: function () { p.close(); },
            OnBattleBtnClicked: function () {
                if (cur > maxOpen) {
                    B.dialog(host, { text: 'Complete all lower levels to unlock this one.', ok: 'OK', layer: layer + 1 });
                    return;
                }
                if (P.hearts() < P.HEART_COST) { addHeart(host, true, layer + 1); return; }
                P.addHearts(-P.HEART_COST);
                if (host.startSurvival) host.startSurvival(cur);
            }
        });
        p.onBack = function () { p.close(); };
        focus(maxOpen, true);
        if (!P.tip(P.TIP_DAILY)) {
            P.setTip(P.TIP_DAILY, true);
            B.dialog(host, { text: 'A new Daily Challenge has started!', ok: 'Yeah', layer: layer + 1 });
        }
        return p;
    }

    return {
        on: on, off: off, trigger: trigger, reset: reset, onShow: onShow, whenClosed: whenClosed,
        heartChanged: function () { trigger(EV_HEART); }, zoneUnlocked: function () { trigger(EV_UNLOCK); },
        Island: Island, HeartBar: HeartBar, addHeart: addHeart, levelMap: levelMap, universalItem: universalItem,
        EV_UNLOCK: EV_UNLOCK, EV_HEART: EV_HEART
    };
})();
