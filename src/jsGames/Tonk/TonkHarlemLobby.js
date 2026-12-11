/**
 * Tonk - TonkHarlemLobby.js - sanh HARLEM NIGHTS (mockup tk0_lobby = ban 1b anh chot 03/11/2026: hostess toc braids
 * dai, vay kim sa cam + gang den, chan micro) + popup sanh (DAILY, MISSIONS, BANKRUPT, PROFILES, RULES, loi chao).
 *
 * `TonkHarlem.lobby` = object cac ham tron vao TonkLobby (khoa TonkLobby chua khai) - ham TgLobby / CardLobby cung ten
 * bi thay, `this._super()` van goi len lop cha. `TonkHarlem.openRules(layer)` dung chung sanh + ban.
 *
 * Moi manh hinh la TAM TACH Codex tu mockup da duyet (tonk-reskin-art/lob: mk_lob.py -> al.py -> cut_lob.py / cut_bg.py
 * / cut_pop.py), chinh mau ve mockup (colorfit), cat o x1,8 px moi diem thiet ke (res/TonkHarlem/lobby, .../pop).
 * Nen sanh = chinh mockup o cho khong co manh nao de len, nen Codex o duoi hostess / UI. Chu dong (so, nhan, cau chao,
 * luat) in bang TonkHarlem.text - co chu + toa do do tren mockup (khung 889x500; mockup 1536x864 = x1,728 px/diem).
 * Man rong hon (20:9 = 1111): cot phai (vi, logo, PLAY, bang muc cuoc) dich theo mep phai, NPC + micro + nut back giu
 * mep trai, thanh duoi gian ngang (9-slice, hai canh quat giu nguyen) + 6 cua gian deu theo.
 * Viet ES5 (SpiderMonkey cua JSB), khong trung khoa trong mot object literal.
 */
(function () {
    var V = TonkHarlem, PX = V.PX;
    V.lobby = V.lobby || {};

    V.add({
        th_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        th_lb_npc: { f: 'lobby/npc.webp', w: 543, h: 686 },
        th_lb_mic: { f: 'lobby/mic.webp', w: 86, h: 500 },
        th_lb_back: { f: 'lobby/back.webp', w: 105, h: 105 },
        th_lb_wallet: { f: 'lobby/wallet.webp', w: 294, h: 90 },
        th_lb_logo: { f: 'lobby/logo.webp', w: 340, h: 179 },
        th_lb_play: { f: 'lobby/play.webp', w: 633, h: 235 },
        th_lb_panel: { f: 'lobby/panel.webp', w: 779, h: 166 },
        th_lb_fill: { f: 'lobby/fill.webp', w: 591, h: 45, ins: [26, 0, 26, 0] },
        th_lb_knob: { f: 'lobby/knob.webp', w: 65, h: 61 },
        th_lb_dot: { f: 'lobby/dot.webp', w: 27, h: 28 },
        th_lb_rail: { f: 'lobby/rail.webp', w: 1600, h: 181, ins: [130, 0, 130, 0] },
        th_lb_d_daily: { f: 'lobby/d_daily.webp', w: 149, h: 145 },
        th_lb_d_video: { f: 'lobby/d_video.webp', w: 156, h: 146 },
        th_lb_d_miss: { f: 'lobby/d_miss.webp', w: 148, h: 146 },
        th_lb_d_rules: { f: 'lobby/d_rules.webp', w: 151, h: 146 },
        th_lb_d_prof: { f: 'lobby/d_prof.webp', w: 149, h: 146 },
        th_lb_d_shop: { f: 'lobby/d_shop.webp', w: 149, h: 146 },
        th_lb_bubble: { f: 'lobby/bubble.webp', w: 523, h: 257 }
    });

    /* Toa do do tren mockup tk0_lobby (tam manh, khung 889x500, y len) - manifest lob/man.json. */
    var G = {
        npc: [243.3, 97.2],         // TAM DAY than hostess (cat CUNG o mep tren thanh duoi - luc chao NPC noi tren lop toi)
        mic: [338.8, 236.1],        // chan micro: TRUOC hostess (mockup: can micro de len canh tay + gang)
        back: [42.0, 469.0], logo: [623.3, 446.2],
        wallet: [799.8, 471.1], wNum: [804.7, 472.5], wNumSize: 21.2, wNumMax: 74, wCoin: [744.2, 471.6],
        play: [652.8, 331.0], playHit: [652.8, 331.0, 340, 118],
        panel: [654.5, 219.6],
        // chu hang tren bang muc cuoc: "STAKE 50 COINS PER HAND" | "3 PLAYERS - 10 HANDS" (tam chu, co chu, be rong toi da)
        sumStake: [569.1, 243.0, 13.6, 176], sumChips: [763.6, 243.0, 13.6, 140],
        // ranh thanh keo (vien ngoai, px mockup 846..1406 x 553..589): [mep trai, tam y, dai, cao]. Moc chia deu, dau /
        // cuoi = TAM HAI DAU TRON cua ranh (memory thanh-keo-moc-het-hai-dau). Manh ruot cam (lobby/fill) cat tu chinh
        // mockup nen dung co - mep trai anh (gom 2 px le) = 487,8 du.
        track: [489.6, 215.9, 324.1, 21.4], fillX: 487.8, fillY: 216.1,
        tickY: 193.9, tickSize: 14.0,
        rail: [444.4, 50.3, 888.9],
        doors: [[107.3, 55.8], [246.5, 55.0], [381.9, 55.0], [518.8, 55.0], [658.9, 55.0], [789.1, 55.0]],
        labX: [108.5, 252.9, 382.8, 520.8, 659.1, 789.4], labY: 20.5, labSize: 15.3,
        // bong bong chao (to tk_bubble thu x0,36): tam bong + doi tu tam toi 3 dong chu / TAP TO CONTINUE (du);
        // duoi bong (dau nhon -118,2 / -56 tu tam) chi vao ben mat hostess (305, 385), day bong NAM TREN dau micro
        bub: [423.3, 441.0], bubL1: [0.2, 33.3], bubL2: [0.4, 12.0], bubL3: [1.1, -13.9], tap: [0.0, -65.4],
        bubSize: 20.2, bubSize2: 20.5, bubName: 25.9, tapSize: 10.7, bubMaxW: [214, 232, 214]
    };
    var W0 = 889;
    var FRED = V.DIR + 'Fredoka-Bold.ttf';     // chu bong bong: Fredoka 700, rong 90 (do ti le rong / cao chu mockup)
    // Chu SANH (nhan 6 cua, bang muc cuoc, so vi): sans dam hep hon Montserrat ~15 % -> Poppins Bold (ti le rong / cao chu
    // do tren mockup tk0_lobby: DAILY REWARDS 0,95, GAME RULES 0,99, PROFILES 1,01 so voi Poppins Bold cung cao chu).
    var POP = V.DIR + 'Poppins-Bold.ttf';
    V.FONT_POP = POP;

    function commas(n) {
        var s = '' + Math.round(Math.abs(n)), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + out;
    }
    V.commas = V.commas || commas;

    /** Sprite th_* dat tai (x, y), them vao `parent` o z. */
    function put(parent, key, x, y, z) {
        var s = V.img(key);
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** Chu dat tai (x, y). */
    function txt(parent, s, size, x, y, o, z) {
        var t = V.text(s, size, o);
        t.setPosition(x, y);
        parent.addChild(t, z || 2);
        return t;
    }

    /** Ha co chu toi khi vua `maxW`. */
    function fitW(t, s, size, maxW, min) {
        t.setString(s);
        var w = t.getContentSize().width;
        t.setScale(w > maxW ? Math.max(min || 0.6, maxW / w) : 1);
    }

    var CREAM = cc.color(252, 248, 232), WHITE = cc.color(255, 255, 255), INK_SH = cc.color(26, 6, 4);
    // 10/11: do "thieu xu" (do canh bao cua bo Harlem, doc ro tren son mai den) - so YOU HAVE cua popup NOT ENOUGH COINS
    var NE_RED = V.RED;

    /* ======================================================================
     * SANH - ham ghi de cho TonkLobby (tron vao TgLobby.extend o TonkLobby.js)
     * ====================================================================== */
    var LB = {

        /**
         * 05/11 lan 3 (anh: "cham luc sanh dang bay vao lam bat shop" - Tongits v9 da sua, Tonk dinh cung code chung): KHOA
         * CHAM LUC SANH BAY VAO chua bao gio chay - TgLobby.ctor goi `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao
         * cay, roi CardLobby.onEnter ha `_busy` ngay. Nen 0,62 s dau, khi vi / 6 cua con dang bay vao, mot cham vao vi /
         * goc phai tren (o cham co dinh cua CardLobby) / cua SHOP la MO SHOP, cham PLAY la vao ban (harness: cham t+0,1 nha
         * t+0,7). Sua o theme: khoa RIENG cac o cham (`_thEntering`, V.ENTER_LOCK giay sau onEnter - KHONG dung `_busy`, de
         * `_play` goi tu code / table-run van chay, DAILY / ho tro het xu tu mo van nhu cu), va mot listener uu tien co
         * dinh -1 (sau scrim popup -50 / -60, truoc listener cua sanh) GHI LAI cham bat dau luc dang khoa: cham do nha tay
         * sau khi het khoa cung khong kich o nao (CardLobby nhan cham ca luc khoa roi xet o luc NHA). Khong sua CardLobby /
         * TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._thEntering = true;
            this._thLockN = (this._thLockN | 0) + 1;
            var my = this._thLockN;
            this.scheduleOnce(function () { if (self._thLockN === my) self._thEntering = false; }, V.ENTER_LOCK);
            if (!this._thDownL) {
                this._thDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._thDownLocked = !!(self._thEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._thDownL, -1);
            }
        },

        onExit: function () {
            if (this._thDownL) { TonkHarlem.unlisten(this._thDownL); this._thDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            // 09/12 iOS ngang: L.sx = khe tai tho / goc bo moi ben (TonkHarlem.safeX, Android = 0): nut back (+ CHEAT) cong
            // sx, cot phai tru sx, 6 cua gian trong [sx, W - sx]; nen + thanh duoi van phu kin man.
            L.sx = V.safeX ? V.safeX() : 0;
            L.dx = this.W - W0 - L.sx;     // man rong hon mockup: cot phai dich theo
            L.topH = 66;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /** Nen club (mockup + nen Codex duoi hostess / UI): phu kin man, can giua. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.th_lb_bg, bg = V.img('th_lb_bg');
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
            var back = this._canLeave() ? put(this, 'th_lb_back', bx, G.back[1], 2) : null;
            if (back) back._thFrom = 't';
            // o cham back cua CardLobby._initInput nam x 0..100: nut doi vao thi them o cham NGAY nut (dang ky truoc -> thang)
            if (back && L.sx > 0) this._hits.push({ rect: cc.rect(bx - 40, this.H - L.topH, 80, L.topH), cb: function () { self._exitPopup(); } });
            // 03/11 khuya (anh: "Tat ca game bai them nut cheat o sanh, cheat tuan thu rule chi mo o app test"):
            // CardCheat.js chung - chi hien o goi test (TgKit.cheatOn), ben phai nut back.
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, bx + 84, G.back[1], 20) : null;
            var logo = put(this, 'th_lb_logo', G.logo[0] + dx, G.logo[1], 2);
            logo._thFrom = 't';

            // Vi: pill do son mai (dong xu bich + nut + cam) + so co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._thFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'th_lb_wallet', 0, 0, 0);
            var num = txt(wn, '0', G.wNumSize, G.wNum[0] - G.wallet[0], G.wNum[1] - G.wallet[1],
                          { font: POP, color: CREAM, shadowColor: INK_SH });
            this._coinTag = {
                node: wn,
                set: function (n) { fitW(num, commas(n), G.wNumSize, G.wNumMax, 0.6); },
                setVisible: function (v) { wn.setVisible(v); },
                bump: function () {
                    wn.stopAllActions();
                    wn.setScale(1);
                    wn.runAction(cc.sequence(cc.scaleTo(0.09, 1.06), cc.scaleTo(0.13, 1)));
                }
            };
            this._coinXY = { x: G.wCoin[0] + dx, y: G.wCoin[1] };
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.th_lb_wallet.w * PX, wh = V.IMG.th_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
        },

        /** Xu bay ve vi = dong xu bich vang cua mockup (cung manh nut keo). */
        _coinSprite: function (sz) {
            var s = V.img('th_lb_knob');
            s.setScale(sz / V.IMG.th_lb_knob.w * 1.15);
            return s;
        },

        /** Back o sanh: hop LEAVE GAME? Harlem (TonkHarlem.askBox - cung hop trong ban), khong phai hop chung. */
        _exitPopup: function () {
            if (!V.askBox || !V.IMG.th_ui_frame) return this._super();
            if (this._exitOpen) return;
            var self = this;
            this._exitOpen = true;
            cc.log('TONK: hop roi game (Harlem)');
            V.askBox(this, { title: 'LEAVE GAME?', sub: 'Back to the game list - coins are saved.', yes: 'LEAVE', no: 'STAY',
                             onYes: function () { self._exitOpen = false; GameUtils.backToMainScene(); },
                             onNo: function () { self._exitOpen = false; } });
        },

        /** Hostess (than tinh + dau / mat / mieng song - xem _npcLive) + chan micro dung truoc co. */
        _buildNpc: function () {
            var self = this;
            var hold = new cc.Node();
            hold.setPosition(G.npc[0], G.npc[1]);
            hold._thFrom = 'l';
            this.addChild(hold, 1);
            var body = V.img('th_lb_npc');
            body.setAnchorPoint(0.5, 0);
            hold.addChild(body, 0);
            this._npcBody = body;
            if (this._npcLive) this._npcLive(hold);
            // tho nhe quanh mep duoi (khuat sau thanh duoi)
            hold.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(1.9, 1.003, 1.008).easing(cc.easeSineInOut()),
                cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut()))));
            this._npc = hold;
            var mic = put(this, 'th_lb_mic', G.mic[0], G.mic[1], 1);
            mic._thFrom = 'l';
            this._mic = mic;
            if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
        },

        /**
         * NPC chao (mockup tk_bubble): nen + moi nut TOI di (hostess + micro van sang - nang len tren lop toi trong luc
         * chao), bong bong kem vien vang Art Deco, duoi chi vao cam hostess; hai dong chu than + dong "READY FOR TONK?"
         * cam to, go tung chu; "TAP TO CONTINUE" duoi bong - cham dau cung dong ngay, khong thi tu tat.
         * Lan dau vao game = cau cua mockup, cac lan sau = cau "quay lai" (data().tgSeen nhu TgLobby).
         */
        _npcGreet: function () {
            if (!this.getParent() || this._greet) return;
            var self = this, W = this.W, H = this.H;
            // popup DAILY tu mo (0,75 s) / NOT ENOUGH COINS dang che: chao SAU khi dong, khong go chu duoi lop toi cua popup
            if (this._dailyPop || this._nePop) { this.scheduleOnce(function () { self._npcGreet(); }, 0.6); return; }
            var key = this.cfg.game || 'tonk';
            var d = CardProfile.data();
            if (!d.tgSeen) d.tgSeen = {};
            var first = !d.tgSeen[key];
            if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
            var g = first ? V.GREET_FIRST[0] : V.GREET_BACK[Math.floor(Math.random() * V.GREET_BACK.length)];
            var name = g[2].replace('{G}', (this.cfg.title || 'TONK').toUpperCase());

            var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
            this.addChild(dim, 8);
            dim.runAction(cc.fadeTo(0.25, V.GREET_DIM));
            this._greetDim = dim;
            if (this._npc) this.reorderChild(this._npc, 9);
            if (this._mic) this.reorderChild(this._mic, 9);

            var holder = new cc.Node();
            holder.setCascadeOpacityEnabled(true);
            holder.setPosition(G.bub[0], G.bub[1]);
            this.addChild(holder, 10);
            this._greet = holder;
            put(holder, 'th_lb_bubble', 0, 0, 0);
            var INK = cc.color(36, 26, 24), ORG = cc.color(196, 82, 10);
            // 09/11 (anh: "box chat npc noi co dong feeling luck at tonk dai tran ra ngoai, sua va ra soat het cac cau"):
            // moi dong co be ngang toi da = long bong tai dung hang do (do alpha bubble.webp: +-123 / +-133 / +-124 du,
            // chua le ~16 du) - dai hon thi THU ca khoi (chi thu nho, khong ep ngang).
            var mk = function (s, c, size, xy, mw) {
                var b = TgKit.typeBlock(null, [{ t: s, c: c }], { size: size, maxW: 600, font: FRED });
                if (b.blockW > mw) b.setScale(mw / b.blockW);
                b.setPosition(xy[0], xy[1]);
                holder.addChild(b, 1);
                return b;
            };
            var b1 = mk(g[0], INK, G.bubSize, G.bubL1, G.bubMaxW[0]);
            var b2 = mk(g[1], INK, G.bubSize2, G.bubL2, G.bubMaxW[1]);
            var b3 = mk(name, ORG, G.bubName, G.bubL3, G.bubMaxW[2]);
            var tap = txt(holder, 'TAP TO CONTINUE', G.tapSize, G.tap[0], G.tap[1],
                          { font: FRED, color: cc.color(255, 244, 214), shadowColor: cc.color(30, 16, 6),
                            outline: cc.color(30, 16, 6), outlineW: 1.5 }, 1);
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
                    if (self._mic && self._mic.getParent()) self.reorderChild(self._mic, 1);
                }), cc.removeSelf()));
            };
            // Cham dau cung = dong bong bong (nuot cham do: khong bam nham PLAY).
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                // 05/11 lan 3: dang tat (`gone`) van NUOT cham - cham nhanh lan hai khong lot xuong o cham cua sanh
                onTouchBegan: function () { if (!gone) close(true); return true; }
            }), holder);

            holder.setScale(0.2);
            holder.runAction(cc.sequence(
                cc.scaleTo(0.22, 1.06).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
                cc.callFunc(function () {
                    b1.play(TgLobby.GREET_CPS, function () {
                        b2.play(TgLobby.GREET_CPS, function () {
                            b3.play(TgLobby.GREET_CPS * 1.6, function () {
                                if (gone) return;
                                tap.setVisible(true);
                                tap.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 120), cc.fadeTo(0.6, 255))));
                                holder.runAction(cc.sequence(cc.delayTime(V.GREET_HOLD),
                                                             cc.callFunc(function () { close(false); })));
                            });
                        });
                    });
                })));
        },

        /** Bang muc cuoc: tam do son mai vien vang + canh quat hai dau; hang tren = muc dang chon | so nguoi - so van. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx;
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'th_lb_panel', G.panel[0] + dx, G.panel[1], 2);
            card._thFrom = 'r';
            var lab = txt(this, '', G.sumStake[2], G.sumStake[0] + dx, G.sumStake[1], { font: POP, color: WHITE, shadowColor: INK_SH }, 3);
            lab._thFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', G.sumChips[2], G.sumChips[0] + dx, G.sumChips[1], { font: POP, color: CREAM, shadowColor: INK_SH }, 3);
            ch._thFrom = 'r';
            this._thChips = ch;
            if (this.cfg.stake) this._buildStakeBar();
        },

        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx, st = this.cfg.stake, n = st.choices.length, k;
            // Moc CHIA DEU tren ranh, dau / cuoi = TAM HAI DAU TRON cua ranh (khong lay toa do vach mockup lui vao trong)
            // -> moc dau dong xu che kin dau ranh + ruot an, moc cuoi ruot cam phu KIN ranh. Cham + so dat theo moc.
            var fx = G.track[0] + dx, cap = G.track[3] / 2, xs = [];
            for (k = 0; k < n; k++) xs.push(fx + cap + (G.track[2] - 2 * cap) * k / Math.max(1, n - 1));
            this._stBar = { xs: xs, n: n, y: G.track[1], fx: fx, cap: cap };
            var fa = V.IMG.th_lb_fill;
            var fs = TonkUi.slice('th_lb_fill', fa.w * PX, fa.h * PX, PX);
            fs.setAnchorPoint(0, 0.5);
            fs.setPosition(G.fillX + dx, G.fillY);
            fs._thFrom = 'r';
            this.addChild(fs, 3);
            this._stFill = fs;
            this._stDots = [];
            for (k = 0; k < n; k++) {
                var dt = put(this, 'th_lb_dot', xs[k], G.track[1], 4);
                dt._thFrom = 'r';
                this._stDots.push(dt);
            }
            var knob = put(this, 'th_lb_knob', xs[0], G.track[1], 5);
            knob._thFrom = 'r';
            this._stKnob = knob;
            this._stTicks = [];
            for (k = 0; k < n; k++) {
                var t = txt(this, '' + st.choices[k], G.tickSize, xs[k], G.tickY, { font: POP, color: CREAM, shadowColor: INK_SH }, 3);
                t._thFrom = 'r';
                this._stTicks.push(t);
            }
            var pw = V.IMG.th_lb_panel.w * PX;
            this._drags.push({
                rect: cc.rect(G.panel[0] + dx - pw / 2 + 24, G.tickY - 14, pw - 48, G.track[1] + 22 - (G.tickY - 14)),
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
            this._syncStake();
            this._sync();
        },

        _syncStake: function () {
            var b = this._stBar, st = this.cfg.stake;
            if (!b) return;
            var i = Math.max(0, Math.min(b.n - 1, st.get()));
            var cx = b.xs[i];
            this._stKnob.setPosition(cx, b.y);
            // Ruot cam chay tu dau ranh toi QUA tam dong xu mot nua be cao ranh (khuat sau dong xu; moc cuoi = kin
            // ranh); moc dau AN ruot (khong ep be rong toi thieu 9-slice lo manh cam sau dong xu).
            var fa = V.IMG.th_lb_fill, full = fa.w * PX;
            var w = Math.min(full, cx - (G.fillX + this.L.dx) + b.cap + 1);
            this._stFill.setVisible(i > 0);
            if (i > 0) this._stFill.setContentSize(cc.size(Math.max(2 * fa.ins[0] * PX + 1, w) / PX, fa.h));
            for (var k = 0; k < this._stDots.length; k++) this._stDots[k].setVisible(k !== i);
            if (this._stLab) fitW(this._stLab, this._stakeText(i), G.sumStake[2], G.sumStake[3], 0.75);
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx;
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._thFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'th_lb_play', 0, 0, 0);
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
         * Thanh do son mai vien vang hai canh quat Art Deco (gian ngang o man rong, hai dau giu nguyen) + 6 cua tron:
         * DAILY REWARDS / FREE COINS xN / MISSIONS / GAME RULES / PROFILES / SHOP. Mockup KHONG co cham do: cua co viec
         * (DAILY chua nhan, MISSIONS co nhiem vu nhan duoc) thi icon NHUN nhe; DAILY nhan roi thi dau tich xanh.
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            var rw = G.rail[2] + (W - W0);
            var rail = TonkUi.slice('th_lb_rail', rw, V.IMG.th_lb_rail.h * PX, PX);
            rail.setPosition(W / 2, G.rail[1]);
            rail._thFrom = 'b';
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
            // man rong: 6 cua gian deu theo thanh (cua dau giu cho, cua cuoi dich them dx)
            var x0 = G.doors[0][0], x5 = G.doors[5][0], kx = (x5 - x0 + L.dx - L.sx) / (x5 - x0), sx = L.sx;
            this._thDoors = [];
            for (i = 0; i < 6; i++) {
                var x = x0 + sx + (G.doors[i][0] - x0) * kx, y = G.doors[i][1];
                var lx = x0 + sx + (G.labX[i] - x0) * kx;
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._thFrom = 'b';
                this.addChild(hold, 3);
                var ico = new cc.Node();
                hold.addChild(ico, 0);
                var ic = put(ico, 'th_lb_d_' + keys[i], 0, 0, 0);
                var lb = txt(hold, labs[i], G.labSize, lx - x, G.labY - y, { font: POP, color: WHITE, shadowColor: INK_SH }, 2);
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
                    self._hits.push({ rect: cc.rect(d.cx - 62, 4, 124, d.cy + 44 - 4), cb: function () { d.bump(); cb(); } });
                })(d, cbs[i]);
                this._thDoors.push(d);
            }
            this._btDaily = this._thDoors[0];
            this._btVideo = this._thDoors[1];
            this._btMiss = this._thDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dau tich xanh cua popup DAILY (th_pop_dl_check, neu da cat)
            this._dailyTick = null;
            if (V.IMG.th_pop_dl_check) {
                var tk = put(this._thDoors[0].node, 'th_pop_dl_check', 27, 22, 4);
                tk.setScale(PX * 0.55);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            if (this._thChips && this.cfg.chips) fitW(this._thChips, (this.cfg.chips() || []).join(' - '), G.sumChips[2], G.sumChips[3], 0.75);
        },

        _syncDaily: function () {
            var D = this._thDoors;
            if (!D) return;
            var can = CardProfile.canCheckin();
            D[0].setHot(can);
            if (this._dailyTick) this._dailyTick.setVisible(!can);
            var left = CardLobby.AD_MAX_DAY - this._adUsedToday();
            D[1].lb.setString(left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW');
            D[1].icon.setColor(left > 0 ? cc.color(255, 255, 255) : cc.color(130, 130, 130));
            D[2].setHot(CardProfile.missionsClaimable() > 0);
        },

        /**
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_thFrom` (t / b / l / r) bay tu phia do vao.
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
                        // 05/11 lan 3: cham BAT DAU luc sanh con khoa (dang bay vao) - nha tay sau khoa cung khong kich o
                        if (self._thEntering || self._thDownLocked) { self._thDownLocked = false; return; }
                        if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._thFrom;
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
    for (var lk in LB) V.lobby[lk] = LB[lk];

    /* ======================================================================
     * POPUP SANH (mockup tk_daily / tk_missions / tk_bankrupt / tk_profiles / tk_rules) - khung son mai den vien
     * vang bac thang RIENG cua mockup sanh (quat Art Deco dung CANH bang ten, khong o goc khung nhu th_ui_frame) =
     * tam Codex fr_a (9-slice) + fr_b (2 quat, bang ten rong, nut X); manh noi dung cat tu tam dl / ms / bk / pf / ru.
     * Toa do trong bang = PX MOCKUP (anh 1536x1024 day du, x1,728 px / diem, khung 889 = crop y 80) - do bang
     * lob/tbox.py, lob/mplq.py (khop mau quat / dau bang ten / nut X o nhieu ti le).
     * ====================================================================== */
    V.add({
        th_pop_frame: { f: 'pop/frame.webp', w: 1100, h: 547, ins: [250, 150, 250, 150] },
        th_pop_plaque: { f: 'pop/plaque.webp', w: 678, h: 120, ins: [104, 0, 104, 0] },
        th_pop_fan_l: { f: 'pop/fan_l.webp', w: 138, h: 77 },
        th_pop_fan_r: { f: 'pop/fan_r.webp', w: 136, h: 77 },
        th_pop_x: { f: 'pop/x.webp', w: 86, h: 89 },
        th_pop_dl_card: { f: 'pop/dl_card.webp', w: 136, h: 252 },
        th_pop_dl_got: { f: 'pop/dl_got.webp', w: 143, h: 253 },
        th_pop_dl_today: { f: 'pop/dl_today.webp', w: 141, h: 274 },
        th_pop_dl_card7: { f: 'pop/dl_card7.webp', w: 196, h: 281 },
        th_pop_dl_c2: { f: 'pop/dl_c2.webp', w: 108, h: 92 },
        th_pop_dl_c3: { f: 'pop/dl_c3.webp', w: 113, h: 92 },
        th_pop_dl_c4: { f: 'pop/dl_c4.webp', w: 105, h: 92 },
        th_pop_dl_c5: { f: 'pop/dl_c5.webp', w: 111, h: 93 },
        th_pop_dl_c6: { f: 'pop/dl_c6.webp', w: 106, h: 103 },
        th_pop_dl_chest: { f: 'pop/dl_chest.webp', w: 170, h: 151 },
        th_pop_dl_check: { f: 'pop/dl_check.webp', w: 76, h: 70 },
        th_pop_ms_row: { f: 'pop/ms_row.webp', w: 940, h: 125 },
        th_pop_ms_i_win: { f: 'pop/ms_i_win.webp', w: 117, h: 115 },
        th_pop_ms_i_hand: { f: 'pop/ms_i_hand.webp', w: 117, h: 114 },
        th_pop_ms_i_video: { f: 'pop/ms_i_video.webp', w: 114, h: 113 },
        th_pop_ms_coin: { f: 'pop/ms_coin.webp', w: 61, h: 66 },
        th_pop_ms_claim: { f: 'pop/ms_claim.webp', w: 190, h: 70 },
        th_pop_ms_claim_off: { f: 'pop/ms_claim_off.webp', w: 188, h: 70 },
        th_pop_ms_done: { f: 'pop/ms_done.webp', w: 80, h: 80 },
        th_pop_ms_track: { f: 'pop/ms_track.webp', w: 340, h: 30 },
        th_pop_ms_fill: { f: 'pop/ms_fill.webp', w: 340, h: 30 },
        th_pop_ms_rim: { f: 'pop/ms_rim.webp', w: 344, h: 34 },
        th_pop_bk_case: { f: 'pop/bk_case.webp', w: 694, h: 371 },
        th_pop_pf_ring: { f: 'pop/pf_ring.webp', w: 172, h: 171 },
        th_pop_pf_pill: { f: 'pop/pf_pill.webp', w: 264, h: 88 },
        th_pop_pf_card: { f: 'pop/pf_card.webp', w: 656, h: 246 },
        th_pop_ru_wing_l: { f: 'pop/ru_wing_l.webp', w: 129, h: 33 },
        th_pop_ru_wing_r: { f: 'pop/ru_wing_r.webp', w: 132, h: 33 },
        th_pop_ru_div: { f: 'pop/ru_div.webp', w: 12, h: 442 },
        th_pop_ru_lab_l: { f: 'pop/ru_lab_l.webp', w: 145, h: 18 },
        th_pop_ru_lab_r: { f: 'pop/ru_lab_r.webp', w: 146, h: 18 },
        th_pop_ru_foot_l: { f: 'pop/ru_foot_l.webp', w: 131, h: 19 },
        th_pop_ru_foot_r: { f: 'pop/ru_foot_r.webp', w: 134, h: 19 },
        th_pop_ru_prev: { f: 'pop/ru_prev.webp', w: 75, h: 76 },
        th_pop_ru_next: { f: 'pop/ru_next.webp', w: 75, h: 76 }
    });

    var MKP = 1.728;
    function mx(x) { return x / MKP; }
    function my(y) { return 500 - (y - 80) / MKP; }
    /** Co chu Poppins Bold (diem) tu chieu cao chu HOA do tren mockup (px). */
    function capSz(px) { return px / MKP / 0.702; }

    // f = vien vang ngoai cua khung [trai, tren, phai, duoi]; plq = hop anh bang ten [x0, y0, x1, y1, ti le]; fans = tam
    // quat trai / phai [x, y, ti le]; x = nut X [x, y, ti le]; t = chu tieu de [tam x, tam y, cao chu HOA px].
    var PG = {
        daily: { f: [245, 302, 1292, 809], plq: [443, 238, 1094, 353, 1], fans: [[399, 289.5, 1], [1138.5, 289.5, 1]],
                 x: [1256, 324, 1], t: [768.5, 298, 46] },
        miss: { f: [286, 299, 1248, 818], plq: [477.5, 244.3, 1052.5, 332.9, 0.77], fans: [[442.5, 287.5, 0.78], [1091, 285.5, 0.84]],
                x: [1191.5, 315.5, 1.04], t: [765, 282.5, 33] },
        bk: { f: [359, 289, 1175, 815], plq: [477.6, 238.8, 1059.4, 321.6, 0.72], fans: [[435.5, 276, 0.86], [1094.5, 277, 0.82]],
              x: [1137, 309, 0.92], t: [768.5, 276, 32] },
        prof: { f: [406, 277, 1131, 804], plq: [517.5, 215.8, 1017.5, 304.4, 0.77], fans: [[477, 256, 0.82], [1058.5, 256, 0.82]],
                x: [1087, 316.5, 0.86], t: [767.5, 258.5, 37] },
        rules: { f: [160, 176, 1373, 840], fk: 1.18, plq: [424.1, 113.1, 1110.9, 221.2, 0.94], fans: [[368, 158, 1.02], [1169.5, 158, 1.02]],
                 x: [1297, 216.5, 1.06], t: [767.5, 163.5, 49] }
    };
    var TTL = cc.color(252, 226, 150), SHP = cc.color(26, 8, 2);
    var CRM = cc.color(247, 230, 182), GOLDT = cc.color(250, 214, 120), GREY = cc.color(158, 148, 130);

    /**
     * Popup Harlem sanh: V.popup (man toi, cham uu tien co dinh, back cung) + khung 9-slice fr_a + 2 quat + bang ten
     * (9-slice ngang, co theo cao mockup) + chu tieu de Poppins + nut X. Moi toa do = px mockup qua p.at(x, y) (trong
     * p.box, goc = giua man) / p.abs(x, y) (toa do man - xu bay). o: { title, onClose, onEnd(t0, t1) }.
     */
    function pop(layer, cfg, o) {
        o = o || {};
        var f = cfg.f, ox = (layer.W - W0) / 2, i;
        // anh khung: le bong quanh vien vang (do tren tam fr_a: trai 4, tren 10, phai 5, duoi 8 px)
        var fl = f[0] - 4, ft = f[1] - 10, fr = f[2] + 5, fb = f[3] + 8;
        var fw = (fr - fl) / MKP, fh = (fb - ft) / MKP, fcy = my((ft + fb) / 2);
        var p = V.popup(layer, fw, fh, { cy: fcy, noFrame: true });
        var bx = p.cx - ox;
        p.at = function (x, y) { return cc.p(mx(x) - bx, my(y) - fcy); };
        p.abs = function (x, y) { return cc.p(mx(x) + ox, my(y)); };
        p.put = function (key, x, y, z) { var q = p.at(x, y); return put(p.box, key, q.x, q.y, z || 2); };
        p.txt = function (s, size, x, y, so, z) {
            var q = p.at(x, y);
            so = so || {};
            if (!so.font) so.font = POP;
            if (!so.shadowColor) so.shadowColor = SHP;
            return txt(p.box, s, size, q.x, q.y, so, z || 4);
        };
        // khung: 9-slice; fk = ti le vien / bac thang cua mockup do so voi tk_daily (rules ~1,18: vien day hon)
        var fq = p.at((fl + fr) / 2, (ft + fb) / 2), fk = cfg.fk || 1;
        var fs = new cc.Node();
        fs.setScale(fk);
        fs.setPosition(fq.x, fq.y);
        fs.addChild(V.slice9('th_pop_frame', fw / fk, fh / fk));
        p.box.addChild(fs, 0);
        // quat hai ben bang ten: tam anh = tam manh khop + le cat (trai +2 / phai -2, +1,5 px) x ti le
        for (i = 0; i < 2; i++) {
            var fn = cfg.fans[i], k = fn[2];
            var sp = p.put(i ? 'th_pop_fan_r' : 'th_pop_fan_l', fn[0] + (i ? -2 : 2) * k, fn[1] + 1.5 * k, 4);
            sp.setScale(sp.getScale() * k);
        }
        var q = cfg.plq, pq = p.at((q[0] + q[2]) / 2, (q[1] + q[3]) / 2);
        var pl = TonkUi.slice('th_pop_plaque', (q[2] - q[0]) / MKP, (q[3] - q[1]) / MKP, PX * q[4]);
        pl.setPosition(pq.x, pq.y);
        p.box.addChild(pl, 5);
        if (o.title) {
            var T = cfg.t, ts = capSz(T[2]);
            p.ttl = p.txt(o.title, ts, T[0], T[1], { color: TTL, shadowColor: SHP, shDY: 2 }, 6);
            fitW(p.ttl, o.title, ts, ((q[2] - q[0]) - 150 * q[4]) / MKP, 0.6);
        }
        var closed = false;
        var close = function () {
            if (closed) return;
            closed = true;
            p.close();
            if (o.onClose) o.onClose();
        };
        p.node._onBack = close;
        p.node.closePopup = close;
        p.close2 = close;
        p.isClosed = function () { return closed; };
        var a = V.IMG.th_pop_x, xq = p.at(cfg.x[0], cfg.x[1]);
        var xb = V.pill(p.box, 'th_pop_x', '', a.w * PX * cfg.x[2], a.h * PX * cfg.x[2], close, { z: 6 });
        xb.setPosition(xq.x, xq.y);
        if (o.onEnd) {
            var t0 = null;
            var sw = cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: false,
                onTouchBegan: function (t) {
                    if (TonkUi.gone(p.node)) { TonkHarlem.unlisten(sw); return false; }
                    t0 = t.getLocation();
                    return true;
                },
                onTouchEnded: function (t) { if (t0) o.onEnd(t0, t.getLocation()); t0 = null; }
            });
            cc.eventManager.addListener(sw, -55);
            p.node._fixedLs.push(sw);
        }
        p.fx = mx((f[0] + f[2]) / 2) + ox;
        if (TonkUi.popupsOnTop && typeof CardTable !== 'undefined') TonkUi.popupsOnTop(layer, CardTable.Z_POPUP);
        return p;
    }

    /** Nut pill bo kit (V.button: 'orange' / 'plum' / 'black') tam (x, y) px mockup, rong w x cao h px mockup. */
    var BTN_TY = -0.8;      // chu nut thap hon mac dinh kit (1,2) ~2 du: tam chu mockup = tam pill
    function pbtn(p, kind, label, x, y, w, h, size, cb, o) {
        o = o || {};
        var k = (h / MKP) / V.POP.btnH[kind];
        var b = V.button(p.box, kind, label, w / MKP, cb, { h: h / MKP, size: size / k,
                                                            ty: ((o.ty === undefined) ? BTN_TY : o.ty) / k });
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        return b;
    }

    /** Lam xam ca nut pill (CLAIMED). */
    function greyOut(b, c) {
        if (!b || !b.vis) return;
        var kids = b.vis.getChildren();
        for (var i = 0; i < kids.length; i++) if (kids[i] !== b.lb) kids[i].setColor(c || cc.color(120, 120, 120));
    }

    /** Hai vach vang ru_lab (trai / phai) om chu `t` (node chu, tam tai cx, y) - vach gian ngang cho vua `len` px mockup. */
    function sideLines(p, t, cx, y, len, gap) {
        var hw = t.getContentSize().width * t.getScaleX() / 2 * MKP, out = [];
        for (var i = 0; i < 2; i++) {
            var key = i ? 'th_pop_ru_lab_r' : 'th_pop_ru_lab_l', a = V.IMG[key];
            var w0 = a.w / 1.8 * MKP;           // be rong anh tinh ra px mockup
            var lx = i ? cx + hw + gap + len / 2 : cx - hw - gap - len / 2;
            var s = p.put(key, lx, y, 3);
            s.setScaleX(s.getScaleX() * len / w0);
            out.push(s);
        }
        return out;
    }

    /* ---- DAILY REWARDS (tk_daily) ---------------------------------------- */
    var DL = {
        x: [363.5, 494.5, 625, 754.5, 884.5, 1014.5], y: 504,
        got: [-1, -0.5], today: [-0.5, -1.5],                 // tam anh o so voi tam o (le cat)
        card7: [1168, 501], chest: [1167.4, 495.6],
        coin: [[366, 500.1], [497, 500.1], [625, 504.9], [755.5, 503], [883.5, 501.4], [1015, 500.4]],
        check: [7, 8.5],
        dayY: 408.5, dayCap: 22.5, day7: [1166.5, 402.5], day7Cap: 23,
        amtY: 563, amtCap: 26, amt7: [1164.5, 581], amt7Cap: 30,
        line: [768.5, 657], lineSize: 17.8, lineL: 332, lineR: 1207,
        claim: [573, 730, 327, 83, 29], vid: [944, 730, 367, 83, 26.5]
    };

    /** Gio con lai toi nua dem GIO MAY (CardProfile.today doi ngay luc do) - "05:12:33". */
    function untilMidnight() {
        var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
        var two = function (v) { return (v < 10 ? '0' : '') + v; };
        return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
    }

    /** Bam DAILY o sanh LUON mo popup (da nhan hom nay thi popup bao dem nguoc - nhu Gin / Pusoy reskin 03/11). */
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

    /* ---- hieu ung popup (06/11, anh: "Gui daily rewards va profile chua co hieu ung nhu cac game khac") - mau Tongits
     * Fiesta / luat 19: o hien LAN LUOT (bung + mo dan), so dem len, dau tich bat ra, xu nhun, o HOM NAY tho + vet sang
     * cat theo hinh o + sao lap lanh; PROFILES: vong avatar sang tho + sao, so dem len. ---- */

    /** Chu `t` dem tu 0 len `to` (ease-out bac 3) sau `delay` giay trong `dur` giay; fmt(n) -> chuoi. Lich tren chinh node chu. */
    function countUp(t, to, fmt, delay, dur) {
        var e = 0, D = dur || 0.6, d0 = delay || 0, last = 0;
        t.setString(fmt(0));
        // 09/11 (rac moi khung): chi tao chuoi + setString khi SO doi (truoc: moi khung, ca luc cho `delay`)
        t.schedule(function (dt) {
            e += dt;
            var f = Math.max(0, Math.min(1, (e - d0) / D)), v = Math.round(to * (1 - Math.pow(1 - f, 3)));
            if (v !== last) { last = v; t.setString(fmt(v)); }
            if (f >= 1) t.unscheduleAllCallbacks();
        }, 0);
    }
    /** Bat ra (0,2 -> 1,15 -> 1) sau `delay`. */
    function popIn(n, delay) {
        var s0 = n.getScale();
        n.setScale(s0 * 0.2);
        n.setVisible(false);
        n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.show(),
                                cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, s0)));
    }
    /** Nhun len xuong nhe mai mai, lech pha `ph` giay (RepeatForever ngoai cung, tao luc chay). */
    function bob(n, amp, ph) {
        var x = n.getPositionX(), y = n.getPositionY();
        n.runAction(cc.sequence(cc.delayTime(ph || 0), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.8, x, y + amp).easing(cc.easeSineInOut()),
                                                     cc.moveTo(0.8, x, y).easing(cc.easeSineInOut()))));
        })));
    }
    /**
     * Node cat theo HINH anh `ref` (cung khoa `key`): stencil = chinh anh do, nguong alpha 0,5 (ClippingNode stencil ANH -
     * kieu dang chay tren may o Tongits; KHONG dung drawDot). Khong co ClippingNode thi tra `parent`.
     */
    function clipTo(parent, ref, key, z) {
        if (typeof cc.ClippingNode !== 'function') return parent;
        var st = V.img(key);
        st.setPosition(ref.getPosition());
        st.setScale(ref.getScale());
        var cn = new cc.ClippingNode(st);
        cn.setAlphaThreshold(0.5);
        parent.addChild(cn, z);
        return cn;
    }
    /** O HOM NAY: tho to nho + vet sang quet ngang lap lai (cat theo hinh o) + sao lap lanh quanh xu. */
    function dlToday(tile, tn, key) {
        var FX = V.fx, s1 = tile.getScale(), w = tile.getContentSize().width * s1, h = tile.getContentSize().height * s1;
        tile.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () {
            tile.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, s1 * 1.045).easing(cc.easeSineInOut()),
                                                        cc.scaleTo(0.7, s1).easing(cc.easeSineInOut()))));
        })));
        if (FX && FX.sweep) {
            var host = clipTo(tn, tile, key, 8);
            tn.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () {
                tn.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                    FX.sweep(host, tile.getPositionX(), tile.getPositionY(), w * 0.8, h * 0.62, 8, 0);
                }), cc.delayTime(2.2))));
            })));
        }
        if (FX && FX.twinkle) FX.twinkle(tn, 0, h * 0.06, w * 0.8, h * 0.55, 9, 0.32, 0, 0.55, 0.7);
    }

    V.lobby._dailyPopup = function () {
        var self = this, i;
        if (this._dailyPop) return;
        var p = pop(this, PG.daily, { title: 'DAILY REWARDS', onClose: function () { self._dailyPop = null; } });
        this._dailyPop = p;
        var d = CardProfile.checkinInfo(), can = CardProfile.canCheckin();
        // Chua nhan: o TODAY = chuoi + 1 (TgLobby). DA NHAN hom nay: o TODAY = o vua nhan.
        var streak = can ? ((d.day === CardProfile.today() - 1) ? d.streak + 1 : 1) : (d.streak || 1);
        if (streak > 7) streak = 1;
        var R = CardProfile.CHECKIN_REWARD;
        var DIM = cc.color(168, 152, 124);
        var cur = { x: DL.x[0], y: DL.y };
        var plus = function (n) { return '+' + n; };
        for (i = 1; i <= 7; i++) {
            var got = can ? (i < streak) : (i <= streak), today = (i === streak);
            var x = (i === 7) ? DL.card7[0] : DL.x[i - 1], art, tile, amt;
            // moi o = mot node (tam o) -> o hien LAN LUOT (bung + mo dan); manh dat tuong doi tam o (px mockup -> du)
            var tq = p.at(x, (i === 7) ? DL.card7[1] : DL.y), tn = new cc.Node();
            tn.setPosition(tq.x, tq.y);
            tn.setCascadeOpacityEnabled(true);
            p.box.addChild(tn, today ? 3 : 2);
            var tput = (function (tn, tq) {
                return function (key, px, py, z) { var q = p.at(px, py); return put(tn, key, q.x - tq.x, q.y - tq.y, z); };
            })(tn, tq);
            var ttxt = (function (tn, tq) {
                return function (str, size, px, py, so, z) {
                    var q = p.at(px, py);
                    so = so || {};
                    if (!so.font) so.font = POP;
                    if (!so.shadowColor) so.shadowColor = SHP;
                    return txt(tn, str, size, q.x - tq.x, q.y - tq.y, so, z || 5);
                };
            })(tn, tq);
            var d0 = 0.16 + 0.07 * (i - 1), tkey = 'th_pop_dl_card';
            if (i === 7) {
                tile = tput('th_pop_dl_card7', DL.card7[0], DL.card7[1], 0);
                tkey = 'th_pop_dl_card7';
                art = tput('th_pop_dl_chest', DL.chest[0], DL.chest[1], 2);
            } else {
                if (today && can) { tile = tput('th_pop_dl_today', x + DL.today[0], DL.y + DL.today[1], 1); tkey = 'th_pop_dl_today'; }
                else if (got) tile = tput('th_pop_dl_got', x + DL.got[0], DL.y + DL.got[1], 0);
                else tile = tput('th_pop_dl_card', x, DL.y, 0);
                art = tput('th_pop_dl_c' + Math.max(2, i), DL.coin[i - 1][0], DL.coin[i - 1][1], 2);
            }
            if (got) {
                art.setColor(DIM);
                popIn(tput('th_pop_dl_check', x + DL.check[0], ((i === 7) ? DL.chest[1] : DL.y) + DL.check[1], 4), d0 + 0.3);
            }
            var dcol = got ? cc.color(232, 206, 158) : cc.color(250, 236, 180);
            var acol = got ? cc.color(226, 194, 134) : cc.color(250, 232, 150);
            if (i === 7) {
                ttxt('DAY 7', capSz(DL.day7Cap), DL.day7[0], DL.day7[1], { color: dcol });
                amt = ttxt('', capSz(DL.amt7Cap), DL.amt7[0], DL.amt7[1], { color: acol });
            } else {
                ttxt('DAY ' + i, capSz(DL.dayCap), x, DL.dayY, { color: dcol });
                amt = ttxt('', capSz(DL.amtCap), x + 2, DL.amtY, { color: acol });
            }
            countUp(amt, R[i - 1], plus, d0 + 0.1, 0.45);
            tn.setScale(0.55);
            tn.setOpacity(0);
            tn.runAction(cc.sequence(cc.delayTime(d0), cc.spawn(cc.fadeIn(0.18), cc.scaleTo(0.3, 1).easing(cc.easeBackOut()))));
            if (!got) bob(art, 2.2, 0.6 + 0.13 * i);
            if (today && can) dlToday(tile, tn, tkey);
            if (today) cur = { x: x, y: DL.y };
        }
        var line = p.txt('', DL.lineSize, DL.line[0], DL.line[1], { color: CRM });
        var lines = null;
        var setLine = function (s) {
            fitW(line, s, DL.lineSize, (DL.lineR - DL.lineL - 120) / MKP, 0.7);
            var hw = line.getContentSize().width * line.getScaleX() / 2 * MKP;
            var len = Math.max(30, (DL.line[0] - hw - 16) - DL.lineL);
            if (lines) { lines[0].removeFromParent(true); lines[1].removeFromParent(true); }
            lines = sideLines(p, line, DL.line[0], DL.line[1] + 1, len, 16);
        };
        if (!can) {
            // DA NHAN: dem nguoc toi ngay sau + nut CLAIMED xam (bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var tick = function () {
                if (p.isClosed()) return;
                var u = untilMidnight();
                setLine('CLAIMED TODAY - DAY ' + nx + ' (+' + R[nx - 1] + ') IN ' + u.txt);
                if (u.s <= 0 || CardProfile.canCheckin()) {
                    p.close2();
                    if (self._syncDaily) self._syncDaily();
                    self._dailyPopup();
                }
            };
            tick();
            line.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
            var b = pbtn(p, 'orange', 'CLAIMED', DL.line[0], DL.claim[1], DL.claim[2] + 40, DL.claim[3], DL.claim[4] - 2,
                         function () { p.close2(); });
            greyOut(b);
            return;
        }
        setLine('COME BACK EVERY DAY - DAY ' + streak + ' GIVES +' + R[streak - 1]);
        var at = p.abs(cur.x, cur.y);
        var done = function (mul) {
            if (!CardProfile.canCheckin()) return;
            var r = CardProfile.checkin();
            if (mul > 1) CardProfile.addCoins(r.reward * (mul - 1));
            CardProfile.flush();
            self.toast('DAY ' + r.streak + '  +' + (r.reward * mul));
            self._flyCoins(at.x, at.y, Math.min(10, 4 + Math.round(r.reward * mul / 40)), function () { self._sync(); });
        };
        pbtn(p, 'orange', 'CLAIM', DL.claim[0], DL.claim[1], DL.claim[2], DL.claim[3], DL.claim[4],
             function () { p.close2(); done(1); });
        pbtn(p, 'plum', 'x2 VIDEO', DL.vid[0], DL.vid[1], DL.vid[2], DL.vid[3], DL.vid[4], function () {
            p.close2();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        });
    };

    /* ---- DAILY MISSIONS (tk_missions) ------------------------------------ */
    var MS = {
        rows: [449, 569.5, 689.5], rowX: 768, icon: [391, 3], name: [460, -25.5], nameSize: 15.3, nameW: 335,
        bar: [625, 19], barSize: 14.8,
        fillT: 0.75, fillD: 0.22, fillStep: 0.14,       // mo popup: thanh chay 0 -> tien do
        coin: [850.5, 1.5], amt: [884, -2], amtSize: 14.2, amtW: 128,
        btn: [1116, 1.5], btnOff: [1117, 1], claimSize: 18.5, done: [1117.5, 1],
        sub: [767.5, 354], subSize: 20.2, close: [766, 792, 304, 68, 21.8]
    };
    var MS_ICON = { win: 'th_pop_ms_i_win', hand: 'th_pop_ms_i_hand', games: 'th_pop_ms_i_hand', video: 'th_pop_ms_i_video' };

    /** Thanh tien do CHUAN 3 lop Codex cung tam: ranh toi < ruot cam (ProgressTimer kieu THANH) < vien vang rong ruot. */
    function msBar(parent, x, y) {
        put(parent, 'th_pop_ms_track', x, y, 0);
        put(parent, 'th_pop_ms_rim', x, y, 2);
        var pt = new cc.ProgressTimer(TonkUi.sprite('th_pop_ms_fill'));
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
        var p = pop(this, PG.miss, { title: 'DAILY MISSIONS', onClose: function () { self._missPop = null; self._sync(); } });
        this._missPop = p;
        p.txt('NEW MISSIONS EVERY DAY', MS.subSize, MS.sub[0], MS.sub[1], { color: CRM });
        var list = CardProfile.missions();
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = MS.rows[idx];
                p.put('th_pop_ms_row', MS.rowX, ry, 1);
                p.put(MS_ICON[q.kind] || 'th_pop_ms_i_hand', MS.icon[0], ry + MS.icon[1], 3);
                var s = TgLobby.missionText(q);
                var nm = p.txt(s, MS.nameSize, MS.name[0], ry + MS.name[1], { color: q.claimed ? GREY : CRM, ax: 0 });
                fitW(nm, s, MS.nameSize, MS.nameW / MKP, 0.7);
                var row = new cc.Node();
                p.box.addChild(row, 3);
                // anim = lan MO popup: thanh chay 0 -> tien do, hang sau tre hon; so "x / y" dem theo thanh.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = p.at(MS.bar[0], ry + MS.bar[1]);
                    var pt = msBar(row, bq.x, bq.y);
                    var lb = txt(row, '', MS.barSize, bq.x, bq.y + 0.3, { font: POP, color: WHITE, shadowColor: SHP }, 3);
                    var show = function (n) { lb.setString(n + ' / ' + q.need); };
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
                    var cq = p.at(MS.coin[0], ry + MS.coin[1]);
                    var cn = put(row, 'th_pop_ms_coin', cq.x, cq.y, 2);
                    var aq = p.at(MS.amt[0], ry + MS.amt[1]);
                    var as = '+' + q.reward + ' COINS';
                    var am = txt(row, '', MS.amtSize, aq.x, aq.y, { font: POP, color: CRM, ax: 0, shadowColor: SHP }, 3);
                    fitW(am, as, MS.amtSize, MS.amtW / MKP, 0.7);
                    if (q.claimed) {
                        cn.setColor(cc.color(150, 140, 120));
                        am.setColor(GREY);
                        var dq = p.at(MS.done[0], ry + MS.done[1]);
                        var tk = put(row, 'th_pop_ms_done', dq.x, dq.y, 3);
                        var s0 = tk.getScale();
                        tk.setScale(s0 * 0.2);
                        tk.runAction(cc.sequence(cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, s0)));
                    }
                };
                build(true);
                if (q.claimed) return;
                var on = q.got >= q.need, key = on ? 'th_pop_ms_claim' : 'th_pop_ms_claim_off', a = V.IMG[key];
                var claim = function () {
                    if (q.claimed) return;
                    var gotC = CardProfile.missionClaim(idx);
                    if (!gotC) { self.toast('NOT DONE YET'); return; }
                    self.toast('+' + gotC + ' COINS');
                    b.setVisible(false);
                    nm.setColor(GREY);
                    build();
                    var ab = p.abs(MS.btn[0], ry);
                    self._flyCoins(ab.x, ab.y, Math.min(10, 4 + Math.round(gotC / 40)), function () { self._sync(); });
                };
                var b = V.pill(p.box, key, 'CLAIM', a.w * PX, a.h * PX, claim,
                               { size: MS.claimSize, color: on ? WHITE : cc.color(186, 186, 186),
                                 shadowColor: on ? cc.color(90, 30, 0) : cc.color(30, 30, 30), shDY: 1.5, ty: 0.8, z: 4 });
                var bq2 = p.at(MS.btn[0], ry + (on ? MS.btn[1] : MS.btnOff[1]));
                b.setPosition(bq2.x, bq2.y);
                b._thClaim = claim;
            })(list[i], i);
        }
        pbtn(p, 'black', 'CLOSE', MS.close[0], MS.close[1], MS.close[2], MS.close[3], MS.close[4], function () { p.close2(); });
    };

    /* ---- BANKRUPT SUPPORT (tk_bankrupt) ----------------------------------- */
    var BK = {
        case_: [763, 477], head: [767, 365, 35], amt: [761, 552, 68], line: [769, 663.5, 20],
        claim: [589, 734, 319, 79, 28], vid: [936, 734, 339, 79, 25.5]
    };

    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        var p = pop(this, PG.bk, { title: 'BANKRUPT SUPPORT', onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        p.put('th_pop_bk_case', BK.case_[0], BK.case_[1], 2);
        p.txt('OUT OF COINS?', capSz(BK.head[2]), BK.head[0], BK.head[1], { color: cc.color(250, 232, 170) }, 4);
        p.txt('+' + TgKit.SUPPORT_COINS, capSz(BK.amt[2]), BK.amt[0], BK.amt[1],
              { color: cc.color(255, 208, 84), shadowColor: cc.color(70, 26, 0), outline: cc.color(120, 48, 0), outlineW: 2.5 }, 5);
        p.txt('ONCE A DAY - GET BACK IN THE GAME', BK.line[2], BK.line[0], BK.line[1], { color: CRM });
        var at = p.abs(BK.case_[0], BK.case_[1]);
        var done = function (mul) {
            if (CardProfile.supportClaimed()) return;
            CardProfile.noteSupport();
            CardProfile.addCoins(TgKit.SUPPORT_COINS * mul);
            CardProfile.flush();
            self.toast('+' + (TgKit.SUPPORT_COINS * mul) + ' COINS');
            self._flyCoins(at.x, at.y, Math.min(10, 6 + 2 * mul), function () { self._sync(); });
        };
        pbtn(p, 'orange', 'CLAIM', BK.claim[0], BK.claim[1], BK.claim[2], BK.claim[3], BK.claim[4], function () { p.close2(); done(1); });
        pbtn(p, 'plum', 'x2 VIDEO', BK.vid[0], BK.vid[1], BK.vid[2], BK.vid[3], BK.vid[4], function () {
            p.close2();
            CardAds.reward('card_support_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        });
    };

    /* ---- NOT ENOUGH COINS (10/11) ----------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay. Khung = BANKRUPT SUPPORT (PG.bk), hop vang RONG (th_ui_case - nhu OUT OF COINS trong
     * ban, quang + tia cam ve san trong anh) ben trai bat vao, hai dong TABLE NEEDS / YOU HAVE (so dem len, so
     * cua minh DO), dong goi y (con thieu bao nhieu | het duong: dem nguoc toi qua moi) + 1-2 nut o.acts (choi ban re hon /
     * daily / ho tro / video / CLOSE). Bam nut: dong popup TRUOC roi act.run(x, y) - video thi xu bay tu nut. Daily / ho tro
     * chi mo qua nut, khong tu bat nua.
     */
    /*
     * 10/11 (anh: "ghep popup phai that khop voi demo, text va icon trong button can chinh giua"): so do tren demo Codex
     * gen/ne_demo/demo_tonk.png (khop mau tung manh + chong 50 %). Toa do = px demo trong khung PG.bk (vien vang 359..1175 x
     * 289..815, tam x 767). Demo ve nhan / dong goi y bang Montserrat ExtraBold TRANG (ti le rong / cao chu khop 10,16 /
     * 17,6; Poppins hep hon 13 %), so van Poppins (rong khop). Nut cao hon (cam 74 -> 78,5 px mat, man 71 -> 78,5), chu nut
     * khong bi thu: co vua mat nut, le moi ben ~20 du.
     */
    var NE = {
        art: [577.5, 495.5], artK: 0.996,
        // labDY: nhan cao hon tam dong 2,5 px (demo: nhan ngang tam so; Montserrat nam thap hon Poppins cung tam)
        r1: 446, r2: 533, labX: 957.5, labDY: -2.5, labSize: 17.6, labW: 130, coinX: 993, coin: 28.5, valX: 1024, valSize: 30,
        valW: 84, line: [772, 627.5], lineSize: 21, lineW: 420,
        // nut [tam x, tam y, rong px]; cao px theo loai (mat nut hien ra = demo); chu co `size` du, cach mep MAT >= pad du
        one: [767, 723.5, 390], two: [[587, 723.5, 341], [949, 723.5, 355]],
        h: { orange: 84, black: 84, plumv: 87.5 }, size: { orange: 18.9, black: 18.9, plumv: 20 }, pad: 15,
        // ty = lech doc chu (du, do btn_center.py: chu nam dung tam doc MAT nut); tx = chinh ngang muc chu
        ty: { orange: 0.05, black: 0.36, plumv: -0.2 }, tx: { orange: -0.3, black: 0, plumv: -0.6 },
        // nut video = pill man TRON th_ui_btn_plumv + huy hieu rieng th_ui_vid_badge: [chu | khe gap | huy hieu] MOT cum can
        // giua mat nut; vbw = rong huy hieu NHIN THAY (du, demo 26,6), vbY = huy hieu lech doc (du, + = len)
        vbw: 26.6, vbY: -0.3, gap: 8.7
    };
    var NE_FONT = V.FONT;      // Montserrat ExtraBold (chu nut cung font)

    /**
     * Chu nut vua MAT nut va can giua: nut cam / den -> chu giua mat (le >= NE.pad du); nut video (plumv) -> cum
     * [chu | khe | huy hieu rieng] co tam = tam mat nut. B = [x, y, w]; moi so trong he nut (truoc khi co k).
     */
    function neFit(bt, kind, label, B) {
        var k = bt.getScale(), W = (B[2] / MKP) / k, t = bt.lb, tx = 0;
        if (kind === 'plumv') {
            var bw = NE.vbw / k, gp = NE.gap / k;
            fitW(t, label, NE.size[kind] / k, W - 2 * NE.pad / k - bw - gp, 0.55);
            var tw = t.getContentSize().width * t.getScale(), gw = tw + gp + bw;
            tx = (tw - gw) / 2;
            var bd = V.img('th_ui_vid_badge');
            bd.setScale(bd.getScale() * bw / (54 * PX));
            bd.setPosition((gw - bw) / 2, NE.vbY / k);
            bt.vis.addChild(bd, 3);
        } else {
            fitW(t, label, NE.size[kind] / k, W - 2 * NE.pad / k, 0.55);
        }
        t.setPositionX(tx + NE.tx[kind] / k);
    }

    /** Nut chinh tho nhe (sau khi bat ra xong): scale goc `s0` (lay TRUOC popIn). RepeatForever ngoai cung, tao luc chay. */
    function neBreathe(n, s0, delay) {
        n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, s0 * 1.04).easing(cc.easeSineInOut()),
                                                     cc.scaleTo(0.55, s0).easing(cc.easeSineInOut()), cc.delayTime(0.45))));
        })));
    }

    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var p = pop(this, PG.bk, { title: 'NOT ENOUGH COINS', onClose: function () { self._nePop = null; } });
        this._nePop = p;
        // hop vang rong bat vao; quang vang am + tia mo ve SAN trong case.webp (10/11 Codex ve lai: quang nam tron trong anh,
        // nen trong suot - khong con hinh chu nhat toi). Demo khong co sao lap lanh.
        if (V.IMG.th_ui_case) {
            var art = p.put('th_ui_case', NE.art[0], NE.art[1], 2);
            art.setScale(art.getScale() * NE.artK);
            popIn(art, 0.12);
        }
        // hai dong so: nhan (canh phai) | dong xu | so (canh trai) - so dem len, YOU HAVE do
        var rows = [['TABLE NEEDS', o.need, WHITE], ['YOU HAVE', o.have, NE_RED]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, gq = p.at(NE.labX, ry), gr = new cc.Node();
            gr.setPosition(gq.x, gq.y);
            p.box.addChild(gr, 4);
            var lb = txt(gr, '', NE.labSize, 0, -NE.labDY / MKP, { font: NE_FONT, color: WHITE, shadowColor: SHP, ax: 1 }, 2);
            fitW(lb, rows[k][0], NE.labSize, NE.labW, 0.7);
            var cn = put(gr, 'th_pop_ms_coin', (NE.coinX - NE.labX) / MKP, 0, 1);
            cn.setScale(NE.coin / V.IMG.th_pop_ms_coin.w);
            var vl = txt(gr, '', NE.valSize, (NE.valX - NE.labX) / MKP, 0, { font: POP, color: rows[k][2], shadowColor: SHP, ax: 0 }, 2);
            fitW(vl, commas(rows[k][1]), NE.valSize, NE.valW, 0.6);
            popIn(gr, 0.22 + 0.12 * k);
            countUp(vl, rows[k][1], commas, 0.4 + 0.12 * k, 0.5);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.lineSize, NE.line[0], NE.line[1], { font: NE_FONT, color: WHITE }, 4);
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
        popIn(ln, 0.5);
        // nut: nut dau (khong phai video) = cam tho; nut thu hai / CLOSE = den; video = man TRON + huy hieu rieng (plumv)
        var acts = o.acts.slice(0, 2), big = false;
        for (k = 0; k < acts.length; k++) {
            (function (a, B, d) {
                var kind = a.ad ? 'plumv' : (a.id === 'wait' || big) ? 'black' : 'orange';
                if (kind === 'orange') big = true;
                var at = p.abs(B[0], B[1]);
                var cb = function () { p.close2(); a.run(at.x, at.y); };
                var bt = pbtn(p, kind, a.label, B[0], B[1], B[2], NE.h[kind], NE.size[kind], cb, { ty: NE.ty[kind] });
                neFit(bt, kind, a.label, B);
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                var s0 = bt.getScale();
                popIn(bt, d);
                if (kind === 'orange') neBreathe(bt, s0, d + 0.32);
            })(acts[k], acts.length === 1 ? NE.one : NE.two[k], 0.6 + 0.08 * k);
        }
    };

    /* ---- PROFILES (tk_profiles) ------------------------------------------- */
    var PF = {
        ring: [641.5, 382], av: 81, you: [750, 341.5, 33], pill: [861.5, 410], num: [902, 407.5, 22], numW: 150,
        card: [768, 576], labX: 590, valX: 1040, rows: [495.5, 549, 602, 655], labCap: 22, valCap: 28, labW: 300, valW: 170,
        close: [767, 733, 303, 67, 23.4]
    };

    /** Hien mo dan + truot len 8 du sau `delay` (hang so lieu PROFILES). */
    function slideIn(n, delay) {
        var x = n.getPositionX(), y = n.getPositionY();
        n.setOpacity(0);
        n.setPositionY(y - 8);
        n.runAction(cc.sequence(cc.delayTime(delay || 0),
                                cc.spawn(cc.fadeIn(0.22), cc.moveTo(0.26, x, y).easing(cc.easeSineOut()))));
    }

    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        // so lieu THAT: TonkLobby cfg.rows() (Matches played / Won / Win rate / Most coins - CardProfile.stats('tonk'))
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var p = pop(this, PG.prof, { title: 'PROFILES', onClose: function () { self._sheet = null; } });
        // `_sheet` = co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close2(); } };
        var q = p.at(PF.ring[0], PF.ring[1]);
        var av = TonkUi.icon('avatar_me', PF.av, PF.av);
        av.setPosition(q.x, q.y);
        p.box.addChild(av, 2);
        var ring = p.put('th_pop_pf_ring', PF.ring[0], PF.ring[1], 3);
        // 06/11 (luat 19, mau Tongits): vong avatar SANG - qua cau cam cong sang sau vong tho nhip + sao lap lanh quanh
        // vong; avatar + vong bat ra
        var FX = V.fx;
        if (FX && V.IMG.th_fx_orb) {
            var orb = FX.additive(V.img('th_fx_orb'));
            orb.setColor(cc.color(255, 176, 84));
            orb.setScale(orb.getScale() * (PF.av * 1.75) / (V.IMG.th_fx_orb.w * PX));
            orb.setPosition(q.x, q.y);
            orb.setOpacity(0);
            p.box.addChild(orb, 1);
            orb.runAction(cc.sequence(cc.delayTime(0.25), cc.fadeTo(0.3, 200), cc.callFunc(function () {
                orb.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 110).easing(cc.easeSineInOut()),
                                                           cc.fadeTo(0.9, 210).easing(cc.easeSineInOut()))));
            })));
            if (FX.twinkle) FX.twinkle(p.box, q.x, q.y, PF.av * 1.25, PF.av * 1.25, 4, 0.45, 0, 0.55, 0.5);
        }
        popIn(av, 0.08);
        popIn(ring, 0.08);
        p.txt('YOU', capSz(PF.you[2]), PF.you[0], PF.you[1], { color: cc.color(248, 224, 172), ax: 0 });
        p.put('th_pop_pf_pill', PF.pill[0], PF.pill[1], 2);
        var num = p.txt('', capSz(PF.num[2]), PF.num[0], PF.num[1], { color: CRM });
        fitW(num, commas(CardProfile.coins()), capSz(PF.num[2]), PF.numW / MKP, 0.6);
        countUp(num, CardProfile.coins(), commas, 0.15, 0.7);
        p.put('th_pop_pf_card', PF.card[0], PF.card[1], 1);
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var ls = ('' + rows[i][0]).toUpperCase(), vs = (typeof rows[i][1] === 'number') ? commas(rows[i][1]) : '' + rows[i][1];
            var lb = p.txt('', capSz(PF.labCap), PF.labX, PF.rows[i], { color: cc.color(246, 226, 180), ax: 0 });
            fitW(lb, ls, capSz(PF.labCap), PF.labW / MKP, 0.7);
            var vl = p.txt('', capSz(PF.valCap), PF.valX, PF.rows[i], { color: WHITE, ax: 1 });
            fitW(vl, vs, capSz(PF.valCap), PF.valW / MKP, 0.6);
            // vao: so nguyen dem len tu 0 (hang sau tre hon); nhan + so truot nhe tu duoi len
            if (typeof rows[i][1] === 'number' && rows[i][1] > 0) countUp(vl, rows[i][1], commas, 0.18 + i * 0.07, 0.55);
            slideIn(lb, 0.12 + i * 0.07);
            slideIn(vl, 0.12 + i * 0.07);
        }
        pbtn(p, 'black', 'CLOSE', PF.close[0], PF.close[1], PF.close[2], PF.close[3], PF.close[4], function () { p.close2(); });
    };

    /* ---- GAME RULES (tk_rules) - dung chung SANH + BAN -------------------- *
     * Mockup trang 2 (DROP & TONK): hai cot - tieu de cam "3. DROP" / "4. TONK", doan chu kem, nhan giua hai vach vang,
     * 5 la THAT (CardSprite, bo bai Harlem), dong cong diem; vach doc giua; duoi: < 2 / 3 > + CLOSE.
     * NOI DUNG viet lai tu HANG SO THAT (TonkDefs.RULES / PAY / DROP_*, TgKit.MATCH_REWARD, COIN_TONK_BONUS) - khong
     * chep chu mockup: mockup ghi "lowest total wins the stake from all" (sai: drop dung an PAY.DROP x cuoc TUNG nguoi)
     * va thieu tonk "11 diem tro xuong ngay sau khi chia" (TonkDefs.RULES.tonkLow). TonkTable.RULES_PAGES cung thieu dong
     * tonkLow - bang nay khong doc RULES_PAGES.
     */
    var RU = {
        sub: [770, 249, 28.8], wingGap: 28, div: [768, 508],
        col: [492, 1052], colW: [462, 476], headDx: [-4.5, -18], top: 312, headSize: 31, paraSize: 16, lh: 31.5,
        labSize: 20.6, cardW: 87, cardH: 125, noteSize: 19,
        prev: [665, 772], next: [865.5, 772], page: [767, 770, 25], close: [1190, 764, 216, 68, 20]
    };
    var RU_ORG = cc.color(236, 112, 30), RU_SUB = cc.color(250, 226, 174), RU_BODY = cc.color(246, 230, 186),
        RU_NOTE = cc.color(248, 214, 128);

    /** Noi dung 3 trang luat Tonk tu hang so that. Moi trang: { title, cols: [[muc...], [muc...]] }. */
    function tonkPages() {
        var C = TgKit.card, R = TonkDefs.RULES || {}, P = TonkDefs.PAY || {}, D = P.DROP || 2;
        var x = function (n) { return n === 2 ? 'double' : n + ' x stake'; };
        var tonk = [];
        if (R.tonkHigh) tonk.push('49 or 50 points');
        if (R.tonkLow) tonk.push(R.tonkLow + ' or less');
        var MR = TgKit.MATCH_REWARD || { win: 120, second: 40 };
        return [
            { title: 'SPREADS & TURN', cols: [
                [{ h: '1. SPREADS' },
                 { t: 'A spread is 3 or more cards laid face up. Spread cards stop counting against you. ' +
                      'Points: A~=~1, 2-10 face value, J~Q~K~=~10.' },
                 { pair: [{ lab: 'SET', cards: [C(0, 8), C(1, 8), C(3, 8)], note: 'three or four of a rank' },
                          { lab: 'RUN', cards: [C(2, 9), C(2, 10), C(2, 11)], note: 'three or more in a row, one suit' }] }],
                [{ h: '2. YOUR TURN' },
                 { t: 'DRAW from the stock or take the discard, then SPREAD or HIT if you want, then DISCARD one card. ' +
                      'Empty your hand and you win the hand at once.' },
                 { lab: 'HIT', cards: [C(3, 3), C(3, 4), C(3, 5), C(3, 6)], k: 0.56, noteSize: 15,
                   note: R.hitOpponent === false ? 'add a card onto your own spread' : 'add a card onto any spread - yours or theirs' }]
            ] },
            { title: 'DROP & TONK', cols: [
                [{ h: '3. DROP' },
                 { t: 'Before drawing you may DROP - everyone reveals. Lowest total alone wins ' + D + ' x stake from each ' +
                      'player. Tie or beaten? You pay each of them ' + D + ' x stake.' },
                 { lab: 'DROP?', cards: [C(0, 0), C(1, 1), C(2, 2), C(3, 0), C(0, 3)], note: '1 + 2 + 3 + 1 + 4 = 11' }],
                [{ h: '4. TONK' },
                 { lab: 'TONK!', cards: [C(0, 12), C(1, 12), C(2, 11), C(3, 10), C(0, 8)], note: '10 + 10 + 10 + 10 + 9 = 49',
                   noteGold: true, cw: 94, step: 104 },
                 { t: tonk.join(' - or ') + ' - right after the deal wins at once. Everyone pays ' + x(P.TONK || 2) + '.' }]
            ] },
            { title: 'COINS', cols: [
                [{ h: '5. PAYOUTS' },
                 { t: 'Every hand pays in stakes - each loser pays, the winner takes the lot.' },
                 { rows: [['Tonk on the deal', (P.TONK || 2) + ' x stake'],
                          ['Going out', (P.GO_OUT || 2) + ' x stake'],
                          ['Good drop', D + ' x from each'],
                          ['Caught drop', 'you pay ' + D + ' x each'],
                          ['Stock runs out', (P.DECK_OUT || 1) + ' x stake']] }],
                [{ h: '6. THE MATCH' },
                 { t: 'A match is ' + TonkDefs.MATCH_HANDS + ' hands. Most coins won over the match takes ' + MR.win +
                      ' coins, second place ' + MR.second + '. Win by TONK on the deal: +' + (TonkDefs.COIN_TONK_BONUS || 0) +
                      ' bonus coins.' },
                 { h: '7. DROP LOCK', small: true },
                 { t: 'No drop on the first round. Spreading locks YOUR drop for ' + TonkDefs.DROP_LOCK_TURNS +
                      ' of your own turns (the padlock counts down); a hit adds 1 turn to the spread owner\'s lock.' }]
            ] }
        ];
    }

    /** Chu nhieu dong CAN GIUA tu xuong dong theo maxW px mockup; dong dau tam tai yTop + lh/2. Tra so dong. */
    function ruPara(p, body, s, size, cx, yTop, maxW, lh, col) {
        var probe = V.text('', size, { font: POP });
        body.addChild(probe);
        var meas = function (t) { probe.setString(t); return probe.getContentSize().width * MKP; };
        var ws = ('' + s).split(' '), lines = [], cur = '', i;
        for (i = 0; i < ws.length; i++) {
            var tryS = cur ? cur + ' ' + ws[i] : ws[i];
            if (cur && meas(tryS.replace(/~/g, ' ')) > maxW) { lines.push(cur); cur = ws[i]; } else cur = tryS;
        }
        if (cur) lines.push(cur);
        probe.removeFromParent(true);
        for (i = 0; i < lines.length; i++) {
            var q = p.at(cx, yTop + lh * (i + 0.5));
            txt(body, lines[i].replace(/~/g, ' '), size, q.x, q.y, { font: POP, color: col || RU_BODY, shadowColor: SHP }, 3);
        }
        return lines.length;
    }

    /** Hang la THAT tam cx, mep tren yTop (px mockup), la rong w px, buoc step px. */
    function ruCards(p, body, cards, cx, yTop, w, step) {
        var k = (w / MKP) / CardSprite.W, h = CardSprite.H * k * MKP, n = cards.length;
        for (var i = 0; i < n; i++) {
            var q = p.at(cx + (i - (n - 1) / 2) * step, yTop + h / 2);
            var sp = new CardSprite(cards[i], true);
            sp.setScale(k);
            sp.setPosition(q.x, q.y);
            body.addChild(sp, 4 + i);
        }
        return h;
    }

    /** Nhan (DROP? / TONK!) giua hai vach vang. */
    function ruLabel(p, body, s, cx, y, size) {
        var q = p.at(cx, y);
        var t = txt(body, s, size, q.x, q.y, { font: POP, color: RU_SUB, shadowColor: SHP }, 4);
        var hw = t.getContentSize().width / 2 * MKP;
        for (var i = 0; i < 2; i++) {
            var key = i ? 'th_pop_ru_lab_r' : 'th_pop_ru_lab_l', a = V.IMG[key], w0 = a.w / 1.8 * MKP, len = 120;
            var lq = p.at(i ? cx + hw + 8 + len / 2 : cx - hw - 8 - len / 2, y + 1);
            var sp = put(body, key, lq.x, lq.y, 3);
            sp.setScaleX(sp.getScaleX() * len / w0);
        }
        return t;
    }

    /** Xep mot cot luat tu tren xuong (px mockup): tieu de cam / doan chu / nhan + la + ghi chu / cap nhan / bang. */
    function ruCol(p, body, items, cx, w, hdx) {
        var y = RU.top, prev = null, i, j;
        for (i = 0; i < items.length; i++) {
            var it = items[i];
            if (it.h !== undefined) {
                var hs = it.small ? RU.headSize * 0.72 : RU.headSize;
                var hy = prev ? y + (it.small ? 30 : 40) : RU.top;
                var hq = p.at(cx + (hdx || 0), hy);
                txt(body, it.h, hs, hq.x, hq.y, { font: POP, color: RU_ORG, shadowColor: SHP }, 4);
                y = hy + hs * MKP * 0.42;
                prev = 'h';
            } else if (it.t !== undefined) {
                var top = y + (prev === 'h' ? 9 : prev === 'note' ? 22 : prev ? 10 : 0);
                var n = ruPara(p, body, it.t, RU.paraSize, cx, top, w, RU.lh, RU_BODY);
                y = top + n * RU.lh;
                prev = 't';
            } else if (it.cards) {
                var ly = y + (prev === 'h' ? 41.5 : 28.5);
                ruLabel(p, body, it.lab, cx, ly, RU.labSize);
                var cw = it.cw || RU.cardW * (it.k ? it.k / 0.699 : 1), step = it.step || cw * 1.08;
                var ch = ruCards(p, body, it.cards, cx, ly + 32, cw, step);
                y = ly + 32 + ch;
                if (it.note) {
                    var ns = it.noteSize || (it.noteGold ? 17.4 : RU.noteSize), nlh = ns * MKP * 1.25;
                    var nl0 = ruPara(p, body, it.note, ns, cx, y + 27 - nlh / 2, w, nlh, it.noteGold ? RU_NOTE : RU_BODY);
                    y += 39 + (nl0 - 1) * nlh;
                    prev = 'note';
                } else prev = 'cards';
            } else if (it.pair) {
                // hai nhom nho canh nhau (SET | RUN): nhan, 3 la nho, ghi chu 2 dong
                var py = y + 34, gx = [cx - w / 4 - 4, cx + w / 4 + 4], maxY = py;
                for (j = 0; j < it.pair.length && j < 2; j++) {
                    var b = it.pair[j], bq = p.at(gx[j], py);
                    txt(body, b.lab, RU.labSize * 0.9, bq.x, bq.y, { font: POP, color: RU_SUB, shadowColor: SHP }, 4);
                    var h2 = ruCards(p, body, b.cards, gx[j], py + 22, 62, 66);
                    var nl = ruPara(p, body, b.note, 13.5, gx[j], py + 22 + h2 + 6, w / 2 - 16, 24, RU_NOTE);
                    maxY = Math.max(maxY, py + 22 + h2 + 6 + nl * 24);
                }
                y = maxY;
                prev = 'note';
            } else if (it.rows) {
                var ry = y + 14;
                for (j = 0; j < it.rows.length; j++) {
                    var rq = p.at(cx - w / 2 + 6, ry + RU.lh * (j + 0.5)), vq = p.at(cx + w / 2 - 6, ry + RU.lh * (j + 0.5));
                    txt(body, it.rows[j][0], 15.5, rq.x, rq.y, { font: POP, color: RU_BODY, ax: 0, shadowColor: SHP }, 3);
                    txt(body, it.rows[j][1], 15.5, vq.x, vq.y, { font: POP, color: RU_NOTE, ax: 1, shadowColor: SHP }, 3);
                }
                y = ry + it.rows.length * RU.lh;
                prev = 't';
            }
        }
    }

    /**
     * Bang luat Harlem 3 trang (sanh + ban: TonkLobby._openRules / TonkHarlemTable._tgRules). Vuot ngang / < > = lat
     * trang (vong tron), cham ngoai khung = dong. Dat `layer._thRules` = p (p.turn(d)).
     */
    V.openRules = function (layer) {
        if (!layer || layer._thRules) return null;
        var pages = tonkPages(), page = 0, body = null, p;
        var turn = function (d) {
            page = (page + d + pages.length) % pages.length;
            render();
            if (body) {
                var x0 = body.getPositionX();
                body.setPositionX(x0 + (d > 0 ? 44 : -44));
                body.runAction(cc.moveTo(0.16, x0, body.getPositionY()).easing(cc.easeSineOut()));
            }
        };
        p = pop(layer, PG.rules, {
            title: 'GAME RULES',
            onClose: function () { layer._thRules = null; },
            onEnd: function (a, b) {
                var dx = b.x - a.x, dy = b.y - a.y;
                if (Math.abs(dx) >= 40 && Math.abs(dx) >= Math.abs(dy) * 1.2) { turn(dx < 0 ? 1 : -1); return; }
                if (Math.abs(a.x - p.fx) > p.w / 2 || Math.abs(a.y - p.cy) > p.h / 2) p.close2();
            }
        });
        layer._thRules = p;
        p.turn = function (d) { turn(d); };
        var sub = p.txt('', RU.sub[2], RU.sub[0], RU.sub[1], { color: RU_SUB }, 4);
        var sq = p.at(RU.sub[0], RU.sub[1]);
        var wl = p.put('th_pop_ru_wing_l', 0, RU.sub[1] + 7, 3), wr = p.put('th_pop_ru_wing_r', 0, RU.sub[1] + 7, 3);
        p.put('th_pop_ru_div', RU.div[0], RU.div[1], 2);
        var lbPage = p.txt('', capSz(RU.page[2]), RU.page[0], RU.page[1], { color: cc.color(245, 200, 96) }, 5);
        var a1 = V.IMG.th_pop_ru_prev, a2 = V.IMG.th_pop_ru_next;
        var bp = V.pill(p.box, 'th_pop_ru_prev', '', a1.w * PX, a1.h * PX, function () { turn(-1); }, { z: 5 });
        var bn = V.pill(p.box, 'th_pop_ru_next', '', a2.w * PX, a2.h * PX, function () { turn(1); }, { z: 5 });
        var q1 = p.at(RU.prev[0], RU.prev[1]), q2 = p.at(RU.next[0], RU.next[1]);
        bp.setPosition(q1.x, q1.y);
        bn.setPosition(q2.x, q2.y);
        // vach vang hai ben "< 2 / 3 >" (ru_foot) dat theo vi tri mockup
        p.put('th_pop_ru_foot_l', 560, 772, 3);
        p.put('th_pop_ru_foot_r', 974.5, 772, 3);
        pbtn(p, 'black', 'CLOSE', RU.close[0], RU.close[1], RU.close[2], RU.close[3], RU.close[4], function () { p.close2(); });
        var render = function () {
            var pg = pages[page];
            sub.setString(pg.title);
            var hw = sub.getContentSize().width / 2, g = RU.wingGap / MKP;
            wl.setPositionX(sq.x - hw - g - V.IMG.th_pop_ru_wing_l.w * PX / 2);
            wr.setPositionX(sq.x + hw + g - 3 / MKP + V.IMG.th_pop_ru_wing_r.w * PX / 2);
            lbPage.setString((page + 1) + ' / ' + pages.length);
            if (body) body.removeFromParent(true);
            body = new cc.Node();
            p.box.addChild(body, 3);
            ruCol(p, body, pg.cols[0], RU.col[0], RU.colW[0], RU.headDx[0]);
            ruCol(p, body, pg.cols[1], RU.col[1], RU.colW[1], RU.headDx[1]);
        };
        render();
        return p.node;
    };

    /* ---- NPC SONG (tonk-reskin-art/lob/npc: s0_static -> s1_align -> s2_keys -> s3_head -> s4_cut -> s5_js; xem s6_prev) ---- */
    V.add({
        th_lb_npcfx: { f: 'lobby/npcfx.webp', w: 595, h: 962 }
    });

    /**
     * Toa do = diem thiet ke TUONG DOI goc than (G.npc = giua mep day sprite than, y len): head = tam dau cung, band =
     * tam dai co, piv = truc quay (chan co), eye / mouth = tam manh mat / mieng, st = tam manh TINH quat bai + gang tay
     * (ve de len dau - dau nghieng chui duoi la bai). ang = goc 9 khung dai co (do, + = chieu kim dong ho = setRotation +).
     * R = o [x, y, w, h] (px) cua tung manh trong tam npcfx.webp. SWAY = chu ky lac dau (giay).
     */
    V.NPC = {
        head: [-46.67, 319.44], band: [-46.67, 240.56], piv: [15.92, 245.21], eye: [-22.50, 308.33], mouth: [-13.89, 280.83],
        st: [-100.56, 252.22],
        ang: [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6],
        R: {
            hdr: [0, 0, 375, 222], st: [377, 606, 177, 122], hb0: [0, 224, 375, 80], hb1: [0, 306, 375, 80],
            hb2: [0, 388, 375, 80], hb3: [0, 470, 375, 80], hb4: [0, 552, 375, 80], hb5: [0, 634, 375, 80],
            hb6: [0, 716, 375, 80], hb7: [0, 798, 375, 80], hb8: [0, 880, 375, 80], ey_b1: [377, 0, 108, 66],
            ey_k1: [377, 136, 108, 66], ey_b2: [487, 0, 108, 66], ey_k2: [487, 136, 108, 66], ey_w1: [377, 408, 108, 66],
            ey_w2: [487, 408, 108, 66], ey_k3: [377, 204, 108, 66], ey_g1: [377, 68, 108, 66], ey_g2: [487, 68, 108, 66],
            ey_k4: [487, 204, 108, 66], ey_l1: [487, 272, 108, 66], ey_l2: [377, 340, 108, 66], ey_l3: [487, 340, 108, 66],
            ey_k5: [377, 272, 108, 66], mo_l1: [462, 476, 83, 63], mo_l2: [377, 541, 83, 63], mo_l3: [462, 541, 83, 63],
            mo_k5: [377, 476, 83, 63]
        },
        SWAY: 6.2,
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
     * NPC SONG (anh 03/11: "NPC luon co frame dong, nhu Gin / Pusoy"): goi tu _buildNpc voi `hold` (than tinh da gan).
     *  - DAU CUNG 'hdr' (dau + braids tren cam + bong tai + kep hoa) QUAY LIEN TUC quanh chan co (V.NPC.piv) theo hinh
     *    sin chu ky V.NPC.SWAY; DAI CO 'hb0..8' (co + duoi braids + vai uon theo goc) HOA dan giua 2 khung ke.
     *  - mat / mieng = manh nho (ey_* / mo_*) tren nut `face` (quay cung dau cung); khung giua do RIFE noi suy tu to
     *    bieu cam Codex - nhip V.NPC.SEQ; doi manh = HOA ~0,06 s. Moi khung hinh tinh lai (hold.schedule), khong bat /
     *    tat sprite theo nhip.
     *  - 'st' (quat bai + gang tay) dung yen, DE LEN dau cung.
     */
    V.lobby._npcLive = function (hold) {
        var N = V.NPC, i;
        if (!N || !N.R) return;
        var A = TonkUi.IMG.th_lb_npcfx || V.IMG.th_lb_npcfx;
        var tex = cc.textureCache.addImage((A.dir || V.DIR) + A.f);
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
        fx(hold, 'st', N.st[0], N.st[1], 3);
        var parts = {};
        var mk = function (kind, list, xy) {
            for (var j = 0; j < list.length; j++) {
                var sp = fx(face, kind + '_' + list[j], xy[0] - N.piv[0], xy[1] - N.piv[1], 1);
                sp.setVisible(false);
                sp._thZ = 1;
                parts[kind + '_' + list[j]] = sp;
            }
        };
        mk('ey', N.EYES, N.eye);
        mk('mo', N.MOUTHS, N.mouth);

        // Lac dau: chi so khung THUC k(t) (hinh sin + hoa am nho) - dai co: khung duoi hien du, khung tren mo dan theo
        // phan le; dau cung + mat quay goc noi suy lien tuc.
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

        // Mat / mieng theo nhip V.NPC.SEQ: [manh mat | null, manh mieng | null, giay]; null = mat goc (dau cung).
        // 09/11: khong cap phat moi khung - sprite manh tra SAN vao tung doan (segs[i].ep / mp, thay ghep khoa kind + '_' + cur
        // moi khung), moi ray (mat / mieng) nho 2 o dang hien { a, b } thay mang `now` moi khung; z / an hien / do mo chi khi doi.
        // Thu tu reorderChild giu nhu cu (manh hien du truoc, manh dang hien dan sau).
        var trE = { a: null, b: null }, trM = { a: null, b: null };
        var put2 = function (sp, op, z) {
            if (sp._thZ !== z) { face.reorderChild(sp, z); sp._thZ = z; }
            vis(sp, true);
            opa(sp, Math.round(op));
        };
        var setTrack = function (tr, P1, P2, same, f) {
            var na = null, nb = null, oa = 255, ob = 0;
            if (same || f <= 0.004) na = P1;
            else if (P1 && P2) { na = P1; nb = P2; ob = f * 255; }
            else if (P1) { na = P1; oa = (1 - f) * 255; }
            else { nb = P2; ob = f * 255; }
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
        hold._thNpc = { k: function () { return swayK(ts); }, t: function () { return te; } };
        hold.schedule(function (dt) {
            if (dt > 0.1) dt = 0.1;
            ts = (ts + dt) % T;
            te = (te + dt) % TE;
            drawHead(swayK(ts));
            drawFace(te);
        }, 0);
    };
    /* ---- het NPC SONG ---- */

    /**
     * Cau chao (Fredoka du glyph ASCII): [dong 1, dong 2, dong cam to - {G} = ten game]. Lan dau = dung cau cua mockup
     * tk_bubble; cac lan sau boc ngau nhien.
     */
    V.GREET_FIRST = [
        ['Hey there, sugar!', 'The band is warming up...', 'READY FOR {G}?']
    ];
    V.GREET_BACK = [
        ['Welcome back, sugar!', 'Your seat is still warm...', 'READY FOR {G}?'],
        // 09/11: rut gon 3 cau tran bong (do Fredoka: 'ANOTHER ROUND OF TONK?' 319 du, 'FEELING LUCKY AT TONK?' 300,
        // 'The band saved you a song...' 253, 'Look who is back in town!' 221 > long bong ~214 / 232)
        ['Look who is back!', 'Your song is up next...', 'DEAL ME IN!'],
        ['There you are, darling!', 'The cards are shuffled...', 'ANOTHER ROUND?'],
        ['Evening, sugar!', 'The night is young...', 'FEELING LUCKY?']
    ];
    V.GREET_DIM = 110;      // nen + nut toi con ~57 %
    V.ENTER_LOCK = 0.62;    // 05/11 lan 3: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai sau CardLobby.onEnter
    V.GREET_HOLD = 2.4;     // giu sau khi go xong (cham la dong ngay)
})();
