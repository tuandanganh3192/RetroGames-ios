/**
 * Pusoy Dos - PusoyDosBot.js - may choi.
 *
 * Y tuong (don gian ma ra hon):
 *   DAN:   danh bo NHIEU la nhat co the (5 > 3 > 2 > 1), trong cung co thi bo
 *          THAP nhat - giu la cao (A, 2) de chan ve sau. HARD: neu con it la
 *          va co the ket trong 2 nuoc thi dan bo cao truoc.
 *   THEO:  bo thap nhat DE duoc bo tren ban. EASY hay bo qua co hoi (eps),
 *          NORMAL/HARD danh khi bo do khong pha mot bo 5 la dang giu (chi
 *          tinh khi con >= 6 la).
 *   CHAN:  neu co nguoi con <= 2 la, danh bo cao nhat co the (khong de dan).
 *
 * Chay duoc duoi node.
 */

function PusoyDosBot(level, seed, persona) {
    this.level = level || 'NORMAL';
    this.rng = new CardRng(seed | 0);
    this.persona = persona || null;
    this.eps = { EASY: 0.35, NORMAL: 0.08, HARD: 0.0 }[this.level];
    if (this.eps === undefined) this.eps = 0.08;
}

PusoyDosBot.prototype.reset = function () {};

/** Nuoc di cho ghe `seat` trong `st`. Tra { move, delayMs }. */
PusoyDosBot.prototype.decide = function (st, seat) {
    var plays = st.playable(seat);
    var delay = 600 + this.rng.int(900);
    if (!plays.length) return { move: { t: 'PASS' }, delayMs: delay };

    var hand = st.hands[seat], i, s;
    var danger = false;                       // ai sap het bai
    for (s = 0; s < st.n; s++) if (s !== seat && st.hands[s].length <= 2) danger = true;

    // Bo nam la dang giu: khong pha neu con dai.
    var fives = [];
    for (i = 0; i < plays.length; i++) if (plays[i].kind === 'five') fives.push(plays[i]);
    var protect = (this.level !== 'EASY' && hand.length >= 6) ? this._fiveCards(hand) : {};

    var pick = null;
    if (!st.last) {
        // Dan: uu tien nhieu la, roi thap.
        var order = ['five', 'triple', 'pair', 'single'];
        for (var k = 0; k < order.length && !pick; k++) {
            var best = null;
            for (i = 0; i < plays.length; i++) {
                var c = plays[i];
                if (c.kind !== order[k]) continue;
                if (order[k] !== 'five' && this._breaks(c, protect)) continue;
                if (!best || c.key < best.key) best = c;
            }
            if (best) pick = best;
        }
        // Sap ket: HARD dan bo cao de giu quyen dan.
        if (pick && this.level === 'HARD' && hand.length <= 5) {
            var hi = null;
            for (i = 0; i < plays.length; i++) if (plays[i].kind === pick.kind && (!hi || plays[i].key > hi.key)) hi = plays[i];
            if (hi && hi.cards.length === hand.length) pick = hi;    // danh het luon
        }
    } else {
        var lo = null, hiC = null;
        for (i = 0; i < plays.length; i++) {
            var p = plays[i];
            if (!danger && this._breaks(p, protect)) continue;
            if (!lo || p.key < lo.key) lo = p;
            if (!hiC || p.key > hiC.key) hiC = p;
        }
        if (!lo) { lo = plays[0]; hiC = plays[0]; for (i = 1; i < plays.length; i++) { if (plays[i].key < lo.key) lo = plays[i]; if (plays[i].key > hiC.key) hiC = plays[i]; } }
        pick = danger ? hiC : lo;
        // EASY: hay bo qua co hoi.
        if (this.rng.next() < this.eps && st.canPass(seat)) pick = null;
        // NORMAL: khong dot la 2 de de mot la don thap khi con nhieu bai.
        if (pick && pick.kind === 'single' && hand.length > 7 && !danger &&
            PusoyDosDefs.val(pick.cards[0]) === 12 && st.last.key < 40 && this.level !== 'EASY') {
            pick = null;
        }
    }
    if (!pick) {
        if (st.canPass(seat)) return { move: { t: 'PASS' }, delayMs: delay };
        pick = plays[0];
    }
    return { move: { t: 'PLAY', cards: pick.cards.slice() }, delayMs: delay };
};

/** Tap la dang nam trong bo nam la tot nhat cua tay (de khong pha). */
PusoyDosBot.prototype._fiveCards = function (hand) {
    var all = PusoyDosState.allCombos(hand), best = null, i, out = {};
    for (i = 0; i < all.length; i++) if (all[i] && all[i].kind === 'five' && (!best || all[i].key > best.key)) best = all[i];
    if (best) for (i = 0; i < 5; i++) out[best.cards[i]] = true;
    return out;
};

PusoyDosBot.prototype._breaks = function (combo, protect) {
    for (var i = 0; i < combo.cards.length; i++) if (protect[combo.cards[i]]) return true;
    return false;
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PusoyDosBot: PusoyDosBot };
}
