// FILE: src/jsGames/SweetDash/SDLobby.js
/**
 * SẢNH Gummy Rush (mã SweetDash, khung ngang) — bố cục theo mockup "11 GUMMY RUSH" anh duyệt, toạ độ ĐO bằng script trên mockup
 * (runner-work/g/measure.py -> bảng SDLobby.M, px mockup 1012 x 668; 1 px = 500 / 668 đv):
 *   - Thanh trên: BACK (luật studio: góc trên trái, về portal) | huy hiệu cấp + thanh XP | LIVES (5 tim + giờ hồi) ...
 *     COINS (+) | GEMS (+) | cài đặt — MỖI viên / nút một nền riêng trên dải bánh quế (không tấm nền chung). Nhóm trái neo lề
 *     trái, nhóm phải neo lề phải; màn hẹp thì thu cả thanh (gT).
 *   - Trái: bảng WEEKLY RANKING (một world: viên thời gian còn lại ngay dưới chữ tiêu đề; danh sách giải 25 người CUỘN — SDMeta).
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
    /** o.daily: lần đầu trong ngày còn quà (SDController.toLobby) -> popup DAILY REWARD sau khi sảnh bung (SDDaily.pop). */
    ctor: function (ctl, o) {
        this._super();
        this.ctl = ctl;
        this.o = o || {};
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
        if (typeof SDCheat !== 'undefined') SDCheat.lobbyBtn(this);      // gói test: nút CHEAT góc phải dưới thanh trên (SDCheat)
        this._refresh(true);
        this._intro();
        // thưởng hạng tuần cũ chờ nhận (SDMeta.week -> p.wkPay): popup WEEKLY REWARD sau khi sảnh bung xong
        // quà ngày (o.daily): popup DAILY sau 0,8 s; đóng xong mà còn thưởng tuần thì SDDaily.pop tự mở WEEKLY
        // combo ẩn tìm ra (P.cmbNew — 07/12 tìm ra lúc USE / EQUIP cặp ở HEROES / PETS, popup bật ngay ở đó; còn sót, vd tắt app giữa
        // popup): popup SECRET COMBO! TRƯỚC (0,8 s); đóng xong mới tới DAILY / WEEKLY
        var cmb = SDHeroes.comboDue(P);
        if (cmb) this.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () {
            if (me.pops.length) return;
            SDHeroes.comboPop(me, cmb, function () {
                if (me.o.daily) SDDaily.pop(me);
                else if (P.wkPay) SDDaily.weekPop(me);
            });
        })));
        else {
            if (this.o.daily) this.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () { if (!me.pops.length) SDDaily.pop(me); })));
            if (P.wkPay) this.runAction(cc.sequence(cc.delayTime(1.3), cc.callFunc(function () { if (!me.pops.length) SDDaily.weekPop(me); })));
        }
        var me = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var pt = t.getLocation();
                // trong khung danh sách bảng tuần (không popup mở): kéo cuộn — trong khung không có nút nào
                if (!me.pops.length && !me.ls.drag && me._lsHit(pt)) { me._lsDown(pt, t.getID()); return true; }
                if (SDUi.route(me, 'b', pt)) return true;
                me._pokeHero(pt);
                return true;
            },
            onTouchMoved: function (t) {
                var d = me.ls.drag;
                if (d && d.id === t.getID()) me._lsMove(t.getLocation());
            },
            onTouchEnded: function (t) {
                var d = me.ls.drag;
                if (d && d.id === t.getID()) { me._lsUp(); return; }
                SDUi.route(me, 'e', t.getLocation());
            },
            onTouchCancelled: function (t) {
                var d = me.ls.drag;
                if (d && d.id === t.getID()) { me._lsUp(); return; }
                SDUi.route(me, 'c', t.getLocation());
            }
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
    // dọc: thu quanh TÂM lòng bánh quế (35 px mockup) — màn hẹp (gT < 1) các viên nhỏ lại vẫn giữa lòng, không dạt lên đỉnh màn
    _tY: function (my) { return this.HH - (SDLobby.TOP_CY + (my - SDLobby.TOP_CY) * this.gT) * this.k; },
    /** Đáy thanh trên (đv màn, y lên): hết sọc kẹo dưới dải bánh quế — nội dung / popup dưới mức này. */
    _barB: function () { return this.HH - this.TBV; },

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
        // dải bánh quế nền thanh trên (lặp ngang hết bề rộng): lòng bánh quế tới 70 px mockup như mockup 11gummy (các viên nằm GỌN
        // trong lòng, cách mép dưới như mockup), sọc kẹo nằm dưới lòng (anh 03/12: thanh chật về chiều cao — trước dải cao 53 đv,
        // sọc kẹo cắt ngang đáy các viên). Không thu theo gT. TBV = đáy thấy được của dải (hết sọc) tính từ đỉnh màn.
        var tb = SDArt.sprite('ui.tb'), tg = SDKit.piece(SDKit.A['ui.tb'].f), tk = tb.sdK, tw = tg.w * tk;
        this.TBV = tg.h * tk * SDLobby.TB_VIS;
        // iOS (anh 09/12 "top bar đang bị hở phía trên"): art ui.tb có TB_PAD hàng trong suốt trên đỉnh -> đẩy CẢ thanh (nền + viên + nút)
        // lên đúng chừng đó cho nền kịch sát trần; đáy thanh (_barB) giữ nguyên. Android giữ y nguyên.
        if (cc.sys && cc.sys.os === cc.sys.OS_IOS) top.setPositionY(Math.round(SDLobby.TB_PAD * tg.h * tk * 10) / 10);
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
        // 07/12 (anh: "XP với LIVES to hơn chút, căn giữa slot theo chiều dọc; COINS / GEMS cách xa setting 1 chút, tự giãn theo độ
        // dài số"): mọi viên + nút tâm dọc = TÂM LÒNG BÁNH QUẾ (SDLobby.TOP_CY đo từ art ui.tb, không theo y lệch của mockup);
        // XP + LIVES to TOP_UP lần (XP giữ mép trái dưới huy hiệu, dài sang phải; LIVES dời theo, giữ khe mockup LIVES_GAP)
        var CY = SDLobby.TOP_CY, UP = SDLobby.TOP_UP;
        // BACK (nút tròn cao gần bằng lòng: giữ y mockup — cách đáy lòng >= 2 đv)
        this.back = SDUi.btn(this, top, 'ui.back', this.S + 8 + u(61.1) * 0.5, this._tY(35.6), { w: u(61.1), z: 6, hitW: 64, hitH: 64 }, function () { self._leave(); });
        // App "một game" trên iOS: không được rời game -> ẩn BACK (về portal) + on = false, SDUi.hit bỏ qua (anh 11/12)
        if (typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame()) {
            this.back.n.setVisible(false);
            this.back.on = false;
        }
        // huy hiệu cấp + XP
        var xw = M.xp[2] * UP, xl = M.xp[0] - M.xp[2] * 0.5, xc = xl + xw * 0.5, xr = xl + xw;
        var xlx = M.xpLb[0] + (xr - (M.xp[0] + M.xp[2] * 0.5)) * 0.5;
        this.xp = SDUi.bar3(top, 'ui.xpTrack', 'ui.xpFill', 'ui.xpFrame', this._tL(xc), this._tY(CY), u(xw), 2);
        this.xpLb = this._lab(this.xp.node, '', tx(T.xp * UP), u(xlx - xc), u(M.xp[1] - M.xpLb[1]) * UP, { edge: [4, 31, 35] }, 6);
        // phần thanh XP lộ ra (phải huy hiệu .. trong viền phải): chữ không chui dưới huy hiệu khi chữ không thu theo thanh
        this.xpL = u(M.badge[0] + M.badge[2] * 0.5 - xc) + 3;
        this.xpR = u(xw * 0.5 - 12 * UP);
        this.xpX = u(xlx - xc);
        // huy hiệu: lệch dọc so thanh XP như mockup (37,6 - 35,7)
        this.badge = this._spr(top, 'ui.badge', this._tL(M.badge[0]), this._tY(CY + M.badge[1] - M.xp[1]), u(M.badge[2]), 4);
        this.lvLb = this._lab(top, '1', tx(T.badge), this._tL(M.badge[0]), this._tY(CY + M.badge[1] - M.xp[1]) + 1, { edge: [146, 1, 7] }, 5);
        // LIVES: cả viên (khung + chữ + tim) phóng UP quanh tâm; số đo bên trong vẫn px mockup của viên gốc
        var lw = M.lives[2] * UP, lc = xr + SDLobby.LIVES_GAP + lw * 0.5;
        this.lives = SDUi.pill3(top, 'ui.lives', u(M.lives[2]), 2);
        this.lives.setPosition(this._tL(lc), this._tY(CY));
        this.lives.setScale(UP);
        this.lives.sdW *= UP; this.lives.sdH *= UP;
        this.livesR = this._tL(lc) + this.lives.sdW * 0.5;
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
        this.livesBtn = SDUi.btn(this, top, null, this._tL(lc), this._tY(CY), { w: u(lw), h: u(56) * UP, sound: 'button' }, function () {
            var L = SDMeta.lives(self.P);
            if (L.n < L.max) ctl.livesPop(self);
        });
        // COINS / GEMS (bỏ nút thư 02/12): neo PHẢI — GEMS cách nút cài đặt SDLobby.CUR_GAP px mockup (trước 15), COINS cách GEMS
        // CUR_SEP như mockup. Bề ngang mỗi viên = icon + max(chữ COINS, dãy số) + nút + (lề trong như mockup) — số dài thì viên dài
        // sang TRÁI (sdSetW + _curLayout khi bề ngang dãy số đổi). Tối đa: hai viên chia khoảng từ mép phải LIVES (+ CUR_MIN) tới nút
        // cài đặt; số dài hơn thì rút gọn 12K / 3M (SDUi.num cells).
        var gearL = this._tR(M.gear[0]) - u(M.gear[2]) * 0.5;
        this.curR = gearL - u(SDLobby.CUR_GAP);
        this._curSep = u(SDLobby.CUR_SEP);
        var curRoom = this.curR - (this.livesR + u(SDLobby.CUR_MIN)) - this._curSep;
        var cur = function (m, icon, lbl, onPlus) {
            var pl0 = m.pill[0] - m.pill[2] * 0.5, pr0 = m.pill[0] + m.pill[2] * 0.5;
            var icIn = u(m.icon[0] - pl0), plIn = u(pr0 - m.plus[0]);
            var fixL = u(m.icon[0] + m.icon[2] * 0.5 - pl0 + SDLobby.CUR_PAD), fixR = u(pr0 - m.plus[0] + m.plus[2] * 0.5 + SDLobby.CUR_PAD);
            var n = SDUi.pill3(top, 'ui.cur', u(m.pill[2]), 2);
            n.setPosition(0, self._tY(CY));
            var ic = self._spr(n, icon, 0, u(m.pill[1] - m.icon[1]), u(m.icon[2]), 3);
            var lb = self._lab(n, lbl, tx(T.curLb), 0, u(m.pill[1] - m.lb[1]), {}, 3);
            var maxW = curRoom * 0.5, room = maxW - fixL - fixR;
            // màn hẹp: chữ COINS / GEMS (không thu dưới MIN_TXT) không lọt viên tối đa thì bỏ chữ (icon đủ nghĩa), số vào giữa dọc
            var capOn = lb.inkW() + 2 <= room;
            lb.setVisible(capOn);
            // số ô tối đa = số chữ số lọt viên tối đa (theo cỡ chữ thật, 3..7); dãy n ô = (n - 1) bước + 1 chữ số (0,535 em + viền 2 x 0,09 em)
            var nf = tx(T.curNum), cells = Math.max(3, Math.min(7, Math.floor((room - 0.72 * nf) / (nf * T.curAdv)) + 1));
            var num = SDUi.num(n, nf, cells, 'c', { adv: T.curAdv, cells: cells });
            num.cells = cells;
            num.n.setPositionY(capOn ? u(m.pill[1] - m.num[1]) : u(1));
            var pb = SDUi.btn(self, top, 'ui.plus', 0, self._tY(CY + m.plus[1] - m.pill[1]), { w: u(m.plus[2]), z: 4, hitW: 48, hitH: 48 }, onPlus);
            var o = { n: n, num: num, lb: lb, icon: ic, plus: pb, capOn: capOn, minC: capOn ? lb.inkW() + 2 : 0, nf: nf,
                      fixL: fixL, fixR: fixR, icIn: icIn, plIn: plIn, w: -1 };
            // bề ngang theo dãy số: set gọi từ sảnh / mọi màn / xu bay -> xếp lại viên (chỉ khi bề ngang đổi)
            var set0 = num.set;
            num.set = function (v) { set0(v); self._curLayout(); };
            return o;
        };
        // nút + cạnh COINS / GEMS (sảnh + mọi màn SDScreen): cửa hàng đúng tab (SDShop tự đổi tab tại chỗ)
        this.coins = cur(M.coins, 'ui.coin', SDText.T.coins, function () { SDShop.open(self, 'coins'); });
        this.gems = cur(M.gems, 'ui.gem', SDText.T.gems, function () { SDShop.open(self, 'gems'); });
        this._curLayout();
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

    /** Xếp viên COINS / GEMS theo bề ngang dãy số (neo phải: GEMS sát curR, COINS bên trái GEMS cách CUR_SEP). Chỉ đổi khi bề ngang đổi. */
    _curLayout: function () {
        if (!this.coins || !this.gems) return;
        var self = this, x = this.curR;
        var place = function (c) {
            // dãy số rút gọn (12K / 3M): chữ K / M rộng hơn bước chữ số ~0,5 em
            var nw = c.num.width() + (String(c.num.get()).length > c.num.cells ? 0.5 * c.nf : 0);
            var w = Math.max(c.fixL + Math.max(c.minC, nw) + c.fixR, c.n.sdMinW || 0);
            if (Math.abs(w - c.w) > 0.01) {
                c.w = w;
                c.n.sdSetW(w);
                c.icon.setPositionX(c.icIn - w * 0.5);
                // chữ + số giữa khoảng icon .. nút +
                var mid = (c.fixL - c.fixR) * 0.5;
                c.lb.setPositionX(mid);
                c.num.n.setPositionX(mid);
            }
            var cx = x - w * 0.5;
            if (Math.abs(c.n.getPositionX() - cx) > 0.01) {
                c.n.setPositionX(cx);
                c.plus.n.setPositionX(cx + w * 0.5 - c.plIn);
            }
            x = cx - w * 0.5 - self._curSep;
        };
        place(this.gems);
        place(this.coins);
    },

    // ================================================================== bảng xếp hạng tuần
    /**
     * Bảng WEEKLY RANKING (anh 03/12): tấm tiêu đề đỏ cao thêm, viên "time left" ngay dưới chữ tiêu đề (SDLobby.HEAD, px khung
     * rank_panel); bỏ dải tối sau dãy tab cũ — lòng bánh quế với danh sách CẢ GIẢI (SDMeta.CFG.RANK_N = 25 hàng; cỡ + nhịp hàng như
     * mockup, liền nhau) kéo đầy từ đáy tấm tiêu đề tới đáy bảng (PANEL_IN), cuộn dọc trong lòng bánh quế của khung: ClippingNode khuôn DrawNode chữ nhật vẽ MỘT lần (không drawDot, không vẽ lại),
     * KHÔNG cc.ScrollView (bẫy JSB nuốt chạm) — kéo đi qua listener duy nhất của sảnh (_lsHit / _lsDown / _lsMove / _lsUp), quán
     * tính + kéo quá mép thì nảy về (_lsStep trong update, không tạo object mỗi khung); hàng ngoài khung ẩn. Mở sảnh: hàng của bạn
     * vào giữa khung (chưa kéo tay thì hạng đổi vẫn bám theo bạn).
     * Hàng: khung kem / vàng (bạn), hạng (vương miện 1-3, số), avatar viền vàng như mockup (bot: mặt người trang sd_av, vòng vàng
     * bằng vòng ui.av_you; bạn: ui.av_you), tên, điểm. Chữ chỉ dựng lại khi đổi.
     */
    _buildRank: function () {
        var M = SDLobby.M, T = SDLobby.TXT, k = this.k, g = this.g, i, WF = SDLobby.RANK_WF;
        var u = function (px) { return px * k * g; };
        // 07/12 (anh: "bảng xếp hạng rộng ra, ô to hơn chút"): khung giãn NGANG WF (mép trái giữ chỗ mockup, cao giữ — dọc đã kín giữa
        // thanh trên và dãy nút), hàng + avatar + huy hiệu hạng + khe hàng to WF, chữ to RANK_TF
        var tx = function (base) { return Math.max(SDLobby.MIN_TXT, base * g * SDLobby.RANK_TF); };
        var w = function (px) { return u(px) * WF; };
        var pn = this._node(5);
        this.rank = pn;
        // dọc: GIỮA khoảng đáy thanh trên -> đỉnh dãy 5 nút (khe trên = khe dưới) — theo mockup thì đáy bảng sát dãy nút (anh 02/12)
        var rk = SDUi.contentPx('ui.rank'), pnH = u(M.panel[2]) * rk.h / rk.w, mn = SDUi.contentPx('ui.mnHeroes');
        var mnTop = this._yB(M.menuY) + u(M.menu[0][1]) * mn.h / mn.w * 0.5;
        var cx = this._xL(M.panel[0] + M.panel[2] * (WF - 1) * 0.5), cy = Math.max(mnTop + pnH * 0.5, (this._barB() + mnTop) * 0.5);
        pn.setPosition(cx, cy);
        var panel = this._spr(pn, 'ui.rank', 0, 0, u(M.panel[2]), 0);
        panel.setScale(panel.getScaleX() * WF, panel.getScaleY());
        this.panelSp = panel;
        var rx = function (mx) { return w(mx - M.panel[0]); };
        // 03/12 (anh): tấm tiêu đề cao thêm (khung vá bằng tools/sd/rank_head.py, bỏ dải tối sau dãy tab cũ): viên "time left"
        // (ui.timePill, kit mockup) NGAY DƯỚI chữ WEEKLY RANKING — giữa dải SDLobby.HEAD (px khung), cao vừa dải trừ lề HEAD_PAD
        var HD = SDLobby.HEAD, hc = this._fpt(panel, (HD[0] + HD[2]) * 0.5, (HD[1] + HD[3]) * 0.5);
        var tpc = SDUi.contentPx('ui.timePill'), hdH = (HD[3] - HD[1]) * panel.getScaleY() - 2 * SDLobby.HEAD_PAD * g;
        var tpW = Math.min(u(M.timePill[2]), hdH * tpc.w / tpc.h);
        var tp = this._spr(pn, 'ui.timePill', hc.x, hc.y, tpW, 2), tpk = tp.sdK, tpd = SDKit.piece(SDKit.A['ui.timePill'].f);
        // hộp nội dung viên vào đúng tâm dải; chữ giờ vào giữa MẶT tối của viên (SDLobby.TP_FACE, đo trên khung — không theo tâm khung)
        tp.setPosition(hc.x - ((tpd.bx0 + tpd.bx1) * 0.5 - tpd.w * 0.5) * tpk, hc.y + ((tpd.by0 + tpd.by1) * 0.5 - tpd.h * 0.5) * tpk);
        this.timePill = tp;
        var fx = tp.getPositionX() + ((tpd.bx0 + tpd.bx1) * 0.5 - tpd.w * 0.5) * tpk;
        var fy = tp.getPositionY() + (tpd.h * 0.5 - (SDLobby.TP_FACE[0] + SDLobby.TP_FACE[1]) * 0.5) * tpk;
        this.timeLb = this._lab(pn, '', tx(T.time), fx, fy, {}, 3);
        // khung nhìn danh sách = CẢ lòng bánh quế dưới tấm tiêu đề (PANEL_IN, px khung): hàng kéo liền từ mép trên lòng tới đáy bảng
        var PI = SDLobby.PANEL_IN, step = w(M.rowStep), rw = w(M.row0[2]);
        var vTop = this._fpt(panel, 0, PI[1]).y - SDLobby.LIST_GAP * g, vBot = this._fpt(panel, 0, PI[3]).y;
        var x0 = rx(M.row0[0]) - rw * 0.5 - 6, x1 = rx(M.row0[0]) + rw * 0.5 + 6, N = SDMeta.CFG.RANK_N;
        var clip, st = null;
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            st = new cc.DrawNode();
            var wc = cc.color(255, 255, 255, 255);
            st.drawPoly([cc.p(x0, vBot), cc.p(x1, vBot), cc.p(x1, vTop), cc.p(x0, vTop)], wc, 0, wc);
            clip = new cc.ClippingNode(st);
        } else clip = new cc.Node();
        if (clip.setCascadeOpacityEnabled) clip.setCascadeOpacityEnabled(true);
        pn.addChild(clip, 3);
        var list = new cc.Node();
        if (list.setCascadeOpacityEnabled) list.setCascadeOpacityEnabled(true);
        clip.addChild(list, 0);
        this.clip = clip; this.list = list; this.clipSt = st;     // giữ tham chiếu khuôn (ClippingNode giữ bản native)
        // kéo: s = độ cuộn (0 = hạng 1 sát mép trên khung; tăng khi kéo lên), max = hết danh sách
        this.ls = { s: 0, v: 0, step: step, top: vTop, bot: vBot, x0: x0, x1: x1, max: Math.max(0, N * step - (vTop - vBot)),
                    drag: null, user: false, n: N };
        // hàng: node giữ (ẩn khi ra ngoài khung) > thân (hoạt cảnh vào) > hình + chữ
        var avW = w(M.av[2]);
        this.rows = [];
        for (i = 0; i < N; i++) {
            var row = new cc.Node();
            row.setPosition(rx(M.row0[0]), -(i + 0.5) * step);
            list.addChild(row, 1);
            var b = new cc.Node();
            if (b.setCascadeOpacityEnabled) b.setCascadeOpacityEnabled(true);
            row.addChild(b, 0);
            var on = this._spr(b, 'ui.rowOn', 0, 0, rw, 0), off = this._spr(b, 'ui.rowOff', 0, 0, rw, 0);
            // cao hàng = khe hàng mới + phần chờm cũ (hàng chờm nhau đúng như bản mockup, không chờm thêm khi to WF)
            var rc = SDUi.contentPx('ui.rowOn'), rh = step + (u(M.row0[2]) * rc.h / rc.w * SDLobby.ROW_FY - u(M.rowStep));
            on.setScale(on.sdK, rh / rc.h); off.setScale(off.sdK, rh / SDUi.contentPx('ui.rowOff').h);
            var rkN = null, ax = w(M.av[0] - M.row0[0]), ay = w(M.row0[1] - M.av[1]);
            if (i < 3) rkN = this._spr(b, 'ui.rk' + (i + 1), w(M.rk[0] - M.row0[0]), w(M.row0[1] - M.rk[1]), w(M.rk[2]), 2);
            else rkN = this._lab(b, String(i + 1), tx(T.rank), w(M.rk[0] - M.row0[0]), w(M.row0[1] - M.rk[1]), { color: [86, 9, 5], plain: true }, 2);
            var inner = this._spr(b, SDKit.AVS[0], ax, ay, 0, 2);
            var me = this._spr(b, 'ui.av_you', ax, ay, avW, 2);
            var nm = this._lab(b, '', tx(T.name), w(M.name[0] - M.row0[0]), u(1), { color: [98, 15, 8], plain: true, ax: 0 }, 3);
            var sc = this._lab(b, '', tx(T.score), w(M.score[0] - M.row0[0]), u(1), { color: [99, 14, 8], plain: true, ax: 1 }, 3);
            // av = hình avatar đang hiện (bot: mặt sd_av, bạn: ui.av_you) — harness đo
            this.rows.push({ n: row, b: b, on: on, off: off, inner: inner, me: me, av: inner, nm: nm, sc: sc, rk: rkN,
                             ax: ax, ay: ay, inW: avW, ik: '', nmS: null, scS: null, you: null, vis: true });
        }
        this._lsSet(0);
    },

    /** Điểm (fx, fy) px khung (gốc trên trái) của sprite sp -> toạ độ cha của sp (sprite neo giữa, không xoay). */
    _fpt: function (sp, fx, fy) {
        var cs = sp.getContentSize();
        return { x: sp.getPositionX() + (fx - cs.width * 0.5) * sp.getScaleX(), y: sp.getPositionY() + (cs.height * 0.5 - fy) * sp.getScaleY() };
    },

    /** Đặt hình khoá `key` cho sprite avatar: thu cho cạnh dài hộp nội dung = w, tâm hộp nội dung vào (x, y) của hàng. */
    _avSet: function (sp, key, w, x, y) {
        var d = SDKit.A[key], f = d ? SDArt.frame(d.f) : null;
        if (!f) return;
        sp.setSpriteFrame(f);
        var cs = sp.getContentSize(), pc = SDKit.piece(d.f) || { bx0: 0, bx1: cs.width, by0: 0, by1: cs.height };
        var kk = w / Math.max(1, pc.bx1 - pc.bx0, pc.by1 - pc.by0);
        sp.setScale(kk);
        sp.setPosition(x + (cs.width * 0.5 - (pc.bx0 + pc.bx1) * 0.5) * kk, y + ((pc.by0 + pc.by1) * 0.5 - cs.height * 0.5) * kk);
    },

    /** Một hàng bảng tuần theo dòng r của SDMeta.ranking: chỉ đổi phần khác trước (chữ setText = vẽ lại texture). */
    _rowSet: function (w, r) {
        if (w.you !== r.you) {
            w.you = r.you;
            w.on.setVisible(r.you); w.off.setVisible(!r.you);
            w.me.setVisible(r.you); w.inner.setVisible(!r.you);
            w.av = r.you ? w.me : w.inner;
        }
        if (!r.you && w.ik !== r.av) { w.ik = r.av; this._avSet(w.inner, r.av, w.inW, w.ax, w.ay); }
        var nm = r.you ? SDText.T.you : r.name;
        if (w.nmS !== nm) { w.nmS = nm; w.nm.setText(nm); }
        if (w.scS !== r.score) { w.scS = r.score; w.sc.setText(String(r.score)); }
    },

    /** Độ cuộn s -> vị trí danh sách + ẩn hàng ngoài khung (chỉ setVisible khi đổi). */
    _lsSet: function (s) {
        var L = this.ls, i;
        L.s = s;
        this.list.setPositionY(L.top + s);
        for (i = 0; i < this.rows.length; i++) {
            var w = this.rows[i], top = L.top + s - i * L.step, v = top - L.step < L.top && top > L.bot;
            if (w.vis !== v) { w.vis = v; w.n.setVisible(v); }
        }
    },

    /** Cuộn để hàng thứ i (0 = hạng 1) vào giữa khung (kẹp trong danh sách). */
    _lsTo: function (i) {
        var L = this.ls;
        L.v = 0;
        this._lsSet(Math.max(0, Math.min(L.max, (i + 0.5) * L.step - (L.top - L.bot) * 0.5)));
    },

    /** Điểm chạm (toạ độ màn) nằm trong khung danh sách? */
    _lsHit: function (pt) {
        var L = this.ls;
        if (!this.rank.isVisible()) return false;
        var q = this.rank.convertToNodeSpace(pt);
        return q.x >= L.x0 && q.x <= L.x1 && q.y >= L.bot && q.y <= L.top;
    },
    _lsDown: function (pt, id) {
        var L = this.ls;
        L.drag = { id: id, y: pt.y, y0: pt.y, moved: false, dt: 0 };
        L.v = 0;
        L.user = true;
    },
    _lsMove: function (pt) {
        var L = this.ls, d = L.drag, dy = pt.y - d.y;
        d.y = pt.y;
        if (!d.moved) {
            if (Math.abs(pt.y - d.y0) < SDLobby.DRAG * this.g) return;
            d.moved = true;
            dy = pt.y - d.y0;
        }
        var s = L.s;
        if ((s < 0 && dy < 0) || (s > L.max && dy > 0)) dy *= 0.4;           // kéo quá mép: nặng tay
        this._lsSet(Math.max(-SDLobby.OVER * this.g, Math.min(L.max + SDLobby.OVER * this.g, s + dy)));
        L.v = 0.6 * L.v + 0.4 * dy / Math.max(d.dt, 1 / 120);
        d.dt = 0;
    },
    _lsUp: function () {
        var L = this.ls, d = L.drag;
        L.drag = null;
        if (!d.moved || d.dt > 0.1) L.v = 0;                // dừng tay rồi mới nhả: không trôi
    },
    /** Mỗi khung khi không giữ tay: quá mép thì nảy về, không thì trôi quán tính (chậm dần). */
    _lsStep: function (dt) {
        var L = this.ls, s = L.s;
        if (s < 0 || s > L.max) {
            var tg = s < 0 ? 0 : L.max;
            s += (tg - s) * Math.min(1, dt * 12);
            if (Math.abs(tg - s) < 0.5) s = tg;
            L.v = 0;
            this._lsSet(s);
            return;
        }
        if (Math.abs(L.v) < 6) { L.v = 0; return; }
        s += L.v * dt;
        L.v *= Math.pow(0.03, dt);
        this._lsSet(Math.max(-SDLobby.OVER * this.g, Math.min(L.max + SDLobby.OVER * this.g, s)));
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
        var hx = this._xC(M.hero[0]), pnR = this._xL(M.panel[0] + M.panel[2] * (SDLobby.RANK_WF - 0.5)), hhU = SDSkins.G.lH * g;
        var sc = hx + u(M.stage[0] - M.hero[0]), gL = sc - u(M.stage[2]) * 0.5;
        var gR = Math.max(sc + u(M.stage[2]) * 0.5, hx + SDLobby.PET_AT[0] * hhU + 0.55 * SDSkins.G.petR * hhU);
        hx += Math.max(0, SDLobby.SHIFT * ((pnR + this._xR(1012) - u(20)) - (gL + gR)) * 0.5);
        // màn hẹp: chân hero không vượt quá mép trái PLAY (hero đứng trên cột PLAY trông lệch)
        hx = Math.max(this._xC(M.hero[0]), Math.min(hx, this._xR(M.play[0]) - u(M.play[2]) * 0.5 - 22));
        // hero giờ đứng giữa bục (tâm bục = hx + sx): vẫn không vượt mép trái PLAY - 22
        // logo theo chỗ DỌC (không thu theo bề ngang như thân): màn vuông (4:3) logo đủ cỡ + sát thanh trên như mockup (anh 02/12:
        // 4:3 logo bé và thấp); không lấn bảng xếp hạng quá mức mockup (mép giọt kẹo đè 6,4 px)
        var gl = Math.min(1, (this.HH - this.TB) / (598 * k)), ul = function (px) { return px * k * gl; };
        var lgx = Math.max(hx + u(M.logo[0] - M.hero[0]), pnR + ul(M.logo[2] / 2 - 6.4));
        // đỉnh logo ở đáy lòng bánh quế thanh trên như mockup (70 px); sọc kẹo dưới lòng (03/12) đè lên đỉnh logo -> logo vẽ TRÊN
        // thanh (z 9 > 8): hạ logo cho hết sọc thì chạm đầu hero ở màn 2:1 / 20:9 (harness)
        this.logo = this._spr(this, 'ui.logo', lgx, this.HH - this.TB - ul(M.logo[1] - 70), ul(M.logo[2]), 9);
        // 07/12 (anh: "tag tên và level ở sảnh căn giữa bục và nhân vật"): gốc khối = TÂM BỤC (bục giữ chỗ mockup); hero đứng TÂM CHÂN
        // giữa bục (SDIdle fx = SDHeroes.feetDx, như bục HEROES / READY), biển tên giữa bục; mockup để neo hero lệch trái tâm bục 15 px
        var sx = u(M.stage[0] - M.hero[0]), sy = u(M.hero[1] - M.stage[1]);
        this.stage = this._node(3);
        var stx = Math.min(hx + sx, this._xR(M.play[0]) - u(M.play[2]) * 0.5 - 22);
        this.stage.setPosition(stx, this._yB(M.hero[1]));
        this.heroDx = stx - hx;
        this._spr(this.stage, 'ui.stage', 0, sy, u(M.stage[2]), 0);
        // hero + thú đang dùng (SDSkins; cao SDSkins.G.lH x g, thú petR x cao hero, bay cạnh vai phải): _skinSet
        this.hero = new cc.Sprite();
        this.stage.addChild(this.hero, 2);
        // chớp mắt: miếng mắt nhắm (SDSkins hero.eyes) là sprite con của hero, chỉ hiện lúc chớp trên khung idle1
        this.eyes = new cc.Sprite();
        this.hero.addChild(this.eyes, 1);
        this.eyes.setVisible(false);
        this.plate = this._plate3(this.stage, 0, u(M.hero[1] - M.plate[1]), u(M.plate[2]), 3);
        this.plateLb = this._lab(this.stage, '', Math.max(SDLobby.MIN_TXT, SDLobby.TXT.plate * g), 0, u(M.hero[1] - M.plate[1]) + u(1), { color: [100, 13, 8], plain: true }, 4);
        this.pet = new cc.Sprite();
        this.addChild(this.pet, 4);
        this._skinSet();
    },

    /** Hero + thú đang dùng lên bục: nạp trang skin của bộ này, GỠ trang skin cũ (đổi hero / thú ở màn HEROES / PETS: update
     *  thấy id đổi thì gọi lại — không rò bộ nhớ). Thú '' = không thú (ẩn). */
    _skinSet: function () {
        var P = this.P, g = this.g;
        this.heroId = P.hero; this.petId = P.pet;
        // bộ chưa tải về máy (gói tải riêng, SDParts) -> bục hiện bộ mặc định, tải nền rồi tự đổi (update thấy SDParts.ver() đổi)
        var U = SDParts.use(P.hero, P.pet, true), H = U.H, PT = U.PT;
        this.effH = U.h; this.effP = U.p; this.ver = SDParts.ver();
        SDParts.prefetch(P);
        this.skin = H; this.petSkin = PT;
        // MỘT khung đứng + chuyển động nội suy (SDIdle): thở, chớp mắt, nhún + vẫy định kỳ — không đổi tranh liên tục (hết giật)
        SDSkins.setFrame(this.eyes, H.eyes.f);
        this.eyes.setPosition(H.eyes.x, H.eyes.y);
        this.eyes.setVisible(false);
        this.hero.setPosition(0, 0);
        var idle = H.idle.f[0], wave = H.wave.f[H.wave.f.length - 1], wave2 = H.wave.f.length > 1 ? H.wave.f[0] : undefined;
        // trần nhún: đỉnh hình (khung đứng / vẫy, đo hộp nội dung) không lên quá đáy logo - 3 đv (anh: hero và logo đè nhau)
        // 09/12 (anh: "nhân vật trên bục cho to ra hơn, nhìn đang bé lọt thỏm"): phóng HERO_K (vẫn chịu trần đáy logo bên dưới)
        var base = H.lk * g * SDLobby.HERO_K, topH = Math.max(SDIdle.topOf(idle, base), SDIdle.topOf(wave, base), wave2 ? SDIdle.topOf(wave2, base) : 0);
        var logoB = this.logo.getPositionY() - SDUi.contentPx('ui.logo').h * this.logo.getScale() * 0.5;
        // hero cao (07/12: dàn 15 cao 0,97-1,20 x Gummy, queen / star 1,20) đứng yên đã chạm đáy logo -> thu RIÊNG hero đó vừa trần;
        // màn HEROES / READY / thẻ vẫn đúng tỉ lệ (SDHeroes.topMax thu chung cả dàn)
        // lắc vẫy (SDIdle, tối đa 2,6 độ quanh chân) nâng góc hình thêm ~ nửa bề ngang x sin -> trừ vào trần
        var wb = SDSkins.box(wave), rotUp = wb ? (wb[2] - wb[0]) * 0.5 * base * Math.sin(2.6 * Math.PI / 180) : 0;
        var lim = logoB - 3 - rotUp - this.stage.getPositionY();
        if (topH > lim && lim > 0) { base *= lim / topH; topH = lim; }
        this.heroK = base / (H.lk * g);             // hệ số cỡ thật so cỡ chuẩn (HERO_K, có thể thu theo trần logo) — READY lướt từ cỡ này
        this.idleH = SDIdle.hero(this.hero, { base: base, h: H.lh * g, idle: idle, wave: wave, wave2: wave2, top: topH,
                                              room: logoB - 3 - (this.stage.getPositionY() + topH),
                                              eyes: this.eyes, set: SDSkins.setFrame, first: this._introDone ? undefined : 2.2,
                                              fx: SDHeroes.feetDx });
        this.idleH.step(0);
        var hh = H.lh * g;
        // bóng tiếp đất dưới tâm chân (SDHeroes.shadow, art Codex) — đổi hero thì đo lại bề ngang thân
        if (this.shadow) this.shadow.removeFromParent(true);
        this.shadow = SDHeroes.shadow(this.stage, 0, 0, SDHeroes.shadowW(idle, base, hh), 1);
        this.petX = this.stage.getPositionX() - (this.heroDx || 0) + SDLobby.PET_AT[0] * hh;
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
        var P = this.P, hid = this.effH || P.hero, dh = SDData.hero(hid), lv = (P.hl && P.hl[hid]) || 1;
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
        this.playW = u(M.play[2]);                  // READY đặt START đúng chỗ + cỡ này (SDReady.open)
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
        // bảng tuần: SDMeta.ranking trả CÙNG object khi bảng không đổi -> chỉ cập nhật hàng khi đổi (bot lên điểm / bạn có điểm mới)
        var R = SDMeta.ranking(P);
        if (R !== this._rkObj) {
            this._rkObj = R;
            for (i = 0; i < this.rows.length && i < R.rows.length; i++) this._rowSet(this.rows[i], R.rows[i]);
            // hàng của bạn vào giữa khung (lần đầu; về sau chỉ khi chưa kéo tay)
            if (R.you !== this._rkYou) { this._rkYou = R.you; if (!this.ls.user) this._lsTo(R.you - 1); }
        }
        var lm = Math.floor(R.left / 60);                    // chữ giờ: chỉ ghép lại khi số phút đổi
        if (lm !== this._tlMin) { this._tlMin = lm; this.timeLb.setText(SDText.T.timeLeft + '  ' + SDMeta.left(R.left)); }
        if (first) this.cnt = { t: -0.7, coins: P.coins, gems: P.gems, xp: this.xpTarget };
        else {
            if (!(this.cnt && this.cnt.d)) { this.coins.num.set(P.coins); this.gems.num.set(P.gems); }
            this.xp.setPct(this.xpTarget);
        }
    },

    /** Hiện lần lượt, NHẸ (anh 02/12: hiệu ứng vào sảnh loạn, đè nhau): mỗi món mờ dần vào + trượt / phóng NGẮN (easeOut, không nảy
     *  vượt), thứ tự không chồng nhau — thanh trên -> bảng -> logo -> bục + hero -> nút -> thú -> PLAY. Logo và hero không bao giờ
     *  bay qua nhau (hero chỉ nhô lên 16 đv từ bục, logo chỉ phóng 0,94 -> 1 tại chỗ). Món chờ lượt ẨN hẳn. */
    _intro: function () {
        var self = this, i, j;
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
        // hàng đang thấy trong khung (thân hàng; node giữ để dành cho ẩn / hiện khi cuộn): trượt lần lượt như trước
        for (i = 0, j = 0; i < this.rows.length; i++) if (this.rows[i].vis) slideIn(this.rows[i].b, 0.28 + (j++) * 0.045, 0.28, 0, -10);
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

    /** Chạm hero / thú trên bục (anh 09/12: "chạm vào nhân vật / pet ở sảnh cũng cho vào GUI tương ứng"): hero nhún / thú lộn cho
     *  thấy đã chạm, 0,22 s sau mở màn HEROES / PETS (như nút dưới). Không mở khi đang có popup hoặc đang mở màn khác. */
    _pokeHero: function (pt) {
        var q = this.stage.convertToNodeSpace(pt), hh = this.skin.lh * this.g * SDLobby.HERO_K, self = this, go = null;
        if (Math.abs(q.x) < hh * 0.36 && q.y > -10 && q.y < hh) {
            if (this.idleH) this.idleH.poke();
            go = 'heroes';
        } else if (this.idleP && this.petIn && Math.abs(pt.x - this.pet.getPositionX()) < hh * 0.3 && Math.abs(pt.y - this.pet.getPositionY()) < hh * 0.3) {
            this.idleP.happy();
            go = 'pets';
        }
        if (!go) return;
        SDSound.play('candy');
        if (this.pops.length || this._goTap) return;
        this._goTap = true;
        this.runAction(cc.sequence(cc.delayTime(0.22), cc.callFunc(function () {
            self._goTap = false;
            if (!self.pops.length) SDHeroes.open(self, go);
        })));
    },

    update: function (dt) {
        dt = Math.min(dt, 0.1);
        // hero / thú đổi ở màn khác (HEROES / PETS) -> bục đổi theo (nạp trang mới, gỡ trang cũ)
        if (this.P.hero !== this.heroId || this.P.pet !== this.petId) this._skinSet();
        else if (this.ver !== SDParts.ver()) {
            // một gói hero / thú vừa tải xong: bộ đang dùng giờ có trên máy thì lên bục
            this.ver = SDParts.ver();
            var e = SDParts.eff(this.P.hero, this.P.pet);
            if (e.h !== this.effH || e.p !== this.effP) this._skinSet();
        }
        if (this.idleH) this.idleH.step(dt);
        if (this.shadow && this.skin) this.shadow.lift(this.hero.getPositionY() / Math.max(1, 0.055 * this.skin.lh * this.g), this.hero);
        // danh sách bảng tuần: đang giữ tay thì đếm giờ giữa hai lần kéo (tính đà), nhả tay thì trôi / nảy về
        if (this.ls.drag) this.ls.drag.dt += dt;
        else if (this.ls.v || this.ls.s < 0 || this.ls.s > this.ls.max) this._lsStep(dt);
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
        // đếm số xu / gems / XP (c.d: lượt đếm xu / ngọc bay từ popup DAILY — SDHeroes.U.fly / countStep)
        var c = this.cnt;
        if (c && c.d) SDHeroes.U.countStep(this, dt);
        else if (c && c.t < 0.9) {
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

    /** Popup (SDUi.Pop) đặt dưới thanh trên (đáy dải bánh quế + sọc kẹo — thấp hơn đáy huy hiệu cấp). */
    popAvoid: function () {
        return [{ x0: 0, x1: this.W, y0: this._barB(), y1: this.HH }];
    },

    onBack: function () {
        if (this.pops.length) {
            var top = this.pops[this.pops.length - 1];
            if (top.onBack) top.onBack(); else top.close();
            return;
        }
        this._leave();
    },

    /**
     * BACK ở sảnh (nút góc trên trái + phím Back Android). SDLobby.LEAVE_POP = true: popup xác nhận "LEAVE GAME?" (SDController
     * .leavePop, mockup m3_leave anh duyệt 03/12 — bật: STAY ở lại / LEAVE về portal); false: về portal ngay như trước.
     */
    _leave: function () {
        if (SDLobby.LEAVE_POP && this.ctl.leavePop) this.ctl.leavePop(this);
        else this.ctl.exitGame();
    }
});
SDLobby.LEAVE_POP = true;           // 03/12 anh duyệt mockup runner-work/rl-tre/cx/m3_leave.png -> bật (SweetDashGameScene.leavePop)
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
// ô hàng bảng tuần cao bằng mockup (liền nhau, khe ~2 px như mockup; anh 02/12): mảnh row_off cắt dẹt hơn mockup (nét thấy 61 / 485 px
// ở rộng 330 = 41,5 đv, bước 49,75) -> kéo dọc 47,75 / 41,5
SDLobby.ROW_FY = 1.150;
// bảng tuần (anh 07/12 "rộng ra, ô to hơn chút"): khung giãn ngang RANK_WF (hàng / avatar / khe hàng cùng tỉ lệ), chữ RANK_TF
SDLobby.RANK_WF = 1.12;
SDLobby.RANK_TF = 1.06;
// bảng tuần cuộn (03/12, khung vá tools/sd/rank_head.py; px khung 525 x 548, [x0, y0, x1, y1)): HEAD = dải thân đỏ tấm tiêu đề
// DƯỚI chữ WEEKLY RANKING (hết viền chữ hàng 75 .. gờ dưới tấm 135) — viên "time left" vào giữa dải, cách mép dải HEAD_PAD đv;
// TP_FACE = hàng mặt tối viên time_pill (khung 285 x 63, giữa hai vành kem); PANEL_IN = lòng bánh quế (dưới viền tối cửa sổ hàng
// 138-140 .. bóng đáy 506) = khung nhìn danh sách; khe dưới mép trên lòng (đv); kéo > DRAG đv mới cuộn; kéo quá mép tối đa OVER đv
SDLobby.HEAD = [38, 75, 488, 135];
SDLobby.HEAD_PAD = 2.5;
SDLobby.TP_FACE = [14.5, 47.5];
SDLobby.PANEL_IN = [38, 141, 488, 506];
SDLobby.LIST_GAP = 0;
// dải bánh quế thanh trên (khung tb_strip 113 px, mảnh kit 158 hàng): hết sọc kẹo ở hàng 152 / 158 -> phần cao thấy được
SDLobby.TB_VIS = 152 / 158;
SDLobby.TB_PAD = 4.5 / 113;     // hàng trong suốt trên đỉnh art ui.tb (alpha hàng 0-3 = 0, hàng 4 = 27, hàng 5 = 200 — đo tb_strip 09/12)
SDLobby.TB_TOP = 9 / 113;       // đỉnh lòng bánh quế trong art ui.tb (hết viền tối trên: hàng 9 / 113 — đo điểm ảnh tb_strip 07/12)
SDLobby.TOP_UP = 1.08;          // XP + LIVES to hơn mockup 8 % (anh 07/12)
SDLobby.LIVES_GAP = 16;         // khe XP -> LIVES (px mockup)
SDLobby.CUR_GAP = 27;           // khe GEMS -> nút cài đặt (px mockup; trước 15 — anh 07/12 "cách xa setting 1 chút")
SDLobby.CUR_SEP = 14;           // khe COINS -> GEMS (mockup)
SDLobby.CUR_PAD = 3;            // lề chữ / số trong viên COINS / GEMS hai bên (px mockup)
SDLobby.CUR_MIN = 18;           // khe tối thiểu LIVES -> COINS khi số dài nhất (px mockup)
SDLobby.TB_WAF = 131.5 / 158;  // đáy lòng bánh quế (trên sọc kẹo) = 70 px mockup khi ui.tb cao 63 đv — viên thanh trên nằm trên mức này
// tâm dọc lòng bánh quế (px mockup từ đỉnh màn) = giữa đỉnh lòng TB_TOP và đáy lòng TB_WAF của ui.tb cao 63 đv (k = 500 / 668) -> 38,4
SDLobby.TOP_CY = (SDLobby.TB_TOP + SDLobby.TB_WAF) * 0.5 * 63 * 668 / 500;
SDLobby.DRAG = 6;
SDLobby.OVER = 40;
SDLobby.MG = 0.3;       // phần dư bề ngang (màn dài hơn mockup) làm lề mỗi bên; còn lại thành khe giữa bảng / khối giữa / PLAY
SDLobby.SHIFT = 1;       // khối giữa dời phải: 1 = khe trái / phải cân hẳn, 0 = vị trí mockup
SDLobby.HERO_K = 1.22;  // hero trên bục sảnh to hơn cỡ chuẩn LOBBY_H (anh 09/12)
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
    // rộng hàng = nét thấy trên mockup (hàng Leo / Amy: mép 32-362, chừa ~6 lòng bánh quế mỗi bên trong viền nâu; anh 02/12 "cell
    // tràn ra 2 bên" khi để 346,6)
    row0: [197.1, 294.8, 330], rowStep: 49.75, rk: [65.3, 293, 36.2], av: [124, 292.5, 52.8], name: [161, 293], score: [346, 293],
    stage: [591.4, 470.5, 373.8], plate: [601, 495.6, 215.5], hero: [576.1, 464.8], pet: [715.8, 260.8, 115.9, 98],
    menu: [[89.5, 116.9], [219.7, 115.3], [352.3, 117.6], [485.3, 116.4], [619.6, 121]], menuY: 592.5,
    play: [844.8, 588.5, 295.2]
};
