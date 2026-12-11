/**
 * Spades - SpadesReunionLobby.js - sanh + popup sanh + bang luat FAMILY REUNION (mockup sp0_lobby / sp_bubble /
 * sp_daily / sp_missions / sp_bankrupt / sp_profiles / sp_rules / sp_cheat, anh duyet 04/11/2026).
 * Port tu PusoyDosSkylineLobby.js (cung vo TgKit 4 ghe). Chi dung SpadesReunion.add / remap va dinh nghia ham tren
 * SpadesReunion; KHONG sua file dung chung. Viet ES5.
 *
 * Moi manh hinh la TAM TACH Codex tu mockup da duyet (spades-reskin-art/lob: mk_lob.py / mk_pop.py -> al.py ->
 * cut_*.py), cat o x1,8 px moi diem thiet ke (res/SpadesReunion/lobby, res/SpadesReunion/lobby/pop). Chu dong (so,
 * nhan, cau chao, luat) in bang SpadesReunion.text (Fredoka) - co chu + toa do do tren mockup (khung 889x500; mockup
 * 1536x864 = x1,728 px/diem). So / chu lay tu code that (SpadesLobby.setup, SpadesDefs, TgLobby, SpadesTable).
 *
 * `SpadesReunion.lobby` = bang ham GHI DE cho SpadesLobby (SpadesLobby.js tron vao TgLobby.extend). Moi toa do G.*
 * la TAM manh o khung 889 rong; man rong hon (20:9 = 1111) thi cot phai (vi, logo, PLAY, bang muc cuoc) dich theo
 * mep phai, NPC + nut back giu mep trai, thanh duoi gian ngang (9-slice) + 6 cua chia deu (vach ngan giua cac cua).
 */
(function () {
    var V = SpadesReunion, PX = V.PX;

    V.add({
        sdr_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        sdr_lb_back: { f: 'lobby/back.webp', w: 108, h: 107 },
        sdr_lb_wallet: { f: 'lobby/wallet.webp', w: 307, h: 92 },
        sdr_lb_logo: { f: 'lobby/logo.webp', w: 500, h: 243 },
        sdr_lb_play: { f: 'lobby/play.webp', w: 707, h: 218 },
        sdr_lb_panel: { f: 'lobby/panel.webp', w: 789, h: 189 },
        sdr_lb_fill: { f: 'lobby/fill.webp', w: 671, h: 52, ins: [26, 0, 26, 0] },
        sdr_lb_knob: { f: 'lobby/knob.webp', w: 77, h: 75 },
        sdr_lb_dot: { f: 'lobby/dot.webp', w: 33, h: 32 },
        sdr_lb_rail: { f: 'lobby/rail.webp', w: 1595, h: 206, ins: [120, 0, 120, 0] },
        sdr_lb_div: { f: 'lobby/div.webp', w: 18, h: 135 },
        sdr_lb_d_daily: { f: 'lobby/d_daily.webp', w: 155, h: 151 },
        sdr_lb_d_video: { f: 'lobby/d_video.webp', w: 160, h: 151 },
        sdr_lb_d_miss: { f: 'lobby/d_miss.webp', w: 160, h: 151 },
        sdr_lb_d_rules: { f: 'lobby/d_rules.webp', w: 164, h: 151 },
        sdr_lb_d_prof: { f: 'lobby/d_prof.webp', w: 162, h: 151 },
        sdr_lb_d_shop: { f: 'lobby/d_shop.webp', w: 162, h: 151 }
    });

    /* Toa do (tam manh, khung 889x500, y len) - lob/man.json. 05/11 NAVY & BRASS: mockup gen/sp3_lobby_b can ve toa do
     * sp0_lobby (lob/cut_navy.py); thanh duoi moi khong co vach chia giua cac cua (divX rong). */
    var G = {
        back: [42.25, 466.72], logo: [642.36, 429.11],
        wallet: [797.16, 473.09], wNum: [803.0, 471.6], wNumMax: 70, wSize: 23.5, wCoin: [738.4, 472.6],
        play: [636.28, 301.22], playHit: [636.3, 302.2, 376, 108],
        panel: [634.26, 192.71],
        // dong tren bang: "1 COIN PER POINT" giua nua trai | "2 vs 2 TEAMS - WIN AT 500 PTS" giua nua phai (vach giua)
        lab: [514.5, 220.3], chips: [722.8, 220.3], labSize: 15.3, chipsSize: 15.0, labMax: 150, chipsMax: 215,
        // ranh toi (px mockup 772..1396, hang 601..628): mep trai / phai (du), moc = TAM HAI DAU TRON (luat thanh keo)
        groove: [446.8, 190.7, 361.1, 16.2], stops: [454.9, 799.8],
        knobY: 190.4, dotY: 190.4,
        // 09/11 (anh: "Thanh progress vang o sanh chua khit voi slot ben duoi"): ruot vang (fill.webp, phan thay px 6..663 x
        // 6..46,5 = 22,5 du) CAO hon ranh (panel.webp: vanh ngoai px 52..713 x 80,5..116,5 = 20 du) va dau trai bat dau 447,7
        // trong khi dau tron ranh tu 444 -> lo vanh bac ben trai / duoi. Ruot thu DEU ca khoi (khong ep doc 9-slice - dau tron
        // giu ti le) cho phan thay TRUNG LONG TOI cua ranh (panel.webp px 57,5..707,5 x 83..114,5) - vanh bac lo DEU quanh
        // ruot vang y nhu quanh long toi: [trai, phai, tam y, cao] (du).
        fillBox: [447.0, 808.2, 190.35, 17.5], fillVis: [6, 6, 8, 5.5],
        numY: 167.2, numSize: 16.5,
        rail: [444.16, 58.45, 882.5],
        doors: [[96.35, 67.42], [236.11, 67.42], [372.69, 67.42], [511.00, 67.42], [648.73, 67.42], [789.35, 67.42]],
        labX: [96.4, 236.1, 372.7, 511.0, 648.7, 789.4], labY: 24.2, doorSize: 16.5, labW: [128, 120, 110, 110, 110, 110],
        divX: [], divY: 54.98
    };
    var W0 = 889;

    function commas(n) { return V.commas(n); }

    /** Sprite sdr_* dat tai (x, y), them vao `parent` o z. */
    function put(parent, key, x, y, z) {
        var s = V.img(key);
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** Chu (Fredoka Bold mac dinh) dat tai (x, y). */
    function txt(parent, s, size, x, y, o, z) {
        var t = V.text(s, size, o);
        t.setCascadeOpacityEnabled(true);
        t.setPosition(x, y);
        parent.addChild(t, z || 2);
        return t;
    }

    /** Doi chu + ha co cho vua `maxW`. */
    function fitW(t, s, size, maxW, min) {
        t.setString(s);
        t.setScale(1);
        var w = t.getContentSize().width;
        t.setScale(w > maxW ? Math.max(min || 0.6, maxW / w) : 1);
    }

    function has(k) { return !!V.IMG[k]; }

    var WHITE = cc.color(255, 255, 255), INK_SH = cc.color(8, 12, 30);
    // chu xanh than tren nen sang (mockup: ~0,28,148 o giua net)
    // 05/11 NAVY & BRASS: chu navy dem tren nen kem; chu nhan (ten game trong loi chao) = dong dam
    var NAVY = cc.color(20, 32, 70), BLUE = cc.color(160, 108, 24), INK = cc.color(10, 16, 38);
    // 10/11: do "thieu xu" - so YOU HAVE cua popup NOT ENOUGH COINS
    var NE_RED = cc.color(196, 30, 46);
    var NO_SH = { shadow: false };
    function navy(o) {
        var r = { color: NAVY, shadow: false };
        for (var k in (o || {})) r[k] = o[k];
        return r;
    }

    /* ======================================================================
     * SANH - ham ghi de cho SpadesLobby (tron vao TgLobby.extend o SpadesLobby.js)
     * ====================================================================== */
    V.lobby = {

        /**
         * 05/11 (anh duyet, nhu Tongits v9): KHOA CHAM LUC SANH BAY VAO thuc ra chua bao gio chay - TgLobby.ctor goi
         * `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao cay, roi CardLobby.onEnter ha `_busy` ngay. Nen luc vi / 6 cua
         * con dang bay vao (popup DAILY chua kip che o 0,75 s), cham vi / o tang hinh goc phai tren cua CardLobby / cua SHOP
         * la MO SHOP (o cham la hinh chu nhat CO DINH o cho cuoi, khong theo nut dang bay); cham bat dau luc khoa, nha sau
         * cung mo. Sua o theme: khoa RIENG cac o cham (`_sdEntering`, V.ENTER_LOCK giay SAU onEnter - khong dung `_busy` de
         * table-run / `_play` tu code van chay) + listener uu tien co dinh -1 GHI LAI cham bat dau luc dang khoa (CardLobby
         * nhan cham ca luc khoa roi xet o luc NHA). Khong sua CardLobby / TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._sdEntering = true;
            this._sdLockN = (this._sdLockN | 0) + 1;
            var my = this._sdLockN;
            this.scheduleOnce(function () { if (self._sdLockN === my) self._sdEntering = false; }, V.ENTER_LOCK);
            if (!this._sdDownL) {
                this._sdDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._sdDownLocked = !!(self._sdEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._sdDownL, -1);
            }
        },

        onExit: function () {
            if (this._sdDownL) { cc.eventManager.removeListener(this._sdDownL); this._sdDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            // 09/12 iOS ngang: le an toan hai ben S (SpadesReunion.safeX, Android = 0) - nut back / CHEAT lui vao S, cot phai
            // (vi, logo, PLAY, bang muc cuoc) lui them S; thanh duoi van gian kin man (L.dxFull), 6 cua chia trong [S, W - S]
            L.sx = V.safeX ? V.safeX() : 0;
            L.dxFull = this.W - W0;
            L.dx = L.dxFull - L.sx;        // man rong hon mockup: cot phai dich theo
            L.topH = 74;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /** Nen tiec gia dinh ngoai troi (tam tach, khong NPC, khong UI): phu kin man, can giua. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.sdr_lb_bg, bg = V.img('sdr_lb_bg');
            var k = Math.max(this.W / (a.w * PX), this.H / (a.h * PX));
            bg.setScale(PX * k);
            bg.setPosition(this.W / 2, this.H / 2);
            this.addChild(bg, 0);
            V.music('lobby');
        },

        _buildTopBar: function () {
            var self = this, L = this.L, dx = L.dx;
            // 11/12 (anh): app mot game iOS -> khong ve nut back, khong dang ky o cham (CardLobby._canLeave)
            var canLeave = this._canLeave();
            if (canLeave) {
                var back = put(this, 'sdr_lb_back', G.back[0] + L.sx, G.back[1], 2);
                back._sdFrom = 't';
            }
            if (canLeave && L.sx > 0) {
                // o cham back cua CardLobby._initInput la x 0..100 (mep man) -> nut da lui vao S: dang ky o cham rieng TRUOC
                var bw = V.IMG.sdr_lb_back.w * PX, bh = V.IMG.sdr_lb_back.h * PX;
                this._hits.push({ rect: cc.rect(G.back[0] + L.sx - bw / 2 - 8, G.back[1] - bh / 2 - 8, bw + 16, this.H - G.back[1] + bh / 2 + 8),
                                  cb: function () { self._exitPopup(); } });
            }
            var logo = put(this, 'sdr_lb_logo', G.logo[0] + dx, G.logo[1], 2);
            logo._sdFrom = 't';

            // Vi: pill xanh hoang gia vien vang (dong xu bich + nut +) + so co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._sdFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'sdr_lb_wallet', 0, 0, 0);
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
            this._sdCheat();
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.sdr_lb_wallet.w * PX, wh = V.IMG.sdr_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
        },

        /** Nut CHEAT (CardCheat.js chung moi game bai - chi app test, luat 21) ben phai nut back (mockup sp_cheat). */
        _sdCheat: function () {
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, G.back[0] + 80 + (this.L.sx || 0), G.back[1], 20) : null;
        },

        /** Xu bay ve vi = dong xu bich vang cua mockup (cung manh nut keo). */
        _coinSprite: function (sz) {
            var s = V.img('sdr_lb_knob');
            s.setScale(sz / V.IMG.sdr_lb_knob.w * 1.15);
            return s;
        },

        /** Back o sanh: hop LEAVE Reunion (SpadesReunion.askBox - cung hop trong ban), khong phai hop chung. */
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

        /** Bang muc cuoc: tam trang vien xanh, dong chu tren (muc dang chon | doi + muc diem) + thanh keo + so moc. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx;
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'sdr_lb_panel', G.panel[0] + dx, G.panel[1], 2);
            card._sdFrom = 'r';
            var lab = txt(this, '', G.labSize, G.lab[0] + dx, G.lab[1], navy(), 3);
            lab._sdFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', G.chipsSize, G.chips[0] + dx, G.chips[1], navy(), 3);
            ch._sdFrom = 'r';
            this._sdChips = ch;
            if (this.cfg.stake) this._buildStakeBar();
        },

        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx, st = this.cfg.stake, n = st.choices.length, k;
            // Moc CHIA DEU tren ranh, dau / cuoi = TAM HAI DAU TRON cua ranh (luat "thanh keo moc het 2 dau"): moc dau
            // dong xu che kin dau ranh + ruot an, moc cuoi ruot xanh phu KIN ranh. Cham trang + so dat theo moc.
            var x0 = G.stops[0] + dx, x1 = G.stops[1] + dx, xs = [];
            for (k = 0; k < n; k++) xs.push(x0 + (x1 - x0) * k / Math.max(1, n - 1));
            var gl = G.groove[0] + dx, cap = G.groove[3] / 2;
            // ruot thu deu fk lan: phan thay (bo le trong suot fillVis px) trung vanh ngoai ranh fillBox
            var fa0 = V.IMG.sdr_lb_fill, fv = G.fillVis, fb = G.fillBox;
            var fk = fb[3] / ((fa0.h - fv[1] - fv[3]) * PX), fpx = PX * fk;
            this._stBar = { xs: xs, n: n, fx: fb[0] + dx - fv[0] * fpx, gl: gl, gr: fb[1] + dx + fv[2] * fpx, cap: cap,
                            fpx: fpx };
            // ruot vang bong (Codex) 9-slice tu dau tron trai ranh toi qua tam dong xu
            var fs = V.slice9('sdr_lb_fill', 100, fa0.h * PX);
            fs.setScale(fs.getScale() * fk);
            fs.setAnchorPoint(0, 0.5);
            fs.setPosition(this._stBar.fx, fb[2] + (fv[1] - fv[3]) / 2 * fpx);
            fs._sdFrom = 'r';
            this.addChild(fs, 3);
            this._stFill = fs;
            this._stDots = [];
            for (k = 0; k < n; k++) {
                var d = put(this, 'sdr_lb_dot', xs[k], G.dotY, 4);
                d._sdFrom = 'r';
                this._stDots.push(d);
            }
            var knob = put(this, 'sdr_lb_knob', xs[0], G.knobY, 5);
            knob._sdFrom = 'r';
            this._stKnob = knob;
            this._stTicks = [];
            for (k = 0; k < n; k++) {
                var t = txt(this, '' + st.choices[k], G.numSize, xs[k], G.numY, navy(), 3);
                t._sdFrom = 'r';
                this._stTicks.push(t);
            }
            var pw = V.IMG.sdr_lb_panel.w * PX;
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
            // Ruot chay tu dau ranh toi QUA tam dong xu mot nua be cao ranh (khuat sau dong xu; moc cuoi = kin ranh);
            // moc dau AN ruot (khong ep be rong toi thieu 9-slice lo manh xanh sau dong xu).
            var fa = V.IMG.sdr_lb_fill;
            var w = Math.min(b.gr - b.fx, cx - b.fx + b.cap + 1);
            this._stFill.setVisible(i > 0);
            if (i > 0) this._stFill.setContentSize(cc.size(Math.max(2 * fa.ins[0] * b.fpx + 1, w) / b.fpx, fa.h));
            for (var k = 0; k < this._stDots.length; k++) this._stDots[k].setVisible(k !== i);
            if (this._stLab) fitW(this._stLab, this._stakeText(i), G.labSize, G.labMax, 0.7);
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx;
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._sdFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'sdr_lb_play', 0, 0, 0);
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
            // vet sang quet qua nut PLAY moi 3,4 s (nut chinh cua sanh "goi" bam). 06/11 (anh: "anh sang luot qua btn play
            // trong rat gia"): qua cau loe ra ngoai vien -> fx.shine (sang tren chinh mat nut, xien, mep mem) + sao loe goc
            // phai tren khi dai sang di qua
            var sw = new cc.Node();
            hold.addChild(sw, 2);
            var pw = TonkUi.IMG.sdr_lb_play.w * PX, ph = TonkUi.IMG.sdr_lb_play.h * PX;
            sw.runAction(cc.sequence(cc.delayTime(1.4), cc.callFunc(function () {
                sw.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                    V.fx.shine(sw, 'sdr_lb_play', 0, { glint: [pw * 0.36, ph * 0.27] });
                }), cc.delayTime(3.4))));
            })));
            this._hits.push({ rect: bt.rect, cb: function () { bt.bump(); self._play(L.resume); } });
        },

        /**
         * Thanh kinh xanh hoang gia vien trang (gian ngang o man rong) + 6 cua tron + 5 vach ngan: DAILY REWARDS /
         * FREE COINS xN / MISSIONS / GAME RULES / PROFILES / SHOP. Mockup KHONG co cham do: cua co viec (DAILY chua
         * nhan, MISSIONS co nhiem vu nhan duoc) thi icon NHUN nhe; DAILY nhan roi thi dau tich xanh (popup DAILY).
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            var rw = G.rail[2] + L.dxFull;
            var rail = V.slice9('sdr_lb_rail', rw, V.IMG.sdr_lb_rail.h * PX);
            rail.setPosition(W / 2, G.rail[1]);
            rail._sdFrom = 'b';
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
            // man rong: cua i dich them dx * i / 5 (cua dau giu mep trai, cua cuoi theo mep phai); vach giua hai cua
            // 09/12: cua dau lui vao S, cua cuoi theo mep phai - S (S = 0: y nhu cu)
            var sh = function (i) { return L.sx + (L.dx - L.sx) * i / 5; };
            for (i = 0; i < G.divX.length; i++) {
                var dv = put(this, 'sdr_lb_div', G.divX[i] + sh(i + 0.5), G.divY, 3);
                dv._sdFrom = 'b';
            }
            this._sdDoors = [];
            for (i = 0; i < 6; i++) {
                var x = G.doors[i][0] + sh(i);
                var y = G.doors[i][1];
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._sdFrom = 'b';
                this.addChild(hold, 3);
                var ico = new cc.Node();
                hold.addChild(ico, 0);
                var ic = put(ico, 'sdr_lb_d_' + keys[i], 0, 0, 0);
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
                    self._hits.push({ rect: cc.rect(d.cx - 64, 4, 128, d.cy + 40 - 4), cb: function () { d.bump(); cb(); } });
                })(d, cbs[i]);
                this._sdDoors.push(d);
            }
            this._btDaily = this._sdDoors[0];
            this._btVideo = this._sdDoors[1];
            this._btMiss = this._sdDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dau tich xanh cua popup DAILY (sdr_pop_dl_check, neu da cat)
            this._dailyTick = null;
            if (has('sdr_pop_dl_check')) {
                var tk = put(this._sdDoors[0].node, 'sdr_pop_dl_check', 26, 20, 4);
                tk.setScale(tk.getScale() * 0.55);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            if (this._sdChips && this.cfg.chips) fitW(this._sdChips, (this.cfg.chips() || []).join(' - '), G.chipsSize, G.chipsMax, 0.7);
        },

        /**
         * 09/11 (anh: "Khi xem video nhan free coin o sanh, thay co tootips nho cong coin bay giua man hinh, day la tooltips
         * cu, bo o game nay"): FREE COINS = y TgLobby._tapVideo NHUNG BO toast '+N COINS' giua man - chi con xu Codex to bay
         * tu cua FREE COINS ve vi (V.flyCoins, vi nay). Het luot / khong co video van bao chu nhu cu.
         */
        _tapVideo: function () {
            var self = this;
            var max = this._adMaxDay ? this._adMaxDay() : CardLobby.AD_MAX_DAY;
            if (this._adUsedToday() >= max) { this.toast('BACK TOMORROW'); return; }
            CardAds.reward('card_lobby', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); return; }
                CardProfile.addCoins(CardLobby.AD_REWARD);
                self._noteAdUsed();
                CardProfile.flush();
                var b = self._btVideo;
                self._flyCoins(b ? b.cx : self.W / 2, b ? b.cy : self.H / 2, 6, function () { self._sync(); });
            });
        },

        _syncDaily: function () {
            var D = this._sdDoors;
            if (!D) return;
            var can = CardProfile.canCheckin();
            D[0].setHot(can);
            if (this._dailyTick) this._dailyTick.setVisible(!can);
            var max = this._adMaxDay ? this._adMaxDay() : CardLobby.AD_MAX_DAY;
            var left = max - this._adUsedToday();
            fitW(D[1].lb, left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW', G.doorSize, G.labW[1], 0.7);
            D[1].icon.setColor(left > 0 ? cc.color(255, 255, 255) : cc.color(130, 130, 130));
            D[2].setHot(CardProfile.missionsClaimable() > 0);
        },

        /**
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_sdFrom` (t / b / l / r) bay tu phia do vao.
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
                        if (self._sdEntering || self._sdDownLocked) { self._sdDownLocked = false; return; }
                        V.snd('click');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._sdFrom;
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

    /* ---- NPC SONG (spades-reskin-art/lob/npc: s1_align -> s2_keys -> s3_head -> s4_cut -> s5_js; xem thu s6_prev) ---- */
    V.add({
        sdr_lb_npc: { f: 'lobby/npc.webp', w: 521, h: 719 },
        sdr_lb_npcb: { f: 'lobby/npcb.webp', w: 521, h: 196 },
        sdr_lb_npcfx: { f: 'lobby/npcfx.webp', w: 707, h: 895 }
    });

    /**
     * Toa do = diem thiet ke TUONG DOI goc NPC (N.at = giua mep DUOI than = mep duoi man, y len): body / bodyB = tam
     * than tren / duoi, head = tam dau cung, band = tam dai co, piv = truc quay (chan co), eye / mouth = tam manh mat /
     * mieng. ang = goc 9 khung dai co (do, + = chieu kim dong ho = setRotation +). R = o [x, y, w, h] (px) cua tung
     * manh trong tam npcfx.webp. SWAY = chu ky lac dau (giay).
     */
    V.NPC = {
        at: [209.49, 0.00], body: [0.00, 308.61], bodyB: [0.00, 54.44],
        head: [-16.11, 445.28], band: [-16.11, 368.89], piv: [24.89, 348.54], eye: [10.83, 431.94], mouth: [27.50, 405.56],
        ang: [-1.5, -1.125, -0.75, -0.375, 0, 0.375, 0.75, 1.125, 1.5],
        R: {
            hdr: [0, 0, 451, 225], hb0: [0, 229, 451, 70], hb1: [0, 303, 451, 70], hb2: [0, 377, 451, 70],
            hb3: [0, 451, 451, 70], hb4: [0, 525, 451, 70], hb5: [0, 599, 451, 70], hb6: [0, 673, 451, 70],
            hb7: [0, 747, 451, 70], hb8: [0, 821, 451, 70], ey_b1: [455, 0, 124, 71], ey_k1: [455, 150, 124, 71],
            ey_b2: [583, 0, 124, 71], ey_k2: [583, 150, 124, 71], ey_w1: [455, 450, 124, 71], ey_w2: [583, 450, 124, 71],
            ey_k3: [455, 225, 124, 71], ey_g1: [455, 75, 124, 71], ey_g2: [583, 75, 124, 71], ey_k4: [583, 225, 124, 71],
            ey_l1: [583, 300, 124, 71], ey_l2: [455, 375, 124, 71], ey_l3: [583, 375, 124, 71], ey_k5: [455, 300, 124, 71],
            mo_l1: [555, 525, 96, 72], mo_l2: [455, 601, 96, 72], mo_l3: [555, 601, 96, 72], mo_k5: [455, 525, 96, 72]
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
     * NPC SONG (luat cung cua anh: NPC game bai luon dong ngay ban _dev dau; cach lam pusoydos-reskin-art/lob/npc, nguon
     * spades-reskin-art/lob/npc s1 -> s6):
     *  - than tinh (mau mockup that, khoet vung dau) chia HAI: `npc` tren mep thanh kinh duoi + `npcb` vay sau lop
     *    kinh thanh duoi (thanh duoi ban trong - vay hien qua). Luc chao chi nua tren noi len tren lop toi.
     *  - DAU CUNG 'hdr' (dau + mu rong vanh + toc) QUAY LIEN TUC quanh chan co (N.piv) theo hinh sin chu ky
     *    N.SWAY, +-1,5 do; DAI CO 'hb0..8' (co + soi toc mai uon theo goc) HOA dan giua 2 khung ke -> khong duong
     *    ghep, khong nhay nac. Vai + tay + vay dung yen.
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
            h._sdFrom = 'l';
            self.addChild(h, z);
            h.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(1.9, 1.002, 1.004).easing(cc.easeSineInOut()),
                cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut()))));
            return h;
        };
        var low = mkHold(1);             // vay duoi thanh duoi (luon o z 1, duoi lop kinh)
        var hold = mkHold(1);            // nua tren + dau (luc chao noi len z 9)
        put(low, 'sdr_lb_npcb', N.bodyB[0], N.bodyB[1], 0);
        put(hold, 'sdr_lb_npc', N.body[0], N.body[1], 0);
        // dau cung / dai co / manh mat + mieng nam chung MOT tam sdr_lb_npcfx (N.R = o [x, y, w, h] px)
        var A = TonkUi.IMG.sdr_lb_npcfx, tex = cc.textureCache.addImage(A.dir + A.f);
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
                sp._sdZ = 1;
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
        var drawHead = function (k) {
            var a = Math.floor(k), f = k - a;
            if (a >= n - 1) { a = n - 1; f = 0; }
            var b = (f > 0.004) ? a + 1 : -1;
            if (hA >= 0 && hA !== a && hA !== b) bands[hA].setVisible(false);
            if (hB >= 0 && hB !== a && hB !== b) bands[hB].setVisible(false);
            bands[a].setVisible(true);
            bands[a].setOpacity(255);
            if (b >= 0) { bands[b].setVisible(true); bands[b].setOpacity(Math.round(f * 255)); }
            hA = a; hB = b;
            face.setRotation(b >= 0 ? N.ang[a] + (N.ang[b] - N.ang[a]) * f : N.ang[a]);
        };

        // Mat / mieng theo nhip N.SEQ: [manh mat | null, manh mieng | null, giay]; null = mat goc (dau cung).
        var shown = { ey: [], mo: [] };
        var put2 = function (list, sp, op, z) {
            if (sp._sdZ !== z) { face.reorderChild(sp, z); sp._sdZ = z; }
            sp.setVisible(true);
            sp.setOpacity(Math.round(op));
            list.push(sp);
        };
        var setTrack = function (kind, cur, nxt, f) {
            var old = shown[kind], now = [], j;
            var A = cur ? parts[kind + '_' + cur] : null, B = nxt ? parts[kind + '_' + nxt] : null;
            if (nxt === cur || f <= 0.004) { if (A) put2(now, A, 255, 1); }
            else if (A && B) { put2(now, A, 255, 1); put2(now, B, f * 255, 2); }
            else if (A) put2(now, A, (1 - f) * 255, 1);
            else if (B) put2(now, B, f * 255, 2);
            for (j = 0; j < old.length; j++) if (now.indexOf(old[j]) < 0) old[j].setVisible(false);
            shown[kind] = now;
        };
        var SEQ = N.SEQ, segs = [], TE = 0, si = 0, FADE = 0.06;
        for (i = 0; i < SEQ.length; i++) { segs.push({ e: SEQ[i][0], m: SEQ[i][1], t0: TE, d: SEQ[i][2] }); TE += SEQ[i][2]; }
        var drawFace = function (t) {
            if (t < segs[si].t0) si = 0;
            while (si < segs.length - 1 && t >= segs[si].t0 + segs[si].d) si++;
            var sg = segs[si], nx = segs[(si + 1) % segs.length];
            var fd = Math.min(sg.d, FADE);
            var f = (t - (sg.t0 + sg.d - fd)) / fd;
            f = (f <= 0) ? 0 : (f >= 1 ? 1 : f * f * (3 - 2 * f));
            setTrack('ey', sg.e, nx.e, f);
            setTrack('mo', sg.m, nx.m, f);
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

    /* ---- NPC CHAO (mockup sp_bubble) ---- */
    V.add({
        sdr_lb_bubble: { f: 'lobby/bubble.webp', w: 664, h: 368 }
    });
    /**
     * Bong bong chao = to sp_bubble thu nho K 0,42 (lob/cut_bub.py). Toa do = tam anh bong (khung 889) + doi tu tam
     * anh toi tam chu hai dong (do tren to mockup x K). Dong 1 xanh than + TEN GAME xanh hoang gia (mockup "WELCOME TO
     * SPADES!"), dong 2 xanh than; cau dai thi xuong dong / ha co. Mockup KHONG co dong "TAP TO CONTINUE".
     */
    var GB = {
        bub: [455, 420], dx: 0.25,
        l1: [-4.0, -0.4], l1Size: 27.5, l1W: 290, l1LH: 27,
        l2: [-3.2, -30.3], l2Size: 17.2, l2W: 282, l2LH: 19.5, l12: 29.9,
        // 06/11 lan 4: long kem cua anh bong (bubble.webp 664 x 368: hang 112..286 o cot giua = +40 .. -56,7 du quanh tam
        // anh) tru le 8 du; net chu hoa ~0,36 x co moi phia duong tam hang
        inTop: 32, inBot: -48.7, cap: 0.36
    };
    V.GREET_DIM = 120;      // nen + nut toi con ~53 %
    V.ENTER_LOCK = 0.62;    // 05/11: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai SAU CardLobby.onEnter
    V.GREET_HOLD = 2.2;     // giu sau khi go xong (cham la dong ngay)

    /** Tach cau chao (TgLobby.GREET_FIRST / GREET_BACK, {G} = ten game) thanh dong 1 (cau dau) + phan con lai. */
    function greetLines(s0, game) {
        var s = ('' + s0).split('{G}').join(game), m = /^(.*?[!.?])\s+(.+)$/.exec(s);
        return m ? [m[1], m[2]] : [s, ''];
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
     * Mot dong chu go tung ky tu, ghep tu nhieu DOAN mau (ten game xanh hoang gia giua cau xanh than), CAN TRAI tai
     * mep trai cua dong day du (khong xo dich khi dai ra). Tra { node, full, n, set(k) }.
     */
    function typeRow(parent, segs, size, x, y, maxW) {
        var row = new cc.Node();
        row.setCascadeOpacityEnabled(true);
        parent.addChild(row, 2);
        var parts = [], w = 0, i, n = 0, pre = '';
        // x moi doan = be ngang CA CHUOI dung truoc no (do lien mot nhan: dau cach o mep doan khong bi mat)
        var probe = V.text('', size, NO_SH);
        row.addChild(probe);
        var wOf = function (s) { probe.setString(s); return probe.getContentSize().width; };
        var wI = wOf('I');
        for (i = 0; i < segs.length; i++) {
            if (!segs[i].s) continue;
            var t = V.text(segs[i].s, size, { color: segs[i].c, shadow: false });
            t.setCascadeOpacityEnabled(true);
            t.setAnchorPoint(0, 0.5);
            row.addChild(t);
            parts.push({ t: t, s: segs[i].s, x: pre ? wOf(pre + 'I') - wI : 0 });
            pre += segs[i].s;
            n += segs[i].s.length;
        }
        w = wOf(pre);
        probe.removeFromParent(true);
        var k = (w > maxW) ? maxW / w : 1;
        row.setScale(k);
        row.setPosition(x - w * k / 2, y);
        for (i = 0; i < parts.length; i++) { parts[i].t.setPosition(parts[i].x, 0); parts[i].t.setString(''); }
        return {
            n: n,
            set: function (c) {
                for (var j = 0; j < parts.length; j++) {
                    var p = parts[j], m = Math.max(0, Math.min(p.s.length, c));
                    p.t.setString(p.s.slice(0, m));
                    c -= p.s.length;
                }
            }
        };
    }

    /** Doan mau cua mot dong: ten game (game) to xanh hoang gia, con lai xanh than. */
    function segsOf(s, game) {
        var i = s.indexOf(game);
        if (i < 0) return [{ s: s, c: INK }];
        var j = i + game.length;
        // dau cham than / hoi ngay sau ten game di cung mau ten (mockup "SPADES!")
        while (j < s.length && /[!?.]/.test(s.charAt(j))) j++;
        return [{ s: s.slice(0, i), c: INK }, { s: s.slice(i, j), c: BLUE }, { s: s.slice(j), c: INK }];
    }

    /**
     * NPC chao (mockup sp_bubble): nen + moi nut TOI di, nua tren NPC noi len tren lop toi (vay duoi thanh duoi van
     * duoi lop kinh), bong bong trang vien xanh + bong hoa, duoi chi ve phia co; dong 1 + dong 2 go tung chu - cham dau
     * cung dong ngay, khong thi tu tat. Lan dau vao game = cau dau GREET_FIRST (cau cua mockup), cac lan sau = cau "quay
     * lai" (data().tgSeen nhu TgLobby).
     */
    V.lobby._npcGreet = function () {
        if (!this.getParent() || this._greet) return;
        var self = this, L = this.L, W = this.W, H = this.H, i;
        // popup DAILY tu mo (0,75 s) dang che: chao SAU khi dong, khong go chu duoi lop toi cua popup
        if (this._dailyPop || this._nePop) { this.scheduleOnce(function () { self._npcGreet(); }, 0.6); return; }
        var key = this.cfg.game || 'spades';
        var d = CardProfile.data();
        if (!d.tgSeen) d.tgSeen = {};
        var first = !d.tgSeen[key];
        if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
        var list = first ? [TgLobby.GREET_FIRST[0]] : TgLobby.GREET_BACK;
        var game = (this.cfg.title || 'SPADES').toUpperCase();
        var g = greetLines(list[Math.floor(Math.random() * list.length)], game);

        var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        this.addChild(dim, 8);
        dim.runAction(cc.fadeTo(0.25, V.GREET_DIM));
        this._greetDim = dim;
        if (this._npc) this.reorderChild(this._npc, 9);

        var holder = new cc.Node();
        holder.setCascadeOpacityEnabled(true);
        // 09/12 iOS ngang: logo da lui S -> bong bong lui them S / 2 (van khong de mat NPC; S = 0 y nhu cu)
        holder.setPosition(GB.bub[0] + L.dx * GB.dx - (L.sx || 0) * 0.5, GB.bub[1]);
        this.addChild(holder, 10);
        this._greet = holder;
        put(holder, 'sdr_lb_bubble', 0, 0, 0);
        // Bo cuc: dong 1 + dong 2, phan qua dai thi cat doi tai dau cach (co nho lai); ca khoi can quanh tam khoi cua
        // mockup (giua hai dong), khoang cach dong 1 -> dong 2 = mockup.
        var wOf = function (str, size) {
            var p = V.text(str, size, NO_SH);
            holder.addChild(p);
            var w = p.getContentSize().width;
            p.removeFromParent(true);
            return w;
        };
        var rows = [], sz1 = GB.l1Size, sz2 = GB.l2Size;
        var p1 = [g[0]], p2 = g[1] ? [g[1]] : [];
        if (wOf(g[0], sz1) > GB.l1W * 1.12) { p1 = split2(g[0]); sz1 *= 0.85; }
        if (g[1] && wOf(g[1], sz2) > GB.l2W * 1.2) { p2 = split2(g[1]); sz2 *= 0.95; }
        var y = 0;
        for (i = 0; i < p1.length; i++) { rows.push({ s: p1[i], size: sz1, w: GB.l1W, y: y, x: GB.l1[0] }); y -= GB.l1LH; }
        y += GB.l1LH - GB.l12;
        for (i = 0; i < p2.length; i++) { rows.push({ s: p2[i], size: sz2, w: GB.l2W, y: y, x: GB.l2[0] }); y -= GB.l2LH; }
        // 06/11 lan 4 (anh: "Check nhung cau noi cua NPC co cau nao dai va thua tran ra box chat"): hai dong deu cat doi = 4
        // hang, cao hon long bong (BACK 7 "FEELING LUCKY TODAY? ..." cham / qua mep duoi). Dat nhu mockup (tam cac hang o
        // `mid`) roi do NET chu: cao hon long thi thu ca co + khoang hang, thoi ra ngoai thi day vao trong (GB.inTop / inBot).
        var last = rows.length - 1, mid = (GB.l1[1] + GB.l2[1]) / 2;
        var inkSpan = function () { return (rows[0].y + GB.cap * rows[0].size) - (rows[last].y - GB.cap * rows[last].size); };
        if (inkSpan() > GB.inTop - GB.inBot) {
            var f = (GB.inTop - GB.inBot) / inkSpan();
            for (i = 0; i < rows.length; i++) { rows[i].y *= f; rows[i].size *= f; }
        }
        var off = mid - (rows[0].y + rows[last].y) / 2;
        var inkTop = rows[0].y + GB.cap * rows[0].size + off, inkBot = rows[last].y - GB.cap * rows[last].size + off;
        if (inkBot < GB.inBot) off += GB.inBot - inkBot;
        else if (inkTop > GB.inTop) off -= inkTop - GB.inTop;
        var lines = [];
        for (i = 0; i < rows.length; i++) {
            var r = rows[i];
            lines.push(typeRow(holder, segsOf(r.s, game), r.size, r.x, r.y + off, r.w));
        }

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
            // 05/11: dang tat (`gone`) van NUOT cham - cham nhanh lan hai khong lot xuong vi / cua SHOP cua sanh
            onTouchBegan: function () { if (!gone) close(true); return true; }
        }), holder);

        // go tung ky tu, dong nay xong toi dong sau (nhip TgLobby.GREET_CPS)
        var li = 0, ci = 0;
        var step = function () {
            if (gone || li >= lines.length) return;
            ci++;
            lines[li].set(ci);
            if (ci >= lines[li].n) { li++; ci = 0; }
            if (li >= lines.length) {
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
     * POPUP SANH (mockup sp_daily / sp_missions / sp_bankrupt / sp_profiles / sp_rules). Khung + tam tieu de + nut X
     * + nut pill = bo popup chung (SpadesReunion.popup 'plaque' / title / button); manh ben trong = tam tach Codex
     * (spades-reskin-art/lob: mk_pop.py -> al.py -> cut_pop.py -> lobby/pop/*.webp). Toa do = diem thiet ke TREN
     * MOCKUP (khung 889x500, y len); p.at / p.put / p.txt doi ve goc = tam khung. Luat 19 (QUY_TRINH_RESKIN): popup
     * nao cung co "action" - khung bung, o / hang hien lan luot, so dem len, thanh tu chay, sang nhip / lap lanh.
     * ====================================================================== */
    /* @@POPKEYS@@ */
    // (lob/gen_pop.py tu man.json) anh popup x1,8 px/du; PC = tam manh tren mockup (du, khung 889x500, y len)
    V.add({
        sdr_pop_bk_case: { f: 'lobby/pop/bk_case.webp', w: 710, h: 318 },
        sdr_pop_dl_c1: { f: 'lobby/pop/dl_c1.webp', w: 121, h: 86 },
        sdr_pop_dl_c2: { f: 'lobby/pop/dl_c2.webp', w: 117, h: 86 },
        sdr_pop_dl_c3: { f: 'lobby/pop/dl_c3.webp', w: 134, h: 102 },
        sdr_pop_dl_c4: { f: 'lobby/pop/dl_c4.webp', w: 120, h: 101 },
        sdr_pop_dl_c5: { f: 'lobby/pop/dl_c5.webp', w: 120, h: 99 },
        sdr_pop_dl_c6: { f: 'lobby/pop/dl_c6.webp', w: 122, h: 101 },
        sdr_pop_dl_check: { f: 'lobby/pop/dl_check.webp', w: 96, h: 84 },
        sdr_pop_dl_chest: { f: 'lobby/pop/dl_chest.webp', w: 179, h: 151 },
        sdr_pop_dl_got: { f: 'lobby/pop/dl_got.webp', w: 164, h: 284 },
        sdr_pop_dl_tile: { f: 'lobby/pop/dl_tile.webp', w: 149, h: 278 },
        sdr_pop_dl_tile7: { f: 'lobby/pop/dl_tile7.webp', w: 197, h: 284 },
        sdr_pop_dl_today: { f: 'lobby/pop/dl_today.webp', w: 173, h: 304 },
        sdr_pop_ms_claim: { f: 'lobby/pop/ms_claim.webp', w: 208, h: 99 },
        sdr_pop_ms_claim_off: { f: 'lobby/pop/ms_claim_off.webp', w: 188, h: 91 },
        sdr_pop_ms_coin: { f: 'lobby/pop/ms_coin.webp', w: 75, h: 76 },
        sdr_pop_ms_done: { f: 'lobby/pop/ms_done.webp', w: 114, h: 111 },
        sdr_pop_ms_fill: { f: 'lobby/pop/ms_fill.webp', w: 403, h: 38 },
        sdr_pop_ms_i_hand: { f: 'lobby/pop/ms_i_hand.webp', w: 149, h: 148 },
        sdr_pop_ms_i_video: { f: 'lobby/pop/ms_i_video.webp', w: 148, h: 140 },
        sdr_pop_ms_i_win: { f: 'lobby/pop/ms_i_win.webp', w: 148, h: 134 },
        sdr_pop_ms_rim: { f: 'lobby/pop/ms_rim.webp', w: 409, h: 44 },
        sdr_pop_ms_row: { f: 'lobby/pop/ms_row.webp', w: 995, h: 145 },
        sdr_pop_ms_row_done: { f: 'lobby/pop/ms_row_done.webp', w: 995, h: 141 },
        sdr_pop_ms_track: { f: 'lobby/pop/ms_track.webp', w: 403, h: 38 },
        sdr_pop_pf_pill: { f: 'lobby/pop/pf_pill.webp', w: 320, h: 103 },
        sdr_pop_pf_ring: { f: 'lobby/pop/pf_ring.webp', w: 200, h: 200 },
        sdr_pop_pf_stats: { f: 'lobby/pop/pf_stats.webp', w: 684, h: 307 },
        sdr_pop_ru_div: { f: 'lobby/pop/ru_div.webp', w: 29, h: 540 },
        sdr_pop_ru_hline: { f: 'lobby/pop/ru_hline.webp', w: 592, h: 24 },
        sdr_pop_ru_l: { f: 'lobby/pop/ru_l.webp', w: 181, h: 26 },
        sdr_pop_ru_lab: { f: 'lobby/pop/ru_lab.webp', w: 139, h: 48, ins: [48, 0, 48, 0] },
        sdr_pop_ru_next: { f: 'lobby/pop/ru_next.webp', w: 87, h: 87 },
        sdr_pop_ru_pill: { f: 'lobby/pop/ru_pill.webp', w: 139, h: 67, ins: [48, 0, 48, 0] },
        sdr_pop_ru_prev: { f: 'lobby/pop/ru_prev.webp', w: 87, h: 88 },
        sdr_pop_ru_r: { f: 'lobby/pop/ru_r.webp', w: 182, h: 27 }
    });
    var PC = {
        bk_case: [427.08, 245.37], dl_c1: [185.76, 265.34], dl_c2: [271.12, 265.34], dl_c3: [356.77, 262.15],
        dl_c4: [440.68, 261.86], dl_c5: [523.44, 261.86], dl_c6: [605.61, 261.86], dl_check: [191.55, 256.08],
        dl_chest: [699.65, 259.55], dl_got: [185.76, 253.76], dl_tile: [523.44, 255.50], dl_tile7: [698.21, 255.50],
        dl_today: [357.06, 256.37], ms_claim: [653.94, 274.02], ms_claim_off: [651.33, 193.87],
        ms_coin: [514.47, 272.86], ms_done: [655.09, 114.87], ms_fill: [371.82, 264.47], ms_i_hand: [214.41, 196.76],
        ms_i_video: [214.12, 118.92], ms_i_win: [214.12, 272.28], ms_rim: [371.82, 264.47], ms_row: [441.84, 274.02],
        ms_row_done: [441.84, 116.32], ms_track: [371.82, 264.47], pf_pill: [490.45, 299.48],
        pf_ring: [339.70, 316.55], pf_stats: [438.37, 176.22], ru_div: [414.35, 233.51], ru_hline: [588.25, 134.55],
        ru_l: [263.31, 404.22], ru_lab: [462.96, 233.22], ru_next: [506.37, 64.81], ru_pill: [179.40, 364.87],
        ru_prev: [382.52, 64.53], ru_r: [625.87, 403.94]
    };
    /* @@POPKEYS het@@ */

    // khung tung popup (lob/mframe.py): c = tam THAN khung (vien xanh, du), w x h = than; tam tieu de: p = tam (du),
    // pw x ph = tam NHIN THAY tren mockup (do blue x 1,05 / x 1,085 - doi chieu sp_confirm cua bo kit), ts = co chu;
    // fl = tam hai bong hoa (canh hoa, du); x = tam nut X (du).
    var PG = {
        daily: { title: 'DAILY BONUS', c: [445.0, 211.5], w: 662.0, h: 309.6, p: [443.6, 376.4], pw: 377, ph: 57.2, ts: 45,
                 fl: [[216.4, 377.3], [671.3, 377.3]], x: [754.9, 366.6] },
        miss: { title: 'DAILY MISSIONS', c: [440.7, 210.9], w: 595.5, h: 310.8, p: [441.3, 375.3], pw: 376, ph: 60.9, ts: 41,
                fl: [[211.8, 377.3], [656.8, 377.9]], x: [719.0, 365.5] },
        bk: { title: 'BANKRUPT SUPPORT', c: [443.9, 209.5], w: 474.5, h: 291.7, p: [443.9, 360.2], pw: 336.6, ph: 52.1, ts: 30.5,
              fl: [[250.6, 365.7], [635.4, 365.7]], x: [686.6, 381.7] },
        prof: { title: 'PROFILES', c: [438.4, 233.8], w: 424.2, h: 325.2, p: [439.5, 402.5], pw: 260.7, ph: 53.4, ts: 39.5,
                fl: [[279.5, 406.8], [596.6, 406.8]], x: [643.2, 393.2] },
        rules: { title: 'GAME RULES', c: [443.9, 234.1], w: 681.7, h: 418.4, p: [443.6, 456.9], pw: 351.9, ph: 66.0, ts: 45,
                 fl: [[238.4, 460.6], [648.7, 461.2]], x: [737.6, 443.6] }
    };
    var PLQ_H = 57.2;           // cao NHIN THAY cua sdr_ui_plaque (109 px - dem 2 x 3 px) / 1,8
    function gc(v) { return cc.color(v, v, v); }
    var GOLD = cc.color(255, 214, 72), SKY = cc.color(160, 205, 255);

    /**
     * Popup theo mockup: SpadesReunion.popup ('plaque': khung khong hoa) lech tam dung nhu mockup; tam tieu de + hai
     * bong hoa dung co / cho mockup; nut X kit doi toi cho mockup. Tra p cua V.popup them: at(x, y) (mockup -> box),
     * put(k, x, y, z), txt(s, size, x, y, o, z), grp(x, y, z) (node con tai (x, y) - de bung / hien lan luot ca cum),
     * abs(x, y) -> toa do LAYER (tinh truoc khi dong: dong xong native bi huy), close2() = dong + onClose, isClosed().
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
        var p = V.popup(layer, g.w, g.h, { flowers: 'plaque', dx: g.c[0] - W0 / 2, dy: g.c[1] - 250, onClose: done });
        // tam tieu de: rong NHIN THAY g.pw, cao g.ph (co ca tam theo ti le cao), chu co mockup
        var tk = g.ph / PLQ_H;
        var tt = V.title(p.box, g.title, g.p[0] - g.c[0], g.p[1] - g.c[1],
                         { size: g.ts / tk, w: g.pw / tk + 2 * V.PADU, maxW: g.pw / tk - 40, z: 5 });
        tt.setScale(tk);
        p.title = tt;
        // hai bong hoa (canh hoa giua o g.fl) - trai nguyen, phai guong; hoa nay vao sau tam
        for (var fi = 0; fi < 2 && has('sdr_ui_flower'); fi++) {
            var fl = V.img('sdr_ui_flower'), fs = fl.getScale();
            if (fi) fl.setScaleX(-fs);
            fl.setPosition(g.fl[fi][0] - g.c[0], g.fl[fi][1] - g.c[1]);
            p.box.addChild(fl, 6);
            fl.setScale(fs * 0.3);
            if (fi) fl.setScaleX(-fs * 0.3);
            fl.runAction(cc.sequence(cc.delayTime(0.12 + 0.06 * fi), cc.scaleTo(0.3, fi ? -fs : fs, fs).easing(cc.easeBackOut()),
                                     cc.rotateBy(0.35, fi ? -12 : 12).easing(cc.easeSineOut()),
                                     cc.rotateBy(0.35, fi ? 12 : -12).easing(cc.easeSineInOut())));
        }
        // nut X cua kit (con cua box, z 6, 54 x 54): doi toi cho mockup
        var kids = p.box.getChildren(), i;
        for (i = 0; i < kids.length; i++) {
            var kc = kids[i];
            if (kc.getLocalZOrder() === 6 && Math.abs(kc.getContentSize().width - 54) < 0.5) {
                kc.setPosition(g.x[0] - g.c[0], g.x[1] - g.c[1]);
                p.box.reorderChild(kc, 7);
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

    /** Nut pill bo chung (blue / blue_l / video / sky) rong w du NHIN THAY, tam (x, y) mockup. */
    function pbtn(p, kind, label, x, y, w, cb, o) {
        var b = V.button(p.box, kind, label, w, cb, o);
        if (b.lb) b.lb.setCascadeOpacityEnabled(true);
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        return b;
    }

    /** Nut = nguyen anh sdr_* (khong 9-slice, ti le goc) + chu, tam (x, y) mockup. */
    function pimg(p, key, label, x, y, cb, o) {
        var a = V.IMG[key];
        var b = V.pill(p.box, key, label, a.w * PX, a.h * PX, cb, o);
        if (b.lb) b.lb.setCascadeOpacityEnabled(true);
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

    /**
     * Vet sang THAT (V.fx.shine) qua anh sdr_* `key` dat tai (x, y) cua `parent` (anh gian ngang `sx` lan), lap moi
     * `every` giay sau `delay`.
     */
    function shineLoop(parent, key, x, y, sx, z, delay, every) {
        var host = new cc.Node();
        host.setPosition(x, y);
        host.setScaleX(sx);
        parent.addChild(host, z);
        var one = function () { V.fx.shine(host, key, 0, DL.shine); };
        host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            host.runAction(cc.repeatForever(cc.sequence(cc.callFunc(one), cc.delayTime(every))));
        })));
        return host;
    }

    /** Ban sao CONG SANG (additive) cua sprite sdr_* `key` tai (x, y) nhap nhay - "vong sang" / "o sang". */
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

    /* ---- DAILY BONUS (sp_daily) ----------------------------------------- */
    var DL = {
        // tam + be ngang NHIN THAY 6 o ngay; manh: got = o ngay 1 (tag CLAIMED), today = o ngay 3 (ruy bang TODAY + quang
        // sang), tile = o ngay 5 (o 4 dinh quang cua ngay 3) - dat vao o khac thi gian ngang theo be rong o do
        x: [185.8, 270.5, 356.8, 441.6, 523.4, 605.3], w: [79.9, 78.1, 79.3, 75.2, 76.4, 76.4],
        src: { got: 0, today: 2, tile: 4 }, tileY: 255.5, tileH: 147,
        dayY: 313.4, dayTodayY: 316.6, daySize: 15.7, amtY: 223.5, amtSize: 22.8,
        day7: [700.8, 313.9], day7Size: 16.5, amt7: [697.6, 207.2], amt7Size: 28.5, w7: 97, h7: 147,
        line: [443.6, 161.7], lineSize: 21, lineW: 520,
        claim: [324.7, 114.3, 214.0], claimSize: 30, vid: [555.6, 114.3, 224.0], vidSize: 29, mid: 443.6,
        step: 0.06, t0: 0.12,    // o hien lan luot: o thu i tre t0 + i x step
        shineEvery: 2.6, shine: { n: 30, bw: 30, deg: 22, t: 0.95, op: 135 }     // vet sang o TODAY (fx.shine)
    };
    
    /** Gio con lai toi nua dem GIO MAY (CardProfile.today doi ngay luc do) - "05:12:33". */
    function untilMidnight() {
        var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
        var two = function (v) { return (v < 10 ? '0' : '') + v; };
        return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
    }

    /** Bam DAILY ngoai sanh LUON mo popup (da nhan thi popup ghi ro + dem nguoc, nhu Gin / Pusoy). */
    V.lobby._tapDaily = function () { this._dailyPopup(); };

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
        var dayO = { color: WHITE, shadowColor: INK_SH };
        for (i = 1; i <= 7; i++) {
            var got = can ? (i < streak) : (i <= streak), today = (i === streak), old = got && !today;
            var cx = (i === 7) ? (PC.dl_tile7 || DL.amt7)[0] : DL.x[i - 1], cy = (i === 7) ? (PC.dl_tile7 || [0, DL.tileY])[1] : DL.tileY;
            var cell = p.grp(cx, cy, today ? 3 : 2), art = null, tile = null;
            if (i === 7) {
                if (PC.dl_tile7) tile = cell.put('sdr_pop_dl_tile7', PC.dl_tile7[0], PC.dl_tile7[1], 0);
                if (PC.dl_chest) art = cell.put('sdr_pop_dl_chest', PC.dl_chest[0], PC.dl_chest[1], 2);
                cell.txt('DAY 7', DL.day7Size, DL.day7[0], DL.day7[1], dayO, 4);
                cell.txt('+' + R[6], DL.amt7Size, DL.amt7[0], DL.amt7[1], navy(), 4);
            } else {
                var kind = old ? 'got' : (today ? 'today' : 'tile'), c = PC['dl_' + kind], s = DL.src[kind];
                if (c) {
                    tile = cell.put('sdr_pop_dl_' + kind, cx + (c[0] - DL.x[s]), c[1], 0);
                    if (i - 1 !== s) tile.setScaleX(tile.getScaleX() * DL.w[i - 1] / DL.w[s]);
                }
                if (PC['dl_c' + i]) art = cell.put('sdr_pop_dl_c' + i, PC['dl_c' + i][0], PC['dl_c' + i][1], 2);
                cell.txt('DAY ' + i, DL.daySize, cx, today ? DL.dayTodayY : DL.dayY, dayO, 4);
                // o TODAY navy dac (05/11 NAVY) -> so thuong kem vien dem cho doc ro
                cell.txt('+' + R[i - 1], DL.amtSize, cx, DL.amtY, today ? { color: cc.color(250, 232, 190), shadowColor: INK_SH } : navy(), 4);
            }
            var dt = DL.t0 + (i - 1) * DL.step;
            popIn(cell, dt, 0.55);
            if (got && art) {
                // dau tich BAT RA sau khi o da hien
                if (PC.dl_check) {
                    var ck = cell.put('sdr_pop_dl_check', cx + PC.dl_check[0] - DL.x[0], (i === 7) ? PC.dl_chest[1] : PC.dl_check[1], 5);
                    var k0 = ck.getScale();
                    ck.setScale(k0 * 0.2);
                    ck.setOpacity(0);
                    ck.runAction(cc.sequence(cc.delayTime(dt + 0.3),
                        cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.2, k0 * 1.25).easing(cc.easeBackOut())), cc.scaleTo(0.1, k0)));
                }
            }
            if (today) {
                cur = p.abs(cx, cy);
                // o hom nay: sang nhip (ban sao cong sang cua chinh o) + vet sang quet + xu thuong lap lanh / nhun
                var gk = (i === 7) ? 'sdr_pop_dl_tile7' : 'sdr_pop_dl_today';
                var gq = (i === 7) ? PC.dl_tile7 : (PC.dl_today ? [cx + (PC.dl_today[0] - DL.x[2]), PC.dl_today[1]] : null);
                if (gq && has(gk)) {
                    var gl = glowCopy(cell, gk, gq[0] - cx, gq[1] - cy, 1, 0, 90, 0.7, dt + 0.35);
                    if (i !== 7 && tile) gl.setScaleX(tile.getScaleX());
                }
                // 06/11 lan 4 (anh: "anh sang luot gia"): vet sang THAT qua chinh anh o (fx.shine - manh cat cua anh, chi
                // sang len phan o), lap moi DL.shineEvery giay; o 1..6 gian ngang thi host gian theo
                if (gq && has(gk)) shineLoop(cell, gk, gq[0] - cx, gq[1] - cy, (i !== 7 && tile) ? tile.getScaleX() / tile.getScaleY() : 1, 3,
                                             dt + 0.5, DL.shineEvery);
                if (can && art) {
                    breathe(art, 1.07, 0.5, dt + 0.4);
                    V.fx.twinkle(cell, art.getPositionX(), art.getPositionY(), 50, 30, 3, 0.35, 0, 0.45, dt + 0.4, GOLD);
                }
            }
        }
        if (!can) {
            // DA NHAN: dong chu dem nguoc toi ngay sau + nut CLAIMED (sky, bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var line = p.txt('', DL.lineSize, DL.line[0], DL.line[1], navy(), 4);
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
            popIn(pbtn(p, 'sky', 'CLAIMED', DL.mid, DL.claim[1], DL.claim[2], function () { p.close2(); }, { size: 28 }), 0.55);
            return;
        }
        var ln = p.txt('', DL.lineSize, DL.line[0], DL.line[1], navy(), 4);
        fitW(ln, 'COME BACK EVERY DAY - DAY ' + streak + ' GIVES +' + R[streak - 1], DL.lineSize, DL.lineW, 0.6);
        popIn(ln, 0.5, 0.9);
        var done = function (mul) {
            if (!CardProfile.canCheckin()) return;
            var r = CardProfile.checkin();
            if (mul > 1) CardProfile.addCoins(r.reward * (mul - 1));
            CardProfile.flush();
            // 09/11: bo toast 'DAY n +N' giua man (tooltip cu) - chi con xu bay to ve vi
            if (self._syncDaily) self._syncDaily();
            self._flyCoins(cur.x, cur.y, Math.min(10, 4 + Math.round(r.reward * mul / 40)), function () { self._sync(); });
        };
        var bc = pbtn(p, 'blue_l', 'CLAIM', DL.claim[0], DL.claim[1], DL.claim[2], function () { p.close2(); done(1); },
                      { size: DL.claimSize });
        var bv = pbtn(p, 'video', 'x2 VIDEO', DL.vid[0], DL.vid[1], DL.vid[2], function () {
            p.close2();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: DL.vidSize });
        popIn(bc, 0.6);
        popIn(bv, 0.68);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- DAILY MISSIONS (sp_missions) ----------------------------------- */
    var MS = {
        // 3 hang co dinh: tam y tung hang (manh ms_row), icon, ten (cap), thanh (vien ngoai), xu, chu xu, nut
        rows: [274.02, 196.2, 116.32], rowX: 441.84,
        iconRow: { ms_i_win: 0, ms_i_hand: 1, ms_i_video: 2 },      // manh icon cat tu hang nao (lech y giu nguyen)
        nameX: 260.0, nameY: [290.8, 212.7, 133.7], nameSize: 18, nameW: 225,
        barX: 371.82, barDY: -9.55, barTDY: 0.6, barSize: 16,
        // mo popup: thanh chay 0 -> tien do trong fillT s, hang dau tre fillD s, moi hang sau tre them fillStep s
        fillT: 0.75, fillD: 0.45, fillStep: 0.14, rowT0: 0.12, rowStep: 0.1,
        coinX: 514.47, coinDY: -1.16, amtX: 536.5, amtDY: 10.4, amtSize: 21, coinsDY: -5.5, coinsSize: 16,
        claimX: 653.94, claimDY: 0, offX: 651.33, offDY: -2.33, doneX: 655.09, doneDY: -1.45, claimSize: 22,
        sub: [441.3, 330.7], subSize: 15.2, subW: 470
    };
    var MS_ICON = { win: 'sdr_pop_ms_i_win', hand: 'sdr_pop_ms_i_hand', games: 'sdr_pop_ms_i_hand', video: 'sdr_pop_ms_i_video' };
    var MS_OFF_TXT = gc(230);

    /**
     * Thanh tien do CHUAN 3 LOP (cung tam): ranh sang < ruot xanh hoang gia (cc.ProgressTimer kieu THANH - giua chung
     * la mat cat doc thang) < vien xanh RONG ruot de len tren che mep ranh / ruot. Tra ProgressTimer.
     */
    function msBar(parent, x, y) {
        if (has('sdr_pop_ms_track')) put(parent, 'sdr_pop_ms_track', x, y, 0);
        if (has('sdr_pop_ms_rim')) put(parent, 'sdr_pop_ms_rim', x, y, 2);
        var pt = new cc.ProgressTimer(TonkUi.sprite(has('sdr_pop_ms_fill') ? 'sdr_pop_ms_fill' : 'sdr_lb_fill'));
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
        var sub = p.txt('', MS.subSize, MS.sub[0], MS.sub[1], navy(), 4);
        fitW(sub, 'REWARD GOES TO THIS GAME  -  NEW MISSIONS EVERY DAY', MS.subSize, MS.subW, 0.7);
        popIn(sub, 0.08, 0.9);
        var list = CardProfile.missions();
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = (PC.ms_row ? PC.ms_row[1] - MS.rows[0] : 0) + MS.rows[idx];
                // ca hang (nen + icon + ten + thanh + xu) la MOT cum -> hien lan luot
                var g = p.grp(MS.rowX, ry, 2);
                if (has('sdr_pop_ms_row')) g.put(q.claimed && has('sdr_pop_ms_row_done') ? 'sdr_pop_ms_row_done' : 'sdr_pop_ms_row',
                                                 PC.ms_row ? PC.ms_row[0] : MS.rowX, ry, 0);
                var ik = MS_ICON[q.kind] || 'sdr_pop_ms_i_hand', ic = PC[ik.replace('sdr_pop_', '')];
                if (has(ik) && ic) g.put(ik, ic[0], ry + ic[1] - MS.rows[MS.iconRow[ik.replace('sdr_pop_', '')]], 3);
                var nm = g.txt('', MS.nameSize, MS.nameX, MS.nameY[idx] - MS.rows[idx] + ry, navy({ ax: 0 }), 4);
                fitW(nm, TgLobby.missionText(q), MS.nameSize, MS.nameW, 0.5);
                popIn(g, MS.rowT0 + idx * MS.rowStep, 0.85);
                var row = new cc.Node();
                row.setCascadeOpacityEnabled(true);
                g.addChild(row, 3);
                var L = function (x, y) { return cc.p(x - MS.rowX, y - ry); };
                // anim = lan MO popup: thanh chay 0 -> tien do, hang sau tre hon; so "x / y" dem theo thanh (nay nhe):
                // chu trang tren ruot xanh, xanh than tren ranh sang (mockup). Dung lai sau CLAIM = trang thai cuoi.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = L(MS.barX, ry + MS.barDY);
                    var pt = msBar(row, bq.x, bq.y);
                    var lw = txt(row, '', MS.barSize, bq.x, bq.y + MS.barTDY, navy(), 3);
                    var ld = txt(row, '', MS.barSize, bq.x, bq.y + MS.barTDY, { color: WHITE, shadowColor: INK_SH }, 3);
                    var show = function (n) {
                        lw.setString(n + ' / ' + q.need);
                        ld.setString(n + ' / ' + q.need);
                        // chu trang khi ruot da phu qua giua thanh (mockup: 1 / 1, 2 / 2 trang; 1 / 3 xanh than)
                        var on = n / need >= 0.5;
                        lw.setVisible(!on);
                        ld.setVisible(on);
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
                                var lb = n / need >= 0.5 ? ld : lw;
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
                    var cn = has('sdr_pop_ms_coin') ? put(row, 'sdr_pop_ms_coin', cq.x, cq.y, 2) : null;
                    var aq = L(MS.amtX, ry + MS.amtDY), oq = L(MS.amtX, ry + MS.coinsDY);
                    var am = txt(row, '', MS.amtSize, aq.x, aq.y, navy({ ax: 0 }), 3);
                    fitW(am, '+' + q.reward, MS.amtSize, 56, 0.7);
                    var co = txt(row, 'COINS', MS.coinsSize, oq.x, oq.y, navy({ ax: 0 }), 3);
                    if (q.claimed) {
                        if (has('sdr_pop_ms_done')) {
                            var dq = L(MS.doneX, ry + MS.doneDY);
                            var tk = put(row, 'sdr_pop_ms_done', dq.x, dq.y, 3);
                            var s0 = tk.getScale();
                            tk.setScale(s0 * 0.2);
                            tk.setOpacity(0);
                            tk.runAction(cc.sequence(cc.delayTime(anim ? MS.rowT0 + idx * MS.rowStep + 0.3 : 0),
                                cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut())), cc.scaleTo(0.1, s0)));
                        }
                    } else if (got >= need && cn) {
                        V.fx.twinkle(row, cq.x, cq.y, 26, 22, 4, 0.5, 0, 0.35, 0.8, GOLD);
                    }
                    return co;
                };
                build(true);
                if (q.claimed) return;
                var on = q.got >= q.need;
                var bk = on ? 'sdr_pop_ms_claim' : 'sdr_pop_ms_claim_off';
                if (!has(bk)) return;
                var b = pimg(p, bk, 'CLAIM', on ? MS.claimX : MS.offX, ry + (on ? MS.claimDY : MS.offDY), function () {
                    if (q.claimed) return;
                    var gotC = CardProfile.missionClaim(idx);
                    if (!gotC) { self.toast('NOT DONE YET'); return; }
                    // 09/11: bo toast '+N COINS' giua man (tooltip cu) - chi con xu bay to ve vi
                    b.removeFromParent(true);
                    var a = p.abs(MS.claimX, ry);
                    build(false);
                    self._flyCoins(a.x, a.y, Math.min(10, 4 + Math.round(gotC / 40)), function () { self._sync(); });
                }, { size: MS.claimSize, color: on ? WHITE : MS_OFF_TXT,
                     outline: on ? cc.color(16, 24, 50) : cc.color(70, 70, 76), outlineW: 1.4, shadowColor: INK_SH, z: 5 });
                popIn(b, MS.rowT0 + idx * MS.rowStep + 0.1, 0.7);
                if (on) breathe(b.vis, 1.05, 0.5, 0.9 + idx * 0.1);
            })(list[i], i);
        }
    };

    /* ---- BANKRUPT SUPPORT (sp_bankrupt) --------------------------------- */
    var BK = {
        head: [444.7, 313.4], headSize: 33.5, headW: 340,
        amt: [504.7, 240.5], amtSize: 72,
        line: [444.2, 166.4], lineSize: 20.2, lineW: 400,
        claim: [331.6, 119.8, 187.0], claimSize: 30, vid: [544.5, 119.8, 224.0], vidSize: 29
    };
    var BK_GOLD = cc.color(244, 200, 92), BK_OUT = cc.color(16, 24, 50);      // 05/11 NAVY: dong + vien navy dem

    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        var p = pop(this, PG.bk, { onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        var hd = p.txt('', BK.headSize, BK.head[0], BK.head[1], navy(), 4);
        fitW(hd, 'OUT OF COINS?', BK.headSize, BK.headW, 0.7);
        popIn(hd, 0.1, 0.5);
        // gio picnic: tia sang xoay sau + bung vao + lap lanh tren dong xu
        var cq = PC.bk_case ? p.at(PC.bk_case[0], PC.bk_case[1]) : p.at(400, 240);
        V.fx.burst(p.box, cq.x, cq.y + 6, 1, 1.4, 0.25, GOLD);
        if (PC.bk_case) popIn(p.put('sdr_pop_bk_case', PC.bk_case[0], PC.bk_case[1], 2), 0.18, 0.5);
        V.fx.twinkle(p.box, cq.x + 30, cq.y - 6, 300, 100, 3, 0.3, 0, 0.5, 0.6, GOLD);
        var am = p.txt('+0', BK.amtSize, BK.amt[0], BK.amt[1],
                       { color: BK_GOLD, outline: BK_OUT, outlineW: 3, shadowColor: cc.color(8, 12, 30) }, 5);
        V.countUp(am, 0, TgKit.SUPPORT_COINS, 0.7, function (v) { return '+' + commas(v); }, 0.45);
        var ln = p.txt('', BK.lineSize, BK.line[0], BK.line[1], navy(), 4);
        fitW(ln, 'ONCE A DAY - GET BACK IN THE GAME', BK.lineSize, BK.lineW, 0.7);
        popIn(ln, 0.4, 0.9);
        var at = p.abs(cq.x + p.g.c[0], cq.y + p.g.c[1]);
        var done = function (mul) {
            if (CardProfile.supportClaimed()) return;
            CardProfile.noteSupport();
            CardProfile.addCoins(TgKit.SUPPORT_COINS * mul);
            CardProfile.flush();
            // 09/11: bo toast '+N COINS' giua man (tooltip cu) - chi con xu bay to ve vi
            self._flyCoins(at.x, at.y, Math.min(10, 6 + 2 * mul), function () { self._sync(); });
        };
        var bc = pbtn(p, 'blue_l', 'CLAIM', BK.claim[0], BK.claim[1], BK.claim[2], function () { p.close2(); done(1); },
                      { size: BK.claimSize });
        var bv = pbtn(p, 'video', 'x2 VIDEO', BK.vid[0], BK.vid[1], BK.vid[2], function () {
            p.close2();
            CardAds.reward('card_support_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: BK.vidSize });
        popIn(bc, 0.55);
        popIn(bv, 0.63);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- NOT ENOUGH COINS (10/11) --------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay (cung bo cuc Hearts). Khung = BANKRUPT SUPPORT (PG.bk), gio picnic RONG (sdr_ui_basket -
     * nhu OUT OF COINS trong ban) ben trai co tia sang, hai dong TABLE NEEDS / YOU HAVE (so dem len, so cua minh DO), dong goi y
     * (o.line | het duong: o.waitLine() dem nguoc toi qua moi) + 1-2 nut o.acts. Bam nut: dong popup TRUOC roi act.run(x, y) -
     * video thi xu bay tu nut. Daily / ho tro chi mo qua nut, khong tu bat nua.
     */
    // 10/11 (anh: "ghep popup phai that khop voi demo, text va icon trong button can chinh giua"): so do tren demo Codex
    // gen/ne_demo/demo_spades.png (match_demo.py khop mau tung manh + ink_cmp / cmp_sheet chong 50%): quang vang mem DAM
    // (orb vang tron thuong + tia bung mo), chu navy DAM INK day them (vien cung mau `fat` du), nhan / dong goi y to hon, hai nut
    // nhich theo demo. ty / tx = lech chu trong nut theo loai, bdy = lech doc huy hieu video (do btn_center.py) -> net chu /
    // icon nam dung tam MAT nut.
    var NE = {
        art: [322.0, 250.0], artW: 156, glowDY: 3, glowW: 144, glowA: [225, 190], rayK: 1.15, rayA: 90,
        r1: 287.0, r2: 235.0, labDY: 0.6, labX: 532.0, labSize: 18, labW: 124, fat: 0.35, coinX: 550.0, coin: 26, valX: 566.0, valSize: 31,
        line: [445.6, 174.0], lineSize: 19, lineW: 420,
        one: [443.9, 119.8, 240], two: [[332.4, 119.6, 189], [545.7, 119.8, 212]], btnSize: 24,
        ty: { blue_l: 0.25, sky: -0.45, video: -0.3 }, tx: { blue_l: -0.58, sky: -0.58, video: -0.58 }, bdy: 0.14
    };
    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var g = {};
        for (k in PG.bk) g[k] = PG.bk[k];
        g.title = 'NOT ENOUGH COINS';
        var p = pop(this, g, { onClose: function () { self._nePop = null; } });
        this._nePop = p;
        // gio picnic rong: quang vang am MEM sau gio (demo) + bung vao
        if (has('sdr_ui_basket')) {
            var cq = p.at(NE.art[0], NE.art[1]);
            // orb vang tron THUONG (cong tren nen kem chi trang ra, demo vang dam) rong glowW du, sang len roi tho nhe;
            // tia bung mo xoay cham phia sau cho van co tia mi nhu demo
            var gl = V.img('sdr_fx_orb');
            gl.setColor(GOLD);
            gl.setPosition(cq.x, cq.y + NE.glowDY);
            gl.setScale(gl.getScale() * NE.glowW / (V.IMG.sdr_fx_orb.w * PX));
            gl.setOpacity(0);
            p.box.addChild(gl, 1);
            gl.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeTo(0.4, NE.glowA[0]), cc.callFunc(function () {
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.1, NE.glowA[1]).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(1.1, NE.glowA[0]).easing(cc.easeSineInOut()))));
            })));
            var bu = V.fx.burst(p.box, cq.x, cq.y + NE.glowDY, 1, NE.rayK, 0.22, GOLD);
            bu.runAction(cc.sequence(cc.delayTime(0.6), cc.fadeTo(0.5, NE.rayA)));
            var art = p.put('sdr_ui_basket', NE.art[0], NE.art[1], 2);
            art.setScale(NE.artW / art.getContentSize().width);
            popIn(art, 0.12, 0.45);
        }
        // hai dong so: nhan (phai) | dong xu | so (trai) - so dem len, YOU HAVE do; chu navy DAM INK nhu demo (nhan PROFILES)
        var rows = [['TABLE NEEDS', o.need, INK], ['YOU HAVE', o.have, NE_RED]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, gr = p.grp(NE.labX, ry, 4);
            var lb = gr.txt('', NE.labSize, NE.labX, ry + NE.labDY, navy({ color: INK, outline: INK, outlineW: NE.fat }), 4);
            lb.setAnchorPoint(1, 0.5);
            fitW(lb, rows[k][0], NE.labSize, NE.labW, 0.7);
            var cn = gr.put('sdr_pop_ms_coin', NE.coinX, ry, 3);
            cn.setScale(NE.coin / cn.getContentSize().width);
            var vl = gr.txt('0', NE.valSize, NE.valX, ry, navy({ color: rows[k][2] }), 4);
            vl.setAnchorPoint(0, 0.5);
            popIn(gr, 0.22 + 0.12 * k, 0.6);
            V.countUp(vl, 0, rows[k][1], 0.5, commas, 0.4 + 0.12 * k);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.lineSize, NE.line[0], NE.line[1], navy({ color: INK, outline: INK, outlineW: NE.fat }), 4);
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
        // nut: nut dau (khong phai video) = blue_l tho; nut thu hai / CLOSE = sky; video = 'video'
        var acts = o.acts.slice(0, 2), big = false;
        for (k = 0; k < acts.length; k++) {
            (function (a, B, d) {
                var kind = a.ad ? 'video' : (a.id === 'wait' || big) ? 'sky' : 'blue_l';
                if (kind === 'blue_l') big = true;
                var dk = (kind !== 'blue_l');     // nut kem (video / CLOSE): chu navy DAM INK, day them nhu demo
                var at = p.abs(B[0], B[1]);
                var cb = function () { p.close2(); a.run(at.x, at.y); };
                var bt = pbtn(p, kind, a.label, B[0], B[1], B[2], cb,
                              { size: NE.btnSize, ty: NE.ty[kind], tx: NE.tx[kind], bdy: NE.bdy,
                                color: dk ? INK : undefined, outline: dk ? INK : undefined, outlineW: dk ? NE.fat : undefined });
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                popIn(bt, d);
                if (kind === 'blue_l' && bt.vis) breathe(bt.vis, 1.04, 0.55, 1.0);
            })(acts[k], acts.length === 1 ? NE.one : NE.two[k], 0.6 + 0.08 * k);
        }
    };

    /* ---- PROFILES (sp_profiles) ----------------------------------------- */
    var PF = {
        av: [339.7, 316.55, 92], you: [450.2, 345.5], youSize: 42,
        num: [507.0, 300.8], numSize: 29, numMax: 96,
        labX: 338.0, valX: 604.0, rows: [237.0, 198.5, 158.9, 117.5], labSize: 26.5, labW: 180, valSize: 32.5, valMax: 100,
        rowT0: 0.3, rowStep: 0.1
    };

    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var p = pop(this, PG.prof, { onClose: function () { self._sheet = null; } });
        // `_sheet` = co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close2(); } };
        // avatar + vong xanh: vong SANG nhip (ban sao cong sang) + sao bung
        var ring = p.grp(PF.av[0], PF.av[1], 2);
        var av = TonkUi.icon('avatar_me', PF.av[2], PF.av[2]);
        ring.addChild(av, 1);
        if (PC.pf_ring) {
            var rk = ring.put('sdr_pop_pf_ring', PC.pf_ring[0], PC.pf_ring[1], 2);
            glowCopy(ring, 'sdr_pop_pf_ring', rk.getPositionX(), rk.getPositionY(), 3, 30, 170, 0.6, 0.4);
        }
        popIn(ring, 0.08, 0.5);
        V.fx.stars(p.box, ring.getPositionX(), ring.getPositionY(), 6, 7, 70, 0.3, 0.45, GOLD);
        var you = p.txt('YOU', PF.youSize, PF.you[0], PF.you[1], navy(), 4);
        popIn(you, 0.16, 0.6);
        var pill = p.grp(PC.pf_pill ? PC.pf_pill[0] : PF.num[0], PC.pf_pill ? PC.pf_pill[1] : PF.num[1], 2);
        if (PC.pf_pill) pill.put('sdr_pop_pf_pill', PC.pf_pill[0], PC.pf_pill[1], 0);
        var num = pill.txt('0', PF.numSize, PF.num[0], PF.num[1], { color: WHITE, shadowColor: INK_SH }, 4);
        var coins = CardProfile.coins();
        fitW(num, commas(coins), PF.numSize, PF.numMax, 0.6);
        V.countUp(num, 0, coins, 0.8, function (v) { return commas(v); }, 0.3);
        popIn(pill, 0.2, 0.7);
        if (PC.pf_stats) {
            var st = p.grp(PC.pf_stats[0], PC.pf_stats[1], 1);
            st.put('sdr_pop_pf_stats', PC.pf_stats[0], PC.pf_stats[1], 0);
            popIn(st, 0.22, 0.9);
        }
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var dt = PF.rowT0 + i * PF.rowStep;
            var lb = p.txt('', PF.labSize, PF.labX, PF.rows[i], navy({ ax: 0, color: INK }), 4);
            fitW(lb, '' + rows[i][0], PF.labSize, PF.labW, 0.7);
            lb.setOpacity(0);
            lb.runAction(cc.sequence(cc.delayTime(dt), cc.fadeIn(0.2)));
            var raw = '' + rows[i][1];
            var vl = p.txt('', PF.valSize, PF.valX, PF.rows[i], { color: cc.color(150, 100, 22), shadow: false, ax: 1 }, 4);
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
    };

    /* ---- GAME RULES (sp_rules) - dung chung SANH + BAN --------------------- *
     * Noi dung = trang luat THAT (SpadesTable.RULES_PAGES: title / head / tail), hinh theo mockup trang 1: dong tieu de
     * trang xanh than giua hai vach xanh; trang co ca head + tail co la bai = HAI COT (head trai, tail phai, vach doc
     * giua), con lai MOT cot rong. Muc 'h' = vien xanh hoang gia chu trang; hang la khong '>' = vien nhan giua + la to +
     * chu chu thich; hang co '>' = thanh nhan xanh nhat + la nho xen '>' + chu thich; doan chu xanh than; bang diem =
     * thanh dau xanh nhat + hang ke vach. Luat 18: CHI nut X dong; cum "< n / m >" GIUA day khung. Vuot ngang = lat.
     */
    // Do tren mockup sp_rules trang 1 (du, khung 889x500, y len). Than trang xep TU TREN XUONG theo khoang ho do duoc;
    // noi dung that dai hon mockup (doan cuoi cot phai) thi ke lai voi MOI CO (chu, khoang ho, la, nhan) nhan he so RK
    // < 1 - cot giu nguyen be ngang nen chu nho xuong dong it hon; chu ve dung co (khong phong anh chu). RU.kMin = san.
    var RU = {
        sub: [444.6, 405.0], subSize: 30, subLineDX: 14,      // tieu de trang + hai vach (khoang ho tu chu)
        top: 380.4, bot: 90.0,
        cols: [[146.7, 400.0], [432.0, 740.5]], div: 414.35, full: [146.7, 740.5],
        pillH: 31.0, pillSize: 21, pillPad: 16,            // muc xanh: cao NHIN THAY (manh ru_pill co goc), chu, dem
        labH: 19.0, labSize: 15, labPad: 6,                // thanh nhan xanh nhat (manh ru_lab co goc), chu can trai
        paraSize: 15, paraLH: 18.3,
        trumpH: 27.0, trumpSize: 19,
        bigK: 0.94, bigDX: 78.7, smallK: 0.6, smallDX: 78.0, sepSize: 19, capSize: 14, capH: 14,
        gap: { pillT: 6.4, pillLab: 1.0, tTrump: 8.6, trumpCards: 7.0, bigCap: 8.7, labCards: 2.9, smallCap: 1.8,
               capLab: 6.6, capHline: 8.0, hlineT: 5.0, tT: 6.0, tH: 12.0, xH: 10.0, rowT: 4.0 },
        prev: [382.52, 64.53], next: [506.37, 64.81], page: [444.4, 65.0], pageSize: 22,
        rowH: 21, headH: 19, kMin: 0.72
    };
    var RU_PILL_TXT = WHITE, RU_LAB = cc.color(20, 32, 70), RU_INK = cc.color(16, 24, 50);   // 05/11 NAVY: navy dem
    var RK = 1;     // he so co cua trang dang ke (ruPage dat)

    /** Doan chu xuong dong theo maxW (do bang nhan tam). Tra mang dong. */
    function ruLines(parent, s, size, maxW, o) {
        var probe = V.text('', size, o);
        parent.addChild(probe);
        var ws = ('' + s).split(' '), lines = [], cur = '', i;
        for (i = 0; i < ws.length; i++) {
            var tryS = cur ? cur + ' ' + ws[i] : ws[i];
            probe.setString(tryS);
            if (cur && probe.getContentSize().width * 1.02 > maxW) { lines.push(cur); cur = ws[i]; } else cur = tryS;
        }
        if (cur) lines.push(cur);
        probe.removeFromParent(true);
        return lines;
    }

    /** Vien 9-slice `key` rong NHIN THAY w, cao = co goc cua anh x RK (hai dau tron khong meo), tam (x, y). */
    function ruBar(parent, key, x, y, w, z) {
        var a = V.IMG[key];
        var f = V.slice9(key, w / RK + 2 * V.PADU, a.h * PX);
        f.setScale(f.getScale() * RK);
        f.setPosition(x, y);
        parent.addChild(f, z || 0);
        return f;
    }

    /** La bai that (bo bai Reunion) tam (x, y), ti le k (CardSprite.W x H = 72 x 101). */
    function ruCard(parent, card, x, y, k, z) {
        var sp = new CardSprite(card, true);
        sp.setCascadeOpacityEnabled(true);
        sp.setScale(k);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 3);
        return sp;
    }

    /** Nhan xanh (muc 'h' / TRUMPS): vien ru_pill + chu trang vien xanh than, tam (x, y) toa do box. Tra node. */
    function ruPill(body, s, size, x, y, h) {
        var g = new cc.Node();
        g.setCascadeOpacityEnabled(true);
        g.setPosition(x, y);
        body.addChild(g, 3);
        var t = V.text(s, size, { color: RU_PILL_TXT, outline: cc.color(16, 24, 50), outlineW: 1.2 * RK, shadowColor: INK_SH });
        t.setCascadeOpacityEnabled(true);
        var w = t.getContentSize().width + 2 * RU.pillPad * RK;
        if (has('sdr_pop_ru_pill')) {
            var b = ruBar(g, 'sdr_pop_ru_pill', 0, 0, w, 0);
            b.setScaleY(b.getScaleY() * h / (RU.pillH * RK));
        }
        t.setPosition(0, 0.8 * RK);
        g.addChild(t, 1);
        g.pw = w;
        return g;
    }

    /**
     * Xep MOT cot (items cua RULES_PAGES) tu tren xuong vao `body` (toa do box). x0..x1 = bien cot (du, khong gian
     * ao), yTop = mep tren. two = trang hai cot (doan chu sau hang la = vach mong + can giua). Tra y day (du).
     */
    function ruCol(p, body, items, x0, x1, yTop, two) {
        var y = yTop, prev = null, i, j, A = function (x, yy) { return p.at(x, yy); }, Gp = {}, K = RK, q0;
        for (q0 in RU.gap) Gp[q0] = RU.gap[q0] * K;
        var R = { pillH: RU.pillH * K, pillSize: RU.pillSize * K, labH: RU.labH * K, labSize: RU.labSize * K,
                  labPad: RU.labPad * K, paraSize: RU.paraSize * K, paraLH: RU.paraLH * K, trumpH: RU.trumpH * K,
                  trumpSize: RU.trumpSize * K, bigK: RU.bigK * K, bigDX: RU.bigDX * K, smallK: RU.smallK * K,
                  smallDX: RU.smallDX * K, sepSize: RU.sepSize * K, capSize: RU.capSize * K, capH: RU.capH * K,
                  rowH: RU.rowH * K, headH: RU.headH * K };
        var w = x1 - x0, cx = (x0 + x1) / 2, nth = 0;
        var add = function (n, dt) { n.setOpacity(0); n.runAction(cc.sequence(cc.delayTime(dt), cc.fadeIn(0.18))); };
        var para = navy({ color: RU_INK });
        for (i = 0; i < items.length; i++) {
            var it = items[i], dt = 0.08 + 0.05 * (nth++);
            if (it.gap !== undefined) { y -= it.gap; continue; }
            if (it.h !== undefined) {
                // muc: vien xanh hoang gia chu trang, canh trai cot
                y -= !prev ? 0 : (prev === 't' ? Gp.tH : Gp.xH);
                var hl = ruPill(body, it.h, R.pillSize, 0, 0, R.pillH);
                var pw = Math.min(w, hl.pw), hq = A(x0 + pw / 2, y - R.pillH / 2);
                hl.setPosition(hq.x, hq.y);
                add(hl, dt);
                y -= R.pillH;
                prev = 'h';
            } else if (it.t !== undefined) {
                // doan chu: sau muc = canh trai; sau hang la (cot phai mockup) = vach mong + can giua
                var ctr = two && (prev === 'row' || prev === 'trump');
                if (ctr) {
                    y -= Gp.capHline;
                    if (has('sdr_pop_ru_hline')) {
                        var hlq = A(cx, y);
                        var hln = put(body, 'sdr_pop_ru_hline', hlq.x, hlq.y, 2);
                        hln.setScaleX(hln.getScaleX() * w / (V.IMG.sdr_pop_ru_hline.w * PX - 2 * V.PADU));
                        add(hln, dt);
                    }
                    y -= Gp.hlineT;
                } else {
                    y -= !prev ? 0 : (prev === 'h' ? Gp.pillT : Gp.tT);
                }
                var ls = ruLines(body, it.t, R.paraSize, w - 2, para);
                for (j = 0; j < ls.length; j++) {
                    var to = navy({ color: RU_INK, ax: ctr ? 0.5 : 0 });
                    var tq = A(ctr ? cx : x0, y - R.paraLH * (j + 0.5));
                    add(txt(body, ls[j], R.paraSize, tq.x, tq.y, to, 4), dt);
                }
                y -= ls.length * R.paraLH;
                prev = 't';
            } else if (it.cards) {
                var g = new cc.Node();
                g.setCascadeOpacityEnabled(true);
                body.addChild(g, 3);
                add(g, dt);
                var k, ch, dx, n = it.cards.length, cq;
                if (!it.sep) {
                    // TRUMPS: nhan xanh GIUA cot + la TO + chu thich duoi
                    y -= !prev ? 0 : (prev === 't' ? Gp.tTrump : (prev === 'h' ? Gp.pillT : Gp.capLab));
                    var tp = ruPill(g, it.lab, R.trumpSize, 0, 0, R.trumpH), tq2 = A(cx, y - R.trumpH / 2);
                    tp.setPosition(tq2.x, tq2.y);
                    y -= R.trumpH + Gp.trumpCards;
                    k = R.bigK; ch = CardSprite.H * k; dx = R.bigDX;
                    for (j = 0; j < n; j++) {
                        cq = A(cx - (n - 1) * dx / 2 + dx * j, y - ch / 2);
                        ruCard(g, it.cards[j], cq.x, cq.y, k, 3 + j);
                    }
                    y -= ch + Gp.bigCap;
                    prev = 'trump';
                } else {
                    // hang so sanh: thanh nhan xanh nhat (chu xanh than trai) + la nho xen '>' + chu thich
                    y -= !prev ? 0 : (prev === 'h' ? Gp.pillLab : (prev === 't' ? Gp.tT : Gp.capLab));
                    var lq = A(cx, y - R.labH / 2);
                    if (has('sdr_pop_ru_lab')) ruBar(g, 'sdr_pop_ru_lab', lq.x, lq.y, w, 0);
                    var ll = txt(g, it.lab, R.labSize, lq.x - w / 2 + R.labPad, lq.y + 0.4, navy({ color: RU_LAB, ax: 0 }), 2);
                    V.fit(ll, w - 2 * R.labPad);
                    y -= R.labH + Gp.labCards;
                    k = R.smallK; ch = CardSprite.H * k; dx = R.smallDX;
                    for (j = 0; j < n; j++) {
                        cq = A(cx - (n - 1) * dx / 2 + dx * j, y - ch / 2);
                        ruCard(g, it.cards[j], cq.x, cq.y, k, 3);
                        if (j < n - 1) txt(g, it.sep, R.sepSize, cq.x + dx / 2, cq.y - 1, navy({ color: RU_INK }), 4);
                    }
                    y -= ch + Gp.smallCap;
                    prev = 'row';
                }
                if (it.note) {
                    var nq = A(cx, y - R.capH / 2);
                    var nt = txt(g, it.note, R.capSize, nq.x, nq.y, navy({ color: RU_INK }), 4);
                    // 06/11 (Montserrat rong hon): chua le 8 du moi ben - chu thich vua khit cot bi cat hai dau
                    V.fit(nt, w - 16);
                    y -= R.capH;
                }
            } else if (it.r) {
                // bang diem: hang dau = thanh xanh nhat chu xanh dam; hang so lieu chu xanh than + vach mong duoi
                var hdr = !!it.head, rh = hdr ? R.headH : R.rowH;
                y -= (prev === 'r') ? 0 : Gp.rowT;
                var gr = new cc.Node();
                gr.setCascadeOpacityEnabled(true);
                var grq = A(cx, y - rh / 2);
                gr.setPosition(grq.x, grq.y);
                body.addChild(gr, 3);
                add(gr, dt);
                if (hdr && has('sdr_pop_ru_lab')) ruBar(gr, 'sdr_pop_ru_lab', 0, 0, w, 0);
                if (!hdr && has('sdr_pop_ru_hline')) {
                    var rl = put(gr, 'sdr_pop_ru_hline', 0, -rh / 2, 0);
                    rl.setScaleX(rl.getScaleX() * w / (V.IMG.sdr_pop_ru_hline.w * PX - 2 * V.PADU));
                }
                var kx = Math.min(1.3, (w - 40) / 470);
                for (j = 0; j < it.r.length; j++) {
                    var cel = it.r[j], size = (hdr ? 15 : 15.5) * K;
                    var xx = x0 + R.labPad + (it.ind || 0) * 0.6 * K + cel.x * kx - cx;
                    txt(gr, cel.t, size, xx, 0.4 * K, navy({ ax: 0, color: hdr ? RU_LAB : RU_INK }), 4);
                }
                y -= rh;
                prev = 'r';
            }
        }
        return y;
    }

    /** Ke mot trang vao `body` (toa do box) voi he so co k. Tra chieu cao than (du). */
    function ruPage(p, body, pg, k) {
        var head = pg.head || [], tail = pg.tail || [], y = RU.top;
        var X = function (x) { return x; };
        RK = k;
        var cardsIn = function (l) { for (var q = 0; q < l.length; q++) if (l[q].cards) return true; return false; };
        if (head.length && tail.length && (cardsIn(head) || cardsIn(tail))) {
            // HAI COT: head trai, tail phai, vach doc giua (tu dinh toi day cot cao hon)
            var y1 = ruCol(p, body, head, X(RU.cols[0][0]), X(RU.cols[0][1]), y, true);
            var y2 = ruCol(p, body, tail, X(RU.cols[1][0]), X(RU.cols[1][1]), y, true);
            var bot = Math.min(y1, y2);
            if (has('sdr_pop_ru_div')) {
                var dv = put(body, 'sdr_pop_ru_div', p.at(X(RU.div), 0).x, p.at(0, (y + bot) / 2).y, 2);
                dv.setScaleY(dv.getScaleY() * (y - bot) / (V.IMG.sdr_pop_ru_div.h * PX - 2 * V.PADU));
            }
            return RU.top - bot;
        }
        var F = RU.full;
        y = ruCol(p, body, head, X(F[0]), X(F[1]), y, false);
        if (tail.length) y = ruCol(p, body, tail, X(F[0]), X(F[1]), y - RU.gap.tT * k, false);
        return RU.top - y;
    }

    /**
     * Bang luat Reunion - SANH (SpadesLobby._openRules) va BAN (layer co .rulesPages). Dat `layer._sdRules` = p
     * (p.turn(d) lat trang). Chi nut X; vuot ngang / < > = lat (vong tron).
     */
    V.openRules = function (layer) {
        if (!layer || (layer._sdRules && !layer._sdRules.isClosed())) return null;
        var pages = layer.rulesPages ||
                    (layer.cfg && layer.cfg.rulesPages ? layer.cfg.rulesPages() : null) ||
                    (typeof SpadesTable !== 'undefined' ? SpadesTable.RULES_PAGES : null);
        if (!pages || !pages.length) return null;
        var page = 0, body = null, p, render;
        var turn = function (d) {
            page = (page + d + pages.length) % pages.length;
            render(d);
        };
        p = pop(layer, PG.rules, { onClose: function () { layer._sdRules = null; } });
        layer._sdRules = p;
        p.turn = function (d) { turn(d); };
        // tieu de trang xanh than + hai vach xanh hai ben (manh Codex ru_l / ru_r, gian theo do dai chu)
        var sb = p.txt('', RU.subSize, RU.sub[0], RU.sub[1], navy(), 5);
        var sl = has('sdr_pop_ru_l') ? p.put('sdr_pop_ru_l', RU.sub[0], RU.sub[1], 5) : null;
        var sr = has('sdr_pop_ru_r') ? p.put('sdr_pop_ru_r', RU.sub[0], RU.sub[1], 5) : null;
        // cum "< n / m >" GIUA day khung (luat 18), khoang cach nut nhu mockup
        var lbPage = p.txt('', RU.pageSize, RU.page[0], RU.page[1], navy(), 5);
        if (has('sdr_pop_ru_prev')) pimg(p, 'sdr_pop_ru_prev', '', RU.prev[0], RU.prev[1], function () { turn(-1); }, { z: 6 });
        if (has('sdr_pop_ru_next')) pimg(p, 'sdr_pop_ru_next', '', RU.next[0], RU.next[1], function () { turn(1); }, { z: 6 });
        // vuot ngang trong khung = lat trang (khong nuot cham: nut van nhan)
        var t0 = null;
        var sw = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) {
                if (TonkUi.gone(p.node)) { V.dropFixed(p.node._fixedLs, sw); V.unlisten(sw); return false; }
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
            fitW(sb, pg.title || 'RULES', RU.subSize, 420, 0.6);
            var half = sb.getContentSize().width * sb.getScale() / 2 + RU.subLineDX;
            var q = p.at(RU.sub[0], RU.sub[1]);
            if (sl) sl.setPosition(q.x - half - V.IMG.sdr_pop_ru_l.w * PX / 2, q.y);
            if (sr) sr.setPosition(q.x + half + V.IMG.sdr_pop_ru_r.w * PX / 2, q.y);
            lbPage.setString((page + 1) + ' / ' + pages.length);
            if (body) body.removeFromParent(true);
            body = null;
            // than cao hon vung cho phep: tim he so co k LON NHAT (chia doi) ma trang vua vung - ke lai voi co x k
            var room = RU.top - RU.bot, build = function (k) {
                if (body) body.removeFromParent(true);
                body = new cc.Node();
                body.setCascadeOpacityEnabled(true);
                p.box.addChild(body, 3);
                return ruPage(p, body, pg, k);
            };
            if (build(1) > room + 0.5) {
                var lo = RU.kMin, hi = 1, best = RU.kMin, it2;
                for (it2 = 0; it2 < 5; it2++) {
                    var mid = (lo + hi) / 2;
                    if (build(mid) <= room + 0.5) { best = mid; lo = mid; } else hi = mid;
                }
                build(best);
            }
            if (d) {
                var x0 = body.getPositionX();
                body.setPositionX(x0 + (d > 0 ? 44 : -44));
                body.runAction(cc.moveTo(0.16, x0, body.getPositionY()).easing(cc.easeSineOut()));
                sb.stopAllActions();
                var s0 = sb.getScale();
                sb.runAction(cc.sequence(cc.scaleTo(0.08, s0 * 1.12), cc.scaleTo(0.12, s0)));
            }
        };
        render(0);
        return p.node;
    };

    /** Xu bay Reunion (luat 20): dong xu Codex to, bung roi bay cong ve dong xu cua vi; vi nay moi lan cham. */
    V.lobby._flyCoins = function (fx, fy, n, onLand) {
        var self = this;
        V.flyCoins(this, fx, fy, n, this._coinXY, onLand, function () { V.bump(self._coinBump); });
    };
})();
