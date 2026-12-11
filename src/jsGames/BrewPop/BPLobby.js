// FILE: src/jsGames/BrewPop/BPLobby.js
/**
 * Sảnh Brew Pop! — 3 tab theo mockup anh duyệt 12/11: HOME (m4_lobby: biển tên tiệm, Daily / 7 Days / Upgrade, nút PLAY
 * "Day n", chỗ trang trí), MAP (m4_map: 3 tiệm trên lối mòn, khoá tới khi thắng ngày 30 tiệm trước), SHOP (m5_shop_t:
 * gem miễn phí bằng QC, booster bằng gem, x2 tốc độ). Thanh tim / xu / gem trên đỉnh và thanh tab dưới đáy dùng chung.
 *
 * Bố cục: toạ độ khung mockup 1080 x 1620 (BPUiLayout, tools/bp_ui.py). Màn cao hơn 1620: thanh trên, biển tên, nút
 * cạnh neo ĐỈNH; nút PLAY và thanh tab neo ĐÁY; nền phủ kín (cover) và chỗ trang trí đi theo nền.
 */
var BPLobby = cc.Layer.extend({
    ctor: function (scene, tab) {
        this._super();
        // sảnh: vỏ GUI theo tiệm đang chọn (anh 20/11 "GUI, popup giữ form, chỉ khác theme"); bàn cũ onExit sau không gỡ
        BPArt.setSkin(BPSave.get().shop || 'hut', this);
        this.scene = scene;
        var ws = cc.director.getWinSize();
        this.K = Math.min(ws.width / 1080, ws.height / 1620);
        this.HH = ws.height / this.K;
        this.WW = ws.width / this.K;
        // ST: vùng an toàn trên (tai thỏ / lỗ camera, BPArt.safeTop) - mọi món neo đỉnh (thanh ví, biển tên tiệm, nút bên)
        // dùng _dy() (= HH - 1620 - ST); nền phủ trọn HH
        this.ST = BPArt.safeTop(this.HH);
        BPArt.setStageScale(this.K);
        this.addChild(new cc.LayerColor(cc.color(24, 10, 40, 255), ws.width, ws.height), -1);
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.stage.setPosition((this.WW - 1080) / 2 * this.K, 0);
        this.addChild(this.stage);
        this._popups = [];
        this.prof = BPSave.get();
        this.zone = BPUi.zone(this.stage, { swallow: true });
        this.L = {};
        var Z = { bg: 0, prop: 1, ui: 3, bar: 5, top: 6 };
        for (var z in Z) if (Z.hasOwnProperty(z)) { this.L[z] = new cc.Node(); this.stage.addChild(this.L[z], Z[z]); }
        this._buildTop();
        this._buildTabs();
        this.show(tab || 'home');
        // vừa thắng ngày về sảnh: xu + gem của popup thắng bay từ giữa sân về ví (số giữ cũ tới khi tới, anh 16/11)
        var pd = BPLobby.pend, self0 = this;
        BPLobby.pend = null;
        if (pd && (pd.coins || pd.gems)) {
            this._gemHold = this.prof.gems - (pd.gems || 0);
            this._coinHold = this.prof.coins - (pd.coins || 0);
            this._syncTop(true);
            this.runAction(cc.sequence(cc.delayTime(0.55), cc.callFunc(function () {
                self0._reward({ coins: pd.coins, gems: pd.gems }, self0.stage.convertToWorldSpace(cc.p(540, self0.HH * 0.42)));
            })));
        }
        this.scheduleUpdate();
    },

    /** y khung 1620 -> y màn: neo đỉnh. */
    _t: function (y) { return y + this._dy(); },
    /** Độ dời món neo đỉnh khung 1620 (dưới tai thỏ ST). */
    _dy: function () { return this.HH - 1620 - (this.ST || 0); },

    /** Sảnh không có banner: bàn -> sảnh thì sảnh vào trước (gỡ banner ở đây), bàn cũ rời sau chỉ gỡ listener. */
    onEnter: function () {
        this._super();
        try { if (typeof MyGameAds !== 'undefined') MyGameAds.getInstance().hideBanner(); } catch (e) {}
    },

    /* ── thanh trên + tab ─────────────────────────────────────────────────────────────────────────────────── */

    /**
     * Thanh trên (kit7, anh 13/11 khuya "tim coin, kc slot to không đều, text lệch ... nhờ codex vẽ lại"): BACK | tim |
     * xu | gem | bánh răng — Codex vẽ lại 3 viên CÙNG cỡ + 2 nút tròn cùng cỡ; tools/bp_ui7.py đặt cả hàng (tâm y 60
     * mockup, nút 96 px, khe 10 px) và chữ vào giữa thân tím đo trên hình (T.maxW = 90 % thân). Mảnh neo đỉnh (-dy).
     */
    _buildTop: function () {
        var L = this.L.top, self = this, dy = this._dy();
        function add(key) { var s = BPUi.piece(key, 0, -dy); L.addChild(s, 0); return s; }
        add('pill_life'); add('pill_coin'); add('pill_gem');
        function txt(key, str) { var t = BPUi.mtext(key, str, 0, -dy); L.addChild(t, 2); return t; }
        this.lifeN = txt('life_n', '5');
        this.lifeT = txt('life_full', BPText.ui.full);
        // anh 24/11 "text số lượng tim hơi thấp" (đo: số tâm thấp hơn trọng tâm trái tim 4 px, giờ / Full thấp hơn tâm thân
        // thanh 2,2 px; "∞" không có trong Baloo -> máy mượn font khác, nằm thấp 5 px dưới tâm tim): nâng chữ; tim vô hạn = ký
        // hiệu ic_inf_sym (Codex vẽ riêng y như vô cực trên ic_inf, cỡ theo tỉ lệ trên tim đó) giữa trái tim, ẩn số
        var H = BPLobby.HUD, pa = BPUiLayout.at.pill_life;
        this.lifeN.setPositionY(this.lifeN.getPositionY() + H.numUp);
        this.lifeT.setPositionY(this.lifeT.getPositionY() + H.timeUp);
        if (pa && BPArt.frame('ic_inf_sym')) {
            this.lifeInf = BPArt.sprite('ic_inf_sym');
            this.lifeInf.setPosition(pa[0] + H.inf[0], pa[1] + dy + H.inf[1]);
            this.lifeInf.setScale(H.inf[2]);
            this.lifeInf.setVisible(false);
            L.addChild(this.lifeInf, 2);
        }
        this.coinT = txt('coin_n', '0');
        this.gemT = txt('gem_n', '0');
        var gear = BPUi.pieceButton('btn_gear', 0, -dy);
        L.addChild(gear, 1);
        BPUi.button(this.zone, gear, function () { BPPopups.settings(self); });
        // bản một game trên iOS không được rời game: không tạo nút BACK sảnh (phím back cứng giữ nguyên) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            var back = BPUi.pieceButton(BPUiLayout.at.btn_backL ? 'btn_backL' : 'btn_gear', 0, -dy);
            L.addChild(back, 1);
            BPUi.button(this.zone, back, function () { self._askExit(); });
        }
        // chạm cả viên xu / gem: sang cửa hàng; viên tim: hết mạng thì popup hồi tim
        var plusC = BPUi.pieceButton('pill_coin', 0, -dy), plusG = BPUi.pieceButton('pill_gem', 0, -dy);
        var plusL = BPUi.pieceButton('pill_life', 0, -dy);
        plusC._sp.setVisible(false); plusG._sp.setVisible(false); plusL._sp.setVisible(false);
        L.addChild(plusC, 0); L.addChild(plusG, 0); L.addChild(plusL, 0);
        BPUi.button(this.zone, plusC, function () { BPPopups.noCoins(self, 0); });     // shop không bán xu (anh 14/11)
        BPUi.button(this.zone, plusG, function () { self.show('shop'); });
        BPUi.button(this.zone, plusL, function () { if (!BPSave.infinite() && BPSave.get().lives < BPSave.LIFE_MAX) BPPopups.noLives(self); });
        var bs = this.zone._btns;
        for (var i = 0; i < bs.length; i++) bs[i]._keep = true;      // nút thanh trên: giữ qua đổi tab
        this._syncTop(true);
    },

    /** Hỏi trước khi về menu portal (nút BACK + phím back ở tab Home). */
    _askExit: function () {
        var self = this;
        if (this._popups.length) return;
        BPPopups.confirmExit(this, function () { self.scene.exitGame(); });
    },

    _syncTop: function (force) {
        var P = this.prof;
        BPSave.regen();
        // tim vô hạn quà 7 ngày đang bay về viên tim (_rewardFly): giữ hiện số tim cũ tới khi tới nơi
        var inf = this._infHold ? false : BPSave.infinite();
        // gem / xu đang bay về ví (_reward / _rewardFly): số cũ giữ, đếm dần theo từng viên tới nơi
        var gems = this._gemHold !== null && this._gemHold !== undefined ? this._gemHold : P.gems;
        var coins = this._coinHold !== null && this._coinHold !== undefined ? this._coinHold : P.coins;
        var key = P.lives + '|' + coins + '|' + gems + '|' + (inf ? 1 : 0) + '|' + Math.floor(Date.now() / 1000);
        if (!force && key === this._topKey) return;
        this._topKey = key;
        BPUi.retext(this.lifeN, inf ? '∞' : String(P.lives));
        if (this.lifeInf) { this.lifeInf.setVisible(inf); this.lifeN.setVisible(!inf); }
        var t;
        if (inf) t = BPUi.clock((P.infUntil - Date.now()) / 1000);
        else t = P.lives >= BPSave.LIFE_MAX ? BPText.ui.full : BPUi.clock(BPSave.nextLifeSec());
        BPUi.retext(this.lifeT, t);
        BPUi.retext(this.coinT, BPUi.fmt(coins));
        BPUi.retext(this.gemT, BPUi.fmt(gems));
    },

    _buildTabs: function () {
        var L = this.L.bar, self = this;
        L.addChild(BPUi.piece('tab_bar'), 0);
        this.tabSel = BPUi.piece('tab_sel');
        L.addChild(this.tabSel, 1);
        var tabs = [['shop', 'ic_shop', 'tab_shop', BPText.ui.tabShop], ['home', 'ic_home', 'tab_home', BPText.ui.tabHome],
                    ['map', 'ic_map', 'tab_map', BPText.ui.tabMap]];
        this.tabX = {};
        for (var i = 0; i < tabs.length; i++) {
            (function (T) {
                var b = BPUi.pieceButton(T[1]);
                L.addChild(b, 2);
                var lb = BPUi.mtext(T[2], T[3]);
                lb.setPosition(lb.getPositionX() - b.getPositionX(), lb.getPositionY() - b.getPositionY());
                b.addChild(lb, 3);
                b._size = cc.size(300, 230);
                b._cy = lb.getPositionY() / 2;
                b._keep = true;
                BPUi.button(self.zone, b, function () { self.show(T[0]); });
                self.tabX[T[0]] = BPUi.at(T[1])[0];
            })(tabs[i]);
        }
    },

    /* ── đổi tab ──────────────────────────────────────────────────────────────────────────────────────────── */

    show: function (tab, quiet) {
        if (this.tab === tab) return;
        this.tab = tab;
        // nút của tab cũ: chỉ giữ nút thanh trên + tab (đánh dấu _keep lúc dựng). Lọc TRƯỚC khi gỡ node và không gọi hàm
        // native trên nút: trên JSB node đã gỡ bị nhả ngay, getParent() ném "Invalid Native Object" -> show() đứt giữa
        // chừng, sảnh trống (anh 13/11 "vào menu, shop đều crash và ko thấy gì"; harness không bắt, ClientJS.exe bắt được
        // — scratch-mh/bp-sim)
        var keep = [];
        for (var i = 0; i < this.zone._btns.length; i++) {
            var b = this.zone._btns[i];
            if (b._keep) keep.push(b);
        }
        this.zone._btns = keep;
        this.badgeUpg = this.badgeDaily = this.badge7 = null;      // huy hiệu nằm ở tab Home: gỡ cùng tab (JSB nhả node)
        this.fgBtn = null;
        this.L.bg.removeAllChildren(true);
        this.L.prop.removeAllChildren(true);
        this.L.ui.removeAllChildren(true);
        this.tabSel.setPositionX(this.tabX[tab] || 540);
        if (tab === 'home') this._buildHome();
        else if (tab === 'map') this._buildMap();
        else this._buildShop();
        if (!quiet) { this._enter(); BPSound.play('tab'); }       // quiet: dựng lại tại chỗ (deco vừa bay về vòng búa)
    },

    /**
     * Vào tab — biên đạo theo NHÓM có thứ tự (anh 17/11 lượt 1 "khi vào sảnh, lobby, map nên có action trông cho sinh
     * động"; lượt 2 "slot còn hiện trước background nền shop, chưa theo thứ tự, biển hiệu nên đung đưa nhẹ; map nên hiện từ
     * map thấp lên map cao; tự tư duy làm thật ngon"). Lượt 1 xếp theo độ cao -> thẻ shop (tâm cao) hiện trước khung bảng
     * (tâm thấp), từng mảnh của một thẻ (khung / icon / chữ / nút) hiện lệch nhau. Nay:
     *   - nền hiện trước tiên (tối -> sáng ENTER.bgIn s + phóng nhẹ bg -> 1), mọi khối chờ nền;
     *   - khối mang dấu `_in` (BPLobby.inMark lúc dựng: o = thứ tự nhóm, k = kiểu, c = tâm nhóm, s = cỡ đầu, fx = hàm khi
     *     đáp): nhóm o hiện sau t0 + (o - o nhỏ nhất) x ENTER.unit s, cả nhóm cùng nhịp; khối không dấu mờ dần sau cùng;
     *   - kiểu: pop = bung nảy quanh TÂM NHÓM (thẻ shop như một khối liền); hang = biển treo rơi xuống nảy rồi đung đưa
     *     quanh đầu dây; slideL / slideR = trượt vào từ mép; rise = nhô từ dưới; drop = rơi ngắn nảy; fade = chỉ hiện dần.
     *   Vị trí đi bằng moveBy (cộng dồn với action riêng của khối: ghim map nhún...); khối đang có action riêng thì không phóng
     *   (nút PLAY nhún, đồ trang trí đung đưa).
     */
    _enter: function () {
        var E = BPLobby.ENTER, list = [], i;
        var bgs = this.L.bg.getChildren();
        for (i = 0; i < bgs.length; i++) {
            var bg = bgs[i], s0 = bg.getScale();
            bg.setScale(s0 * E.bg);
            bg.setOpacity(0);
            bg.runAction(cc.spawn(cc.fadeTo(E.bgIn, 255), cc.scaleTo(E.bgT, s0).easing(cc.easeSineOut())));
        }
        var add = function (L) {
            var c = L.getChildren();
            for (var j = 0; j < c.length; j++) if (c[j].isVisible()) list.push(c[j]);
        };
        add(this.L.prop);
        add(this.L.ui);
        // trễ tỉ lệ số nhóm (E.unit s / đơn vị): nhóm cách xa (tiệm map thấp -> cao) có nhịp rõ, mảnh cùng thẻ cùng lúc;
        // khối không dấu hiện sau nhóm cuối nửa đơn vị
        var lo = 1e9, hi = -1e9;
        for (i = 0; i < list.length; i++) if (list[i]._in) { lo = Math.min(lo, list[i]._in.o); hi = Math.max(hi, list[i]._in.o); }
        if (lo > hi) { lo = 0; hi = 0; }
        for (i = 0; i < list.length; i++) {
            var m = list[i]._in || (list[i]._in = { o: hi + 0.5, k: 'fade' });
            this._inPlay(list[i], m, E.t0 + (m.o - lo) * E.unit);
        }
    },

    /** Một khối vào sân theo dấu m sau d giây (xem _enter). */
    _inPlay: function (n, m, d) {
        var E = BPLobby.ENTER, x = n.getPositionX(), y = n.getPositionY(), sx = n.getScaleX(), sy = n.getScaleY();
        var op = n.getOpacity(), busy = n.getNumberOfRunningActions() > 0, k = m.k, ox = 0, oy = 0, t = E.t, sc = null, ez;
        BPUi.casDeep(n);                                 // chữ / huy hiệu con của thẻ, nút hiện cùng khối (không hiện trước)
        n.setOpacity(0);
        if (k === 'pop') {
            var c = m.c || cc.p(x, y), k0 = m.s || E.pop;
            if (busy) oy = -E.popDrop * 2;
            else {
                ox = (c.x + (x - c.x) * k0) - x;
                oy = (c.y + (y - c.y) * k0) - y - E.popDrop;
                n.setScale(sx * k0, sy * k0);
                sc = cc.scaleTo(t, sx, sy).easing(cc.easeBackOut());
            }
        } else if (k === 'hang') { oy = E.hangDrop; t = E.hangT; }
        else if (k === 'slideL') ox = -E.slide;
        else if (k === 'slideR') ox = E.slide;
        else if (k === 'rise') oy = -E.rise;
        else if (k === 'drop') { oy = E.drop; t = E.dropT; }
        else if (k === 'swing') {                        // biển treo dây dài: lắc từ swing0 độ tắt dần rồi đung đưa
            var a0 = E.swing0, rs = [];
            n.setRotation(a0);
            for (var q = 1; q <= 3; q++) rs.push(cc.rotateTo(E.swingT * (1 - q * 0.12), a0 * Math.pow(-E.swingDamp, q)).easing(cc.easeSineInOut()));
            n.runAction(cc.sequence(cc.delayTime(d), cc.fadeTo(E.fadeT, op)));
            n.runAction(cc.sequence(cc.delayTime(d), rs[0], rs[1], rs[2], cc.rotateTo(E.swingT * 0.5, 0).easing(cc.easeSineOut()),
                                    cc.callFunc(function () { BPLobby.sway(n, m.a || E.swayA, E.swayT); })));
            return;
        }
        ez = k === 'hang' || k === 'drop' ? cc.easeBounceOut() : cc.easeBackOut();
        if (ox || oy) n.setPosition(x + ox, y + oy);
        var fade = cc.fadeTo(k === 'fade' ? E.fadeSlow : E.fadeT, op);
        var go = !ox && !oy ? fade : sc ? cc.spawn(fade, cc.moveBy(t, -ox, -oy).easing(ez), sc) : cc.spawn(fade, cc.moveBy(t, -ox, -oy).easing(ez));
        var after = k === 'hang' ? function () { BPLobby.sway(n, m.a || E.swayA, E.swayT); if (m.fx) m.fx(); } : m.fx;
        n.runAction(after ? cc.sequence(cc.delayTime(d), go, cc.callFunc(after)) : cc.sequence(cc.delayTime(d), go));
    },

    /**
     * Nền phủ kín màn (giữ tỉ lệ), trả hệ số + hàm đổi toạ độ khung 1620 -> màn theo nền. Nền vẽ cao 9:20 (1080 x 2400,
     * tools/bp_ui.py TALL): khung mockup 1620 nằm đúng giữa ảnh -> máy 16:9 / 20:9 không phải phóng nền (trước phóng 1,48
     * lần ở 20:9, mờ + mất hai bên), chỉ lộ thêm tranh trên / dưới.
     */
    _cover: function (file) {
        var bg = BPArt.image(file), cs = bg.getContentSize(), self = this;
        var s = Math.max(this.WW / Math.max(1, cs.width), this.HH / Math.max(1, cs.height));
        var k = s * cs.width / 1080;                 // px khung 1080 -> px stage của nền
        bg.setScale(s);
        bg.setPosition(540, this.HH / 2);
        this.L.bg.addChild(bg);
        // shift(d): dời cả nền (và mọi thứ đặt theo C.p) xuống d px, tối đa phần nền thừa dưới mép màn (m) — không hở mép
        var C = { s: k, sh: 0, m: Math.max(0, (cs.height * s - this.HH) / 2) };
        C.p = function (x, y) { return cc.p(540 + (x - 540) * k, self.HH / 2 - C.sh + (y - 810) * k); };
        C.shift = function (d) { C.sh = Math.max(0, Math.min(C.m, d)); bg.setPositionY(self.HH / 2 - C.sh); };
        return C;
    },

    _buildHome: function () {
        var self = this, P = this.prof, sid = P.shop, U = this.L.ui, dy = this._dy();
        // tiệm 2-3: sân nhà vẽ riêng (bp_home_<tiệm>.webp, cùng bố cục / 3 vòng búa như sân tiệm 1)
        var C = this._cover(sid === 'hut' ? (BPUiLayout.bg.k2_home || 'bp_home_hut.webp') : BPArt.shopImg('home', sid));
        // cân bố cục (anh 24/11 "lobby có cảm giác dồn lên trên quá, bên dưới trống"): dời cả cảnh (tiệm + vòng búa + đồ trang
        // trí) xuống trong phần nền thừa, tới khi khoảng sàn dưới vòng búa còn vừa nút PLAY + PLAY_GAP mỗi bên (PLAY ở giữa)
        C.shift(this._homePadB(C) - this._homeTabT() - BPArt.sprite(BPUiLayout.at.btn_play[4]).getContentSize().height -
                2 * BPLobby.PLAY_GAP);
        // trang trí: đã xây thì hiện vật, chưa xây thì vòng sáng búa (chạm = mở Upgrade tab Trang trí)
        var D = BPMeta.decorList(sid), rec = BPSave.shop(sid), AT = BPLobby.DECOR_AT[sid];
        var spots = ['dc_lantern', 'spot0', 'spot1', 'spot2'];
        this._decorSlot = {};
        for (var i = 0; i < D.length && i < spots.length; i++) {
            if (AT && AT[D[i][0]]) { this._decorAt(C, i, D[i][0], AT[D[i][0]], rec.decor[D[i][0]]); continue; }
            var id = D[i][0], k = i === 0 ? 'dc_lantern' : spots[i], a = BPUi.at(k);
            var pos = C.p(a[0], a[1]);
            // chỗ + cỡ món đã xây (cả khi chưa xây): đích bay của món vừa mua (decorFly)
            var rr = BPUiLayout.at[i === 0 ? 'dc_lantern' : k], kk = C.s * ((rr && rr[2]) || 1) * BPLobby.DECOR.k;
            this._decorSlot[id] = i === 0 ? { x: pos.x, y: pos.y, k: kk, ay: 0.5 } : { x: pos.x, y: pos.y - 14 * kk, k: kk, ay: 0.08 };
            if (rec.decor[id]) {
                var it = BPArt.sprite('dc_' + id), ks;
                if (i === 0) {
                    var ref = BPUiLayout.at.dc_lantern;
                    ks = C.s * (ref ? ref[2] : 1) * BPLobby.DECOR.k;
                    it.setPosition(pos);
                } else {
                    // hoa / biển / ghế (trang bp_decor, cỡ px khung 1080): chân đồ đứng giữa vòng búa, nhỏ dần theo vòng xa
                    var raw = BPUiLayout.at[k];
                    ks = C.s * ((raw && raw[2]) || 1) * BPLobby.DECOR.k;
                    it.setAnchorPoint(0.5, 0.08);
                    it.setPosition(cc.p(pos.x, pos.y - 14 * ks));
                }
                it.setScale(ks);
                this.L.prop.addChild(it, 10 - i);             // vòng sau (y cao, nhỏ hơn) nằm dưới vòng trước
                BPLobby.inMark(it, 2 + i * 0.3, 'pop');
                if (this._decorLand === id) this._decorLanded(it, ks);
                else if (this._decorNew === id) this._decorPop(it, ks);
                this._decorFx(it, ks, id, i);
            } else if (i > 0) {
                var sp = BPUi.pieceButton(k);
                sp.setPosition(pos);
                sp.setScale(C.s);
                sp._sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 150), cc.fadeTo(0.8, 255))));
                this.L.prop.addChild(sp, 1);
                BPLobby.inMark(sp, 2 + i * 0.3, 'pop');
                BPUi.button(this.zone, sp, function () { BPPopups.upgrade(self, 'decor'); });
            }
        }
        // biển tên treo: khối gốc ở mép trên giữa biển (khúc dây vẽ liền biển, nền không có dây) -> rơi xuống nảy rồi đung đưa
        // tên tiệm giữa MẶT GỖ biển, chừa lề (anh 24/11 "text trong bảng tên map bị lệch và tràn ra ngoài": chữ mockup lệch phải
        // 20 px so với tâm mặt gỗ, rộng tối đa 514 / mặt 556 px -> viền chữ dày chạm khung vàng, máy thật chữ rộng hơn là tràn)
        var sg = BPUi.piece('sign', 0, -dy), nm = BPUi.mtext('shop_name', BPText.shops[sid].sign, 0, -dy, { maxW: BPLobby.SIGN.maxW });
        nm.setPositionX(sg.getPositionX() + BPLobby.SIGN.cx);
        var sgH = sg.getContentSize().height * sg.getScaleY(), hang = new cc.Node();
        hang.setPosition(sg.getPositionX(), sg.getPositionY() + sgH / 2);
        sg.setPosition(0, -sgH / 2);
        nm.setPosition(nm.getPositionX() - hang.getPositionX(), nm.getPositionY() - hang.getPositionY());
        hang.addChild(sg, 0);
        hang.addChild(nm, 1);
        U.addChild(hang, 0);
        BPLobby.inMark(hang, 1, 'hang');
        // hai dãy nút dọc (Daily / 7 Days trái, Upgrade / Free phải) hạ BPLobby.SIDE.down px khung dưới chỗ mockup
        var sd = -dy + BPLobby.SIDE.down;
        var bd = BPUi.pieceButton('btn_daily', 0, sd), b7 = BPUi.pieceButton('btn_7days', 0, sd + BPLobby.SIDE.gap),
            bu = BPUi.pieceButton('btn_upg', 0, sd);
        U.addChild(bd, 1); U.addChild(b7, 1); U.addChild(bu, 1);
        BPLobby.inMark(bd, 3, 'slideL'); BPLobby.inMark(b7, 3.5, 'slideL'); BPLobby.inMark(bu, 3, 'slideR');
        BPUi.button(this.zone, bd, function () { BPPopups.daily(self); });
        BPUi.button(this.zone, b7, function () { BPPopups.login7(self); });
        BPUi.button(this.zone, bu, function () { BPPopups.upgrade(self, 'tools'); });
        this.badges = [];
        this.badgeUpg = this._badge(bu, 'badge', -dy);
        this.badgeDaily = this._badge(bd, null, -dy);
        this.badge7 = this._badge(b7, null, -dy);
        this._buildFreeGem(dy);
        if (typeof BPCheat !== 'undefined') BPCheat.lobbyButton(this, U, dy);      // chỉ gói test
        // nút PLAY GIỮA khoảng sàn trống: đáy vòng búa thấp nhất (spot0..2, đi theo nền) .. đỉnh nút HOME thanh tab (neo đáy)
        // — anh 24/11 "nút play đang đặt cao ở cả 3 map" (máy 18:9: PLAY sát vòng búa, dưới trống cả khoảng sàn). Trước: theo
        // nền (13/11 "nút play thấp trong khi phía trên trống nhiều" — nền cũ); thiếu số đo thì theo nền như cũ
        var pa = BPUi.at('btn_play'), padB = this._homePadB(C), lift;
        if (padB < 1e9) lift = (padB + this._homeTabT()) / 2 - pa[1];
        else lift = (C.p(pa[0], pa[1]).y - pa[1]) * BPLobby.PLAY_FOLLOW;
        var play = BPUi.pieceButton('btn_play');
        U.addChild(play, 2);
        BPLobby.inMark(play, 4.5, 'rise');
        this.playB = play;
        var pl = BPUi.mtext('play', BPText.ui.play), pd = BPUi.mtext('play_day', BPText.ui.dayN(this._day()));
        pl.setPosition(pl.getPositionX() - play.getPositionX(), pl.getPositionY() - play.getPositionY());
        pd.setPosition(pd.getPositionX() - play.getPositionX(), pd.getPositionY() - play.getPositionY());
        play.addChild(pl, 2); play.addChild(pd, 2);
        play.setPositionY(play.getPositionY() + lift);   // dời sau khi đặt chữ (chữ đo theo chỗ mockup)
        play._size = cc.size(play._size.width * 0.75, play._size.height * 0.8);
        play.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, 1.03), cc.scaleTo(0.7, 1))));
        play._s0 = 1;
        BPUi.button(this.zone, play, function () { self.scene.playCurrent(); });
        BPUi.sparkle(U, pa[0] + 200, pa[1] + 60 + lift, 60, 3, { loop: true, z: 5 });
        this._syncBadges();
    },

    /** Sảnh: đáy vòng búa thấp nhất (spot0..2, theo nền C) px stage; thiếu số đo = 1e9. */
    _homePadB: function (C) {
        var b = 1e9, AT = BPLobby.DECOR_AT[this.prof.shop], RG = BPLobby.DECOR_RING, id, fa;
        if (AT) {                                        // tiệm 2-3: chân món / đáy vòng búa thấp nhất (đã xây hay chưa như nhau)
            var rh = BPArt.size('spot').h || 101;
            for (id in AT) {
                fa = AT[id];
                b = Math.min(b, C.p(fa[0], Math.min(fa[1], fa[1] + RG.up - rh * this._ringK(fa) / 2)).y);
            }
            return b;
        }
        for (var q = 0; q < 3; q++) {
            var sa = BPUiLayout.at['spot' + q];
            if (sa) b = Math.min(b, C.p(sa[0], sa[1]).y - BPArt.sprite(sa[4]).getContentSize().height * sa[2] * C.s / 2);
        }
        return b;
    },

    /**
     * Đồ trang trí tiệm 2-3 (DECOR_AT, anh 24/11 "ghế map 2 vẫn lơ lửng ... ghép cho đẹp, ko được chắp vá"): đã xây = hình
     * đứng chân đúng chỗ + cỡ đo trên demo sân Codex (neo giữa đáy, tỉ lệ C.s như nền, món gần nằm trên món xa); chưa xây =
     * vòng búa ngay dưới chân (chạm = mở Upgrade tab Trang trí).
     */
    _decorAt: function (C, i, id, fa, built) {
        var self = this, fp = C.p(fa[0], fa[1]), RG = BPLobby.DECOR_RING;
        this._decorSlot[id] = { x: fp.x, y: fp.y, k: C.s, ay: 0 };
        if (built) {
            var it = BPArt.sprite('dc_' + id);
            it.setAnchorPoint(0.5, 0);
            it.setPosition(fp);
            it.setScale(C.s);
            this.L.prop.addChild(it, 2 + Math.max(0, Math.min(8, Math.round((720 - fa[1]) / 12))));
            BPLobby.inMark(it, 2 + i * 0.3, 'pop');
            if (this._decorLand === id) this._decorLanded(it, C.s);
            else if (this._decorNew === id) this._decorPop(it, C.s);
            this._decorFx(it, C.s, id, i);
            return;
        }
        var sp = BPUi.pieceButton('spot0'), rk = this._ringK(fa), cs = sp._sp.getContentSize();
        sp._sp.setScale(rk);
        sp._size = cc.size(cs.width * rk, cs.height * rk);
        sp.setPosition(C.p(fa[0], fa[1] + RG.up));
        sp.setScale(C.s);
        sp._sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 150), cc.fadeTo(0.8, 255))));
        this.L.prop.addChild(sp, 1);
        BPLobby.inMark(sp, 2 + i * 0.3, 'pop');
        BPUi.button(this.zone, sp, function () { BPPopups.upgrade(self, 'decor'); });
    },

    /** Cỡ vòng búa chỗ trống theo bề ngang món (DECOR_AT [x, y, rộng]). */
    _ringK: function (fa) {
        var RG = BPLobby.DECOR_RING;
        return Math.max(RG.k0, Math.min(RG.k1, fa[2] * RG.w / (BPArt.size('spot').w || 203)));
    },

    /** Sảnh: đỉnh nút HOME thanh tab (neo đáy màn) px stage. */
    _homeTabT: function () {
        var ts = BPUiLayout.at.tab_sel;
        return ts ? ts[1] + BPArt.sprite(ts[4]).getContentSize().height / 2 : 300;
    },

    /**
     * Nút Free dưới Upgrade (anh 13/11 tối: "nghĩ cách cho user kiếm kim cương và xem video để lấy kim cương"): kit6
     * btn_fgem (Codex, cùng kiểu Daily / 7 Days / Upgrade, phần chữ để trống), chữ Baloo in đè cùng chỗ / cỡ chữ vẽ sẵn
     * của nút cạnh (đo: tâm chữ -44 px, cao ~32 px). Sẵn sàng: chữ "Free", chấm đỏ = lượt còn hôm nay, nút nhún +
     * lấp lánh; đang chờ: nút tối, chữ = đồng hồ; hết lượt: tối + "Done". Chạm lúc sẵn sàng = xem QC +FREE_GEM.gems, gem
     * bay lên viên gem thanh trên.
     */
    /** Đồ trang trí vừa mua: bung từ 0, nảy, lấp lánh + tiếng (luật sảnh casual phải wow). */
    /**
     * Đồ trang trí đã xây phải thấy "đáng tiền" (anh 15/11 "phụ kiện trang trí ở sảnh có nhưng ko nổi bật, vì phải bỏ tiền
     * mua nên cần chăm chút để user thấy giá trị"): to hơn DECOR.k (tiệm 1), lấp lánh quanh, động nhẹ
     * theo kiểu đồ (đèn: quầng đèn lập loè; hoa: đung đưa từ gốc; biển / ghế: nhún), chạm = nảy + lấp lánh + tiếng.
     */
    _decorFx: function (it, ks, id, i) {
        var F = BPLobby.DECOR, L = this.L.prop, cs = it.getContentSize(), w = cs.width * ks, h = cs.height * ks;
        var ap = it.getAnchorPoint(), p = it.getPosition();
        var footY = p.y - h * ap.y, mid = cc.p(p.x, footY + h / 2);
        // (anh 24/11 "ánh sáng dưới deco xấu quá, lố mà ko hợp": bỏ quầng vàng thở dưới chân — đồ đứng trên nền đất vẽ sẵn
        // trong hình, có bóng tiếp đất)
        if (id === 'lantern' && BPArt.frame('fx_glow')) {  // đèn lồng: quầng ấm lập loè quanh KÍNH đèn (đo theo hình từng tiệm)
            var gz = BPArt.size('fx_glow'), lg = BPArt.sprite('fx_glow'), lp = BPLobby.DECOR_LAMP[this.prof.shop] || F.lamp;
            var lo = lp[3] || 1;                             // [x, y] so với TÂM hình (neo nào cũng đúng), [2] cỡ quầng, [3] x độ sáng
            lg.setPosition(mid.x + lp[0] * ks, mid.y + lp[1] * ks);
            lg.setScale((lp[2] || cs.width * F.lampK) * ks / Math.max(1, gz.w));
            lg.setColor(cc.color(255, 196, 90));
            lg.setOpacity(170 * lo);
            BPFx.glowBlend(lg);
            L.addChild(lg, 11);
            lg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.35, 230 * lo), cc.fadeTo(0.25, 150 * lo), cc.fadeTo(0.5, 210 * lo),
                                                      cc.fadeTo(0.3, 130 * lo), cc.fadeTo(0.45, 190 * lo))));
        }
        BPUi.sparkle(L, mid.x, mid.y, Math.max(w, h) * F.sparkR, F.spark, { loop: true, z: 12, size: F.sparkK });
        // động nhẹ: bắt đầu sau lúc bung (_decorPop) và lệch pha theo vòng
        // (action tạo TRONG callFunc: action JSB tạo sẵn chưa chạy bị nhả cuối khung)
        if (id !== 'lantern') it.runAction(cc.sequence(cc.delayTime(0.7 + 0.35 * i), cc.callFunc(function () {
            if (id === 'flowers') {
                it.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(F.swayT, F.sway).easing(cc.easeSineInOut()),
                                                          cc.rotateTo(F.swayT, -F.sway).easing(cc.easeSineInOut()))));
            } else {
                it.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(F.breatheT, ks, ks * (1 + F.breathe)).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(F.breatheT, ks, ks).easing(cc.easeSineInOut()))));
            }
        })));
        // chạm đồ: nảy + lấp lánh + tiếng (thấy đồ "sống", đáng tiền)
        var self = this, hit = new cc.Node();
        hit.setPosition(mid);
        hit._size = cc.size(w * 0.85, h * 0.9);
        L.addChild(hit, 0);
        BPUi.button(this.zone, hit, function () {
            it.stopActionByTag(74);
            var j = cc.sequence(cc.moveBy(0.12, 0, F.hop).easing(cc.easeSineOut()), cc.moveBy(0.16, 0, -F.hop).easing(cc.easeBounceOut()));
            j.setTag(74);
            it.setPosition(p);
            it.runAction(j);
            BPUi.sparkle(self.L.prop, mid.x, mid.y, Math.max(w, h) * 0.6, 7, { z: 20, size: 0.65 });
            BPSound.play('star');
        });
    },

    /**
     * Mua đồ trang trí (anh 24/11 "mua deco xong nên có hiệu ứng tắt popup, deco bay về vị trí"): món nhấc khỏi thẻ trong
     * popup (to lên + lấp lánh), popup đóng, món bay vòng cung tới đúng vòng búa ngoài sân (lớn dần tới cỡ thật, vệt sao),
     * đáp xuống bẹp nảy + bụi; sân dựng lại TẠI CHỖ (không bung lại cả sảnh). ic = icon món trên thẻ popup p.
     * Trả false khi không bay được (chưa có chỗ đích) -> popup dùng cách cũ.
     */
    decorFly: function (id, ic, p) {
        var S = this._decorSlot && this._decorSlot[id];
        if (!S || this.tab !== 'home' || !BPArt.frame('dc_' + id)) return false;
        var self = this, st = this.stage, F = BPLobby.DFLY;
        var a = st.convertToNodeSpace(ic.getParent().convertToWorldSpace(ic.getPosition()));
        var kic = ic.getScale() * p.body.getScale(), ich = ic.getContentSize().height * kic;
        var fly = BPArt.sprite('dc_' + id), fh = fly.getContentSize().height;
        var k0 = ich * F.k0 / Math.max(1, fh);
        var tgt = st.convertToNodeSpace(this.L.prop.convertToWorldSpace(cc.p(S.x, S.y + (0.5 - S.ay) * fh * S.k)));
        ic.setVisible(false);
        fly.setPosition(a);
        fly.setScale(k0 * 0.85);
        st.addChild(fly, 900);
        BPUi.sparkle(st, a.x, a.y, ich * 0.6, 8, { z: 901, size: 0.7 });
        var top = Math.max(a.y, tgt.y) + F.arc;
        var path = cc.bezierTo(F.t, [cc.p(a.x + (tgt.x - a.x) * 0.15, top), cc.p(tgt.x, top), tgt]);
        var trail = [];
        for (var q = 1; q <= F.trail; q++) trail.push(cc.delayTime(F.t / (F.trail + 1)), cc.callFunc(function () {
            var pp = fly.getPosition();
            BPUi.sparkle(st, pp.x, pp.y, 30, 2, { z: 899, size: 0.5 });
        }));
        fly.runAction(cc.sequence(
            cc.scaleTo(0.14, k0 * 1.12).easing(cc.easeBackOut()),
            cc.callFunc(function () { p.close(); }),
            cc.delayTime(0.06),
            cc.spawn(path.easing(cc.easeSineInOut()), cc.scaleTo(F.t, S.k).easing(cc.easeSineIn()),
                     cc.sequence(cc.rotateTo(F.t * 0.5, F.rot), cc.rotateTo(F.t * 0.5, 0)), cc.sequence(trail)),
            cc.callFunc(function () {
                self._decorLand = id;
                self.tab = null;
                self.show('home', true);
                fly.removeFromParent(true);
            })));
        BPSound.play('upgrade');
        return true;
    },

    /** Món vừa bay về đáp xuống vòng búa: bẹp ngang rồi bật lại + bụi + lấp lánh. */
    _decorLanded: function (it, ks) {
        this._decorLand = null;
        this._decorNew = null;
        it.setScale(ks * 1.12, ks * 0.84);
        it.runAction(cc.sequence(cc.scaleTo(0.09, ks * 0.94, ks * 1.08).easing(cc.easeSineOut()),
                                 cc.scaleTo(0.14, ks).easing(cc.easeBackOut())));
        var p = it.getPosition(), cs = it.getContentSize(), ap = it.getAnchorPoint();
        var foot = p.y - cs.height * ks * ap.y, w = cs.width * ks, h = cs.height * ks;
        if (BPArt.frame('fx_dust')) BPFx.burst(this.L.prop, p.x, foot + 6, 'fx_dust', 5,
            { r: w * 0.45, t: 0.45, k0: 0.25, k1: 0.5, fade: 0.4, z: 19, col: cc.color(235, 220, 190) });
        BPUi.sparkle(this.L.prop, p.x, foot + h * 0.5, Math.max(w, h) * 0.7, 10, { z: 20, size: 0.7 });
        BPSound.play('newthing');
    },

    _decorPop: function (it, ks) {
        this._decorNew = null;
        it.setScale(0);
        it.runAction(cc.sequence(cc.delayTime(0.12), cc.scaleTo(0.3, ks * 1.15).easing(cc.easeBackOut()),
                                 cc.scaleTo(0.12, ks)));
        var p = it.getPosition(), h = it.getContentSize().height * ks;
        BPUi.sparkle(this.L.prop, p.x, p.y + h * 0.45, h * 0.7, 10, { z: 20, t0: 0.2, size: 0.7 });
        BPSound.play('newthing');
    },

    _buildFreeGem: function (dy) {
        if (!BPArt.frame('btn_fgem')) return;
        var self = this, F = BPLobby.FGEM, ua = BPUi.at('btn_upg'), da = BPUi.at('btn_daily'), sa = BPUi.at('btn_7days');
        var b = BPUi.frameButton('btn_fgem');
        b.setPosition(ua[0], ua[1] - (da[1] - sa[1]) + dy - BPLobby.SIDE.down - BPLobby.SIDE.gap);
        this.L.ui.addChild(b, 1);
        BPLobby.inMark(b, 3.5, 'slideR');
        var lab = BPUi.olabel(BPText.ui.freeGem, F.size, {});
        lab.setPosition(0, F.labY);
        b.addChild(lab, 2);
        b._lab = lab;
        b._badge = this._badge(b, null, 0);
        b._skN = new cc.Node();                            // lấp lánh chỉ khi sẵn sàng
        b.addChild(b._skN, 5);
        BPUi.sparkle(b._skN, 0, 10, 70, 3, { loop: true, z: 5, size: 0.5 });
        BPUi.button(this.zone, b, function () { self._freeGemTap(); });
        this.fgBtn = b;
        this._fgKey = '';
        this._syncFreeGem();
    },

    _syncFreeGem: function () {
        var b = this.fgBtn;
        if (!b) return;
        var S = BPMeta.freeGem(), ready = S.left > 0 && S.wait <= 0;
        var key = S.left + '|' + S.wait;
        if (key === this._fgKey) return;
        var was = this._fgKey ? this._fgKey.split('|') : null;
        this._fgKey = key;
        b._lab.setString(ready ? BPText.ui.freeGem : (S.left > 0 ? BPUi.clock(S.wait) : BPText.ui.freeDone));
        b._lab.setScale(1);
        BPUi.fitW(b._lab, BPLobby.FGEM.w);
        b._sp.setColor(ready ? cc.color(255, 255, 255) : cc.color(150, 140, 160));
        b._badge.setVisible(ready);
        b._skN.setVisible(ready);
        b._badge._t.setString(String(S.left));
        var wasReady = was && +was[0] > 0 && +was[1] <= 0;
        if (ready && !wasReady) {                         // vừa sẵn sàng: nhún mãi + lấp lánh
            b._sp.stopActionByTag(71);
            var a = cc.repeatForever(cc.sequence(cc.delayTime(1.6), cc.rotateTo(0.08, 8), cc.rotateTo(0.08, -8),
                                                 cc.rotateTo(0.08, 6), cc.rotateTo(0.08, 0)));
            a.setTag(71);
            b._sp.runAction(a);
        } else if (!ready) {
            b._sp.stopActionByTag(71);
            b._sp.setRotation(0);
        }
    },

    _freeGemTap: function () {
        var self = this, S = BPMeta.freeGem(), U = BPText.ui;
        if (S.left <= 0) { BPUi.toast(this, U.freeTomorrow); return; }
        if (S.wait > 0) { BPUi.toast(this, U.nextFree(BPUi.clock(S.wait))); return; }
        BPUi.watchAd(this, 'lobby_gems', function () {
            BPMeta.claimFreeGem();
            self._reward({ gems: BPMeta.FREE_GEM.gems }, self.fgBtn.convertToWorldSpace(cc.p(0, 0)));
        });
    },

    /** Lớp bay trên mọi popup (z 900); thanh ví nhấc lên trên lớp tối popup trong lúc quà bay. */
    _flyLayer: function () {
        if (!this._flyL) { this._flyL = new cc.Node(); this.stage.addChild(this._flyL, 900); }
        return this._flyL;
    },

    /**
     * Quà vào ví có hiệu ứng (anh 16/11 "lúc nhận quà có hiệu ứng, quà bay để đẩy cảm xúc"): r như BPSave.grant (GỌI SAU
     * grant), wp toạ độ thế giới chỗ nhận. Gem / xu bung rồi bay về viên ví thanh trên, số đếm dần theo từng viên tới + ô
     * nảy + "+N"; booster bay về o.to / nút PLAY (tab khác: bật tại chỗ); tim vô hạn về viên tim; x2 (phút) về o.to.
     */
    _reward: function (r, wp, o) {
        o = o || {};
        var self = this, P = this.prof, L = this._flyLayer(), p0 = L.convertToNodeSpace(wp), dy = this._dy();
        var G = BPUiLayout.at.ic_top_gem, PG = BPUiLayout.at.pill_gem, PC = BPUiLayout.at.pill_coin, PL = BPUiLayout.at.pill_life;
        var gemTo = cc.p(G[0], G[1] + dy), coinTo = cc.p(PC[0] + G[0] - PG[0], G[1] + dy), lifeTo = cc.p(PL[0] + G[0] - PG[0], G[1] + dy);
        var big = (r.gems || 0) >= 100 || (r.coins || 0) >= 300, t0 = 0, open = 0;
        var to2 = o.to ? L.convertToNodeSpace(o.to) : null;
        this.L.top.setLocalZOrder(850);                     // ví sáng trên lớp tối popup trong lúc bay
        function fin() { if (--open <= 0) { self.L.top.setLocalZOrder(6); self._syncTop(true); } }
        function bump(t) {
            var s0 = t._s0 || (t._s0 = t.getScale());
            t.stopActionByTag(72);
            t.setScale(s0 * 1.18);
            var a = cc.scaleTo(0.2, s0).easing(cc.easeBackOut());
            a.setTag(72);
            t.runAction(a);
        }
        function money(kind, amt, frame, to, lab, hold) {
            var v1 = P[kind], v0 = v1 - amt, n = Math.max(3, Math.min(9, 3 + Math.round(amt / (kind === 'gems' ? 40 : 120))));
            self[hold] = v0;
            open++;
            BPUi.rewardFly(L, frame, p0, to, n, { t0: t0, big: big, burst: t0 === 0, k0: kind === 'gems' ? 0.85 : 0.75,
                k1: kind === 'gems' ? 0.5 : 0.45,
                each: function (q) {
                    self[hold] = Math.round(v0 + amt * (q + 1) / n);
                    self._syncTop(true);
                    bump(lab);
                    BPSound.play(kind === 'gems' ? 'gem' : 'coin');
                },
                done: function () {
                    self[hold] = null;
                    BPUi.floatText(L, to.x, to.y - 78, '+' + BPUi.fmt(amt), { size: 48 });
                    BPSound.play('coins');
                    fin();
                } });
            t0 += 0.18;
        }
        if (r.gems) money('gems', r.gems, BPUiLayout.at.ic_gem_s[4], gemTo, this.gemT, '_gemHold');
        if (r.coins) money('coins', r.coins, 'fx_coin', coinTo, this.coinT, '_coinHold');
        var B = ['pick', 'shift', 'auto', 'stack'];
        for (var i = 0; i < B.length; i++) {
            if (!r[B[i]]) continue;
            (function (kind, cnt) {
                var to = to2 || (self.tab === 'home' && self.playB ? L.convertToNodeSpace(self.playB.convertToWorldSpace(cc.p(0, 0))) : null);
                open++;
                BPUi.rewardFly(L, 'bb_' + kind, p0, to, 1, { t0: t0, big: false, burst: t0 === 0, k0: 0.7, k1: 0.4,
                    done: function () {
                        var at = to || cc.p(p0.x, p0.y + 130);
                        BPUi.floatText(L, at.x, at.y + 60, BPText.boosters[kind].name + ' +' + cnt, { size: 44 });
                        BPSound.play('gem');
                        fin();
                    } });
                t0 += 0.18;
            })(B[i], r[B[i]]);
        }
        if (r.inf) {
            open++;
            this._infHold = true;
            BPUi.rewardFly(L, 'ic_inf', p0, lifeTo, 1, { t0: t0, burst: t0 === 0, k0: 1.0, k1: 0.45,
                done: function () { self._infHold = null; self._syncTop(true); bump(self.lifeN); BPSound.play('coins'); fin(); } });
            t0 += 0.18;
        }
        if (r.x2) {
            open++;
            BPUi.rewardFly(L, 'ic_clock', p0, to2, 1, { t0: t0, burst: t0 === 0, k0: 0.8, k1: 0.5,
                done: function () {
                    var at = to2 || cc.p(p0.x, p0.y + 130);
                    BPUi.floatText(L, at.x, at.y + 50, '2X +' + r.x2 + 'm', { size: 44 });
                    BPSound.play('gem');
                    fin();
                } });
        }
        this._syncTop(true);
        if (!open) this.L.top.setLocalZOrder(6);
    },

    /**
     * Quà 7 ngày bay từ ô popup vừa nhận về chỗ của nó (anh 15/11 "nhận xong popup đóng, quà bay về slot"): gem -> viên
     * gem thanh trên, tim vô hạn -> viên tim, booster -> nút PLAY (booster dùng trong bàn). list = [{kind, wp (toạ độ thế
     * giới)}]; số thanh trên giữ (_gemHold / _infHold) tới khi quà tới nơi.
     */
    _rewardFly: function (list) {
        var self = this, L = this.L.top, dy = this._dy(), ga = BPUi.at('ic_top_gem');
        function pop(t) {
            var s0 = t._s0 || (t._s0 = t.getScale());
            t.stopActionByTag(72);
            t.setScale(s0 * 0.8);
            var a = cc.scaleTo(0.25, s0).easing(cc.easeBackOut());
            a.setTag(72);
            t.runAction(a);
        }
        for (var i = 0; i < list.length; i++) {
            (function (it, t0) {
                var p0 = L.convertToNodeSpace(it.wp), to, fr, n, k0, k1, land;
                if (it.kind === 'gems') {
                    to = cc.p(ga[0], ga[1] + dy); fr = BPUiLayout.at.ic_gem_s[4]; n = 6; k0 = 0.8; k1 = 0.45;
                    land = function () { self._gemLand(); };
                } else if (it.kind === 'inf') {
                    to = self.lifeN.getPosition(); fr = 'ic_inf'; n = 1; k0 = 1.1; k1 = 0.45;
                    land = function () { self._infHold = null; self._syncTop(true); pop(self.lifeN); BPSound.play('coins'); };
                } else {
                    to = self.playB ? L.convertToNodeSpace(self.playB.convertToWorldSpace(cc.p(0, 0))) : cc.p(540, 420 + dy);
                    fr = 'bb_' + it.kind; n = 1; k0 = 0.62; k1 = 0.3;
                    land = function () {
                        BPSound.play('gem');
                        BPUi.sparkle(L, to.x, to.y, 90, 6, { z: 10, size: 0.7 });
                    };
                }
                if (!BPArt.frame(fr)) { land(); return; }
                for (var j = 0; j < n; j++) {
                    (function (q) {
                        var s = BPArt.sprite(fr);
                        s.setPosition(p0);
                        s.setScale(k0 * 0.5);
                        s.setOpacity(0);
                        L.addChild(s, 9);
                        var a = n > 1 ? Math.PI * (0.2 + 0.6 * q / (n - 1)) : Math.PI / 2, r = n > 1 ? 70 + Math.random() * 40 : 40;
                        var mid = cc.p(p0.x + Math.cos(a) * r, p0.y + Math.sin(a) * r);
                        s.runAction(cc.sequence(cc.delayTime(t0),
                            cc.spawn(cc.fadeIn(0.08), cc.moveTo(0.22, mid).easing(cc.easeSineOut()), cc.scaleTo(0.22, k0)),
                            cc.delayTime(0.05 + 0.04 * q),
                            cc.spawn(cc.bezierTo(0.55, [mid, cc.p((mid.x + to.x) / 2, Math.max(mid.y, to.y) + 220), to]), cc.scaleTo(0.55, k1)),
                            cc.callFunc(function () { if (q === n - 1) land(); }), cc.removeSelf(true)));
                    })(j);
                }
                BPUi.sparkle(L, to.x, to.y, 40, 4, { t0: t0 + 0.8, z: 10, size: 0.5 });
            })(list[i], i * 0.18);
        }
    },

    /** Viên gem cuối tới viên gem thanh trên: nhả số giữ, số nhún (chỉ thu về 1, không phóng chữ > 1). */
    _gemLand: function () {
        this._gemHold = null;
        this._syncTop(true);
        var t = this.gemT, s0 = t._s0 || (t._s0 = t.getScale());
        t.stopActionByTag(72);
        t.setScale(s0 * 0.8);
        var a = cc.scaleTo(0.25, s0).easing(cc.easeBackOut());
        a.setTag(72);
        t.runAction(a);
        BPSound.play('coins');
    },

    /** Chấm đỏ số ở góc phải trên nút tròn (chỗ đo trên mockup cho Upgrade; nút khác lấy cùng độ lệch). */
    _badge: function (btn, key, oy) {
        var ref = BPUi.at('badge'), up = BPUi.at('btn_upg');
        var n = new cc.Node();
        n.setPosition(ref[0] - up[0], ref[1] - up[1]);
        n.addChild(BPUi.piece('badge', ref[0], ref[1]), 0);
        var t = BPUi.mtext('badge_n', '1', ref[0], ref[1]);
        n.addChild(t, 1);
        n._t = t;
        btn.addChild(n, 5);
        n.setVisible(false);
        return n;
    },

    _syncBadges: function () {
        if (!this.badgeUpg) return;
        var sid = this.prof.shop, n = BPMeta.affordable(sid);
        this.badgeUpg.setVisible(n > 0);
        this.badgeUpg._t.setString(String(n));
        var dn = BPMeta.dailyClaimable() && !BPMeta.dailyState().free ? 1 : 0;
        this.badgeDaily.setVisible(dn > 0);
        this.badgeDaily._t.setString('1');
        this.badge7.setVisible(BPMeta.loginClaimable());
        this.badge7._t.setString('1');
    },

    _day: function () {
        var r = BPSave.shop(), n = BPLevels[this.prof.shop] ? BPLevels[this.prof.shop].length : 30;
        return Math.max(1, Math.min(n, r.day || 1));
    },

    _buildMap: function () {
        var self = this, U = this.L.ui;
        var C = this._cover(BPUiLayout.bg.k2_map || 'bp_map.webp');
        var S = [['hut', 'mp_hut', null, 'plq_hut'], ['cave', 'mp_cave_lock', 'mp_cave', 'plq_cave'],
                 ['lava', 'mp_lava_lock', 'mp_lava', 'plq_lava']];
        for (var i = 0; i < S.length; i++) {
            (function (s, idx) {
                var id = s[0], open = BPMeta.unlocked(id), a = BPUi.at(s[1]);
                var b = new cc.Node();
                // tiệm đã mở: mp_cave / mp_lava (trang bp_proc, cùng khung + chân đế bản khoá); thiếu frame thì giữ bản khoá
                var lockF = (BPUiLayout.at[s[1]] || [0, 0, 1, 1, s[1]])[4], openF = s[2];
                // nhà vẽ lại theo theme mới (20/11 tiệm 2 Desert Oasis): mpopen_<tiệm> / mplock_<tiệm> trên trang tiệm, cùng
                // khung + chân đế bản cũ (bp-art/oasis/cut.py)
                if (BPArt.frame('mpopen_' + id) && BPArt.frame('mplock_' + id)) { openF = 'mpopen_' + id; lockF = 'mplock_' + id; }
                var sp = BPArt.sprite(open && openF && BPArt.frame(openF) ? openF : lockF);
                var sc = BPUiLayout.at[s[1]] ? BPUiLayout.at[s[1]][2] : 1;
                sp.setScale(sc);
                // anh 17/11 "khi chưa mở map, khu nhà đó tối đi": nhuộm tối MAPLOCK; đã mở: thở nhẹ
                if (!open) sp.setColor(cc.color(BPLobby.MAPLOCK[0], BPLobby.MAPLOCK[1], BPLobby.MAPLOCK[2]));
                else sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, sc * 1.025, sc * 0.985).easing(cc.easeSineInOut()),
                                                               cc.scaleTo(1.1, sc).easing(cc.easeSineInOut()))));
                b.addChild(sp);
                b._size = cc.size(sp.getContentSize().width * sc, sp.getContentSize().height * sc);
                b.setPosition(C.p(a[0], a[1]));
                b.setScale(C.s);
                self.L.prop.addChild(b, 1);
                var o = 2 + idx * BPLobby.MAPIN.step, bp = b.getPosition();
                BPLobby.inMark(b, o, 'pop', null, BPLobby.MAPIN.s, function () {
                    BPUi.sparkle(self.L.prop, bp.x, bp.y, BPLobby.MAPIN.dustR * C.s, BPLobby.MAPIN.dustN, { z: 9 });
                });
                BPUi.button(self.zone, b, function () { self._pickShop(id, open); });
                // biển tên: tiệm đang mở = "Day n/30" + tên (biển 2 dòng); tiệm khoá = "Day 30" + tên; Lava Peak gốc
                // mockup dùng biển 1 dòng
                var pa = BPUi.at(s[3]), pn = BPUiLayout.at[s[3]];
                var plq = BPArt.sprite(pn ? pn[4] : 'plq2');
                plq.setPosition(C.p(pa[0], pa[1]));
                plq.setScale(C.s * (pn ? pn[2] : 1), C.s * (pn ? pn[3] : 1));
                self.L.prop.addChild(plq, 2);
                BPLobby.inMark(plq, 2 + idx * BPLobby.MAPIN.step + BPLobby.MAPIN.plq, 'drop');
                var two = !pn || pn[4] !== 'plq1';
                var rec = self.prof.shops[id];
                var nameKey = two ? 'plq_name' : 'plq_lava', ref = BPUi.at(two ? 'plq_hut' : 'plq_lava');
                // biển khác biển chòi (biển hang kéo ngắn): dời / thu chữ theo mặt biển đó (bp_ui7._fit_plaques: T.per)
                var perX = function (k) {
                    var q = (BPUiLayout.text[k] || {}).per, e = q && q[s[3]];
                    return e ? { dx: e[0], dy: e[1], maxW: e[2] } : undefined;
                };
                var nl = BPUi.mtext(nameKey, BPText.shops[id].name, ref[0], ref[1], perX(nameKey));
                var nodeT = new cc.Node();
                nodeT.setPosition(C.p(pa[0], pa[1]));
                nodeT.setScale(C.s);
                nodeT.addChild(nl);
                if (two) {
                    var dl = BPUi.mtext('plq_day', open ? BPText.ui.dayOf(Math.min(BPMeta.DAYS, rec ? rec.day : 1),
                                                                            BPMeta.DAYS) : BPText.ui.needDay, ref[0], ref[1], perX('plq_day'));
                    nodeT.addChild(dl);
                }
                self.L.prop.addChild(nodeT, 3);
                BPLobby.inMark(nodeT, 2 + idx * BPLobby.MAPIN.step + BPLobby.MAPIN.plq, 'drop');
                if (id === self.prof.shop) {
                    var pin = BPUi.piece('mp_pin');
                    // ghim sát mép trái biển tên như mockup chòi (20/11: trước lệch theo nhà chòi -> biển hang ngắn hơn
                    // bị ghim đè chữ đầu "rystal Cave"); chòi: 825,3 - 374 / 2 - 48,2 = 590,1 = mp_pin mockup
                    var pw = plq.getContentSize().width * (pn ? pn[2] : 1);
                    pin.setPosition(C.p(pa[0] - pw / 2 - BPLobby.MAPPIN.gap, pa[1] + BPLobby.MAPPIN.dy));
                    pin.setScale(C.s);
                    pin.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.5, 0, 14), cc.moveBy(0.5, 0, -14))));
                    self.L.prop.addChild(pin, 4);
                    BPLobby.inMark(pin, 2 + (S.length - 1) * BPLobby.MAPIN.step + BPLobby.MAPIN.pin, 'drop');
                }
            })(S[i], i);
        }
    },

    _pickShop: function (id, open) {
        var idx = BPMeta.SHOPS.indexOf(id);
        if (!open) { BPUi.toast(this, BPText.ui.locked(BPText.shops[BPMeta.SHOPS[idx - 1]].name)); return; }
        if (!BPMeta.playable(id)) { BPUi.toast(this, BPText.ui.soon); return; }
        // anh 15/11 "trong gui map, nếu click map nào mà map đó đã mở thì hiện gui level": chọn ngày -> đổi tiệm + chơi
        var self = this;
        BPPopups.levels(this, id, function (d) {
            if (self.prof.shop !== id) { self.prof.shop = id; BPSave.shop(id); BPSave.flush(); }
            self.scene.playDay(d);
        });
    },

    _buildShop: function () {
        var C = this._cover(BPUiLayout.bg.k2_shopbg || 'bp_shop.webp'), G = BPLobby.SHOPSIGN;
        // biển SHOP treo 2 dây tách khỏi nền (anh 17/11 "biển hiệu nên đung đưa nhẹ"): vào tab lắc tắt dần rồi đung đưa
        // quanh đầu dây (mép trên ảnh nền); nằm dưới khung bảng
        var sg = BPArt.image(G.file);
        sg.setAnchorPoint(G.anchor[0], G.anchor[1]);
        sg.setPosition(C.p(G.top[0], G.top[1]));
        sg.setScale(C.s);
        this.L.ui.addChild(sg, 0);
        BPLobby.inMark(sg, 0.4, 'swing', null, 0, null, G.a);
        // khung Shop bám nền (nền cao 9:20 neo giữa, biển SHOP nằm trong nền): dời nửa phần dư như tâm nền
        BPPopups.shopTab(this, this.L.ui, (this.HH - 1620) / 2);
    },

    /* ── vòng ─────────────────────────────────────────────────────────────────────────────────────────────── */

    refresh: function () { this._syncTop(true); this._syncBadges(); if (this.tab === 'shop') { this.tab = null; this.show('shop'); } },

    update: function () {
        this._syncTop(false);
        this._syncFreeGem();
    },

    onBack: function () {
        var p = this._popups[this._popups.length - 1];
        if (p) { p.onBack(); return; }
        if (this.tab !== 'home') { this.show('home'); return; }
        this._askExit();
    }
});

/** Cụm tim / xu / gem thanh trên: mép trái cụm trên mockup l (mép trái viên tim 164,5 - 255 / 2), đặt mép đó ở x0 (sau
 *  nút BACK 113 px + khe), thu k cho mép phải viên gem (896) lọt trước bánh răng (947) chừa khe; dọc giữ tâm cy. */
/** Nút Free: cỡ chữ / tâm chữ như chữ vẽ sẵn của Daily / Upgrade (đo trên hình), chữ rộng tối đa w; gem bay tới icon
 *  viên gem thanh trên (BPUiLayout.at.ic_top_gem, bp_ui7 đo trên hình). */
BPLobby.FGEM = { size: 34, labY: -42, w: 150 };
// nút side4: chữ biển tên cỡ size (viền tím ew, bóng drop), nâng up px, rộng tối đa fill x biển; chấm badge ở
// (badge x rộng, badge x cao) so với tâm nút
// đồ trang trí đã xây (_decorFx): tiệm 1 to hơn k (tiệm 2-3 cỡ theo DECOR_AT); đèn lồng quầng ở lamp (px frame so với tâm)
// cỡ lampK x đồ; lấp lánh spark hạt bán kính sparkR x đồ; hoa đung đưa ±sway độ (swayT giây), đồ khác nhún breathe
// (breatheT giây); chạm nảy hop px
BPLobby.DECOR = { k: 1.18, lamp: [32, -3], lampK: 0.95, spark: 3, sparkR: 0.55, sparkK: 0.55,
                  sway: 2.2, swayT: 1.7, breathe: 0.035, breatheT: 1.3, hop: 16 };

/** Nút PLAY theo nền bao nhiêu phần khi màn cao hơn khung 1620 (0 = neo đáy như mockup, 1 = theo hẳn căn tiệm). */
BPLobby.PLAY_FOLLOW = 1;
// biển tên tiệm: tâm mặt gỗ cx so với tâm hình biển, chữ rộng tối đa maxW (đo hình sign 673 x 300: mặt gỗ ở dải chữ x -276..280)
BPLobby.SIGN = { cx: 2, maxW: 470 };
// anh 24/11 khuya "dãy nút dọc trái phải (2 nút mỗi bên) cho thấp xuống hơn" (máy 18:9: nút Daily / Upgrade ngang phần dưới
// biển tên): hạ cả 4 nút down px khung (~nửa cao nút) -> đỉnh Daily / Upgrade dưới đáy biển ~48 px khung (đo 18:9 trước khi
// hạ: đỉnh Daily cao hơn đáy biển 60 px khung)
// gap: nút dưới mỗi cột (7 Days / Free) hạ thêm gap px khung -> hai nút cùng cột tách nhau (anh 24/11 "tách nhau ra thêm
// chút"; trước: tâm cách đúng cao nút, vòng tròn gần chạm nhau); nút trên giữ chỗ dưới biển tên
BPLobby.SIDE = { down: 108, gap: 30 };
// thanh trên: nâng số tim numUp / giờ-Full timeUp (px khung); ký hiệu vô cực ic_inf_sym [dx, dy so với tâm viên tim pill_life,
// cỡ] (đo trên ảnh dựng: tâm ∞ trùng trục đối xứng tim + trọng tâm tim; 1 đơn vị khung = 0,889 px ảnh 1080)
BPLobby.HUD = { numUp: 4, timeUp: 2.2, inf: [-72.8, 3.7, 1] };
BPLobby.PLAY_GAP = 44;                              // px khoảng sàn trên / dưới nút PLAY tối thiểu khi dời cảnh sảnh xuống (_buildHome)
// món trang trí vừa mua bay về sân (decorFly): k0 = cao lúc nhấc khỏi thẻ (x cao icon thẻ), t = giây bay, arc = vồng cao hơn
// điểm cao nhất của hai đầu (px), rot = nghiêng giữa đường, trail = số lần rắc sao dọc đường
BPLobby.DFLY = { k0: 0.95, t: 0.62, arc: 170, rot: -10, trail: 5 };
// đồ trang trí tiệm 2-3 theo demo sân Codex (anh 24/11 "nên cho ghế phía trên, đèn đổi xuống dưới, nhờ codex demo"): [x giữa
// đáy, y chân (khung 1620, y lên), rộng] đo trên demo (scratch-mh/bp-art/opt24/yard measure.py + cut_at.py — khung
// dc_<món>_<tiệm> xuất đúng cỡ demo, vẽ tỉ lệ C.s như nền). Hai hàng sâu: ghế + hoa hàng sau sát nhà, đèn + biển hàng trước
// (tiệm 2 = demo bản 2, tiệm 3 = bản 1). Tiệm 1 giữ dc_lantern + vòng spot0..2
BPLobby.DECOR_AT = {
    cave: { lantern: [158.5, 550, 181], flowers: [290, 679, 142], sign: [838.5, 547, 187], bench: [951, 682, 190] },
    lava: { lantern: [162.5, 647, 157], flowers: [304, 693, 132], sign: [782, 621, 170], bench: [947, 687, 158] }
};
// vòng búa chỗ trống (DECOR_AT): tâm cao hơn chân up px khung, rộng w x bề ngang món, kẹp k0..k1 x cỡ vòng spot
BPLobby.DECOR_RING = { up: 12, w: 0.8, k0: 0.6, k1: 0.8 };
// quầng đèn lồng theo tiệm: [tâm kính x, y (px frame dc_lantern_<tiệm> so với tâm hình, y lên; đo vùng kính sáng), cỡ quầng
// px frame (~2 x bề ngang kính — trước theo cả hình cột + cần, loang chói cả chum gốm sau lưng), x độ sáng]; tiệm 1 = DECOR.lamp
BPLobby.DECOR_LAMP = { cave: [51, 0, 106, 0.6], lava: [44, -11, 90, 0.6] };
// vào tab (_enter): nền hiện dần bgIn s + phóng bg -> 1 trong bgT s; nhóm o hiện sau t0 + (o - o nhỏ nhất) x unit s, mỗi
// khối t s (mờ -> rõ fadeT s; kiểu fade fadeSlow s); pop bung từ pop x cỡ quanh tâm nhóm + hạ popDrop px; slide trượt slide
// px; rise nhô rise px; drop rơi drop px trong dropT s; hang rơi hangDrop px trong hangT s rồi đung đưa ±swayA độ / swayT s
BPLobby.ENTER = { bg: 1.06, bgT: 0.75, bgIn: 0.22, t0: 0.16, unit: 0.1, t: 0.42, fadeT: 0.16, fadeSlow: 0.35,
                  pop: 0.55, popDrop: 16, slide: 320, rise: 150, drop: 70, dropT: 0.5, hangDrop: 260, hangT: 0.7,
                  swayA: 1.6, swayT: 2.8, swing0: 6, swingDamp: 0.5, swingT: 0.5 };
// biển SHOP (kit15 cut_shop_sign.py: cắt từ nền gốc theo khác biệt với bản Codex xoá biển): ảnh file, neo = đầu dây (giữa 2
// tâm dây x 332 / 741 ở mép trên ảnh nền 1080 x 2400), top = đầu dây theo khung 1620 (ảnh nền cao 2400 neo giữa: y khung =
// 2010 - y ảnh); dây dài ~660 px nên đung đưa ±a độ = ±~9 px ở biển
BPLobby.SHOPSIGN = { file: 'bp_shop_sign.webp', anchor: [0.4797, 1.0015], top: [536.5, 2010], a: 0.8 };
/** Đánh dấu khối cho _enter: nhóm thứ o, kiểu k, tâm nhóm c (pop), cỡ đầu s, hàm fx khi đáp, biên độ đung đưa a. */
BPLobby.inMark = function (n, o, k, c, s, fx, a) { n._in = { o: o, k: k || 'pop', c: c || null, s: s || 0, fx: fx || null, a: a || 0 }; return n; };
/** Biển treo đung đưa nhẹ quanh gốc node (gốc = đầu dây): ±a độ, chu kỳ T s (lắc từ 0 sang +a trước). */
BPLobby.sway = function (n, a, T) {
    n.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(T / 4, a).easing(cc.easeSineOut()), cc.rotateTo(T / 2, -a).easing(cc.easeSineInOut()),
                                             cc.rotateTo(T / 4, 0).easing(cc.easeSineIn()))));
};
// map vào tab: tiệm thứ idx (thấp -> cao) ở nhóm 2 + idx x step, bung từ s x cỡ, đáp thì lấp lánh dustN hạt bán kính dustR;
// biển tên sau nhà plq nhóm, ghim tiệm đang chơi rơi sau cùng (+pin nhóm sau tiệm cao nhất)
BPLobby.MAPIN = { step: 2.4, s: 0.3, dustR: 110, dustN: 6, plq: 0.8, pin: 1.6 };
// tiệm chưa mở trên map: nhà nhuộm tối (anh 17/11)
BPLobby.MAPLOCK = [105, 100, 125];
// ghim tiệm đang chơi: cách mép trái biển tên gap px, cao hơn tâm biển dy px (đo mockup m4_map: mp_pin vs plq_hut)
BPLobby.MAPPIN = { gap: 48.2, dy: 32.7 };
