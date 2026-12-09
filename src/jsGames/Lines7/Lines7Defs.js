/**
 * Lines7 ("7x7 Lines") — Lines7Defs.js — hằng số, luật bàn cờ, và bố cục.
 *
 * Bản gốc: 7x7 Remake (me.dt2dev.remake7x7). Kotlin + Jetpack Compose, R8 obfuscate.
 * Toàn bộ luật nằm trong ba lớp `j9.d` (bàn cờ), `j9.i` (vòng chơi), `j9.j` (màu).
 * Game KHÔNG có file config, KHÔNG có file ảnh — mọi thứ vẽ bằng Compose Canvas.
 *
 * ══ NHỮNG CHỖ TÀI LIỆU KHẢO SÁT CŨ NÓI SAI, ĐÃ ĐỐI CHIẾU LẠI VỚI MÃ ══
 *
 * 1. "BFS 4 hướng, KHÔNG đi chéo" chỉ đúng cho ĐƯỜNG ĐI của viên bóng (j9/d.java
 *    dòng 25 và 216-225). Còn ĂN HÀNG thì `j9.d.c()` (dòng 112-184) quét BỐN
 *    hướng, gồm CẢ HAI ĐƯỜNG CHÉO. Bỏ chéo đi là game dễ hơn hẳn bản gốc.
 *
 * 2. Ăn hàng cần 4 viên chứ không phải 5: `j9.d.a()` nhận đúng bốn chỉ số và so
 *    ba cặp màu liền nhau (j9/d.java dòng 42-106); `c()` trượt cửa sổ dài 4.
 *    Hàng 5-6-7 viên tự nổ hết vì các cửa sổ chồng nhau rồi hợp vào một tập.
 *
 * 3. Bảng màu trong GAMEPLAY-RULES.txt (#F54B35, #52C1DF...) KHÔNG khớp mã. Số
 *    thật trong `j9.j` là các hằng thập phân 4294339189, 4292627287, ... — đổi ra
 *    hex cho đúng năm cặp ở L7_BALL dưới đây. Đã kiểm từng chữ số.
 *
 * 4. "so_bong_moi_luot = min(luot/40 + 3, 6)" — biến `g()` KHÔNG phải số lượt đã
 *    đi. `j9.i.s()` (dòng 487-505) là nơi DUY NHẤT tăng nó, và `s()` chỉ chạy khi
 *    vừa ăn được hàng. Khoá lưu của nó trong j9/g.java dòng 115 tên là "lines".
 *    Vậy đó là SỐ LẦN ĂN, không phải số nước đi. Khác biệt rất lớn: xem chú thích
 *    của l7SpawnCount.
 *
 * ── File này KHÔNG được đụng vào cc.* ──
 * Mọi hàm ở đây là hàm thuần, để `node` eval thẳng file này mà mô phỏng vài chục
 * ván không cần dựng engine (xem báo cáo mục 4). Màu là mảng [r,g,b] chứ không
 * phải cc.color; lớp vẽ tự đổi.
 */

/* ═══════════════════════════════════════════════════════════════════════════
 * CHEAT — CÔNG TẮC TEST, PHẢI VỀ `on: false` TRƯỚC KHI PHÁT HÀNH
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Để ngay đầu file, trước cả phần font, vì đây là thứ DUY NHẤT trong repo mà quên
 * một dòng là hỏng bản phát hành. Nằm giữa file thì nó lẫn vào hai nghìn dòng hằng
 * số bố cục và không ai soát ra.
 *
 * Cách làm theo đúng lối sẵn có của repo — BQ_CHEAT (BrickQuestDefs.js:48),
 * GW_CHEAT, STK_CHEAT: một object hằng ở Defs, đọc trong `_load()` của Profile,
 * và CỐ TÌNH không gọi `_save()` nên tiền cheat chỉ sống trong phiên đang chạy.
 * Không làm cử chỉ bí mật (chạm 7 lần vào logo...) vì hai lẽ: cử chỉ bí mật là mã
 * chạy thật trong bản phát hành, tắt không được; và người test ở đây là chủ dự án,
 * sửa một chữ `true` nhanh hơn nhớ một cử chỉ.
 *
 * NHƯNG chỉ "không cộng tiền nữa" thì chưa đủ, và đây là chỗ học của
 * RetentionScheduler.java (TEST_NOTIF_MINUTES): khi công tắc về 0 nó không chỉ
 * thôi đặt lịch, nó gọi hẳn `cancelUniqueWork` để HUỶ cái lịch mà bản test trước
 * đã kịp đặt. Lý do y hệt ở đây: máy test đã chạy bản `on: true` thì trong
 * localStorage đã có ví 99999 xu nằm sẵn; cài đè bản release lên (không gỡ app)
 * thì ví đó còn nguyên, người test tưởng release cũng cheat. Nên nhánh tắt phải
 * DỌN: xem `_cheat` trong Lines7Profile.js — nó đóng một con dấu `cheat` vào hồ
 * sơ lúc bật, và khi tắt mà thấy dấu đó thì ví về 0, xoá dấu, lưu lại.
 *
 * Ví về 0 chứ không "trừ đi phần đã cheat": xu cheat và xu chơi thật đã trộn vào
 * cùng một số, không tách ra được nữa. Về 0 là cách duy nhất chắc chắn sạch, và
 * hồ sơ này đằng nào cũng chỉ là hồ sơ của máy test.
 *
 * Khi bật, lobby còn in một chữ "CHEAT" đỏ trên thanh trên cùng (Lines7Lobby.js
 * `_topBar`) — theo lối Galaxy Wing. Bản lỡ lọt ra ngoài thì nhìn một cái là biết,
 * không phải đi đọc log.
 */
var L7_CHEAT = {
    on:    false,     // ◄◄◄ ĐẶT LẠI `false` TRƯỚC KHI PHÁT HÀNH ◄◄◄
    coins: 99999      // ví đầy: đủ mua hết skin và bấm booster cả buổi (undo 45 xu)
};

// ── Font ────────────────────────────────────────────────────────────
/**
 * Bản gốc là app Compose, KHÔNG nhúng font riêng (dùng Roboto của hệ điều hành),
 * nên không có "font gốc" để lấy như Galaxy Wing.
 *
 * TRƯỚC ĐÂY dùng font_8bit.ttf — và đó là chỗ sai nặng nhất về mặt nhìn. Ảnh chụp
 * app thật của chủ dự án cho thấy một font sans hình học trơn (Roboto): "LEVEL 1",
 * "SCORE", "60" đều là nét thẳng bo tròn. Font điểm ảnh 8-bit dựng lên một game
 * arcade cổ, tức đúng cái tông mà bản gốc KHÔNG có. Đổi sang font_helve.ttf —
 * cùng họ Helvetica, gần Roboto nhất trong ba font đang có, và nó nằm sẵn trong
 * phần vỏ APK (PopupForceUpdate/PopupNewGame/PopupRateApp dùng nó) nên game cloud
 * này không phải tải thêm byte nào. Onet và Pocket Sort đã đi đúng đường này.
 *
 * Hệ quả bắt buộc đi kèm: L7_FONT_LIFT phải về 0. Xem ngay bên dưới.
 */
var L7_FONT       = 'res/fonts/font_helve.ttf';
var L7_FONT_TITLE = 'res/fonts/font_helve.ttf';

/**
 * Bù quang học cho tâm chữ. CHỈ font_8bit.ttf mới cần bù (nó khai ascent 1050 /
 * descent -150 trên em 1000 nhưng chữ hoa chỉ cao 500, nên tâm hộp dòng nằm cao
 * hơn tâm nét chữ 0.2 em — xem UIUtils.setOpticalCenter).
 *
 * font_helve.ttf có metric bình thường, tâm hộp trùng tâm nét. Cộng thêm 20% nữa
 * là chữ ĐỘI LÊN khỏi tâm nút — đúng lỗi "chữ WATCH hơi cao trong nút" của Galaxy
 * Wing. Nên hằng này phải là 0, và UIUtils.setOpticalCenter cũng tự trả ratio 0 khi
 * được truyền một font khác res.FONT_GAME.
 */
var L7_FONT_LIFT = 0;

// ── Bàn cờ ──────────────────────────────────────────────────────────
var L7_N      = 7;            // j9/d.java: h(x,y) = y*7 + x
var L7_CELLS  = L7_N * L7_N;  // 49
var L7_MATCH  = 4;            // j9.d.a() nhận đúng 4 chỉ số -> hàng 4 là nổ
var L7_EMPTY  = -1;

// Bốn hướng đi của viên bóng (j9/d.java dòng 25). KHÔNG có chéo: bóng chỉ trượt
// ngang/dọc qua các ô trống.
var L7_STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Bốn hướng ĂN HÀNG (j9.d.c()). CÓ chéo — đây là chỗ khảo sát cũ ghi sai.
//   [dx, dy, xMax, yMin, yMax]  = miền chạy của điểm ĐẦU cửa sổ dài 4
var L7_LINES = [
    [0,  1, 6, 0, 3],   // dọc:      x 0..6, y 0..3
    [1,  0, 3, 0, 6],   // ngang:    x 0..3, y 0..6
    [1,  1, 3, 0, 3],   // chéo lên: x 0..3, y 0..3
    [1, -1, 3, 3, 6]    // chéo xuống: x 0..3, y 3..6
];

// ── Màu bóng ────────────────────────────────────────────────────────
/**
 * Năm cặp gradient, lấy NGUYÊN từ `j9.j` (java-src/sources/j9/j.java dòng 11-23).
 * Mã gốc ghi hằng thập phân ARGB; đổi sang hex rồi bỏ kênh alpha (luôn FF):
 *
 *   f13465b  4294339189 -> #F66A75   4292627287 -> #DC4B57   (đỏ san hô)
 *   f13466c  4285382623 -> #6DBFDF   4282750907 -> #4597BB   (xanh nước)
 *   f13467d  4286835626 -> #83EBAA   4284399233 -> #5EBE81   (xanh lá)
 *   f13468e  4294957423 -> #FFD96F   4294949198 -> #FFB94E   (vàng)
 *   f13469f  4291863769 -> #D0A4D9   4289756595 -> #B07DB3   (tím)
 *
 * Phần tử [0] là điểm dừng SÁNG (đỉnh viên bóng), [1] là điểm dừng TỐI (đáy) —
 * đúng thứ tự Compose nhận vào linearGradient.
 */
var L7_BALL = [
    [[246, 106, 117], [220,  75,  87]],
    [[109, 191, 223], [ 69, 151, 187]],
    [[131, 235, 170], [ 94, 190, 129]],
    [[255, 217, 111], [255, 185,  78]],
    [[208, 164, 217], [176, 125, 179]]
];

/**
 * Năm cặp ĐẬM (j9.j các trường g, f13470h, f13471i, f13472j, f13473k).
 *
 * Chúng không phải màu bóng thứ 6-10: điểm dừng SÁNG của mỗi cặp đậm đúng bằng
 * điểm dừng TỐI của cặp thường cùng thứ tự (#DC4B57 = đáy của màu 1, #4597BB =
 * đáy của màu 2...). Tức đây là biến thể "nhấn" của cùng năm màu. Bản gốc dùng
 * chúng cho trạng thái nhấn/chọn; ở đây dùng cho viên ĐANG ĐƯỢC CHỌN và cho vệt
 * đường đi, nên người chơi thấy đúng sắc độ mà bản gốc đã chọn sẵn.
 */
var L7_BALL_DARK = [
    [[220,  75,  87], [168,  14,  35]],
    [[ 69, 151, 187], [ 35, 126, 158]],
    [[ 94, 190, 129], [ 61, 142,  89]],
    [[255, 185,  78], [255, 140,  46]],
    [[176, 125, 179], [141,  77, 133]]
];

var L7_NCOLORS = L7_BALL.length;   // 5

// ── Màu BÀN CỜ (không phải màu bóng) ────────────────────────────────
/**
 * Bản gốc là Material3, nên màu bàn cờ KHÔNG nằm cạnh màu bóng — nó đi qua
 * ColorScheme. Và nó có HAI BỘ: e7/d.java dòng 611 đọc `uiMode & 48 == 32`, tức
 * app ĐI THEO CHẾ ĐỘ TỐI CỦA HỆ ĐIỀU HÀNH, không phải app một tông.
 *
 *   dòng 620-625 (tối):  background 4279242768 -> #101010
 *                        surface    4280624421 -> #252525
 *   dòng 627    (sáng):  background 4293980400 -> #F0F0F0
 *                        surface    4293256677 -> #E5E5E5
 *   cả hai:              primary    4289756595 -> #B07DB3 (= màu bóng tím đậm)
 *                        onPrimary  r.f159c    -> trắng
 *
 * Cách lần ra vị trí trường, vì e0.o có 48 tham số nên không thể đếm bằng mắt:
 * nhánh sáng gọi hàm rút gọn e0.p.b() với mặt nạ -40964 = 0xFFFF5FFC; Compose quy
 * ước bit BẬT = "dùng mặc định", bit TẮT = "người gọi truyền vào", nên bốn bit tắt
 * 0/1/13/15 chính là bốn tham số ở trên. Nhánh tối gọi thẳng constructor 48 tham
 * số và c10/c12 rơi đúng vào vị trí 13/15 — hai đường độc lập cho cùng kết luận.
 * Đối chiếu tiếp với thứ tự trường trong e0/o.java: f11463n = 13 = background,
 * f11465p = 15 = surface, f11470u = 20 = inverseSurface. Và r7/a.java dòng ~430
 * đọc ĐÚNG BA trường đó, không đọc trường nào khác.
 *
 * Cocos ở đây không theo chế độ tối của máy, phải chọn cứng một bộ.
 *
 * ĐÃ TỪNG CHỌN BỘ TỐI, VÀ ĐÓ LÀ QUYẾT ĐỊNH SAI. Lý do cũ ghi ở đây là "lớp vẽ của
 * clone vốn đã tối" — tức chọn màu theo cái clone đang lỡ vẽ, chứ không theo cái
 * bản gốc thật sự trông như thế nào. Ảnh chụp máy thật của chủ dự án (IMG_0138 /
 * IMG_0140 / IMG_0141) cho thấy app chạy TÔNG SÁNG: nền gần trắng, chữ đen, quân
 * cờ là ô màu phẳng. Nên bộ SÁNG mới là mặt mặc định, và bộ tối lui về làm một
 * skin mua được trong sảnh (xem L7_SKINS trong Lines7Profile.js) — vẫn giữ nguyên
 * hai mã màu trích được, không phí công đọc dex.
 */
var L7_BG_LIGHT      = [240, 240, 240];   // #F0F0F0 background sáng — nền ngoài bàn cờ
var L7_SURFACE_LIGHT = [229, 229, 229];   // #E5E5E5 surface sáng    — ô TRỐNG
var L7_BG      = [ 16,  16,  16];   // #101010 — bộ tối, nay là skin 'slate'
var L7_SURFACE = [ 37,  37,  37];   // #252525
var L7_PRIMARY = [176, 125, 179];   // #B07DB3 primary, chung cho cả hai bộ
var L7_ON_PRIMARY = [255, 255, 255];

// ── Bảng màu PHẲNG (bộ mặt mới của game) ────────────────────────────
/**
 * VÌ SAO CÓ BẢNG NÀY BÊN CẠNH L7_BALL: L7_BALL là năm cặp GRADIENT trích từ dex
 * của bản build 117. Ảnh chụp mà chủ dự án gửi lại là một bản KHÁC (chuỗi
 * "Achievements"/"Start New Game" trong ảnh không tồn tại trong strings.xml của
 * bản đã giải nén), và bản trong ảnh vẽ quân cờ là Ô VUÔNG ĐẶC MỘT MÀU, không
 * gradient, không viền, không bo góc. Chuyển gradient thành một màu phẳng bằng
 * cách lấy trung bình hai điểm dừng sẽ ra màu nhợt và lệch hẳn sắc — nên bảng này
 * lấy MẪU TRỰC TIẾP TỪ ẢNH thay vì suy từ L7_BALL.
 *
 * Ba màu ĐO ĐƯỢC TỪ ẢNH (đã cân trắng theo nền trắng của chính ảnh đó, vì cả ba
 * ảnh đều chụp thiếu sáng — nền trắng đo ra (190,189,194) chứ không phải 240):
 *
 *   tím   ảnh thô #9E5AE1 / #A057DA   -> #A64FD9
 *   lá    ảnh thô #AAD428 / #94BE16   -> #A4C400
 *   lam   ảnh thô #00ABF5             -> #1BA1E2   (cân trắng ra #01A1FC, khớp gần khít)
 *
 * Hai màu CÒN LẠI KHÔNG LẤY MẪU ĐƯỢC — ảnh chỉ bắt được ba màu quân, mà game có
 * năm (L7_NCOLORS = 5). Ba màu trên trùng khít bảng "Metro" của Windows Phone
 * (Metro purple #A200FF họ hàng, Metro lime #A4C400 và Metro cyan #1BA1E2 thì
 * TRÙNG TUYỆT ĐỐI). Nên hai màu thiếu lấy tiếp từ ĐÚNG bảng Metro đó cho cùng gia
 * đình: đỏ #E51400 và hổ phách #F0A30A. XIN NÓI RÕ: hai màu này là SUY RA, không
 * có trong ảnh mẫu và không có trong dex — nếu bản thật dùng màu khác thì đây là
 * chỗ sai, sửa hai dòng cuối mảng là xong.
 *
 * Thứ tự giữ nguyên thứ tự L7_BALL (đỏ, lam, lá, vàng, tím) để chỉ số màu cũ đã
 * lưu trong localStorage của người chơi cũ không bị đổi nghĩa giữa chừng.
 *
 * ══ ĐÃ HẠ ĐỘ BÃO HOÀ (yêu cầu "màu cho nhạt bớt để đỡ mỏi mắt") ══
 *
 * Năm mã Metro nguyên bản có độ bão hoà 0,54-0,90 — đó là bảng màu dựng cho ô
 * TILE nhỏ trên màn hình Windows Phone, không phải cho 49 ô lấp gần trọn màn hình
 * điện thoại. Ngồi lâu thì đúng là chói.
 *
 * Cách hạ: giữ nguyên SẮC (hue) và giữ nguyên ĐỘ SÁNG (luminance) của từng màu,
 * chỉ kéo độ bão hoà xuống còn khoảng một nửa. Giữ luminance là điều kiện bắt
 * buộc chứ không phải cho đẹp — chữ trắng đang nằm trên bốn trong năm màu này
 * (nút START NEW GAME, CLAIM, hàng booster, thanh LEVEL), và hạ sáng đi là mất
 * chữ. Số đo trước/sau (độ tương phản với chữ trắng):
 *
 *   đỏ    #E51400 bh 0,90 -> #D66258 bh 0,49   4,74 -> 3,65
 *   lam   #1BA1E2 bh 0,78 -> #64A6C9 bh 0,40   2,90 -> 2,68
 *   lá    #A4C400 bh 0,77 -> #A0BA5C bh 0,37   2,00 -> 2,17
 *   hổ phách #F0A30A bh 0,90 -> #E0AB56 bh 0,54  2,11 -> 2,07
 *   tím   #A64FD9 bh 0,54 -> #A878C9 bh 0,32   4,43 -> 3,39
 *
 * Năm màu vẫn cách nhau đủ xa về sắc để phân biệt được — đó mới là thứ luật chơi
 * cần, chứ không phải độ chói.
 */
var L7_TILE = [
    [214,  98,  88],   // #D66258 đỏ      — bản hạ bão hoà của #E51400
    [100, 166, 201],   // #64A6C9 lam     — bản hạ bão hoà của #1BA1E2
    [160, 186,  92],   // #A0BA5C lá mạ   — bản hạ bão hoà của #A4C400
    [224, 171,  86],   // #E0AB56 hổ phách— bản hạ bão hoà của #F0A30A
    [168, 120, 201]    // #A878C9 tím     — bản hạ bão hoà của #A64FD9
];

/**
 * Biến thể ĐẬM cho ô đang được chọn và cho vệt đường đi.
 *
 * Không lấy mẫu được (ảnh chụp lúc không có ô nào đang chọn) nên nhân 0.78 từng
 * kênh — cùng cách bản gốc dựng L7_BALL_DARK (điểm dừng tối của cặp đậm xấp xỉ 0.75
 * điểm dừng tối của cặp thường). Tính sẵn thành hằng thay vì nhân lúc vẽ, vì hàm vẽ
 * chạy mỗi khung hình.
 */
var L7_TILE_DARK = (function () {
    var out = [], i, c;
    for (i = 0; i < L7_TILE.length; i++) {
        c = L7_TILE[i];
        out.push([Math.round(c[0] * 0.78), Math.round(c[1] * 0.78), Math.round(c[2] * 0.78)]);
    }
    return out;
})();

/**
 * Đường kẻ ô và hai sắc chữ.
 *
 * L7_GRID_LINE vẽ ĐÈ LÊN cả ô trống lẫn quân cờ chứ không phải vẽ chìm dưới. Đó là
 * cách duy nhất khớp ảnh: trong ảnh, nét kẻ nằm giữa hai ô trống thì TỐI HƠN nền ô,
 * còn nét nằm giữa hai quân tím thì SÁNG HƠN quân — một nét màu cố định #D8D8D8
 * phủ lên trên giải thích được cả hai, còn nét vẽ chìm thì không.
 */
var L7_GRID_LINE = [216, 216, 216];   // #D8D8D8 nét kẻ ô, dày 1 đơn vị thiết kế
var L7_INK       = [ 26,  26,  26];   // #1A1A1A chữ chính (LEVEL, điểm, combo)
var L7_INK_DIM   = [138, 138, 138];   // #8A8A8A chữ phụ (nhãn nhỏ, dòng gợi ý)

// ── Hình học một ô ──────────────────────────────────────────────────
/**
 * Bản gốc (h9/c.java dòng 199-209):
 *     gap  = density.dp(2)
 *     cell = (beRongBanCo - 8 * gap) / 7
 * Tám khe cho bảy ô: sáu khe giữa CỘNG hai khe mép. Công thức bê nguyên vào
 * l7Layout().
 *
 * Bốn số đo dưới đây đều là dp ĐỌC ĐƯỢC TỪ MÃ, không phải ước lượng:
 *   GAP     2.dp  h9/c.java:199   cVar.w(2)
 *   RADIUS  4.dp  r7/a.java       bán kính bo góc, dùng cho CẢ ô trống lẫn bóng
 *   XMARK   2.dp  r7/a.java       nét gạch chéo báo ô KHÔNG bò tới được
 *   CURSOR  4.dp  r7/a.java       nét viền ô con trỏ tay cầm
 */
var L7_GAP_DP    = 2;
var L7_RADIUS_DP = 4;
var L7_XMARK_DP  = 2;
var L7_CURSOR_DP = 4;

/**
 * KHÔNG TÌM ĐƯỢC TRONG BẢN GỐC — số của clone.
 *
 * Để đổi dp sang đơn vị thiết kế phải biết bản gốc dành bao nhiêu dp bề ngang cho
 * bàn cờ, mà con số đó nằm trong lambda h9.h.c — JADX bỏ dở đúng hàm này ("Method
 * not decompiled", h9/c.java dòng 243). Nên 400 dp là ƯỚC LƯỢNG: máy phổ thông
 * rộng ~411 dp, bàn cờ chiếm gần trọn bề ngang.
 *
 * Sai số ở đây chỉ ảnh hưởng độ bo góc và bề rộng khe (cỡ một hai pixel), không
 * ảnh hưởng luật hay bố cục — cell vẫn chia đều theo công thức gốc.
 */
var L7_REF_BOARD_DP = 400;

// ── Hoạt ảnh ────────────────────────────────────────────────────────
/**
 * Cả bàn cờ bản gốc CHỈ CÓ ĐÚNG HAI hoạt ảnh. Đã grep `n.h.b(` (animateFloatAsState)
 * và `n.e.k(` (tween) trên cả ba gói r7/, h9/, j9/ — ra đúng hai dòng, r7/a.java
 * dòng 419-420, cả hai đều tween(300, FastOutSlowIn) (n/e.java: k(300,6,null)).
 *
 *   "fill"  — bóng mới nở ra từ tâm ô
 *   "clear" — bóng ăn được co về tâm ô rồi biến mất
 *
 * Cả hai đều co/nở quanh TÂM ô: r7/a.java tính lệch = (cell - tiLe*cell)/2.
 */
var L7_SPAWN_T = 0.30;   // 300 ms, r7/a.java:419
var L7_CLEAR_T = 0.30;   // 300 ms, r7/a.java:420

/**
 * Cách bản gốc thể hiện ba trạng thái ô, đọc từ r7/a.java. Không phải màu tự chọn:
 *
 *   ô trống                 chữ nhật bo góc, màu SURFACE, bo L7_RADIUS_DP
 *   ô bò tới được           vẽ viên bóng cỡ NỬA ô, đặt giữa, alpha 0.5
 *   ô KHÔNG bò tới được     gạch chéo chữ X, màu BACKGROUND, nét L7_XMARK_DP
 *   viên đang chọn          vẫn là chữ nhật bo góc nhưng NỞ RA thêm đúng một `gap`
 *                           mỗi phía, và đổi sang cặp màu ĐẬM (L7_BALL_DARK)
 */
var L7_PATH_ALPHA = 0.5;   // r7/a.java, tham số cuối của r()
var L7_PATH_SIZE  = 0.5;   // nửa cạnh ô: f18/2 tại lệch f18/4

/**
 * HAI LOẠI DẤU NHỎ TRÊN BÀN — MỘT BẢNG DUY NHẤT, ĐỌC THEO CẶP (#318, thu nhỏ #325,
 * thu nhỏ lần hai #327).
 *
 * Bàn cờ có lúc hiện CÙNG LÚC hai loại dấu khác nghĩa hẳn nhau, và chúng còn
 * chồng lên đúng một ô được (ngón tay đang kéo tới ô mà lứa sau đã hẹn mọc):
 *
 *   A — SPAWN: "lượt sau quân mọc ở đây, đúng màu này"  (một lời hứa)
 *   B — PATH:  "quân đang cầm sẽ bò qua đây"            (một dự đoán, thả tay là mất)
 *
 * Bản #297 phân biệt bằng HÌNH: A là khung rỗng, B là ô đặc. Hỏng, vì khung rỗng
 * cỡ nhỏ trên màn điện thoại đọc ra gần y hệt ô đặc — nét viền dày 5% cạnh ô thì
 * phần rỗng ở giữa chỉ còn vài pixel. Nay CẢ HAI ĐỀU LÀ Ô VUÔNG ĐẶC, và phân biệt
 * bằng hai chiều đo được, cùng đẩy về một phía:
 *
 *              cạnh (× cạnh ô)      alpha        diện tích      độ nổi
 *   A spawn        0.24              235            —              —
 *   B path         0.105              90         5,2 lần A     2,6 lần A
 *
 * Con số chọn theo NGƯỠNG NHÌN chứ không phải cho khác nhau lấy lệ: chênh 2,3 lần
 * cạnh là thứ mắt đọc ra ngay ở cái nhìn đầu tiên, không cần đặt hai dấu cạnh nhau
 * để so. Chênh dưới 1,5 lần thì phải so mới thấy — đó đúng là lỗi của bản #297.
 *
 * #325 hạ CẢ BA xuống cùng một hệ số (0.46 → 0.32, tức ×0.70) chứ không hạ mỗi A:
 * dấu A là lời hứa cho lượt SAU, nó không được to tới mức đọc nhầm thành quân đang
 * nằm trên bàn — nhưng tỉ lệ A/B mới là thứ giữ hai loại tách nhau, hạ một bên là
 * lặp lại đúng lỗi vừa sửa.
 *
 * #327 ("ô báo quân sắp mọc để nhỏ hơn") lặp lại y hệt cách làm đó, hệ số ×0.75:
 *
 *              trước #327   sau #327   tỉ lệ so với A (cạnh / diện tích)
 *   A spawn       0.32        0.24                —
 *   B giữa đường  0.14        0.105          2,29 lần / 5,2 lần   (không đổi)
 *   B ô đích      0.20        0.15           1,60 lần / 2,6 lần   (không đổi)
 *
 * Hệ số 0.75 chọn vì nó chia CHẲN cả ba số (0.32/0.14/0.20 → 0.24/0.105/0.15), nên
 * hai tỉ lệ ở cột cuối giữ nguyên TUYỆT ĐỐI chứ không phải "gần đúng sau khi làm
 * tròn" — đúng cái điều kiện mà #325 đã phải đi tìm một lần rồi.
 *
 * Sàn dưới đã kiểm, vì thu nhỏ mãi thì có lúc dấu biến mất: máy 1080 px ngang, bề
 * ngang thiết kế 500 → 2,16 px mỗi đơn vị, cạnh ô ≈ 71 đơn vị. Dấu B giữa đường
 * nay là 0.105 × 71 × 2,16 ≈ 16 px, dấu A ≈ 37 px. Cả hai còn xa ngưỡng một chấm
 * lờ mờ; hạ tiếp một nấc nữa (×0.75 lần hai) thì B chỉ còn 12 px và bắt đầu lẫn
 * vào nét kẻ ô, nên đây là nấc cuối đi được mà không phải đổi cách vẽ.
 *
 * Cạnh A nay còn 0.24, nhỏ hơn hẳn bản khung rỗng đầu tiên (0.40), nên không còn
 * cửa nào nhầm nó với quân thật (1.00).
 *
 * Ô ĐÍCH của đường đi (ô ngón tay đang trỏ) vẫn được ưu tiên hơn các ô giữa đường
 * vì nó nằm ngay dưới ngón, nhưng vẫn phải NHỎ HƠN A — ở bản #297 nó là 0.44 so với
 * 0.40 của A, tức to hơn cả A, và đó là chỗ hai loại dấu lẫn vào nhau nặng nhất.
 */
var L7_MARK_SPAWN      = { size: 0.24,  alpha: 235 };  // A — lứa sau mọc ở đây
var L7_MARK_PATH       = { size: 0.105, alpha:  90 };  // B — ô giữa đường
var L7_MARK_PATH_END   = { size: 0.15,  alpha: 140 };  // B — ô đích, vẫn < A rõ rệt
var L7_MARK_PHASE      = { size: 0.105, alpha:  85 };  // booster PHASE: cùng cỡ B

/**
 * SÓNG CHẠY DỌC ĐƯỜNG ĐI (#326).
 *
 * Chuỗi dấu B đứng im chỉ nói "đường đi qua đây". Cho một vệt sáng chạy từ ô đầu
 * tới ô cuối thì nó nói thêm được HƯỚNG — quân sẽ bò từ chỗ đang chọn về phía ngón
 * tay, chứ không phải ngược lại. Trên bàn 7x7 đường đi hay vòng vèo hình chữ chi,
 * nhìn một chuỗi chấm tĩnh rất dễ đọc ngược đầu.
 *
 * TRẦN CỨNG, và trần đó là chỗ hay hỏng nhất: dấu B sáng lên phải KHÔNG BAO GIỜ
 * vượt dấu A, không thì mỗi lần sóng chạy qua là hai loại dấu lại sát nhau đúng
 * cái lỗi #318 vừa sửa. Nên `size`/`alpha` dưới đây là ĐÍCH NỘI SUY chứ không phải
 * hệ số nhân: dấu sáng nhất chỉ tiến tới đúng cỡ ô đích (0.15 < 0.24 của A), và ô
 * đích thì không nở thêm được nữa vì nó đã đứng sẵn ở trần.
 *
 *   period  giây cho một lượt sóng chạy hết đường, dài mấy ô cũng vậy — đường ngắn
 *           mà chạy chậm bằng đường dài thì trông như đang lag.
 *   tail    vệt sáng phủ mấy ô cùng lúc. Dưới 1 thì chỉ một ô sáng, mắt đọc ra
 *           "nhấp nháy" chứ không đọc ra "chạy".
 *   gap     nghỉ mấy ô giữa hai lượt, để thấy rõ sóng bắt đầu lại từ đầu.
 *
 * `size` viết bằng THAM CHIẾU chứ không chép số 0.15 ra: #327 vừa hạ cả bảng dấu
 * xuống ×0.75, và nếu trần này là một con số chép tay thì lần hạ đó đã lặng lẽ đẩy
 * đỉnh sóng (0.20) vượt lên trên cả dấu A (0.24 thì chưa, nhưng lần hạ sau thì có)
 * — đúng kiểu hỏng không ai thấy cho tới khi nhìn tận mắt. Buộc nó dính vào ô đích
 * thì trần tự đi theo mọi lần chỉnh bảng trên, khỏi phải nhớ.
 */
var L7_PATH_RUN = {
    period: 0.62,
    tail:   1.8,
    gap:    1.2,
    size:   L7_MARK_PATH_END.size,   // trần cứng, xem trên
    alpha:  215
};

/**
 * KHÔNG TÌM ĐƯỢC TRONG BẢN GỐC — số của clone.
 *
 * Bản gốc KHÔNG có hoạt ảnh trượt: j9/i.java k() đổi màu hai ô tức thì, và grep ở
 * trên xác nhận không có tween nào khác ngoài "fill"/"clear". Nhưng bỏ hẳn hoạt
 * ảnh trượt thì người chơi không thấy viên bóng đi đường nào, mà đường đi lại là
 * thứ quyết định của game này. Giữ số của clone.
 *
 * Tương tự, viên đang chọn ở bản gốc KHÔNG nhún — nó chỉ nở to thêm một `gap` và
 * đổi sang màu đậm (xem L7_BALL_DARK). Nhịp nhún là của clone.
 * Hai hằng đó nằm ở đầu Lines7GameLayer.js.
 */

// ── Nhịp sinh bóng ──────────────────────────────────────────────────
var L7_SPAWN_BASE = 3;    // j9.i.o(): min(g()/40 + 3, 6)
var L7_SPAWN_MAX  = 6;
var L7_SPAWN_STEP = 40;   // cứ bấy nhiêu LẦN ĂN thì thêm một viên mỗi lượt

/**
 * ĐỘ KHÓ THEO CẤP — MỘT BẢNG DUY NHẤT, KHÔNG RẢI SỐ LẺ ĐI ĐÂU HẾT.
 *
 * Chỉ số mảng = cấp - 1; quá bảng thì dùng dòng CUỐI (cấp 4 trở đi). Cấp lấy từ
 * l7Level(lines) = số lần ăn / 40 + 1, đúng mốc bản gốc.
 *
 * ══ CỘT `spawn` LÀ CỦA BẢN GỐC, KHÔNG SỬA MỘT SỐ NÀO ══
 *
 * j9.i.o() là min(g()/40 + 3, 6) với g() = SỐ LẦN ĂN (xem chú thích số 4 ở đầu
 * file). Trải công thức đó ra theo cấp thì đúng bằng cột spawn dưới đây:
 *     cấp 1 -> 3   cấp 2 -> 4   cấp 3 -> 5   cấp 4 trở đi -> 6 (trần)
 * Viết thành bảng thay vì giữ công thức vì nay còn cột thứ hai đi kèm, mà hai
 * công thức song song ở hai chỗ là kiểu sai không ai phát hiện ra.
 *
 * ══ CỘT `colors` LÀ THÊM VÀO, BẢN GỐC KHÔNG CÓ ══
 *
 * Bản gốc dùng CỐ ĐỊNH 5 màu từ nước đầu tới nước cuối (y7.l.A0 bốc đều trong
 * j9.j, không có nhánh nào đọc cấp). Yêu cầu "số màu tăng dần theo level" nên là
 * thay đổi có chủ ý so với gốc, và nó chỉ đi LÊN TỚI 5 rồi dừng — năm màu ở
 * L7_TILE là toàn bộ bảng màu trích được, màu thứ sáu sẽ phải bịa ra.
 *
 * Ba màu ở cấp 1 làm ván mở đầu dễ hơn gốc, nhưng nó TỰ CÂN: ít màu thì ăn hàng
 * liên tục, mà `lines` (số lần ăn) chính là thứ đẩy cấp — người chơi rời cấp 1
 * nhanh hơn hẳn chứ không ngồi mãi ở mức dễ.
 */
var L7_LEVEL_CFG = [
    { colors: 3, spawn: 3 },   // cấp 1
    { colors: 4, spawn: 4 },   // cấp 2
    { colors: 5, spawn: 5 },   // cấp 3
    { colors: 5, spawn: 6 }    // cấp 4 trở đi — trần của cả hai cột
];

// ── Undo ────────────────────────────────────────────────────────────
// j9.i: t0 D = i0.b(1) -> vào ván có sẵn 1 lượt hoàn tác; `s()` cộng thêm 1 mỗi
// khi số lần ăn vượt một mốc bội 40 (cùng mốc với nhịp sinh bóng). Giữ nguyên.
var L7_UNDO_START = 1;

// ── localStorage ────────────────────────────────────────────────────
var L7_BEST_KEY   = 'l7_best';
var L7_CAREER_KEY = 'l7_career';

// ════════════════════════════════════════════════════════════════════
// LUẬT — HÀM THUẦN
// ════════════════════════════════════════════════════════════════════

function l7Idx(x, y) { return y * L7_N + x; }
function l7X(i) { return i % L7_N; }
function l7Y(i) { return Math.floor(i / L7_N); }

/** Bàn trống: 49 ô, mỗi ô là chỉ số màu 0..4 hoặc L7_EMPTY. */
function l7NewBoard() {
    var b = [];
    for (var i = 0; i < L7_CELLS; i++) b.push(L7_EMPTY);
    return b;
}

/**
 * Bao nhiêu viên sinh ra ở lượt tiếp theo. `lines` = SỐ LẦN ĂN từ đầu ván.
 *
 * Công thức bê nguyên bản gốc (j9.i.o()). Hệ quả không hiển nhiên nên phải nói rõ:
 * `lines` chỉ nhích khi ĂN ĐƯỢC, nên nhịp khó của game gắn vào TAY NGHỀ chứ không
 * gắn vào thời gian ngồi. Mô phỏng headless 40 ván mỗi kiểu (xem báo cáo mục 4):
 *
 *   người chơi vụng (ăn được thì ăn, còn lại đi bừa)
 *       số lần ăn trung vị 4, cao nhất 18  -> 40/40 ván chưa bao giờ rời mức 3 viên
 *   người chơi giỏi (AI ngắm một nước)
 *       số lần ăn trung vị 121, cao nhất 162 -> 40/40 chạm mức 4 viên,
 *       37/40 chạm mức 5, 21/40 chạm trần 6 viên
 *
 * Tức đây là ĐỘ KHÓ TỰ HIỆU CHỈNH: người mới chơi ở mức 3 viên/lượt suốt đời, còn
 * người giỏi bị bàn cờ ép ngược lại đúng lúc họ bắt đầu thấy dễ. Và nó KHÔNG tạo
 * ngõ cụt sớm: 80/80 ván đều thua vì bàn tự chật (67 lần hết chỗ thả, 13 lần bàn
 * đầy), không ván nào chạm trần 2.000 nước, không ván nào kẹt vì hết nước đi.
 * Giữ nguyên công thức gốc.
 */
function l7SpawnCount(lines) { return l7LevelCfg(l7Level(lines)).spawn; }

/** Một dòng của L7_LEVEL_CFG. Quá bảng thì trả dòng cuối (mức trần). */
function l7LevelCfg(level) {
    var k = level - 1;
    if (k < 0) k = 0;
    if (k >= L7_LEVEL_CFG.length) k = L7_LEVEL_CFG.length - 1;
    return L7_LEVEL_CFG[k];
}

/** Bao nhiêu màu ĐANG được phép sinh ra ở cấp này. Xem L7_LEVEL_CFG. */
function l7NumColors(lines) { return l7LevelCfg(l7Level(lines)).colors; }

/** "Cấp" hiện trên HUD. Bản gốc hiện g()/40; +1 để người chơi thấy LEVEL 1 chứ không phải 0. */
function l7Level(lines) { return Math.floor(lines / L7_SPAWN_STEP) + 1; }

/**
 * Tiến độ tới cấp sau, cho THANH XANH nằm sau chữ "LEVEL n" trên HUD.
 *
 * Hàm này tồn tại vì ảnh mẫu đọc được cả hai đầu của cùng một con số: dòng phụ ghi
 * "37 LINES TO NEXT LEVEL" trong khi thanh xanh mới lấp khoảng 7% bề ngang. 40-37=3
 * và 3/40 = 7,5% — khớp, và khớp luôn với L7_SPAWN_STEP = 40. Tức mốc lên cấp của
 * thanh này đúng là mốc tăng nhịp sinh bóng, không phải một mốc riêng.
 *
 * Trả `left` (số lần ăn còn thiếu) để chỗ vẽ khỏi tự trừ và tự lệch một đơn vị.
 */
function l7LevelProgress(lines) {
    var done = lines % L7_SPAWN_STEP;
    return { done: done, need: L7_SPAWN_STEP, left: L7_SPAWN_STEP - done, frac: done / L7_SPAWN_STEP };
}

/**
 * THƯỞNG THÊM cho hàng dài hơn 4.
 *
 * Bản gốc KHÔNG có khoản này: j9.i.s() chỉ có (combo+1)*n*10, tức ăn 5 viên đúng
 * bằng 5/4 lần ăn 4 viên. Với công sức phải bỏ ra để xếp được hàng 5-6 thì tỉ lệ
 * đó gần như không mời gọi ai — ăn hai hàng 4 vẫn hơn cố một hàng 6.
 *
 * Chỉ số mảng = n - L7_MATCH, nên phần tử [0] (đúng 4 viên, mức CƠ BẢN) bắt buộc
 * là 0. Quá bảng thì cộng đều +100 mỗi viên: hàng 8+ chỉ xảy ra khi hai đường
 * giao nhau, hiếm tới mức không đáng dựng thêm nấc riêng.
 */
var L7_SIZE_BONUS = [0, 30, 80, 160];   // n = 4, 5, 6, 7

function l7SizeBonus(n) {
    var k = n - L7_MATCH;
    if (k <= 0) return 0;
    if (k < L7_SIZE_BONUS.length) return L7_SIZE_BONUS[k];
    return L7_SIZE_BONUS[L7_SIZE_BONUS.length - 1] +
           (k - (L7_SIZE_BONUS.length - 1)) * 100;
}

/**
 * Điểm cộng khi xoá `n` viên ở chuỗi combo `combo` (j9.i.s(), dòng 488).
 *   bản gốc:  diem += (combo + 1) * n * 10
 *   bản này:  diem += (combo + 1) * (n * 10 + thưởng_hàng_dài)
 * combo bắt đầu từ 0, +1 sau MỖI lần ăn, và về 0 ở nước đi nào không ăn được gì.
 *
 * Thưởng nằm TRONG ngoặc, tức nó cũng được combo nhân lên. Cộng ngoài ngoặc thì
 * ở combo 3-4 khoản thưởng chìm mất, và người chơi giỏi — đúng người xếp được
 * hàng dài — lại là người không thấy nó.
 *
 *   n=4 -> 40    n=5 -> 80    n=6 -> 140    n=7 -> 230   (ở combo 0)
 */
function l7Gain(n, combo) { return (combo + 1) * (n * 10 + l7SizeBonus(n)); }

/**
 * Tên hô lên khi ăn hàng `n` viên — chữ bay lên ô điểm lấy chuỗi này.
 * Giữ ngắn: nhãn bay qua nửa màn hình trong 0,7 giây, đọc được 1-2 từ là hết.
 */
function l7ClearName(n) {
    var names = ['LINE', 'NICE', 'GREAT', 'SUPER'];
    var k = n - L7_MATCH;
    if (k < 0) k = 0;
    return (k < names.length) ? names[k] : 'INSANE';
}

/**
 * Mọi ô nằm trong một hàng >= 4 viên cùng màu, gồm cả hai đường chéo.
 *
 * Quét đúng như j9.d.c(): trượt cửa sổ dài 4 theo bốn hướng, cửa sổ nào bốn ô
 * cùng màu (và không rỗng) thì ném cả bốn chỉ số vào một TẬP. Vì là tập nên hàng
 * 5 viên (hai cửa sổ chồng nhau) ra đúng 5 chỉ số, và một viên nằm ở giao của hàng
 * ngang lẫn hàng chéo chỉ được đếm một lần — khớp cách bản gốc tính `n` cho điểm.
 *
 * Trả về mảng chỉ số tăng dần (mảng rỗng nếu không có gì).
 */
function l7FindMatches(b) {
    var hit = {}, out = [];
    for (var d = 0; d < L7_LINES.length; d++) {
        var dx = L7_LINES[d][0], dy = L7_LINES[d][1];
        var xMax = L7_LINES[d][2], yMin = L7_LINES[d][3], yMax = L7_LINES[d][4];
        for (var x = 0; x <= xMax; x++) {
            for (var y = yMin; y <= yMax; y++) {
                var c = b[l7Idx(x, y)];
                if (c === L7_EMPTY) continue;
                var ok = true;
                for (var k = 1; k < L7_MATCH; k++) {
                    if (b[l7Idx(x + dx * k, y + dy * k)] !== c) { ok = false; break; }
                }
                if (!ok) continue;
                for (k = 0; k < L7_MATCH; k++) hit[l7Idx(x + dx * k, y + dy * k)] = 1;
            }
        }
    }
    for (var i = 0; i < L7_CELLS; i++) if (hit[i]) out.push(i);
    return out;
}

/**
 * Những ô TRỐNG mà viên ở `from` bò tới được (4 hướng, chỉ qua ô trống).
 * Trả về mảng bool dài 49. Ô `from` không được đánh dấu — nó đang có bóng.
 */
function l7Reachable(b, from) {
    var seen = [], q = [], i;
    for (i = 0; i < L7_CELLS; i++) seen.push(false);
    q.push(from);
    var head = 0;
    while (head < q.length) {
        var cur = q[head++];
        var cx = l7X(cur), cy = l7Y(cur);
        for (var s = 0; s < L7_STEPS.length; s++) {
            var nx = cx + L7_STEPS[s][0], ny = cy + L7_STEPS[s][1];
            if (nx < 0 || nx >= L7_N || ny < 0 || ny >= L7_N) continue;
            var ni = l7Idx(nx, ny);
            if (seen[ni] || b[ni] !== L7_EMPTY) continue;
            seen[ni] = true;
            q.push(ni);
        }
    }
    return seen;
}

/**
 * Đường đi NGẮN NHẤT từ `from` tới `to` qua các ô trống, gồm cả hai đầu.
 * Trả về null nếu không tới được. Chỉ dùng để chạy hoạt ảnh — luật không cần nó.
 */
function l7Path(b, from, to) {
    if (from === to) return null;
    if (b[to] !== L7_EMPTY) return null;
    var prev = [], i;
    for (i = 0; i < L7_CELLS; i++) prev.push(-2);
    prev[from] = -1;
    var q = [from], head = 0;
    while (head < q.length) {
        var cur = q[head++];
        if (cur === to) break;
        var cx = l7X(cur), cy = l7Y(cur);
        for (var s = 0; s < L7_STEPS.length; s++) {
            var nx = cx + L7_STEPS[s][0], ny = cy + L7_STEPS[s][1];
            if (nx < 0 || nx >= L7_N || ny < 0 || ny >= L7_N) continue;
            var ni = l7Idx(nx, ny);
            if (prev[ni] !== -2 || b[ni] !== L7_EMPTY) continue;
            prev[ni] = cur;
            q.push(ni);
        }
    }
    if (prev[to] === -2) return null;
    var path = [], p = to;
    while (p !== -1) { path.push(p); p = prev[p]; }
    path.reverse();
    return path;
}

function l7EmptyCells(b) {
    var out = [];
    for (var i = 0; i < L7_CELLS; i++) if (b[i] === L7_EMPTY) out.push(i);
    return out;
}
function l7BoardFull(b) {
    for (var i = 0; i < L7_CELLS; i++) if (b[i] === L7_EMPTY) return false;
    return true;
}
function l7BoardEmpty(b) {
    for (var i = 0; i < L7_CELLS; i++) if (b[i] !== L7_EMPTY) return false;
    return true;
}

/**
 * `n` màu ngẫu nhiên đều — bản gốc dùng y7.l.A0 (random element), không trọng số,
 * không "bag".
 *
 * `pool` là SỐ MÀU ĐẦU BẢNG được phép bốc (l7NumColors). Bỏ trống thì lấy cả năm,
 * đúng như bản gốc. Bốc từ đầu bảng chứ không bốc ngẫu nhiên trong năm màu: có
 * vậy thì lên cấp mới là THÊM một màu vào bộ đang quen, chứ không phải đổi cả bộ.
 */
function l7RandColors(n, pool, rnd) {
    rnd = rnd || Math.random;
    var m = (pool > 0 && pool < L7_NCOLORS) ? pool : L7_NCOLORS;
    var out = [];
    for (var i = 0; i < n; i++) out.push(Math.floor(rnd() * m) % m);
    return out;
}

/**
 * Thả danh sách màu `colors` vào các ô trống ngẫu nhiên. GHI THẲNG vào `b`.
 *
 * Trả về mảng {i, c} đã đặt, hoặc mảng RỖNG nếu không đủ chỗ.
 *
 * "Không đủ chỗ" ở đây là điều kiện của bản gốc và nó khắt khe hơn vẻ ngoài:
 * j9.d.g() (dòng 242) kiểm `soOTrong >= soVienCanDat` rồi mới đặt, tức còn 2 ô
 * trống mà phải thả 3 viên là KHÔNG thả viên nào và thua ngay — chứ không phải
 * thả được bao nhiêu hay bấy nhiêu. Giữ nguyên: nó làm ván kết thúc dứt khoát
 * thay vì thoi thóp thêm hai nước vô nghĩa.
 */
function l7Spawn(b, colors, rnd) {
    rnd = rnd || Math.random;
    var free = l7EmptyCells(b);
    if (free.length < colors.length) return [];
    var out = [];
    for (var k = 0; k < colors.length; k++) {
        var pick = Math.floor(rnd() * free.length) % free.length;
        var i = free[pick];
        free.splice(pick, 1);
        b[i] = colors[k];
        out.push({ i: i, c: colors[k] });
    }
    return out;
}

/**
 * ĐẶT CHỖ TRƯỚC cho lứa quân của lượt SAU. KHÔNG ghi gì vào `b`.
 *
 * Trả về mảng {i, c} — mỗi phần tử là "ô này, lượt sau sẽ mọc quân màu kia".
 * Mảng RỖNG nghĩa là bàn không còn đủ chỗ; đó vẫn là điều kiện thua của bản gốc
 * (j9.d.g() dòng 242: đủ chỗ cho CẢ LỨA thì mới thả, thiếu một ô là thua ngay).
 *
 * Vì sao tách khỏi l7Spawn: hàng UP NEXT phải nói được cả MÀU lẫn CHỖ ngay từ
 * lượt này, mà l7Spawn thì bốc chỗ đúng lúc thả. Bốc trước rồi mới vẽ dấu báo là
 * cách duy nhất để dấu báo không nói dối.
 */
function l7PlanSpawn(b, colors, rnd) {
    rnd = rnd || Math.random;
    var free = l7EmptyCells(b);
    if (free.length < colors.length) return [];
    var out = [];
    for (var k = 0; k < colors.length; k++) {
        var pick = Math.floor(rnd() * free.length) % free.length;
        out.push({ i: free[pick], c: colors[k] });
        free.splice(pick, 1);
    }
    return out;
}

/**
 * Thả lứa đã đặt chỗ xuống bàn. GHI THẲNG vào `b`. Trả mảng {i, c} đã đặt thật,
 * hoặc mảng RỖNG nếu không đủ chỗ (thua).
 *
 * ══ VÌ SAO PHẢI BỐC LẠI MỘT SỐ Ô ══
 *
 * Kế hoạch lập từ lượt trước, mà giữa hai lượt người chơi vừa ĐI MỘT NƯỚC — quân
 * của họ có thể dừng đúng vào ô đã đặt chỗ. Ô đó không dùng được nữa, phải bốc
 * chỗ khác cho riêng nó. MÀU thì giữ nguyên, vì màu mới là thứ hàng UP NEXT hứa;
 * chỗ chỉ là lời hứa phụ, và người chơi tự phá bằng chính nước đi của mình.
 *
 * Các ô còn trống thì GIỮ NGUYÊN, không xáo lại cả lứa — xáo lại thì dấu báo
 * thành vô nghĩa ngay cả khi người chơi không đụng tới ô nào.
 */
function l7ApplyPlan(b, plan, rnd) {
    rnd = rnd || Math.random;
    var keep = [], move = [], k, idx;
    for (k = 0; k < plan.length; k++) {
        if (b[plan[k].i] === L7_EMPTY) keep.push(plan[k]);
        else                           move.push(plan[k]);
    }

    // Chỗ trống còn lại SAU khi đã trừ các ô giữ nguyên — không trừ thì hai quân
    // có thể rơi trùng một ô và lứa thả ra thiếu quân.
    var free = l7EmptyCells(b);
    for (k = 0; k < keep.length; k++) {
        idx = free.indexOf(keep[k].i);
        if (idx >= 0) free.splice(idx, 1);
    }
    if (free.length < move.length) return [];   // đúng luật "thiếu một ô là thua"

    var out = keep.slice(0);
    for (k = 0; k < move.length; k++) {
        var p = Math.floor(rnd() * free.length) % free.length;
        out.push({ i: free[p], c: move[k].c });
        free.splice(p, 1);
    }
    for (k = 0; k < out.length; k++) b[out[k].i] = out[k].c;
    return out;
}

/** Màu của lứa đã đặt chỗ, theo đúng thứ tự — hàng UP NEXT vẽ từ mảng này. */
function l7PlanColors(plan) {
    var out = [];
    for (var k = 0; k < plan.length; k++) out.push(plan[k].c);
    return out;
}

/** Xoá một loạt ô (dùng sau l7FindMatches, và cho booster REMOVE). */
function l7Clear(b, list) {
    for (var k = 0; k < list.length; k++) b[list[k]] = L7_EMPTY;
}

/** Bản sao bàn cờ — dùng cho undo và cho AI mô phỏng. */
function l7Copy(b) { return b.slice(0); }

// ════════════════════════════════════════════════════════════════════
// BỐ CỤC
// ════════════════════════════════════════════════════════════════════
//
// Bề ngang GHIM 500 (setDesignResolutionSize(500, 800, FIXED_WIDTH)); chiều cao
// đọc lúc chạy và dao động 667 (4:3) -> 889 (16:9) -> 1111 (20:9). Đừng ai viết
// số 800 vào file này — đó đúng là lỗi đã giết Brick Quest một lần.
//
// ĐÃ ĐO LẠI TỪ ẢNH CHỤP MÁY THẬT (IMG_0138 / IMG_0140, xoay 90 độ về chiều dọc
// rồi dựng lại ở 900x1200 mới đo được). Bố cục cũ xếp từ ĐÁY LÊN với một khối HUD
// mỏng 92 px trên đỉnh; ảnh thật thì ngược hẳn — khối chỉ số chiếm TRỌN 42% trên
// của màn hình, bàn cờ nằm nửa dưới và TRÀN SÁT hai mép màn hình.
//
// Cột nội dung xếp từ ĐỈNH XUỐNG, đúng thứ tự đọc trong ảnh:
//
//   ├ lề trên
//   ├ dải LEVEL      : thanh xanh lá nằm SAU chữ "LEVEL n", rộng theo tiến độ
//   ├ dòng phụ       : "37 LINES TO NEXT LEVEL"
//   ├ khối hai cột   : trái SCORE/COMBO, phải UP NEXT + lưới xem trước 3x2
//   ├ khe
//   ├ bàn cờ 7x7     : vuông, tràn bề ngang
//   ├ khe
//   ├ hàng booster
//   └ lề dưới
//
// LƯỚI XEM TRƯỚC KHÔNG CÒN LÀ MỘT HÀNG RIÊNG. Trong ảnh nó là một lưới 3 cột x 2
// hàng nằm ngay bên phải cột SCORE/COMBO, cùng bước ô với bàn cờ, dán sát mép phải.
// 3x2 = 6 = đúng L7_SPAWN_MAX, và ảnh chụp ở LEVEL 1 có đúng 3 ô đầy + 3 ô rỗng =
// đúng L7_SPAWN_BASE. Nên sáu ô đó là sáu CHỖ cố định, số ô tô màu chính là
// l7SpawnCount(lines). Bỏ L7_PREV_H đi cùng lý do.

var L7_PAD_X    = 0;    // ảnh cho thấy bàn cờ tràn sát mép; giữ hằng để ai cần thì nới
/**
 * Hàng bốn nút vật phẩm. Đã nới 52 -> 62 khi mỗi nút mọc thêm một ICON: 52 chỉ đủ
 * cho hai dòng chữ (tên + giá), nhét icon vào là ba tầng chồng lên nhau. 62 vẫn
 * ăn của bàn cờ đúng 10 đơn vị, mà bàn cờ trên máy 16:9 đang bị BỀ NGANG chặn
 * (cell = W/7) chứ không bị chiều cao chặn — tức trên đa số máy nó không mất gì.
 */
var L7_BOOST_H  = 62;
var L7_GAP      = 16;   // khe cơ bản giữa hai khối
var L7_EDGE     = 12;   // lề trên/dưới nhỏ nhất

/**
 * Chiều cao phần HUD nằm TRÊN lưới xem trước — dải LEVEL, dòng phụ, và hàng nhãn
 * SCORE/UP NEXT. Cộng thêm 2 * cell nữa mới ra trọn khối HUD.
 *
 * Vì sao tách làm hai phần thay vì một hằng số duy nhất: chiều cao khối HUD phụ
 * thuộc `cell` (lưới xem trước cao 2 ô), mà `cell` lại phụ thuộc chiều cao còn lại
 * sau khi trừ HUD — vòng luẩn quẩn. Tách ra thì giải được thẳng bằng một phương
 * trình: chiều cao chia cho 9 ô (7 bàn cờ + 2 xem trước), xem l7Layout.
 *
 * 100 = 30 (dải LEVEL) + 22 (dòng phụ) + 32 (khe) + 16 (nửa chiều cao hàng nhãn).
 */
var L7_HUD_TOP_H = 100;

/**
 * Phần dư chiều cao được phép bơm vào các khe, tối đa bấy nhiêu.
 *
 * Máy 20:9 dư gần 300 px so với khung tối thiểu. Đổ hết vào khe thì các khối trôi
 * xa nhau tới mức không còn đọc ra là một màn hình. Cắt ở 120: khe giãn vừa đủ
 * thoáng, phần còn lại dồn xuống LỀ DƯỚI chứ không chia đôi — vì khối HUD phải
 * bám đỉnh màn hình đúng như ảnh, không được trôi xuống giữa.
 */
var L7_GROW_CAP = 120;

/**
 * Tính mọi mốc toạ độ từ (W, H) thật của máy. Hàm THUẦN — kiểm được bằng node.
 *
 * Toạ độ cocos gốc dưới-trái, y hướng LÊN. Các mốc `*Y` là mép DƯỚI của khối,
 * riêng `hudTop` là mép TRÊN (vì khối HUD neo theo đỉnh màn hình).
 */
function l7Layout(W, H) {
    var cellW = (W - 2 * L7_PAD_X) / L7_N;

    // Mọi thứ KHÔNG phải ô vuông, ở mức tối thiểu. Bàn cờ góp 7 ô chiều cao, lưới
    // xem trước góp 2 ô nữa — nên mẫu số dưới đây là 9 chứ không phải 7.
    var chrome = L7_EDGE + L7_HUD_TOP_H + 2 * L7_GAP + L7_BOOST_H + L7_EDGE;
    var cellH  = (H - chrome) / (L7_N + 2);
    var cell   = cellW < cellH ? cellW : cellH;
    if (cell < 1) cell = 1;                 // màn hình quái dị: vẫn trả số dùng được

    var grid  = cell * L7_N;
    var extra = H - chrome - cell * (L7_N + 2);
    if (extra < 0) extra = 0;

    var grow = extra < L7_GROW_CAP ? extra : L7_GROW_CAP;

    // Khe dưới HUD ăn phần lớn: đó là chỗ mắt nghỉ giữa số điểm và bàn cờ.
    //
    // Phần dư không dùng tới (extra - grow) dồn vào KHE TRÊN hàng booster chứ không
    // rơi xuống lề dưới. Lý do: hàng booster phải DÍNH ĐÁY thì dải nền của nó mới
    // đọc ra là một thanh chân trang — đúng thanh điều hướng ở sảnh. Đổ xuống lề
    // dưới thì thanh treo lơ lửng cách đáy cả trăm đơn vị, dưới nó là một vệt nền
    // trống không thuộc về đâu cả. Bàn cờ KHÔNG xê dịch vì gridY = boostY + BOOST_H
    // + gGrid: boostY giảm bao nhiêu thì gGrid tăng đúng bấy nhiêu.
    var gHud   = L7_GAP + grow * 0.62;
    var gGrid  = L7_GAP + grow * 0.38 + (extra - grow);
    var edgeB  = L7_EDGE;

    var boostY = edgeB;
    var gridY  = boostY + L7_BOOST_H + gGrid;
    var hudTop = H - L7_EDGE;

    // ── Mốc dọc trong khối HUD, đo theo tỉ lệ đọc được từ ảnh ──
    var lvlY  = hudTop - 30;       // mép DƯỚI dải LEVEL (dải cao 30)
    var subY  = lvlY - 22;         // mép DƯỚI dòng "n LINES TO NEXT LEVEL"
    var labA  = subY - 32;         // TÂM hàng nhãn "SCORE" / "UP NEXT"

    // Lưới xem trước: 3 cột x 2 hàng, cùng bước ô với bàn cờ, dán sát mép phải.
    var pvTop = labA - 16;
    var pvMid = pvTop - cell;
    var pvBot = pvTop - 2 * cell;

    // Cỡ chữ co theo ô để máy 4:3 (ô nhỏ hơn 30%) không bị chữ tràn ra khỏi khối.
    var fBig = cell * 0.48; if (fBig > 34) fBig = 34; if (fBig < 20) fBig = 20;
    var fLab = cell * 0.21; if (fLab > 16) fLab = 16; if (fLab < 10) fLab = 10;
    var fLvl = cell * 0.34; if (fLvl > 25) fLvl = 25; if (fLvl < 15) fLvl = 15;

    // Cột trái neo theo lưới xem trước bên phải: số điểm nằm giữa hàng ô thứ nhất,
    // nhãn COMBO nằm ngang đường chia hai hàng ô. Nhờ vậy hai cột luôn đọc ra là
    // MỘT khối, kể cả khi ô co lại trên máy 4:3.
    var valA = labA - 8 - fBig / 2;
    var labB = pvMid - 4;
    var valB = labB - 8 - fBig / 2;

    // Đổi dp của bản gốc sang đơn vị thiết kế. Xem L7_REF_BOARD_DP để biết vì sao
    // mẫu số là ước lượng chứ không đọc được từ dex.
    var dp = grid / L7_REF_BOARD_DP;

    return {
        W: W, H: H,
        cell: cell,
        grid: grid,
        gridX: (W - grid) / 2,
        gridY: gridY,
        boostY: boostY,

        // ── mốc khối HUD ──
        hudTop: hudTop,
        hudBot: pvBot,
        lvlY: lvlY,
        subY: subY,
        labA: labA, valA: valA,
        labB: labB, valB: valB,
        pvTop: pvTop, pvBot: pvBot,
        pvX: W - 3 * cell,     // mép trái lưới xem trước (dán sát mép phải màn hình)
        padX: 16,              // lề chữ trong khối HUD

        fBig: fBig, fLab: fLab, fLvl: fLvl,

        // ── số đo lấy từ bản gốc ──
        dp: dp,
        gap: L7_GAP_DP * dp,        // 2.dp — nay chỉ còn dùng cho khoảng thở của nút
        radius: L7_RADIUS_DP * dp,
        xmark: L7_XMARK_DP * dp,
        cursor: L7_CURSOR_DP * dp,

        /**
         * Bề dày nét kẻ ô. Ảnh cho thấy nét mảnh gần một pixel vật lý; ở tỉ lệ 1.8
         * của máy 900x1600 thì 1 đơn vị thiết kế ra ~1,8 px — đủ mảnh mà không biến
         * mất vì làm tròn. Không lấy từ dp gốc: bản gốc KHÔNG có nét kẻ ô nào (nó
         * tách ô bằng khe 2.dp), nét kẻ là thứ chỉ bản trong ảnh mới có.
         */
        line: 1
    };
}

/** Tâm ô (x, y) trên màn hình, theo bố cục `L`. */
function l7CellCX(L, x) { return L.gridX + (x + 0.5) * L.cell; }
function l7CellCY(L, y) { return L.gridY + (L7_N - 0.5 - y) * L.cell; }

/** Ô nào đang nằm dưới điểm chạm — trả null nếu chạm ra ngoài lưới. */
function l7CellAt(L, px, py) {
    var gx = Math.floor((px - L.gridX) / L.cell);
    var gy = Math.floor((L.gridY + L.grid - py) / L.cell);
    if (gx < 0 || gx >= L7_N || gy < 0 || gy >= L7_N) return null;
    return { x: gx, y: gy, i: l7Idx(gx, gy) };
}

// ════════════════════════════════════════════════════════════════════
// KINH TẾ COIN
// ════════════════════════════════════════════════════════════════════
//
// Bản gốc kiếm tiền bằng đúng MỘT sản phẩm "remove_ads" và không có economy nào
// hết (App.java). Ở repo này ba game casual cloud đều có sảnh + ví coin + điểm
// danh, nên game này theo cùng khuôn.
//
// Bài toán riêng của game này: ĐIỂM GIÃN QUÁ RỘNG. Mô phỏng 40 ván mỗi kiểu cho
// điểm trung vị 160 (người vụng) so với 6.170 (người giỏi) — chênh 39 lần. Brick
// Quest không có chuyện đó vì điểm ở đó gần như tuyến tính theo số lượt sống. Ở
// đây điểm là (combo+1) * n * 10 nên nó tăng theo BÌNH PHƯƠNG tay nghề: giỏi hơn
// gấp đôi thì điểm gấp bốn.
//
// Nếu quy đổi tuyến tính (score/25 như bản nháp đầu) thì ví của hai người chơi
// lệch nhau 36 lần, và mọi cái giá đặt ra sẽ hoặc là vô nghĩa với người này hoặc
// là bất khả với người kia. Nên dùng CĂN BẬC HAI — nó bóp đúng cái bình phương
// mà công thức điểm tạo ra, kéo chênh lệch từ 39 lần xuống còn 6 lần:
//
//   người vụng:  tứ phân vị điểm    80 / 160 / 420   -> coin  9 / 13 / 20
//   người giỏi:  tứ phân vị điểm 5.030 / 6.170 / 7.000 -> coin 71 / 79 / 84
//   ván tệ nhất 0 điểm -> 5 coin (sàn);  ván đỉnh 8.860 điểm -> 94 coin
//
// Trung vị của người chơi giỏi (79) đặt sát trung vị Brick Quest (63 coin/ván) là
// cố ý: người chơi nhảy qua lại giữa các game casual không được thấy game này
// keo hơn hay in tiền hơn game kia.
var L7_COIN_BEST_BONUS = 30;   // giống hệt Brick Quest, không có lý do để khác

// Sàn 5 coin: ván 0 điểm vẫn phải có cái bỏ túi. Trả về đúng 0 coin sau khi người
// chơi vừa thua là cú đá bồi, và nó xảy ra thật — 40 ván người vụng có ván 0 điểm.
var L7_COIN_FLOOR = 5;

function l7RunCoins(score, isBest) {
    var c = Math.round(Math.sqrt(score));
    if (c < L7_COIN_FLOOR) c = L7_COIN_FLOOR;
    return c + (isBest ? L7_COIN_BEST_BONUS : 0);
}

/**
 * Coin trả NGAY trong ván, mỗi lần ăn hàng.
 *
 * Vì sao game này KHÔNG trừ ngược vào tiền cuối ván như Block Blast và Stack: ở
 * hai game kia tiền cuối ván to hơn hẳn tiền trả trước nên trừ đi vẫn còn dư. Ở
 * đây l7RunCoins là CĂN của điểm — ván 400 điểm chỉ ra 20 coin. Trả trước dù chỉ
 * 1 coin mỗi hàng cũng đủ nuốt sạch tiền cuối ván, thua xong nhìn bảng kết quả
 * thấy +0. Nên đây là TĂNG THU NHẬP có chủ ý, không phải trả sớm.
 *
 * Lý do phải tăng: booster rẻ nhất 15 coin, undo 45, mà cả ván người chơi thường
 * chỉ kiếm được 20. Item nằm đó làm cảnh vì không bao giờ đủ tiền bấm thử. Ba
 * nguồn cộng dồn dưới đây cho người vụng khoảng 8-12 coin/ván (một ván đủ mua 1
 * recolor) và người giỏi khoảng 90-120 coin/ván.
 *
 * Hệ quả phải nói rõ chứ không giấu: skin đến nhanh hơn khoảng gấp đôi (linen 45
 * / mint 160 / slate 380). Chấp nhận, vì cái giá của việc giữ nguyên là bộ item
 * không ai tiêu được.
 *
 * @param tiles số quân của cú ăn (>= L7_MATCH = 4)
 * @param combo giá trị combo TRƯỚC khi tăng — 0 là cú mở chuỗi
 */
var L7_COIN_LINE  = 1;   // mỗi cú ăn, kể cả hàng 4 quân bé nhất
var L7_COIN_LONG  = 1;   // cộng thêm cho hàng >= 6 quân (GREAT trở lên)
var L7_COIN_CHAIN = 2;   // cộng thêm khi cú ăn này nối chuỗi (combo >= 1)

function l7LiveCoins(tiles, combo) {
    var c = L7_COIN_LINE;
    if (tiles >= L7_MATCH + 2) c += L7_COIN_LONG;
    if (combo >= 1) c += L7_COIN_CHAIN;
    return c;
}

/**
 * Ba booster tiêu coin, mua NGAY TRONG VÁN.
 *
 * Vì sao mua trong ván chứ không mua sẵn ở sảnh: cả ba đều là nước cứu một thế cờ
 * cụ thể. Mua trước thì người chơi không biết mình sẽ cần cái nào, và số lượt tồn
 * kho thành một hàng số vô nghĩa trên HUD.
 *
 * Giá là một thang đều +15, quy chiếu theo thu nhập một ván trung vị của người
 * chơi giỏi (79 coin) và của người chơi vụng (13 coin):
 *
 *   RECOLOR 15  — đổi màu một viên bất kỳ. Rẻ nhất vì nó chỉ SỬA, không dọn: bàn
 *                 vẫn đúng ngần ấy viên, thế cờ chật vẫn chật. 15 coin cũng là mức
 *                 người chơi vụng gom được sau đúng một ván -> ai cũng chạm tới
 *                 được ít nhất một booster, sảnh không bao giờ toàn ô xám.
 *   PHASE   25  — cho một viên ĐI XUYÊN qua các viên khác tới bất kỳ ô trống nào,
 *                 bỏ qua luật tìm đường. Đắt hơn RECOLOR vì nó gỡ đúng cái nút thắt
 *                 hay giết ván nhất sau "hết chỗ": viên cuối cùng của một hàng bốn
 *                 nằm ngay cạnh đích mà bị vây kín, không đường nào bò tới. Rẻ hơn
 *                 REMOVE vì nó KHÔNG nới bàn cờ — số viên trên bàn giữ nguyên, chỉ
 *                 đổi chỗ; nếu nước đó không ăn được hàng thì bàn còn chật y như cũ.
 *   REMOVE  30  — xoá hẳn một viên, không tính điểm. Mạnh hơn hẳn vì nó NỚI bàn
 *                 cờ, mà bàn chật mới là thứ giết người chơi (mô phỏng: 67/80 ván
 *                 chết vì hết chỗ thả). Gấp đôi RECOLOR để không ai bấm theo phản xạ.
 *   UNDO    45  — lùi trọn một nước, hoàn cả bàn cờ lẫn hàng xem trước lẫn điểm.
 *                 Booster mạnh nhất, và cũng là thứ bản gốc PHÁT KHÔNG (1 lượt đầu
 *                 ván, +1 mỗi 40 lần ăn — mô phỏng cho trung vị 4 lượt free/ván ở
 *                 người giỏi, 1 lượt ở người vụng). Giữ nguyên phần phát không;
 *                 coin chỉ mua THÊM khi đã tiêu hết.
 *
 * Tổng bốn cái là 115 > 79 = thu nhập ván trung vị, nên không ván nào tự nuôi nổi
 * cả bốn lượt. Đó là điểm chốt: luôn phải chọn.
 *
 * Không có booster nào cộng điểm hay cộng combo trực tiếp: thứ đem ra so là điểm,
 * bán điểm bằng coin là hỏng cả cái để so.
 *
 * Thứ tự trong mảng là thứ tự nút trên thanh dưới bàn cờ, xếp theo giá tăng dần để
 * mắt quét từ trái sang là từ rẻ tới đắt. Bốn nút vẫn vừa thanh 500 đơn vị thiết kế
 * (còn ~98 đơn vị mỗi nút sau khi trừ nút back và khe hở) — thêm cái thứ năm là phải
 * đổi cách bố trí, không nhét thêm được nữa.
 */
/**
 * `tip` là hai dòng bật ra khi NHẤN GIỮ nút, nhả tay thì tắt.
 *
 * Để ở đây chứ không ở lớp vẽ vì trang HOW TO PLAY trong sảnh cũng đang mô tả
 * đúng bốn vật phẩm này — hai chỗ chép tay hai bản mô tả là kiểu lệch nhau sau
 * vài lần sửa mà không ai kịp thấy.
 *
 * Hai dòng, mỗi dòng dưới ~34 ký tự: hộp tooltip rộng tối đa gần hết bề ngang
 * 500 đơn vị thiết kế, dài hơn là phải thu chữ và chữ thu thì mờ.
 */
var L7_BOOSTERS = [
    { id: 'recolor', name: 'RECOLOR', cost: 15,
      tip: ['Tap a tile, then tap a tile of',
            'the colour you want it to become.'] },
    { id: 'phase',   name: 'PHASE',   cost: 25,
      tip: ['Send one tile straight through',
            'everything, into any empty cell.'] },
    { id: 'remove',  name: 'REMOVE',  cost: 30,
      tip: ['Delete one tile. No points,',
            'but the board breathes again.'] },
    { id: 'undo',    name: 'UNDO',    cost: 45,
      tip: ['Take back your last move.',
            'Free uses first, then coins.'] }
];

function l7BoosterDef(id) {
    for (var i = 0; i < L7_BOOSTERS.length; i++) {
        if (L7_BOOSTERS[i].id === id) return L7_BOOSTERS[i];
    }
    return null;
}

/**
 * Bảng màu cho popup dùng chung (Popups.js: CONTINUE? và LEAVE GAME?).
 *
 * Popup đó mặc định mang tông neon tối của Galaxy Wing — game đầu tiên gọi tới nó.
 * Trên 7x7, vốn là mặt phẳng gần trắng theo lối Metro, nó bật ra như popup của một
 * app khác (đã thấy trên máy). Hàm này dịch skin đang chọn sang các khoá mà
 * Popups.js hiểu; cả sảnh lẫn bàn chơi đều gọi để hai chỗ không lệch nhau.
 *
 * Nút WATCH lấy XANH LÁ chứ không lấy đỏ như START NEW GAME: đỏ ở game này đang là
 * màu của hành động chính ở sảnh, còn ở popup thoát đỏ lại là "đi luôn" — hai nghĩa
 * chọi nhau thì nhường đỏ cho cái mất mát.
 *
 * Viền hộp GIỮ LẠI (2 đơn vị th.line) dù mọi khối khác trong game đều không viền:
 * skin SLATE có nền hộp #101010 nằm trên chính nền game #101010, bỏ viền thì hộp
 * không còn mép, chữ nổi lơ lửng giữa màn. Viền NÚT thì bỏ hẳn (btnBorderW 0).
 */
function l7PopupTheme(th) {
    return {
        // Màn mờ luôn ĐEN, không lấy theo th.ink: trên SLATE thì ink là gần trắng,
        // phủ trắng lên bàn cờ tối là làm loá chứ không làm chìm.
        scrim:      [0, 0, 0, 160],
        panel:      th.bg,
        border:     th.line,
        borderW:    2,
        btnBorderW: 0,
        title:      th.ink,
        sub:        th.hud,
        yes:        L7_TILE[2],
        yesInk:     [255, 255, 255],
        no:         th.line,
        noInk:      th.ink,
        noIcon:     th.hud,
        danger:     L7_TILE[0],
        dangerInk:  [255, 255, 255],
        neutral:    th.line,
        neutralInk: th.ink
    };
}
