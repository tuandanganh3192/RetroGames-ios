/**
 * Spades - SpadesTable.js - BAN CHOI, vo Tongits Go (14/09, anh chot: Hearts /
 * Spades giong Tongits, phan chung nam o TgKit + TrickKit/TrickTable).
 *
 * File nay chi con phan RIENG cua Spades: vong CUOC (hoi Blind Nil truoc khi
 * lat bai, bang cuoc, may noi cuoc lan luot), doi 2 la voi dong doi sau Blind
 * Nil (GIVE), bang ten hai phe (US / THEM, tui bags), PEEK bai dong doi luc
 * cuoc, tong ket van hai cot, tong ket tran theo PHE, luu / nap giua tran.
 *
 * Tang nay KHONG BIET LUAT: hoi SpadesState (legalMoves / play / lastHand.rows).
 */

/**
 * 04/11 (reskin FAMILY REUNION): `SpadesReunion.table` (SpadesReunionTable.js + SpadesReunionShow.js) GHI DE ham cung
 * ten o day VA ham cung ten cua TrickTable / TgKit (hai lop do chi tron vao cho con trong); ban goc cua file nay giu
 * lai duoi ten `_pt<ten>` (vd `_pt_seatInfo`), ban goc TrickTable / TgKit goi qua `TrickTable.table.<ten>.call(this)`
 * / `TgKit.table.<ten>.call(this)`.
 */
var SpadesTable = CardTable.extend(TgKit.mix(TrickTable.mix((function (o) {
    var mix = (typeof SpadesReunion !== 'undefined' && SpadesReunion.table) ? SpadesReunion.table : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_pt' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    ctor: function (scene, levelIdx, resume) {
        this._super({
            portrait: false,
            title: 'SPADES',
            font: SpadesDefs.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });
        this._tgSkin();
        this.rulesText = SpadesTable.RULES;
        this.rulesPages = SpadesTable.RULES_PAGES;
        // Ghe 1 ben PHAI, ghe 2 (dong doi) TREN, ghe 3 TRAI.
        this._ttSetup({ spots: ['R', 'T', 'L'] });
        this.unit = TgKit.pref('spades', 'unit', SpadesDefs.UNIT_CHOICES, SpadesDefs.UNIT_DEFAULT);   // coin / điểm

        this.scene = scene;
        this.levelIdx = (levelIdx === undefined) ? CardProfile.autoLevel('spades') : levelIdx;
        this.state = null;
        this.bots = [null, null, null, null];
        this.hintBot = null;
        this.blindWanted = false;
        this.peekLeft = 1;
        this.coinRound = 0;

        this._build();
        this._tgInit(SpadesDefs, 'spades');
        this._newMatch(!!resume);
    },

    /* ===================================================================== *
     * 1. NUT + THONG TIN (hook cua TrickTable)
     * ===================================================================== */

    _ttButtons: function () {
        var self = this;
        this._btnOrder = ['give', 'play', 'hint'];
        return {
            give: TgKit.button(this, 'GIVE', 124, 42, function () { self._onGive(); }, null, { skin: 'purple' }),
            play: TgKit.button(this, 'PLAY', 124, 42, function () { self._onPlay(); }, null, { skin: 'green' }),
            hint: TgKit.button(this, 'HINT', 124, 42, function () { self._onHint(); }, null, { skin: 'yellow' })
        };
    },

    _syncButtons: function () {
        var st = this.state, b = this._btns;
        if (!st) return;
        b.give.setEnabled(this.mode === 'GIVE' && !this.busy && this.sel.length === 2);
        b.play.setEnabled(this.mode === 'PLAY' && !this.busy && st.turn === 0 && this.sel.length === 1 &&
                          st.isLegal(0, this.sel[0]));
        b.hint.setEnabled(!this.busy && (this.mode === 'GIVE' || (this.mode === 'PLAY' && st.turn === 0)));
        // PEEK chi luc cuoc (nut trong bang cuoc); nut ngoai ban chi la lo giai thich.
        b.peek.setEnabled(this.peekLeft > 0 && this.mode === 'BID');
        b.peek.setAd(CardProfile.booster('hint') <= 0);
        if (this._syncPeekBtn) this._syncPeekBtn();
    },

    _legalNow: function () {
        var st = this.state;
        if (this.mode === 'PLAY' && st && st.phase === 'PLAY' && st.turn === 0) return st.legalMoves(0);
        return null;
    },

    _whyIllegal: function () {
        if (this.state.trick.length > 0) return 'MUST FOLLOW SUIT';
        return 'SPADES NOT BROKEN YET';
    },

    _dealerSeat: function () { return this.state ? this.state.dealer : -1; },

    // 19/09 (anh: "slot diem o goc avatar dang thua (cho bid x won y) thi
    // biet y la gi roi, ko can hien them cho khac"). Bo `_seatCount` - huy hieu
    // tron o goc avatar dem dung con so `tricksWon` ma dong ngay duoi avatar da
    // ghi ro bang chu. `_noSeatCount` bao TrickTable dung dung no ngay tu luc
    // dung ghe, chu khong phai dung roi giau di.
    _noSeatCount: true,

    // 19/09: bang tong ket cua Spades doc lau hon bay game kia (hai cot cham
    // diem, toi 5 dong moi cot) - 5 giay -> 7.
    _resultAutoSec: 7,

    /**
     * Duoi ten ghe: cuoc / vong da an.
     *
     * 19/09 (anh: "khi 4 la bai bay ve avatar thi moi update phan bid x won y,
     * co action nhun len khi thay doi"). So vong an doc tu `_wonShown` chu
     * KHONG doc thang `state.tricksWon`: state cong ngay luc la thu tu roi
     * xuong ban, con `_syncSeats` thi chay sau moi la - nen con so nhay len
     * truoc khi bon la kip bay ve avatar, tuc nguoi choi thay ket qua truoc khi
     * thay ly do. `_afterTrick` (chay dung luc bon la cham avatar) moi chep
     * `tricksWon` sang day.
     */
    _seatInfo: function (s) {
        var st = this.state, b = st.bids[s];
        var w = this._wonShown ? (this._wonShown[s] | 0) : st.tricksWon[s];
        if (b < 0) return (s === 2) ? 'PARTNER' : '- -';
        if (b === 0) return (st.blindNil[s] ? 'BLIND NIL' : 'NIL') + '  WON ' + w;
        return 'BID ' + b + '  WON ' + w;
    },

    /** Bon la vua cham avatar: gio moi cong so vong an, kem cai nhun len. */
    _afterTrick: function (res) {
        var st = this.state, s, hit = [];
        if (!this._wonShown) this._wonShown = [0, 0, 0, 0];
        for (s = 0; s < 4; s++) {
            if (this._wonShown[s] === st.tricksWon[s]) continue;
            this._wonShown[s] = st.tricksWon[s];
            hit.push(s);
        }
        // Ghi chu MOI roi moi nhun: `_syncSeats` goi `setInfo`, ma `setInfo` dat
        // lai vi tri nhan - nhun truoc thi cai dat lai do cat ngang.
        this._syncSeats();
        for (s = 0; s < hit.length; s++) this._bumpInfo(hit[s]);
        if (res.handDone) this._handEnd(); else this._stepTurn();
    },

    /** Nhun len roi ha xuong - dong chu duoi avatar ghe `s`. */
    _bumpInfo: function (s) {
        var lb = this._seat[s] && this._seat[s].chip;
        if (!lb) return;
        lb.stopAllActions();
        lb.setScale(1);
        // 20/09 (anh: "text bid x won y action zoom tu giua, hien dang thay
        // action zoom day len cao"). Bo hoan toan doan nhac len 6 diem - nhan
        // neo 0.5/0.5 nen chi rieng `scaleTo` da la phong tu TAM ra roi; them
        // moveTo vao thi no thanh ra vua phong vua truot, doc ra la chu bi day
        // len chu khong phai chu duoc nhan manh.
        lb.runAction(cc.sequence(
            cc.scaleTo(0.11, 1.18).easing(cc.easeSineOut()),
            cc.scaleTo(0.14, 1).easing(cc.easeSineIn())));
    },

    _syncSeats: function () {
        TrickTable.table._syncSeats.call(this);
        var st = this.state;
        for (var s = 0; s < 4; s++) {
            var sv = this._seat[s], b = st.bids[s];
            // Nil vo thi to do ngay, khong doi bang tong ket.
            // Cung nhip voi dong chu: `_wonShown` chu khong phai `tricksWon`,
            // de mau do "nil vo" khong bao truoc khi bon la kip bay ve avatar.
            var wSh = this._wonShown ? (this._wonShown[s] | 0) : st.tricksWon[s];
            sv.chip.setColor((b === 0 && wSh > 0) ? cc.color(244, 132, 132) :
                             (b === 0) ? cc.color(212, 168, 255) : TgKit.c(TgKit.GOLD));
            if (s > 0) sv.setName(this.names[s], TgKit.seatColor((s & 1) ? 1 : 0));
        }
    },

    /** 16/09: bang thong tin goc trai (xem TgKit._tgInfoCard). */
    _infoRows: function () {
        var st = this.state;
        var bag = function (t) { return st.teamBags[t] + '/' + SpadesState.BAG_LIMIT; };
        // Bao qua nguong thi so bag doi mau cam (nhu ba dong chu cu).
        var bcol = function (t) {
            return st.teamBags[t] >= SpadesDefs.BAG_WARN ? cc.color(255, 176, 110) : TgKit.c(TgKit.INK2);
        };
        // 19/09 (anh: "bo trick (user tu dem qua so bai con tren tay)"). Hang
        // TRICK n/13 bi bo: so vong da danh luon bang 13 tru so la con tren tay
        // minh, ma tay bai thi nam ngay truoc mat. `rule` = vach mo ngan hai
        // phe, de cap US/BAGS va THEM/BAGS doc ra thanh HAI KHOI chu khong phai
        // bon dong roi.
        // 20/09 (anh: "trong game chua co cho the hien thang khi dat bao nhieu
        // diem"). Moc thang tran chi nam trong bang LUAT CHOI, ma bang do khong
        // ai mo giua van - trong khi hai con so US/THEM ngay duoi no vo nghia
        // neu khong biet dich o dau. Mot hang, dat tren cung.
        return [
            // 09/11 vong 6 (anh: "Cau first to 500 nghe hoi kho hieu, dung tu khac dc ko"): FIRST TO 500 -> WIN AT 500 PTS
            { k: 'WIN AT', v: st.target + ' PTS' },
            { k: 'HAND',  v: st.handNo },
            { k: 'US',    v: st.teamScore[0], col: TgKit.seatColor(0), rule: true },
            { k: 'BAGS',  v: bag(0), col: bcol(0) },
            { k: 'THEM',  v: st.teamScore[1], col: TgKit.seatColor(1), rule: true },
            { k: 'BAGS',  v: bag(1), col: bcol(1) }
        ];
    },

    _infoLines: function () {
        var st = this.state;
        var bag = function (t) { return 'BAGS ' + st.teamBags[t] + '/' + SpadesState.BAG_LIMIT; };
        return ['HAND ' + st.handNo,
                'US ' + st.teamScore[0] + '  -  ' + bag(0),
                'THEM ' + st.teamScore[1] + '  -  ' + bag(1)];
    },

    _turnText: function () {
        var st = this.state;
        // 20/09 (anh: "bai chua chia da thay hien bot is bidding, ko hop li").
        // `state.phase` da la 'BID' ngay tu luc `newHand()`, tu rat lau truoc
        // khi la bai ve den tay - nen dong giua ban bao cuoc trong khi chong
        // bai con dang bay. `_dealing` (TrickTable._openHand bat/tat) moi la
        // cai biet ban da san sang chua. Hearts da lam dung tu 18/09, Spades bi
        // sot.
        if (this._dealing) return { name: '', rest: this._dealShow ? 'DEALING...' : '' };
        if (st.phase === 'BID') {
            if (st.turn === 0) return { name: '', rest: 'YOUR BID' };
            return { name: this.names[st.turn], rest: ' IS BIDDING...', col: TgKit.seatColor((st.turn & 1) ? 1 : 0) };
        }
        if (this.mode === 'GIVE') return { name: '', rest: 'PICK 2 CARDS FOR ' + this.names[2] + '  ' + this.sel.length + '/2' };
        if (st.phase !== 'PLAY') return { name: '', rest: '' };
        if (st.turn !== 0) return { name: this.names[st.turn], rest: ' IS THINKING...', col: TgKit.seatColor((st.turn & 1) ? 1 : 0) };
        var bid = st._allBid() ? 'BID ' + st.teamBid(0) + ' - ' + st.teamBid(1) + '  -  ' : '';
        if (st.trick.length === 0) return { name: '', rest: bid + 'YOUR LEAD' };
        return { name: '', rest: bid + 'FOLLOW ' + SpadesTable.SUIT_NAME[(st.trick[0].card / 13) | 0] };
    },

    _syncInfo: function () {
        this.refreshCoins();
        // 16/09: ba dong chu tran doi thanh BANG THONG TIN (xem TgKit._tgInfoCard).
        var card = this._tgInfoCard(this._infoX, this._infoTop, this._infoW, this._infoRows(), this._infoBot);
        this._lb.hand.setVisible(false);
        this._lb.a.setVisible(false);
        this._lb.b.setVisible(false);
        this._tgHandLbl = card.v[0];
        var t = this._turnText();
        this._setTurnLine(t.name, t.rest, t.col);
    },

    /* ===================================================================== *
     * 2. TRAN / VAN
     * ===================================================================== */

    _newMatch: function (resume) {
        // 16/09 (anh chot): khong con CONTINUE - `resume` luon la false, van moi
        // la con duong DUY NHAT vao ban. Giu tham so de chu ky ham khong doi
        // (CardLobby van goi play(resume)), nhung khong nap ban luu nua.
        var self = this, st = null, s;
        if (false) {
            var d = SpadesTable.loadSave();
            if (d) {
                st = new SpadesState({});
                if (!st.restore(d)) st = null;
                else this.lastAdMs = d.adMs || 0;
            }
        }
        var fresh = !st;
        if (!st) {
            this._tgRigHook(this._tgDealMap());
            st = new SpadesState({
                seed: (Date.now() & 0x7fffffff) | 1,
                target: SpadesDefs.MATCH_TARGET,
                allowBlindNil: SpadesDefs.ALLOW_BLIND_NIL
            });
        }
        this.state = st;
        for (s = 1; s < 4; s++) {
            // protectPartner BAT ca ba: ghe 1 va 3 la dong doi CUA NHAU.
            this.bots[s] = new SpadesBot(s, this.levelIdx, { seed: st.seed, protectPartner: true, strictNil: (this.levelIdx < 2) });
        }
        this.hintBot = new SpadesBot(0, 1, { seed: st.seed ^ 0x5eed, protectPartner: true });
        this.peekLeft = 1;
        this.coinRound = 0;
        this.blindWanted = false;
        // 06/11 (S8 treo): co bang ket van con bat tu tran truoc thi `_handEnd` van dau tran moi thoat ngay -> ban dung mai
        this._resultOpen = false;
        // 20/09: xem ghi chu cung cho o Hearts - don ban da thanh hop dong
        // chung trong `TgKit._tgMatchmake` (goi `_tgWipeBoard`).
        this._syncSeats();
        this._tgJoinSeats(4, st.seed, function () {
            var dealt = fresh || (st.phase === 'BID') ||
                        (st.phase === 'PLAY' && st.trickNo === 0 && st.trick.length === 0);
            self._openHand(dealt, function () { self._resumePhase(); });
        });
    },

    /** Tay UP luc dung neu van nay duoc quyen Blind Nil va chua ai cuoc. */
    _openHand: function (fresh, cb) {
        var st = this.state;
        // Chot lai so vong an DANG HIEN theo state: van moi thi ca bon ve 0, con
        // mo lai ban luu giua van thi lay dung so da an. Tu day tro di chi
        // `_afterTrick` moi duoc doi no (xem `_seatInfo`).
        this._wonShown = st.tricksWon.slice();
        this.hideHand = (st.phase === 'BID' && st.bidsSoFar() === 0 && st.canBlindNil(0));
        TrickTable.table._openHand.call(this, fresh, cb);
    },

    _resumePhase: function () {
        var ph = this.state.phase;
        if (ph === 'BID') {
            if (this.hideHand) this._offerBlindNil(); else this._stepBid();
            return;
        }
        if (ph === 'PLAY') { this._stepTurn(); return; }
        if (ph === 'HAND_END') { this._handEnd(); return; }
        this._matchEnd();
    },

    _newHand: function () {
        var self = this;
        this._tgRigHook(this._tgDealMap());
        this.state.newHand();
        this.peekLeft = 1;
        this.coinRound = 0;
        this.blindWanted = false;
        this._save();
        this._openHand(true, function () { self._resumePhase(); });
    },

    /* ===================================================================== *
     * 3. VONG CUOC
     * ===================================================================== */

    /** Hoi Blind Nil TRUOC khi lat bai - cho duy nhat nguoi choi thay tay minh up. */
    _offerBlindNil: function () {
        var self = this;
        this.mode = 'WAIT';
        this.busy = true;
        this._syncButtons();
        if (this._waitShop(this._offerBlindNil)) return;
        this.confirmBox('BLIND NIL?', 'Bid 0 tricks without looking\n+' + SpadesState.BLIND_BONUS +
                        ' if you take none, -' + SpadesState.BLIND_BONUS + ' if you do',
                        function () { self.blindWanted = true; self._toast('BLIND NIL DECLARED'); self._revealHand(); },
                        function () { self.blindWanted = false; self._revealHand(); });
    },

    _revealHand: function () {
        var self = this;
        this.hideHand = false;
        this._syncHand(0);       // _put lat tung la (flip)
        this.scheduleOnce(function () { self._stepBid(); }, 0.35);
    },

    /**
     * 02/10 (anh chot G): tu do (CardShop) dang mo thi CHO no dong roi moi hien
     * bang cuoc / hop BLIND NIL. Truoc day mo SHOP luc chu START! con hien, chia
     * xong bang YOUR BID de len tren SHOP (cung z Z_POPUP, bang vao sau). Luc cho
     * ban o the WAIT (nut tat) - `_resumePhase` vao thang `_stepBid` nen khong co
     * san. Tra true khi da hen goi lai `fn`.
     */
    _waitShop: function (fn) {
        if (typeof CardShop === 'undefined' || !CardShop.isOpen()) return false;
        var self = this;
        this.mode = 'WAIT';
        this.busy = true;
        this._syncButtons();
        this.scheduleOnce(function () { if (self.state) fn.call(self); }, 0.25);
        return true;
    },

    /** Mot buoc vong cuoc: may noi cach nhau BID_BEAT giay, den minh thi mo bang. */
    _stepBid: function () {
        var self = this, st = this.state;
        if (st.phase !== 'BID') { this._afterBids(); return; }
        this._syncSeats();
        this._syncInfo();
        var s = st.turn;
        if (s === 0) {
            if (this.blindWanted) {
                st.placeBid(0, 0, true);
                this._save();
                this._stepBid();
                return;
            }
            if (this._waitShop(this._stepBid)) return;
            this.mode = 'BID';
            this.busy = false;
            this._syncButtons();
            SpadesBidPanel.open(this, function (bid) {
                self.mode = 'WAIT';
                self.busy = true;
                st.placeBid(0, bid, false);
                self._save();
                self._stepBid();
            });
            return;
        }
        this.mode = 'WAIT';
        this.busy = true;
        this._syncButtons();
        this._emoThink();
        this.scheduleOnce(function () {
            if (!self.state || self.state.phase !== 'BID') return;
            var r = self.bots[s].bid(self.state);
            self.state.placeBid(s, r.bid, r.blind);
            if (r.bid === 0) self._emoBot(s, 'wow', 0.6);
            self._seat[s].setInfo(self._seatInfo(s));
            self._tgPopIn(self._seat[s].chip);
            self._save();
            self._stepBid();
        }, SpadesDefs.BID_BEAT);
    },

    /** Cuoc xong. Blind Nil thi doi 2 la voi dong doi truoc khi dan la dau. */
    _afterBids: function () {
        this._syncAll(0);
        if (this.state.blindNil[0]) { this._startGive(); return; }
        this._botBlindSwap();
        this._stepTurn();
    },

    /** May cung Blind Nil duoc: cu doi bai la MOT PHAN CUA LUAT, khong hoat canh. */
    _botBlindSwap: function () {
        var st = this.state, s, p;
        for (s = 1; s < 4; s++) {
            if (!st.blindNil[s]) continue;
            p = SpadesState.partnerOf(s);
            st.blindSwap(s, SpadesAI.blindGive(st.hands[s]), SpadesAI.blindReturn(st.hands[p]));
        }
    },

    _startGive: function () {
        this.mode = 'GIVE';
        this.busy = false;
        this.sel = [];
        this._syncAll(0);
        this._clkKey = 'GIVE' + this.state.handNo;
        this._clockStart(0, (this.tgDefs.USER_SEC || 15) + 10);
    },

    _onGive: function () {
        if (this.mode !== 'GIVE' || this.busy) return;
        if (this.sel.length !== 2) { this._toast('PICK 2 CARDS TO GIVE'); return; }
        this._finishGive(this.sel.slice());
    },

    _finishGive: function (cards) {
        var self = this, st = this.state;
        var p = SpadesState.partnerOf(0);
        // Dong doi tra lai 2 la NHO NHAT (blindReturn, KHONG phai blindGive - #576).
        var back = SpadesAI.blindReturn(st.hands[p]);
        this.mode = 'WAIT';
        this.busy = true;
        this._clockStop();
        this.sel = [];
        this._syncButtons();
        this._flyToSeat(cards, p, 0.4, function () {
            if (!self.getParent()) return;
            if (!st.blindSwap(0, cards, back)) cc.log('SPADES: blindSwap that bai, bo qua');
            else self.glow = back.slice();
            self._botBlindSwap();
            self._syncAll(TgKit.SNAP);
            self._save();
            self._toast(self.names[p] + ' GAVE YOU 2 LOW CARDS');
            self.scheduleOnce(function () { self.glow = []; if (self.state) self._syncHand(0); }, 2.6);
            self.scheduleOnce(function () { self._stepTurn(); }, 0.6);
        });
    },

    _onTapCard: function (card) {
        if (this.busy) return;
        if (this.mode === 'GIVE') {
            var k = this.sel.indexOf(card);
            if (k >= 0) this.sel.splice(k, 1);
            else if (this.sel.length < 2) this.sel.push(card);
            else { this._toast('TAP A LIFTED CARD TO SWAP IT'); return; }
            this._syncHand(TgKit.SNAP);
            this._syncInfo();
            this._syncButtons();
            return;
        }
        this._tapPlay(card);
    },

    _onHint: function () {
        if (this.busy || !this.state) return;
        if (this.mode === 'GIVE') {
            this.sel = SpadesAI.blindGive(this.state.hands[0]).slice();
            this._syncHand(TgKit.SNAP);
            this._syncInfo();
            this._syncButtons();
            return;
        }
        if (this.mode === 'PLAY' && this.state.turn === 0) {
            this.sel = [this.hintBot.pick(this.state)];
            this._syncHand(TgKit.SNAP);
            this._syncButtons();
        }
    },

    _onTimeUp: function () {
        if (!this.state) return;
        if (this.mode === 'GIVE') { this._toast('TIME UP'); this._finishGive(SpadesAI.blindGive(this.state.hands[0]).slice()); return; }
        if (this.mode === 'PLAY' && this.state.turn === 0) { this._toast('TIME UP'); this._tryPlay(this.hintBot.pick(this.state)); }
    },

    _trickTaken: function (res) {
        var st = this.state, w = res.winner;
        // Nil vua vo -> nguoi do than, doi thu cua no cuoi.
        if (st.bids[w] === 0 && st.tricksWon[w] === 1) {
            this._emoBot(w, 'lose', 0.8);
            for (var s = 1; s < 4; s++) if ((s & 1) !== (w & 1)) this._emoBot(s, 'win', 0.4);
        }
    },

    /* ===================================================================== *
     * 4. PEEK bai dong doi (luc cuoc)
     * ===================================================================== */

    _onPeek: function () {
        var self = this;
        if (this.peekLeft <= 0 || this.mode !== 'BID') return;
        if (CardProfile.useBooster('hint')) { this._doPeek(); return; }
        CardAds.reward('spades_peek', function (ok) {
            if (ok) self._doPeek();
            else self._toast('NO VIDEO RIGHT NOW');
        });
    },

    _doPeek: function () {
        var self = this;
        this.peekLeft = 0;
        this._syncButtons();
        this._peekPanel(this.names[2] + ' HOLDS', this.state.hands[SpadesState.partnerOf(0)], SpadesDefs.PEEK_SEC,
                        function () { if (self.state) self._syncButtons(); });
    },

    /* ===================================================================== *
     * 5. TONG KET VAN / TRAN
     * ===================================================================== */

    _rowText: function (r) {
        if (r.k === 'made') return 'MADE ' + r.bid + ' (TOOK ' + r.won + ')';
        if (r.k === 'set') return 'SET! BID ' + r.bid + ', TOOK ' + r.won;
        if (r.k === 'bag') return 'BAGS +' + r.v;
        if (r.k === 'nil') return (r.blind ? 'BLIND NIL' : 'NIL') + ' MADE (' + this.names[r.seat] + ')';
        if (r.k === 'nilFail') return (r.blind ? 'BLIND NIL' : 'NIL') + ' FAILED (' + this.names[r.seat] + ')';
        if (r.k === 'bagPenalty') return '10 BAGS PENALTY';
        return r.k;
    },

    /** 15/09: mỗi ván (điểm US − điểm THEM) × đơn vị, cộng thẳng vào ví. Trả delta. */
    _awardCoins: function () {
        var det = this.state.lastHand;
        if (!det) return 0;
        var delta = (det.delta[0] - det.delta[1]) * this.unit;
        this._tgCoinDelta(delta);
        this.coinRound = delta;
        return delta;
    },

    _handEnd: function () {
        var self = this, st = this.state, det = st.lastHand, s;
        if (this._resultOpen) return;
        // Ban luu khong giu chi tiet cham diem: khong co thi qua van moi (diem da cong).
        if (!det) { if (st.phase === 'MATCH_END') this._matchEnd(); else this._newHand(); return; }
        this._resultOpen = true;
        this.mode = 'WAIT';
        this.busy = true;
        this._clockStop();
        this._syncAll(0);
        var coins = this._awardCoins();
        this._save();
        var won = det.delta[0] >= det.delta[1];
        for (s = 1; s < 4; s++) this._emoBot(s, (det.delta[s & 1] >= det.delta[1 - (s & 1)]) ? 'win' : 'lose');
        for (s = 0; s < 4; s++) {
            var d = det.delta[s & 1];
            this._seat[s].showPts((d >= 0 ? '+' : '') + d, d >= 0 ? cc.color(255, 225, 80) : cc.color(255, 140, 140));
            this._seat[s].pts.setScale(0.7);
        }
        this.scheduleOnce(function () {
            self._endFx(won, function () {
                for (var k = 0; k < 4; k++) self._seat[k].hidePts();
                self._resultPanel(det, coins);
            });
        }, 0.8);
    },

    _resultPanel: function (det, coins) {
        var self = this, st = this.state, i, j;
        var rowsOf = [det.rows[0], det.rows[1]];
        var nRow = Math.max(1, Math.min(5, Math.max(rowsOf[0].length, rowsOf[1].length)));
        var ph = 46 + 34 + 30 + (nRow - 1) * 22 + 34 + 26 + (coins > 0 ? 86 : (coins < 0 ? 30 : 0)) + 84;
        var panel = TgKit.panel(this, 600, Math.min(this.H - 12, ph));
        var y = panel.h - 40;
        var tt = TonkUi.text('HAND ' + st.handNo + (st.phase === 'MATCH_END' ? '  -  MATCH OVER' : ''), 26,
                             { color: TgKit.c(TgKit.GOLD) });
        tt.setPosition(panel.x + panel.w / 2, panel.y + y);
        panel.node.addChild(tt, 2);
        y -= 38;
        var col = [panel.x + panel.w * 0.27, panel.x + panel.w * 0.73];
        var head = ['US  -  YOU & ' + this.names[2], 'THEM  -  ' + this.names[1] + ' & ' + this.names[3]];
        var t;
        for (i = 0; i < 2; i++) {
            t = TonkUi.text(head[i], 15, { color: TgKit.seatColor(i), font: TonkUi.FONT });
            t.setPosition(col[i], panel.y + y);
            panel.node.addChild(t, 2);
            var rows = rowsOf[i];
            for (j = 0; j < rows.length && j < 5; j++) {
                t = TonkUi.text(this._rowText(rows[j]), 13, {
                    color: rows[j].v >= 0 ? TgKit.c(TgKit.INK) : cc.color(244, 132, 132), font: TonkUi.FONT });
                t.setPosition(col[i], panel.y + y - 30 - j * 22);
                panel.node.addChild(t, 2);
            }
            var d = det.delta[i];
            t = TonkUi.text((d >= 0 ? '+' : '') + d, 24, { color: d >= 0 ? cc.color(120, 240, 160) : cc.color(244, 132, 132) });
            t.setPosition(col[i], panel.y + y - 30 - (nRow - 1) * 22 - 34);
            panel.node.addChild(t, 2);
            t = TonkUi.text('TOTAL ' + st.teamScore[i] + '   BAGS ' + st.teamBags[i], 14, { color: TgKit.c(TgKit.INK2), font: TonkUi.FONT });
            t.setPosition(col[i], panel.y + y - 30 - (nRow - 1) * 22 - 34 - 26);
            panel.node.addChild(t, 2);
        }
        y -= 30 + (nRow - 1) * 22 + 34 + 26 + 24;
        var goNext = function () {
            panel.node.removeFromParent(true);
            self._resultOpen = false;
            if (st.phase === 'MATCH_END') { self._matchEnd(); return; }
            self._tgNextHand(function () { self._newHand(); });
        };
        var label = (st.phase === 'MATCH_END') ? 'RESULTS' : 'NEXT HAND';
        var btn = TgKit.button(this, label, 190, 48, goNext, panel.node, { skin: 'orange' });
        btn.setPosition(panel.x + panel.w / 2, panel.y + 54);
        this._countdownButton(panel.node, btn, label, goNext);
        if (coins > 0) {
            TgKit.panelText(panel, '+' + coins + ' COINS', 16, y, TgKit.c(TgKit.GOLD), TonkUi.FONT_TITLE);
            self._tgDoubleUp(panel.node, {
                x: panel.x + panel.w / 2, y: panel.y + 108, w: 200, h: 42, z: 2,
                font: TonkUi.FONT, amount: coins, kind: 'spades_x2',
                onDone: function () { self.refreshCoins(); }
            });
        } else if (coins < 0) {
            TgKit.panelText(panel, coins + ' COINS', 16, y, cc.color(244, 132, 132), TonkUi.FONT_TITLE);
        }
    },

    _matchEnd: function () {
        var self = this, st = this.state;
        this.mode = 'WAIT';
        this.busy = true;
        this._clockStop();
        var won = (st.winnerTeam === 0);
        SpadesTable.clearSave();
        var stats = CardProfile.stats('spades');
        stats.played = (stats.played | 0) + 1;
        if (won) stats.won = (stats.won | 0) + 1;
        if (st.teamScore[0] > (stats.bestScore | 0)) stats.bestScore = st.teamScore[0];
        CardProfile.touch();
        var bonus = 0;
        if (won) { bonus = TgKit.MATCH_REWARD.win; CardProfile.addCoins(bonus); this.refreshCoins(); }
        var ask = CardProfile.noteResult('spades', won,
                      CardProfile.margin(st.teamScore[0], st.teamScore[1]));
        CardProfile.flush();
        var buttons = [];
        buttons.push({ label: 'NEW MATCH', skin: 'orange', cb: function () {
            CardAds.onReplayTap(function () { if (ask) self._askEasier(); else self._newMatch(false); });
        } });
        buttons.push({ label: 'LOBBY', skin: 'blue', cb: function () { self.scene.backToLobby(); } });
        this._matchOverPanel({
            names: ['YOU & ' + this.names[2], this.names[1] + ' & ' + this.names[3]],
            chips: st.teamScore.slice(), won: won, gain: bonus,
            noCoin: true, fmt: function (v) { return v + ' PTS'; },
            // 02/10 #H: hoa chi ket tran khi HAI doi cung cham day -200, va luc do
            // doi minh thua (`_checkMatchEnd`) - bang phai xep doi minh duoi.
            seat0LastOnTie: true,
            avKeys: ['avatar_me', this.avKeys[1]],
            sub: st.handNo + ' HANDS  -  ' + CardBot.levelName(this.levelIdx),
            buttons: buttons
        });
    },

    _askEasier: function () {
        var self = this;
        if (this.levelIdx <= 0) { this._newMatch(false); return; }
        var go = function (down) {
            if (down) { CardProfile.setBotLevel('spades', self.levelIdx - 1); self.levelIdx--; }
            self._newMatch(false);
        };
        this.confirmBox('TRY AN EASIER TABLE?', 'Bots will play softer (now ' + CardBot.levelName(this.levelIdx) + ')',
                        function () { go(true); }, function () { go(false); });
    },

    /* ===================================================================== *
     * 6. LUU / ROI BAN
     * ===================================================================== */

    canLeaveFreely: function () { return !this.state || this.state.phase === 'MATCH_END'; },

    askLeave: function () {
        if (this._leaving) return;
        var self = this;
        if (typeof CardShop !== 'undefined' && CardShop.isOpen()) { CardShop.back(); return; }   // 02/10 (#F)
        if (this.canLeaveFreely()) { this.doLeave(); return; }
        this.confirmBox('LEAVE MATCH?', this.leaveWarning(), function () { SpadesTable.clearSave(); self.doLeave(); }, null, this.leaveWarnCol());
    },

    /**
     * Bo TRAN giua chung (khong phai mot van): Spades tinh tien theo TRAN
     * nen gia cung phai theo tran - nang hon mot van, nhe hon ca tran.
     */
    _tgHandRisk: function () { return (this.unit | 0) * SpadesDefs.FORFEIT_PTS; },

    /**
     * 16/09: khong con ban luu. Giu ham (nhieu cho trong ban goi no sau moi nuoc)
     * nhung chi don rac cua ban cu, khong ghi gi them.
     */
    _save: function () {
        SpadesTable.clearSave();
        if (true) return;
        if (!this.state) return;
        if (this.state.phase === 'MATCH_END') { SpadesTable.clearSave(); return; }
        var d = this.state.serialize();
        d.lv = this.levelIdx;
        d.adMs = this.lastAdMs;
        try { cc.sys.localStorage.setItem(SpadesTable.SAVE_KEY, JSON.stringify(d)); }
        catch (e) { cc.log('SPADES: ghi ban luu that bai: ' + e); }
    }

}))));

SpadesTable.SUIT_NAME = ['CLUBS', 'DIAMONDS', 'HEARTS', 'SPADES'];

/* == luu / nap - dung ca o sanh de biet co hien nut CONTINUE ================ */

SpadesTable.SAVE_KEY = 'spades_match';

SpadesTable.loadSave = function () {
    var raw = null;
    try { raw = cc.sys.localStorage.getItem(SpadesTable.SAVE_KEY); } catch (e) { raw = null; }
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
};

SpadesTable.clearSave = function () {
    try { cc.sys.localStorage.removeItem(SpadesTable.SAVE_KEY); } catch (e) { }
};

/** 16/09: KHONG con ai goi (sanh da bo CONTINUE). Giu de doc lich su. */
SpadesTable.hasSave = function () {
    var d = SpadesTable.loadSave();
    if (!d) return false;
    var st = new SpadesState({});
    return st.restore(d);
};

/* == luat co hinh ============================================================= */

(function () {
    var C = TgKit.card;   // C(suit 0=club 1=diamond 2=heart 3=spade, rank 0=A..12=K)
SpadesTable.RULES_PAGES = [
        { title: 'TEAMS & TRICKS',
          head: [
            { h: '1. TEAMS AND BIDS' },
            { t: 'Two teams of two: you and the player across from you against the other two. Each hand every player bids how many of the 13 tricks they will take. The first team to reach ' +
                 SpadesDefs.MATCH_TARGET + ' points wins the match.' },
            { lab: 'TRUMPS', cards: [C(3, 0), C(3, 12), C(3, 11)],
              note: 'spades beat every other suit, always' }
          ],
          tail: [
            { h: '2. TRICKS' },
            // 20/09 (anh: "phan text trai phai ghi tong quat, phan la bai la vi
            // du. 4 la co dau > de so sanh chu ko phai dung sat nhau").
            // Ghi chu cu ke ten dung mot la trong dung mot vi du ('king of
            // diamonds') nen doc ra thanh mot cai LUAT sai - anh hoi lai ngay
            // la bai manh nhat co phai la la cao nhat cua chat dan dau khong.
            // Nay ghi chu la LUAT, bon la chi la vi du; va bon la xep theo thu
            // tu MANH DAN, xen dau '>' (co san `b.sep` tu 17/09) de doc ra la
            // mot phep so sanh chu khong phai bon la roi rac.
            { lab: 'NO SPADE', cards: [C(1, 12), C(1, 8), C(1, 6), C(1, 2)],
              sep: '>', note: 'highest card of the led suit takes it' },
            { lab: 'SPADE WINS', cards: [C(3, 1), C(2, 0), C(2, 12), C(2, 9)],
              sep: '>', note: 'any spade beats every card of every other suit' },
            // 21/09: hai doan gop mot cho trang khoi phai co chu (do bang
            // `table-run.js --rules`: truoc co chu 3 lan).
            { t: 'Follow the led suit if you can - the highest card of that suit wins, unless a spade is played, then the highest SPADE wins. Spades cannot be led until one has been played on another suit. The trick winner leads next; you and your partner count together.' }
          ] },

        { title: 'SCORING',
          head: [
            { h: '3. SCORING' },
            { t: 'Your bid and your partner bid add up into one team contract.' },
            { gap: 6 },
            { head: true, r: [ { x: 0, t: 'RESULT' }, { x: 340, t: 'POINTS' } ] },
            // 21/09 (anh chot): so diem lay tu SpadesState / SpadesDefs.
            { ind: 14, r: [ { x: 0, t: 'Team makes its bid' }, { x: 340, t: '+' + SpadesState.TRICK_PTS + ' per trick bid' } ] },
            { ind: 14, r: [ { x: 0, t: 'Team falls short' }, { x: 340, t: '-' + SpadesState.TRICK_PTS + ' per trick bid' } ] },
            { ind: 14, r: [ { x: 0, t: 'Each extra trick (a BAG)' }, { x: 340, t: '+1' } ] },
            { ind: 14, r: [ { x: 0, t: 'Every ' + SpadesState.BAG_LIMIT + ' bags collected' }, { x: 340, t: '-' + SpadesState.BAG_PENALTY } ] },
            { ind: 14, r: [ { x: 0, t: 'NIL - bid 0 and take none' }, { x: 340, t: '+' + SpadesState.NIL_BONUS } ] },
            { ind: 14, r: [ { x: 0, t: 'NIL - bid 0 but take a trick' }, { x: 340, t: '-' + SpadesState.NIL_BONUS } ] },
            { ind: 14, r: [ { x: 0, t: 'BLIND NIL - bid before looking' }, { x: 340, t: '+ / - ' + SpadesState.BLIND_BONUS } ] }
          ] },

        /* 21/09: COINS + CONTROLS tach ra trang rieng nhu Hearts - nam duoi
         * bang diem thi trang phai co chu 2 lan. */
        { title: 'COINS & CONTROLS',
          head: [
            { h: '4. COINS' },
            { t: 'After every hand you win or lose (your team points - their points) x your stake per point. The first team to reach ' +
                 SpadesDefs.MATCH_TARGET + ' points wins the match and ' + TgKit.MATCH_REWARD.win + ' coins.' },
            { gap: 6 },
            { h: '5. CONTROLS' },
            { t: 'Tap a card to lift it, then tap PLAY, drag it to the middle or double-tap it to play. HINT picks a card. PEEK (video) shows your partner hand once per hand while bidding.' }
          ] }
    ];
})();

SpadesTable.RULES = [
    'Teams of two. Bid how many tricks you will take; spades are trumps. Make',
    'your bid for ' + SpadesState.TRICK_PTS + ' points a trick, fall short and lose them. Extra tricks',
    'are bags (' + SpadesState.BAG_LIMIT + ' bags = -' + SpadesState.BAG_PENALTY + '). Nil = 0 tricks for +-' +
        SpadesState.NIL_BONUS + '. The first team to reach ' + SpadesDefs.MATCH_TARGET + ' points wins the match.',
    'COINS: each hand (our points - their points) x stake; match winner +' + TgKit.MATCH_REWARD.win + '.'
];
