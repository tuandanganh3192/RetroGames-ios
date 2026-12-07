/**
 * GinRummy — GinMeld.js — TẦNG LUẬT XẾP PHỎM. Không chạm `cc` một dòng nào.
 *
 * Tonk (06) và Tongits (07) sẽ dùng lại file này NGUYÊN VĂN, và khi làm Tonk thì
 * nó được DỜI sang CardKit chứ không chép (00-TONG-QUAN §4). Nên ở đây không có
 * một dòng nào biết Gin Rummy là game gì: vào là mảng lá, ra là bộ và điểm thừa.
 * Sai một chỗ trong file này là sai điểm ở BA game, và sai kiểu im lặng — người
 * chơi chỉ thấy "sao nó tính điểm lạ thế" chứ không thấy lỗi nào.
 *
 * ── QUAN HỆ VỚI CardAI ──────────────────────────────────────────────────
 *
 * `CardAI.allMelds` đã liệt kê đúng mọi bộ hợp lệ (A THẤP: A-2-3 được, Q-K-A
 * KHÔNG). File này KHÔNG chép lại nó — nó chỉ thay phần TÌM KIẾM.
 *
 * Vì sao không dùng thẳng `CardAI.bestMeldSplit`: hàm đó gọi `left.filter(...)`
 * với một closure MỚI ở mỗi nút quay lui. Trong ván thật thì không sao, nhưng
 * chọn lá bỏ là 11 lần gọi mỗi lượt, mô phỏng Gin của bot HARD là 600 lần gọi
 * mỗi lượt, và `gin-sim.js` chạy 10.000 trận là hàng chục triệu lần. Đống mảng
 * và closure ấy vừa chậm vừa là đúng loại rác đã làm SIGSEGV giữa ván ở
 * `drawnode-ve-lai-moi-khung-lam-crash`.
 *
 * ── BITMASK THEO CHỈ SỐ TRONG TAY, KHÔNG PHẢI THEO MÃ LÁ ────────────────
 *
 * Tài liệu §3.1 gợi ý mặt nạ 52 bit tách làm hai số 26 bit (SpiderMonkey chỉ có
 * phép bit 32 bit). Bản này đi đường ngắn hơn: tay bài nhiều nhất 11 lá nên đánh
 * số 0..10 và mặt nạ vừa trong MỘT số nguyên 11 bit. Không phải tách đôi, không
 * phải hai phép AND cho mỗi lần thử. Kết quả giống hệt vì mọi lá trong một tay
 * bài đều khác nhau.
 */

var GinMeld = {

    /* ── bộ nhớ đệm ──────────────────────────────────────────────────────── */

    // Trong MỘT lượt, `best` bị gọi ~30 lần trên những tay chỉ khác nhau một lá
    // (thử bỏ từng lá). Memo cắt gần hết số đó. Khoá là mã tay ĐÃ SẮP XẾP nên hai
    // thứ tự khác nhau của cùng một tay dùng chung kết quả.
    _memo: {},
    _memoN: 0,

    // Trần số mục. Vượt thì DỌN SẠCH chứ không đuổi từng mục theo LRU: một bảng
    // LRU tử tế cần danh sách liên kết, mà lợi ích gần bằng 0 ở đây — sau vài
    // lượt là tay bài đã khác hẳn, mục cũ không còn ai hỏi tới nữa.
    MEMO_CAP: 40000,

    resetMemo: function () { GinMeld._memo = {}; GinMeld._memoN = 0; },

    /* ── §3.1 bestMelds ──────────────────────────────────────────────────── */

    /**
     * Chia tay bài thành các bộ sao cho DEADWOOD NHỎ NHẤT.
     *
     * Trả `{ melds: [[id...]], loose: [id...], deadwood: <ĐIỂM, số nguyên> }`.
     *
     * Chú ý khác biệt tên với `CardAI.bestMeldSplit`: ở đó `deadwood` là MẢNG LÁ
     * còn `points` mới là số. Ở đây theo đúng tài liệu 04 §3.1 — `deadwood` là
     * SỐ ĐIỂM, mảng lá lẻ tên `loose`. Trộn hai quy ước là lỗi cực dễ mắc, nên
     * ghi rõ ngay đây thay vì để người sau tự dò.
     *
     * Đây KHÔNG phải bài toán tham lam: `7♠ 7♥ 7♦` và `7♠ 8♠ 9♠` tranh nhau `7♠`.
     * Chọn tham lam theo bộ điểm cao là sai ngay ở tay `2♠3♠4♠ + 4♥4♦`.
     */
    best: function (hand) {
        var n = hand.length;
        if (n === 0) return { melds: [], loose: [], deadwood: 0 };

        var key = GinMeld.key(hand);
        var hit = GinMeld._memo[key];
        if (hit) return hit;

        var i, j;

        // Điểm từng lá, tính một lần rồi tra mảng. deadwoodValue là hàm gọi nhiều
        // nhất trong cả nhóm rummy nếu để nó chạy trong vòng lặp quay lui.
        var pt = new Array(n);
        var total = 0;
        for (i = 0; i < n; i++) { pt[i] = CardDefs.deadwoodValue(hand[i]); total += pt[i]; }

        // Vị trí của từng lá trong tay, để đổi bộ (mảng mã lá) sang mặt nạ chỉ số.
        var pos = {};
        for (i = 0; i < n; i++) pos[hand[i]] = i;

        var raw = CardAI.allMelds(hand);
        var mCount = raw.length;
        if (mCount === 0) {
            var flat = { melds: [], loose: hand.slice(), deadwood: total };
            GinMeld._store(key, flat);
            return flat;
        }

        var mask = new Array(mCount), val = new Array(mCount);
        for (i = 0; i < mCount; i++) {
            var m = raw[i], bits = 0, v = 0;
            for (j = 0; j < m.length; j++) {
                var p = pos[m[j]];
                bits |= (1 << p);
                v += pt[p];
            }
            mask[i] = bits; val[i] = v;
        }

        // Cận trên để cắt nhánh: từ bộ thứ i trở đi, nhiều nhất còn ăn được ngần
        // này điểm. Không chính xác (các bộ chồng lá nhau) nhưng rẻ và đủ chặt.
        var suffix = new Array(mCount + 1);
        suffix[mCount] = 0;
        for (i = mCount - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + val[i];

        var bestVal = 0;        // tổng điểm ĐÃ vào bộ, càng cao càng tốt
        var bestMask = 0;
        var bestPick = [];
        var pick = [];
        var nodes = 0;

        function rec(start, used, got) {
            if (++nodes > CardAI.MAX_NODES) return;
            if (got > bestVal) {
                bestVal = got; bestMask = used; bestPick = pick.slice();
            }
            if (got === total) return;                 // deadwood 0, không hơn được
            if (got + suffix[start] <= bestVal) return; // cận trên không đủ, cắt
            for (var k = start; k < mCount; k++) {
                if (used & mask[k]) continue;
                pick.push(k);
                rec(k + 1, used | mask[k], got + val[k]);
                pick.pop();
            }
        }
        rec(0, 0, 0);

        var melds = [];
        for (i = 0; i < bestPick.length; i++) melds.push(raw[bestPick[i]].slice());

        var loose = [];
        for (i = 0; i < n; i++) if (!(bestMask & (1 << i))) loose.push(hand[i]);

        var out = { melds: melds, loose: loose, deadwood: total - bestVal };
        GinMeld._store(key, out);
        return out;
    },

    _store: function (key, val) {
        if (GinMeld._memoN >= GinMeld.MEMO_CAP) GinMeld.resetMemo();
        GinMeld._memo[key] = val;
        GinMeld._memoN++;
    },

    /** Khoá memo: mã lá đã sắp xếp tăng dần, nối bằng dấu phẩy. */
    key: function (hand) {
        var a = hand.slice();
        a.sort(function (x, y) { return x - y; });
        return a.join(',');
    },

    /** Chỉ điểm deadwood, bỏ qua phần chia bộ. */
    deadwood: function (hand) { return GinMeld.best(hand).deadwood; },

    /* ── §3.2 deadwoodAfterDiscard ───────────────────────────────────────── */

    /**
     * Deadwood còn lại NẾU bỏ lá `card`. Gọi cho cả 11 lá để chọn lá bỏ.
     *
     * Dựng mảng con bằng vòng lặp chứ không `filter`: hàm này là hàm nóng nhất
     * của cả game (xem ghi chú đầu file), một closure mỗi lần gọi là hàng triệu
     * closure trong một lượt sim.
     */
    deadwoodAfterDiscard: function (hand, card) {
        var rest = [], i;
        for (i = 0; i < hand.length; i++) if (hand[i] !== card) rest.push(hand[i]);
        return GinMeld.best(rest).deadwood;
    },

    /**
     * 14/09 (anh chốt): ĐIỂM THEO TAY ĐANG XẾP. `groups` = các bộ người chơi đang
     * để cạnh nhau trên tay (TgKit._adjacentMelds); lá nằm ngoài bộ là lá lẻ, KHÔNG
     * tính ngầm cho người chơi. Bộ nào (sau khi bỏ lá) không còn hợp lệ thì cả bộ
     * thành lá lẻ. Trả cùng dạng với `best`.
     */
    arranged: function (hand, groups) {
        var melds = [], used = {}, i, j;
        groups = groups || [];
        for (i = 0; i < groups.length; i++) {
            var g = [];
            for (j = 0; j < groups[i].length; j++) if (hand.indexOf(groups[i][j]) >= 0) g.push(groups[i][j]);
            g.sort(function (a, b) { return a - b; });
            if (g.length >= 3 && (GinMeld.isSet(g) || GinMeld.isRun(g))) {
                melds.push(g);
                for (j = 0; j < g.length; j++) used[g[j]] = 1;
            }
        }
        var loose = [];
        for (i = 0; i < hand.length; i++) if (!used[hand[i]]) loose.push(hand[i]);
        return { melds: melds, loose: loose, deadwood: CardAI.deadwoodPoints(loose) };
    },

    /* ── nhận dạng bộ ────────────────────────────────────────────────────── */

    /** Bộ cùng bậc (set). 3 hoặc 4 lá. */
    isSet: function (meld) {
        if (meld.length < 3) return false;
        var r = meld[0] % 13;
        for (var i = 1; i < meld.length; i++) if (meld[i] % 13 !== r) return false;
        return true;
    },

    /** Bộ đồng chất liên tiếp (run). A THẤP, KHÔNG vòng qua K. */
    isRun: function (meld) {
        if (meld.length < 3) return false;
        var s = (meld[0] / 13) | 0, i;
        var ranks = [];
        for (i = 0; i < meld.length; i++) {
            if (((meld[i] / 13) | 0) !== s) return false;
            ranks.push(meld[i] % 13);
        }
        ranks.sort(function (a, b) { return a - b; });
        for (i = 1; i < ranks.length; i++) if (ranks[i] !== ranks[i - 1] + 1) return false;
        return true;
    },

    /**
     * Lá `card` có ghép được vào bộ `meld` không (dùng cho lay off).
     *
     * Set: chỉ nhận lá THỨ TƯ cùng bậc — bộ 4 lá là hết cỡ, không có bậc nào có
     * năm chất. Run: nhận lá nối HAI ĐẦU, cùng chất, không vượt A (rank 0) hay
     * K (rank 12). Vượt hai đầu ấy là quay vòng, mà Gin không có vòng (§1.4).
     */
    canExtend: function (meld, card) {
        var cr = card % 13, cs = (card / 13) | 0, i;
        if (GinMeld.isSet(meld)) {
            if (meld.length >= 4) return false;
            if ((meld[0] % 13) !== cr) return false;
            for (i = 0; i < meld.length; i++) if (meld[i] === card) return false;
            return true;
        }
        if (GinMeld.isRun(meld)) {
            if (((meld[0] / 13) | 0) !== cs) return false;
            var lo = 99, hi = -1;
            for (i = 0; i < meld.length; i++) {
                var r = meld[i] % 13;
                if (r < lo) lo = r;
                if (r > hi) hi = r;
            }
            return (cr === lo - 1 && cr >= 0) || (cr === hi + 1 && cr <= 12);
        }
        return false;
    },

    /* ── §3.3 layOff ─────────────────────────────────────────────────────── */

    /**
     * Ghép lá lẻ của người THUA vào bộ của người KNOCK.
     *
     * Trả `{ loose, melds, laid, deadwood }`:
     *   loose  — lá lẻ CÒN LẠI sau khi ghép
     *   melds  — bộ của người knock SAU KHI đã nhận thêm lá (bản sao, không sửa
     *            mảng gốc — bảng tổng kết còn phải vẽ cả bộ gốc lẫn bộ đã nới)
     *   laid   — [{ card, meld: <chỉ số bộ> }] theo ĐÚNG THỨ TỰ ghép, để hoạt cảnh
     *            §6 bay từng lá một với 0.3s giữa mỗi lá
     *   deadwood — điểm còn lại
     *
     * LẶP CHO TỚI KHI KHÔNG GHÉP THÊM ĐƯỢC. Đây là chỗ dễ bỏ sót nhất: một lá vừa
     * ghép vào run sẽ KÉO DÀI run đó và mở đường cho lá tiếp theo. Ví dụ người
     * knock có `4♠5♠6♠`, người thua lẻ `7♠` và `8♠` — ghép một vòng chỉ ăn `7♠`,
     * lặp mới ăn nốt `8♠`. Bỏ vòng lặp là người chơi bị trừ thiếu 8 điểm mà không
     * hiểu vì sao.
     *
     * KHÔNG gọi hàm này khi đối phương đi GIN (§1.5) — đó là việc của GinState.
     */
    layOff: function (loose, oppMelds) {
        var melds = [], i, j;
        for (i = 0; i < oppMelds.length; i++) melds.push(oppMelds[i].slice());

        var rest = loose.slice();
        var laid = [];
        var moved = true;

        while (moved) {
            moved = false;
            for (i = 0; i < rest.length; i++) {
                for (j = 0; j < melds.length; j++) {
                    if (!GinMeld.canExtend(melds[j], rest[i])) continue;
                    melds[j].push(rest[i]);
                    laid.push({ card: rest[i], meld: j });
                    rest.splice(i, 1);
                    moved = true;
                    break;
                }
                if (moved) break;
            }
        }

        return {
            loose: rest,
            melds: melds,
            laid: laid,
            deadwood: CardAI.deadwoodPoints(rest)
        };
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GinMeld: GinMeld };
}
