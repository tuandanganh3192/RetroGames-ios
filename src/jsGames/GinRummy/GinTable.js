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
        // 02/11 (reskin Vegas): bot rut tu 24 avatar Vegas, ten theo mat (GinVegas.AV_NAME).
        this.avPool = GinVegas.AV_POOL;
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
        // 02/11 (Vegas): o noc/bai = ANH khung toi vien vang (mockup), co dinh co.
        this._pileZone = GinVegas.img('gv_pile');
        this.addChild(this._pileZone, 1);
        this._lbStock = GinVegas.text('STOCK', 10, { bold: true, color: cc.color(240, 228, 200) });
        this._lbDisc = GinVegas.text('DISCARD', 10, { bold: true, color: cc.color(240, 228, 200) });
        // Chu la CON cua o (an / hien theo o - TgKit._tgPileShow chi bat tat o).
        this._lbStock.setScale(1 / GinVegas.PX);
        this._lbDisc.setScale(1 / GinVegas.PX);
        this._pileZone.addChild(this._lbStock, 2);
        this._pileZone.addChild(this._lbDisc, 2);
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
        // 02/11 (Vegas, mockup g9_draw): mui ten vang + khung vang toa sang RIENG tung chong
        // (luc do o nen toi an di, xem `_syncPileHint`); hai DrawNode vien cu khong con hien.
        this._arrStock = GinVegas.img('gv_ig_pile_arrow');
        this._arrDisc = GinVegas.img('gv_ig_pile_arrow');
        // 02/11 toi (anh: "border sang khong net, cat loi ... chi bao vua du la bai"): khung vang Codex
        // (gv_pile_hl) om sat la noc / la bai thai, khay noc van hien ben duoi.
        this._gvGlowS = GinVegas.img('gv_pile_hl');
        this._gvGlowD = GinVegas.img('gv_pile_hl');
        this._gvGlowS.setVisible(false);
        this._gvGlowD.setVisible(false);
        // 02/11 khuya (anh: "border sang 2 bo stock discard layer phai duoi text"): khung sang la CON cua khay
        // noc, nam GIUA nen khay (z 0) va chu STOCK / DISCARD (z 2) - la bai (Z_CARD) van de len tren khung.
        this._pileZone.addChild(this._gvGlowS, 1);
        this._pileZone.addChild(this._gvGlowD, 1);
        this._arrStock.setVisible(false);
        this._arrDisc.setVisible(false);
        this.addChild(this._arrStock, GinTable.Z_LABEL);
        this.addChild(this._arrDisc, GinTable.Z_LABEL);

        // Hai ghe: 0 = minh (goc duoi trai, to), 1 = bot (nua tren).
        this._seat = [];
        for (i = 0; i < 2; i++) {
            this._seat.push(TgKit.seat(this, { me: (i === 0), font: TonkUi.FONT, count: false, align: 'avatar' }));
        }
        this._gvSeat(0);
        this._gvSeat(1);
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

        // Huy hieu DEADWOOD goc phai, ngang tam la bai. 02/11 (Vegas): dia vang co
        // san chu DEADWOOD phia tren (anh), so to mau nau dam o giua.
        this._ptsBadge = GinVegas.img('gv_dw');
        this.addChild(this._ptsBadge, GinTable.Z_LABEL);
        this._lbBadge = GinVegas.text('0', 24, { color: cc.color(52, 30, 8), shadow: false });
        this.addChild(this._lbBadge, GinTable.Z_LABEL + 1);

        // Bon nut mot hang (nhu Tongits): PASS / TAKE chi song o vong mo dau.
        // 02/11 (Vegas, anh chot): moi nut mot mau - PASS xanh thep, TAKE luc,
        // KNOCK ho phach, DISCARD do; tat = cung mau toi. PEEK / SWAP la BOOSTER
        // tim vien vang, dia icon ben trai.
        this._btns = {};
        this._btns.pass = GinVegas.button(this, 'pass', 'PASS', function () { self._onButton('pass'); });
        this._btns.take = GinVegas.button(this, 'take', 'TAKE', function () { self._onButton('take'); });
        this._btns.knock = GinVegas.button(this, 'knock', 'KNOCK', function () { self._onButton('knock'); });
        this._btns.discard = GinVegas.button(this, 'discard', 'DISCARD', function () { self._onButton('discard'); });
        this._btns.peek = GinVegas.booster(this, 'peek', 'PEEK', function () { self._onButton('peek'); });
        this._btns.swap = GinVegas.booster(this, 'swap', 'SWAP', function () { self._onButton('swap'); });
        this.tagZ = GinTable.Z_CARD + 300;
        this._btnSort = TonkUi.iconButton(this, 'gv_sort', 76, function () {
            // 15/09 (anh chot): SORT chi la xep bai cua MINH - bam duoc ca khi
            // dang den luot bot; chi chan trong luc bai con dang bay (chia).
            // 28/09 (anh chot lan 2): trong PHA HA BAI van xep duoc, nhung xep
            // `_layHand` (bai CON tren tay) qua `_laySort` - `_tgSort` xep lai ca
            // `state.hands[0]`, ma la vua gui vao bo cua bot van con trong do
            // (state chi ap lay-off o `_layEnd`), nen la da gui bay ve tay.
            if (!self.state || self._dealing) return;
            self._gvSnd('click');
            if (self._layPhase) { if (self._layHandShown) self._laySort(); return; }
            self._tgSort();
        }, GinTable.Z_LABEL);

        this._clockBuild();
        this._layout(0);
        this._initTouch();
        GinVegas.music('table');
    },

    _layout: function (topPad) {
        this.topPad = topPad || 0;
        if (this._hud) this._hud.setPositionY(-this.topPad);
        // 09/12 iOS ngang: le an toan hai ben (GinVegas.safeX, Android = 0): moi UI bam mep trai / phai doi vao sx.
        var sx = this._gvSX = GinVegas.safeX();
        if (this._tgClose) this._tgClose.setPosition(28 + sx, this.H - 26);   // 14/09: nut menu o goc, khong tut theo banner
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
        this.handL = 120 + sx;
        this.handR = W - 92 - sx;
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
        this.lineY = this.midY - 68;           // 02/11 (Vegas): dong luot sat duoi o noc (mockup)
        this.boxY = this.midY - mh / 2 - 6;

        // 14/09 (anh chot): bot ngoi BEN PHAI nhu ghe 2 cua Tongits (avatar sat mep,
        // la up phia trong), ten tren / tien duoi thang tam avatar.
        this.seatY = Y(384);   // 16/09: 404 -> 384, ten bot trai khong con de len nut MENU
        this.oppS = 0.54;
        // 02/11 (Vegas): ghe bot lui vao 47 diem - cot booster PEEK/SWAP chiem mep phai.
        this._seat[1].place(W - 147.5 - sx, this.seatY, -1, s);
        this._seat[1].chipIcon.setVisible(false);
        this._seat[0].placeMe(50 + sx, 82);   // 16/09: 58 -> 50, chua cho nut emoji khong de vao tay bai
        // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
        this._tgCoinTopRight();
        // 21/09 (anh chot): dong "HAND n - FIRST TO x" vao BANG THONG TIN nen
        // den (TgKit._tgInfoLeft) nhu Spades, tach thanh hai hang. Nhan cu an di.
        this._lb.match.setVisible(false);
        this._infoX = 10 + sx;
        this._infoTop = Y(262);
        this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);
        // Thanh dua nam giua khoang TREN cua ban (Gin hai nguoi nen cho do trong).
        this._race.node.setPosition(cx, Y(448.8));   // 02/11 (Vegas): bang ti so doi dau

        var bw = 124, gap = 10;
        var rowW = 4 * bw + 3 * gap;
        var x0 = cx - rowW / 2 + bw / 2;
        this._btns.pass.setPosition(x0, this.btnY);
        this._btns.take.setPosition(x0 + (bw + gap), this.btnY);
        this._btns.knock.setPosition(x0 + 2 * (bw + gap), this.btnY);
        this._btns.discard.setPosition(x0 + 3 * (bw + gap), this.btnY);
        this._btns.peek.setPosition(W - 64.9 - sx, Y(277.2));   // 15/09: cot nut phai can giua truc doc
        this._btns.swap.setPosition(W - 65.5 - sx, Y(228.6));
        // 14/09 (anh chot): SORT ngang tam la bai, huy hieu DEADWOOD len tren (nhu Tongits).
        this._btnSort.setPosition(W - 43.8 - sx, this.handY - 7.7);
        var bxg = W - 44.4 - sx, byg = this.handY + 82.6;
        this._ptsBadge.setPosition(bxg, byg);
        this._lbBadge.setPosition(bxg, byg - 5.5);

        var self = this;
        // 02/11 khuya (anh: "vi co text stock, discard nen day card len cao 1 chut, phia tren thua nhieu"): KHAY
        // ha xuong GV.pileDY, la bai + chu STOCK / DISCARD giu cho -> cum (la + chu) nam giua khay.
        var pdy = GinTable.GV.pileDY;
        this._pileZone.setPosition(cx + 1.2, this.midY + 0.2 + pdy);
        var pz = this._pileZone.getContentSize(), pk = 1 / GinVegas.PX;
        // 02/11 khuya (anh: "text stock, discard cho thap xuong de ko de len border vang"): chu xuong GV.pileLblDY.
        var ly = pz.height / 2 - (44 + GinTable.GV.pileLblDY + pdy) * pk;
        this._lbStock.setPosition(pz.width / 2 + (this.stockX - cx) * pk, ly);
        this._lbDisc.setPosition(pz.width / 2 + (this.discX - cx) * pk, ly);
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
        // 02/11 (Vegas): khung vang + mui ten theo mockup g9_draw (do tu tam tach kit/ig_draw).
        var GV = GinTable.GV;
        var pzs = this._pileZone.getScale(), pzp = this._pileZone.getPosition();
        this._gvGlowS.setPosition(pz.width / 2 + (this.stockX - pzp.x) / pzs, pz.height / 2 + (this.midY - pzp.y) / pzs);
        this._gvGlowD.setPosition(pz.width / 2 + (this.discX - pzp.x) / pzs, pz.height / 2 + (this.midY - pzp.y) / pzs);
        this._gvGlowS.setScale(GinVegas.PX * this.us / pzs);
        this._gvGlowD.setScale(GinVegas.PX * this.us / pzs);
        var pulse = function (sp) {
            sp.stopAllActions();
            sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.55, 150).easing(cc.easeSineInOut()),
                                                      cc.fadeTo(0.55, 255).easing(cc.easeSineInOut()))));
        };
        pulse(this._gvGlowS);
        pulse(this._gvGlowD);
        this._bob(this._arrStock, this.stockX + GV.arrDX, this.midY + GV.arrDY);
        this._bob(this._arrDisc, this.discX - GV.arrDX, this.midY + GV.arrDY);
        this.toastY = GV.toastY;          // mockup g9_peek: bang toast giua dong luot va hang nut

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
        var id = TgKit.rejoinIdentities(this._tgIds, this.seed, 2, this.avPool);
        // 02/11: ten DI THEO MAT avatar Vegas (OSCAR toc bac...), khong rut rieng.
        for (var q = 1; q < id.names.length; q++) id.names[q] = GinVegas.avName(id.avKeys[q]) || id.names[q];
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
        this._laySlots = null;
        this._laySlotX = null;
        this._layFanL = null;
        this._raceDone = false;
        this._raceQuiet = false;
        if (this._race) {
            // 02/11 (Vegas, mockup g9_finding / g9_start): bang ti so KHONG an giua hai tran -
            // `_tgMatchmake` dong bo 0 - 0 roi bat no tu luc tim nguoi.
            this._race.cap.setColor(cc.color(255, 255, 255));
            this._race.cap.setScale(1);
            this._race.rows[0].name.setScale(1); this._race.rows[1].name.setScale(1);
            this._race.rows[0].val.setScale(1); this._race.rows[1].val.setScale(1);
        }
        this._layClearFx();
        this._seat[0].hidePts();
        this._seat[1].hidePts();
        if (this._gvPeekGlow) this._gvPeekGlow.setVisible(false);
    },

    _startHand: function () {
        var self = this, st = this.state, k;
        this._clearTable();
        this._gvSnd('shuffle');     // xao bai trong luc bang "HAND n" (chia chay SAU bang do)
        // 02/11 toi (anh): "dau van nen de san chong stock co slot nhu khi choi, vao la chia tu do luon" -
        // khay noc + chong bai up nam SAN o o STOCK (`_gvDeckOn`), `_tgDealFx` chia thang tu chong do.
        this._gvDeckOn();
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
        var txt = 'HAND ' + st.handNo;      // 02/11 toi (anh): bo "FIRST TO 100" (moc da nam tren bang ti so)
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
        // moi nuoc di (ca bot) mot tieng: boc noc / an la bai / la mo dau = nhac la ('pick' - 05/11 anh duyet: boc noc
        // khong con 'deal' leng keng), bo la / KNOCK / GIN = vut,
        // BIG GIN (11 la thanh bo, khong bo la) = ha bo; PASS la mo dau thi im
        var mt = move && move.t;
        if (mt === 'DRAW_STOCK' || mt === 'DRAW_DISCARD' || mt === 'UP_TAKE') this._gvSnd('pick');
        else if (mt === 'DISCARD' || mt === 'KNOCK' || mt === 'GIN') this._gvSnd('toss');
        else if (mt === 'BIG_GIN') this._gvSnd('meld');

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
        // 02/11 (Vegas, anh duyet mockup moi): nhan SET / RUN QUAY LAI - the anh nho
        // tren dinh moi bo, de mep tren la.
        var tags = [], cs = this._handCenters;
        for (k = 0; k < melds.length; k++) {
            var mc = melds[k].cards, j0 = order.indexOf(mc[0]), j1 = order.indexOf(mc[mc.length - 1]);
            if (j0 < 0 || j1 < 0) continue;
            var same = true;
            for (i = 1; i < mc.length; i++) if (mc[i] % 13 !== mc[0] % 13) same = false;
            tags.push({ text: same ? 'SET' : 'RUN', cx: (cs[Math.min(j0, j1)] + cs[Math.max(j0, j1)]) / 2 });
        }
        // 02/11 toi (anh): "ko can hien text bo tren 1 bo tren tay" - bo da nhuom mau theo bo, khong treo the SET/RUN.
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
            // 14/09: quat tu la up (phia trong avatar) huong vao giua ban (sv.dir).
            // 02/11 (Vegas, mockup g9_peek): quat CUNG (la nghieng theo cung tron tam
            // phia duoi), buoc la hep hon, quang tim sau quat.
            var GV = GinTable.GV;
            var step = Math.min(GV.fanStep, (this.W * 0.5 - cw) / Math.max(1, n - 1));
            var x0 = this._oppCardX();
            var fcx = x0 + sv.dir * step * (n - 1) / 2;
            var R = GV.fanR, yTop = this.seatY + GV.fanDY;
            if (!this._gvPeekGlow) {
                this._gvPeekGlow = GinVegas.img('gv_ig_peek_glow');
                this.addChild(this._gvPeekGlow, GinTable.Z_CARD - 1);
            }
            this._gvPeekGlow.setPosition(fcx + GV.peekGlowDX, this.seatY + GV.peekGlowDY);
            this._gvPeekGlow.setVisible(true);
            for (i = 0; i < n; i++) {
                var card = show.cards[i];
                var fx = x0 + sv.dir * i * step;
                var th = Math.asin(Math.max(-0.9, Math.min(0.9, (fx - fcx) / R)));
                arr[i].setScale(S);
                arr[i].setLocalZOrder(GinTable.Z_CARD + (sv.dir > 0 ? i : (n - i)));
                arr[i].setRotation(th * 180 / Math.PI);
                arr[i].moveTo(fx, yTop - R * (1 - Math.cos(th)), 0.2);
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
            if (this._gvPeekGlow) this._gvPeekGlow.setVisible(false);
            arr[0].setRotation(0);
            arr[0].setScale(S);
            arr[0].setLocalZOrder(GinTable.Z_CARD);
            arr[0].moveTo(this._oppCardX(), this.seatY, 0.2);
            if (arr[0].faceUp || arr[0].cardId >= 0) arr[0].setCard(-1, false);
            this._stockBadge(arr[0], total, 'plate', 46, 28);
        }
        sv.setCount(total);
    },

    /**
     * 02/11 (Vegas, anh duyet mockup): BANG TI SO DOI DAU o giua phia tren thay
     * cho bang "RACE TO 100" + bang thong tin cot trai. Trai: avatar minh - diem -
     * thanh lam; giua: huy chuong co dich + so dich; phai: thanh vang (chay tu
     * mep phai vao) - diem - avatar doi thu; tab "HAND n" treo duoi.
     *
     * Giu nguyen hinh dang `this._race` cu ({ node, cap, rows[{ name, fill,
     * val, y, shown }] }) vi tinh diem / chay diem / ve dich deu doc no. `cap` gio
     * la chu trong tab HAND; `name` khong hien (bang chi co avatar).
     * Thanh = Scale9 (dau tron) - chi dat lai BE NGANG khi diem doi.
     */
    _buildRace: function () {
        var i;
        var node = new cc.Node();
        this.addChild(node, 6);
        node.addChild(GinVegas.img('gv_score'), 0);
        var cap = GinVegas.text('', 11, { color: cc.color(244, 234, 210) });
        // 05/11 (anh: "Text hand x ben duoi diem hoi cao, can chinh giua slot"): do tren anh chup - long toi cua tab
        // (duoi bong huy chuong toi vien vang duoi) tam 133,0 px, chu 130,5 px -> ha 2,5 px (1,45 diem)
        cap.setPosition(-0.6, -26.05);
        node.addChild(cap, 3);
        this._raceGoal = GinVegas.text('', 14, { color: cc.color(52, 30, 8), shadow: false });
        this._raceGoal.setPosition(0, 2);
        node.addChild(this._raceGoal, 3);
        // 05/11 (anh: "la co tren diem 100 trong ban choi cho dung dua nhe"): co ca ro DUNG DUA quanh GOC CAN (chan can
        // o (387,5; 46) px anh score = (-8,89; 13,61) diem), +-4 do, 2,1 s mot vong, ease sine - lien tuc, nhe.
        var flag = GinVegas.img('gv_flag');
        flag.setAnchorPoint(0.1042, 0.088);
        flag.setPosition(-8.89, 13.61);
        flag.setRotation(-4);
        node.addChild(flag, 1);
        flag.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(1.05, 4).easing(cc.easeSineInOut()),
                                                    cc.rotateTo(1.05, -4).easing(cc.easeSineInOut()))));
        this._raceFlag = flag;
        var rows = [];
        for (i = 0; i < 2; i++) {
            var sg = i ? 1 : -1;
            var nm = TonkUi.text('', 10, {});
            nm.setVisible(false);
            node.addChild(nm, 3);
            var av = TonkUi.icon(i ? 'avatar_1' : 'avatar_me', 36, 36);
            av.setPosition(sg * 196, 9.2);
            node.addChild(av, 1);
            // 02/11 toi (anh): thanh diem = ProgressTimer kieu THANH tren anh ca ranh - giua chung la mat cat
            // DOC (khong bo tron dau nhu 9-slice cu), diem doi thi phu dan (progressTo). Minh day tu trai, doi thu
            // tu phai, cung huong ve huy chuong; so diem nam NGOAI ranh (mockup).
            var fill = new cc.ProgressTimer(TonkUi.sprite(i ? 'gv_fill_opp_full' : 'gv_fill_me_full'));
            fill.setType(1);
            fill.setMidpoint(cc.p(i ? 1 : 0, 0.5));
            fill.setBarChangeRate(cc.p(1, 0));
            fill.setScale(GinVegas.PX);
            fill.setPercentage(0);
            fill.setPosition(sg * (GinTable.RACE_X0 + GinTable.RACE_X1) / 2, 8.7);
            node.addChild(fill, 2);
            var vl = GinVegas.text('', 17, { color: cc.color(255, 248, 232) });
            vl.setPosition(sg * 158.3, 8.2);
            node.addChild(vl, 3);
            rows.push({ name: nm, fill: fill, val: vl, av: av, avKey: '', y: 8.7, shown: -1 });
        }
        node.setVisible(false);
        this._race = { node: node, cap: cap, rows: rows };
    },

    /** Cap nhat bang ti so. Chi doi be ngang thanh khi DIEM DOI. */
    _syncRace: function () {
        var st = this.state, r = this._race, i;
        if (!r || !st) return;
        r.cap.setString('HAND ' + (st.handNo || 1));
        this._raceGoal.setString('' + st.target);
        for (i = 0; i < 2; i++) {
            var row = r.rows[i];
            var v = this._raceVal(i);
            var key = i ? ((this.avKeys && this.avKeys[1]) || '') : 'avatar_me';
            if (key && row.avKey !== key) {
                var nav = TonkUi.icon(key, 36, 36);
                nav.setPosition(row.av.getPosition());
                row.av.getParent().addChild(nav, 1);
                row.av.removeFromParent(true);
                row.av = nav;
                row.avKey = key;
            }
            row.name.setString(i === 0 ? 'YOU' : (this.names[1] || ''));
            row.val.setString('' + v);
            if (row.shown === v) continue;
            var lead = (v > row.shown);
            row.shown = v;
            var pct = Math.max(0, Math.min(1, v / Math.max(1, st.target)));
            row.fill.stopAllActions();
            if (this.getParent() && !this._raceQuiet && lead) row.fill.runAction(cc.progressTo(0.6, pct * 100).easing(cc.easeSineOut()));
            else row.fill.setPercentage(pct * 100);
            if (lead && this.getParent() && !this._raceQuiet) {
                row.val.stopAllActions();
                row.val.setScale(1);
                row.val.runAction(cc.sequence(cc.scaleTo(0.12, 1.45).easing(cc.easeSineOut()),
                                              cc.scaleTo(0.16, 1)));
            }
        }
    },

    /* -- 02/11 (Vegas): ghi de phan chung cua TgKit.table cho rieng Gin ------ */

    /** Nut MENU vuong goc tren trai (anh), khong lot bang. */
    _tgSkin: function () {
        var self = this;
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        this._tgClose = TonkUi.iconButton(this, 'gv_menu', 43, function () { self._tgMenu(); }, CardTable.Z_HUD);
        this._tgClose.setPosition(28 + GinVegas.safeX(), this.H - 26);
    },

    /** Nen 5 ban Vegas (GinVegas.tableBg: man rong chi gian dai giua). */
    _buildFelt: function () {
        TonkUi.preload();
        this._tgBg = GinVegas.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
    },

    _refreshSkin: function () {
        if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
        this._tgBg = GinVegas.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
    },

    /**
     * Vi GOC TREN TRAI canh nut MENU (anh chot "vi trai"): bang toi vien vang co
     * chong xu, chu "YOUR WALLET" nho tren, so to duoi. Giu ten bien cu
     * (_coinPlate / _coinLb / _coinXY / _coinBump) - xu bay va refreshCoins dung.
     */
    _tgCoinTopRight: function () {
        var sx = GinVegas.safeX(), x = 142.9 + sx, y = this.H - 49.5;
        if (!this._coinLb) {
            this._coinPlate = GinVegas.img('gv_wallet');
            this.addChild(this._coinPlate, 6);
            this._coinIcon = new cc.Node();
            this.addChild(this._coinIcon, 7);
            this._coinCap = GinVegas.text('YOUR WALLET', 9.5, { bold: true, color: cc.color(240, 226, 190) });
            this.addChild(this._coinCap, 7);
            var lb = GinVegas.text('', 18, { color: cc.color(255, 255, 255) });
            this.addChild(lb, 7);
            // so co dau phay hang nghin nhu mockup (12,450)
            var set0 = lb.setString;
            lb.setString = function (v) { set0.call(lb, GinTable.commas(v)); };
            this._coinLb = lb;
        }
        this._coinPlate.setPosition(x, y);
        this._coinCap.setPosition(156.6 + sx, y + 10.9);
        this._coinLb.setPosition(156.6 + sx, y - 3.7);
        this._coinLb.setString('' + CardProfile.coins());
        this._coinXY = { x: 103.5 + sx, y: y };
        this._coinBump = this._coinPlate;
    },

    /** Cua hang / luat rieng Gin Vegas (GinVegasShop.js / GinVegasLobby.js) - chua co thi ban chung. */
    _tgStore: function () {
        var self = this;
        if (GinVegas.openShop) {
            return GinVegas.openShop(this, {
                onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                onClose: function () { self.refreshCoins(); }
            });
        }
        return TgKit.table._tgStore.call(this);
    },

    _tgRules: function () {
        if (GinVegas.openRules) return GinVegas.openRules(this);
        return TgKit.table._tgRules.call(this);
    },

    /**
     * Bang thong tin cot trai da gop vao bang ti so: khong ve, chi tro nhan
     * "HAND n" (dich bay cua dong gioi thieu van - _tgHandIntro) vao tab HAND.
     */
    _tgInfoLeft: function () { if (this._race) this._tgHandLbl = this._race.cap; },

    /** Huy chuong tron vien vang giua la (noc / la up cua bot) + so la. */
    _stockBadge: function (sp, n) {
        if (!sp) return;
        var k = sp.getScale() || 1;
        if (!sp._gvBadge) {
            var node = new cc.Node();
            node.medal = GinVegas.img('gv_medal');
            node.addChild(node.medal, 0);
            node.lb = GinVegas.text('', 26, { color: cc.color(255, 255, 255) });
            node.lb.setPosition(0, 1);
            node.addChild(node.lb, 1);
            node.setPosition(CardSprite.W / 2, CardSprite.H / 2);
            sp.addChild(node, 20);
            sp._gvBadge = node;
        }
        var b = sp._gvBadge;
        // mockup: dia ~0,72 be ngang la (noc 43 / 58 diem, la bot 27 / 39)
        var d = CardSprite.W * k * 0.72;
        b.setScale(d / (GinVegas.IMG.gv_medal.w * GinVegas.PX) / k);
        b.lb.setString('' + n);
        b.setVisible(n > 0);
    },

    /** Nhan bo tren tay: the anh SET / RUN co san chu (mockup). */
    _setTags: function (list, y) {
        var i;
        if (!this._tagPool) this._tagPool = [];
        for (i = 0; i < list.length; i++) {
            var key = /^RUN/i.test(list[i].text) ? 'gv_tag_run' : 'gv_tag_set';
            var t = this._tagPool[i];
            if (!t || t._key !== key) {
                if (t) t.removeFromParent(true);
                t = GinVegas.img(key);
                t._key = key;
                this.addChild(t, this.tagZ || 12);
                this._tagPool[i] = t;
            }
            t.setPosition(list[i].cx, (list[i].y === undefined) ? y : list[i].y);
            t.setVisible(true);
        }
        for (i = list.length; i < this._tagPool.length; i++) this._tagPool[i].setVisible(false);
    },

    /** Nhuom bo theo bang mau Vegas (luc / lam / tim nhat). */
    _tint: function (sp, on, k, col) {
        if (!sp || !sp.setShade) return;
        if (on) {
            if (col) { sp.setShade(TgKit.shadeOf(col)); return; }
            var M = GinVegas.MELD_SHADE, a = M[((k | 0) % M.length + M.length) % M.length];
            sp.setShade(cc.color(a[0], a[1], a[2], 255));
        } else if (sp._shade) sp.setShade(null);
    },

    /* == am thanh (CardSnd.js - tieng chung game bai) ======================== */

    /** Tieng chung game bai - thieu module (ban cu / harness) thi im. */
    _gvSnd: function (name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); },
    /** Ha nhac nen `ms` mili giay cho tieng ket noi len. */
    _gvDuck: function (ms) { if (typeof CardSnd !== 'undefined') CardSnd.duck(ms); },

    /**
     * Chia bai, dung nhip TgKit._tgDealFx (la thu i roi noc luc DEAL_LEAD + GAP x i, ep khe khi vuot DEAL_MAX, bay
     * DEAL_FLY) - Gin co noc nen luon co DEAL_LEAD. 05/11 chieu (anh duyet doi tieng chia "leng keng" cho moi game bai,
     * nhu Pusoy Dos v10): truoc day moi la mot tieng 'deal' (res/CardSnd/s_deal0..2) LUC ROI noc, cach 0,075 s; gio
     * 'toss' (s_toss0 / s_toss1 xen ke - tieng la DAP xuong ban) DUNG LUC la cham cho, khong day hon mot tieng moi
     * 0,11 s. Action tao NGAY luc runAction (luat JSB).
     */
    _tgDealFx: function (cb) {
        var st = this.state, n = 0, i, self = this, MIN = 0.11;
        for (i = 0; st && st.hands && i < st.hands.length; i++) n += st.hands[i].length;
        if (n > 0) {
            var gap = TgKit.DEAL_GAP;
            if (gap * n > (TgKit.DEAL_MAX || 3.0)) gap = (TgKit.DEAL_MAX || 3.0) / n;
            var t0 = (TgKit.DEAL_LEAD || 0.01) + (TgKit.DEAL_FLY || 0.26), acts = [], last = -1, prev = 0, k = 0;
            for (i = 0; i < n; i++) {
                var t = t0 + gap * i;
                if (last >= 0 && t - last < MIN - 1e-6) continue;
                acts.push(cc.delayTime(Math.max(0, t - prev)));
                acts.push(cc.callFunc((function (v) { return function () { self._gvSnd('toss', v); }; })(k++ % 2)));
                last = t;
                prev = t;
            }
            acts.push(cc.removeSelf());
            var host = new cc.Node();
            this.addChild(host);
            host.runAction(cc.sequence(acts));
        }
        return TgKit.table._tgDealFx.call(this, cb);
    },

    /** La ngua dau tien (la mo dau) lat ra tu noc. */
    _tgFlipFirstDiscard: function (deck, cb) {
        this._gvSnd('flip');
        return TgKit.table._tgFlipFirstDiscard.call(this, deck, cb);
    },

    /**
     * Xu bay ve vi (x2 COINS...). 03/11 khuya (anh: xu bay "to hon, bay feeling da hon"): dung xu bay Vegas
     * (GinVegas.flyCoins - tieng xu luc bung va moi dong cham vi), vi nay moi dong.
     */
    _flyCoins: function (fromX, fromY, count, onLand) {
        var self = this;
        GinVegas.flyCoins(this, fromX, fromY, count, this._coinXY, onLand, function () {
            var n = self._coinBump || self._coinPlate;
            if (!n || !n.getParent()) return;
            if (n._gvS0 === undefined) n._gvS0 = n.getScale() || 1;
            n.stopAllActions();
            n.setScale(n._gvS0);
            n.runAction(cc.sequence(cc.scaleTo(0.07, n._gvS0 * 1.12), cc.scaleTo(0.10, n._gvS0)));
        });
    },

    /**
     * Vong dem nguoc tren avatar + SO GIAY giua avatar, nhap nhay CLOCK_WARN_SEC giay cuoi.
     * 09/11 (anh, LUAT CHUNG moi game bai: "vong quay dem nguoc o avatar: luon la vong xanh la cay, chuyen dan ve do, co so
     * dem nguoc giua avatar, mau so chuyen nhu mau vong" + "giu mau xanh den hon nua thoi gian roi moi bat dau doi mau"):
     * MOT vong neon TRANG (Codex `gv_tm_white_*`) nhuom LIEN TUC theo GinTable.ringCol(f) - xanh tron f >= 0,45 roi xanh ->
     * vang -> do (truoc: 3 vong teal / ho phach / do nhay bac o f 0,5 / 0,25). So giua avatar cung mau vong (numCol nang
     * nhe ve trang cho doc ro tren dia toi): setString CHI khi giay doi, setColor CHI khi mau doi; giay cuoi so loe sang +
     * dia nhoe do moi giay (KHONG phong to), luot minh tic tac.
     */
    _clockDraw: function (f, rem) {
        var c = this._clk;
        if (!c) return;
        if (f < 0) f = 0; else if (f > 1) f = 1;
        var sv = this._seat[c.seat];
        if (!sv || !sv.gvPT) return;
        // 09/11 (crash Spades - rac moi khung): khong cap phat moi khung - mau ghi vao object dung san, sprite vong giu san
        // (sv.gvSpr), setColor / setOpacity xuong engine CHI KHI doi.
        var pt = sv.gvPT[0], col = GinTable.ringCol(f), ck = col.r * 65536 + col.g * 256 + col.b;
        pt.setPercentage(f * 100);
        if (sv._ringK !== ck) { sv._ringK = ck; sv.gvSpr.setColor(col); }
        var secs = Math.max(0, Math.ceil(rem));
        var tick = (sv._clkSecs !== secs) && secs > 0 && secs <= TgKit.CLOCK_WARN_SEC;
        if (sv._clkSecs !== secs || sv._cdK !== ck) {
            this._gvCount(sv, (sv._clkSecs !== secs) ? secs : null, GinTable.numCol(col), tick);
            sv._clkSecs = secs;
            sv._cdK = ck;
            // luot MINH sap het gio: tic tac moi giay (3 giay cuoi)
            if (tick && sv.me) this._gvSnd('tick');
        }
        var blink = (rem <= TgKit.CLOCK_WARN_SEC) && (Math.sin(c.t * 2 * Math.PI * TgKit.CLOCK_BLINK_HZ) <= 0), op = blink ? 120 : 255;
        if (sv._ringOp !== op) { sv._ringOp = op; pt.setOpacity(op); }
    },

    /**
     * 05/11 (luat chung game bai: avatar DUNG YEN khi dem - anh da bat loi "avatar nhun"): TgKit._clockStart nay avatar
     * x1,22 luc vao luot -> dat lai co goc ngay. Quang loe ring_turn (tu roi, khong phai avatar) giu nguyen - 09/11: anh
     * ring_turn = vong trang gv_tm_white_me nhuom xanh dau luot (ringCol(1)) cho cung mau vong. Xoa nho so giay / mau de
     * luot moi luon ve lai so + mau.
     */
    _clockStart: function (seat, dur) {
        var sv = this._seat && this._seat[seat];
        if (sv) {
            sv._clkSecs = -1; sv._cdK = -1; sv._ringK = -1; sv._ringOp = -1;
            if (sv._cd) { sv._cd.hot = false; sv._cd.node.stopActionByTag(GinTable.GV.cd.tag); }
        }
        TgKit.table._clockStart.call(this, seat, dur);
        if (sv && sv._avS) { sv.avatar.stopAllActions(); sv.avatar.setScale(sv._avS); }
        if (sv && sv._halo) sv._halo.setColor(GinTable.ringCol(1));
    },

    /** Het luot: TgKit an vong + so (clkNum); tra dia toi / mau so ve goc cho luot sau. */
    _clockStop: function () {
        TgKit.table._clockStop.call(this);
        for (var i = 0; this._seat && i < this._seat.length; i++) {
            var cd = this._seat[i] && this._seat[i]._cd;
            if (!cd) continue;
            cd.node.stopAllActions();
            cd.hot = false;
            cd.disc.stopAllActions();
            cd.disc.setColor(cc.color(0, 0, 0));
        }
    },

    /**
     * Nut so giay giua avatar (tao MOT lan / ghe): dia toi = anh avatar_me (tron, alpha tron) co bang avatar ghe, nhuom
     * den + opacity GV.cd.dim; so Poppins ExtraBold (font so cua Vegas). An cho toi khi TgKit._clockStart bat.
     */
    _gvCountNode: function (sv, me) {
        var C = GinTable.GV.cd, d = me ? 80 : 62;      // TgKit.seat: avatar minh 80, bot 62
        var node = new cc.Node();
        var disc = TonkUi.icon('avatar_me', d, d);
        disc.setColor(cc.color(0, 0, 0));
        disc.setOpacity(C.dim);
        node.addChild(disc, 0);
        var num = GinVegas.text('', me ? C.me : C.opp, { color: GinTable.numCol(GinTable.ringCol(1)) });
        num.setPosition(0, C.ty);
        node.addChild(num, 1);
        node.setString = function () {};
        node.setColor = function () {};
        node.setVisible(false);
        sv._cd = { node: node, disc: disc, num: num, col: null, hot: false };
        return node;
    },

    /**
     * Dat so (`secs` null = giu so cu) + mau `col` (= numCol(ringCol(f))). `pulse` (giay cuoi, moi giay mot lan): so loe
     * sang 0,16 s roi ve mau vong LUC DO (cd.col - mau van troi trong luc loe), dia nhoe do roi tat.
     */
    _gvCount: function (sv, secs, col, pulse) {
        var cd = sv._cd, C = GinTable.GV.cd;
        if (!cd) return;
        // 09/11: `col` la object dung san (GinTable.numCol) - CHEP vao cd.col rieng ghe (callback tra mau 0,16 s sau doc no)
        if (!cd.col) cd.col = cc.color(255, 255, 255);
        cd.col.r = col.r; cd.col.g = col.g; cd.col.b = col.b;
        col = cd.col;
        if (secs !== null) cd.num.setString('' + secs);
        if (!pulse) { if (!cd.hot) cd.num.setColor(col); return; }
        cd.hot = true;
        cd.node.stopActionByTag(C.tag);
        cd.num.setColor(C.hot);
        var back = cc.sequence(cc.delayTime(0.16), cc.callFunc(function () { cd.hot = false; cd.num.setColor(cd.col); }));
        back.setTag(C.tag);
        cd.node.runAction(back);
        cd.disc.stopAllActions();
        cd.disc.setColor(C.flash);
        cd.disc.runAction(cc.tintTo(0.55, 0, 0, 0));
    },

    /**
     * Khoac ao Vegas len mot ghe TgKit.seat: vong vang (anh) thay vong luot,
     * ProgressTimer tren vong gio TRANG (nhuom), bang ten anh (bot: bien vang
     * tren dau; minh: bang teal "YOU" co san duoi vong). Bang diem / dem la /
     * dealer / so giay khong hien - diem tran nam tren bang ti so.
     * Node thay the van GAN vao ban (JSB nha node khong co cha - xem memory).
     */
    _gvSeat: function (i) {
        var self = this, sv = this._seat[i], me = (i === 0), z = 2;
        var dummy = function () { var n = new cc.Node(); n.setVisible(false); self.addChild(n, 0); return n; };
        sv.turn.removeFromParent(true); sv.turn = dummy();
        sv.clkBase.removeFromParent(true); sv.clkBase = dummy();
        sv.clkNum.removeFromParent(true);
        // 05/11 (anh chot luat chung game bai: "them so vao giua avatar khi dem nguoc"): bo huy hieu so giay cheo
        // tren-phai ghe minh (luat 23: khong dong ho so dung rieng - huy hieu cu con de len bong bong emoji minh).
        // SO GIAY CON LAI nam GIUA avatar MOI ghe dang dem, tren DIA TOI MO tron = anh avatar tron nhuom den + opacity
        // (tao MOT lan, khong DrawNode). `clkNum` = nut chua (TgKit chi setVisible / setPosition no); z + 1 gan TRUOC
        // vanh vang gvRing (z + 1) -> dia de len mat avatar (z, ke ca avatar moi cua setAvatar) nhung nam DUOI vanh.
        sv.clkNum = this._gvCountNode(sv, me);
        this.addChild(sv.clkNum, z + 1);
        // So deadwood cuoi van de len avatar toi: Poppins trang to (mockup g9_score).
        sv.pts.removeFromParent(true);
        sv.pts = GinVegas.text('', me ? GinTable.GV.ptsMe : GinTable.GV.ptsOpp, { color: cc.color(255, 255, 255) });
        sv.pts.setVisible(false);
        this.addChild(sv.pts, z + 5);
        sv.dealer.removeFromParent(true); sv.dealer = dummy();
        // 02/11 toi (anh: "vong dem nguoc xau va chua ro rang"): RANH toi tron vong + vong neon voi dan theo chieu kim
        // dong ho - phan da troi = ranh toi. 09/11 (luat chung): MOT vong neon TRANG Codex (gv_tm_white_*, cung tam / ban
        // kinh / do day dai sang vong teal cu) nhuom ringCol(f) moi khi mau doi - thay 3 vong teal / ho phach / do nhay bac.
        // `clkProg` gio la NUT chua (TgKit chi setVisible / setPosition no); `_clockDraw` lo phan tram + mau.
        sv.clkProg.removeFromParent(true);
        sv.clkProg = new cc.Node();
        var suf = me ? '_me' : '_opp';
        // 09/11: ranh track_* co tam nhin thay lech (+0,3, +0,25) px anh so vong white_* (fit duong tron) -> keo ve dong tam
        var tk = GinVegas.img('gv_tm_track' + suf), tko = me ? [-0.32, 0.27] : [-0.26, 0.21];
        tk.setPosition(tko[0] * GinVegas.PX, tko[1] * GinVegas.PX);
        sv.clkProg.addChild(tk, 0);
        sv.gvPT = [];
        var pt = new cc.ProgressTimer(TonkUi.sprite('gv_tm_white' + suf));
        pt.setType(0);
        pt.setReverseDirection(true);
        pt.setScale(GinVegas.PX);
        pt.setPercentage(100);
        sv.gvSpr = pt.getSprite();              // 09/11: giu san - _clockDraw khong goi getSprite moi khung
        sv.gvSpr.setColor(GinTable.ringCol(1));
        sv.clkProg.addChild(pt, 1);
        sv.gvPT.push(pt);
        sv.clkProg.setPercentage = function (p) { for (var j = 0; j < sv.gvPT.length; j++) sv.gvPT[j].setPercentage(p); };
        sv.clkProg.getSprite = function () { return { setColor: function () {} }; };
        sv.clkProg.setVisible(false);
        this.addChild(sv.clkProg, z + 2);
        sv.gvRing = GinVegas.img(me ? 'gv_ring_me' : 'gv_ring_opp');
        sv.gvRing.setScaleX(sv.gvRing.getScaleX() * (me ? GinTable.GV.ringMeSX : GinTable.GV.ringOppSX));
        this.addChild(sv.gvRing, z + 1);
        if (!me) {
            sv.gvPlate = GinVegas.img('gv_plate_opp');
            this.addChild(sv.gvPlate, z + 1);
        }
        sv.name.removeFromParent(true);
        sv.name = me ? GinVegas.text('', 13, { color: cc.color(255, 255, 255) })
                     : GinVegas.text('', 12.5, { color: cc.color(58, 34, 10), shadow: false });
        this.addChild(sv.name, z + 3);
        sv.setName = function (s) { sv.name.setString(s); };
        var show0 = sv.show, place0 = sv.place, placeMe0 = sv.placeMe;
        sv.show = function (on) {
            show0(on);
            sv.namePlate.setVisible(false);
            sv.chipPlate.setVisible(false);
            sv.chipIcon.setVisible(false);
            sv.chip.setVisible(false);
            sv.gvRing.setVisible(!!on);
            if (sv.gvPlate) sv.gvPlate.setVisible(!!on);
        };
        sv.place = function (px, py, dir, s) { place0(px, py, dir, s); self._gvSeatPos(sv); };
        sv.placeMe = function (x, y) { placeMe0(x, y); self._gvSeatPos(sv); };
    },

    _gvSeatPos: function (sv) {
        sv.pts.setPosition(sv.ax, sv.ay + (sv.me ? GinTable.GV.ptsMeDY : GinTable.GV.ptsOppDY));
        sv.clkNum.setPosition(sv.ax, sv.ay);       // 05/11: so giay GIUA avatar (ca ghe bot)
        var o = sv.me ? GinTable.GV.ringMeOff : GinTable.GV.ringOppOff;
        if (sv.me) {
            sv.gvRing.setPosition(sv.ax + o[0], sv.ay - 10.3 + o[1]);     // anh = vong + bang YOU duoi
            sv.name.setPosition(sv.ax + o[0], sv.ay - 58.2 + o[1]);
        } else {
            sv.gvRing.setPosition(sv.ax + o[0], sv.ay + o[1]);
            sv.gvPlate.setPosition(sv.ax, sv.ay + 51.2);
            sv.name.setPosition(sv.ax, sv.ay + 51.2);
        }
    },

    /**
     * 02/11 (Vegas, mockup "MENU"): bang tha xuong teal vien vang ngay duoi nut
     * MENU, ba hang co san icon (tui SHOP / sach GAME RULES / cua LEAVE GAME do).
     * Ban test co them hang CHEAT - mot dai toi nho treo duoi bang.
     * 03/11 (anh: "ok nhe, them di"): bang 4 dong (Codex gv_menu4, them loa) - dong SOUND bat / tat ca nhac lan
     * tieng (CardSnd, luu theo may), cham dong do bang VAN MO, cong tac bat (long teal nut phai) / tat (long toi nut trai).
     */
    _tgMenu: function () {
        var self = this, H = this.H;
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        // tam 4 dong = giua cac vach vang do tren menu4.webp (px 26 | 125 | 212 | 299 | 396, dinh mui nhon y 6)
        var rows = [
            { label: 'SHOP', y: 403.8, cb: function () { self._tgStore(); } },
            { label: 'SOUND', y: 352.1, stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); GinVegas.music('table'); }
                if (sw) { sw.on.setVisible(on); sw.off.setVisible(!on); }
            } },
            { label: 'GAME RULES', y: 304.0, cb: function () { self._tgRules(); } },
            { label: 'LEAVE GAME', y: 252.8, col: cc.color(240, 92, 80), cb: function () { self.askLeave(); } }
        ];
        if (TgKit.cheatOn()) rows.push({ label: 'CHEAT', y: 192, cb: function () { self._tgCheat(); } });
        // mui nhon menu4 thap hon anh cu 6 px -> treo cao them 6 / 1,8 diem cho mui van cham day nut MENU
        var dy = H - 500, msx = GinVegas.safeX(), TOPX = 114.9 + msx, TOPY = 442.6 + 3.3 + dy;
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, 0), this.W, H);   // mockup: ban toi lai sau bang
        root.addChild(scrim, 0);
        scrim.runAction(cc.fadeTo(0.16, 105));
        // 02/11 toi (anh: "cac dong hien truoc khi slot bung ra"): bang + chu nam CHUNG mot nut `box` treo o
        // mep tren bang - box bung theo truc doc (0,15 -> 1, easeBackOut), chu chi hien SAU khi bang mo,
        // lan luot tung dong (truot nhe tu trai). Dong = gap nguoc lai roi moi go.
        var box = new cc.Node();
        box.setPosition(TOPX, TOPY);
        root.addChild(box, 1);
        var panel = GinVegas.img('gv_menu4');
        panel.setAnchorPoint(0.5, 1);
        box.addChild(panel, 1);
        var rects = [], lbs = [], i, swNode = null;
        for (i = 0; i < rows.length; i++) {
            var ry = rows[i].y + dy;
            if (rows[i].label === 'CHEAT') {
                var bar = TonkUi.slice('gv_ui_row', 200, 36, GinVegas.PX);
                bar.setPosition(0, ry - TOPY);
                box.addChild(bar, 1);
            }
            var lb = GinVegas.text(rows[i].label, 19.5, { color: rows[i].col || cc.color(255, 246, 226), ax: 0 });
            var lx = (rows[i].label === 'CHEAT' ? 60 : 86) + msx - TOPX;
            lb.setPosition(lx - 14, ry - TOPY);
            lb.setVisible(false);
            box.addChild(lb, 2);
            lbs.push({ n: lb, x: lx, y: ry - TOPY });
            if (rows[i].sound) {
                // cong tac (Codex gv_sw_on / gv_sw_off) sat vien phai, hien cung luc chu SOUND
                var son = hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                swNode = new cc.Node();
                swNode.setPosition(188 + msx - TOPX, ry - TOPY);
                swNode.setVisible(false);
                box.addChild(swNode, 2);
                sw = { on: GinVegas.img('gv_sw_on'), off: GinVegas.img('gv_sw_off') };
                sw.on.setScale(sw.on.getScale() * 0.6);
                sw.off.setScale(sw.off.getScale() * 0.6);
                sw.on.setVisible(son);
                sw.off.setVisible(!son);
                swNode.addChild(sw.on, 0);
                swNode.addChild(sw.off, 0);
                swNode.runAction(cc.sequence(cc.delayTime(0.14 + 0.05 * i), cc.show()));
            }
            rects.push(cc.rect(8 + msx, ry - 24, 216, 48));
        }
        box.setScale(1, 0.15);
        box.runAction(cc.scaleTo(0.2, 1, 1).easing(cc.easeBackOut()));
        for (i = 0; i < lbs.length; i++) {
            (function (e, n) {
                e.n.runAction(cc.sequence(cc.delayTime(0.14 + 0.05 * n), cc.show(),
                                          cc.moveTo(0.14, e.x, e.y).easing(cc.easeSineOut())));
            })(lbs[i], i);
        }
        var shut = false;
        var close = function (then) {
            if (shut) return;
            shut = true;
            box.stopAllActions();
            for (var j = 0; j < lbs.length; j++) lbs[j].n.setVisible(false);
            if (swNode) { swNode.stopAllActions(); swNode.setVisible(false); }
            scrim.runAction(cc.fadeTo(0.12, 0));
            box.runAction(cc.sequence(cc.scaleTo(0.12, 1, 0.1).easing(cc.easeSineIn()),
                                      cc.callFunc(function () { root.removeFromParent(true); })));
            if (then) then();
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !shut; },
            onTouchEnded: function (touch) {
                var q = touch.getLocation();
                for (var k = 0; k < rects.length; k++) {
                    if (!cc.rectContainsPoint(rects[k], q)) continue;
                    if (rows[k].stay) { rows[k].cb(); return; }     // SOUND: bat / tat tai cho, bang van mo
                    self._gvSnd('click');
                    close(rows[k].cb);
                    return;
                }
                close();
            }
        }), root);
        root._onBack = function () { close(); };
        return root;
    },

    /** Bang emoji teal vien vang, duoi co mui nhon chi xuong nut emoji (mockup "EMOJI"). */
    _emoPick: function () {
        var self = this;
        if (this._emoPanel) { this._emoPanel.removeFromParent(true); this._emoPanel = null; return; }
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        this._emoPanel = root;
        var esx = GinVegas.safeX();     // 09/12 iOS ngang: bang emoji tien theo le an toan (= 0: y nhu cu)
        var cx0 = 191.6 + esx, cy0 = 277.2;
        var panel = GinVegas.img('gv_emo_panel');
        panel.setPosition(cx0, cy0);
        root.addChild(panel, 0);
        var rects = [], i;
        for (i = 0; i < TgKit.EMO.length; i++) {
            // 02/11: tam 20 o tron toi tren bang (do tu kit/iso_emoji2), emoji ~44 diem nhu mockup.
            var cx = 79.8 + esx + (i % 5) * 56.0, cy = 366.0 - Math.floor(i / 5) * 52.2;
            var ic = TonkUi.icon('emo_' + TgKit.EMO[i], 44, 44);
            ic.setPosition(cx, cy);
            root.addChild(ic, 1);
            rects.push({ key: TgKit.EMO[i], rect: cc.rect(cx - 27, cy - 26, 54, 52) });
        }
        root.setCascadeOpacityEnabled(true);
        panel.setScale(GinVegas.PX * 0.3);
        panel.runAction(cc.scaleTo(0.16, GinVegas.PX).easing(cc.easeBackOut()));
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (TonkUi.gone(root)) { cc.eventManager.removeListener(ls); return false; }
                return true;
            },
            onTouchEnded: function (touch) {
                var q = touch.getLocation();
                cc.eventManager.removeListener(ls);
                root.removeFromParent(true);
                self._emoPanel = null;
                for (var k = 0; k < rects.length; k++) {
                    if (cc.rectContainsPoint(rects[k].rect, q)) { self._gvSnd('click'); self._emoShow(0, rects[k].key); return; }
                }
            }
        });
        cc.eventManager.addListener(ls, -60);
        root._onBack = function () {
            cc.eventManager.removeListener(ls);
            root.removeFromParent(true);
            self._emoPanel = null;
        };
    },

    /**
     * Emoji hien trong BONG BONG trang (mockup: canh avatar bot, duoi dai chi vao
     * avatar). Ghe minh o goc duoi trai nen bong lat ca hai chieu, mo ra phia tren-phai.
     */
    _emoShow: function (seat, key) {
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key]) return;
        if (sv.on === false) return;
        if (sv._emo) {
            try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('GIN: emoji cu da bi huy (bo qua)'); }
            sv._emo = null;
        }
        sv._emoLast = key;
        cc.log('GIN: emoji ghe ' + seat + ' ' + key);
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var bub = GinVegas.img('gv_emo_bubble');
        if (sv.me) { bub.setScaleX(-GinVegas.PX); bub.setScaleY(-GinVegas.PX); }
        node.addChild(bub, 0);
        // 02/11 khuya (anh: "emoji hien o box chat can to hon va o giua box chat"): dat dung TAM THAN bong bong
        // (anh lech trai 10,8 du vi duoi nhon ben phai; ghe minh lat ca hai chieu), co 62 du (~80 % be cao than).
        var ic = TonkUi.icon('emo_' + key, GinTable.GV.emoSize, GinTable.GV.emoSize);
        ic.setPosition(sv.me ? GinTable.GV.emoDX : -GinTable.GV.emoDX, sv.me ? -GinTable.GV.emoDY : GinTable.GV.emoDY);
        node.addChild(ic, 1);
        node.setPosition(sv.me ? sv.ax + 86.5 : sv.ax - 86.5, sv.me ? sv.ay + 57.9 : sv.ay - 57.9);
        this.addChild(node, CardTable.Z_HUD - 1);
        sv._emo = node;
        node.setScale(0.1);
        var wig = cc.sequence(cc.rotateTo(0.12, -6), cc.rotateTo(0.22, 6), cc.rotateTo(0.22, -4), cc.rotateTo(0.14, 0));
        node.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.15).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1.0),
            wig,
            cc.delayTime(Math.max(0.2, TgKit.EMO_SEC - 0.8)),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 0.6)),
            cc.callFunc(function () { if (sv._emo === node) sv._emo = null; }),
            cc.removeSelf()));
    },

    /** Nut emoji mat cuoi vang, cheo tren-phai vong avatar minh (mockup). */
    _emoInit: function () {
        var self = this;
        if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
        // 03/11 khuya (anh thu may: "btn emoji hoi be"): 33 -> GV.emoBtn, lui ra ngoai cho khong cham huy hieu so la.
        var EB = GinTable.GV.emoBtn;
        this._emoBtn = TonkUi.iconButton(this, 'gv_emo_btn', EB.d, function () { self._emoPick(); }, EB.hit);
        var sv0 = this._seat[0];
        this._emoBtn.setPosition(sv0.ax + EB.dx, sv0.ay + EB.dy);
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
        // 02/11 (Vegas): so nau dam tren dia vang (mockup); qua nguong knock thi do sam.
        this._lbBadge.setColor(dw <= GinDefs.KNOCK_MAX ? cc.color(52, 30, 8) : cc.color(150, 30, 20));

        var mine = (st.turn === 0 && !st.isHandOver());
        if (st.isHandOver()) this._setTurnLine('', this._handOverLine(st.result));
        else if (st.turn !== 0) this._setTurnLine(this.names[1], ' IS THINKING...', TgKit.seatColor(1));
        else if (st.phase === 'UPCARD') this._setTurnLine('', 'YOUR TURN - TAKE THE UPCARD OR PASS');
        else if (st.phase === 'DRAW') this._setTurnLine('', st.forcedStock ? 'YOUR TURN - DRAW FROM STOCK'
                                        : ((this._suggOn && this._suggValid())
                                            ? 'YOUR TURN - TAKE THE DISCARD FOR A MELD'
                                            : 'YOUR TURN - DRAW FROM STOCK OR DISCARD'));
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
        // 02/11 (Vegas, mockup g9_draw): vien sang = KHUNG ANH rieng tung chong; luc co goi y
        // thi o nen toi (anh `_pileZone`) trong suot - chu STOCK / DISCARD (con cua no) van hien -
        // va dong luot to hon, thap hon.
        this._glowStock.setVisible(false);
        this._glowDisc.setVisible(false);
        this._gvGlowS.setVisible(pre && canStock);
        this._gvGlowD.setVisible(pre && canDisc);
        this._arrStock.setVisible(pre && canStock);
        this._arrDisc.setVisible(pre && canDisc);
        // 02/11 toi (anh): "khi chia xong nen giu lai nen 2 chong stock, discard nhu ban dau" - khay noc
        // luon hien; dong huong dan giu co thuong (mockup ban choi).
        this._pileZone.setOpacity(255);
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
        if (big) return 'BIG GIN! - TAP BIG GIN';
        // §1.3: la vua nhat tu bai thai KHONG duoc bo lai ngay - noi ra, khong de
        // nguoi choi tuong nut hong (anh soi 18/09: "co bo ma khong hien GIN").
        if (this.sel >= 0 && !selDisc) return 'YOU CAN\'T DISCARD THE CARD YOU JUST TOOK';
        if (selGin) return 'YOUR TURN - TAP GIN TO GO OUT';
        if (gin) return 'YOUR TURN - PICK THE ODD CARD FOR GIN';
        if (selKn) return 'YOUR TURN - DISCARD OR KNOCK';
        if (this.sel >= 0) return 'YOUR TURN - TAP DISCARD';
        return 'YOUR TURN - DISCARD OR KNOCK';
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
        // 02/11 (Vegas): tat ma con luot = pill xam (mockup g9_knock); da dung = dau tich (g9_peek).
        if (this._btns.peek.setUsed) this._btns.peek.setUsed(this.peekLeft <= 0);
        if (this._btns.swap.setUsed) this._btns.swap.setUsed(this.swapLeft <= 0);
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

    /**
     * 02/11 toi (anh): "item peek va swap dung 1 lan moi hand thay vi moi match" - moi mon da co
     * peekLeft / swapLeft (dat lai 1 o `_startHand`), nen bo tran chung "1 video moi tran" (`edgeLeft`)
     * cua TgKit._tgEdge cho hai mon nay.
     */
    _tgEdge: function (kind, cb) {
        if (kind !== 'gin_peek' && kind !== 'gin_swap') return TgKit.table._tgEdge.call(this, kind, cb);
        var self = this;
        CardAds.reward(kind, function (ok) {
            if (cb) cb(!!ok);
            if (!ok) self._toast('NO VIDEO RIGHT NOW');
        });
    },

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
        this._gvSnd('flip');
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
            self._gvSnd('pick');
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
        this._gvSnd('pick');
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
        var sx = this._gvSX || 0;
        return { x0: 56 + sx, x1: this.W - 56 - sx,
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
        // 03/11 khuya (anh thu may: "goi y cho la bai ghep ko chuan"): o net dut chiem CHO THAT ngay dau / cuoi
        // bo dich. Lan 2 (anh: "o vang net dut phai to bang 1 la binh thuong va o dung vi tri se ghep (cac la hoi
        // chong len nhau)"): o = DUNG MOT LA ke tiep cua bo - to bang la, cach la canh mot buoc bo, nam DUOI la
        // canh (nhu mockup g9_layoff: o lap sau la 10). Gui xong la nam dung cho o.
        var slots = this._laySlots || {};
        var nOf = function (k) { return ms[k].length + (slots[k] ? 1 : 0); };
        for (i = 0; i < ms.length; i++) {
            if (!ms[i].length) continue;      // bo chua ha la nao
            total += cw + step * (nOf(i) - 1);
            cnt += nOf(i) - 1;
            shown++;
        }
        total += gap * Math.max(0, shown - 1);
        var room = z.x1 - z.x0;
        if (total > room && cnt > 0) {
            step = Math.max(cw * 0.20, step - (total - room) / cnt);
            total = 0;
            for (i = 0; i < ms.length; i++) if (ms[i].length) total += cw + step * (nOf(i) - 1);
            total += gap * Math.max(0, shown - 1);
        }
        var x = (z.x0 + z.x1 - total) / 2;
        this._layRect = [];
        this._laySlotX = {};
        for (i = 0; i < ms.length; i++) {
            if (!ms[i].length) { this._layRect.push(null); continue; }
            // Run hien theo THU TU BAC (la gui vao dau run nam ben trai, dung cho o goi y) - chi la hinh,
            // `_layMelds` giu nguyen thu tu gui.
            var show = ms[i].slice();
            if (show.length >= 3 && GinMeld.isRun(show)) show.sort(function (p, q) { return (p % 13) - (q % 13); });
            var w = cw + step * (nOf(i) - 1), x0 = x;
            if (slots[i] === 'lo') { this._laySlotX[i] = x + cw / 2; x += step; }
            if (slots[i] === 'hi') this._laySlotX[i] = x + cw / 2 + show.length * step;
            for (j = 0; j < show.length; j++) {
                var sp = this.sp[show[j]];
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
            this._layRect.push(cc.rect(x0 - 8, z.y - ch / 2 - 8, w + 16, ch + 16));
            x = x0 + w + gap;
        }
    },

    /** Gui la `card` vao bo `mi` thi nam o dau ('lo' - dau run) hay cuoi ('hi'). */
    _laySlotSide: function (mi, card) {
        var m = (this._layMelds[mi] || []).slice();
        m.sort(function (p, q) { return (p % 13) - (q % 13); });
        return (m.length >= 3 && GinMeld.isRun(m) && (card % 13) < (m[0] % 13)) ? 'lo' : 'hi';
    },

    /** Mo / dong cho trong cho cac bo `list` dang goi y cho la dang chon (`_laySel`). */
    _laySetSlots: function (list) {
        var i;
        this._laySlots = {};
        if (this._laySel >= 0) for (i = 0; i < list.length; i++) this._laySlots[list[i]] = this._laySlotSide(list[i], this._laySel);
        this._layArrange(GinTable.SNAP);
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
        var GV = GinTable.GV;
        if (!this._layLb) {
            // 03/11 khuya (anh thu may: "text layoff do ko hop va co the de vao la bai doi phuong"): co thu theo cho
            // trong. Lan 2 (anh: "text your turn chua giong ban goc, nen de mau va outline nhu ban goc se de doc
            // hon"): dung chu mockup g9_layoff - Poppins ExtraBold do san ho, VIEN do sam deu quanh chu, bong
            // toi thang xuong (do tren mockup: ruot 250,114,110; vien 45,4,4).
            this._layLb = GinVegas.lineText('', GV.layLbSize, { xbold: true, color: GV.layLbCol, outline: GV.layLbOut,
                                                                 outlineW: GV.layLbOW, shadowColor: GV.layLbSh,
                                                                 shDY: GV.layLbShDY });
            this.addChild(this._layLb, GinTable.Z_LABEL);
        }
        this._layLb.setString(msg);
        this._layLb.setColor(GV.layLbCol);
        // Bot ha bai (hang bo tren, `layYOpp`): chu nam TREN hang bo, sat duoi bang ti so.
        this._layLb.setPosition(this.W / 2 + GV.layLbDX,
                                (this._laySeat === 0) ? this.layYTop : GV.layLbY);
        // Cung do cao voi quat bai bot (goc tren phai): chu dai qua thi THU LAI cho mep phai khong qua mep trai
        // quat (quat bot dung tu mep phai bang ti so + 12 - xem `_layFan`). Lan 2 (co 26 nhu mockup): chua
        // `layLbGap` toi quat - vien + bong chu khong cham la.
        var rx = this._race ? this._race.node.getPositionX() : this.W / 2;
        var fanL = (this._layFanL !== null && this._layFanL !== undefined) ? this._layFanL
                 : (rx + GinTable.RACE_W / 2 + 12);
        var half = fanL - GV.layLbGap - this.W / 2 - Math.abs(GV.layLbDX);
        var lw = this._layLb.getContentSize().width, k = (lw > 2 * half) ? 2 * half / lw : 1;
        this._layLb.setVisible(true);
        this._layLb.stopAllActions();
        this._layLb.setScale(0.4 * k);
        this._layLb.runAction(cc.sequence(cc.scaleTo(0.16, 1.15 * k).easing(cc.easeSineOut()),
                                          cc.scaleTo(0.10, k)));
    },

    _layClearFx: function () {
        this._laySlots = null;
        if (this._gvSelGlow) this._gvSelGlow.setVisible(false);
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
            // 02/11 (Vegas, mockup g9_knock): hang nut + booster van HIEN o trang thai TAT
            // trong luc chu "<ten> KNOCK" dap xuong, an khi bai bat dau ha (chi la hinh -
            // `_handLive` da tat o tren nen khong bam duoc gi).
            var keep = [], kk;
            for (kk in this._btns) if (this._btns.hasOwnProperty(kk)) keep.push(this._btns[kk]);
            for (kk = 0; kk < keep.length; kk++) {
                keep[kk].setEnabled(false);
                if (keep[kk].setUsed) keep[kk].setUsed(keep[kk] === this._btns.peek ? this.peekLeft <= 0
                                                                                     : this.swapLeft <= 0);
                keep[kk].setVisible(true);
            }
            this.scheduleOnce(function () {
                if (!self._layPhase) return;
                for (var q = 0; q < keep.length; q++) keep[q].setVisible(false);
            }, t - GinTable.LAY_LEAD);
        }
        var t0 = t;
        for (i = 0; i < this._layFull.length; i++) {
            for (j = 0; j < this._layFull[i].length; j++) {
                (function (card, mi, delay) {
                    var sp = self._laySp(card);   // dung SAN, lat o callback ben duoi
                    self.scheduleOnce(function () {
                        if (!self.getParent() || !sp.getParent()) return;
                        if (!self._layMelds[mi].length) self._gvSnd('meld');     // la dau cua moi bo: tieng ha bo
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
        // 02/11 (Vegas, mockup g9_knock): la TREN CUNG chong bai bot (la dung san sau cung) mang
        // huy hieu so la nhu luc choi, tat dung luc la dau tien bat dau ha.
        var botAll = rest[1].slice();
        if (kn === 1) for (i = 0; i < this._layFull.length; i++) botAll = botAll.concat(this._layFull[i]);
        var topSp = botAll.length ? this.sp[botAll[botAll.length - 1]] : null;
        if (topSp) {
            this._stockBadge(topSp, st.hands[1].length);
            this.scheduleOnce(function () { if (topSp._gvBadge) topSp._gvBadge.setVisible(false); }, t0);
        }
        // 2) bai con lai: cua minh o hang tay bai, cua bot quat canh ghe (ngua).
        t += GinTable.LAY_PAUSE;
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._layHandShown = true;   // tu day SORT / tha tay / huy cham moi duoc xep lai tay
            self._layHandLayout(GinTable.LAY_FLY);
            self._layFan(rest[1], GinTable.LAY_FLY);
            // bai con lai cua bot ngua ra: ba tieng lat lech nhau
            for (var fq = 0; fq < 3; fq++) {
                (function (d) { self.scheduleOnce(function () { self._gvSnd('flip'); }, d); })(0.02 + fq * 0.09);
            }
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
        // 03/11 khuya (anh thu may: "vong sang quanh la bai chua khop"): la DANG CHON dung rieng nhu mockup
        // g9_layoff - la ben phai lui ra het be ngang la + `selPad`, ben trai chua `selPad`, ca la + quang sang
        // lo tron, khong la nao de len.
        var si = (this._laySel >= 0) ? cards.indexOf(this._laySel) : -1, pad = GinTable.GV.selPad;
        var exL = (si > 0) ? pad : 0, hasR = (si >= 0 && si < n - 1);
        var exR = function (st) { return hasR ? (cw - st + pad) : 0; };
        if (n > 1 && cw + step * (n - 1) + exL + exR(step) > avail) {
            step = (hasR && n > 2) ? (avail - 2 * cw - exL - pad) / (n - 2) : (avail - cw - exL - exR(step)) / (n - 1);
            step = Math.max(14, step);
        }
        var total = cw + step * (n - 1) + exL + exR(step);
        var x = Math.max(this.handL, (this.handL + this.handR - total) / 2) + cw / 2;
        // 28/09 (anh chot, lat lai quyet dinh 17/09 "go het phu mau bo"): bo xep
        // LIEN NHAU van phu mau nhu luc choi (`_adjacentMelds`, cung mau nhom),
        // nhung KHONG dan nhan SET/RUN ben duoi. Chi la hinh - cham diem cua tay
        // con lai do `GinState.finishLayoff` tu tim bo tot nhat.
        var melds = this._adjacentMelds(cards), grp = {}, k;
        for (k = 0; k < melds.length; k++) {
            for (i = 0; i < melds[k].cards.length; i++) grp[melds[k].cards[i]] = k;
        }
        if (!this._gvSelGlow) {
            this._gvSelGlow = GinVegas.img('gv_ig_lay_glow');
            this.addChild(this._gvSelGlow, GinTable.Z_CARD + 39);
        }
        this._gvSelGlow.setVisible(false);
        for (i = 0; i < n; i++) {
            if (i === si) x += exL;
            var sp = this._laySp(cards[i]);
            var lift = (this._laySel === cards[i]) ? GinTable.SEL_LIFT : 0;
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            sp.setLocalZOrder(GinTable.Z_CARD + 40 + 2 * i + 1);
            if (lift) {
                // 02/11 (Vegas, mockup g9_layoff): quang vang ngay sau la dang chon de gui.
                // 03/11 khuya lan 2 (anh: "nhu ban goc ko ro border ma chi co anh sang loe dang sau"): KHONG con
                // vong vien - anh sang Codex hinh la bai nam SAU la; loi sang (`core`, phan sang dac) keo dung bang
                // la, phan toa ra ngoai mep la chinh la anh loe.
                var RG = GinTable.GV.selGlow, FC = GinTable.GV.face;
                this._gvSelGlow.setAnchorPoint(RG.ax, RG.ay);
                this._gvSelGlow.setScaleX(cw * FC.kw / RG.w);
                this._gvSelGlow.setScaleY(chh * FC.kh / RG.h);
                this._gvSelGlow.setPosition(x, this.handY + lift + FC.dy * chh);
                this._gvSelGlow.setLocalZOrder(GinTable.Z_CARD + 40 + 2 * i);
                this._gvSelGlow.setVisible(true);
            }
            this._faceUp(sp, cards[i]);
            var cg = grp[cards[i]];
            this._tint(sp, cg !== undefined, cg);
            if (dur > 0) { sp.moveTo(x, this.handY + lift, dur); sp.runAction(cc.scaleTo(dur, S)); }
            else { sp.setPosition(x, this.handY + lift); sp.setScale(S); }
            var adv = step + ((i === si) ? exR(step) : 0) + ((i + 1 === si) ? exL : 0);
            this.handHit.push({ c: cards[i], rect: cc.rect(x - step / 2, this.handY - chh / 2,
                                                           (i === n - 1) ? cw : adv, chh) });
            x += step + ((i === si) ? exR(step) : 0);
        }
    },

    /**
     * 03/11 khuya (anh thu may: "doi phuong layoff 1 la, tren tay con nhieu la ma bao toi bi undercut, dien ta
     * chua du de user hieu"): luc cham diem, bai CON LAI cua nguoi bi knock xep lai theo BO TOT NHAT ma
     * `GinState.finishLayoff` da cham - bo truoc (phu mau nhom nhu tay minh), la le (deadwood) sau, de trang va
     * nhac len. Nhin la thay: nhieu la nhung phan lon da thanh bo, chi vai la le moi tinh diem.
     */
    _gvShowDefender: function (r) {
        if (!r || r.knocker === undefined || !r.oppMelds) return;
        var def = 1 - r.knocker, order = [], grp = {}, i, j;
        for (i = 0; i < r.oppMelds.length; i++) {
            var m = r.oppMelds[i].slice();
            if (m.length >= 3 && GinMeld.isRun(m)) m.sort(function (p, q) { return (p % 13) - (q % 13); });
            for (j = 0; j < m.length; j++) { order.push(m[j]); grp[m[j]] = i; }
        }
        var loose = (r.oppLoose || []).slice();
        loose.sort(function (p, q) { return (p % 13) - (q % 13) || p - q; });
        order = order.concat(loose);
        if (!order.length) return;
        if (def === 1) {
            this._layFan(order, GinTable.LAY_FLY, grp);
        } else if (this._layHand) {
            this._laySel = -1;
            this._layHand = order;
            this._layHandLayout(GinTable.LAY_FLY);
        }
    },

    /** Bai con lai cua BOT: quat ngua canh ghe cua no. `grp` (tuy chon): la -> chi so bo (phu mau), con lai nhac len. */
    _layFan: function (cards, dur, grp) {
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
        // Mep TRAI that cua quat (quat ben phai man) - chu gui bai cung hang chi chay toi day (`_layBanner`).
        this._layFanL = (x0 > this.W / 2) ? Math.min(x0, x0 + step * (n - 1)) - cw / 2 : null;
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
            var gk = grp ? grp[cards[i]] : undefined;
            this._tint(sp, gk !== undefined, gk);
            sp.moveTo(x0 + step * i, this.seatY + ((grp && gk === undefined) ? GinTable.GV.dwLift : 0), dur);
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
        this._gvSnd('toss');       // gui bai vao bo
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
        var GV = GinTable.GV;
        if (!this._btnLayDone) {
            // 03/11 khuya (anh thu may: "nut done xau, text cao, ko vao giua button"): bo pill cam cat mep
            // (ig/done.webp cham day anh), dung DUNG ho nut chuc nang Vegas (vien vang, ho phach nhu KNOCK, chu
            // giua nut) - day nut chuc nang an trong pha gui bai nen khong nham voi KNOCK.
            this._btnLayDone = GinVegas.button(this, 'knock', 'DONE', function () { self._layEnd(); }, GinTable.Z_LABEL);
        }
        // 17/09 (anh chot): cung do cao voi day nut chuc nang, va nam o o CUOI
        // cung cua day - la bai giua tay nang len khong dam vao duoc.
        this._btnLayDone.setPosition(this.W / 2 + GV.doneDX, this.btnY + GV.doneDY);
        this._btnLayDone.setVisible(true);
    },

    /** Mui ten chi vao cac bo dang goi y. */
    _layArrows: function (list) {
        var i;
        if (!this._layArr) this._layArr = [];
        for (i = 0; i < list.length; i++) {
            var a = this._layArr[i];
            if (!a) {
                // 02/11 (Vegas, mockup g9_layoff): mui ten vang co vet rung + o NET DUT dung
                // cho la se gan vao (dau / cuoi bo), khong con chi vao giua bo.
                a = GinVegas.img('gv_ig_lay_arrow');
                a.slot = GinVegas.img('gv_ig_lay_slot');
                this.addChild(a, GinTable.Z_LABEL);
                this.addChild(a.slot, GinTable.Z_CARD + 30);
                this._layArr[i] = a;
            }
            var rc = this._layRect[list[i]];
            if (!rc) { a.setVisible(false); a.slot.setVisible(false); continue; }
            var GV = GinTable.GV, z = this._layZone(this._laySeat);
            var cw = CardSprite.W * z.S, ch = CardSprite.H * z.S;
            // 03/11 khuya: o nam dung cho trong `_layArrange` danh san (dau / cuoi bo dich).
            // Lan 2: o TO BANG LA (khung net dut trong anh `slot` keo dung be la), dung tam la ke tiep cua bo.
            var sx = (this._laySlotX && this._laySlotX[list[i]] !== undefined) ? this._laySlotX[list[i]]
                   : (this._laySlotSide(list[i], this._laySel) === 'lo' ? (rc.x + 8 + cw / 2)
                                                                        : (rc.x + rc.width - 8 - cw / 2));
            var SL = GV.slot, AR = GV.arrow, FC = GV.face;
            // Lan 3 (anh: "khung net dut van to hon card, canh duoi thap hon canh duoi card"): khung la 144x202 chua
            // le trong + dai bong o day - o keo dung MAT LA that (`face`), tam mat la cao hon tam khung `dy`.
            var fw = cw * FC.kw, fh = ch * FC.kh, fy = z.y + FC.dy * ch;
            a.slot.setAnchorPoint(SL.ax, SL.ay);
            a.slot.setScaleX(fw / SL.w);
            a.slot.setScaleY(fh / SL.h);
            a.slot.setPosition(sx, fy);
            a.slot.setVisible(true);
            a.setVisible(true);
            a.stopAllActions();
            // Mui ten neo o DAU MUI (anh Codex chua le, dau mui tron) - dung tren mep o `tipGap` * cao la, ca
            // mui ten cao `h` * cao la; nhip len `bob` chi di LEN khoi o, khong bao gio cham vien. Khe chu -> o
            // chi ~42 diem: mui ten + khe + nhip phai lot vua, dinh vong cung khong cham chan chu.
            a.setAnchorPoint(AR.ax, AR.ay);
            a.setScale(AR.h * ch / AR.ph);
            var ax = sx, ay = fy + fh / 2 + AR.tipGap * ch;
            a.setPosition(ax, ay);
            a.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.35, cc.p(ax, ay + AR.bob)),
                                                     cc.moveTo(0.35, cc.p(ax, ay)))));
        }
        for (i = list.length; i < this._layArr.length; i++) {
            this._layArr[i].stopAllActions();
            this._layArr[i].setVisible(false);
            this._layArr[i].slot.setVisible(false);
        }
    },

    /** Cham mot la tren tay trong luot gui bai. */
    _layTapCard: function (card) {
        var tg = this._layTargets(card);
        if (!tg.length) { this._toast('THIS CARD DOES NOT FIT ANY MELD'); return; }
        this._laySel = (this._laySel === card) ? -1 : card;
        this._gvSnd('pick');
        this._layHandLayout(GinTable.SNAP);
        this._laySetSlots((this._laySel < 0) ? [] : tg);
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
        this._laySlots = null;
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
        if (this._laySlots) this._laySetSlots([]);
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
        this._gvShowDefender(r);
        var meDw = (r.knocker === 0) ? r.myDw : r.oppDw;
        var opDw = (r.knocker === 0) ? r.oppDw : r.myDw;
        var gold = cc.color(255, 225, 80);
        this._layClearFx();
        this._seat[0].showPts('' + meDw, r.winner === 0 ? gold : null);
        this._seat[1].showPts('' + opDw, r.winner === 1 ? gold : null);
        // 02/11 (Vegas): so deadwood Poppins to dung co mockup g9_score (khong thu 0,9 nua).
        this._seat[0].pts.setScale(1);
        this._seat[1].pts.setScale(1);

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

        // 02/11 (Vegas, mockup g9_score): BANG TOI vien vang ba dong - "YOU WIN" (xanh ngoc;
        // bot: ten vang + WINS) / phep tinh trang "21 - 2 + 25 =" / "+44 POINTS" vang to; dong
        // thuong xanh la ngay duoi bang. Nhip giu nguyen: chu tinh mo ra 0,2 s, hai con deadwood
        // bay tu avatar vao o 0,46 s, ket qua bat ra sau 0,62 s, giu SCORE_MID roi len bang ti so.
        var GV = GinTable.GV, SC = GV.score;
        var WHITE = cc.color(255, 255, 255);
        var mk = function (txt, col, size) {
            var t = GinVegas.text(txt, size, { color: col, shadowColor: cc.color(4, 16, 14) });
            t.setCascadeOpacityEnabled(true);   // khong bat thi cc.fadeOut khong an gi
            return t;
        };
        // 03/11 khuya (anh: undercut "dien ta chua du de user hieu"): UNDERCUT ghi thang ten luat (cung chu bang
        // ket van) + mot dong LY DO trong bang: deadwood hai ben sau khi gui bai, ai khong cao hon.
        var t1 = r.undercut ? (seat === 0 ? 'UNDERCUT!' : 'UNDERCUT BY ' + (this.names[seat] || ''))
                            : (seat === 0 ? 'YOU WIN' : ((this.names[seat] || '') + ' WINS'));
        var nm = mk(t1, seat === 0 ? GV.teal : GV.gold, SC.l1Size);
        var why = null, WD = r.undercut ? SC.whyRoom : 0;
        if (r.undercut) {
            var bn = this.names[1] || '';
            why = mk(seat === 0 ? ('YOUR DEADWOOD ' + winDw + ' IS NOT HIGHER THAN ' + bn + "'S " + loseDw)
                                : (bn + "'S DEADWOOD " + winDw + ' IS NOT HIGHER THAN YOUR ' + loseDw),
                     GV.cream, SC.whySize);
        }
        var xLb = mk('' + loseDw, WHITE, SC.l2Size);
        var w2 = mk('-', WHITE, SC.l2Size);
        var yLb = mk('' + winDw, WHITE, SC.l2Size);
        var w3 = (bonus > 0) ? mk('+ ' + bonus, WHITE, SC.l2Size) : null;
        var w4 = mk('=', WHITE, SC.l2Size);
        var zLb = mk('+' + pts + ' POINTS', GV.gold, SC.l3Size);
        var bLb = null;
        if (bonus > 0) {
            var bt = (r.type === 'GIN') ? ' GIN BONUS' : (r.type === 'BIG_GIN') ? ' BIG GIN BONUS'
                   : r.undercut ? ' UNDERCUT BONUS' : ' BONUS';
            // vien toi deu quanh chu: bot knock thi bang nam o hang bo cua minh va dong nay de len tay bai
            bLb = TonkUi.text('+' + bonus + bt, SC.bonusSize, { font: GinVegas.FONT, color: GV.green,
                              shadowColor: cc.color(4, 16, 10), outline: cc.color(6, 26, 10), outlineW: 1.5 });
            bLb.setCascadeOpacityEnabled(true);
        }

        // Dong phep tinh: cac manh RIENG dat canh nhau theo be ngang do duoc (khe `SC.gap`).
        var parts = [xLb, w2, yLb];
        if (w3) parts.push(w3);
        parts.push(w4);
        var tot = 0, wid = [];
        for (i = 0; i < parts.length; i++) {
            wid.push(Math.round(parts[i].getContentSize().width));
            tot += wid[i] + (i ? SC.gap : 0);
        }
        // 28/09 (anh soi): BOT knock thi hang bo cua no nam ngay giua ban - bang cham diem
        // xuong hang bo cua MINH (dang trong). Minh knock thi giua ban.
        var cx = this.W / 2, cy = (r.knocker === 1) ? this.layYMe : this.midY;
        var run = cx - tot / 2 + SC.l2DX, slot = [];
        for (i = 0; i < parts.length; i++) {
            if (i) run += SC.gap;
            slot.push(run + wid[i] / 2);
            run += wid[i];
        }
        var plate;
        if (WD) {
            // bang cao them WD cho dong ly do (9-slice, chi gian - khong thu)
            var PI = TonkUi.IMG.gv_ig_score_panel;
            plate = GinVegas.slice9('gv_ig_score_panel', PI.w * GinVegas.PX, PI.h * GinVegas.PX + WD);
            if (plate.setCascadeOpacityEnabled) plate.setCascadeOpacityEnabled(true);
        } else plate = GinVegas.img('gv_ig_score_panel');
        plate.setPosition(cx + SC.panelDX, cy + SC.panelDY);
        plate.setOpacity(0);
        this.addChild(plate, GinTable.Z_SCORE - 1);
        plate.runAction(cc.fadeIn(0.20));
        var all = [nm].concat(parts).concat([zLb]);
        if (bLb) all.push(bLb);
        if (why) all.push(why);
        for (i = 0; i < all.length; i++) this.addChild(all[i], GinTable.Z_SCORE);

        // -- phan chu tinh: dung yen, chi mo dan hien ra. Co dong ly do: tieu de len WD/2, phep tinh + ket
        // qua + dong thuong xuong WD/2, dong ly do nam giua tieu de va phep tinh.
        var l2y = cy + SC.l2DY - WD / 2;
        var fit = function (lb, maxW) {
            var lw = lb.getContentSize().width;
            if (lw > maxW) lb.setScale(maxW / lw);
        };
        fit(nm, TonkUi.IMG.gv_ig_score_panel.w * GinVegas.PX - SC.titlePad);
        nm.setPosition(cx + SC.l1DX, cy + SC.l1DY + WD / 2);
        zLb.setPosition(cx + SC.l3DX, cy + SC.l3DY - WD / 2);
        if (bLb) bLb.setPosition(cx + SC.bonusDX, cy + SC.bonusDY - WD / 2);
        if (why) {
            fit(why, TonkUi.IMG.gv_ig_score_panel.w * GinVegas.PX - SC.titlePad);
            why.setPosition(cx + SC.l1DX, cy + SC.whyDY);
        }
        for (i = 0; i < parts.length; i++) parts[i].setPosition(slot[i], l2y);
        for (i = 0; i < all.length; i++) all[i].setOpacity(0);
        var stat = [nm, w2, w4];
        if (w3) stat.push(w3);
        if (bLb) stat.push(bLb);
        if (why) stat.push(why);
        for (i = 0; i < stat.length; i++) stat[i].runAction(cc.fadeIn(0.20));
        var tx0 = { x: slot[parts.indexOf(xLb)], y: l2y }, ty0 = { x: slot[parts.indexOf(yLb)], y: l2y };

        // -- hai con deadwood: bay TU AVATAR vao o cua no
        var fly = function (lb, from, to) {
            lb.setPosition(from.ax, from.ay);
            lb.setOpacity(255);
            lb.setScale(0.85);
            lb.runAction(cc.spawn(cc.moveTo(0.46, cc.p(to.x, to.y)).easing(cc.easeSineInOut()),
                                  cc.scaleTo(0.46, 1)));
        };
        this._seat[lose].pts.setVisible(false);
        this._seat[seat].pts.setVisible(false);
        fly(xLb, this._seat[lose], tx0);
        fly(yLb, this._seat[seat], ty0);
        parts.push(nm);
        if (bLb) parts.push(bLb);
        if (why) parts.push(why);
        parts.push(zLb);

        // -- ket qua bat ra sau dau '=', giu mot nhip, roi len thanh dua
        var row = this._race.rows[seat];
        // 02/11 (Vegas): bay ve dung so diem cua ben do tren bang doi dau.
        var tx = this._race.node.getPositionX() + row.val.getPositionX();
        var ty = this._race.node.getPositionY() + row.val.getPositionY();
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
        // 02/11 (Vegas, mockup g9_score): dong thuong nam ngay duoi bang cham diem (`_flyScore`).
        if (this._bonusLb) this._bonusLb.setVisible(false);
        if (GinTable.GV) return;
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
        this._bonusLb.setPosition(this._race.node.getPositionX() + row.val.getPositionX() * 0.6,
                                  this._race.node.getPositionY() - 50);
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
        this._race.cap.setString('WINNER!');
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
        if (over) { this._matchOverBig(r, gain, delta < 0 ? -delta : 0); return; }

        var lines = this._resultLines(r, delta);
        // 02/11 (Vegas, mockup g9_result): khung go vien vang, bang ten tieu de (UNDERCUT! /
        // GIN! / HAND WON ...), dong diem vang, dong xu (chong xu + xanh la / do khi mat),
        // nut x2 COINS vang co huy hieu video, NEXT HAND (n) cam. Khong co x2 thi bang thap lai.
        var GV = GinTable.GV, V = GV.result;
        var x2 = gain > 0;
        var h = V.h - (x2 ? 0 : V.x2Row);
        var p = GinVegas.igPopup(this, V.w, h, { dx: V.dx, dy: V.dy + (x2 ? 0 : V.x2Row / 2), frame: 'gv_ig_frame' });
        var node = p.node, cx = this.W / 2, top = p.y + p.h;
        var tcol = lines.win ? V.titleWin : V.titleLose;
        var plq = this._gvPlaque('gv_ig_plaque_result', TonkUi.IMG.gv_ig_plaque_result.w * GinVegas.PX, lines.title,
                                 V.titleSize, tcol, { ty: V.titleTY, shadowColor: cc.color(10, 30, 6) });
        if (plq.lb.getContentSize().width + 60 > plq.w) {
            var sk = (plq.w - 60) / plq.lb.getContentSize().width;
            plq.lb.setScale(sk);
        }
        plq.setPosition(cx, top + V.titleDY);
        node.addChild(plq, 4);
        var pts = lines.pts;
        if (pts) {
            GinVegas.igText(node, pts, V.ptsSize, cx + (lines.coins ? V.ptsDX : 0), top + V.ptsDY,
                            { color: GV.gold, shadowColor: cc.color(50, 26, 0), z: 4 });
        }
        if (lines.coins) {
            var cl = GinVegas.igText(node, lines.coins, V.coinSize, cx + V.coinTX, top + V.coinDY,
                                     { color: delta > 0 ? GV.green : GV.red, shadowColor: cc.color(10, 30, 6), z: 4 });
            var cw2 = cl.getContentSize().width;
            GinVegas.igPut(node, 'gv_ig_coins', cx + V.coinTX - cw2 / 2 + V.coinIconDX, top + V.coinDY + V.coinIconDY, 3);
        }
        var goNext = function () {
            node.removeFromParent(true);
            self._resultOpen = false;
            self._nextHandWithAd();
        };
        var na = TonkUi.IMG.gv_ig_btn_next;
        var btn = GinVegas.igPill(node, 'gv_ig_btn_next', 'NEXT HAND', na.w * GinVegas.PX, na.h * GinVegas.PX, goNext,
                                  { size: V.btnSize, color: GV.cream, shadowColor: cc.color(90, 36, 0), tx: V.btnTX, ty: V.btnTY, z: 5 });
        btn.setPosition(cx + V.nextDX, p.y + V.nextDY);
        this._countdownButton(node, btn, 'NEXT HAND', goNext);
        if (x2) this._gvX2(node, cx + V.x2DX, p.y + V.x2DY, gain);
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
            out.pts = out.rows[out.rows.length - 1];
        }
        if (delta) out.rows.push((delta > 0 ? '+' : '') + delta + ' COINS');
        if (delta) out.coins = out.rows[out.rows.length - 1];
        if (r.type === 'WASH') out.pts = out.rows[0];
        return out;
    },

    _matchOverBig: function (r, handGain, handLoss) {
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
            loss: handLoss || 0,
            sub: 'FIRST TO ' + st.target + ' POINTS' + (st.final.shutout ? '  -  SHUTOUT x2' : ''),
            buttons: buttons
        });
    },

    /* ===================================================================== *
     * 02/11 (Vegas, anh duyet mockup g9_*): CAC MAN TRONG VAN.
     *
     * Ghi de phan HINH cua TgKit.table cho rieng Gin (mix chi lap khoa thieu):
     * tim nguoi, START!, bang van, chu KNOCK, GIN!, ket van (VICTORY/DEFEAT),
     * bang ket tran, het xu, hop roi ban, toast, dong luot. Nhip, luong, luat
     * giu NGUYEN cua ban chung - chi thay anh / chu / vi tri. Anh: res/GinVegas/ig
     * (tam tach Codex tu chinh mockup, cut/cut_ig.py), chu Poppins (GinVegas.text).
     * ===================================================================== */

    /** Bang ten Vegas (anh plaque 9-slice ngang) + chu giua. Tra node co .lb, .w. */
    _gvPlaque: function (key, w, txt, size, col, o) {
        return GinVegas.plaque(key, w, txt, size, col, o);
    },

    /** Chu START! (anh mockup g9_start) + tia sang + bang "HAND n - FIRST TO x" ngay duoi. */
    _tgStartTitle: function (cb) {
        var self = this, W = this.W, cx = W / 2, S = GinTable.GV.startS;
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_HUD - 1);
        var rays = GinVegas.img('gv_ig_start_rays');
        rays.setPosition(cx, GinTable.GV.startRaysY);
        rays.setScale(rays.getScale() * S);
        rays.setOpacity(0);
        root.addChild(rays, 0);
        rays.runAction(cc.sequence(cc.delayTime(0.12), cc.fadeIn(0.25)));
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(cx + GinTable.GV.startDX, GinTable.GV.startY);
        root.addChild(node, 2);
        node.addChild(GinVegas.img('gv_ig_start_title'), 0);
        node.setScale(2.2 * S);
        node.setOpacity(0);
        // Bang van no ra cung luc (mockup), o lai sau khi chu START! tan - `_tgHandIntro`
        // cua van dau nhan lai chinh bang nay roi cho no bay ve tab HAND.
        var st = this.state;
        var plq = this._gvIntroPlaque(st ? ('HAND ' + st.handNo) : '');
        plq.setScale(0.2);
        plq.setOpacity(0);
        plq.runAction(cc.sequence(cc.delayTime(0.16),
                                  cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut()))));
        node.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.28, S).easing(cc.easeBackOut())),
            cc.rotateTo(0.06, -4), cc.rotateTo(0.10, 3), cc.rotateTo(0.08, 0),
            cc.delayTime(0.7),
            cc.spawn(cc.fadeOut(0.2), cc.scaleTo(0.2, 1.4 * S)),
            cc.callFunc(function () {
                root.removeFromParent(true);
                self._gvIntro = plq;
                if (cb) cb();
                // Khong ai nhan bang (roi ban giua chung...) thi don.
                if (self._gvIntro === plq) { self._gvIntro = null; plq.removeFromParent(true); }
            })));
        rays.runAction(cc.sequence(cc.delayTime(1.1), cc.fadeOut(0.25)));
    },

    /** Bang toi vien vang "HAND n - FIRST TO x" (mockup g9_start), dat san o cho cua no. */
    _gvIntroPlaque: function (txt) {
        var G = GinTable.GV, full = TonkUi.IMG.gv_ig_plaque_start.w * GinVegas.PX;
        var o = { tx: G.introTX, ty: G.introTY };
        var p = this._gvPlaque('gv_ig_plaque_start', full, txt, G.introSize, cc.color(255, 250, 236), o);
        var w = Math.min(full, Math.max(G.introMinW, p.lb.getContentSize().width + G.introPad));
        if (w < full - 1) {
            p.removeFromParent(true);
            p = this._gvPlaque('gv_ig_plaque_start', w, txt, G.introSize, cc.color(255, 250, 236), o);
        }
        p.setPosition(this.W / 2 + 0.5, G.introY);
        this.addChild(p, CardTable.Z_HUD - 1);
        return p;
    },

    /**
     * "HAND n - FIRST TO x" truoc khi chia: bang Vegas no ra, giu 1 s, roi bay ve
     * tab HAND cua bang ti so. Van dau tran: bang da no ra cung chu START!
     * (`_gvIntro`) - giu nguyen nhip (0,32 s "no ra" thanh 0,32 s dung yen).
     */
    _tgHandIntro: function (txt, cb) {
        var node = this._gvIntro, fresh = !node;
        this._gvIntro = null;
        var pop;
        if (fresh) {
            node = this._gvIntroPlaque(txt);
            node.setScale(0.2);
            node.setOpacity(0);
            pop = cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
        } else {
            node.lb.setString(txt);
            node.stopAllActions();
            node.setScale(1);
            node.setOpacity(255);
            pop = cc.delayTime(0.32);
        }
        var lp = this._tgPosIn(this._tgHandLbl), out;
        if (lp) {
            out = cc.spawn(cc.moveTo(0.45, lp.x, lp.y).easing(cc.easeSineIn()),
                           cc.scaleTo(0.45, 0.10), cc.fadeTo(0.45, 40));
        } else {
            out = cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
        }
        node.runAction(cc.sequence(pop, cc.delayTime(1.0), out,
            cc.callFunc(function () { node.removeFromParent(true); if (cb) cb(); })));
    },

    /**
     * 02/11 toi (anh): khay noc (2 o STOCK / DISCARD) + chong bai up nam SAN o o STOCK tu luc tim nguoi
     * va giua cac van - CUNG hinh chong ma `_tgDealFx` se chia (TgKit._tgDeckStack, du so la sap chia + 2),
     * nen luc chia bat dau khong co buoc nhay nao (xem `_tgDeckStack` ben duoi).
     */
    _gvDeckOn: function () {
        this._gvDeckOff();
        var st = this.state, n = 20;
        if (st && st.hands && st.hands[0] && st.hands[1]) n = (st.hands[0].length + st.hands[1].length) || 20;
        this._tgPileShow(true);
        if (this._pileZone) this._pileZone.setOpacity(255);
        if (this._stockSp) this._stockSp.setVisible(false);
        var node = TgKit.table._tgDeckStack.call(this, n, 2, 0, 1e6);
        node.stopAllActions();
        node.setScale(1);
        this._gvDeck = node;
    },

    /** Chong chia = chong dang nam san (bo chong cu, dung chong moi DUNG cho, khong phong tu 0,05). */
    _tgDeckStack: function (nDeal, nLeft, gap, lead) {
        this._gvDeckOff();
        var node = TgKit.table._tgDeckStack.call(this, nDeal, nLeft, gap, lead);
        node.stopAllActions();
        node.setScale(1);
        return node;
    },

    _gvDeckOff: function () {
        if (this._gvDeck) {
            if (!TonkUi.gone(this._gvDeck)) this._gvDeck.removeFromParent(true);
            this._gvDeck = null;
        }
    },

    /**
     * Ghep tran gia - CHEP NGUYEN TgKit._tgMatchmake (nhip MM_*, tick 0,05 s),
     * chi doi HINH: chu "FINDING PLAYERS..." la anh vang nghieng cua mockup,
     * bang ti so 0 - 0 + chong bai up giua ban hien suot luc tim.
     */
    _tgMatchmake: function (seats, cb) {
        var self = this;
        seats = seats || [];
        var pend = seats.length;
        if (this._tgWipeBoard) this._tgWipeBoard();
        if (this._tgHandLive) this._tgHandLive(false);
        // 02/11: bang ti so tran moi (0 - 0) hien ngay tu luc tim nguoi (mockup).
        if (this._race && this.state) {
            this._raceShow = this.state.matchScore.slice();
            this._syncRace();
            this._race.node.setVisible(true);
        }
        if (!pend) {
            this._tgStartTitle(function () {
                self._tgJustStarted = true;
                self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
                if (cb) cb();
            });
            return;
        }
        this._gvDeckOn();
        var done = function () {
            if (--pend !== 0) return;
            self.scheduleOnce(function () {
                if (!self.getParent()) return;
                self._tgStartTitle(function () {
                    self._tgJustStarted = true;
                    self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
                    if (cb) cb();
                });
            }, TgKit.MM_START_WAIT);
        };
        for (var q = 0; q < seats.length; q++) {
            (function (i) {
                var sv = self._seat ? self._seat[i] : null;
                if (!sv) { done(); return; }
                var finalKey = (self.avKeys && self.avKeys[i]) || sv.avKey;
                var finalName = (self.names && self.names[i]) || '';
                var dur = TgKit.MM_MIN + Math.random() * (TgKit.MM_MAX - TgKit.MM_MIN);
                var t = 0;
                sv.setName('FINDING...');
                var holder = new cc.Node();
                self.addChild(holder);
                var art = GinVegas.img('gv_ig_finding');
                var G = GinTable.GV;
                art.setPosition(sv.ax + (sv.ax > self.W / 2 ? -G.findDX : G.findDX), sv.ay + G.findDY);
                self.addChild(art, 46);
                art.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 175), cc.fadeTo(0.45, 255))));
                var tick = function () {
                    if (!holder.getParent()) return;
                    t += 0.05;
                    if (t >= dur) {
                        sv.setAvatar(finalKey);
                        sv.setName(finalName, TgKit.seatColor(i));
                        holder.removeFromParent(true);
                        art.stopAllActions();
                        art.removeFromParent(true);
                        self._tgFoundFx(sv);
                        self._emoBot(i, 'hello', 0.6);
                        done();
                        return;
                    }
                    sv.setAvatar(TgKit.randomAvKey(self.avPool));
                    holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
                };
                holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
            })(seats[q]);
        }
    },

    /** Tim duoc nguoi: avatar nay, quang vang loe ra, bang ten vang noi len. */
    _tgFoundFx: function (sv) {
        if (!sv || !sv.avatar) return;
        var s0 = sv._avS || sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(s0);
        sv.avatar.runAction(cc.sequence(cc.scaleTo(0.14, s0 * 1.35).easing(cc.easeOut(2)),
                                        cc.scaleTo(0.22, s0).easing(cc.easeBackOut())));
        var ring = GinVegas.img('gv_fx_glow');
        var k0 = ring.getScale();
        ring.setPosition(sv.ax, sv.ay);
        ring.setScale(k0 * 0.5);
        this.addChild(ring, 47);
        ring.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, k0 * 1.1), cc.fadeOut(0.4)), cc.removeSelf()));
        if (sv.gvPlate) this._tgPopIn(sv.gvPlate);
        if (sv.name) this._tgPopIn(sv.name);
    },

    /**
     * Dong luot giua ban (chu Poppins kem co bong nhu mockup) - cung hop dong
     * TgKit._setTurnLine (name, rest, col, pre; '...' cuoi thi cham chay).
     * 02/11 toi (anh): mot co chu duy nhat, ca luot boc (bo ban chu to cua g9_draw).
     */
    _setTurnLine: function (name, rest, col, pre) {
        var G = GinTable.GV;
        var big = false, size = G.lineSize;
        if (!this._lbTurn || this._lbTurnSize !== size) {
            var old = [this._lbTurn, this._lbTurnName, this._lbTurnPre], i;
            for (i = 0; i < old.length; i++) if (old[i] && old[i].getParent()) old[i].removeFromParent(true);
            this._lbTurn = GinVegas.lineText('', size, { color: G.lineCol, ax: 0, shadowColor: G.lineSh });
            this._lbTurnName = GinVegas.lineText('', size, { color: G.lineCol, ax: 0, shadowColor: G.lineSh });
            this._lbTurnPre = GinVegas.lineText('', size, { color: G.lineCol, ax: 0, shadowColor: G.lineSh });
            this.addChild(this._lbTurn, GinTable.Z_LABEL);
            this.addChild(this._lbTurnName, GinTable.Z_LABEL);
            this.addChild(this._lbTurnPre, GinTable.Z_LABEL);
            this._lbTurnSize = size;
        }
        this._gvTurnArgs = [name, rest, col, pre];
        var cx = this.W / 2, y = big ? (this.lineY + G.lineBigDY) : (this.lineY + G.lineDY);
        rest = rest || '';
        this._lbTurn.stopAllActions();
        var dots = /\.\.\.$/.test(rest);
        var base = dots ? rest.slice(0, -3) : rest;
        this._lbTurn.setString(rest);
        var wr = this._lbTurn.getContentSize().width, wn = 0;
        if (!name) this._lbTurnName.setVisible(false);
        else {
            this._lbTurnName.setVisible(true);
            this._lbTurnName.setString(name);
            this._lbTurnName.setColor(col || TgKit.seatColor(0));
            wn = this._lbTurnName.getContentSize().width;
        }
        var GAP = 5, wp = 0;
        pre = pre || '';
        if (!pre) this._lbTurnPre.setVisible(false);
        else {
            this._lbTurnPre.setVisible(true);
            this._lbTurnPre.setString(pre);
            wp = this._lbTurnPre.getContentSize().width + GAP;
        }
        if (pre && name) wn += GAP;
        var x0 = cx - (wp + wn + wr) / 2;
        this._lbTurnPre.setPosition(x0, y);
        this._lbTurnName.setPosition(x0 + wp, y);
        this._lbTurn.setPosition(x0 + wp + wn, y);
        if (dots) {
            var n = 0, lb = this._lbTurn;
            lb.runAction(cc.repeatForever(cc.sequence(
                cc.callFunc(function () { n = (n + 1) % 4; lb.setString(base + ['', '.', '..', '...'][n]); }),
                cc.delayTime(0.35))));
        }
    },

    /**
     * Chu "<TEN> KNOCK(S)" (mockup g9_knock): bang toi vien vang co tia lap
     * lanh, YOU xanh ngoc / ten bot vang, chu trang. Nhip y TgKit._tgSlam.
     */
    _tgSlam: function (seat, word, cb, opts) {
        var G = GinTable.GV, K = G.knock, FX = GinVegas.fx;
        var w = new cc.Node();
        w.setCascadeOpacityEnabled(true);
        this.addChild(w, 9000);
        var nm = GinVegas.text(this.names[seat] || '', G.slamSize,
                               { color: seat === 0 ? G.teal : G.gold, ax: 0, shadowColor: cc.color(0, 12, 10) });
        var rest = GinVegas.text(word, G.slamSize, { color: cc.color(255, 255, 255), ax: 0, shadowColor: cc.color(0, 12, 10) });
        nm.setCascadeOpacityEnabled(true);
        rest.setCascadeOpacityEnabled(true);
        var nw = Math.round(nm.getContentSize().width);
        var rw = Math.round(rest.getContentSize().width);
        nm.setPosition(-(nw + rw) / 2, G.slamTY);
        rest.setPosition(-(nw + rw) / 2 + nw, G.slamTY);
        var bw = nw + rw + G.slamPad, bh = 0;
        if (!opts || opts.plate !== false) {
            var a = TonkUi.IMG.gv_ig_knock_banner;
            bw = Math.max(a.w * GinVegas.PX, bw);
            bh = a.h * GinVegas.PX;
            var plate = GinVegas.slice9('gv_ig_knock_banner', bw, bh);
            plate.setPosition(0, G.slamPlateDY);
            w.addChild(plate, -1);
        }
        w.addChild(nm, 0);
        w.addChild(rest, 0);
        // 03/11 (anh: "you knock hoac doi thu knock hoi don gian, toi muon an tuong hon, nhu dap xuong ban vi day
        // cung la 1 khoanh khac suong"): ban toi mo di, bang chu ROI tu tren cao (to, nghieng) DAP xuong ban - bep lai
        // roi nay, roi go them nhip thu hai ("coc coc" nhu go ban). Moi nhip cham: bui bung doc mat ban, khoi tua hai
        // ben, tia va dap, vong song, sao, chop sang, ca ban rung. Hai ghe nhu nhau (chi khac mau ten).
        var x0 = this.W / 2 + G.slamDX, y0 = G.slamY, hit = K.drop, hit2 = K.hit2, foot = y0 - bh * K.footK;
        var fxr = new cc.Node();
        this.addChild(fxr, 8999);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), this.W, this.H);
        fxr.addChild(dim, 0);
        dim.runAction(cc.sequence(cc.fadeTo(0.16, K.dim), cc.delayTime(hit2 + K.hold), cc.fadeOut(0.3)));
        w.setPosition(x0, y0 + K.dropY);
        w.setScale(K.fromK);
        w.setRotation(seat === 0 ? -K.rot : K.rot);
        w.setOpacity(0);
        w.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.06), cc.scaleTo(hit, 0.95).easing(cc.easeIn(2.6)),
                     cc.moveTo(hit, x0, y0).easing(cc.easeIn(2.6)), cc.rotateTo(hit, 0).easing(cc.easeIn(2))),
            cc.scaleTo(0.05, 1.12, 0.84),
            cc.scaleTo(0.13, 0.97, 1.05).easing(cc.easeSineOut()),
            cc.scaleTo(0.1, 1, 1).easing(cc.easeSineInOut()),
            cc.delayTime(Math.max(0, hit2 - 0.13 - (hit + 0.28))),
            cc.scaleTo(0.09, 1.07).easing(cc.easeSineOut()),
            cc.scaleTo(0.04, 1.06, 0.9).easing(cc.easeIn(2)),
            cc.scaleTo(0.14, 1, 1).easing(cc.easeSineOut()),
            cc.delayTime(K.hold),
            cc.fadeOut(0.25),
            cc.callFunc(function () {
                if (w.getParent()) w.removeFromParent(true);
                if (fxr.getParent()) fxr.removeFromParent(true);
                if (cb) cb();
            })));
        // "coc coc" go ban: tieng vut manh o hai nhip cham
        var self = this;
        this.scheduleOnce(function () { self._gvSnd('toss', 2); }, Math.max(0.01, hit));
        this.scheduleOnce(function () { self._gvSnd('toss', 2); }, Math.max(0.01, hit2));
        FX.lines(fxr, x0, y0, 1, K.linesK, hit);
        FX.dust(fxr, x0, foot, 2, bw * K.dustW, hit);
        FX.puffs(fxr, x0 - bw * 0.36, foot + 4, 3, 6, K.puffD, hit, K.puffK);
        FX.puffs(fxr, x0 + bw * 0.36, foot + 4, 3, 6, K.puffD, hit, K.puffK);
        FX.shock(fxr, x0, y0, 4, K.shockK, hit);
        FX.stars(fxr, x0, y0, 5, 16, K.starD, hit, 0.9);
        FX.flash(fxr, this.W, this.H, 6, K.flash, hit);
        FX.shake(this, K.shake, hit);
        FX.dust(fxr, x0, foot, 2, bw * K.dustW * 0.75, hit2);
        FX.puffs(fxr, x0, foot + 4, 3, 6, K.puffD * 1.4, hit2, K.puffK * 0.8);
        FX.shock(fxr, x0, y0, 4, K.shockK * 0.75, hit2);
        FX.shake(this, K.shake * 0.55, hit2);
        FX.twinkle(fxr, x0, y0, bw * 0.8, bh * 0.6 || 60, 5, 0.16, K.hold, 0.75, hit2 + 0.1);
        return w;
    },

    /**
     * Toast Vegas (mockup g9_peek "5 CARDS OF OSCAR"): bang toi vien vang chu
     * vang. Song 2,0 s nhu ban chung, nhung dung yen (no ra - giu - mo) thay vi troi len.
     */
    _toast: function (msg, col) {
        var G = GinTable.GV;
        if (this._toastNode && this._toastNode.getParent()) this._toastNode.removeFromParent(true);
        this._toastNode = null;
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);
        var probe = GinVegas.text(msg, G.toastSize, {});
        var tw = probe.getContentSize().width;
        var a = TonkUi.IMG.gv_ig_plaque_peek;
        var p = this._gvPlaque('gv_ig_plaque_peek', Math.max(a.w * GinVegas.PX, tw + G.toastPad), msg,
                               G.toastSize, col || G.gold, { ty: G.toastTY, shadowColor: cc.color(30, 16, 0) });
        t.addChild(p, 0);
        var top = this._tgPopupOpen();
        t._tgToast = true;
        t.setPosition(this.W / 2, top ? this.H - 76 : ((this.toastY === undefined) ? this.H / 2 : this.toastY));
        this.addChild(t, top ? CardTable.Z_POPUP + 1 : CardTable.Z_HUD - 1);
        this._toastNode = t;
        var self = this;
        t.setScale(0.6);
        t.runAction(cc.sequence(
            cc.scaleTo(0.14, 1.06).easing(cc.easeSineOut()), cc.scaleTo(0.08, 1),
            cc.delayTime(1.18), cc.fadeOut(0.6),
            cc.callFunc(function () { if (self._toastNode === t) self._toastNode = null; }),
            cc.removeSelf()));
    },

    /**
     * BANG CHIEN THANG DAC BIET (GIN / BIG GIN, mockup g9_gin) - nhip SPEC_T_*,
     * SPECIAL_HOLD, thu tu hien va lat bai y TgKit._tgSpecialWin; hinh Vegas:
     * chu GIN! / BIG GIN! (anh), avatar trong vong vang, dong chu kem vang,
     * dai toi vien vang chua cac bo (giua cac bo cach ra), phao giay vang - ngoc.
     */
    _tgSpecialWin: function (o, cb) {
        var self = this, W = this.W, H = this.H, cx = W / 2, i, j, G = GinTable.GV;
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_POPUP - 1);
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        root.addChild(scrim, 0);
        scrim.runAction(cc.fadeTo(0.25, G.ginDim));
        var pop = function (node, delay) {
            var k = node.getScale();
            node.setScale(0.15 * k);
            node.runAction(cc.sequence(cc.delayTime(delay),
                                       cc.scaleTo(0.26, 1.14 * k).easing(cc.easeBackOut()),
                                       cc.scaleTo(0.10, k)));
        };
        var big = /BIG/.test(o.fallback || '');
        var FX = GinVegas.fx, HOLD = big ? G.ginHoldBig : G.ginHold;
        // 02/11 khuya (anh: "gin / big gin dien xuat hien lan luot cac phan cham hon, dang hoi nhanh"): nhip RIENG
        // (G.ginT) thay TgKit.SPEC_T_*: chu dap -> avatar -> dong chu -> dai bai truot vao -> lat tung la -> vet sang.
        var T = G.ginT;
        var tx = cx + G.ginTitleDX, ty = big ? G.ginTitleBigY : G.ginTitleY;   // BIG GIN: anh cao hon (du vuong mien)
        // ken thang dung nhip chu GIN! dap xuong, nhac nen ha suot man
        this._gvDuck(HOLD * 1000);
        this.scheduleOnce(function () { self._gvSnd('fanfare', 0); }, Math.max(0.01, T.title + T.slam - 0.12));
        // 02/11 khuya (anh: "khi duoc gin / big gin thi gui can lam effect that dep that wow vi do la khoanh khac
        // suong nhat game"): chu GIN! DAP xuong (to -> nho hon -> nay), dung luc cham: chop sang ca man, rung,
        // vong song xung kich, sao bung toa, chum tia vang xoay sau chu; sau do sao nhay lap lanh tren chu, chu
        // tho nhe. BIG GIN manh hon mot bac (2 vong song, nhieu sao, chum to, rung manh).
        var title = GinVegas.img(big ? 'gv_fx_t_biggin' : 'gv_fx_t_gin');
        var tk = title.getScale() * (big ? G.ginTitleBigK : G.ginTitleK);
        var tw = TonkUi.IMG[big ? 'gv_fx_t_biggin' : 'gv_fx_t_gin'].w * GinVegas.PX * tk / title.getScale();
        title.setScale(tk * 2.6);
        title.setOpacity(0);
        title.setPosition(tx, ty);
        root.addChild(title, 4);
        var hit = T.title + T.slam;
        title.runAction(cc.sequence(cc.delayTime(T.title),
            cc.spawn(cc.fadeIn(0.08), cc.scaleTo(T.slam, tk * 0.92).easing(cc.easeIn(2.5))),
            cc.scaleTo(0.14, tk * 1.08).easing(cc.easeSineOut()), cc.scaleTo(0.16, tk).easing(cc.easeSineIn()),
            cc.callFunc(function () {
                title.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.6, tk * 1.035).easing(cc.easeSineInOut()),
                                                             cc.scaleTo(0.6, tk).easing(cc.easeSineInOut()))));
            })));
        FX.burst(root, tx, ty, 1, big ? G.ginBurstBigK : G.ginBurstK, hit);
        FX.flash(root, W, H, 9, big ? 190 : 150, hit);
        FX.shake(root, big ? 9 : 6, hit);
        FX.shock(root, tx, ty, 6, big ? 3.6 : 3, hit);
        if (big) FX.shock(root, tx, ty, 6, 4.4, hit + 0.16);
        FX.stars(root, tx, ty, 7, big ? 30 : 20, big ? 330 : 270, hit, 1.1);
        FX.twinkle(root, tx, ty, tw * 0.85, 70, 6, big ? 0.11 : 0.15, HOLD - hit - 0.5, 0.9, hit + 0.35);
        var flare = GinVegas.img('gv_fx_sparkles');
        flare.setPosition(tx, ty);
        flare.setOpacity(0);
        root.addChild(flare, 5);
        flare.runAction(cc.sequence(cc.delayTime(hit + 0.15), cc.fadeIn(0.3)));
        var halo = GinVegas.img('gv_fx_orb');     // quang sang sau avatar
        halo.setScale(halo.getScale() * G.ginHaloK);
        halo.setPosition(cx + G.ginAvDX, G.ginAvY);
        halo.setOpacity(0);
        root.addChild(halo, 3);
        halo.runAction(cc.sequence(cc.delayTime(T.ava), cc.fadeTo(0.4, 200)));

        var av = new cc.Node();
        var face = (o.seat === 0) ? TonkUi.icon('avatar_me', G.ginAvD, G.ginAvD)
                                  : TonkUi.icon((this.avKeys && this.avKeys[o.seat]) || 'avatar_1', G.ginAvD, G.ginAvD);
        av.addChild(face, 0);
        av.addChild(GinVegas.img('gv_ig_gin_ring'), 1);
        av.setPosition(cx + G.ginAvDX, G.ginAvY);
        root.addChild(av, 4);
        pop(av, T.ava);

        var lw = new cc.Node();
        var full = (o.name || '') + (o.line || '');
        var lb = GinVegas.text(full, G.ginLineSize, { color: G.cream, shadowColor: cc.color(30, 16, 0) });
        lw.addChild(lb, 0);
        lw.setPosition(cx + G.ginLineDX, G.ginLineY);
        root.addChild(lw, 4);
        lw.setOpacity(0);
        lw.setCascadeOpacityEnabled(true);
        lb.setCascadeOpacityEnabled(true);
        lw.setPositionY(G.ginLineY - 10);
        lw.runAction(cc.sequence(cc.delayTime(T.line), cc.spawn(cc.fadeIn(0.35),
                                 cc.moveTo(0.35, cx + G.ginLineDX, G.ginLineY).easing(cc.easeSineOut()))));

        var gs = o.groups || [], Gn = gs.length;
        var mc = (o.meldCount === undefined) ? Gn : o.meldCount;
        var mf = o.meldFlags || null;
        if (Gn) {
            var STEP = G.ginStep, GAP = G.ginGap, need = 0;
            for (i = 0; i < Gn; i++) need += CardSprite.W * (1 + STEP * (gs[i].length - 1));
            var sc = Math.min(G.ginCardS, (W - 90 - 2 * (this._gvSX || 0)) / Math.max(1, need + (Gn - 1) * GAP));
            var cw = CardSprite.W * sc, gap = GAP * sc;
            var total = need * sc + (Gn - 1) * gap;
            var cy = G.ginCardY;
            var pa = TonkUi.IMG.gv_ig_gin_panel;
            var plate = GinVegas.slice9('gv_ig_gin_panel', Math.max(total + G.ginPanelPad, 2 * pa.ins[0] * GinVegas.PX + 4),
                                        pa.h * GinVegas.PX);
            var pw = new cc.Node();          // dai bai truot len + hien dan (boc nut de mo theo cascade)
            pw.setCascadeOpacityEnabled(true);
            pw.addChild(plate, 0);
            pw.setPosition(cx + G.ginPanelDX, G.ginPanelY - 24);
            pw.setOpacity(0);
            root.addChild(pw, 3);
            pw.runAction(cc.sequence(cc.delayTime(T.plate), cc.spawn(cc.fadeIn(0.3),
                         cc.moveTo(0.4, cx + G.ginPanelDX, G.ginPanelY).easing(cc.easeBackOut()))));
            var x = cx - total / 2, k = 0;
            for (i = 0; i < Gn; i++) {
                var g = gs[i];
                for (j = 0; j < g.length; j++) {
                    (function (id, px, zi, idx, gi) {
                        var cs = new CardSprite(id, false);
                        cs.setScale(sc);
                        cs.setPosition(px, cy);
                        root.addChild(cs, 5 + zi);
                        cs.setVisible(false);
                        cs.runAction(cc.sequence(
                            cc.delayTime(T.card + idx * T.gap),
                            cc.show(),
                            cc.callFunc(function () {
                                cs.flip(true, function () {
                                    var mi = mf ? ((mf[gi] === undefined) ? -1 : (mf[gi] | 0)) : (gi < mc ? gi : -1);
                                    if (mi >= 0) self._tint(cs, true, mi);
                                    // la lat xong: bat nhe + vai sao toa
                                    cs.runAction(cc.sequence(cc.scaleTo(0.08, sc * 1.12).easing(cc.easeSineOut()),
                                                             cc.scaleTo(0.12, sc).easing(cc.easeSineIn())));
                                    FX.stars(root, px, cy, 20, 3, 46, 0, 0.55);
                                });
                            })));
                    })(g[j], x + cw / 2 + j * STEP * cw, j, k, i);
                    k++;
                }
                x += CardSprite.W * sc * (1 + STEP * (g.length - 1)) + gap;
            }
            // het luot lat: vet sang quet qua ca dai bai (2 lan voi BIG GIN)
            var done = T.card + k * T.gap + 0.5;
            FX.sweep(root, cx, cy, total + 40, CardSprite.H * sc, 30, done);
            if (big) FX.sweep(root, cx, cy, total + 40, CardSprite.H * sc, 30, done + 0.9);
        }
        this._gvConfetti(root, 9, HOLD);
        root.runAction(cc.sequence(
            cc.delayTime(HOLD),
            cc.fadeOut(0.3),
            cc.callFunc(function () {
                root.removeFromParent(true);
                if (cb && self.getParent()) cb();
            })));
    },

    /**
     * Phao giay vang - ngoc: MOT lop anh ca man cat tu mockup g9_gin (tam tach
     * gv_ig_confetti, dung cho cac manh roi rac nhu mockup), hien dan roi troi
     * xuong cham suot `sec` giay. `n` giu cho dung chu ky cu (khong dung).
     */
    _gvConfetti: function (root, n, sec) {
        var G = GinTable.GV;
        var cf = GinVegas.img('gv_ig_confetti');
        cf.setPosition(this.W / 2 + G.confDX, G.confY);
        cf.setOpacity(0);
        root.addChild(cf, 2);
        cf.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeIn(0.3)));
        cf.runAction(cc.moveBy(sec, 0, -24).easing(cc.easeSineIn()));
        return cf;
    },

    /**
     * Hieu ung ket van (sau cham diem, truoc bang ket van): chu Vegas theo kieu
     * thang (UNDERCUT! / BIG GIN! / GIN! / VICTORY) hoac DEFEAT, tia sang + phao
     * giay khi thang. Nhip y TgKit._endFx (2,6 / 2,0 s roi mo 0,35 s).
     */
    _endFx: function (win, cb) {
        var W = this.W, H = this.H, cx = W / 2, G = GinTable.GV;
        var cy = G.endY;
        var r = this.state && this.state.result;
        // 02/11 khuya (anh: "gui gin hien xong lai thay text gin hien them giua man hinh, vua loi vua thua"): MINH
        // gin / big gin thi bang GIN (`_tgSpecialWin`) da an mung roi - khong hien chu GIN! lan hai nua.
        if (win && r && (r.type === 'GIN' || r.type === 'BIG_GIN') && !r.undercut) { if (cb) cb(); return; }
        this._gvSnd(win ? 'win' : 'lose');
        this._gvDuck(2500);
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_POPUP - 1);
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        root.addChild(scrim, 0);
        scrim.runAction(cc.fadeTo(0.3, 150));
        var key = 'gv_fx_t_defeat';
        if (win) {
            key = 'gv_fx_t_victory';
            if (r && r.undercut) key = 'gv_fx_t_undercut';
            else if (r && r.type === 'BIG_GIN') key = 'gv_fx_t_biggin';
            else if (r && r.type === 'GIN') key = 'gv_fx_t_gin';
            // 02/11 khuya: chum tia XOAY (khong con anh tia START dung yen, cat mep) + vong song / sao khi chu dap.
            var FX = GinVegas.fx;
            FX.burst(root, cx, cy, 1, G.winBurstK, 0.25);
            FX.shock(root, cx, cy, 5, 3, 0.55);
            FX.stars(root, cx, cy, 5, 16, 240, 0.55, 1);
            FX.twinkle(root, cx, cy, G.winTwW, 60, 5, 0.2, 1.8, 0.8, 0.8);
            this._gvConfetti(root, 7, 2.6);
        }
        var txt = GinVegas.img(key);
        var k0 = txt.getScale();
        txt.setPosition(cx, cy);
        root.addChild(txt, 4);
        if (win) {
            txt.setScale(k0 * 0.1);
            txt.runAction(cc.sequence(cc.delayTime(0.3),
                                      cc.scaleTo(0.45, k0 * 1.12).easing(cc.easeBackOut()),
                                      cc.scaleTo(0.15, k0)));
        } else {
            txt.setPositionY(cy + 180);
            txt.setOpacity(0);
            txt.runAction(cc.sequence(cc.delayTime(0.3),
                cc.spawn(cc.fadeIn(0.25), cc.moveTo(0.55, cx, cy).easing(cc.easeBackOut()))));
        }
        root.runAction(cc.sequence(
            cc.delayTime(win ? 2.6 : 2.0),
            cc.fadeOut(0.35),
            cc.callFunc(function () { root.removeFromParent(true); if (cb) cb(); })));
    },

    /**
     * Nut x2 COINS vang (mockup g9_result): LOGIC van la TgKit._tgDoubleUp /
     * CardAssets.doubleUp (video, cong xu, giu dem nguoc, xu bay ve vi) - nut
     * goc dat dung cho de bat cham nhung AN hinh, anh Vegas de len tren va doi
     * chu theo cac moc onStart / onFail / onClaim.
     */
    _gvX2: function (parent, x, y, amount) {
        var self = this, G = GinTable.GV;
        var a = TonkUi.IMG.gv_ig_btn_gold;
        var w = a.w * GinVegas.PX, h = a.h * GinVegas.PX;
        var vis = new cc.Node();
        vis.setPosition(x, y);
        parent.addChild(vis, 2);
        vis.addChild(GinVegas.img('gv_ig_btn_gold'), 0);
        var coins = GinVegas.img('gv_ig_coins');
        coins.setScale(coins.getScale() * G.x2CoinK);
        coins.setPosition(G.x2CoinDX, G.x2CoinDY);
        vis.addChild(coins, 1);
        var vid = GinVegas.img('gv_ig_vid_badge');   // huy hieu video do (cat tu chinh mockup g9_result)
        vid.setScale(vid.getScale() * G.x2VidK);
        vid.setPosition(G.x2VidDX, G.x2VidDY);
        vis.addChild(vid, 1);
        var lb = GinVegas.text('x2 COINS', G.x2Size, { color: G.btnInk, shadowColor: cc.color(70, 40, 0) });
        lb.setPosition(G.x2TX, G.x2TY);
        vis.addChild(lb, 2);
        var setLb = function (s, plain) {
            lb.setString(s);
            vid.setVisible(!plain);
            coins.setVisible(!plain);
            lb.setPositionX(plain ? 0 : G.x2TX);
        };
        var hit = this._tgDoubleUp(parent, {
            x: x, y: y, w: w - 20, h: h - 22, z: 3,
            font: TonkUi.FONT, amount: amount, kind: 'gin_x2',
            onStart: function () { setLb('LOADING', true); },
            onFail: function () { setLb('NO VIDEO', true); },
            onClaim: function (n) { setLb('+' + n + ' COINS', true); },
            onDone: function () { self.refreshCoins(); }
        });
        if (hit) {
            // chi giu lop bat cham cua nut goc
            var ch = hit.getChildren();
            for (var i = 0; i < ch.length; i++) ch[i].setVisible(false);
        }
        return vis;
    },

    /**
     * BANG KET TRAN (mockup g9_win / g9_lose): chu VICTORY / DEFEAT tren dinh
     * khung go, vuong mien, MATCH CHAMPION + avatar + bang ten, hai hang xep
     * hang (huy chuong 1ST / 2ND, avatar, ten, diem), dong xu (+x COINS / FIRST
     * TO ... + -x COINS), PLAY AGAIN xanh la / LOBBY xanh duong, nut X (= LOBBY).
     * Hop dong y TgKit._matchOverPanel (o.names / chips / won / gain / sub /
     * buttons {label, skin, cb}); them o.loss (xu mat o van cuoi, de hien do).
     */
    _matchOverPanel: function (o) {
        var self = this, n = o.names.length, i, G = GinTable.GV;
        var won = !!o.won, V = won ? G.win : G.lose;
        this._gvSnd(won ? 'fanfare' : 'lose', won ? 1 : undefined);
        this._gvDuck(3500);
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
        rows.sort(function (a, b) { return (b.chips - a.chips) || (a.seat - b.seat); });
        var champ = rows[0].seat;
        var p = GinVegas.igPopup(this, V.w, V.h, { dx: V.dx, dy: V.dy, dim: 150, frame: 'gv_ig_frame' });
        var node = p.node, cx = p.cx, top = p.y + p.h;
        // tia sang vang + phao giay sau chu (thang).
        // 02/11 khuya (anh: "victory anh sang ko chuyen dong, lai con ro vet cat ngang"): bo anh tia START (dung yen,
        // mep duoi cat thang) -> chum tia Codex mo dan tron, XOAY 2 lop + tho; chu dap xuong thi vong song + sao toa,
        // roi sao nhay lap lanh tren chu suot luc bang mo.
        if (won) {
            var FX = GinVegas.fx, bx = cx + V.bannerDX, by = top + V.bannerDY;
            FX.burst(node, bx, by, 0, G.winBurstPopK, 0.1);
            this._gvConfetti(node, 0, 6).setLocalZOrder(0);
            FX.shock(node, bx, by, 6, 3.2, 0.3);
            FX.stars(node, bx, by, 6, 18, 260, 0.3, 1);
            FX.twinkle(node, bx, by, G.winTwW, 60, 6, 0.28, 0, 0.8, 0.6);
        }
        var banner = GinVegas.img(won ? 'gv_fx_t_victory' : 'gv_fx_t_defeat');
        var bk = banner.getScale() * V.bannerK;
        banner.setPosition(cx + V.bannerDX, top + V.bannerDY);
        node.addChild(banner, 4);
        banner.setScale(bk * 0.3);
        banner.runAction(cc.scaleTo(0.4, bk).easing(cc.easeBackOut()));
        GinVegas.igPut(node, won ? 'gv_ig_crown_win' : 'gv_ig_crown_lose', cx + V.crownDX, top + V.crownDY, 5);
        GinVegas.igText(node, 'MATCH CHAMPION', V.headSize, cx + V.headDX, top + V.headDY,
                        { color: V.headCol, shadowColor: cc.color(40, 20, 0), z: 3 });
        if (V.lineX) {
            GinVegas.igPut(node, 'gv_ig_champ_line', cx + V.lineX[0], top + V.lineDY, 3);
            var l2 = GinVegas.igPut(node, 'gv_ig_champ_line', cx + V.lineX[1], top + V.lineDY, 3);
            l2.setScaleX(-l2.getScaleX());
        }
        // nha vo dich: avatar vong + bang ten
        var pill = GinVegas.slice9('gv_ig_name_pill', V.pillW, TonkUi.IMG.gv_ig_name_pill.h * GinVegas.PX);
        pill.setPosition(cx + V.pillDX, top + V.champDY);
        node.addChild(pill, 3);
        GinVegas.igText(node, o.names[champ], V.pillSize, cx + V.pillDX + V.pillTX, top + V.champDY + V.pillTY,
                        { color: G.cream, z: 4 });
        var cav = (champ === 0) ? TonkUi.icon('avatar_me', V.champAv, V.champAv)
                                : TonkUi.icon((this.avKeys && this.avKeys[champ]) || 'avatar_1', V.champAv, V.champAv);
        cav.setPosition(cx + V.champAvDX, top + V.champDY + V.champAvDY);
        node.addChild(cav, 4);
        GinVegas.igPut(node, 'gv_ig_champ_ring', cx + V.champAvDX + V.ringDX, top + V.champDY + V.champAvDY + V.ringDY, 5);
        // hang xep hang (thang: hang 1 vien vang sang; thua: hai hang nhu nhau)
        for (i = 0; i < rows.length && i < 2; i++) {
            var r = rows[i], ry = top + V.rowDY[i];
            var rk = V.rowKeys[i];
            var row = GinVegas.slice9(rk, V.rowW[i], TonkUi.IMG[rk].h * GinVegas.PX);
            row.setPosition(cx + V.rowDX[i], ry);
            node.addChild(row, 2);
            GinVegas.igPut(node, 'gv_ig_medal' + (i + 1) + (won ? '_win' : '_lose'),
                           cx + V.medalDX, ry + V.medalDY[i], 4);
            var ak = (r.seat === 0) ? 'avatar_me' : ((this.avKeys && this.avKeys[r.seat]) || 'avatar_1');
            var av = TonkUi.icon(ak, V.rowAv, V.rowAv);
            av.setPosition(cx + V.rowAvDX, ry);
            node.addChild(av, 3);
            var ring = GinVegas.img('gv_ring_opp');
            ring.setScale(ring.getScale() * V.rowAv / 74);
            ring.setPosition(cx + V.rowAvDX, ry);
            node.addChild(ring, 4);
            GinVegas.igText(node, o.names[r.seat], V.rowSize, cx + V.nameDX, ry, { color: G.cream, ax: 0, z: 4 });
            GinVegas.igText(node, (o.fmt ? o.fmt(r.chips) : ('' + r.chips)) + ' PTS', V.rowSize, cx + V.ptsDX, ry,
                            { color: G.cream, ax: 1, z: 4 });
        }
        // xu
        if (o.gain > 0) {
            var g = GinVegas.igText(node, '+' + o.gain + ' COINS', V.coinSize, cx + V.coinTX, top + V.coinDY,
                                    { color: G.gold, shadowColor: cc.color(50, 26, 0), z: 4 });
            GinVegas.igPut(node, 'gv_ig_coinpile', cx + V.pileDX, top + V.coinDY + V.pileDY, 3);
            g.setScale(0.2);
            g.runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.4, 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.12, 1)));
        } else {
            GinVegas.igText(node, o.sub || 'BETTER LUCK NEXT TIME', V.subSize, cx + V.subDX, top + V.subDY,
                            { color: G.cream, shadowColor: cc.color(30, 16, 0), z: 4 });
            if (o.loss > 0) {
                GinVegas.igText(node, '-' + o.loss + ' COINS', V.lossSize, cx + V.lossDX, top + V.lossDY,
                                { color: G.red, shadowColor: cc.color(40, 6, 4), z: 4 });
            }
        }
        // nut
        var gone = false;
        var shut = function () { if (gone) return; gone = true; node.removeFromParent(true); };
        var alive = function () { if (gone) return false; try { return !!node.getParent(); } catch (e) { return false; } };
        var bts = o.buttons || [];
        var mk = function (b, k, x0) {
            var key = (b.skin === 'blue') ? 'gv_ui_btn_blue' : 'gv_ui_btn_green';
            var bt = GinVegas.igPill(node, key, b.label, V.btnW[k], V.btnH, function () {
                if (gone) return;
                if (b.stay) { if (b.cb) b.cb(bt, shut, alive); return; }
                shut();
                if (b.cb) b.cb();
            }, { size: V.btnSize, color: G.cream, shadowColor: cc.color(10, 30, 10), tx: V.btnTX[k], z: 5 });
            bt.setPosition(x0, p.y + V.btnDY);
            return bt;
        };
        for (i = 0; i < bts.length && i < 2; i++) {
            mk(bts[i], i, (bts.length === 1) ? cx : cx + V.btnDX[i]);
        }
        // X = LOBBY (nut cuoi cung - giu dung duong ra cua nut LOBBY)
        var last = bts[bts.length - 1];
        if (last) {
            var xb = GinVegas.igPill(node, 'gv_ui_close', '', V.closeD, V.closeD * 68 / 70, function () {
                if (gone) return;
                shut();
                if (last.cb) last.cb();
            }, { z: 6 });
            xb.setPosition(p.x + p.w + V.closeDX, top + V.closeDY);
        }
        return p;
    },

    /** Het xu (mockup g9_broke): bang ten OUT OF COINS, vi xu rong, dong can xu + meo, nut LOBBY xanh. */
    _tgBroke: function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        var self = this, G = GinTable.GV, V = G.broke;
        if (this._brokeOpen) return true;
        this._brokeOpen = true;
        CardProfile.flush();
        var p = GinVegas.igPopup(this, V.w, V.h, { dx: V.dx, dy: V.dy, frame: 'gv_ig_frame' });
        var node = p.node, cx = p.cx, top = p.y + p.h;
        var plq = this._gvPlaque('gv_ig_plaque_broke', TonkUi.IMG.gv_ig_plaque_broke.w * GinVegas.PX, 'OUT OF COINS',
                                 V.titleSize, G.gold, { tx: V.titleTX, ty: V.titleTY, shadowColor: cc.color(40, 20, 0) });
        plq.setPosition(cx, top + V.titleDY);
        node.addChild(plq, 4);
        GinVegas.igPut(node, 'gv_ig_purse', cx + V.purseDX, top + V.purseDY, 3);
        GinVegas.igText(node, 'You need ' + need + ' coins to keep playing.', V.lineSize, cx + V.lineDX, top + V.lineDY,
                        { color: G.cream, bold: true, shadowColor: cc.color(10, 24, 22), z: 4 });
        var tip = ('' + TgKit.brokeLine()).replace(/\.$/, '').toUpperCase();
        GinVegas.igText(node, 'TIP: ' + tip, V.tipSize, cx, top + V.tipDY,
                        { color: G.gold, bold: true, shadowColor: cc.color(30, 16, 0), z: 4 });
        var b = GinVegas.igPill(node, 'gv_ui_btn_blue', 'LOBBY', V.btnW, V.btnH, function () {
            node.removeFromParent(true);
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        }, { size: V.btnSize, color: G.cream, shadowColor: cc.color(6, 18, 50), z: 5 });
        b.setPosition(cx, p.y + V.btnDY);
        return true;
    },

    /** Hop hoi Vegas (mockup g9_leave) - than o GinVegas.askBox, sanh (_exitPopup) dung chung. */
    confirmBox: function (title, sub, onYes, onNo, subCol) {
        return GinVegas.askBox(this, title, sub, onYes, onNo, subCol);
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
GinTable.RACE_W     = 448;   // 02/11 (Vegas): be ngang bang ti so doi dau
GinTable.RACE_H     = 78;
GinTable.RACE_TRACK = 176;
GinTable.RACE_X0    = 35.6;  // thanh diem: tu |x0| (sat huy chuong) toi |x1| (sat so diem)
GinTable.RACE_X1    = 138.4;
/** 12450 -> "12,450" (vi tien Vegas). */
GinTable.commas = function (v) {
    var s = "" + v, neg = (s.charAt(0) === "-");
    if (neg) s = s.slice(1);
    if (!/^[0-9]+$/.test(s)) return (neg ? "-" : "") + s;
    var out = "";
    while (s.length > 3) { out = "," + s.slice(-3) + out; s = s.slice(0, -3); }
    return (neg ? "-" : "") + s + out;
};
/**
 * 02/11 (Vegas, mockup g9_*): vi tri / co chu cac man trong van, do tren mockup
 * (px mockup / 1,728 = diem thiet ke; y tinh tu duoi). x tinh tu giua man (W/2)
 * tru khi ghi khac; popup: dx/dy cua TAM khung so voi giua man, cac DY con tinh
 * tu MEP TREN khung (top), btnDY tinh tu MEP DUOI.
 */
GinTable.GV = {
    teal: cc.color(62, 214, 196), gold: cc.color(255, 206, 84), cream: cc.color(255, 246, 228),
    red: cc.color(244, 90, 76), green: cc.color(124, 232, 64), btnInk: cc.color(255, 246, 228),
    lineCol: cc.color(255, 245, 224), lineSh: cc.color(2, 20, 20), lineSize: 15, lineDY: -3.1, lineBigSize: 23, lineBigDY: -11.6,
    // noc / bai luot boc (g9_draw): khung + mui ten so voi tam la; huy hieu giay ghe minh
    glowDX: -1.3, glowDY: -5.2, frameDY: 1.5, arrDX: -2.7, arrDY: 83, pileDY: -7, pileLblDY: 3.5,   // mui ten nhun 0..-9 (TgKit._bob): tam nhun = mockup
    badgeDX: 25.2, badgeDY: 34.3, badgeSize: 18, badgeTY: 1, badgeFrom: 10,   // 05/11: huy hieu bo (thay bang so giua avatar)
    // 05/11 so giay GIUA avatar (luat chung game bai): co chu minh / bot, lech doc, do toi dia (0..255), mau loe + mau
    // dia nhoe giay cuoi, tag action tra mau. 09/11 (luat chung): mau vong + so = GinTable.ringCol(f) (ring: xanh la /
    // vang / do; f >= hold xanh tron, hold -> mid xanh -> vang, mid -> 0 vang -> do); so = mau vong nang `lift` ve trang.
    cd: { me: 30, opp: 24, ty: 1, dim: 150,
          ring: [cc.color(76, 214, 106), cc.color(255, 204, 38), cc.color(255, 64, 56)], hold: 0.45, mid: 0.2, lift: 0.22,
          hot: cc.color(255, 240, 236), flash: cc.color(128, 16, 16), tag: 0x5d1 },
    // so deadwood tren avatar (g9_score)
    ptsMe: 50, ptsOpp: 38, ptsMeDY: 0, ptsOppDY: 0,
    // 09/11 (anh: "vong quay chua ghep chuan voi avatar: phia tren de, phia duoi thua ... check cac game khac"): vanh vang
    // gv_ring_me (vong + bang YOU) co tam vanh NHIN THAY thap ~1 du so tam avatar / vong dem (do harness
    // gin-reskin-art/fit0911: fit duong tron lo + mep ngoai) -> vong dem tren de vanh, duoi lo. Dat anh vanh (+ chu YOU tren
    // bang cua anh) lech them ringMeOff / ringOppOff cho tam vanh = tam vong dem = tam avatar.
    // Anh vanh con hoi MEO DOC (fit elip: lo cao hon ngang 3,5 % / 2,3 %, mep ngoai 2,4 % / 1,7 %) -> vong dem tron de lo
    // vang ben hong 2,3 du nhung tren / duoi 0,8 du. Gian ngang anh vanh ringMeSX / ringOppSX cho vanh TRON: vien vang trong
    // vong dem deu ~1 du, mep ngoai vanh sat mep ngoai vong suot vong.
    ringMeOff: [0.05, 1.01], ringOppOff: [0.04, -0.16], ringMeSX: 1.03, ringOppSX: 1.02,
    // toast / PEEK (g9_peek)
    toastY: 211.8, toastSize: 29.5, toastTY: 0.5, toastPad: 80,
    fanStep: 18, fanR: 300, fanDY: 3, peekGlowDX: 0, peekGlowDY: -4.7,
    // START! + bang van (g9_start); tim nguoi (g9_finding)
    startRaysY: 288, startY: 266.8, startDX: 2.3, startS: 0.6, introY: 184, introTX: 0, introTY: 0.5, introSize: 32,
    introMinW: 200, introPad: 110,
    deckS: 0.92, deckY: 261.3, findDX: 118.9, findDY: -8.4,
    // YOU KNOCK (g9_knock)
    slamY: 302.7, slamDX: 2, slamTY: -1.5, slamSize: 56, slamPad: 80, slamPlateDY: 0,
    // 03/11 KNOCK dap ban (_tgSlam): roi tu cao `dropY` du, to `fromK`, nghieng `rot` do -> cham ban luc `drop` s,
    // go nhip hai luc `hit2` s, giu `hold` s. foot = day bang (bui / khoi bung tu day).
    knock: { drop: 0.22, hit2: 0.66, hold: 0.8, dropY: 40, fromK: 2.5, rot: 7, dim: 90, footK: 0.32,
             linesK: 2.2, dustW: 1.5, puffD: 120, puffK: 0.8, shockK: 3.2, starD: 230, flash: 110, shake: 8 },
    // gui bai (g9_layoff)
    // 03/11 khuya lan 2 (anh chup may): chu do san ho vien do sam nhu mockup (co thu theo cho trong truoc quat bot);
    // o goi y = 1 la (`slot`: khung net dut trong anh lay_slot2 - tam ax/ay, be w x h px); quang sang SAU la dang
    // chon (`selGlow`: loi sang dac trong anh lay_glow - tam ax/ay, be w x h px keo bang la); mui ten (`arrow`:
    // neo dau mui ax/ay, `ph` = cao anh px, cao `h` x cao la, dau cach mep tren o `tipGap` x cao la).
    // La le cua bot nhac `dwLift` khi cham diem.
    layLbY: 388.4, layLbDX: -1.5, layLbSize: 26, layLbCol: cc.color(250, 114, 110), layLbOut: cc.color(45, 4, 4),
    layLbOW: 1.2, layLbSh: cc.color(12, 2, 2), layLbShDY: 2.2, layLbGap: 16,
    slot: { ax: 0.5014, ay: 0.4997, w: 150, h: 211 },
    arrow: { ax: 0.4940, ay: 0.0272, ph: 138, h: 0.46, tipGap: 0.03, bob: 5 },
    // MAT LA that trong khung la Vegas 144x202 (cards.webp, alpha >= 128: x 4..139, y 2..195 tu tren; duoi la dai bong).
    face: { kw: 136 / 144, kh: 194 / 202, dy: 2 / 202 },
    selPad: 8, selGlow: { ax: 0.5029, ay: 0.5202, w: 150, h: 211 }, dwLift: 10,
    doneDX: 194.4, doneDY: 0.2,
    emoBtn: { d: 42, hit: 54, dx: 58, dy: 48 },
    // cham diem (g9_score) - so voi (W/2, midY)
    score: { panelDX: -0.9, panelDY: -4.6, l1DX: 0, l1DY: 43.4, l1Size: 49, l2DX: 0, l2DY: 2, l2Size: 35, gap: 14,
             l3DX: 0, l3DY: -44, l3Size: 56, bonusDX: -2, bonusDY: -109.7, bonusSize: 25.2,
             whyRoom: 30, whySize: 15, whyDY: 26, titlePad: 70 },
    // GIN! (g9_gin)
    emoSize: 62, emoDX: 10.8, emoDY: 0.8,
    winBurstK: 1.9, winBurstPopK: 2.5, winTwW: 300,
    ginT: { title: 0.12, slam: 0.26, ava: 1.0, line: 1.45, plate: 1.85, card: 2.3, gap: 0.13 },
    ginHold: 6.4, ginHoldBig: 7.0, ginBurstK: 1.7, ginBurstBigK: 2.1, ginHaloK: 1.5,
    ginDim: 150, ginTitleK: 1.108, ginTitleBigK: 0.85, ginTitleBigY: 398, ginTitleY: 377.3, ginTitleDX: 7.3,
    ginAvD: 92, ginAvDX: -1.2, ginAvY: 278.6, ginLineSize: 30.5, ginLineDX: 0, ginLineY: 213.6,
    ginStep: 0.82, ginGap: 12.6, ginCardS: 0.876, ginCardY: 131.9, ginPanelPad: 70, ginPanelDX: 0.5, ginPanelY: 131.4,
    endY: 300,
    // phao giay (lop ca man, tam tach g9_gin): tam so voi giua man
    confDX: -17.7, confY: 313.7,
    // ---- popup trong van: khung go gv_ig_frame. w/h = khung 9-slice (mep go thay duoc vao trong ~10 diem),
    // dx/dy = tam so voi giua man; cac ...DY con tinh tu MEP TREN khung, btnDY / x2DY / nextDY tu MEP DUOI.
    // bang ket van (g9_result)
    result: { w: 538.6, h: 350.2, dx: -0.15, dy: -14.05, x2Row: 70, titleDY: -31.95, titleTY: 0, titleSize: 51.5,
              titleWin: cc.color(196, 236, 70), titleLose: cc.color(244, 120, 96),
              ptsDX: 5, ptsDY: -96, ptsSize: 41.5, coinTX: 47, coinDY: -146.5, coinSize: 42.7,
              coinIconDX: -59.9, coinIconDY: -2.8, x2DX: -0.45, x2DY: 139.95, nextDX: -1.05, nextDY: 69.95,
              btnSize: 32.8, btnTX: 3.5, btnTY: 2 },
    x2CoinK: 0.8, x2CoinDX: -118.7, x2CoinDY: 0, x2VidK: 1, x2VidDX: 134.5, x2VidDY: 3.5, x2Size: 38, x2TX: 10.7, x2TY: 0.6,
    // bang ket tran (g9_win / g9_lose)
    win: { w: 524, h: 379, dx: -6.1, dy: -31.45, raysK: 1.25, raysDY: -6, bannerK: 0.8, bannerDX: 11.9, bannerDY: 10.5,
           crownDX: 5.5, crownDY: -48.65, headDX: 11.3, headDY: -68.95, headSize: 22.5, headCol: cc.color(255, 206, 84),
           lineX: [-134, 145.5], lineDY: -73.85,
           pillW: 175, pillDX: 6, pillTX: 21.7, pillTY: 3.2, pillSize: 25, champDY: -114.05, champAv: 54, champAvDX: -55.6,
           champAvDY: 3.2, ringDX: 0, ringDY: 0,
           rowKeys: ['gv_ig_row1', 'gv_ig_row2'], rowW: [436.7, 415], rowDX: [1.1, 1.7], rowDY: [-162.95, -215.65],
           medalDX: -159, medalDY: [2.3, -0.6], rowAv: 40, rowAvDX: -93.5, rowSize: 20, nameDX: -51.8, ptsDX: 180.2,
           coinTX: 59.3, coinDY: -263.95, coinSize: 35.8, pileDX: -109.1, pileDY: -1.2,
           subDX: 0, subDY: -263.95, subSize: 21.2, lossDX: 0, lossDY: -288.75, lossSize: 24.3,
           btnW: [217, 176], btnH: 53, btnSize: 24.4, btnTX: [1.5, 1.2], btnDX: [-92, 112.2], btnDY: 61.95,
           closeD: 37, closeDX: -43, closeDY: -29.55 },
    lose: { w: 596.8, h: 399.3, dx: -5, dy: -26.6, raysK: 1.0, raysDY: -40, bannerK: 1.005, bannerDX: 4.4, bannerDY: -25.5,
            crownDX: 4.9, crownDY: -62.85, headDX: 5.6, headDY: -87.65, headSize: 24, headCol: cc.color(250, 232, 168),
            lineX: null, lineDY: 0,
            pillW: 150, pillDX: 24.1, pillTX: 2.1, pillTY: 1, pillSize: 24, champDY: -127.05, champAv: 54, champAvDX: -61.2,
            champAvDY: 0, ringDX: 0, ringDY: 0,
            rowKeys: ['gv_ig_row2', 'gv_ig_row2'], rowW: [480, 480], rowDX: [-0.8, -0.8], rowDY: [-176.75, -225.65],
            medalDX: -190.1, medalDY: [1.7, -1.5], rowAv: 40, rowAvDX: -128.1, rowSize: 22, nameDX: -89.5, ptsDX: 218.2,
            coinTX: 0, coinDY: -263.35, coinSize: 34.9, pileDX: -115.1, pileDY: -1.2,
            subDX: 2.9, subDY: -263.35, subSize: 21.2, lossDX: 5.5, lossDY: -288.75, lossSize: 24.3,
            btnW: [224, 214], btnH: 56, btnSize: 27.5, btnTX: [0, 7], btnDX: [-113.9, 121.8], btnDY: 67.65,
            closeD: 42, closeDX: -46.8, closeDY: -25.95 },
    // het xu (g9_broke)
    broke: { w: 566.6, h: 326, dx: -0.4, dy: -5.95, titleDY: -16.15, titleTX: 1.5, titleTY: -3.7, titleSize: 41.4,
             purseDX: 4.4, purseDY: -116.55, lineDX: -2, lineDY: -181.05, lineSize: 23.2, tipDY: -213.75, tipSize: 15.3,
             btnW: 235, btnH: 53, btnSize: 32, btnDY: 67.95 },
    // hop roi ban (g9_leave)
    leave: { w: 480.5, h: 291.8, h2: 236, dx: -0.15, dy: -4.15, titleDX: -0.75, titleDY: -18.75, titleTX: 5.2, titleTY: 0.8,
             titleSize: 33.7, closeD: 38.5, closeDX: -40.9, closeDY: -25.75, doorDX: -3.05, doorDY: -100.65,
             l1DX: 0.95, l1DY: -151.65, l1Size: 19.7, l2DX: -1.35, l2DY: -179.65, l2DY2: -100, l2Size: 22.1,
             btnW: 174, btnH: 48.6, btnSize: [27, 25], btnDX: 91.65, btnDX2: 95.85, btnDY: 65.35, btnDY2: 65.35 }
};

/**
 * 09/11 (anh, LUAT CHUNG game bai: "giu mau xanh den hon nua thoi gian roi moi bat dau doi mau"): mau vong dem nguoc theo
 * phan thoi gian CON lai f (1 -> 0) - f >= GV.cd.hold (55 % thoi gian dau) xanh la tron, roi noi suy lien tuc xanh -> vang
 * (toi GV.cd.mid) -> do (f = 0). Cung cong thuc Poker / Tonk (LUAT_AGENT_0911).
 */
// 09/11 (phien chinh: crash Spades = rac JS MOI KHUNG tren SpiderMonkey arm64): _clockDraw chay MOI KHUNG -> ringCol / numCol
// ghi vao object DUNG SAN (setColor JSB chep gia tri nen dung lai duoc), khong cc.color moi moi khung. Khong sua GV.cd.ring[i];
// ai can GIU mau qua khung sau thi tu chep (vd `_gvCount` chep vao cd.col rieng tung ghe).
GinTable._RC = cc.color(255, 255, 255);
GinTable._NC = cc.color(255, 255, 255);
GinTable.ringCol = function (f) {
    var C = GinTable.GV.cd, R = C.ring, o = GinTable._RC;
    if (f >= C.hold) return R[0];
    var a, b, u;
    if (f >= C.mid) { a = R[1]; b = R[0]; u = (f - C.mid) / (C.hold - C.mid); }
    else { a = R[2]; b = R[1]; u = Math.max(0, f) / C.mid; }
    o.r = Math.round(a.r + (b.r - a.r) * u);
    o.g = Math.round(a.g + (b.g - a.g) * u);
    o.b = Math.round(a.b + (b.b - a.b) * u);
    o.a = 255;
    return o;
};
/** Mau so giua avatar = mau vong nang GV.cd.lift ve trang (do / vang dam doc ro tren dia toi), cung sac. */
GinTable.numCol = function (col) {
    var k = GinTable.GV.cd.lift, o = GinTable._NC;
    o.r = Math.round(col.r + (255 - col.r) * k);
    o.g = Math.round(col.g + (255 - col.g) * k);
    o.b = Math.round(col.b + (255 - col.b) * k);
    o.a = 255;
    return o;
};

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
// 02/11 (Vegas, anh duyet mockup g9_layoff): bo da ha nho lai (0,86 -> 0,70) va xoe
// rong hon (buoc 0,42 -> 0,80 be ngang la, khe hai bo 26 -> 34) - doc ro tung la.
GinTable.LAY_S      = 0.70;    // ti le la khi da ha
GinTable.LAY_STEP   = 0.80;    // buoc la TRONG mot bo (theo be ngang la)
GinTable.LAY_GAP    = 34;      // khoang giua hai bo
GinTable.LAY_Y_ME   = 205;
GinTable.LAY_Y_OPP  = 296.5;   // 02/11 (Vegas, mockup g9_layoff): 300 -> 296,5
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
