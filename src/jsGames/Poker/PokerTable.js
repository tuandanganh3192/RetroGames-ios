/**
 * Poker - PokerTable.js - BAN CHOI Texas Hold'em, vo Tongits Go (anh chot
 * 14/09: bo cuc + thao tac giong Tongits).
 *
 * Bo cuc: minh goc duoi trai (avatar + dong ho + stack), 2 la tay to o giua
 * day, ten bai hien tai ngay duoi; bot o TRAI / TREN / PHAI (2 nguoi: TREN;
 * 3 nguoi: TRAI / PHAI), moi bot 2 la up canh avatar, stack duoi ten, tien
 * dat vong nay bay ra phia ban. Giua ban: 5 o la chung, POT phia tren, dong
 * luot phia duoi. Hang nut FOLD / CHECK-CALL / RAISE tren tay bai; bam RAISE
 * mo hang cuoc MIN / 1/2 POT / POT / ALL IN. PEEK (video) o cot phai.
 *
 * File nay chi VE PokerState va DUA nuoc di vao no. Luat o State/Bot (sim).
 */

/**
 * 04/11 (reskin CHAMPIONSHIP FINAL TABLE): `PokerFinal.table` (PokerFinalTable.js + PokerFinalShow.js) GHI DE ham
 * cung ten o day; ban goc giu lai duoi ten `_pt<ten>` (vd `_pt_build`) cho ban Final goi ve khi chi them mot buoc.
 */
var PokerTable = CardTable.extend(TgKit.mix((function (o) {
    var mix = (typeof PokerFinal !== 'undefined' && PokerFinal.table) ? PokerFinal.table : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_pt' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    ctor: function (scene, opts) {
        this._super({
            portrait: false,
            title: 'POKER',
            font: TonkUi.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });
        this._tgSkin();
        this.rulesText = PokerTable.RULES;
        this.rulesPages = PokerTable.RULES_PAGES;

        this.scene = scene;
        opts = opts || {};
        this.rules = opts.rules || PokerDefs.RULES;
        this.levelIdx = (opts.level === undefined) ? CardProfile.autoLevel('poker') : opts.level;
        this.level = CardBot.levelName(this.levelIdx);
        this.n = this.rules.players | 0;
        if (this.n < 2) this.n = 2;
        if (this.n > 4) this.n = 4;
        this.bb = this.rules.bigBlind | 0;
        this.buyIn = this.rules.buyIn | 0;
        this.seed = (Date.now() & 0x7fffffff) | 1;

        this.state = null;
        this.bots = [];
        this.names = ['YOU'];
        this.avKeys = ['avatar_me'];
        this.net = [];
        this.handInMatch = 0;

        this.sp = {};            // id -> CardSprite (2 la minh + la chung)
        this.oppSp = [];         // oppSp[ghe] = [2 CardSprite up]
        this.peekSeat = -1;
        this.busy = true;
        this._raiseOpen = false;

        this._build();
        this._tgInit(PokerDefs, 'poker');
        this._newMatch();
    },

    /* ===================================================================== *
     * 1. KHUNG TINH
     * ===================================================================== */

    _build: function () {
        var self = this, i;

        this._seat = [];
        for (i = 0; i < this.n; i++) {
            // 15/09 (anh soi): bang ten va bang tien can THANG TRUC avatar - dong
            // bo voi Tongits / Tonk / Gin.
            this._seat.push(TgKit.seat(this, { me: (i === 0), font: TonkUi.FONT, count: false, align: 'avatar' }));
            this._seat[i].show(true);
        }
        this._seat[0].setName('YOU', TgKit.seatColor(0));

        // Tien dat vong nay cua moi ghe: dong xu + so.
        this._betLb = [];
        for (i = 0; i < this.n; i++) {
            var node = new cc.Node();
            // 16/09 (anh soi): xu nam tren ban be qua - to gap doi (18 -> 36,
            // chu 14 -> 24), cho nhin la biet ai dang dat bao nhieu.
            // 29/09 (anh chot huong 1): xu tren ban NHO lai (36 -> 24, chu 24 ->
            // 16) - so tien vong nay chi la phu, POT moi la cai can noi bat; so
            // cua tung nguoi da co trong vien trang thai canh avatar.
            var ic = TonkUi.icon('coin_icon', 24, 24);
            ic.setPosition(-6, 0);
            node.addChild(ic, 0);
            var lb = TonkUi.text('', 16, { color: PokerTable.POT_COL, ax: 0 });
            lb.setPosition(10, 0);
            node.addChild(lb, 1);
            node.lb = lb;
            node.setVisible(false);
            this.addChild(node, PokerTable.Z_LABEL);
            this._betLb.push(node);
        }

        // 15/09 (anh chot): NAM O la chung = o DEN MO (card_white nhuom den), thay
        // o trang cu, va chi hien SAU khi chia xong. Dung o _layout vi kich thuoc
        // doi theo banner.
        this._slots = [];
        this._slotsOn = false;
        // Chong bai (noc) co VIEN VANG giua ban: bai chia ra tu day (_tgDealFx tu
        // nhat `_stockSp` de no no ra truoc khi chia).
        this._stockGlow = new cc.DrawNode();
        this.addChild(this._stockGlow, PokerTable.Z_CARD - 2);
        this._stockSp = new CardSprite(-1, false);
        this.addChild(this._stockSp, PokerTable.Z_CARD - 1);
        this._stockSp.setVisible(false);
        this._stockGlow.setVisible(false);

        this._lb = {};
        this._lb.match = this._text('', 14, 0, PokerDefs.C.ink2);
        this._lb.blind = this._text('', 14, 0, PokerDefs.C.ink2);
        // 16/09 (anh chot): POT co KHUNG - bang toi lot duoi, dong xu vang to
        // chim phia sau, chu vang de len tren. `_potNode` chi la vo; so tien van
        // la `_lb.pot` de moi cho cu khong phai sua.
        // 17/09 (anh soi lan 2): "tu lobby vao dau van den luc start van thay slot
        // POT". `_layout` chay trong ctor va goi `_potDraw` - luc do `_potOn` con
        // undefined nen o POT hien ngay. Dat co TAT tu day: chi `_potShow(true)`
        // o cuoi hoat canh chia moi bat len.
        this._potOn = false;
        this._potNode = new cc.Node();
        this.addChild(this._potNode, PokerTable.Z_LABEL - 1);
        // 16/09 (anh soi lan hai): bo dong xu chim phia sau - no thua ra
        // duoi bang nen, nhin nhu loi. Chi con MOT dong xu, dat NGAY SAU con
        // so: "POT: 1200 (xu)". Ca cum chu + xu can giua bang (xem `_potDraw`).
        var potPl = TonkUi.slice('plate', 168, 38);
        this._potNode.addChild(potPl, 0);
        this._potIc = TonkUi.icon('coin_icon', 26, 26);
        this._potNode.addChild(this._potIc, 1);
        this._potShown = 0;
        this._lb.pot = this._text('', 20, 0.5, PokerDefs.C.gold);
        // 16/09 (anh soi): vang PokerDefs.C.gold (255,214,0) tren bang toi nhin
        // van tram; keo len vang SANG.
        this._lb.pot.setColor(PokerTable.POT_COL);
        // 28/09 (anh soi "chu POT mau toi, khong biet do mau hay duoi slot nen"):
        // duoi slot nen that - `_text` gan nhan o z 5 ma `_potNode` (bang nen)
        // nam o Z_LABEL - 1 = 59, nen chu vang bi bang toi mo phu len tu 16/09.
        // Keo nhan len tren bang.
        this._lb.pot.setLocalZOrder(PokerTable.Z_LABEL);
        // 28/09 (anh chot): ten bo canh hai la tay VIEN DEN nhu dong huong dan
        // duoi ban (`_tgOutlineText`), va chi hien SAU khi chia xong (`_myHandOn`,
        // bat o cuoi `_tgDealFx` trong `_startHand`).
        this._lb.myHand = this._tgOutlineText('', 15, 0, PokerDefs.C.gold);
        this._lb.myHand.setVisible(false);
        this._myHandOn = false;

        this._btns = {};
        this._btns.fold = TgKit.button(this, 'FOLD', 124, 42, function () { self._onFold(); }, null, { skin: 'purple' });
        this._btns.call = TgKit.button(this, 'CHECK', 124, 42, function () { self._onCall(); }, null, { skin: 'green' });
        this._btns.raise = TgKit.button(this, 'RAISE', 124, 42, function () { self._onRaise(); }, null, { skin: 'orange' });
        this._btns.peek = TgKit.button(this, 'PEEK', 112, 40, function () { self._onPeek(); }, null,
                                       { skin: 'blue', icon: 'icon_eye', ad: CardProfile.booster('hint') <= 0, size: 16 });
        // Hang cuoc (an cho toi khi bam RAISE). 15/09 (anh chot): bung ra NGAY
        // BEN PHAI nut RAISE, tren mot slot den mo de doc duoc tren nen ban.
        this._raiseRow = new cc.Node();
        this.addChild(this._raiseRow, PokerTable.Z_LABEL + 2);
        var rbw = PokerTable.RAISE_W, rbh = PokerTable.RAISE_H, rgap = PokerTable.RAISE_GAP;
        var padW = rbw + 16, padH = 4 * rgap + 10;
        var pad = new cc.DrawNode();
        CardTable.roundRect(pad, -padW / 2, -padH / 2, padW, padH, 10,
                            cc.color(0, 0, 0, 150), cc.color(255, 226, 92, 120));
        this._raiseRow.addChild(pad, 0);
        this._raiseBtns = [];
        var labels = ['MIN', '1/2 POT', 'POT', 'ALL IN'];
        for (i = 0; i < 4; i++) {
            (function (k) {
                var b = TgKit.button(self, labels[k], rbw, rbh, function () { self._onRaisePick(k); }, self._raiseRow,
                                     { skin: 'yellow', size: 14, shadow: false,
                                       textColor: cc.color(72, 40, 0) });
                // Xep tu tren xuong, CAN GIUA theo tam nut RAISE.
                b.setPosition(0, (1.5 - k) * rgap);
                b.setLocalZOrder(1);
                self._raiseBtns.push(b);
            })(i);
        }
        this._raiseRow.setVisible(false);

        this._clockBuild();
        this._layout(0);
    },

    _layout: function (topPad) {
        this.topPad = topPad || 0;
        if (this._hud) this._hud.setPositionY(-this.topPad);
        if (this._tgClose) this._tgClose.setPosition(28, this.H - 26);   // 14/09: nut menu o goc, khong tut theo banner

        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        var cx = W / 2, i;
        var B = PokerTable.SQUEEZE_Y;
        var avail = H - B;
        var s = (avail - this.topPad) / avail;
        if (s > 1) s = 1;
        if (s < 0.70) s = 0.70;
        this.us = s;
        function Y(y0) { return B + (y0 - B) * s; }

        this.handY = 58;
        this.handS = 0.98;
        this.btnY = 150;          // 15/09: bang cac game khac (Tongits / Tonk / Gin)

        // 16/09 (anh chot): Poker khong ha bai nhu Tongits nen khoang giua ban
        // trong, cum POT + 5 la chung + dong huong dan day THAP XUONG cho can.
        // 17/09 (anh chot): ha THEM 14 diem nua, va o POT giu nguyen do cao cu
        // (`+ 14` o duoi) nen khe giua POT va day la chung rong ra dung 14.
        this.midY = Y(258);
        this.midS = 0.72 * s;
        var cw = CardSprite.W * this.midS, ch = CardSprite.H * this.midS;
        this.boardStep = cw + 8;
        this.boardX0 = cx - 2 * this.boardStep;
        // O la chung: den mo, bo goc, dung kich thuoc la bai (dung lai moi lan bo
        // tri vi kich thuoc doi theo `midS`).
        for (i = 0; i < 5; i++) {
            if (this._slots[i]) this._slots[i].removeFromParent(true);
            // 29/09 (anh soi anh chup "5 slot nen khong khop 5 la"): TU VE, dung
            // hinh than la (`CardSprite.setHint`: khung (2,3) W-4 x H-4, goc 6)
            // theo ty le `midS` - la lat ra la nam khit trong o. Ve MOT lan o
            // `_layout`, khong ve lai moi khung.
            var sl = new cc.DrawNode();
            var sk = this.midS, sw = (CardSprite.W - 4) * sk, sh = (CardSprite.H - 4) * sk;
            CardTable.roundRect(sl, -sw / 2, -sh / 2, sw, sh, 6 * sk,
                                cc.color(10, 16, 26, 125), cc.color(255, 255, 255, 34), 1);
            sl.setPosition(this.boardX0 + i * this.boardStep, this.midY);
            sl.setVisible(!!this._slotsOn);
            this.addChild(sl, PokerTable.Z_CARD - 1);
            this._slots[i] = sl;
        }
        // Chong bai giua ban + vien vang khop la.
        this._stockSp.setScale(this.midS);
        this._stockSp.setPosition(cx, this.midY);
        this._stockGlow.clear();
        CardTable.roundRect(this._stockGlow, cx - cw / 2 - 3, this.midY - ch / 2 - 3, cw + 6, ch + 6, 6,
                            cc.color(0, 0, 0, 0), cc.color(255, 226, 92, 255));
        this.lineY = this.midY - ch / 2 - 22;
        this.toastY = this.lineY;   // 29/09: khong dung nua - `_toast` ghi vao dong huong dan (xem duoi)
        this._potCX = cx;
        // 16/09 (anh soi): ve NGAY mot lan de dau ban da co "POT: 0 (xu)" -
        // truoc day `_lb.pot` con rong nen chi thay moi dong xu nam giua.
        this._potDraw(this._potShown | 0);
        var potY = this.midY + ch / 2 + 36;
        this._lb.pot.setPosition(cx, potY);
        this._potNode.setPosition(cx, potY);

        this.oppS = 0.50;
        this.seatY = Y(384);   // 16/09: 404 -> 384, ten bot trai khong con de len nut MENU
        // 19/09 (anh: "voi game ngang co 4 user, bot tren cung slot ten hoi
        // cham tran, keo khu avatar xuong thap them 1 ti"). Bang ten ghe bot
        // nam o `y + 46*s` va cao 18, tuc dinh bang o `y + 55`: voi y = 446 thi
        // dinh o 501, ma khung chi cao 500. 446 -> 432 cho ho 13 diem.
        this.topY = Y(432);
        // 15/09 (anh soi): ghe bot dat vao trong DUNG BANG TONGITS (100 / W-100) -
        // de 78 thi tam avatar roi ve x=31, bang ten va bang tien bi cat mep man.
        // Ghe TREN: tam avatar dung giua ban.
        var spots;
        var topX = cx + 47;
        if (this.n === 4) spots = [[100, this.seatY, 1], [topX, this.topY, 1], [W - 100, this.seatY, -1]];
        else if (this.n === 3) spots = [[100, this.seatY, 1], [W - 100, this.seatY, -1]];
        else spots = [[topX, this.topY, 1]];
        for (i = 1; i < this.n; i++) {
            this._seat[i].place(spots[i - 1][0], spots[i - 1][1], spots[i - 1][2], s);
            var sv = this._seat[i];
            // Tien dat cua bot tren ban.
            // 28/09 (anh soi): "tim vi tri xa hon de co khoang cach bay tu o coin
            // khu avatar ra ban". Cu: ghe bien o 42% duong avatar -> tam ban va
            // gan nhu NGANG TAM bang coin (bay ~145 diem nam ngang, nhin nhu dat
            // canh bang); ghe tren o (cx + 70, ay - 62) - cach bang coin co ~70.
            // Nay: ghe bien NGANG HANG voi o POT (y = potY), dong xu cach tam ban
            // 180 diem (bang POT rong 168 -> ho ~50 moi ben), bay ~180 diem cheo
            // xuong; ghe tren dat sang PHAI hai la up cua no (cx + 150, ay - 30),
            // bay ~150 diem sang ngang. Nhan neo trai (`ax: 0`, xu o x - 10) nen
            // ghe phai chi doi xung o DONG XU, chu keo ve phia avatar (het ~660,
            // la up ghe phai tu 654 nhung o y 359+, bang coin ghe phai tu 696).
            // 29/09 (anh chot huong 1): mot quy tac cho ca ba ghe - xu nam tren
            // DUONG THANG bang coin -> POT, o 45% quang duong (ghe bien); ghe tren
            // thi duong do qua ngan (bang coin 386, POT 330) nen lech sang phai,
            // giua POT va hai la up cua no.
            var bx, by;
            var px0 = sv.chipPlate.getPositionX(), py0 = sv.chipPlate.getPositionY();
            if (i === 2 && this.n === 4 || (this.n === 2 && i === 1)) {
                bx = cx + 116; by = potY + 42;
                this._topSeat = i;    // 16/09: nhan trang thai cua ghe nay nam BEN TRAI avatar
            } else {
                bx = px0 + (cx - px0) * 0.45; by = py0 + (potY - py0) * 0.45;
                if (sv.dir < 0) bx -= 44;   // nhan neo trai: keo ve de dong xu doi xung
            }
            this._betLb[i].setPosition(bx, by);
        }
        this._seat[0].placeMe(50, 82);   // 16/09: 58 -> 50, chua cho nut emoji khong de vao tay bai
        this._betLb[0].setPosition(150, this.handY + 88);
        // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
        this._tgCoinTopRight();
        // 21/09 (anh chot): hai dong vao BANG THONG TIN nen den (TgKit._tgInfoLeft)
        // nhu Spades. Hai nhan cu an di.
        this._lb.match.setVisible(false);
        this._lb.blind.setVisible(false);
        this._infoX = 10;
        this._infoTop = Y(262);
        this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);
        // Ten bai: ben PHAI hai la tay (tren la nut bam, de o do bi che - soi 14/09).
        this._lb.myHand.setPosition(cx + CardSprite.W * this.handS * 0.81 + 14, this.handY);
        this._seat[0].dealer.setPosition(58 + 40, 82 + 40);

        var bw = 124, gap = 12;
        var rowW = 3 * bw + 2 * gap;
        var x0 = cx - rowW / 2 + bw / 2;
        this._btns.fold.setPosition(x0, this.btnY);
        this._btns.call.setPosition(x0 + (bw + gap), this.btnY);
        this._btns.raise.setPosition(x0 + 2 * (bw + gap), this.btnY);
        // 15/09 (anh chot lan 2): cot RAISE nam NGAY CANH nut RAISE, can giua
        // theo tam nut; kep trong man neu may hep.
        var rx = x0 + 2 * (bw + gap) + bw / 2 + 10 + PokerTable.RAISE_W / 2;
        rx = Math.min(rx, W - PokerTable.RAISE_W / 2 - 14);
        this._raiseRow.setPosition(rx, this.btnY);
        // 15/09 (anh soi lan 2): PEEK len cao bang Tongits de cot RAISE ben duoi
        // khong cham vao no.
        // 17/09 (anh chot): ha PEEK xuong cho xa avatar ghe phai (tam o Y(384)).
        this._btns.peek.setPosition(W - 62, Y(238));

        if (this.state) this._syncAll(0);
    },

    onBannerHeight: function (h) { this._layout(h || 0); },
    onEnter: function () { this._super(); this.scheduleUpdate(); },
    onExit: function () { this.detachBanner(); this._clockStop(); this._super(); },
    canLeaveFreely: function () { return !this.state || this.state.isHandOver(); },

    /**
     * Bo cuoc giua van Poker = so chip DA DAT vao pot van nay, khong hon.
     *
     * Bay game kia dung mot con so co dinh vi chung khong co khai niem "da dat
     * bao nhieu". Poker thi co: `start` la stack dau van, `stacks` la stack bay
     * gio - hieu cua chung chinh la tien da roi khoi tay minh. Roi ban = up bai
     * xuong, va up bai thi mat dung khoan da dat, khong phai mot muc phat tu
     * nghi ra. Fold truoc flop chi mat mu - dung nhu ngoai doi.
     */
    _tgHandRisk: function () {
        var st = this.state;
        if (!st || !st.start || !st.stacks) return 0;
        return Math.max(0, (st.start[0] | 0) - (st.stacks[0] | 0));
    },

    /**
     * 03/10 (play test vong 5, anh chot): gia bo cuoc cua Poker DOI theo van
     * (`_tgHandRisk` = chip da dat van nay), ma hop LEAVE GAME? ghi gia LUC MO.
     * Da FOLD roi de hop do thi bot danh het van va van moi chia NGAY DUOI hop
     * (gap that tren may). Van cu tinh tien xong roi, nen bam YES luc do la tra
     * them tien mu cua van MOI: hop mo luc chua dat gi ghi 'YOUR PROGRESS WILL BE
     * LOST', van moi minh ngoi o mu -> mat tien mu ma hop khong he bao.
     *
     * Nen: luc bam YES, so se tru that KHAC so tren hop (va lon hon 0) thi chua
     * tru gi, hoi lai voi so moi - dung luat 20/09 "so tren hop la so se tru
     * that". Bang so da ghi thi roi luon; 0 (van xong / van moi khong o mu) thi
     * roi mien phi nhu cu. Bay game kia gia co dinh (muc cuoc / don vi x hang so)
     * nen dung thang `CardTable.askLeave`.
     */
    askLeave: function () {
        if (this._leaving || this.canLeaveFreely() ||
            (typeof CardShop !== 'undefined' && CardShop.isOpen())) {
            CardTable.prototype.askLeave.call(this);   // cua hang / roi tu do: nhu cu
            return;
        }
        var self = this, said = this._leavePrice();
        this.confirmBox('LEAVE GAME?', this.leaveWarning(), function () {
            var now = self._leavePrice();
            if (now > 0 && now !== said) { self.askLeave(); return; }
            self.doLeave();
        }, null, this.leaveWarnCol());
    },

    /** So coin `doLeave` se tru NEU roi ban ngay bay gio - cung cac cua chan cua `_tgForfeit`. */
    _leavePrice: function () {
        if (this.canLeaveFreely() || this._tgPaidForfeit) return 0;
        return Math.max(0, Math.min(this._tgHandRisk() | 0, CardProfile.coins()));
    },
    update: function (dt) { this._clockTick(dt); },

    /** Het gio: check neu mien phi, khong thi fold. */
    _autoPlay: function () {
        if (this.busy || !this.state || this.state.isHandOver() || this.state.actor !== 0) return;
        var L = this.state.legal(0);
        if (!L) return;
        this._toast('TIME UP');
        this._apply(L.check ? { t: 'CHECK' } : { t: 'FOLD' }, 0);
    },

    /* ===================================================================== *
     * 2. TRAN / VAN
     * ===================================================================== */

    _tgDealMap: function () {
        var out = [];
        for (var s = 0; s < this.n; s++) out.push([2 * s, 2 * s + 1]);
        return out;
    },

    _newMatch: function () {
        var self = this, i;
        this.state = new PokerState(this.seed, this.rules);
        var pers = CardBot.pickPersonas(this.n - 1, this.seed);
        this.bots = [null];
        for (i = 1; i < this.n; i++) this.bots.push(new PokerBot(this.level, this.seed ^ (0x5eed * i), pers[i - 1]));
        this.net = [];
        for (i = 0; i < this.n; i++) this.net.push(0);
        this.handInMatch = 0;
        this.edgeLeft = 1;

        var first = !this._tgIds;
        var id = TgKit.rejoinIdentities(this._tgIds, this.seed, this.n);
        this._tgIds = id;
        this.names = id.names;
        this.avKeys = id.avKeys;
        TonkUi.setAvatars(id.avKeys);
        for (i = 1; i < this.n; i++) {
            this._seat[i].setAvatar(id.avKeys[i]);
            this._seat[i].setName(this.names[i], TgKit.seatColor(i));
        }
        this._syncSeats();
        this._tgMatchmake(first ? TgKit.pickJoiners(this.n) : id.changed, function () { self._startHand(); });
    },

    /**
     * 20/09 (anh soi Tonk, loi chung ca nhom): don SACH ban bai. Khoi nay von
     * nam trong `_startHand`, ma `_newMatch` chay `_tgMatchmake` ("dang tim
     * nguoi") TRUOC do - nen chu FINDING PLAYERS de len bai cua tran cu.
     * `TgKit._tgMatchmake` tu goi ham nay o dau. Idempotent.
     */
    _tgWipeBoard: function () {
        var k, i;
        for (k in this.sp) if (this.sp[k] && this.sp[k].getParent()) this.sp[k].removeFromParent(true);
        this.sp = {};
        for (i = 0; i < this.oppSp.length; i++) {
            for (k = 0; k < this.oppSp[i].length; k++) if (this.oppSp[i][k].getParent()) this.oppSp[i][k].removeFromParent(true);
        }
        this.oppSp = [];
        for (i = 0; i < this.n; i++) this.oppSp.push([]);
        this.peekSeat = -1;
        this._resultOpen = false;
        this._revealed = {};       // 15/09: cuoi van ngua bai TUNG NGUOI, ghe nao da lat moi ngua
        this._showSeat = null;     // 17/09: ghe dang duoc to mau bo cuoi van
        this._clearActTags(true);   // 29/09: ke ca vien FOLD
        // 28/09 (anh soi "het hand sang hand moi, text bo va coin tren ban khong
        // bi clear"): don luon ten bo cua minh, tien dat tren ban va o POT - ba
        // thu nay khong phai sprite bai nen vong xoa o tren khong dung toi, chung
        // nam qua ca man "HAND x OF y" lan hoat canh chia cua van sau.
        if (this._lb && this._lb.myHand) this._lb.myHand.setVisible(false);
        this._myHandOn = false;
        for (i = 0; i < this._betLb.length; i++) this._betLb[i].setVisible(false);
        this._potShow(false);
    },

    _startHand: function () {
        var self = this, k, i, st = this.state;
        // Stack: minh = vi (toi da buy-in); bot nap lai khi can.
        st.stacks[0] = Math.min(CardProfile.coins(), this.buyIn);
        for (i = 1; i < this.n; i++) {
            if (st.stacks[i] < this.bb * PokerDefs.REBUY_BELOW) st.stacks[i] = this.buyIn;
        }
        this._tgRigHook(this._tgDealMap());
        st.newHand();
        this.handInMatch++;
        cc.log('POKER: van ' + st.handNo + ' dealer=' + st.dealer + ' actor=' + st.actor + ' tay0=' + st.hole[0].join(',') +
               ' board=' + st.board.join(','));
        this._tgWipeBoard();
        // 28/09 (anh soi "dang chia bai da thay 'X TO ACT'"): dong duoi ban chi
        // noi dung viec dang dien ra - `_syncInfo` doc hai co nay (DEALING... /
        // POSTING BLINDS...) cho toi khi dat mu xong moi doc `st.actor`.
        this._dealing = true;
        this._blinding = false;
        this._streetShown = 0;     // 28/09: hang ROUND cua bang thong tin - van moi = PREFLOP
        this._setTurnLine('', '');
        // 28/09 (anh soi "dau van thay 2 chong small / big tren ban roi bien mat,
        // sau do moi thay vut xuong"): `newHand()` da dat mu san trong `bets`, ma
        // cong `_betGate` de null toi tan `_blindSteps` nen `_syncAll(0)` truoc
        // khi chia bat ca hai bang tien len. Dong cong ngay tu day - `_blindSteps`
        // mo tung ghe khi xu cham ban.
        this._betGate = {};
        this._betHid = {};         // 28/09: ghe dang co xu BAY, bang tien chua hien (xem `_apply`)
        this._betsSwept = false;   // 28/09: xem `_sweepBets`
        // 29/09 (anh chot): ghe fold KHONG mo ngay - het vong cuoc moi mo ca cum
        // (avatar, hai la, vien FOLD) mot the. `_foldDim[ghe]` bat o `_apply`
        // luc sang vong; moi cho doc `st.folded` de mo deu doi sang doc cai nay.
        this._foldDim = {};
        this._betShow = null;      // 28/09: tien DANG NAM tren ban sau khi het vong (xem `_apply`)
        this._raiseOpen = false;
        this._raiseRow.setVisible(false);
        if (this._btns && this._btns.peek) this._btns.peek.setVisible(!!this._handLive);
        this._clockStop();
        this._clkKey = '';

        this.busy = true;
        var txt = 'HAND ' + this.handInMatch + ' OF ' + PokerDefs.HANDS_PER_MATCH;
        this._tgHandLbl.setVisible(false);
        this._tgHandLive(false);   // 15/09: an day nut cho toi khi chia xong
        // 28/09 (anh soi "text HAND x OF y hien ra la chong bai da hien"): o day
        // chi CAT nam o den mo cua van truoc; chong bai vien vang chi no ra
        // trong callback duoi - sau khi chu bay ve bang, dung luc vao chia.
        for (i = 0; i < 5; i++) if (this._slots[i]) this._slots[i].setVisible(false);
        this._slotsOn = false;
        this._stockSp.stopAllActions();
        this._stockSp.setVisible(false);
        this._stockGlow.setVisible(false);
        this._tgHandIntro(txt, function () {
            if (!self.getParent()) return;
            self._syncAll(0);
            self._tgHandLbl.setVisible(true);
            self._tgPopIn(self._tgHandLbl);
            self._showDeck(true);      // 15/09: chong bai vien vang giua ban, chia tu day
            self._tgDealFx(function () {
                self._tgHandLive(true);   // 15/09: chia xong moi hien day nut
                self._showDeck(false);    // chia xong: cat chong bai, hien 5 o den mo
                self._potShow(true);
                // 28/09 (anh soi "text bo canh hai la hien som, chua chia da
                // hien"): `_syncAll(0)` truoc khi chia da dat chu nhung nhan con
                // an - chia xong moi bat, noi len mot cai.
                self._myHandOn = true;
                self._lb.myHand.setVisible(true);
                self._tgPopIn(self._lb.myHand);
                self._blinding = true;
                self._syncInfo();          // 28/09: dong duoi ban -> POSTING BLINDS...
                self._blindSteps(function () {
                    self._dealing = false;
                    self._blinding = false;
                    self._step();
                });
            });
        });
    },

    _step: function () {
        var st = this.state;
        if (!st) return;
        if (st.isHandOver()) {
            this._clockStop();
            this._clkKey = '';
            this.busy = true;
            this._syncAll(PokerTable.FLY);
            this._endHand();
            return;
        }
        var key = st.actor + ':' + st.history.length + ':' + st.street;
        if (key !== this._clkKey) {
            this._clkKey = key;
            this._clockStart(st.actor, PokerDefs.USER_SEC);
        }
        if (st.actor !== 0) {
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
        var self = this, st = this.state, seat = st.actor;
        var d;
        try { d = this.bots[seat].decide(st, seat); }
        catch (e) { cc.log('POKER: bot loi: ' + e); d = null; }
        if (!d || !d.move) { var L = st.legal(seat); d = { move: L && L.check ? { t: 'CHECK' } : { t: 'FOLD' } }; }
        var sec = PokerDefs.BOT_MIN + Math.random() * (PokerDefs.BOT_MAX - PokerDefs.BOT_MIN);
        this.scheduleOnce(function () { self._apply(d.move, seat); }, sec);
    },

    _apply: function (move, seat) {
        var self = this, ev, st = this.state;
        // Chup tien dat cua tung ghe TRUOC khi state don ban (het vong cuoc la
        // `bets` bi xoa ve 0) - `_sweepBets` can biet ai dang co bao nhieu.
        var bets0 = st.bets ? st.bets.slice() : null;
        this.busy = true;
        this._raiseOpen = false;
        this._raiseRow.setVisible(false);
        if (this._btns && this._btns.peek) this._btns.peek.setVisible(!!this._handLive);
        cc.log('POKER: ghe ' + seat + ' ' + move.t + (move.to ? ' to ' + move.to : '') + ' (street ' + st.street + ')');
        try { ev = st.apply(move); }
        catch (e) {
            cc.log('POKER: nuoc bi tu choi: ' + e);
            this._toast('' + e.message);
            this.busy = false;
            this._syncAll(PokerTable.SNAP);
            this._step();
            return;
        }
        // 16/09 (anh soi "da di xong ma dong ho van dem"): khoa dong ho doi
        // nghia la luot/pha da sang cho khac - tat vanh dem ngay chu khong cho
        // toi luc `_step` chay.
        this._clockSync(st.actor + ':' + st.history.length + ':' + st.street);
        // 28/09 (anh soi "nguoi cuoi vut xu xuong la bay ngay ve pot, roi xu cua
        // nguoi khac moi bay"): `bets0` chup TRUOC apply nen THIEU phan nguoi
        // vua di; het vong cuoc state xoa `bets` ngay, `_sweepBets(bets0)` bo sot
        // xu cua nguoi cuoi (cham ban xong bang khong hien, xu bien mat - nhin
        // nhu bay thang ve pot) va `_syncSeats` giau luon bang cua moi nguoi.
        // `betsAll` = tien that su dang nam tren ban, gom ca nguoi vua di; giu
        // trong `_betShow` cho toi khi gom, de bang tien dung yen tren ban.
        var betsAll = bets0 ? bets0.slice() : null;
        if (betsAll && ev.type !== 'FOLD' && ev.type !== 'CHECK') betsAll[seat] += (ev.amount | 0);
        // Phai dat TRUOC `_syncAll` ben duoi - khong thi `_syncSeats` doc `bets`
        // vua bi xoa va giau het bang tien ngay luc nguoi cuoi vua di.
        if (betsAll && (ev.next === 'street' || ev.next === 'over')) this._betShow = betsAll;
        var what = ev.type;
        if (what === 'CALL') what = 'CALL ' + ev.amount;
        else if (what === 'RAISE') what = (st.history.length && ev.amount ? 'RAISE TO ' + st.bets[seat] : 'RAISE');
        if (ev.allIn && ev.type !== 'FOLD') what += ' - ALL IN';
        // 15/09 (anh soi): chu bay giua ban lam qua nhieu viec nen roi mat. Hanh
        // dong cua TUNG NGUOI ve dung khu avatar cua nguoi do; giua ban chi con
        // ten vong cuoc va dong luot.
        var acol = this._actColor(ev.allIn && ev.type !== 'FOLD' ? 'ALLIN' : ev.type);
        this._actTag(seat, what, acol);
        // Tien cua nguoi vua di NHAY tu vi xuong ban, gan cho ngoi cua ho.
        var betAmt = ev.amount || ((ev.type === 'RAISE') ? st.bets[seat] : 0);
        var land = 0;   // 28/09: luc dong xu CUOI cham ban
        if (ev.type !== 'FOLD' && ev.type !== 'CHECK' && betAmt > 0) {
            // 28/09 (anh chot "vut xuong ban > ..."): bang tien cua ghe nay chi
            // hien khi xu CHAM BAN (`_betHid`), nhu hai buoc mu (`_betGate`) -
            // truoc day `_syncSeats` bat bang len ngay luc xu con dang bay. Ghe
            // da co bang (to them) thi giu bang, chi doi so.
            if (!(bets0 && bets0[seat] > 0)) this._betHid[seat] = true;
            land = this._flyBet(seat, betAmt, function () {
                if (!self.getParent()) return;
                delete self._betHid[seat];
                self._syncSeats();
            });
        }
        // 29/09 (anh chot): ghe bo bai -> CA CUM avatar xam mo (`_seatDim`, dat
        // trong `_syncSeats`) + hai la toi + vien FOLD giu toi het van; bo chu
        // FOLD de len avatar (thua, hai dau FOLD mot ghe).
        // (29/09: khong `_foldFx` ngay nua - mo o cuoi vong, xem `_foldDim`.)
        this._syncAll(PokerTable.FLY);
        var wait = PokerTable.BEAT;
        if (ev.next === 'street' && !st.isHandOver()) {
            // 16/09: het mot vong cuoc -> TAT CA tien tren ban bay ve POT, POT
            // rung len va so tien chay toi muc moi.
            // 16/09 (anh soi): het vong cuoc, TIEN CUA NGUOI VUA DI van dang bay
            // tu vi xuong ban (`_flyBet` o tren, 0,42 s). Neu gom ngay thi nguoi
            // choi thay VUA co tien bay ve POT VUA co tien bay ra ban - nhin nhu
            // loi. Cho no cham ban xong roi moi gom.
            // 28/09 (anh chot): tach ro ba nhip - xu cham ban (`land`) > nghi
            // SWEEP_WAIT > TAT CA tien tren ban bay ve POT. Truoc day gom o moc
            // 0,55 s co dinh, trong khi dong xu cuoi (5 xu, moi xu tre 0,06 s)
            // toi 0,66 s moi cham ban - chua vut xong da thay bay ve pot.
            var sw = land + PokerTable.SWEEP_WAIT;
            wait = sw + 1.85;
            this.scheduleOnce(function () { self._sweepBets(betsAll); }, sw);
            this.scheduleOnce(function () {
                self._clearActTags();
                // 29/09 (anh chot): het vong cuoc, ai da fold thi ca khu mo di.
                for (var fs = 0; fs < self.n; fs++) if (st.folded[fs]) self._foldDim[fs] = true;
                // 28/09 (anh chot): ten vong cuoc (PREFLOP / FLOP / TURN / RIVER)
                // ghi o hang ROUND cua bang thong tin ben trai, KHONG bay chu giua
                // ban nua. Doi dung luc la chung lat (`_syncAll` ngay duoi).
                self._streetShown = st.street;
                self._syncAll(PokerTable.FLY);
            }, sw + 1.0);
        } else if (ev.next === 'over') {
            var sw2 = land + PokerTable.SWEEP_WAIT;
            wait = sw2 + 1.15;
            this.scheduleOnce(function () { self._sweepBets(betsAll); }, sw2);
        }
        this.scheduleOnce(function () { self._step(); }, wait);
    },

    /**
     * 15/09 (anh chot): ghe bo bai thi hai la TOI DI chu khong bien mat - van
     * thay ho co bai, chi la khong con trong van. setOpacity khong an tren
     * CardSprite (#597 - node boc tat cascade) nen dung CardSprite.setDim.
     */
    _foldFx: function (seat) {
        var arr = (seat === 0) ? [this.sp[this.state.hole[0][0]], this.sp[this.state.hole[0][1]]] : this.oppSp[seat];
        for (var i = 0; i < arr.length; i++) {
            if (!arr[i]) continue;
            arr[i].setDim(true);
        }
    },

    /**
     * Nhan hanh dong noi ngay tren khu avatar cua ghe do (CALL 20, RAISE TO 60,
     * FOLD...): noi len mot chut roi mo dan. Moi ghe MOT nhan - nuoc moi thay
     * nuoc cu, khong bao gio chong hai dong len nhau.
     */
    /**
     * 16/09 (anh chot): nhan TRANG THAI cua tung ghe - bang den lot duoi, chu
     * doi mau theo hanh dong, va O LAI cho toi khi ghe do lam viec khac (truoc
     * day no mo di sau 1,5 s nen nhin ban khong biet ai da lam gi).
     *
     * Cho dat (anh chi dinh):
     *   - ghe minh: BEN PHAI avatar,
     *   - ghe trai / phai: NGAY DUOI bang tien,
     *   - ghe tren: BEN TRAI avatar.
     */
    _actTag: function (seat, text, col) {
        var sv = this._seat[seat];
        if (!sv) return;
        if (!this._actTags) this._actTags = [];
        var old = this._actTags[seat];
        this._actTags[seat] = null;
        if (old && old.getParent()) old.removeFromParent(true);
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);
        // 16/09 (anh soi): ghe MINH cho chu to hon han (nguoi choi doc cua minh
        // nhieu nhat), bang nen dung `box_dark` cho TOI DAM - `plate` nhat qua,
        // dat tren nen ban xanh la chim.
        var fs = sv.me ? 16 : 13;
        var bh = sv.me ? 30 : 24;
        // 29/09 (anh chot huong 1 "mot trang thai, mot cho"): vien trang thai
        // TO MAU NEN theo hanh dong (CALL xanh, RAISE cam, FOLD xam, ALL IN
        // vang...), chu toi tren nen sang - nhin mau la biet ai vua lam gi ma
        // khong phai doc. Truoc day nen den, chu mau: ba bang den giong nhau,
        // phai doc chu moi phan biet duoc.
        var fill = col || PokerTable.ACT_COL.plain;
        var lb = TonkUi.text(text, fs, { color: cc.color(30, 22, 8), shadow: false });
        var w = Math.max(sv.me ? 88 : 70, Math.round(lb.getContentSize().width) + 24);
        var dk = new cc.DrawNode();
        CardTable.roundRect(dk, -w / 2, -bh / 2, w, bh, bh / 2,
                            cc.color(fill.r, fill.g, fill.b, 235), cc.color(0, 0, 0, 160), 2);
        t.addChild(dk, 0);
        t.addChild(lb, 1);
        var tx = sv.ax, ty;
        if (sv.me) {
            // Nut emoji nam o ax + 46: nhan phai bat dau SAU no, khong thi bi de.
            tx = sv.ax + 92 + w / 2;
            ty = sv.ay;
        } else if (seat === this._topSeat) {
            tx = sv.ax - 40 - w / 2;
            ty = sv.ay;
        } else {
            // 16/09: -81 -> -70. O -81 nhan cua ghe PHAI dung ngay vao nut PEEK.
            // Bang tien cua ghe bot o ay - 46 (cao 18) nen day ay - 70 van ho.
            ty = sv.ay - 70;
        }
        // Khong de nhan lot mep man.
        tx = Math.max(w / 2 + 6, Math.min(this.W - w / 2 - 6, tx));
        t.setPosition(tx, ty);
        this.addChild(t, PokerTable.Z_LABEL + 4);
        t._keep = (text === 'FOLD');   // 29/09: vien FOLD o lai qua cac vong cuoc
        this._actTags[seat] = t;
        // Bat len roi RUNG mot cai - anh chot: doi trang thai thi phai dap vao
        // mat, khong de nguoi choi bo lo nuoc cua doi thu.
        t.setScale(0.5);
        t.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.14).easing(cc.easeBackOut()),
            cc.scaleTo(0.08, 1),
            cc.rotateTo(0.05, -5), cc.rotateTo(0.06, 5),
            cc.rotateTo(0.05, -3), cc.rotateTo(0.05, 0)));
    },

    /** Mau cua nhan trang thai theo hanh dong (anh chot: nhin mau la biet ngay). */
    _actColor: function (type) {
        var C = PokerTable.ACT_COL;
        if (type === 'FOLD') return C.fold;
        if (type === 'CHECK') return C.check;
        if (type === 'CALL') return C.call;
        if (type === 'RAISE') return C.raise;
        if (type === 'BLIND') return C.blind;
        if (type === 'ALLIN') return C.allin;
        return C.plain;
    },

    /**
     * Mot nam dong xu bay tu (fx, fy) toi (tx, ty) theo duong vong (len cao mot
     * chut o giua duong). 16/09 (anh soi lan hai): xu 26 -> 56 diem, "ve to ra
     * hon 2 lan". 28/09 (anh chot): xu bay DUNG co xu nam tren ban (36, xem
     * `_betLb`), khong phong to 56 roi co lai 0,82 nua - "luc bay khong can
     * scale to dong coin".
     */
    _flyChips: function (fx, fy, tx, ty, n, dur, onDone) {
        var self = this, i;
        n = Math.max(1, Math.min(6, n | 0));
        dur = dur || 0.42;
        for (i = 0; i < n; i++) {
            (function (k, last) {
                var c = TonkUi.icon('coin_icon', 24, 24);   // 29/09: bang xu nam tren ban (24)
                c.setPosition(fx + (Math.random() - 0.5) * 26, fy + (Math.random() - 0.5) * 16);
                self.addChild(c, PokerTable.Z_LABEL + 8);
                var mx = (fx + tx) / 2 + (Math.random() - 0.5) * 36;
                var my = Math.max(fy, ty) + 30 + Math.random() * 16;
                c.runAction(cc.sequence(
                    cc.delayTime(k * 0.06),
                    cc.moveTo(dur * 0.45, mx, my).easing(cc.easeSineOut()),
                    cc.moveTo(dur * 0.55, tx + (Math.random() - 0.5) * 22,
                              ty + (Math.random() - 0.5) * 14).easing(cc.easeSineIn()),
                    cc.callFunc(function () { if (last && onDone) onDone(); }),
                    cc.removeSelf()));
            })(i, i === n - 1);
        }
    },

    /**
     * Tien tu VI cua ghe `seat` nhay xuong ban, canh cho ngoi cua ho, VA NAM DO.
     *
     * 16/09 (anh chot lan ba): tien cua tung nguoi GIU TREN BAN het mot vong
     * cuoc (preflop / flop / turn / river) roi moi bay ve POT mot the
     * (`_sweepBets`). Dot truoc em cho no vao POT ngay tung nguoi mot - anh bao
     * khong phai y do.
     */
    _flyBet: function (seat, amt, onLand) {
        var sv = this._seat[seat], tgt = this._betLb[seat];
        if (!sv || !tgt || !amt) { if (onLand) onLand(); return 0; }
        var f = sv.chipPlate.getPosition();
        var m = tgt.getPosition();
        var n = (amt >= this.bb * 4) ? 5 : (amt >= this.bb * 2 ? 4 : 3);
        this._flyChips(f.x, f.y, m.x, m.y, n, 0.42, onLand);
        // 28/09: tra ve luc dong xu CUOI cham ban (xu thu k xuat phat tre k x 0,06 s).
        return (n - 1) * 0.06 + 0.42;
    },

    /**
     * Het mot vong cuoc: tien tren ban cua MOI ghe bay ve POT mot the, POT rung
     * len va so tien chay toi muc moi. `bets` la ban chup truoc khi state don
     * ban (het vong la `st.bets` bi xoa ve 0).
     */
    _sweepBets: function (bets) {
        var self = this, s, any = false;
        var p = this._potNode ? this._potNode.getPosition() : { x: this.W / 2, y: this.midY };
        for (s = 0; s < this.n; s++) {
            var amt = bets ? (bets[s] | 0) : 0;
            if (amt <= 0) continue;
            any = true;
            var f = this._betLb[s].getPosition();
            this._flyChips(f.x, f.y, p.x, p.y, (amt >= this.bb * 3) ? 5 : 3, 0.5, null);
            this._betLb[s].setVisible(false);
        }
        // 28/09 (anh soi "het hand, coin tren ban khong bi clear"): van ket thuc
        // vi moi nguoi khac bo bai thi state KHONG xoa `bets` (chi `_nextStreet`
        // xoa), nen `_syncSeats` o `_step` ke tiep lai bat bang tien len du xu
        // vua bay ve POT. Ghi nho "da gom" de `_syncSeats` giu chung an toi het van.
        if (this.state && this.state.isHandOver()) this._betsSwept = true;
        this._betShow = null;   // 28/09: da gom - bang tien tu day doc lai `state.bets`
        if (!any) return;
        this._potHold = true;
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._potHold = false;
            self._potPunch();
            self._potTo(self.state.pot());
        }, 0.62);
    },

    /** POT rung mot cai (nhan tien vao). */
    _potPunch: function () {
        var n = this._potNode;
        if (!n) return;
        n.stopAllActions();
        n.setScale(1);
        n.runAction(cc.sequence(
            cc.scaleTo(0.09, 1.16).easing(cc.easeSineOut()),
            cc.rotateTo(0.05, -3), cc.rotateTo(0.07, 3), cc.rotateTo(0.05, 0),
            cc.scaleTo(0.12, 1)));
    },

    /** So tien POT CHAY len muc moi thay vi nhay cai mot. */
    _potTo: function (v) {
        var self = this, from = this._potShown | 0;
        v = v | 0;
        this._potShown = v;
        if (this._potTick) { this.unschedule(this._potTick); this._potTick = null; }
        if (v === from) { this._potDraw(v); return; }
        var t = 0, DUR = 0.55;
        this._potTick = function (dt) {
            t += dt;
            var k = (t >= DUR) ? 1 : t / DUR;
            self._potDraw(Math.round(from + (v - from) * k));
            if (k >= 1 && self._potTick) { self.unschedule(self._potTick); self._potTick = null; }
        };
        this.schedule(this._potTick, 0);
    },

    /** Bat / tat ca cum POT (chu + dong xu + bang nen). */
    _potShow: function (on) {
        this._potOn = !!on;
        if (this._lb && this._lb.pot) this._lb.pot.setVisible(!!on);
        if (this._potNode) this._potNode.setVisible(!!on);
    },

    _potDraw: function (v) {
        // 16/09 (anh chot): o POT LUON HIEN - ke ca dau van khi con 0. Truoc day
        // no an di luc bang 0 nen nhin ban tuong khong co pot.
        v = v | 0;
        this._lb.pot.setString('POT: ' + v);
        // `_potOn` la co cua `_potShow`: dang trong hoat canh chia (hoac chua vao
        // van nao) thi khong duoc tu bat lai.
        var vis = !!this._potOn;
        if (this._lb.pot) this._lb.pot.setVisible(vis);
        if (this._potNode) this._potNode.setVisible(vis);
        if (!this._potIc) return;
        // Chu va dong xu la mot cum: do be ngang chu roi can ca cum vao giua
        // bang nen, xu nam sau chu cach 6 diem.
        var w = Math.round(this._lb.pot.getContentSize().width);
        var tot = w + 6 + 26;
        this._lb.pot.setPositionX(this._potCX - tot / 2 + w / 2);
        this._potIc.setPositionX(-tot / 2 + w + 6 + 13);
    },

    /**
     * 16/09 (anh chot): hai buoc MU NHO roi MU LON, tung nguoi mot - nhan trang
     * thai hien len, tien nhay tu vi ho xuong ban, roi moi toi nguoi sau. Trong
     * luc do tien dat cua ai chua toi luot thi chua hien (`_betGate`).
     */
    _blindSteps: function (cb) {
        var self = this, st = this.state;
        this._betGate = {};
        this._syncSeats();
        var one = function (seat, amt, txt, next) {
            if (!self.getParent()) return;
            self._actTag(seat, txt + ' ' + amt, PokerTable.ACT_COL.blind);
            self._flyBet(seat, amt, function () {
                self._betGate[seat] = true;
                self._syncSeats();
            });
            // Mot cu bay nay gom hai chang (0,40 + 0,18 + 0,40) nen buoc mu phai
            // cho lau hon truoc mot chut.
            self.scheduleOnce(next, 1.0);
        };
        one(st.sb, st.sbAmt, 'SMALL BLIND', function () {
            one(st.bbSeat, st.bb, 'BIG BLIND', function () {
                self._betGate = null;
                self._syncSeats();
                if (cb) cb();
            });
        });
    },

    _clearActTags: function (all) {
        if (!this._actTags) return;
        for (var i = 0; i < this._actTags.length; i++) {
            var t = this._actTags[i];
            if (t && t._keep && !all) continue;   // 29/09: FOLD o lai toi het van
            if (t && t.getParent()) t.removeFromParent(true);
            this._actTags[i] = null;
        }
    },

    /**
     * 29/09 (anh chot): ghe bo bai thi CA CUM avatar (avatar, bang ten, bang
     * coin) xam mo di - mat chi con dung o nhung nguoi dang choi. Chi doi
     * opacity (khong doi mau chu) nen tra lai 255 la nguyen nhu cu.
     */
    _seatDim: function (seat, on) {
        var sv = this._seat[seat];
        if (!sv) return;
        var keys = ['avatar', 'namePlate', 'name', 'chipPlate', 'chipIcon', 'chip'];
        for (var i = 0; i < keys.length; i++) {
            var n = sv[keys[i]];
            if (!n || !n.setOpacity) continue;
            if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
            if (keys[i] === 'avatar' && n.setCascadeColorEnabled) n.setCascadeColorEnabled(true);
            n.setOpacity(on ? 120 : 255);
            if (keys[i] === 'avatar' && n.setColor) n.setColor(on ? cc.color(150, 150, 150) : cc.color(255, 255, 255));
        }
    },

    /* ===================================================================== *
     * 3. DONG BO HINH
     * ===================================================================== */

    _syncAll: function (dur) {
        if (!this.state || this.state.phase === 'IDLE') { this._syncSeats(); return; }
        this._want = {};
        this._syncBoard(dur);
        this._syncHand(dur);
        this._syncOpp();
        this._markBest();
        this._reap();
        this._syncSeats();
        this._syncInfo();
        this._syncButtons();
    },

    /**
     * 17/09 (anh chot): NHUOM mau nam la dang lam nen bo cao nhat - giua van la bo
     * CUA MINH (tay + la chung), cuoi van la bo cua NGUOI DANG LAT BAI (`_showSeat`)
     * de nguoi choi thay ngay ho an bang gi.
     */
    _markBest: function () {
        var st = this.state, i, c, s;
        var on = {}, five = null;
        var sd = this._showSeat;
        if (sd !== undefined && sd !== null && st.result && st.result.shows && st.result.shows[sd]) {
            five = PokerState.best5(st.result.shows[sd].cards.concat(st.board));
        } else if (!st.isHandOver() && st.shown >= 3 && st.hole && st.hole[0] && !st.folded[0]) {
            five = PokerState.best5(st.hole[0].concat(st.board.slice(0, st.shown)));
        }
        // 17/09 (anh soi: "sao lai highlight nhung la nay?"): chi to nhung la THAT SU
        // lam nen bo, bo phan ke di - doi thi dung hai la doi thoi.
        var core = five ? PokerState.core5(five) : null;
        if (core) for (i = 0; i < core.length; i++) on[core[i]] = 1;
        // 28/09 (anh soi "cuoi van highlight bo cua tung nguoi ro hon"): luc so
        // bai, nhung la lam nen bo con duoc VIEN VANG nhap nhay (`setHint`) ngoai
        // nhuom xanh - nhin ngay bo cua nguoi dang lat gom la nao; sang nguoi
        // sau thi vien cua nguoi truoc tat. Giua van (bo cua minh) chi nhuom.
        var sdOn = (sd !== undefined && sd !== null && !!five);
        // 28/09 (anh soi lan 2: "van kho nhin, phai focus vao nguoi dang hien
        // bo"): luc so bai, MOI la khong thuoc bo cua nguoi dang lat (la chung
        // thua, la cua nguoi khac, la cua minh) TOI DI (`setDim`), con nam la
        // cua bo phong to FOCUS_SCALE. Het so bai (khong `sdOn`) thi tra ve: toi
        // theo trang thai fold, ty le goc (`_put` / `_syncOpp` cung dat the).
        var FS = PokerTable.FOCUS_SCALE, mineHole = {};
        if (st.hole && st.hole[0]) { mineHole[st.hole[0][0]] = 1; mineHole[st.hole[0][1]] = 1; }
        for (c in this.sp) {
            var sp = this.sp[c];
            if (!sp) continue;
            var hit = !!on[c] && sp.faceUp;
            this._tint(sp, hit, 0, PokerTable.BEST_COL);
            if (sp.setHint) sp.setHint(sdOn && hit);
            sp.setScale((mineHole[c] ? this.handS : this.midS) * ((sdOn && hit) ? FS : 1));
            sp.setDim(sdOn ? !hit : (!!mineHole[c] && !!this._foldDim[0]));
        }
        for (s = 1; s < this.n; s++) {
            var arr = this.oppSp[s];
            for (i = 0; arr && i < arr.length; i++) {
                var hit2 = arr[i].faceUp && !!on[arr[i].cardId];
                this._tint(arr[i], hit2, 0, PokerTable.BEST_COL);
                if (arr[i].setHint) arr[i].setHint(sdOn && hit2);
                arr[i].setScale(this.oppS * ((sdOn && hit2) ? FS : 1));
                arr[i].setDim(sdOn ? !hit2 : !!this._foldDim[s]);
            }
        }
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
            var sp = this.sp[k];
            delete this.sp[k];
            if (!sp || !sp.getParent()) continue;
            sp.stopAllActions();
            sp.runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        }
    },

    /**
     * 15/09 (anh chot): luc chia thi giua ban la CHONG BAI vien vang; chia xong
     * chong bai tan di va NAM O den mo hien ra (mo dan) - khong con o trang.
     */
    _showDeck: function (on) {
        // CardSprite tat cascade opacity va DrawNode khong fade duoc trong JSB,
        // nen chong bai tan bang SCALE + an, khong dung fade.
        var i;
        this._stockSp.stopAllActions();
        this._slotsOn = !on;
        if (on) {
            this._stockSp.setVisible(true);
            this._stockSp.setScale(this.midS);
            this._stockGlow.setVisible(true);
            for (i = 0; i < 5; i++) if (this._slots[i]) this._slots[i].setVisible(false);
            return;
        }
        this._stockGlow.setVisible(false);
        this._stockSp.runAction(cc.sequence(cc.scaleTo(0.22, this.midS * 0.1).easing(cc.easeSineIn()),
                                            cc.hide()));
        for (i = 0; i < 5; i++) {
            if (!this._slots[i]) continue;
            this._slots[i].stopAllActions();
            this._slots[i].setVisible(true);
            // 29/09: o la DrawNode (khong fade duoc trong JSB) -> no ra bang scale.
            this._slots[i].setScale(0.6);
            this._slots[i].runAction(cc.sequence(cc.delayTime(0.1 + i * 0.06),
                                                 cc.scaleTo(0.22, 1).easing(cc.easeBackOut())));
        }
    },

    _syncBoard: function (dur) {
        var st = this.state, i;
        // 29/09 (soi anh chup): la chung lat NGAY luc nguoi cuoi vua di - truoc ca
        // khi xu gom ve POT - vi state da sang vong. Lat theo vong DANG HIEN
        // (`_streetShown`, doi cung nhip gom xu / hang ROUND); het van thi lat het.
        var nShow = st.isHandOver() ? st.shown
                  : Math.min(st.shown, PokerDefs.BOARD_AT[this._streetShown | 0] | 0);
        for (i = 0; i < nShow; i++) {
            this._put(st.board[i], this.boardX0 + i * this.boardStep, this.midY, this.midS, true,
                      PokerTable.Z_CARD + 10 + i, dur, this.W / 2, this.midY + 40);
        }
        // POT chi doi so KHI TIEN BAY VE (`_sweepBets` -> `_potTo`). Trong mot
        // vong cuoc, tien dang nam truoc mat tung nguoi nen POT giu nguyen muc
        // cu - co the thay ro "no vua vao pot" thay vi so tu nhay.
        var p = st.pot(), b = 0;
        // 28/09: het vong cuoc state da xoa `bets` nhung xu con nam tren ban toi
        // khi gom (`_betShow`) - POT cung phai cho toi luc do moi nhay.
        for (i = 0; i < this.n; i++) b += this._betShow ? (this._betShow[i] | 0) : (st.bets ? (st.bets[i] | 0) : 0);
        if (this._potHold) { this._potDraw(this._potShown | 0); return; }
        if (this._potShown === undefined || this._potShown > p || this._potShown < p - b) {
            this._potTo(p - b);
        } else {
            this._potDraw(this._potShown);
        }
    },

    _syncHand: function (dur) {
        var st = this.state, h = st.hole[0], i;
        var S = this.handS, cw = CardSprite.W * S;
        var step = cw * 0.62;
        var x0 = this.W / 2 - step / 2;
        for (i = 0; i < 2; i++) {
            var sp = this._put(h[i], x0 + i * step, this.handY, S, true, PokerTable.Z_CARD + 40 + i, dur, this.W / 2, this.midY);
            sp.setDim(!!(this._foldDim && this._foldDim[0]));   // 29/09: mo o cuoi vong
        }
        // Ten bai hien tai cua minh (mien phi, luon hien).
        if (st.folded[0]) this._lb.myHand.setString('FOLDED');
        else if (st.shown >= 3) this._lb.myHand.setString(PokerEval.nameLong(PokerState.best(h.concat(st.board.slice(0, st.shown)))));
        else {
            var a = h[0] % 13, b = h[1] % 13;
            this._lb.myHand.setString(a === b ? 'PAIR OF ' + PokerDefs.RANK_CH[a] + 'S' :
                                      (((h[0] / 13) | 0) === ((h[1] / 13) | 0) ? 'SUITED' : 'HIGH CARD'));
        }
        // 28/09: chua chia xong (`_myHandOn` tat) thi chu co san nhung nhan an.
        this._lb.myHand.setVisible(!!this._myHandOn);
    },

    _oppCardPos: function (seat) {
        var sv = this._seat[seat];
        return { x: sv.ax + sv.dir * (31 + 10 + CardSprite.W * this.oppS / 2), y: sv.ay };
    },

    /** Bot: 2 la up chom nhau; lo (peek / showdown) thi ngua. */
    _syncOpp: function () {
        var st = this.state, s, i;
        var S = this.oppS, cw = CardSprite.W * S;
        for (s = 1; s < this.n; s++) {
            var arr = this.oppSp[s], p = this._oppCardPos(s);
            var show = null;
            if (st.result && st.result.shows && st.result.shows[s] &&
                (!this._revealed || this._revealed[s])) show = st.result.shows[s].cards;
            else if (this.peekSeat === s && !st.folded[s]) show = st.hole[s];
            while (arr.length < 2) {
                var ns = new CardSprite(-1, false);
                ns.setScale(S);
                ns.setPosition(p.x, p.y);
                this.addChild(ns, PokerTable.Z_CARD + arr.length);
                arr.push(ns);
            }
            var sdir = this._seat[s].dir;
            for (i = 0; i < 2; i++) {
                var sp = arr[i];
                sp.setScale(S);
                // 17/09 (anh soi): ghe PHAI quat sang TRAI (`dir` = -1) nen la thu
                // hai nam ben trai - de z tang dan theo `i` thi la trai cung de len
                // tren, nguoc han tay bai ben ngoai. Lat z cho ghe quat trai.
                sp.setLocalZOrder(PokerTable.Z_CARD + ((sdir > 0) ? i : (1 - i)));
                sp.moveTo(p.x + sdir * i * cw * 0.45, p.y, 0.2);
                sp.setVisible(true);            // 15/09: bo bai thi TOI di, khong bien mat
                sp.setDim(!!(this._foldDim && this._foldDim[s]));   // 29/09: mo o cuoi vong
                if (show) {
                    if (sp.cardId !== show[i]) { sp.setCard(show[i], false); sp.flip(true); }
                    else if (!sp.faceUp) sp.flip(true);
                } else if (sp.faceUp || sp.cardId >= 0) sp.setCard(-1, false);
            }
        }
    },

    _syncSeats: function () {
        var st = this.state, s;
        var dealt = !!(st && st.phase !== 'IDLE' && st.bets);   // chua newHand thi chua co bets/folded
        for (s = 0; s < this.n; s++) {
            var sv = this._seat[s];
            sv.turn.setVisible(dealt && st.phase === 'PLAY' && st.actor === s);
            sv.dealer.setVisible(dealt && st.dealer === s);
            sv.setChips('' + (st ? st.stacks[s] : 0));
            // 28/09: het vong cuoc state da xoa `bets` nhung xu con nam tren ban
            // cho toi khi gom (`_betShow`, dat o `_apply`, xoa o `_sweepBets`).
            var bet = this._betShow ? (this._betShow[s] | 0)
                                    : ((dealt && !this._betsSwept) ? st.bets[s] : 0);
            // `_betGate` chi bat trong hai buoc mu nho / mu lon: ai chua den luot
            // dat thi tien chua hien tren ban.
            this._betLb[s].setVisible(bet > 0 && (!this._betGate || !!this._betGate[s]) &&
                                      !(this._betHid && this._betHid[s]));   // 28/09: xu chua cham ban
            this._betLb[s].lb.setString('' + bet);
            var fd = dealt && !!(this._foldDim && this._foldDim[s]);
            this._seatDim(s, fd);   // 29/09: ghe fold xam mo (o cuoi vong cuoc)
            if (this._actTags && this._actTags[s]) this._actTags[s].setOpacity(fd ? 120 : 255);   // vien FOLD mo theo
        }
    },

    /** Hai hang cua bang thong tin cot trai: HAND x OF y, BLINDS (xem TgKit._tgInfoLeft). */
    _infoRows: function () {
        // 21/09 (anh chot): hien NGAY khi vao ban. Blind la cua luat (`this.bb`,
        // sb = bb / 2 nhu PokerState); `handInMatch` chi len 1 khi van dau bat dau.
        var st = this.state;
        var bb = st ? st.bb : this.bb;
        var sb = st ? st.sbAmt : Math.max(1, (bb / 2) | 0);
        // 28/09 (anh chot): vong cuoc ghi o day thay cho chu bay giua ban. Doc
        // `_streetShown` (doi dung luc la chung lat, xem `_apply`) chu khong doc
        // thang `st.street` - state sang vong ngay luc nguoi cuoi vua di. Het
        // van ma co so bai thi ghi SHOWDOWN.
        var street = (st && st.isHandOver() && st.result && st.result.showdown) ? 4 : (this._streetShown | 0);
        return [
            { k: 'HAND', v: Math.max(1, this.handInMatch | 0) + ' OF ' + PokerDefs.HANDS_PER_MATCH },
            { k: 'BLINDS', v: sb + ' / ' + bb },
            { k: 'ROUND', v: st ? (PokerDefs.STREET_NAME[street] || 'PREFLOP') : '-' }
        ];
    },

    /**
     * 29/09 (anh chot huong 1, soi anh chup): toast bay len tu dong huong dan
     * thi de len nam o la chung. Nay Poker KHONG bay chu nua - thong bao ngan
     * (TIME UP, PEEKING AT..., NO BET TO CALL...) ghi THANG vao dong huong dan
     * duoi la chung TOAST_HOLD giay roi tra lai trang thai ban.
     */
    _toast: function (msg, col) {
        var self = this;
        this._toastHold = true;
        this._setTurnLine('', msg, col || TgKit.c(PokerDefs.C.gold));
        if (this._toastTimer) this.unschedule(this._toastTimer);
        this._toastTimer = function () {
            self._toastTimer = null;
            self._toastHold = false;
            if (self.state) self._syncInfo();
        };
        this.scheduleOnce(this._toastTimer, PokerTable.TOAST_HOLD);
    },

    _syncInfo: function () {
        var st = this.state;
        this.refreshCoins();
        this._tgInfoLeft(this._infoRows(), 0);
        if (this._toastHold) return;   // 29/09: dong huong dan dang muon cho thong bao ngan
        // 28/09: dang chia / dang dat mu thi khong doc `st.actor` (xem `_startHand`).
        if (this._dealing) { this._setTurnLine('', this._blinding ? 'POSTING BLINDS...' : 'DEALING...'); return; }
        if (st.isHandOver()) {
            var r = st.result;
            var w = r.winners;
            var who = (w.length === 1) ? (w[0] === 0 ? 'YOU WIN' : this.names[w[0]] + ' WINS') : this._potSplitWord(r);
            var how = (r.showdown && w.length === 1 && r.shows[w[0]])
                    ? ' WITH ' + (r.shows[w[0]].nameL || r.shows[w[0]].name) : '';
            this._setTurnLine('', who + how);
        } else if (st.street !== (this._streetShown | 0)) {
            // 29/09: state da sang vong nhung xu chua gom / la chung chua lat -
            // dong chu noi dung viec dang dien ra, chua goi ten nguoi di tiep.
            var anyBet = 0;
            for (var bi = 0; this._betShow && bi < this.n; bi++) anyBet += this._betShow[bi] | 0;
            this._setTurnLine('', anyBet > 0 ? 'BETS TO THE POT...' : 'NEXT CARD...');   // vong ai cung check thi khong co gi de gom
        } else if (st.actor !== 0) {
            // 15/09 (anh soi): ghi ro DANG O VONG NAO, khong chi "is thinking".
            this._setTurnLine(this.names[st.actor],
                              ' TO ACT - ' + PokerDefs.STREET_NAME[st.street] + '...',
                              TgKit.seatColor(st.actor));
        } else {
            var L = st.legal(0);
            this._setTurnLine('YOUR TURN',
                              ' - ' + (L && L.call > 0 ? 'CALL ' + L.call + ', RAISE OR FOLD' : 'CHECK OR BET'),
                              TgKit.c(PokerDefs.C.gold));
        }
    },

    _syncButtons: function () {
        var st = this.state;
        var my = (st && !st.isHandOver() && st.actor === 0 && !this.busy);
        var L = my ? st.legal(0) : null;
        this._btns.fold.setEnabled(!!my);
        this._btns.call.setEnabled(!!my);
        this._btns.call.setLabel(L && L.call > 0 ? 'CALL ' + L.call : 'CHECK');
        this._btns.raise.setEnabled(!!(my && L && L.raiseMin > 0));
        this._btns.raise.setLabel(L && st.curBet === 0 ? 'BET' : 'RAISE');
        this._btns.peek.setEnabled(!!(st && !st.isHandOver() && (this.edgeLeft | 0) > 0 && this.peekSeat < 0));
        this._btns.peek.setAd(CardProfile.booster('hint') <= 0);   // het luot tang = nut video
    },

    /* ===================================================================== *
     * 4. NUT
     * ===================================================================== */

    _onFold: function () {
        if (this.busy || !this.state || this.state.actor !== 0) return;
        var L = this.state.legal(0);
        // Khong ai dat gi toi minh thi bo bai la vut khong tay bai (check khong
        // mat gi): doi thanh CHECK. 28/09 (anh hoi "bam FOLD lai hien FREE TO
        // CHECK, khong hieu?"): noi ro hon ly do ngay trong toast.
        if (L && L.check) { this._toast('NO BET TO CALL - CHECKED FOR FREE'); this._apply({ t: 'CHECK' }, 0); return; }
        this._apply({ t: 'FOLD' }, 0);
    },

    _onCall: function () {
        if (this.busy || !this.state || this.state.actor !== 0) return;
        var L = this.state.legal(0);
        this._apply(L.call > 0 ? { t: 'CALL' } : { t: 'CHECK' }, 0);
    },

    _onRaise: function () {
        if (this.busy || !this.state || this.state.actor !== 0) return;
        var L = this.state.legal(0);
        if (!L || !L.raiseMin) return;
        this._raiseOpen = !this._raiseOpen;
        this._raiseRow.setVisible(this._raiseOpen);
        // 02/10 (anh chot #7): man 16:9 cot RAISE de len nut PEEK - cot mo thi an
        // PEEK. Hai cho dong cot (van moi, `_apply`) da tu hien PEEK lai.
        this._btns.peek.setVisible(!this._raiseOpen && !!this._handLive);
        if (!this._raiseOpen) return;
        var amts = this._raiseAmounts(L), i;
        for (i = 0; i < 4; i++) this._raiseBtns[i].setLabel(['MIN ', '1/2 POT ', 'POT ', 'ALL IN '][i] + amts[i]);
    },

    /**
     * 02/10 (play test vong 2 #C): phim back cung DONG COT RAISE truoc (nhu bang
     * emoji). Cot khong phai lop phu z >= Z_POPUP nen `CardTable.backTop` khong
     * thay - truoc day back di thang vao hop LEAVE, de len cot dang mo.
     */
    _backLocal: function () {
        if (!this._raiseOpen) return false;
        this._raiseOpen = false;
        this._raiseRow.setVisible(false);
        if (this._btns && this._btns.peek) this._btns.peek.setVisible(!!this._handLive);
        return true;
    },

    _raiseAmounts: function (L) {
        var st = this.state, pot = st.pot() + L.call;
        var clamp = function (v) { if (v < L.raiseMin) v = L.raiseMin; if (v > L.raiseMax) v = L.raiseMax; return v | 0; };
        return [L.raiseMin, clamp(st.curBet + pot / 2), clamp(st.curBet + pot), L.raiseMax];
    },

    _onRaisePick: function (k) {
        if (this.busy || !this.state || this.state.actor !== 0) return;
        var L = this.state.legal(0);
        if (!L || !L.raiseMin) return;
        var to = this._raiseAmounts(L)[k];
        this._apply({ t: 'RAISE', to: to }, 0);
    },

    /**
     * PEEK (1 lan/tran): lo 2 la cua mot doi thu con trong van toi het van.
     *
     * 03/10 (anh chot, nhu Tonk / Tongits / Gin / Hearts / Spades): tieu luot TANG
     * truoc (vat pham 'hint', vi moi 1 luot), het moi xem video. Luot tang cung la
     * PEEK cua tran (`edgeLeft` = 0) - van MOT PEEK moi tran.
     */
    _onPeek: function () {
        var self = this, st = this.state;
        if (!st || st.isHandOver() || this.peekSeat >= 0) return;
        var cands = [], s;
        for (s = 1; s < this.n; s++) if (!st.folded[s]) cands.push(s);
        if (!cands.length) { this._toast('NOBODY LEFT TO PEEK'); return; }
        var go = function (ok) {
            if (!ok || !self.state || self.state.isHandOver()) return;
            self.peekSeat = cands[Math.floor(Math.random() * cands.length)];
            self._toast('PEEKING AT ' + self.names[self.peekSeat]);
            self._syncOpp();
            self._syncButtons();
        };
        if ((this.edgeLeft | 0) > 0 && CardProfile.useBooster('hint')) { this.edgeLeft = 0; go(true); return; }
        this._tgEdge('poker_peek', go);
    },

    /* ===================================================================== *
     * 5. KET VAN / KET TRAN
     * ===================================================================== */

    _endHand: function () {
        var self = this, st = this.state, r = st.result, s;
        if (!r || this._resultOpen) return;
        this._resultOpen = true;
        cc.log('POKER: ket van, thang=' + r.winners.join('+') + ' coin=' + r.delta.join('/'));
        for (s = 0; s < this.n; s++) this.net[s] += r.delta[s];
        var stt = CardProfile.stats('poker');
        stt.played = (stt.played | 0) + 1;
        if (r.delta[0] > 0) stt.won = (stt.won | 0) + 1;
        stt.net = (stt.net | 0) + r.delta[0];
        if (r.delta[0] > (stt.bestPot | 0)) stt.bestPot = r.delta[0];
        CardProfile.touch();

        // 15/09 (anh chot): ngua bai TUNG NGUOI mot nhip de kip doc ai duoc bo gi,
        // roi moi den tien thang thua va bang tong ket.
        this._showdownFx(r, function () {
            // Chi sau khi lat xong moi lo ket qua: emoji, stack moi, coin bay len vi.
            for (var ei = 1; ei < self.n; ei++) {
                if (r.delta[ei] > 0) self._emoBot(ei, 'win');
                else if (!st.folded[ei]) self._emoBot(ei, 'lose');
            }
            self._syncSeats();
            self._tgCoinDelta(r.delta[0]);
            for (var s2 = 0; s2 < self.n; s2++) {
                if (st.folded[s2] && !r.won[s2]) continue;
                self._seat[s2].showPts((r.delta[s2] > 0 ? '+' : '') + r.delta[s2],
                                       r.delta[s2] > 0 ? cc.color(255, 225, 80) : cc.color(255, 140, 140));
                self._seat[s2].pts.setScale(0.7);
            }
            var won = r.delta[0] > 0;
            self.scheduleOnce(function () {
                self._endFx(won, function () {
                    for (var k = 0; k < self.n; k++) self._seat[k].hidePts();
                    self._resultPanel(r);
                });
            }, 0.7);
        });
    },

    /**
     * Nhip ket van (15/09, anh chot: "ket van nhanh qua khong biet vi sao"):
     * moi nguoi con trong van ngua bai LAN LUOT, ten bo hien ngay tren khu
     * avatar cua ho va dong giua ban ghi ai dang lat; lat het moi bao nguoi
     * thang. Khong co showdown (moi nguoi kia fold het) thi bo qua, chi dung
     * mot nhip ngan.
     */
    _showdownFx: function (r, cb) {
        var self = this, st = this.state;
        var order = [], s;
        if (r.showdown) {
            for (s = 1; s < this.n; s++) if (r.shows && r.shows[s]) order.push(s);
            if (r.shows && r.shows[0]) order.push(0);
        }
        if (!order.length) {
            this._revealed = null;          // khong con gi de giau
            this._syncOpp();
            this.scheduleOnce(cb, 0.8);
            return;
        }
        var k = 0;
        var one = function () {
            if (!self.state || !self.getParent()) return;
            if (k >= order.length) {
                // 17/09 (anh chot): lat het roi DUNG THEM mot giay de kip nhin ca
                // ban; trong luc do giu mau tren bo cua nguoi thang (mot nguoi).
                self._showSeat = (r.winners.length === 1) ? r.winners[0] : null;
                self._markBest();
                self._syncInfo();           // dong giua ban tra ve "AI THANG POT"
                self.scheduleOnce(cb, PokerTable.SHOW_END);
                return;
            }
            var sd = order[k++];
            self._revealed[sd] = true;
            self._showSeat = sd;
            self._syncOpp();
            self._markBest();
            // 28/09: hai la cua bot dang LAT (`faceUp` chi bat o nua sau cu lat)
            // nen nhuom + vien lan dau chua an vao chung - goi lai sau khi lat xong.
            self.scheduleOnce(function () {
                if (self.state && self._showSeat === sd) self._markBest();
            }, CardSprite.FLIP_HALF * 2 + 0.05);
            self._actTag(sd, r.shows[sd].name);
            self._setTurnLine(self.names[sd], ' SHOWS ' + (r.shows[sd].nameL || r.shows[sd].name),
                              TgKit.seatColor(sd));
            self._tgPopIn(self._seat[sd].avatar);
            self.scheduleOnce(one, PokerTable.SHOW_STEP);
        };
        one();
    },

    /**
     * Nhieu nguoi co tien ve: chung MOT pot (hoa) moi la SPLIT POT; moi pot ve mot
     * nguoi khac nhau (pot phu khi all-in so tien khac nhau) la SIDE POTS.
     *
     * 03/10 vong 7 (table-run --rare, xep bai): AA / KK / JJ / QQ cung all-in voi
     * 250 / 60 / 150 / 250 -> KK an pot chinh, JJ pot phu 1, minh an pot phu 2
     * (chinh phan minh va QQ gop) nhung lo 50 ca van - bang van ghi SPLIT POT va to
     * vang dong minh. Cung trieu chung voi ban sua tra lai cuoc 03/10 (vong 5).
     */
    _potSplitWord: function (r) {
        for (var i = 0; i < (r.pots || []).length; i++) if (r.pots[i].seats.length > 1) return 'SPLIT POT';
        return 'SIDE POTS';
    },

    _resultPanel: function (r) {
        var self = this, st = this.state, n = this.n, i;
        var over = (this.handInMatch >= PokerDefs.HANDS_PER_MATCH);
        var ph = 46 + 24 + 22 + 40 * n + 150;
        var panel = TgKit.panel(this, 560, ph);
        var y = panel.h - 44;
        var w = r.winners;
        var head = (w.length === 1) ? (w[0] === 0 ? 'YOU WIN THE POT' : this.names[w[0]] + ' WINS THE POT') : this._potSplitWord(r);
        var tt = TonkUi.text(head, 26, { color: TgKit.c(r.delta[0] > 0 ? PokerDefs.C.win : PokerDefs.C.lose) });
        tt.setPosition(panel.x + panel.w / 2, panel.y + y);
        panel.node.addChild(tt, 2);
        y -= 40;
        var cName = panel.x + 40, cHand = panel.x + 200, cDelta = panel.x + 410, cTot = panel.x + panel.w - 40;
        var hdr = function (x, s, ax) {
            var t = TonkUi.text(s, 12, { color: TgKit.c(PokerDefs.C.ink2), ax: ax });
            t.setPosition(x, panel.y + y);
            panel.node.addChild(t, 2);
        };
        hdr(cName, 'PLAYER', 0); hdr(cHand, 'HAND', 0); hdr(cDelta, 'WIN/LOSE', 1); hdr(cTot, 'MATCH', 1);
        y -= 26;
        for (i = 0; i < n; i++) {
            // 03/10 vong 7: to vang theo LAI RONG ca van, khong theo "co an mot pot":
            // pot phu ma minh an lai chinh phan minh gop (minh -50 ca van) van la thua.
            var col = (r.delta[i] > 0) ? TgKit.c(PokerDefs.C.gold) : TgKit.c(PokerDefs.C.ink);
            var cell = function (x, s, ax, c) {
                var t = TonkUi.text(s, 16, { color: c, ax: ax });
                t.setPosition(x, panel.y + y);
                panel.node.addChild(t, 2);
            };
            var hand = st.folded[i] ? 'FOLDED' : (r.shows[i] ? r.shows[i].name : 'NOT SHOWN');
            cell(cName, this.names[i], 0, col);
            cell(cHand, hand, 0, col);
            cell(cDelta, (r.delta[i] > 0 ? '+' : '') + r.delta[i], 1,
                 r.delta[i] > 0 ? TgKit.c(PokerDefs.C.win) : (r.delta[i] < 0 ? TgKit.c(PokerDefs.C.lose) : col));
            cell(cTot, (this.net[i] > 0 ? '+' : '') + this.net[i], 1, col);
            y -= 40;
        }
        var goNext = function () {
            panel.node.removeFromParent(true);
            self._resultOpen = false;
            if (over) { self._matchOverBig(); return; }
            self._nextHandWithAd();
        };
        var label = over ? 'RESULTS' : 'NEXT HAND';
        var btn = TgKit.button(this, label, 190, 48, goNext, panel.node, { skin: 'orange' });
        btn.setPosition(panel.x + panel.w / 2, panel.y + 54);
        this._countdownButton(panel.node, btn, label, goNext);
        if (r.delta[0] > 0) {
            self._tgDoubleUp(panel.node, {
                x: panel.x + panel.w / 2, y: panel.y + 108, w: 200, h: 42, z: 2,
                font: TonkUi.FONT, amount: r.delta[0], kind: 'poker_x2',
                onDone: function () { self.refreshCoins(); }
            });
        }
    },

    _nextHandWithAd: function () {
        var self = this;
        if (this._tgBroke(this.bb * PokerTable.BROKE_BB)) return;
        this._tgNextHand(function () { self._startHand(); });
    },

    /**
     * Ghe nhat tran theo `net` (coin cong tru ca tran). 02/10 (anh chot): HOA o dinh thi ghe 0 KHONG
     * nhat - cung luat Tonk `_matchWinner` / Tongits `_matchTop` va
     * card-games-design.html ("hoa o dinh thi nguoi choi khong thang"). Truoc do
     * `best` chi doi khi bot hon HAN, nen hoa voi bot o dinh la minh an +120.
     */
    _matchTop: function () {
        var g = this.net, i, best = 0;
        for (i = 1; i < this.n; i++) if (g[i] > g[best]) best = i;
        if (best === 0) {
            for (i = 1; i < this.n; i++) if (g[i] === g[0]) return i;
        }
        return best;
    },

    _matchOverBig: function () {
        var self = this, i;
        var won = (this._matchTop() === 0 && this.net[0] > 0);
        // 15/09: thang phien = thang tran, thuong .win nhu bay game kia (cu la .second).
        var gain = won ? TgKit.MATCH_REWARD.win : 0;
        if (gain) { CardProfile.addCoins(gain); this.refreshCoins(); }
        var foe = 1;
        for (i = 2; i < this.n; i++) if (this.net[i] > this.net[foe]) foe = i;
        var ask = CardProfile.noteResult('poker', won,
                      CardProfile.margin(this.net[0], this.net[foe]));
        CardProfile.flush();
        var buttons = [];
        buttons.push({ label: 'PLAY AGAIN', skin: 'orange', cb: function () {
            if (self._tgBroke(self.bb * PokerTable.BROKE_BB)) return;
            CardAds.onReplayTap(function () {
                if (ask) self._askEasier(); else self._replay();
            });
        } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () { self.scene.backToLobby(); } });
        this._matchOverPanel({
            names: this.names, chips: this.net.slice(), won: won, gain: gain,
            seat0LastOnTie: true,   // 02/10: hoa thi ghe 0 xep duoi, khop `_matchTop`
            sub: 'COINS WON OVER ' + PokerDefs.HANDS_PER_MATCH + ' HANDS', buttons: buttons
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
                CardProfile.setBotLevel('poker', self.levelIdx - 1);
                self.levelIdx--;
                self.level = CardBot.levelName(self.levelIdx);
            }
            self._replay();
        };
        this.confirmBox('TRY AN EASIER TABLE?', 'Bots will play softer (now ' + this.level + ')',
                        function () { go(true); }, function () { go(false); });
    }

})));

PokerTable.SQUEEZE_Y = 132;
PokerTable.FLY       = 0.22;
PokerTable.SNAP      = 0.12;
PokerTable.BEAT      = 0.7;    // 15/09 (anh chot): 0,4 -> 0,7 cho kip doc
PokerTable.BROKE_BB  = 10;      // vi < 10 mu lon la khong du choi tiep
PokerTable.RAISE_W   = 132;     // cot muc cuoc canh nut RAISE
PokerTable.RAISE_H   = 38;
PokerTable.RAISE_GAP = 44;
PokerTable.SHOW_STEP = 1.8;     // cuoi van: moi nguoi ngua bai cach nhau ngan nay (28/09: 1,1 -> 1,8, anh che nhanh qua)
PokerTable.SWEEP_WAIT = 0.5;    // 28/09 (anh chot): xu cham ban -> nghi ngan nay -> ca ban bay ve POT
PokerTable.FOCUS_SCALE = 1.1;   // 28/09: so bai - nam la cua bo dang lat phong to ngan nay, la khac toi di
PokerTable.TOAST_HOLD = 1.6;    // 29/09: thong bao ngan chiem dong huong dan bao lau
// 17/09 (anh chot): la lam nen bo cao nhat nhuom XANH LA, khong phai hong -
// hong doc nhu mot canh bao. Dung dung sac xanh cua bo thu 3 trong `TgKit.MELD_COL`.
PokerTable.BEST_COL = cc.color(110, 230, 140, 84);

PokerTable.SHOW_END  = 1.9;     // ...roi dung them truoc khi bao nguoi thang (17/09: +1 s)
// 16/09 (anh chot): moi hanh dong mot mau, nhin nhan la biet ngay.
// 16/09 (anh soi lan hai): 255,238,140 van nhot nhat - doi sang VANG TUOI.
PokerTable.POT_COL = cc.color(255, 226, 50);
PokerTable.ACT_COL = {
    // 16/09 (anh chot): dong bo voi MAU NUT o hang duoi - CALL nut xanh la thi
    // nhan xanh la, RAISE nut cam thi nhan cam, FOLD thi trang xam.
    plain: cc.color(255, 255, 255),
    blind: cc.color(130, 190, 255),   // mu nho / mu lon - xanh duong nhat
    check: cc.color(206, 212, 222),   // check - xam sang
    call:  cc.color(110, 228, 138),   // theo - xanh la (nut 'green')
    raise: cc.color(255, 178, 70),    // to - cam (nut 'orange')
    allin: cc.color(255, 232, 110),   // tat tay - vang
    fold:  cc.color(214, 218, 226)    // bo bai - trang xam
};
PokerTable.Z_CARD  = 20;
PokerTable.Z_LABEL = 60;

(function () {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
PokerTable.RULES_PAGES = [
        { title: 'HOW A HAND RUNS',
          head: [
            { h: '1. THE CARDS' },
            { t: 'Texas Hold\'em. You get 2 cards of your own, the table gets 5 shared ones. Make the best 5-card hand out of those 7 - or make everyone else fold.' },
            { lab: 'YOUR CARDS', cards: [C(3, 0), C(2, 0)], note: 'pocket aces' },
            { lab: 'THE TABLE', cards: [C(0, 0), C(1, 9), C(2, 5), C(3, 12), C(1, 1)],
              note: 'flop 3, then turn 1, then river 1' }
          ],
          tail: [
            { h: '2. BETTING' },
            { t: 'Small and big blind are posted before the deal, then four rounds: PREFLOP, FLOP, TURN, RIVER. CHECK when nothing is owed, CALL to match, RAISE to add (MIN, 1/2 POT, POT, ALL IN), FOLD to give up the hand.' }
          ] },

        { title: 'HAND RANKS',
          head: [
            { h: '3. HAND RANKS' },
            { t: 'Weakest to strongest. Your current best hand always shows under your cards.' }
          ],
          blocks: [
            [ { lab: 'PAIR', cards: [C(0, 8), C(1, 8)], note: 'two of a rank' },
              { lab: 'TWO PAIR', cards: [C(0, 8), C(1, 8), C(2, 3), C(3, 3)], note: 'two pairs' },
              { lab: 'THREE OF A KIND', cards: [C(0, 8), C(1, 8), C(2, 8)], note: 'three of a rank' },
              { lab: 'STRAIGHT', cards: [C(0, 3), C(1, 4), C(2, 5), C(3, 6), C(1, 7)],
                note: 'five in a row' } ],
            [ { lab: 'FLUSH', cards: [C(2, 2), C(2, 5), C(2, 7), C(2, 9), C(2, 0)],
                note: 'five of one suit' },
              { lab: 'FULL HOUSE', cards: [C(0, 8), C(1, 8), C(2, 8), C(0, 3), C(1, 3)],
                note: 'a triple + a pair' },
              { lab: 'FOUR OF A KIND', cards: [C(0, 11), C(1, 11), C(2, 11), C(3, 11)],
                note: 'four of a rank' },
              { lab: 'STRAIGHT FLUSH', cards: [C(3, 5), C(3, 6), C(3, 7), C(3, 8), C(3, 9)],
                note: 'a straight, one suit' } ]
          ],
          tail: [
            { t: 'Your stack is your coin wallet, up to the buy-in (' + PokerDefs.BUY_IN_BB + ' big blinds) each hand - whatever you win or lose goes straight to it after every hand. A match is ' +
                 PokerDefs.HANDS_PER_MATCH + ' hands; most coins won over the match takes ' + TgKit.MATCH_REWARD.win +
                 ' coins. Bots re-buy when short. Out of coins? Daily support waits in the lobby.' }
          ] }
    ];
})();

PokerTable.RULES = [
    'Texas Hold\'em against bots. Two hole cards, five community cards, best',
    'five-card hand wins the pot. Blinds, four betting rounds, side pots on',
    'all-in. Your stack is your coin wallet. Most coins won over ' + PokerDefs.HANDS_PER_MATCH +
        ' hands takes ' + TgKit.MATCH_REWARD.win + ' coins.'
];
