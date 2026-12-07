/**
 * Pusoy Dos - PusoyDosTable.js - BAN CHOI, vo Tongits Go (anh chot 14/09: bo
 * cuc + thao tac giong Tongits).
 *
 * Bo cuc: minh goc duoi trai (avatar + dong ho), tay bai to chom nhau o day,
 * bot o TRAI / TREN / PHAI (ban 3 nguoi: TRAI / PHAI) moi ghe MOT la up + huy
 * hieu so la, bo dang danh nam GIUA ban (quat, ten nguoi danh duoi), ai bo
 * luot thi chu PASS de len avatar. Hang nut PASS / PLAY / HINT tren tay bai,
 * PEEK (video) va SORT o cot phai, huy hieu so la con lai goc phai.
 *
 * Thao tac: cham la = chon / bo chon (nhac len), keo la = doi cho, tha len
 * giua ban = danh cac la dang chon, PLAY = danh, PASS = bo luot, HINT = tu
 * chon bo thap nhat danh duoc, het gio tu danh / tu pass.
 *
 * File nay chi VE PusoyDosState va DUA nuoc di vao no. Luat o State/Bot (sim).
 */

/**
 * 03/11 (reskin MANILA SKYLINE NIGHTS): `PusoyDosSkyline.table` (PusoyDosSkylineTable.js + PusoyDosSkylineShow.js)
 * GHI DE ham cung ten o day; ban goc giu lai duoi ten `_pt<ten>` (vd `_pt_build`) cho ban Skyline goi ve khi chi
 * them mot buoc.
 */
var PusoyDosTable = CardTable.extend(TgKit.mix((function (o) {
    var mix = (typeof PusoyDosSkyline !== 'undefined' && PusoyDosSkyline.table) ? PusoyDosSkyline.table : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_pt' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    ctor: function (scene, opts) {
        this._super({
            portrait: false,
            title: 'PUSOY DOS',
            font: TonkUi.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });
        this._tgSkin();
        this.rulesText = PusoyDosTable.RULES;

        this.scene = scene;
        opts = opts || {};
        this.rules = opts.rules || PusoyDosDefs.RULES;
        this.levelIdx = (opts.level === undefined) ? CardProfile.autoLevel('pusoydos') : opts.level;
        this.level = CardBot.levelName(this.levelIdx);
        this.n = this.rules.players | 0;
        if (this.n < 3) this.n = 3;
        if (this.n > 4) this.n = 4;
        this.unit = this.rules.unitCoin | 0;
        // Bang luat nhac den muc cuoc that cua ban nay nen phai dung SAU `unit`.
        this.rulesPages = PusoyDosTable.rulesPages(this.unit);
        this.seed = (Date.now() & 0x7fffffff) | 1;

        this.state = null;
        this.bots = [];
        this.names = ['YOU'];
        this.avKeys = ['avatar_me'];
        this.net = [];                 // coin +/- cong don trong TRAN
        this.handInMatch = 0;

        this.sp = {};                  // id -> CardSprite (tay minh + bo giua ban)
        this.oppSp = [];               // oppSp[ghe] = [CardSprite] la up / la lo
        this.oppShow = null;           // { ghe: [la] } - dang lo bai
        this.sel = [];                 // la dang chon
        this.busy = true;
        this.drag = null;
        this._sortMode = 'rank';

        this._build();
        this._tgInit(PusoyDosDefs, 'pusoydos');
        this._newMatch();
    },

    /* ===================================================================== *
     * 1. KHUNG TINH
     * ===================================================================== */

    _build: function () {
        var self = this, i;

        this._dnHot = new cc.DrawNode();
        this.addChild(this._dnHot, 3);

        this._seat = [];
        for (i = 0; i < this.n; i++) {
            // 15/09 (anh soi): bang ten TREN / bang tien DUOI can thang avatar nhu Tongits/Tonk/Gin.
            this._seat.push(TgKit.seat(this, { me: (i === 0), font: TonkUi.FONT, count: false, align: 'avatar' }));
            this._seat[i].show(true);
        }
        this._seat[0].setName('YOU', TgKit.seatColor(0));

        this._lb = {};
        this._lb.match = this._text('', 14, 0, PusoyDosDefs.C.ink2);
        this._lb.unit = this._text('', 14, 0, PusoyDosDefs.C.ink2);
        // Ten nguoi danh + ten bo giua ban ("NORA - FLUSH"). 28/09 (anh chot): vien
        // den deu nhu dong huong dan, khong do bong; mau chu doi theo ghe o _syncPile.
        this._lbOwner = this._tgOutlineText('', 13, 0.5);

        // Huy hieu so la con lai cua minh.
        this._ptsBadge = TonkUi.icon('pts_badge', 62, 52);
        this.addChild(this._ptsBadge, PusoyDosTable.Z_LABEL);
        this._lbPtsCap = TonkUi.text('LEFT', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsCap, PusoyDosTable.Z_LABEL + 1);
        this._lbPtsFull = TonkUi.text('CARDS LEFT', 9, { color: cc.color(255, 255, 255) });
        this.addChild(this._lbPtsFull, PusoyDosTable.Z_LABEL + 1);
        this._lbBadge = TonkUi.text('13', 21, { color: TgKit.c(PusoyDosDefs.C.gold) });
        this.addChild(this._lbBadge, PusoyDosTable.Z_LABEL + 1);

        this._btns = {};
        this._btns.pass = TgKit.button(this, 'PASS', 124, 42, function () { self._onPass(); }, null, { skin: 'purple' });
        this._btns.play = TgKit.button(this, 'PLAY', 124, 42, function () { self._onPlay(); }, null, { skin: 'green' });
        this._btns.hint = TgKit.button(this, 'HINT', 124, 42, function () { self._onHint(); }, null, { skin: 'yellow' });
        this._btns.peek = TgKit.button(this, 'PEEK', 112, 40, function () { self._onPeek(); }, null,
                                       { skin: 'blue', icon: 'icon_eye', ad: CardProfile.booster('hint') <= 0, size: 16 });
        this._btnSort = TonkUi.iconButton(this, 'btn_sort', 60, function () { self._onSort(); }, PusoyDosTable.Z_LABEL);

        this._clockBuild();
        this._layout(0);
        this._initTouch();
    },

    _layout: function (topPad) {
        this.topPad = topPad || 0;
        if (this._hud) this._hud.setPositionY(-this.topPad);
        if (this._tgClose) this._tgClose.setPosition(28, this.H - 26);   // 14/09: nut menu o goc, khong tut theo banner

        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        var cx = W / 2;
        var B = PusoyDosTable.SQUEEZE_Y;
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
        // 16/09 (anh soi): hang nut dong bo voi Tongits (132 -> 150). O 132 thi
        // la dang chon nhac len (SEL_LIFT) cham vao day nut.
        this.btnY = 150;

        this.midY = Y(292);
        this.midS = 0.72 * s;
        var mh = CardSprite.H * this.midS;
        // 15/09 (anh chot): nhan chu bo ("YOU - SINGLE") nam TREN bo bai, cach bo
        // dung bang khoang cach cua dong goi y ben duoi (22). Toast day len tren nua.
        this.ownerY = this.midY + mh / 2 + 22;
        this.toastY = this.midY + mh / 2 + 58;
        this.lineY = this.midY - mh / 2 - 22;
        this.boxY = this.midY - mh / 2 - 6;

        this.oppS = 0.50;
        this.seatY = Y(384);   // 16/09: 404 -> 384, ten bot trai khong con de len nut MENU
        // 19/09 (anh: "voi game ngang co 4 user, bot tren cung slot ten hoi
        // cham tran, keo khu avatar xuong thap them 1 ti"). Bang ten ghe bot
        // nam o `y + 46*s` va cao 18, tuc dinh bang o `y + 55`: voi y = 446 thi
        // dinh o 501, ma khung chi cao 500. 446 -> 432 cho ho 13 diem.
        this.topY = Y(432);
        // Ghe bot: 3 nguoi -> TRAI, PHAI; 4 nguoi -> TRAI, TREN, PHAI.
        // 15/09 (anh soi): ghe trai/phai lui vao 30 px - avatar khong con dinh mep man.
        var spots = (this.n === 4) ? [[108, this.seatY, 1], [cx - 40, this.topY, 1], [W - 108, this.seatY, -1]]
                                   : [[108, this.seatY, 1], [W - 108, this.seatY, -1]];
        for (var i = 1; i < this.n; i++) {
            this._seat[i].place(spots[i - 1][0], spots[i - 1][1], spots[i - 1][2], s);
        }
        this._seat[0].placeMe(50, 82);   // 16/09: 58 -> 50, chua cho nut emoji khong de vao tay bai
        // 21/09 (anh chot): vi coin o goc tren phai (TgKit._tgCoinTopRight).
        this._tgCoinTopRight();
        // 21/09 (anh chot): hai dong vao BANG THONG TIN nen den (TgKit._tgInfoLeft)
        // nhu Spades. Hai nhan cu an di.
        this._lb.match.setVisible(false);
        this._lb.unit.setVisible(false);
        this._infoX = 10;
        this._infoTop = Y(262);
        this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);
        this._tgDeckN = 13 * this.n;       // chong bai chia (TgKit._tgDealFx)
        this._lbOwner.setPosition(cx, this.ownerY);

        var bw = 124, gap = 12;
        var rowW = 3 * bw + 2 * gap;
        var x0 = cx - rowW / 2 + bw / 2;
        this._btns.pass.setPosition(x0, this.btnY);
        this._btns.play.setPosition(x0 + (bw + gap), this.btnY);
        this._btns.hint.setPosition(x0 + 2 * (bw + gap), this.btnY);
        this._btns.peek.setPosition(W - 62, Y(252));   // 15/09: can giua truc doc
        // 16/09: cot phai xep y het Tongits - SORT ngang tam la bai, huy hieu so
        // la con lai NAM TREN no.
        this._btnSort.setPosition(W - 46, this.handY - 4);

        var bxg = W - 44, byg = this.handY + 78;
        this._ptsBadge.setPosition(bxg, byg);
        this._lbPtsCap.setPosition(bxg, byg + 20);
        this._lbBadge.setPosition(bxg, byg - 5);
        this._lbPtsFull.setPosition(bxg, byg - 31);

        if (this.state) this._syncAll(0);
    },

    onBannerHeight: function (h) { this._layout(h || 0); },
    onEnter: function () { this._super(); this.scheduleUpdate(); },
    onExit: function () { this.detachBanner(); this._clockStop(); this._super(); },
    canLeaveFreely: function () { return !this.state || this.state.isHandOver(); },

    /** Bo cuoc giua van Pusoy Dos = thua mot van thuong. */
    _tgHandRisk: function () { return (this.unit | 0) * PusoyDosTable.FORFEIT_CARDS; },
    update: function (dt) { this._clockTick(dt); },

    /** Het gio: danh bo thap nhat danh duoc, khong co thi pass. */
    _autoPlay: function () {
        if (this.busy || !this.state || this.state.isHandOver() || this.state.turn !== 0) return;
        var plays = this.state.playable(0), best = null, i;
        for (i = 0; i < plays.length; i++) if (!best || plays[i].key < best.key) best = plays[i];
        // 16/09 (anh chot): khong con chu vang nen den bay khi nguoi choi bi
        // xu ly - trang thai nam o avatar la du (nhu Tongits/Tonk da bo tu 14/09).
        if (best) this._apply({ t: 'PLAY', cards: best.cards.slice() }, 0);
        else if (this.state.canPass(0)) this._apply({ t: 'PASS' }, 0);
    },

    /* ===================================================================== *
     * 2. TRAN / VAN
     * ===================================================================== */

    _tgDealMap: function () {
        var out = [], s, k;
        for (s = 0; s < this.n; s++) { var a = []; for (k = 0; k < 13; k++) a.push(s * 13 + k); out.push(a); }
        return out;
    },

    _newMatch: function () {
        var self = this, i;
        this.state = new PusoyDosState(this.seed, this.rules);
        var pers = CardBot.pickPersonas(this.n - 1, this.seed);
        this.bots = [null];
        for (i = 1; i < this.n; i++) this.bots.push(new PusoyDosBot(this.level, this.seed ^ (0x5eed * i), pers[i - 1]));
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
        this.oppShow = null;
        this.sel = [];
        this.drag = null;
        this._handOrder = null;
        this._resultOpen = false;
        for (i = 0; i < this.n; i++) this._seat[i].hidePts();
        this._lbOwner.setString('');
        this._setTurnLine('', '');
    },

    _startHand: function () {
        var self = this, k, i;
        this._tgRigHook(this._tgDealMap());
        this.state.newHand();
        this.handInMatch++;
        cc.log('PUSOYDOS: van ' + this.state.handNo + ' turn=' + this.state.turn + ' lowest=' + this.state.lowest +
               ' tay0=' + this.state.hands[0].join(','));
        this._tgWipeBoard();
        this._clockStop();
        this._clkKey = '';

        this.busy = true;
        // 17/09 (anh soi "bai chua chia xong da hien bot is thinking"): `_syncAll`
        // ngay duoi day chay TRUOC `_tgDealFx`, ma `_syncInfo` chi nhin `st.turn`
        // nen dong giua ban da ghi "<bot> IS THINKING..." trong khi bai con dang
        // bay ra. Co nay bat tu day toi luc chia xong.
        this._dealing = true;
        var st = this.state;
        var txt = 'HAND ' + this.handInMatch + ' OF ' + PusoyDosDefs.HANDS_PER_MATCH;
        this._tgHandLbl.setVisible(false);
        this._tgHandLive(false);   // 15/09: an day nut cho toi khi chia xong
        this._tgHandIntro(txt, function () {
            if (!self.getParent()) return;
            self._syncAll(0);
            self._tgHandLbl.setVisible(true);
            self._tgPopIn(self._tgHandLbl);
            self._tgDealFx(function () {
                self._dealing = false;
                self._syncInfo();
                self._tgHandLive(true);   // 15/09: chia xong moi hien day nut
                self._toast(self.names[st.turn] + (st.turn === 0 ? ' LEAD' : ' LEADS') + ' WITH THE ' + PusoyDosState.cardName(st.lowest));
                // 17/09 (anh chot): luot DAU cua van, neu 3 tep nam trong tay minh
                // thi minh BAT BUOC di truoc va BAT BUOC co no trong bo danh ra -
                // nang san la do len cho khoi phai mo di tim.
                if (st.turn === 0 && !st.history.length && self.sp[st.lowest]) {
                    self.sel = [st.lowest];
                    self._syncHand(TgKit.SNAP);
                    self._syncButtons();
                }
                self.scheduleOnce(function () { self._step(); }, 1.2);   // 15/09: cham lai cho kip doc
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
            this._syncAll(PusoyDosTable.FLY);
            this._endHand();
            return;
        }
        var key = st.turn + ':' + st.history.length;
        if (key !== this._clkKey) {
            this._clkKey = key;
            this._clockStart(st.turn, PusoyDosDefs.USER_SEC);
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
        var self = this, st = this.state, seat = st.turn;
        var d;
        try { d = this.bots[seat].decide(st, seat); }
        catch (e) { cc.log('PUSOYDOS: bot loi: ' + e); d = null; }
        if (!d || !d.move) d = { move: st.canPass(seat) ? { t: 'PASS' } : { t: 'PLAY', cards: st.playable(seat)[0].cards }, delayMs: 500 };
        var sec = PusoyDosDefs.BOT_MIN + Math.random() * (PusoyDosDefs.BOT_MAX - PusoyDosDefs.BOT_MIN);
        this.scheduleOnce(function () { self._apply(d.move, seat); }, sec);
    },

    _apply: function (move, seat) {
        var self = this, ev, st = this.state;
        this.busy = true;
        this._dnHot.clear();
        cc.log('PUSOYDOS: ghe ' + seat + ' ' + move.t + (move.cards ? ' ' + move.cards.join(',') : '') + ' (turn=' + st.turn + ')');
        try { ev = st.apply(move); }
        catch (e) {
            cc.log('PUSOYDOS: nuoc bi tu choi: ' + e);
            this._toast('' + e.message);
            this.busy = false;
            this._syncAll(PusoyDosTable.SNAP);
            this._step();
            return;
        }
        // 16/09 (anh chot): da di xong thi TAT dong ho ngay - khong de vanh dem
        // chay tiep tren avatar dang treo nhan PASS/PLAY trong luc cho `_step`.
        this._clockSync(st.turn + ':' + st.history.length);
        if (ev.type === 'play') {
            if (seat !== 0) this._botPlayFx(seat, ev.combo.cards);
            this.sel = [];
            // 16/09 (anh chot): BO chu vang nen den bay giua ban moi khi ai do
            // danh - ten bo da nam san o dong giua ban (_lbOwner), con o day chi
            // treo trang thai len avatar nguoi vua di. `true` = khong lam toi
            // avatar (nguoi nay van con bai, khac han PASS).
            this._seat[seat].showPts('PLAY', TgKit.c(TgKit.GOLD), true);
            this._seat[seat].pts.setScale(0.55);
            // Lam avatar toi NHE cho chu vang noi len (toi han la danh cho PASS -
            // nguoi da bo luot).
            this._seat[seat].avatar.setColor(cc.color(150, 152, 160));
            this._seat[seat]._ptsKind = 'move';
        } else {
            this._seat[seat].showPts('PASS', cc.color(200, 200, 200));
            this._seat[seat].pts.setScale(0.55);
            this._seat[seat]._ptsKind = 'pass';
        }
        this._syncAll(PusoyDosTable.FLY);
        this.scheduleOnce(function () { self._step(); }, ev.out ? 1.0 : PusoyDosTable.BEAT);
    },

    /** Bot danh: sinh la ngua tai la up cua bot, _syncCenter bay chung vao giua. */
    _botPlayFx: function (seat, cards) {
        var p = this._oppCardPos(seat), i;
        for (i = 0; i < cards.length; i++) {
            if (this.sp[cards[i]]) continue;
            var sp = new CardSprite(cards[i], false);
            sp.setScale(this.oppS);
            sp.setPosition(p.x, p.y);
            this.addChild(sp, PusoyDosTable.Z_CARD + 30 + i);
            this.sp[cards[i]] = sp;
        }
    },

    /* ===================================================================== *
     * 3. DONG BO HINH
     * ===================================================================== */

    _syncAll: function (dur) {
        if (!this.state) return;
        this._want = {};
        this._syncCenter(dur);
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
            var sp = this.sp[k];
            delete this.sp[k];
            if (!sp || !sp.getParent()) continue;
            // La cua bo truoc mo dan roi bien mat (khong "bup" mot cai).
            sp.stopAllActions();
            sp.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, sp.getScale() * 0.85)), cc.removeSelf()));
        }
    },

    /** Bo dang nam giua ban: quat ngang, ten nguoi danh o duoi. */
    _syncCenter: function (dur) {
        var st = this.state, last = st.last, i;
        if (!last) { this._lbOwner.setString(''); return; }
        var S = this.midS, cw = CardSprite.W * S;
        var n = last.cards.length, step = Math.min(cw * 0.62, 34);
        var x0 = this.W / 2 - (n - 1) * step / 2;
        for (i = 0; i < n; i++) {
            this._put(last.cards[i], x0 + i * step, this.midY, S, true, PusoyDosTable.Z_CARD + 10 + i, dur);
        }
        this._lbOwner.setString(this.names[last.seat] + ' - ' + last.name);
        this._lbOwner.setColor(TgKit.seatColor(last.seat));
    },

    /** Tay minh: giu thu tu keo xep, la chon nhac len. */
    _syncHand: function (dur) {
        var st = this.state, i;
        var hand = st.hands[0];
        var initial = this._sorted(hand.slice(), this._sortMode);
        var order = this._keepHandOrder(hand, initial);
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
            var c = order[i];
            var lift = (this.sel.indexOf(c) >= 0) ? PusoyDosTable.SEL_LIFT : 0;
            var sp = this._put(c, x, this.handY + lift, S, true, PusoyDosTable.Z_CARD + 40 + i, dur,
                               this.W / 2, this.midY);
            sp.setHint(false);
            this._handCenters.push(x);
            this.handHit.push({ c: c, rect: cc.rect(x - step / 2, this.handY - chh / 2, (i === n - 1) ? cw : step, chh) });
            x += step;
        }
        this.order = order;
        if (this.drag && this.sp[this.drag.c]) {
            this.sp[this.drag.c].stopAllActions();
            this.sp[this.drag.c].setPosition(this.drag.x, this.drag.y);
            this.sp[this.drag.c].setLocalZOrder(CardSprite.Z_DRAG);
        }
    },

    _sorted: function (arr, mode) {
        var D = PusoyDosDefs;
        arr.sort(mode === 'suit'
            ? function (a, b) { return (D.SUIT_RANK[(a / 13) | 0] - D.SUIT_RANK[(b / 13) | 0]) || (D.val(a) - D.val(b)); }
            : function (a, b) { return D.weight(a) - D.weight(b); });
        return arr;
    },

    _onSort: function () {
        // 28/09 (anh chot): xep duoc ca khi DANG LUOT BOT - SORT chi xep tay
        // minh, khong dung state (nhu Gin 15/09). `busy` bat suot luot bot nen
        // khong dung no; chi chan luc dang chia (bai con bay) va khi van da xong.
        if (!this.state || this._dealing || this._handLive === false || this.state.isHandOver()) return;
        // 02/10 (anh chot "lam giong Tongits"): KHONG doi kieu xep vo dieu kien
        // nua - nhu TgKit._tgSort (16/09). Tay dang LECH kieu dang chon (vua keo
        // doi cho) thi bam lan dau chi xep lai cho dung kieu do; tay DA dung kieu
        // roi moi doi sang kieu kia. Truoc day moi lan bam la doi bac <-> chat.
        var hand = this.state.hands[0];
        var cur = (this._handOrder || hand).filter(function (c) { return hand.indexOf(c) >= 0; });
        var mode = (this._sortMode === 'suit') ? 'suit' : 'rank';
        if (cur.length === hand.length && this._sorted(cur.slice(), mode).join(',') === cur.join(',')) {
            mode = (mode === 'suit') ? 'rank' : 'suit';
        }
        this._sortMode = mode;
        this._handOrder = this._sorted(hand.slice(), mode);
        // 02/10 (anh soi: nhac la roi bam SORT thi la khong ha xuong): luat 17/09
        // ap dung CA 8 GAME - xep lai la doi cho het, la dang nhac phai ha xuong,
        // khong thi la dang chon van dang o cho moi, nhin khong biet dang chon gi
        // (nhu TgKit._tgSort cua Tonk / Tongits / Gin, TrickTable._ttSort cua
        // Hearts / Spades). `_onSort` rieng cua Pusoy Dos bo sot `sel`.
        this.sel = [];
        // 28/09 (anh chot): khong toast 'SORTED BY ...' nua (nhu 8 game kia).
        this._syncHand(TgKit.SORT_DUR);
        this._syncButtons();   // PLAY sang theo `sel` - bo chon thi tat
    },

    _oppCardPos: function (seat) {
        var sv = this._seat[seat];
        return { x: sv.ax + sv.dir * (31 + 10 + CardSprite.W * this.oppS / 2), y: sv.ay };
    },

    /** Bot: MOT la up + so la; lo bai (PEEK / cuoi van) thi quat ca tay ngua. */
    _syncOpp: function () {
        var st = this.state, s, i;
        var S = this.oppS, cw = CardSprite.W * S;
        for (s = 1; s < this.n; s++) {
            var total = st.hands[s].length;
            var show = this.oppShow && this.oppShow[s];
            var want = show ? show.length : Math.min(1, total);
            var arr = this.oppSp[s];
            while (arr.length > want) { var g = arr.pop(); if (g.getParent()) g.removeFromParent(true); }
            var p = this._oppCardPos(s);
            while (arr.length < want) {
                var ns = new CardSprite(-1, false);
                ns.setScale(S);
                ns.setPosition(p.x, p.y);
                this.addChild(ns, PusoyDosTable.Z_CARD);
                arr.push(ns);
            }
            if (show) {
                var sv = this._seat[s], n = want;
                var step = Math.min(cw * 0.55, 22);
                var x0, dir = sv.dir;
                if (this.n === 4 && s === 2) { x0 = sv.ax + 52 + cw / 2; }
                else if (dir > 0) { x0 = sv.ax + 52 + cw / 2; }
                else { x0 = sv.ax - 52 - cw / 2 - (n - 1) * step; }
                for (i = 0; i < n; i++) {
                    arr[i].setScale(S);
                    arr[i].setLocalZOrder(PusoyDosTable.Z_CARD + i);
                    arr[i].moveTo(x0 + i * step, sv.ay, 0.2);
                    this._stockBadge(arr[i], 0);
                    if (arr[i].cardId !== show[i]) { arr[i].setCard(show[i], false); arr[i].flip(true); }
                    else if (!arr[i].faceUp) arr[i].flip(true);
                }
            } else if (arr.length) {
                arr[0].setScale(S);
                arr[0].setLocalZOrder(PusoyDosTable.Z_CARD);
                arr[0].moveTo(p.x, p.y, 0.2);
                if (arr[0].faceUp || arr[0].cardId >= 0) arr[0].setCard(-1, false);
                this._stockBadge(arr[0], total, 'plate', 46, 28);
            }
        }
    },

    _syncSeats: function () {
        var st = this.state, s;
        for (s = 0; s < this.n; s++) {
            var sv = this._seat[s];
            sv.turn.setVisible(!!st && st.turn === s && !st.isHandOver() && st.phase === 'PLAY');
            sv.dealer.setVisible(false);
            // 21/09 (anh chot): bang duoi avatar = COIN TRAN co dau (`net`, nhu
            // Tongits / Tonk). 16/09 tung doi sang so du vi + von ao BOT_STACK vi
            // "dau tran ca ban deu 0 nhin nhu bang hong" - gio so co dau ('0',
            // '+150', '-400') va vi that da nam o goc tren phai.
            sv.setChips(TgKit.gold(this.net[s]));
            if (st && sv.pts.isVisible()) {
                if (sv._ptsKind === 'pass' && !st.passed[s]) sv.hidePts();
                // Nhan PLAY song toi khi bo cua nguoi do khong con nam tren ban.
                else if (sv._ptsKind === 'move' && !(st.last && st.last.seat === s)) sv.hidePts();
            }
        }
    },

    /** Hai hang cua bang thong tin cot trai: HAND x OF y, gia mot la (xem TgKit._tgInfoLeft). */
    _infoRows: function () {
        // 21/09 (anh chot): hien NGAY khi vao ban. `handInMatch` chi len 1 khi
        // van dau bat dau - truoc do coi nhu van 1.
        return [
            { k: 'HAND', v: Math.max(1, this.handInMatch | 0) + ' OF ' + PusoyDosDefs.HANDS_PER_MATCH },
            { k: 'PER CARD', v: this.unit + ' COINS' }
        ];
    },

    _syncInfo: function () {
        var st = this.state;
        this.refreshCoins();
        this._tgInfoLeft(this._infoRows(), 0);
        this._lbBadge.setString('' + st.hands[0].length);
        if (this._dealing) {
            this._setTurnLine('', 'DEALING...');
        } else if (st.isHandOver()) {
            var r = st.result;
            this._setTurnLine('', (r.winner === 0 ? 'YOU WIN' : this.names[r.winner] + ' WINS') + ' THE HAND');
        } else if (st.turn !== 0) {
            this._setTurnLine(this.names[st.turn], ' IS THINKING...', TgKit.seatColor(st.turn));
        } else if (st.firstPlay) {
            this._setTurnLine('', 'YOUR LEAD - PLAY THE ' + PusoyDosState.cardName(st.lowest) + ' IN YOUR FIRST COMBO');
        } else if (!st.last) {
            this._setTurnLine('', 'YOUR LEAD - PLAY ANY COMBO');
        } else {
            this._setTurnLine('', 'BEAT THE ' + st.last.name + ' OR PASS');
        }
    },

    _syncButtons: function () {
        var st = this.state;
        var my = (st && !st.isHandOver() && st.turn === 0 && !this.busy);
        this._btns.pass.setEnabled(!!(my && st.canPass(0)));
        var ok = my && this.sel.length > 0 && st.why(0, this.sel) === '';
        this._btns.play.setEnabled(!!ok);
        this._btns.hint.setEnabled(!!my);
        // PEEK bat ky luc nao trong van (ke ca luot bot) - soi 14/09.
        this._btns.peek.setEnabled(!!(st && !st.isHandOver() && (this.edgeLeft | 0) > 0 && !this.oppShow));
        this._btns.peek.setAd(CardProfile.booster('hint') <= 0);   // het luot tang = nut video
    },

    /* ===================================================================== *
     * 4. NUT
     * ===================================================================== */

    _onPass: function () {
        if (this.busy || !this.state || !this.state.canPass(0)) return;
        this._apply({ t: 'PASS' }, 0);
    },

    _onPlay: function () {
        if (this.busy || !this.state || this.state.turn !== 0) return;
        if (!this.sel.length) { this._toast('SELECT CARDS FIRST'); return; }
        var w = this.state.why(0, this.sel);
        if (w) { this._toast(w); return; }
        this._apply({ t: 'PLAY', cards: this.sel.slice() }, 0);
    },

    /** Chon san bo THAP NHAT danh duoc (mien phi). */
    _onHint: function () {
        if (this.busy || !this.state || this.state.turn !== 0) return;
        var plays = this.state.playable(0), best = null, i;
        for (i = 0; i < plays.length; i++) if (!best || plays[i].key < best.key) best = plays[i];
        if (!best) { this._toast('NOTHING BEATS IT - PASS'); return; }
        this.sel = best.cards.slice();
        this._syncHand(PusoyDosTable.SNAP);
        this._syncButtons();
    },

    /**
     * PEEK (1 lan/tran): lo tay moi bot 3 giay.
     *
     * 03/10 (anh chot, nhu Poker): tieu luot TANG truoc (vat pham 'hint', vi moi 1
     * luot), het moi xem video. Luot tang cung la PEEK cua tran (`edgeLeft` = 0).
     */
    _onPeek: function () {
        var self = this;
        if (this.oppShow || !this.state || this.state.isHandOver()) return;
        var go = function (ok) {
            if (!ok) return;
            var show = {}, s;
            for (s = 1; s < self.n; s++) show[s] = self.state.hands[s].slice();
            self.oppShow = show;
            self._syncOpp();
            self._syncButtons();
            self.scheduleOnce(function () {
                if (!self.state || self.state.isHandOver()) return;
                self.oppShow = null;
                self._syncOpp();
                self._syncButtons();
            }, PusoyDosTable.PEEK_SEC);
        };
        if ((this.edgeLeft | 0) > 0 && CardProfile.useBooster('hint')) { this.edgeLeft = 0; go(true); return; }
        this._tgEdge('pusoydos_peek', go);
    },

    /* ===================================================================== *
     * 5. CHAM
     * ===================================================================== */

    /** Cham tay bai: bo dieu khien chung TgKit (14/09) - keo doi cho / keo len ban de danh / cham chon. */
    _initTouch: function () {
        var self = this;
        this._tgTouchInit({
            hot: function (p) {
                if (!self.busy && self.state.turn === 0 && p.y > self.handY + PusoyDosTable.DROP_ABOVE) {
                    self._tgHotBox(self.W / 2, self.midY, CardSprite.W * self.midS + 80, CardSprite.H * self.midS + 16);
                } else self._tgHotClear();
            },
            hotClear: function () { self._tgHotClear(); },
            drop: function (card, p) {
                if (self.busy || self.state.turn !== 0 || p.y <= self.handY + PusoyDosTable.DROP_ABOVE) return false;
                var added = self.sel.indexOf(card) < 0;
                if (added) self.sel.push(card);
                var w = self.state.why(0, self.sel);
                if (w) {
                    // Tha hong: bao ly do, tra la ve cho, KHONG de la do dung chon (14/09).
                    if (added) self.sel.pop();
                    self._toast(w);
                    return false;
                }
                self._apply({ t: 'PLAY', cards: self.sel.slice() }, 0);
                return true;
            },
            // 02/10 (anh chot): cham dup = bam PLAY voi cac la dang nhac (ke ca la
            // vua cham dup). Ngoai luot thi nhu cham thuong (chi chon truoc).
            dbl: function (card) { return self._dblTap(card); },
            tap: function (card) { self._toggle(card); }
        });
    },

    _dblTap: function (card) {
        var st = this.state;
        if (this.busy || !st || st.turn !== 0 || st.isHandOver()) return false;
        // Lan cham dau vua bo chon la nay (no dang nhac san) -> chon lai: cham dup
        // la "danh cai dang nhac CO la nay".
        if (this.sel.indexOf(card) < 0) this._toggle(card);
        this._onPlay();   // khong hop le thi toast ly do, giu nguyen la dang nhac
        return true;
    },

    _toggle: function (card) {
        var at = this.sel.indexOf(card);
        if (at >= 0) this.sel.splice(at, 1); else this.sel.push(card);
        this._syncHand(PusoyDosTable.SNAP);
        this._syncButtons();
    },

    /* ===================================================================== *
     * 6. KET VAN / KET TRAN
     * ===================================================================== */

    _endHand: function () {
        var self = this, st = this.state, r = st.result, s;
        if (!r || this._resultOpen) return;
        this._resultOpen = true;
        cc.log('PUSOYDOS: ket van, thang=' + r.winner + ' con=' + r.left.join('/') + ' coin=' + r.delta.join('/'));
        for (var ei = 1; ei < this.n; ei++) this._emoBot(ei, ei === r.winner ? 'win' : 'lose');
        for (s = 0; s < this.n; s++) this.net[s] += r.delta[s];
        this._syncSeats();
        this._tgCoinDelta(r.delta[0]);
        var stt = CardProfile.stats('pusoydos');
        stt.played = (stt.played | 0) + 1;
        if (r.winner === 0) stt.won = (stt.won | 0) + 1;
        stt.net = (stt.net | 0) + r.delta[0];
        CardProfile.touch();

        // Lo bai con lai cua bot.
        var show = {};
        for (s = 1; s < this.n; s++) if (st.hands[s].length) show[s] = st.hands[s].slice();
        this.oppShow = show;
        this._syncOpp();
        for (s = 0; s < this.n; s++) {
            this._seat[s].showPts((r.delta[s] > 0 ? '+' : '') + r.delta[s],
                                  s === r.winner ? cc.color(255, 225, 80) : cc.color(255, 140, 140));
            this._seat[s].pts.setScale(0.7);
            // 16/09: danh dau 'end' de `_syncSeats` khong nham no voi nhan
            // PLAY/PASS trong van roi go mat.
            this._seat[s]._ptsKind = 'end';
        }
        // 28/09 (anh chot): diem tren avatar dung them 1 s (1,0 -> 2,0) roi moi
        // VICTORY / DEFEAT - cho kip doc +/- cua ca bon ghe va bai con lai cua bot.
        this.scheduleOnce(function () {
            self._endFx(r.winner === 0, function () {
                for (var k = 0; k < self.n; k++) self._seat[k].hidePts();
                self._resultPanel(r);
            });
        }, PusoyDosTable.SCORE_HOLD);
    },

    _resultPanel: function (r) {
        var self = this, st = this.state, n = this.n, i;
        var over = (this.handInMatch >= PusoyDosDefs.HANDS_PER_MATCH);
        var ph = 46 + 24 + 22 + 40 * n + 150;
        var panel = TgKit.panel(this, 560, ph);
        var y = panel.h - 44;
        var head = (r.winner === 0) ? 'YOU WIN!' : this.names[r.winner] + ' WINS';
        var tt = TonkUi.text(head, 28, { color: TgKit.c(r.winner === 0 ? PusoyDosDefs.C.win : PusoyDosDefs.C.lose) });
        tt.setPosition(panel.x + panel.w / 2, panel.y + y);
        panel.node.addChild(tt, 2);
        y -= 40;
        var cName = panel.x + 40, cLeft = panel.x + 300, cDelta = panel.x + 420, cTot = panel.x + panel.w - 40;
        var hdr = function (x, s, ax) {
            var t = TonkUi.text(s, 12, { color: TgKit.c(PusoyDosDefs.C.ink2), ax: ax });
            t.setPosition(x, panel.y + y);
            panel.node.addChild(t, 2);
        };
        hdr(cName, 'PLAYER', 0); hdr(cLeft, 'CARDS LEFT', 1); hdr(cDelta, 'WIN/LOSE', 1); hdr(cTot, 'MATCH', 1);
        y -= 26;
        for (i = 0; i < n; i++) {
            var col = (i === r.winner) ? TgKit.c(PusoyDosDefs.C.gold) : TgKit.c(PusoyDosDefs.C.ink);
            var cell = function (x, s, ax, c) {
                var t = TonkUi.text(s, 16, { color: c, ax: ax });
                t.setPosition(x, panel.y + y);
                panel.node.addChild(t, 2);
            };
            cell(cName, this.names[i], 0, col);
            cell(cLeft, '' + r.left[i], 1, col);
            cell(cDelta, (r.delta[i] > 0 ? '+' : '') + r.delta[i], 1,
                 r.delta[i] > 0 ? TgKit.c(PusoyDosDefs.C.win) : (r.delta[i] < 0 ? TgKit.c(PusoyDosDefs.C.lose) : col));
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
                font: TonkUi.FONT, amount: r.delta[0], kind: 'pusoydos_x2',
                onDone: function () { self.refreshCoins(); }
            });
        }
    },

    _nextHandWithAd: function () {
        var self = this;
        if (this._tgBroke(this.unit * PusoyDosTable.BROKE_CARDS)) return;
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
        var gain = won ? TgKit.MATCH_REWARD.win : 0;   // 15/09: nhu bay game kia (cu la .second)
        if (gain) { CardProfile.addCoins(gain); this.refreshCoins(); }
        var foe = 1;
        for (i = 2; i < this.n; i++) if (this.net[i] > this.net[foe]) foe = i;
        var ask = CardProfile.noteResult('pusoydos', won,
                      CardProfile.margin(this.net[0], this.net[foe]));
        CardProfile.flush();
        var buttons = [];
        buttons.push({ label: 'PLAY AGAIN', skin: 'orange', cb: function () {
            if (self._tgBroke(self.unit * PusoyDosTable.BROKE_CARDS)) return;
            CardAds.onReplayTap(function () {
                if (ask) self._askEasier(); else self._replay();
            });
        } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () { self.scene.backToLobby(); } });
        this._matchOverPanel({
            names: this.names, chips: this.net.slice(), won: won, gain: gain,
            seat0LastOnTie: true,   // 02/10: hoa thi ghe 0 xep duoi, khop `_matchTop`
            sub: 'COINS WON OVER ' + PusoyDosDefs.HANDS_PER_MATCH + ' HANDS', buttons: buttons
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
                CardProfile.setBotLevel('pusoydos', self.levelIdx - 1);
                self.levelIdx--;
                self.level = CardBot.levelName(self.levelIdx);
            }
            self._replay();
        };
        this.confirmBox('TRY AN EASIER TABLE?', 'Bots will play softer (now ' + this.level + ')',
                        function () { go(true); }, function () { go(false); });
    }

})));

PusoyDosTable.SQUEEZE_Y  = 132;
PusoyDosTable.SEL_LIFT   = 12;   // 16/09: bang Tongits (anh chot dong bo tay bai)
PusoyDosTable.DROP_ABOVE = 70;
PusoyDosTable.FLY        = 0.22;
PusoyDosTable.SNAP       = 0.12;
PusoyDosTable.BEAT       = 0.9;    // 15/09 (anh chot): 0,35 -> 0,9, bot danh doc kip
PusoyDosTable.PEEK_SEC   = 3.0;
PusoyDosTable.SCORE_HOLD = 2.0;    // 28/09: diem +/- dung tren avatar bao lau truoc VICTORY/DEFEAT (cu 1,0)
PusoyDosTable.BROKE_CARDS = 5;     // vi < unit x 5 la khong du choi tiep
PusoyDosTable.FORFEIT_CARDS = 4;   // 20/09: bo cuoc giua van = thua unit x 4 (TgKit._tgHandRisk)
PusoyDosTable.Z_CARD  = 20;
PusoyDosTable.Z_LABEL = 60;

/**
 * Bang luat (anh chot 17/09, dot 3): BA trang, moi to hop mot HANG BAI THAT.
 *
 * Bo cuc moi trang: **vung DAU** chay het be ngang -> **hai COT** -> **vung CUOI**
 * cung chay het be ngang (`head` / `blocks` / `tail` cua `TgKit._tgRulesPages`).
 * Dot truoc de ca hai cot cung bat dau tu dinh, nen cum "nam la" dung NGANG HANG
 * voi muc 1 - doc ra tuong hai muc ngang cap; va chu don het len tren, duoi trong
 * hoac. Nay muc 1 + tieu de muc 2 nam o vung DAU, hai cot ben duoi deu la NOI DUNG
 * cua muc 2 nen khong con lan nhau.
 *
 * Nhan theo `unit` cua BAN DANG NGOI nen day la HAM, khong phai hang so.
 *
 * THU TU CHAT o day la thu tu THAT trong code (`PusoyDosDefs.SUIT_RANK`): club
 * thap nhat, roi spade, heart, cao nhat la diamond. Khong font nao trong res/fonts
 * co glyph chat (da soi cmap ca bon), nen "icon chat" la LA BAI THAT xep thanh hang.
 */
PusoyDosTable.rulesPages = function (unit) {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
    var u = unit | 0 || 10;
    var D = PusoyDosDefs;
    var dbl = D.RULES.doubleAt, tri = D.RULES.tripleAt;
    var pB = 4 * u, pC = 11 * u * 2, pD = 13 * u * 3;

    return [
        /* ---------------- trang 1: thu bac ------------------------------ */
        /* 21/09: tach khoi trang to hop - chung mot trang thi bang phai co chu
         * 4 lan van tran san (hang bai khong co theo chu duoc). */
        { title: 'CARD ORDER',
          head: [
            { h: '1. CARD ORDER' },
            { t: '2 > A > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3' },
            { t: 'A higher rank always beats a lower one - the 2 is the best card in the deck and the 3 the worst.' },
            { lab: 'SAME RANK?', cards: [C(1, 2), C(2, 2), C(3, 2), C(0, 2)],
              sep: '>', capt: ['DIAMOND', 'HEART', 'SPADE', 'CLUB'],
              note: 'then the SUIT decides' },
            { t: 'Two cards of the same rank: the suit decides - diamonds highest, then hearts, spades, and clubs lowest.' }
          ] },

        /* ---------------- trang 2: cac to hop --------------------------- */
        { title: 'COMBOS',
          head: [
            { h: '2. VALID COMBOS' }
          ],
          blocks: [
            [ { lab: 'SINGLE', cards: [C(2, 6)], note: 'one card' },
              { lab: 'PAIR', cards: [C(0, 8), C(1, 8)], note: 'two of a rank' },
              { lab: 'TRIPLE', cards: [C(3, 4), C(2, 4), C(1, 4)], note: 'three of a rank' },
              { gap: 6 },
              { t: 'You may also play FIVE cards - the hands on the right, weakest at the top. A stronger TYPE beats a weaker one; same type, the top card decides.' } ],

            [ { lab: 'STRAIGHT', cards: [C(0, 3), C(1, 4), C(2, 5), C(3, 6), C(1, 7)],
                note: 'five in a row' },
              { lab: 'FLUSH', cards: [C(2, 2), C(2, 5), C(2, 7), C(2, 9), C(2, 12)],
                note: 'five of one suit' },
              { lab: 'FULL HOUSE', cards: [C(0, 10), C(1, 10), C(2, 10), C(3, 3), C(1, 3)],
                note: 'a triple + a pair' },
              { lab: 'FOUR + 1', cards: [C(0, 11), C(1, 11), C(2, 11), C(3, 11), C(1, 1)],
                note: 'four of a rank + any' },
              { lab: 'STR. FLUSH', cards: [C(3, 5), C(3, 6), C(3, 7), C(3, 8), C(3, 9)],
                note: 'a straight, one suit' } ]
          ],
          } ,

        /* ---------------- trang 3: tien trinh + thang ------------------ */
        { title: 'PLAYING A HAND',
          head: [
            { h: '3. HOW A HAND RUNS' },
            { t: '13 cards each. Whoever holds the 3 of clubs leads, and must put it in the very first combo.' },
            { lab: 'MUST LEAD', cards: [C(0, 2)], note: 'opens every hand' },
            { gap: 6 }
          ],
          blocks: [
            [ { t: 'Answer with the SAME kind of combo, but higher - or PASS.' },
              { lab: 'ON TABLE', cards: [C(0, 8), C(1, 8)], note: 'a pair of 9s' },
              { lab: 'BEATS IT', cards: [C(2, 12), C(3, 12)], note: 'a pair of kings' } ],

            [ { t: 'Five cards are the exception: a stronger TYPE wins whatever the cards are.' },
              { lab: 'ON TABLE', cards: [C(0, 3), C(1, 4), C(2, 5), C(3, 6), C(1, 7)],
                note: 'a straight' },
              { lab: 'BEATS IT', cards: [C(2, 2), C(2, 5), C(2, 7), C(2, 9), C(2, 12)],
                note: 'any flush' } ]
          ],
          tail: [
            { gap: 4 },
            { t: 'When everyone else passes, whoever played last leads again with anything.' },
            { h: '4. WINNING' },
            { t: 'The hand ends the instant someone plays out their last card.' }
          ] },

        /* ---------------- trang 4 + 5: tien --------------------------- */
        /* Anh chot: ghi thang MUC CUOC chu khong noi "unit"; vi du can thang cot;
         * so tien thu ve in VANG; moi con so tien deu dinh icon xu. */
        { title: 'COINS',
          head: [
            { t: 'Someone goes out - everyone else pays for the cards still in their hand.' },
            { gap: 2 },
            { r: [ { x: 0, t: 'TABLE STAKE', gold: true },
                   { x: 130, t: '' + u, gold: true, coin: true } ] },
            { gap: 8 },
            { head: true,
              r: [ { x: 0, t: 'CARDS LEFT' },
                   { x: 190, t: 'EACH CARD COSTS' } ] },
            { ind: 14, r: [ { x: 0, t: '1 to ' + (dbl - 1) },
                   { x: 190, t: '1 x stake' },
                   { x: 320, t: '=' },
                   { x: 350, t: '' + u, coin: true } ] },
            { ind: 14, r: [ { x: 0, t: '' + dbl + ' to ' + (tri - 1) },
                   { x: 190, t: '2 x stake' },
                   { x: 320, t: '=' },
                   { x: 350, t: '' + (u * 2), coin: true } ] },
            { ind: 14, r: [ { x: 0, t: '' + tri + ' (never played)' },
                   { x: 190, t: '3 x stake' },
                   { x: 320, t: '=' },
                   { x: 350, t: '' + (u * 3), coin: true } ] },
            { gap: 10 },
            { t: 'A match is ' + D.HANDS_PER_MATCH + ' hands; most coins won over the match takes ' + TgKit.MATCH_REWARD.win +
                 ' coins. Out of coins? Daily support waits in the lobby.' }
          ] },

        /* 21/09: vi du tach sang trang rieng - chung trang COINS thi bang phai
         * co chu 4 lan. */
        { title: 'EXAMPLE',
          head: [
            { h: 'EXAMPLE - YOU GO OUT' },
            { t: 'Table stake ' + u + '. Three opponents are still holding cards when you play your last one:' },
            { gap: 4 },
            { head: true,
              r: [ { x: 0, t: 'PLAYER' },
                   { x: 130, t: 'CARDS LEFT' },
                   { x: 270, t: 'THEY PAY' } ] },
            { ind: 14, r: [ { x: 0, t: 'B' },
                   { x: 130, t: '4' },
                   { x: 270, t: '4 x ' + u },
                   { x: 400, t: '=' },
                   { x: 430, t: '' + pB, coin: true } ] },
            { ind: 14, r: [ { x: 0, t: 'C' },
                   { x: 130, t: '11' },
                   { x: 270, t: '11 x ' + (u * 2) },
                   { x: 400, t: '=' },
                   { x: 430, t: '' + pC, coin: true } ] },
            { ind: 14, r: [ { x: 0, t: 'D' },
                   { x: 130, t: '13' },
                   { x: 270, t: '13 x ' + (u * 3) },
                   { x: 400, t: '=' },
                   { x: 430, t: '' + pD, coin: true } ] },
            { gap: 6 },
            { r: [ { x: 0, t: 'YOU COLLECT', gold: true, size: 15 },
                   { x: 430, t: '' + (pB + pC + pD), gold: true, coin: true, size: 15 } ] }
          ] }
    ];
};

PusoyDosTable.RULES = [
    'Play out all 13 cards first. Singles, pairs, triples or five-card hands;',
    'beat the table with the same size or pass. 3 is lowest, 2 is highest;',
    'clubs < spades < hearts < diamonds. Losers pay per card left in hand.',
    'A match is ' + PusoyDosDefs.HANDS_PER_MATCH + ' hands; most coins won takes ' + TgKit.MATCH_REWARD.win + ' coins.'
];
