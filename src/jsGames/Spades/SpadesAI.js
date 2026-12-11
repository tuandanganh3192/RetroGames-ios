/**
 * Spades — SpadesAI.js — bot đặt cược và chọn lá. KHÔNG một dòng `cc`.
 *
 * ── VÌ SAO KHÔNG DÙNG MONTE CARLO ────────────────────────────────────────
 *
 * Spades là game thông tin không đầy đủ, và cách "đúng sách" là mô phỏng: đoán
 * vài trăm cách chia bài còn lại, thử từng nước, chọn nước thắng nhiều nhất.
 * Ở đây KHÔNG làm thế, và đây là quyết định có chủ ý:
 *
 *   1. Mỗi nước phải sao chép trạng thái bàn hàng nghìn lần. Rác object dồn
 *      giữa ván trên SpiderMonkey là đúng con đường đã làm sập game ở
 *      `drawnode-ve-lai-moi-khung-lam-crash` — SIGSEGV giữa trận, không log,
 *      không stack. Một ván Spades dài 13 vòng, 52 nước; sập ở vòng 11 là mất
 *      trắng 10 phút của người chơi.
 *   2. Bàn Spades chỉ có BA ẩn số, và luật bắt buộc theo chất bóc chúng ra rất
 *      nhanh: ai không theo chất là hết chất, không ngoại lệ. Cộng với sổ bài
 *      đã ra (chia hết 52 lá, không có bài chờ) thì đến vòng 6-7 bot đã biết
 *      gần như chính xác bài của cả bàn. Chỗ nào biết chắc thì mô phỏng không
 *      thêm được gì.
 *   3. Chỉ tiêu: ~1ms mỗi nước, TRẦN CỨNG 8ms trên BlueStacks A11 (§8.5). Cây
 *      tìm kiếm không có cách nào vào được ngân sách đó ở khung 60fps.
 *
 * Nên bot ở đây là HEURISTIC + ĐẾM BÀI: sáu mức ưu tiên xếp theo thứ tự, mức
 * nào khớp thì quyết luôn. Đọc từ trên xuống là đọc được cả chiến thuật.
 *
 * ── §8.4 — ĐỒNG ĐỘI KHÔNG BAO GIỜ CHƠI DỞ ────────────────────────────────
 *
 * Chỗ Bắc (seat 2) là ĐỒNG ĐỘI của người chơi. Chọn "DỄ" nghĩa là muốn THẮNG
 * DỄ HƠN, không phải muốn đồng đội phá mình. Nên:
 *   - Đồng đội KHÔNG bao giờ chạy ở EASY (SpadesTable ép nó lên NORMAL).
 *   - Đồng đội không cược Nil ở EASY/NORMAL trừ khi bài không thể nhầm.
 *   - Đồng đội KHÔNG BAO GIỜ giành vòng của người chơi — mức ưu tiên 5 luôn
 *     bật, nó KHÔNG nằm trong bảng cấp độ.
 */

var SpadesAI = {

    TRUMP: 3,   // ♠

    /**
     * Bảng cấp độ. Đây là chỗ DUY NHẤT phân biệt ba mức — tách ra thành bảng
     * để đọc một chỗ là biết cấp nào thiếu gì, thay vì rải `if (level === 0)`
     * khắp file rồi quên mất một chỗ (và ba cấp hoá ra giống nhau trên máy
     * thật, đúng cái bẫy §8.5 dặn phải đo bằng tỉ lệ phạt bag).
     */
    CFG: [
        {   // 0 — EASY
            // eps 0.11 là mức ĐO ĐƯỢC, không phải chọn cho đẹp. 0.25 -> người
            // chơi thắng 84.8%, 0.18 -> 81.8%, 0.15 -> 80.8%, 0.11 -> 79.1%.
            // Mốc §8.5 là 72-80%. Đừng nâng lại lên 0.25 vì "EASY thì phải dở".
            name: 'EASY', eps: 0.11,
            count: false,       // không đếm bài, không dùng bảng chất rỗng
            crudeBid: true,     // cược chỉ đếm Át và K♠
            nilOk: false,       // không bao giờ Nil
            bagDodge: false,    // không tránh bag -> ăn thừa, tự ăn -100
            infer: false, sacrifice: false
        },
        {   // 1 — NORMAL
            name: 'NORMAL', eps: 0.08,
            count: true, crudeBid: false, nilOk: true, bagDodge: true,
            infer: false, sacrifice: false
        },
        {   // 2 — HARD
            name: 'HARD', eps: 0.0,
            count: true, crudeBid: false, nilOk: true, bagDodge: true,
            infer: true,        // suy bài đối thủ từ mức cược của họ
            sacrifice: true     // chịu bỏ Át để che Nil của đồng đội
        }
    ],

    cfg: function (level) { return SpadesAI.CFG[level] || SpadesAI.CFG[1]; },

    /* ══ ĐẶT CƯỢC (§3.1) ═══════════════════════════════════════════════ */

    /**
     * Đếm "vòng ăn được" của một tay bài, trả về số THỰC (chưa làm tròn).
     *
     * Bộ trọng số này không phải đoán: nó là bảng đếm bài của người chơi
     * Spades thật, đã ghi ở 03-SPADES.md §3.1. Điểm cốt lõi là chất chủ và
     * chất thường được tính KHÁC NHAU — K♠ gần như luôn ăn vì chỉ có A♠ trên
     * nó, còn K♦ trơ trọi thì ai cắt chủ cũng chết.
     */
    handStrength: function (hand, crude) {
        var i, c, t = 0;
        var spades = TrickKit.cardsOfSuit(hand, SpadesAI.TRUMP);
        var ns = spades.length;

        if (crude) {
            /* EASY — ĐẾM QUÂN TO, KHÔNG THẤY GÌ KHÁC.
             *
             * Người mới nhìn tay bài thấy Át, K, Q rồi cộng lại, không phân biệt
             * K♠ với K♦ trơ, không biết chất rỗng đáng giá, không biết chất dài
             * ăn vòng ở cuối. Nghĩa là họ cược XẤP XỈ ĐÚNG mức trung bình nhưng
             * SAI Ở TỪNG TAY — tay nhiều quân to thì cược thừa, tay dài chất thì
             * cược thiếu.
             *
             * Bản đầu chỉ đếm Át + K♠ nên EASY cược trung bình 1.81, tức là cả
             * phe chỉ nhận 3.6 vòng rồi ăn 9 vòng: gần như KHÔNG BAO GIỜ bị set
             * (1.3%) mà chết vì bag (4.44 lần phạt mỗi trận). Đó là chân dung
             * sai — người mới hay cược HỤT chứ không hụt đến mức ấy, và §8.5
             * chờ EASY bị set 32-40%.
             */
            for (i = 0; i < hand.length; i++) {
                var cr = hand[i] % 13;
                if (cr === 0) t += 1.1;             // Át
                else if (cr === 12) t += 0.85;      // K — không phân biệt chất
                else if (cr === 11) t += 0.45;      // Q
                else if (cr === 10) t += 0.15;      // J
            }
            if (ns > 3) t += (ns - 3) * 0.5;        // thấy mỗi "nhiều bích thì mạnh"
            return t;
        }

        var hasSp = function (rank) { return spades.indexOf(SpadesAI.TRUMP * 13 + rank) >= 0; };
        if (hasSp(0)) t += 1.0;                             // A♠
        if (hasSp(12)) t += (ns - 1 <= 1) ? 0.6 : 0.9;      // K♠ cần quân đỡ
        if (hasSp(11)) t += (ns - 1 <= 2) ? 0.4 : 0.7;      // Q♠ cần quân đỡ
        if (ns >= 3) t += 0.3;                              // ba chủ: gần như chắc một nhát cắt
        if (ns > 3) t += (ns - 3) * 0.8;                    // bích dài: cắt chủ

        for (var s = 0; s < 3; s++) {
            var cs = TrickKit.cardsOfSuit(hand, s);
            var n = cs.length;

            // Chất RỖNG chỉ đáng giá khi còn bích để cắt. Rỗng mà hết bích thì
            // chỉ là chỗ để nhả bài, không ăn được vòng nào.
            if (n === 0) { if (ns >= 3) t += 0.7; continue; }

            var has = function (rank) { return cs.indexOf(s * 13 + rank) >= 0; };
            if (has(0)) t += 0.95;
            if (has(12)) t += (n === 1) ? 0.35 : 0.65;
            if (has(11) && n > 2) t += 0.3;
            if (n === 1 && ns >= 3) t += 0.35;

            // Vòng của CHẤT DÀI. Chất 5 lá trở lên thì sau ba vòng đầu ba người
            // kia đã hết chất, mấy lá bé còn lại tự thành vòng ăn (nếu không bị
            // cắt chủ). Bảng §3.1 gốc bỏ sót khoản này, và đó chính là lý do
            // tổng cược cả bàn chỉ ra 8.6/13 ở lượt đo đầu tiên — ván nào cũng
            // thừa vòng nên cả hai phe cùng ăn -100 vì bag, trung bình 4 lần
            // mỗi trận. Xem docs/GAMES/Spades.md.
            if (n > 4) t += (n - 4) * 0.35;
        }
        return t;
    },

    /**
     * Có nên cược Nil không.
     *
     * `strict` dùng cho ĐỒNG ĐỘI của người chơi ở EASY/NORMAL: Nil hỏng là
     * -100 và người chơi không làm gì được, nên đồng đội chỉ Nil khi bài rõ
     * đến mức không thể nhầm.
     */
    /**
     * ĐIỂM RỦI RO của một tay bài nếu cược Nil. 0 là tay trong mơ.
     *
     * KHÔNG dùng lại `handStrength` cho việc này, dù nghe có vẻ tiết kiệm.
     * Hai câu hỏi khác hẳn nhau: handStrength hỏi "ăn được mấy vòng", Nil hỏi
     * "có lá nào KHÔNG THOÁT được không". Một tay 12 lá rác cộng một con J♠
     * lẻ có handStrength gần 0 nhưng Nil thì hỏng chắc — J♠ không có chỗ nào
     * để nhả.
     *
     * Đo bằng handStrength ở lượt đầu cho ra Nil thành công 36-48%, tức là
     * thua đồng xu. Mốc §8.5 là 58-80%.
     */
    nilRisk: function (hand) {
        var risk = 0, i, p, n, cs, s;

        var sp = TrickKit.cardsOfSuit(hand, SpadesAI.TRUMP);
        // Bích DÀI là án tử: cuối ván trong tay chỉ còn bích, buộc phải dẫn
        // bích, và lá bích nào cũng có thể thành vòng ăn.
        if (sp.length >= 5) return 99;
        if (sp.length === 4) risk += 3;
        else if (sp.length === 3) risk += 1;
        for (i = 0; i < sp.length; i++) {
            p = TrickKit.power(sp[i]);
            if (p >= 10) return 99;             // J♠ trở lên: không nhả đi đâu được
            if (p >= 8) risk += 1;              // 9♠/10♠: nguy khi bích đã cạn
        }

        for (s = 0; s < 3; s++) {
            cs = TrickKit.cardsOfSuit(hand, s);
            n = cs.length;
            for (i = 0; i < cs.length; i++) {
                p = TrickKit.power(cs[i]);
                if (p >= 12) return 99;         // A hoặc K: chắc chắn ăn vòng
                if (p === 11) risk += (n >= 4) ? 1 : 2;   // Q: chất càng ngắn càng kẹt
                else if (p === 10) risk += (n >= 4) ? 0 : 1;
                else if (p >= 8 && n <= 2) risk += 1;      // 9/10 trong chất 2 lá
            }
        }
        return risk;
    },

    /**
     * Có nên cược Nil không.
     *
     * `strict` dùng cho ĐỒNG ĐỘI của người chơi ở EASY/NORMAL: Nil hỏng là
     * -100 và người chơi không làm gì được, nên đồng đội chỉ Nil khi bài rõ
     * đến mức không thể nhầm.
     */
    wantNil: function (hand, strength, cfg, strict) {
        if (!cfg.nilOk) return false;
        var risk = SpadesAI.nilRisk(hand);
        return strict ? (risk === 0) : (risk <= 1);
    },

    /**
     * Cược của một chỗ. Trả về { bid, blind }.
     *
     * `state.bids` đã có cược của những người nói TRƯỚC — người nói sau nghe
     * được, và phải điều chỉnh: bàn đã nói tổng cao thì bài mình bị "đếm trùng"
     * (ai cũng tưởng con K của mình ăn), nói thấp thì có vòng bỏ không.
     */
    chooseBid: function (state, seat, level, opts) {
        opts = opts || {};
        var cfg = SpadesAI.cfg(level);
        var hand = state.hands[seat];
        var t = SpadesAI.handStrength(hand, cfg.crudeBid);

        if (SpadesAI.wantNil(hand, t, cfg, !!opts.strictNil))
            return { bid: 0, blind: false };

        // Blind Nil: chỉ khi luật cho (đang thua >= 100) VÀ bài đã yếu sẵn.
        // Không cho bot tung đồng xu ±200 — nó phá cân bằng cả trận và người
        // chơi thấy như game gian.
        if (cfg.nilOk && state.canBlindNil(seat) && t < 1.2 && !opts.strictNil)
            return { bid: 0, blind: true };

        // LÀM TRÒN, không cắt sàn. Math.floor cắt trung bình nửa vòng mỗi người,
        // tức hai vòng cả bàn — đủ để cả bốn người cùng cược hụt và ván nào
        // cũng dư vòng.
        var bid = Math.round(t);

        // Điều chỉnh theo tổng cược đã nghe. Quy tắc §3.1 viết cho người nói
        // CUỐI (nghe đủ 3 người); ở đây suy rộng ra bằng cách CHIẾU tổng hiện
        // có lên 4 chỗ, nên người nói thứ ba cũng dùng được cùng một ngưỡng.
        //
        // Ngưỡng 13/10 chứ không phải 11/7 như bản thiết kế: 11/7 viết cho bảng
        // trọng số cũ (trung bình bàn ~8.6). Với bảng đã sửa, tổng bàn nằm quanh
        // 11-12 nên hai mốc kia không bao giờ chạm tới.
        var nBid = 0, sum = 0, i;
        for (i = 0; i < 4; i++) if (state.bids[i] >= 0) { nBid++; sum += state.bids[i]; }
        if (nBid >= 2) {
            var proj = (sum + bid) * 4 / (nBid + 1);
            if (proj >= 13) bid -= 1;
            else if (proj <= 10) bid += 1;
        }

        /* EASY — CƯỢC THẤT THƯỜNG.
         *
         * Hai mốc §8.5 của EASY thoạt nhìn mâu thuẫn: vừa BỊ SET 32-40% (phải
         * cược thừa) vừa ăn 2.2-3.2 lần phạt bag mỗi trận (phải cược thiếu).
         * Không một mức cược cố định nào cùng lúc thoả cả hai. Chỉ có một chân
         * dung duy nhất khớp: người mới cược BẤP BÊNH — hôm thì hô 6 với tay
         * bài rác, hôm thì hô 1 rồi ăn tám vòng.
         *
         * Vì thế nhiễu này KHÔNG phải để "cho có ngẫu nhiên", nó là cả cấp độ
         * EASY. Bỏ nhiễu đi thì EASY cược đúng ~2.8 và tỉ lệ thắng của người
         * chơi tụt xuống 65%, thấp hơn hẳn mốc 72-80%.
         *
         * Biên độ phải ĐO chứ không đoán: nhiễu đều -2..+2 đẩy tỉ lệ thắng của
         * người chơi vọt lên 90%, quá xa mốc trên 80%. Bảng dưới (-1..+2, lệch
         * nhẹ lên trên để còn bị set) đo được 84.8% — vẫn thừa, nên phần còn lại
         * gọt bằng `eps` (0.25 -> 0.11) chứ không nới thêm nhiễu cược: nới nhiễu
         * làm EASY cược hớ đến mức vô lý, còn eps chỉ làm nó đánh sai lá.
         * Chốt: eps 0.11 + bảng này = người chơi thắng 79.1% (800 trận).
         */
        if (cfg.crudeBid && opts.rng) {
            var r = opts.rng.int(8);
            bid += (r < 2) ? -1 : (r < 6) ? 0 : (r < 7) ? 1 : 2;
        }

        // Sàn 1, KHÔNG phải 0. Ở Spades cược 0 CHÍNH LÀ Nil — trả về 0 ở đây là
        // vô tình nhận hợp đồng ±100 mà bot không có ý định giữ. Đây là chỗ dễ
        // sai nhất của cả hàm.
        if (bid < 1) bid = 1;
        if (bid > 13) bid = 13;
        return { bid: bid, blind: false };
    },

    /* ══ CHỌN LÁ (§3.2) ════════════════════════════════════════════════ */

    /**
     * Lá `card` do `seat` đánh có ăn được vòng ĐANG MỞ không.
     *
     * Tính bằng phép so sánh thuần, KHÔNG dựng mảng tạm rồi gọi trickWinner:
     * hàm này chạy cho từng lá hợp lệ ở từng nước, tức khoảng 700 lần một ván.
     * Bảy trăm mảng rác một ván thì chưa chết ai, nhưng thói quen dựng mảng
     * trong vòng lặp nóng thì đã chết một lần rồi.
     */
    beatsNow: function (state, card, curCard) {
        if (curCard < 0) return true;                 // mình dẫn: coi như đang ăn
        var ls = (state.trick[0].card / 13) | 0;
        var cs = (card / 13) | 0;
        var ws = (curCard / 13) | 0;
        if (cs === SpadesAI.TRUMP) {
            if (ws === SpadesAI.TRUMP) return TrickKit.power(card) > TrickKit.power(curCard);
            return true;                              // cắt chủ đầu tiên
        }
        if (ws === SpadesAI.TRUMP) return false;
        if (cs !== ls) return false;                  // khác chất, không chủ
        return TrickKit.power(card) > TrickKit.power(curCard);
    },

    /** Lá đang thắng vòng đang mở, -1 nếu vòng chưa có lá nào. */
    winningCard: function (state) {
        if (state.trick.length === 0) return -1;
        var w = TrickKit.trickWinner(state.trick, SpadesAI.TRUMP);
        for (var i = 0; i < state.trick.length; i++)
            if (state.trick[i].seat === w) return state.trick[i].card;
        return -1;
    },

    /**
     * Nước đi của bot. Trả về id lá bài.
     *
     * `rng` là CardRng — bắt buộc truyền vào để bộ mô phỏng tái hiện được ván.
     * `opts.protectPartner` bật mức ưu tiên 5 vô điều kiện (đồng đội của người
     * chơi, §8.4 luật 3).
     */
    chooseCard: function (state, seat, level, rng, opts) {
        opts = opts || {};
        var cfg = SpadesAI.cfg(level);
        var legal = state.legalMoves(seat);
        if (legal.length === 1) return legal[0];

        var partner = SpadesState.partnerOf(seat);
        var team = SpadesState.teamOf(seat);
        var teamNeed = state.teamBid(team) - (state.tricksWon[seat] + state.tricksWon[partner]);

        // Hợp đồng đối phương còn thiếu bao nhiêu vòng — số này quyết định có
        // đáng nuốt bag để set họ hay không.
        var oteam = team ^ 1;
        var oppNeed = state.teamBid(oteam) -
                      (state.tricksWon[oteam] + state.tricksWon[oteam + 2]);

        var cur = SpadesAI.winningCard(state);
        var curSeat = (cur < 0) ? -1 : TrickKit.trickWinner(state.trick, SpadesAI.TRUMP);
        var amLast = state.trick.length === 3;

        // Nil "còn sống" = đã cược Nil và CHƯA ăn vòng nào. Nil đã hỏng thì
        // không còn gì để che hay để phá, quay về đánh thường.
        var partnerNil = state.isNil(partner) && state.tricksWon[partner] === 0;
        var oppNilSeat = -1, o;
        for (o = 0; o < 4; o++) {
            if ((o & 1) === team) continue;
            if (state.isNil(o) && state.tricksWon[o] === 0) oppNilSeat = o;
        }

        var ctx = {
            cfg: cfg, legal: legal, hand: state.hands[seat], seat: seat,
            partner: partner, teamNeed: teamNeed, oppNeed: oppNeed,
            cur: cur, curSeat: curSeat,
            amLast: amLast, partnerNil: partnerNil, oppNilSeat: oppNilSeat,
            // CHÍNH MÌNH cược Nil và chưa ăn vòng nào.
            selfNil: state.isNil(seat) && state.tricksWon[seat] === 0,
            protect: !!opts.protectPartner
        };

        /* Epsilon: thỉnh thoảng đánh bừa. Đây là thứ làm EASY THẬT SỰ dễ — bot
         * đánh sai chiến thuật thì người chơi ăn vòng, chứ không phải bot cố ý
         * nhường (nhường thì người chơi nhìn ra ngay và mất hết cảm giác thắng).
         *
         * NHƯNG KHÔNG ĐÁNH BỪA KHI CÓ NIL TRÊN BÀN.
         *
         * Nil là hợp đồng đã tuyên, người thật dở đến mấy cũng không quăng bừa
         * một con Át vào ván Nil của chính mình. Ở NORMAL eps=0.08 nghĩa là mỗi
         * ván có ~1 lá đánh bừa, mà một lá bừa trong tay Nil thì gần như chắc
         * chắn ăn vòng — đó là lý do Nil chỉ đạt 36-46% trong khi HARD (eps=0)
         * đạt 51%. Lọc epsilon ở đây, không phải ở trên đầu hàm, vì phải biết
         * selfNil/partnerNil trước đã.
         */
        if (cfg.eps > 0 && rng && !ctx.selfNil && !ctx.partnerNil &&
            rng.next() < cfg.eps)
            return legal[rng.int(legal.length)];

        return (state.trick.length === 0)
            ? SpadesAI._lead(state, ctx)
            : SpadesAI._follow(state, ctx);
    },

    /* ── ĐANG THEO ────────────────────────────────────────────────────── */

    _follow: function (state, ctx) {
        var legal = ctx.legal, cur = ctx.cur, i;

        // Chia lá hợp lệ thành ĂN được / KHÔNG ăn được. Mọi mức ưu tiên bên
        // dưới chỉ là chọn trong một trong hai rổ này.
        var wins = [], loses = [];
        for (i = 0; i < legal.length; i++) {
            if (SpadesAI.beatsNow(state, legal[i], cur)) wins.push(legal[i]);
            else loses.push(legal[i]);
        }

        /* ƯU TIÊN 0 — CHÍNH MÌNH CƯỢC NIL: TUYỆT ĐỐI KHÔNG ĂN VÒNG.
         *
         * Đây là mức đứng trên tất cả, kể cả hợp đồng của phe: ăn một vòng là
         * -100 (hoặc -200 nếu Blind), không có vòng nào bù lại nổi.
         *
         * Bỏ sót mức này ở lượt đo đầu tiên là tỉ lệ Nil thành công chỉ 22% —
         * bot cược Nil xong vẫn đánh như thường, thấy ăn được là ăn. Chỉ số Nil
         * ở §8.5 (58-68% / 70-80%) chính là để bắt đúng lỗi này.
         */
        if (ctx.selfNil) {
            /* Vòng này đằng nào cũng không về tay mình rồi, nên đây là cơ hội
             * VỨT BỚT lá nguy hiểm. Câu hỏi không phải "lá nào to nhất" mà
             * "lá nào sắp thành lá mạnh nhất còn sống" — con 8 rô khi A-K-Q-J-10
             * rô đã ra hết còn chết người hơn con K cơ lúc cơ chưa ai đánh.
             *
             * Nil hỏng chủ yếu ở CUỐI ván, khi trong tay chỉ còn toàn lá đã
             * thành trùm chất. Đo bằng power đơn thuần thì bỏ sót đúng nhóm ấy.
             */
            if (loses.length) {
                var dump = loses[0], dumpCov = 1e9;
                for (i = 0; i < loses.length; i++) {
                    var cov = TrickKit.higherOutstanding(state.ledger, ctx.hand, loses[i]);
                    if (cov < dumpCov ||
                        (cov === dumpCov &&
                         TrickKit.power(loses[i]) > TrickKit.power(dump))) {
                        dumpCov = cov; dump = loses[i];
                    }
                }
                return dump;
            }
            /* Lá nào cũng đang trên cơ. Nil CHƯA hỏng nếu còn người chưa ra
             * bài: đánh lá NHỎ NHẤT trong số đó để hai chỗ sau còn đè lên được.
             * Chỉ khi mình đánh cuối thì vòng mới chắc chắn về tay mình — lúc
             * đó Nil hỏng thật, quăng luôn lá to nhất cho nhẹ tay.
             *
             * Lấy `highest` ở cả hai trường hợp là tự tay dập Nil ở ghế hai và
             * ghế ba, dù còn tới hai cửa thoát. */
            return ctx.amLast ? TrickKit.highest(wins) : TrickKit.lowest(wins);
        }

        /* ƯU TIÊN 1 — ĐỒNG ĐỘI CƯỢC NIL: CHE CHO HỌ.
         *
         * Nil hỏng là -100, nặng hơn mọi tính toán vòng lẻ. Nếu đồng đội đang
         * là người thắng vòng thì PHẢI cướp lại; nếu họ chưa đánh thì ăn luôn
         * vòng này để họ được nhả bài tự do.
         */
        if (ctx.partnerNil && wins.length) {
            var partnerPlayed = false;
            for (i = 0; i < state.trick.length; i++)
                if (state.trick[i].seat === ctx.partner) partnerPlayed = true;

            if (ctx.curSeat === ctx.partner) return TrickKit.lowest(wins);
            if (!partnerPlayed) {
                // HARD chịu bỏ Át để chắc chắn khoá vòng; NORMAL ăn vừa đủ.
                return ctx.cfg.sacrifice ? TrickKit.highest(wins)
                                         : TrickKit.lowest(wins);
            }
        }

        /* ƯU TIÊN 2 — ĐỐI THỦ CƯỢC NIL: ĐẨY VÒNG CHO HỌ.
         *
         * Đối thủ Nil đang thắng vòng thì ĐỪNG cướp. Để họ ăn là -100 cho phe
         * họ — đắt hơn bất cứ vòng nào mình giành được. Đây là nước đi phản
         * trực giác nhất của Spades và là chỗ bot dở nhất lộ ra ngay.
         */
        if (ctx.oppNilSeat >= 0 && ctx.curSeat === ctx.oppNilSeat && loses.length)
            return TrickKit.highest(loses);   // nhả lá to nhất mà vẫn thua

        /* ƯU TIÊN 5 (xét SỚM) — ĐỒNG ĐỘI ĐANG THẮNG THÌ ĐỪNG GIÀNH.
         *
         * Đặt trước mức 3 vì nó là điều kiện chặn, không phải lựa chọn: giành
         * vòng của đồng đội không thêm vòng nào cho phe mà lại đốt một quân to.
         * Với đồng đội của NGƯỜI CHƠI thì mức này luôn bật, kể cả EASY (§8.4).
         */
        if (ctx.curSeat === ctx.partner && (ctx.amLast || ctx.protect) && loses.length)
            return TrickKit.lowest(loses);

        /* ƯU TIÊN 5b (chỉ HARD) — ĐỒNG ĐỘI ĐANG NẮM ĐẦU CHẤT: KHÔNG GIÀNH.
         *
         * Khác mức trên ở chỗ KHÔNG cần mình là người đánh cuối. Nếu lá đồng
         * đội đang thắng là lá mạnh nhất còn sống của chất dẫn thì người thứ tư
         * cũng không cướp nổi — vòng này coi như đã của phe mình, giành lấy chỉ
         * đốt thêm một quân to.
         */
        if (ctx.cfg.infer && ctx.curSeat === ctx.partner && loses.length &&
            TrickKit.isTopRemaining(state.ledger, ctx.hand, ctx.cur))
            return TrickKit.lowest(loses);

        /* ƯU TIÊN 3 — CÒN THIẾU VÒNG: ĂN BẰNG LÁ VỪA ĐỦ. */
        if (ctx.teamNeed > 0 && wins.length) {
            /* KỶ LUẬT GHẾ HAI (chỉ HARD).
             *
             * Đánh thứ hai trong bốn người thì còn HAI người chưa ra bài. Bỏ
             * một con Q hay K vào đây để rồi bị người thứ ba đè là mất trắng cả
             * quân lẫn vòng. Luật của bàn Spades thật: ghế hai chỉ ra quân to
             * khi đó là lá mạnh nhất còn sống.
             *
             * Chỉ nới khi hợp đồng đã gấp (còn thiếu nhiều hơn số vòng còn lại
             * chia đôi) — lúc đó phải liều, không còn chỗ mà chờ.
             */
            if (ctx.cfg.infer && state.trick.length === 1) {
                var left = 13 - state.trickNo;
                if (ctx.teamNeed * 2 <= left && loses.length) {
                    var safe = [];
                    for (i = 0; i < wins.length; i++)
                        if (TrickKit.isTopRemaining(state.ledger, ctx.hand, wins[i]))
                            safe.push(wins[i]);
                    if (!safe.length) return TrickKit.lowest(loses);
                    return TrickKit.lowest(safe);
                }
            }

            // Ưu tiên ăn bằng lá KHÔNG PHẢI chủ: giữ bích để cắt chủ vòng sau.
            var noTrump = [];
            for (i = 0; i < wins.length; i++)
                if (((wins[i] / 13) | 0) !== SpadesAI.TRUMP) noTrump.push(wins[i]);
            if (noTrump.length) return TrickKit.lowest(noTrump);
            return TrickKit.lowest(wins);     // buộc phải cắt: cắt bằng bích nhỏ nhất
        }

        /* ƯU TIÊN 4 — ĐỦ CƯỢC RỒI: TRÁNH BAG.
         *
         * Nhả lá TO NHẤT mà vẫn thua. Vừa không ăn thêm vòng dư, vừa tống được
         * quân to đi trước khi nó thành vòng dư bắt buộc ở cuối ván. Không có
         * mức này thì bot ăn hết mọi vòng ăn được và tự nộp -100 mỗi hai ván —
         * đúng chỉ số §8.5 dùng để nghiệm xem ba cấp có khác nhau thật.
         */
        if (ctx.teamNeed <= 0) {
            /* PHÁ HỢP ĐỒNG ĐỐI PHƯƠNG (chỉ HARD).
             *
             * Đủ cược rồi mà nhả hết vòng còn lại là DÂNG hợp đồng cho đối
             * phương. Phép tính rất lệch: ăn thêm một vòng dư chỉ tốn 1 điểm
             * (mười vòng dư mới thành -100), còn set được đối phương lấy đi
             * của họ 10 × số cược, thường là 40-60 điểm. Nuốt bag để set là
             * lãi gấp hàng chục lần.
             *
             * Đây là lỗ chiến thuật lớn nhất của bot trước khi vá: cả ba cấp
             * đều ngoan ngoãn nhường bài sau khi đủ cược, nên tỉ lệ set chỉ
             * ~10% trong khi mốc §8.5 của HARD là 14-19%.
             *
             * HARD chịu tới 1 vòng dư để đuổi theo; NORMAL chỉ phá khi CHƯA dư
             * vòng nào — thấy cơ hội rõ thì chộp, chứ không đánh đổi. Đó đúng
             * là khoảng cách giữa người chơi khá và người chơi giỏi, và là chỗ
             * tách hai cấp rõ nhất (HARD nuốt 0.56 lần phạt bag mỗi trận để đổi
             * lấy hơn 10 điểm phần trăm tỉ lệ thắng).
             */
            var canSet = ctx.cfg.infer ? (-ctx.teamNeed < 2) : (ctx.teamNeed === 0);
            if (ctx.cfg.bagDodge && canSet && ctx.oppNeed > 0 && wins.length)
                return TrickKit.lowest(wins);

            if (ctx.cfg.bagDodge) {
                if (loses.length) return TrickKit.highest(loses);
                return TrickKit.highest(wins);  // lá nào cũng ăn: ăn bằng lá to nhất
            }
            /* EASY — VƠ HẾT.
             *
             * Đủ cược rồi vẫn cứ ăn tiếp. Đây là thói quen của người mới chơi
             * Spades và là NGUỒN CHÍNH của điểm phạt -100 ở cấp DỄ. Nếu ở đây
             * cũng nhả lá thua như NORMAL thì EASY vô tình cũng tránh bag, ba
             * cấp ra cùng một tỉ lệ phạt và chỉ khác nhau trên giấy — đúng điều
             * §8.5 dặn phải nghiệm.
             */
            if (wins.length) return TrickKit.lowest(wins);
        }

        if (loses.length) return TrickKit.lowest(loses);
        return TrickKit.lowest(wins);
    },

    /* ── ĐANG DẪN ─────────────────────────────────────────────────────── */

    _lead: function (state, ctx) {
        var legal = ctx.legal, hand = ctx.hand, i;
        var counts = TrickKit.countSuits(hand);

        /* Chính mình Nil: dẫn lá có NHIỀU LÁ ĐÈ ĐƯỢC NHẤT còn sống.
         *
         * "Dẫn lá thấp nhất của chất dài nhất" là câu cửa miệng, và nó SAI ở
         * nửa sau ván. Con 2 rô nghe thì an toàn, nhưng nếu A-K-Q-J rô đã ra
         * hết thì con 2 ấy chính là lá mạnh nhất còn sống của chất rô và ăn
         * vòng chắc chắn. Cái quyết định an toàn không phải lá to hay nhỏ, mà
         * là CÒN BAO NHIÊU LÁ ĐÈ ĐƯỢC NÓ ở ba tay kia — và sổ bài đã đếm sẵn.
         *
         * Chất dài vẫn được ưu tiên, nhưng chỉ ở vai trò phân định khi hoà.
         */
        if (ctx.selfNil) {
            var nilPick = -1, nilCover = -1, nilLen = -1;
            for (i = 0; i < legal.length; i++) {
                var c = legal[i];
                var cover = TrickKit.higherOutstanding(state.ledger, hand, c);
                var len = counts[(c / 13) | 0];
                if (cover > nilCover ||
                    (cover === nilCover && len > nilLen) ||
                    (cover === nilCover && len === nilLen &&
                     TrickKit.power(c) < TrickKit.power(nilPick))) {
                    nilCover = cover; nilLen = len; nilPick = c;
                }
            }
            return nilPick >= 0 ? nilPick : TrickKit.lowest(legal);
        }

        /* Đồng đội Nil: dẫn CAO ở chất mình mạnh, để đồng đội nhả bài an toàn
         * và để mình giữ quyền dẫn. Dẫn thấp là đẩy vòng về phía đồng đội. */
        if (ctx.partnerNil) {
            var boss = -1;
            for (i = 0; i < legal.length; i++) {
                if (((legal[i] / 13) | 0) === SpadesAI.TRUMP) continue;
                if (!ctx.cfg.count) { if (legal[i] % 13 === 0) { boss = legal[i]; break; } continue; }
                if (TrickKit.isTopRemaining(state.ledger, hand, legal[i])) { boss = legal[i]; break; }
            }
            if (boss >= 0) return boss;
            return TrickKit.highest(legal);
        }

        /* Đối thủ Nil: dẫn THẤP ở chất họ chưa lộ rỗng, ép họ phải theo chất.
         * Lá thấp làm ba người kia dễ đánh cao hơn họ... nhưng nếu ai cũng chỉ
         * còn lá nhỏ thì chính họ phải ăn. Đây là cách duy nhất phá Nil mà
         * không phải đoán bài. */
        if (ctx.oppNilSeat >= 0) {
            var pick = -1, pv = 99;
            for (i = 0; i < legal.length; i++) {
                var s = (legal[i] / 13) | 0;
                if (s === SpadesAI.TRUMP) continue;
                if (ctx.cfg.count && state.voids[ctx.oppNilSeat][s]) continue;
                var v = TrickKit.power(legal[i]);
                if (v < pv) { pv = v; pick = legal[i]; }
            }
            if (pick >= 0) return pick;
        }

        /* Còn thiếu vòng: dẫn lá ĐẦU CHẤT (mạnh nhất còn sống) của chất dài
         * nhất. Chất dài thì sau khi quân to ra hết, quân nhỏ còn lại vẫn ăn
         * được vì ba người kia đã hết chất. */
        if (ctx.teamNeed > 0) {
            var best = -1, bestLen = -1;
            for (i = 0; i < legal.length; i++) {
                var su = (legal[i] / 13) | 0;
                if (su === SpadesAI.TRUMP) continue;
                var top = ctx.cfg.count
                    ? TrickKit.isTopRemaining(state.ledger, hand, legal[i])
                    : (legal[i] % 13 === 0);
                if (!top) continue;
                if (counts[su] > bestLen) { bestLen = counts[su]; best = legal[i]; }
            }
            if (best >= 0) return best;

            /* HARD: rút chủ. Khi mình dài bích và cả bàn cược thấp (tức không
             * ai khoe bích), dẫn bích cao là vét sạch quân cắt của đối thủ rồi
             * những vòng sau muốn ăn gì cũng được. NORMAL không làm — rút chủ
             * sai thời điểm là tự bỏ mất quân cắt. */
            if (ctx.cfg.infer && state.spadesBroken) {
                var mySp = counts[SpadesAI.TRUMP];
                var oppBid = state.bids[(ctx.seat + 1) & 3] + state.bids[(ctx.seat + 3) & 3];
                if (mySp >= 4 && oppBid <= 5) {
                    var sp = [];
                    for (i = 0; i < legal.length; i++)
                        if (((legal[i] / 13) | 0) === SpadesAI.TRUMP) sp.push(legal[i]);
                    if (sp.length) return TrickKit.highest(sp);
                }
            }
        }

        /* Đủ cược rồi, hoặc không có lá đầu chất: dẫn lá THẤP NHẤT của chất
         * NGẮN NHẤT. Hai cái lợi cùng lúc — không ăn vòng dư, và tạo chất rỗng
         * sớm để về sau nhả bài / cắt chủ tuỳ ý. */
        var pickS = -1, pickC = -1, bestN = 99;
        for (var su2 = 0; su2 < 3; su2++) {
            if (counts[su2] === 0 || counts[su2] >= bestN) continue;
            var cs = TrickKit.cardsOfSuit(legal, su2);
            if (!cs.length) continue;
            bestN = counts[su2]; pickS = su2; pickC = TrickKit.lowest(cs);
        }
        if (pickC >= 0) return pickC;
        return TrickKit.lowest(legal);
    }
};

/**
 * Một bot ngồi một chỗ. Giữ rng riêng để hai bot cùng cấp độ không đánh giống
 * hệt nhau — bốn chỗ cùng một chuỗi số ngẫu nhiên thì cả bàn "sai" cùng lúc và
 * ván nào cũng na ná ván nào.
 */
var SpadesBot = function (seat, level, opts) {
    this.seat = seat;
    this.level = level | 0;
    this.opts = opts || {};
    this.rng = new CardRng(((seat + 1) * 0x9E3779B1) ^ ((this.opts.seed | 0) + seat));
};

SpadesBot.prototype.bid = function (state) {
    return SpadesAI.chooseBid(state, this.seat, this.level,
                              { strictNil: !!this.opts.strictNil, rng: this.rng });
};

SpadesBot.prototype.pick = function (state) {
    return SpadesAI.chooseCard(state, this.seat, this.level, this.rng,
                               { protectPartner: !!this.opts.protectPartner });
};

/**
 * Sức nặng của một lá trong cú đổi bài Blind Nil: to hơn = dễ ăn vòng hơn. Bích
 * cộng thêm 20 vì là chất chủ — 2♠ vẫn cắt được A♦.
 */
SpadesAI._swapWeight = function (c) {
    return TrickKit.power(c) + ((((c / 13) | 0) === SpadesAI.TRUMP) ? 20 : 0);
};

/**
 * Hai lá NGƯỜI CƯỢC đưa cho đồng đội sau khi Blind Nil: bỏ đi những quân TO
 * NHẤT, ưu tiên bích cao. Cược Nil rồi mà còn giữ A♠ thì chắc chắn hỏng.
 */
SpadesAI.blindGive = function (hand) {
    var rank = hand.slice().sort(function (a, b) {
        return SpadesAI._swapWeight(b) - SpadesAI._swapWeight(a);
    });
    return rank.slice(0, 2);
};

/**
 * Hai lá ĐỒNG ĐỘI trả lại — chiều NGƯỢC LẠI: nhỏ nhất, tránh bích.
 *
 * ── ĐỪNG DÙNG `blindGive` CHO CHÂN NÀY (#576) ────────────────────────────
 *
 * Cú đổi Blind Nil có hai chân ngược hướng nhau và chỉ khác nhau ở dấu của phép
 * so sánh, nên rất dễ gọi nhầm — bản đầu gọi thẳng `blindGive` cho cả hai, đo
 * trên máy thì đồng đội trả về đúng Q♠ và 10♠, hai quân TO NHẤT của họ. Hỏng cả
 * hai đầu cùng lúc: người cược cầm bài chắc chắn ăn vòng nên -200 gần như cầm
 * chắc, mà đồng đội thì bị rút mất đúng hai lá dùng để đỡ.
 *
 * Luật thật: người cược đẩy quân to sang cho đồng đội (họ có cược, họ ăn vòng
 * hộ), đồng đội trả lại rác. Nên bên này sắp TĂNG DẦN.
 */
SpadesAI.blindReturn = function (hand) {
    var rank = hand.slice().sort(function (a, b) {
        return SpadesAI._swapWeight(a) - SpadesAI._swapWeight(b);
    });
    return rank.slice(0, 2);
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SpadesAI: SpadesAI, SpadesBot: SpadesBot };
}
