/**
 * Pusoy - PusoyTable.js - MOT BAN cho ca van (anh chot 12/09, theo 4 anh
 * tham khao Tongits Go):
 *
 *   1. CHIA   52 la bay tu giua ban ve 4 ghe, up. Trong luc bay, thuat toan
 *             HARD (PusoyArrange, cat lat 12 ms/khung) tinh san cach xep tot
 *             nhat cho nguoi choi.
 *   2. CHO    bai minh lat ngua theo cach xep san (3 hang 3/5/5 xoe quat, sat
 *             day ben phai avatar), dong ho 30 s, hai nut READY / REARRANGE;
 *             bang XEP TU BAT ngay khi lat xong. Bot xep xong thi dong dau "Ready!".
 *   3. XEP    (REARRANGE) bang toi phu kin man: ba hang lon, ten bo + sao suc
 *             manh moi hang, dau dung/sai, cham hai la de doi cho, AUTO, READY,
 *             vong dem nguoc chung dong ho.
 *   4. NGUA   het gio hoac ai cung READY: lat TUNG TANG (tren -> giua -> duoi),
 *             moi ghe hien ten bo cua tang do, dai "+N FRONT HAND" ben canh,
 *             tong +/- de len avatar; cuoi cung SCOOP / FOUL / YOU WIN.
 *
 * Thay cho hai man PusoyArrangeUI + PusoyRevealUI cu (xoa 12/09). Luat va bot
 * KHONG doi: PusoyState / PusoyArrange / PusoyBot / PokerEval giu nguyen.
 *
 * Bay chep san: RepeatForever ngoai cung; DrawNode ve lai khi DOI, khong moi
 * khung; icon() da dat scale nen animation nhan getScale(); ngoai le trong
 * onTouchEnded bi JSB nuot im nen boc try/catch.
 */

/**
 * 03/11 (reskin PHARAOH'S GOLD): `PusoyPharaoh.table` (PusoyPharaohTable.js) GHI DE ham cung ten o day; ban goc
 * giu lai duoi ten `_pt<ten>` (vd `_pt_newHand`) cho ban Pharaoh goi ve khi chi them mot buoc.
 */
var PusoyTable = CardTable.extend(TgKit.mix((function (o) {
    var mix = (typeof PusoyPharaoh !== 'undefined' && PusoyPharaoh.table) ? PusoyPharaoh.table : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_pt' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    ctor: function (scene) {
        this._super({
            portrait: false,
            title: 'PUSOY',
            font: TonkUi.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });
        this._tgSkin();
        this.rulesText = PusoyTable.RULES;

        this.scene = scene;
        this.rules = scene.opts.rules;
        this.level = scene.opts.level;
        this.nP = this.rules.players;
        this.nBot = this.nP - 1;
        this.unit = this.rules.unitCoin;
        // 17/09 (anh chot): trang COIN ghi thang so tien theo muc cuoc cua ban nay,
        // nen bang luat phai dung SAU khi biet `unit` - khong con la hang tinh.
        this.rulesPages = PusoyTable.rulesPages(this.unit, this.rules.scoopBonus | 0);

        this.state = null;
        this.bots = [];
        this.names = [];
        this.phase = 'DEAL';
        this.rows = [[], [], []];      // cach xep hien tai cua minh (id la)
        this.map = {};                 // id -> CardSprite (bai minh)
        this.sp = [];                  // sp[ghe][hang][o] = CardSprite (bot: la up giu cho)
        this._ready = [];              // ghe nao da nop
        this._auto = null;             // job PusoyArrange dang chay
        this._autoDone = null;         // cach xep tot nhat tinh xong
        this._dealt = false;
        this._left = 0;
        this._gui = null;
        this._gone = false;

        this._build();
        // Dot 12: SAU _build (banner goi _layout ngay khi gan).
        this._tgInit(PusoyDefs, 'pusoy');
        this._emoInit(this.geo[0].ax + 46, this.geo[0].ay);
        this._newHand(scene.opts.seed);
    },

    /* == bo cuc ============================================================ */

    _build: function () {
        var W = this.W, H = this.H, i, self = this;

        // Co la tren ban: minh to hon bot mot chut, quat chong ngang.
        this.S_ME = PusoyDefs.S_ME;  this.S_OPP = PusoyDefs.S_OPP;
        this.geo = [];
        var sides = PusoyTable.SIDES[this.nP];
        for (i = 0; i < this.nP; i++) this.geo.push(this._geoFor(sides[i]));

        // Ghe. Ghe 0 (minh): avatar duoi cum bai, ten duoi avatar, vi coin duoi cung.
        this._seat = [];
        for (i = 0; i < this.nP; i++) {
            var g = this.geo[i];
            // 15/09 (anh soi): ghe z 45 - tren bai (10..40), duoi _fx (50): bai khong de len ten.
            // 15/09 (anh soi): ghe DONG BO voi Pusoy Dos / Tongits - align avatar (ten
            // TREN, tien DUOI thang tam), bot sat mep, minh goc duoi trai, vi coin
            // nam dung cho bang tien cua ghe minh.
            var sv = TgKit.seat(this, { me: i === 0, font: TonkUi.FONT, z: 45, count: false, align: 'avatar' });
            if (i === 0) {
                // 21/09 (anh chot): bang duoi avatar minh hien COIN TRAN nhu Tongits
                // / Tonk (truoc do giau vi vi coin nam o dung cho nay; vi gio o
                // goc tren phai).
                sv.placeMe(g.ax, g.ay);
                sv.show(true);
            } else {
                sv.place(g.px, g.ay, g.dir, 1);
                sv.show(true);
            }
            this._seat.push(sv);
        }
        // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
        this._tgCoinTopRight();

        // 16/09 (anh chot): "HAND x OF y" dat DUNG CHO cua Tongits - cot nhan
        // trai, can trai, x 16 / y 220 - va dau van thi bao bang bang giua ban
        // (_tgHandIntro) roi nhan moi noi len, giong het Tongits.
        // 21/09 (anh chot): dong do vao BANG THONG TIN nen den (TgKit._tgInfoLeft)
        // nhu Spades. Bang mot hang, dat quanh y 220 nhu nhan cu.
        this._infoX = 10;
        this._infoTop = 240;
        this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);

        // Dong ho bao thuc + so giay, nut READY / REARRANGE (an cho toi khi bai
        // minh lat xong).
        // Cot phai cum bai: READY tren, REARRANGE giua, dong ho duoi (bang tien
        // ghe phai nam tu y=260 tro len nen ca cot phai duoi 250).
        // 17/09 (anh chot): cot dong ho / nut day sang PHAI them 45 de nhuong cho
        // dau tick / X moi dung o MEP PHAI cum bai (giong bang xep).
        var bx = this.geo[0].bx + 250;
        this._clockSp = TonkUi.icon('clock', 76, 82);
        this._clockSp.setPosition(bx, 214);
        this.addChild(this._clockSp, 6);
        // So giay: giua MAT dong ho. 17/09 (anh soi) - mat dong ho (vong kem)
        // nam CAO hon tam anh ~4,5/129 px, thu lai theo chieu cao 82 la ~2,9 px,
        // the ma chu lai dat THAP hon tam 3 px -> lech gan 6 px, nhin ro la khong
        // giua. Va chu TRANG tren mat kem thi chim; doi sang nau dam.
        this._clockLb = TonkUi.text('30', 28, { color: PusoyTable.CLOCK_INK,
                                                shadowColor: cc.color(255, 242, 214) });
        this._clockLb.setPosition(bx, 217);
        this.addChild(this._clockLb, 7);
        this._btnReady = TgKit.button(this, 'READY', 150, 44, function () { self._onReady(); },
                                      null, { skin: 'orange', size: 20 });
        // 17/09: hai nut lui xuong 8 px - truoc day chan READY gan cham chan
        // dong ho (day dong ho o 173, dinh READY o 172).
        this._btnReady.setPosition(bx, 142);
        // 17/09 (anh soi): bam REARRANGE truoc day mo bang DUNG PHAT, bai da nam san
        // trong khung. Truyen `true` de 13 la BAY LEN tu ban nhu luc vua chia xong.
        this._btnArr = TgKit.button(this, 'REARRANGE', 150, 40, function () { self._openArrange(true); },
                                    null, { skin: 'blue', size: 16 });
        this._btnArr.setPosition(bx, 92);
        this._waitUi(false);

        this._hnSp = [];      // ten bo tung ghe/tang (man ngua)
        this._fx = new cc.Node();
        this.addChild(this._fx, 50);
    },

    /**
     * Hinh hoc mot ghe: tam cum bai (bx, by), avatar (ax, ay), huong dai +/-.
     * Bot: 3 hang up, 0,50; minh: 0,62. Hang 0 (chi tren) o TREN CUNG.
     */
    _geoFor: function (side) {
        var W = this.W, H = this.H;
        var g = { side: side };
        // 15/09 (anh soi): toa do ghe lay theo Pusoy Dos (ban 800x500): bot trai/phai
        // avatar tam x 61 / W-61, y 404; bot tren tam (W/2-87, 446); minh (58, 82).
        // Cum bai cua bot nam ngay ben canh avatar (phia vao ban), can giua theo
        // avatar; dai +/- nam DUOI bang tien.
        if (side === 'me') {
            g.S = this.S_ME; g.step = 30; g.rowH = 40; g.fan = 5; g.arc = 3;
            g.bx = W / 2 + 40; g.by = 108;
            g.ax = 50; g.ay = 82; g.dir = 1;   // 16/09: 58 -> 50, chua cho nut emoji khong de vao tay bai
            g.sx = W / 2 + 160; g.sy = 150; g.sdy = 28;    // dai +/- ben phai cum bai
        } else {
            g.S = this.S_OPP; g.step = 22; g.rowH = 32; g.fan = 6; g.arc = 2;
            // 15/09 (anh chot): ghe trai/phai HA xuong 404 -> 340 cho ban can doi (ba cum bai
            // bot khong dinh chum tren, mep duoi khong trong).
            var AV = 61, SEAT_Y = 340, CL = 31 + 20 + (CardSprite.W * g.S + 4 * g.step) / 2;
            // Cum bai thap hon avatar 24 px de hang tren cung (+quat) khong cham mep
            // tren / bang ten; dai +/- nam duoi hang thap nhat.
            if (side === 'left') {
                g.ax = AV; g.ay = SEAT_Y; g.dir = 1; g.px = AV + 47;
                g.bx = AV + CL; g.by = SEAT_Y - 24;
                g.sx = 12; g.sy = 250;
            } else if (side === 'right') {
                g.ax = W - AV; g.ay = SEAT_Y; g.dir = -1; g.px = W - AV - 47;
                g.bx = W - AV - CL; g.by = SEAT_Y - 24;
                g.sx = W - 12; g.sy = 250;
            } else {
                // Ghe tren: cum bai lech phai them 40 de dai +/- (150, duoi bang tien)
                // khong cham hang duoi cung; ten bo dat BEN PHAI cum (mep tren het cho).
                // 19/09 (anh: "bot tren cung slot ten hoi cham tran"):
                // 446 -> 432, xem chu thich cung ngay o PusoyDos/Poker.
                g.ax = W / 2 - 87; g.ay = 432; g.dir = 1; g.px = W / 2 - 40;
                g.bx = g.ax + CL + 32; g.by = 410;
                g.sx = g.ax - 100; g.sy = 370; g.sw = 150;
            }
            g.sdy = 22;
        }
        g.cardW = CardSprite.W * g.S;
        g.cardH = CardSprite.H * g.S;
        return g;
    },

    /** O thu `k` cua hang `r` tai ghe `s`. */
    _slotPos: function (s, r, k) {
        var g = this.geo[s], cap = PusoyTable.CAP[r];
        var w = g.cardW + (cap - 1) * g.step;
        var d = k - (cap - 1) / 2;
        var p = cc.p(g.bx - w / 2 + g.cardW / 2 + k * g.step,
                     g.by + (1 - r) * g.rowH - Math.abs(d) * (g.arc || 0));
        p.rot = d * (g.fan || 0);      // quat: la giua thang, hai ben nghieng dan
        return p;
    },

    /** Bay + xoay ve o (CardSprite.moveTo khong xoay). */
    _flyTo: function (sp, p, dur) {
        sp.moveTo(p.x, p.y, dur);
        sp.stopActionByTag(PusoyTable.TAG_ROT);
        var a = cc.rotateTo(dur, p.rot || 0);
        a.setTag(PusoyTable.TAG_ROT);
        sp.runAction(a);
    },

    _waitUi: function (on) {
        this._clockSp.setVisible(on);
        this._clockLb.setVisible(on);
        this._btnReady.setVisible(on);
        this._btnArr.setVisible(on);
        this._btnReady.setEnabled(on);
        this._btnArr.setEnabled(on);
        this._syncMarks(on);
    },

    /**
     * 17/09 (anh chot): dau **tick / X** cho ba hang cua minh NGAY TREN BAN, khong
     * phai mo bang xep moi thay. Co dau X (hang duoi yeu hon hang tren) thi nut
     * READY xam luon - dung y "co x thi ready cung bi disable".
     *
     * 17/09 (anh chot lai): dat ben **PHAI** cum bai cho giong bang xep bai; cot
     * dong ho / READY / REARRANGE da day sang phai them 45 de nhuong cho.
     */
    _syncMarks: function (on) {
        var r;
        if (!this.geo || !this.geo[0] || !this.rows) return;
        var g = this.geo[0];
        if (!this._mkSp) {
            this._mkSp = [];
            for (r = 0; r < 3; r++) {
                var nd = new cc.Node();
                this.addChild(nd, 45);
                this._mkSp.push(nd);
            }
        }
        if (!on || this.phase !== 'WAIT') {
            for (r = 0; r < 3; r++) this._mkSp[r].setVisible(false);
            return;
        }
        var bad = PusoyState.foulWhere(this._setting(), this.rules);
        var redA = (bad === 0) ? 1 : (bad === 1 ? 0 : -1);
        var redB = (bad === 0) ? 2 : (bad === 1 ? 1 : -1);
        var w = g.cardW + (PusoyTable.CAP[2] - 1) * g.step;
        for (r = 0; r < 3; r++) {
            var nd = this._mkSp[r];
            nd.removeAllChildren(true);
            nd.setVisible(true);
            nd.setPosition(g.bx + w / 2 + 26, g.by + (1 - r) * g.rowH);
            nd.addChild(TonkUi.icon((r === redA || r === redB) ? 'mark_bad' : 'mark_ok', 32, 32));
        }
        this._btnReady.setEnabled(bad < 0);
    },

    /* == van moi + chia bai ================================================ */

    _newHand: function (seed) {
        var i, s, r, k;
        this.seed = seed || ((Date.now() & 0x7fffffff) | 1);
        this.state = new PusoyState(this.rules, this.seed);
        this.state.handNo = this.scene.session.hands + 1;
        this._tgRigHook(this._tgDealMap());
        this.state.deal();

        if (!this.scene.personas || this.scene.personas.length !== this.nBot) {
            this.scene.personas = CardBot.pickPersonas(this.nBot, this.scene.tableSeed || this.seed);
        }
        if (!this.scene.identities || this.scene.identities.names.length !== this.nP) {
            this.scene.identities = TgKit.pickIdentities(this.scene.tableSeed || this.seed, this.nP);
        }
        var pers = this.scene.personas, id = this.scene.identities;
        TonkUi.setAvatars(id.avKeys);
        this.bots = [null];
        this.names = ['YOU'];
        this._seat[0].setName('YOU', TgKit.seatColor(0));
        for (i = 1; i < this.nP; i++) {
            this.bots.push(new PusoyBot(this.level, this.seed ^ (0x5eed * i), pers[i - 1]));
            this.names.push(id.names[i]);
            this._seat[i].setAvatar(id.avKeys[i]);
            this._seat[i].setName(id.names[i], TgKit.seatColor(i));
        }
        // 21/09 (anh chot): bang duoi avatar = COIN TRAN co dau (nhu Tongits /
        // Tonk), khong con von ao BOT_STACK. Van dau cua tran thi `matchNet` con
        // giu so cua tran truoc (controller chi xoa khi ghi ket qua van dau) -
        // xoa ngay o day de bang doc dung 0 tu luc chia.
        if ((this.scene.session.hands % PusoyDefs.HANDS_PER_MATCH) === 0) {
            this.scene.session.matchNet = [0, 0, 0, 0];
        }
        for (i = 0; i < this.nP; i++) this._seat[i].setChips(TgKit.gold(this._matchGold(i)));
        for (i = 0; i < this.nP; i++) this._ready[i] = false;
        this._tgInfoLeft(this._infoRows(), 0);
        this.refreshCoins();

        // Sprite: bot = la up giu cho; minh = la that (map theo id), tat ca up,
        // xep chong o giua ban roi bay ve.
        this.sp = [];
        this.map = {};
        var cx = this.W / 2, cy = this.H / 2 + 10, n = 0;
        for (s = 0; s < this.nP; s++) {
            this.sp.push([[], [], []]);
            var hand = this.state.hands[s];
            n = 0;
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var card = new CardSprite(hand[n], false);
                    // 16/09 (anh soi "la nho de len la to"): luc con CHONG o giua
                    // ban thi moi la phai cung mot co - truoc day moi la mang san
                    // co cua CHU no (minh 0,62 / bot 0,50) nen chong bai co la to
                    // la nho lech nhau, la bot (sinh sau) lai nam tren. Co that
                    // cua tung ghe duoc scale toi trong luc bay (_deal).
                    card.setScale(this.geo[0].S);
                    card.setPosition(cx, cy);
                    this.addChild(card, 10 + r * 10 + k);
                    this.sp[s][r].push(card);
                    if (s === 0) this.map[hand[n]] = card;
                    n++;
                }
            }
        }
        // 15/09 (anh chot lai): nen toi DUOI CHONG BAI o giua ban truoc khi chia -
        // khong phai o cho tung la. Chia xong thi mo di (_hideSlots trong _deal).
        this._slots = [];
        // 15/09 (anh chot lan 3): o nen NHO, chi hon la 8 px moi chieu - pile_zone
        // 9-slice khong xuong duoi 80 px duoc nen ve bang DrawNode (ve MOT lan).
        var pw = this.geo[0].cardW + 8, ph = this.geo[0].cardH + 8;
        var pb = new cc.DrawNode();
        CardTable.roundRect(pb, cx - pw / 2, cy - ph / 2, pw, ph, 6, cc.color(0, 0, 0, 110), cc.color(255, 255, 255, 45));
        this.addChild(pb, 5);
        this._slots.push(pb);
        this.rows = [this.state.hands[0].slice(0, 3), this.state.hands[0].slice(3, 8),
                     this.state.hands[0].slice(8, 13)];

        // BOT TINH TRUOC (dong bo), roi moi mo job cat lat cho minh: PusoyArrange
        // dung bang diem M3/M5 DUNG CHUNG, bot goi best() giua chung la job cua
        // minh doc diem cua tay bot -> xep ra bo loi (soi 12/09: CRACK moi van).
        this._dealt = false;
        this.phase = 'DEAL';
        this._startBots();
        this._auto = PusoyArrange.begin(this.state.hands[0], this.rules,
                                        { ev: true, scoopBonus: this.rules.scoopBonus, pct: PusoyDefs.PCT });
        this._autoDone = null;
        // Dot 12: van dau cua phien -> ghep tran gia (ghe trong quay tim nguoi).
        // 03/11 toi (anh: "nhieu luc vao ban toi chi thay hand 1 of 4 o giua ban, co ve sai logic"): co `_mmDone` cua
        // SCENE truoc day khong bao gio xoa nen vao ban lan 2 tu sanh, va PLAY AGAIN sau ket tran (van 5, 9...), chi con
        // bang HAND 1 OF 4. Nay MOI dau tran deu START! roi HAND 1 OF 4 (luat chung 8 game - TgKit._tgMatchmake ghe
        // rong = START luon); tim nguoi chi khi vua vao ban tu sanh (startGame xoa `_mmDone`).
        var self = this;
        var fresh = !this.scene._mmDone;
        this.scene._mmDone = true;
        if (this.scene.session.hands % PusoyDefs.HANDS_PER_MATCH === 0) {
            this.avKeys = id.avKeys;
            this.edgeLeft = 1;
            this._tgMatchmake(fresh ? TgKit.pickJoiners(this.nP) : [], function () { if (self.getParent()) self._deal(); });
            return;
        }
        // Bang "HAND x OF y" giua ban truoc, nhan trai noi len, roi moi chia.
        var row = this._infoRows()[0], lbTxt = this._tgHandLbl;
        lbTxt.setVisible(false);
        this._tgHandIntro(row.k + ' ' + row.v, function () {
            if (!self.getParent()) return;
            lbTxt.setVisible(true);
            self._tgPopIn(lbTxt);
            self._deal();
        });
    },

    /** Vi tri trong bo bai ma moi ghe nhan (PusoyState.deal: 13 la lien nhau). */
    _tgDealMap: function () {
        var out = [], s, k;
        for (s = 0; s < this.nP; s++) { var a = []; for (k = 0; k < 13; k++) a.push(s * 13 + k); out.push(a); }
        return out;
    },

    /** 13 x nP la bay ve tung ghe, xen ke, 45 ms mot la. */
    _deal: function () {
        var self = this, s, r, k, i = 0, total = 13 * this.nP;
        for (r = 0; r < 3; r++) {
            for (k = 0; k < PusoyTable.CAP[r]; k++) {
                for (s = 0; s < this.nP; s++) {
                    (function (sp, p, delay, last, sc) {
                        sp.runAction(cc.sequence(
                            cc.delayTime(delay),
                            cc.spawn(cc.moveTo(0.22, p.x, p.y).easing(cc.easeSineOut()),
                                     cc.scaleTo(0.22, sc),
                                     cc.rotateTo(0.22, p.rot || 0)),
                            cc.callFunc(function () {
                                if (last) { self._dealt = true; self._hideSlots(); self._botsReady(); self._tryArrangeMine(); }
                            })));
                    })(this.sp[s][r][k], this._slotPos(s, r, k), i * 0.045, i === total - 1, this.geo[s].S);
                    i++;
                }
            }
        }
    },

    /**
     * 16/09 (anh chot): trong luc CHO bot dong dau READY thi cho bai up cua no
     * doi cho nhau lien tuc - nhin ra la "no dang xep bai" chu khong phai ban
     * dang treo. Moi nhip doi HAI o bat ky trong 13 o, doi luon ca sprite trong
     * `sp[seat]` va z cua chung de moi thu van khop khi lat.
     */
    _botArrangeFx: function (seat) {
        var self = this, all = [], r, k;
        for (r = 0; r < 3; r++) for (k = 0; k < PusoyTable.CAP[r]; k++) all.push([r, k]);
        var tick = function () {
            if (!self.getParent() || self._gone) return;
            if (self._ready[seat] || self.phase === 'REVEAL') return;
            var a = all[(Math.random() * all.length) | 0];
            var b = all[(Math.random() * all.length) | 0];
            if (a[0] !== b[0] || a[1] !== b[1]) {
                var spA = self.sp[seat][a[0]][a[1]], spB = self.sp[seat][b[0]][b[1]];
                if (spA && spB) {
                    var pa = self._slotPos(seat, a[0], a[1]), pb = self._slotPos(seat, b[0], b[1]);
                    self.sp[seat][a[0]][a[1]] = spB;
                    self.sp[seat][b[0]][b[1]] = spA;
                    spA.setLocalZOrder(10 + b[0] * 10 + b[1]);
                    spB.setLocalZOrder(10 + a[0] * 10 + a[1]);
                    self._flyTo(spA, pb, 0.18);
                    self._flyTo(spB, pa, 0.18);
                }
            }
            self.scheduleOnce(tick, 0.20 + Math.random() * 0.22);
        };
        this.scheduleOnce(tick, 0.15 + Math.random() * 0.35);
    },

    /** Chia xong: bot lan luot dong dau READY theo thoi gian nghi cua tung con. */
    _botsReady: function () {
        var self = this, w = this._botWait || {};
        for (var seat = 1; seat < this.nP; seat++) {
            this._botArrangeFx(seat);
            (function (st) {
                self.scheduleOnce(function () {
                    if (!self.getParent()) return;
                    self._ready[st] = true;
                    self._stamp(st);
                    self._checkAllReady();
                }, w[st] || 0.6);
            })(seat);
        }
    },

    /** Chia xong: nen toi duoi chong bai mo dan roi go. */
    _hideSlots: function () {
        var sl = this._slots || [];
        for (var i = 0; i < sl.length; i++) sl[i].runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf()));
        this._slots = [];
    },

    /** Bot xep SONG SONG (nhu cu): tinh ngay, bao xong sau thinkDelay. */
    _startBots: function () {
        var self = this;
        for (var s = 1; s < this.nP; s++) {
            (function (seat) {
                var t0 = Date.now();
                var r = self.bots[seat].arrange(PusoyBot.viewFor(self.state, seat));
                var spent = Date.now() - t0;
                self.state.submit(seat, r.setting);
                // 16/09 (anh soi): cong them mot nhip NGAU NHIEN rieng cho tung
                // con, khong phai ai cung nop ngay sau khi tinh xong.
                var wait = (r.delayMs - spent) / 1000 + 0.6;
                if (wait < 0.5) wait = 0.5;
                wait += PusoyDefs.READY_MIN +
                        Math.random() * (PusoyDefs.READY_MAX - PusoyDefs.READY_MIN);
                // 15/09: dong ho READY cua bot chi chay SAU khi chia xong (_deal ->
                // _botsReady). Truoc day chay ngay tu luc dung ban nen dang tim nguoi
                // da thay "Ready!" trong khi bai con chong o giua (anh soi).
                if (!self._botWait) self._botWait = {};
                self._botWait[seat] = wait;
            })(s);
        }
    },

    /** Cat lat thuat toan xep cho minh trong luc bai dang bay. */
    update: function (dt) {
        if (this._auto) {
            PusoyArrange.step(this._auto, PusoyDefs.AUTO_SLICE_MS);
            if (this._auto.done) {
                this._autoList = PusoyArrange.results(this._auto);
                this._autoDone = PusoyArrange.result(this._auto, 0);
                this._auto = null;
                this._tryArrangeMine();
            }
        }
    },

    /**
     * Chia xong VA thuat toan xong: lat ngua 13 la TAI CHO vua chia.
     *
     * 16/09 (anh chot): BO man "doi bai" tren ban. Truoc day sau khi lat, tung la
     * lai bay sang cho moi theo cach xep tu dong roi bang xep moi mo - hai lan di
     * chuyen cho cung mot viec, nhin rat rom. Gio lat xong NGHI 0,5 s roi bai bay
     * THANG len bang xep (cach xep tu dong van la cach xep ban dau cua bang).
     */
    _tryArrangeMine: function () {
        if (this.phase !== 'DEAL' || !this._dealt || !this._autoDone) return;
        this.phase = 'WAIT';
        var self = this, i, r, n = 0;
        for (r = 0; r < 3; r++) {
            for (i = 0; i < this.rows[r].length; i++) {
                (function (sp, d) {
                    if (!sp) return;
                    sp.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { sp.flip(true); })));
                })(this.map[this.rows[r][i]], n * PusoyTable.FLIP_GAP);
                n++;
            }
        }
        var lat = n * PusoyTable.FLIP_GAP + 0.3;
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            // 16/09 (anh chot): KHONG dat cach xep tu dong vao `rows` nua. Truoc
            // day bang xep mo ra la bai da nam dung cho toi uu san - nguoi choi
            // chang phai lam gi, va nut AUTO (tinh phi video) thanh vo nghia.
            // Gio bang mo ra dung thu tu 13 la vua chia; muon toi uu thi bam AUTO
            // (xem video). `_autoDone` van duoc tinh - `_autoList` lay tu do.
            self._startWait();
            self._openArrange(true);
        }, lat + 0.5);
    },

    /** Dat `rows` cua minh theo setting va cho sprite bay ve o. `gap` = bay lech nhau. */
    _applyRows: function (setting, dur, gap) {
        this.rows = [setting.front.slice(), setting.middle.slice(), setting.back.slice()];
        this._syncMine(dur, gap);
    },

    _syncMine: function (dur, gap) {
        var self = this, r, k, n = 0;
        for (r = 0; r < 3; r++) {
            for (k = 0; k < this.rows[r].length; k++) {
                var sp = this.map[this.rows[r][k]];
                if (!sp) continue;
                var p = this._slotPos(0, r, k);
                sp.setLocalZOrder(10 + r * 10 + k);
                // 15/09: `gap` > 0 thi tung la bay lech nhau (luc xep bai sau khi chia).
                if (gap) {
                    (function (s2, p2, d) {
                        self.scheduleOnce(function () { if (s2.getParent()) self._flyTo(s2, p2, dur || 0.2); }, d);
                    })(sp, p, n * gap);
                } else {
                    this._flyTo(sp, p, dur || 0.2);
                }
                this.sp[0][r][k] = sp;
                n++;
            }
        }
        this._syncMarks(this.phase === 'WAIT');
    },

    _setting: function () {
        return { front: this.rows[0].slice(), middle: this.rows[1].slice(), back: this.rows[2].slice() };
    },

    /* == cho: dong ho 30 s, READY / REARRANGE =============================== */

    _startWait: function () {
        if (this.phase !== 'WAIT') return;
        var self = this;
        this._left = PusoyDefs.ARRANGE_SEC;
        this._clockLb.setString('' + this._left);
        this._clockLb.setColor(PusoyTable.CLOCK_INK);
        this._clockLb.lb.stopAllActions(); this._clockLb.lb.setOpacity(255);
        this._waitUi(true);
        this.unschedule(this._tick);
        this.schedule(this._tick, 1.0);
        this._clockShake(this._left);
    },

    /**
     * Dong ho lac: con nhieu gio thi lac nhe thua; tu 10 s lac manh dan, tu 5 s
     * so giay nhap nhay do (anh chot 13/09).
     */
    _clockShake: function (left) {
        var sp = this._clockSp;
        sp.stopAllActions();
        sp.setRotation(0);
        var amp = 6, gap = 1.6, dt = 0.12;
        if (left <= 10) { amp = 8 + (10 - left) * 2.2; gap = Math.max(0.05, 0.9 - (10 - left) * 0.09); dt = 0.07; }
        sp.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(dt, -amp), cc.rotateTo(dt, amp), cc.rotateTo(dt, -amp * 0.6),
            cc.rotateTo(dt, amp * 0.6), cc.rotateTo(dt, 0), cc.delayTime(gap))));
        if (left <= 5) {
            var lbs = [this._clockLb.lb];
            if (this._guiLb) lbs.push(this._guiLb.lb);
            for (var i = 0; i < lbs.length; i++) {
                lbs[i].stopAllActions();
                lbs[i].runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.18, 70), cc.fadeTo(0.18, 255))));
            }
        }
    },

    _tick: function () {
        if (this.phase !== 'WAIT') { this.unschedule(this._tick); return; }
        // 02/10 (anh chot #9): hop LEAVE GAME? / menu / luat dang mo thi dem
        // nguoc DUNG, nhu dong ho luot cua 7 game kia. Bang xep bai (z
        // Z_POPUP - 10) khong tinh - do chinh la luc dang xep.
        if (this._tgPopupOpen()) return;
        this._left--;
        if (this._left < 0) this._left = 0;
        this._clockLb.setString('' + this._left);
        if (this._guiLb) this._guiLb.setString('' + this._left);
        if (this._guiRing) {
            this._guiRing.setPercentage(100 * this._left / PusoyDefs.ARRANGE_SEC);
            if (this._left <= 5 && this._guiRingSp) this._guiRingSp.setColor(cc.color(255, 90, 90));
        }
        if (this._left <= 5) { this._clockLb.setColor(PusoyTable.CLOCK_HOT); if (this._guiLb) this._guiLb.setColor(cc.color(255, 90, 90)); }
        if (this._left <= 10 && this._left > 0) this._clockShake(this._left);
        if (this._left <= 0) this._timeUp();
    },

    /**
     * Het gio: nop DUNG cach xep dang nam tren bang, ke ca khi no dang LOI.
     *
     * 17/09 (anh chot): truoc day het gio ma bang dang loi thi ban tu thay bang
     * cach xep toi uu - nguoi choi khong lam gi van duoc so bai tu te. Nay khong
     * xep ho nua: xep sai la BAO LOI (crack), thua thang ca ba hang, khong so bai.
     */
    _timeUp: function () {
        if (this.phase !== 'WAIT') return;
        if (this._gui) this._closeArrange(true, true);
        this._onReady();
    },

    _onReady: function () {
        if (this.phase !== 'WAIT') return;
        var set = this._setting();
        // 17/09 (anh chot): KHONG con luoi an toan `_autoDone` o day. Bang loi thi
        // nop nguyen bang loi - `PusoyState.compareRows` xu thua ca ba hang cong
        // phat scoop, khong so bai. Nut READY van xam khi loi nen duong nay chi
        // di qua khi HET GIO.
        var foul = PusoyState.isFoul(set, this.rules);
        this.state.submit(0, set);
        this._ready[0] = true;
        this.phase = 'LOCKED';
        this.unschedule(this._tick);
        this._clockSp.stopAllActions();
        this._waitUi(false);
        // 17/09 (anh soi): het gio ma bang dang LOI thi dong dau CRACK NGAY, dung
        // dong "Ready!" roi lat mai moi bao loi.
        if (foul) this._stampFoul(0);
        else this._stamp(0);
        this._checkAllReady();
    },

    /** Dau CRACK nay len giua cum bai (xep loi) + nhuom toi ca cum ngay. */
    _stampFoul: function (s) {
        var g = this.geo[s], r, k;
        for (r = 0; r < 3; r++) {
            for (k = 0; k < PusoyTable.CAP[r]; k++) {
                var sp = (s === 0) ? this.map[this.rows[r][k]] : this.sp[s][r][k];
                if (sp && sp.setShade) sp.setShade(PusoyTable.FOUL_SHADE);
            }
        }
        var w = TonkUi.icon('crack', s === 0 ? 150 : 100, 60);
        w.setPosition(g.bx, g.by);
        this._fx.addChild(w, 5);
        var k0 = w.getScale();
        w.setScale(k0 * 2.2);
        w.setOpacity(0);
        w.runAction(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.28, k0).easing(cc.easeBackOut())));
        // KHONG cho vao `_stamps`: dau "Ready!" bi mo di khi vao man ngua bai, con
        // dau CRACK phai O LAI toi het van.
        this._foulEarly = true;
    },

    /** Dau "Ready!" nay len giua cum bai cua ghe. */
    _stamp: function (s) {
        var g = this.geo[s];
        var w = TonkUi.icon('ready_word', s === 0 ? 120 : 84, 60);
        w.setPosition(g.bx, g.by);
        this._fx.addChild(w, 5);
        var k = w.getScale();
        w.setScale(k * 2.2);
        w.setOpacity(0);
        w.runAction(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.28, k).easing(cc.easeBackOut())));
        if (!this._stamps) this._stamps = [];
        this._stamps.push(w);
    },

    _checkAllReady: function () {
        for (var i = 0; i < this.nP; i++) if (!this._ready[i]) return;
        if (this.phase !== 'LOCKED') return;
        var self = this;
        // 17/09 (anh chot): 0,7 -> 1,2 s. Dau "Ready!" cua nguoi cuoi cung vua
        // dong xong (pop 0,28 s) la ban da chuyen pha, khong kip nhin ca ban.
        this.scheduleOnce(function () { self._reveal(); }, PusoyTable.READY_HOLD);
    },

    /* == bang XEP (REARRANGE) ============================================== */

    /**
     * `fromTable` (15/09, anh chot): ngay sau khi chia + xep tu dong, 13 la tren
     * ban BAY LEN dung o cua bang (nen toi mo dan) - khong con "bat" ra mot bang
     * moi. Dong bang (_closeArrange) bay nguoc ve ban.
     */
    _openArrange: function (fromTable) {
        if (this.phase !== 'WAIT' || this._gui) return;
        var self = this, W = this.W, H = this.H, r, k, i;
        var gui = new cc.Node();
        this.addChild(gui, CardTable.Z_POPUP - 10);
        this._gui = gui;

        var scrim = new cc.LayerColor(cc.color(6, 8, 18, 236), W, H);
        gui.addChild(scrim, 0);
        gui.scrim = scrim;
        if (fromTable) { scrim.setOpacity(0); scrim.runAction(cc.fadeTo(0.3, 236)); }

        gui.S = PusoyDefs.S_GUI;
        gui.cardW = CardSprite.W * gui.S; gui.cardH = CardSprite.H * gui.S;
        gui.step = gui.cardW + 5;
        gui.rowY = [H - 108, H - 108 - 122, H - 108 - 244];
        gui.x0 = 214;
        gui.rows = [this.rows[0].slice(), this.rows[1].slice(), this.rows[2].slice()];
        gui.map = {};
        gui.sel = -1;
        gui.drag = null;

        gui.dn = new cc.DrawNode();
        gui.addChild(gui.dn, 1);

        // Ten bo + sao ben trai, dau dung/sai ben phai moi hang.
        gui.hn = []; gui.stars = []; gui.mark = [];
        for (r = 0; r < 3; r++) {
            var hn = new cc.Node();
            hn.setPosition(108, gui.rowY[r] + 14);
            gui.addChild(hn, 3);
            gui.hn.push(hn);
            var st = new cc.Node();
            st.setPosition(108, gui.rowY[r] - 24);
            gui.addChild(st, 3);
            gui.stars.push(st);
            var mk = new cc.Node();
            mk.setPosition(gui.x0 + gui.step * 5 + 26, gui.rowY[r]);
            gui.addChild(mk, 3);
            gui.mark.push(mk);
            var cap = TonkUi.text(PusoyDefs.CHI_NAME[r], 12, { color: TgKit.c(TgKit.INK2) });
            cap.setPosition(108, gui.rowY[r] - 44);
            gui.addChild(cap, 3);
        }

        for (r = 0; r < 3; r++) {
            for (k = 0; k < gui.rows[r].length; k++) {
                var id = gui.rows[r][k];
                var sp = new CardSprite(id, true);
                sp._isCard = true;
                var p = this._guiSlot(r, k);
                if (fromTable && this.map[id]) {
                    // Xuat phat dung CHO THAT cua la tren ban roi bay len o cua
                    // bang. 16/09: doc thang toa do cua sprite that thay vi tinh
                    // lai theo (r, k) - sau khi bo man "doi bai", thu tu tren ban
                    // khong con trung voi thu tu trong bang.
                    var mp = this.map[id];
                    sp.setScale(mp.getScale());
                    sp.setPosition(mp.getPositionX(), mp.getPositionY());
                    sp.setRotation(mp.getRotation());
                    this.map[id].setVisible(false);
                    sp.runAction(cc.spawn(cc.moveTo(0.35, p.x, p.y).easing(cc.easeSineInOut()),
                                          cc.scaleTo(0.35, gui.S), cc.rotateTo(0.35, 0)));
                } else {
                    sp.setScale(gui.S);
                    sp.setPosition(p.x, p.y);
                }
                gui.addChild(sp, 10 + r * 10 + k);
                gui.map[id] = sp;
            }
        }

        // Vong dem nguoc goc phai tren, dung chung dong ho ngoai ban.
        var ring = TonkUi.icon('ring_blue', 76, 76);
        ring.setPosition(W - 62, H - 60);
        gui.addChild(ring, 3);
        var fillSp = TonkUi.sprite('ring_blue');
        var prog = new cc.ProgressTimer(fillSp);
        prog.setType(0);
        prog.setReverseDirection(true);
        prog.setScale(76 / TonkUi.IMG.ring_blue.w);
        prog.setPosition(W - 62, H - 60);
        prog.setPercentage(100 * this._left / PusoyDefs.ARRANGE_SEC);
        gui.addChild(prog, 4);
        ring.setColor(cc.color(60, 70, 90));
        this._guiRing = prog; this._guiRingSp = fillSp;
        this._guiLb = TonkUi.text('' + this._left, 26, { color: cc.color(255, 255, 255) });
        this._guiLb.setPosition(W - 62, H - 60);
        gui.addChild(this._guiLb, 5);

        // Nut doi nhanh hai hang giua/duoi (anh tham khao: vong xoay giua hai dau
        // dung/sai). Cham xu ly trong _guiBegan.
        gui.swapP = cc.p(gui.x0 + gui.step * 5 + 26, (gui.rowY[1] + gui.rowY[2]) / 2);
        gui.swapSp = TonkUi.icon('swap', 40, 40);
        gui.swapSp.setPosition(gui.swapP.x, gui.swapP.y);
        gui.addChild(gui.swapSp, 6);

        var hint = TonkUi.text('TAP TWO CARDS TO SWAP', 13, { color: TgKit.c(TgKit.INK2) });
        hint.setPosition(W / 2 - 40, 44);
        gui.addChild(hint, 3);

        // 17/09 (anh soi): AUTO an phi mot video NGAY TU LAN DAU nen huy hieu
        // video phai co san - truoc day bam xong lan dau huy hieu moi hien ra.
        gui.btnAuto = TgKit.button(this, 'AUTO', 130, 40, function () { self._guiAuto(); },
                                   gui, { skin: 'blue', size: 16, ad: true });
        gui.btnAuto.setPosition(W - 92, 236);
        gui.btnBack = TgKit.button(this, 'BACK', 130, 40, function () { self._closeArrange(true); },
                                   gui, { skin: 'purple', size: 16 });
        gui.btnBack.setPosition(W - 92, 184);
        gui.btnReady = TgKit.button(this, 'READY', 170, 48, function () {
            self._closeArrange(true);
            self._onReady();
        }, gui, { skin: 'orange', size: 22 });
        gui.btnReady.setPosition(W - 112, 60);
        gui.autoIdx = 0;

        // Mot listener cho cham la: cham hai la de doi cho, hoac keo la nay tha
        // len la kia. Nut la TgKit.button (con cua gui, ve sau => nhan cham truoc).
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._guiBegan(t.getLocation()); },
            onTouchMoved: function (t) { self._guiMoved(t.getLocation()); },
            onTouchEnded: function (t) { self._guiEnded(t.getLocation()); },
            onTouchCancelled: function () { self._guiEnded(null); }
        }), scrim);

        if (fromTable) {
            // 17/09 (anh chot): khung / tick / X / nut cua bang chi hien SAU khi bai
            // da bay len dung o. Truoc day chung hien ngay tu khung dau, trong khi
            // bai con dang bay - nhin nhu bang rong co san dau tick.
            gui.anim = true;
            var kids0 = gui.getChildren(), q;
            for (q = 0; q < kids0.length; q++) {
                if (kids0[q] !== gui.scrim && !kids0[q]._isCard) kids0[q].setVisible(false);
            }
            this.scheduleOnce(function () {
                if (self._gui !== gui) return;
                gui.anim = false;
                var kids = gui.getChildren(), i2;
                for (i2 = 0; i2 < kids.length; i2++) kids[i2].setVisible(true);
                // CHOT vi tri: cat moi hoat canh con sot roi dat thang vao o. Bay
                // bang `cc.spawn` khong tag nen bat cu thu gi dung vao la trong luc
                // bay (cham, `_guiRefresh` cua mot swap, hay mot khung bi tut) deu
                // de la nam lech khoi khung. Dat tay thi khong con cua nao lech.
                var r2, k2;
                for (r2 = 0; r2 < 3; r2++) {
                    for (k2 = 0; k2 < gui.rows[r2].length; k2++) {
                        var sp2 = gui.map[gui.rows[r2][k2]];
                        if (!sp2) continue;
                        var q2 = self._guiSlot(r2, k2);
                        sp2.stopAllActions();
                        sp2.setScale(gui.S);
                        sp2.setRotation(0);
                        sp2.setPosition(q2.x, q2.y);
                    }
                }
                self._guiRefresh();
            }, 0.36);
        }
        this._guiRefresh();
    },

    _guiSlot: function (r, k) {
        var gui = this._gui, cap = PusoyTable.CAP[r];
        // Hang 3 la can giua theo hang 5 la.
        var off = (5 - cap) * gui.step / 2;
        return cc.p(gui.x0 + off + k * gui.step + gui.cardW / 2, gui.rowY[r]);
    },

    _guiSetting: function () {
        var g = this._gui.rows;
        return { front: g[0].slice(), middle: g[1].slice(), back: g[2].slice() };
    },

    _guiWhere: function (id) {
        var g = this._gui.rows, r, k;
        for (r = 0; r < 3; r++) { k = g[r].indexOf(id); if (k >= 0) return { r: r, k: k }; }
        return null;
    },

    /**
     * La nam duoi diem `p`. `skip` = la dang keo (bo qua).
     *
     * 17/09 (anh soi: "chi keo la duoi doi la tren, keo nguoc lai khong an"):
     * ban cu duyet hang 0 -> 2 va tra ve la DAU TIEN trung. La dang keo bam theo
     * ngon tay nen khi keo tu hang TREN xuong, chinh no bi tim thay truoc la dich;
     * doan "an la dang keo di roi tim lai" o `_guiEnded` lai vo dung vi ham nay
     * khong he xet `isVisible` - ket qua van la chinh no, va cu keo bi bo qua.
     * Keo tu hang DUOI len thi la dich o hang tren duoc duyet truoc nen lai chay.
     *
     * Nay bo qua `skip` han, va trong so la con lai chon la co TAM GAN diem tha
     * NHAT - tha vao cho hai la chom nhau thi trung la minh nham toi.
     */
    _guiCardAt: function (p, skip) {
        var gui = this._gui, r, k, best = -1, bd = 0;
        for (r = 0; r < 3; r++) {
            for (k = gui.rows[r].length - 1; k >= 0; k--) {
                var id = gui.rows[r][k];
                if (id === skip) continue;
                var sp = gui.map[id];
                var dx = p.x - sp.getPositionX(), dy = p.y - sp.getPositionY();
                if (Math.abs(dx) > gui.cardW / 2 + 2 || Math.abs(dy) > gui.cardH / 2 + 2) continue;
                var d = dx * dx + dy * dy;
                if (best < 0 || d < bd) { best = id; bd = d; }
            }
        }
        return best;
    },

    _guiBegan: function (p) {
        if (!this._gui) return false;
        var gui = this._gui;
        // 17/09 (anh soi: "bai bay len gui xep co truong hop bi lech khoi khung").
        // Hoat canh bay len la mot `cc.spawn` KHONG mang tag, nen `stopActionByTag`
        // o duoi khong cat duoc no: cham vao la dang bay la vua keo tay vua bi hoat
        // canh keo ve o cu, tha ra la nam lech. Dang bay thi NUOT cham.
        if (gui.anim) return true;
        if (Math.abs(p.x - gui.swapP.x) <= 26 && Math.abs(p.y - gui.swapP.y) <= 26) {
            var mid = gui.rows[1]; gui.rows[1] = gui.rows[2]; gui.rows[2] = mid;
            gui.sel = -1;
            var k0 = gui.swapSp.getScale();
            gui.swapSp.stopAllActions();
            gui.swapSp.runAction(cc.spawn(cc.rotateBy(0.3, 180),
                cc.sequence(cc.scaleTo(0.15, k0 * 1.25), cc.scaleTo(0.15, k0))));
            this._guiRefresh();
            return true;
        }
        var id = this._guiCardAt(p);
        if (id < 0) return true;      // nuot cham nen (khong loi ra ban duoi)
        var sp = gui.map[id];
        gui.drag = { id: id, p0: p, moved: false };
        sp.setLocalZOrder(500);
        sp.stopActionByTag(CardSprite.TAG_MOVE);
        return true;
    },

    _guiMoved: function (p) {
        var gui = this._gui, d = gui && gui.drag;
        if (!d) return;
        if (Math.abs(p.x - d.p0.x) > 8 || Math.abs(p.y - d.p0.y) > 8) d.moved = true;
        if (d.moved) gui.map[d.id].setPosition(p.x, p.y);
    },

    _guiEnded: function (p) {
        var gui = this._gui;
        if (!gui) return;
        var d = gui.drag;
        gui.drag = null;
        if (!d) return;
        try {
            if (d.moved) {
                // Bo qua chinh la dang keo ngay trong `_guiCardAt` (xem ghi chu
                // o do) - khong con man "an di roi tim lai".
                var over = p ? this._guiCardAt(p, d.id) : -1;
                if (over >= 0) this._guiSwap(d.id, over);
                gui.sel = -1;
            } else if (gui.sel < 0) {
                gui.sel = d.id;
            } else if (gui.sel === d.id) {
                gui.sel = -1;
            } else {
                this._guiSwap(gui.sel, d.id);
                gui.sel = -1;
            }
        } catch (e) { cc.log('PUSOY: loi cham bang xep - ' + e); gui.sel = -1; }
        this._guiRefresh();
    },

    _guiSwap: function (a, b) {
        var A = this._guiWhere(a), B = this._guiWhere(b);
        if (!A || !B) return;
        this._gui.rows[A.r][A.k] = b;
        this._gui.rows[B.r][B.k] = a;
    },

    /** AUTO: lan lượt 3 cach xep tot nhat (mien phi lan 1, sau do quang cao). */
    _guiAuto: function () {
        var self = this, gui = this._gui;
        if (!gui || !this._autoList || !this._autoList.length) return;
        var go = function () {
            if (!self._gui) return;
            var s = self._autoList[gui.autoIdx % self._autoList.length].move;
            gui.autoIdx++;
            gui.rows = [s.front.slice(), s.middle.slice(), s.back.slice()];
            gui.sel = -1;
            self._guiRefresh();
        };
        this.autoUsed = (this.autoUsed | 0) + 1;
        if (this.autoUsed <= PusoyDefs.AUTO_FREE_PER_HAND) { go(); return; }
        gui.btnAuto.setAd(true);
        // 16/09 (anh chot): goi THANG CardAds.reward chu khong qua `_tgEdge` -
        // `_tgEdge` chi cho MOT video moi tran (loi the PEEK/SWAP), dung o day
        // thi bam AUTO lan hai la bao "ONE VIDEO BONUS PER MATCH" roi thoi.
        // AUTO thi bao nhieu lan cung duoc, mien la moi lan mot video.
        CardAds.reward('pusoy_auto', function (ok) {
            if (ok) go();
            else self._toast('NO VIDEO RIGHT NOW');
        });
    },

    /** Ve lai bang: vi tri la, ten bo + sao, dau dung/sai, khung do hang loi. */
    _guiRefresh: function () {
        var gui = this._gui;
        if (!gui) return;
        var r, k, i, W = this.W;
        for (r = 0; r < 3; r++) {
            for (k = 0; k < gui.rows[r].length; k++) {
                var id = gui.rows[r][k], sp = gui.map[id];
                var p = this._guiSlot(r, k);
                sp.setLocalZOrder(10 + r * 10 + k);
                if (gui.anim) continue;      // dang bay len tu ban: chua dat lai vi tri
                if (gui.sel === id) {
                    sp.moveTo(p.x, p.y + 14, 0.12);
                    sp.setColor(cc.color(255, 236, 150));
                } else {
                    sp.moveTo(p.x, p.y, 0.12);
                    sp.setColor(cc.color(255, 255, 255));
                }
            }
        }

        var set = this._guiSetting();
        var bad = PusoyState.foulWhere(set, this.rules);
        var redA = (bad === 0) ? 1 : (bad === 1 ? 0 : -1);
        var redB = (bad === 0) ? 2 : (bad === 1 ? 1 : -1);
        gui.dn.clear();
        for (r = 0; r < 3; r++) {
            var sc = (r === 0) ? PokerEval.score3(gui.rows[0], this.rules.frontAllowsStraight)
                               : PokerEval.score5(gui.rows[r]);
            var cat = PokerEval.cat(sc);
            gui.hn[r].removeAllChildren(true);
            var hn = TonkUi.icon('hn_' + cat, 150, 44);
            gui.hn[r].addChild(hn);
            // Sao suc manh: phan vi cua chi so voi chi cung loai bot that nop.
            var key = ['front', 'middle', 'back'][r];
            var pct = PusoyArrange.pct(PusoyDefs.PCT[key], sc);
            var n = 1 + Math.min(4, Math.floor(pct * 5));
            gui.stars[r].removeAllChildren(true);
            for (i = 0; i < 5; i++) {
                var st = TonkUi.icon('star', 17, 17);
                st.setPosition((i - 2) * 19, 0);
                if (i >= n) st.setColor(cc.color(70, 80, 100));
                gui.stars[r].addChild(st);
            }
            var isRed = (r === redA || r === redB);
            gui.mark[r].removeAllChildren(true);
            var mk = TonkUi.icon(isRed ? 'mark_bad' : 'mark_ok', 34, 34);
            gui.mark[r].addChild(mk);
            var x0 = this._guiSlot(r, 0).x - gui.cardW / 2 - 6;
            var x1 = this._guiSlot(r, PusoyTable.CAP[r] - 1).x + gui.cardW / 2 + 6;
            CardTable.roundRect(gui.dn, x0, gui.rowY[r] - gui.cardH / 2 - 6, x1 - x0, gui.cardH + 12, 8,
                                cc.color(255, 255, 255, isRed ? 0 : 10),
                                isRed ? cc.color(232, 70, 70, 255) : cc.color(255, 255, 255, 60));
        }
        gui.btnReady.setEnabled(bad < 0);
    },

    /** Dong bang; `apply` = mang cach xep trong bang ra ban (chi khi hop le). */
    /**
     * Dong bang xep. `apply` = lay cach xep dang o bang; `force` = lay CA KHI
     * bang dang loi (het gio - xem `_timeUp`).
     */
    _closeArrange: function (apply, force) {
        var gui = this._gui;
        if (!gui) return;
        if (apply) {
            var s = this._guiSetting();
            if (force || !PusoyState.isFoul(s, this.rules)) this._applyRows(s, 0.2);
            // 03/10 vong 7 (O1, anh chot): cach xep giu lai (`this.rows`) chua chac hop le -
            // chua ap cach xep dung nao thi no la THU TU VUA CHIA, thuong cung loi. Chi noi
            // "KEPT LAST VALID" khi no hop le that; con lai bao thang la tay van dang loi.
            else this._toast(PusoyState.isFoul(this._setting(), this.rules) ?
                             'INVALID - HAND STILL FOULED' : 'INVALID - KEPT LAST VALID SETTING');
        }
        this._gui = null;
        this._guiRing = null; this._guiRingSp = null; this._guiLb = null;
        // 15/09: bai cua bang bay NGUOC ve dung o tren ban (theo this.rows da chot),
        // nen toi mo di, roi moi go bang va hien lai la that.
        var self = this, r, k, i, kids = gui.getChildren();
        for (i = 0; i < kids.length; i++) {
            if (kids[i] !== gui.scrim && !kids[i]._isCard) kids[i].setVisible(false);
        }
        for (r = 0; r < 3; r++) {
            for (k = 0; k < this.rows[r].length; k++) {
                var sp = gui.map[this.rows[r][k]];
                if (!sp) continue;
                var tp = this._slotPos(0, r, k);
                sp.stopAllActions();
                sp.setColor(cc.color(255, 255, 255));
                sp.setLocalZOrder(10 + r * 10 + k);
                sp.runAction(cc.spawn(cc.moveTo(0.3, tp.x, tp.y).easing(cc.easeSineInOut()),
                                      cc.scaleTo(0.3, this.S_ME), cc.rotateTo(0.3, tp.rot || 0)));
            }
        }
        gui.scrim.stopAllActions();
        gui.scrim.runAction(cc.fadeTo(0.3, 0));
        this.scheduleOnce(function () {
            for (var id in self.map) if (self.map.hasOwnProperty(id)) self.map[id].setVisible(true);
            if (gui.getParent()) gui.removeFromParent(true);
        }, 0.32);
    },

    /* == NGUA TUNG TANG ==================================================== */

    _reveal: function () {
        if (this.phase === 'REVEAL' || this._gone) return;
        this.phase = 'REVEAL';
        var self = this, i;
        this.res = this.state.scoreHand();
        try { cc.log(this.state.dumpText()); } catch (e) { }
        this._bank();
        for (i = 0; i < (this._stamps || []).length; i++) {
            this._stamps[i].runAction(cc.sequence(cc.fadeOut(0.25), cc.removeSelf()));
        }
        this._stamps = [];
        this._running = [0, 0, 0, 0];
        this._foulShow();
        // 15/09 (anh chot): so bai CHAM hon va lat LAN LUOT tung nguoi trong moi
        // vong (tang), khong con lat ca ban cung luc. Hang dang so cua minh sang,
        // hai hang kia toi di (_dimMine) de mat biet dang nhin hang nao.
        // 16/09 (anh chot): mot HANG di tron mot nhip - ca ban lat xong hang do
        // roi diem moi DAP vao avatar cung luc, giu mot nhip, TAT di, moi sang
        // hang sau. Truoc day diem hien ngay khi tung nguoi lat, nguoi sau chua
        // lat ma nguoi truoc da co diem - doc ra khong biet dang so cai gi.
        var run = function (c) {
            if (!self.getParent()) return;
            self._dimTier(c);
            // 28/09 (anh chot): vua sang hang moi la nhan ten bo cua hang cu tat
            // CUNG LUC ca ban - truoc day nhan cua tung ghe chi mo di khi toi luot
            // ghe do lat hang moi (`_revealSeatTier`), nen ghe lat sau van treo
            // nhan hang truoc trong luc ghe truoc da co nhan hang moi.
            if (c > 0) self._hideHandNames();
            var s = 0;
            var one = function () {
                if (!self.getParent()) return;
                self._revealSeatTier(s, c);
                s++;
                if (s < self.nP) { self.scheduleOnce(one, PusoyTable.REVEAL_SEAT); return; }
                // 17/09 (anh chot): 0,45 -> 0,95 s. Nguoi cuoi cung vua lat xong
                // ma diem da dap len ngay thi mat chua kip doc bai cua ho.
                self.scheduleOnce(function () {
                    if (!self.getParent()) return;
                    // 03/10 (vong 7, table-run --rare bat duoc): hang CUOI dap KET QUA
                    // VAN THAT (res.net x unit). `_running` chi cong diem tung hang, thieu
                    // thuong / phat SCOOP (+-scoopBonus voi moi doi thu) - van co scoop
                    // (ke ca bot scoop nhau, hay ghe XEP LOI) avatar ghi +90 trong khi
                    // dong ghi cuoi van va vi la +180.
                    for (var q = 0; q < self.nP; q++) {
                        self._showTotal(q, (c === 2 && self.res && self.res.net) ? self.res.net[q] * self.unit : self._running[q]);
                    }
                    self.scheduleOnce(function () {
                        if (!self.getParent()) return;
                        if (c < 2) {
                            self._hideTotals();
                            self.scheduleOnce(function () { run(c + 1); }, 0.25);
                        } else {
                            // Hang cuoi: diem O LAI, do la ket qua van.
                            // 16/09 (anh chot): cho THEM mot giay nua truoc khi
                            // bang ket van dap len - de nguoi choi kip doc diem
                            // ba hang cua ca ban.
                            self._dimTier(-1);
                            self.scheduleOnce(function () {
                                if (self.getParent()) self._finish();
                            }, PusoyTable.LAST_TIER_HOLD);
                        }
                    }, PusoyTable.SCORE_HOLD);
                }, PusoyTable.TIER_FLIP_HOLD);
            };
            one();
        };
        run(0);
    },

    /**
     * 17/09 (anh chot): ghe nao XEP LOI thi lat ngua CA BA HANG, nhuom toi ca cum
     * va dong dau CRACK NGAY - khong so tung hang nua (co so cung thua ca ba).
     */
    _foulShow: function () {
        var KEY = ['front', 'middle', 'back'], s, r, k;
        this._foulTag = [];
        for (s = 0; s < this.nP; s++) {
            if (!this.res.fouled[s]) continue;
            var set = this.state.setting[s];
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = (s === 0) ? this.map[this.rows[r][k]] : this.sp[s][r][k];
                    if (!sp) continue;
                    if (s > 0) { sp.setCard(set[KEY[r]][k], false); sp.flip(true); }
                    if (sp.setShade) sp.setShade(PusoyTable.FOUL_SHADE);
                }
            }
            var g = this.geo[s];
            if (s === 0 && this._foulEarly) { this._foulTag[s] = true; continue; }
            var tag = TonkUi.icon('crack', s === 0 ? 150 : 100, 60);
            tag.setPosition(g.bx, g.by);
            this._fx.addChild(tag, 30);
            var k0 = tag.getScale();
            tag.setScale(k0 * 2); tag.setOpacity(0);
            tag.runAction(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.3, k0).easing(cc.easeBackOut())));
            this._foulTag[s] = tag;
        }
    },

    /**
     * Hang `c` SANG, hai hang kia nhuom xam (CardSprite.setShade - nhuom mat la,
     * khop tung pixel). `c` < 0 = tra lai binh thuong.
     *
     * 16/09 (anh chot): lam cho CA BAN chu khong chi ghe minh - dang so hang nao
     * thi ca ba ghe sang hang do, nhin mot cai la biet dang so tang nao.
     */
    _dimTier: function (c) {
        var s, r, k, dim = cc.color(128, 132, 146);
        for (s = 0; s < this.nP; s++) {
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = (s === 0) ? this.map[this.rows[r][k]] : this.sp[s][r][k];
                    if (!sp || !sp.setShade) continue;
                    // Ghe xep loi giu nguyen mau toi tu dau den cuoi.
                    if (this.res && this.res.fouled[s]) { sp.setShade(PusoyTable.FOUL_SHADE); continue; }
                    sp.setShade((c >= 0 && r !== c) ? dim : null);
                }
            }
        }
    },

    /** 15/09 (anh chot): hang `c` dang so nang cao hon hai hang kia; c < 0 = ha het. */
    _liftTier: function (s, c) {
        var r, k, lift = (s === 0) ? 22 : 14;
        for (r = 0; r < 3; r++) {
            for (k = 0; k < PusoyTable.CAP[r]; k++) {
                var sp = (s === 0) ? this.map[this.rows[r][k]] : this.sp[s][r][k];
                if (!sp) continue;
                var p = this._slotPos(s, r, k);
                this._flyTo(sp, { x: p.x, y: p.y + (r === c ? lift : 0), rot: p.rot }, 0.2);
            }
        }
    },

    /** Lat tang `c` cua MOT ghe: ten bo, dai +/-, cong don tong tren avatar. */
    _revealSeatTier: function (s, c) {
        var self = this, k;
        var KEY = ['front', 'middle', 'back'];
        // Ghe xep loi: bai da ngua + toi + dong dau CRACK tu dau van (`_foulShow`),
        // khong lat lai, khong dan nhan ten bo. Chi cong don so diem thua.
        if (this.res.fouled[s]) {
            this._running[s] += -(this.nP - 1) * this.unit;
            return;
        }
        {
            var set = this.state.setting[s];
            var row = set[KEY[c]];
            var g = this.geo[s];
            this._liftTier(s, c);
            if (s > 0) {
                for (k = 0; k < row.length; k++) {
                    (function (sp, id, d) {
                        sp.setCard(id, false);
                        sp.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { sp.flip(true); })));
                    })(this.sp[s][c][k], row[k], 0.08 + k * 0.12);
                }
            }
            var sc = (c === 0) ? PokerEval.score3(row, this.rules.frontAllowsStraight) : PokerEval.score5(row);
            // Moi ghe chi giu MOT nhan ten bo: nhan tang truoc mo di (ba hang
            // chong nhau nen ba nhan se de len nhau).
            if (this._hnSp[s]) this._hnSp[s].runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
            var hn = TonkUi.icon('hn_' + PokerEval.cat(sc), s === 0 ? 150 : 110, s === 0 ? 40 : 30);
            // Nhan nam NGAY TREN hang dang so (hang do da duoc nang len).
            //
            // 16/09 (anh soi: "ghe tren va ghe phai sai"): truoc day ghe TREN dat
            // nhan ben phai cum bai - no bay hang sang tan ghe phai, doc ra thanh
            // nhan cua nguoi khac. Gio MOI GHE mot luat: can giua cum, cao hon tam
            // hang dang so dung mot nua la, chi kep lai o mep tren man. Khoang ho
            // cua bot rut 14 -> 6 vi hang cach nhau 32 ma la cao 50: ho lon qua thi
            // nhan doc ra nhu cua hang tren.
            var rowY = g.by + (1 - c) * g.rowH + ((s === 0) ? 22 : 14);
            hn.setPosition(g.bx, Math.min(rowY + g.cardH / 2 + ((s === 0) ? 14 : 6), this.H - 18));
            this._fx.addChild(hn, 10 + c);
            this._hnSp[s] = hn;
            var k0 = hn.getScale();
            hn.setScale(k0 * 2.4); hn.setOpacity(0);
            hn.runAction(cc.sequence(cc.delayTime(0.3),
                cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.3, k0).easing(cc.easeBackOut()))));
            if (this.res.fouled[s]) hn.setColor(cc.color(120, 120, 120));

            // Dai +/- cua tang nay (0 thi khong hien) + tong cong don.
            var units = this.res.chi[c][s];
            if (this.res.fouled[s]) units = -(this.nP - 1);   // xep loi: thua ca ba tang
            var amt = units * this.unit;
            this._running[s] += amt;
            // 15/09 (anh chot): BO dai "+30 MID HAND" - diem cong/tru da nam ngay
            // tren avatar (_showTotal), hai cho ghi cung mot so lam ban roi.
            // 16/09: KHONG hien diem o day nua - `_reveal` doi ca ban lat xong
            // hang roi moi dap diem len ca bon avatar cung luc.
        }
    },

    /** Mo va go nhan ten bo dang treo cua MOI ghe (giua hai hang cua man ngua). */
    _hideHandNames: function () {
        for (var s = 0; s < (this._hnSp || []).length; s++) {
            var hn = this._hnSp[s];
            if (!hn) continue;
            this._hnSp[s] = null;
            if (hn.getParent()) hn.runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        }
    },

    /** Diem DAP vao avatar: chu to bay vao, thu qua co, nay lai; avatar giat nhe. */
    _showTotal: function (s, total) {
        var sv = this._seat[s];
        var txt = (total > 0 ? '+' : '') + total;
        sv.showPts(txt, total > 0 ? TgKit.c(TgKit.GOLD) : (total < 0 ? cc.color(255, 120, 120) : cc.color(230, 230, 230)));
        var k = (total === 0) ? 0.8 : 0.85;
        sv.pts.stopAllActions();
        sv.pts.setScale(k * 3.4);
        sv.pts.runAction(cc.sequence(
            cc.scaleTo(0.16, k * 0.86).easing(cc.easeIn(2.4)),
            cc.scaleTo(0.09, k * 1.14),
            cc.scaleTo(0.08, k)));
        if (sv._avS === undefined) sv._avS = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(sv._avS);
        sv.avatar.runAction(cc.sequence(cc.delayTime(0.16),
            cc.scaleTo(0.07, sv._avS * 1.18), cc.scaleTo(0.12, sv._avS)));
    },

    /** Go diem cua hang vua so (giua hai hang), tra avatar ve sang. */
    _hideTotals: function () {
        for (var s = 0; s < this.nP; s++) {
            var sv = this._seat[s];
            sv.pts.stopAllActions();
            sv.hidePts();
        }
    },

    /** Go nen toi cua cum nut cuoi van (bang ket tran co nen rieng cua no). */
    _hideEndScrim: function () {
        if (this._endNote) {
            if (this._endNote.getParent()) this._endNote.removeFromParent(true);
            this._endNote = null;
        }
        if (!this._endScrim) return;
        var sc = this._endScrim;
        this._endScrim = null;
        sc.runAction(cc.sequence(cc.fadeTo(0.2, 0), cc.removeSelf()));
    },

    /** Vi + so. Dung mot lan, ngay khi bat dau ngua (back giua chung khong mat coin). */
    _bank: function () {
        if (this._banked) return;
        this._banked = true;
        cc.log('PUSOY: ghi so van ' + this.state.handNo + ' net=' + this.res.net.join(','));
        var net = this.res.net;
        for (var ei = 1; ei < this.nP; ei++) if (net[ei]) this._emoBot(ei, net[ei] > 0 ? 'win' : 'lose');
        this.scene.noteHand(this.res);
        CardProfile.addCoins(net[0] * this.unit);
        // noteResult (chuoi thua, nhiem vu "thang tran") ghi o _matchOverBig - theo TRAN.
    },

    _finish: function () {
        if (this._done) return;
        this._done = true;
        var self = this, s, W = this.W, H = this.H;
        this.refreshCoins();
        for (s = 0; s < this.nP; s++) this._liftTier(s, -1);

        // Nhan ten bo tang cuoi mo di truoc, khong de SCOOP / FOUL de len.
        for (s = 0; s < this._hnSp.length; s++) {
            if (this._hnSp[s]) this._hnSp[s].runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        }
        this._hnSp = [];
        // SCOOP / FOUL o tung ghe.
        for (s = 0; s < this.nP; s++) {
            var g = this.geo[s], tag = null;
            // Dau CRACK da dong tu dau van trong `_foulShow` - khong dong lai.
            if (this.res.fouled[s]) tag = null;
            else if (this.res.scoop[s] > 0) tag = TonkUi.icon('youwin', s === 0 ? 170 : 110, 60);
            if (tag) {
                tag.setPosition(g.bx, g.by);
                this._fx.addChild(tag, 30);
                var k = tag.getScale();
                tag.setScale(k * 2); tag.setOpacity(0);
                tag.runAction(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.3, k).easing(cc.easeBackOut())));
            }
        }
        for (s = 0; s < this.nP; s++) this._seat[s].setChips(TgKit.gold(this._matchGold(s)));

        var open = function () {
            if (!self.getParent()) return;
            // 16/09 (anh soi): cum nut cuoi van phai co NEN TOI phia sau, khong de
            // nut troi lo lung tren mat ban. Nen nam TREN bai (z 10..40) va duoi
            // cum nut; chi la mang mau, khong bat cham - het van thi bai cung
            // khong con cham duoc nua.
            var scrim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
            scrim.setPosition(0, 0);
            self.addChild(scrim, PusoyTable.Z_END_SCRIM);
            // 16/09 (anh chot): nen DAM hon (150 -> 195) va nam TREN ca lop _fx
            // (z 50) - chu YOU WIN / CRACK cua tung ghe chim xuong duoi popup
            // thay vi noi len canh hai nut.
            scrim.runAction(cc.fadeTo(0.25, 195));
            self._endScrim = scrim;
            // 16/09 (anh chot): VAN CUOI cua tran thi khong dem nguoc, khong
            // nut gi ca - bang tong ket tran hien LUON.
            if (self.scene.session.hands % PusoyDefs.HANDS_PER_MATCH === 0) {
                self._onNext();
                return;
            }
            // Chua phai van cuoi: DUNG HAI nut, to bang nhau, dat canh nhau -
            // NEXT HAND (co dong ho 5 s) va x2 COIN. Nut LOBBY bo di (menu trong
            // ban van co LEAVE GAME, khong can them mot loi ra o day).
            var won = self.res.net[0] * self.unit;
            // 17/09 (anh chot): ghi RO an / thua bao nhieu coin ngay tren cum nut,
            // doi mau theo ket qua.
            var note, ncol;
            if (won > 0) { note = 'YOU WON  +' + won + '  COINS'; ncol = cc.color(255, 226, 92); }
            else if (won < 0) { note = 'YOU LOST  ' + won + '  COINS'; ncol = cc.color(255, 116, 116); }
            else { note = 'NO COINS CHANGED HANDS'; ncol = cc.color(220, 224, 232); }
            var nlb = TonkUi.text(note, 22, { color: ncol });
            nlb.setPosition(W / 2, PusoyTable.END_BTN_Y + PusoyTable.END_BTN_H / 2 + 34);
            self.addChild(nlb, PusoyTable.Z_END_SCRIM + 1);
            nlb.setScale(0.4);
            nlb.runAction(cc.sequence(cc.scaleTo(0.18, 1.15).easing(cc.easeSineOut()),
                                      cc.scaleTo(0.10, 1)));
            self._endNote = nlb;
            var BW = PusoyTable.END_BTN_W, BH = PusoyTable.END_BTN_H;
            var dx = (won > 0) ? (BW + PusoyTable.END_BTN_GAP) / 2 : 0;
            self._btnNext = TgKit.button(self, 'NEXT HAND', BW, BH, function () { self._onNext(); },
                                         null, { skin: 'orange', size: 20 });
            self._btnNext.setPosition(W / 2 - dx, PusoyTable.END_BTN_Y);
            self._btnNext.setLocalZOrder(PusoyTable.Z_END_SCRIM + 1);
            // 17/09 (anh soi): nut x2 cu la `CardAssets.doubleUp` - mot hop BO
            // GOC 8 px tu ve bang DrawNode, dat canh NEXT HAND (pill 9-slice cua
            // TonkUi) thi mot vuong mot bo, nhin lech hai he. Nay x2 cung dung
            // `TgKit.button` nhu NEXT HAND, chi khac mau da (yellow) va deo huy
            // hieu video; luong quang cao viet lai o `_endX2`.
            if (won > 0) self._btnX2 = self._endX2(W / 2 + dx, PusoyTable.END_BTN_Y, BW, BH, won);
            self._endCountdown('NEXT HAND');
        };
        var net = this.res.net[0];
        if (net > 0 && !this.res.fouled[0]) this._endFx(true, open);
        else if (net < 0) this._endFx(false, open);
        else open();
    },

    /**
     * Nut **x2 COIN** cua bang ket van. Cung khuon voi NEXT HAND (`TgKit.button`,
     * pill 9-slice) - khac `CardAssets.doubleUp` dung o chin game bai kia.
     *
     * Nut nay CHI CO khi van vua roi minh AN tien (`res.net[0] > 0`) - hoa hay
     * thua thi khong co gi de nhan doi, luc do NEXT HAND dung mot minh giua man.
     */
    _endX2: function (x, y, w, h, amount) {
        var self = this, claimed = false, busy = false;
        var btn = TgKit.button(this, 'x2 COIN', w, h, function () {
            if (claimed || busy || self._left2) return;
            busy = true;
            self._x2Busy = true;         // dong ho dem nguoc DUNG LAI (xem `_endCountdown`)
            btn.setLabel('LOADING');
            CardAds.reward('pusoy_x2', function (ok) {
                busy = false;
                // Bang co the da dong trong luc video chay (back cung): van phai
                // cong tien, nhung khong duoc dung toi node da chet.
                if (!self.getParent()) {
                    if (ok) { CardProfile.addCoins(amount); CardProfile.flush(); }
                    return;
                }
                if (!ok) {
                    self._x2Busy = false;
                    btn.setLabel('NO VIDEO');
                    return;
                }
                claimed = true;
                CardProfile.addCoins(amount);
                btn.setAd(false);
                btn.setLabel('+' + amount);
                btn.setEnabled(false);
                self._flyCoins(x, y, Math.min(10, 4 + Math.round(amount / 40)),
                               function () { self.refreshCoins(); });
                self._x2Busy = false;
                self.toastY = PusoyTable.X2_NOTE_Y;
                self._toast('x2 SUCCESS  +' + amount + ' COINS');
                self.scheduleOnce(function () {
                    if (self.getParent()) self._onNext();
                }, PusoyTable.X2_NOTE_HOLD);
            });
        }, null, { skin: 'yellow', size: 20, ad: true });
        btn.setPosition(x, y);
        btn.setLocalZOrder(PusoyTable.Z_END_SCRIM + 1);
        return btn;
    },

    /**
     * Dong ho "sang van moi sau N giay" cua bang ket van.
     *
     * 16/09: khong dung `TgKit._countdownButton` duoc nua - dem nguoc phai TAM
     * DUNG trong luc nguoi choi xem video x2 (`_x2Busy`), khong thi xem xong
     * quay lai thi van moi da chia mat roi.
     */
    _endCountdown: function (label) {
        var self = this, left = TgKit.RESULT_AUTO_SEC;
        var tick = function () {
            if (!self.getParent() || self._left2 || !self._btnNext) return;
            if (self._x2Busy) {
                self.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(tick)));
                return;
            }
            self._btnNext.setLabel(label + ' (' + left + ')');
            if (left <= 0) { self._onNext(); return; }
            left--;
            self.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(tick)));
        };
        tick();
    },

    _onNext: function () {
        var self = this;
        if (this._left2) return;
        this._left2 = true;
        this._hideEndScrim();
        this.stopAllActions();
        // Van cuoi khong dung nut nao (bang tong ket hien luon) nen phai kiem tra.
        if (this._btnNext) this._btnNext.setEnabled(false);
        if (this._btnQuit) this._btnQuit.setEnabled(false);
        // 15/09: het 4 van = het tran -> bang ket tran (thuong TgKit.MATCH_REWARD.win).
        if (this.scene.session.hands % PusoyDefs.HANDS_PER_MATCH === 0) { this._matchOverBig(); return; }
        // Dot 12: pha san -> ve sanh; interstitial theo nhip chung.
        if (this._tgBroke(this.unit * PusoyDefs.BROKE_UNITS)) return;
        this.handsSinceAd = this.scene.handsSinceAd | 0;
        this.lastAdMs = this.scene.lastAdMs | 0;
        // 15/09: ban MOI dung ca 52 la + ghe + chu; ngay sau interstitial ngu canh
        // GL con dang dung lai (CasualAds #535) -> lui them 0,3 s cho chac.
        this._tgNextHand(function () {
            self.scheduleOnce(function () { if (self.getParent()) self.scene.newHand(); }, 0.3);
        });
        this.scene.handsSinceAd = this.handsSinceAd;
        this.scene.lastAdMs = this.lastAdMs;
    },

    /**
     * Ghe nhat tran theo `session.matchNet` (don vi cong tru ca tran). 02/10 (anh chot): HOA o dinh thi ghe 0 KHONG
     * nhat - cung luat Tonk `_matchWinner` / Tongits `_matchTop` va
     * card-games-design.html ("hoa o dinh thi nguoi choi khong thang"). Truoc do
     * `best` chi doi khi bot hon HAN, nen hoa voi bot o dinh la minh an +120.
     */
    _matchTop: function () {
        var g = this.scene.session.matchNet, i, best = 0;
        for (i = 1; i < this.nP; i++) if (g[i] > g[best]) best = i;
        if (best === 0) {
            for (i = 1; i < this.nP; i++) if (g[i] === g[0]) return i;
        }
        return best;
    },

    /**
     * Ket tran (15/09): rong 4 van cua ai cao nhat VA duong thi thang, an
     * TgKit.MATCH_REWARD.win - cung mot co che voi bay game kia. Bang dung chung
     * TgKit._matchOverPanel; PLAY AGAIN = tran moi trong cung phien. 02/10: hoa o
     * dinh thi minh KHONG thang (`_matchTop`).
     */
    _matchOverBig: function () {
        var self = this, i, mn = this.scene.session.matchNet, coins = [];
        for (i = 0; i < this.nP; i++) coins.push((mn[i] | 0) * this.unit);
        var won = (this._matchTop() === 0 && mn[0] > 0);
        var gain = won ? TgKit.MATCH_REWARD.win : 0;
        if (gain) { CardProfile.addCoins(gain); this.refreshCoins(); }
        var foe = 1;
        for (i = 2; i < this.nP; i++) if (mn[i] > mn[foe]) foe = i;
        CardProfile.noteResult('pusoy', won, CardProfile.margin(mn[0], mn[foe]));
        CardProfile.flush();
        var buttons = [];
        buttons.push({ label: 'PLAY AGAIN', skin: 'orange', cb: function () {
            if (self._tgBroke(self.unit * PusoyDefs.BROKE_UNITS)) return;
            CardAds.onReplayTap(function () { if (self.getParent()) self.scene.newHand(); });
        } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () { self.scene.backToLobby(); } });
        this._matchOverPanel({
            names: this.names, chips: coins, won: won, gain: gain,
            seat0LastOnTie: true,   // 02/10: hoa thi ghe 0 xep duoi, khop `_matchTop`
            sub: 'COINS WON OVER ' + PusoyDefs.HANDS_PER_MATCH + ' HANDS', buttons: buttons
        });
    },

    /* == vong doi ========================================================== */

    onEnter: function () {
        this._super();
        this.scheduleUpdate();
    },

    onExit: function () {
        this.unschedule(this._tick);
        this.detachBanner();
        this._super();
    },

    /**
     * 20/09 (anh soi): bo 'WAIT' - WAIT la luc dang XEP bai, tuc 13 la da nam
     * trong tay va da nhin ro. Thoat luc do la bo cuoc, phai tra gia; chi con
     * 'DEAL' (chua chia xong) va `_done` (van da tinh tien) la mien phi.
     */
    canLeaveFreely: function () { return this.phase === 'DEAL' || this._done; },

    /** Bo cuoc giua van Pusoy = thua mot van thuong. */
    /** Mot hang cua bang thong tin cot trai: HAND x OF y (xem TgKit._tgInfoLeft). */
    _infoRows: function () {
        // 21/09 (anh chot): hien NGAY khi vao ban - chua co state thi van tiep
        // theo la `session.hands + 1` (dung cach `_deal` danh so van).
        var N = PusoyDefs.HANDS_PER_MATCH;
        var ss = this.scene && this.scene.session;
        var handNo = this.state ? this.state.handNo : (((ss && ss.hands) | 0) + 1);
        var hn = (handNo - 1) % N + 1;
        return [{ k: (hn >= N) ? 'LAST HAND' : 'HAND', v: hn + ' OF ' + N }];
    },

    /** Coin ghe `i` cong tru trong TRAN nay (`session.matchNet` tinh bang don vi). */
    _matchGold: function (i) {
        var ss = this.scene.session;
        return ((ss && ss.matchNet) ? (ss.matchNet[i] | 0) : 0) * this.unit;
    },

    _tgHandRisk: function () { return (this.unit | 0) * PusoyDefs.FORFEIT_UNITS; },

    askLeave: function () {
        if (this._gui) { this._closeArrange(false); return; }
        CardTable.prototype.askLeave.call(this);
    }

})));

PusoyTable.CAP = [3, 5, 5];

/**
 * 16/09: nen toi cua cum nut cuoi van. Phai nam TREN bai (z 10..40 trong _build)
 * va duoi lop _fx (50) de hieu ung SCOOP / YOU WIN van doc duoc; cum nut dat o
 * Z_END_SCRIM + 1.
 */
PusoyTable.Z_END_SCRIM = 55;
// Nhuom toi cum bai cua nguoi XEP LOI (dam hon mau nhuom hang khong so).
PusoyTable.FOUL_SHADE = cc.color(92, 96, 110);
// 16/09: mot nhip nua sau khi so xong HANG CUOI, roi bang ket van moi dap len.
PusoyTable.LAST_TIER_HOLD = 1.0;
// Cum nut cuoi van: hai nut TO BANG NHAU, canh nhau (anh soi: "nut vua be vua sat").
PusoyTable.END_BTN_W   = 210;
PusoyTable.END_BTN_H   = 54;
PusoyTable.END_BTN_GAP = 22;
PusoyTable.END_BTN_Y   = 268;
// 17/09: dong bao x2 bay CAO han nua - 360 van con de vao cum nut khi no troi len.
PusoyTable.X2_NOTE_Y    = 404;
// Cho bao lau sau khi CA BAN lat xong mot hang moi dap diem len avatar.
PusoyTable.TIER_FLIP_HOLD = 0.95;
// So giay tren mat dong ho: nau dam / do dam (mat dong ho mau kem, chu trang chim).
PusoyTable.CLOCK_INK = cc.color(96, 40, 4);
PusoyTable.CLOCK_HOT = cc.color(198, 26, 26);
PusoyTable.X2_NOTE_HOLD = 1.9;   // bao "x2 SUCCESS" bao lau truoc khi sang van moi
// 15/09 (anh chot): chia xong lat tai cho (FLIP_GAP moi la) roi bai bay ve o da
// xep (SORT_GAP moi la); man so bai lat tung nguoi (REVEAL_SEAT) roi sang vong
// sau (REVEAL_TIER) - cham hon BEAT_SEC 2,6 cu vi gio ba/bon nguoi lat lan luot.
PusoyTable.FLIP_GAP = 0.055;
PusoyTable.SORT_GAP = 0.05;
PusoyTable.REVEAL_SEAT = 0.95;
PusoyTable.REVEAL_TIER = 1.1;
PusoyTable.SCORE_HOLD  = 2.25;   // diem dung tren avatar bao lau truoc khi sang hang sau (28/09 anh chot: 1,25 -> 2,25)
PusoyTable.TAG_ROT = 72;
PusoyTable.TIER = ['FRONT HAND', 'MID HAND', 'BACK HAND'];
// Ghe 1..3 ngoi dau theo so nguoi: 2 = doi dien, 3 = hai ben, 4 = trai/tren/phai.
PusoyTable.SIDES = { 2: ['me', 'top'], 3: ['me', 'left', 'right'], 4: ['me', 'left', 'top', 'right'] };

/** Art rieng cua Pusoy (res/Pusoy, tools/extract_pusoy_art.py). */
PusoyTable.ART = {
    hn_0: { f: 'hn_0.png', w: 296, h: 54 },
    hn_1: { f: 'hn_1.png', w: 287, h: 79 },
    hn_2: { f: 'hn_2.png', w: 295, h: 79 },
    hn_3: { f: 'hn_3.png', w: 300, h: 54 },
    hn_4: { f: 'hn_4.png', w: 263, h: 74 },
    hn_5: { f: 'hn_5.png', w: 192, h: 79 },
    hn_6: { f: 'hn_6.png', w: 300, h: 73 },
    hn_7: { f: 'hn_7.png', w: 300, h: 104 },
    hn_8: { f: 'hn_8.png', w: 300, h: 104 },
    ready_word:  { f: 'ready_word.png',  w: 220, h: 80 },
    clock:       { f: 'clock.png',       w: 120, h: 129 },
    mark_ok:     { f: 'mark_ok.png',     w: 90,  h: 90 },
    mark_bad:    { f: 'mark_bad.png',    w: 90,  h: 90 },
    star:        { f: 'star.png',        w: 40,  h: 39 },
    swap:        { f: 'swap.png',        w: 82,  h: 82 },
    strip_plus:  { f: 'strip_plus.png',  w: 400, h: 41 },
    strip_minus: { f: 'strip_minus.png', w: 400, h: 41 },
    total_bg:    { f: 'total_bg.png',    w: 130, h: 130 },
    ring_blue:   { f: 'ring_blue.png',   w: 103, h: 102 },
    ring_red:    { f: 'ring_red.png',    w: 103, h: 102 },
    ring_fill:   { f: 'ring_fill.png',   w: 106, h: 106 },
    youwin:      { f: 'youwin.png',      w: 237, h: 76 },
    rays:        { f: 'rays.png',        w: 404, h: 210 },
    crack:       { f: 'crack.png',       w: 212, h: 99 }
};

/** Luat co hinh (dot 12). */
(function () {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
PusoyTable.rulesPages = function (unit, scoopBonus) {
    unit = unit || 10;
    var scoop = (3 + (scoopBonus | 0)) * unit;
    return [
        { title: 'THE THREE ROWS',
          head: [
            { h: '1. THE THREE ROWS' },
            { t: '13 cards split into FRONT 3, MIDDLE 5 and BACK 5. The BACK must beat the MIDDLE, and the MIDDLE must beat the FRONT.' },
            { lab: 'FRONT 3', cards: [C(0, 8), C(1, 8), C(2, 3)], note: 'pair of 9s' },
            { lab: 'MIDDLE 5', cards: [C(3, 4), C(3, 5), C(0, 6), C(1, 7), C(2, 8)],
              note: 'straight - beats the front' },
            { lab: 'BACK 5', cards: [C(2, 1), C(2, 6), C(2, 9), C(2, 11), C(2, 12)],
              note: 'flush - beats the middle' }
          ],
          tail: [
            { t: 'Wrong order is a FOUL: your whole hand is dead and you lose every row to everyone. The FRONT can only be a high card, a pair or three of a kind.' }
          ] },

        { title: 'HAND RANKS',
          head: [
            { h: '2. HAND RANKS' },
            { t: 'Weakest to strongest.' }
          ],
          blocks: [
            [ { lab: 'HIGH CARD', labW: 128, cards: [C(0, 12), C(1, 9), C(2, 6), C(3, 3), C(1, 1)],
                note: 'nothing fits together' },
              { lab: 'ONE PAIR', labW: 128, cards: [C(0, 7), C(1, 7), C(2, 11), C(3, 4), C(1, 1)],
                note: 'two of a rank' },
              { lab: 'TWO PAIR', labW: 128, cards: [C(0, 7), C(1, 7), C(2, 3), C(3, 3), C(1, 11)],
                note: 'two pairs' },
              { lab: 'THREE OF A KIND', labW: 128, cards: [C(0, 5), C(1, 5), C(2, 5), C(3, 10), C(1, 1)],
                note: 'three of a rank' },
              { lab: 'STRAIGHT', labW: 128, cards: [C(0, 3), C(1, 4), C(2, 5), C(3, 6), C(1, 7)],
                note: 'five in a row' } ],
            [ { lab: 'FLUSH', labW: 128, cards: [C(2, 2), C(2, 5), C(2, 7), C(2, 9), C(2, 12)],
                note: 'five of one suit' },
              { lab: 'FULL HOUSE', labW: 128, cards: [C(0, 10), C(1, 10), C(2, 10), C(3, 3), C(1, 3)],
                note: 'a triple + a pair' },
              { lab: 'FOUR OF A KIND', labW: 128, cards: [C(0, 11), C(1, 11), C(2, 11), C(3, 11), C(1, 1)],
                note: 'four of a rank + any' },
              { lab: 'STRAIGHT FLUSH', labW: 128, cards: [C(3, 5), C(3, 6), C(3, 7), C(3, 8), C(3, 9)],
                note: 'a straight, one suit' },
              { lab: 'ROYAL FLUSH', labW: 128, cards: [C(3, 8), C(3, 9), C(3, 10), C(3, 11), C(3, 12)],
                note: '10-J-Q-K-A, one suit' } ]
          ] },

        { title: 'COINS',
          head: [
            { h: '3. COINS' },
            { t: 'Every row is compared against the same row of EVERY other player, so one hand can pay out three times at a four seat table.' },
            { gap: 6 },
            { head: true, r: [ { x: 0, t: 'RESULT' }, { x: 330, t: 'AGAINST ONE PLAYER' } ] },
            { ind: 14, r: [ { x: 0, t: 'Win a row' },
                            { x: 330, t: '+' + unit, gold: true, coin: true } ] },
            { ind: 14, r: [ { x: 0, t: 'Lose a row' },
                            { x: 330, t: '-' + unit, coin: true } ] },
            { ind: 14, r: [ { x: 0, t: 'Win all three - SCOOP' },
                            { x: 330, t: '+' + scoop, gold: true, coin: true } ] },
            { ind: 14, r: [ { x: 0, t: 'Lose all three - SCOOPED' },
                            { x: 330, t: '-' + scoop, coin: true } ] },
            { ind: 14, r: [ { x: 0, t: 'FOUL - rows in the wrong order' },
                            { x: 330, t: 'lose every row' } ] },
            { gap: 10 },
            { t: 'A match is ' + PusoyDefs.HANDS_PER_MATCH + ' hands; most coins won over the match takes ' +
                 TgKit.MATCH_REWARD.win + ' coins. You have ' + PusoyDefs.ARRANGE_SEC + ' seconds to arrange - REARRANGE reopens the panel, AUTO (video) fills in the best setting.' }
          ] }
    ];
};
})();

PusoyTable.READY_HOLD = 1.2;   // 17/09: cho bao lau sau khi ai cung READY

PusoyTable.RULES = [
    'GOAL: split your 13 cards into three hands - FRONT (3 cards), MIDDLE (5)',
    'and BACK (5). BACK must beat or equal MIDDLE, MIDDLE must beat or equal FRONT.',
    'A wrong order is a FOUL: you lose every hand against every opponent.',
    '',
    'FRONT counts only high card, one pair or three of a kind.',
    'MIDDLE and BACK use normal poker rankings.',
    '',
    'SCORING: each hand is compared with every opponent, +1 unit per hand won.',
    'Winning all three against one opponent is a SCOOP - bonus units.',
    'A match is ' + PusoyDefs.HANDS_PER_MATCH + ' hands; most coins won takes ' + TgKit.MATCH_REWARD.win + ' coins.',
    'You have ' + PusoyDefs.ARRANGE_SEC + ' seconds. Tap REARRANGE to change the suggested setting,',
    'AUTO cycles through the best settings.'
];
