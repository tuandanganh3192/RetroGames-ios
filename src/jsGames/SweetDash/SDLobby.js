// FILE: src/jsGames/SweetDash/SDLobby.js
/**
 * SẢNH Gummy Rush (mã SweetDash, khung ngang) — bố cục theo mockup "11 GUMMY RUSH" anh duyệt, toạ độ ĐO bằng script trên mockup
 * (runner-work/g/measure.py -> bảng SDLobby.M, px mockup 1012 x 668; 1 px = 500 / 668 đv):
 *   - Thanh trên: BACK (luật studio: góc trên trái, về portal) | huy hiệu cấp + thanh XP | LIVES (5 tim + giờ hồi) ...
 *     COINS (+) | GEMS (+) | thư | cài đặt. Nhóm trái neo lề trái, nhóm phải neo lề phải; màn hẹp thì thu cả thanh (gT).
 *   - Trái: bảng WEEKLY RANKING (tab WORLD 1 / 2 khoá / 3 khoá, thời gian còn lại, 5 hàng: bạn + 4 đối thủ bot — SDMeta).
 *   - Giữa: logo GUMMY RUSH, Gummy đứng thở / chớp mắt / vẫy trên bục sọc + biển tên "GUMMY • Lv.N", thú cupcake bay cạnh.
 *   - Dưới: 5 nút HEROES / PETS (màn bộ sưu tập) / TREASURES / SHOP / MISSIONS ("Coming soon", KHÔNG chấm đỏ giả) + PLAY to.
 *   Màn hẹp hơn mockup (4:3): thu đều phần thân (g); rộng hơn: PLAY dạt phải, khối giữa vào giữa phần dư. Lề tai thỏ S.
 * Hiện lần lượt, NHẸ (anh 02/12: trước đây logo rơi nảy + Gummy nhảy cao đè nhau, loạn): mờ dần + trượt / phóng ngắn easeOut,
 * thứ tự thanh trên -> bảng + từng hàng -> logo -> bục -> nút -> thú lướt vào -> PLAY thở chậm; số xu / gems / XP đếm lên.
 * Hero / thú: MỘT khung + chuyển động nội suy (SDIdle: thở, chớp mắt, nhún + vẫy, thú lơ lửng) — hết giật do đổi tranh rời.
 * Màn 16:9: khối bục + hero + thú vào giữa khoảng trống phải bảng xếp hạng (anh: trái dày, phải trống).
 * Sảnh không banner (hideBanner). Chạm: một listener TOUCH_ONE_BY_ONE -> SDUi.route. Back (onKeyReleased ở scene) -> portal.
 */
var SDLobby = cc.Layer.extend({
    ctor: function (ctl) {
        this._super();
        this.ctl = ctl;
        var ws = cc.winSize, W = ws.width, HH = ws.height;
        this.W = W; this.HH = HH;
        this.btns = []; this.pops = [];
        this.S = SDArt.safeSide();
        SDAds.hideBanner();
        SDSound.music(true, 'lobby');
        var ids = ['ui', 'hud', 'game', 'ui2', 'items'];
        for (var i = 0; i < ids.length; i++) if (!SDArt.loaded(ids[i])) SDArt.loadPage(ids[i]);
        SDArt.loadFile(SDKit.FILES.bgLobby);
        var P = SDSave.get(), S = this.S;
        this.P = P;
        this.k = 500 / 668;
        // thân: thu đều khi màn hẹp hơn mockup; thanh trên: thêm chỗ cho BACK
        this.g = Math.min(1, (W - 2 * S) / (1012 * this.k));
        this.gT = Math.min(1, (W - 2 * S - 6) / (1012 * this.k + 54));
        this.extra = Math.max(0, W - 2 * S - 1012 * this.k * this.g);
        // màn dài hơn mockup (19,5:9, 20:9, 19:8 ...): phần dư chia làm LỀ hai bên (bảng tuần lùi vào, PLAY lùi vào) + khe giữa các
        // khối — cả cụm cân giữa màn, không dồn trái / trống giữa (anh 02/12). Màn 16:9 / hẹp hơn: extra = 0 -> đúng mockup.
        this.mg = this.extra * SDLobby.MG;
        this.TB = 70 * this.k;              // thân sảnh giữ y mockup kể cả khi thanh trên thu (gT < 1)
        // màn hẹp (4:3 ...: thân thu theo g < 1): chỗ dọc dư chia đều — khối bám trên (bảng tuần, logo) hạ xuống, khối bám dưới (bục,
        // nút, PLAY) nhích lên — không còn "bảng cao, bục thấp" (anh 02/12)
        this.vs = Math.max(0, HH - this.TB - 598 * this.k * this.g);
        var bg = SDArt.cover('bgLobby', W, HH), bk = bg.getScale(), bh = bg.getContentSize().height * bk;
        // nền: đường chân tường - sàn (ảnh nền 1350 x 900, sàn từ hàng 566) luôn ở 37,1 % chiều cao màn tính từ đáy như mockup;
        // màn dài (18:9 trở lên, nền phóng theo bề ngang) trước đây cắt đều trên dưới -> chân tường tụt xuống, bục đè lên tường
        var yb = Math.max(HH - bh, Math.min(0, HH * SDLobby.FLOOR - (900 - 566) / 900 * bh));
        bg.setPositionY(yb + bh * 0.5);
        this.addChild(bg, 0);
        this.items = [];
        this._buildTop();
        this._buildRank();
        this._buildCenter();
        this._buildMenu();
        this._refresh(true);
        this._intro();
        // thưởng hạng tuần cũ chờ nhận (SDMeta.week -> p.wkPay): popup WEEKLY REWARD sau khi sảnh bung xong
        if (P.wkPay) this.runAction(cc.sequence(cc.delayTime(1.3), cc.callFunc(function () { if (!me.pops.length) SDDaily.weekPop(me); })));
        var me = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var pt = t.getLocation();
                if (SDUi.route(me, 'b', pt)) return true;
                me._pokeHero(pt);
                return true;
            },
            onTouchEnded: function (t) { SDUi.route(me, 'e', t.getLocation()); },
            onTouchCancelled: function (t) { SDUi.route(me, 'c', t.getLocation()); }
        }), this);
        this.scheduleUpdate();
        return true;
    },

    // ---- toạ độ mockup -> đv
    _xL: function (mx) { return this.S + this.mg + mx * this.k * this.g; },
    _xR: function (mx) { return this.W - this.S - this.mg - (1012 - mx) * this.k * this.g; },
    _xC: function (mx) { return this.S + mx * this.k * this.g + this.extra * 0.5; },
    _yT: function (my) { return this.HH - this.TB - (my - 70) * this.k * this.g - this.vs * 0.6; },
    _yB: function (my) { return (668 - my) * this.k * this.g + this.vs * 0.4; },
    // thanh trên: nhóm trái lùi sang phải nhường BACK (dB), nhóm phải neo lề phải
    _tL: function (mx) { return this.S + 6 + 54 * this.gT + (mx - 8) * this.k * this.gT; },
    _tR: function (mx) { return this.W - this.S - (1012 - mx) * this.k * this.gT; },
    _tY: function (my) { return this.HH - my * this.k * this.gT; },

    _node: function (z) {
        var n = new cc.Node();
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        this.addChild(n, z || 5);
        return n;
    },
    _spr: function (par, key, x, y, w, z) {
        var sp = SDArt.sprite(key);
        if (w) { var k = w / SDUi.contentPx(key).w; sp.setScale(k); sp.sdK = k; }
        sp.setPosition(x, y);
        par.addChild(sp, z || 1);
        return sp;
    },
    _lab: function (par, text, size, x, y, o, z) {
        var l = SDArt.label(text, size, o || {});
        l.setPosition(x, y);
        par.addChild(l, z || 3);
        return l;
    },

    // ================================================================== thanh trên
    _buildTop: function () {
        var M = SDLobby.M, T = SDLobby.TXT, k = this.k, gT = this.gT, self = this, ctl = this.ctl, i;
        var top = this._node(8);
        this.top = top;
        // dải bánh quế nền thanh trên (lặp ngang hết bề rộng)
        var tb = SDArt.sprite('ui.tb'), tg = SDKit.piece(SDKit.A['ui.tb'].f), tk = tb.sdK, tw = tg.w * tk;
        tb.setAnchorPoint(0, 1); tb.setPosition(0, this.HH);
        top.addChild(tb, 0);
        for (var x = tw - 0.5; x < this.W; x += tw - 0.5) {
            var t2 = SDArt.sprite('ui.tb');
            t2.setAnchorPoint(0, 1); t2.setPosition(x, this.HH);
            top.addChild(t2, 0);
        }
        var u = function (px) { return px * k * gT; };
        // chữ: cỡ mockup x gT nhưng không dưới MIN_TXT (>= 11 dp ở máy 1080 cao 420 dpi) — luật chữ đọc được
        var tx = function (base) { return Math.max(SDLobby.MIN_TXT, base * gT); };
        // BACK
        this.back = SDUi.btn(this, top, 'ui.back', this.S + 8 + u(61.1) * 0.5, this._tY(35.6), { w: u(61.1), z: 6, hitW: 64, hitH: 64 }, function () { ctl.exitGame(); });
        // huy hiệu cấp + XP
        this.xp = SDUi.bar3(top, 'ui.xpTrack', 'ui.xpFill', 'ui.xpFrame', this._tL(M.xp[0]), this._tY(M.xp[1]), u(M.xp[2]), 2);
        this.xpLb = this._lab(this.xp.node, '', tx(T.xp), u(M.xpLb[0] - M.xp[0]), u(M.xp[1] - M.xpLb[1]), { edge: [4, 31, 35] }, 6);
        // phần thanh XP lộ ra (phải huy hiệu .. trong viền phải): chữ không chui dưới huy hiệu khi chữ không thu theo thanh
        this.xpL = u(M.badge[0] + M.badge[2] * 0.5 - M.xp[0]) + 3;
        this.xpR = u(M.xp[2] * 0.5 - 12);
        this.xpX = u(M.xpLb[0] - M.xp[0]);
        this.badge = this._spr(top, 'ui.badge', this._tL(M.badge[0]), this._tY(M.badge[1]), u(M.badge[2]), 4);
        this.lvLb = this._lab(top, '1', tx(T.badge), this._tL(M.badge[0]), this._tY(M.badge[1]) + 1, { edge: [146, 1, 7] }, 5);
        // LIVES
        this.lives = SDUi.pill3(top, 'ui.lives', u(M.lives[2]), 2);
        this.lives.setPosition(this._tL(M.lives[0]), this._tY(M.lives[1]));
        // chữ LIVES: vị trí mockup (sát tim đầu); thanh thu (gT < 1) mà chữ không thu (MIN_TXT) thì lùi trái, vẫn cách tim >= 1 đv
        // và cách mép trái thanh >= 10 px mockup. Không lọt (màn hẹp) thì bỏ chữ, dãy tim dời vào giữa khoảng trống trái giờ hồi
        // (tim đã đủ nghĩa). Bề ngang chữ đo theo font thật (inkW) — harness kiểm chữ trong khung.
        var h0 = M.heart0[0], cap = this._lab(this.lives, SDText.T.lives, tx(T.lives), 0, 0, {}, 3), cw = cap.inkW();
        var capR = u(M.heart0[0] - M.heart0[2] * 0.5 - M.lives[0]) - 1, capLft = -u(M.lives[2] * 0.5 - 10);
        var capL = capR - capLft >= cw;
        cap.setPositionX(Math.min(u(M.livesLb[0] - M.lives[0]), capR - cw * 0.5));
        cap.setVisible(capL);
        this.livesCap = capL ? cap : null;
        if (!capL) {
            var inL = -u(M.lives[2] * 0.5 - 10), tL = u(M.livesT[0] - M.lives[0]) - SDLobby.MIN_TXT * 1.1 - 2, hw = M.heartStep * 4 + M.heart0[2];
            h0 = M.lives[0] + ((inL + tL) * 0.5 - u(hw) * 0.5) / u(1) + M.heart0[2] * 0.5;
        }
        this.hearts = [];
        for (i = 0; i < 5; i++) {
            var hx = u(h0 + M.heartStep * i - M.lives[0]);
            var on = this._spr(this.lives, 'ui.lifeOn', hx, u(M.lives[1] - M.heart0[1]), u(M.heart0[2]), 3);
            var off = this._spr(this.lives, 'ui.lifeOff', hx, u(M.lives[1] - M.heart0[1]), u(M.heart0[2]), 3);
            this.hearts.push({ on: on, off: off });
        }
        this.lifeT = this._lab(this.lives, '', tx(T.timer), u(M.livesT[0] - M.lives[0]), 0, {}, 3);
        this.lifeTX = u(M.livesT[0] - M.lives[0]); this.lifeTR = u(M.lives[2]) * 0.5 - 5;     // chữ dài (FULL) không chạm mép phải
        this.livesBtn = SDUi.btn(this, top, null, this._tL(M.lives[0]), this._tY(M.lives[1]), { w: u(M.lives[2]), h: u(56), sound: 'button' }, function () {
            var L = SDMeta.lives(self.P);
            if (L.n < L.max) ctl.livesPop(self);
        });
        // COINS / GEMS
        var cur = function (m, icon, lbl, onPlus) {
            var n = SDUi.pill3(top, 'ui.cur', u(m.pill[2]), 2);
            n.setPosition(self._tR(m.pill[0]), self._tY(m.pill[1]));
            // chữ COINS / GEMS: giữa khoảng icon .. nút + (màn hẹp chữ không thu theo thanh nên dời cho khỏi chạm icon)
            var lx = gT >= 0.999 ? u(m.lb[0] - m.pill[0]) : u((m.icon[0] + m.icon[2] * 0.5 + m.plus[0] - m.plus[2] * 0.5) * 0.5 - m.pill[0]);
            var ic = self._spr(n, icon, u(m.icon[0] - m.pill[0]), u(m.pill[1] - m.icon[1]), u(m.icon[2]), 3);
            var lb = self._lab(n, lbl, tx(T.curLb), lx, u(m.pill[1] - m.lb[1]), {}, 3);
            // màn hẹp: chữ COINS / GEMS (không thu dưới MIN_TXT) không lọt khoảng icon .. nút + thì bỏ chữ (icon đủ nghĩa), số vào giữa
            var room = u(m.plus[0] - m.plus[2] * 0.5 - m.icon[0] - m.icon[2] * 0.5), capOn = lb.inkW() + 2 <= room;
            lb.setVisible(capOn);
            // số ô = số chữ số lọt khoảng icon .. nút + (theo cỡ chữ thật, >= 3); số dài hơn thì rút gọn 12K / 3M
            // dãy n ô = (n - 1) bước + 1 chữ số (bề rộng font 0,535 em + viền 2 x 0,09 em)
            var nf = tx(T.curNum), cells = Math.max(3, Math.floor((room - 0.72 * nf) / (nf * T.curAdv)) + 1);
            var num = SDUi.num(n, nf, cells, 'c', { adv: T.curAdv, cells: cells });
            num.cells = cells;
            num.n.setPosition(gT >= 0.999 && capOn ? u(m.num[0] - m.pill[0]) : u((m.icon[0] + m.icon[2] * 0.5 + m.plus[0] - m.plus[2] * 0.5) * 0.5 - m.pill[0]),
                              capOn ? u(m.pill[1] - m.num[1]) : u(1));
            var pl = SDUi.btn(self, top, 'ui.plus', self._tR(m.plus[0]), self._tY(m.plus[1]), { w: u(m.plus[2]), z: 4, hitW: 48, hitH: 48 }, onPlus);
            return { n: n, num: num, lb: lb, icon: ic, plus: pl };
        };
        // nút + cạnh COINS / GEMS (sảnh + mọi màn SDScreen): cửa hàng đúng tab (SDShop tự đổi tab tại chỗ)
        this.coins = cur(M.coins, 'ui.coin', SDText.T.coins, function () { SDShop.open(self, 'coins'); });
        this.gems = cur(M.gems, 'ui.gem', SDText.T.gems, function () { SDShop.open(self, 'gems'); });
        this.mail = SDUi.btn(this, top, 'ui.mail', this._tR(M.mail[0]), this._tY(M.mail[1]), { w: u(M.mail[2]), z: 4, hitW: 64, hitH: 64 }, function () {
            ctl.soonPop(self, SDText.T.mail);
        });
        this.gear = SDUi.btn(this, top, 'ui.gear', this._tR(M.gear[0]), this._tY(M.gear[1]), { w: u(M.gear[2]), z: 4, hitW: 64, hitH: 64 }, function () {
            ctl.settingsPop(self);
        });
    },

    /** Chữ giờ hồi mạng / FULL: vị trí mockup, chữ dài thì lùi trái cho khỏi chạm mép phải thanh. */
    _setLifeT: function (tt) {
        this._lifeTxt = tt;
        this.lifeT.setText(tt);
        this.lifeT.setPositionX(Math.min(this.lifeTX, this.lifeTR - this.lifeT.inkW() * 0.5));
    },

    // ================================================================== bảng xếp hạng tuần
    _buildRank: function () {
        var M = SDLobby.M, T = SDLobby.TXT, k = this.k, g = this.g, self = this, i;
        var u = function (px) { return px * k * g; };
        var tx = function (base) { return Math.max(SDLobby.MIN_TXT, base * g); };
        var pn = this._node(5);
        this.rank = pn;
        // dọc: GIỮA khoảng đáy thanh trên -> đỉnh dãy 5 nút (khe trên = khe dưới) — theo mockup thì đáy bảng sát dãy nút (anh 02/12)
        var rk = SDUi.contentPx('ui.rank'), pnH = u(M.panel[2]) * rk.h / rk.w, mn = SDUi.contentPx('ui.mnHeroes');
        var mnTop = this._yB(M.menuY) + u(M.menu[0][1]) * mn.h / mn.w * 0.5;
        var cx = this._xL(M.panel[0]), cy = Math.max(mnTop + pnH * 0.5, (this.HH - this.TB + mnTop) * 0.5);
        pn.setPosition(cx, cy);
        this._spr(pn, 'ui.rank', 0, 0, u(M.panel[2]), 0);
        var rx = function (mx) { return u(mx - M.panel[0]); }, ry = function (my) { return u(M.panel[1] - my); };
        // tab WORLD
        this.tabs = [];
        for (i = 0; i < 3; i++) {
            var tm = M.tabs[i], key = i === 0 ? 'ui.tabOn' : 'ui.tabOff';
            var tb = SDUi.btn(this, pn, key, rx(tm[0]), ry(tm[1]), { w: u(tm[2]), z: 2, sound: 'button' }, (function (n) {
                return function () { self._tab(n); };
            })(i));
            // chữ giữa tab như mockup (đo: tâm chữ = tâm tab, mockup không vẽ ổ khoá); tab khoá thêm ổ khoá nhỏ làm huy hiệu góc trên
            // phải tab, không đè chữ
            var tl = this._lab(tb.n, SDText.T.world + ' ' + (i + 1), tx(T.world), 0, u(1), { color: [86, 11, 1], plain: true }, 4);
            if (i) {
                var lk = this._spr(tb.n, 'ui.lock', u(tm[2]) * 0.5 - 9, 13, 0, 5);
                lk.setScale(lk.getScaleX() * 0.8);
            }
            this.tabs.push({ b: tb, l: tl, lk: i ? lk : null });
        }
        this.timePill = this._spr(pn, 'ui.timePill', rx(M.timePill[0]), ry(M.timePill[1]), u(M.timePill[2]), 2);
        this.timeLb = this._lab(pn, '', tx(T.time), rx(M.timePill[0]), ry(M.timePill[1]) + u(1), {}, 3);
        // 5 hàng
        this.rows = [];
        for (i = 0; i < 5; i++) {
            var y = ry(M.row0[1] + M.rowStep * i);
            var row = new cc.Node();
            if (row.setCascadeOpacityEnabled) row.setCascadeOpacityEnabled(true);
            row.setPosition(rx(M.row0[0]), y);
            pn.addChild(row, 3);
            var on = this._spr(row, 'ui.rowOn', 0, 0, u(M.row0[2]), 0), off = this._spr(row, 'ui.rowOff', 0, 0, u(M.row0[2]), 0);
            var rk = null;
            if (i < 3) rk = this._spr(row, 'ui.rk' + (i + 1), u(M.rk[0] - M.row0[0]), u(M.row0[1] - M.rk[1]), u(M.rk[2]), 2);
            else rk = this._lab(row, String(i + 1), tx(T.rank), u(M.rk[0] - M.row0[0]), u(M.row0[1] - M.rk[1]), { color: [86, 9, 5], plain: true }, 2);
            var av = this._spr(row, 'ui.av_mia', u(M.av[0] - M.row0[0]), u(M.row0[1] - M.av[1]), u(M.av[2]), 2);
            var nm = this._lab(row, '', tx(T.name), u(M.name[0] - M.row0[0]), u(1), { color: [98, 15, 8], plain: true, ax: 0 }, 3);
            var sc = this._lab(row, '', tx(T.score), u(M.score[0] - M.row0[0]), u(1), { color: [99, 14, 8], plain: true, ax: 1 }, 3);
            this.rows.push({ n: row, on: on, off: off, av: av, nm: nm, sc: sc, rk: rk });
        }
    },

    _tab: function (n) {
        if (n === 0) return;
        var lv = SDMeta.CFG.WORLD_LV[n];
        this._toast(SDText.T.locked + ' ' + lv, this.tabs[n].b.n);
    },

    _toast: function (text, near) {
        var p = near.convertToWorldSpace(cc.p(0, 0));
        var l = SDArt.label(text, 16, {});
        l.setPosition(Math.max(this.S + 80, Math.min(this.W - 80, p.x)), p.y - 30);
        this.addChild(l, 50);
        l.runAction(cc.sequence(cc.delayTime(1.1), cc.fadeOut(0.3), cc.removeSelf()));
    },

    // ================================================================== giữa: logo, Gummy, bục, biển tên, thú
    _buildCenter: function () {
        var M = SDLobby.M, k = this.k, g = this.g;
        var u = function (px) { return px * k * g; };
        // khối giữa (logo + bục + hero + thú): từ vị trí mockup trong cụm cân giữa màn (_xC) dời phải cho khe trái (mép phải bảng tuần
        // -> mép trái bục) và khe phải (mép phải bục / thú -> mép phải cụm = mép phải PLAY) cân nhau (anh 02/12: nhân vật sát bảng)
        var hx = this._xC(M.hero[0]), pnR = this._xL(M.panel[0] + M.panel[2] / 2), hhU = SDSkins.G.lH * g;
        var sc = hx + u(M.stage[0] - M.hero[0]), gL = sc - u(M.stage[2]) * 0.5;
        var gR = Math.max(sc + u(M.stage[2]) * 0.5, hx + SDLobby.PET_AT[0] * hhU + 0.55 * SDSkins.G.petR * hhU);
        hx += Math.max(0, SDLobby.SHIFT * ((pnR + this._xR(1012) - u(20)) - (gL + gR)) * 0.5);
        // màn hẹp: chân hero không vượt quá mép trái PLAY (hero đứng trên cột PLAY trông lệch)
        hx = Math.max(this._xC(M.hero[0]), Math.min(hx, this._xR(M.play[0]) - u(M.play[2]) * 0.5 - 22));
        // logo theo chỗ DỌC (không thu theo bề ngang như thân): màn vuông (4:3) logo đủ cỡ + sát thanh trên như mockup (anh 02/12:
        // 4:3 logo bé và thấp); không lấn bảng xếp hạng quá mức mockup (mép giọt kẹo đè 6,4 px)
        var gl = Math.min(1, (this.HH - this.TB) / (598 * k)), ul = function (px) { return px * k * gl; };
        var lgx = Math.max(hx + u(M.logo[0] - M.hero[0]), pnR + ul(M.logo[2] / 2 - 6.4));
        this.logo = this._spr(this, 'ui.logo', lgx, this.HH - this.TB - ul(M.logo[1] - 70), ul(M.logo[2]), 6);
        this.stage = this._node(3);
        this.stage.setPosition(hx, this._yB(M.hero[1]));
        var sx = u(M.stage[0] - M.hero[0]), sy = u(M.hero[1] - M.stage[1]);
        this._spr(this.stage, 'ui.stage', sx, sy, u(M.stage[2]), 0);
        // hero + thú đang dùng (SDSkins; cao SDSkins.G.lH x g, thú petR x cao hero, bay cạnh vai phải): _skinSet
        this.hero = new cc.Sprite();
        this.stage.addChild(this.hero, 2);
        // chớp mắt: miếng mắt nhắm (SDSkins hero.eyes) là sprite con của hero, chỉ hiện lúc chớp trên khung idle1
        this.eyes = new cc.Sprite();
        this.hero.addChild(this.eyes, 1);
        this.eyes.setVisible(false);
        this.plate = this._plate3(this.stage, u(M.plate[0] - M.hero[0]), u(M.hero[1] - M.plate[1]), u(M.plate[2]), 3);
        this.plateLb = this._lab(this.stage, '', Math.max(SDLobby.MIN_TXT, SDLobby.TXT.plate * g), u(M.plate[0] - M.hero[0]), u(M.hero[1] - M.plate[1]) + u(1), { color: [100, 13, 8], plain: true }, 4);
        this.pet = new cc.Sprite();
        this.addChild(this.pet, 4);
        this._skinSet();
    },

    /** Hero + thú đang dùng lên bục: nạp trang skin của bộ này, GỠ trang skin cũ (đổi hero / thú ở màn HEROES / PETS: update
     *  thấy id đổi thì gọi lại — không rò bộ nhớ). Thú '' = không thú (ẩn). */
    _skinSet: function () {
        var P = this.P, g = this.g;
        this.heroId = P.hero; this.petId = P.pet;
        var H = SDSkins.use(P.hero, P.pet, true), PT = SDSkins.pet(P.pet);
        this.skin = H; this.petSkin = PT;
        // MỘT khung đứng + chuyển động nội suy (SDIdle): thở, chớp mắt, nhún + vẫy định kỳ — không đổi tranh liên tục (hết giật)
        SDSkins.setFrame(this.eyes, H.eyes.f);
        this.eyes.setPosition(H.eyes.x, H.eyes.y);
        this.eyes.setVisible(false);
        this.hero.setPosition(0, 0);
        var idle = H.idle.f[0], wave = H.wave.f[H.wave.f.length - 1];
        // trần nhún: đỉnh hình (khung đứng / vẫy, đo hộp nội dung) không lên quá đáy logo - 3 đv (anh: hero và logo đè nhau)
        var topH = Math.max(SDIdle.topOf(idle, H.lk * g), SDIdle.topOf(wave, H.lk * g));
        var logoB = this.logo.getPositionY() - SDUi.contentPx('ui.logo').h * this.logo.getScale() * 0.5;
        this.idleH = SDIdle.hero(this.hero, { base: H.lk * g, h: H.lh * g, idle: idle, wave: wave, top: topH,
                                              room: logoB - 3 - (this.stage.getPositionY() + topH),
                                              eyes: this.eyes, set: SDSkins.setFrame, first: this._introDone ? undefined : 2.2 });
        this.idleH.step(0);
        var hh = H.lh * g;
        this.petX = this.stage.getPositionX() + SDLobby.PET_AT[0] * hh;
        this.petBase = this.stage.getPositionY() + SDLobby.PET_AT[1] * hh;
        this.pet.stopAllActions();
        this.pet.setPosition(this.petX, this.petBase);
        this.idleP = null;
        if (PT) {
            this.petK = PT.lH * g / Math.max(1, PT.ch);
            var pe = SDSkins.setFrame(this.pet, PT.show.f[0]) || 1;
            this.idleP = SDIdle.pet(this.pet, { base: this.petK * pe, h: PT.lH * g, x: this.petX, y: this.petBase });
            this.idleP.step(0);
        }
        this.pet.setVisible(!!PT && this._introDone !== false);
        if (this._introDone) this.petIn = !!PT;
        this._plateText();
    },

    /** Biển tên 3 mảnh cắt từ khung TRƠN ui.plate (đầu trái + dải giữa kéo ngang + đầu phải, setTextureRect): tên hero dài
     *  (CHOCO KNIGHT • Lv.10) thì biển dài ra, chữ giữ cỡ mockup. node.sdSet(rộng nội dung đv); sdW / sdH = hộp hình. */
    _plate3: function (par, x, y, wMin, z) {
        var d = SDKit.A['ui.plate'], fr = SDArt.frame(d.f), gp = SDKit.piece(d.f);
        var n = new cc.Node();
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        n.setPosition(x, y);
        par.addChild(n, z);
        n.sdW = wMin; n.sdH = 1;
        if (!fr || !gp) return n;
        var r = fr.getRect(), cw = gp.bx1 - gp.bx0, k = wMin / cw, cap = Math.round(r.width * SDLobby.PLATE_CAP), mid = 4;
        var L = new cc.Sprite(fr), Mm = new cc.Sprite(fr), R = new cc.Sprite(fr);
        L.setTextureRect(cc.rect(r.x, r.y, cap, r.height));
        Mm.setTextureRect(cc.rect(r.x + Math.round(r.width / 2) - mid / 2, r.y, mid, r.height));
        R.setTextureRect(cc.rect(r.x + r.width - cap, r.y, cap, r.height));
        L.setAnchorPoint(1, 0.5); Mm.setAnchorPoint(0.5, 0.5); R.setAnchorPoint(0, 0.5);
        n.addChild(L, 0); n.addChild(Mm, 0); n.addChild(R, 0);
        n.sdH = (gp.by1 - gp.by0) * k;
        n.sdSet = function (w) {
            var cwd = Math.max(wMin, w), full = cwd + (r.width - cw) * k, mw = Math.max(0.5, full - 2 * cap * k);
            L.setScale(k); R.setScale(k); Mm.setScale(mw / mid, k);
            L.setPosition(-mw / 2 + 0.3, 0); Mm.setPosition(0, 0); R.setPosition(mw / 2 - 0.3, 0);       // chồng 0,3 đv: không lộ khe
            n.sdW = cwd;
        };
        n.sdSet(wMin);
        return n;
    },

    /** Biển tên = tên hero đang dùng • Lv.cấp hero; biển dài theo chữ (chữ giữa 2 đinh tán). */
    _plateText: function () {
        var P = this.P, dh = SDData.hero(P.hero), lv = (P.hl && P.hl[P.hero]) || 1;
        var t = (dh ? dh.name : SDText.T.heroName) + ' • ' + SDText.T.lv + lv;
        if (t === this._plateT) return;
        this._plateT = t;
        this.plateLb.setText(t);
        if (this.plate.sdSet) this.plate.sdSet(this.plateLb.textW() + 2 * SDLobby.PLATE_IN * this.g);
    },

    // ================================================================== nút dưới + PLAY
    _buildMenu: function () {
        var M = SDLobby.M, k = this.k, g = this.g, self = this, ctl = this.ctl, i;
        var u = function (px) { return px * k * g; };
        var keys = ['ui.mnHeroes', 'ui.mnPets', 'ui.mnTreasures', 'ui.mnShop', 'ui.mnMissions'];
        var act = [function () { SDHeroes.open(self, 'heroes'); }, function () { SDHeroes.open(self, 'pets'); },
                   function () { SDTreasure.open(ctl); }, function () { SDShop.open(self, 'special'); },
                   function () { SDMissions.open(self, 'daily'); }];
        this.menu = [];
        // màn dài hơn mockup (20:9 ...): dãy 5 nút TRẢI đều từ mép trái tới trước PLAY (anh 02/12: trái dày, giữa / phải trống);
        // màn đúng tỉ lệ mockup giữ y mockup
        var mL = this._xL(M.menu[0][0] - M.menu[0][1] / 2), mR0 = this._xL(M.menu[4][0] + M.menu[4][1] / 2);
        var mR = Math.max(mR0, this._xR(M.play[0] - M.play[2] / 2) - u(26)), sp = (mR - mL) / (mR0 - mL);
        for (i = 0; i < 5; i++) {
            var mm = M.menu[i], mx = mL + (this._xL(mm[0]) - mL) * sp;
            this.menu.push(SDUi.btn(this, this, keys[i], mx, this._yB(M.menuY), { w: u(mm[1]), z: 6 }, act[i]));
        }
        this.missDot = SDMissions.badge(this.menu[4], 0);      // chấm đỏ: rương / thành tích nhận được (cập nhật ở _refresh)
        this.play = SDUi.btn(this, this, 'ui.play', this._xR(M.play[0]), this._yB(M.play[1]), { w: u(M.play[2]), z: 7, sound: 'start' }, function () {
            self.onPlay();
        });
    },

    /** Số liệu hồ sơ -> sảnh (mạng, cấp, XP, xu, gems, bảng tuần). first: đặt đích cho đếm số. */
    _refresh: function (first) {
        var P = this.P, i;
        var L = SDMeta.lives(P);
        for (i = 0; i < 5; i++) { this.hearts[i].on.setVisible(i < L.n); this.hearts[i].off.setVisible(i >= L.n); }
        var tt = L.n >= L.max ? SDText.T.full : SDMeta.clock(L.next);
        if (tt !== this._lifeTxt) this._setLifeT(tt);
        var need = SDMeta.need(P.lv);
        this.xpTarget = Math.min(100, P.xp / need * 100);
        if (this._lvXp !== P.lv * 100000 + P.xp) {          // chữ chỉ dựng lại khi số đổi (setString = vẽ lại texture)
            this._lvXp = P.lv * 100000 + P.xp;
            this.lvLb.setText(String(P.lv));
            this.xpLb.setText(SDText.T.xp + ' ' + P.xp + ' / ' + need);
            var xw = this.xpLb.inkW();
            if (xw > this.xpR - this.xpL) { this.xpLb.setText(P.xp + ' / ' + need); xw = this.xpLb.inkW(); }
            this.xpLb.setPositionX(Math.max(this.xpL + xw * 0.5, Math.min(this.xpR - xw * 0.5, this.xpX)));
        }
        this._plateText();
        if (this.missDot) this.missDot.setN(SDMissions.count(P));
        var R = SDMeta.ranking(P), sig = R.you;
        for (i = 0; i < 5; i++) sig = sig * 7 + R.rows[i].score * (i + 1);
        if (sig !== this._rkSig) {
            this._rkSig = sig;
            for (i = 0; i < 5; i++) {
                var r = R.rows[i], w = this.rows[i];
                w.on.setVisible(r.you); w.off.setVisible(!r.you);
                var f = SDArt.frame(SDKit.A['ui.' + r.av].f);
                if (f) w.av.setSpriteFrame(f);
                w.nm.setText(r.you ? SDText.T.you : r.name);
                w.sc.setText(String(r.score));
            }
        }
        var tl = SDText.T.timeLeft + '  ' + SDMeta.left(R.left);
        if (tl !== this._tlTxt) { this._tlTxt = tl; this.timeLb.setText(tl); }
        if (first) this.cnt = { t: -0.7, coins: P.coins, gems: P.gems, xp: this.xpTarget };
        else { this.coins.num.set(P.coins); this.gems.num.set(P.gems); this.xp.setPct(this.xpTarget); }
    },

    /** Hiện lần lượt, NHẸ (anh 02/12: hiệu ứng vào sảnh loạn, đè nhau): mỗi món mờ dần vào + trượt / phóng NGẮN (easeOut, không nảy
     *  vượt), thứ tự không chồng nhau — thanh trên -> bảng -> logo -> bục + hero -> nút -> thú -> PLAY. Logo và hero không bao giờ
     *  bay qua nhau (hero chỉ nhô lên 16 đv từ bục, logo chỉ phóng 0,94 -> 1 tại chỗ). Món chờ lượt ẨN hẳn. */
    _intro: function () {
        var self = this, i;
        this._introDone = false;
        var cascade = function (n) {
            if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
            var ch = n.getChildren ? n.getChildren() : [];
            for (var j = 0; j < ch.length; j++) cascade(ch[j]);
        };
        // node mờ vào sau delay; from(n) đặt trạng thái đầu, to(n) trả action chạy song song với fade
        var reveal = function (node, delay, dur, from, to) {
            node.setVisible(false);
            node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () {
                cascade(node);
                node.setOpacity(0);
                node.setVisible(true);
                if (from) from(node);
                node.runAction(to ? cc.spawn(cc.fadeIn(dur), to(node, dur)) : cc.fadeIn(dur));
            })));
        };
        var slideIn = function (node, delay, dur, dx, dy) {
            var x = node.getPositionX(), y = node.getPositionY();
            reveal(node, delay, dur, function (n) { n.setPosition(x + dx, y + dy); },
                function (n, d) { return cc.moveTo(d, cc.p(x, y)).easing(cc.easeOut(2.6)); });
        };
        var grow = function (node, delay, dur, k0) {
            var k = node.getScale();
            reveal(node, delay, dur, function (n) { n.setScale(k * k0); },
                function (n, d) { return cc.scaleTo(d, k).easing(cc.easeOut(2.6)); });
        };
        slideIn(this.top, 0, 0.3, 0, 36);
        slideIn(this.rank, 0.1, 0.38, -48, 0);
        for (i = 0; i < this.rows.length; i++) slideIn(this.rows[i].n, 0.28 + i * 0.045, 0.28, 0, -10);
        grow(this.logo, 0.2, 0.42, 0.94);
        // bục + hero: nhô nhẹ lên từ bục, xong thì chào (nhún + vẫy của SDIdle)
        slideIn(this.stage, 0.36, 0.4, 0, -16);
        this.runAction(cc.sequence(cc.delayTime(0.85), cc.callFunc(function () { if (self.idleH) self.idleH.poke(); })));
        for (i = 0; i < this.menu.length; i++) grow(this.menu[i].n, 0.46 + i * 0.05, 0.26, 0.9);
        // thú: lướt vào từ phải + mờ dần (update nội suy, không action: SDIdle giữ vị trí mỗi khung)
        this.pet.setVisible(false);
        this.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () {
            self._introDone = true;
            if (!self.petSkin) return;                  // không thú: giữ ẩn
            self.petInT = 0;
            self.pet.setOpacity(0);
            self.pet.setVisible(true);
            self.petIn = true;
        })));
        grow(this.play.n, 0.72, 0.3, 0.9);
        // PLAY thở chậm, biên độ nhỏ (nhẹ nhàng, vẫn mời bấm)
        var pk = this.play.n.getScale();
        this.play.n.runAction(cc.sequence(cc.delayTime(1.1), cc.callFunc(function () {
            self.play.n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, pk * 1.035).easing(cc.easeSineInOut()),
                cc.scaleTo(0.9, pk).easing(cc.easeSineInOut()))));
        })));
    },

    _pokeHero: function (pt) {
        var q = this.stage.convertToNodeSpace(pt), hh = this.skin.lh * this.g;
        if (Math.abs(q.x) < hh * 0.36 && q.y > -10 && q.y < hh) {
            if (this.idleH) this.idleH.poke();
            SDSound.play('candy');
            return;
        }
        if (this.idleP && this.petIn && Math.abs(pt.x - this.pet.getPositionX()) < hh * 0.3 && Math.abs(pt.y - this.pet.getPositionY()) < hh * 0.3) {
            this.idleP.happy();
            SDSound.play('candy');
        }
    },

    update: function (dt) {
        dt = Math.min(dt, 0.1);
        // hero / thú đổi ở màn khác (HEROES / PETS) -> bục đổi theo (nạp trang mới, gỡ trang cũ)
        if (this.P.hero !== this.heroId || this.P.pet !== this.petId) this._skinSet();
        if (this.idleH) this.idleH.step(dt);
        // thú: lướt vào (0,5 s, easeOut) rồi lơ lửng (SDIdle.pet)
        if (this.idleP && this.petIn) {
            var px = this.petX;
            if (this.petInT !== undefined && this.petInT < 1) {
                this.petInT = Math.min(1, this.petInT + dt / 0.5);
                var e = 1 - Math.pow(1 - this.petInT, 3);
                px = this.petX + 56 * (1 - e);
                this.pet.setOpacity(Math.round(255 * Math.min(1, this.petInT * 1.6)));
            }
            this.idleP.at(px, this.petBase);
            this.idleP.step(dt);
        }
        // đếm số xu / gems / XP
        var c = this.cnt;
        if (c && c.t < 0.9) {
            c.t += dt;
            var p = Math.max(0, Math.min(1, c.t / 0.8));
            p = 1 - (1 - p) * (1 - p);
            this.coins.num.set(Math.round(c.coins * p));
            this.gems.num.set(Math.round(c.gems * p));
            this.xp.setPct(c.xp * p);
        }
        // giờ hồi mạng / thời gian còn lại của tuần: 4 lần / giây (chuỗi chỉ đổi khi số đổi)
        this.tick = (this.tick || 0) + dt;
        if (this.tick >= 0.25) { this.tick = 0; this._refresh(false); }
    },

    onPlay: function () {
        if (this._going) return;
        var self = this, ctl = this.ctl;
        var pk = this.play.n.getScale();
        this.play.n.stopAllActions();
        this.play.n.setScale(pk);
        if (!SDMeta.lives(this.P).n) { ctl.livesPop(this); return; }
        this._going = true;
        this.play.n.runAction(cc.sequence(cc.scaleTo(0.08, pk * 0.92), cc.scaleTo(0.1, pk * 1.04), cc.callFunc(function () {
            self._going = false;
            SDReady.open(self);                     // PLAY -> màn READY (boost + START mới trừ mạng, vào ván)
        })));
    },

    /** Popup (SDUi.Pop) đặt dưới thanh trên (đáy huy hiệu cấp = mép thấp nhất của thanh, mockup y 74). */
    popAvoid: function () {
        return [{ x0: 0, x1: this.W, y0: this._tY(74), y1: this.HH }];
    },

    onBack: function () {
        if (this.pops.length) {
            var top = this.pops[this.pops.length - 1];
            if (top.onBack) top.onBack(); else top.close();
            return;
        }
        this.ctl.exitGame();
    }
});
// px mockup sảnh (1012 x 668): [tâm x, tâm y, rộng(, cao)] — đo bằng runner-work/g/measure.py (khớp mẫu mảnh kit + màu)
// cỡ chữ (đv ở tỉ lệ 1): chiều cao chữ hoa / chữ số Asap ExtraBold = mockup (runner-work/txt/measure_txt.py đo phần lẻ điểm ảnh trên
// mock_lobby, cùng cách đo trên chính font); chữ COINS / GEMS mockup chỉ 12,3 -> lên MIN_TXT (luật >= 11 dp thắng). curAdv = bước
// chữ số đo trên mockup (em) — giãn KHOẢNG giữa chữ số, không giãn hình chữ.
SDLobby.TXT = { lives: 13.6, timer: 13.7, curLb: 12.3, curNum: 17.9, curAdv: 0.551, xp: 14.1, badge: 29.7, world: 13.8, time: 14.75,
                name: 16.6, score: 18.6, rank: 19.6, plate: 18.8 };
SDLobby.MIN_TXT = 13.6;
SDLobby.PET_AT = [0.6, 0.64];   // giữa thân thú so chân hero (x cao hero): bên phải, ngang vai (luật: thú bay cạnh vai)
SDLobby.PLATE_IN = 20.5;        // lề chữ biển tên mỗi bên (đv ở g = 1): mép trong đinh tán (px 45 / 307 khung, mockup)
SDLobby.PLATE_CAP = 0.2;        // đầu biển tên (đinh tán + bo) = 20 % bề ngang khung mỗi bên; giữa (trơn) kéo ngang    // đv: cỡ chữ nhỏ nhất = 11,2 dp ở máy 1080 px cao 420 dpi (0,823 dp / đv) — luật chữ đọc được >= 11 dp
SDLobby.MG = 0.3;       // phần dư bề ngang (màn dài hơn mockup) làm lề mỗi bên; còn lại thành khe giữa bảng / khối giữa / PLAY
SDLobby.SHIFT = 1;       // khối giữa dời phải: 1 = khe trái / phải cân hẳn, 0 = vị trí mockup
SDLobby.FLOOR = 0.39;   // chân tường nền sảnh (tỉ lệ chiều cao màn từ đáy): mockup 3:2 = 0,371; nâng nhẹ cho bục đứng hẳn trên sàn
SDLobby.M = {
    badge: [50.5, 37.6, 72.6], xp: [164, 35.7, 186], xpLb: [155, 35],
    lives: [394, 34, 242], livesLb: [314, 34.5], heart0: [352, 34.8, 25.8], heartStep: 23, livesT: [482.5, 35],
    coins: { pill: [610, 35.5, 160], icon: [555.9, 34.9, 43.2], lb: [606, 23.5], num: [613.5, 44], plus: [666.4, 34.9, 38.2] },
    gems: { pill: [779.5, 35.5, 151], icon: [731.3, 35.9, 46], lb: [783, 23.5], num: [783, 44], plus: [831.7, 35.2, 38.7] },
    mail: [898.3, 35.6, 61.1], gear: [969.7, 35.1, 56.3],
    logo: [523.7, 134.6, 292.2],
    panel: [197, 336, 374],
    tabs: [[90.5, 206.9, 114.9], [200, 207.5, 108.3], [305, 207.5, 108.3]], timePill: [194.9, 245.9, 198.8],
    row0: [197.1, 294.8, 346.6], rowStep: 49.75, rk: [65.3, 293, 36.2], av: [124, 292.5, 52.8], name: [161, 293], score: [346, 293],
    stage: [591.4, 470.5, 373.8], plate: [601, 495.6, 215.5], hero: [576.1, 464.8], pet: [715.8, 260.8, 115.9, 98],
    menu: [[89.5, 116.9], [219.7, 115.3], [352.3, 117.6], [485.3, 116.4], [619.6, 121]], menuY: 592.5,
    play: [844.8, 588.5, 295.2]
};
