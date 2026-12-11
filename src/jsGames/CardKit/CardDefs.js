/**
 * CardKit — CardDefs.js — model lá bài + RNG có hạt giống.
 *
 * File này là NỀN của cả nhóm game bài. Nó KHÔNG được chạm `cc` một dòng nào:
 * `tools/klondike-solver.js`, `tools/tripeaks-gen.js`, `tools/gin-sim.js` đều
 * `require()` thẳng nó dưới node để tool và game dùng ĐÚNG MỘT bộ luật. Viết
 * luật hai lần là hai lần lệch nhau — bài học đã trả giá ở King Match (#420,
 * #424, phải cân lại hai lượt vì bộ mô phỏng và game không cùng luật).
 *
 * ── MỘT LÁ BÀI LÀ MỘT SỐ NGUYÊN 0..51, KHÔNG PHẢI OBJECT ─────────────────
 *
 * Gần hết các game trong nhóm phải sao chép trạng thái bàn hàng nghìn lần mỗi
 * lượt AI (Gin Rummy thử mọi lá để bỏ, Klondike dò cây nước đi). Sao chép mảng
 * số nguyên rẻ hơn sao chép mảng object cả một bậc độ lớn, và quan trọng hơn:
 * nó không đẻ rác cho SpiderMonkey giữa ván. Rác object dồn giữa ván đúng là
 * con đường đã làm sập game ở `drawnode-ve-lai-moi-khung-lam-crash` (SIGSEGV,
 * không log, không stack).
 */

var CardDefs = {

    // Mã hoá: id = suit * 13 + rank
    //   suit 0=♣ Clubs, 1=♦ Diamonds, 2=♥ Hearts, 3=♠ Spades
    //   rank 0=A, 1=2, ... 9=10, 10=J, 11=Q, 12=K
    //
    // Thứ tự chất theo đúng thứ tự tăng dần dùng ở bridge/spades (C < D < H < S),
    // nên so sánh chất bằng phép trừ là ra luôn, không cần bảng tra.
    SUIT_CLUB: 0, SUIT_DIAMOND: 1, SUIT_HEART: 2, SUIT_SPADE: 3,

    NUM_CARDS: 52,

    suitOf: function (c) { return (c / 13) | 0; },
    rankOf: function (c) { return c % 13; },

    // Đỏ = ♦ hoặc ♥. Klondike xếp xen kẽ màu nên hàm này chạy ở MỌI nước đi;
    // viết bằng phép chia thay vì tra mảng để nó inline được.
    isRed: function (c) { var s = (c / 13) | 0; return s === 1 || s === 2; },

    make: function (suit, rank) { return suit * 13 + rank; },

    // Tên để log và để tra frame trong atlas: "AS", "TD", "QH"...
    // PHẢI khớp đúng tên khung trong res/CardKit/cards.plist — packer
    // (tools/pack_cardkit_atlas.py) sinh tên bằng cùng hai chuỗi này.
    RANK_CH: "A23456789TJQK",
    SUIT_CH: "CDHS",

    code: function (c) {
        if (c < 0 || c > 51) return "??";
        return CardDefs.RANK_CH.charAt(c % 13) + CardDefs.SUIT_CH.charAt((c / 13) | 0);
    },

    /** Ngược của code(): "QH" -> 37. Trả -1 nếu chuỗi không hợp lệ. */
    fromCode: function (s) {
        if (!s || s.length !== 2) return -1;
        var r = CardDefs.RANK_CH.indexOf(s.charAt(0));
        var u = CardDefs.SUIT_CH.indexOf(s.charAt(1));
        if (r < 0 || u < 0) return -1;
        return u * 13 + r;
    },

    // Điểm deadwood của Gin Rummy: A=1, 2..10 = mặt số, J/Q/K = 10.
    // Để ở đây chứ không ở GinDefs vì Klondike cũng cần "giá trị lá" cho luật
    // xếp nền, và Tonk/Tongits sau này dùng đúng bảng điểm này.
    deadwoodValue: function (c) { var r = c % 13; return r >= 10 ? 10 : r + 1; },

    /** Bộ bài 52 lá theo thứ tự chuẩn. Mảng MỚI mỗi lần gọi. */
    freshDeck: function () {
        var d = [];
        for (var i = 0; i < 52; i++) d.push(i);
        return d;
    }
};

/**
 * RNG có hạt giống — xorshift32. BẮT BUỘC dùng cái này, không `Math.random()`.
 *
 * Ba lý do, cả ba đều đã trả giá ở nơi khác:
 *   1. Klondike phải phát được ván CHẮC CHẮN THẮNG ĐƯỢC (01-SOLITAIRE-KLONDIKE
 *      §6). Không có hạt giống thì không lưu lại được ván nào là ván tốt.
 *   2. Bug "ván này không thắng nổi" phải TÁI HIỆN được. King Match #511/#525
 *      cho thấy không tái hiện được ván là mất cả tuần đoán mò.
 *   3. Nút "chơi lại đúng ván này" — thứ mọi bản Solitaire tử tế đều có.
 *
 * Không dùng Math.random() ngay cả cho hạt giống ban đầu ở tầng luật; tầng
 * hiển thị tự chọn hạt giống (thường Date.now()) rồi truyền xuống.
 */
var CardRng = function (seed) {
    // seed 0 làm xorshift đứng im ở 0 mãi mãi — thay bằng một hằng số bất kỳ.
    this.s = (seed | 0) || 0x2F6E2B1;
};

CardRng.prototype.next = function () {
    var x = this.s;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.s = x | 0;
    return (x >>> 0) / 4294967296;
};

CardRng.prototype.int = function (n) { return (this.next() * n) | 0; };

/** Fisher-Yates. Xáo TẠI CHỖ, trả về chính mảng đó. */
CardRng.prototype.shuffle = function (arr) {
    for (var i = arr.length - 1; i > 0; i--) {
        var j = this.int(i + 1);
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
};

/** Bộ bài đã xáo theo hạt giống. Dùng ở mọi chỗ chia bài. */
CardRng.prototype.deck = function () {
    return this.shuffle(CardDefs.freshDeck());
};

// Cho tools/*.js chạy dưới node require() thẳng file này.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CardDefs: CardDefs, CardRng: CardRng };
}
