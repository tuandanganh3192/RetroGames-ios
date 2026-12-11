/**
 * Pusoy Dos - PusoyDosSkylineLobby.js - sanh + popup sanh + bang luat MANILA SKYLINE NIGHTS (mockup pd0_lobby /
 * pd_bubble / pd_daily / pd_missions / pd_bankrupt / pd_profiles / pd_rules, anh duyet 03/11/2026).
 * Chi dung PusoyDosSkyline.add / remap va dinh nghia ham tren PusoyDosSkyline; KHONG sua file dung chung. Viet ES5.
 *
 * Moi manh hinh la TAM TACH Codex tu mockup da duyet (pusoydos-reskin-art/lob: mk_lob.py -> al.py -> cut_*.py),
 * cat o x1,8 px moi diem thiet ke (res/PusoyDosSkyline/lobby, res/PusoyDosSkyline/lobby/pop). Chu dong (so, nhan,
 * cau chao, luat) in bang PusoyDosSkyline.text - co chu + toa do do tren mockup (khung 889x500; mockup 1536x864 =
 * x1,728 px/diem).
 *
 * `PusoyDosSkyline.lobby` = bang ham GHI DE cho PusoyDosLobby (PusoyDosLobby.js tron vao TgLobby.extend). Moi toa do
 * G.* la TAM manh o khung 889 rong; man rong hon (20:9 = 1111) thi cot phai (vi, logo, PLAY, bang muc cuoc) dich
 * theo mep phai, NPC + nut back giu mep trai, thanh duoi gian ngang (9-slice) + 6 cua chia deu.
 */
(function () {
    var V = PusoyDosSkyline, PX = V.PX;

    V.add({
        pds_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        pds_lb_back: { f: 'lobby/back.webp', w: 106, h: 105 },
        pds_lb_wallet: { f: 'lobby/wallet.webp', w: 293, h: 92 },
        pds_lb_logo: { f: 'lobby/logo.webp', w: 615, h: 219 },
        pds_lb_play: { f: 'lobby/play.webp', w: 669, h: 222 },
        pds_lb_panel: { f: 'lobby/panel.webp', w: 757, h: 165 },
        pds_lb_fill: { f: 'lobby/fill.webp', w: 618, h: 41, ins: [24, 0, 24, 0] },
        pds_lb_knob: { f: 'lobby/knob.webp', w: 67, h: 66 },
        pds_lb_dot: { f: 'lobby/dot.webp', w: 24, h: 25 },
        pds_lb_rail: { f: 'lobby/rail.webp', w: 1574, h: 179, ins: [120, 0, 120, 0] },
        pds_lb_d_daily: { f: 'lobby/d_daily.webp', w: 128, h: 123 },
        pds_lb_d_video: { f: 'lobby/d_video.webp', w: 131, h: 124 },
        pds_lb_d_miss: { f: 'lobby/d_miss.webp', w: 130, h: 124 },
        pds_lb_d_rules: { f: 'lobby/d_rules.webp', w: 132, h: 126 },
        pds_lb_d_prof: { f: 'lobby/d_prof.webp', w: 129, h: 124 },
        pds_lb_d_shop: { f: 'lobby/d_shop.webp', w: 130, h: 124 }
    });

    /* Toa do do tren mockup pd0_lobby (tam manh, khung 889x500, y len). */
    var G = {
        back: [39.35, 466.72], logo: [662.62, 433.45],
        wallet: [801.22, 470.49], wNum: [807.3, 471.9], wNumMax: 70, wSize: 20.5, wCoin: [749.4, 473.1],
        play: [637.73, 311.05], playHit: [637.7, 312.5, 342, 100],
        panel: [642.07, 195.6],
        // dong tren bang: trai "10 COINS PER CARD LEFT" (mep trai), phai "4 PLAYERS - 13 CARDS EACH" (mep phai)
        lab: [452.5, 222.2], chips: [831.0, 222.2], labSize: 13.4, chipsSize: 12.7, labMax: 190,
        // ranh: mep trai NGOAI (du), tam y, dai, cao; moc = TAM HAI DAU TRON (px mockup 813,5 / 1411,5), giua chia deu
        groove: [461.8, 193.3, 364.0, 18.5], stops: [470.78, 816.84],
        fillX: 460.65, fillY: 193.0, knobY: 191.26, dotDY: -1.1,
        numY: 168.4, numSize: 16,
        rail: [444.73, 53.24, 874.4],
        doors: [[91.15, 61.92], [236.11, 62.21], [378.76, 62.21], [515.91, 62.21], [655.09, 62.21], [796.01, 62.21]],
        labX: [93.5, 241.6, 381.7, 516.2, 656.8, 797.2], labY: 23.7, doorSize: 15, labW: [116, 128, 120, 120, 120, 120]
    };
    var W0 = 889;

    function commas(n) {
        var s = '' + Math.round(Math.abs(n)), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + out;
    }
    V.commas = commas;

    /** Sprite pds_* dat tai (x, y), them vao `parent` o z. */
    function put(parent, key, x, y, z) {
        var s = V.img(key);
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** Chu (Inter ExtraBold mac dinh) dat tai (x, y). */
    function txt(parent, s, size, x, y, o, z) {
        var t = V.text(s, size, o);
        t.setPosition(x, y);
        parent.addChild(t, z || 2);
        return t;
    }

    /** Doi chu + ha co cho vua `maxW` (so vi lon). */
    function fitW(t, s, size, maxW, min) {
        t.setString(s);
        t.setScale(1);
        var w = t.getContentSize().width;
        t.setScale(w > maxW ? Math.max(min || 0.6, maxW / w) : 1);
    }

    var WHITE = cc.color(255, 255, 255), INK_SH = cc.color(10, 6, 30);

    /* ======================================================================
     * SANH - ham ghi de cho PusoyDosLobby (tron vao TgLobby.extend o PusoyDosLobby.js)
     * ====================================================================== */
    V.lobby = {

        /**
         * 05/11 (anh duyet, viec chung game bai - nhu Tongits v9 "lan dau vao da bat gui shop"): KHOA CHAM LUC SANH BAY
         * VAO thuc ra chua bao gio chay - TgLobby.ctor goi `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao cay, roi
         * CardLobby.onEnter ha `_busy` ngay. Nen 0,62 s dau, khi vi / 6 cua con dang bay vao, mot cham vao vi, o cham
         * tang hinh goc phai tren cua CardLobby hay cua SHOP la MO SHOP (o cham la hinh chu nhat CO DINH tai cho cuoi,
         * khong theo nut dang bay).
         * Sua o theme: khoa RIENG cac o cham (`_pdEntering`, V.ENTER_LOCK giay SAU onEnter - khong dung `_busy` de goi
         * `_play` tu code / table-run van chay) + listener uu tien co dinh -1 (sau scrim popup -50 / -60, truoc listener
         * cua sanh) GHI LAI cham bat dau luc dang khoa: cham do nha tay sau khi het khoa cung khong kich o nao (CardLobby
         * nhan cham ca luc khoa roi xet o luc NHA - xem boc `h.cb` trong `_entrance`). Khong sua CardLobby / TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._pdEntering = true;
            this._pdLockN = (this._pdLockN | 0) + 1;
            var my = this._pdLockN;
            this.scheduleOnce(function () { if (self._pdLockN === my) self._pdEntering = false; }, V.ENTER_LOCK);
            if (!this._pdDownL) {
                this._pdDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._pdDownLocked = !!(self._pdEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._pdDownL, -1);
            }
        },

        onExit: function () {
            if (this._pdDownL) { PusoyDosSkyline.unlisten(this._pdDownL); this._pdDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            // 09/12 iOS ngang: L.sx = khe tai tho / goc bo moi ben (PusoyDosSkyline.safeX, Android = 0): nut back (+ CHEAT) cong
            // sx, cot phai tru sx, hang cua gian trong [sx, W - sx]; nen + thanh duoi van phu kin man.
            L.sx = V.safeX ? V.safeX() : 0;
            L.dx = this.W - W0 - L.sx;     // man rong hon mockup: cot phai dich theo
            L.topH = 74;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /** Nen lounge san thuong (tam tach, khong NPC, khong UI): phu kin man, can giua. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.pds_lb_bg, bg = V.img('pds_lb_bg');
            var k = Math.max(this.W / (a.w * PX), this.H / (a.h * PX));
            bg.setScale(PX * k);
            bg.setPosition(this.W / 2, this.H / 2);
            this.addChild(bg, 0);
            V.music('lobby');
        },

        _buildTopBar: function () {
            var self = this, L = this.L, dx = L.dx;
            var bx = G.back[0] + L.sx;
            // 11/12 (anh): app mot game iOS -> khong ve nut back, khong dang ky o cham (CardLobby._canLeave)
            var back = this._canLeave() ? put(this, 'pds_lb_back', bx, G.back[1], 2) : null;
            // o cham back cua CardLobby._initInput nam x 0..100: nut doi vao thi them o cham NGAY nut (dang ky truoc -> thang)
            if (back && L.sx > 0) this._hits.push({ rect: cc.rect(bx - 40, this.H - L.topH, 80, L.topH), cb: function () { self._exitPopup(); } });
            if (back) back._pdFrom = 't';
            var logo = put(this, 'pds_lb_logo', G.logo[0] + dx, G.logo[1], 2);
            logo._pdFrom = 't';

            // Vi: pill tim vien chanh (dong xu bich + nut + chanh) + so co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._pdFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'pds_lb_wallet', 0, 0, 0);
            var num = txt(wn, '0', G.wSize, G.wNum[0] - G.wallet[0], G.wNum[1] - G.wallet[1],
                          { color: WHITE, shadowColor: INK_SH });
            this._coinTag = {
                node: wn,
                set: function (n) { fitW(num, commas(n), G.wSize, G.wNumMax, 0.6); },
                setVisible: function (v) { wn.setVisible(v); },
                bump: function () {
                    wn.stopAllActions();
                    wn.setScale(1);
                    wn.runAction(cc.sequence(cc.scaleTo(0.09, 1.06), cc.scaleTo(0.13, 1)));
                }
            };
            this._coinXY = { x: G.wCoin[0] + dx, y: G.wCoin[1] };
            this._coinBump = wn;
            // nut CHEAT (CardCheat.js chung moi game bai - chi app test, luat 21) ben phai nut back
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, bx + 84, G.back[1], 20) : null;
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.pds_lb_wallet.w * PX, wh = V.IMG.pds_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
        },

        /** Xu bay ve vi = dong xu bich vang cua mockup (cung manh nut keo). */
        _coinSprite: function (sz) {
            var s = V.img('pds_lb_knob');
            s.setScale(sz / V.IMG.pds_lb_knob.w * 1.15);
            return s;
        },

        /** Back o sanh: hop LEAVE GAME? Skyline (PusoyDosSkyline.askBox - cung hop trong ban), khong phai hop chung. */
        _exitPopup: function () {
            if (!V.askBox) return this._super();
            if (this._exitOpen) return;
            var self = this;
            this._exitOpen = true;
            V.askBox(this, { title: 'LEAVE GAME?', sub: 'Back to the game list. Coins are saved.', yes: 'LEAVE', no: 'STAY',
                             onYes: function () { self._exitOpen = false; GameUtils.backToMainScene(); },
                             onNo: function () { self._exitOpen = false; } });
        },

        /* _buildNpc + _npcGreet: xem khoi NPC SONG / CHAO o duoi (gan vao V.lobby sau). */

        /** Bang muc cuoc: tam kinh tim vien chanh, dong chu tren (muc dang chon | so nguoi) + thanh keo + so moc. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx;
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'pds_lb_panel', G.panel[0] + dx, G.panel[1], 2);
            card._pdFrom = 'r';
            var lab = txt(this, '', G.labSize, G.lab[0] + dx, G.lab[1], { color: WHITE, shadowColor: INK_SH, ax: 0 }, 3);
            lab._pdFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', G.chipsSize, G.chips[0] + dx, G.chips[1], { color: WHITE, shadowColor: INK_SH, ax: 1 }, 3);
            ch._pdFrom = 'r';
            this._pdChips = ch;
            if (this.cfg.stake) this._buildStakeBar();
        },

        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx, st = this.cfg.stake, n = st.choices.length, k;
            // Moc CHIA DEU tren ranh, dau / cuoi = TAM HAI DAU TRON cua ranh (luat "thanh keo moc het 2 dau"): moc dau
            // dong xu che kin dau ranh + ruot an, moc cuoi ruot chanh phu KIN ranh. Cham trang + so dat theo moc.
            var x0 = G.stops[0] + dx, x1 = G.stops[1] + dx, xs = [];
            for (k = 0; k < n; k++) xs.push(x0 + (x1 - x0) * k / Math.max(1, n - 1));
            var gl = G.groove[0] + dx, cap = G.groove[3] / 2;
            this._stBar = { xs: xs, n: n, fx: G.fillX + dx, gl: gl, gr: gl + G.groove[2], cap: cap };
            // ruot chanh = ranh day (vien bac + long chanh, tam tach) 9-slice tu mep trai ranh toi qua tam dong xu
            var fs = V.slice9('pds_lb_fill', 100, V.IMG.pds_lb_fill.h * PX);
            fs.setAnchorPoint(0, 0.5);
            fs.setPosition(this._stBar.fx, G.fillY);
            fs._pdFrom = 'r';
            this.addChild(fs, 3);
            this._stFill = fs;
            this._stDots = [];
            for (k = 0; k < n; k++) {
                var d = put(this, 'pds_lb_dot', xs[k], G.groove[1] + G.dotDY, 4);
                d._pdFrom = 'r';
                this._stDots.push(d);
            }
            var knob = put(this, 'pds_lb_knob', xs[0], G.knobY, 5);
            knob._pdFrom = 'r';
            this._stKnob = knob;
            this._stTicks = [];
            for (k = 0; k < n; k++) {
                var t = txt(this, '' + st.choices[k], G.numSize, xs[k], G.numY, { color: WHITE, shadowColor: INK_SH }, 3);
                t._pdFrom = 'r';
                this._stTicks.push(t);
            }
            var pw = V.IMG.pds_lb_panel.w * PX;
            this._drags.push({
                rect: cc.rect(G.panel[0] + dx - pw / 2 + 14, G.numY - 14, pw - 28, G.groove[1] + 22 - (G.numY - 14)),
                moved: function (p) { self._stakePick(p.x); }
            });
            this._syncStake();
        },

        /** Moc gan nhat theo TOA DO THAT cua cac moc. */
        _stakePick: function (px) {
            var b = this._stBar, st = this.cfg.stake;
            if (!b) return;
            var best = 0, k;
            for (k = 1; k < b.n; k++) if (Math.abs(px - b.xs[k]) < Math.abs(px - b.xs[best])) best = k;
            if (best === st.get()) return;
            st.set(best);
            V.snd('tick');
            this._syncStake();
            this._sync();
        },

        _syncStake: function () {
            var b = this._stBar, st = this.cfg.stake;
            if (!b) return;
            var i = Math.max(0, Math.min(b.n - 1, st.get()));
            var cx = b.xs[i];
            this._stKnob.setPosition(cx, G.knobY);
            // Ruot chanh chay tu dau ranh toi QUA tam dong xu mot nua be cao ranh (khuat sau dong xu; moc cuoi = kin
            // ranh); moc dau AN ruot (khong ep be rong toi thieu 9-slice lo manh chanh sau dong xu).
            var fa = V.IMG.pds_lb_fill;
            var w = Math.min(b.gr - b.fx, cx - b.fx + b.cap + 1);
            this._stFill.setVisible(i > 0);
            if (i > 0) this._stFill.setContentSize(cc.size(Math.max(2 * fa.ins[0] * PX + 1, w) / PX, fa.h));
            for (var k = 0; k < this._stDots.length; k++) this._stDots[k].setVisible(k !== i);
            if (this._stLab) fitW(this._stLab, this._stakeText(i), G.labSize, G.labMax, 0.7);
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx;
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._pdFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'pds_lb_play', 0, 0, 0);
            var hx = G.playHit[0] + dx, hy = G.playHit[1], w = G.playHit[2], h = G.playHit[3];
            var bt = {
                node: hold, rect: cc.rect(hx - w / 2, hy - h / 2, w, h), cx: x, cy: y,
                enabled: function () { return true; },
                setSub: function () {}, setEnabled: function () {}, setHot: function () {}, setDot: function () {},
                bump: function () {
                    hold.stopAllActions();
                    hold.setScale(1);
                    hold.runAction(cc.sequence(cc.scaleTo(0.05, 0.95), cc.scaleTo(0.08, 1)));
                }
            };
            this._btPlay = bt;
            this._hits.push({ rect: bt.rect, cb: function () { bt.bump(); self._play(L.resume); } });
        },

        /**
         * Thanh kinh tim vien neon chanh (gian ngang o man rong) + 6 cua tron: DAILY REWARDS / FREE COINS xN /
         * MISSIONS / GAME RULES / PROFILES / SHOP. Mockup KHONG co cham do: cua co viec (DAILY chua nhan, MISSIONS
         * co nhiem vu nhan duoc) thi icon NHUN nhe; DAILY nhan roi thi dau tich chanh (popup DAILY).
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            var rw = G.rail[2] + (this.W - W0);
            var rail = V.slice9('pds_lb_rail', rw, V.IMG.pds_lb_rail.h * PX);
            rail.setPosition(W / 2, G.rail[1]);
            rail._pdFrom = 'b';
            this.addChild(rail, 2);
            var keys = ['daily', 'video', 'miss', 'rules', 'prof', 'shop'];
            var labs = ['DAILY REWARDS', 'FREE COINS', 'MISSIONS', 'GAME RULES', 'PROFILES', 'SHOP'];
            var cbs = [
                function () { self._tapDaily(); },
                function () { self._tapVideo(); },
                function () { self._openMissions(); },
                function () { self._openRules(); },
                function () { self._openStats(); },
                function () { self.openShop(); }
            ];
            var x0 = G.doors[0][0] + L.sx, x5 = G.doors[5][0] + L.dx;
            this._pdDoors = [];
            for (i = 0; i < 6; i++) {
                var x = (L.dx === 0 && !L.sx) ? G.doors[i][0] : x0 + (x5 - x0) * i / 5;
                var y = G.doors[i][1];
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._pdFrom = 'b';
                this.addChild(hold, 3);
                var ico = new cc.Node();
                hold.addChild(ico, 0);
                var ic = put(ico, 'pds_lb_d_' + keys[i], 0, 0, 0);
                var lb = txt(hold, labs[i], G.doorSize, G.labX[i] - G.doors[i][0], G.labY - y, { color: WHITE, shadowColor: INK_SH }, 2);
                fitW(lb, labs[i], G.doorSize, G.labW[i], 0.7);
                var d = { node: hold, ico: ico, icon: ic, lb: lb, cx: x, cy: y, i: i, hot: false };
                (function (d, cb) {
                    d.bump = function () {
                        d.node.stopAllActions();
                        d.node.setScale(1);
                        d.node.runAction(cc.sequence(cc.scaleTo(0.05, 0.92), cc.scaleTo(0.08, 1)));
                    };
                    d.setHot = function (v) {
                        if (d.hot === !!v) return;
                        d.hot = !!v;
                        d.ico.stopAllActions();
                        d.ico.setScale(1);
                        if (d.hot) {
                            d.ico.runAction(cc.repeatForever(cc.sequence(
                                cc.scaleTo(0.55, 1.07).easing(cc.easeSineInOut()), cc.scaleTo(0.55, 1).easing(cc.easeSineInOut()),
                                cc.delayTime(0.9))));
                        }
                    };
                    self._hits.push({ rect: cc.rect(d.cx - 60, 4, 120, d.cy + 38 - 4), cb: function () { d.bump(); cb(); } });
                })(d, cbs[i]);
                this._pdDoors.push(d);
            }
            this._btDaily = this._pdDoors[0];
            this._btVideo = this._pdDoors[1];
            this._btMiss = this._pdDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dau tich chanh cua popup DAILY (pds_pop_dl_check, neu da cat)
            this._dailyTick = null;
            if (V.IMG.pds_pop_dl_check) {
                var tk = put(this._pdDoors[0].node, 'pds_pop_dl_check', 26, 22, 4);
                tk.setScale(tk.getScale() * 0.5);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            if (this._pdChips && this.cfg.chips) fitW(this._pdChips, (this.cfg.chips() || []).join(' - '), G.chipsSize, G.labMax, 0.7);
        },

        _syncDaily: function () {
            var D = this._pdDoors;
            if (!D) return;
            var can = CardProfile.canCheckin();
            D[0].setHot(can);
            if (this._dailyTick) this._dailyTick.setVisible(!can);
            var left = CardLobby.AD_MAX_DAY - this._adUsedToday();
            fitW(D[1].lb, left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW', G.doorSize, G.labW[1], 0.7);
            D[1].icon.setColor(left > 0 ? cc.color(255, 255, 255) : cc.color(130, 130, 130));
            D[2].setHot(CardProfile.missionsClaimable() > 0);
        },

        /**
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_pdFrom` (t / b / l / r) bay tu phia do vao.
         * Nen (z 0) dung yen. Chan cham 0,62 s.
         */
        _entrance: function () {
            var W = this.W, self = this, kids = this.getChildren(), i, n = 0;
            // moi o cham cua sanh (CardLobby._hits: PLAY, 6 cua, vi, back...) keu tieng click chung game bai
            for (i = 0; this._hits && i < this._hits.length; i++) {
                var h = this._hits[i];
                if (h._snd || typeof h.cb !== 'function') continue;
                h._snd = true;
                (function (h, cb) {
                    h.cb = function () {
                        // 05/11: cham BAT DAU luc sanh con khoa (dang bay vao) - nha tay sau khoa cung khong kich o
                        if (self._pdEntering || self._pdDownLocked) { self._pdDownLocked = false; return; }
                        V.snd('click');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._pdFrom;
                if (!fr) continue;
                var x = c.getPositionX(), y = c.getPositionY();
                var ddx = (fr === 'l') ? -W * 0.55 : (fr === 'r') ? W * 0.55 : 0;
                var ddy = (fr === 't') ? 110 : (fr === 'b') ? -150 : 0;
                c.setPosition(x + ddx, y + ddy);
                c.runAction(cc.sequence(cc.delayTime(0.04 * (n % 4)), cc.moveTo(0.45, x, y).easing(cc.easeBackOut())));
                n++;
            }
            this._busy = true;
            this.scheduleOnce(function () { self._busy = false; }, 0.62);
        }
    };

    /* ---- NPC SONG (pusoydos-reskin-art/lob/npc: s1_align -> s2_keys -> s3_head -> s4_cut -> s5_js; xem thu s6_prev) ---- */
    V.add({
        pds_lb_npc: { f: 'lobby/npc.webp', w: 435, h: 698 },
        pds_lb_npcb: { f: 'lobby/npcb.webp', w: 435, h: 183 },
        pds_lb_npcfx: { f: 'lobby/npcfx.webp', w: 522, h: 638 }
    });

    /**
     * Toa do = diem thiet ke TUONG DOI goc NPC (N.at = giua mep DUOI than = mep duoi man, y len): body / bodyB = tam
     * than tren / duoi, head = tam dau cung, band = tam dai co, piv = truc quay (chan co), eye / mouth = tam manh mat /
     * mieng. ang = goc 9 khung dai co (do, + = chieu kim dong ho = setRotation +). R = o [x, y, w, h] (px) cua tung
     * manh trong tam npcfx.webp. SWAY = chu ky lac dau (giay).
     */
    V.NPC = {
        at: [228.59, 0.00], body: [0.00, 295.56], bodyB: [0.00, 50.83],
        head: [-5.28, 422.22], band: [-5.28, 350.00], piv: [-5.20, 327.45], eye: [24.17, 412.78], mouth: [18.33, 381.67],
        ang: [-1.5, -1.125, -0.75, -0.375, 0, 0.375, 0.75, 1.125, 1.5],
        R: {
            hdr: [0, 0, 266, 238], hb0: [0, 242, 266, 40], hb1: [0, 286, 266, 40], hb2: [0, 330, 266, 40],
            hb3: [0, 374, 266, 40], hb4: [0, 418, 266, 40], hb5: [0, 462, 266, 40], hb6: [0, 506, 266, 40],
            hb7: [0, 550, 266, 40], hb8: [0, 594, 266, 40], ey_b1: [270, 0, 124, 62], ey_k1: [270, 132, 124, 62],
            ey_b2: [398, 0, 124, 62], ey_k2: [398, 132, 124, 62], ey_w1: [270, 396, 124, 62], ey_w2: [398, 396, 124, 62],
            ey_k3: [270, 198, 124, 62], ey_g1: [270, 66, 124, 62], ey_g2: [398, 66, 124, 62], ey_k4: [398, 198, 124, 62],
            ey_l1: [398, 264, 124, 62], ey_l2: [270, 330, 124, 62], ey_l3: [398, 330, 124, 62], ey_k5: [270, 264, 124, 62],
            mo_l1: [361, 462, 87, 58], mo_l2: [270, 524, 87, 58], mo_l3: [361, 524, 87, 58], mo_k5: [270, 462, 87, 58]
        },
        SWAY: 6.4,
        EYES: ['b1', 'k1', 'b2', 'k2', 'w1', 'w2', 'k3', 'g1', 'g2', 'k4', 'l1', 'l2', 'l3', 'k5'],
        MOUTHS: ['l1', 'l2', 'l3', 'k5']
    };
    (function () {
        var blink = [['b1', null, 0.035], ['k1', null, 0.035], ['b2', null, 0.035], ['k2', null, 0.07],
                     ['b2', null, 0.035], ['k1', null, 0.035], ['b1', null, 0.035]];
        var wink = [['w1', null, 0.05], ['w2', null, 0.05], ['k3', null, 0.6], ['w2', null, 0.05], ['w1', null, 0.05]];
        var dreamy = [['b1', null, 0.07], ['k1', null, 1.0], ['b1', null, 0.07]];
        // 06/11 (anh: "tat ca cac game bo frame cuoi to lo luoi va liec nhin, trong ghe lam"): bo khung k5 (mieng ha to)
        // va nhip liec (g1 / g2 / k4) - dinh cuoi = mat cuoi l3 + mieng KHEP l1.
        var laugh = [['l1', 'l1', 0.08], ['l2', 'l1', 0.08], ['l3', 'l1', 1.1], ['l2', 'l1', 0.08], ['l1', 'l1', 0.08]];
        var idle = function (sec) { return [[null, null, sec]]; };
        /** Nhip mat (~17 s): dung - chop - nhay mat - chop doi - cuoi - lim dim - chop. */
        V.NPC.SEQ = [].concat(idle(1.8), blink, idle(2.8), wink, idle(1.4), blink, idle(0.22), blink,
                              idle(1.5), laugh, idle(1.2), dreamy, idle(1.1), blink, idle(1.9));
    })();

    /**
     * NPC SONG (luat cung cua anh: NPC game bai luon dong ngay ban _dev dau; cach lam pusoy-reskin-art/npc, nguon
     * pusoydos-reskin-art/lob/npc s1 -> s6):
     *  - than tinh (mau mockup that, khoet vung dau) chia HAI: `npc` tren vien chanh thanh duoi + `npcb` vay sau lop
     *    kinh thanh duoi (thanh duoi ban trong - vay hien qua). Luc chao chi nua tren noi len tren lop toi.
     *  - DAU CUNG 'hdr' (dau + bui toc + hoa tai ngoc) QUAY LIEN TUC quanh chan co (N.piv) theo hinh sin chu ky
     *    N.SWAY, +-1,5 do; DAI CO 'hb0..8' (co + soi toc mai uon theo goc) HOA dan giua 2 khung ke -> khong duong
     *    ghep, khong nhay nac. Vai + chuoi ngoc + tay cam bai dung yen.
     *  - mat / mieng = manh nho (ey_* / mo_*) tren nut `face` (quay cung dau cung); khung giua do RIFE noi suy tu to
     *    bieu cam Codex (chop, nhay mat, cuoi nhe, lim dim) - nhip N.SEQ; doi manh = HOA ~0,06 s.
     *  - moi khung hinh tinh lai (schedule), khong bat / tat sprite theo nhip.
     *  - ca nguoi "tho" nhe quanh mep duoi man.
     */
    V.lobby._buildNpc = function () {
        var self = this, N = V.NPC, i;
        var mkHold = function (z) {
            var h = new cc.Node();
            h.setPosition(N.at[0], N.at[1]);
            h._pdFrom = 'l';
            self.addChild(h, z);
            h.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(1.9, 1.002, 1.004).easing(cc.easeSineInOut()),
                cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut()))));
            return h;
        };
        var low = mkHold(1);             // vay duoi thanh duoi (luon o z 1, duoi lop kinh)
        var hold = mkHold(1);            // nua tren + dau (luc chao noi len z 9)
        put(low, 'pds_lb_npcb', N.bodyB[0], N.bodyB[1], 0);
        put(hold, 'pds_lb_npc', N.body[0], N.body[1], 0);
        // dau cung / dai co / manh mat + mieng nam chung MOT tam pds_lb_npcfx (N.R = o [x, y, w, h] px)
        var A = TonkUi.IMG.pds_lb_npcfx, tex = cc.textureCache.addImage(A.dir + A.f);
        var fx = function (parent, k, x, y, z) {
            var r = N.R[k], sp = new cc.Sprite(tex, cc.rect(r[0], r[1], r[2], r[3]));
            sp.setScale(PX);
            sp.setPosition(x, y);
            parent.addChild(sp, z || 0);
            return sp;
        };
        var bands = [];
        for (i = 0; i < N.ang.length; i++) {
            var bd = fx(hold, 'hb' + i, N.band[0], N.band[1], 1);
            bd.setVisible(false);
            bands.push(bd);
        }
        var face = new cc.Node();
        face.setPosition(N.piv[0], N.piv[1]);
        hold.addChild(face, 2);
        fx(face, 'hdr', N.head[0] - N.piv[0], N.head[1] - N.piv[1], 0);
        var parts = {};
        var mk = function (kind, list, xy) {
            for (var j = 0; j < list.length; j++) {
                if (!N.R[kind + '_' + list[j]]) continue;
                var sp = fx(face, kind + '_' + list[j], xy[0] - N.piv[0], xy[1] - N.piv[1], 1);
                sp.setVisible(false);
                sp._pdZ = 1;
                parts[kind + '_' + list[j]] = sp;
            }
        };
        mk('ey', N.EYES, N.eye);
        mk('mo', N.MOUTHS, N.mouth);

        // Lac dau: chi so khung THUC k(t) (hinh sin + hoa am nho) - dai co: khung duoi hien du, khung tren mo dan
        // theo phan le; dau cung + mat quay goc noi suy lien tuc.
        var n = N.ang.length, T = N.SWAY, hA = -1, hB = -1;
        var swayK = function (t) {
            var x = 2 * Math.PI * t / T;
            var k = (n - 1) / 2 + (n - 1) / 2 * (0.8 * Math.sin(x) + 0.2 * Math.sin(2 * x + 1.1));
            return Math.max(0, Math.min(n - 1, k));
        };
        // 09/11 (crash Spades = rac / goi engine MOI KHUNG; ham nay chay moi khung suot luc o sanh): setVisible / setOpacity /
        // setRotation CHI KHI doi - nho tren tung sprite (_npV / _npO; lan dau undefined -> luon day), goc nho o rotK.
        var vis = function (sp, v) { if (sp._npV !== v) { sp._npV = v; sp.setVisible(v); } };
        var opa = function (sp, o) { if (sp._npO !== o) { sp._npO = o; sp.setOpacity(o); } };
        var rotK = NaN;
        var drawHead = function (k) {
            var a = Math.floor(k), f = k - a;
            if (a >= n - 1) { a = n - 1; f = 0; }
            var b = (f > 0.004) ? a + 1 : -1;
            if (hA >= 0 && hA !== a && hA !== b) vis(bands[hA], false);
            if (hB >= 0 && hB !== a && hB !== b) vis(bands[hB], false);
            vis(bands[a], true);
            opa(bands[a], 255);
            if (b >= 0) { vis(bands[b], true); opa(bands[b], Math.round(f * 255)); }
            hA = a; hB = b;
            var r = b >= 0 ? N.ang[a] + (N.ang[b] - N.ang[a]) * f : N.ang[a];
            if (r !== rotK) { rotK = r; face.setRotation(r); }
        };

        // Mat / mieng theo nhip N.SEQ: [manh mat | null, manh mieng | null, giay]; null = mat goc (dau cung).
        // 09/11: khong cap phat moi khung - sprite manh tra SAN vao tung doan (segs[i].ep / mp, thay ghep khoa kind + '_' + cur
        // moi khung), moi ray (mat / mieng) nho 2 o dang hien { a, b } thay mang `now` moi khung; z / an hien / do mo chi khi doi.
        // Thu tu reorderChild giu nhu cu (manh hien du truoc, manh dang hien dan sau).
        var trE = { a: null, b: null }, trM = { a: null, b: null };
        var put2 = function (sp, op, z) {
            if (sp._pdZ !== z) { face.reorderChild(sp, z); sp._pdZ = z; }
            vis(sp, true);
            opa(sp, Math.round(op));
        };
        var setTrack = function (tr, A, B, same, f) {
            var na = null, nb = null, oa = 255, ob = 0;
            if (same || f <= 0.004) na = A;
            else if (A && B) { na = A; nb = B; ob = f * 255; }
            else if (A) { na = A; oa = (1 - f) * 255; }
            else { nb = B; ob = f * 255; }
            if (tr.a && tr.a !== na && tr.a !== nb) vis(tr.a, false);
            if (tr.b && tr.b !== na && tr.b !== nb) vis(tr.b, false);
            if (na) put2(na, oa, 1);
            if (nb) put2(nb, ob, 2);
            tr.a = na; tr.b = nb;
        };
        var SEQ = N.SEQ, segs = [], TE = 0, si = 0, FADE = 0.06;
        for (i = 0; i < SEQ.length; i++) {
            segs.push({ e: SEQ[i][0], m: SEQ[i][1], t0: TE, d: SEQ[i][2],
                        ep: SEQ[i][0] ? (parts['ey_' + SEQ[i][0]] || null) : null,
                        mp: SEQ[i][1] ? (parts['mo_' + SEQ[i][1]] || null) : null });
            TE += SEQ[i][2];
        }
        var drawFace = function (t) {
            if (t < segs[si].t0) si = 0;
            while (si < segs.length - 1 && t >= segs[si].t0 + segs[si].d) si++;
            var sg = segs[si], nx = segs[(si + 1) % segs.length];
            var fd = Math.min(sg.d, FADE);
            var f = (t - (sg.t0 + sg.d - fd)) / fd;
            f = (f <= 0) ? 0 : (f >= 1 ? 1 : f * f * (3 - 2 * f));
            setTrack(trE, sg.ep, nx.ep, nx.e === sg.e, f);
            setTrack(trM, sg.mp, nx.mp, nx.m === sg.m, f);
        };
        var ts = 0, te = 0;
        drawHead(swayK(0));
        drawFace(0);
        hold.schedule(function (dt) {
            if (dt > 0.1) dt = 0.1;
            ts = (ts + dt) % T;
            te = (te + dt) % TE;
            drawHead(swayK(ts));
            drawFace(te);
        }, 0);
        this._npc = hold;
        this._npcLow = low;
        if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
    };

    /* ---- het NPC SONG ---- */

    /* ---- NPC CHAO (mockup pd_bubble) ---- */
    V.add({
        pds_lb_bubble: { f: 'lobby/bubble.webp', w: 616, h: 271 }
    });
    /**
     * Bong bong chao = to pd_bubble thu nho K 0,45 (lob/cut_bub.py). Toa do = tam bong (khung 889) + doi tu tam toi
     * tam chu hai dong / TAP TO CONTINUE (do tren to mockup x K). Chu Fredoka Bold (bo GPOS, lobby/Fredoka-Bold.ttf):
     * dong 1 chanh vien toi (cau dau, toi dau '!' '.' '?' dau tien), dong 2 xam dam; cau dai thi xuong dong / ha co.
     */
    var GB = {
        bub: [450, 418], dx: 0.25,
        l1: [0, 19.3], l1Size: 23.4, l1W: 300, l1Col: cc.color(167, 246, 4), l1Out: cc.color(29, 28, 25), l1OW: 1.6,
        l2: [0.4, -8.3], l2Size: 16.2, l2W: 300, l2Col: cc.color(46, 45, 46), l2LH: 18.5, l1LH: 23, l12: 27.6,
        tap: [-0.2, -76.4], tapSize: 13.1, tapOut: cc.color(44, 43, 44)
    };
    var FONT_BUB = V.DIR + 'lobby/Fredoka-Bold.ttf';
    V.GREET_DIM = 120;      // nen + nut toi con ~53 %
    V.GREET_HOLD = 2.2;     // giu sau khi go xong (cham la dong ngay)
    V.ENTER_LOCK = 0.62;    // 05/11: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai SAU CardLobby.onEnter

    /** Tach cau chao (TgLobby.GREET_FIRST / GREET_BACK, {G} = ten game) thanh dong 1 (cau dau) + phan con lai. */
    function greetLines(txt, game) {
        var s = ('' + txt).split('{G}').join(game), m = /^(.*?[!.?])\s+(.+)$/.exec(s);
        return m ? [m[1], m[2]] : [s, ''];
    }

    /** Chu go tung ky tu, CAN TRAI tai mep trai cua dong day du (khong xo dich khi dai ra). */
    function typeLine(parent, s, size, x, y, o, maxW) {
        var t = V.text(s, size, o);
        var w = t.getContentSize().width, k = (w > maxW) ? maxW / w : 1;
        t.setScale(k);
        t.setAnchorPoint(0, 0.5);
        t.setPosition(x - w * k / 2, y);
        t.setString('');
        parent.addChild(t, 2);
        t.full = s;
        return t;
    }

    /** Cat chuoi thanh 2 dong gan bang nhau tai dau cach (dong 2 qua dai). */
    function split2(s) {
        var ws = s.split(' '), best = null, i;
        for (i = 1; i < ws.length; i++) {
            var a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' ');
            var d = Math.abs(a.length - b.length);
            if (!best || d < best.d) best = { d: d, a: a, b: b };
        }
        return best ? [best.a, best.b] : [s];
    }

    /**
     * NPC chao (mockup pd_bubble): nen + moi nut TOI di, nua tren NPC noi len tren lop toi (vay duoi thanh duoi van
     * duoi lop kinh), bong bong trang vien chrome quang chanh, duoi chi ve phia co; dong 1 chanh vien toi + dong 2
     * xam dam go tung chu; "TAP TO CONTINUE" duoi bong nhap nhay - cham dau cung dong ngay, khong thi tu tat.
     * Lan dau vao game = cau dau GREET_FIRST (cau cua mockup), cac lan sau = cau "quay lai" (data().tgSeen nhu TgLobby).
     */
    V.lobby._npcGreet = function () {
        if (!this.getParent() || this._greet) return;
        var self = this, L = this.L, W = this.W, H = this.H, i;
        // popup DAILY tu mo (0,75 s) / NOT ENOUGH COINS dang che: chao SAU khi dong, khong go chu duoi lop toi cua popup
        if (this._dailyPop || this._nePop) { this.scheduleOnce(function () { self._npcGreet(); }, 0.6); return; }
        var key = this.cfg.game || 'pusoydos';
        var d = CardProfile.data();
        if (!d.tgSeen) d.tgSeen = {};
        var first = !d.tgSeen[key];
        if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
        var list = first ? [TgLobby.GREET_FIRST[0]] : TgLobby.GREET_BACK;
        var g = greetLines(list[Math.floor(Math.random() * list.length)], (this.cfg.title || 'PUSOY DOS').toUpperCase());

        var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        this.addChild(dim, 8);
        dim.runAction(cc.fadeTo(0.25, V.GREET_DIM));
        this._greetDim = dim;
        if (this._npc) this.reorderChild(this._npc, 9);

        var holder = new cc.Node();
        holder.setCascadeOpacityEnabled(true);
        holder.setPosition(GB.bub[0] + L.dx * GB.dx, GB.bub[1]);
        this.addChild(holder, 10);
        this._greet = holder;
        put(holder, 'pds_lb_bubble', 0, 0, 0);
        // Bo cuc chu: dong 1 (chanh) + dong 2 (xam), moi phan qua dai thi cat doi tai dau cach (co nho lai); ca khoi
        // can quanh tam khoi cua mockup (giua hai dong), khoang cach dong 1 -> dong 2 = mockup.
        var o1 = { font: FONT_BUB, color: GB.l1Col, outline: GB.l1Out, outlineW: GB.l1OW, shadow: false };
        var o2 = { font: FONT_BUB, color: GB.l2Col, shadow: false };
        var wOf = function (str, size, o) {
            var p = V.text(str, size, o);
            holder.addChild(p);
            var w = p.getContentSize().width;
            p.removeFromParent(true);
            return w;
        };
        var rows = [], sz1 = GB.l1Size, sz2 = GB.l2Size;
        var p1 = [g[0]], p2 = g[1] ? [g[1]] : [];
        if (wOf(g[0], sz1, o1) > GB.l1W * 1.12) { p1 = split2(g[0]); sz1 *= 0.85; }
        if (g[1] && wOf(g[1], sz2, o2) > GB.l2W * 1.2) { p2 = split2(g[1]); sz2 *= 0.95; }
        var gaps = [], y = 0;
        for (i = 0; i < p1.length; i++) { rows.push({ s: p1[i], size: sz1, o: o1, w: GB.l1W, y: y }); y -= GB.l1LH; }
        y += GB.l1LH - GB.l12;
        for (i = 0; i < p2.length; i++) { rows.push({ s: p2[i], size: sz2, o: o2, w: GB.l2W, y: y }); y -= GB.l2LH; }
        var top = rows[0].y, bot = rows[rows.length - 1].y, mid = (GB.l1[1] + GB.l2[1]) / 2;
        var lines = [];
        for (i = 0; i < rows.length; i++) {
            var r = rows[i];
            lines.push(typeLine(holder, r.s, r.size, (i < p1.length ? GB.l1[0] : GB.l2[0]),
                                r.y - (top + bot) / 2 + mid, r.o, r.w));
        }
        var tap = txt(holder, 'TAP TO CONTINUE', GB.tapSize, GB.tap[0], GB.tap[1],
                      { font: FONT_BUB, color: WHITE, outline: GB.tapOut, outlineW: 1, shadowColor: GB.tapOut }, 1);
        tap.setVisible(false);

        var gone = false;
        var close = function (fast) {
            if (gone) return;
            gone = true;
            var t = fast ? 0.18 : 0.3;
            holder.stopAllActions();
            holder.runAction(cc.sequence(cc.spawn(cc.fadeOut(t), cc.scaleTo(t, 0.86)),
                cc.callFunc(function () { self._greet = null; }), cc.removeSelf()));
            dim.stopAllActions();
            dim.runAction(cc.sequence(cc.fadeTo(t, 0), cc.callFunc(function () {
                self._greetDim = null;
                if (self._npc && self._npc.getParent()) self.reorderChild(self._npc, 1);
            }), cc.removeSelf()));
        };
        // Cham dau cung = dong bong bong (nuot cham do: khong bam nham PLAY).
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            // 05/11 (viec chung game bai, nhu Tongits v9): dang tat (`gone`) van NUOT cham - cham nhanh lan hai khong
            // lot xuong o cham cua sanh (cua SHOP / vi)
            onTouchBegan: function () { if (!gone) close(true); return true; }
        }), holder);

        // go tung ky tu, dong nay xong toi dong sau (nhip TgLobby.GREET_CPS)
        var li = 0, ci = 0;
        var step = function () {
            if (gone || li >= lines.length) return;
            ci++;
            lines[li].setString(lines[li].full.slice(0, ci));
            if (ci >= lines[li].full.length) { li++; ci = 0; }
            if (li >= lines.length) {
                tap.setVisible(true);
                tap.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 120), cc.fadeTo(0.6, 255))));
                holder.runAction(cc.sequence(cc.delayTime(V.GREET_HOLD), cc.callFunc(function () { close(false); })));
                return;
            }
            holder.runAction(cc.sequence(cc.delayTime(TgLobby.GREET_CPS), cc.callFunc(step)));
        };
        holder.setScale(0.2);
        holder.runAction(cc.sequence(
            cc.scaleTo(0.22, 1.06).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1), cc.callFunc(step)));
    };
    /* ---- het NPC CHAO ---- */

    /* ======================================================================
     * POPUP SANH (mockup pd_daily / pd_missions / pd_bankrupt / pd_profiles / pd_rules). Khung + tam tieu de + nut X
     * + nut pill = bo popup chung (PusoyDosSkyline.popup / button); manh ben trong = tam tach Codex
     * (pusoydos-reskin-art/lob: mk_pop.py -> al.py -> cut_pop.py -> lobby/pop/*.webp). Toa do = diem thiet ke TREN
     * MOCKUP (khung 889x500, y len); p.at / p.put / p.txt doi ve goc = tam khung. Luat 19 (QUY_TRINH_RESKIN): popup
     * nao cung co "action" - khung bung, o / hang hien lan luot, so dem len, thanh tu chay, sang nhip / lap lanh.
     * ====================================================================== */
    /* @@POPKEYS@@ */
    // (lob/gen_pop.py tu man.json) anh popup x1,8 px/du; PC = tam manh tren mockup (du, khung 889x500, y len)
    V.add({
        pds_pop_bk_case: { f: 'lobby/pop/bk_case.webp', w: 619, h: 333 },
        pds_pop_dl_c1: { f: 'lobby/pop/dl_c1.webp', w: 108, h: 65 },
        pds_pop_dl_c2: { f: 'lobby/pop/dl_c2.webp', w: 105, h: 65 },
        pds_pop_dl_c3: { f: 'lobby/pop/dl_c3.webp', w: 100, h: 65 },
        pds_pop_dl_c4: { f: 'lobby/pop/dl_c4.webp', w: 105, h: 67 },
        pds_pop_dl_c5: { f: 'lobby/pop/dl_c5.webp', w: 103, h: 75 },
        pds_pop_dl_c6: { f: 'lobby/pop/dl_c6.webp', w: 115, h: 82 },
        pds_pop_dl_check: { f: 'lobby/pop/dl_check.webp', w: 88, h: 73 },
        pds_pop_dl_chest: { f: 'lobby/pop/dl_chest.webp', w: 183, h: 142 },
        pds_pop_dl_got: { f: 'lobby/pop/dl_got.webp', w: 169, h: 226 },
        pds_pop_dl_tile: { f: 'lobby/pop/dl_tile.webp', w: 152, h: 224 },
        pds_pop_dl_tile7: { f: 'lobby/pop/dl_tile7.webp', w: 244, h: 295 },
        pds_pop_dl_today: { f: 'lobby/pop/dl_today.webp', w: 158, h: 290 },
        pds_pop_ms_claim: { f: 'lobby/pop/ms_claim.webp', w: 193, h: 85 },
        pds_pop_ms_claim_off: { f: 'lobby/pop/ms_claim_off.webp', w: 192, h: 81 },
        pds_pop_ms_coin: { f: 'lobby/pop/ms_coin.webp', w: 57, h: 57 },
        pds_pop_ms_done: { f: 'lobby/pop/ms_done.webp', w: 104, h: 104 },
        pds_pop_ms_fill: { f: 'lobby/pop/ms_fill.webp', w: 375, h: 39 },
        pds_pop_ms_i_hand: { f: 'lobby/pop/ms_i_hand.webp', w: 122, h: 117 },
        pds_pop_ms_i_video: { f: 'lobby/pop/ms_i_video.webp', w: 121, h: 116 },
        pds_pop_ms_i_win: { f: 'lobby/pop/ms_i_win.webp', w: 122, h: 119 },
        pds_pop_ms_rim: { f: 'lobby/pop/ms_rim.webp', w: 379, h: 44 },
        pds_pop_ms_row: { f: 'lobby/pop/ms_row.webp', w: 973, h: 134 },
        pds_pop_ms_track: { f: 'lobby/pop/ms_track.webp', w: 375, h: 39 },
        pds_pop_pf_pill: { f: 'lobby/pop/pf_pill.webp', w: 280, h: 90 },
        pds_pop_pf_ring: { f: 'lobby/pop/pf_ring.webp', w: 179, h: 171 },
        pds_pop_pf_stats: { f: 'lobby/pop/pf_stats.webp', w: 668, h: 295 },
        pds_pop_ru_div: { f: 'lobby/pop/ru_div.webp', w: 10, h: 405 },
        pds_pop_ru_frame: { f: 'lobby/pop/ru_frame.webp', w: 188, h: 84, ins: [28, 22, 28, 22] },
        pds_pop_ru_next: { f: 'lobby/pop/ru_next.webp', w: 86, h: 81 },
        pds_pop_ru_pill: { f: 'lobby/pop/ru_pill.webp', w: 154, h: 63, ins: [30, 0, 30, 0] },
        pds_pop_ru_prev: { f: 'lobby/pop/ru_prev.webp', w: 88, h: 83 }
    });
    var PC = {
        bk_case: [436.92, 276.04], dl_c1: [163.34, 256.51], dl_c2: [255.64, 256.51], dl_c3: [343.17, 255.21],
        dl_c4: [429.40, 254.63], dl_c5: [515.62, 256.37], dl_c6: [602.14, 258.97], dl_check: [167.25, 257.52],
        dl_chest: [708.33, 258.39], dl_got: [163.77, 249.13], dl_tile: [429.40, 249.71], dl_tile7: [711.23, 254.92],
        dl_today: [342.59, 256.37], ms_claim: [651.91, 298.03], ms_claim_off: [651.62, 222.22],
        ms_coin: [496.24, 298.90], ms_done: [653.36, 145.83], ms_fill: [359.09, 290.80], ms_i_hand: [216.15, 221.06],
        ms_i_video: [216.44, 145.54], ms_i_win: [216.15, 298.61], ms_rim: [359.09, 290.80], ms_row: [444.44, 298.32],
        ms_track: [359.09, 290.80], pf_pill: [482.93, 337.38], pf_ring: [358.80, 351.85], pf_stats: [444.73, 223.09],
        ru_div: [438.66, 226.56], ru_frame: [605.90, 319.16], ru_next: [505.50, 85.65], ru_pill: [186.34, 311.34],
        ru_prev: [365.74, 85.65]
    };
    /* @@POPKEYS het@@ */

    // khung tung popup: tam (du) + w x h VIEN CHROME (lob/mframe.py khop goc khung kit vao mockup; pd_leave ra dung
    // 374,4 x 187,5 nhu V.ASK). Tam tieu de: tk = ti le tam (cao tam mockup / 48,9 cua kit), ty = tam tam (du),
    // ts = co chu tieu de tren mockup (be ngang chu, Inter Black); tx = tam ngang tam. xo = doi nut X cua kit (du) cho
    // trung mockup (do bang harness/where.py: moi mockup dat X mot cho).
    var PG = {
        daily: { title: 'DAILY BONUS', c: [447.6, 226.3], w: 693.9, h: 313.7, tk: 1.25, tx: 445.9, ty: 374.7, ts: 37.2,
                 xo: [-4.1, -0.6] },
        miss: { title: 'DAILY MISSIONS', c: [448.2, 234.4], w: 572.3, h: 339.1, tk: 1.125, tx: 445.3, ty: 400.5, ts: 32.7,
                xo: [-2.3, -8.7] },
        bk: { title: 'BANKRUPT SUPPORT', c: [444.4, 248.3], w: 478.0, h: 346.1, tk: 1.14, tx: 446.1, ty: 415.3, ts: 28.2,
              xo: [1.7, -12.2] },
        prof: { title: 'PROFILES', c: [446.2, 254.6], w: 414.4, h: 357.6, tk: 1.0, tx: 447.9, ty: 425.3, ts: 33.2,
                xo: [14.5, -13.3] },
        rules: { title: 'GAME RULES', c: [447.0, 240.5], w: 670.7, h: 377.9, tk: 1.08, tx: 444.7, ty: 428.3, ts: 32.8,
                 xo: [4.6, -5.8] }
    };
    function gc(v) { return cc.color(v, v, v); }
    var DIMC = gc(176);     // xu / ruong da nhan (mockup: dong xu ngay da nhan ~0,69 do sang)
    var LIME = cc.color(202, 247, 28), LIME_OUT = cc.color(16, 40, 4), GOLD = cc.color(255, 214, 72);

    /**
     * Popup theo mockup: PusoyDosSkyline.popup lech tam dung nhu mockup + tam tieu de theo co mockup. Tra p cua
     * V.popup them: at(x, y) (mockup -> box), put(k, x, y, z), txt(s, size, x, y, o, z), grp(x, y, z) (node con tai
     * (x, y) - de bung / hien lan luot ca cum), abs(x, y) -> toa do LAYER (tinh truoc khi dong: dong xong native bi
     * huy), close2() = dong + onClose, isClosed().
     */
    function pop(layer, g, o) {
        o = o || {};
        var closed = false;
        var done = function () {
            if (closed) return;
            closed = true;
            if (o.onClose) o.onClose();
        };
        var W = layer.W || cc.winSize.width;
        var p = V.popup(layer, g.w, g.h, { title: g.title, titleSize: g.ts / g.tk, dx: g.c[0] - W0 / 2, dy: g.c[1] - 250,
                                           onClose: done });
        if (p.title) {
            p.title.setScale(g.tk);
            p.title.setPosition(g.tx - g.c[0], g.ty - g.c[1]);
        }
        // nut X cua kit (con cua box, z 6, 54 x 54): doi cho trung mockup
        var kids = p.box.getChildren(), i;
        for (i = 0; g.xo && i < kids.length; i++) {
            var kc = kids[i];
            if (kc.getLocalZOrder() === 6 && Math.abs(kc.getContentSize().width - 54) < 0.5) {
                kc.setPosition(kc.getPositionX() + g.xo[0], kc.getPositionY() + g.xo[1]);
            }
        }
        var ox = W / 2 + g.c[0] - W0 / 2;
        p.g = g;
        p.at = function (x, y) { return cc.p(x - g.c[0], y - g.c[1]); };
        p.put = function (k, x, y, z) { return put(p.box, k, x - g.c[0], y - g.c[1], (z === undefined) ? 2 : z); };
        p.txt = function (s, size, x, y, to, z) { return txt(p.box, s, size, x - g.c[0], y - g.c[1], to, z || 4); };
        p.grp = function (x, y, z) {
            var n = new cc.Node();
            n.setCascadeOpacityEnabled(true);
            n.setPosition(x - g.c[0], y - g.c[1]);
            p.box.addChild(n, z || 2);
            n.put = function (k, X, Y, zz) { return put(n, k, X - x, Y - y, (zz === undefined) ? 2 : zz); };
            n.txt = function (s, size, X, Y, to, zz) { return txt(n, s, size, X - x, Y - y, to, zz || 4); };
            return n;
        };
        p.abs = function (x, y) { return cc.p(ox + x - g.c[0], p.cy + y - g.c[1]); };
        p.close2 = function () {
            if (closed) return;
            p.close();
            done();
        };
        p.isClosed = function () { return closed || TonkUi.gone(p.node); };
        return p;
    }

    /** Nut pill bo chung (lime / lime_l / blue / dark) rong w du NHIN THAY, tam (x, y) mockup. */
    function pbtn(p, kind, label, x, y, w, cb, o) {
        var b = V.button(p.box, kind, label, w, cb, o);
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        return b;
    }

    /** Nut = nguyen anh pds_* (khong 9-slice, ti le goc) + chu, tam (x, y) mockup. */
    function pimg(p, key, label, x, y, cb, o) {
        var a = V.IMG[key];
        var b = V.pill(p.box, key, label, a.w * PX, a.h * PX, cb, o);
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        return b;
    }

    /** Hien lan luot: node (cascade opacity) tu co `s0` x co goc, trong suot -> bung ve, sau `delay` giay. */
    function popIn(node, delay, s0) {
        var k = node.getScale();
        node.setScale(k * (s0 === undefined ? 0.6 : s0));
        node.setOpacity(0);
        node.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.16), cc.scaleTo(0.28, k).easing(cc.easeBackOut()))));
        return node;
    }

    /** Nhip tho lien tuc (scale k0 <-> k0 x amp). RepeatForever o NGOAI cung (bay JSB). */
    function breathe(node, amp, sec, delay) {
        var k = node.getScale();
        node.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(sec, k * amp).easing(cc.easeSineInOut()),
                                                        cc.scaleTo(sec, k).easing(cc.easeSineInOut()))));
        })));
    }

    /** Ban sao CONG SANG (additive) cua sprite pds_* `key` tai (x, y) nhap nhay - "vong sang" / "o sang". */
    function glowCopy(parent, key, x, y, z, lo, hi, sec, delay) {
        var g = V.fx.additive(V.img(key));
        g.setPosition(x, y);
        g.setOpacity(0);
        parent.addChild(g, z);
        g.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(sec, hi).easing(cc.easeSineInOut()),
                                                     cc.fadeTo(sec, lo).easing(cc.easeSineInOut()))));
        })));
        return g;
    }

    /* ---- DAILY BONUS (pd_daily) ----------------------------------------- */
    var DL = {
        // tam + be ngang NHIN THAY 6 o ngay (mockup: o 1-3 rong hon o 4-6); manh: got = o ngay 1 (co the CLAIMED),
        // today = o ngay 3 (ruy bang TODAY), tile = o ngay 4 - dat vao o khac thi gian ngang theo be rong o do
        x: [163.77, 255.21, 342.01, 429.11, 514.76, 600.98], w: [89.1, 85.6, 85.6, 82.8, 82.8, 82.8],
        src: { got: 0, today: 2, tile: 3 }, tileY: 249.4, tileH: 120,
        dayY: 294.5, daySize: 15, amtY: 224.0, amtSize: 22,
        day7: [706.9, 309.0], day7Size: 19.2, amt7: [709.5, 210.1], amt7Size: 26, w7: 124, h7: 140,
        line: [444.7, 163.8], lineSize: 21.6, lineW: 610,
        claim: [324.9, 113.7, 209.0], claimSize: 30, vid: [557.3, 113.7, 220.0], vidSize: 25.5, vidTx: 24.9, mid: 441.1,
        step: 0.06, t0: 0.12,    // o hien lan luot: o thu i tre t0 + i x step
        // 05/11: khung cat vet sang (tam so voi tam o, rong, cao, goc) = LONG o do tren anh dl_today / dl_tile7
        shine: [0, -0.2, 72, 108, 9], shine7: [-2.2, 0.8, 112, 126, 12]
    };
    var DL_DAY_GOT = gc(216), DL_AMT_GOT = gc(150), DL_LINE = cc.color(235, 235, 237);

    /** Gio con lai toi nua dem GIO MAY (CardProfile.today doi ngay luc do) - "05:12:33". */
    function untilMidnight() {
        var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
        var two = function (v) { return (v < 10 ? '0' : '') + v; };
        return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
    }

    /** Bam DAILY ngoai sanh LUON mo popup (da nhan thi popup ghi ro + dem nguoc, nhu Gin / Pusoy). */
    V.lobby._tapDaily = function () { this._dailyPopup(); };
    /**
     * 09/11 (anh: "khi xem video nhan free coin o sanh, thay co tooltips nho cong coin bay giua man hinh, day la tooltips cu,
     * bo o game nay va cac game bai khac"): FREE COINS = TgLobby._tapVideo (TgKit chung) BO dong toast '+N COINS' - chi con
     * xu bay to ve vi + tieng coin. Bao loi (BACK TOMORROW / NO VIDEO RIGHT NOW) giu nguyen.
     */
    V.lobby._tapVideo = function () {
        var self = this;
        if (this._adUsedToday() >= CardLobby.AD_MAX_DAY) { this.toast('BACK TOMORROW'); return; }
        CardAds.reward('card_lobby', function (ok) {
            if (!ok) { self.toast('NO VIDEO RIGHT NOW'); return; }
            CardProfile.addCoins(CardLobby.AD_REWARD);
            self._noteAdUsed();
            CardProfile.flush();
            var b = self._btVideo;
            self._flyCoins(b ? b.cx : self.W / 2, b ? b.cy : self.H / 2, 6, function () { self._sync(); });
        });
    };

    V.lobby._dailyPopup = function () {
        var self = this, i;
        if (this._dailyPop) return;
        var p = pop(this, PG.daily, { onClose: function () { self._dailyPop = null; } });
        this._dailyPop = p;
        var d = CardProfile.checkinInfo(), can = CardProfile.canCheckin();
        // chua nhan: o TODAY = chuoi + 1; DA nhan hom nay: o TODAY = o vua nhan
        var streak = can ? ((d.day === CardProfile.today() - 1) ? d.streak + 1 : 1) : (d.streak || 1);
        if (streak > 7) streak = 1;
        var R = CardProfile.CHECKIN_REWARD;
        var cur = p.abs(DL.x[0], DL.tileY);
        var style = function (col) { return { black: true, color: col, shadowColor: INK_SH }; };
        for (i = 1; i <= 7; i++) {
            var got = can ? (i < streak) : (i <= streak), today = (i === streak), old = got && !today;
            var cx = (i === 7) ? PC.dl_tile7[0] : DL.x[i - 1], cy = (i === 7) ? PC.dl_tile7[1] : DL.tileY;
            var cell = p.grp(cx, cy, today ? 3 : 2), art, tile;
            if (i === 7) {
                tile = cell.put('pds_pop_dl_tile7', PC.dl_tile7[0], PC.dl_tile7[1], 0);
                art = cell.put('pds_pop_dl_chest', PC.dl_chest[0], PC.dl_chest[1], 2);
                cell.txt('DAY 7', DL.day7Size, DL.day7[0], DL.day7[1], style(old ? DL_DAY_GOT : WHITE), 4);
                cell.txt('+' + R[6], DL.amt7Size, DL.amt7[0], DL.amt7[1], style(old ? DL_AMT_GOT : WHITE), 4);
            } else {
                var kind = old ? 'got' : (today ? 'today' : 'tile'), c = PC['dl_' + kind], s = DL.src[kind];
                tile = cell.put('pds_pop_dl_' + kind, cx + (c[0] - DL.x[s]), c[1], 0);
                if (i - 1 !== s) tile.setScaleX(tile.getScaleX() * DL.w[i - 1] / DL.w[s]);
                art = cell.put('pds_pop_dl_c' + i, PC['dl_c' + i][0], PC['dl_c' + i][1], 2);
                cell.txt('DAY ' + i, DL.daySize, cx, DL.dayY, style(old ? DL_DAY_GOT : WHITE), 4);
                cell.txt('+' + R[i - 1], DL.amtSize, cx, DL.amtY, style(old ? DL_AMT_GOT : WHITE), 4);
            }
            var dt = DL.t0 + (i - 1) * DL.step;
            popIn(cell, dt, 0.55);
            if (got) {
                art.setColor(DIMC);
                // dau tich BAT RA sau khi o da hien
                var ck = cell.put('pds_pop_dl_check', cx + PC.dl_check[0] - DL.x[0], (i === 7) ? PC.dl_chest[1] : PC.dl_check[1], 5);
                var k0 = ck.getScale();
                ck.setScale(k0 * 0.2);
                ck.setOpacity(0);
                ck.runAction(cc.sequence(cc.delayTime(dt + 0.3),
                    cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.2, k0 * 1.25).easing(cc.easeBackOut())), cc.scaleTo(0.1, k0)));
            }
            if (today) {
                cur = p.abs(cx, cy);
                // o hom nay: sang nhip (ban sao cong sang cua chinh o) + vet sang quet + xu thuong lap lanh / nhun
                var gk = (i === 7) ? 'pds_pop_dl_tile7' : 'pds_pop_dl_today';
                var gq = (i === 7) ? PC.dl_tile7 : [cx + (PC.dl_today[0] - DL.x[2]), PC.dl_today[1]];
                var gl = glowCopy(cell, gk, gq[0] - cx, gq[1] - cy, 1, 0, 110, 0.7, dt + 0.35);
                if (i !== 7) gl.setScaleX(tile.getScaleX());
                // 05/11 (anh: "anh sang quet qua hoi to va tho, cho vua slot va nhe nhang hon"): bo qua cau orb 90 x 192 du
                // sang 230 quet ca o + tran ra ngoai -> vet MANH (Codex streak, wk 0,7) cat trong LONG o (do tren anh: o
                // hom nay long 72 x 108, goc 9; o 7 long 112 x 126, goc 12), sang 120, qua o 1,1 s, 3,4 s mot lan
                var sh = (i === 7) ? DL.shine7 : DL.shine;
                V.fx.shine(cell, sh[0], sh[1], sh[2], sh[3], sh[4], 3, dt + 0.5, 3.4,
                           { peak: 120, dur: 1.1, wk: 0.7, len: 1.25, col: cc.color(236, 255, 214) });
                if (can) {
                    breathe(art, 1.07, 0.5, dt + 0.4);
                    V.fx.twinkle(cell, art.getPositionX(), art.getPositionY(), 50, 30, 3, 0.35, 0, 0.45, dt + 0.4, GOLD);
                }
            }
        }
        if (!can) {
            // DA NHAN: dong chu dem nguoc toi ngay sau + nut CLAIMED toi (bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var line = p.txt('', DL.lineSize, DL.line[0], DL.line[1], style(DL_LINE), 4);
            var tick = function () {
                if (p.isClosed()) return;
                var u = untilMidnight();
                fitW(line, 'CLAIMED TODAY - DAY ' + nx + ' (+' + R[nx - 1] + ') IN ' + u.txt, DL.lineSize, DL.lineW, 0.6);
                if (u.s <= 0 || CardProfile.canCheckin()) {
                    p.close2();
                    if (self._syncDaily) self._syncDaily();
                    self._dailyPopup();
                }
            };
            tick();
            line.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
            popIn(pbtn(p, 'dark', 'CLAIMED', DL.mid, DL.claim[1], DL.claim[2], function () { p.close2(); }, { size: 24 }), 0.55);
            return;
        }
        var ln = p.txt('', DL.lineSize, DL.line[0], DL.line[1], style(DL_LINE), 4);
        fitW(ln, 'COME BACK EVERY DAY - DAY ' + streak + ' GIVES +' + R[streak - 1], DL.lineSize, DL.lineW, 0.6);
        popIn(ln, 0.5, 0.9);
        var done = function (mul) {
            if (!CardProfile.canCheckin()) return;
            var r = CardProfile.checkin();
            if (mul > 1) CardProfile.addCoins(r.reward * (mul - 1));
            CardProfile.flush();
            self.toast('DAY ' + r.streak + '  +' + (r.reward * mul));
            if (self._syncDaily) self._syncDaily();
            self._flyCoins(cur.x, cur.y, Math.min(10, 4 + Math.round(r.reward * mul / 40)), function () { self._sync(); });
        };
        var bc = pbtn(p, 'lime_l', 'CLAIM', DL.claim[0], DL.claim[1], DL.claim[2], function () { p.close2(); done(1); },
                      { size: DL.claimSize });
        var bv = pbtn(p, 'blue', 'x2 VIDEO', DL.vid[0], DL.vid[1], DL.vid[2], function () {
            p.close2();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: DL.vidSize, tx: DL.vidTx });
        popIn(bc, 0.6);
        popIn(bv, 0.68);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- DAILY MISSIONS (pd_missions) ----------------------------------- */
    var MS = {
        // 3 hang co dinh: tam y tung hang (manh ms_row), icon, ten (cap), thanh (vien ngoai), xu, chu xu, nut
        rows: [298.32, 221.94, 144.74], rowX: 444.44,
        iconX: 216.2, iconY: [298.61, 221.06, 145.54],
        nameX: 255.5, nameY: [316.8, 241.6, 165.8], nameSize: 14.5, nameW: 215,
        barX: 359.1, barY: [290.8, 214.7, 136.9], barTDY: 1.2, barSize: 14.5,
        // mo popup: thanh chay 0 -> tien do trong fillT s, hang dau tre fillD s, moi hang sau tre them fillStep s
        fillT: 0.75, fillD: 0.45, fillStep: 0.14, rowT0: 0.12, rowStep: 0.1,
        coinX: 496.24, coinDY: 0.58, amtX: 516.2, amtY: [301.2, 225.4, 150.2], amtSize: 14, amtMax: 92,
        claimX: 651.91, claimDY: -0.29, offX: 651.62, offDY: 0.28, doneX: 653.36, doneDY: 1.09, claimSize: 19.6,
        sub: [444.7, 356.2], subSize: 14.2, subW: 414,
        close: [443.3, 85.9, 161, 40], closeSize: 20.6
    };
    var MS_ICON = { win: 'pds_pop_ms_i_win', hand: 'pds_pop_ms_i_hand', games: 'pds_pop_ms_i_hand', video: 'pds_pop_ms_i_video' };
    var MS_SUB = cc.color(196, 195, 200), MS_DONE_TXT = cc.color(22, 42, 5), MS_OFF_TXT = gc(165);

    /**
     * Thanh tien do CHUAN 3 LOP (cung tam): ranh toi < ruot chanh (cc.ProgressTimer kieu THANH - giua chung la mat cat
     * doc thang) < vien bac RONG ruot de len tren che mep ranh / ruot. Tra ProgressTimer.
     */
    function msBar(parent, x, y) {
        put(parent, 'pds_pop_ms_track', x, y, 0);
        put(parent, 'pds_pop_ms_rim', x, y, 2);
        var pt = new cc.ProgressTimer(TonkUi.sprite('pds_pop_ms_fill'));
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setScale(PX);
        pt.setPosition(x, y);
        pt.setPercentage(0);
        parent.addChild(pt, 1);
        return pt;
    }

    V.lobby._openMissions = function () {
        var self = this, i;
        if (this._missPop) return;
        var p = pop(this, PG.miss, { onClose: function () { self._missPop = null; self._sync(); } });
        this._missPop = p;
        var sub = p.txt('', MS.subSize, MS.sub[0], MS.sub[1], { black: true, color: MS_SUB, shadowColor: INK_SH }, 4);
        fitW(sub, 'REWARD GOES TO THIS GAME - NEW MISSIONS EVERY DAY', MS.subSize, MS.subW, 0.7);
        var list = CardProfile.missions();
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = MS.rows[idx];
                // ca hang (nen + icon + ten + thanh + xu) la MOT cum -> hien lan luot
                var g = p.grp(MS.rowX, ry, 2);
                g.put('pds_pop_ms_row', MS.rowX, ry, 0);
                g.put(MS_ICON[q.kind] || 'pds_pop_ms_i_hand', MS.iconX, MS.iconY[idx], 3);
                var nm = g.txt('', MS.nameSize, MS.nameX, MS.nameY[idx], { color: WHITE, ax: 0, shadowColor: INK_SH }, 4);
                fitW(nm, TgLobby.missionText(q), MS.nameSize, MS.nameW, 0.7);
                if (q.claimed) nm.setColor(gc(222));
                popIn(g, MS.rowT0 + idx * MS.rowStep, 0.85);
                var row = new cc.Node();
                g.addChild(row, 3);
                var L = function (x, y) { return cc.p(x - MS.rowX, y - ry); };
                // anim = lan MO popup: thanh chay 0 -> tien do, hang sau tre hon; so "x / y" dem theo thanh (nay nhe),
                // thanh DAY thi so doi sang chu xanh toi tren chanh (mockup). Dung lai sau CLAIM = trang thai cuoi.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = L(MS.barX, MS.barY[idx]);
                    var pt = msBar(row, bq.x, bq.y);
                    var lw = txt(row, '', MS.barSize, bq.x, bq.y + MS.barTDY, { black: true, color: WHITE, shadowColor: INK_SH }, 3);
                    var ld = txt(row, '', MS.barSize, bq.x, bq.y + MS.barTDY, { black: true, color: MS_DONE_TXT, shadow: false }, 3);
                    var show = function (n) {
                        lw.setString(n + ' / ' + q.need);
                        ld.setString(n + ' / ' + q.need);
                        lw.setVisible(n < need);
                        ld.setVisible(n >= need);
                    };
                    if (!anim || got <= 0) {
                        pt.setPercentage(pct);
                        show(got);
                    } else {
                        show(0);
                        var shown = 0;
                        var tick = function () {
                            var n = Math.min(got, Math.floor(pt.getPercentage() / 100 * need + 1e-4));
                            if (n !== shown) {
                                shown = n;
                                show(n);
                                var lb = n >= need ? ld : lw;
                                lb.stopAllActions();
                                lb.setScale(1);
                                lb.runAction(cc.sequence(cc.scaleTo(0.07, 1.2), cc.scaleTo(0.13, 1)));
                            }
                            if (n >= got) pt.unschedule(tick);
                        };
                        // lich dat tren chinh ProgressTimer -> CLAIM giua chung (removeAllChildren) huy luon
                        pt.schedule(tick, 0);
                        pt.runAction(cc.sequence(cc.delayTime(MS.fillD + idx * MS.fillStep),
                                                 cc.progressFromTo(MS.fillT, 0, pct).easing(cc.easeSineOut())));
                    }
                    var cq = L(MS.coinX, ry + MS.coinDY);
                    var cn = put(row, 'pds_pop_ms_coin', cq.x, cq.y, 2);
                    var aq = L(MS.amtX, MS.amtY[idx]);
                    var am = txt(row, '', MS.amtSize, aq.x, aq.y, { color: WHITE, ax: 0, shadowColor: INK_SH }, 3);
                    fitW(am, '+' + q.reward + ' COINS', MS.amtSize, MS.amtMax, 0.7);
                    if (q.claimed) {
                        cn.setColor(DIMC);
                        am.setColor(gc(210));
                        var dq = L(MS.doneX, ry + MS.doneDY);
                        var tk = put(row, 'pds_pop_ms_done', dq.x, dq.y, 3);
                        var s0 = tk.getScale();
                        tk.setScale(s0 * 0.2);
                        tk.setOpacity(0);
                        tk.runAction(cc.sequence(cc.delayTime(anim ? MS.rowT0 + idx * MS.rowStep + 0.3 : 0),
                            cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut())), cc.scaleTo(0.1, s0)));
                    } else if (got >= need) {
                        V.fx.twinkle(row, cq.x, cq.y, 26, 22, 4, 0.5, 0, 0.35, 0.8, GOLD);
                    }
                };
                build(true);
                if (q.claimed) return;
                var on = q.got >= q.need;
                var b = pimg(p, on ? 'pds_pop_ms_claim' : 'pds_pop_ms_claim_off', 'CLAIM',
                             on ? MS.claimX : MS.offX, ry + (on ? MS.claimDY : MS.offDY), function () {
                    if (q.claimed) return;
                    var got = CardProfile.missionClaim(idx);
                    if (!got) { self.toast('NOT DONE YET'); return; }
                    self.toast('+' + got + ' COINS');
                    b.removeFromParent(true);
                    nm.setColor(gc(222));
                    var a = p.abs(MS.claimX, ry);
                    build(false);
                    self._flyCoins(a.x, a.y, Math.min(10, 4 + Math.round(got / 40)), function () { self._sync(); });
                }, { size: MS.claimSize, black: true, color: on ? WHITE : MS_OFF_TXT,
                     outline: on ? cc.color(16, 22, 30) : null, outlineW: 1.2, shadowColor: INK_SH, z: 5 });
                popIn(b, MS.rowT0 + idx * MS.rowStep + 0.1, 0.7);
                if (on) breathe(b.vis, 1.05, 0.5, 0.9 + idx * 0.1);
            })(list[i], i);
        }
        popIn(pbtn(p, 'dark', 'CLOSE', MS.close[0], MS.close[1], MS.close[2], function () { p.close2(); },
                   { size: MS.closeSize, h: MS.close[3] }), 0.5);
    };

    /* ---- BANKRUPT SUPPORT (pd_bankrupt) --------------------------------- */
    var BK = {
        head: [444.4, 357.9], headSize: 38, headW: 330,
        amt: [441.6, 281.0], amtSize: 52,
        line: [444.4, 174.8], lineSize: 20.7, lineW: 420,
        claim: [331.9, 126.4, 195.0], claimSize: 28, vid: [546.0, 126.4, 217.0], vidSize: 25.4, vidTx: 27.3
    };
    // OUT OF COINS? mockup: ruot TRANG + vien / quang chanh
    var BK_HEAD = cc.color(250, 252, 244), BK_HEAD_OUT = cc.color(130, 205, 0), BK_GOLD = cc.color(253, 230, 60), BK_GOLD_OUT = cc.color(70, 30, 0), BK_LINE = gc(218);

    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        var p = pop(this, PG.bk, { onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        var hd = p.txt('', BK.headSize, BK.head[0], BK.head[1],
                       { black: true, color: BK_HEAD, outline: BK_HEAD_OUT, outlineW: 2.6, shadowColor: cc.color(30, 70, 0) }, 4);
        fitW(hd, 'OUT OF COINS?', BK.headSize, BK.headW, 0.7);
        popIn(hd, 0.1, 0.5);
        // va li: tia sang xoay sau + bung vao + lap lanh tren dong xu
        var cq = p.at(PC.bk_case[0], PC.bk_case[1]);
        V.fx.burst(p.box, cq.x, cq.y + 6, 1, 1.5, 0.25, GOLD);
        popIn(p.put('pds_pop_bk_case', PC.bk_case[0], PC.bk_case[1], 2), 0.18, 0.5);
        V.fx.twinkle(p.box, cq.x, cq.y - 10, 260, 90, 3, 0.3, 0, 0.5, 0.6, GOLD);
        var am = p.txt('+0', BK.amtSize, BK.amt[0], BK.amt[1],
                       { black: true, color: BK_GOLD, outline: BK_GOLD_OUT, outlineW: 2.6, shadowColor: cc.color(40, 16, 0) }, 5);
        V.countUp(am, 0, TgKit.SUPPORT_COINS, 0.7, function (v) { return '+' + commas(v); }, 0.45);
        var ln = p.txt('', BK.lineSize, BK.line[0], BK.line[1], { black: true, color: BK_LINE, shadowColor: INK_SH }, 4);
        fitW(ln, 'ONCE A DAY - GET BACK IN THE GAME', BK.lineSize, BK.lineW, 0.7);
        popIn(ln, 0.4, 0.9);
        var at = p.abs(PC.bk_case[0], PC.bk_case[1]);
        var done = function (mul) {
            if (CardProfile.supportClaimed()) return;
            CardProfile.noteSupport();
            CardProfile.addCoins(TgKit.SUPPORT_COINS * mul);
            CardProfile.flush();
            self.toast('+' + (TgKit.SUPPORT_COINS * mul) + ' COINS');
            self._flyCoins(at.x, at.y, Math.min(10, 6 + 2 * mul), function () { self._sync(); });
        };
        var bc = pbtn(p, 'lime_l', 'CLAIM', BK.claim[0], BK.claim[1], BK.claim[2], function () { p.close2(); done(1); },
                      { size: BK.claimSize });
        var bv = pbtn(p, 'blue', 'x2 VIDEO', BK.vid[0], BK.vid[1], BK.vid[2], function () {
            p.close2();
            CardAds.reward('card_support_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: BK.vidSize, tx: BK.vidTx });
        popIn(bc, 0.55);
        popIn(bv, 0.63);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- NOT ENOUGH COINS (10/11) ---------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay. Khung = BANKRUPT SUPPORT (PG.bk), va li RONG ben trai co quang cam am, hai dong
     * TABLE NEEDS / YOU HAVE (so dem len, so cua minh DO), dong goi y (con thieu bao nhieu | het duong: dem nguoc toi qua
     * moi) + 1-2 nut o.acts (choi ban re hon / daily / ho tro / video / CLOSE). Bam nut: dong popup TRUOC roi
     * act.run(x, y) - video thi xu bay tu nut.
     * 10/11 (anh: "ghep popup phai that khop voi demo, cac text va icon trong button phai can chinh giua"): so do tren demo
     * Codex card-reskin-art/gen/ne_demo/demo_pusoydos.png (match_demo.py khop mau tung manh + cmp_sheet.py chong 50%).
     * Va li = ui/case_warm (Codex ve lai ui/case voi quang CAM AM thay vien neon chanh - demo; case.webp giu cho OUT OF COINS
     * trong ban) + quang cam mem (qua cau to mau) tho nhe phia sau. Hai nut CUNG CO w2, doi xung quanh tam popup (demo); mot nut:
     * rong theo chu (chu cach mep >= pad), ti le minR..maxR. Nut video = pill xanh TRON + huy hieu RIENG (ui/btn_blue_plain +
     * ui/vid_badge - Codex ve lai tu ui/btn_blue: huy hieu nuong san o dau trai khong cho can giua) -> nhom [huy hieu + chu]
     * can giua mat nut. ty (theo loai nut) / tx (theo nhan), moi thu [mot nut, hai nut] = lech do bang btn_center.py: tam
     * net chu / huy hieu = tam mat nut (<= 0,5 du).
     */
    V.add({
        pds_ui_case_warm: { f: 'ui/case_warm.webp', w: 278, h: 238 },
        pds_ui_btn_blue_p: { f: 'ui/btn_blue_plain.webp', w: 402, h: 109, ins: [60, 0, 60, 0] },
        pds_ui_vbadge: { f: 'ui/vid_badge.webp', w: 82, h: 60 }      // than huy hieu 76 px + le trong suot 3 px
    });
    var NE = {
        art: [328.0, 282.0], artK: 1.21, glow: [-4, 6, 290, 230], glowLo: 190, glowHi: 240,
        r1: 317.4, r2: 268.9, labX: 560.5, labDY: 0.5, labSize: 20.5, labW: 150, coinX: 578.6, coin: 30, valX: 598.5, valSize: 32.4,
        line: [445.3, 197.7], lineSize: 23.2, lineW: 420,
        // hai nut (demo): tam, rong / cao NHIN THAY, co chu nut thuong / video; mot nut: tam x, cao, co chu, ti le rong
        two: [341.0, 547.9], w2: 200.5, h2: 62, size2: { txt: 20.4, vid: 19.5 },
        one: 444.45, h1: 62, size1: { txt: 22, vid: 22 }, minR: 2.6, maxR: 3.9,
        by: 128.4, pad: 20, badgeW: 44, badgeGap: 8, badgePx: 76, badgeDY: 0,
        // lech chu theo loai nut (ty) / theo nhan (tx; nut video: ca nhom) - [mot nut, hai nut], du
        ty: { lime_l: [0.3, 0.15], dark: [0, 0.4], blue_p: [0, 0] },
        tx: { cheaper: [-0.87, 0], daily: [-0.29, -0.29], support: [0, 0], video: [0, -0.55], wait: [0, 0] }
    };
    var NE_RED = cc.color(255, 76, 88), NE_RED_OUT = cc.color(60, 0, 12), NE_GLOW = cc.color(255, 150, 40);

    /** Bat cascade opacity ca cay (chu TonkUi.text la cc.Node thuong: khong bat thi chu hien truoc khi cum / nut bung vao). */
    function neCascade(n) {
        n.setCascadeOpacityEnabled(true);
        var c = n.getChildren();
        for (var i = 0; i < c.length; i++) neCascade(c[i]);
    }

    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var g = {};
        for (k in PG.bk) g[k] = PG.bk[k];
        g.title = 'NOT ENOUGH COINS';
        var p = pop(this, g, { onClose: function () { self._nePop = null; } });
        this._nePop = p;
        // va li rong: quang cam mem sau (qua cau to mau cam, sang len roi tho nhe - demo, khong chum tia) + va li bung vao
        var cq = p.at(NE.art[0], NE.art[1]);
        var gl = V.img('pds_fx_orb'), gs = gl.getScale() / (V.IMG.pds_fx_orb.w * PX);
        gl.setColor(NE_GLOW);
        gl.setPosition(cq.x + NE.glow[0], cq.y + NE.glow[1]);
        gl.setScaleX(gs * NE.glow[2]);
        gl.setScaleY(gs * NE.glow[3]);
        gl.setOpacity(0);
        p.box.addChild(gl, 1);
        gl.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeTo(0.4, NE.glowHi), cc.callFunc(function () {
            gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, NE.glowLo).easing(cc.easeSineInOut()),
                                                      cc.fadeTo(0.9, NE.glowHi).easing(cc.easeSineInOut()))));
        })));
        var art = p.put('pds_ui_case_warm', NE.art[0], NE.art[1], 2);
        art.setScale(art.getScale() * NE.artK);
        popIn(art, 0.12, 0.45);
        // hai dong so: nhan (phai) | dong xu | so (trai) - moi dong bung lan luot, so dem len tu 0, YOU HAVE do
        var rows = [['TABLE NEEDS', o.need, false], ['YOU HAVE', o.have, true]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, gr = p.grp(NE.coinX, ry, 4), red = rows[k][2];
            var lb = gr.txt('', NE.labSize, NE.labX, ry + NE.labDY, { black: true, color: WHITE, shadowColor: INK_SH }, 4);
            lb.setAnchorPoint(1, 0.5);
            fitW(lb, rows[k][0], NE.labSize, NE.labW, 0.7);
            var cn = gr.put('pds_pop_ms_coin', NE.coinX, ry, 3);
            cn.setScale(NE.coin / V.IMG.pds_pop_ms_coin.w);
            var vl = gr.txt('0', NE.valSize, NE.valX, ry, { black: true, color: red ? NE_RED : BK_GOLD, outline: red ? NE_RED_OUT : BK_GOLD_OUT,
                                                           outlineW: 2, shadowColor: red ? cc.color(40, 0, 8) : cc.color(40, 16, 0) }, 4);
            vl.setAnchorPoint(0, 0.5);
            neCascade(gr);
            popIn(gr, 0.22 + 0.12 * k, 0.6);
            V.countUp(vl, 0, rows[k][1], 0.5, function (v) { return commas(v); }, 0.4 + 0.12 * k);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.lineSize, NE.line[0], NE.line[1], { black: true, color: WHITE, shadowColor: INK_SH }, 4);
        neCascade(ln);
        if (o.line) {
            fitW(ln, o.line, NE.lineSize, NE.lineW, 0.7);
        } else {
            var tick = function () {
                if (p.isClosed()) return;
                fitW(ln, o.waitLine(), NE.lineSize, NE.lineW, 0.7);
            };
            tick();
            ln.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
        }
        popIn(ln, 0.5, 0.9);
        // nut: nut dau (khong phai video) = lime_l + nhip tho; nut thu hai / CLOSE = dark; video = pill xanh tron + huy hieu
        var acts = o.acts.slice(0, 2), n = acts.length, lime = false, h = n > 1 ? NE.h2 : NE.h1, st = n > 1 ? 1 : 0;
        var sp = [], fit = true;
        for (k = 0; k < n; k++) {
            var vid = !!acts[k].ad, kind = vid ? 'blue_p' : (acts[k].id === 'wait' || lime) ? 'dark' : 'lime_l';
            if (kind === 'lime_l') lime = true;
            // be rong chu that (nhan tam, khong gan vao cay - chi doc kich thuoc ngay); fx = phan co dinh (2 le + huy hieu)
            var size = (n > 1 ? NE.size2 : NE.size1)[vid ? 'vid' : 'txt'];
            var S = { a: acts[k], kind: kind, size: size, tw: V.text(acts[k].label, size, { black: true }).getContentSize().width,
                      fx: 2 * NE.pad + (vid ? NE.badgeW + NE.badgeGap : 0) };
            if (n > 1 && S.fx + S.tw > NE.w2) fit = false;
            sp.push(S);
        }
        // hai nut vua chu: cung co w2 o hai tam demo; chu dai qua (vd ban re hon + CLAIM DAILY BONUS): chia dai span theo
        // be rong chu, hai nhan cung ti le co. Mot nut: rong theo chu, ti le minR..maxR.
        var gap = NE.two[1] - NE.two[0] - NE.w2, span = NE.two[1] - NE.two[0] + NE.w2, x0 = (NE.two[0] + NE.two[1] - span) / 2;
        if (n === 1) {
            sp[0].w = Math.min(NE.maxR * h, Math.max(NE.minR * h, sp[0].fx + sp[0].tw));
            sp[0].cx = NE.one;
        } else if (fit) {
            sp[0].w = sp[1].w = NE.w2;
            sp[0].cx = NE.two[0];
            sp[1].cx = NE.two[1];
        } else {
            var f2 = (span - gap - sp[0].fx - sp[1].fx) / (sp[0].tw + sp[1].tw);
            sp[0].w = sp[0].fx + sp[0].tw * f2;
            sp[1].w = sp[1].fx + sp[1].tw * f2;
            sp[0].cx = x0 + sp[0].w / 2;
            sp[1].cx = x0 + sp[0].w + gap + sp[1].w / 2;
        }
        for (k = 0; k < n; k++) {
            var T = sp[k];
            (function (a, kind, w, cx, size, tw, f, d) {
                var at = p.abs(cx, NE.by);
                var cb = function () { p.close2(); a.run(at.x, at.y); };
                var dx = NE.tx[a.id] ? NE.tx[a.id][st] : 0;
                var bt = pbtn(p, kind, a.label, cx, NE.by, w, cb, { size: size, h: h, tx: kind === 'blue_p' ? 0 : dx, ty: NE.ty[kind][st] });
                if (f < 1 && bt.lb) bt.lb.setScale(f);
                if (kind === 'blue_p') {
                    // nhom [huy hieu + chu] rong gw can giua mat nut (toa do trong bt.vis = du)
                    var gw = NE.badgeW + NE.badgeGap + tw * f;
                    var bd = V.img('pds_ui_vbadge');
                    bd.setScale(NE.badgeW / NE.badgePx);
                    bd.setPosition((NE.badgeW - gw) / 2 + dx, NE.badgeDY);
                    bt.vis.addChild(bd, 1);
                    bt.lb.setPositionX((gw - tw * f) / 2 + dx);
                }
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                neCascade(bt);
                popIn(bt, d);
                if (kind === 'lime_l') breathe(bt.vis, 1.04, 0.55, d + 0.4);
            })(T.a, T.kind, T.w, T.cx, T.size, T.tw, Math.min(1, (T.w - T.fx) / T.tw), 0.6 + 0.08 * k);
        }
    };

    /* ---- PROFILES (pd_profiles) ----------------------------------------- */
    var PF = {
        av: [358.2, 350.7, 80], you: [451.4, 374.4], youSize: 28.6,
        num: [502.9, 336.5], numSize: 22, numMax: 82,
        labX: 338.5, valX: 598.4, rows: [281.5, 243.3, 207.5, 170.4], labSize: 17.7, labW: 175, valSize: 23, valMax: 92,
        close: [444.4, 115.7, 176, 39.4], closeSize: 22, rowT0: 0.3, rowStep: 0.1
    };
    var PF_LAB = cc.color(198, 197, 199), PF_YOU = gc(235);

    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var p = pop(this, PG.prof, { onClose: function () { self._sheet = null; } });
        // `_sheet` = co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close2(); } };
        // avatar + vong neon: vong SANG nhip (ban sao cong sang) + chum tia nhe sau
        var ring = p.grp(PF.av[0], PF.av[1], 2);
        var av = TonkUi.icon('avatar_me', PF.av[2], PF.av[2]);
        ring.addChild(av, 1);
        var rk = ring.put('pds_pop_pf_ring', PC.pf_ring[0], PC.pf_ring[1], 2);
        glowCopy(ring, 'pds_pop_pf_ring', rk.getPositionX(), rk.getPositionY(), 3, 40, 200, 0.6, 0.4);
        popIn(ring, 0.08, 0.5);
        V.fx.stars(p.box, ring.getPositionX(), ring.getPositionY(), 6, 7, 70, 0.3, 0.45, LIME);
        var you = p.txt('YOU', PF.youSize, PF.you[0], PF.you[1], { black: true, color: PF_YOU, shadowColor: INK_SH }, 4);
        popIn(you, 0.16, 0.6);
        var pill = p.grp(PC.pf_pill[0], PC.pf_pill[1], 2);
        pill.put('pds_pop_pf_pill', PC.pf_pill[0], PC.pf_pill[1], 0);
        var num = pill.txt('0', PF.numSize, PF.num[0], PF.num[1], { black: true, color: gc(244), shadowColor: INK_SH }, 4);
        var coins = CardProfile.coins();
        fitW(num, commas(coins), PF.numSize, PF.numMax, 0.6);
        V.countUp(num, 0, coins, 0.8, function (v) { return commas(v); }, 0.3);
        popIn(pill, 0.2, 0.7);
        var st = p.grp(PC.pf_stats[0], PC.pf_stats[1], 1);
        st.put('pds_pop_pf_stats', PC.pf_stats[0], PC.pf_stats[1], 0);
        popIn(st, 0.22, 0.9);
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var dt = PF.rowT0 + i * PF.rowStep;
            var lb = p.txt('', PF.labSize, PF.labX, PF.rows[i], { black: true, color: PF_LAB, ax: 0, shadowColor: INK_SH }, 4);
            fitW(lb, ('' + rows[i][0]).toUpperCase(), PF.labSize, PF.labW, 0.7);
            lb.setOpacity(0);
            lb.runAction(cc.sequence(cc.delayTime(dt), cc.fadeIn(0.2)));
            var raw = '' + rows[i][1];
            var vl = p.txt('', PF.valSize, PF.valX, PF.rows[i], { black: true, color: gc(240), ax: 1, shadowColor: INK_SH }, 4);
            var m = /^([+-]?)(\d+)(%?)$/.exec(raw);
            if (m) {
                // so lieu DEM LEN (giu dau +, %, dau phay hang nghin)
                (function (vl, sg, n, pc) {
                    var fmt = function (v) { return (sg && v > 0 ? sg : (sg === '-' ? '-' : '')) + commas(v) + pc; };
                    fitW(vl, fmt(n), PF.valSize, PF.valMax, 0.6);
                    V.countUp(vl, 0, n, 0.7, fmt, dt + 0.1);
                })(vl, m[1], +m[2], m[3]);
            } else {
                fitW(vl, raw, PF.valSize, PF.valMax, 0.6);
            }
        }
        popIn(pbtn(p, 'dark', 'CLOSE', PF.close[0], PF.close[1], PF.close[2], function () { p.close2(); },
                   { size: PF.closeSize, h: PF.close[3] }), 0.55);
    };

    /* ---- GAME RULES (pd_rules) - dung chung SANH + BAN --------------------- *
     * Noi dung = trang luat THAT (PusoyDosTable.rulesPages(unit): head / blocks / tail), hinh theo mockup trang 2:
     * tieu de trang chanh to + dong muc trang, hang to hop = khung chanh mong (9-slice) + bien nhan bac (9-slice) / nhan
     * trang + ghi chu + la bai that (bo bai Skyline), doan chu trang, vach doc giua hai cot. Trang khac (thu bac, tien
     * trinh, tien, vi du) dung cung bo manh. Luat 18: CHI nut X dong; cum "< n / m >" GIUA day khung. Vuot ngang = lat.
     */
    var RU = {
        title: [444.2, 382.2], titleSize: 30.5, sub: [442.1, 355.6], subSize: 19,
        top: 341.0, bot: 108.0,                     // vung than trang (du, mockup) - cao hon thi thu nho ca than
        cols: [[137.7, 423.0], [452.5, 759.8]], div: [438.66, 226.56], full: [137.7, 759.8],
        // hang kieu A (bien nhan + 1-3 la + ghi chu) va B (nhan / ghi chu xep doc + 4-5 la ben phai)
        rowA: { h: 49.2, gap: 6.0, pillL: 8.1, pillH: 30.1, pillPad: 13, labSize: 15.5, k: 0.446, cardGap: 12, step: 3.4,
                noteSize: 12.5, inset: 4.2 },
        rowB: { h: 41.7, gap: 4.5, labX: 13.4, labDY: 8.5, labSize: 15, noteDY: -8.6, noteSize: 11.5, k: 0.385, step: 34.0,
                right: 17.3 },
        paraSize: 14.2, paraLH: 15.6, headSize: 17, fullW: 580,
        prev: [-69.9, 85.65], next: [69.9, 85.65], page: [0, 86.6], pageSize: 20,
        mrg: 5.0                                      // vien khung 9-slice: anh = khung nhin thay + mrg (quang + dem)
    };
    var RU_BODY = gc(244), RU_NOTE = gc(214);

    /** Doan chu xuong dong theo maxW (do bang nhan tam). Tra mang dong. */
    function ruLines(parent, s, size, maxW, o) {
        var probe = V.text('', size, o);
        parent.addChild(probe);
        var ws = ('' + s).split(' '), lines = [], cur = '', i;
        for (i = 0; i < ws.length; i++) {
            var tryS = cur ? cur + ' ' + ws[i] : ws[i];
            probe.setString(tryS);
            if (cur && probe.getContentSize().width * 1.03 > maxW) { lines.push(cur); cur = ws[i]; } else cur = tryS;
        }
        if (cur) lines.push(cur);
        probe.removeFromParent(true);
        return lines;
    }

    /** Khung chanh 9-slice: hop NHIN THAY w x h tam (x, y). */
    function ruFrame(parent, x, y, w, h, z) {
        var f = V.slice9('pds_pop_ru_frame', w + RU.mrg, h + RU.mrg);
        f.setPosition(x, y);
        parent.addChild(f, z || 0);
        return f;
    }

    /** Hang la that: tam la dau x0, buoc dx, tam y, ti le k. Tra be ngang (tu mep trai la dau toi mep phai la cuoi). */
    function ruCards(parent, cards, x0, dx, y, k, z) {
        for (var i = 0; i < cards.length; i++) {
            var sp = new CardSprite(cards[i], true);
            sp.setScale(k);
            sp.setPosition(x0 + dx * i, y);
            parent.addChild(sp, (z || 3) + i);
        }
        return (cards.length - 1) * dx + CardSprite.W * k;
    }

    /**
     * Xep MOT cot (items cua rulesPages) tu tren xuong vao `body` (goc = (cx giua cot? khong: toa do du mockup, body
     * dat tai goc 0 cua box)). x0..x1 = bien cot (du). Tra y day (du) - de do chieu cao.
     */
    function ruCol(p, body, items, x0, x1, yTop, two) {
        var y = yTop, prev = null, i, j, A = function (x, yy) { return p.at(x, yy); };
        var w = x1 - x0, cx = (x0 + x1) / 2;
        var add = function (n, dt) { n.setOpacity(0); n.runAction(cc.sequence(cc.delayTime(dt), cc.fadeIn(0.18))); };
        var nth = 0;
        for (i = 0; i < items.length; i++) {
            var it = items[i], dt = 0.08 + 0.05 * (nth++);
            if (it.gap !== undefined) { y -= it.gap * 0.5; continue; }
            if (it.h !== undefined) {
                y -= prev ? 7 : 0;
                var hq = A(two ? x0 : cx, y - RU.headSize * 0.6);
                var ht = txt(body, it.h, RU.headSize, hq.x, hq.y, { black: true, color: LIME, ax: two ? 0 : 0.5, shadowColor: INK_SH }, 4);
                add(ht, dt);
                y -= RU.headSize * 1.2;
                prev = 'h';
            } else if (it.t !== undefined) {
                y -= prev ? 4.6 : 0;
                var ls = ruLines(body, it.t, RU.paraSize, two ? w - 4 : Math.min(w, RU.fullW), { bold: true });
                for (j = 0; j < ls.length; j++) {
                    var tq = A(two ? x0 : cx, y - RU.paraLH * (j + 0.5));
                    add(txt(body, ls[j], RU.paraSize, tq.x, tq.y, { bold: true, color: RU_BODY, ax: two ? 0 : 0.5, shadowColor: INK_SH }, 4), dt);
                }
                y -= ls.length * RU.paraLH;
                prev = 't';
            } else if (it.cards && (it.cards.length <= 3 || it.sep)) {
                // kieu A: [bien nhan] la ... ghi chu (hoac hang thu bac co '>' + chu duoi la)
                var a = RU.rowA, rh = a.h + (it.capt ? 12 : 0);
                if (!prev) y -= a.inset;
                else y -= a.gap;
                var ry = y - rh / 2;
                var g = new cc.Node();
                g.setCascadeOpacityEnabled(true);
                var gq = A(cx, ry);
                g.setPosition(gq.x, gq.y);
                body.addChild(g, 3);
                add(g, dt);
                ruFrame(g, 0, 0, w, rh, 0);
                var lx = x0 + a.pillL - cx, ly = (it.capt ? 6 : 0);
                var lb = V.text(it.lab, a.labSize, { black: true, color: WHITE, outline: cc.color(14, 16, 26), outlineW: 1.2, shadowColor: INK_SH });
                var pw = lb.getContentSize().width + 2 * a.pillPad;
                var pl = V.slice9('pds_pop_ru_pill', pw + 4.6, a.pillH + 4.9);
                pl.setPosition(lx + pw / 2, ly);
                g.addChild(pl, 1);
                lb.setPosition(lx + pw / 2, ly + 0.6);
                g.addChild(lb, 2);
                var cw = CardSprite.W * a.k, ch = CardSprite.H * a.k;
                var c0 = lx + pw + a.cardGap + cw / 2;
                var cardsW = 0, k = a.k, dx = cw + a.step;
                if (it.sep) {
                    // hang thu bac: la > la > la ..., chu nho duoi tung la
                    k = a.k * 0.8; cw = CardSprite.W * k; ch = CardSprite.H * k; dx = cw + 16;
                    c0 = lx + pw + a.cardGap + cw / 2;
                    for (j = 0; j < it.cards.length; j++) {
                        var sp = new CardSprite(it.cards[j], true);
                        sp.setScale(k);
                        sp.setPosition(c0 + dx * j, ly + 3);
                        g.addChild(sp, 3);
                        if (j < it.cards.length - 1) txt(g, it.sep, 15, c0 + dx * j + dx / 2, ly + 3, { black: true, color: LIME, shadowColor: INK_SH }, 4);
                        if (it.capt && it.capt[j]) {
                            var cp = txt(g, it.capt[j], 8.5, c0 + dx * j, ly + 3 - ch / 2 - 7, { bold: true, color: RU_NOTE, shadowColor: INK_SH }, 4);
                            fitW(cp, it.capt[j], 8.5, dx - 2, 0.6);
                        }
                    }
                    cardsW = (it.cards.length - 1) * dx + cw;
                } else {
                    cardsW = ruCards(g, it.cards, c0, dx, 0, k, 3);
                }
                if (it.note) {
                    var nl = c0 - cw / 2 + cardsW + 6, nr = x1 - cx - 6;
                    var nt = txt(g, it.note, a.noteSize, (nl + nr) / 2, ly, { bold: true, color: RU_BODY, shadowColor: INK_SH }, 4);
                    fitW(nt, it.note, a.noteSize, Math.max(30, nr - nl), 0.6);
                }
                y -= rh;
                prev = 'row';
            } else if (it.cards) {
                // kieu B: NHAN trang tren + ghi chu nho duoi (canh trai), 4-5 la ben phai
                var b = RU.rowB;
                y -= prev ? b.gap : 0;
                var by = y - b.h / 2;
                var gb = new cc.Node();
                gb.setCascadeOpacityEnabled(true);
                var gbq = A(cx, by);
                gb.setPosition(gbq.x, gbq.y);
                body.addChild(gb, 3);
                add(gb, dt);
                ruFrame(gb, 0, 0, w, b.h, 0);
                var bl = x0 + b.labX - cx;
                var cwb = CardSprite.W * b.k;
                var right = x1 - b.right - cx;     // mep phai la cuoi
                var cx0 = right - cwb / 2 - b.step * (it.cards.length - 1);
                ruCards(gb, it.cards, cx0, b.step, 0, b.k, 3);
                var maxL = cx0 - cwb / 2 - 4 - bl;
                var t1 = txt(gb, it.lab, b.labSize, bl, b.labDY, { black: true, color: WHITE, ax: 0, shadowColor: INK_SH }, 4);
                fitW(t1, it.lab, b.labSize, maxL, 0.6);
                if (it.note) {
                    var t2 = txt(gb, it.note, b.noteSize, bl, b.noteDY, { bold: true, color: RU_NOTE, ax: 0, shadowColor: INK_SH }, 4);
                    fitW(t2, it.note, b.noteSize, maxL, 0.6);
                }
                y -= b.h;
                prev = 'row';
            } else if (it.r) {
                // bang: hang dau (head) chu chanh, hang so lieu trong khung mong; o `coin` co dong xu truoc so
                var hdr = !!it.head, rh2 = hdr ? 20 : 25;
                y -= prev ? 3 : 0;
                var yy = y - rh2 / 2;
                var gr = new cc.Node();
                gr.setCascadeOpacityEnabled(true);
                var grq = A(cx, yy);
                gr.setPosition(grq.x, grq.y);
                body.addChild(gr, 3);
                add(gr, dt);
                if (!hdr) ruFrame(gr, 0, 0, w, rh2, 0);
                var kx = Math.min(1.25, (w - 40) / 470);
                for (j = 0; j < it.r.length; j++) {
                    var cel = it.r[j], size = cel.size ? cel.size + 1 : (hdr ? 13.5 : 14.5);
                    var xx = x0 + 14 + (it.ind || 0) * 0.6 + cel.x * kx - cx;
                    var col = hdr ? LIME : (cel.gold ? GOLD : RU_BODY);
                    if (cel.coin) {
                        var cs = put(gr, 'pds_pop_ms_coin', xx + 7, 0, 3);
                        cs.setScale(cs.getScale() * 0.55);
                        xx += 17;
                    }
                    txt(gr, cel.t, size, xx, 0.4, { black: hdr || cel.gold, bold: !hdr && !cel.gold, color: col, ax: 0, shadowColor: INK_SH }, 4);
                }
                y -= rh2;
                prev = 'r';
            }
        }
        return y;
    }

    /** Ke mot trang vao `body` (toa do box). Tra chieu cao than (du) da dung. */
    function ruPage(p, body, pg) {
        var head = (pg.head || []).slice(0), sub = null, i;
        if (head.length && head[0].h !== undefined) sub = head.shift().h;
        var y = RU.top, F = RU.full;
        if (head.length) y = ruCol(p, body, head, F[0], F[1], y, false) - ((pg.blocks && pg.blocks.length) ? 6 : 0);
        if (pg.blocks && pg.blocks.length) {
            var yb = y, ys = [];
            for (i = 0; i < pg.blocks.length && i < 2; i++) ys.push(ruCol(p, body, pg.blocks[i], RU.cols[i][0], RU.cols[i][1], yb, true));
            // vach doc giua hai cot: dai theo cot cao nhat
            // vach doc giua hai cot: tu dinh cot toi day cot NGAN hon (mockup: doan chu cot trai chay qua day vach)
            var bot = Math.min.apply(null, ys), dvb = Math.max.apply(null, ys), dvt = yb - 3;
            var dv = put(body, 'pds_pop_ru_div', p.at(RU.div[0], 0).x, p.at(0, (dvt + dvb) / 2).y, 2);
            dv.setScaleY(dv.getScaleY() * (dvt - dvb) / 222.8);
            y = bot;
        }
        if (pg.tail && pg.tail.length) y = ruCol(p, body, pg.tail, F[0], F[1], y - 6, false);
        return { sub: sub, h: RU.top - y };
    }

    /**
     * Bang luat Skyline - SANH (PusoyDosLobby._openRules) va BAN (layer co .rulesPages). Dat `layer._pdRules` = p
     * (p.turn(d) lat trang). Chi nut X; vuot ngang / < > = lat (vong tron).
     */
    V.openRules = function (layer) {
        if (!layer || (layer._pdRules && !layer._pdRules.isClosed())) return null;
        var pages = layer.rulesPages ||
                    (layer.cfg && layer.cfg.rulesPages ? layer.cfg.rulesPages() : null) ||
                    (typeof PusoyDosTable !== 'undefined' && PusoyDosTable.rulesPages ? PusoyDosTable.rulesPages(10) : null);
        if (!pages || !pages.length) return null;
        var page = 0, body = null, p, render;
        var turn = function (d) {
            page = (page + d + pages.length) % pages.length;
            render(d);
        };
        p = pop(layer, PG.rules, { onClose: function () { layer._pdRules = null; } });
        layer._pdRules = p;
        p.turn = function (d) { turn(d); };
        var tl = p.txt('', RU.titleSize, RU.title[0], RU.title[1],
                       { black: true, color: LIME, outline: LIME_OUT, outlineW: 1.6, shadowColor: INK_SH }, 5);
        var sb = p.txt('', RU.subSize, RU.sub[0], RU.sub[1], { black: true, color: WHITE, shadowColor: INK_SH }, 5);
        // cum "< n / m >" GIUA day khung (luat 18), khoang cach nut nhu mockup
        var cx = PG.rules.c[0];
        var lbPage = p.txt('', RU.pageSize, cx + RU.page[0], RU.page[1], { black: true, color: WHITE, shadowColor: INK_SH }, 5);
        pimg(p, 'pds_pop_ru_prev', '', cx + RU.prev[0], RU.prev[1], function () { turn(-1); }, { z: 6 });
        pimg(p, 'pds_pop_ru_next', '', cx + RU.next[0], RU.next[1], function () { turn(1); }, { z: 6 });
        // vuot ngang trong khung = lat trang (khong nuot cham: nut van nhan)
        var t0 = null;
        var sw = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) {
                if (TonkUi.gone(p.node)) { PusoyDosSkyline.unlisten(sw); return false; }
                t0 = t.getLocation();
                return true;
            },
            onTouchEnded: function (t) {
                if (!t0) return;
                var e = t.getLocation(), dx = e.x - t0.x, dy = e.y - t0.y;
                t0 = null;
                if (Math.abs(dx) >= 40 && Math.abs(dx) >= Math.abs(dy) * 1.2) turn(dx < 0 ? 1 : -1);
            }
        });
        cc.eventManager.addListener(sw, -55);
        p.node._fixedLs.push(sw);
        render = function (d) {
            var pg = pages[page];
            fitW(tl, pg.title || 'RULES', RU.titleSize, 420, 0.6);
            lbPage.setString((page + 1) + ' / ' + pages.length);
            if (body) body.removeFromParent(true);
            body = new cc.Node();
            body.setCascadeOpacityEnabled(true);
            p.box.addChild(body, 3);
            var r = ruPage(p, body, pg);
            fitW(sb, r.sub || '', RU.subSize, 560, 0.6);
            sb.setVisible(!!r.sub);
            // than cao hon vung cho phep: thu nho ca than quanh mep tren giua
            var room = RU.top - RU.bot;
            if (r.h > room) {
                var k = Math.max(0.7, room / r.h), o = p.at(PG.rules.c[0], RU.top);
                body.setScale(k);
                body.setPosition(o.x * (1 - k), o.y * (1 - k));
            }
            if (d) {
                var x0 = body.getPositionX();
                body.setPositionX(x0 + (d > 0 ? 44 : -44));
                body.runAction(cc.moveTo(0.16, x0, body.getPositionY()).easing(cc.easeSineOut()));
                tl.stopAllActions();
                tl.setScale(1);
                tl.runAction(cc.sequence(cc.scaleTo(0.08, 1.12), cc.scaleTo(0.12, 1)));
            }
        };
        render(0);
        return p.node;
    };

    /** Xu bay Skyline (luat 20): dong xu Codex to, bung roi bay cong ve dong xu cua vi; vi nay moi lan cham. */
    V.lobby._flyCoins = function (fx, fy, n, onLand) {
        var self = this;
        V.flyCoins(this, fx, fy, n, this._coinXY, onLand, function () { V.bump(self._coinBump); });
    };
})();
