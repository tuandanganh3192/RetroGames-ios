/**
 * PocketSortGameLayer.js — màn chơi chính của Pocket Sort (chế độ VÔ TẬN).
 *
 * Đây là bản viết lại hoàn toàn. Bản trước dựng cho chế độ Calendar: 38 màn dựng sẵn,
 * kéo-thả coin, dọn sạch bàn là thắng. Ảnh chụp game gốc (IMG_0150..0154) cho thấy chế
 * độ CHÍNH không phải như vậy: bàn gần như trống, coin vào bàn qua nút DROP lấy từ hàng
 * chờ, và mục tiêu là leo bậc coin chứ không có vạch đích. Hai chế độ khác nhau tới mức
 * dùng chung một lớp vẽ chỉ tổ đẻ ra cờ if rối; luật chế độ Calendar vẫn còn nguyên
 * trong PocketSortDefs.js cho lần sau, còn file này chỉ phục vụ chế độ vô tận.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * BỐN QUYẾT ĐỊNH ĐÁNG GHI LẠI
 *
 * 1. CHẠM–CHẠM, KHÔNG KÉO–THẢ. Bản gốc chạm ô nguồn rồi chạm ô đích. Kéo-thả nghe tự
 *    nhiên hơn nhưng ô ở đây cao gần gấp đôi bề ngang và chồng coin che gần hết ô, nên
 *    ngón tay che đúng chỗ cần nhìn. Chạm-chạm còn cho phép đổi ý bằng cách chạm lại ô
 *    nguồn, và tutorial dạy được thành hai bước rõ ràng TAKE rồi PLACE.
 *
 * 2. SPRITE SOI GƯƠNG DỮ LIỆU. this._coins[i][k] luôn là sprite của st.slots[i][k].
 *    Mỗi nước đi: pop n sprite khỏi mảng nguồn TRƯỚC khi gọi ps2Move, push đúng mấy
 *    sprite đó sang mảng đích SAU, rồi mới chạy hoạt hình. Nhờ vậy viên coin bay trên
 *    màn hình đúng là viên coin trong dữ liệu — không dựng lại sprite, không nhấp nháy.
 *
 * 3. LƯU SAU MỖI NƯỚC ĐI, không lưu lúc thoát. Chủ dự án đã than đúng chuyện này ở
 *    Brick Quest: "đang chơi giữa chừng... thoát ra lobby cũng ko có thông số, vào chơi
 *    lại chơi lại từ đầu". Android giết activity chạy nền không báo trước, nên mọi
 *    đường đi qua _endTurn() đều gọi PSProfile.saveRun(ps2Save(st)).
 *
 * 4. RÃNH Ô VẼ BẰNG DrawNode, không dùng ps_grooves.png. File đó là một khối 371x291
 *    chứa SẴN BA cột rãnh; nhét vào một ô dọc là bóp méo. Vẽ tay thì rãnh tự khớp với
 *    `step` của bố cục, tức mỗi vạch rãnh đúng bằng một chỗ đặt coin — nhìn ô trống là
 *    đếm được còn mấy chỗ.
 *
 * Bẫy JSB đã tránh: không drawSolidPoly (drawPoly có màu nền thay thế); không setOpacity
 * trên cc.DrawNode/ccui.Text (alpha nhét vào cc.color); không kéo giãn frame có ô trong
 * suốt (nút DROP là thân đặc + viền vàng tự vẽ, KHÔNG đụng ps_btn_green_wide).
 */

// Thứ tự chồng lớp. Coin dùng PS2_Z_COIN + k nên viên đỉnh chồng (k lớn nhất, nằm THẤP
// nhất trên màn vì chồng treo từ mép trên xuống) luôn nằm trên cùng — đúng thứ mắt hiểu
// là "viên gần mình nhất, viên sắp nhấc".
var PS2_Z_TABLE  = 0;
var PS2_Z_BOARD  = 5;
var PS2_Z_GROOVE = 6;
var PS2_Z_OVL    = 10;
var PS2_Z_COIN   = 20;
var PS2_Z_TAG    = 40;
// Cọc ĐANG NHẤC nằm TRÊN CẢ NHÃN của mọi ô khác (45..54, nhãn của nó là 56).
//
// Cú nhấc 0,64 đường kính cho cọc hàng dưới thò hẳn vào lòng ô hàng trên. Coin của ô
// trên (20..29) thì bị che đúng như phải thế, nhưng NHÃN SỐ của ô trên trước đây ở 40 —
// cao hơn cả cọc đang nhấc (30..39) — nên nó nổi lên trên mặt đồng vừa nhấc. Đó chính là
// "coin 8 bị dưới số 5" trong ảnh anh gửi: đồng 8 nhấc lên, số 5 của ô trên in đè lên nó.
var PS2_Z_SEL    = 45;
var PS2_Z_FLY    = 60;
var PS2_Z_FX     = 70;
var PS2_Z_HUD    = 80;
var PS2_Z_BANNER = 90;
var PS2_Z_DIM    = 120;
var PS2_Z_TUT    = 130;
var PS2_Z_PANEL  = 140;

var PS2_UNDO_MAX = 20;

// Số thẻ nhiệm vụ dựng sẵn. Quét cả 166 màn của bảng gốc thì không màn nào quá 2 thẻ
// (135 màn 1 thẻ, 31 màn 2 thẻ), nhưng ps2StageGoals có thể gom tới 5 màn nếu bảng đổi,
// nên dựng dư một cái. Thẻ thừa chỉ ẩn đi, không tốn gì.
var PS2_GOAL_CARDS = 3;
var PS2_GOAL_GAP   = 10;
// Ba số dưới đây đọc thẳng từ ảnh nền thẻ GỐC (ps_goal_card.png = GoalCardBack2,
// 144x169), không phải ướm bằng mắt — xem chú thích chỗ dựng thẻ trong _buildHud.
// Reskin: bd/goal_card 150x167 — lòng sáng y 18..104, dải kem đáy y 108..158 (từ trên xuống):
// cùng hai mốc 0,135 / -0,296 với thẻ cũ nên hai hằng dưới giữ nguyên, chỉ đổi tỉ lệ.
var PS2_GOAL_CARD_AR = 0.898;   // 150/167
var PS2_GOAL_ICO_Y   = 0.133;   // tâm ô lõm sẫm (chỗ đặt đồng tiền), so với tâm thẻ
var PS2_GOAL_NUM_Y   = -0.299;  // tâm dải kem đáy (chỗ đặt số còn thiếu)

// Ô KHOÁ CHỈ LÀ MỘT NÉT KHẮC, không có màu nền nào cả. Xem chú thích dài ở nhánh ô khoá
// trong _drawOverlays để biết vì sao — hai số dưới đây là màu của nét khắc đó, đo trên
// IMG_0209 bằng cách quét ngang qua ranh giới hai ô.
var PS2_ENGRAVE_DARK  = [120, 45, 16, 165];
var PS2_ENGRAVE_LIGHT = [176, 86, 38, 140];

// ══ RESKIN BABY DRAGON BANQUET — số đo ảnh / mockup ═══════════════════════════════
//
// Khung bd/board.webp (896x1155, Codex vẽ lại 04/11 theo mảnh cắt mockup t30: vành mảnh, mây
// góc nhỏ, đầu rồng có hai cánh mây): vành vàng ngoài cùng nằm ở x 15..880, y 53..1144 tính
// từ TRÊN ảnh (đầu rồng nhô lên tới y 2, mây góc dưới thõng tới đáy ảnh). Toạ độ cocos tính
// từ DƯỚI nên mép dưới vành cách đáy ảnh 1155 - 1 - 1144 = 10 px.
var PS2_FRAME_L = 15, PS2_FRAME_B = 10, PS2_FRAME_W = 866, PS2_FRAME_H = 1092;
// Khung là Scale9 CHỈ KÉO DỌC: đầu rồng + xà trên + mây góc trên nằm trong 180 px trên, mây
// góc dưới + xà dưới trong 155 px dưới, hai bên 125 px. Hệ số co = bề ngang bàn / 866 nên
// cột giữa (có đầu rồng) giữ đúng cỡ ảnh, màn dài chỉ kéo phần thân giữa (thanh bên + lòng đỏ).
var PS2_FRAME_CAP_T = 180, PS2_FRAME_CAP_B = 155, PS2_FRAME_CAP_X = 125;
// Rồng con trên mockup t30: rộng 0,35 khung, tâm ở 0,79 bề ngang khung, đáy (hai chân)
// thấp hơn mép trên vành vàng 0,03 chiều cao khung — chân tì đúng lên xà.
// 04/11 đo lại trên khung mới (bàn 431 đv): đầu rồng rộng ~125 đv, đỉnh sừng y 845, hai tay
// tì lên xà khung (y 722) -> 0,305 bề ngang khung, đáy thấp hơn mép trên vành 0,023 khung.
var PS2_NPC_W = 0.305, PS2_NPC_X = 0.778, PS2_NPC_SINK = 0.023;
// Tâm mặt đồng ngọc (bd/coin_N) cao hơn tâm ảnh một chút vì dải dày đồng nằm ở mép dưới (vệt sáng _glint quét
// ngang ở đó). Ảnh số dập nổi (PS2_NUM_R) tự mang độ lệch so với tâm ảnh đồng nên nhãn số đặt ĐÚNG tâm ảnh đồng.
var PS2_NUM_DY = 0.02;

// ── Tấm phủ ô khớp ĐÚNG khung lòng ô (anh 04/11: "ô xanh mở slot bằng kim cương không khớp kích
// thước với slot"). Phần THẤY ĐƯỢC (alpha >= 128) đo trên ảnh: [x0, y0, x1, y1, rộng, cao] px, gốc
// góc trên-trái, mép phải / dưới không lấy. Ảnh 'rent' có bóng đổ mờ ở mép phải (x 122..127, alpha
// ~40) nên phần thấy được hẹp hơn ảnh. Lòng ô = ảnh 'slot' kéo thẳng cellW x cellH quanh tâm ô.
var PS2_VIS = {
    slot: [1, 2, 127, 327, 128, 328],
    buy:  [2, 1, 127, 314, 128, 315],
    rent: [1, 2, 122, 303, 128, 304]
};

// ── Bong bóng gợi ý booster (anh 04/11: "tooltips 3 item khi bấm vào nhỏ, kích thước ko giống
// nhau, nằm dưới drop"). Thay viên toast kẹt giữa DROP và hàng booster: bong bóng kem CỠ CỐ ĐỊNH
// (một khung cho cả ba câu, rộng theo dòng dài nhất), nổi ngay trên ô booster vừa bấm, đuôi chỉ
// xuống ô đó, nằm TRÊN nút DROP. Ảnh Codex: bd/tip_body (viên thuốc kem viền nâu, không đuôi) +
// bd/tip_tail (đuôi chĩa xuống, mép trên HỞ). Đuôi đè lên viền dưới thân nên liền một khối, và
// trượt ngang được: thân bị kẹp vào màn thì đuôi vẫn chỉ đúng ô.
var PS2_TIP_FS   = 22;        // cỡ chữ (anh: chữ to, rõ, >= 20 đv)
var PS2_TIP_PX   = 20;        // lề chữ hai bên trong thân
var PS2_TIP_PY   = 11;        // lề chữ trên / dưới
var PS2_TIP_HOLD = 2.5;       // tự ẩn sau 2,5 s (hoặc khi chạm tiếp)
// Đo trên ảnh: thân 560 x 139, viền dưới bắt đầu ở hàng 132 (hàng 131 còn là kem); đầu tròn bán
// kính ~69. Đuôi 76 x 52: hàng 0 mờ, hàng 1 là hàng kem đặc đầu tiên, mũi ở hàng 51.
var PS2_TIP_BODY_H = 139, PS2_TIP_SEAM = 131, PS2_TIP_CAP = 72;
var PS2_TIP_TAIL_W = 76, PS2_TIP_TAIL_H = 52;

// ── Lời chào của rồng (anh 04/11: "lần đầu vào game nên có 1 lời chào mừng vào game từ NPC rồng, sau đó
// mới là hướng dẫn"). Số đo trên mockup c_welcome_mock (màn 500 x 889 đv): rồng toàn thân cao 0,295 màn
// (262 đv), chân trên mép dưới khung bàn 10 đv; bong bóng 388 x 143, đáy thân bóng cách đỉnh sừng ~15 đv;
// ba chấm trang dưới mép khung 7 đv; viên TAP 200 x 36 cách đỉnh nút DROP 26 đv. Bong bóng dùng lại ảnh
// tip_body / tip_tail, viền co PS2_WEL_K đv / px ảnh (viền ~3,7 đv, đuôi 47 x 32 như mockup).
var PS2_WEL_DH   = 0.295;
var PS2_WEL_BW   = 388, PS2_WEL_BH = 143, PS2_WEL_K = 0.62;
var PS2_WEL_DIM  = 70;         // nền mận mờ nhẹ (~27 %): bàn vẫn thấy rõ như mockup
var PS2_WEL_TYPE = 0.028;      // gõ chữ: giây / ký tự
var PS2_WEL_SAY  = [
    { fs: 40, l: ['Welcome to the', 'Dragon Banquet!'] },
    { fs: 31, l: ['Stack matching coins!', '10 of a kind merge', 'into a bigger coin!'] },
    { fs: 42, l: ['Let me show you!'] }
];

// ── Nhịp các thao tác chính (spec_wow_0411 mục A, C: "thao tác càng hay lặp thì càng phải sướng").
// Luật: một nước đi không được dài hơn bản trước quá 0,15 s, chạm vẫn ăn ngay.
var PS2_LIFT_PER    = 0.02;    // nhấc: nén 0,92 rồi bật easeBackOut, các đồng trễ nhau 0,02 s
var PS2_PLACE_PER   = 0.04;    // đặt: đồng bay LẦN LƯỢT (spec ~0,035 s/đồng)...
var PS2_PLACE_TOTAL = 0.26;    // ...cả cụm gói trong 0,26 s (cũ 0,125): nước 10 đồng dài thêm 0,135 s
var PS2_FALL_T0 = 0.24, PS2_FALL_T1 = 0.12;   // DROP: rơi từ mép trên bàn 0,24..0,36 s (cũ bay 0,25 s)
// Nhún / lún chạy trên SPRITE CON của nút đồng (__psSprite): _place() chỉ dừng action của nút cha, nên chốt
// lượt (đặt lại chỗ / cỡ) không cắt ngang cú nhún đang dở — nhịp nước đi không phải chờ nó.
var PS2_TAG_SQ = 7301, PS2_TAG_DIP = 7302;
// Gộp (spec B4/B5): cọc 10 đồng "gồng" PS2_CHARGE_T trước khi dồn về tâm; bù lại đuôi chuỗi gộp rút từ 1,15
// xuống 1,03 s -> mỗi cú gộp chỉ dài thêm 0,10 s. Khựng hình PS2_HIT_MS cho bậc mới >= PS2_HIT_TIER và JACKPOT.
var PS2_CHARGE_T = 0.22;
var PS2_MERGE_END = 1.03;
var PS2_HIT_MS = 60, PS2_HIT_TIER = 8, PS2_HIT_SCALE = 0.05;
// Ví + thẻ mục tiêu (spec D): tag action riêng để nhịp đếm số / phồng chữ / phập phồng thẻ không giết nhau.
var PS2_TAG_CNT = 7311, PS2_TAG_PUFF = 7312, PS2_TAG_PULSE = 7313;
// Xong màn: giữ PS2_DONE_HOLD cho dấu tích thẻ cuối kịp đập trước khi màn PERFECT! che (135/166 màn chỉ 1 thẻ).
var PS2_DONE_HOLD = 0.45;
// Ngồi im (spec E12): sau PS2_IDLE_MS không chạm thì rồng gợi ý, cách nhau tối thiểu PS2_HINT_GAP_MS.
var PS2_IDLE_MS = 8000, PS2_HINT_GAP_MS = 20000;
// Đồng bậc cao (>= PS2_TWINKLE_TIER) thỉnh thoảng loé sao (spec E11), mỗi 1,5..3 s một ngôi.
var PS2_TWINKLE_TIER = 8;

/** Câu gợi ý dài thì bẻ làm HAI dòng ở dấu cách gần giữa câu nhất (đếm ký tự). */
function ps2TipText(s) {
    s = '' + s;
    if (s.length <= 16 || s.indexOf(' ') < 0) return s;
    var mid = s.length / 2, best = -1, i;
    for (i = 0; i < s.length; i++) {
        if (s.charAt(i) === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    }
    return s.substring(0, best) + '\n' + s.substring(best + 1);
}

/** Chữ chuẩn của game: font gốc + viền tối, vì mặt bàn gỗ nâu nuốt chữ không viền. */
function ps2Text(s, size, color, outline) {
    var t = new ccui.Text('' + s, PS_FONT, size);
    t.setAnchorPoint(cc.p(0.5, 0.5));
    t.setColor(color || cc.color(255, 255, 255));
    if (t.enableOutline && outline !== false) {
        t.enableOutline(cc.color(58, 26, 12, 255), Math.max(2, Math.round(size / 7)));
    }
    return t;
}

// ══ SỐ BẬC = ẢNH DẬP NỔI CÙNG CHẤT ĐỒNG (04/11 lượt 2) ═════════════════════════════════
//
// Anh (sau bản số khắc khảm vàng): "Số nhìn vẫn như ghép do số và coin trông ko liên quan với nhau, tôi muốn số
// có thể tách riêng như cũ nhưng chất liệu phải giống với đồng coin để nhìn có cảm giác như số đó là dập nổi trên
// đồng coin". Nên số vẫn là LỚP RIÊNG như nhãn chữ cũ (đi theo đồng bay, lắc, "đập to" khi gộp) nhưng là ẢNH Codex
// vẽ: chữ số cùng chất ngọc với đồng bậc đó, mặt trên bóng cùng hướng sáng, vát cạnh, bóng đổ mềm bán trong suốt
// nằm SẴN trong ảnh. 14 số gom MỘT atlas bd/num_atlas.webp (một request CDN). Nguồn: scratch-mh/cm-reskin-art/gen/e2,
// cắt + xếp atlas + ghi bảng dưới bằng cut/cut_nums_relief.py.
//
// PS2_NUM_R[bậc] = [x, y, w, h, ox, oy]: rect trong atlas (px, gốc TRÊN-trái như setTextureRect) + tâm rect lệch
// so với TÂM ẢNH đồng bậc đó, tính bằng px ảnh đồng rộng PS2_NUM_COIN_W (ox sang phải, oy lên trên). Nhãn = nút bọc
// (scale-hiệu-ứng ở nút, scale-co + độ lệch ở sprite con) đặt đúng tâm ảnh đồng.
var PS2_NUM_COIN_W = 128;
// PS2_NUM_R-BEGIN (cut_nums_relief.py ghi, đừng sửa tay)
var PS2_NUM_R = [
    null,
    [394,  89,  56,  78,   1.49,   0.47],   //  1
    [108,  89,  66,  79,   0.88,   0.18],   //  2
    [307,   4,  64,  80,   1.10,   0.46],   //  3
    [178,  89,  71,  79,   0.48,   0.03],   //  4
    [146, 173,  61,  75,   0.45,   2.60],   //  5
    [253,  89,  67,  79,   1.24,   0.87],   //  6
    [  4, 173,  67,  78,   1.21,  -0.37],   //  7
    [324,  89,  66,  79,   0.51,   0.92],   //  8
    [ 75, 173,  67,  78,   0.96,   1.20],   //  9
    [375,   4,  98,  80,   1.37,   0.35],   // 10
    [  4,   4,  86,  81,   1.16,  -0.22],   // 11
    [  4,  89, 100,  80,   0.75,  -0.44],   // 12
    [ 94,   4,  99,  81,   1.02,  -0.32],   // 13
    [197,   4, 106,  81,   1.10,  -0.39]   // 14
];
// PS2_NUM_R-END

/** Nhãn số bậc cho một đồng rộng `d` đv (bàn chơi, đồng bay, thẻ mục tiêu). Gắn vào cây NGAY sau khi dựng. */
function ps2CoinNum(d) {
    var n = new cc.Node();
    n.setCascadeOpacityEnabled(true);
    var sp = new cc.Sprite(PSAssets.path('num_atlas'));
    n.addChild(sp);
    n.__psSp = sp;
    n.__psD  = d > 0 ? d : PS2_NUM_COIN_W;
    ps2SetCoinNum(n, 1);   // không bao giờ để sprite hiện CẢ tấm atlas trước lần đặt bậc đầu tiên
    return n;
}

/** Đổi ảnh số theo bậc cho một nhãn dựng bằng ps2CoinNum (đổi rect tại chỗ, không tạo sprite mới). */
function ps2SetCoinNum(n, tier) {
    tier = Math.round(tier);
    if (n.__psTier === tier) return;
    var r = PS2_NUM_R[tier] || PS2_NUM_R[1];
    if (!r) return;
    var k = n.__psD / PS2_NUM_COIN_W, sp = n.__psSp;
    sp.setTextureRect(cc.rect(r[0], r[1], r[2], r[3]));
    sp.setScale(k);
    sp.setPosition(r[4] * k, r[5] * k);
    n.__psTier = tier;
}

/**
 * CasualAds.showThen + nhạc nền dừng suốt lúc quảng cáo chèn chiếu. Không có quảng cáo thì showThen gọi `next` ngay:
 * giữ rồi nhả trong cùng một lượt — sound engine coi lần giữ ngắn đó như không (không hạ nhạc).
 */
function ps2AdThen(reason, next) {
    PocketSortSoundEngine.musicHold(true, 'ad');
    CasualAds.showThen(reason, function () {
        PocketSortSoundEngine.musicHold(false, 'ad');
        next();
    });
}

/**
 * Xem một quảng cáo có thưởng rồi chạy onReward.
 *
 * CasualAds chỉ có cửa hồi sinh và cửa hết ván, không có cửa "xem lấy đồ", nên dựng tại
 * chỗ theo đúng khuôn CasualAds._playRevive: chốt kết quả MỘT lần, có đồng hồ canh vì
 * callback đóng quảng cáo không chắc được gọi, và kho rỗng thì trả lời NGAY thay vì để
 * người chơi nhìn màn hình trống tưởng game treo.
 */
function ps2WatchAd(onReward, onFail) {
    var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
    if (!ads || !ads.isRewardedForRewardReady()) { if (onFail) onFail(); return; }

    var rewarded = false, settled = false, timer = null;
    // onReward/onFail dựng node mới (thuê ô, nhãn, popup), nên đi qua
    // CasualAds.afterAd: chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL
    // có thể chưa về. Xem chú thích dài ở CasualAds.afterAd (#535).
    var settle = function () {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        PocketSortSoundEngine.musicHold(false, 'ad');
        CasualAds.afterAd(function () {
            if (rewarded) { if (onReward) onReward(); } else { if (onFail) onFail(); }
        });
    };
    timer = setTimeout(settle, 30000);
    PocketSortSoundEngine.musicHold(true, 'ad');      // quảng cáo có tiếng: nhạc nền dừng theo, nhả ở settle
    var shown = ads.showRewardedForReward(function () { rewarded = true; }, settle);
    if (!shown) settle();
}


var PocketSortGameLayer = cc.Layer.extend({

    ctor: function () {
        this._super();

        this._st      = null;
        this._L       = null;
        this._coins   = [];     // _coins[i][k] soi gương st.slots[i][k]
        this._tags    = [];     // nhãn bậc in trên viên đỉnh của mỗi ô
        this._ovl     = [];     // lớp phủ ô khoá / ô mua / ô thuê
        this._sel     = -1;     // ô đang chọn, -1 = chưa chọn gì
        this._busy    = false;  // đang chạy hoạt hình, khoá chạm
        this._ready   = false;
        this._leaving = false;
        this._undo    = [];
        this._tut     = null;
        this._rentT   = 0;
        this._panel   = null;   // bảng đang mở (cài đặt / cửa hàng); nuốt hết chạm
        this._bannerDirty = false; // banner về lúc đang bận, chờ chỗ an toàn để dựng lại
        this._boost   = null;   // chế độ đang chờ chọn ô: 'swap' | 'magnet' | 'tow'
        this._boostA  = -1;     // ô nguồn của SWAP (cần hai cú chạm)
        this._over    = false;
        this._adWait  = false;  // đang chờ quảng cáo chèn của RESTART RUN (#533)

        return true;
    },

    onEnter: function () {
        this._super();

        var size = cc.director.getWinSize();
        this._W = size.width;

        // ══ BANNER NEO DƯỚI ═══════════════════════════════════════════════════
        //
        // Bản trước gắn banner KHÔNG truyền anchor, mà CasualAds.attachBanner mặc
        // định là Top — banner nằm đè lên dải ví và chữ LEVEL. Cách bù cũng sai
        // theo: hạ `_H` xuống để "cả cảnh tụt xuống". Nó chỉ đúng với neo trên, và
        // ngay cả thế thì mọi popup dùng chung (Popups.js đọc layer._H) cũng bị co
        // theo, dim không phủ hết màn.
        //
        // Giờ neo DƯỚI (xem lời gọi attachBanner cuối hàm): `_H` giữ nguyên chiều
        // cao THẬT của màn, còn dải banner được chừa bằng tham số botY của
        // psLayout2 — nó nâng `barY` lên, kéo theo nút DROP và bàn, trong khi dải
        // ví/LEVEL vẫn bám mép trên. Cả hai trạng thái (có/không banner) đều là
        // cùng một phép tính, chỉ khác một con số, nên không có chỗ nào đè nhau.
        this._H0 = size.height;
        try { this._bannerH = CasualAds.bannerHeight() || 0; } catch (exb) { this._bannerH = 0; }
        // Tai thỏ / Dynamic Island (iOS dọc): _H = mép trên DÙNG ĐƯỢC = _H0 - safeTop -> dải LEVEL / mục tiêu + bàn
        // tính trong 0.._H; nền, lớp tối popup vẫn phủ _H0. Android / portal cũ: safeTop = 0 -> _H == _H0 như cũ.
        this._H = this._H0 - ps2SafeTop();
        this._L = psLayout2(this._W, this._H, 0, this._bannerH);

        // Popups.js dùng chung đọc đúng biến này để lấy font của game đang mở.
        this._uiFont = PS_FONT;

        PocketSortSoundEngine.init();
        // Nhạc nền BABY DRAGON BANQUET (vòng 80 s lặp liền, 0,5 = dưới tiếng ~6 dB). Công tắc SOUND tắt cả nhạc.
        PocketSortSoundEngine.sceneEnter();
        PocketSortSoundEngine.music(0.5);

        var self = this;
        PSAssets.preload(function () {
            if (self._leaving) return;
            // Ván phải được NẠP TRƯỚC khi dựng bàn: bố cục bây giờ phụ thuộc số hàng
            // đang dùng (xem ps2VisRows), mà số hàng chỉ đọc ra được từ trạng thái ván.
            // Dựng bàn trước rồi mới nạp ván thì lần đầu vào game luôn vẽ đủ ba hàng,
            // rồi khung sau mới co lại — người chơi thấy bàn giật một cái ngay lúc mở.
            self._loadRun();
            self._L = psLayout2(self._W, self._H, ps2VisRows(self._st), self._bannerH);
            PSAssets.setCoinWidth(self._L.coinD);
            self._buildScene();
            self._startRun();
            self._ready = true;
            self.scheduleUpdate();
        });

        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._onBack();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);

        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { self._onTap(t.getLocation()); return true; },
            onTouchEnded: function () { }
        });
        cc.eventManager.addListener(this._touchLsn, this);

        // Gắn banner NEO DƯỚI. Đây là ngoại lệ mà ghi chú của CasualAds.attachBanner
        // đòi phải có lý do riêng, và ở đây có: đỉnh màn là dải ví + chữ LEVEL + tấm
        // nhiệm vụ — ba thứ CHỮ, neo trên là banner đè thẳng lên chúng. Còn đáy màn,
        // sau khi psLayout2 nâng barY lên, là dải trống hoàn toàn: thanh công cụ và
        // nút DROP đã dịch lên trên banner, không còn nút nào nằm dưới nữa.
        //
        // Quảng cáo hầu như LUÔN về muộn: lần đo trên máy, vào màn thấy đủ ba item,
        // vài giây sau banner lên và cắt mất nửa dưới hàng item. Bản trước bỏ qua hẳn
        // trường hợp này (`if (self._ready) return;`) vì sợ đổi _L mà hình đã vẽ theo
        // toạ độ cũ thì bấm ô này ăn ô kia. Nỗi sợ đó đúng, nhưng cách chữa không phải
        // là mặc kệ — mà là dựng lại CẢ hình LẪN _L một lượt, đúng như _relayout vẫn
        // làm giữa ván mỗi khi mở thêm một hàng ô.
        CasualAds.attachBanner(this, 'PocketSort', function (h) {
            if (self._leaving || self._bannerH === h) return;
            self._bannerH = h;
            if (!self._ready) { self._L = psLayout2(self._W, self._H, 0, h); return; }
            self._applyBannerH();
        }, (typeof MyGameAds !== 'undefined' && MyGameAds.BannerAnchor)
               ? MyGameAds.BannerAnchor.Bottom : 0);
    },

    onExit: function () {
        this._hitEnd();               // rời game giữa cú khựng hình: không để cả app chạy 0,05 lần
        CasualAds.detachBanner(this);
        PocketSortSoundEngine.sceneExit();      // hết cảnh Coin Merge -> dừng hẳn hai bản nhạc
        this._leaving = true;
        this.unscheduleAllCallbacks();
        this._super();
    },

    _onBack: function () {
        if (this._wel) { this._welEnd(true); return; }      // đang chào: Back = bỏ qua, vào tutorial
        if (this._panel) { this._closePanel(); return; }
        this._askLeave();
    },

    // ─── Dựng cảnh ───────────────────────────────────────────────────────────

    _buildScene: function () {
        var L = this._L, i;

        // _world ôm mọi thứ thuộc về BÀN. Rung màn hình lúc gộp chỉ rung nút này, HUD
        // đứng yên — HUD rung theo thì số gem nhảy loạn, nhìn như lỗi vẽ.
        this._world = new cc.Node();
        this.addChild(this._world, 0);

        // ══ RESKIN: NỀN SẢNH TIỆC + KHUNG BÀN TÍNH ẢNH CODEX ═══════════════════════════
        //
        // Nền phủ CẢ màn (_H0), không co theo _H: dải chừa cho banner vẫn phải có nền, vì
        // quảng cáo về chậm vài giây và trước lúc đó chỗ ấy là vệt trống. Nền KHÔNG nằm
        // trong _world: rung bàn lúc gộp mà rung cả sảnh tiệc thì lộ mép ảnh.
        if (this._bg && this._bg.getParent()) this._bg.removeFromParent();
        this._bg = PSAssets.makeBackground(this._W, this._H0 || this._H);
        this.addChild(this._bg, -10);

        // Khung bàn tính (bd/board 917x1155): vành vàng ngoài cùng của ảnh khớp đúng hình
        // chữ nhật boardX..boardW (xem bộ số reskin trong Defs). Đầu rồng trên xà và mây
        // góc dưới nhô ra ngoài hình chữ nhật đó — PS2_FRAME_* là chỗ vành vàng nằm trong ảnh.
        var board = new ccui.Scale9Sprite(PSAssets.path('board'));
        var bsz = board.getContentSize();
        var bk = L.boardW / PS2_FRAME_W;
        board.setCapInsets(cc.rect(PS2_FRAME_CAP_X, PS2_FRAME_CAP_T, bsz.width - PS2_FRAME_CAP_X * 2,
                                   bsz.height - PS2_FRAME_CAP_T - PS2_FRAME_CAP_B));
        board.setContentSize(cc.size(bsz.width,
            Math.round(L.boardH / bk + (bsz.height - PS2_FRAME_H))));
        board.setAnchorPoint(cc.p(0, 0));
        board.setScale(bk);
        board.setPosition(L.boardX - PS2_FRAME_L * bk, L.boardY - PS2_FRAME_B * bk);
        this._world.addChild(board, PS2_Z_BOARD);

        // Lòng ô (rãnh đỏ sẫm + thanh vàng) là SPRITE, dựng sẵn đủ 15 cái; _drawGrooves
        // chỉ còn đặt chỗ / ẩn hiện. Bản cũ vẽ bằng DrawNode và clear-vẽ-lại mỗi lượt —
        // đúng loại thao tác từng làm SIGSEGV ở Two Cars.
        this._slotSp = [];
        for (i = 0; i < PS_SLOTS; i++) {
            var ssp = PSAssets.makeStretch('slot', L.cellW, L.cellH);
            ssp.setVisible(false);
            this._world.addChild(ssp, PS2_Z_GROOVE);
            this._slotSp.push(ssp);
        }

        // Quầng vàng của ô ĐANG CHỌN (mockup b07: cọc nhấc lên + quầng vàng mềm ôm ô).
        // Nằm DƯỚI coin, trên lòng ô.
        this._selGlow = PSAssets.makeStretch('slot_glow', L.cellW * 1.28, L.cellH * 1.12);
        // Cộng màu như quầng tutorial: mockup b07 cho ô đang chọn viền vàng SÁNG RÕ.
        this._selGlow.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        this._selGlow.setVisible(false);
        this._world.addChild(this._selGlow, PS2_Z_GROOVE + 1);

        // Rồng con ngó qua mép trên khung, góc trên-phải (mockup t30: bụng tựa lên xà
        // khung, hai chân đặt trên vành vàng). Nằm trong _world để rung theo bàn — nó
        // đang tì vào khung, khung rung mà rồng đứng im là lộ ra hai lớp ảnh rời.
        var nw = Math.round(L.boardW * PS2_NPC_W);
        // Bong bóng CHAT (anh 05/11): ảnh 9-slice cỡ theo câu, nằm ở lớp trên HUD (không bị thẻ / nút che).
        // Mũi đuôi đặt đúng chỗ đuôi bong bóng cũ của mockup t30 (tâm ảnh cũ (-0,81; 0,705) nw, rộng 0,65 nw,
        // mũi ~(+0,36; -0,354) bề ngang ảnh) -> (-0,576; 0,475) nw tính từ chân rồng. Bóng giãn sang TRÁI
        // tới mép màn (lề 8), chữ cỡ như cũ (0,20 bề ngang bóng cũ).
        var self0 = this, tipX = -Math.round(nw * 0.576), tipY = Math.round(nw * 0.475);
        var npcX = L.boardX + L.boardW * PS2_NPC_X;
        this._npc = PSDragon.Npc(nw, {
            parent: this, z: PS2_Z_HUD + 3,
            at: function () {
                var n = self0._npc, w = self0._world;
                return cc.p(w.getPositionX() + n._x + tipX, w.getPositionY() + n._y + tipY);
            },
            maxW: Math.round(npcX + tipX - 8), top: this._H - 4,
            fs: Math.max(15, Math.round(nw * 0.65 * 0.20)) });   // màn thấp (bàn nhỏ) chữ không dưới 15
        this._npc.setPos(npcX,
                         L.boardY + L.boardH - Math.round(L.boardH * PS2_NPC_SINK));
        this._world.addChild(this._npc.node, PS2_Z_BOARD + 2);

        // KHÔNG CÒN DrawNode KHUNG Ô ĐANG CHỌN.
        //
        // Chỗ này từng có this._selDn để vẽ viền xanh ôm ô đang chọn. Chủ dự án bỏ:
        // "lúc chọn ko cần border, chỉ cần khối coin nổi lên thôi". Bỏ hẳn cái node chứ
        // không chỉ bỏ nét vẽ — giữ lại là giữ luôn cú dn.clear() chạy mỗi lần chạm ô,
        // mà clear-rồi-vẽ-lại DrawNode nhiều lần chính là đường vào SIGSEGV đã dính ở
        // Two Cars. Viền xanh vẫn còn, nhưng chỉ ở đúng khoảnh khắc GỘP THẬT (_mergeFx).
        this._fx = new cc.Node();
        this._world.addChild(this._fx, PS2_Z_FX);

        // ══ #191 — BÀN SÁNG LÊN KHI ĐANG CẦM MÓN ĐỒ ═══════════════════════════════
        // Anh: "khi dùng item có hiệu ứng bàn sáng lên, chỉ item đó sáng". Trước đây dấu
        // hiệu duy nhất nằm dưới chân màn (ô booster phập phồng) trong khi mắt người chơi
        // đang ở giữa bàn — nên bấm SWAP xong nhìn lên chẳng thấy gì đổi.
        //
        // Vệt sáng nằm Ở DƯỚI coin (PS2_Z_GROOVE + 2, coin ở 20): nó rọi lên mặt gỗ và
        // rãnh ô, không phủ trắng lên coin. Một SPRITE ảnh gốc ps_glow chứ không phải
        // DrawNode vẽ lại mỗi khung — bài học SIGSEGV ở Two Cars.
        var lit = PSAssets.make('fx_glow', 0);
        var ls  = lit.getContentSize();
        if (ls.width > 0 && ls.height > 0) {
            lit.setScaleX(L.boardW * 1.06 / ls.width);
            lit.setScaleY(L.boardH * 1.10 / ls.height);
        }
        lit.setPosition(L.boardX + L.boardW / 2, L.boardY + L.boardH / 2);
        lit.setOpacity(0);
        lit.setVisible(false);
        this._world.addChild(lit, PS2_Z_GROOVE + 2);
        this._litFx = lit;

        for (i = 0; i < PS_SLOTS; i++) {
            this._coins.push([]);

            // Ảnh số dập nổi (04/11 lượt 2): cỡ + độ lệch lấy theo đường kính đồng, xem PS2_NUM_R.
            var tag = ps2CoinNum(L.coinD);
            tag.setVisible(false);
            this._world.addChild(tag, PS2_Z_TAG);
            this._tags.push(tag);

            var p = psSlotPos2(L, i);
            var ovl = new cc.Node();
            ovl.setPosition(p.x, p.y);
            this._world.addChild(ovl, PS2_Z_OVL);
            this._ovl.push(ovl);
        }

        this._buildHud();
        this._buildDrop();
        this._buildBar();
        this._buildLanterns();
    },

    /**
     * Đặt lòng ô. Gọi lại mỗi khi trạng thái ô đổi (mua ô, thuê hết hạn, mở khoá).
     *
     * RESKIN: lòng ô là ảnh bd/slot (rãnh đỏ sẫm viền cam-vàng, thanh vàng xuyên giữa, vạch
     * ngang mờ ở nửa dưới) — đúng ô trong mockup t30. Ô KHOÁ cũng có lòng ô (mockup: ổ khoá
     * bạc nằm giữa một ô trống có thanh vàng), nên mọi ô trong phần bàn đang vẽ đều hiện;
     * tấm mua / tấm thuê của _drawOverlays phủ lên trên khi cần. Không còn DrawNode nào.
     */
    _drawGrooves: function () {
        var L = this._L, i;
        if (!this._slotSp) return;
        for (i = 0; i < PS_SLOTS; i++) {
            var sp = this._slotSp[i];
            var shown = ps2SlotShown(L, i);
            sp.setVisible(shown);
            if (!shown) continue;
            var p = psSlotPos2(L, i);
            sp.setPosition(p.x, p.y);
        }
    },

    // ─── Coin: sprite soi gương dữ liệu ──────────────────────────────────────

    /** Đặt sprite thứ k của ô i về đúng chỗ và đúng lớp. */
    _place: function (i, k) {
        var sp = this._coins[i][k];
        if (!sp) return;
        var p = psCoinPos2(this._L, i, k);
        sp.stopAllActions();
        sp.setPosition(p.x, p.y);
        sp.setLocalZOrder(PS2_Z_COIN + k);
        sp.setScale(1);
        // Đồng về chỗ: nhãn bay theo (_flyTag) tắt, nhãn ô (_tags) lo viên đỉnh.
        if (sp.__psNum) sp.__psNum.setVisible(false);
    },

    /** Dựng lại toàn bộ sprite của một ô từ dữ liệu. Dùng lúc nạp ván và sau khi gộp. */
    _rebuild: function (i) {
        var arr = this._coins[i], k;
        for (k = 0; k < arr.length; k++) {
            if (arr[k] && arr[k].getParent()) arr[k].removeFromParent();
        }
        arr.length = 0;

        var s = this._st.slots[i];
        for (k = 0; k < s.length; k++) {
            var sp = PSAssets.makeCoin3d(psTier(s[k]), this._L.coinD);
            this._world.addChild(sp, PS2_Z_COIN + k);
            arr.push(sp);
            this._place(i, k);
        }
        this._retag(i);
    },

    _rebuildAll: function () {
        for (var i = 0; i < PS_SLOTS; i++) this._rebuild(i);
    },

    /**
     * Nhãn bậc in trên viên ĐỈNH chồng. Chỉ một nhãn cho cả ô: viên đỉnh là viên duy
     * nhất lộ trọn mặt, mấy viên sau chỉ hở vành nên in số lên là chữ đè lên vành.
     */
    _retag: function (i) {
        var s = this._st.slots[i], t = this._tags[i];
        // Nhãn có thể đang chạy dở cú đi theo cụm nhấc của _drawSel; không dừng thì
        // setPosition bên dưới bị action ghi đè lại ngay khung hình sau.
        t.stopAllActions();
        t.setLocalZOrder(PS2_Z_TAG);   // trả lớp về mặc định sau cú nhấc (xem PS2_Z_SEL)
        if (!s.length || this._st.states[i] !== PS_SLOT_OPEN) { t.setVisible(false); return; }
        t.setVisible(true);
        var tier = psTier(s[s.length - 1]);
        ps2SetCoinNum(t, tier);            // ảnh số dập nổi cùng chất đồng (PS2_NUM_R)
        var p = psCoinPos2(this._L, i, s.length - 1);
        t.setPosition(p.x, p.y);
    },

    /**
     * Nhãn bậc ĐI THEO một đồng đang bay (anh 04/11: "đồng tiền khi bay thiếu đơn vị trên tiền").
     *
     * Đồng nằm yên dùng nhãn ô (_tags) in trên viên đỉnh. Đồng đang bay / đang diễn hoạt cảnh mang
     * nhãn RIÊNG là CON của nút đồng (makeCoin3d): bay, xoay, co, mờ cùng đồng (nút đồng bật
     * cascadeOpacity) và gỡ cùng đồng. Dựng MỘT lần cho mỗi đồng (không dựng mỗi khung), giữ ẩn
     * khi đồng nằm yên — _place() tắt nó. Cùng kiểu nhãn ô: ảnh số dập nổi ps2CoinNum theo đường kính
     * của CHÍNH đồng đó, đặt đúng tâm nút đồng (độ lệch nằm trong PS2_NUM_R).
     */
    _flyTag: function (sp, tier) {
        if (!sp) return;
        var t = sp.__psNum;
        if (!t) {
            var d = sp.__psTW > 0 ? sp.__psTW : this._L.coinD;
            t = ps2CoinNum(d);
            t.setPosition(0, 0);
            sp.addChild(t, 1);
            sp.__psNum = t;
        }
        ps2SetCoinNum(t, tier);
        t.setVisible(true);
    },

    /**
     * Cuối hoạt cảnh TẠI CHỖ của một đồng (nảy REWIND, bung khi gộp): tắt nhãn bay theo; đồng còn
     * là viên đỉnh của ô thì trả nhãn ô về. Nối vào CHÍNH chuỗi action của đồng — đồng bị
     * _drawSel / _place cắt ngang thì chuỗi không chạy tới đây, hai hàm đó tự lo nhãn.
     */
    _tagBack: function (i, sp) {
        var self = this;
        return cc.callFunc(function () {
            if (self._leaving) return;
            if (sp.__psNum) sp.__psNum.setVisible(false);
            var arr = self._coins[i];
            if (self._sel !== i && arr && arr.length && arr[arr.length - 1] === sp) self._retag(i);
        });
    },

    // ─── HUD ─────────────────────────────────────────────────────────────────
    //
    // Bố cục bám ảnh gốc IMG_0154 nhưng ép vào hai dải mà psLayout2 chừa ra (42 px và
    // 78 px). Ảnh gốc chừa hẳn 340/2688 chiều cao cho phần đầu; ở đây chỉ 150, vì bàn
    // được ưu tiên to hơn. Đổi lại mọi cụm phải TỰ CHỪA CHỖ chứ không căn theo bề rộng
    // chữ: chữ "LEVEL 12" dài hơn "LEVEL 1" nên căn theo chữ là kiểu đè nhau mà chủ dự
    // án đã bắt được ở mấy game trước. Mọi ô dưới đây có toạ độ cố định và được script
    // kiểm bố cục khẳng định là không giao nhau.

    _hudBoxes: function () {
        var L = this._L, W = this._W;
        var pillH = 34, pillY = L.pillY + Math.round((L.pillH - pillH) / 2);
        // qh bám L.queueH chứ không đóng cứng: khối đầu co được (vòng ép dải cố định ở
        // psLayout2), mà số đóng cứng nằm đây thì tấm mục tiêu vẫn to như cũ rồi thò
        // ngược lên dòng LEVEL — đúng kiểu lỗi "sửa một đầu quên đầu kia".
        var pad = L.padX, avail = W - pad * 2, qy = L.queueY + 2;
        var qh = Math.max(40, (L.queueH || 78) - 4);

        // Bề rộng CHIA THEO MÀN, không đóng cứng.
        //
        // Bản đầu em đóng cứng 190 / 118 / 62 / 76 / 100 px vì máy test là 900x1600, chỗ
        // nào cũng thừa. Script kiểm bố cục (ps-layout-check.js) dựng thử ở 375x667 và
        // 414x736 rồi chỉ mặt ra 20 chỗ đè nhau: "lvl đè heart", "q2 đè f0", "cart đè b0",
        // "gear đè b2". Đúng loại lỗi chủ dự án bắt được nhiều nhất ở game khác ("border
        // đè vào text", "chữ đè nhau"), chỉ khác là lần này bắt được trước khi lên máy.
        //
        // Cách chia: hàng A ba viên thuốc, hàng B tấm nhiệm vụ bên trái + 3 nút chức năng
        // bên phải, hàng C giỏ + bánh răng ở hai mép và ba booster ở giữa.

        // Hàng trên giờ chỉ còn HAI cụm (LEVEL trái, kim cương phải) chứ không phải ba
        // viên thuốc chia đôi bề ngang như bản trước — ô tim đã gỡ từ mục #130.
        var pillW = Math.min(118, Math.floor(avail * 0.30));
        var lvlW  = Math.min(200, avail - pillW - 16);

        // GIỎ HÀNG ĐÃ GỠ, bánh răng dọn về đúng chỗ nó.
        //
        // Ảnh gốc có giỏ hàng vì bản gốc bán gem bằng tiền thật. Ở đây không có gì để
        // bán — bảng shop mở ra chỉ là mấy dòng chữ. Chủ dự án chốt: "ko có shop nên bỏ
        // đi, để setting sang đấy". Nên góc TRÁI giờ là bánh răng, góc phải bỏ trống, và
        // ba booster chiếm trọn phần còn lại thay vì nép vào giữa hai cái nút.
        //
        // Ô BOOSTER LÀ Ô VUÔNG, không phải thẻ nằm ngang.
        //
        // Bản cũ để mỗi ô rộng tới 120 x 52 rồi tự vẽ khối bo góc bằng DrawNode, icon nép
        // trái và chữ "x2" nép phải. Đo trên ảnh chủ dự án gửi (IMG_0210) thì ô gốc là
        // 112 x 118 px trên màn rộng 1242 — tức GẦN VUÔNG, icon nằm giữa và số lượt là
        // một huy hiệu tròn đè lên góc dưới-phải. Ảnh nền chính là ButtonSlotOrange /
        // ButtonSlotLocked (đã có sẵn: ps_slot_orange / ps_slot_lock), nên ô phải vuông
        // thì mới đặt ảnh vào được mà không kéo méo.
        // BÁNH RĂNG XUỐNG GÓC DƯỚI-PHẢI, ĐÚNG CHỖ ẢNH GỐC ĐẶT NÓ.
        //
        // Lệnh trước ("settings cho lên góc trên trái, level dịch ra giữa") bị chính ảnh
        // gốc phủ nhận, và anh chốt lại bằng "Xếp lại UI giống ảnh". Soi IMG_0209: hàng
        // đáy chạy giỏ hàng — ba booster — BÁNH RĂNG, còn góc trên-trái là chữ "LEVEL 10"
        // với dãy thẻ mục tiêu ngay dưới nó. Giỏ hàng thì mình đã gỡ (không có gì để bán),
        // nên hàng đáy còn ba booster ở giữa và bánh răng chốt mép phải.
        //
        // Về lại dải đáy thì bánh răng cũng lấy lại được cỡ 56 của bản đầu — ở hàng trên
        // nó bị dòng LEVEL cao 36 px kẹp xuống 40.
        var gearW = Math.min(56, L.barH - 10);
        var gearX = W - pad - gearW;
        var gearY = L.barY + Math.round((L.barH - gearW) / 2);

        // Ba ô booster CĂN GIỮA cả bề ngang màn và ăn gần trọn chiều cao dải đáy.
        // Cạnh ô = min(72, dải đáy trừ hai vành 6 px, và phần chia đều theo bề ngang SAU
        // KHI đã nhường chỗ cho bánh răng — quên vế cuối là ô thứ ba chui vào bánh răng
        // ở màn hẹp.
        var bGap  = 13;
        // Anh 05/11: "Thêm nút thoát nhanh ở bên trái item, thẳng nút setting" -> nút thoát cùng
        // cỡ bánh răng ở mép TRÁI dải đáy, nên ba ô booster nhường chỗ cả hai đầu.
        var bw    = Math.min(72, L.barH - 8,
                             Math.floor((avail - gearW * 2 - 28 - bGap * 2) / 3));
        var bTotal = bw * 3 + bGap * 2;
        var bx0   = Math.round((W - bTotal) / 2);
        if (bx0 + bTotal > gearX - 10) bx0 = gearX - 10 - bTotal;
        if (bx0 < pad + gearW + 10) bx0 = pad + gearW + 10;
        var by    = L.barY + Math.round((L.barH - bw) / 2);

        // Chữ LEVEL chốt MÉP TRÁI, thẳng hàng với dãy thẻ mục tiêu ngay dưới nó — ảnh gốc
        // xếp hai thứ này thành một khối lề trái, không phải hai thứ rời căn giữa.
        var lvlX = pad;

        // NÚT DROP KHOÁ ĐÚNG TỈ LỆ ẢNH GỐC.
        //
        // Bản cũ cho nút ăn gần trọn bề ngang bàn (min(boardW-30, 430)) trên chiều cao
        // 48..102, ra tỉ lệ 3,8:1 tới 4,2:1. Đo trên ảnh chủ dự án gửi (IMG_0210) thì nút
        // gốc là 412 x 176 = 2,341:1 và chỉ rộng bằng 54,8% bàn — nó là một viên thuốc
        // gọn nằm giữa, không phải cái thanh chắn ngang màn.
        //
        // Khoá tỉ lệ không chỉ để giống ảnh: nút giờ là ẢNH 9-slice, mà 9-slice kéo quá
        // tay thì dải giữa bị bè ra trông thấy. Khoá rồi thì ruột nút (cụm đồng + chữ)
        // chỉ còn là phần trăm cố định — hết sạch loại lỗi "chữ đè lên đồng ở màn hẹp".
        // Chiều cao ưu tiên giữ nguyên; chỉ khi bàn quá hẹp mới hạ theo bề ngang.
        var dropH = L.dropH;
        var dropW = Math.round(dropH * PS2_DROP_AR);
        var dropMax = Math.min(L.boardW - 30, 430);
        if (dropW > dropMax) { dropW = dropMax; dropH = Math.round(dropW / PS2_DROP_AR); }

        return {
            lvl:   { x: lvlX, y: pillY, w: lvlW, h: pillH },
            gem:   { x: W - pad - pillW,         y: pillY, w: pillW, h: pillH },
            // Ô NHIỆM VỤ ăn TRỌN bề ngang hàng.
            //
            // Ba thứ từng chia hàng này với nó đều đã bị gỡ theo lệnh "giữ kim cương
            // thôi": hai ô hàng chờ (bản gốc không cho xem trước, và chính chúng là lý
            // do mỗi lần DROP chỉ ra một bậc — xem ps2Drop trong PocketSortDefs.js), rồi
            // đến ô tim và ba tấm live-ops. Không co tấm nhiệm vụ lại cho "cân": nó là
            // thứ DUY NHẤT nói cho người chơi biết màn này phải làm gì, để nó rộng hết
            // cỡ thì đọc được từ xa mà không cần nhìn kỹ.
            goal:  { x: pad, y: qy, w: avail, h: qh },
            drop:  { x: Math.round((W - dropW) / 2),
                     y: L.dropY + Math.round((L.dropH - dropH) / 2),
                     w: dropW, h: dropH },
            gear:  { x: gearX, y: gearY, w: gearW, h: gearW },
            exit:  { x: pad,   y: gearY, w: gearW, h: gearW },
            b0:    { x: bx0,                     y: by, w: bw, h: bw },
            b1:    { x: bx0 + bw + bGap,         y: by, w: bw, h: bw },
            b2:    { x: bx0 + (bw + bGap) * 2,   y: by, w: bw, h: bw }
        };
    },

    _buildHud: function () {
        var B = this._hudBoxes(), self = this;
        this._B = B;
        // App "một game" trên iOS: không được rời game -> bỏ nút thoát nhanh (ảnh + ô chạm, _onTouch xét B.exit) (anh 11/12)
        if (!this._canLeave()) B.exit = null;

        this._hud = new cc.Node();
        this.addChild(this._hud, PS2_Z_HUD);

        // VIÊN THUỐC KIM CƯƠNG LÀ ẢNH GỐC, không còn ps2Round.
        //
        // Bản gốc dùng PlateBackHudProgress.png (54x168 -> đã rút ra ps_pill.png) cho CẢ
        // hàng tim lẫn hàng kim cương ở đỉnh màn: một viên kem bo tròn hai đầu, mặt trên
        // sáng (242,224,193) chuyển dần xuống mép dưới nâu (174,141,102) — cái mép nâu đó
        // là thứ làm viên thuốc có độ dày, mà tự vẽ bằng ps2Round thì chỉ ra một khối
        // phẳng viền nâu. Em đã dò màu ảnh chụp của chủ dự án (237,222,193 ở mặt,
        // 235,219,185 phía dưới) rồi đối chiếu 360 sprite trong bundle mới chốt được đúng
        // file này.
        //
        // Ảnh 54x76 là viên thuốc DỌC: hai đầu trên/dưới bo tròn bán kính 27, hai cạnh
        // trái/phải thẳng. 9-slice theo CHIỀU NGANG với cap 24 px (tính trên ảnh gốc) giữ
        // nguyên hai đầu bo rồi kéo dài đoạn giữa — ra đúng viên thuốc nằm ngang. Kéo dọc
        // thì mất dải chuyển sắc, nên tuyệt đối không.
        // Reskin: viên thuốc kem của ví (bd/gem_pill 260x80 — tỉ lệ 3,25, hộp 118x34 = 3,47).
        var gemBg = PSAssets.button9('gem_pill', B.gem.w, B.gem.h, 40);
        gemBg.setPosition(B.gem.x + B.gem.w / 2, B.gem.y + B.gem.h / 2);
        this._hud.addChild(gemBg, 0);

        // "LEVEL 8" là chữ trần trên nền gỗ, KHÔNG có viên thuốc và KHÔNG có thanh kinh
        // nghiệm — em xoá cả hai. Lý do không phải thẩm mỹ: cấp giờ do bảng màn quyết
        // (ps2ApplyStage đặt st.lvl = PlayerLevel của màn), nên thanh xp chỉ còn là cái
        // vạch chạy theo một con số không điều khiển gì nữa. Thứ đo tiến trình thật bây
        // giờ là ô nhiệm vụ ngay bên dưới.
        // Reskin: chữ trắng viền nâu sẫm dày, cỡ 26 (đo mockup t30 04/11: "LEVEL 1" x 10..93).
        this._lvlTxt = ps2Text('LEVEL 1', 26, cc.color(255, 255, 255));
        this._lvlTxt.setAnchorPoint(cc.p(0, 0.5));
        this._lvlTxt.setPosition(B.lvl.x + 2, B.lvl.y + B.lvl.h / 2);
        this._hud.addChild(this._lvlTxt, 2);

        // Ô nhiệm vụ: tấm kem bo góc, mặt đồng tiền NHÌN THẲNG (ps_coin_*) bên trái và số
        // đồng còn thiếu bên phải. Dùng ảnh nhìn thẳng chứ không phải ảnh nghiêng của bàn
        // chơi: ở đây mục đích là ĐỌC RA BẬC, mà bậc chỉ đọc được khi thấy trọn mặt số.
        //
        // Xếp NGANG chứ không chồng dọc như bản trước. Tấm này giờ rộng gấp gần ba lần
        // (chỗ hai ô hàng chờ để lại), xếp dọc thì đồng tiền bé tí nằm giữa một khoảng
        // trắng mênh mông. Nằm ngang thì đồng tiền to gần bằng chiều cao tấm và con số
        // đứng cạnh nó — đọc được mục tiêu chỉ bằng một cái liếc.
        // ══ MỘT MÀN CÓ THỂ CÓ NHIỀU NHIỆM VỤ — NÊN CHỖ NÀY LÀ DÃY THẺ ═════════════
        //
        // Bản trước vẽ ĐÚNG MỘT cụm "GOAL — đồng tiền — xN", vì bên dưới `st.goal` chỉ
        // là một số nguyên. Bản gốc không thế: widget nhiệm vụ của nó là một DANH SÁCH
        // thẻ (sharedui_assets_all/GoalsWidgetHudElement/*.json có `cardPrefab` +
        // `itemsRoot`, còn GoalCardView/*.json có `coinIcon` + `remainingLabel` +
        // `completedMark`), và trong 166 màn gốc có 31 màn hiện hai thẻ cùng lúc —
        // thường là "1 đồng bậc trên + 9 đồng bậc dưới", tức đúng câu chủ dự án nói:
        // bậc to hơn coin đang có nên PHẢI gộp mới đạt. Xem ps2StageGoals() bên Defs.
        //
        // Dựng SẴN đủ số thẻ tối đa rồi ẩn bớt, không dựng lại mỗi màn: nền thẻ là
        // DrawNode, dựng lại mỗi lần đổi màn là dựng lại buffer cho một hình không đổi
        // (và đây chính là loại thao tác đã từng làm crash SpiderMonkey ở game khác).
        // Đổi màn chỉ còn setPosition/setVisible/setString.
        //
        // KHÔNG CÒN KHAY NỀN SAU DÃY THẺ.
        //
        // Bản trước vẽ hai lớp ps2Round làm một cái khay kem có viền nâu, thẻ nằm trong
        // đó. Cái khay ấy là em bịa: soi ảnh chụp bản gốc (ref_topbar) thì hai thẻ mục
        // tiêu đặt THẲNG lên nền gỗ, không có tấm nào phía sau. Thẻ đã là ảnh gốc
        // (GoalCardBack2) vốn tự có khung kem riêng, nhồi thêm khay kem nữa thành ra
        // kem chồng kem — đúng kiểu "ghép" chủ dự án bảo bỏ.
        var gb = B.goal;

        // ══ DÒNG CHỮ "Objective to complete:" ĐÃ GỠ ═══════════════════════════════
        //
        // Nó vào đây từ lệnh "chỗ goal hiển thị text kiểu 'mục tiêu phải hoàn thành:'
        // viết bằng tiếng anh", nhưng ảnh gốc anh gửi sau đó (IMG_0209) không có dòng nào
        // như thế: dưới chữ "LEVEL 10" là thẳng dãy thẻ, mỗi thẻ tự có đồng xu bậc mấy và
        // số còn thiếu in ngay dưới. Tấm thẻ ĐÃ là câu nói đó rồi.
        //
        // Và nó tốn đúng thứ đang thiếu: một dòng chữ + hai vành hở ăn ~28 px, cộng với
        // dải ví tách riêng nữa là 50 px — chính 50 px mà anh bảo "ko có chỗ cho banner".
        // Gỡ dòng chữ, gộp hai dải (xem PS2_TOP_H bên Defs) thì thẻ VẪN cao 80 px.
        //
        // Bề ngang thẻ KHÔNG tự đặt mà bám tỉ lệ ẢNH GỐC: nền thẻ là ps_goal_card.png
        // (GoalCardBack2, 144x169 => 0,852). Đặt khác tỉ lệ ảnh là ép ảnh giãn lệch —
        // đúng lỗi chủ dự án bắt ở nút DROP.
        var cardH = gb.h - 8;
        var cardW = Math.round(cardH * PS2_GOAL_CARD_AR);
        var cIco  = Math.round(cardH * 0.54);     // mockup t30: đồng 43 đv trên thẻ 80
        var gcy   = gb.y + Math.round(gb.h / 2);

        this._goalGeo   = { cardW: cardW, cardH: cardH, gap: PS2_GOAL_GAP, cy: gcy, ico: cIco };
        this._goalCards = [];
        for (var gi = 0; gi < PS2_GOAL_CARDS; gi++) {
            var card = new cc.Node();
            card.setPosition(gb.x, gcy);
            this._hud.addChild(card, 2);

            // NỀN THẺ LÀ ẢNH GỐC, không còn ps2Round tự vẽ.
            //
            // GoalCardBack2.png của bản gốc không phải một khối bo góc trơn: nó có khung
            // kem ngoài, ô lõm sẫm ở giữa (chỗ đặt đồng tiền) và một dải kem ở đáy (chỗ
            // đặt con số còn thiếu). Ba tầng đó là lý do thẻ nhìn ra thẻ; vẽ lại bằng
            // một hình chữ nhật bo góc thì mất sạch, đúng thứ chủ dự án bảo "tìm lại
            // toàn bộ resource gốc cho tao".
            var cbg = PSAssets.makeH('goal_card', cardH);
            card.addChild(cbg, 0);

            // SỐ BẬC IN LÊN MẶT ĐỒNG. Bộ ps_coin_* là đĩa màu trơn, không có số vẽ sẵn —
            // chỉ bàn chơi mới có số, mà số đó là nhãn ccui.Text dựng riêng (xem _tags).
            // Thiếu nó thì thẻ nhiệm vụ hiện một chấm tròn tím vô nghĩa: người chơi biết
            // "cần 2 đồng" nhưng không biết đồng NÀO, mà toàn bộ nhiệm vụ nằm ở chữ
            // "đồng nào". Mười bốn bậc chỉ khác nhau ở sắc màu, mắt không phân biệt nổi.
            //
            // 0,133 và -0,299 ở dưới KHÔNG phải số ướm: quét cột giữa ps_goal_card.png
            // ra ô lõm sẫm chiếm y 11..113 và dải kem đáy chiếm y 114..156 (ảnh 144x169,
            // tâm ở 84,5). Quy về tâm ảnh: tâm ô lõm +22,5 px = +0,133·h, tâm dải kem
            // -50,5 px = -0,299·h. Đồng tiền phải rơi đúng lòng ô lõm, con số phải rơi
            // đúng dải kem — lệch ra là nhìn thấy ngay vì hai vùng đó khác màu rõ.
            var cIcoSp = PSAssets.make(PSAssets.coinName(1), cIco);
            cIcoSp.setPosition(0, Math.round(cardH * PS2_GOAL_ICO_Y));
            card.addChild(cIcoSp, 1);

            // Ảnh số dập nổi (04/11 lượt 2) đặt đúng tâm ảnh đồng — độ lệch đã nằm trong PS2_NUM_R.
            var cNum = ps2CoinNum(cIco);
            cNum.setPosition(0, Math.round(cardH * PS2_GOAL_ICO_Y));
            card.addChild(cNum, 2);

            // Con số dưới thẻ là SỐ CÒN THIẾU, không phải tổng: bản gốc đặt tên trường
            // là `remainingLabel` (sharedui_assets_all/GoalCardView/*.json).
            var cTxt = ps2Text('0', Math.max(13, Math.round(cardH * 0.26)),
                               cc.color(74, 34, 16), false);
            cTxt.setPosition(0, Math.round(cardH * PS2_GOAL_NUM_Y));
            card.addChild(cTxt, 2);

            // completedMark của bản gốc: dấu tích xanh đè lên thẻ đã xong. Vẽ MỘT LẦN
            // rồi chỉ bật/tắt.
            // Ảnh gốc là SlotCompleted.png (đã có sẵn trong res: ps_slot_done, 64x64) —
            // đĩa tròn xanh lá có dấu tích trắng viền đen. Bản cũ vẽ hai nét drawSegment
            // xanh trần: không có đĩa, không có viền, nằm trên nền kem của thẻ thì nhạt
            // nhoè. Ảnh có sẵn mà lại đi vẽ tay đúng là chỗ chủ dự án bắt.
            var cOk = PSAssets.make('done', Math.round(cardH * 0.46));
            cOk.setPosition(0, Math.round(cardH * PS2_GOAL_ICO_Y));
            cOk.setVisible(false);
            card.addChild(cOk, 3);

            this._goalCards.push({ node: card, ico: cIcoSp, num: cNum, txt: cTxt, ok: cOk });
        }

        // Ô TIM ĐÃ GỠ. Nó đếm ngược một thứ không tồn tại: ván này không có chỗ nào
        // trừ mạng, không có màn hình "hết tim, chờ 8 phút hoặc trả tiền". Một cái
        // đồng hồ chạy mà không nối vào luật chơi thì chỉ tổ làm người chơi ngờ rằng
        // lát nữa mình sẽ bị chặn. Đỉnh màn giờ đúng hai thứ: đang ở cấp mấy, và có
        // bao nhiêu kim cương.
        var gemIco = PSAssets.make('gem', 34);
        gemIco.setPosition(B.gem.x + 26, B.gem.y + B.gem.h / 2);
        this._hud.addChild(gemIco, 2);
        this._gemIco = gemIco;                 // nảy mỗi lần gem về ví (_gemGot)
        this._gemIcoS = gemIco.getScale();
        this._gemTxt = ps2Text('0', 22, cc.color(74, 34, 16), false);
        this._gemTxt.setAnchorPoint(cc.p(0.5, 0.5));
        this._gemTxt.setPosition(B.gem.x + 44 + (B.gem.w - 44) / 2, B.gem.y + B.gem.h / 2);
        this._hud.addChild(this._gemTxt, 2);
        this._gemPos = cc.p(B.gem.x + 26, B.gem.y + B.gem.h / 2);

        // BA TẤM LIVE-OPS ĐÃ GỠ ("Level 8" xe cứu hộ, "Level 5" lịch điểm danh,
        // "TREASURE" rương báu). Cả ba chưa bao giờ mở ra được cái gì — chúng là ảnh
        // chụp lại giao diện của bản gốc, nơi có máy chủ sự kiện đứng sau. Ở đây chúng
        // chỉ là ba cái khoá vĩnh viễn, và cái khoá vĩnh viễn thì tệ hơn chỗ trống:
        // nó hứa một trò chơi lớn hơn trò chơi thật.
        // Toast nằm giữa nút DROP và hàng booster (mockup b07). Khe đó hẹp hơn viên toast nên
        // lớp toast đặt DƯỚI nút DROP (DROP = PS2_Z_HUD + 2) và TRÊN hàng booster: mép trên
        // chạm DROP thì DROP đè lên, không bao giờ toast che chữ DROP.
        this._toastN = new cc.Node();
        // Anh 05/11: thông báo nằm TRÊN mọi thứ (kể cả bảng đang mở), không để nút / booster che.
        this.addChild(this._toastN, PS2_Z_PANEL + 10);
        // Bong bóng gợi ý booster: TRÊN nút DROP (PS2_Z_HUD + 2), dưới banner / bảng / tutorial.
        this._tipN = new cc.Node();
        this.addChild(this._tipN, PS2_Z_HUD + 3);
        this._tipNode = null;
    },

    /**
     * Nút DROP — BA ẢNH GỐC GHÉP LẠI, KHÔNG CÒN NÉT VẼ TAY NÀO.
     *
     * ══ VÌ SAO BỎ HẾT BẢN TỰ VẼ ═══════════════════════════════════════════════════
     *
     * Hai lần trước em đo ảnh chụp nút gốc tới từng điểm ảnh rồi ĐẮP LẠI bằng ps2Frame
     * + ps2Ellipse: vòng vàng, đĩa kem, ba lớp bầu dục xanh. Càng đo kỹ càng ra xấu, và
     * chủ dự án chốt lại bằng một câu: "nút drop m vẽ méo xẹo vậy, tìm resource từ game
     * gốc đi, khả năng có sẵn btn, ảnh 2 đồng coin có khi sẵn trong btn hoặc ảnh riêng,
     * ko phải ghép như mày".
     *
     * Anh nói đúng, và tệ hơn thế: ẢNH ĐÃ NẰM SẴN TRONG res TỪ ĐẦU.
     *   res/PocketSort/ps_btn_green.png  = ButtonBrGreen.png (142x156) của bản gốc
     *   res/PocketSort/ps_btn_red.png    = ButtonBrRed.png
     *   res/PocketSort/ps_coins_dbl.png  = CoinsDblIcon.png (165x129) — ĐÚNG cụm hai
     *                                      đồng vàng trên nút, một ảnh liền, không ghép
     * Hai ảnh nút thì em nạp rồi nhưng chỉ dùng cho chỗ khác; ảnh cụm đồng thì chưa ai
     * lôi ra. Bầu dục vẽ tay không bao giờ ra được cái gờ nổi + vành khía của ảnh thật,
     * nên mọi công đo đạc trước đó là công cốc.
     *
     * ══ CÁCH KÉO NÚT VUÔNG THÀNH NÚT DÀI ══════════════════════════════════════════
     *
     * Ảnh nút gốc gần vuông (142x156), chỗ cần là viên thuốc nằm ngang. Kéo bằng
     * setScaleX riêng thì vành be dày ra ngang, mỏng đi dọc — đúng cái "méo xẹo".
     * Nên: PSAssets.button9() 9-slice CHỈ THEO CHIỀU NGANG (xem chú thích ở đó).
     *
     * ══ VÀ HỘP NÚT BỊ KHOÁ ĐÚNG TỈ LỆ ẢNH GỐC ════════════════════════════════════
     *
     * Trên ảnh IMG_0210 nút chiếm 412 x 176, tức 2,341 : 1, và chỉ rộng bằng 54,8% bề
     * ngang bàn. Bản cũ cho nút ăn gần trọn bàn (dw = min(boardW-30, 430)) nên tỉ lệ
     * chạy tới 4,2 : 1 — vừa không giống ảnh, vừa đẻ ra cả một trang phép co để chữ
     * khỏi bò vào cụm đồng. _hudBoxes() giờ khoá hộp theo PS2_DROP_AR, nên ruột nút
     * chỉ còn là mấy phần trăm cố định (ps2DropGeom) và không thể đè nhau nữa.
     */
    _buildDrop: function () {
        var b = this._hudBoxes().drop;
        this._drop = new cc.Node();
        this.addChild(this._drop, PS2_Z_HUD + 2);

        // RESKIN: nút DROP là MỘT ẢNH Codex vẽ đúng mockup t30 — thân vàng bóng, xoáy lửa
        // + hai đồng vàng bên trái, chữ "DROP" trắng viền đỏ sẫm bên phải (bd/drop). Bản
        // cảnh báo (bấm là thua) là cùng nút, thân ĐỎ (bd/drop_red). Hộp nút đã khoá theo
        // tỉ lệ ảnh (PS2_DROP_AR) nên chỉ cần co đều, không còn 9-slice + ghép cụm đồng.
        this._dropOk = this._dropFace(b, 'drop');
        this._dropNo = this._dropFace(b, 'drop_red');
        this._dropNo.setVisible(false);
    },

    /**
     * Một mặt nút DROP (vàng = bấm được, đỏ = bấm là thua).
     *
     * Dựng SẴN cả hai mặt rồi chỉ setVisible để đổi. Không dựng lại sprite mỗi lần đổi
     * trạng thái: nút này đổi mặt sau gần như mỗi nước đi.
     */
    _dropFace: function (b, name) {
        var sp = PSAssets.makeStretch(name, b.w, b.h);
        sp.setPosition(b.x + b.w / 2, b.y + b.h / 2);
        sp.__sx = sp.getScaleX();
        sp.__sy = sp.getScaleY();
        this._drop.addChild(sp, 0);
        return sp;
    },

    /** Nút DROP bị nhấn: nén (rộng ra, thấp xuống) rồi bung easeBackOut + tiếng bấm + rung rất nhẹ. */
    _dropPress: function () {
        var f = [this._dropOk, this._dropNo], i;
        for (i = 0; i < f.length; i++) {
            var sp = f[i];
            if (!sp || sp.__sx === undefined) continue;
            sp.stopAllActions();
            sp.setScale(sp.__sx, sp.__sy);
            sp.runAction(cc.sequence(cc.scaleTo(0.06, sp.__sx * 1.06, sp.__sy * 0.86),
                                     cc.scaleTo(0.20, sp.__sx, sp.__sy).easing(cc.easeBackOut())));
        }
        PocketSortSoundEngine.playPress();
        this._buzz(0.02);
    },

    /**
     * Thanh đáy: bánh răng — ba booster.
     *
     * Ảnh gốc có ba tấm ghi "Level 2 / Level 4 / Level 7", tức ba booster khoá theo cấp.
     * Bỏ khoá theo lệnh "3 item dưới ko khoá theo level": cả ba dùng được ngay từ ván
     * đầu. Khoá theo cấp ở bản gốc có lý do của nó — nó là lịch dạy, mở dần cho người
     * mới. Nhưng ở đây ba booster này đã có giá GEM rồi; khoá thêm một lần nữa theo cấp
     * là chặn hai lớp cho cùng một thứ, và người chơi nhìn ra ba cái ổ khoá vĩnh viễn
     * chứ không nhìn ra ba món đồ.
     */
    _buildBar: function () {
        var B = this._hudBoxes(), i;
        this._bar = new cc.Node();
        this.addChild(this._bar, PS2_Z_HUD);

        // ══ KHÔNG CÒN DrawNode Ở THANH ĐÁY ═════════════════════════════════════════
        //
        // Bản cũ có this._barDn: mỗi lần _refreshHud() chạy là dn.clear() rồi ps2Round
        // lại đĩa bánh răng và ba ô booster. Hai cái sai chồng nhau:
        //   1. Chủ dự án đã chỉ mặt: "tìm resource từ game gốc đi... ko phải ghép như
        //      mày". Cả bốn khối này đều CÓ ảnh gốc sẵn trong res (ps_gear_back =
        //      SettingsButtonBack, ps_slot_orange = ButtonSlotOrange, ps_slot_lock =
        //      ButtonSlotLocked, ps_badge_red/green = CounterRed/CounterGreen).
        //   2. clear-rồi-vẽ-lại một DrawNode nhiều lần là đúng đường vào SIGSEGV đã
        //      dính ở Two Cars (rác cc.p làm hỏng bộ nhớ SpiderMonkey). _refreshHud()
        //      chạy sau MỖI nước đi, nên đây là chỗ nguy nhất trong game.
        // Giờ ảnh đặt một lần ở đây; _refreshBar chỉ còn đổi texture và đổi chữ.
        // Reskin: bánh răng là MỘT ảnh (nút tròn vàng có bánh răng, bd/gear), không còn đĩa
        // nền + icon ghép.
        var gearIco = PSAssets.makeH('gear', B.gear.h);
        gearIco.setPosition(B.gear.x + B.gear.w / 2, B.gear.y + B.gear.h / 2);
        this._bar.addChild(gearIco, 2);
        // Nút thoát nhanh (anh 05/11): cùng cỡ, cùng hàng bánh răng, mép trái; chạm = hộp LEAVE GAME?.
        // Anh 05/11: "2 nút size bằng nhau". Ảnh btn_exit là Codex SỬA THẲNG trên ảnh bánh răng (cùng đĩa, cùng viền);
        // harness dựng ra bằng nhau (95 x 97 / 95 x 98) nhưng máy BlueStacks đo viền 94 x 96 so với 96 x 98 (1,021 thì
        // vọt 98 x 100) -> phóng 1,01 cho trên máy hai nút bằng nhau.
        if (B.exit && this._canLeave()) {   // _hudBoxes() dựng lại B mới (B.exit còn) - hỏi lại (anh 11/12)
            var exitIco = PSAssets.makeH('btn_exit', B.exit.h * 1.01);
            exitIco.setPosition(B.exit.x + B.exit.w / 2, B.exit.y + B.exit.h / 2);
            this._bar.addChild(exitIco, 2);
        }

        // Tên là `_bTile` chứ KHÔNG phải `_boost`.
        //
        // Bản trước đặt trùng tên với `this._boost` — biến giữ booster ĐANG BẬT ('swap' /
        // 'magnet' / 'tow'). Dựng thanh đáy xong là `this._boost` thành một mảng 3 phần
        // tử, tức luôn truthy, nên `_onSlot` rẽ thẳng vào `_boostSlot` ở MỌI cú chạm ô:
        // không nhấc được coin, không đi được nước nào, cả game chỉ còn cái nút DROP.
        // Chưa kể `_panelOpen` gán `this._boost = null` để tắt booster — lần `_refreshBar`
        // kế tiếp đọc `.length` của null là văng.
        this._bTile = [];
        for (i = 0; i < 3; i++) {
            var b = B['b' + i], def = PS_BOOSTERS[i];
            var cx = b.x + b.w / 2, cy = b.y + b.h / 2;

            // Ô nền = ButtonSlotOrange (ps_slot_orange). Co theo CHIỀU CAO, không kéo
            // giãn hai chiều: ảnh 110x104 hơi bè ngang, thu theo cao thì ô rộng thêm
            // 3 px mỗi bên — vẫn lọt khe 14 px giữa hai ô.
            // Quầng sáng nằm DƯỚI ô nền (z -1): chỉ ô đang bật mới bật nó lên, hai ô kia
            // tối om — đó là vế "chỉ item đó sáng" của #191. Dựng sẵn ở đây rồi giấu đi,
            // chứ không tạo/huỷ mỗi lần bật: tạo sprite giữa ván là một cú nạp texture
            // đúng lúc người chơi đang chờ phản hồi.
            // 04/11 (mockup b07): món ĐANG BẬT có quầng VÀNG rõ ôm sát ô — viền sáng là ảnh
            // bd/slot_glow 9-slice (cộng màu) bao quanh ô, thêm quầng mềm fx_glow phía sau.
            // Hai món kia KHÔNG bị dìm mờ nữa.
            // Hai lớp, hai node: quầng mềm nằm DƯỚI ô nền (z -1) nên chỉ loang ra NGOÀI ô; viền
            // nằm TRÊN ô nền (z 1, dưới icon). Gộp chung một node trên ô (bản đầu) thì cả quầng
            // cộng sáng đè lên ô — ô đỏ bạc thành cam nhạt, khác mockup (soát máy 04/11).
            var glow = new cc.Node();
            glow.setPosition(cx, cy);
            glow.setCascadeOpacityEnabled(true);
            glow.setOpacity(0);
            glow.setVisible(false);
            this._bar.addChild(glow, -1);
            // Quầng nằm sau ô nên phần lọt ra ngoài mới thấy: 1,85 ô (mockup b07 loang ~12 đv
            // quanh ô; 1,55 như bản trước thì sau ô chỉ còn một vệt mảnh).
            var soft = PSAssets.make('fx_glow', Math.round(b.w * 1.85));
            if (soft.setBlendFunc) soft.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            glow.addChild(soft, 0);
            var rim = new cc.Node();
            rim.setPosition(cx, cy);
            rim.setCascadeOpacityEnabled(true);
            rim.setOpacity(0);
            rim.setVisible(false);
            this._bar.addChild(rim, 1);
            var ring = new ccui.Scale9Sprite(PSAssets.path('slot_glow'));
            var rs = ring.getContentSize();
            ring.setCapInsets(cc.rect(56, 56, Math.max(1, rs.width - 112), Math.max(1, rs.height - 112)));
            var rk = 0.42;
            ring.setContentSize(cc.size(Math.round((b.w + 20) / rk), Math.round((b.h + 18) / rk)));
            ring.setScale(rk);
            if (ring.setBlendFunc) ring.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            rim.addChild(ring, 0);

            // Reskin: ô vuông đỏ viền vàng (bd/tile) — mockup t30 (70 đv ngang).
            var back = PSAssets.make('tile', b.w);
            back.setPosition(cx, cy);
            this._bar.addChild(back, 0);

            var ico = PSAssets.makeBooster(def.id, Math.round(b.w * 0.60));
            ico.setPosition(cx, cy + Math.round(b.h * 0.03));
            this._bar.addChild(ico, 2);

            // Huy hiệu góc dưới-phải, đúng chỗ ảnh gốc đặt: đỏ + số khi còn lượt, xanh
            // + dấu cộng khi hết. Ổ khoá đã gỡ cùng luật khoá theo cấp — hết lượt là
            // mời mua, không phải chặn.
            // Mockup t30/b07: đĩa đỏ ~26 đv, tâm cách góc dưới-phải ô (-11, +10).
            var bd = Math.round(b.h * 0.37);
            var badge = PSAssets.makeH('badge_red', bd);
            badge.setPosition(cx + Math.round(b.w * 0.34), cy - Math.round(b.h * 0.32));
            this._bar.addChild(badge, 3);

            var lab = ps2Text('', Math.max(11, Math.round(bd * 0.52)),
                              cc.color(255, 255, 255));
            lab.setPosition(badge.getPositionX(),
                            badge.getPositionY() + Math.max(1, Math.round(bd * 0.04)));
            this._bar.addChild(lab, 4);

            // DẢI GIÁ TRÊN Ô ĐÃ GỠ (04/11, mockup b07): hết lượt thì huy hiệu ĐỎ in "0" như
            // mockup. Bấm vào vẫn đi đúng đường cũ (_useBooster: đủ gem thì trả gem bật luôn,
            // thiếu thì mở bảng GET GEMS ghi rõ "Need N more").
            this._bTile.push({ def: def, back: back, ico: ico, badge: badge,
                               lab: lab, bd: bd, box: b, glow: glow, rim: rim });
        }
    },

    // ─── Làm mới HUD ─────────────────────────────────────────────────────────

    _refreshHud: function () {
        var st = this._st;

        this._lvlTxt.setString('LEVEL ' + st.lvl);
        this._refreshGoal();
        // Gem vừa về ví thì số đang ĐẾM LÊN (_gemGot) — để nhịp đếm tự tới số cuối, không nhảy thẳng.
        if (this._gemCnt !== this._gemTxt) {
            this._gemShown = PSProfile.gems();
            this._gemTxt.setString('' + this._gemShown);
        }

        this._refreshBar();
        this._refreshDrop();
    },

    /**
     * Dãy thẻ nhiệm vụ: mỗi thẻ một bậc coin + số đồng CÒN THIẾU.
     *
     * Dãy thẻ chốt MÉP TRÁI, thẳng cột với chữ "LEVEL n" ở dòng trên — ảnh gốc xếp hai
     * thứ này thành một khối lề trái ở góc trên-trái màn. Bản trước căn giữa cả bề
     * ngang, nên màn một thẻ thì cái thẻ duy nhất trôi ra giữa màn còn chữ LEVEL đứng
     * một mình bên trái: hai dòng của cùng một khối mà không dòng nào thẳng dòng nào.
     */
    _refreshGoal: function () {
        var st = this._st, gb = this._B.goal, G = this._goalGeo, i;
        var goals = (st.goals && st.goals.length) ? st.goals : [];
        var n = Math.max(1, Math.min(PS2_GOAL_CARDS, goals.length));
        var x0 = gb.x + 2;

        var cx = x0 + G.cardW / 2;
        for (i = 0; i < this._goalCards.length; i++) {
            var c = this._goalCards[i];
            if (i >= n) { c.node.setVisible(false); continue; }

            var g = goals[i] || { tier: ps2GoalTier(st), need: 1, got: 0 };
            // GIỮ SỐ LẠI trong lúc đồng xu còn đang bay lên thẻ (xem _goalFly). ps2Merges
            // đã cộng `got` ngay lúc gộp, nên không giữ thì con số tụt xuống trước khi
            // đồng xu cất cánh — người chơi thấy "x2 -> x1" rồi mới thấy xu bay tới, tức
            // là hiệu ứng đi sau kết quả, mất sạch cái nối nhân-quả.
            var hold = (this._goalHold && this._goalHold[g.tier]) || 0;
            var left = Math.max(0, g.need - g.got + hold);
            c.node.setVisible(true);
            c.node.setPosition(cx + i * (G.cardW + G.gap), G.cy);
            PSAssets.swap(c.ico, PSAssets.coinName(g.tier), G.ico);
            ps2SetCoinNum(c.num, g.tier);
            c.txt.setString('x' + left);
            c.ok.setVisible(left === 0);
            c.ico.setVisible(left > 0);
            c.num.setVisible(left > 0);

            // Spec D10: gần xong (còn <= 1/4 số cần, ít nhất 1) thì thẻ phập phồng; vừa về 0 thì dấu tích ĐẬP
            // xuống + chùm gem. So với lần vẽ trước (c.left / c.tier): đổi bộ mục tiêu thì không tính là "xong".
            var near = left > 0 && left <= Math.max(1, Math.ceil(g.need * 0.25));
            if (near && !c.pulse) {
                c.pulse = true;
                c.node.stopActionByTag(PS2_TAG_PULSE);
                var pa = cc.repeatForever(cc.sequence(cc.scaleTo(0.45, 1.07).easing(cc.easeSineInOut()),
                                                      cc.scaleTo(0.45, 1.0).easing(cc.easeSineInOut())));
                pa.setTag(PS2_TAG_PULSE);
                c.node.runAction(pa);
            } else if (!near && c.pulse) {
                c.pulse = false;
                c.node.stopActionByTag(PS2_TAG_PULSE);
                c.node.setScale(1);
            }
            if (left === 0 && c.left > 0 && c.tier === g.tier) this._goalDone(c);
            c.left = left;
            c.tier = g.tier;
        }
    },

    /** Thẻ mục tiêu vừa xong: dấu tích từ to x2,4 đập xuống + 6 viên gem lẻ bung quanh thẻ + tiếng + rung. */
    _goalDone: function (c) {
        var ok = c.ok, i;
        if (ok.__s0 === undefined) ok.__s0 = ok.getScale();
        var s0 = ok.__s0;
        ok.stopAllActions();
        ok.setScale(s0 * 2.4);
        ok.setOpacity(0);
        ok.runAction(cc.spawn(cc.fadeTo(0.08, 255), cc.scaleTo(0.24, s0).easing(cc.easeBackOut())));
        var cp = c.node.getPosition(), op = ok.getPosition();
        var x = cp.x + op.x, y = cp.y + op.y, d = Math.round(this._goalGeo.cardH * 0.7);
        for (i = 0; i < 6; i++) {
            var a = (i / 6) * Math.PI * 2 + 0.3;
            var g = PSAssets.make(i % 2 ? 'gem_loose_b' : 'gem_loose_a', 18);
            g.setPosition(x, y);
            g.setScale(g.getScale() * 0.5);
            this.addChild(g, PS2_Z_BANNER);
            g.runAction(cc.sequence(
                cc.delayTime(0.06),
                cc.spawn(cc.moveBy(0.42, Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d)).easing(cc.easeSineOut()),
                         cc.scaleBy(0.42, 2.0), cc.rotateBy(0.42, 160),
                         cc.sequence(cc.delayTime(0.22), cc.fadeOut(0.20))),
                cc.removeSelf()));
        }
        PocketSortSoundEngine.playGoalDone();
        this._buzz(0.04);
    },

    /**
     * Nhiệm vụ vừa tụt một nấc: đập nhẹ đúng THẺ vừa được chấm, không đập cả dãy —
     * màn hai thẻ mà cả hai cùng nảy thì không ai biết mình vừa hoàn thành cái nào.
     *
     * Số nảy 1.15 lần trong 0.1 giây — đúng ProgressPunchScale / ProgressPunchDurationSec
     * trong GameplayData của bản gốc, không phải em bịa nhịp.
     */
    _goalPunch: function (tier) {
        var goals = (this._st.goals || []), idx = 0, i;
        for (i = 0; i < goals.length; i++) if (goals[i].tier === tier) { idx = i; break; }
        this._refreshGoal();
        var c = this._goalCards[Math.min(idx, this._goalCards.length - 1)];
        if (!c) return;

        c.txt.stopAllActions();
        c.txt.setScale(1);
        c.txt.runAction(cc.sequence(cc.scaleTo(0.10, 1.15), cc.scaleTo(0.10, 1.0)));
        // Số bậc là node ANH EM của đồng xu, không phải node con, nên phải lắc riêng —
        // quên nó thì đồng xu nghiêng qua nghiêng lại còn con số đứng im giữa mặt đồng.
        var wob = function (nd) {
            nd.stopAllActions();
            nd.runAction(cc.sequence(cc.rotateTo(0.06, -10), cc.rotateTo(0.12, 10),
                                     cc.rotateTo(0.06, 0)));
        };
        wob(c.ico);
        wob(c.num);
    },

    // ─── Đồng xu bay lên thẻ mục tiêu ────────────────────────────────────────
    //
    // Anh: "merge đc goal có hiệu ứng bay lên trên chỗ goal, bay đến nơi, số trừ".
    // Bản gốc làm đúng thế — trong bundle sharedui còn nguyên tên component `GoalFly`
    // và `GoalFlyBezierMover` bên cạnh `GoalCardView`.
    //
    // Chỗ khó không phải cái đường bay mà là THỨ TỰ. ps2Merges() cộng `got` ngay lúc
    // tính nước đi, xong _endTurn lại gọi _refreshHud -> _refreshGoal. Cứ để vậy thì số
    // trên thẻ tụt ngay lúc mười viên còn đang dồn về tâm, đồng xu bay tới chỉ còn là
    // một cái bóng đi sau. Nên có "phiếu giữ": bao nhiêu đồng đang bay thì cộng bấy
    // nhiêu vào số CÒN LẠI hiển thị, đồng nào hạ cánh mới trả phiếu.
    //
    // Đường bay dựng bằng HAI chặng cc.moveTo (lên đỉnh cung rồi đổ xuống thẻ) chứ không
    // dùng cc.bezierTo: đây đúng loại API dễ vắng mặt trong JSB rồi hỏng câm ở bản
    // release, y như cc.drawSolidPoly đã làm mất xe ở Two Cars. moveTo/scaleTo/rotateBy
    // thì cả file này đang dùng, chắc chắn có.

    _goalHoldAdd: function (tier) {
        this._goalHold = this._goalHold || {};
        this._goalHold[tier] = (this._goalHold[tier] || 0) + 1;
    },

    _goalRelease: function (tier) {
        if (!this._goalHold || !this._goalHold[tier]) return;
        this._goalHold[tier] -= 1;
        if (!this._goalHold[tier]) delete this._goalHold[tier];
    },

    _goalFly: function (slot, tier, done) {
        var self = this, L = this._L;
        var goals = (this._st.goals || []), idx = -1, i;
        for (i = 0; i < goals.length; i++) if (goals[i].tier === tier) { idx = i; break; }
        var card = (idx >= 0 && idx < this._goalCards.length) ? this._goalCards[idx] : null;

        var land = function () {
            self._goalRelease(tier);
            self._goalPunch(tier);
            if (done) done();
        };
        // Không tìm ra thẻ (màn vừa đổi mục tiêu giữa chừng): trả phiếu ngay, đừng treo
        // chuỗi gộp lại chờ một chuyến bay không có đích.
        if (!card || !card.node.isVisible()) { land(); return; }

        var from = psSlotPos2(L, slot);
        var cp   = card.node.getPosition(), G = this._goalGeo;
        // Đáp đúng lòng ô lõm của thẻ (chỗ đồng in trên thẻ), không phải tâm thẻ.
        var to   = cc.p(cp.x, cp.y + Math.round(G.cardH * PS2_GOAL_ICO_Y));
        // NÚT đồng (makeCoin3d) chứ không phải sprite trần: scale-co nằm ở CON nên 0,25 -> 1 -> cỡ
        // thẻ bên dưới là tỉ lệ so với đúng cỡ đồng trên bàn. Bản trước dùng sprite trần, setScale(0,25)
        // xoá mất scale-co: tới đỉnh cung đồng to bằng ảnh gốc 128 đv (~2 lần đồng trên bàn).
        // Nhãn bậc là con của nút nên bay / xoay / co cùng đồng (anh 04/11).
        var fly  = PSAssets.makeCoin3d(tier, L.coinD);
        this._flyTag(fly, tier);
        var landS = (G.ico > 0 && L.coinD > 0) ? (G.ico / L.coinD) : 0.42;
        fly.setPosition(from.x, from.y);
        fly.setScale(0.25);
        this.addChild(fly, PS2_Z_BANNER);

        // Đỉnh cung lệch về phía thẻ để đường bay là một nét cong, không phải chữ V.
        var apex = cc.p(Math.round((from.x + to.x) / 2 + (to.x >= from.x ? 30 : -30)),
                        Math.round(Math.max(from.y, to.y) + L.cellH * 0.26));

        fly.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.16, apex).easing(cc.easeSineOut()),
                     cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut())),
            cc.spawn(cc.moveTo(0.30, cc.p(to.x, to.y)).easing(cc.easeSineIn()),
                     cc.scaleTo(0.30, landS),
                     cc.rotateBy(0.30, 360)),
            cc.callFunc(function () {
                if (self._leaving) return;
                PocketSortSoundEngine.playReveal();
                land();
            }),
            cc.removeSelf()));
    },

    /**
     * Thanh đáy chỉ ĐỔI ẢNH, không vẽ lại gì.
     *
     * Hàm này chạy sau mỗi nước đi (qua _refreshHud). Bản cũ clear rồi vẽ lại bốn khối
     * bo góc bằng DrawNode ở đây — vừa không phải art gốc, vừa là đúng kiểu dùng
     * DrawNode đã gây SIGSEGV ở Two Cars. Giờ chỉ còn đổi texture ô nền, đổi ảnh huy
     * hiệu và đổi chữ.
     */
    _refreshBar: function () {
        var i, armed = this._boost;
        for (i = 0; i < this._bTile.length; i++) {
            var bs = this._bTile[i], n = PSProfile.boosterCount(bs.def.id);
            // Ô NỀN LUÔN LÀ ButtonSlotOrange, kể cả khi hết lượt.
            //
            // Trước đây hết lượt thì đổi sang ButtonSlotLocked — một tấm xám gần trong
            // suốt. Ba món hết lượt cùng lúc (đúng lúc mới vào game) là cả hàng đáy chỉ
            // còn ba vệt mờ, đúng như anh tả "3 button item bị mờ background": nhìn ra ba
            // nút hỏng chứ không ra ba món đồ đang mời mua. Trạng thái hết lượt đã có
            // huy hiệu XANH mang dấu + nói hộ rồi, không cần dìm cả ô.
            PSAssets.swap(bs.back, 'tile', 0);
            var s0 = bs.box.w / Math.max(1, bs.back.getContentSize().width);

            // Mockup b07: hết lượt vẫn là huy hiệu ĐỎ, in "0".
            PSAssets.swap(bs.badge, 'badge_red', 0);
            bs.badge.setScale(bs.bd / Math.max(1, bs.badge.getContentSize().height));

            bs.lab.setString('' + Math.max(0, n));

            // BA TRẠNG THÁI, KHÔNG PHẢI HAI:
            //   còn lượt          -> huy hiệu ĐỎ + số lượt
            //   hết lượt, đủ gem  -> dải GIÁ (viên gem + con số) — bấm là trả gem luôn
            //   hết lượt, thiếu gem -> huy hiệu XANH + dấu '+' — bấm là mở bảng xem
            //                        quảng cáo lấy gem
            //
            // Dấu '+' giờ có nghĩa hẹp và đúng: "nạp thêm gem". Trước đây nó ôm cả hai
            // việc (mua đồ lẫn nạp gem) nên bấm vào chẳng đoán được sẽ ra cái gì.
            bs.badge.setVisible(true);
            bs.lab.setVisible(true);

            // ĐANG BẬT thì phải NHÌN RA.
            //
            // Đo trên máy: bấm SWAP xong màn hình y hệt lúc chưa bấm. Cả dấu hiệu duy
            // nhất là một dòng toast sống 1,2 giây rồi tự bay đi — chớp mắt là mất, mà
            // người chơi lúc đó đang nhìn xuống ngón tay chứ không nhìn giữa bàn. Nên
            // món đồ chạy đúng nhưng với người chơi vẫn là "bấm chẳng thấy gì" — cùng
            // một triệu chứng với lỗi ads cũ, chỉ khác nguyên nhân.
            //
            // Chỉ báo phải SỐNG suốt lúc chờ chọn ô: ô đang bật thì phập phồng, hai ô
            // kia mờ đi. Không thêm chữ vì hàng đáy đã kín và mọi khoảng trống quanh đó
            // đều đã bị vòng "ép dải cố định" gặm sạch ở máy màn vuông.
            //
            // Phập phồng bằng cc.action trên SPRITE, không phải vẽ lại DrawNode mỗi
            // khung — đúng bài học Two Cars.
            var on = (armed === bs.def.id), gi, gn;
            if (on !== bs.on) {
                bs.on = on;
                bs.back.stopAllActions();
                if (on) {
                    // Ô chỉ nhún nhẹ (mockup b07 không phóng to ô); quầng vàng là tín hiệu chính.
                    bs.back.runAction(cc.repeatForever(cc.sequence(
                        cc.scaleTo(0.40, s0 * 1.05), cc.scaleTo(0.40, s0))));
                }
                // Quầng (dưới ô) và viền (trên ô) thở cùng nhịp. Mỗi node một action MỚI —
                // action cocos không dùng chung được cho hai node.
                for (gi = 0; gi < 2; gi++) {
                    gn = gi ? bs.rim : bs.glow;
                    gn.stopAllActions();
                    if (on) {
                        gn.setVisible(true);
                        gn.setOpacity(255);
                        gn.runAction(cc.repeatForever(cc.sequence(
                            cc.fadeTo(0.50, 175), cc.fadeTo(0.50, 255))));
                    } else {
                        gn.runAction(cc.sequence(cc.fadeTo(0.16, 0), cc.hide()));
                    }
                }
            }
            // Đổi ảnh nền xong là scale phải đặt lại theo ảnh MỚI. Ô đang phập phồng
            // thì để hành động tự lo, đặt đè vào là giật một cái mỗi lượt.
            if (!on) bs.back.setScale(s0);
            // KHÔNG dìm mờ món khác (mockup b07: ba ô đều sáng, chỉ món đang bật có quầng).
            bs.ico.setOpacity(255);
        }

        // ── Đèn bàn (#191) ───────────────────────────────────────────────────
        // Đổi trạng thái mới đụng tới action: _refreshBar chạy sau MỌI nước đi, gọi
        // runAction vô điều kiện là mỗi lượt lại reset cái nhịp thở về đầu.
        var litOn = !!armed;
        if (this._litFx && litOn !== this._litOn) {
            this._litOn = litOn;
            this._litFx.stopAllActions();
            if (litOn) {
                this._litFx.setVisible(true);
                this._litFx.runAction(cc.repeatForever(cc.sequence(
                    cc.fadeTo(0.45, 88), cc.fadeTo(0.45, 34))));
            } else {
                this._litFx.runAction(cc.sequence(cc.fadeTo(0.20, 0), cc.hide()));
            }
        }
    },

    /** Nút DROP đỏ = bấm vào là thua. Cho thấy TRƯỚC khi bấm, không phạt bất ngờ. */
    _refreshDrop: function () {
        var ok = ps2CanDrop(this._st);
        this._dropOk.setVisible(ok);
        this._dropNo.setVisible(!ok);

        // Hai đồng trên nút chỉ là TRANG TRÍ, cố định vàng trơn không số — bản 1.12 mà
        // chủ dự án chốt làm chuẩn không hé lộ rổ phát ra ngoài nút. Nên ở đây không
        // đụng gì vào chúng: đổi mặt xanh/đỏ là hết việc của hàm này.
    },

    _mmss: function (sec) {
        if (!sec || sec < 0) sec = 0;
        var m = Math.floor(sec / 60), s = sec % 60;
        return m + ':' + (s < 10 ? '0' : '') + s;
    },

    /** Rương đầy sau mỗi 20 lần gộp — nguồn gem thứ hai, không phụ thuộc bậc mới. */
    _toast: function (msg) {
        // Anh 05/11 (đổi ý): "muốn thông báo như 1 câu chat xuất hiện trong box chat npc nói ra, box chat to nhỏ
        // tùy thuộc độ dài text" -> rồng con trên nóc bàn NÓI câu đó trong bong bóng chat (PSDragon.Npc.say).
        // Rồng đang ẩn (bảng mở, tutorial, lời chào) thì mới dùng viên thuốc giữa màn (_toastCenter).
        var npc = this._npc;
        if (npc && !this._panel && !this._wel && !this._tut && !this._leaving) {
            var good = msg.charAt(0) === '+' || msg.indexOf('EXTENDED') >= 0;
            if (npc.say(msg, Math.min(3.4, 1.4 + msg.length * 0.045))) {
                npc.face(good ? 'laugh' : 'wow', 0.9);
                if (good) npc.hop(1, Math.round(this._L.boardW * PS2_NPC_W * 0.05));
                if (this._toastN) this._toastN.removeAllChildren();
                return;
            }
        }
        this._toastCenter(msg);
    },

    _toastCenter: function (msg) {
        // Anh 05/11: "Text thông báo nằm giữa button drop và item và do nằm dưới nên bị che, để text
        // to hơn và dạng bay giữa màn hình và ở layer cao hơn". Vẫn viên thuốc KEM viền nâu của
        // mockup b07, nhưng chữ to gấp rưỡi, bật lên GIỮA MÀN rồi bay lên mờ dần; _toastN nằm trên
        // cả bảng (PS2_Z_PANEL + 10).
        this._toastN.removeAllChildren();
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        var t = ps2Text(msg, 26, cc.color(92, 44, 20), false);
        var tw = t.getContentSize().width;
        var pw = Math.min(this._W - 24, Math.max(220, tw + 64)), ph = 46;
        if (tw > pw - 40) t.setScale((pw - 40) / tw);
        var bg = PSAssets.button9('toast', pw, ph, 30);
        n.addChild(bg, 0);
        n.addChild(t, 1);
        var y = Math.round(this._H * 0.54);
        n.setPosition(this._W / 2, y - 28);
        this._toastN.addChild(n);
        n.setScale(0.5);
        n.setOpacity(0);
        n.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.22, cc.p(this._W / 2, y)).easing(cc.easeBackOut()),
                     cc.scaleTo(0.22, 1.0).easing(cc.easeBackOut()),
                     cc.fadeIn(0.12)),
            cc.delayTime(1.15),
            cc.spawn(cc.moveBy(0.35, 0, 46).easing(cc.easeSineIn()), cc.fadeOut(0.35)),
            cc.removeSelf()));
    },

    /**
     * Khung bong bóng gợi ý: MỘT cỡ cho cả ba booster — rộng theo dòng dài nhất trong ba câu (mỗi
     * câu hai dòng, ps2TipText), cao theo hai dòng chữ. Đo một lần, dùng mãi.
     */
    _tipBox: function () {
        if (this._tipG) return this._tipG;
        var wMax = 0, hMax = 0, i;
        for (i = 0; i < PS_BOOSTERS.length; i++) {
            var t = ps2Text(ps2TipText(PS_BOOSTERS[i].hint), PS2_TIP_FS, cc.color(92, 44, 20), false);
            var cs = t.getContentSize();
            if (cs.width > wMax) wMax = cs.width;
            if (cs.height > hMax) hMax = cs.height;
        }
        var h = Math.round(hMax + PS2_TIP_PY * 2);
        this._tipG = { w: Math.round(wMax + PS2_TIP_PX * 2), h: h, k: h / PS2_TIP_BODY_H };
        return this._tipG;
    },

    /**
     * Bong bóng gợi ý ngay TRÊN ô booster i, đuôi chỉ xuống ô đó (thay viên toast cũ). Thân kẹp
     * trong màn (lề 8 đv); đuôi trượt theo phần đáy phẳng của thân để mũi vẫn đúng tâm ô.
     */
    _tip: function (i, msg) {
        var bb = this._B && this._B['b' + i];
        if (!bb || !this._tipN) return;
        this._tipHide(true);
        // Toast cũ (vd "-140 gems" lúc mua) nằm đúng khe đuôi đi qua: dọn đi, khỏi chen nhau.
        if (this._toastN) this._toastN.removeAllChildren();

        var g = this._tipBox(), k = g.k, W = this._W, self = this;
        var bx = bb.x + bb.w / 2;                 // tâm ô booster
        var tipY = bb.y + bb.h + 2;               // mũi đuôi ngay trên mép trên ô
        var cx = Math.max(8 + g.w / 2, Math.min(W - 8 - g.w / 2, bx));
        // Đuôi chỉ được nằm trên phần đáy PHẲNG của thân (trừ hai đầu tròn bán kính h/2).
        var lim = Math.max(0, g.w / 2 - g.h / 2 - PS2_TIP_TAIL_W * k / 2 - 2);
        var tx = cx + Math.max(-lim, Math.min(lim, bx - cx));

        // Gốc node = mũi đuôi: bật lên từ mũi. Hàng 1 của đuôi đặt đúng hàng PS2_TIP_SEAM của thân
        // (hàng kem cuối trước viền dưới) -> kem của đuôi phủ kín viền dưới thân, hai nét viền xiên
        // của đuôi nối vào viền thân. Mũi (hàng 52) cách hàng 1 đúng 51 hàng ảnh.
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setPosition(Math.round(tx), Math.round(tipY));
        var bodyY = (PS2_TIP_TAIL_H - 1 + PS2_TIP_SEAM) * k - g.h / 2;   // tâm thân so với mũi
        var body = PSAssets.button9('tip_body', g.w, g.h, PS2_TIP_CAP);
        body.setPosition(Math.round(cx - tx), Math.round(bodyY));
        n.addChild(body, 0);
        var tail = PSAssets.make('tip_tail', 0);
        tail.setScale(k);
        tail.setAnchorPoint(cc.p(0.5, 1));
        tail.setPosition(0, PS2_TIP_TAIL_H * k);
        n.addChild(tail, 1);
        var t = ps2Text(ps2TipText(msg), PS2_TIP_FS, cc.color(92, 44, 20), false);
        if (t.setTextHorizontalAlignment) t.setTextHorizontalAlignment(1);
        var tw = t.getContentSize().width;
        if (tw > g.w - PS2_TIP_PX * 2) t.setScale((g.w - PS2_TIP_PX * 2) / tw);
        t.setPosition(Math.round(cx - tx), Math.round(bodyY) + 1);
        n.addChild(t, 2);

        this._tipN.addChild(n);
        this._tipNode = n;
        n.setScale(0.6);
        n.runAction(cc.sequence(
            cc.scaleTo(0.14, 1.0).easing(cc.easeBackOut()),
            cc.delayTime(PS2_TIP_HOLD),
            cc.fadeOut(0.20),
            cc.callFunc(function () { if (self._tipNode === n) self._tipNode = null; }),
            cc.removeSelf()));
    },

    /** Ẩn bong bóng gợi ý: chạm tiếp bất kỳ đâu (mờ nhanh), hoặc ngay lập tức khi bật cái mới. */
    _tipHide: function (now) {
        var n = this._tipNode;
        if (!n) return;
        this._tipNode = null;
        n.stopAllActions();
        if (now) { n.removeFromParent(); return; }
        n.runAction(cc.sequence(cc.fadeOut(0.12), cc.removeSelf()));
    },

    // ─── Lớp phủ ô khoá / mua / thuê ─────────────────────────────────────────

    /**
     * Ba loại ô chưa mở, mỗi loại một tấm phủ kín ô.
     *
     * Nền tấm phủ vẽ bằng DrawNode chứ không kéo giãn ps_slot_lock/ps_slot_orange: hai
     * file đó là khối bo góc đặc nên kéo được, NHƯNG tỉ lệ ô ở đây (1 : 1.95) khác xa
     * tỉ lệ file, kéo ra là góc bo méo thành bầu dục. Icon bên trong thì vẫn dùng ảnh
     * gốc, vì icon giữ nguyên tỉ lệ.
     *
     * CHỈ MỘT tấm xanh được khoe cùng lúc. Ở màn 12 bảng gốc ghi ô 9 và ô 10 CÙNG là
     * State 40 (mua được), nhưng ảnh chụp chỉ thấy ô 9 là tấm xanh "Level 11 / 600" còn
     * ô 10 chỉ là một ổ khoá vàng nhỏ. Tức là bản gốc bày đúng MỘT lời chào mua tại một
     * thời điểm, mấy ô mua được tiếp theo thì rút về ổ khoá. Vẽ hết thành tấm xanh sẽ
     * thành ba tấm quảng cáo chen nhau trên một cái bàn chỉ có 15 ô.
     */
    /**
     * Tấm phủ ô ('buy' xanh / 'rent' vàng) kéo khớp ĐÚNG phần thấy được của lòng ô 'slot': cùng
     * bề ngang, cùng chiều cao, cùng tâm (PS2_VIS bù viền trong suốt + bóng đổ của từng ảnh). Toạ
     * độ trong lớp phủ ô (gốc = tâm ô, cũng là tâm ảnh lòng ô). Bản trước 1,12 x 0,95 ô: tấm xanh
     * tràn hai bên và hụt trên dưới.
     */
    _slotCover: function (name) {
        var L = this._L, s = PS2_VIS.slot, v = PS2_VIS[name];
        var ksx = L.cellW / s[4], ksy = L.cellH / s[5];
        var fx0 = (s[0] - s[4] / 2) * ksx, fx1 = (s[2] - s[4] / 2) * ksx;   // mép trái / phải
        var fy0 = (s[5] / 2 - s[3]) * ksy, fy1 = (s[5] / 2 - s[1]) * ksy;   // mép dưới / trên
        var sx = (fx1 - fx0) / (v[2] - v[0]), sy = (fy1 - fy0) / (v[3] - v[1]);
        var sp = PSAssets.makeStretch(name, v[4] * sx, v[5] * sy);
        sp.setPosition(fx0 - (v[0] - v[4] / 2) * sx, fy1 - (v[5] / 2 - v[1]) * sy);
        return sp;
    },

    /** Chữ trên tấm phủ ô: co đều (không ép ngang) cho vừa bề ngang `lim` nếu dài hơn. */
    _fitW: function (t, lim) {
        var tw = t.getContentSize().width;
        if (tw > lim && tw > 0) t.setScale(lim / tw);
        return t;
    },

    _drawOverlays: function () {
        var L = this._L, st = this._st, i;
        var nextBuy = ps2NextBuySlot(st);

        // RESKIN BABY DRAGON BANQUET: ba loại ô chưa mở đều là ẢNH (không còn DrawNode).
        //   - ô khoá: ổ khoá bạc nằm giữa lòng ô trống (lòng ô do _drawGrooves đặt) — t30;
        //   - ô mua (ô kế tiếp): tấm XANH bd/buy phủ kín ô, "Level N" trên, nút + giữa, viên
        //     gem + giá dưới — t30 / b07;
        //   - ô thuê chưa thuê: tấm VÀNG bd/rent, "Extra" trên, đồng hồ cát giữa, số giây dưới.
        // Chỉ MỘT tấm xanh tại một thời điểm (ô mua chưa tới lượt rút về ổ khoá) — giữ luật
        // của bản gốc, xem chú thích phía trên.
        for (i = 0; i < PS_SLOTS; i++) {
            var n = this._ovl[i];
            // Chữ đồng hồ thuê sống TRONG lớp phủ này: gỡ con là nó chết, phải nhả tham chiếu
            // cùng lúc. Bản trước giữ lại -> hết giờ thuê (ô về KHOÁ, kind vẫn là THUÊ) thì
            // update() gọi setString lên node đã chết mỗi 0,5 s: "Invalid Native Object", cả
            // nhịp update văng giữa chừng, ô thuê thứ hai không bao giờ hết hạn (soát máy 04/11).
            if (this._rentTxt) this._rentTxt[i] = null;
            n.removeAllChildren();

            n.setVisible(ps2SlotShown(L, i));
            if (!ps2SlotShown(L, i)) continue;

            var kind = st.kinds[i], open = st.states[i] === PS_SLOT_OPEN;
            var w = L.cellW, h = L.cellH;

            if (kind === PS2_KIND_RENT && open) {
                // Ô thuê đang chạy (mockup b07): tấm vàng "Extra" + đồng hồ cát VẪN hiện (nằm
                // dưới coin, lớp phủ ở z 10 < coin 20), số giây đổi thành viên KEM "0:45" chữ
                // nâu ở chân tấm.
                var rc = this._slotCover('rent');
                n.addChild(rc, 0);
                var ret = this._fitW(ps2Text('Extra', 20, cc.color(255, 255, 255)), w * 0.86);
                ret.setPosition(0, h / 2 - Math.round(h * 0.16));
                n.addChild(ret, 1);
                var rhg = PSAssets.makeH('hourglass', Math.round(w * 0.70));
                rhg.setPosition(0, Math.round(h * 0.03));
                n.addChild(rhg, 1);
                var rpw = Math.round(w * 0.95), rph = Math.round(w * 0.40);
                var rpy = -h / 2 + Math.round(h * 0.17);
                var rpill = PSAssets.button9('price', rpw, rph, 28);
                rpill.setPosition(0, rpy);
                n.addChild(rpill, 1);
                var t = ps2Text('', Math.round(w * 0.32), cc.color(74, 34, 16), false);
                t.setPosition(0, rpy + 1);
                n.addChild(t, 2);
                this._rentTxt = this._rentTxt || {};
                this._rentTxt[i] = t;
                continue;
            }
            if (open) continue;

            if (kind === PS2_KIND_LOCK || (kind === PS2_KIND_BUY && i !== nextBuy)) {
                // Ổ khoá bạc, ngang 0,52 lòng ô (mockup: khoá ~56 px trong ô 108 px).
                var lk = PSAssets.makeH('lock', Math.round(w * 0.62));
                lk.setPosition(0, 0);
                n.addChild(lk, 1);

            } else if (kind === PS2_KIND_BUY) {
                var off = ps2SlotOffer(st, i) || { gems: PS2_BUY_GEMS, lvl: st.lvl };
                var pb = this._slotCover('buy');
                n.addChild(pb, 0);
                var bt = ps2Text('Level ' + off.lvl, 19, cc.color(255, 255, 255));
                bt.setPosition(0, h / 2 - Math.round(h * 0.16));
                n.addChild(bt, 1);
                // Tấm giờ đúng bề ngang ô (không còn 1,12 ô): chữ co vừa lòng tấm, chừa hai mép viền.
                this._fitW(bt, w * 0.86);
                var plus = PSAssets.make('plus', Math.round(w * 0.56));
                plus.setPosition(0, Math.round(h * 0.04));
                n.addChild(plus, 1);
                // Viên gem + giá thành MỘT cụm căn giữa tấm, cả cụm không quá 0,88 bề ngang ô (màn
                // 667 ô hẹp: "600" từng tràn ra mép phải tấm). Thiếu chỗ thì co chữ giá, không co gem.
                var gmW = Math.round(w * 0.36), gap = Math.round(w * 0.02), py = -h / 2 + Math.round(h * 0.15);
                var gm = PSAssets.make('gem', gmW);
                var pr = ps2Text('' + off.gems, 19, cc.color(255, 255, 255));
                pr.setAnchorPoint(cc.p(0, 0.5));
                this._fitW(pr, Math.max(8, w * 0.88 - gmW - gap));
                var grpW = gmW + gap + pr.getContentSize().width * pr.getScaleX();
                gm.setPosition(Math.round(-grpW / 2 + gmW / 2), py);
                n.addChild(gm, 1);
                pr.setPosition(Math.round(-grpW / 2 + gmW + gap), py);
                n.addChild(pr, 1);

            } else if (kind === PS2_KIND_RENT) {
                var pr2 = this._slotCover('rent');
                n.addChild(pr2, 0);
                var et = this._fitW(ps2Text('Extra', 20, cc.color(255, 255, 255)), w * 0.86);
                et.setPosition(0, h / 2 - Math.round(h * 0.16));
                n.addChild(et, 1);
                var hg = PSAssets.makeH('hourglass', Math.round(w * 0.78));
                hg.setPosition(0, Math.round(h * 0.02));
                n.addChild(hg, 1);
                var st2 = this._fitW(ps2Text(PS2_RENT_SEC + ' Sec', 18, cc.color(255, 255, 255)), w * 0.86);
                st2.setPosition(0, -h / 2 + Math.round(h * 0.15));
                n.addChild(st2, 1);
            }
        }
    },

    // ─── Vòng đời một ván ────────────────────────────────────────────────────

    /**
     * Nạp ván (hoặc mở ván mới) và CHỈ thế. Tách khỏi _startRun vì bố cục bàn giờ
     * phụ thuộc trạng thái ván: phải biết ván có mấy hàng ô rồi mới gọi psLayout2 được.
     */
    _loadRun: function () {
        var blob = PSProfile.run();
        var st = null;

        if (blob) {
            try { st = ps2Load(blob); } catch (e) { st = null; }
        }
        if (!st) {
            st = ps2NewGame();
            // Chỉ ván MỚI mới tốn mạng. Mở lại ván đang dở mà cũng tính mạng thì mỗi
            // lần Android giết app chạy nền là người chơi mất oan một mạng.
            PSProfile.useLife();

            // ══ BÀN DẠY PHẢI ĐẺ RA MỘT LẦN GỘP THẬT ═══════════════════════════════
            // Trước đây tutorial chỉ đi tìm một nước hợp lệ bất kỳ trên bàn ngẫu nhiên,
            // nên chín trong mười lần người mới học xong ba bước mà VẪN chưa từng thấy
            // coin gộp — thứ duy nhất đáng học ở game này. ps2TutorialSeed nhồi 4 viên
            // cùng bậc vào ô nguồn và 6 viên cùng bậc ấy vào ô đích: rót xong là đúng
            // PS_CAP, gộp nổ ngay trước mắt. Chỉ đụng vào ván MỚI và chỉ khi chưa học,
            // nên người đang chơi dở không bị xáo bàn.
            if (!PSProfile.tutorialDone()) this._tutSeed = ps2TutorialSeed(st);
        }
        this._st = st;
    },

    /**
     * Dựng lại bàn theo số hàng mới. Gọi khi lên màn làm lộ thêm một hàng ô.
     *
     * Gỡ ĐÚNG mấy node mình tạo rồi dựng lại, KHÔNG removeAllChildren(). Ở đây `this`
     * là Layer chứ không phải Scene nên chưa dính bẫy camera của 2048, nhưng quét sạch
     * con vẫn cuốn theo cả banner quảng cáo do CasualAds gắn vào và bảng PERFECT đang
     * mở — mà _stageUp mở bảng đó ngay sau khi gọi hàm này.
     */
    _relayout: function (rows, force) {
        var i;
        if (!force && this._L && this._L.rows === rows) return;

        var kill = [this._world, this._hud, this._drop, this._bar, this._toastN, this._tipN];
        for (i = 0; i < kill.length; i++) {
            if (kill[i] && kill[i].getParent()) kill[i].removeFromParent(true);
        }
        this._coins.length = 0;
        this._tags.length  = 0;
        this._ovl.length   = 0;
        this._rentTxt = null;
        this._tipNode = null;
        this._sel = -1;

        // PHẢI truyền lại chiều cao banner. Quên nó ở đây là bàn dựng lại theo bố cục
        // "không banner" ngay giữa ván (lúc mở thêm một hàng ô), thanh booster tụt xuống
        // đúng chỗ banner đang nằm — đè lại đúng cái vừa sửa ở mục 4.
        this._L = psLayout2(this._W, this._H, rows, this._bannerH || 0);
        PSAssets.setCoinWidth(this._L.coinD);
        this._buildScene();

        this._drawGrooves();
        this._drawOverlays();
        this._rebuildAll();
        this._drawSel();
        this._refreshHud();
    },

    /**
     * Quảng cáo về muộn: dựng lại bàn theo chiều cao banner mới.
     *
     * Không dựng NGAY nếu đang có việc dở — _busy là lúc coin đang bay/gộp, _panel là
     * bảng cài đặt đang mở, _tut là ngón tay hướng dẫn đang chỉ vào một ô cụ thể. Ba
     * chỗ đó đều giữ tham chiếu tới node sắp bị gỡ, dựng lại giữa chừng là mất coin
     * hoặc trỏ vào node đã chết. Hoãn lại, _endTurn sẽ làm khi lượt đóng.
     */
    _applyBannerH: function () {
        if (!this._ready || this._leaving) return;
        if (this._busy || this._panel || this._tut || this._wel) { this._bannerDirty = true; return; }
        this._bannerDirty = false;
        // force = true: số hàng KHÔNG đổi, chỉ chiều cao dải trống dưới đáy đổi, nên
        // cái chốt `_L.rows === rows` của _relayout sẽ nuốt mất lệnh nếu không ép.
        this._relayout(this._L ? this._L.rows : ps2VisRows(this._st), true);
    },

    _startRun: function () {
        var self = this;
        if (!this._st) this._loadRun();

        this._sel = -1;
        this._undo.length = 0;
        this._busy = false;
        this._combo = 0;
        this._actAt = Date.now();
        CasualAds.runStarted();

        this._drawGrooves();
        this._drawOverlays();
        this._rebuildAll();
        this._drawSel();
        this._refreshHud();
        this._save();

        if (!PSProfile.tutorialDone()) {
            // Người mới: rồng chào trước (cờ 'welcomed'), xong mới vào tutorial — _welStart tự gọi _tutStart.
            this.scheduleOnce(function () { self._welStart(); }, 0.45);
        }
    },

    _save: function () { PSProfile.saveRun(ps2Save(this._st)); },

    /** Đóng một lượt: lưu, làm mới HUD, mở khoá chạm. Mọi nhánh chơi đều về đây. */
    _endTurn: function () {
        this._busy = false;
        this._actAt = Date.now();
        this._drawGrooves();
        this._drawOverlays();
        this._refreshHud();
        this._save();
        if (this._tut) this._tutAdvance();
        this._npcDanger();
        // Banner về giữa lúc đang bận thì _applyBannerH treo cờ lại; lượt đã đóng, giờ
        // là chỗ an toàn duy nhất để dựng lại bàn.
        if (this._bannerDirty && !this._tut) this._applyBannerH();
    },

    /**
     * Rồng con hốt hoảng (mặt 'wow', mockup b09) đúng lúc bàn VỪA chuyển sang gần đầy —
     * chỗ trống còn ≤ 2 viên mỗi ô mở. Chỉ bắn lúc chạm ngưỡng, không lặp lại mỗi lượt;
     * bàn thoáng lại thì nhả chốt.
     */
    /**
     * Hộp LEAVE GAME? theo skin rồng con (anh 04/11: "Popup leave game vẫn chưa có mới"),
     * thay _showExitPopup dùng chung trong src/UI/Popups.js — KHÔNG sửa hộp chung, nó là
     * của mọi game casual. Chữ và luật giữ y hộp chung: "LEAVE GAME?" / "BACK TO THE GAME
     * LIST", YES về danh sách game, NO / chạm ngoài / phím Back thì ở lại.
     *
     * Dùng chung khung _panelOpen (sơn mài, băng tiêu đề, đầu rồng, nút X) với rồng con lo
     * lắng; YES nút ĐỎ (rời đi), NO nút XANH (chơi tiếp) đúng màu theo vai trò của bộ mockup.
     *
     * Dừng game (đồng hồ ô thuê...) bằng cc.director.pause như hộp chung, nhưng SAU khi
     * hộp bật xong: pause ngay thì chính hoạt cảnh bật hộp cũng đứng, hộp kẹt ở 70 %.
     * Cờ `shut` chặn cái pause hẹn giờ nổ SAU khi người chơi đã đóng hộp.
     */
    /** false = app "một game" trên iOS: không được rời game, ẩn mọi nút về danh sách game (anh 11/12). */
    _canLeave: function () {
        return !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
    },

    _askLeave: function () {
        var self = this, shut = false, P = null;
        var stay = function () {
            if (shut) return;
            shut = true;
            cc.director.resume();
            PocketSortSoundEngine.musicHold(false, 'pause');
            if (self._panel === P) self._panel = null;
            self._npcBack();
            if (P) self._panelShut(P);
        };
        // Anh 04/11: hộp như b08 — cùng cỡ khung, rồng buồn cỡ b08, hai nút XẾP DỌC cỡ nút b08:
        // NO xanh ở trên (chỗ WATCH), YES đỏ ở dưới (chỗ GIVE UP). Chữ giữ nguyên.
        P = this._panelOpen('LEAVE GAME?', 445, function (box, Q, pw, ph) {
            self._popSad(box, 'BACK TO THE', 'GAME LIST');
            self._popBtn(Q, 'green', -0.75, -105.5, 256, 62, 'NO', stay, false, { ts: 35, ty: 2 });
            self._popBtn(Q, 'red', -0.75, -171.5, 250, 57, 'YES', function () {
                if (shut) return;
                shut = true;
                cc.director.resume();
                PocketSortSoundEngine.musicHold(false, 'pause');
                PocketSortSoundEngine.music(0);         // rời game: nhạc tắt dần trong lúc xoay màn về portal
                GameUtils.backToMainScene();
            }, false, { ts: 35, tx: 0.8, ty: 2.4 });
        }, -33, this._popB08);
        P.onBack = stay;
        P.node.runAction(cc.sequence(cc.delayTime(0.2), cc.callFunc(function () {
            // director dừng thì bộ lặp nhạc (setInterval chạy trên scheduler) cũng đứng -> dừng nhạc theo
            if (!shut) { cc.director.pause(); PocketSortSoundEngine.musicHold(true, 'pause'); }
        })));
    },

    /** Bảng đóng: rồng trên nóc bật ra lại — trừ lúc tutorial (rồng đang ở huy hiệu). */
    _npcBack: function () {
        if (this._npc && !this._tut && !this._leaving) this._npc.show();
    },

    _npcDanger: function () {
        var st = this._st, i, free = 0, open = 0;
        if (!this._npc || !st) return;
        for (i = 0; i < st.slots.length; i++) {
            if (st.states[i] !== PS_SLOT_OPEN) continue;
            open++;
            free += psSlotFree(st.slots[i]);
        }
        var danger = open > 0 && free <= open * 2;
        if (danger && !this._dangerOn) { this._npc.react('wow'); PocketSortSoundEngine.playOoh(); }
        this._dangerOn = danger;
    },

    _pushUndo: function () {
        this._undo.push(JSON.stringify(ps2Save(this._st)));
        while (this._undo.length > PS2_UNDO_MAX) this._undo.shift();
    },

    // ─── Chạm ────────────────────────────────────────────────────────────────

    _inBox: function (b, p) {
        return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    },

    /** Ô nào dưới ngón tay. -1 = không ô nào. */
    _hitSlot: function (p) {
        var L = this._L;
        if (p.x < L.gridX || p.x > L.gridX + L.gridW) return -1;
        if (p.y < L.gridY || p.y > L.gridY + L.gridH) return -1;

        // Đếm theo L.rows chứ KHÔNG phải PS_ROWS. Lưới giờ co theo level (ps2VisRows);
        // lấy hằng số 3 ở đây thì bàn hai hàng vẫn quy chiếu như bàn ba hàng, chạm hàng
        // dưới ăn vào ô hàng trên — đúng loại lỗi "nhìn một đằng bấm một nẻo".
        var rows = L.rows || PS_ROWS;
        var col = Math.floor((p.x - L.gridX) / (L.cellW + L.gap));
        var rowFromTop = Math.floor((L.gridY + L.gridH - p.y) / (L.cellH + L.gapY));
        if (col < 0 || col >= PS_COLS || rowFromTop < 0 || rowFromTop >= rows) return -1;

        // Rơi đúng vào khe giữa hai ô thì coi như trượt: nhận bừa sang ô bên cạnh dễ
        // làm người chơi đổ nhầm chồng, mà nước đi ở đây không có nút hoàn tác miễn phí.
        var lx = (p.x - L.gridX) - col * (L.cellW + L.gap);
        var ly = (L.gridY + L.gridH - p.y) - rowFromTop * (L.cellH + L.gapY);
        if (lx > L.cellW || ly > L.cellH) return -1;

        // Lật hàng lại: psSlotPos2 vẽ hàng 0 ở DƯỚI cùng (thứ tự mở ô của bản gốc chạy
        // trái→phải, dưới→trên), còn phép chia trên đây đếm từ mép TRÊN xuống. Không lật
        // thì chạm hàng dưới lại ăn vào ô hàng trên — cả bàn soi gương theo chiều dọc.
        return (rows - 1 - rowFromTop) * PS_COLS + col;
    },

    _onTap: function (p) {
        if (!this._ready || this._leaving) return;
        this._tipHide(false);          // chạm tiếp bất kỳ đâu thì bong bóng gợi ý tắt
        this._actAt = Date.now();      // mốc ngồi im (gợi ý của rồng, _idleHint)
        if (this._wel) { this._welTap(); return; }   // cảnh chào nuốt mọi chạm (chạm = sang câu)
        // Bảng mở thì nuốt hết chạm — và phải xét TRƯỚC `_busy`. Màn PERFECT! bật lên
        // ngay giữa chuỗi hoạt hình gộp, lúc đó `_busy` vẫn đang bật; xét _busy trước thì
        // hai cái nút Next / Get x2 bấm không ăn, người chơi kẹt cứng ở màn thưởng.
        if (this._panel) { this._onPanelTap(p); return; }
        if (this._busy) return;
        if (this._tut && !this._tutAllows(p)) { return; }

        var B = this._B;

        if (this._inBox(B.drop, p)) { this._doDrop(); return; }
        if (this._inBox(B.gear, p)) { this._openSettings(); return; }
        if (B.exit && this._inBox(B.exit, p)) { PocketSortSoundEngine.playTap(); this._askLeave(); return; }

        var i;
        for (i = 0; i < 3; i++) {
            if (this._inBox(B['b' + i], p)) { this._useBooster(i); return; }
        }

        var s = this._hitSlot(p);
        if (s < 0) { this._clearSel(); return; }
        this._onSlot(s);
    },

    _onSlot: function (i) {
        var st = this._st;

        if (this._boost) { this._boostSlot(i); return; }
        if (st.states[i] !== PS_SLOT_OPEN) { this._onClosedSlot(i); return; }

        if (this._sel < 0) {
            if (!st.slots[i].length) { PocketSortSoundEngine.playDeny(); this._nudge(i); return; }
            this._sel = i;
            this._drawSel();
            PocketSortSoundEngine.playPick();
            return;
        }

        if (this._sel === i) { this._clearSel(); PocketSortSoundEngine.playCancel(); return; }

        if (psCanMove(st, this._sel, i)) { this._doMove(this._sel, i); return; }

        // Đích không nhận: nếu ô vừa chạm có coin thì hiểu là ĐỔI Ý chọn ô khác, chứ
        // không kêu sai. Bắt người chơi bấm huỷ rồi mới chọn lại là thừa một cú chạm.
        if (st.slots[i].length) {
            // MỘT cọc dâng tại một thời điểm. Bản trước gán thẳng `this._sel = i` mà
            // không hạ cọc cũ: cọc cũ đã bị _drawSel đẩy lên 0,64 đường kính và phóng
            // to, giờ không còn ai trả nó về — hai cọc cùng lơ lửng, nhìn như đang chọn
            // cả hai. _clearSel() là chỗ duy nhất trả lại đủ ba thứ (chỗ đứng, cỡ, lớp).
            this._clearSel();
            this._sel = i;
            this._drawSel();
            PocketSortSoundEngine.playPick();
        } else {
            PocketSortSoundEngine.playDeny();
            this._nudge(i);
        }
    },

    _clearSel: function () {
        if (this._sel < 0) return;
        // _place() trả lại CẢ BA thứ cú nhấc đã đổi: chỗ đứng, cỡ và lớp vẽ. Bản trước
        // chỉ trả lại cỡ, nên khi có nhấc thật thì bỏ chọn xong coin đứng lơ lửng.
        var i = this._sel, arr = this._coins[i], k;
        for (k = 0; k < arr.length; k++) this._place(i, k);
        this._sel = -1;
        this._retag(i);
        this._drawSel();
    },

    /**
     * Ô đang chọn: cụm coin sắp nhấc ĐI LÊN THẬT. KHÔNG ĐÓNG KHUNG.
     *
     * ══ VÌ SAO ĐỔI TỪ "PHÌNH TẠI CHỖ" SANG NHẤC THẬT ═══════════════════════════
     *
     * Bản trước chỉ cho cụm phình 1,04 -> 1,11 rồi bảo là không nhấc được vì chồng treo
     * từ mép trên xuống nên nhấc sẽ đè hàng dưới. Sai ở chỗ hiểu sai hướng: cụm sắp
     * nhấc là mấy viên nằm THẤP NHẤT trên màn, nên "nhấc" là đi LÊN, tức là đi vào
     * trong lòng ô, đè lên mấy viên phía sau nó — đúng như bản gốc.
     *
     * Bản gốc có số hẳn hoi cho việc này: LookAndFeel."RaiseHeight" = 1.2, mà đường
     * kính coin là 2.0 đơn vị thế giới ⇒ nhấc 0,6 đường kính. Đo lại trên máy đang
     * chạy bản gốc: cụm nhảy lên 58 px trên đường kính 90 px = 0,63, và phình thêm
     * ~1,03 lần. Hai nguồn độc lập khớp nhau nên đây là số thật, không phải phỏng.
     *
     * Nhấc bao nhiêu còn bị KẸP lại theo chỗ trống thật phía trên cụm: ô mới có một
     * viên thì viên đó đang nằm sát mép trên rồi, nhấc đủ 0,6 đường kính là nó chui ra
     * khỏi khay. Cho phép ăn nốt khe gỗ giữa hai hàng, không hơn — quá khe là đè vào
     * coin của ô trên, thành ra hai ô dính nhau.
     */
    _drawSel: function () {
        var L = this._L;
        // Tutorial bước TAKE kết thúc bằng việc CHỌN được ô, mà chọn ô không đi qua
        // _endTurn (chưa phải một nước đi), nên phải bắt nhịp ở đây.
        if (this._tut) this._tutAdvance();

        // RESKIN (mockup b07, anh duyệt): ô đang chọn có QUẦNG VÀNG MỀM ôm ô, nằm dưới coin.
        // Không phải nét viền cứng — anh từng gỡ viền ("lúc chọn ko cần border, chỉ cần khối
        // coin nổi lên"); quầng này là ánh sáng loang, cọc nhấc lên vẫn là tín hiệu chính.
        var g = this._selGlow;
        if (g) {
            g.stopAllActions();
            if (this._sel < 0) {
                g.setVisible(false);
            } else {
                var gp = psSlotPos2(L, this._sel);
                g.setPosition(gp.x, gp.y);
                g.setVisible(true);
                g.setOpacity(0);
                g.runAction(cc.sequence(cc.fadeTo(0.10, 255), cc.callFunc(function () {
                    g.runAction(cc.repeatForever(cc.sequence(
                        cc.fadeTo(0.55, 150), cc.fadeTo(0.55, 255))));
                })));
            }
        }
        if (this._sel < 0) return;

        var s = this._st.slots[this._sel];
        var n = psTopRun(s), k;

        // ══ CHỌN Ô THÌ KHÔNG ĐÓNG KHUNG GÌ HẾT ════════════════════════════════════
        //
        // Ô này đã qua hai đời khung: khung VÀNG mách nước "bỏ vào đây là đủ 10" (chủ
        // dự án gỡ: "ko cần báo hiệu"), rồi khung XANH ôm ô đang chọn. Giờ gỡ nốt cái
        // thứ hai: "lúc chọn ko cần border, chỉ cần khối coin nổi lên thôi".
        //
        // Và đúng là không mất gì: cụm coin nhấc lên 0,64 đường kính kèm sóng chạy dọc
        // cọc đã tự nói "đang cầm cọc này" rõ hơn một nét viền. Viền xanh vẫn còn dùng,
        // nhưng dành riêng cho khoảnh khắc GỘP THẬT (_mergeFx) — ở đó nó là phần
        // thưởng chứ không phải nhãn dán.
        var kTop = s.length - n;                       // viên cao nhất trên màn của cụm
        // KHÔNG kẹp cú nhấc vào chỗ trống còn lại trong ô. Đo trên bản gốc: cụm được chọn
        // nhấc đúng 0,64 đường kính và NHÔ HẲN RA NGOÀI miệng rãnh — coin vẽ đè lên gỗ nên
        // không sao. Bản kẹp trước đó cho cụm 10 viên (ô đầy, chỗ trống = 0) nhấc vỏn vẹn
        // 34/88 px, sờ vào như bàn phím lún chứ không phải nhấc cả cụm lên tay.
        // 04/11 (anh, mockup b07): cọc nhấc VỪA PHẢI và nằm gọn trong ô, không thò vào hàng
        // trên. Viên cao nhất của cụm chỉ được lên tới miệng ô + 0,6 vách ngang; trần 0,45
        // đường kính.
        var lift = Math.min(Math.round(L.coinD * 0.45),
                            L.lip + kTop * L.step + Math.round(L.gapY * 0.5));

        // ══ NHẤC THÀNH SÓNG, KHÔNG NHẤC CẢ TẤM ═══════════════════════════════════
        //
        // Cả cụm bật lên cùng một lúc thì trông như một miếng bìa cứng. Bản gốc cho
        // từng viên đi lệch nhau một nhịp, thành gợn sóng chạy dọc cọc — và nó có số
        // hẳn hoi trong LookAndFeel: CoinsWaveDurationPerCoin 0.05, tổng cả dải bó
        // trong CoinsMoveWaveTotalDelay 0.125. Cụm 2 viên thì cách nhau trọn 0,05 s
        // cho rõ từng viên; cụm 10 viên thì bó lại còn 0,014 s để sóng không lê thành
        // đoàn tàu. Cùng công thức với cú bay ở _doMove, nên hai chuyển động cùng nhịp.
        //
        // Sóng chạy từ viên THẤP NHẤT trên màn (k lớn nhất) ngược lên: đó là viên nằm
        // ở miệng rãnh, viên mà ngón tay chạm vào. Tay chạm đâu thì sóng bắt đầu ở đó.
        // 04/11 (spec A1): mỗi đồng NÉN xuống 0,92 rồi BẬT lên easeBackOut (đà trước + vọt quá), sóng 0,02 s
        // một đồng — cọc 10 đồng sóng 0,18 s. Chạm tiếp vẫn ăn ngay: _doMove/_clearSel đặt lại mọi đồng.
        var dPer = PS2_LIFT_PER;

        for (k = kTop; k < s.length; k++) {
            var sp = this._coins[this._sel][k];
            if (!sp) continue;
            var base = psCoinPos2(L, this._sel, k);
            sp.stopAllActions();
            // Trên MỌI coin đứng yên (20..29) VÀ trên MỌI nhãn bậc của ô khác (40).
            //
            // Bản trước để 30..39, tức dưới nhãn: cọc hàng dưới nhấc lên thò vào lòng ô
            // hàng trên thì che được coin của ô đó nhưng KHÔNG che được con số của nó —
            // số của ô trên in đè lên mặt đồng vừa nhấc. Nhãn của chính ô đang nhấc được
            // đẩy lên 56 ngay bên dưới, nên vẫn thấy mình đang cầm bậc mấy.
            sp.setLocalZOrder(PS2_Z_SEL + k);
            sp.setScale(1);
            sp.runAction(cc.sequence(
                cc.delayTime(dPer * (s.length - 1 - k)),
                cc.scaleTo(0.05, 1.05, 0.92).easing(cc.easeSineOut()),
                cc.spawn(
                    cc.moveTo(0.16, cc.p(base.x, base.y + lift)).easing(cc.easeBackOut()),
                    cc.scaleTo(0.16, PS2_RAISE_S).easing(cc.easeBackOut()))));
        }
        // Vệt sáng quét qua mặt đồng đỉnh (viên mang số, viên ngón tay vừa chạm) + rung rất nhẹ.
        this._glint(this._coins[this._sel][s.length - 1], 0.10);
        this._buzz(0.02);

        // Nhãn bậc in trên viên đỉnh, mà viên đỉnh vừa bị nhấc — nhãn phải đi theo, không
        // thì con số rơi lại giữa chồng. Viên đỉnh là viên mở sóng (trễ 0) nên nhãn cũng
        // không trễ.
        var t = this._tags[this._sel];
        if (t && t.isVisible()) {
            var tp = psCoinPos2(L, this._sel, s.length - 1);
            t.stopAllActions();
            t.setLocalZOrder(PS2_Z_SEL + PS_CAP + 2);   // trên cả cọc vừa nhấc
            t.runAction(cc.sequence(cc.delayTime(0.05), cc.moveTo(0.16,
                cc.p(tp.x, tp.y + lift))
                .easing(cc.easeBackOut())));
        }
    },

    /**
     * "Không được" mà không cần chữ (spec 04/11 A3: nâng cho rõ): CẢ Ô lắc — lòng ô, tấm phủ (khoá / mua),
     * các đồng trong ô và nhãn số — kèm quầng ĐỎ loé hai nhịp (slot_glow cộng màu nhuộm đỏ) và rung ngắn.
     * Lắc bằng moveTo TUYỆT ĐỐI quanh chỗ chuẩn (moveBy/moveTo của JSB cộng dồn khi chồng action) và đặt lại
     * chỗ chuẩn trước — bấm dồn nhiều lần không làm ô trôi.
     */
    _nudge: function (i) {
        var L = this._L, p = psSlotPos2(L, i), self = this, k;
        var shake = function (nd, x, y, a) {
            if (!nd) return;
            nd.stopAllActions();
            nd.setPosition(x, y);
            nd.runAction(cc.sequence(cc.moveTo(0.04, cc.p(x + a, y)), cc.moveTo(0.05, cc.p(x - a, y)),
                                     cc.moveTo(0.05, cc.p(x + a * 0.6, y)), cc.moveTo(0.04, cc.p(x, y))));
        };
        shake(this._ovl[i], p.x, p.y, 6);
        if (this._slotSp && this._slotSp[i] && this._slotSp[i].isVisible()) shake(this._slotSp[i], p.x, p.y, 6);
        if (this._sel !== i) {
            var arr = this._coins[i] || [];
            for (k = 0; k < arr.length; k++) {
                var cp = psCoinPos2(L, i, k);
                arr[k].setScale(1);
                shake(arr[k], cp.x, cp.y, 6);
            }
            var tg = this._tags[i];
            if (tg && tg.isVisible() && arr.length) {
                var tp = psCoinPos2(L, i, arr.length - 1);
                shake(tg, tp.x, tp.y, 6);
            }
        }
        var g = PSAssets.makeStretch('slot_glow', L.cellW * 1.28, L.cellH * 1.12);
        if (g.setBlendFunc) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        g.setColor(cc.color(255, 50, 40));
        g.setPosition(p.x, p.y);
        g.setOpacity(0);
        this._world.addChild(g, PS2_Z_OVL + 1);
        g.runAction(cc.sequence(cc.fadeTo(0.06, 255), cc.fadeTo(0.10, 120), cc.fadeTo(0.06, 230),
                                cc.fadeOut(0.24), cc.removeSelf()));
        self._buzz(0.05);
    },

    // ─── Cảm giác chạm của đồng (04/11 "chơi thật đã") ──────────────────────────────────────

    /** Bậc cơ sở của nút đồng: scale của sprite CON để đồng rộng đúng __psTW. */
    _coinS0: function (sp) {
        var c = sp.__psSprite, w = c.getContentSize().width;
        return (sp.__psTW > 0 && w > 0) ? sp.__psTW / w : c.getScaleX();
    },

    /** Đồng chạm cọc: bẹt xuống (scaleY 0,85) rồi bật về — trên sprite con, xem PS2_TAG_SQ. */
    _squash: function (sp) {
        var c = sp && sp.__psSprite;
        if (!c) return;
        var s0 = this._coinS0(sp);
        c.stopActionByTag(PS2_TAG_SQ);
        c.setScale(s0);
        var a = cc.sequence(cc.scaleTo(0.05, s0 * 1.08, s0 * 0.85),
                            cc.scaleTo(0.12, s0, s0).easing(cc.easeBackOut()));
        a.setTag(PS2_TAG_SQ);
        c.runAction(a);
    },

    /** Cọc bên dưới lún một nhịp như lò xo khi đồng mới đè lên (j = 1 viên ngay dưới, 2 = viên kế). */
    _dip: function (sp, j) {
        var c = sp && sp.__psSprite;
        if (!c) return;
        var dy = Math.max(1, Math.round(this._L.coinD * (j === 1 ? 0.06 : 0.035)));
        c.stopActionByTag(PS2_TAG_DIP);
        c.setPosition(0, 0);
        var a = cc.sequence(cc.moveTo(0.04, cc.p(0, dy)).easing(cc.easeSineOut()),
                            cc.moveTo(0.14, cc.p(0, 0)).easing(cc.easeBackOut()));
        a.setTag(PS2_TAG_DIP);
        c.runAction(a);
    },

    /** Chùm bụi vàng nhỏ (ảnh dust_1..4) bung quanh đồng vừa chạm, tự gỡ. */
    _dust: function (x, y) {
        var sp = PSAssets.make('dust_' + (1 + Math.floor(Math.random() * 4)), Math.round(this._L.coinD * 1.15));
        var s0 = sp.getScale();
        sp.setPosition(x, y);
        sp.setScale(s0 * 0.55);
        sp.setRotation(Math.round(Math.random() * 360));
        this._fx.addChild(sp, 1);
        sp.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.28, s0 * 1.15).easing(cc.easeSineOut()),
                     cc.sequence(cc.delayTime(0.10), cc.fadeOut(0.18))),
            cc.removeSelf()));
    },

    /** Tiếng "keng" (thang ngũ cung, nốt 0..13), chặn dồn: hai tiếng cách nhau tối thiểu 28 ms. */
    _keng: function (note) {
        var now = Date.now();
        if (now - (this._kengAt || 0) < 28) return;
        this._kengAt = now;
        PocketSortSoundEngine.playKeng(note);
    },

    /** Vệt sáng quét chéo qua mặt một đồng: con của nút đồng (đi theo cú nhấc, gỡ cùng đồng), cộng màu. */
    _glint: function (sp, delay) {
        if (!sp) return;
        var d = sp.__psTW > 0 ? sp.__psTW : this._L.coinD;
        var g = PSAssets.makeH('fx_glint', Math.round(d * 0.66));
        if (g.setBlendFunc) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        var gy = Math.round(Math.round(d * PS2_COIN_AR) * PS2_NUM_DY);
        g.setPosition(-Math.round(d * 0.30), gy);
        g.setOpacity(0);
        sp.addChild(g, 3);
        g.runAction(cc.sequence(
            cc.delayTime(delay || 0),
            cc.spawn(cc.moveTo(0.26, cc.p(Math.round(d * 0.30), gy)).easing(cc.easeSineInOut()),
                     cc.sequence(cc.fadeTo(0.08, 230), cc.delayTime(0.08), cc.fadeTo(0.10, 0))),
            cc.removeSelf()));
    },

    /** Đồng thứ `idx` của ô `i` vừa chạm cọc: nhún + hai viên dưới lún + bụi + keng (+ rung nếu là đồng cuối). */
    _landFx: function (i, idx, note, last) {
        var self = this;
        return function () {
            if (self._leaving) return;
            var arr = self._coins[i], j;
            if (!arr) return;
            if (arr[idx]) self._squash(arr[idx]);
            for (j = idx - 1; j >= Math.max(0, idx - 2); j--) self._dip(arr[j], idx - j);
            var p = psCoinPos2(self._L, i, idx);
            self._dust(p.x, p.y);
            self._keng(note);
            if (last) self._buzz(0.03);
        };
    },

    // ─── Hoạt hình cho MAGNET (#191) ─────────────────────────────────────────
    //
    // Anh: "dùng thì các đồng coin có action, hiện tại dùng item thấy coin đổi luôn mà
    // ko có cảm giác". Đúng: _boostSlot gọi psApplyMagnet rồi _rebuild(i) ngay trong
    // cùng một khung hình, nên cả chồng coin NHẢY sang thứ tự mới — không ai kịp thấy
    // chuyện gì vừa xảy ra, mà đây lại là món đắt nhất bảng.
    //
    // Chia làm hai nhịp có một khoảng lặng ở giữa: cả chồng xoáy bốc lên rồi teo lại
    // (_spinOut), tới lúc khuất mới đổi dữ liệu, rồi chồng MỚI xoáy ngược rơi xuống
    // (_spinIn). Vẫn là moveBy/scaleTo/rotateBy — không có API nào lạ với JSB.

    /** Nhấc cả chồng coin của ô `i` lên, xoáy và teo dần. `done` gọi khi khuất hẳn. */
    _spinOut: function (i, done) {
        var arr = this._coins[i], L = this._L, k, self = this;
        var lift = Math.round(L.coinD * 0.75), per = 0.024;
        for (k = 0; k < arr.length; k++) {
            var sp = arr[k];
            sp.stopAllActions();
            this._flyTag(sp, psTier(this._st.slots[i][k]));
            sp.runAction(cc.sequence(
                cc.delayTime(per * k),
                cc.spawn(cc.moveBy(0.22, 0, lift),
                         cc.rotateBy(0.22, 220),
                         cc.scaleTo(0.22, 0.12))));
        }
        this._tags[i].setVisible(false);
        // Hẹn giờ treo trên _fx: nó là node cố định của bàn, không bị _rebuild gỡ mất
        // giữa chừng như mấy sprite coin ở trên.
        this._fx.runAction(cc.sequence(
            cc.delayTime(per * Math.max(0, arr.length - 1) + 0.23),
            cc.callFunc(function () { if (!self._leaving) done(); })));
    },

    /** Thả chồng coin VỪA DỰNG LẠI của ô `i` từ trên xuống, xoáy ngược lại. */
    _spinIn: function (i, done) {
        var arr = this._coins[i], L = this._L, k, self = this;
        var lift = Math.round(L.coinD * 0.75), per = 0.024;
        // _rebuild vừa bật nhãn ô ở chỗ nằm yên trong khi chồng còn ở trên cao -> ẩn tới lúc đáp.
        this._tags[i].setVisible(false);
        for (k = 0; k < arr.length; k++) {
            var sp = arr[k], p = psCoinPos2(L, i, k);
            sp.stopAllActions();
            this._flyTag(sp, psTier(this._st.slots[i][k]));
            sp.setPosition(p.x, p.y + lift);
            sp.setRotation(-220);
            sp.setScale(0.12);
            sp.runAction(cc.sequence(
                cc.delayTime(per * k),
                cc.spawn(cc.moveTo(0.24, cc.p(p.x, p.y)),
                         cc.rotateTo(0.24, 0),
                         cc.scaleTo(0.24, 1).easing(cc.easeBackOut()))));
        }
        this._fx.runAction(cc.sequence(
            cc.delayTime(per * Math.max(0, arr.length - 1) + 0.25),
            cc.callFunc(function () {
                if (self._leaving) return;
                // Trả mọi thứ về đúng vị trí/lớp chuẩn: easeBackOut vọt quá 1 rồi mới
                // về, kết thúc sớm một khung là còn dư scale lẻ.
                for (var j = 0; j < self._coins[i].length; j++) self._place(i, j);
                self._retag(i);
                done();
            })));
    },

    // ─── Nước đi ─────────────────────────────────────────────────────────────

    _doMove: function (from, to) {
        var st = this._st, L = this._L, self = this;

        this._clearSel();
        this._pushUndo();

        var n = Math.min(psTopRun(st.slots[from]), psSlotFree(st.slots[to]));
        var base = st.slots[to].length;

        // Gỡ sprite khỏi mảng nguồn TRƯỚC khi đổi dữ liệu, đẩy sang mảng đích SAU — và
        // đảo thứ tự, vì ps2Move pop từ đỉnh nguồn nên viên trên cùng lại thành viên
        // dưới cùng của phần mới ở đích. Sai chỗ này thì mấy viên coin đổi chỗ cho nhau
        // giữa lúc bay, nhìn ra ngay.
        var moved = this._coins[from].splice(st.slots[from].length - n, n);
        var res = ps2Move(st, from, to);
        if (!res) { this._rebuild(from); this._rebuild(to); return; }

        var k;
        for (k = 0; k < n; k++) this._coins[to].push(moved[n - 1 - k]);

        this._busy = true;
        PocketSortSoundEngine.playDrop(res.coin);

        // ══ NHỊP BAY: chép số của bản gốc, không đặt bừa nữa ═══════════════════
        //
        // LookAndFeel: CoinsBaseMoveDuration 0.25, CoinsMoveSpeed 38 (đơn vị thế giới/
        // giây), CoinsMoveWaveTotalDelay 0.125, CoinsWaveDurationPerCoin 0.05,
        // CoinsMovingParabolaHeight 2.5. Quy về đường kính coin (2.0 đơn vị) thì vòng
        // cung cao 1,25 đường kính và tốc độ 19 đường kính/giây.
        //
        // Thời lượng lấy MAX của mốc nền và quãng-đường/tốc-độ: sang ô bên cạnh thì
        // 0,25 s, mà quăng chéo cả bàn thì ~0,35 s. Bản trước đóng cứng 0,18 s cho mọi
        // cú — vừa nhanh hơn gốc gần một nửa vừa mất cái nhịp "xa thì lâu hơn".
        //
        // Trễ theo viên là NHỎ HƠN giữa mốc mỗi viên và tổng trễ chia đều: cụm 2 viên
        // thì cách nhau 0,05 s cho rõ từng viên, cụm 10 viên thì bó lại còn 0,014 s để
        // cả dải vẫn gói gọn trong 0,125 s chứ không lê thành đoàn tàu.
        var arc  = Math.round(L.coinD * PS2_ARC_K);
        // 04/11 (spec A2): đồng bay LẦN LƯỢT rõ từng viên — trễ 0,04 s/đồng, cả cụm gói trong 0,26 s.
        var dPer = Math.min(PS2_PLACE_PER, PS2_PLACE_TOTAL / Math.max(1, n - 1));
        var src  = psCoinPos2(L, from, st.slots[from].length);
        // Tiếng keng cao dần theo thứ tự đồng trong lượt, xuất phát theo bậc đồng (bậc cao = nốt cao) và
        // chừa đủ chỗ cho n nốt trong 14 nốt của thang.
        var kb = Math.max(0, Math.min(14 - n, psTier(st.slots[to][base]) - 1));

        var last = 0;
        for (k = 0; k < n; k++) {
            var idx = base + k;
            var sp = this._coins[to][idx];
            var dst = psCoinPos2(L, to, idx);
            var dx = dst.x - src.x, dy = dst.y - src.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var t = Math.max(PS2_MOVE_DUR, dist / (PS2_MOVE_SPD * L.coinD));
            var d = dPer * k;
            if (d + t > last) last = d + t;
            sp.stopAllActions();
            sp.setScale(1);
            sp.setLocalZOrder(PS2_Z_FLY + k);
            this._flyTag(sp, psTier(st.slots[to][idx]));
            sp.runAction(cc.sequence(
                cc.delayTime(d),
                cc.jumpTo(t, cc.p(dst.x, dst.y), arc, 1),
                cc.callFunc(this._landFx(to, idx, kb + k, k === n - 1))));
        }

        this._retag(from);
        this.scheduleOnce(function () {
            if (self._leaving) return;
            var j;
            for (j = 0; j < self._coins[to].length; j++) self._place(to, j);
            self._retag(to);
            self._runMerges();
        }, last + PS2_REPLACE_D);
    },

    // ─── Nút DROP ────────────────────────────────────────────────────────────

    _doDrop: function () {
        var st = this._st, L = this._L, self = this;

        this._dropPress();
        if (!ps2CanDrop(st)) { this._gameOver(); return; }

        this._clearSel();
        this._pushUndo();

        var pre = [], i;
        for (i = 0; i < PS_SLOTS; i++) pre.push(st.slots[i].length);

        var res = ps2Drop(st);
        if (!res) { this._gameOver(); return; }

        // Bước DROP của tutorial đóng lại NGAY TẠI ĐÂY.
        //
        // Bản trước để _tutAdvance() tự soi `st.drops > T.drops` từ _endTurn. Trên máy
        // nó không bao giờ khớp: đóng game rồi mở lại, tutorial chạy lại từ bước TAKE,
        // tức markTutorial() chưa từng được gọi — người chơi bị kẹt vĩnh viễn với bong
        // bóng "Tap DROP" che mất hàng ô giữa, và vì tutorial chặn mọi chạm ngoài khung
        // vàng nên không thoát ra được bằng cách chơi tiếp.
        //
        // Không đi dò tiếp xem nhịp nào nuốt mất lần soi đó, vì cách soi mới là chỗ sai:
        // "đã rót được một lượt chưa" là việc CHÍNH HÀM NÀY vừa làm xong, biết chắc chắn.
        // Bắt nó ở đây thì không còn phụ thuộc vào việc _endTurn có chạy đúng nhịp không.
        //
        // Từ #189 thì chỗ này KHÔNG đóng tutorial nữa mà sang bước 3 (chỉ lên thẻ mục
        // tiêu); bước 3 tự hết giờ rồi mới gọi _tutDone. Vẫn phải bắt ở đây chứ không
        // giao lại cho _tutAdvance, vì lý do gốc bên trên không hề mất đi.
        if (this._tut && this._tut.step === 2) this._tutShow(3);

        this._busy = true;
        // Một tiếng MƯA ĐỒNG cho cả lượt (máy phát rót nhiều ô một lúc, mỗi ô một bậc riêng); từng đồng chạm
        // đất vẫn keng riêng (_dropLand) — sound engine chặn dồn (tối đa 6 tiếng, cùng họ cách nhau >= 30 ms).
        PocketSortSoundEngine.playRain();

        // 04/11 (spec C8): đồng RƠI từ mép trên bàn xuống đúng cột của ô, nảy easeBounceOut, trễ ngẫu nhiên
        // nhỏ; chạm lần đầu (36 % thời lượng của bounce-out) thì nhún + bụi + keng nốt ngẫu nhiên; đồng chạm
        // đầu tiên làm bàn rung khẽ.
        var top = L.boardY + L.boardH + Math.round(L.coinD * 0.30);
        var last = 0, si, k;

        // Bước giãn trễ co lại khi lượt rót to (xem PS2_DROP_WAVE_MAX): từ #357 một cú
        // DROP có thể ra 5 cọc x 6 đồng, giữ nguyên 0,05 s mỗi bậc là khoá tay người chơi
        // gần một giây cho một cú bấm.
        var maxN = 0;
        for (si = 0; si < res.steps.length; si++) {
            if (res.steps[si].n > maxN) maxN = res.steps[si].n;
        }
        var lastIdx = (res.steps.length - 1) * 2 + Math.max(0, maxN - 1);
        var dPer = (lastIdx > 0)
            ? Math.min(PS2_WAVE_PER, PS2_DROP_WAVE_MAX / lastIdx)
            : PS2_WAVE_PER;

        for (si = 0; si < res.steps.length; si++) {
            var step = res.steps[si];
            for (k = 0; k < step.n; k++) {
                var idx = pre[step.slot] + k;
                var sp = PSAssets.makeCoin3d(step.tier, L.coinD);
                var dst = psCoinPos2(L, step.slot, idx);
                sp.setPosition(dst.x, top);
                sp.setOpacity(0);
                this._world.addChild(sp, PS2_Z_FLY + si * 4 + k);
                this._coins[step.slot].push(sp);
                this._flyTag(sp, step.tier);

                var t = PS2_FALL_T0 + PS2_FALL_T1 * Math.min(1, (top - dst.y) / Math.max(1, L.boardH));
                var d = dPer * (si * 2 + k) + Math.random() * 0.03;
                if (d + t > last) last = d + t;
                sp.runAction(cc.sequence(
                    cc.delayTime(d),
                    cc.spawn(cc.fadeTo(0.06, 255),
                             cc.moveTo(t, cc.p(dst.x, dst.y)).easing(cc.easeBounceOut()),
                             cc.sequence(cc.delayTime(t * 0.36),
                                         cc.callFunc(this._dropLand(step.slot, idx, si === 0 && k === 0))))));
            }
        }

        this.scheduleOnce(function () {
            if (self._leaving) return;
            var a, b;
            for (a = 0; a < res.steps.length; a++) {
                var sl = res.steps[a].slot;
                for (b = 0; b < self._coins[sl].length; b++) self._place(sl, b);
                self._retag(sl);
            }
            self._runMerges();
        }, last + 0.05);
    },

    /** Đồng DROP chạm đất lần đầu: nhún + bụi + keng nốt ngẫu nhiên; đồng đầu tiên rung bàn khẽ + rung máy. */
    _dropLand: function (i, idx, first) {
        var self = this;
        return function () {
            if (self._leaving) return;
            var arr = self._coins[i];
            if (arr && arr[idx]) self._squash(arr[idx]);
            var p = psCoinPos2(self._L, i, idx);
            self._dust(p.x, p.y);
            self._keng(3 + Math.floor(Math.random() * 9));
            if (first) { self._shake(3); self._buzz(0.03); }
        };
    },

    // ─── Gộp ─────────────────────────────────────────────────────────────────

    /**
     * ps2Merges() quét cả bàn và có thể trả VỀ NHIỀU sự kiện (gộp xong đẻ ra coin bậc
     * trên, ô khác lại vừa đủ 10). Chạy hoạt hình lần lượt từng cái chứ không cùng lúc:
     * hai banner AUTOMERGE chồng lên nhau thì không đọc được cái nào.
     */
    _runMerges: function () {
        var self = this;
        var evs = ps2Merges(this._st);
        // Chuỗi gộp (spec B6): đếm mọi cú gộp liên tiếp — nhiều cú trong một nước HOẶC các nước liền nhau đều
        // có gộp. Nước nào không gộp thì về 0.
        if (!evs || !evs.length) { this._combo = 0; this._endTurn(); return; }

        // Đặt phiếu giữ cho MỌI mục tiêu vừa được chấm, đặt NGAY tại đây — trước bất kỳ
        // lần _refreshGoal nào. ps2Merges() ở dòng trên đã cộng `got` rồi, nên chậm một
        // nhịp là con số kịp tụt trước lúc đồng xu bay. Xem _goalFly.
        var qi;
        for (qi = 0; qi < evs.length; qi++) {
            if (evs[qi].goalHit) this._goalHoldAdd(evs[qi].goalTier);
        }

        qi = 0;
        var next = function () {
            if (self._leaving) return;
            if (qi >= evs.length) { self._endTurn(); return; }
            var ev = evs[qi++];
            self._combo = (self._combo || 0) + 1;
            ev.combo = self._combo;
            self._mergeFx(ev, function () {
                if (self._leaving) return;
                // Xong màn thì DỪNG chuỗi lại để khoe PERFECT!, rồi mới chạy tiếp mấy sự
                // kiện gộp còn lại. Chạy tiếp ngay thì viền gộp của ô sau đè lên màn
                // thưởng, mà màn thưởng lại đang chờ người chơi bấm nút.
                var after = function () {
                    if (self._leaving) return;
                    if (ev.stageDone) {
                        self.scheduleOnce(function () { if (!self._leaving) self._stageUp(next); }, PS2_DONE_HOLD);
                    }
                    else next();
                };
                // Chuyến bay nằm TRONG chuỗi: sự kiện gộp kế tiếp phải đợi đồng xu hạ
                // cánh, không thì hai ba đồng cùng bay chồng lên nhau và màn PERFECT!
                // bật ra trước khi số trên thẻ kịp trừ.
                if (ev.goalHit) self._goalFly(ev.slot, ev.goalTier, after);
                else after();
            });
        };
        next();
    },

    /**
     * Qua màn: nhích bảng màn lên một nấc rồi mở màn thưởng PERFECT!.
     *
     * Bàn KHÔNG bị dọn (xem ps2NextStage) — đó là điều kiện để nhiệm vụ "9 đồng bậc 14"
     * còn khả thi: người chơi gom xuyên nhiều màn trong cùng một ván.
     */
    _stageUp: function (cb) {
        var st = this._st, self = this;
        var before = st.lvl;
        ps2NextStage(st);
        // Mục tiêu thay bộ mới thì phiếu giữ của bộ cũ hết nghĩa. Không dọn thì một tier
        // trùng tên ở màn sau bị cộng nhầm, thẻ hiện thừa một đơn vị mãi không trừ.
        this._goalHold = {};
        PocketSortSoundEngine.playWin();
        // Màn mới có thể mở thêm một hàng ô — bàn phải dựng lại theo số hàng mới, không
        // thì hàng đó nằm ngoài tấm gỗ. Đặt TRƯỚC _perfect: bảng PERFECT gắn thẳng vào
        // layer, dựng lại bàn sau khi mở bảng là bàn nhảy lên trước mặt người chơi.
        this._relayout(ps2VisRows(st));
        this._drawGrooves();
        this._drawOverlays();
        this._refreshHud();
        this._save();
        this._perfect(st.lvl > before, function () {
            if (self._leaving) return;
            self._refreshHud();
            if (cb) cb();
        });
    },

    /**
     * Màn "PERFECT!" giữa hai màn chơi.
     *
     * Dựng riêng chứ không mượn _panelOpen: ảnh gốc KHÔNG có thân bảng kem, không có nút
     * X, chữ đặt thẳng lên nền tối tràn màn hình. Nhét vào _panelOpen thì phải bịa thêm
     * một cái khung mà bản gốc không có, lại còn cái nút X cho người chơi đóng ngang —
     * mà đóng ngang thì mất luôn phần thưởng.
     *
     * Vẫn gán vào this._panel để dùng lại đường định tuyến chạm của _onPanelTap; body đặt
     * bằng cả màn hình nên chạm ra ngoài nút KHÔNG đóng — phải bấm Next hoặc Get x2.
     */
    _perfect: function (levelUp, done) {
        // H = cả màn (tâm khung + lớp tối); Ht = mép trên dùng được (dưới tai thỏ, iOS) để co / kẹp khung. Android: Ht == H.
        var W = this._W, H = this._H0 || this._H, Ht = this._H, self = this;
        var cx = W / 2;
        var gems = PS2_STAGE_GEMS;
        var taken = false;

        // ══ RESKIN: MÀN PERFECT! THEO MOCKUP b04 ════════════════════════════════════
        //
        // Màn tối màu mận phủ cả màn; khung sơn mài đỏ viền vàng; chữ PERFECT! (ảnh) trên
        // nóc, đầu rồng vàng dưới chữ; băng ĐỎ "LEVEL n"; rồng con TOÀN THÂN một tay giơ viên
        // gem reo giữa khung, hai bên đèn lồng, dây pháo bên trái, hoa giấy; đống gem hồng dàn
        // rộng với "+60"; hai nút Next (xanh) / Get x2 (vàng, icon máy quay nâu); nút X ở góc
        // (mockup có) = nhận thưởng thường như Next — bấm X không bao giờ làm mất thưởng.
        //
        // Số đo mockup b04 (04/11): vành 44,5..455,5 x 209..675 -> 411 x 466, tâm (250, 442).
        // Toàn bộ nằm trong `box` đặt ở tâm vành, toạ độ con = đv mockup tính từ tâm vành, và
        // box co đều theo màn (k): màn 4:3 chỉ còn ~667 đv — co một lần cho cả cụm.
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        this.addChild(node, PS2_Z_PANEL);
        var P = { node: node, boxes: [], body: { x: 0, y: 0, w: W, h: H } };

        node.addChild(PSDragon.dim(W, H, 215), 0);

        var pw = 411, ph = 466, top = 115, bot = 10;
        var k = Math.min(1, (W - 12) / (pw + 24), (Ht - 16) / (ph + top + bot));
        var cy = Math.round(H / 2 - 2.5 * k);
        if (cy + (ph / 2 + top) * k > Ht - 6) cy = Math.floor(Ht - 6 - (ph / 2 + top) * k);
        if (cy - (ph / 2 + bot) * k < 6) cy = Math.ceil(6 + (ph / 2 + bot) * k);
        var box = new cc.Node();
        box.setCascadeOpacityEnabled(true);
        box.setPosition(cx, cy);
        box.setScale(k);
        node.addChild(box, 1);
        var at = function (x, y) { return cc.p(cx + x * k, cy + y * k); };

        PSDragon.panel(box, 0, 0, pw, ph, null, 0, {
            rib: 'lvl_ribbon_red', ribW: 280, ribY: 185.5,
            crW: 117, crY: 235, cs: 47, clX: 182, clY: 211 });

        var lt = PSDragon.text('LEVEL ' + this._st.lvl, 37, [255, 255, 255], PSDragon.INK_DARK, 5);
        lt.setPosition(0, 193.2);
        box.addChild(lt, 4);

        var title = PSAssets.make('perfect', 372);
        var tS = title.getScale();
        title.setPosition(2, 288);
        box.addChild(title, 4);
        title.setScale(tS * 0.3);
        title.runAction(cc.scaleTo(0.26, tS).easing(cc.easeBackOut()));

        // Đèn lồng đung đưa hai bên; dây pháo + tia lửa CHỈ bên trái (mockup b04 — bên phải
        // chỉ có đèn lồng và hoa giấy). Không còn chùm fx_fire nhấp nháy thứ hai.
        var side = [-1, 1], s;
        for (s = 0; s < 2; s++) {
            var ln = PSAssets.make('lantern', 60);
            ln.setAnchorPoint(cc.p(0.5, 1));
            ln.setPosition(s ? 149 : -150, 152);
            box.addChild(ln, 2);
            ln.setRotation(side[s] * 4);
            ln.runAction(cc.repeatForever(cc.sequence(
                cc.rotateTo(1.1, -side[s] * 4).easing(cc.easeSineInOut()),
                cc.rotateTo(1.1, side[s] * 4).easing(cc.easeSineInOut()))));
        }
        var fc = PSAssets.make('firecracker', 57);
        fc.setPosition(-127, 29);
        fc.setRotation(-14);
        box.addChild(fc, 2);
        var spk = PSAssets.make('fx_spark', 40);
        if (spk.setBlendFunc) spk.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        spk.setPosition(-117, 1);
        box.addChild(spk, 3);
        var spS = spk.getScale();
        spk.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.scaleTo(0.12, spS * 1.25), cc.fadeTo(0.12, 255)),
            cc.spawn(cc.scaleTo(0.30, spS * 0.75), cc.fadeTo(0.30, 150)),
            cc.delayTime(0.25))));

        // Rồng con reo giữa khung: nhảy nhẹ lặp lại (RepeatForever là action NGOÀI CÙNG).
        // Quầng tia vàng sau viên gem rồng giơ lên (mockup b04), cộng màu, xoay chậm.
        var rays = PSAssets.make('fx_burst', 150);
        if (rays.setBlendFunc) rays.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        rays.setPosition(-70, 105);
        rays.setOpacity(190);
        box.addChild(rays, 2);
        rays.runAction(cc.repeatForever(cc.rotateBy(8.0, 360)));

        var hero = PSAssets.makeH('npc_cheer', 220);
        hero.setPosition(12, 33);
        box.addChild(hero, 3);
        var hs = hero.getScale();
        hero.setScale(hs * 0.3);
        hero.runAction(cc.sequence(cc.scaleTo(0.24, hs).easing(cc.easeBackOut()), cc.callFunc(function () {
            hero.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(0.22, 0, 10).easing(cc.easeSineOut()),
                cc.moveBy(0.24, 0, -10).easing(cc.easeSineIn()),
                cc.delayTime(0.5))));
        })));

        // Hoa giấy rơi khắp lòng khung (mockup b04 dày: giấy vụn + dải xoắn đỏ / vàng), có hạn (5 vòng)
        // rồi tự gỡ. 34 mảnh, mỗi mảnh MỘT chuỗi action — ngân sách nhẹ, không giật. Rải đều theo
        // bảng số cố định (không Math.random: lần nào mở cũng một dáng, chụp so được). Một phần ba bay
        // TRƯỚC rồng (z 4, dưới chữ / nút), còn lại sau rồng như mockup.
        var CF = ['cf_1', 'cf_2', 'cf_3', 'cf_4', 'cf_5', 'cf_r1', 'cf_r2', 'cf_r3', 'cf_r4'];
        for (s = 0; s < 34; s++) {
            var ty = CF[(s * 5) % CF.length], rib = ty.indexOf('cf_r') === 0;
            var cf = rib ? PSAssets.makeH(ty, 27 + (s % 3) * 5) : PSAssets.make(ty, 16 + (s % 3) * 4);
            var x0 = -174 + (s * 53) % 348, y0 = 186 - (s * 71) % 236;
            var fall = 120 + (s % 4) * 18, dur = 2.0 + (s % 5) * 0.22;
            cf.setPosition(x0, y0);
            cf.setRotation((s * 47) % 360);
            box.addChild(cf, s % 3 ? 2 : 4);
            cf.runAction(cc.sequence(cc.delayTime((s % 7) * 0.05), cc.repeat(cc.sequence(
                cc.spawn(cc.moveBy(dur, (s % 2 ? 16 : -16), -fall), cc.rotateBy(dur, rib ? 140 : 280)),
                cc.place(cc.p(x0, y0))), 5), cc.removeSelf()));
        }

        // Đống gem dàn rộng dưới chân rồng + số thưởng. gy/gsz giữ đúng nghĩa cũ cho _x2Burst
        // / _gemShower (toạ độ layer).
        var pile = PSAssets.make('gem_pile', 327);
        pile.setPosition(-3, -85);
        box.addChild(pile, 3);
        var gtx = PSDragon.text('+' + gems, 58, [255, 255, 255], PSDragon.INK_DARK, 6);
        gtx.setPosition(0, -91.4);
        box.addChild(gtx, 5);
        var gpos = at(0, -88);
        var gy = gpos.y, gsz = Math.round(96 * k);

        // Trả thưởng CHỈ MỘT LẦN dù bấm kiểu gì (cờ `taken`), gem cộng vào ví khi viên cuối
        // hạ cánh — giữ nguyên luật của bản trước. node bật cascade opacity nên fadeOut mờ
        // CẢ bảng (bản trước chỉ mờ node rỗng, bảng biến mất cái bụp sau 0,14 s).
        var pay = function (mul) {
            if (taken) return;
            taken = true;
            var total = gems * mul;
            self._panel = null;
            self._npcBack();
            node.runAction(cc.sequence(cc.fadeOut(0.14), cc.removeSelf()));
            self._gemShower(cc.p(cx, gy), gsz, total, function () {
                if (self._leaving) return;
                if (mul > 1) { if (done) done(); return; }
                ps2AdThen('pocketsort_next_level', function () {
                    if (self._leaving) return;
                    if (done) done();
                });
            });
        };

        var bh = 60, by = -169;
        PSDragon.button(box, 'green', -96.5, by, 153, bh, 'Next', false, 5, { ts: 37, tx: 2.8, ty: 1.6 });
        PSDragon.button(box, 'gold', 81.5, by, 183, bh, 'Get x' + PS2_REWARD_MUL, 'ico_cam_dark', 5,
                        { ts: 31, tx: 28.6, ty: 2.5, iw: 48, ix: -48.5, iy: 1 });
        var bx0 = at(-96.5 - 153 / 2, by - bh / 2), bx1 = at(81.5 - 183 / 2, by - bh / 2);
        P.boxes.push({ b: { x: bx0.x, y: bx0.y, w: 153 * k, h: bh * k }, fn: function () { pay(1); } });
        P.boxes.push({ b: { x: bx1.x, y: bx1.y, w: 183 * k, h: bh * k }, fn: function () {
            ps2WatchAd(function () {
                if (self._leaving || taken) return;
                self._x2Burst(node, cx, gy, gsz, gtx, gems, function () {
                    pay(PS2_REWARD_MUL);
                });
            }, function () { pay(1); });
        } });

        var cp = at(182, 211);
        P.boxes.push({ b: { x: cp.x - 34 * k, y: cp.y - 34 * k, w: 68 * k, h: 68 * k },
                       fn: function () { pay(1); } });

        // Phím Back trên màn này = nhận thưởng thường (như Next). Đóng bảng trơn như bảng cài
        // đặt là đứt chuỗi `done` của _runMerges: _busy kẹt mãi, bàn không chạm được nữa.
        P.onBack = function () { pay(1); };
        this._panel = P;
        if (this._npc) this._npc.hide();
        PocketSortSoundEngine.playReveal();
    },

    /**
     * Hiệu ứng nhân đôi phần thưởng ở màn PERFECT!.
     *
     * Chạy TRÊN chính bảng đang mở (`node`) để đống gem không bị nhân bản: mấy viên gem
     * gốc nảy tại chỗ, một vòng gem con bung ra rồi mờ đi, chữ x2 bật lên, con số đếm dần.
     * Tổng 0,72s — đủ đọc, chưa đủ sốt ruột.
     *
     * Vẽ bằng SPRITE và cc.action, không đụng DrawNode: một DrawNode vẽ lại mỗi khung là
     * đường thẳng tới SIGSEGV (bài học Two Cars).
     */
    _x2Burst: function (node, cx, gy, gsz, gtx, gems, cb) {
        var self = this, i;

        PocketSortSoundEngine.playJackpot();
        this._buzz();

        // Vòng gem bung ra tám hướng rồi tan.
        for (i = 0; i < 8; i++) {
            var a = i * Math.PI / 4;
            // Bọc một tầng vì cùng lý do đã ghi ở _gemShower: scaleTo(0.42, 0.2) dưới
            // đây ghi đè phép co của PSAssets.make, viên gem đang lẽ ra teo đi thì lại
            // phình về 0,2 lần CỠ ẢNH GỐC — to hơn cả lúc xuất phát.
            var sp = new cc.Node();
            sp.setCascadeOpacityEnabled(true);
            sp.addChild(PSAssets.make('gem', Math.round(gsz * 0.34)), 0);
            sp.setPosition(cx, gy);
            sp.setOpacity(230);
            node.addChild(sp, 4);
            sp.runAction(cc.sequence(
                cc.spawn(cc.moveBy(0.42, Math.cos(a) * gsz * 1.5, Math.sin(a) * gsz * 1.5)
                           .easing(cc.easeSineOut()),
                         cc.scaleTo(0.42, 0.2),
                         cc.fadeOut(0.42)),
                cc.removeSelf()));
        }

        var x2 = ps2Text('x' + PS2_REWARD_MUL, Math.round(gsz * 0.9), cc.color(255, 226, 84));
        x2.setPosition(cx, gy + gsz * 0.95);
        x2.setScale(0.2);
        node.addChild(x2, 5);
        x2.runAction(cc.sequence(
            cc.scaleTo(0.18, 1.25).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1.0),
            cc.delayTime(0.28),
            cc.fadeOut(0.16),
            cc.removeSelf()));

        // Con số đếm lên. Mười hai nhịp bằng cc.sequence chứ không schedule riêng: hành
        // động chết theo node, không sợ còn treo lại sau khi bảng đóng.
        var steps = [], k;
        for (k = 1; k <= 12; k++) {
            (function (kk) {
                steps.push(cc.delayTime(0.035));
                steps.push(cc.callFunc(function () {
                    gtx.setString('' + Math.round(gems + gems * kk / 12));
                }));
            })(k);
        }
        steps.push(cc.delayTime(0.20));
        steps.push(cc.callFunc(function () {
            if (self._leaving) return;
            if (cb) cb();
        }));
        gtx.runAction(cc.sequence(steps));
        gtx.runAction(cc.sequence(cc.scaleTo(0.14, 1.45).easing(cc.easeBackOut()),
                                  cc.scaleTo(0.16, 1.0)));
    },

    /**
     * Đống gem tách thành mấy viên bay về ô kim cương ở đỉnh màn, tới nơi ví mới cộng.
     *
     * Hai chặng cc.moveTo chứ không cc.bezierTo — JSB nuốt bezier, đúng lý do _goalFly
     * cũng phải bẻ đường bay làm hai đoạn.
     */
    _gemShower: function (from, gsz, total, cb) {
        var self = this, dst = this._gemPos;
        var n = 7, landed = 0, i;

        if (!dst) {                       // HUD chưa dựng: trả tiền thẳng, đừng treo chuỗi
            PSProfile.addGems(total);
            if (cb) cb();
            return;
        }

        for (i = 0; i < n; i++) {
            // ══ VIÊN GEM PHẢI ĐƯỢC BỌC MỘT TẦNG ════════════════════════════════
            //
            // PSAssets.make() chỉnh cỡ bằng setScale(tw / bề-rộng-ảnh) — đúng cái bẫy
            // đã ghi ở _makeCoinNode bên PocketSortAssets.js. Ở đây setScale(0.55)
            // rồi scaleTo(1.0) GHI ĐÈ luôn phép co ấy, nên viên gem nhảy về cỡ ảnh
            // gốc: ps_gem.png rộng ~200 px trên bàn thiết kế rộng 500, tức mỗi viên
            // chiếm 40% bề ngang màn. Chủ dự án bắt được đúng chỗ này ("hình kim
            // cương lúc xuất phát bay hơi to") — và nó là LỖI, không phải số chỉnh sai.
            //
            // Bọc vào một cc.Node thì phép co nằm ở CON, scale hiệu ứng nằm ở CHA,
            // đúng cách _gemFly và _banner đã làm. Kèm cascade opacity để sau này có
            // fadeOut thì đứa con cũng mờ theo.
            var sp = new cc.Node();
            sp.setCascadeOpacityEnabled(true);
            var gi = PSAssets.make('gem', Math.round(gsz * 0.34));
            sp.addChild(gi, 0);
            sp.setPosition(from.x + (i / (n - 1) - 0.5) * gsz * 1.1,
                           from.y + ((i % 2) ? gsz * 0.16 : -gsz * 0.16));
            sp.setScale(0.55);
            this.addChild(sp, PS2_Z_PANEL + 1);

            var apex = cc.p(Math.round((sp.getPositionX() + dst.x) / 2),
                            Math.round(Math.max(from.y, dst.y) + gsz * 0.55));

            sp.runAction(cc.sequence(
                cc.delayTime(0.10 + i * 0.05),
                cc.spawn(cc.moveTo(0.18, apex).easing(cc.easeSineOut()),
                         cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut())),
                cc.spawn(cc.moveTo(0.30, cc.p(dst.x, dst.y)).easing(cc.easeSineIn()),
                         cc.scaleTo(0.30, 0.40),
                         cc.rotateBy(0.30, 180)),
                cc.callFunc(function () {
                    if (self._leaving) return;
                    landed++;
                    PocketSortSoundEngine.playCoin();
                    // Viên cuối mới cộng tiền — cộng từng viên thì con số nhảy bảy lần
                    // với bảy cái số lẻ chẳng ai đọc kịp.
                    if (landed >= n) {
                        PSProfile.addGems(total);
                        self._gemGot();
                        self._refreshHud();
                        if (cb) cb();
                    } else {
                        self._gemBounce();
                    }
                }),
                cc.removeSelf()));
        }
    },

    // ─── Vòng lặp ────────────────────────────────────────────────────────────

    update: function (dt) {
        // Trả timeScale sau cú khựng hình theo GIỜ THẬT (xem _hitStop) — trước mọi lệnh return.
        if (this._hitUntil && Date.now() >= this._hitUntil) this._hitEnd();
        if (!this._ready || this._leaving) return;

        // Ô thuê đếm ngược. Chỉ đụng tới hai lần một giây: đếm ngược ở đây là chữ, cập
        // nhật 60 lần/giây chỉ tốn điện mà mắt không thấy khác.
        this._rentT += dt;
        if (this._rentT < 0.5) return;
        this._rentT = 0;

        this._idleTick();

        var now = Date.now(), i, changed = false;
        for (i = 0; i < PS_SLOTS; i++) {
            if (this._st.kinds[i] !== PS2_KIND_RENT) continue;
            var left = ps2RentLeft(this._st, i, now);
            if (this._rentTxt && this._rentTxt[i]) {
                this._rentTxt[i].setString(left > 0 ? this._mmss(left) : '');
            }
        }

        if (!this._busy) {
            var exp = ps2ExpireRent(this._st, now);
            if (exp) {
                changed = true;
                this._rebuildAll();
                this._toast(exp.extended ? 'RENT EXTENDED' : 'RENT EXPIRED');
            }
        }
        // Không còn nhánh `else`: nhánh đó chỉ để tích tắc lại đồng hồ hồi tim mỗi
        // giây, mà ô tim đã gỡ. Nhịp này giờ chỉ còn việc đếm giờ thuê ô.
        if (changed) { this._drawGrooves(); this._drawOverlays(); this._refreshHud(); this._save(); }
    },

    // ─── Hiệu ứng gộp ────────────────────────────────────────────────────────
    //
    // Gộp là khoảnh khắc DUY NHẤT đáng ăn mừng của game này: mười viên biến thành hai
    // viên bậc trên, và đó cũng là lúc duy nhất người chơi nhận gem. Nên nó được dựng
    // thành một chuỗi có mở đầu, cao trào, kết — chứ không phải một cú chớp rồi thôi.
    //
    //   0.00  mười viên co lại, xoay, dồn về tâm ô
    //   0.30  loé sáng + vòng xung + tia + 8 hạt lấp lánh văng ra
    //   0.34  viền xanh phát sáng ôm cột + chữ "Automerge" vàng trượt xuống bám mép ô
    //   0.46  coin bậc mới bung ra 0 -> 1.25 -> 1
    //   0.60  nhãn +gem nổi lên rồi bay về ví, số gem chỉ nhảy KHI nhãn tới nơi
    //
    // Bám ảnh gốc IMG_0152: viền xanh ôm đúng lòng ô (không phải cả cột), chữ vàng nằm
    // VẮT lên mép trên ô chứ không trôi giữa màn.

    /**
     * Cú gộp, nhịp 0: cọc vừa đủ 10 đồng cùng bậc "GỒNG" PS2_CHARGE_T (spec B4: để mắt kịp thấy "sắp nổ") —
     * các đồng rung lắc mạnh dần, quầng ô sáng dần, tiếng tích điện — rồi mới vào _mergeGo (dồn, nổ, bung).
     */
    _mergeFx: function (ev, done) {
        var self = this, L = this._L, k;
        var p = psSlotPos2(L, ev.slot), arr = this._coins[ev.slot] || [];
        PocketSortSoundEngine.playCharge();
        var g = PSAssets.makeStretch('slot_glow', L.cellW * 1.28, L.cellH * 1.12);
        if (g.setBlendFunc) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        var gx = g.getScaleX(), gy = g.getScaleY();
        g.setPosition(p.x, p.y);
        g.setOpacity(0);
        g.setScale(gx * 0.92, gy * 0.96);
        this._world.addChild(g, PS2_Z_GROOVE + 1);
        g.runAction(cc.sequence(
            cc.spawn(cc.fadeTo(PS2_CHARGE_T, 255).easing(cc.easeSineIn()),
                     cc.scaleTo(PS2_CHARGE_T, gx * 1.06, gy * 1.03)),
            cc.fadeOut(0.25), cc.removeSelf()));
        for (k = 0; k < arr.length; k++) {
            var a = (k % 2) ? 1 : -1;
            arr[k].stopAllActions();
            arr[k].runAction(cc.sequence(
                cc.rotateTo(0.04, 2 * a), cc.rotateTo(0.04, -3 * a), cc.rotateTo(0.04, 4 * a),
                cc.rotateTo(0.04, -5 * a), cc.rotateTo(0.03, 6 * a), cc.rotateTo(0.03, 0)));
        }
        this._buzz(0.02);
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._mergeGo(ev, done);
        }, PS2_CHARGE_T);
    },

    _mergeGo: function (ev, done) {
        var self = this, L = this._L, i;
        var p = psSlotPos2(L, ev.slot);
        var combo = ev.combo || 1;

        PocketSortSoundEngine.playSorted();
        this._shake(ev.top ? 9 : (combo >= 3 ? 7 : 5));
        // Rung theo bậc (spec B5): bậc càng cao rung càng lâu, trần 0,08 s.
        this._buzz(ev.top ? 0.08 : Math.min(0.08, 0.03 + 0.004 * ev.newTier));
        // Rồng con reo theo; chuỗi gộp thì mạnh dần (cười -> nhảy hai nhịp -> giơ hai tay reo ở x4+).
        if (this._npc) {
            this._npc.react(ev.top ? 'jackpot' : (combo >= 4 ? 'combo4' : (combo === 3 ? 'combo3' :
                            (combo === 2 ? 'combo2' : 'merge'))));
        }

        // 1) Mười viên cũ dồn về tâm. Splice ra khỏi mảng soi gương trước, vì dữ liệu
        //    đã bị ps2Merges thay bằng coin bậc mới rồi — để lại là mảng lệch dữ liệu.
        var old = this._coins[ev.slot].splice(0, this._coins[ev.slot].length);
        this._tags[ev.slot].setVisible(false);
        for (i = 0; i < old.length; i++) {
            var sp = old[i];
            sp.stopAllActions();
            sp.setLocalZOrder(PS2_Z_FX - 1);
            this._flyTag(sp, ev.tier);
            // CoinsCollapseDuration 0.025 = nhịp lệch giữa hai viên khi cả chồng dồn về
            // tâm. Bó chặt hơn 0,02 cũ một chút nhưng đó là số của bản gốc.
            sp.runAction(cc.sequence(
                cc.delayTime(PS2_COLLAPSE_D * i),
                cc.spawn(cc.moveTo(0.24, cc.p(p.x, p.y)).easing(cc.easeSineIn()),
                         cc.scaleTo(0.24, 0.15),
                         cc.rotateBy(0.24, 220)),
                cc.removeSelf()));
        }

        // 2) Loé sáng (+ khựng hình cho bậc mới >= 8 / JACKPOT, + chữ COMBO xN từ cú gộp liền thứ hai)
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._flash(p, ev);
            if (ev.top || ev.newTier >= PS2_HIT_TIER) {
                if (ev.top) PocketSortSoundEngine.playJackpot();
                else PocketSortSoundEngine.playBoom();
                self._hitStop(PS2_HIT_MS);
            }
        }, 0.30);
        // Chữ COMBO tách sang nhịp riêng 0,36: chùm loé ở 0,30 đã dựng ~30 sprite trong một khung, dồn thêm
        // vào cùng khung là vượt trần ~40 sprite / khung của spec.
        if (combo >= 2) {
            this.scheduleOnce(function () {
                if (self._leaving) return;
                self._comboFx(p, combo, ev.top);
            }, 0.36);
        }

        // 3) Viền xanh ôm ô. Chữ "Automerge" đã BỎ theo yêu cầu của anh: gộp là việc
        //    game tự làm, dán nhãn lên chỉ che mất chính cái mình muốn khoe — mười viên
        //    dồn về tâm rồi bung ra thành coin bậc trên. Riêng cú gộp lên bậc cao nhất
        //    vẫn giữ chữ JACKPOT vì đó là phần thưởng hiếm, không phải lời tường thuật.
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._banner(ev.slot, ev.top ? 'JACKPOT' : null);
        }, 0.34);

        // 4) Coin bậc mới bung ra
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._rebuild(ev.slot);
            var arr = self._coins[ev.slot], k;
            // Nhãn ô (_rebuild vừa bật, đúng cỡ) đứng yên trong khi đồng bung 0,01 -> 1,25 -> 1:
            // số hiện trước cả đồng. Cho số đi theo từng đồng, bung xong mới trả về nhãn ô.
            self._tags[ev.slot].setVisible(false);
            for (k = 0; k < arr.length; k++) {
                var topC = (k === arr.length - 1);
                arr[k].setScale(0.01);
                self._flyTag(arr[k], psTier(self._st.slots[ev.slot][k]));
                arr[k].runAction(cc.sequence(
                    cc.delayTime(PS2_REPLACE_D * k),   // CoinsReplaceDelay 0.04
                    cc.scaleTo(0.13, 1.25),
                    cc.scaleTo(0.09, 1.0),
                    cc.delayTime(topC ? 0.16 : 0),     // chờ số bậc "đập" xong rồi mới trả nhãn ô
                    self._tagBack(ev.slot, arr[k])));
            }
            if (arr.length) {
                PocketSortSoundEngine.playReveal();
                // Spec B5: đồng đỉnh (đồng mang số) — vệt sáng quét qua + số bậc ĐẬP TO rồi về chỗ.
                var top = arr[arr.length - 1], num = top.__psNum;
                self._glint(top, PS2_REPLACE_D * (arr.length - 1) + 0.14);
                if (num) {
                    num.stopAllActions();
                    num.setScale(1);
                    num.runAction(cc.sequence(cc.delayTime(PS2_REPLACE_D * (arr.length - 1) + 0.12),
                                              cc.scaleTo(0.06, 1.7), cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut())));
                }
                // Spec B7: bậc mới LẦN ĐẦU trong ván -> NEW! + đồng phóng to giữa màn rồi bay về.
                if (ev.fresh) self._newTierFx(ev.slot, ev.newTier);
            }
        }, 0.46);

        // 5) Thưởng gem
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._gemFly(p, ev.gems);
        }, 0.60);

        this.scheduleOnce(function () {
            if (self._leaving) return;
            if (done) done();
        }, PS2_MERGE_END);
    },

    /**
     * Khựng hình (hit-stop, spec B5): hạ timeScale của scheduler chung xuống PS2_HIT_SCALE trong `ms` mili-giây
     * THẬT. Không hẹn giờ trả lại bằng scheduleOnce / setTimeout: cả hai chạy trên chính scheduler đang bị hãm
     * (setTimeout của JSB = scheduler.schedule), 60 ms thành 1,2 s. Trả lại ở update() theo Date.now(), và
     * onExit trả lại vô điều kiện — rời game giữa cú khựng mà để timeScale 0,05 là cả app đứng hình.
     */
    _hitStop: function (ms) {
        var sch = cc.director.getScheduler ? cc.director.getScheduler() : null;
        if (!sch || !sch.setTimeScale) return;
        sch.setTimeScale(PS2_HIT_SCALE);
        this._hitUntil = Date.now() + ms;
    },

    _hitEnd: function () {
        if (!this._hitUntil) return;
        this._hitUntil = 0;
        var sch = cc.director.getScheduler ? cc.director.getScheduler() : null;
        if (sch && sch.setTimeScale) sch.setTimeScale(1);
    },

    /**
     * Chữ "COMBO xN!" (spec B6) bật trên ô vừa gộp: ảnh Codex 'combo' (cùng kiểu chữ PERFECT! / JACKPOT) +
     * hệ số in bằng font game. Leo thang theo bậc chuỗi: to dần, màu nóng dần (vàng -> cam -> đỏ -> hồng), tia
     * nổ sau lưng từ x3, bàn rung mạnh hơn từ x4, tiếng hợp âm rải cao dần. Có JACKPOT cùng lúc thì đẩy lên
     * trên chữ JACKPOT. Kẹp trong màn và dưới mép trên khung bàn. Tối đa 3 sprite + 1 chữ, tự gỡ.
     */
    _comboFx: function (p, n, top) {
        var L = this._L, W = this._W, lv = Math.max(2, Math.min(5, n));
        var ww = Math.min(W - 80, Math.round(L.cellW * (2.4 + 0.3 * (lv - 2))));
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var half = Math.round(ww * 0.66);
        var x = Math.max(half + 8, Math.min(W - half - 8, p.x));
        var y = p.y + Math.round(L.cellH * 0.50) + Math.round(ww * 0.10) + (top ? Math.round(L.cellW * 1.4) : 0);
        y = Math.min(y, L.boardY + L.boardH - Math.round(ww * 0.16));
        node.setPosition(Math.round(x), Math.round(y));
        this.addChild(node, PS2_Z_BANNER + 1);

        if (lv >= 3) {
            var bu = PSAssets.make('fx_burst', Math.round(ww * (0.75 + 0.1 * (lv - 3))));
            if (bu.setBlendFunc) bu.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            bu.setColor(cc.color(255, 170, 60));
            bu.setOpacity(150);
            node.addChild(bu, 0);
            bu.runAction(cc.rotateBy(1.0, 60));
        }
        var tint = [[255, 255, 255], [255, 228, 196], [255, 200, 186], [255, 196, 236]][lv - 2];
        var word = PSAssets.make('combo', ww);
        word.setColor(cc.color(tint[0], tint[1], tint[2]));
        word.setPosition(-Math.round(ww * 0.15), 0);
        node.addChild(word, 1);
        var col = [[255, 236, 120], [255, 196, 70], [255, 128, 84], [255, 116, 214]][lv - 2];
        var ink = [[150, 40, 10], [140, 30, 0], [120, 0, 24], [92, 0, 72]][lv - 2];
        var fs = Math.round(ww * 0.27);
        var xt = PSDragon.text('x' + n + '!', fs, col, ink, Math.max(3, Math.round(fs / 7)));
        xt.setPosition(Math.round(ww * 0.46), -Math.round(ww * 0.02));
        node.addChild(xt, 2);

        node.setScale(0.3);
        node.setRotation(-8);
        node.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut()), cc.rotateTo(0.18, 0)),
            cc.delayTime(0.55),
            cc.spawn(cc.moveBy(0.22, 0, 26), cc.fadeOut(0.22)),
            cc.removeSelf()));
        xt.setScale(0.01);
        xt.runAction(cc.sequence(cc.delayTime(0.10), cc.scaleTo(0.07, 1.6),
                                 cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut())));
        PocketSortSoundEngine.playCombo(n);
        if (lv >= 4) this._shake(4 + lv);
    },

    /**
     * Bậc mới lần đầu trong ván (spec B7): bản sao đồng bậc mới phóng từ ô ra GIỮA bàn, to gấp 2,6, tia vàng
     * xoay sau lưng, huy hiệu NEW! đập vào góc, vệt sáng quét qua; đứng 0,6 s rồi bay về ô, nhỏ lại và tan
     * đúng chỗ đồng thật. Không khoá lượt: người chơi bấm tiếp được ngay (hoạt cảnh nằm trên layer, tự gỡ).
     */
    _newTierFx: function (slot, tier) {
        var L = this._L, W = this._W;
        var p = psSlotPos2(L, slot), S = 2.6;
        // Đứng ở nửa bàn KIA so với ô vừa gộp: chữ COMBO (nếu có) bật ngay trên ô, hai thứ không chồng nhau.
        var c = cc.p(Math.round(W / 2), Math.round(L.boardY + L.boardH *
                     (p.y > L.boardY + L.boardH * 0.5 ? 0.30 : 0.68)));
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(p.x, p.y);
        this.addChild(node, PS2_Z_BANNER + 2);

        var rays = PSAssets.make('fx_burst', Math.round(L.coinD * 2.1));
        if (rays.setBlendFunc) rays.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        rays.setColor(cc.color(255, 190, 80));
        rays.setOpacity(0);
        node.addChild(rays, 0);
        rays.runAction(cc.spawn(cc.sequence(cc.delayTime(0.14), cc.fadeTo(0.16, 200)), cc.rotateBy(1.2, 80)));

        var coin = PSAssets.makeCoin3d(tier, L.coinD);
        this._flyTag(coin, tier);
        node.addChild(coin, 1);
        this._glint(coin, 0.30);

        var badge = PSAssets.make('new_badge', Math.round(L.coinD * 0.62));
        var bS = badge.getScale();
        badge.setPosition(Math.round(L.coinD * 0.44), Math.round(L.coinD * 0.42));
        badge.setRotation(-14);
        badge.setScale(0);
        node.addChild(badge, 2);
        badge.runAction(cc.sequence(cc.delayTime(0.22), cc.scaleTo(0.16, bS).easing(cc.easeBackOut())));

        node.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.24, c).easing(cc.easeSineOut()), cc.scaleTo(0.24, S).easing(cc.easeBackOut())),
            cc.delayTime(0.60),
            cc.spawn(cc.moveTo(0.22, cc.p(p.x, p.y)).easing(cc.easeSineIn()), cc.scaleTo(0.22, 1.0),
                     cc.sequence(cc.delayTime(0.14), cc.fadeOut(0.08))),
            cc.removeSelf()));
        PocketSortSoundEngine.playNewTier();
    },

    /**
     * Chớp sáng ở tâm ô: quầng + tia + vòng xung + sao + đồng vàng nhỏ văng ra.
     *
     * RESKIN (mockup b03 — khoảnh khắc đẹp nhất game, luật 16 "phải wow"): mọi mảnh là ảnh
     * Codex nền trong suốt (fx_glow, fx_burst, fx_ring, fx_spark, fx_coin, fx_fire), quầng và
     * tia vẽ CỘNG MÀU (SRC_ALPHA, ONE) cho ra ánh vàng thật. Hiệu ứng nào cũng có hạn và tự gỡ.
     */
    _flash: function (p, ev) {
        var L = this._L, i, self = this;
        var big = Math.round(L.cellW * 2.2);
        var add = function (sp) { if (sp.setBlendFunc) sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE); return sp; };

        // Ánh nổ VÀNG (bd/fx_goldburst, trộn thường — không cộng màu) nằm SAU coin, trong _world ngay
        // trên lòng ô: coin bậc mới bung ra ở 0,46 s nổi trên nền vàng đúng như mockup b03. Bản trước
        // là quầng fx_glow to cộng màu chồng lên tia + vòng + sao ở cùng một chỗ -> tâm cháy TRẮNG.
        var gb = PSAssets.make('fx_goldburst', Math.round(L.cellW * (ev.top ? 3.0 : 2.6)));
        var gbS = gb.getScale();
        gb.setPosition(p.x, p.y);
        gb.setScale(gbS * 0.3);
        this._world.addChild(gb, PS2_Z_OVL + 2);
        gb.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.30, gbS).easing(cc.easeSineOut()), cc.rotateBy(0.80, 25),
                     cc.sequence(cc.delayTime(0.42), cc.fadeOut(0.38))),
            cc.removeSelf()));

        var burst = add(PSAssets.make('fx_burst', big));
        burst.setPosition(p.x, p.y);
        burst.setScale(0.3);
        // Lớp cộng màu nhuộm cam-vàng: cộng màu trắng-vàng lên ánh nổ là cháy trắng (mockup vàng cam).
        burst.setColor(cc.color(255, 170, 60));
        burst.setOpacity(140);
        // Tia cũng nằm SAU coin (cùng chỗ ánh nổ vàng): coin bậc mới phải nổi rõ phía trước (mockup b03).
        this._world.addChild(burst, PS2_Z_OVL + 3);
        burst.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.50, ev.top ? 1.5 : 1.1), cc.rotateBy(0.50, 70),
                     cc.sequence(cc.delayTime(0.18), cc.fadeOut(0.32))),
            cc.removeSelf()));

        var ring = add(PSAssets.make('fx_ring', Math.round(L.cellW * 0.9)));
        ring.setPosition(p.x, p.y);
        ring.setScale(0.15);
        ring.setColor(cc.color(255, 200, 90));
        ring.setOpacity(190);
        this._fx.addChild(ring, 2);
        ring.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.40, 2.3).easing(cc.easeSineOut()),
                                            cc.fadeOut(0.40)),
                                   cc.removeSelf()));

        // Xoáy dải sáng vàng ôm cột coin (mockup b03): lật scaleX qua lại cho ra dáng xoay quanh trục
        // đứng, nhích lên một chút rồi tan. Nằm TRÊN coin (dải mảnh, lòng xoáy trong suốt).
        var sw = PSAssets.makeH('fx_swirl', Math.round(L.cellH * (ev.top ? 1.25 : 1.10)));
        var swS = sw.getScale();
        sw.setPosition(p.x, p.y - Math.round(L.cellH * 0.04));
        sw.setScale(swS * 0.7);
        sw.setOpacity(0);
        this._fx.addChild(sw, 0);
        sw.runAction(cc.sequence(
            cc.spawn(cc.fadeTo(0.10, 255), cc.scaleTo(0.20, swS).easing(cc.easeBackOut())),
            cc.spawn(cc.moveBy(0.70, 0, Math.round(L.cellH * 0.10)),
                     cc.sequence(cc.scaleTo(0.22, -swS, swS), cc.scaleTo(0.22, swS, swS),
                                 cc.scaleTo(0.26, -swS * 0.9, swS * 1.05)),
                     cc.sequence(cc.delayTime(0.36), cc.fadeOut(0.34))),
            cc.removeSelf()));

        // Sao lấp lánh tản đều quanh vòng tròn (đều tay: ngẫu nhiên dồn cục trông như lỗi).
        var n = ev.top ? 14 : 9;
        for (i = 0; i < n; i++) {
            var a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
            var d = L.cellW * (0.7 + Math.random() * 0.6);
            var s = add(PSAssets.make('fx_spark', Math.round(L.coinD * 0.42)));
            s.setColor(cc.color(255, 214, 120));
            // Xuất phát lệch khỏi tâm + hiện dần: 9-14 sao cộng màu chồng đúng một điểm ở scale 1,3
            // là chớp TRẮNG ~0,15 s đầu chùm nổ (soát máy 04/11; mockup b03 vàng từ đầu).
            s.setPosition(p.x + Math.cos(a) * d * 0.3, p.y + Math.sin(a) * d * 0.3);
            s.setOpacity(0);
            this._fx.addChild(s, 3);
            s.runAction(cc.sequence(
                cc.spawn(cc.moveBy(0.46, Math.cos(a) * d * 0.7, Math.sin(a) * d * 0.7).easing(cc.easeSineOut()),
                         cc.rotateBy(0.46, 200), cc.fadeTo(0.12, 255),
                         cc.sequence(cc.scaleTo(0.14, 1.3), cc.scaleTo(0.32, 0.1))),
                cc.removeSelf()));
        }

        // Đồng vàng nhỏ văng lên theo cung rồi rơi (mockup: "tiny gold coins fly out").
        // Hai chặng moveBy (lên rồi xuống) chứ không bezier — JSB nuốt bezier (_goalFly).
        var m = ev.top ? 12 : 7;
        for (i = 0; i < m; i++) {
            var dx = (i / Math.max(1, m - 1) - 0.5) * L.cellW * 2.6;
            var up = L.cellW * (0.9 + Math.random() * 0.8);
            var c = PSAssets.make('fx_coin', Math.round(L.coinD * 0.38));
            c.setPosition(p.x, p.y);
            this._fx.addChild(c, 4);
            c.runAction(cc.sequence(
                cc.delayTime(Math.random() * 0.06),
                cc.spawn(cc.moveBy(0.26, dx * 0.55, up).easing(cc.easeSineOut()),
                         cc.rotateBy(0.26, 180)),
                cc.spawn(cc.moveBy(0.30, dx * 0.45, -up * 1.15).easing(cc.easeSineIn()),
                         cc.rotateBy(0.30, 200), cc.fadeOut(0.30)),
                cc.removeSelf()));
        }

        // Cú gộp lên bậc cao nhất: dây pháo nổ ở BỐN GÓC MÀN (mockup b03: hai góc trên cạnh
        // khung bàn, hai góc dưới cạnh nút DROP), gắn vào layer chứ không vào _world (rung bàn
        // không kéo pháo theo). Mỗi chùm bật ra, nổ lấp lánh ba nhịp rồi mờ đi tự gỡ.
        if (ev.top) {
            var fw = Math.round(this._W * 0.13);
            var fy0 = L.boardY + L.boardH - Math.round(fw * 0.35), fy1 = L.dropY + Math.round(fw * 0.55);
            var fpos = [[fw * 0.42, fy0], [this._W - fw * 0.42, fy0],
                        [fw * 0.55, fy1], [this._W - fw * 0.55, fy1]];
            for (i = 0; i < 4; i++) {
                var f = PSAssets.make('fx_fire', fw);
                var fs = f.getScale();
                f.setPosition(fpos[i][0], fpos[i][1]);
                if (fpos[i][0] > this._W / 2) f.setScaleX(-fs);
                f.setOpacity(0);
                this.addChild(f, PS2_Z_BANNER - 1);
                f.runAction(cc.sequence(cc.delayTime(0.05 + i * 0.07),
                    cc.fadeTo(0.10, 255),
                    cc.repeat(cc.sequence(cc.rotateBy(0.09, 6), cc.rotateBy(0.09, -6)), 3),
                    cc.delayTime(0.30), cc.fadeOut(0.30),
                    cc.removeSelf()));
            }
        }
    },

    /**
     * Quầng vàng ôm ô vừa gộp + (chỉ cú lên bậc cao nhất) chữ JACKPOT bật lên trên ô.
     *
     * RESKIN: quầng là ảnh bd/slot_glow (mềm, cộng màu) chứ không còn khung xanh DrawNode.
     * Chữ JACKPOT là ảnh Codex vẽ đúng mockup b03 (chữ vàng viền đỏ, cong nhẹ, sao lấp lánh),
     * kẹp trong màn ở hai cột ngoài cùng. Gộp thường KHÔNG dán chữ (anh: gộp là việc game tự
     * làm, nhãn che mất cái mình muốn khoe) — giữ nguyên luật cũ.
     */
    _banner: function (slot, word) {
        var L = this._L;
        var p = psSlotPos2(L, slot);

        var g = PSAssets.makeStretch('slot_glow', L.cellW * 1.32, L.cellH * 1.14);
        if (g.setBlendFunc) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        g.setPosition(p.x, p.y);
        this._world.addChild(g, PS2_Z_GROOVE + 1);
        g.runAction(cc.sequence(
            cc.repeat(cc.sequence(cc.fadeTo(0.20, 255), cc.fadeTo(0.20, 120)), 3),
            cc.fadeOut(0.16),
            cc.removeSelf()));

        if (!word) return;

        var ww = Math.min(this._W - 24, Math.round(L.cellW * 4.4));
        var node = new cc.Node();
        var half = ww / 2;
        var bx = Math.max(half + 8, Math.min(this._W - half - 8, p.x));
        node.setPosition(bx, p.y + L.cellH / 2 + Math.round(ww * 0.10));
        this.addChild(node, PS2_Z_BANNER);

        var wa = PSAssets.make('jackpot', ww);
        node.addChild(wa, 1);

        node.setScale(0.3);
        node.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.20, 1.0).easing(cc.easeBackOut()),
                     cc.moveBy(0.20, 0, -14)),
            cc.delayTime(0.80),
            cc.spawn(cc.moveBy(0.22, 0, 26), cc.fadeOut(0.22)),
            cc.removeSelf()));
    },

    /**
     * Nhãn +gem nổi lên rồi bay về ví. Số gem trong HUD chỉ nhảy KHI nhãn tới nơi —
     * đúng bài học ở Galaxy Wing: cộng tiền trước lúc xu bay tới thì người chơi không
     * nối được "phần thưởng này" với "ví tăng".
     */
    _gemFly: function (p, gems) {
        if (!gems) return;
        var self = this, g = this._gemPos;

        // Mockup b03 (04/11): "+N" hồng viền trắng kèm viên gem BẬT LÊN NGAY CẠNH ĐẦU RỒNG CON
        // (rồng reo khoe gem vừa được), giữ một nhịp rồi bay vào ví. Rồng đang ẩn (tutorial,
        // bảng đang mở) thì bật lên từ ô vừa gộp như cũ.
        var npc = this._npc, L = this._L, atNpc = !!(npc && !npc._hidden && npc._x !== undefined);
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        if (atNpc) {
            var nw = Math.round(L.boardW * PS2_NPC_W);
            node.setPosition(npc._x - Math.round(nw * 0.40), npc._y + Math.round(nw * 0.98));
        } else {
            node.setPosition(p.x, p.y);
        }
        this.addChild(node, PS2_Z_BANNER);

        var ico = PSAssets.make('gem', 28);
        ico.setPosition(-18, 0);
        node.addChild(ico, 0);

        // Viền TRẮNG + ruột hồng: màu node (setColor) nhuộm CẢ viền (CCLabel 3.17 nhân màu
        // node vào cả lượt vẽ viền), nên node để trắng và tô ruột bằng setTextColor.
        var t = PSDragon.text('+' + gems, 25, [255, 255, 255], [255, 255, 255], 3);
        if (t.setTextColor) t.setTextColor(cc.color(255, 80, 190, 255));
        t.setAnchorPoint(cc.p(0, 0.5));
        node.addChild(t, 1);

        node.setScale(atNpc ? 0.2 : 1);
        node.runAction(cc.sequence(
            atNpc ? cc.spawn(cc.scaleTo(0.20, 1.0).easing(cc.easeBackOut()), cc.moveBy(0.34, 0, 8))
                  : cc.moveBy(0.34, 0, 44).easing(cc.easeSineOut()),
            cc.delayTime(atNpc ? 0.45 : 0.10),
            cc.spawn(cc.moveTo(0.36, cc.p(g.x, g.y)).easing(cc.easeSineIn()),
                     cc.scaleTo(0.36, 0.45)),
            cc.callFunc(function () {
                if (self._leaving) return;
                PSProfile.addGems(gems);
                self._gemGot();
                PocketSortSoundEngine.playCoin();
            }),
            cc.removeSelf()));
    },

    /**
     * Rung máy một nhịp ngắn.
     *
     * ĐƯỜNG ĐÚNG LÀ cc.Device.vibrate, KHÔNG PHẢI jsb.Device.vibrate.
     *
     * Bản trước hỏi `jsb.Device` trước rồi mới lùi về `navigator.vibrate`. Trên JSB thì
     * jsb.Device KHÔNG TỒN TẠI và navigator cũng không có vibrate, nên cả hai nhánh đều
     * trượt — hàm này chạy xong mà máy chưa bao giờ rung một lần nào. Bằng chứng nằm
     * trong chính bản engine của dự án: jsb_cocos2dx_auto.cpp:67440 đăng ký lớp Device
     * vào namespace "cc" (register_all_cocos2dx lấy ns = "cc"), st_funcs có "vibrate";
     * không có chỗ nào gán nó sang jsb. Quyền VIBRATE đã khai sẵn ở manifest của module
     * framework nên không phải build lại gì.
     *
     * Vẫn bọc try/catch và vẫn giữ hai đường lùi: bản web/simulator dùng navigator.
     */
    /** Rung ngắn (giây, mặc định 0,06; spec 04/11: 0,02–0,08), tôn trọng công tắc VIBRATE. */
    /** Viên gem ở ví nảy + chữ số phồng nhẹ (mỗi lần có gem bay tới). */
    _gemBounce: function () {
        var ico = this._gemIco, t = this._gemTxt, s = this._gemIcoS || 1;
        if (ico) {
            ico.stopAllActions();
            ico.setScale(s);
            ico.runAction(cc.sequence(cc.scaleTo(0.07, s * 1.35), cc.scaleTo(0.18, s).easing(cc.easeBackOut())));
        }
        if (t) {
            t.stopActionByTag(PS2_TAG_PUFF);
            t.setScale(1);
            var a = cc.sequence(cc.scaleTo(0.08, 1.25), cc.scaleTo(0.14, 1.0).easing(cc.easeBackOut()));
            a.setTag(PS2_TAG_PUFF);
            t.runAction(a);
        }
    },

    /**
     * Gem về ví (spec D9): số ĐẾM LÊN từ số đang hiện tới số thật — tối đa 12 nấc, 0,03 s một nấc, cứ ba nấc
     * một tiếng "tích" — kèm viên gem ví nảy. Gọi SAU PSProfile.addGems. Trong lúc đếm _refreshHud không ghi
     * đè (_gemCnt); nấc cuối đọc lại số thật (giữa chừng có tiêu gem thì vẫn đúng).
     */
    _gemGot: function () {
        var t = this._gemTxt, self = this, k;
        if (!t) return;
        this._gemBounce();
        var to = PSProfile.gems();
        var from = (typeof this._gemShown === 'number') ? this._gemShown : to;
        t.stopActionByTag(PS2_TAG_CNT);
        if (from === to) { this._gemShown = to; t.setString('' + to); this._gemCnt = null; return; }
        var steps = Math.max(1, Math.min(12, Math.abs(to - from))), seq = [];
        var put = function (v, tick) {
            return cc.callFunc(function () {
                self._gemShown = v;
                t.setString('' + v);
                if (tick) PocketSortSoundEngine.playGemTick();
            });
        };
        for (k = 1; k < steps; k++) {
            seq.push(cc.delayTime(0.03));
            seq.push(put(Math.round(from + (to - from) * k / steps), k % 3 === 0));
        }
        seq.push(cc.delayTime(0.03));
        seq.push(cc.callFunc(function () {
            self._gemCnt = null;
            self._gemShown = PSProfile.gems();
            t.setString('' + self._gemShown);
        }));
        this._gemCnt = t;
        var a = cc.sequence(seq);
        a.setTag(PS2_TAG_CNT);
        t.runAction(a);
    },

    /**
     * Nhịp 0,5 s của update (spec E): (11) đồng bậc >= 8 đang nằm đỉnh ô thỉnh thoảng loé một ngôi sao; (12)
     * ngồi im > 8 s thì rồng gợi ý nước đi (tối đa 1 lần / 20 s). Mỗi lần chỉ 1 sprite, không chạy lúc bận /
     * bảng mở / tutorial / lời chào / đang cầm booster / hết ván.
     */
    _idleTick: function () {
        if (this._busy || this._panel || this._tut || this._wel || this._boost || this._over) return;
        var now = Date.now();
        this._twT = (this._twT || 0) - 0.5;
        if (this._twT <= 0) {
            this._twT = 1.5 + Math.random() * 1.5;
            this._twinkle();
        }
        if (now - (this._actAt || now) > PS2_IDLE_MS && now - (this._hintAt || 0) > PS2_HINT_GAP_MS) this._idleHint();
    },

    _twinkle: function () {
        var st = this._st, L = this._L, cand = [], i;
        for (i = 0; i < PS_SLOTS; i++) {
            var s = st.slots[i];
            if (st.states[i] !== PS_SLOT_OPEN || !s.length || i === this._sel) continue;
            if (psTier(s[s.length - 1]) >= PS2_TWINKLE_TIER) cand.push(i);
        }
        if (!cand.length) return;
        var slot = cand[Math.floor(Math.random() * cand.length)];
        var p = psCoinPos2(L, slot, st.slots[slot].length - 1);
        var sp = PSAssets.make('sparkle_star', Math.round(L.coinD * 0.42));
        var s0 = sp.getScale();
        if (sp.setBlendFunc) sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sp.setPosition(p.x + Math.round((Math.random() - 0.5) * L.coinD * 0.6),
                       p.y + Math.round((Math.random() - 0.3) * L.coinD * 0.5));
        sp.setScale(0);
        this._fx.addChild(sp, 2);
        sp.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.22, s0).easing(cc.easeSineOut()), cc.rotateBy(0.22, 45)),
            cc.spawn(cc.scaleTo(0.30, 0).easing(cc.easeSineIn()), cc.rotateBy(0.30, 60)),
            cc.removeSelf()));
    },

    /**
     * Gợi ý khi ngồi im (spec E12): rồng trên nóc nói câu ngắn lấy từ nước gợi ý sẵn có (_tutPick) — "Try
     * stacking the 2s!" — và hai ô của nước đó loé vàng một lần. Bí nước thì gợi ý DROP (nút nảy một cái).
     */
    _idleHint: function () {
        var npc = this._npc, L = this._L, self = this;
        this._hintAt = Date.now();
        this._actAt = Date.now();
        if (!npc || npc._hidden) return;
        var pick = this._tutPick(), msg = null;
        if (pick) {
            var s = this._st.slots[pick.from];
            msg = 'Try stacking\nthe ' + psTier(s[s.length - 1]) + 's!';
            var flash = function (i, d) {
                var p = psSlotPos2(L, i);
                var g = PSAssets.makeStretch('slot_glow', L.cellW * 1.28, L.cellH * 1.12);
                if (g.setBlendFunc) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                g.setPosition(p.x, p.y);
                g.setOpacity(0);
                self._world.addChild(g, PS2_Z_GROOVE + 1);
                g.runAction(cc.sequence(cc.delayTime(d), cc.fadeTo(0.18, 230), cc.delayTime(0.18),
                                        cc.fadeOut(0.36), cc.removeSelf()));
            };
            flash(pick.from, 0);
            flash(pick.to, 0.20);
        } else if (ps2CanDrop(this._st)) {
            msg = 'Try\nDROP!';
            var f = this._dropOk;
            if (f && f.__sx !== undefined) {
                f.stopAllActions();
                f.setScale(f.__sx, f.__sy);
                f.runAction(cc.sequence(cc.scaleTo(0.12, f.__sx * 1.08, f.__sy * 1.08),
                                        cc.scaleTo(0.20, f.__sx, f.__sy).easing(cc.easeBackOut())));
            }
        }
        if (!msg) return;
        npc.face('laugh', 0.5);
        npc.hop(1, Math.round(L.boardW * PS2_NPC_W * 0.05));
        npc.say(msg, 2.2);
        PocketSortSoundEngine.playHint();
    },

    /**
     * Hai đèn lồng đung đưa hai bên bàn (spec E11, "nếu đặt được mà không che bàn"): chỉ khi dải trống hai bên
     * khung bàn rộng >= 56 đv (màn thấp / máy tính bảng, bàn co hẹp lại). Màn điện thoại dài bàn chiếm gần trọn
     * bề ngang — không đặt (đèn lồng vẽ sẵn trong nền đã có). Treo từ ngang mép trên khung, xoay quanh móc.
     */
    _buildLanterns: function () {
        var L = this._L, W = this._W, i;
        var gap = Math.min(L.boardX, W - L.boardX - L.boardW) - 6;
        if (gap < 56) return;
        var lw = Math.min(64, Math.round(gap * 0.62));
        for (i = 0; i < 2; i++) {
            var sp = PSAssets.make('lantern', lw);
            sp.setAnchorPoint(cc.p(0.5, 0.97));
            sp.setPosition(i ? W - Math.round(gap / 2) - 3 : Math.round(gap / 2) + 3,
                           L.boardY + Math.round(L.boardH * 0.86));
            sp.setRotation(i ? -3 : 3);
            this._world.addChild(sp, PS2_Z_TABLE);
            sp.runAction(cc.repeatForever(cc.sequence(
                cc.rotateTo(1.7 + i * 0.2, i ? 4 : -4).easing(cc.easeSineInOut()),
                cc.rotateTo(1.7 + i * 0.2, i ? -4 : 4).easing(cc.easeSineInOut()))));
        }
    },

    _buzz: function (sec) {
        if (!PSProfile.setting('vibrate')) return;
        var d = (sec > 0) ? Math.min(0.08, sec) : 0.06;
        try {
            if (typeof cc !== 'undefined' && cc.Device && cc.Device.vibrate) {
                cc.Device.vibrate(d);
            } else if (typeof jsb !== 'undefined' && jsb.Device && jsb.Device.vibrate) {
                jsb.Device.vibrate(d);
            } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(Math.round(d * 1000));
            }
        } catch (e) {}
    },

    /** Rung BÀN, không rung HUD: HUD rung theo thì số gem nhảy loạn, nhìn như lỗi vẽ. */
    _shake: function (amp) {
        var n = this._world;
        n.stopAllActions();
        n.setPosition(0, 0);
        n.runAction(cc.sequence(
            cc.moveBy(0.04, amp, -amp * 0.6), cc.moveBy(0.05, -amp * 1.7, amp * 1.2),
            cc.moveBy(0.05, amp * 1.2, -amp * 0.8), cc.moveBy(0.04, -amp * 0.5, amp * 0.2),
            cc.callFunc(function () { n.setPosition(0, 0); })));
    },

    // ─── Tutorial lần đầu ────────────────────────────────────────────────────
    //
    // Bám ảnh gốc IMG_0150/0151. Ảnh gốc dạy một điều đáng chú ý: KHÔNG có lớp phủ tối.
    // Bàn vẫn sáng nguyên, chỉ ô cần chạm được đóng khung vàng, còn lời thoại nằm trong
    // bong bóng trắng có avatar vịt bên trái. Dự tính ban đầu của em là làm nền tối bằng
    // bốn dải DrawNode; bỏ, vì (a) ảnh gốc không làm thế, (b) bốn dải giáp nhau trên JSB
    // hay hở một đường chỉ sáng, (c) tối nền làm coin — thứ người mới cần nhìn rõ nhất —
    // thành xám xịt, phản tác dụng.
    //
    // Ba bước TAKE → PLACE → DROP, và trong lúc học thì mọi chỗ chạm khác đều bị chặn:
    // người mới lỡ mở cửa hàng hay bấm booster giữa chừng là lạc, mà tutorial chỉ chạy
    // đúng một lần trong đời nên không có lần hai để sửa.

    /**
     * Chọn sẵn cặp ô (nguồn, đích) để dạy. Ưu tiên nước rót được nhiều viên và đổ vào ô
     * ĐÃ có coin cùng bậc, để ngay nước đầu người chơi thấy được ý đồ "gom cùng màu".
     */
    _tutPick: function () {
        var st = this._st, best = null, i, j;
        for (i = 0; i < st.slots.length; i++) {
            if (st.states[i] !== PS_SLOT_OPEN || !st.slots[i].length) continue;
            for (j = 0; j < st.slots.length; j++) {
                if (j === i || st.states[j] !== PS_SLOT_OPEN) continue;
                if (!psCanMove(st, i, j)) continue;
                var n = Math.min(psTopRun(st.slots[i]), psSlotFree(st.slots[j]));
                var score = n * 10 + (st.slots[j].length ? 5 : 0);
                if (!best || score > best.score) best = { from: i, to: j, score: score };
            }
        }
        return best;
    },

    // ─── Lời chào của rồng: lần đầu vào game, TRƯỚC tutorial ─────────────────────────────────
    //
    // Game không có sảnh nên rồng con chào người mới ngay trên bàn (mockup c_welcome_mock, cùng bộ cm_b1):
    // nền mận mờ nhẹ, rồng TOÀN THÂN vẫy tay (PSDragon.Waver) nhảy lên từ dưới có nảy, bong bóng kem gõ
    // từng chữ, ba chấm trang + viên "TAP TO CONTINUE" nhấp nháy. Chạm: đang gõ thì hiện trọn câu, gõ xong
    // thì sang câu. Câu cuối chạm -> rồng bay vòng về chỗ trên nóc bàn (hoà vào NPC ló đầu) rồi tutorial bắt
    // đầu. Back: bỏ qua phần chào, vào tutorial ngay. Cờ PSProfile 'welcomed' ghi lúc xong / bỏ qua — tắt
    // app giữa chừng thì lần sau chào lại. Mọi node nằm trong một gốc ở PS2_Z_TUT, gỡ một lần là sạch.
    _welStart: function () {
        if (this._leaving || this._wel || this._tut) return;
        if (PSProfile.welcomed() || PSProfile.tutorialDone()) { this._tutStart(); return; }
        var W = this._W, H = this._H, L = this._L, B = this._B, self = this, i;
        PocketSortSoundEngine.playWelcome();      // nhạc chào (rồng con "chíp" khi đáp xuống: playHello)

        var root = new cc.Node();
        this.addChild(root, PS2_Z_TUT);
        var dim = new cc.LayerColor(cc.color(40, 14, 40, 0), W, this._H0 || H);
        root.addChild(dim, 0);
        dim.runAction(cc.fadeTo(0.25, PS2_WEL_DIM));

        // Bố cục (mockup): rồng cao 0,295 màn nhưng không cao quá nửa bàn; bong bóng ngồi ngay trên đỉnh
        // sừng, không được trồi khỏi mép trên khung bàn. Mockup có khe 70 đv giữa bàn và nút DROP cho viên
        // TAP; bàn thật chỉ chừa ~25 đv, nên cả cụm nhích lên: viên TAP vắt ngang mép dưới khung (trên DROP),
        // ba chấm ngay trên nó, chân rồng trên ba chấm.
        var cx = Math.round(W / 2);
        var fy = L.boardY + 40;
        var k = PS2_WEL_K, bw = Math.min(PS2_WEL_BW, W - 36), bh = PS2_WEL_BH;
        var bodyOff = (PS2_TIP_TAIL_H - 1 - (PS2_TIP_BODY_H - PS2_TIP_SEAM)) * k;   // đáy thân bóng so với mũi đuôi
        var dh = Math.min(Math.round(H * PS2_WEL_DH), Math.round(L.boardH * 0.52));
        var room = (L.boardY + L.boardH - 8) - (fy + 3 + bodyOff + bh);
        if (dh > room) dh = Math.max(150, room);
        var tipY = fy + dh + 3;

        // Quầng vàng sau lưng rồng + ba sao lấp lánh quanh (mockup: rồng phát sáng nhẹ, sao hai bên).
        var glow = PSAssets.make('fx_glow', Math.round(dh * 1.25));
        var glS = glow.getScale();
        if (glow.setBlendFunc) glow.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        glow.setColor(cc.color(255, 200, 110));
        glow.setPosition(cx, fy + Math.round(dh * 0.48));
        glow.setOpacity(0);
        root.addChild(glow, 1);
        glow.runAction(cc.sequence(cc.delayTime(0.30), cc.fadeTo(0.25, 150), cc.callFunc(function () {
            glow.runAction(cc.repeatForever(cc.sequence(
                cc.spawn(cc.fadeTo(0.9, 110), cc.scaleTo(0.9, glS * 0.94)),
                cc.spawn(cc.fadeTo(0.9, 160), cc.scaleTo(0.9, glS)))));
        })));
        var stars = [];
        var spos = [[-0.40, 0.80, 0.11], [0.43, 0.52, 0.09], [-0.45, 0.42, 0.07]];
        for (i = 0; i < spos.length; i++) {
            var st = PSAssets.make('sparkle_star', Math.round(dh * spos[i][2]));
            var stS = st.getScale();
            st.setPosition(cx + Math.round(dh * spos[i][0]), fy + Math.round(dh * spos[i][1]));
            st.setScale(0);
            root.addChild(st, 3);
            st.runAction(cc.sequence(cc.delayTime(0.55 + i * 0.35), cc.callFunc((function (sp, s0) {
                return function () {
                    sp.runAction(cc.repeatForever(cc.sequence(
                        cc.spawn(cc.scaleTo(0.35, s0).easing(cc.easeSineOut()), cc.rotateBy(0.35, 45)),
                        cc.spawn(cc.scaleTo(0.35, s0 * 0.25).easing(cc.easeSineIn()), cc.rotateBy(0.35, 45)),
                        cc.delayTime(0.5))));
                };
            })(st, stS))));
            stars.push(st);
        }

        // Rồng: nhảy lên từ dưới mép khung, chạm đất thì nhún + "chíp chíp", rồi bong bóng bật ra.
        var dg = PSDragon.Waver(dh);
        dg.node.setPosition(cx, fy - Math.round(dh * 0.55));
        dg.node.setOpacity(0);
        root.addChild(dg.node, 2);

        // Bong bóng: gốc node = MŨI ĐUÔI (bật lên từ mũi). Thân là 9-slice co PS2_WEL_K, đuôi đè hàng
        // PS2_TIP_SEAM của thân như bong bóng gợi ý booster (_tip) — liền một khối.
        var bub = new cc.Node();
        bub.setCascadeOpacityEnabled(true);
        bub.setPosition(cx, tipY);
        bub.setScale(0);
        root.addChild(bub, 4);
        var bbody = PSAssets.nine('tip_body', bw, bh, [PS2_TIP_CAP, 64, PS2_TIP_CAP, 64], k);
        bbody.setPosition(0, Math.round(bodyOff + bh / 2));
        bub.addChild(bbody, 0);
        var btail = PSAssets.make('tip_tail', 0);
        btail.setScale(k);
        btail.setAnchorPoint(cc.p(0.5, 1));
        btail.setPosition(0, PS2_TIP_TAIL_H * k);
        bub.addChild(btail, 1);
        var lines = [];
        for (i = 0; i < 3; i++) {
            var tl = ps2Text('', 40, cc.color(74, 34, 16), false);
            tl.setAnchorPoint(cc.p(0, 0.5));
            bub.addChild(tl, 2);
            lines.push(tl);
        }

        // Ba chấm trang ngay dưới mép khung + viên "TAP TO CONTINUE" giữa bàn và nút DROP.
        var dots = new cc.Node();
        dots.setCascadeOpacityEnabled(true);
        dots.setOpacity(0);
        root.addChild(dots, 3);
        var dsp = [];
        for (i = 0; i < PS2_WEL_SAY.length; i++) {
            var dt = PSAssets.make('dot_off', 13);
            dt.setPosition(cx + (i - (PS2_WEL_SAY.length - 1) / 2) * 23, L.boardY + 25);
            dots.addChild(dt);
            dsp.push(dt);
        }
        var dropTop = B.drop.y + B.drop.h;
        var pill = new cc.Node();
        pill.setCascadeOpacityEnabled(true);
        pill.setPosition(cx, Math.max(L.boardY + 1, dropTop + 22));
        pill.setOpacity(0);
        root.addChild(pill, 3);
        var pbg = PSAssets.button9('tap_pill', 200, 36, 47);
        pill.addChild(pbg, 0);
        var ptx = ps2Text('TAP TO CONTINUE', 17, cc.color(92, 44, 20), false);
        ptx.setPosition(8, 1);
        pill.addChild(ptx, 1);
        var hand = PSAssets.make('hand', 40);
        hand.setScaleX(-hand.getScaleX());          // ảnh chỉ lên-trái; lật thành chỉ lên-phải vào viên
        hand.setPosition(-96, -8);
        pill.addChild(hand, 2);

        this._wel = { root: root, dim: dim, glow: glow, stars: stars, dg: dg, bub: bub, lines: lines,
                      dots: dots, dsp: dsp, pill: pill, hand: hand, bw: bw, bh: bh, bodyOff: bodyOff,
                      step: -1, n: 0, total: 0, ready: false, out: false, dh: dh };
        if (this._npc) this._npc.hide();             // hai con rồng cùng lúc là thừa

        dg.node.runAction(cc.sequence(
            cc.delayTime(0.12),
            cc.spawn(cc.fadeIn(0.12),
                     cc.moveTo(0.30, cc.p(cx, fy + Math.round(dh * 0.10))).easing(cc.easeSineOut())),
            cc.moveTo(0.13, cc.p(cx, fy)).easing(cc.easeSineIn()),
            cc.callFunc(function () {
                if (self._leaving || !self._wel || self._wel.out) return;
                dg.squash();
                PocketSortSoundEngine.playHello();
                self._buzz(0.03);
                bub.runAction(cc.scaleTo(0.20, 1.0).easing(cc.easeBackOut()));
                dots.runAction(cc.fadeIn(0.2));
                self._wel.ready = true;
                self._welSay(0);
            })));
    },

    /** Câu thoại thứ `step`: đo trọn từng dòng để chữ gõ ra KHÔNG xô lệch (neo trái, căn giữa theo dòng đủ). */
    _welSay: function (step) {
        var w = this._wel, self = this, i;
        if (!w) return;
        var sy = PS2_WEL_SAY[step];
        w.step = step;
        w.n = 0;
        w.total = 0;
        w.full = sy.l;
        var lh = Math.round(sy.fs * 1.12), lim = w.bw - 40;
        var midY = Math.round(w.bodyOff + w.bh / 2) + 2;
        for (i = 0; i < w.lines.length; i++) {
            var t = w.lines[i];
            if (i >= sy.l.length) { t.setString(''); t.setVisible(false); continue; }
            t.setVisible(true);
            t.setFontSize(sy.fs);
            t.setScale(1);
            t.setString(sy.l[i]);
            var tw = t.getContentSize().width, s = tw > lim ? lim / tw : 1;
            t.setScale(s);
            t.setPosition(-Math.round(tw * s / 2), midY + Math.round(((sy.l.length - 1) / 2 - i) * lh));
            t.setString('');
            w.total += sy.l[i].length;
        }
        for (i = 0; i < w.dsp.length; i++) PSAssets.swap(w.dsp[i], i === step ? 'dot_on' : 'dot_off', i === step ? 15 : 13);
        w.pill.stopAllActions();
        w.pill.runAction(cc.fadeTo(0.10, 0));
        w.hand.stopAllActions();
        w.bub.stopActionByTag(31);
        w.t0 = Date.now();
        var a = cc.repeatForever(cc.sequence(cc.delayTime(PS2_WEL_TYPE), cc.callFunc(function () { self._welType(false); })));
        a.setTag(31);
        w.bub.runAction(a);
    },

    /**
     * Gõ thêm ký tự (all = hiện trọn câu). Gõ xong: dừng nhịp, hiện viên TAP nhấp nháy.
     * Số ký tự tính theo GIỜ THẬT từ lúc bắt đầu câu (w.t0): RepeatForever chỉ chạy nhịp 0,028 s tối đa
     * một lần mỗi khung, máy chậm 15 khung/s sẽ gõ chậm gấp 2-3 lần (đo BlueStacks khi quay màn 04/11).
     */
    _welType: function (all) {
        var w = this._wel, i;
        if (!w || w.out) return;
        if (all) w.n = w.total;
        else w.n = Math.min(w.total, Math.max(w.n + 1, Math.floor((Date.now() - (w.t0 || 0)) / (PS2_WEL_TYPE * 1000))));
        var left = w.n, ch = '';
        for (i = 0; i < w.full.length; i++) {
            var s = w.full[i], m = Math.max(0, Math.min(s.length, left));
            w.lines[i].setString(s.substring(0, m));
            if (m > 0 && m <= s.length && left <= s.length) ch = s.charAt(m - 1);
            left -= s.length;
        }
        if (!all && ch !== ' ' && (w.n % 2) === 1) PocketSortSoundEngine.playBlip();
        if (w.n < w.total) return;
        w.bub.stopActionByTag(31);
        w.pill.stopAllActions();
        w.pill.setOpacity(0);
        w.pill.runAction(cc.sequence(cc.fadeTo(0.15, 255), cc.callFunc(function () {
            w.pill.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 130), cc.fadeTo(0.45, 255))));
        })));
        w.hand.stopAllActions();
        w.hand.setPosition(-96, -8);
        w.hand.runAction(cc.repeatForever(cc.sequence(
            cc.moveTo(0.28, cc.p(-92, -4)).easing(cc.easeSineInOut()),
            cc.moveTo(0.28, cc.p(-96, -8)).easing(cc.easeSineInOut()))));
    },

    _welTap: function () {
        var w = this._wel;
        if (!w || w.out || !w.ready) return;
        if (w.n < w.total) { this._welType(true); return; }
        if (w.step < PS2_WEL_SAY.length - 1) {
            PocketSortSoundEngine.playTap();
            w.dg.hop(Math.round(w.dh * 0.05));
            w.bub.stopActionByTag(32);
            w.bub.setScale(1);
            var a = cc.sequence(cc.scaleTo(0.06, 1.04, 0.94), cc.scaleTo(0.14, 1.0).easing(cc.easeBackOut()));
            a.setTag(32);
            w.bub.runAction(a);
            this._welSay(w.step + 1);
            return;
        }
        this._welEnd(false);
    },

    /**
     * Hết lời chào. skip (phím Back): gỡ ngay, vào tutorial. Bình thường: bóng thu lại, nền sáng dần, rồng
     * bay vòng (trái-lên -> qua đỉnh -> nóc bàn), nhỏ dần và hoà vào NPC ló đầu, để lại vệt sao; tới nơi
     * NPC bật ra cười, nghỉ một nhịp rồi tutorial bắt đầu. Chuyến bay ghép ba chặng moveTo (không bezierTo:
     * JSB nuốt bezier — xem _goalFly).
     */
    _welEnd: function (skip) {
        var w = this._wel, self = this, i;
        if (!w || w.out) return;
        w.out = true;
        PSProfile.markWelcomed();
        var npc = this._npc;
        if (skip || !npc) {
            w.root.removeFromParent();
            this._wel = null;
            if (npc) npc.show();
            this._tutStart();
            return;
        }
        w.bub.stopAllActions();
        w.bub.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.14, 0.3), cc.fadeOut(0.14)), cc.hide()));
        w.pill.stopAllActions();
        w.pill.runAction(cc.fadeOut(0.12));
        w.hand.stopAllActions();
        w.dots.runAction(cc.fadeOut(0.15));
        w.glow.stopAllActions();
        w.glow.runAction(cc.fadeOut(0.20));
        for (i = 0; i < w.stars.length; i++) { w.stars[i].stopAllActions(); w.stars[i].runAction(cc.scaleTo(0.15, 0)); }
        w.dim.runAction(cc.sequence(cc.delayTime(0.20), cc.fadeTo(0.40, 0)));
        PocketSortSoundEngine.playWhoosh();

        var L = this._L, W = this._W, dh = w.dh;
        var d = w.dg.node, p0 = d.getPosition();
        var nw = Math.round(L.boardW * PS2_NPC_W);
        var to = cc.p(npc._x, npc._y + Math.round(nw * 0.10));
        var p1 = cc.p(Math.round(W * 0.20), Math.round(p0.y + dh * 0.70));
        var p2 = cc.p(Math.round((W * 0.20 + to.x) / 2), Math.round(Math.max(to.y, p1.y) + dh * 0.30));
        d.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.20, p1).easing(cc.easeSineOut()), cc.rotateTo(0.20, -14), cc.scaleTo(0.20, 0.85)),
            cc.spawn(cc.moveTo(0.20, p2), cc.rotateTo(0.20, 10), cc.scaleTo(0.20, 0.62)),
            cc.spawn(cc.moveTo(0.18, to).easing(cc.easeSineIn()), cc.rotateTo(0.18, 0), cc.scaleTo(0.18, 0.34),
                     cc.sequence(cc.delayTime(0.08), cc.fadeOut(0.10))),
            cc.callFunc(function () {
                if (self._leaving) return;
                if (self._npc) { self._npc.show(); self._npc.react('happy'); }
                PocketSortSoundEngine.playCoin();
            })));
        // Vệt sao theo đường bay: 11 ngôi, mỗi 0,05 s một, tự gỡ.
        var trail = function () {
            var sp = PSAssets.make('sparkle_star', Math.round(dh * (0.06 + Math.random() * 0.04)));
            var s0 = sp.getScale();
            var q = d.getPosition();
            sp.setPosition(q.x + (Math.random() - 0.5) * dh * 0.25, q.y + dh * (0.25 + Math.random() * 0.25));
            if (sp.setBlendFunc) sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            w.root.addChild(sp, 1);
            sp.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.40, s0 * 0.2), cc.rotateBy(0.40, 90), cc.fadeOut(0.40)),
                                     cc.removeSelf()));
        };
        w.root.runAction(cc.repeat(cc.sequence(cc.delayTime(0.05), cc.callFunc(trail)), 11));
        w.root.runAction(cc.sequence(cc.delayTime(1.15), cc.callFunc(function () {
            if (self._leaving) return;
            self._wel = null;
            w.root.removeFromParent();
            self._tutStart();
        })));
    },

    _tutStart: function () {
        if (this._leaving || this._tut || PSProfile.tutorialDone()) return;

        // Cặp ô do ps2TutorialSeed nhồi sẵn (xem _loadRun) được ưu tiên, nhưng vẫn phải
        // qua psCanMove: nếu vì lý do gì đó ván được nạp lại từ blob cũ mà cờ tutorial
        // chưa tắt thì hai ô ấy có thể đã khác, dạy bừa là treo người chơi.
        var pick = null;
        if (this._tutSeed) {
            var s = this._tutSeed;
            if (psCanMove(this._st, s.from, s.to)) pick = { from: s.from, to: s.to };
            this._tutSeed = null;
        }
        if (!pick) pick = this._tutPick();
        // Bàn mở màn không có nước đi mẫu thì thôi, đánh dấu đã học luôn: thà bỏ tutorial
        // còn hơn treo người chơi trước một khung vàng chạm vào không ăn.
        if (!pick) { PSProfile.markTutorial(); return; }

        var L = this._L;
        this._tut = {
            step: -1, from: pick.from, to: pick.to,
            toLen: this._st.slots[pick.to].length,
            fromLen: this._st.slots[pick.from].length,
            drops: this._st.drops
        };

        var root = new cc.Node();
        this.addChild(root, PS2_Z_TUT);
        this._tut.root = root;

        // ══ RESKIN: KHUNG SÁNG LÀ ẢNH, KHÔNG CÒN NÉT DRAWNODE (mockup b02) ═══════════════
        // Khung ô nguồn/đích vẫn phải nằm DƯỚI coin (lý do ở chú thích cũ: root ngồi ở
        // PS2_Z_TUT đè lên mọi thứ trong _world, đóng khung ô là gạch ngang mặt coin), nên
        // khung ô sống trong _world ở PS2_Z_OVL + 1. Khung nút DROP / thẻ mục tiêu (hai thứ
        // ngoài _world) nằm trong root. _tutShow dựng lại khung mỗi bước, tối đa 4 lần.
        this._tut.glow = null;

        // Bong bóng: viên thuốc kem 'tut_bubble' đè ngang hàng ô KHÔNG có mục tiêu, huy hiệu
        // tròn rồng con viền vàng đè lên đầu trái — đúng mockup b02. Toạ độ đo trên mockup
        // (bàn 444 điểm): tâm huy hiệu 0,128 bàn, tâm bóng 0,559 bàn, bóng 0,685 bàn x 68.
        // Bề rộng cố định theo bàn, KHÔNG theo chữ (đo chữ rồi dựng khung quanh nó là đúng
        // kiểu lỗi "border đè vào text" đã bắt được ở Brick Quest).
        // 04/11 đo lại mockup b02 trên khung mới (bàn 431): huy hiệu Ø130 tâm (85, 633), bóng
        // cao 68,5 (ảnh 78 vì ảnh có lề trong suốt), đầu phải x 426, chữ cỡ 38 tâm x 282,5.
        var s = L.boardW / 431;
        var bw = Math.round(L.boardW * 0.685), bh = Math.round(78 * s);
        var bub = new cc.Node();
        bub.setPosition(L.boardX + L.boardW * 0.559, 0);
        root.addChild(bub, 1);
        this._tut.bub = bub;

        var bd = PSAssets.button9('tut_bubble', bw, bh, 80);
        bub.addChild(bd, 0);

        // Chữ nằm giữa phần bóng KHÔNG bị huy hiệu che (từ mép phải huy hiệu tới đầu phải
        // bóng), nâu đậm như mockup.
        var badgeX = -L.boardW * 0.443, badgeD = Math.round(132 * s);
        var txL = badgeX + badgeD / 2 + 6 * s, txR = bw / 2 - 16 * s;
        this._tut.txt = ps2Text('', Math.round(38 * s), cc.color(74, 34, 20), false);
        this._tut.txt.setPosition((txL + txR) / 2, 1);
        bub.addChild(this._tut.txt, 1);
        // Bề rộng lòng chữ để _tutType bóp câu dài lại cho vừa, không tràn ra sau huy hiệu.
        this._tut.bubW = Math.round(txR - txL);

        // Huy hiệu rồng con: NPC phải luôn động — thở nhẹ + lắc lư, mỗi bước nhún một cái.
        var badge = PSAssets.make('npc_badge', badgeD);
        badge.setPosition(badgeX, 0);
        bub.addChild(badge, 2);
        var bs = badge.getScale();
        badge.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(1.2, bs * 1.035, bs * 1.035).easing(cc.easeSineInOut()),
            cc.scaleTo(1.2, bs, bs).easing(cc.easeSineInOut()))));
        this._tut.badge = badge;
        this._tut.badgeY = 0;

        // Rồng trên nóc bàn "chui vào" huy hiệu suốt tutorial (mockup b02 không có nó), xong
        // thì hiện lại — hai con rồng cùng lúc là thừa, mà con trên nóc che mất đầu bóng.
        if (this._npc) this._npc.hide();

        // Bàn tay găng trắng ~110 đv (mockup b02, kể cả ba vạch chạm) = 1,75 bề ngang ô. Đầu
        // ngón nằm ở (38, 37) px của ảnh 144 x 140, tức neo (0,27, 0,74) — neo giữa thì cả bàn
        // tay đè lên ô còn đầu ngón chỉ ra ngoài.
        this._tut.finger = PSAssets.makeFinger(Math.round(L.cellW * 1.75));
        // Nhịp ấn co / giãn quanh CỠ NÀY (bản trước scaleTo(1) tuyệt đối -> tay phình về cỡ ảnh
        // gốc 144 đv ngay khung đầu).
        this._tut.fingerS = this._tut.finger.getScale();
        this._tut.finger.setAnchorPoint(cc.p(0.27, 0.74));
        root.addChild(this._tut.finger, 2);

        this._tutShow(0);
    },

    /** Bước hiện tại: đặt khung vàng + ngón tay + lời thoại. */
    /** Bước hiện tại: đặt khung vàng + ngón tay + lời thoại. */
    _tutShow: function (step) {
        var T = this._tut, L = this._L;
        if (!T) return;
        T.step = step;

        var box, word, low = false, row;
        if (step === 0)      { box = this._tutCell(T.from); word = 'Tap to TAKE';  low = true; }
        else if (step === 1) { box = this._tutCell(T.to);   word = 'Tap to PLACE'; low = true; }
        else if (step === 2) { box = this._B.drop;          word = 'Tap DROP'; }
        // Bước 3: chỉ lên thẻ mục tiêu. Ba bước đầu chỉ dạy THAO TÁC (nhấc, đặt, thả) mà
        // không hề nói chơi để làm gì; người mới xong tutorial vẫn ngơ ngác không biết
        // thắng bằng cách nào. Bước này chỉ đọc, không phải chạm, nên nó tự chạy tiếp sau
        // ít giây (xem cái hẹn giờ ở cuối hàm).
        else {
            // Khung phải ôm ĐÚNG dãy thẻ, không phải ôm this._B.goal: hộp ấy chạy hết bề
            // ngang màn (xem _layoutBoxes — nó là chỗ dành cho tối đa PS2_GOAL_CARDS thẻ),
            // nên màn một thẻ thì viền thành một gạch dài ôm phần lớn khoảng trống và ngón
            // tay chỉ vào không khí. Dựng lại hộp y như cách _refreshGoal xếp thẻ.
            var G = this._goalGeo;
            var gn = Math.max(1, Math.min(PS2_GOAL_CARDS,
                     (this._st.goals && this._st.goals.length) || 1));
            box = { x: this._B.goal.x + 2,
                    y: G.cy - G.cardH / 2,
                    w: gn * G.cardW + (gn - 1) * G.gap,
                    h: G.cardH };
            word = 'Reach this GOAL';
        }
        T.box = box;

        // Khung sáng vàng = ảnh 'slot_glow' (cùng ảnh với ô đang chọn), cộng sáng, phập
        // phồng. Ô bàn: kéo thẳng 1,28 x 1,12 ô như _selGlow, sống trong _world DƯỚI coin.
        // Nút DROP / dãy thẻ mục tiêu: 9-slice ôm hộp + lề 9 điểm, trong root.
        if (T.glow) { T.glow.removeFromParent(); T.glow = null; }
        var gl;
        if (low) {
            var gc = psSlotPos2(L, step === 0 ? T.from : T.to);
            gl = PSAssets.makeStretch('slot_glow', L.cellW * 1.28, L.cellH * 1.12);
            gl.setPosition(gc.x, gc.y);
            this._world.addChild(gl, PS2_Z_OVL + 1);
        } else {
            gl = PSAssets.nine('slot_glow', box.w + 18, box.h + 18, [52, 52, 52, 52]);
            gl.setPosition(box.x + box.w / 2, box.y + box.h / 2);
            T.root.addChild(gl, 0);
        }
        gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        gl.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.5, 150).easing(cc.easeSineInOut()),
            cc.fadeTo(0.5, 255).easing(cc.easeSineInOut()))));
        T.glow = gl;

        // Huy hiệu rồng nhún một cái mỗi bước, như đang nói câu mới.
        T.badge.stopActionByTag(79);
        T.badge.setPositionY(T.badgeY);
        var hopA = cc.sequence(cc.moveBy(0.12, 0, 7).easing(cc.easeSineOut()),
                               cc.moveBy(0.14, 0, -7).easing(cc.easeSineIn()));
        hopA.setTag(79);
        T.badge.runAction(hopA);

        // Bong bóng luôn nằm ở HÀNG KHÔNG chứa mục tiêu, nếu không nó che đúng thứ đang
        // bảo người ta nhìn.
        // Hàng 0 giờ là hàng DƯỚI CÙNG, mà ván mở màn chỉ mở mấy ô ở hai hàng dưới — nên
        // đẩy bong bóng lên hàng TRÊN (chỗ còn khoá, chắc chắn không có gì để nhìn) thay
        // vì chỉ "tránh sang hàng khác" như trước, kẻo nó đậu đúng lên ô đích.
        // 04/11: bong bóng LUÔN nằm ở hàng TRÊN (mockup b02: tâm 0,822 chiều cao bàn — hàng ô
        // còn khoá lúc tutorial) — kể cả bước 3 (chỉ thẻ mục tiêu ở HUD trên bàn): bản trước
        // đẩy nó xuống hàng đáy là che mất số in trên coin. Chỉ khi đích nằm ở hàng trên mới
        // xuống hàng đáy.
        if (step === 2 || step === 3) row = -1;
        else row = Math.floor((step === 0 ? T.from : T.to) / PS_COLS);
        if (row >= PS_ROWS - 1) T.bub.setPositionY(psSlotPos2(L, 0).y);
        else T.bub.setPositionY(Math.round(L.boardY + L.boardH * 0.822));
        this._tutType(word);

        // Ô bàn (bước 0, 1): đầu ngón giữa ô như cũ. Nút DROP / thẻ mục tiêu (anh 04/11: "tutorial
        // gợi ý target chỉ vào giữa làm che mất target, nên chỉ ở góc thôi"): đầu ngón chạm GÓC
        // DƯỚI-PHẢI, bàn tay (nằm dưới-phải đầu ngón, neo 0,27 / 0,74) ra NGOÀI hộp — không che
        // đồng + số mục tiêu, không che chữ DROP. Điểm chạm là mép thấy được ở góc, đo trên ảnh:
        // goal_card 150 x 167 bo góc ~20 -> (0,947 ; 0,048); DROP là viên thuốc 460 x 182 bán kính
        // 91 -> điểm 45 độ trên đầu tròn phải (0,941 ; 0,148).
        var fx, fy;
        if (low) { fx = box.x + box.w * 0.5; fy = box.y + box.h * 0.43; }
        else if (step === 2) { fx = box.x + box.w * 0.941; fy = box.y + box.h * 0.148; }
        else {
            var cw = this._goalGeo.cardW, ch = this._goalGeo.cardH;
            fx = box.x + box.w - cw * 0.053; fy = box.y + ch * 0.048;
        }
        var fs = T.fingerS || 1;
        T.finger.stopAllActions();
        T.finger.setPosition(fx, fy);
        T.finger.setScale(fs);
        T.finger.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.30, fs * 0.88), cc.delayTime(0.06), cc.scaleTo(0.34, fs),
            cc.delayTime(0.30))));

        T.bub.setScale(0.6);
        T.bub.runAction(cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut()));

        // Bước 3 không có gì để chạm nên phải TỰ đóng, nếu không người chơi ngồi nhìn cái
        // khung vàng mãi. Hẹn giờ treo trên T.root chứ không trên T.bub: bong bóng còn bị
        // _tutDone gỡ đi giữa chừng, mà action chết theo node thì cái hẹn không bao giờ nổ.
        // 3,0 s là đủ đọc hết câu sáu chữ kể cả phần gõ từng ký tự ở đầu.
        if (step === 3) {
            var self = this;
            T.root.runAction(cc.sequence(cc.delayTime(3.0), cc.callFunc(function () {
                if (self._tut === T) self._tutDone();
            })));
        }
    },

    /**
     * #187 — chữ hiện ra từng ký tự cho ra dáng có người đang nói.
     *
     * KHÔNG dùng một action cho mỗi ký tự rồi cc.spawn: cách ấy đẻ ra hàng chục node
     * action sống song song. Ở đây là MỘT cc.sequence gồm các cặp delay + callFunc, con
     * trỏ chạy tuần tự, dừng lại chỉ cần stopAllActions. 0,032 s/ký tự ≈ 31 ký tự/giây —
     * nhanh hơn tốc độ đọc nên không ai phải chờ chữ.
     */
    _tutType: function (word) {
        var txt = this._tut && this._tut.txt;
        if (!txt) return;
        txt.stopAllActions();

        // Bóp chữ vừa lòng bong bóng TRƯỚC khi gõ, và đo trên câu ĐẦY ĐỦ chứ không đo
        // từng ký tự một: đo dần thì chữ tự nhỏ lại giữa lúc đang gõ, nhìn như bị lỗi.
        // Đây là cái chốt chặn chung — sau này đổi câu dài mấy cũng không tràn nữa.
        txt.setScale(1);
        txt.setString(word);
        var wpx = txt.getContentSize().width, lim = this._tut.bubW || 0;
        txt.setScale((lim > 0 && wpx > lim) ? (lim / wpx) : 1);

        txt.setString('');
        var acts = [], i;
        for (i = 1; i <= word.length; i++) {
            acts.push(cc.delayTime(0.032));
            acts.push(cc.callFunc((function (n) {
                return function () { txt.setString(word.substring(0, n)); };
            })(i)));
        }
        if (acts.length) txt.runAction(cc.sequence(acts));
    },

    /** Hình chữ nhật của một ô, theo hệ toạ độ màn (lớp tutorial nằm ngoài _world). */
    _tutCell: function (i) {
        var L = this._L, p = psSlotPos2(L, i);
        return { x: p.x - L.cellW / 2, y: p.y - L.cellH / 2, w: L.cellW, h: L.cellH };
    },

    /**
     * Chạm có được phép không. Chạm sai KHÔNG im lặng: ngón tay giật một cái để nói
     * "chỗ này cơ" — im lặng thì người chơi tưởng máy đơ rồi thoát game.
     */
    _tutAllows: function (p) {
        var T = this._tut;
        if (!T || !T.box) return true;
        var b = T.box;
        if (p.x >= b.x - 6 && p.x <= b.x + b.w + 6 &&
            p.y >= b.y - 6 && p.y <= b.y + b.h + 6) return true;

        PocketSortSoundEngine.playDeny();
        T.finger.stopAllActions();
        T.finger.setScale(1);
        T.finger.runAction(cc.sequence(
            cc.scaleTo(0.07, 1.22), cc.scaleTo(0.09, 1.0),
            cc.callFunc(function () {
                T.finger.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(0.30, 0.88), cc.delayTime(0.06), cc.scaleTo(0.34, 1.0),
                    cc.delayTime(0.30))));
            })));
        return false;
    },

    /**
     * Gọi từ _drawSel (đổi ô đang chọn) và _endTurn (xong một nước). Tự SOI TRẠNG THÁI
     * chứ không đếm bước mù: hai chỗ gọi có thể cùng bắn trong một cú chạm, đếm mù là
     * nhảy cóc mất một bước.
     */
    _tutAdvance: function () {
        var T = this._tut;
        if (!T) return;
        if (T.step === 0 && this._sel === T.from) { this._tutShow(1); return; }
        // Soi CẢ ô nguồn: nếu nước rót vừa làm ô đích đầy 10 viên thì nó gộp ngay, ô đích
        // co từ 10 xuống còn 1 viên bậc trên — chỉ nhìn `length > toLen` là bước 1 không
        // bao giờ qua và tutorial treo cứng (gặp thật trên máy, ván mở màn của người mới).
        // Ô nguồn thì luôn vơi đi sau một nước hợp lệ, kể cả có gộp hay không.
        if (T.step === 1 && (this._st.slots[T.to].length > T.toLen ||
                             this._st.slots[T.from].length < T.fromLen)) {
            this._tutShow(2); return;
        }
        // Thả xong thì chưa hết: còn một bước nữa chỉ lên thẻ mục tiêu để nói cho người
        // chơi biết rốt cuộc phải làm gì mới thắng (#189).
        if (T.step === 2 && this._st.drops > T.drops) { this._tutShow(3); }
    },

    _tutDone: function () {
        var T = this._tut;
        if (!T) return;
        this._tut = null;
        PSProfile.markTutorial();
        PocketSortSoundEngine.playNewTier();
        T.finger.stopAllActions();
        T.finger.runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        // Khung ô sống trong _world nên KHÔNG chết theo T.root — phải tự gỡ, không thì cái
        // khung vàng cuối cùng nằm lại trên bàn suốt ván.
        if (T.glow) { T.glow.removeFromParent(); T.glow = null; }
        T.txt.stopAllActions();
        T.txt.setScale(1);
        T.txt.setString('Nice!');
        // Rồng nhảy ra khỏi huy hiệu, về lại nóc bàn — đúng lúc bong bóng thu lại.
        var self = this;
        T.root.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () {
            if (self._npc && !self._leaving) { self._npc.show(); self._npc.react('happy'); }
        })));
        T.bub.runAction(cc.sequence(cc.delayTime(0.9),
                                    cc.scaleTo(0.18, 0.4), cc.removeSelf()));
        // Banner về GIỮA tutorial thì _applyBannerH chỉ treo cờ (_tut đang bật), còn _endTurn
        // của cú DROP chạy lúc bước 3 vẫn đang mở — không ai nuốt cờ, banner đè hàng booster
        // tới tận nước đi kế tiếp (soát máy 04/11). Lớp tutorial gỡ xong là chỗ an toàn để
        // dựng lại; đang bận / đang mở bảng thì _applyBannerH tự hoãn tiếp như mọi khi.
        T.root.runAction(cc.sequence(cc.delayTime(1.3), cc.callFunc(function () {
            if (self._bannerDirty && !self._leaving) self._applyBannerH();
        }), cc.removeSelf()));
    },

    _tutStop: function () {
        if (!this._tut) return;
        this._tut.root.removeFromParent();
        if (this._tut.glow) this._tut.glow.removeFromParent();   // cùng lý do đã ghi ở _tutDone
        this._tut = null;
        if (this._npc) this._npc.show();
    },

    // ─── Bảng nổi (cài đặt / cửa hàng) ───────────────────────────────────────
    //
    // Một khuôn duy nhất cho mọi bảng, và mọi vùng chạm là hình chữ nhật KHAI SẴN
    // trong P.boxes chứ không phải ccui.Button. Lý do: cả màn chơi này chỉ có đúng một
    // touch listener; trộn thêm ccui.Button là hai hệ chạm chạy song song, mà trên JSB
    // thứ tự nuốt sự kiện giữa hai hệ đó không ổn định — bấm một nút ăn hai lần là bug
    // rất khó lần ra.

    /**
     * Mở bảng theo mockup (b05 / b06 / b08 / LEAVE). Mọi số đo của bảng là ĐV MOCKUP (màn
     * 500x889) tính từ TÂM VÀNH VÀNG; cả bảng dựng trong một node `box` đặt ở tâm vành và CO
     * ĐỀU theo màn (máy 4:3 thấp hơn bảng) — không co từng món như bản trước.
     *   ph     chiều cao vành;  dy  tâm vành lệch tâm màn (đv mockup)
     *   o      { pw, dx, top, bot } + tuỳ chọn khung của PSDragon.panel (băng, chữ, đầu rồng, X)
     *          top / bot = phần nhô trên / dưới vành (băng, đầu rồng, rồng ló) để tính co.
     *   build(box, P, pw, ph) — thêm nút bằng this._popBtn(P, ...).
     */
    _panelOpen: function (title, ph, build, dy, o) {
        this._clearSel();
        this._boost = null;
        // Tắt booster thì phải TẮT LUÔN cái phập phồng báo hiệu, không thì bảng đóng lại
        // là còn một ô cứ nhấp nháy mãi trong khi chẳng còn món nào đang bật.
        if (this._bTile) this._refreshBar();
        o = o || {};
        // H = cả màn (tâm khung + lớp tối); Ht = mép trên dùng được (dưới tai thỏ, iOS) để co / kẹp khung. Android: Ht == H.
        var W = this._W, H = this._H0 || this._H, Ht = this._H, self = this;
        var pw = o.pw || 410;
        var top = o.top || 70, bot = o.bot || 10;
        var k = Math.min(1, (W - 12) / (pw + 24), (Ht - 16) / (ph + top + bot));
        var cx = Math.round(W / 2 + (o.dx || 0) * k);
        var cy = Math.round(H / 2 + (dy || 0) * k);
        if (cy + (ph / 2 + top) * k > Ht - 6) cy = Math.floor(Ht - 6 - (ph / 2 + top) * k);
        if (cy - (ph / 2 + bot) * k < 6) cy = Math.ceil(6 + (ph / 2 + bot) * k);

        var node = new cc.Node();
        this.addChild(node, PS2_Z_PANEL);
        // RESKIN: màn tối màu mận + khung sơn mài đỏ viền vàng, băng tiêu đề, đầu rồng trên
        // nóc, nút X đỏ (PSDragon.panel) — đúng khối POPUP STYLE của bộ mockup b04-b08.
        // Anh 05/11: "chỉ nên action gui, ko nên zoom nền đen phía sau". Lớp tối là LayerColor
        // (DrawNode không mờ dần được), chỉ HIỆN DẦN; riêng khung (`box`) bung lên — xem cuối hàm.
        var dim = new cc.LayerColor(cc.color(40, 14, 40, 0), W, H);
        node.addChild(dim, 0);
        var box = new cc.Node();
        box.setPosition(cx, cy);
        box.setScale(k);
        node.addChild(box, 1);

        var P = { node: node, box: box, dim: dim, k: k, boxes: [],
                  body: { x: cx - pw / 2 * k, y: cy - ph / 2 * k, w: pw * k, h: ph * k } };
        /** Hộp chạm: (x, y) góc DƯỚI-TRÁI theo đv của box -> toạ độ layer. */
        P.rect = function (x, y, w, h) { return { x: cx + x * k, y: cy + y * k, w: w * k, h: h * k }; };

        var fr = PSDragon.panel(box, 0, 0, pw, ph, title, 1, o);
        var cbx = fr.closeBox;
        P.boxes.push({ b: P.rect(cbx.x, cbx.y, cbx.w, cbx.h), fn: function () { self._closePanel(); } });

        this._panel = P;
        // Bảng nào cũng có rồng con riêng (ló đầu cầm bánh răng, ôm gem, ôm đuôi lo lắng)
        // nên rồng trên nóc bàn ẩn đi, không để hai con cùng lúc (anh duyệt theo đề xuất).
        if (this._npc) this._npc.hide();
        // Bung từ tâm khung, không phóng cả node (cả màn tối zoom theo là thứ anh chê).
        dim.runAction(cc.fadeTo(0.14, 200));
        box.setScale(k * 0.7);
        box.runAction(cc.scaleTo(0.16, k).easing(cc.easeBackOut()));
        build.call(this, box, P, pw, ph);
        return P;
    },

    /**
     * Nút trong bảng: viên thuốc ảnh theo VAI TRÒ + chữ. (x, y) là TÂM nút, đv của box (tính
     * từ tâm vành). kind ∈ 'green' | 'gold' | 'cream' | 'red'; icon = tên ảnh icon hoặc false;
     * bo = tuỳ chọn chữ / icon của PSDragon.button. Vùng chạm = đúng thân nút.
     */
    _popBtn: function (P, kind, x, y, w, h, label, fn, icon, bo) {
        var t = PSDragon.button(P.box, kind, x, y, w, h, label, icon || false, 5, bo);
        P.boxes.push({ b: P.rect(x - w / 2, y - h / 2, w, h), fn: fn });
        return t;
    },

    /** Rồng con trong bảng thở nhẹ (scaleY quanh đáy ảnh = tâm, đủ cho "luôn động"). */
    _popBreath: function (sp, amp, t) {
        var s = sp.getScale(), sx = sp.getScaleX();
        sp.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(t, sx, s * (1 + amp)).easing(cc.easeSineInOut()),
            cc.scaleTo(t, sx, s).easing(cc.easeSineInOut()))));
    },

    _onPanelTap: function (p) {
        var P = this._panel, i;
        if (!P) return;
        for (i = P.boxes.length - 1; i >= 0; i--) {
            if (this._inBox(P.boxes[i].b, p)) {
                PocketSortSoundEngine.playTap();
                P.boxes[i].fn();
                return;
            }
        }
        // Chạm ra ngoài thân bảng = đóng. Chạm TRONG thân mà không trúng nút thì lờ đi,
        // không đóng: người chơi hay chạm hụt vào mép nút, đóng bảng lúc đó rất bực.
        // Bảng `modal` (hỏi hồi sinh) không bao giờ tự đóng khi chạm ra ngoài: đóng là
        // bỏ người chơi lại trước một ván đã thua mà không còn nút nào để bấm.
        if (!P.modal && !this._inBox(P.body, p)) this._closePanel();
    },

    _closePanel: function () {
        var P = this._panel;
        if (!P) return;
        // Bảng có đường đóng riêng (hỏi hồi sinh: đóng = GIVE UP) thì đi đường đó.
        if (P.onBack) { P.onBack(); return; }
        this._panel = null;
        this._npcBack();
        this._panelShut(P);
        // Bảng đóng là một chỗ an toàn nữa để nuốt cờ banner đang treo. Không đợi
        // _endTurn được: người chơi có thể mở cài đặt rồi ngồi im, không đi nước nào.
        if (this._bannerDirty) this._applyBannerH();
    },

    /** Đóng bảng của _panelOpen: khung thu lại, lớp tối mờ đi (màn tối không co theo), rồi gỡ. */
    _panelShut: function (P) {
        if (!P || !P.node) return;
        if (P.box && P.k) P.box.runAction(cc.scaleTo(0.12, P.k * 0.7).easing(cc.easeSineIn()));
        if (P.dim) P.dim.runAction(cc.fadeTo(0.12, 0));
        P.node.runAction(cc.sequence(cc.delayTime(0.12), cc.removeSelf()));
    },

    // ─── Cài đặt ─────────────────────────────────────────────────────────────

    _openSettings: function () {
        var self = this;
        // Hai dòng SOUND / VIBRATE (SOUND = cả tiếng lẫn nhạc nền; không có dòng MUSIC riêng), rồi RESTART RUN
        // và BACK TO MENU. Bố cục theo mockup b05: bảng 428 x 400 cao hơn tâm màn 8 điểm,
        // dòng kem có icon + nhãn nâu + công tắc, RESTART RUN là nút KEM (trung tính),
        // BACK TO MENU nút ĐỎ, rồng con ló đầu cầm bánh răng ở góc trên-trái bảng.
        // Số đo mockup b05 (04/11): vành 44..454,5 x 229..654 -> 410 x 425, tâm (249, 441,5).
        this._panelOpen('SETTINGS', 425, function (box, P, pw, ph) {
            var keys = ['sound', 'vibrate'];
            var icos = ['ico_sound', 'ico_vibrate'];
            var icoH = [43, 52];
            var labs = ['SOUND', 'VIBRATE'];
            var rowY = [80.5, 3.4];
            var rowW = 332, rowH = 64;

            // Rồng con ló đầu trên mép trên-trái, giơ bánh răng (bd/npc_gear Codex vẽ lại 04/11
            // theo mockup b05): hai tay tì lên thanh vàng ở chân ảnh — thanh đó đặt TRÙNG vành
            // vàng trên của khung (mép trên y 654), nên rồng nằm TRƯỚC khung, sau băng tiêu đề.
            var peek = PSAssets.make('npc_gear', 168);
            peek.setPosition(-117.5, 267.5);
            box.addChild(peek, 2);
            peek.runAction(cc.repeatForever(cc.sequence(
                cc.rotateTo(0.9, -3).easing(cc.easeSineInOut()),
                cc.rotateTo(0.9, 3).easing(cc.easeSineInOut()))));

            var mk = function (r) {
                var y = rowY[r];
                var rd = PSAssets.button9('pop_row', rowW, rowH, 50);
                rd.setPosition(0.75, y);
                box.addChild(rd, 2);

                var ico = PSAssets.makeH(icos[r], icoH[r]);
                ico.setPosition(-121.5, y);
                box.addChild(ico, 3);

                var lb = PSDragon.text(labs[r], 28, [78, 30, 12]);
                lb.setAnchorPoint(cc.p(0, 0.5));
                lb.setPosition(-74.6, y + 1);
                box.addChild(lb, 3);

                // Công tắc: hai ảnh chồng nhau, ẩn/hiện (không vẽ lại). Chữ ON nằm bên TRÁI
                // núm (núm ở phải), OFF nằm bên PHẢI núm (núm ở trái) — đúng mockup.
                var tw = 101, th = 46;
                var pcx = 107.75;
                var pOn  = PSAssets.makeStretch('tog_on', tw, th);
                var pOff = PSAssets.makeStretch('tog_off', tw, th);
                pOn.setPosition(pcx, y);
                pOff.setPosition(pcx, y);
                box.addChild(pOn, 3);
                box.addChild(pOff, 3);
                var vt = PSDragon.text('', 25, [255, 255, 255], [40, 80, 20], 3);
                box.addChild(vt, 4);

                var paint = function () {
                    var on = PSProfile.setting(keys[r]);
                    pOn.setVisible(on);
                    pOff.setVisible(!on);
                    vt.setString(on ? 'ON' : 'OFF');
                    vt.setPosition(pcx + (on ? -16.2 : 16.2), y + 1);
                };
                paint();

                P.boxes.push({
                    b: P.rect(0.75 - rowW / 2, y - rowH / 2, rowW, rowH),
                    fn: function () {
                        PSProfile.toggleSetting(keys[r]);
                        paint();
                        // Áp NGAY: SOUND tắt / bật cả tiếng lẫn nhạc nền (tiếng: sound engine đọc thẳng
                        // PSProfile; nhạc: tắt dần / phát lại qua soundChanged); VIBRATE bật xong rung
                        // luôn một nhịp để nghe thấy công tắc có ăn thật.
                        if (keys[r] === 'sound') PocketSortSoundEngine.soundChanged();
                        if (keys[r] === 'vibrate' && PSProfile.setting('vibrate')) self._buzz();
                    }
                });
            };
            for (var r = 0; r < keys.length; r++) mk(r);

            // ĐƯỜNG VỀ MENU nằm trong bảng cài đặt (bánh răng là nút duy nhất luôn hiện).
            // Đóng bảng TRƯỚC khi mở popup thoát: hai lớp cùng nuốt chạm thì bấm YES không ăn.
            self._popBtn(P, 'cream', -0.25, -79.5, 300, 59, 'RESTART RUN', function () {
                self._closePanel();
                self._requestRestart();
            }, false, { ts: 32 });

            // App "một game" trên iOS: không có BACK TO MENU (về danh sách game) (anh 11/12)
            if (self._canLeave()) self._popBtn(P, 'red', 0.75, -149.5, 301, 59, 'BACK TO MENU', function () {
                self._closePanel();
                self._askLeave();
            }, false, { ts: 31 });
        }, -3, { pw: 410, top: 150, bot: 10,
                 ribW: 297, ribY: 164.5, ts: 40, tY: 170.2, tOw: 5,
                 crW: 125, crY: 225.5, cs: 61, clX: 163.75, clY: 200.5 });
    },

    /**
     * RESTART RUN trong bảng cài đặt — đi qua cửa quảng cáo chèn (#533).
     *
     * ══ VÌ SAO NÚT NÀY PHẢI CÓ QUẢNG CÁO ══════════════════════════════════════════
     *
     * Bấm nút này là VỨT cả ván đang chơi dở rồi dựng ván mới — đúng nghĩa "hết một
     * ván" như lúc thua, chỉ khác là người chơi tự chọn. Đường thua đã đi qua
     * CasualAds.gameOver từ lâu; riêng nút này thì gọi thẳng _restart(), nên với
     * người chơi có thói quen restart thay vì chơi tới lúc thua thì cả phiên chơi
     * không có lấy một quảng cáo chèn nào. Cùng loại bệnh với #439 (Stack),
     * #449 (Minesweeper), #375 (nút restart bên game giả lập).
     *
     * KHÔNG cài ngưỡng "ván quá ngắn thì tha" như Minesweeper. Ở đó nút restart nằm
     * ngay trên thanh HUD, chạm nhầm suốt; ở đây nút nằm trong bảng cài đặt, sau hai
     * cú chạm, và nó xoá sạch tiến độ — không ai bấm nhầm hai lần liên tiếp. Van giãn
     * cách bên Java (minAdIntervalSeconds) vẫn là lá chắn cuối.
     *
     * ══ VÌ SAO PHẢI scheduleOnce ══════════════════════════════════════════════════
     *
     * `next` của showThen là callback ĐÓNG QUẢNG CÁO. Nó đi từ Java qua
     * BaseAds.runOnGLThread -> Cocos2dxGLSurfaceView.queueEvent, mà hàng đợi đó có
     * thể được rút ra chạy TRƯỚC khi EGL surface dựng lại xong lúc app resume. Còn
     * _restart() thì dựng lại toàn bộ sprite của bàn — cấp texture trong khoảng đó
     * hoặc hỏng im lặng (hình không hiện) hoặc chết hẳn. Đây đúng là ba triệu chứng
     * đã gặp bên Stack (#532).
     *
     * scheduleOnce đẩy việc sang scheduler, mà scheduler chỉ chạy từ
     * Cocos2dxRenderer.onDrawFrame -> director.mainLoop() — tức là chắc chắn đang ở
     * giữa một khung vẽ thật, ngữ cảnh GL sống.
     */
    _requestRestart: function () {
        if (this._adWait || this._leaving) return;
        var self = this;
        this._adWait = true;
        this._busy   = true;   // khoá chạm suốt nhịp chờ quảng cáo bật lên

        ps2AdThen('pocketsort_restart', function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self.scheduleOnce(function () {
                if (self._leaving) return;
                if (self.isRunning && !self.isRunning()) return;
                self._adWait = false;
                self._restart();
            }, 0);
        });
    },

    /**
     * Dựng lại ván từ đầu. Dùng chung cho RESTART và cho lúc thua mà không hồi sinh.
     *
     * ══ VÌ SAO PHẢI VỨT this._st ═══════════════════════════════════════════════════
     *
     * Bản trước gỡ sprite rồi gọi thẳng _startRun(). Mà _startRun mở đầu bằng
     * `if (!this._st) this._loadRun();` — _st vẫn đang giữ nguyên ván cũ nên _loadRun
     * KHÔNG chạy, và _rebuildAll() dựng lại y hệt bàn vừa xoá. Bấm RESTART RUN xong màn
     * hình nhấp một cái rồi trở lại đúng thế cờ cũ: đúng cái "nút rerun ko chạy đc".
     * PSProfile.clearRun() ở bên gọi cũng vô ích vì ván mới không hề được nạp từ đó.
     *
     * Thêm _relayout: ván mới về màn 1, số hàng ô hiện ra ít hơn ván đang chơi dở, mà
     * _L thì vẫn là bố cục của số hàng cũ.
     */
    _restart: function () {
        var i;
        for (i = 0; i < this._coins.length; i++) {
            while (this._coins[i].length) this._coins[i].pop().removeFromParent();
        }
        this._over   = false;
        this._busy   = false;
        this._boost  = null;
        this._boostA = -1;
        this._sel    = -1;
        this._undo.length = 0;

        PSProfile.clearRun();
        this._st = null;
        this._loadRun();
        this._relayout(ps2VisRows(this._st), true);
        this._startRun();
    },

    // ─── Nạp gem bằng quảng cáo ──────────────────────────────────────────────
    //
    // Không có mua bằng tiền thật: app này chưa gắn IAP. Nguồn gem duy nhất ngoài gộp
    // coin là xem quảng cáo, nên bảng này chỉ có đúng một nút — thà một nút chạy được
    // còn hơn ba nút trong đó hai nút bấm vào hiện "coming soon".
    //
    // Nút giỏ hàng ở thanh đáy đã gỡ, nên bảng này không còn cửa vào cố định nữa: nó
    // bật lên ĐÚNG lúc người chơi bấm booster mà không đủ gem (xem _useBooster). Đó là
    // lúc duy nhất người ta thật sự cần gem.

    /**
     * @param need   cần bao nhiêu gem thì mới coi là xong (0 = xem một lần rồi thôi)
     * @param after  chạy sau khi ĐỦ gem và bảng đã đóng — chỗ nối lại việc đang dở
     *
     * `after` là mảnh còn thiếu của lỗi "click vào báo xem ads nhưng xem xong ko có
     * tác dụng": bản trước xem xong chỉ cộng gem rồi đóng bảng, người chơi phải tự
     * đoán ra là còn phải bấm lại món đồ lần nữa. Xem _useBooster.
     *
     * Chưa đủ gem thì KHÔNG đóng bảng: một lượt quảng cáo cho PS2_AD_GEMS gem, đóng
     * bảng sau mỗi lượt là bắt người chơi bấm lại từ đầu. Giữ bảng và ghi thẳng còn
     * thiếu bao nhiêu.
     *
     * PS2_AD_GEMS chứ không phải PS2_GEM_NEW như bản trước: PS2_GEM_NEW là hằng số của
     * hệ merge (thưởng mở bậc mới), mượn nó làm giá quảng cáo là buộc hai thứ chẳng liên
     * quan vào nhau — chỉnh cân bằng merge một cái là giá quảng cáo đổi theo mà không ai
     * ngờ tới.
     */
    _openGemAd: function (need, after) {
        var self = this;
        // RESKIN (mockup b06): bát vàng đầy gem bên trái, rồng con ôm viên gem bên phải,
        // "+50 GEMS" hồng to viền nâu, dòng nhắc nâu, một nút VÀNG có icon video "WATCH AD".
        // Số đo mockup b06 (04/11): vành 31..466,5 x 229..678 -> 435 x 449, tâm (248,75, 453,5);
        // băng tiêu đề ĐỎ (pop_title_red), icon máy quay TRẮNG trên nút WATCH AD.
        this._panelOpen('GET GEMS', 449, function (box, P, pw, ph) {
            var bowl = PSAssets.make('gem_bowl', 207);
            bowl.setPosition(-65.75, 84.5);
            box.addChild(bowl, 3);

            var hug = PSAssets.makeH('npc_hug', 191);
            hug.setPosition(97.75, 82);
            box.addChild(hug, 3);
            self._popBreath(hug, 0.03, 0.8);

            // Gem lẻ rơi xuống chân bát (đo mockup b06, đv tính từ tâm vành): hai viên bên trái, một
            // viên dưới mép phải bát. Rơi nảy một nhịp lúc bảng mở rồi nhún rất nhẹ.
            var loose = [['gem_loose_b', 40, -157, 18.5, 1, 0.10], ['gem_loose_a', 54, -125.4, 6.6, 1, 0.18],
                         ['gem_loose_b', 40, -15, 10, -1, 0.26]];
            loose.forEach(function (g) {
                var sp = PSAssets.make(g[0], g[1]);
                var s0 = sp.getScale();
                sp.setScaleX(s0 * g[4]);
                sp.setPosition(g[2], g[3] + 34);
                sp.setOpacity(0);
                box.addChild(sp, 4);
                sp.runAction(cc.sequence(cc.delayTime(g[5]),
                    cc.spawn(cc.fadeTo(0.10, 255), cc.moveTo(0.42, cc.p(g[2], g[3])).easing(cc.easeBounceOut())),
                    cc.callFunc(function () {
                        sp.runAction(cc.repeatForever(cc.sequence(
                            cc.moveBy(0.9, 0, 1.5).easing(cc.easeSineInOut()),
                            cc.moveBy(0.9, 0, -1.5).easing(cc.easeSineInOut()))));
                    })));
            });
            // Ba sao vàng bốn cánh quanh miệng bát: lấp lánh (co giãn + mờ tỏ + xoay nhẹ), lệch nhịp.
            var stars = [[-128.5, 151.5, 27, 0.0], [-157, 123.5, 25, 0.45], [5, 159, 34, 0.25]];
            stars.forEach(function (st) {
                var sp = PSAssets.makeH('sparkle_star', st[2]);
                var s0 = sp.getScale();
                sp.setPosition(st[0], st[1]);
                box.addChild(sp, 4);
                sp.runAction(cc.sequence(cc.delayTime(st[3]), cc.callFunc(function () {
                    sp.runAction(cc.repeatForever(cc.sequence(
                        cc.spawn(cc.scaleTo(0.55, s0 * 0.62), cc.fadeTo(0.55, 110), cc.rotateBy(0.55, 12)),
                        cc.spawn(cc.scaleTo(0.55, s0 * 1.08), cc.fadeTo(0.55, 255), cc.rotateBy(0.55, -12)))));
                })));
            });

            var t = PSDragon.text('+' + PS2_AD_GEMS + ' GEMS', 65, [255, 96, 196], PSDragon.INK_DARK, 6);
            t.setPosition(0, -51.3);
            box.addChild(t, 3);

            var say = function () {
                var miss = need ? Math.max(0, need - PSProfile.gems()) : 0;
                hint.setString(miss > 0 ? ('Need ' + miss + ' more') : 'Watch a short video');
            };
            var hint = PSDragon.text('Watch a short video', 26, [78, 30, 12]);
            hint.setPosition(0, -97.9);
            box.addChild(hint, 3);
            say();

            var btn = self._popBtn(P, 'gold', 0.25, -161.5, 293, 78, 'WATCH AD', function () {
                btn.setString('LOADING...');
                ps2WatchAd(function () {
                    if (self._leaving) return;
                    PSProfile.addGems(PS2_AD_GEMS);
                    self._gemGot();
                    self._refreshHud();
                    PocketSortSoundEngine.playCoin();
                    btn.setString('WATCH AD');
                    say();
                    if (need && PSProfile.gems() < need) return;   // xem tiếp
                    self._closePanel();
                    self._toast('+' + PS2_AD_GEMS + ' GEMS');
                    if (after) after();
                }, function () {
                    if (self._leaving) return;
                    btn.setString('NO VIDEO YET');
                });
            }, 'ico_cam_white', { ts: 35, tx: 33.7, ty: 3.8, iw: 56, ix: -88, iy: 1 });
        }, 9, { pw: 435, top: 85, bot: 10,
                rib: 'pop_title_red', ribW: 290, ribY: 223.5,
                ts: 50, tY: 222.7, tCol: [255, 255, 255], tOw: 6,
                crW: 137, crY: 276.5, cs: 53, clX: 189.25, clY: 226.5 });
    },

    // ─── Booster ─────────────────────────────────────────────────────────────
    //
    // Ba ô dưới chân màn trong ảnh gốc ghi "Level 2 / 4 / 7", tức là mở dần theo cấp.
    // Em ghép ba ô đó vào đúng ba booster đã có sẵn trong PocketSortDefs (rewind / swap
    // / magnet) thay vì bịa hệ mới: model đã có psApplySwap, psApplyMagnet và ván đã tự
    // lưu blob nên hoàn tác chỉ là nạp lại blob cũ.
    //
    // Khoá theo cấp đã gỡ theo lệnh "3 item dưới ko khoá theo level". Rào duy nhất còn
    // lại là giá gem — một rào là đủ, hai rào chồng lên nhau chỉ làm ba món đồ trông
    // như ba cái ổ khoá vĩnh viễn.

    /**
     * ══ LỖI "XEM ADS XONG KHÔNG CÓ TÁC DỤNG" — NGUYÊN NHÂN GỐC ═══════════════════
     *
     * Bản trước, nhánh hết lượt kết thúc bằng `return` ở CẢ HAI đường:
     *
     *     if (đủ gem && buyBooster()) { toast('Bought'); refresh(); }
     *     else { toast('Need N gems'); this._openGemAd(); }
     *     return;                     // <── và hết
     *
     * Nghĩa là mua xong cũng KHÔNG bật món đồ, mà xem quảng cáo xong thì càng không:
     * `_openGemAd` chỉ cộng gem rồi đóng bảng, không ai quay lại chỗ người chơi đang
     * đứng. Đúng như chủ dự án tả — bấm vào, nó mời xem quảng cáo, xem xong bàn cờ y
     * nguyên. Người chơi phải tự đoán ra là còn phải bấm lại lần nữa, mà lần đó mới
     * là lần thật sự dùng đồ.
     *
     * Giờ cả ba đường đều CHẢY TIẾP vào _armBooster: mua bằng gem xong bật luôn, xem
     * quảng cáo đủ gem xong quay lại đúng món vừa bấm (tham số `after` của
     * _openGemAd), còn sẵn lượt thì bật thẳng.
     *
     * ══ VÀ TRỪ LƯỢT ĐÚNG LÚC ════════════════════════════════════════════════════
     *
     * Bản trước trừ lượt NGAY khi bật (`PSProfile.useBooster` ở đầu), trước cả khi
     * người chơi kịp chọn ô. Mở bảng cài đặt lúc đó là `_panelOpen` gán `_boost =
     * null` — lượt bay, chẳng làm được gì. Với người chơi thì đó cũng là "dùng không
     * được". Nên SWAP/MAGNET giờ chỉ trừ trong _boostSlot, tức đúng lúc nước đi thật
     * sự xảy ra. REWIND vẫn trừ tại chỗ vì nó chạy xong ngay trong cùng cú bấm.
     */
    _useBooster: function (i) {
        var b = PS_BOOSTERS[i], self = this;
        if (!b) return;

        if (PSProfile.boosterCount(b.id) <= 0) {
            if (PSProfile.gems() >= b.cost && PSProfile.buyBooster(b.id)) {
                // Trả gem là phải THẤY mất gem: nói thẳng số trừ, không nói suông
                // "Bought". Giá đã in sẵn trên ô nên hai con số khớp nhau.
                this._toast(b.name + '  -' + b.cost + ' GEMS');
                this._refreshHud();
                this._armBooster(i);
                return;
            }
            // Hết gem thì mở thẳng bảng xem quảng cáo: giỏ hàng đã gỡ nên đây là
            // đường duy nhất còn lại để có gem. Chỉ toast "hết gem" rồi thôi là
            // đẩy người chơi vào ngõ cụt.
            PocketSortSoundEngine.playDeny();
            // Không toast ở đây: bảng GET GEMS mở ngay và che mất nó; bảng tự ghi
            // "Need N more" (anh 04/11).
            this._openGemAd(b.cost, function () {
                if (self._leaving) return;
                self._useBooster(i);      // đủ gem rồi thì đi lại đúng đường trên
            });
            return;
        }

        this._armBooster(i);
    },

    /** Bật một booster đã chắc chắn còn lượt. */
    _armBooster: function (i) {
        var b = PS_BOOSTERS[i];
        if (!b || PSProfile.boosterCount(b.id) <= 0) return;

        if (b.id === 'rewind') {
            if (!this._undo.length) {
                PocketSortSoundEngine.playDeny();
                this._tip(i, 'NOTHING TO UNDO');
                return;
            }
            // _undo giữ CHUỖI JSON (đóng băng sâu, tránh mọi tham chiếu chung với ván
            // đang chạy), nên phải parse lại trước khi nạp.
            var st0 = ps2Load(JSON.parse(this._undo.pop()));
            if (!st0) { this._tip(i, 'NOTHING TO UNDO'); return; }
            PSProfile.useBooster(b.id);
            this._st = st0;
            this._sel = -1;
            this._rebuildAll();
            this._drawSel();
            // REWIND chạy xong ngay trong cú bấm nên không có chỗ cho hai nhịp xoáy như
            // MAGNET. Bù bằng một cú nảy đồng loạt: cả bàn "giật mình" một cái, đủ để mắt
            // biết bàn vừa bị thay chứ không phải mình nhớ nhầm (#191).
            // Nhãn ô đứng yên đúng cỡ trong lúc đồng nảy 0,55 -> 1: số to hơn đồng, lơ lửng. Cho số
            // đi theo VIÊN ĐỈNH mỗi ô (một nhãn mỗi ô như lúc nằm yên), nảy xong trả về nhãn ô.
            var ai, ak, arr2;
            for (ai = 0; ai < PS_SLOTS; ai++) {
                arr2 = this._coins[ai];
                for (ak = 0; ak < arr2.length; ak++) {
                    var rtop = (ak === arr2.length - 1);
                    var rseq = [cc.delayTime(0.012 * ak), cc.scaleTo(0.20, 1).easing(cc.easeBackOut())];
                    arr2[ak].setScale(0.55);
                    if (rtop) {
                        this._tags[ai].setVisible(false);
                        this._flyTag(arr2[ak], psTier(this._st.slots[ai][ak]));
                        rseq.push(this._tagBack(ai, arr2[ak]));
                    }
                    arr2[ak].runAction(cc.sequence(rseq));
                }
            }
            PocketSortSoundEngine.playRewind();
            this._tip(i, b.hint);
            this._endTurn();
            return;
        }

        this._clearSel();
        this._boost  = b.id;             // 'swap' | 'magnet'
        this._boostA = -1;
        this._refreshBar();
        this._tip(i, b.hint);
        PocketSortSoundEngine.playBooster();
    },

    /** Chạm ô trong lúc đang bật booster / xe cẩu. */
    _boostSlot: function (i) {
        var st = this._st, mode = this._boost;
        // Rào chắn: lượt bị trừ ở CUỐI nước đi nên về lý thuyết không thể hết giữa
        // chừng, nhưng nếu có đường nào lọt (nạp lại ván, bảng khác trừ mất) thì tắt
        // chế độ chứ đừng cho dùng chùa.
        if (mode !== 'tow' && PSProfile.boosterCount(mode) <= 0) {
            this._boost = null; this._boostA = -1;
            PocketSortSoundEngine.playDeny();
            return;
        }
        if (st.states[i] !== PS_SLOT_OPEN) { PocketSortSoundEngine.playDeny(); return; }

        if (mode === 'magnet') {
            if (st.slots[i].length < 2) { PocketSortSoundEngine.playDeny(); return; }
            // Trừ lượt Ở ĐÂY, không phải lúc bật — xem ghi chú _useBooster.
            PSProfile.useBooster('magnet');
            this._boost = null;
            this._refreshBar();          // tắt đèn bàn + quầng sáng ngay khi món đồ nổ
            // _busy bật suốt hai nhịp xoáy: chạm giữa chừng là _rebuild chạy trên một
            // mảng sprite đang bay, đúng kiểu sai lệch dữ liệu-hình ảnh khó lần ra nhất.
            this._busy = true;
            PocketSortSoundEngine.playMagnet();
            var self = this;
            this._spinOut(i, function () {
                psApplyMagnet(self._st, i);
                self._rebuild(i);
                self._spinIn(i, function () { self._endTurn(); });
            });
            return;
        }

        if (mode === 'tow') {
            if (!st.slots[i].length) { PocketSortSoundEngine.playDeny(); return; }
            var arr = this._coins[i], k;
            for (k = 0; k < arr.length; k++) {
                this._flyTag(arr[k], psTier(st.slots[i][k]));
                arr[k].runAction(cc.sequence(
                    cc.delayTime(0.03 * k),
                    cc.spawn(cc.moveBy(0.36, this._W, 60), cc.rotateBy(0.36, 300)),
                    cc.removeSelf()));
            }
            this._coins[i] = [];
            st.slots[i].length = 0;
            this._boost = null;
            this._retag(i);
            this._endTurn();
            return;
        }

        // SWAP: chạm ô nguồn rồi ô đích, bỏ qua luật cùng bậc.
        if (this._boostA < 0) {
            if (!st.slots[i].length) { PocketSortSoundEngine.playDeny(); return; }
            this._boostA = i;
            this._sel = i;
            this._drawSel();
            return;
        }
        if (this._boostA === i) { this._boostA = -1; this._clearSel(); return; }
        PSProfile.useBooster('swap');   // trừ lượt ở đây, xem ghi chú _useBooster

        // ══ SWAP CŨNG PHẢI BAY, KHÔNG ĐƯỢC NHẢY (#191) ═══════════════════════════
        // Bản trước: psApplySwap rồi _rebuildAll ngay — coin biến mất ở ô này, hiện ra ở
        // ô kia trong cùng một khung hình. Giờ dải coin đỉnh bay theo đúng vòng cung của
        // nước đi thường (jumpTo, PS2_ARC_K), tới nơi mới dựng lại bàn.
        //
        // KHÔNG tái dụng _doMove: hàm đó gọi ps2Move, tức là vẫn xét luật khớp bậc — mà
        // cả giá trị của SWAP nằm ở chỗ nó BỎ QUA luật ấy.
        var a = this._boostA, self = this, L = this._L, k;
        this._boost  = null;
        this._boostA = -1;
        this._sel    = -1;
        this._drawSel();
        this._refreshBar();              // tắt đèn bàn + quầng sáng

        var nMove = Math.min(psTopRun(st.slots[a]), psSlotFree(st.slots[i]));
        var dstBase = st.slots[i].length;
        // Tách sprite ra khỏi mảng nguồn TRƯỚC khi đổi dữ liệu (cùng lý do đã ghi ở
        // _doMove). Chúng không thuộc mảng nào trong lúc bay, nên _rebuildAll ở cuối
        // không dọn hộ — phải tự gỡ.
        var moved = this._coins[a].splice(st.slots[a].length - nMove, nMove);
        if (!psApplySwap(st, a, i)) {
            for (k = 0; k < moved.length; k++) this._coins[a].push(moved[k]);
            this._rebuild(a);
            this._endTurn();
            return;
        }

        this._busy = true;
        PocketSortSoundEngine.playDrop(psTier(st.slots[i][dstBase] || 1));

        var last = 0;
        for (k = 0; k < nMove; k++) {
            // Đảo thứ tự: viên trên cùng ở nguồn thành viên dưới cùng của phần mới ở đích.
            var sp = moved[nMove - 1 - k];
            var dst = psCoinPos2(L, i, dstBase + k);
            var d = 0.03 * k, t = 0.26;
            if (d + t > last) last = d + t;
            sp.stopAllActions();
            sp.setScale(1);
            sp.setLocalZOrder(PS2_Z_FLY + k);
            this._flyTag(sp, psTier(st.slots[i][dstBase + k]));
            sp.runAction(cc.sequence(
                cc.delayTime(d),
                cc.jumpTo(t, cc.p(dst.x, dst.y), Math.round(L.coinD * PS2_ARC_K), 1)));
        }
        this._retag(a);

        this.scheduleOnce(function () {
            if (self._leaving) return;
            var m;
            for (m = 0; m < moved.length; m++) {
                if (moved[m] && moved[m].getParent()) moved[m].removeFromParent();
            }
            self._rebuildAll();
            self._endTurn();
        }, last + 0.05);
    },

    // ─── Ô chưa mở ───────────────────────────────────────────────────────────

    _onClosedSlot: function (i) {
        var st = this._st, self = this;
        var kind = st.kinds[i];

        if (kind === PS2_KIND_BUY) {
            // Giá và mốc cấp lấy TỪ BẢNG MÀN (Slots.SlotsStates[i].Price /
            // OpenAtPlayerLevel), không phải một con số đóng cứng: cùng một ô số 9 mà ở
            // màn 8 là 600 gem còn ở màn 6 lại là 1200, đóng cứng là sai một trong hai.
            var off = ps2SlotOffer(st, i) || { gems: PS2_BUY_GEMS, lvl: st.lvl };
            if (!PSProfile.spendGems(off.gems)) {
                PocketSortSoundEngine.playDeny();
                this._toast('NEED ' + off.gems + ' GEMS (OR REACH LEVEL ' + off.lvl + ')');
                return;
            }
            ps2BuySlot(st, i);
            PocketSortSoundEngine.playBuy();
            this._endTurn();
            return;
        }

        if (kind === PS2_KIND_RENT) {
            // Thuê được bằng gem HOẶC bằng một video. Có đường miễn phí thì người chơi
            // hết gem vẫn gỡ được thế bí, không phải bỏ ván.
            if (PSProfile.gems() >= PS2_RENT_GEMS) {
                PSProfile.spendGems(PS2_RENT_GEMS);
                ps2RentSlot(st, i, Date.now());
                PocketSortSoundEngine.playBuy();
                this._endTurn();
                return;
            }
            this._toast('WATCHING VIDEO...');
            ps2WatchAd(function () {
                if (self._leaving) return;
                ps2RentSlot(self._st, i, Date.now());
                PocketSortSoundEngine.playBuy();
                self._endTurn();
            }, function () {
                if (self._leaving) return;
                self._toast('NEED ' + PS2_RENT_GEMS + ' GEMS');
            });
            return;
        }

        // Ô khoá cứng: bảng màn không hứa hẹn gì cho nó, nên cũng không hứa gì với người
        // chơi. Chỉ nói chung chung "chơi tiếp thì mở" thay vì bịa ra một mốc cấp.
        PocketSortSoundEngine.playDeny();
        this._toast('CLEAR MORE GOALS TO UNLOCK');
        this._nudge(i);
    },

    // ─── Thua ván ────────────────────────────────────────────────────────────
    //
    // Không còn sảnh (task #235) nên "kết thúc" không có chỗ nào để về: bấm bỏ qua là
    // dựng luôn ván mới ngay tại chỗ. Hồi sinh thì hốt ô đầy nhất — đó là ô chặn đường
    // nhiều nhất, trả lại đúng chỗ trống mà người chơi đang thiếu.

    _gameOver: function () {
        if (this._over || this._leaving) return;
        this._over = true;
        this._busy = true;
        this._clearSel();

        PocketSortSoundEngine.playLose();
        PocketSortSoundEngine.playSad(600);      // rồng buồn chồng lên nhạc thua (hộp CONTINUE? có rồng buồn)
        PSProfile.noteRun(this._st.lvl, this._st.maxTier);
        PSProfile.clearRun();
        if (this._npc) this._npc.react('wow');

        // ══ RESKIN: HỘP "CONTINUE?" RIÊNG CỦA COIN MERGE (mockup b08, anh duyệt) ═══════
        //
        // Đi ĐÚNG đường của CasualAds.gameOver (canRevive -> _playRevive / roundEnded), chỉ
        // thay hộp hỏi dùng chung (_showRevivePopup trong src/UI/Popups.js) bằng hộp theo chủ
        // đề. KHÔNG sửa Popups.js: hộp đó dùng chung cho mọi game casual, đổi ở đó là đổi
        // luôn giao diện của hai chục game đang chạy (anh duyệt: chỉ Coin Merge dùng bản rồng).
        // Quảng cáo (hồi sinh / chèn hết ván) chiếu thì nhạc nền dừng theo; hai lối ra đều nhả.
        var self = this, snd = PocketSortSoundEngine;
        var onRevive = function () { snd.musicHold(false, 'ad'); self._revive(); };
        var onEnd = function () { snd.musicHold(false, 'ad'); self._restart(); };
        if (CasualAds.canRevive()) {
            this._askRevive(function () { snd.musicHold(true, 'ad'); CasualAds._playRevive(onRevive, onEnd); },
                            function () { snd.musicHold(true, 'ad'); CasualAds.roundEnded(onEnd); });
            return;
        }
        snd.musicHold(true, 'ad');
        CasualAds.roundEnded(onEnd);
    },

    /**
     * Hộp CONTINUE? (b08): khung sơn mài, băng tiêu đề "CONTINUE?", rồng con ôm đuôi lo lắng
     * mà vẫn hy vọng, dòng "WATCH A VIDEO TO REVIVE", nút VÀNG có icon video "WATCH" và nút
     * ĐỎ "GIVE UP". Nút X và phím Back = GIVE UP. Hộp `modal`: chạm ra ngoài không đóng.
     */
    _askRevive: function (onYes, onNo) {
        var self = this, done = false;
        var finish = function (yes) {
            if (done) return;
            done = true;
            var P = self._panel;
            self._panel = null;
            self._npcBack();
            if (P) self._panelShut(P);
            if (yes) onYes(); else onNo();
        };
        var P = this._panelOpen('CONTINUE?', 445, function (box, P, pw, ph) {
            self._popSad(box, 'WATCH A VIDEO', 'TO REVIVE');
            self._popBtn(P, 'gold', -0.75, -105.5, 256, 62, 'WATCH', function () { finish(true); },
                         'ico_movie', { ts: 33, tx: 32.2, ty: 1.8, iw: 53, ix: -71, iy: 1 });
            self._popBtn(P, 'red', -0.75, -171.5, 250, 57, 'GIVE UP', function () { finish(false); },
                         false, { ts: 35, tx: 0.8, ty: 2.4 });
        }, -33, this._popB08);
        P.modal = true;
        P.onBack = function () { finish(false); };
    },

    /**
     * Khung bảng kiểu b08 (CONTINUE? và LEAVE GAME? dùng chung): vành 67,5..428 x 189..634
     * -> 360 x 445, tâm (247,75, 411,5) — số đo mockup b08 04/11.
     */
    _popB08: { pw: 360, dx: -2, top: 50, bot: 10,
               ribW: 294, ribY: 168.5, ts: 40, tX: 5, tY: 179.7, tOw: 5,
               crW: 136, crY: 228.5, cs: 50, clX: 157.25, clY: 210.5 },

    /** Rồng con lo lắng ôm đuôi + hai dòng chữ nâu (mockup b08), dùng cho CONTINUE? / LEAVE. */
    _popSad: function (box, l1, l2) {
        // Mây kem mờ hai bên rồng (mockup b08: tâm (±111, 84) đv từ tâm vành, ngang ~62 đv), dưới rồng;
        // trôi rất chậm qua lại cho lòng khung không chết đứng.
        var side;
        for (side = -1; side <= 1; side += 2) {
            var cl = PSAssets.make('deco_cloud', 64);
            var cs = cl.getScale();
            cl.setScaleX(side < 0 ? cs : -cs);
            // Nhuộm nhẹ về màu đào của mockup (trung vị mây mockup 253,210,145; ảnh mây 252,218,170).
            cl.setColor(cc.color(255, 240, 215));
            cl.setPosition(side * 111, 84);
            box.addChild(cl, 2);
            cl.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(2.6, side * 3, 0).easing(cc.easeSineInOut()),
                cc.moveBy(2.6, -side * 3, 0).easing(cc.easeSineInOut()))));
        }
        var sad = PSAssets.makeH('npc_sad', 170);
        sad.setPosition(-0.75, 77.5);
        box.addChild(sad, 3);
        this._popBreath(sad, 0.03, 0.9);
        // Hai dòng là hai nhãn riêng: mockup xếp dòng sát (27 đv cho chữ cỡ 32), khoảng dòng
        // mặc định của font rộng hơn nhiều.
        var a = PSDragon.text(l1, 32, [78, 30, 12]);
        a.setPosition(-0.75, -27.4);
        box.addChild(a, 3);
        var b = PSDragon.text(l2, 32, [78, 30, 12]);
        b.setPosition(-0.75, -54.8);
        box.addChild(b, 3);
    },

    _revive: function () {
        var i = ps2FullestSlot(this._st);
        this._over = false;
        this._busy = false;
        if (i < 0) { this._endTurn(); return; }

        var arr = this._coins[i], k;
        for (k = 0; k < arr.length; k++) {
            this._flyTag(arr[k], psTier(this._st.slots[i][k]));
            arr[k].runAction(cc.sequence(
                cc.delayTime(0.03 * k),
                cc.spawn(cc.scaleTo(0.22, 0.1), cc.fadeOut(0.22)),
                cc.removeSelf()));
        }
        this._coins[i] = [];
        this._st.slots[i].length = 0;
        this._retag(i);
        PocketSortSoundEngine.playRevive();
        this._endTurn();
    }
});
