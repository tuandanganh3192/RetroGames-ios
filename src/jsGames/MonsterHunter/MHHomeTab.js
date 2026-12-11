// FILE: src/jsGames/MonsterHunter/MHHomeTab.js
/**
 * MHHomeTab — tab BATTLE của sảnh (HomeTabManager + SafariIslandBehavior gốc): đảo "ADVENTURE ZONE N" giữa màn,
 * mũi tên trái/phải đổi khu (trượt 0,5 s, vòng quanh 11 khu), chạm đảo hoặc nút UNLOCK -> ZoneInfoPopup. Đứng ở khu
 * chưa mở kế tiếp mà sao Challenge các khu trước đủ (tổng màn x 3 - RoundToInt(tổng màn x 0,3)) thì tự mở khu đó.
 * Đảo phụ giữ nguyên chỗ gốc: đảo gem (xem video nhận gem, chỉ hiện khi hết hạn chờ + còn lượt ad + có video),
 * đảo sao (Rate us), quà (cross promo), Daily Challenge (MHChallenge.Island), Mining (TournamentIslandBehavior: "MINING
 * AREA N" + "RESET IN hh:mm:00", chạm mở MHTourMap) — cross promo báo "Coming soon". Ba nút Leaderboard / Achievement /
 * Gift code (dịch vụ Google Play Games + server của gốc) anh bảo bỏ hẳn 09/10: ẩn, không nhận chạm. OK của Rate us mở
 * thẳng In-App Review của Google Play trong game (NativeUtils.rateApp).
 * Wow 05/11 (MH_FX): vào sảnh thì cụm đảo khu rơi xuống nảy + loé + chùm sao, bảng tên khu bung rồi thở nhẹ + lấp lánh,
 * đảo phụ bung so le rồi lơ lửng lệch pha, sao nhỏ trôi chậm trên trời, thỉnh thoảng loé sau bảng tên; quay lại tab thì
 * chỉ bung lại (không dời chỗ: vòng lơ lửng moveBy đang chạy).
 */
var MHHomeTab = function (lobby, node) {
    this.lobby = lobby;
    this.node = node;
    var lay = MHLayout.find(node, 'Layout');
    var btns = MHLayout.find(node, 'LevelListScrollArea/Buttons');
    this.safari = MHLayout.find(btns, 'Safari zone');
    this.cityIcon = MHLayout.find(this.safari, 'CityIcon');
    this.nextIcon = MHLayout.find(this.safari, 'nextCityIcon');
    this.title = MHLayout.find(this.safari, 'islandTitleFrame');
    this.unlockBtn = MHLayout.find(this.safari, 'UnlockBtn');
    this.gemIsland = MHLayout.find(btns, 'gemIsland');
    this.challenge = MHLayout.find(btns, 'ChallengeIsland');
    this.mining = MHLayout.find(btns, 'Tournament island');
    this._spread(btns);
    this._nudge(MHLayout.find(this.title, 'zoneName'), this.TXT_DY.zoneName);
    this._nudge(MHLayout.find(this.challenge, 'frameMapBehind/mapName'), this.TXT_DY.mapC);
    this._nudge(MHLayout.find(this.mining, 'frameMapBehind/mapName'), this.TXT_DY.mapT);
    var nt = MHLayout.find(this.challenge, 'unlock noti');
    if (nt) {
        nt.setScale(nt.getScaleX() * this.NOTI_K, nt.getScaleY() * this.NOTI_K);
        this._nudge(nt, this.TXT_DY.noti);
    }
    this.cityPos = this.cityIcon.getPosition();
    this.titlePos = this.title.getPosition();
    this.unlockPos = this.unlockBtn.getPosition();
    this.city = MHProfile.zone();
    this.busy = 0;
    var self = this, sc = lobby.scope, soon = function () { MHBattlePopups.toast('Coming soon!'); };
    ['leaderboardBtn', 'achievementBtn', 'giftcodeBtn'].forEach(function (n) {
        var b = MHLayout.find(lay, n);
        if (b) b.setVisible(false);
    });
    sc.on(this.cityIcon, function () { self.openZone(); });
    sc.on(this.unlockBtn, function () { if (!self.unlocking) self.openZone(); });
    sc.on(MHLayout.find(this.safari, 'leftArrow'), function () { self.change(-1); });
    sc.on(MHLayout.find(this.safari, 'rightArrow'), function () { self.change(1); });
    sc.on(this.gemIsland, function () {
        MHLobbyPopups.freeGem(lobby, {
            island: true,
            // hết video: ẩn đảo, 60 s sau mới xét lại (checkAdsDelay gốc)
            onHide: function () { self._noAd = 60; self.gemIsland.setVisible(false); },
            onDone: function () { self.refresh(); }
        });
    });
    sc.on(MHLayout.find(btns, 'rateIsland'), function () { MHHomeTab.rateUs(lobby); });
    sc.on(MHLayout.find(btns, 'crosspromoIsland'), soon);
    sc.on(this.challenge, function () { self.island.click(); });
    // OnTournamentIslandClicked: bản đồ Mining tầng 2 (đảo không có tween bấm, không tiếng)
    sc.on(this.mining, function () { MHTourMap.open(lobby); }, { press: false });
    MHLayout.setText(MHLayout.find(this.mining, 'frameMapBehind/mapName'), MHTour.islandText());
    this.tourTimer = new MHTour.Timer();
    // hiệu ứng nền gốc: nảy gem/quà và bong bóng video nhấp nhô do MHLayout tự chạy (bnc/flt); ở đây nước trôi
    this._water(MHLayout.find(node, 'GonNuoc'));
    this.island = new MHChallenge.Island(this, this.challenge);
    this.unlocking = false;
    this._show();
    this._zone(btns);
    this._bands(btns);
    this._stars();
    this.refresh();
};
MHHomeTab.prototype = {
    // vùng an toàn của đảo (px stage): dưới thanh tim / gem góc trên SAFE_TOP, trên thanh tab đáy SAFE_BOT
    SAFE_TOP: 115, SAFE_BOT: 225,
    ISLES: ['Safari zone', 'gemIsland', 'rateIsland', 'crosspromoIsland', 'ChallengeIsland', 'Tournament island'],
    // đợt 5 (anh 09/11 "bỏ logo ở sảnh đi"): sảnh KHÔNG còn logo (màn tải vẫn giữ); cụm đảo trải từ dưới thanh HUD (cách TOP_GAP)
    TOP_GAP: 6,
    /*
     * Đợt 5 (anh 09/11 "đảo adventure hiển thị đẹp to hơn và cao hơn 1 chút để vào giữa trung tâm"): cả node 'Safari zone'
     * (đảo + boss + bảng tên + 2 mũi tên + nút UNLOCK) phóng ZONE_K; tâm HÌNH đảo (giữa đỉnh / đáy ảnh đảo CityIcon) đặt đúng giữa
     * vùng an toàn (giữa đáy thanh HUD SAFE_TOP và đỉnh thanh tab SAFE_BOT) ở mọi tỉ lệ màn. Ảnh đảo islandDock vẽ lại Codex cỡ
     * lớn (gen/fb0911c kit_isl_a / kit_isl_b) nên phóng không nhoè.
     */
    ZONE_K: 1.2,
    /*
     * Đo trên ảnh harness 16:9 (gốc toạ độ stage): đỉnh HÌNH đảo trên cùng (Daily Challenge) cao hơn gốc node 131, đáy hình
     * đảo dưới cùng (quà) thấp hơn gốc node 60. Anh 09/11 "Đảo ở sảnh cho tách nhau ra thêm": cả cụm trải kín vùng an toàn
     * (giữa thanh HUD và thanh tab — đợt 5 bỏ logo), khe giữa các hàng đảo giãn theo chiều cao thật.
     */
    ISLE_TOP: 'ChallengeIsland', ISLE_BOT: 'crosspromoIsland', ISLE_OFF: [131, -60],
    // dịch ngang (đơn vị thiết kế): Daily Challenge sang trái thêm cho xa đảo Mining
    ISLE_DX: { ChallengeIsland: -50 },
    /**
     * Anh 06/11 "ở màn hình điện thoại, các đảo xếp sát vào nhau quá..." + 09/11 "Đảo ở sảnh cho tách nhau ra thêm": đảo ánh xạ
     * TUYẾN TÍNH theo toạ độ dọc gốc (16:9) sao cho đỉnh hình đảo trên cùng chạm đáy thanh HUD (cách TOP_GAP; đợt 5 bỏ logo) và
     * đáy hình đảo dưới cùng chạm vùng thanh tab (SAFE_BOT): y' = a + k y (k, a giải từ hai mép). Đảo phụ giữ cỡ; đảo khu
     * (Safari zone) sau đó phóng + đặt giữa riêng (_zone). Chạy lúc dựng, trước hoạt cảnh wow (rơi / lơ lửng đọc toạ độ sau khi giãn).
     */
    _spread: function (btns) {
        var hy = this.lobby.hy, oy = 0, n, i;
        if (!btns) return;
        for (n = btns; n && n !== this.node; n = n.getParent()) oy += n.getPositionY();
        var top = MHLayout.find(btns, this.ISLE_TOP), bot = MHLayout.find(btns, this.ISLE_BOT);
        if (!top || !bot) return;
        // iOS: thanh HUD neo trên đã hạ MHLayout.safeTop() (tai thỏ) -> mép trên vùng đảo hạ theo; Android = 0
        var T = hy - MHLayout.safeTop() - this.SAFE_TOP - this.TOP_GAP, Bt = -hy + this.SAFE_BOT;
        var yt = oy + top.getPositionY(), yb = oy + bot.getPositionY(), O = this.ISLE_OFF;
        var k = (T - Bt - O[0] + O[1]) / (yt - yb), a = T - O[0] - k * yt;
        this._isleK = k;
        for (i = 0; i < this.ISLES.length; i++) {
            n = MHLayout.find(btns, this.ISLES[i]);
            if (!n) continue;
            n.setPositionY(a + k * (oy + n.getPositionY()) - oy);
            if (this.ISLE_DX[this.ISLES[i]]) n.setPositionX(n.getPositionX() + this.ISLE_DX[this.ISLES[i]]);
        }
    },
    /** Đợt 5: phóng cụm đảo khu ZONE_K và đặt tâm hình đảo giữa vùng an toàn (xem ZONE_K). Gọi sau _show (ảnh đảo đúng khu). */
    _zone: function (btns) {
        var sf = MHLayout.find(btns, 'Safari zone'), ic = sf && MHLayout.find(sf, 'CityIcon'), v = ic && ic._vis;
        if (!v) return;
        var K = this.ZONE_K, hy = this.lobby.hy;
        sf.setScale(sf.getScaleX() * K, sf.getScaleY() * K);
        // ảnh đảo neo đáy (0,5, 0): đáy / đỉnh trong toạ độ 'Safari zone'
        // đảo nhấp nhô (flt của prefab, MHLayout.floatUD) -> lấy giữa biên độ
        var fl = ic._def && ic._def.flt, iy = fl && ic._fy !== undefined ? ic._fy + (fl[0] + fl[1]) / 2 : ic.getPositionY();
        var a = v.getAnchorPoint(), h = v.getContentSize().height * Math.abs(v.getScaleY()), s = ic.getScaleY();
        var yb = iy + s * (v.getPositionY() - a.y * h), cy = yb + s * h / 2;
        var mid = (hy - MHLayout.safeTop() - this.SAFE_TOP + (-hy + this.SAFE_BOT)) / 2;
        // toạ độ cha của 'Safari zone' -> node tab: Y = A + C y (chuỗi cha có node phóng, vd vùng cuộn x1,43)
        var self = this, up = function (y) {
            for (var p = sf.getParent(); p && p !== self.node; p = p.getParent()) y = p.getPositionY() + p.getScaleY() * y;
            return y;
        };
        var A = up(0), C = (up(1) - A) || 1;
        sf.setPositionY((mid - A) / C - sf.getScaleY() * cy);
    },
    /*
     * Đợt 5 (BRIEF_0911 "các đảo phụ giãn lại cho đều quanh, không chồng nhau, không đè mũi tên / bảng tên"): sau khi đảo khu
     * phóng + vào giữa (_zone), chia 2 dải: TRÊN (đáy HUD -> đỉnh cụm đảo khu gồm boss) cho Daily Challenge / Mining, DƯỚI (đáy
     * bảng tên khu -> đỉnh thanh tab) cho sao / quà / gem. Mỗi đảo đặt GIỮA dải của nó (dải thấp hơn đảo: dải trên bám đáy
     * HUD, dải dưới bám đỉnh thanh tab), rồi so le nhẹ ISLE_STAG (không quá nửa khoảng thừa): Daily cao / Mining thấp, sao + gem
     * cao / quà thấp (hình chữ V quanh đảo khu như bố cục gốc). ISLE_EXT = [trên, dưới] gốc node -> mép HÌNH đảo (bỏ viền
     * trong suốt, gồm chữ RESET IN của Mining, boss + bảng tên của đảo khu), đơn vị node (đo harness isledbg + isle_box.py).
     */
    ISLE_EXT: { 'Safari zone': [329, 170], ChallengeIsland: [154, 262], 'Tournament island': [185, 298],
                rateIsland: [70, 166], crosspromoIsland: [143, 53], gemIsland: [222, 63] },
    ISLE_BAND: [['ChallengeIsland', 1], ['Tournament island', -1], ['rateIsland', 1], ['gemIsland', 1], ['crosspromoIsland', -1]],
    ISLE_STAG: 70,
    _bands: function (btns) {
        var self = this, hy = this.lobby.hy, E = this.ISLE_EXT, i;
        var geo = function (nm) {
            var n = MHLayout.find(btns, nm), A = 0, C = 1, p;
            if (!n) return null;
            for (p = n.getParent(); p && p !== self.node; p = p.getParent()) { A = p.getPositionY() + p.getScaleY() * A; C *= p.getScaleY(); }
            var S = C * Math.abs(n.getScaleY()), e = E[nm];
            return { n: n, A: A, C: C || 1, S: S, y: A + C * n.getPositionY(), up: e[0] * S, dn: e[1] * S };
        };
        var z = geo('Safari zone');
        if (!z) return;
        var T = hy - MHLayout.safeTop() - this.SAFE_TOP - this.TOP_GAP, Bt = -hy + this.SAFE_BOT, Zt = z.y + z.up, Zb = z.y - z.dn;
        for (i = 0; i < this.ISLE_BAND.length; i++) {
            var g = geo(this.ISLE_BAND[i][0]), top = i < 2, hi = top ? T : Zb, lo = top ? Zt : Bt;
            if (!g) continue;
            var h = g.up + g.dn, free = hi - lo - h, mid;
            if (free < 0) mid = top ? hi - h / 2 : lo + h / 2;
            else mid = (hi + lo) / 2 + this.ISLE_BAND[i][1] * Math.min(this.ISLE_STAG, free / 2);
            g.n.setPositionY((mid - (g.up - g.dn) / 2 - g.A) / g.C);
        }
    },
    /*
     * Anh 09/11 mục 16 "chữ bảng đảo phải giữa MẶT bảng": đo harness (sảnh 1080 x 2340, ảnh đủ cỡ, measure_board.py: mép trong
     * viền vàng -> tâm mặt đá, so tâm khối chữ trắng): ADVENTURE / ZONE N cao hơn tâm mặt 13 px (dòng 2 135% kéo khối lên);
     * DAILY CHALLENGE / MINING AREA N lệch 2 px (giữ); "UNLOCK AT / ZONE 3" (khu <= 2) to tràn mép trên bảng, cao hơn tâm 20 px
     * -> thu x0,82 + hạ 20. Dời theo px màn (chia tỷ lệ các node cha).
     * Đợt 7 (anh 09/11 "Text 2 đảo Daily challenge và Mining AREA x vẫn chưa vào giữa slot"): đo lại bằng measure_plate.py (mặt
     * = vùng đá tối trong ảnh frame_map_front, khối chữ = đỉnh chữ hoa dòng 1 -> chân dòng 2, mỗi dòng một hộp): DAILY / CHALLENGE
     * cao 8,8 + lệch trái 6,2 px; MINING / AREA N cao 7 + trái 5,2; UNLOCK AT / ZONE 3 trái 6,7 -> dời [dx, dy] px màn (y lên).
     * Sau dời: cả 3 lệch <= 0,6 px ở 16:9 / 19,5:9 / 21:9. ADVENTURE / ZONE N: cụm đảo khu phóng x1,2 (đợt 5) sau _nudge -> -13
     * thành -15,6 px màn, chữ thấp 2,2 -> -11,2.
     */
    TXT_DY: { zoneName: -11.2, noti: [6.7, -20], mapC: [6.2, -8.8], mapT: [5.2, -7] }, NOTI_K: 0.82,
    _nudge: function (n, d) {
        if (!n || !d) return;
        var dx = d.length ? d[0] : 0, dy = d.length ? d[1] : d, sx = 1, sy = 1, p;
        for (p = n.getParent(); p && p !== this.node; p = p.getParent()) { sx *= p.getScaleX(); sy *= p.getScaleY(); }
        n.setPosition(n.getPositionX() + dx / (sx || 1), n.getPositionY() + dy / (sy || 1));
    },
    /** WaterDecoBehavior: vệt nước trôi qua lại 0,25 m/s trong 5,5 s. */
    _water: function (root) {
        if (!root) return;
        var ch = root.getChildren();
        for (var i = 0; i < ch.length; i++) {
            var d = (i % 2 ? 1 : -1) * 137;
            ch[i].runAction(cc.repeatForever(cc.sequence(cc.moveBy(5.5, d, 0).easing(cc.easeSineInOut()),
                                                         cc.moveBy(5.5, -d, 0).easing(cc.easeSineInOut()))));
        }
    },
    /** SetData: đảo theo theme khu + boss khu; khu chưa mở tô màu khoá, khu kế tiếp hiện nút UNLOCK. */
    _paint: function (icon, z) {
        var c = MHData.cities[z], area = MHProfile.areaCount(), locked = z >= area;
        MHBattlePopups.setSprite(icon, 'islandDock' + (c.theme || 0));
        if (icon._vis) MHArt.tint(icon._vis, locked ? MHLobbyPopups.LOCKED : '#ffffffff');
        var boss = MHLayout.find(icon, 'boss') || MHLayout.find(icon, 'boss (1)');
        MHBattlePopups.setSprite(boss, 'PokemonCollection/' + c.boss[0]);
        if (boss && boss._vis) {
            MHArt.tint(boss._vis, locked ? MHLobbyPopups.LOCKED : '#ffffffff');
            // anh 09/11 mục 17 "con bướm bị bẹt": ss boss của reskin [0,635, 0,6] ép trục (rộng hơn ảnh 6%) -> giữ rộng, cao
            // theo đúng tỉ lệ ảnh gốc; rồi hoạt cảnh đứng (khu chưa mở đứng yên như tượng)
            boss._vis.setScaleY(Math.abs(boss._vis.getScaleX()));
            // đợt 9: có khung chính diện (mọi boss khu 1-11) -> dùng nó, ảnh nghiêng ẩn; không có thì giữ ảnh nghiêng + idle
            if (!MHHomeTab.front(boss, c.boss[0], locked, icon) && !locked) MHHomeTab.idle(boss._vis, c.boss[0]);
        }
        var ms = MHLayout.find(icon, 'monsterSprite');
        if (ms) ms.setVisible(false);
    },
    _labels: function (z) {
        var area = MHProfile.areaCount();
        MHLayout.setText(MHLayout.find(this.title, 'zoneName'), 'adventure\n<size=135%>zone ' + (z + 1));
        var pt = MHLayout.find(this.unlockBtn, 'priceText');
        if (z === area) MHLayout.setText(pt, MHRules.zonePrice(z) + ' <sprite=0>\n<size=65%>UNLOCK ZONE ' + (z + 1) + ' NOW');
        else MHLayout.setText(pt, '<size=80%>UNLOCK\nPREV. ZONE FIRST');
    },
    _show: function () {
        var z = this.city, open = z < MHProfile.areaCount();
        this._paint(this.cityIcon, z);
        this._labels(z);
        this.title.setVisible(open);
        this.unlockBtn.setVisible(!open);
        this.title.setPosition(this.titlePos);
        this.unlockBtn.setPosition(this.unlockPos);
        this.cityIcon.setPosition(this.cityPos);
        if (this.nextIcon) this.nextIcon.setVisible(false);
    },
    /**
     * SetData gốc, nhánh khu chưa mở kế tiếp (khu đang xem = số khu đã mở): GetZoneLevelData(0, khu - 1) -> n màn
     * Challenge của mọi khu trước, sao cộng dồn tới màn 0 sao đầu tiên; n x 3 - RoundToInt(n x 0,3) <= sao thì
     * UnlockingZone: SetMaxUnlockedArea(khu + 1) ngay (không sự kiện 8), khoá chạm đảo / mũi tên / UNLOCK; 0,2 s sau
     * unlockLevelEffect ở đảo (z - 2 m), 1 s sau nữa Stars ring + sfx_unlock_area, SetData (đảo sáng, tên khu), mở khoá.
     */
    _stars: function () {
        var z = this.city, area = MHProfile.areaCount();
        if (this.unlocking || z !== area || z < 1 || !MHHomeTab.starsEnough(z)) return;
        MHProfile.setArea(z + 1);
        this.unlocking = true;
        var self = this, sf = this.safari, gz = sf._gzw !== undefined ? -(sf._gzw - 2) * 1000 : undefined;
        this.node.runAction(cc.sequence(cc.delayTime(0.2), cc.callFunc(function () {
            MHUpgrade.FX.unlockZone(sf, 0, 0, 2000, gz);
        }), cc.delayTime(1.0), cc.callFunc(function () {
            MHUpgrade.FX.starsRing(sf, 0, 0, 2000, gz);
            MHSound.play('sfx_unlock_area');
            self.unlocking = false;
            self._show();
        })));
    },
    /** ChangeNextCity: đảo mới trượt vào từ phía mũi tên, đảo cũ trượt ra phía kia (0,5 s). */
    change: function (dir) {
        if (this.busy || this.unlocking) return;
        var n = MHData.cities.length, z = (this.city + dir + n) % n, W = 1080, self = this, D = 0.5;
        var area = MHProfile.areaCount(), wasOpen = this.city < area, isOpen = z < area;
        this.busy = 1;
        var nx = this.nextIcon;
        this._paint(nx, z);
        nx.setVisible(true);
        nx.setPosition(this.cityPos.x + dir * W, this.cityPos.y);
        nx.runAction(cc.moveTo(D, this.cityPos).easing(cc.easeSineOut()));
        this.cityIcon.runAction(cc.moveTo(D, this.cityPos.x - dir * W, this.cityPos.y).easing(cc.easeSineOut()));
        // nhãn: cùng loại thì đổi chữ tại chỗ, khác loại thì cái cũ trượt ra, cái mới trượt vào
        this._labels(z);
        if (wasOpen !== isOpen) {
            var inN = isOpen ? this.title : this.unlockBtn, outN = isOpen ? this.unlockBtn : this.title;
            var inP = isOpen ? this.titlePos : this.unlockPos, outP = isOpen ? this.unlockPos : this.titlePos;
            inN.setVisible(true);
            inN.setPosition(inP.x + dir * W, inP.y);
            inN.runAction(cc.moveTo(D, inP).easing(cc.easeSineOut()));
            outN.runAction(cc.moveTo(D, outP.x - dir * W, outP.y).easing(cc.easeSineOut()));
        }
        this.node.runAction(cc.sequence(cc.delayTime(D), cc.callFunc(function () {
            self.city = z;
            self.busy = 0;
            self._show();
            self._stars();
        })));
    },
    openZone: function () {
        if (this.busy || this.unlocking) return;
        // ZoneInfoPopupManager.ChangeIsland gốc chỉ SetupData popup: đổi khu trong popup KHÔNG đổi đảo ở sảnh (đóng
        // popup vẫn là khu cũ — thử máy gốc 08/10)
        MHLobbyPopups.zoneInfo(this.lobby, this.city);
    },
    refresh: function () {
        // đang mở khu bằng sao: đảo giữ vẻ khoá tới cuối UnlockingZone
        if (!this.busy && !this.unlocking) this._show();
        // đảo gem: còn lượt ad trong ngày, hết thời gian chờ và có sẵn video
        if (this.gemIsland) this.gemIsland.setVisible(MHLobbyPopups.freeGemOn() && !(this._noAd > 0));
    },
    onFocus: function () { this.refresh(); },
    /**
     * Hoạt cảnh wow (MHLobby._wowTab): enter = lần vào sảnh. Vị trí / tỉ lệ cuối giữ nguyên; đảo khu (cityIcon, nhãn) do
     * change() / _show() đặt chỗ nên chỉ đụng node cha 'Safari zone' (rơi + bung) và tỉ lệ bảng tên.
     */
    wow: function (enter) {
        var F = MH_FX, L = MHLayout, sf = this.safari, self = this;
        var isles = [this.gemIsland, MHLayout.find(this.node, 'LevelListScrollArea/Buttons/rateIsland'),
                     MHLayout.find(this.node, 'LevelListScrollArea/Buttons/crosspromoIsland'), this.challenge, this.mining];
        // tâm hình đảo khu trong 'Safari zone' (cityIcon + nửa hộp chạm của đảo)
        var cx = this.cityPos.x, cy = this.cityPos.y + 111 * 1.56 * 0.5;
        if (enter) L.slideIn(sf, 0, 0, F.islandDrop, F.islandT, { then: function () { self._bob(sf, 0, F.bobDy * 0.7); } });
        L.popIn(sf, enter ? 0 : F.tab0, { from: enter ? 0.7 : 0.85, over: 1.04 });
        var land = enter ? F.islandT * 0.72 : F.tab0 + 0.1;
        L.glowFlash(sf, cx, cy, 640, land, { op: 190, col: '#bff6ffff', dz: 0.4 });
        L.sparkBurst(sf, cx, cy + 40, 10, 300, land, { dz: -3 });
        // bảng tên khu: bung rồi thở rất nhẹ (bấm đảo là vào khu — nút chính của tab)
        L.popIn(this.title, enter ? F.titleIn : F.tab0 + 0.08, { from: 0.3, then: function () { L.breathe(self.title, true, F.breatheSoft, F.breatheSoftT); } });
        if (this.unlockBtn.isVisible()) L.popBreathe(this.unlockBtn, enter ? F.titleIn : F.tab0 + 0.08);
        for (var i = 0, k = 0; i < isles.length; i++) {
            var n = isles[i];
            if (!n) continue;
            L.popIn(n, F.isle0 + (k++) * F.isleStep, { from: 0.5 });
            if (enter) this._bob(n, 0.4 + i * 0.55, F.bobDy);
        }
        if (!enter || this._wowLoops) return;
        this._wowLoops = true;
        // lấp lánh quanh bảng tên (con của bảng: theo bảng khi đổi khu), sao trôi trên trời, loé sau bảng mỗi 4,6 s
        var tw = [[-150, -100, 0.9], [150, -180, 1.7], [128, -92, 2.6], [-140, -186, 3.4]];
        for (var t = 0; t < tw.length; t++) L.twinkle(this.title, tw[t][0], tw[t][1], tw[t][2], { d: 44, dz: -1, rest: 1.6 });
        for (var d = 0; d < F.drift.length; d++) {
            var q = F.drift[d];
            L.drift(this.node, q[0], q[1], q[2], q[3], { dz: -1, col: d % 2 ? '#bff6ffff' : F.twCol });
        }
        this.node.runAction(cc.sequence(cc.delayTime(2.2), cc.callFunc(function () {
            self.node.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                if (self.title.isVisible()) L.glowFlash(self.title, 0, -140, 420, 0, { op: 150, dz: 0.3 });
            }), cc.delayTime(4.6))));
        })));
    },
    /** Lơ lửng: lên xuống ±dy (moveBy đối xứng, không trôi chỗ) chu kỳ MH_FX.bobT, khởi sau delay; mỗi node một lần. */
    _bob: function (n, delay, dy) {
        if (!n || n._mhBob) return;
        n._mhBob = true;
        var h = MH_FX.bobT / 2;
        n.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.moveBy(h, 0, dy).easing(cc.easeSineInOut()),
                                                     cc.moveBy(h, 0, -dy).easing(cc.easeSineInOut()))));
        })));
    },
    update: function (dt) {
        this.island.update(dt);
        // Mining: đếm ngược tới 0 giờ theo thời gian game, đổi chữ mỗi 60 s; qua 0 giờ thì dựng lại cả chữ khu (SetupTournament)
        var tt = this.tourTimer.update(dt);
        if (tt) {
            MHLayout.setText(MHLayout.find(this.mining, 'TimeRemain'), tt);
            if (this.tourTimer.wrapped) MHLayout.setText(MHLayout.find(this.mining, 'frameMapBehind/mapName'), MHTour.islandText());
        }
        this._t = (this._t || 0) - dt;
        if (this._t > 0) return;
        this._t = 1;
        if (this._noAd > 0) this._noAd--;
        if (this.gemIsland && !this.gemIsland.isVisible() && !(this._noAd > 0) && MHLobbyPopups.freeGemOn()) this.gemIsland.setVisible(true);
    }
};
/**
 * SetData gốc: sao Challenge đủ mở khu z — GetZoneLevelData(0, z - 1) (n màn của các khu trước, sao cộng dồn tới màn 0
 * sao đầu tiên), n x 3 - Mathf.RoundToInt(n x 0,3f) <= sao (nhân float32 như gốc).
 */
MHHomeTab.starsEnough = function (z) {
    var d = MHProfile.zoneLevelData(0, z - 1), F = Math.fround || function (x) { return x; };
    return d.num * 3 - MHRules.roundEven(F(F(d.num) * F(0.3))) <= d.stars;
};
/** RateIslandBehavior.OnRateIslandClicked gốc: thoại tầng 0, mặt Graceful, OK / Later (gốc OK mở trang store).
 *  Bấm đảo Rate, hoặc StartSceneManager.Start khi cờ voteGamePopupFlag bật và đã qua ngày đầu. OK = In-App Review của
 *  Google Play ngay trong game (AppActivity.rateApp: ReviewManager.launchReviewFlow; Google tự quyết có hiện bảng hay
 *  không, cài ngoài Play thì không hiện gì). */
MHHomeTab.rateUs = function (lobby) {
    MHBattlePopups.dialog(lobby, { text: MHBattlePopups.loc('RATEUS_OFFER'), ok: 'OK', mood: 0,
                                   cancel: MHBattlePopups.loc('LATER'),
                                   onOk: function () {
                                       if (typeof NativeUtils !== 'undefined' && NativeUtils.rateApp) NativeUtils.rateApp();
                                   } });
};
/**
 * Anh 09/11 mục 17 "các thú trên zone chưa có action cho sinh động": hoạt cảnh đứng lặp mãi của hình quái sp (gọi mỗi lần
 * dựng hình mới; tỉ lệ / chỗ lúc gọi là gốc). Quái hệ FLY (MHRules.ELE_TEXT 5, vd bướm Magidustar): lơ lửng lên xuống +
 * vỗ cánh (khép ngang nhanh 2 nhịp ở đỉnh) + nghiêng nhẹ; quái đất: thở (cao lên / hẹp lại), nhún bật nhẹ có nén khi chạm
 * đất, quay nhìn sang bên rồi quay lại. Chu kỳ lệch theo id để nhiều quái không nhịp cùng lúc.
 */
/**
 * Đợt 9 (anh 09/11 "Thú hiển thị ở đảo adventure ở sảnh tab Battle nên dùng anim hướng thẳng như trong battle"): boss trên đảo
 * khu dùng bộ 3 khung CHÍNH DIỆN của trận (PokemonFront/<id>_0..2, việc 10; loại dáng MHBattleLayer.FRONT) thay ảnh nghiêng:
 * cỡ như trong trận so với ảnh nghiêng (trận: ảnh nghiêng ss 1,5 / khung chính diện ss 1 -> ở đảo ss nghiêng / 1,5 x FRONT_K),
 * chân đặt trên bóng 'bossShadow (1)' (bay / lơ lửng: cao hơn FRONT_LIFT), hoạt cảnh tại chỗ như trận nhưng chậm hơn: bước
 * 1-0-1-2 (FRONT_T.w giây / khung) + nhún mỗi bước, bay vỗ cánh 0-1-2-1 (FRONT_T.f) + lượn lên xuống, lơ lửng 1-0-1-2
 * (FRONT_T.o) + lượn. Khu chưa mở: khung 1 tô màu khoá, đứng yên như tượng. Trả true khi đã dựng.
 */
MHHomeTab.FRONT_K = 1;
MHHomeTab.FRONT_T = { w: 0.2, f: 0.12, o: 0.26 };
MHHomeTab.FRONT_LIFT = { g: 1, fly: 16 };
MHHomeTab.FRONT_BOB = { l: 4, b: 4, c: 3, h: 8, fly: 8 };
MHHomeTab.front = function (boss, id, locked, icon) {
    var v = boss && boss._vis, kind = MHBattleLayer.FRONT && MHBattleLayer.FRONT[id];
    if (boss && boss._fr) { boss._fr.removeFromParent(true); boss._fr = null; }
    if (!v || !kind || !(MHArt.size('PokemonFront/' + id + '_1').w > 0)) { if (v) v.setVisible(true); return false; }
    var ss = boss._def && boss._def.ss ? boss._def.ss[0] : 0.635, k = ss / 1.5 * MHHomeTab.FRONT_K;
    var fly = kind === 'f' || kind === 'o', sh = icon && MHLayout.find(icon, 'bossShadow (1)');
    var base = (sh ? sh.getPositionY() - boss.getPositionY() : -47) + (fly ? MHHomeTab.FRONT_LIFT.fly : MHHomeTab.FRONT_LIFT.g);
    var fr = boss._fr = new cc.Node(), sp = [], i;
    for (i = 0; i < 3; i++) {
        var nm = 'PokemonFront/' + id + '_' + i, s = MHArt.sprite(nm, [k, k]), z = MHArt.size(nm);
        s.setPositionY(base + s.getAnchorPoint().y * z.h * k);
        s.setVisible(i === 1);
        if (locked) MHArt.tint(s, MHLobbyPopups.LOCKED);
        fr.addChild(s, i);
        sp.push(s);
    }
    boss.addChild(fr, 1);
    MHLayout.restamp(fr);
    v.setVisible(false);
    if (locked) return true;
    var T = MHHomeTab.FRONT_T, show = function (j) { return cc.callFunc(function () { for (var q = 0; q < 3; q++) sp[q].setVisible(q === j); }); };
    var seq = fly && kind === 'f' ? [0, 1, 2, 1] : [1, 0, 1, 2], t = kind === 'f' ? T.f : (kind === 'o' ? T.o : T.w), acts = [];
    for (i = 0; i < seq.length; i++) acts.push(show(seq[i]), cc.delayTime(t));
    fr.runAction(cc.repeatForever(cc.sequence(acts)));
    var io = function (a) { return a.easing(cc.easeSineInOut()); }, h = fly ? MHHomeTab.FRONT_BOB.fly : (MHHomeTab.FRONT_BOB[kind] || 5);
    if (fly) fr.runAction(cc.repeatForever(cc.sequence(io(cc.moveBy(1.0, 0, h)), io(cc.moveBy(1.0, 0, -h)))));
    // nhún mỗi bước (2 bước / vòng khung): lên nhanh, xuống chậm
    else fr.runAction(cc.repeatForever(cc.sequence(cc.moveBy(t * 0.8, 0, h).easing(cc.easeSineOut()), cc.moveBy(t * 1.2, 0, -h).easing(cc.easeSineIn()))));
    return true;
};
MHHomeTab.IDLE_TAG = 7301;
MHHomeTab.idle = function (sp, id) {
    if (!sp || !sp.runAction) return;
    var m = MHData.monsters[id], fly = !!(m && m.ele && (m.ele[0] === 5 || m.ele[1] === 5));
    var sx = sp.getScaleX(), sy = sp.getScaleY(), x0 = sp.getPositionX(), y0 = sp.getPositionY();
    var io = function (a) { return a.easing(cc.easeSineInOut()); };
    var st = function (d, kx, ky) { return io(cc.scaleTo(d, sx * kx, sy * ky)); };
    var acts, wait = 0.4 + ((id || 0) % 5) * 0.23;
    if (fly) {
        acts = [cc.delayTime(wait),
            io(cc.moveBy(1.0, 0, 16)),
            st(0.11, 0.86, 1.03), st(0.11, 1, 1), st(0.11, 0.86, 1.03), st(0.11, 1, 1),
            io(cc.moveBy(1.0, 0, -16)),
            io(cc.rotateTo(0.7, -4)), io(cc.rotateTo(0.9, 4)), io(cc.rotateTo(0.6, 0)),
            io(cc.moveBy(0.9, 0, 12)),
            st(0.11, 0.86, 1.03), st(0.11, 1, 1),
            io(cc.moveBy(0.9, 0, -12)),
            st(0.16, -1, 1), cc.delayTime(1.0), st(0.16, 1, 1),
            cc.callFunc(function () { sp.setPosition(x0, y0); })];
    } else {
        acts = [cc.delayTime(wait),
            st(0.9, 0.97, 1.04), st(0.9, 1, 1), st(0.9, 0.97, 1.04), st(0.9, 1, 1),
            st(0.12, 1.06, 0.92),
            cc.spawn(cc.moveBy(0.22, 0, 30).easing(cc.easeSineOut()), st(0.22, 0.96, 1.05)),
            cc.moveBy(0.2, 0, -30).easing(cc.easeSineIn()),
            st(0.09, 1.07, 0.92), st(0.16, 1, 1),
            st(0.9, 0.97, 1.04), st(0.9, 1, 1),
            st(0.16, -1, 1), cc.delayTime(1.1), st(0.16, 1, 1),
            cc.callFunc(function () { sp.setPosition(x0, y0); })];
    }
    sp.stopActionByTag(MHHomeTab.IDLE_TAG);
    var a = cc.repeatForever(cc.sequence(acts));
    a.setTag(MHHomeTab.IDLE_TAG);
    sp.runAction(a);
};
