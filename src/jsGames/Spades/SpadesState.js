/**
 * Spades — SpadesState.js — TOÀN BỘ luật, không một dòng `cc`.
 *
 * `tools/spades-sim.js` require() thẳng file này để chạy 20.000 ván dưới node.
 * Thêm cc.log vào đây là bộ mô phỏng chết ngay dòng đầu — và tệ hơn, là mở
 * đường cho luật ở game và luật ở tool tách làm hai bản (CardDefs.js đã dặn).
 *
 * ── BỐN CHỖ NGỒI, HAI PHE CỐ ĐỊNH ────────────────────────────────────────
 *
 *        2 Bắc  (đồng đội)
 *   3 Tây            1 Đông
 *        0 Nam  (người chơi)
 *
 * Đi theo chiều kim đồng hồ 0 -> 1 -> 2 -> 3. Phe = seat % 2, nên 0+2 là phe 0
 * (người chơi và đồng đội), 1+3 là phe 1. Ngồi xen kẽ như vậy là luật Spades,
 * không phải lựa chọn hiển thị: hai người cùng phe không bao giờ đánh liền
 * nhau, nên "đồng đội đã ăn vòng rồi thì mình nhả" mới là một nước có nghĩa.
 *
 * ── HAI CÁI BẪY CỦA LUẬT SPADES, ĐỪNG "SỬA" CHÚNG ────────────────────────
 *
 * 1. BAG. Ăn nhiều hơn cược KHÔNG phải là tốt. Mỗi vòng dư là 1 bag, +1 điểm,
 *    nhưng bag CỘNG DỒN cả trận: đủ 10 bag thì -100 điểm và trừ 10 bag khỏi
 *    sổ. Đây là thứ làm Spades không phải "ăn càng nhiều càng thắng" — nó bắt
 *    người chơi cố tình THẢ vòng. Bỏ cơ chế này đi là còn lại một game đánh
 *    bài nhạt.
 *
 * 2. NIL. Người cược Nil (0 vòng) được ±100 điểm RIÊNG, không cộng vào cược
 *    của phe. Nhưng vòng mà họ lỡ ăn thì VẪN tính vào tổng vòng của phe. Nghĩa
 *    là Nil hỏng ăn hai lần: mất 100 điểm, lại còn đẩy phe vượt cược thành bag.
 *    Đúng luật, và là chỗ hay bị code sai nhất.
 */

var SpadesState = function (opts) {
    opts = opts || {};

    this.seed = opts.seed | 0;
    this.rng = new CardRng(this.seed);

    this.target = opts.target || 500;
    this.allowBlindNil = (opts.allowBlindNil === undefined) ? true : !!opts.allowBlindNil;

    this.teamScore = [0, 0];
    this.teamBags = [0, 0];

    // Người chia ván đầu. Vòng cược và vòng dẫn đều bắt đầu từ BÊN TRÁI người
    // chia, nên đổi người chia mỗi ván là cách duy nhất để không ai được lợi
    // thế "nói cược sau cùng" mãi.
    this.dealer = opts.dealer === undefined ? 3 : (opts.dealer | 0);

    this.handNo = 0;
    this.phase = 'MATCH_END';   // newHand() sẽ đẩy sang BID
    this.winnerTeam = -1;

    this.newHand();
};

SpadesState.SUIT_TRUMP = 3;         // ♠ — CardDefs.SUIT_SPADE
SpadesState.NUM_TRICKS = 13;
// 21/09 (anh chot: chu luat phai tu khop code): diem moi vong da dat cung
// la hang so co ten - bang RULES doc tu day.
SpadesState.TRICK_PTS = 10;
SpadesState.BAG_LIMIT = 10;
SpadesState.BAG_PENALTY = 100;
SpadesState.NIL_BONUS = 100;
SpadesState.BLIND_BONUS = 200;
SpadesState.BLIND_BEHIND = 100;     // chỉ được Blind Nil khi phe đang thua >= 100
SpadesState.LOSE_FLOOR = -200;      // chạm mốc này là thua ngay lập tức

SpadesState.teamOf = function (seat) { return seat & 1; };
SpadesState.partnerOf = function (seat) { return (seat + 2) & 3; };

SpadesState.prototype = {

    /* ── VÁN MỚI ──────────────────────────────────────────────────────── */

    newHand: function () {
        this.dealer = (this.dealer + 1) & 3;
        this.handNo++;

        this.hands = TrickKit.deal(this.rng);

        this.bids = [-1, -1, -1, -1];       // -1 = chưa cược; 0 = Nil
        this.blindNil = [false, false, false, false];
        this.tricksWon = [0, 0, 0, 0];

        this.spadesBroken = false;
        this.trick = [];
        this.trickNo = 0;

        this.voids = TrickKit.newVoids();
        this.ledger = TrickKit.newLedger();

        // Cả cược lẫn dẫn vòng đầu đều bắt đầu từ bên trái người chia.
        this.leader = (this.dealer + 1) & 3;
        this.turn = this.leader;

        this.phase = 'BID';
        this.lastHand = null;
    },

    /* ── ĐẶT CƯỢC ─────────────────────────────────────────────────────── */

    /**
     * Phe `team` có được phép Blind Nil không.
     *
     * Chỉ khi ĐANG THUA >= 100 điểm. Không có ràng buộc này thì Blind Nil là
     * một cú tung đồng xu ±200 mà ai cũng gọi mỗi ván; có ràng buộc thì nó
     * đúng nghĩa nước liều của kẻ đang thua — cái làm ván 500 điểm còn kịch
     * tính đến phút cuối.
     */
    canBlindNil: function (seat) {
        if (!this.allowBlindNil) return false;
        var t = SpadesState.teamOf(seat);
        return (this.teamScore[1 - t] - this.teamScore[t]) >= SpadesState.BLIND_BEHIND;
    },

    /** Cược đã nói ra tới lúc này. Người cược sau NGHE được người cược trước. */
    bidsSoFar: function () {
        var n = 0, i;
        for (i = 0; i < 4; i++) if (this.bids[i] >= 0) n += this.bids[i];
        return n;
    },

    placeBid: function (seat, bid, blind) {
        if (this.phase !== 'BID' || seat !== this.turn) return false;
        bid = bid | 0;
        if (bid < 0 || bid > 13) return false;
        if (blind && (bid !== 0 || !this.canBlindNil(seat))) return false;

        this.bids[seat] = bid;
        this.blindNil[seat] = !!blind;

        if (this._allBid()) {
            this.phase = 'PLAY';
            // Người dẫn vòng ĐẦU là bên trái người chia — tức đúng người nói
            // cược đầu tiên, nên `leader` không đổi. Đừng để nó là `turn` sau
            // vòng cược: `turn` lúc đó đã quay đủ một vòng về lại chỗ cũ, đúng
            // giá trị nhưng đúng vì tình cờ.
            this.turn = this.leader;
        } else {
            this.turn = TrickKit.nextSeat(this.turn);
        }
        return true;
    },

    _allBid: function () {
        for (var i = 0; i < 4; i++) if (this.bids[i] < 0) return false;
        return true;
    },

    /**
     * Cược của PHE — chỉ cộng cược của người KHÔNG Nil.
     * Xem bẫy số 2 ở đầu file: Nil nằm ngoài hợp đồng của phe.
     */
    teamBid: function (team) {
        var a = team, b = team + 2;
        var n = 0;
        if (this.bids[a] > 0) n += this.bids[a];
        if (this.bids[b] > 0) n += this.bids[b];
        return n;
    },

    isNil: function (seat) { return this.bids[seat] === 0; },

    /**
     * Đổi 2 lá với đồng đội sau khi Blind Nil (luật phổ thông).
     * Gọi ngay sau vòng cược, trước khi dẫn lá đầu.
     */
    blindSwap: function (seat, giveCards, partnerGives) {
        var p = SpadesState.partnerOf(seat), i, k;
        for (i = 0; i < giveCards.length; i++) {
            k = this.hands[seat].indexOf(giveCards[i]);
            if (k < 0) return false;
            this.hands[seat].splice(k, 1);
            this.hands[p].push(giveCards[i]);
        }
        for (i = 0; i < partnerGives.length; i++) {
            k = this.hands[p].indexOf(partnerGives[i]);
            if (k < 0) return false;
            this.hands[p].splice(k, 1);
            this.hands[seat].push(partnerGives[i]);
        }
        TrickKit.sortHand(this.hands[seat]);
        TrickKit.sortHand(this.hands[p]);
        return true;
    },

    /* ── LUẬT ĐÁNH ────────────────────────────────────────────────────── */

    /**
     * Những lá `seat` được phép đánh lúc này.
     *
     * MỘT HÀM DUY NHẤT cho cả bot lẫn người chơi. Giao diện làm mờ những lá
     * KHÔNG nằm trong mảng này, nên luật hiện ra trên lá bài trước khi chạm chứ
     * không phải một câu báo lỗi sau khi chạm. Viết luật hai lần — một cho bot,
     * một để kiểm cú chạm — là mở đường cho hai bản lệch nhau.
     */
    legalMoves: function (seat) {
        var hand = this.hands[seat];

        if (this.trick.length > 0)
            return TrickKit.followMoves(hand, (this.trick[0].card / 13) | 0);

        // ĐANG DẪN: chưa "phá bích" thì không được dẫn ♠.
        if (this.spadesBroken) return hand.slice();
        var out = [], i;
        for (i = 0; i < hand.length; i++)
            if (((hand[i] / 13) | 0) !== SpadesState.SUIT_TRUMP) out.push(hand[i]);
        // Chỉ còn toàn bích thì được dẫn bích — và chính lúc đó bích cũng coi
        // như đã phá, không thì ván sẽ khoá cứng.
        return out.length ? out : hand.slice();
    },

    isLegal: function (seat, card) {
        var m = this.legalMoves(seat);
        return m.indexOf(card) >= 0;
    },

    /**
     * Đánh một lá. Trả về mô tả chuyện vừa xảy ra để tầng hiển thị diễn hoạt:
     *   { ok, trickDone, winner, handDone, matchDone }
     *
     * KHÔNG tự chạy tiếp lượt bot ở đây. Tầng hiển thị phải được quyền chèn
     * hoạt cảnh giữa hai nước; luật mà tự chạy hết ván thì màn hình chỉ kịp
     * thấy kết quả.
     */
    play: function (seat, card) {
        if (this.phase !== 'PLAY' || seat !== this.turn) return { ok: false };
        var hand = this.hands[seat];
        var k = hand.indexOf(card);
        if (k < 0 || !this.isLegal(seat, card)) return { ok: false };

        TrickKit.noteVoid(this.voids, this.trick, seat, card);
        hand.splice(k, 1);
        this.trick.push({ seat: seat, card: card });
        TrickKit.notePlayed(this.ledger, card);

        // "Phá bích": đánh ♠ ra khi KHÔNG phải mình dẫn (tức cắt chủ hoặc nhả
        // bích vì hết chất), hoặc dẫn bích vì trong tay chỉ còn bích.
        if (((card / 13) | 0) === SpadesState.SUIT_TRUMP) this.spadesBroken = true;

        var res = { ok: true, trickDone: false, winner: -1,
                    handDone: false, matchDone: false };

        if (this.trick.length < 4) {
            this.turn = TrickKit.nextSeat(seat);
            return res;
        }

        var w = TrickKit.trickWinner(this.trick, SpadesState.SUIT_TRUMP);
        this.tricksWon[w]++;
        res.trickDone = true;
        res.winner = w;

        this.trickNo++;
        this.trick = [];
        this.leader = w;
        this.turn = w;

        if (this.trickNo >= SpadesState.NUM_TRICKS) {
            this.scoreHand();
            res.handDone = true;
            res.matchDone = (this.phase === 'MATCH_END');
        }
        return res;
    },

    /* ── TÍNH ĐIỂM ────────────────────────────────────────────────────── */

    /**
     * Chốt điểm cuối ván. Ghi lại chi tiết vào `this.lastHand` để bảng tổng kết
     * hiện được TỪNG dòng cộng trừ — người chơi phải nhìn thấy vì sao mất 100
     * điểm, không thì cơ chế bag chỉ giống một quả phạt ngẫu nhiên.
     */
    scoreHand: function () {
        var det = { rows: [[], []], delta: [0, 0], bagPenalty: [false, false] };

        for (var t = 0; t < 2; t++) {
            var a = t, b = t + 2;
            var bid = this.teamBid(t);
            var won = this.tricksWon[a] + this.tricksWon[b];
            var d = 0;

            // Bẫy số 2: vòng người Nil lỡ ăn VẪN nằm trong `won`.
            if (won >= bid) {
                d += bid * SpadesState.TRICK_PTS + (won - bid);
                // 'made' TRƯỚC 'bag': thứ tự trong `rows` là thứ tự đọc trên bảng
                // tổng kết. Đo trên máy, ván 3 hiện 'BAGS +2' rồi mới tới 'MADE 3
                // (TOOK 5)' — đọc như bị dôi bag trước khi biết có giữ được hợp
                // đồng hay không, mà bag CHỈ tồn tại vì hợp đồng đã giữ được.
                det.rows[t].push({ k: 'made', v: bid * SpadesState.TRICK_PTS, bid: bid, won: won });
                if (won - bid > 0) {
                    this.teamBags[t] += (won - bid);
                    det.rows[t].push({ k: 'bag', v: won - bid });
                }
            } else {
                d -= bid * SpadesState.TRICK_PTS;
                det.rows[t].push({ k: 'set', v: -bid * SpadesState.TRICK_PTS, bid: bid, won: won });
            }

            // Nil tính RIÊNG cho từng người, sau hợp đồng của phe.
            var seats = [a, b], i, s;
            for (i = 0; i < 2; i++) {
                s = seats[i];
                if (!this.isNil(s)) continue;
                var bonus = this.blindNil[s] ? SpadesState.BLIND_BONUS : SpadesState.NIL_BONUS;
                if (this.tricksWon[s] === 0) {
                    d += bonus;
                    det.rows[t].push({ k: 'nil', v: bonus, seat: s, blind: this.blindNil[s] });
                } else {
                    d -= bonus;
                    det.rows[t].push({ k: 'nilFail', v: -bonus, seat: s, blind: this.blindNil[s] });
                }
            }

            // Phạt bag SAU cùng: 10 bag là -100 và TRỪ 10 khỏi sổ, không xoá về
            // 0. Xoá về 0 là tha cho những bag dôi ra — người chơi giỏi sẽ cố
            // tình ôm 9 bag rồi ăn thêm 5 vòng miễn phí.
            while (this.teamBags[t] >= SpadesState.BAG_LIMIT) {
                this.teamBags[t] -= SpadesState.BAG_LIMIT;
                d -= SpadesState.BAG_PENALTY;
                det.bagPenalty[t] = true;
                det.rows[t].push({ k: 'bagPenalty', v: -SpadesState.BAG_PENALTY });
            }

            this.teamScore[t] += d;
            det.delta[t] = d;
        }

        this.lastHand = det;
        this.phase = 'HAND_END';
        this._checkMatchEnd();
    },

    _checkMatchEnd: function () {
        var s0 = this.teamScore[0], s1 = this.teamScore[1];

        // Chạm đáy là thua ngay, kiểm TRƯỚC mốc thắng: một ván vừa đẩy mình
        // xuống -200 vừa đẩy đối thủ qua 500 thì đối thủ thắng, không hoà.
        if (s0 <= SpadesState.LOSE_FLOOR || s1 <= SpadesState.LOSE_FLOOR) {
            this.winnerTeam = (s0 <= SpadesState.LOSE_FLOOR) ? 1 : 0;
            if (s0 <= SpadesState.LOSE_FLOOR && s1 <= SpadesState.LOSE_FLOOR)
                this.winnerTeam = (s0 > s1) ? 0 : 1;
            this.phase = 'MATCH_END';
            return;
        }

        if (s0 < this.target && s1 < this.target) return;
        // Bằng điểm ở mốc thắng: đánh thêm một ván nữa, không chia đôi.
        if (s0 === s1) return;
        this.winnerTeam = (s0 > s1) ? 0 : 1;
        this.phase = 'MATCH_END';
    },

    /* ── LƯU GIỮA VÁN ─────────────────────────────────────────────────── */

    /**
     * BẮT BUỘC lưu sau MỖI vòng (03-SPADES.md §4).
     *
     * Một ván Spades chạy 8-13 phút. Người chơi bị gọi điện thoại, hệ điều
     * hành giết app, quay lại thấy ván bay sạch — đó là lần cuối họ mở game.
     * Klondike/TriPeaks không cần cái này vì ván ngắn; Spades thì cần.
     *
     * Chỉ chép SỐ, không chép hàm — chuỗi này đi thẳng vào localStorage.
     */
    serialize: function () {
        return {
            v: 1,
            seed: this.seed, rngS: this.rng.s,
            target: this.target, allowBlindNil: this.allowBlindNil,
            dealer: this.dealer, handNo: this.handNo,
            hands: [this.hands[0].slice(), this.hands[1].slice(),
                    this.hands[2].slice(), this.hands[3].slice()],
            bids: this.bids.slice(), blindNil: this.blindNil.slice(),
            tricksWon: this.tricksWon.slice(),
            spadesBroken: this.spadesBroken,
            leader: this.leader, turn: this.turn,
            trick: this.trick.map(function (e) { return [e.seat, e.card]; }),
            trickNo: this.trickNo,
            teamScore: this.teamScore.slice(), teamBags: this.teamBags.slice(),
            voids: this.voids.map(function (r) { return r.slice(); }),
            seen: this.ledger.seen.slice(),
            phase: this.phase, winnerTeam: this.winnerTeam
        };
    },

    /** Trả về false nếu bản lưu hỏng/khác phiên bản — gọi phải tự chia ván mới. */
    restore: function (d) {
        if (!d || d.v !== 1 || !d.hands || d.hands.length !== 4) return false;
        try {
            this.seed = d.seed | 0;
            this.rng = new CardRng(this.seed);
            this.rng.s = d.rngS | 0;
            this.target = d.target || 500;
            // 09/11/2026: mốc trận 500 -> 300 (SpadesDefs.MATCH_TARGET). Bàn đang dở lưu mốc cũ thì hạ về mốc mới,
            // không thì người đang chơi dở vẫn phải đánh tới 500.
            if (typeof SpadesDefs !== 'undefined' && SpadesDefs.MATCH_TARGET && this.target > SpadesDefs.MATCH_TARGET)
                this.target = SpadesDefs.MATCH_TARGET;
            this.allowBlindNil = !!d.allowBlindNil;
            this.dealer = d.dealer | 0;
            this.handNo = d.handNo | 0;
            this.hands = [d.hands[0].slice(), d.hands[1].slice(),
                          d.hands[2].slice(), d.hands[3].slice()];
            this.bids = d.bids.slice();
            this.blindNil = d.blindNil.slice();
            this.tricksWon = d.tricksWon.slice();
            this.spadesBroken = !!d.spadesBroken;
            this.leader = d.leader | 0;
            this.turn = d.turn | 0;
            this.trick = (d.trick || []).map(function (e) {
                return { seat: e[0], card: e[1] };
            });
            this.trickNo = d.trickNo | 0;
            this.teamScore = d.teamScore.slice();
            this.teamBags = d.teamBags.slice();
            this.voids = d.voids.map(function (r) { return r.slice(); });

            // Sổ bài dựng LẠI từ mảng seen chứ không tin số đếm trong bản lưu:
            // hai trường rời nhau thì chỉ cần một lần ghi hụt là bot đếm sai cả
            // ván mà không có dấu hiệu gì.
            this.ledger = TrickKit.newLedger();
            for (var i = 0; i < 52; i++)
                if (d.seen && d.seen[i]) TrickKit.notePlayed(this.ledger, i);

            this.phase = d.phase || 'PLAY';
            this.winnerTeam = (d.winnerTeam === undefined) ? -1 : d.winnerTeam;
            this.lastHand = null;
            return true;
        } catch (e) {
            return false;
        }
    }
};

// CardKit dùng biến toàn cục thuần (CardBot.js gọi thẳng `CardRng` mà không
// import). File này cũng vậy: nó KHÔNG require gì, người gọi phải nạp
// CardDefs/TrickKit trước — `tools/spades-sim.js` làm đúng thứ tự đó, giống
// tools/gin-sim.js. Require chéo trong này là đổi luật nạp của cả nhóm.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SpadesState: SpadesState };
}
