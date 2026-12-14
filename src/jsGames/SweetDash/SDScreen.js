// FILE: src/jsGames/SweetDash/SDScreen.js
/**
 * Màn ĐẦY ĐỦ của Gummy Rush pha B (HEROES / PETS / TREASURES / SHOP / MISSIONS / READY / DAILY — đợt 2 dựng trên khung này;
 * mockup runner-work/mock2/g1..g7). Khác popup (SDUi.Pop): màn thay cả sảnh (ctl._swap), có THANH TRÊN y hệt sảnh.
 *   - Nền sảnh + thanh trên GỌI THẲNG SDLobby.prototype._buildTop (BACK trái, cấp + XP, LIVES, COINS, GEMS, thư, cài đặt — cùng số
 *     đo, cùng cách thu khi màn hẹp / tai thỏ); BACK + phím back: đóng popup trên cùng, không có popup thì o.onBack / về sảnh.
 *   - this.body: node nội dung (z 5). this.area = { x0, x1, y0, y1 }: vùng trống dưới thanh trên (đv màn, đã trừ tai thỏ hai bên +
 *     lề 8). Popup trên màn tự tránh thanh trên (popAvoid như sảnh).
 *   - scr.panel(x, y, w, h, title, o) -> khung kem viền sọc GHÉP MẢNH (SDUi.panel) + TẤM TIÊU ĐỀ vương miện (SDUi.titlePlate kind
 *     'screen') gắn mép trên trong khung như mockup g1 "HEROES". o: { plateW, plateH, plateY (tâm tấm cách mép trên khung), size,
 *     small (viền nhỏ) }. Trả node khung (.plate = tấm tiêu đề, .sdW / .sdH).
 *   - scr.reveal([node, ...], t0) — hiện lần lượt (món chờ lượt ẨN hẳn, tới lượt bung easeBackOut; luật sảnh / popup casual).
 *   - Nút: SDUi.kbtn(scr, parent, ...) / SDUi.btn(scr, ...) — MỘT listener chạm của màn gọi SDUi.route (popup giữ chạm trước).
 * Dùng: var s = new SDScreen(ctl, { title: 'HEROES', build: function (scr) { ... } });  hoặc  SDHeroes = SDScreen.extend({ build: fn }).
 * Thanh trên tự làm mới 4 lần / giây (mạng, giờ hồi, XP, xu, ngọc) — màn con đổi xu / ngọc xong gọi scr.refreshTop().
 */
var SDScreen = cc.Layer.extend({
    ctor: function (ctl, o) {
        this._super();
        o = o || {};
        this.ctl = ctl;
        this.o = o;
        var ws = cc.winSize, W = ws.width, HH = ws.height, self = this, i;
        this.W = W; this.HH = HH;
        this.btns = []; this.pops = [];
        this.S = SDArt.safeSide();
        SDAds.hideBanner();
        var ids = ['ui', 'hud', 'game', 'ui2', 'items'];
        for (i = 0; i < ids.length; i++) if (!SDArt.loaded(ids[i])) SDArt.loadPage(ids[i]);
        SDArt.loadFile(SDKit.FILES.bgLobby);
        this.P = SDSave.get();
        // cùng hệ số thanh trên với sảnh (SDLobby.ctor): k = 500 / 668 mockup sảnh, gT thu khi màn hẹp
        this.k = 500 / 668;
        this.g = Math.min(1, (W - 2 * this.S) / (1012 * this.k));
        this.gT = Math.min(1, (W - 2 * this.S - 6) / (1012 * this.k + 54));
        this.extra = Math.max(0, W - 2 * this.S - 1012 * this.k * this.g);
        this.TB = 70 * this.k;
        // nền: đặt như sảnh (SDLobby.ctor) — chân tường ở SDLobby.FLOOR cao màn (màn dài không tụt sàn xuống), bục HEROES / PETS đứng
        // hẳn trên sàn (anh 02/12: "bệ đứng đang lơ lửng")
        this.bg = SDArt.cover('bgLobby', W, HH);
        var bh = this.bg.getContentSize().height * this.bg.getScale();
        this.bg.setPositionY(Math.max(HH - bh, Math.min(0, HH * SDLobby.FLOOR - (900 - 566) / 900 * bh)) + bh * 0.5);
        this.addChild(this.bg, 0);
        this.items = [];
        SDLobby.prototype._buildTop.call(this);
        this.back.cb = function () { self.onBack(); };
        this.body = new cc.Node();
        if (this.body.setCascadeOpacityEnabled) this.body.setCascadeOpacityEnabled(true);
        this.addChild(this.body, 5);
        this.area = { x0: this.S + 8, x1: W - this.S - 8, y0: 8, y1: this._barB() - 8 };
        this.refreshTop();
        if (o.build) o.build(this);
        if (this.build) this.build();
        var me = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            // vùng kéo cuộn (màn khai dragHit / dragDown / dragMove / dragUp — lưới cuộn HEROES / PETS 03/12, KHÔNG cc.ScrollView: bẫy JSB
            // nuốt chạm): chạm trong vùng vẫn nhấn nút (thẻ) như thường; kéo quá ngưỡng (dragMove trả true) thì nhả nút (không chọn)
            onTouchBegan: function (t) {
                var pt = t.getLocation();
                if (!me.pops.length && !me._dg && me.dragHit && me.dragHit(pt)) { me._dg = { id: t.getID(), moved: false }; me.dragDown(pt); }
                var hitB = SDUi.route(me, 'b', pt);
                // chạm KHÔNG trúng nút / vùng kéo (màn khai onTap, vd chạm hero / thú trên bục HEROES / PETS): nhả tay gần chỗ chạm thì gọi
                me._tapAt = !hitB && !me._dg && !me.pops.length && me.onTap ? { x: pt.x, y: pt.y, id: t.getID() } : null;
                return true;
            },
            onTouchMoved: function (t) {
                var d = me._dg;
                if (d && d.id === t.getID() && me.dragMove(t.getLocation()) && !d.moved) { d.moved = true; SDUi.route(me, 'c', t.getLocation()); }
            },
            onTouchEnded: function (t) {
                var d = me._dg;
                if (d && d.id === t.getID()) { me._dg = null; me.dragUp(); if (d.moved) return; }
                SDUi.route(me, 'e', t.getLocation());
                var ta = me._tapAt, pe = t.getLocation();
                me._tapAt = null;
                if (ta && ta.id === t.getID() && Math.abs(pe.x - ta.x) < 24 && Math.abs(pe.y - ta.y) < 24 && !me.pops.length) me.onTap(pe);
            },
            onTouchCancelled: function (t) {
                var d = me._dg;
                if (d && d.id === t.getID()) { me._dg = null; me.dragUp(); }
                SDUi.route(me, 'c', t.getLocation());
            }
        }), this);
        this.scheduleUpdate();
        return true;
    },

    // ---- hình học thanh trên + tiện ích dựng: mượn đúng hàm của sảnh (một nguồn số đo)
    _tL: SDLobby.prototype._tL, _tR: SDLobby.prototype._tR, _tY: SDLobby.prototype._tY, _barB: SDLobby.prototype._barB,
    _node: SDLobby.prototype._node, _spr: SDLobby.prototype._spr, _lab: SDLobby.prototype._lab,
    _setLifeT: SDLobby.prototype._setLifeT, _curLayout: SDLobby.prototype._curLayout,

    /** Làm mới thanh trên (như SDLobby._refresh, phần thanh trên): tim mạng, giờ hồi, cấp + XP, xu, ngọc. Chuỗi chỉ đổi khi số đổi. */
    refreshTop: function () {
        var P = this.P, i, L = SDMeta.lives(P);
        for (i = 0; i < 5; i++) { this.hearts[i].on.setVisible(i < L.n); this.hearts[i].off.setVisible(i >= L.n); }
        var tt = L.n >= L.max ? SDText.T.full : SDMeta.clock(L.next);
        if (tt !== this._lifeTxt) this._setLifeT(tt);
        var need = SDMeta.need(P.lv);
        if (this._lvXp !== P.lv * 100000 + P.xp) {
            this._lvXp = P.lv * 100000 + P.xp;
            this.lvLb.setText(String(P.lv));
            this.xpLb.setText(SDText.T.xp + ' ' + P.xp + ' / ' + need);
            var xw = this.xpLb.inkW();
            if (xw > this.xpR - this.xpL) { this.xpLb.setText(P.xp + ' / ' + need); xw = this.xpLb.inkW(); }
            this.xpLb.setPositionX(Math.max(this.xpL + xw * 0.5, Math.min(this.xpR - xw * 0.5, this.xpX)));
        }
        this.xp.setPct(Math.min(100, P.xp / need * 100));
        this.coins.num.set(P.coins);
        this.gems.num.set(P.gems);
    },

    /**
     * Khung kem viền sọc tâm (x, y) cỡ w x h (đv) + tấm tiêu đề vương miện gắn mép trên trong khung (mockup g1: tấm rộng ~0,6 khung,
     * cao 38, tâm cách mép trên 33). Trả node khung.
     */
    panel: function (x, y, w, h, title, o) {
        o = o || {};
        var pn = SDUi.panel(this.body, w, h, { small: o.small, z: o.z || 1 });
        pn.setPosition(x, y);
        if (title) {
            var pw = o.plateW || Math.min(w - 60, Math.max(200, w * 0.6)), ph = o.plateH || 38;
            pn.plate = SDUi.titlePlate(pn, title, pw, { kind: 'screen', h: ph, size: o.size || 27, z: 5, crown: o.crown });
            pn.plate.setPosition(0, h * 0.5 - (o.plateY || 33));
        }
        return pn;
    },

    /** Hiện lần lượt: món chờ lượt ẨN hẳn; tới lượt hiện + bung từ 0,6 (easeBackOut). t0 = trễ đầu (s), bước 0,06 s. */
    reveal: function (nodes, t0, step, dur) {
        // step = khoảng giữa hai món (mặc định 0,06 s), dur = thời gian bung mỗi món (0,24 s) — màn nhiều món (TREASURES 24 món) bước
        // ngắn hơn cho cả màn hiện xong nhanh (anh 07/12: "màn treasure hiện ra lâu")
        var i, d = t0 || 0.05, st = step || 0.06, du = dur || 0.24;
        for (i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            if (!n) continue;
            var k = n.getScale();
            n.setVisible(false);
            n.setScale(k * 0.6);
            n.runAction(cc.sequence(cc.delayTime(d + i * st), cc.show(), cc.scaleTo(du, k).easing(cc.easeBackOut())));
        }
    },

    update: function (dt) {
        this.tick = (this.tick || 0) + Math.min(dt, 0.1);
        if (this.tick >= 0.25) { this.tick = 0; this.refreshTop(); }
        if (this.onUpdate) this.onUpdate(dt);
    },

    /** y (đv màn) chân tường nền sảnh = mép sàn (ảnh nền 900 cao, sàn từ hàng 566 — như SDLobby): vật đứng trên sàn có đáy dưới y này. */
    floorY: function () {
        var b = this.bg, h = b.getContentSize().height * b.getScale();
        return b.getPositionY() - h * 0.5 + h * (900 - 566) / 900;
    },

    /** Popup đặt dưới thanh trên (như sảnh). */
    popAvoid: function () {
        return [{ x0: 0, x1: this.W, y0: this._barB(), y1: this.HH }];
    },

    /** BACK / phím back: đóng popup trên cùng; không có thì o.onBack, mặc định về sảnh. */
    onBack: function () {
        if (this.pops.length) {
            var top = this.pops[this.pops.length - 1];
            if (top.onBack) top.onBack(); else top.close();
            return;
        }
        if (this._leaving) return;
        this._leaving = true;
        if (this.o.onBack) this.o.onBack(this);
        else this.ctl.toLobby();
    }
});

/**
 * Vương miện tấm tiêu đề màn từ số đo mockup M.crown = [tâm x trái, tâm x phải, tâm y, cao nội dung] (px mockup) quanh tâm tấm
 * M.plate, k = đv / px -> { x: [trái, phải], y, h } (đv) cho SDUi.titlePlate o.crown. Không có M.crown -> null (mặc định).
 */
SDScreen.crownOf = function (M, k) {
    var C = M.crown;
    if (!C) return null;
    return { x: [(C[0] - M.plate[0]) * k, (C[1] - M.plate[0]) * k], y: (M.plate[1] - C[2]) * k, h: C[3] * k };
};
