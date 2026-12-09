// FILE: src/jsGames/BattleMatch/BMParkPopups.js
/**
 * BMParkPopups — hai popup National Park của Battle Match (bản sao Battle Match 3), dựng từ prefab gốc (BMLayoutData
 * 'parkinfopopup', 'parkupgradepopup') theo mã gốc decompiled/_global:
 *   info(host, park, layer, o)   ParkInfoPopupManager: Init 0x2EC5C0 (EssentialInit KHÔNG hiệu ứng: hiện / gỡ tức thì),
 *                                SetParkData 0x2EC6C0 (+ AnonStorey0.m__0 0x2EF364), Setup2buttons 0x2EDC00, Update
 *                                0x2EE008, OnApplicationFocus 0x2EE544, OnUpgradeBtnClicked 0x2EE550, OnCollectBtnClicked
 *                                0x2EE600; ParkObjectBehavior (Start 0x2F2678, Init 0x2EDD8C, Update 0x2F26C8) cho 3 quái
 *                                park + 4 khách đi qua lại. Mở từ đảo (OnParkIslandClicked: tầng 2), ParkUpgradePopup (đóng /
 *                                nâng xong: cùng tầng, nâng xong thì adding1StarEffect) và Tut1 (tầng 3, o.hidden).
 *                                o = {adding1StarEffect, hidden}. Trả popup (BMLayout.Popup) + p.reveal() (Tut1 cho hiện).
 *   upgrade(host, park, layer)   SignalManager.OpenParkUpgradePopup (ParkUpgradePopup.Init 0x2F28E4 nội tuyến):
 *                                OnUpgradeBtnClicked 0x2F37EC, OnCloseBtnClicked 0x2F36EC.
 * Số liệu / luật ở BMEconomy (parkDelay, parkState, parkDeco, parkUpgrade...) và BMProfile (park*). Đồ dùng chung (tô màu
 * tk2d, StarListManager, UniversalItem quái quest, hiệu ứng, giờ) ở BMParks.util — file này nạp SAU BMParks.js.
 *
 * Lỗi bản gốc đã SỬA (đánh số chung với BMParks):
 *   1. (cả ở đây) "collect in {0:D2}M {1:D2}s" lấy TimeSpan.Minutes nên mất phần giờ khi chờ >= 60 phút: phút = TotalMinutes.
 *   2. ParkInfoPopup mở với adding1StarEffect (vừa nâng sao) phát lại "+1 sao" và tụt một sao ở MỌI lần SetParkData khi
 *      popup còn mở (hết giờ chờ, bấm thu, app quay lại) vì cờ nằm trong popupData: chỉ phát lần đầu.
 * Giữ y gốc: ParkInfo tính tiền chờ / nút thu theo coinreward x sao, KHÔNG cộng bonusCoin (bấm thu thì vẫn nhận cả bonus
 * như đảo; bonus luôn 0 vì không ai cộng); thu đá trong popup kêu sfx_buy_gem (đảo kêu sfx_skill_ready); nút thu ở trạng thái
 * thiếu quái giữ colBtnState cũ (nút đang ẩn nên không bấm được); park đang khoá vẫn mở được ParkInfo, nút OPEN / UPGRADE
 * vẫn chạy; ParkUpgradePopup tính đủ decor (haveEnoughDecoReq) một lần lúc mở; visitors trong ParkUpgradePopup để tắt
 * như prefab. Phím back: ParkInfo = đóng (như nút X ClosePopup), ParkUpgrade = OnCloseBtnClicked (đóng rồi mở lại ParkInfo).
 */
var BMParkPopups = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV, U = BMParks.util;
    var WHITE = U.WHITE, MAX_STAR = U.MAX_STAR;
    // GameTools.elementText (.cctor 0x34D9B0) theo MatchMonsterData.ELETYPE
    var ELEMENT_TEXT = ['NORMAL', 'FIRE', 'WATER', 'ELECTRIC', 'GRASS', 'FLY', 'LIGHT', 'GROUND', 'DARK'];
    // GameTools.tierInfoDictionary[tier].radiusByTier (DatabaseCenter: D 0,95 / C 1,05 / B 1,45 / A A+ S S+ 1,7 m)
    var TIER_RADIUS = [0.95, 1.05, 1.45, 1.7, 1.7, 1.7, 1.7];
    var INFO_STAR_GAP = 49;         // MonoBehaviour ParkInfoPopup Park Title/StarListManager: disBtwStar 0,49 m
    var UPGRADE_STAR_GAP = 37;      // ParkUpgradePopup StarListManager (1): disBtwStar 0,37 m
    var COLLECTS_PER_STONE = 5;     // SetParkData: "{0}/{1}" (số lần thu, 5), stoneBar localScale.x = số lần / 5
    // đợt 3: nút thu có icon cổng bên trái -> chữ OPEN RANCH dời phải
    var GATE_DX = 54;
    /** "<sprite=N>" -> "<icon=N>" (BMArt: icon to x1,5 canh giữa thân chữ). */
    function icon(t) { return String(t).replace(/<sprite=/g, '<icon='); }
    /**
     * Đợt 3 (anh 06/11: dòng "Catch missing monsters..." đứng nguyên ở mọi trạng thái): mô tả theo trạng thái trại
     * (mockup m3_ranch_a..d). miss = số quái còn thiếu (parkMonsterReq - đang có), name = tên quái trại.
     */
    function descText(ps, miss, name) {
        var PS = BMEconomy.PARK_STATE;
        if (ps === PS.NOT_ENOUGH_MONSTER) return 'Catch ' + miss + ' more ' + name + ' in battles to open this ranch!';
        if (ps === PS.READY_TO_OPEN) return 'You have enough monsters! Open the ranch to start earning coins.';
        if (ps === PS.WAIT_COIN) return 'The ranch is working! Coins pile up until the timer ends.';
        if (ps === PS.COLLECT_COIN) return 'Coins are ready! Collect them now.';
        if (ps === PS.COLLECT_STONE) return 'Enhance stones are ready! Collect them now.';
        return '';
    }
    /** ParkObjectBehavior (MonoBehaviour prefab): minX, maxX (m thế giới -> px stage), spd (m/s -> px/s). */
    var WALK = { mon: [-400, 400, 65], person: [-700, 700, 45] };
    var RANCH_MON_K = 1.9;          // reskin: quái đi trong trại to hơn gốc (xem walkerInit)
    // bóng đổ elip dưới quái (đợt 2 06/11: frame_monster_tier đã thành huy hiệu linh vật, không dùng làm bóng nữa)
    var SHADOW = 'OfficialSpriteCollection2/bt_shadow';
    // reskin trại khoá (mockup bm_m_rlock): bóng quái cạnh lớn MYST_BIG (rộng <= MYST_W), huy hiệu "?" tâm >= MYST_BADGE[0],
    // cách đỉnh bóng MYST_BADGE[1]; dấu "?" tím bay lên MYST_Q_UP px trong MYST_Q_DUR s rồi nghỉ, 3 dấu lệch pha 0,8 s
    var MYST_BIG = 285, MYST_W = 300, MYST_BADGE = [300, 95], MYST_Q_UP = 46, MYST_Q_DUR = 1.6;
    var MYST_Q = ['mystQ0', 'mystQ1', 'mystQ2'], MYST_SPARK = ['mystSpark0', 'mystSpark1', 'mystSpark2', 'mystSpark3', 'mystSpark4'];
    var FX_VISITORS = 'parkinfopopup/ParkInfoPopup/layout/lowerTab/visitors (1)/2D_Recovery_01 (1)';
    var DECO_MSG = 'Collect RANCH DECO in battles or chests to upgrade!';
    var BTN = { WAIT: 0, COIN: 1, STONE: 2, OPEN: 3 };      // ParkInfoPopupManager.CollectButtonState
    var MONS = ['monsterWrapper', 'monsterWrapper (1)', 'monsterWrapper (2)'];
    var PERSONS = ['person', 'person (1)', 'person (2)', 'person (3)'];
    var COLORS = BMData.design.colors;
    // đợt 2 (06/11, PLAN fb0611b R3): popup nâng cấp 4 hàng trước -> sau theo luật thật (BMEconomy.parkStats); icon trong ô
    // tròn rn_slot cạnh lớn UPG_ICON px; decor cạnh lớn UPG_DECO px
    var UPG_ICON = 80, UPG_DECO = 112;      // đợt 3 (mockup m3_rupg): ô tròn hàng 103 px, ô decor 167 px
    var UPG_ROWS = ['Coins per collect', 'Stones per 5 collects', 'Monsters to open', 'Collect time'];
    var UPG_CLOCK = 'OfficialBackgroundCollection2/icon_time';

    // ------------------------------------------------------------------ ParkObjectBehavior
    /**
     * Start: dirSign = Random < 0,5 ? 1 : -1. Update (chỉ khi GameObject bật): đi phải mà x thế giới >= maxX thì quay trái;
     * đi trái mà x < minX thì quay phải; position.x += dirSign x spd x dt (thế giới).
     */
    function Walker(host, node, cfg) {
        this.host = host; this.n = node;
        this.min = cfg[0]; this.max = cfg[1]; this.spd = cfg[2];
        this.dir = Math.random() < 0.5 ? 1 : -1;
    }
    Walker.prototype.update = function (dt) {
        var n = this.n;
        if (!n || !L.shown(n)) return;
        var x = U.stagePos(this.host, n).x;
        if (this.dir >= 1) {
            if (!(x < this.max)) { this.dir = -1; if (x < this.min) this.dir = 1; }
        } else if (this.dir < 0 && x < this.min) this.dir = 1;
        n.setPositionX(n.getPositionX() + this.dir * this.spd * dt / U.scaleX(n.getParent(), this.host.stage));
    };
    /**
     * Init(monsterId): monster = hình quái; shadow (thế giới) = monster - (0, bán kính tier x 0,9 m). reskin 04/11 (anh:
     * "quái đi bên trong [trại] bé"): quái + bóng to RANCH_MON_K lần; bóng đặt theo CHÂN của phần hình thật (BMArt.vis) —
     * lùi theo bán kính tier từ tâm như gốc thì quái to lơ lửng trên bóng — chân nằm nửa trên bóng (bóng lùi 1/4 cao bóng).
     */
    function walkerInit(host, w, id) {
        var mon = L.find(w, 'monster'), sh = L.find(w, 'shadow'), nm = U.mon(id);
        U.sprite(mon, nm);
        if (!mon || !sh) return;
        mon.setScale(RANCH_MON_K);
        sh.setScale(RANCH_MON_K);
        var me = BMArt.meta(nm), a = BMArt.axes(nm), ss = (mon._def && mon._def.ss) || [1, 1];
        var fy = me && a ? (BMArt.vis(nm)[1] - me[1]) * me[4] * a[1] * ss[1] : 0;
        var p = sh.getParent().convertToNodeSpace(mon.convertToWorldSpace(cc.p(0, fy)));
        var sd = sh._def || {}, shH = BMArt.size(sd.sp || SHADOW).h * (sd.ss ? sd.ss[1] : 1) * RANCH_MON_K;
        sh.setPosition(p.x, p.y - shH * 0.25);
    }

    // ------------------------------------------------------------------ trại khoá "?" (reskin 04/11)
    /**
     * Anh 04/11 "ô đen '?' vẽ lại + hiệu ứng gây tò mò" (mockup bm_m_rlock): bóng quái tím sẫm (bố cục: tô #30102a, thở nhẹ)
     * đứng chân tại gốc missingMonsterObj theo PHẦN HÌNH THẬT; huy hiệu "?" vàng ngay trên đầu (quái cao thì nâng).
     */
    function mystPlace(obj, sil, id) {
        var wh = sil && sil._vis ? BMArt.monPlace(sil._vis, U.mon(id), MYST_BIG, 0, MYST_W) : null;
        var b = L.find(obj, 'mystBadge');
        if (!b) return;
        b.stopAllActions();
        b.setPositionY(Math.max(MYST_BADGE[0], (wh ? wh[1] : 0) + MYST_BADGE[1]));
        b.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.9, 0, 12).easing(cc.easeSineInOut()),
                                                 cc.moveBy(0.9, 0, -12).easing(cc.easeSineInOut()))));
    }
    /**
     * Động một lần lúc dựng (mảnh rn_myst_*, tools/bm_layout.py _MYST_ADD): bóng quái thở, cột sáng + quầng mờ - tỏ, vòng
     * hào quang phồng - xẹp, dấu "?" tím hiện - bay lên - tắt lần lượt, sao lấp lánh so le (phóng - thu, xoay đều). Vòng lặp là
     * RepeatForever ngoài cùng; pha lệch đầu chạy Sequence ngắn rồi mới dựng vòng lặp trong callFunc (action tạo sẵn để hoãn
     * bị JSB nhả).
     */
    function mystAnim(obj) {
        if (!obj || obj._myst) return;
        obj._myst = true;
        var beam = L.find(obj, 'mystBeam'), ring = L.find(obj, 'mystRing'), sil = L.find(obj, 'missingMonster'), i;
        var glow = L.find(obj, 'mystGlow');
        function later(n, d, make) {
            n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { n.runAction(cc.repeatForever(make())); })));
        }
        // cột sáng + quầng vàng cộng màu (đèn rọi như mockup; alpha thường thì nhạt trên cỏ), mờ - tỏ nhẹ; cột dịu (cộng
        // đậm thì đầu cột trên nền trời loá trắng: soát máy v39 / v40), quầng quanh quái đậm
        [[beam, 140, 200], [glow, 190, 255]].forEach(function (b) {
            var n = b[0];
            if (!n || !n._vis) return;
            if (n._vis.setBlendFunc) n._vis.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            n._vis.setOpacity(b[2]);
            n._vis.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.2, b[1]).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(1.2, b[2]).easing(cc.easeSineInOut()))));
        });
        if (sil) sil.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, 1, 1.04), cc.scaleTo(0.7, 1, 1))));
        if (ring) {
            ring.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.0, 1.07).easing(cc.easeSineInOut()),
                                                        cc.scaleTo(1.0, 1).easing(cc.easeSineInOut()))));
        }
        for (i = 0; i < 3; i++) {
            (function (q, d) {
                if (!q || !q._vis) return;
                var x = q.getPositionX(), y = q.getPositionY();
                q._vis.setOpacity(0);
                later(q, d, function () {
                    return cc.sequence(cc.callFunc(function () { q.setPosition(x, y); }), cc.moveBy(MYST_Q_DUR, 0, MYST_Q_UP),
                                       cc.delayTime(0.8));
                });
                later(q._vis, d, function () {
                    return cc.sequence(cc.fadeTo(0.35, 255), cc.delayTime(MYST_Q_DUR - 0.75), cc.fadeTo(0.4, 0), cc.delayTime(0.8));
                });
            })(L.find(obj, MYST_Q[i]), i * 0.8);
        }
        for (i = 0; i < 5; i++) {
            (function (k, d) {
                if (!k) return;
                k.setScale(0.2);
                k.runAction(cc.repeatForever(cc.rotateBy(1, 100)));
                later(k, d, function () {
                    return cc.sequence(cc.scaleTo(0.45, 1).easing(cc.easeSineOut()), cc.scaleTo(0.45, 0.2).easing(cc.easeSineInOut()),
                                       cc.delayTime(0.5));
                });
            })(L.find(obj, MYST_SPARK[i]), i * 0.37);
        }
    }

    // ------------------------------------------------------------------ ParkInfoPopup
    function info(host, park, layer, o) {
        o = o || {};
        var D = BMData, P = BMProfile, E = BMEconomy, PS = E.PARK_STATE, T = B.ITEM_TEXT, R = BMRules, k = D.parks[park];
        if (!k) return null;
        var p = B.open(host, 'parkinfopopup', { layer: layer, effect: false });
        L.fitLayouts(p.node, host.hy, host.hx);
        L.cover(p.node, host.hy, (host.hx || L.hx()) * 2);
        var f = function (s) { return p.find(s); }, up = 'layout/upperBar/', lo = 'layout/lowerTab/';
        mystAnim(f('missingMonsterObj'));
        var n = {
            coinObj: f(up + 'earningObj'), coinText: f(up + 'earningObj/curEarningText'),
            name: f(up + 'Park Title/parkName'), upgradable: f(up + 'upgradeBtn/upgradeIconWrapper'),
            collectBtn: f(up + 'collectButton'), upgradeBtn: f(up + 'upgradeBtn'), collectText: f(up + 'collectButton/collectText'),
            collectBg: f(up + 'collectButton/bg'), waitBg: f(up + 'collectButton/bgWait'), waitText: f(up + 'collectButton/waitText'),
            missingObj: f('missingMonsterObj'), missing: f('missingMonsterObj/missingMonster'),
            visitors: f(lo + 'visitors (1)'), vfxNode: f(lo + 'visitors (1)/2D_Recovery_01 (1)'),
            reqMon: f(lo + 'dataGroup/UniversalItem'), reqText: f(lo + 'dataGroup/quantityText'),
            durText: f(lo + 'dataGroup (1)/timeText'), earnText: f(lo + 'dataGroup (2)/quantityText'),
            stoneName: f(lo + 'stoneBarContainer/stone name'), countText: f(lo + 'stoneBarContainer/timesText'),
            stone: f(lo + 'stoneBarContainer/icon'), bar: f(lo + 'stoneBarContainer/stoneBar/Sprite2'),
            stoneBar: f(lo + 'stoneBarContainer/stoneBar'),
            // đợt 3 (mockup m3_ranch_a..d): dòng mô tả theo trạng thái, icon cổng / đồng hồ trên nút thu, dòng giải thích đá
            desc: f(up + 'parkDesc'), gate: f(up + 'collectButton/rnGate'), clock: f(up + 'collectButton/rnClock'),
            stoneTitle: f(lo + 'stoneBarContainer/title (1)')
        };
        var stars = new U.StarList(f(up + 'Park Title/StarListManager'), INFO_STAR_GAP);
        var mons = [], walkers = [], i;
        for (i = 0; i < MONS.length; i++) {
            var w = f('Content/' + MONS[i]);
            if (!w) continue;
            mons.push(w);
            walkers.push(new Walker(host, w, WALK.mon));
        }
        for (i = 0; i < PERSONS.length; i++) {
            var ps = f(lo + 'visitors (1)/' + PERSONS[i]);
            if (ps) walkers.push(new Walker(host, ps, WALK.person));
        }
        var st = { wait: false, cd: 0, start: 0, delay: 0, inv: 0, earn: 0, btn: BTN.WAIT, adding: !!o.adding1StarEffect, vfx: null };
        p.park = park;
        p.stars = stars;
        p.state = st;

        /**
         * Hạt đồng xu của khách (visitors (1)/2D_Recovery_01 (1), playOnAwake): bật lại = phát lại từ đầu. Đợt 2 (PLAN R1 f):
         * 4 khách đã ẩn (chỉ ló đầu trên mép bảng) -> hạt xu toả từ viên xu đang tích (earningObj) dưới hai nút.
         */
        function vfx(on) {
            if (st.vfx) { if (st.vfx.stop) st.vfx.stop(); st.vfx = null; }
            var src = n.coinObj || n.vfxNode;
            if (!on || !src || typeof BMParticle === 'undefined') return;
            var q = p.node.convertToNodeSpace(src.convertToWorldSpace(cc.p(0, 0)));
            // z thế giới -1,3: trước cả lowerTab (-0,5..-1,3), sau quái park (-2,2) -> giữa 'layout' (0) và 'Content' (100)
            st.vfx = BMParticle.play(FX_VISITORS, p.node, q.x, q.y, { z: 50 });
        }
        function visitors(on) {
            if (n.visitors) n.visitors.setVisible(on);
            vfx(on);
        }
        /** Setup2buttons 0x2EDC00: hai nút -> bật nút thu, UPGRADE ở x = -x nút thu; một nút -> tắt nút thu, UPGRADE ở giữa. */
        function setup2(two) {
            if (!n.collectBtn || !n.upgradeBtn) return;
            n.collectBtn.setVisible(two);
            n.upgradeBtn.setPositionX(two ? -n.collectBtn.getPositionX() : 0);
        }
        /**
         * adding1StarEffect: SkillButtonRecoverEffect ở gốc popup, CollectEffect(1, 1 bản, 1 m) "+1 <sprite=5>" từ gốc popup
         * bay tới sao thứ `star` (StarManager), bản sao = Sprite0 của sao đầu; bay xong (m__0) Init(sao, 5) đủ sao.
         */
        function addStar(star) {
            var from = U.stagePos(host, p.node), tgt = stars.list[star - 1] || stars.list[stars.list.length - 1];
            var to = tgt ? U.stagePos(host, tgt) : from, s0 = U.starSprite(stars.list[0]);
            U.fxAt(host, from.x, from.y, p.z + 1);
            B.collect(host, {
                x: from.x, y: from.y, tx: to.x, ty: to.y, q: 1, n: 1, r: 100, type: 32, z: p.z + 2,
                make: s0 ? function () {
                    var c = L.build(s0._def, {});
                    c.setVisible(true);
                    c.setPosition(0, 0);
                    c._col = s0._col || WHITE;
                    U.sprite(c, s0._spr || U.STAR_ON);
                    return c;
                } : null,
                cb: function () { if (!p.closed) stars.init3(star, MAX_STAR, false); }
            });
        }

        /**
         * Đợt 2 (PLAN R2): nút thu một dòng. Chờ thu = nền teal bgWait + chữ waitText "COLLECT IN mm:ss" (viền xanh biển);
         * còn lại nền vàng + collectText. Hai node dựng sẵn bật / tắt (đổi khung sprite lúc chạy mất blend trên JSB).
         */
        function btnSkin(wait, gate) {
            if (n.collectBg) n.collectBg.setVisible(!wait);
            if (n.collectText) n.collectText.setVisible(!wait);
            if (n.waitBg) n.waitBg.setVisible(wait);
            if (n.waitText) n.waitText.setVisible(wait);
            // đợt 3: OPEN RANCH có icon cổng gỗ bên trái (chữ dời phải), chờ thu có đồng hồ; COLLECT <xu> / <đá> icon trong chữ
            if (n.clock) n.clock.setVisible(wait);
            if (n.gate) n.gate.setVisible(!wait && !!gate);
            if (n.collectText) n.collectText.setPositionX(gate ? GATE_DX : 0);
        }
        function waitLabel(ms) {
            var t = U.mmss(Math.max(0, ms));
            L.setText(n.waitText, '<size=80%>COLLECT IN</size>\n' + U.d2(t[0]) + ':' + U.d2(t[1]));
        }
        /** SetParkData 0x2EC6C0. */
        function setData() {
            var star = P.parkStar(park), have = P.parkMonsters(park), need = P.parkMonsterReq(star);
            var ele = D.match[k.mon].ele, stoneType = E.enhanceStoneType(k.stone), col = P.parkColCount(park);
            st.delay = E.parkDelay(park);
            st.inv = R.F(1 / R.F(st.delay * 60));
            st.earn = star * k.coin;
            visitors(false);
            if (n.coinObj) n.coinObj.setVisible(false);
            var add = st.adding;
            st.adding = false;                                   // SỬA 2
            stars.init3(star - (add ? 1 : 0), MAX_STAR, false);
            L.setText(n.name, D.monsters[k.mon].name);
            if (add) addStar(star);
            if (n.upgradeBtn) n.upgradeBtn.setVisible(star < MAX_STAR);
            U.questItem(n.reqMon, k.mon);
            L.setText(n.reqText, have + '/' + need);
            L.setText(n.durText, st.delay + ' min');
            L.setText(n.earnText, '<size=135%>' + T[20] + '</size> ' + st.earn);   // reskin: xu to như mockup bm_m_ranch
            if (B.ITEM_SPRITE[stoneType]) U.sprite(n.stone, 'OfficialBackgroundCollection/' + B.ITEM_SPRITE[stoneType]);
            U.color(n.bar, D.design.eleBg[ele]);
            // đợt 3 (mockup m3_ranch_c): "GRASS STONE" (đá cấp 2: "... STONE II"), dòng dưới nói rõ thu mấy lần được mấy viên
            L.setText(n.stoneName, ELEMENT_TEXT[ele] + ' STONE' + (stoneType < 9 ? '' : ' II'));
            L.setText(n.stoneTitle, 'Collect ' + COLLECTS_PER_STONE + ' times to get ' + star + (star > 1 ? ' stones' : ' stone'));
            L.setText(n.countText, col + '/' + COLLECTS_PER_STONE);
            if (n.stoneBar) { n.stoneBar.setScaleX(col / COLLECTS_PER_STONE); n.stoneBar.setScaleY(1); }
            if (n.upgradable) n.upgradable.setVisible(E.parkDecoReady(park));
            st.wait = false;
            setup2(true);
            btnSkin(false);
            var ps = E.parkState(park);
            L.setText(n.desc, descText(ps, need - have, D.monsters[k.mon].name));
            switch (ps) {
            case PS.WAIT_COIN:
                st.start = P.parkCollectTime(park);
                st.wait = true;
                st.cd = 0;
                visitors(true);
                if (n.coinObj) n.coinObj.setVisible(true);
                btnSkin(true);
                waitLabel(st.start + st.delay * 60000 - P.now());
                st.btn = BTN.WAIT;
                break;
            case PS.COLLECT_COIN:
                L.setText(n.collectText, 'COLLECT ' + icon(T[20]) + ' ' + st.earn);   // đợt 2: một dòng; đợt 3: icon to
                st.btn = BTN.COIN;
                break;
            case PS.COLLECT_STONE:
                L.setText(n.collectText, 'COLLECT ' + icon(T[stoneType]) + ' x' + star);
                st.btn = BTN.STONE;
                break;
            case PS.NOT_ENOUGH_MONSTER:
                setup2(false);
                break;
            case PS.READY_TO_OPEN:
                L.setText(n.collectText, 'OPEN RANCH');   // reskin: bỏ dòng "park" sót của bản gốc; đợt 2 một dòng rõ nghĩa
                btnSkin(false, true);
                st.btn = BTN.OPEN;
                break;
            }
            // quái park: Init + tắt cả 3; bật FloorToInt(Clamp01(có / cần) x 3) con (dưới 3 quái: 0; đang chờ thu: cả 3)
            for (var j = 0; j < mons.length; j++) { walkerInit(host, mons[j], k.mon); mons[j].setVisible(false); }
            var cnt = Math.floor(Math.max(0, Math.min(1, have / need)) * mons.length);
            if (have < 3) cnt = 0;
            if (st.wait) cnt = mons.length;
            for (j = 0; j < cnt; j++) mons[j].setVisible(true);
            if (n.missingObj) n.missingObj.setVisible(cnt === 0);
            U.sprite(n.missing, U.mon(k.mon));
            if (n.missing && n.missing._vis && BMArt.flat) BMArt.flat(n.missing._vis, true);   // bóng tím phẳng như mockup
            mystPlace(n.missingObj, n.missing, k.mon);
        }
        /** Update 0x2EE008: chờ thu -> mỗi 1 s: hết giờ thì hiệu ứng ở nút thu + sfx_skill_ready + SetParkData; không thì chữ. */
        function tick(dt) {
            if (!st.wait) return;
            st.cd -= dt;
            if (st.cd > 0) return;
            st.cd = 1;
            var ms = st.start + st.delay * 60000 - P.now();
            if (ms <= 0) {
                U.fx(host, n.collectBtn, p.z + 1);
                U.sound('sfx_skill_ready');
                setData();
                return;
            }
            waitLabel(ms);
            // (int)(earningQuan x (1 - TotalSeconds x inverseDelayCollectInSec)) — inverse là float
            L.setText(n.coinText, T[20] + ' ' + R.trunc(st.earn * (1 - ms / 1000 * st.inv)));
        }
        /** OnCollectBtnClicked 0x2EE600 theo colBtnState; xong (trừ trạng thái chờ) thì SetParkData. */
        function onCollect() {
            if (p.closed) return;
            var pos = U.stagePos(host, p.node), r;
            if (st.btn === BTN.OPEN) {
                U.fx(host, n.collectBtn, p.z + 1);
                U.sound('sfx_skill_ready');
                E.parkOpen(park);
                B.trigger(EV.UPDATE_PARK);
            } else if (st.btn === BTN.STONE) {
                U.fx(host, n.collectBtn, p.z + 1);
                U.sound('sfx_buy_gem');
                r = E.parkCollectStone(park);
                if (r) {
                    var h = U.bar(host, 'heart');
                    B.collect(host, { x: pos.x, y: pos.y - 150, tx: h.x, ty: h.y + 400, q: r.qty, n: r.qty, r: 60, type: r.type,
                                      z: p.z + 2 });
                }
                B.trigger(EV.UPDATE_PARK);
            } else if (st.btn === BTN.COIN) {
                U.fx(host, n.collectBtn, p.z + 1);
                U.sound('sfx_buy_gem');
                r = E.parkCollectCoin(park);
                if (r) {
                    B.collect(host, { x: pos.x - 150, y: pos.y, to: 'exp', q: r.exp, n: 5, r: 80, type: 19, z: p.z + 2 });
                    B.collect(host, { x: pos.x + 150, y: pos.y, to: 'gold', q: r.gold, n: 7, r: 80, type: 20, z: p.z + 2 });
                }
                B.trigger(EV.UPDATE_PARK);
            } else return;
            if (!p.closed) setData();
        }
        function close() { if (!p.closed) p.close(); }
        p.bind({
            ClosePopup: close,
            OnCollectBtnClicked: onCollect,
            // OnUpgradeBtnClicked 0x2EE550: OpenParkUpgradePopup(popupData) rồi ClosePopup
            OnUpgradeBtnClicked: function () {
                if (p.closed) return;
                upgrade(host, park, layer);
                close();
            }
        });
        p.onBack = close;
        p.setData = setData;
        p.tick = tick;
        p.collect = onCollect;
        // OnApplicationFocus(true) 0x2EE544: SetParkData
        var lis = cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_show',
            callback: function () { if (!p.closed && p.node.isVisible()) setData(); }
        });
        cc.eventManager.addListener(lis, p.node);
        B.whenClosed(p, function () {
            B.unlisten(lis);
            vfx(false);
        });
        // Update của popup + StarListManager + ParkObjectBehavior: chỉ khi popup đang bật
        p.node.schedule(function (dt) {
            if (p.closed || !p.node.isVisible()) return;
            tick(dt);
            stars.update(dt);
            for (var j = 0; j < walkers.length; j++) walkers[j].update(dt);
        }, 0);
        setData();
        // Tut1: ParkInfoPopup(park 0, tầng 3) dựng rồi SetActive(false) (tween OnDisable kêu như gốc); reveal() cho hiện
        if (o.hidden) {
            p.node.setVisible(false);
            host.input.pop(p.scope);
        }
        p.reveal = function () {
            if (p.closed || p.node.isVisible()) return;
            p.node.setVisible(true);
            host.input.push(p.scope, p.z);
            setData();
        };
        // wow 05/11 (mở tức thì như gốc; trại khoá / quái đi / khách giữ hoạt cảnh riêng): biển MONSTER RANCH bung + loé, ô
        // xu, ba ô số liệu + thanh đá so le, nút thu (OPEN / COLLECT) thở + vệt sáng, UPGRADE bung
        var F = L.fx;
        F.head(f(up + 'Park Title'), 0.02, { dy: 60, s: 600 });
        F.popup(p, { t0: 0.14, items: [n.coinObj, f(lo + 'dataGroup'), f(lo + 'dataGroup (1)'), f(lo + 'dataGroup (2)'),
                                      f(lo + 'stoneBarContainer'), n.upgradeBtn], main: n.collectBtn });
        return p;
    }

    // ------------------------------------------------------------------ ParkUpgradePopup
    /**
     * SignalManager.OpenParkUpgradePopup -> ParkUpgradePopup.Init 0x2F28E4 (EssentialInit KHÔNG hiệu ứng): quái park,
     * màu đảo theo hệ (eleIslandColor), "{0}\n<size=120%>PARK", sao Init(sao + 1, 5, nháy sao mới), phần thưởng mới
     * "<size={0}%>{1}</size> x{2}" (130%, 230% cho đá cấp 2; đá GetEnhanceStoneType, sao + 1) và "{0} {1}" (vàng x (sao + 1)),
     * "+{0} min" (delayinc), quái quest; 3 decor: sprite itemToSpriteName[id], "<color={2}>{0}</color>/{1}" (xanh đủ / đỏ
     * thiếu: greenHexColor / redHexColor), haveEnoughDecoReq = đủ cả 3. Cấp người chơi < sao + lvupgradereq - 1: hiện
     * levelReqBtn ("{cấp cần}", "Current level: {0}"), ẩn upgradeBtn; đủ cấp: hiện upgradeBtn, lvUpHighlight = đủ decor,
     * nền nút trắng / lockedColor.
     */
    function upgrade(host, park, layer) {
        var D = BMData, P = BMProfile, E = BMEconomy, k = D.parks[park];
        if (!k) return null;
        var p = B.open(host, 'parkupgradepopup', { layer: layer, effect: false });
        L.fitLayouts(p.node, host.hy, host.hx);
        L.cover(p.node, host.hy, (host.hx || L.hx()) * 2);   // reskin: nền đồng cỏ BG_ranch phủ màn như ParkInfo
        var c = 'content/', isl = c + 'parkIslandContent (1)/', f = function (s) { return p.find(s); };
        var star = P.parkStar(park), ele = D.match[k.mon].ele, ic = COLORS.eleIslandColor[ele];
        U.sprite(f(isl + 'CityIcon/boss'), U.mon(k.mon));
        if (BMParks.TITLE_TINT) {   // reskin: biển tên kem không tô màu hệ (BMParks.TITLE_TINT)
            U.color(f(isl + 'islandTitleFrame/frameMapFront'), ic);
            U.color(f(isl + 'islandTitleFrame'), ic);
        }
        // reskin (mockup bm_m_rupg): tên trại một dòng trên ruy băng teal ("GREEPELLAR RANCH", kiểu chữ in hoa của prefab)
        L.setText(f(isl + 'islandTitleFrame/zoneName'), D.monsters[k.mon].name + ' RANCH');
        var stars = new U.StarList(f(isl + 'StarListManager (1)'), UPGRADE_STAR_GAP);
        stars.init3(star + 1, MAX_STAR, true);
        var stoneType = E.enhanceStoneType(k.stone);
        // đợt 2 (anh 06/11 "popup upgrade khó hiểu", PLAN R3, mockup gen/fb0611b/bm_m_rupg2): "LEVEL s -> LEVEL s+1" (cấp
        // TRẠI = sao) + 4 hàng trước -> sau theo luật thật (BMEconomy.parkStats: xu / lần thu, đá / 5 lần thu, quái cần để mở,
        // phút chờ thu) thay hai thẻ NEW REWARDS / NEW STATS chỉ ghi số mới
        L.setText(f(c + 'rupgHead/lvFrom'), 'LEVEL ' + star);
        L.setText(f(c + 'rupgHead/lvTo'), 'LEVEL ' + (star + 1));
        var now = E.parkStats(park, star), nxt = E.parkStats(park, star + 1);
        var vals = [[now.coin, nxt.coin], [now.stone, nxt.stone], [now.mon, nxt.mon],
                    [now.delay + ' min', nxt.delay + ' min']];
        var icons = ['OfficialBackgroundCollection/' + B.ITEM_SPRITE[20],
                     B.ITEM_SPRITE[stoneType] ? 'OfficialBackgroundCollection/' + B.ITEM_SPRITE[stoneType] : null, null, UPG_CLOCK];
        var i;
        for (i = 0; i < UPG_ROWS.length; i++) {
            var row = f(c + 'new reward/row' + i);
            if (!row) continue;
            L.setText(L.find(row, 'label'), UPG_ROWS[i]);
            L.setText(L.find(row, 'oldv'), String(vals[i][0]));
            L.setText(L.find(row, 'newv'), String(vals[i][1]));
            if (icons[i]) fitIcon(L.find(row, 'icon'), icons[i], UPG_ICON);
        }
        // hàng 3 (quái cần để mở): lồng quái quest (new stats/toOpenGroup/UniversalItem) đặt đúng tâm ô tròn hàng 3
        U.questItem(f(c + 'new stats/toOpenGroup/UniversalItem'), k.mon);
        var deco = E.parkDeco(park), enough = true;
        for (i = 0; i < deco.length; i++) {
            var g = f(c + 'decoration/decoGroup' + (i ? ' (' + i + ')' : '')), d = deco[i];
            if (!g) continue;
            if (B.ITEM_SPRITE[d.id]) fitIcon(L.find(g, 'decoSprite'), 'OfficialBackgroundCollection/' + B.ITEM_SPRITE[d.id], UPG_DECO);
            enough = enough && d.need <= d.have;
            L.setText(L.find(g, 'TextMeshPro'), '<color=' + (d.have < d.need ? COLORS.redHexColor : COLORS.greenHexColor) + '>' +
                      d.have + '</color>/' + d.need);
        }
        var lv = star + k.lvreq - 1, cur = P.xpLevel();
        p.show(c + 'levelReqBtn', cur < lv);
        p.show(c + 'upgradeBtn', lv <= cur);
        if (cur < lv) {
            L.setText(f(c + 'levelReqBtn/reqLevel'), String(lv));
            L.setText(f(c + 'levelReqBtn/curLevel'), 'You are Player Level ' + cur);
        } else {
            // đợt 2: lớp nháy vuông lvUpHighlight (FlashingEffect) tắt hẳn — nút UPGRADE đã thở + vệt sáng (L.fx.popup main)
            p.show(c + 'upgradeBtn/lvUpHighlight', false);
            // reskin (anh 04/11 "nút upgrade xấu"; mockup bm_m_rupg thiếu decor vẫn xanh tươi): bỏ tô lockedColor, bấm thiếu
            // decor vẫn ra thoại "Collect RANCH DECO..." như gốc
            U.color(f(c + 'upgradeBtn/upgradeBtnBg'), WHITE);
        }
        p.park = park;
        p.stars = stars;
        p.enough = enough;
        /** OnCloseBtnClicked 0x2F36EC: ClosePopup rồi ParkInfoPopup(cùng park, cùng tầng, không hiệu ứng sao). */
        function onClose() {
            if (p.closed) return;
            p.close();
            info(host, park, layer, {});
        }
        /**
         * OnUpgradeBtnClicked 0x2F37EC: đủ decor (tính lúc mở) -> trừ decor, SetParkStar(sao + 1) (BMEconomy.parkUpgrade),
         * sfx_levelup, ClosePopup, sự kiện 15, ParkInfoPopup(adding1StarEffect); thiếu -> DialogFragmentPopup tầng + 1
         * "Collect PARK DECO in battles or chests to upgrade!" nút OK (mood 1, không callback).
         */
        function onUpgrade() {
            if (p.closed) return;
            if (!enough) {
                B.dialog(host, { text: DECO_MSG, ok: 'OK', layer: layer + 1 });
                return;
            }
            E.parkUpgrade(park);
            U.sound('sfx_levelup');
            p.close();
            B.trigger(EV.UPDATE_PARK);
            info(host, park, layer, { adding1StarEffect: true });
        }
        p.bind({ OnUpgradeBtnClicked: onUpgrade, OnCloseBtnClicked: onClose });
        p.onBack = onClose;
        p.upgrade = onUpgrade;
        p.closeBtn = onClose;
        // StarListManager.Update: sao mới nháy 0,25 s
        p.node.schedule(function (dt) { if (!p.closed) stars.update(dt); }, 0);
        // wow 05/11 (mở tức thì như gốc): đảo trại bung + loé, các khối bung so le, UPGRADE thở + vệt sáng; đợt 2: "LEVEL s ->
        // s+1" + dòng giải thích bung trước hai thẻ, chữ LEVEL mới thở
        L.fx.head(p.find(c + 'parkIslandContent (1)'), 0.02, { s: 640 });
        L.fx.popup(p, { t0: 0.14, items: [p.find(c + 'rupgHead'), p.find(c + 'rupgHint'), p.find(c + 'new reward'),
                                          p.find(c + 'new stats'), p.find(c + 'decoration'), p.find(c + 'levelReqBtn')],
                        main: p.find(c + 'upgradeBtn') });
        L.fx.breathe(p.find(c + 'rupgHead/lvTo'), 0.6, 1.06, 1.1);
        return p;
    }

    /** Đợt 2: icon trong ô tròn — sprite tâm node, cạnh lớn = px (bỏ ss của prefab: decor / đá mỗi loại một cỡ khung). */
    function fitIcon(node, name, px) {
        var s = U.sprite(node, name), z = BMArt.size(name), m = Math.max(z.w, z.h);
        if (!s || !(m > 0)) return s;
        s.setScale(s.getScaleX() * px / m, s.getScaleY() * px / m);
        return s;
    }

    return {
        info: info, upgrade: upgrade,
        ELEMENT_TEXT: ELEMENT_TEXT, TIER_RADIUS: TIER_RADIUS, WALK: WALK, BTN: BTN, DECO_MSG: DECO_MSG,
        INFO_STAR_GAP: INFO_STAR_GAP, UPGRADE_STAR_GAP: UPGRADE_STAR_GAP, FX_VISITORS: FX_VISITORS
    };
})();
