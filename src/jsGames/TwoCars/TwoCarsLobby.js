/**
 * TwoCarsLobby.js
 * SẢNH của Two Cars: cửa vào trước khi chơi, và là nơi mua / đổi CHỦ ĐỀ.
 *
 * Cùng lối với GalaxyWingLobby: TwoCarsGameScene.onEnter dựng sảnh này; PLAY gọi scene.startGame() để hoán sang
 * GameLayer. Nút back TRONG game (xem GameLayer) quay về đúng đây; nút back Ở sảnh mới hỏi rời hẳn ra danh sách game.
 *
 * Reskin 31/10/2026: dựng y mockup sảnh Beach anh duyệt (khổ dài 500 x 1078 đv): biển tên TWO CARS + BEST, khung xem
 * trước (đường + hai xe + vật ăn + vật né của CHỦ ĐỀ ĐANG CHỌN), nút PLAY, tiêu đề THEMES, lưới 4 thẻ chủ đề thay
 * bảng CAR SKINS cũ. Toạ độ dưới đây là toạ độ mockup; máy thấp hơn / có banner thì cả cụm co đều (k) và canh giữa
 * khoảng trống — xem _buildUI.
 *
 * Chứa cả popup điểm danh (TwoCarsDaily) để cụm giữ-chân nằm một chỗ.
 */

// Thẻ chủ đề + khung xem trước, đo trên mockup sảnh (khe cát giữa thẻ + ảnh phóng có vạch). Mảnh Codex viền dày và dải
// tên cao hơn mockup, nên dựng Scale9 với cap = đúng bề dày viền của mảnh CHỦ ĐỀ ĐANG NẠP (TC_UI_ART, px atlas,
// tools/tc_art.py in ra) rồi thu s lần: thẻ ngoài 229 x 149. Ô ảnh của thẻ = ngoài trừ viền * s / 1,8 (Beach 211,9 x
// 104,4, tâm cao hơn tâm thẻ 14,4 đv); ảnh thẻ (thumb_<t>, cắt từ mockup Beach, dùng chung) phủ ô + 3 đv mỗi bên.
var TC_CARD = { w: 229, h: 149, s: 0.75, pos: [[130, 352], [370.5, 352], [130, 195.2], [370.5, 195.2]] };
var TC_PREVIEW = { x: 251, y: 717.3, w: 438, h: 265.5, s: 0.55 };

// Số coin ví ĐANG HIỆN lần dựng sảnh trước (-1 = chưa hiện lần nào từ lúc vào Two Cars — TwoCarsGameScene.onEnter đặt
// lại). Dựng sảnh mà ví khác số này thì ví ĐẾM từ số cũ sang số mới: vào lần đầu đếm từ 0, chơi xong về đếm phần coin
// vừa kiếm, điểm danh / CHEAT đếm lên, mua chủ đề đếm xuống (anh 05/11: số phải đếm lên cho sống động).
var _tcCoinsShown = -1;

var TwoCarsLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = TC_FONT;
        this._hit = [];

        // Chiều cao banner ở ĐÁY, đơn vị thiết kế. 0 cho tới khi quảng cáo về — xem onEnter. Mọi thứ trong sảnh
        // dựng trong khoảng [banner, mép trên].
        this._bannerH = 0;
        // Tai thỏ / Dynamic Island (iOS dọc, đơn vị thiết kế; Android / portal cũ = 0): thanh trên (back / CHEAT / ví) và
        // khối nội dung neo mép trên đo từ H - _st. Nền sảnh vẫn phủ kín màn.
        this._st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        if (!(this._st > 0)) this._st = 0;

        this._theme = tcThemeUse(TCProfile.theme());

        this._bg = null;                                      // nền sảnh của chủ đề — _buildUI dựng (đổi chủ đề là đổi nền)
        this._ui = new cc.Node();
        this.addChild(this._ui, 2);

        // Hoạt cảnh (TC_FX): chế độ đang chạy ('intro' lượt vào / 'theme' đổi chủ đề / null), mốc bắt đầu (Date.now),
        // số giây đã qua lúc dựng lại giữa chừng; _coinDelay = ví chờ bấy nhiêu giây mới đếm (xu điểm danh còn bay).
        this._fxMode = null;
        this._fxT0 = 0;
        this._fxE = 0;
        this._coinDelay = 0;
        this._drift = [];

        TwoCarsSoundEngine.init();
        TwoCarsSoundEngine.music('lobby');
        this._buildUI('intro');
        this._initTouch();
        this._initKeyBack();
        this.scheduleUpdate();

        if (TCProfile.dailyStatus().canClaim) {
            var self = this;
            this.addChild(new TwoCarsDaily(function (from) { self._dailyDone(from); }), 200);
        }
        return true;
    },

    /**
     * Toạ độ mockup (màn 500 x 1078) neo theo MÉP TRÊN: Y(y) = H - (1078 - y) * k. Máy cao đúng 1078 thì y hệt
     * mockup; máy cao hơn thì phần dư dồn xuống đáy (bãi cát trống dưới hàng thẻ, chỗ banner); máy thấp hơn / có
     * banner thì cả khối co đều cho đáy hàng thẻ dưới (y ~120) vừa chạm mép banner + 6. Máy 16:9 có banner: k ~ 0,86.
     * Thanh trên (back + ví) giữ nguyên cỡ, ghim sát mép trên — đó là chỗ chạm.
     *
     * fx = 'intro' (vào sảnh) | 'theme' (vừa đổi chủ đề) | bỏ trống. Bỏ trống mà đang giữa một lượt hoạt cảnh (banner
     * về ngay lúc vào, điểm danh xong...) thì lượt đó chạy tiếp từ chỗ đang dở: cụm đã tới lượt đứng sẵn chỗ cuối, cụm
     * chưa tới lượt vẫn vào như thường. Mọi cụm dựng ở toạ độ CUỐI trước (ô chạm tính theo đó), hoạt cảnh chỉ dời đi
     * rồi đưa về — xem _fxIntro / _fxSwap / _fxLoops.
     */
    _buildUI: function (fx) {
        var W = this._W, H = this._H, F = TC_FX, HT = this._H - this._st;   // HT: mép trên dùng được (dưới tai thỏ)
        this._ui.removeAllChildren();
        this._hit = [];
        this._toast = null;
        this._demo = null;
        if (this._bg) this._bg.removeFromParent(true);
        this._bg = tcBgSprite(W, H);
        this.addChild(this._bg, 0);
        this._fxBegin(fx);
        var R = {};                                           // các cụm cho hoạt cảnh

        // Bệ dưới banner: banner là View Android nằm ĐÈ lên mặt GL, không có nền riêng — không có bệ thì quảng cáo
        // nằm thẳng trên bãi cát, nhìn như lỗi hiển thị.
        var bot = this._bannerH || 0;
        if (bot > 0) this._ui.addChild(new cc.LayerColor(cc.color(46, 30, 18), W, bot), 0);

        // hạt chủ đề trôi chậm sau mọi thứ của sảnh (update dời) — vật ăn của chủ đề đang nạp, thu nhỏ
        this._drift = [];
        for (var di = 0; di < F.drift; di++) {
            var dsp = tcObjSp(di % 2 ? 'coin_r' : 'coin_l');
            dsp.setScale(dsp.getScale() * (0.32 + 0.12 * (di % 3)));
            dsp.setOpacity(0);
            this._ui.addChild(dsp, 0);
            var dp = { sp: dsp, t: 0 };
            this._driftSpawn(dp);
            dp.t = -(this._fxMode === 'intro' ? 0.6 : 0) - di * F.driftLife / F.drift;
            this._drift.push(dp);
        }

        // ── thanh trên: back + ví (ghim mép trên, cỡ mockup) ──────────────
        // Cụm trái (back + CHEAT) và cụm phải (ví) là hai node riêng để trượt vào từ hai mép.
        var barL = new cc.Node();
        this._ui.addChild(barL, 3);
        // App "một game" trên iOS: không được rời game -> không dựng nút back (về danh sách game), không có ô chạm (anh 11/12)
        if (!(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame())) {
            var back = tcSpH('back', 50);
            back.setPosition(45, HT - 40);
            barL.addChild(back, 0);
            this._hit.push({ x: 0, y: HT - 70, w: 92, h: 70, act: 'back', node: back });
        }
        R.barL = barL;
        R.barLW = 80;

        var chip = tcSpH('coinchip', 47);
        var chipW = chip.getContentSize().width * chip.getScale();
        var barR = new cc.Node();                             // tâm = tâm ví: ví nảy (xu điểm danh bay tới) quanh tâm nó
        barR.setPosition(W - 5 - chipW / 2, HT - 38);
        this._ui.addChild(barR, 3);
        barR.addChild(chip, 0);
        var coins = TCProfile.coins();
        var ct = tcTxt('' + coins, tcFitSize('' + coins, chipW - 56, 26, 14), TC_INK, 2, TC_OUT);
        ct.setPosition(14, 1);
        barR.addChild(ct, 1);
        R.barR = barR;
        R.barRW = chipW + 10;
        this._chipHold = barR;
        this._coinX = W - 5 - chipW + 24;                     // đồng coin đầu trái của ví — đích xu bay
        this._coinY = HT - 38;

        // Nút CHEAT +1000 coin cạnh nút back — chỉ gói test (tcCheatOn). Mảnh chip giá (gỗ + đồng coin đầu trái).
        if (tcCheatOn()) {
            var qw = 132, qh = 32, qx = 100 + qw / 2;
            var qb = tcNineCap('chip_price', qw, qh, [38, 12, 14, 12], qh / 41 * TC_ART_S);
            qb.setPosition(qx, HT - 40);
            barL.addChild(qb, 1);
            var ql = tcTxt('CHEAT +' + TC_CHEAT_COINS, 15, TC_INK, 2, TC_OUT);
            ql.setPosition(qx + 13, HT - 39);
            barL.addChild(ql, 2);
            this._hit.push({ x: qx - qw / 2, y: HT - 62, w: qw, h: 44, act: 'cheat', node: qb });
            R.barLW = qx + qw / 2 + 12;
        }

        // Ví đếm từ số đang hiện lần trước sang số thật (lượt vào: lúc thanh trên vừa trượt tới; xu điểm danh đang
        // bay: lúc xu tới ví).
        var cFrom = _tcCoinsShown < 0 ? 0 : _tcCoinsShown, cw0 = this._fxWait(F.coinAt);
        _tcCoinsShown = coins;
        tcFxCount(ct, cFrom, coins, this._coinDelay || (cw0 > 0 ? cw0 : 0), F.countDur,
                  function (v) { return '' + v; });

        // ── khối nội dung ─────────────────────────────────────────────────
        var k = Math.min(1, (HT - bot - 6) / (1078 - 118), W / 500);
        this._k = k;
        var X = function (x) { return W / 2 + (x - 250) * k; };
        var Y = function (y) { return HT - (1078 - y) * k; };
        this._Y = Y;

        // biển tên + vương miện / BEST trên tấm ván dưới (tấm ván để trống sẵn trong ảnh) — một cụm, tâm = tâm biển
        var lx = X(255.5), ly = Y(940.3);
        var lg = new cc.Node();
        lg.setPosition(lx, ly);
        this._ui.addChild(lg, 1);
        var logo = tcSpW('logo', 392 * k);
        lg.addChild(logo, 0);
        var best = this._loadBest(), str = 'BEST ' + best, sz = Math.round(22 * k);
        var tw = str.length * sz * 0.5, cw = 26 * k, gx = lx - (tw + cw) / 2;
        var crown = tcSpH('crown', 20 * k);
        crown.setPosition(gx + cw / 2 - 2 * k - lx, Y(891) - ly);
        lg.addChild(crown, 1);
        var bt = tcTxt(str, sz, TC_INK, 2, TC_OUT);
        bt.setAnchorPoint(cc.p(0, 0.5));
        bt.setPosition(gx + cw + 2 * k - lx, Y(890) - ly);
        lg.addChild(bt, 1);
        R.logo = lg; R.logoW = 392 * k; R.crown = crown; R.crownK = crown.getScale(); R.best = bt; R.bestN = best;

        this._preview(X(TC_PREVIEW.x), Y(TC_PREVIEW.y), k);
        R.frame = this._prevFrame;

        var play = tcSpW('play', 373 * k);
        play.setPosition(X(254.5), Y(528.5));
        this._ui.addChild(play, 1);
        var ps = play.getContentSize(), pk = play.getScale();
        this._hit.push({ x: X(254.5) - ps.width * pk / 2, y: Y(528.5) - ps.height * pk / 2,
                         w: ps.width * pk, h: ps.height * pk, act: 'play', node: play });
        // vầng sáng: bản sao PLAY cộng sáng nằm ngay dưới, thỉnh thoảng loé to ra rồi tắt (_fxLoops)
        var halo = tcSpW('play', 373 * k);
        halo.setPosition(X(254.5), Y(528.5));
        halo.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        halo.setOpacity(0);
        this._ui.addChild(halo, 0);
        R.play = play; R.playK = pk; R.playW = 373 * k; R.halo = halo;

        var th = tcSpW('themes', 255 * k);
        th.setPosition(X(249), Y(448.5));
        this._ui.addChild(th, 1);
        R.title = th;

        var defs = TCProfile.THEMES, pos = TC_CARD.pos;
        R.cards = [];
        R.cardW = TC_CARD.w * k;
        for (var i = 0; i < defs.length && i < 4; i++) {
            var cd = this._card(defs[i], X(pos[i][0]), Y(pos[i][1]), k);
            R.cards.push(cd.node);
            if (cd.crown) { R.sel = cd.node; R.selCrown = cd.crown; }
        }

        if (this._fxMode === 'intro') this._fxIntro(R);
        else if (this._fxMode === 'theme') this._fxSwap(R);
        this._fxLoops(R);
    },

    // ── hoạt cảnh sảnh (anh 05/11) ──────────────────────────────────────

    /** Ghi chế độ hoạt cảnh của lượt dựng này + số giây đã qua (dựng lại giữa chừng). Xem _buildUI. */
    _fxBegin: function (fx) {
        var now = Date.now();
        if (fx) {
            this._fxMode = fx;
            this._fxT0 = now;
        } else if (this._fxMode) {
            var end = this._fxMode === 'intro' ? TC_FX.introEnd : TC_FX.swapEnd;
            if (now - this._fxT0 > end * 1000) this._fxMode = null;
        }
        var e = this._fxMode ? (now - this._fxT0) / 1000 : 0;
        this._fxE = e < 0.05 ? 0 : e;                         // dựng lại ngay trong khung vào (banner có sẵn) = từ đầu
    },

    /** Còn bao lâu tới mốc `t` của lượt hoạt cảnh; -1 = không chạy (không có lượt, hoặc mốc đã qua: đứng sẵn chỗ cuối). */
    _fxWait: function (t) {
        if (!this._fxMode) return -1;
        var r = t - this._fxE;
        return r < -0.001 ? -1 : Math.max(0, r);
    },

    /**
     * Lượt VÀO sảnh (~0,9 s), kiểu xe đua: thanh trên trượt từ hai mép; biển tên rơi xuống kéo bóng mờ, chạm thì toé hạt
     * chủ đề hai bên + vương miện / BEST bung, số BEST đếm lên; khung xem trước co về (demo phanh từ x3 + hai xe lao
     * lên — xem _demoStep); PLAY trượt từ ngoài mép trái vào kéo bóng mờ; chữ THEMES bung; 4 thẻ trượt vào so le, cột
     * trái từ trái, cột phải từ phải. Cú phanh nảy = easeBackOut. Không chặn chạm: ô chạm đã ở toạ độ cuối.
     */
    _fxIntro: function (R) {
        var F = TC_FX, k = this._k, W = this._W, ui = this._ui, w, i;
        if ((w = this._fxWait(F.barAt)) >= 0) {
            tcFxSlide(R.barL, w, -R.barLW, 0, F.barDur);
            tcFxSlide(R.barR, w + 0.04, R.barRW, 0, F.barDur);
        }
        if ((w = this._fxWait(F.logoAt)) >= 0) {
            var lp = R.logo.getPosition(), dy = F.logoDy * k, lw = R.logoW;
            tcFxGhosts(ui, 0, function () { return tcSpW('logo', lw); }, lp.x, lp.y + dy, lp.x, lp.y, w, F.logoDur);
            tcFxSlide(R.logo, w, 0, dy, F.logoDur);
            // easeBackOut qua đích ở ~42% thời lượng: lúc đó toé hạt ở hai chân biển
            tcFxLater(R.logo, w + F.logoDur * 0.42, function () {
                tcFxBurst(ui, 2, lp.x - lw * 0.3, lp.y - 34 * k, 6, 64 * k, 0.42);
                tcFxBurst(ui, 2, lp.x + lw * 0.3, lp.y - 34 * k, 6, 64 * k, 0.42);
            });
        }
        if ((w = this._fxWait(F.bestAt)) >= 0) {
            tcFxPop(R.crown, w, 0.2, F.pop);
            tcFxPop(R.best, w + 0.05, 0.4, F.pop);
            tcFxCount(R.best, 0, R.bestN, w + 0.05, F.countDur, function (v) { return 'BEST ' + v; });
        }
        // easeOut, KHÔNG easeBackOut: khung co nhỏ hơn 1 dù một khung hình là mép ô cắt đường lòi ra ngoài viền
        if ((w = this._fxWait(F.frameAt)) >= 0) tcFxPop(R.frame, w, 1.05, F.frameDur, cc.easeOut(2.2));
        if ((w = this._fxWait(F.playAt)) >= 0) {
            var pp = R.play.getPosition(), off = -(pp.x + R.playW / 2 + 12), pw = R.playW;
            tcFxGhosts(ui, 0, function () { return tcSpW('play', pw); }, pp.x + off, pp.y, pp.x, pp.y, w, F.playDur);
            tcFxSlide(R.play, w, off, 0, F.playDur);
        }
        if ((w = this._fxWait(F.titleAt)) >= 0) tcFxPop(R.title, w, F.popFrom, F.pop);
        for (i = 0; i < R.cards.length; i++) {
            if ((w = this._fxWait(F.cardAt + i * F.cardGap)) < 0) continue;
            var cp = R.cards[i].getPosition();
            var dx = cp.x < W / 2 ? -(cp.x + R.cardW / 2 + 12) : (W - cp.x + R.cardW / 2 + 12);
            tcFxSlide(R.cards[i], w, dx, 0, F.cardDur);
        }
    },

    /**
     * Vừa đổi / mua chủ đề (cả sảnh dựng lại bằng bộ ảnh mới): biển tên nảy nhẹ, khung xem trước co về + demo phanh,
     * hai xe mới lao lên; thẻ vừa chọn bung + toé hạt của chủ đề mới; PLAY bung. Các thẻ khác đứng yên.
     */
    _fxSwap: function (R) {
        var F = TC_FX, k = this._k;
        if (this._fxE > 0) return;                            // dựng lại giữa lượt đổi (banner): đứng sẵn chỗ cuối
        tcFxSlide(R.logo, 0, 0, F.swapDy * k, F.logoDur * 0.8);
        tcFxPop(R.frame, 0, 1.05, F.frameDur, cc.easeOut(2.2));
        tcFxPop(R.play, 0.06, 0.85, F.pop);
        if (R.sel) {
            tcFxPop(R.sel, 0.03, 0.82, F.pop);
            var sp = R.sel.getPosition();
            tcFxBurst(this._ui, 5, sp.x, sp.y, 10, 120 * k, 0.5);
        }
    },

    /**
     * Vòng lặp nhẹ sau lượt vào (bắt đầu khi lượt vào / đổi xong; không có lượt thì chạy ngay): PLAY thở 1 <-> 1,05 +
     * vầng sáng loé mỗi 3,2 s; biển tên nhấp nhô; vương miện BEST nảy, vương miện thẻ đang chọn lắc. Mọi vòng treo trên
     * chính node của nó (repeatForever ngoài cùng, tạo ngay lúc runAction) — dựng lại sảnh là chết theo node.
     */
    _fxLoops: function (R) {
        var F = TC_FX, k = this._k;
        var end = this._fxMode === 'intro' ? F.introEnd : (this._fxMode === 'theme' ? F.swapEnd : 0);
        var w = Math.max(0, end - this._fxE);

        var play = R.play, pk = R.playK, halo = R.halo;
        tcFxLater(play, w, function () { tcFxBreath(play, pk, pk); });
        halo.runAction(cc.repeatForever(cc.sequence(
            cc.delayTime(F.halo - F.haloDur),
            cc.callFunc(function () { halo.setScale(pk); halo.setOpacity(F.haloOp); }),
            cc.spawn(cc.scaleTo(F.haloDur, pk * F.haloK).easing(cc.easeOut(2)), cc.fadeTo(F.haloDur, 0)))));

        var lg = R.logo, fd = F.floatDy * k;
        tcFxLater(lg, w, function () {
            lg.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(F.float, cc.p(0, fd)).easing(cc.easeSineInOut()),
                cc.moveBy(F.float, cc.p(0, -fd)).easing(cc.easeSineInOut()))));
        });

        var cr = R.crown, cs = R.crownK;
        tcFxLater(cr, w, function () {
            cr.runAction(cc.repeatForever(cc.sequence(cc.delayTime(F.crown),
                cc.scaleTo(0.12, cs * 1.3).easing(cc.easeSineOut()), cc.scaleTo(0.25, cs).easing(cc.easeBackOut()))));
        });
        if (R.selCrown) {
            var sc = R.selCrown;
            tcFxLater(sc, w + 0.4, function () {
                sc.runAction(cc.repeatForever(cc.sequence(cc.delayTime(F.crown * 0.8),
                    cc.rotateTo(0.1, -14), cc.rotateTo(0.16, 12), cc.rotateTo(0.12, 0))));
            });
        }
    },

    /** Đặt lại một hạt trôi: chỗ ngẫu nhiên trong vùng sảnh (trên banner), pha lắc + xoay riêng. */
    _driftSpawn: function (p) {
        var bot = this._bannerH || 0;
        p.t = 0;
        p.x = 20 + Math.random() * (this._W - 40);
        p.y = bot + 30 + Math.random() * Math.max(10, this._H - bot - 160);
        p.ph = Math.random() * 6.283;
        p.r0 = Math.random() * 360;
        p.vr = (Math.random() - 0.5) * 70;
    },

    /** Hạt trôi: lên chậm TC_FX.driftRise đv trong một đời, lắc ngang nhẹ, hiện dần rồi tắt dần, hết đời thì sinh chỗ khác. */
    _driftStep: function (dt) {
        var F = TC_FX, ds = this._drift, k = this._k || 1;
        for (var i = 0; i < ds.length; i++) {
            var p = ds[i];
            p.t += dt;
            if (p.t < 0) continue;
            if (p.t >= F.driftLife) this._driftSpawn(p);
            var u = p.t / F.driftLife;
            p.sp.setPosition(p.x + Math.sin(u * 6.283 + p.ph) * 8 * k, p.y + F.driftRise * k * u);
            p.sp.setOpacity(Math.round(F.driftOp * Math.sin(Math.PI * u)));
            p.sp.setRotation(p.r0 + p.vr * p.t);
        }
    },

    /**
     * Điểm danh xong (TwoCarsDaily._finish): dựng lại sảnh cho ví mới, xu bay từ ô hôm nay về ví, ví chờ xu tới mới
     * đếm. `from` = tâm ô hôm nay (toạ độ sảnh), null = không có ô (popup dựng tay trong harness).
     */
    _dailyDone: function (from) {
        this._coinDelay = from ? TC_FX.fly : 0;
        this._buildUI();
        this._coinDelay = 0;
        if (from) this._flyCoins(from.x, from.y);
    },

    /** TC_FX.flyN đồng coin bay so le từ (x, y) về đồng coin đầu ví; ví nảy lúc đồng đầu tới và lúc đồng cuối tới. */
    _flyCoins: function (x, y) {
        var F = TC_FX;
        for (var i = 0; i < F.flyN; i++) {
            var c = tcSpH('coin', 26), s = c.getScale();
            c.setPosition(x + (Math.random() - 0.5) * 44, y + (Math.random() - 0.5) * 30);
            c.setScale(s * 0.7);
            this.addChild(c, 210);
            c.runAction(cc.sequence(cc.delayTime(i * F.flyGap),
                cc.spawn(cc.moveTo(F.fly, cc.p(this._coinX, this._coinY)).easing(cc.easeSineIn()), cc.scaleTo(F.fly, s)),
                cc.removeSelf()));
        }
        var bump = function () {
            return cc.sequence(cc.scaleTo(0.07, 1.14), cc.scaleTo(0.2, 1).easing(cc.easeBackOut()));
        };
        this._chipHold.runAction(cc.sequence(cc.delayTime(F.fly), bump(),
            cc.delayTime(Math.max(0, (F.flyN - 1) * F.flyGap - 0.27)), bump()));
    },

    /**
     * Khung xem trước: một mẩu ĐƯỜNG THẬT của chủ đề đang chọn (thu 0,9 lần cho làn khớp mockup) CHẠY DEMO lặp mãi:
     * đường cuộn, vật ăn / vật né rơi xuống hai bên, hai xe tự đổi làn ăn vật ăn và né vật né (anh 31/10: "làm action
     * car di chuyển né và ăn lặp đi lặp lại cho sinh động"). Đổi chủ đề thì khung đổi theo, nên nó cũng là ô xem
     * trước lớn nhất của cửa hàng ngay bên dưới.
     *
     * Cắt bằng ccui.Layout scissor đúng ô trống của khung (góc bo của ô do viền gỗ khung che, khung nằm trên). Layout
     * đứng yên, chỉ con bên trong di chuyển — scissor không theo khi chính Layout di chuyển (ccui-layout-z-am-va-
     * scissor). Mọi thứ là sprite dời vị trí mỗi khung, không DrawNode. Trạng thái nằm ở this._demo, _buildUI dựng
     * lại thì demo dựng lại từ đầu (update() chạy theo cái mới).
     */
    _preview: function (fx, fy, k) {
        var t = this._theme, ra = TC_ROAD_ART[t], P = TC_PREVIEW, cap = tcUiArt().frame;
        var bw = (cap[0] + cap[2]) * P.s / TC_ART_S, bh = (cap[1] + cap[3]) * P.s / TC_ART_S;
        var zs = 0.9 * k;                                     // cỡ đường xem trước / cỡ trong game
        var ww = (P.w - bw) * k + 4, wh = (P.h - bh) * k + 4; // ô trống của khung + lọt 2 đv dưới viền
        var x0 = fx - ww / 2, y0 = fy - wh / 2;

        var clip = new ccui.Layout();
        clip.setContentSize(cc.size(ww, wh));
        clip.setPosition(x0, y0);
        clip.setClippingEnabled(true);
        clip.setClippingType(ccui.Layout.CLIPPING_SCISSOR);
        this._ui.addChild(clip, 1);
        // con lùi (-x0, -y0): bên trong vẫn là toạ độ màn hình
        var inner = new cc.Node();
        inner.setPosition(-x0, -y0);
        clip.addChild(inner, 0);

        // đường: ảnh của chủ đề, phủ cả bề ngang mặt đường (500 đv * zs, rộng hơn ô), xếp chồng đủ cao + 1 khúc
        var file = tcRoadFile(t), tiles = [];
        var first = new cc.Sprite(file), cs = first.getContentSize();
        var sc = cs.width > 0 ? 500 * zs / cs.width : zs / TC_ROAD_K;
        var tileH = (cs.height > 0 ? cs.height * sc : ra.h * zs) - 1;
        for (var i = 0; i < Math.ceil(wh / tileH) + 1; i++) {
            var sp = i === 0 ? first : new cc.Sprite(file);
            sp.setAnchorPoint(cc.p(0.5, 0));
            sp.setScale(sc);
            inner.addChild(sp, 0);
            tiles.push(sp);
        }

        var lw = (ra.r - ra.l) / 4, lx = [];
        for (var j = 0; j < 4; j++) lx.push(fx + (ra.l + lw * (j + 0.5) - 250) * zs);
        var carY = this._Y(670), cars = [];
        for (var c = 0; c < 2; c++) {
            var car = tcObjSp(c === 0 ? 'car_l' : 'car_r');
            car.setScale(0.85 / 0.9 * zs / TC_ART_SC);
            inner.addChild(car, 2);
            var lane = c === 0 ? 1 : 2;                       // làn trong, như mockup
            cars.push({ sp: car, lanes: c === 0 ? [0, 1] : [2, 3], lane: c === 0 ? 1 : 0, from: lx[lane], to: lx[lane],
                        x: lx[lane], y: carY, t: 1 });
        }

        var fr = tcNineCap('frame', P.w * k, P.h * k, cap, P.s * k);
        fr.setPosition(fx, fy);
        this._ui.addChild(fr, 3);
        this._prevFrame = fr;

        // Tốc độ = nhịp mở màn của ván thật (TC_SPEED_0) theo cỡ thu nhỏ zs — anh 31/10: demo chạy nhanh hơn.
        this._demo = {
            inner: inner, tiles: tiles, tileH: tileH, x: fx, y0: y0 - 2, scroll: 0, k: k, zs: zs,
            v: TC_SPEED_0 * zs, top: y0 + wh + 40 * k, bot: y0 - 40 * k, carY: carY, lx: lx, cars: cars, objs: [],
            parts: [], next: [0.15, 0.5], so: 0.78 * zs / TC_ART_SC
        };
        // khung hình đầu đã có vật trên đường, không phải chờ ~1 giây đường trống
        for (var q = 0; q < 90; q++) this._demoStep(1 / 30);
        // lượt vào / đổi chủ đề: demo phanh + xe lao lên (xem _demoStep), chạy tiếp từ chỗ dở nếu dựng lại giữa chừng
        if (this._fxMode && this._fxE < TC_FX.boostDur) this._demo.fx = { t: this._fxE };
    },

    /** Một nhịp demo (update gọi mỗi khung). */
    _demoStep: function (dt) {
        var d = this._demo;
        if (!d) return;
        var k = d.k, i, o, v = d.v, lift = [0, 0];
        if (d.fx) {
            // Lượt vào sảnh / vừa đổi chủ đề (TC_FX): đường cuộn nhanh gấp `boost` rồi phanh dần về nhịp demo (bậc hai,
            // chậm dần đều như phanh xe); hai xe lao từ dưới khung lên chỗ đứng, phanh nảy (backOut), xe phải trễ một
            // nhịp. Chỉ đổi tốc độ cuộn + chỗ vẽ xe, không đụng luật lái demo.
            var F = TC_FX, ft = (d.fx.t += dt), u = Math.min(1, ft / F.boostDur);
            v *= 1 + (F.boost - 1) * (1 - u) * (1 - u);
            for (var li = 0; li < 2; li++) {
                var cu = Math.max(0, Math.min(1, (ft - li * F.carGap) / F.carIn));
                lift[li] = -F.carDy * k * (1 - tcBackOut(cu));
            }
            if (u >= 1 && ft >= F.carIn + F.carGap) d.fx = null;
        }
        d.scroll += v * dt;
        var off = d.scroll % d.tileH;
        for (i = 0; i < d.tiles.length; i++) d.tiles[i].setPosition(d.x, d.y0 + i * d.tileH - off);

        for (var c = 0; c < 2; c++) {
            // sinh hàng: một vật, hoặc cặp ăn + né (không bao giờ hai vật cùng loại một hàng — vô nghiệm)
            d.next[c] -= dt;
            if (d.next[c] <= 0) {
                d.next[c] = 0.6 + Math.random() * 0.4;
                var lane = Math.random() < 0.5 ? 0 : 1, r = Math.random();
                if (r < 0.3) {
                    this._demoObj(c, lane, 'c');
                    this._demoObj(c, 1 - lane, 's');
                } else {
                    this._demoObj(c, lane, r < 0.72 ? 'c' : 's');
                }
            }
            // lái: vật gần nhất chưa qua -> vật ăn thì sang làn nó, vật né thì sang làn kia
            var car = d.cars[c], tgt = null;
            for (i = 0; i < d.objs.length; i++) {
                o = d.objs[i];
                if (o.side !== c || o.done || o.y < d.carY - 30 * k) continue;
                if (!tgt || o.y < tgt.y) tgt = o;
            }
            if (tgt && car.t >= 1 && tgt.y - d.carY < 150 * k) {
                var want = tgt.kind === 'c' ? tgt.lane : 1 - tgt.lane;
                // làn muốn sang còn vật né ngang thân xe (vừa né xong, chưa trôi hết) thì chờ: game tha va chạm
                // sát mép nhưng ở demo nhìn như xe cán lên thùng
                for (i = 0; i < d.objs.length; i++) {
                    o = d.objs[i];
                    if (o.side === c && o.kind === 's' && o.lane === want && Math.abs(o.y - d.carY) < 74 * k) want = car.lane;
                }
                if (want !== car.lane) {
                    car.lane = want;
                    car.from = car.x;
                    car.to = d.lx[car.lanes[want]];
                    car.t = 0;
                }
            }
            var rot = 0;
            if (car.t < 1) {
                car.t = Math.min(1, car.t + dt / TC_SWITCH_T);
                car.x = car.from + (car.to - car.from) * tcEaseOut(car.t);
                rot = (car.to - car.from) / (d.lx[1] - d.lx[0]) * Math.sin(Math.PI * car.t) * 12;
            }
            car.y = d.carY + lift[c];
            car.sp.setPosition(car.x, car.y);
            car.sp.setRotation(rot);
        }

        for (i = d.objs.length - 1; i >= 0; i--) {
            o = d.objs[i];
            o.y -= v * dt;
            var cr = d.cars[o.side];
            if (!o.done && o.kind === 'c' && Math.abs(o.y - cr.y) < 26 * k && Math.abs(o.x - cr.x) < 30 * k) {
                o.done = true;
                o.pop = 1;
                this._demoBurst(o.x, o.y, o.side === 0 ? 'coin_l' : 'coin_r');
            }
            if (o.done) {
                // cùng nhịp nảy + mờ của vật ăn trong ván (TwoCarsGameLayer._sync)
                o.pop -= dt * 4;
                if (o.pop <= 0 || o.y < d.bot) { o.sp.removeFromParent(); d.objs.splice(i, 1); continue; }
                o.sp.setScale(d.so * (1 + (1 - o.pop) * 1.1));
                o.sp.setOpacity(Math.round(o.pop * 200));
            } else if (o.y < d.bot) {
                o.sp.removeFromParent();
                d.objs.splice(i, 1);
                continue;
            }
            o.sp.setPosition(o.x, o.y);
        }

        for (i = d.parts.length - 1; i >= 0; i--) {
            var p = d.parts[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.90;
            p.vy = p.vy * 0.90 - 260 * d.zs * dt;
            p.life -= dt * 1.9;
            if (p.life <= 0) { p.sp.removeFromParent(); d.parts.splice(i, 1); continue; }
            p.sp.setPosition(p.x, p.y);
            p.sp.setScale(p.s * (0.5 + 0.5 * p.life));
            p.sp.setRotation(p.sp.getRotation() + p.vr * dt);
            p.sp.setOpacity(Math.round(235 * p.life));
        }
    },

    /** Hạt bắn khi xe demo ăn — y như TwoCarsGameLayer._burst (10 mảnh của chính vật vừa ăn), thu theo zs. */
    _demoBurst: function (x, y, frame) {
        var d = this._demo;
        for (var n = 0; n < 10; n++) {
            var a = Math.random() * Math.PI * 2, v = (90 + Math.random() * 170) * d.zs;
            var sp = tcObjSp(frame), s = (0.15 + Math.random() * 0.14) * d.zs / TC_ART_SC;
            sp.setScale(s);
            sp.setRotation(Math.random() * 360);
            sp.setPosition(x, y);
            d.inner.addChild(sp, 3);
            d.parts.push({ sp: sp, x: x, y: y, s: s, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                           vr: (Math.random() * 2 - 1) * 540, life: 1 });
        }
    },

    _demoObj: function (side, lane, kind) {
        var d = this._demo;
        var sp = tcObjSp((kind === 'c' ? 'coin_' : 'box_') + (side === 0 ? 'l' : 'r'));
        sp.setScale(d.so);
        var x = d.lx[d.cars[side].lanes[lane]];
        sp.setPosition(x, d.top);
        d.inner.addChild(sp, 1);
        d.objs.push({ side: side, lane: lane, kind: kind, x: x, y: d.top, done: false, pop: 0, sp: sp });
    },

    update: function (dt) {
        if (dt > 0.05) dt = 0.05;
        this._demoStep(dt);
        this._driftStep(dt);
    },

    /**
     * Một thẻ chủ đề: ảnh chụp chủ đề (hai xe trên đường của nó) lọt sau khung gỗ, tên ở dải gỗ dưới, bên phải dải:
     *   đang dùng  — vương miện + chữ SELECTED vàng TRƠN, không nền, khung thẻ vàng sáng. KHÔNG phải nút: anh 31/10
     *                "trạng thái selected hiển thị màu khác use, tránh cảm giác như btn bấm được" (bản trước dùng chip
     *                xanh lá, cùng màu nút USE ngay thẻ bên cạnh).
     *   đã mua     — nút xanh USE (bấm được thật).
     *   chưa mua   — chip gỗ giá + coin.
     * Chạm cả thẻ là chọn / mua. Trả { node: cụm thẻ, crown: vương miện thẻ đang chọn | null } cho hoạt cảnh.
     */
    _card: function (def, px, py, k) {
        var C = TC_CARD, ua = tcUiArt(), c0 = ua.card, id = def.id;
        var owned = TCProfile.ownsTheme(id), sel = (TCProfile.theme() === id);
        // Cả thẻ là MỘT cụm tâm (px, py) — mọi mảnh đặt theo toạ độ trong cụm (cx = cy = 0) để trượt vào / bung cùng
        // nhau (hoạt cảnh sảnh 05/11). Toạ độ trên màn y như trước; ô chạm vẫn tính theo (px, py).
        var g = new cc.Node();
        g.setPosition(px, py);
        this._ui.addChild(g, 2);
        var cx = 0, cy = 0, crown = null;
        // ô ảnh của thẻ thường (đv, chưa nhân k): cỡ + độ lệch tâm, tính từ viền mảnh chủ đề đang nạp
        var f = C.s / TC_ART_S;
        var ww = C.w - (c0[0] + c0[2]) * f, wh = C.h - (c0[1] + c0[3]) * f;
        var wx = (c0[0] - c0[2]) * f / 2, wy = (c0[3] - c0[1]) * f / 2;
        var thumb = tcSp('thumb_' + id), ts = thumb.getContentSize();
        if (ts.width > 0) thumb.setScale((ww + 6) * k / ts.width, (wh + 6) * k / ts.height);
        thumb.setPosition(cx + wx * k, cy + wy * k);
        g.addChild(thumb, 1);
        // Thẻ đang chọn: viền sáng, ô ảnh trùng hệt ô của thẻ thường (cỡ ngoài cộng phần viền dày hơn).
        var cw = C.w, ch = C.h, cap = c0, dy = 0;
        if (sel) {
            cap = ua.cardOn;
            cw = C.w + (cap[0] + cap[2] - c0[0] - c0[2]) * f;
            ch = C.h + (cap[1] + cap[3] - c0[1] - c0[3]) * f;
            dy = ((cap[1] - c0[1]) - (cap[3] - c0[3])) * f / 2;
        }
        var fr = tcNineCap(sel ? 'card_on' : 'card', cw * k, ch * k, cap, C.s * k);
        fr.setPosition(cx, cy + dy * k);
        g.addChild(fr, 2);

        // dòng tên giữa dải dưới của thẻ (dải = viền dưới của mảnh), Beach: tâm thẻ - 55
        var y = cy - (C.h / 2 - c0[3] * f / 2 - 1.2) * k;
        var nm = tcTxt(def.name, Math.round(20 * k), TC_INK, 2, TC_OUT);
        nm.setAnchorPoint(cc.p(0, 0.5));
        nm.setPosition(cx - (C.w / 2 - 24.5) * k, y);
        g.addChild(nm, 3);

        var w, chip, lb, right;
        if (sel) {
            var fs = Math.round(15 * k), tr = cx + (C.w / 2 - 12) * k;
            lb = tcTxt('SELECTED', fs, TC_GOLD, 2, TC_OUT);
            lb.setAnchorPoint(cc.p(1, 0.5));
            lb.setPosition(tr, y + 1);
            // vương miện ngay trước chữ; bề ngang chữ ước 0,5 cỡ chữ / ký tự (font tải từ CDN, đo chưa chắc có số)
            crown = tcSpH('crown', 17 * k);
            crown.setPosition(tr - 8 * fs * 0.5 - 14 * k, y + 2);
            g.addChild(crown, 3);
            g.addChild(lb, 4);
            chip = null;
        } else if (owned) {
            w = 72 * k; right = cx + (C.w / 2 - 10) * k;
            chip = tcNine('chip_sel', w, 26 * k);         // nút USE xanh của tờ sảnh chủ đề
            lb = tcTxt('USE', Math.round(15 * k), TC_INK, 2, TC_OUT_G);
            lb.setPosition(right - w / 2, y + 1);
        } else {
            w = 89 * k; right = cx + (C.w / 2 - 9.3) * k;
            chip = tcNine('chip_price', w, 26 * k);
            lb = tcTxt('' + def.cost, Math.round(16 * k), TC_INK, 2, TC_OUT);
            lb.setPosition(right - w / 2 + 13 * k, y + 1);
        }
        if (chip) {
            chip.setPosition(right - w / 2, y);
            g.addChild(chip, 3);
            g.addChild(lb, 4);
        }

        this._hit.push({ x: px - C.w / 2 * k, y: py - C.h / 2 * k, w: C.w * k, h: C.h * k, act: 'theme:' + id, node: fr });
        return { node: g, crown: crown };
    },

    /**
     * Dòng báo thiếu coin trong khung xem trước: chữ trắng trên dải gỗ có đồng coin (mảnh coinchip, Scale9 giữ nguyên
     * đầu coin), nảy ra + lắc rồi tự gỡ. Anh 31/10: chỉ hiện lần bấm đầu — node cũ tự removeSelf nhưng this._toast vẫn
     * trỏ vào nó, lần sau removeFromParent trên node JSB đã nhả ném lỗi giữa hàm. Giờ node tự xoá tham chiếu trước
     * khi gỡ, còn sống thì gỡ để dựng dòng mới (bấm liên tục vẫn nảy lại mỗi lần).
     */
    _say: function (str) {
        var self = this, old = this._toast;
        this._toast = null;
        if (old) { try { old.stopAllActions(); old.removeFromParent(); } catch (e) {} }
        var t = tcTxt(str, tcFitSize(str, this._W - 140, 22, 14), TC_INK, 2, TC_OUT);
        var tw = t.getContentSize().width, h = 46, coin = 88 * h / 85;   // coin = đầu trái giữ nguyên của mảnh
        var w = coin + 10 + tw + 22;
        var node = new cc.Node();
        node.setPosition(this._W / 2, this._Y(752));                // nửa trên khung xem trước, không che xe
        node.addChild(tcNineCap('coinchip', w, h, [88, 20, 26, 20], h / 85 * TC_ART_S), 0);
        t.setPosition(-w / 2 + coin + 10 + tw / 2, 1);
        node.addChild(t, 1);
        node.setScale(0.5);
        this._ui.addChild(node, 20);
        node.runAction(cc.sequence(
            cc.scaleTo(0.14, 1).easing(cc.easeBackOut()),
            cc.moveBy(0.05, cc.p(7, 0)), cc.moveBy(0.08, cc.p(-14, 0)), cc.moveBy(0.08, cc.p(14, 0)),
            cc.moveBy(0.05, cc.p(-7, 0)),
            cc.delayTime(1.3),
            cc.scaleTo(0.1, 0.01),
            cc.callFunc(function () { if (self._toast === node) self._toast = null; }),
            cc.removeSelf()));
        this._toast = node;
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
     * Phím back cứng — cùng một việc với nút BACK trên màn: hỏi rời game. Popup đang mở thì back lần hai đóng nó
     * (tcLeavePopup tự lật). Gắn theo node để tự gỡ khi sảnh rời cây; popup điểm danh là node CON nên nhận phím
     * trước và tự nuốt (xem TwoCarsDaily._initTouch).
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._tcLeave) { tcLeavePopup(self); return; }
                if (cc.director.isPaused()) return;
                tcLeavePopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        if (act === 'play') { TwoCarsSoundEngine.playClick(); this._scene.startGame(); return; }
        if (act === 'back') { TwoCarsSoundEngine.playClick(); tcLeavePopup(this); return; }
        if (act === 'cheat') {
            TCProfile.addCoins(TC_CHEAT_COINS);
            TwoCarsSoundEngine.playClaim();
            this._buildUI();
            this._say('+' + TC_CHEAT_COINS + ' COINS');
            return;
        }
        if (act.indexOf('theme:') !== 0) return;
        var id = act.slice(6);
        if (TCProfile.theme() === id) return;
        if (TCProfile.ownsTheme(id)) {
            TCProfile.selectTheme(id);
            TwoCarsSoundEngine.playClick();
        } else {
            var def = TCProfile.themeDef(id);
            if (!TCProfile.buyTheme(id)) {
                TwoCarsSoundEngine.playDenied();
                this._say('NEED ' + (def.cost - TCProfile.coins()) + ' MORE COINS');
                return;
            }
            TCProfile.selectTheme(id);
            Analytics.logEvent('tc_buy_skin', 'count');
            TwoCarsSoundEngine.playBuy();
        }
        this._theme = tcThemeUse(TCProfile.theme());
        this._buildUI('theme');
    },

    /**
     * Banner neo DƯỚI ở sảnh — ngược với TRONG game, và cố ý.
     *
     * Trong game cả màn hình là vùng chạm (chạm nửa nào thì xe bên đó đổi làn) nên banner phải tránh lên trên. Ở
     * sảnh thì không: chỗ chạm là mấy cái nút, và chúng nằm ở đâu là do sảnh tự quyết. Chừa sẵn đúng chiều cao
     * banner ở đáy rồi dựng mọi thứ trong khoảng còn lại là không nút nào bị đè.
     *
     * onHeight dựng lại cả sảnh: vài chục sprite, rẻ.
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


/**
 * Popup điểm danh Two Cars — khung cát Beach, 7 thẻ ngày (4 + 3), CLAIM / xem quảng cáo x2.
 * onDone(from): from = tâm ô hôm nay (toạ độ sảnh) cho xu bay về ví — xem TwoCarsLobby._dailyDone.
 */
var TwoCarsDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._claimed = false;
        this._root = new cc.Node();
        this.addChild(this._root, 1);
        this._build();
        this._initTouch();
        return true;
    },

    /**
     * Dựng popup. Khung + biển tên + dòng phụ + 7 ô ngày + nút là con của MỘT khối `body` (tâm giữa màn) để bung cùng
     * nhau; ô chạm tính ra toạ độ màn như trước. Hoạt cảnh (TC_FX, anh 05/11): lớp tối mờ vào, khối bung 0,55 -> 1,
     * 7 ô nảy lần lượt, ô HÔM NAY sáng nhịp (bản sao cộng sáng) + thở + đồng coin lật + 2 hạt lấp lánh + số thưởng đếm
     * lên, rồi hai nút bung so le, nút chính (x2 nếu có quảng cáo, không thì CLAIM) thở.
     */
    _build: function () {
        var W = this._W, H = this._H, R = this._root, F = TC_FX;
        R.removeAllChildren();
        this._hit = [];
        var scrim = new cc.LayerColor(tcC(TC_SCRIM), W, H);
        R.addChild(scrim, 0);
        this._scrim = scrim;

        // Khung hết bề ngang (như tcDialog): khung 460 cũ thì CLAIM / x2 lấn viền tre (anh 31/10).
        var k = Math.min(1, (W - 24) / 460);
        var pw = W - 16, ph = 390 * k, cx = W / 2, cy = H / 2;
        var body = new cc.Node();
        body.setPosition(cx, cy);
        body.setCascadeOpacityEnabled(true);
        R.addChild(body, 1);
        this._body = body;
        var panel = tcNine('panel', pw, ph);
        body.addChild(panel, 1);
        var plate = tcSpW('plate', 333 * k);
        plate.setPosition(0, ph / 2 - 4 * k);
        body.addChild(plate, 2);
        var tt = tcTxt('DAILY REWARD', tcFitSize('DAILY REWARD', 280 * k, 34, 18), TC_INK, 3, TC_OUT_T);
        tt.setPosition(0, ph / 2 - 2 * k);
        body.addChild(tt, 3);

        var st = TCProfile.dailyStatus();
        var rewards = TCProfile.dailyRewards();
        var sub = 'DAY ' + st.day + '   STREAK ' + st.streak;
        var sl = tcTxt(sub, Math.round(18 * k), TC_PANEL2, 0);
        sl.setPosition(0, ph / 2 - 64 * k);
        body.addChild(sl, 3);

        // 4 thẻ hàng trên, 3 hàng dưới: một hàng 7 thẻ thì thẻ chỉ còn ~55 đv, chữ số tiền không đọc nổi.
        // Mỗi ô một cụm (thẻ + DAY n + coin + số) để nảy lần lượt.
        var dh = 84 * k, dw = 121 / 144 * dh, gap = 10 * k, cells = [], today = null;
        this._todayAt = null;
        for (var i = 0; i < rewards.length; i++) {
            var row = i < 4 ? 0 : 1, n = row === 0 ? 4 : rewards.length - 4, col = row === 0 ? i : i - 4;
            var x = (col - (n - 1) / 2) * (dw + gap);
            var y = (row === 0 ? 62 : -32) * k;
            var isToday = (i + 1 === st.day), passed = (i + 1 < st.day);
            var cell = new cc.Node();
            cell.setPosition(x, y);
            cell.setCascadeOpacityEnabled(true);
            body.addChild(cell, 2);
            cells.push(cell);
            var card = isToday ? tcSpH('day_on', 88 * k) : tcSpH('day', dh);
            if (passed) card.setOpacity(140);
            cell.addChild(card, 0);
            var dl = tcTxt('DAY ' + (i + 1), Math.round(14 * k), passed ? TC_PANEL2 : TC_PANEL, 0);
            dl.setPosition(0, 27 * k);
            cell.addChild(dl, 2);
            var cn = tcSpH('coin', 24 * k);
            cn.setPosition(0, 2 * k);
            if (passed) cn.setOpacity(140);
            cell.addChild(cn, 2);
            var al = tcTxt('' + rewards[i], Math.round(17 * k), passed ? TC_PANEL2 : TC_PANEL, 0);
            al.setPosition(0, -25 * k);
            cell.addChild(al, 2);
            if (isToday) {
                today = { i: i, cell: cell, coin: cn, amt: al, n: rewards[i] };
                this._todayAt = cc.p(cx + x, cy + y);
                // sáng nhịp: bản sao cộng sáng của chính thẻ hôm nay, trên thẻ, dưới chữ
                cell.addChild(tcFxGlow(tcSpH('day_on', 88 * k)), 1);
            }
        }

        // CLAIM / x2 cùng cỡ 154 x 52, cùng cỡ chữ (tcBtnRow), hàng nút hẹp hơn khoảng giữa hai chùm lá góc dưới;
        // không có quảng cáo thì một nút CLAIM.
        var reward = st.reward, by = -ph / 2 + 70 * k;
        var specs = [{ kind: 'g', text: 'CLAIM +' + reward, act: 'claim1' }];
        if (MyGameAds.getInstance().isRewardedForRewardReady()) {
            specs.push({ kind: 'watch', text: 'x2  +' + (reward * 2), act: 'claim2' });
        }
        var btn = tcBtnRow(body, specs, 0, by, (specs.length > 1 ? 154 : 200) * k, 52 * k, 18 * k, 2);
        for (var j = 0; j < btn.length; j++) {
            this._hit.push({ x: cx + btn[j].x, y: cy + btn[j].y, w: btn[j].w, h: btn[j].h, act: specs[j].act });
        }

        // ── hoạt cảnh mở ──
        scrim.setOpacity(0);
        scrim.runAction(cc.fadeTo(F.scrim, TC_SCRIM[3]));
        body.setScale(F.openFrom);
        body.runAction(cc.scaleTo(F.open, 1).easing(cc.easeBackOut()));
        tcFxPop(sl, F.itemAt - 0.06, 0.5, F.pop);
        for (i = 0; i < cells.length; i++) tcFxPop(cells[i], F.itemAt + i * F.itemGap, 0.3, F.pop);
        if (today) {
            var tAt = F.itemAt + today.i * F.itemGap + F.pop, tc = today.cell, tn = today.coin, ts = tn.getScale();
            tcFxCount(today.amt, 0, today.n, tAt - F.pop + 0.05, F.countDur * 0.8, function (v) { return '' + v; });
            tcFxLater(tc, tAt + 0.05, function () { tcFxBreath(tc, 1, 1); });
            tcFxLater(tn, tAt, function () {
                tn.runAction(cc.repeatForever(cc.sequence(cc.delayTime(F.spin - 0.3),
                    cc.scaleTo(0.15, ts * 0.08, ts).easing(cc.easeSineIn()),
                    cc.scaleTo(0.15, ts, ts).easing(cc.easeSineOut()))));
            });
            tcFxTwinkle(tc, 3, -dw * 0.42, dh * 0.4, 0.34, tAt, 0);
            tcFxTwinkle(tc, 3, dw * 0.44, -dh * 0.36, 0.3, tAt + 0.8, 1);
        }
        var bAt = F.itemAt + cells.length * F.itemGap + 0.08, main = btn.length - 1;
        for (j = 0; j < btn.length; j++) tcFxPop(btn[j].holder, bAt + j * F.btnGap, F.popFrom, F.pop);
        if (main >= 0) {
            var mi = btn[main].inner;
            tcFxLater(mi, bAt + main * F.btnGap + F.pop + 0.05, function () { tcFxBreath(mi, 1, 1); });
        }
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Chặn cứng thay vì trông vào swallowTouches: trước 05/11 _finish() gỡ chính listener này ngay giữa
                // lúc nó đang chạy, mà cocos chỉ nuốt chạm khi listener còn _isRegistered — cú bấm CLAIM xuyên trúng nút
                // của Sảnh nằm ngay dưới. Giờ listener ở lại tới khi popup rút xong (nuốt chạm lúc đang rút), dòng này
                // vẫn giữ cho chắc.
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

        // Phím back NUỐT luôn, giống chạm: thẻ điểm danh không có đường đóng nào ngoài CLAIM, nên back phải là
        // không-làm-gì chứ không được rơi xuống sảnh và bật popup thoát game đè lên thẻ.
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
            TwoCarsSoundEngine.playClaim();
            Analytics.logEvent('tc_daily_claim', 'count');
            this._finish();
            return;
        }
        this._claimed = true;
        var settled = false, rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: _finish gỡ popup rồi dựng lại sảnh, mà chạy ngay trong callback đóng
        // quảng cáo thì ngữ cảnh GL có thể chưa về. Xem chú thích dài ở CasualAds.afterAd (#535).
        var settle = function () {
            if (settled) return; settled = true;
            CasualAds.afterAd(function () {
                if (rewarded) {
                    TCProfile.claimDaily(true);
                    TwoCarsSoundEngine.playClaim();
                    Analytics.logEvent('tc_daily_claim_x2', 'count');
                    self._finish();
                } else { self._claimed = false; }
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) this._claimed = false;
    },

    /**
     * Nhận xong: popup RÚT (lớp tối mờ đi, khối co về 0,85 + mờ, ~0,13 s) rồi tự gỡ; listener chạm / phím back ở lại
     * tới lúc gỡ nên trong lúc rút vẫn nuốt hết (_claimed = true), không lọt xuống sảnh. Báo sảnh NGAY (sảnh dựng lại
     * ví + xu bay từ ô hôm nay về ví), không chờ rút xong.
     */
    _finish: function () {
        if (this._closing) return;
        this._closing = true;
        this._claimed = true;
        var F = TC_FX;
        this._scrim.stopAllActions();
        this._body.stopAllActions();
        this._scrim.runAction(cc.fadeTo(F.close, 0));
        this._body.runAction(cc.spawn(cc.scaleTo(F.close, F.closeK).easing(cc.easeIn(2)), cc.fadeTo(F.close, 0)));
        this.runAction(cc.sequence(cc.delayTime(F.close + 0.02), cc.removeSelf()));
        this._onDone(this._todayAt);
    }
});
