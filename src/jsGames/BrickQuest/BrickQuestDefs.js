/**
 * BrickQuest — BrickQuestDefs.js — hằng số, đường cong độ khó, toán va chạm.
 *
 * Lối chơi: ngắm bằng cách kéo ngón, thả ra thì cả đàn bóng bắn lên, nảy khắp
 * sân, mỗi lần chạm gạch trừ một máu. Bóng rơi hết xuống đáy thì hết lượt: cả
 * bức tường tụt xuống một hàng và một hàng mới sinh ra trên đỉnh. Gạch chạm vạch
 * đáy là thua.
 *
 * Về độ khó: bản gốc có sẵn 14.000 màn thiết kế tay, và đường cong của họ RẤT
 * thoải — khảo sát cho thấy máu gạch trung bình đi từ 54 (màn 1) lên 107 (màn
 * 9000), tức mỗi 1000 màn chỉ nhích ~6 đơn vị. Ở đây không bê bộ màn đó về; sân
 * sinh theo thuật toán, và đường cong bên dưới cố ý dốc hơn nhiều vì đây là chế
 * độ vô tận: người chơi phải thua trong khoảng 5-15 phút chứ không phải 9000 màn.
 *
 * ── CHỈ CÒN MỘT CHẾ ĐỘ: VÔ TẬN ──────────────────────────────────────
 * Trước đây file này còn khai báo chế độ LEVEL (300 map gốc, sân 9 cột, khoá
 * màn, sao từng màn). Đã gỡ hẳn theo yêu cầu của chủ dự án: game chỉ chơi vô
 * tận, tính ĐIỂM và kỷ lục điểm. Hai file BrickQuestLevels.js và
 * BrickQuestLevelSelect.js bị xoá cùng lúc, và mục "parts" của cdn-parts.json
 * cũng bỏ hai dòng đó — nếu còn sót một chỗ thì phần game không nạp được.
 */

// ── Font riêng ──────────────────────────────────────────────────────
// Bộ SPACE (reskin 01/11/2026): Exo 2 (OFL, chữ sci-fi vuông vức đúng mockup) thay
// Fredoka bo tròn. tools/bq_art.py cắt bản biến thiên Exo 2 ra hai độ đậm, giữ
// nguyên tên file nên mọi chỗ đọc BQ_FONT / BQ_FONT_TITLE không đổi.
//   BQ_FONT_TITLE  Exo 2 ExtraBold 800 — điểm lớn, tiêu đề, chữ bay
//   BQ_FONT        Exo 2 Bold 700      — nút, nhãn phụ, số trên gạch
var BQ_FONT_TITLE = 'res/BrickQuest/bq_font_title.ttf';
var BQ_FONT       = 'res/BrickQuest/bq_font.ttf';

// ── Bộ ảnh SPACE ────────────────────────────────────────────────────
// Cap Scale9 (px atlas [trái, trên, phải, dưới]) = đúng bề dày viền của hai khung
// rỗng lòng — tools/bq_art.py đo (window()) và in bảng này; vẽ lại tờ UI thì chạy
// lại tool rồi dán lại.
var BQ_ART = {
    viewport: [36, 25, 37, 26],
    frame: [16, 16, 16, 16]
};

// Màu vệt sao chổi theo màu bóng (bậc 1..5 đổi theo lượt, xem _fire): vệt trong
// atlas là xanh trắng, nhân màu này ra đúng tông quả bóng đang bay.
var BQ_BALL_TRAIL = [
    null,
    { r: 170, g: 215, b: 255 },   // 1 lam trắng
    { r: 170, g: 255, b: 140 },   // 2 chanh
    { r: 255, g: 190, b: 110 },   // 3 cam
    { r: 150, g: 240, b: 255 },   // 4 cyan
    { r: 255, g: 150, b: 150 }    // 5 đỏ san hô
];
var BQ_TRAIL_LEN   = 104;   // vệt dài (đv) sau lưng mỗi quả bóng đang bay
var BQ_TRAIL_THICK = 26;    // bề dày cả quầng vệt (đv) — lõi sáng ~1/3
var BQ_AIM_DOT     = 16;    // ngôi sao của đường ngắm (đv)
var BQ_FENCE_IDLE  = 205;   // độ sáng hàng rào laser lúc tường còn xa
var BQ_FIELD_GLASS = 70;    // alpha lớp kính tối trong lòng sân (0 = nền trần)
var BQ_BACK_H      = 32;    // nút "< LOBBY" cao (đv), như mockup
var BQ_GOAL_C      = { r: 190, g: 255, b: 120 };   // dòng NEXT BALL IN... màu chanh
var BQ_OV_W        = 440;   // bảng tổng kết cuối ván (đv)
var BQ_OV_H        = 470;
var BQ_LOBBY_V     = 889;   // sảnh dựng theo khổ mockup 500 x 889 đv (9:16), xem _buildUI

/**
 * Vùng an toàn mép trên (tai thỏ / Dynamic Island), đv cc.winSize: chỉ iOS dọc > 0 (GameUtils.safeTopDesign của portal);
 * Android / portal cũ chưa có hàm / node test = 0. Sảnh + ván lấy _H = H0 - bqSafeTop() làm đỉnh dùng được, nền vẫn _H0.
 */
function bqSafeTop() {
    var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
    return st > 0 ? st : 0;
}

// Icon tròn của ba hàng booster ở sảnh (mảnh bq_u_*).
var BQ_BOOSTER_ICON = { ammo: 'ic_ammo', power: 'ic_power', shield: 'ic_shield' };

// ── Chuyển động sảnh + popup (anh 05/11: "vào sảnh, mở popup chưa có hiệu ứng khiến user wow") ──
// MỘT bảng thời gian cho cả sảnh lẫn mọi popup; hàm dựng nằm ở BQWow (BrickQuestUi.js). Chỉ thêm CHUYỂN ĐỘNG:
// mọi cú vào kết thúc đúng toạ độ / cỡ cũ. Mảnh sáng lấy sẵn trong atlas game (spark / glow / ring / trail).
//   popup   lớp phủ mờ vào scrimT; khối bung popK0 -> popK1 (popT1) -> 1 (popT2); đóng: co outK + mờ trong outT rồi
//           gỡ (đang rút vẫn nuốt chạm). busyT = cửa sổ điếc đầu tiên của popup tự bật (điểm danh).
//   item    nội dung popup hiện SO LE sau cú bung: món đầu lúc itemAt, cách nhau itemGap, mỗi món itemT từ cỡ itemK0
//           (easeBackOut); tiêu đề đóng dấu theo bậc stampSteps (mỗi bậc stampHold), NEW BEST! theo bestSteps.
//   grp     sảnh MỞ: các cụm hiện lần lượt cách grpGap, mỗi cụm grpT; grp[kiểu] = [cỡ đầu, dời x, dời y] (đv ảo).
//           Ví đếm từ 0 sau walletAt. Mua / nhận thưởng dựng lại sảnh thì KHÔNG chạy lại cú vào.
//   breath  nút chính "thở" breathK, nửa nhịp breathT (chu kỳ 2 x breathT).
//   shine   vệt sáng (mảnh glow ép dọc, nghiêng shineRot) quét qua nút chính mỗi shineGap, mỗi lượt shineT.
//   flash   loé = bản cộng màu của CHÍNH logo, lên flashOp trong flashIn, tắt trong flashOut; lặp mỗi logoFlashGap.
//   ring    vòng sóng (mảnh ring) nở ringFrom -> ringTo lần bề ngang trong ringT, tan dần.
//   burst   chùm burstN hạt sao toả ra ~burstR đv, cỡ sparkSize.
//   twk     hạt sao lấp lánh (mảnh spark) sống twkT; vùng lấp lánh nảy một hạt mỗi twkGap, bắt đầu twkAt.
//   count   số đếm lên tối đa countSteps bậc trong countT.
//   dot     chấm đỏ DAILY nhịp dotK, nửa nhịp dotT.
//   chase   đường ngắm trong khung xem trước: từng sao sáng lên cách nhau chaseT, cả dải nghỉ chaseRest.
//   comet   sao chổi bay ngang trời sảnh mỗi cometGap, mỗi lượt cometT.
//   today   ô hôm nay của điểm danh: quầng sau viên đá sáng nhịp todayOp[0] <-> [1], nửa nhịp todayT.
//   dailyAt điểm danh tự bật SAU khi sảnh vào xong (bật cùng lúc thì lớp phủ che mất cả cú vào sảnh).
//   pauseAt QUIT THIS RUN?: cc.director.pause() hoãn tới lúc hộp bung xong (pause ngay thì cú bung đứng im).
var BQ_FX_UI = {
    scrimT: 0.15, popK0: 0.55, popK1: 1.04, popT1: 0.15, popT2: 0.08, outT: 0.12, outK: 0.85, busyT: 0.3,
    itemAt: 0.12, itemGap: 0.06, itemT: 0.22, itemK0: 0.6,
    stampSteps: [1.32, 1.12, 0.95, 1.03, 1], stampHold: 0.045,
    bestSteps: [1.7, 1.35, 1.1, 0.95, 1.03, 1], bestHold: 0.055,
    grpT: 0.32, grpGap: 0.055,
    grp: { drop: [0.92, 0, 150], pop: [0.6, 0, 0], rise: [0.94, 0, -70], left: [0.96, -120, 0],
           right: [0.96, 120, 0] },
    walletAt: 0.25,
    breathK: 1.05, breathT: 0.7,
    shineGap: 2.8, shineT: 0.5, shineOp: 170, shineRot: 22,
    flashIn: 0.08, flashOut: 0.38, flashOp: 150, logoFlashGap: 4.6,
    ringT: 0.55, ringFrom: 0.3, ringTo: 1.25, ringOp: 200,
    burstN: 8, burstR: 150, sparkSize: 30,
    twkT: 0.75, twkGap: 0.42, twkSize: 24, twkAt: 0.9, twkOp: 235,
    countT: 0.55, countSteps: 10,
    dotK: 1.3, dotT: 0.45,
    chaseT: 0.07, chaseRest: 1.1,
    cometGap: 5.5, cometT: 1.6,
    todayT: 0.55, todayOp: [70, 220],
    dailyAt: 0.75, pauseAt: 0.62
};

// ════════════════════════════════════════════════════════════════════
// BÀN THỬ — cheat + máy tự chơi
// ════════════════════════════════════════════════════════════════════
/**
 * Cùng khuôn với GW_CHEAT bên Galaxy Wing, và vì cùng khuôn nên cùng một cái
 * bẫy: PHẢI để `on: false` trước khi publish. Một cờ duy nhất khoá tất cả —
 * mọi nhánh cheat đều đi qua BQ_CHEAT.on nên chỉ cần hạ một chỗ.
 *
 * Vì sao cần: đường vô tận chỉ đổi mặt sau 25 lượt (một chương), mà một lượt
 * chơi tay mất 8-15 giây. Muốn nhìn thấy chương thứ tư thì phải ngồi bắn 100
 * lượt — không kiểm được bằng tay, và cái đáng sợ nhất (rò node, sập giữa ván)
 * lại chỉ lộ ra sau hàng trăm lượt.
 *
 *   soak       máy tự ngắm, tự bắn, tự chơi lại. Bật cái này là bật cả `on`.
 *   soakSpeed  chạy N BƯỚC MÔ PHỎNG mỗi khung hình. KHÔNG phải nhân dt: bóng
 *              đi 900 px/s, nhân dt lên 4 lần là mỗi bước nhảy 60 px và bóng
 *              xuyên qua gạch — bộ soak sẽ "chứng minh" một cái sân không có
 *              thật. Chạy nhiều bước dt thật thì vật lý y hệt lúc chơi tay.
 *   immortal   tường chạm vạch chết thì dọn sạch phần quá vạch và chơi tiếp,
 *              thay vì mở popup quảng cáo (soak không bấm được quảng cáo).
 *   startTurn  bơm thẳng số lượt để nhảy tới gần một cột mốc chương.
 *   gems       cộng kim cương lúc vào ván, để thử cửa hàng booster.
 */
var BQ_CHEAT = {
    on:        false,
    soak:      false,
    soakSpeed: 4,
    immortal:  true,
    startTurn: 0,
    gems:      0
};

/** Máy có đang tự chơi không. Một cổng duy nhất, xem BQ_CHEAT. */
function bqSoak() {
    return !!(BQ_CHEAT.on && BQ_CHEAT.soak);
}

// ── Lưới ────────────────────────────────────────────────────────────
var BQ_COLS      = 7;
var BQ_SIDE_PAD  = 26;   // lề trái/phải của sân
var BQ_TOP_PAD   = 120;  // chừa chỗ HUD phía trên
var BQ_FLOOR_PAD = 118;  // chỗ đứng của bệ phóng, tính từ đáy màn

// Gạch nhỏ hơn ô lưới một chút để giữa các viên có khe — không có khe thì cả
// bức tường đọc thành một mảng đặc, không thấy được chỗ nào sắp vỡ.
var BQ_BLOCK_INSET = 3;

// ── Bóng ────────────────────────────────────────────────────────────
/**
 * Bán kính bóng, đơn vị màn thiết kế (bề ngang 500).
 *
 * 8 -> 11 -> 13 theo yêu cầu "bóng bắn cho to thêm 1 chút". Ba thứ phải nghĩ lại
 * cùng lúc, vì cả ba đều đọc con số này:
 *
 *  - BQAssets.BALL_TW phải to theo, nếu không hình vẫn 27 px mà vùng va chạm
 *    đã 26 px: bóng nảy trước khi chạm, đúng kiểu lỗi "trông như xuyên qua".
 *  - _substep chia bước theo bán kính; bán kính TO thì bước được phép DÀI hơn,
 *    tức rẻ hơn chứ không đắt hơn. Không có rủi ro xuyên gạch ở đây.
 *  - Ô lưới rộng 64 (500 - 2*26 chia 7), đường kính 26 vẫn lọt thoải mái qua
 *    khe giữa hai viên gạch (khe hở 6 px + nửa ô trống hai bên), nên không có
 *    thế cờ nào bị chặn cứng vì bóng to. Đừng đẩy quá 14: từ 15 trở lên đường
 *    kính 30 bắt đầu ăn gần hết khe giữa hai viên và bóng hay bị "kẹp".
 */
var BQ_BALL_R      = 13;
var BQ_BALL_SPEED  = 900;   // px/giây
// Giây giữa hai quả rời bệ. KHÔNG dùng thẳng — đi qua bqBallGap(n).
var BQ_BALL_GAP    = 0.055;
// Cả băng đạn phải rời bệ trong bấy nhiêu giây. Nhân cứng 0.055 với số bóng thì
// 150 quả mất hơn 8 giây chỉ để xuất phát, mà BQ_TURN_LIMIT có 13 giây — lượt
// hết giờ trước khi quả cuối kịp chạm gạch. Giãn cách phải co lại khi băng dài.
var BQ_BALL_GAP_TOTAL = 2.6;

/** Giãn cách rời bệ cho băng `n` quả: giữ nhịp 0.055 khi băng ngắn, co dần khi dài. */
function bqBallGap(n) {
    if (n <= 1) return 0;
    return Math.min(BQ_BALL_GAP, BQ_BALL_GAP_TOTAL / n);
}
// Khởi đầu tặng luôn 3 bóng thay vì 1. Một quả bóng ở màn 1 làm người mới thua
// oan trước khi kịp hiểu luật; ba quả đủ để một cú ngắm tử tế dọn được vài viên
// và tạo hưng phấn "mình làm được" ngay lượt đầu.
var BQ_BALLS_START = 3;
// Trần số bóng. 60 là con số đã gây ra cả một lớp bệnh: máu gạch leo mãi còn hoả
// lực thì đứng lại, nên từ khoảng lượt 95 ván nào cũng chết y hệt nhau (xem
// bqBlockHp). Nâng lên 150 — không phải để "cho nhiều", mà để cái trần thôi là
// thứ quyết định ván đấu. Nó vẫn tồn tại vì băng đạn còn phải vẽ và mô phỏng,
// và vì bqBallGap phải nhét vừa cả băng vào một lượt 13 giây.
var BQ_BALLS_MAX   = 150;

/**
 * Máu một viên gạch không được vượt quá bấy nhiêu lần số bóng đang có.
 *
 * Đặt 1.0: một băng đạn ngắm gọn vào một viên thì luôn đủ sức phá nó. Đó là lời
 * hứa tối thiểu của thể loại này — người chơi thua vì ngắm dở hoặc vì tường
 * đông quá, KHÔNG bao giờ vì con số trên viên gạch nằm ngoài tầm với.
 */
var BQ_HP_PER_BALL = 1.0;

// Hết bấy nhiêu giây trong một lượt thì bóng bị hút mạnh về đáy. Không có cái
// này thì thỉnh thoảng một quả kẹt trong hốc và người chơi ngồi đợi mãi.
var BQ_TURN_LIMIT  = 13;

// Góc ngắm bị chặn hai đầu: gần phương ngang quá thì bóng nảy đi nảy lại giữa
// hai vách mà không lên tới gạch nào.
var BQ_AIM_MIN_DEG = 14;

// ── Vật phẩm ────────────────────────────────────────────────────────
/**
 * Bán kính vùng nhặt của MỌI vật phẩm.
 *
 * 15 -> 20 đi kèm việc phóng to hình (BQAssets.ITEM_TW 34 -> 46). Hai số này
 * BUỘC phải đi cùng nhau: vùng nhặt nhỏ hơn hình thì bóng bay xuyên qua giữa
 * viên đồ mà không ăn được — người chơi thấy quả bóng chạm hẳn vào cái vòng
 * xanh rồi đi tiếp, và không có cách nào đoán ra vì sao.
 *
 * 46/2 = 23 hơi lớn hơn 20 một chút là CỐ Ý: quầng sáng trong suốt quanh mép
 * ảnh gốc chiếm chừng ba pixel mỗi bên, nên phần ĐẶC nhìn thấy được rơi đúng
 * vào bán kính 20.
 */
var BQ_PICK_R = 20;

// Bốn vật phẩm nhặt được. Chúng KHÔNG nảy bóng và không có máu — chạm là ăn.
//   plus   +1 bóng                 (vòng xanh dấu cộng)
//   ball3  +3 bóng                 (ba chấm tím)
//   bolt   x2 sát thương 2 lượt    (tia sét vòng đỏ)
//   gem    đẩy tường lên 1 hàng    (viên kim cương xanh) — VÀ cộng ví,
//          xem BQ_GEM_PICK bên dưới: đây là nguồn kim cương chính của game.
// Tên phải khớp BQAssets.makeItem và nhánh trong _takeItem.
var BQ_ITEM_KINDS = ['plus', 'ball3', 'bolt', 'gem'];

// Sát thương mỗi cú chạm khi đang có bolt, và bolt kéo dài mấy lượt.
//
// x2 chứ không x3: x3 làm một lượt có bolt xoá gần hết sân, và lượt sau tụt lại
// mức thường thì cảm giác là "bị lấy mất đồ" chứ không phải "vừa được thưởng".
//
// BQ_BOLT_TURNS đếm theo cách _endTurn trừ dần: ăn bolt giữa lượt T thì hưởng
// nốt phần còn lại của lượt T, rồi trọn lượt T+1 — tức khoảng một lượt rưỡi
// thật. Số hiện trên HUD sau đó ("POWER x2 - 1 TURN") là số lượt ĐẦY ĐỦ còn lại,
// nên nó không nói dối.
//
// Không tăng lên 3: bolt rơi ở khoảng 16% số hàng từ lượt 14 (xem bqExtraItem),
// tức trung bình 6 lượt một viên. Dài 3 lượt là gần một nửa ván lúc nào cũng có
// x2 — thứ gì bật gần như suốt thì thôi không còn là phần thưởng nữa, nó chỉ là
// bảng máu gạch bị chia đôi.
var BQ_BOLT_DMG   = 2;
var BQ_BOLT_TURNS = 2;

// Mốc gạch: cứ phá bấy nhiêu viên trong MỘT ván thì được thêm một quả bóng.
//
// Đây là mục tiêu ngắn hạn duy nhất trong ván — trước kia người chơi chỉ có mỗi
// con số lượt tăng dần, không có gì để đuổi theo giữa hai lần rơi vật phẩm.
// 30 viên rơi vào khoảng 2-4 lượt chơi tốt: đủ gần để luôn thấy thanh tiến độ
// nhúc nhích, đủ xa để không thành quà phát không.
var BQ_BRICKS_PER_BALL = 30;

// Mốc combo bắt đầu hiện chữ. Dưới 5 viên một lượt là chuyện thường, khoe ra
// thì chữ nhảy suốt ván và hết thiêng.
var BQ_COMBO_MIN = 5;

// ── localStorage ────────────────────────────────────────────────────
/**
 * Kỷ lục giờ là ĐIỂM, không còn là số lượt — nên phải đổi luôn tên khoá.
 *
 * Nếu giữ nguyên 'bq_best' thì máy đang cài bản cũ vào sảnh sẽ thấy "BEST 42"
 * trong khi thang điểm mới chạy hàng nghìn: người chơi đọc thành "kỷ lục của
 * mình bị mất", và ván đầu tiên nào cũng phá kỷ lục nên còn ăn cả tiền thưởng
 * phá-kỷ-lục một cách vô nghĩa. Khoá mới thì bản cũ coi như chưa có kỷ lục —
 * đúng sự thật, vì hai con số đo hai thứ khác nhau.
 */
var BQ_BEST_KEY   = 'bq_best_score';
var BQ_CAREER_KEY = 'bq_career';

// ════════════════════════════════════════════════════════════════════
// ĐIỂM SỐ — chỉ còn một chế độ, và nó tính điểm
// ════════════════════════════════════════════════════════════════════
/**
 * Vì sao đổi từ "số lượt sống được" sang ĐIỂM.
 *
 * Số lượt là một cái đồng hồ: nó tăng đều dù chơi hay hay dở, miễn còn sống.
 * Hai người cùng sống 30 lượt thì một người phá 400 viên và một người phá 120
 * viên vẫn ra CÙNG một con số — tức con số đó không thưởng cho việc chơi giỏi.
 * Điểm thì thưởng: phá nhiều hơn, dồn combo dày hơn, đi sâu hơn đều lên điểm.
 *
 * Ba nguồn điểm, cố ý xếp theo thứ tự "khó dần":
 *
 *   BQ_PT_PER_BRICK  mỗi viên gạch vỡ. Nguồn nền, luôn chảy, cho người mới
 *                    thấy số nhảy ngay từ cú bắn đầu tiên.
 *   BQ_PT_COMBO      thưởng combo cuối lượt, chỉ tính từ BQ_COMBO_MIN trở lên.
 *                    Đây là phần thưởng cho việc NGẮM, thứ duy nhất trong game
 *                    này thật sự là kỹ năng.
 *   BQ_PT_PER_TURN   nhân với số lượt hiện tại, cộng mỗi cuối lượt. Càng đi sâu
 *                    một lượt càng đáng giá, nên đoạn cuối ván (lúc căng nhất)
 *                    cũng là đoạn nhiều điểm nhất — người chơi có lý do để cố
 *                    thêm một lượt thay vì thua cho xong.
 *
 * Cỡ số đã ước lượng: một ván 25 lượt phá ~250 viên ra khoảng 2500 + 1625
 * (thưởng lượt) + ~600 (combo) ~= 4700 điểm. Con số bốn chữ số là cố ý — nó
 * nhìn ra "điểm" ngay, không ai nhầm với số lượt nữa.
 *
 * ── ĐỢT SỬA "ĐIỂM CHƯA HIỂU TÍNH KIỂU GÌ" (task #352) ───────────────
 * Công thức cũ đúng nhưng KHÔNG NÓI RA ĐƯỢC, vì hai lý do độc lập:
 *
 *  1. Hệ số lẻ. Gạch 10, combo 5, lượt 2 — ba con số không cùng một thang nên
 *     không ai nhẩm được trong đầu "vừa rồi mình ăn bao nhiêu". Giờ cả ba đều
 *     là bội của 5 và hai cái thưởng đều là 10/5 tròn trịa, nên luật đọc lên
 *     thành đúng ba câu ngắn:
 *         moi vien gach          = 10
 *         combo tu 5 vien tro len = 10 x so vien
 *         song het luot thu n     = 5 x n
 *
 *  2. Không có chỗ nào NÓI. Giờ điểm được tách làm ba sổ (_ptBricks, _ptCombo,
 *     _ptTurns bên GameLayer), mỗi cú cộng bay một dòng "+n" lên cạnh con số,
 *     và bảng tổng kết in nguyên ba dòng "so luong x he so = diem".
 *
 * Nâng hệ số thưởng (5→10 và 2→5) không phải để lạm phát điểm: nó kéo phần
 * THƯỞNG lên ngang phần gạch nền, nên bắn giỏi (combo) và trụ lâu (lượt) mới
 * thật sự đáng đuổi theo. Điểm ván mẫu 3400 → ~4700, và thang kim cương bên
 * dưới đã chia lại theo mốc mới.
 */
var BQ_PT_PER_BRICK = 10;
var BQ_PT_COMBO     = 10;
var BQ_PT_PER_TURN  = 5;

/** Điểm thưởng combo của một lượt. 0 nếu lượt đó chưa đủ BQ_COMBO_MIN viên. */
function bqComboPoints(combo) {
    return (combo >= BQ_COMBO_MIN) ? combo * BQ_PT_COMBO : 0;
}

/** Điểm thưởng "sống hết lượt thứ n". */
function bqSurvivePoints(turn) {
    return Math.max(1, turn) * BQ_PT_PER_TURN;
}

/** Điểm thưởng cuối lượt: sống thêm một lượt + combo của lượt đó. */
function bqTurnPoints(turn, combo) {
    return bqSurvivePoints(turn) + bqComboPoints(combo);
}

// ════════════════════════════════════════════════════════════════════
// KIM CƯƠNG — một loại tiền duy nhất, và nó CÓ CHỖ TIÊU
// ════════════════════════════════════════════════════════════════════
/**
 * Trước bản này game có ví COIN, và chỗ tiêu duy nhất là sáu bộ skin bóng. Bỏ
 * skin đi (yêu cầu #124) thì coin thành một con số chạy lên mãi mà không mua
 * được gì — tệ hơn cả không có tiền, vì nó hứa một cửa hàng không tồn tại.
 *
 * Nên gộp làm MỘT loại tiền, và lấy KIM CƯƠNG vì game vốn đã có viên kim cương
 * nhặt trong bàn (bq_gem.png) mà viên đó cũng chưa dẫn tới đâu.
 *
 * Ví cũ không mất: BQProfile vẫn đọc trường `coins` trong localStorage và coi
 * đó là kim cương (xem chú thích ở đó). Thang giá bên dưới giữ nguyên cỡ của
 * thang coin cũ nên số dư cũ vẫn đúng nghĩa.
 *
 * ── ĐỢT SỬA "CUỐI VÁN ÍT KIM CƯƠNG QUÁ" (task #356) ─────────────────
 * Neo cũ là 80/ván, dựng theo BlockBlastDefs.js. Neo đó SAI ngay từ đầu với
 * game này, vì nó đo nhầm cái phải đo: kim cương ở đây không phải điểm thưởng
 * trang trí mà là NHIÊN LIỆU của ván sau. Ba món trong cửa hàng đều là hàng
 * TIÊU HAO, dùng một ván là hết (xem BQ_BOOSTERS), nên một ván phải kiếm đủ
 * tiếp đạn cho ván kế — nếu không thì cửa hàng chỉ mở được sau mỗi ba ván và
 * người chơi không bao giờ thấy booster của mình chạy.
 *
 * Neo MỚI: một ván thường (25 lượt) ra khoảng 230 kim cương, tức mua được
 * ammo (60) + power (110) và còn dư, hoặc một shield (180).
 *
 *   ván mẫu ~4700 điểm chia 30      = 156
 *   qua chương 1 (bqChapterGems)    =  60
 *   nhặt ~1 viên trong bàn          =  20
 *                                     ───
 *                                     236
 *
 * Cả ba số dưới đây đều được nới, không chỉ một: chia nhỏ hơn (50→30) nâng
 * phần thu nhập theo KỸ NĂNG, thưởng kỷ lục gấp đôi (30→60) để ván hay có
 * thêm lý do, và viên nhặt trong bàn lên 20 cho nó bằng đúng một phần ba món
 * rẻ nhất — nhặt được một viên là thấy nó đáng cúi xuống nhặt.
 */
var BQ_GEM_PER_POINT  = 30;   // bao nhiêu điểm ra một viên kim cương
var BQ_GEM_BEST_BONUS = 60;   // phá kỷ lục thưởng thêm
var BQ_GEM_PICK       = 20;   // mỗi viên kim cương nhặt được trong bàn

function bqRunGems(score, isBest) {
    var g = Math.floor(Math.max(0, score || 0) / BQ_GEM_PER_POINT);
    if (isBest) g += BQ_GEM_BEST_BONUS;
    return g;
}

/**
 * Ba món tiêu kim cương.
 *
 * Đều là HÀNG TIÊU HAO mua từng lượt dùng và tự nạp vào ván KẾ TIẾP, không phải
 * chỉ số vĩnh viễn. Lý do giống hệt Block Rush: có đường mua thành mạnh hơn hẳn
 * thì đường cong độ khó (vốn tự cân theo hoả lực, xem bqBlockHp) mất nghĩa, và
 * kỷ lục điểm trở thành bảng xếp hạng xem ai tiêu nhiều tiền hơn.
 *
 * GIÁ neo vào thu nhập MỘT ván (~80). Thứ tự giá theo đúng thứ tự sức mạnh:
 *
 *   ammo   60  +5 bóng lúc vào ván (3 -> 8). Chỉ rút ngắn đoạn mở màn nhạt
 *              nhất; tới lượt 15 thì mốc gạch đã tự phát bấy nhiêu quả rồi.
 *              Rẻ nhất vì nó không cứu được ai ở đoạn khó.
 *   power  110 x2 sát thương trong 3 lượt ĐẦU. Mạnh hơn ammo vì nó vừa phá
 *              nhanh vừa nuôi mốc gạch, nhưng vẫn hết hạn sớm.
 *   shield 180 một lần cứu: tường chạm vạch chết thì bị đẩy lên 3 hàng thay vì
 *              thua. Đắt gấp ba ammo là có chủ ý — đây là món DUY NHẤT đổi
 *              được kết cục một ván, và nếu nó rẻ thì người chơi mua nó thay
 *              vì ngắm cho tử tế.
 *
 * `ico` là tên vật phẩm trong BQAssets.makeItem, để cửa hàng dùng ĐÚNG ảnh gốc
 * chứ không vẽ tay icon mới.
 */
var BQ_BOOSTERS = [
    { id: 'ammo',   name: 'EXTRA BALLS', cost: 60,  ico: 'ball3',
      note: 'START WITH +5 BALLS' },
    { id: 'power',  name: 'FIRST STRIKE', cost: 110, ico: 'bolt',
      note: 'DAMAGE x2 FOR 3 TURNS' },
    // Ghi chú GIỮ NGẮN. Quầy booster ở sảnh giờ là ba hàng ngang rộng 468 đơn vị
    // (xem BrickQuestLobby._boosterRow) nên chỗ không còn là ràng buộc như hồi
    // thẻ dọc rộng ~150; nhưng cột chữ chỉ chiếm ~300 đơn vị trước khi đụng cột
    // "đang có" và cột giá, nên một dòng dài quá 30 ký tự vẫn tràn sang chúng.
    { id: 'shield', name: 'SAFETY NET',  cost: 180, ico: 'gem',
      note: 'SURVIVE DEATH LINE ONCE' }
];

function bqBoosterDef(id) {
    for (var i = 0; i < BQ_BOOSTERS.length; i++) {
        if (BQ_BOOSTERS[i].id === id) return BQ_BOOSTERS[i];
    }
    return null;
}

// Số bóng cộng thêm / số lượt x2 / số hàng được đẩy lên, của ba món trên.
// Tách hằng số ra khỏi bảng vì lớp game đọc chúng ở ba chỗ khác nhau, mà đọc
// qua bqBoosterDef('ammo').bonus thì mỗi chỗ lại phải phòng trường hợp null.
var BQ_BOOST_AMMO   = 5;
var BQ_BOOST_POWER  = 3;
var BQ_BOOST_SHIELD = 3;

/**
 * Số hàng có sẵn trên sân lúc bắt đầu một ván.
 *
 * Tên cũ là BQ_LEVEL_SEED_ROWS vì chế độ LEVEL phải trừ nó đi khi chấm sao.
 * Chế độ đó không còn, nên đổi về đúng tên việc nó làm.
 */
var BQ_SEED_ROWS = 3;

// ════════════════════════════════════════════════════════════════════
// CHƯƠNG — cắt đường vô tận thành từng chặng
// ════════════════════════════════════════════════════════════════════
/**
 * Chế độ vô tận trước đây là một đường thẳng không mốc: chơi tới lúc thua, hết.
 * Con số lượt tăng dần là thứ DUY NHẤT nhúc nhích, mà một con số thì không phải
 * là một cái đích.
 *
 * Cắt thành chương giải đúng việc đó: cứ 25 lượt là một chương, qua chương thì
 * có bảng CHAPTER CLEAR, có kim cương, và NỀN ĐỔI TÔNG. Đổi tông nền là phần quan
 * trọng nhất — nó làm người chơi NHÌN THẤY mình đã đi được bao xa, thứ mà con số
 * lượt không làm được.
 *
 * 25 lượt: một lượt chơi tốt mất 8-15 giây, nên một chương rơi vào khoảng 4-6
 * phút. Ngắn hơn thì bảng tổng kết bật ra liên tục làm đứt mạch chơi; dài hơn
 * thì phần lớn người chơi thua trước khi kịp thấy chương thứ hai.
 */
var BQ_CHAPTER_LEN = 25;

/**
 * Tên và tông nền từng chương. Tông đi từ xanh đêm (yên) sang tím, đỏ, rồi trắng
 * lạnh (căng) — cùng chiều với độ khó, nên màu nền tự nó đã là một cái đồng hồ
 * đo độ nguy hiểm.
 *
 * Hết bảng thì quay vòng nhưng tên chương vẫn đánh số tiếp (xem bqChapter), nên
 * người đi xa không bao giờ thấy "CHAPTER 1" lần thứ hai.
 *
 * Chuỗi thuần ASCII: font trong bundle chỉ có glyph ASCII.
 */
var BQ_CHAPTERS = [
    { name: 'MIDNIGHT',  top: [14, 18, 44],  bot: [30, 36, 74] },
    { name: 'DEEP BLUE', top: [10, 30, 58],  bot: [22, 58, 96] },
    { name: 'VIOLET',    top: [34, 16, 56],  bot: [64, 32, 96] },
    { name: 'EMBER',     top: [58, 20, 30],  bot: [96, 40, 40] },
    { name: 'SUNSET',    top: [66, 34, 18],  bot: [110, 62, 28] },
    { name: 'TOXIC',     top: [20, 48, 26],  bot: [36, 84, 44] },
    { name: 'FROST',     top: [28, 44, 56],  bot: [56, 82, 100] },
    { name: 'CRIMSON',   top: [56, 12, 20],  bot: [104, 24, 36] }
];

/**
 * Thời gian nền chuyển từ tông chương cũ sang tông chương mới, giây.
 *
 * 0,6 giây là quãng vừa đủ để mắt BẮT ĐƯỢC là màu đang đổi. Đổi tức thì thì
 * người chơi chỉ thấy "màn hình chớp một cái", không đọc ra là một cột mốc; đổi
 * chậm hơn thì nó còn đang chuyển trong lúc hàng gạch mới đã tụt xuống, hai
 * chuyển động chồng nhau thành ra rối.
 */
var BQ_TONE_FADE = 0.6;

/** Số thứ tự chương (bắt đầu từ 1) của lượt `turn`. */
function bqChapter(turn) {
    return Math.floor(Math.max(0, turn) / BQ_CHAPTER_LEN) + 1;
}

/** Định nghĩa tông nền của chương thứ `ch` (1-based), quay vòng khi hết bảng. */
function bqChapterDef(ch) {
    var i = (Math.max(1, ch) - 1) % BQ_CHAPTERS.length;
    return BQ_CHAPTERS[i];
}

/**
 * Kim cương thưởng khi qua chương thứ `ch`.
 *
 * Tăng dần chứ không phẳng: chương 5 khó hơn chương 1 rất nhiều, trả cùng một
 * giá thì người chơi giỏi bị thiệt. Chặn trần ở 400 để một ván marathon không
 * in ra vô hạn tiền — món đắt nhất trong cửa hàng chỉ 180, nên một chương đã
 * mua được một món và cái trần chỉ để chặn trường hợp cực đoan.
 */
function bqChapterGems(ch) {
    return Math.min(400, 60 + (Math.max(1, ch) - 1) * 45);
}

// ════════════════════════════════════════════════════════════════════
// ĐƯỜNG CONG ĐỘ KHÓ
// ════════════════════════════════════════════════════════════════════

/**
 * Máu một viên gạch thường ở lượt thứ `turn`. Hai bậc: thường và dày.
 *
 * ĐƯỜNG CONG BÁM BẢN GỐC (Bricks Breaker Quest, com.mobirix.swipebrick2).
 * Khảo sát assets/map/gamedata_savelv.txt của bản gốc: chỉ số độ khó mỗi màn đi
 * 54 (s1) -> 59 (s10) -> 62 (s50) -> 70 (s100) -> 95 (s500) -> 107 (s9000). Tức
 * mười màn đầu GẦN NHƯ PHẲNG (+5 trên 10 màn), rồi mới dốc thoai thoải. Đó chính
 * là bí quyết giữ người mới của bản gốc: không phải "buff sốc rồi rơi", mà là
 * ĐỘ KHÓ ĐI NGANG rất lâu ở đầu.
 *
 * Ở đây HP là của MỘT viên (bản gốc rải tổng-HP ra ~70 viên); nên số tuyệt đối
 * nhỏ hơn nhiều, nhưng GIỮ ĐÚNG hình dạng: phẳng ~10 lượt đầu rồi tăng tuyến tính
 * thoải. Chế độ vô tận nên vẫn phải khó dần, chỉ là dốc nhẹ hơn công thức cũ.
 *
 * ─────────────────────────────────────────────────────────────────────
 * THAM SỐ `balls` LÀ THỨ QUAN TRỌNG NHẤT Ở ĐÂY, và nó vào sau vì lỗi.
 *
 * Bản trước chỉ có (turn, thick). Máu leo tuyến tính mãi mãi, còn số bóng lại
 * đụng trần cứng BQ_BALLS_MAX. Hai đường đó cắt nhau: bộ soak chạy tới lượt 251
 * thì gạch 174 máu trong khi người chơi có đúng 60 bóng — nghĩa là từ khoảng
 * lượt 95 trở đi MỘT VIÊN GẠCH KHÔNG THỂ VỠ dù bắn trọn băng đạn. Tường cứ thế
 * tụt xuống và ván nào cũng chết y một kiểu, không do người chơi dở. Đây đúng
 * là cái "gạch không phá được, cứ rơi xuống dần" mà chủ dự án kể.
 *
 * Chữa bằng cách buộc máu gạch vào HOẢ LỰC HIỆN CÓ chứ không vào đồng hồ lượt:
 * không viên nào được dày quá `balls * BQ_HP_PER_BALL`. Chỉ số này tự cân —
 * người chơi khá thì phá nhiều, được nhiều bóng, gặp gạch dày hơn; người chơi
 * đuối thì gạch cũng chùng theo. Cái trần vẫn cho gạch dày lên mãi (vì số bóng
 * lên mãi), nhưng không bao giờ vượt khỏi tầm với.
 *
 * Dốc muộn cũng hạ 0.7 -> 0.45/lượt: bóng chỉ mọc thêm ~0.15 quả/lượt, để máu
 * chạy nhanh gấp năm lần nguồn cung thì trần ở trên phải gánh liên tục, mà một
 * chỉ số lúc nào cũng chạm trần thì hết là đường cong.
 */
function bqBlockHp(turn, thick, balls) {
    var base;
    if (turn <= 1)       base = 1;   // màn 1: gạch một máu, vỡ tức thì
    else if (turn <= 3)  base = 2;   // màn 2-3: vẫn hai máu, cú nào cũng thấy vỡ
    else if (turn <= 6)  base = 3;   // màn 4-6: đi ngang, chưa dốc
    else if (turn <= 10) base = 4 + Math.floor((turn - 7) / 2);  // 4..5, còn thoải
    else                 base = 6 + Math.floor((turn - 10) * 0.45); // dốc thoải
    if (thick) base = Math.round(base * 2.1) + 1;

    // Trần theo hoả lực. Gọi thiếu `balls` (code cũ, hoặc chỗ chỉ muốn xem đường
    // cong trần trụi) thì bỏ qua trần thay vì kẹp về 0.
    if (balls > 0) {
        var cap = Math.round(balls * BQ_HP_PER_BALL);
        if (thick) cap = Math.round(cap * 1.6);   // gạch dày vẫn được phép dày hơn
        if (base > cap) base = cap;
    }
    return Math.max(1, base);
}

/**
 * Bao nhiêu ô trong một hàng có gạch. Thưa lúc đầu, dày dần, chừa lối cho bóng.
 *
 * Bản gốc (chế độ N) sân màn 1 lấp ~54% số ô, đi khá ngang những màn đầu. Ở đây
 * cho THƯA HƠN gốc lúc mở màn (0.22) rồi bò lên trần ~0.62 — vừa dễ hơn gốc cho
 * người mới, vừa giữ được "đi ngang lâu" của gốc (giữ nguyên mức tới tận màn ~10).
 */
function bqRowFill(turn) {
    if (turn < 2)   return 0.22;
    if (turn < 5)   return 0.30;
    if (turn < 10)  return 0.40;   // giữ ngang suốt khúc đầu, bám độ phẳng của gốc
    if (turn < 22)  return 0.50;
    if (turn < 45)  return 0.58;
    return 0.62;
}

/** Xác suất một ô là gạch tam giác. Tam giác đổi hướng bóng nên là thứ làm sân "sống". */
function bqTriChance(turn) {
    if (turn < 5) return 0;   // hoãn tới sau màn 4: màn đầu chỉ có ô vuông cho dễ đọc
    return Math.min(0.26, 0.06 + turn * 0.006);
}

/**
 * Xác suất một hàng có gạch đặc biệt (laser/bom).
 *
 * Bản gốc rải gạch đặc biệt đều tay chứ KHÔNG buff sốc màn đầu — bí quyết giữ
 * người của nó là độ khó đi ngang lâu (xem bqBlockHp), không phải quà dồn dập.
 * Nên ở đây chỉ nhỉnh nhẹ ở khúc đầu (0.28) cho người mới thỉnh thoảng được một
 * cú quét sạch hàng "đã tay", rồi về đường cong thường — vừa vui vừa không loãng.
 */
function bqSpecialChance(turn) {
    if (turn < 2)  return 0;
    if (turn < 6)  return 0.28;
    return Math.min(0.42, 0.10 + turn * 0.008);
}

/**
 * Xác suất một hàng có khối thép.
 *
 * ══ ĐÂY LÀ CHỖ TỪNG LÀM HỎNG CẢ GAME, ĐỌC KỸ TRƯỚC KHI SỬA ══
 *
 * Bản cũ: thép là khối VĨNH VIỄN không phá được. Bóng nảy ra, laser bỏ qua, bom
 * bỏ qua, hồi sinh chỉ dọn hàng đã quá vạch. Nghĩa là một viên thép sinh ra ở
 * hàng 0 sẽ trôi xuống đúng maxRows lượt rồi chạm vạch chết, và KHÔNG có nước đi
 * nào ngăn được. maxRows đo được là 12 (máy 20:9) tới 9 (máy 16:9), thép bắt đầu
 * rơi từ lượt 16 — tức mọi ván đều bị chốt cứng ở khoảng lượt 25-30.
 *
 * Chạy mô phỏng 10 ván với người chơi máy (thử 20 góc mỗi lượt, chọn góc phá
 * nhiều nhất) trên đúng bộ toán va chạm này: chết ở lượt 30,32,33,37,41,41,43,
 * 44,45,55 — và 10/10 ván, ô nằm trên vạch chết lúc thua LÀ THÉP. Bỏ hẳn thép
 * ra thì cũng người chơi đó sống qua lượt 90 ở cả 6/6 ván. Vậy thép không phải
 * một trong các nguyên nhân, nó là NGUYÊN NHÂN DUY NHẤT.
 *
 * Tệ hơn cả việc thua: người chơi không hiểu vì sao. Thép không có số máu, không
 * đổi màu, không nứt — bắn vào nó 866 lần trong một ván (số đếm được từ mô phỏng)
 * mà không có phản hồi nào nói "đừng bắn nữa, vô ích".
 *
 * Cách sửa KHÔNG phải là nới số cho dễ. Thép giờ CÓ HẠN DÙNG: nó đeo một con số
 * đếm ngược theo lượt, hết hạn thì tự gỉ và vỡ ra. Xem bqSteelLife: hạn luôn nhỏ
 * hơn maxRows vài hàng, nên một viên thép VỀ MẶT TOÁN HỌC không bao giờ xuống
 * tới được vạch chết. Kèm theo đó bom và laser giờ phá được thép (xem _clearRow /
 * _clearCol / _clearAround) — luật đầy đủ là "bóng không phá nổi thép, nhưng
 * thuốc nổ thì được, và để lâu thì nó tự gỉ".
 *
 * Vì thép hết là vật cản tạm chứ không còn là án tử, cho nó xuất hiện SỚM hơn và
 * DÀY hơn bản cũ: nó thành thứ làm sân sinh động chứ không phải thứ giết người.
 */
function bqSteelChance(turn) {
    if (turn < 8) return 0;
    return Math.min(0.36, (turn - 8) * 0.02);
}

/**
 * Thép sống được mấy lượt, tính theo maxRows của MÁY ĐANG CHẠY.
 *
 * Trừ đi 3 chứ không phải trừ 1: phải còn khoảng đệm để viên thép gỉ xong hẳn
 * rồi mới tới lượt hàng đó chạm vạch, chứ không phải gỉ đúng lúc chạm. maxRows
 * đổi theo tỉ lệ màn (12 trên máy 20:9, 9 trên 16:9, và chỉ 5 trên khung 4:3 nếu
 * có máy nào không xoay được) — nên KHÔNG được đóng cứng một con số ở đây, đó
 * chính là kiểu sai đã sinh ra lỗi cũ.
 *
 * Trần 5: dài hơn nữa thì trên máy màn dài viên thép nằm lì gần hết ván.
 * Sàn 2: ngắn hơn nữa thì chưa kịp đọc con số nó đã biến mất.
 */
function bqSteelLife(maxRows) {
    var life = maxRows - 3;
    if (life > 5) life = 5;
    if (life < 2) life = 2;
    return life;
}

/**
 * Vật phẩm PHỤ của một hàng (ngoài viên +1 bóng vốn rơi theo nhịp cố định).
 *
 * Mỗi hàng nhiều nhất MỘT viên phụ. Cho rơi nhiều hơn thì số ô trống bị vật phẩm
 * chiếm hết, mật độ gạch thật tụt xuống dưới mức bqRowFill vừa quyết định, và cả
 * đường cong độ khó nói dối.
 *
 * Ba mốc mở khoá lệch nhau để người chơi gặp từng thứ một và kịp hiểu từng thứ:
 *   lượt 8+  bolt  — đúng lúc máu gạch bắt đầu dốc, cần cú đấm mạnh
 *   lượt 12+ ball3 — khi đàn bóng đã đủ đông để thêm 3 quả là thấy khác biệt
 *   lượt 14+ gem   — khi tường bắt đầu dày và việc lùi tường mới có giá trị
 */
function bqExtraItem(turn) {
    var roll = Math.random();
    if (turn >= 14 && roll < 0.10) return 'gem';
    if (turn >= 12 && roll < 0.26) return 'ball3';
    if (turn >= 8  && roll < 0.42) return 'bolt';
    return null;
}

/**
 * Bậc màu (0..10) của gạch theo máu.
 *
 * Thang LOGARIT chứ không tuyến tính. Máu đi từ 1 tới vài trăm trong một ván;
 * chia đều 11 bậc thì hai phần ba ván chỉ thấy đúng một màu. Log2 cho ra mỗi lần
 * gấp đôi máu là nhích một bậc rưỡi — mắt đọc được suốt ván.
 */
function bqHpColor(hp) {
    if (hp <= 1) return 0;
    return Math.max(0, Math.min(10, Math.round(Math.log(hp) / Math.LN2 * 1.5)));
}

// ════════════════════════════════════════════════════════════════════
// TOÁN VA CHẠM
// ════════════════════════════════════════════════════════════════════

/**
 * Bóng tròn gặp ô chữ nhật thẳng trục.
 *
 * Trả về null nếu không chạm, hoặc {nx, ny, depth} — pháp tuyến ĐÃ chuẩn hoá,
 * hướng từ ô ra phía bóng, kèm độ lún.
 *
 * Cách làm: tìm điểm gần bóng nhất trên ô (kẹp toạ độ vào biên ô). Nếu tâm bóng
 * ở NGOÀI ô thì pháp tuyến là vector từ điểm đó tới tâm. Nếu tâm đã lọt VÀO
 * trong ô — xảy ra khi bóng đi nhanh và bước mô phỏng còn thô — thì đẩy ra theo
 * cạnh gần nhất, vì lúc đó vector kia bằng 0 và không chỉ được hướng nào.
 */
function bqCircleBox(cx, cy, r, bx, by, hw, hh) {
    var qx = Math.max(bx - hw, Math.min(cx, bx + hw));
    var qy = Math.max(by - hh, Math.min(cy, by + hh));
    var dx = cx - qx, dy = cy - qy;
    var d2 = dx * dx + dy * dy;

    if (d2 > r * r) return null;

    if (d2 > 1e-9) {
        var d = Math.sqrt(d2);
        return { nx: dx / d, ny: dy / d, depth: r - d };
    }

    // Tâm nằm trong ô: chọn cạnh phải đẩy ra ít nhất.
    var left   = (cx - (bx - hw));
    var right  = ((bx + hw) - cx);
    var down   = (cy - (by - hh));
    var up     = ((by + hh) - cy);
    var m = Math.min(left, right, down, up);
    if (m === left)  return { nx: -1, ny: 0, depth: left  + r };
    if (m === right) return { nx:  1, ny: 0, depth: right + r };
    if (m === down)  return { nx: 0, ny: -1, depth: down  + r };
    return { nx: 0, ny: 1, depth: up + r };
}

/**
 * Pháp tuyến CẠNH HUYỀN của bốn dáng tam giác, trong hệ y hướng lên.
 *
 * Tên dáng đặt theo GÓC VUÔNG, đo từ alpha bốn góc của ảnh gốc lúc trích:
 *   'bl' góc vuông dưới-trái  — huyền nối trên-trái với dưới-phải
 *   'br' góc vuông dưới-phải  — huyền nối dưới-trái với trên-phải
 *   'tr' góc vuông trên-phải  — huyền nối trên-trái với dưới-phải
 *   'tl' góc vuông trên-trái  — huyền nối dưới-trái với trên-phải
 *
 * Pháp tuyến hướng RA NGOÀI phần đặc.
 */
var BQ_TRI_N = {
    bl: { nx:  0.7071, ny:  0.7071 },
    br: { nx: -0.7071, ny:  0.7071 },
    tr: { nx: -0.7071, ny: -0.7071 },
    tl: { nx:  0.7071, ny: -0.7071 }
};

/**
 * Bóng gặp gạch tam giác.
 *
 * Thử cạnh huyền trước: tính khoảng cách có dấu từ tâm bóng tới đường huyền.
 * Nếu bóng đang ở phía ngoài và chớm chạm thì nảy theo pháp tuyến chéo — đây mới
 * là cú nảy làm nên gạch tam giác. Ngoài ra thì coi như ô vuông, tức nảy vào hai
 * cạnh góc vuông.
 */
function bqCircleTri(cx, cy, r, bx, by, hw, hh, shape) {
    var box = bqCircleBox(cx, cy, r, bx, by, hw, hh);
    if (!box) return null;

    var n = BQ_TRI_N[shape];
    if (!n) return box;

    // Đường huyền đi qua tâm ô (đúng với tam giác vuông cân nội tiếp ô vuông),
    // nên khoảng cách có dấu chỉ là chiếu của vector tâm-tới-tâm lên pháp tuyến.
    var sd = (cx - bx) * n.nx + (cy - by) * n.ny;
    var half = (hw + hh) * 0.5 * 0.7071; // nửa bề dày ô đo dọc pháp tuyến chéo

    if (sd > -r && sd < half) {
        return { nx: n.nx, ny: n.ny, depth: r - sd + 0.5 };
    }
    return box;
}
