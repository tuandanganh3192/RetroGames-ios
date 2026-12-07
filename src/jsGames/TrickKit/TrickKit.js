/**
 * TrickKit — TrickKit.js — khung ĐÁNH THEO CHẤT dùng chung cho Spades/Hearts.
 *
 * VÌ SAO TÁCH RA MỘT THƯ MỤC RIÊNG THAY VÌ NHÉT VÀO SpadesState:
 *
 * Hearts (05-HEARTS.md) dùng lại khoảng 70% phần này: cũng 4 người, cũng 13
 * vòng, cũng "bắt buộc theo chất", cũng "ai cao nhất chất dẫn thì ăn", cũng cần
 * bảng chất-rỗng và sổ bài đã ra để bot đếm. Khác nhau chỉ ở HAI chỗ: Spades có
 * quân át chủ cố định (♠) và có đặt cược; Hearts không có chủ và tính điểm âm.
 *
 * Nếu viết luật ăn vòng bên trong SpadesState thì đến lúc làm Hearts sẽ chép
 * sang — và hai bản chép sẽ lệch nhau. Bài học đã trả giá ở King Match (#420,
 * #424: bộ mô phỏng và game không cùng luật, phải cân lại bot hai lượt) và đã
 * được ghi thành nguyên tắc ở đầu CardDefs.js.
 *
 * File này KHÔNG chạm `cc` một dòng nào. `tools/spades-sim.js` require() thẳng
 * nó dưới node. Không thêm cc.log, không thêm cc.color vào đây.
 *
 * ── SỨC MẠNH LÁ BÀI: DÙNG power(), TUYỆT ĐỐI KHÔNG rankOf() ───────────────
 *
 * CardDefs mã hoá rank 0 = A, 1 = 2, ..., 12 = K. Đó là thứ tự để TRA ATLAS,
 * không phải thứ tự để SO SÁNH. Ở mọi game đánh theo chất thì A là lá MẠNH
 * NHẤT (2 < 3 < ... < K < A), nên so bằng `rankOf` là con Át thành lá yếu nhất
 * bàn: bot vứt Át đi vì tưởng nó vô dụng, người chơi đánh Át ra lại bị lá 2 ăn.
 * Bản thiết kế 03-SPADES.md §1 có đoạn mã mẫu dùng `rankOf` — đó là lỗi trong
 * tài liệu, đã sửa ở đây và ghi lại vào docs/GAMES/Spades.md.
 */

var TrickKit = {

    /** Không có chất chủ (Hearts). Truyền vào chỗ nào cần `trump`. */
    NO_TRUMP: -1,

    NUM_SEATS: 4,
    NUM_SUITS: 4,

    /**
     * Sức mạnh so sánh trong CÙNG một chất: 2 -> 1, ..., K -> 12, A -> 13.
     * Đây là hàm được gọi nhiều nhất cả nhóm (mỗi nước bot đều duyệt cả tay),
     * nên viết bằng phép chia số nguyên để nó inline được, không tra mảng.
     */
    power: function (c) { var r = c % 13; return r === 0 ? 13 : r; },

    suitOf: function (c) { return (c / 13) | 0; },

    nextSeat: function (seat) { return (seat + 1) % 4; },

    /* ── chia bài ─────────────────────────────────────────────────────── */

    /**
     * Chia hết 52 lá cho 4 chỗ, mỗi chỗ 13 lá, đã xếp sẵn để hiện lên tay.
     * `rng` là CardRng (có hạt giống) — không dùng Math.random ở tầng luật.
     */
    deal: function (rng) {
        var deck = rng.deck();
        var hands = [[], [], [], []];
        for (var i = 0; i < 52; i++) hands[i & 3].push(deck[i]);
        for (var s = 0; s < 4; s++) TrickKit.sortHand(hands[s]);
        return hands;
    },

    /**
     * Xếp tay bài theo thứ tự HIỆN LÊN MÀN: ♠ ♥ ♦ ♣, trong mỗi chất thì lá mạnh
     * nằm trước. Chủ (♠) đứng ngoài cùng bên trái vì đó là chất người chơi phải
     * đếm liên tục; hai chất đỏ xen giữa hai chất đen để mắt tách nhóm được.
     *
     * Xếp TẠI CHỖ và trả về chính mảng đó, giống CardRng.shuffle.
     */
    sortHand: function (hand) {
        hand.sort(function (a, b) {
            var sa = TrickKit.SUIT_ORDER[(a / 13) | 0];
            var sb = TrickKit.SUIT_ORDER[(b / 13) | 0];
            if (sa !== sb) return sa - sb;
            // 29/09 (anh chot): trong mot chat xep TANG DAN (2 -> A), khong giam nua.
            return TrickKit.power(a) - TrickKit.power(b);
        });
        return hand;
    },

    // Chỉ số hiển thị của từng chất (mảng theo suit index ♣ ♦ ♥ ♠): 29/09 anh chốt
    // thứ tự trái -> phải là BÍCH, TÉP, RÔ, CƠ.
    SUIT_ORDER: [1, 2, 3, 0],

    /* ── truy vấn tay bài ─────────────────────────────────────────────── */

    /** Mọi lá thuộc `suit` trong tay. Mảng MỚI mỗi lần gọi. */
    cardsOfSuit: function (hand, suit) {
        var out = [], i;
        for (i = 0; i < hand.length; i++)
            if (((hand[i] / 13) | 0) === suit) out.push(hand[i]);
        return out;
    },

    hasSuit: function (hand, suit) {
        for (var i = 0; i < hand.length; i++)
            if (((hand[i] / 13) | 0) === suit) return true;
        return false;
    },

    countSuits: function (hand) {
        var n = [0, 0, 0, 0], i;
        for (i = 0; i < hand.length; i++) n[(hand[i] / 13) | 0]++;
        return n;
    },

    /** Lá mạnh nhất / yếu nhất trong một mảng lá. -1 nếu mảng rỗng. */
    highest: function (cards) {
        var best = -1, i;
        for (i = 0; i < cards.length; i++)
            if (best < 0 || TrickKit.power(cards[i]) > TrickKit.power(best)) best = cards[i];
        return best;
    },

    lowest: function (cards) {
        var best = -1, i;
        for (i = 0; i < cards.length; i++)
            if (best < 0 || TrickKit.power(cards[i]) < TrickKit.power(best)) best = cards[i];
        return best;
    },

    /**
     * Lá NHỎ NHẤT trong `cards` mà vẫn hơn `beat` (cùng chất). -1 nếu không có.
     * Đây là nước đi đúng của mọi game đánh theo chất khi cần ăn vòng: ăn bằng
     * lá vừa đủ, giữ lá to cho vòng sau.
     */
    minWinner: function (cards, beat) {
        var p = TrickKit.power(beat), best = -1, i, q;
        for (i = 0; i < cards.length; i++) {
            q = TrickKit.power(cards[i]);
            if (q <= p) continue;
            if (best < 0 || q < TrickKit.power(best)) best = cards[i];
        }
        return best;
    },

    /**
     * Lá TO NHẤT trong `cards` mà vẫn THUA `beat`. -1 nếu lá nào cũng ăn.
     * Dùng để nhả vòng có chủ ý: Spades tránh bag, Hearts tránh ăn điểm.
     */
    maxLoser: function (cards, beat) {
        var p = TrickKit.power(beat), best = -1, i, q;
        for (i = 0; i < cards.length; i++) {
            q = TrickKit.power(cards[i]);
            if (q >= p) continue;
            if (best < 0 || q > TrickKit.power(best)) best = cards[i];
        }
        return best;
    },

    /* ── luật ăn vòng ─────────────────────────────────────────────────── */

    /**
     * Những lá được phép đánh khi ĐANG THEO (vòng đã có lá dẫn).
     *
     * Luật chung của cả Spades và Hearts: còn chất dẫn thì BẮT BUỘC theo chất;
     * hết chất dẫn thì đánh gì cũng được. Hearts chồng thêm ràng buộc riêng
     * (vòng đầu không được nhả ♥ hay Q♠) — việc đó do HeartsState lọc tiếp trên
     * kết quả của hàm này, không nhồi vào đây.
     */
    followMoves: function (hand, ledSuit) {
        var same = TrickKit.cardsOfSuit(hand, ledSuit);
        return same.length ? same : hand.slice();
    },

    /**
     * Ai ăn vòng này.
     *
     * `trick` là mảng {seat, card} theo đúng thứ tự đánh, phần tử 0 là lá dẫn.
     * `trump` là chất chủ, hoặc TrickKit.NO_TRUMP nếu game không có chủ.
     *
     * Có chủ trong vòng thì lá chủ cao nhất ăn. Không có chủ thì lá cao nhất
     * CỦA CHẤT DẪN ăn. Lá khác chất mà không phải chủ thì KHÔNG BAO GIỜ ăn, kể
     * cả con Át — đây là chỗ người mới hay tưởng game tính sai, nên viết rõ
     * bằng một nhánh riêng chứ không để nó là hệ quả ngầm của phép so sánh.
     */
    trickWinner: function (trick, trump) {
        var ledSuit = (trick[0].card / 13) | 0;
        var best = trick[0];
        var bs = ledSuit;
        for (var i = 1; i < trick.length; i++) {
            var e = trick[i];
            var s = (e.card / 13) | 0;
            if (s === bs) {
                if (TrickKit.power(e.card) > TrickKit.power(best.card)) best = e;
            } else if (trump >= 0 && s === trump && bs !== trump) {
                best = e;   // cắt chủ: ăn bất kể to nhỏ
                bs = s;
            }
            // khác chất, không phải chủ: bỏ qua
        }
        return best.seat;
    },

    /* ── bảng CHẤT RỖNG ───────────────────────────────────────────────── */

    /**
     * voids[seat][suit] = true khi CHẮC CHẮN chỗ đó đã hết chất ấy.
     *
     * Suy ra được vì luật bắt buộc theo chất: ai không theo chất dẫn thì hết
     * chất đó, không có ngoại lệ. Đây là thông tin RẺ NHẤT và MẠNH NHẤT cho
     * bot — biết đối thủ hết ♦ là biết dẫn ♦ sẽ bị cắt chủ. Không cần Monte
     * Carlo mới suy được điều đó.
     */
    newVoids: function () {
        return [[false, false, false, false], [false, false, false, false],
                [false, false, false, false], [false, false, false, false]];
    },

    /** Gọi ngay sau khi một lá được đánh vào vòng đang mở. */
    noteVoid: function (voids, trick, seat, card) {
        if (trick.length === 0) return;              // lá dẫn không nói gì
        var ledSuit = (trick[0].card / 13) | 0;
        if (((card / 13) | 0) !== ledSuit) voids[seat][ledSuit] = true;
    },

    /* ── SỔ BÀI ĐÃ RA ─────────────────────────────────────────────────── */

    /**
     * Sổ bài: 52 ô boolean. Cộng với tay mình là biết CHÍNH XÁC lá nào còn
     * ngoài kia — ở game 4 người chia hết bộ, không có bài chờ, thông tin này
     * là tuyệt đối chứ không phải xác suất.
     */
    newLedger: function () {
        var a = [], i;
        for (i = 0; i < 52; i++) a.push(false);
        return { seen: a, bySuit: [0, 0, 0, 0], count: 0 };
    },

    notePlayed: function (led, card) {
        if (led.seen[card]) return;
        led.seen[card] = true;
        led.bySuit[(card / 13) | 0]++;
        led.count++;
    },

    /** Số lá của một chất còn nằm ở tay BA chỗ kia. */
    outstandingInSuit: function (led, hand, suit) {
        var mine = 0, i;
        for (i = 0; i < hand.length; i++) if (((hand[i] / 13) | 0) === suit) mine++;
        return 13 - led.bySuit[suit] - mine;
    },

    /**
     * `card` có phải lá MẠNH NHẤT còn sống của chất nó không?
     *
     * Đây là câu hỏi thay cho cả một cây tìm kiếm: nắm lá mạnh nhất còn sống
     * của chất dẫn là chắc chắn ăn một vòng (khi không ai cắt chủ). Bot dùng nó
     * để đặt cược và để chọn lá dẫn, thay vì mô phỏng hàng nghìn ván.
     */
    isTopRemaining: function (led, hand, card) {
        var suit = (card / 13) | 0, p = TrickKit.power(card), i, c;
        for (i = 0; i < 13; i++) {
            c = suit * 13 + i;
            if (c === card || led.seen[c]) continue;
            if (TrickKit.power(c) > p) {
                // Lá to hơn còn sống, nhưng nếu nó nằm trong tay MÌNH thì vẫn coi
                // như mình đang nắm đầu chất.
                if (hand.indexOf(c) < 0) return false;
            }
        }
        return true;
    },

    /** Số lá mạnh hơn `card` (cùng chất) còn nằm ở tay ba chỗ kia. */
    higherOutstanding: function (led, hand, card) {
        var suit = (card / 13) | 0, p = TrickKit.power(card), n = 0, i, c;
        for (i = 0; i < 13; i++) {
            c = suit * 13 + i;
            if (c === card || led.seen[c]) continue;
            if (TrickKit.power(c) > p && hand.indexOf(c) < 0) n++;
        }
        return n;
    }
};

// Cho tools/*.js chạy dưới node require() thẳng file này.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TrickKit: TrickKit };
}
