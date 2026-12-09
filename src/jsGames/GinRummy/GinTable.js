/**
 * GinRummy - GinTable.js - BAN CHOI, vo Tongits Go (anh chot 14/09: "op UI/ux va
 * bo cuc Tongits sang Gin Rummy, cac action cung dung tuong tu").
 *
 * Bo cuc y het TongitsTable: bot o nua tren (avatar + MOT la up tuong trung +
 * huy hieu so la), noc/bai giua ban voi mui ten nhun + dong huong dan, hang
 * BON NUT (PASS / TAKE / KNOCK / DISCARD) tren tay bai, tay bai to chom nhau
 * voi nhan SET/RUN + phu mau bo, huy hieu DEADWOOD goc phai, SORT, PEEK / SWAP
 * cot phai, dong ho vong quanh avatar, VICTORY / DEFEAT + bang tong ket TgKit.
 *
 * Action giong Tongits: cham la = chon (nhac len), cham bai / nut DISCARD = bo
 * la dang chon, keo la = doi cho (tha len bai / cao hon tay = bo), pha BOC co
 * GOI Y AN BAI (mui ten tren bai + nhac cac la ghep duoc, cham bai de lay),
 * vong mo dau (UPCARD) = nut TAKE / PASS hoac cham bai / noc.
 *
 * File nay chi VE trang thai cua GinState va DUA nuoc di vao no. Luat (GinMeld,
 * GinState, GinAI, gin-sim) KHONG doi mot dong.
 *
 * Bay JSB chep san: RepeatForever ngoai cung; DrawNode chi ve lai khi doi;
 * icon() da dat scale nen animation nhan getScale(); ngoai le trong
 * onTouchEnded bi nuot im nen boc try/catch.
 */

var GinTable = CardTable.extend(TgKit.mix({

    ctor: function (scene, levelIdx) {
        this._super({
            portrait: false,
            title: 'GIN RUMMY',
            font: TonkUi.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });
        this._tgSkin();
        this.rulesText = GinTable.RULES;
        this.rulesPages = GinTable.RULES_PAGES;

        this.scene = scene;
        this.levelIdx = (levelIdx === undefined) ? CardProfile.autoLevel('gin') : levelIdx;
        this.level = CardBot.levelName(this.levelIdx);
        this.unit = TgKit.pref('gin', 'unit', GinDefs.UNIT_CHOICES, GinDefs.UNIT_DEFAULT);   // coin / điểm
        this.seed = (Date.now() & 0x7fffffff) | 1;

        this.state = null;
        this.bot = null;
        this.names = ['YOU', 'BOT'];

        this.sp = {};            // cardId -> CardSprite (moi la ngua tren ban)
        this.oppSp = [];         // la up cua bot (1 la, hoac ca quat khi lo bai)
        this.oppShow = null;     // null | { cards:[...] } - bot dang lo nhung la nay
        this.sel = -1;           // la dang chon
        this.busy = true;
        this.drag = null;
        this.peekLeft = 1;
        this.swapLeft = 1;
        this.handsSinceAd = 0;
        this.lastAdMs = 0;
        this._sugg = null;       // goi y an bai: cac la nhac len
        this._suggOn = false;

        this._build();
        // Dot 12: SAU _build (banner goi _layout ngay khi gan).
        this._tgInit(GinDefs, 'gin');
        this._newMatch();
    },

    /* ===================================================================== *
     * 1. KHUNG TINH
     * ===================================================================== */

    _build: function () {
        var self = this, i;

        this._dnHot = new cc.DrawNode();
        this.addChild(this._dnHot, 3);

        // 14/09 (anh chot): noc/bai NHU TONGITS - o nen mo (pile_zone) om ca hai
        // chong, khong o bac, vien vang = DrawNode khop la.
        this._pileZone = TonkUi.slice('pile_zone', 10, 10);
        this.addChild(this._pileZone, 1);
        this._slotStock = TonkUi.sprite('slot_card');
        this._slotDisc = TonkUi.sprite('slot_card');
        this._slotStock.setVisible(false);
        this._slotDisc.setVisible(false);
        this.addChild(this._slotStock, 1);
        this.addChild(this._slotDisc, 1);
        this._glowStock = new cc.DrawNode();
        this._glowDisc = new cc.DrawNode();
        this._glowStock.setVisible(false);
        this._glowDisc.setVisible(false);
        this.addChild(this._glowStock, GinTable.Z_CARD + 5);
        this.addChild(this._glowDisc, GinTable.Z_CARD + 5);
        this._arrStock = TonkUi.icon('arrow_down', 30, 35);
        this._arrDisc = TonkUi.icon('arrow_down', 30, 35);
        this._arrStock.setVisible(false);
        this._arrDisc.setVisible(false);
        this.addChild(this._arrStock, GinTable.Z_LABEL);
        this.addChild(this._arrDisc, GinTable.Z_LABEL);

        // Hai ghe: 0 = minh (goc duoi trai, to), 1 = bot (nua tren).
        this._seat = [];
        for (i = 0; i < 2; i++) {
            this._seat.push(TgKit.seat(this, { me: (i === 0), font: TonkUi.FONT, count: false, align: 'avatar' }));
        }
        this._seat[0].show(true);
        this._seat[0].setName('YOU', TgKit.seatColor(0));
        this._seat[1].show(true);
        // Bang chip = DIEM TRAN (Gin khong co chip): giu icon coin an di.
        // 16/09 (anh soi): ghe BOT truoc day khong co bang diem - nguoi choi phai
        // do sang dong ti so ben trai moi biet doi thu duoc bao nhieu. Nay hai ghe
        // deu co bang diem ngay duoi avatar.
        for (i = 0; i < 2; i++) {
            this._seat[i].chipIcon.setVisible(false);
            this._seat[i].chip.setAnchorPoint(0.5, 0.5);
        }

        this._lb = {};
        this._lb.match = this._text('', 14, 0, GinDefs.C.ink2);
        // 16/09 (anh chot): dong ti so "YOU 12 - LIZA 30" o cot trai BO DI, thay
        // bang thanh DUA TOI DICH o khoang giua phia tren (xem `_buildRace`).
        this._lb.score = this._text('', 14, 0, GinDefs.C.ink2);
        this._lb.score.setVisible(false);
        this._buildRace();

        // Huy hieu DEADWOOD goc phai, ngang tam la bai.
        this._ptsBadge = TonkUi.icon('pts_badge', 62, 52);
        this.addChild(this._ptsBadge, GinTable.Z_LABEL);
        this._lbPtsCap = TonkUi.text('DW', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsCap, GinTable.Z_LABEL + 1);
        this._lbPtsFull = TonkUi.text('DEADWOOD', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsFull, GinTable.Z_LABEL + 1);
        this._lbBadge = TonkUi.text('0', 21, { color: TgKit.c(GinDefs.C.gold) });
        this.addChild(this._lbBadge, GinTable.Z_LABEL + 1);

        // Bon nut mot hang (nhu Tongits): PASS / TAKE chi song o vong mo dau.
        this._btns = {};
        this._btns.pass = TgKit.button(this, 'PASS', 124, 42, function () {
            self._onButton('pass');
        }, null, { skin: 'purple' });
        this._btns.take = TgKit.button(this, 'TAKE', 124, 42, function () {
            self._onButton('take');
        }, null, { skin: 'green' });
        this._btns.knock = TgKit.button(this, 'KNOCK', 124, 42, function () {
            self._onButton('knock');
        }, null, { skin: 'orange' });
        this._btns.discard = TgKit.button(this, 'DISCARD', 124, 42, function () {
            self._onButton('discard');
        }, null, { skin: 'yellow' });
        this._btns.peek = TgKit.button(this, 'PEEK', 112, 40, function () {
            self._onButton('peek');
        }, null, { skin: 'blue', icon: 'icon_eye', size: 16 });
        this._btns.swap = TgKit.button(this, 'SWAP', 112, 40, function () {
            self._onButton('swap');
        }, null, { skin: 'blue', ad: true, size: 14 });
        this.tagZ = GinTable.Z_CARD + 300;
        this._btnSort = TonkUi.iconButton(this, 'btn_sort', 60, function () {
            // 15/09 (anh chot): SORT chi la xep bai cua MINH - bam duoc ca khi
            // dang den luot bot; chi chan trong luc bai con dang bay (chia).
            // 28/09 (anh chot lan 2): trong PHA HA BAI van xep duoc, nhung xep
            // `_layHand` (bai CON tren tay) qua `_laySort` - `_tgSort` xep lai ca
            // `state.hands[0]`, ma la vua gui vao bo cua bot van con trong do
            // (state chi ap lay-off o `_layEnd`), nen la da gui bay ve tay.
            if (!self.state || self._dealing) return;
            if (self._layPhase) { if (self._layHandShown) self._laySort(); return; }
            self._tgSort();
        }, GinTable.Z_LABEL);

        this._clockBuild();
        this._layout(0);
        this._initTouch();
    },

    _layout: function (topPad) {
        this.topPad = topPad || 0;
        if (this._hud) this._hud.setPositionY(-this.topPad);
        if (this._tgClose) this._tgClose.setPosition(28, this.H - 26);   // 14/09: nut menu o goc, khong tut theo banner
        if (this._coinPill) this._coinPill.node.setPositionY(-this.topPad);

        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        var cx = W / 2;
        var B = GinTable.SQUEEZE_Y;
        var avail = H - B;
        var s = (avail - this.topPad) / avail;
        if (s > 1) s = 1;
        if (s < 0.70) s = 0.70;
        this.us = s;
        function Y(y0) { return B + (y0 - B) * s; }

        this.handY = 56;
        this.handS = 0.98;
        this.handL = 120;
        this.handR = W - 92;
        this.btnY = 150;          // 14/09: bang Tongits

        // 17/09: hai hang BO DA HA nam giua hang tay bai (56) va hai chong bai
        // (320) - bo cua minh o duoi, bo cua doi thu o tren.
        this.layS = GinTable.LAY_S * s;
        this.layYMe = Y(GinTable.LAY_Y_ME);
        this.layYOpp = Y(GinTable.LAY_Y_OPP);
        // Dong chu bao pha nam o hang bo KHONG duoc dung (moi van chi nguoi knock
        // ha bai): minh ha thi chu o tren, bot ha thi chu o duoi.
        this.layYTop = Y(GinTable.LAY_Y_OPP - 22);
        this.layYBot = Y(GinTable.LAY_Y_ME + 22);
        this.midY = Y(320);       // 14/09: bang Tongits
        this.midS = 0.74 * s;
        var mw = CardSprite.W * this.midS, mh = CardSprite.H * this.midS;
        this.stockX = cx - mw / 2 - 26;
        this.discX = cx + mw / 2 + 26;
        this.toastY = this.midY - 8;
        this.lineY = this.midY - mh / 2 - 24;
        this.boxY = this.midY - mh / 2 - 6;

        // 14/09 (anh chot): bot ngoi BEN PHAI nhu ghe 2 cua Tongits (avatar sat mep,
        // la up phia trong), ten tren / tien duoi thang tam avatar.
        this.seatY = Y(384);   // 16/09: 404 -> 384, ten bot trai khong con de len nut MENU
        this.oppS = 0.50;
        this._seat[1].place(W - 100, this.seatY, -1, s);
        this._seat[1].chipIcon.setVisible(false);
        this._seat[0].placeMe(50, 82);   // 16/09: 58 -> 50, chua cho nut emoji khong de vao tay bai
        // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
        this._tgCoinTopRight();
        // 21/09 (anh chot): dong "HAND n - FIRST TO x" vao BANG THONG TIN nen
        // den (TgKit._tgInfoLeft) nhu Spades, tach thanh hai hang. Nhan cu an di.
        this._lb.match.setVisible(false);
        this._infoX = 10;
        this._infoTop = Y(262);
        this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);
        // Thanh dua nam giua khoang TREN cua ban (Gin hai nguoi nen cho do trong).
        this._race.node.setPosition(cx, Y(438));

        var bw = 124, gap = 10;
        var rowW = 4 * bw + 3 * gap;
        var x0 = cx - rowW / 2 + bw / 2;
        this._btns.pass.setPosition(x0, this.btnY);
        this._btns.take.setPosition(x0 + (bw + gap), this.btnY);
        this._btns.knock.setPosition(x0 + 2 * (bw + gap), this.btnY);
        this._btns.discard.setPosition(x0 + 3 * (bw + gap), this.btnY);
        this._btns.peek.setPosition(W - 62, Y(276));   // 15/09: cot nut phai can giua truc doc
        this._btns.swap.setPosition(W - 62, Y(228));
        // 14/09 (anh chot): SORT ngang tam la bai, huy hieu DEADWOOD len tren (nhu Tongits).
        this._btnSort.setPosition(W - 46, this.handY - 4);
        var bxg = W - 44, byg = this.handY + 78;
        this._ptsBadge.setPosition(bxg, byg);
        this._lbPtsCap.setPosition(bxg, byg + 20);
        this._lbBadge.setPosition(bxg, byg - 5);
        this._lbPtsFull.setPosition(bxg, byg - 31);

        var self = this;
        if (this._pileZone) this._pileZone.removeFromParent(true);
        this._pileZone = TonkUi.slice('pile_zone', (this.discX - this.stockX) + mw + 40, mh + 32);
        this._pileZone.setPosition(cx, this.midY);
        this.addChild(this._pileZone, 1);
        // 20/09: node moi mac dinh la HIEN - phai khoi phuc trang thai that,
        // khong thi o nen tu nhien hien lai moi lan bo cuc doi (banner len
        // xuong, xoay man) ngay giua man dang tim nguoi.
        this._pileZone.setVisible(!!this._pileShown);
        var glowAt = function (dn, x) {
            dn.clear();
            CardTable.roundRect(dn, x - mw / 2 - 3, self.midY - mh / 2 - 3, mw + 6, mh + 6, 6,
                                cc.color(0, 0, 0, 0), cc.color(255, 226, 92, 255));
            dn.stopAllActions();
            dn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 110), cc.fadeTo(0.5, 255))));
        };
        glowAt(this._glowStock, this.stockX);
        glowAt(this._glowDisc, this.discX);
        this._bob(this._arrStock, this.stockX, this.midY + mh / 2 + 26);
        this._bob(this._arrDisc, this.discX, this.midY + mh / 2 + 26);

        if (this.state) this._syncAll(0);
    },

    onBannerHeight: function (h) { this._layout(h || 0); },

    onEnter: function () {
        this._super();
        this.scheduleUpdate();
    },

    onExit: function () {
        this.detachBanner();
        this._clockStop();
        this._super();
    },

    /**
     * 20/09 (anh soi): bo `turns === 0` - chia bai xong la da nhin thay tay
     * minh, bo luc do la bo cuoc chu khong phai "chua choi gi".
     */
    canLeaveFreely: function () {
        return !this.state || this.state.isHandOver() || this.state.phase === 'MATCH_OVER';
    },

    /** Bo cuoc giua van Gin = thua mot van co diem trung binh. */
    _tgHandRisk: function () { return (this.unit | 0) * GinDefs.FORFEIT_PTS; },

    update: function (dt) { this._clockTick(dt); },

    /** Het gio cua minh: PASS o vong mo dau, boc noc, hoac bo la nang nhat. */
    _autoPlay: function () {
        // Het gio luot GUI BAI thi chot luot do (khong phai nuoc di trong van).
        if (this._layMine) { this._layEnd(); return; }
        if (this.busy || !this.state || this.state.isHandOver()) return;
        var st = this.state, moves = st.legalMoves(0), i, pick = null;
        if (!moves.length) return;
        if (st.phase === 'UPCARD') {
            for (i = 0; i < moves.length; i++) if (moves[i].t === 'UP_PASS') pick = moves[i];
        } else if (st.phase === 'DRAW') {
            for (i = 0; i < moves.length; i++) if (moves[i].t === 'DRAW_STOCK') pick = moves[i];
        } else {
            var bestDw = 1e9;
            for (i = 0; i < moves.length; i++) {
                if (moves[i].t !== 'DISCARD') continue;
                if (moves[i].dw < bestDw) { bestDw = moves[i].dw; pick = moves[i]; }
            }
        }
        if (!pick) pick = moves[0];
        this._apply(pick, 0);   // 14/09: khong toast TIME UP (nhu Tongits)
    },

    /* ===================================================================== *
     * 2. TRAN / VAN
     * ===================================================================== */

    _newMatch: function () {
        var self = this;
        this._tgRigHook(this._tgDealMap());
        // `manualLayoff`: bot knock thi KHONG tu ghep la le cua minh vao bo cua no
        // - ban choi mo mot luot GUI BAI co dem nguoc (xem `_myLayoff`).
        this.state = new GinState(this.seed, { dealer: 1, manualLayoff: true });
        this.busy = true;
        this._dealing = true;   // chan goi y noc/bai thai cho den khi chia xong
        var pers = CardBot.pickPersonas(1, this.seed)[0];
        this.bot = new GinBot(this.level, this.seed ^ 0x5eed, pers);
        GinMeld.resetMemo();
        this.edgeLeft = 1;
        // Dot 12: ghep tran gia - lan dau vao ban ghe co the trong (tim nguoi);
        // choi lai thi doi thu o lai hoac nguoi moi vao.
        var first = !this._tgIds;
        var id = TgKit.rejoinIdentities(this._tgIds, this.seed, 2);
        this._tgIds = id;
        this.names = ['YOU', id.names[1]];
        this.avKeys = id.avKeys;
        TonkUi.setAvatars(id.avKeys);
        this._seat[1].setAvatar(id.avKeys[1]);
        this._seat[1].setName(this.names[1], TgKit.seatColor(1));
        var joiners = first ? TgKit.pickJoiners(2) : id.changed;
        // 20/09: ban va 17/09 ("_clearTable" goi tay o day) da duoc nang thanh
        // hop dong chung - `TgKit._tgMatchmake` tu goi `_tgWipeBoard` o dau, nen
        // khong game nao con quen don ban truoc man "dang tim nguoi" nua.
        this._tgMatchmake(joiners, function () { self._startHand(); });
    },

    /** Vi tri trong bo bai 52 la ma moi ghe nhan khi chia (GinState.newHand). */
    _tgDealMap: function () {
        var a = [], b = [], i;
        for (i = 0; i < GinDefs.HAND_SIZE; i++) { a.push(i); b.push(GinDefs.HAND_SIZE + i); }
        return [a, b];
    },

    /**
     * 17/09 (anh soi): **don SACH ban**. Truoc day chi `_startHand` moi don, ma
     * `_newMatch` lai chay `_tgMatchmake` ("dang tim nguoi") TRUOC do - nen trong
     * suot man tim nguoi van con nguyen tay bai va bo da ha cua van cu nam day.
     * Tach han ra mot ham de goi duoc o ca hai cho.
     */
    _tgWipeBoard: function () { this._clearTable(); },

    _clearTable: function () {
        var k, i;
        for (k in this.sp) if (this.sp[k] && this.sp[k].getParent()) this.sp[k].removeFromParent(true);
        this.sp = {};
        for (i = 0; i < this.oppSp.length; i++) {
            if (this.oppSp[i] && this.oppSp[i].getParent()) this.oppSp[i].removeFromParent(true);
        }
        this.oppSp = [];
        this.oppShow = null;
        this._clearTags();                 // nhan bo cua van truoc
        this._pileDecor(true);
        // 20/09 (anh soi lan 2): "slot nen giua ban van con truoc khi chia bai
        // khi tu lobby vao". `_clearTable` chay NGAY luc vao ban (qua
        // `_newMatch`), va `_pileDecor(true)` bat ca o nen lan u bai len. Ca
        // hai deu phai doi `_tgDealFx`.
        this._tgHideCenter();
        this._layPhase = false;
        this._layHandShown = false;
        this._layMelds = null;
        this._layFull = null;
        this._layRect = null;
        this._layHand = null;
        this._layLoose = null;
        this._layMine = null;
        this._laySel = -1;
        this._raceDone = false;
        this._raceQuiet = false;
        if (this._race) {
            this._race.node.setVisible(false);
            this._race.cap.setColor(cc.color(255, 255, 255));
            this._race.cap.setScale(1);
            this._race.rows[0].name.setScale(1); this._race.rows[1].name.setScale(1);
            this._race.rows[0].val.setScale(1); this._race.rows[1].val.setScale(1);
        }
        this._layClearFx();
        this._seat[0].hidePts();
        this._seat[1].hidePts();
    },

    _startHand: function () {
        var self = this, st = this.state, k;
        this._clearTable();
        // 20/09 (anh chot): o nen KHONG hien tu day nua - `_tgDealFx` bat no
        // dung luc bo bai bat dau chay. Glow + mui ten van do `_syncButtons`
        // bat theo luot, `_stockSp` do `_syncPiles`.
        this._tgPileShow(false);
        this.sel = -1;
        this.drag = null;
        this._handOrder = null;
        this._sugg = null; this._suggOn = false;
        this._resultOpen = false;
        this.peekLeft = 1;
        this.swapLeft = 1;
        this.bot.reset();
        this._clockStop();
        this._clkKey = '';
        // Thanh dua HIEN THI diem dau van; no chi chay len o pha cham diem cuoi
        // van (`_scoreFx`) chu khong nhay ngay luc `_finishHand` cong diem.
        this._raceShow = st.matchScore.slice();

        // 14/09 (anh chot): tay hien theo thu tu CHIA, chia xong moi tu xep theo
        // bac (la bay ve cho) - _afterDeal, nhu Tongits.
        this._handOrder = st.hands[0].slice();

        this.busy = true;
        this._dealing = true;
        this._tgHandLive(false);   // 15/09: day nut chi hien sau khi chia xong
        var txt = 'HAND ' + st.handNo + '  -  FIRST TO ' + st.target;
        this._tgHandLbl.setVisible(false);
        this._tgHandIntro(txt, function () {
            if (!self.getParent()) return;
            self._syncAll(0);
            // Bang dua chi bat SAU `_syncAll` - luc nay ten, diem, duong dua deu
            // da co chu. Truoc day no hien tu dau ban, tron mot mau den.
            if (self._race && !self._race.node.isVisible()) {
                self._race.node.setVisible(true);
                self._tgPopIn(self._race.node);
            }
            self._tgHandLbl.setVisible(true);
            self._tgPopIn(self._tgHandLbl);
            self._tgDealFx(function () { self._afterDeal(); });
        });
    },

    /** Chia xong: tu xep theo bac (bo cung bac dinh nhau), roi vao luot. */
    _afterDeal: function () {
        var self = this;
        this._dealing = false;
        if (!this.state) return;
        this._tgHandLive(true);
        this._sortMode = 'rank';
        this._handOrder = this._sortHandOrder(this.state.hands[0].slice(), 'rank');
        this._syncHand(TgKit.SORT_DUR);
        this.scheduleOnce(function () { if (self.state) self._step(); }, TgKit.SORT_DUR + 0.1);
    },

    _step: function () {
        var st = this.state;
        if (!st) return;
        if (st.isHandOver()) {
            this._clockStop();
            this._clkKey = '';
            this.busy = true;
            this._syncAll(GinTable.FLY);
            this._endHand();
            return;
        }
        var key = st.turn + ':' + st.phase;
        if (key !== this._clkKey) {
            this._clkKey = key;
            if (st.turn === 0 && st.phase === 'DRAW') this._computeSuggest();
            this._clockStart(st.turn, (st.phase === 'DISCARD') ? GinTable.USER_ACTION_SEC
                                                               : GinTable.USER_DRAW_SEC);
            if (st.turn !== 0 && st.phase !== 'DISCARD') {
                this._botT = GinTable.BOT_TURN_MIN + Math.random() *
                    (GinTable.BOT_TURN_MAX - GinTable.BOT_TURN_MIN);
            }
        }
        if (st.turn !== 0) {
            this.busy = true;
            this._syncInfo();
            this._syncButtons();
            this._botTurn();
            return;
        }
        this.busy = false;
        this._syncInfo();
        this._syncButtons();
    },

    _botTurn: function () {
        this._emoThink();
        var self = this, st = this.state;
        var moves = st.legalMoves(1);
        if (!moves.length) { cc.log('GIN: bot khong con nuoc di, pha = ' + st.phase); return; }
        var d;
        try { d = this.bot.decide(GinAI.viewFor(st, 1), moves); }
        catch (e) { cc.log('GIN: bot nem loi: ' + e); d = null; }
        if (!d || !d.move) d = { move: moves[0], delayMs: 400 };

        var rem = this._botT || 3.0, f;
        if (d.move.t === 'UP_TAKE' || d.move.t === 'UP_PASS') f = 0.5;
        else if (d.move.t === 'DRAW_STOCK' || d.move.t === 'DRAW_DISCARD') f = 0.4;
        else f = 0.95;
        this._botT = Math.max(0.4, rem - rem * f);
        this.scheduleOnce(function () { self._apply(d.move, 1); }, Math.max(0.05, rem * f));
    },

    /** Ap mot nuoc (ca hai ghe deu qua day de bot.observe du). */
    _apply: function (move, seat) {
        var self = this, ev;
        var st = this.state;
        this.busy = true;
        this.sel = -1;
        this.drag = null;
        this._dnHot.clear();
        this._sugg = null; this._suggOn = false;

        // Bot bo la / knock: la sinh ra tai la up cua no roi bay xuong bai.
        var fromOpp = (seat === 1);
        try { ev = st.apply(move); }
        catch (e) {
            cc.log('GIN: nuoc di bi tu choi: ' + e);
            this._toast('ILLEGAL MOVE');
            this.busy = false;
            this._syncAll(GinTable.FLY);
            this._step();
            return;
        }
        // 16/09: dong ho tat ngay khi khoa luot/pha da doi (xem TgKit._clockSync).
        this._clockSync(st.turn + ':' + st.phase);
        this.bot.observe(GinAI.viewFor(st, 1), ev);

        if (fromOpp && ev.card !== undefined && ev.type !== 'take_discard') {
            // discard / knock / gin cua bot: la NGUA moi, xuat phat tu la up cua bot.
            if (!this.sp[ev.card]) {
                var sp = new CardSprite(ev.card, false);
                sp.setScale(this.oppS);
                sp.setPosition(this._oppCardX(), this.seatY);
                this.addChild(sp, GinTable.Z_CARD + 5);
                this.sp[ev.card] = sp;
            }
        }
        if (fromOpp && ev.type === 'take_discard') {
            // Bot nhat la bai: la bay len la up cua no roi bien mat.
            var tk = this.sp[ev.card];
            if (tk) {
                delete this.sp[ev.card];
                tk.setLocalZOrder(GinTable.Z_CARD + 50);
                tk.moveTo(this._oppCardX(), this.seatY, GinTable.FLY);
                tk.runAction(cc.sequence(cc.delayTime(GinTable.FLY * 0.5), cc.callFunc(function () { tk.flip(false); }),
                                         cc.delayTime(0.25), cc.removeSelf()));
            }
        }
        if (fromOpp && ev.type === 'draw_stock' && this._stockSp) {
            var rs = new CardSprite(-1, false);
            rs.setScale(this.midS);
            rs.setPosition(this.stockX, this.midY);
            this.addChild(rs, GinTable.Z_CARD + 50);
            rs.moveTo(this._oppCardX(), this.seatY, 0.28);
            rs.runAction(cc.sequence(cc.scaleTo(0.28, this.oppS), cc.removeSelf()));
        }

        this._syncAll(GinTable.FLY);
        this.scheduleOnce(function () { self._step(); }, GinTable.BEAT);
    },

    /* ===================================================================== *
     * 3. DONG BO HINH
     * ===================================================================== */

    _syncAll: function (dur) {
        if (!this.state) return;
        // 17/09: dang ha bai / gui bai thi VI TRI LA do `_layDownFx` giu, khong de
        // `_syncHand` keo chung ve hang tay bai nua (banner quang cao thay doi
        // chieu cao cung goi `_layout` -> `_syncAll`).
        if (this._layPhase) {
            this._syncSeats(); this._syncInfo();
            // 28/09: tay minh o pha nay do `_layHandLayout` lo (huy cham, doi banner...).
            if (this._layHandShown) this._layHandLayout(dur);
            return;
        }
        this._want = {};
        this._syncPiles(dur);
        this._syncHand(dur);
        this._syncOpp();
        this._reap();
        this._syncSeats();
        this._syncInfo();
        this._syncButtons();
    },

    _put: function (card, x, y, scale, faceUp, z, dur, srcX, srcY) {
        var sp = this.sp[card];
        if (!sp) {
            sp = new CardSprite(card, !!faceUp);
            sp.setScale(scale);
            sp.setPosition((srcX === undefined) ? x : srcX, (srcY === undefined) ? y : srcY);
            this.addChild(sp, z);
            this.sp[card] = sp;
        }
        this._want[card] = 1;
        // 20/09 (anh soi): "lat la discard roi move sang chong discard va la do
        // bien mat luon". `_put` tai dung sprite cu trong `this.sp`, ma man chia
        // bai vua an no di (`_tgHideCenter`) - dat la len ban ma khong bat hien
        // lai thi la nam dung cho nhung vo hinh. Dat la len ban = la phai hien.
        sp.setVisible(true);
        this._tint(sp, false);
        sp.setLocalZOrder(z);
        if (sp.faceUp !== !!faceUp) sp.flip(!!faceUp);
        sp.setScale(scale);
        if (dur > 0) sp.moveTo(x, y, dur);
        else sp.setPosition(x, y);
        return sp;
    },

    _reap: function () {
        for (var k in this.sp) {
            if (this._want[k]) continue;
            if (this.sp[k] && this.sp[k].getParent()) this.sp[k].removeFromParent(true);
            delete this.sp[k];
        }
    },

    _syncPiles: function (dur) {
        var st = this.state, S = this.midS;
        if (!this._stockSp) {
            this._stockSp = new CardSprite(-1, false);
            this.addChild(this._stockSp, GinTable.Z_CARD - 1);
        }
        this._stockSp.setScale(S);
        this._stockSp.setPosition(this.stockX, this.midY);
        this._stockSp.setVisible(st.stock.length > 0);
        this._stockBadge(this._stockSp, st.stock.length);
        var up = st.discard[st.discard.length - 1];
        if (up !== undefined) this._put(up, this.discX, this.midY, S, true, GinTable.Z_CARD, dur);
        this._discardUnder(st.discard, this.discX, this.midY, S, GinTable.Z_CARD - 2);
    },

    /** Tay minh: giu thu tu keo xep, bo LIEN NHAU phu mau + nhan, la chom nhau. */
    _syncHand: function (dur) {
        var st = this.state, i, k;
        // 28/09: trong pha ha bai, tay minh do `_layHandLayout` lo (la da gui di
        // KHONG duoc keo ve) - moi duong toi day (SORT, keo tay...) deu bo qua.
        if (this._layPhase) return;
        var hand = st.hands[0];
        var initial = null;
        if (!this._handOrder) {
            var best = GinMeld.best(hand);
            initial = [];
            for (i = 0; i < best.melds.length; i++) initial = initial.concat(best.melds[i]);
            initial = initial.concat(best.loose);
        }
        var order = this._keepHandOrder(hand, initial);
        var melds = this._adjacentMelds(order);
        this.grp = {};
        this.groups = [];
        for (k = 0; k < melds.length; k++) {
            this.groups.push(melds[k].cards.slice());
            for (i = 0; i < melds[k].cards.length; i++) this.grp[melds[k].cards[i]] = k;
        }
        this.meldGroups = melds.length;
        // 14/09 (anh chot): luat cham diem doc DUNG cach xep nay (la ngoai bo = le).
        if (st.setArranged) st.setArranged(0, this.groups);

        var S = this.handS;
        var cw = CardSprite.W * S, chh = CardSprite.H * S;
        var n = order.length;
        var avail = this.handR - this.handL;
        var step = cw - 10;
        if (n > 1 && cw + step * (n - 1) > avail) {
            step = (avail - cw) / (n - 1);
            if (step < 14) step = 14;
        }
        var total = cw + step * (n - 1);
        var x = Math.max(this.handL, (this.handL + this.handR - total) / 2) + cw / 2;

        this.handHit = [];
        this._handCenters = [];
        for (i = 0; i < n; i++) {
            var c = order[i], cg = this.grp[c];
            var raised = (this.sel === c) || (this._suggOn && this._sugg && this._sugg.indexOf(c) >= 0);
            var lift = raised ? GinTable.SEL_LIFT : 0;
            var sp = this._put(c, x, this.handY + lift, S, true, GinTable.Z_CARD + 40 + i, dur,
                               this.stockX, this.midY);
            sp.setHint(false);
            var inMeld = (cg !== undefined);
            this._tint(sp, inMeld, cg);
            this._handCenters.push(x);
            this.handHit.push({ c: c, rect: cc.rect(x - step / 2, this.handY - chh / 2,
                                                    (i === n - 1) ? cw : step, chh) });
            x += step;
        }
        // 28/09 (anh chot): BO han nhan SET/RUN duoi cac bo tren tay - mau phu bo
        // la du. (Truoc: nhan dan sau khi chia xong, 16/09.)
        this._clearTags();
        this.order = order;

        // 15/09: thu tu tay ĐỔI BỘ -> huy hieu DEADWOOD va nut KNOCK doc `arranged`,
        // phai tinh lai ngay ca khi la do keo tay chu khong phai bam SORT.
        if (!this._inSyncInfo) { this._syncInfo(); this._syncButtons(); }

        if (this.drag && this.sp[this.drag.c]) {
            this.sp[this.drag.c].stopAllActions();
            this.sp[this.drag.c].setPosition(this.drag.x, this.drag.y);
            this.sp[this.drag.c].setLocalZOrder(CardSprite.Z_DRAG);
        }
    },

    _oppCardX: function () {
        var sv = this._seat[1];
        return sv.ax + sv.dir * (31 + 10 + CardSprite.W * this.oppS / 2);
    },

    /**
     * Tay bot: MOT la up tuong trung + huy hieu so la; khi LO BAI (`oppShow`:
     * PEEK / ngua cuoi van) thi quat ca tay ra giua nua tren, la lo ngua len.
     */
    _syncOpp: function () {
        var st = this.state, i;
        var S = this.oppS, cw = CardSprite.W * S;
        var total = st.hands[1].length;
        var show = this.oppShow;
        var want = show ? Math.max(total, show.cards.length) : Math.min(1, total);
        var arr = this.oppSp;
        while (arr.length > want) { var sp = arr.pop(); if (sp.getParent()) sp.removeFromParent(true); }
        while (arr.length < want) {
            var ns = new CardSprite(-1, false);
            ns.setScale(S);
            ns.setPosition(this._oppCardX(), this.seatY);
            this.addChild(ns, GinTable.Z_CARD);
            arr.push(ns);
        }
        var sv = this._seat[1];
        if (show) {
            var n = want;
            // 14/09: quat tu la up (phia trong avatar) huong vao giua ban (sv.dir),
            // toi da nua be ngang man.
            var span = this.W * 0.5;
            var step = Math.min(cw * 0.62, (span - cw) / Math.max(1, n - 1));
            var x0 = this._oppCardX();
            for (i = 0; i < n; i++) {
                var card = show.cards[i];
                arr[i].setScale(S);
                arr[i].setLocalZOrder(GinTable.Z_CARD + (sv.dir > 0 ? i : (n - i)));
                arr[i].moveTo(x0 + sv.dir * i * step, this.seatY, 0.2);
                this._stockBadge(arr[i], 0);
                if (card === undefined || card < 0) {
                    if (arr[i].faceUp || arr[i].cardId >= 0) arr[i].setCard(-1, false);
                } else if (arr[i].cardId !== card) {
                    // 17/09 (anh soi: "minh gin thi bot lat bai ra khong co so"):
                    // sprite cua bot co the vua duoc `new` o vong lap ngay tren,
                    // lat trong CUNG MOT khung thi hoat canh tren `_img` khong chay
                    // va la nam lai voi mat LUNG. `_faceUp` co bao hiem.
                    arr[i].setCard(card, false);
                    this._faceUp(arr[i], card);
                } else if (!arr[i].faceUp) this._faceUp(arr[i], card);
            }
        } else if (arr.length) {
            arr[0].setScale(S);
            arr[0].setLocalZOrder(GinTable.Z_CARD);
            arr[0].moveTo(this._oppCardX(), this.seatY, 0.2);
            if (arr[0].faceUp || arr[0].cardId >= 0) arr[0].setCard(-1, false);
            this._stockBadge(arr[0], total, 'plate', 46, 28);
        }
        sv.setCount(total);
    },

    /**
     * 16/09 (anh chot): ban Gin chi co HAI nguoi nen khoang giua phia tren bo
     * trong. Dat vao do THANH DUA TOI DICH cua ca hai - nhin mot cai la biet ai
     * sap cham `target` (100), gay can hon han dong chu ti so o cot trai.
     *
     * Moi hang: ten (mau ghe) - duong dua - diem. Phan da di la mot `cc.DrawNode`
     * ve LAI KHI DIEM DOI thoi (khong ve moi khung - xem ghi chu dau TgKit.js).
     */
    _buildRace: function () {
        var W = GinTable.RACE_W, H = GinTable.RACE_H, TW = GinTable.RACE_TRACK, i;
        var node = new cc.Node();
        this.addChild(node, 6);
        node.addChild(TonkUi.slice('box_dark', W, H), 0);
        // 16/09 (anh soi): chu RACE de TRANG cho noi - mau ink2 chim vao khung toi.
        var cap = TonkUi.text('', 11, { color: cc.color(255, 255, 255), font: TonkUi.FONT });
        cap.setPosition(0, H / 2 - 15);
        node.addChild(cap, 3);
        var rows = [];
        for (i = 0; i < 2; i++) {
            var y = H / 2 - 38 - i * 26;
            var nm = TonkUi.text('', 12, { color: TgKit.seatColor(i), ax: 0 });
            nm.setPosition(-W / 2 + 12, y);
            node.addChild(nm, 3);
            var x0 = -W / 2 + 12 + 60;
            var tr = TonkUi.slice('plate', TW, 14);
            tr.setPosition(x0 + TW / 2, y);
            node.addChild(tr, 1);
            var dn = new cc.DrawNode();
            node.addChild(dn, 2);
            var vl = TonkUi.text('', 14, { color: cc.color(255, 226, 92), ax: 1 });
            vl.setPosition(W / 2 - 12, y);
            node.addChild(vl, 3);
            rows.push({ name: nm, fill: dn, val: vl, x0: x0, y: y, shown: -1 });
        }
        // 17/09 (anh soi): cac o chu deu RONG cho den lan `_syncRace` dau tien -
        // hien som la mot cai bang den tron. Chi bat o `_startHand`, sau `_syncAll`.
        node.setVisible(false);
        this._race = { node: node, cap: cap, rows: rows };
    },

    /** Cap nhat thanh dua. Chi ve lai phan da di khi DIEM DOI. */
    _syncRace: function () {
        var st = this.state, r = this._race, i;
        if (!r || !st) return;
        // `_raceFinishFx` doi dong nay thanh "TARGET REACHED!" - dung ghi de len.
        if (!this._raceDone) r.cap.setString('RACE TO ' + st.target);
        for (i = 0; i < 2; i++) {
            var row = r.rows[i];
            var v = this._raceVal(i);
            row.name.setString(i === 0 ? 'YOU' : (this.names[1] || ''));
            row.val.setString('' + v);
            if (row.shown === v) continue;
            var lead = (v > row.shown);
            row.shown = v;
            row.fill.clear();
            var pct = Math.max(0, Math.min(1, v / Math.max(1, st.target)));
            if (pct > 0) {
                var w = Math.max(10, GinTable.RACE_TRACK * pct);
                CardTable.roundRect(row.fill, row.x0 + 2, row.y - 5, w - 4, 10, 4,
                                    (pct >= 1) ? cc.color(255, 226, 92) : TgKit.seatColor(i),
                                    cc.color(0, 0, 0, 0));
            }
            // Vua an diem: hang do nhun mot cai cho de thay. Trong luc so dang
            // CHAY LEN tung nac (`_scoreFx`) thi khong nhun - de yen cho no chay,
            // nhun mot phat o nac cuoi.
            if (lead && this.getParent() && !this._raceQuiet) {
                row.val.stopAllActions();
                row.val.setScale(1);
                row.val.runAction(cc.sequence(cc.scaleTo(0.12, 1.45).easing(cc.easeSineOut()),
                                              cc.scaleTo(0.16, 1)));
            }
        }
    },

    /** Diem thanh dua DANG HIEN (co the dang chay len), khong phai diem that. */
    _raceVal: function (i) {
        if (this._raceShow) return this._raceShow[i] | 0;
        return (this.state ? this.state.matchScore[i] : 0) | 0;
    },

    _syncSeats: function () {
        var st = this.state, s;
        for (s = 0; s < 2; s++) {
            var sv = this._seat[s];
            sv.turn.setVisible(st.turn === s && !st.isHandOver());
            sv.dealer.setVisible(st.dealer === s);
            sv.setChips(st.matchScore[s] + ' PTS');
        }
    },

    /** Hai hang cua bang thong tin cot trai: HAND n, FIRST TO x (xem TgKit._tgInfoLeft). */
    _infoRows: function () {
        // 21/09 (anh chot): thu da biet hien NGAY khi vao ban, khong doi state.
        var st = this.state;
        return [{ k: 'HAND', v: st ? st.handNo : 1 },
                { k: 'FIRST TO', v: st ? st.target : GinDefs.MATCH_TARGET }];
    },

    _syncInfo: function () {
        var st = this.state;
        this._inSyncInfo = true;
        this.refreshCoins();
        this._tgInfoLeft(this._infoRows(), 0);
        this._syncRace();

        var dw = st.evalHand ? st.evalHand(0).deadwood : GinMeld.best(st.hands[0]).deadwood;   // theo tay xep
        this._lbBadge.setString('' + dw);
        this._lbBadge.setColor(TgKit.c(dw <= GinDefs.KNOCK_MAX ? GinDefs.C.dwLow : GinDefs.C.gold));

        var mine = (st.turn === 0 && !st.isHandOver());
        if (st.isHandOver()) this._setTurnLine('', this._handOverLine(st.result));
        else if (st.turn !== 0) this._setTurnLine(this.names[1], ' IS THINKING...', TgKit.seatColor(1));
        else if (st.phase === 'UPCARD') this._setTurnLine('', 'TAKE THE UPCARD, OR PASS');
        else if (st.phase === 'DRAW') this._setTurnLine('', st.forcedStock ? 'BOTH PASSED - DRAW FROM STOCK'
                                        : ((this._suggOn && this._suggValid())
                                            ? 'TAP THE DISCARD TO TAKE IT (MAKES A MELD)'
                                            : 'TAP STOCK OR TAKE THE DISCARD'));
        else this._setTurnLine('', this._discardHint());

        // 17/09 (anh soi: "chua chia bai da thay border vang va mui ten"): `state`
        // duoc dung NGAY trong `_newMatch`, truoc man "dang tim nguoi" va truoc khi
        // chia, nen luc do da co `phase UPCARD / turn 0`. Phai chan them bang co
        // `_dealing` - no chi tat o `_afterDeal`.
        this._syncPileHint();
        this._inSyncInfo = false;
    },


    /**
     * Vien vang + mui ten o NOC / BAI THAI.
     *
     * Tach rieng khoi `_syncInfo` de bai test chay duoc dung phep nay ma khong
     * phai dung ca mot ban choi.
     */
    _syncPileHint: function () {
        var st = this.state;
        var mine = !!(st && st.turn === 0 && !st.isHandOver());
        // 20/09 (anh chot): "ko duoc boc thi ko border vang, ko mui ten; duoc
        // boc (stock, discard) thi co border, co mui ten".
        //
        // Nguon su that duy nhat la `legalMoves` - khong doan theo `phase` nua.
        // Hai cho sai cu:
        //   - vong mo dau (UPCARD) KHONG AI duoc boc noc, ma noc van sang vien
        //     vang; cham vao no lai hoa ra PASS - anh doc ra ngay la vo ly;
        //   - mui ten o bai thai con doi them dieu kien "la do ghep thanh bo"
        //     (`_suggValid`), nen co luc lay duoc ma khong he co mui ten.
        var mv = this._legal(), canStock = false, canDisc = false, q;
        for (q = 0; q < mv.length; q++) {
            if (mv[q].t === 'DRAW_STOCK') canStock = true;
            else if (mv[q].t === 'DRAW_DISCARD' || mv[q].t === 'UP_TAKE') canDisc = true;
        }
        // `_dealing` chi tat o `_afterDeal`: `state` da co phase/turn tu truoc
        // man chia, khong chan thi vien vang sang tu luc dang tim nguoi (17/09).
        var pre = mine && !this.busy && !this._dealing;
        this._glowStock.setVisible(pre && canStock);
        this._glowDisc.setVisible(pre && canDisc);
        this._arrStock.setVisible(pre && canStock);
        this._arrDisc.setVisible(pre && canDisc);
    },

    _legal: function () {
        var st = this.state;
        if (!st || st.isHandOver() || st.turn !== 0) return [];
        return st.legalMoves(0);
    },

    /**
     * Nuoc ngua bai tot nhat. GIN / BIG GIN an dut KNOCK, ke ca khi dang chon mot
     * la khac.
     *
     * 17/09 (anh soi): tay 3-8 ro (run 6) + 3-6 co (run 4) + 5 bich, tuc bo 5 bich
     * ra la GIN. Nhung vong cu chi so sanh deadwood va UU TIEN LA DANG CHON
     * (`return m` ngay khi `m.c === this.sel`), nen chi can lo cham vao 3 ro la nut
     * ghi KNOCK va bam vao thi bo 3 ro - PHA doi run 6 thanh run 5 de an mot nuoc
     * knock deadwood 5. Gin hon knock o moi mat (thuong +25, doi thu khong duoc
     * gui bai) nen khong bao gio duoc de la dang chon de len no.
     */
    /**
     * 18/09 (anh chot): nut KNOCK / GIN di theo LA DANG NANG. Nang mot la len,
     * diem le con lai (theo tay dang xep - ba la 10 khong xep canh nhau van la
     * le) <= 10 thi KNOCK sang (cung voi DISCARD, tuy nguoi choi chon); > 10 thi
     * chi con DISCARD. Chua nang la nao thi nut tat - khong tu chon la de ngua
     * bai thay nguoi choi nua. BIG GIN (11 la deu vao bo) khong can bo la nen
     * sang bat ke.
     */
    _knockMove: function () {
        var st = this.state;
        if (!st || st.phase !== 'DISCARD' || st.turn !== 0) return null;
        var mv = st.legalMoves(0), i, m;
        for (i = 0; i < mv.length; i++) if (mv[i].t === 'BIG_GIN') return mv[i];
        if (this.sel < 0) return null;
        for (i = 0; i < mv.length; i++) {
            m = mv[i];
            if ((m.t === 'GIN' || m.t === 'KNOCK') && m.c === this.sel) return m;
        }
        return null;
    },

    /** Dong huong dan o pha bo la, theo la dang nang. */
    _discardHint: function () {
        var st = this.state, mv = st.legalMoves(0), i, m;
        var big = false, gin = false, selDisc = false, selGin = false, selKn = false;
        for (i = 0; i < mv.length; i++) {
            m = mv[i];
            if (m.t === 'BIG_GIN') big = true;
            else if (m.t === 'GIN') { gin = true; if (m.c === this.sel) selGin = true; }
            else if (m.t === 'KNOCK') { if (m.c === this.sel) selKn = true; }
            else if (m.t === 'DISCARD') { if (m.c === this.sel) selDisc = true; }
        }
        if (big) return 'BIG GIN! TAP THE BUTTON';
        // §1.3: la vua nhat tu bai thai KHONG duoc bo lai ngay - noi ra, khong de
        // nguoi choi tuong nut hong (anh soi 18/09: "co bo ma khong hien GIN").
        if (this.sel >= 0 && !selDisc) return 'CANNOT DISCARD THE CARD YOU JUST TOOK';
        if (selGin) return 'GIN! TAP THE BUTTON TO GO OUT';
        if (gin) return 'GIN IS ON - LIFT THE ODD CARD';
        if (selKn) return 'KNOCK OR DISCARD - YOUR CALL';
        if (this.sel >= 0) return 'TAP DISCARD, OR PICK ANOTHER CARD';
        return 'PICK A CARD - THEN DISCARD OR KNOCK';
    },

    _syncButtons: function () {
        var st = this.state;
        var my = (st && !st.isHandOver() && st.turn === 0 && !this.busy);
        var up = my && st.phase === 'UPCARD';
        var act = my && st.phase === 'DISCARD';
        this._btns.pass.setEnabled(up);
        this._btns.take.setEnabled(up);
        var k = act ? this._knockMove() : null;
        this._btns.knock.setLabel(k ? (k.t === 'BIG_GIN' ? 'BIG GIN' : k.t === 'GIN' ? 'GIN' : 'KNOCK') : 'KNOCK');
        this._btns.knock.setEnabled(!!k);
        var disc = false;
        if (act && this.sel >= 0) {
            var mv = this._legal();
            for (var i = 0; i < mv.length; i++) if (mv[i].t === 'DISCARD' && mv[i].c === this.sel) disc = true;
        }
        this._btns.discard.setEnabled(disc);
        this._btns.peek.setEnabled(!!(my && this.peekLeft > 0 && !this.oppShow));
        this._btns.peek.setAd(CardProfile.booster('hint') <= 0);
        this._btns.swap.setEnabled(!!(act && this.swapLeft > 0 && st.drewFrom === 'stock' &&
                                      st.stock.length > GinDefs.WASH_AT));
    },

    /* -- goi y an bai (nhu Tongits) ----------------------------------------- */

    /** La bai ghep duoc vao bo voi tay minh: nhac cac la do len + mui ten. */
    _computeSuggest: function () {
        var st = this.state;
        this._sugg = null; this._suggOn = false;
        if (st.forcedStock) return;
        var up = st.upcard();
        if (up < 0) return;
        var hand = st.hands[0];
        var dw0 = GinMeld.best(hand).deadwood;
        var b = GinMeld.best(hand.concat([up]));
        var meld = null, i;
        for (i = 0; i < b.melds.length; i++) if (b.melds[i].indexOf(up) >= 0) { meld = b.melds[i]; break; }
        if (!meld) return;
        // Lay la bai roi bo la xau nhat: co bot deadwood thi moi goi y.
        var bestDw = 1e9;
        var h11 = hand.concat([up]);
        for (i = 0; i < h11.length; i++) {
            if (h11[i] === up) continue;
            var d = GinMeld.deadwoodAfterDiscard(h11, h11[i]);
            if (d < bestDw) bestDw = d;
        }
        if (bestDw >= dw0) return;
        this._sugg = [];
        for (i = 0; i < meld.length; i++) if (meld[i] !== up) this._sugg.push(meld[i]);
        this._suggOn = true;
    },

    _suggValid: function () {
        var st = this.state;
        if (!st || st.turn !== 0 || st.phase !== 'DRAW' || !this._sugg) return false;
        var up = st.upcard();
        if (up < 0 || this._sugg.length < 2) return false;
        var cs = this._sugg.concat([up]).sort(function (a, b) { return a - b; });
        return GinMeld.isSet(cs) || GinMeld.isRun(cs);
    },

    /** Vong mo dau: la ngua ghep duoc thanh bo voi tay minh khong. */
    _suggValidUp: function () {
        var st = this.state, up = st.upcard();
        if (up < 0) return false;
        var b = GinMeld.best(st.hands[0].concat([up]));
        for (var i = 0; i < b.melds.length; i++) if (b.melds[i].indexOf(up) >= 0) return true;
        return false;
    },

    /* ===================================================================== *
     * 4. NUT
     * ===================================================================== */

    _onButton: function (key) {
        var st = this.state;
        if (!st || this.busy) return;
        var b = this._btns[key];
        if (!b || !b.isEnabled()) return;
        var moves = this._legal(), i;
        if (key === 'pass' || key === 'take') {
            var want = (key === 'pass') ? 'UP_PASS' : 'UP_TAKE';
            for (i = 0; i < moves.length; i++) if (moves[i].t === want) { this._apply(moves[i], 0); return; }
            return;
        }
        if (key === 'knock') {
            var m = this._knockMove();
            if (m) this._apply(m, 0);
            return;
        }
        if (key === 'discard') { this._discardSelected(); return; }
        if (key === 'peek') { this._onPeek(); return; }
        if (key === 'swap') { this._onSwap(); return; }
    },

    _discardSelected: function () {
        if (this.sel < 0) { this._toast('SELECT A CARD FIRST'); return; }
        var moves = this._legal(), i;
        for (i = 0; i < moves.length; i++) {
            if (moves[i].t === 'DISCARD' && moves[i].c === this.sel) { this._apply(moves[i], 0); return; }
        }
        this._toast('CANNOT DISCARD THE CARD YOU JUST TOOK');
    },

    _drawStock: function () {
        var moves = this._legal(), i;
        for (i = 0; i < moves.length; i++) if (moves[i].t === 'DRAW_STOCK') { this._apply(moves[i], 0); return; }
    },

    _takeDiscard: function () {
        var moves = this._legal(), i;
        for (i = 0; i < moves.length; i++) if (moves[i].t === 'DRAW_DISCARD') { this._apply(moves[i], 0); return; }
        this._toast('BOTH PASSED - DRAW FROM STOCK');
    },

    /* -- hai mon rewarded ------------------------------------------------- */

    _onPeek: function () {
        var self = this;
        if (this.peekLeft <= 0 || this.busy || this.oppShow) return;
        if (CardProfile.useBooster('hint')) { this._doPeek(); return; }
        this._tgEdge('gin_peek', function (ok) { if (ok) self._doPeek(); });
    },

    /**
     * Xem NUA tay bot trong 3 s: quat ca tay, mot DAI la LIEN NHAU ngua len.
     * 28/09 (anh chot): truoc la 3 la bat ky rai rac trong quat; nay mo mot nua
     * so la (10 la -> 5) va cac la mo nam canh nhau - doan bat dau chon ngau
     * nhien theo seed van (van la "la bat ky", khong chon ho la tot/xau).
     */
    _doPeek: function () {
        var self = this, st = this.state;
        var total = st.hands[1].length;
        var n = Math.min(total, Math.ceil(total / 2));
        var rng = new CardRng(this.seed ^ st.handNo);
        var start = rng.int(Math.max(1, total - n + 1));
        var cards = [], i;
        for (i = 0; i < total; i++) cards.push((i >= start && i < start + n) ? st.hands[1][i] : -1);
        this.peekLeft = 0;
        this.oppShow = { cards: cards };
        this._syncOpp();
        this._syncButtons();
        this._toast(n + ' CARDS OF ' + this.names[1]);
        this.scheduleOnce(function () {
            if (self.state && !self.state.isHandOver()) { self.oppShow = null; self._syncOpp(); self._syncButtons(); }
        }, GinTable.PEEK_SEC);
    },

    /** Doi la vua boc tu NOC (1 lan/van, video). */
    _onSwap: function () {
        var self = this, st = this.state;
        if (this.swapLeft <= 0 || this.busy) return;
        if (st.turn !== 0 || st.phase !== 'DISCARD' || st.drewFrom !== 'stock') return;
        if (st.stock.length <= GinDefs.WASH_AT) { this._toast('STOCK RUNNING LOW'); return; }
        this._tgEdge('gin_swap', function (ok) {
            if (!ok) return;
            self.swapLeft = 0;
            var old = st.drewCard;
            var idx = st.hands[0].indexOf(old);
            var got = st.stock.pop();
            st.hands[0][idx] = got;
            st.stock.unshift(old);
            st.drewCard = got;
            self.sel = -1;
            self._syncAll(GinTable.FLY);
        });
    },

    /* ===================================================================== *
     * 5. CHAM
     * ===================================================================== */

    /** Cham tay bai: bo dieu khien chung TgKit (14/09). Keo len bai = bo la (_dropCard). */
    _initTouch: function () {
        var self = this;
        this._tgTouchInit({
            // Van da HAND_OVER nhung luot GUI BAI van phai cham duoc.
            ok: function () {
                if (self._layMine) return true;
                return !!(self.state && !self.state.isHandOver());
            },
            // 28/09 (anh soi "la nho len keo duoc roi treo lo lung"): khoa keo /
            // doi cho suot PHA HA BAI chu khong chi luot gui bai - tay o pha nay
            // do `_layHandLayout` lo, keo xong khong ai xep lai.
            canDrag: function () { return !self._layMine && !self._layPhase; },
            reorder: function () { return !self._layMine && !self._layPhase; },
            hot: function (p) {
                self._tgHotClear();
                if (self._canAct() && self._inSlot(p, self.discX)) {
                    self._tgHotBox(self.discX, self.midY, CardSprite.W * self.midS + 12, CardSprite.H * self.midS + 12);
                }
            },
            hotClear: function () { self._tgHotClear(); },
            drop: function (card, p) { self._dropCard(card, p); return true; },
            dbl: function (card) { return self._dblTap(card); },
            tap: function (card) { self._tapHand(card); },
            tapElse: function (p) { self._tapTable(p); }
        });
    },

    /** Cham mot la tren tay (khong keo). */
    _tapHand: function (card) {
        var st = this.state;
        if (this._layMine) { this._layTapCard(card); return; }
        if (this.busy || !st || st.turn !== 0 || st.isHandOver()) return;
        if (st.phase === 'UPCARD') return;
        if (st.phase === 'DRAW') {
            if (this._sugg) {
                // Cham la dang nhac: ha xuong (tat goi y); cham la khac: khong lam gi.
                if (this._sugg.indexOf(card) >= 0) { this._suggOn = false; this._syncHand(GinTable.SNAP); this._syncInfo(); }
                return;
            }
            this._toast('DRAW FIRST');
            return;
        }
        this._select(card);
    },

    /** Cham ngoai tay bai: noc / bai. */
    _tapTable: function (p) {
        var st = this.state;
        if (this._layMine) { this._layTapTable(p); return; }
        if (this.busy || !st || st.turn !== 0 || st.isHandOver()) return;
        if (st.phase === 'UPCARD') {
            if (this._inSlot(p, this.discX)) { this._onButton('take'); return; }
            // 20/09 (anh soi): cham noc o vong mo dau tung duoc hieu la PASS -
            // vo ly, vi noc dang KHONG boc duoc ma lai bien mot cu cham thanh
            // mot quyet dinh bo luot. Gio no chi noi ra dieu do; muon bo luot
            // thi con nut PASS.
            if (this._inSlot(p, this.stockX)) {
                this._toast('NOBODY DRAWS YET - TAKE THE UPCARD OR PASS');
                return;
            }
            return;
        }
        if (st.phase === 'DRAW') {
            if (this._inSlot(p, this.stockX)) { this._drawStock(); return; }
            if (this._inSlot(p, this.discX)) {
                if (st.forcedStock) { this._toast('BOTH PASSED - DRAW FROM STOCK'); return; }
                if (!this._suggOn && this._sugg) {
                    // Khong co mui ten: nhac lai goi y roi cham lan nua de lay.
                    this._suggOn = true;
                    this._syncHand(GinTable.SNAP); this._syncInfo();
                    return;
                }
                this._takeDiscard();
                return;
            }
            this._toast('DRAW FIRST');
            return;
        }
        // Pha BO LA.
        if (this._inSlot(p, this.discX)) { this._discardSelected(); return; }
    },

    _canAct: function () {
        var st = this.state;
        return !!(st && !this.busy && st.turn === 0 && st.phase === 'DISCARD');
    },

    _inSlot: function (p, x) {
        var cw = CardSprite.W * this.midS, ch = CardSprite.H * this.midS;
        return cc.rectContainsPoint(cc.rect(x - cw / 2 - 8, this.midY - ch / 2 - 8, cw + 16, ch + 16), p);
    },

    /** Cham mot la: chon / bo chon. Cham lan hai vao dung la = bo la. */
    _select: function (card) {
        // 17/09 (anh chot): cham lan hai thi HA XUONG, khong bo la nua. Muon bo thi
        // bam nut DISCARD hoac keo la len chong bai thai.
        if (this.sel === card) { this.sel = -1; }
        else this.sel = card;
        this._syncHand(GinTable.SNAP);
        this._syncInfo();
        this._syncButtons();
    },

    /**
     * 02/10 (anh chot): nuoc CHAM DUP cua la `card` (khong lam gi, chi chon).
     *   - luot GUI BAI (sau khi bot knock): { lay: chi so bo } - bo DAU TIEN ghep
     *     duoc, hoac { why } khi la khong ghep vao dau;
     *   - pha BO LA: BIG GIN (neu dang co) > GIN (bo la nay thanh gin) > DISCARD.
     *     KHONG BAO GIO tu KNOCK: knock de bi undercut, de nguoi choi bam nut;
     *   - con lai (pha BOC, ngoai luot): null -> cham thuong.
     */
    _dblMove: function (card) {
        var st = this.state;
        if (this._layMine) {
            var tg = this._layTargets(card);
            return tg.length ? { lay: tg[0] } : { why: 'THIS CARD DOES NOT FIT ANY MELD' };
        }
        if (this.busy || !st || st.turn !== 0 || st.isHandOver() || st.phase !== 'DISCARD') return null;
        var mv = this._legal(), i;
        for (i = 0; i < mv.length; i++) if (mv[i].t === 'BIG_GIN') return mv[i];
        for (i = 0; i < mv.length; i++) if (mv[i].t === 'GIN' && mv[i].c === card) return mv[i];
        for (i = 0; i < mv.length; i++) if (mv[i].t === 'DISCARD' && mv[i].c === card) return mv[i];
        return { why: 'CANNOT DISCARD THE CARD YOU JUST TOOK' };
    },

    _dblTap: function (card) {
        var m = this._dblMove(card);
        if (!m) return false;
        if (m.why) {
            this._toast(m.why);
            return true;
        }
        if (m.lay !== undefined) {
            this._laySel = card;
            this._layPick(m.lay);
            return true;
        }
        this._apply(m, 0);
        return true;
    },

    _dropCard: function (card, p) {
        // Pha ha bai: keo tha khong dung, tra la ve cho roi thoi (cham moi an).
        // 28/09: xet ca `_layPhase` (keo dang do tu truoc luc bot knock) chu
        // khong chi `_layMine`, khong thi `_syncAll` bi khoa va la treo tai cho.
        if (this._layPhase) { if (this._layHandShown) this._layHandLayout(GinTable.SNAP); return; }
        if (!this._canAct()) { this._syncAll(GinTable.SNAP); return; }
        var moves = this._legal(), i;
        if (this._inSlot(p, this.discX) || this._inSlot(p, this.stockX) ||
            (p.y > this.handY + GinTable.DROP_ABOVE && p.y < this.boxY)) {
            for (i = 0; i < moves.length; i++) {
                if (moves[i].t === 'DISCARD' && moves[i].c === card) { this._apply(moves[i], 0); return; }
            }
            this._toast('CANNOT DISCARD THE CARD YOU JUST TOOK');
        }
        this._syncAll(GinTable.SNAP);
    },

    /* ===================================================================== *
     * 6. KET VAN / KET TRAN
     * ===================================================================== */

    /**
     * Ngua tay bot (xep theo bo cua no), xep lai tay minh theo bo, LAY OFF tung
     * la (0,3 s/la) bay sang hang cua nguoi knock, deadwood hien tren avatar,
     * roi VICTORY / DEFEAT va bang tong ket.
     */
    _endHand: function () {
        var self = this, st = this.state, r = st.result, i, j;
        if (!r || this._resultOpen) return;

        // 16/09 (anh chot): GIN / BIG GIN (deadwood 0) la cu thang co ten rieng
        // - phô han mot bang 3 giay roi moi dien lat bai nhu cu.
        if ((r.type === 'GIN' || r.type === 'BIG_GIN') && this._specHand !== st.handNo) {
            this._specHand = st.handNo;
            var kn = r.knocker;
            // 17/09 (anh soi): `r.myMelds` LUON la bo cua NGUOI KNOCK, du ghe nao
            // knock. Ban cu lay `r.oppMelds` khi bot gin - hoa ra dem bo cua NGUOI
            // THUA ra khoe, ma nguoi thua thuong chi co mot bo.
            var km = r.myMelds || [];
            var gs = [], seen = {}, kc = this.state.hands[kn] || [], j;
            for (i = 0; i < km.length; i++) {
                gs.push(km[i].slice());
                for (j = 0; j < km[i].length; j++) seen[km[i][j]] = 1;
            }
            // Bao hiem: la nao cua tay nguoi knock chua nam trong bo nao thi van
            // phai hien ra (gin thi khong co la nao, nhung du bang cach nhom co
            // lech thi bang van khoe DUNG tay bai cua ho).
            var extra = [];
            for (i = 0; i < kc.length; i++) if (!seen[kc[i]]) extra.push(kc[i]);
            if (extra.length) gs.push(extra);
            // 17/09 (anh soi): `title_gin` la BIEU TUONG TEN GAME ("GIN RUMMY"),
            // dung cho cu gin thi doc duoc, nhung BIG GIN ma van ghi "GIN RUMMY"
            // la mat han cai dang quy nhat cua van. Big gin thi bo bieu tuong,
            // dung chu vien "BIG GIN".
            var big = (r.type === 'BIG_GIN');
            this._tgSpecialWin({
                key: big ? null : 'title_gin', fallback: big ? 'BIG GIN' : 'GIN',
                seat: kn, name: this.names[kn],
                line: (r.type === 'BIG_GIN') ? ' HIT BIG GIN - ELEVEN CARDS, NO DEADWOOD!'
                                             : ' WENT GIN - ZERO DEADWOOD!',
                groups: gs, meldCount: km.length
            }, function () { self._endHand(); });
            return;
        }

        this._resultOpen = true;
        cc.log('GIN: ket van ' + r.type + ' knocker=' + r.knocker + ' myDw=' + r.myDw +
               ' oppDw=' + r.oppDw + ' points=' + r.points);
        if (r.winner >= 0) this._emoBot(1, r.winner === 1 ? 'win' : 'lose');

        if (r.type === 'WASH') {
            this._toast('STOCK EXHAUSTED - REDEAL');
            this.scheduleOnce(function () { self._resultPanel(r); }, 1.2);
            return;
        }

        // 17/09 (anh chot): knock xong phai HA BAI XUONG BAN (kieu Tongits), roi
        // toi pha GUI BAI, gui xong moi cham diem. Ba buoc noi duoi nhau bang
        // callback - xem `_layDownFx` / `_botLayoff` hoac `_myLayoff` / `_scoreFx`.
        var score = function () {
            self._scoreFx(r, function () {
                self._endFx(r.winner === 0, function () {
                    self._seat[0].hidePts(); self._seat[1].hidePts();
                    self._resultPanel(r);
                });
            });
        };
        this._layDownFx(r, function () {
            // Bot knock ma MINH con la ghep duoc -> luot gui bai cua minh; con lai
            // (minh knock) thi bot tu gui, tung la mot.
            if (r.pendingLayoff) self._myLayoff(r, score);
            else self._botLayoff(r, score);
        });
    },

    /* == ha bai / gui bai / cham diem (17/09) ============================== */

    /**
     * KHU HA BO cua mot ghe - hoc cach cua Tongits: mot dai ngang rieng cho tung
     * chu, KHONG de vao cum noc / bai thai o giua ban (`midY`).
     *
     * Gin chi co HAI nguoi va chi NGUOI KNOCK ha bai, nen moi van chi dung mot
     * khu: `LAY_Y_ME` (150) cho ghe minh, `LAY_Y_OPP` (236) cho ghe bot. Ca hai
     * deu nam DUOI day cum noc/bai (`midY` - nua la, ~282 o ty le 1) nen khong
     * con phai an cum do di nhu ban truoc.
     */
    _layZone: function (seat) {
        return { x0: 56, x1: this.W - 56,
                 y: (seat === 0) ? this.layYMe : this.layYOpp, S: this.layS };
    },

    /**
     * Xep lai CA KHU ha bo. Goi lai moi lan mot bo nhan them la gui - cac bo tu
     * gian ra, khong bo nao phai tinh cho truoc.
     *
     * Dat luon `this._layRect[i]` = o bat cham cua bo thu i (luot gui bai cua
     * nguoi choi cham vao day de chon bo).
     */
    _layArrange: function (dur) {
        var ms = this._layMelds || [], z = this._layZone(this._laySeat);
        var S = z.S, cw = CardSprite.W * S, ch = CardSprite.H * S;
        var step = cw * GinTable.LAY_STEP, gap = GinTable.LAY_GAP * this.us;
        var i, j, total = 0, cnt = 0;
        var shown = 0;
        for (i = 0; i < ms.length; i++) {
            if (!ms[i].length) continue;      // bo chua ha la nao
            total += cw + step * (ms[i].length - 1);
            cnt += ms[i].length - 1;
            shown++;
        }
        total += gap * Math.max(0, shown - 1);
        var room = z.x1 - z.x0;
        if (total > room && cnt > 0) {
            step = Math.max(cw * 0.20, step - (total - room) / cnt);
            total = 0;
            for (i = 0; i < ms.length; i++) if (ms[i].length) total += cw + step * (ms[i].length - 1);
            total += gap * Math.max(0, shown - 1);
        }
        var x = (z.x0 + z.x1 - total) / 2;
        this._layRect = [];
        for (i = 0; i < ms.length; i++) {
            if (!ms[i].length) { this._layRect.push(null); continue; }
            var w = cw + step * (ms[i].length - 1);
            for (j = 0; j < ms[i].length; j++) {
                var sp = this.sp[ms[i][j]];
                if (!sp) continue;
                sp.setLocalZOrder(GinTable.Z_CARD + 40 + j);
                if (dur > 0) {
                    sp.stopActionByTag(CardSprite.TAG_MOVE);
                    sp.moveTo(x + cw / 2 + j * step, z.y, dur);
                    sp.runAction(cc.scaleTo(dur, S));
                } else {
                    sp.setPosition(x + cw / 2 + j * step, z.y);
                    sp.setScale(S);
                }
            }
            this._layRect.push(cc.rect(x - 8, z.y - ch / 2 - 8, w + 16, ch + 16));
            x += w + gap;
        }
    },

    /** Bat / tat khung noc - bai thai (vien, mui ten, nen cum, la noc). */
    _pileDecor: function (on) {
        var list = [this._pileZone, this._stockSp], i;
        for (i = 0; i < list.length; i++) if (list[i]) list[i].setVisible(!!on);
        // 20/09: `_layout` dung lai `_pileZone`, nen trang thai phai nam o co
        // chung (`_pileShown`) chu khong chi tren node - xem TgKit._tgPileShow.
        this._pileShown = !!on;
        // 17/09 (anh soi lan hai): vien vang + mui ten KHONG phai trang tri cum
        // bai - chung la GOI Y theo luot, chi `_syncInfo` moi duoc bat. Truoc day
        // ham nay bat luon ca bon, ma `_clearTable` goi `_pileDecor(true)` NGAY
        // trong `_newMatch` - tuc la sang ru len tu man "dang tim nguoi", truoc
        // khi chia bai. O day chi duoc phep TAT.
        var hint = [this._glowStock, this._glowDisc, this._arrStock, this._arrDisc];
        for (i = 0; i < hint.length; i++) if (hint[i]) hint[i].setVisible(false);
        for (i = 0; i < (this._discUnder || []).length; i++) {
            if (this._discUnder[i]) this._discUnder[i].setVisible(!!on);
        }
        // La tren cung cua bai thai la mot sprite trong `this.sp` (la vua knock).
        var up = this.state && this.state.discard[this.state.discard.length - 1];
        if (up !== undefined && this.sp[up]) this.sp[up].setVisible(!!on);
    },

    /** Sprite cua mot la: la cua bot chua co thi dung moi tu cho bot ngoi. */
    _laySp: function (card) {
        var sp = this.sp[card];
        if (!sp) {
            sp = new CardSprite(card, false);
            sp.setScale(this.oppS);
            sp.setPosition(this._oppCardX(), this.seatY);
            this.addChild(sp, GinTable.Z_CARD + 30);
            this.sp[card] = sp;
        }
        return sp;
    },

    /**
     * Lat mot la ve mat NGUA, co BAO HIEM.
     *
     * 17/09 (anh soi: "minh gin thi bot lat bai ra khong co so"): `CardSprite.flip`
     * chay hoat canh tren `sp._img` - la vua duoc `addChild` trong CUNG MOT khung
     * roi lat ngay thi hoat canh do co the khong chay, va la nam lai voi mat LUNG
     * (khong co bac, khong co chat). Nay:
     *   - sprite cua nguoi thua duoc dung SAN tu dau `_layDownFx`, lat o buoc sau,
     *   - va sau khi het thoi gian lat ma van chua ngua thi EP ngua thang.
     */
    _faceUp: function (sp, card) {
        if (!sp || sp.faceUp) return;
        sp.flip(true);
        this.scheduleOnce(function () {
            if (sp.getParent() && !sp.faceUp) sp.setCard(card, true);
        }, CardSprite.FLIP_HALF * 2 + 0.15);
    },

    /** Mot dong chu bao pha dang dien ra. */
    /**
     * 17/09 (anh chot): ai KNOCK thi ten nguoi do **dap ra giua ban** truoc, giu
     * mot nhip, xong bai moi ha xuong. Ten mang dung mau ten tren avatar
     * (`TgKit.seatColor`), phan " KNOCKS" de trang.
     *
     * Bo chu nam trong mot node boc dat o giua ban, con chu keo lech sang trai
     * mot nua be ngang - co the phong to tu tam ra ma khong bi troi cho.
     */
    /* 17/09: than ham da chuyen sang TgKit (`_tgSlam`) de Tonk dung chung. */
    _knockFx: function (seat, cb) {
        // Ghe minh mang ten "YOU" nen phai la "YOU KNOCK", khong phai "YOU KNOCKS".
        // 18/09 (anh chot): co BANG NEN TOI sau chu.
        this._tgSlam(seat, seat === 0 ? ' KNOCK' : ' KNOCKS', cb, { plate: true });
    },

    _layBanner: function (msg, col) {
        if (!this._layLb) {
            // 28/09 (anh chot, chu huong dan duoi ban ca 8 game): vien den deu, khong do bong.
            this._layLb = TonkUi.text('', 18, { color: cc.color(255, 226, 92), shadow: false, outline: cc.color(0, 0, 0) });
            this.addChild(this._layLb, GinTable.Z_LABEL);
        }
        this._layLb.setString(msg);
        this._layLb.setColor(col || cc.color(255, 226, 92));
        this._layLb.setPosition(this.W / 2,
                                (this._laySeat === 0) ? this.layYTop : this.layYBot);
        this._layLb.setVisible(true);
        this._layLb.stopAllActions();
        this._layLb.setScale(0.4);
        this._layLb.runAction(cc.sequence(cc.scaleTo(0.16, 1.15).easing(cc.easeSineOut()),
                                          cc.scaleTo(0.10, 1)));
    },

    _layClearFx: function () {
        if (this._layLb) this._layLb.setVisible(false);
        if (this._bonusLb) this._bonusLb.setVisible(false);
        this._layArrows([]);
        this._layDoneBtn(false);
    },

    /**
     * **Ha bai** (anh chot 17/09): CHI NGUOI KNOCK ha - bo cua ho bay xuong khu ha
     * bo cua chinh ho, GIU NGUYEN MAU GOC (khong phu mau bo nhu khi con tren tay,
     * de la gui vao sau con noi bat). Nguoi thua chi LO BAI tai cho: bot quat ca
     * tay canh ghe, minh thi bai van nam o hang tay bai (con phai cham duoc de
     * gui bai o buoc sau).
     */
    _layDownFx: function (r, cb) {
        var self = this, st = this.state, i, j;
        var kn = r.knocker;

        this._layPhase = true;
        this._laySeat = kn;
        // `_layFull` = bo day du cua nguoi knock; `_layMelds` LON DAN theo tung la
        // ha xuong, nho the ma `_layArrange` chi keo nhung la DA ha.
        this._layFull = [];
        this._layMelds = [];
        for (i = 0; i < (r.myMelds || []).length; i++) {
            this._layFull.push(r.myMelds[i].slice());
            this._layMelds.push([]);
        }
        this.sel = -1;
        this.drag = null;
        this._clearTags();
        this._tgHandLive(false);   // day nut chuc nang khong con viec (SORT van con - xep bai con tren tay)
        this._handLive = null;     // 29/09: null = het van (SORT van duoc), false = chua chia (`_tgSort` chan)
        this._layHandShown = false;
        this._clockStop();
        // 17/09 (anh chot lai): cum noc / bai thai KHONG con viec gi o pha nay -
        // an di de hang bo ha duoc VE GIUA BAN va ve TO han.
        // 18/09 (anh chot): KNOCK thi cum bai BIEN MAT DUNG LUC chu KNOCK dap
        // xuong (xem ben duoi), khong an truoc - la knock phai con nam tren bai
        // thai cho nguoi ta thay no vua bi bo.
        if (r.type === 'GIN' || r.type === 'BIG_GIN') this._pileDecor(false);
        this._setTurnLine('', '');

        // La up tuong trung cua bot go het - tu day moi la cua bot la mot sprite
        // that trong `this.sp`.
        for (i = 0; i < this.oppSp.length; i++) {
            if (this.oppSp[i] && this.oppSp[i].getParent()) this.oppSp[i].removeFromParent(true);
        }
        this.oppSp = [];
        this.oppShow = null;
        this._seat[1].setCount(st.hands[1].length);

        // Tay cua tung ghe, tach ra phan SE HA (chi nguoi knock) va phan o lai.
        var inMeld = {};
        for (i = 0; i < this._layFull.length; i++) {
            for (j = 0; j < this._layFull[i].length; j++) inMeld[this._layFull[i][j]] = 1;
        }
        // 28/09 (anh chot): tay MINH giu DUNG thu tu dang bay (`this.order`), khong
        // lay thu tu trong state - bai khong nhay cho luc bot knock, va mau bo
        // (bo = la xep LIEN NHAU) van y nhu luc choi.
        var src0 = [], seen0 = {};
        for (i = 0; i < (this.order || []).length; i++) {
            if (st.hands[0].indexOf(this.order[i]) >= 0 && !seen0[this.order[i]]) {
                src0.push(this.order[i]); seen0[this.order[i]] = 1;
            }
        }
        for (i = 0; i < st.hands[0].length; i++) if (!seen0[st.hands[0][i]]) src0.push(st.hands[0][i]);
        var rest = [[], []], src = [src0, st.hands[1]];
        for (var sN = 0; sN < 2; sN++) {
            for (i = 0; i < src[sN].length; i++) {
                var c = src[sN][i];
                if (sN === kn && inMeld[c]) continue;
                rest[sN].push(c);
            }
        }
        this._layHand = rest[0].slice();     // bai CON TREN TAY cua minh
        // Dung SAN sprite cho moi la se xuat hien - phai co mat trong canh it nhat
        // mot khung truoc khi lat (xem `_faceUp`).
        for (i = 0; i < rest[1].length; i++) this._laySp(rest[1][i]);

        // 1) bao KNOCK ra giua ban, giu mot nhip, roi bo cua nguoi knock moi bay
        //    xuong khu ha bo - lan luot, cham va ro.
        //    Gin / big gin da co bang chuc mung phô truoc roi nen khong bao lai.
        // 17/09 (anh chot): nuoc knock VAN LA MOT NUOC BO BAI - phai thay la do
        // bay xuong cot bai thai xong, nghi mot nhip, ROI moi dap chu KNOCK. Truoc
        // day `_step` chay o `BEAT` = 0,30 s, chi hon `FLY` = 0,20 s dung mot nhip
        // hinh, nen chu bat ra gan nhu cung luc la vua cham cot - nhin nhu bao
        // knock trang, khong ro la nao bi bo.
        // 18/09 (anh chot): la bay xuong bai thai -> KNOCK_WAIT 0,5 s -> chu
        // "<ten> KNOCK" (bang nen toi) dap xuong, DONG THOI cum noc / bai thai
        // bien mat -> chu tan (1,32 s) -> nghi 0,5 s -> ha bai.
        var t = GinTable.LAY_LEAD;
        if (r.type !== 'GIN' && r.type !== 'BIG_GIN') {
            this.scheduleOnce(function () { self._pileDecor(false); self._knockFx(kn); }, GinTable.KNOCK_WAIT);
            t += GinTable.KNOCK_WAIT + GinTable.KNOCK_LEAD;
        }
        for (i = 0; i < this._layFull.length; i++) {
            for (j = 0; j < this._layFull[i].length; j++) {
                (function (card, mi, delay) {
                    var sp = self._laySp(card);   // dung SAN, lat o callback ben duoi
                    self.scheduleOnce(function () {
                        if (!self.getParent() || !sp.getParent()) return;
                        sp.stopAllActions();
                        sp.setLocalZOrder(GinTable.Z_CARD + 60);
                        self._faceUp(sp, card);
                        self._tint(sp, false);          // MAU GOC (anh chot)
                        self._layMelds[mi].push(card);
                        self._layArrange(GinTable.LAY_FLY);
                    }, delay);
                })(this._layFull[i][j], i, t);
                t += GinTable.LAY_GAP_T;
            }
        }
        // 2) bai con lai: cua minh o hang tay bai, cua bot quat canh ghe (ngua).
        t += GinTable.LAY_PAUSE;
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._layHandShown = true;   // tu day SORT / tha tay / huy cham moi duoc xep lai tay
            self._layHandLayout(GinTable.LAY_FLY);
            self._layFan(rest[1], GinTable.LAY_FLY);
            // 17/09 (anh soi): bo dong "<ten> SHOWS". Khi MINH ha bai thi bang chu
            // nay roi xuong `layYTop`, nam de ngay len hang tay bai cua minh -
            // vua xau vua khong noi them duoc gi.
        }, t);
        t += GinTable.LAY_FLY + GinTable.LAY_HOLD;
        this.scheduleOnce(function () { if (self.getParent()) cb(); }, t);
    },

    /** Bai con tren tay MINH: xep lai giua hang tay bai, dung lai o bat cham. */
    _layHandLayout: function (dur) {
        var cards = this._layHand || [], i;
        var S = this.handS, cw = CardSprite.W * S, chh = CardSprite.H * S;
        var n = cards.length;
        this.handHit = [];
        if (!n) return;
        var avail = this.handR - this.handL;
        var step = cw - 10;
        if (n > 1 && cw + step * (n - 1) > avail) step = Math.max(14, (avail - cw) / (n - 1));
        var total = cw + step * (n - 1);
        var x = Math.max(this.handL, (this.handL + this.handR - total) / 2) + cw / 2;
        // 28/09 (anh chot, lat lai quyet dinh 17/09 "go het phu mau bo"): bo xep
        // LIEN NHAU van phu mau nhu luc choi (`_adjacentMelds`, cung mau nhom),
        // nhung KHONG dan nhan SET/RUN ben duoi. Chi la hinh - cham diem cua tay
        // con lai do `GinState.finishLayoff` tu tim bo tot nhat.
        var melds = this._adjacentMelds(cards), grp = {}, k;
        for (k = 0; k < melds.length; k++) {
            for (i = 0; i < melds[k].cards.length; i++) grp[melds[k].cards[i]] = k;
        }
        for (i = 0; i < n; i++) {
            var sp = this._laySp(cards[i]);
            var lift = (this._laySel === cards[i]) ? GinTable.SEL_LIFT : 0;
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            sp.setLocalZOrder(GinTable.Z_CARD + 40 + i);
            this._faceUp(sp, cards[i]);
            var cg = grp[cards[i]];
            this._tint(sp, cg !== undefined, cg);
            if (dur > 0) { sp.moveTo(x, this.handY + lift, dur); sp.runAction(cc.scaleTo(dur, S)); }
            else { sp.setPosition(x, this.handY + lift); sp.setScale(S); }
            this.handHit.push({ c: cards[i], rect: cc.rect(x - step / 2, this.handY - chh / 2,
                                                           (i === n - 1) ? cw : step, chh) });
            x += step;
        }
    },

    /** Bai con lai cua BOT: quat ngua canh ghe cua no. */
    _layFan: function (cards, dur) {
        var self = this, sv = this._seat[1], i;
        if (!cards.length) return;
        var S = this.oppS * 1.25, cw = CardSprite.W * S, n = cards.length;
        var x0 = this._oppCardX();
        // 17/09 (anh soi): quat dai de len bang RACE TO 100 o giua tren. Chan tam
        // la o XA NHAT lai truoc mep bang, roi ep buoc la hep dan cho vua - chum
        // lai thi van doc duoc so (so nam o goc tren-trai), con de lo ra thi che
        // mat bang diem.
        var rx = this._race ? this._race.node.getPositionX() : this.W / 2;
        var lim = (sv.dir > 0) ? (rx - GinTable.RACE_W / 2 - 12 - cw / 2)
                               : (rx + GinTable.RACE_W / 2 + 12 + cw / 2);
        var room = (sv.dir > 0) ? (lim - x0) : (x0 - lim);
        var step = cw * 0.66;
        if (n > 1) step = Math.min(step, Math.max(cw * 0.26, room / (n - 1)));
        step *= sv.dir;
        this._layLoose = cards.slice();   // de con xep lai sau moi la gui di
        for (i = 0; i < cards.length; i++) {
            var sp = this._laySp(cards[i]);
            sp.stopAllActions();
            // 17/09 (anh soi: "bot lat bai tren tay ra ko so"): SO cua la nam o
            // goc TREN-TRAI. Quat cua bot chay sang TRAI (sv.dir = -1) nen z phai
            // tang dan theo X - de z theo `i` la la ben TRAI nam TREN, de len dung
            // cai goc mang so cua la ben canh, ca quat chi con moi hinh chat.
            sp.setLocalZOrder(GinTable.Z_CARD + (sv.dir > 0 ? i : (n - i)));
            this._faceUp(sp, cards[i]);
            this._tint(sp, false);
            sp.moveTo(x0 + step * i, this.seatY, dur);
            sp.runAction(cc.scaleTo(dur, S));
        }
    },

    /**
     * Them mot la vao bo thu `mi` cua khu ha bo. La GUI VAO co **mau khac** cac la
     * goc (`LAY_ADD_COL`) de nhin la biet no khong phai bai cua nguoi knock.
     */
    _layAdd: function (card, mi) {
        var sp = this.sp[card];
        if (!sp || !this._layMelds[mi]) return;
        this._layMelds[mi].push(card);
        sp.stopAllActions();
        sp.setLocalZOrder(GinTable.Z_CARD + 90);
        this._faceUp(sp, card);
        this._tint(sp, true, 0, GinTable.LAY_ADD_COL);
        this._layArrange(GinTable.LAY_FLY);
        // 17/09 (anh soi: "cac la bai tach ra co khoang cach"): la vua roi khoi
        // quat cua bot de lai mot LO HONG - quat cu giu nguyen cho cu. Don lai.
        var q = this._layLoose ? this._layLoose.indexOf(card) : -1;
        if (q >= 0) {
            this._layLoose.splice(q, 1);
            this._layFan(this._layLoose, GinTable.LAY_FLY);
        }
    },

    /**
     * **Bot gui bai**: la le cua bot ghep duoc vao bo cua minh thi bay sang, TUNG
     * LA MOT, cham va ro (`LAYOFF_GAP`).
     *
     * GIN / BIG GIN khong co pha nay - `GinState` von chi tinh lay off cho KNOCK
     * (§1.5), `r.laid` rong nen ham di thang sang cham diem.
     */
    _botLayoff: function (r, cb) {
        var self = this, laid = r.laid || [], i;
        if (!laid.length) {
            this.scheduleOnce(function () { if (self.getParent()) cb(); }, GinTable.LAY_HOLD);
            return;
        }
        var t = GinTable.LAY_PAUSE;
        this.scheduleOnce(function () {
            if (self.getParent()) self._layBanner(self.names[1 - r.knocker] + ' LAYS OFF',
                                                  GinTable.LAY_ADD_COL);
        }, t - 0.1);
        for (i = 0; i < laid.length; i++) {
            (function (entry, delay) {
                self.scheduleOnce(function () {
                    if (!self.getParent()) return;
                    self._layAdd(entry.card, entry.meld);
                }, delay);
            })(laid[i], t);
            t += GinTable.LAYOFF_GAP;
        }
        t += GinTable.LAY_FLY + GinTable.LAY_HOLD;
        this.scheduleOnce(function () { if (self.getParent()) cb(); }, t);
    },

    /* -- luot GUI BAI cua nguoi choi ------------------------------------- */

    /** Nhung la con tren tay minh ghep duoc vao MOT bo nao do da ha. */
    _layCands: function () {
        var out = [], i, j, hand = this._layHand || [];
        for (i = 0; i < hand.length; i++) {
            for (j = 0; j < this._layMelds.length; j++) {
                if (GinMeld.canExtend(this._layMelds[j], hand[i])) { out.push(hand[i]); break; }
            }
        }
        return out;
    },

    /** Chi so cac bo ma `card` ghep vao duoc. */
    _layTargets: function (card) {
        var out = [], j;
        for (j = 0; j < this._layMelds.length; j++) {
            if (GinMeld.canExtend(this._layMelds[j], card)) out.push(j);
        }
        return out;
    },

    /**
     * **Luot gui bai cua nguoi choi** (anh chot 17/09): bot knock va ha bai xong,
     * minh co la ghep duoc - KE CA la dang nam trong mot bo cua minh - thi duoc
     * mot luot co dem nguoc de gui.
     *
     * Cham mot la: la DANG len, he thong tu tim cac bo ghep duoc va tro MUI TEN
     * vao. Cham vao bo nao la gui vao bo do. Het la ghep duoc, bam DONE, hoac het
     * gio thi moi cham diem.
     */
    _myLayoff: function (r, cb) {
        var self = this;
        this._laySel = -1;
        if (!this._layCands().length) {
            this.state.finishLayoff([]);
            this.scheduleOnce(function () { if (self.getParent()) cb(); }, 0.35);
            return;
        }
        this._layMine = { done: cb, chosen: [] };
        this._layBanner('YOUR TURN - TAP A CARD TO LAY OFF', GinTable.LAY_ADD_COL);
        this._layDoneBtn(true);
        this._clockStart(0, GinTable.LAYOFF_SEC);
    },

    /** Nut DONE cua luot gui bai. */
    _layDoneBtn: function (on) {
        var self = this;
        if (!on) { if (this._btnLayDone) this._btnLayDone.setVisible(false); return; }
        if (!this._btnLayDone) {
            this._btnLayDone = TgKit.button(this, 'DONE', 140, 44,
                                            function () { self._layEnd(); },
                                            null, { skin: 'orange', size: 18 });
            this._btnLayDone.setLocalZOrder(GinTable.Z_LABEL);
        }
        // 17/09 (anh chot): cung do cao voi day nut chuc nang, va nam o o CUOI
        // cung cua day - la bai giua tay nang len khong dam vao duoc.
        this._btnLayDone.setPosition(this.W / 2 + 201, this.btnY);
        this._btnLayDone.setVisible(true);
    },

    /** Mui ten chi vao cac bo dang goi y. */
    _layArrows: function (list) {
        var i;
        if (!this._layArr) this._layArr = [];
        for (i = 0; i < list.length; i++) {
            var a = this._layArr[i];
            if (!a) {
                a = TonkUi.icon('arrow_down', 30, 35);
                this.addChild(a, GinTable.Z_LABEL);
                this._layArr[i] = a;
            }
            var rc = this._layRect[list[i]];
            if (!rc) { a.setVisible(false); continue; }
            a.setVisible(true);
            a.stopAllActions();
            var ax = rc.x + rc.width / 2, ay = rc.y + rc.height + 20;
            a.setPosition(ax, ay);
            a.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.35, cc.p(ax, ay + 8)),
                                                     cc.moveTo(0.35, cc.p(ax, ay)))));
        }
        for (i = list.length; i < this._layArr.length; i++) {
            this._layArr[i].stopAllActions();
            this._layArr[i].setVisible(false);
        }
    },

    /** Cham mot la tren tay trong luot gui bai. */
    _layTapCard: function (card) {
        var tg = this._layTargets(card);
        if (!tg.length) { this._toast('THIS CARD DOES NOT FIT ANY MELD'); return; }
        this._laySel = (this._laySel === card) ? -1 : card;
        this._layHandLayout(GinTable.SNAP);
        this._layArrows((this._laySel < 0) ? [] : tg);
    },

    /** Cham ngoai tay bai trong luot gui bai: trung o cua bo nao thi gui vao do. */
    _layTapTable: function (p) {
        if (this._laySel < 0) return;
        var tg = this._layTargets(this._laySel), i;
        for (i = 0; i < tg.length; i++) {
            var rc = this._layRect[tg[i]];
            if (rc && cc.rectContainsPoint(rc, p)) { this._layPick(tg[i]); return; }
        }
    },

    _layPick: function (mi) {
        var card = this._laySel, k;
        this._laySel = -1;
        this._layArrows([]);
        k = this._layHand.indexOf(card);
        if (k >= 0) this._layHand.splice(k, 1);
        this._layMine.chosen.push({ card: card, meld: mi });
        this._layAdd(card, mi);
        this._layHandLayout(GinTable.SNAP);
        if (!this._layCands().length) this._layEnd();
    },

    /**
     * 28/09 (anh chot): SORT trong pha ha bai - xep `_layHand` (bai CON tren tay,
     * la da gui di khong dinh dang), cung kieu doi rank/suit nhu `_tgSort`.
     */
    _laySort: function () {
        var cur = (this._layHand || []).slice();
        if (cur.length < 2) return;
        var mode = (this._sortMode === 'suit') ? 'suit' : 'rank';
        var g = this._tgGroupHand(cur.slice());
        if (this._tgSortLoose(g.loose, mode).join(',') === g.loose.join(',')) {
            mode = (mode === 'suit') ? 'rank' : 'suit';
        }
        this._sortMode = mode;
        this._layHand = this._sortHandOrder(cur, mode);
        this._laySel = -1;
        this._layArrows([]);
        this._layHandLayout(TgKit.SORT_DUR);
    },

    /** Ket luot gui bai (het la ghep duoc / bam DONE / het gio) roi cham diem. */
    _layEnd: function () {
        var self = this;
        if (!this._layMine) return;
        var cb = this._layMine.done, chosen = this._layMine.chosen;
        this._layMine = null;
        this._laySel = -1;
        this.drag = null;
        this._down = null;
        // 28/09 (anh soi "het gio la nho len treo lo lung"): xep lai tay de la
        // dang nho len (chon do gui) ha xuong.
        this._layHandLayout(GinTable.SNAP);
        this._layArrows([]);
        this._layDoneBtn(false);
        this._clockStop();
        this.state.finishLayoff(chosen);
        this.scheduleOnce(function () { if (self.getParent()) cb(); }, GinTable.LAY_HOLD);
    },

    /**
     * **Cham diem**: so deadwood dap len avatar (chi CON SO, khong con duoi 'DW'),
     * roi diem an duoc bay ve thanh dua va thanh dua chay len tung nac. Co thuong
     * gin / big gin / undercut thi kem mot dong xanh ben canh. Cham `target` thi
     * thanh do co hieu ung hoan thanh; dien xong moi goi `cb`.
     */
    _scoreFx: function (r, cb) {
        var self = this;
        var meDw = (r.knocker === 0) ? r.myDw : r.oppDw;
        var opDw = (r.knocker === 0) ? r.oppDw : r.myDw;
        var gold = cc.color(255, 225, 80);
        this._layClearFx();
        this._seat[0].showPts('' + meDw, r.winner === 0 ? gold : null);
        this._seat[1].showPts('' + opDw, r.winner === 1 ? gold : null);
        this._seat[0].pts.setScale(0.9);
        this._seat[1].pts.setScale(0.9);

        var w = r.winner;
        if (w < 0 || !r.points) {
            this.scheduleOnce(function () { if (self.getParent()) cb(); }, 1.0);
            return;
        }
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._flyScore(w, r, function () { self._raceRun(w, r, cb); });
        }, GinTable.SCORE_HOLD);
    },

    /**
     * 17/09 (anh chot lan 2): **chinh hai con deadwood tren avatar bay vao lam hai
     * ve cua phep tinh**, xong moi hien ket qua, ket qua moi len thanh dua:
     *
     *   1. Khung phep tinh hien mo dan o giua ban: `<TEN> WINS  _ - _ ( + bonus ) =`
     *      - ten dung mau ten o khu avatar (`TgKit.seatColor`), ghe minh ghi
     *      `YOU WIN` chu khong phai `YOU WINS`.
     *   2. Con so tren avatar nguoi THUA bay vao o dau, con so tren avatar nguoi
     *      THANG bay vao o sau (nhan tren avatar tat di dung luc bay - nhin nhu
     *      chinh no roi khoi avatar). Ve TRU phai la deadwood nguoi thua tru
     *      deadwood nguoi thang, nen thu tu hai o la theo PHEP TINH, khong theo
     *      ai thang ai thua.
     *   3. `+z POINTS` bat ra sau dau `=`, giu `GinTable.SCORE_MID` giay.
     *   4. Ca khung mo di, con so rut lai con `+z` roi bay len hang cua nguoi do
     *      tren thanh dua - nhip cu (`_raceRun`) khong doi.
     *
     * Moi manh la mot label RIENG dat canh nhau theo be ngang do duoc
     * (`getContentSize`), khong phai mot chuoi: hai con so va ket qua phai song /
     * chet doc lap voi phan chu tinh.
     */
    _flyScore: function (seat, r, cb) {
        var self = this, i;
        var pts = r.points | 0;
        // `r.myDw` la deadwood cua NGUOI KNOCK, `r.oppDw` cua nguoi kia.
        var dw0 = (r.knocker === 0) ? r.myDw : r.oppDw;
        var dw1 = (r.knocker === 0) ? r.oppDw : r.myDw;
        var winDw = (seat === 0) ? dw0 : dw1;
        var loseDw = (seat === 0) ? dw1 : dw0;
        var lose = 1 - seat;
        var bonus = pts - (loseDw - winDw);

        var FZ = 22;
        var WHITE = cc.color(255, 255, 255), GOLD = cc.color(255, 225, 80);
        var mk = function (txt, col) {
            var t = TonkUi.text(txt, FZ, { color: col });
            t.setCascadeOpacityEnabled(true);   // khong bat thi cc.fadeOut khong an gi
            return t;
        };
        var nm = mk(this.names[seat] || '', TgKit.seatColor(seat));
        var w1 = mk(seat === 0 ? 'WIN' : 'WINS', WHITE);
        var xLb = mk('' + loseDw, WHITE);
        var w2 = mk('-', WHITE);
        var yLb = mk('' + winDw, WHITE);
        var w3 = (bonus > 0) ? mk('+ ' + bonus, cc.color(120, 235, 150)) : null;
        var w4 = mk('=', WHITE);
        var zLb = mk('+' + pts + ' POINTS', GOLD);

        // 17/09 (anh soi: "thieu dau cach giua WIN va so"): KHONG dem dau cach o
        // hai dau chuoi de lam khe - `LabelTTF` cat chung khi do be ngang, nen
        // 'WINS   ' ra dung be ngang cua 'WINS'. Khe dat bang DIEM: `pad[i]` la
        // khoang ho dat TRUOC manh thu i.
        var parts = [nm, w1, xLb, w2, yLb];
        var pad = [0, 9, 14, 12, 12];
        if (w3) { parts.push(w3); pad.push(12); }
        parts.push(w4, zLb);
        pad.push(12, 12);

        var tot = 0, wid = [];
        for (i = 0; i < parts.length; i++) {
            wid.push(Math.round(parts[i].getContentSize().width));
            tot += wid[i] + pad[i];
        }
        // 28/09 (anh soi): BOT knock thi hang bo cua no nam ngay giua ban
        // (`layYOpp` 300, cao 87) - phep tinh o `midY` 320 dam thang vao hang do.
        // Luc ay hang bo cua MINH (`layYMe` 205) bo trong (moi van chi nguoi knock
        // ha), nen dat phep tinh xuong day. Minh knock thi giua ban van trong.
        var cx = this.W / 2, cy = (r.knocker === 1) ? this.layYMe : this.midY;
        var run = cx - tot / 2, slot = [];
        for (i = 0; i < parts.length; i++) {
            run += pad[i];
            slot.push(run + wid[i] / 2);
            run += wid[i];
        }
        // 28/09 (anh soi: chu phep tinh kho doc tren khan): nen den mo dat DUOI ca
        // cum, hien cung nhip voi phan chu tinh va tat cung luc voi no (con so ket
        // qua bay di sau). LayerColor goc duoi-trai nen dat theo nua be rong.
        // 28/09 (anh soi lan 2): dam hon (160 -> 210), va CA CUM nam TREN moi la bai
        // (`Z_SCORE`): bo da ha z 80, la gui vao z 110 - de o `Z_LABEL` 60 la chu
        // chui xuong duoi bo cua bot / la minh vua gui.
        var PW = tot + 44, PH = FZ + 22;
        var plate = new cc.LayerColor(cc.color(0, 0, 0, 0), PW, PH);
        plate.setPosition(cx - PW / 2, cy - PH / 2);
        this.addChild(plate, GinTable.Z_SCORE - 1);
        plate.runAction(cc.fadeTo(0.20, 210));
        for (i = 0; i < parts.length; i++) this.addChild(parts[i], GinTable.Z_SCORE);

        // -- phan chu tinh: dung yen, chi mo dan hien ra
        var stat = [nm, w1, w2, w4];
        if (w3) stat.push(w3);
        for (i = 0; i < parts.length; i++) {
            parts[i].setPosition(slot[i], cy);
            parts[i].setOpacity(0);
        }
        for (i = 0; i < stat.length; i++) stat[i].runAction(cc.fadeIn(0.20));

        // -- hai con deadwood: bay TU AVATAR vao o cua no
        var kx = parts.indexOf(xLb), ky = parts.indexOf(yLb);
        var fly = function (lb, from, tx) {
            lb.setPosition(from.ax, from.ay);
            lb.setOpacity(255);
            lb.setScale(0.85);
            lb.runAction(cc.spawn(cc.moveTo(0.46, cc.p(tx, cy)).easing(cc.easeSineInOut()),
                                  cc.scaleTo(0.46, 1)));
        };
        // Nhan tren avatar tat dung luc con so roi di - nhin nhu chinh no bay ra.
        this._seat[lose].pts.setVisible(false);
        this._seat[seat].pts.setVisible(false);
        fly(xLb, this._seat[lose], slot[kx]);
        fly(yLb, this._seat[seat], slot[ky]);

        // -- ket qua bat ra sau dau '=', giu mot nhip, roi len thanh dua
        var row = this._race.rows[seat];
        var tx = this._race.node.getPositionX() + GinTable.RACE_W / 2 - 12;
        var ty = this._race.node.getPositionY() + row.y;
        zLb.setScale(0.3);
        zLb.runAction(cc.sequence(
            cc.delayTime(0.62),
            cc.fadeIn(0.06),
            cc.scaleTo(0.16, 1.2).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1),
            cc.delayTime(GinTable.SCORE_MID),
            cc.callFunc(function () {
                for (var q = 0; q < parts.length; q++) {
                    if (parts[q] === zLb || !parts[q].getParent()) continue;
                    parts[q].runAction(cc.sequence(cc.fadeOut(0.18), cc.removeSelf()));
                }
                if (plate.getParent()) plate.runAction(cc.sequence(cc.fadeOut(0.18), cc.removeSelf()));
                // Len thanh dua thi chi con con so cho gon.
                zLb.setString('+' + pts);
            }),
            cc.spawn(cc.moveTo(0.46, cc.p(tx, ty)).easing(cc.easeSineIn()),
                     cc.scaleTo(0.46, 0.7)),
            cc.fadeOut(0.10),
            cc.removeSelf(),
            cc.callFunc(function () { if (self.getParent()) cb(); })));
    },

    /** Thanh dua chay tu diem cu len diem moi, kem dong thuong va hieu ung ve dich. */
    _raceRun: function (seat, r, cb) {
        var self = this;
        var from = this._raceVal(seat), to = this.state.matchScore[seat] | 0;
        var steps = Math.max(1, Math.min(24, to - from)), k = 0;
        this._raceQuiet = true;
        this._bonusText(seat, r);
        var tick = function () {
            if (!self.getParent()) return;
            k++;
            self._raceShow[seat] = Math.round(from + (to - from) * (k / steps));
            self._syncRace();
            if (k < steps) {
                self.runAction(cc.sequence(cc.delayTime(GinTable.RACE_STEP), cc.callFunc(tick)));
                return;
            }
            self._raceQuiet = false;
            // 01/10 (play test may that): nhan 'n PTS' duoi avatar doc thang
            // matchScore nhung chi `_syncAll` van SAU moi ve lai - bang ket van
            // va bang ket tran (van cuoi khong co van sau) hien diem cu.
            self._syncSeats();
            var row = self._race.rows[seat];
            row.val.stopAllActions();
            row.val.setScale(1);
            row.val.runAction(cc.sequence(cc.scaleTo(0.12, 1.5).easing(cc.easeSineOut()),
                                          cc.scaleTo(0.16, 1)));
            var done = (to >= self.state.target);
            self.scheduleOnce(function () {
                if (!self.getParent()) return;
                if (!done) { cb(); return; }
                self._raceFinishFx(seat, cb);
            }, done ? 0.20 : GinTable.RACE_TAIL);
        };
        tick();
    },

    /** Dong xanh ben canh khi co thuong gin / big gin / undercut. */
    _bonusText: function (seat, r) {
        var txt = '';
        if (r.type === 'GIN') txt = '+' + GinDefs.GIN_BONUS + ' GIN BONUS';
        else if (r.type === 'BIG_GIN') txt = '+' + GinDefs.BIG_GIN_BONUS + ' BIG GIN BONUS';
        else if (r.undercut) txt = '+' + GinDefs.UNDERCUT_BONUS + ' UNDERCUT BONUS';
        if (!txt) { if (this._bonusLb) this._bonusLb.setVisible(false); return; }
        if (!this._bonusLb) {
            this._bonusLb = TonkUi.text('', 13, { color: cc.color(120, 235, 150) });
            this._bonusLb.setCascadeOpacityEnabled(true);
            this.addChild(this._bonusLb, GinTable.Z_LABEL + 2);
        }
        var row = this._race.rows[seat];
        this._bonusLb.setString(txt);
        this._bonusLb.setColor(cc.color(120, 235, 150));
        this._bonusLb.setPosition(this._race.node.getPositionX(),
                                  this._race.node.getPositionY() + row.y - 15);
        this._bonusLb.setVisible(true);
        this._bonusLb.stopAllActions();
        this._bonusLb.setOpacity(255);
        this._bonusLb.setScale(0.3);
        this._bonusLb.runAction(cc.sequence(cc.scaleTo(0.18, 1.2).easing(cc.easeSineOut()),
                                            cc.scaleTo(0.12, 1),
                                            cc.delayTime(1.8),
                                            cc.fadeOut(0.3),
                                            cc.hide()));
    },

    /** Ve dich: hang cua nguoi do nhap nhay + chu RACE doi thanh "TARGET REACHED". */
    _raceFinishFx: function (seat, cb) {
        var self = this, row = this._race.rows[seat];
        this._raceDone = true;
        this._race.cap.setString('TARGET REACHED!');
        this._race.cap.setColor(cc.color(255, 226, 92));
        this._race.cap.stopAllActions();
        this._race.cap.setScale(0.5);
        this._race.cap.runAction(cc.sequence(cc.scaleTo(0.16, 1.25).easing(cc.easeSineOut()),
                                             cc.scaleTo(0.12, 1)));
        // KHONG dung fadeTo tren `row.fill` (cc.DrawNode) - opacity cua DrawNode
        // khong an toan trong JSB; nhap nhay bang hai nhan chu la du thay.
        row.name.stopAllActions();
        row.name.setScale(1);
        row.name.runAction(cc.repeat(cc.sequence(cc.scaleTo(0.16, 1.22), cc.scaleTo(0.16, 1)), 4));
        row.val.stopAllActions();
        row.val.setScale(1);
        row.val.runAction(cc.repeat(cc.sequence(cc.scaleTo(0.16, 1.32), cc.scaleTo(0.16, 1)), 4));
        this.scheduleOnce(function () { if (self.getParent()) cb(); }, GinTable.RACE_DONE_HOLD);
    },

    _resultPanel: function (r) {
        var self = this, st = this.state;
        var over = st.isMatchOver();
        // 15/09: cược theo điểm — thua trả thắng `điểm × đơn vị` (cùng cơ chế
        // mỗi-ván-một-khoản của cả tám game). WASH không ai trả ai.
        var delta = (r.type === 'WASH') ? 0 : (r.winner === 0 ? 1 : -1) * r.points * this.unit;
        this._tgCoinDelta(delta);
        var gain = delta > 0 ? delta : 0;
        if (over) { this._matchOverBig(r, gain); return; }

        var lines = this._resultLines(r, delta);
        var ph = 60 + 40 + 28 * lines.rows.length + 90 + (gain ? 56 : 0);
        var panel = TgKit.panel(this, 420, ph);
        var y = panel.h - 46;
        var tt = TonkUi.text(lines.title, 28, { color: TgKit.c(lines.win ? GinDefs.C.win : GinDefs.C.lose) });
        tt.setPosition(panel.x + panel.w / 2, panel.y + y);
        panel.node.addChild(tt, 2);
        y -= 40;
        for (var i = 0; i < lines.rows.length; i++) {
            TgKit.panelText(panel, lines.rows[i], 16, y, TgKit.c(GinDefs.C.ink));
            y -= 28;
        }
        var goNext = function () {
            panel.node.removeFromParent(true);
            self._resultOpen = false;
            self._nextHandWithAd();
        };
        var btn = TgKit.button(this, 'NEXT HAND', 190, 48, goNext, panel.node, { skin: 'orange' });
        btn.setPosition(panel.x + panel.w / 2, panel.y + 54);
        this._countdownButton(panel.node, btn, 'NEXT HAND', goNext);
        if (gain > 0) {
            self._tgDoubleUp(panel.node, {
                x: panel.x + panel.w / 2, y: panel.y + 108, w: 200, h: 42, z: 2,
                font: TonkUi.FONT, amount: gain, kind: 'gin_x2',
                onDone: function () { self.refreshCoins(); }
            });
        }
    },

    _resultLines: function (r, delta) {
        var out = { rows: [] };
        if (r.type === 'WASH') {
            out.title = 'STOCK EXHAUSTED'; out.win = true;
            out.rows.push('NO POINTS - REDEAL');
        } else {
            var iWon = (r.winner === 0);
            out.win = iWon;
            var nm = this.names[1];
            out.title = r.undercut ? (iWon ? 'UNDERCUT!' : 'UNDERCUT BY ' + nm)
                      : r.type === 'BIG_GIN' ? (iWon ? 'BIG GIN!' : nm + ' BIG GIN')
                      : r.type === 'GIN' ? (iWon ? 'GIN!' : nm + ' GIN')
                      : (iWon ? 'HAND WON' : 'HAND LOST');
            // 17/09 (anh chot): bang nay truoc day co toi NAM dong. Cat con HAI.
            // Bo di:
            //  - DEADWOOD hai ben: da hien ngay tren avatar o pha cham diem;
            //  - LAY OFF n CARDS: nguoi choi vua NHIN tung la bay vao bo xong;
            //  - MATCH ... (TO 100): chinh la thanh dua nam ngay sau bang, vua
            //    chay len xong;
            //  - phep tinh `(diem x don vi)` trong dong coin - thua.
            out.rows.push((iWon ? 'YOU' : nm) + '  +' + r.points + ' POINTS');
        }
        if (delta) out.rows.push((delta > 0 ? '+' : '') + delta + ' COINS');
        return out;
    },

    _matchOverBig: function (r, handGain) {
        var self = this, st = this.state;
        var won = (st.final.winner === 0);
        var gain = won ? TgKit.MATCH_REWARD.win : 0;
        if (gain) CardProfile.addCoins(gain);
        var s = CardProfile.stats('gin');
        s.played = (s.played | 0) + 1;
        if (won) s.won = (s.won | 0) + 1;
        if (st.final.total[0] > (s.bestScore | 0)) s.bestScore = st.final.total[0];
        CardProfile.touch();
        var ask = CardProfile.noteResult('gin', won,
                      CardProfile.margin(st.final.total[0], st.final.total[1]));
        CardProfile.flush();
        this.refreshCoins();
        var buttons = [];
        buttons.push({ label: 'PLAY AGAIN', skin: 'orange', cb: function () {
            self._resultOpen = false;
            if (self._tgBroke(self.unit * GinDefs.BROKE_PTS)) return;
            CardAds.onReplayTap(function () {
                if (ask) self._askEasier(); else self._replay();
            });
        } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () {
            self._resultOpen = false;
            self.scene.backToLobby();
        } });
        this._matchOverPanel({
            names: this.names, chips: st.final.total.slice(), won: won, gain: gain + (handGain || 0),
            sub: 'FIRST TO ' + st.target + ' POINTS' + (st.final.shutout ? '  -  SHUTOUT x2' : ''),
            buttons: buttons
        });
    },

    _replay: function () {
        this.seed = (Date.now() & 0x7fffffff) | 1;
        this._newMatch();
    },

    _askEasier: function () {
        var self = this;
        if (this.levelIdx <= 0) { this._replay(); return; }
        var go = function (down) {
            if (down) {
                CardProfile.setBotLevel('gin', self.levelIdx - 1);
                self.levelIdx--;
                self.level = CardBot.levelName(self.levelIdx);
            }
            self._replay();
        };
        this.confirmBox('TRY AN EASIER TABLE?', 'Bot will play softer (now ' + this.level + ')',
                        function () { go(true); }, function () { go(false); });
    },

    _nextHandWithAd: function () {
        var self = this;
        if (this._tgBroke(this.unit * GinDefs.BROKE_PTS)) return;
        var go = function () {
            self._tgRigHook(self._tgDealMap());
            self.state.nextHand();
            self._startHand();
        };
        this._tgNextHand(go);
    },

    _handOverLine: function (r) {
        if (!r) return '';
        var nm = this.names[1];
        if (r.type === 'WASH') return 'STOCK EXHAUSTED - REDEAL';
        var who = (r.winner === 0) ? 'YOU' : nm;
        if (r.undercut) return who + ' UNDERCUT!';
        if (r.type === 'BIG_GIN') return who + ' - BIG GIN!';
        if (r.type === 'GIN') return who + ' - GIN!';
        return (r.knocker === 0 ? 'YOU KNOCKED' : nm + ' KNOCKED') + ' - ' + (r.winner === 0 ? 'YOU WIN' : who + ' WINS');
    }

}));

/* == hang so ============================================================== */

// 16/09: thanh dua toi dich o khoang giua phia tren (Gin chi hai nguoi).
// 16/09 (anh soi): thanh dua nho lai - 360x96 chiem nhieu cho qua.
GinTable.RACE_W     = 300;
GinTable.RACE_H     = 80;
GinTable.RACE_TRACK = 176;
GinTable.SQUEEZE_Y  = 132;
GinTable.SEL_LIFT   = 12;
GinTable.DROP_ABOVE = 70;
GinTable.FLY        = 0.20;
GinTable.SNAP       = 0.12;
GinTable.BEAT       = 0.30;
GinTable.PEEK_SEC   = 3.0;
GinTable.LAYOFF_GAP = 0.70;
// 17/09: ha bai xuong ban sau knock (kieu Tongits).
// 17/09 (anh chot lai): cum noc/bai an di o pha ha bai, nen bo ha duoc keo TO han
// (0,62 -> 0,86) va dat VAO GIUA BAN (150/236 -> 205/300).
GinTable.LAY_S      = 0.86;    // ti le la khi da ha
GinTable.LAY_STEP   = 0.42;    // buoc la TRONG mot bo (theo be ngang la)
GinTable.LAY_GAP    = 26;      // khoang giua hai bo
GinTable.LAY_Y_ME   = 205;
GinTable.LAY_Y_OPP  = 300;
GinTable.LAY_FLY    = 0.30;
GinTable.LAY_GAP_T  = 0.13;    // lech nhip giua cac la trong cung mot dot (cham, ro)
GinTable.KNOCK_WAIT = 0.50;   // 18/09: la knock bay xong, nghi 0,5 s roi moi dap chu
GinTable.KNOCK_HOLD = 0.75;   // giu chu "<ten> KNOCKS" giua ban (TgKit._tgSlam)
// 18/09: chu song 0,22 + 0,10 + 0,75 + 0,25 = 1,32 s, nghi them 0,5 s roi ha
// bai; LAY_LEAD 0,35 da nam trong nhip do nen o day 1,32 + 0,50 - 0,35.
GinTable.KNOCK_LEAD = 1.47;
GinTable.LAY_LEAD   = 0.35;    // nghi truoc khi ha la dau
GinTable.LAY_PAUSE  = 0.60;    // nghi giua hai pha
GinTable.LAY_HOLD   = 0.75;
GinTable.LAYOFF_SEC = 15;      // dem nguoc cua luot GUI BAI cua nguoi choi
// La GUI VAO bo mang mau khac han la goc (la goc de MAU GOC cua bai).
// 17/09 (anh chot): la GUI VAO bo mang mau DO, khong phai xanh.
GinTable.LAY_ADD_COL = cc.color(240, 96, 96);
GinTable.SCORE_HOLD = 1.10;    // diem deadwood dung tren avatar bao lau
GinTable.SCORE_MID  = 1.40;    // 17/09: phep tinh dung giua ban bao lau truoc khi len thanh dua
GinTable.RACE_STEP  = 0.045;   // moi nac cua thanh dua
GinTable.RACE_TAIL  = 0.75;    // nghi sau khi thanh dua chay xong
GinTable.RACE_DONE_HOLD = 1.30;
GinTable.USER_DRAW_SEC   = 12;
GinTable.USER_ACTION_SEC = 20;
GinTable.BOT_TURN_MIN = 2.2;
GinTable.BOT_TURN_MAX = 4.8;
GinTable.AD_EVERY_HANDS = 2;
GinTable.Z_CARD  = 20;
GinTable.Z_LABEL = 60;
GinTable.Z_SCORE = GinTable.Z_CARD + 400;   // 28/09: phep tinh diem nam tren MOI la bai (bo ha 80, la gui 110, nhan 320)

/** Tien ich ve cu (GinLobby cu dung) - giu cho tuong thich. */
GinTable.c = function (a) { return TgKit.c(a); };
GinTable.roundRect = function (dn, x, y, w, h, r, fill, edge) {
    CardTable.roundRect(dn, x, y, w, h, r, TgKit.c(fill), edge ? TgKit.c(edge) : TgKit.c(fill));
};

/** Luat co hinh (dot 12): moi trang = vai dong + hang la bai that. */
(function () {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
GinTable.RULES_PAGES = [
        { title: 'MELDS & TURN',
          head: [
            { h: '1. MELDS' },
            { t: 'Form your 10 cards into melds. Whatever is left over is DEADWOOD: A = 1, 2-10 face value, J Q K = 10.' }
          ],
          blocks: [
            [ { lab: 'SET', cards: [C(0, 7), C(1, 7), C(2, 7)], note: 'three or four of a rank' },
              { lab: 'RUN', cards: [C(3, 3), C(3, 4), C(3, 5), C(3, 6)],
                note: 'three or more in a row, one suit' } ],
            [ { lab: 'DEADWOOD', cards: [C(2, 0), C(1, 4), C(0, 11)], note: '1 + 5 + 10 = 16' },
              { t: 'Melds count nothing. Only deadwood counts - keep it low.' } ]
          ],
          tail: [
            { h: '2. YOUR TURN' },
            { t: 'DRAW one card - the STOCK face down, or the top of the DISCARD pile - then DISCARD one face up. On the very first turn you may take the upcard or PASS; if both pass, the next player must draw from the stock.' }
          ] },

        { title: 'KNOCK & GIN',
          head: [
            { h: '3. KNOCK' },
            { lab: 'KNOCK', cards: [C(1, 1), C(0, 2)], note: 'deadwood 2 + 3 = 5' },
            { t: 'Knock when your deadwood is ' + GinDefs.KNOCK_MAX + ' or less: discard, then lay your melds on the table. The other player then LAYS OFF loose cards onto your melds to cut their own deadwood.' }
          ],
          tail: [
            { h: '4. GIN' },
            { lab: 'GIN', cards: [C(0, 7), C(1, 7), C(2, 7), C(3, 3), C(3, 4), C(3, 5)],
              note: 'every card melded - zero deadwood' },
            { t: 'GIN is worth +' + GinDefs.GIN_BONUS + ' on top. BIG GIN - all ' + (GinDefs.HAND_SIZE + 1) + ' cards melded - is worth +' +
                 GinDefs.BIG_GIN_BONUS + '. On a gin the opponent may NOT lay off.' }
          ] },

        { title: 'SCORING',
          head: [
            { h: '5. SCORING' },
            { lab: 'YOU KNOCK', cards: [C(1, 2), C(0, 1)], note: 'deadwood 3 + 2 = 5' },
            { lab: 'THEY HOLD', cards: [C(3, 12), C(2, 6), C(1, 3)], note: 'deadwood 10 + 7 + 4 = 21' },
            { t: 'You score the difference: 21 - 5 = 16 points.' },
            { gap: 6 },
            { head: true, r: [ { x: 0, t: 'RESULT' }, { x: 330, t: 'POINTS' } ] },
            { ind: 14, r: [ { x: 0, t: 'You knock and stay lower' }, { x: 330, t: 'the deadwood difference' } ] },
            { ind: 14, r: [ { x: 0, t: 'GIN - zero deadwood' }, { x: 330, t: 'difference + ' + GinDefs.GIN_BONUS } ] },
            { ind: 14, r: [ { x: 0, t: 'BIG GIN - ' + (GinDefs.HAND_SIZE + 1) + ' cards melded' }, { x: 330, t: 'difference + ' + GinDefs.BIG_GIN_BONUS } ] },
            { ind: 14, r: [ { x: 0, t: 'UNDERCUT - they end equal or lower' }, { x: 330, t: 'THEY score difference + ' + GinDefs.UNDERCUT_BONUS } ] },
            { gap: 10 },
            { t: 'Every point you score wins that many stakes from your opponent - every point they score costs you the same. First to ' +
                 GinDefs.MATCH_TARGET + ' points wins the match and takes ' + TgKit.MATCH_REWARD.win + ' coins on top. Out of coins? Daily support waits in the lobby.' }
          ] }
    ];
})();

GinTable.RULES = [
    'GOAL: form your 10 cards into SETS (3-4 of a kind) and RUNS (3+ in a row,',
    'same suit). Cards left over are DEADWOOD (A=1, faces=10).',
    '',
    'Each turn: draw from the STOCK or take the top DISCARD, then discard one.',
    'KNOCK when your deadwood is ' + GinDefs.KNOCK_MAX + ' or less; GIN when it is 0 (+' + GinDefs.GIN_BONUS + ' bonus).',
    'After a knock the other player may LAY OFF cards onto your melds.',
    'If their deadwood ends equal or lower, they UNDERCUT you (+' + GinDefs.UNDERCUT_BONUS + ' for them).',
    '',
    'COINS: every point scored is one stake, paid hand by hand. First to ' + GinDefs.MATCH_TARGET +
        ' points wins the match and ' + TgKit.MATCH_REWARD.win + ' coins.'
];
