// FILE: src/jsGames/SkewerSort/SSBoard.js
/**
 * Bàn chơi Skewer Sort. Luật nằm hết ở SSCore (cùng bản bộ sinh màn đã cân bằng); file này chỉ lo vẽ, chạm và giờ.
 *
 * Giờ: t = giây thật từ lúc vào ván (quan tài chạy theo t, kể cả lúc ngưng giờ); used = giây đồng hồ màn đã tiêu
 * (Freeze ngưng cả used lẫn kiên nhẫn khách); hết giờ khi used >= time + bonus (Potion, hồi sinh) + quà khách.
 *
 * Vẽ: mỗi quầy là một node cố định (khay gỗ nông nhìn từ trên xuống như mockup, 3 xiên nằm trọn trong khay, 3 xiên
 * lớp sau lệch chéo + tối như nằm chồng bên dưới, lớp phủ khoá, quan tài = thân mở lót satin làm khay + nắp sập xuống);
 * đổi thế cờ thì chỉ setSpriteFrame / setVisible — không dựng lại node mỗi khung (JSB). Hiệu ứng sáng (fx_*) là sprite
 * cộng sáng chạy action rồi tự gỡ.
 * Logic đi trước, hình chạy theo: mỗi nước cập nhật thế cờ ngay rồi mới diễn hoạt cảnh; trong lúc diễn (busy) không
 * nhận chạm mới để hình không lệch thế cờ.
 */
/**
 * Hình học quầy (khung 1080): khay TW x TH (tools/ss_art.py TRAY_W / TRAY_H), cách nhau GX / GY; xiên 100 x 180 neo đáy
 * cán ở (làn LANE, FY); CY = tâm xiên mặt trước (điểm bay / gợi ý); UP = nhấc lên khi chọn. Khay có SẴN gờ gỗ trước
 * với 3 hốc (tools/ss_art.py ledge_tray): thân cao BOXH (tâm y BOXY), gờ bên dưới; mặt gờ (*_front) vẽ đè lên xiên nên
 * cán khuất sau gờ. Lớp sau KHÔNG vẽ chồng dưới xiên trước (anh 27/10: mờ bên dưới hay nhầm, bị đè là không tính được)
 * mà là 3 chip (miếng trên cùng của xiên lượt sau) nằm trong 3 hốc (tâm y NY, cỡ CHIP); chip ở lớp riêng trên mọi quầy
 * nên nắp quan tài / mạng nhện / băng không che. MK = 1080 / 1024: toạ độ mockup play_mock.png (1024 x 1536, gốc trên-trái) -> stage là (x * MK, HH - y * MK);
 * dải sạp trên (ss_top.webp) và thanh vật phẩm (ss_bar.webp) cắt thẳng từ mockup nên mọi thứ vẽ đè lên đều đo theo nó.
 */
var SSG = { TW: 330, TH: 208, GX: 12, GY: 6, LANE: 100, FY: -74, CY: 16, UP: 22, BOXH: 152, BOXY: 28, NY: -66, CHIP: 40,
            MK: 1080 / 1024 };

var SSBoard = cc.Layer.extend({
    ctor: function (scene, n) {
        this._super();
        var self = this;
        this.scene = scene;
        this.n = n;
        var ws = cc.director.getWinSize();
        this.K = ws.width / 1080;
        this.HH = ws.height / this.K;
        // ST: vùng an toàn trên (iOS dọc: Dynamic Island / tai thỏ, SSArt.safeTop; Android = 0). Dải sạp + HUD + khách + bảng
        // NEXT neo TY = HH - ST, bàn tính chỗ dưới đó (_boardArea); nền / viền cảnh báo / tuyết / băng rôn LEVEL vẫn theo HH
        this.ST = SSArt.safeTop(this.HH);
        this.TY = this.HH - this.ST;
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.addChild(this.stage);
        this._popups = [];
        this.stage.addChild(SSArt.background(this.HH), 0);

        var idx = n <= SSDefs.LEVELS ? n : SSDefs.LOOP_FROM + (n - SSDefs.LOOP_FROM) % (SSDefs.LEVELS - SSDefs.LOOP_FROM + 1);
        this.lv = JSON.parse(JSON.stringify(SSLevels[idx - 1]));
        this.s = SSCore.load(this.lv);
        this.o = SSCore.ordersInit(this.lv);
        this.t = 0;
        this.used = 0;
        this.bonus = 0;
        this.frozen = 0;
        this.playing = false;
        this.paused = false;
        this.over = null;
        this.busy = 0;
        this.aim = null;
        this.sel = -1;
        this.trayUsed = false;
        this._adUsed = {};                                  // vật phẩm đã lấy bằng video màn này (SSUi.buy: 1 lần / món)
        this._boosting = false;                             // hoạt cảnh vật phẩm đang chạy (_useBooster)
        this._warnMode = 0;
        this.moves = 0;
        this.idle = 0;
        this.prof = SSSave.get();

        this._buildHud();
        this._buildCustomers();
        this._buildBoard();
        this._buildBoosters();
        this._initTouch();
        this.scheduleUpdate();
        Analytics.logEvent('ss_level_start', 'L' + n);
        this.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(function () { self._intro(); })));
    },

    /* ── dựng ───────────────────────────────────────────────────────────────────────────────────────────────── */

    /**
     * Dải sạp trên y hệt mockup anh duyệt: ảnh ss_top.webp (biển HUD treo xích, mái che, đèn, chủ sạp, quầy, bảng NEXT)
     * neo mép trên; chỉ vẽ đè chữ / số HUD, nút pause + đồng hồ (cắt từ chính ảnh để nhún được), ruột thanh tiến độ trong
     * rãnh có sẵn. Toạ độ đo trên mockup của theme đang chọn (SSArt.L).
     */
    _buildHud: function () {
        var self = this, HH = this.HH, TY = this.TY, st = this.stage, MK = SSG.MK, L = SSArt.L;
        var top = new cc.Sprite(SSArt.TOP);
        top.setAnchorPoint(0.5, 1);
        var ts = 1080 / (top.getContentSize().width || 1080);
        top.setScale(ts);
        top.setPosition(540, TY);
        st.addChild(top, 11);
        if (this.ST > 0) {
            // iOS tai thỏ: dải sạp hạ ST; khoảng trên lấp bằng chính 10 hàng trời + xích trên cùng của ss_top (trên mép biển
            // HUD, dưới đàn dơi), lát xen kẽ lật dọc cho mép nối liền -> xích kéo dài lên đỉnh màn, không vẽ thêm
            var tw = top.getContentSize().width, TR = 10, y = TY, q = 0;
            while (y < HH) {
                var tile = new cc.Sprite(SSArt.TOP);
                tile.setTextureRect(cc.rect(0, 0, tw, TR));
                tile.setScale(ts, (q % 2 ? 1 : -1) * ts);   // lát sát dải: lật (đáy = hàng 0 nối liền đỉnh dải)
                tile.setPosition(540, y + TR * ts / 2 - 0.5);
                st.addChild(tile, 11);
                y += TR * ts - 0.5;
                q++;
            }
        }
        // chân quầy (ván + rèm + chân + bóng đổ, mép tan vào nền) dưới dải sạp, sau bàn quầy hàng: anh 27/10 "level 1 phần
        // gian hàng phía trên trông bị cắt cụt" — màn ít khay lộ mép cắt ss_top.webp, quầy như tấm ván lơ lửng
        var sk = new cc.Sprite(SSArt.SKIRT);
        sk.setAnchorPoint(0.5, 1);
        sk.setPosition(540, TY - L.skirt);                  // mép trên chân quầy: lấn dưới đáy dải sạp
        st.addChild(sk, 9);
        var pb = SSArt.imageButton('hud_pause', 104, function () { self.onBack(); });
        pb.setPosition(L.pause[0] * MK, TY - L.pause[1] * MK);
        st.addChild(pb, 20);
        var lt = SSArt.label(SSText.UI.level + ' ' + this.n, 46, { color: [255, 168, 50], shadow: [0, -4, 200] });
        this._fitW(lt, L.fitW);
        lt.setPosition(L.level[0] * MK, TY - L.level[1] * MK);
        st.addChild(lt, 20);
        var tier = this.lv.tier;
        var tc = { E: [140, 230, 120], N: [200, 180, 255], H: [255, 168, 50], X: [255, 90, 100] }[tier];
        var tl = SSArt.label(SSText.TIER[tier], 34, { color: tc, shadow: [0, -3, 200] });
        this._fitW(tl, L.fitW);
        tl.setPosition(L.tier[0] * MK, TY - L.tier[1] * MK);
        st.addChild(tl, 20);

        this.clockIcon = SSArt.sprite('hud_clock');
        this.clockIcon.setPosition(L.clock[0] * MK, TY - L.clock[1] * MK);
        this.clockIcon._s0 = 1;
        st.addChild(this.clockIcon, 20);
        this.timeLab = SSArt.label('0:00', 64, { color: [255, 240, 214], shadow: [0, -4, 200] });
        this.timeLab.setPosition(L.time[0] * MK, TY - L.time[1] * MK);
        this.timeLab.setCascadeOpacityEnabled(true);
        st.addChild(this.timeLab, 21);
        // viền đỏ phập phồng quanh màn lúc sắp hết giờ (anh 27/10: "thời gian chuyển sang đỏ và có nhấp nháy cảnh báo")
        this.warn = SSArt.sprite('ui_vignette');
        var wcs = this.warn.getContentSize();
        this.warn.setScale(1080 / (wcs.width || 256), HH / (wcs.height || 256));
        this.warn.setPosition(540, HH / 2);
        this.warn.setColor(cc.color(255, 24, 24));
        this.warn.setOpacity(0);
        this.warn.setVisible(false);
        st.addChild(this.warn, 300);
        this.iceIcon = SSUi.icon('ic_snow', 50);
        this.iceIcon.setPosition(L.ice[0] * MK, TY - L.ice[1] * MK);
        this.iceIcon.setVisible(false);
        st.addChild(this.iceIcon, 21);

        this.goalLab = SSArt.label('0/0', 44, { color: [255, 240, 214], shadow: [0, -4, 200] });
        this.goalLab.setPosition(L.goal[0] * MK, TY - L.goal[1] * MK);
        st.addChild(this.goalLab, 20);
        var fill = SSArt.sprite('ui_white');               // ruột cam trong rãnh thanh tiến độ có sẵn trên biển
        fill.setAnchorPoint(0, 0.5);
        fill.setPosition(L.fill[0] * MK, TY - L.fill[2] * MK);
        fill.setColor(cc.color(255, 150, 30));
        fill.setScale(0, 11 * MK / 8);
        st.addChild(fill, 20);
        var fw = (L.fill[1] - L.fill[0]) * MK / 8;
        this.goalBar = { setValue: function (v) { fill.setScaleX(fw * Math.max(0, Math.min(1, v))); } };
    },

    /** Thu nhãn cho vừa bề ngang w (chữ dài như "LEVEL 100" trong ô biển HUD). */
    _fitW: function (l, w) {
        var cw = l.getContentSize().width * l.getScale();
        if (cw > w) l.setScale(l.getScale() * w / cw);
    },

    /**
     * Khách đứng SAU quầy như mockup: tượng khách trong custLayer (z 14) giữa ảnh dải sạp (z 11) và lớp mặt quầy +
     * bí ngô band_front (z 16, cắt từ cùng ảnh nên khít); bong bóng / thanh giây z 17; chân dung hàng chờ vào 3 ô bảng NEXT.
     */
    _buildCustomers: function () {
        var st = this.stage, TY = this.TY, MK = SSG.MK, L = SSArt.L;
        this.counterTop = TY - L.counter * MK;
        this.custBase = this.counterTop - 18;               // đáy tượng khuất sau mặt quầy
        this.custY = TY - L.face * MK;                      // tầm mặt khách (chữ bay, loé)
        this.custLayer = new cc.Node();
        st.addChild(this.custLayer, 14);
        var front = SSArt.sprite('band_front');
        front.setAnchorPoint(0.5, 0);
        front.setPosition(540, TY - L.cut * MK);
        st.addChild(front, 16);
        this.views = {};
        this.slotUsed = [null, null];
        this.queueNode = new cc.Node();
        st.addChild(this.queueNode, 18);
        this._queueKey = '';
        this._bandLife();
    },

    /** Dải sạp sống động: đèn chập chờn (bí ngô / dây đèn Noel), bọt xanh sủi từ vạc của Hazel / hơi bốc từ ca cacao. */
    _bandLife: function () {
        var st = this.stage, TY = this.TY, MK = SSG.MK, L = SSArt.L, lc = L.lampColor, fz = L.fizz;
        L.lamps.forEach(function (q, i) {
            var g = SSArt.fx('fx_glow'), d = 0.45 + (i % 3) * 0.22;
            g.setColor(cc.color(lc[0], lc[1], lc[2]));
            g.setScale(0.55);
            g.setPosition(q[0] * MK, TY - q[1] * MK);
            g.setOpacity(90);
            st.addChild(g, 12);
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(d, 160), cc.fadeTo(d * 0.7, 70), cc.fadeTo(d * 0.5, 130),
                                                     cc.fadeTo(d, 80))));
        });
        for (var i = 0; i < 6; i++) this._bubble(fz[0] * MK, TY - fz[1] * MK, i * 0.4, fz);
    },

    _bubble: function (cx, cy, delay, fz) {
        var b = SSArt.fx('fx_glow'), T = 1.2 + Math.random() * 0.8, s0 = fz[5];
        // fz[6..9] (tuỳ chọn): bề ngang rải, độ cao bay tối thiểu + thêm ngẫu nhiên, độ lệch ngang khi bay
        var sp = fz[6] || 70, r0 = fz[7] || 70, rv = fz[8] === undefined ? 50 : fz[8], dr = fz[9] === undefined ? 30 : fz[9];
        b.setColor(cc.color(fz[2], fz[3], fz[4]));
        b.setOpacity(0);
        this.stage.addChild(b, 12);
        b.runAction(cc.repeatForever(cc.sequence(
            cc.delayTime(delay),
            cc.callFunc(function () {
                b.setPosition(cx + (Math.random() - 0.5) * sp, cy);
                b.setScale(s0 + Math.random() * s0);
            }),
            cc.spawn(cc.moveBy(T, (Math.random() - 0.5) * dr, r0 + Math.random() * rv).easing(cc.easeSineOut()),
                     cc.sequence(cc.fadeTo(T * 0.25, 230), cc.delayTime(T * 0.35), cc.fadeTo(T * 0.4, 0))))));
    },

    /**
     * Hazel nằm sẵn trong ảnh dải sạp (đúng dáng khuấy vạc của mockup) nên không đổi dáng nữa: vui = sao bắn từ vạc,
     * buồn = khói tím từ vạc. hold > 0 thì sau hold giây coi như về dáng thường.
     */
    _hz: function (pose, hold) {
        var self = this, MK = SSG.MK, x = SSArt.L.host[0] * MK, y = this.TY - SSArt.L.host[1] * MK;
        if (pose === 'happy' && this._hzPose !== 'happy') this._burst(this.stage, x, y, 7, 0, 0.6, SSArt.L.hostArc);
        else if (pose === 'sad' && this._hzPose !== 'sad') this._smoke(this.stage, x, y - 10, 0.45);
        this._hzPose = pose;
        this.stopActionByTag(31);
        if (hold) {
            var a = cc.sequence(cc.delayTime(hold), cc.callFunc(function () { self._hzPose = 'idle'; }));
            a.setTag(31);
            this.runAction(a);
        }
    },

    _buildBoard: function () {
        this.board = new cc.Node();
        this.stage.addChild(this.board, 10);
        this.sv = [];
        for (var k = 0; k < this.lv.stalls.length; k++) this.sv.push(this._makeStall(k));
        this._layout(false);
        for (var j = 0; j < this.sv.length; j++) this._refreshStall(j);
        this._updateHud();
        this._ambience();
    },

    /**
     * Đom đóm / tàn lửa bay lững lờ trên bàn (Halloween) hoặc tuyết rơi khắp màn (Noel) + sao lấp lánh trên xiên: action
     * dựng một lần, không vẽ lại mỗi khung.
     */
    _ambience: function () {
        var self = this, A = this._boardArea();
        if (SSArt.T.embers) for (var i = 0; i < 12; i++) this._ember(A, Math.random() * 4);
        if (SSArt.T.snow) SSArt.snow(this.stage, this.HH, 19);
        this.board.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { self._twinkle(); }))));
    },

    _ember: function (A, delay) {
        var e = SSArt.fx('fx_ember'), T = 4 + Math.random() * 3;
        e.setColor(Math.random() < 0.35 ? cc.color(200, 150, 255) : cc.color(255, 190, 110));
        e.setOpacity(0);
        this.stage.addChild(e, 10);                         // cùng z bàn nhưng thêm sau: bay trên khay, dưới dải sạp
        e.runAction(cc.repeatForever(cc.sequence(
            cc.delayTime(delay),
            cc.callFunc(function () {
                e.setPosition(30 + Math.random() * 1020, A.bottom - 40 + Math.random() * (A.top - A.bottom));
                e.setScale(0.3 + Math.random() * 0.4);
            }),
            cc.spawn(cc.moveBy(T, (Math.random() - 0.5) * 180, 160 + Math.random() * 120).easing(cc.easeSineInOut()),
                     cc.sequence(cc.fadeTo(T * 0.3, 200), cc.delayTime(T * 0.4), cc.fadeTo(T * 0.3, 0))))));
    },

    /** Một ngôi sao loé trên một xiên ngẫu nhiên đang lộ (kẹo bóng lên). */
    _twinkle: function () {
        if (this.over || !this.sv.length) return;
        var k = (Math.random() * this.sv.length) | 0, v = this.sv[k], i = (Math.random() * 3) | 0;
        if (!this.s.f[k * 3 + i] || this.s.lk[k] > 0 || !v.front[i].isVisible() || (v.lid && !v.open)) return;
        this._glint(v.node, (i - 1) * SSG.LANE + (Math.random() - 0.5) * 44, SSG.FY + 50 + Math.random() * 110,
                    0.2 + Math.random() * 0.16);
    },

    _glint: function (parent, x, y, s) {
        var st = SSArt.fx('fx_star');
        st.setPosition(x, y);
        st.setScale(0);
        st.setRotation(Math.random() * 90);
        parent.addChild(st, 13);
        st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, s), cc.rotateBy(0.44, 50)),
                                 cc.spawn(cc.scaleTo(0.22, 0), cc.rotateBy(0.22, 25)), cc.removeSelf(true)));
    },

    _boardArea: function () {
        return { top: this.TY - SSArt.L.cut * SSG.MK - 12, bottom: SSArt.L.barTop };   // dưới mép quầy, trên thanh vật phẩm
    },

    /** Đặt vị trí quầy theo SSCore.layout + co bàn cho vừa vùng giữa. */
    /** Chỗ từng quầy (toạ độ bàn) + cỡ / tâm bàn theo thế bày hiện tại. */
    _layoutCalc: function () {
        var P = SSCore.layout(this.lv), rows = 0, k, G = SSG, pos = [];
        for (k = 0; k < P.length; k++) rows = Math.max(rows, P[k].r + 1);
        var natH = rows * G.TH + (rows - 1) * G.GY, A = this._boardArea();
        for (k = 0; k < P.length; k++) pos.push(cc.p((P[k].x - 1) * (G.TW + G.GX), ((rows - 1) / 2 - P[k].r) * (G.TH + G.GY)));
        return { pos: pos, sc: Math.min(1, (A.top - A.bottom) / natH), cy: (A.top + A.bottom) / 2 };
    },

    _layout: function (anim) {
        var L = this._layoutCalc(), G = SSG, sc = L.sc, cy = L.cy, k;
        for (k = 0; k < L.pos.length; k++) {
            var x = L.pos[k].x, y = L.pos[k].y;
            this.sv[k].home = L.pos[k];
            if (anim) {
                this.sv[k].node.runAction(cc.moveTo(0.3, x, y).easing(cc.easeSineOut()));
                this.sv[k].tab.runAction(cc.moveTo(0.3, x, y + G.NY).easing(cc.easeSineOut()));
            } else {
                this.sv[k].node.setPosition(x, y);
                this.sv[k].tab.setPosition(x, y + G.NY);
            }
        }
        if (anim) this.board.runAction(cc.spawn(cc.scaleTo(0.3, sc), cc.moveTo(0.3, 540, cy)));
        else { this.board.setScale(sc); this.board.setPosition(540, cy); }
        this.bScale = sc;
        this.bY = cy;
    },

    _makeStall: function (k) {
        var st = this.lv.stalls[k], node = new cc.Node(), v = { node: node, front: [], next: [], k: k }, G = SSG;
        this.board.addChild(node, 1);
        var tab = new cc.Node();                            // 3 chip "lượt sau" trong 3 hốc của gờ, lớp trên mọi quầy
        this.board.addChild(tab, 5);
        v.tab = tab;
        var bg = SSArt.sprite(st.shutter ? 'ob_coffin' : 'ui_stall');   // quan tài: thân mở lót satin chính là khay
        node.addChild(bg, 0);
        var lip = SSArt.sprite(st.shutter ? 'ob_coffin_front' : 'ui_stall_front');   // mặt gờ đè lên cán xiên
        lip.setAnchorPoint(0.5, 0);
        lip.setPosition(0, -G.TH / 2);
        node.addChild(lip, 4);
        if (st.extra) {
            var bk = SSUi.icon('bo_tray', 60);
            bk.setPosition(G.TW / 2 - 14, G.TH / 2 - 8);
            node.addChild(bk, 8);
        }
        for (var i = 0; i < 3; i++) {
            var x = (i - 1) * G.LANE;
            var c = SSArt.sprite('chip_01');
            c.setPosition(x, 0);
            tab.addChild(c, 1);
            v.next.push(c);
            var glow = SSArt.fx('fx_glow');                 // khách đang cần: quầng cam cộng sáng phập phồng
            glow.setColor(cc.color(255, 150, 40));
            glow.setScale(1.0, 1.6);
            glow.setPosition(x, G.CY);
            glow.setVisible(false);
            glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 110), cc.fadeTo(0.7, 255))));
            node.addChild(glow, 2);
            var f = SSArt.item(1);
            f.setAnchorPoint(0.5, 0);
            f.setPosition(x, G.FY);
            node.addChild(f, 3);
            f._glow = glow;
            v.front.push(f);
        }
        var badge = SSArt.s9('ui_panel_dark', 70, 48);      // số lớp còn lại, góc phải trên như mockup
        badge.setPosition(G.TW / 2 - 12, G.TH / 2 - 8);
        node.addChild(badge, 6);
        var bl = SSArt.label('+0', 32, { color: [230, 210, 255] });
        bl.setPosition(G.TW / 2 - 12, G.TH / 2 - 7);
        node.addChild(bl, 7);
        v.layBadge = badge;
        v.layLab = bl;
        if (st.lock) this._makeLock(v, st.lock);
        if (st.shutter) this._makeCoffin(v);
        v.prevLk = this.s.lk[k];
        return v;
    },

    _makeLock: function (v, lock) {
        var ov = new cc.Node();
        v.node.addChild(ov, 9);
        var sp;
        if (lock.kind === 'web') {
            sp = SSArt.sprite('ob_web');                    // khay mạng nhện ZPS cùng cỡ khay: đè khít
        } else if (lock.kind === 'stone') {
            sp = SSArt.sprite('ob_rock');
            sp.setPosition(0, SSG.BOXY - 4);
        } else {
            sp = SSArt.sprite('ob_bandage');                // khay quấn băng ZPS cùng cỡ khay, tay zombie thò ra vẫy
            var z = SSUi.icon('ic_zombie', 92);
            z.setPosition(-SSG.TW / 2 + 44, SSG.BOXY + 20);
            z.setRotation(-12);
            z.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.7, -20).easing(cc.easeSineInOut()),
                                                     cc.rotateTo(0.7, -6).easing(cc.easeSineInOut()))));
            ov.addChild(z, 2);
        }
        ov.addChild(sp, 1);
        var b = SSArt.sprite('ui_badge');
        b.setScale(1.5);
        b.setPosition(0, SSG.BOXY);
        ov.addChild(b, 3);
        var l = SSArt.label(String(this.s.lk[v.k]), 52, { color: [255, 255, 255] });
        l.setPosition(0, SSG.BOXY + 2);
        ov.addChild(l, 4);
        v.lock = ov;
        v.lockLab = l;
        v.lockKind = lock.kind;
    },

    /** Quan tài: thân mở (lót satin) là khay của quầy (_makeStall); nắp cỡ phần thân sập xuống phủ kín khi đóng (gờ 3 hốc
     *  vẫn lộ), nhấc ra khi mở. */
    _makeCoffin: function (v) {
        var lid = SSArt.sprite('ob_lid');
        lid.setPosition(0, SSG.BOXY);
        v.node.addChild(lid, 10);
        v.lid = lid;
        var tag = new cc.Node();
        var tb = SSArt.s9('ui_panel_dark', 112, 52);
        tag.addChild(tb);
        var ti = SSUi.icon('ic_clock', 38);
        ti.setPosition(-28, 0);
        tag.addChild(ti, 1);
        var tl = SSArt.label('0', 36, { color: [255, 230, 190] });
        tl.setPosition(18, 1);
        tag.addChild(tl, 1);
        tag.setPosition(0, SSG.TH / 2 - 4);
        v.node.addChild(tag, 11);
        v.tag = tag;
        v.tagLab = tl;
        v.open = null;
    },

    _buildBoosters: function () {
        var self = this, ids = SSDefs.SHOWN, MK = SSG.MK;
        this.bv = {};
        var bar = new cc.Sprite(SSArt.BAR);                 // thanh gỗ + 4 ô trống của mockup
        bar.setAnchorPoint(0.5, 0);
        bar.setScale(1080 / (bar.getContentSize().width || 1080));
        bar.setPosition(540, 0);
        this.stage.addChild(bar, 19);
        var TX = SSArt.L.bar, TY = TX[4];                   // tâm 4 ô trên mockup (x), tâm dọc TY
        for (var i = 0; i < ids.length; i++) {
            var id = ids[i];
            var node = new cc.Node();
            node.setPosition(ids.length === 4 ? TX[i] * MK : 540 + (i - (ids.length - 1) / 2) * 236, (1536 - TY) * MK);
            this.stage.addChild(node, 20);
            var glow = SSArt.fx('fx_glow');                 // đang ngắm: quầng cam cộng sáng sau ô
            glow.setColor(cc.color(255, 160, 40));
            glow.setScale(2.0);
            glow.setVisible(false);
            node.addChild(glow, 0);
            var ic = SSUi.icon('bo_' + id, 124);
            ic.setPosition(0, 18);
            node.addChild(ic, 2);
            var badge = SSArt.sprite('ui_badge');
            badge.setPosition(70, 90);
            node.addChild(badge, 3);
            var cl = SSArt.label('0', 36);
            cl.setPosition(70, 91);
            node.addChild(cl, 4);
            var plus = SSArt.sprite('ui_badge_green');
            plus.setPosition(70, 90);
            node.addChild(plus, 3);
            var pg = SSArt.sprite('gl_plus');
            pg.setScale(0.5);
            pg.setPosition(70, 90);
            node.addChild(pg, 4);
            var lock = SSUi.icon('ic_lock', 70);
            lock.setPosition(0, 24);
            node.addChild(lock, 5);
            var ll = SSArt.label('LV ' + SSDefs.UNLOCK[id], 32, { color: [230, 210, 255], shadow: true });
            ll.setPosition(0, -24);
            node.addChild(ll, 5);
            var nm = SSArt.label(SSText.BOOST[id].name, 32, { color: [255, 240, 214], shadow: [0, -3, 200] });
            this._fitW(nm, 168);
            nm.setPosition(0, -66);
            node.addChild(nm, 5);
            this.bv[id] = { node: node, glow: glow, ic: ic, badge: badge, cl: cl, plus: plus, pg: pg, lock: lock, ll: ll };
            (function (bid, n2) {
                var l = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: true,
                    onTouchBegan: function (t) {
                        if (self._popups.length) return false;
                        var p = n2.convertToNodeSpace(t.getLocation());
                        if (Math.abs(p.x) > 95 || Math.abs(p.y) > 102) return false;
                        n2.runAction(cc.scaleTo(0.06, 0.92));
                        return true;
                    },
                    onTouchEnded: function () {
                        n2.runAction(cc.scaleTo(0.08, 1));
                        self._tapBooster(bid);
                    },
                    onTouchCancelled: function () { n2.runAction(cc.scaleTo(0.08, 1)); }
                });
                cc.eventManager.addListener(l, n2);
            })(id, node);
        }
        // chữ lúc ngắm vật phẩm (Hammer / Bone Key): hai dòng trên nền tím tối mờ (anh 27/10: chữ vàng nằm thẳng trên bàn
        // "hơi khó nhìn vì ko có slot tối nhẹ bên dưới"); nền dựng lại theo bề ngang chữ mỗi lần đổi (_setAim)
        this.aimTip = new cc.Node();
        this.aimTip.setPosition(540, 300);
        this.aimTip.setVisible(false);
        this.stage.addChild(this.aimTip, 22);
        this.aimLab = SSArt.label('', 46, { color: [255, 220, 120], shadow: true });
        this.aimLab.setPosition(0, 22);
        this.aimTip.addChild(this.aimLab, 1);
        this.aimSub = SSArt.label(SSText.UI.cancelAim, 34, { color: [214, 196, 240] });
        this.aimSub.setPosition(0, -30);
        this.aimTip.addChild(this.aimSub, 1);
        this.aimBg = null;
        this._refreshBoosters();
    },

    _refreshBoosters: function () {
        for (var id in this.bv) {
            var b = this.bv[id], open = SSSave.unlocked(id) && !(this._flyIn && this._flyIn[id]), n = this.prof.bag[id] || 0;
            var spent = id === 'tray' && this.trayUsed;      // khay phụ đã ra: mờ tới hết màn
            b.lock.setVisible(!open);
            b.ll.setVisible(!open);
            b.ic.setColor(!open ? cc.color(70, 60, 90) : spent ? cc.color(120, 110, 140) : cc.color(255, 255, 255));
            b.badge.setVisible(open && n > 0);
            b.cl.setVisible(open && n > 0);
            SSArt.setText(b.cl, String(n));
            b.plus.setVisible(open && n <= 0 && !spent);
            b.pg.setVisible(open && n <= 0 && !spent);
            b.glow.setVisible(this.aim === id);
        }
    },

    /* ── vẽ thế cờ ─────────────────────────────────────────────────────────────────────────────────────────── */

    _wanted: function () {
        var w = {};
        if (this.o) this.o.seats.forEach(function (c) {
            if (c.need) c.need.forEach(function (x, i) { if (x && !c.got[i]) w[x] = 1; });
        });
        return w;
    },

    _setItem: function (sp, x) {
        if (!x) { sp.setVisible(false); return; }
        var f = SSArt.itemFrame(x);
        if (f && sp._x !== x) { sp.setSpriteFrame(f); sp._x = x; }
        sp.setVisible(true);
    },

    /** Vẽ lại một quầy theo thế cờ. mode 'advance' = lớp sau vừa trồi lên (hoạt cảnh từ chỗ lớp sau ra trước). */
    _refreshStall: function (k, mode) {
        var v = this.sv[k], s = this.s, b = k * 3, L = s.L[k], li = s.li[k], nx = li < L.length ? L[li] : null, G = SSG;
        var want = this._wanted();
        for (var i = 0; i < 3; i++) {
            var f = v.front[i], x = s.f[b + i], lx = (i - 1) * G.LANE;
            f.stopAllActions();
            f.setPosition(lx, G.FY);
            f.setScale(1);
            f.setColor(cc.color(255, 255, 255));
            f.setOpacity(255);
            this._setItem(f, x);
            if (mode === 'advance' && x) {                  // lớp sau trồi lên: từ hốc ở gờ lớn dần lên chỗ
                f.setPosition(lx, G.NY - 20);
                f.setScale(0.4);
                f.setOpacity(0);
                f.runAction(cc.spawn(cc.moveTo(0.24, lx, G.FY).easing(cc.easeBackOut()),
                                     cc.scaleTo(0.24, 1), cc.fadeIn(0.12)));
            }
            f._glow.setVisible(!!(x && want[x]) && !(s.lk[k] > 0));
            var c = v.next[i], nxi = nx ? nx[i] : 0, cf = nxi ? cc.spriteFrameCache.getSpriteFrame('chip_' + (nxi < 10 ? '0' : '') + nxi) : null;
            c.stopAllActions();
            c.setVisible(!!cf);
            if (cf && c._x !== nxi) { c.setSpriteFrame(cf); c._x = nxi; }
            c.setScale(G.CHIP / 64);
            if (cf && mode === 'advance') { c.setScale(0); c.runAction(cc.scaleTo(0.2, G.CHIP / 64).easing(cc.easeBackOut())); }
        }
        var rest = L.length - li;
        v.tab.setVisible(!!nx);
        v.layBadge.setVisible(rest > 0);
        v.layLab.setVisible(rest > 0);
        SSArt.setText(v.layLab, '+' + rest);
        this._refreshLock(k);
    },

    _refreshAll: function () {
        for (var k = 0; k < this.sv.length; k++) this._refreshStall(k);
        this._updateHud();
    },

    _refreshGlow: function () {
        var want = this._wanted(), s = this.s;
        for (var k = 0; k < this.sv.length; k++) {
            for (var i = 0; i < 3; i++) {
                var x = s.f[k * 3 + i];
                this.sv[k].front[i]._glow.setVisible(!!(x && want[x]) && !(s.lk[k] > 0));
            }
        }
    },

    _refreshLock: function (k) {
        var v = this.sv[k];
        if (!v.lock) return;
        var n = this.s.lk[k];
        if (n === v.prevLk) return;
        var prev = v.prevLk;
        v.prevLk = n;
        if (n > 0) {
            v.lock.setVisible(true);
            v.lock.setOpacity(255);
            v.lock.setScale(1);
            SSArt.setText(v.lockLab, String(n));
            v.lock.runAction(cc.sequence(cc.scaleTo(0.08, 1.08), cc.scaleTo(0.12, 1)));
            if (n < prev) {
                SSSound.play(v.lockKind === 'stone' ? 'crack' : 'tear');
                this._smoke(v.node, 0, -30, 0.55);
            } else if (n > prev) SSSound.play('creak');
        } else {
            v.lock.setCascadeOpacityEnabled(true);
            v.lock.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, 1.3), cc.fadeOut(0.3)), cc.hide()));
            SSSound.play(v.lockKind === 'stone' ? 'crack' : 'tear');
            this._smoke(v.node, 0, -20, 1);
            this._flash(v.node, 0, SSG.CY, 0.8, 0.05);
        }
    },

    _updateHud: function () {
        var left = Math.max(0, this._limit() - this.used), sec = Math.ceil(left);
        if (sec !== this._lastSec) {
            this._lastSec = sec;
            var low = sec <= 10 && this.playing && this.frozen <= 0;
            if (!this._rolling) {
                SSArt.setText(this.timeLab, Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2));
                this.timeLab.setColor(this.frozen > 0 ? cc.color(140, 220, 255) : low ? cc.color(255, 70, 70) : cc.color(255, 240, 214));
            }
            if (low && sec > 0 && this.playing && !this._rolling) {
                SSSound.play('tick');
                this.clockIcon.runAction(cc.sequence(cc.scaleTo(0.1, 1.25 * this.clockIcon._s0), cc.scaleTo(0.15, this.clockIcon._s0)));
                // sắp hết giờ: số đỏ nảy lên rồi chớp tắt mỗi giây
                this.timeLab.stopActionByTag(93);
                this.timeLab.setScale(1);
                this.timeLab.setOpacity(255);
                var bl = cc.sequence(cc.scaleTo(0.08, 1.35), cc.scaleTo(0.2, 1), cc.fadeTo(0.12, 50), cc.fadeTo(0.14, 255));
                bl.setTag(93);
                this.timeLab.runAction(bl);
            }
            this._timeWarn(low && sec > 0, sec <= 5);
        }
        var goal = this.lv.goal, done = goal - this.s.left;
        SSArt.setText(this.goalLab, done + '/' + goal);
        this.goalBar.setValue(done / goal, SSBoard.GOAL_COL);
    },

    /** Viền đỏ phập phồng khi sắp hết giờ (<= 10 s), dồn dập hơn ở <= 5 s; tắt khi đủ giờ / thắng / thua. */
    _timeWarn: function (on, fast) {
        var mode = on ? (fast ? 2 : 1) : 0;
        if (!this.warn || mode === this._warnMode) return;
        this._warnMode = mode;
        this.warn.stopAllActions();
        if (!mode) { this.warn.setVisible(false); this.warn.setOpacity(0); return; }
        var d = mode === 2 ? 0.25 : 0.5;
        this.warn.setVisible(true);
        this.warn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(d, mode === 2 ? 210 : 160), cc.fadeTo(d, 30))));
    },

    _limit: function () { return this.lv.time + this.bonus + (this.o ? this.o.bonus : 0); },

    /** Giờ màn còn lại cho bộ khách (đơn mới không hứa dài hơn số này — SSCore.startStage). */
    _syncLeft: function () { if (this.o) this.o.timeLeft = this._limit() - this.used; },

    /* ── khách ─────────────────────────────────────────────────────────────────────────────────────────────── */

    /** x tâm tượng khách: giữa thú cưng của chủ sạp (mèo / tuần lộc) và bảng NEXT — khách che thú cưng là sai chiều sâu. */
    _seatX: function (slot) {
        var n = this.o ? this.o.seatN : 1, L = SSArt.L;
        return n >= 2 ? L.seat2[slot === 0 ? 0 : 1] : L.seat1;
    },

    _makeSeat: function (c, slot) {
        var self = this, T = SSText.KINDS[c.kind], two = this.o.seatN >= 2, x = this._seatX(slot);
        // tượng: holder trượt vào, tượng nhún bên trong (moveTo + moveBy cùng một node là đá nhau)
        var holder = new cc.Node();
        holder.setPosition(x, this.custBase);
        holder.setCascadeOpacityEnabled(true);
        this.custLayer.addChild(holder);
        var av = SSArt.sprite('cust_' + c.kind), cs = av.getContentSize();
        // 1 ghế 246 (cũ 262): chừa chỗ cho bong bóng trên đầu dưới biển HUD
        var sc = SSArt.L.av[two ? 1 : 0] / Math.max(1, Math.max(cs.width, cs.height));
        av.setAnchorPoint(0.5, 0);
        av.setScale(sc);
        holder.addChild(av);
        av.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.8, 0, 8).easing(cc.easeSineInOut()),
                                                  cc.moveBy(0.8, 0, -8).easing(cc.easeSineInOut()))));
        var node = new cc.Node();
        node.setPosition(x, 0);
        node.setCascadeOpacityEnabled(true);
        this.stage.addChild(node, 17);
        var v = { node: node, holder: holder, av: av, c: c, slot: slot, two: two, x: x, avH: cs.height * sc,
                  needKey: '', stageKey: -1, name: T.name };
        v.bubble = new cc.Node();                           // vị trí + cỡ do _placeBubbles (dàn chung mọi ghế)
        node.addChild(v.bubble, 1);
        v.bubIn = new cc.Node();                            // nảy / nhịp / thở của riêng bong bóng
        v.bubble.addChild(v.bubIn, 1);
        v.bw = two ? 150 : 180;                             // thanh giây xanh trên mặt quầy như "15s" của mockup
        v.bar = SSArt.bar(v.bw, 36);
        node.addChild(v.bar, 3);
        v.secLab = SSArt.label('', 30, { color: [255, 255, 255], shadow: [0, -3, 200] });
        node.addChild(v.secLab, 3);
        v.dots = new cc.Node();
        node.addChild(v.dots, 3);
        this.views[c.idx] = v;                              // _placeBubbles cần thấy ghế mới ngay
        this._drawNeeds(v);
        // khách tới phải gây chú ý (anh 27/10): trượt vào + nhảy lên một cái, loé sáng, bong bóng bật ra rồi nhịp hai
        // lần kèm quầng vàng, xiên khách cần trên bàn loé sao (mắt người chơi đang ở bàn)
        node.setPositionX(x + 700);
        holder.setPositionX(x + 700);
        node.runAction(cc.moveTo(0.35, x, 0).easing(cc.easeBackOut()));
        holder.runAction(cc.sequence(cc.moveTo(0.35, x, this.custBase).easing(cc.easeBackOut()),
                                     cc.moveBy(0.12, 0, 30).easing(cc.easeSineOut()),
                                     cc.moveBy(0.2, 0, -30).easing(cc.easeSineIn())));
        this._flash(this.stage, x, this.custY + 20, 0.75, 0.35);
        v.bubIn.setScale(0);
        v.bubIn.runAction(cc.sequence(cc.delayTime(0.35), cc.scaleTo(0.22, 1.15).easing(cc.easeBackOut()),
                                      cc.scaleTo(0.1, 1), cc.scaleTo(0.14, 1.1), cc.scaleTo(0.14, 1),
                                      cc.scaleTo(0.14, 1.1), cc.scaleTo(0.14, 1),
                                      cc.callFunc(function () { self._breathe(v); })));
        var halo = SSArt.fx('fx_glow');
        halo.setColor(cc.color(255, 200, 90));
        halo.setScale(v.bodyW / 128 * 1.25, 160 / 126 * 1.7);
        halo.setOpacity(0);
        v.bubble.addChild(halo, 0);
        halo.runAction(cc.sequence(cc.delayTime(0.35), cc.fadeTo(0.15, 230), cc.fadeTo(0.35, 70), cc.fadeTo(0.2, 200),
                                   cc.fadeTo(0.5, 0), cc.removeSelf(true)));
        this.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { self._sparkWanted(c); })));
        return v;
    },

    /** Bong bóng "thở" nhẹ suốt lúc khách chờ (RepeatForever chạy riêng, không nằm trong Sequence). */
    _breathe: function (v) {
        v.bubIn.stopAllActions();
        v.bubIn.setScale(1);
        v.bubIn.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, 1.04).easing(cc.easeSineInOut()),
                                                       cc.scaleTo(0.9, 1).easing(cc.easeSineInOut()))));
    },

    /** Sao loé trên các xiên đang lộ mà khách c cần (chưa giao). */
    _sparkWanted: function (c) {
        if (!c.need || this.over) return;
        var want = {}, s = this.s, G = SSG;
        c.need.forEach(function (x, i) { if (x && !c.got[i]) want[x] = 1; });
        for (var k = 0; k < this.sv.length; k++) {
            if (s.lk[k] > 0) continue;
            var p = this.sv[k].node.getPosition();
            for (var i = 0; i < 3; i++) {
                if (want[s.f[k * 3 + i]]) this._burst(this.board, p.x + (i - 1) * G.LANE, p.y + G.CY, 5, i * 0.05, 0.45);
            }
        }
    },

    /**
     * Dàn bong bóng mọi ghế (anh 27/10: "box chat và khách không đè lên nhau"): bong bóng nằm TRÊN ĐẦU khách, đuôi chỉ
     * xuống, đáy đuôi cách đỉnh tượng 10; hai ghế thì đẩy ngang cho khỏi chồng, cả cụm nằm giữa mèo (372) và bảng NEXT
     * (902), không vừa thì thu nhỏ dần. 1 ghế cỡ 0,8, 2 ghế 0,62.
     */
    _placeBubbles: function () {
        var vs = [], id;
        for (id in this.views) if (this.views[id].bodyW) vs.push(this.views[id]);
        if (!vs.length) return;
        vs.sort(function (a, b) { return a.x - b.x; });
        var L = SSArt.L.bub[0], R = SSArt.L.bub[1], sc = vs.length > 1 || vs[0].two ? 0.62 : 0.8, cx = [], i, n = vs.length - 1;
        for (var guard = 0; guard < 12; guard++) {
            for (i = 0; i < vs.length; i++) cx[i] = vs[i].x;
            for (i = 1; i < vs.length; i++) {
                var ov = cx[i - 1] + vs[i - 1].bodyW * sc / 2 + 10 - (cx[i] - vs[i].bodyW * sc / 2);
                if (ov > 0) { cx[i - 1] -= ov / 2; cx[i] += ov / 2; }
            }
            var sh = Math.max(0, cx[n] + vs[n].bodyW * sc / 2 - R);
            for (i = 0; i < vs.length; i++) cx[i] -= sh;
            sh = Math.max(0, L - (cx[0] - vs[0].bodyW * sc / 2));
            for (i = 0; i < vs.length; i++) cx[i] += sh;
            if (cx[n] + vs[n].bodyW * sc / 2 <= R + 0.5 || sc <= 0.46) break;
            sc -= 0.02;
        }
        for (i = 0; i < vs.length; i++) {
            var v = vs[i], p = cc.p(cx[i] - v.x, this.custBase + v.avH + 10 + v.frameH / 2 * sc);
            v.bubble.stopActionByTag(78);
            if (!v.placed) { v.bubble.setPosition(p); v.bubble.setScale(sc); v.placed = true; }
            else {
                var a = cc.spawn(cc.moveTo(0.2, p), cc.scaleTo(0.2, sc));
                a.setTag(78);
                v.bubble.runAction(a);
            }
        }
    },

    /** Đổi nét mặt khách (vui khi được phục vụ). */
    _custFace: function (v, happy) {
        var f = cc.spriteFrameCache.getSpriteFrame('cust_' + v.c.kind + (happy ? '_happy' : ''));
        if (f) v.av.setSpriteFrame(f);
    },

    _drawNeeds: function (v) {
        var c = v.c, key = (c.need || []).join(',') + '|' + (c.got || []).join(',') + '|' + c.stage;
        if (key === v.needKey) return;
        v.needKey = key;
        var bub = v.bubIn, first = !v.bodyW;
        bub.removeAllChildren(true);
        // 3 xiên cách 66 (cũ 48 — anh 27/10: "sát nhau quá"), nhóm rộng 200; thân 250 / 490 khớp ss_art.BUBBLES
        var groups = c.any ? 1 : c.need.length, gw = 200, w = groups * gw + (groups - 1) * 40 + 50;
        var barX = 0, barY = this.TY - SSArt.L.pbar * SSG.MK;
        v.bar.setPosition(barX, barY);
        v.secLab.setPosition(barX, barY + 1);
        v.dots.setPosition(barX, barY - 32);                 // chấm số đơn dưới thanh giây (trên đầu là bong bóng)
        // bong bóng ZPS liền đuôi (anh 27/10: khung + đuôi rời "chắp vá"), đuôi chỉ xuống đầu khách; tâm frame = tâm thân
        var bg = SSArt.sprite('ui_bub_d' + (groups > 1 ? 2 : 1));
        bub.addChild(bg, 0);
        v.bodyW = w;
        v.frameH = bg.getContentSize().height || 210;
        for (var g = 0; g < groups; g++) {
            var gx = -w / 2 + 25 + gw / 2 + g * (gw + 40);
            if (c.any) {
                var q = SSArt.label('?', 90, { font: 'title', color: [150, 80, 220] });
                q.setPosition(gx - 30, 8);
                bub.addChild(q, 2);
                var a3 = SSArt.label(SSText.UI.anyKind + ' x3', 34, { color: [90, 50, 130] });
                a3.setPosition(gx + 40, 8);
                bub.addChild(a3, 2);
                continue;
            }
            for (var i = 0; i < 3; i++) {
                var sp = SSArt.item(c.need[g]);
                sp.setScale(0.66);
                sp.setPosition(gx + (i - 1) * 66, 6);
                if (c.got[g]) sp.setOpacity(90);
                bub.addChild(sp, 2 + i);
            }
            if (c.got[g]) {
                var ck = SSUi.icon('ic_check', 90);
                ck.setPosition(gx, 6);
                bub.addChild(ck, 6);
            }
            if (g < groups - 1) {
                var pl = SSArt.label('+', 60, { color: [90, 50, 130] });
                pl.setPosition(gx + gw / 2 + 20, 6);
                bub.addChild(pl, 2);
            }
        }
        // chấm số đơn (khách nhiều lượt)
        var st = SSCore.KINDS[c.kind].stages.length;
        v.dots.removeAllChildren(true);
        if (st > 1) {
            for (var d = 0; d < st; d++) {
                var dot = SSArt.sprite(d <= c.stage ? 'ui_badge' : 'ui_badge_green');
                dot.setScale(0.36);
                dot.setPosition((d - (st - 1) / 2) * 26, 0);
                if (d < c.stage) dot.setOpacity(110);
                v.dots.addChild(dot);
            }
        }
        this._placeBubbles();
        if (!first) {                                       // đổi đơn (khách hai lượt / giao xong một nhóm): nảy lại
            var self = this;
            bub.stopAllActions();
            bub.setScale(0.8);
            bub.runAction(cc.sequence(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()),
                                      cc.callFunc(function () { self._breathe(v); })));
        }
        this._refreshGlow();
    },

    _syncSeats: function () {
        if (!this.o) return;
        var o = this.o, self = this, id;
        // khách đã rời ghế
        var left = false;
        for (id in this.views) {
            var v = this.views[id];
            if (o.seats.indexOf(v.c) < 0) {
                left = true;
                delete this.views[id];
                this.slotUsed[v.slot] = null;
                var wait = v.happy ? 0.5 : 0;
                [v.node, v.holder].forEach(function (n) {
                    n.stopAllActions();
                    n.runAction(cc.sequence(cc.delayTime(wait), cc.spawn(cc.moveBy(0.35, 760, 0).easing(cc.easeSineIn()),
                                                                         cc.fadeOut(0.35)), cc.removeSelf(true)));
                });
            }
        }
        // khách mới
        o.seats.forEach(function (c) {
            if (self.views[c.idx]) return;
            var slot = self.slotUsed[0] ? 1 : 0;
            if (o.seatN < 2) slot = 0;
            self.slotUsed[slot] = c;
            self._makeSeat(c, slot);
        });
        if (left) this._placeBubbles();
        // cập nhật thanh kiên nhẫn
        for (id in this.views) {
            var w = this.views[id], c = w.c;
            this._drawNeeds(w);
            var p = c.total > 0 ? c.left / c.total : 0;
            var C = SSBoard.BAR_COL, col = this.frozen > 0 ? C.ice : p > 0.5 ? C.ok : p > 0.25 ? C.mid : C.low;
            w.bar.setValue(p, col);
            var low = p < 0.3 && this.frozen <= 0;           // sắp hết kiên nhẫn: bong bóng lắc mỗi 0,9 s
            if (low !== !!w.low) {
                w.low = low;
                w.bubble.stopActionByTag(77);
                w.bubble.setRotation(0);
                if (low) {
                    var wig = cc.repeatForever(cc.sequence(cc.rotateTo(0.07, -6), cc.rotateTo(0.07, 6),
                                                           cc.rotateTo(0.07, -3), cc.rotateTo(0.07, 0), cc.delayTime(0.62)));
                    wig.setTag(77);
                    w.bubble.runAction(wig);
                }
            }
            SSArt.setText(w.secLab, Math.max(0, Math.ceil(c.left)) + 's');
        }
        // hàng chờ
        var rest = o.list.slice(o.next, o.next + 4).map(function (q) { return q.kind; }).join(',');
        if (rest !== this._queueKey) {
            this._queueKey = rest;
            this.queueNode.removeAllChildren(true);
            var ks = rest ? rest.split(',') : [], NX = SSArt.L.next;   // 3 ô trống của bảng NEXT trong ảnh dải sạp
            for (var i = 0; i < ks.length && i < 3; i++) {
                var ic = SSUi.icon('cust_' + ks[i], 80);
                ic.setPosition(NX[0] * SSG.MK, this.TY - NX[i + 1] * SSG.MK);
                this.queueNode.addChild(ic);
            }
        }
    },

    _drainEvents: function () {
        if (!this.o) return;
        var self = this, ev = this.o.events.splice(0);
        ev.forEach(function (e) {
            var v = self.views[e.c.idx];
            if (e.type === 'arrive') SSSound.play('arrive');
            else if (e.type === 'served') {
                SSSound.play('serve');
                self._hz('happy', 1.4);
                if (v) {
                    v.happy = true;
                    self._custFace(v, true);
                    self._float(v.node.getPositionX(), self.custY + 120, SSText.UI.served, [140, 240, 110]);
                    self._flash(self.stage, v.node.getPositionX(), self.custY + 40, 0.7, 0);
                }
            } else if (e.type === 'gift') {
                SSSound.play('coin');
                self._float(560, self.TY - 180, '+' + e.v + 's', [140, 240, 110]);
                self._lastSec = -1;
            } else if (e.type === 'wrong') {
                SSSound.play('wrong');
                self._hz('sad', 0.9);
                if (v) {
                    self._float(v.node.getPositionX(), self.custY + 120, '-' + e.v + 's', [255, 90, 90]);
                    v.av.runAction(cc.sequence(cc.rotateTo(0.06, -12), cc.rotateTo(0.06, 12), cc.rotateTo(0.06, 0)));
                }
            } else if (e.type === 'next') {
                SSSound.play('arrive');
                if (v) {
                    self._custFace(v, true);
                    v.av.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { self._custFace(v, false); })));
                    self._float(v.node.getPositionX(), self.custY + 120, SSText.UI.next2, [255, 220, 120]);
                }
            }
        });
        this._syncSeats();
    },

    /* ── vòng thời gian ────────────────────────────────────────────────────────────────────────────────────── */

    update: function (dt) {
        if (!this.playing || this.over || this.paused || this._popups.length) return;
        dt = Math.min(dt, 0.1);
        this.t += dt;
        if (this.busy > 0) this.busy -= dt;
        var live = this.frozen > 0 ? 0 : dt;
        if (this.frozen > 0) {
            this.frozen -= dt;
            if (this.frozen <= 0) { this.iceIcon.setVisible(false); this._lastSec = -1; }
        }
        this.used += live;
        this._syncLeft();
        if (SSCore.tickTime(this.lv, this.s, live)) {
            for (var k = 0; k < this.sv.length; k++) this._refreshLock(k);
            SSUi.toast(this, SSText.UI.rewrap, { icon: 'ic_zombie' });
        }
        if (this.o && SSCore.ordersTick(this.lv, this.s, this.o, live) === 'fail') { this._drainEvents(); this._lose('order'); return; }
        this._drainEvents();
        this._updateCoffins();
        this._updateHud();
        if (this.used >= this._limit()) { this._lose('time'); return; }
        this.idle += dt;
        if (this.n <= 5 && this.idle > 9 && !this._hintOn) this._showHint(SSText.COACH.hint);
    },

    _updateCoffins: function () {
        for (var k = 0; k < this.sv.length; k++) {
            var v = this.sv[k];
            if (!v.lid) continue;
            var open = SSCore.shutOpen(this.lv, k, this.t), sh = this.lv.stalls[k].shutter;
            var held = sh.hold != null && this.t < sh.hold;
            var left = held ? sh.hold - this.t : SSCore.shutLeft(this.lv, k, this.t);
            if (open !== v.open) {
                if (v.open !== null) SSSound.play(open ? 'creak' : 'coffin');
                v.open = open;
                v.lid.stopAllActions();
                v.lid.setRotation(0);
                v.lid.setScale(1);
                if (open) {                                 // nắp nhấc lên, nghiêng, trượt sang phải rồi tan; satin loé tím
                    v.lid.runAction(cc.sequence(
                        cc.spawn(cc.moveTo(0.16, 0, SSG.BOXY + 34).easing(cc.easeSineOut()), cc.rotateTo(0.16, -5)),
                        cc.spawn(cc.moveTo(0.24, 170, SSG.BOXY + 64).easing(cc.easeSineIn()), cc.rotateTo(0.24, 9),
                                 cc.fadeOut(0.24)),
                        cc.hide()));
                    if (v.open !== null) this._burst(v.node, 0, SSG.CY, 7, 0.12, 0.8);
                } else {                                    // nắp từ trên sập xuống, nảy dẹt, khói bụi hai bên
                    v.lid.setVisible(true);
                    v.lid.setPosition(0, SSG.BOXY + 80);
                    v.lid.setScale(1.06);
                    v.lid.setOpacity(0);
                    v.lid.runAction(cc.sequence(
                        cc.spawn(cc.moveTo(0.2, 0, SSG.BOXY).easing(cc.easeIn(2)), cc.scaleTo(0.2, 1), cc.fadeIn(0.12)),
                        cc.callFunc(this._thud(v.node)),
                        cc.scaleTo(0.06, 1.03, 0.95), cc.scaleTo(0.12, 1).easing(cc.easeBackOut())));
                    // món đang kéo / đang chọn từ quầy này thì nhả
                    if (this.sel >= 0 && ((this.sel / 3) | 0) === k) this._deselect();
                    if (this.drag && this.drag.from >= 0 && ((this.drag.from / 3) | 0) === k) this._cancelDrag();
                }
            }
            var sec = Math.ceil(left);
            if (sec !== v.tagSec) {
                v.tagSec = sec;
                if (!open && sec <= 2 && sec > 0) {         // sắp mở: nắp lục cục
                    v.lid.runAction(cc.sequence(cc.rotateTo(0.05, 2.5), cc.rotateTo(0.1, -2.5), cc.rotateTo(0.05, 0)));
                }
                SSArt.setText(v.tagLab, String(sec));
                v.tagLab.setColor(!open ? cc.color(160, 220, 255) : held ? cc.color(140, 240, 110)
                                  : sec <= 3 ? cc.color(255, 120, 90) : cc.color(255, 230, 190));
            }
        }
    },

    /** callFunc khi nắp chạm thân quan tài: khói bụi hai bên (hàm riêng để không dính biến vòng lặp). */
    _thud: function (node) {
        var self = this;
        return function () { self._smoke(node, 0, SSG.BOXY - SSG.BOXH / 2 + 12, 0.8); };
    },

    /* ── chạm ──────────────────────────────────────────────────────────────────────────────────────────────── */

    _initTouch: function () {
        var self = this;
        var l = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._onBegan(t.getLocation()); },
            onTouchMoved: function (t) { self._onMoved(t.getLocation()); },
            onTouchEnded: function (t) { self._onEnded(t.getLocation()); },
            onTouchCancelled: function () { self._cancelDrag(); }
        });
        cc.eventManager.addListener(l, this.board);
    },

    /** Quầy + ô dưới điểm p (toạ độ board). */
    _hit: function (p) {
        for (var k = 0; k < this.sv.length; k++) {
            var q = this.sv[k].node.getPosition(), dx = p.x - q.x, dy = p.y - q.y;
            if (Math.abs(dx) <= (SSG.TW + SSG.GX) / 2 && Math.abs(dy) <= (SSG.TH + SSG.GY) / 2) {
                return { k: k, slot: dx < -SSG.LANE / 2 ? 0 : dx > SSG.LANE / 2 ? 2 : 1, dx: dx };
            }
        }
        return null;
    },

    _usable: function (k) { return SSCore.usable(this.lv, this.s, k, this.t); },

    _canPlay: function () { return this.playing && !this.over && !this.paused && !this._popups.length && this.busy <= 0; },

    _onBegan: function (loc) {
        if (!this._canPlay()) return false;
        this._hideHint();
        this.idle = 0;
        var p = this.board.convertToNodeSpace(loc), h = this._hit(p);
        this.touch = { start: loc, hit: h, moved: false };
        if (this.aim) return true;
        if (h && this._usable(h.k) && this.s.f[h.k * 3 + h.slot]) this.drag = { from: h.k * 3 + h.slot, sprite: null };
        else this.drag = null;
        return true;
    },

    _onMoved: function (loc) {
        var tc = this.touch;
        if (!tc || !this.drag || this.aim) return;
        if (!tc.moved && cc.pDistance(loc, tc.start) < 18) return;
        if (!tc.moved) {
            tc.moved = true;
            if (this.sel >= 0) this._deselect();
            var g = this.drag.from, k = (g / 3) | 0, i = g % 3, f = this.sv[k].front[i];
            f.setVisible(false);
            f._glow.setVisible(false);
            var sp = SSArt.item(this.s.f[g]);
            sp.setScale(this.bScale * 1.1);
            this.stage.addChild(sp, 400);
            this.drag.sprite = sp;
            SSSound.play('pick');
        }
        var sp2 = this.drag.sprite, q = this.stage.convertToNodeSpace(loc);
        sp2.setPosition(q.x, q.y + 60);
    },

    _onEnded: function (loc) {
        var tc = this.touch, p = this.board.convertToNodeSpace(loc), h = this._hit(p);
        this.touch = null;
        if (!tc) return;
        if (this.aim) { if (h) this._aimAt(h); return; }
        if (this.drag && tc.moved) {
            var g = this.drag.from;
            var d = h && h.k !== ((g / 3) | 0) ? this._slotFor(h) : -1;
            if (d >= 0 && this._usable((g / 3) | 0)) this._doMove(g, d, this.drag.sprite);
            else this._cancelDrag(h && h.k !== ((g / 3) | 0));
            this.drag = null;
            return;
        }
        this.drag = null;
        // chạm (không kéo): chọn món, hoặc chuyển món đang chọn sang quầy vừa chạm
        if (!h) { this._deselect(); return; }
        var gg = h.k * 3 + h.slot;
        if (this.sel >= 0) {
            if (gg === this.sel) { this._deselect(); return; }
            var sk = (this.sel / 3) | 0;
            if (h.k !== sk) {
                var dd = this._slotFor(h);
                if (dd >= 0 && this._usable(sk)) { var from = this.sel; this._deselect(true); this._doMove(from, dd, null); return; }
                if (this.s.f[gg] && this._usable(h.k)) { this._deselect(true); this._select(gg); return; }
                this._shake(h.k);
                return;
            }
            if (this.s.f[gg] && this._usable(h.k)) { this._deselect(true); this._select(gg); }
            return;
        }
        if (this.s.f[gg] && this._usable(h.k)) this._select(gg);
        else if (!this._usable(h.k)) this._shake(h.k);
    },

    /** Ô trống của quầy h gần ngón tay nhất; -1 nếu quầy đầy / không dùng được. */
    _slotFor: function (h) {
        if (!this._usable(h.k)) return -1;
        var best = -1, bd = 1e9, b = h.k * 3;
        for (var i = 0; i < 3; i++) {
            if (this.s.f[b + i]) continue;
            var d = Math.abs((i - 1) * SSG.LANE - h.dx);
            if (d < bd) { bd = d; best = b + i; }
        }
        return best;
    },

    _select: function (g) {
        this.sel = g;
        var f = this.sv[(g / 3) | 0].front[g % 3];
        f.stopAllActions();
        f.runAction(cc.spawn(cc.moveTo(0.1, ((g % 3) - 1) * SSG.LANE, SSG.FY + SSG.UP), cc.scaleTo(0.1, 1.06)));
        SSSound.play('pick');
    },

    _deselect: function (quiet) {
        if (this.sel < 0) return;
        var g = this.sel, f = this.sv[(g / 3) | 0].front[g % 3];
        this.sel = -1;
        f.stopAllActions();
        f.runAction(cc.spawn(cc.moveTo(0.1, ((g % 3) - 1) * SSG.LANE, SSG.FY), cc.scaleTo(0.1, 1)));
    },

    _cancelDrag: function (shakeTarget) {
        var d = this.drag;
        this.drag = null;
        if (!d || !d.sprite) return;
        var g = d.from, k = (g / 3) | 0, i = g % 3, self = this;
        var to = this.stage.convertToNodeSpace(this.sv[k].node.convertToWorldSpace(cc.p((i - 1) * SSG.LANE, SSG.CY)));
        var sp = d.sprite;
        sp.runAction(cc.sequence(cc.moveTo(0.14, to.x, to.y).easing(cc.easeSineOut()), cc.callFunc(function () {
            sp.removeFromParent(true);
            self._refreshStall(k);
        })));
        if (shakeTarget) SSSound.play('wrong');
    },

    _shake: function (k) {
        var n = this.sv[k].node;
        n.stopActionByTag(9);
        var a = cc.sequence(cc.moveBy(0.04, 10, 0), cc.moveBy(0.08, -20, 0), cc.moveBy(0.04, 10, 0));
        a.setTag(9);
        n.runAction(a);
    },

    /* ── nước đi ───────────────────────────────────────────────────────────────────────────────────────────── */

    _doMove: function (a, b, flySprite) {
        var self = this, s = this.s, x = s.f[a], ka = (a / 3) | 0, kb = (b / 3) | 0, liA = s.li[ka];
        var hit = SSCore.move(this.lv, s, a, b);
        this.moves++;
        this.busy = hit ? 0.42 : 0.14;
        var bi = b % 3, target = this.sv[kb];
        // hình: món bay vào ô đích
        var to = this.stage.convertToNodeSpace(target.node.convertToWorldSpace(cc.p((bi - 1) * SSG.LANE, SSG.CY)));
        var sp = flySprite;
        if (!sp) {
            var from = this.stage.convertToNodeSpace(this.sv[ka].node.convertToWorldSpace(cc.p(((a % 3) - 1) * SSG.LANE, SSG.CY)));
            sp = SSArt.item(x);
            sp.setScale(this.bScale);
            sp.setPosition(from);
            this.stage.addChild(sp, 400);
        }
        // nguồn: vẽ lại ngay (trống ô / lớp sau trồi lên)
        this._refreshStall(ka, s.li[ka] !== liA ? 'advance' : null);
        if (!hit) target.front[bi].setVisible(false);
        sp.runAction(cc.sequence(cc.spawn(cc.moveTo(0.12, to.x, to.y + 40 * this.bScale).easing(cc.easeSineOut()),
                                          cc.scaleTo(0.12, this.bScale)),
            cc.callFunc(function () {
                sp.removeFromParent(true);
                SSSound.play('drop');
                if (hit) self._clearFx(kb, x, function () { self._refreshStall(kb, 'advance'); });
                else {                                      // đặt xuống: nảy dẹt nhẹ + loé sao
                    self._refreshStall(kb);
                    var lf = target.front[bi];
                    lf.setScale(1.08, 0.92);
                    lf.runAction(cc.scaleTo(0.14, 1).easing(cc.easeBackOut()));
                    self._glint(target.node, (bi - 1) * SSG.LANE + 26, SSG.FY + 150, 0.3);
                }
            })));
        for (var k = 0; k < this.sv.length; k++) if (k !== ka && k !== kb) this._refreshLock(k);
        this._afterClears(hit ? [{ x: x, t: kb }] : []);
        if (this._coachNode && !this._coachTie) this._hideCoach();       // khung giới thiệu ô mới: tắt sau nước đầu
        if (this._tut === 'basic' && !this.over && this.s.left) {         // màn 1: dắt tay từng nước
            var txt = hit && !this._tutHit ? SSText.COACH.clear : SSText.COACH.drag;
            if (hit) this._tutHit = true;
            this.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
                if (!self.over && !self._hintOn) self._showHint(txt);
            })));
        }
    },

    /** Hoạt cảnh dọn bộ ba ở quầy k (thế cờ đã dọn rồi): 3 xiên nảy lên rồi hút vào giữa, loé sáng ma thuật. */
    _clearFx: function (k, x, done) {
        var v = this.sv[k], self = this, G = SSG;
        SSSound.play('match');
        for (var i = 0; i < 3; i++) {
            v.front[i].setVisible(false);
            var sp = SSArt.item(x);
            sp.setPosition((i - 1) * G.LANE, G.CY);
            v.node.addChild(sp, 12);
            sp.runAction(cc.sequence(cc.delayTime(i * 0.04), cc.moveBy(0.12, 0, 36).easing(cc.easeSineOut()),
                                     cc.spawn(cc.moveTo(0.16, 0, G.CY + 30).easing(cc.easeSineIn()), cc.scaleTo(0.16, 0.35),
                                              cc.fadeOut(0.16)),
                                     cc.removeSelf(true)));
        }
        this._flash(v.node, 0, G.CY + 30, 1, 0.2);
        v.node.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () { if (done) done(); self._refreshGlow(); })));
    },

    /** Loé sáng ma thuật tại (x, y) của parent: quầng sáng, vòng phép nở, tia sáng xoay, sao bắn ra. s = cỡ. */
    _flash: function (parent, x, y, s, delay) {
        delay = delay || 0;
        var g = SSArt.fx('fx_glow');
        g.setPosition(x, y);
        g.setScale(0);
        g.setColor(cc.color(255, 220, 150));
        parent.addChild(g, 20);
        g.runAction(cc.sequence(cc.delayTime(delay), cc.scaleTo(0.12, 2.6 * s),
                                cc.spawn(cc.scaleTo(0.3, 3.2 * s), cc.fadeOut(0.3)), cc.removeSelf(true)));
        var r = SSArt.fx('fx_ring');
        r.setPosition(x, y);
        r.setScale(0.15 * s);
        r.setOpacity(0);
        parent.addChild(r, 21);
        r.runAction(cc.sequence(cc.delayTime(delay), cc.fadeIn(0.02),
                                cc.spawn(cc.scaleTo(0.42, 1.4 * s).easing(cc.easeSineOut()), cc.fadeOut(0.42)), cc.removeSelf(true)));
        var ry = SSArt.fx('fx_rays');
        ry.setPosition(x, y);
        ry.setScale(0.3 * s);
        ry.setOpacity(0);
        parent.addChild(ry, 19);
        ry.runAction(cc.sequence(cc.delayTime(delay),
                                 cc.spawn(cc.fadeTo(0.1, 230), cc.scaleTo(0.5, s), cc.rotateBy(0.6, 60),
                                          cc.sequence(cc.delayTime(0.25), cc.fadeOut(0.35))), cc.removeSelf(true)));
        this._burst(parent, x, y, 9, delay, s);
    },

    /** Sao + kim tuyến bắn tung ra từ (x, y). */
    _burst: function (parent, x, y, n, delay, s, arc) {
        s = s || 1;
        for (var i = 0; i < n; i++) {
            // arc = [độ đầu, độ cuối]: chỉ bắn trong cung đó (Noel: sao từ ca cacao không bay ngược lên mặt Holly)
            var a = arc ? (arc[0] + (arc[1] - arc[0]) * (i + Math.random() * 0.4) / n) * Math.PI / 180
                        : Math.PI * 2 * i / n + Math.random() * 0.4;
            var st = SSArt.fx(i % 3 === 2 ? 'fx_glitter' : 'fx_star');
            var r = (110 + Math.random() * 90) * s, sc = (0.3 + Math.random() * 0.3) * s;
            st.setScale(0);
            st.setPosition(x, y);
            if (i % 2) st.setColor(cc.color(220, 170, 255));
            parent.addChild(st, 22);
            st.runAction(cc.sequence(cc.delayTime(delay || 0),
                cc.spawn(cc.scaleTo(0.12, sc), cc.moveBy(0.5, Math.cos(a) * r, Math.sin(a) * r).easing(cc.easeSineOut()),
                         cc.rotateBy(0.5, 120), cc.sequence(cc.delayTime(0.25), cc.fadeOut(0.25))),
                cc.removeSelf(true)));
        }
    },

    /** Mấy cụm khói tím loang ra (ô khoá vỡ, nắp quan tài sập). */
    _smoke: function (parent, x, y, s) {
        for (var i = 0; i < 4; i++) {
            var p = SSArt.fx('fx_smoke', false);
            p.setPosition(x + (i - 1.5) * 70 * s, y);
            p.setScale(0.4 * s);
            p.setOpacity(210);
            parent.addChild(p, 18);
            p.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.5, (0.9 + Math.random() * 0.3) * s),
                                             cc.moveBy(0.5, (i - 1.5) * 40 * s, 40 * s).easing(cc.easeSineOut()),
                                             cc.fadeOut(0.5)), cc.removeSelf(true)));
        }
    },

    _float: function (x, y, text, col) {
        var l = SSArt.label(text, 54, { color: col, shadow: true });
        l.setPosition(x, y);
        this.stage.addChild(l, 460);
        l.setCascadeOpacityEnabled(true);
        l.runAction(cc.sequence(cc.moveBy(0.8, 0, 70).easing(cc.easeSineOut()), cc.fadeOut(0.25), cc.removeSelf(true)));
    },

    /** Sau khi có bộ dọn (nước đi / vật phẩm): báo khách, xét thắng / bế tắc. */
    _afterClears: function (list) {
        var self = this, fail = false;
        list.forEach(function (c) {
            self._syncLeft();
            if (self.o && !fail && SSCore.ordersMatch(self.lv, self.s, self.o, c.x) === 'fail') fail = true;
        });
        if (list.length && this._hzPose === 'idle') this._hz('happy', 0.7);
        this._drainEvents();
        this._refreshGlow();
        this._updateHud();
        if (fail) { this._lose('order'); return; }
        if (!this.s.left) { this._win(); return; }
        if (!SSCore.moves(this.lv, this.s, null).length || !SSCore.canProgress(this.lv, this.s)) {
            this.runAction(cc.sequence(cc.delayTime(0.45), cc.callFunc(function () { if (!self.over) self._lose('stuck'); })));
        }
    },

    /* ── vật phẩm ──────────────────────────────────────────────────────────────────────────────────────────── */

    _tapBooster: function (id) {
        var self = this;
        if (!this.playing || this.over || this.paused || this._popups.length || this._boosting) return;
        if (!SSSave.unlocked(id)) { SSUi.toast(this, SSText.UI.unlockAt + SSDefs.UNLOCK[id], { icon: 'ic_lock' }); return; }
        if (this.aim === id) { this._setAim(null); return; }
        // Extra Tray mỗi màn một lần (anh 27/10): khay đã ra thì báo luôn, không mở bảng mua (bản trước vẫn cho mua rồi
        // bấm dùng mới báo — mất xu / mất video)
        if (id === 'tray' && this.trayUsed) { SSUi.toast(this, SSText.UI.trayUsed, { icon: 'bo_tray' }); return; }
        if ((this.prof.bag[id] || 0) <= 0) {
            this._setAim(null);
            SSUi.buy(this, id, function () { self._refreshBoosters(); });
            return;
        }
        if (id === 'key' && !this._hasSpecial()) { SSUi.toast(this, SSText.UI.noSpecial, { icon: 'bo_key' }); return; }
        if (id === 'mortar' || id === 'key' || id === 'ladle') { this._deselect(); this._setAim(id); return; }
        this._useBooster(id);
    },

    _hasSpecial: function () {
        for (var k = 0; k < this.lv.stalls.length; k++) if (this.s.lk[k] > 0 || this.lv.stalls[k].shutter) return true;
        return false;
    },

    _setAim: function (id) {
        this.aim = id;
        this.aimTip.setVisible(!!id);
        if (id) {
            SSArt.setText(this.aimLab, SSText.BOOST[id].aim || '');
            var w = Math.max(this.aimLab.getContentSize().width * this.aimLab.getScale(),
                             this.aimSub.getContentSize().width * this.aimSub.getScale());
            if (this.aimBg) this.aimBg.removeFromParent(true);
            this.aimBg = SSArt.s9('ui_panel_dark', Math.min(1050, w + 90), 132);
            this.aimBg.setOpacity(225);
            this.aimTip.addChild(this.aimBg, 0);
            this.aimTip.stopAllActions();
            this.aimTip.setScale(0.85);
            this.aimTip.runAction(cc.scaleTo(0.15, 1).easing(cc.easeBackOut()));
        }
        this._refreshBoosters();
    },

    _aimAt: function (h) {
        var id = this.aim, k = h.k, g = k * 3 + h.slot;
        if (id === 'mortar') {
            if (this.s.f[g] && this._usable(k)) this._useBooster('mortar', g);
            else this._shake(k);
        } else if (id === 'key') {
            if (this.s.lk[k] > 0 || this.lv.stalls[k].shutter) this._useBooster('key', k);
            else this._shake(k);
        } else if (id === 'ladle') {
            if (this._usable(k)) this._useBooster('ladle', k);
            else this._shake(k);
        }
    },

    /**
     * Dùng vật phẩm. 4 món trên thanh có hoạt cảnh rõ TRƯỚC khi luật chạy (anh 27/10: "khi dùng làm effect thể hiện rõ
     * hơn, búa đập đã hơn, thời gian tăng lên rõ hơn"): búa giơ lên đập xuống + rung màn + nổ lan theo khoảng cách,
     * lọ thuốc bay vào đồng hồ + số giờ chạy lên, khay bay tới chỗ trống rồi rơi đáp, chìa xương bay tới quầy xoay mở
     * khoá. Luật chạy lúc hoạt cảnh chạm đích (_applyBooster); giữa chừng khoá vật phẩm (_boosting) + chạm bàn (busy);
     * hết giờ giữa chừng thì trả lại món.
     */
    _useBooster: function (id, arg) {
        var self = this;
        this.prof.bag[id] = Math.max(0, (this.prof.bag[id] || 0) - 1);
        SSSave.flush();
        Analytics.logEvent('ss_booster_use', id);
        this._setAim(null);
        this._refreshBoosters();
        var fx = { mortar: this._hammerFx, juice: this._potionFx, tray: this._trayFx, key: this._keyFx }[id];
        if (!fx) { this._applyBooster(id, arg); return; }
        this._boosting = true;
        this.busy = 30;
        fx.call(this, arg, function () {
            self._boosting = false;
            self.busy = 0;
            if (self.over) {
                self.prof.bag[id] = (self.prof.bag[id] || 0) + 1;
                SSSave.flush();
                self._refreshBoosters();
                return;
            }
            self._applyBooster(id, arg);
        });
    },

    _applyBooster: function (id, arg) {
        var lv = this.lv, s = this.s, out = [], self = this, k;
        if (id === 'hourglass') {
            this.frozen = SSDefs.FREEZE_SECONDS;
            this.iceIcon.setVisible(true);
            this._lastSec = -1;
            SSSound.play('freeze');
            this._float(560, this.TY - 180, 'FREEZE ' + SSDefs.FREEZE_SECONDS + 's', [140, 220, 255]);
            this._flash(this.stage, 468, this.TY - 80, 0.6, 0);
        } else if (id === 'juice') {
            var before = Math.max(0, this._limit() - this.used);
            this.bonus += SSDefs.JUICE_SECONDS;
            this._timeGain(before, before + SSDefs.JUICE_SECONDS);
        } else if (id === 'tray') {
            SSCore.boostTray(lv, s);
            this.trayUsed = true;
            this.sv.push(this._makeStall(lv.stalls.length - 1));
            this._layout(true);
            this._refreshStall(lv.stalls.length - 1);
            this._trayDrop(this.sv[this.sv.length - 1]);
        } else if (id === 'broom') {
            out = SSCore.boostBroom(lv, s, this.t, Math.random);
            SSSound.play('whoosh');
            for (k = 0; k < this.sv.length; k++) this._refreshStall(k, 'advance');
            var sw = SSArt.fx('fx_swirl');                  // vòng xoáy phép quét qua bàn
            sw.setPosition(540, this.bY);
            sw.setScale(0.5);
            this.stage.addChild(sw, 380);
            sw.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.55, 3.2), cc.rotateBy(0.55, 220),
                                              cc.sequence(cc.delayTime(0.3), cc.fadeOut(0.25))), cc.removeSelf(true)));
        } else if (id === 'mortar') {
            var x = s.f[arg], at = (arg / 3) | 0;           // nổ đã diễn ở _hammerFx (xiên lộ biến lúc bị nổ trúng)
            out = SSCore.boostMortar(lv, s, x, at);
            for (k = 0; k < this.sv.length; k++) this._refreshStall(k);
            this.busy = 0.3;
        } else if (id === 'key') {
            k = arg;
            SSCore.boostKey(lv, s, k, this.t);
            this._refreshLock(k);
            var kp = this._stallStage(k, SSG.BOXY);
            this._flash(this.stage, kp.x, kp.y, 1.1, 0);
            this._shake(6);
            SSSound.play('boost');
        } else if (id === 'ladle') {
            out = SSCore.boostLadle(lv, s, arg);
            if (!out) { SSUi.toast(this, SSText.BOOST.ladle.name + ': no set here', { icon: 'bo_ladle' }); return; }
            for (k = 0; k < this.sv.length; k++) this._refreshStall(k);
            this._clearFx(arg, out.length ? out[0].x : 1, function () { self._refreshStall(arg, 'advance'); });
        }
        if (id !== 'key' && id !== 'mortar') SSSound.play('boost');
        this._refreshBoosters();
        for (k = 0; k < this.sv.length; k++) this._refreshLock(k);
        if (id === 'mortar' || id === 'broom' || id === 'ladle') this._afterClears(out || []);
        else this._updateHud();
    },

    /* ── hoạt cảnh vật phẩm ─────────────────────────────────────────────────────────────────────────────────── */

    /** Tâm icon ô vật phẩm id (toạ độ stage). */
    _boostPos: function (id) {
        var b = this.bv[id], np = b.node.getPosition(), ip = b.ic.getPosition();
        return cc.p(np.x + ip.x, np.y + ip.y);
    },

    /** Tâm xiên trước ô i của quầy k (toạ độ stage). */
    _itemStage: function (k, i) {
        var p = this.sv[k].node.getPosition();
        return cc.p(540 + (p.x + (i - 1) * SSG.LANE) * this.bScale, this.bY + (p.y + SSG.CY) * this.bScale);
    },

    /** Điểm trên quầy k ở độ cao dy (toạ độ bàn) đổi ra stage. */
    _stallStage: function (k, dy) {
        var p = this.sv[k].node.getPosition();
        return cc.p(540 + p.x * this.bScale, this.bY + (p.y + dy) * this.bScale);
    },

    /** Rung cả màn (búa đập, khay rơi, khoá vỡ); luôn trả stage về đúng chỗ cũ. */
    _shake: function (a) {
        var st = this.stage;
        if (!this._st0) this._st0 = st.getPosition();
        st.stopActionByTag(91);
        st.setPosition(this._st0);
        var sh = cc.sequence(cc.moveBy(0.04, a, -a * 0.6), cc.moveBy(0.04, -a * 1.6, a), cc.moveBy(0.04, a * 1.1, -a * 0.6),
                             cc.moveBy(0.05, -a * 0.5, a * 0.2), cc.place(this._st0));
        sh.setTag(91);
        st.runAction(sh);
    },

    /**
     * Icon bay từ ô vật phẩm theo đường cong (c1 / c2 lệch so với điểm đầu / đích), cỡ size0 -> size1, quầng sáng + kim
     * tuyến rơi dọc đường. Tới đích gọi then(node) — người gọi tự diễn tiếp rồi gỡ node.
     */
    _flyIcon: function (frame, from, to, size0, size1, c1, c2, dur, then) {
        var self = this, fly = new cc.Node();
        fly.setPosition(from);
        var halo = SSArt.fx('fx_glow');
        halo.setColor(cc.color(255, 210, 110));
        halo.setScale(size0 / 128 * 1.7);
        fly.addChild(halo, 0);
        var ic = SSUi.icon(frame, size0);
        fly.addChild(ic, 1);
        fly._ic = ic;
        this.stage.addChild(fly, 470);
        for (var i = 0; i < 6; i++) {
            fly.runAction(cc.sequence(cc.delayTime(0.12 + i * dur / 7), cc.callFunc(function () {
                var q = fly.getPosition(), st = SSArt.fx('fx_glitter');
                st.setPosition(q.x + (Math.random() - 0.5) * 30, q.y + (Math.random() - 0.5) * 30);
                st.setScale(0.3 + Math.random() * 0.2);
                st.setColor(cc.color(255, 225, 150));
                self.stage.addChild(st, 469);
                st.runAction(cc.sequence(cc.spawn(cc.moveBy(0.4, 0, -36), cc.rotateBy(0.4, 90), cc.fadeOut(0.4)),
                                         cc.removeSelf(true)));
            })));
        }
        SSSound.play('whoosh');
        fly.runAction(cc.sequence(
            cc.scaleTo(0.12, 1.2).easing(cc.easeBackOut()),
            cc.spawn(cc.bezierTo(dur, [cc.p(from.x + c1.x, from.y + c1.y), cc.p(to.x + c2.x, to.y + c2.y), to])
                         .easing(cc.easeSineInOut()), cc.scaleTo(dur, size1 / size0)),
            cc.callFunc(function () { then(fly); })));
    },

    /** Hammer: búa to giơ lên sau xiên được chọn, đập xuống (rung màn, vòng sáng, khói), nổ lan ra mọi xiên cùng loại
     *  theo khoảng cách; xiên lộ tắt đúng lúc bị nổ trúng. */
    _hammerFx: function (g, done) {
        var self = this, s = this.s, x = s.f[g], k0 = (g / 3) | 0, tp = this._itemStage(k0, g % 3);
        var hm = SSUi.icon('bo_mortar', 234), hs = hm.getScale();
        hm.setAnchorPoint(0.12, 0.14);                      // xoay quanh đuôi cán: đầu búa (0,62 ; 0,6) cách đuôi 160
        hm.setPosition(tp.x - 159, tp.y + 15);              // xoay 48 độ thì đầu búa nằm đúng tâm xiên
        hm.setRotation(-20);
        hm.setScale(0);
        this.stage.addChild(hm, 470);
        var hits = [];
        for (var k = 0; k < this.sv.length; k++) for (var i = 0; i < 3; i++) if (s.f[k * 3 + i] === x) {
            var q = this._itemStage(k, i), dx = q.x - tp.x, dy = q.y - tp.y;
            hits.push({ k: k, i: i, p: q, d: Math.sqrt(dx * dx + dy * dy) / 1800 });
        }
        var last = 0;
        hits.forEach(function (h) { last = Math.max(last, h.d); });
        var impact = function () {
            SSSound.play('smash');
            self._shake(18);
            self._flash(self.stage, tp.x, tp.y, 1.3, 0);
            self._smoke(self.stage, tp.x, tp.y - 30, 0.7);
            hits.forEach(function (h) { self._boom(h, x); });
        };
        hm.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.14, hs).easing(cc.easeBackOut()), cc.rotateTo(0.14, -42)),   // giơ lên
            cc.delayTime(0.08),
            cc.rotateTo(0.1, 48).easing(cc.easeIn(3)),                                           // đập xuống
            cc.callFunc(impact),
            cc.rotateTo(0.06, 40), cc.rotateTo(0.06, 48),                                        // nảy nhẹ
            cc.delayTime(0.12),
            cc.spawn(cc.fadeOut(0.18), cc.moveBy(0.18, 30, 40)),
            cc.removeSelf(true)));
        this.runAction(cc.sequence(cc.delayTime(0.32 + last + 0.22), cc.callFunc(done)));
    },

    /** Một tiếng nổ của Hammer ở xiên h (trễ theo khoảng cách tới chỗ búa đập). */
    _boom: function (h, x) {
        var self = this, v = this.sv[h.k], bs = this.bScale;
        var boom = SSUi.icon('ic_boom', 200 * bs), b0 = boom.getScale();
        boom.setPosition(h.p);
        boom.setScale(0.05);
        this.stage.addChild(boom, 380);
        boom.runAction(cc.sequence(cc.delayTime(h.d),
            cc.callFunc(function () {
                if (self.s.f[h.k * 3 + h.i] === x && v.front[h.i]) v.front[h.i].setVisible(false);
            }),
            cc.scaleTo(0.14, b0 * 1.25).easing(cc.easeBackOut()), cc.spawn(cc.scaleTo(0.2, b0 * 1.5), cc.fadeOut(0.2)),
            cc.removeSelf(true)));
        this._burst(this.stage, h.p.x, h.p.y, 7, h.d, 0.7 * bs + 0.2);
    },

    /** Potion: lọ thuốc bay từ ô vào đồng hồ, nghiêng rót rồi vỡ loé xanh; luật (+giờ) chạy ngay sau đó. */
    _potionFx: function (arg, done) {
        var self = this, MK = SSG.MK, L = SSArt.L, to = cc.p(L.clock[0] * MK, this.TY - L.clock[1] * MK);
        this._flyIcon('bo_juice', this._boostPos('juice'), to, 124, 110, cc.p(-200, 420), cc.p(-120, -260), 0.7,
            function (fly) {
                fly.runAction(cc.sequence(cc.rotateTo(0.14, -70), cc.delayTime(0.06), cc.callFunc(function () {
                    var g = SSArt.fx('fx_glow');
                    g.setColor(cc.color(120, 255, 110));
                    g.setPosition(to);
                    g.setScale(1);
                    self.stage.addChild(g, 471);
                    g.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, 3.2), cc.fadeOut(0.35)), cc.removeSelf(true)));
                    done();
                }), cc.spawn(cc.scaleTo(0.15, 1.6), cc.fadeOut(0.15)), cc.removeSelf(true)));
            });
    },

    /**
     * Giờ màn tăng (Potion / hồi sinh): số trên đồng hồ chạy từ from lên to trong ~0,7 s, xanh + phóng to, đồng hồ xoay
     * một vòng giữa tia sáng xanh, chữ "+20s" to bật dưới đồng hồ rồi bay vào số giờ.
     */
    _timeGain: function (from, to) {
        var self = this, MK = SSG.MK, L = SSArt.L, tl = this.timeLab, cx = L.clock[0] * MK, cy = this.TY - L.clock[1] * MK;
        this._rolling = true;
        this._timeWarn(false);
        tl.stopActionByTag(93);
        tl.setOpacity(255);
        tl.setColor(cc.color(130, 255, 110));
        var N = 14, a = cc.callFunc(function () {
            self._rolling = false;
            self._lastSec = -1;
            self._updateHud();
            tl.runAction(cc.scaleTo(0.15, 1));
        });
        for (var i = N; i >= 1; i--) a = cc.sequence(cc.delayTime(0.05), cc.callFunc(this._rollStep(from + (to - from) * i / N)), a);
        tl.runAction(cc.scaleTo(0.15, 1.4).easing(cc.easeBackOut()));
        tl.runAction(a);
        this.clockIcon.runAction(cc.spawn(cc.rotateBy(0.6, 360).easing(cc.easeSineOut()),
                                          cc.sequence(cc.scaleTo(0.15, 1.4), cc.scaleTo(0.4, 1))));
        var ry = SSArt.fx('fx_rays');
        ry.setColor(cc.color(120, 255, 110));
        ry.setPosition(cx, cy);
        ry.setScale(0.3);
        this.stage.addChild(ry, 19);
        ry.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.5, 1.3), cc.rotateBy(0.9, 90), cc.sequence(cc.delayTime(0.45), cc.fadeOut(0.45))),
                                 cc.removeSelf(true)));
        this._burst(this.stage, cx, cy, 9, 0, 0.8);
        var big = SSArt.label('+' + Math.round(to - from) + 's', 96, { font: 'title', color: [130, 255, 110], shadow: [0, -6, 200] });
        big.setPosition(L.time[0] * MK, this.TY - 250);
        big.setScale(0);
        big.setCascadeOpacityEnabled(true);
        this.stage.addChild(big, 460);
        big.runAction(cc.sequence(cc.scaleTo(0.2, 1.25).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1), cc.delayTime(0.35),
                                  cc.spawn(cc.moveTo(0.3, L.time[0] * MK, this.TY - L.time[1] * MK).easing(cc.easeSineIn()),
                                           cc.scaleTo(0.3, 0.4), cc.fadeOut(0.3)),
                                  cc.removeSelf(true)));
        SSSound.play('coin');
    },

    _rollStep: function (v) {
        var tl = this.timeLab;
        return function () {
            var sec = Math.ceil(v);
            SSArt.setText(tl, Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2));
        };
    },

    /** Extra Tray: khay bay từ ô tới đúng chỗ trống nó sẽ nằm (tính trước bằng _layoutCalc), tới nơi thì khay thật rơi đáp. */
    _trayFx: function (arg, done) {
        this.lv.stalls.push({ layers: [], extra: true });
        var L = this._layoutCalc(), n = L.pos.length - 1;
        this.lv.stalls.pop();
        var to = cc.p(540 + L.pos[n].x * L.sc, L.cy + L.pos[n].y * L.sc);
        this._flyIcon('bo_tray', this._boostPos('tray'), to, 124, 190, cc.p(0, 420), cc.p(0, 360), 0.65, function (fly) {
            fly.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.1, 1.9), cc.fadeOut(0.1)), cc.removeSelf(true)));
            done();
        });
    },

    /** Khay phụ mới: rơi từ trên xuống đúng chỗ, đáp thì nén dẹt + bụi khói + loé + rung nhẹ. */
    _trayDrop: function (v) {
        var self = this, home = v.home;
        if (!home) return;
        v.node.stopAllActions();
        v.tab.stopAllActions();
        v.tab.setPosition(home.x, home.y + SSG.NY);
        v.node.setPosition(home.x, home.y + 300);
        v.node.setScale(0.7);
        v.node.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.22, home).easing(cc.easeIn(2.2)), cc.scaleTo(0.22, 1)),
            cc.callFunc(function () {
                SSSound.play('drop');
                self._shake(7);
                self._smoke(self.board, home.x, home.y - SSG.TH / 2 + 16, 0.9);
                self._flash(v.node, 0, SSG.BOXY, 1.0, 0);
            }),
            cc.scaleTo(0.07, 1.1, 0.84), cc.scaleTo(0.18, 1, 1).easing(cc.easeBackOut())));
    },

    /** Bone Key: chìa xương bay tới quầy k, cắm vào xoay nửa vòng (loé vàng) rồi luật mở khoá chạy. */
    _keyFx: function (k, done) {
        var self = this, to = this._stallStage(k, SSG.BOXY);
        this._flyIcon('bo_key', this._boostPos('key'), to, 124, 170, cc.p(0, 420), cc.p(0, 300), 0.65, function (fly) {
            SSSound.play('creak');
            fly.runAction(cc.sequence(cc.rotateBy(0.16, 90).easing(cc.easeSineOut()), cc.delayTime(0.06),
                                      cc.rotateBy(0.1, -25), cc.rotateBy(0.12, 115).easing(cc.easeIn(2)),
                                      cc.callFunc(done),
                                      cc.spawn(cc.scaleTo(0.18, 1.6), cc.fadeOut(0.18)), cc.removeSelf(true)));
        });
    },

    /* ── bắt đầu / kết thúc ────────────────────────────────────────────────────────────────────────────────── */

    _intro: function () {
        var self = this, HH = this.HH, tier = this.lv.tier;
        var ban = new cc.Node();
        ban.setPosition(-600, HH * 0.55);
        this.stage.addChild(ban, 480);
        var strip = SSArt.sprite('ui_white');
        strip.setScale(1300 / 8, 260 / 8);
        strip.setColor(cc.color(20, 8, 36));
        strip.setOpacity(200);
        ban.addChild(strip);
        var t1 = SSArt.label(SSText.UI.level + ' ' + this.n, 130, { font: 'title', color: [255, 168, 50], shadow: [0, -8, 170] });
        t1.setPosition(0, SSText.TIER_BANNER[tier] ? 40 : 0);
        ban.addChild(t1);
        if (SSText.TIER_BANNER[tier]) {
            var t2 = SSArt.label(SSText.TIER_BANNER[tier], 76, { font: 'title', color: tier === 'X' ? [255, 80, 90] : [255, 200, 90], shadow: true });
            t2.setPosition(0, -70);
            ban.addChild(t2);
            var sk = SSUi.icon('ic_skull', 110);
            sk.setPosition(-400, -10);
            ban.addChild(sk);
            var sk2 = SSUi.icon('ic_skull', 110);
            sk2.setPosition(400, -10);
            ban.addChild(sk2);
        }
        SSSound.play('whoosh');
        ban.runAction(cc.sequence(cc.moveTo(0.3, 540, HH * 0.55).easing(cc.easeBackOut()), cc.delayTime(1.1),
            cc.moveTo(0.25, 1700, HH * 0.55).easing(cc.easeSineIn()),
            // callFunc TRƯỚC removeSelf: node bị gỡ (cleanup) là action dừng luôn, bước sau không bao giờ chạy
            cc.callFunc(function () { self._cards(); }), cc.removeSelf(true)));
    },

    _cards: function () {
        var self = this, pr = this.prof, list = [];
        if (!pr.seen.story) {                               // truyện mở đầu: một lần, trước mọi thẻ khác
            for (var i = 0; i < SSText.STORY.length; i++) list.push({ type: 'story', id: i });
            pr.seen.story = 1;
        }
        var fresh = [];
        this._introIds().forEach(function (id) {
            if (!pr.seen[id]) { list.push({ type: 'intro', id: id }); pr.seen[id] = 1; fresh.push(id); }
        });
        this._fresh = fresh;
        this._flyIn = {};                                   // ô vật phẩm mới giữ dáng khoá tới lúc icon bay về (_boostFly)
        SSSave.grantUnlocks(this.n).forEach(function (id) { list.push({ type: 'boost', id: id }); self._flyIn[id] = 1; });
        SSSave.flush();
        this._refreshBoosters();
        SSUi.introCards(this, list, function () { self._go(); });
    },

    /**
     * Thẻ "vật phẩm mới" bấm OK (SSUi.introCards): icon rời thẻ ở from (toạ độ thế giới, cỡ sc), nhấc lên rồi lượn vòng
     * cung xuống đúng ô của nó trên thanh vật phẩm, thu về cỡ icon ô. Ô giữ dáng khoá (_flyIn) tới lúc icon đáp: ổ khoá bật
     * ra, ô nảy, sao tung, "+2" bay lên. Xong mới gọi then (thẻ sau / vào ván). Anh 27/10: "ấn ok thì item bay về vị trí
     * để user dễ hiểu".
     */
    _boostFly: function (id, from, sc, then) {
        var self = this, b = this.bv[id];
        if (!b) { if (this._flyIn) delete this._flyIn[id]; then(); return; }
        this._flying = true;
        var p0 = this.stage.convertToNodeSpace(from), np = b.node.getPosition(), ip = b.ic.getPosition();
        var p1 = cc.p(np.x + ip.x, np.y + ip.y), s1 = b.ic.getScale();
        var fly = new cc.Node();
        fly.setPosition(p0);
        fly.setScale(sc);
        var halo = SSArt.fx('fx_glow');                     // quầng vàng cộng sáng đi theo icon
        halo.setColor(cc.color(255, 200, 90));
        halo.setScale(2.2);
        fly.addChild(halo, 0);
        var ic = SSArt.sprite('bo_' + id);
        fly.addChild(ic, 1);
        this.stage.addChild(fly, 520);                      // trên popup (500+) để thấy liền mạch lúc thẻ mờ đi
        var c1 = cc.p(p0.x + (p1.x - p0.x) * 0.15, p0.y + 200), c2 = cc.p(p1.x, p1.y + 560);
        // vệt kim tuyến rơi lại dọc đường bay (chạy TRƯỚC đường bay: mọi hạt đều rơi trước lúc icon đáp + tự gỡ)
        for (var i = 0; i < 7; i++) {
            fly.runAction(cc.sequence(cc.delayTime(0.2 + i * 0.09), cc.callFunc(function () {
                var q = fly.getPosition(), st = SSArt.fx('fx_glitter');
                st.setPosition(q.x + (Math.random() - 0.5) * 30, q.y + (Math.random() - 0.5) * 30);
                st.setScale(0.35 + Math.random() * 0.2);
                st.setColor(cc.color(255, 220, 140));
                self.stage.addChild(st, 519);
                st.runAction(cc.sequence(cc.spawn(cc.moveBy(0.45, 0, -40), cc.rotateBy(0.45, 90), cc.fadeOut(0.45)),
                                         cc.removeSelf(true)));
            })));
        }
        SSSound.play('whoosh');
        fly.runAction(cc.sequence(
            cc.scaleTo(0.16, sc * 1.15).easing(cc.easeBackOut()),
            cc.spawn(cc.bezierTo(0.72, [c1, c2, p1]).easing(cc.easeSineInOut()), cc.scaleTo(0.72, s1),
                     cc.rotateBy(0.72, 360)),
            cc.callFunc(function () { self._boostLand(id, p1); }),
            cc.removeSelf(true)));
        this.runAction(cc.sequence(cc.delayTime(0.16 + 0.72 + 0.45), cc.callFunc(function () {
            self._flying = false;
            then();
        })));
    },

    /** Icon vật phẩm mới đáp xuống ô: mở khoá ô + ổ khoá văng ra + nảy + quầng sáng + sao + "+N". */
    _boostLand: function (id, p) {
        var b = this.bv[id];
        if (this._flyIn) delete this._flyIn[id];
        this._refreshBoosters();
        SSSound.play('boost');
        var lk = SSUi.icon('ic_lock', 70), lp = b.lock.getPosition(), np = b.node.getPosition();
        lk.setPosition(np.x + lp.x, np.y + lp.y);
        this.stage.addChild(lk, 23);
        lk.runAction(cc.sequence(cc.spawn(cc.moveBy(0.45, 70, 110).easing(cc.easeSineOut()), cc.rotateBy(0.45, 40),
                                          cc.fadeOut(0.45)), cc.removeSelf(true)));
        b.node.setScale(1.3);
        b.node.runAction(cc.scaleTo(0.35, 1).easing(cc.easeBackOut()));
        var fl = SSArt.fx('fx_glow');
        fl.setColor(cc.color(255, 210, 100));
        fl.setScale(1.2);
        fl.setPosition(b.ic.getPosition());
        b.node.addChild(fl, 1);
        fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.5, 2.8), cc.fadeOut(0.5)), cc.removeSelf(true)));
        this._burst(this.stage, p.x, p.y, 10, 0, 0.8);
        this._float(p.x, p.y + 120, '+' + SSDefs.FREE_ON_UNLOCK, [140, 240, 110]);
    },

    /**
     * Mọi thứ cần thẻ giới thiệu của màn: mã intro của bộ sinh (cách chơi, lớp sau) + MỌI ô đặc biệt / quan tài / kiểu
     * khách / hai ghế CÓ TRONG MÀN. Anh 27/10: "khi có tính năng mới thì phải giới thiệu đầu màn" — bản trước chỉ giới
     * thiệu đúng màn ra mắt (INTRO_AT), chọn màn nhảy cóc / cờ seen bật từ trước là khách lạ xuất hiện không lời nào.
     */
    _introIds: function () {
        var lv = this.lv, ids = (lv.intro || []).slice();
        function add(id) { if (ids.indexOf(id) < 0) ids.push(id); }
        lv.stalls.forEach(function (st) { if (st.lock) add(st.lock.kind); if (st.shutter) add('coffin'); });
        if (lv.customers) {
            if (lv.customers.seats === 2) add('seats2');
            lv.customers.list.forEach(function (c) { add('c_' + c.kind); });
        }
        return ids;
    },

    _go: function () {
        this.playing = true;
        if (this.o) { this._syncLeft(); SSCore.ordersTick(this.lv, this.s, this.o, 0); this._drainEvents(); }
        SSSound.music(true, 'play');
        CasualAds.runStarted();
        this._updateCoffins();
        this._lastSec = -1;
        this._updateHud();
        // màn 1 (cách chơi) / màn 2 (lớp sau) là màn hướng dẫn: LẦN NÀO cũng có khung chữ (anh 27/10: "level 1 chưa có
        // tutorial text" — bản trước chỉ hiện lần đầu, hồ sơ đã xem thẻ là mất); ô / khách mới: một câu lần đầu gặp
        var fresh = this._fresh || [], intro = this.lv.intro || [];
        if (intro.indexOf('basic') >= 0) { this._tut = 'basic'; this._showHint(SSText.COACH.drag); return; }
        if (intro.indexOf('layers') >= 0) { this._showHint(SSText.COACH.layers); return; }
        if (this.n <= 2) this._showHint();
        for (var i = 0; i < fresh.length; i++) {
            if (SSText.COACH[fresh[i]]) { this._coach(SSText.COACH[fresh[i]], { avoid: this._introY(fresh[i]), time: 7 }); break; }
        }
    },

    /** y (stage) của thứ mới được giới thiệu: quầy đầu tiên có ô đó, khách thì dải sạp trên. */
    _introY: function (id) {
        var st = this.lv.stalls;
        for (var k = 0; k < st.length && k < this.sv.length; k++) {
            if ((st[k].lock && st[k].lock.kind === id) || (id === 'coffin' && st[k].shutter))
                return this.bY + this.sv[k].node.getPositionY() * this.bScale;
        }
        return this.TY - 380 * SSG.MK;
    },

    /**
     * Khung chữ hướng dẫn: Hazel chỉ tay bên trái + bong bóng lời thoại (cùng nét bong bóng khách) đuôi chỉ về Hazel. Đặt vào chỗ trống trên /
     * dưới bàn; bàn kín thì đè lên nửa bàn xa thứ đang nói tới (opt.avoid). opt.tie = gắn với bóng gợi ý (chạm là tắt),
     * opt.time = tự tắt sau ngần ấy giây.
     */
    _coach: function (text, opt) {
        opt = opt || {};
        this._hideCoach();
        // Hazel bên trái "nói" qua bong bóng ZPS ui_bub_l (thân 660 x 170, đuôi trái chỉ về Hazel), mép phải thân ở W / 2
        var W = 900, TX = 590, BW = 660, BH = 170, bx = W / 2 - BW / 2;
        var node = new cc.Node();
        var lab = SSArt.label(text, 42, { color: [64, 28, 96], w: TX, align: 'left' });
        var h = Math.max(BH, lab.getContentSize().height * lab.getScale() + 60);
        var bg = SSArt.sprite('ui_bub_l');
        bg.setPosition(bx, 0);
        if (h > BH) bg.setScaleY(h / BH);
        node.addChild(bg, 0);
        lab.setPosition(bx, 0);
        node.addChild(lab, 2);
        var hz = SSUi.icon('hazel_point_top', 210);
        hz.setPosition(-W / 2 + 110, 18);
        node.addChild(hz, 3);
        hz.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.6, 0, 8).easing(cc.easeSineInOut()),
                                                  cc.moveBy(0.6, 0, -8).easing(cc.easeSineInOut()))));
        node.setPosition(540, this._coachY(h, opt.avoid));
        node.setCascadeOpacityEnabled(true);
        node.setScale(0.7);
        node.runAction(cc.scaleTo(0.2, 1).easing(cc.easeBackOut()));
        this.stage.addChild(node, 392);
        this._coachNode = node;
        this._coachTie = !!opt.tie;
        if (opt.time) {
            var self = this;
            node.runAction(cc.sequence(cc.delayTime(opt.time), cc.callFunc(function () {
                if (self._coachNode === node) self._hideCoach();
            })));
        }
    },

    _hideCoach: function () {
        var node = this._coachNode;
        if (!node) return;
        this._coachNode = null;
        this._coachTie = false;
        node.stopAllActions();
        node.runAction(cc.sequence(cc.fadeOut(0.15), cc.removeSelf(true)));
    },

    /** Chỗ đặt khung cao h: khoảng trống dưới bàn, rồi trên bàn; không đủ thì đè nửa bàn xa avoid. */
    _coachY: function (h, avoid) {
        var A = this._boardArea(), half = SSG.TH / 2 * this.bScale, lo = 1e9, hi = -1e9;
        for (var k = 0; k < this.sv.length; k++) {
            var y = this.bY + this.sv[k].node.getPositionY() * this.bScale;
            lo = Math.min(lo, y - half);
            hi = Math.max(hi, y + half);
        }
        if (lo - A.bottom >= h + 30) return (A.bottom + lo) / 2;
        if (A.top - hi >= h + 30) return (A.top + hi) / 2;
        var top = A.top - h / 2 - 6, bot = A.bottom + h / 2 + 6;
        return avoid !== undefined && Math.abs(avoid - bot) < Math.abs(avoid - top) ? top : bot;
    },

    _showHint: function (text) {
        var p = SSCore.pick(this.lv, this.s, this.t, { smart: true, noise: 0 }, Math.random, null, {}, SSCore.ordersFocus(this.o));
        if (!p) return;
        this._hideHint();
        var a = p.m[0], b = p.m[1], x = this.s.f[a];
        var ka = (a / 3) | 0, kb = (b / 3) | 0;
        var from = this.stage.convertToNodeSpace(this.sv[ka].node.convertToWorldSpace(cc.p(((a % 3) - 1) * SSG.LANE, SSG.CY)));
        var to = this.stage.convertToNodeSpace(this.sv[kb].node.convertToWorldSpace(cc.p(((b % 3) - 1) * SSG.LANE, SSG.CY)));
        var g = SSArt.item(x);
        g.setScale(this.bScale);
        g.setOpacity(0);
        this.stage.addChild(g, 390);
        g.runAction(cc.repeatForever(cc.sequence(
            cc.place(from), cc.fadeTo(0.2, 170), cc.moveTo(0.7, to.x, to.y + 30).easing(cc.easeSineInOut()),
            cc.fadeOut(0.25), cc.delayTime(0.4))));
        this._hint = g;
        this._hintOn = true;
        this._hz('point');
        if (text) this._coach(text, { avoid: (from.y + to.y) / 2, tie: true });
    },

    _hideHint: function () {
        if (this._hint) { this._hint.removeFromParent(true); this._hint = null; }
        if (this._hzPose === 'point') this._hz('idle');
        if (this._coachTie) this._hideCoach();
        this._hintOn = false;
        this.idle = 0;
    },

    _win: function () {
        if (this.over) return;
        var self = this;
        this.over = 'win';
        this.playing = false;
        this._timeWarn(false);
        this._hideHint();
        this._hideCoach();
        this._hz('happy');
        var frac = Math.max(0, this._limit() - this.used) / this._limit();
        var stars = frac >= 0.4 ? 3 : frac >= 0.15 ? 2 : 1;
        var reward = SSSave.win(this.n, this.lv.tier, stars);
        Analytics.logEvent('ss_level_win', 'L' + this.n);
        SSSound.music(false);
        this.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
            SSSound.play('win');
            for (var i = 0; i < 5; i++) self._flash(self.stage, 160 + i * 190, self.HH * 0.5 + (i % 2) * 140, 1.1, i * 0.08);
        }), cc.delayTime(0.6), cc.callFunc(function () {
            SSUi.win(self, self.n, stars, reward, function () {
                CasualAds.roundEnded(function () { self.scene.startLevel(self.n + 1); });
            }, function () { self.scene.backToLobby(); });
        })));
    },

    _lose: function (why) {
        if (this.over) return;
        var self = this;
        this.over = why;
        this.playing = false;
        this._timeWarn(false);
        this._hideHint();
        this._hideCoach();
        this._hz('sad');
        this._cancelDrag();
        this._deselect(true);
        this._setAim(null);
        var kind = why === 'order' && this.o && this.o.fail ? this.o.fail.kind : null;
        Analytics.logEvent('ss_level_lose', why + '_L' + this.n);
        SSSound.music(false);
        SSSound.play('lose');
        var onEnd = function () {
            SSUi.lose(self, why, kind, function () {
                CasualAds.roundEnded(function () { self.scene.startLevel(self.n); });
            }, function () { self.scene.backToLobby(); });
        };
        var onRevive = function () { self._revive(why); };
        this.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () {
            if (CasualAds.canRevive()) {
                SSUi.revive(self, why, kind, function () { CasualAds._playRevive(onRevive, onEnd); }, onEnd);
            } else onEnd();
        })));
    },

    _revive: function (why) {
        if (why === 'time') {                               // +30 s: số giờ chạy lên như Potion
            var before = Math.max(0, this._limit() - this.used);
            this.bonus += SSDefs.REVIVE_SECONDS;
            this._timeGain(before, before + SSDefs.REVIVE_SECONDS);
        }
        else if (why === 'order' && this.o) {
            this.o.seats.forEach(function (c) { c.left = c.total; c.used = 0; });
            this.o.fail = null;
        } else if (why === 'stuck') {
            if (!this.trayUsed) {
                SSCore.boostTray(this.lv, this.s);
                this.trayUsed = true;
                this.sv.push(this._makeStall(this.lv.stalls.length - 1));
                this._layout(true);
            } else {
                SSCore.boostBroom(this.lv, this.s, this.t, Math.random);
            }
            this._refreshAll();
        }
        Analytics.logEvent('ss_level_revive', why + '_L' + this.n);
        this.over = null;
        this.playing = true;
        this._hz('idle');
        this._lastSec = -1;
        SSSound.music(true, 'play');
        this._updateHud();
        this._syncSeats();
    },

    /** Phím back / nút tạm dừng. */
    onBack: function () {
        var self = this;
        if (this._popups.length) {
            var top = this._popups[this._popups.length - 1];
            if (top.back) top.back();
            return;
        }
        if (this.over || this._flying) return;
        if (this.aim) { this._setAim(null); return; }
        this.paused = true;
        SSSound.music(false);
        SSUi.pause(this, {
            resume: function () { self.paused = false; if (self.playing) SSSound.music(true, 'play'); },
            restart: function () { self.scene.startLevel(self.n); },
            home: function () { self.scene.backToLobby(); },
            music: function () { }
        });
    },

    onExit: function () {
        this.unscheduleUpdate();
        this._super();
    }
});

SSBoard.GOAL_COL = [255, 168, 50];
SSBoard.BAR_COL = { ice: [120, 210, 255], ok: [120, 220, 90], mid: [250, 190, 50], low: [255, 80, 90] };
