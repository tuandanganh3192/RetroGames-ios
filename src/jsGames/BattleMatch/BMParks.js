// FILE: src/jsGames/BattleMatch/BMParks.js
/**
 * BMParks — National Park của Battle Match (bản sao Battle Match 3) trên tab BATTLE: đảo park (ParkIslandBehavior gốc,
 * StartScene HomeLayout/LevelListScrollArea/Buttons/ParkIsland) + nút báo park góc trên (AllParkNotiManager /
 * ParkNotiManager, HomeLayout/Layout/AllParkNotiManager) + đồ dùng chung cho hai popup park (BMParkPopups: ParkInfoPopup,
 * ParkUpgradePopup). Luật / số liệu nằm ở BMEconomy (parkUnlockedMax, parkDelay, parkState, parkCoin, parkOpen,
 * parkCollectCoin, enhanceStoneType, parkCollectStone, parkDeco, parkDecoReady, parkUpgradeCheck, parkUpgrade) và BMProfile
 * (park*); file này dựng hình + nối nút theo mã gốc decompiled/_global:
 *   ParkIslandBehavior  Start 0x2EF3DC (cityIndex 0, cityLocalPos, SetParkData(0), nghe sự kiện 15), SetParkData 0x2EF58C,
 *                       Update 0x2F06A8 (đồng hồ chờ thu, mỗi 1 s), OnApplicationFocus 0x2F0B00, OnReadyBtnClicked 0x2F0B18,
 *                       OnCollectBtnClicked 0x2F0DF8, OnCollectStoneBtnClicked 0x2F1414, mũi tên 0x2F18FC / 0x2F21B4,
 *                       ChangeNextCity 0x2F1904 (+ OnComplete 0x2F228C), OnParkIslandClicked 0x2F21C4.
 *   AllParkNotiManager  .ctor 0x2A80E4 (disBtwNoti 1,55 m), Start 0x2A817C (mẫu + 2 bản sao lùi sang trái, Init, nghe 15),
 *                       OnUpdateParkMonster / Init 0x2A84F8, IsParkRequireNotification 0x2A877C, OnNotiClicked 0x2A8940.
 *   ParkNotiManager     Init 0x2F2434 (quái park + một biểu tượng: chấm đỏ / mũi tên xanh / vàng), OnNotiClicked 0x2F2620.
 *   StarListManager     Init 0x41E0FC / 0x41E558, Update 0x41E6C8; StarManager.SetStar 0x41E47C.
 *   UniversalItem.Init 0x289610 (loại monsterQuest 7: lồng + quái, tỉ lệ theo sao tier).
 *
 * Giao diện cho tab Home (BMHomeTab gọi lúc dựng tab): var parks = BMParks.attach(homeTab, parkIslandRoot?) với homeTab =
 * {lobby (host BMLobby), node (HomeLayout)}; parkIslandRoot bỏ trống = node 'LevelListScrollArea/Buttons/ParkIsland'.
 * Trả {update(dt) (gọi MỖI khung: đồng hồ + chặn bấm 0,5 s theo Time.time), refresh() (sảnh refreshTop: vẽ lại im lặng),
 * onFocus() (không làm gì: gốc không vẽ lại khi đổi tab), appFocus() (= OnApplicationFocus; đảo tự nghe 'game_on_show'),
 * island, noti, cityIndex(), islandNode(), readyNode() / onReady() (Tut3: tay chỉ nút "ready", bấm = OnReadyBtnClicked),
 * cityNode() (Tut1: tay chỉ đảo), openInfo(park, layer, o) (Tut1: BMParkPopups.info(..., {hidden: true}))}.
 * Nút gắn vào host.scope (tầng sảnh) theo tên hàm onClick gốc TRONG cây ParkIsland / AllParkNotiManager: OnReadyBtnClicked,
 * OnCollectBtnClicked, OnCollectStoneBtnClicked, OnLeftArrowClicked, OnRightArrowClicked, OnParkIslandClicked,
 * OnNotiClicked — tab Home đừng bind các tên này trên cả HomeLayout (Safari zone cũng có OnLeft/RightArrowClicked, một nút
 * khác cũng tên OnCollectBtnClicked).
 *
 * Lỗi bản gốc đã SỬA (đánh số chung với BMParkPopups):
 *   1. Đồng hồ chờ thu "{0:D2}:{1:D2}" (đảo) và "collect in {0:D2}M {1:D2}s" (ParkInfo) lấy TimeSpan.Minutes / Seconds nên
 *      mất phần giờ khi chờ >= 60 phút (park 3 ở 5 sao, park 4-5 từ 4 sao, park 6-7 từ 3 sao; vd park 7 ở 3 sao chờ 75 phút
 *      hiện "15:00"): phút = TotalMinutes (cắt), giây giữ Seconds.
 *   2. (BMParkPopups) ParkInfoPopup mở sau khi nâng sao (adding1StarEffect) phát lại hiệu ứng "+1 sao" (và tụt một sao) ở MỌI
 *      lần SetParkData khi popup còn mở (hết giờ chờ, bấm thu, app quay lại): chỉ phát một lần lúc mở.
 *   3. ChangeNextCity: park cuối cho lật = maxByStar + 1 đọc vượt mảng (park 16) khi mở đủ 16 park; kẹp về park cuối. Không
 *      chạm tới được (park 15 cần 606 sao, game có 79 màn x 3 sao = 237) — chỉ để không ném lỗi.
 *   4. Đảo + nút báo chỉ vẽ lại ở sự kiện 15 (chỉ code park bắn) và OnApplicationFocus: quái park / decor nhận ngoài code
 *      park (rương, quà QUEST) không hiện tới lần nạp scene sau. Clone vẽ lại thêm ở refresh() (sảnh refreshTop sau mua / lên
 *      cấp...): chỉ phần có dữ liệu đổi, IM LẶNG (không phát tiếng OnDisable của tween), bỏ qua đảo lúc đang lật.
 * Giữ y gốc (không phải lỗi rõ hoặc không nhìn thấy): đảo luôn bắt đầu ở park 0 khi nạp scene (maxPark chỉ ghi, không đọc);
 * mũi tên lật tới park KHOÁ kế tiếp (maxByStar + 1) và bấm đảo khoá vẫn mở ParkInfo (UPGRADE / OPEN vẫn chạy); biểu tượng
 * nâng cấp (đảo, nút báo) hiện cả ở 5 sao nếu đủ decor dù nút UPGRADE ẩn; hết giờ chờ thì hiệu ứng nổ ở chỗ readyObj (đang
 * ẩn, cùng vị trí với collectInObj); SetParkData tắt rồi bật lại các ô trạng thái nên tween của nút đang hiện kêu sfx_click
 * (BMLayout tự phát như OnDisable gốc).
 */
var BMParks = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV;
    var WHITE = '#ffffffff';
    var MAX_STAR = 5;               // SetParkData: starList.Init(sao, 5); ParkInfo: nút UPGRADE khi sao < 5
    var CHANGE_DUR = 0.5;           // ParkIslandBehavior .ctor 0x2EF3C4: changeIslandDur (tween lật + chặn bấm lại), lastTimeChange -1
    var NOTI_N = 3;                 // AllParkNotiManager.Start: mẫu + 2 bản sao
    var NOTI_GAP = 155;             // AllParkNotiManager .ctor: disBtwNoti 1,55 m (bản sao i ở position - i x 1,55 m)
    var ISLAND_STAR_GAP = 37;       // MonoBehaviour ParkIsland/StarListManager: disBtwStar 0,37 m
    /**
     * z vẽ hiệu ứng của đảo (SkillButtonRecoverEffect, CollectEffect) trên host.stage: gốc sinh ở z thế giới của đảo - 1 / - 2,
     * tức trước đảo nhưng SAU thanh tab (-6, camera sảnh ở z 20), thanh trên (-12 / -13, host.topZ) và mọi popup.
     */
    var FX_Z = 10;
    // reskin: sao chưa đạt của trại là sao BẠC như mockup bm_m_ranch (map / trận giữ icon_starempty xám than)
    var STAR_ON = 'OfficialSpriteCollection2/icon_star', STAR_OFF = 'OfficialSpriteCollection2/rn_starempty';
    var FX_RECOVER = 'SkillBtnRecoverEffect';   // LevelDesignData.SkillButtonRecoverEffect (BMFxRef.ldd)
    // ParticleSystem đặt sẵn trong scene: đồng xu bay lên quanh khách tham quan (visitors bật = park đang mở)
    var FX_VISITORS = 'StartScene/HorizontalScrollableArea/Container/HomeLayout/LevelListScrollArea/Buttons/ParkIsland/' +
                      'parkIslandContent/CityIcon/visitors/2D_Recovery_01 (1)';
    var NOTI = { RED: 0, UPGRADE: 1, GOLD: 2, NONE: 3 };   // ParkNotiType (ENUMS)
    var NOTI_BTN = false;           // reskin: nút báo tròn góc trên ẩn, thay bằng chấm đỏ trên mũi tên đảo (Island.dots)
    var COLORS = BMData.design.colors;
    // đợt 3 (anh 06/11 "3 người đi dạo ló đầu quanh đảo + đồng xu to lơ lửng đè lên đảo"): khách + hạt xu của đảo sảnh tắt
    var VISITORS = false;
    var TITLE_TINT = false;         // reskin bắt thú: biển tên đảo kem (mockup), không tô eleIslandColor
    // đợt 2: quái trong lồng kính quest (frame_hatchdock3): cạnh lớn = CAGE_MON x bề ngang lồng, chân ở CAGE_FLOOR x cao lồng
    // (mặt trên đế vàng, đo trên ảnh lồng)
    var CAGE_MON = 0.7, CAGE_FLOOR = -0.3;

    // ------------------------------------------------------------------ màu / hình tk2d
    function rgba(c) {
        return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16),
                c.length >= 9 ? parseInt(c.substr(7, 2), 16) : 255];
    }
    /** Màu tk2d hiện tại của node (đặt lúc chạy, không thì màu prefab) lên hình của node. */
    function paint(node) {
        var v = node && node._vis;
        if (!v) return;
        var k = rgba(node._col || (node._def && node._def.col) || WHITE);
        v.setColor(cc.color(k[0], k[1], k[2]));
        v.setOpacity(k[3]);
    }
    /** tk2dBaseSprite.color = c ('#rrggbbaa'). */
    function color(node, c) {
        if (!node) return;
        node._col = c;
        paint(node);
    }
    /** tk2dBaseSprite.SetSprite: đổi hình, giữ tỉ lệ prefab (ss) và màu tk2d đang có; trong nhóm globalZ thì đóng dấu lại. */
    /** "<sprite=N>" -> "<icon=N>" (BMArt: icon to x1,5 canh giữa thân chữ). */
    function icon(t) { return String(t).replace(/<sprite=/g, '<icon='); }
    function sprite(node, name) {
        if (!node) return null;
        var d = node._def || {};
        if (node._vis) node._vis.removeFromParent(true);
        var s = BMArt.sprite(name, d.ss);
        node.addChild(s, 0);
        node._vis = s;
        node._spr = name;
        paint(node);
        L.restamp(s);
        return s;
    }
    /** Hình quái theo id (PokemonCollection, tên = monsterid.ToString()). */
    function mon(id) { return 'PokemonCollection/' + id; }
    /** Màu cùng rgb, alpha x 0,5 (StarListManager blinkColor2). */
    function half(c) {
        var a = Math.round(rgba(c)[3] * 0.5);
        return c.substr(0, 7) + (a < 16 ? '0' : '') + a.toString(16);
    }

    /**
     * UniversalItem.Init 0x289610 với UniversalItemData(monsterQuest 7, id): tắt itemSprite, monsterSprite (tokenItem),
     * monsterQuestCage; bật lồng, monsterQuest = hình quái, localScale theo GameTools.GetTierStar(MonsterData.TIER):
     * 2 -> 1,3; 1 -> 1,8; còn lại 1.
     */
    function questItem(node, id) {
        var sw = L.find(node, 'scaleWrapper');
        var is = L.find(sw, 'itemSprite'), tk = L.find(sw, 'tokenItem'), cage = L.find(sw, 'monsterQuestCage');
        if (is) is.setVisible(false);
        if (tk) tk.setVisible(false);
        if (!cage) return node;
        cage.setVisible(true);
        var mq = L.find(cage, 'monsterQuest'), m = BMData.monsters[id];
        var ts = BMRules.tierStar(m ? m.tier : 0), k = ts === 2 ? 1.3 : (ts === 1 ? 1.8 : 1);
        var s = sprite(mq, mon(id)), cd = cage._def || {}, cz = cd.sp ? BMArt.size(cd.sp) : null, css = cd.ss || [1, 1];
        if (!mq) return node;
        // đợt 2 (PLAN R4, anh 06/11 "reward bé"): gốc nhân 1,8 / 1,3 theo tier làm quái nhỏ tràn lồng (tới ~180 px trong lồng
        // ~100 px). Đặt theo PHẦN HÌNH THẬT: cạnh lớn <= CAGE_MON x bề ngang lồng, chân trên đế vàng (CAGE_FLOOR x cao lồng)
        if (s && cz && cz.w > 0 && BMArt.monPlace) {
            var cw = cz.w * css[0], ch = cz.h * css[1];
            mq.setScale(1);
            mq.setPosition(0, CAGE_FLOOR * ch);
            s.setPosition(0, 0);
            if (BMArt.monPlace(s, mon(id), CAGE_MON * cw, 0, CAGE_MON * cw)) return node;
        }
        mq.setScaleX(k);
        mq.setScaleY(k);
        return node;
    }

    // ------------------------------------------------------------------ StarListManager
    /** StarManager.SetStar 0x41E47C: starSprite (nút con Sprite0) màu TRẮNG (bỏ màu vàng prefab), icon_star / icon_starempty. */
    function starSprite(star) { return star ? L.find(star, 'Sprite0') : null; }
    function setStar(star, on) {
        var s = starSprite(star);
        if (!s) return;
        s._col = WHITE;
        sprite(s, on ? STAR_ON : STAR_OFF);
    }
    /**
     * StarListManager: sampleStar = StarManager con của node; AddStar 0x41DF64 = bản sao mẫu cùng cha (ObjectPool.Spawn).
     * init(n) = Init(n) 0x41E0FC: đủ n sao, MỌI sao xếp x = (i - (n - 1) / 2) x disBtwStar (y của mẫu), sao >= n tắt, n sao
     * đầu bật + SetStar(true). init3(cur, max, blink) = Init 0x41E558: init(max); blink -> sao cur - 1 nháy (màu 1 = màu sao
     * đó, màu 2 = alpha x 0,5); sao cur..max - 1 SetStar(false). update(dt) = Update 0x41E6C8: nháy thì countdown -= dt, < 0
     * thì nạp 0,25 s và đổi màu (khung đầu sang màu 1). dis = disBtwStar (px) của MonoBehaviour từng chỗ.
     */
    function StarList(node, dis) {
        this.node = node;
        this.dis = dis;
        this.list = [];
        var s = node ? L.find(node, 'StarManager') : null;
        if (s) this.list.push(s);
        this.y = s ? s.getPositionY() : 0;
        this.blink = false; this.cd = 0; this.on = false; this.last = 0;
        this.c1 = WHITE; this.c2 = half(WHITE);
    }
    StarList.prototype = {
        add: function (n) {
            var s = this.list[0];
            while (s && this.list.length < n) {
                var k = L.build(s._def, {});
                this.node.addChild(k, L.zOrder(s._def));
                L.restamp(k);
                this.list.push(k);
            }
        },
        init: function (n) {
            var i, x = (n - 1) * this.dis * -0.5;
            this.blink = false;
            this.add(n);
            for (i = 0; i < this.list.length; i++) { this.list[i].setPosition(x, this.y); x += this.dis; }
            for (i = n; i < this.list.length; i++) this.list[i].setVisible(false);
            for (i = 0; i < n && i < this.list.length; i++) { this.list[i].setVisible(true); setStar(this.list[i], true); }
        },
        init3: function (cur, max, blink) {
            this.init(max);
            this.blink = !!blink;
            if (this.blink) {
                this.last = cur - 1;
                var s = starSprite(this.list[this.last]);
                this.c1 = (s && s._col) || WHITE;
                this.c2 = half(this.c1);
            }
            for (var i = Math.max(0, cur); i < max && i < this.list.length; i++) setStar(this.list[i], false);
        },
        /** Số sao đang bật (SetStar true) trong các sao đang hiện. */
        count: function () {
            var n = 0;
            for (var i = 0; i < this.list.length; i++) {
                var s = starSprite(this.list[i]);
                if (this.list[i].isVisible() && s && s._spr === STAR_ON) n++;
            }
            return n;
        },
        update: function (dt) {
            if (!this.blink) return;
            this.cd -= dt;
            if (!(this.cd < 0)) return;
            this.cd = 0.25;
            this.on = !this.on;
            color(starSprite(this.list[this.last]), this.on ? this.c1 : this.c2);
        }
    };

    // ------------------------------------------------------------------ toạ độ, hiệu ứng, tiếng, giờ
    /** Gốc toạ độ của node (+ dời dx, dy px THẾ GIỚI = px stage: camera tk2d ở gốc stage) trên host.stage. */
    function stagePos(host, node, dx, dy) {
        var p = host.stage.convertToNodeSpace(node.convertToWorldSpace(cc.p(0, 0)));
        return cc.p(p.x + (dx || 0), p.y + (dy || 0));
    }
    /** Tỉ lệ ngang cộng dồn của node tới stage (đổi dời px thế giới sang px cục bộ). */
    function scaleX(node, stage) {
        var s = 1;
        for (var n = node; n && n !== stage; n = n.getParent()) s *= n.getScaleX() || 1;
        return s;
    }
    function scaleY(node, stage) {
        var s = 1;
        for (var n = node; n && n !== stage; n = n.getParent()) s *= n.getScaleY() || 1;
        return s;
    }
    /** ObjectPool.Spawn(SkillButtonRecoverEffect, node.position - (0, 0, 1)) trên stage ở z vẽ z. */
    function fx(host, node, z) {
        if (!node || typeof BMParticle === 'undefined') return null;
        var p = stagePos(host, node);
        return BMParticle.play(FX_RECOVER, host.stage, p.x, p.y, { z: z });
    }
    function fxAt(host, x, y, z) {
        return typeof BMParticle === 'undefined' ? null : BMParticle.play(FX_RECOVER, host.stage, x, y, { z: z });
    }
    function sound(name) { if (typeof BMSound !== 'undefined') BMSound.play(name); }
    /** "{0:D2}". */
    function d2(n) { n = Math.floor(n); return n < 10 ? '0' + n : String(n); }
    /** TimeSpan còn lại ms (> 0) -> [phút, giây]. Gốc: Minutes (bỏ giờ) / Seconds; SỬA 1: phút = TotalMinutes cắt. */
    function mmss(ms) { return [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60]; }
    /** Vị trí px stage của thanh trên kind (GameTools.coinBarPos / xpBarPos / heartBarPos). */
    function bar(host, kind) { return host.barPos ? host.barPos(kind) : cc.p(0, 0); }

    // ------------------------------------------------------------------ đảo park
    function Island(host, root) {
        var self = this, f = function (p) { return L.find(root, p); };
        this.host = host;
        this.root = root;
        this.dialog = f('dialog');
        this.toOpen = f('dialog/to open obj');
        this.ready = f('dialog/ready obj');
        this.colIn = f('dialog/collect in obj');
        this.colNow = f('dialog/collect now obj');
        this.colStone = f('dialog/collect stone obj');
        this.lock = f('dialog/locked obj');
        this.toOpenText = f('dialog/to open obj/reqQuantity text');
        this.readyText = f('dialog/ready obj/readyquantity text');
        this.timeText = f('dialog/collect in obj/time text');
        this.coinText = f('dialog/collect now obj/coinquantity text');
        this.lockText = f('dialog/locked obj/unlock require text');
        this.stoneText = f('dialog/collect stone obj/stonequantity text');
        this.toOpenMon = f('dialog/to open obj/UniversalItem');
        this.readyMon = f('dialog/ready obj/UniversalItem');
        this.city = f('parkIslandContent/CityIcon');
        this.boss = f('parkIslandContent/CityIcon/boss');
        this.front = f('parkIslandContent/islandTitleFrame/frameMapFront');
        this.back = f('parkIslandContent/islandTitleFrame');
        this.title = f('parkIslandContent/islandTitleFrame/zoneName');
        this.visitors = f('parkIslandContent/CityIcon/visitors');
        this.upgradeable = f('parkIslandContent/CityIcon/upgradeable');
        this.next = f('parkIslandContent/nextCityIcon');
        this.nextMon = f('parkIslandContent/nextCityIcon/boss (1)');
        this.vfxNode = f('parkIslandContent/CityIcon/visitors/2D_Recovery_01 (1)');
        this.stars = new StarList(f('StarListManager'), ISLAND_STAR_GAP);
        // Start: cityLocalPos = vị trí cityIcon, cityIndex 0
        this.cityPos = this.city ? cc.p(this.city.getPositionX(), this.city.getPositionY()) : cc.p(0, 0);
        this.idx = 0;
        this.wait = false; this.cd = 0; this.start = 0; this.delay = 0;
        this.t = 0;                 // Time.time (cộng dt của update)
        this.lastChange = -1;       // lastTimeChange
        this.busy = false;          // đang lật đảo (tween ChangeNextCity chưa xong)
        this.vfx = null;
        this.noti = null;
        var sc = host.scope;
        if (sc) {
            sc.bind(root, {
                OnReadyBtnClicked: function () { self.onReady(); },
                OnCollectBtnClicked: function () { self.onCollect(); },
                OnCollectStoneBtnClicked: function () { self.onCollectStone(); },
                OnLeftArrowClicked: function () { self.change(-1); },
                OnRightArrowClicked: function () { self.change(1); },
                OnParkIslandClicked: function () { self.onIsland(); }
            });
            // reskin (anh 03/11: "ấn mũi tên trái phải ở monster ranch hay bị vào gui"): vùng chạm đảo (CityIcon 428 x 561
            // x1,239) đè hai mũi tên và đăng ký sau -> mũi tên xét trước
            this.arrows = [f('leftArrow'), f('rightArrow')];
            this.arrows.forEach(function (n) { sc.topmost(n); });
        }
        this.set(0);
        // GameEventCenter 15 (UpdateParkMonster): SetParkData(cityIndex)
        B.on(EV.UPDATE_PARK, function () { self.set(self.idx); }, host);
    }
    Island.prototype = {
        /** SetParkData 0x2EF58C. */
        set: function (i) {
            var D = BMData, P = BMProfile, E = BMEconomy, PS = E.PARK_STATE, T = B.ITEM_TEXT, k = D.parks[i];
            var self = this;
            if (!k) return;
            this._sig = this.sig(i);
            this.idx = i;
            this.dots();
            if (this.dialog) this.dialog.setVisible(true);
            [this.toOpen, this.ready, this.colIn, this.colNow, this.colStone, this.lock, this.visitors, this.upgradeable]
                .forEach(function (n) { if (n) n.setVisible(false); });
            this.vis(false);
            this.wait = false;
            var max = E.parkUnlockedMax(), c = max < i ? COLORS.lockedColor : WHITE, ic = COLORS.eleIslandColor[D.match[k.mon].ele];
            color(this.city, c);
            color(this.boss, c);
            sprite(this.boss, mon(k.mon));
            // reskin bắt thú: biển tên kem như mockup, không tô màu hệ (eleIslandColor) như khung nâu gốc
            if (TITLE_TINT) { color(this.front, ic); color(this.back, ic); }
            // reskin: "<TÊN> RANCH" một dòng như mockup bm_m_lobby (tên dài tự xuống dòng, chữ co theo biển)
            L.setText(this.title, D.monsters[k.mon].name + ' RANCH');
            this.stars.init3(P.parkStar(i), MAX_STAR, false);
            if (max < i) {
                // khoá: "{0}<size=75%>{1} {2}/{3}" (itemToText 31 / 32, tổng sao, starrequire)
                if (this.lock) this.lock.setVisible(true);
                L.setText(this.lockText, T[31] + '<size=75%>' + T[32] + ' ' + P.totalStars() + '/' + k.star);
                return;
            }
            if (E.parkDecoReady(i) && this.upgradeable) this.upgradeable.setVisible(true);
            var star = P.parkStar(i);
            switch (E.parkState(i)) {
            case PS.WAIT_COIN:
                this.delay = E.parkDelay(i);
                this.start = P.parkCollectTime(i);
                this.wait = true;
                if (this.colIn) this.colIn.setVisible(true);
                this.cd = 0;
                if (this.visitors) this.visitors.setVisible(VISITORS);
                this.vis(VISITORS);
                break;
            case PS.COLLECT_COIN:
                if (this.colNow) this.colNow.setVisible(true);
                // đợt 2: nút một dòng (PLAN R2); đợt 3: icon xu TO trong chữ (<icon>, BMArt) như mockup m3_lobby_states
                L.setText(this.coinText, 'COLLECT ' + icon(T[20]) + ' ' + E.parkCoin(i));
                break;
            case PS.COLLECT_STONE:
                // gốc "{2}x <size={0}%>{1}</size>" (đá cấp 2 220 %: hình đá cao hơn nút); đợt 2: "COLLECT <đá> xN" một dòng,
                // icon đá theo cỡ chữ
                if (this.colStone) this.colStone.setVisible(true);
                L.setText(this.stoneText, 'COLLECT ' + icon(T[E.enhanceStoneType(k.stone)]) + ' x' + star);
                break;
            case PS.NOT_ENOUGH_MONSTER:
                if (this.toOpen) this.toOpen.setVisible(true);
                // đợt 3: nút teal lồng quái + "TO OPEN a/b" (không còn số trơn)
                L.setText(this.toOpenText, 'TO OPEN ' + P.parkMonsters(i) + '/' + P.parkMonsterReq(star));
                questItem(this.toOpenMon, k.mon);
                break;
            case PS.READY_TO_OPEN:
                if (this.ready) this.ready.setVisible(true);
                L.setText(this.readyText, 'READY ' + P.parkMonsters(i) + '/' + P.parkMonsterReq(star));
                questItem(this.readyMon, k.mon);
                break;
            }
            return self;
        },
        /** Chấm đỏ trên mũi tên (dotL / dotR, bm_layout.py RESKIN_ADD): còn park cần báo ở phía đó (Noti.pick). */
        dots: function () {
            var ps = (this.noti && this.noti.parks) || [], i = this.idx, l = false, r = false;
            for (var k = 0; k < ps.length; k++) { if (ps[k] < i) l = true; if (ps[k] > i) r = true; }
            var dl = L.find(this.root, 'dotL'), dr = L.find(this.root, 'dotR');
            if (dl) dl.setVisible(l);
            if (dr) dr.setVisible(r);
        },
        /** Dữ liệu SetParkData đọc (SỬA 4: refresh() chỉ vẽ lại khi đổi). */
        sig: function (i) {
            var E = BMEconomy, P = BMProfile;
            return [i, E.parkUnlockedMax(), P.parkRaw(i), P.totalStars(), E.parkDecoReady(i), E.parkState(i)].join(',');
        },
        /**
         * Hạt đồng xu của visitors (ParticleSystem playOnAwake: tắt GameObject là dừng + xoá hạt, bật lại thì phát từ đầu).
         * Đảo là nhóm globalZ (NodeGrid) nên hạt dựng ở node CHA của đảo, ngay trên đảo (gốc: z -1 so với đảo, trước gần hết
         * đảo); vị trí theo node 2D_Recovery_01 (1) lúc bật (visitors tắt suốt lúc lật đảo).
         */
        vis: function (on) {
            if (this.vfx) { if (this.vfx.stop) this.vfx.stop(); this.vfx = null; }
            var par = this.root.getParent();
            if (!on || !par || !this.vfxNode || typeof BMParticle === 'undefined') return;
            var p = par.convertToNodeSpace(this.vfxNode.convertToWorldSpace(cc.p(0, 0)));
            this.vfx = BMParticle.play(FX_VISITORS, par, p.x, p.y, { z: L.zOrder(this.root._def) + 1 });
        },
        /** Update 0x2F06A8: chờ thu -> countdown -= dt, <= 0 thì nạp 1 s, hết giờ (TotalMinutes <= 0) hay ghi "MM:SS". */
        update: function (dt) {
            this.t += dt;
            if (!this.wait) return;
            this.cd -= dt;
            if (this.cd > 0) return;
            this.cd = 1;
            var ms = this.start + this.delay * 60000 - BMProfile.now();
            if (ms <= 0) {
                fx(this.host, this.ready, FX_Z);
                sound('sfx_skill_ready');
                B.trigger(EV.UPDATE_PARK);
            } else {
                var t = mmss(ms);
                L.setText(this.timeText, d2(t[0]) + ':' + d2(t[1]));
            }
        },
        /** OnReadyBtnClicked 0x2F0B18: hiệu ứng ở readyObj, sfx_skill_ready, mở park (BMEconomy.parkOpen), sự kiện 15. */
        onReady: function () {
            fx(this.host, this.ready, FX_Z);
            sound('sfx_skill_ready');
            BMEconomy.parkOpen(this.idx);
            B.trigger(EV.UPDATE_PARK);
        },
        /**
         * OnCollectBtnClicked 0x2F0DF8: hiệu ứng ở collectNowObj, sfx_buy_gem, +expreward EXP, +vàng (BMEconomy.parkCollectCoin),
         * CollectEffect EXP (5 bản, toả 0,8 m) từ đảo - (1 m, 0) về thanh EXP và vàng (7 bản, 0,8 m) từ đảo + (1 m, 0) về
         * thanh vàng, sự kiện 15. EXP đủ mốc thì CollectEffect mở XpLevelupPopup khi bay xong (BMPopups.collect).
         */
        onCollect: function () {
            var host = this.host;
            fx(host, this.colNow, FX_Z);
            sound('sfx_buy_gem');
            var r = BMEconomy.parkCollectCoin(this.idx);
            if (r) {
                var e = stagePos(host, this.root, -100, 0), g = stagePos(host, this.root, 100, 0);
                B.collect(host, { x: e.x, y: e.y, to: 'exp', q: r.exp, n: 5, r: 80, type: 19, z: FX_Z });
                B.collect(host, { x: g.x, y: g.y, to: 'gold', q: r.gold, n: 7, r: 80, type: 20, z: FX_Z });
            }
            B.trigger(EV.UPDATE_PARK);
        },
        /**
         * OnCollectStoneBtnClicked 0x2F1414: hiệu ứng ở readyObj, sfx_skill_ready, +sao viên đá (BMEconomy.parkCollectStone),
         * CollectEffect (sao bản, toả 0,6 m) từ đảo + (0, -1,5 m) bay lên heartBarPos + (0, 4 m) (ra khỏi màn), sự kiện 15.
         */
        onCollectStone: function () {
            var host = this.host;
            fx(host, this.ready, FX_Z);
            sound('sfx_skill_ready');
            var r = BMEconomy.parkCollectStone(this.idx);
            if (r) {
                var s = stagePos(host, this.root, 0, -150), h = bar(host, 'heart');
                B.collect(host, { x: s.x, y: s.y, tx: h.x, ty: h.y + 400, q: r.qty, n: r.qty, r: 60, type: r.type, z: FX_Z });
            }
            B.trigger(EV.UPDATE_PARK);
        },
        /** OnParkIslandClicked 0x2F21C4: ParkInfoPopup(cityIndex, tầng 2, không hiệu ứng thêm sao) — kể cả park đang khoá. */
        onIsland: function () { return BMParkPopups.info(this.host, this.idx, 2, {}); },
        /**
         * ChangeNextCity 0x2F1904 (mũi tên ±1, nút báo: park - cityIndex): chỉ khi Time.time - lastTimeChange >= 0,5.
         * dir 0: hiệu ứng ở cityIcon. Không thì park kế (vòng trong [0, maxByStar + 1]: thấy cả park khoá kế tiếp), tắt
         * visitors / upgradeable / dialog, bật nextCityIcon (màu khoá nếu park > maxByStar, hình quái park), nextCityIcon từ
         * cityLocalPos + (dấu x screenWidth, 0) DOLocalMove về cityLocalPos, cityIcon DOLocalMove sang cityLocalPos - (dấu x
         * screenWidth, 0) (0,5 s, OutQuad mặc định DOTween); xong (0x2F228C): park > maxPark cũ thì ghi maxPark, tắt
         * nextCityIcon, cityIcon về chỗ, cityIndex = park, SetParkData. screenWidth là dời CỤC BỘ (cha thu 0,7).
         */
        change: function (dir) {
            if (!(CHANGE_DUR <= this.t - this.lastChange)) return;
            this.lastChange = this.t;
            if (dir === 0) { fx(this.host, this.city, FX_Z); return; }
            var D = BMData, P = BMProfile, E = BMEconomy, self = this, n = D.parks.length;
            var old = P.maxPark(), max = E.parkUnlockedMax(), last = max < n ? max + 1 : max;
            if (last > n - 1) last = n - 1;     // SỬA 3
            var next = this.idx + dir;
            if (next < 0) next = next + last + 1;
            if (last < next) next = next - last - 1;
            next = Math.max(0, Math.min(last, next));
            var sg = dir >= 1 ? 1 : -1, sw = this.host.SW || (this.host.hx ? this.host.hx * 2 : 1080), cp = this.cityPos;
            if (this.visitors) this.visitors.setVisible(false);
            this.vis(false);
            if (this.upgradeable) this.upgradeable.setVisible(false);
            if (this.dialog) this.dialog.setVisible(false);
            if (this.next) this.next.setVisible(true);
            var c = max < next ? COLORS.lockedColor : WHITE;
            color(this.next, c);
            color(this.nextMon, c);
            sprite(this.nextMon, mon(D.parks[next].mon));
            this.busy = true;
            if (this.next) {
                this.next.stopAllActions();
                this.next.setPosition(cp.x + sg * sw, cp.y);
                this.next.runAction(cc.moveTo(CHANGE_DUR, cp.x, cp.y).easing(cc.easeQuadraticActionOut()));
            }
            if (!this.city) { this.done(old, next); return; }
            this.city.runAction(cc.sequence(cc.moveTo(CHANGE_DUR, cp.x - sg * sw, cp.y).easing(cc.easeQuadraticActionOut()),
                                            cc.callFunc(function () { self.done(old, next); })));
        },
        done: function (old, next) {
            if (old < next) BMProfile.setMaxPark(next);
            if (this.next) this.next.setVisible(false);
            if (this.city) this.city.setPosition(this.cityPos.x, this.cityPos.y);
            this.idx = next;
            this.busy = false;
            this.set(next);
        }
    };

    // ------------------------------------------------------------------ nút báo park (góc trên tab Home)
    function Noti(host, island, mgr) {
        var self = this, sample = L.find(mgr, 'parkNoti');
        this.host = host;
        this.island = island;
        island.noti = this;         // Island.dots đọc danh sách park cần báo ngay từ init() đầu
        this.list = [];
        if (!sample) return;
        this.list.push(sample);
        // Start: bản sao i (1, 2) cùng cha, position = mẫu - (i x disBtwNoti, 0, 0)
        for (var i = 1; i < NOTI_N; i++) {
            var k = L.build(sample._def, {});
            k.setPosition(sample.getPositionX() - i * NOTI_GAP, sample.getPositionY());
            mgr.addChild(k, L.zOrder(sample._def));
            this.list.push(k);
        }
        this.list.forEach(function (n) {
            n._park = 0;
            // nút HUD ngoài vùng cuộn bản đồ: kéo từ nút không thành cuộn
            if (host.scope) host.scope.on(n, function () { self.click(n._park); }, { fixed: true });
        });
        this.init();
        B.on(EV.UPDATE_PARK, function () { self.init(); }, host);
    }
    Noti.prototype = {
        /** IsParkRequireNotification 0x2A877C. */
        type: function (p) {
            var E = BMEconomy, PS = E.PARK_STATE, s = E.parkState(p);
            if (s === PS.COLLECT_STONE || s === PS.READY_TO_OPEN) return NOTI.RED;
            if (s === PS.COLLECT_COIN) return NOTI.GOLD;
            if (E.parkDecoReady(p)) return NOTI.UPGRADE;
            var tot = BMProfile.totalStars(), req = BMData.parks[p].star;
            if (tot < req) return NOTI.NONE;
            return req + 3 <= tot ? NOTI.NONE : NOTI.RED;     // park vừa mở (dưới 3 sao quá mốc): chấm đỏ
        },
        /** Danh sách [park, loại] các nút sẽ hiện: từ maxByStar lùi về 0, tối đa số nút. */
        pick: function () {
            var out = [], p = BMEconomy.parkUnlockedMax(), t;
            if (p >= 0) {
                do {
                    t = this.type(p);
                    if (t !== NOTI.NONE) out.push([p, t]);
                } while (out.length < this.list.length && p-- > 0);
            }
            return out;
        },
        /**
         * Init / OnUpdateParkMonster: park cần báo lấp lần lượt các nút; nút thừa tắt. Reskin (anh 03/11: "nút ranch tròn ko
         * hiểu là gì"): NOTI_BTN false = không hiện nút tròn, đảo bật chấm đỏ trên mũi tên trỏ về phía park cần báo.
         */
        init: function () {
            var a = this.pick(), idx;
            this._sig = JSON.stringify(a);
            this.parks = a.map(function (r) { return r[0]; });
            for (idx = 0; idx < a.length; idx++) {
                this.list[idx].setVisible(NOTI_BTN);
                this.set(this.list[idx], a[idx][0], a[idx][1]);
            }
            for (; idx < this.list.length; idx++) this.list[idx].setVisible(false);
            this.island.dots();
        },
        sig: function () { return JSON.stringify(this.pick()); },
        /** ParkNotiManager.Init 0x2F2434: hình quái park, tắt 3 biểu tượng, bật một theo loại (vàng 2 / nâng 1 / đỏ 0). */
        set: function (n, p, t) {
            n._park = p;
            n._noti = t;
            sprite(L.find(n, 'parkMonsterSprite'), mon(BMData.parks[p].mon));
            var red = L.find(n, 'notiTypes/notiIcon'), upg = L.find(n, 'notiTypes/upgradeIcon'), gold = L.find(n, 'notiTypes/coinIcon');
            [red, upg, gold].forEach(function (k) { if (k) k.setVisible(false); });
            var on = t === NOTI.GOLD ? gold : (t === NOTI.UPGRADE ? upg : (t === NOTI.RED ? red : null));
            if (on) on.setVisible(true);
        },
        /** OnNotiClicked 0x2F2620 -> AllParkNotiManager.OnNotiClicked 0x2A8940: ChangeNextCity(park - cityIndex). */
        click: function (p) { this.island.change(p - this.island.idx); }
    };

    // ------------------------------------------------------------------ gắn vào tab Home
    /**
     * Dựng logic park trên cây HomeLayout đã có (tab Home gọi lúc dựng tab). tab = {lobby, node}; root = node ParkIsland
     * (bỏ trống thì tìm trong tab.node). Nút báo tìm ở tab.node 'Layout/AllParkNotiManager'.
     */
    function attach(tab, root) {
        var host = tab.lobby;
        root = root || (tab.node ? L.find(tab.node, 'LevelListScrollArea/Buttons/ParkIsland') : null);
        if (!host || !root) { cc.log('BMParks.attach: thieu sanh / ParkIsland'); return null; }
        var isl = new Island(host, root);
        var mgr = tab.node ? L.find(tab.node, 'Layout/AllParkNotiManager') : null;
        var noti = mgr ? new Noti(host, isl, mgr) : null;
        isl.noti = noti;
        var api = {
            island: isl,
            noti: noti,
            update: function (dt) { isl.update(dt); },
            /**
             * SỬA 4: sảnh refreshTop -> vẽ lại IM LẶNG phần nào có dữ liệu đổi (không thì hạt visitors chạy lại từ đầu mỗi lần);
             * đang lật đảo thì để tween xong tự SetParkData.
             */
            refresh: function () {
                L.quiet(function () {
                    if (!isl.busy && isl.sig(isl.idx) !== isl._sig) isl.set(isl.idx);
                    if (noti && noti.sig() !== noti._sig) noti.init();
                });
            },
            onFocus: function () {},
            /** OnApplicationFocus(true) 0x2F0B00: SetParkData(cityIndex) (AllParkNotiManager không có). */
            appFocus: function () { isl.set(isl.idx); },
            cityIndex: function () { return isl.idx; },
            islandNode: function () { return root; },
            cityNode: function () { return isl.city; },
            readyNode: function () { return isl.ready; },
            onReady: function () { isl.onReady(); },
            openInfo: function (park, layer, o) { return BMParkPopups.info(host, park, layer, o); }
        };
        // OnApplicationFocus: nghe 'game_on_show' như sảnh, gắn vào node đảo (gỡ cùng node)
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_show', callback: function () { api.appFocus(); }
        }), root);
        return api;
    }

    return {
        TITLE_TINT: TITLE_TINT,
        attach: attach,
        NOTI: NOTI, NOTI_BTN: NOTI_BTN, MAX_STAR: MAX_STAR, CHANGE_DUR: CHANGE_DUR, NOTI_GAP: NOTI_GAP, FX_Z: FX_Z,
        FX_RECOVER: FX_RECOVER, FX_VISITORS: FX_VISITORS, STAR_ON: STAR_ON, STAR_OFF: STAR_OFF,
        // dùng chung với BMParkPopups
        util: {
            rgba: rgba, color: color, sprite: sprite, mon: mon, half: half, questItem: questItem, StarList: StarList,
            starSprite: starSprite, stagePos: stagePos, scaleX: scaleX, scaleY: scaleY, fx: fx, fxAt: fxAt, sound: sound,
            d2: d2, mmss: mmss, bar: bar, WHITE: WHITE, MAX_STAR: MAX_STAR, STAR_ON: STAR_ON, STAR_OFF: STAR_OFF
        },
        Island: Island, Noti: Noti
    };
})();
