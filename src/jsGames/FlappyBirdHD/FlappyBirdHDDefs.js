/**
 * Toco Wings (thư mục FlappyBirdHD) — FlappyBirdHDDefs.js
 *
 * Hằng số và mấy hàm dùng chung. Mọi con số trong file này tính bằng ĐƠN VỊ ẢNH,
 * tức toạ độ của khung 288 x 512 (9:16) mà bố cục game được thiết kế theo.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * RESKIN 01/11/2026: TOCO WINGS (rừng nhiệt đới + chim toucan)
 *
 * Bộ pixel art Flappy Bird cũ đã thay hẳn bằng art Codex theo 4 mockup anh duyệt
 * (cắt bằng tools/fb_art.py, nguồn ở scratch-mh/fb-reskin-art). Art mới vẽ ở
 * 3 px / đơn vị ảnh (FBH_TEX) chứ không phải 1 px như pixel art cũ, nên mọi sprite
 * nhân FBH.T = S / FBH_TEX thay cho S. Tên hiển thị / logo là Toco Wings; scene,
 * thư mục, khoá lưu vẫn là FlappyBirdHD.
 *
 * Mockup vẽ chim, cột, khe TO hơn bản cũ (chim ~1.5 lần, khe ~1.3 lần) nên các
 * số đo lối chơi đã phóng theo — xem từng nhóm bên dưới. Số nào ghi "mockup" là
 * đo trên mockup 1024x1536: ay = (1536 - y) / 3, ax = (x - 80) / 3.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * VÌ SAO CÓ HỆ TOẠ ĐỘ RIÊNG THAY VÌ DÙNG THẲNG ĐƠN VỊ THIẾT KẾ
 *
 * Màn chơi chạy ở 500 x H FIXED_WIDTH (GUIs.runJSGameScene, cờ portrait). Viết
 * game bằng đơn vị ảnh rồi quy đổi ở đúng lúc đặt lên màn:
 *
 *      FBH.S = W / 288        (500 / 288 = 1.736)   đơn vị ảnh -> điểm thiết kế
 *      FBH.T = S / FBH_TEX    (0.579)               px trong sheet -> điểm thiết kế
 *
 * Cách kia — viết thẳng bằng đơn vị thiết kế — nghĩa là mỗi con số phải tự mang
 * sẵn 1.736 trong mình, và ngày nào đổi bề ngang thiết kế là phải chỉnh tay từng
 * số một.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * MÀN CAO HƠN 16:9 THÌ PHẦN THỪA ĐI XUỐNG DƯỚI, KHÔNG ĐI LÊN TRÊN
 *
 * 288:512 đúng bằng 9:16. Máy 16:9 (như máy test 900x1600) thì khung ảnh phủ
 * khít màn, không dư một dòng nào. Máy 20:9 thì H/S ra ~640 đơn vị ảnh, dư 128.
 *
 * Chỗ dư đó đẩy XUỐNG DƯỚI dải đất (FBH.offY), rồi tô kín bằng màu đáy dải đất.
 * Vì sao không đẩy lên trời: cột trên dài đúng 320 đơn vị ảnh. Đẩy trần lên là
 * cột trên hụt, treo lơ lửng giữa trời. Đẩy xuống dưới thì phần thừa nằm dưới
 * mặt đất, nối vào không thấy mối.
 */

// ── Khung ảnh ────────────────────────────────────────────────────────
var FBH_ART_W    = 288;
var FBH_ART_H    = 512;
var FBH_TEX      = 3;     // px trong sheet / đơn vị ảnh; phải khớp TEX của tools/fb_art.py
// Mặt cỏ: vạch viền tối trên cùng của dải đất mockup ở y 1280 -> (1536-1280)/3.
// Dải đất mới THẤP hơn bản cũ (112): đúng mockup, và khoảng trời bay rộng thêm 27.
var FBH_GROUND_H = 85;

// Màu đáy dải đất (trung bình 6 hàng cuối base-day / base-eve). Dùng tô phần màn
// thừa nằm dưới dải đất trên máy dài hơn 16:9 — xem chú thích đầu file. Màn hai
// đất tối hơn nên dải tô cũng chuyển màu theo.
var FBH_DIRT  = cc.color(120, 63, 34);
var FBH_DIRT2 = cc.color(116, 51, 23);

// ── Chim ─────────────────────────────────────────────────────────────
// Cột chim đứng lúc chơi (mockup: thân con toucan đang bay ở x ~280). Lúc GET
// READY chim bồng bềnh GIỮA màn như mockup, chạm chơi thì lướt về cột này.
var FBH_BIRD_X     = 68;
var FBH_BIRD_SLIDE = 7;   // tốc độ lướt từ giữa màn về FBH_BIRD_X (hệ số / giây)

// Gốc sprite chim = tâm THÂN (cũng là tâm vùng va chạm). Chín khung bay chung một
// ô 258x223 px, MỎ cùng một điểm (tools/fb_art.py birds; căn theo mắt thì hỏng ở
// con xanh — mống mắt xanh trùng màu thân, bản đầu con xanh lệch 20 đơn vị), thân
// + đầu tròn quanh (157, 122) px tính từ góc trên trái.
var FBH_BIRD_AX  = 0.608;
var FBH_BIRD_AY  = 0.455;

// Cỡ chim lúc bay so với cỡ vẽ trong sheet. Anh chê bản 1.0 (đúng mockup) "chim
// hơi to ... rơi cắm đầu và ngước lên nhìn rất mệt" (01/11) -> 0.8. Va chạm, nằm
// choáng, GET READY đều nhân theo số này.
var FBH_BIRD_K   = 0.8;

// Vùng va chạm là HÌNH BẦU DỤC nhỏ hơn thân vẽ: mỏ, cánh, đuôi thò ra ngoài, mà
// người chơi đọc "chim" là cái thân tròn ở giữa. Thân toucan vẽ ~35 x 34 đơn vị
// (ở cỡ 0.8); bầu dục 21 x 26 tha cho mép thân vài đơn vị — chết oan còn tệ hơn
// lọt hên. Khe cột giữ nguyên nên chim nhỏ đi là dễ thở hơn bản đầu một chút.
var FBH_HIT_RX   = 10.5;
var FBH_HIT_RY   = 13;

// Mockup GET READY vẽ con chim bồng bềnh to hơn con đang bay ~16%.
var FBH_READY_K  = 1.16;

// Ba khung vỗ cánh đổi mỗi FBH_FLAP_DT giây, theo vòng up-mid-down-mid.
var FBH_FLAP_DT  = 0.09;

// ── Vật lý ───────────────────────────────────────────────────────────
// Cả bốn số dưới đây ăn khớp với nhau, đừng chỉnh lẻ một cái:
//   một cú vỗ nâng chim v0^2/(2g) = 375^2/2600 = 54 đơn vị ảnh,
//   mất 375/1300 = 0.29 s để tới đỉnh (y hệt bản cũ: 330/1150).
// Bản cũ một cú vỗ đi 47 trong khe 100; khe giờ 118 nên cú vỗ dài theo ~15%, giữ
// cái nhịp "vỗ đều tay" mà thời gian mỗi cú không đổi.
var FBH_GRAVITY  = 1300;  // đơn vị ảnh / giây^2
var FBH_FLAP_V   = 375;   // đơn vị ảnh / giây, hướng lên
var FBH_MAX_FALL = 590;   // tốc độ rơi tối đa; không có trần thì cú rơi cuối
                          // ván nhanh tới mức khung hình bỏ qua cả dải đất
var FBH_CEIL_PAD = 4;     // chim chạm trần thì BỊ CHẶN, không chết (trần vô hình)

// Góc nghiêng theo vận tốc: ngóc lên tối đa +15 độ, chúi xuống tối đa -55 độ khi
// đang chơi. Bản đầu +22 / -85 (y bản gốc) với con toucan to bị anh chê nhìn mệt;
// chỉ lúc CHẾT mới cắm hẳn đầu (FBH_ANG_DEAD).
var FBH_ANG_UP   = 15;
var FBH_ANG_DOWN = -55;
var FBH_ANG_DEAD = -88;
// Góc không nhảy cóc nữa mà đuổi theo góc đích: ngóc lên nhanh (14 / giây), chúi
// xuống chậm (6 / giây). Bản đầu gán thẳng +22 ngay khi vỗ - từ -60 bật phắt lên
// là cái giật đầu mắt người thấy rõ nhất.
var FBH_ANG_RATE_UP = 14;
var FBH_ANG_RATE_DN = 6;
// Sau khi vỗ, chim giữ tư thế ngóc bấy nhiêu giây rồi mới bắt đầu chúi.
var FBH_ANG_HOLD = 0.22;

// ── Cột totem ────────────────────────────────────────────────────────
// Ảnh cột 177 x 962 px = 59 x 320 đơn vị (mockup: đầu cột 177 px, thân 162 px).
var FBH_PIPE_W   = 59;
var FBH_PIPE_H   = 320;

// Cột KHÔNG phải một khối chữ nhật: đầu cột (25 đơn vị, phía khe) rộng đủ 59,
// thân bên dưới chỉ rộng 52.7. Lấy một bề rộng chung cho cả hai thì hoặc là chim
// chết oan khi men theo thân, hoặc là chui lọt qua góc đầu cột — mà góc đầu cột
// chính là chỗ người chơi đi qua. Nên va chạm tính bằng HAI chữ nhật mỗi đầu cột.
var FBH_CAP_H    = 25;
var FBH_CAP_HW   = 29.5;  // nửa bề ngang đầu cột
var FBH_BODY_HW  = 26.3;  // nửa bề ngang thân cột

// Khe dọc và tốc độ, hai màn (xem FBH_ACT2_AT).
//
// Khe giữ KHOẢNG HỞ thật của bản cũ chứ không giữ con số: bản cũ khe 100 trừ thân
// va chạm 18 còn 82; giờ thân va chạm cao 32 nên khe 118 (còn 86, dễ hơn một chút
// cho chim to). Màn hai: 86 - 18 = 68 -> 102 - 32 = 70.
var FBH_GAP      = 118;
var FBH_GAP2     = 102;
var FBH_SPEED    = 128;   // đơn vị ảnh / giây
var FBH_SPEED2   = 152;
// Cột rộng hơn (59 vs 52) và chim dài hơn: giữ khoảng trống giữa hai cột cho mắt
// kịp đọc khe kế tiếp.
var FBH_SPACING  = 190;

// Mép DƯỚI của khe được bốc trong [min, max].
//
// RÀNG BUỘC HÌNH HỌC của ảnh cột dài 320:
//   cột dưới phải chạm đất  ->  gapBot - 320 <= 85        (luôn thoả)
//   cột trên phải chạm trần ->  gapBot + gap + 320 >= 512 (luôn thoả)
// Hai đầu chọn để khe không dính sát đất (>= 55 trên mặt cỏ) hay sát trần
// (nóc khe <= 388, còn 124 tới trần).
var FBH_GAP_MIN  = 140;
var FBH_GAP_MAX  = 270;

// ── Hai màn của một ván ──────────────────────────────────────────────
// Tới mốc điểm này thì: trời đổi (ngày <-> hoàng hôn), cột đổi màu (gỗ sáng ->
// gỗ sơn đỏ), đất tối lại, khe hẹp lại và cột chạy nhanh hơn. Đổi cùng một lúc
// là cố ý — chúng phải đọc ra như MỘT sự kiện ("màn hai bắt đầu").
var FBH_ACT2_AT  = 10;
var FBH_FADE_T   = 0.9;   // giây chuyển cảnh trời

// ── Cú va (anh 01/11: "khi va vào cột cần thêm effect rung nhẹ màn hình") ──
// Bản trước có rung (5 đơn vị, ngẫu nhiên, 0.28 s) nhưng chớp trắng 170/255 cùng
// lúc phủ gần kín màn nên mắt chỉ thấy chớp. Giờ chớp nhẹ hẳn, rung là dao động
// tắt dần (đọc ra như một cú dội, không như màn hình giật), và cả cụm thế giới
// phóng nhẹ theo biên độ để mép màn không lộ dải đen.
var FBH_SHAKE_T   = 0.42;
var FBH_SHAKE_AMP = 6;      // đơn vị ảnh, lúc mạnh nhất
var FBH_SHAKE_HZ  = 15;
var FBH_FLASH_OP  = 90;     // độ chớp trắng (cũ 170)
var FBH_FLASH_T   = 0.18;

// ── Bố cục màn GET READY (đơn vị ảnh, đo trên mockup fb_m_ready) ─────
// message.png = logo TOCO WINGS + "Get Ready!" + hình hướng dẫn TAP, cắt thẳng từ
// mockup. Viết thành HAI MỐC chứ không phải một toạ độ tâm: nếu phải nhường chỗ
// cho nút BACK thì tấm ảnh CO LẠI từ mép trên xuống (mép dưới đứng yên) — xem
// _layoutTopHud trong GameLayer.
var FBH_MSG_TOP  = 482.7;
var FBH_MSG_BOT  = 241;
var FBH_MSG_H    = FBH_MSG_TOP - FBH_MSG_BOT;   // = 241.7, đúng chiều cao ảnh
// Mép trên phần CÓ HÌNH của tấm ảnh trong mấy cột nằm dưới nút BACK (lá ở mép trái
// logo). Thấp hơn mép dưới nút nên mockup không phải co.
var FBH_MSG_SAFE_TOP = 451.6;

var FBH_READY_Y    = 206;   // chim bồng bềnh tại chỗ (mockup: tâm con chim lớn)
// Hàng ba con chim chọn màu. Anh dặn (01/11) "3 chim 3 màu đứng không đều nhau,
// chỗ chọn 3 chim cho thấp hơn": ba con CÙNG CỠ, cách đều, không chồng nhau (ô
// khung 86 đơn vị x 0.6 = 52, cách 76), con đang chọn chỉ khác ở độ đậm. Hàng hạ
// sát dòng chữ, dòng chữ hạ sát mặt cỏ (85).
var FBH_PICK_Y     = 132;
var FBH_PICK_DX    = 76;
var FBH_PICK_K     = 0.6;   // so với cỡ vẽ trong sheet (chim bay là FBH_BIRD_K)
var FBH_PICK_R     = 34;    // bán kính ô chạm mỗi con
var FBH_PICK_OP_OFF = 140;  // hai con chưa chọn mờ đi
var FBH_HINT_Y     = 100;   // dòng "TAP A BIRD TO CHANGE COLOR" (cao 13, đáy 93.5)

// Bảng điểm lúc đang chơi: chữ số trong sheet cao 44 đơn vị (kể viền; cỡ số điểm
// bảng thua), số "12" trên đỉnh màn mockup cao 36, tâm ở y 207 -> 0.82, 443.
var FBH_SCORE_Y  = 443;
var FBH_SCORE_K  = 0.82;

// ── Bảng thua kiểu 1 (anh chọn 01/11; mockup fb_m_over2) ─────────────
// Bản đầu là hai con số trơn chồng lên nhau với chữ BEST nhỏ ở giữa — anh chê
// "điểm và best gần nhau và khó hiểu". Giờ là tấm biển gỗ treo dây leo, chia đôi
// SCORE | BEST, mỗi số nằm dưới nhãn của nó.
//
// Toạ độ = TÂM từng khung, đo bằng so khớp mẫu trên mockup (3 px / đơn vị ảnh;
// harness measure_ui2.py) — riêng chiều NGANG thì cả cụm dựng trên MỘT trục FBH_OVER_X
// (giữa màn): anh soi (01/11) "new best chưa căn giữa, căn từ 2 bên dây treo thấy ko
// đều". Số đo mockup lệch nhau vài đơn vị: NEW BEST lệch trái 4.2 so với giữa hai dây
// (đè dây trái 3, cách dây phải 5.3), Game Over lệch 1.6, biển lệch phải 4 so với giữa
// màn trong khi TAP TO PLAY AGAIN ở giữa màn. Giờ trục giữa hai thân dây = giữa chữ
// Game Over = giữa NEW BEST = giữa TAP TO PLAY AGAIN = giữa màn.
var FBH_OVER_X       = FBH_ART_W / 2;
var FBH_OVER_TITLE_X = FBH_OVER_X, FBH_OVER_TITLE_Y = 423.3;   // Game Over
var FBH_OVER_NEW_X   = FBH_OVER_X, FBH_OVER_NEW_Y   = 374.7;   // NEW BEST!
// board.png (kể dây leo): giữa hai thân dây nằm lệch PHẢI tâm khung 0.67 đơn vị (thân
// dây ở 156.5 / 631 px trên khung 784 px) -> tâm khung = trục - 0.67.
var FBH_BOARD_X      = FBH_OVER_X - 0.67, FBH_BOARD_Y = 295.0;
var FBH_BOARD_L_X    = FBH_BOARD_X - 49.7;   // tâm nửa trái (SCORE) / nửa phải (BEST) của biển
var FBH_BOARD_R_X    = FBH_BOARD_X + 51.3;   // (đo mockup: 98 / 199 khi biển ở 147.7)
var FBH_BOARD_LBL_Y  = 295.3;   // hai nhãn
// Tờ chữ Codex vẽ SCORE / BEST màu kem nhạt (254,250,192), mockup vàng kem
// (253,240,127): nhân màu sprite cho khớp, viền nâu sẫm gần như không đổi.
var FBH_BOARD_LBL_TINT = cc.color(255, 245, 169);
var FBH_BOARD_NUM_Y  = 263.3;   // hai con số
// Chữ số trong sheet: phần trắng cao 124 px, mockup 82 px -> 0.66.
var FBH_BOARD_NUM_K  = 0.66;
var FBH_OVER_AGAIN_X = FBH_OVER_X, FBH_OVER_AGAIN_Y = 199.7;   // TAP TO PLAY AGAIN
// Dây leo nối dài (khung riêng vine-l / vine-r, tools/fb_art.py _vines): tâm lệch
// so với tâm board.png. Anh chê (01/11) "2 dây treo bảng điểm đang lơ lửng, ko nối
// vào game over như demo": hai dây của board.png chỉ cao 12 đơn vị, đầu dây lửng
// giữa trời. Giờ đầu dây ở ~421, chui SAU chữ Game Over (chữ đặc kín 400-435 ở cả
// hai cột dây) — nên biển phải thêm vào cụm TRƯỚC chữ.
var FBH_VINE_L_DX = -78.333, FBH_VINE_R_DX = 79.833, FBH_VINE_DY = 91.167;

// ── Hoạt cảnh bảng thua (anh 01/11: "popup game over cũng cần có action") ──
// t = 0: cả cụm Game Over + NEW BEST + biển rơi từ ngoài đỉnh màn xuống, quá đà
// rồi bật lại (easeBackOut — như dây leo vừa căng). Biển đung đưa quanh đầu dây vài
// nhịp tắt dần: trục ở FBH_OVER_PIVOT_Y nên đầu dây chỉ nhích ±5 đơn vị, vẫn khuất
// sau chữ. Điểm đếm từ 0 lên; đếm xong mới đóng dấu NEW BEST (kèm tiếng best) rồi
// hiện TAP TO PLAY AGAIN.
var FBH_OVER_DROP    = 300;     // cụm bắt đầu cao hơn chỗ đứng chừng này (ngoài đỉnh màn)
var FBH_OVER_DROP_T  = 0.5;
var FBH_OVER_PIVOT_Y = 418;
var FBH_OVER_SWING   = [3.5, -2.4, 1.3, -0.5, 0];   // độ, mỗi nhịp FBH_OVER_SWING_T giây
var FBH_OVER_SWING_T = 0.32;
var FBH_OVER_COUNT_AT   = 0.45;   // bắt đầu đếm điểm
var FBH_OVER_COUNT_STEP = 0.06;   // giây mỗi điểm...
var FBH_OVER_COUNT_MAX  = 0.8;    // ...nhưng đếm không quá chừng này (điểm lớn nhảy nhiều số mỗi khung)
var FBH_OVER_NEW_K0  = 1.7;       // NEW BEST đóng dấu: bắt đầu to gấp chừng này
// Chạm trên bảng thua: trước FBH_OVER_SKIP_T bỏ qua (cú vỗ thừa của ván vừa chết);
// từ đó tới lúc TAP TO PLAY AGAIN hiện thì chạm = tua hết hoạt cảnh; hiện rồi mới
// là chơi lại. Chữ hiện ở max(FBH_OVER_TAP_T, đếm xong + 0.2).
var FBH_OVER_SKIP_T  = 0.45;
var FBH_OVER_TAP_T   = 1.0;

// ── Hai popup (mockup fb_m_popups) ───────────────────────────────────
// Game dựng popup RIÊNG (GameLayer._tocoPopup) thay cho _showRevivePopup /
// _showExitPopup của Popups.js: hai hàm chung đó vẽ hộp bằng DrawNode, không nhận
// ảnh, mà sửa chúng là đụng 15 game khác. Mockup popup không có khung màn: tấm gỗ
// chọn rộng ~245 đơn vị (kể lá 268), mọi số dưới đây tính từ TÂM khung pop-panel,
// đo trên mockup rồi nhân 1.08 / 3.
var FBH_POP_DX       = 1.4;     // khối chữ + nút lệch phải chút ít (lá ở góc trên trái)
var FBH_POP_TITLE_DY = 35.6;    // CONTINUE? / LEAVE GAME?
var FBH_POP_SUB_DY   = 1.1;     // dòng chữ nhỏ
var FBH_POP_BTN_DY   = -37.1;   // tâm hai nút
var FBH_POP_BTN_DX   = 55;      // tâm nút cách trục giữa (khe giữa hai nút ~8)
var FBH_POP_ICON_GAP = 8;       // icon -> chữ trong nút
var FBH_POP_VEIL     = 150;     // độ tối lớp phủ
// Popup hồi sinh điếc nửa giây đầu: người chơi chết giữa lúc đang dồn tay vỗ, cú
// chạm phản xạ kế tiếp không được rơi trúng nút (y như Popups.js).
var FBH_POP_DEAF_MS  = 500;
// Bật / tắt popup (anh 01/11: "các popup cần có action"): bung vào xem FBH_FX.POP_*
// (đợt 05/11); đóng thì rút về FBH_POP_OUT_K + mờ đi, đang rút không nhận chạm.
var FBH_POP_OUT_T    = 0.12;
var FBH_POP_OUT_K    = 0.85;
// ── Hoạt cảnh "wow" màn chờ + popup + bảng thua (anh 05/11: "khi vào sảnh, hoặc mở popup
// đều chưa có hiệu ứng, action khiến user wow và thích thú") ─────────────────────────────
// MỘT bảng cho mọi hằng của đợt này: giây, đơn vị ảnh, độ; *_K là hệ số scale (nhân FBH.T
// ở nơi dùng), *_OP độ mờ 0..255. Cặp [a, b] = bốc ngẫu nhiên trong khoảng.
//
// Màn GET READY là "sảnh" của game (không có màn sảnh riêng, xem Controller). message.png
// cắt thành 6 mảnh cùng texture (FBHAssets.messageParts) để vào lần lượt. Mọi hoạt cảnh
// vào kết thúc ĐÚNG toạ độ / scale / độ mờ cũ; chạm không bị chặn lúc nào (chạm trời = vào
// ván, ô chạm hàng chim chọn màu + nút BACK / nhạc tính theo vị trí CUỐI).
//
// Hạt lấp lánh / quầng / hạt nắng dùng hai mảnh trắng fx-sparkle / fx-glow (xem FBHAssets
// BGS), cộng sáng SRC_ALPHA + ONE: texture WebP có thể chưa nhân sẵn alpha, ONE + ONE sẽ
// thành ô vuông trắng.
var FBH_FX = {
    // ── màn chờ: vào lần lượt (~0,9 s) ──
    LOGO_T: 0.5, LOGO_DROP: 70,      // logo rơi từ cao hơn chỗ đứng LOGO_DROP, nảy nhẹ (easeBackOut)
    FLASH_AT: 0.36, FLASH_OP: 170,   // logo chạm chỗ: bản sao cộng sáng loé lên rồi tắt
    POP_T: 0.28, POP_K0: 0.6, POP_K1: 1.06,   // kiểu bung chung: 0.6 -> 1.06 -> 1
    READY_AT: 0.14,                  // "Get Ready!" bung
    TAP_AT: 0.24, TAP_DX: 26, TAP_T: 0.3,     // hai chữ TAP trượt vào từ hai bên
    HAND_AT: 0.32,                   // mũi tên + bàn tay bung
    PICK_AT: 0.36, PICK_GAP: 0.075,  // ba con chim chọn màu bung so le
    HINT_AT: 0.58, HINT_DY: 8, HINT_T: 0.26,  // dòng TAP A BIRD trồi lên
    BIRD_IN_T: 0.65, BIRD_IN_X: -40, // chim lớn bay vào từ ngoài mép trái (toạ độ ảnh)
    HUD_AT: 0.04, HUD_GAP: 0.08,     // nút BACK / nhạc bung — chỉ lần đầu vào game
    LOOP_AT: 0.95,                   // mọi cụm đã yên: bắt đầu vòng lặp
    // ── màn chờ: vòng lặp nhẹ ──
    LOGO_BOB: 2.2, LOGO_BOB_T: 1.6,  // logo bồng bềnh lên / xuống (mỗi nửa nhịp)
    SHINE_EVERY: 3.6, SHINE_OP: 95,  // logo loé nhẹ định kỳ
    BREATH_K: 1.035, BREATH_T: 0.7,  // "Get Ready!" thở (mỗi nửa nhịp)
    TAP_EVERY: 1.3, TAP_NUDGE: 4, HAND_K: 0.86, ARROW_DY: 4,   // tay "chạm", hai chữ TAP nhích vào, mũi tên nhún
    HOP_EVERY: 2.2, HOP_DY: 6,       // con chim đang chọn nhún một cái mỗi HOP_EVERY
    TW_N: 3, TW_K: 0.55, TW_WAIT: [0.35, 1.5],   // hạt lấp lánh quanh logo
    TW_COL: cc.color(255, 248, 210),
    MOTE_N: 7, MOTE_K: [0.2, 0.36], MOTE_OP: [120, 200], MOTE_T: [5, 8],   // hạt nắng trôi chậm
    MOTE_COL: cc.color(255, 232, 150),
    // ── popup CONTINUE? / LEAVE GAME? ──
    VEIL_T: 0.15,                    // lớp phủ tối mờ vào
    BOX_T1: 0.15, BOX_T2: 0.08, BOX_K0: 0.55, BOX_K1: 1.04,   // cả khối 0.55 -> 1.04 -> 1 (~0,23 s)
    TITLE_AT: 0.1, SUB_AT: 0.2, SUB_DY: 6, BTN_AT: 0.28, BTN_GAP: 0.08,   // nội dung hiện so le
    BTN_BREATH_K: 1.05, BTN_BREATH_T: 0.7, BREATH_AT: 0.75,   // nút chính (WATCH / NO) thở
    GLOW_K: [16, 11], GLOW_OP: [80, 160], GLOW_T: 0.9,      // quầng ấm sau tấm gỗ, sáng nhịp (mép tấm
                                     // ở ~0,37 bán kính quầng: ps_glow tắt hẳn từ 0,7)
    GLOW_COL: cc.color(255, 214, 120),
    POP_TW_N: 4, POP_TW_AT: 0.3, POP_TW_WAIT: [0.15, 1.1],   // lấp lánh quanh tấm gỗ / lá
    // ── bảng thua ──
    NUM_POP_K: 1.25, NUM_POP_T: 0.3,   // đếm xong: con số nảy một cái
    NB_GLOW_K: [8.2, 3.0], NB_GLOW_OP: [70, 140],   // quầng vàng sau NEW BEST, sáng nhịp
    NB_GLOW_COL: cc.color(255, 206, 80),
    BURST_N: 6, BURST_R: [24, 38], BURST_T: 0.55, BURST_K: 0.6,   // NEW BEST đóng dấu: lấp lánh toé ra
    OVER_TW_N: 2, OVER_TW_WAIT: [0.5, 1.6],   // lấp lánh trên biển / chữ Game Over
    AGAIN_K: 1.05,                   // TAP TO PLAY AGAIN thở cùng nhịp nhấp nháy
    // tag hành động (stopActionByTag)
    TAG_FADE: 7301, TAG_HOP: 7302
};

// Chim nằm choáng: mockup đặt tâm khung ~11 đơn vị trên mặt cỏ (lún vào cỏ), ở cỡ
// FBH_BIRD_K 0.8 thì 9.
var FBH_DIZZY_DY = 9;

// ── Nút BACK ─────────────────────────────────────────────────────────
//
// Nút tròn xanh mũi tên cắt từ mockup (back.png, 37 x 37 đơn vị), dựng riêng trong
// game này thay cho "< BACK" chữ của Popups.js — hàm chung đó chỉ vẽ chữ + hộp,
// không nhận ảnh. Bấm thì hỏi LEAVE GAME? bằng popup riêng (GameLayer._tocoPopup).
// Lề tính bằng đơn vị ảnh từ góc trên trái MÀN (mockup 2:3 rộng hơn màn, nút
// mockup nằm ngoài khung 9:16 nên lấy lề, không lấy toạ độ).
var FBH_BACK_X       = 7;
var FBH_BACK_TOP     = 9;
// Nút bật / tắt nhạc (anh 01/11 "thêm bật tắt nhạc ở bên đối diện back"): đối xứng
// nút BACK qua trục giữa, cùng lề FBH_BACK_X / FBH_BACK_TOP tính từ góc trên PHẢI.
// Khung music-on / music-off cắt từ tờ Codex fb_ui_music (tools/fb_art.py), cùng cỡ
// với back.png. Logo GET READY ở mấy cột dưới nút chỉ cao tới 444 (đo 01/11), thấp
// hơn mép dưới nút nên không phải co thêm (_layoutTopHud vẫn chỉ canh theo nút BACK).
var FBH_MSG_BACK_GAP = 4;   // khe hở tối thiểu giữa logo và mép dưới nút, đơn vị ảnh

// ── Đếm ngược sau khi hồi sinh ───────────────────────────────────────
//
// Sống lại giữa trời là tình huống dễ mất oan nhất cả game: quảng cáo vừa tắt,
// mắt còn chưa kịp tìm lại con chim thì trọng lực đã kéo nó xuống. Ba nhịp 3-2-1
// rồi GO! là khoảng lặng để định vị lại — trong khoảng đó chim ĐỨNG YÊN và mọi cú
// chạm đều không tính, không thì người chơi vỗ bừa một cái ngay lúc màn hình vừa
// sáng lại và bay thẳng lên trần.
//
// 0.65 giây mỗi nhịp: dưới 0.5 thì ba con số nhấp nháy quá nhanh để đọc, trên 0.8
// thì thành ra bắt người vừa xem xong quảng cáo phải chờ thêm một lần nữa.
var FBH_COUNT_STEP = 0.65;
var FBH_COUNT_N    = 3;     // 3, 2, 1 rồi tới nhịp thứ tư là chữ GO!
var FBH_COUNT_Y    = 372;   // trên đầu chim hồi sinh (300), dưới bảng điểm (443)
// Chữ số trong sheet cao 44 đơn vị; 0.8 -> 35, cỡ số điểm trên đỉnh màn.
var FBH_COUNT_K    = 0.8;

// Vàng chứ không trắng: chữ số trắng y hệt số điểm đang hiện ngay phía trên
// (FBH_COUNT_Y 372 vs bảng điểm 443), hai cái chồng lên nhau trong mắt người
// chơi. Cùng tông với chữ GO! bên dưới cho cả pha đếm ngược thành một khối.
var FBH_COUNT_COL  = cc.color(255, 220, 60);

// Dòng chữ giải thích đặt ngay trên con số. Con số đếm phình to nhất (1.35 x 35)
// chạm tới 396, còn số điểm ở 443 (cao 36) thò xuống tới 425: 412 nằm giữa hai
// mép ấy (chữ cỡ 22 cao ~13 đơn vị). Cỡ chữ tính bằng pixel màn hình như mọi
// fbhLabel khác.
var FBH_COUNT_CAP_Y    = 412;
var FBH_COUNT_CAP_SIZE = 22;

// ── Bảng chim ────────────────────────────────────────────────────────
// Ba màu toucan. id là tiền tố tên khung trong sheet VÀ là giá trị đã lưu trong
// máy người chơi (FBHProfile.bird()), nên giữ chữ cũ của bản Flappy Bird: 'yellow'
// giờ là con toucan đen mỏ cam. Đổi id là ai đã chọn màu thì mất lựa chọn.
var FBH_BIRDS = [
    { id: 'yellow', name: 'BLACK' },
    { id: 'blue',   name: 'BLUE'  },
    { id: 'red',    name: 'RED'   }
];

// ── localStorage ─────────────────────────────────────────────────────
// Khoá RIÊNG, khác hẳn 'fb_best' của game Pixel Bird (game cũ, src/jsGames/
// FlappyBird). Hai game là hai bảng điểm; dùng chung khoá là điểm của game này
// đè lên kỷ lục nhiều năm của game kia.
var FBH_KEY = 'fbh_profile';

// ════════════════════════════════════════════════════════════════════
// QUY ĐỔI ĐƠN VỊ ẢNH -> ĐƠN VỊ THIẾT KẾ
// ════════════════════════════════════════════════════════════════════

/**
 * Một thể duy nhất, dựng lại đầu mỗi lần vào lớp chơi (khung có thể vừa quay).
 *
 *   S     hệ số phóng, = W / 288 (đơn vị ảnh -> điểm thiết kế)
 *   T     = S / FBH_TEX (px trong sheet -> điểm thiết kế), scale của mọi sprite
 *   offY  số đơn vị ẢNH thừa ra, dồn hết xuống dưới dải đất
 *   aw/ah bề ngang / chiều cao màn tính bằng đơn vị ảnh
 *   st    vùng an toàn mép trên (tai thỏ / Dynamic Island), ĐƠN VỊ THIẾT KẾ: chỉ iOS dọc > 0
 *         (GameUtils.safeTopDesign của portal mới); Android / portal cũ = 0. Chỉ nút BACK / nhạc
 *         hạ xuống (và logo màn chờ co theo như đã co cho nút) — khung ảnh, trời, cột vẫn phủ cả màn.
 */
var FBH = {
    S: 1, T: 1, offY: 0, aw: FBH_ART_W, ah: FBH_ART_H, W: 0, H: 0, st: 0,

    measure: function () {
        var ws = cc.director.getWinSize();
        this.W = ws.width;
        this.H = ws.height;
        this.S = this.W / FBH_ART_W;
        this.T = this.S / FBH_TEX;
        this.ah = this.H / this.S;
        this.aw = FBH_ART_W;
        this.offY = Math.max(0, this.ah - FBH_ART_H);
        var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        this.st = st > 0 ? st : 0;
        return this;
    },

    /** Đơn vị ảnh -> đơn vị thiết kế (dùng cho bề dài, không phải toạ độ). */
    d: function (v) { return v * this.S; },

    /** Toạ độ ảnh (gốc ở đáy khung ảnh) -> toạ độ màn. */
    x: function (ax) { return ax * this.S; },
    y: function (ay) { return (ay + this.offY) * this.S; }
};

/**
 * Đặt một sprite theo toạ độ ẢNH, kèm hệ số phóng riêng của nó.
 * `k` mặc định 1 = đúng cỡ trong sheet (3 px / đơn vị ảnh) sau khi nhân T.
 */
function fbhPlace(sp, ax, ay, k) {
    sp.setScale(FBH.T * (k === undefined ? 1 : k));
    sp.setPosition(FBH.x(ax), FBH.y(ay));
    return sp;
}

/**
 * Node phủ cả màn có trục xoay / phóng ở điểm ảnh (ax, ay). Con của nó đặt bằng
 * fbhPlace như thường (toạ độ màn): gốc toạ độ của node vẫn trùng góc dưới-trái
 * màn, chỉ có trục scale / rotate dời về (ax, ay).
 */
function fbhPivot(ax, ay) {
    var n = new cc.Node();
    n.setContentSize(FBH.W, FBH.H);
    n.setAnchorPoint(FBH.x(ax) / FBH.W, FBH.y(ay) / FBH.H);
    n.setPosition(FBH.x(ax), FBH.y(ay));
    return n;
}

/** Nội suy tuyến tính. */
function fbhLerp(a, b, t) { return a + (b - a) * t; }

/** Kẹp v vào [lo, hi]. */
function fbhClamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

/**
 * Chim (bầu dục) có chạm hình chữ nhật không.
 *
 * Không dùng hình tròn: thân chim rộng khác cao, lấy bán kính chung thì hoặc là
 * quá rộng theo chiều dọc (chết oan khi lướt qua mép khe) hoặc quá hẹp theo
 * chiều ngang (chui lọt vào mũ ống). Bầu dục thì đúng dáng con chim.
 *
 * Cách tính: co hệ toạ độ theo hai bán trục cho bầu dục thành hình tròn đơn vị,
 * rồi hỏi khoảng cách từ tâm tới điểm gần nhất của chữ nhật (cũng đã co) có
 * dưới 1 không. Chính xác tuyệt đối, không phải xấp xỉ.
 */
function fbhHitRect(cx, cy, rx, ry, left, bottom, right, top) {
    var nx = fbhClamp(cx, left, right);
    var ny = fbhClamp(cy, bottom, top);
    var dx = (cx - nx) / rx;
    var dy = (cy - ny) / ry;
    return dx * dx + dy * dy <= 1;
}
