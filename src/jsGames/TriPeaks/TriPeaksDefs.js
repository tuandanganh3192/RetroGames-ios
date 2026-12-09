/**
 * TriPeaks — TriPeaksDefs.js — hình bàn, bảng che phủ, bảng điểm, giá vật phẩm.
 *
 * ── FILE NÀY KHÔNG ĐƯỢC CHẠM `cc` MỘT DÒNG NÀO ──────────────────────────
 *
 * Luật của nhóm bài (08-BOT-CHUNG.md §5) chỉ bắt `*State.js` phải sạch `cc`.
 * Nhưng `TriPeaksState.js` đọc `TriPeaksDefs.COVERS` để biết lá nào mở, nên
 * Defs bị kéo theo: `tools/tripeaks-gen.js` require State, State require Defs.
 * Một dòng `cc.color(...)` ở đây là công cụ sinh màn chết ngay dòng đầu.
 *
 * Vì thế MÀU ở file này là mảng [r,g,b] chứ không phải cc.Color. Nơi duy nhất
 * đổi sang cc.color là TriPeaksBoard/Lobby/Map (ba file có `cc`).
 *
 * ── BẢNG CHE PHỦ TÍNH SẴN, KHÔNG SUY RA LÚC CHẠY ────────────────────────
 *
 * 02-SOLITAIRE-TRIPEAKS.md §2.1: quan hệ che phủ là CỐ ĐỊNH, nên viết thẳng
 * thành hằng số. Suy ra bằng toán toạ độ lúc chạy là mời lỗi lệch một ô — và
 * lỗi đó không kêu: bàn vẫn dựng ra, chỉ là một lá không bao giờ mở được, người
 * chơi ngồi tới lúc hết nọc rồi thua mà không hiểu vì sao.
 *
 * Năm bảng dưới đây SINH RA NGOẠI TUYẾN từ danh sách hàng (ROWS_* ngay bên
 * cạnh), rồi dán vào đây thành hằng số. `node tools/tripeaks-gen.js --covers`
 * dựng lại từ ROWS_* và so với hằng số — lệch một phần tử là in lỗi. Đó là cách
 * giữ được cả hai: hằng số cứng lúc chạy, và một cái chốt chặn lúc sửa hình bàn.
 *
 * Bảng CLASSIC dưới đây trùng khít bảng chép tay trong tài liệu §2.1.
 */

var TriPeaksDefs = {

    /* ── ĐƠN VỊ TOẠ ĐỘ HÌNH BÀN ──────────────────────────────────────────
     *
     * GX là vị trí ngang tính bằng BỀ RỘNG MỘT LÁ, gốc ở lá trái nhất của hàng
     * đáy. Nửa đơn vị là chuyện bình thường: một lá tầng trên luôn nằm giữa hai
     * lá tầng dưới nó, tức lệch đúng 0.5.
     *
     * ROW là chỉ số tầng, 0 = trên cùng. Hàng đáy là tầng cuối và không bao giờ
     * bị che.
     *
     * Hai mảng này chỉ dùng để VẼ. Luật chơi chỉ đụng COVERS/SIDES.
     */

    LAYOUTS: [

        /* ══ 0 · CLASSIC — ba ngọn, 28 lá. Hình chuẩn Mỹ, dùng cho màn 1-29 ══
         *
         *       ▲          ▲          ▲        tầng 0: 3 lá  (úp)
         *      ▲ ▲        ▲ ▲        ▲ ▲       tầng 1: 6 lá  (úp)
         *     ▲ ▲ ▲      ▲ ▲ ▲      ▲ ▲ ▲      tầng 2: 9 lá  (úp)
         *    ▲ ▲ ▲ ▲ ▲ ▲ ▲ ▲ ▲ ▲              tầng 3: 10 lá (ngửa)
         *
         * Chú ý slot 20..24 của hàng đáy bị HAI ngọn khác nhau dùng chung —
         * đó là chỗ ba ngọn dính vào nhau, và là chi tiết hay bị bỏ sót nhất.
         */
        {
            key: 'CLASSIC', name: 'THREE PEAKS', size: 28, cols: 10, tiers: 4, floor: 14,
            // ROWS: [1.5,4.5,7.5] / [1,2,4,5,7,8] / [.5,1.5,...,8.5] / [0..9]
            GX: [1.5, 4.5, 7.5, 1, 2, 4, 5, 7, 8,
                 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5,
                 0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
            ROW: [0, 0, 0, 1, 1, 1, 1, 1, 1,
                  2, 2, 2, 2, 2, 2, 2, 2, 2,
                  3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
            COVERS: [[3, 4], [5, 6], [7, 8],
                     [9, 10], [10, 11], [12, 13], [13, 14], [15, 16], [16, 17],
                     [18, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 24],
                     [24, 25], [25, 26], [26, 27],
                     [], [], [], [], [], [], [], [], [], []],
            SIDES: [[], [], [], [4], [3], [6], [5], [8], [7],
                    [10], [9, 11], [10, 12], [11, 13], [12, 14], [13, 15],
                    [14, 16], [15, 17], [16],
                    [19], [18, 20], [19, 21], [20, 22], [21, 23], [22, 24],
                    [23, 25], [24, 26], [25, 27], [26]],
            PEAKS: [[0, 3, 4, 9, 10, 11], [1, 5, 6, 12, 13, 14], [2, 7, 8, 15, 16, 17]]
        },

        /* ══ 1 · TALL2 — hai ngọn CAO bốn tầng, 29 lá ══
         *
         * Cao hơn nên chuỗi che sâu hơn: muốn chạm đỉnh phải dọn đúng một mạch
         * bốn tầng. Đổi lại chỉ có hai đỉnh nên tiền thưởng ngọn ít hơn.
         */
        {
            key: 'TALL2', name: 'TWIN TOWERS', size: 29, cols: 9, tiers: 5, floor: 19,
            GX: [2, 6, 1.5, 2.5, 5.5, 6.5, 1, 2, 3, 5, 6, 7,
                 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5,
                 0, 1, 2, 3, 4, 5, 6, 7, 8],
            ROW: [0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2,
                  3, 3, 3, 3, 3, 3, 3, 3,
                  4, 4, 4, 4, 4, 4, 4, 4, 4],
            COVERS: [[2, 3], [4, 5],
                     [6, 7], [7, 8], [9, 10], [10, 11],
                     [12, 13], [13, 14], [14, 15], [16, 17], [17, 18], [18, 19],
                     [20, 21], [21, 22], [22, 23], [23, 24], [24, 25], [25, 26],
                     [26, 27], [27, 28],
                     [], [], [], [], [], [], [], [], []],
            SIDES: [[], [], [3], [2], [5], [4], [7], [6, 8], [7], [10], [9, 11], [10],
                    [13], [12, 14], [13, 15], [14, 16], [15, 17], [16, 18], [17, 19], [18],
                    [21], [20, 22], [21, 23], [22, 24], [23, 25], [24, 26], [25, 27],
                    [26, 28], [27]],
            PEAKS: [[0, 2, 3, 6, 7, 8, 12, 13, 14, 15],
                    [1, 4, 5, 9, 10, 11, 16, 17, 18, 19]]
        },

        /* ══ 2 · LOW4 — bốn ngọn THẤP hai tầng, 24 lá ══
         *
         * Bàn rộng nhất (12 cột) và nông nhất. Mở ra là đã thấy tám lá chơi
         * được, nên nó DỄ nếu chỉ nhìn số lá — cái siết là ở đây phải giữ dây
         * qua bốn ngọn rời nhau, đứt một nhịp là mất cả nghìn điểm.
         *
         * 12 cột không lọt khung 500 ở tỉ lệ lá 0.62; TriPeaksBoard tự thu lá
         * theo số cột (xem `fitScale` ở đó), không đóng cứng con số nào.
         */
        {
            key: 'LOW4', name: 'FOUR HILLS', size: 24, cols: 12, tiers: 3, floor: 12,
            GX: [1, 4, 7, 10,
                 0.5, 1.5, 3.5, 4.5, 6.5, 7.5, 9.5, 10.5,
                 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
            ROW: [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1,
                  2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
            COVERS: [[4, 5], [6, 7], [8, 9], [10, 11],
                     [12, 13], [13, 14], [15, 16], [16, 17], [18, 19], [19, 20],
                     [21, 22], [22, 23],
                     [], [], [], [], [], [], [], [], [], [], [], []],
            SIDES: [[], [], [], [], [5], [4], [7], [6], [9], [8], [11], [10],
                    [13], [12, 14], [13, 15], [14, 16], [15, 17], [16, 18],
                    [17, 19], [18, 20], [19, 21], [20, 22], [21, 23], [22]],
            PEAKS: [[0, 4, 5], [1, 6, 7], [2, 8, 9], [3, 10, 11]]
        },

        /* ══ 3 · DIAMOND — hình kim cương, 27 lá, MỘT khối duy nhất ══
         *
         * Ba hàng phình ra rồi hai hàng thóp lại. Hai lá rìa của hàng rộng nhất
         * (slot 12 và 17) chỉ bị MỘT lá che chứ không phải hai — đó là chỗ duy
         * nhất trong cả năm hình bàn có COVERS dài 1, và cũng chính là hai cửa
         * mở duy nhất vào giữa khối.
         *
         * Chỉ có một "ngọn" nên tiền thưởng dọn ngọn là được-ăn-cả: 500 điểm
         * chỉ trả khi sạch trơn 23 lá phía trên hàng đáy.
         */
        {
            key: 'DIAMOND', name: 'DIAMOND', size: 27, cols: 6, tiers: 6, floor: 24,
            GX: [1.5, 2.5, 3.5, 1, 2, 3, 4,
                 0.5, 1.5, 2.5, 3.5, 4.5, 0, 1, 2, 3, 4, 5,
                 0.5, 1.5, 2.5, 3.5, 4.5, 1, 2, 3, 4],
            ROW: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2,
                  3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5, 5, 5, 5],
            COVERS: [[3, 4], [4, 5], [5, 6],
                     [7, 8], [8, 9], [9, 10], [10, 11],
                     [12, 13], [13, 14], [14, 15], [15, 16], [16, 17],
                     [18], [18, 19], [19, 20], [20, 21], [21, 22], [22],
                     [23], [23, 24], [24, 25], [25, 26], [26],
                     [], [], [], []],
            SIDES: [[1], [0, 2], [1], [4], [3, 5], [4, 6], [5],
                    [8], [7, 9], [8, 10], [9, 11], [10],
                    [13], [12, 14], [13, 15], [14, 16], [15, 17], [16],
                    [19], [18, 20], [19, 21], [20, 22], [21],
                    [24], [23, 25], [24, 26], [25]],
            PEAKS: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
                     12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]]
        },

        /* ══ 4 · FALLS — hình thác, ba bậc cao dần từ phải sang trái, 24 lá ══
         *
         * Ngọn trái ba tầng, ngọn giữa hai tầng, ngọn phải một tầng. Người chơi
         * đọc ngay ra thứ tự nên làm: phá bậc thấp trước cho rẻ, rồi mới leo.
         * Đây là hình bàn duy nhất mà ba ngọn có GIÁ khác nhau, nên nó là hình
         * hợp nhất để dạy luật "dọn trọn một ngọn được 500".
         */
        {
            key: 'FALLS', name: 'WATERFALL', size: 24, cols: 10, tiers: 4, floor: 14,
            GX: [1.5, 1, 2, 4, 5,
                 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5,
                 0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
            ROW: [0, 1, 1, 1, 1,
                  2, 2, 2, 2, 2, 2, 2, 2, 2,
                  3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
            COVERS: [[1, 2],
                     [5, 6], [6, 7], [8, 9], [9, 10],
                     [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20],
                     [20, 21], [21, 22], [22, 23],
                     [], [], [], [], [], [], [], [], [], []],
            SIDES: [[], [2], [1], [4], [3],
                    [6], [5, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 12],
                    [11, 13], [12],
                    [15], [14, 16], [15, 17], [16, 18], [17, 19], [18, 20],
                    [19, 21], [20, 22], [21, 23], [22]],
            PEAKS: [[0, 1, 2, 5, 6, 7], [3, 4, 8, 9, 10], [11, 12, 13]]
        }
    ],

    /** Hình bàn theo chỉ số, kẹp về CLASSIC nếu số lạ (dữ liệu màn hỏng). */
    layout: function (i) {
        var L = TriPeaksDefs.LAYOUTS;
        return L[i] || L[0];
    },

    /**
     * Nọc nhiều nhất mà hình bàn này chịu được.
     *
     * 52 lá chia làm: bàn + nọc + ĐÚNG MỘT lá gốc trên bãi. Hình TALL2 có 29 lá
     * bàn nên nọc trần chỉ còn 22, không phải 23 như CLASSIC. Không kẹp ở đây
     * thì bộ chia im lặng lấy `undefined` làm lá bài và cả ván thành NaN.
     */
    maxStock: function (layoutIdx) {
        return 51 - TriPeaksDefs.layout(layoutIdx).size;
    },

    /* ── BẢNG ĐIỂM (02 §1.3) ─────────────────────────────────────────────
     *
     * Dây là trái tim của game: lá thứ n trong một mạch liên tiếp đáng n×100,
     * nên dây 8 lá là 100+200+…+800 = 3600 điểm, gấp 4,5 lần chơi rời từng lá.
     * Đó chính là thứ khiến người ta quay lại màn cũ để ăn ba sao — và cũng là
     * lý do bấm nọc phải ĐAU (cắt dây + trừ 50), chứ chỉ cắt dây thôi thì ở thế
     * bí người chơi bấm nọc vô tội vạ.
     */
    SC_STEP: 100,      // mỗi bậc dây
    SC_DRAW: -50,      // bấm nọc
    SC_CLEAR: 1000,    // dọn sạch bàn
    SC_LEFTOVER: 100,  // mỗi lá nọc còn thừa khi thắng
    SC_PEAK: 500,      // dọn trọn một ngọn

    /* ── VẬT PHẨM (02 §5) ────────────────────────────────────────────────
     *
     * UNDO ba lượt đầu MIỄN PHÍ mỗi màn rồi mới thu tiền: undo là nút sửa lỗi
     * bấm nhầm, thu tiền ngay từ lượt đầu là bán lại cho người chơi cái quyền
     * không bị phạt vì màn hình nhỏ.
     */
    UNDO_FREE: 3,
    // 19/09: 20 -> 25. Hai mon re nay la thu duoc bam nhieu nhat, nen chung la
    // cho chi thuong xuyen duy nhat cua game; de qua re thi ca cai vi chi con
    // mot cho di ra la WILD/SHUFFLE - ma hai mon do thi thinh thoang moi dung.
    PRICE_UNDO: 25,

    // GỢI Ý cũng ba lượt đầu miễn phí, cùng lý do với UNDO — và thêm một lý do
    // riêng: nước gợi ý được suy ra TỪ ĐÚNG những gì người chơi đang nhìn thấy
    // (TriPeaksState.hint), nên bán đắt nó là bán lại một thứ họ tự tính được.
    HINT_FREE: 3,
    PRICE_HINT: 25,

    /* 19/09 (tools/solo-econ-sim.js): 80 / 100 -> 50 / 60.
     *
     * Do mo phong 30 ngay: nguoi choi cuong do trung binh BI CHAN 63 lan mot
     * thang - tuc la 63 lan bam vao mot mon do roi phai dong hop lai vi khong
     * du tien - va vi ho o ngay 30 con dung 38 coin. Ly do khong phai ho tieu
     * hoang: mot man MOI tra khoang 37-60 coin, ma WILD mot lan la 80.
     *
     * Khong the de mot mon do dat hon CA MAN sinh ra no. 50 / 60 la nguong
     * "mot man tra du mot mon", con lai thi phai chon mon nao.
     */
    PRICE_WILD: 50,
    PRICE_SHUFFLE: 60,
    PRICE_EXTRA: 150,

    // 19/09 (anh: "tat ca cac item deu tang san 1 cai, co option mua bang coin
    // hoac xem rewards video de nhan 2"). MOT cai moi man, khong cong don:
    // day la cai ve moi man cho nguoi choi thu mon do, khong phai cai kho.
    // Kho van la CardProfile.booster - hai nguon cong lai khi hien so tren nut.
    ITEM_FREE: 1,
    // Xem video duoc HAI chu khong phai mot: bang dung mot lan quang cao voi
    // mot lan mo vi, ma quang cao mat 30 giay cua nguoi ta con mo vi mat mot
    // cai cham. Giong het bac thang cua Solitaire (AD_UNDO_BONUS).
    AD_ITEM_BONUS: 2,
    EXTRA_CARDS: 5,    // "+5 NỌC" thêm bao nhiêu lá

    /**
     * Lá bãi mang giá trị này thì ăn được MỌI lá (hiệu lực của WILD).
     *
     * Cài bằng một giá trị ngoài dải 0..51 chứ không thêm id lá joker vào bộ
     * bài: thêm lá thứ 53 là hỏng mô hình "một lá = một số nguyên 0..51" mà cả
     * CardKit bám vào, và mọi hàm `CardDefs.code()` sẽ trả "??".
     */
    WILD: -1,

    /* ── PHẦN THƯỞNG ─────────────────────────────────────────────────────
     *
     * Coin trả theo SAO chứ không theo điểm. Điểm là con số 4-5 chữ số nhảy
     * loạn giữa hai màn; sao là thứ người chơi hiểu ngay và nhớ được.
     */
    /* 19/09 (tools/solo-econ-sim.js): [12,20,35] / 25 -> [20,35,60] / 40.
     *
     * Mot man MOI qua 3 sao tra 100 thay vi 60. Con so cu khien thu nhap tu
     * VIEC CHOI chi chiem 47% ca nen kinh te, nua con lai la diem danh + video
     * sanh - tuc la choi gioi hay do deu nhu nhau, va cai nut xem video moi la
     * game that. Voi so moi, choi chiem ~60%.
     *
     * Van giu luat "choi lai man da 3 sao tra 0 coin" (chi tra phan CHENH LECH
     * sao) - khong the de man de nhat thanh may in tien.
     */
    COIN_STAR: [20, 35, 60],   // 1 sao / 2 sao / 3 sao
    COIN_FIRST_CLEAR: 40,      // thưởng thêm lần ĐẦU qua một màn

    MAX_LEVEL: 200,

    /**
     * 06/11 (reskin JAZZ AGE SKYLINE 1929, anh "lam theo de xuat nhe" - BRIEF muc 6): gia shop rieng TriPeaks.
     * Khoa = id CardSkins (giu id: do da mua luu theo id). TriPeaksJazz.install() ghi de `price` cua BACKS/FELTS luc vao
     * scene, uninstall() tra lai. So thuan, KHONG cc (file nay chay duoi node).
     */
    SKIN_PRICE: {
        back: { red: 0, dots: 1200, xmas: 1200, unicorn: 1200, shield: 1200, cake: 1200, paw: 1200, diamond: 1200 },
        felt: { casino: 0, green: 2400, garden: 2400, carpet: 2400, ocean: 2400 }
    },

    /* ══ THANG ĐỘ KHÓ ═══════════════════════════════════════════════════
     *
     * Ba chặng ĐÚNG theo 02 §10.3: màn 1-30 DỄ, 31-120 VỪA, 121-200 KHÓ.
     *
     * ── CẦN GẠT THẬT SỰ LÀ HÌNH BÀN, KHÔNG PHẢI NỌC ─────────────────────
     *
     * Tài liệu §4 xếp NỌC là cần gạt chính (23 → 16). Đo thật thì nó không
     * nhúc nhích nổi đầu DỄ: hình CLASSIC 28 lá có trần nọc CỨNG là 23
     * (52 = 28 bàn + 23 nọc + 1 lá gốc bãi), mà ngay ở trần đó bot NORMAL mới
     * thắng 35%. Không có cách nào làm CLASSIC dễ hơn nữa — trần là trần.
     *
     * Số đo, 14 bàn mỗi ô, tỉ lệ thắng của bot NORMAL / EASY:
     *
     *      hình       nọc trần  thắng N/E    trần−3  thắng N/E   bàn có lời giải
     *      LOW4          27      75 / 41       24     47 / 26        14/14
     *      FALLS         27      55 / 33       24     56 / 24        13/14
     *      CLASSIC       23      35 / 10       20      8 /  2        14/14
     *      TALL2         22      23 /  5       19     10 /  0         8/14
     *      DIAMOND       24      13 /  0       21     10 /  0         4/14
     *
     * Nên thang này gạt HÌNH BÀN trước, nọc sau. Chặng DỄ chạy LOW4/FALLS (bàn
     * nông 24 lá, mở ra đã có tám lá chơi được); TALL2 và DIAMOND để dành chặng
     * KHÓ. DIAMOND là hình khắc nghiệt nhất và cũng là hình có ít bàn giải được
     * nhất — nó chỉ xuất hiện 1/5 số màn của chặng cuối, và không bao giờ bị
     * siết nọc (xem `floor`).
     */

    /** Vòng xoay hình bàn từng chặng. Chu kỳ 4/5/5 để người chơi không đoán được. */
    ROT: [
        [2, 2, 4, 2],          // DỄ:  LOW4 là chính, xen FALLS
        [4, 0, 2, 4, 0],       // VỪA: FALLS + CLASSIC, thỉnh thoảng LOW4 nghỉ tay
        [0, 1, 4, 3, 1]        // KHÓ: CLASSIC/TALL2/FALLS/DIAMOND
    ],

    band: function (n) { return n <= 30 ? 0 : (n <= 120 ? 1 : 2); },

    /**
     * Tỉ lệ thắng MONG MUỐN của bot NORMAL ở màn n — đường cong độ khó.
     *
     * Đây là thứ thay cho ba dải cứng của §10.3 (lý do đầy đủ ghi ở
     * `TriPeaksState.classify`). Một đường cong LIÊN TỤC hơn ba dải ở đúng chỗ
     * quan trọng: nó không có KẼ HỞ. Ba dải thì có bàn đo được 57% — không lọt
     * dải DỄ mà cũng chẳng phải VỪA, và công cụ sinh đứng hình không biết nhận
     * hay bỏ.
     *
     * 78% ở màn 1 xuống 6% ở màn 200. Không kéo về 0: màn mà bot NORMAL không
     * bao giờ thắng thì người chơi thường cũng không qua, và một bức tường ở
     * màn 195 làm hỏng cả 194 màn trước nó.
     */
    targetWin: function (n) {
        if (n <= 30) return Math.round(78 - (n - 1) * 20 / 29);       // 78 → 58
        if (n <= 120) return Math.round(56 - (n - 31) * 28 / 89);     // 56 → 28
        return Math.round(26 - (n - 121) * 20 / 79);                  // 26 →  6
    },

    /**
     * Mức KHỞI ĐIỂM của các cần gạt cho màn n. Công cụ sinh bắt đầu từ đây rồi
     * nới/siết nọc quanh nó cho tới khi tỉ lệ thắng ĐO ĐƯỢC bám sát
     * `targetWin(n)`. Con số CHỐT nằm trong TriPeaksLevels.js.
     */
    plan: function (n) {
        var b = TriPeaksDefs.band(n);
        var rot = TriPeaksDefs.ROT[b];
        var layout = rot[n % rot.length];

        // MÀN 1 LUÔN LÀ CLASSIC. Vòng xoay chặng DỄ (chu kỳ 4, chỉ chứa 2 và 4)
        // làm mười hai màn đầu KHÔNG BAO GIỜ ra ba ngọn — người chơi mở một game
        // tên TriPeaks, nhìn bìa vẽ ba ngọn, rồi vào màn 1 thấy BỐN QUẢ ĐỒI.
        // Hình đầu tiên là thứ định nghĩa game trong đầu người ta, và ở đây nó
        // đang định nghĩa sai.
        //
        // Chỉ ép ĐÚNG màn 1 chứ không sửa ROT: CLASSIC là hình khó nhất trong
        // hai chặng đầu (bot NORMAL 35% ở trần nọc, so với LOW4 75%), rải nó vào
        // vòng xoay là dựng tường ngay chặng DỄ. Một màn thì công cụ sinh còn
        // gỡ được bằng cách để nọc kịch trần và lùng hạt giống dễ nhất; mười màn
        // thì không.
        if (n === 1) layout = 0;

        // SIẾT NỌC: lấy đi bao nhiêu lá so với trần của chính hình bàn đó. Tính
        // theo từng chặng chứ không phải một đường thẳng chạy suốt 200 màn —
        // cùng mức siết 3 lá, CLASSIC tụt 35%→8% còn LOW4 chỉ tụt 75%→47%.
        var sq;
        if (b === 0) sq = Math.round((n - 1) * 1 / 29);               // 0 → 1
        else if (b === 1) sq = Math.round(1 + (n - 31) * 3 / 89);     // 1 → 4
        else sq = Math.round(4 + (n - 121) * 5 / 79);                 // 4 → 9

        var L = TriPeaksDefs.layout(layout);
        var stock = Math.max(L.floor, TriPeaksDefs.maxStock(layout) - sq);

        // LÁ KHOÁ: từ màn 60. Chặn ở 4 — thử tới 6 thì bàn thành câu đố mở khoá
        // chứ không còn là bài, và tỉ lệ bàn có lời giải rơi thẳng đứng.
        var locks = n >= 60 ? Math.min(4, 1 + Math.floor((n - 60) / 45)) : 0;

        return { layout: layout, stock: stock, locks: locks };
    },

    /** Tên chặng của màn n. Bản đồ màn tô màu theo cái này. */
    tier: function (n) { return ['DE', 'VUA', 'KHO'][TriPeaksDefs.band(n)]; },

    /* ── MÀU (mảng [r,g,b], KHÔNG phải cc.Color — xem đầu file) ──────────── */
    C_INK:    [236, 240, 236],
    C_GOLD:   [255, 214, 0],
    C_STREAK: [255, 226, 92],
    C_DIM:    [150, 170, 155],
    C_LOCK:   [232, 160, 60],
    C_BAD:    [226, 96, 84],
    // 18/09: nen nut / vien o vat pham. Truoc day ghim cung xanh la
    // (24,74,54) ngay trong TriPeaksBoard - doi theme la lech tong ngay.
    C_BTN:    [ 52,  42, 104],
    C_BTN_HI: [126, 104, 214],

    FONT: 'res/fonts/font_helve.ttf'
};

// Cho tools/tripeaks-gen.js chạy dưới node require() thẳng file này.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TriPeaksDefs: TriPeaksDefs };
}
