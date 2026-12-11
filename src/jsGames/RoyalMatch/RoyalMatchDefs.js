/**
 * RoyalMatchDefs.js — luật, số liệu và bảng tra của Royal Match.
 *
 * File này KHÔNG ĐƯỢC đụng tới `cc`: RoyalMatchBoard.js (mô hình bàn cờ) nạp nó
 * để chạy kiểm thử headless bằng node, mà node thì không có `cc`. Mọi thứ dính
 * tới hiển thị nằm ở RoyalMatchAssets.js / RoyalMatchGameLayer.js.
 *
 * NĂM MÀU CHỨ KHÔNG PHẢI SÁU
 * ---------------------------
 * Enum của bản gốc có 6 màu (Blue/Green/Red/Yellow/Pink/Orange) nhưng trong cả
 * gói art KHÔNG có sprite nào cho Orange, và quét 200 màn thì TiledId 6 (Orange)
 * không xuất hiện một lần nào. Nên đây là game 5 màu, đúng như bản gốc chạy
 * thật, chứ không phải cắt bớt cho dễ.
 *
 * TRỤC Y NGƯỢC VỚI THÓI QUEN ĐỌC
 * -------------------------------
 * y = 0 là hàng DƯỚI CÙNG (đúng như file màn chơi gốc và đúng như trục y của
 * cocos). Ô tại (x, y) nằm ở items[y * w + x]. Đã có game trong repo hỏng vì
 * trộn hai quy ước; ở đây chỉ có MỘT.
 */

// ── TiledId: giá trị nằm trong lưới của file màn chơi ────────────────────────
// Lấy nguyên từ enum của bản gốc (ENUMS.txt, 429 giá trị) — chỉ giữ 66 giá trị
// thực sự xuất hiện trong màn 1-200. Đừng đánh số lại: dữ liệu màn chơi trong
// RoyalMatchLevels*.js là số HEX của chính enum này.
var RM_T = {
    NONE: 0,                                        // ô rỗng, sinh màu ngẫu nhiên
    BLUE: 1, GREEN: 2, RED: 3, YELLOW: 4, PINK: 5,
    PROPELLER: 10, FILL: 11, EMPTY: 13,
    SET1: 14, SET2: 15, SET3: 16,
    ROCKET_V: 20,
    BOX1: 21, BOX2: 22, BOX3: 23, BOX4: 24,
    VASE: 25, EGG: 26,
    OWL1: 27, OWL2: 28, OWL3: 29,
    ROCKET_H: 30,
    GRASS1: 31, GRASS2: 32, HONEY: 33,
    MAILBOX: 34, BIRD: 35,
    LOG_LEFT: 36, LOG_UP: 37, LOG_DOWN: 38, LOG_RIGHT: 39,
    TNT: 40,
    CUPBOARD_TL: 41, CUPBOARD_TR: 42, POTION_TL: 43, POTION_TR: 44,
    BUSH_TL: 45, BUSH_TR: 46, SAFE_TL: 47, SAFE_TR: 48,
    LOG_BASE: 49, LIGHTBALL: 50,
    CUPBOARD_BL: 51, CUPBOARD_BR: 52, POTION_BL: 53, POTION_BR: 54,
    BUSH_BL: 55, BUSH_BR: 56, SAFE_BL: 57, SAFE_BR: 58,
    PIGGY: 59, COIN: 60,
    MATCH1: 211, MATCH2: 212
};

// Bình thuốc CÓ MÀU: 61..80 xếp theo khối 4 (TL,TR,BL,BR) cho từng màu.
// Bản gốc đánh số rời rạc (61/62 ở đầu, 71/72 ở giữa) nên không thể tính bằng
// công thức — phải tra bảng, và đây là bảng đó.
var RM_COLOR_POTION = {
    61: 1, 62: 1, 71: 1, 72: 1,   // xanh dương
    63: 2, 64: 2, 73: 2, 74: 2,   // xanh lá
    65: 3, 66: 3, 75: 3, 76: 3,   // đỏ
    67: 4, 68: 4, 77: 4, 78: 4,   // vàng
    69: 5, 70: 5, 79: 5, 80: 5    // hồng
};

// Thùng CÓ MÀU (ColorBox). Bản gốc đặt tên TiledId là <Màu>Box1/2/3 và ctor của
// ColorBoxItemModel nhận thẳng `layerCount` — tức CON SỐ TRONG TÊN CHÍNH LÀ SỐ
// VÁN GỖ, không phải "mức hư hỏng còn lại".
//
//   81-85 = BlueBox1..PinkBox1 -> 1 ván -> ăn cùng màu MỘT lần là vỡ
//   91-95 = ...Box2            -> 2 ván
//  101-105 = ...Box3           -> 3 ván
//
// Trước đây ở đây đọc ngược (coi Box1 là "còn nguyên 3 ván"), làm mọi thùng đắt
// gấp ba. Cả 200 màn chỉ dùng nhóm 81-85, nên riêng cái đọc ngược đó đã thổi
// phồng chi phí của 17 màn có thùng — xem #424.
function rmColorBoxOf(tid) {
    if (tid >= 81 && tid <= 85) return { color: tid - 80, layers: 1 };
    if (tid >= 91 && tid <= 95) return { color: tid - 90, layers: 2 };
    if (tid >= 101 && tid <= 105) return { color: tid - 100, layers: 3 };
    return null;
}

// ── GoalType: giá trị nằm trong danh sách mục tiêu của màn ───────────────────
// KHÁC HẲN TiledId. Đây là ba enum khác nhau trong bản gốc (TiledId 429 giá trị,
// ItemType 113, GoalType 105) và trộn chúng là nguồn lỗi số một khi đọc file màn.
var RM_G = {
    BOX: 11, VASE: 12, GRASS: 13, HONEY: 14, CUPBOARD: 15, EGG: 16,
    OWL: 17, MAIL: 18, POTION: 19, SAFE: 20, COIN: 21, BUSH: 22,
    BIRD: 23, COLORBOX: 25, CRUSHER: 26, PIGGY: 27
};
// CRUSHER (26) đếm CÂY GỖ xẻ xong, không đếm ô gỗ và cũng không đếm bệ máy —
// bệ máy bất tử, nó chỉ là cái miệng ăn. Tên giữ nguyên cho khớp enum bản gốc.
// Một cây = cụm ô gỗ liền nhau chạy ra từ một bệ; xem `beam` trong _load().

/**
 * ══ MỘT CÁI TỦ = MƯỜI CÁI BÁT, CHIA THEO NHÁT ══ (#500)
 *
 * "Tủ bát 4 ô chứa 10 bát nhưng ko thể hiện đc chứa 10 bát... khi phá hết bát,
 * trạng thái cuối của tủ là trống nhưng phải phá tủ trống mới đc ghi nhận 10
 * bát, hơi khó hiểu."
 *
 * Cũ: tủ máu 3, cả 10 bát chỉ cộng vào mục tiêu ở nhát THỨ BA. Nên hai nhát đầu
 * bảng mục tiêu đứng im, rồi nhát cuối nhảy một phát 10 — và nhát cuối lại đánh
 * vào cái tủ ĐÃ RỖNG, tức đang đập một thứ không còn bát nào trong đó.
 *
 * Mới: mỗi phần tử là số bát VỠ Ở NHÁT ĐÓ, xếp theo thứ tự nhát 1, 2, 3.
 *   nhát 1 -> 0  : cánh tủ bật ra, chưa chạm tới bát. Đây là lúc lộ ra "trong
 *                  này có 10 cái bát", nên nó phải cộng 0 — cộng ở đây thì
 *                  người chơi thấy số tụt trước khi thấy bát vỡ.
 *   nhát 2 -> 5  : vỡ nửa số bát, kệ còn một chồng.
 *   nhát 3 -> 5  : vỡ nốt VÀ tan luôn cái tủ. Không còn bước "tủ rỗng" nào phải
 *                  đánh thêm — đó chính là chỗ anh kêu khó hiểu.
 *
 * Tổng vẫn đúng 10, nên mục tiêu 200 màn không lệch một số nào (màn 46 và 192
 * đòi 40 với 4 cái tủ — xem chú thích `worth` bên RoyalMatchBoard.js).
 *
 * Sửa bảng này thì PHẢI sửa `hp` của tủ bên OB cho bằng số phần tử.
 */
var RM_CUPBOARD_BOWLS = [0, 5, 5];

/**
 * Còn mấy cái bát trong tủ khi tủ đang có `hp` máu.
 *
 * Số nhát đã ăn = maxHp - hp, nên các nhát CHƯA ăn là phần đuôi của bảng từ chỗ
 * đó trở đi. Cộng dồn phần đuôi ra số bát còn lại: hp 3 -> 10, hp 2 -> 10,
 * hp 1 -> 5. (hp 3 và hp 2 bằng nhau là đúng: nhát mở cánh không vỡ cái nào.)
 */
function rmBowlsLeft(hp, maxHp) {
    var mx = maxHp || RM_CUPBOARD_BOWLS.length;
    var n = 0;
    for (var i = mx - (hp || 0); i < RM_CUPBOARD_BOWLS.length; i++) {
        n += RM_CUPBOARD_BOWLS[i] || 0;
    }
    return n;
}

/**
 * Nhãn + tên ảnh icon cho từng mục tiêu.
 *
 * Bốn mục tiêu có icon RIÊNG trong bản gốc (tủ/bình thuốc/két/thùng màu) vì hình
 * trên lưới của chúng là 2x2, nhét nguyên vào ô mục tiêu bé tí thì không đọc ra
 * cái gì. Số còn lại dùng lại đúng ảnh đang nằm trên lưới.
 */
var RM_GOAL_ART = {
    11: 'rm_box_0',        12: 'rm_vase_0',   13: 'rm_grass_light',
    14: 'rm_honey_solo',   15: 'rm_goal_cupboard', 16: 'rm_egg',
    17: 'rm_owl_2',        18: 'rm_mail',     19: 'rm_goal_potion',
    20: 'rm_goal_safe',    21: 'rm_coin',     22: 'rm_bush',
    // 26 = mục tiêu "gỗ". rm_goal_log là khúc gỗ có hai đinh tán (Goalicon của
    // bản gốc); trước đây trỏ nhầm sang rm_crusher — icon của máy NGHIỀN ĐÁ.
    23: 'rm_bird_base',    25: 'rm_goal_colorbox', 26: 'rm_goal_log',
    27: 'rm_piggy'
};

// ── Loại vật thể đặc biệt sinh ra từ hình ăn được ────────────────────────────
// Bảng này đọc từ rodata của bản gốc (PatternType -> SpecialItem). Đừng "tối
// giản" nó thành if/else theo độ dài: hình chữ T và chữ L cùng ra TNT, còn hình
// 4 dọc ra hoả tiễn NGANG chứ không phải dọc (hoả tiễn bay theo phương VUÔNG GÓC
// với hàng vừa ăn — đó là điều dễ làm ngược nhất).
var RM_PATTERN = {
    SIMPLE: 0,        // 3 viên: không sinh gì
    ROCKET_H: 1,      // 4 viên DỌC   -> hoả tiễn NGANG
    ROCKET_V: 2,      // 4 viên NGANG -> hoả tiễn DỌC
    TNT_T: 3,         // hình chữ T
    TNT_L: 4,         // hình chữ L
    PROPELLER: 5,     // hình vuông 2x2
    LIGHTBALL: 6      // 5 viên thẳng hàng
};

/**
 * ══ BÁN KÍNH NỔ CỦA TNT — ĐỪNG HẠ XUỐNG 1 ══
 *
 * Số ô kể từ tâm, đo kiểu Chebyshev (ô vuông): 1 -> 3x3, 2 -> 5x5, 4 -> 9x9.
 * Combo TNT+TNT đẩy MỘT quả lên 4 rồi tắt quả kia — bản gốc làm đúng thế, một
 * vụ nổ to chứ không phải hai vụ. Con số 4 đọc thẳng ra từ mã đã dịch ngược;
 * riêng số 2 thì DESIGN-DOC mục 14 ghi là "phải tự quyết", nên đã có lúc nghi
 * nó sai và định hạ về 1. Kết luận sau khi soi lại: GIỮ 2.
 *
 * Chuyện dẫn tới nghi ngờ: màn 200 thắng trong đúng MỘT nước, thừa 19 nước.
 * Bàn 8x11, 52 xu, 20 quả TNT rải trên lưới chéo cách nhau đúng 2 ô, mục tiêu
 * "ăn hết xu". Ở R=2 một cú chạm nổ dây chuyền cả 20/20 quả, quét 88/88 ô và
 * 52/52 xu. Ở R=1 thì không quả nào với tới quả nào, phải chạm đủ 20 lần với
 * đúng 20 nước — vừa khít, không dư một nước nào.
 *
 * Nhưng màn 200 KHÔNG phải màn đố, nó là màn thưởng xu. Soi cả 200 màn thì chỉ
 * 13 màn có đặt sẵn vật đặc biệt, và các màn mốc đều cùng một khuôn:
 *
 *     màn  20   9x9   2 TNT KỀ NHAU        20 nước   ăn hết 79 xu
 *     màn  40   8x9   2 cầu sáng KỀ NHAU   20 nước   ăn hết 70 xu
 *     màn 100   8x9   2 TNT + 2 cầu sáng   20 nước   ăn hết 45 xu
 *     màn 180   9x9   2 cầu sáng KỀ NHAU   20 nước   ăn hết xu
 *     màn 200   8x11  20 TNT               20 nước   ăn hết 52 xu
 *
 * Cặp kề nhau nghĩa là quẹt một cái ra COMBO ngay. Ở màn 20, combo TNT+TNT bán
 * kính 4 đặt giữa bàn 9x9 phủ trọn 81 ô — kích thước bàn được cắt vừa in bán
 * kính combo. Màn 40 và 180 cũng thế với cầu sáng. Tức bản gốc CỐ Ý làm những
 * màn mốc này thắng trong một nước: đó là pháo hoa thưởng, không phải lỗi.
 *
 * Màn 200 là bản phóng to của cùng ý đồ, và khoảng cách 2 ô giữa các quả TNT
 * chỉ có nghĩa khi bán kính bằng 2 — đặt thế để chúng châm ngòi lẫn nhau. Nếu
 * bán kính là 1 thì màn thưởng cuối game biến thành 20 cú chạm không dư một
 * nước, sai lệch một cú là thua: không ai thiết kế màn thưởng kiểu đó.
 *
 * Hạ về 1 còn làm yếu mọi quả TNT người chơi tự tạo ở cả 200 màn.
 */
var RM_TNT_RADIUS = 2;
var RM_TNT_COMBO_RADIUS = 4;

/**
 * ══ NGỒI IM BAO LÂU THÌ BÀN TỰ CHỈ NƯỚC ĐI ══
 *
 * Người mới hay bị đứng hình ở màn đông vật cản: nhìn cả bàn mà không ra chỗ
 * nào ăn được, rồi thoát. Bản gốc chờ vài giây là tự nhấp nháy đúng cặp ô cần
 * quẹt — người chơi không phải hỏi ai.
 *
 * 5 giây là ngưỡng của bản gốc: đủ dài để người đang tính nước không bị cắt
 * ngang, đủ ngắn để người bí không kịp chán. Nhắc lại mỗi 3 giây vì một lần
 * nháy rất dễ lọt qua mắt khi đang nhìn chỗ khác trên bàn.
 */
var RM_HINT_IDLE = 5.0;        // giây ngồi im trước lần gợi ý ĐẦU
var RM_HINT_REPEAT = 3.0;      // giây giữa hai lần nháy tiếp theo

// CỜ TEST TẠM — mở khoá toàn bộ 200 màn để kiểm chứng trên máy thật. Máy không
// root nên không sửa được hồ sơ từ ngoài; phải bật cờ, publish, test rồi TẮT LẠI
// và publish bản sạch. Bản phát hành LUÔN phải là false.
//
// ĐÃ TẮT (#464) — chủ dự án: "rà và tắt hết cheat 12 game casual, trở thành bản
// chuẩn đến tay user". Cờ này chỉ chặn đường ĐỌC (`RMProfile.level()`), không
// ghi gì xuống đĩa, nên tắt là tiến độ quay về đúng con số thật trong hồ sơ.
var RM_CHEAT_UNLOCK_ALL = false;

// CỜ TEST TẠM — mỗi lần bàn đứng yên thì in nguyên bàn ra logcat. Bộ đồ adb bên
// ngoài đọc dòng đó rồi TÍNH nước ăn thật, thay vì quẹt bừa rồi kết luận sai là
// "bàn bị tắc" (đã mất một buổi vì đúng chuyện đó). Bản phát hành LUÔN là false.
//
// ĐÃ TẮT (#464). Ngoài chuyện lộ nội tình bàn cờ, cờ này còn in vài chục dòng
// logcat MỖI LẦN bàn đứng yên — trên máy user đó là công vô ích đốt pin.
var RM_DEBUG_BOARD = false;

// CỜ TEST TẠM — ví vàng vô hạn để mua thoải mái booster mà soi từng món.
//
// KHÔNG ghi xuống đĩa. Cheat nằm ở hai chỗ duy nhất trong RMProfile: `coins()`
// trả thẳng con số ảo, `spend()` gật đầu mà không trừ. Ví THẬT trong
// localStorage không bị đụng tới, nên tắt cờ là ví quay về đúng số cũ — nếu
// nhét 999999 vào hồ sơ rồi lưu thì máy test mang con số đó theo mãi.
// Bản phát hành LUÔN phải là false.
//
// ĐÃ TẮT (#464). Vì cheat không ghi đĩa nên tắt xong máy test tự trả ví về đúng
// số xu kiếm được thật — không phải dọn hồ sơ như Block Blast từng phải làm.
var RM_CHEAT_GOLD = false;
var RM_CHEAT_GOLD_AMOUNT = 999999;

// ── Kinh tế ──────────────────────────────────────────────────────────────────
// Bản gốc có 5 tim hồi 30 phút một quả; đã bỏ hẳn (xem đầu RoyalMatchProfile.js).
var RM_COIN_WIN = 20;          // thắng một màn
var RM_COIN_STAR = 5;          // mỗi nước còn thừa quy ra xu
var RM_REVIVE_MOVES = 5;       // xem quảng cáo tặng thêm 5 nước
var RM_REVIVE_COST = 150;      // hoặc trả xu

// Xem quảng cáo đổi xu khi hết booster giữa màn. Số xu phải ĐỦ MUA một booster
// chứ không phải một phần: cho ít hơn giá thì người chơi xem xong vẫn không bấm
// được cái nút vừa dụ họ xem, đó là lừa. Mỗi booster một lượt mỗi màn nên trần
// một màn là 4 lượt xem — không thể cày quảng cáo lấy xu vô hạn.
//
// Con số này phải ĐI THEO RM_BOOSTERS[].cost. Đợt hạ giá 900 → 250 mà quên đây
// thì một lượt xem cho gần 4 lần dùng, kinh tế vỡ theo hướng ngược lại.
var RM_AD_COINS = 250;

/**
 * Trần lượt xem quảng cáo đổi xu: HAI lượt MỖI MÓN MỖI NGÀY, đếm chung cho cả
 * sảnh lẫn trong ván (RMProfile.adLeft/adUse).
 *
 * Trước đây cờ đếm nằm trong RoyalMatchGameLayer (`_adUsed`), tức là mỗi màn lại
 * làm mới — thua rồi bấm chơi lại là có thêm lượt, cày mãi không hết. Đưa vào hồ
 * sơ và khoá theo NGÀY thì trần thật sự là trần: bốn món x 2 lượt = 8 lượt/ngày,
 * tối đa 7200 xu — đủ để người kẹt vẫn chơi tiếp, không đủ để bỏ qua kinh tế.
 */
var RM_AD_LIMIT = 2;

/**
 * Booster dùng trong màn. Giá theo bản gốc (900 xu).
 *
 * ══ BỐN CÁI NÀY LÀ BỐN CÁI CỦA BẢN GỐC, THEO ĐÚNG THỨ TỰ CỦA BẢN GỐC ══
 *
 * Enum BoosterType trong ENUMS.txt của bản dump: 4 = Hammer, 5 = Arrow,
 * 6 = Cannon, 7 = JesterHat. Thanh dưới của bản gốc xếp đúng thứ tự đó rồi tới
 * nút bánh răng. Bản trước ở đây là ba cái tự nghĩ ra (hammer/rocket/ball) mượn
 * tạm hình vật đặc biệt trên bàn cờ — không có cái nào là booster thật.
 *
 * `art` là tên file RỜI trong res/RoyalMatch (rút từ datapack.unity3d), không
 * phải khung atlas: bốn ảnh này to (200 điểm) và chỉ vẽ 5-6 cái một lúc, nhét
 * vào sheet chỉ tổ chiếm chỗ.
 *
 * `name` / `tip` là ĐÚNG hai dòng chữ bản gốc hiện lên lúc lên nòng.
 *
 * `pick` = booster có phải chọn ô không. Mũ hề thì KHÔNG: nó xáo cả bàn nên bản
 * gốc cho một cái nút "Shuffle!" giữa bàn thay vì bắt chỉ vào một ô vô nghĩa.
 */
/**
 * ══ VÌ SAO GIÁ HẠ TỪ 900 XUỐNG 250 ══
 *
 * Thắng một màn = RM_COIN_WIN + nước thừa × RM_COIN_STAR = 20 + 5×n. Đo trên
 * máy: màn 5 thắng còn 26 nước → 150 xu, nhưng đó là màn dễ; từ màn 20 trở đi
 * người chơi thường chỉ còn 3-8 nước, tức 35-60 xu một màn.
 *
 * Giá 900 nghĩa là phải thắng 15-25 màn để mua MỘT lần dùng. Không ai đổi, nên
 * cái nút vĩnh viễn ở trạng thái xám — đúng lời than cũ "3 item bên dưới cũng
 * k dùng đc", chỉ là lần này vì giá chứ không vì hết đồ. 250 xu ≈ 4-6 màn cho
 * một lần dùng: đủ đắt để còn phải cân nhắc, đủ rẻ để có người mua thật.
 */
var RM_BOOSTERS = [
    { id: 'hammer', cost: 250, art: 'rm_hammer', pick: true,
      name: 'Mallet!',       tip: 'Tap any object to smash it!' },
    { id: 'arrow',  cost: 250, art: 'rm_arrow',  pick: true,
      name: 'Slingshot!',    tip: 'Tap any object to clear its row!' },
    { id: 'cannon', cost: 250, art: 'rm_cannon', pick: true,
      name: 'Seed Cart!',    tip: 'Tap any object to clear its column!' },
    { id: 'jester', cost: 250, art: 'rm_jester', pick: false,
      name: 'Straw Hat!',    tip: 'Shuffle all the objects on the board!' }
];

// Phông chữ. Mỗi game casual một phông OFL riêng; Popups.js dùng chung đọc
// layer._uiFont nên phải khai ở đây chứ không rải trong từng màn.
//
// Bản gốc dùng MikadoBlack (ART-INDEX.txt dòng 28: "MikadoBlack SDF Atlas") —
// font thương mại của HVD Fonts, và bundle Unity chỉ có atlas SDF chứ không có
// TTF, nên không lấy được. rm_font.ttf là Nunito Black (OFL): cùng loại chữ
// không chân, thân tròn, nét CỰC đậm — gần MikadoBlack nhất trong đám free.
// Phải là bản static Black; bản variable bị FreeType dựng ra ở instance mặc
// định (nhẹ) nên chữ mảnh tanh.
var RM_FONT = 'res/RoyalMatch/rm_font.ttf';

/**
 * Chữ TTF NÉT (anh 09/12/2026: "text slot coin nhòe", rồi "sửa hết"). Game dọc chạy khung rộng 500 điểm, máy 1080-1179 px
 * phóng ~2,2 lần; LabelTTF vẽ glyph ở đúng cỡ thiết kế (CSF = 1) rồi bị kéo -> nhoè. rmTTF vẽ ở cỡ x Q (Q = hệ số phóng màn,
 * kẹp 1..3) rồi thu 1/Q, và trả mọi số đo / cỡ / khung xuống dòng / hệ số co về ĐƠN VỊ THIẾT KẾ để code bố cục cũ chạy y
 * nguyên: getContentSize chia Q, setFontSize / setDimensions nhân Q, setScale / getScale (+ X / Y) giữ hệ số 1/Q bên dưới.
 * Ghi đè chỉ ăn khi JS gọi: ĐỪNG chạy cc.scaleTo / scaleBy thẳng lên nhãn (action native gọi setScale C++, mất 1/Q, chữ to
 * gấp Q) — chạy trên node cha. getBoundingBox native đã đúng đơn vị thiết kế (nội dung Q lần x thu 1/Q).
 */
function rmQ() {
    var s = (cc.view && cc.view.getScaleY) ? cc.view.getScaleY() : 1;
    return Math.max(1, Math.min(3, s || 1));
}

function rmTTF(text, size, dims, ha, va, font) {
    var q = rmQ(), f = font || RM_FONT, l;
    if (dims) {
        var d = cc.size(dims.width * q, dims.height * q);
        l = (va !== undefined) ? new cc.LabelTTF(text, f, size * q, d, ha, va)
            : (ha !== undefined) ? new cc.LabelTTF(text, f, size * q, d, ha) : new cc.LabelTTF(text, f, size * q, d);
    } else {
        l = new cc.LabelTTF(text, f, size * q);
    }
    var nat = { setScale: l.setScale, getScale: l.getScale, setScaleX: l.setScaleX, setScaleY: l.setScaleY,
                getScaleX: l.getScaleX, getScaleY: l.getScaleY, getContentSize: l.getContentSize,
                setFontSize: l.setFontSize, getFontSize: l.getFontSize, setDimensions: l.setDimensions };
    l.__q = q;
    l.setScale = function (sx, sy) { nat.setScale.call(l, sx / q, (sy === undefined ? sx : sy) / q); };
    l.getScale = function () { return nat.getScale.call(l) * q; };
    l.setScaleX = function (s) { nat.setScaleX.call(l, s / q); };
    l.setScaleY = function (s) { nat.setScaleY.call(l, s / q); };
    l.getScaleX = function () { return nat.getScaleX.call(l) * q; };
    l.getScaleY = function () { return nat.getScaleY.call(l) * q; };
    l.getContentSize = function () { var s = nat.getContentSize.call(l); return cc.size(s.width / q, s.height / q); };
    l.setFontSize = function (fs) { nat.setFontSize.call(l, fs * q); };
    l.getFontSize = function () { return nat.getFontSize.call(l) / q; };
    l.setDimensions = function (a, b) {
        if (a && typeof a === 'object') nat.setDimensions.call(l, cc.size(a.width * q, a.height * q));
        else nat.setDimensions.call(l, cc.size(a * q, b * q));
    };
    nat.setScale.call(l, 1 / q);
    return l;
}

/**
 * RMLevels — kho 200 màn.
 *
 * Bốn file RoyalMatchLevels1..4.js gọi RMLevels.add(). Chúng được sinh ra bằng
 * tools/convert_royalmatch_levels.py; không sửa tay.
 */
var RMLevels = (function () {

    var _raw = [];      // theo số màn, 1-based
    var _cache = {};

    /** Đọc chuỗi hex 2 ký tự/ô thành mảng số. */
    function _hex(s, n) {
        var out = new Array(n);
        for (var i = 0; i < n; i++) {
            out[i] = parseInt(s.substr(i * 2, 2), 16);
        }
        return out;
    }

    return {

        add: function (list) {
            for (var i = 0; i < list.length; i++) _raw[list[i].n] = list[i];
        },

        count: function () {
            var n = 0;
            for (var i = 1; i < _raw.length; i++) if (_raw[i]) n++;
            return n;
        },

        /** Số màn lớn nhất có dữ liệu. Sảnh dùng để biết bản đồ dài bao nhiêu. */
        max: function () { return _raw.length - 1; },

        has: function (n) { return !!_raw[n]; },

        /**
         * Giải mã một màn thành cấu trúc lớp game dùng được.
         *
         * Có bộ nhớ đệm vì mỗi lần thua bấm chơi lại là giải mã lại đúng màn đó,
         * và giải mã dựng 3 mảng cỡ 100 phần tử. Đệm theo số màn, không đệm theo
         * đối tượng trả về — lớp game phải TỰ SAO trước khi sửa (xem clone()).
         */
        decode: function (n) {
            if (_cache[n]) return _cache[n];
            var r = _raw[n];
            if (!r) return null;
            var cells = r.w * r.h;
            var lv = {
                n: n, moves: r.m, w: r.w, h: r.h,
                colors: r.c.slice(),
                goals: [],
                counts: {},
                items: _hex(r.t, cells),
                grass: new Array(cells),
                honey: new Array(cells),
                curtain: new Array(cells),
                spawner: new Array(cells),
                /**
                 * ══ Ô SINH VIÊN RÓT THEO TRỌNG SỐ, KHÔNG PHẢI "94% MÀU" ══
                 *
                 * `k` = CreateRatio của Set1 (bộ viên MÀU), mỗi phần tử của `e`
                 * là [trọng số, id, id...] của một bộ phụ (Set2/Set3). Chúng là
                 * TRỌNG SỐ TƯƠNG ĐỐI: màn 160 ghi k=51 và e=[[50,60]], tức gần
                 * đúng một nửa số viên rót xuống phải là ĐỒNG XU.
                 *
                 * Bỏ qua trường này là hỏng hẳn những màn ít màu. Màn 160 chỉ có
                 * MỘT màu (Red): rót toàn viên màu vào bàn một màu thì bàn tự ăn
                 * chính nó không bao giờ dứt — đo được một nước đi ra 162 nhịp /
                 * 18.862 sự kiện, người chơi bấm một cái rồi ngồi nhìn hai phút.
                 * Đồng xu chen vào chính là thứ CHẶN chuỗi lại.
                 */
                baseRatio: Math.max(1, r.k || 1),
                extraSets: _sets(r.e)
            };
            var i;
            for (i = 0; i < r.g.length; i++) {
                lv.goals.push({ type: r.g[i][0], count: r.g[i][1] });
            }
            for (i = 0; i < r.q.length; i++) {
                lv.counts[r.q[i][0]] = r.q[i][1];
            }
            /**
             * ══ CHUỖI `s` XẾP HÀNG NGƯỢC VỚI CHUỖI `t` ══
             *
             * `t` (lưới vật) xếp hàng DƯỚI trước: t[0] là ô (0,0) = góc dưới-trái.
             * `s` (lớp phủ) xếp hàng TRÊN trước: s[0] là ô góc TRÊN-trái.
             * Bộ chuyển tools/convert_royalmatch_levels.py lật `t` cho khớp trục y
             * đi lên của cocos nhưng QUÊN lật `s`, nên hai mảng lệch nhau đúng một
             * phép soi gương theo hàng. Đọc thẳng s[i] là mọi lớp cỏ/mật/rèm/ô sinh
             * đều rơi sai chỗ.
             *
             * Ba chứng cứ độc lập, đều tuyệt đối chứ không "gần đúng":
             *
             *  1. Ô SINH VIÊN. Quét 200 màn: hàng ĐẦU của `s` luôn có ô sinh, hàng
             *     CUỐI thì KHÔNG MÀN NÀO có (0/200). Viên rơi xuống, nên ô sinh
             *     phải nằm ở hàng TRÊN CÙNG. Đọc thẳng thì 200/200 màn có ô sinh
             *     nằm ở hàng ĐÁY — mà đáy màn 1, 2, 8, 13 toàn là thùng gỗ, màn
             *     199 là bệ máy nghiền. Ô sinh bị chôn dưới đáy = cột nào ăn hết
             *     viên là thủng vĩnh viễn, không gì lấp.
             *
             *  2. MÀN 8 KHỚP TỪNG Ô. Lưới có một kim tự tháp thùng gỗ 9-7-5-3-1
             *     (25 ô) ở đáy. Lật `s` thì 25 ô cỏ nằm ĐÚNG 25 ô thùng đó, không
             *     lệch một ô nào. Đọc thẳng thì cỏ rơi lên bốn hàng trên: 7 ô cỏ
             *     đậu trên hàng Empty, phần còn lại đậu trên viên màu.
             *
             *  3. MÀN 199. Đọc thẳng thì rèm phủ kín khu thùng gỗ trên cao, khoá
             *     luôn 29 cái thùng của mục tiêu; lật thì rèm phủ hai khối gỗ dưới
             *     đáy, còn khu thùng mở toang đúng như thiết kế.
             *
             * Sửa Ở ĐÂY chứ không vá từng màn: file RoyalMatchLevels*.js là file
             * SINH RA, sửa tay vào đó thì lần chuyển tiếp theo mất sạch.
             */
            var s = r.s ? _hex(r.s, cells) : null;
            for (i = 0; i < cells; i++) {
                var v = s ? s[(r.h - 1 - Math.floor(i / r.w)) * r.w + (i % r.w)] : 0;
                lv.grass[i]   = v % 3;                    // 0 | 1 | 2 (hai kiểu cỏ)
                lv.honey[i]   = Math.floor(v / 3) % 2;
                lv.curtain[i] = Math.floor(v / 6) % 4;    // số lớp rèm còn lại
                lv.spawner[i] = Math.floor(v / 24) % 2;   // ô NGUỒN sinh viên mới
            }
            // Mục tiêu ghi count = 0 nghĩa là "ăn hết những gì đang có trên bàn";
            // con số thật nằm ở bảng counts. Bản gốc làm thế cho các màn mà số
            // lượng phụ thuộc bố cục (xu, mật ong).
            for (i = 0; i < lv.goals.length; i++) {
                if (lv.goals[i].count === 0) {
                    lv.goals[i].count = _countFor(lv, lv.goals[i].type);
                }
            }
            /**
             * ══ ĐẾM BÀN XONG MÀ VẪN RA 0 ══
             *
             * Còn 0 nghĩa là mục tiêu ĐÃ XONG NGAY LÚC MỞ MÀN — cứ chạm một
             * nước bất kỳ là thắng. Soi cả 200 màn thì đúng hai kiểu, và hai
             * kiểu phải xử ngược nhau:
             *
             *  A. VẬT RƠI TỪ TRÊN XUỐNG — 1 màn (180). Màn này khai mục tiêu XU
             *     nhưng lưới không có lấy một ô xu: xu nằm ở BỘ RƠI (Set2 =
             *     [60], không giới hạn cột), tức đề bài là "gom 43 đồng xu rụng
             *     xuống". Đếm bàn ra 0 nên mục tiêu thành KHÔNG CÓ GÌ. Đã dựng
             *     lại trên BlueStacks: vào màn 180, ô Target trống trơn, quẹt
             *     một nước thường -> Moves 20 -> 19 và "LEVEL 180 CLEAR" bật
             *     ngay. Con số thật (43) nằm ở bảng counts, lấy ra mà dùng.
             *
             *  B. MỤC TIÊU RỖNG — 23 màn, tất cả đều là CỎ. File gốc của 23 màn
             *     này khai (GRASS, 0) đứng ngay trước (BUSH, N) mà lưới KHÔNG
             *     có ô cỏ nào. Đối chiếu màn 7 và 8 — có cỏ thật thì khai thẳng
             *     32 và 25 — thì rõ đây là dòng thừa của bản gốc, phần bụi cây
             *     đã có mục tiêu riêng rồi. Bỏ hẳn dòng cỏ đi, không thì bảng
             *     mục tiêu đeo một ô "0/0" chẳng để làm gì.
             */
            for (i = lv.goals.length - 1; i >= 0; i--) {
                if (lv.goals[i].count > 0) continue;
                var sky = _spawnCountFor(lv, lv.goals[i].type);
                if (sky > 0) {
                    lv.goals[i].count = sky;
                    // Đánh dấu "con số này ĐỌC ĐƯỢC TỪ DỮ LIỆU GỐC, không đoán".
                    // RoyalMatchBoard._capGoals đọc cờ này để miễn trần sức chứa
                    // cho đúng những mục tiêu ấy mà thôi — xem chú thích ở đó.
                    lv.goals[i].fromData = true;
                } else {
                    lv.goals.splice(i, 1);
                }
            }
            _cache[n] = lv;
            return lv;
        },

        /** Bản sao ĐỘC LẬP để lớp game tha hồ sửa mà không hỏng bộ đệm. */
        clone: function (n) {
            var lv = this.decode(n);
            if (!lv) return null;
            var out = {
                n: lv.n, moves: lv.moves, w: lv.w, h: lv.h,
                colors: lv.colors.slice(),
                goals: [], counts: lv.counts,
                items: lv.items.slice(),
                grass: lv.grass.slice(), honey: lv.honey.slice(),
                curtain: lv.curtain.slice(), spawner: lv.spawner.slice(),
                baseRatio: lv.baseRatio, extraSets: lv.extraSets
            };
            for (var i = 0; i < lv.goals.length; i++) {
                out.goals.push({ type: lv.goals[i].type, count: lv.goals[i].count,
                                 fromData: !!lv.goals[i].fromData });
            }
            return out;
        },

        /**
         * ══ MÀN THƯỞNG XU ══
         *
         * Đúng 10 màn — 20, 40, 60, ..., 200 — chỉ có MỘT mục tiêu và mục tiêu
         * ấy là XU. Không phải trùng hợp: quét cả 200 màn thì không màn nào
         * khác rơi vào khuôn này, và chúng cách nhau đều tăm tắp 20 màn.
         *
         * Bàn của chúng gần như phủ kín xu, và mấy màn mốc còn được đặt sẵn cặp
         * TNT / cầu sáng KỀ NHAU giữa bàn cắt vừa in bán kính combo — quẹt một
         * cái là nổ trọn bàn. Chi tiết bằng chứng nằm ở khối chú thích của
         * RM_TNT_RADIUS bên trên. Tóm lại: bản gốc CỐ Ý cho thắng nhanh, đây là
         * pháo hoa thưởng chứ không phải lỗi cân bằng.
         *
         * Chuyện đáng sửa là chỗ khác: người chơi không được BÁO đây là màn
         * thưởng, nên thắng sau một nước thì đọc ra thành "game hỏng". Hàm này
         * để bảng chọn màn và thẻ vào màn nói rõ ra.
         *
         * Nhận diện bằng DỮ LIỆU (một mục tiêu, và là xu) chứ không viết
         * `n % 20 === 0`: mai này thay bộ màn khác thì luật vẫn đúng.
         */
        isBonus: function (n) {
            var lv = this.decode(n);
            return !!(lv && lv.goals.length === 1 && lv.goals[0].type === RM_G.COIN);
        }
    };

    /**
     * Đổi `e` thô ([[trọng số, id, id..., -1, cột, cột...], ...]) thành
     * [{ratio, ids, cols}].
     *
     * Định dạng MỚI luôn có trọng số ở đầu và ít nhất một id sau nó, nên mảng
     * dài đúng 1 chỉ có thể là định dạng CŨ ([[60]] = "sinh thêm đồng xu",
     * không khai trọng số). Nhận cả hai cho khỏi vỡ nếu có ai cầm file màn cũ.
     *
     * ══ `cols` LÀ THỨ CHẶN BÀN CỜ KẾT CỨNG ══
     *
     * TargetColumns của bản gốc: mỗi bộ vật phụ chỉ được rót vào ĐÚNG MẤY CỘT
     * nó khai (bộ chuyển đổi đã đổi về đếm từ 0; `cols` rỗng = mọi cột).
     * Màn 66 khai Vase cột 0-2 và Egg cột 3-5, tức ba cột 6-8 là sân chơi MÀU
     * thuần — đúng bằng sáu cột vật cản trong sơ đồ gốc. Rót vật cản trải đều
     * mọi cột thì cái sân màu hẹp ấy bị lấp kín sau vài nước: hasMove() thành
     * false mà shuffle() cũng bó tay (dưới 4 viên màu tự do là nó trả về
     * false), bàn cờ chết đứng. Bộ soi bắt đúng cảnh này ở màn 66 và 70.
     */
    function _sets(e) {
        var out = [], i, j;
        if (!e || !e.length) return out;
        for (i = 0; i < e.length; i++) {
            var a = e[i];
            if (!a || !a.length) continue;
            if (a.length === 1) {
                // Định dạng cũ: đúng một id, không khai trọng số.
                out.push({ ratio: 1, ids: [a[0]], cols: [] });
                continue;
            }
            var ids = [], cols = [], atCols = false;
            for (j = 1; j < a.length; j++) {
                if (a[j] === -1) { atCols = true; continue; }
                if (atCols) cols.push(a[j]); else ids.push(a[j]);
            }
            out.push({ ratio: Math.max(1, a[0]), ids: ids, cols: cols });
        }
        return out;
    }

    /**
     * Đếm số vật thể loại `goalType` đang có sẵn trên lưới.
     *
     * Dùng cho mục tiêu ghi count = 0. Đếm từ LƯỚI chứ không đọc bảng counts của
     * file màn: bảng counts đếm theo ItemType (enum thứ ba), và ánh xạ GoalType
     * -> ItemType không phải một-một cho vật 2x2 (một cái tủ là BỐN ô lưới nhưng
     * chỉ là MỘT vật). Đếm ô rồi chia là cách duy nhất không lệch.
     */
    function _countFor(lv, goalType) {
        var n = 0, i, t;
        for (i = 0; i < lv.items.length; i++) {
            t = lv.items[i];
            switch (goalType) {
            case RM_G.BOX:
                if (t >= RM_T.BOX1 && t <= RM_T.BOX4) n++; break;
            case RM_G.VASE:  if (t === RM_T.VASE) n++; break;
            case RM_G.EGG:   if (t === RM_T.EGG) n++; break;
            case RM_G.OWL:   if (t >= RM_T.OWL1 && t <= RM_T.OWL3) n++; break;
            case RM_G.MAIL:  if (t === RM_T.MAILBOX) n++; break;
            case RM_G.COIN:  if (t === RM_T.COIN) n++; break;
            case RM_G.PIGGY: if (t === RM_T.PIGGY) n++; break;
            case RM_G.BIRD:  if (t === RM_T.BIRD) n++; break;
            case RM_G.GRASS: if (lv.grass[i]) n++; break;
            case RM_G.HONEY: if (lv.honey[i]) n++; break;
            case RM_G.CUPBOARD: if (t === RM_T.CUPBOARD_TL) n++; break;  // 1 ô/vật
            case RM_G.POTION:
                if (t === RM_T.POTION_TL || RM_COLOR_POTION[t] && t <= 70) n++; break;
            case RM_G.BUSH:  if (t === RM_T.BUSH_TL) n++; break;
            case RM_G.SAFE:  if (t === RM_T.SAFE_TL) n++; break;
            case RM_G.COLORBOX: if (rmColorBoxOf(t)) n++; break;
            case RM_G.CRUSHER:
                if (t === RM_T.LOG_BASE) n++; break;
            }
        }
        /**
         * ══ TRẢ 0 THẬT, ĐỪNG NÂNG THÀNH 1 ══
         *
         * Trước đây câu này là `return n || 1`, và nó đẻ ra một mục tiêu MA: bàn
         * không có cọng cỏ nào mà bảng vẫn ghi "Grass 0/1", rồi _capGoals() lại
         * phải hạ nó về 0 — hai lớp cùng chữa một chỗ, và bộ soi 200 màn báo
         * nhầm là "khai 1 nhưng bàn chỉ chứa 0" ở 23 màn.
         *
         * Đối chiếu thẳng file nhị phân bản gốc (E:\game research\...\levels):
         * 23 màn đó — 71, 72, 73, 74, 75, 78, 79, 87, 89, 95, 98, 111, 116, 118,
         * 129, 136, 150, 159, 167, 172, 173, 186, 189 — đều khai GoalType 13
         * (Grass) với count = 0 và LUÔN đứng ngay cạnh một mục tiêu Bush. Mảng
         * Cells[] của chúng không có ô grass nào (grass toàn 0/90 ô), và bảng
         * Counts[] cũng không có dòng nào cho grass. Tức bản gốc để lại một dòng
         * mục tiêu chết trong file màn — không phải ta giải mã hụt.
         *
         * Chứng cứ ngược lại rằng bộ giải mã ĐÚNG: hai loại vật 2x2 khớp từng
         * con số với bảng `worth` bên Board.js — tủ 10 điểm/cái (màn 46 và 192
         * đều đòi 40 với đúng 4 cái tủ), bình thuốc 4 điểm/cái (màn 74 đòi 8 với
         * 2 bình, màn 116 đòi 24 với 6 bình). Sai bảng ánh xạ thì không thể khớp
         * chẵn như thế ở bốn màn độc lập.
         *
         * Nên 0 là câu trả lời đúng; lớp vẽ đã tự ẩn mục tiêu need=0 (xem
         * RoyalMatchGameLayer.js:1211).
         */
        return n;
    }

    /**
     * Đếm cho mục tiêu mà vật KHÔNG nằm sẵn trên lưới, nó RƠI TỪ TRÊN XUỐNG.
     *
     * Trả 0 nghĩa là "bộ rơi của màn này không đẻ ra thứ đó" — người gọi hiểu là
     * mục tiêu chết và bỏ đi.
     *
     * ══ HAI BƯỚC, VÌ KHÔNG BƯỚC NÀO TỰ ĐỦ ══
     *
     * 1. CÓ RƠI KHÔNG: soi `extraSets`. Thay vì chép lại bảng ánh xạ TiledId ->
     *    GoalType (đã có sẵn trong _countFor và dài 16 nhánh), ta dựng một cái
     *    lưới giả ĐÚNG MỘT Ô chứa mỗi id rồi hỏi _countFor. Một bảng ánh xạ,
     *    một chỗ sửa.
     *
     * 2. RƠI BAO NHIÊU: `extraSets` chỉ khai tỉ lệ rót, không khai tổng, nên số
     *    thật chỉ có ở bảng `counts`. Nhưng counts đánh khoá theo ItemType —
     *    enum THỨ BA, không trùng GoalType và không một-một với nó: cùng là mục
     *    tiêu xu (GoalType 21) mà màn 20 ghi khoá 15, màn 180 ghi khoá 6. Tra
     *    thẳng lv.counts[goalType] là tra trúng ô trống hoặc trúng nhầm ô.
     *
     *    Nên ta loại trừ: dòng counts nào trùng số với một mục tiêu KHÁC thì
     *    dòng đó là của mục tiêu kia. Còn đúng MỘT dòng chưa ai nhận thì nó là
     *    của mình. Còn hai dòng trở lên (hoặc không còn dòng nào) thì đoán bừa
     *    là sai hơn im lặng — trả 0 để mục tiêu mơ hồ bị bỏ, đằng nào cũng phải
     *    ngồi soi file gốc chứ đừng đẻ ra một con số bịa.
     */
    function _spawnCountFor(lv, goalType) {
        var sets = lv.extraSets || [], i, j, ids, rot = false;
        for (i = 0; i < sets.length && !rot; i++) {
            ids = sets[i].ids || [];
            for (j = 0; j < ids.length; j++) {
                if (_countFor({ items: [ids[j]], grass: [0], honey: [0] }, goalType)) {
                    rot = true;
                    break;
                }
            }
        }
        if (!rot) return 0;

        var cua_nguoi_khac = {};
        for (i = 0; i < lv.goals.length; i++) {
            if (lv.goals[i].type === goalType) continue;
            cua_nguoi_khac[lv.goals[i].count] = true;
        }
        var con_trong = [], k;
        for (k in lv.counts) {
            if (!lv.counts.hasOwnProperty(k)) continue;
            if (lv.counts[k] > 0 && !cua_nguoi_khac[lv.counts[k]]) con_trong.push(lv.counts[k]);
        }
        return con_trong.length === 1 ? con_trong[0] : 0;
    }
})();

// ── Bố cục màn chơi ─────────────────────────────────────────────────────────

/**
 * Chiều cao hai thanh, đơn vị THIẾT KẾ (bề ngang luôn là 500).
 *
 * Đo từ ảnh chụp bản gốc (1242x2688 -> hệ số 500/1242 = 0.4026): dải xanh trên
 * cao 500 điểm ảnh = 201 đơn vị, nhưng trong đó gần 50 là lề tai thỏ mà game
 * này không có. Phần RUỘT (nẹp "Target" ... đáy tấm) là 138.
 *
 * ══ VÌ SAO 138 KHÔNG ĐỦ, PHẢI LÊN 158 ══
 *
 * Cụm HUD cao đúng 129 đơn vị: từ đỉnh nẹp (tâm tấm + 73) xuống đáy tấm (tâm
 * tấm - 56). Thanh cao 138 nhưng 11 đơn vị cuối là NẸP VÀNG, nên chỗ đặt được
 * chỉ còn 127 — hụt 2 đơn vị so với cụm. Kết quả trên máy: đáy hai tấm đè lên
 * nẹp vàng còn đỉnh nẹp chữ thì chạm mép màn hình, tức là cụm bị đẩy XUỐNG hết
 * cỡ mà vẫn tràn — đúng lời than "text Target/Moves đang bị thấp".
 *
 * 158 cho ruột 147, thừa 18 chia đều thành hai lề 9 trên 9 dưới. Bàn cờ không
 * mất gì: cỡ ô luôn bị BỀ NGANG chặn trước (9 cột trên nền rộng 500 ra ô 52,
 * trong khi chiều dọc còn dư hơn trăm đơn vị), nên cắt 20 đơn vị chiều cao chỉ
 * ăn vào khoảng trống, không ăn vào ô.
 *
 * Thanh dưới: 5 nút tròn đường kính 78, tâm cách đáy 48 -> cần 96.
 *
 * ══ FARM MATCH KIỂU 2 (anh chọn 02/11): 150 / 150 ══
 *
 * Trên: không còn dải xanh + nẹp ribbon; tấm HUD mới (rm_b2_panel) cao 112 có dải
 * xanh nằm TRONG tấm, chân dung 116 + viên LEVEL đè chân -> 150 là đủ.
 * Dưới: KỆ ITEM gỗ của mockup (rm_b2_shelf rộng W+8 -> cao 147): nút booster to 74 +
 * nhãn tên dưới chân + ngăn EXIT riêng. Bàn 11 hàng trên màn 16:9 nhỏ đi chút
 * (8x11: ô 56 -> 52), mọi bàn 9 cột không đổi (bề ngang vẫn chặn trước).
 */
var RM_TOP_H = 150;
var RM_BOT_H = 150;

/**
 * Thẻ "LEVEL X — CLEAR ALL IN n MOVES" đứng yên bao lâu trước khi tan.
 *
 * Cũ là 1,05 giây, tính theo kiểu "đừng bắt người chơi chờ". Nhưng thẻ này có
 * tới BA thứ phải đọc: số màn, số nước, và dãy icon mục tiêu kèm số lượng. Một
 * giây thì mắt vừa kịp bắt được dòng tiêu đề là thẻ đã mờ — đúng lời than
 * "popup đầu level hiện ra nhanh quá không kịp đọc".
 *
 * 2,2 giây là đủ cho ba cụm đó mà chưa thành cái phải chịu đựng. Ai đọc xong
 * sớm thì chạm một cái là bỏ qua ngay (_skipIntro), nên kéo dài KHÔNG phạt
 * người chơi quen tay.
 *
 * ══ HỄ ĐỔI SỐ NÀY THÌ LƯỚI AN TOÀN PHẢI ĐỔI THEO ══
 *
 * Cú rót hình vào bàn (_playEntry) do chính thẻ intro gọi, và _parkEntry đặt
 * một hẹn giờ độc lập phòng khi thẻ chết giữa chừng. Hẹn giờ đó BẮT BUỘC phải
 * dài hơn cả vòng đời của thẻ; ngắn hơn là nó bắn cú rót trước, xong thẻ bắn
 * lại lần nữa — mà _playEntry gặp _parked = false thì nó GỌI LẠI _parkEntry,
 * tức cả bàn bị cất đi rồi rót lần thứ hai ngay trước mắt người chơi.
 *
 * Nên hai chỗ đều tính từ hằng số này chứ không ai gõ tay số nào nữa:
 * RM_INTRO_NET = 0,18 vào + giữ + 0,25 ra + 0,7 dự phòng.
 */
var RM_INTRO_HOLD = 2.2;
var RM_INTRO_NET = RM_INTRO_HOLD + 1.15;

/**
 * ══ NHỊP "WOW" CỦA SẢNH / BẢNG CHỌN MÀN / POPUP (anh 05/11) ══
 *
 * Anh: "khi vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và
 * thích thú, làm từng game sống động hơn". Chỉ THÊM chuyển động: toạ độ / cỡ CUỐI
 * của mọi thứ giữ đúng bố cục đã duyệt. Vùng chạm đo theo chỗ đứng CUỐI (hoạt cảnh
 * chạy trên node con hoặc chỉ đổi cỡ), nên bấm được ngay từ khung đầu — không cụm
 * nào bị chặn chạm trong lúc đang bung.
 *
 * Mọi số là GIÂY trừ khi ghi khác. Đổi nhịp thì đổi ở đây, đừng gõ số rời trong
 * Lobby / Map / RMPop / GameLayer.
 */
var RM_WOW = {
    // ── sảnh: các cụm hiện LẦN LƯỢT (mốc tính từ lúc vào sảnh) ──
    barAt: 0.00, barT: 0.28,          // thanh trên (MENU + ví) trượt từ trên xuống
    menuAt: 0.14,                     // nút MENU bung
    pillAt: 0.10, pillT: 0.34,        // ví xu trượt vào từ mép phải
    countAt: 0.30, countT: 0.55,      // số xu đếm lên từ 0
    countN: 12,                       //   ... qua ngần này nấc (mỗi nấc đổi chữ 9 nhãn viền)
    signAt: 0.06, signT: 0.62,        // biển FARM MATCH thả dây xuống rồi nảy (easeBackOut)
    signUp: 0.55,                     //   ... xuất phát cao hơn chỗ cuối ngần này x chiều cao ảnh biển
    playAt: 0.26,                     // nút PLAY bung
    trayAt: 0.18, trayT: 0.34,        // khay BOOSTERS trồi lên từ đáy
    cellAt: 0.36, cellGap: 0.075,     // bốn ô booster bung so le
    pop: [0.6, 1.06, 0.13, 0.09],     // nút bung: cỡ đầu, cỡ quá đà, giây lên, giây về
    // ── sảnh: vòng lặp nhẹ sau khi vào ──
    breathe: 0.7, breatheK: 1.05,     // PLAY thở 1 <-> 1,05 (nửa chu kỳ 0,7 -> chu kỳ 1,4 s)
    glintAt: 1.4, glintEvery: 3.6,    // PLAY nảy + loé sao: lần đầu, rồi cứ ngần này giây
    signEvery: 4.6,                   // biển tên loé một ngôi sao
    badgeEvery: 2.6,                  // huy hiệu số / dấu cộng trên ô booster đập nhịp
    leaves: 4,                        // cánh hướng dương / lá trôi chậm qua hiên (số mảnh)
    // ── bảng chọn màn ──
    mapFade: 0.15, mapBarT: 0.26,     // nền kho thóc mờ vào, hai thanh trượt vào
    mapTileAt: 0.10, mapRowGap: 0.055, mapColGap: 0.03,   // thùng bung theo hàng, lệch cột
    // ── popup ──
    dimT: 0.15,                       // tấm tối mờ dần vào
    boxPop: [0.55, 1.04, 0.15, 0.08], // cả khối bung: cỡ đầu, quá đà, giây lên, giây về (~0,23 s)
    inAt: 0.12, inGap: 0.07,          // nội dung bung so le sau khi khối đã mở
    coinT: 0.5, coinN: 10,            // "+N COINS" đếm lên (giây, số nấc)
    btnBreathe: 0.65,                 // nút chính thở 1 <-> 1,05 (nửa chu kỳ)
    closeT: 0.12                      // đóng: rút về 0,85 + mờ rồi mới gỡ; đang rút không nhận chạm
};

/**
 * Tính bố cục cho khung 500x800 (dọc, FIXED_WIDTH).
 *
 * Lưới rộng nhất là 9 cột và CAO nhất là 11 hàng. Cỡ ô phải là min của hai ràng
 * buộc, nếu chỉ chia theo bề ngang thì màn 9x11 tràn xuống dưới banner. Đây là
 * lỗi đã dính ở game khác nên viết rõ ra: cỡ ô = min(theo ngang, theo dọc).
 *
 * `bannerH` là chiều cao banner (đơn vị THIẾT KẾ, hỏi CasualAds.bannerHeight()).
 *
 * topH/botH ĐI THEO thanh trên và thanh dưới thật (xem RM_TOP_H / RM_BOT_H).
 * Để hai con số này lệch với chỗ vẽ là bàn cờ chui vào gầm thanh mục tiêu.
 *
 * `topInset` (tuỳ chọn) = vùng tai thỏ / Dynamic Island (rmSafeTop, chỉ iOS dọc > 0): HUD hạ xuống đúng bấy nhiêu nên
 * dải trên chừa thêm chừng ấy. Không truyền / 0 -> y như cũ.
 */
function rmLayout(W, H, w, h, bannerH, topInset) {
    bannerH = bannerH || 0;
    var topH = RM_TOP_H + (topInset > 0 ? topInset : 0);   // dải Target + vua + Moves (+ tai thỏ iOS)
    var botH = RM_BOT_H + bannerH;     // hàng 5 nút tròn + banner
    var padX = 14;
    var availW = W - padX * 2;
    var availH = H - topH - botH - 16;
    var cell = Math.floor(Math.min(availW / w, availH / h));
    var gridW = cell * w, gridH = cell * h;
    return {
        cell: cell,
        gridW: gridW, gridH: gridH,
        gridX: Math.round((W - gridW) / 2),
        gridY: Math.round(botH + (availH - gridH) / 2 + 8),
        topH: topH, botH: botH, bannerH: bannerH
    };
}

/**
 * ══ HAI CÔNG CỤ CHUNG CHO MỌI HỘP THOẠI CỦA GAME ══
 *
 * Sảnh (RoyalMatchLobby) và bàn chơi (RoyalMatchGameLayer) mỗi bên tự dựng hộp
 * thoại riêng, vì dải ruy-băng của hai bên nằm ở độ cao khác nhau. Nhưng hai
 * bên đã cùng dính ĐÚNG MỘT lỗi, nên luật chung viết ở đây một lần.
 *
 * ── Lỗi 1: đo bố cục theo mép HỘP thay vì mép KEM ──
 *
 * rm_goal_panel không phải tấm kem trơn. Đo trên ảnh gốc 108x379:
 *
 *     hàng   0.. 5  viền xanh trên      (6 hàng)
 *     hàng   6..352 LÒNG KEM            (347 hàng)  <- chỉ chỗ này đặt được đồ
 *     hàng 353..365 vệt xám chuyển
 *     hàng 366..378 viền xanh dưới      (tổng 26 hàng cuối)
 *
 * RMAssets.scale9() cố ý KHÔNG giãn theo trục dọc — nó đặt chiều cao nội dung
 * đúng bằng 379 rồi setScale(h/379) cả khối (xem chú thích dài ở scale9). Nghĩa
 * là tỉ lệ 26/379 giữ nguyên ở mọi chiều cao đích: hộp cao h thì đáy hộp có
 * 26*h/379 điểm KHÔNG dùng được.
 *
 * Bản trước quên trừ khoản này ở cả hai file. Sảnh nặng nhất: hộp 330x240 đặt
 * ở cy-6 nên mép kem dưới ở cy-109,5, mà nút cam đặt ở cy-128 cao 54 — TOÀN BỘ
 * cái nút nằm ngoài tấm kem, đè lên nền mờ. Đó là nút CANCEL trong ảnh chủ dự
 * án gửi. Bàn chơi nhẹ hơn (thò 8,6 điểm) nhưng cùng một nguyên nhân.
 *
 * ── Lỗi 2: chữ một dòng dài hơn hộp ──
 *
 * LabelTTF không truyền dimensions thì vẽ tuốt một dòng, dài bao nhiêu cũng
 * mặc kệ mép hộp. Chữ phụ chữa bằng setDimensions (xuống dòng được vì bên dưới
 * còn chỗ trống). Chữ TIÊU ĐỀ và chữ TRÊN NÚT thì KHÔNG được xuống dòng — chúng
 * nằm trong dải ruy-băng cao 82 và trong nút cao 54-62, xuống dòng là tràn theo
 * chiều ĐỨNG, còn tệ hơn tràn ngang. Chúng đi qua rmFitLabel().
 */

/**
 * Vùng an toàn mép trên (tai thỏ / Dynamic Island), đơn vị thiết kế = cc.winSize: chỉ iOS dọc > 0 (GameUtils.safeTopDesign
 * của portal). Android / portal cũ chưa có hàm = 0 -> thanh trên sảnh, bảng chọn màn, HUD bàn chơi y như cũ.
 */
function rmSafeTop() {
    var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
    return st > 0 ? st : 0;
}

/** Số hàng ảnh gốc ở đáy rm_goal_panel không đặt được đồ lên, / tổng số hàng. */
var RM_PANEL_FOOT = 26 / 379;

/**
 * Mép KEM dưới của một tấm rm_goal_panel cao `h` có tâm ở `centerY`.
 * Mọi thứ đặt trong hộp phải nằm TRÊN giá trị này.
 */
function rmPanelCream(centerY, h) {
    return centerY - h / 2 + h * RM_PANEL_FOOT;
}

/**
 * Ép một LabelTTF nằm gọn trong bề ngang `maxW` bằng setScale.
 *
 * VÌ SAO SCALE CHỨ KHÔNG ĐỔI fontSize: đổi fontSize làm LabelTTF dựng lại
 * texture, mà mấy nhãn này đổi chuỗi mỗi lần mở hộp — dựng lại texture liên tục
 * trên JSB là đường dẫn tới rác GPU. setScale chỉ đổi ma trận.
 *
 * setScale(1) TRƯỚC khi đo: nhãn dùng lại nên có thể đang mang hệ số của chuỗi
 * lần trước, đo lúc đang bị thu là ra bề ngang sai rồi thu thêm lần nữa.
 */
function rmFitLabel(lbl, maxW) {
    if (!lbl) return;
    lbl.setScale(1);
    var w = lbl.getContentSize().width;
    if (w > maxW && w > 0) lbl.setScale(maxW / w);
}
