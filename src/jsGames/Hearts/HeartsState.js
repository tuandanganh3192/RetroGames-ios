/**
 * Hearts — HeartsState.js — toan bo LUAT. Khong mot dong ve.
 *
 * File nay chay duoc duoi node (xem `tools/hearts-sim.js`) va do la co y: bo luat
 * Hearts co bon cho de sai ma mat nguoi khong bat duoc trong luc choi, chi may
 * dem nghin van moi lo ra. Bon cho do:
 *
 *   1. Nguoi giu 2♣ dan vong dau, va BAT BUOC danh dung 2♣ — khong duoc giu lai.
 *   2. Vong dau CAM moi la diem (ca co lan Q♠), tru khi tren tay khong con gi khac.
 *   3. KHONG duoc DAN co khi co chua pha; nhung theo duoc thi van theo binh thuong.
 *   4. **Q♠ KHONG pha co.** Day la luat bi lam sai nhieu nhat trong moi ban Hearts
 *      cho. Chi mot la CHAT CO roi xuong ban moi bat `heartsBroken`. Trong ham
 *      `play()` duoi day co dung mot dong comment o cho do de khong ai "sua" no.
 *
 * ── VI SAO KHONG DUNG `CardDefs.rankOf` DE SO LA ─────────────────────────
 *
 * `rankOf(A) = 0`, tuc con At la la YEU NHAT neu so thang. Moi so sanh trong mot
 * vong deu di qua `TrickKit.power(c)` (2→1 … K→12, A→13). Doan code mau trong
 * `docs/CARD-GAMES/05-HEARTS.md` §2 sai dung cho nay (no lay
 * `CardDefs.make(SUIT_CLUB, 0)` lam "2 chuon", ma rank 0 la con At — ra A♣).
 * **Dung chep code tu tai lieu.**
 *
 * ── MA LA BAI ────────────────────────────────────────────────────────────
 *
 * Mot la la MOT SO NGUYEN: `id = suit*13 + rank`, chat CLUB 0 / DIAMOND 1 /
 * HEART 2 / SPADE 3, rank 0=A, 1=2, … 10=J, 11=Q, 12=K. Nen:
 *      2♣ = 0*13 + 1  = 1
 *      Q♠ = 3*13 + 11 = 50
 *
 * ── AI TU CHAM DIEM ──────────────────────────────────────────────────────
 *
 * `play()` den vong thu 13 thi TU goi `scoreHand()` va dat `res.handDone`. Tang
 * hien thi chi doc `state.lastHand`, KHONG duoc goi `scoreHand()` lan nua —
 * goi la cong diem hai lan (bay da ghi o so tay Spades).
 *
 * `play()` KHONG tu chay luot cua may. Tang hien thi phai tu goi, vi no con phai
 * xen hoat hinh bay la vao giua.
 */

var HeartsState = function (opts) {
    opts = opts || {};

    this.seed = opts.seed || 12345;
    this.rng = new CardRng(this.seed);

    this.target = opts.target || 100;

    // Ba tuy chon luat. Mac dinh TAT ca ba (xem HeartsDefs).
    this.oldMoon = !!opts.oldMoon;
    this.shootSun = !!opts.shootSun;
    this.eraseHundred = !!opts.eraseHundred;

    this.score = [0, 0, 0, 0];
    this.handNo = 0;

    this.phase = 'MATCH_END';   // newHand() se dat lai
    this.winner = -1;
    this.winners = [];
    this.lastHand = null;

    this.newHand();
};

/* ── hang so luat ───────────────────────────────────────────────────────── */

HeartsState.SUIT_CLUB = 0;
HeartsState.SUIT_DIAMOND = 1;
HeartsState.SUIT_HEART = 2;
HeartsState.SUIT_SPADE = 3;

HeartsState.TWO_CLUBS = 1;          // 0*13 + 1 — xem ghi chu ma la bai dau file
HeartsState.QUEEN_SPADES = 50;      // 3*13 + 11

HeartsState.NUM_TRICKS = 13;
// 21/09 (anh chot: chu luat phai tu khop code): diem tung la la hang so co
// ten, `pointsOf` va bang RULES cung doc tu day.
HeartsState.HEART_PTS = 1;          // moi la co
HeartsState.QUEEN_PTS = 13;         // Q♠
HeartsState.HAND_POINTS = 13 * HeartsState.HEART_PTS + HeartsState.QUEEN_PTS;   // 26
HeartsState.SUN_POINTS = 52;

/**
 * Huong chuyen bai theo van (§1.2): trai, phai, doi dien, giu.
 *
 * So la DO LECH GHE cong them, thu tu ghe la chieu danh bai. "Trai" = nguoi danh
 * NGAY SAU minh = seat+1. "Phai" = nguoi danh ngay TRUOC = seat+3. 0 = giu bai.
 */
HeartsState.PASS_OFFSET = [1, 3, 2, 0];

/** Diem phat cua mot la. Chi hai loai la co diem. */
HeartsState.pointsOf = function (c) {
    if (c === HeartsState.QUEEN_SPADES) return HeartsState.QUEEN_PTS;
    return (((c / 13) | 0) === HeartsState.SUIT_HEART) ? HeartsState.HEART_PTS : 0;
};

HeartsState.prototype = {

    /* ── van moi ────────────────────────────────────────────────────────── */

    newHand: function () {
        this.handNo++;

        this.hands = TrickKit.deal(this.rng);
        this.taken = [[], [], [], []];
        this.passBuf = [null, null, null, null];

        this.heartsBroken = false;
        this.trick = [];
        this.trickNo = 0;
        this.leader = -1;
        this.turn = -1;

        this.voids = TrickKit.newVoids();
        this.ledger = TrickKit.newLedger();

        this.lastHand = null;
        this.lastTrick = null;

        if (this.passOffset() === 0) {
            // Van thu 4, 8, 12… khong chuyen bai: vao danh luon.
            this._startPlay();
        } else {
            this.phase = 'PASS';
        }
    },

    /** Do lech ghe cua van nay. 0 = van giu bai. */
    passOffset: function () {
        return HeartsState.PASS_OFFSET[(this.handNo - 1) % 4];
    },

    /** Chi so 0..3 de tra nhan "PASS LEFT / RIGHT / ACROSS / HOLD". */
    passDirIdx: function () {
        return (this.handNo - 1) % 4;
    },

    /** Ghe nhan bai cua `seat` trong van nay. Van giu bai thi tra ve chinh no. */
    passTo: function (seat) {
        return (seat + this.passOffset()) % 4;
    },

    /* ── chuyen bai ─────────────────────────────────────────────────────── */

    /**
     * Ghi ba la ma `seat` chon chuyen di. CHUA doi tay bai — ca bon nguoi phai
     * chon XONG roi moi doi cung luc, neu khong thi nguoi chon sau se thay bai
     * vua nhan duoc (§1.2: khong ai duoc xem bai nhan truoc khi chon).
     */
    setPass: function (seat, cards) {
        if (this.phase !== 'PASS') return false;
        if (!cards || cards.length !== 3) return false;

        var hand = this.hands[seat], i, seen = {};
        for (i = 0; i < 3; i++) {
            if (hand.indexOf(cards[i]) < 0) return false;
            if (seen[cards[i]]) return false;      // chon trung mot la hai lan
            seen[cards[i]] = 1;
        }
        this.passBuf[seat] = cards.slice();
        return true;
    },

    allPassed: function () {
        for (var i = 0; i < 4; i++) if (!this.passBuf[i]) return false;
        return true;
    },

    /** Doi bai DONG THOI ca bon ghe roi vao danh. */
    doPass: function () {
        if (this.phase !== 'PASS' || !this.allPassed()) return false;

        var i, k, j, seat, to;

        // Rut het ra TRUOC, add vao SAU: lam tung ghe mot thi la vua nhan cua ghe
        // 0 co the bi ghe 1 rut nham (no cung nam trong hands[0] luc do).
        for (seat = 0; seat < 4; seat++) {
            for (i = 0; i < 3; i++) {
                k = this.hands[seat].indexOf(this.passBuf[seat][i]);
                if (k >= 0) this.hands[seat].splice(k, 1);
            }
        }
        for (seat = 0; seat < 4; seat++) {
            to = this.passTo(seat);
            for (i = 0; i < 3; i++) this.hands[to].push(this.passBuf[seat][i]);
        }
        for (j = 0; j < 4; j++) TrickKit.sortHand(this.hands[j]);

        this._startPlay();
        return true;
    },

    /** Ba la ma `seat` NHAN duoc trong van nay (de tang hien thi to sang). */
    received: function (seat) {
        if (this.passOffset() === 0) return [];
        for (var s = 0; s < 4; s++) if (this.passTo(s) === seat) return this.passBuf[s] || [];
        return [];
    },

    _startPlay: function () {
        // Nguoi giu 2♣ dan vong dau (§1.3).
        var s;
        for (s = 0; s < 4; s++) {
            if (this.hands[s].indexOf(HeartsState.TWO_CLUBS) >= 0) break;
        }
        if (s > 3) s = 0;   // khong the xay ra; giu cho state luon hop le
        this.leader = s;
        this.turn = s;
        this.phase = 'PLAY';
    },

    /* ── nuoc hop le ────────────────────────────────────────────────────── */

    /**
     * Danh sach la duoc phep danh cua `seat`. Bon tang loc, dung thu tu nay:
     *
     *   a) Dan vong dau  -> DUY NHAT 2♣.
     *   b) Dan vong khac -> khong duoc dan co khi chua pha, TRU khi ca tay chi
     *      con co (§1.3 — khong the bat nguoi ta bo luot).
     *   c) Co chat vua dan -> phai theo chat (TrickKit.followMoves lo).
     *   d) Vong dau -> bo moi la co diem, tru khi khong con la nao khac.
     *
     * Muc (d) dat SAU (c) chu khong nhet vao trong `followMoves`: TrickKit dung
     * chung voi Spades va Spades khong co luat nay. Header cua TrickKit noi
     * thang ra vay.
     */
    legalMoves: function (seat) {
        var hand = this.hands[seat];
        var first = (this.trickNo === 0);
        var out = [], i, c;

        if (this.trick.length === 0) {
            if (first) {
                // (a) Nguoi dan vong dau CHINH LA nguoi giu 2♣ nen nhanh nay luon
                // tra ve dung mot la. Van kiem tra indexOf de state hong cung
                // khong sinh ra nuoc bai khong ton tai.
                if (hand.indexOf(HeartsState.TWO_CLUBS) >= 0) return [HeartsState.TWO_CLUBS];
                return hand.slice();
            }
            // (b)
            if (this.heartsBroken) return hand.slice();
            for (i = 0; i < hand.length; i++) {
                if (((hand[i] / 13) | 0) !== HeartsState.SUIT_HEART) out.push(hand[i]);
            }
            return out.length ? out : hand.slice();
        }

        // (c)
        var led = (this.trick[0].card / 13) | 0;
        var same = TrickKit.followMoves(hand, led);
        if (!first) return same;

        // (d) Vong dau chat dan luon la chuon nen nhanh nay chi that su cat khi
        // dang XA (het chuon). Van chay chung mot duong cho ca hai truong hop —
        // it nhanh hon la it cho sai hon.
        for (i = 0; i < same.length; i++) {
            c = same[i];
            if (HeartsState.pointsOf(c) === 0) out.push(c);
        }
        return out.length ? out : same;
    },

    isLegal: function (seat, card) {
        var m = this.legalMoves(seat);
        return m.indexOf(card) >= 0;
    },

    /* ── danh mot la ────────────────────────────────────────────────────── */

    /**
     * Tra ve `{ ok, trickDone, winner, points, handDone, matchDone }`.
     * KHONG tu chay luot may — xem ghi chu dau file.
     */
    play: function (seat, card) {
        var res = { ok: false, trickDone: false, winner: -1, points: 0, handDone: false, matchDone: false };
        if (this.phase !== 'PLAY' || seat !== this.turn) return res;

        var hand = this.hands[seat];
        var k = hand.indexOf(card);
        if (k < 0) return res;
        if (!this.isLegal(seat, card)) return res;

        // Ghi "ghe nay trong chat X" TRUOC khi rut la khoi tay: noteVoid nhin vao
        // chat vua dan va la vua danh, khong nhin tay bai — nhung goi sau khi
        // splice thi trick da bi day them phan tu, lech tham so.
        TrickKit.noteVoid(this.voids, this.trick, seat, card);

        hand.splice(k, 1);
        this.trick.push({ seat: seat, card: card });
        TrickKit.notePlayed(this.ledger, card);

        // ─────────────────────────────────────────────────────────────────
        // PHA CO: CHI mot la chat co moi pha. **Q♠ KHONG pha co.**
        // Day la luat bi lam sai nhieu nhat trong cac ban Hearts cho. Neu ai do
        // them `|| card === QUEEN_SPADES` vao day thi sau khi ai do an Q♠, ca ban
        // se duoc dan co som hon luat that ca vai vong — doi han nhip cuoi van.
        // ─────────────────────────────────────────────────────────────────
        if (((card / 13) | 0) === HeartsState.SUIT_HEART) this.heartsBroken = true;

        res.ok = true;

        if (this.trick.length < 4) {
            this.turn = TrickKit.nextSeat(seat);
            return res;
        }

        // Du bon la: khong co chat chu (NO_TRUMP), la cao nhat cua chat dan an.
        var w = TrickKit.trickWinner(this.trick, TrickKit.NO_TRUMP);
        var i, p = 0;
        for (i = 0; i < 4; i++) {
            this.taken[w].push(this.trick[i].card);
            p += HeartsState.pointsOf(this.trick[i].card);
        }

        res.trickDone = true;
        res.winner = w;
        res.points = p;

        this.lastTrick = { cards: this.trick.slice(), winner: w, points: p };
        this.trickNo++;
        this.trick = [];
        this.leader = w;
        this.turn = w;

        if (this.trickNo >= HeartsState.NUM_TRICKS) {
            this.scoreHand();
            res.handDone = true;
            res.matchDone = (this.phase === 'MATCH_END');
        }
        return res;
    },

    /* ── cham diem ──────────────────────────────────────────────────────── */

    /** Diem phat `seat` da an TRONG van dang choi. Dung ca luc dang danh do. */
    pointsTaken: function (seat) {
        var t = this.taken[seat], p = 0, i;
        for (i = 0; i < t.length; i++) p += HeartsState.pointsOf(t[i]);
        return p;
    },

    /**
     * Bao nhieu la CO ma `seat` da om (khong tinh Q♠).
     *
     * Bang tong ket can rieng con so nay: mot dong "4 HEARTS +Q" noi ro diem o
     * dau ma ra. KHONG suy nguoc tu tong diem duoc — tong 13 vua co the la 13 la
     * co, vua co the la mot minh Q♠ (#580).
     */
    heartsTaken: function (seat) {
        var t = this.taken[seat], n = 0, i;
        for (i = 0; i < t.length; i++) {
            if (((t[i] / 13) | 0) === HeartsState.SUIT_HEART) n++;
        }
        return n;
    },

    /** `seat` co om Q♠ (13 diem) khong. */
    tookQueen: function (seat) {
        return this.taken[seat].indexOf(HeartsState.QUEEN_SPADES) >= 0;
    },

    /** So LA co diem ma `seat` da om. Dung de do "ai dang ban trang". */
    pointCardsTaken: function (seat) {
        var t = this.taken[seat], n = 0, i;
        for (i = 0; i < t.length; i++) if (HeartsState.pointsOf(t[i]) > 0) n++;
        return n;
    },

    /**
     * Cham diem het van. `raw` luon cong lai dung 26. `delta` la so THUC SU cong
     * vao bang diem — hai cai chi khac nhau khi co nguoi ban trang.
     */
    scoreHand: function () {
        var raw = [0, 0, 0, 0], hearts = [0, 0, 0, 0], queen = [0, 0, 0, 0], i, k;
        for (i = 0; i < 4; i++) {
            raw[i] = this.pointsTaken(i);
            hearts[i] = this.heartsTaken(i);
            queen[i] = this.tookQueen(i) ? 1 : 0;
        }

        var delta = raw.slice();
        var moon = -1, sun = -1;

        for (i = 0; i < 4; i++) {
            if (raw[i] === HeartsState.HAND_POINTS) { moon = i; break; }
        }

        if (moon >= 0) {
            // An tron ca 13 vong = ban MAT TROI. Tuy chon, mac dinh tat.
            if (this.shootSun && this.taken[moon].length === 52) sun = moon;

            if (this.oldMoon) {
                // Luat cu: nguoi ban duoc -26, ba nguoi kia khong doi.
                delta = [0, 0, 0, 0];
                delta[moon] = -HeartsState.HAND_POINTS;
            } else {
                // Mac dinh: nguoi ban 0, ba nguoi kia moi nguoi +26 (hoac +52).
                var pen = (sun >= 0) ? HeartsState.SUN_POINTS : HeartsState.HAND_POINTS;
                for (k = 0; k < 4; k++) delta[k] = (k === moon) ? 0 : pen;
            }
        }

        for (i = 0; i < 4; i++) this.score[i] += delta[i];

        this.lastHand = { raw: raw, delta: delta, hearts: hearts, queen: queen,
                          moon: moon, sun: sun, handNo: this.handNo };
        this.phase = 'HAND_END';
        this._checkMatchEnd();
    },

    _checkMatchEnd: function () {
        var i, hi = -1e9, lo = 1e9;
        for (i = 0; i < 4; i++) {
            if (this.score[i] > hi) hi = this.score[i];
            if (this.score[i] < lo) lo = this.score[i];
        }
        if (hi < this.target) return;

        // Tuy chon "xoa 100": dung dung moc thi diem ve 0 va danh tiep. O day chi
        // can hoan tran lai; viec xoa diem do tang goi cham diem xu ly rieng neu
        // sau nay bat co. Mac dinh TAT.
        if (this.eraseHundred && hi === this.target) return;

        this.winners = [];
        for (i = 0; i < 4; i++) if (this.score[i] === lo) this.winners.push(i);
        this.winner = this.winners[0];
        this.phase = 'MATCH_END';
    },

    /** Cho tang hien thi: nguoi choi (ghe 0) co nam trong nhom thang khong. */
    playerWon: function () {
        return this.winners.indexOf(0) >= 0;
    },

    /* ── luu / doc lai ──────────────────────────────────────────────────── */

    serialize: function () {
        var i, tr = [];
        for (i = 0; i < this.trick.length; i++) tr.push([this.trick[i].seat, this.trick[i].card]);
        return {
            v: 1,
            seed: this.seed,
            rngS: this.rng.s,
            target: this.target,
            oldMoon: this.oldMoon,
            shootSun: this.shootSun,
            eraseHundred: this.eraseHundred,
            score: this.score.slice(),
            handNo: this.handNo,
            phase: this.phase,
            hands: [this.hands[0].slice(), this.hands[1].slice(), this.hands[2].slice(), this.hands[3].slice()],
            passBuf: [
                this.passBuf[0] ? this.passBuf[0].slice() : null,
                this.passBuf[1] ? this.passBuf[1].slice() : null,
                this.passBuf[2] ? this.passBuf[2].slice() : null,
                this.passBuf[3] ? this.passBuf[3].slice() : null
            ],
            taken: [this.taken[0].slice(), this.taken[1].slice(), this.taken[2].slice(), this.taken[3].slice()],
            broken: this.heartsBroken,
            leader: this.leader,
            turn: this.turn,
            trick: tr,
            trickNo: this.trickNo,
            winner: this.winner,
            winners: this.winners.slice()
        };
    },

    /**
     * Doc lai ban luu. Tra ve false neu ban luu khong dung dinh dang — GOI PHAI
     * kiem tra gia tri tra ve va mo van moi khi false, dung de state nua chung.
     */
    restore: function (d) {
        if (!d || d.v !== 1) return false;
        try {
            var i;
            this.seed = d.seed;
            this.rng = new CardRng(d.seed);
            this.rng.s = d.rngS;
            this.target = d.target;
            this.oldMoon = !!d.oldMoon;
            this.shootSun = !!d.shootSun;
            this.eraseHundred = !!d.eraseHundred;
            this.score = d.score.slice();
            this.handNo = d.handNo;
            this.phase = d.phase;
            this.hands = [d.hands[0].slice(), d.hands[1].slice(), d.hands[2].slice(), d.hands[3].slice()];
            this.passBuf = [
                d.passBuf[0] ? d.passBuf[0].slice() : null,
                d.passBuf[1] ? d.passBuf[1].slice() : null,
                d.passBuf[2] ? d.passBuf[2].slice() : null,
                d.passBuf[3] ? d.passBuf[3].slice() : null
            ];
            this.taken = [d.taken[0].slice(), d.taken[1].slice(), d.taken[2].slice(), d.taken[3].slice()];
            this.heartsBroken = !!d.broken;
            this.leader = d.leader;
            this.turn = d.turn;
            this.trickNo = d.trickNo;
            this.winner = (d.winner === undefined) ? -1 : d.winner;
            this.winners = d.winners ? d.winners.slice() : [];
            this.lastHand = null;
            this.lastTrick = null;

            this.trick = [];
            for (i = 0; i < d.trick.length; i++) {
                this.trick.push({ seat: d.trick[i][0], card: d.trick[i][1] });
            }

            // So dem KHONG luu ma DUNG LAI tu la da ra: mot ban luu cu (sinh boi
            // ban app truoc) co the thieu truong dem, va bot doc so dem sai thi
            // no danh nhu bi mu mot nua — loi khong ai bat duoc bang mat.
            this.ledger = TrickKit.newLedger();
            this.voids = TrickKit.newVoids();
            var s, j;
            for (s = 0; s < 4; s++) {
                for (j = 0; j < this.taken[s].length; j++) TrickKit.notePlayed(this.ledger, this.taken[s][j]);
            }
            for (i = 0; i < this.trick.length; i++) TrickKit.notePlayed(this.ledger, this.trick[i].card);

            // `voids` KHONG dung lai duoc: no la "cho ai cung thay ghe do da bo
            // mot chat", ma ban luu khong giu thu tu tung vong. De TRONG het.
            //
            // Co nguoi se muon suy nguoc tu tay bai (`!hasSuit(hands[s], j)`) —
            // DUNG. Lam the la bot biet ca nhung chat ma ghe kia von KHONG DUOC
            // CHIA, tuc nhin trom bai, va no chi xay ra sau khi doc ban luu nen
            // bot bong nhien danh khac han giua chung tran. Thieu thong tin thi
            // bot chi choi kem hon vai vong roi tu dem lai duoc.
            return true;
        } catch (e) {
            return false;
        }
    }
};

// Cho tools/hearts-sim.js require() thang duoi node.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HeartsState: HeartsState };
}
