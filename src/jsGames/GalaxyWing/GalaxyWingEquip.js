/**
 * GalaxyWingEquip.js
 * Màn TRANG BỊ (UPGRADES): tiêu coin mua nâng cấp vĩnh viễn cho Galaxy Wing.
 *
 * Là một cc.Layer phủ lên Lobby chứ không phải scene riêng: mở/đóng chỉ là
 * addChild/removeFromParent, không đổi scene, không phải lo xoay màn lần nữa.
 * Lobby truyền onClose để nghe lúc người chơi bấm back.
 *
 * CHUYỂN CẢNH (03/11, chủ dự án: "khi mở gui upgrade, nên có hiệu ứng chuyển cảnh tàu
 * từ lobby đẩy vị trí của gui upgrade, các booster lần lượt xuất hiện, tắt gui thì phi
 * thuyền về vị trí sảnh"): Lobby truyền thêm `from` = {x, y, tw} — chỗ đứng + bề ngang
 * tàu tiêu đề trên màn. Mở: nền mờ dần lên, tàu bay từ `from` lên đường băng của màn
 * nâng cấp và co lại cho vừa, bảy hàng trượt vào lần lượt từ phải. Đóng: hàng và nền
 * tan, tàu bay ngược về `from`, xong mới gỡ lớp và gọi onClose (Sảnh dựng lại tàu
 * của nó đúng chỗ đó). Không có `from` thì mở/đóng tức thì như cũ.
 *
 * Bảy nhánh nâng cấp và giá nằm trong GWProfile.UP — file này chỉ VẼ ra và gọi
 * GWProfile.buyUp(). Không giữ số cân bằng nào của riêng mình.
 *
 * HÌNH: vẽ lại theo mockup up_1 "danh sách xưởng" (03/11). Mọi mảnh gu_* cắt từ
 * bộ kit Codex (gw-reskin-art/up/cut.py), cỡ và chỗ đứng đo trên mockup 1024x1536
 * (bảng GU, K = 500/1024 như sảnh). Khung lớn = viền gu_frame (lòng hàng trong
 * suốt) + bảy tấm gu_row đặt lại đúng chỗ Codex vẽ từng hàng. Cụm trên (back, tiêu
 * đề, ví, tàu trên đường băng) neo mép trên cùng tấm nền; khung neo mép dưới.
 */

// Nhãn phụ giải nghĩa mỗi nhánh, hiện dưới tên cho người chơi biết mua gì.
// Tra theo def.label viết thường, nên KEY PHẢI TRÙNG NHÃN chứ không trùng khoá
// nhánh: nhánh 'ult' mang nhãn RECHARGE nên nằm ở đây dưới tên 'recharge'.
var GW_EQUIP_DESC = {
    hull:     'MORE STARTING HP',
    cannon:   'START AT A HIGHER GUN',
    rapid:    'FIRE A BIT FASTER',
    drone:    'BEGIN WITH DRONES',
    lives:    'EXTRA STARTING LIVES',
    recharge: 'ULT SKILL COOLS DOWN FASTER',
    magnet:   'PULL COINS AND ITEMS IN'
};

var GU_K   = 500 / 1024;
var GU_DIR = 'res/GalaxyWing/';

// Số đo trên mockup up_1, px, gốc trên-trái. Hộp [x, y, w, h] tính cả viền trong 3 px
// của tấm cắt. Trong hàng: dy dương = xuống dưới tâm hàng; chữ = [x, dy, cao chữ HOA].
var GU = {
    back: [15, 9, 101, 100], title: [183, 6, 605, 118], wallet: [789, 11, 226, 89],
    walletTxt: [940.5, 54, 25], walletW: 120,
    ship: [512, 215, 235], drone: [192, 50, 100],    // tàu: tâm + bề ngang; drone: lệch ngang, lệch xuống, bề ngang
    // 04/11 (anh: "vào GUI Upgrade, phi thuyền trở thành bé tí, không fit với đường băng to"):
    // cỡ tàu theo KHOẢNG TRỐNG THẬT giữa đáy tiêu đề và mép trên khung danh sách (máy dài hơn
    // mockup thì khoảng này cao hơn nhiều) — tàu bậc cao nhất cao shipFill khoảng đó, ≤ shipMax pt.
    shipFill: 0.84, shipMax: 260, shipDy: 0.50,
    frame: [2, 368, 1020, 1147],
    // bảy hàng ĐÚNG chỗ Codex vẽ (mép trên, mép dưới) — cao lệch nhau vài px nên tấm
    // hàng co dọc theo từng hàng; xếp đều lại thì viền hàng cũ trong khung lộ ra khe.
    rows: [[425, 564], [575, 709], [720, 855], [866, 999], [1011, 1145], [1156, 1294], [1306, 1449]],
    rowX: [42, 942],
    iconX: 163, iconDy: 2,
    iconW: { hp: 105, gun: 107, fire: 90, lives: 116, ult: 86, magnet: 113 },
    droneBox: [130, 104],
    name: [289, -37.5, 27], desc: [289, -4, 18.5], descW: 360,
    pip: [307, 34, 39], pipW: [30.4, 29.5],          // x chấm đầu, dy, bước; bề ngang tấm sáng / tối
    btn: [806.5, 2.5, 287, 98], btnHit: [281, 90],   // tâm x, dy, cỡ tấm; vùng chạm (viền ngoài)
    max: [812, 5, 271],
    coin: [-68.5, 2, 56.3], price: [36, 0, 27.5], priceW: 150   // lệch theo tâm nút
};

var GalaxyWingEquip = cc.Layer.extend({

    ctor: function (onClose, from) {
        this._super();
        this._from = from || null;
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onClose = onClose || function () {};
        this._rows = [];      // {key, bx, by, bw, bh, buyable}
        this._backRect = null;
        this._su = Math.min(1, this._H / 750);
        // Tai thỏ / Dynamic Island (iOS dọc, điểm thiết kế; Android = 0): cụm trên (back / tiêu đề / ví) hạ _st; nền gu_bg
        // + lót vẫn phủ kín từ mép màn.
        this._st = gwSafeTop();

        // Lót đặc nuốt hẳn sảnh phía dưới. ĐỤC HẲN (alpha 255): để lọt 4% là trên
        // máy đọc được lờ mờ bảng nhiệm vụ của sảnh xuyên qua màn nâng cấp. Nền
        // gu_bg phủ bề ngang neo mép trên, khung neo mép dưới — màn rất cao thì hai
        // mép trong suốt của khung còn chạm vào lớp lót này chứ không chạm sảnh.
        this._base = new cc.LayerColor(cc.color(6, 10, 26, 255));
        this.addChild(this._base, -2);
        this._bg = new cc.Sprite(GU_DIR + 'gu_bg.webp');
        var cs = this._bg.getContentSize();
        if (cs.width > 0) this._bg.setScale(this._W / cs.width);
        this._bg.setAnchorPoint(cc.p(0.5, 1));
        this._bg.setPosition(this._W * 0.5, this._H);
        this.addChild(this._bg, -1);

        this._uiChrome = new cc.Node();      // khung, hàng, icon, chấm, nút
        this.addChild(this._uiChrome, 2);
        this._txtNode = new cc.Node();
        this.addChild(this._txtNode, 3);
        this._shipNode = new cc.Node();      // tàu + drone: bay riêng lúc chuyển cảnh
        this.addChild(this._shipNode, 4);
        this._uiChrome.setCascadeOpacityEnabled(true);
        this._txtNode.setCascadeOpacityEnabled(true);

        var self = this;
        // Sảnh đã nạp GWUi + GWAssets rồi nhưng vẫn gọi cho chắc (idempotent).
        GWUi.preload(function () { self._build(); });
        this._initTouch();
        return true;
    },

    // ── quy đổi mockup -> màn ───────────────────────────────────────────
    _ux: function (xm) { return this._W * 0.5 + (xm - 512) * GU_K * this._su; },
    _uyTop: function (ym) { return this._H - this._st - ym * GU_K * this._su; },
    _uyBot: function (ym) { return (1536 - ym) * GU_K * this._su; },

    /** Mảnh gu_<name> bề ngang w px mockup, tâm (xm, ym); bottom = cụm neo mép dưới. */
    _put: function (name, w, xm, ym, bottom) {
        var sp = new cc.Sprite(GU_DIR + 'gu_' + name + '.png');
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(w * GU_K * this._su / cs.width);
        sp.setPosition(this._ux(xm), bottom ? this._uyBot(ym) : this._uyTop(ym));
        (this._cTarget || this._uiChrome).addChild(sp);
        return sp;
    },

    _putBox: function (name, box, bottom) {
        return this._put(name, box[2], box[0] + box[2] / 2, box[1] + box[3] / 2, bottom);
    },

    /** Chữ: cỡ theo cao chữ HOA mockup; co cho lọt maxW px mockup (không ép giãn ngang). */
    _text: function (str, xm, ym, cap, font, color, anchorX, maxW, bottom) {
        var size = Math.max(6, Math.round(cap * GU_K * this._su / GL_CAP[font] * 10) / 10);
        var t = new ccui.Text(str, font, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(this._ux(xm), bottom ? this._uyBot(ym) : this._uyTop(ym));
        if (color) t.setColor(color);
        if (t.enableShadow) t.enableShadow(cc.color(0, 0, 0, 180), cc.size(0, -1));
        var w = t.getContentSize().width, mw = (maxW || 0) * GU_K * this._su;
        if (mw > 0 && w > mw) t.setScale(mw / w);
        (this._tTarget || this._txtNode).addChild(t);
        return t;
    },

    // ── dựng lại toàn bộ màn (gọi lúc mở và sau mỗi lần mua) ─────────────
    _build: function () {
        this._uiChrome.removeAllChildren();
        this._txtNode.removeAllChildren();
        this._shipNode.removeAllChildren();
        this._rows = [];
        // Chuyển cảnh chỉ chạy lần dựng ĐẦU; dựng lại sau mỗi lần mua thì đứng yên.
        var intro = !!this._from && !this._introDone;
        this._introDone = true;

        // cụm trên: back, tiêu đề (chữ vẽ sẵn trong tấm), ví coin
        this._putBox('back', GU.back, false);
        var bk = GU.back, k = GU_K * this._su;
        this._backRect = { x: this._ux(bk[0]), y: this._uyTop(bk[1] + bk[3]), w: bk[2] * k, h: bk[3] * k };
        this._putBox('title', GU.title, false);
        this._putBox('wallet', GU.wallet, false);
        this._text(gwFmtNum(GWProfile.coins()), GU.walletTxt[0], GU.walletTxt[1], GU.walletTxt[2],
                   GL_FONT_NUM, cc.color(246, 228, 172), 0.5, GU.walletW, false);

        this._buildShip(intro);

        // khung + bảy hàng, neo mép dưới. Mỗi hàng dựng vào một CẶP node riêng (khung
        // ở lớp chrome, chữ ở lớp chữ — giữ thứ tự chữ đè khung) để trượt vào lần lượt.
        this._putBox('frame', GU.frame, true);
        var order = GWProfile.UP_ORDER;
        this._rowPairs = [];
        for (var i = 0; i < order.length && i < GU.rows.length; i++) {
            var pair = [new cc.Node(), new cc.Node()];
            for (var j = 0; j < 2; j++) {
                pair[j].setCascadeOpacityEnabled(true);
                (j ? this._txtNode : this._uiChrome).addChild(pair[j]);
            }
            this._cTarget = pair[0]; this._tTarget = pair[1];
            this._buildRow(order[i], GU.rows[i]);
            this._cTarget = this._tTarget = null;
            this._rowPairs.push(pair);
            if (intro) this._rowIn(pair, i);
        }
        if (intro) this._introIn();
    },

    // ── chuyển cảnh ─────────────────────────────────────────────────────
    _INTRO_FLY: 0.45,      // giây tàu bay từ sảnh lên đường băng
    _INTRO_ROW0: 0.16,     // hàng đầu bắt đầu trượt sau ngần này
    _INTRO_ROWS: 0.065,    // ...mỗi hàng sau trễ thêm ngần này
    _OUTRO: 0.36,

    /** Nền + cụm trên mờ dần lên; chặn chạm cho tới khi hàng cuối vào chỗ. */
    _introIn: function () {
        var self = this, f = 0.22;
        this._base.setOpacity(0);
        this._base.runAction(cc.fadeTo(f, 255));
        this._bg.setOpacity(0);
        this._bg.runAction(cc.fadeIn(f));
        this._uiChrome.setOpacity(0);
        this._uiChrome.runAction(cc.fadeIn(f));
        this._txtNode.setOpacity(0);
        this._txtNode.runAction(cc.fadeIn(f));
        this._busy = true;
        var last = this._INTRO_ROW0 + this._INTRO_ROWS * (this._rowPairs.length - 1) + 0.30;
        this.scheduleOnce(function () { self._busy = false; }, Math.max(last, this._INTRO_FLY));
    },

    /** Một hàng trượt vào từ phải, hơi vượt rồi về chỗ, cùng lúc hiện dần. */
    _rowIn: function (pair, i) {
        var delay = this._INTRO_ROW0 + i * this._INTRO_ROWS, dx = this._W * 0.55;
        for (var j = 0; j < 2; j++) {
            pair[j].setPosition(dx, 0);
            pair[j].setOpacity(0);
            pair[j].runAction(cc.sequence(
                cc.delayTime(delay),
                cc.spawn(cc.moveTo(0.30, cc.p(0, 0)).easing(cc.easeBackOut()),
                         cc.fadeIn(0.20))));
        }
    },

    /**
     * Tàu + drone của LƯỢT CHƠI KẾ TIẾP (bậc thân tàu + số drone đã mua), đậu trên
     * đường băng như mockup: mua CANNON / DRONE xong là thấy ngay món vừa mua.
     * Dùng tấm hero của sảnh (gw_hero_<role>) — tấm trong trận phóng tới cỡ này nhoè.
     */
    /**
     * Cỡ + chỗ tàu: tàu bậc cao nhất (tấm hero gần vuông) cao GU.shipFill khoảng trống giữa
     * đáy tiêu đề và mép trên khung; bậc thấp co theo heroScale như sảnh, rồi co thêm nếu
     * tấm cao (lửa dài) không lọt khoảng đó. Trả {cx, cy, tw (bậc này), f (tỉ lệ so với mockup)}.
     */
    _shipFit: function (tier, cs) {
        var k = GU_K * this._su;
        var top = this._uyTop(GU.title[1] + GU.title[3]), bot = this._uyBot(GU.frame[1]);
        var avail = Math.max(40, top - bot);
        var tw0 = Math.min(GU.shipMax, avail * GU.shipFill);
        var tw = tw0 * GWAssets.heroScale(tier);
        if (cs && cs.width > 0 && cs.height > 0) tw = Math.min(tw, avail * GU.shipFill * cs.width / cs.height);
        return { cx: this._ux(GU.ship[0]), cy: bot + avail * GU.shipDy, tw: tw,
                 f: Math.max(1, tw0 / (GU.ship[2] * k)) };
    },

    _buildShip: function (intro) {
        var k = GU_K * this._su;
        var tier = GWProfile.startTier();
        var ship = null, fit = null;
        try {
            ship = new cc.Sprite(GU_DIR + 'gw_hero_' + GWAssets.shipRole(tier) + '.webp');
            var cs = ship.getContentSize();
            if (!(cs.width > 0)) throw new Error('no hero');
            fit = this._shipFit(tier, cs);
            ship.setScale(fit.tw / cs.width);
        } catch (ex) {
            fit = this._shipFit(tier, null);
            try { ship = GWAssets.make(GWAssets.shipRole(tier), { tw: fit.tw }); } catch (ex1) { ship = null; }
        }
        var cx = fit.cx, cy = fit.cy, tw = fit.tw;
        this._shipTw = tw;
        this._shipHold = null;
        if (ship) {
            // Node BỌC bay (moveTo/scaleTo tuyệt đối), node bob bên trong nhấp nhô —
            // hai action cùng ghi vị trí lên một node là giẫm nhau.
            var hold = new cc.Node();
            hold.setPosition(cx, cy);
            var bob = new cc.Node();
            bob.addChild(ship);
            if (ship.getContentSize().width > 0 && fit.tw > 0 && GWAssets.heroLights) {
                GWAssets.heroLights(bob, GWAssets.shipRole(tier), ship.getScale());
            }
            hold.addChild(bob);
            this._shipNode.addChild(hold, 2);
            this._shipHold = hold;
            var startBob = function () {
                bob.runAction(cc.repeatForever(cc.sequence(
                    cc.moveBy(1.4, cc.p(0, 3)).easing(cc.easeSineInOut()),
                    cc.moveBy(1.4, cc.p(0, -3)).easing(cc.easeSineInOut()))));
            };
            if (intro) {
                var f = this._from;
                hold.setPosition(f.x, f.y);
                hold.setScale(f.tw / tw);
                hold.runAction(cc.sequence(
                    cc.spawn(cc.moveTo(this._INTRO_FLY, cc.p(cx, cy)).easing(cc.easeSineInOut()),
                             cc.scaleTo(this._INTRO_FLY, 1).easing(cc.easeSineInOut())),
                    cc.callFunc(startBob)));
            } else {
                startBob();
            }
        }
        // drone mua sẵn luôn là cấp 1; con đầu BÊN TRÁI như _addDroneSprite trong trận
        var n = Math.min(GW_MAX_DRONES, GWProfile.startDrones());
        for (var i = 0; i < n; i++) {
            try {
                var d = GWAssets.make(GWAssets.droneRole(1), { tw: GU.drone[2] * k * fit.f * 0.85 });
                // drone nằm trong node bọc để phóng vào/ra không đụng tỉ lệ co của sprite
                var dh = new cc.Node();
                dh.setPosition(cx + (i % 2 === 0 ? -1 : 1) * GU.drone[0] * k * fit.f,
                               cy - GU.drone[1] * k * fit.f);
                dh.addChild(d);
                this._shipNode.addChild(dh, 1);
                if (intro) {
                    dh.setScale(0);
                    dh.runAction(cc.sequence(cc.delayTime(this._INTRO_FLY + i * 0.08),
                        cc.scaleTo(0.22, 1).easing(cc.easeBackOut())));
                }
            } catch (ex2) { /* thiếu ảnh drone: còn thân tàu */ }
        }
    },

    _buildRow: function (key, rr) {
        var def = GWProfile.UP[key];
        var lv = GWProfile.upLevel(key);
        var max = GWProfile.upMax(key);
        var cost = GWProfile.upCost(key);       // -1 nếu kịch trần
        var isMax = (cost < 0);
        var afford = !isMax && GWProfile.coins() >= cost;
        var top = rr[0], bot = rr[1], cy = (top + bot) / 2;
        var k = GU_K * this._su;

        // tấm hàng (cắt từ hàng 2), co dọc cho khít đúng hàng này
        var row = this._put('row', GU.rowX[1], GU.rowX[0] + GU.rowX[1] / 2, cy, true);
        var rh = row.getContentSize().height;
        if (rh > 0) row.setScaleY((bot - top + 4) * k / rh);

        this._rowIcon(key, cy);

        // tên + mô tả + dãy chấm cấp
        this._text(def.label, GU.name[0], cy + GU.name[1], GU.name[2], GL_FONT_NUM,
                   cc.color(242, 244, 250), 0, 0, true);
        var desc = GW_EQUIP_DESC[def.label.toLowerCase()] || '';
        var dt = this._text(desc, GU.desc[0], cy + GU.desc[1], GU.desc[2], GL_FONT_TXT,
                            cc.color(214, 220, 232), 0, GU.descW, true);
        dt.setSkewX(10);                       // mockup để mô tả nghiêng
        for (var d = 0; d < max; d++) {
            var on = d < lv;
            this._put(on ? 'pip_on' : 'pip_off', on ? GU.pipW[0] : GU.pipW[1],
                      GU.pip[0] + d * GU.pip[2], cy + GU.pip[1], true);
        }

        // nút bên phải: MAX (chữ vẽ sẵn) / cam = đủ coin / xám = thiếu coin
        var bx = GU.btn[0], by = cy + GU.btn[1];
        if (isMax) {
            this._put('btn_max', GU.max[2], GU.max[0], cy + GU.max[1], true);
        } else {
            var plate = this._put(afford ? 'btn_orange' : 'btn_gray', GU.btn[2], bx, by, true);
            var pcs = plate.getContentSize();
            // tấm trơn: kéo đúng cả hai chiều hộp đo trên mockup
            if (pcs.height > 0) plate.setScaleY(GU.btn[3] * k / pcs.height);
            this._put('coin', GU.coin[2], bx + GU.coin[0], by + GU.coin[1], true);
            this._text(gwFmtNum(cost), bx + GU.price[0], by + GU.price[1], GU.price[2], GL_FONT_NUM,
                       cc.color(255, 255, 255), 0.5, GU.priceW, true);
        }

        var hw = GU.btnHit[0] * k, hh = GU.btnHit[1] * k;
        this._rows.push({ key: key, bx: this._ux(bx) - hw / 2, by: this._uyBot(by) - hh / 2,
                          bw: hw, bh: hh, buyable: afford });
    },

    /**
     * Icon đầu hàng: bộ icon Codex vẽ theo mockup cho sáu nhánh; DRONE dùng chính
     * con drone trong trận (mockup vẽ đúng nó) — người chơi thấy luôn món sẽ có.
     */
    _rowIcon: function (key, cy) {
        var x = GU.iconX, y = cy + GU.iconDy;
        if (key === 'drone') {
            try {
                var k = GU_K * this._su;
                var d = GWAssets.make(GWAssets.droneRole(1), { tw: GU.droneBox[0] * k });
                var cs = d.getContentSize(), sc = d.getScale();
                if (cs.height * sc > GU.droneBox[1] * k) d.setScale(GU.droneBox[1] * k / cs.height);
                d.setPosition(this._ux(x), this._uyBot(y));
                this._uiChrome.addChild(d);
            } catch (ex) { /* ảnh chưa nạp thì thôi, hàng vẫn dùng được */ }
            return;
        }
        var names = { hp: 'hull', gun: 'cannon', fire: 'rapid', lives: 'lives', ult: 'recharge', magnet: 'magnet' };
        if (names[key]) this._put('ico_' + names[key], GU.iconW[key], x, y, true);
    },

    // ── chạm ────────────────────────────────────────────────────────────
    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                var loc = touch.getLocation();
                // Chặn cứng, đừng trông vào swallowTouches: _close() gỡ chính
                // listener này ngay giữa lúc nó đang chạy, mà cocos chỉ nuốt chạm
                // khi listener còn _isRegistered. Không có dòng này thì bấm back là
                // vừa đóng màn nâng cấp vừa bấm xuyên trúng nút back của Sảnh nằm
                // dưới, bật luôn popup "EXIT GAME?" (đã thấy trên máy).
                if (event && event.stopPropagation) event.stopPropagation();
                // đang chuyển cảnh: nuốt chạm (không cho lọt xuống sảnh), không làm gì
                if (self._busy || self._closing) return true;
                // back
                var bk = self._backRect;
                if (bk && loc.x >= bk.x && loc.x <= bk.x + bk.w &&
                    loc.y >= bk.y && loc.y <= bk.y + bk.h) {
                    GalaxyWingSoundEngine.playClick();
                    self._close();
                    return true;
                }
                // nút mua
                for (var i = 0; i < self._rows.length; i++) {
                    var r = self._rows[i];
                    if (loc.x >= r.bx && loc.x <= r.bx + r.bw &&
                        loc.y >= r.by && loc.y <= r.by + r.bh) {
                        self._tryBuy(r.key);
                        return true;
                    }
                }
                return true;   // nuốt mọi chạm, không cho lọt xuống lobby
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Back cứng (Android): đóng màn trang bị -> về SẢNH, không để lọt xuống
        // listener menu còn sót (fixed priority 1) vốn bật popup "EXIT GAME?".
        // stopPropagation chặn được vì listener scene-graph này chạy trước.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    if (!self._busy) self._close();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _tryBuy: function (key) {
        if (GWProfile.buyUp(key)) {
            if (typeof GalaxyWingSoundEngine !== 'undefined') GalaxyWingSoundEngine.playBuy();
            Analytics.logEvent('gw_buy_' + key, 'count');
            this._build();   // vẽ lại: coin, chấm cấp, giá cấp kế, tàu/drone
        } else {
            // không đủ coin (hoặc đã MAX): một tiếng chạm hụt cho biết
            if (typeof GalaxyWingSoundEngine !== 'undefined') GalaxyWingSoundEngine.playHit();
        }
    },

    _close: function () {
        if (this._closing) return;
        this._closing = true;
        var self = this;
        var finish = function () {
            if (self._listener) { cc.eventManager.removeListener(self._listener); self._listener = null; }
            if (self._keyListener) { cc.eventManager.removeListener(self._keyListener); self._keyListener = null; }
            self.removeFromParent();
            self._onClose();
        };
        if (!this._from || !this._shipHold) { finish(); return; }

        // Ngược chiều lúc mở: hàng + nền tan, tàu bay về đúng chỗ tàu tiêu đề của sảnh.
        // Listener chạm GIỮ tới lúc gỡ lớp (nuốt mọi chạm trong lúc bay, xem _initTouch).
        var o = this._OUTRO, f = this._from;
        var tw = this._shipTw || 1;
        for (var i = 0; i < this._rowPairs.length; i++) {
            for (var j = 0; j < 2; j++) {
                this._rowPairs[i][j].runAction(cc.spawn(
                    cc.moveBy(0.22, cc.p(this._W * 0.35, 0)).easing(cc.easeIn(2)),
                    cc.fadeOut(0.18)));
            }
        }
        var kids = this._shipNode.getChildren();
        for (var k = 0; k < kids.length; k++) {
            if (kids[k] !== this._shipHold) kids[k].runAction(cc.scaleTo(0.16, 0));
        }
        this._uiChrome.runAction(cc.sequence(cc.delayTime(0.08), cc.fadeOut(0.22)));
        this._txtNode.runAction(cc.sequence(cc.delayTime(0.08), cc.fadeOut(0.22)));
        this._bg.runAction(cc.sequence(cc.delayTime(0.10), cc.fadeOut(o - 0.10)));
        this._base.runAction(cc.sequence(cc.delayTime(0.10), cc.fadeTo(o - 0.10, 0)));
        this._shipHold.stopAllActions();
        this._shipHold.runAction(cc.sequence(
            cc.spawn(cc.moveTo(o, cc.p(f.x, f.y)).easing(cc.easeSineInOut()),
                     cc.scaleTo(o, f.tw / tw).easing(cc.easeSineInOut())),
            cc.callFunc(finish)));
    }
});
