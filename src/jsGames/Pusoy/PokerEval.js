/**
 * Pusoy - PokerEval.js - BỘ CHẤM BÀI. Xem 09-PUSOY.md §4.
 *
 * KHÔNG chạm `cc`. `tools/poker-eval-test.js` nạp thẳng file này.
 *
 * -- CÁI BẪY QUÂN A: ĐỌC TRƯỚC KHI ĐỌC DÒNG CODE ĐẦU TIÊN --------------------
 *
 * `CardDefs.rankOf` trả A = 0 (mã hoá của cả nhóm bài: rank 0=A, 12=K). Poker
 * cần A = 14. Dùng thẳng `rankOf` ở đây thì MỌI tay có quân A chấm sai, và sai
 * IM LẶNG - không exception, không log, chỉ là một ván thua vô lý. Nên mọi thứ
 * trong file này đi qua `PokerEval.pv` / bảng `PokerEval.PV`, không qua `rankOf`.
 *
 * Hai nhánh sảnh phải viết TAY, không suy ra được từ phép trừ:
 *   A2345  LÀ sảnh, quân cao là 5   (A đóng vai 1)
 *   TJQKA  LÀ sảnh, quân cao là A
 *   KQA23  KHÔNG phải sảnh          <- quên nhánh này là chấm sai mà không ai báo
 *
 * -- THANG ĐIỂM: MỘT SỐ NGUYÊN 24 BIT (§4.1) ---------------------------------
 *
 *     score = (cat << 20) | (v1 << 16) | (v2 << 12) | (v3 << 8) | (v4 << 4) | v5
 *
 * `cat` 0..8, mỗi `v` là 2..14 nên vừa 4 bit. So hai tay chỉ còn một phép `>`.
 * CHI TRÊN 3 LÁ VÀ CHI 5 LÁ DÙNG CHUNG THANG NÀY - đó là điều kiện để phép
 * kiểm tra thứ tự `back >= middle >= front` của §1.3 viết được bằng một dòng.
 *
 * Chi 3 lá điền v1..v2 rồi bỏ trống v3..v5 = 0. Nên khi hai chi cùng hạng cùng
 * quân chính thì chi 5 lá thắng nhờ quân lẻ - đúng với luật: chi trên ĐÔI K lẻ
 * A mà chi giữa ĐÔI K lẻ 4-3-2 thì đó LÀ xếp lỗi, và bàn Pusoy thật xử như vậy.
 *
 * -- KHÔNG BAO GIỜ SO CHẤT ---------------------------------------------------
 *
 * Chất KHÔNG phá thế hoà (§1.4). Hai chi bằng điểm là HOÀ, không ai được gì.
 * Thêm chất vào thang điểm là sai luật, và người chơi Philippines phát hiện
 * ngay trong vài ván.
 *
 * -- VÌ SAO HAI HÀM CHẤM KHÔNG CẤP PHÁT GÌ ----------------------------------
 *
 * `PusoyArrange` chấm 1.573 tay cho MỖI lần xếp bài, x4 ghế, x1 triệu ván trong
 * `tools/pusoy-sim.js` = 6,3 tỉ lần. Bản đầu viết bằng `Array.sort(cmp)` chạy
 * 1 triệu ván mất hơn ba giờ. Bản này dùng ba mảng nháp cấp phát sẵn ở cấp
 * module (`_cnt`, `_gv`, `_gn`) và trả về số nguyên thuần, không object.
 *
 * `_cnt` giữ BẤT BIẾN "vào bằng 0, ra bằng 0": vòng quét 14->2 vừa đọc vừa xoá
 * đúng những ô đã tăng. Không có đệ quy nào đi qua `score5` nên dùng chung mảng
 * nháp là an toàn. Rác object dồn giữa ván chính là đường đã làm sập
 * SpiderMonkey ở chỗ khác (memory drawnode-ve-lai-moi-khung-lam-crash).
 */

var PokerEval = {

    // Hạng bài, 0..8. Dùng làm chỉ số tra `PusoyDefs.ROYALTY`.
    HIGH: 0, PAIR: 1, TWO_PAIR: 2, TRIPS: 3, STRAIGHT: 4,
    FLUSH: 5, FULL_HOUSE: 6, QUADS: 7, STRAIGHT_FLUSH: 8,

    CAT_NAME: ['HIGH', 'PAIR', 'TWO PAIR', 'TRIPS', 'STRAIGHT',
               'FLUSH', 'FULL HOUSE', 'QUADS', 'STR FLUSH'],

    /**
     * Giá trị poker của một lá: A = 14, K = 13, ... 2 = 2.
     * Đây là công thức gốc; trong vòng nóng dùng bảng `PokerEval.PV` bên dưới.
     */
    pv: function (c) { var r = c % 13; return r === 0 ? 14 : r + 1; },

    // Bảng tra 52 ô, dựng một lần lúc nạp file.
    PV: null,

    // Mảng nháp cấp phát sẵn - xem khối chú thích đầu file.
    _cnt: null,
    _gv: [0, 0, 0, 0, 0],
    _gn: [0, 0, 0, 0, 0],

    pack: function (cat, v1, v2, v3, v4, v5) {
        return (cat << 20) | (v1 << 16) | (v2 << 12) | (v3 << 8) | (v4 << 4) | v5;
    },

    cat: function (score) { return (score >> 20) & 15; },

    /** Quân chính của tay bài: quân của tứ quý / cù lũ / đôi, hoặc quân cao nhất. */
    top: function (score) { return (score >> 16) & 15; },

    /**
     * Chấm tay 5 lá. `cards` là mảng 5 số 0..51. Trả số nguyên 24 bit.
     *
     * Thứ tự kiểm tra đi từ hạng CAO xuống: sảnh thùng trước tứ quý, tứ quý
     * trước cù lũ, cù lũ trước thùng. Một tay không thể vừa là sảnh thùng vừa là
     * tứ quý nên thứ tự này an toàn; đảo lại thì thùng nuốt mất sảnh thùng.
     */
    score5: function (cards) {
        var PV = PokerEval.PV, cnt = PokerEval._cnt;
        var gv = PokerEval._gv, gn = PokerEval._gn;
        var c0 = cards[0], c1 = cards[1], c2 = cards[2], c3 = cards[3], c4 = cards[4];

        var s = (c0 / 13) | 0;
        var flush = (((c1 / 13) | 0) === s) && (((c2 / 13) | 0) === s) &&
                    (((c3 / 13) | 0) === s) && (((c4 / 13) | 0) === s);

        var v0 = PV[c0], v1 = PV[c1], v2 = PV[c2], v3 = PV[c3], v4 = PV[c4];
        cnt[v0]++; cnt[v1]++; cnt[v2]++; cnt[v3]++; cnt[v4]++;
        var mask = (1 << v0) | (1 << v1) | (1 << v2) | (1 << v3) | (1 << v4);

        // Quét quân cao -> thấp. Vừa gom nhóm vừa TRẢ `_cnt` về 0.
        var ng = 0, v;
        for (v = 14; v >= 2; v--) {
            if (mask & (1 << v)) { gv[ng] = v; gn[ng] = cnt[v]; cnt[v] = 0; ng++; }
        }

        // Sảnh: năm quân KHÁC NHAU (ng === 5) và trải đúng 4 bậc, cộng nhánh
        // A2345 viết tay. Mọi trường hợp khác - kể cả KQA23 = 14,13,12,3,2 -
        // rơi xuống dưới và KHÔNG phải sảnh. Đừng thêm `else` nào ở đây.
        var straight = false, high = 0;
        if (ng === 5) {
            if (gv[0] - gv[4] === 4) { straight = true; high = gv[0]; }
            else if (gv[0] === 14 && gv[1] === 5 && gv[2] === 4 &&
                     gv[3] === 3 && gv[4] === 2) { straight = true; high = 5; }
        }
        if (straight && flush) return (8 << 20) | (high << 16);

        // Xếp nhóm theo SỐ LÁ giảm dần. Chèn tuần tự, và điều kiện so là `<`
        // chặt nên nhóm cùng số lá giữ nguyên thứ tự quân giảm dần đã có.
        var i, j, tv, tn;
        for (i = 1; i < ng; i++) {
            tv = gv[i]; tn = gn[i]; j = i - 1;
            while (j >= 0 && gn[j] < tn) { gv[j + 1] = gv[j]; gn[j + 1] = gn[j]; j--; }
            gv[j + 1] = tv; gn[j + 1] = tn;
        }

        if (gn[0] === 4) return (7 << 20) | (gv[0] << 16) | (gv[1] << 12);
        if (gn[0] === 3 && gn[1] === 2) return (6 << 20) | (gv[0] << 16) | (gv[1] << 12);
        if (flush) {
            return (5 << 20) | (gv[0] << 16) | (gv[1] << 12) |
                   (gv[2] << 8) | (gv[3] << 4) | gv[4];
        }
        if (straight) return (4 << 20) | (high << 16);
        if (gn[0] === 3) return (3 << 20) | (gv[0] << 16) | (gv[1] << 12) | (gv[2] << 8);
        if (gn[0] === 2 && gn[1] === 2) {
            return (2 << 20) | (gv[0] << 16) | (gv[1] << 12) | (gv[2] << 8);
        }
        if (gn[0] === 2) {
            return (1 << 20) | (gv[0] << 16) | (gv[1] << 12) | (gv[2] << 8) | (gv[3] << 4);
        }
        return (gv[0] << 16) | (gv[1] << 12) | (gv[2] << 8) | (gv[3] << 4) | gv[4];
    },

    /**
     * Chấm chi trên 3 lá.
     *
     * `allowStraight` MẶC ĐỊNH FALSE (`rules.frontAllowsStraight`, §1.7). Tắt thì
     * chi trên CHỈ có ba hạng: mậu thầu / đôi / sám. `5S 6S 7S` ở chi trên là
     * MẬU THẦU 7, không phải sảnh thùng - đây là luật mặc định của Pusoy và tính
     * nhầm là sai luật ngay ở ca test số 5 của §4.4.
     */
    score3: function (cards, allowStraight) {
        var PV = PokerEval.PV;
        var c0 = cards[0], c1 = cards[1], c2 = cards[2];
        var a = PV[c0], b = PV[c1], c = PV[c2], t;
        if (a < b) { t = a; a = b; b = t; }
        if (b < c) { t = b; b = c; c = t; }
        if (a < b) { t = a; a = b; b = t; }
        // a >= b >= c

        if (allowStraight) {
            var s0 = (c0 / 13) | 0;
            var fl = (((c1 / 13) | 0) === s0) && (((c2 / 13) | 0) === s0);
            var st = false, hi = 0;
            if (a !== b && b !== c) {
                if (a - c === 2) { st = true; hi = a; }
                else if (a === 14 && b === 3 && c === 2) { st = true; hi = 3; }
            }
            if (st && fl) return (8 << 20) | (hi << 16);
            if (fl && a !== b && b !== c) {
                return (5 << 20) | (a << 16) | (b << 12) | (c << 8);
            }
            if (st) return (4 << 20) | (hi << 16);
        }

        if (a === c) return (3 << 20) | (a << 16);
        if (a === b) return (1 << 20) | (a << 16) | (c << 12);
        if (b === c) return (1 << 20) | (b << 16) | (a << 12);
        return (a << 16) | (b << 12) | (c << 8);
    },

    // 17/09 (anh hoi "PAIR T thi T la gi?"): bo ky hieu 'T' cua dan poker - nguoi
    // choi thuong khong biet no la muoi. Nhan rong them mot ky tu, khong sao.
    RANK_CH: ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'],

    // Ten quan viet chu, so it va so nhieu - dung cho nhan DAI (`nameLong`).
    RANK_ONE: ['', '', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT',
               'NINE', 'TEN', 'JACK', 'QUEEN', 'KING', 'ACE'],
    RANK_MANY: ['', '', 'TWOS', 'THREES', 'FOURS', 'FIVES', 'SIXES', 'SEVENS', 'EIGHTS',
                'NINES', 'TENS', 'JACKS', 'QUEENS', 'KINGS', 'ACES'],

    /**
     * Tên hạng bài dạng ASCII để in lên màn: 'PAIR K', 'FLUSH A', 'FULL HOUSE 7'.
     *
     * Đây là thứ dạy luật cho người chơi mới (§6.2 mục 1): họ học tên chín hạng
     * poker bằng cách thấy nhãn này đổi khi kéo lá, không phải bằng bảng hướng dẫn.
     */
    name: function (score) {
        var c = PokerEval.cat(score), t = PokerEval.top(score);
        var ch = PokerEval.RANK_CH[t] || '?';
        return PokerEval.CAT_NAME[c] + ' ' + ch;
    },

    /**
     * 17/09 (anh soi Poker: "PAIR T thi T la gi?"): ban DAI cua `name`, viet ra
     * chu de nguoi moi doc la hieu ngay minh dang cam bo gi. Dung cho nhan canh
     * tay bai va dong bao ket qua; cho nao chat cho (the nho tren avatar, bang
     * tong ket) van dung `name`.
     */
    nameLong: function (score) {
        var c = PokerEval.cat(score), t = PokerEval.top(score);
        var one = PokerEval.RANK_ONE[t] || '?';
        var many = PokerEval.RANK_MANY[t] || '?';
        switch (c) {
        case 0: return one + ' HIGH';
        case 1: return 'PAIR OF ' + many;
        case 2: return 'TWO PAIR - ' + many + ' HIGH';
        case 3: return 'THREE ' + many;
        case 4: return 'STRAIGHT TO ' + one;
        case 5: return 'FLUSH - ' + one + ' HIGH';
        case 6: return 'FULL HOUSE - ' + many;
        case 7: return 'FOUR ' + many;
        default: return 'STRAIGHT FLUSH TO ' + one;
        }
    }
};

(function () {
    var t = [], c;
    for (c = 0; c < 52; c++) { var r = c % 13; t.push(r === 0 ? 14 : r + 1); }
    PokerEval.PV = t;
    var z = [];
    for (c = 0; c < 16; c++) z.push(0);
    PokerEval._cnt = z;
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PokerEval: PokerEval };
}
