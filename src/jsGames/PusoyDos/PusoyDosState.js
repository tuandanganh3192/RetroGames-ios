/**
 * Pusoy Dos - PusoyDosState.js - luat, KHONG co hinh.
 *
 * Mot van: chia 13 la moi ghe (ban 3 nguoi: 13 la moi nguoi, 13 la thua bo ra).
 * Nguoi giu 3♣ (hoac la thap nhat tren ban) di truoc va PHAI danh la do trong
 * bo dau tien. Moi luot: danh mot bo (1/2/3/5 la) cung co va cao hon bo tren
 * ban, hoac PASS. Khi ca nhung nguoi con lai deu pass, nguoi danh bo cuoi
 * duoc dan lai (danh bat ky bo nao). Ai het bai truoc thang van.
 *
 * Thu tu ghe: 0 = nguoi choi, 1.. = bot, di theo chieu tang ghe.
 *
 * Chay duoc duoi node (tools/pusoydos-sim.js): khong dung `cc`.
 */

function PusoyDosState(seed, rules) {
    this.seed = seed | 0;
    this.rng = new CardRng(this.seed);
    this.rules = rules || PusoyDosDefs.RULES;
    this.n = this.rules.players | 0;
    if (this.n < 3) this.n = 3;
    if (this.n > 4) this.n = 4;
    this.handNo = 0;
    this.hands = [];
    this.turn = 0;
    this.last = null;        // { seat, cards, kind, key } - bo dang nam tren ban
    this.passed = [];
    this.firstPlay = false;  // bo dau tien cua van phai chua la thap nhat
    this.lowest = -1;
    this.result = null;
    this.history = [];
    this.phase = 'IDLE';
}

/* == chia ================================================================= */

PusoyDosState.prototype.newHand = function () {
    var deck = this.rng.deck(), s, i;
    this.handNo++;
    this.hands = [];
    for (s = 0; s < this.n; s++) {
        var h = [];
        for (i = 0; i < 13; i++) h.push(deck[s * 13 + i]);
        PusoyDosState.sortHand(h);
        this.hands.push(h);
    }
    // La thap nhat CO TREN BAN dan truoc (3♣ khi du 4 nguoi).
    var best = -1, bestW = 1e9;
    for (s = 0; s < this.n; s++) {
        for (i = 0; i < 13; i++) {
            var w = PusoyDosDefs.weight(this.hands[s][i]);
            if (w < bestW) { bestW = w; best = s; this.lowest = this.hands[s][i]; }
        }
    }
    this.turn = best;
    this.last = null;
    this.passed = [];
    for (s = 0; s < this.n; s++) this.passed.push(false);
    this.firstPlay = true;
    this.result = null;
    this.history = [];
    this.phase = 'PLAY';
    return this;
};

/** Xep tay tang dan theo trong so (3♣ dau, 2♦ cuoi). Tai cho. */
PusoyDosState.sortHand = function (h) {
    h.sort(function (a, b) { return PusoyDosDefs.weight(a) - PusoyDosDefs.weight(b); });
    return h;
};

/* == phan loai bo ========================================================= */

/**
 * Phan loai mot bo la. Tra { kind, cards (da xep), key, cat, name } hoac null.
 *   single/pair/triple: key = trong so la cao nhat trong bo.
 *   five: cat theo PusoyDosDefs.FIVE; key = cat * 1000 + gia tri so sanh trong hang.
 */
PusoyDosState.classify = function (cards) {
    if (!cards || !cards.length) return null;
    var cs = cards.slice();
    PusoyDosState.sortHand(cs);
    var D = PusoyDosDefs, n = cs.length, i;
    var vals = [], suits = [];
    for (i = 0; i < n; i++) { vals.push(D.val(cs[i])); suits.push((cs[i] / 13) | 0); }
    var top = D.weight(cs[n - 1]);

    if (n === 1) return { kind: 'single', cards: cs, key: top, name: 'SINGLE' };
    if (n === 2) {
        if (vals[0] !== vals[1]) return null;
        return { kind: 'pair', cards: cs, key: top, name: 'PAIR' };
    }
    if (n === 3) {
        if (vals[0] !== vals[1] || vals[1] !== vals[2]) return null;
        return { kind: 'triple', cards: cs, key: top, name: 'TRIPLE' };
    }
    if (n !== 5) return null;

    var flush = true, straight = true;
    for (i = 1; i < 5; i++) {
        if (suits[i] !== suits[0]) flush = false;
        if (vals[i] !== vals[i - 1] + 1) straight = false;
    }
    // Dem quan.
    var cnt = {}, v;
    for (i = 0; i < 5; i++) cnt[vals[i]] = (cnt[vals[i]] | 0) + 1;
    var quad = -1, trip = -1, pair = -1;
    for (v in cnt) {
        if (!cnt.hasOwnProperty(v)) continue;
        if (cnt[v] === 4) quad = v | 0;
        else if (cnt[v] === 3) trip = v | 0;
        else if (cnt[v] === 2) pair = v | 0;
    }
    var cat = -1, sub = 0;
    if (straight && flush) { cat = D.FIVE.SFLUSH; sub = top; }
    else if (quad >= 0) { cat = D.FIVE.QUADS; sub = quad * 4; }
    else if (trip >= 0 && pair >= 0) { cat = D.FIVE.FULL; sub = trip * 4; }
    else if (flush) { cat = D.FIVE.FLUSH; sub = D.SUIT_RANK[suits[0]] * 64 + vals[4] * 4; }
    else if (straight) { cat = D.FIVE.STRAIGHT; sub = top; }
    if (cat < 0) return null;
    return { kind: 'five', cards: cs, cat: cat, key: cat * 1000 + sub, name: D.FIVE_NAME[cat] };
};

/** `a` co danh de duoc `b` (bo dang tren ban) khong. b null = dan, luon duoc. */
PusoyDosState.beats = function (a, b) {
    if (!a) return false;
    if (!b) return true;
    if (a.kind !== b.kind) return false;
    return a.key > b.key;
};

/**
 * Moi bo hop le rut tu tay `hand` (don, doi, ba, nam la). Bot dung de chon.
 * 13 la: C(13,5) = 1287 to hop nam la - re.
 */
PusoyDosState.allCombos = function (hand) {
    var out = [], i, j, k, l, m, c, n = hand.length;
    var D = PusoyDosDefs;
    for (i = 0; i < n; i++) out.push(PusoyDosState.classify([hand[i]]));
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        if (D.val(hand[i]) !== D.val(hand[j])) continue;
        out.push(PusoyDosState.classify([hand[i], hand[j]]));
        for (k = j + 1; k < n; k++) {
            if (D.val(hand[k]) !== D.val(hand[i])) continue;
            out.push(PusoyDosState.classify([hand[i], hand[j], hand[k]]));
        }
    }
    if (n >= 5) {
        for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (k = j + 1; k < n; k++)
            for (l = k + 1; l < n; l++) for (m = l + 1; m < n; m++) {
                c = PusoyDosState.classify([hand[i], hand[j], hand[k], hand[l], hand[m]]);
                if (c) out.push(c);
            }
    }
    return out;
};

/* == nuoc di ============================================================== */

PusoyDosState.prototype.isHandOver = function () { return this.phase === 'HAND_OVER'; };

/** Ly do mot bo KHONG danh duoc luc nay ('' = duoc). */
PusoyDosState.prototype.why = function (seat, cards) {
    if (this.phase !== 'PLAY') return 'HAND OVER';
    if (seat !== this.turn) return 'NOT YOUR TURN';
    var hand = this.hands[seat], i;
    for (i = 0; i < cards.length; i++) if (hand.indexOf(cards[i]) < 0) return 'CARD NOT IN HAND';
    var c = PusoyDosState.classify(cards);
    if (!c) return 'NOT A VALID COMBO';
    if (this.firstPlay && cards.indexOf(this.lowest) < 0) {
        return 'FIRST PLAY MUST INCLUDE ' + PusoyDosState.cardName(this.lowest);
    }
    if (this.last) {
        if (c.kind !== this.last.kind) return 'MUST PLAY ' + PusoyDosDefs.KIND_NAME[this.last.kind];
        if (c.key <= this.last.key) return 'TOO LOW';
    }
    return '';
};

PusoyDosState.prototype.canPass = function (seat) {
    return this.phase === 'PLAY' && seat === this.turn && !!this.last;
};

/** Cac bo danh duoc ngay bay gio cua `seat` (da loc theo bo tren ban). */
PusoyDosState.prototype.playable = function (seat) {
    var all = PusoyDosState.allCombos(this.hands[seat]), out = [], i;
    for (i = 0; i < all.length; i++) {
        var c = all[i];
        if (!c) continue;
        if (this.firstPlay && c.cards.indexOf(this.lowest) < 0) continue;
        if (this.last && !PusoyDosState.beats(c, this.last)) continue;
        out.push(c);
    }
    return out;
};

/** Ap nuoc { t:'PLAY', cards } | { t:'PASS' }. Tra su kien; nem loi neu sai. */
PusoyDosState.prototype.apply = function (move) {
    var seat = this.turn, i;
    if (move.t === 'PASS') {
        if (!this.canPass(seat)) throw new Error('cannot pass');
        this.passed[seat] = true;
        this.history.push({ seat: seat, pass: true });
        this._advance();
        return { type: 'pass', seat: seat };
    }
    var w = this.why(seat, move.cards);
    if (w) throw new Error(w);
    var c = PusoyDosState.classify(move.cards);
    var hand = this.hands[seat];
    for (i = 0; i < c.cards.length; i++) hand.splice(hand.indexOf(c.cards[i]), 1);
    this.last = { seat: seat, cards: c.cards.slice(), kind: c.kind, key: c.key, name: c.name };
    this.firstPlay = false;
    for (i = 0; i < this.n; i++) this.passed[i] = false;
    this.history.push({ seat: seat, cards: c.cards.slice() });
    if (hand.length === 0) { this._finish(seat); return { type: 'play', seat: seat, combo: c, out: true }; }
    this._advance();
    return { type: 'play', seat: seat, combo: c, out: false };
};

PusoyDosState.prototype._advance = function () {
    var next = (this.turn + 1) % this.n, guard = 0;
    while (guard++ < this.n) {
        if (this.last && next === this.last.seat) {
            // Vong ve nguoi danh bo cuoi: moi nguoi khac da pass -> dan lai.
            this.last = null;
            for (var i = 0; i < this.n; i++) this.passed[i] = false;
            this.turn = next;
            return;
        }
        if (!this.passed[next]) { this.turn = next; return; }
        next = (next + 1) % this.n;
    }
    this.turn = next;
};

PusoyDosState.prototype._finish = function (winner) {
    var r = { winner: winner, left: [], units: [], delta: [] }, s, sum = 0;
    var R = this.rules, unit = R.unitCoin | 0;
    for (s = 0; s < this.n; s++) {
        var left = this.hands[s].length, u = left;
        if (left >= (R.tripleAt || 13)) u = left * 3;
        else if (left >= (R.doubleAt || 10)) u = left * 2;
        r.left.push(left);
        r.units.push(s === winner ? 0 : u);
        r.delta.push(s === winner ? 0 : -u * unit);
        if (s !== winner) sum += u * unit;
    }
    r.delta[winner] = sum;
    this.result = r;
    this.phase = 'HAND_OVER';
};

/** Ten la bang CHU (font game khong co ky tu chat bai - soi 14/09): '3 OF CLUBS'. */
PusoyDosState.cardName = function (c) {
    var S = ['CLUBS', 'DIAMONDS', 'HEARTS', 'SPADES'];
    return PusoyDosDefs.RANK_CH[PusoyDosDefs.val(c)] + ' OF ' + S[(c / 13) | 0];
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PusoyDosState: PusoyDosState };
}
