/**
 * StackLobby.js — SẢNH của Stack, bộ BÁNH NGỌT (Stack_dev, anh duyệt mockup 02/11).
 *
 * Cùng lối với BlockBlastLobby/BrickQuestLobby: ví, điểm danh ngày, nhiệm vụ ngày, mở khoá skin. Popup
 * điểm danh (StackDaily), popup hồi sinh (stkRevivePopup, ván gọi), LEAVE GAME? (stkLeavePopup), hỏi mua skin
 * (stkBuyPopup) và bảng CHEAT gói test (stkCheatPanel) nằm cuối file.
 *
 * ── SẢNH LÀ MỘT NỬA CỦA BÀN CHƠI ────────────────────────────────────────
 *
 * Home là ĐÚNG khung hình đầu của ván sắp chơi: cùng nền tiệm bánh, cùng ba tầng bánh trên đĩa đế dựng
 * bằng CHUNG một hàm (STKAssets.buildBase) ở cùng tung độ (stkTopY), phủ thêm logo + "TAP TO START" + thanh
 * tab. Chạm vào là ván bắt đầu mà cái bánh không xê một pixel. "TAP TO START" đứng ở stkTapY.
 *
 * SKINS và MISSIONS là TRANG (thanh tab đổi trang), không phải popup. DAILY là popup và tab của nó chỉ có
 * mặt khi còn thưởng chưa nhận ("daily rồi thì ko hiện ở home nữa").
 *
 * ── TOẠ ĐỘ ──────────────────────────────────────────────────────────────
 *
 * Đo trên mockup 1024 px rộng (x 0,48828 ra đơn vị thiết kế), tính từ MÉP TRÊN dùng được (_stkTop = H trừ
 * banner) cho thứ ở trên và từ ĐÁY cho thanh tab. Mảnh ảnh lấy từ atlas qua STKAssets.sp / spW / slice3*.
 */

// ── THẺ VÍ VÀ ĐÀN ANH ĐÀO BAY ────────────────────────────────────────────
//
// Hàm dùng chung ở tầng file: ván chơi (StackGameLayer._initHUD) dựng ĐÚNG thẻ ví này ở đúng chỗ này.

// Thẻ ví: góc trái-dưới ở (W - mx, top - my), khổ w x h; quả anh đào tâm (icx, icy), số neo trái ở lblx.
var STK_WAL = { w: 151, h: 52, mx: 169, my: 66, icx: 36, icy: 26, lblx: 62 };

/**
 * Mép trên DÙNG ĐƯỢC của màn: chiều cao màn trừ dải banner đang che. Hỏi thẳng CasualAds (banner của ván
 * còn nguyên khi bấm BACK về sảnh — detachBanner chỉ gỡ listener chứ không ẩn banner).
 */
function _stkTop(H) {
    var b = 0;
    try { b = CasualAds.bannerHeight() || 0; } catch (ex) { b = 0; }
    return H - b;
}

/**
 * Thẻ ví: [quả anh đào][số], có LOÉ SÁNG, GIẬT MÌNH và số CHẠY DẦN.
 *
 * Số hiển thị là trạng thái riêng của thẻ (stkSet đặt thẳng, stkRollTo cho chạy tới số mới): lúc đàn anh
 * đào còn đang bay, ví phải giữ số CŨ.
 */
function _stkWalletChip(W, H, value) {
    var chip = new cc.Node();
    var homeX = W - STK_WAL.mx, homeY = H - STK_WAL.my;
    chip.setPosition(homeX, homeY);

    var bg = STKAssets.sp('chip');
    var cs = bg.getContentSize();
    if (cs.width > 0 && cs.height > 0) bg.setScale(STK_WAL.w / cs.width, STK_WAL.h / cs.height);
    bg.setPosition(STK_WAL.w / 2, STK_WAL.h / 2);
    chip.addChild(bg, 0);

    // Tấm loé: chính ảnh thẻ, hoà màu CỘNG (sáng lên), thường ngày trong suốt.
    var flash = null;
    try {
        flash = STKAssets.sp('chip');
        flash.setScale(bg.getScaleX(), bg.getScaleY());
        flash.setPosition(STK_WAL.w / 2, STK_WAL.h / 2);
        flash.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        flash.setOpacity(0);
        chip.addChild(flash, 1);
    } catch (ex) { flash = null; }

    try {
        var ic = STKAssets.makeIcon('cherry', 30);
        ic.setPosition(STK_WAL.icx, STK_WAL.icy);
        chip.addChild(ic, 2);
    } catch (ex2) {}

    var lbl = STKAssets.txt('' + value, 26, STK_INK);
    lbl.setAnchorPoint(cc.p(0, 0.5));
    lbl.setPosition(STK_WAL.lblx, STK_WAL.icy);
    chip.addChild(lbl, 3);

    var shown = value, rollFrom = 0, rollTo = null, rollT = 0, rollDur = 0.5;

    /** Đích cho đàn anh đào bay tới: đúng quả anh đào trên thẻ. */
    chip.stkTarget = function () {
        return cc.p(homeX + STK_WAL.icx, homeY + STK_WAL.icy);
    };

    /** DỜI CHỖ ĐỨNG (ván chơi, khi banner về muộn) — homeX/homeY nằm trong closure, đừng setPosition trần. */
    chip.stkHome = function (x, y) {
        homeX = x; homeY = y;
        chip.stopAllActions();
        chip.setPosition(homeX, homeY);
    };

    chip.stkValue = function () { return shown; };

    chip.stkSet = function (v) {
        shown = v; rollTo = null;
        lbl.setString('' + v);
    };

    chip.stkRollTo = function (target) {
        rollFrom = shown;
        rollTo = target;
        rollT = 0;
        rollDur = Math.max(0.4, Math.min(0.9, Math.abs(target - shown) / 240));
    };

    chip.stkTick = function (dt) {
        if (rollTo === null) return;
        rollT += dt;
        var k = Math.min(1, rollT / rollDur);
        var e = 1 - (1 - k) * (1 - k);
        shown = Math.round(rollFrom + (rollTo - rollFrom) * e);
        lbl.setString('' + shown);
        if (k >= 1) rollTo = null;
    };

    /** Giật tắt dần quanh chỗ đứng gốc (moveTo tuyệt đối: nhiều quả chạm liên tiếp không làm thẻ trôi). */
    chip.stkShake = function () {
        chip.stopAllActions();
        chip.setPosition(homeX, homeY);
        var st = [[0, 6], [-5, -9], [6, 7], [-4, -5], [3, 1]], acts = [];
        for (var i = 0; i < st.length; i++) {
            acts.push(cc.moveTo(0.035, cc.p(homeX + st[i][0], homeY + st[i][1])));
        }
        acts.push(cc.moveTo(0.05, cc.p(homeX, homeY)));
        chip.runAction(cc.sequence(acts));
    };

    chip.stkFlash = function () {
        if (!flash) return;
        flash.stopAllActions();
        flash.setOpacity(0);
        flash.runAction(cc.sequence(cc.fadeTo(0.05, 150), cc.fadeOut(0.3)));
    };

    chip.stkLand = function () {
        chip.stkFlash();
        chip.stkShake();
        lbl.stopAllActions();
        lbl.setScale(1);
        lbl.runAction(cc.sequence(
            cc.scaleTo(0.07, 1.22),
            cc.scaleTo(0.12, 1.0).easing(cc.easeBackOut())));
    };

    /** VÀO SẢNH (anh 05/11): thẻ trượt từ mép phải về đúng chỗ đứng, nảy nhẹ, loé một cái khi tới. */
    chip.stkEnter = function (delay) {
        chip.stopAllActions();
        chip.setPosition(homeX + STK_FX.walletDx, homeY);
        chip.runAction(cc.sequence(
            cc.delayTime(delay),
            cc.moveTo(STK_FX.walletT, cc.p(homeX, homeY)).easing(cc.easeBackOut()),
            cc.callFunc(function () { chip.stkFlash(); })));
    };

    return chip;
}

/**
 * ĐÀN ANH ĐÀO BAY VỀ VÍ, có ĐUÔI MỜ (cách đã duyệt ở Galaxy Wing): bung một vòng nhỏ, ĐỨNG nửa nhịp, rồi
 * hút về ví theo đường cong. `onLand` gọi mỗi lần một quả CHÍNH chạm ví. Trả về số quả dựng được (0 =
 * thiếu ảnh, nơi gọi tự cập nhật ví).
 */
function _stkFlyCoins(fly, fromX, fromY, count, tx, ty, onLand) {
    var flew = 0;
    var POP = 0.16, HOLD = 0.16, DUR = 0.5;
    var GHOSTS = [{ op: 118, lag: 0.055 }, { op: 54, lag: 0.11 }];

    for (var i = 0; i < count; i++) {
        (function (i) {
            var sp;
            try { sp = STKAssets.makeIcon('cherry', 26); } catch (ex) { return; }
            if (!sp) return;
            flew++;
            sp.setPosition(fromX, fromY);
            fly.addChild(sp, 2);
            // makeIcon co bằng setScale: cc.scaleTo nhận số TUYỆT ĐỐI nên phải nhân vào s0.
            var s0 = sp.getScale() || 1;

            var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
            var rad = 26 + Math.random() * 16;
            var mx = fromX + Math.cos(ang) * rad;
            var my = fromY + Math.sin(ang) * rad;
            var c1 = cc.p(mx + (tx - mx) * 0.25, my + 90 + Math.random() * 40);
            var c2 = cc.p(mx + (tx - mx) * 0.75, ty + 40);
            var lead = i * 0.045;

            sp.runAction(cc.sequence(
                cc.delayTime(lead),
                cc.spawn(cc.moveTo(POP, cc.p(mx, my)), cc.scaleTo(POP, s0 * 1.25)),
                cc.delayTime(HOLD),
                cc.spawn(cc.bezierTo(DUR, [c1, c2, cc.p(tx, ty)]),
                         cc.scaleTo(DUR, s0 * 0.75)),
                cc.callFunc(function () {
                    if (sp.getParent()) sp.removeFromParent();
                    if (onLand) onLand();
                })
            ));

            for (var g = 0; g < GHOSTS.length; g++) {
                (function (gh) {
                    var gs;
                    try { gs = STKAssets.makeIcon('cherry', 26); } catch (ex) { return; }
                    if (!gs) return;
                    gs.setPosition(mx, my);
                    gs.setScale(s0 * 1.25);
                    gs.setOpacity(gh.op);
                    gs.setVisible(false);
                    fly.addChild(gs, 1);
                    gs.runAction(cc.sequence(
                        cc.delayTime(lead + POP + HOLD + gh.lag),
                        cc.callFunc(function () { gs.setVisible(true); }),
                        cc.spawn(cc.bezierTo(DUR, [c1, c2, cc.p(tx, ty)]),
                                 cc.scaleTo(DUR, s0 * 0.55),
                                 cc.fadeOut(DUR)),
                        cc.removeSelf()));
                })(GHOSTS[g]);
            }
        })(i);
    }
    return flew;
}

/** Chuỗi dài quá `maxW` ở cỡ `size` thì bẻ thành hai dòng ở dấu cách gần giữa nhất. */
function _stkWrap2(str, size, maxW) {
    if (str.length * size * 0.60 <= maxW) return str;
    var mid = Math.floor(str.length / 2), best = -1;
    for (var d = 0; d < mid; d++) {
        if (str.charAt(mid - d) === ' ') { best = mid - d; break; }
        if (str.charAt(mid + d) === ' ') { best = mid + d; break; }
    }
    return best > 0 ? str.slice(0, best) + '\n' + str.slice(best + 1) : str;
}

var StackLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = STK_FONT;   // popup thoát dùng chung (Popups.js) đọc font này
        this._hit = [];
        this._page = 'home';       // 'home' | 'shop' | 'missions'

        this._world = new cc.Node();          // ba tầng bánh nền, mặt trên tầng 0 ở stkTopY
        this._world.setPosition(0, stkTopY(this._H));
        this.addChild(this._world, 0);
        this._ui = new cc.Node();             // nội dung trang, dựng lại mỗi lần _buildUI
        this.addChild(this._ui, 2);
        this._nav = new cc.Node();            // thanh tab
        this.addChild(this._nav, 4);
        this._fly = new cc.Node();            // anh đào đang bay: KHÔNG dọn khi dựng lại giao diện
        this.addChild(this._fly, 6);

        // Hoạt cảnh vào (STK_FX): _age là đồng hồ của lớp (update cộng dt), _fxAt mốc lần dựng có hoạt cảnh gần nhất,
        // _counts các số đang chạy (thanh nhiệm vụ) — dựng lại giao diện là làm rỗng (nhãn cũ đã gỡ).
        this._age = 0;
        this._fxAt = -99;
        this._fxKind = false;
        this._counts = [];

        StackSoundEngine.init();
        STKProfile.ensureMissions();

        var self = this;
        STKAssets.preload(function () {
            self._ready = true;
            self.addChild(STKAssets.makeBg(self._W, self._H), -20);
            STKAssets.buildBase(self._world, self._W, STKProfile.selected());
            self._buildUI('open');
            if (STKProfile.dailyStatus().canClaim) self._openDaily();
        });

        this.scheduleUpdate();
        this._initTouch();
        this._initKeyBack();
        return true;
    },

    /** Dựng lại cột bánh nền (đổi skin). */
    _rebuildBase: function () {
        this._world.removeAllChildren();
        STKAssets.buildBase(this._world, this._W, STKProfile.selected());
    },

    /**
     * Dựng lại trang. `fx` = hoạt cảnh vào (anh 05/11 "vào sảnh chưa có hiệu ứng khiến user wow"):
     *   'open' — mở sảnh (từ danh sách game hoặc từ ván về): ví trượt vào, thanh tab trồi lên, trang hiện lần lượt;
     *   'page' — đổi trang: trang hiện lần lượt, icon tab đang mở nảy;
     *   rỗng   — làm mới tại chỗ (chọn skin, nhận thưởng, đóng CHEAT...): đứng yên, chỉ vòng lặp nhẹ.
     * Chỉ lớp UI (_ui / _nav / ví) chuyển động; cột bánh nền (_world) đứng nguyên để chạm vào chơi không xê một pixel.
     */
    _buildUI: function (fx) {
        var W = this._W, H = this._H;
        this._ui.removeAllChildren();
        this._nav.removeAllChildren();
        this._hit = [];
        this._counts = [];
        var top = H - Math.max(H - _stkTop(H), stkSafeTop());     // iOS: max(banner, tai thỏ) — banner neo trên iOS đã gồm vùng an toàn; st = 0 -> y như cũ; popup điểm danh giữ _stkTop
        this._fx = !!fx;
        this._fxOpen = (fx === 'open');
        if (fx) { this._fxAt = this._age; this._fxKind = fx; }

        // Trang con che kín cột bánh bằng thẻ lớn; ẩn hẳn cho khỏi lấp ló quanh thẻ nhiệm vụ.
        this._world.setVisible(this._page === 'home');

        // Ví — MỘT node riêng dựng một lần (nó loé/giật/chạy số, không được biến mất giữa chừng).
        if (!this._wallet) {
            this._wallet = _stkWalletChip(W, top, STKProfile.coins());
            this.addChild(this._wallet, 5);
            if (this._fxOpen) this._wallet.stkEnter(STK_FX.walletIn);
        }
        if (!this._rolling) this._wallet.stkSet(STKProfile.coins());

        if (this._page === 'shop') {
            this._pageSkins(top);
        } else if (this._page === 'missions') {
            this._pageMissions(top);
        } else {
            this._pageHome(top);
        }
        this._navBar();
        this._popSkin = null;
        this._popClaim = null;

        // CHẠM VÀO ĐÂU CŨNG CHƠI (chỉ ở home). Đăng ký CUỐI vì _initTouch lấy ô đầu tiên trúng.
        if (this._page === 'home') this._hit.push({ x: 0, y: 100, w: W, h: H - 100, act: 'play' });
    },

    /** Hoạt cảnh vào còn đang chạy (trong cửa sổ STK_FX.window): dựng lại lúc này thì chạy lại hoạt cảnh. */
    _fxLive: function () {
        return (this._age - this._fxAt < STK_FX.window) ? this._fxKind : false;
    },

    /** Bung món `node` lúc `delay` nếu đang có hoạt cảnh vào; không thì đứng yên. `then` (khởi vòng lặp) luôn chạy. */
    _in: function (node, delay, then, from) {
        if (this._fx) stkPopIn(node, delay, from, then);
        else if (then) then();
    },

    /**
     * HOME: nút back tròn hồng (STK_BACK), [CHEAT] gói test, logo STACK, TAP TO START. Logo rộng 381 tâm (253, 0,811 H)
     * như mockup; màn thấp (hoặc có banner) thì co logo cho lọt giữa đáy thẻ ví và dòng TAP TO START.
     */
    _pageHome: function (top) {
        var W = this._W, H = this._H, B = STK_BACK, F = STK_FX, self = this;

        // App "một game" trên iOS: không được rời game -> không dựng nút back (ở HOME nó chỉ mở LEAVE GAME?) (anh 11/12)
        if (!(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame())) {
            var back = STKAssets.spW('back', B.d);
            back.setPosition(B.x, top - B.y);
            this._ui.addChild(back, 3);
            this._hit.push({ x: B.x - B.hit / 2, y: top - B.y - B.hit / 2, w: B.hit, h: B.hit, act: 'back' });
            this._in(back, F.homeBack);
        }

        if (stkCheatOn()) {
            var ch = STKAssets.spW('cheat', B.cw);
            ch.setPosition(B.cx, top - B.y);
            this._ui.addChild(ch, 3);
            this._hit.push({ x: B.cx - B.chw / 2, y: top - B.y - B.chh / 2, w: B.chw, h: B.chh, act: 'cheat' });
            this._in(ch, F.homeBack + F.homeStep);
        }

        var tapY = stkTapY(H);
        var maxTop = top - STK_WAL.my - 6, minBot = tapY + 26;
        var lw = 381, lh = lw * 318 / 762;
        if (maxTop - minBot < lh) { lh = Math.max(60, maxTop - minBot); lw = lh * 762 / 318; }
        var ly = Math.max(minBot + lh / 2, Math.min(Math.round(H * 0.811), maxTop - lh / 2));
        var lx = W / 2 + 3;
        var logo = STKAssets.spW('logo', lw);
        logo.setPosition(lx, ly);
        this._ui.addChild(logo, 3);

        // Logo SỐNG: nhún nhẹ lên logoBob rồi về đúng chỗ, lặp; hạt lấp lánh thỉnh thoảng nháy ở quả anh đào trên
        // chữ A và hai đầu chữ (toạ độ theo phần bề ngang / cao logo, đo trên ảnh logo 762 x 318).
        var logoLoop = function () {
            logo.runAction(cc.repeatForever(cc.sequence(
                cc.moveTo(F.logoBobT / 2, cc.p(lx, ly + F.logoBob)).easing(cc.easeSineInOut()),
                cc.moveTo(F.logoBobT / 2, cc.p(lx, ly)).easing(cc.easeSineInOut()))));
            _stkTwinkles(self._ui, [[lx + lw * 0.06, ly + lh * 0.44, 22, 0.2, 2.2],
                                    [lx - lw * 0.44, ly + lh * 0.18, 18, 1.3, 2.6],
                                    [lx + lw * 0.45, ly - lh * 0.22, 16, 2.1, 2.4]], 4);
        };
        if (this._fx) {
            // rơi từ trên xuống, hiện dần, nảy nhẹ khi chạm chỗ (easeBackOut); chạm chỗ thì loé vòng + bung hạt
            logo.setOpacity(0);
            logo.setPosition(lx, ly + F.logoDrop);
            logo.runAction(cc.sequence(
                cc.spawn(cc.fadeTo(0.15, 255),
                         cc.moveTo(F.logoT, cc.p(lx, ly)).easing(cc.easeBackOut())),
                cc.callFunc(logoLoop)));
            stkRingFlash(this._ui, lx, ly, lw * 0.8, F.logoFlash, 2);
            stkSparkBurst(this._ui, lx, ly, 6, lw * 0.52, 26, F.logoFlash, 4);
        } else {
            logoLoop();
        }

        var tap = STKAssets.txt('TAP TO START', 31, [255, 255, 255], 4);
        tap.setPosition(W / 2, tapY);
        this._ui.addChild(tap, 3);
        this._in(tap, F.homeTap, function () { stkBreathe(tap); });

        // Hạt lấp lánh trôi chậm trên trời tiệm bánh (trên đỉnh bánh, dưới ví) — chỉ lớp UI, cột bánh đứng nguyên.
        var lo = stkTopY(H) + 125, hi = top - 100;
        for (var i = 0; i < F.drift.length; i++) {
            var d = F.drift[i];
            stkDrift(this._ui, W * d[0], lo + (hi - lo) * d[1], d[2], d[3], 2);
        }
    },

    /**
     * TRANG SKINS — thẻ lớn (đỉnh cách mép trên 62, đáy chui dưới thanh tab), tiêu đề cỡ 42 tâm dưới đỉnh thẻ
     * 56, lưới 4 cột ô 105 x 124 từ đỉnh thẻ +88, bước 131 (hàng) / 115 (cột) — đo theo đỉnh thẻ của mockup (anh
     * 05/11: tiêu đề cũ 40 / lưới 73 "chạm vào trần" viền kem). Màn thấp thì co CẢ lưới đều tay cho lọt trên thanh tab.
     */
    _pageSkins: function (top) {
        var W = this._W;
        var cardTop = top - 62, cardBot = 60;
        var F = STK_FX;
        var card = STKAssets.slice3V('card', 472, cardTop - cardBot);
        card.setPosition(W / 2, (cardTop + cardBot) / 2);
        this._ui.addChild(card, 0);
        this._in(card, 0, null, F.cardFrom);

        var title = STKAssets.txt('SKIN SHOP', 42, STK_INK);
        title.setPosition(W / 2, cardTop - 56);
        this._ui.addChild(title, 2);
        this._in(title, F.pageTitle);

        var skins = STKProfile.SKINS;
        var COLS = 4, CW = 105, CH = 124, PX = 115, PY = 131;
        var rows = Math.ceil(skins.length / COLS);
        var gridTop = cardTop - 88;
        var need = (rows - 1) * PY + CH, avail = gridTop - 108;
        var k = Math.min(1, avail / need);
        var left = W / 2 - ((COLS - 1) * PX + CW) * k / 2;
        for (var i = 0; i < skins.length; i++) {
            var r = Math.floor(i / COLS), c = i % COLS;
            // ô bung GỢN CHÉO từ góc trên-trái: cùng (hàng + cột) thì cùng nhịp
            this._skinCell(skins[i], left + c * PX * k, gridTop - r * PY * k, k, F.cell0 + (r + c) * F.cellStep);
        }
    },

    /**
     * Một ô skin, góc TRÊN-TRÁI ở (x, y), co đều k. Toạ độ trong ô đo trên mockup (ô 105 x 124). Node ô đặt ở TÂM ô
     * (con lùi về góc trên-trái qua `inner`) để ô bung quanh tâm; hình cuối y hệt bản cũ. `delay` = lượt bung.
     */
    _skinCell: function (sk, x, y, k, delay) {
        var owned = STKProfile.owns(sk.id);
        var sel = (STKProfile.selected() === sk.id);
        var afford = STKProfile.coins() >= sk.cost;
        var CW = 105, CH = 124;

        var wrap = new cc.Node();
        wrap.setPosition(x + CW * k / 2, y - CH * k / 2);
        wrap.setScale(k);
        this._ui.addChild(wrap, 1);
        var cell = new cc.Node();
        cell.setPosition(-CW / 2, CH / 2);
        wrap.addChild(cell, 0);

        var tile = STKAssets.sp(sel ? 'c_sel' : 'c_tile');
        var ts = tile.getContentSize();
        tile.setScale(CW / ts.width, CH / ts.height);
        tile.setPosition(CW / 2, -CH / 2);
        cell.addChild(tile, 0);

        var th = STKAssets.spFit('th_' + sk.id, 64, 63);
        th.setPosition(CW / 2, -42);
        cell.addChild(th, 1);

        var nm = STKAssets.txt(sk.name, sk.name.length > 10 ? 13 : 15, STK_INK);
        nm.setPosition(CW / 2, -85);
        cell.addChild(nm, 2);

        var pill = STKAssets.sp(sel ? 'p_use' : 'p_price');
        var ps = pill.getContentSize();
        pill.setScale(85 / ps.width, 22 / ps.height);
        pill.setPosition(CW / 2, -105);
        cell.addChild(pill, 1);
        var ok = null;
        if (sel) {
            var t1 = STKAssets.txt('IN USE', 13, [255, 255, 255]);
            t1.setPosition(CW / 2, -105);
            cell.addChild(t1, 2);
            ok = STKAssets.spW('ok', 22);
            ok.setPosition(CW - 9, -9);
            cell.addChild(ok, 3);
        } else if (owned) {
            var t2 = STKAssets.txt('TAP TO USE', 12, STK_PINK);
            t2.setPosition(CW / 2, -105);
            cell.addChild(t2, 2);
        } else {
            var ch = STKAssets.makeIcon('cherry', 14);
            ch.setPosition(CW / 2 - 22, -105);
            cell.addChild(ch, 2);
            var t3 = STKAssets.txt('' + sk.cost, 13, afford ? STK_INK : [200, 70, 80]);
            t3.setAnchorPoint(cc.p(0, 0.5));
            t3.setPosition(CW / 2 - 12, -105);
            cell.addChild(t3, 2);
            var lk = STKAssets.spH('lock', 20);
            lk.setPosition(CW - 14, -15);
            cell.addChild(lk, 3);
        }
        this._hit.push({ x: x, y: y - CH * k, w: CW * k, h: CH * k, act: 'pick:' + sk.id });

        // Ô ĐANG DÙNG sống: dấu tích thở nhẹ + thỉnh thoảng một hạt lấp lánh trên miếng bánh.
        var selLoop = sel ? function () {
            stkPulse(ok, 0, 1.12, 1.6);
            _stkTwinkles(cell, [[CW / 2 + 26, -24, 16, 0.3, 2.4]], 4);
        } : null;
        if (sel && this._popSkin === sk.id) {
            // vừa chọn / vừa mua: ô nảy + bung hạt (làm mới tại chỗ, không chạy lại cả lưới)
            stkPopIn(wrap, 0, 0.85, selLoop, 1.1);
            stkSparkBurst(this._ui, x + CW * k / 2, y - CH * k / 2, 6, 62 * k, 22, 0.05, 5);
        } else {
            this._in(wrap, delay, selLoop);
        }
    },

    /**
     * TRANG MISSIONS — thẻ 464 x 440 nằm giữa đáy ví và đỉnh thanh tab, tiêu đề cỡ 44 cách đỉnh thẻ 71,
     * ba hàng 432 x 87 từ đỉnh thẻ +113, bước 111. Thiếu chỗ (màn thấp + banner) thì thẻ và bước hàng co.
     */
    _pageMissions: function (top) {
        var W = this._W;
        var ms = STKProfile.missions();
        var hiY = top - STK_WAL.my - 8, loY = 108;
        var CH = Math.min(440, hiY - loY);
        var cy = (hiY + loY) / 2;
        var cardTop = cy + CH / 2;
        var F = STK_FX;
        var card = STKAssets.slice3V('card', 464, CH);
        card.setPosition(W / 2, cy);
        this._ui.addChild(card, 0);
        this._in(card, 0, null, F.cardFrom);

        var title = STKAssets.txt('DAILY MISSIONS', 44, STK_INK);
        title.setPosition(W / 2, cardTop - 71);
        this._ui.addChild(title, 2);
        this._in(title, F.pageTitle);

        var step = Math.min(111, (CH - 113 - 87 - 20) / Math.max(1, ms.length - 1));
        for (var i = 0; i < ms.length; i++) {
            this._missionRow(ms[i], i, W / 2 - 216, cardTop - 113 - i * step, F.row0 + i * F.rowStep);
        }
    },

    /**
     * Một hàng nhiệm vụ, gốc ở góc TRÊN-TRÁI (x, y). Toạ độ đo trên mockup (hàng 432 x 87). Cả hàng là MỘT node `row`
     * (đặt ở 0, 0; con giữ toạ độ cũ) để trượt vào cùng nhau lúc `delay`; thanh tiến độ + số chạy từ 0 khi hàng tới.
     */
    _missionRow: function (m, index, x, y, delay) {
        var RW = 432, RH = 87, F = STK_FX;
        var done = m.prog >= m.target;
        var row = new cc.Node();
        this._ui.addChild(row, 1);
        var bg = STKAssets.slice3H(m.claimed ? 'm_rowdone' : (done ? 'm_rowok' : 'm_row'), RW, RH);
        bg.setPosition(x + RW / 2, y - RH / 2);
        row.addChild(bg, 1);

        // Một dòng nếu lọt 280 (đo THẬT bằng getContentSize), không thì bẻ đôi ở dấu cách gần giữa, cỡ 19.
        var lb = STKAssets.txt(m.label, 20, STK_INK);
        var two = lb.getContentSize().width > 280;
        if (two) {
            lb = STKAssets.txt(_stkWrap2(m.label, 99, 0), 19, STK_INK);
            try { lb.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_LEFT); } catch (e) {}
        }
        lb.setAnchorPoint(cc.p(0, 0.5));
        lb.setPosition(x + 22, y - (two ? 31 : 30));
        row.addChild(lb, 2);

        var barY = y - (two ? 67 : 59), barW = 215, barH = 15;
        var trk = STKAssets.slice3H('track', barW, barH);
        trk.setPosition(x + 22 + barW / 2, barY);
        row.addChild(trk, 2);
        var f = m.target > 0 ? Math.min(1, m.prog / m.target) : 0;
        var arrive = delay + F.rowT * 0.6;        // hàng gần tới chỗ thì thanh + số bắt đầu chạy
        if (f > 0) {
            var fw = Math.max(barH, barW * f);
            // Ruột thanh treo trên node neo MÉP TRÁI (fx) để "chạy từ 0" là kéo dài từ trái sang: scaleX từ cỡ một
            // chấm tròn (barH / fw) lên đúng 1.
            var fx = new cc.Node();
            fx.setPosition(x + 22, barY);
            row.addChild(fx, 3);
            var fill = STKAssets.slice3H(done ? 'fill_g' : 'fill_p', fw, barH);
            fill.setPosition(fw / 2, 0);
            fx.addChild(fill, 0);
            if (this._fx) {
                fx.setScale(barH / fw, 1);
                fx.runAction(cc.sequence(cc.delayTime(arrive),
                                         cc.scaleTo(F.barT, 1, 1).easing(cc.easeOut(2))));
            }
        }
        var cnt = STKAssets.txt(Math.min(m.prog, m.target) + '/' + m.target, 19, STK_INK);
        cnt.setAnchorPoint(cc.p(0, 0.5));
        cnt.setPosition(x + 22 + barW + 11, barY);
        row.addChild(cnt, 2);
        if (this._fx) stkCount(this._counts, cnt, Math.min(m.prog, m.target), arrive, F.barT, '', '/' + m.target);

        var bx = x + RW - 68, by = y - RH / 2;
        if (m.claimed) {
            // nút DONE gom một node tâm (bx, by): vừa nhận xong (_popClaim) thì nảy + bung hạt
            var dn = new cc.Node();
            dn.setPosition(bx, by);
            row.addChild(dn, 2);
            var bd = STKAssets.sp('b_done');
            var ds = bd.getContentSize();
            bd.setScale(112 / ds.width, 57 / ds.height);
            dn.addChild(bd, 0);
            // mockup: dấu tích xanh to (không vòng tròn) bên trái, chữ DONE nâu bên phải
            var ok = STKAssets.spW('chk', 31);
            ok.setPosition(-30, -1);
            dn.addChild(ok, 1);
            var dl = STKAssets.txt('DONE', 22, STK_INK);
            dl.setPosition(18, 0);
            dn.addChild(dl, 1);
            if (this._popClaim === index) {
                stkPopIn(dn, 0, 0.7, null, 1.12);
                stkSparkBurst(row, bx, by, 6, 58, 22, 0.05, 5);
            }
        } else if (done) {
            // nút CLAIM gom một node tâm (bx, by) để mặt nút + chữ THỞ cùng nhau (nút chính của hàng); thỉnh thoảng
            // một hạt lấp lánh ở góc nút
            var cb = new cc.Node();
            cb.setPosition(bx, by);
            row.addChild(cb, 2);
            var bc = STKAssets.sp('b_claim2');
            var bs = bc.getContentSize();
            bc.setScale(118 / bs.width, 62 / bs.height);
            cb.addChild(bc, 0);
            var cl = STKAssets.txt('CLAIM', 25, [255, 255, 255], 2, [40, 140, 60]);
            cl.setPosition(0, 2);
            cb.addChild(cl, 1);
            this._hit.push({ x: bx - 62, y: by - 34, w: 124, h: 68, act: 'claim:' + index });
            stkPulse(cb, this._fx ? delay + F.rowT : 0);
            _stkTwinkles(row, [[bx + 46, by + 18, 18, (this._fx ? delay + F.rowT : 0) + 0.5 + index * 0.6, 2.2]], 4);
        } else {
            var pl = STKAssets.sp('pill');
            var pz = pl.getContentSize();
            pl.setScale(112 / pz.width, 56 / pz.height);
            pl.setPosition(bx, by);
            row.addChild(pl, 2);
            var ch = STKAssets.makeIcon('cherry', 30);
            ch.setPosition(bx - 30, by);
            row.addChild(ch, 3);
            var rw = STKAssets.txt('+' + STKProfile.missionReward(m.type), 25, STK_INK);
            rw.setAnchorPoint(cc.p(0, 0.5));
            rw.setPosition(bx - 12, by);
            row.addChild(rw, 3);
        }

        // cả hàng trượt từ phải vào đúng chỗ, so le theo thứ tự hàng
        if (this._fx) stkSlideIn(row, delay, F.rowDx, 0, F.rowT);
    },

    /**
     * Thanh tab dưới đáy (cao ~92): nền 'nav' kéo đủ bề ngang màn, icon ~46 tâm
     * cách đáy 61,5, chữ cỡ 19 cách đáy 27, vạch hồng 73 x 14 cách đáy 12,7 dưới tab đang mở.
     * DAILY chỉ có mặt khi còn thưởng chưa nhận; ba tab còn lại thì chia đều bề ngang.
     */
    _navBar: function () {
        var W = this._W;
        var bar = STKAssets.sp('nav');
        var bs = bar.getContentSize();
        bar.setScale(W / bs.width, 92 / bs.height);
        bar.setAnchorPoint(cc.p(0.5, 0));
        bar.setPosition(W / 2, 0);
        this._nav.addChild(bar, 0);

        var tabs = [{ act: 'page:shop', page: 'shop', icon: 'i_slice', on: 'i_slice', label: 'SKINS' },
                    { act: 'page:home', page: 'home', icon: 'i_home', on: 'i_home_on', label: 'HOME' },
                    { act: 'page:missions', page: 'missions', icon: 'i_clip', on: 'i_clip_on',
                      label: 'MISSIONS' }];
        if (STKProfile.dailyStatus().canClaim) {
            tabs.push({ act: 'daily', icon: 'i_gift', on: 'i_gift', label: 'DAILY', dot: true });
        }
        // Mở sảnh: cả thanh trồi từ dưới lên (_nav về đúng 0, 0) rồi icon bung so le. Đổi trang: chỉ icon tab vừa mở
        // nảy + vạch hồng dài ra. Ô chạm theo chỗ CUỐI, bấm được ngay.
        var F = STK_FX;
        if (this._fxOpen) {
            this._nav.stopAllActions();
            this._nav.setPosition(0, -F.navRise);
            this._nav.runAction(cc.moveTo(F.navT, cc.p(0, 0)).easing(cc.easeBackOut()));
        }

        var n = tabs.length, cw = W / n;
        for (var i = 0; i < n; i++) {
            var cx = cw * i + cw / 2, on = (tabs[i].page === this._page);
            var ic = STKAssets.spH(on ? tabs[i].on : tabs[i].icon, on ? 48 : 45);
            ic.setPosition(cx, 61.5);
            this._nav.addChild(ic, 2);
            var lb = STKAssets.txt(tabs[i].label, 19, on ? STK_PINK : STK_INK);
            lb.setPosition(cx, 27);
            this._nav.addChild(lb, 2);
            var ul = null;
            if (on) {
                ul = STKAssets.spW('uline', 73);
                ul.setPosition(cx, 12.7);
                this._nav.addChild(ul, 1);
            }
            if (this._fxOpen) {
                stkPopIn(ic, F.navIcon + i * F.navStep);
            } else if (this._fx && on) {
                stkPopIn(ic, 0, 0.7, null, 1.14);
                var uk = ul.getScale();
                ul.setScale(uk * 0.2, uk);
                ul.runAction(cc.scaleTo(F.ulT, uk, uk).easing(cc.easeOut(2)));
            }
            if (tabs[i].dot) {
                var dot = STKAssets.spW('dot', 19.5);
                dot.setPosition(cx + 23, 61.5 + 18.5);
                this._nav.addChild(dot, 3);
                // chấm đỏ đập nhịp; hộp quà thỉnh thoảng lắc (rotateTo tuyệt đối: lặp mãi không trôi góc)
                stkPulse(dot, this._fxOpen ? 0.6 : 0, 1.25, 0.9);
                (function (gift) {
                    gift.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
                        gift.runAction(cc.repeatForever(cc.sequence(
                            cc.rotateTo(0.07, -12), cc.rotateTo(0.08, 10), cc.rotateTo(0.08, -6),
                            cc.rotateTo(0.07, 0), cc.delayTime(2.2))));
                    })));
                })(ic);
            }
            this._hit.push({ x: cw * i, y: 0, w: cw, h: 100, act: tabs[i].act });
        }
    },

    _loadInt: function (key) {
        try { var raw = cc.sys.localStorage.getItem(key); return raw ? (parseInt(raw, 10) || 0) : 0; }
        catch (ex) { return 0; }
    },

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
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    /** Phím back cứng đi qua ĐÚNG _onButton('back') (trang con lùi về home, home mới hỏi thoát). */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._stkPop) { self._stkPop.close(); return; }   // LEAVE GAME? / CHEAT đang mở: back = đóng
                if (cc.director.isPaused()) return;
                self._onButton('back');
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        if (!this._ready) return;
        if (act === 'play') { this._scene.startGame(); return; }
        if (act === 'daily') { this._openDaily(); return; }

        if (act === 'back') {
            if (this._page !== 'home') { this._page = 'home'; this._buildUI('page'); return; }
            stkLeavePopup(this);
            return;
        }
        if (act === 'cheat') { stkCheatPanel(this); return; }

        if (act.indexOf('page:') === 0) {
            var p = act.slice(5);
            if (p === this._page) return;
            this._page = p;
            this._buildUI('page');
            return;
        }

        // Chọn skin đã có ngay trong trang; skin chưa có thì HỎI MUA (đủ anh đào) hoặc BÁO THIẾU (anh 05/11) — mua
        // nhầm 50000 anh đào bằng một cú chạm là mất trắng. Đổi skin là đổi luôn cột bánh nền (vị của ván SẮP chơi).
        if (act.indexOf('pick:') === 0) {
            var id = act.slice(5), self = this;
            if (!STKProfile.owns(id)) {
                stkBuyPopup(this, STKProfile.skinDef(id), function () { self._buySkin(id); });
                return;
            }
            STKProfile.selectSkin(id);
            this._rebuildBase();
            this._popSkin = id;          // ô vừa chọn nảy + bung hạt (_skinCell)
            this._buildUI();
            return;
        }

        // Nhận nhiệm vụ: anh đào bay từ chính nút CLAIM về ví ở góc phải trên.
        if (act.indexOf('claim:') === 0) {
            var idx = parseInt(act.slice(6), 10);
            var from = this._hitOf(act);
            var got = STKProfile.claimMission(idx);
            if (got > 0) {
                Analytics.logEvent('stk_mission_claim', 'count');
                StackSoundEngine.playBest();
                this._popClaim = idx;    // nút DONE vừa đổi nảy + bung hạt (_missionRow)
                this._payout(got, from.x, from.y);
            } else {
                this._buildUI();
            }
            return;
        }
    },

    /** BUY ở popup hỏi mua: trừ anh đào, dùng luôn skin mới, ví chạy số xuống. */
    _buySkin: function (id) {
        if (!STKProfile.buySkin(id)) { this._buildUI(); return; }
        STKProfile.selectSkin(id);
        STKProfile.missionProgress('buy', 1, 'add');
        Analytics.logEvent('stk_buy_skin', 'count');
        StackSoundEngine.playBest();
        this._rebuildBase();
        this._rolling = true;
        this._popSkin = id;
        this._buildUI();
        this._rolling = false;
        if (this._wallet) this._wallet.stkRollTo(STKProfile.coins());
    },

    /** Tâm của ô chạm mang đúng act này. Dùng làm điểm xuất phát cho đàn anh đào. */
    _hitOf: function (act) {
        for (var i = 0; i < this._hit.length; i++) {
            var b = this._hit[i];
            if (b.act === act) return cc.p(b.x + b.w / 2, b.y + b.h / 2);
        }
        return cc.p(this._W / 2, this._H / 2);
    },

    _openDaily: function () {
        var self = this;
        this.addChild(new StackDaily(function (got, fx, fy) {
            if (got > 0) self._payout(got, fx || self._W / 2, fy || self._H / 2);
            else self._buildUI();
        }), 200);
    },

    /**
     * Nhận thưởng: anh đào bay từ chỗ vừa bấm về ví, số trong ví chạy dần lên khi quả ĐẦU TIÊN chạm ví.
     * _rolling bật lên trước khi dựng lại giao diện để nhãn ví giữ nguyên số CŨ.
     */
    _payout: function (amount, fromX, fromY) {
        this._rolling = true;
        this._buildUI();
        this._rolling = false;
        if (!this._wallet) return;

        this._rollPending = STKProfile.coins();

        var self = this, t = this._wallet.stkTarget();
        var flew = _stkFlyCoins(this._fly, fromX, fromY,
                                Math.max(4, Math.min(10, Math.round(amount / 12))),
                                t.x, t.y, function () { self._coinLand(); });
        if (!flew) {
            this._wallet.stkRollTo(this._rollPending);
            this._rollPending = null;
        }
    },

    _coinLand: function () {
        StackSoundEngine.playCoin();
        if (this._rollPending !== null && this._rollPending !== undefined) {
            this._wallet.stkRollTo(this._rollPending);
            this._rollPending = null;
        }
        this._wallet.stkLand();
    },

    update: function (dt) {
        this._age += dt;
        if (this._wallet) this._wallet.stkTick(dt);
        stkTickCounts(this._counts, dt);
    },

    /**
     * BANNER Ở SẢNH: sảnh cần tin báo CHIỀU CAO (quảng cáo về sau khi mở màn 1-3 giây). Thẻ ví phải VỨT ĐI
     * dựng lại chứ không dời chỗ — homeX/homeY của nó nằm trong closure.
     */
    onEnter: function () {
        this._super();
        StackSoundEngine.music(0.38);
        var self = this;
        CasualAds.attachBanner(this, 'StackLobby', function (h) {
            if (self._lobbyBannerH === h) return;
            self._lobbyBannerH = h;
            if (!self._ready) return;
            if (self._wallet) { self._wallet.removeFromParent(); self._wallet = null; }
            // banner về khi hoạt cảnh vào còn chạy (cùng khung lúc mở, hoặc < 0,9 s) thì chạy lại từ đầu cho trọn;
            // về muộn hơn thì dựng lại đứng yên
            self._buildUI(self._fxLive());
        });
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._super();
    }
});


/**
 * POPUP ĐIỂM DANH — thẻ 418 x 362 giữa vùng không bị banner che, nơ "DAILY CHECK-IN" vắt ngang mép trên,
 * nút X góc phải. Lưới 4 + 3 ô 96 x 111 (ô DAY 7 rộng gấp đôi, có bánh kem), nút CLAIM 299 x 74 cách đỉnh
 * thẻ 320. Còn quảng cáo thưởng thì tách hai nút: CLAIM (xanh) và x2 (hồng, icon video).
 *
 * Hoạt cảnh (anh 05/11, STK_FX): lớp mờ hiện dần, KHỐI (khung + nơ + X + nút) bung cùng nhau, rồi 7 ô ngày nảy lên
 * lần lượt; ô HÔM NAY sáng nhịp + vệt sáng quét + anh đào nảy, số thưởng chạy từ 0; nút chính (x2 nếu có, không thì
 * CLAIM) thở. Đóng: khối rút + mờ rồi mới gỡ và trả thưởng (anh đào bay từ nút). KHÔNG cc.director.pause().
 */
var StackDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._claimed = false;
        this._counts = [];
        this._root = new cc.Node();
        this.addChild(this._root, 1);
        this._build();
        this._initTouch();
        this.scheduleUpdate();
        return true;
    },

    update: function (dt) {
        stkTickCounts(this._counts, dt);
    },

    _build: function () {
        var W = this._W, H = this._H, F = STK_FX;
        this._root.removeAllChildren();
        this._hit = [];
        this._counts = [];

        var dim = STKAssets.makeQuad(W, H);
        dim.setAnchorPoint(cc.p(0, 0));
        dim.setColor(cc.color(40, 10, 30));
        dim.setOpacity(150);
        this._root.addChild(dim, 0);
        this._dim = dim;

        var st = STKProfile.dailyStatus();
        var rewards = STKProfile.dailyRewards();

        var PW = 418, PH = 362;
        var cy = Math.round(_stkTop(H) / 2), pt = cy + PH / 2, cx = W / 2;

        // KHỐI popup: node ở TÂM khung (cx, cy) để bung quanh tâm; `body` lùi về gốc màn nên mọi con giữ đúng toạ độ
        // màn của bản cũ (hình cuối y hệt). Khung, nơ, nút X và nút nhận là con của khối — bung CÙNG nhau.
        var box = new cc.Node();
        box.setPosition(cx, cy);
        this._root.addChild(box, 1);
        var body = new cc.Node();
        body.setPosition(-cx, -cy);
        box.addChild(body, 0);
        this._box = box;
        this._body = body;

        var pop = STKAssets.slice3V('pop', PW, PH);
        pop.setPosition(cx, cy);
        body.addChild(pop, 1);

        var rib = STKAssets.spW('ribbon2', 300);
        rib.setPosition(cx, pt + 15 - 18);
        body.addChild(rib, 3);
        var tt = STKAssets.txt('DAILY CHECK-IN', 28, [255, 255, 255], 2, [196, 40, 86]);
        tt.setPosition(cx, pt + 15 - 12);
        body.addChild(tt, 4);

        var cl = STKAssets.spW('close', 42);
        cl.setPosition(cx + PW / 2 - 23, pt - 24);
        body.addChild(cl, 4);
        this._hit.push({ x: cx + PW / 2 - 23 - 30, y: pt - 24 - 30, w: 60, h: 60, act: 'close' });

        var TW = 96, TH = 111, GAP = 5;
        var left = cx - (4 * TW + 3 * GAP) / 2;
        for (var i = 0; i < rewards.length; i++) {
            var r = (i < 4) ? 0 : 1, c = (i < 4) ? i : i - 4;
            var tx = left + c * (TW + GAP), ty = pt - 48 - r * (TH + 6);
            var wide = (i === rewards.length - 1);
            this._cell(i + 1, rewards[i], tx, ty, wide ? TW * 2 + GAP : TW, TH, st, wide, F.day0 + i * F.dayStep);
        }

        var by = pt - 320, main = null;
        if (!st.canClaim) {
            this._btn('b_claim', cx, by, 299, 74, 'CLOSE', 'close', false);
        } else if (MyGameAds.getInstance().isRewardedForRewardReady()) {
            var reward = st.reward;
            this._btn('b_green', cx - 99, by, 190, 72, 'CLAIM +' + reward, 'claim1', false);
            main = this._btn('b_pink', cx + 99, by, 190, 72, 'x2  +' + (reward * 2), 'claim2', true);
        } else {
            main = this._btn('b_claim', cx, by, 299, 74, 'CLAIM +' + st.reward, 'claim1', false, true);
        }
        if (main) stkPulse(main, F.popMain);

        stkBoxIn(box, dim);
    },

    /**
     * Một ô ngày, gốc ở góc TRÊN-TRÁI. Đã nhận = xám + dấu tích, hôm nay = ô hồng sáng. Cả ô gom MỘT node ở tâm ô (con
     * lùi về gốc màn, toạ độ y hệt bản cũ) để nảy lên quanh tâm lúc `delay`.
     */
    _cell: function (day, reward, x, y, w, h, st, wide, delay) {
        var F = STK_FX, self = this;
        var passed = day < st.day || (day === st.day && !st.canClaim);
        var today = (day === st.day) && st.canClaim;
        var g = new cc.Node();
        g.setPosition(x + w / 2, y - h / 2);
        this._body.addChild(g, 2);
        var root = new cc.Node();
        root.setPosition(-(x + w / 2), -(y - h / 2));
        g.addChild(root, 0);

        var name = wide ? 't_wide' : (passed ? 't_got' : (today ? 't_now' : 't_day'));
        var tile = STKAssets.sp(name);
        var ts = tile.getContentSize();
        tile.setScale(w / ts.width, h / ts.height);
        tile.setPosition(x + w / 2, y - h / 2);
        root.addChild(tile, 2);
        if (wide && passed) tile.setColor(cc.color(200, 196, 196));

        var ic, am;
        if (wide) {
            var cake = STKAssets.spFit('cake7', 92, 86);
            cake.setPosition(x + 52, y - h / 2 - 4);
            root.addChild(cake, 3);
            var d7 = STKAssets.txt('DAY ' + day, 18, STK_INK);
            d7.setPosition(x + w - 52, y - 18);
            root.addChild(d7, 3);
            ic = STKAssets.makeIcon('cherry', 44);
            ic.setPosition(x + w - 52, y - 56);
            root.addChild(ic, 3);
            am = STKAssets.txt('' + reward, 22, STK_INK);
            am.setPosition(x + w - 52, y - 92);
            root.addChild(am, 3);
        } else {
            var dl = STKAssets.txt('DAY ' + day, 18, STK_INK);
            dl.setPosition(x + w / 2, y - 18);
            root.addChild(dl, 3);
            ic = STKAssets.makeIcon('cherry', 44);
            ic.setPosition(x + w / 2, y - 56);
            root.addChild(ic, 3);
            am = STKAssets.txt('' + reward, 22, STK_INK);
            am.setPosition(x + w / 2, y - 92);
            root.addChild(am, 3);
        }
        if (passed) {
            var ok = STKAssets.spW('ok', 24);
            ok.setPosition(x + w / 2 + 28, y - 48);
            root.addChild(ok, 4);
        }

        stkPopIn(g, delay, null, today ? function () { self._todayFx(root, name, tile, ic, x, y, w, h); } : null);
        if (today) stkCount(this._counts, am, reward, delay, F.countT);
    },

    /**
     * Ô HÔM NAY sống: bản sao ô hoà màu CỘNG sáng lên tắt xuống theo nhịp; một vệt sáng (quầng lglow ép thành dải dọc,
     * nghiêng 14°, cao 0,86 ô nên không lòi khỏi ô) quét ngang rồi nghỉ; quả anh đào thỉnh thoảng nảy; hai hạt lấp lánh.
     * Atlas không có mảnh "vệt sáng" riêng — lglow ép dải là mảnh có sẵn gần nhất (không vẽ bằng code).
     */
    _todayFx: function (root, name, tile, ic, x, y, w, h) {
        var F = STK_FX, cy = y - h / 2;
        var glow = STKAssets.sp(name);
        glow.setScale(tile.getScaleX(), tile.getScaleY());
        glow.setPosition(x + w / 2, cy);
        glow.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        glow.setOpacity(0);
        root.addChild(glow, 2);
        glow.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(F.nowGlowT / 2, F.nowGlow).easing(cc.easeSineInOut()),
            cc.fadeTo(F.nowGlowT / 2, 0).easing(cc.easeSineInOut()))));

        var sh = STKAssets.sp('lglow'), ss = sh.getContentSize();
        if (ss.width > 0 && ss.height > 0) sh.setScale(24 / ss.width, h * 0.86 / ss.height);
        sh.setRotation(14);
        sh.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sh.setOpacity(0);
        var x0 = x + 16, x1 = x + w - 16;
        sh.setPosition(x0, cy);
        root.addChild(sh, 2);
        sh.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(function () { sh.setPosition(x0, cy); }),
            cc.spawn(cc.moveTo(F.sheenT, cc.p(x1, cy)).easing(cc.easeSineInOut()),
                     cc.sequence(cc.fadeTo(F.sheenT * 0.3, 200), cc.delayTime(F.sheenT * 0.4),
                                 cc.fadeTo(F.sheenT * 0.3, 0))),
            cc.delayTime(F.sheenRest))));

        if (ic) {
            var ix = ic.getPositionX(), iy = ic.getPositionY();
            ic.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(0.9),
                cc.moveTo(0.16, cc.p(ix, iy + 9)).easing(cc.easeOut(2)),
                cc.moveTo(0.28, cc.p(ix, iy)).easing(cc.easeBounceOut()))));
        }
        _stkTwinkles(root, [[x + w - 18, y - 30, 18, 0.2, 1.6], [x + 18, y - 74, 14, 1.1, 1.9]], 5);
    },

    /**
     * Nút ảnh `name` tâm (x, y) khổ w x h; `withAd` thêm icon video trước chữ, `withCherry` thêm anh đào. Mặt nút + icon
     * + chữ gom MỘT node tâm nút (trả về) để thở cùng nhau.
     */
    _btn: function (name, x, y, w, h, label, act, withAd, withCherry) {
        var g = new cc.Node();
        g.setPosition(x, y);
        this._body.addChild(g, 3);
        var b = STKAssets.sp(name);
        var bs = b.getContentSize();
        b.setScale(w / bs.width, h / bs.height);
        g.addChild(b, 0);
        this._hit.push({ x: x - w / 2, y: y - h / 2, w: w, h: h, act: act });

        var size = (w > 250) ? 33 : 24;
        var outC = (name === 'b_pink') ? [196, 40, 86] : [40, 140, 60];
        var t = STKAssets.txt(label, size, [255, 255, 255], 2, outC);
        var tw = t.getContentSize().width;
        if (!(tw > 0)) tw = Math.round(label.length * size * 0.6);
        var iw = 0, icon = null;
        if (withAd) { icon = STKAssets.spW('video', 34); iw = 34 + 8; }
        else if (withCherry) { icon = STKAssets.makeIcon('cherry', 40); iw = 40 + 8; }
        var l0 = -(iw + tw) / 2;
        if (icon) {
            icon.setPosition(l0 + (iw - 8) / 2, 2);
            g.addChild(icon, 1);
        }
        t.setAnchorPoint(cc.p(0, 0.5));
        t.setPosition(l0 + iw, 3);
        g.addChild(t, 1);
        return g;
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Chặn cứng: _finish() gỡ chính listener này giữa lúc nó đang chạy, cocos chỉ nuốt chạm khi
                // listener còn _isRegistered — thiếu dòng này là cú bấm xuyên xuống nút của sảnh.
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._claimed) return true;
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act, b); return true; }
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Phím back = nút X; nuốt sự kiện để không rơi xuống sảnh.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, event) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (event && event.stopPropagation) event.stopPropagation();
                if (!self._claimed) self._onButton('close');
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act, hit) {
        var self = this;
        var fx = hit ? hit.x + hit.w / 2 : this._W / 2, fy = hit ? hit.y + hit.h / 2 : this._H / 2;
        if (act === 'close') { this._finish(0); return; }
        if (act === 'claim1') {
            var got = STKProfile.claimDaily(false);
            Analytics.logEvent('stk_daily_claim', 'count');
            this._finish(got, fx, fy);
            return;
        }
        this._claimed = true;
        var settled = false, rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể
        // chưa về (#535).
        var settle = function () {
            if (settled) return; settled = true;
            CasualAds.afterAd(function () {
                if (rewarded) {
                    var got2 = STKProfile.claimDaily(true);
                    Analytics.logEvent('stk_daily_claim_x2', 'count');
                    self._finish(got2, fx, fy);
                } else { self._claimed = false; }
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) this._claimed = false;
    },

    /**
     * `got` là số anh đào vừa nhận, (fx, fy) chỗ nút vừa bấm — sảnh cho anh đào bay từ đó về ví. Khối RÚT + mờ (0,12 s)
     * rồi mới gỡ và gọi sảnh; listener chạm giữ tới lúc gỡ (_claimed đã bật: đang rút vẫn nuốt chạm, không lọt xuống
     * "chạm đâu cũng chơi" của sảnh).
     */
    _finish: function (got, fx, fy) {
        if (this._closing) return;
        this._closing = true;
        this._claimed = true;
        if (this._keyListener) { cc.eventManager.removeListener(this._keyListener); this._keyListener = null; }
        var self = this;
        stkBoxOut(this._box, this._dim, function () {
            if (self._listener) { cc.eventManager.removeListener(self._listener); self._listener = null; }
            self.removeFromParent();
            self._onDone(got || 0, fx, fy);
        });
    }
});


/**
 * POPUP HỒI SINH tự dựng (mockup bánh): khung rpop 358 x 356 giữa màn, miếng bánh dâu + trái tim, hai dòng
 * "WATCH A VIDEO TO / SAVE YOUR TOWER" (cách đỉnh khung 195 / 230), nút WATCH xanh 158 x 66 (icon video) và
 * GIVE UP hồng 140 x 66, tâm cách đỉnh khung 297.
 *
 * Không đi qua CasualAds.gameOver (popup dùng chung nằm trong APK) — ván gọi thẳng hai nhánh phía sau của
 * CasualAds, xem StackGameLayer._askRevive. KHÔNG cc.director.pause(): CasualAds canh giờ quảng cáo bằng
 * setTimeout treo trên scheduler. Cửa sổ ĐIẾC 500 ms nuốt cú chạm thừa lúc người chơi đang thả khối.
 */
function stkRevivePopup(layer, onYes, onNo) {
    var W = layer._W, H = layer._H, F = STK_FX;

    var popup = new cc.Node();
    layer.addChild(popup, 200);

    var dim = STKAssets.makeQuad(W, H);
    dim.setAnchorPoint(cc.p(0, 0));
    dim.setColor(cc.color(40, 10, 30));
    dim.setOpacity(150);
    popup.addChild(dim, 0);

    // Node hộp đặt ở TÂM màn, con vẽ theo toạ độ địa phương — để phóng bật ra quanh tâm.
    var box = new cc.Node();
    box.setPosition(W / 2, H / 2);
    popup.addChild(box, 1);

    var bg = STKAssets.spW('rpop', 358);
    var top = bg.getContentSize().height * bg.getScale() / 2;
    box.addChild(bg, 0);

    // Hoạt cảnh (anh 05/11): quầng ấm SAU miếng bánh hiện dần rồi thở sáng (cùng họ LEAVE / BUY), miếng bánh nảy lên,
    // trái tim bung rồi đập như cũ, ba hạt lấp lánh quanh bánh; nút WATCH thở. Chữ + nút bung cùng khối.
    var glow = STKAssets.spW('lglow', 170);
    glow.setPosition(-8, top - 109);
    glow.setOpacity(0);
    box.addChild(glow, 0);
    var gk = glow.getScale();
    glow.runAction(cc.sequence(cc.delayTime(F.popBody), cc.fadeTo(0.2, 190), cc.callFunc(function () {
        glow.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.fadeTo(0.9, 240), cc.scaleTo(0.9, gk * 1.08)).easing(cc.easeSineInOut()),
            cc.spawn(cc.fadeTo(0.9, 160), cc.scaleTo(0.9, gk)).easing(cc.easeSineInOut()))));
    })));

    var cake = STKAssets.spFit('rcake', 110, 145);
    cake.setPosition(-8, top - 109);
    box.addChild(cake, 1);
    stkPopIn(cake, F.popBody, 0.5, null, 1.1);
    var heart = STKAssets.spW('heart', 40);
    heart.setPosition(79, top - 69);
    box.addChild(heart, 1);
    stkPopIn(heart, F.popBody + 2 * F.popStep, 0.3, function () {
        heart.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.45, heart.getScale() * 1.12).easing(cc.easeSineInOut()),
            cc.scaleTo(0.45, heart.getScale()).easing(cc.easeSineInOut()))));
    }, 1.25);
    _stkTwinkles(box, [[-74, top - 52, 18, 0.35, 1.2], [56, top - 150, 15, 0.8, 1.4], [-70, top - 160, 13, 1.25, 1.3]]);

    var l1 = STKAssets.txt('WATCH A VIDEO TO', 30, STK_INK);
    l1.setPosition(0, top - 195);
    box.addChild(l1, 2);
    var l2 = STKAssets.txt('SAVE YOUR TOWER', 30, STK_INK);
    l2.setPosition(0, top - 230);
    box.addChild(l2, 2);

    var by = top - 297;
    var yesX = -77, noX = 86, YW = 158, NW = 140, BH = 66;
    // nút WATCH (nút chính): mặt + icon + chữ gom MỘT node tâm nút để thở cùng nhau
    var yg = new cc.Node();
    yg.setPosition(yesX, by);
    box.addChild(yg, 1);
    var yb = STKAssets.sp('b_green');
    var ys = yb.getContentSize();
    yb.setScale(YW / ys.width, BH / ys.height);
    yg.addChild(yb, 0);
    var nb = STKAssets.sp('b_pink');
    var ns = nb.getContentSize();
    nb.setScale(NW / ns.width, BH / ns.height);
    nb.setPosition(noX, by);
    box.addChild(nb, 1);

    // Cụm [icon video][WATCH] canh giữa THEO CẢ CỤM trong nút xanh.
    var yt = STKAssets.txt('WATCH', 24, [255, 255, 255], 2, [40, 140, 60]);
    var tw = yt.getContentSize().width;
    if (!(tw > 0)) tw = Math.round(5 * 24 * 0.6);
    var IW = 32, IG = 7, l0 = -(IW + IG + tw) / 2;
    yt.setAnchorPoint(cc.p(0, 0.5));
    yt.setPosition(l0 + IW + IG, 3);
    yg.addChild(yt, 1);
    try {
        var vi = STKAssets.spW('video', IW);
        vi.setPosition(l0 + IW / 2, 2);
        yg.addChild(vi, 1);
    } catch (ex) { /* thiếu ảnh thì còn chữ, nút vẫn bấm được */ }
    stkPulse(yg, F.popMain);

    var gt = STKAssets.txt('GIVE UP', 22, [150, 26, 58]);
    gt.setPosition(noX, by + 3);
    box.addChild(gt, 2);

    stkBoxIn(box, dim);

    // Vùng chạm theo toạ độ MÀN (box ở tâm màn, tỉ lệ 1 sau khi bật xong).
    var hit = [
        { x: W / 2 + yesX - YW / 2, y: H / 2 + by - BH / 2, w: YW, h: BH, yes: true },
        { x: W / 2 + noX - NW / 2,  y: H / 2 + by - BH / 2, w: NW, h: BH, yes: false }
    ];

    var answered = false;
    var listener = null;
    var born = Date.now();

    // Trả lời: khối RÚT + mờ (0,12 s) rồi mới gỡ và gọi tiếp (CasualAds._playRevive / kết ván). Listener GIỮ tới lúc
    // gỡ: đang rút vẫn nuốt chạm (`answered` chặn trả lời hai lần).
    function close(yes) {
        if (answered) return;
        if (Date.now() - born < 500) return;
        answered = true;
        stkBoxOut(box, dim, function () {
            if (listener) { cc.eventManager.removeListener(listener); listener = null; }
            popup.removeFromParent();
            if (yes) { if (onYes) onYes(); } else if (onNo) onNo();
        });
    }

    listener = cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            // stopPropagation: popup gỡ listener của chính nó giữa lúc listener đang chạy, không chặn cứng là
            // cú bấm xuyên xuống vùng "chạm đâu cũng chơi" của bàn chơi.
            if (event && event.stopPropagation) event.stopPropagation();
            if (answered) return true;
            var loc = touch.getLocation();
            for (var i = 0; i < hit.length; i++) {
                var b = hit[i];
                if (loc.x >= b.x && loc.x <= b.x + b.w &&
                    loc.y >= b.y && loc.y <= b.y + b.h) { close(b.yes); return true; }
            }
            return true;
        }
    });
    cc.eventManager.addListener(listener, popup);
}

/**
 * KHUNG POPUP SẢNH của LEAVE GAME? và CHEAT (anh 05/11): lớp mờ tối dần vào + khối `box` tâm màn bung 0,55 -> 1,04 -> 1
 * như popup hồi sinh (khung, chữ, nút bung CÙNG nhau); khung = rpop (khung kem viền kem dâu của mockup) co w x h.
 *
 * KHÔNG cc.director.pause() như _showExitPopup dùng chung: popup chỉ mở ở sảnh (ván về thẳng sảnh, không hỏi), pause
 * là đứng luôn ánh đèn lấp lánh của tiệm bánh và bộ lặp nhạc (setInterval treo trên scheduler). Chạm xuống sảnh bị
 * nuốt hết bởi listener của popup.
 *
 * btns: [{ x, y, w, h, face: 'b_pink' | 'b_green', text, size, cb, main, pop }] toạ độ trong box (tâm nút). cb(handle,
 * node) — node là mặt nút (để nảy). Mặt nút + chữ gom MỘT node tâm nút: `main` = nút chính, thở từ STK_FX.popMain;
 * `pop` = lượt bung riêng (giây) khi các nút là nội dung chính (bảng CHEAT). Chạm ngoài khung hoặc phím back = close().
 * Đóng: khối rút + mờ (STK_FX.outT) rồi mới gỡ; listener và layer._stkPop GIỮ tới lúc gỡ (đang rút vẫn nuốt chạm, bấm
 * back lần nữa không mở chồng popup mới). Trả handle { box, top, close(after) }, gắn vào layer._stkPop khi đang mở.
 */
function _stkPopBox(layer, w, h, btns, onClose) {
    var W = layer._W, H = layer._H, top = h / 2, F = STK_FX;

    var popup = new cc.Node();
    layer.addChild(popup, 210);

    var dim = STKAssets.makeQuad(W, H);
    dim.setAnchorPoint(cc.p(0, 0));
    dim.setColor(cc.color(40, 10, 30));
    popup.addChild(dim, 0);

    var box = new cc.Node();
    box.setPosition(W / 2, H / 2);
    popup.addChild(box, 1);

    var bg = STKAssets.sp('rpop'), bs = bg.getContentSize();
    bg.setScale(w / bs.width, h / bs.height);
    box.addChild(bg, 0);

    var faces = [];
    for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        var bw = new cc.Node();
        bw.setPosition(b.x, b.y);
        box.addChild(bw, 5);
        var f = STKAssets.sp(b.face), fs = f.getContentSize();
        f.setScale(b.w / fs.width, b.h / fs.height);
        bw.addChild(f, 0);
        var green = b.face === 'b_green';
        var t = green ? STKAssets.txt(b.text, b.size, [255, 255, 255], 2, [40, 140, 60])
                      : STKAssets.txt(b.text, b.size, STK_INK);
        t.setPosition(0, 3);
        bw.addChild(t, 1);
        faces.push(f);
        if (b.pop !== undefined) stkPopIn(bw, b.pop);
        if (b.main) stkPulse(bw, F.popMain);
    }

    stkBoxIn(box, dim);

    var listener = null, closed = false;
    var handle = {
        box: box,
        top: top,
        close: function (after) {
            if (closed) return;
            closed = true;
            stkBoxOut(box, dim, function () {
                if (listener) { cc.eventManager.removeListener(listener); listener = null; }
                if (layer._stkPop === handle) layer._stkPop = null;
                popup.removeFromParent();
                var fn = after || onClose;
                if (fn) fn();
            });
        }
    };

    listener = cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            if (event && event.stopPropagation) event.stopPropagation();
            if (closed) return true;
            var loc = touch.getLocation(), lx = loc.x - W / 2, ly = loc.y - H / 2;
            for (var i = 0; i < btns.length; i++) {
                var b = btns[i];
                if (Math.abs(lx - b.x) <= b.w / 2 && Math.abs(ly - b.y) <= b.h / 2) {
                    var f = faces[i], sx = f.getScaleX(), sy = f.getScaleY();
                    f.stopAllActions();
                    f.setScale(sx * 0.92, sy * 0.92);
                    f.runAction(cc.scaleTo(0.14, sx, sy).easing(cc.easeBackOut()));
                    b.cb(handle, f);
                    return true;
                }
            }
            if (Math.abs(lx) > w / 2 || Math.abs(ly) > h / 2) handle.close();
            return true;
        }
    });
    cc.eventManager.addListener(listener, popup);
    layer._stkPop = handle;
    return handle;
}

/**
 * LEAVE GAME? (anh 05/11 "popup leave game vẫn đang dùng gui cũ"; mockup gen/stk_m_leave.png): khung rpop 358 x 356,
 * tiệm bánh mở cửa (lshop 192, tâm cách đỉnh 104) có quầng đèn ấm SAU tiệm thở sáng và 4 hạt lấp lánh quanh mái,
 * "LEAVE GAME?" 40 (đỉnh - 202), "BACK TO THE GAME LIST" 19 (đỉnh - 236), YES hồng / NO xanh 148 x 63 tâm cách đỉnh 294.
 * YES về danh sách game (như _showExitPopup), NO / chạm ngoài / back = đóng.
 * Hoạt cảnh (anh 05/11): tiệm bánh nảy lên sau khối + loé một chùm hạt lấp lánh quanh tiệm; NO (ở lại) là nút chính, thở.
 */
function stkLeavePopup(layer) {
    if (layer._stkPop) return;
    var TOP = 178, BY = TOP - 294, F = STK_FX;
    var h = _stkPopBox(layer, 358, 356, [
        { x: -78, y: BY, w: 148, h: 63, face: 'b_pink', text: 'YES', size: 30, cb: function () {
            GameUtils.backToMainScene();
        } },
        { x: 80, y: BY, w: 148, h: 63, face: 'b_green', text: 'NO', size: 30, main: true,
          cb: function (p) { p.close(); } }
    ]);
    var box = h.box;

    var glow = STKAssets.spW('lglow', 250);
    glow.setPosition(0, TOP - 112);
    glow.setOpacity(200);
    box.addChild(glow, 1);
    var gs = glow.getScale();
    glow.runAction(cc.repeatForever(cc.sequence(
        cc.spawn(cc.fadeTo(0.9, 255), cc.scaleTo(0.9, gs * 1.08)).easing(cc.easeSineInOut()),
        cc.spawn(cc.fadeTo(0.9, 170), cc.scaleTo(0.9, gs)).easing(cc.easeSineInOut()))));

    var shop = STKAssets.spW('lshop', 192);
    shop.setPosition(0, TOP - 104);
    box.addChild(shop, 2);
    stkPopIn(shop, F.popBody, 0.5, null, 1.1);
    stkSparkBurst(box, 0, TOP - 104, 6, 118, 22, F.popBody + 0.12, 4);

    // hạt lấp lánh: 3 hạt như mockup (trái trên, trái, phải) + 1 hạt nhỏ trên mái, nháy lệch nhịp
    _stkTwinkles(box, [[-86, TOP - 72, 22, 0], [-97, TOP - 92, 14, 0.5], [98, TOP - 105, 19, 0.25], [40, TOP - 40, 12, 0.8]]);

    var t = STKAssets.txt('LEAVE GAME?', 40, STK_INK);
    t.setPosition(0, TOP - 202);
    box.addChild(t, 4);
    var s2 = STKAssets.txt('BACK TO THE GAME LIST', 19, STK_INK);
    s2.setPosition(0, TOP - 236);
    box.addChild(s2, 4);
}

/**
 * Bảng CHEAT gói test (anh 05/11 "mở cheat theo rule chỉ mở app test để cộng coin, hoàn thành/reset mission";
 * mockup gen/stk_m_cheat.png): khung rpop 380 x 410, CHERRIES +1000 / +10000 / -1000 / -10000 (STK_CHEAT_GOLD, ghi thẳng ví, ví sảnh chạy
 * số + giật), MISSIONS ALL DONE (đủ mốc, CLAIM sáng) / RESET (về 0, nhận lại được), CLOSE (tâm đỉnh - 352, chừa viền kem). Đóng thì dựng lại sảnh.
 * Hoạt cảnh: các nút (nội dung chính của bảng) bung so le sau khối, CLOSE cuối cùng.
 */
function stkCheatPanel(layer) {
    if (layer._stkPop || !stkCheatOn()) return;
    var TOP = 205, G = STK_CHEAT_GOLD, btns = [], i, F = STK_FX;
    function coins(d) {
        return function (p, f) {
            var v = STKProfile.cheatCoins(d);
            if (layer._wallet) { layer._wallet.stkRollTo(v); layer._wallet.stkLand(); }
            if (d > 0) StackSoundEngine.playCoin(); else StackSoundEngine.playCut();
        };
    }
    for (i = 0; i < G.length; i++) {
        btns.push({ x: -126 + i * 84, y: TOP - 174, w: 78, h: 50, face: G[i] > 0 ? 'b_green' : 'b_pink',
                    text: (G[i] > 0 ? '+' : '') + G[i], size: 19, cb: coins(G[i]), pop: F.popBody + i * 0.05 });
    }
    btns.push({ x: -84, y: TOP - 285, w: 160, h: 54, face: 'b_green', text: 'ALL DONE', size: 23, pop: F.popBody + 0.22,
                cb: function () {
        STKProfile.cheatMissions(true);
        StackSoundEngine.playBest();
    } });
    btns.push({ x: 84, y: TOP - 285, w: 160, h: 54, face: 'b_pink', text: 'RESET', size: 23, pop: F.popBody + 0.27,
                cb: function () {
        STKProfile.cheatMissions(false);
        StackSoundEngine.playCut();
    } });
    btns.push({ x: 0, y: TOP - 352, w: 260, h: 56, face: 'b_pink', text: 'CLOSE', size: 27, pop: F.popBody + 0.34,
                cb: function (p) { p.close(); } });

    var h = _stkPopBox(layer, 380, 410, btns, function () { layer._buildUI(); });
    var box = h.box;

    var t = STKAssets.txt('CHEAT', 54, STK_INK);
    t.setPosition(0, TOP - 66);
    box.addChild(t, 4);

    var l1 = STKAssets.txt('CHERRIES', 21, STK_INK);
    var lw = l1.getContentSize().width;
    if (!(lw > 0)) lw = 21 * 8 * 0.6;
    var ic = STKAssets.makeIcon('cherry', 28);
    ic.setPosition(-(28 + 8 + lw) / 2 + 14, TOP - 122);
    box.addChild(ic, 4);
    l1.setAnchorPoint(cc.p(0, 0.5));
    l1.setPosition(-(28 + 8 + lw) / 2 + 36, TOP - 121);
    box.addChild(l1, 4);

    var l2 = STKAssets.txt('MISSIONS', 21, STK_INK);
    l2.setPosition(0, TOP - 236);
    box.addChild(l2, 4);
}


/** Cụm [chữ a][anh đào][chữ b] canh giữa theo cả cụm tại (cx, y) trong box. */
function _stkCherryLine(box, a, b, size, col, cx, y, icon) {
    var ta = a ? STKAssets.txt(a, size, col) : null, tb = STKAssets.txt(b, size, col);
    function wOf(t, s) { var w = t ? t.getContentSize().width : 0; return (w > 0) ? w : (t ? s.length * size * 0.6 : 0); }
    var wa = wOf(ta, a), wb = wOf(tb, b), G = 6;
    var tot = (ta ? wa + G : 0) + icon + G + wb, x = cx - tot / 2;
    if (ta) { ta.setAnchorPoint(cc.p(0, 0.5)); ta.setPosition(x, y); box.addChild(ta, 4); x += wa + G; }
    var ic = STKAssets.makeIcon('cherry', icon);
    ic.setPosition(x + icon / 2, y - 1);
    box.addChild(ic, 4);
    x += icon + G;
    tb.setAnchorPoint(cc.p(0, 0.5));
    tb.setPosition(x, y);
    box.addChild(tb, 4);
}

/**
 * Hỏi mua skin (anh 05/11 "khi click ô mua nên có popup hỏi bạn có muốn mua không hoặc không đủ cherry để mua";
 * mockup Codex gen/stk_m_buy.png + stk_m_nocherry.png): khung rpop 358 x 400, cùng họ LEAVE / CHEAT.
 *  - đủ anh đào: "BUY SKIN?" 42 (đỉnh - 69), bánh skin 100 nổi nhẹ trên đĩa bplate 120 (- 150 / - 192) có quầng ấm
 *    thở sáng + 3 hạt lấp lánh, tên 26 (- 233), viên giá [anh đào][giá] 168 x 42 (- 277), NO hồng / BUY xanh 148 x 63
 *    (- 340). BUY đóng popup rồi gọi onBuy.
 *  - thiếu: "NOT ENOUGH" / "CHERRIES" 40 (- 66 / - 106), bát rỗng + một quả anh đào nbowl 170 (- 186),
 *    "YOU NEED [anh đào] N MORE" 22 (- 250), "PLAY TO EARN MORE CHERRIES" 15 (- 279), OK xanh 205 x 62 (- 334).
 * Hoạt cảnh (anh 05/11): đĩa nảy lên, bánh RƠI xuống đĩa nảy tưng (rồi mới nổi nhẹ như cũ), viên giá nảy; bát rỗng nảy,
 * dòng "YOU NEED" nảy. Nút chính (BUY / OK) thở.
 */
function stkBuyPopup(layer, sk, onBuy) {
    if (layer._stkPop) return;
    var TOP = 200, need = sk.cost - STKProfile.coins(), h, box, F = STK_FX;

    if (need > 0) {
        h = _stkPopBox(layer, 358, 400, [
            { x: 0, y: TOP - 334, w: 205, h: 62, face: 'b_green', text: 'OK', size: 30, main: true,
              cb: function (p) { p.close(); } }
        ]);
        box = h.box;
        var l1 = STKAssets.txt('NOT ENOUGH', 40, STK_INK);
        l1.setPosition(0, TOP - 66);
        box.addChild(l1, 4);
        var l2 = STKAssets.txt('CHERRIES', 40, STK_INK);
        l2.setPosition(0, TOP - 106);
        box.addChild(l2, 4);
        var bowl = STKAssets.spW('nbowl', 170);
        bowl.setPosition(-10, TOP - 186);
        box.addChild(bowl, 2);
        stkPopIn(bowl, F.popBody, 0.5, null, 1.1);
        // quả anh đào trong tranh lắc lư nhẹ cả cụm cho đỡ đứng im
        bowl.runAction(cc.repeatForever(cc.sequence(
            cc.rotateBy(0.9, 2).easing(cc.easeSineInOut()), cc.rotateBy(0.9, -2).easing(cc.easeSineInOut()))));
        // dòng "YOU NEED" gom một node tâm dòng để nảy cả cụm
        var nd = new cc.Node();
        nd.setPosition(0, TOP - 250);
        box.addChild(nd, 4);
        _stkCherryLine(nd, 'YOU NEED', need + ' MORE', 22, STK_INK, 0, 0, 24);
        stkPopIn(nd, F.popBody + 2 * F.popStep);
        var l3 = STKAssets.txt('PLAY TO EARN MORE CHERRIES', 15, [150, 96, 80]);
        l3.setPosition(0, TOP - 279);
        box.addChild(l3, 4);
        StackSoundEngine.playCut();
        return;
    }

    h = _stkPopBox(layer, 358, 400, [
        { x: -78, y: TOP - 340, w: 148, h: 63, face: 'b_pink', text: 'NO', size: 30, cb: function (p) { p.close(); } },
        { x: 80, y: TOP - 340, w: 148, h: 63, face: 'b_green', text: 'BUY', size: 30, main: true, cb: function (p) {
            p.close(onBuy);
        } }
    ]);
    box = h.box;

    var t = STKAssets.txt('BUY SKIN?', 42, STK_INK);
    t.setPosition(0, TOP - 69);
    box.addChild(t, 4);

    var glow = STKAssets.spW('lglow', 180);
    glow.setPosition(0, TOP - 145);
    glow.setOpacity(200);
    box.addChild(glow, 1);
    var gs = glow.getScale();
    glow.runAction(cc.repeatForever(cc.sequence(
        cc.spawn(cc.fadeTo(0.9, 255), cc.scaleTo(0.9, gs * 1.08)).easing(cc.easeSineInOut()),
        cc.spawn(cc.fadeTo(0.9, 170), cc.scaleTo(0.9, gs)).easing(cc.easeSineInOut()))));

    var plate = STKAssets.spW('bplate', 120);
    plate.setPosition(0, TOP - 192);
    box.addChild(plate, 2);
    stkPopIn(plate, F.popBody, 0.5);
    var cake = STKAssets.spFit('th_' + sk.id, 100, 100);
    var cy = TOP - 150;
    cake.setPosition(0, cy);
    box.addChild(cake, 3);
    // bánh rơi từ cao 46 xuống đĩa, nảy tưng (easeBounceOut) rồi mới nổi nhẹ như cũ — hai action dời chỗ nối nhau,
    // không chạy chồng (moveTo trên JSB cộng dồn)
    stkSlideIn(cake, F.popBody + F.popStep, 0, 46, 0.42, function () {
        cake.runAction(cc.repeatForever(cc.sequence(
            cc.moveTo(0.8, cc.p(0, cy + 4)).easing(cc.easeSineInOut()),
            cc.moveTo(0.8, cc.p(0, cy)).easing(cc.easeSineInOut()))));
    }, cc.easeBounceOut());
    _stkTwinkles(box, [[-71, TOP - 114, 18, 0], [71, TOP - 147, 16, 0.4], [-74, TOP - 170, 13, 0.75]]);

    var nm = STKAssets.txt(sk.name, 26, STK_INK);
    nm.setPosition(0, TOP - 233);
    box.addChild(nm, 4);

    // viên giá [anh đào][giá] gom một node tâm viên để nảy cả cụm
    var pr = new cc.Node();
    pr.setPosition(0, TOP - 277);
    box.addChild(pr, 4);
    var pill = STKAssets.sp('p_price'), ps = pill.getContentSize();
    pill.setScale(168 / ps.width, 42 / ps.height);
    pr.addChild(pill, 2);
    _stkCherryLine(pr, '', '' + sk.cost, 26, STK_INK, 0, 1, 30);
    stkPopIn(pr, F.popBody + 3 * F.popStep);
}
