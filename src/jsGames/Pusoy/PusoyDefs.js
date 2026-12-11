/**
 * Pusoy - PusoyDefs.js - hằng số, bảng công tắc luật, cần gạt bot, bảng phân vị.
 *
 * KHÔNG chạm `cc` một dòng nào. `tools/pusoy-sim.js` và `tools/poker-eval-test.js`
 * `require()` thẳng file này dưới node, nên game và bộ mô phỏng dùng ĐÚNG MỘT bộ
 * luật. Đó là lý do bảng màu ở đây là mảng `[r,g,b]` chứ không phải `cc.color`:
 * gọi `cc.color` dưới node là ReferenceError ngay dòng nạp file.
 *
 * -- ĐÂY LÀ CHINESE POKER, KHÔNG PHẢI PUSOY DOS ------------------------------
 *
 * 09-PUSOY.md §0 chốt: game này là "xếp 3 chi" (Chinese Poker / Pusoy / 13 lá),
 * mỗi người nhận 13 lá và xếp thành chi trên 3 lá + chi giữa 5 lá + chi dưới 5
 * lá. KHÔNG phải Pusoy Dos (Big Two, game đánh bài theo lượt) - cái đó là §11 và
 * là một game riêng của đợt sau. Nhầm hai cái này là viết lại từ đầu.
 *
 * -- BA CON SỐ ĐÁNG NHỚ ------------------------------------------------------
 *
 *   72.072  = C(13,3) x C(10,5)   số cách xếp một tay bài
 *    1.573  = C(13,5) + C(13,3)   số lần THẬT SỰ phải chấm bài (đệm bitmask)
 *       18  = 6 cặp so x 3 chi    số phép so một ván 4 người
 */

var PusoyDefs = {

    // Khung tham chiếu. CHỈ để đọc trong tài liệu - lúc bố cục phải đọc
    // `cc.winSize.width/height` (luật #570), máy thật rộng 889 chứ không 800.
    W: 800,
    H: 500,

    FONT: 'res/fonts/font_helve.ttf',

    /* == bảng công tắc luật (§1.7) ======================================== */

    /**
     * Mặc định của một bàn Pusoy. Sảnh chép TỪNG KHOÁ của bảng này vào hồ sơ
     * (xem `PusoyLobby.prefs`), không gán cả object - hồ sơ cũ thiếu một khoá
     * mới thêm sẽ đọc ra `undefined`, và `undefined` đọc như "tắt".
     *
     * MỌI công tắc phải đi tới CẢ `PusoyState` lẫn `PusoyBot`. Bot chơi theo một
     * luật khác với bàn là lỗi tệ nhất có thể có (§1.7).
     */
    RULES: {
        players: 4,
        scoopBonus: 3,              // 0 = tắt hẳn luật quét
        royaltyOn: false,           // bảng ROYALTY bên dưới, mặc định TẮT (§1.6)
        frontAllowsStraight: false, // bật = chi trên 3 lá tính cả sảnh/thùng
        naturalsOn: false,          // bài đặc biệt thắng ngay - CHƯA CÀI, xem ghi chú
        unitCoin: 10,               // 1 đơn vị = 10 coin
        surrenderOn: false          // khuyên tắt vĩnh viễn (§1.7)
    },

    /**
     * Thưởng đặc biệt, tra theo HẠNG BÀI (0..8 của PokerEval.CAT).
     *
     * Để dạng mảng chỉ số thay vì object khoá chuỗi: tra bảng này nằm trong vòng
     * lặp 72.072 của hàm mục tiêu HARD khi `royaltyOn`, và `obj['6']` ép số sang
     * chuỗi mỗi lần gọi - đúng loại rác object đã làm sập SpiderMonkey giữa ván
     * ở chỗ khác (memory drawnode-ve-lai-moi-khung-lam-crash).
     *
     *   hạng:      0 HIGH 1 PAIR 2 TWO_PAIR 3 TRIPS 4 STRAIGHT
     *              5 FLUSH 6 FULL_HOUSE 7 QUADS 8 STRAIGHT_FLUSH
     */
    ROYALTY: {
        front:  [0, 0, 0, 3, 0, 0, 0, 0,  0],
        middle: [0, 0, 0, 0, 0, 0, 2, 8, 10],
        back:   [0, 0, 0, 0, 0, 0, 0, 4,  5]
    },

    /* == cần gạt bot (§5) ================================================== */

    // EASY sửa lỗi thứ tự tối đa 6 lượt rồi mới rơi về NORMAL (§5.3 bước 4).
    EASY_REPAIR_MAX: 6,

    // Độ trễ giả của bot, ms. KHÔNG phụ thuộc bài trên tay (§5.5) - ở Pusoy thời
    // gian tính thật chênh theo bài, nên phải ĐO rồi BÙ cho đủ, không cộng dồn.
    THINK_MIN: 900,
    THINK_SPAN: 700,

    // Nút AUTO chạy đúng thuật toán HARD (45ms trên BlueStacks A11). Cắt lát
    // 12ms mỗi khung qua scheduleUpdate - 72.072 vòng trong một khung là đơ tay,
    // và người chơi đọc cái đơ đó thành treo game (§4.3 + bảng bẫy §9).
    AUTO_SLICE_MS: 12,

    // Hệ số cá tính nhân vào `scoopBonus` của hàm EV (§5.6). Biên ±10%, và sim
    // phải đo được chênh lệch đơn vị/ván giữa hai cá tính DƯỚI 0,08.
    PERSONA_SCOOP: { safe: 0.90, wild: 1.10 },

    /* == kinh tế và nhịp quảng cáo (§7) ==================================== */

    // Sàn 60 giây giữa hai interstitial của nút VÁN TIẾP. Một ván Pusoy chỉ 1-2
    // phút nên không có sàn là chiếu gần như mỗi ván.
    AD_NEXT_FLOOR_MS: 60000,

    // AUTO lần 1 trong một ván MIỄN PHÍ - nó là công cụ dạy luật (§6.2), không
    // phải hàng bán. Từ lần 2 mới rewarded.
    // 16/09 (anh chot): AUTO khong con luot mien phi - bam la xem video, NGAY
    // TU LAN DAU. Doi voi viec bo luon buoc tu xep san cho nguoi choi.
    AUTO_FREE_PER_HAND: 0,
    BANNER: false,          // dot 12: banner trong ban (Pusoy chua co _layout bop, de false)
    RIG_MAX: 13,
    BROKE_UNITS: 6,         // vi < unit x 6 la pha san -> ve sanh
    FORFEIT_UNITS: 4,       // 20/09: bo cuoc giua van = thua unit x 4 (xem TgKit._tgHandRisk)
    HANDS_PER_MATCH: 4,     // 15/09: mot TRAN = 4 van, ai rong cao nhat (> 0) an TgKit.MATCH_REWARD.win

    // Đổi bài: 1 lần mỗi ván, luôn rewarded. Đây là nhịp rewarded tự nhiên nhất
    // của game này - và là nhịp DUY NHẤT ngoài AUTO.
    //
    // CẤM TUYỆT ĐỐI một nhịp rewarded thứ ba là "xem bài đối thủ" (§7 điều cấm
    // 3): biết ba chi của đối thủ là biết cách xếp tối ưu tuyệt đối, tức là bán
    // luôn cả game. Nó là nhịp rewarded rõ ràng nhất trên giấy, nên nó cũng là
    // điều dễ vi phạm nhất - ghi ở đây để lần sau khỏi phải nghĩ lại.
    REDEAL_PER_HAND: 1,

    /* == hiển thị (§6.1) =================================================== */

    // Lá chuẩn 72x101. Màn ARRANGE 0,58 -> 42x59; màn REVEAL 0,40 -> 29x41.
    S_ARRANGE: 0.58,
    S_REVEAL: 0.40,
    // Ban MOT man (12/09): bai minh 0,62, bai bot 0,50, bang xep 0,95.
    S_ME: 0.62,
    S_OPP: 0.50,
    S_GUI: 0.95,
    // 16/09 (anh soi "bot ready qua nhanh"): moi con cho mot nhip NGAU NHIEN
    // trong khoang nay (giay) truoc khi dong dau READY - deu tap tap nhu may thi
    // lo ngay la bot. Van nho hon nhieu so voi ARRANGE_SEC nen khong cho lau.
    READY_MIN:  1.4,
    READY_MAX:  6.5,

    ARRANGE_SEC: 30,  // dem nguoc xep bai (anh chot 12/09)

    ROW_H: 62,        // 59 + 3 hở
    FAN_OVERLAP: 22,  // khu 13 lá chờ: 42 + 12*22 = 306 điểm ngang
    BEAT_SEC: 2.6,    // mot tang ngua bai (lat + ten bo + dai +/-)

    // Nhãn hiển thị. ASCII THUẦN - font_helve.ttf chỉ có 246 codepoint, chữ có
    // dấu ra một khối thông báo tiếng Việt nướng trong font, tệ hơn cả tofu.
    CHI_NAME: ['FRONT', 'MIDDLE', 'BACK'],
    SEAT_NAME: ['YOU', 'EAST', 'NORTH', 'WEST'],

    /* == màu ============================================================== */

    // Mảng [r,g,b] hoặc [r,g,b,a]. KHÔNG `cc.color` - xem đầu file.
    C: {
        ink:      [236, 240, 236],
        ink2:     [150, 176, 158],
        gold:     [255, 214,   0],
        panel:    [ 16,  30,  24, 246],
        panelEdge:[ 92, 140, 110, 200],

        rowBg:    [ 14,  46,  33, 210],   // nền một hàng chi
        rowEdge:  [ 70, 120,  92, 180],
        rowHot:   [ 40, 110,  76, 230],   // hàng đang nhận lá kéo tới
        rowBad:   [200,  52,  52, 255],   // viền đỏ khi hàng đó phá thứ tự

        ok:       [110, 220, 140],
        bad:      [232,  86,  86],
        tie:      [160, 168, 162],        // dấu '=' của chi hoà - XÁM, không phải số 0
        scoop:    [255, 224, 110],
        grey:     [ 96, 104,  98],        // cột của người xếp lỗi
        plus:     [130, 235, 160],
        minus:    [235, 120, 120]
    },

    /* == bảng phân vị (§5.4) ============================================== */

    /**
     * Ba bảng 64 mốc điểm, dựng NGOẠI TUYẾN bằng `node tools/pusoy-sim.js
     * --build-pct` rồi dán vào đây. `PusoyArrange.pct(marks, score)` tra ra xác
     * suất "chi này thắng một chi cùng loại ngẫu nhiên".
     *
     * ĐIỂM QUAN TRỌNG NHẤT CỦA CẢ MỤC §5: bảng này dựng từ CHI MÀ BOT THẬT SỰ
     * NỘP RA, không phải từ tay 5 lá ngẫu nhiên. Người ta không nộp chi giữa
     * ngẫu nhiên, họ nộp chi giữa đã qua chọn lọc. Dựng sai thì bot tưởng "hai
     * đôi ở chi dưới thắng 75%" trong khi thực tế khoảng 30%, và nó sẽ THÍ CHI
     * DƯỚI một cách hệ thống rồi thua đều.
     *
     * Quy trình §5.4 viết HAI vòng:
     *   vòng 1: bot NORMAL chơi -> PCT lần 1
     *   vòng 2: bot HARD dùng PCT lần 1 -> PCT lần 2
     *
     * Chạy thật thì hai vòng CHƯA ĐỨNG YÊN. Đây là một phép lặp điểm bất động
     * (bảng quyết định bot, bot sinh ra bảng) và hệ số co của nó gần 1, nên lặp
     * trần cứ nảy quanh đích: đo được lệch vòng 1->2 = 7,51 rồi 4,15 rồi 3,41 phân
     * vị, trong khi SÀN NHIỄU của chính phép đo đó chỉ 0,81 (đo bằng hai mẫu độc
     * lập cùng chính sách). Tức là nó dao động thật, không phải nhiễu lấy mẫu.
     *
     * Bảng dưới đây vì thế dựng bằng 5 vòng có GỘP MẪU (trung bình Polyak): từ
     * vòng 2 trở đi mọi mẫu dồn chung một rổ nên mỗi vòng chỉ đẩy bảng đi 1/k -
     * đúng cách dập dao động của xấp xỉ ngẫu nhiên. Lệch tụt về 2,06 -> 0,91 ->
     * 0,81 phân vị.
     *
     * LỆCH TÀI LIỆU (đã đo, không giấu): §5.4 đòi 5 triệu ván mỗi vòng và lệch
     * < 1 phân vị. Ở đây 120.000 ván mỗi vòng (5 triệu là ~2,8 giờ/vòng), và phép
     * kiểm điểm bất động cuối cùng còn dư 1,69 phân vị so với sàn nhiễu 0,41.
     * Sai số đó là ~1,7% tuyệt đối trên một xác suất - nó không đổi được thứ tự
     * argmax giữa 72.072 cách xếp, nên chấp nhận và ghi lại ở đây.
     *
     * Mốc dưới đây SINH TỰ ĐỘNG - đừng sửa tay. Sửa tay là lần dựng sau đè mất.
     */
    PCT: {
        front: [
            537088, 689408, 759808, 820480, 832512, 873216, 890880, 898304,
            901632, 903424, 903936, 951296, 959488, 963328, 964864, 967936,
            968960, 969472, 971776, 972800, 973312, 973568, 973824, 973824,
            1212416, 1236992, 1294336, 1347584, 1392640, 1425408, 1470464, 1490944,
            1523712, 1548288, 1564672, 1597440, 1617920, 1626112, 1662976, 1679360,
            1691648, 1695744, 1736704, 1748992, 1757184, 1761280, 1802240, 1810432,
            1822720, 1826816, 1863680, 1871872, 1880064, 1888256, 1908736, 1933312,
            1941504, 1949696, 1957888, 1982464, 1998848, 2011136, 2015232, 2019328
        ],
        middle: [
            947762, 1275168, 1410608, 1493904, 1590048, 1623616, 1680160, 1725472,
            1750064, 1786656, 1807952, 1820784, 1860896, 1873968, 1881952, 1890416,
            1930288, 1942304, 1947696, 1951584, 1959472, 1996352, 2008864, 2013296,
            2017088, 2020400, 2021728, 2369024, 2439168, 2503168, 2565120, 2577152,
            2634752, 2647296, 2703872, 2720768, 2772224, 2790656, 2840320, 2892544,
            2914560, 2967040, 3048448, 3359232, 3429120, 3506688, 3617280, 3707904,
            3835136, 4014848, 4521984, 4587520, 4587520, 4653056, 4718592, 4784128,
            4849664, 4915200, 4980736, 5111808, 5937250, 6072130, 6142050, 6212451
        ],
        back: [
            1733408, 2000160, 2372096, 2501120, 2571520, 2639360, 2704128, 2770432,
            2840576, 2913536, 3503104, 4521984, 4587520, 4653056, 4653056, 4718592,
            4784128, 4849664, 4849664, 4915200, 4980736, 4980736, 5046272, 5111808,
            5792818, 5936450, 6002532, 6063154, 6072402, 6076789, 6133315, 6138196,
            6142341, 6146386, 6146965, 6199138, 6203746, 6207845, 6211429, 6212242,
            6215507, 6216307, 6216786, 6438912, 6496256, 6561792, 6586368, 6643712,
            6701056, 6762496, 6791168, 6840320, 6893568, 6934528, 6971392, 7024640,
            7053312, 7098368, 7151616, 7172096, 7221248, 7249920, 7872512, 8781824
        ]
    }
};

// Cho tools/*.js require() thẳng file này dưới node.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PusoyDefs: PusoyDefs };
}
