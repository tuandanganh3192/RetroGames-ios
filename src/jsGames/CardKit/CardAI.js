/**
 * CardKit — CardAI.js — tiện ích tính toán cho AI của cả tám game.
 *
 * KHÔNG chạm `cc`: tools/<game>-sim.js nạp thẳng file này dưới node.
 *
 * Đây là TIỆN ÍCH, không phải hàng rào — hàm ở đây được phép biết mọi thứ nó
 * được đưa vào. Việc giới hạn bot nhìn thấy gì là của CardBot.viewFor. Đừng gọi
 * hàm ở đây với dữ liệu úp rồi tự nhủ "chỉ dùng để gợi ý thôi": ranh giới đó chỉ
 * còn giá trị khi nó tuyệt đối.
 */

var CardAI = {

    /* ── đếm bài ──────────────────────────────────────────────────────── */

    /**
     * Bảng 52 ô: true = lá đã lộ (đã đánh, đang trên tay mình, nằm ngửa trên bàn).
     * Mọi hàm suy luận bên dưới ăn bảng này thay vì ăn nhiều mảng rời.
     */
    seenTable: function () {
        var t = [];
        for (var i = 0; i < 52; i++) t.push(false);
        return t;
    },

    markSeen: function (table, cards) {
        if (!cards) return table;
        for (var i = 0; i < cards.length; i++) {
            var c = cards[i];
            if (c >= 0 && c < 52) table[c] = true;
        }
        return table;
    },

    /** Những lá CHƯA lộ. Đây là tập bài "có thể đang ở đâu đó". */
    unseen: function (table) {
        var out = [];
        for (var i = 0; i < 52; i++) if (!table[i]) out.push(i);
        return out;
    },

    /** Còn bao nhiêu lá của chất này chưa lộ. */
    unseenInSuit: function (table, suit) {
        var n = 0, base = suit * 13;
        for (var r = 0; r < 13; r++) if (!table[base + r]) n++;
        return n;
    },

    /**
     * Lá đang xét có phải lá CAO NHẤT còn sót của chất nó không.
     *
     * Đây là câu hỏi trung tâm của mọi game ăn vòng (Spades, Hearts): "đánh con
     * này ra có chắc ăn vòng không". Không phải "nó có phải Át không" — Át đã ra
     * rồi thì K là cao nhất.
     */
    isBoss: function (table, card) {
        var suit = (card / 13) | 0, rank = card % 13;
        // rank 0 = A, tức là CAO NHẤT ở bảy game (ngoại lệ Pusoy tự xử lý bằng
        // PokerEval.pv, xem 09-PUSOY.md §4.2). Nên "cao hơn" là rank NHỎ hơn.
        for (var r = 0; r < rank; r++) {
            if (!table[suit * 13 + r]) return false;
        }
        return true;
    },

    /* ── xác suất thô ─────────────────────────────────────────────────── */

    /**
     * Xác suất một lá cụ thể còn chưa lộ đang nằm ở một ghế cụ thể.
     *
     * Phép chia đều đơn giản, KHÔNG có suy đoán từ lối đánh. Đó là cố ý: đây là
     * mức tri thức của bot NORMAL. Bot HARD cộng thêm suy đoán riêng của từng
     * game bên trên con số này.
     */
    pInHand: function (unseenCount, handSize) {
        if (unseenCount <= 0) return 0;
        return Math.min(1, handSize / unseenCount);
    },

    /* ── chọn ngẫu nhiên có trọng số ──────────────────────────────────── */

    /**
     * Bốc một phần tử theo trọng số. `rng` là CardRng.
     *
     * Dùng cho những chỗ nhiều nước ngang điểm nhau — chọn luôn cái đầu tiên thì
     * bot có tật cố định (luôn bỏ lá trái nhất), và người chơi học được tật đó
     * nhanh hơn ta tưởng.
     */
    weightedPick: function (rng, items, weightOf) {
        var total = 0, i;
        for (i = 0; i < items.length; i++) total += Math.max(0, weightOf(items[i]));
        if (total <= 0) return items[rng.int(items.length)];
        var r = rng.next() * total;
        for (i = 0; i < items.length; i++) {
            r -= Math.max(0, weightOf(items[i]));
            if (r <= 0) return items[i];
        }
        return items[items.length - 1];
    },

    /* ── nhóm bài (rummy: Gin, Tonk, Tongits) ─────────────────────────── */

    /**
     * Mọi bộ ba trở lên hợp lệ có trong tay: bộ ĐỒNG CHẤT LIÊN TIẾP (run) và bộ
     * CÙNG SỐ (set). Trả mảng các mảng lá.
     *
     * Sinh CẢ bộ dài lẫn bộ con của nó (4 lá liên tiếp sinh ra cả hai bộ 3 và một
     * bộ 4). Tầng trên cần đủ lựa chọn để ghép tối ưu — cắt bớt ở đây là ép một
     * cách ghép duy nhất, và cách đó không phải lúc nào cũng tốt nhất.
     *
     * A ở đây là lá THẤP: A-2-3 hợp lệ, Q-K-A KHÔNG. Đúng luật Gin/Tonk/Tongits.
     */
    allMelds: function (hand) {
        var out = [];
        var i, j, k;

        // Set: cùng rank, khác chất.
        var byRank = [];
        for (i = 0; i < 13; i++) byRank.push([]);
        for (i = 0; i < hand.length; i++) byRank[hand[i] % 13].push(hand[i]);
        for (i = 0; i < 13; i++) {
            var g = byRank[i];
            if (g.length >= 3) {
                if (g.length === 4) {
                    out.push(g.slice());
                    for (j = 0; j < 4; j++) {
                        var trio = [];
                        for (k = 0; k < 4; k++) if (k !== j) trio.push(g[k]);
                        out.push(trio);
                    }
                } else {
                    out.push(g.slice());
                }
            }
        }

        // Run: cùng chất, rank liên tiếp.
        var bySuit = [[], [], [], []];
        for (i = 0; i < hand.length; i++) bySuit[(hand[i] / 13) | 0].push(hand[i]);
        for (var s = 0; s < 4; s++) {
            var arr = bySuit[s];
            arr.sort(function (a, b) { return (a % 13) - (b % 13); });
            for (i = 0; i < arr.length; i++) {
                var run = [arr[i]];
                for (j = i + 1; j < arr.length; j++) {
                    if (arr[j] % 13 === (run[run.length - 1] % 13) + 1) {
                        run.push(arr[j]);
                        if (run.length >= 3) out.push(run.slice());
                    } else break;
                }
            }
        }

        return out;
    },

    /**
     * Tách tay bài thành các bộ sao cho phần thừa (deadwood) NHỎ NHẤT.
     * Trả { melds, deadwood, points }.
     *
     * Quay lui có cắt nhánh. Tay bài rummy chỉ 10-13 lá và số bộ ứng viên thường
     * dưới 30, nên không gian đủ nhỏ để duyệt hết — vẫn giới hạn số nút bằng
     * MAX_NODES để một tay bài dị thường không treo cả lượt bot.
     *
     * Đây là hàm CHẠY NHIỀU NHẤT trong nhóm rummy (mỗi lá cân nhắc bỏ là một lần
     * gọi). Nên nó nhận và trả mảng số nguyên, không object — xem lý do ở đầu
     * CardDefs.js.
     */
    bestMeldSplit: function (hand) {
        var melds = CardAI.allMelds(hand);
        var best = { melds: [], deadwood: hand.slice(), points: CardAI.deadwoodPoints(hand) };
        var nodes = 0;

        function used(mask, m) {
            for (var i = 0; i < m.length; i++) if (mask[m[i]]) return true;
            return false;
        }

        function rec(start, mask, chosen, left) {
            if (++nodes > CardAI.MAX_NODES) return;

            var pts = CardAI.deadwoodPoints(left);
            if (pts < best.points) {
                best = { melds: chosen.slice(), deadwood: left.slice(), points: pts };
            }
            if (pts === 0) return;

            for (var i = start; i < melds.length; i++) {
                var m = melds[i];
                if (used(mask, m)) continue;
                var j;
                for (j = 0; j < m.length; j++) mask[m[j]] = true;
                chosen.push(m);
                rec(i + 1, mask, chosen, left.filter(function (c) { return !mask[c]; }));
                chosen.pop();
                for (j = 0; j < m.length; j++) mask[m[j]] = false;
            }
        }

        rec(0, {}, [], hand.slice());
        return best;
    },

    /** Tổng điểm deadwood của một mảng lá. A=1, 2..10 mặt số, J/Q/K=10. */
    deadwoodPoints: function (cards) {
        var s = 0;
        for (var i = 0; i < cards.length; i++) {
            var r = cards[i] % 13;
            s += (r >= 10) ? 10 : r + 1;
        }
        return s;
    },

    /**
     * Lá này có "gần thành bộ" không: đếm số lá trên tay có thể ghép với nó.
     *
     * Dùng để quyết bỏ lá nào. Một lá 2 điểm nhưng đang chờ đúng một lá để thành
     * run thường đáng giữ hơn một lá 3 điểm trơ trọi — nhìn điểm không thôi là
     * bỏ nhầm.
     */
    meldPotential: function (hand, card) {
        var n = 0, suit = (card / 13) | 0, rank = card % 13, i;
        for (i = 0; i < hand.length; i++) {
            if (hand[i] === card) continue;
            var s2 = (hand[i] / 13) | 0, r2 = hand[i] % 13;
            if (r2 === rank) n += 2;                                  // cùng số
            else if (s2 === suit && Math.abs(r2 - rank) === 1) n += 2; // sát nhau
            else if (s2 === suit && Math.abs(r2 - rank) === 2) n += 1; // hở một
        }
        return n;
    }
};

// Trần số nút của bestMeldSplit. 20k đủ xa mọi tay bài thật (đo trên tay 13 lá
// dày bộ nhất vẫn dưới 4k), nhưng vẫn chặn được trường hợp dị thường treo lượt.
CardAI.MAX_NODES = 20000;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CardAI: CardAI };
}
