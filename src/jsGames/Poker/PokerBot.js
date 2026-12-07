/**
 * Poker - PokerBot.js - may choi Hold'em.
 *
 * Y tuong: uoc luong XAC SUAT THANG (equity) bang Monte Carlo ngan (chia ngau
 * nhien phan con lai cua ban + bai doi thu, so bai tot nhat 7 la), roi so voi
 * pot odds:
 *   equity < pot odds        -> fold (hoac check khi mien phi)
 *   equity du cao            -> raise ~ 2/3 pot (HARD: them semi-bluff)
 *   con lai                  -> call / check
 * EASY: it mo phong, hay goi theo, hiem khi raise. Persona (CardBot) chinh
 * do hung hang / bluff. Chay duoc duoi node.
 */

function PokerBot(level, seed, persona) {
    this.level = level || 'NORMAL';
    this.rng = new CardRng(seed | 0);
    this.persona = persona || null;
    var P = { EASY:   { trials: 24, aggr: 0.6, bluff: 0.02, loose: 0.12 },
              NORMAL: { trials: 60, aggr: 1.0, bluff: 0.06, loose: 0.04 },
              HARD:   { trials: 120, aggr: 1.25, bluff: 0.10, loose: 0.0 } };
    this.p = P[this.level] || P.NORMAL;
    if (persona && persona.traits) {
        this.p = { trials: this.p.trials,
                   aggr: this.p.aggr * (persona.traits.aggression || 1),
                   bluff: this.p.bluff * (persona.traits.bluff || 1),
                   loose: this.p.loose };
    }
}

PokerBot.prototype.reset = function () {};

/** Xac suat thang uoc luong cua `hole` + `board` truoc `nOpp` doi thu ngau nhien. */
PokerBot.prototype.equity = function (hole, board, nOpp, trials) {
    var used = {}, i, j, rest = [];
    for (i = 0; i < hole.length; i++) used[hole[i]] = 1;
    for (i = 0; i < board.length; i++) used[board[i]] = 1;
    for (i = 0; i < 52; i++) if (!used[i]) rest.push(i);
    var need = 5 - board.length, win = 0, t;
    for (t = 0; t < trials; t++) {
        // Xao mot phan: chi can need + 2*nOpp la dau.
        var take = need + 2 * nOpp;
        for (i = 0; i < take; i++) {
            j = i + this.rng.int(rest.length - i);
            var tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp;
        }
        var full = board.concat(rest.slice(0, need));
        var mine = PokerState.best(hole.concat(full));
        var beat = 1, tie = false;
        for (i = 0; i < nOpp; i++) {
            var o = PokerState.best([rest[need + 2 * i], rest[need + 2 * i + 1]].concat(full));
            if (o > mine) { beat = 0; break; }
            if (o === mine) tie = true;
        }
        if (beat) win += tie ? 0.5 : 1;
    }
    return win / trials;
};

/** Nuoc di cho ghe `seat`. Tra { move, delayMs }. */
PokerBot.prototype.decide = function (st, seat) {
    var L = st.legal(seat);
    var delay = 700 + this.rng.int(1100);
    if (!L) return { move: { t: 'CHECK' }, delayMs: delay };
    var board = st.board.slice(0, st.shown);
    var nOpp = st.countIn() - 1;
    if (nOpp < 1) nOpp = 1;
    var eq = this.equity(st.hole[seat], board, nOpp, this.p.trials);
    var pot = st.pot(), toCall = L.call;
    var potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;
    var stack = st.stacks[seat];
    var r = this.rng.next();

    // Nguong raise: equity can cao hon khi nhieu doi thu; hung hang keo xuong.
    var raiseAt = (0.42 + 0.08 * nOpp) / this.p.aggr;
    if (st.street === 0) raiseAt += 0.05;
    var wantRaise = L.raiseMin > 0 && (eq > raiseAt || r < this.p.bluff);
    if (wantRaise && this.level === 'EASY' && r > 0.5) wantRaise = false;
    if (wantRaise) {
        var size = ((pot + toCall) * (0.5 + 0.3 * this.rng.next())) | 0;
        var to = st.curBet + Math.max(size, st.minRaise);
        if (eq > 0.85 && stack < pot * 2) to = L.raiseMax;          // ep all-in khi rat manh
        if (to > L.raiseMax) to = L.raiseMax;
        if (to < L.raiseMin) to = L.raiseMin;
        return { move: { t: 'RAISE', to: to }, delayMs: delay + 400 };
    }
    if (toCall === 0) return { move: { t: 'CHECK' }, delayMs: delay };
    // Goi khi equity thang pot odds (+ bien an toan theo cap), hoac "long" (EASY).
    var margin = (this.level === 'HARD') ? 0.04 : 0.0;
    if (eq > potOdds + margin || r < this.p.loose) {
        // Cuoc qua lon so voi stack ma bai thuong: bo.
        if (toCall > stack * 0.5 && eq < 0.5 && r > this.p.loose) return { move: { t: 'FOLD' }, delayMs: delay };
        return { move: { t: 'CALL' }, delayMs: delay };
    }
    return { move: { t: 'FOLD' }, delayMs: delay };
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PokerBot: PokerBot };
}
