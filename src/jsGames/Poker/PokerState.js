/**
 * Poker - PokerState.js - luat Texas Hold'em, KHONG co hinh.
 *
 * Mot van: `newHand()` xoay nut dealer, dat mu, chia 2 la moi ghe (ghe s nhan
 * deck[2s], deck[2s+1] - co dinh de cheat xep bai duoc), 5 la chung nam o
 * deck[2n .. 2n+4] va lat dan theo vong. Moi luot `legal(seat)` cho biet duoc
 * lam gi, `apply(move)` ap nuoc: FOLD / CHECK / CALL / RAISE {to} (to = tong
 * tien dat trong vong nay, all-in neu bang het stack).
 *
 * Ket van: `result` = { delta[], winners[], shows{seat:{cards,score,name}},
 * pots:[{amount, seats:[nguoi thang]}], won[], back[] }. Pot phu tinh theo tong
 * tien da gop; phan cuoc khong ai theo (`back`) tra lai, khong tinh la thang.
 *
 * Ghe 0 = nguoi choi. Chay duoc duoi node (tools/poker-sim.js).
 */

function PokerState(seed, rules) {
    this.seed = seed | 0;
    this.rng = new CardRng(this.seed);
    this.rules = rules || PokerDefs.RULES;
    this.n = this.rules.players | 0;
    if (this.n < 2) this.n = 2;
    if (this.n > 4) this.n = 4;
    this.bb = this.rules.bigBlind | 0;
    this.sbAmt = Math.max(1, (this.bb / 2) | 0);
    this.stacks = [];
    for (var s = 0; s < this.n; s++) this.stacks.push(this.rules.buyIn | 0);
    this.dealer = this.n - 1;      // newHand xoay len ghe 0 truoc
    this.handNo = 0;
    this.phase = 'IDLE';
    this.hole = [];
    this.board = [];
    this.result = null;
    this.history = [];
}

/* == van moi ============================================================== */

/** Ghe con tien de choi van nay. */
PokerState.prototype._live = function (s) { return this.stacks[s] > 0; };

PokerState.prototype._nextLive = function (from) {
    for (var k = 1; k <= this.n; k++) {
        var s = (from + k) % this.n;
        if (this._live(s)) return s;
    }
    return from;
};

PokerState.prototype.newHand = function () {
    var deck = this.rng.deck(), s;
    this.handNo++;
    this.hole = [];
    for (s = 0; s < this.n; s++) this.hole.push([deck[2 * s], deck[2 * s + 1]]);
    this.board = deck.slice(2 * this.n, 2 * this.n + 5);
    this.street = 0;
    this.shown = 0;
    this.folded = [];
    this.allIn = [];
    this.bets = [];        // dat trong vong nay
    this.total = [];       // tong da gop ca van (tinh pot phu)
    this.acted = [];
    this.start = this.stacks.slice();
    this.result = null;
    this.history = [];
    this.lastAggressor = -1;
    for (s = 0; s < this.n; s++) {
        this.folded.push(!this._live(s));
        this.allIn.push(false);
        this.bets.push(0);
        this.total.push(0);
        this.acted.push(false);
    }
    this.dealer = this._nextLive(this.dealer);
    var alive = this.countIn();
    if (alive < 2) { this.phase = 'IDLE'; return this; }
    // Mu: 2 nguoi -> dealer la mu nho.
    if (alive === 2) { this.sb = this.dealer; this.bbSeat = this._nextIn(this.sb); }
    else { this.sb = this._nextIn(this.dealer); this.bbSeat = this._nextIn(this.sb); }
    this.curBet = 0;
    this.minRaise = this.bb;
    this._post(this.sb, this.sbAmt);
    this._post(this.bbSeat, this.bb);
    this.curBet = this.bb;
    this.actor = this._nextIn(this.bbSeat);
    this.phase = 'PLAY';
    this._skipDead();
    return this;
};

PokerState.prototype._post = function (s, amt) {
    if (amt > this.stacks[s]) amt = this.stacks[s];
    this.stacks[s] -= amt;
    this.bets[s] += amt;
    this.total[s] += amt;
    if (this.stacks[s] === 0) this.allIn[s] = true;
    if (this.bets[s] > this.curBet) this.curBet = this.bets[s];
};

/** Ghe ke tiep con trong van (chua fold). */
PokerState.prototype._nextIn = function (from) {
    for (var k = 1; k <= this.n; k++) {
        var s = (from + k) % this.n;
        if (!this.folded[s]) return s;
    }
    return from;
};

/** Ghe ke tiep CON HANH DONG duoc (chua fold, chua all-in). */
PokerState.prototype._nextActing = function (from) {
    for (var k = 1; k <= this.n; k++) {
        var s = (from + k) % this.n;
        if (!this.folded[s] && !this.allIn[s]) return s;
    }
    return -1;
};

PokerState.prototype.countIn = function () {
    var c = 0;
    for (var s = 0; s < this.n; s++) if (!this.folded[s]) c++;
    return c;
};

PokerState.prototype.countActing = function () {
    var c = 0;
    for (var s = 0; s < this.n; s++) if (!this.folded[s] && !this.allIn[s]) c++;
    return c;
};

PokerState.prototype.pot = function () {
    var p = 0;
    for (var s = 0; s < this.n; s++) p += this.total[s];
    return p;
};

PokerState.prototype.isHandOver = function () { return this.phase === 'HAND_OVER'; };

/* == luat nuoc di ========================================================= */

/** { fold, check, call (so tien phai bo them, 0 = check), raiseMin, raiseMax (tong dat vong nay) } */
PokerState.prototype.legal = function (seat) {
    if (this.phase !== 'PLAY' || seat !== this.actor) return null;
    var toCall = Math.min(this.curBet - this.bets[seat], this.stacks[seat]);
    var maxTo = this.bets[seat] + this.stacks[seat];
    var minTo = this.curBet + this.minRaise;
    if (minTo > maxTo) minTo = maxTo;
    var canRaise = maxTo > this.curBet;
    return {
        fold: true,
        check: toCall === 0,
        call: toCall,
        raiseMin: canRaise ? minTo : 0,
        raiseMax: canRaise ? maxTo : 0
    };
};

/**
 * Ap nuoc { t:'FOLD'|'CHECK'|'CALL'|'RAISE', to }. Tra su kien
 * { type, seat, amount, allIn, street, next:'act'|'street'|'over' }. Nem loi neu sai.
 */
PokerState.prototype.apply = function (move) {
    var seat = this.actor, L = this.legal(seat);
    if (!L) throw new Error('not your turn');
    var ev = { type: move.t, seat: seat, amount: 0, allIn: false, street: this.street };
    if (move.t === 'FOLD') {
        this.folded[seat] = true;
    } else if (move.t === 'CHECK') {
        if (!L.check) throw new Error('cannot check');
    } else if (move.t === 'CALL') {
        if (L.call <= 0) throw new Error('nothing to call');
        this._post(seat, L.call);
        ev.amount = L.call;
    } else if (move.t === 'RAISE') {
        var to = move.to | 0;
        if (!L.raiseMin) throw new Error('cannot raise');
        if (to > L.raiseMax) to = L.raiseMax;
        if (to < L.raiseMin && to < L.raiseMax) throw new Error('raise too small');
        var add = to - this.bets[seat];
        var inc = to - this.curBet;
        this._post(seat, add);
        if (inc >= this.minRaise) this.minRaise = inc;
        this.curBet = to;
        this.lastAggressor = seat;
        // Nguoi khac phai hanh dong lai.
        for (var s = 0; s < this.n; s++) this.acted[s] = false;
        ev.amount = add;
    } else throw new Error('bad move');
    this.acted[seat] = true;
    ev.allIn = this.allIn[seat];
    this.history.push({ seat: seat, t: move.t, amount: ev.amount, street: this.street });

    if (this.countIn() === 1) { this._finish(); ev.next = 'over'; return ev; }
    ev.next = this._advance() ? 'act' : (this.phase === 'HAND_OVER' ? 'over' : 'street');
    return ev;
};

/** Tim nguoi tiep theo; het vong thi sang vong moi. Tra true neu con nguoi phai hanh dong trong vong nay. */
PokerState.prototype._advance = function () {
    var s = this._nextActing(this.actor), k = 0;
    while (s >= 0 && k++ < this.n) {
        if (!this.acted[s] || this.bets[s] < this.curBet) { this.actor = s; return true; }
        s = this._nextActing(s);
        if (s === this.actor) break;
    }
    this._nextStreet();
    return false;
};

/** Sau khi dat mu: neu khong ai hanh dong duoc (all-in het) thi chay thang. */
PokerState.prototype._skipDead = function () {
    if (this.countActing() <= 1 && this._allMatched()) this._nextStreet();
};

PokerState.prototype._allMatched = function () {
    for (var s = 0; s < this.n; s++) {
        if (!this.folded[s] && !this.allIn[s] && this.bets[s] < this.curBet) return false;
    }
    return true;
};

PokerState.prototype._nextStreet = function () {
    var s;
    for (s = 0; s < this.n; s++) { this.bets[s] = 0; this.acted[s] = false; }
    this.curBet = 0;
    this.minRaise = this.bb;
    this.lastAggressor = -1;
    this.street++;
    if (this.street >= 4) { this._finish(); return; }
    this.shown = PokerDefs.BOARD_AT[this.street];
    // Con <= 1 nguoi hanh dong duoc: lat het roi so bai.
    if (this.countActing() <= 1) { this.street = 4; this.shown = 5; this._finish(); return; }
    this.actor = this._nextActing(this.dealer);
};

/* == so bai ============================================================== */

/** Diem cao nhat tu 5-7 la (PokerEval.score5 tren moi bo 5). */
PokerState.best = function (cards) {
    var n = cards.length, best = -1, i, j, k, l, m;
    if (n === 5) return PokerEval.score5(cards);
    var five = [0, 0, 0, 0, 0];
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (k = j + 1; k < n; k++)
        for (l = k + 1; l < n; l++) for (m = l + 1; m < n; m++) {
            five[0] = cards[i]; five[1] = cards[j]; five[2] = cards[k]; five[3] = cards[l]; five[4] = cards[m];
            var sc = PokerEval.score5(five);
            if (sc > best) best = sc;
        }
    return best;
};

/**
 * 17/09 (anh chot: "doi mau cac la o bo cao nhat"): NAM LA lam nen diem cao nhat.
 * `PokerState.best` chi tra ve DIEM - muon to mau thi phai biet la nao.
 */
PokerState.best5 = function (cards) {
    var n = cards.length, best = -1, out = null, i, j, k, l, m;
    if (n <= 5) return cards.slice();
    var five = [0, 0, 0, 0, 0];
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (k = j + 1; k < n; k++)
        for (l = k + 1; l < n; l++) for (m = l + 1; m < n; m++) {
            five[0] = cards[i]; five[1] = cards[j]; five[2] = cards[k]; five[3] = cards[l]; five[4] = cards[m];
            var sc = PokerEval.score5(five);
            if (sc > best) { best = sc; out = five.slice(); }
        }
    return out || cards.slice();
};

/**
 * 17/09 (anh chot): trong nam la cua `best5`, la NAO that su lam nen bo.
 *
 * `best5` tra ca nhung la "ke" (kicker) - dep nhat de so bai, nhung to mau het
 * ca nam thi nguoi choi doc ra "minh dang co mot bo nam la", trong khi that ra
 * chi la mot doi. Ham nay cat bot phan ke:
 *
 *   sanh / thung / cu lu / sanh thung : ca nam la (khong la nao la ke)
 *   doi / hai doi / xam / tu quy      : nhung la CO DOI TRO LEN
 *   mau thau                          : dung mot la cao nhat
 */
PokerState.core5 = function (five) {
    if (!five || five.length !== 5) return (five || []).slice();
    var PV = PokerEval.PV, i;
    var cat = PokerEval.cat(PokerEval.score5(five));
    if (cat === 4 || cat === 5 || cat === 6 || cat === 8) return five.slice();
    if (cat === 0) {
        var hi = -1, hv = -1;
        for (i = 0; i < 5; i++) if (PV[five[i]] > hv) { hv = PV[five[i]]; hi = five[i]; }
        return (hi >= 0) ? [hi] : [];
    }
    var cnt = {}, out = [];
    for (i = 0; i < 5; i++) cnt[PV[five[i]]] = (cnt[PV[five[i]]] | 0) + 1;
    for (i = 0; i < 5; i++) if (cnt[PV[five[i]]] >= 2) out.push(five[i]);
    return out;
};

PokerState.prototype._finish = function () {
    var s, r = { delta: [], winners: [], shows: {}, pots: [], showdown: this.countIn() > 1 };
    this.shown = r.showdown ? 5 : this.shown;
    this.street = 4;
    var scores = [];
    for (s = 0; s < this.n; s++) {
        scores.push(-1);
        if (this.folded[s]) continue;
        if (r.showdown) {
            var seven = this.hole[s].concat(this.board);
            scores[s] = PokerState.best(seven);
            r.shows[s] = { cards: this.hole[s].slice(), score: scores[s],
                           name: PokerEval.name(scores[s]),
                           nameL: PokerEval.nameLong(scores[s]) };
        }
    }
    // Pot phu: cat theo tung muc gop.
    var levels = [], i;
    for (s = 0; s < this.n; s++) if (this.total[s] > 0 && levels.indexOf(this.total[s]) < 0) levels.push(this.total[s]);
    levels.sort(function (a, b) { return a - b; });
    var prev = 0, won = [], back = [];
    for (s = 0; s < this.n; s++) { won.push(0); back.push(0); }
    for (i = 0; i < levels.length; i++) {
        var lv = levels[i], amount = 0, elig = [], bestSc = -1, payers = [];
        for (s = 0; s < this.n; s++) {
            if (this.total[s] > prev) { amount += Math.min(this.total[s], lv) - prev; payers.push(s); }
            if (!this.folded[s] && this.total[s] >= lv) {
                if (scores[s] > bestSc) { bestSc = scores[s]; elig = [s]; }
                else if (scores[s] === bestSc) elig.push(s);
            }
        }
        prev = lv;
        if (!amount) continue;
        // 03/10 (play test vong 5, anh chot): muc chi MOT nguoi gop = phan cuoc khong ai
        // theo -> TRA LAI cho chinh nguoi do, khong phai pot thang. Truoc day no vao
        // `winners`: all-in 1000 ma bot chi theo 950 va thang, bang ket van ghi SPLIT POT
        // va to vang dong cua minh du minh -950.
        if (payers.length === 1 && !this.folded[payers[0]]) { back[payers[0]] += amount; continue; }
        if (!elig.length) { for (s = 0; s < this.n; s++) if (!this.folded[s]) elig.push(s); }
        var share = (amount / elig.length) | 0, rem = amount - share * elig.length;
        for (var e = 0; e < elig.length; e++) { won[elig[e]] += share + (e === 0 ? rem : 0); }
        r.pots.push({ amount: amount, seats: elig.slice() });
    }
    for (s = 0; s < this.n; s++) {
        this.stacks[s] += won[s] + back[s];
        r.delta.push(this.stacks[s] - this.start[s]);
        if (won[s] > 0) r.winners.push(s);
    }
    r.won = won;
    r.back = back;
    this.result = r;
    this.phase = 'HAND_OVER';
};

PokerState.cardName = function (c) {
    return PokerDefs.RANK_CH[c % 13] + ' OF ' + PokerDefs.SUIT_NAME[(c / 13) | 0];
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PokerState: PokerState };
}
