/**
 * TwoCarsLobby.js
 * SẢNH của Two Cars: cửa vào trước khi chơi, và là nơi mở khoá/đổi SKIN.
 *
 * Cùng lối với GalaxyWingLobby: TwoCarsGameScene.onEnter dựng sảnh này; PLAY gọi
 * scene.startGame() để hoán sang GameLayer. Nút back TRONG game (xem GameLayer) quay
 * về đúng đây; nút back Ở sảnh mới thoát hẳn ra menu casual.
 *
 * Chrome vẽ bằng DrawNode như cả app. Two Cars vốn không có ảnh nên "xem trước skin"
 * chỉ là hai chấm màu — đúng chất liệu game.
 *
 * Chứa cả popup điểm danh (TwoCarsDaily) để cụm giữ-chân nằm một chỗ.
 */

var TwoCarsLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = TC_FONT;  // popup thoát dùng chung (Popups.js) đọc font này
        this._hit = [];

        // Chiều cao banner ở ĐÁY, đơn vị thiết kế. 0 cho tới khi quảng cáo về —
        // xem onEnter. Mọi thứ trong sảnh dựng từ mốc này đi lên.
        this._bannerH = 0;

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);

        TwoCarsSoundEngine.init();
        this._buildUI();
        this._initTouch();
        this._initKeyBack();

        if (TCProfile.dailyStatus().canClaim) {
            var self = this;
            this.addChild(new TwoCarsDaily(function () { self._buildUI(); }), 200);
        }
        return true;
    },

    /**
     * Dựng TỪ ĐÁY LÊN.
     *
     * Mọi thứ ở nửa dưới đều có chiều cao cố định — dải banner, danh sách skin,
     * nút PLAY — còn phần đầu (tên game + hình hiệu) thì co giãn được. Dựng từ
     * trên xuống thì chỗ thừa dồn xuống đáy và danh sách skin trôi lung tung theo
     * chiều cao máy; dựng từ đáy lên thì chỗ thừa dồn vào phần đầu, mà phần đầu
     * càng rộng càng đẹp. Cùng lối với sảnh 7x7.
     */
    _buildUI: function () {
        var W = this._W, H = this._H, cx = W * 0.5;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._hit = [];

        // nền: mặt đường chàm của game cho ăn nhập, cộng bốn làn mờ chạy dọc để
        // sảnh với màn chơi là cùng một nơi chứ không phải hai app khác nhau
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(30, 33, 82));
        for (var L = 1; L <= 3; L++) {
            var lx = W / 4 * L;
            this._dn.drawSolidRect(cc.p(lx - 1, 0), cc.p(lx + 1, H),
                cc.color(150, 156, 228, L === 2 ? 46 : 30));
        }

        // ── Dải banner ở đáy ──────────────────────────────────────────────
        // Bệ tối đặt dưới banner: banner là View của Android nằm ĐÈ lên mặt GL,
        // không có nền của riêng nó. Không có bệ thì quảng cáo trắng nằm thẳng
        // trên vạch làn, nhìn như lỗi hiển thị.
        var bot = this._bannerH || 0;
        if (bot > 0) {
            this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, bot), cc.color(16, 18, 48));
            this._dn.drawSolidRect(cc.p(0, bot), cc.p(W, bot + 2),
                cc.color(90, 110, 180, 150));
        }

        // ── Thanh trên: back + ví ─────────────────────────────────────────
        var barH = 54, barY = H - barH;
        this._dn.drawSolidRect(cc.p(0, barY), cc.p(W, H), cc.color(20, 22, 60));
        this._dn.drawSolidRect(cc.p(0, barY - 2), cc.p(W, barY),
            cc.color(228, 60, 92, 200));

        var bcy = barY + barH / 2;
        this._chevronLeft(26, bcy, 9);
        this._hit.push({ x: 0, y: barY, w: 56, h: barH, act: 'back' });

        this._dn.drawDot(cc.p(W - 96, bcy), 9, cc.color(255, 210, 90));
        this._label('' + TCProfile.coins(), W - 80, bcy, 19, cc.color(255, 235, 165), 0);

        // ── Từ đáy lên: danh sách skin ────────────────────────────────────
        var skins = TCProfile.SKINS;
        var rowH = 56, gap = 9;
        var y = bot + 16;

        // Nếu máy thấp (hoặc banner cao) thì bóp hàng lại, đừng bóp khoảng cách
        // giữa các khối: khoảng cách mới là thứ giữ cho ba khu không dính nhau.
        var listSpace = (H - barH - 30) * 0.46;
        while (rowH > 42 && skins.length * (rowH + gap) > listSpace) rowH -= 2;

        var listH = skins.length * rowH + (skins.length - 1) * gap;
        for (var i = 0; i < skins.length; i++) {
            var ry = y + listH - (i + 1) * rowH - i * gap;
            this._skinRow(skins[i], 16, ry, W - 32, rowH);
        }
        y += listH;

        // ── Đầu đề khu skin ───────────────────────────────────────────────
        // Vạch kẻ hai bên chữ: khu SKIN và nút PLAY là hai việc khác nhau, mà
        // trước đây chúng dính liền nhau nên nhìn như PLAY là tiêu đề của bảng
        // skin. Vạch kẻ + khoảng hở 34 ở trên là thứ tách hẳn hai khu ra.
        y += 18;
        this._sectionLabel('CAR SKINS', cx, y);
        y += 16;

        // ── Nút PLAY ──────────────────────────────────────────────────────
        y += 34;
        var pw = Math.min(W - 90, 300), ph = 78;
        this._playButton(cx, y + ph / 2, pw, ph);
        y += ph;

        // ── Phần đầu: tên game + hình hiệu ────────────────────────────────
        // Hình hiệu là một mẩu MÀN CHƠI THẬT — hai xe đúng màu skin đang chọn,
        // một vòng tròn phải ăn, một ô vuông phải né. Cùng ý với logo 7x7 ở sảnh
        // bên kia: nói game này là gì bằng chính hình của nó, không phải bằng một
        // cái biểu tượng vẽ thêm. Đổi skin thì hình này đổi theo, nên nó cũng là
        // ô xem trước lớn nhất của cửa hàng ngay bên dưới.
        var heroBot = y, heroTop = barY - 6;
        var heroH = heroTop - heroBot;
        if (heroH > 90) {
            // Cỡ chữ khai thành biến vì bề rộng cụm BEST ước theo chính nó ở dưới:
            // sửa số mà quên chỗ kia là vương miện lệch khỏi chữ.
            var tSize = 44, bSize = 19;
            var tY = heroTop - Math.min(46, heroH * 0.16);
            this._label('TWO CARS', cx, tY, tSize, cc.color(255, 255, 255));
            // Vương miện + chữ: cả cụm phải cân giữa, mà ccui.Text ở đây không
            // đo được bề rộng đáng tin (font tải từ CDN, lần dựng đầu chưa có số
            // đo). Nên ước bề rộng chữ theo số ký tự — Poppins rộng xấp xỉ 0.56
            // lần cỡ chữ — rồi đặt chữ neo TRÁI ngay sau vương miện.
            var bestStr = 'BEST  ' + this._loadBest();
            var bw = bestStr.length * bSize * 0.56;
            var cw = 27;                       // vương miện + khoảng hở
            var bx = cx - (bw + cw) / 2;
            var bY = tY - Math.round(tSize * 0.86);
            this._crown(bx + 9, bY, 9, cc.color(255, 205, 70));
            this._label(bestStr, bx + cw, bY, bSize,
                cc.color(150, 156, 228), 0);

            var emTop = bY - 24, emBot = heroBot + 10;
            var emH = emTop - emBot;
            if (emH > 60) {
                var k = Math.min(emH / 176, (W - 70) / 250, 1.15);
                this._emblem(cx, emBot + emH / 2, k);
            }
        }
    },

    /**
     * Hình hiệu: một mẩu mặt đường với đủ bốn thứ của game.
     *
     * Vẽ vào một DrawNode RIÊNG rồi setScale, chứ không nhân tỉ lệ vào từng con
     * số: xe dựng bằng tcDrawCar với ba lớp lồng nhau, tự co từng lớp một là sai
     * bề dày vành trắng — mà vành trắng chính là thứ làm nên bộ mặt game.
     */
    _emblem: function (cx, cy, k) {
        var em = new cc.DrawNode();
        em.setPosition(cx, cy);
        em.setScale(k);
        this._txt.addChild(em);

        var w = 250, h = 176, lw = w / 4;
        tcRoundRect(em, 0, 0, w, h, 26, TC_ROAD, 2, cc.color(150, 156, 228, 120));
        for (var i = 1; i <= 3; i++) {
            var x = -w / 2 + lw * i;
            em.drawSolidRect(cc.p(x - 1.5, -h / 2 + 14), cc.p(x + 1.5, h / 2 - 14),
                cc.color(150, 156, 228, i === 2 ? 130 : 85));
        }

        // Xe đứng LÀN NÀY, vòng tròn / ô vuông rơi ở LÀN KIA.
        //
        // Trước đây xe và món đồ cùng một làn, thẳng hàng dọc — nhìn ra thành "xe
        // đang lao vào cái vòng", tức là vẽ đúng cái luật ngược với luật thật.
        // Game này chơi bằng cách ĐỔI LÀN: vòng tròn phải sang bắt, ô vuông phải
        // tránh. Để lệch làn là hình hiệu tự kể đúng luật đó mà không cần chữ.
        var sk = TCProfile.selectedColors();
        var xL = -w / 2 + lw * 0.5, xR = -w / 2 + lw * 2.5;
        tcDrawCar(em, xL, -h * 0.24, sk.left,  0, 42, 66);
        tcDrawCar(em, xR, -h * 0.24, sk.right, 0, 42, 66);
        tcDrawRing(em, xL + lw, h * 0.26, 21, sk.left);
        tcDrawBlock(em, xR + lw, h * 0.26, 38, sk.right);
    },

    /**
     * Vương miện nhỏ đặt trước chữ BEST. Ba chóp + đế, vẽ bằng hai drawPoly.
     *
     * drawPoly chứ không drawSolidPoly: JSB không có drawSolidPoly (nó ném lỗi im
     * trong bản release). Và phải tách làm hai khối LỒI — chữ M của vương miện là
     * hình lõm, drawPoly tô một mạch hình lõm là ra vệt sai.
     *
     * @param k bề ngang một nửa vương miện.
     */
    _crown: function (x, y, k, color) {
        var no = cc.color(0, 0, 0, 0);
        var top = y + k * 0.95, bot = y - k * 0.62;
        // Ba chóp: mỗi chóp một tam giác riêng, đáy nằm trên mép đế.
        var mid = bot + k * 0.34;
        var tips = [-k, 0, k];
        for (var i = 0; i < 3; i++) {
            var cxp = x + tips[i] * 0.86;
            var h2 = (i === 1) ? top + k * 0.18 : top;
            this._dn.drawPoly([cc.p(cxp - k * 0.52, mid), cc.p(cxp, h2),
                               cc.p(cxp + k * 0.52, mid)], color, 0, no);
        }
        // Đế: hình thang, đáy dưới hẹp hơn cho ra dáng vương miện.
        this._dn.drawPoly([cc.p(x - k * 1.02, mid), cc.p(x + k * 1.02, mid),
                           cc.p(x + k * 0.82, bot), cc.p(x - k * 0.82, bot)],
            color, 0, no);
    },

    /**
     * Nút PLAY.
     *
     * Dựng theo ĐÚNG công thức ba lớp của xe/vòng tròn/ô vuông — viền màu, vành
     * trắng dày, ruột màu — nên nó đọc ra là một mảnh của game này chứ không phải
     * một hộp chữ nhật xanh mượn từ đâu về. Trước đây nó dùng chung hàm _button
     * với nút SELECT/BUY: nút quan trọng nhất sảnh mà trông y hệt nút mua skin.
     */
    _playButton: function (cx, cy, w, h) {
        var g = cc.color(46, 186, 118);
        var r = h * 0.42;
        tcRoundRect(this._dn, cx, cy - 5, w, h, r, cc.color(10, 13, 38, 170));
        tcRoundRect(this._dn, cx, cy, w,      h,      r,       g);
        tcRoundRect(this._dn, cx, cy, w -  8, h -  8, r - 4,   TC_WHITE);
        tcRoundRect(this._dn, cx, cy, w - 20, h - 20, r - 10,  g);

        // Tam giác play + chữ, đặt lệch trái/phải quanh tâm để cả cụm cân giữa.
        var tx = cx - w * 0.22, ts = h * 0.26;
        this._dn.drawPoly([cc.p(tx - ts * 0.6, cy + ts), cc.p(tx + ts, cy),
                           cc.p(tx - ts * 0.6, cy - ts)],
            TC_WHITE, 0, cc.color(0, 0, 0, 0));
        this._label('PLAY', cx + w * 0.06, cy, 30, TC_WHITE);

        this._hit.push({ x: cx - w / 2, y: cy - h / 2, w: w, h: h, act: 'play' });
    },

    /** Đầu đề một khu: chữ vàng, hai bên là vạch kẻ mảnh chạy ra mép. */
    _sectionLabel: function (str, cx, y) {
        this._label(str, cx, y, 16, cc.color(255, 220, 120));
        var half = 50;   // nửa bề ngang chừa cho chữ
        var col = cc.color(120, 140, 210, 110);
        this._dn.drawSolidRect(cc.p(20, y - 0.75), cc.p(cx - half, y + 0.75), col);
        this._dn.drawSolidRect(cc.p(cx + half, y - 0.75), cc.p(this._W - 20, y + 0.75), col);
    },

    /** Mũi tên lùi ở thanh trên. Hai nét, chóp quay trái — cùng lối với sảnh 7x7. */
    _chevronLeft: function (x, y, r) {
        var col = cc.color(255, 255, 255);
        this._seg(x + r * 0.45, y + r, x - r * 0.45, y, 2.8, col);
        this._seg(x - r * 0.45, y, x + r * 0.45, y - r, 2.8, col);
    },

    _seg: function (x1, y1, x2, y2, w, color) {
        this._dn.drawSegment(cc.p(x1, y1), cc.p(x2, y2), w / 2, color);
    },

    _skinRow: function (sk, x, y, w, h) {
        var owned = TCProfile.owns(sk.id);
        var sel = (TCProfile.selected() === sk.id);
        this._pill(x, y, w, h);

        // hai chấm màu xem trước
        this._dn.drawDot(cc.p(x + 24, y + h / 2), 11, cc.color(sk.left[0], sk.left[1], sk.left[2]));
        this._dn.drawDot(cc.p(x + 52, y + h / 2), 11, cc.color(sk.right[0], sk.right[1], sk.right[2]));

        this._label(sk.name, x + 78, y + h / 2, 17,
            sel ? cc.color(255, 230, 150) : cc.color(230, 240, 255), 0);

        // nút bên phải
        var bw = 120, bh = h - 12, bx = x + w - bw - 10, by = y + 6;
        if (sel) {
            this._pill2(bx, by, bw, bh, cc.color(45, 70, 50));
            this._label('SELECTED', bx + bw / 2, by + bh / 2, 14, cc.color(150, 220, 150));
        } else if (owned) {
            this._button(bx, by, bw, bh, cc.color(50, 90, 160), 'SELECT',
                cc.color(255, 255, 255), 'sel:' + sk.id, 15);
        } else {
            var afford = TCProfile.coins() >= sk.cost;
            this._button(bx, by, bw, bh, afford ? cc.color(50, 130, 70) : cc.color(70, 45, 45),
                '' + sk.cost, afford ? cc.color(255, 255, 255) : cc.color(230, 150, 150),
                'buy:' + sk.id, 16);
            this._dn.drawDot(cc.p(bx + 22, by + bh / 2), 6, cc.color(255, 210, 90));
        }
    },

    // ── tiện ích ────────────────────────────────────────────────────────
    _pill: function (x, y, w, h) { this._pill2(x, y, w, h, cc.color(20, 26, 48, 235)); },
    _pill2: function (x, y, w, h, color) {
        this._dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), color);
        this._dn.drawPoly([cc.p(x, y), cc.p(x + w, y),
            cc.p(x + w, y + h), cc.p(x, y + h)],
            cc.color(0, 0, 0, 0), 1, cc.color(70, 90, 150, 160));
    },
    _button: function (x, y, w, h, color, label, labelColor, act, size) {
        this._dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), color);
        this._dn.drawPoly([cc.p(x, y), cc.p(x + w, y),
            cc.p(x + w, y + h), cc.p(x, y + h)],
            cc.color(0, 0, 0, 0), 1.5, cc.color(200, 220, 255, 190));
        // với nút mua có chấm coin thì đẩy nhãn sang phải một chút
        var lx = (act && act.indexOf('buy:') === 0) ? (x + w / 2 + 10) : (x + w / 2);
        this._label(label, lx, y + h / 2, size || 16, labelColor);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },
    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, TC_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
    },
    _loadBest: function () {
        try {
            var raw = cc.sys.localStorage.getItem(TC_BEST_KEY);
            return raw ? (parseInt(raw, 10) || 0) : 0;
        } catch (ex) { return 0; }
    },

    // ── chạm ────────────────────────────────────────────────────────────
    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        self._onButton(b.act);
                        return true;
                    }
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    /**
     * Phím back cứng — cùng một việc với nút BACK trên màn.
     *
     * Sảnh chỉ có listener CHẠM nên phím back rơi xuống listener fixed-priority
     * rỗng của BaseUI (onKeyBackClicked không làm gì) — bấm bao nhiêu lần cũng
     * không ra được. Không đóng app là do may chứ không phải do thiết kế.
     *
     * Gắn theo node để tự gỡ khi sảnh rời cây; popup điểm danh là node CON nên
     * nhận phím trước và tự nuốt (xem TwoCarsDaily._initKeyBack). Chốt isPaused
     * lo trường hợp chính popup thoát đang mở — _showExitPopup dừng director.
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (cc.director.isPaused()) return;
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        if (act === 'play') { this._scene.startGame(); return; }
        if (act === 'back') { _showExitPopup(this); return; }
        if (act.indexOf('sel:') === 0) {
            TCProfile.selectSkin(act.slice(4));
            TwoCarsSoundEngine.playPick ? TwoCarsSoundEngine.playPick() : null;
            this._buildUI();
            return;
        }
        if (act.indexOf('buy:') === 0) {
            var id = act.slice(4);
            if (TCProfile.buySkin(id)) {
                TCProfile.selectSkin(id);
                Analytics.logEvent('tc_buy_skin', 'count');
                if (TwoCarsSoundEngine.playBest) TwoCarsSoundEngine.playBest();
            }
            this._buildUI();
            return;
        }
    },

    /**
     * Banner neo DƯỚI ở sảnh — ngược với TRONG game, và cố ý.
     *
     * Trong game cả màn hình là vùng chạm (chạm nửa nào thì xe bên đó đổi làn) nên
     * banner phải tránh lên trên. Ở sảnh thì không: chỗ chạm là mấy cái nút, và
     * chúng nằm ở đâu là do sảnh tự quyết. Chừa sẵn đúng chiều cao banner ở đáy
     * rồi dựng mọi thứ từ mốc đó lên là không nút nào bị đè.
     *
     * Đổi lại, mép TRÊN được trả về cho tên game và thanh back — thứ đáng nằm ở
     * chỗ mắt nhìn vào đầu tiên.
     *
     * onHeight dựng lại cả sảnh chứ không dời từng node: sảnh này vẽ một lượt
     * bằng DrawNode, không giữ tay nắm cho từng hình, nên dựng lại là cách duy
     * nhất — và nó rẻ, chỉ vài chục lệnh vẽ.
     */
    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'TwoCarsLobby', function (h) {
            if (self._bannerH === h) return;
            self._bannerH = h;
            self._buildUI();
        }, MyGameAds.BannerAnchor.Bottom);
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._super();
    }
});


/** Popup điểm danh Two Cars — bản rút gọn của GalaxyWingDaily. */
var TwoCarsDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._claimed = false;
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._build();
        this._initTouch();
        return true;
    },

    _build: function () {
        var W = this._W, H = this._H;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._hit = [];
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 180));

        var pw = Math.min(W - 40, 440), ph = 300;
        var px = (W - pw) / 2, py = (H - ph) / 2;
        this._dn.drawSolidRect(cc.p(px, py), cc.p(px + pw, py + ph), cc.color(16, 22, 44, 250));
        this._dn.drawPoly([cc.p(px, py), cc.p(px + pw, py),
            cc.p(px + pw, py + ph), cc.p(px, py + ph)],
            cc.color(0, 0, 0, 0), 2, cc.color(90, 120, 190, 220));

        var st = TCProfile.dailyStatus();
        var rewards = TCProfile.dailyRewards();
        this._label('DAILY CHECK-IN', W / 2, py + ph - 30, 22, cc.color(255, 220, 120));
        this._label('DAY ' + st.day + '   STREAK ' + st.streak, W / 2, py + ph - 58, 14,
            cc.color(170, 200, 255));

        var cols = rewards.length, cellGap = 8;
        var cellW = Math.floor((pw - 24 - cellGap * (cols - 1)) / cols), cellH = 60;
        var cy = py + ph - 132, startX = px + 12;
        for (var i = 0; i < cols; i++) {
            var cxp = startX + i * (cellW + cellGap);
            var isToday = (i + 1 === st.day), passed = (i + 1 < st.day);
            this._dn.drawSolidRect(cc.p(cxp, cy), cc.p(cxp + cellW, cy + cellH),
                isToday ? cc.color(60, 110, 70) : passed ? cc.color(30, 40, 30) : cc.color(30, 36, 56));
            if (isToday) this._dn.drawPoly([cc.p(cxp, cy), cc.p(cxp + cellW, cy),
                cc.p(cxp + cellW, cy + cellH), cc.p(cxp, cy + cellH)],
                cc.color(0, 0, 0, 0), 2, cc.color(255, 220, 120, 230));
            this._label('D' + (i + 1), cxp + cellW / 2, cy + cellH - 14, 11, cc.color(190, 200, 220));
            this._dn.drawDot(cc.p(cxp + cellW / 2, cy + 26), 7, cc.color(255, 210, 90));
            this._label('' + rewards[i], cxp + cellW / 2, cy + 12, 12, cc.color(255, 230, 150));
        }

        var reward = st.reward, bw = 180, bh = 46, by = py + 24;
        var canAd = MyGameAds.getInstance().isRewardedForRewardReady();
        if (canAd) {
            this._btn(W / 2 - bw - 8, by, bw, bh, cc.color(50, 130, 70), 'CLAIM  +' + reward, 'claim1');
            this._btn(W / 2 + 8, by, bw, bh, cc.color(150, 110, 40), 'AD x2  +' + (reward * 2), 'claim2');
        } else {
            this._btn(W / 2 - bw / 2, by, bw, bh, cc.color(50, 130, 70), 'CLAIM  +' + reward, 'claim1');
        }
    },

    _label: function (str, x, y, size, color) {
        var t = new ccui.Text(str, TC_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
    },
    _btn: function (x, y, w, h, color, label, act) {
        this._dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), color);
        this._dn.drawPoly([cc.p(x, y), cc.p(x + w, y),
            cc.p(x + w, y + h), cc.p(x, y + h)],
            cc.color(0, 0, 0, 0), 1.5, cc.color(200, 220, 255, 200));
        this._label(label, x + w / 2, y + h / 2, 16, cc.color(255, 255, 255));
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Chặn cứng thay vì trông vào swallowTouches: _finish() gỡ chính
                // listener này ngay giữa lúc nó đang chạy, mà cocos chỉ nuốt chạm
                // khi listener còn _isRegistered. Thiếu dòng này thì cú bấm CLAIM
                // đóng popup xong còn bấm xuyên trúng nút của Sảnh nằm ngay dưới.
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._claimed) return true;
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Phím back NUỐT luôn, giống chạm: thẻ điểm danh không có đường đóng nào
        // ngoài CLAIM, nên back phải là không-làm-gì chứ không được rơi xuống sảnh
        // và bật popup thoát game đè lên thẻ.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, event) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (event && event.stopPropagation) event.stopPropagation();
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        var self = this;
        if (act === 'claim1') {
            TCProfile.claimDaily(false);
            if (TwoCarsSoundEngine.playPick) TwoCarsSoundEngine.playPick();
            Analytics.logEvent('tc_daily_claim', 'count');
            this._finish();
            return;
        }
        this._claimed = true;
        var settled = false, rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: _finish gỡ popup rồi dựng lại sảnh,
        // mà chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể chưa
        // về. Xem chú thích dài ở CasualAds.afterAd (#535).
        var settle = function () {
            if (settled) return; settled = true;
            CasualAds.afterAd(function () {
                if (rewarded) {
                    TCProfile.claimDaily(true);
                    Analytics.logEvent('tc_daily_claim_x2', 'count');
                    self._finish();
                } else { self._claimed = false; }
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) this._claimed = false;
    },

    _finish: function () {
        this._claimed = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        this.removeFromParent();
        this._onDone();
    }
});
