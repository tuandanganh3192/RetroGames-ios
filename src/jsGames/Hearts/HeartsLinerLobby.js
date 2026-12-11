/**
 * Hearts - HeartsLinerLobby.js - sanh + popup sanh + bang luat GRAND OCEAN LINER (mockup hl0_lobby / hl_greet /
 * hl_bubble / hl_daily_f / hl_missions_f / hl_bankrupt / hl_profiles_f / hl_rules_g / hl_cheat, anh duyet 04/11/2026).
 * Port tu SpadesReunionLobby.js (cung vo TgKit 4 ghe) - chep KY THUAT, khong chep HINH. Chi dung HeartsLiner.add /
 * remap va dinh nghia ham tren HeartsLiner; KHONG sua file dung chung. Viet ES5.
 *
 * Moi manh hinh la TAM TACH Codex tu mockup da duyet (hearts-reskin-art/lob: mk_lob.py / mk_pop.py -> al.py ->
 * cut_lob.py / cut_pop.py; NPC: lob/npc s1 -> s5), cat o x1,8 px moi diem thiet ke (res/HeartsLiner/lobby,
 * res/HeartsLiner/lobby/pop). Chu dong (so, nhan, cau chao, luat) in bang HeartsLiner.text (Nunito / Merriweather)
 * - co chu + toa do do tren mockup (khung 889x500; mockup 1536x864 = x1,728 px/diem). So / chu lay tu code that
 * (HeartsLobby.setup, HeartsDefs, HeartsState, HeartsTable.RULES_PAGES, TgLobby).
 *
 * `HeartsLiner.lobby` = bang ham GHI DE cho HeartsLobby (HeartsLobby.js tron vao TgLobby.extend). Moi toa do G.* la
 * TAM manh o khung 889 rong; man rong hon (20:9 = 1111) thi cot phai (vi, logo, PLAY, bang muc cuoc) dich theo mep
 * phai, hostess + nut back giu mep trai, thanh duoi gian ngang (9-slice) + 6 cua chia deu.
 *
 * KHONG con dung res/Lobby/Hearts (nen + NPC cu cua TgLobby._buildFelt / _buildNpc): sanh Liner ve nen + hostess rieng.
 */
(function () {
    var V = HeartsLiner, PX = V.PX;
    var W0 = 889;

    /* @@LOBKEYS@@ */
    // (lob/gen_js.py tu man.json) anh sanh x1,8 px/du; LC = tam manh tren mockup (du, khung 889x500, y len) - 17 anh 293 KB
    V.add({
        hln_lb_back: { f: 'lobby/back.webp', w: 115, h: 117 }, hln_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        // 09/11 vong 3: bong chao MOI (Codex r0911/bub/bub_left2, duoi ben TRAI chi vao mieng hostess) - 9-slice: goc + duoi
        // + tim nam trong manh goc, phan gian = vien thang + kem phang (khong loang hoa tiet)
        hln_lb_bubble_l: { f: 'lobby/bubble_l.webp', w: 543, h: 254, ins: [100, 92, 88, 106] },
        hln_lb_d_daily: { f: 'lobby/d_daily.webp', w: 138, h: 136 },
        hln_lb_d_miss: { f: 'lobby/d_miss.webp', w: 141, h: 138 },
        hln_lb_d_prof: { f: 'lobby/d_prof.webp', w: 141, h: 138 },
        hln_lb_d_rules: { f: 'lobby/d_rules.webp', w: 146, h: 138 },
        hln_lb_d_shop: { f: 'lobby/d_shop.webp', w: 141, h: 138 },
        hln_lb_d_video: { f: 'lobby/d_video.webp', w: 144, h: 138 },
        hln_lb_div: { f: 'lobby/div.webp', w: 16, h: 111 }, hln_lb_dot: { f: 'lobby/dot.webp', w: 34, h: 35 },
        // 09/11 ruot thanh cuoc (Codex, hong bong nhu thanh nhiem vu; 9-slice ngang, dau tron 12 px, dem 1 px)
        hln_lb_fill: { f: 'lobby/stake_fill.webp', w: 400, h: 23, ins: [12, 0, 12, 0] },
        hln_lb_knob: { f: 'lobby/knob.webp', w: 84, h: 84 }, hln_lb_logo: { f: 'lobby/logo.webp', w: 572, h: 216 },
        hln_lb_panel: { f: 'lobby/panel.webp', w: 714, h: 198 },
        hln_lb_play: { f: 'lobby/play.webp', w: 617, h: 203 },
        hln_lb_rail: { f: 'lobby/rail.webp', w: 1606, h: 203, ins: [150, 0, 150, 0] },
        hln_lb_wallet: { f: 'lobby/wallet.webp', w: 286, h: 92 }
    });
    var LC = {
        back: [46.59, 462.09], d_daily: [91.15, 62.21], d_miss: [376.74, 62.21], d_prof: [656.25, 62.21],
        d_rules: [515.62, 62.21], d_shop: [798.61, 62.21], d_video: [236.69, 62.21], div: [165.51, 55.27],
        dot: [493.34, 204.28], knob: [630.50, 203.99], logo: [651.33, 434.32], panel: [639.47, 209.49],
        play: [634.84, 318.00], rail: [444.44, 52.95], wallet: [801.22, 470.78],
        _divX: [166.38, 311.63, 444.73, 587.67, 730.03], _groove: [482.64, 204.86, 314.81, 12.73]
    };
    /* @@LOBKEYS het@@ */

    function has(k) { return !!V.IMG[k]; }
    function commas(n) { return V.commas(n); }
    /** Tam manh `k` tren mockup (LC, du) hoac mac dinh. */
    function lc(k, d) { return LC[k] || d; }

    /* Toa do do tren mockup hl0_lobby (tam manh, khung 889x500, y len) - lob/man.json + mtxt.py. */
    var G = {
        back: lc('back', [42.4, 467.4]), logo: lc('logo', [700, 432]),
        wallet: lc('wallet', [800.6, 472.4]), wNum: [805.0, 472.2], wNumMax: 66, wSize: 18,
        wCoin: [741.0, 472.4],
        play: lc('play', [664.4, 351.0]), playHit: [664.4, 351.0, 340, 100],
        // 09/11 vet sang that qua nut PLAY (fx.shine, nhu Spades): dai rong 40 du xien 22 do, 1 s, moi 3,4 s
        playShine: { n: 26, bw: 40, deg: 22, t: 1.0, op: 150 }, playShineEvery: 3.4,
        panel: lc('panel', [664.4, 218.0]),
        // dong tren bang: "5 COINS PER POINT" giua nua trai | "4 PLAYERS - LOWEST WINS - TO 50" giua nua phai (vach giua)
        lab: [528.9, 235.8], chips: [719.9, 235.8], labSize: 12, chipsSize: 10.6, labMax: 125, chipsMax: 188,
        // ranh toi (lob/cut_lob.py do tren tam): mep trai / phai (du); moc = TAM HAI DAU TRON (luat thanh keo)
        groove: lc('_groove', [490.0, 209.5, 349.0, 14.0]),
        knobY: 204.3, dotY: 204.3, dotK: 0.85,      // cham kem mockup ~10,5 du (manh Codex 12,2)
        // 09/11 ruot: le trong ranh (du) - ruot cao 11,7 trong ranh 12,7
        fillIn: 0.6,
        numY: 180.6, numSize: 15.8,
        rail: [444.5, 54.0, 884.0],
        doors: [lc('d_daily', [90.6, 64]), lc('d_video', [239.3, 64]), lc('d_miss', [376.5, 64]),
                lc('d_rules', [516.2, 64]), lc('d_prof', [659.4, 64]), lc('d_shop', [798.9, 64])],
        labX: [90.6, 239.3, 376.5, 516.2, 659.4, 798.9], labY: 22.5, doorSize: 14, labW: [126, 118, 104, 112, 104, 96],
        divX: lc('_divX', [165.5, 307.5, 446.5, 588.0, 728.5]), divY: lc('div', [0, 63])[1],
        cheat: [123, 464]       // nut CHEAT (CardCheat.lobbyButton) ben phai nut back - mockup hl_cheat
    };

    /** Sprite hln_* dat tai (x, y), them vao `parent` o z. */
    function put(parent, key, x, y, z) {
        var s = V.img(key);
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** Chu (Nunito Black mac dinh; o.black = Merriweather) dat tai (x, y). */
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

    var WHITE = cc.color(255, 255, 255), CREAM = V.COL.cream;
    // 09/11 (luat anh, nhac nhieu lan: "cam chu nau den tren nen kem"): chu tren kem nga = TEAL DAM #17505d + NotoSans-Bold
    // (truoc: nau-burgundy gan den 52,10,8 / 30,6,4 Merriweather Black - mockup); so to (thuong DAILY) = Nunito Black teal
    var INK = V.COL.teal, INK2 = V.COL.teal, INK_SH = cc.color(20, 6, 4);
    var ROSE = cc.color(196, 48, 86), GOLD = cc.color(255, 206, 72);
    // 10/11: do "thieu xu" - so YOU HAVE cua popup NOT ENOUGH COINS
    var NE_RED = cc.color(196, 30, 46);
    var NO_SH = { shadow: false };
    /** Chu tren nen kem (teal dam NotoSans-Bold, khong bong); o them / de. */
    function ink(o) {
        var r = { color: INK, shadow: false, noto: true };
        for (var k in (o || {})) r[k] = o[k];
        return r;
    }
    /** Chu cau / nhan tren kem (truoc 09/11 la serif Merriweather nau den -> nay = ink: teal NotoSans-Bold). */
    function serif(o) {
        return ink(o);
    }
    /** So to tren kem: font dam (Nunito Black) cung mau teal. */
    function num(o) {
        var r = ink(o);
        r.noto = false;
        return r;
    }

    /* ======================================================================
     * SANH - ham ghi de cho HeartsLobby (tron vao TgLobby.extend o HeartsLobby.js)
     * ====================================================================== */
    V.lobby = {

        /**
         * 05/11 (anh duyet, nhu Tongits v9): KHOA CHAM LUC SANH BAY VAO thuc ra chua bao gio chay - TgLobby.ctor goi
         * `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao cay, roi CardLobby.onEnter ha `_busy` ngay. Nen luc vi / 6 cua
         * con dang bay vao (popup DAILY chua kip che o 0,75 s), cham vi / o tang hinh goc phai tren cua CardLobby / cua SHOP
         * la MO SHOP (o cham la hinh chu nhat CO DINH o cho cuoi, khong theo nut dang bay); cham bat dau luc khoa, nha sau
         * cung mo. Sua o theme: khoa RIENG cac o cham (`_hlEntering`, V.ENTER_LOCK giay SAU onEnter - khong dung `_busy` de
         * table-run / `_play` tu code van chay) + listener uu tien co dinh -1 GHI LAI cham bat dau luc dang khoa (CardLobby
         * nhan cham ca luc khoa roi xet o luc NHA). Khong sua CardLobby / TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._hlEntering = true;
            this._hlLockN = (this._hlLockN | 0) + 1;
            var my = this._hlLockN;
            this.scheduleOnce(function () { if (self._hlLockN === my) self._hlEntering = false; }, V.ENTER_LOCK);
            if (!this._hlDownL) {
                this._hlDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._hlDownLocked = !!(self._hlEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._hlDownL, -1);
            }
        },

        onExit: function () {
            if (this._hlDownL) { cc.eventManager.removeListener(this._hlDownL); this._hlDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            // 09/12 iOS ngang: le an toan hai ben S (HeartsLiner.safeX, Android = 0) - nut back / CHEAT lui vao S, cot phai
            // (vi, logo, PLAY, bang muc cuoc) lui them S; thanh duoi van gian kin man (L.dxFull), 6 cua chia trong [S, W - S]
            L.sx = V.safeX ? V.safeX() : 0;
            L.dxFull = this.W - W0;
            L.dx = L.dxFull - L.sx;        // man rong hon mockup: cot phai dich theo
            L.topH = 74;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /** Nen salon tau (tam tach Codex, khong hostess, khong UI): phu kin man, can giua. Khong dung res/Lobby/Hearts. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.hln_lb_bg, bg = V.img('hln_lb_bg');
            var k = Math.max(this.W / (a.w * PX), this.H / (a.h * PX));
            bg.setScale(PX * k);
            bg.setPosition(this.W / 2, this.H / 2);
            this.addChild(bg, 0);
            V.music('lobby');
        },

        _buildTopBar: function () {
            var self = this, L = this.L, dx = L.dx;
            // 11/12 (anh): app mot game iOS -> khong ve nut back, khong dang ky o cham (CardLobby._canLeave)
            var back = this._canLeave() ? put(this, 'hln_lb_back', G.back[0] + L.sx, G.back[1], 2) : null;
            if (back) back._hlFrom = 't';
            if (back && L.sx > 0) {
                // o cham back cua CardLobby._initInput la x 0..100 (mep man) -> nut da lui vao S: dang ky o cham rieng TRUOC
                var bw = V.IMG.hln_lb_back.w * PX, bh = V.IMG.hln_lb_back.h * PX;
                this._hits.push({ rect: cc.rect(G.back[0] + L.sx - bw / 2 - 8, G.back[1] - bh / 2 - 8, bw + 16, this.H - G.back[1] + bh / 2 + 8),
                                  cb: function () { self._exitPopup(); } });
            }
            var logo = put(this, 'hln_lb_logo', G.logo[0] + dx, G.logo[1], 2);
            logo._hlFrom = 't';
            this._hlLogo = logo;

            // Vi: pill go gu vien dong (dong xu vang + nut +) + so kem co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._hlFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'hln_lb_wallet', 0, 0, 0);
            var num = txt(wn, '0', G.wSize, G.wNum[0] - G.wallet[0], G.wNum[1] - G.wallet[1],
                          { color: CREAM, shadowColor: INK_SH });
            this._coinTag = {
                node: wn,
                set: function (n) { fitW(num, commas(n), G.wSize, G.wNumMax, 0.6); },
                setVisible: function (v) { wn.setVisible(v); },
                bump: function () { V.bump(wn); }
            };
            this._coinXY = { x: G.wCoin[0] + dx, y: G.wCoin[1] };
            this._coinBump = wn;
            this._hlCheat();
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.hln_lb_wallet.w * PX, wh = V.IMG.hln_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
        },

        /** Nut CHEAT (CardCheat.js chung moi game bai - chi app test, luat 21) ben phai nut back (mockup hl_cheat). */
        _hlCheat: function () {
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, G.cheat[0] + (this.L.sx || 0), G.cheat[1], 20) : null;
        },

        /** Xu bay ve vi = dong xu vang cua mockup (manh nut keo). */
        _coinSprite: function (sz) {
            var s = V.img('hln_lb_knob');
            s.setScale(sz / V.IMG.hln_lb_knob.w * 1.15);
            return s;
        },

        /** Back o sanh: hop LEAVE Liner (HeartsLiner.askBox - cung hop trong ban, mockup hl_confirm_f). */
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

        /** Bang muc cuoc: tam kem vien go gu + dong, dong chu tren (muc dang chon | luat ngan) + thanh keo + so moc. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx;
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'hln_lb_panel', G.panel[0] + dx, G.panel[1], 2);
            card._hlFrom = 'r';
            var lab = txt(this, '', G.labSize, G.lab[0] + dx, G.lab[1], ink(), 3);
            lab._hlFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', G.chipsSize, G.chips[0] + dx, G.chips[1], ink(), 3);
            ch._hlFrom = 'r';
            this._hlChips = ch;
            if (this.cfg.stake) this._buildStakeBar();
        },

        /**
         * 09/11 (anh: "Thanh coin per point ngoai sanh khi keo sang phai ko thay phan progress loi"): THEM ruot hong (Codex
         * lobby/stake_fill, 9-slice) tu dau ranh toi QUA tam dong xu nua be cao ranh (khuat sau dong xu), moc cuoi = kin ranh,
         * moc dau = an (nhu Spades).
         * Thanh keo muc cuoc (2 / 5 / 10): mockup KHONG co ruot mau - ranh toi tron, cham kem o moc, dong xu vang la nut.
         * Moc CHIA DEU tren ranh, dau / cuoi = TAM HAI DAU TRON cua ranh (luat "thanh keo moc het 2 dau", memory
         * thanh-keo-moc-het-hai-dau): moc dau / cuoi dong xu che kin dau tron ranh.
         */
        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx, st = this.cfg.stake, n = st.choices.length, k;
            var gl = G.groove[0] + dx, gw = G.groove[2], cap = G.groove[3] / 2, xs = [];
            for (k = 0; k < n; k++) xs.push(gl + cap + (gw - 2 * cap) * k / Math.max(1, n - 1));
            this._stBar = { xs: xs, n: n, fx: gl + G.fillIn, gr: gl + gw - G.fillIn, cap: cap };
            if (V.IMG.hln_lb_fill && V.hasFile('lobby/stake_fill.webp')) {
                var fa = V.IMG.hln_lb_fill;
                var fs = V.slice9('hln_lb_fill', 40, fa.h * PX);
                fs.setAnchorPoint(0, 0.5);
                fs.setPosition(this._stBar.fx, G.groove[1]);
                fs._hlFrom = 'r';
                this.addChild(fs, 3);
                this._stFill = fs;
            }
            this._stDots = [];
            for (k = 0; k < n; k++) {
                var d = put(this, 'hln_lb_dot', xs[k], G.dotY, 4);
                d.setScale(d.getScale() * G.dotK);
                d._hlFrom = 'r';
                this._stDots.push(d);
            }
            var knob = put(this, 'hln_lb_knob', xs[0], G.knobY, 5);
            knob._hlFrom = 'r';
            this._stKnob = knob;
            this._stTicks = [];
            for (k = 0; k < n; k++) {
                var t = txt(this, '' + st.choices[k], G.numSize, xs[k], G.numY, ink(), 3);
                t._hlFrom = 'r';
                this._stTicks.push(t);
            }
            var pw = V.IMG.hln_lb_panel.w * PX;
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
            var kn = this._stKnob, x = b.xs[i];
            if (kn._hlX !== undefined && kn._hlX !== x && kn.getParent()) {
                // truot nhe toi moc moi + nay
                kn.stopAllActions();
                kn.setScale(kn._hlS0);
                kn.runAction(cc.sequence(cc.moveTo(0.1, x, G.knobY).easing(cc.easeSineOut()),
                                         cc.scaleTo(0.06, kn._hlS0 * 1.12), cc.scaleTo(0.08, kn._hlS0)));
            } else {
                kn.setPosition(x, G.knobY);
            }
            if (kn._hlS0 === undefined) kn._hlS0 = kn.getScale();
            kn._hlX = x;
            if (this._stFill) {
                var fa = V.IMG.hln_lb_fill, w = Math.min(b.gr - b.fx, x - b.fx + b.cap + 1);
                this._stFill.setVisible(i > 0);
                if (i > 0) this._stFill.setContentSize(cc.size(Math.max(2 * fa.ins[0] * PX + 1, w) / PX, fa.h));
            }
            for (var k = 0; k < this._stDots.length; k++) this._stDots[k].setVisible(k !== i);
            if (this._stLab) fitW(this._stLab, this._stakeText(i), G.labSize, G.labMax, 0.7);
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx;
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._hlFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'hln_lb_play', 0, 0, 0);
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
            // vet sang quet qua nut PLAY moi 3,4 s (nut chinh cua sanh "goi" bam). 09/11 (anh: "anh sang luot btn play to ...
            // trong rat gia"): qua cau orb loe ra ngoai vien -> fx.shine (sang tren CHINH MAT nut theo alpha anh, xien, mep
            // mem - nhu Spades) + sao loe goc phai tren khi dai sang di qua
            var sw = new cc.Node();
            hold.addChild(sw, 2);
            var pw = V.IMG.hln_lb_play.w * PX, ph = V.IMG.hln_lb_play.h * PX;
            sw.runAction(cc.sequence(cc.delayTime(1.4), cc.callFunc(function () {
                sw.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                    V.fx.shine(sw, 'hln_lb_play', 0, G.playShine);
                }), cc.delayTime(G.playShineEvery))));
            })));
            G.playShine.glint = [pw * 0.36, ph * 0.24];
            this._hits.push({ rect: bt.rect, cb: function () { bt.bump(); self._play(L.resume); } });
        },

        /**
         * Thanh go burgundy vien dong (gian ngang o man rong) + 6 cua tron + 5 vach ngan: DAILY REWARDS / FREE COINS xN /
         * MISSIONS / GAME RULES / PROFILES / SHOP. Mockup KHONG co cham do: cua co viec (DAILY chua nhan, MISSIONS co
         * nhiem vu nhan duoc) thi icon NHUN nhe; DAILY nhan roi thi dau tich xanh (manh popup DAILY).
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            var rw = G.rail[2] + L.dxFull;
            var rail = V.slice9('hln_lb_rail', rw, V.IMG.hln_lb_rail.h * PX);
            rail.setPosition(W / 2, G.rail[1]);
            rail._hlFrom = 'b';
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
                var dv = put(this, 'hln_lb_div', G.divX[i] + sh(i + 0.5), G.divY, 3);
                dv._hlFrom = 'b';
            }
            this._hlDoors = [];
            for (i = 0; i < 6; i++) {
                var x = G.doors[i][0] + sh(i);
                var y = G.doors[i][1];
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._hlFrom = 'b';
                this.addChild(hold, 3);
                var ico = new cc.Node();
                hold.addChild(ico, 0);
                var ic = put(ico, 'hln_lb_d_' + keys[i], 0, 0, 0);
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
                this._hlDoors.push(d);
            }
            this._btDaily = this._hlDoors[0];
            this._btVideo = this._hlDoors[1];
            this._btMiss = this._hlDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dau tich xanh cua popup DAILY (hln_pop_dl_check, neu da cat)
            this._dailyTick = null;
            if (has('hln_pop_dl_check')) {
                var tk = put(this._hlDoors[0].node, 'hln_pop_dl_check', 24, 18, 4);
                tk.setScale(tk.getScale() * 0.6);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            if (this._hlChips && this.cfg.chips) fitW(this._hlChips, (this.cfg.chips() || []).join(' - '), G.chipsSize, G.chipsMax, 0.7);
        },

        _syncDaily: function () {
            var D = this._hlDoors;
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
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_hlFrom` (t / b / l / r) bay tu phia do vao.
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
                        if (self._hlEntering || self._hlDownLocked) { self._hlDownLocked = false; return; }
                        V.snd('click');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._hlFrom;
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

    /* ---- NPC SONG (hearts-reskin-art/lob/npc: s1_align -> s2_keys -> s3_head -> s4_cut -> s5_js) ---- */
    V.add({
        hln_lb_npc: { f: 'lobby/npc.webp', w: 678, h: 725 },
        hln_lb_npcfx: { f: 'lobby/npcfx.webp', w: 554, h: 686 }
    });

    /**
     * Toa do = diem thiet ke TUONG DOI goc NPC (N.at = giua mep DUOI than, y len): body = tam than, head = tam dau cung,
     * band = tam dai co, piv = truc quay (chan co), eye / mouth = tam manh mat / mieng. ang = goc 9 khung dai co (do,
     * + = chieu kim dong ho = setRotation +). R = o [x, y, w, h] (px) cua tung manh trong tam npcfx.webp. SWAY = chu ky
     * lac dau (giay).
     */
    V.NPC = {
        at: [257.52, 85.65], body: [-0.28, 201.39],
        head: [-18.61, 338.06], band: [-18.61, 268.61], piv: [0.00, 258.10], eye: [8.06, 330.83], mouth: [3.61, 302.22],
        ang: [-1.5, -1.125, -0.75, -0.375, 0, 0.375, 0.75, 1.125, 1.5],
        R: {
            hdr: [0, 0, 302, 223], hb0: [0, 227, 302, 47], hb1: [0, 278, 302, 47], hb2: [0, 329, 302, 47],
            hb3: [0, 380, 302, 47], hb4: [0, 431, 302, 47], hb5: [0, 482, 302, 47], hb6: [0, 533, 302, 47],
            hb7: [0, 584, 302, 47], hb8: [0, 635, 302, 47], ey_b1: [306, 0, 122, 67], ey_k1: [306, 142, 122, 67],
            ey_b2: [432, 0, 122, 67], ey_k2: [432, 142, 122, 67], ey_w1: [306, 426, 122, 67], ey_w2: [432, 426, 122, 67],
            ey_k3: [306, 213, 122, 67], ey_g1: [306, 71, 122, 67], ey_g2: [432, 71, 122, 67], ey_k4: [432, 213, 122, 67],
            ey_l1: [432, 284, 122, 67], ey_l2: [306, 355, 122, 67], ey_l3: [432, 355, 122, 67], ey_k5: [306, 284, 122, 67],
            mo_l1: [402, 497, 92, 62], mo_l2: [306, 563, 92, 62], mo_l3: [402, 563, 92, 62], mo_k5: [306, 497, 92, 62]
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
        var smile = [['l1', 'l1', 0.08], ['l2', 'l1', 0.08], ['l3', 'l1', 1.1], ['l2', 'l1', 0.08], ['l1', 'l1', 0.08]];
        var idle = function (sec) { return [[null, null, sec]]; };
        /** Nhip mat (~17 s): dung - chop - nhay mat - chop doi - cuoi chao - lim dim - chop. */
        V.NPC.SEQ = [].concat(idle(1.8), blink, idle(2.8), wink, idle(1.4), blink, idle(0.22), blink,
                              idle(1.5), smile, idle(1.2), dreamy, idle(1.1), blink, idle(1.9));
        /** Nhip mieng luc chao (go chu): mo / khep xen ke ~0,1 s (manh l1 / l2 cua cuoi chao RIFE; 06/11 bo l3 ha rong). */
        V.NPC.TALK = [[null, 'l1', 0.08], [null, 'l2', 0.1], [null, 'l1', 0.07], [null, null, 0.09], [null, 'l2', 0.11],
                      [null, 'l2', 0.08], [null, 'l1', 0.07], [null, null, 0.1], [null, 'l1', 0.08], [null, 'l2', 0.09],
                      [null, null, 0.12]];
    })();

    /**
     * HOSTESS SONG (luat 15 cua anh: NPC game bai luon dong ngay ban _dev dau; cach lam spades-reskin-art/lob/npc, nguon
     * hearts-reskin-art/lob/npc s1 -> s5):
     *  - than tinh (mau mockup that, khoet vung dau) `npc` - phan duoi vay nam SAU thanh go (thanh duc, z 2).
     *  - DAU CUNG 'hdr' (dau + bui toc + tram ngoc + hoa tai) QUAY LIEN TUC quanh chan co (N.piv) theo hinh sin chu ky
     *    N.SWAY, +-1,5 do; DAI CO 'hb0..8' (co + loan toc uon theo goc) HOA dan giua 2 khung ke -> khong duong ghep,
     *    khong nhay nac. Vai + chuoi ngoc + tay cam bai dung yen.
     *  - mat / mieng = manh nho (ey_* / mo_*) tren nut `face` (quay cung dau cung); khung giua do RIFE noi suy tu to
     *    bieu cam Codex (chop, nhay mat, cuoi chao nhe, lim dim) - nhip N.SEQ; doi manh = HOA ~0,06 s.
     *  - luc chao (_npcTalk(true)): TU 09/11 vong 4 KHONG con mieng "noi" (anh: "bo action npc mom map may khi noi") - truoc
     *    mieng mo / khep theo nhip N.TALK (khung l1 / l2) - mat van
     *    theo N.SEQ.
     *  - moi khung hinh tinh lai (schedule), khong bat / tat sprite theo nhip.
     *  - ca nguoi "tho" nhe quanh mep duoi than.
     */
    V.lobby._buildNpc = function () {
        var self = this, N = V.NPC, i;
        var hold = new cc.Node();
        hold.setPosition(N.at[0], N.at[1]);
        hold._hlFrom = 'l';
        this.addChild(hold, 1);
        hold.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(1.9, 1.002, 1.004).easing(cc.easeSineInOut()),
            cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut()))));
        put(hold, 'hln_lb_npc', N.body[0], N.body[1], 0);
        // dau cung / dai co / manh mat + mieng nam chung MOT tam hln_lb_npcfx (N.R = o [x, y, w, h] px)
        var A = TonkUi.IMG.hln_lb_npcfx, tex = cc.textureCache.addImage(A.dir + A.f);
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
                sp._hlZ = 1;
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

        // Mat / mieng theo nhip: [manh mat | null, manh mieng | null, giay]; null = mat goc (dau cung).
        var shown = { ey: [], mo: [] };
        var put2 = function (list, sp, op, z) {
            if (sp._hlZ !== z) { face.reorderChild(sp, z); sp._hlZ = z; }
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
        var mkSegs = function (L) {
            var out = [], t0 = 0;
            for (var q = 0; q < L.length; q++) { out.push({ e: L[q][0], m: L[q][1], t0: t0, d: L[q][2] }); t0 += L[q][2]; }
            out.T = t0;
            return out;
        };
        var segs = mkSegs(N.SEQ), TE = segs.T, talk = mkSegs(N.TALK), FADE = 0.06;
        var at = function (S, t) {
            var si = 0;
            while (si < S.length - 1 && t >= S[si].t0 + S[si].d) si++;
            var sg = S[si], nx = S[(si + 1) % S.length];
            var fd = Math.min(sg.d, FADE);
            var f = (t - (sg.t0 + sg.d - fd)) / fd;
            f = (f <= 0) ? 0 : (f >= 1 ? 1 : f * f * (3 - 2 * f));
            return { a: sg, b: nx, f: f };
        };
        var talking = false, tt = 0;
        var drawFace = function (t) {
            var s = at(segs, t);
            setTrack('ey', s.a.e, s.b.e, s.f);
            if (talking) {
                var m = at(talk, tt % talk.T);
                setTrack('mo', m.a.m, m.b.m, m.f);
            } else {
                setTrack('mo', s.a.m, s.b.m, s.f);
            }
        };
        var ts = 0, te = 0;
        drawHead(swayK(0));
        drawFace(0);
        hold.schedule(function (dt) {
            if (dt > 0.1) dt = 0.1;
            ts = (ts + dt) % T;
            te = (te + dt) % TE;
            if (talking) tt += dt;
            drawHead(swayK(ts));
            drawFace(te);
        }, 0);
        /**
         * Chao: mieng "noi" (true) / ve nhip thuong (false). 09/11 vong 4 (anh: "bo action npc mom map may khi noi"): KHONG
         * mo / khep mieng theo nhip go nua - luc chao mieng van theo nhip thuong (N.SEQ). Giu ham cho cac cho goi.
         */
        this._npcTalk = function () { talking = false; tt = 0; };
        this._npc = hold;
        if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
    };

    /* ---- het NPC SONG ---- */

    /* ---- NPC CHAO (mockup hl_greet / hl_bubble) ---- */
    /**
     * Bong bong chao BEN PHAI dau hostess (mockup hl_greet khong lam toi nen). 09/11 vong 3 (anh: "Box chat cua npc sanh
     * cho to ra (nen chat va cau text) to ra cho de doc, can vi tri lai cho chuan"): bong MOI duoi ben TRAI - mui duoi co
     * dinh GB.tip ngay canh ma hostess, ngang mieng (hoi tren, chi xuong mieng), bong BUNG RA tu mui duoi. Than 9-slice co
     * gian theo chu: man 889 bi kep giua toc hostess (x ~300) va logo / PLAY (x ~503, lui sang phai L.dx o man rong) ->
     * than <= ~181 du, chu xuong dong; man 1111 than toi 360. Chu teal NotoSans: dong 1 co 17 (thu toi x0,8 roi moi tach
     * 2 dong), dong 2 co 13,5 (truoc 14,4 / 9,5) tach toi 3 dong; khong bao gio tran than (typeRow ep maxW). Chu can giua
     * MAT than (khong theo tam anh: bo duoi trai / quang / tim).
     */
    var GB = {
        tip: [306, 398],                 // mui duoi (du, khung 889; hostess dung yen o man rong)
        // bubble_l px anh: vien trai / phai / tren / duoi cua THAN, kho anh, mui duoi
        art: { L: 56, R: 508, T: 47, B: 211, W: 543, H: 254, tip: [29, 176] },
        right: 502,                      // mep phai than toi da khung 889 (+ L.dx): logo x 506 o y 395..445, PLAY x 490 o y 370
        maxW: 360, minW: 150, minH: 60,  // minH = 2 manh goc 9-slice
        top: 489,                        // dinh than toi da (tim nho len ~7 du, man cao 500)
        // 09/11 vong 4 (anh: "box chat npc o sanh cho to hon, dang be qua lam chu cung be, kho doc"): chu 17 / 13,5 -> 21 / 17,5,
        // buoc dong + le sit lai - man 889 than dung het cao cho phep (toi `top`), chu xuong 4-5 dong; padT chua tim goc phai
        padX: 10, padT: 18, padB: 10, gap: 3,
        s1: 21, k1: 0.8, lh1: 1.12,      // dong 1 (cau dau): co goc, thu nho toi da truoc khi tach dong, buoc dong
        s2: 17.5, k2: 0.85, lh2: 1.14    // dong 2
    };
    var GB_INK = V.COL.teal, GB_ROSE = cc.color(196, 48, 86);     // 09/11 cau chao tren bong kem: teal (khong nau den)
    V.GREET_HOLD = 2.2;     // giu sau khi go xong (cham la dong ngay)
    V.ENTER_LOCK = 0.62;    // 05/11: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai SAU CardLobby.onEnter

    /** Tach cau chao (TgLobby.GREET_FIRST / GREET_BACK, {G} = ten game) thanh dong 1 (cau dau) + phan con lai. */
    function greetLines(s0, game) {
        var s = ('' + s0).split('{G}').join(game), m = /^(.*?[!.?])\s+(.+)$/.exec(s);
        return m ? [m[1], m[2]] : [s, ''];
    }

    /** Cat chuoi thanh `n` (1..3) dong tai dau cach, dong dai nhat ngan nhat (chu hoa: so ky tu ~ be ngang). */
    function splitN(s, n) {
        var ws = s.split(' '), m = ws.length, best = null, i, j;
        var cut = function (a, b) { return ws.slice(a, b).join(' '); };
        if (n <= 1 || m < 2) return [s];
        if (n === 2 || m < 3) {
            for (i = 1; i < m; i++) {
                var p2 = [cut(0, i), cut(i, m)], d2 = Math.max(p2[0].length, p2[1].length);
                if (!best || d2 < best.d) best = { d: d2, p: p2 };
            }
            return best.p;
        }
        for (i = 1; i < m - 1; i++) {
            for (j = i + 1; j < m; j++) {
                var p3 = [cut(0, i), cut(i, j), cut(j, m)], d3 = Math.max(p3[0].length, p3[1].length, p3[2].length);
                if (!best || d3 < best.d) best = { d: d3, p: p3 };
            }
        }
        return best.p;
    }

    /**
     * Mot dong chu go tung ky tu, ghep tu nhieu DOAN mau (ten game hong giua cau nau), CAN TRAI tai mep trai cua dong
     * day du (khong xo dich khi dai ra). Tra { n, set(k) }.
     */
    function typeRow(parent, segs, size, x, y, maxW) {
        var row = new cc.Node();
        row._hlnRow = true;
        row.setCascadeOpacityEnabled(true);
        parent.addChild(row, 2);
        var parts = [], w = 0, i, n = 0, pre = '';
        // x moi doan = be ngang CA CHUOI dung truoc no (do lien mot nhan: dau cach o mep doan khong bi mat)
        var probe = V.text('', size, { shadow: false, noto: true });
        row.addChild(probe);
        var wOf = function (s) { probe.setString(s); return probe.getContentSize().width; };
        var wI = wOf('I');
        for (i = 0; i < segs.length; i++) {
            if (!segs[i].s) continue;
            var t = V.text(segs[i].s, size, { color: segs[i].c, shadow: false, noto: true });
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

    /** Doan mau cua mot dong: ten game (game) hong, con lai nau dam. */
    function segsOf(s, game) {
        var i = s.indexOf(game);
        if (i < 0) return [{ s: s, c: GB_INK }];
        var j = i + game.length;
        // dau cham than / hoi ngay sau ten game di cung mau ten (mockup "HEARTS!")
        while (j < s.length && /[!?.]/.test(s.charAt(j))) j++;
        return [{ s: s.slice(0, i), c: GB_INK }, { s: s.slice(i, j), c: GB_ROSE }, { s: s.slice(j), c: GB_INK }];
    }

    /**
     * Hostess chao (mockup hl_greet): bong bong kem vien dong + tim hong goc tren-phai, BEN PHAI dau, duoi chi ve phia co;
     * dong 1 + dong 2 go tung chu (hostess "noi": mieng mo / khep theo nhip go) - cham dau cung dong ngay, khong thi
     * tu tat. Lan dau vao game = cau dau GREET_FIRST (cau cua mockup), cac lan sau = cau "quay lai" (data().tgSeen).
     */
    V.lobby._npcGreet = function () {
        if (!this.getParent() || this._greet) return;
        var self = this, L = this.L, i;
        // popup DAILY / ho tro tu mo dang che: chao SAU khi dong
        if (this._dailyPop || this._supportPop || this._nePop) { this.scheduleOnce(function () { self._npcGreet(); }, 0.6); return; }
        if (!has('hln_lb_bubble_l')) return;
        var key = this.cfg.game || 'hearts';
        var d = CardProfile.data();
        if (!d.tgSeen) d.tgSeen = {};
        var first = !d.tgSeen[key];
        if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
        var list = first ? [TgLobby.GREET_FIRST[0]] : TgLobby.GREET_BACK;
        var game = (this.cfg.title || 'HEARTS').toUpperCase();
        var g = greetLines(list[Math.floor(Math.random() * list.length)], game);

        // holder = MUI DUOI (bong bung ra / thu lai tai do); than: mep trai bL, day bB (du, khung sanh)
        var A = GB.art, P = 1 / PX, tipX = GB.tip[0], tipY = GB.tip[1];
        var bL = tipX + (A.L - A.tip[0]) / P, bB = tipY - (A.B - A.tip[1]) / P;
        var maxW = Math.min(GB.maxW, GB.right + (L.dx || 0) - bL), iw = maxW - 2 * GB.padX;
        var holder = new cc.Node();
        holder.setCascadeOpacityEnabled(true);
        holder.setPosition(tipX, tipY);
        this.addChild(holder, 10);
        this._greet = holder;
        var wOf = function (str, size) {
            var p = V.text(str, size, { shadow: false, noto: true });     // do cung font voi chu chao (09/11 Noto)
            holder.addChild(p);
            var w = p.getContentSize().width;
            p.removeFromParent(true);
            return w;
        };
        // moi cau: it dong nhat (1..3) ma co chu con >= k x co goc trong be ngang chu iw
        var fit = function (str, base, minK) {
            var best = null;
            for (var n = 1; n <= 3; n++) {
                var parts = splitN(str, n), mw = 0;
                for (var q = 0; q < parts.length; q++) mw = Math.max(mw, wOf(parts[q], base));
                var k = Math.min(1, iw / Math.max(1, mw));
                best = { parts: parts, size: base * k };
                if (k >= minK || parts.length < n) break;
            }
            return best;
        };
        var f1 = fit(g[0], GB.s1, GB.k1), f2 = g[1] ? fit(g[1], GB.s2, GB.k2) : null;
        var rows = [], n1 = f1.parts.length, th = 0, tw = 0;
        for (i = 0; i < n1; i++) rows.push({ s: f1.parts[i], size: f1.size, lh: f1.size * GB.lh1 });
        if (f2) for (i = 0; i < f2.parts.length; i++) rows.push({ s: f2.parts[i], size: f2.size, lh: f2.size * GB.lh2 });
        for (i = 0; i < rows.length; i++) th += rows[i].lh;
        if (f2) th += GB.gap;
        // than cao qua dinh cho phep (mui duoi co dinh) -> thu deu ca khoi chu
        if (bB + th + GB.padT + GB.padB > GB.top) {
            var kk = (GB.top - bB - GB.padT - GB.padB) / th;
            for (i = 0; i < rows.length; i++) { rows[i].size *= kk; rows[i].lh *= kk; }
            th *= kk;
        }
        for (i = 0; i < rows.length; i++) tw = Math.max(tw, Math.min(iw, wOf(rows[i].s, rows[i].size)));
        var bw = Math.max(GB.minW, Math.min(maxW, tw + 2 * GB.padX));
        var bh = Math.max(GB.minH, th + GB.padT + GB.padB);
        var bub = V.slice9('hln_lb_bubble_l', bw + (A.L + A.W - A.R) / P, bh + (A.T + A.H - A.B) / P);
        bub.setAnchorPoint(0, 0);
        bub.setPosition(bL - A.L / P - tipX, bB - (A.H - A.B) / P - tipY);
        bub._hlnBub = true;
        holder.addChild(bub, 0);
        // khoi chu can giua MAT than (giua le tren / duoi), toa do so voi mui duoi
        var cx = bL + bw / 2 - tipX, cy = bB + GB.padB + (bh - GB.padT - GB.padB) / 2 - tipY;
        var yTop = cy + th / 2, lines = [];
        for (i = 0; i < rows.length; i++) {
            var r = rows[i];
            if (f2 && i === n1) yTop -= GB.gap;
            lines.push(typeRow(holder, segsOf(r.s, game), r.size, cx, yTop - r.lh / 2, iw));
            yTop -= r.lh;
        }

        var gone = false;
        var close = function (fast) {
            if (gone) return;
            gone = true;
            if (self._npcTalk) self._npcTalk(false);
            var t = fast ? 0.18 : 0.3;
            holder.stopAllActions();
            holder.runAction(cc.sequence(cc.spawn(cc.fadeOut(t), cc.scaleTo(t, 0.86)),
                cc.callFunc(function () { self._greet = null; }), cc.removeSelf()));
        };
        // Cham dau cung = dong bong bong (nuot cham do: khong bam nham PLAY).
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            // 05/11: dang tat (`gone`) van NUOT cham - cham nhanh lan hai khong lot xuong vi / cua SHOP cua sanh
            onTouchBegan: function () { if (!gone) close(true); return true; }
        }), holder);

        // go tung ky tu, dong nay xong toi dong sau (nhip TgLobby.GREET_CPS); hostess "noi" trong luc go
        var li = 0, ci = 0;
        var step = function () {
            if (gone || li >= lines.length) return;
            ci++;
            lines[li].set(ci);
            if (ci >= lines[li].n) { li++; ci = 0; }
            if (li >= lines.length) {
                if (self._npcTalk) self._npcTalk(false);
                holder.runAction(cc.sequence(cc.delayTime(V.GREET_HOLD), cc.callFunc(function () { close(false); })));
                return;
            }
            holder.runAction(cc.sequence(cc.delayTime(TgLobby.GREET_CPS), cc.callFunc(step)));
        };
        holder.setScale(0.2);
        holder.runAction(cc.sequence(
            cc.scaleTo(0.22, 1.06).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
            cc.callFunc(function () { if (self._npcTalk) self._npcTalk(true); }), cc.callFunc(step)));
    };
    /* ---- het NPC CHAO ---- */

    /* ======================================================================
     * POPUP SANH (mockup hl_daily_f / hl_missions_f / hl_bankrupt / hl_profiles_f / hl_rules_g). Khung + tam tieu de +
     * nut X + nut pill = bo popup chung (HeartsLiner.popup 'plaque' / title / button); manh ben trong = tam tach Codex
     * (hearts-reskin-art/lob: mk_pop.py -> al.py -> cut_pop.py -> lobby/pop/*.webp). Toa do = diem thiet ke TREN
     * MOCKUP (khung 889x500, y len); p.at / p.put / p.txt doi ve goc = tam khung. Luat 19 (QUY_TRINH_RESKIN): popup
     * nao cung co "action" - khung bung, o / hang hien lan luot, so dem len, thanh tu chay, sang nhip / lap lanh.
     * ====================================================================== */
    /* @@POPKEYS@@ */
    // (lob/gen_js.py tu man.json) anh popup x1,8 px/du; PC = tam manh tren mockup (du, khung 889x500, y len) - 38 anh 192 KB
    V.add({
        hln_pop_bk_case: { f: 'lobby/pop/bk_case.webp', w: 316, h: 207 },
        hln_pop_bk_spark: { f: 'lobby/pop/bk_spark.webp', w: 69, h: 90 },
        hln_pop_dl_c1: { f: 'lobby/pop/dl_c1.webp', w: 107, h: 97 },
        hln_pop_dl_c2: { f: 'lobby/pop/dl_c2.webp', w: 105, h: 97 },
        hln_pop_dl_c3: { f: 'lobby/pop/dl_c3.webp', w: 112, h: 96 },
        hln_pop_dl_c4: { f: 'lobby/pop/dl_c4.webp', w: 94, h: 83 },
        hln_pop_dl_c5: { f: 'lobby/pop/dl_c5.webp', w: 105, h: 100 },
        hln_pop_dl_c6: { f: 'lobby/pop/dl_c6.webp', w: 107, h: 110 },
        hln_pop_dl_check: { f: 'lobby/pop/dl_check.webp', w: 81, h: 75 },
        hln_pop_dl_chest: { f: 'lobby/pop/dl_chest.webp', w: 168, h: 154 },
        hln_pop_dl_got: { f: 'lobby/pop/dl_got.webp', w: 153, h: 266 },
        hln_pop_dl_tile: { f: 'lobby/pop/dl_tile.webp', w: 150, h: 266 },
        hln_pop_dl_tile7: { f: 'lobby/pop/dl_tile7.webp', w: 208, h: 271 },
        hln_pop_dl_today: { f: 'lobby/pop/dl_today.webp', w: 156, h: 277 },
        hln_pop_ms_claim: { f: 'lobby/pop/ms_claim.webp', w: 170, h: 82 },
        hln_pop_ms_claim_off: { f: 'lobby/pop/ms_claim_off.webp', w: 168, h: 82 },
        hln_pop_ms_coin: { f: 'lobby/pop/ms_coin.webp', w: 57, h: 59 },
        hln_pop_ms_done: { f: 'lobby/pop/ms_done.webp', w: 103, h: 105 },
        hln_pop_ms_fill: { f: 'lobby/pop/ms_fill.webp', w: 313, h: 36 },
        hln_pop_ms_i_hand: { f: 'lobby/pop/ms_i_hand.webp', w: 134, h: 139 },
        hln_pop_ms_i_video: { f: 'lobby/pop/ms_i_video.webp', w: 133, h: 137 },
        hln_pop_ms_i_win: { f: 'lobby/pop/ms_i_win.webp', w: 133, h: 139 },
        hln_pop_ms_rim: { f: 'lobby/pop/ms_rim.webp', w: 323, h: 44 },
        hln_pop_ms_row: { f: 'lobby/pop/ms_row.webp', w: 952, h: 171 },
        hln_pop_ms_row_done: { f: 'lobby/pop/ms_row_done.webp', w: 952, h: 164 },
        hln_pop_ms_track: { f: 'lobby/pop/ms_track.webp', w: 313, h: 36 },
        hln_pop_pf_pill: { f: 'lobby/pop/pf_pill.webp', w: 302, h: 123 },
        hln_pop_pf_ring: { f: 'lobby/pop/pf_ring.webp', w: 285, h: 250 },
        hln_pop_pf_stats: { f: 'lobby/pop/pf_stats.webp', w: 675, h: 302 },
        hln_pop_ru_box: { f: 'lobby/pop/ru_box.webp', w: 242, h: 156, ins: [40, 40, 40, 40] },
        hln_pop_ru_gtp: { f: 'lobby/pop/ru_gtp.webp', w: 139, h: 70, ins: [30, 26, 30, 26] },
        hln_pop_ru_hl: { f: 'lobby/pop/ru_hl.webp', w: 247, h: 11 },
        hln_pop_ru_l: { f: 'lobby/pop/ru_l.webp', w: 220, h: 11 },
        hln_pop_ru_lab: { f: 'lobby/pop/ru_lab.webp', w: 263, h: 50, ins: [44, 0, 44, 0] },
        hln_pop_ru_next: { f: 'lobby/pop/ru_next.webp', w: 65, h: 64 },
        hln_pop_ru_prev: { f: 'lobby/pop/ru_prev.webp', w: 66, h: 65 },
        hln_pop_ru_r: { f: 'lobby/pop/ru_r.webp', w: 222, h: 11 },
        hln_pop_ru_sec: { f: 'lobby/pop/ru_sec.webp', w: 225, h: 45, ins: [40, 0, 40, 0] }
    });
    var PC = {
        bk_case: [361.69, 255.50], bk_spark: [605.90, 238.72], dl_c1: [195.31, 257.81], dl_c2: [275.75, 258.39],
        dl_c3: [355.32, 248.26], dl_c4: [432.29, 252.89], dl_c5: [511.28, 256.37], dl_c6: [590.57, 255.79],
        dl_check: [196.76, 254.63], dl_chest: [684.61, 259.84], dl_got: [193.00, 255.21], dl_tile: [511.00, 255.21],
        dl_tile7: [684.61, 255.21], dl_today: [353.01, 255.79], ms_claim: [653.07, 302.95],
        ms_claim_off: [653.36, 212.09], ms_coin: [521.70, 304.11], ms_done: [653.07, 122.40],
        ms_fill: [355.90, 200.80], ms_i_hand: [226.56, 214.70], ms_i_video: [226.85, 124.42],
        ms_i_win: [226.85, 304.98], ms_rim: [355.90, 200.80], ms_row: [444.44, 305.56],
        ms_row_done: [444.44, 125.00], ms_track: [355.90, 200.80], pf_pill: [509.26, 300.93],
        pf_ring: [355.32, 326.97], pf_stats: [443.87, 177.08], ru_gtp: [251.16, 190.68], ru_hl: [290.80, 103.88],
        ru_l: [286.17, 404.22], ru_lab: [357.93, 316.55], ru_next: [497.97, 103.59], ru_prev: [387.15, 103.30],
        ru_r: [603.30, 404.22], ru_sec: [241.90, 380.50]
    };
    /* @@POPKEYS het@@ */

    // khung tung popup (lob/mframe.py): c = tam THAN khung (vien go gu, du), w x h = than; tam tieu de (lob/mplq.py):
    // p = tam (du), pw x ph = tam NHIN THAY tren mockup; ts = co chu; x = tam nut X (du), xs = co nut X (vong vang mockup
    // ~42-46 du / nut kit nhin thay 32 du).
    var PG = {
        daily: { title: 'DAILY BONUS', c: [445.2, 213.0], w: 637.2, h: 332.2, p: [444.2, 369.5], pw: 316, ph: 55.0, ts: 33,
                 x: [727.4, 364.0], xs: 1.37 },
        miss: { title: 'DAILY MISSIONS', c: [444.7, 238.7], w: 581.6, h: 360.5, p: [444.4, 403.9], pw: 344, ph: 62.0, ts: 33,
                x: [724.5, 407.4], xs: 1.42 },
        bk: { title: 'BANKRUPT SUPPORT', c: [443.0, 233.8], w: 449.7, h: 309.0, p: [444.7, 380.2], pw: 298, ph: 48.6, ts: 24,
              x: [636.6, 358.2], xs: 1.22 },
        prof: { title: 'PROFILES', c: [443.6, 241.6], w: 432.3, h: 339.7, p: [443.3, 400.2], pw: 235, ph: 51.0, ts: 27,
                x: [622.1, 375.0], xs: 1.37 },
        rules: { title: 'GAME RULES', c: [444.4, 237.6], w: 585.6, h: 408.0, p: [443.3, 439.2], pw: 280, ph: 48.6, ts: 27,
                 x: [696.8, 415.5], xs: 1.37 }
    };
    var PLQ_H = 48.5;           // cao NHIN THAY cua hln_ui_plaque (alpha > 60: hang 8..95 = 88 px) / 1,8
    var PLQ_PAD = 5;            // le trong suot moi ben ngang cua hln_ui_plaque (9 px) / 1,8
    var VID_H = 1;              // nut 'video' core (05/11): pill kem + icon BEN TRONG, cung co nut ben canh
    function gc(v) { return cc.color(v, v, v); }

    /**
     * Popup theo mockup: HeartsLiner.popup ('plaque': khung khong hoa) lech tam dung nhu mockup; tam tieu de dung co /
     * cho mockup; nut X kit doi toi cho mockup. Tra p cua V.popup them: at(x, y) (mockup -> box), put(k, x, y, z),
     * txt(s, size, x, y, o, z), grp(x, y, z) (node con tai (x, y) - de bung / hien lan luot ca cum), abs(x, y) -> toa
     * do LAYER (tinh truoc khi dong: dong xong native bi huy), close2() = dong + onClose, isClosed().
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
                         { size: g.ts / tk, w: g.pw / tk + 2 * PLQ_PAD, maxW: g.pw / tk - 60, z: 5 });
        tt.setScale(tk);
        // 09/11: tam phong tk (DAILY BONUS 1,13 / DAILY MISSIONS 1,18) -> chu ve lai o co that (khong phong texture = net)
        V.crisp(tt.lb, g.ts / tk, tk);
        p.title = tt;
        // nut X cua kit (con cua box, z 6, 54 x 54): doi toi cho mockup
        var kids = p.box.getChildren(), i;
        for (i = 0; i < kids.length; i++) {
            var kc = kids[i];
            if (kc.getLocalZOrder() === 6 && Math.abs(kc.getContentSize().width - 54) < 0.5) {
                kc.setPosition(g.x[0] - g.c[0], g.x[1] - g.c[1]);
                kc.setScale(g.xs || 1);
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

    /** Nut pill bo chung (rose / rose_l / video / navy) rong w du NHIN THAY, tam (x, y) mockup. */
    function pbtn(p, kind, label, x, y, w, cb, o) {
        var b = V.button(p.box, kind, label, w, cb, o);
        if (b.lb) b.lb.setCascadeOpacityEnabled(true);
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        return b;
    }

    /** Nut = nguyen anh hln_* (khong 9-slice, ti le goc) + chu, tam (x, y) mockup. */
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
     * 09/11 (anh: "anh sang luot gui daily bonus ... trong rat gia"): vet sang THAT (V.fx.shine - manh cat cua chinh anh o,
     * chi sang tren phan o, khong loe ra ngoai) qua anh hln_* `key` dat tai (x, y) cua `parent` (o gian ngang `sx` lan),
     * lap moi `every` giay sau `delay`. Thay sweepLoop (qua cau orb quet ngang - loe ra ngoai o).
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

    /** Ban sao CONG SANG (additive) cua sprite hln_* `key` tai (x, y) nhap nhay - "vong sang" / "o sang". */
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

    /* ---- DAILY BONUS (hl_daily_f) --------------------------------------- */
    /** Gio con lai toi nua dem GIO MAY (CardProfile.today doi ngay luc do) - "05:12:33". */
    function untilMidnight() {
        var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
        var two = function (v) { return (v < 10 ? '0' : '') + v; };
        return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
    }

    var DL = {
        // 09/11 vet sang that qua o TODAY (fx.shine, nhu Spades): lap moi shineEvery giay
        shineEvery: 2.6, shine: { n: 30, bw: 30, deg: 22, t: 0.95, op: 135 },
        // tam + be ngang NHIN THAY o ngay 1..6 (+ x[6] = tam o ngay 7); manh: got = o ngay 1 (tag CLAIMED), today = o
        // ngay 3 (vien hong + ruy bang TODAY), tile = o ngay 5 - dat vao o khac thi gian ngang theo be rong o do
        x: [193.0, 272.6, 352.7, 432.3, 511.0, 590.0, 684.3], w: [79.3, 77.5, 79.3, 76.4, 77.5, 78.1], w7: 109.4,
        src: { got: 0, today: 2, tile: 4 }, tileY: 254.9, tileH: 138.3,
        dayY: 310.6, dayTodayY: 313.8, daySize: 14.5, amtY: 204.5, amtGotY: 199.0, amtSize: 20, amtGotSize: 18, amt7Size: 25,
        line: [444.2, 164.6], lineSize: 21.2, lineW: 470,
        claim: [330.1, 119.5, 208], claimSize: 30, vid: [556.1, 119.5, 213], vidSize: 27, mid: 443.6, btnH: 54,
        step: 0.06, t0: 0.12     // o hien lan luot: o thu i tre t0 + i x step
    };

    /** Bam DAILY ngoai sanh LUON mo popup (da nhan thi popup ghi ro + dem nguoc, nhu Gin / Pusoy / Spades). */
    /**
     * FREE COINS (video): nhu TgLobby._tapVideo nhung 09/11 (luat chung anh chot): BO toast "+N COINS" bay ngang giua man -
     * chi giu xu TO bay tu cua FREE COINS vao vi (V.flyCoins). Sanh da huy luc video tra ve: van cong xu, khong bay.
     */
    V.lobby._tapVideo = function () {
        var self = this;
        if (this._adUsedToday() >= CardLobby.AD_MAX_DAY) { this.toast('BACK TOMORROW'); return; }
        CardAds.reward('card_lobby', function (ok) {
            if (!ok) { if (!TonkUi.gone(self)) self.toast('NO VIDEO RIGHT NOW'); return; }
            CardProfile.addCoins(CardLobby.AD_REWARD);
            self._noteAdUsed();
            CardProfile.flush();
            if (TonkUi.gone(self)) return;
            var b = self._btVideo;
            self._flyCoins(b ? b.cx : self.W / 2, b ? b.cy : self.H / 2, 6, function () { self._sync(); });
        });
    };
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
        var dayO = serif({ color: INK });
        for (i = 1; i <= 7; i++) {
            var got = can ? (i < streak) : (i <= streak), today = (i === streak), old = got && !today;
            var cx = DL.x[i - 1], cy = DL.tileY;
            var cell = p.grp(cx, cy, today ? 3 : 2), art = null, tile = null;
            if (i === 7) {
                tile = cell.put('hln_pop_dl_tile7', PC.dl_tile7[0], PC.dl_tile7[1], 0);
                if (has('hln_pop_dl_chest')) art = cell.put('hln_pop_dl_chest', PC.dl_chest[0], PC.dl_chest[1], 2);
                cell.txt('DAY 7', DL.daySize, cx, DL.dayY, dayO, 4);
                var a7 = cell.txt('+' + R[6], DL.amt7Size, cx, DL.amtY, num(), 4);
                fitW(a7, '+' + R[6], DL.amt7Size, DL.w7 - 10, 0.7);
            } else {
                // manh o: got = o ngay 1 (tag CLAIMED), today = o ngay 3 (vien hong + ruy bang TODAY), tile = o ngay 5;
                // dat vao o khac thi gian ngang theo be rong o do
                var kind = old ? 'got' : (today ? 'today' : 'tile'), c = PC['dl_' + kind], s = DL.src[kind];
                tile = cell.put('hln_pop_dl_' + kind, cx + (c[0] - DL.x[s]), c[1], 0);
                if (i - 1 !== s) tile.setScaleX(tile.getScaleX() * DL.w[i - 1] / DL.w[s]);
                if (PC['dl_c' + i]) art = cell.put('hln_pop_dl_c' + i, PC['dl_c' + i][0], PC['dl_c' + i][1], 2);
                cell.txt('DAY ' + i, DL.daySize, cx, today ? DL.dayTodayY : DL.dayY, dayO, 4);
                // o da nhan: tag CLAIMED cua manh Codex nam thap hon mockup -> so xuong duoi tag, nho hon chut
                var asz = old ? DL.amtGotSize : DL.amtSize;
                var am = cell.txt('+' + R[i - 1], asz, cx, old ? DL.amtGotY : DL.amtY, num(), 4);
                fitW(am, '+' + R[i - 1], asz, DL.w[i - 1] - 8, 0.7);
            }
            var dt = DL.t0 + (i - 1) * DL.step;
            popIn(cell, dt, 0.55);
            if (got && art && has('hln_pop_dl_check')) {
                // dau tich BAT RA sau khi o da hien (o ngay 7 = giua ruong)
                var ck = cell.put('hln_pop_dl_check', cx + (PC.dl_check[0] - DL.x[0]), (i === 7) ? PC.dl_chest[1] : PC.dl_check[1], 5);
                var k0 = ck.getScale();
                ck.setScale(k0 * 0.2);
                ck.setOpacity(0);
                ck.runAction(cc.sequence(cc.delayTime(dt + 0.3),
                    cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.2, k0 * 1.25).easing(cc.easeBackOut())), cc.scaleTo(0.1, k0)));
            }
            if (today) {
                cur = p.abs(cx, cy);
                // o hom nay: sang nhip (ban sao cong sang cua chinh o) + vet sang quet + xu thuong lap lanh / nhun
                var gk = (i === 7) ? 'hln_pop_dl_tile7' : 'hln_pop_dl_today';
                var gq = (i === 7) ? PC.dl_tile7 : [cx + (PC.dl_today[0] - DL.x[2]), PC.dl_today[1]];
                var gl = glowCopy(cell, gk, gq[0] - cx, gq[1] - cy, 1, 0, 80, 0.7, dt + 0.35);
                if (i !== 7 && tile) gl.setScaleX(tile.getScaleX());
                shineLoop(cell, gk, gq[0] - cx, gq[1] - cy, (i !== 7 && tile) ? tile.getScaleX() / tile.getScaleY() : 1, 3,
                          dt + 0.5, DL.shineEvery);
                if (can && art) {
                    breathe(art, 1.07, 0.5, dt + 0.4);
                    V.fx.twinkle(cell, art.getPositionX(), art.getPositionY(), 50, 30, 3, 0.35, 0, 0.45, dt + 0.4, GOLD);
                }
            }
        }
        if (!can) {
            // DA NHAN: dong chu dem nguoc toi ngay sau + nut CLAIMED (navy, bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var line = p.txt('', DL.lineSize, DL.line[0], DL.line[1], serif(), 4);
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
            popIn(pbtn(p, 'navy', 'CLAIMED', DL.mid, DL.claim[1], DL.claim[2], function () { p.close2(); },
                       { size: DL.claimSize }), 0.55);
            return;
        }
        var ln = p.txt('', DL.lineSize, DL.line[0], DL.line[1], serif(), 4);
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
        var bc = pbtn(p, 'rose_l', 'CLAIM', DL.claim[0], DL.claim[1], DL.claim[2], function () { p.close2(); done(1); },
                      { size: DL.claimSize, h: DL.btnH });
        var bv = pbtn(p, 'video', 'x2 VIDEO', DL.vid[0], DL.vid[1], DL.vid[2], function () {
            p.close2();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: DL.vidSize, h: DL.btnH * VID_H });
        popIn(bc, 0.6);
        popIn(bv, 0.68);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- DAILY MISSIONS (hl_missions_f) --------------------------------- */
    var MS = {
        // 3 hang co dinh: tam y tung hang (manh ms_row), icon (cat tu hang nao), ten (can trai), thanh 3 lop, so dem,
        // xu + chu xu (can trai), nut CLAIM / CLAIM tat / dau tich xong
        rows: [305.6, 214.7, 125.0], rowX: 444.4,
        iconRow: { ms_i_win: 0, ms_i_hand: 1, ms_i_video: 2 },
        nameX: 267.9, nameDY: 15.9, nameSize: 16.2, nameW: 225,
        barX: 355.9, barDY: -14.8, barK: 1, cntX: 471.0, cntSize: 15, cntTDY: 0,
        // mo popup: thanh chay 0 -> tien do trong fillT s, hang dau tre fillD s, moi hang sau tre them fillStep s
        fillT: 0.75, fillD: 0.45, fillStep: 0.14, rowT0: 0.12, rowStep: 0.1,
        // 09/11 (anh: "Khi phan thuong coin lon, vi du 100 coin la text coins de vao button claim"): chu xu toi da toi
        // mep trai nut CLAIM (653 - 47) tru 8 diem -> amtW 61 (dai hon thi thu, min 0,7)
        coinX: 521.7, coinDY: -1.5, amtX: 539.9, amtDY: -0.6, amtSize: 12.1, amtW: 61, amtMin: 0.7,
        claimX: 653.07, claimDY: -2.65, offX: 653.36, offDY: -2.6, doneX: 653.07, doneDY: -2.6, claimSize: 18.8,
        claimTY: 1.5,
        // 09/11 (anh: "dong thong tin ben duoi title dang hoi sat slot title, ha thap 1 chut"): 368,3 -> 362,5 (cach tam
        // tieu de ~14, cach hang dau ~9)
        sub: [449.9, 362.5], subSize: 13.5, subW: 430
    };
    var MS_OFF_TXT = gc(228);
    var MS_ICON = { win: 'hln_pop_ms_i_win', hand: 'hln_pop_ms_i_hand', games: 'hln_pop_ms_i_hand', video: 'hln_pop_ms_i_video' };

    /**
     * Thanh tien do CHUAN 3 LOP (cung tam): ranh toi < ruot hong (cc.ProgressTimer kieu THANH - giua chung la mat cat doc
     * thang) < vien dong RONG ruot de len tren che mep ranh / ruot. Tra ProgressTimer.
     */
    function msBar(parent, x, y) {
        var k = MS.barK;
        var a = put(parent, 'hln_pop_ms_track', x, y, 0);
        a.setScale(a.getScale() * k);
        var b = put(parent, 'hln_pop_ms_rim', x, y, 2);
        b.setScale(b.getScale() * k);
        var pt = new cc.ProgressTimer(TonkUi.sprite('hln_pop_ms_fill'));
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setScale(PX * k);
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
        var sub = p.txt('', MS.subSize, MS.sub[0], MS.sub[1], serif(), 4);
        fitW(sub, 'REWARD GOES TO THIS GAME  -  NEW MISSIONS EVERY DAY.', MS.subSize, MS.subW, 0.7);
        popIn(sub, 0.08, 0.9);
        var list = CardProfile.missions();
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = MS.rows[idx];
                // ca hang (nen + icon + ten + thanh + xu) la MOT cum -> hien lan luot
                var g = p.grp(MS.rowX, ry, 2);
                g.put(q.claimed ? 'hln_pop_ms_row_done' : 'hln_pop_ms_row', PC.ms_row[0], ry + PC.ms_row[1] - MS.rows[0], 0);
                var ik = MS_ICON[q.kind] || 'hln_pop_ms_i_hand', ic = PC[ik.replace('hln_pop_', '')];
                if (has(ik) && ic) g.put(ik, ic[0], ry + ic[1] - MS.rows[MS.iconRow[ik.replace('hln_pop_', '')]], 3);
                var nm = g.txt('', MS.nameSize, MS.nameX, ry + MS.nameDY, serif({ ax: 0 }), 4);
                fitW(nm, TgLobby.missionText(q), MS.nameSize, MS.nameW, 0.5);
                popIn(g, MS.rowT0 + idx * MS.rowStep, 0.85);
                var row = new cc.Node();
                row.setCascadeOpacityEnabled(true);
                g.addChild(row, 3);
                var L = function (x, y) { return cc.p(x - MS.rowX, y - ry); };
                // anim = lan MO popup: thanh chay 0 -> tien do, hang sau tre hon; so "x / y" dem theo thanh (nay nhe).
                // Dung lai sau CLAIM = trang thai cuoi.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = L(MS.barX, ry + MS.barDY);
                    var pt = msBar(row, bq.x, bq.y);
                    var nq = L(MS.cntX, ry + MS.barDY);
                    var lw = txt(row, '', MS.cntSize, nq.x, nq.y + MS.cntTDY, serif(), 3);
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
                    var cn = put(row, 'hln_pop_ms_coin', cq.x, cq.y, 2);
                    var aq = L(MS.amtX, ry + MS.amtDY);
                    var am = txt(row, '', MS.amtSize, aq.x, aq.y, serif({ ax: 0 }), 3);
                    fitW(am, '+' + q.reward + ' COINS', MS.amtSize, MS.amtW, MS.amtMin);
                    if (q.claimed) {
                        var dq = L(MS.doneX, ry + MS.doneDY);
                        var tk = put(row, 'hln_pop_ms_done', dq.x, dq.y, 3);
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
                var bk = on ? 'hln_pop_ms_claim' : 'hln_pop_ms_claim_off';
                var b = pimg(p, bk, 'CLAIM', on ? MS.claimX : MS.offX, ry + (on ? MS.claimDY : MS.offDY), function () {
                    if (q.claimed) return;
                    var gotC = CardProfile.missionClaim(idx);
                    if (!gotC) { self.toast('NOT DONE YET'); return; }
                    self.toast('+' + gotC + ' COINS');
                    b.removeFromParent(true);
                    var a = p.abs(MS.claimX, ry);
                    build(false);
                    self._flyCoins(a.x, a.y, Math.min(10, 4 + Math.round(gotC / 40)), function () { self._sync(); });
                }, { size: MS.claimSize, color: on ? WHITE : MS_OFF_TXT, ty: MS.claimTY,
                     outline: on ? cc.color(90, 10, 30) : null, outlineW: 1.2, shadow: on, shadowColor: INK_SH, z: 5 });
                popIn(b, MS.rowT0 + idx * MS.rowStep + 0.1, 0.7);
                if (on) breathe(b.vis, 1.05, 0.5, 0.9 + idx * 0.1);
            })(list[i], i);
        }
    };

    /* ---- BANKRUPT SUPPORT (hl_bankrupt) --------------------------------- */
    var BK = {
        head: [445.0, 331.6], headSize: 37, headW: 300,
        amt: [514.8, 254.4], amtSize: 62,
        line: [445.0, 184.3], lineSize: 16.5, lineW: 330,      // mockup lech phai ~15: can GIUA khung (chu can giua)
        claim: [343.9, 137.7, 177], claimSize: 31, vid: [536.6, 137.7, 188], vidSize: 25, btnH: 60
    };
    var BK_GOLD = cc.color(255, 204, 64), BK_OUT = cc.color(92, 30, 8);
    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        var p = pop(this, PG.bk, { onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        var hd = p.txt('', BK.headSize, BK.head[0], BK.head[1], serif(), 4);
        fitW(hd, 'OUT OF COINS?', BK.headSize, BK.headW, 0.7);
        popIn(hd, 0.1, 0.5);
        // ruong: quang vang xoay sau + bung vao + lap lanh tren dong xu
        var cq = p.at(PC.bk_case[0], PC.bk_case[1]);
        var bu = V.fx.burst(p.box, cq.x, cq.y + 4, 1, 0.9, 0.25, GOLD);
        bu.runAction(cc.sequence(cc.delayTime(0.8), cc.fadeTo(0.5, 140)));
        popIn(p.put('hln_pop_bk_case', PC.bk_case[0], PC.bk_case[1], 2), 0.18, 0.5);
        V.fx.twinkle(p.box, cq.x + 40, cq.y, 300, 100, 3, 0.3, 0, 0.5, 0.6, GOLD);
        // tia sang 4 canh canh "+300" (manh Codex): hien sau so roi nhap nhay
        var spk = p.put('hln_pop_bk_spark', PC.bk_spark[0], PC.bk_spark[1], 6);
        popIn(spk, 0.9, 0.2);
        spk.runAction(cc.sequence(cc.delayTime(1.25), cc.callFunc(function () {
            var k0 = spk.getScale();
            spk.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(0.45, k0 * 0.7), cc.fadeTo(0.45, 120)),
                                                       cc.spawn(cc.scaleTo(0.45, k0), cc.fadeTo(0.45, 255)))));
        })));
        var am = p.txt('+0', BK.amtSize, BK.amt[0], BK.amt[1],
                       { black: true, color: BK_GOLD, outline: BK_OUT, outlineW: 2.6, shadowColor: cc.color(40, 14, 4) }, 5);
        V.countUp(am, 0, TgKit.SUPPORT_COINS, 0.7, function (v) { return '+' + commas(v); }, 0.45);
        var ln = p.txt('', BK.lineSize, BK.line[0], BK.line[1], serif(), 4);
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
        var bc = pbtn(p, 'rose_l', 'CLAIM', BK.claim[0], BK.claim[1], BK.claim[2], function () { p.close2(); done(1); },
                      { size: BK.claimSize, h: BK.btnH });
        var bv = pbtn(p, 'video', 'x2 VIDEO', BK.vid[0], BK.vid[1], BK.vid[2], function () {
            p.close2();
            CardAds.reward('card_support_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: BK.vidSize, h: BK.btnH * VID_H });
        popIn(bc, 0.55);
        popIn(bv, 0.63);
        breathe(bc.vis, 1.04, 0.55, 1.0);
    };

    /* ---- NOT ENOUGH COINS (10/11) --------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay. Khung = BANKRUPT SUPPORT (PG.bk), ruong RONG (hln_tb_chest - nhu OUT OF COINS trong
     * ban) ben trai co quang vang, hai dong TABLE NEEDS / YOU HAVE (so dem len, so cua minh DO), dong goi y (con thieu bao
     * nhieu | het duong: dem nguoc toi qua moi) + 1-2 nut o.acts (choi ban re hon / daily / ho tro / video / CLOSE). Bam nut:
     * dong popup TRUOC roi act.run(x, y) - video thi xu bay tu nut. Daily / ho tro chi mo qua nut, khong tu bat nua.
     */
    // 10/11 (anh: "ghep popup phai that khop voi demo, text va icon trong button can chinh giua"): so do tren demo Codex
    // gen/ne_demo/demo_hearts.png (match_demo.py khop mau tung manh + cmp_sheet.py chong 50%). ty = lech doc chu trong nut
    // (do btn_center.py: chu mac dinh ty 1,5 cao hon tam MAT nut ~2 du) -> chu / icon nam dung tam mat nut.
    var NE = {
        art: [324.3, 263.7], artW: 150, glowW: 200,
        r1: 300.3, r2: 248.5, labX: 529.0, labSize: 18, labW: 120, coinX: 549.4, coin: 26.6, valX: 564.0, valSize: 32,
        line: [443.9, 185.6], lineSize: 19.5, lineW: 420,
        one: [444.3, 137.7, 236], two: [[344.6, 137.7, 186], [544.0, 137.7, 190]], btnSize: 22, btnH: 58,
        ty: { rose_l: -0.8, navy: -0.5, video: -0.5 }, icDY: -0.9
    };
    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var g = {};
        for (k in PG.bk) g[k] = PG.bk[k];
        g.title = 'NOT ENOUGH COINS';
        var p = pop(this, g, { onClose: function () { self._nePop = null; } });
        this._nePop = p;
        // ruong rong: quang vang xoay sau + bung vao
        if (has('hln_tb_chest')) {
            var cq = p.at(NE.art[0], NE.art[1]);
            // quang vang am MEM lo ra quanh ruong (demo): orb cong sang rong glowW du, sang len roi tho nhe
            var gl = V.fx.additive(V.img('hln_fx_orb'));
            gl.setColor(GOLD);
            gl.setPosition(cq.x, cq.y + 4);
            gl.setScale(gl.getScale() * NE.glowW / (V.IMG.hln_fx_orb.w * PX));
            gl.setOpacity(0);
            p.box.addChild(gl, 1);
            gl.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeTo(0.4, 210), cc.callFunc(function () {
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 150).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.9, 210).easing(cc.easeSineInOut()))));
            })));
            var art = p.put('hln_tb_chest', NE.art[0], NE.art[1], 2);
            art.setScale(NE.artW / art.getContentSize().width);
            popIn(art, 0.12, 0.45);
        }
        // hai dong so: nhan (phai) | dong xu | so (trai) - so dem len, YOU HAVE do
        var rows = [['TABLE NEEDS', o.need, null], ['YOU HAVE', o.have, NE_RED]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, gr = p.grp(NE.labX, ry, 4);
            var lb = gr.txt('', NE.labSize, NE.labX, ry, serif(), 4);
            lb.setAnchorPoint(1, 0.5);
            fitW(lb, rows[k][0], NE.labSize, NE.labW, 0.7);
            var cn = gr.put('hln_pop_ms_coin', NE.coinX, ry, 3);
            cn.setScale(NE.coin / cn.getContentSize().width);
            var vl = gr.txt('0', NE.valSize, NE.valX, ry, num(rows[k][2] ? { color: rows[k][2] } : null), 4);
            vl.setAnchorPoint(0, 0.5);
            popIn(gr, 0.22 + 0.12 * k, 0.6);
            V.countUp(vl, 0, rows[k][1], 0.5, commas, 0.4 + 0.12 * k);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.lineSize, NE.line[0], NE.line[1], serif(), 4);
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
        // nut: nut dau (khong phai video) = rose_l tho; nut thu hai = navy; video = 'video'
        var acts = o.acts.slice(0, 2), big = false;
        for (k = 0; k < acts.length; k++) {
            (function (a, B, d) {
                var kind = a.ad ? 'video' : (a.id === 'wait' || big) ? 'navy' : 'rose_l';
                if (kind === 'rose_l') big = true;
                var at = p.abs(B[0], B[1]);
                var cb = function () { p.close2(); a.run(at.x, at.y); };
                var bt = pbtn(p, kind, a.label, B[0], B[1], B[2], cb,
                              { size: NE.btnSize, h: NE.btnH * (kind === 'video' ? VID_H : 1), ty: NE.ty[kind] });
                if (bt.icon) bt.icon.setPositionY(bt.icon.getPositionY() + NE.icDY);
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                popIn(bt, d);
                if (kind === 'rose_l' && bt.vis) breathe(bt.vis, 1.04, 0.55, 1.0);
            })(acts[k], acts.length === 1 ? NE.one : NE.two[k], 0.6 + 0.08 * k);
        }
    };

    /* ---- PROFILES (hl_profiles_f) --------------------------------------- */
    var PF = {
        av: 97, avC: [355.6, 320.6],         // anh YOU tron (duong kinh, tam) - tam vong dong lech tam anh pf_ring
        you: [468.2, 346.4], youSize: 35,
        num: [526.6, 299.5], numSize: 25, numMax: 110,
        labX: 349.0, valX: 598.0, rows: [235.8, 198.8, 161.8, 122.7], labSize: 23, labW: 150, valSize: 25, valMax: 90,
        rowT0: 0.3, rowStep: 0.1
    };
    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var p = pop(this, PG.prof, { onClose: function () { self._sheet = null; } });
        // `_sheet` = co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close2(); } };
        // avatar YOU trung tinh (hln_av_me) + vong dong: vong SANG nhip (ban sao cong sang) + sao bung
        var ring = p.grp(PC.pf_ring[0], PC.pf_ring[1], 2);
        var av = TonkUi.icon('avatar_me', PF.av, PF.av);
        av.setPosition(PF.avC[0] - PC.pf_ring[0], PF.avC[1] - PC.pf_ring[1]);
        ring.addChild(av, 1);
        var rk = ring.put('hln_pop_pf_ring', PC.pf_ring[0], PC.pf_ring[1], 2);
        glowCopy(ring, 'hln_pop_pf_ring', rk.getPositionX(), rk.getPositionY(), 3, 20, 150, 0.6, 0.4);
        popIn(ring, 0.08, 0.5);
        V.fx.stars(p.box, ring.getPositionX(), ring.getPositionY(), 6, 7, 70, 0.3, 0.45, GOLD);
        var you = p.txt('YOU', PF.youSize, PF.you[0], PF.you[1], serif(), 4);
        popIn(you, 0.16, 0.6);
        var pill = p.grp(PC.pf_pill[0], PC.pf_pill[1], 2);
        pill.put('hln_pop_pf_pill', PC.pf_pill[0], PC.pf_pill[1], 0);
        var num = pill.txt('0', PF.numSize, PF.num[0], PF.num[1], { black: true, color: CREAM, shadowColor: INK_SH }, 4);
        var coins = CardProfile.coins();
        fitW(num, commas(coins), PF.numSize, PF.numMax, 0.6);
        V.countUp(num, 0, coins, 0.8, function (v) { return commas(v); }, 0.3);
        popIn(pill, 0.2, 0.7);
        var st = p.grp(PC.pf_stats[0], PC.pf_stats[1], 1);
        st.put('hln_pop_pf_stats', PC.pf_stats[0], PC.pf_stats[1], 0);
        popIn(st, 0.22, 0.9);
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var dt = PF.rowT0 + i * PF.rowStep;
            var lb = p.txt('', PF.labSize, PF.labX, PF.rows[i], serif({ ax: 0 }), 4);
            fitW(lb, '' + rows[i][0], PF.labSize, PF.labW, 0.7);
            lb.setOpacity(0);
            lb.runAction(cc.sequence(cc.delayTime(dt), cc.fadeIn(0.2)));
            var raw = '' + rows[i][1];
            var vl = p.txt('', PF.valSize, PF.valX, PF.rows[i], serif({ ax: 1 }), 4);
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

    /* ---- GAME RULES (hl_rules_g) - dung chung SANH + BAN -------------------- *
     * Noi dung = trang luat THAT (HeartsTable.RULES_PAGES: title / head / blocks / tail), hinh theo mockup trang 1:
     * tieu de trang serif giua hai vach; muc 'h' = ruy bang burgundy chu kem canh trai; doan 't' serif nau toan be ngang;
     * `blocks` = cac HOP vien dong canh nhau (nhan burgundy tren mep hop + la that + vach + chu thich); muc la trong cot
     * (lab + cards, '>' xen giua) = HOP dai: nhan GOOD TO PASS trai + la + vach + chu thich phai. Luat 18: CHI nut X
     * dong; cum "< n / m >" GIUA day khung, cach day >= 30 px mockup. Vuot ngang = lat.
     */
    // Do tren mockup hl_rules_g trang 1 (du, khung 889x500, y len). Than trang xep TU TREN XUONG theo khoang ho do
    // duoc; noi dung dai hon vung [bot, top] thi ke lai voi MOI CO nhan he so RK < 1 (RU.kMin = san).
    var RU = {
        sub: [445.9, 402.8], subSize: 21.5, subLineDX: 12.5, subLineDY: 1.1,   // tieu de trang + hai vach
        // 09/11 (anh: "Gui rules: trang 1, nhan 2.passing bi de voi phan ben duoi. Nen hien thi font chu to hon, phan mui
        // ten trai phai va so thu tu trang ha thap hon"): chu ~ +17 %, ruy bang muc khong con de len hop ben duoi
        // (gap.hI -6,3 -> 7), cum "< n / m >" ha navDY, day noi dung bot 117 -> 106. Trang khong vua o co 1 -> tach theo
        // MUC roi gom lai (ruPack) thay vi thu nho chu.
        // 09/11 vong 4 (anh: "title phia tren (points passing,..) nen de cach phan duoi 1 doan ... trang 3 phan takes it dang
        // bi tran ca ben trai va ben phai"): than trang bat dau thap hon (top 392,5 -> 382: ten trang cach muc dau ~13 du);
        // khoang ruy bang muc -> noi dung NHIN THAY deu ~11 du (~3/4 dong chu) cho ca 3 kieu: doan chu (hT 3 -> 10, + ~1,2 le
        // tren chu), hop dai (hI 7 -> 11), hop canh nhau (hB 13 -> 22, nhan hop nho len mep tren ~11,8).
        top: 382.0, bot: 106.0, full: [201.0, 699.0],
        secH: 25, secSize: 16.5, secPad: 11, secMin: 120, secDX: 17.6,            // ruy bang muc (ru_sec)
        labH: 20, labSize: 14.5, labPad: 27, labMin: 0, labDY: 1.8,             // nhan tren mep hop (ru_lab)
        paraSize: 13.4, paraLH: 15.2,
        gtpSize: 12.6, gtpH: 32, gtpW: 76,                                       // nhan GOOD TO PASS (ru_gtp)
        cardHB: 70, boxHB: 84, cardDY: -2.8,                                     // hop canh nhau (blocks)
        cardHI: 46, boxHI: 54, cardDYI: -0.8,                                    // hop dai (la trong cot)
        cardGap: 7.9, sepW: 16, sepSize: 15, labGap: 7.5, ruleGap: 12,
        noteW: 250, noteWB: 64, noteSize: 12.2, noteSizeI: 12, noteLH: 14.2,
        // 09/11 vong 4: chu thich hop = phan CON LAI cua hop (tru le, nhan, la, vach); con < noteMin thi thu la (san cardKMin)
        inPadR: 10, boxPad: 6, noteMin: 120, cardKMin: 0.8,
        blockGap: -13.7, blockIn: 13.5, blockWA: 2.7, inIn: 3.5, inPadL: 12.7, gapK: 0.6,
        gap: { xH: 9, hT: 10, tT: 0, bT: 7, hB: 22, tB: 19, hI: 11, iI: 7, tI: 7 },
        page: [443.0, 103.6], pageSize: 19.5, kMin: 0.7, navDY: -13, packFill: 0.9, subW: 290, subMaxCh: 24, subSpan: 228
    };
    var RU_PILL_TXT = CREAM, RU_INK = INK2;
    V.RU = RU;      // harness soat chu tran (09/11 vong 4)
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

    /** Anh 9-slice `key` rong NHIN THAY w (cao h, mac dinh = co goc x RK), tam (x, y). */
    function ruBar(parent, key, x, y, w, h, z) {
        var a = V.IMG[key];
        var hh = h || a.h * PX * RK;
        var f = V.slice9(key, w / RK + 2 * V.PADU, hh / RK + 2 * V.PADU);
        f.setScale(f.getScale() * RK);
        f.setPosition(x, y);
        parent.addChild(f, z || 0);
        return f;
    }

    /** La bai that (bo bai Liner) tam (x, y), cao NHIN THAY h (CardSprite.W x H = 72 x 101). */
    function ruCard(parent, card, x, y, h, z) {
        var sp = new CardSprite(card, true);
        sp.setCascadeOpacityEnabled(true);
        sp.setScale(h / CardSprite.H);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 3);
        return sp;
    }

    /** Vach mong (manh ru_hl) tai (x, y): ngang dai w, hoac doc (vert) cao w. */
    function ruRule(parent, x, y, w, vert, z) {
        var l = put(parent, 'hln_pop_ru_hl', x, y, z || 2);
        var bw = V.IMG.hln_pop_ru_hl.w * PX - 2 * V.PADU;
        l.setScaleX(l.getScaleX() * w / bw);
        if (vert) l.setRotation(90);
        return l;
    }

    /** Nhan burgundy chu kem (ruy bang muc / nhan hop / nhan GOOD TO PASS). Tra node (pw = be ngang). */
    function ruLabel(body, key, s, size, x, y, h, padX, minW, z) {
        var g = new cc.Node();
        g.setCascadeOpacityEnabled(true);
        g.setPosition(x, y);
        body.addChild(g, z || 3);
        var ls = ('' + s).split('\n'), i, tw = 0, ts = [];
        for (i = 0; i < ls.length; i++) {
            var t = V.text(ls[i], size, { black: true, color: RU_PILL_TXT, shadow: false });
            t.setCascadeOpacityEnabled(true);
            g.addChild(t, 1);
            ts.push(t);
            tw = Math.max(tw, t.getContentSize().width);
        }
        var lh = size * 1.12;
        for (i = 0; i < ts.length; i++) ts[i].setPosition(0, (ts.length - 1) * lh / 2 - i * lh + 0.6 * RK);
        var w = Math.max(minW || 0, tw + 2 * padX);
        ruBar(g, key, 0, 0, w, h, 0);
        g.pw = w;
        return g;
    }

    /**
     * Mot HOP vi du (box vien dong) tai be ngang [x0, x1], dinh yTop (du): nhan `lab` tren mep hop (top) hoac nhan
     * GOOD TO PASS ben trai (inline), la bai that (xen `sep`), vach doc + chu thich. Tra y day.
     */
    function ruBox(p, body, it, x0, x1, yTop, inline, add, dt) {
        var R = RU, K = RK, A = function (x, y) { return p.at(x, y); };
        var w = x1 - x0, ch = (inline ? R.cardHI : R.cardHB) * K, cw = ch * CardSprite.W / CardSprite.H;
        var bh = (inline ? R.boxHI : R.boxHB) * K, cy = yTop - bh / 2, cx = (x0 + x1) / 2;
        var g = new cc.Node();
        g.setCascadeOpacityEnabled(true);
        var q0 = A(cx, cy);
        g.setPosition(q0.x, q0.y);
        body.addChild(g, 3);
        add(g, dt);
        ruBar(g, 'hln_pop_ru_box', 0, 0, w, bh, 0);
        var n = it.cards.length, j, gapC = (it.sep ? R.sepW : R.cardGap) * K;
        var cdy = (inline ? R.cardDYI : R.cardDY) * K;
        var nsz = (inline ? R.noteSizeI : R.noteSize) * K;
        var labW = 0, lab = null;
        if (inline) {
            lab = ruLabel(g, 'hln_pop_ru_gtp', it.lab.replace(' TO ', '\nTO '), R.gtpSize * K, 0, 0, R.gtpH * K, 10 * K, R.gtpW * K, 3);
            labW = lab.pw;
        }
        // 09/11 vong 4 (anh: "trang 3 phan takes it dang bi tran ca ben trai va ben phai"): chu thich KHONG con rong co dinh
        // (250 -> hang TAKES IT: nhan + 4 la xen '>' + vach + 250 = 540 > hop 491, can giua -> tran ca hai mep) ma = phan CON
        // LAI cua hop sau le hai ben, nhan, la, vach; con < noteMin thi thu la (toi da con cardKMin).
        var padL = (inline ? R.inPadL : R.boxPad) * K, padR = (inline ? R.inPadR : R.boxPad) * K;
        var fixed0 = (inline ? labW + R.labGap * K : 0) + R.ruleGap * K * 2;
        var noteW0 = inline ? Math.min(R.noteW * K, w * 0.46) : Math.min(R.noteWB * K, w * 0.36);
        var noteMin = Math.min(noteW0, R.noteMin * K);
        var cardsW = n * cw + (n - 1) * gapC, room = w - padL - padR - fixed0 - cardsW;
        if (room < noteMin && n > 0) {
            var kc = Math.max(R.cardKMin, Math.min(1, (w - padL - padR - fixed0 - noteMin - (n - 1) * gapC) / (n * cw)));
            ch *= kc;
            cw *= kc;
            cardsW = n * cw + (n - 1) * gapC;
            room = w - padL - padR - fixed0 - cardsW;
        }
        var noteW = Math.max(40, Math.min(noteW0, room));
        // chu thich: xuong dong theo be ngang danh cho no
        var nls = ruLines(body, it.note || '', nsz, noteW, serif({ color: RU_INK }));
        var nw = 0, nt = [], lh = R.noteLH * K;
        for (j = 0; j < nls.length; j++) {
            var t = V.text(nls[j], nsz, serif({ color: RU_INK, ax: 0 }));
            g.addChild(t, 4);
            nt.push(t);
            nw = Math.max(nw, t.getContentSize().width);
        }
        var total = fixed0 + cardsW + nw;
        g._ruW = w; g._ruH = bh;       // harness: co hop (soat chu tran mep hop)
        // hop dai: cum noi dung CANH TRAI cach mep hop inPadL (mockup: nhan GOOD TO PASS sat trai, chu thich keo dai
        // sang phai); khong du cho thi can giua
        var x = (inline && total + padL + padR <= w) ? -w / 2 + padL : -total / 2;
        if (lab) { lab.setPosition(x + labW / 2, 0); x += labW + R.labGap * K; }
        for (j = 0; j < n; j++) {
            ruCard(g, it.cards[j], x + cw / 2, cdy, ch, 3 + j);
            if (it.sep && j < n - 1) txt(g, it.sep, R.sepSize * K, x + cw + gapC / 2, cdy, serif({ color: RU_INK }), 4);
            x += cw + gapC;
        }
        x += R.ruleGap * K - gapC;
        ruRule(g, x, cdy, ch * 0.7, true, 2);
        x += R.ruleGap * K;
        for (j = 0; j < nt.length; j++) nt[j].setPosition(x, cdy + (nt.length - 1) * lh / 2 - j * lh);
        if (!inline && it.lab) {
            // nhan burgundy NGOI tren mep tren hop, giua hop
            ruLabel(g, 'hln_pop_ru_lab', it.lab, R.labSize * K, 0, bh / 2 + R.labDY * K, R.labH * K, R.labPad * K, R.labMin * K, 5);
        }
        return yTop - bh;
    }

    /** Xep MOT trang (head / blocks / tail) tu tren xuong vao `body` (toa do box). Tra chieu cao than (du). */
    function ruPage(p, body, pg, k) {
        RK = k;
        var R = RU, K = k, y = R.top, prev = null, nth = 0, A = function (x, yy) { return p.at(x, yy); };
        var x0 = R.full[0], x1 = R.full[1], w = x1 - x0;
        var add = function (n, dt) { n.setOpacity(0); n.runAction(cc.sequence(cc.delayTime(dt), cc.fadeIn(0.18))); };
        var para = serif({ color: RU_INK });
        var items = [].concat(pg.head || [], pg.blocks && pg.blocks.length ? [{ blocks: pg.blocks }] : [], pg.tail || []);
        for (var i = 0; i < items.length; i++) {
            var it = items[i], dt = 0.08 + 0.05 * (nth++), j;
            if (it.gap !== undefined) { y -= it.gap * R.gapK * K; continue; }
            if (it.h !== undefined) {
                // muc: ruy bang burgundy chu kem, canh trai
                y -= !prev ? 0 : R.gap.xH * K;
                var hl = ruLabel(body, 'hln_pop_ru_sec', it.h, R.secSize * K, 0, 0, R.secH * K, R.secPad * K, R.secMin * K, 3);
                var hq = A(x0 - R.secDX + hl.pw / 2, y - R.secH * K / 2);
                hl.setPosition(hq.x, hq.y);
                add(hl, dt);
                y -= R.secH * K;
                prev = 'h';
            } else if (it.t !== undefined) {
                y -= !prev ? 0 : (prev === 'h' ? R.gap.hT : (prev === 't' ? R.gap.tT : R.gap.bT)) * K;
                var ls = ruLines(body, it.t, R.paraSize * K, w - 2, para);
                for (j = 0; j < ls.length; j++) {
                    var tq = A(x0, y - R.paraLH * K * (j + 0.5));
                    add(txt(body, ls[j], R.paraSize * K, tq.x, tq.y, serif({ color: RU_INK, ax: 0 }), 4), dt);
                }
                y -= ls.length * R.paraLH * K;
                prev = 't';
            } else if (it.blocks) {
                // HOP canh nhau: be ngang chia theo so la + chu thich (mockup 1 POINT EACH rong, 13 POINTS hep)
                y -= (prev === 'h' ? R.gap.hB : R.gap.tB) * K;
                var nb = it.blocks.length, wt = [], sum = 0;
                for (j = 0; j < nb; j++) { var c0 = it.blocks[j][0]; wt.push(c0.cards.length + R.blockWA); sum += wt[j]; }
                var avail = w - R.blockGap * (nb - 1), bx = x0, yb = y;
                for (j = 0; j < nb; j++) {
                    var bw = avail * wt[j] / sum;
                    yb = Math.min(yb, ruBox(p, body, it.blocks[j][0], bx + R.blockIn, bx + bw - R.blockIn, y, false, add, dt + 0.04 * j));
                    bx += bw + R.blockGap;
                }
                y = yb;
                prev = 'b';
            } else if (it.cards) {
                // la trong cot (GOOD TO PASS / LEADS / TAKES IT): hop dai toan be ngang
                y -= (prev === 'h' ? R.gap.hI : (prev === 'b' || prev === 'i' ? R.gap.iI : R.gap.tI)) * K;
                y = ruBox(p, body, it, x0 + R.inIn, x1 - R.inIn, y, true, add, dt);
                prev = 'i';
            }
        }
        return R.top - y;
    }

    /**
     * Tach trang luat theo MUC (moi ruy bang 'n. TEN' mo mot muc; hop canh nhau `blocks` di theo muc chua no) roi GOM
     * muc lien nhau vao mot trang khi trang con vua RU.packFill x vung [bot, top] o co 1 (toi da 3 muc / trang - chua
     * khoang tho, khong de chu sat cum trang). Ten trang = ten muc (bo so): 'A', 'A & B', 'A, B & C'. Do bang cach ke that vao mot node an trong box (cung ruPage), xong go.
     */
    function ruTitle(names) {
        var t = (names.length < 3) ? names.join(' & ') : names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1];
        // ten dai (vach hai ben cham nut X / phai thu chu) -> 'MUC DAU & MORE'
        return (t.length > RU.subMaxCh) ? names[0] + ' & MORE' : t;
    }
    function ruPack(p, pages) {
        var secs = [], i, j, cur = null;
        for (i = 0; i < pages.length; i++) {
            var pg = pages[i];
            var items = [].concat(pg.head || [], pg.blocks && pg.blocks.length ? [{ blocks: pg.blocks }] : [], pg.tail || []);
            cur = null;
            for (j = 0; j < items.length; j++) {
                var it = items[j];
                if (it.h !== undefined || !cur) {
                    cur = { name: it.h !== undefined ? ('' + it.h).replace(/^\d+\.\s*/, '') : (pg.title || 'RULES'), items: [] };
                    secs.push(cur);
                }
                if (it.gap !== undefined && !cur.items.length) continue;
                cur.items.push(it);
            }
        }
        for (i = 0; i < secs.length; i++) {
            while (secs[i].items.length && secs[i].items[secs[i].items.length - 1].gap !== undefined) secs[i].items.pop();
        }
        var room = RU.top - RU.bot;
        var measure = function (pg) {
            var tmp = new cc.Node();
            tmp.setVisible(false);
            p.box.addChild(tmp, 0);
            var h = ruPage(p, tmp, pg, 1);
            tmp.removeFromParent(true);
            return h;
        };
        var out = [], acc = null;
        for (i = 0; i < secs.length; i++) {
            var sc = secs[i];
            if (acc && acc.names.length < 3) {
                var trial = { title: ruTitle(acc.names.concat([sc.name])), head: acc.items.concat(sc.items) };
                if (measure(trial) <= room * RU.packFill) { acc.names.push(sc.name); acc.items = trial.head; continue; }
            }
            if (acc) out.push({ title: ruTitle(acc.names), head: acc.items });
            acc = { names: [sc.name], items: sc.items.slice() };
        }
        if (acc) out.push({ title: ruTitle(acc.names), head: acc.items });
        return out.length ? out : pages;
    }

    /**
     * Bang luat Liner - SANH (HeartsLobby._openRules) va BAN (layer co .rulesPages). Dat `layer._hlRules` = p (p.turn(d)
     * lat trang). Chi nut X; vuot ngang / < > = lat (vong tron).
     */
    V.openRules = function (layer) {
        if (!layer || (layer._hlRules && !layer._hlRules.isClosed())) return null;
        var pages = layer.rulesPages ||
                    (layer.cfg && layer.cfg.rulesPages ? layer.cfg.rulesPages() : null) ||
                    (typeof HeartsTable !== 'undefined' ? HeartsTable.RULES_PAGES : null);
        if (!pages || !pages.length) return null;
        var page = 0, body = null, p, render;
        var turn = function (d) {
            page = (page + d + pages.length) % pages.length;
            render(d);
        };
        p = pop(layer, PG.rules, { onClose: function () { layer._hlRules = null; } });
        layer._hlRules = p;
        p.turn = function (d) { turn(d); };
        // tieu de trang serif + hai vach toi hai ben (manh Codex ru_l / ru_r, dat theo do dai chu)
        var sb = p.txt('', RU.subSize, RU.sub[0], RU.sub[1], serif({ color: INK }), 5);
        var sl = p.put('hln_pop_ru_l', RU.sub[0], RU.sub[1], 5);
        var sr = p.put('hln_pop_ru_r', RU.sub[0], RU.sub[1], 5);
        // cum "< n / m >" GIUA day khung (luat 18) + hai vach hai ben, khoang cach nhu mockup
        var ND = RU.navDY;
        var lbPage = p.txt('', RU.pageSize, RU.page[0], RU.page[1] + ND, serif({ color: INK2 }), 5);
        pimg(p, 'hln_pop_ru_prev', '', PC.ru_prev[0], PC.ru_prev[1] + ND, function () { turn(-1); }, { z: 6 });
        pimg(p, 'hln_pop_ru_next', '', PC.ru_next[0], PC.ru_next[1] + ND, function () { turn(1); }, { z: 6 });
        p.put('hln_pop_ru_hl', PC.ru_hl[0], PC.ru_hl[1] + ND, 5);
        p.put('hln_pop_ru_hl', 2 * RU.page[0] - PC.ru_hl[0], PC.ru_hl[1] + ND, 5);
        pages = ruPack(p, pages);
        // vuot ngang trong khung = lat trang (khong nuot cham: nut van nhan)
        var t0 = null;
        var sw = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) {
                if (TonkUi.gone(p.node)) { V.dropLs(p.node._fixedLs, sw); V.unlisten(sw); return false; }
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
            fitW(sb, pg.title || 'RULES', RU.subSize, RU.subW, 0.6);
            var half = sb.getContentSize().width * sb.getScale() / 2 + RU.subLineDX;
            var q = p.at(RU.sub[0], RU.sub[1]);
            // vach hai ben ngan lai khi ten dai (dau vach khong cham nut X): toi da RU.subSpan tinh tu tam
            var lwl = V.IMG.hln_pop_ru_l.w * PX, lwr = V.IMG.hln_pop_ru_r.w * PX;
            var ks = Math.max(0.3, Math.min(1, (RU.subSpan - half) / Math.max(lwl, lwr)));
            if (sl._s0 === undefined) { sl._s0 = sl.getScaleX(); sr._s0 = sr.getScaleX(); }
            sl.setScaleX(sl._s0 * ks);
            sr.setScaleX(sr._s0 * ks);
            sl.setPosition(q.x - half - lwl * ks / 2, q.y + RU.subLineDY);
            sr.setPosition(q.x + half + lwr * ks / 2, q.y + RU.subLineDY);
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
            var h1 = build(1);
            p.fit = { h1: h1, room: room, k: 1 };      // (harness doc: cao trang o co 1 / vung / he so dung)
            if (h1 > room + 0.5) {
                var lo = RU.kMin, hi = 1, best = RU.kMin, it2;
                for (it2 = 0; it2 < 6; it2++) {
                    var mid = (lo + hi) / 2;
                    if (build(mid) <= room + 0.5) { best = mid; lo = mid; } else hi = mid;
                }
                build(best);
                p.fit.k = best;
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

    /** Xu bay Liner (luat 20): dong xu Codex to, bung roi bay cong ve dong xu cua vi; vi nay moi lan cham. */
    V.lobby._flyCoins = function (fx, fy, n, onLand) {
        var self = this;
        V.flyCoins(this, fx, fy, n, this._coinXY, onLand, function () { V.bump(self._coinBump); });
    };
})();
