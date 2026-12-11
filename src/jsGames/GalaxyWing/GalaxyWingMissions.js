/**
 * GalaxyWingMissions.js
 * Màn NHIỆM VỤ (DAILY / AWARDS) — tách khỏi sảnh 04/11.
 *
 * Chủ dự án: "sảnh v2 chật quá ... phần daily/award làm 1 gui khác, có button ở sảnh dẫn vào,
 * hoàn thành thì có chấm đỏ ở nút". Bảng nhiệm vụ trước nằm chật dưới đáy sảnh (3 dòng
 * thấp, phải cuộn bên trong); giờ là một màn riêng cùng lối với màn UPGRADES: cc.Layer phủ
 * lên Lobby, mở/đóng chỉ là addChild/removeFromParent, onClose để Lobby vẽ lại ví + chấm đỏ.
 *
 * HÌNH: mockup mis_daily_b (khung gọn) + mis_awards (gw-reskin-art/v8, Codex 04/11). Mọi
 * mảnh gx_* cắt từ bộ kit Codex tách 1:1 (v8/cut_mis.py), số đo trong bảng GX là PX MOCKUP
 * 1024x1536, K = 500/1024 như sảnh. Cả màn neo mép TRÊN (danh sách ngắn: 3 dòng daily,
 * 4 dòng awards), màn cao thì phần dưới là vách thép của nền gx_bg.
 *
 * Hai tab vẽ CHUNG một tấm (gx_tabs_daily / gx_tabs_awards): quầng sáng của tab đang chọn
 * tràn sang khe giữa hai tab, cắt dọc ra hai mảnh là thành vệt thẳng. Đổi tab = đổi cả tấm,
 * vùng chạm chia đôi trái / phải.
 *
 * Luật nhiệm vụ / thành tựu nằm ở GWProfile (missions, claimMission, achievements,
 * claimAchievement) — file này chỉ VẼ ra và gọi.
 */

var GX_K   = 500 / 1024;
var GX_DIR = 'res/GalaxyWing/';

// [tâm x, tâm y, bề ngang mảnh] px mockup (mảnh đã gồm lề đệm lúc cắt). Trong dòng: dy
// dương = xuống dưới tâm dòng; chữ = [x trái (hoặc tâm), dy, cao chữ HOA].
var GX = {
    back:   [65.5, 58.5, 107],  title: [486.5, 66.5, 609],  wallet: [901, 55.5, 232],
    walletTxt: [948, 55.5, 25], walletW: 110, coinIcon: [835, 55.5],
    tabs:   [512.5, 238, 921],  tabSplit: 512.5, tabY: [189, 287],
    dot:    42, dotDaily: [476.5, 198], dotAwards: [941, 197.5],
    frame:  [512, 302, 1024],   // tâm x, mép trên, bề ngang tấm khung (mảnh gồm lề đệm 4)
    frameBot: 255,             // mép dưới khung (1020 trên mockup khung gọn) cách tâm dòng cuối 765
    frameBotAw: 130,           // tab awards 4 dòng: dòng cuối 920.5, khung tới ~1050 (chừa lề như daily)
    row:    [512.5, 935], rowY0: 454, rowPitch: 155.5,
    ico:    149, icoW: { kill: 120, boss: 127, coin: 126, play: 123, stage: 128, score: 110 },
    // daily: 1 dòng chữ; awards: tên + sao, mô tả nhỏ, thanh thấp hơn
    // số "x/y" canh PHẢI tại x 673 (mockup: 412/600, 13/20, 42/60 cùng mép phải), co cho lọt numW
    title1: [244, -34, 24],     bar1: [406.5, 17, 324],   num1: [673, 17, 22],
    title2: [246, -45, 24],     desc2: [246, -9.5, 17],   bar2: [406.5, 28.5, 324], num2: [673, 28.5, 22],
    numW:   96,
    star:   [34, 36],           starGap: 12,              // bước sao, cao sao; khe sau tên
    chip:   [820, -2.5, 266],   chipCap: 20, chipW: 220,
    claim:  [819.5, 0.5, 289],  claimCap: 22, claimCoin: 38, claimGap: 8,
    clock:  [274, 894, 66],     timer: [320, 889, 24],
    dashL:  [160, 893.5, 120],  dashR: [861.5, 893.5, 119],   // 2 vạch sáng cam hai bên dòng giờ
    textW:  425                 // bề rộng tối đa chữ nhiệm vụ (từ x trái tới trước chip)
};
var GX_SKEW = 10;   // mockup viết nghiêng mọi chữ trong dòng (trừ số "x/y")
var GX_ICON = { score: 'score', boss: 'boss', coin: 'coin', stage: 'stage', kill: 'kill', play: 'play' };
var GX_AWARD_ICON = { kills: 'kill', bosses: 'boss', runs: 'play', stage: 'stage' };

var GalaxyWingMissions = cc.Layer.extend({

    ctor: function (onClose, tab) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onClose = onClose || function () {};
        this._tab = tab === 'awards' ? 'awards' : 'daily';
        this._su = Math.min(1, this._H / 750);
        // Tai thỏ / Dynamic Island (iOS dọc, điểm thiết kế; Android = 0): cả màn neo mép trên nên mọi mảnh / chữ / ô chạm
        // hạ _st (qua _y); nền gx_bg + lót vẫn phủ kín từ mép màn.
        this._st = gwSafeTop();
        this._hits = [];

        // Lót ĐỤC hẳn + nền trống của chính mockup (gx_bg: Codex xoá hết UI khỏi mis_daily_b),
        // phủ cả màn giữ tỉ lệ, neo trên.
        this._base = new cc.LayerColor(cc.color(6, 10, 26, 255));
        this.addChild(this._base, -2);
        this._bg = new cc.Sprite(GX_DIR + 'gx_bg.webp');
        var cs = this._bg.getContentSize();
        if (cs.width > 0) this._bg.setScale(Math.max(this._W / cs.width, this._H / cs.height));
        this._bg.setAnchorPoint(cc.p(0.5, 1));
        this._bg.setPosition(this._W * 0.5, this._H);
        this.addChild(this._bg, -1);

        this._chrome = new cc.Node(); this.addChild(this._chrome, 2);
        this._txt = new cc.Node();    this.addChild(this._txt, 3);
        this._fx = new cc.Node();     this.addChild(this._fx, 5);
        this._chrome.setCascadeOpacityEnabled(true);
        this._txt.setCascadeOpacityEnabled(true);

        this._coinShown = GWProfile.coins();
        var self = this;
        GWUi.preload(function () { self._build(true); });
        this._initTouch();
        this.scheduleUpdate();
        return true;
    },

    // ── quy đổi mockup -> màn (neo mép trên) ─────────────────────────────
    _x: function (xm) { return this._W * 0.5 + (xm - 512) * GX_K * this._su; },
    _y: function (ym) { return this._H - this._st - ym * GX_K * this._su; },
    _k: function () { return GX_K * this._su; },

    _put: function (name, xm, ym, w, par, z) {
        var sp = new cc.Sprite(GX_DIR + name + (name.indexOf('.') < 0 ? '.webp' : ''));
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(w * this._k() / cs.width);
        sp.setPosition(this._x(xm), this._y(ym));
        (par || this._chrome).addChild(sp, z || 0);
        return sp;
    },

    /** Chữ: cỡ theo cao chữ HOA mockup; co cho lọt maxW px mockup (không ép giãn ngang). */
    _text: function (str, xm, ym, cap, font, color, ax, maxW, par, skew) {
        var size = Math.max(6, Math.round(cap * this._k() / GL_CAP[font] * 10) / 10);
        var t = new ccui.Text(str, font, size);
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, 0.5));
        t.setPosition(this._x(xm), this._y(ym));
        if (color) t.setColor(color);
        if (t.enableShadow) t.enableShadow(cc.color(0, 0, 0, 180), cc.size(0, -1));
        if (skew && t.setSkewX) t.setSkewX(skew);
        var w = t.getContentSize().width, mw = (maxW || 0) * this._k();
        if (mw > 0 && w > mw) t.setScale(mw / w);
        (par || this._txt).addChild(t);
        return t;
    },

    _hit: function (xm, ym, wm, hm, act, arg) {
        var k = this._k();
        this._hits.push({ x: this._x(xm) - wm * k / 2, y: this._y(ym) - hm * k / 2, w: wm * k, h: hm * k,
                          act: act, arg: arg });
    },

    // ── dựng (lúc mở, đổi tab, sau mỗi lần nhận) ─────────────────────────
    _build: function (intro) {
        this._chrome.removeAllChildren();
        this._txt.removeAllChildren();
        this._hits = [];
        var awards = this._tab === 'awards';

        // cụm trên: back, tiêu đề MISSIONS (chữ vẽ sẵn), ví
        this._put('gx_back', GX.back[0], GX.back[1], GX.back[2]);
        this._hit(GX.back[0], GX.back[1], GX.back[2], GX.back[2], 'back');
        this._put('gx_title', GX.title[0], GX.title[1], GX.title[2]);
        this._put('gx_wallet', GX.wallet[0], GX.wallet[1], GX.wallet[2]);
        this._coinLbl = this._text(gwFmtNum(this._coinShown), GX.walletTxt[0], GX.walletTxt[1], GX.walletTxt[2],
                                   GL_FONT_NUM, cc.color(246, 228, 172), 0.5, GX.walletW);

        // hai tab chung một tấm + chấm đỏ ở tab KIA nếu bên đó còn quà chưa nhận
        this._put(awards ? 'gx_tabs_awards' : 'gx_tabs_daily', GX.tabs[0], GX.tabs[1], GX.tabs[2]);
        var tabH = GX.tabY[1] - GX.tabY[0], tabCy = (GX.tabY[0] + GX.tabY[1]) / 2;
        var lw = GX.tabSplit - 62, rw = 963 - GX.tabSplit;
        if (awards) this._hit(62 + lw / 2, tabCy, lw, tabH, 'tab', 'daily');
        else        this._hit(GX.tabSplit + rw / 2, tabCy, rw, tabH, 'tab', 'awards');
        var other = awards ? GalaxyWingMissions.dailyClaimable() : GWProfile.achiClaimable();
        if (other > 0) {
            var dp = awards ? GX.dotDaily : GX.dotAwards;
            this._dot(dp[0], dp[1]);
        }

        // khung gọn ôm vừa số dòng (3 daily + giờ đếm ngược / 4 awards): kéo dọc tấm khung
        var items = awards ? GWProfile.achievements() : GWProfile.missions();
        var n = items.length;
        var lastY = GX.rowY0 + Math.max(0, n - 1) * GX.rowPitch;
        var bot = lastY + (awards ? GX.frameBotAw : GX.frameBot);
        var fr = this._put('gx_frame', GX.frame[0], (GX.frame[1] + bot) / 2, GX.frame[2]);
        var fcs = fr.getContentSize();
        if (fcs.height > 0) fr.setScaleY((bot - GX.frame[1]) * this._k() / fcs.height);

        this._rows = [];
        for (var i = 0; i < n; i++) {
            var pair = [new cc.Node(), new cc.Node()];
            pair[0].setCascadeOpacityEnabled(true);
            pair[1].setCascadeOpacityEnabled(true);
            this._chrome.addChild(pair[0], 1);
            this._txt.addChild(pair[1], 1);
            var cy = GX.rowY0 + i * GX.rowPitch;
            if (awards) this._awardRow(items[i], cy, pair);
            else        this._missionRow(items[i], i, cy, pair);
            this._rows.push(pair);
            if (intro) this._rowIn(pair, i);
        }
        if (!awards) {
            this._put('gx_clock', GX.clock[0], lastY + (GX.clock[1] - 765), GX.clock[2]);
            this._put('gx_dash_l', GX.dashL[0], lastY + (GX.dashL[1] - 765), GX.dashL[2]);
            this._put('gx_dash_r', GX.dashR[0], lastY + (GX.dashR[1] - 765), GX.dashR[2]);
            this._timerLbl = this._text('', GX.timer[0], lastY + (GX.timer[1] - 765), GX.timer[2],
                                        GL_FONT_NUM, cc.color(255, 255, 255), 0, 0, null, GX_SKEW);
            this._tickTimer(true);
        } else {
            this._timerLbl = null;
        }
        if (intro) this._fadeIn();
    },

    _missionRow: function (it, index, cy, pair) {
        var done = it.prog >= it.target;
        var state = it.claimed ? 'claimed' : (done ? 'claim' : 'prog');
        this._row(pair, cy, GX_ICON[it.type] || 'score', it.label, null, null,
                  Math.min(it.prog, it.target), it.target, state, GWProfile.missionReward(it.type),
                  'claim', index);
    },

    _awardRow: function (it, cy, pair) {
        var state = it.maxed ? 'complete' : (it.done ? 'claim' : 'locked');
        // số sao vàng = số mốc ĐÃ NHẬN (it.tier là mốc đang làm, 1-based)
        var got = it.maxed ? it.total : it.tier - 1;
        this._row(pair, cy, GX_AWARD_ICON[it.id] || 'score', it.title, it.desc, [got, it.total],
                  it.value, it.target, state, it.reward, 'claimAchi', it.id);
    },

    /** Một dòng: tấm dòng | icon | chữ (+ sao + mô tả) | thanh 3 lớp + "x/y" | chip / CLAIM. */
    _row: function (pair, cy, icon, title, desc, stars, value, target, state, reward, act, arg) {
        var two = !!desc, k = this._k();
        this._put('gx_row', GX.row[0], cy, GX.row[1], pair[0]);
        if (icon === 'score') this._put('gp_trophy', GX.ico, cy, GX.icoW.score, pair[0]);
        else this._put('gx_ico_' + icon, GX.ico, cy, GX.icoW[icon], pair[0]);

        var T = two ? GX.title2 : GX.title1;
        var tl = this._text(title, T[0], cy + T[1], T[2], GL_FONT_NUM, cc.color(255, 255, 255), 0,
                            two ? GX.textW - 4 * GX.star[0] - GX.starGap : GX.textW, pair[1], GX_SKEW);
        if (stars) {
            var tw = tl.getContentSize().width * tl.getScaleX() / k;   // px mockup
            for (var s = 0; s < stars[1]; s++) {
                this._put(s < stars[0] ? 'gx_star_on' : 'gx_star_off',
                          T[0] + tw + GX.starGap + GX.star[0] * (s + 0.5), cy + T[1], GX.star[0], pair[0], 2);
            }
        }
        if (desc) this._text(desc, GX.desc2[0], cy + GX.desc2[1], GX.desc2[2], GL_FONT_TXT,
                             cc.color(214, 220, 232), 0, GX.textW, pair[1], GX_SKEW);

        var B = two ? GX.bar2 : GX.bar1, N = two ? GX.num2 : GX.num1;
        this._bar(pair[0], B[0], cy + B[1], B[2],
                  target > 0 ? value / target : 1, state === 'claim' || state === 'complete' || state === 'claimed');
        this._text(value + '/' + target, N[0], cy + N[1], N[2], GL_FONT_NUM, cc.color(240, 243, 250), 1, GX.numW, pair[1]);

        if (state === 'claim') {
            var C = GX.claim;
            this._put('gx_claim', C[0], cy + C[1], C[2], pair[0], 3);
            // xu + "CLAIM +n" canh giữa CẢ CỤM trong lòng nút như mockup
            var lbl = this._text('CLAIM +' + reward, C[0], cy + C[1], GX.claimCap, GL_FONT_NUM,
                                 cc.color(255, 255, 255), 0, 0, pair[1], GX_SKEW);
            if (lbl.enableOutline) lbl.enableOutline(cc.color(6, 44, 12, 255), 2);
            var lw = lbl.getContentSize().width / k, all = GX.claimCoin + GX.claimGap + lw;
            var x0 = C[0] - all / 2;
            var coin = GWUi.coin(GX.claimCoin * k);
            coin.setPosition(this._x(x0 + GX.claimCoin / 2), this._y(cy + C[1]));
            pair[1].addChild(coin);
            lbl.setPositionX(this._x(x0 + GX.claimCoin + GX.claimGap));
            this._hit(C[0], cy + C[1], C[2] - 12, 90, act, arg);
        } else {
            var P = GX.chip;
            this._put('gx_chip', P[0], cy + P[1], P[2], pair[0], 3);
            var txt = state === 'claimed' ? 'CLAIMED' : state === 'complete' ? 'COMPLETE' : 'IN PROGRESS';
            var ct = this._text(txt, P[0], cy + P[1], GX.chipCap, GL_FONT_NUM, cc.color(255, 255, 255), 0.5,
                                GX.chipW, pair[1], GX_SKEW);
            if (ct.enableOutline) ct.enableOutline(cc.color(30, 32, 40, 255), 2);
        }
    },

    /**
     * Thanh tiến độ CHUẨN 3 lớp (như sảnh, GL_DIR gb_ms_*): rãnh < ProgressTimer ruột
     * (mặt cắt thẳng) < viền bạc rỗng đè trên. Ruột chạy từ 0 lúc mở màn / đổi tab.
     */
    _bar: function (par, xm, ym, wm, ratio, green) {
        var rim = new cc.Sprite(GX_DIR + 'gb_ms_rim.png');
        var k = wm * this._k() / Math.max(1, rim.getContentSize().width);
        var x = this._x(xm), y = this._y(ym);
        var trk = new cc.Sprite(GX_DIR + 'gb_ms_track.png');
        trk.setScale(k); trk.setPosition(x, y); par.addChild(trk, 1);
        var pt = new cc.ProgressTimer(new cc.Sprite(GX_DIR + (green ? 'gb_ms_fill_green.png' : 'gb_ms_fill_blue.png')));
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setScale(k); pt.setPosition(x, y); par.addChild(pt, 1);
        rim.setScale(k); rim.setPosition(x, y); par.addChild(rim, 2);
        var pct = Math.max(0, Math.min(1, ratio || 0)) * 100;
        if (this._noAnim || pct <= 0) { pt.setPercentage(pct); return; }
        pt.setPercentage(0);
        pt.runAction(cc.sequence(cc.delayTime(0.25),
            cc.progressFromTo(0.6, 0, pct).easing(cc.easeSineOut())));
    },

    /**
     * Chấm đỏ đập nhẹ. Sprite dựng thẳng trong node bọc (scaleTo trên chính sprite là
     * xoá tỉ lệ co) — không gỡ ra gắn lại: trên JSB node vừa rời cha có thể bị nhả.
     */
    _dot: function (xm, ym) {
        var hold = new cc.Node();
        hold.setPosition(this._x(xm), this._y(ym));
        var sp = new cc.Sprite(GX_DIR + 'gx_dot.webp');
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(GX.dot * this._k() / cs.width);
        hold.addChild(sp);
        this._chrome.addChild(hold, 5);
        hold.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.35, 1.18).easing(cc.easeSineOut()),
            cc.scaleTo(0.35, 1.0).easing(cc.easeSineIn()),
            cc.delayTime(0.9))));
    },

    // ── chuyển cảnh mở ───────────────────────────────────────────────────
    _fadeIn: function () {
        var self = this, f = 0.22;
        this._base.setOpacity(0);
        this._base.runAction(cc.fadeTo(f, 255));
        this._bg.setOpacity(0);
        this._bg.runAction(cc.fadeIn(f));
        this._busy = true;
        this.scheduleOnce(function () { self._busy = false; }, 0.16 + 0.07 * this._rows.length + 0.3);
    },

    _rowIn: function (pair, i) {
        var delay = 0.12 + i * 0.07, dx = this._W * 0.55;
        for (var j = 0; j < 2; j++) {
            pair[j].setPosition(dx, 0);
            pair[j].setOpacity(0);
            pair[j].runAction(cc.sequence(cc.delayTime(delay),
                cc.spawn(cc.moveTo(0.30, cc.p(0, 0)).easing(cc.easeBackOut()), cc.fadeIn(0.2))));
        }
    },

    // ── giờ đếm ngược tới lượt nhiệm vụ mới (nửa đêm giờ máy, như GWProfile._today) ──
    update: function () { this._tickTimer(false); },

    _tickTimer: function (force) {
        if (!this._timerLbl) return;
        var now = new Date();
        var mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.floor((mid.getTime() - now.getTime()) / 1000));
        if (!force && s === this._timerS) return;
        if (s === 0 && this._timerS > 0) {
            // qua nửa đêm ngay trong màn: bốc nhiệm vụ mới và dựng lại
            this._timerS = s;
            GWProfile.ensureMissions();
            this._noAnim = true; this._build(false); this._noAnim = false;
            return;
        }
        this._timerS = s;
        var p = function (v) { return v < 10 ? '0' + v : '' + v; };
        this._timerLbl.setString('NEW MISSIONS IN ' + p(Math.floor(s / 3600)) + ':' +
                                 p(Math.floor(s / 60) % 60) + ':' + p(s % 60));
    },

    // ── nhận thưởng: xu bay từ nút lên ví rồi số ví lăn ──────────────────
    _flyCoins: function (fx, fy, n, gained) {
        var self = this, k = this._k();
        var tx = this._x(GX.coinIcon[0]), ty = this._y(GX.coinIcon[1]);
        n = Math.max(3, Math.min(10, n));
        for (var i = 0; i < n; i++) {
            (function (i) {
                var c = GWUi.coin(40 * k);
                var ang = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = 26 + Math.random() * 14;
                var s0 = c.getScale();
                c.setScale(0);
                c.setPosition(fx, fy);
                self._fx.addChild(c);
                c.runAction(cc.sequence(
                    cc.delayTime(i * 0.05),
                    cc.spawn(cc.moveBy(0.18, cc.p(Math.cos(ang) * r, Math.sin(ang) * r * 0.6)).easing(cc.easeOut(2)),
                             cc.scaleTo(0.18, s0)),
                    cc.delayTime(0.35),
                    cc.spawn(cc.moveTo(0.5, cc.p(tx, ty)).easing(cc.easeIn(2)), cc.scaleTo(0.5, s0 * 0.6)),
                    cc.removeSelf()));
            })(i);
        }
        this.scheduleOnce(function () {
            self._coinShown = GWProfile.coins();
            if (self._coinLbl) {
                self._coinLbl.setString(gwFmtNum(self._coinShown));
                self._coinLbl.runAction(cc.sequence(cc.scaleTo(0.08, 1.25), cc.scaleTo(0.14, 1.0)));
            }
        }, (n - 1) * 0.05 + 0.18 + 0.35 + 0.42);
    },

    // ── chạm ─────────────────────────────────────────────────────────────
    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // chặn cứng như màn nâng cấp: _close gỡ listener ngay giữa lượt chạm
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._busy || self._closing) return true;
                var p = touch.getLocation();
                for (var i = 0; i < self._hits.length; i++) {
                    var h = self._hits[i];
                    if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
                        self._onHit(h);
                        break;
                    }
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._listener, this);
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

    _onHit: function (h) {
        var cx = h.x + h.w / 2, cy = h.y + h.h / 2, got = 0;
        if (h.act === 'back') { GalaxyWingSoundEngine.playClick(); this._close(); return; }
        if (h.act === 'tab') {
            this._tab = h.arg;
            if (typeof GalaxyWingSoundEngine !== 'undefined') GalaxyWingSoundEngine.playClick();
            this._build(true);
            return;
        }
        if (h.act === 'claim') {
            got = GWProfile.claimMission(h.arg);
            if (got > 0) Analytics.logEvent('gw_mission_claim', 'count');
        } else if (h.act === 'claimAchi') {
            got = GWProfile.claimAchievement(h.arg);
            if (got > 0) Analytics.logEvent('gw_achi_claim', 'count');
        }
        if (got > 0) {
            if (typeof GalaxyWingSoundEngine !== 'undefined') GalaxyWingSoundEngine.playClaim();
            this._flyCoins(cx, cy, 3 + Math.round(got / 40), got);
            // số ví đứng yên cho tới khi xu bay tới (xem _flyCoins)
            var keep = this._coinShown;
            this._noAnim = true; this._build(false); this._noAnim = false;
            this._coinShown = keep;
            if (this._coinLbl) this._coinLbl.setString(gwFmtNum(keep));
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

/** Số nhiệm vụ hôm nay đã đủ mà chưa nhận (chấm đỏ tab DAILY / nút MISSIONS ở sảnh). */
GalaxyWingMissions.dailyClaimable = function () {
    var list = GWProfile.missions(), n = 0;
    for (var i = 0; i < list.length; i++) {
        if (!list[i].claimed && list[i].prog >= list[i].target) n++;
    }
    return n;
};

/** Tổng quà chờ nhận của cả màn — sảnh chấm đỏ lên nút MISSIONS khi > 0. */
GalaxyWingMissions.claimable = function () {
    return GalaxyWingMissions.dailyClaimable() + GWProfile.achiClaimable();
};
