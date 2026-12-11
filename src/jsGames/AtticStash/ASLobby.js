// FILE: src/jsGames/AtticStash/ASLobby.js
/**
 * Sảnh Attic Stash: nền gác mái phủ tối nhẹ; nút BACK tròn góc trên trái (về portal) + ví xu góc phải; logo Codex
 * (ui/logo) rơi xuống rồi thở; vài món đồ bung lần lượt quanh logo rồi nhún; nút PLAY xanh lá (ui/btn_play, chữ vẽ sẵn) thở +
 * dòng "LEVEL n". Sảnh KHÔNG có banner (luật studio: banner chỉ trong màn chơi) -> onEnter gọi hideBanner.
 * Hiệu ứng vào sảnh (luật "sảnh phải wow"): chữ rơi + nén, món bung so le, nút bung rồi thở, ví trượt vào + đếm số.
 * Mọi cỡ màn: stage rộng 1080 = bề ngang nhìn thấy; nền phủ kín (cover); HUD neo đỉnh thu u (= ASLayout như màn chơi);
 * khối giữa (món, tên, PLAY, LEVEL: toạ độ thiết kế y 300..1560) phóng đều s vừa phần dưới HUD, căn giữa.
 */
var ASLobby = cc.Layer.extend({
    ctor: function (scene) {
        this._super();
        this.scene = scene;
        var self = this;
        var vs = cc.director && cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
        var vo = cc.director && cc.director.getVisibleOrigin ? cc.director.getVisibleOrigin() : cc.p(0, 0);
        this.K = vs.width / 1080;
        this.HH = vs.height / this.K;
        this.T = ASLayout.safeTop(this.K);   // tai thỏ / Dynamic Island (px stage): chỉ iOS dọc > 0 -> HUD + khối giữa hạ xuống
        var dpi = 0, vsx = cc.view && cc.view.getScaleX ? cc.view.getScaleX() : 1;
        try { dpi = cc.Device && cc.Device.getDPI ? cc.Device.getDPI() : 0; } catch (e) { dpi = 0; }
        this.u = ASLayout.compute(this.HH, 0, 122, null, dpi > 0 ? this.K * vsx * 160 / dpi : 0, this.T).u;
        var avail = this.HH - this.T - 150 * this.u - 50;
        this.ks = Math.min(1, avail / 1260);
        this.topY = this.HH - this.T - 150 * this.u - (avail - 1260 * this.ks) * 0.5;
        ASArt.setStageScale(this.K);
        this.addChild(new cc.LayerColor(cc.color(74, 40, 18, 255), cc.winSize.width + 4, cc.winSize.height + 4), -1);
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.stage.setPosition(vo.x, vo.y);
        this.addChild(this.stage);
        this.pops = [];
        this._toast = null;
        this.btns = [];
        this._build();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._touch('began', t.getLocation()); },
            onTouchMoved: function (t) { self._touch('moved', t.getLocation()); },
            onTouchEnded: function (t) { self._touch('ended', t.getLocation()); }
        }), this);
    },

    onEnter: function () {
        this._super();
        ASAds.hideBanner();
        ASSound.music(true, 'lobby');
    },

    /**
     * Món trang trí quanh logo: [tên, x, y thiết kế (y xuống), cạnh dài, chu kỳ nhún]. Logo Codex đã vẽ sẵn tách trà / vịt /
     * đồng hồ -> sảnh KHÔNG đặt lại 3 món đó (vật trùng), món còn lại né khung logo (y 450..950) và nút PLAY.
     */
    DECOR: [['candle', 170, 400, 120, 1.5], ['oil_lamp', 910, 400, 150, 1.9], ['teddy', 150, 1080, 170, 2.1],
            ['music_box', 900, 1080, 160, 2.2]],

    /** Điểm khối giữa (x, yd thiết kế 300..1560) -> stage. */
    _p: function (x, yd) { return cc.p(540 + (x - 540) * this.ks, this.topY - (yd - 300) * this.ks); },

    _build: function () {
        var st = this.stage, HH = this.HH, P = ASSave.get(), self = this, L = ASArt.L, i, u = this.u, s = this.ks;
        st.addChild(ASArt.cover(1080, HH, 0), 0);
        var dim = new cc.LayerColor(cc.color(30, 14, 4, 95), 1084, HH + 4);
        dim.setPosition(-2, -2);
        st.addChild(dim, 1);
        // món trang trí quanh tên (khối giữa)
        for (i = 0; i < this.DECOR.length; i++) {
            var d = this.DECOR[i], it = ASArt.item(d[0], d[3] * s);
            it.setPosition(this._p(d[1], d[2]));
            it.setRotation((i % 2 ? 1 : -1) * (4 + i));
            st.addChild(it, 5);
            ASFx.popIn(it, 0.35 + i * 0.07, 0.2, it._sx);
            ASFx.bob(it, 10 + (i % 3) * 4, d[4], 0);
        }
        // tên game (chữ TẠM, chờ logo Codex)
        this.logo = ASArt.ui('logo', 780 * s);
        this.logo.setPosition(this._p(540, 700));
        st.addChild(this.logo, 10);
        ASFx.dropIn(this.logo, 0.05, 260);
        this.logo.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () { ASFx.breathe(self.logo, 0.025, 1.8); })));
        // nút PLAY + LEVEL n
        var py = this._p(540, 1330).y;
        this.play = ASArt.ui('btn_play', 600 * s);          // chữ PLAY vẽ sẵn trong hình (Codex 20/11)
        this.play.setPosition(540, py);
        st.addChild(this.play, 20);
        ASFx.popIn(this.play, 0.6, 0.3, this.play._sx);
        this.play.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () { ASFx.breathe(self.play, 0.05, 1.2); })));
        var cs = this.play.getContentSize();
        this.btns.push({ node: this.play, x: 540, y: py, w: 620 * s, h: cs.height * this.play._sy + 30 * s, on: true,
                         cb: function () { self.scene.startLevel(ASSave.get().level); } });
        var lvl = ASArt.label(ASText.fmt(ASText.T.level, P.level), 60 * s);
        lvl.setPosition(this._p(540, 1480));
        st.addChild(lvl, 20);
        ASFx.popIn(lvl, 0.75, 0.4, 1);
        // vùng chạm chữ LEVEL n: 5 lần liền mở CHỌN MÀN (chỉ app test, _devOn)
        this.lvlHit = { x: 540, y: lvl.getPositionY(), w: Math.max(340 * s, lvl.textW() + 80 * s), h: 120 * s, on: true };
        this._lvTaps = [];
        // HUD: back trái trên, ví phải trên
        var top = ASArt.band('band_top', 1084, 150 * u + this.T), yH = HH - this.T - L.top_y * u;
        top.setPosition(540, HH - (150 * u + this.T) * 0.5);   // dải HUD phủ cả vùng tai thỏ (T = 0: như cũ)
        st.addChild(top, 30);
        // bản một game trên iOS không được rời game: không tạo nút back sảnh (phím back cứng giữ nguyên) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            var back = ASArt.ui('btn_back', 124 * u);
            back.setPosition(84 * u, yH);
            st.addChild(back, 31);
            ASFx.popIn(back, 0.1, 0.4, back._sx);
            this.btns.push({ node: back, x: 84 * u, y: yH, w: 150 * u, h: 150 * u, on: true, cb: function () { self.onBack(); } });
        }
        var pc = ASArt.ui('pill_coin', 290 * u);
        pc.setPosition(1080 - 180 * u, yH);
        st.addChild(pc, 31);
        var cl = ASArt.label('0', 44 * u, { edge: ASArt.BROWN });
        cl.setPosition(1080 - 145 * u, yH + 2 * u);
        st.addChild(cl, 32);
        var wallet = [pc, cl];
        for (i = 0; i < wallet.length; i++) {
            var w = wallet[i], x = w.getPositionX();
            w.setPositionX(x + 320);
            w.runAction(cc.sequence(cc.delayTime(0.3), cc.moveTo(0.35, cc.p(x, w.getPositionY())).easing(cc.easeBackOut())));
        }
        ASFx.countUp(cl, 0, P.coins, 0.6, null, 0.5);
    },

    _touch: function (phase, loc) {
        var p = this.stage.convertToNodeSpace(loc), x = p.x, y = p.y;
        if (ASUi.route(this, phase, x, y)) return true;
        if (phase === 'began') {
            var b = ASUi.hitList(this.btns, x, y);
            if (!b && ASUi.hitList([this.lvlHit], x, y)) this._lvTap();
            this._down = b;
            if (b) b.node.runAction(cc.scaleTo(0.06, (b.node._sx || 1) * 0.92, (b.node._sy || 1) * 0.92));
            return true;
        }
        if (phase === 'ended' && this._down) {
            var d = this._down;
            this._down = null;
            ASFx.squash(d.node);
            if (ASUi.hitList([d], x, y) === d) { ASSound.play('button'); d.cb(); }
        }
        return true;
    },

    /** Chỉ app test (com.app.test*): CdnUpdater._devPkg() — bản app khác không có lối chọn màn. */
    _devOn: function () {
        try {
            return typeof CdnUpdater !== 'undefined' && !!CdnUpdater._devPkg && !!CdnUpdater._devPkg();
        } catch (e) { return false; }
    },

    /** Chạm chữ LEVEL n: đủ 5 lần trong 2 s (app test) -> lưới chọn màn. */
    _lvTap: function () {
        if (!this._devOn()) return;
        var now = Date.now(), t = this._lvTaps, keep = [], i;
        for (i = 0; i < t.length; i++) if (now - t[i] <= 2000) keep.push(t[i]);
        keep.push(now);
        this._lvTaps = keep;
        if (keep.length >= 5) {
            this._lvTaps = [];
            this._devPick();
        }
    },

    /** Lưới 30 nút (6 hàng x 5): chọn -> vào thẳng màn đó qua startLevel(n, true) (không đổi P.level, không thưởng xu). */
    _devPick: function () {
        if (this.pops.length) return;
        var self = this, n = 30, cols = 5, gx = 150, gy = 132, i;
        var p = new ASUi.Pop(this, 880, 1120);
        p.title(ASText.T.pickTitle);
        p.closeBtn();
        function pick(k) {
            return function () { p.closeFx(function () { self.scene.startLevel(k, true); }); };
        }
        for (i = 0; i < n; i++) {
            var r = Math.floor(i / cols), c = i % cols;
            p.button(i % 10 === 3 || i % 10 === 8 ? 'secondary' : 'primary', 132, (c - (cols - 1) * 0.5) * gx,
                     300 - r * gy, String(i + 1), pick(i + 1), { size: 50, h: 112 });
        }
        p.open();
        this.pickPop = p;
        return p;
    },

    /** Nút BACK / phím back ở sảnh: thoát về portal. */
    onBack: function () {
        if (ASUi.back(this)) return;
        this.scene.exitGame();
    },

    coinTarget: function () { return { x: 1080 - 275 * this.u, y: this.HH - this.T - ASArt.L.top_y * this.u }; },
    addCoinsFx: function (n) { ASSave.addCoins(n); }
});
