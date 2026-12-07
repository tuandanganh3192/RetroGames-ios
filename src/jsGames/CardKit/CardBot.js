/**
 * CardKit — CardBot.js — KHUNG BOT BA CẤP cho cả nhóm bài. Xem 08-BOT-CHUNG.md.
 *
 * KHÔNG được chạm `cc` một dòng nào: tools/<game>-sim.js nạp thẳng file này dưới
 * node để chạy hàng nghìn ván headless. Cân bằng bằng SỐ ĐO, không bằng cảm giác
 * — đúng thứ đã thiếu ở King Match (#420, #424, phải cân lại hai lượt).
 *
 * ── VÌ SAO TÁCH KHỎI CardAI.js ──────────────────────────────────────────
 *
 * CardAI là TIỆN ÍCH: đếm bài, dò chất trống, và được phép biết mọi thứ nó được
 * đưa. CardBot là HÀNG RÀO: nó dựng cái `view` mà bot được nhìn, và chính nó bảo
 * đảm bot không nhìn trộm nọc. Gộp hai file là xoá mất ranh giới đó, rồi sáu
 * tháng sau không ai nhớ hàm nào được phép chạm `state.stock`.
 */

function CardBot(level, seed) {
    this.level = level || "NORMAL";
    this.rng = new CardRng(seed);
    this.mem = { played: [], voids: [], reads: {} };
    this.persona = null;
}

/**
 * Cắt `state` xuống đúng phần ghế `seat` được phép nhìn.
 *
 * Đây là chỗ CƯỠNG CHẾ luật 1 (08-BOT-CHUNG §2). `decide()` không nhận `state`,
 * nó nhận cái này — nên bot KHÔNG THỂ gian lận kể cả khi viết ẩu. Người chơi
 * nhận ra bot ăn gian nhanh hơn ta tưởng, và một khi họ tin thế thì mọi ván thua
 * sau đó đều được quy về đó. Không cứu được.
 *
 * `stockLeft` là SỐ LƯỢNG, không phải nội dung — cố tình.
 */
CardBot.viewFor = function (state, seat) {
    var v = {
        seat: seat,
        myHand: state.hands[seat].slice(),
        handCount: [],
        stockLeft: state.stock ? state.stock.length : 0,
        discard: state.discard ? state.discard.slice() : [],
        melds: state.melds ? JSON.parse(JSON.stringify(state.melds)) : null,
        played: state.played ? state.played.slice() : [],
        history: state.history ? state.history.slice() : [],
        rules: state.rules || null,
        flags: state.flags || {}
    };
    for (var i = 0; i < state.hands.length; i++) v.handCount.push(state.hands[i].length);
    return v;
};

/**
 * Chọn nước từ danh sách ĐÃ CHẤM ĐIỂM, có epsilon.
 *
 * `scored` là mảng { move, score }. Danh sách nước CẤM phải lọc TRƯỚC khi gọi hàm
 * này (mỗi game ghi ở §7 của file thiết kế riêng) — epsilon không được chạm vào
 * chúng.
 *
 * Epsilon chỉ bốc trong TOP-3, không bốc toàn bộ. Nước hạng 2-3 vẫn là nước hợp
 * lý; nước hạng 20 là nước ngu, và nước ngu trông HỎNG chứ không trông DỄ. Người
 * chơi thấy bot bỏ Q♠ vào vòng nó đang thắng thì kết luận game lỗi, không kết
 * luận bot dễ.
 */
CardBot.prototype.pick = function (scored) {
    if (!scored || !scored.length) return null;
    scored.sort(function (a, b) { return b.score - a.score; });
    var eps = CardBot.EPS[this.level] || 0;
    if (scored.length > 1 && this.rng.next() < eps) {
        var k = Math.min(CardBot.EPS_TOP, scored.length);
        return scored[1 + this.rng.int(k - 1)].move;
    }
    return scored[0].move;
};

/**
 * Nhịp suy nghĩ, tính bằng ms.
 *
 * complexity: 0 = nước hiển nhiên, 1 = quyết định nặng (drop / knock / bid).
 *
 * KHÔNG phụ thuộc cấp độ, và đó là điểm chính. Nếu bot HARD nghĩ lâu hơn thì
 * người chơi đọc thời gian nghĩ thành thông tin ("nó nghĩ lâu ⇒ bài nó xấu") —
 * một kênh rò rỉ không ai chủ ý mở. Delay chỉ phụ thuộc LOẠI quyết định.
 */
CardBot.prototype.thinkDelay = function (complexity) {
    var base = 380 + 520 * (complexity || 0);
    return Math.round((base + this.rng.int(260)) * CardBot.speedMul);
};

/** Ghế bot có nhớ được gì không: 0 không nhớ · 1 đếm bài · 2 thêm suy đoán. */
CardBot.prototype.memLevel = function () {
    var m = CardBot.MEM[this.level];
    return (m === undefined) ? 1 : m;
};

/**
 * Ghi nhận một sự kiện CÔNG KHAI. Game gọi sau MỖI nước của BẤT KỲ ai.
 *
 * Phải gọi cho cả nước của CHÍNH bot. Bỏ sót là bộ nhớ lệch và bot HARD đếm bài
 * sai — lỗi này im lặng, không crash, chỉ làm bot dốt đi mà không ai biết vì sao.
 *
 * event: { type, seat, card, suit, ... } — mỗi game tự định nghĩa thêm trường.
 */
CardBot.prototype.observe = function (view, event) {
    if (this.memLevel() < 1 || !event) return;

    if (event.card !== undefined && event.card >= 0) {
        this.mem.played.push(event.card);
    }

    // Không theo được chất là một suy luận CHẮC CHẮN, không phải phỏng đoán:
    // luật buộc theo chất, không theo được nghĩa là hết chất đó. Cấp 1 dùng được.
    if (event.type === 'follow_fail' && event.suit !== undefined) {
        var k = event.seat + ':' + event.suit;
        if (this.mem.voids.indexOf(k) < 0) this.mem.voids.push(k);
    }
};

/** Ghế này đã hết chất đó chưa. Chỉ trả true khi đã có bằng chứng. */
CardBot.prototype.isVoid = function (seat, suit) {
    return this.mem.voids.indexOf(seat + ':' + suit) >= 0;
};

/** Đầu mỗi ván. Không tạo object mới cho `mem` cũng được, nhưng xoá phải sạch. */
CardBot.prototype.reset = function () {
    this.mem.played.length = 0;
    this.mem.voids.length = 0;
    this.mem.reads = {};
};

/**
 * Hệ số nhân cách. `key` là tên một số hạng trong công thức chấm điểm của game.
 *
 * Biên độ ±10% cố ý nhỏ: đủ để ba bot cùng cấp chơi khác nhau, không đủ để đổi
 * tỉ lệ thắng quá 2%. Nhân cách KHÔNG được làm bằng cách đổi `level` — người
 * chơi chọn DỄ thì cả ba đều phải DỄ.
 */
CardBot.prototype.trait = function (key) {
    if (!this.persona || !this.persona.traits) return 1;
    var t = this.persona.traits[key];
    return (t === undefined) ? 1 : t;
};

/** Game ghi đè. Trả { move, delayMs }. */
CardBot.prototype.decide = function (view, legalMoves) {
    throw new Error('CardBot.decide: game phai ghi de');
};

/**
 * NORMAL hạ 0.08 -> 0.02 sau khi đo 400 trận Gin Rummy mỗi mốc.
 *
 * Ghế NORMAL trong gin-sim ĐẠI DIỆN CHO NGƯỜI CHƠI (mốc cân bằng 04 §9 viết theo
 * ghế đó), nên epsilon của NORMAL là cần gạt duy nhất kéo được CẢ HAI đầu bảng về
 * mốc cùng lúc mà không đảo bậc thang 0.25 > NORMAL > 0:
 *      0.08 → thắng 67,6% trước EASY · 24,3% trước HARD   (mốc 70-78 · 33-39)
 *      0.04 → 69,0% · 28,3%
 *      0.02 → 69,5% · 32,0%   ← chốt, cộng thêm KNOCK_WAIT_MAX=3 thì ra 72,8% · 34,8%
 * Cặp NORMAL-NORMAL không đổi (50%) vì epsilon triệt tiêu ở bàn đối xứng.
 *
 * KHÔNG cho HARD một epsilon > 0 để làm nó yếu đi, dù đo thấy 0.10 ra đúng mốc:
 * HARD ngẫu nhiên nhiều hơn NORMAL là bậc thang bị đảo, và nó lộ ra ở bàn — bot
 * "KHÓ" bỏ một lá vô nghĩa thì người chơi đọc thành game lỗi (xem chú thích `pick`).
 */
CardBot.EPS = { EASY: 0.25, NORMAL: 0.02, HARD: 0.0 };
CardBot.MEM = { EASY: 0, NORMAL: 1, HARD: 2 };
CardBot.EPS_TOP = 3;

CardBot.LEVELS = ['EASY', 'NORMAL', 'HARD'];
CardBot.levelName = function (i) { return CardBot.LEVELS[i] || 'NORMAL'; };

// Nút TĂNG TỐC trong cài đặt đặt cái này về 0.5 (×2 tốc độ). Không cho về 0 —
// bỏ hẳn delay là mất nhịp game, bàn trông như một bảng tính tự điền.
CardBot.speedMul = 1;

/**
 * Bảng nhân cách. Tên + hai hệ số nhẹ. Dùng chung cho mọi game; game nào không
 * có số hạng tên đó thì trait() trả 1 và nhân cách chỉ còn là cái tên.
 */
CardBot.PERSONAS = [
    { name: 'Ruby',  traits: { aggression: 1.10, hold: 0.92 } },
    { name: 'Miles', traits: { aggression: 0.92, hold: 1.10 } },
    { name: 'Ivy',   traits: { aggression: 1.05, bluff: 1.10 } },
    { name: 'Sol',   traits: { aggression: 0.95, safety: 1.10 } },
    { name: 'Nina',  traits: { hold: 1.06, safety: 1.06 } },
    { name: 'Rex',   traits: { aggression: 1.08, safety: 0.94 } }
];

/** n nhân cách KHÁC NHAU. Bàn có hai bot cùng tên là thứ nhìn ra ngay. */
CardBot.pickPersonas = function (n, seed) {
    var rng = new CardRng(seed);
    var pool = CardBot.PERSONAS.slice();
    rng.shuffle(pool);
    return pool.slice(0, n);
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CardBot: CardBot };
}
