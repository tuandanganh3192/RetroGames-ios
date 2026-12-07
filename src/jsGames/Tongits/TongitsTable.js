/**
 * Tongits - TongitsTable.js - ban choi ngang 3 ghe.
 *
 * Khung 800x500 NGANG. `cc.ResolutionPolicy.FIXED_HEIGHT` do GUIs.js dat san,
 * nen chieu CAO luon dung 500 con chieu RONG thay doi theo may (may that 889).
 * Luat #570: moi phep tinh be ngang doc `cc.winSize.width`, khong bao gio doc
 * `TongitsDefs.W` - hang so do chi de doi chieu voi tai lieu.
 *
 * -- MOT MAP SPRITE DUY NHAT --------------------------------------------------
 *
 * `this.sp` la tu dien cardId -> CardSprite cho MOI la NGUA tren man: tay nguoi
 * choi, bo tren ban, la tren bai. Mot la di tu tay xuong bo thi van la DUNG cai
 * sprite ay, chi doi toa do - nen hoat canh "bay xuong bo" co san ma khong phai
 * viet rieng mot duong nao. Dung hai bo sprite (mot cho tay, mot cho bo) la thu
 * da lam TonkTable phinh len gap doi.
 *
 * Tay bot thi NGUOC LAI: chung vo danh, chi la mot nam la up dem theo so luong,
 * nen giu trong `this.oppSp[seat]` va khong vao `this.sp`.
 *
 * -- BA VIEC CUA TANG NAY, VA MOT VIEC KHONG PHAI ----------------------------
 *
 *   1. Ve trang thai (`_sync*`).
 *   2. Bien cu cham thanh mot NUOC DI hop le roi day qua `_apply`.
 *   3. Dieu phoi nhip: dong ho, bot nghi, hoat canh, quang cao.
 *
 * KHONG phai viec cua tang nay: luat. Moi cau hoi "co duoc khong" deu hoi
 * `TongitsState` (`legalMoves`, `canFight`, `canDrawDiscard`). Neu o day co mot
 * dong `if` bat chuoc luat, thi mot ngay nao do no se lech voi bo mo phong.
 *
 * -- BAY JSB DA DINH TRONG DU AN ---------------------------------------------
 *
 *   - Khong `drawSolidPoly` (dung `CardTable.roundRect`).
 *   - Khong ve lai DrawNode moi khung. Dong ho chay moi khung nen no la
 *     `cc.LayerColor`, khong phai DrawNode.
 *   - `cc.RepeatForever` nam NGOAI CUNG.
 *   - Back cung bat o `onKeyReleased` - da lam san trong CardTable.
 *   - Moi nhan tren man la ASCII thuan (font_helve chi co 246 codepoint).
 *   - JSB NUOT im moi ngoai le trong `onTouchEnded` -> boc try/catch + cc.log.
 */

/**
 * 03/11 (reskin FIESTA GRANDE): `TongitsFiesta.table` (TongitsFiestaTable.js / TongitsFiestaShow.js) GHI DE ham cung
 * ten o day; ban goc giu lai duoi ten `_pt<ten>` (vd `_pt_resultPanel`) cho ban Fiesta goi ve khi chi them mot buoc.
 * Khong co file ao (ban live) thi bang tron rong - ban choi y nhu cu.
 */
var TongitsTable = CardTable.extend(TgKit.mix((function (o) {
    var mix = (typeof TongitsFiesta !== 'undefined' && TongitsFiesta.table) ? TongitsFiesta.table : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_pt' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    ctor: function (scene, opts) {
        opts = opts || {};
        this._super({
            portrait: false,
            title: 'TONGITS',
            font: TonkUi.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });
        // Vo Tongits Go (TgKit): nen anh, nut X + vi coin sprite, bo dai HUD.
        this._tgSkin();
        this.rulesText = TongitsTable.RULES;
        this.rulesPages = TongitsTable.RULES_PAGES;

        this.scene    = scene;
        this.levelIdx = (opts.level === undefined)
            ? CardProfile.autoLevel('tongits') : opts.level;
        this.level    = CardBot.levelName(this.levelIdx);
        this.stake    = opts.stake || TongitsDefs.STAKE_DEFAULT;

        // Hat giong theo dong ho - cho DUY NHAT lay ngau nhien tu ngoai. Tu day
        // tro xuong moi thu di qua CardRng, nen chep lai so nay la dung lai duoc
        // nguyen tran khi di tim loi.
        this.seed = (Date.now() & 0x7fffffff) | 1;

        this.state = null;
        this.bots  = [null, null, null];
        this.names = ['YOU', 'BOT A', 'BOT B'];
        this.avKeys = ['avatar_me'];

        this.sp     = {};      // cardId -> CardSprite (moi la NGUA)
        this.oppSp  = [[], [], []];
        this.sel    = [];      // cardId dang chon
        this.grp    = {};      // cardId -> chi so nhom trong tay (tu GinMeld.best)
        this.meldRect = [];    // o cham cua tung bo tren ban

        this.busy     = true;
        this.fighting = false;
        this.drag     = null;

        this.peekLeft    = 1;  // rewarded "xem tay mot bot 1 luot" - 1 lan/van
        this.unblockLeft = 1;  // rewarded "coi trang thai bi de"   - 1 lan/van
        this.rebuyLeft   = 1;  // rewarded "het chip -> 300 chip"   - 1 lan/tran
        this.tongitsWins = 0;

        this.handsSinceAd = 0;
        this.lastAdMs     = 0;

        this._build();
        // Dot 12: SAU _build (banner goi _layout ngay khi gan).
        this._tgInit(TongitsDefs, 'tongits');
        this._newMatch(!!opts.resume);
    },

    /* ===================================================================== *
     * 1. DUNG KHUNG TINH (vo Tongits Go - TgKit)
     * ===================================================================== */

    _build: function () {
        var self = this, i;

        // Vien sang: bo dang nhan la keo. Ve lai khi DOI, khong moi khung.
        this._dnHot = new cc.DrawNode();
        this.addChild(this._dnHot, 3);

        // Vung noc / bai thai: o nen + khung sang + mui ten nhun (den luot rut).
        // 14/09 (anh chot lai): GIU o nen mo co gach ngan (pile_zone), chi bo
        // hai o trang duoi noc/bai.
        this._pileZone = TonkUi.slice('pile_zone', 10, 10);
        this.addChild(this._pileZone, 1);
        this._slotStock = TonkUi.sprite('slot_card');
        this._slotDisc = TonkUi.sprite('slot_card');
        this._slotStock.setVisible(false);
        this._slotDisc.setVisible(false);
        this.addChild(this._slotStock, 1);
        this.addChild(this._slotDisc, 1);
        // 14/09 (anh soi): vien vang ve bang DrawNode KHOP DUNG la (anh pile_glow
        // co le trong, lech voi la); nhap nhay bang fade.
        this._glowStock = new cc.DrawNode();
        this._glowDisc = new cc.DrawNode();
        this._glowStock.setVisible(false);
        this._glowDisc.setVisible(false);
        this.addChild(this._glowStock, TongitsTable.Z_CARD + 5);
        this.addChild(this._glowDisc, TongitsTable.Z_CARD + 5);
        this._arrStock = TonkUi.icon('arrow_down', 30, 35);
        this._arrDisc = TonkUi.icon('arrow_down', 30, 35);
        this._arrStock.setVisible(false);
        this._arrDisc.setVisible(false);
        this.addChild(this._arrStock, TongitsTable.Z_LABEL);
        this.addChild(this._arrDisc, TongitsTable.Z_LABEL);


        // Ba ghe: 0 = nguoi choi (goc duoi trai, to), 1-2 = bot (hai goc tren).
        this._seat = [];
        for (i = 0; i < TongitsDefs.PLAYERS; i++) {
            // count:false - khong hien so la cua doi thu canh avatar (11/09).
            this._seat.push(TgKit.seat(this, { me: (i === 0), font: TonkUi.FONT, count: false, align: 'avatar' }));
        }
        this._seat[0].show(true);
        this._seat[0].setName('YOU', TgKit.seatColor(0));

        // Nhan trang thai BURNED / BLOCKED cua tung ghe (tag_plate + chu mau).
        this._status = [];
        for (i = 0; i < TongitsDefs.PLAYERS; i++) {
            var tg = new cc.Node();
            tg.plate = TonkUi.slice('tag_plate', 74, 20);
            tg.addChild(tg.plate, 0);
            tg.lb = TonkUi.text('', 11, { color: TgKit.c(TongitsDefs.C.burned) });
            tg.addChild(tg.lb, 1);
            tg.setVisible(false);
            this.addChild(tg, 8);
            this._status.push(tg);
        }

        this._lb = {};
        this._lb.match  = this._text('', 14, 0, TongitsDefs.C.ink2);
        this._lb.stake  = this._text('', 14, 0, TongitsDefs.C.ink2);
        this._lb.meldHd = this._text('', 13, 0.5, TongitsDefs.C.ink2);
        this._lb.meldHd.setVisible(false);

        // Nhan noi tren tung bo: [YOU] / [NORA]. Dung lai giua cac lan ve.
        this._lbMeld = [];

        // Huy hieu DIEM tay o goc phai, ngang tam la bai (nhu Tonk).
        this._ptsBadge = TonkUi.icon('pts_badge', 62, 52);
        this.addChild(this._ptsBadge, TongitsTable.Z_LABEL);
        this._lbPtsCap = TonkUi.text('PTS', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsCap, TongitsTable.Z_LABEL + 1);
        this._lbBadge = TonkUi.text('0', 21, { color: TgKit.c(TongitsDefs.C.gold) });
        this.addChild(this._lbBadge, TongitsTable.Z_LABEL + 1);
        this._lbPtsFull = TonkUi.text('POINTS', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsFull, TongitsTable.Z_LABEL + 1);

        // BON NUT NUOC DI mot hang ngang giua khung bo va tay bai, moi nut mot
        // mau (anh gop y 11/09); hai nut quang cao (PEEK / UNBLOCK) tach ra ben
        // phai khung bo, deo huy hieu video (luat #183/#593).
        this._btns = {};
        this._btns.meld = TgKit.button(this, 'MELD', 124, 42, function () {
            self._onButton('meld');
        }, null, { skin: 'green' });
        this._btns.sapaw = TgKit.button(this, 'SAPAW', 124, 42, function () {
            self._onButton('sapaw');
        }, null, { skin: 'purple' });
        this._btns.fight = TgKit.button(this, 'FIGHT', 124, 42, function () {
            self._onButton('fight');
        }, null, { skin: 'orange' });
        this._btns.discard = TgKit.button(this, 'DISCARD', 124, 42, function () {
            self._onButton('discard');
        }, null, { skin: 'yellow' });
        // 20/09: PEEK va UNBLOCK cung rong 124 (truoc 112). 'UNBLOCK' o co 16
        // khong vua 112, ma hai nut nay nam chung mot cot ben phai nen phai
        // BANG NHAU - lech be ngang trong mot cot doc la thay ngay.
        this._btns.peek = TgKit.button(this, 'PEEK', 124, 40, function () {
            self._onButton('peek');
        }, null, { skin: 'blue', icon: 'icon_eye', size: 16 });
        // 20/09 (anh: "text hoi be va thap"): co **12 -> 14**, va nut rong ra
        // 112 -> 124 cho vua.
        //
        // Vi sao khong phai 16 nhu PEEK: 'UNBLOCK' co BAY ky tu, PEEK co bon.
        // O co 16 cum [huy hieu 24 + khe 16 + chu ~81] = 121 don vi, trong khi
        // long nut 124 chi cho 112 - chu se tran ra vien. 14 ra ~111, vua.
        //
        // Cai anh doi la KHE bang PEEK, va cai do khong con phu thuoc co chu
        // nua: `GAP` ben TonkUi quyet dinh, y het nut PEEK.
        this._btns.unblock = TgKit.button(this, 'UNBLOCK', 124, 40, function () {
            self._onButton('unblock');
        }, null, { skin: 'blue', ad: true, size: 14 });
        this.tagZ = TongitsTable.Z_CARD + 300;
        // SORT (TgKit._tgSort): giu bo dang xep, bo sang trai, le theo chat/bac.
        this._btnSort = TonkUi.iconButton(this, 'btn_sort', 60, function () {
            if (self.state && !self.fighting) self._tgSort();
        }, TongitsTable.Z_LABEL);

        this._clockBuild();
        this._layout(0);
        this._initTouch();
    },

    /**
     * Bo tri. `topPad` la chieu cao THAT cua banner (neo TREN o khung ngang).
     *
     * Khong DICH ca ban xuong ma BOP: lay mep tren hang tay bai lam moc co dinh
     * roi co moi khoang cach phia tren lai theo he so `s`. Dich thang xuong thi
     * bat ky banner nao cung day khu bo de len tay bai.
     *
     * Bo cuc theo Tonk (anh gop y 11/09): ghe bot hai goc tren cung hang voi
     * noc/bai; dong luot o giua; khung bo tren ban o giua man; hang bon nut; tay
     * bai bam day; nguoi choi = avatar to goc duoi trai + huy hieu PTS goc phai.
     */
    _layout: function (topPad) {
        var i, self = this;
        this.topPad = topPad || 0;

        // HUD cua CardTable an het (TgKit); nut X va vi coin cua vo tut theo banner.
        if (this._hud) this._hud.setPositionY(-this.topPad);
        if (this._tgClose) this._tgClose.setPosition(28, this.H - 26);   // 14/09: nut menu o goc, khong tut theo banner
        if (this._coinPill) this._coinPill.node.setPositionY(-this.topPad);

        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        var cx = W / 2;

        var B = TongitsTable.SQUEEZE_Y;
        var avail = H - B;
        var s = (avail - this.topPad) / avail;
        if (s > 1) s = 1;
        if (s < 0.70) s = 0.70;    // san 0,70: co mediation tra banner 90 diem
        this.us = s;
        function Y(y0) { return B + (y0 - B) * s; }

        // Tay nguoi choi bam mep duoi, giua man; hai ben chua avatar (trai) va
        // huy hieu PTS (phai).
        this.handY  = 56;
        this.handS  = 0.98;       // 12/09: la tren tay to hon, hoi de len nhau
        this.handL  = 120;
        this.handR  = W - 92;

        // Hang nut giua khung bo va tay bai. 14/09: day cao (132 -> 150) de la
        // dang chon nhac len khong de vao nut; bo cua minh va noc/bai len theo.
        this.btnY = 150;

        // 11/09 (anh chot): NOC/BAI o chinh giua khu ban; bo cua minh mot hang
        // TO ngay tren hang nut (khong khung); bo cua bot to hon, canh la up cua
        // no; hai ghe bot cao hon nua tren.
        this.midY  = Y(320);
        this.midS  = 0.74 * s;    // 12/09: la tren ban to han ra (anh gop y)
        var mw = CardSprite.W * this.midS, mh = CardSprite.H * this.midS;
        this.stockX = cx - mw / 2 - 26;
        this.discX  = cx + mw / 2 + 26;
        this.toastY = this.midY - 8;
        // Dong huong dan DUOI noc/bai (anh gop y 12/09: mui ten tren noc che chu).
        this.lineY  = this.midY - mh / 2 - 24;   // 12/09: ha thap them mot chut
        // `boxY` chi con dung lam moc "tha cao hon = bo la" (_dropCard).
        this.boxY   = this.midY - mh / 2 - 6;

        // Hai ghe bot: nua tren, avatar phia ngoai, la up phia trong.
        this.seatY = Y(384);   // 16/09: 404 -> 384, ten bot trai khong con de len nut MENU
        this.oppS  = 0.50;
        // 14/09 (anh chot): ten TREN / tien DUOI thang tam avatar (align 'avatar'),
        // ghe dich vao 100 de bang tien 100 rong khong lot mep man.
        this._seat[1].place(100, this.seatY, 1, s);
        this._seat[2].place(W - 100, this.seatY, -1, s);
        this._seat[1].show(true);
        this._seat[2].show(true);
        this._status[1].setPosition(this._seat[1].ax, this.seatY - 58 * s);
        this._status[2].setPosition(this._seat[2].ax, this.seatY - 58 * s);

        // Ghe nguoi choi: goc duoi trai, avatar to, bang YOU duoi, chip tren.
        this._seat[0].placeMe(50, 82);   // 16/09: 58 -> 50, chua cho nut emoji khong de vao tay bai
        this._status[0].setPosition(this._seat[0].ax, 170);

        // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
        this._tgCoinTopRight();
        // 21/09 (anh chot): hai dong STAKE / HAND vao BANG THONG TIN nen den
        // (TgKit._tgInfoLeft) nhu Spades. Hai nhan cu an di.
        this._lb.match.setVisible(false);
        this._lb.stake.setVisible(false);
        this._infoX = 10;
        this._infoTop = Y(262);
        this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 1);

        // KHU BO theo chu: zone[i] = { x0, x1, yTop, rowH, rows, S, rtl }.
        this.meldS = 0.68 * s;    // 14/09: bo ha cua minh nho lai (anh chot)
        // 14/09 (anh chot): bo cua bot NHO hon (0,66 -> 0,54), toi da 3 hang, buoc
        // hang tinh sao cho hang cuoi van nam TREN khu bo cua minh du bot ha 3 bo;
        // be ngang thi _syncMelds ep buoc la cho vua khu, khong tran ra noc.
        // 14/09 (anh chot): bo cua bot NHO (0,42), MOI BO MOT HANG can ve phia
        // bot, 4 hang; buoc hang tinh de hang thu 4 van nam TREN bo cua minh.
        // 15/09 (anh chot): bo cua bot to them (0,42 -> 0,52).
        var zS = 0.52 * s, zch = CardSprite.H * zS;
        var inL = this._seat[1].fx + 52 * s + 6;
        var inR = this._seat[2].fx - 52 * s - 6;
        this.zone = [];
        this.zone[0] = { x0: 150, x1: W - 124, yTop: Y(214),
                         rowH: CardSprite.H * this.meldS + 10, rows: 1, S: this.meldS };
        var myTop = Y(214) + CardSprite.H * this.meldS / 2 + 6;   // mep tren bo cua minh
        // 21/09 (anh soi): "khi minh ha bo thi bo de vao bang thong tin ben
        // trai". Khu bo cua minh bat dau tu x 150 ma bang rong 190 (het o 200),
        // nen bang phai nam TRON tren mep tren bo cua minh: day bang = myTop + 4.
        // Goi lai `_tgInfoLeft` de bang doi cho (cung so hang thi khong dung lai).
        var infoCard = this._tgInfoLeft(this._infoRows(), 1);
        this._infoTop = myTop + 4 + infoCard.h;
        this._tgInfoLeft(this._infoRows(), 1);
        // 17/09 (anh chot lai): DUNG BA HANG, hang tren cung chua HAI bo, va buoc
        // hang LUON du mot la (zch + 6) de hai hang khong bao gio de len nhau.
        // Truoc day co dinh BON hang roi bop buoc hang cho vua -> buoc hang tut
        // con ~0,6 chieu cao la (cac bo de len nhau) va hang thu tu con thoc xuong
        // dung khu bo cua nguoi choi. Thieu cho ngang thi bop buoc LA, khong them hang.
        var botRows = 3;
        var zrowH = zch + 6;
        // Moc hang tren cung phai du cao de hang duoi cung con nam TREN khu bo cua minh.
        var botTop = Math.max(this.seatY + 6, myTop + zch / 2 + (botRows - 1) * zrowH);
        // 18/09 (anh soi): day hang TREN CUNG dang cham vao o nen cua cum noc/bai
        // (`pile_zone` cao `mh + 32`, tuc mep tren o `midY + mh/2 + 16`). Nang moc
        // hang len cho du mot khe 8 diem.
        botTop = Math.max(botTop, this.midY + mh / 2 + 16 + zch / 2 + 8);
        botTop = Math.min(botTop, this.H - 8 - zch / 2);
        this.zone[1] = { x0: inL, x1: this.stockX - mw / 2 - 12,
                         yTop: botTop, rowH: zrowH, rows: botRows, S: zS };
        this.zone[2] = { x0: this.discX + mw / 2 + 12, x1: inR,
                         yTop: botTop, rowH: zrowH, rows: botRows, S: zS, rtl: true };

        // Hang bon nut: MELD, SAPAW, FIGHT, DISCARD (DISCARD xa nhat ben phai).
        var bw = 124, gap = 10;
        var rowW = 4 * bw + 3 * gap;
        var x0 = cx - rowW / 2 + bw / 2;
        this._btns.meld.setPosition(x0, this.btnY);
        this._btns.sapaw.setPosition(x0 + (bw + gap), this.btnY);
        this._btns.fight.setPosition(x0 + 2 * (bw + gap), this.btnY);
        this._btns.discard.setPosition(x0 + 3 * (bw + gap), this.btnY);
        // Hai nut quang cao cot phai, tren huy hieu PTS; nut SORT ngay tren PTS.
        // 15/09 (anh chot lan 4): cot nut phai CAO len, can giua truc doc cua ban.
        // Rong 124 nen tam lui vao 68 de mep phai van cach vien 6 diem nhu cu.
        this._btns.peek.setPosition(W - 68, Y(276));
        this._btns.unblock.setPosition(W - 68, Y(228));
        // 14/09 (anh chot): SORT xuong ngang tam la bai, huy hieu POINTS len tren.
        this._btnSort.setPosition(W - 46, this.handY - 4);

        var bxg = W - 44, byg = this.handY + 78;   // 14/09: thap hon mot chut (anh chot)
        this._ptsBadge.setPosition(bxg, byg);
        this._lbPtsCap.setPosition(bxg, byg + 20);
        this._lbBadge.setPosition(bxg, byg - 5);
        this._lbPtsFull.setPosition(bxg, byg - 31);   // chu POINTS sat icon hon

        // Vung noc / bai thai: o nen mo co gach ngan om ca hai chong.
        var IS = TonkUi.IMG.slot_card;
        if (this._pileZone) this._pileZone.removeFromParent(true);
        this._pileZone = TonkUi.slice('pile_zone', (this.discX - this.stockX) + mw + 40, mh + 32);
        this._pileZone.setPosition(cx, this.midY);
        this.addChild(this._pileZone, 1);
        // 20/09: node moi mac dinh la HIEN - phai khoi phuc trang thai that,
        // khong thi o nen tu nhien hien lai moi lan bo cuc doi (banner len
        // xuong, xoay man) ngay giua man dang tim nguoi.
        this._pileZone.setVisible(!!this._pileShown);
        this._slotStock.setScaleX(mw / IS.w); this._slotStock.setScaleY(mh / IS.h);
        this._slotDisc.setScaleX(mw / IS.w);  this._slotDisc.setScaleY(mh / IS.h);
        this._slotStock.setPosition(this.stockX, this.midY);
        this._slotDisc.setPosition(this.discX, this.midY);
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
        // KHONG attachBanner (anh chot 11/09, giong Tonk #601): ban Tongits
        // an het chieu cao, banner chi lam bop bo cuc. onBannerHeight/_layout
        // giu nguyen, chay dung voi topPad = 0.
    },

    onExit: function () {
        this._clockStop();
        this.detachBanner();
        this._super();
    },

    canLeaveFreely: function () {
        // Van dang do van HOI truoc khi thoat, nhung ban luu giu lai - nen loi
        // canh bao phai noi dung su that.
        return !this.state || this.state.isHandOver();
    },

    /** Bo cuoc giua van Tongits = thua mot van thuong = dung muc cuoc. */
    _tgHandRisk: function () { return this.stake | 0; },

    /* ===================================================================== *
     * 2. DONG HO
     * ===================================================================== */

    update: function (dt) { this._clockTick(dt); },

    /** Het gio: di mot nuoc an toan chu khong bo luot (bo luot khong co trong luat). */
    _autoPlay: function () {
        if (this.busy || !this.state || this.state.isHandOver()) return;
        var st = this.state;
        var moves = st.legalMoves(0);
        if (!moves.length) return;
        var i, pick = null;

        if (st.phase === 'DRAW') {
            for (i = 0; i < moves.length; i++) {
                if (moves[i].t === 'DRAW_STOCK') { pick = moves[i]; break; }
            }
            if (!pick) pick = moves[0];
        } else {
            // Bo la LE nang nhat (14/09: khong pha bo dang co tren tay - truoc do
            // het gio la vut ca Q trong bo Q-Q-Q); khong con la le thi moi toi bo.
            var loose = GinMeld.best(st.hands[0]).loose || [], bestV = -1, bestAny = -1, pickAny = null;
            for (i = 0; i < moves.length; i++) {
                if (moves[i].t !== 'DISCARD') continue;
                var v = CardDefs.deadwoodValue(moves[i].c);
                if (v > bestAny) { bestAny = v; pickAny = moves[i]; }
                if (loose.indexOf(moves[i].c) >= 0 && v > bestV) { bestV = v; pick = moves[i]; }
            }
            if (!pick) pick = pickAny || moves[0];
        }
        this._apply(pick, 0);   // 14/09: khong toast TIME UP (anh chot)
    },

    /* ===================================================================== *
     * 3. TRAN / VAN
     * ===================================================================== */

    _newMatch: function (resume) {
        var i;
        var saved = null;   // dot 12: bo "choi tiep" - roi ban la mat tien trinh
        var st = saved ? TongitsState.restore(saved) : null;

        if (st) {
            this.state = st;
            this.stake = st.stake;
            if (saved.lv !== undefined) {
                this.levelIdx = saved.lv;
                this.level = CardBot.levelName(this.levelIdx);
            }
            this.lastAdMs = saved.adMs || 0;
            cc.log('TONGITS: chay tiep van do, van ' + st.handNo + '/' + st.matchHands);
        } else {
            TongitsTable.clearSave();
            this.state = new TongitsState(this.seed, { stake: this.stake, coins0: CardProfile.coins() });
            this._tgRigHook(this._tgDealMap());
            this.state.newHand();
        }
        // Coin that di theo state chi de CAT khoan phai tra (TongitsState._pay).
        this._tgGoldSync();
        this.edgeLeft = 1;

        // Bo nho dem cua GinMeld an theo TAY BAI, khong an theo van - nhung no co
        // tran, va tran giua tran thi mot van dai bi dung khung. Xoa o day cho
        // no bat dau moi tran voi bang sach (yeu cau rieng cua brief).
        GinMeld.resetMemo();
        this._handOrder = this.state.hands[0].slice();   // 14/09: chia theo thu tu nhan, sort SAU
        this._sugg = null; this._suggOn = false; this._sapawMark = null;

        // Moi bot mot hat giong khac nhau (08-BOT-CHUNG §2): cung hat thi hai bot
        // cung cap se di GIONG HET nhau moi khi ban giong nhau, va nguoi choi doc
        // ra ngay la chi co mot doi thu duoc nhan ba.
        var personas = CardBot.pickPersonas(TongitsDefs.PLAYERS, this.state.seed);
        this.bots = [null, null, null];
        for (i = 1; i < TongitsDefs.PLAYERS; i++) {
            this.bots[i] = new TongitsBot(
                this.level, (this.state.seed ^ (0x9E3779B1 * i)) | 0, personas[i]);
        }

        // Ten + avatar dung gioi tinh, rut theo hat giong cua TRAN (van do khoi
        // phuc van gap lai dung ba nguoi cu).
        // Dot 12: ghep tran gia - doi thu o lai / nguoi moi vao, ghe trong thi quay tim.
        var first = !this._tgIds;
        var id = TgKit.rejoinIdentities(this._tgIds, this.state.seed, TongitsDefs.PLAYERS);
        this._tgIds = id;
        this.names = id.names;
        this.avKeys = id.avKeys;
        TonkUi.setAvatars(this.avKeys);
        for (i = 1; i < TongitsDefs.PLAYERS; i++) {
            this._seat[i].setAvatar(this.avKeys[i]);
            this._seat[i].setName(this.names[i], TgKit.seatColor(i));
        }

        var self = this;
        this._resetHandExtras();
        this.busy = true;
        this._handLive = false;
        this._syncButtons();
        // 15/09 (anh soi): ghe co san phai hien DU ten + so ngay khi vao ban;
        // truoc day so chi duoc do o _syncSeats (sau khi chia) nen hien 0.
        for (i = 0; i < TongitsDefs.PLAYERS; i++) this._seat[i].setChips(TongitsTable.gold(this.state.gold[i]));
        this.refreshCoins();
        this._tgHideCenter();
        this._tgMatchmake(first ? TgKit.pickJoiners(TongitsDefs.PLAYERS) : id.changed, function () {
            // 20/09 (anh soi lan ba): "u bai bi xuat hien som, khi hien hand x
            // of y da thay roi". `_rebuildAll` dung lai CA BAN - ke ca u bai va
            // la bai thai - nen no phai duoc don ngay sau do, truoc man chao van.
            self._tgHideCenter();
            // 20/09 (anh soi lan 2): "tongits thieu step hien hand x of y".
            // Dung - van DAU cua tran di qua day chu khong qua `_startHand`,
            // ma chi co `_startHand` moi goi `_tgHandIntro`. Bay game kia deu
            // co bang nay o van dau; rieng Tongits nhay thang vao chia bai.
            // 28/09 (anh soi: "khi start, bai tren tay hien ra truoc khi chia,
            // sau do bien mat"): `_rebuildAll` (dung sprite o cho cuoi cung) truoc
            // day chay TRUOC man chao van nen tay bai lo ra suot "HAND 1 OF y",
            // roi `_tgDealFx` moi giau di de chia. Nay dung bai SAU man chao, ngay
            // truoc khi chia - dung thu tu cua `_startHand`.
            var st2 = self.state;
            var txt = (st2.handNo >= st2.matchHands)
                    ? ('LAST HAND OF ' + st2.matchHands)
                    : ('HAND ' + st2.handNo + ' OF ' + st2.matchHands);
            self._tgHandLbl.setVisible(false);
            self._tgHandIntro(txt, function () {
                if (!self.getParent()) return;
                self._rebuildAll();
                self._tgHideCenter();
                self._tgHandLbl.setVisible(true);
                self._tgPopIn(self._tgHandLbl);
                self._tgDealFx(function () { self._afterDeal(); });
            });
        });
    },

    /**
     * Chia xong (14/09, anh chot): tu XEP THEO BAC - la bay ve cho moi - roi
     * hang nut hien ra va vao luot dau.
     */
    _afterDeal: function () {
        var self = this;
        if (!this.state) return;
        this._autoSort();
        this._syncHand(TgKit.SORT_DUR);
        this.scheduleOnce(function () {
            if (!self.state) return;
            self._handLive = true;
            // 05/11 (v6): `_syncHand` luc tu xep chay khi `_handLive` con false nen nhan SPECIAL chua dan - la da ve cho,
            // dan lai ngay (dur 0) de bo dac biet co nhan tu nuoc dau (luat mien CHAY da tinh tu luc chia).
            self._syncHand(0);
            self._syncButtons();
            self._step();
        }, TgKit.SORT_DUR + 0.1);
    },

    /** Vi tri trong bo bai ma moi ghe nhan (TongitsState.newHand: chia vong tron tu ghe sau nha chia). */
    _tgDealMap: function () {
        var st = this.state, n = TongitsDefs.PLAYERS, out = [], counts = [], i;
        for (i = 0; i < n; i++) { out.push([]); counts.push(i === st.dealer ? TongitsDefs.DEAL_DEALER : TongitsDefs.DEAL_OTHER); }
        var p = 0, seat = (st.dealer + 1) % n, left = 0;
        for (i = 0; i < n; i++) left += counts[i];
        while (left > 0) {
            if (out[seat].length < counts[seat]) { out[seat].push(p++); left--; }
            seat = (seat + 1) % n;
        }
        return out;
    },

    /** Bo sang trai, la le theo SO (anh chot 12/09). */
    _autoSort: function () {
        this._sortMode = 'rank';
        this._handOrder = this._sortHandOrder(this.state.hands[0].slice(), 'rank');
        this._sugg = null; this._suggOn = false; this._sapawMark = null;
    },

    /**
     * Tu xep tay Tongits (de len TgKit._sortHandOrder - TgKit `_tgSort` goi qua `this`). Anh chot 04/11/2026:
     *   - nhom nhu cu (TgKit._tgGroupHand: giu bo dang xep + GinMeld.best + ghep la le - it diem le nhat);
     *   - run cung chat NOI TIEP gop lai (TongitsState.joinRuns): 2..K ro = MOT nhom 12 la, khong cat 3-3-3;
     *   - bo DAC BIET (TongitsState.specialMelds: tu quy, day >= 5 la cung chat) gom thanh MOT nhom (bo dai truoc, la
     *     trung giua hai bo dac biet thi bo dai giu) - mien la KHONG lam tang diem le; tang thi giu cach it diem hon va
     *     nhan SPECIAL dan len nhom giu nhieu la cua bo nhat (`_syncHand`).
     * Bam doi vao la trong nhom van ha ca nhom (legalMoves co ca run dai - CardAI.allMelds).
     */
    _sortHandOrder: function (order, mode) {
        var self = this, i;
        var val = function (c) { var r = c % 13; return (r >= 10) ? 10 : r + 1; };
        var build = function (sp) {
            var used = {}, groups = [], rest = [], q, j;
            for (q = 0; q < sp.length; q++) {
                var free = true;
                for (j = 0; j < sp[q].cards.length; j++) if (used[sp[q].cards[j]]) free = false;
                if (!free) continue;
                groups.push(sp[q].cards.slice());
                for (j = 0; j < sp[q].cards.length; j++) used[sp[q].cards[j]] = 1;
            }
            for (q = 0; q < order.length; q++) if (!used[order[q]]) rest.push(order[q]);
            var g = self._tgGroupHand(rest), dw = 0;
            for (q = 0; q < g.loose.length; q++) dw += val(g.loose[q]);
            return { groups: TongitsState.joinRuns(groups.concat(g.groups)), loose: g.loose, dw: dw };
        };
        var pick = build([]), sp = TongitsState.specialMelds(order);
        if (sp.length) {
            sp.sort(function (a, b) { return b.cards.length - a.cards.length; });
            var f = build(sp);
            if (f.dw <= pick.dw) pick = f;
        }
        var out = [];
        for (i = 0; i < pick.groups.length; i++) {
            var mi = pick.groups[i].slice();
            if (GinMeld.isRun(mi)) mi.sort(function (a, b) { return (a % 13) - (b % 13); });
            else mi.sort(function (a, b) { return TgKit.suitKey(a) - TgKit.suitKey(b); });
            out = out.concat(mi);
        }
        return out.concat(this._tgSortLoose(pick.loose, mode));
    },

    _resetHandExtras: function () {
        this.peekLeft = 1;
        this.unblockLeft = 1;
        this.sel = [];
        this.drag = null;
        this.fighting = false;
    },

    /** Van moi trong cung mot tran. */
    _startHand: function () {
        var i;
        this.state.rotateDealer();
        this._tgRigHook(this._tgDealMap());
        this.state.newHand();
        this._handOrder = this.state.hands[0].slice();   // 14/09: sort SAU khi chia
        this._clearTags();   // 16/09: nhan bo cua van truoc khong duoc dinh lai
        this._sugg = null; this._suggOn = false; this._sapawMark = null;
        this._handLive = false;
        for (i = 1; i < TongitsDefs.PLAYERS; i++) {
            if (this.bots[i]) this.bots[i].reset();
        }
        this._resetHandExtras();
        // 20/09 (anh chot): o nen giua ban tat cho toi khi bo bai chay
        // (`_tgDealFx` bat len).
        this._tgHideCenter();
        // 14/09 (anh chot): bao "HAND x OF y" giua ban truoc, nhan trai noi len,
        // roi moi bay bai ra.
        var self = this, st = this.state;
        this.busy = true;
        var txt = (st.handNo >= st.matchHands) ? ('LAST HAND OF ' + st.matchHands)
                                               : ('HAND ' + st.handNo + ' OF ' + st.matchHands);
        this._tgHandLbl.setVisible(false);
        this._tgHandIntro(txt, function () {
            if (!self.getParent()) return;
            self._rebuildAll();
            self._tgHideCenter();
            self._tgHandLbl.setVisible(true);
            self._tgPopIn(self._tgHandLbl);
            self._save();
            self._tgDealFx(function () { self._afterDeal(); });
        });
    },

    /** Xoa sach sprite roi dung lai tu state. Dung khi VAO van / khoi phuc. */
    /**
     * 20/09 (anh soi Tonk, loi chung ca nhom): don SACH ban bai - KHAC
     * `_rebuildAll` o cho no khong dung lai gi ca, ban phai TRONG.
     *
     * `_newMatch` chay `_tgMatchmake` ("dang tim nguoi") truoc khi callback goi
     * `_rebuildAll`, nen truoc day chu FINDING PLAYERS de len bai cua tran cu.
     * `TgKit._tgMatchmake` tu goi ham nay o dau. Idempotent.
     */
    _tgWipeBoard: function () {
        var k, i, j;
        for (k in this.sp) {
            if (this.sp[k] && this.sp[k].getParent()) this.sp[k].removeFromParent(true);
        }
        this.sp = {};
        for (i = 0; i < this.oppSp.length; i++) {
            for (j = 0; j < this.oppSp[i].length; j++) {
                if (this.oppSp[i][j].getParent()) this.oppSp[i][j].removeFromParent(true);
            }
            this.oppSp[i] = [];
        }
        if (this._stockSp) { this._stockSp.removeFromParent(true); this._stockSp = null; }
        this._clearTags();
        this._setTurnLine('', '');
    },

    _rebuildAll: function () {
        var k, i, j;
        for (k in this.sp) {
            if (this.sp[k] && this.sp[k].getParent()) this.sp[k].removeFromParent(true);
        }
        this.sp = {};
        for (i = 0; i < this.oppSp.length; i++) {
            for (j = 0; j < this.oppSp[i].length; j++) {
                if (this.oppSp[i][j].getParent()) this.oppSp[i][j].removeFromParent(true);
            }
            this.oppSp[i] = [];
        }
        this._syncAll(0);
    },

    _step: function () {
        var st = this.state;
        if (!st) return;

        if (this.fighting) return;

        if (st.isHandOver()) {
            this._clockStop();
            this._clkKey = '';
            this.busy = true;
            this._hideArrows();
            this._dnHot.clear();
            this._endHand();
            return;
        }

        // Khoa dong ho = ghe dang di + PHA neu la nguoi choi. Bot chay MOT dong
        // ho cho ca luot (boc + ha + sapaw + bo la) nen khoa cua no khong mang
        // pha - `_step` chay lai giua luot thi vanh dem di tiep tu cho dang do.
        // Dong ho nhu Tonk (anh chot 11/09): bot cung chay dung vanh 12 s boc /
        // 24 s hanh dong cua nguoi, nhung DI SOM sau `_botT` 2,4-5,2 s chia cho
        // cac nuoc trong luot - vanh dem doc ra la "no dang nghi", khong phai
        // "no chi co 3 giay".
        var key = st.turn + ':' + st.phase;
        if (key !== this._clkKey) {
            this._clkKey = key;
            if (st.turn === 0 && st.phase === 'DRAW') this._computeSuggest();
            this._clockStart(st.turn, (st.phase === 'DRAW')
                ? TongitsDefs.USER_DRAW_SEC : TongitsDefs.USER_ACTION_SEC);
            if (st.turn !== 0 && st.phase === 'DRAW') {
                this._botT = TongitsDefs.BOT_TURN_MIN + Math.random() *
                    (TongitsDefs.BOT_TURN_MAX - TongitsDefs.BOT_TURN_MIN);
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
        var self = this;
        var st = this.state;
        var seat = st.turn;
        var moves = st.legalMoves(seat);
        if (!moves.length) {
            cc.log('TONGITS: ghe ' + seat + ' khong con nuoc di, pha = ' + st.phase);
            return;
        }

        var view = TongitsAI.viewFor(st, seat);
        var d;
        try {
            d = this.bots[seat].decide(view, moves);
        } catch (e) {
            cc.log('TONGITS: bot ghe ' + seat + ' nem loi: ' + e);
            d = { move: moves[moves.length - 1], delayMs: 400 };
        }
        if (!d || !d.move) d = { move: moves[moves.length - 1], delayMs: 400 };

        // Nhip nghi lay tu DONG HO chu khong tu `d.delayMs`: vanh dem la mot loi
        // hua - het vanh thi bot phai di. `delayMs` dai hon ngan gio con lai thi
        // vanh tat truoc ma ban van dung im, doc ra nhu game treo.
        var rem = this._botT || 3.0;
        var f;
        if (d.move.t === 'DRAW_STOCK' || d.move.t === 'DRAW_DISCARD') f = 0.35;
        else if (d.move.t === 'MELD' || d.move.t === 'SAPAW')         f = 0.30;
        else if (d.move.t === 'FIGHT')                                f = 0.60;
        else                                                          f = 0.95;
        this._botT = Math.max(0.4, rem - rem * f);

        // scheduleOnce chu khong action tren node: nguoi choi thoat giua luc bot
        // dang nghi thi scheduler cua layer bi huy theo layer, con action tren
        // node da go van co duong chay not callback.
        this.scheduleOnce(function () {
            self._apply(d.move, seat);
        }, Math.max(0.05, rem * f));
    },

    /**
     * Ap mot nuoc va chay hoat canh tuong ung, roi di tiep.
     *
     * MOI nuoc cua MOI ghe deu chui qua day, ke ca nuoc cua nguoi choi - nho vay
     * `bot.observe` chac chan duoc goi du cho TUNG bot (08-BOT-CHUNG §3: bo sot
     * mot su kien la bot dem bai lech, loi im lang, chi thay bot dot di).
     */
    _apply: function (move, seat) {
        var self = this, i, ev;
        var st = this.state;

        this.busy = true;
        this.sel = [];
        this.drag = null;
        this._dnHot.clear();

        try {
            ev = st.apply(move);
        } catch (e) {
            cc.log('TONGITS: nuoc di bi tu choi: ' + e);
            this._toast('ILLEGAL MOVE');
            this.busy = false;
            this._syncAll(TongitsTable.FLY);
            this._step();
            return;
        }

        // 16/09 (anh soi "da di xong ma dong ho van dem"): khoa dong ho doi
        // nghia la luot/pha da sang cho khac - tat vanh dem ngay chu khong cho
        // toi luc `_step` chay.
        // Khoa cua Tongits la luot+pha nen bot di nhieu nuoc trong cung mot
        // pha van giu nguyen dong ho (dung y do cu).
        this._clockSync(st.turn + ':' + st.phase);
        for (i = 1; i < TongitsDefs.PLAYERS; i++) {
            if (this.bots[i]) this.bots[i].observe(TongitsAI.viewFor(st, i), ev);
        }
        if (ev.t === 'sapaw') this._sapawMark = { card: ev.card, turns: st.turns };
        this._sugg = null; this._suggOn = false;
        this._hideArrows();

        // Tao truoc sprite cho nhung la VUA lo ra tu tay bot, dat tai ghe cua ho
        // roi de `_syncAll` keo chung xuong dung cho - thanh ra mot duong bay.
        if (seat !== 0) this._spawnFrom(seat, ev);

        this._syncAll(TongitsTable.FLY);
        this._save();

        if (ev.t === 'fight') {
            for (var ew = 1; ew < TongitsDefs.PLAYERS; ew++) if (ew !== ev.seat) this._emoBot(ew, 'wow');
            this._openFight(ev);
            return;
        }

        this.scheduleOnce(function () {
            self._step();
        }, TongitsTable.BEAT);
    },

    /** Sprite cho la vua roi khoi tay BOT: sinh tai ghe bot, up, de no bay ra. */
    _spawnFrom: function (seat, ev) {
        var list = [], i;
        if (ev.t === 'meld' || ev.t === 'draw_discard') list = ev.cards || [];
        else if (ev.t === 'sapaw' || ev.t === 'discard') list = [ev.card];
        var sv = this._seat[seat];
        var x = sv ? sv.fx : this.W / 2;
        var y = sv ? sv.ay : this.seatY;
        for (i = 0; i < list.length; i++) {
            var c = list[i];
            if (this.sp[c]) continue;
            var sp = new CardSprite(c, false);
            sp.setScale(this.oppS);
            sp.setPosition(x, y);
            this.addChild(sp, TongitsTable.Z_CARD);
            this.sp[c] = sp;
        }
    },

    _syncAll: function (dur) {
        if (!this.state) return;
        this._want = {};
        this._syncMelds(dur);
        this._syncPiles(dur);
        this._syncHand(dur);
        this._syncOpp();
        this._reap();
        this._syncSeats();
        this._syncInfo();
        this._syncButtons();
    },

    /** Lay (hoac tao) sprite cua mot la va dua no toi dung cho. */
    _put: function (card, x, y, scale, faceUp, z, dur, srcX, srcY) {
        var sp = this.sp[card];
        if (!sp) {
            sp = new CardSprite(card, !!faceUp);
            sp.setScale(scale);
            sp.setPosition((srcX === undefined) ? x : srcX,
                           (srcY === undefined) ? y : srcY);
            this.addChild(sp, z);
            this.sp[card] = sp;
        }
        this._want[card] = 1;
        // 20/09 (anh soi): "lat la discard roi move sang chong discard va la do
        // bien mat luon". `_put` tai dung sprite cu trong `this.sp`, ma man chia
        // bai vua an no di (`_tgHideCenter`) - dat la len ban ma khong bat hien
        // lai thi la nam dung cho nhung vo hinh. Dat la len ban = la phai hien.
        sp.setVisible(true);
        // La roi khoi tay (xuong bo / bai) thi bo lop phu mau bo; _syncHand tu
        // phu lai cho la con tren tay. Mau nhuom sapaw cung tra ve trang.
        this._tint(sp, false);
        if (sp._shade) sp.setShade(null);
        sp.setLocalZOrder(z);
        if (sp.faceUp !== !!faceUp) sp.flip(!!faceUp);
        sp.setScale(scale);
        if (dur > 0) sp.moveTo(x, y, dur);
        else sp.setPosition(x, y);
        return sp;
    },

    /** Go moi sprite khong con cho dung tren ban. */
    _reap: function () {
        for (var k in this.sp) {
            if (this._want[k]) continue;
            if (this.sp[k] && this.sp[k].getParent()) this.sp[k].removeFromParent(true);
            delete this.sp[k];
        }
    },

    /**
     * Khu BO TREN BAN. Moi bo mot cum, co nhan chu bo phia tren (mau ghe).
     *
     * §4: "Bo tren ban ghi ro [A] / [B] / [TA]" - sapaw len bo cua AI la hai
     * quyet dinh hoan toan khac nhau, nen chu so huu phai doc duoc tu xa.
     */
    _syncMelds: function (dur) {
        var st = this.state, i, j;
        var cur = [], mine = 0;
        for (i = 0; i < this.zone.length; i++) {
            cur.push({ x: this.zone[i].x0, row: 0, n: 0, rowN: 0, fresh: true });
        }
        // Mep TREN cum noc/bai: hang bo nao nam han tren no thi khong vuong gi,
        // duoc chay toi giua ban (xem `clear` ben duoi).
        var pileTop = this.midY + CardSprite.H * this.midS / 2 + 6;
        if (!this._blockMk) this._blockMk = [];

        // Tong be ngang hang bo cua minh (de ep buoc khi qua dai).
        this._myMeldW = 0;
        for (i = 0; i < st.melds.length; i++) {
            if (st.melds[i].owner !== 0) continue;
            var cw0 = CardSprite.W * this.zone[0].S, st0 = Math.max(11, cw0 * 0.42);
            this._myMeldW += cw0 + st0 * (st.melds[i].cards.length - 1) + 10;
        }
        this.meldRect = [];
        for (i = 0; i < st.melds.length; i++) {
            var m = st.melds[i];
            var z = this.zone[m.owner] || this.zone[0];
            var c = cur[m.owner] || cur[0];
            var S = z.S, cw = CardSprite.W * S, ch = CardSprite.H * S;
            var step = Math.max(11, cw * 0.42), pad = 10;
            var w = cw + step * (m.cards.length - 1);
            // Khu bot: quat bai dang ngua (peek / ket van) chiem cho -> lui mep.
            var fan = (m.owner > 0) ? this._oppFanShift(m.owner) : 0;
            var zx0 = z.x0 + (z.rtl ? 0 : fan), zx1 = z.x1 - (z.rtl ? fan : 0);
            // Khu bot: xep tu hang tren xuong, can ve phia bot.
            //
            // 15/09 (anh soi: "hai bo cua bot sat vao nhau qua"): truoc day ep
            // DUNG HAI BO moi hang, nen mot bo 8 la + mot bo nua phai chia nhau
            // ~170 diem be ngang va buoc la bi bop xuong toi 7 - la chong gan het
            // len nhau. Gio xep THEO CHO CON LAI: bo nao khong du cho o phan con
            // lai cua hang thi xuong hang moi (khu bot co 4 hang), chi bop buoc la
            // khi ca MOT HANG TRONG cung khong du.
            if (m.owner > 0) {
                // 17/09 (anh chot lan 2): SUC CHUA CO DINH theo hang, khong xet cho
                // trong nua - hang tren cung DUNG HAI bo, hang 2 va hang 3 moi hang
                // MOT bo (toi da 4 bo). Bo nao khong vua be ngang thi bop buoc LA,
                // khong day xuong hang duoi.
                //
                // 17/09 (anh soi lan 3): chon HANG TRUOC roi moi tinh mep cua hang
                // do - mep phu thuoc vao hang (xem `clear`), nen khong the lay
                // `freshX` tinh san tu truoc nhu ban cu.
                if (c.n === 0) {
                    c.row = 0; c.rowN = 1; c.fresh = true;
                } else {
                    var cap = (c.row === 0) ? 2 : 1;
                    if (c.rowN >= cap && c.row < z.rows - 1) {
                        c.row++; c.rowN = 1; c.fresh = true;
                    } else { c.rowN++; c.fresh = false; }
                }
                c.n++;
            }
            // 17/09 (anh soi: "bo thu 2 hang tren cung da bi don sat du chua ra
            // den mep giua ban"): mep `z.x1` la MEP TRAI CUM NOC/BAI - dung cho
            // nhung hang nam ngang cum do. Hang nao nam HAN BEN TREN cum thi
            // khong vuong gi, cu chay toi giua ban; don la chi khi that su vuot
            // qua diem do.
            var rowY = z.yTop - c.row * z.rowH;
            if (m.owner > 0 && rowY - ch / 2 >= pileTop) {
                if (z.rtl) zx0 = Math.min(zx0, this.W / 2 + 10);
                else zx1 = Math.max(zx1, this.W / 2 - 10);
            }
            if (m.owner > 0 && c.fresh) c.x = z.rtl ? zx1 : zx0;
            // Hang bo cua minh chi co MOT hang: chat thi ep buoc la cho vua.
            if (z.rows === 1 && m.owner === 0 && this._myMeldW > z.x1 - z.x0) {
                var k = (z.x1 - z.x0) / this._myMeldW;
                step = Math.max(9, step * k); pad = Math.max(4, pad * k);
                w = cw + step * (m.cards.length - 1);
            }
            var x, y;
            if (z.rtl) {
                // Khu phai: xep tu mep phai (canh la up cua bot) vao trong.
                if (c.x === z.x0) c.x = zx1;
                if (c.x - w < zx0 && c.row < z.rows - 1 && m.owner === 0) { c.row++; c.x = zx1; }
                // 14/09: khong du cho thi ep buoc la, khong tran ra noc.
                if (c.x - w < zx0 && m.cards.length > 1) {
                    // 15/09: san buoc la 7 -> 0,22 be ngang la (van thay duoc bac + chat).
                    step = Math.max(cw * 0.22, (c.x - zx0 - cw) / (m.cards.length - 1));
                    w = cw + step * (m.cards.length - 1);
                }
                x = c.x - w;
                y = z.yTop - c.row * z.rowH;
                c.x = x - pad;
            } else {
                if (c.x + w > zx1 && c.row < z.rows - 1 && m.owner === 0) { c.row++; c.x = zx0; }
                if (m.owner !== 0 && c.x + w > zx1 && m.cards.length > 1) {
                    step = Math.max(cw * 0.22, (zx1 - c.x - cw) / (m.cards.length - 1));
                    w = cw + step * (m.cards.length - 1);
                }
                x = c.x;
                y = z.yTop - c.row * z.rowH;
            }
            if (m.owner === 0) mine++;

            // Bo BI KHOA fight: la gui do nhuom do cho toi khi het khoa.
            // 15/09 (anh chot lai): danh dau tren bo cua BAT KY AI bi gui - gui ai
            // thi nguoi do bi khoa, nhin bo la biet ngay; va danh dau MOI bo dang
            // bi gui, khong chi bo gui gan nhat (sapawMeld chi nho duoc mot bo).
            var blocked = false;
            if (st.sapawed[m.owner] && st.rules.sapawBlocksFight &&
                st.sapawCards && !st.isHandOver()) {
                var marks = st.sapawCards[m.owner] || [];
                for (j = 0; j < marks.length; j++) {
                    if (m.cards.indexOf(marks[j]) >= 0) { blocked = true; break; }
                }
            }
            var sent = (st.sapawed[m.owner] && st.sapawCards && !st.isHandOver()) ? st.sapawCards[m.owner] : [];
            for (j = 0; j < m.cards.length; j++) {
                var sp = this._put(m.cards[j], x + cw / 2 + j * step, y, S, true,
                                   TongitsTable.Z_CARD + j, dur);
                // 14/09 (anh chot): MOI la bi gui trong luot khoa deu do, va do bang
                // nhuom mat la (setShade) chu khong dan tam mau len.
                if (sent.indexOf(m.cards[j]) >= 0) sp.setShade(cc.color(255, 120, 120));
            }
            var mk = this._blockMk[i];
            if (blocked) {
                if (!mk) {
                    // Icon cam + nhan chu (anh gop y 11/09). 14/09: xep NGANG mot dong va
                    // dat CANH bo (phia giua ban) - khong de len la, khong lan sang hang duoi.
                    mk = new cc.Node();
                    mk.ic = TonkUi.icon('no_fight', 20, 22);
                    mk.addChild(mk.ic, 1);
                    mk.pl = TonkUi.slice('tag_plate', 66, 16);
                    mk.addChild(mk.pl, 0);
                    mk.tx = TonkUi.text('BLOCKED', 9, { color: cc.color(255, 120, 110) });
                    mk.addChild(mk.tx, 2);
                    this.addChild(mk, TongitsTable.Z_CARD + 250);
                    this._blockMk[i] = mk;
                }
                mk.setVisible(true);
                // 14/09 (anh chot lai): dat DE LEN giua bo bi gui, khong de canh.
                // 15/09 (anh chot lan 4): xep DOC nhu ban cu - icon TREN, chu BLOCKED DUOI.
                mk.ic.setPosition(0, 13);
                mk.pl.setPosition(0, -11);
                mk.tx.setPosition(0, -11);
                mk.setPosition(x + w / 2, y);
            } else if (mk) mk.setVisible(false);

            this.meldRect.push({ idx: i, rect: cc.rect(x - 5, y - ch / 2 - 4, w + 10, ch + 8) });
            if (!z.rtl) c.x += w + pad;
        }
        for (i = st.melds.length; i < this._blockMk.length; i++) {
            if (this._blockMk[i]) this._blockMk[i].setVisible(false);
        }
        // Nhan ten chu bo khong can nua: bo nam ngay canh chu cua no.
        for (i = 0; i < this._lbMeld.length; i++) this._lbMeld[i].setVisible(false);
    },

    /** Noc (mot la up + so la con lai in tren la) va la tren cung bai thai. */
    _syncPiles: function (dur) {
        var st = this.state;
        var S = this.midS;

        // Noc: mot la up duy nhat lam bieu tuong, kem so la con lai. Xep chong
        // 15 la up chi de nhin cho day la 15 sprite khong ai cham vao.
        if (!this._stockSp) {
            this._stockSp = new CardSprite(-1, false);
            this.addChild(this._stockSp, TongitsTable.Z_CARD - 1);
        }
        this._stockSp.setScale(S);
        this._stockSp.setPosition(this.stockX, this.midY);
        this._stockSp.setVisible(st.stock.length > 0);
        this._stockBadge(this._stockSp, st.stock.length);

        // Bai: chi giu la TREN CUNG trong `this.sp`; hai la duoi la sprite rieng
        // (TgKit._discardUnder) de lay la tren di thi bai khong trong.
        var up = st.discard[st.discard.length - 1];
        if (up !== undefined) {
            this._put(up, this.discX, this.midY, S, true,
                      TongitsTable.Z_CARD, dur);
        }
        this._discardUnder(st.discard, this.discX, this.midY, S, TongitsTable.Z_CARD - 2);
    },

    /**
     * Tay nguoi choi, TU TACH NHOM bo / le nhu Gin Rummy (§4), moi bo co nhan
     * SET / RUN ben duoi va phu mau nhe (anh gop y 11/09).
     *
     * Nguoi choi Tongits phai tra loi cau "minh dang co bo gi" hai chuc lan mot
     * van. Bat ho tu nhin ra trong 13 la xep lon xon la bat ho lam viec cua may.
     */
    _syncHand: function (dur) {
        var st = this.state, i, k;
        var hand = st.hands[0];

        // Thu tu: nguoi choi keo xep thi giu (TgKit._keepHandOrder); chua keo
        // thi lay thu tu tu xep bo cua GinMeld.best. Bo = cac la LIEN NHAU tao
        // thanh set/run trong thu tu do (tinh lai moi lan keo - anh chot 11/09).
        // 04/11/2026: thu tu dau dung chung cach tu xep (`_sortHandOrder`: bo dac biet mot nhom, run noi tiep gop).
        var initial = null;
        if (!this._handOrder) initial = this._sortHandOrder(hand.slice(), 'rank');
        var order = this._keepHandOrder(hand, initial);
        var melds = this._adjacentMelds(order);

        this.grp = {};
        this.groups = [];
        for (k = 0; k < melds.length; k++) {
            this.groups.push(melds[k].cards.slice());
            for (i = 0; i < melds[k].cards.length; i++) this.grp[melds[k].cards[i]] = k;
        }
        this.meldGroups = melds.length;
        for (i = 0; i < order.length; i++) {
            if (this.grp[order[i]] === undefined) {
                this.grp[order[i]] = this.groups.length;
                this.groups.push([order[i]]);
            }
        }

        var S = this.handS;
        var cw = CardSprite.W * S, chh = CardSprite.H * S;
        var gapG = 0;     // anh chot 11/09: khoang cach la khong doi, bo khong tach ra
        var n = order.length;
        var avail = this.handR - this.handL;
        // Khe giua hai la khi mot trong hai thuoc BO va chung khac nhom.
        var gapAt = [], gaps = 0;
        for (i = 1; i < n; i++) {
            var ga = this.grp[order[i - 1]], gb = this.grp[order[i]];
            var g = (ga !== gb) && (ga < this.meldGroups || gb < this.meldGroups);
            gapAt.push(g);
            if (g) gaps++;
        }
        var extra = gapG * gaps;
        var step = cw - 10;      // hoi chom de len nhau (anh chot 12/09)
        if (n > 1 && cw + step * (n - 1) + extra > avail) {
            step = (avail - cw - extra) / (n - 1);
            if (step < 14) step = 14;
        }
        var total = cw + step * (n - 1) + extra;
        var x = Math.max(this.handL, (this.handL + this.handR - total) / 2) + cw / 2;

        this.handHit = [];
        this._handCenters = [];
        var tags = [], gx0 = x - cw / 2, gi = -1, gi2 = -1, gLift = 0, gSpan = {};
        this._groupCx = {};
        for (i = 0; i < n; i++) {
            if (i > 0 && gapAt[i - 1]) x += gapG;
            var c = order[i], cg = this.grp[c];
            if (cg !== gi) { gi = cg; gx0 = x - cw / 2; gLift = -1; }
            var lift = (this.sel.indexOf(c) >= 0) ? TongitsTable.SEL_LIFT : 0;
            // 09/11 (anh: "day 1-Q ro an dang cao roi an vao 1 la thi ca day ha xuong, nhung nhan special treo lo lung"):
            // nhan chi nhac khi CA nhom nhac - con mot la dang chon (cac la kia da ha) thi nhan ha theo nhom
            gLift = (gLift < 0) ? lift : Math.min(gLift, lift);
            var sp = this._put(c, x, this.handY + lift, S, true,
                               TongitsTable.Z_CARD + 40 + i, dur,
                               this.stockX, this.midY);
            sp.setHint(false);       // 12/09: bo vien nhay (roi mat), chon = nhac la
            var inMeld = (cg < this.meldGroups);
            this._tint(sp, inMeld, cg);
            if (i === n - 1 || this.grp[order[i + 1]] !== cg) {
                // Nhan chi phu phan NHIN THAY cua nhom: la cuoi bi la ke phai de len
                // nen mep phai nhan = mep trai la ke (anh gop y 12/09). 14/09: nhom dang nhac thi nhan nhac theo.
                var xr = (i === n - 1) ? x + cw / 2 : x - cw / 2 + Math.min(step, cw);
                if (gSpan[cg] === undefined) gSpan[cg] = { x0: gx0, xr: xr, lift: gLift, at: i };
            }
            if (!this._groupCx) this._groupCx = {};
            if (cg !== gi2) { gi2 = cg; this._groupCx[cg] = x; }
            this._handCenters.push(x);
            this.handHit.push({
                c: c,
                rect: cc.rect(x - step / 2, this.handY - chh / 2,
                              (i === n - 1) ? cw : step, chh)
            });
            x += step;
        }
        // Nhan SPECIAL (14/09: chi bo DAC BIET moi deo nhan, bo thuong chi phu mau). 04/11/2026 (anh chot): MOT nguon su
        // that voi luat mien CHAY - TongitsState.specialMelds(tay), khong tinh theo cach xep. Nguoi choi keo vo bo thi nhan
        // dan len NHOM giu nhieu la cua bo nhat (hoa thi nhom ben trai) - khong bao gio "mat nhan ma van duoc mien chay".
        var spec = TongitsState.specialMelds(hand), tagged = {};
        for (k = 0; k < spec.length; k++) {
            var cnt = {}, bestG = -1, bestN = 0, bestAt = 1e9;
            for (i = 0; i < spec[k].cards.length; i++) {
                var sg = this.grp[spec[k].cards[i]];
                if (sg === undefined) continue;
                cnt[sg] = (cnt[sg] || 0) + 1;
                var at = gSpan[sg] ? gSpan[sg].at : 1e9;
                if (cnt[sg] > bestN || (cnt[sg] === bestN && at < bestAt)) { bestG = sg; bestN = cnt[sg]; bestAt = at; }
            }
            if (bestG < 0 || tagged[bestG] || !gSpan[bestG]) continue;
            tagged[bestG] = 1;
            var gs = gSpan[bestG];
            tags.push({ cx: (gs.x0 + gs.xr) / 2, w: gs.xr - gs.x0 - 6, y: this.handY - chh / 2 + 11 + gs.lift,
                        text: 'SPECIAL ' + spec[k].kind + ' ' + spec[k].cards.length,
                        color: cc.color(120, 255, 140) });
        }
        // 16/09: dang chia (`_handLive` chi bat sau khi chia xong) thi chua dan
        // nhan bo - bai chua bay toi noi ma nhan da nam san duoi day.
        this._setTags(this._handLive === false ? [] : tags, this.handY - chh / 2 + 11);

        // Con keo thi la dang keo di theo ngon tay, khong bi keo ve hang.
        if (this.drag && this.sp[this.drag.c]) {
            this.sp[this.drag.c].stopAllActions();
            this.sp[this.drag.c].setPosition(this.drag.x, this.drag.y);
            this.sp[this.drag.c].setLocalZOrder(CardSprite.Z_DRAG);
        }
    },

    /**
     * Tay bot: quat la up canh avatar (phia trong), dem theo so luong. Khong
     * vao `this.sp`. Quat toi da 190 diem: 13 la thi buoc ~14, van dem duoc
     * nho huy hieu so la o goc avatar.
     */
    /** Quat bai bot dang ngua: buoc la ep de ca quat <= FAN_MAX (14/09). */
    _oppFan: function (n) {
        var cw = CardSprite.W * this.oppS;
        var step = Math.min(cw * 0.55, (TongitsTable.FAN_MAX - cw) / Math.max(1, n - 1));
        if (step < 5) step = 5;
        return { step: step, w: cw + step * (n - 1) };
    },

    /** Ghe bot dang ngua tay thi khu bo cua no lui vao ngan nay (0 = khong ngua). */
    _oppFanShift: function (s) {
        var st = this.state;
        if (!st) return 0;
        var show = (this._peeking(s) || !!this._showAll ||
                    !!(this._showSeat && this._showSeat[s]));
        if (!show) return 0;
        var n = st.hands[s].length;
        if (n <= 1) return 0;
        // Mep khu bo cach la up 1 la ~49 (xem _layout: inL = fx + 52s + 6).
        return Math.max(0, this._oppFan(n).w - 49 + 8);
    },

    _syncOpp: function () {
        var st = this.state, s, i;
        var S = this.oppS;
        var cw = CardSprite.W * S;
        for (s = 1; s < TongitsDefs.PLAYERS; s++) {
            var total = st.hands[s].length;
            var show = (this._peeking(s) || !!this._showAll ||
                        !!(this._showSeat && this._showSeat[s]));
            // Binh thuong chi MOT la up tuong trung + huy hieu so la (anh chot
            // 11/09, nhu Tongits Go); PEEK thi ngua ca quat trong mot luot.
            var want = show ? total : Math.min(1, total);
            var arr = this.oppSp[s];
            var sv = this._seat[s];
            while (arr.length > want) {
                var sp = arr.pop();
                if (sp.getParent()) sp.removeFromParent(true);
            }
            while (arr.length < want) {
                var ns = new CardSprite(-1, false);
                ns.setScale(S);
                this.addChild(ns, TongitsTable.Z_CARD);
                arr.push(ns);
            }
            var x0 = sv.ax + sv.dir * (31 + 10 + cw / 2);
            if (show) {
                var step = this._oppFan(want).step;
                for (i = 0; i < arr.length; i++) {
                    arr[i].setScale(S);
                    arr[i].setPosition(x0 + sv.dir * i * step, sv.ay);
                    // 20/09 (anh: "show bai bi che boi bo tren ban"): quat bai
                    // ngua phai nam TREN cac bo da ha. Bo tren ban dung
                    // Z_CARD+40.., nhan bo dung Z_CARD+250, the bai dung
                    // Z_CARD+300 - nen quat ngua lay 260.. la nam giua hai moc
                    // do: tren moi thu tren ban, duoi the bai.
                    arr[i].setLocalZOrder(TongitsTable.Z_CARD + 260 +
                                          (sv.dir > 0 ? i : (want - i)));
                    arr[i].setCard(st.hands[s][i], true);
                    this._stockBadge(arr[i], 0);
                }
            } else if (arr.length) {
                arr[0].setScale(S);
                arr[0].setPosition(x0, sv.ay);
                arr[0].setLocalZOrder(TongitsTable.Z_CARD);
                if (arr[0].faceUp) arr[0].setCard(-1, false);
                // 16/09 (anh chot): o so la cua bot doi tu the DO (card_badge) sang
                // bang DEN MO dung chung voi Gin / Pusoy Dos / Tonk - do tuoi canh
                // avatar doc nhu mot canh bao.
                this._stockBadge(arr[0], total, 'plate', 40, 26);
            }
            sv.setCount(total);
        }
    },

    /**
     * Ghe: vong "den luot", nut D, chip, so la, va HAI nhan trang thai §4 bat
     * buoc hien thuong truc (BURNED / BLOCKED - ASCII, font khong co dau).
     */
    _syncSeats: function (st0) {
        var st = this.state, s;
        for (s = 0; s < TongitsDefs.PLAYERS; s++) {
            var sv = this._seat[s];
            var turn = (st.turn === s && !st.isHandOver());
            sv.turn.setVisible(turn);
            sv.dealer.setVisible(st.dealer === s);
            sv.setChips(TongitsTable.gold(st.gold[s]));
            if (s > 0) sv.setName(this.names[s], TgKit.seatColor(s));

            // 15/09 (anh chot): KHONG hien trang thai burned/blocked cua ai ca -
            // bai bot la bi mat, con minh da co dong nhac giua ban + tooltip BURNED.
            this._status[s].setVisible(false);
        }
    },

    /** Hai hang cua bang thong tin cot trai: STAKE, HAND x OF y (xem TgKit._tgInfoLeft). */
    _infoRows: function () {
        // 21/09 (anh chot): thu da biet hien NGAY khi vao ban, khong doi state.
        var st = this.state;
        var stake = st ? st.stake : this.stake;
        var hands = st ? st.matchHands : TongitsDefs.MATCH_HANDS;
        var no = st ? st.handNo : 1;
        return [
            { k: 'STAKE', v: stake },
            { k: (no >= hands) ? 'LAST HAND' : 'HAND', v: no + ' OF ' + hands }
        ];
    },

    _syncInfo: function () {
        var st = this.state;
        this.refreshCoins();

        this._tgInfoLeft(this._infoRows(), 1);

        // DIEM la le cua chinh minh - §4 muc 4, doi mau XANH khi <= 10. Day la
        // tin hieu duy nhat bao "ho fight duoc voi rui ro thap".
        var pts = st.handPoints(0);
        this._lbBadge.setString('' + pts);
        this._lbBadge.setColor(TgKit.c(pts <= 10 ? TongitsDefs.C.ptsLow : TongitsDefs.C.gold));

        var mine = (st.turn === 0 && !st.isHandOver());
        // Dong nhac §4 muc 3: nut FIGHT xam PHAI di kem ly do. Dong nay thay
        // cho dong luot khi den luot minh va co gi de nhac.
        var hint = '';
        if (mine) {
            // 15/09 (anh chot lai): khoa het sau mot vong, sapaw lai khong con coi duoc.
            if (st.sapawed[0])            hint = 'BLOCKED THIS TURN - SAPAWED BY A RIVAL';
            else if (this.sel.length === 1) hint = 'TAP A MELD TO SAPAW, OR DRAG THE CARD ONTO IT';
            else if (this.sel.length >= 3)  hint = 'TAP MELD TO LAY THIS SET DOWN';
            else if (st.isBurned(0) && st.phase !== 'DRAW')
                hint = 'BURNED - LAY A MELD OR YOU PAY DOUBLE';
        }

        // 15/09 (anh soi): chua chia xong da thay "... IS THINKING" - dong nhac chi
        // hien khi van da song (_handLive bat trong _afterDeal).
        if (!this._handLive && !st.isHandOver()) this._setTurnLine('', '');
        else if (st.isHandOver())       this._setTurnLine('', this._handOverLine(st.result));
        else if (st.turn !== 0)         this._setTurnLine(this.names[st.turn], ' IS THINKING...', TgKit.seatColor(st.turn));
        else if (hint)                  this._setTurnLine('', hint);
        else if (st.phase === 'DRAW')   this._setTurnLine('', (this._suggOn && this._suggValid())
                                            ? 'TAP THE DISCARD TO TAKE IT WITH THE RAISED CARDS'
                                            : (st.canFight(0)
                                                ? 'FIGHT NOW, OR DRAW (NO FIGHT AFTER DRAWING)'
                                                : 'TAP STOCK OR TAKE THE DISCARD'));
        else                            this._setTurnLine('', 'MELD, SAPAW, FIGHT OR DISCARD');

        // Khung sang + mui ten quanh noc / bai thai khi DEN LUOT RUT.
        var pre = mine && st.phase === 'DRAW';
        this._glowStock.setVisible(pre && st.stock.length > 0);
        // 15/09 (anh chot lan 2): bai thai chi nhay khi THAT SU boc duoc de ha bo
        // (TongitsState.canDrawDiscard) - khong phu thuoc vao viec da chon la hay
        // chua. Boc ve tay khong duoc thi khong vien, khong mui ten.
        var takeDisc = pre && st.discard.length > 0 && st.canDrawDiscard(0);
        this._glowDisc.setVisible(takeDisc);
        this._arrStock.setVisible(pre && st.stock.length > 0);
        this._arrDisc.setVisible(takeDisc);
        this._syncBurnTip();
    },

    _legal: function () {
        var st = this.state;
        if (!st || st.isHandOver() || st.turn !== 0) return [];
        return st.legalMoves(0);
    },

    /* -- goi y lay bai (anh chot 12/09) ---------------------------------- */

    /**
     * Den luot minh o pha BOC: la bai tren cung ghep duoc voi tay thi tinh MOI
     * cach, chon cach bo duoc NHIEU DIEM nhat khoi tay, nhac cac la do len va
     * chi mui ten vao la bai. Nguoi choi cham la dang nhac de ha xuong; nhac
     * khong con thanh bo thi mui ten tat, nut MELD toi; cham la bai khi khong
     * co mui ten thi nhac lai het nhu ban dau.
     */
    _computeSuggest: function () {
        var st = this.state, moves = this._legal(), best = null, bestV = -1, i, j;
        var up = st.discard[st.discard.length - 1];
        this._sugg = null; this._suggOn = false;
        if (up === undefined) return;
        for (i = 0; i < moves.length; i++) {
            if (moves[i].t !== 'DRAW_DISCARD') continue;
            var v = 0;
            for (j = 0; j < moves[i].cards.length; j++) {
                if (moves[i].cards[j] !== up) v += CardDefs.deadwoodValue(moves[i].cards[j]);
            }
            if (v > bestV) { bestV = v; best = moves[i]; }
        }
        if (!best) { this.sel = []; return; }
        this._sugg = [];
        for (j = 0; j < best.cards.length; j++) if (best.cards[j] !== up) this._sugg.push(best.cards[j]);
        this.sel = this._sugg.slice();
        this._suggOn = true;
        this._syncHand(TongitsTable.SNAP);
    },

    /** Cac la dang nhac + la bai co thanh bo khong. */
    _suggValid: function () {
        var st = this.state;
        if (!st || st.turn !== 0 || st.phase !== 'DRAW') return false;
        var up = st.discard[st.discard.length - 1];
        if (up === undefined || this.sel.length < 2) return false;
        var cs = this.sel.concat([up]).sort(function (a, b) { return a - b; });
        return GinMeld.isSet(cs) || GinMeld.isRun(cs);
    },

    /** Lay la bai bang dung cac la dang nhac. */
    _takeDiscardWith: function () {
        var st = this.state, moves = this._legal(), i;
        var up = st.discard[st.discard.length - 1];
        var key = this.sel.concat([up]).sort(function (a, b) { return a - b; }).join(',');
        for (i = 0; i < moves.length; i++) {
            if (moves[i].t !== 'DRAW_DISCARD') continue;
            var k = moves[i].cards.slice().sort(function (a, b) { return a - b; }).join(',');
            if (k === key) { this._apply(moves[i], 0); return; }
        }
        this._toast('THOSE CARDS DO NOT MAKE A MELD');
    },

    /** Cham la tren tay o pha BOC: nhac / ha rieng la do trong goi y. */
    _toggleSuggest: function (card) {
        var k = this.sel.indexOf(card);
        if (k >= 0) this.sel.splice(k, 1); else this.sel.push(card);
        this._suggOn = this._suggValid();
        this._syncHand(TongitsTable.SNAP);
        this._syncInfo();
        this._syncButtons();
    },

    /* -- mui ten chi bo nhan duoc la (anh chot 12/09) --------------------- */

    _showArrows: function (list) {
        var i, j;
        if (!this._arrPool) this._arrPool = [];
        for (i = 0; i < list.length; i++) {
            var r = null;
            for (j = 0; j < this.meldRect.length; j++) {
                if (this.meldRect[j].idx === list[i].m) { r = this.meldRect[j].rect; break; }
            }
            if (!r) continue;
            var a = this._arrPool[i];
            if (!a) {
                a = TonkUi.icon('arrow_down', 26, 30);
                this.addChild(a, TongitsTable.Z_LABEL);
                this._arrPool[i] = a;
            }
            a.setVisible(true);
            this._bob(a, r.x + r.width / 2, r.y + r.height + 18);
        }
        for (i = list.length; i < this._arrPool.length; i++) {
            this._arrPool[i].stopAllActions();
            this._arrPool[i].setVisible(false);
        }
    },

    _hideArrows: function () { this._showArrows([]); },

    /**
     * Thu tu uu tien khi bam nut SAPAW ma la ghep duoc nhieu bo: bo cua doi thu
     * VUA DANH TRUOC MINH, roi bo ha GAN NHAT (chi so lon).
     */
    _pickSapaw: function (list) {
        var prev = (TongitsDefs.PLAYERS - 1), st = this.state;
        var out = list.slice();
        out.sort(function (a, b) {
            var oa = st.melds[a.m].owner === prev ? 1 : 0, ob = st.melds[b.m].owner === prev ? 1 : 0;
            return (ob - oa) || (b.m - a.m);
        });
        return out[0];
    },

    /* -- tooltip "ha bo khong thi BURNED" (anh chot 12/09) ---------------- */

    _syncBurnTip: function () {
        var st = this.state, s, show = false;
        var mine = (st.turn === 0 && st.phase === 'ACTION' && !st.isHandOver() && !this.fighting);
        if (mine && !st.hasMeld[0] && this.meldGroups > 0 && !TongitsState.hasSpecial(st.hands[0])) {
            for (s = 1; s < st.n; s++) if (st.hasMeld[s]) show = true;
        }
        if (!show) {
            if (this._burnTip) { this._burnTip.stopAllActions(); this._burnTip.setVisible(false); }
            return;
        }
        if (!this._burnTip) {
            // 14/09 (anh soi): MOT dong, cung font/cung co nen chu BURNED do khong
            // lech dong; nam sat tren hang nut (thap hon ban cu), khong mui ten.
            var t = new cc.Node();
            var l2a = new ccui.Text('LAY ANY MELD DOWN NOW OR YOU GET', TonkUi.FONT, 13);
            l2a.setColor(cc.color(40, 70, 120));
            var l2b = new ccui.Text('BURNED', TonkUi.FONT, 13);
            l2b.setColor(cc.color(226, 40, 40));
            // Khoang trang cuoi chuoi bi ccui.Text cat (soi 14/09) -> chua khe 6 ro rang.
            var wa = l2a.getContentSize().width + 6, wb = l2b.getContentSize().width;
            var bg = TonkUi.slice('card_white', wa + wb + 36, 32);
            bg.setPosition(0, 0);
            t.addChild(bg, 0);
            l2a.setAnchorPoint(0, 0.5); l2a.setPosition(-(wa + wb) / 2, 1);
            l2b.setAnchorPoint(0, 0.5); l2b.setPosition(-(wa + wb) / 2 + wa, 1);
            t.addChild(l2a, 1); t.addChild(l2b, 1);
            t._hw = (wa + wb + 36) / 2;
            this.addChild(t, TongitsTable.Z_LABEL);
            this._burnTip = t;
        }
        var gx = (this._groupCx && this._groupCx[0] !== undefined) ? this._groupCx[0] : this.W / 2;
        gx = Math.max(this._burnTip._hw + 8, Math.min(this.W - this._burnTip._hw - 8, gx));
        this._burnTip.setVisible(true);
        this._bob(this._burnTip, gx, this.btnY + 21 + 22);
    },

    /** Nuoc MELD khop dung tap la dang chon, hoac null. */
    _selMeld: function (moves) {
        if (this.sel.length < 3) return null;
        var key = this.sel.slice().sort(function (a, b) { return a - b; }).join(',');
        for (var i = 0; i < moves.length; i++) {
            if (moves[i].t !== 'MELD') continue;
            var k = moves[i].cards.slice().sort(function (a, b) { return a - b; }).join(',');
            if (k === key) return moves[i];
        }
        return null;
    },

    /** Moi nuoc SAPAW di duoc voi la dang chon. */
    _selSapaws: function (moves) {
        var out = [];
        if (this.sel.length !== 1) return out;
        for (var i = 0; i < moves.length; i++) {
            if (moves[i].t === 'SAPAW' && moves[i].c === this.sel[0]) out.push(moves[i]);
        }
        return out;
    },

    _syncButtons: function () {
        var st = this.state;
        var my = (st && !st.isHandOver() && st.turn === 0 && !this.busy && !this.fighting);
        var moves = my ? this._legal() : [];
        var action = my && st.phase === 'ACTION';

        // FIGHT bat/tat theo DANH SACH NUOC DI chu khong theo `canFight` mot
        // minh: quyen ho con phu thuoc pha va con noc nua, va chep lai dieu kien
        // o day la tu tao ra mot ban luat thu hai se lech voi bo mo phong.
        var canFight = false;
        for (var i = 0; i < moves.length; i++) {
            if (moves[i].t === 'FIGHT') { canFight = true; break; }
        }
        // 14/09 (anh chot): moi vao tran / dang chia thi ca day nut an di.
        var live = !!this._handLive, bk;
        for (bk in this._btns) if (this._btns.hasOwnProperty(bk)) this._btns[bk].setVisible(live);
        var takeOk = my && st.phase === 'DRAW' && this._suggOn && this._suggValid();
        this._btns.meld.setEnabled(!!((action && this._selMeld(moves)) || takeOk));
        this._btns.sapaw.setEnabled(!!(action && this._selSapaws(moves).length));
        this._btns.fight.setEnabled(canFight);
        this._btns.discard.setEnabled(!!(action && this.sel.length === 1));

        // Hai nut rewarded: chi sang khi CO ich. Nut sang ma bam vao khong doi gi
        // la mot quang cao lua nguoi xem, va ho nho rat lau.
        this._btns.peek.setEnabled(!!(my && this.peekLeft > 0 && !this.peekSeat));
        // Huy hieu video TAT khi con luot PEEK da mua (luat #183/#593).
        this._btns.peek.setAd(CardProfile.booster('hint') <= 0);
        this._btns.unblock.setEnabled(
            !!(my && this.unblockLeft > 0 && st && st.sapawed[0]));
    },

    _onButton: function (key) {
        var self = this;
        var st = this.state;
        if (!st) return;
        if (this.busy || this.fighting) return;
        var b = this._btns[key];
        if (!b || !b.isEnabled()) return;

        var moves = this._legal();

        if (key === 'meld') {
            if (st.phase === 'DRAW') { this._takeDiscardWith(); return; }
            var m = this._selMeld(moves);
            if (m) this._apply(m, 0);
            return;
        }
        if (key === 'sapaw') {
            var list = this._selSapaws(moves);
            if (!list.length) return;
            // Nhieu bo nhan duoc: uu tien bo cua nguoi vua danh truoc minh, roi
            // bo ha gan nhat (anh chot 12/09). Muon chon bo khac thi cham bo.
            this._apply(this._pickSapaw(list), 0);
            return;
        }
        if (key === 'fight') {
            for (var i = 0; i < moves.length; i++) {
                if (moves[i].t === 'FIGHT') { this._apply(moves[i], 0); return; }
            }
            return;
        }
        if (key === 'discard') {
            this._discardSelected();
            return;
        }
        if (key === 'peek') {
            this._onPeek();
            return;
        }
        if (key === 'unblock') {
            this._onUnblock();
            return;
        }
    },

    _discardSelected: function () {
        if (this.sel.length !== 1) return;
        var moves = this._legal();
        for (var i = 0; i < moves.length; i++) {
            if (moves[i].t === 'DISCARD' && moves[i].c === this.sel[0]) {
                this._apply(moves[i], 0);
                return;
            }
        }
    },

    /* ── hai mon rewarded (§5) ────────────────────────────────────────── */

    _onPeek: function () {
        var self = this;
        if (this.peekLeft <= 0) return;
        // Con luot PEEK da mua o sanh thi tieu luot do TRUOC, khong bat xem video.
        // Dung mot dong voi Gin / Spades / Tonk / Hearts: ban mot mon roi van bat
        // xem quang cao de dung no la lay tien hai lan cua cung mot nguoi.
        if (CardProfile.useBooster('hint')) { this._doPeek(); return; }
        this._tgEdge('tongits_peek', function (ok) { if (ok) self._doPeek(); });
    },

    /** Ngua tay mot bot trong dung MOT luot cua no. */
    _doPeek: function () {
        var self = this;
        this.peekLeft--;
        // 20/09 (anh chot): "peek mo ca 2 bot". Truoc day chi mo mot bot - bot
        // it bai nhat - vi no la nguoi nguy hiem nhat luc do. Nhung mot luot
        // moi van ma chi thay mot nua ban thi mon nay kho doc duoc la minh vua
        // mua cai gi. Nay mo HET, va thoi gian xem cung dai ra (xem PEEK_SEC).
        //
        // `peekSeat` doi tu MOT so ghe sang mot BANG ghe. Moi cho doc no deu
        // qua `_peeking(s)` - them ghe thu ba sau nay khong phai sua gi.
        var on = {}, s;
        for (s = 1; s < TongitsDefs.PLAYERS; s++) on[s] = true;
        this.peekSeat = on;
        this._syncOpp();
        for (s = 1; s < TongitsDefs.PLAYERS; s++) this._peekReveal(s);
        this._syncButtons();
        this._toast('PEEK ALL HANDS');
        this.scheduleOnce(function () {
            self.peekSeat = 0;
            if (self.state) self._syncOpp();
            self._syncButtons();
        }, TongitsTable.PEEK_SEC);
    },

    /** Ghe `s` co dang bi ngua tay khong (PEEK hoac cheat). */
    _peeking: function (s) {
        return !!(this.peekSeat && this.peekSeat[s]);
    },

    /**
     * Hoat canh MO BAI khi dung PEEK.
     *
     * 20/09 (anh chot): "thay doi phuong show bai ok roi nhung can the hien
     * action mo bai doi phuong cho de hieu". Truoc day quat bai hien ra ngay
     * trong mot khung hinh - nguoi choi khong noi duoc la minh vua lam gi hay
     * game tu doi y.
     *
     * Moi la LAT ra: be ngang bop ve 0 roi mo lai, lech nhau theo thu tu tu
     * goc quat - doc ra la "co ai do dang giai quat bai ra".
     *
     * `cc.scaleTo` la TUYET DOI, ma quat bai dang o ty le `oppS` (khong phai 1)
     * - nen moc dich phai tinh tu `oppS`, khong duoc viet 1. Bay nay da co ghi
     * chu o TgKit va da dinh hai lan.
     */
    _peekReveal: function (s) {
        var arr = this.oppSp[s];
        if (!arr || !arr.length) return;
        var S = this.oppS;
        for (var i = 0; i < arr.length; i++) {
            var sp = arr[i];
            sp.stopAllActions();
            sp.setScale(S);
            sp.setScaleX(0);
            sp.runAction(cc.sequence(
                cc.delayTime(0.05 * i),
                cc.scaleTo(0.14, S * 1.06, S),
                cc.scaleTo(0.07, S, S)));
        }
    },

    /**
     * "Coi trang thai bi de" - mon ban chay nhat theo §5.
     *
     * Chi go co `sapawed[0]`, KHONG dung toi `hasMeld`: chay va bi de la hai
     * hinh phat khac nhau (§1.5), va mon nay khong cuu duoc chay.
     */
    _onUnblock: function () {
        var self = this;
        if (this.unblockLeft <= 0 || !this.state.sapawed[0]) return;
        this._tgEdge('tongits_unblock', function (ok) {
            if (!ok) return;
            self.unblockLeft--;
            self.state.clearSapaw(0);
            self._save();
            self._syncAll(0);
            self._toast('BLOCK CLEARED');
        });
    },

    /* ===================================================================== *
     * 6. CHAM
     * ===================================================================== */

    /**
     * MOT listener duy nhat cho ca ban.
     *
     * Muoi listener chong nhau thi thu tu nuot cham phu thuoc thu tu dang ky -
     * thu khong nhin thay duoc luc doc code, va da de ra ca mot lop loi "bam nut
     * nay an nut kia" o may game truoc.
     *
     * JSB NUOT im moi ngoai le nem ra trong `onTouchEnded`: khong boc try/catch
     * thi mot loi nho lam ban khoa cung (`busy` khong bao gio ve false) ma khong
     * co mot dong log nao.
     */
    /** Cham tay bai: bo dieu khien chung TgKit (14/09). Keo la duoc BAT KY LUC NAO (doi cho, xep bo). */
    _initTouch: function () {
        var self = this;
        this._tgTouchInit({
            ok: function () { return !!(self.state && !self.fighting && !self.state.isHandOver()); },
            hot: function (p, card) {
                if (self._canAct()) self._highlightUnder(p, card);
                else self._dnHot.clear();
            },
            hotClear: function () { self._dnHot.clear(); },
            drop: function (card, p) { self._dropCard(card, p); return true; },
            dbl: function (card) { return self._dblTap(card); },
            tap: function (card) { self._tapHand(card); },
            tapElse: function (p) { self._tapTable(p); }
        });
    },

    _inSlot: function (p, x) {
        var cw = CardSprite.W * this.midS, ch = CardSprite.H * this.midS;
        return cc.rectContainsPoint(cc.rect(x - cw / 2 - 8, this.midY - ch / 2 - 8, cw + 16, ch + 16), p);
    },

    /** Cham mot la tren tay (khong keo). */
    _tapHand: function (card) {
        var st = this.state;
        if (this.busy || this.fighting || !st || st.turn !== 0) return;
        if (st.phase === 'DRAW') {
            if (this._sugg) { this._toggleSuggest(card); return; }
            this._toast('DRAW FIRST');
            return;
        }
        this._select(card);
    },

    /** Cham ngoai tay bai: noc / bai / bo tren ban. Cac nut la sprite tu bat cham va nuot truoc. */
    _tapTable: function (p) {
        var st = this.state;
        if (this.busy || this.fighting || !st || st.turn !== 0) return;

        // 1. Noc / bai o pha BOC.
        if (st.phase === 'DRAW') {
            if (this._inSlot(p, this.stockX)) { this._drawStock(); return; }
            if (this._inSlot(p, this.discX)) {
                if (this._suggOn && this._suggValid()) { this._takeDiscardWith(); return; }
                if (this._sugg && this._sugg.length) {
                    // Khong co mui ten: nhac lai het cac la goi y nhu ban dau.
                    this.sel = this._sugg.slice();
                    this._suggOn = true;
                    this._syncHand(TongitsTable.SNAP);
                    this._syncInfo();
                    this._syncButtons();
                    return;
                }
                this._takeDiscard();
                return;
            }
            this._toast('DRAW FIRST');
            return;
        }

        // 1b. Pha HANH DONG: dang chon DUNG MOT la ma cham chong bai thai -> bo
        // la do (14/09, anh gop y).
        if (st.phase === 'ACTION' && this.sel.length === 1 && this._inSlot(p, this.discX)) {
            var mvs = this._legal();
            for (var q = 0; q < mvs.length; q++) {
                if (mvs[q].t === 'DISCARD' && mvs[q].c === this.sel[0]) { this._apply(mvs[q], 0); return; }
            }
            this._toast('CANNOT DISCARD THAT CARD');
            return;
        }

        // 2. Mot bo tren ban - sapaw hoac ha bo dang chon.
        var m = this._meldUnder(p);
        if (m >= 0) { this._tapMeld(m); return; }
    },

    /** Dang la luot minh o pha hanh dong, khong ban, khong fight. */
    _canAct: function () {
        var st = this.state;
        return !!(st && !this.busy && !this.fighting && st.turn === 0 && st.phase === 'ACTION');
    },

    _meldUnder: function (p) {
        for (var i = 0; i < this.meldRect.length; i++) {
            if (cc.rectContainsPoint(this.meldRect[i].rect, p)) return this.meldRect[i].idx;
        }
        return -1;
    },

    /**
     * Cham mot la: chon CA NHOM neu la do nam trong mot bo tu xep duoc, chon
     * RIENG no neu la le.
     *
     * Khong lam giao dien chon nhieu la: tay bai da tu tach nhom roi, nen "cham
     * mot la cua nhom = chon ca nhom" doc ra dung cai ma mat vua thay.
     */
    _select: function (card) {
        var g = this.grp[card];
        if (g === undefined) return;
        var isMeld = (g < this.meldGroups);

        if (this.sel.indexOf(card) >= 0 && this.sel.length > 1) {
            // 14/09 (anh chot): bo dang dang, cham tiep MOT la trong bo -> cac la
            // kia ha xuong, la nay thanh la le (discard / sapaw duoc).
            this.sel = [card];
        } else if (this.sel.indexOf(card) >= 0) {
            this.sel = [];
        } else if (isMeld) {
            this.sel = this.groups[g].slice();
        } else {
            this.sel = [card];
        }
        // Mui ten chi cac bo nhan duoc la vua chon (anh chot 12/09).
        if (this.sel.length === 1 && this._canAct()) this._showArrows(this._selSapaws(this._legal()));
        else this._hideArrows();
        this._syncHand(TongitsTable.SNAP);
        this._syncInfo();
        this._syncButtons();
    },

    /**
     * 02/10 (anh chot): nuoc CHAM DUP cua la `card` (khong lam gi, chi chon).
     * Tra nuoc trong legalMoves, hoac null khi khong phai luc (ngoai luot, pha
     * BOC, dang FIGHT) - luc do cham dup la cham thuong. Thu tu:
     *   - la nam trong mot BO tu xep (cham dau nhac ca bo): MELD ca bo;
     *   - la le: SAPAW vao bo DOI THU (khoa FIGHT cua ho mot vong; chon bo nhu
     *     nut SAPAW - `_pickSapaw`) > SAPAW vao bo CUA MINH (tu khoa FIGHT minh
     *     mot vong) > DISCARD.
     */
    _dblMove: function (card) {
        var st = this.state;
        if (this.busy || this.fighting || !st || st.turn !== 0 || st.isHandOver() || st.phase !== 'ACTION') return null;
        var mv = this._legal(), g = this.grp[card], i;
        var num = function (a, b) { return a - b; };
        if (g !== undefined && g < this.meldGroups) {
            var key = this.groups[g].slice().sort(num).join(',');
            for (i = 0; i < mv.length; i++) {
                if (mv[i].t === 'MELD' && mv[i].cards.slice().sort(num).join(',') === key) return mv[i];
            }
        }
        var opp = [], own = [];
        for (i = 0; i < mv.length; i++) {
            if (mv[i].t !== 'SAPAW' || mv[i].c !== card) continue;
            if (st.melds[mv[i].m].owner === 0) own.push(mv[i]); else opp.push(mv[i]);
        }
        if (opp.length) return this._pickSapaw(opp);
        if (own.length) return this._pickSapaw(own);
        for (i = 0; i < mv.length; i++) if (mv[i].t === 'DISCARD' && mv[i].c === card) return mv[i];
        return null;
    },

    _dblTap: function (card) {
        var m = this._dblMove(card);
        if (!m) return false;
        this._apply(m, 0);   // `_apply` tu bo chon va tat mui ten SAPAW
        return true;
    },

    _tapMeld: function (idx) {
        var moves = this._legal(), i;
        if (this.sel.length === 1) {
            for (i = 0; i < moves.length; i++) {
                if (moves[i].t === 'SAPAW' && moves[i].c === this.sel[0] &&
                    moves[i].m === idx) {
                    this._apply(moves[i], 0);
                    return;
                }
            }
            this._toast('CARD DOES NOT FIT THAT MELD');
            return;
        }
        if (this.sel.length >= 3) {
            var m = this._selMeld(moves);
            if (m) { this._apply(m, 0); return; }
        }
        this._toast('PICK A CARD FIRST');
    },

    _drawStock: function () {
        var moves = this._legal();
        for (var i = 0; i < moves.length; i++) {
            if (moves[i].t === 'DRAW_STOCK') { this._apply(moves[i], 0); return; }
        }
        this._toast('STOCK IS EMPTY');
    },

    /**
     * Lay la bai. Luat §1.3: chi hop le khi ha duoc bo dung la do NGAY - nen
     * nuoc di mang luon ca bo (xem ghi chu 1 dau TongitsState.js).
     */
    _takeDiscard: function () {
        var moves = this._legal(), best = null;
        for (var i = 0; i < moves.length; i++) {
            if (moves[i].t !== 'DRAW_DISCARD') continue;
            if (!best || moves[i].cards.length > best.cards.length) best = moves[i];
        }
        if (!best) {
            this._toast('YOU CANNOT USE THAT CARD IN A MELD');
            return;
        }
        this._apply(best, 0);
    },

    /* ── keo tha ─────────────────────────────────────────────────────── */

    /** Vien sang cho bo dang nam duoi ngon tay va nhan duoc la dang keo (§4). */
    _highlightUnder: function (p, card) {
        this._dnHot.clear();
        var idx = this._meldUnder(p);
        if (idx < 0) {
            // 14/09: keo len chong bai thai -> khung vang bao "tha day la bo la".
            if (this.state.phase === 'ACTION' && this._inSlot(p, this.discX)) {
                this._tgHotBox(this.discX, this.midY, CardSprite.W * this.midS + 12, CardSprite.H * this.midS + 12);
            }
            return;
        }
        var st = this.state;
        if (!GinMeld.canExtend(st.melds[idx].cards, card)) return;

        var r = null, i;
        for (i = 0; i < this.meldRect.length; i++) {
            if (this.meldRect[i].idx === idx) { r = this.meldRect[i].rect; break; }
        }
        if (!r) return;
        CardTable.roundRect(this._dnHot, r.x - 3, r.y - 3, r.width + 6, r.height + 6,
                            8, cc.color(0, 0, 0, 0),
                            TongitsTable.c(TongitsDefs.C.meldHot));

        // Nhan noi day luat bang giao dien chu khong bang man huong dan 5 trang.
        var owner = st.melds[idx].owner;
        if (owner === 0) this._setTurnLine('', 'SAPAW ONTO YOUR OWN MELD');
        else this._setTurnLine(this.names[owner],
                               ' - SAPAW' + (st.canFight(owner) ? ' LOCKS THEIR FIGHT' : ''),
                               TgKit.seatColor(owner));
    },

    _highlightTargets: function (list) {
        this._dnHot.clear();
        for (var i = 0; i < list.length; i++) {
            for (var j = 0; j < this.meldRect.length; j++) {
                if (this.meldRect[j].idx !== list[i].m) continue;
                var r = this.meldRect[j].rect;
                CardTable.roundRect(this._dnHot, r.x - 3, r.y - 3,
                                    r.width + 6, r.height + 6, 8,
                                    cc.color(0, 0, 0, 0),
                                    TongitsTable.c(TongitsDefs.C.meldHot));
            }
        }
    },

    _dropCard: function (card, p) {
        if (!this._canAct()) { this._syncAll(TongitsTable.SNAP); return; }
        var moves = this._legal(), i;

        // Tha len mot bo -> sapaw.
        var idx = this._meldUnder(p);
        if (idx >= 0) {
            for (i = 0; i < moves.length; i++) {
                if (moves[i].t === 'SAPAW' && moves[i].c === card && moves[i].m === idx) {
                    this._apply(moves[i], 0);
                    return;
                }
            }
            this._toast('CARD DOES NOT FIT THAT MELD');
        } else if (this._inSlot(p, this.discX) ||
                   (p.y > this.handY + TongitsTable.DROP_ABOVE && p.y < this.boxY)) {
            // 14/09: tha len chong bai thai, hoac tha cao hon tam tay bai (duoi
            // khung bo) -> BO LA.
            for (i = 0; i < moves.length; i++) {
                if (moves[i].t === 'DISCARD' && moves[i].c === card) {
                    this._apply(moves[i], 0);
                    return;
                }
            }
        }
        this._syncAll(TongitsTable.SNAP);
    },

    /**
     * Hai bot tra loi LAN LUOT, moi nguoi mot nhip 0,8 giay (§4).
     *
     * Nguoi choi cung co the la nguoi tra loi - luc do man fight hien hai nut
     * TAKE / FOLD, va TAKE xam kem LY DO neu ho khong du dieu kien.
     *
     * Cam quang cao trong ca doan nay (§5). `this.fighting` khoa luon `_step`
     * de khong co duong nao khac cham vao state giua chung.
     */
    _openFight: function (ev) {
        var self = this;
        this.fighting = true;
        this._clockStop();
        this._clkKey = '';

        this.panel = TongitsFightPanel.show(this, {
            caller: ev.seat,
            names: this.names,
            seats: ev.queue.slice()
        });
        this.scheduleOnce(function () { self._fightStep(); },
                          TongitsDefs.FIGHT_BEAT_SEC);
    },

    _fightStep: function () {
        var self = this;
        var st = this.state;

        if (st.phase !== 'FIGHT_RESPONSE') { this._fightDone(); return; }

        var seat = st.turn;
        var moves = st.legalMoves(seat);
        // 15/09 (anh chot): bi gui bai chi khoa quyen HO, KHONG khoa quyen nhan -
        // nen o day hoi `canChallenge`, khong phai `canFight`.
        var canTake = st.canChallenge(seat);

        if (seat === 0) {
            var why = '', mode = '';
            if (!canTake) {
                if (st.isBurned(0)) { mode = 'BURNED'; why = 'NO MELD DOWN - YOU ARE BURNED, PAY DOUBLE'; }
                else { mode = 'FOLD'; why = 'NO MELD DOWN - YOU CANNOT CHALLENGE'; }
            }
            this.panel.askUser(canTake, why, function (isTake) {
                self._fightPlay(seat, isTake, moves);
            }, mode);
            return;
        }

        var d;
        try {
            d = this.bots[seat].decide(TongitsAI.viewFor(st, seat), moves);
        } catch (e) {
            cc.log('TONGITS: bot tra loi fight loi: ' + e);
            d = { move: { t: 'FOLD' } };
        }
        var take = (d && d.move && d.move.t === 'TAKE');
        // 03/11 (ao FIESTA): bong "..." canh bot trong luc "nghi" (panel chi ve khi ao co thinkMaker).
        if (this.panel && this.panel.thinking) this.panel.thinking(seat, true);
        this.scheduleOnce(function () {
            self._fightPlay(seat, take, moves);
        }, TongitsDefs.FIGHT_BEAT_SEC);
    },

    _fightPlay: function (seat, isTake, moves) {
        var self = this, i, mv = null;
        var want = isTake ? 'TAKE' : 'FOLD';
        for (i = 0; i < moves.length; i++) if (moves[i].t === want) mv = moves[i];
        if (!mv) mv = { t: 'FOLD' };
        // Bo ma dang chay = BURNED (mang xam toi), khong phai FOLD (anh soi 14/09).
        var burned = (mv.t !== 'TAKE') && this.state.isBurned(seat);

        var ev = this.state.apply(mv);
        for (i = 1; i < TongitsDefs.PLAYERS; i++) {
            if (this.bots[i]) this.bots[i].observe(TongitsAI.viewFor(this.state, i), ev);
        }
        if (this.panel && this.panel.alive()) this.panel.answer(seat, mv.t === 'TAKE', burned ? 'BURNED' : '');
        this._save();

        // 15/09 (anh chot): nguoi cuoi cung tra loi xong - ba mang da du - thi
        // GIU LAI mot nhip dai hon truoc khi dong man, de kip nhin ai chon gi.
        var last = (this.state.phase !== 'FIGHT_RESPONSE');
        this.scheduleOnce(function () {
            if (self.state.phase === 'FIGHT_RESPONSE') self._fightStep();
            else self._fightDone();
        }, last ? TongitsDefs.FIGHT_HOLD_SEC : TongitsDefs.FIGHT_BEAT_SEC);
    },

    _fightDone: function () {
        var self = this;
        var r = this.state.result;
        if (!r || !this.panel || !this.panel.alive()) {
            this.fighting = false;
            this._step();
            return;
        }
        // 12/09 (anh chot): bang fight bien mat -> ha not bo tren tay moi nguoi
        // xuong ban -> lat bai tren tay + diem tren avatar -> 1 s -> ket qua van
        // (khong con bang den tong ket fight).
        this.panel.close();
        this.panel = null;
        this._fightReveal(function () {
            self.fighting = false;
            self._revealed = true;
            self._endHand();
        });
    },

    _fightReveal: function (cb) { this._revealAll(cb); },

    /**
     * Ket van (14/09, anh chot: "het van nhanh qua, khong kip xem"): dien TUNG
     * NGUOI - bot trai, bot phai, roi minh: bo con tren tay ha xuong ban (bay),
     * tay ngua ra, diem hien tren avatar; xong het moi goi cb (VICTORY/DEFEAT).
     */
    _revealAll: function (cb) {
        var self = this, st = this.state, r = st.result;
        var order = [1, 2, 0], k = 0;
        this._showSeat = {};
        var one = function () {
            if (!self.state || !self.getParent()) return;
            if (k >= order.length) {
                self.scheduleOnce(function () { self._showSeat = {}; cb(); }, TongitsTable.REVEAL_END);
                return;
            }
            var s = order[k++], i, j;
            var best = GinMeld.best(st.hands[s]);
            for (i = 0; i < best.melds.length; i++) {
                var cs = best.melds[i].slice().sort(function (a, b) { return a - b; });
                for (j = 0; j < cs.length; j++) {
                    var q = st.hands[s].indexOf(cs[j]);
                    if (q >= 0) st.hands[s].splice(q, 1);
                }
                if (s !== 0) self._spawnFrom(s, { t: 'meld', cards: cs });
                st.melds.push({ owner: s, cards: cs, kind: GinMeld.isSet(cs) ? 'set' : 'run', late: true });
            }
            self._showSeat[s] = true;
            self._syncAll(TongitsTable.FLY);
            if (r && r.points) {
                self._seat[s].showPts(r.points[s], (s === r.winner) ? cc.color(255, 225, 80) : null);
                self._tgPopIn(self._seat[s].pts);
            }
            self.scheduleOnce(one, TongitsTable.REVEAL_STEP);
        };
        one();
    },

    /* ===================================================================== *
     * 8. KET VAN / KET TRAN
     * ===================================================================== */

    /**
     * 16/09 (anh chot): TONGITS - het sach bai tren tay - la cu thang co ten
     * rieng, phai duoc phô ra han mot bang (xem `TgKit._tgSpecialWin`). Bang
     * hien 3 giay roi van ket thuc BINH THUONG: `_endHand` tu goi lai chinh no,
     * lan hai `_specHand` da bang van nay nen chay thang xuong.
     */
    _endHand: function () {
        var self = this;
        var st = this.state;
        var r = st.result;
        if (!r || this._resultOpen) return;

        if (r.type === 'TONGITS' && this._specHand !== st.handNo) {
            this._specHand = st.handNo;
            var gs = [], mi;
            for (mi = 0; mi < st.melds.length; mi++) {
                if (st.melds[mi].owner === r.winner) gs.push(st.melds[mi].cards.slice());
            }
            this._tgSpecialWin({
                key: 'title_tongits', fallback: 'TONGITS',
                seat: r.winner, name: this.names[r.winner],
                line: ' WENT TONGITS - HAND CLEARED!',
                groups: gs
            }, function () { self._endHand(); });
            return;
        }
        // 03/11/2026 (anh chot): BISAKLAT - tay vua chia da thanh bo het, thang
        // ngay. Cung bang chuc mung cua TONGITS (bay bai theo tung bo), roi ket
        // van binh thuong. Chu art rieng (`title_bisaklat`) do theme nap; chua co
        // thi `_tgSpecialWin` ve chu fallback.
        if (r.type === 'BISAKLAT' && this._specHand !== st.handNo) {
            this._specHand = st.handNo;
            this._tgSpecialWin({
                key: 'title_bisaklat', fallback: 'BISAKLAT!',
                seat: r.winner, name: this.names[r.winner],
                line: ' - ALL CARDS IN MELDS FROM THE DEAL!',
                groups: (r.groups || []).slice()
            }, function () { self._endHand(); });
            return;
        }

        this._resultOpen = true;

        if (r.type === 'TONGITS' && r.winner === 0) this.tongitsWins++;
        cc.log('TONGITS: ket van ' + r.type + ' thang=' + r.winner + ' diem=' + r.points.join('/'));
        for (var ei = 1; ei < TongitsDefs.PLAYERS; ei++) this._emoBot(ei, ei === r.winner ? 'win' : 'lose');
        // Dot 12: chip cua minh = coin vi -> cong/tru ngay.
        if (r.delta && r.delta[0]) { this._tgCoinDelta(r.delta[0]); this._tgGoldSync(); }

        // 14/09: dien lat bai tung nguoi (diem hien dan tren avatar) -> VICTORY /
        // DEFEAT -> bang tong ket. Sau fight thi _fightDone da dien roi.
        var fx = function () {
            self._endFx(r.winner === 0, function () {
                for (var k = 0; k < TongitsDefs.PLAYERS; k++) self._seat[k].hidePts();
                self._resultPanel(r);
            });
        };
        if (this._revealed) { this._revealed = false; fx(); }
        else this._revealAll(fx);
    },


    /**
     * Bao cho van bai biet ghe 0 con bao nhieu coin THAT.
     *
     * Chi dung de CAT khoan phai tra. `gold` khong dinh gi den cho nay: tien den
     * tu ngoai ban (x2 qua video, thuong tran) lam day vi chu khong phai thu
     * kiem duoc tren chieu bai.
     */
    _tgGoldSync: function () {
        if (this.state) this.state.coins0 = CardProfile.coins();
    },

    /**
     * Ghe cong duoc nhieu GOLD nhat trong tran. HOA thi KHONG phai ghe 0.
     *
     * 20/09 (anh soi): truoc do thang tran do bang TONG chip, ma chip cua ghe 0
     * la vi that con bot moi tran lay 1000 - ai co hon 1000 coin la thang tran
     * ngay tu luc chia bai dau: an khong `TgKit.MATCH_REWARD.win`, ti le thang
     * 100%, va `CardProfile.noteResult` day `autoLevel` len bot HARD du khong
     * thang van nao. Nguoi moi 300-500 coin thi nguoc lai, khong bao gio thang.
     * Uu tien ghe 0 khi hoa la mot bien the nho cua dung cai bat cong do.
     */
    _matchTop: function () {
        var g = this.state.gold, n = this.state.n, i, best = 0;
        for (i = 1; i < n; i++) if (g[i] > g[best]) best = i;
        if (best === 0) {
            for (i = 1; i < n; i++) if (g[i] === g[0]) return i;
        }
        return best;
    },

    /** Bang tong ket van: avatar + ten | PTS | WIN/LOSE | CHIPS (vo Tongits Go). */
    _resultPanel: function (r) {
        var self = this;
        var st = this.state;
        var over = st.isMatchOver();
        var n = st.n, i;

        var won = this._matchTop();
        var matchWon = (won === 0);

        var ph = 46 + 24 + 22 + 44 * n + (over ? 150 : 150);   // dot 12: +50 cho nut x2
        var panel = TgKit.panel(this, 560, ph);
        var y = panel.h - 44;

        var head = 'HAND OVER';
        var col = TongitsDefs.C.gold;
        if (r.type === 'TONGITS') {
            head = (r.winner === 0) ? 'TONGITS!' : (this.names[r.winner] + ' GOES OUT');
            col = (r.winner === 0) ? TongitsDefs.C.win : TongitsDefs.C.lose;
        } else if (r.type === 'BISAKLAT') {
            head = (r.winner === 0) ? 'BISAKLAT!' : (this.names[r.winner] + ' - BISAKLAT');
            col = (r.winner === 0) ? TongitsDefs.C.win : TongitsDefs.C.lose;
        } else if (r.type === 'STOCK_OUT') {
            head = 'STOCK OUT';
        } else if (r.type === 'FIGHT') {
            head = r.caught ? 'FIGHT - CALLER CAUGHT' : 'FIGHT WON';
        }
        if (over) {
            var banner = TonkUi.icon(matchWon ? 'win_text' : 'lose_text', 250, 70);
            banner.setPosition(panel.x + panel.w / 2, panel.y + panel.h + 8);
            panel.node.addChild(banner, 3);
        } else {
            var tt = TonkUi.text(head, 28, { color: TgKit.c(col) });
            tt.setPosition(panel.x + panel.w / 2, panel.y + y);
            panel.node.addChild(tt, 2);
        }
        y -= 36;
        TgKit.panelText(panel, this._potLine(r), 14, y, TgKit.c(TongitsDefs.C.ink2));
        y -= 26;

        var px = panel.x, pw = panel.w;
        var cName = px + 70, cPts = px + pw - 230, cDelta = px + pw - 130, cChips = px + pw - 30;
        var hdr = function (sx, sy, ax, str) {
            var h = TonkUi.text(str, 12, { color: TgKit.c(TongitsDefs.C.ink2), ax: ax, font: TonkUi.FONT });
            h.setPosition(sx, sy); panel.node.addChild(h, 2);
        };
        hdr(cName, panel.y + y, 0, 'PLAYER'); hdr(cPts, panel.y + y, 1, 'PTS');
        hdr(cDelta, panel.y + y, 1, 'WIN/LOSE'); hdr(cChips, panel.y + y, 1, 'COINS');
        y -= 28;
        for (i = 0; i < n; i++) {
            var winner = (i === r.winner);
            var ry = panel.y + y;
            var row = TonkUi.slice('plate', pw - 32, 40);
            row.setPosition(px + pw / 2, ry);
            panel.node.addChild(row, 1);
            if (winner) {
                var fr = new cc.DrawNode();
                var hw = (pw - 32) / 2, hh = 20;
                fr.drawRect(cc.p(-hw, -hh), cc.p(hw, hh), cc.color(255, 214, 0, 40), 2, cc.color(255, 214, 0, 255));
                fr.setPosition(px + pw / 2, ry);
                panel.node.addChild(fr, 2);
            }
            var av = (i === 0) ? TonkUi.icon('avatar_me', 34, 34) : TonkUi.avatar(i, 34);
            av.setPosition(px + 40, ry);
            panel.node.addChild(av, 2);
            var c = winner ? TongitsDefs.C.gold : TongitsDefs.C.ink;
            var cell = function (sx, ax, str, cc_, size) {
                var tx = TonkUi.text(str, size || 20, { color: TgKit.c(cc_), ax: ax, font: TonkUi.FONT });
                tx.setPosition(sx, ry); panel.node.addChild(tx, 2);
            };
            cell(cName, 0, this.names[i] + (r.burned[i] ? '  (burned x2)' : ''), c);
            cell(cPts, 1, '' + r.points[i], c);
            var dlt = r.delta[i];
            cell(cDelta, 1, (dlt >= 0 ? '+' : '') + dlt,
                 dlt > 0 ? TongitsDefs.C.win : (dlt < 0 ? TongitsDefs.C.lose : c));
            cell(cChips, 1, TongitsTable.gold(st.gold[i]), c);
            y -= 44;
        }

        if (over) {
            panel.node.removeFromParent(true);
            this._matchOverBig(r);
            return;
        }
        var goNext = function () {
            panel.node.removeFromParent(true);
            self._resultOpen = false;
            self._nextHandWithAd();
        };
        var btn = TgKit.button(this, 'NEXT HAND', 190, 48, goNext, panel.node, { skin: 'orange' });
        btn.setPosition(panel.x + panel.w / 2, panel.y + 54);
        // Dem nguoc tren nut (anh gop y 11/09): khong bam thi 5 s sau tu sang van.
        this._countdownButton(panel.node, btn, 'NEXT HAND', goNext);
        // Dot 12: x2 tien thang van qua video (thong nhat voi Tonk / Gin).
        if (r.delta && r.delta[0] > 0) {
            self._tgDoubleUp(panel.node, {
                x: panel.x + panel.w / 2, y: panel.y + 108, w: 200, h: 42, z: 2,
                font: TonkUi.FONT, amount: r.delta[0], kind: 'tongits_x2',
                onDone: function () { self.refreshCoins(); self._tgGoldSync(); }
            });
        }
    },

    /**
     * Ket TRAN (11/09): bang ket tran hoanh trang dung chung TgKit._matchOverPanel.
     * Thuong theo hang chip: nhat TgKit.MATCH_REWARD.win (+ thuong moi van thang
     * bang Tongits), nhi TgKit.MATCH_REWARD.second. Nut: CHIPS (nap chip qua
     * video khi het chip), PLAY AGAIN, LOBBY.
     */
    _matchOverBig: function (r) {
        var self = this;
        var st = this.state, n = st.n, i;
        // Hang theo gold cua tran; hoa thi ghe 0 xep duoi (xem `_matchTop`).
        var rank = 0;
        for (i = 1; i < n; i++) if (st.gold[i] >= st.gold[0]) rank++;
        var won = (rank === 0);

        var gain = 0;
        if (won) gain = TgKit.MATCH_REWARD.win + this.tongitsWins * TongitsDefs.COIN_TONGITS_BONUS;
        else if (rank === 1) gain = TgKit.MATCH_REWARD.second;
        if (gain) CardProfile.addCoins(gain);
        var s = CardProfile.stats('tongits');
        s.played = (s.played | 0) + 1;
        if (won) s.won = (s.won | 0) + 1;
        // 'Most coins' trong ho so = tran an dam nhat tu truoc den nay.
        if (st.gold[0] > (s.bestScore | 0)) s.bestScore = st.gold[0];
        CardProfile.touch();
        var foe = 1;
        for (i = 2; i < n; i++) if (st.gold[i] > st.gold[foe]) foe = i;
        var ask = CardProfile.noteResult('tongits', won,
                      CardProfile.margin(st.gold[0], st.gold[foe]));
        CardProfile.flush();
        TongitsTable.clearSave();
        this.refreshCoins();

        var buttons = [];
        buttons.push({ label: 'PLAY AGAIN', skin: 'orange', cb: function () {
            self._resultOpen = false;
            if (self._tgBroke(self.stake)) return;   // dot 12: pha san -> ve sanh
            CardAds.onReplayTap(function () {
                if (ask) self._askEasier();
                else self._replay();
            });
        } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () {
            self._resultOpen = false;
            self.scene.backToLobby();
        } });
        this._matchOverPanel({
            names: this.names, chips: st.gold.slice(0, n), won: won, gain: gain,
            fmt: TongitsTable.gold,
            seat0LastOnTie: true,   // 02/10 #H: hoa thi ghe 0 xep duoi, khop `rank` (>=) / `_matchTop`
            sub: 'MOST COINS WON AFTER ' + st.matchHands + ' HANDS WINS', buttons: buttons
        });
    },

    _replay: function () {
        this.seed = (Date.now() & 0x7fffffff) | 1;
        this.tongitsWins = 0;
        this.rebuyLeft = 1;
        this._newMatch(false);
    },

    /**
     * Thua lien tiep den nguong thi HOI, khong bao gio tu ha do kho.
     *
     * 08-BOT-CHUNG §1: doi do kho sau lung nguoi choi la gian lan, va ho nhan ra
     * - van thu sau bong de den vo ly thi cam giac thang cung mat luon.
     * Popup chuan co hai nut: Confirm = ha, Cancel = giu; ca hai deu vao van moi.
     */
    _askEasier: function () {
        var self = this;
        if (this.levelIdx <= 0) { this._replay(); return; }
        var go = function (down) {
            if (down) {
                CardProfile.setBotLevel('tongits', self.levelIdx - 1);
                self.levelIdx--;
                self.level = CardBot.levelName(self.levelIdx);
            }
            self._replay();
        };
        this.confirmBox('TRY AN EASIER TABLE?', 'Bots will play softer (now ' + this.level + ')',
                        function () { go(true); }, function () { go(false); });
    },

    /**
     * Interstitial o cu TAP NEXT HAND, co san 60 giay (§5).
     *
     * Chieu o CU TAP chu khong o luc van ket thuc - luat da chot cua du an
     * (#441/#445/#446). Vua thua ma quang cao nhay ra bi doc la "game phat minh
     * vi thua"; o cu tap thi ho da quyet dinh choi tiep, tuc da san sang doi.
     */
    _nextHandWithAd: function () {
        var self = this;
        if (this._tgBroke(this.stake)) return;   // dot 12: pha san -> ve sanh
        this._tgNextHand(function () { self._startHand(); });
    },

    /** Ket van ma khong co bang rieng (fight da ngua bai roi). */
    _afterResult: function () {
        var self = this;
        this._resultOpen = false;
        if (this.state.isMatchOver()) {
            this._resultOpen = true;
            var r = this.state.result;
            this._matchOverBig(r);
            return;
        }
        // Nut CONTINUE cua man fight CHINH LA cu tap "di van sau", nen chen
        // interstitial o day la dung luat #441: nguoi choi da chu dong bam de di
        // tiep.
        this._nextHandWithAd();
    },

    /**
     * Ghi sau MOI nuoc.
     *
     * Van Tongits 4-8 phut. Nguoi choi bi goi dien, he dieu hanh giet app, quay
     * lai thay van bay sach - do la lan cuoi ho mo game. CardProfile tu gop cac
     * lan ghi lien tiep nen ~20 lan goi mot van khong thanh 20 lan setItem.
     */
    _save: function () {
        return;   // dot 12: bo "choi tiep" (roi ban la mat tien trinh)
        if (!this.state) return;
        if (this.state.isHandOver()) { TongitsTable.clearSave(); return; }
        // Giua man FIGHT thi KHONG ghi de. `TongitsState.restore` tu choi pha
        // 'FIGHT_RESPONSE' (khong co cach nao dung lai hang doi tra loi cho dung),
        // nen ghi vao day la bien mot ban luu tot thanh mot ban luu chet: sanh
        // doc thay hong, an nut RESUME, ca tran di mat. Giu nguyen ban truoc do -
        // no dung o ngay truoc cu ho, choi lai tu do la cong bang.
        if (this.state.phase === 'FIGHT_RESPONSE') return;
        var d = this.state.serialize();
        d.lv = this.levelIdx;
        d.adMs = this.lastAdMs;
        var p = CardProfile.data();
        if (!p.tongits) p.tongits = {};
        p.tongits.save = d;
        CardProfile.touch();
    },

    /* ===================================================================== *
     * 10. VAT
     * ===================================================================== */

    /** MOT dong tra loi "vi sao van dung lai?" ngay luc bai lat. */
    _handOverLine: function (r) {
        if (!r) return '';
        // 01/10 (play test): names[0] la 'YOU' - ghep thang thanh 'YOU WINS',
        // 'YOU HAS'. Va STOCK OUT hoa diem la CHIA tien, khong phai mot nguoi.
        var me = (r.winner === 0), who = this.names[r.winner] || '';
        if (r.type === 'TONGITS') return (me ? 'YOU WENT' : who + ' WENT') + ' TONGITS!';
        if (r.type === 'BISAKLAT') return 'BISAKLAT! ' + (me ? 'YOUR' : who + '\'S') + ' WHOLE HAND IS MELDS';
        if (r.type === 'STOCK_OUT') {
            if (r.winners && r.winners.length > 1) return 'STOCK OUT - ' + this._splitNames(r.winners) + ' TIE FOR LOWEST';
            return 'STOCK OUT - ' + (me ? 'YOU HAVE' : who + ' HAS') + ' THE LOWEST HAND';
        }
        if (r.type === 'FIGHT') return r.caught ? 'FIGHT - CALLER CAUGHT' : (me ? 'YOU WIN' : who + ' WINS') + ' THE FIGHT';
        return (me ? 'YOU WIN' : who + ' WINS') + ' THE HAND';
    },

    /** 'YOU AND TOTOY' / 'TOTOY AND OSCAR' / 'YOU, TOTOY AND OSCAR'. */
    _splitNames: function (seats) {
        var nm = [], i;
        for (i = 0; i < seats.length; i++) nm.push(this.names[seats[i]] || '');
        if (nm.length < 2) return nm.join('');
        return nm.slice(0, -1).join(', ') + ' AND ' + nm[nm.length - 1];
    },

    /** Dong phu duoi tieu de bang ket van: ai an pot (hoa thi CHIA). */
    _potLine: function (r) {
        if (r.type === 'STOCK_OUT' && r.winners && r.winners.length > 1) return this._splitNames(r.winners) + ' SPLIT THE POT';
        return (r.winner === 0) ? 'YOU TAKE THE POT' : (this.names[r.winner] || '') + ' TAKES THE POT';
    },

})));

/* ═══ hang so hinh hoc ═══════════════════════════════════════════════════ */

TongitsTable.COL_W     = 128;   // be ngang cot nut ben phai
TongitsTable.SQUEEZE_Y = 132;   // moc co dinh khi bop bo cuc vi banner
TongitsTable.CLOCK_H   = 7;
TongitsTable.SEL_LIFT  = 12;    // la dang chon nhac len ngan nay
TongitsTable.DROP_ABOVE = 70;   // tha cao hon tam tay bai ngan nay = bo la
TongitsTable.FLY       = 0.20;  // mot la bay trong luc choi
TongitsTable.SNAP      = 0.10;  // nhay ve cho (chon / huy keo)
TongitsTable.BEAT      = 0.26;  // nghi giua hai nuoc
// 20/09 (anh: "them thoi gian de co thoi gian nhin lau hon"). 4 -> 9: gio mot
// luot mo CA HAI tay bot, ma hai quat 10-12 la thi doc het khong kip trong 4
// giay. Van la mot luot moi van.
TongitsTable.PEEK_SEC  = 9.0;
TongitsTable.FAN_MAX   = 150;   // quat bai bot dang ngua rong toi da (14/09)
TongitsTable.REVEAL_STEP = 1.1; // ket van: moi nguoi lat bai cach nhau ngan nay
TongitsTable.REVEAL_END  = 0.8; // ...roi dung them truoc VICTORY/DEFEAT

TongitsTable.Z_CARD  = 100;
TongitsTable.Z_LABEL = 4000;

/* ═══ luu / nap - sanh cung doc de biet co hien nut RESUME ═══════════════ */

/**
 * Ban luu nam trong `card_profile.tongits.save` (07 §3), khong phai mot khoa
 * localStorage rieng: ho so bai da co san co che gop ghi va di tru khoa thieu,
 * them mot khoa rieng la them mot thu co the lech phien ban mot minh.
 */
/** GOLD cua mot ghe trong tran -> chuoi co dau. 21/09: dung chung `TgKit.gold`. */
TongitsTable.gold = function (v) { return TgKit.gold(v); };

TongitsTable.loadSave = function () {
    var p = CardProfile.data();
    return (p && p.tongits) ? (p.tongits.save || null) : null;
};

TongitsTable.clearSave = function () {
    var p = CardProfile.data();
    if (p && p.tongits && p.tongits.save) {
        p.tongits.save = null;
        CardProfile.touch();
    }
};

/**
 * Co van dang do choi tiep duoc khong.
 *
 * Kiem bang `restore()` chu khong chi xem chuoi co ton tai: ban luu cua phien
 * ban cu van parse ra JSON hop le, va sanh ma hien RESUME cho mot ban luu hong
 * thi bam vao la man trang.
 */
TongitsTable.hasSave = function () {
    var d = TongitsTable.loadSave();
    if (!d) return false;
    return TongitsState.restore(d) !== null;
};

/** Mang [r,g,b] / [r,g,b,a] -> cc.color. Xem ghi chu dau TongitsDefs.js. */
TongitsTable.c = function (a) {
    return cc.color(a[0], a[1], a[2], (a[3] === undefined) ? 255 : a[3]);
};

/** Luat tom tat cho bang RULES trong menu. */
/** Luat co hinh (dot 12). */
(function () {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
    // 21/09 (anh chot): moi con so tien trong chu luat lay tu TongitsDefs.
    var R = TongitsDefs.RULES, P = TongitsDefs.PAY, B = R.burnedDouble ? 2 : 1;
TongitsTable.RULES_PAGES = [
        { title: 'MELDS & TURN',
          head: [
            { h: '1. MELDS' },
            { t: '3 players, 12 cards each (dealer 13). Points: A = 1, 2-10 face value, J Q K = 10. Melds count 0 - only loose cards count against you.' }
          ],
          blocks: [
            [ { lab: 'SET', cards: [C(0, 4), C(2, 4), C(3, 4)], note: 'three or four of a rank' },
              { lab: 'RUN', cards: [C(1, 6), C(1, 7), C(1, 8), C(1, 9)], note: 'three or more in a row, one suit' },
              { lab: 'SPECIAL', cards: [C(0, 9), C(1, 9), C(2, 9), C(3, 9)],
                note: 'four of a rank...' },
              { lab: 'SPECIAL', cards: [C(2, 4), C(2, 5), C(2, 6), C(2, 7), C(2, 8)],
                note: '...or a run of five or more' } ],
            [ { lab: 'SAPAW', cards: [C(0, 4), C(2, 4), C(3, 4), C(1, 4)],
                note: 'add a card to ANY meld on the table - yours or an opponent\'s' },
              { t: 'Sapaw a meld and its OWNER cannot call a fight on their next turn - even when the meld is your own.' },
              // 04/11/2026 v6: nhan SPECIAL va luat mien CHAY cung mot nguon (TongitsState.specialMelds)
              { t: 'A meld kept IN HAND still scores 0 and nobody can sapaw it. Four of a rank or a run of 5+ is marked SPECIAL - holding one also saves you from BURNED.' } ]
          ],
          tail: [
            { h: '2. YOUR TURN' },
            { t: 'DRAW from the stock - or take the discard ONLY if it completes a meld you lay down at once - then MELD or SAPAW, then DISCARD one card.' }
          ] },

        { title: 'TONGITS & FIGHT',
          head: [
            { h: '3. TONGITS' },
            { lab: 'TONGITS', labW: 92, gapW: 12,
              cards: [C(0, 3), C(2, 3), C(3, 3), -1,
                      C(1, 5), C(1, 6), C(1, 7), -1,
                      C(0, 12), C(1, 12), C(2, 12), -1,
                      C(3, 0), C(3, 1), C(3, 2)],
              note: 'all 12 cards in melds - hand empty' },
            // 04/11/2026 v6 (anh chot): nut TONGITS! (TongitsState.goOutPlan) - gop vao cung doan cho trang khong tran
            // 05/11/2026 v7: nut chi hien khi tay = cac bo + TOI DA MOT la le
            { t: 'Play your last card and you win at once - the gold TONGITS! button shows when your hand is all melds plus at most ONE loose card. Everyone pays you ' + R.tongitsMul + ' x stake' +
                 (B > 1 ? ' - a burned player pays double, ' + (R.tongitsMul * B) + ' x.' : '.') },
            { h: '4. FIGHT (DRAW)' },
            { t: 'No points limit: with a meld down that nobody has sapawed, you may call a fight before you draw. Others fold or challenge - the LOWEST hand wins, so call light.' },
            { lab: 'LIGHT HAND', labW: 92, cards: [C(2, 0), C(0, 1)],
              note: '3 points - a safe call' }
          ] },

        /* 21/09: bang "ai tra ai" doi tu trang 2 sang day - trang 2 dac qua,
         * bang phai co chu 4 lan van tran san; trang COINS thi con thua cho. */
        { title: 'COINS',
          head: [
            { h: '5. WHO PAYS' },
            { head: true, r: [ { x: 0, t: 'LOSER' }, { x: 340, t: 'PAYS THE WINNER' } ] },
            { ind: 14, r: [ { x: 0, t: 'Stock runs out - higher hand' }, { x: 340, t: P.STOCK_OUT + ' x stake' } ] },
            { ind: 14, r: [ { x: 0, t: 'Folded a fight' }, { x: 340, t: P.FOLD + ' x stake' } ] },
            { ind: 14, r: [ { x: 0, t: 'Lost a fight you joined' }, { x: 340, t: P.FIGHT + ' x stake' } ] },
            { ind: 14, r: [ { x: 0, t: 'Someone made tongits' }, { x: 340, t: R.tongitsMul + ' x stake' } ] }
          ].concat(R.bisaklat ? [
            // 03/11/2026 (anh chot): BISAKLAT - them vao bang luat.
            { ind: 14, r: [ { x: 0, t: 'Someone had BISAKLAT' }, { x: 340, t: P.BISAKLAT + ' x stake' } ] }
          ] : []).concat(B > 1 ? [
            { ind: 14, r: [ { x: 0, t: 'BURNED - no meld, no SPECIAL' }, { x: 340, t: 'pays DOUBLE' } ] },
            { gap: 4 },
            { t: 'Burned doubles what you pay when the stock runs out, when you fold, or when someone makes tongits - not the ' +
                 P.FIGHT + ' x of a fight you joined, since you cannot join one without a meld down.' }
          ] : []).concat([
            { gap: 6 },
            { t: 'A match is ' + TongitsDefs.MATCH_HANDS + ' hands. Most coins won over the match takes ' +
                 TgKit.MATCH_REWARD.win + ' coins (+' + TongitsDefs.COIN_TONGITS_BONUS +
                 ' for every hand you won by tongits), second place ' + TgKit.MATCH_REWARD.second +
                 '. Out of coins? The lobby gives daily support.' }
          ]) }
    ];
    // 03/11/2026 (anh chot "them vao rule book"): BISAKLAT o trang TONGITS & FIGHT,
    // ngay sau muc TONGITS - cung la mot cach "het bai" thang ngay.
    if (R.bisaklat) {
        var pg = TongitsTable.RULES_PAGES[1].head;
        pg.splice(3, 0,
            { lab: 'BISAKLAT', labW: 92, gapW: 12,
              cards: [C(2, 2), C(2, 3), C(2, 4), -1,
                      C(3, 6), C(1, 6), C(0, 6), -1,
                      C(0, 8), C(0, 9), C(0, 10), -1,
                      C(3, 12), C(2, 12), C(1, 12)],
              note: 'dealt hand already all melds' },
            { t: 'Dealt a hand that is ALL melds (dealer: all 13 cards)? You win before anyone moves - each player pays ' +
                 P.BISAKLAT + ' x stake.' });
    }
})();

TongitsTable.RULES = [
    'GOAL: empty your hand (TONGITS) or hold the fewest points when the',
    'stock runs out. Face cards 10, aces 1, others face value.',
    '',
    'TURN: draw from the stock, or take the top discard ONLY if it completes',
    'a meld you lay down right away. Then discard one card.',
    'MELD: 3+ of a kind or 3+ in a run of one suit, placed on the table.',
    'SAPAW: add cards to any meld on the table (yours or an opponent\'s).',
    'FIGHT: with a meld down, challenge on your turn before drawing.',
    'Others fold or take it; lowest hand among caller and takers wins.',
    'Everyone else pays the winner: fold x' + TongitsDefs.PAY.FOLD + ', lost showdown x' + TongitsDefs.PAY.FIGHT + '.',
    'Ties: taker beats caller, earlier taker beats later. Burned cannot take.',
    'STOCK OUT: lowest hand wins, each other player pays x' + TongitsDefs.PAY.STOCK_OUT + '.',
    'TONGITS: everyone pays x' + TongitsDefs.RULES.tongitsMul + '. The gold TONGITS! button lights up when',
    'your hand is all melds plus at most ONE loose card: it lays the melds,',
    'then sapaws or discards that last card for you.'
].concat(TongitsDefs.RULES.bisaklat ? [
    'BISAKLAT: dealt hand already all melds (dealer: all 13) - instant win,',
    'everyone pays x' + TongitsDefs.PAY.BISAKLAT + ' (never doubled).'
] : []).concat(TongitsDefs.RULES.burnedDouble ? [
    'BURNED: no meld down and no SPECIAL in hand (four of a rank, run of 5+)',
    'when the hand ends - you pay double (x' + (TongitsDefs.PAY.FOLD * 2) +
        ' / x' + (TongitsDefs.RULES.tongitsMul * 2) + ').'
] : []).concat([
    'BLOCKED: if an opponent sapaws your meld, you cannot fight this turn.',
    '',
    'MATCH: ' + TongitsDefs.MATCH_HANDS + ' hands. Most coins won over the match takes ' +
        TgKit.MATCH_REWARD.win + ' coins (+' + TongitsDefs.COIN_TONGITS_BONUS +
        ' per Tongits win), second place ' + TgKit.MATCH_REWARD.second + '.'
]);

/**
 * Art RIENG cua Tongits (res/Tongits, tools/extract_tongits_art.py) - dang ky
 * vao TonkUi o TongitsController.onEnter. Art chung (ban, nut, avatar) o res/Tonk.
 */
TongitsTable.ART = {
    fight_title:    { f: 'fight_title.png',    w: 480, h: 150 },
    fold_word:      { f: 'fold_word.png',      w: 300, h: 120 },
    fight_band:     { f: 'fight_band.png',     w: 900, h: 158 },
    fight_band_win: { f: 'fight_band_win.png', w: 900, h: 158 },
    fight_side:     { f: 'fight_side.png',     w: 843, h: 337 },
    no_fight:       { f: 'no_fight.png',       w: 39,  h: 43 },
    card_badge:     { f: 'card_badge.png',     w: 64,  h: 64, ins: [20, 20, 20, 20] },
    tag_fight:      { f: 'tag_fight.png',      w: 155, h: 48 },
    tag_fold:       { f: 'tag_fold.png',       w: 134, h: 48 },
    // 14/09 (anh chot): mang theo LOAI tra loi nhu ban goc - xanh CHALLENGE
    // (spine tg_channel), xam FOLD, xam toi BURNED (spine burned).
    fight_side_win:  { f: 'fight_side_win.png',  w: 843, h: 337 },
    fight_side_blue: { f: 'fight_side_blue.png', w: 843, h: 337 },
    fight_band_blue: { f: 'fight_band_blue.png', w: 1680, h: 295 },
    fight_side_dark: { f: 'fight_side_dark.png', w: 843, h: 337 },
    fight_band_dark: { f: 'fight_band_dark.png', w: 1680, h: 295 },
    challenge_word:  { f: 'challenge_word.png',  w: 360, h: 117 },
    burned_word:     { f: 'burned_word.png',     w: 449, h: 154 }
};
