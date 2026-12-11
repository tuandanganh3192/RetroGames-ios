/**
 * Lines7Lobby.js
 * SẢNH của 7x7 — bộ MINIMAL MATTE (Lines7_dev, anh duyệt bộ mockup v3 ngày 02/11).
 *
 * Bốn trang, dựng lại đúng mockup m01..m04:
 *
 *      HOME        logo "LINES / 7x7" + bóng bay quanh, dòng luật, thẻ RESUME GAME (chỉ khi
 *                  có ván dở), nút START NEW GAME than chì, nút HOW TO PLAY trắng
 *      DAILY       7 ô điểm danh (kim cương) + CLAIM / x2 video + 3 nhiệm vụ ngày
 *      SCORE       thẻ tối BEST SCORE có cúp + 3 dòng số liệu
 *      HOW TO PLAY luật + hai bàn ví dụ + 4 vật phẩm có giá kim cương (cuộn được)
 *
 * Thanh tiêu đề (nút "<", tên trang, ví kim cương) nằm ngay dưới dải banner; thanh điều
 * hướng DAILY / HOME / SCORE ở đáy, vẽ ở MỌI trang để mọi trang cách nhau đúng một cú bấm.
 *
 * LUÔN mở ở HOME và ĐỨNG YÊN ở đó — việc nhắc quà giao cho CHẤM ĐỎ cạnh icon DAILY. Đừng
 * dựng lại hoạt ảnh tự chuyển trang (màn hình tự đổi dưới tay người đang nhìn).
 *
 * Mọi hình là sprite trong atlas Codex vẽ (Lines7Assets.js); không còn DrawNode nào.
 */

var L7_LB_NAV = 100;        // cao thanh điều hướng đáy
var L7_LB_BAR = 68;         // cao thanh tiêu đề (dưới banner)
var L7_LB_GRAY = [128, 128, 128];

// Cụm logo HOME (04/11, tách thẳng từ mockup m01 — tools/l7_art_0411.py in L7_HERO): lệch (đơn vị thiết kế) so với tâm
// cụm `lcy` của _pageMenu, [dx sang phải, dy xuống dưới]. Vệt / sao thêm cờ thứ ba: 1 = sao lấp lánh (đè trên chữ).
var L7_HERO_LOGO = [-0.8, 27.4];
// 7 ô điểm danh (đo m02): thân rộng 61,5, bước 67,17, ô đầu từ x 18,1 -> D7 hết 482,5 (lề hai bên ~18)
var L7_DAY_W = 61.5, L7_DAY_STEP = 67.17, L7_DAY_X0 = 18.1;
var L7_HERO_FX = [[-194.7, -63.4, 0], [193.5, -64.1, 0], [-210.1, 14.4, 1], [203.8, -4.3, 1], [-201.2, 95.8, 0],
                  [222.8, 95.7, 0], [-82.5, 142.3, 0], [-71.5, 118.3, 1], [74.1, 149.9, 0], [211.3, 162.1, 1]];

var Lines7Lobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = L7_FONT;   // popup thoát dùng chung (Popups.js) đọc font này
        this._popupTheme = l7PopupTheme(L7Profile.theme());
        this._hit = [];

        L7Assets.ensure();
        this.addChild(L7Assets.quad(this._W, this._H, L7_C_PAGE), -10);

        // Tầng hiệu ứng NẰM NGOÀI phần dựng lại: kim cương bay về ví phải sống qua lần
        // _buildUI ngay sau khi nhận thưởng.
        this._fx = new cc.Node();
        this.addChild(this._fx, 5);

        Lines7SoundEngine.init();
        L7Profile.ensureMissions();

        this._page = 'menu';
        this._busy = false;   // đang chờ quảng cáo: chặn bấm

        // Chiều cao banner ở mép TRÊN, đơn vị thiết kế. 0 cho tới khi quảng cáo về.
        this._bannerH = 0;
        // Tai thỏ / Dynamic Island (đv winSize, chỉ iOS dọc > 0): mọi mốc neo dưới max(banner, _st) — xem _bnY.
        this._st = l7SafeTop();

        this._buildUI();
        this._initTouch();
        return true;
    },

    // ════════════════════════════════════════════════════════════════
    // KHUNG CHUNG
    // ════════════════════════════════════════════════════════════════

    _buildUI: function () {
        var prev = this._shownPage;
        // 05/11: hoạt cảnh vào chạy khi ĐỔI trang / mới vào sảnh. Dựng lại CÙNG trang trong 0,5 s đầu (banner về ngay
        // lúc onEnter: CasualAds.attachBanner gọi onHeight trong cùng khung với ctor) thì chạy LẠI hoạt cảnh vào — trước
        // đây lần dựng lại đó cắt cụt hoạt cảnh, máy có banner vào sảnh là thấy đứng im.
        var now = Date.now(), last = this._inFx;
        var replay = (prev === this._page && !!last && now - last.t0 < L7_FX.replayMs);
        var from = replay ? last.prev : prev;
        this._anim = (prev !== this._page) || replay;
        this._entry = this._anim && !from;             // mới vào sảnh: ví + thanh tab cũng chạy vào
        this._loopAt = this._anim ? L7_FX.loopAt : 0;  // vòng lặp nhẹ (thở, lấp lánh) chờ hoạt cảnh vào xong
        this._noBand = [];     // node có hoạt cảnh vào riêng: không trượt theo dải
        if (this._root) this._root.removeFromParent();
        this._root = new cc.Node();
        this.addChild(this._root, 0);
        this._hit = [];
        this._bands = [];      // dải hàng cho hiệu ứng vào trang (_band)
        this._pops = [];       // nút nảy từ 0 khi vào trang
        this._countUp = null;  // số đếm lên (SCORE)
        this._tabFx = null;
        this._scrollMax = 0;
        this._scrollY = 0;
        this._scrollNode = null;
        this._cf = { f: 1, px: 0, py: 0 };     // biến đổi của tầng nội dung (co trang khi màn thấp)

        this._content = new cc.Node();
        this._root.addChild(this._content, 0);
        this._chrome = new cc.Node();
        this._root.addChild(this._chrome, 2);

        var titles = { daily: 'DAILY BONUS', score: 'HIGH SCORE', help: 'HOW TO PLAY', menu: 'HOME' };
        this._topBar(titles[this._page] || 'HOME');
        this._navBar();

        if      (this._page === 'daily') this._pageDaily();
        else if (this._page === 'score') this._pageScore();
        else if (this._page === 'help')  this._pageHelp();
        else                             this._pageMenu();

        // dựng lại CÙNG trang (nhận thưởng, banner về muộn) thì đứng yên; đổi trang / mới vào sảnh mới chạy
        if (this._anim) {
            this._animIn(from, this._page);
            if (!replay) this._inFx = { prev: prev, t0: now };
        }
        this._shownPage = this._page;
    },

    /**
     * Dải hàng (mốc đo từ mép dưới banner, a trên b dưới) cho _animIn; `colW` > 0 thì nhô lần lượt theo cột.
     * Trả về giây dải này bắt đầu nhô (hoạt cảnh con trong dải — thanh tiến độ, nút — tính mốc theo đó).
     */
    _band: function (a, b, colW, x0) {
        this._bands.push([this._yb(a), this._yb(b), colW || 0, x0 || 0]);
        return L7_FX.bandAt + (this._bands.length - 1) * L7_FX.bandGap;
    },

    /** Hoạt cảnh vào riêng: nút / cụm bung so le tại chỗ (chỉ khi trang đang chạy hoạt cảnh vào). */
    _inPop: function (n, d, from, solo) {
        if (solo) this._noBand.push(n);
        if (this._anim) L7Fx.pop(n, d, from);
    },

    /**
     * Cụm nút: node rỗng (cascade) đặt ở tâm (x, y) trong `parent`; khung + chữ + icon là CON của cụm nên bung / thở
     * cùng nhau (khung ghép từ lát cũng chỉ co giãn qua node cha — bẫy vạch sẫm ở bóng mờ khi co từng lát riêng).
     */
    _grp: function (parent, x, y, z) {
        var g = L7Assets.group();
        g.setPosition(x, y);
        parent.addChild(g, z === undefined ? 1 : z);
        return g;
    },

    /**
     * Vào trang: trang trượt ngang theo hướng tab, từng dải hàng nhô lên lần lượt từ trên xuống
     * (ô ngày DAILY nhô theo cột), vạch san hô trượt từ tab cũ sang, icon tab mới nảy, bóng / cúp
     * nảy từ 0; SCORE đếm số điểm lên. Chỉ dời / co giãn — KHÔNG fade (ccui.Text trên JSB không
     * ăn opacity). Vùng bấm tính theo chỗ đứng cuối nên bấm sớm vẫn trúng.
     */
    _animIn: function (prev, cur) {
        var ORD = { daily: 0, menu: 1, help: 1.5, score: 2 }, TAB = { daily: 0, menu: 1, help: 1, score: 2 };
        var F = L7_FX, ct = this._content, cf = this._cf, k, j;
        var dir = (prev && ORD[prev] !== undefined) ? (ORD[cur] > ORD[prev] ? 1 : -1) : 0;
        if (dir) {
            ct.setPosition(cf.px + dir * 80, cf.py);
            ct.runAction(cc.moveTo(0.34, cc.p(cf.px, cf.py)).easing(cc.easeOut(3)));
        }

        // 05/11: HOW TO PLAY cuộn cũng nhô lần lượt (con của tầng cuộn, cùng hệ toạ độ với tầng nội dung vì tầng cuộn
        // dựng ở y 0); node có hoạt cảnh riêng (_noBand: logo, nút bung, hạt trôi) không trượt theo dải
        var kids = ct.getChildren(), top = this._bnY() - L7_LB_BAR, bands = this._bands;
        if (this._scrollNode) kids = kids.concat(this._scrollNode.getChildren());
        for (k = 0; k < kids.length; k++) {
            var n = kids[k];
            if (n === this._scrollNode || this._noBand.indexOf(n) >= 0) continue;
            var p = n.getPosition(), d = -1;
            for (j = 0; j < bands.length; j++) {
                var b = bands[j];
                if (p.y <= b[0] && p.y >= b[1]) {
                    d = F.bandAt + j * F.bandGap + (b[2] ? Math.max(0, Math.floor((p.x - b[3]) / b[2])) * 0.035 : 0);
                    break;
                }
            }
            if (d < 0) d = Math.max(0, Math.min(0.4, (top - p.y) / 700 * 0.35));
            n.setPosition(p.x, p.y - F.bandDy);
            n.runAction(cc.sequence(cc.delayTime(d), cc.moveBy(F.bandT, cc.p(0, F.bandDy)).easing(cc.easeBackOut())));
        }

        // thanh tiêu đề: tên trang trượt vào từ trái; mới vào sảnh thì nút "<" bung, ví trượt vào từ phải, thanh tab
        // đáy trồi lên
        var cr = this._chromeFx;
        if (cr) {
            L7Fx.slide(cr.title, 0.04, F.titleDx, 0, F.titleT);
            if (this._entry) {
                L7Fx.pop(cr.back, 0.02);
                L7Fx.slide(cr.wallet, F.walletAt, F.walletDx, 0, F.walletT);
                L7Fx.slide(cr.nav, 0, 0, F.navDy, F.navT);
            }
        }

        for (k = 0; k < this._pops.length; k++) {
            var q = this._pops[k], qs = q.getScale();
            q.setScale(0);
            q.runAction(cc.sequence(cc.delayTime(0.16 + k * 0.06), cc.scaleTo(0.32, qs).easing(cc.easeBackOut())));
        }

        var tf = this._tabFx;
        if (tf && prev && TAB[prev] !== TAB[cur]) {
            var cw = this._W / 3;
            tf.bar.setPositionX(cw * TAB[prev] + cw / 2);
            tf.bar.runAction(cc.moveTo(0.32, cc.p(tf.x, tf.bar.getPositionY())).easing(cc.easeBackOut()));
            var is = tf.icon.getScale();
            tf.icon.setScale(is * 0.6);
            tf.icon.runAction(cc.sequence(cc.scaleTo(0.16, is * 1.25).easing(cc.easeOut(2)), cc.scaleTo(0.14, is)));
        }

        var cu = this._countUp;
        if (cu && cu.to > 0) {
            var node = cu.node, to = cu.to, steps = 24, i = 0, ns = node.getScale();
            node.setString('0');
            node.runAction(cc.sequence(cc.delayTime(0.15),
                cc.repeat(cc.sequence(cc.callFunc(function () {
                    i++;
                    var t = 1 - Math.pow(1 - i / steps, 3);
                    node.setString(l7Fmt(Math.round(to * t)));
                }), cc.delayTime(1 / 30)), steps),
                cc.callFunc(function () { node.setString(l7Fmt(to)); }),
                cc.scaleTo(0.08, ns * 1.12), cc.scaleTo(0.14, ns)));
        }
    },

    /** Mép dưới dải banner / vùng tai thỏ, lấy cái thấp hơn (toạ độ cocos). */
    _bnY: function () { return this._H - Math.max(this._bannerH || 0, this._st || 0); },

    /** Toạ độ cocos của một mốc đo từ MÉP DƯỚI BANNER xuống (mockup đo theo kiểu này). */
    _yb: function (v) { return this._bnY() - v; },

    /**
     * Trang cao hơn chỗ trống (máy 4:3, hoặc 16:9 có banner): co cả tầng nội dung quanh mép
     * dưới thanh tiêu đề + giữa màn (co quanh mép banner thì bóng trên cùng chui vào thanh
     * tiêu đề). `natural` = bề cao trang tính từ mép dưới banner.
     */
    _fitContent: function (natural) {
        var avail = this._bnY() - L7_LB_BAR - L7_LB_NAV - 8, need = natural - L7_LB_BAR;
        // 04/11: HOME có thẻ RESUME ở khổ mockup (1111 / banner 69) vừa KHÍT (khe đáy 112 đã tính trong natural) mà
        // lề 8 vẫn ép co 0,99 -> cả trang dưới logo cao dần lên tới 11 px so với m01. Cho ăn lề 8 trước khi co.
        if (need <= avail + 8) return;
        var f = avail / need, top = this._bnY() - L7_LB_BAR;
        this._cf = { f: f, px: this._W / 2 * (1 - f), py: top * (1 - f) };
        this._content.setScale(f);
        this._content.setPosition(this._cf.px, this._cf.py);
    },

    /**
     * Thanh tiêu đề: nút tròn trắng "<", tên trang, ví kim cương. Nền tô màu trang (đè lên nội
     * dung cuộn của HOW TO PLAY), và tô luôn dải banner: banner là View Android đè lên mặt GL,
     * quảng cáo nào cũng có lề trong suốt hai bên.
     *
     * "<" ở HOME = rời game (popup thoát chung, như bảy game casual khác); ở trang khác = về HOME.
     */
    _topBar: function (title) {
        var W = this._W, ch = this._chrome;
        var y0 = this._bnY() - L7_LB_BAR;
        var bg = L7Assets.quad(W, this._H - y0, L7_C_PAGE);
        bg.setPosition(0, y0);
        ch.addChild(bg, 0);
        var cy = this._yb(34);

        // 05/11: nút "<" và ví là CỤM (khung 3 lát + icon + số là con một node) để bung / trượt cùng nhau
        var bkg = this._grp(ch, 39, cy, 1);
        // bản một game trên iOS không được rời game: ở HOME nhóm "<" để trống, không vùng chạm (trang khác "<" về HOME
        // vẫn giữ; phím back cứng giữ nguyên) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave || this._page !== 'menu') {
            bkg.addChild(L7Assets.slice3H('pill', 46, 46), 0);
            var chev = L7Assets.spH('i_back', 20);
            chev.setPosition(-1, 0);
            bkg.addChild(chev, 1);
            this._hit.push({ x: 8, y: cy - 30, w: 62, h: 60, act: 'back', top: true });
        }

        var tl = this._t(ch, title, 28, L7_INK, 77, cy, 0);

        if (typeof L7_CHEAT !== 'undefined' && L7_CHEAT.on)
            this._t(ch, 'CHEAT', 15, [235, 70, 60], W * 0.5 + 60, cy, 0.5);

        var wg = this._grp(ch, 426, cy, 1);
        wg.addChild(L7Assets.slice3H('pill', 114, 44), 0);
        var gem = L7Assets.gem(36);
        gem.setPosition(-28, 0);
        wg.addChild(gem, 1);
        this._walletPt = cc.p(397, cy);
        var coins = L7Profile.coins();
        var wl = this._t(wg, l7Fmt(coins), 22, L7_INK, 44, 0, 1);
        // vừa nhận thưởng (kim cương bay về tới ví): số ví đếm lên từ số cũ, kim cương ví nảy
        if (this._walletFrom !== undefined && this._walletFrom < coins) {
            L7Fx.count(wl, this._walletFrom, coins, 0, l7Fmt, 0.4, 12);
            L7Fx.pop(gem, 0, 1, 1.3, 0.08, 0.14);
        }
        this._walletFrom = undefined;
        this._chromeFx = { title: tl, back: bkg, wallet: wg, nav: null };
    },

    /**
     * Thanh điều hướng đáy: ba tab DAILY / HOME / SCORE, tab đang mở chữ + icon đậm và có vạch
     * san hô trên đầu. Chấm đỏ cạnh DAILY khi còn quà / nhiệm vụ chưa nhận. HOW TO PLAY thuộc
     * nhánh HOME nên HOME sáng.
     */
    _navBar: function () {
        // 05/11: cả thanh là con một node gốc (0, 0) để trồi lên một khối lúc mới vào sảnh (toạ độ con giữ nguyên)
        var W = this._W, h = L7_LB_NAV, ch = this._grp(this._chrome, 0, 0, 1);
        if (this._chromeFx) this._chromeFx.nav = ch;
        ch.addChild(L7Assets.quad(W, h, [255, 255, 255]), 0);
        var line = L7Assets.quad(W, 1, [234, 232, 230]);
        line.setPosition(0, h);
        ch.addChild(line, 0);
        var tabs = [['daily', 'DAILY', 'i_gift'], ['menu', 'HOME', 'i_home'], ['score', 'SCORE', 'i_trophy']];
        var cw = W / 3, cur = (this._page === 'help') ? 'menu' : this._page;
        for (var i = 0; i < 3; i++) {
            var cx = cw * i + cw / 2, on = (tabs[i][0] === cur);
            var col = on ? [28, 28, 28] : [150, 150, 150];
            var ic = L7Assets.spFit(tabs[i][2], 34, 34);
            ic.setColor(cc.color(col[0], col[1], col[2]));
            ic.setPosition(cx, 69);
            ch.addChild(ic, 2);
            this._t(ch, tabs[i][1], 16, col, cx, 31, 0.5);
            if (on) {
                var bar = L7Assets.slice3H('fill', 66, 5);
                bar.setPosition(cx, h - 2);
                ch.addChild(bar, 2);
                this._tabFx = { bar: bar, icon: ic, x: cx };
            }
            this._hit.push({ x: cw * i, y: 0, w: cw, h: h, act: 'page:' + tabs[i][0], top: true });
        }
        if (L7Profile.dailyStatus().canClaim || L7Profile.missionReady()) {
            var dot = L7Assets.ball(0, 13);
            dot.setPosition(cw / 2 + 20, 84);
            ch.addChild(dot, 3);
            // chấm đỏ nhịp: phồng nhanh rồi nghỉ (nhắc nhẹ, không nhấp nháy liên tục)
            var F = L7_FX, ds = dot.getScaleX();
            L7Fx.loop(dot, this._loopAt, function () {
                return cc.sequence(cc.scaleTo(F.dotT, ds * F.dotK).easing(cc.easeOut(2)),
                                   cc.scaleTo(F.dotT, ds).easing(cc.easeSineInOut()), cc.delayTime(F.dotRest));
            });
        }
    },

    // ════════════════════════════════════════════════════════════════
    // HOME
    // ════════════════════════════════════════════════════════════════

    /**
     * Mốc đo từ mockup m01 (đơn vị thiết kế, tính từ mép dưới banner). Dựng từ ĐỈNH xuống,
     * khe co giãn: màn dư chỗ thì khe trên hàng nút nở ra; màn thiếu chỗ thì khe co về mức
     * tối thiểu trước, rồi mới thu nhỏ cụm logo.
     */
    _pageMenu: function () {
        var W = this._W, ct = this._content;
        var run = L7Profile.loadRun();

        var btnH = run ? (103 + 15 + 92 + 18 + 70) : (92 + 18 + 70);
        var LOGO = 308, SUB = 31;
        var gMax = [22, 45, 58, 112], gMin = [8, 26, 28, 22];
        var avail = this._bnY() - L7_LB_BAR - L7_LB_NAV;
        var natural = btnH + LOGO + SUB + 22 + 45 + 58 + 112;
        var g = gMax.slice(0), s = 1, k;
        if (avail >= natural) {
            var ex = avail - natural;
            g[0] += ex * 0.2; g[1] += ex * 0.15; g[2] += ex * 0.15; g[3] += ex * 0.5;
        } else {
            var d = natural - avail, room = 0;
            for (k = 0; k < 4; k++) room += gMax[k] - gMin[k];
            var t = Math.min(1, d / room);
            for (k = 0; k < 4; k++) g[k] = gMax[k] - (gMax[k] - gMin[k]) * t;
            if (d > room) s = Math.max(0.5, (LOGO - (d - room)) / LOGO);
        }

        // ── cụm logo ──
        var y = L7_LB_BAR + g[0];                     // mép trên cụm logo (từ mép dưới banner)
        this._band(L7_LB_BAR - 40, y + (LOGO * s + g[1]));
        var lcy = this._yb(y + 132 * s);              // tâm cụm logo
        var F = L7_FX, lx = W / 2 + L7_HERO_LOGO[0] * s, ly = lcy - L7_HERO_LOGO[1] * s;
        // 04/11 (anh: "Logo vẫn chưa đúng mockup"): chữ LINES + 7x7 là MỘT khung tách thẳng từ m01 (Codex nền trong
        // suốt, giữ dáng / màu chữ mockup); vệt bay + 4 sao tách cùng khung. Chỗ đứng = lệch đo trên chính khung đó so
        // với tâm cụm (L7_HERO_*, in ra bởi tools/l7_art_0411.py) — không xoay / lật / nhuộm gì thêm.
        var lg = L7Assets.sp('logo4');
        lg.setScale(lg.getScale() * s);
        lg.setPosition(lx, ly);
        ct.addChild(lg, 2);
        var ls = lg.getScale();
        lg.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(1.4, ls * 1.02).easing(cc.easeSineInOut()),
            cc.scaleTo(1.4, ls).easing(cc.easeSineInOut()))));
        // 05/11: logo RƠI xuống chỗ mockup, nảy nhẹ (thở bằng scale ở trên, rơi bằng toạ độ: hai action không giẫm nhau)
        this._noBand.push(lg);
        if (this._anim) L7Fx.slide(lg, 0, 0, F.logoDy, F.logoT, true);
        for (k = 0; k < L7_HERO_FX.length; k++) {
            var hf = L7_HERO_FX[k];
            var fx = L7Assets.sp('lgfx' + k);
            fx.setScale(fx.getScale() * s);
            fx.setPosition(W / 2 + hf[0] * s, lcy - hf[1] * s);
            ct.addChild(fx, hf[2] ? 2 : 0);
            if (hf[2]) {                                // sao lấp lánh: co / nở lệch nhịp nhau
                var ss = fx.getScale();
                fx.runAction(cc.repeatForever(cc.sequence(cc.delayTime(k * 0.15),
                    cc.scaleTo(0.5, ss * 0.5), cc.scaleTo(0.5, ss))));
            }
            // 05/11: vệt bay + sao bám theo logo nên không trượt theo dải — hiện dần khi logo sắp chạm chỗ
            this._noBand.push(fx);
            if (this._anim) L7Fx.fadeIn(fx, F.fxAt + (k % 4) * 0.04, F.fxT);
        }
        if (this._anim) this._logoFlash(ct, lx, ly, s);

        // 05/11: vài hạt bụi vàng mảnh trôi lên chậm quanh logo (mảnh `dot` có sẵn, mờ vào / mờ ra)
        for (k = 0; k < 4; k++) {
            var du = L7Assets.spW('dot', 7 + (k % 2) * 3);
            du.setPosition(W / 2, lcy);
            ct.addChild(du, 0);
            this._noBand.push(du);
            L7Fx.drift(du, this._loopAt + k * 0.85, W / 2 - 215 * s, lcy - 150 * s, 430 * s, 210 * s, 210);
        }

        // năm viên bóng bay quanh logo — 04/11 đo lại tâm trên m01 (Hough), bồng bềnh QUANH chỗ mockup (bắt đầu thấp
        // hơn nửa biên độ: trước đây nảy lên từ chỗ mockup nên trung bình cao hơn mockup 4-5 đơn vị)
        var balls = [[1, -136.8, -96.7, 67], [2, 136, -89.5, 58], [4, 201.2, 56.7, 63], [3, 157.7, 136.3, 71],
                     [0, -173.7, 126.9, 99]];
        for (k = 0; k < balls.length; k++) {
            var b = L7Assets.ball(balls[k][0], balls[k][3] * s);
            var amp = 6 + (k % 3) * 2, per = 1.1 + (k % 4) * 0.25;
            b.setPosition(W / 2 + balls[k][1] * s, lcy - balls[k][2] * s - amp / 2);
            ct.addChild(b, (k === 4 || k === 3) ? 3 : 1);
            this._pops.push(b);
            b.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(per, cc.p(0, amp)).easing(cc.easeSineInOut()),
                cc.moveBy(per, cc.p(0, -amp)).easing(cc.easeSineInOut()))));
        }
        y += LOGO * s + g[1];
        this._band(y - 1, y + SUB + g[2]);

        // ── dòng luật ──
        this._t(ct, 'MATCH 4 IN A LINE', 18, L7_LB_GRAY, W / 2, this._yb(y), 0.5);
        this._t(ct, 'DIAGONALS COUNT', 18, L7_LB_GRAY, W / 2, this._yb(y + 31), 0.5);
        y += SUB + g[2];

        // 05/11: thẻ RESUME / START NEW GAME / HOW TO PLAY là CỤM (khung + chữ + bàn thu nhỏ là con một node ở tâm thẻ)
        // bung so le 75 ms tại chỗ (0,6 -> 1,06 -> 1) thay vì nhô theo dải; vùng bấm vẫn theo chỗ cuối nên bấm ngay được.
        var nb = 0;

        // ── thẻ RESUME (chỉ khi có ván dở) ──
        if (run) {
            this._band(y, y + 103);
            var rg = this._grp(ct, W / 2, this._yb(y + 51.5), 1);
            rg.addChild(L7Assets.slice9('card', 466, 103, 0.7), 0);
            this._miniBoard(rg, 30 - W / 2, -41.5, 84, run.board);
            this._t(rg, 'RESUME GAME', 26, L7_INK, 132 - W / 2, 51.5 - 37, 0);
            this._t(rg, 'SCORE ' + l7Fmt(run.score || 0), 17, L7_LB_GRAY, 132 - W / 2, 51.5 - 69, 0);
            this._hitB(17, this._yb(y + 103), 466, 103, 'resume');
            this._inPop(rg, F.btnAt + (nb++) * F.btnGap, null, true);
            y += 103 + 15;
        }

        // ── START NEW GAME ──  nút chính: thở + thỉnh thoảng một vệt sáng lướt qua
        this._band(y, y + 92);
        var sg = this._grp(ct, W / 2, this._yb(y + 46), 1);
        sg.addChild(L7Assets.slice3H('b_dark', 466, 92), 0);
        if (run) {
            this._t(sg, 'START NEW GAME', 29, [255, 255, 255], 0, 10, 0.5);
            this._t(sg, 'REPLACES THE SAVED GAME', 14, [200, 200, 200], 0, -20, 0.5);
        } else {
            this._t(sg, 'START NEW GAME', 29, [255, 255, 255], 0, 0, 0.5);
        }
        this._hitB(17, this._yb(y + 92), 466, 92, 'new');
        L7Fx.breathe(sg, this._loopAt);
        L7Fx.shine(sg, 466, 92, 5, this._loopAt + 0.7);
        this._inPop(sg, F.btnAt + (nb++) * F.btnGap, null, true);
        y += 92 + 18;

        // ── HOW TO PLAY ──
        this._band(y, y + 70);
        var hg = this._grp(ct, W / 2, this._yb(y + 35), 1);
        hg.addChild(L7Assets.slice3H('b_white', 466, 70), 0);
        this._t(hg, 'HOW TO PLAY', 24, L7_INK, 0, 0, 0.5);
        this._hitB(17, this._yb(y + 70), 466, 70, 'help');
        this._inPop(hg, F.btnAt + (nb++) * F.btnGap, null, true);
        // máy rất thấp (4:3 có banner): logo đã co tới 50 % mà vẫn thiếu thì co cả trang
        this._fitContent(y + 70 + g[3]);
    },

    /**
     * 05/11: lúc logo rơi tới chỗ — quầng vàng loé sau chữ, một vệt sáng chéo quét qua chữ (nền trang trắng nên vệt chỉ
     * thấy trên chữ màu, khỏi cắt), sáu tia vàng bung ra rồi tắt. Mảnh có sẵn (glow / beam / spark), tự gỡ khi xong.
     */
    _logoFlash: function (ct, x, y, s) {
        var F = L7_FX, t0 = F.flashAt, T = F.flashT, k;
        var gl = L7Assets.spW('glow', 430 * s), gs = gl.getScaleX();
        gl.setPosition(x, y);
        gl.setOpacity(0);
        gl.setScale(gs * 0.7);
        ct.addChild(gl, 1);
        this._noBand.push(gl);
        gl.runAction(cc.sequence(cc.delayTime(t0),
            cc.spawn(cc.fadeTo(T * 0.3, 150), cc.scaleTo(T * 0.3, gs * 1.05).easing(cc.easeOut(2))),
            cc.spawn(cc.fadeTo(T * 0.7, 0), cc.scaleTo(T * 0.7, gs * 1.15)), cc.removeSelf()));

        var bm = L7Assets.sp('beam'), bs = L7Assets.size('beam'), bk = (240 * s / bs.w) / L7_ART_S;
        bm.setScale(bk, bk * 1.6);
        bm.setRotation(-72);
        bm.setOpacity(0);
        bm.setPosition(x - 175 * s, y);
        ct.addChild(bm, 3);
        this._noBand.push(bm);
        bm.runAction(cc.sequence(cc.delayTime(t0 + 0.04),
            cc.spawn(cc.moveTo(T, cc.p(x + 175 * s, y)).easing(cc.easeSineInOut()),
                     cc.sequence(cc.fadeTo(T * 0.35, 220), cc.delayTime(T * 0.25), cc.fadeTo(T * 0.4, 0))),
            cc.removeSelf()));

        for (k = 0; k < 6; k++) {
            var sp = L7Assets.spW('spark', (k % 2) ? 20 : 28), ss = sp.getScaleX();
            var a = k / 6 * Math.PI * 2 + 0.5;
            sp.setColor(cc.color(255, 206, 112));
            sp.setPosition(x, y);
            sp.setScale(0);
            ct.addChild(sp, 3);
            this._noBand.push(sp);
            sp.runAction(cc.sequence(cc.delayTime(t0 + 0.02 * k),
                cc.spawn(cc.moveTo(T * 0.8, cc.p(x + Math.cos(a) * 205 * s, y + Math.sin(a) * 118 * s)).easing(cc.easeOut(2.5)),
                         cc.sequence(cc.scaleTo(T * 0.3, ss).easing(cc.easeOut(2)), cc.delayTime(T * 0.2),
                                     cc.scaleTo(T * 0.3, 0)),
                         cc.rotateBy(T * 0.8, 90)),
                cc.removeSelf()));
        }
    },

    /** Ảnh thu nhỏ bàn cờ dở: nền vạch + 49 ô + bóng nhỏ. (x, y) = góc dưới-trái. */
    _miniBoard: function (parent, x, y, side, board) {
        // mockup m01: khay bo góc màu ô trống (ô 'sq' nhuộm) + 6 vạch dọc / 6 vạch ngang bên trong,
        // không có viền vuông ngoài; bóng ~0,86 ô. 12 vạch thay cho 49 ô vuông + nền.
        var c = side / L7_N, i;
        var fr = L7Assets.slice9('sq', side, side, 0.4);
        fr.setColor(cc.color(L7_C_CELL[0], L7_C_CELL[1], L7_C_CELL[2]));
        fr.setPosition(x + side / 2, y + side / 2);
        parent.addChild(fr, 2);
        for (i = 1; i < L7_N; i++) {
            var vl = L7Assets.quad(1, side, L7_C_GAP);
            vl.setPosition(x + i * c - 0.5, y);
            parent.addChild(vl, 2);
            var hl = L7Assets.quad(side, 1, L7_C_GAP);
            hl.setPosition(x, y + i * c - 0.5);
            parent.addChild(hl, 2);
        }
        for (i = 0; i < L7_CELLS; i++) {
            var col = board ? board[i] : L7_EMPTY;
            if (col === L7_EMPTY || col === undefined || col === null) continue;
            var gx = x + l7X(i) * c, gy = y + (L7_N - 1 - l7Y(i)) * c;
            var b = L7Assets.ball(col, c * 0.86);
            b.setPosition(gx + c / 2, gy + c / 2);
            parent.addChild(b, 3);
        }
    },

    // ════════════════════════════════════════════════════════════════
    // DAILY BONUS
    // ════════════════════════════════════════════════════════════════

    /**
     * Điểm danh và nhiệm vụ chung MỘT trang: cùng là "lý do để mở app hôm nay". Mốc đo từ
     * mockup m02 (từ mép dưới banner).
     */
    _pageDaily: function () {
        var W = this._W, ct = this._content, k, F = L7_FX;
        var st = L7Profile.dailyStatus();
        var rewards = L7Profile.dailyRewards();
        var ms = L7Profile.missions();
        var y;

        this._band(80, 112);
        this._band(112, 262, L7_DAY_STEP, L7_DAY_X0);
        this._band(262, 340);
        this._t(ct, 'CHECK-IN', 17, L7_LB_GRAY, 17, this._yb(96), 0);
        this._t(ct, 'DAY ' + st.day + '  -  STREAK ' + st.streak, 17, L7_LB_GRAY, W - 17, this._yb(96), 1);

        // ── 7 ô ngày ──
        // 04/11 (anh: "7 ngày căn lệch, bên trái thừa, bên phải thiếu"): bước cũ 69,6 + ô 63,6 đẩy D7 ra tận 498 / 500 và
        // ô hôm nay to hơn 14. Đo m02: thân ô 61,5 x 120,5, bước 67,17 từ x 18,1 -> D7 hết 482,5 (lề hai bên 18); ô hôm
        // nay CÙNG cỡ, chỉ thêm vành vàng sáng. Ô đã nhận / hôm nay = mảnh 1:1 m02 (day_ok, day_now); ô thường giữ slice9.
        var tw = L7_DAY_W, th = 120.5, ty = this._yb(172.9);
        for (k = 0; k < 7; k++) {
            var cx = L7_DAY_X0 + tw / 2 + k * L7_DAY_STEP;
            var day = k + 1;
            var got = day < st.day || (day === st.day && !st.canClaim);
            var now = (day === st.day && st.canClaim);
            var tile = got ? L7Assets.art('day_ok', tw) : now ? L7Assets.art('day_now') :
                       L7Assets.slice9('tile', tw, th, 0.7);
            tile.setPosition(cx, ty);
            ct.addChild(tile, now ? 2 : 1);
            if (now) this._todayFx(ct, cx, ty, tw, th);
            var ink = now ? [255, 255, 255] : L7_INK;     // m02: chữ ô xanh cũng đen như ô trắng
            this._t(ct, 'D' + day, 14, ink, cx, ty + 40, 0.5);
            var gm = (day === 7) ? L7Assets.spW('gem_pile', 54) : L7Assets.gem(36);
            gm.setPosition(cx, ty + 4.5);
            ct.addChild(gm, 3);
            this._pops.push(gm);
            this._t(ct, '' + rewards[k], 17, ink, cx, ty - (got ? 28.4 : now ? 30.6 : 32), 0.5);
            if (got) {
                var ok = L7Assets.spW('i_check', 14);
                ok.setPosition(cx, ty - 47.2);
                ct.addChild(ok, 3);
            }
        }

        // ── nút nhận ── 04/11 (anh: "các btn claim, x2 ko giống mockup"): mảnh 1:1 m02 (bt_claim xanh xám, bt_x2 mù tạt,
        // i_x2 ô vuông trắng có tam giác) thay khung 3 lát; chữ đo trên m02: cao chữ hoa 23 px nhưng
        // nét mockup hẹp hơn Inter ~6 % -> cỡ 22 cho bề ngang cả dòng khớp (không ép chữ); "x2" cách "+200" hai dấu cách.
        // 05/11: nút là CỤM bung so le; nút "chính" (x2 nếu có quảng cáo, không thì CLAIM dài) thở + vệt sáng lướt.
        y = this._yb(285.9);
        this._claimPt = cc.p(W / 2, y);
        var cAt = F.bandAt + 2 * F.bandGap + 0.08;
        if (st.canClaim) {
            if (MyGameAds.getInstance().isRewardedForRewardReady()) {
                var c1 = this._artBtn(ct, 'bt_claim', 131.3, y, 'CLAIM +' + st.reward, 'claim1', 22, 132.1);
                var c2 = this._artBtn(ct, 'bt_x2', 369.8, y, 'x2  +' + (st.reward * 2), 'claim2', 22, 396.2);
                var vi = L7Assets.art('i_x2');
                vi.setPosition(316.6 - 369.8, 0.4);
                c2.addChild(vi, 3);
                var bx = L7Assets.bodySize('bt_x2');
                L7Fx.breathe(c2, this._loopAt, F.breathKs);
                L7Fx.shine(c2, bx.w, bx.h, 5, this._loopAt + 0.5);
                this._inPop(c1, cAt, null, true);
                this._inPop(c2, cAt + F.btnGap, null, true);
            } else {
                // không có quảng cáo thưởng: một nút CLAIM dài (mockup không vẽ ca này) — kéo ngang dải giữa, không thu
                var c3 = this._grp(ct, W / 2, y, 1);
                c3.addChild(L7Assets.artH('bt_claim', 466), 0);
                this._t(c3, 'CLAIM +' + st.reward, 22, [255, 255, 255], 0, 0, 0.5);
                this._hitB(W / 2 - 233, y - 32, 466, 64, 'claim1');
                L7Fx.breathe(c3, this._loopAt);
                L7Fx.shine(c3, 466, L7Assets.bodySize('bt_claim').h, 5, this._loopAt + 0.5);
                this._inPop(c3, cAt, null, true);
            }
        } else {
            var cb = this._grp(ct, W / 2, y, 1);
            cb.addChild(L7Assets.slice3H('b_light', 466, 64), 0);
            this._t(cb, 'COME BACK TOMORROW', 20, [120, 120, 120], 0, 0, 0.5);
            this._inPop(cb, cAt, null, true);
        }

        this._t(ct, 'TODAY MISSIONS', 18, L7_LB_GRAY, 17, this._yb(354), 0);

        // ── nhiệm vụ ──
        var mh = 100, mg = 16;                        // chồng ảnh m02: thẻ 100, bước 116, thẻ đầu ở 375
        y = 375;
        for (k = 0; k < ms.length; k++) {
            var m = ms[k];
            var ready = (!m.done && m.prog >= m.target);
            var mcy = this._yb(y + mh / 2);
            var bd = this._band(y, y + mh);           // giây thẻ này bắt đầu nhô (thanh / số / nút trong thẻ tính theo)
            var card = L7Assets.slice9('card', 466, mh, 0.7);
            card.setPosition(W / 2, mcy);
            ct.addChild(card, 1);

            // 04/11 đo lại m02: lề trái chữ / thanh 36, thanh dày 13; kim cương 31 + "+N" cỡ 16 lùi sang trái 11,6 khi
            // hàng có nút CLAIM / DONE; huy hiệu DONE tâm 399,5, chữ DONE 18 từ 419,7.
            var lb = this._t(ct, m.label, 22, L7_INK, 36, mcy + 20, 0);
            var room = (ready || m.done) ? 336 : 416;
            var lw = lb.getContentSize().width;
            if (lw > room) lb.setScale(room / lw);

            var f = Math.min(1, m.prog / m.target);
            var tl = (ready || m.done) ? 255 : 263;          // hàng có nút: thanh ngắn lại, không chui dưới kim cương
            var trk = L7Assets.slice3H('track', tl, 13);
            trk.setPosition(36 + tl / 2, mcy - 11);
            ct.addChild(trk, 2);
            if (f > 0) {
                // 05/11: ruột thanh nằm trong một node neo ở MÉP TRÁI thanh -> chạy từ 0 bằng scaleX của node đó (co giãn
                // qua node cha, các lát không bị co riêng)
                var fw = Math.max(13, tl * f);
                var fh = new cc.Node();
                fh.setPosition(36, mcy - 11);
                ct.addChild(fh, 3);
                var fill = L7Assets.slice3H('fill_g', fw, 13);
                fill.setPosition(fw / 2, 0);
                fh.addChild(fill, 0);
                if (this._anim) {
                    fh.setScale(0.02, 1);
                    fh.runAction(cc.sequence(cc.delayTime(bd + F.barAt), cc.scaleTo(F.barT, 1, 1).easing(cc.easeOut(2.5))));
                }
            }
            var pl = this._t(ct, m.prog + ' / ' + m.target, 16, L7_LB_GRAY, 36, mcy - 33.9, 0, L7_FONT_BODY);
            if (this._anim && m.prog > 0) L7Fx.count(pl, 0, m.prog, bd + F.barAt, this._progFmt(m.target), F.barT);
            var gx = (ready || m.done) ? 318 : 329.6;
            var gi = L7Assets.gem(31);
            gi.setPosition(gx, mcy - 11.8);
            ct.addChild(gi, 3);
            this._t(ct, '+' + m.reward, 16, L7_INK, gx + 22.8, mcy - 13, 0);

            if (ready) {
                var mb = this._artBtn(ct, 'bt_coral', 424.8, mcy + 4, 'CLAIM', 'mis:' + k, 19, 424.0);
                L7Fx.breathe(mb, this._loopAt + 0.2 * k, F.breathKs);
                this._inPop(mb, bd + 0.16);
            } else if (m.done) {
                var bo = L7Assets.spW('badge_ok', 26);
                bo.setPosition(399.5, mcy + 1.3);
                ct.addChild(bo, 3);
                this._inPop(bo, bd + 0.2, 0);
                this._t(ct, 'DONE', 18, [76, 150, 80], 419.7, mcy + 2.4, 0);
            }
            y += mh + mg;
        }
        this._fitContent(y + 8);
    },

    /** Chữ tiến độ nhiệm vụ "n / target" cho L7Fx.count. */
    _progFmt: function (target) {
        return function (v) { return v + ' / ' + target; };
    },

    /**
     * 05/11: ô ngày HÔM NAY (còn quà) sáng nhịp — quầng vàng mềm nằm DƯỚI các ô (chỉ lộ ở khe / trên / dưới ô) thở độ
     * sáng — và một vệt sáng ngang quét từ đáy lên đỉnh ô mỗi ~3 s (vệt ngắn hơn bề ngang ô, không cần cắt).
     */
    _todayFx: function (ct, cx, cy, w, h) {
        var F = L7_FX, T = F.todayT;
        var gl = L7Assets.spW('glow', w * 1.9), gs = gl.getScaleX();
        gl.setScale(gs, gs * h * 1.45 / (w * 1.9));
        gl.setPosition(cx, cy);
        gl.setOpacity(90);
        ct.addChild(gl, 0);
        L7Fx.glowPulse(gl, this._loopAt, 200, 90, T);
        this._noBand.push(gl);
        if (this._anim) L7Fx.fadeIn(gl, 0.3, 0.3);

        var bm = L7Assets.sp('beam'), bs = L7Assets.size('beam'), bk = (w * 0.86 / bs.w) / L7_ART_S;
        bm.setScale(bk, bk * 2.2);
        bm.setRotation(-12);
        bm.setOpacity(0);
        var y0 = cy - h * 0.38, y1 = cy + h * 0.38;
        bm.setPosition(cx, y0);
        ct.addChild(bm, 2);
        this._noBand.push(bm);
        L7Fx.loop(bm, this._loopAt + 0.3, function () {
            return cc.sequence(
                cc.callFunc(function () { bm.setPosition(cx, y0); }),
                cc.spawn(cc.moveTo(0.7, cc.p(cx, y1)).easing(cc.easeSineInOut()),
                         cc.sequence(cc.fadeTo(0.25, 150), cc.delayTime(0.2), cc.fadeTo(0.25, 0))),
                cc.delayTime(2.4));
        });
    },

    // ════════════════════════════════════════════════════════════════
    // HIGH SCORE
    // ════════════════════════════════════════════════════════════════

    _pageScore: function () {
        var W = this._W, ct = this._content, k;
        var c = this._loadCareer();

        // thẻ tối BEST SCORE (mockup m03)
        var hy = this._yb(100 + 125);
        this._band(100, 350);
        var hero = L7Assets.slice9('card_dark', 464, 250, 0.9);
        hero.setPosition(W / 2, hy);
        ct.addChild(hero, 1);
        this._t(ct, 'BEST SCORE', 19, [225, 225, 225], 42, hy + 83, 0);
        // mockup m03: số ExtraBold (nét mảnh hơn Black), rộng ~195 px / 691 -> 80 đơn vị Inter 800
        var best = this._t(ct, l7Fmt(this._loadBest()), 80, [255, 255, 255], 181, hy - 26, 0.5, L7_FONT);
        var bw = best.getContentSize().width;
        if (bw > 270) best.setScale(270 / bw);
        this._countUp = { node: best, to: this._loadBest() };

        var tro = L7Assets.spH('trophy', 118);
        tro.setPosition(398, hy + 3);
        ct.addChild(tro, 2);
        this._pops.push(tro);
        // 05/11: cúp lắc nhẹ quanh chân đế + hai sao trắng ấm lấp lánh lệch nhịp trên thẻ tối (mảnh `spark` có sẵn)
        L7Fx.loop(tro, this._loopAt, function () {
            return cc.sequence(cc.rotateTo(1.1, 4).easing(cc.easeSineInOut()), cc.rotateTo(1.1, -4).easing(cc.easeSineInOut()));
        });
        var tws = [[352, 50, 30, 0], [452, 30, 23, 0.7], [303, -78, 19, 1.3]];
        for (k = 0; k < tws.length; k++) {
            var tw = L7Assets.spW('spark', tws[k][2]);
            tw.setColor(cc.color(255, 236, 196));
            tw.setPosition(tws[k][0], hy + tws[k][1]);
            ct.addChild(tw, 3);
            this._noBand.push(tw);
            L7Fx.twinkle(tw, this._loopAt + tws[k][3], 0.6 + k * 0.35);
        }
        var balls = [[1, 346, -21, 48], [0, 327, -49, 48], [2, 446, -37, 40], [3, 419, -64, 38], [4, 452, -77, 26]];
        for (k = 0; k < balls.length; k++) {
            var b = L7Assets.ball(balls[k][0], balls[k][3]);
            b.setPosition(balls[k][1], hy + balls[k][2]);
            ct.addChild(b, 3);
            this._pops.push(b);
        }

        var rows = [['GAMES PLAYED', c.games], ['LINES CLEARED', c.lines], ['MOVES MADE', c.moves]];
        for (k = 0; k < rows.length; k++) {
            var ry = this._yb(382 + k * 86 + 37);
            var rd = this._band(382 + k * 86, 382 + k * 86 + 74);
            var card = L7Assets.slice9('card', 464, 74, 0.6);
            card.setPosition(W / 2, ry);
            ct.addChild(card, 1);
            this._t(ct, rows[k][0], 19, [110, 110, 110], 40, ry, 0);
            var rv = this._t(ct, l7Fmt(rows[k][1]), 28, L7_INK, 460, ry, 1);
            // 05/11: số liệu đếm lên từ 0 khi thẻ của nó nhô lên
            if (this._anim && rows[k][1] > 0) L7Fx.count(rv, 0, rows[k][1], rd + 0.12);
        }
        this._t(ct, 'MATCH 4 IN A LINE  -  DIAGONALS COUNT', 15, L7_LB_GRAY, W / 2, this._yb(673), 0.5);
        this._fitContent(690);
    },

    // ════════════════════════════════════════════════════════════════
    // HOW TO PLAY (cuộn được)
    // ════════════════════════════════════════════════════════════════

    /**
     * Nội dung dựng vào _scrollNode, toạ độ tính từ mép dưới thanh tiêu đề. Thanh tiêu đề và
     * thanh đáy có nền đặc nằm trên nên phần cuộn tràn ra bị che gọn.
     */
    _pageHelp: function () {
        var W = this._W, k;
        var sn = new cc.Node();
        this._content.addChild(sn, 0);
        this._scrollNode = sn;
        var self = this;
        var Y = function (v) { return self._yb(L7_LB_BAR + v); };
        var y = 22;

        this._t(sn, 'THE GOAL', 20, L7_INK, 18, Y(y), 0);
        this._t(sn, 'Line up 4 balls of one colour to clear them.', 15, L7_LB_GRAY, 18, Y(y + 28), 0, L7_FONT_BODY);
        y += 45;
        this._example(sn, 129, Y(y + 72), false);
        this._example(sn, 372, Y(y + 72), true);
        this._t(sn, 'ROW OR COLUMN', 14, L7_LB_GRAY, 129, Y(y + 159), 0.5);
        this._t(sn, 'DIAGONAL', 14, L7_LB_GRAY, 372, Y(y + 159), 0.5);
        y += 196;

        this._t(sn, 'EACH TURN', 20, L7_INK, 18, Y(y), 0);
        var turn = ['Move one ball to an empty cell along a free path.',
                    'No line? New balls drop in.',
                    'Clear lines to score and level up.'];
        for (k = 0; k < turn.length; k++) this._t(sn, turn[k], 14, L7_LB_GRAY, 18, Y(y + 28 + k * 24), 0, L7_FONT_BODY);
        y += 28 + 3 * 24 + 21;

        this._t(sn, 'ITEMS', 19, L7_INK, 18, Y(y), 0);
        y += 19;
        var desc = { recolor: 'Paint a ball another colour.', phase: 'Send a ball through everything.',
                     remove: 'Delete one ball.', undo: 'Take back your last move.' };
        for (k = 0; k < L7_BOOSTERS.length; k++) {
            // chồng ảnh m04: thẻ cao 71, bước 83
            var bd = L7_BOOSTERS[k], ry = Y(y + 35.5);
            var card = L7Assets.slice9('card', 464, 71, 0.6);
            card.setPosition(W / 2, ry);
            sn.addChild(card, 1);
            var sq = L7Assets.slice9('sq', 60, 60, 0.6);
            sq.setColor(cc.color(242, 241, 239));
            sq.setPosition(57, ry);
            sn.addChild(sq, 2);
            var ic = L7Assets.boostIcon(bd.id, 46);
            ic.setPosition(57, ry);
            sn.addChild(ic, 3);
            this._t(sn, bd.name, 19, L7_INK, 97, ry + 11, 0);
            this._t(sn, desc[bd.id] || '', 13, L7_LB_GRAY, 97, ry - 13, 0, L7_FONT_BODY);
            var gi = L7Assets.gem(30);
            gi.setPosition(422, ry);
            sn.addChild(gi, 3);
            this._t(sn, '' + bd.cost, 18, L7_INK, 461, ry, 0.5);
            y += 71 + 12;
        }
        y += 18;
        this._t(sn, 'GEMS', 19, L7_INK, 18, Y(y), 0);
        this._t(sn, 'Earn gems by clearing lines and from daily bonus.', 15, L7_LB_GRAY, 18, Y(y + 26), 0, L7_FONT_BODY);
        y += 90;
        this._t(sn, 'GOOD LUCK', 17, L7_LB_GRAY, W / 2, Y(y), 0.5);
        y += 30;

        var avail = this._bnY() - L7_LB_BAR - L7_LB_NAV;
        this._scrollMax = Math.max(0, y - avail);
    },

    /** Bàn ví dụ 4 x 3 trong thẻ trắng: hàng ngang 4 bóng lá, hoặc chéo 4 bóng tím. */
    _example: function (parent, cx, cy, diag) {
        var card = L7Assets.slice9('card', 222, 144, 0.6);
        card.setPosition(cx, cy);
        parent.addChild(card, 1);
        var cw = 47, chh = 42, x0 = cx - 2 * cw, y0 = cy + 1.5 * chh, r, c;
        for (r = 0; r < 3; r++) {
            for (c = 0; c < 4; c++) {
                var q = L7Assets.quad(cw - 3, chh - 3, L7_C_CELL);
                q.setPosition(x0 + c * cw + 1.5, y0 - (r + 1) * chh + 1.5);
                parent.addChild(q, 2);
            }
        }
        for (c = 0; c < 4; c++) {
            var b = L7Assets.ball(diag ? 4 : 2, 32);
            var by = diag ? (y0 - chh * 0.5 - c * chh * 0.68) : (cy);
            b.setPosition(x0 + c * cw + cw / 2, by);
            parent.addChild(b, 3);
        }
    },

    // ════════════════════════════════════════════════════════════════
    // TIỆN ÍCH
    // ════════════════════════════════════════════════════════════════

    /** Nhãn chữ. `ax` neo ngang; `font` ép mặt chữ (mặc định: cỡ >= L7_FONT_BIG thì Black). */
    _t: function (parent, str, size, rgb, x, y, ax, font) {
        var t = L7Assets.txt(str, size, rgb, 0, null, font);
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, 0.5));
        t.setPosition(x, y);
        parent.addChild(t, 4);
        return t;
    },

    /** Vùng bấm (góc dưới-trái + cỡ) trong toạ độ tầng nội dung. */
    _hitB: function (x, y, w, h, act) {
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },

    /** Nút 3 lát + chữ trắng, tâm (cx, cy). `tdx` lệch chữ sang phải theo tỉ lệ bề ngang. */
    _btn: function (parent, frame, cx, cy, w, h, label, act, fs, tdx) {
        var b = L7Assets.slice3H(frame, w, h);
        b.setPosition(cx, cy);
        parent.addChild(b, 1);
        this._t(parent, label, fs || 18, [255, 255, 255], cx + w * (tdx || 0), cy, 0.5);
        this._hitB(cx - w / 2, cy - h / 2, w, h, act);
        return b;
    },

    /**
     * Nút mảnh 1:1 mockup (04/11): khung `frame` cỡ gốc, tâm thân (cx, cy), chữ trắng cỡ `fs` tâm tại x `tx`; vùng bấm =
     * thân nút (L7Assets.BODY). 05/11: trả CỤM (gốc = tâm thân) — khung + chữ là con để bung / thở cùng nhau.
     */
    _artBtn: function (parent, frame, cx, cy, label, act, fs, tx) {
        var g = this._grp(parent, cx, cy, 1);
        g.addChild(L7Assets.art(frame), 0);
        this._t(g, label, fs, [255, 255, 255], (tx === undefined ? cx : tx) - cx, 0, 0.5);
        var sz = L7Assets.bodySize(frame);
        this._hitB(cx - sz.w / 2, cy - sz.h / 2, sz.w, sz.h, act);
        return g;
    },

    /** Kim cương bay về ví rồi dựng lại sảnh (số ví mới; 05/11: ví đếm lên từ số cũ = ví - `gained`). */
    _flyGems: function (n, fromX, fromY, done, gained) {
        var self = this;
        var dst = this._walletPt || cc.p(this._W - 100, this._H - 40);
        var cnt = Math.max(1, Math.min(10, n || 1)), landed = 0, i;
        this._busy = true;

        for (i = 0; i < cnt; i++) {
            var g = L7Assets.gem(26);
            g.setPosition(fromX, fromY);
            this._fx.addChild(g);

            var sx = fromX + (Math.random() * 90 - 45);
            var sy = fromY + (Math.random() * 50 + 10);
            g.runAction(cc.sequence(
                cc.moveTo(0.18, cc.p(sx, sy)).easing(cc.easeOut(2)),
                cc.delayTime(i * 0.05),
                cc.moveTo(0.36, cc.p(dst.x, dst.y)).easing(cc.easeIn(2)),
                cc.callFunc(function (node) {
                    node.removeFromParent();
                    if (++landed >= cnt) {
                        self._busy = false;
                        Lines7SoundEngine.playCoin();
                        if (gained > 0) self._walletFrom = L7Profile.coins() - gained;
                        self._buildUI();
                        if (done) done();
                    }
                })
            ));
        }
    },

    _loadBest: function () {
        try {
            var raw = cc.sys.localStorage.getItem(L7_BEST_KEY);
            return raw ? (parseInt(raw, 10) || 0) : 0;
        } catch (ex) { return 0; }
    },

    _loadCareer: function () {
        var c = { games: 0, moves: 0, lines: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(L7_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                for (var k in c) if (typeof o[k] === 'number') c[k] = o[k];
            }
        } catch (ex) { /* dữ liệu hỏng thì coi như chơi lần đầu */ }
        return c;
    },

    // ════════════════════════════════════════════════════════════════
    // CHẠM
    // ════════════════════════════════════════════════════════════════

    /**
     * Vùng bấm của thanh tiêu đề / thanh đáy (top: true) tính theo toạ độ màn hình; vùng bấm
     * của nội dung tính theo toạ độ tầng nội dung (đã co bởi _fitContent, đã cuộn ở HOW TO
     * PLAY) nên đổi điểm chạm về toạ độ đó trước khi so.
     */
    _initTouch: function () {
        var self = this;

        function hitTest(loc) {
            var cf = self._cf;
            var lx = (loc.x - cf.px) / cf.f, ly = (loc.y - cf.py) / cf.f - (self._scrollY || 0);
            for (var i = 0; i < self._hit.length; i++) {
                var b = self._hit[i];
                var x = b.top ? loc.x : lx, y = b.top ? loc.y : ly;
                if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
            }
            return null;
        }

        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,

            onTouchBegan: function (touch) {
                if (self._busy) return true;
                var loc = touch.getLocation();
                self._dragFrom = loc.y;
                self._dragLast = loc.y;
                self._dragged  = false;
                if (self._scrollMax > 0) return true;
                var b = hitTest(loc);
                if (b) { self._onButton(b.act); return true; }
                return false;
            },

            onTouchMoved: function (touch) {
                if (self._busy || self._scrollMax <= 0 || !self._scrollNode) return;
                var y = touch.getLocation().y;
                if (Math.abs(y - self._dragFrom) > 8) self._dragged = true;
                var ny = self._scrollY + (y - self._dragLast);
                if (ny < 0) ny = 0;
                if (ny > self._scrollMax) ny = self._scrollMax;
                self._scrollY = ny;
                self._dragLast = y;
                self._scrollNode.setPositionY(ny);
            },

            onTouchEnded: function (touch) {
                if (self._busy || self._scrollMax <= 0) return;
                if (self._dragged) return;
                var b = hitTest(touch.getLocation());
                if (b) self._onButton(b.act);
            },

            onTouchCancelled: function () { self._dragged = false; }
        });
        cc.eventManager.addListener(this._listener, this);

        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (self._busy) return;
                if (self._page !== 'menu') {
                    self._page = 'menu';
                    Lines7SoundEngine.playDeselect();
                    self._buildUI();
                    return;
                }
                l7LeavePopup(self);       // đang mở thì back lần hai = đóng (trong l7LeavePopup)
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _btnRect: function (act) {
        for (var i = 0; i < this._hit.length; i++) {
            if (this._hit[i].act === act) return this._hit[i];
        }
        return null;
    },

    /** Điểm (toạ độ tầng nội dung) -> toạ độ màn hình, cho kim cương bay đúng chỗ nút. */
    _toScreen: function (x, y) {
        var cf = this._cf;
        return cc.p(x * cf.f + cf.px, y * cf.f + cf.py);
    },

    _onButton: function (act) {
        var self = this;

        if (act.indexOf('page:') === 0) {
            this._page = act.slice(5);
            Lines7SoundEngine.playSelect();
            this._buildUI();
            return;
        }
        if (act === 'new')    { L7Profile.clearRun(); this._scene.startGame(null); return; }
        if (act === 'resume') { this._scene.startGame(L7Profile.loadRun()); return; }
        if (act === 'help')   { this._page = 'help'; Lines7SoundEngine.playSelect(); this._buildUI(); return; }

        if (act === 'back') {
            if (this._page !== 'menu') {
                this._page = 'menu';
                Lines7SoundEngine.playSelect();
                this._buildUI();
                return;
            }
            l7LeavePopup(this);
            return;
        }

        var cp = this._claimPt || cc.p(this._W / 2, this._H / 2);
        var from = this._toScreen(cp.x, cp.y);

        if (act === 'claim1') {
            var got = L7Profile.claimDaily(false);
            Analytics.logEvent('l7_daily_claim', 'count');
            this._flyGems(Math.ceil(got / 20), from.x, from.y, null, got);
            return;
        }
        if (act === 'claim2') {
            this._watchAd(function (ok) {
                if (!ok) return false;
                var g2 = L7Profile.claimDaily(true);
                Analytics.logEvent('l7_daily_claim_x2', 'count');
                self._flyGems(Math.ceil(g2 / 20), from.x, from.y, null, g2);
                return true;   // đã tự lo dựng lại, _watchAd khỏi dựng chồng
            });
            return;
        }
        if (act.indexOf('mis:') === 0) {
            var idx = parseInt(act.slice(4), 10);
            var mr = L7Profile.claimMission(idx, false);
            if (mr > 0) {
                Analytics.logEvent('l7_mission_claim', 'count');
                var b = this._btnRect(act);
                var p = b ? this._toScreen(b.x + b.w / 2, b.y + b.h / 2) : from;
                this._flyGems(Math.ceil(mr / 20), p.x, p.y, null, mr);
            } else {
                Lines7SoundEngine.playDenied();
                this._buildUI();
            }
            return;
        }
    },

    /**
     * Xem quảng cáo thưởng. Thân hàm đi qua CasualAds.afterAd: cb / _buildUI dựng lại cả sảnh,
     * mà lúc quảng cáo vừa đóng GL chưa chắc đã sẵn sàng (#535).
     */
    _watchAd: function (cb) {
        var self = this, settled = false, rewarded = false;
        this._busy = true;
        var settle = function () {
            if (settled) return;
            settled = true;
            self._busy = false;
            CasualAds.afterAd(function () {
                if (!cb(rewarded)) self._buildUI();
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) { this._busy = false; Lines7SoundEngine.playDenied(); }
    },

    /**
     * Banner sảnh neo TRÊN như trong ván. CasualAds.detachBanner chỉ gỡ listener chứ không ẩn
     * banner — vào ván thì GameLayer gắn lại ngay.
     */
    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'Lines7Lobby', function (h) {
            if (self._bannerH === h) return;
            self._bannerH = h;
            self._buildUI();
        });
        Lines7SoundEngine.music(0.38);   // nhạc nền khẽ ở sảnh, vào ván thì to lên (cùng bài, không phát lại)
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._super();
    }
});

/**
 * LEAVE GAME? riêng của Lines7 (04/11, anh: "Popup leave game vẫn chưa có mới, cần gì cứ nhờ codex vẽ") thay hộp chung
 * _showExitPopup (src/UI/Popups.js — KHÔNG sửa, mọi game casual dùng chung). Bố cục đo trên mockup m15 (Codex vẽ theo bộ
 * popup m10 / m11; scratch-mh/l7-reskin-art/xem/gui_0411/m15_leave_game_mockup.png): lớp đen mờ ~70 % CHỪA dải banner,
 * thẻ trắng 407 x 291, cửa + 3 bóng (lv_art) đè mép trên thẻ, "LEAVE GAME?" / "BACK TO THE GAME LIST", YES san hô +
 * NO xanh (mảnh 1:1 m15).
 *
 * Hành vi:
 *  - 05/11 BỎ cc.director.pause(): hộp chỉ mở ở SẢNH (không có ván nào để dừng) mà pause thì đóng băng cả quầng / sao
 *    lấp lánh của hộp lẫn nhịp nối nhạc nền (Lines7SoundEngine._mTick). Listener của hộp vẫn nuốt mọi cú chạm.
 *  - điếc 0,5 s đầu (cú chạm / back đang dở không lọt vào nút);
 *  - YES: GameUtils.backToMainScene(); NO hoặc chạm ngoài thẻ: đóng (rút 0,12 s, đang rút không nhận chạm);
 *  - gọi lần hai khi đang mở (phím back cứng) = đóng.
 *  - 05/11 hoạt cảnh: lớp mờ hiện dần, cả khối bung 0,55 -> 1,04 -> 1, rồi cửa / chữ / YES / NO nảy lên lần lượt; sau đó
 *    quầng vàng sau cửa thở + năm sao lấp lánh lệch nhịp quanh cửa, nút NO (ở lại) thở nhẹ.
 */
function l7LeavePopup(layer) {
    var F = L7_FX;
    if (layer._l7Leave) {
        layer._l7LeaveClose();
        return;
    }
    var W = layer._W, H = layer._H, bh = layer._bannerH || 0;
    var popup = new cc.Node();
    layer._l7Leave = popup;
    layer.addChild(popup, 200);

    var dim = L7Assets.quad(W, H - bh, [0, 0, 0], 0);
    popup.addChild(dim, 0);

    // tâm thẻ thấp hơn giữa vùng mờ 57 (m15); cả cụm cao 423 (cửa trên mép thẻ 277, thẻ dưới 145) — màn thấp thì dời
    var cx = W / 2, cy = (H - bh) / 2 - 57;
    if (cy + 285 > H - bh - 6) cy = H - bh - 6 - 285;
    if (cy - 150 < 6) cy = 156;
    var body = L7Assets.group();
    body.setPosition(cx, cy);
    popup.addChild(body, 1);

    // quầng vàng ấm sau cửa, NẰM DƯỚI thẻ: chỉ lộ quanh phần cửa nhô trên mép thẻ (mảnh `glow` có sẵn)
    var gl = L7Assets.spW('glow', 330);
    gl.setPosition(-2.6, 200);
    gl.setOpacity(150);
    body.addChild(gl, -1);
    L7Fx.fadeIn(gl, 0.12, 0.3);
    L7Fx.glowPulse(gl, 0.45, 245, 150, 1.0);

    body.addChild(L7Assets.slice9('card', 407.4, 290.9), 0);
    var art = L7Assets.art('lv_art');
    art.setPosition(-2.6, 172.4);
    body.addChild(art, 2);
    // chữ mockup hẹp hơn Inter: chọn cỡ cho bề ngang khớp (46: 458 / 446 px, cao 46 / 49 px), không ép chữ
    var t = L7Assets.txt('LEAVE GAME?', 46, L7_INK);
    t.setPosition(0, 35.1);
    body.addChild(t, 3);
    var sub = L7Assets.txt('BACK TO THE GAME LIST', 24, [112, 112, 112]);
    sub.setPosition(0, -14.1);
    body.addChild(sub, 3);

    var BTN = [['bt_yes', -91.5, -86.8, 'YES', 1.4], ['bt_no', 92.6, -87.2, 'NO', 1.1]], bg = [];
    for (var i = 0; i < BTN.length; i++) {
        var g = L7Assets.group();                  // khung + chữ là con một cụm: bung / thở cùng nhau
        g.setPosition(BTN[i][1], BTN[i][2]);
        body.addChild(g, 2);
        g.addChild(L7Assets.art(BTN[i][0]), 0);
        var bt = L7Assets.txt(BTN[i][3], 34, [255, 255, 255]);
        bt.setPosition(BTN[i][4], 1.4);
        g.addChild(bt, 1);
        bg.push(g);
    }

    // năm sao trắng ấm quanh cửa (trên nền mờ tối), lấp lánh lệch nhịp
    var TW = [[-128, 236, 30], [118, 214, 25], [-150, 166, 19], [146, 268, 21], [10, 300, 23]];
    for (var k = 0; k < TW.length; k++) {
        var tw = L7Assets.spW('spark', TW[k][2]);
        tw.setColor(cc.color(255, 232, 178));
        tw.setPosition(TW[k][0], TW[k][1]);
        body.addChild(tw, 4);
        L7Fx.twinkle(tw, 0.35 + k * 0.27, 0.3 + (k % 3) * 0.45);
    }

    // mở: lớp mờ + cả khối bung, rồi cửa / chữ / YES / NO nảy lên lần lượt; NO thở (gọi breathe TRƯỚC pop)
    L7Fx.popupIn(dim, body, 1);
    L7Fx.breathe(bg[1], 0.75, F.breathKs);
    var d = F.itemAt - 0.06;
    L7Fx.popItem(art, d); d += F.itemGap;
    L7Fx.popItem(t, d); d += F.itemGap;
    L7Fx.popItem(sub, d); d += F.itemGap;
    L7Fx.popItem(bg[0], d); d += F.itemGap;
    L7Fx.popItem(bg[1], d);

    function close() {
        if (layer._l7Leave !== popup) return;
        layer._l7Leave = null;                         // từ đây listener bên dưới nuốt chạm nhưng không làm gì
        L7Fx.popupOut(popup, dim, body, 1);
    }
    layer._l7LeaveClose = close;
    function inBtn(loc, k) {
        var sz = L7Assets.bodySize(BTN[k][0]);
        return Math.abs(loc.x - (cx + BTN[k][1])) <= sz.w / 2 + 4 && Math.abs(loc.y - (cy + BTN[k][2])) <= sz.h / 2 + 4;
    }
    var deafUntil = Date.now() + 500;
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            if (event && event.stopPropagation) event.stopPropagation();
            if (layer._l7Leave !== popup || Date.now() < deafUntil) return true;
            var loc = touch.getLocation();
            if (inBtn(loc, 0)) {
                layer._l7Leave = null;
                GameUtils.backToMainScene();
            } else if (inBtn(loc, 1)) {
                close();
            } else if (Math.abs(loc.x - cx) > 203.7 || loc.y < cy - 145.5 || loc.y > cy + 277) {
                close();                                   // chạm ngoài thẻ (cửa trên mép thẻ tính là trong)
            }
            return true;
        }
    }), popup);
}
