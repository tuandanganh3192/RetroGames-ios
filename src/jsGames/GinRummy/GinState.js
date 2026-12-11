/**
 * GinRummy — GinState.js — LUẬT THUẦN. Không chạm `cc` một dòng nào.
 *
 * Chia bài, vòng mở đầu (upcard), bốc/bỏ, knock, gin, lay off, chấm điểm ván và
 * chấm điểm trận. Không biết gì về màn hình, không biết gì về bot.
 *
 * ── BA ĐIỀU FILE NÀY CƯỠNG CHẾ, ĐỪNG LÀM LẠI Ở TẦNG TRÊN ────────────────
 *
 *  1. `legalMoves(seat)` là DANH SÁCH ĐẦY ĐỦ VÀ DUY NHẤT. Tầng giao diện và bot
 *     đều chỉ được chọn trong đó. Cụ thể: luật "không được bỏ lại chính lá vừa
 *     lấy từ bãi thải" (§1.3) nằm ở đây, nên không tầng nào phải nhớ nó nữa.
 *  2. Nội dung NỌC không bao giờ lọt vào `history`. Sự kiện bốc nọc là
 *     `{type:'draw_stock', seat}` KHÔNG có trường `card` — vì `CardBot.observe`
 *     đẩy thẳng `event.card` vào bộ nhớ đếm bài của bot. Ghi lá vào đó là bot
 *     HARD bỗng biết cả nọc, tức là gian lận, và người chơi nhận ra.
 *  3. `flags` chỉ chứa thông tin CÔNG KHAI (pha, lượt, điểm trận, số lá mỗi bên
 *     đã lấy từ bãi). `CardBot.viewFor` bê nguyên `flags` vào view, nên thêm một
 *     trường bí mật vào đó là mở đúng cái cửa mà CardBot.js dựng lên để bịt.
 */

function GinState(seed, opts) {
    opts = opts || {};

    this.seed = seed | 0;
    this.rng = new CardRng(this.seed);

    this.bigGin = (opts.bigGin === undefined) ? GinDefs.BIG_GIN_ON : !!opts.bigGin;
    // 17/09: ban choi bat co nay - KHI BOT KNOCK thi KHONG tu ghep la le cua nguoi
    // choi vao bo cua bot nua, ma de `result.pendingLayoff` cho ban choi mo mot
    // luot GUI BAI cho nguoi choi; xong goi `finishLayoff(chosen)`. gin-sim va bot
    // khong bat co nay nen van chay mot mach nhu cu.
    this.manualLayoff = !!opts.manualLayoff;
    this.target = opts.target || GinDefs.MATCH_TARGET;

    // Ghế 0 = người chơi, ghế 1 = máy. Người CHIA mặc định là máy, nên người chơi
    // được quyền hỏi lá ngửa đầu tiên ở ván đầu (§1.2) — ván đầu tiên của một trận
    // nên mở bằng một quyết định của người chơi, không phải bằng một lượt chờ.
    this.dealer = (opts.dealer === undefined) ? 1 : (opts.dealer & 1);

    this.matchScore = [0, 0];
    this.boxes = [0, 0];        // số ván đã thắng, để tính line/box bonus (§1.6)
    this.handNo = 0;

    this.hands = [[], []];
    this.stock = [];
    this.discard = [];
    this.history = [];
    this.flags = {};

    this.result = null;         // kết quả ván vừa xong
    this.final = null;          // điểm chốt trận, chỉ có ở phase MATCH_OVER
    this.phase = 'IDLE';

    this.newHand();
}

/* ── vòng đời một ván ────────────────────────────────────────────────────── */

/**
 * Chia ván mới. Lá thứ 21 lật ngửa làm bãi thải, 31 lá còn lại làm nọc (§1.1).
 *
 * Chia bằng `slice` chứ không chia luân phiên từng lá cho hai người: bộ đã xáo
 * theo hạt giống nên hai cách cho phân bố y hệt nhau, mà `slice` thì đọc ra là
 * hiểu ngay. Ai muốn tái hiện một ván chỉ cần cùng `seed` và cùng `dealer`.
 */
GinState.prototype.newHand = function () {
    this.handNo++;

    var deck = this.rng.deck();
    this.hands[0] = deck.slice(0, GinDefs.HAND_SIZE);
    this.hands[1] = deck.slice(GinDefs.HAND_SIZE, GinDefs.HAND_SIZE * 2);
    this.discard = [deck[GinDefs.HAND_SIZE * 2]];
    this.stock = deck.slice(GinDefs.HAND_SIZE * 2 + 1);

    // Người KHÔNG chia được hỏi lá ngửa trước (§1.2).
    this.turn = 1 - this.dealer;
    this.phase = 'UPCARD';
    this.upStep = 0;            // 0 = người không chia · 1 = người chia · 2 = xong
    this.forcedStock = false;   // cả hai bỏ qua ⇒ bắt buộc bốc nọc

    this.drewFrom = null;       // 'stock' | 'discard' — nguồn lá vừa bốc trong lượt
    this.drewCard = -1;         // lá vừa bốc; nếu từ bãi thì CẤM bỏ lại (§1.3)
    this.turns = 0;
    this.takes = [0, 0];        // số lần mỗi ghế đã lấy lá từ BÃI — thông tin công khai
    this.result = null;

    this.history = [{ type: 'deal', up: this.discard[0] }];
    // 14/09 (anh chốt): cách xếp tay của từng ghế (null = tự tìm bộ tối ưu như bot).
    // Giao diện gọi `setArranged(0, groups)` mỗi lần tay đổi thứ tự.
    this.arranged = [null, null];
    this._syncFlags();
};

GinState.prototype.setArranged = function (seat, groups) {
    if (!this.arranged) this.arranged = [null, null];
    this.arranged[seat] = groups ? groups.slice() : null;
};

/** Bộ + lá lẻ + deadwood của ghế: theo tay đang xếp nếu có, không thì tối ưu. */
GinState.prototype.evalHand = function (seat, hand) {
    hand = hand || this.hands[seat];
    var g = this.arranged && this.arranged[seat];
    return g ? GinMeld.arranged(hand, g) : GinMeld.best(hand);
};

/* ── nước đi hợp lệ ──────────────────────────────────────────────────────── */

/**
 * Mọi nước ghế `seat` được đi ngay lúc này. Ghế không phải lượt thì mảng rỗng.
 *
 * Nước có dạng:
 *   { t:'UP_TAKE' }                lấy lá ngửa ở vòng mở đầu
 *   { t:'UP_PASS' }                bỏ qua
 *   { t:'DRAW_STOCK' }             bốc nọc
 *   { t:'DRAW_DISCARD' }           lấy lá trên bãi
 *   { t:'DISCARD',  c, dw }        bỏ lá c, deadwood còn lại dw
 *   { t:'KNOCK',    c, dw }        bỏ lá c rồi ngửa bài, dw <= KNOCK_MAX
 *   { t:'GIN',      c }            bỏ lá c, deadwood 0
 *   { t:'BIG_GIN' }                11 lá đều vào bộ, không bỏ lá
 *
 * `dw` gắn sẵn vào nước đi vì cả bot lẫn giao diện đều cần đúng con số đó ngay
 * sau đây; tính lại ở tầng trên là gọi `deadwoodAfterDiscard` lần thứ hai cho
 * mỗi lá, tức gấp đôi phần nặng nhất của cả lượt.
 */
GinState.prototype.legalMoves = function (seat) {
    if (seat !== this.turn) return [];

    if (this.phase === 'UPCARD') {
        return [{ t: 'UP_TAKE' }, { t: 'UP_PASS' }];
    }

    if (this.phase === 'DRAW') {
        // Cả hai đã bỏ qua lá ngửa ⇒ người không chia BẮT BUỘC bốc nọc (§1.2),
        // không được quay lại lấy lá mình vừa từ chối.
        if (this.forcedStock) return [{ t: 'DRAW_STOCK' }];
        var mv = [{ t: 'DRAW_STOCK' }];
        if (this.discard.length) mv.push({ t: 'DRAW_DISCARD' });
        return mv;
    }

    if (this.phase === 'DISCARD') {
        var hand = this.hands[seat];
        var out = [];
        var i;

        // Big Gin: 11 lá đều vào bộ, ngửa luôn, KHÔNG bỏ lá (§1.5).
        if (this.bigGin && hand.length === GinDefs.HAND_SIZE + 1 &&
            this.evalHand(seat).deadwood === 0) {
            out.push({ t: 'BIG_GIN' });
        }

        var banned = (this.drewFrom === 'discard') ? this.drewCard : -1;
        for (i = 0; i < hand.length; i++) {
            var c = hand[i];
            if (c === banned) continue;      // §1.3 — luật nằm ở ĐÂY, chỉ ở đây
            var dw;
            if (this.arranged && this.arranged[seat]) {
                // Theo tay đang xếp: bỏ lá c rồi chấm lại (bộ vỡ = lá lẻ).
                var rest = hand.slice(); rest.splice(i, 1);
                dw = GinMeld.arranged(rest, this.arranged[seat]).deadwood;
            } else dw = GinMeld.deadwoodAfterDiscard(hand, c);
            out.push({ t: 'DISCARD', c: c, dw: dw });
            if (dw === 0) out.push({ t: 'GIN', c: c });
            else if (dw <= GinDefs.KNOCK_MAX) out.push({ t: 'KNOCK', c: c, dw: dw });
        }
        return out;
    }

    return [];
};

/* ── đi một nước ─────────────────────────────────────────────────────────── */

/**
 * Áp một nước đi. Trả về SỰ KIỆN CÔNG KHAI để tầng trên đưa vào `bot.observe`
 * (cả hai bot, kể cả bot vừa đi — 08-BOT-CHUNG §3: bỏ sót là bộ nhớ lệch, lỗi im
 * lặng, bot chỉ dốt đi mà không ai biết vì sao).
 *
 * Không kiểm tra lại nước có hợp lệ hay không: bên gọi đã lấy nó từ `legalMoves`.
 * Kiểm hai lần thì đắt (mỗi lần là một lượt `deadwoodAfterDiscard` cho 11 lá) mà
 * vẫn không chặn được kẻ tự bịa nước đi.
 */
GinState.prototype.apply = function (move) {
    var seat = this.turn;
    var ev = null;
    var card;

    switch (move.t) {

        case 'UP_TAKE':
            card = this.discard.pop();
            this.hands[seat].push(card);
            this.drewFrom = 'discard';
            this.drewCard = card;
            this.takes[seat]++;
            this.phase = 'DISCARD';
            this.upStep = 2;
            ev = { type: 'take_discard', seat: seat, card: card, upcard: true };
            break;

        case 'UP_PASS':
            ev = { type: 'pass_upcard', seat: seat };
            if (this.upStep === 0) {
                // Người chia được hỏi tiếp.
                this.upStep = 1;
                this.turn = this.dealer;
            } else {
                this.upStep = 2;
                this.turn = 1 - this.dealer;
                this.forcedStock = true;
                this._toDraw();
            }
            break;

        case 'DRAW_STOCK':
            card = this.stock.pop();
            this.hands[seat].push(card);
            this.drewFrom = 'stock';
            this.drewCard = card;
            this.forcedStock = false;
            this.phase = 'DISCARD';
            // KHÔNG có trường `card` — xem điều 2 ở đầu file.
            ev = { type: 'draw_stock', seat: seat };
            break;

        case 'DRAW_DISCARD':
            card = this.discard.pop();
            this.hands[seat].push(card);
            this.drewFrom = 'discard';
            this.drewCard = card;
            this.takes[seat]++;
            this.phase = 'DISCARD';
            ev = { type: 'take_discard', seat: seat, card: card };
            break;

        case 'DISCARD':
            this._pull(seat, move.c);
            this.discard.push(move.c);
            ev = { type: 'discard', seat: seat, card: move.c };
            this._endTurn();
            break;

        case 'KNOCK':
            this._pull(seat, move.c);
            this.discard.push(move.c);
            ev = { type: 'knock', seat: seat, card: move.c };
            this._finishHand(seat, 'KNOCK');
            break;

        case 'GIN':
            this._pull(seat, move.c);
            this.discard.push(move.c);
            ev = { type: 'gin', seat: seat, card: move.c };
            this._finishHand(seat, 'GIN');
            break;

        case 'BIG_GIN':
            ev = { type: 'big_gin', seat: seat };
            this._finishHand(seat, 'BIG_GIN');
            break;

        default:
            return null;
    }

    // Lịch sử CẮT NGẮN có chủ ý. Nó chỉ dùng để bot vừa vào giữa ván (đổi độ khó,
    // app quay lại tiền cảnh) dựng lại được bối cảnh gần; trí nhớ dài hạn của bot
    // nằm trong `bot.mem` do `observe` xây. Giữ cả ván ở đây là mỗi lần `viewFor`
    // phải `slice` một mảng dài dần — nhân với 10.000 trận của gin-sim là tốn thật.
    this.history.push(ev);
    if (this.history.length > GinState.HISTORY_KEEP) this.history.shift();

    this._syncFlags();
    return ev;
};

/** Gỡ đúng một lá khỏi tay. */
GinState.prototype._pull = function (seat, card) {
    var h = this.hands[seat];
    for (var i = 0; i < h.length; i++) {
        if (h[i] === card) { h.splice(i, 1); return true; }
    }
    return false;
};

GinState.prototype._endTurn = function () {
    this.turns++;
    this.turn = 1 - this.turn;
    this._toDraw();
};

/**
 * Vào pha bốc của ghế đang tới lượt — hoặc HUỶ VÁN nếu nọc đã cạn.
 *
 * Kiểm ở đây chứ không kiểm trong `legalMoves`: `legalMoves` bị gọi nhiều lần cho
 * cùng một trạng thái (giao diện vẽ lại, bot cân nhắc), mà huỷ ván là một lần
 * chuyển pha — để nó trong hàm bị gọi lặp là ván huỷ hai lần và điểm cộng hai lần.
 */
GinState.prototype._toDraw = function () {
    this.drewFrom = null;
    this.drewCard = -1;
    if (this.stock.length <= GinDefs.WASH_AT) {
        // Hoà nọc (§1.5): không ai ăn điểm, người chia GIỮ NGUYÊN.
        this.result = { type: 'WASH', winner: -1, points: 0 };
        this.phase = 'HAND_OVER';
        return;
    }
    this.phase = 'DRAW';
};

/* ── chấm điểm ván (§1.5, §1.6) ──────────────────────────────────────────── */

GinState.prototype._finishHand = function (seat, type) {
    var opp = 1 - seat;
    var mine = this.evalHand(seat);
    var theirs = this.evalHand(opp);

    var r = {
        type: type,
        knocker: seat,
        myMelds: mine.melds,
        myLoose: mine.loose,
        myDw: mine.deadwood,
        oppMelds: theirs.melds,
        oppLoose: theirs.loose,
        oppDwBefore: theirs.deadwood,
        oppDw: theirs.deadwood,
        laid: [],
        knockMelds: mine.melds,
        undercut: false,
        winner: seat,
        points: 0
    };

    if (type === 'KNOCK') {
        // CHỈ knock mới cho lay off. Gin thì không (§1.5) — và đó là toàn bộ lý do
        // Gin đáng thêm 25 điểm.
        if (this.manualLayoff && opp === 0) {
            // Người THUA là người chơi: dừng ở đây, để bàn chơi mở một lượt gửi
            // bài có đếm ngược. Điểm CHƯA cộng — `finishLayoff` mới cộng.
            r.pendingLayoff = true;
            this.result = r;
            this.phase = 'HAND_OVER';
            this._syncFlags();
            return;
        }
        var lo = GinMeld.layOff(theirs.loose, mine.melds);
        r.laid = lo.laid;
        r.oppLoose = lo.loose;
        r.oppDw = lo.deadwood;
        r.knockMelds = lo.melds;
    }
    this._scoreResult(r);
};

/**
 * Người chơi (ghế THUA) đã chọn xong các lá gửi vào bộ của người knock.
 * `chosen` = [{ card, meld }] theo đúng thứ tự họ gửi; rỗng = không gửi lá nào.
 */
GinState.prototype.finishLayoff = function (chosen) {
    var r = this.result;
    if (!r || !r.pendingLayoff) return;
    var melds = [], i, j, k;
    for (i = 0; i < r.myMelds.length; i++) melds.push(r.myMelds[i].slice());
    var loose = r.oppLoose.slice();
    var laid = [];
    for (i = 0; i < (chosen || []).length; i++) {
        var c = chosen[i].card, mi = chosen[i].meld | 0;
        if (!melds[mi] || !GinMeld.canExtend(melds[mi], c)) continue;
        melds[mi].push(c);
        laid.push({ card: c, meld: mi });
        k = loose.indexOf(c);
        if (k >= 0) loose.splice(k, 1);
    }
    // Lá người chơi gửi đi có thể vốn nằm TRONG một bộ của họ (luật cho phép —
    // xem `docs/GAMES/GinRummy.md`), nên phải chấm lại cả tay còn lại chứ không
    // chỉ trừ điểm lá lẻ.
    var rest = [];
    var gone = {};
    for (i = 0; i < laid.length; i++) gone[laid[i].card] = 1;
    for (i = 0; i < this.hands[1 - r.knocker].length; i++) {
        var hc = this.hands[1 - r.knocker][i];
        if (!gone[hc]) rest.push(hc);
    }
    var ev = GinMeld.best(rest);
    r.laid = laid;
    r.oppMelds = ev.melds;
    r.oppLoose = ev.loose;
    r.oppDw = ev.deadwood;
    r.knockMelds = melds;
    r.pendingLayoff = false;
    this._scoreResult(r);
};

/** Chấm điểm một `result` đã xong phần gửi bài (§1.5, §1.6). */
GinState.prototype._scoreResult = function (r) {
    var opp = 1 - r.knocker;
    if (r.type === 'KNOCK') {
        if (r.oppDw <= r.myDw) {
            // UNDERCUT — "bằng hoặc thấp hơn" cũng ăn. Đây là luật khiến knock ở
            // đúng 10 điểm là một canh bạc; bản nào bỏ nó thì game vô vị.
            r.undercut = true;
            r.winner = opp;
            r.points = r.myDw - r.oppDw + GinDefs.UNDERCUT_BONUS;
        } else {
            r.undercut = false;
            r.winner = r.knocker;
            r.points = r.oppDw - r.myDw;
        }
    } else if (r.type === 'GIN') {
        r.points = r.oppDw + GinDefs.GIN_BONUS;
    } else {
        r.points = r.oppDw + GinDefs.BIG_GIN_BONUS;
    }

    this.matchScore[r.winner] += r.points;
    this.boxes[r.winner]++;
    this.result = r;

    // Đổi nhà chia chỉ khi ván CÓ ĂN ĐIỂM. Ván huỷ vì hoà nọc thì giữ nguyên
    // (§1.5) — chỗ này đã xử ở `_toDraw`, ghi lại đây để ai đọc `_finishHand`
    // trước cũng thấy hai đường khác nhau là có chủ ý.
    this.dealer = 1 - this.dealer;

    if (this.matchScore[r.winner] >= this.target) {
        this.final = this.finalScores();
        this.phase = 'MATCH_OVER';
    } else {
        this.phase = 'HAND_OVER';
    }

    this._syncFlags();
};

/**
 * Điểm chốt trận (§1.6): game bonus 100 cho người thắng, 25 mỗi ván đã thắng cho
 * CẢ HAI, và nhân đôi tổng của người thắng nếu đối phương trắng điểm (skunk).
 *
 * Box bonus cộng cho cả hai chứ không riêng người thắng: nó thưởng cho việc ăn
 * được ván, và người thua một trận 100-92 vẫn ăn được nhiều ván. Cộng một bên là
 * biến nó thành phần thưởng thắng trận thứ hai.
 */
GinState.prototype.finalScores = function () {
    var w = (this.matchScore[0] >= this.matchScore[1]) ? 0 : 1;
    var tot = [
        this.matchScore[0] + this.boxes[0] * GinDefs.BOX_BONUS,
        this.matchScore[1] + this.boxes[1] * GinDefs.BOX_BONUS
    ];
    tot[w] += GinDefs.GAME_BONUS;
    var shutout = (this.matchScore[1 - w] === 0);
    if (shutout) tot[w] *= 2;
    return { winner: w, total: tot, shutout: shutout };
};

/* ── view cho bot ────────────────────────────────────────────────────────── */

/**
 * Dựng lại `flags` — phần thông tin CÔNG KHAI mà `CardBot.viewFor` bê vào view.
 *
 * Mọi trường ở đây phải là thứ một người ngồi cạnh bàn cũng thấy. `takes` (mỗi
 * bên đã lấy bao nhiêu lá từ bãi) thấy được; `drewCard` thì KHÔNG khi lá đó bốc
 * từ nọc, nên nó không có ở đây — bot tự biết lá mình vừa bốc vì nó nằm trong
 * `myHand`, và nó không cần biết lá đối phương bốc.
 */
GinState.prototype._syncFlags = function () {
    this.flags = {
        phase: this.phase,
        turn: this.turn,
        dealer: this.dealer,
        upStep: this.upStep,
        forcedStock: this.forcedStock,
        handNo: this.handNo,
        turns: this.turns,
        takes: [this.takes[0], this.takes[1]],
        matchScore: [this.matchScore[0], this.matchScore[1]],
        boxes: [this.boxes[0], this.boxes[1]],
        target: this.target,
        knockMax: GinDefs.KNOCK_MAX,
        bigGin: this.bigGin
    };
};

/* ── tiện ích cho tầng trên ──────────────────────────────────────────────── */

GinState.prototype.isHandOver = function () {
    return this.phase === 'HAND_OVER' || this.phase === 'MATCH_OVER';
};

GinState.prototype.isMatchOver = function () { return this.phase === 'MATCH_OVER'; };

/** Lá trên cùng bãi thải, -1 nếu bãi rỗng. */
GinState.prototype.upcard = function () {
    return this.discard.length ? this.discard[this.discard.length - 1] : -1;
};

/**
 * Chia ván tiếp. Gọi khi phase là HAND_OVER; ở MATCH_OVER thì không làm gì —
 * người chơi phải bấm PLAY AGAIN để dựng trận mới, và đó là chỗ chiếu quảng cáo.
 */
GinState.prototype.nextHand = function () {
    if (this.phase !== 'HAND_OVER') return false;
    this.newHand();
    return true;
};

// Số sự kiện gần nhất giữ trong `history`. 24 ≈ hai lượt của cả hai bên cộng dư —
// đủ để dựng lại bối cảnh gần, xem ghi chú trong `apply`.
GinState.HISTORY_KEEP = 24;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GinState: GinState };
}
