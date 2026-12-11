/**
 * Poker - PokerFinalLobby.js - sanh + popup sanh + bang luat CHAMPIONSHIP FINAL TABLE (mockup pk0_lobby / pk_bubble /
 * pk_daily / pk_missions / pk_bankrupt / pk_profiles / pk_rules, anh duyet 04/11/2026).
 * Chi dung PokerFinal.add / remap va dinh nghia ham tren PokerFinal; KHONG sua file dung chung. Viet ES5.
 *
 * Moi manh hinh la TAM TACH Codex tu mockup da duyet (poker-reskin-art/lob: mk_lob.py / mk_pop.py -> al.py ->
 * cut_lob.py / cut_pop.py), cat o x1,8 px moi diem thiet ke (res/PokerFinal/lobby, res/PokerFinal/pop). Chu dong (so,
 * nhan, cau chao, luat) in bang PokerFinal.text - co chu + toa do do tren mockup (khung 889x500; mockup 1536x864 =
 * x1,728 px/diem). Ky thuat chep tu PusoyDosSkylineLobby.js (Pusoy Dos MANILA SKYLINE) - chep KY THUAT, khong chep HINH.
 *
 * `PokerFinal.lobby` = bang ham GHI DE cho PokerLobby (PokerLobby.js tron vao TgLobby.extend). Moi toa do G.* la TAM
 * manh o khung 889 rong; man rong hon (20:9 = 1111) thi cot phai (vi, logo, PLAY, bang muc cuoc) dich theo mep phai,
 * hostess + nut back giu mep trai, thanh duoi gian ngang (9-slice) + 6 cua chia deu.
 *
 * Hostess song do helper npc lam (PokerFinalNpc.js): `PokerFinal.npc.lobby(parent, z, W)` tu dat dung cho mockup, tra
 * node. Chua co file / ham thi cho do de trong.
 */
(function () {
    var V = PokerFinal, PX = V.PX;
    var W0 = 889;

    /* @@LOBKEYS@@ */
    // (lob/gen_js.py tu man.json) anh x1,8 px/du; LC = tam manh tren mockup (du, khung 889x500, y len)
    V.add({
        pkf_lb_back: { f: 'lobby/back.webp', w: 100, h: 102 }, pkf_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        pkf_lb_bubble: { f: 'lobby/bubble.webp', w: 625, h: 286 },
        pkf_lb_d_daily: { f: 'lobby/d_daily.webp', w: 126, h: 124 },
        pkf_lb_d_miss: { f: 'lobby/d_miss.webp', w: 130, h: 126 },
        pkf_lb_d_prof: { f: 'lobby/d_prof.webp', w: 131, h: 126 },
        pkf_lb_d_rules: { f: 'lobby/d_rules.webp', w: 132, h: 125 },
        pkf_lb_d_shop: { f: 'lobby/d_shop.webp', w: 126, h: 126 },
        pkf_lb_d_video: { f: 'lobby/d_video.webp', w: 131, h: 122 },
        pkf_lb_dot: { f: 'lobby/dot.webp', w: 23, h: 46 },
        pkf_lb_fill: { f: 'lobby/fill.webp', w: 190, h: 31, ins: [14, 0, 14, 0] },
        pkf_lb_knob: { f: 'lobby/knob.webp', w: 71, h: 72 }, pkf_lb_logo: { f: 'lobby/logo.webp', w: 480, h: 217 },
        pkf_lb_panel: { f: 'lobby/panel.webp', w: 679, h: 235 },
        pkf_lb_play: { f: 'lobby/play.webp', w: 676, h: 226 },
        pkf_lb_rail: { f: 'lobby/rail.webp', w: 1579, h: 191, ins: [150, 0, 150, 0] },
        pkf_lb_wallet: { f: 'lobby/wallet.webp', w: 300, h: 86 }
    });
    var LC = {
        back: [38.19, 468.75], bubble: [443.58, 246.53], d_daily: [93.46, 58.74], d_miss: [381.66, 58.16],
        d_prof: [660.88, 58.16], d_rules: [519.97, 58.45], d_shop: [801.79, 58.16], d_video: [237.27, 59.32],
        dot: [806.71, 164.35], fill: [593.75, 170.72], knob: [515.62, 172.16], logo: [515.34, 440.39],
        panel: [660.88, 191.55], play: [660.01, 317.42], rail: [445.60, 51.22], wallet: [796.30, 469.04]
    };
    /* @@LOBKEYS het@@ */

    /* Toa do do tren mockup pk0_lobby (tam manh = LC tu man.json, khung 889x500, y len). */
    var G = {
        back: LC.back, logo: LC.logo,
        wallet: LC.wallet, wNum: [802.4, 470.5], wNumMax: 72, wSize: 21.6, wCoin: [733.8, 471.1],
        play: LC.play, playHit: [659.4, 318.6, 356, 108],
        panel: LC.panel,
        // dong tren bang: "BIG BLIND 5 COINS" vang giua hai nhanh nguyet que; "4 PLAYERS - BUY-IN 250" trang
        bb: [666.4, 229.5], bbSize: 26.4, bbMax: 240,
        sub: [663.8, 199.7], subSize: 17.2, subMax: 250,
        // ranh: mep trai NGOAI (du), tam y, dai, cao (tam lb_ui, px 859..1419 x 630..662); moc = TAM HAI DAU TRON
        groove: [497.4, 172.2, 324.4, 19.1], dotY: LC.dot[1], knobY: LC.knob[1],
        fillX: 500.0, fillY: 172.4, numY: 146.5, numSize: 16.4,
        rail: LC.rail,
        doors: [LC.d_daily, LC.d_video, LC.d_miss, LC.d_rules, LC.d_prof, LC.d_shop],
        labX: [94.6, 240.2, 383.4, 522.0, 663.8, 804.1], labY: 20.5, doorSize: 14.5,
        labW: [128, 128, 120, 120, 120, 110]
    };

    /** Chu (Inter ExtraBold mac dinh) dat tai (x, y). */
    function txt(parent, s, size, x, y, o, z) {
        var t = V.text(s, size, o);
        t.setPosition(x, y);
        parent.addChild(t, z || 2);
        return t;
    }

    /**
     * Sprite pkf_* dat tai (x, y), them vao `parent` o z. Anh chua khai (ban CDN thieu manh) -> node rong (khong vo
     * sanh, chi thieu hinh).
     */
    function put(parent, key, x, y, z) {
        var s = V.IMG[key] ? V.img(key) : new cc.Node();
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** Doi chu + ha co cho vua `maxW` (so vi lon). */
    function fitW(t, s, size, maxW, min) {
        t.setString(s);
        t.setScale(1);
        var w = t.getContentSize().width;
        t.setScale(w > maxW ? Math.max(min || 0.6, maxW / w) : 1);
    }

    var commas = V.commas;
    function gc(v) { return cc.color(v, v, v); }
    var WHITE = cc.color(255, 255, 255), INK_SH = cc.color(6, 14, 10);
    // vang chu mockup (BIG BLIND 5 COINS, COME BACK..., +70 COINS, nhan PROFILES): giua dai mau chuyen sac + vien nau toi
    var GOLD = cc.color(255, 212, 92), GOLD_OUT = cc.color(58, 34, 6), GOLD_SH = cc.color(30, 16, 2);
    var GREEN = cc.color(54, 212, 110);
    // 10/11: do "thieu xu" tren nen den - so YOU HAVE cua popup NOT ENOUGH COINS
    var NE_RED = cc.color(255, 92, 92);

    /* ======================================================================
     * SANH - ham ghi de cho PokerLobby (tron vao TgLobby.extend o PokerLobby.js)
     * ====================================================================== */
    V.lobby = {

        /**
         * 05/11 (anh duyet, nhu Tongits v9): KHOA CHAM LUC SANH BAY VAO thuc ra chua bao gio chay - TgLobby.ctor goi
         * `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao cay, roi CardLobby.onEnter ha `_busy` ngay. Nen luc vi / 6 cua
         * con dang bay vao (popup DAILY chua kip che o 0,75 s), cham vi / o tang hinh goc phai tren cua CardLobby / cua SHOP
         * la MO SHOP (o cham la hinh chu nhat CO DINH o cho cuoi, khong theo nut dang bay); cham bat dau luc khoa, nha sau
         * cung mo. Sua o theme: khoa RIENG cac o cham (`_pkEntering`, V.ENTER_LOCK giay SAU onEnter - khong dung `_busy` de
         * table-run / `_play` tu code van chay) + listener uu tien co dinh -1 GHI LAI cham bat dau luc dang khoa (CardLobby
         * nhan cham ca luc khoa roi xet o luc NHA). Khong sua CardLobby / TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._pkEntering = true;
            this._pkLockN = (this._pkLockN | 0) + 1;
            var my = this._pkLockN;
            this.scheduleOnce(function () { if (self._pkLockN === my) self._pkEntering = false; }, V.ENTER_LOCK);
            if (!this._pkDownL) {
                this._pkDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._pkDownLocked = !!(self._pkEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._pkDownL, -1);
            }
        },

        onExit: function () {
            if (this._pkDownL) { PokerFinal.unlisten(this._pkDownL); this._pkDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            L.dx = this.W - W0;            // man rong hon mockup: cot phai dich theo
            // 09/12 iOS ngang (anh: "game bai ngang chua co safezone"): le an toan hai ben (PokerFinal.safeX, Android = 0):
            // nut back / CHEAT / cua dau thanh duoi dich phai, cot phai (logo, vi, bang muc cuoc, PLAY, cua cuoi) dich trai.
            L.pkSX = V.safeX();
            L.topH = 74;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /** Nen dau truong FINAL TABLE (tam sach: khong hostess, khong UI): phu kin man, can giua. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.pkf_lb_bg;
            if (a) {
                var bg = V.img('pkf_lb_bg');
                var k = Math.max(this.W / (a.w * PX), this.H / (a.h * PX));
                bg.setScale(PX * k);
                bg.setPosition(this.W / 2, this.H / 2);
                this.addChild(bg, 0);
            }
            V.music('lobby');
        },

        _buildTopBar: function () {
            var self = this, L = this.L, sx = L.pkSX || 0, dx = L.dx - sx;
            // 11/12 (anh): app mot game iOS -> khong ve nut back, khong dang ky o cham (CardLobby._canLeave)
            var back = this._canLeave() ? put(this, 'pkf_lb_back', G.back[0] + sx, G.back[1], 2) : null;
            if (back) back._pkFrom = 't';
            var logo = put(this, 'pkf_lb_logo', G.logo[0] + dx, G.logo[1], 2);
            logo._pkFrom = 't';

            // Vi: pill kinh den vien vang (dong xu bich + nut +) + so co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._pkFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'pkf_lb_wallet', 0, 0, 0);
            var num = txt(wn, '0', G.wSize, G.wNum[0] - G.wallet[0], G.wNum[1] - G.wallet[1],
                          { color: WHITE, shadowColor: INK_SH });
            this._coinTag = {
                node: wn,
                set: function (n) { fitW(num, commas(n), G.wSize, G.wNumMax, 0.6); },
                setVisible: function (v) { wn.setVisible(v); },
                bump: function () { V.bump(wn); }
            };
            this._coinXY = { x: G.wCoin[0] + dx, y: G.wCoin[1] };
            this._coinBump = wn;
            // nut CHEAT (CardCheat.js chung moi game bai - chi app test, luat 21) ben phai nut back
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, G.back[0] + 84 + sx, G.back[1], 20) : null;
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.pkf_lb_wallet.w * PX, wh = V.IMG.pkf_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
            // o cham "< BACK" cua CardLobby._initInput co dinh x 0..100: nut da dich vao trong thi them o cham theo nut
            if (back && sx > 0) this._hits.push({ rect: cc.rect(G.back[0] + sx - 50, this.H - L.topH, 100, L.topH), cb: function () { self._exitPopup(); } });
        },

        /** Xu bay ve vi = dong xu Codex cua bo fx. */
        _coinSprite: function (sz) {
            var s = V.img('pkf_fx_coin');
            s.setScale(sz / V.IMG.pkf_fx_coin.w * 1.1);
            return s;
        },

        /** Back o sanh: hop LEAVE GAME? FINAL TABLE (PokerFinal.askBox - cung hop trong ban), khong phai hop chung. */
        _exitPopup: function () {
            if (!V.askBox || !V.hasFile(V.IMG.pkf_ui_frame ? V.IMG.pkf_ui_frame.f : 'ui/frame.webp')) return this._super();
            if (this._exitOpen) return;
            var self = this;
            this._exitOpen = true;
            V.askBox(this, { title: 'LEAVE GAME?', sub: 'Back to the game list. Coins are saved.', yes: 'LEAVE', no: 'STAY',
                             onYes: function () { self._exitOpen = false; GameUtils.backToMainScene(); },
                             onNo: function () { self._exitOpen = false; } });
        },

        /**
         * Hostess song (helper npc, PokerFinalNpc.js): tu dat dung cho mockup (neo trai), z 1 = DUOI thanh duoi (kinh
         * ban trong - chan vay hien qua kinh nhu mockup). Chua co thi bo trong. Chao: _npcGreet (duoi).
         */
        _buildNpc: function () {
            var self = this;
            CardAssets.preload();
            this._npc = null;
            if (V.npc && V.npc.lobby) {
                // 09/12 iOS ngang: hostess (neo trai, tay cam A/K sat mep) dich phai le an toan (Android = 0: goi nhu cu)
                var nsx = this.L.pkSX || 0, np = (nsx > 0 && V.npc.at) ? V.npc.at('lobby', this.W) : null;
                try { this._npc = (np ? V.npc.lobby(this, np.x + nsx, np.y, 1) : V.npc.lobby(this, 1, this.W)) || null; }
                catch (e) { cc.log('PokerFinalLobby: npc.lobby loi ' + e); this._npc = null; }
                if (this._npc) this._npc._pkFrom = 'l';
            }
            if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
        },

        /** Bang BIG BLIND: kinh luc bao vien vang + nhanh nguyet que, dong chu tren (muc dang chon / so nguoi) + thanh keo + so moc. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx - (L.pkSX || 0);
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'pkf_lb_panel', G.panel[0] + dx, G.panel[1], 2);
            card._pkFrom = 'r';
            var lab = txt(this, '', G.bbSize, G.bb[0] + dx, G.bb[1],
                          { black: true, color: GOLD, outline: GOLD_OUT, outlineW: 1.6, shadowColor: GOLD_SH, shDY: 2 }, 3);
            lab._pkFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', G.subSize, G.sub[0] + dx, G.sub[1], { color: WHITE, shadowColor: INK_SH }, 3);
            ch._pkFrom = 'r';
            this._pkChips = ch;
            if (this.cfg.stake) this._buildStakeBar();
        },

        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx - (L.pkSX || 0), st = this.cfg.stake, n = st.choices.length, k;
            // Moc CHIA DEU tren ranh, dau / cuoi = TAM HAI DAU TRON cua ranh (luat "thanh keo moc het 2 dau"): moc dau
            // phinh chip che kin dau ranh + ruot an, moc cuoi ruot xanh phu KIN ranh. Cham vang + vach + so dat theo moc.
            var gl = G.groove[0] + dx, cap = G.groove[3] / 2, gr = gl + G.groove[2];
            var x0 = gl + cap, x1 = gr - cap, xs = [];
            for (k = 0; k < n; k++) xs.push(x0 + (x1 - x0) * k / Math.max(1, n - 1));
            this._stBar = { xs: xs, n: n, fx: G.fillX + dx, gl: gl, gr: gr, cap: cap };
            // ruot xanh (Codex, dai het ranh) 9-slice tu mep trai long ranh toi qua tam chip
            var fs = V.IMG.pkf_lb_fill ? V.slice9('pkf_lb_fill', 100, V.IMG.pkf_lb_fill.h * PX) : new cc.Node();
            fs.setAnchorPoint(0, 0.5);
            fs.setPosition(this._stBar.fx, G.fillY);
            fs._pkFrom = 'r';
            this.addChild(fs, 3);
            this._stFill = fs;
            this._stDots = [];
            for (k = 0; k < n; k++) {
                var d = put(this, 'pkf_lb_dot', xs[k], G.dotY, 4);
                d._pkFrom = 'r';
                this._stDots.push(d);
            }
            var knob = put(this, 'pkf_lb_knob', xs[0], G.knobY, 5);
            knob._pkFrom = 'r';
            this._stKnob = knob;
            this._stTicks = [];
            for (k = 0; k < n; k++) {
                var t = txt(this, '' + st.choices[k], G.numSize, xs[k], G.numY, { color: WHITE, shadowColor: INK_SH }, 3);
                t._pkFrom = 'r';
                this._stTicks.push(t);
            }
            var pw = V.IMG.pkf_lb_panel.w * PX;
            this._drags.push({
                rect: cc.rect(G.panel[0] + dx - pw / 2 + 10, G.numY - 14, pw - 20, G.groove[1] + 24 - (G.numY - 14)),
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
            // Ruot xanh chay tu dau ranh toi QUA tam chip mot nua be cao ranh (khuat sau chip; moc cuoi = kin ranh);
            // moc dau AN ruot (khong ep be rong toi thieu 9-slice lo manh xanh sau chip).
            var fa = V.IMG.pkf_lb_fill;
            var w = Math.min(b.gr - b.fx, cx - b.fx + b.cap + 1);
            this._stFill.setVisible(i > 0);
            if (i > 0 && fa) this._stFill.setContentSize(cc.size(Math.max(2 * fa.ins[0] * PX + 1, w) / PX, fa.h));
            for (var k = 0; k < this._stDots.length; k++) this._stDots[k].setVisible(k !== i);
            if (this._stLab) fitW(this._stLab, this._stakeText(i), G.bbSize, G.bbMax, 0.7);
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx - (L.pkSX || 0);
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._pkFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'pkf_lb_play', 0, 0, 0);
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
         * Thanh kinh luc bao vien vang (gian ngang o man rong) + 6 cua tron: DAILY REWARDS / FREE COINS xN /
         * MISSIONS / GAME RULES / PROFILES / SHOP. Mockup KHONG co cham do: cua co viec (DAILY chua nhan, MISSIONS
         * co nhiem vu nhan duoc) thi icon NHUN nhe; DAILY nhan roi thi dau tich xanh (popup DAILY).
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            if (V.IMG.pkf_lb_rail) {
                var rw = V.IMG.pkf_lb_rail.w * PX + L.dx;
                var rail = V.slice9('pkf_lb_rail', rw, V.IMG.pkf_lb_rail.h * PX);
                rail.setPosition(G.rail[0] + L.dx / 2, G.rail[1]);
                rail._pkFrom = 'b';
                this.addChild(rail, 2);
            }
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
            var sx = L.pkSX || 0, x0 = G.doors[0][0] + sx, x5 = G.doors[5][0] + L.dx - sx;
            this._pkDoors = [];
            for (i = 0; i < 6; i++) {
                var x = (L.dx === 0 && !sx) ? G.doors[i][0] : x0 + (x5 - x0) * i / 5;
                var y = G.doors[i][1];
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._pkFrom = 'b';
                this.addChild(hold, 3);
                var ico = new cc.Node();
                hold.addChild(ico, 0);
                var ic = put(ico, 'pkf_lb_d_' + keys[i], 0, 0, 0);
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
                    self._hits.push({ rect: cc.rect(d.cx - 62, 4, 124, d.cy + 40 - 4), cb: function () { d.bump(); cb(); } });
                })(d, cbs[i]);
                this._pkDoors.push(d);
            }
            this._btDaily = this._pkDoors[0];
            this._btVideo = this._pkDoors[1];
            this._btMiss = this._pkDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dau tich xanh cua popup DAILY (pkf_pop_dl_check, neu da cat)
            this._dailyTick = null;
            if (V.IMG.pkf_pop_dl_check) {
                var tk = put(this._pkDoors[0].node, 'pkf_pop_dl_check', 27, 20, 4);
                tk.setScale(tk.getScale() * 0.55);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            if (this._pkChips && this.cfg.chips) fitW(this._pkChips, (this.cfg.chips() || []).join(' - '), G.subSize, G.subMax, 0.7);
        },

        _syncDaily: function () {
            var D = this._pkDoors;
            if (!D) return;
            var can = CardProfile.canCheckin();
            D[0].setHot(can);
            if (this._dailyTick) this._dailyTick.setVisible(!can);
            var left = CardLobby.AD_MAX_DAY - this._adUsedToday();
            fitW(D[1].lb, left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW', G.doorSize, G.labW[1], 0.7);
            D[1].icon.setColor(left > 0 ? WHITE : gc(130));
            D[2].setHot(CardProfile.missionsClaimable() > 0);
        },

        /**
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_pkFrom` (t / b / l / r) bay tu phia do vao.
         * Nen (z 0) dung yen. Chan cham 0,62 s.
         */
        _entrance: function () {
            var W = this.W, self = this, kids = this.getChildren(), i, n = 0;
            // moi o cham cua sanh (CardLobby._hits: PLAY, 6 cua, vi, back...) keu tieng click chung game bai; hostess
            // phan ung: PLAY = gat dau, o khac = cuoi
            var playRect = this._btPlay ? this._btPlay.rect : null;
            for (i = 0; this._hits && i < this._hits.length; i++) {
                var h = this._hits[i];
                if (h._snd || typeof h.cb !== 'function') continue;
                h._snd = true;
                (function (h, cb) {
                    h.cb = function () {
                        // 05/11: cham BAT DAU luc sanh con khoa (dang bay vao) - nha tay sau khoa cung khong kich o
                        if (self._pkEntering || self._pkDownLocked) { self._pkDownLocked = false; return; }
                        V.snd('click');
                        var nn = self._npc;
                        if (nn && nn.react && !TonkUi.gone(nn)) nn.react(h.rect === playRect ? 'nod' : 'smile');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._pkFrom;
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

    /* ---- NPC CHAO (mockup pk_bubble) ---- */
    /**
     * Bong bong chao = to pk_bubble thu nho GB.K (lob/cut_lob.py). Toa do = tam bong (khung 889) + doi tu tam toi
     * tam chu hai dong / TAP TO CONTINUE (do tren to mockup x K). Font bo GPOS, chi ASCII (lobby/*.ttf):
     * dong 1 xanh luc bao vien toi (cau dau, toi dau '!' '.' '?' dau tien), dong 2 than toi; cau dai thi xuong dong / ha co.
     */
    var GB = {
        // tam sprite bong (to K 0,40; than bong = tam sprite + (0, 6,1)): dat ben phai mat hostess, duoi chi ve phia co
        bub: [430.4, 413.9], dx: 0.25,
        l1: [0.8, 17.5], l1Size: 20.9, l1W: 292, l1Col: cc.color(16, 140, 44), l1Out: cc.color(2, 58, 12), l1OW: 1.4,
        l2: [-0.4, -8.9], l2Size: 15.2, l2W: 292, l2Col: cc.color(34, 31, 32), l2LH: 17.5, l1LH: 21, l12: 26.4,
        tap: [0.4, -67.4], tapSize: 11.9, tapOut: cc.color(38, 36, 37)
    };
    // dong 1 = Lilita One (mockup: chu tron dac, hep), dong 2 + TAP TO CONTINUE = Poppins ExtraBold (lob/v/z_bubfont2.jpg)
    var FONT_BUB = V.DIR + 'lobby/LilitaOne-Regular.ttf', FONT_BUB2 = V.DIR + 'lobby/Poppins-ExtraBold.ttf';
    V.GREET_DIM = 105;      // nen + nut toi con ~59 % (hostess toi theo khi helper npc chua co greetUp)
    V.GREET_HOLD = 2.2;     // giu sau khi go xong (cham la dong ngay)
    V.ENTER_LOCK = 0.62;    // 05/11: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai SAU CardLobby.onEnter

    /** Tach cau chao (TgLobby.GREET_FIRST / GREET_BACK, {G} = ten game) thanh dong 1 (cau dau) + phan con lai. */
    function greetLines(s0, game) {
        var s = ('' + s0).split('{G}').join(game), m = /^(.*?[!.?])\s+(.+)$/.exec(s);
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

    /** Cat chuoi thanh 2 dong gan bang nhau tai dau cach (dong qua dai). */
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
     * Nang / ha hostess tren lop toi luc chao: CHI khi helper npc khai `greetUp(on)` (nang nua tren, chan van sau kinh
     * thanh duoi). Khong co thi de nguyen z 1 - nang ca nguoi len z 9 thi chan de len icon / nhan cua thanh duoi.
     */
    function npcUp(self, on) {
        var n = self._npc;
        if (!n || TonkUi.gone(n)) return;
        if (n.greetUp) n.greetUp(on, 9);      // nua tren len giua lop toi (z 8) va bong bong (z 10)
    }

    /**
     * Hostess chao (mockup pk_bubble): nen + moi nut TOI di, hostess noi len tren lop toi, bong bong trang vien vang
     * quang luc bao, duoi chi ve phia hostess; dong 1 xanh vien toi + dong 2 than toi go tung chu; "TAP TO CONTINUE"
     * duoi bong nhap nhay - cham dau cung dong ngay, khong thi tu tat. Lan dau vao game = GREET_FIRST[0], cac lan sau =
     * cau "quay lai" (data().tgSeen nhu TgLobby).
     */
    V.lobby._npcGreet = function () {
        if (!this.getParent() || this._greet) return;
        var self = this, L = this.L, W = this.W, H = this.H, i;
        // popup DAILY tu mo (0,75 s) dang che: chao SAU khi dong, khong go chu duoi lop toi cua popup
        if (this._dailyPop || this._supportPop || this._nePop) { this.scheduleOnce(function () { self._npcGreet(); }, 0.6); return; }
        if (!V.IMG.pkf_lb_bubble) return this._super();
        var key = this.cfg.game || 'poker';
        var d = CardProfile.data();
        if (!d.tgSeen) d.tgSeen = {};
        var first = !d.tgSeen[key];
        if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
        var list = first ? [TgLobby.GREET_FIRST[0]] : TgLobby.GREET_BACK;
        var g = greetLines(list[Math.floor(Math.random() * list.length)], (this.cfg.title || 'POKER').toUpperCase());

        var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        this.addChild(dim, 8);
        dim.runAction(cc.fadeTo(0.25, V.GREET_DIM));
        this._greetDim = dim;
        npcUp(this, true);

        var holder = new cc.Node();
        holder.setCascadeOpacityEnabled(true);
        holder.setPosition(GB.bub[0] + L.dx * GB.dx + (L.pkSX || 0), GB.bub[1]);
        this.addChild(holder, 10);
        this._greet = holder;
        put(holder, 'pkf_lb_bubble', 0, 0, 0);
        // Bo cuc chu: dong 1 (xanh) + dong 2 (toi), moi phan qua dai thi cat doi tai dau cach (co nho lai); ca khoi
        // can quanh tam khoi cua mockup (giua hai dong), khoang cach dong 1 -> dong 2 = mockup.
        var o1 = { font: FONT_BUB, color: GB.l1Col, outline: GB.l1Out, outlineW: GB.l1OW, shadow: false };
        var o2 = { font: FONT_BUB2, color: GB.l2Col, shadow: false };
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
        var y = 0;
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
                      { font: FONT_BUB2, color: WHITE, outline: GB.tapOut, outlineW: 1.2, shadowColor: GB.tapOut }, 1);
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
                npcUp(self, false);
            }), cc.removeSelf()));
        };
        // Cham dau cung = dong bong bong (nuot cham do: khong bam nham PLAY).
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            // 05/11: dang tat (`gone`) van NUOT cham - cham nhanh lan hai khong lot xuong vi / cua SHOP cua sanh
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
     * POPUP SANH (mockup pk_daily / pk_missions / pk_bankrupt / pk_profiles / pk_rules). Khung + tam tieu de + nut X
     * + nut pill = bo popup chung (PokerFinal.popup / button); manh ben trong = tam tach Codex
     * (poker-reskin-art/lob: mk_pop.py -> al.py -> cut_pop.py -> res/PokerFinal/pop/*.webp). Toa do = diem thiet ke TREN
     * MOCKUP (khung 889x500, y len); p.at / p.put / p.txt doi ve goc = tam khung. Luat 19 (QUY_TRINH_RESKIN): popup
     * nao cung co "action" - khung bung, o / hang hien lan luot, so dem len, thanh tu chay, sang nhip / lap lanh.
     * ====================================================================== */
    /* @@POPKEYS@@ */
    // (lob/gen_js.py tu man.json) anh x1,8 px/du; PC = tam manh tren mockup (du, khung 889x500, y len)
    V.add({
        pkf_pop_bk_case: { f: 'pop/bk_case.webp', w: 427, h: 223 },
        pkf_pop_bk_pill: { f: 'pop/bk_pill.webp', w: 504, h: 70 },
        pkf_pop_dl_c1: { f: 'pop/dl_c1.webp', w: 117, h: 94 }, pkf_pop_dl_c2: { f: 'pop/dl_c2.webp', w: 115, h: 93 },
        pkf_pop_dl_c3: { f: 'pop/dl_c3.webp', w: 130, h: 132 },
        pkf_pop_dl_c4: { f: 'pop/dl_c4.webp', w: 114, h: 104 },
        pkf_pop_dl_c5: { f: 'pop/dl_c5.webp', w: 118, h: 117 },
        pkf_pop_dl_c6: { f: 'pop/dl_c6.webp', w: 121, h: 123 },
        pkf_pop_dl_c7: { f: 'pop/dl_c7.webp', w: 258, h: 198 },
        pkf_pop_dl_check: { f: 'pop/dl_check.webp', w: 86, h: 78 },
        pkf_pop_dl_got: { f: 'pop/dl_got.webp', w: 167, h: 277 },
        pkf_pop_dl_ln_l: { f: 'pop/dl_ln_l.webp', w: 177, h: 14 },
        pkf_pop_dl_ln_r: { f: 'pop/dl_ln_r.webp', w: 165, h: 14 },
        pkf_pop_dl_tile: { f: 'pop/dl_tile.webp', w: 164, h: 277 },
        pkf_pop_dl_tile7: { f: 'pop/dl_tile7.webp', w: 242, h: 348 },
        pkf_pop_dl_today: { f: 'pop/dl_today.webp', w: 248, h: 375 },
        pkf_pop_ms_coin: { f: 'pop/ms_coin.webp', w: 82, h: 83 },
        pkf_pop_ms_done: { f: 'pop/ms_done.webp', w: 101, h: 103 },
        pkf_pop_ms_fill: { f: 'pop/ms_fill.webp', w: 361, h: 26 },
        pkf_pop_ms_i_hand: { f: 'pop/ms_i_hand.webp', w: 122, h: 118 },
        pkf_pop_ms_i_video: { f: 'pop/ms_i_video.webp', w: 121, h: 119 },
        pkf_pop_ms_i_win: { f: 'pop/ms_i_win.webp', w: 121, h: 119 },
        pkf_pop_ms_rim: { f: 'pop/ms_rim.webp', w: 371, h: 40 },
        pkf_pop_ms_row: { f: 'pop/ms_row.webp', w: 1071, h: 147 },
        pkf_pop_ms_track: { f: 'pop/ms_track.webp', w: 363, h: 29 },
        pkf_pop_pf_pill: { f: 'pop/pf_pill.webp', w: 298, h: 108 },
        pkf_pop_pf_ring: { f: 'pop/pf_ring.webp', w: 292, h: 214 },
        pkf_pop_pf_stats: { f: 'pop/pf_stats.webp', w: 785, h: 309 },
        pkf_pop_ru_div: { f: 'pop/ru_div.webp', w: 8, h: 69 },
        pkf_pop_ru_frame: { f: 'pop/ru_frame.webp', w: 598, h: 98, ins: [200, 0, 40, 0] },
        pkf_pop_ru_next: { f: 'pop/ru_next.webp', w: 91, h: 90 },
        pkf_pop_ru_prev: { f: 'pop/ru_prev.webp', w: 91, h: 90 }
    });
    var PC = {
        bk_case: [438.08, 252.31], bk_pill: [442.71, 333.62], dl_c1: [151.62, 255.21], dl_c2: [240.16, 255.50],
        dl_c3: [334.20, 254.92], dl_c4: [427.37, 252.89], dl_c5: [514.18, 253.47], dl_c6: [601.27, 253.47],
        dl_c7: [715.28, 262.73], dl_check: [158.28, 251.45], dl_got: [152.97, 249.61], dl_ln_l: [178.82, 151.91],
        dl_ln_r: [707.75, 151.91], dl_tile: [427.11, 249.78], dl_tile7: [712.38, 258.10], dl_today: [334.50, 257.43],
        ms_coin: [536.17, 310.76], ms_done: [676.22, 155.96], ms_i_hand: [197.05, 233.51],
        ms_i_video: [196.76, 156.25], ms_i_win: [196.76, 310.19], ms_row: [444.44, 310.47],
        pf_pill: [523.15, 325.81], pf_ring: [358.80, 352.72], pf_stats: [443.29, 213.83], ru_div: [712.96, 300.93],
        ru_frame: [277.20, 301.50], ru_next: [518.23, 76.97], ru_prev: [369.50, 76.97]
    };
    /* @@POPKEYS het@@ */

    // khung tung popup (do tren xem/poker_final/gui/4_sanh/0x_*.png, lob/tools/rim2.py): tam (du) + w x h MEP NGOAI
    // VIEN VANG (dung nghia PokerFinal.popup). Tam tieu de: tk = cao vien tam mockup / 48,9 (kit), tx / ty = tam ANH tam
    // (= tam vien - 1,389 x tk), ts = co chu (Inter Black, theo be ngang + cao chu). xo = [closeDX, closeDY] kit: tam
    // nut X so voi goc tren-phai vien; xk = duong kinh nut X mockup / 33,3 (kit).
    var PG = {
        daily: { title: 'DAILY BONUS', c: [444.2, 227.1], w: 718.1, h: 328.1, tk: 1.337, tx: 444.4, ty: 382.1, ts: 38.5,
                 xo: [-35.1, -7.8], xk: 1.44 },
        miss: { title: 'DAILY MISSIONS', c: [443.6, 242.2], w: 646.4, h: 346.6, tk: 1.172, tx: 443.9, ty: 408.4, ts: 34.4,
                xo: [-40.8, -6.4], xk: 1.34 },
        bk: { title: 'BANKRUPT SUPPORT', c: [441.0, 234.7], w: 438.7, h: 299.2, tk: 0.947, tx: 443.9, ty: 381.8, ts: 24.1,
              xo: [-26.4, -9.6], xk: 1.2 },
        prof: { title: 'PROFILES', c: [443.6, 252.6], w: 485.5, h: 377.9, tk: 1.254, tx: 443.6, ty: 437.0, ts: 38,
                xo: [-21.5, -11.3], xk: 1.53 },
        rules: { title: 'GAME RULES', c: [444.7, 243.9], w: 712.4, h: 406.8, tk: 1.456, tx: 444.2, ty: 440.4, ts: 43.5,
                 xo: [-43.7, -25.4], xk: 1.48 }
    };
    var DIMC = gc(205);     // xu / ruong da nhan (mockup: ngay da nhan hoi toi hon)

    /** Co du bo popup (khung kit + manh rieng `key`) chua - thieu thi dung popup cu cua TgLobby. */
    function popOk(key) {
        return !!(V.IMG[key] && V.IMG.pkf_ui_frame && V.hasFile(V.IMG.pkf_ui_frame.f));
    }

    /**
     * Popup theo mockup: PokerFinal.popup lech tam dung nhu mockup + tam tieu de theo co mockup. Tra p cua V.popup them:
     * at(x, y) (mockup -> box), put(k, x, y, z), txt(s, size, x, y, o, z), grp(x, y, z) (node con tai (x, y) - de bung
     * / hien lan luot ca cum), abs(x, y) -> toa do LAYER (tinh truoc khi dong: dong xong native bi huy), close2() = dong
     * + onClose, isClosed().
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
        var xo = g.xo || [0, 0];
        var p = V.popup(layer, g.w, g.h, { title: g.title, titleSize: g.ts / g.tk,
                                           titleDY: g.c[1] + g.h / 2 - g.ty,
                                           dx: g.c[0] - W0 / 2, dy: g.c[1] - 250,
                                           closeDX: xo[0], closeDY: xo[1],
                                           onClose: o.noX ? null : done, onBack: done });
        if (p.title) {
            // tam co dinh theo mockup: phong quanh tam anh (goc node), lech ngang neu mockup lech
            p.title.setScale(g.tk);
            p.title.setPositionX(g.tx - g.c[0]);
        }
        if (p.x && g.xk) p.x.setScale(g.xk);      // nut X mockup to hon nut kit (duong kinh vien / 33,3)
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

    /**
     * Nut pill bo chung (green / green_l / blue / dark / red) rong w du NHIN THAY, tam (x, y) mockup. o.vh = cao vien
     * NHIN THAY tren mockup: nut kit to DEU theo ti le (khong keo dan doc anh), chu / rong chia lai cho dung co mockup.
     */
    function pbtn(p, kind, label, x, y, w, cb, o) {
        o = o || {};
        var k = (o.vh && V.BTN_H && V.BTN_H[kind]) ? o.vh / V.BTN_H[kind] : 1;
        var q = {}, key;
        for (key in o) if (o.hasOwnProperty(key) && key !== 'vh') q[key] = o[key];
        if (q.size) q.size = q.size / k;
        if (q.tx) q.tx = q.tx / k;
        var b = V.button(p.box, kind, label, w / k, cb, q);
        if (k !== 1) b.setScale(k);
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        return b;
    }

    /** Nut = nguyen anh pkf_* (khong 9-slice, ti le goc) + chu, tam (x, y) mockup. */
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

    /** Nhip tho lien tuc (scale k0 <-> k0 x amp). RepeatForever o NGOAI cung, tao NGAY trong callFunc (bay JSB). */
    function breathe(node, amp, sec, delay) {
        var k = node.getScale();
        node.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(sec, k * amp).easing(cc.easeSineInOut()),
                                                        cc.scaleTo(sec, k).easing(cc.easeSineInOut()))));
        })));
    }

    /** Vet sang quet lap lai moi `every` giay qua vung w x h tam (x, y), tu `delay`. */
    function sweepLoop(parent, x, y, w, h, z, delay, every) {
        var host = new cc.Node();
        parent.addChild(host, z);
        host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            host.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () { V.fx.sweep(host, x, y, w, h, 0, 0); }),
                                                        cc.delayTime(every))));
        })));
        return host;
    }

    /** Ban sao CONG SANG (additive) cua sprite pkf_* `key` tai (x, y) nhap nhay - "vong sang" / "o sang". */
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

    var GSTY = function (size) { return { black: true, color: GOLD, outline: GOLD_OUT, outlineW: size > 20 ? 1.6 : 1.1, shadowColor: GOLD_SH, shDY: 1.5 }; };

    /* ---- DAILY BONUS (pk_daily) ----------------------------------------- */
    var DL = {
        // tam + be ngang NHIN THAY 6 o ngay (do tren tam dl_a); manh: got = o ngay 1 (CLAIMED), today = o ngay 3 (ruy
        // bang TODAY), tile = o ngay 4 - dat vao o khac thi gian ngang theo be rong o do
        x: [153.6, 240.4, 334.5, 426.8, 513.9, 601.3], w: [84.5, 84.5, 95.5, 84.5, 84.5, 84.5],
        src: { got: 0, today: 2, tile: 3 }, tileY: 249.1, tileH: 142.9,
        dayY: 302.7, daySize: 16.1, dayTK: 1.14, todayDY: 3.1,
        amtY: 206.0, amtSize: 23.7, amtTK: 1.26, todayAY: -4.0, amtGotY: 215.3, amtGotSize: 18.8,
        day7: [714.7, 320.9], day7Size: 22.2, amt7: [712.4, 195.6], amt7Size: 31.2, w7: 130.2, h7: 175.9,
        line: [444.4, 154.2], lineSize: 19.3, lineW: 430, lineGap: 10,
        // nut: tam (du), rong + cao VIEN NHIN THAY tren mockup (kit to theo ti le cao)
        claim: [324.7, 106.8, 201.4, 56.1], claimSize: 32, vid: [552.1, 107.1, 224.5, 57.9], vidSize: 27.5, mid: 444.4,
        step: 0.06, t0: 0.12     // o hien lan luot: o thu i tre t0 + i x step
    };
    var DL_DAY = WHITE, DL_DAY_GOT = gc(166), DL_AMT_GOT = cc.color(166, 138, 51);

    /** Gio con lai toi nua dem GIO MAY (CardProfile.today doi ngay luc do) - "05:12:33". */
    function untilMidnight() {
        var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
        var two = function (v) { return (v < 10 ? '0' : '') + v; };
        return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
    }

    /** Bam DAILY ngoai sanh LUON mo popup (da nhan thi popup ghi ro + dem nguoc, nhu Gin / Pusoy / Pusoy Dos). */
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

    /** Dong chu vang giua hai vach vang (vach dat sat hai mep chu, khong de len chu dai). */
    function dlLine(p, s) {
        var ln = p.txt('', DL.lineSize, DL.line[0], DL.line[1], GSTY(DL.lineSize), 4);
        fitW(ln, s, DL.lineSize, DL.lineW, 0.6);
        var half = ln.getContentSize().width * ln.getScale() / 2 + DL.lineGap;
        if (V.IMG.pkf_pop_dl_ln_l) {
            var l = p.put('pkf_pop_dl_ln_l', 0, DL.line[1], 3), r = p.put('pkf_pop_dl_ln_r', 0, DL.line[1], 3);
            var lw = V.IMG.pkf_pop_dl_ln_l.w * PX, rw = V.IMG.pkf_pop_dl_ln_r.w * PX;
            l.setPositionX(p.at(DL.line[0], 0).x - half - lw / 2);
            r.setPositionX(p.at(DL.line[0], 0).x + half + rw / 2);
            ln._lines = [l, r];
        }
        return ln;
    }

    V.lobby._dailyPopup = function () {
        var self = this, i;
        if (this._dailyPop) return;
        if (!popOk('pkf_pop_dl_tile')) return this._super();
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
                tile = cell.put('pkf_pop_dl_tile7', PC.dl_tile7[0], PC.dl_tile7[1], 0);
                art = cell.put('pkf_pop_dl_c7', PC.dl_c7[0], PC.dl_c7[1], 2);
                cell.txt('DAY 7', DL.day7Size, DL.day7[0], DL.day7[1], style(old ? DL_DAY_GOT : DL_DAY), 4);
                var s7 = GSTY(DL.amt7Size);
                if (old) s7.color = DL_AMT_GOT;
                cell.txt('+' + R[6], DL.amt7Size, DL.amt7[0], DL.amt7[1], s7, 4);
            } else {
                var kind = old ? 'got' : (today ? 'today' : 'tile'), c = PC['dl_' + kind], s = DL.src[kind];
                tile = cell.put('pkf_pop_dl_' + kind, cx + (c[0] - DL.x[s]), c[1], 0);
                if (i - 1 !== s) tile.setScaleX(tile.getScaleX() * DL.w[i - 1] / DL.w[s]);
                // xu ngay i: manh cua chinh ngay do (dl_c1..c6), dat theo tam o
                var ck = PC['dl_c' + i];
                art = cell.put('pkf_pop_dl_c' + i, ck[0], ck[1], 2);
                cell.txt('DAY ' + i, DL.daySize * (today ? DL.dayTK : 1), cx, DL.dayY + (today ? DL.todayDY : 0),
                         style(old ? DL_DAY_GOT : DL_DAY), 4);
                // so xu VANG; o da nhan (the CLAIMED) so nho + cao hon, vang toi
                var as = old ? DL.amtGotSize : DL.amtSize * (today ? DL.amtTK : 1), sa = GSTY(as);
                if (old) sa.color = DL_AMT_GOT;
                cell.txt('+' + R[i - 1], as, cx, old ? DL.amtGotY : DL.amtY + (today ? DL.todayAY : 0), sa, 4);
            }
            var dt = DL.t0 + (i - 1) * DL.step;
            popIn(cell, dt, 0.55);
            if (got) {
                art.setColor(DIMC);
                // dau tich BAT RA sau khi o da hien
                var cq = (i === 7 || !PC.dl_check) ? PC.dl_c7 : [cx + PC.dl_check[0] - DL.x[0], PC.dl_check[1]];
                if (i !== 7 && !PC.dl_check) cq = [cx, DL.tileY];
                var tk = cell.put('pkf_pop_dl_check', cq[0], cq[1], 5);
                var k0 = tk.getScale();
                tk.setScale(k0 * 0.2);
                tk.setOpacity(0);
                tk.runAction(cc.sequence(cc.delayTime(dt + 0.3),
                    cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.2, k0 * 1.25).easing(cc.easeBackOut())), cc.scaleTo(0.1, k0)));
            }
            if (today) {
                cur = p.abs(cx, cy);
                // o hom nay: sang nhip (ban sao cong sang cua chinh o) + vet sang quet + xu thuong lap lanh / nhun
                var gk = (i === 7) ? 'pkf_pop_dl_tile7' : 'pkf_pop_dl_today';
                var gq = (i === 7) ? PC.dl_tile7 : [cx + (PC.dl_today[0] - DL.x[2]), PC.dl_today[1]];
                var gl = glowCopy(cell, gk, gq[0] - cx, gq[1] - cy, 1, 0, 110, 0.7, dt + 0.35);
                if (i !== 7) gl.setScaleX(tile.getScaleX());
                sweepLoop(cell, 0, 0, (i === 7) ? DL.w7 : DL.w[i - 1], (i === 7) ? DL.h7 : DL.tileH, 3, dt + 0.5, 2.4);
                if (can) {
                    breathe(art, 1.07, 0.5, dt + 0.4);
                    V.fx.twinkle(cell, art.getPositionX(), art.getPositionY(), 54, 34, 3, 0.35, 0, 0.45, dt + 0.4, GOLD);
                }
            }
        }
        if (!can) {
            // DA NHAN: dong chu dem nguoc toi ngay sau + nut CLAIMED toi (bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var line = dlLine(p, 'CLAIMED TODAY - DAY ' + nx + ' (+' + R[nx - 1] + ') IN 00:00:00');
            var tick = function () {
                if (p.isClosed()) return;
                var u = untilMidnight();
                line.setString('CLAIMED TODAY - DAY ' + nx + ' (+' + R[nx - 1] + ') IN ' + u.txt);
                if (u.s <= 0 || CardProfile.canCheckin()) {
                    p.close2();
                    if (self._syncDaily) self._syncDaily();
                    self._dailyPopup();
                }
            };
            tick();
            line.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
            popIn(pbtn(p, 'dark', 'CLAIMED', DL.mid, DL.claim[1], DL.claim[2], function () { p.close2(); },
                       { size: 26, vh: DL.claim[3] }), 0.55);
            return;
        }
        var ln = dlLine(p, 'COME BACK EVERY DAY - DAY ' + streak + ' GIVES +' + R[streak - 1]);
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
        p._claim = function () { p.close2(); done(1); };
        var bc = pbtn(p, 'green_l', 'CLAIM', DL.claim[0], DL.claim[1], DL.claim[2], p._claim,
                      { size: DL.claimSize, vh: DL.claim[3] });
        var bv = pbtn(p, 'blue', 'x2 VIDEO', DL.vid[0], DL.vid[1], DL.vid[2], function () {
            p.close2();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: DL.vidSize, vh: DL.vid[3] });
        popIn(bc, 0.6);
        popIn(bv, 0.68);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- DAILY MISSIONS (pk_missions) ----------------------------------- */
    var MS = {
        // 3 hang co dinh (do tren tam ms_a / mockup pk_missions): tam y tung hang (manh ms_row), icon, ten (canh trai),
        // thanh 3 lop (tam + rong x cao vien NGOAI), so "x / y" (canh phai), xu, "+N" / "COINS" (2 dong, vang), nut
        rows: [311.6, 234.7, 158.0], rowX: 444.4,
        iconX: 196.8, iconY: [310.2, 233.5, 156.3],
        nameX: 241.3, nameDY: 15.4, nameSize: 17.8, nameW: 215,
        barX: 343.75, barDY: -10.1, barW: 206.0, barH: 22.0, barTX: 485.5, barTDY: -0.3, barSize: 16,
        // mo popup: thanh chay 0 -> tien do trong fillT s, hang dau tre fillD s, moi hang sau tre them fillStep s
        fillT: 0.75, fillD: 0.45, fillStep: 0.14, rowT0: 0.12, rowStep: 0.1,
        coinX: 536.2, coinDY: -0.8, amtX: 585.5, amtDY: 7.6, amtSize: 19, coinsDY: -9.4, coinsSize: 16.3, amtMax: 60,
        claimX: 675.6, claimDY: -0.3, claimW: 107.1, claimH: 38.2, claimSize: 19.8, doneX: 676.2, doneDY: -2.0,
        sub: [444.4, 366.6], subSize: 17.1, subW: 480,
        close: [442.7, 93.2, 191.0, 45.1], closeSize: 24
    };
    var MS_ICON = { win: 'pkf_pop_ms_i_win', hand: 'pkf_pop_ms_i_hand', games: 'pkf_pop_ms_i_hand', video: 'pkf_pop_ms_i_video' };
    var MS_DONE_TXT = gc(165), MS_OFF_TXT = gc(150);

    /**
     * Thanh tien do CHUAN 3 LOP (cung tam): ranh toi < ruot xanh (cc.ProgressTimer kieu THANH - giua chung la mat cat
     * doc thang) < vien vang RONG ruot de len tren che mep ranh / ruot. Tra ProgressTimer.
     */
    function msBar(parent, x, y) {
        put(parent, 'pkf_pop_ms_track', x, y, 0);
        put(parent, 'pkf_pop_ms_rim', x, y, 2);
        var pt = new cc.ProgressTimer(TonkUi.sprite('pkf_pop_ms_fill'));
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
        if (!popOk('pkf_pop_ms_row') || !V.IMG.pkf_pop_ms_fill) return this._super();
        var p = pop(this, PG.miss, { onClose: function () { self._missPop = null; self._sync(); } });
        this._missPop = p;
        var sub = p.txt('', MS.subSize, MS.sub[0], MS.sub[1], GSTY(MS.subSize), 4);
        fitW(sub, 'REWARD GOES TO THIS GAME - NEW MISSIONS EVERY DAY', MS.subSize, MS.subW, 0.7);
        popIn(sub, 0.05, 0.9);
        var list = CardProfile.missions();
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = MS.rows[idx];
                // ca hang (nen + icon + ten + thanh + xu) la MOT cum -> hien lan luot
                var g = p.grp(MS.rowX, ry, 2);
                g.put('pkf_pop_ms_row', MS.rowX, ry, 0);
                g.put(MS_ICON[q.kind] || 'pkf_pop_ms_i_hand', MS.iconX, MS.iconY[idx], 3);
                var nm = g.txt('', MS.nameSize, MS.nameX, ry + MS.nameDY, { black: true, color: WHITE, ax: 0, shadowColor: INK_SH }, 4);
                fitW(nm, TgLobby.missionText(q), MS.nameSize, MS.nameW, 0.7);
                if (q.claimed) nm.setColor(MS_DONE_TXT);
                popIn(g, MS.rowT0 + idx * MS.rowStep, 0.85);
                var row = new cc.Node();
                g.addChild(row, 3);
                var L = function (x, y) { return cc.p(x - MS.rowX, y - ry); };
                // anim = lan MO popup: thanh chay 0 -> tien do, hang sau tre hon; so "x / y" dem theo thanh (nay nhe).
                // Dung lai sau CLAIM = trang thai cuoi.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = L(MS.barX, ry + MS.barDY), tq = L(MS.barTX, ry + MS.barDY + MS.barTDY);
                    var pt = msBar(row, bq.x, bq.y);
                    var lw = txt(row, '', MS.barSize, tq.x, tq.y, { black: true, color: WHITE, ax: 1, shadowColor: INK_SH }, 3);
                    var show = function (n) { lw.setString(n + ' / ' + q.need); };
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
                                lw.stopAllActions();
                                lw.setScale(1);
                                lw.runAction(cc.sequence(cc.scaleTo(0.07, 1.2), cc.scaleTo(0.13, 1)));
                            }
                            if (n >= got) pt.unschedule(tick);
                        };
                        // lich dat tren chinh ProgressTimer -> CLAIM giua chung (removeAllChildren) huy luon
                        pt.schedule(tick, 0);
                        pt.runAction(cc.sequence(cc.delayTime(MS.fillD + idx * MS.fillStep),
                                                 cc.progressFromTo(MS.fillT, 0, pct).easing(cc.easeSineOut())));
                    }
                    var cq = L(MS.coinX, ry + MS.coinDY);
                    var cn = put(row, 'pkf_pop_ms_coin', cq.x, cq.y, 2);
                    // "+N" tren / "COINS" duoi, vang (mockup)
                    var aq = L(MS.amtX, ry + MS.amtDY), sq = L(MS.amtX, ry + MS.coinsDY);
                    var am = txt(row, '', MS.amtSize, aq.x, aq.y, GSTY(MS.amtSize), 3);
                    fitW(am, '+' + q.reward, MS.amtSize, MS.amtMax, 0.7);
                    txt(row, 'COINS', MS.coinsSize, sq.x, sq.y, GSTY(MS.coinsSize), 3);
                    if (q.claimed) {
                        var dq = L(MS.doneX, ry + MS.doneDY);
                        var tk = put(row, 'pkf_pop_ms_done', dq.x, dq.y, 3);
                        var s0 = tk.getScale();
                        tk.setScale(s0 * 0.2);
                        tk.setOpacity(0);
                        tk.runAction(cc.sequence(cc.delayTime(anim ? MS.rowT0 + idx * MS.rowStep + 0.3 : 0),
                            cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut())), cc.scaleTo(0.1, s0)));
                    } else if (got >= need) {
                        V.fx.twinkle(row, cq.x, cq.y, 26, 22, 4, 0.5, 0, 0.35, 0.8, GOLD);
                    }
                    return cn;
                };
                build(true);
                if (q.claimed) return;
                var on = q.got >= q.need;
                var claim = function () {
                    if (q.claimed) return;
                    var got = CardProfile.missionClaim(idx);
                    if (!got) { self.toast('NOT DONE YET'); return; }
                    self.toast('+' + got + ' COINS');
                    b.removeFromParent(true);
                    nm.setColor(MS_DONE_TXT);
                    var a = p.abs(MS.claimX, ry);
                    build(false);
                    self._flyCoins(a.x, a.y, Math.min(10, 4 + Math.round(got / 40)), function () { self._sync(); });
                };
                // nut kit: xanh (nhan duoc) / toi chu xam (chua xong) - dung co vien mockup
                var b = pbtn(p, on ? 'green' : 'dark', 'CLAIM', MS.claimX, ry + MS.claimDY, MS.claimW, claim,
                             { size: MS.claimSize, vh: MS.claimH, color: on ? WHITE : MS_OFF_TXT, z: 5 });
                b._pkClaim = claim;
                popIn(b, MS.rowT0 + idx * MS.rowStep + 0.1, 0.7);
                if (on) breathe(b.vis, 1.05, 0.5, 0.9 + idx * 0.1);
            })(list[i], i);
        }
        popIn(pbtn(p, 'dark', 'CLOSE', MS.close[0], MS.close[1], MS.close[2], function () { p.close2(); },
                   { size: MS.closeSize, vh: MS.close[3] }), 0.5);
    };

    /* ---- BANKRUPT SUPPORT (pk_bankrupt) --------------------------------- */
    var BK = {
        // do tren pk_bankrupt: chu OUT OF COINS? tren vien ngoc (manh bk_pill), +300 vang de len mat va li
        head: [444.4, 332.5], headSize: 29.3, headW: 250,
        amt: [434.0, 203.1], amtSize: 45,
        line: [441.8, 168.1], lineSize: 17.8, lineW: 380,
        claim: [343.5, 130.2, 176.5, 46.3], claimSize: 25.4, vid: [535.3, 130.2, 186.3, 45.1], vidSize: 21.8
    };

    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        if (!popOk('pkf_pop_bk_case')) return this._super();
        var p = pop(this, PG.bk, { onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        var hg = p.grp(BK.head[0], BK.head[1], 4);
        if (PC.bk_pill) hg.put('pkf_pop_bk_pill', PC.bk_pill[0], PC.bk_pill[1], 0);
        var hd = hg.txt('', BK.headSize, BK.head[0], BK.head[1], { black: true, color: WHITE, shadowColor: INK_SH, shDY: 2 }, 4);
        fitW(hd, 'OUT OF COINS?', BK.headSize, BK.headW, 0.7);
        popIn(hg, 0.1, 0.5);
        // va li: tia sang xoay sau (luc bao + vang) + bung vao + lap lanh tren dong xu
        var cq = p.at(PC.bk_case[0], PC.bk_case[1]);
        var bu = V.fx.burst(p.box, cq.x, cq.y + 6, 1, 1.6, 0.25, cc.color(190, 255, 120));
        bu.runAction(cc.fadeTo(0.6, 200));
        popIn(p.put('pkf_pop_bk_case', PC.bk_case[0], PC.bk_case[1], 2), 0.18, 0.5);
        V.fx.twinkle(p.box, cq.x, cq.y - 10, 260, 90, 3, 0.3, 0, 0.5, 0.6, GOLD);
        var am = p.txt('+0', BK.amtSize, BK.amt[0], BK.amt[1],
                       { black: true, color: GOLD, outline: GOLD_OUT, outlineW: 2.6, shadowColor: GOLD_SH, shDY: 3 }, 5);
        V.countUp(am, 0, TgKit.SUPPORT_COINS, 0.7, function (v) { return '+' + commas(v); }, 0.45);
        var ln = p.txt('', BK.lineSize, BK.line[0], BK.line[1], GSTY(BK.lineSize), 4);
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
        var bc = pbtn(p, 'green_l', 'CLAIM', BK.claim[0], BK.claim[1], BK.claim[2], function () { p.close2(); done(1); },
                      { size: BK.claimSize, vh: BK.claim[3] });
        var bv = pbtn(p, 'blue', 'x2 VIDEO', BK.vid[0], BK.vid[1], BK.vid[2], function () {
            p.close2();
            CardAds.reward('card_support_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: BK.vidSize, vh: BK.vid[3] });
        popIn(bc, 0.55);
        popIn(bv, 0.63);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- NOT ENOUGH COINS (10/11) --------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay (cung bo cuc Hearts). Khung = BANKRUPT SUPPORT (PG.bk), va li RONG ben trai quang VANG
     * (pkf_ne_case), hai dong TABLE NEEDS / YOU HAVE (so dem len: can = vang, co = DO), dong goi y (o.line | het duong:
     * o.waitLine() dem nguoc toi qua moi) + 1-2 nut o.acts. Bam nut: dong popup TRUOC roi act.run(x, y) - video thi xu bay
     * tu nut. Daily / ho tro chi mo qua nut, khong tu bat nua.
     */
    // 10/11 (anh: "ghep popup phai that khop voi demo, text va icon trong button can chinh giua"): so do tren demo Codex
    // gen/ne_demo/demo_poker.png (match_demo.py khop mau tung manh + ink_cmp / cmp_sheet chong 50%). Va li demo TO hon (x1,15)
    // quang VANG CAM om sat vien (khong tia xanh): Codex ve lai ui/case.webp cung dang / cung cho, chi doi quang xanh -> vang
    // = ui/case_gold.webp (case.webp quang xanh van dung cho OUT OF COINS trong ban - tia + sao xanh). ty / tx = lech chu trong
    // nut theo loai (do btn_center.py; ty tinh theo du CUC BO cua nut - pbtn co ca nut).
    // Nut video: huy hieu VE SAN trong btn_blue lech cao ~1,5 du so voi tam mat nut va dinh sat dau phai (nut dung mot minh thi
    // khe chu - huy hieu toang hoac) -> Codex ve lai btn_blue BO huy hieu (ui/btn_vplain.webp, cung vien / bong) + huy hieu RIENG
    // (ui/vbadge.webp): CUM [chu][khe][huy hieu] can giua mat nut ca ngang lan doc (nhu nut video Spades). vb (du CUC BO cua
    // nut): k = du / px anh huy hieu, pad = le trong suot anh (px), gap = khe chu - huy hieu, rim = le toi thieu hai dau, tx / ty
    // = lech cum / huy hieu.
    V.add({
        pkf_ne_case: { f: 'ui/case_gold.webp', w: 448, h: 260 },
        pkf_ui_btn_vplain: { f: 'ui/btn_vplain.webp', w: 376, h: 110, ins: [56, 0, 56, 0], m: [3, 3, 3, 8] },
        pkf_ui_vbadge: { f: 'ui/vbadge.webp', w: 118, h: 77 }
    });
    var NE = {
        art: [328.1, 260.4], artW: 177, glowDY: 3, glowW: 176, glowH: 162, glowA: [230, 185], glowC: [255, 180, 22],
        r1: 302.0, r2: 250.6, labX: 530.0, labSize: 17, labW: 112, coinX: 548.0, coin: 26, valX: 564.0, valSize: 30,
        line: [442.1, 186.6], lineSize: 18.9, lineW: 400,
        one: [441.8, 130.2, 230, 46.3], oneV: [441.8, 130.2, 230, 48.3], two: [[343.5, 129.9, 176.5, 46.3], [536.5, 129.6, 186.3, 48.3]],
        size: { green_l: 17.5, dark: 22, blue: 21 },
        ty: { green_l: 0.1, dark: -2.1, blue: -1.1 }, tx: { green_l: 0.2, dark: 0.5, blue: 0 },
        vb: { k: 0.32, pad: 3, gap: 5, rim: 20, tx: -0.8, ty: -1.15 }
    };
    /** Nut video NE: mat xanh TRON + huy hieu rieng, CUM [chu][khe][huy hieu] giua mat nut (chu dai thi thu cho vua). */
    function neVideo(bt) {
        if (!V.hasFile(V.IMG.pkf_ui_btn_vplain.f) || !V.hasFile(V.IMG.pkf_ui_vbadge.f)) return;
        var vb = NE.vb, lb = bt.lb, w = bt.getContentSize().width, a = V.IMG.pkf_ui_vbadge;
        bt.setKey('pkf_ui_btn_vplain');
        var bd = V.img('pkf_ui_vbadge');
        bd.setScale(vb.k);
        bt.vis.addChild(bd, 2);
        bt.icon = bd;
        var bw = (a.w - 2 * vb.pad) * vb.k;
        lb.setScale(1);
        var tw = lb.getContentSize().width, room = w - 2 * vb.rim - bw - vb.gap;
        if (tw > room) { lb.setScale(room / tw); tw = room; }
        var x0 = -(tw + vb.gap + bw) / 2 + vb.tx;
        lb.setPositionX(x0 + tw / 2);
        bd.setPosition(x0 + tw + vb.gap + bw / 2, vb.ty);
    }
    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var g = {};
        for (k in PG.bk) g[k] = PG.bk[k];
        g.title = 'NOT ENOUGH COINS';
        var p = pop(this, g, { onClose: function () { self._nePop = null; } });
        this._nePop = p;
        // va li rong: quang vang om vien (ve san trong anh) + vang am MEM toa rong sau va li (demo; orb bau duc glowW x glowH
        // du, tron thuong) sang len roi tho nhe + bung vao
        if (popOk('pkf_ne_case')) {
            var cq = p.at(NE.art[0], NE.art[1]);
            var gl = V.img('pkf_fx_orb');
            gl.setColor(cc.color(NE.glowC[0], NE.glowC[1], NE.glowC[2]));
            gl.setPosition(cq.x, cq.y + NE.glowDY);
            gl.setScaleX(gl.getScaleX() * NE.glowW / (V.IMG.pkf_fx_orb.w * PX));
            gl.setScaleY(gl.getScaleY() * NE.glowH / (V.IMG.pkf_fx_orb.h * PX));
            gl.setOpacity(0);
            p.box.addChild(gl, 1);
            gl.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeTo(0.4, NE.glowA[0]), cc.callFunc(function () {
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.1, NE.glowA[1]).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(1.1, NE.glowA[0]).easing(cc.easeSineInOut()))));
            })));
            var art = p.put('pkf_ne_case', NE.art[0], NE.art[1], 2);
            art.setScale(NE.artW / art.getContentSize().width);
            popIn(art, 0.12, 0.45);
        }
        // hai dong so: nhan (phai) | dong xu | so (trai) - so dem len, can = vang, co = do
        var rows = [['TABLE NEEDS', o.need, false], ['YOU HAVE', o.have, true]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, gr = p.grp(NE.labX, ry, 4);
            var lb = gr.txt('', NE.labSize, NE.labX, ry, { color: WHITE, shadowColor: INK_SH }, 4);
            lb.setAnchorPoint(1, 0.5);
            fitW(lb, rows[k][0], NE.labSize, NE.labW, 0.7);
            var cn = gr.put('pkf_pop_ms_coin', NE.coinX, ry, 3);
            cn.setScale(NE.coin / cn.getContentSize().width);
            var vs = rows[k][2] ? { black: true, color: NE_RED, outline: cc.color(70, 8, 8), outlineW: 1.6, shadowColor: GOLD_SH, shDY: 1.5 }
                                : GSTY(NE.valSize);
            var vl = gr.txt('0', NE.valSize, NE.valX, ry, vs, 4);
            vl.setAnchorPoint(0, 0.5);
            popIn(gr, 0.22 + 0.12 * k, 0.6);
            V.countUp(vl, 0, rows[k][1], 0.5, commas, 0.4 + 0.12 * k);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.lineSize, NE.line[0], NE.line[1], GSTY(NE.lineSize), 4);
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
        // nut: nut dau (khong phai video) = green_l tho; nut thu hai / CLOSE = dark; video = 'blue' -> mat tron + huy hieu rieng
        var acts = o.acts.slice(0, 2), big = false;
        for (k = 0; k < acts.length; k++) {
            (function (a, B, d) {
                var kind = a.ad ? 'blue' : (a.id === 'wait' || big) ? 'dark' : 'green_l';
                if (kind === 'green_l') big = true;
                var at = p.abs(B[0], B[1]);
                var cb = function () { p.close2(); a.run(at.x, at.y); };
                var bt = pbtn(p, kind, a.label, B[0], B[1], B[2], cb,
                              { size: NE.size[kind], vh: B[3], ty: NE.ty[kind], tx: NE.tx[kind] });
                if (kind === 'blue') neVideo(bt);
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                popIn(bt, d);
                if (kind === 'green_l' && bt.vis) breathe(bt.vis, 1.04, 0.55, 1.0);
            })(acts[k], acts.length === 1 ? (acts[k].ad ? NE.oneV : NE.one) : NE.two[k], 0.6 + 0.08 * k);
        }
    };

    /* ---- PROFILES (pk_profiles) ----------------------------------------- */
    var PF = {
        // do tren pk_profiles + tam pf_a: tam vong ngoc (anh dai dien = long vong), YOU, so xu trong vien, 4 hang so lieu
        av: [368.9, 348.7, 94], you: [479.7, 372.1], youSize: 31,
        num: [543.4, 326.7], numSize: 25.6, numMax: 100,
        labX: [323.5], valX: 631.5, rows: [269.6, 231.4, 195.0, 158.2], labSize: 20.8, labW: 190, valSize: 23, valMax: 110,
        close: [443.3, 101.6, 199.1, 50.3], closeSize: 26, rowT0: 0.3, rowStep: 0.1
    };

    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        if (!popOk('pkf_pop_pf_stats')) return this._super();
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var p = pop(this, PG.prof, { onClose: function () { self._sheet = null; } });
        // `_sheet` = co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close2(); } };
        // avatar + vong vang: vong SANG nhip (ban sao cong sang) + sao bung
        var ring = p.grp(PF.av[0], PF.av[1], 2);
        var av = TonkUi.icon('avatar_me', PF.av[2], PF.av[2]);
        ring.addChild(av, 1);
        var rk = ring.put('pkf_pop_pf_ring', PC.pf_ring[0], PC.pf_ring[1], 2);
        glowCopy(ring, 'pkf_pop_pf_ring', rk.getPositionX(), rk.getPositionY(), 3, 40, 200, 0.6, 0.4);
        popIn(ring, 0.08, 0.5);
        V.fx.stars(p.box, ring.getPositionX(), ring.getPositionY(), 6, 7, 70, 0.3, 0.45, GREEN);
        var you = p.txt('YOU', PF.youSize, PF.you[0], PF.you[1], { black: true, color: WHITE, shadowColor: INK_SH, shDY: 2 }, 4);
        popIn(you, 0.16, 0.6);
        var pill = p.grp(PC.pf_pill[0], PC.pf_pill[1], 2);
        pill.put('pkf_pop_pf_pill', PC.pf_pill[0], PC.pf_pill[1], 0);
        var num = pill.txt('0', PF.numSize, PF.num[0], PF.num[1], { black: true, color: WHITE, shadowColor: INK_SH }, 4);
        var coins = CardProfile.coins();
        fitW(num, commas(coins), PF.numSize, PF.numMax, 0.6);
        V.countUp(num, 0, coins, 0.8, function (v) { return commas(v); }, 0.3);
        popIn(pill, 0.2, 0.7);
        var st = p.grp(PC.pf_stats[0], PC.pf_stats[1], 1);
        st.put('pkf_pop_pf_stats', PC.pf_stats[0], PC.pf_stats[1], 0);
        popIn(st, 0.22, 0.9);
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var dt = PF.rowT0 + i * PF.rowStep;
            var lb = p.txt('', PF.labSize, PF.labX[0], PF.rows[i], { black: true, color: GOLD, ax: 0, shadowColor: GOLD_SH }, 4);
            fitW(lb, '' + rows[i][0], PF.labSize, PF.labW, 0.7);
            lb.setOpacity(0);
            lb.runAction(cc.sequence(cc.delayTime(dt), cc.fadeIn(0.2)));
            var raw = '' + rows[i][1];
            var vl = p.txt('', PF.valSize, PF.valX, PF.rows[i], { black: true, color: WHITE, ax: 1, shadowColor: INK_SH }, 4);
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
                   { size: PF.closeSize, vh: PF.close[3] }), 0.55);
    };

    /* ---- GAME RULES (pk_rules) - dung chung SANH + BAN --------------------- *
     * Noi dung = trang luat THAT (PokerTable.RULES_PAGES: head / blocks / tail), hinh theo mockup trang 2: dong muc to
     * trang (3. HAND RANKS) + doan chu trang, hang = khung luc bao vien vang mong (9-slice) + nhan trang (2 dong khi dai)
     * + la bai that (bo bai FINAL TABLE) + ghi chu. Luat 18: CHI nut X dong; cum "< n / m >" GIUA day khung. Vuot ngang
     * = lat.
     */
    var RU = {
        // do tren pk_rules (trang 2) + tam ru_a: dong muc VANG to, doan chu trang, 2 cot x 4 hang khung luc bao vien vang
        head: 378.8, headSize: 35.5, top: 398.3, bot: 103.0,   // than trang (du) - cao hon thi thu nho ca than
        cols: [[112.3, 441.6], [449.7, 787.0]], full: [112.3, 787.0],
        rowH: 51.5, rowGap: 5.6, labL: 20.2, labSize: 15.8, labLH: 16.3, labW: 82, cardX: 105.3, cardK: 0.40, cardStep: 30.1,
        // vach vang dung: sau la cuoi >= divGap, khong lui qua noteZone tinh tu mep phai khung; ghi chu giua vach..mep
        noteSize: 13.7, noteLH: 16, noteZone: 93.8, divGap: 12.7, notePad: 4,
        paraSize: 16.4, paraLH: 19, headGap: -2.2, blockGap: 15.4, fullW: 700,
        prev: [-75.2, 77.0], next: [73.5, 77.0], page: [0, 77.0], pageSize: 25.5,
        mrg: 2.6                                      // anh khung 9-slice = khung nhin thay + mrg (quang + dem)
    };
    var RU_BODY = WHITE, RU_NOTE = gc(240);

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

    /**
     * Tach chuoi thanh 2 dong CAN NHAU (dong dai nhat ngan nhat; mockup: "three of / a rank", "a triple + / a pair"):
     * khong de dong 2 bat dau bang dau '+' / ','.
     */
    function split2bal(parent, s, size, o) {
        var ws = ('' + s).split(' '), best = null, i;
        var probe = V.text('', size, o);
        parent.addChild(probe);
        var wd = function (t) { probe.setString(t); return probe.getContentSize().width; };
        for (i = 1; i < ws.length; i++) {
            if (/^[+,]/.test(ws[i])) continue;
            var a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), m = Math.max(wd(a), wd(b));
            if (!best || m < best.m) best = { m: m, a: a, b: b };
        }
        probe.removeFromParent(true);
        return best ? [best.a, best.b] : [s];
    }

    /** Khung hang 9-slice: hop NHIN THAY w x h tam (x, y). */
    function ruFrame(parent, x, y, w, h, z) {
        var f = V.slice9('pkf_pop_ru_frame', w + RU.mrg, h + RU.mrg);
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
     * Xep MOT cot (items cua RULES_PAGES) tu tren xuong vao `body` (toa do du mockup qua p.at). x0..x1 = bien cot (du).
     * `two` = cot hep (hai cot). Tra y day (du) - de do chieu cao.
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
                y -= prev ? 8 : 0;
                var hq = A(cx, y - RU.headSize * 0.55);
                var ht = txt(body, it.h, RU.headSize, hq.x, hq.y, GSTY(RU.headSize), 4);
                add(ht, dt);
                y -= RU.headSize * 1.1 + RU.headGap;
                prev = 'h';
            } else if (it.t !== undefined) {
                y -= prev && prev !== 'h' ? 5 : 0;
                var ls = ruLines(body, it.t, RU.paraSize, Math.min(w, RU.fullW), { bold: true });
                for (j = 0; j < ls.length; j++) {
                    var tq = A(cx, y - RU.paraLH * (j + 0.5));
                    add(txt(body, ls[j], RU.paraSize, tq.x, tq.y, { bold: true, color: RU_BODY, shadowColor: INK_SH }, 4), dt);
                }
                y -= ls.length * RU.paraLH;
                prev = 't';
            } else if (it.cards) {
                // hang bai: khung + NHAN trang (2 dong khi dai) + la that + ghi chu ben phai
                y -= prev === 'row' ? RU.rowGap : (prev ? 9 : 0);
                var rh = RU.rowH, ry = y - rh / 2;
                var g = new cc.Node();
                g.setCascadeOpacityEnabled(true);
                var gq = A(cx, ry);
                g.setPosition(gq.x, gq.y);
                body.addChild(g, 3);
                add(g, dt);
                ruFrame(g, 0, 0, w, rh, 0);
                var lx = x0 + RU.labL - cx;
                var lbW = two ? RU.labW : RU.labW + 20;
                // cot hep (mockup): nhan nhieu tu = TU DAU / phan con lai (TWO / PAIR, FOUR / OF A KIND); cot rong: xuong
                // dong theo be ngang
                var lws = ('' + it.lab).split(' '), lls;
                if (two && lws.length >= 2) lls = [lws[0], lws.slice(1).join(' ')];
                else {
                    lls = ruLines(g, it.lab, RU.labSize, lbW, { black: true });
                    if (lls.length > 2) lls = [lls[0], lls.slice(1).join(' ')];
                }
                for (j = 0; j < lls.length; j++) {
                    var lt = txt(g, lls[j], RU.labSize, lx, (lls.length - 1) * RU.labLH / 2 - j * RU.labLH,
                                 { black: true, color: WHITE, ax: 0, shadowColor: INK_SH }, 4);
                    fitW(lt, lls[j], RU.labSize, lbW + 10, 0.7);
                }
                var cw = CardSprite.W * RU.cardK;
                var c0 = x0 + RU.cardX - cx + cw / 2;
                var cardsW = ruCards(g, it.cards, c0, RU.cardStep, 0, RU.cardK, 3);
                if (it.note) {
                    // vach vang (manh ru_div) + ghi chu (1-2 dong) giua vach va mep phai khung
                    var fr = x1 - cx, cr = c0 - cw / 2 + cardsW;
                    var dvx = Math.max(cr + RU.divGap, fr - RU.noteZone), nw = fr - dvx - 2 * RU.notePad;
                    put(g, 'pkf_pop_ru_div', dvx, 0, 4);
                    var nls = ruLines(g, it.note, RU.noteSize, nw, { bold: true });
                    if (nls.length > 1) nls = split2bal(g, it.note, RU.noteSize, { bold: true });
                    for (j = 0; j < nls.length; j++) {
                        var nt = txt(g, nls[j], RU.noteSize, (dvx + fr) / 2, (nls.length - 1) * RU.noteLH / 2 - j * RU.noteLH,
                                     { bold: true, color: RU_NOTE, shadowColor: INK_SH }, 4);
                        fitW(nt, nls[j], RU.noteSize, nw, 0.6);
                    }
                }
                y -= rh;
                prev = 'row';
            }
        }
        return y;
    }

    /** Ke mot trang vao `body` (toa do box). Tra chieu cao than (du) da dung. */
    function ruPage(p, body, pg) {
        var y = RU.top, F = RU.full, i;
        if (pg.head && pg.head.length) y = ruCol(p, body, pg.head, F[0], F[1], y, false) - ((pg.blocks && pg.blocks.length) ? RU.blockGap : 0);
        if (pg.blocks && pg.blocks.length) {
            var yb = y, ys = [];
            for (i = 0; i < pg.blocks.length && i < 2; i++) ys.push(ruCol(p, body, pg.blocks[i], RU.cols[i][0], RU.cols[i][1], yb, true));
            y = Math.min.apply(null, ys);
        }
        if (pg.tail && pg.tail.length) y = ruCol(p, body, pg.tail, F[0], F[1], y - 6, false);
        return { h: RU.top - y };
    }

    /**
     * Bang luat FINAL TABLE - SANH (PokerLobby._openRules) va BAN (layer co .rulesPages). Dat `layer._pkRules` = p
     * (p.turn(d) lat trang). Chi nut X; vuot ngang / < > = lat (vong tron).
     */
    V.openRules = function (layer) {
        if (!layer || (layer._pkRules && !layer._pkRules.isClosed())) return null;
        var src = layer.rulesPages ||
                  (layer.cfg && layer.cfg.rulesPages ? layer.cfg.rulesPages() : null) ||
                  (typeof PokerTable !== 'undefined' ? PokerTable.RULES_PAGES : null);
        if (!src || !src.length) return null;
        // trang co CA bang 2 cot LAN doan duoi: doan duoi sang trang rieng ngay sau (trang bang giu dung co mockup,
        // khong thu nho ca than); noi dung y nguyen RULES_PAGES
        var pages = [], si;
        for (si = 0; si < src.length; si++) {
            var sp = src[si];
            if (sp.blocks && sp.blocks.length && sp.tail && sp.tail.length) {
                pages.push({ title: sp.title, head: sp.head, blocks: sp.blocks });
                pages.push({ title: sp.title, head: sp.tail });
            } else pages.push(sp);
        }
        if (!popOk('pkf_pop_ru_frame')) {
            // bo manh / khung popup chua co (ban CDN dang doi): bang luat chung cua TgKit
            layer.rulesPages = src;
            return TgKit.table._tgRulesPages.call(layer);
        }
        var page = 0, body = null, p, render;
        var turn = function (d) {
            page = (page + d + pages.length) % pages.length;
            render(d);
        };
        p = pop(layer, PG.rules, { onClose: function () { layer._pkRules = null; } });
        layer._pkRules = p;
        p.turn = function (d) { turn(d); };
        // cum "< n / m >" GIUA day khung (luat 18), khoang cach nut nhu mockup
        var cx = PG.rules.c[0];
        var lbPage = p.txt('', RU.pageSize, cx + RU.page[0], RU.page[1], { black: true, color: WHITE, shadowColor: INK_SH }, 5);
        pimg(p, 'pkf_pop_ru_prev', '', cx + RU.prev[0], RU.prev[1], function () { turn(-1); }, { z: 6 });
        pimg(p, 'pkf_pop_ru_next', '', cx + RU.next[0], RU.next[1], function () { turn(1); }, { z: 6 });
        // vuot ngang trong khung = lat trang (khong nuot cham: nut van nhan)
        var t0 = null;
        var sw = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) {
                if (TonkUi.gone(p.node)) { PokerFinal.unlisten(sw); return false; }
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
            lbPage.setString((page + 1) + ' / ' + pages.length);
            if (body) body.removeFromParent(true);
            body = new cc.Node();
            body.setCascadeOpacityEnabled(true);
            p.box.addChild(body, 3);
            var r = ruPage(p, body, pg);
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
            }
        };
        render(0);
        return p.node;
    };

    /** Xu bay FINAL TABLE (luat 20): dong xu Codex to, bung roi bay cong ve dong xu cua vi; vi nay + tieng xu moi lan cham. */
    V.lobby._flyCoins = function (fx, fy, n, onLand) {
        var self = this;
        V.flyCoins(this, fx, fy, n, this._coinXY, onLand, function () { V.bump(self._coinBump); });
    };
})();
