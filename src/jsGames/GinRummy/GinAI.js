/**
 * GinRummy — GinAI.js — BỘ NÃO CỦA MÁY. Không chạm `cc` một dòng nào.
 *
 * Đọc 08-BOT-CHUNG.md §2 trước file này. Bốn luật ở đó được cài như sau:
 *
 *  Luật 1 — `decide` chỉ nhận `view` do `GinAI.viewFor` dựng, và hàm đó gọi thẳng
 *           `CardBot.viewFor` chứ không tự bới `state`. Nọc chỉ lộ ra dưới dạng
 *           MỘT CON SỐ (`view.stockLeft`). Mô phỏng xác suất Gin của HARD (§9.3)
 *           gộp NỌC và TAY ĐỐI THỦ làm MỘT TÚI vì bot không được biết ranh giới
 *           giữa hai chỗ đó — tách ra là gian lận, và nó lộ ra ở chỗ bot đoán
 *           quá chuẩn.
 *
 *  Luật 2 — EASY yếu vì BỚT TRI THỨC, không vì đi bừa. Cụ thể (§9.2): nó vẫn chạy
 *           đúng `GinMeld.best` như HARD (chia bộ SAI không phải bot dễ, đó là bot
 *           HỎNG — người chơi ngửa bài ra thấy nó bỏ sót một run rành rành thì kết
 *           luận game tính điểm sai). Ba số hạng bị TẮT, trí nhớ rút còn 4 lá gần
 *           nhất, và luật knock thay bằng một ngưỡng cứng.
 *
 *  Luật 3 — epsilon đi qua `CardBot.prototype.pick`, chỉ bốc trong TOP-3. Danh
 *           sách CẤM (xem `_forbidden`) lọc TRƯỚC khi epsilon đụng vào.
 *
 *  Luật 4 — `thinkDelay` không nhìn `this.level`, chỉ nhìn LOẠI quyết định.
 */

/* ── hàng rào: view cho bot ──────────────────────────────────────────────── */

var GinAI = {

    /**
     * View của một ghế. Mỏng đúng bằng `CardBot.viewFor` cộng `state.flags` —
     * mà `flags` thì `GinState._syncFlags` đã lọc sẵn chỉ còn thông tin công khai.
     *
     * Có riêng hàm này thay vì gọi thẳng `CardBot.viewFor` ở chỗ dùng vì hai lý
     * do: chỗ dùng có tận ba nơi (GinTable, gin-sim, và observe cho cả hai ghế),
     * và vì đây là chỗ duy nhất đáng đặt cái khẳng định "không có nọc trong này"
     * cho người đọc sau.
     */
    viewFor: function (state, seat) {
        return CardBot.viewFor(state, seat);
    },

    /**
     * Ước lượng deadwood của đối thủ — bot KHÔNG được nhìn bài họ.
     *
     * Mô hình tuyến tính thô theo hai thứ nhìn thấy được: số lượt đã trôi qua và
     * số lá họ đã nhặt từ bãi. Hằng số lấy từ số đo của `gin-sim.js` (deadwood
     * trung bình của một tay 10 lá mới chia ≈ 47, và mỗi lượt bốc-bỏ tử tế bớt
     * được ~2,5 điểm). Cố ý KHÔNG chính xác: một ước lượng chính xác đòi hỏi
     * thông tin bot không có, và nếu nó đúng quá thì người chơi cảm thấy bị nhìn
     * trộm bài — đúng cái cảm giác không cứu được đã ghi ở CardBot.js.
     */
    estOppDeadwood: function (view) {
        var opp = 1 - view.seat;
        var f = view.flags || {};
        var turns = f.turns || 0;
        var takes = (f.takes && f.takes[opp]) || 0;
        var est = 47 - 2.5 * turns - 3 * takes;
        if (est < 4) est = 4;
        if (est > 60) est = 60;
        return est;
    },

    /**
     * Xác suất bị undercut nếu knock ngay với deadwood `myDw`.
     *
     * Hàm logistic quanh mốc "đối thủ thấp hơn mình 4 điểm": 4 là phần lay off
     * trung bình gỡ được cho người bị knock (đo trên sim), tức là ngay cả khi
     * đoán họ ngang mình thì khả năng bị lật vẫn quá nửa.
     */
    pUndercut: function (myDw, estOpp) {
        var z = (estOpp - myDw - 4) / 6;
        return 1 / (1 + Math.exp(z));
    }
};

/* ── bot ─────────────────────────────────────────────────────────────────── */

function GinBot(level, seed, persona) {
    CardBot.call(this, level, seed);
    this.persona = persona || null;
    this.seat = -1;
    this.gin = null;
    this.reset();
}

GinBot.prototype = Object.create(CardBot.prototype);
GinBot.prototype.constructor = GinBot;

/** Đầu mỗi VÁN (không phải đầu trận). Bộ nhớ bài là bộ nhớ trong một ván. */
GinBot.prototype.reset = function () {
    CardBot.prototype.reset.call(this);
    this.gin = {
        pile: [],       // mọi lá đã bị bỏ xuống bãi, theo thứ tự
        oppWants: [],   // lá đối thủ NHẶT TỪ BÃI — nó đang gom vùng đó
        waited: 0       // số lượt đã có quyền knock mà chọn chờ Gin
    };
};

/**
 * Ghi nhận một sự kiện công khai. Được gọi cho MỌI nước của CẢ HAI ghế, kể cả
 * nước của chính bot (08-BOT-CHUNG §3).
 *
 * Trí nhớ ở đây là trí nhớ ĐẦY ĐỦ; việc cắt ngắn theo cấp độ nằm ở `_pile()`.
 * Ghi thiếu ngay từ đây thì sau này không nâng cấp bot lên được nữa mà không sửa
 * lại cả chuỗi sự kiện.
 */
GinBot.prototype.observe = function (view, ev) {
    CardBot.prototype.observe.call(this, view, ev);
    if (!ev) return;
    if (view && view.seat >= 0) this.seat = view.seat;

    if (ev.type === 'discard' || ev.type === 'knock' || ev.type === 'gin') {
        this.gin.pile.push(ev.card);
    } else if (ev.type === 'take_discard') {
        // Lá rời khỏi bãi: nó không còn là "lá chết" nữa, gỡ khỏi trí nhớ bãi.
        var k = this.gin.pile.lastIndexOf(ev.card);
        if (k >= 0) this.gin.pile.splice(k, 1);
        // Đối thủ nhặt lá ngửa = nó tự khai đang gom vùng nào. Đây là chi tiết
        // khiến bot HARD trông "để ý mình" (§5.2).
        if (ev.seat !== this.seat) this.gin.oppWants.push(ev.card);
    }
};

/* ── trí nhớ theo cấp độ (§9.1 dòng cuối bảng) ───────────────────────────── */

/** EASY chỉ nhớ 4 lá gần nhất; NORMAL/HARD nhớ cả ván. */
GinBot.prototype._pile = function () {
    if (this.level === 'EASY') {
        var n = this.gin.pile.length;
        return this.gin.pile.slice(Math.max(0, n - GinBot.EASY_MEM));
    }
    return this.gin.pile;
};

/* ── quyết định ──────────────────────────────────────────────────────────── */

/**
 * Điểm vào duy nhất. Trả `{ move, delayMs }`.
 *
 * `moves` phải là mảng lấy từ `GinState.legalMoves` — bot không tự bịa nước.
 */
GinBot.prototype.decide = function (view, moves) {
    this.seat = view.seat;
    if (!moves || !moves.length) return null;

    var phase = (view.flags && view.flags.phase) || 'DRAW';
    if (phase === 'UPCARD') return this._upcard(view, moves);
    if (phase === 'DRAW') return this._draw(view, moves);
    return this._discard(view, moves);
};

/* ── §1.2 vòng mở đầu ────────────────────────────────────────────────────── */

/**
 * Lấy lá ngửa đầu ván hay bỏ qua.
 *
 * Dùng đúng phép cân của §5.1 nhưng HẠ NGƯỠNG MỘT ĐIỂM: bỏ qua ở đây không phải
 * là "để dành", nó là ĐƯA LÁ ĐÓ CHO ĐỐI THỦ ngay lập tức (§1.2 bước 2). Cái giá
 * đó không có ở lượt bốc bình thường, nơi bỏ qua chỉ có nghĩa là bốc nọc.
 */
GinBot.prototype._upcard = function (view, moves) {
    var take = null, pass = null, i;
    for (i = 0; i < moves.length; i++) {
        if (moves[i].t === 'UP_TAKE') take = moves[i];
        else pass = moves[i];
    }
    if (!take) return { move: pass, delayMs: this.thinkDelay(GinDefs.CX_DRAW) };

    var ev = this._evalTake(view, 1);
    return {
        move: (ev.value > 0) ? take : pass,
        delayMs: this.thinkDelay(GinDefs.CX_DRAW)
    };
};

/* ── §5.1 bốc ───────────────────────────────────────────────────────────── */

/**
 * KHÔNG cho epsilon vào quyết định bốc, và đây là chỗ đáng đọc kỹ nhất file.
 *
 * `CardBot.pick` bốc ngẫu nhiên trong TOP-3. Nhưng pha này chỉ có ĐÚNG HAI nước,
 * nên "top-3" thoái hoá thành "luôn chọn nước tệ hơn". Với EASY (eps 0,25) mà lại
 * quay xúc xắc hai lần mỗi lượt (bốc + bỏ) thì 44% số lượt có ít nhất một nước
 * hỏng. Đo được: tỉ lệ NORMAL thắng EASY nhảy từ 59% lên 88% chỉ vì cái này —
 * epsilon nuốt trọn vai trò của cả bảng cấp độ, tức là bot dễ đang yếu vì ĐI BỪA
 * chứ không vì THIẾU TRI THỨC. Đó đúng là luật 2 của 08-BOT-CHUNG bị vi phạm.
 *
 * Nên EASY yếu ở pha này bằng NGƯỠNG SAI (`TAKE_GAIN_MIN_EASY`): nó tham lá ngửa,
 * lộ bài, và bỏ phí lượt bốc nọc. Sai lầm ấy nhất quán, người chơi đọc ra được, và
 * đọc ra được thì mới có cảm giác thắng vì mình giỏi. Epsilon vẫn còn nguyên ở
 * pha BỎ LÁ, nơi có 11 nước và TOP-3 là một tập nước thật sự hợp lý.
 */
GinBot.prototype._draw = function (view, moves) {
    var stock = null, disc = null, i;
    for (i = 0; i < moves.length; i++) {
        if (moves[i].t === 'DRAW_STOCK') stock = moves[i];
        else if (moves[i].t === 'DRAW_DISCARD') disc = moves[i];
    }
    if (!disc) return { move: stock, delayMs: this.thinkDelay(GinDefs.CX_DRAW) };

    var ev = this._evalTake(view, 0);
    return {
        move: (ev.value > 0) ? disc : stock,
        delayMs: this.thinkDelay(GinDefs.CX_DRAW)
    };
};

/**
 * Cân lá trên bãi. Trả `{ gain, completes, value }`; `value > 0` nghĩa là đáng lấy.
 *
 * `discount` là phần hạ ngưỡng cho vòng mở đầu (xem `_upcard`).
 *
 * Ba cửa lấy, đúng §5.1:
 *   • giảm deadwood ít nhất `TAKE_GAIN_MIN` điểm,
 *   • HOẶC lá đó vào thẳng một bộ,
 *   • HOẶC nó ghép vào một "gần-bộ" (đã có 2 lá chờ 1) trong lúc bài đang xấu.
 *
 * Ba cấp khác nhau ở ĐÚNG HAI CON SỐ, không ở thuật toán:
 *   EASY   ngưỡng 1  — lấy gần như mọi lá có lợi. Đây là lỗ hổng CÓ CHỦ Ý (§9.2):
 *                      người chơi tinh ý đọc được nó đang gom gì rồi bịt đường.
 *   NORMAL ngưỡng 5.
 *   HARD   ngưỡng 5 + TAKE_INFO_COST — nó trả giá cho việc LỘ THÔNG TIN, nên bỏ
 *                      qua những lá chỉ lợi 2-3 điểm.
 */
GinBot.prototype._evalTake = function (view, discount) {
    var hand = view.myHand;
    var top = view.discard.length ? view.discard[view.discard.length - 1] : -1;
    if (top < 0) return { gain: 0, completes: false, value: -99 };

    var cur = GinMeld.best(hand).deadwood;
    var plus = hand.concat([top]);
    var bp = GinMeld.best(plus);

    // Lá mới có nằm trong bộ của cách chia tốt nhất không. Một lần gọi thay cho
    // việc đếm và so số bộ trước/sau — đếm bộ sai ở tay có tứ quý (một bộ 4 lá
    // có thể tách thành hai cách cùng số bộ mà khác hẳn giá trị).
    var completes = (bp.loose.indexOf(top) < 0);

    var bestAfter = cur;
    for (var i = 0; i < plus.length; i++) {
        if (plus[i] === top) continue;          // §1.3 — không bỏ lại lá vừa lấy
        var dw = GinMeld.deadwoodAfterDiscard(plus, plus[i]);
        if (dw < bestAfter) bestAfter = dw;
    }
    var gain = cur - bestAfter;

    var th = (this.level === 'EASY') ? GinDefs.TAKE_GAIN_MIN_EASY : GinDefs.TAKE_GAIN_MIN;
    if (this.level === 'HARD') th += GinDefs.TAKE_INFO_COST;
    th -= (discount || 0);

    var value = gain - th;
    if (completes) value += 6;                  // vào thẳng bộ thì luôn đáng lấy
    if (cur > GinDefs.TAKE_DESPERATE_DW &&
        CardAI.meldPotential(hand, top) >= 4) value += 2;   // "gần-bộ" lúc bài xấu

    return { gain: gain, completes: completes, value: value };
};

/* ── §5.2 + §5.3 bỏ lá / knock ───────────────────────────────────────────── */

GinBot.prototype._discard = function (view, moves) {
    var i, m;
    var gin = null, bigGin = null, bestKnock = null;
    var discards = [];

    for (i = 0; i < moves.length; i++) {
        m = moves[i];
        if (m.t === 'BIG_GIN') bigGin = m;
        else if (m.t === 'GIN') { if (!gin) gin = m; }
        else if (m.t === 'KNOCK') { if (!bestKnock || m.dw < bestKnock.dw) bestKnock = m; }
        else discards.push(m);
    }

    // Deadwood = 0 thì đi Gin, LUÔN LUÔN, ở cả ba cấp (§5.3). Không có phiên bản
    // "bot dễ thì bỏ lỡ Gin" — bỏ lỡ Gin không phải chơi dở, nó là không biết luật.
    if (bigGin) return { move: bigGin, delayMs: this.thinkDelay(GinDefs.CX_KNOCK) };
    if (gin) return { move: gin, delayMs: this.thinkDelay(GinDefs.CX_KNOCK) };

    if (bestKnock && this._shouldKnock(view, bestKnock)) {
        return { move: bestKnock, delayMs: this.thinkDelay(GinDefs.CX_KNOCK) };
    }
    if (bestKnock) this.gin.waited++;

    return {
        move: this._pickDiscard(view, discards),
        delayMs: this.thinkDelay(GinDefs.CX_DISCARD)
    };
};

/**
 * Knock hay chờ Gin (§5.3).
 *
 * EASY: knock gần như ngay — chờ đúng `EASY_KNOCK_WAIT` = 1 lượt.
 *
 * Bản đầu ghi thẳng `return true` với lý do "knock sớm là bị undercut liên tục".
 * Đo 800 trận thì lý do đó SAI: undercut chỉ 8,4% (mốc §9 là 28-38%) và deadwood
 * đối thủ lúc knock trung bình 22,2 — knock sớm không bị undercut, vì lúc đó đối
 * thủ còn chưa gom được gì thì lấy đâu ra người undercut. Undercut chỉ sinh ra khi
 * HAI bên cùng gần xong mà một bên knock trước.
 *
 * Nên sửa thành "chờ mấy lượt rồi mới knock" và đo tiếp. Kết quả lại lật lần nữa:
 * chờ càng lâu EASY càng MẠNH (NORMAL thắng 77,3% ở wait 0, tụt xuống 64,0% ở
 * wait 4), vì mỗi lượt chờ là một lần bốc thêm để hạ deadwood — nước hay, không
 * phải nước dở. Vậy `EASY_KNOCK_WAIT` KHÔNG phải một khuyết điểm giả cho cấp dễ,
 * nó chỉ là cần gạt tỉ lệ thắng; số đo cả bảng nằm ở GinDefs.
 *
 * Khuyết điểm THẬT của EASY nằm ở ba chỗ khác, và cả ba đã có sẵn: epsilon 0.25
 * (bốc nước hạng 2-3), không nhớ bài (MEM 0), và lấy lá bãi bừa (TAKE_GAIN_MIN_EASY
 * = 0 ⇒ 40,5% lượt lấy lá bãi, đúng thói quen §9.2 người chơi đọc được).
 */
GinBot.prototype._shouldKnock = function (view, knock) {
    if (this.level === 'EASY') {
        // Nọc cạn thì thôi mơ mộng, knock luôn — không thì ván hoà nọc, mà hoà
        // nọc không cho ai điểm nào cả.
        return this.gin.waited >= GinDefs.EASY_KNOCK_WAIT ||
               view.stockLeft < GinDefs.KNOCK_STOCK_LOW;
    }

    var dw = knock.dw;
    var stockLeft = view.stockLeft;
    var opp = 1 - view.seat;
    var takes = (view.flags.takes && view.flags.takes[opp]) || 0;

    // NGƯỠNG CỨNG, không cấp nào ở trên EASY được vượt: knock với deadwood 8-10
    // khi nọc còn dày là dâng undercut cho đối thủ. Đây chính là chỗ AI kém tự
    // thua (§5.3). Nằm TRƯỚC mọi điều kiện khác nên nó không bị (a)(b)(c) lật.
    if (dw >= GinDefs.KNOCK_FEAR_DW && stockLeft > GinDefs.KNOCK_FEAR_STOCK) return false;

    var basic = (stockLeft < GinDefs.KNOCK_STOCK_LOW) ||
                (dw <= GinDefs.KNOCK_SAFE_DW) ||
                (takes >= GinDefs.KNOCK_OPP_TAKES);

    if (this.level !== 'HARD') {
        // NORMAL: đủ ba điều kiện (a)(b)(c), và chờ Gin tối đa 3 lượt rồi thôi.
        return basic || this.gin.waited >= GinDefs.KNOCK_WAIT_MAX;
    }

    // HARD: so EV thật (§9.3). Persona chỉ vặn ±10% vế "chờ", không đổi `level`.
    var estOpp = GinAI.estOppDeadwood(view);
    var pUnder = GinAI.pUndercut(dw, estOpp);
    var diff = Math.max(0, dw - estOpp);
    var evKnock = (estOpp - dw) - pUnder * (diff + GinDefs.UNDERCUT_BONUS);

    var pGin = this._pGin(view);
    var evWait = pGin * (estOpp + GinDefs.GIN_BONUS) *
                 GinDefs.HARD_WAIT_DISCOUNT * this.trait('hold');

    if (evKnock > evWait) return true;
    return basic && this.gin.waited >= GinDefs.KNOCK_WAIT_MAX;
};

/**
 * §9.3 — mô phỏng xác suất đi được Gin trong 3 lượt bốc tới.
 *
 * TÚI CHƯA LỘ = 52 lá trừ tay mình trừ bãi thải. Nọc và tay đối thủ nằm CHUNG
 * một túi vì bot không được biết lá nào ở đâu (08-BOT-CHUNG §2 luật 1). Tách ra
 * là gian lận, và nó lộ ra ở chỗ bot đoán quá chuẩn.
 *
 * Mỗi lần thử chỉ gọi `GinMeld.best` một lần cho mỗi lượt bốc (bốc lên 11 lá,
 * vứt lá lẻ đắt nhất) thay vì thử cả 11 lá bỏ. Đó là cái giá phải trả cho ngân
 * sách 8ms/lượt: 200 × 3 = 600 lần gọi đã sát trần rồi, thử đủ 11 lá là gấp mười
 * một lần nữa. Con số ra hơi thấp hơn thực tế một chút, và đó là hướng sai AN
 * TOÀN — bot chờ Gin ít hơn chứ không nhiều hơn.
 */
GinBot.prototype._pGin = function (view) {
    var seen = CardAI.seenTable();
    CardAI.markSeen(seen, view.myHand);
    CardAI.markSeen(seen, view.discard);
    var bag = CardAI.unseen(seen);
    if (bag.length < GinDefs.HARD_LOOKAHEAD) return 0;

    // Điểm xuất phát: tay 10 lá sau khi đã bỏ lá tốt nhất.
    var start = null, bestDw = 999, i;
    for (i = 0; i < view.myHand.length; i++) {
        var rest = [];
        for (var j = 0; j < view.myHand.length; j++) {
            if (j !== i) rest.push(view.myHand[j]);
        }
        var d = GinMeld.best(rest).deadwood;
        if (d < bestDw) { bestDw = d; start = rest; }
    }
    if (!start) return 0;
    if (bestDw === 0) return 1;

    var hits = 0;
    for (var t = 0; t < GinDefs.HARD_TRIALS; t++) {
        var hand = start.slice();
        for (var step = 0; step < GinDefs.HARD_LOOKAHEAD; step++) {
            var c = bag[this.rng.int(bag.length)];
            if (hand.indexOf(c) >= 0) continue;      // đã bốc ở lượt trước trong cùng lần thử
            hand.push(c);
            var b = GinMeld.best(hand);
            if (b.deadwood === 0) { hits++; break; }
            // Vứt lá lẻ đắt nhất. Không có lá lẻ nào (11 lá đều vào bộ) thì đã
            // trúng nhánh deadwood 0 ở trên rồi.
            var worst = b.loose[0], wv = CardDefs.deadwoodValue(worst);
            for (i = 1; i < b.loose.length; i++) {
                var v = CardDefs.deadwoodValue(b.loose[i]);
                if (v > wv) { wv = v; worst = b.loose[i]; }
            }
            hand.splice(hand.indexOf(worst), 1);
        }
    }
    return hits / GinDefs.HARD_TRIALS;
};

/**
 * §5.2 — chọn lá bỏ.
 *
 * `cost` càng THẤP càng tốt, nên điểm nạp vào `pick` là `-cost` (pick lấy điểm
 * CAO nhất). Bốn số hạng đúng theo tài liệu, và ba cấp bật/tắt từng số hạng chứ
 * không đổi công thức — đây là chỗ luật 2 của 08-BOT-CHUNG được cài cụ thể nhất.
 */
GinBot.prototype._pickDiscard = function (view, discards) {
    if (!discards.length) return null;

    var hand = view.myHand;
    var mem = this.memLevel();
    var usePotential = (this.level !== 'EASY');     // §9.1 dòng 2
    var useDead = (this.level !== 'EASY');          // §9.1 dòng 4
    var useRead = (this.level === 'HARD');          // §9.1 dòng 3

    var pool = this._forbidden(hand, discards);

    var scored = [];
    for (var i = 0; i < pool.length; i++) {
        var m = pool[i];
        var cost = m.dw;

        if (usePotential) {
            // Bỏ lá đang chờ ghép là tự phá bộ tương lai của mình. Không có số
            // hạng này thì bot vứt mất 6♥ trong lúc đang giữ 5♥7♥ (§9.2 mục 3).
            cost += GinDefs.DISC_POTENTIAL * CardAI.meldPotential(hand, m.c) *
                    this.trait('hold');
        }
        if (useRead) {
            cost += GinDefs.DISC_OPP_READ * this._oppWants(m.c) * this.trait('safety');
        }
        if (useDead && mem >= 1) {
            // Lá "chết": thứ có thể ghép với nó đã nằm hết dưới bãi ⇒ giữ lại vô
            // ích, mà bỏ đi cũng không nuôi ai. Trừ điểm = ưu tiên bỏ.
            cost -= GinDefs.DISC_DEAD * this._deadCount(m.c);
        }

        scored.push({ move: m, score: -cost });
    }

    return this.pick(scored);
};

/**
 * DANH SÁCH CẤM — lọc TRƯỚC khi epsilon đụng vào (08-BOT-CHUNG §2 luật 3).
 *
 * Đúng một điều cấm, và nó cấm ở CẢ BA CẤP: không bỏ một lá đang nằm trong bộ,
 * chừng nào còn lá lẻ để bỏ. Đây không phải nước "dở", nó là nước trông như GAME
 * HỎNG: cuối ván ngửa bài ra, người chơi thấy máy vứt 7♠ khỏi dãy 7♠8♠9♠ thì kết
 * luận là phần chia bộ tính sai, chứ không kết luận là bot dễ.
 *
 * Chỉ áp cho nước DISCARD thường. KNOCK và GIN không đi qua đây: ở đó lá bỏ được
 * chọn theo deadwood còn lại và ván kết thúc ngay, bỏ lá nào cũng không nuôi ai.
 */
GinBot.prototype._forbidden = function (hand, discards) {
    var inMeld = {};
    var b = GinMeld.best(hand);
    if (!b.loose.length) return discards;      // 11 lá đều vào bộ: buộc phải phá

    var i, j;
    for (i = 0; i < b.melds.length; i++) {
        for (j = 0; j < b.melds[i].length; j++) inMeld[b.melds[i][j]] = true;
    }

    var out = [];
    for (i = 0; i < discards.length; i++) {
        if (!inMeld[discards[i].c]) out.push(discards[i]);
    }
    // Lá lẻ duy nhất lại đúng là lá vừa nhặt từ bãi (cấm bỏ lại, §1.3) ⇒ danh sách
    // rỗng. Khi đó thả rào, vì "không đi nước nào" không phải một lựa chọn.
    return out.length ? out : discards;
};

/** Lá này có khớp với thứ đối thủ đang gom không (chỉ HARD dùng). */
GinBot.prototype._oppWants = function (card) {
    var n = 0, r = card % 13, s = (card / 13) | 0;
    for (var i = 0; i < this.gin.oppWants.length; i++) {
        var w = this.gin.oppWants[i];
        var wr = w % 13, ws = (w / 13) | 0;
        if (wr === r) n++;
        else if (ws === s && Math.abs(wr - r) <= 2) n++;
    }
    return n > 2 ? 2 : n;
};

/** Bao nhiêu lá có thể ghép với lá này đã nằm dưới bãi (lá càng "chết" càng cao). */
GinBot.prototype._deadCount = function (card) {
    var pile = this._pile();
    var n = 0, r = card % 13, s = (card / 13) | 0;
    for (var i = 0; i < pile.length; i++) {
        var p = pile[i];
        if (p === card) continue;
        var pr = p % 13, ps = (p / 13) | 0;
        if (pr === r) n++;
        else if (ps === s && Math.abs(pr - r) <= 2) n++;
    }
    return n;
};

// EASY chỉ nhớ 4 lá gần nhất dưới bãi (§9.1). Bốn là con số của một người mới:
// đủ để không bỏ trùng ngay lá vừa thấy, không đủ để biết bộ nào đã chết.
GinBot.EASY_MEM = 4;

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GinAI: GinAI, GinBot: GinBot };
}
