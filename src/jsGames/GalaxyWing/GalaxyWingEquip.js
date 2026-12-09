/**
 * GalaxyWingEquip.js
 * Màn TRANG BỊ: tiêu coin mua nâng cấp vĩnh viễn cho Galaxy Wing.
 *
 * Là một cc.Layer phủ lên Lobby chứ không phải scene riêng: mở/đóng chỉ là
 * addChild/removeFromParent, không đổi scene, không phải lo xoay màn lần nữa.
 * Lobby truyền onClose để nghe lúc người chơi bấm back.
 *
 * Năm nhánh nâng cấp và giá nằm trong GWProfile.UP — file này chỉ VẼ ra và gọi
 * GWProfile.buyUp(). Không giữ số cân bằng nào của riêng mình.
 *
 * CHROME (khung, nút, xu, back) dựng bằng ẢNH THẬT trích từ game gốc qua GWUi —
 * KHÔNG vẽ tay bằng DrawNode nữa, đồng bộ với sảnh & điểm danh. Chỉ còn nền mờ và
 * dãy chấm cấp là DrawNode (chấm cấp là chỉ báo phẳng, như thanh tiến độ nhiệm vụ).
 * ICON mỗi hàng dùng lại sprite tàu/drone thật qua GWAssets.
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

var GalaxyWingEquip = cc.Layer.extend({

    ctor: function (onClose) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onClose = onClose || function () {};
        this._rows = [];      // {key, bx, by, bw, bh, buyable}
        this._backRect = null;

        // nền mờ nuốt chạm phía sau (DrawNode), rồi các lớp chrome/chữ/icon
        this._dim = new cc.DrawNode();
        this.addChild(this._dim, 0);
        this._uiChrome = new cc.Node();      // khung/nút/xu = sprite
        this.addChild(this._uiChrome, 2);
        // Chấm cấp phải nằm TRÊN _uiChrome: panel mỗi hàng cũng là sprite trong
        // _uiChrome, nên để chấm ở z=1 như trước là panel phủ kín, màn nâng cấp không
        // hiện cấp hiện tại ở đâu cả — mua xong không biết mình đang ở cấp mấy.
        this._dots = new cc.DrawNode();      // chỉ dãy chấm cấp
        this.addChild(this._dots, 3);
        this._txtNode = new cc.Node();
        this.addChild(this._txtNode, 3);
        this._iconNode = new cc.Node();
        this.addChild(this._iconNode, 3);

        var self = this;
        // Sảnh đã nạp GWUi rồi nhưng vẫn gọi cho chắc (idempotent).
        GWUi.preload(function () { self._build(); });
        this._initTouch();
        return true;
    },

    // ── dựng lại toàn bộ màn (gọi lúc mở và sau mỗi lần mua) ─────────────
    _build: function () {
        var W = this._W, H = this._H;
        this._dim.clear();
        this._dots.clear();
        this._uiChrome.removeAllChildren();
        this._txtNode.removeAllChildren();
        this._iconNode.removeAllChildren();
        this._rows = [];

        // Nền nuốt chạm phía sau. ĐỤC HẲN (alpha 255): để 245 thì 4% sảnh phía dưới
        // vẫn lọt lên, mà chỗ sáng nhất của sảnh đúng là bảng nhiệm vụ đầy chữ — trên
        // máy đọc được lờ mờ "EXTERMINATOR 48/100" xuyên qua màn nâng cấp, trông y
        // như hai màn chồng nhau vì lỗi. 10/255 kia không đổi lấy được gì cả.
        this._dim.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(6, 10, 26, 255));

        // tiêu đề
        this._text('UPGRADES', W * 0.5, H - 44, 26, cc.color(255, 220, 120), 0.5, GW_FONT_TITLE);

        // ví coin, góc trên phải: pill viền + xu thật + số (khớp sảnh)
        this._pill(W - 150, H - 52, 140, 38);
        this._coin(W - 130, H - 33, 26);
        this._text('' + GWProfile.coins(), W - 112, H - 33, 18, cc.color(255, 230, 150), 0);

        // nút back (icon vuông) góc trên trái, khớp sảnh
        this._backButton(30, H - 34, 44);

        // các hàng nâng cấp, xếp từ trên xuống
        var order = GWProfile.UP_ORDER;
        var top = H - 96;
        var n = order.length;
        // Năm hàng CHIA NHAU cả khoảng trống, không cố định 96px nữa: cố định thì
        // trên màn cao danh sách dừng ở lưng chừng, bỏ lại hơn một phần tư màn đen
        // dưới hàng LIVES - hàng cuối trông như bị cắt mất phần đuôi. Trần 120 để
        // hàng không phình quá, phần dư còn lại dồn vào khe giữa các hàng.
        var avail = top - 20;
        var rowH = Math.min(120, Math.floor(avail / n) - 12);
        var gap = Math.min(28, Math.floor((avail - rowH * n) / Math.max(1, n - 1)));
        for (var i = 0; i < order.length; i++) {
            var y = top - i * (rowH + gap) - rowH;
            this._buildRow(order[i], 16, y, W - 32, rowH);
        }
    },

    _buildRow: function (key, x, y, w, h) {
        var def = GWProfile.UP[key];
        var lv = GWProfile.upLevel(key);
        var max = GWProfile.upMax(key);
        var cost = GWProfile.upCost(key);       // -1 nếu kịch trần
        var isMax = (cost < 0);
        var afford = !isMax && GWProfile.coins() >= cost;

        // khung hàng (panel xám thật)
        this._panelDark(x, y, w, h);

        // icon: gun -> sprite tàu bậc kế, drone -> sprite drone, còn lại bỏ trống
        var icx = x + 34, icy = y + h * 0.5;
        var iconSp = this._rowIcon(key, lv);
        if (iconSp) { iconSp.setPosition(icx, icy); this._iconNode.addChild(iconSp); }

        // Cụm tên + mô tả + chấm bám TÂM hàng. Hàng giờ tự giãn cho đầy màn, mà
        // tên thì ghim mép trên còn chấm ghim mép dưới, nên hàng cao lên là ba dòng
        // bị kéo xa nhau ra, hở một băng trống ở giữa. Ba số 22/0/26 giữ đúng
        // khoảng cách cũ ở hàng 96px nên nhìn không khác gì trước.
        var textX = x + 66, cy = y + h / 2;
        this._text(def.label, textX, cy + 22, 18, cc.color(230, 240, 255), 0);
        var descKey = def.label.toLowerCase();
        var desc = GW_EQUIP_DESC[descKey] || '';
        this._text(desc, textX, cy, 12, cc.color(150, 170, 210), 0);

        // dãy chấm cấp (chỉ báo phẳng, giữ DrawNode như thanh tiến độ nhiệm vụ)
        var dotY = cy - 26, dotR = 6, dotGap = 20, dotX = textX + dotR;
        for (var d = 0; d < max; d++) {
            var cxp = dotX + d * dotGap;
            if (d < lv) this._dots.drawDot(cc.p(cxp, dotY), dotR, cc.color(255, 210, 90));
            else        this._dots.drawDot(cc.p(cxp, dotY), dotR, cc.color(60, 70, 100));
        }

        // nút mua bên phải (sprite thật: xanh nếu mua được, xám nếu MAX/thiếu coin)
        var bw = 118, bh = 46, bx = x + w - bw - 12, by = y + (h - bh) / 2;
        var bcx = bx + bw / 2, bcy = by + bh / 2;
        if (isMax) {
            this._button('gray', bcx, bcy, bw, bh);
            this._text('MAX', bcx, bcy, 18, cc.color(150, 220, 150), 0.5);
        } else {
            this._button(afford ? 'green' : 'gray', bcx, bcy, bw, bh);
            // Xu bên trái, số giá NEO TRÁI ngay sau xu — tách hẳn nhau. Bản cũ để
            // số neo giữa nút nên với giá 3 chữ số nó trùm lên xu.
            this._coin(bcx - 26, bcy, 20);
            this._text(String(cost), bcx - 4, bcy, 18,
                afford ? cc.color(255, 255, 255) : cc.color(230, 150, 150), 0);
        }

        this._rows.push({ key: key, bx: bx, by: by, bw: bw, bh: bh, buyable: afford });
    },

    /**
     * Icon sprite thật cho hàng, hoặc null nếu ảnh chưa nạp được.
     *
     * Cả 7 hàng đều phải có icon. Chữ mọi hàng đã thụt vào textX = x+66 để chừa
     * chỗ icon, nên hàng nào bỏ trống là để lại một ô rỗng ngay đầu dòng — trên
     * máy nhìn y như ảnh hỏng.
     *
     * Bản trước MƯỢN sprite có sẵn trong ván cho mấy hàng không phải gun/drone:
     * hp mượn vòng khiên, fire mượn viên đạn, lives mượn thân tàu, ult mượn
     * map_ring, magnet mượn ĐỒNG XU. Cái cuối sai hẳn nghĩa — hàng ghi MAGNET mà
     * hiện đồng tiền thì đọc thành "mua xu", và chủ dự án bắt đúng lỗi đó. Mấy
     * cái mượn còn lại tuy không sai nghĩa nhưng đều là hình LẤY TỪ CẢNH CHƠI
     * (một viên đạn 14 điểm, một cái vòng) nên bé và mờ nghĩa.
     *
     * Nay dùng bộ icon Galaxiga vẽ riêng cho chỉ số — xem chú thích ico_* trong
     * GalaxyWingAssets.js. Hai hàng gun/drone vẫn giữ sprite động vì ở đó cái
     * icon còn kiêm việc KHOE MÓN SẮP MUA: người chơi thấy luôn dáng tàu bậc kế
     * và con drone mình sẽ có, quý hơn một icon tĩnh.
     */
    _rowIcon: function (key, lv) {
        try {
            if (key === 'gun') {
                var tier = Math.min((typeof GW_MAX_TIER !== 'undefined' ? GW_MAX_TIER : 4), lv);
                return GWAssets.make(GWAssets.shipRole(tier), { tw: 30 });
            }
            if (key === 'drone')  return GWAssets.make(GWAssets.droneRole(1), { tw: 26 });
            if (key === 'hp')     return GWAssets.make('ico_hull');
            if (key === 'fire')   return GWAssets.make('ico_rapid');
            if (key === 'lives')  return GWAssets.make('ico_lives');
            if (key === 'ult')    return GWAssets.make('ico_recharge');
            if (key === 'magnet') return GWAssets.make('ico_magnet');
        } catch (ex) { /* ảnh chưa nạp thì thôi, khung vẫn dùng được */ }
        return null;
    },

    // ── tiện ích dựng chrome bằng sprite thật ───────────────────────────
    /** panel xám, mỏ neo góc dưới-trái tại (x,y). */
    _panelDark: function (x, y, w, h) {
        var s = GWUi.panelDark(w, h);
        s.setAnchorPoint(cc.p(0, 0));
        s.setPosition(x, y);
        this._uiChrome.addChild(s);
    },
    _pill: function (x, y, w, h) {
        var s = GWUi.pill(w, h);
        s.setAnchorPoint(cc.p(0, 0));
        s.setPosition(x, y);
        this._uiChrome.addChild(s);
    },
    _coin: function (cx, cy, size) {
        var s = GWUi.coin(size);
        s.setPosition(cx, cy);
        this._uiChrome.addChild(s);
    },
    _backButton: function (cx, cy, size) {
        var s = GWUi.back(size);
        s.setPosition(cx, cy);
        this._uiChrome.addChild(s);
        this._backRect = { x: cx - size / 2, y: cy - size / 2, w: size, h: size };
    },
    /** tấm nút 9-slice, tâm tại (cx,cy). Nhãn + hit-rect do bên gọi lo. */
    _button: function (kind, cx, cy, w, h) {
        var s = (kind === 'green') ? GWUi.btnGreen(w, h) : GWUi.btnGray(w, h);
        s.setAnchorPoint(cc.p(0.5, 0.5));
        s.setPosition(cx, cy);
        this._uiChrome.addChild(s);
    },

    // ── tiện ích chữ ────────────────────────────────────────────────────
    _text: function (str, x, y, size, color, anchorX, font) {
        var t = new ccui.Text(str, font || GW_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txtNode.addChild(t);
        return t;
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
                // back
                var bk = self._backRect;
                if (bk && loc.x >= bk.x && loc.x <= bk.x + bk.w &&
                    loc.y >= bk.y && loc.y <= bk.y + bk.h) {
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
                    self._close();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _tryBuy: function (key) {
        if (GWProfile.buyUp(key)) {
            if (typeof GalaxyWingSoundEngine !== 'undefined') GalaxyWingSoundEngine.playTierUp();
            Analytics.logEvent('gw_buy_' + key, 'count');
            this._build();   // vẽ lại: coin, chấm cấp, giá cấp kế
        } else {
            // không đủ coin: nháy ví đỏ một nhịp cho biết
            if (typeof GalaxyWingSoundEngine !== 'undefined') GalaxyWingSoundEngine.playHit();
        }
    },

    _close: function () {
        if (this._closing) return;
        this._closing = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        if (this._keyListener) { cc.eventManager.removeListener(this._keyListener); this._keyListener = null; }
        this.removeFromParent();
        this._onClose();
    }
});
