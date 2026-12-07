/**
 * OnetDefs.js
 * Hằng số + luật thuần của "Animal Connect" (bản clone Onet Plus / Connect Animal).
 *
 * KHÔNG đụng tới cocos trong file này. Lý do rất cụ thể: hàm tìm đường của bản
 * gốc (j5/a.java, hàm l()) KHÔNG decompile được — jadx bỏ cuộc giữa chừng
 * ("Method dump skipped, instructions count: 846") và trên máy này không có
 * baksmali để đọc bytecode. Nghĩa là thuật toán ở dưới là DỰNG LẠI, và thứ duy
 * nhất chứng minh nó đúng là chạy thật bằng node headless. Node thì không có
 * `cc`. Một dòng cc.log lọt vào đây là mất luôn khả năng kiểm chứng.
 *
 * Quy ước ghi nguồn: chỗ nào có (file:dòng) là con số ĐỌC ĐƯỢC từ bản gốc; chỗ
 * nào ghi "tự đặt" là em quyết, kèm lý do.
 *
 * ═══ BẢN VIẾT LẠI THÁNG 8: BÀN CỜ KHÔNG CÒN CỐ ĐỊNH ═══
 *
 * Bản trước của file này khai ON_ROWS/ON_COLS ở mức module và mọi hàm đọc thẳng
 * hai biến đó. Đúng với bản gốc — bản gốc CHỈ CÓ MỘT cỡ bàn 9x16 cho cả 100 màn
 * (GAMEPLAY-RULES.txt: không có một file level nào, mọi bàn đều sinh từ seed).
 *
 * Chủ dự án muốn "nhiều hình dạng khác nhau, khó dần, mấy vòng đầu cho ít thôi".
 * Cái đó không nhét vào một cỡ bàn cố định được. Nên toàn bộ luật ở dưới giờ
 * nhận một OBJECT BÀN `B = {rows, cols, pr, pc, g}` làm tham số đầu tiên, thay
 * vì đọc biến toàn cục. Đổi chữ ký hàng loạt là việc phải làm một lần cho xong:
 * để lẫn hai lối (hàm này đọc toàn cục, hàm kia đọc tham số) thì đúng một lần
 * quên là bàn 4x2 chạy vòng lặp tới cột 16 và ăn phải rác ngoài mảng.
 *
 * ═══ ĐỢT 31/10: CÂN LẠI ĐỘ KHÓ + QUÂN DỒN SAU MỖI LẦN ĂN ═══
 *
 * Chủ dự án: "mấy vòng đầu dễ quá, user chán; thêm màn quân rơi, dịch hàng như
 * mấy game cùng thể loại cho phong phú". Ba thứ đổi, mỗi thứ một khối riêng:
 *
 *   1. THANG MẶT NẠ bỏ hẳn các bàn dưới 20 ô (duo 8, bar 12...). Màn 1 của độ khó
 *      thấp nhất giờ là 24 ô / 5 loại — một ván thật, ngắn. Cửa sổ của bốn độ
 *      khó dời lên (ON_MODE_SPAN) và đi theo đường CONG lõm (onModeMask): 10 màn
 *      đầu leo nhanh, sau đó đều. HARD vẫn kết ở bàn 9x16 của bản gốc.
 *   2. SỐ LOẠI tính theo MẬT ĐỘ trên số cặp, có hệ số theo độ khó (ON_MODE_KIND),
 *      thay cho đường thẳng 3 -> 36 theo số màn. Lý do ở onLevelTypes().
 *   3. CƠ CHẾ MÀN (ON_MECHS): sau mỗi lần ăn cặp, quân còn lại DỒN theo một luật
 *      (rơi xuống, dâng lên, dạt trái/phải, tách đôi, chụm giữa, hàng/cột so le).
 *      Luật nào ở màn nào ghi trong ON_MECH_PLAN; mỗi luật ra mắt một màn riêng
 *      có biển báo, từ màn 15 trộn. Toàn bộ phép dồn là onApplyMech() thuần, lớp
 *      chơi chỉ trượt sprite theo danh sách nước đi nó trả về.
 *
 * ═══ ĐỢT 01/11: 100 MÀN, 4 THẾ GIỚI x 25 MÀN ═══
 *
 * Chủ dự án: "tăng số bàn lên 100, 25 bàn thì đổi theme". Ba thứ đổi:
 *
 *   1. ĐƯỜNG KHÓ HÌNH RĂNG CƯA thay cho đường cong trơn: mỗi thế giới đi một
 *      DẢI của cửa sổ độ khó (ON_WORLD_BAND), mở bằng một màn nhẹ hơn trùm thế
 *      giới trước (thở sau khi đổi theme), leo đều, có 3 màn thở tĩnh, và màn
 *      25/50/75/100 là TRÙM (bàn to nhất thế giới, luật khó nhất). Khuôn 25 màn
 *      chung cho cả bốn thế giới là ON_WORLD_PLAN; mọi trục khó (cỡ bàn, số loại,
 *      giây/cặp) đọc CÙNG một vị trí onLevelPos() nên màn thở dễ trên mọi trục.
 *   2. SÁU LUẬT DỒN MỚI, không cần ảnh mới: ba luật ĐỔI HƯỚNG GIỮA VÁN (sway
 *      trái<->phải, tide lên<->xuống, turn xoay 4 hướng — đổi sau mỗi B.every cặp,
 *      có biển báo hướng mới) và ba luật GHÉP HAI PHÉP DỒN (corner = rơi + dạt
 *      trái, spread = tách ngang + tách dọc, pack = chụm ngang + chụm dọc).
 *   3. MỖI THẾ GIỚI MỘT CÁ TÍNH (ON_MECH_PLAN): Rừng = trọng lực 4 hướng + sway,
 *      Trại = tách/chụm (hàng rào) + corner, Biển = so le (sóng) + tide + turn
 *      (xoáy nước), Kẹo = kéo/nén kẹo (spread, pack) + trộn mọi luật.
 */

// ── Nhận dạng bàn cờ ─────────────────────────────────────────────────
//
// Bản gốc: 9 hàng x 16 cột = 144 ô.
//   GameActivity.java:182-183  ->  this.H = 9;  this.I = 16;
//   j5/d.java:105-130          ->  rải 36 loại x 4 quân vào mảng [H+2][I+2]
//
// ═══ MÀN NGANG, ĐÚNG NHƯ BẢN GỐC ═══
//
// Bản trước của clone này XOAY bàn thành 16 hàng x 9 cột để chạy khung dọc cho
// đồng bộ với mấy game casual khác của repo. Quyết định đó ĐÃ BỊ ĐẢO NGƯỢC theo
// yêu cầu của chủ dự án ("dùng màn ngang").
//
// Đảo lại là đúng, và không phải chỉ vì có người bảo thế:
//   decoded/AndroidManifest.xml:27 -> android:screenOrientation="sensorLandscape"
//   GameActivity.n():424-470       -> cỡ ô = min(width/16, height/9)
// tức 16 ô nằm theo BỀ NGANG. Bàn 16 cột trên khung dọc rộng 500 đơn vị cho ô
// 31 đơn vị (~4,2 mm trên máy 1080) — không bấm được. Trên khung ngang
// 800x500 thì 16 cột được ~41 đơn vị và cao 500 nên ô vuông thoải mái.
//
// Khung ngang của repo: cc.view.setDesignResolutionSize(800, 500, FIXED_HEIGHT).
// Cao LUÔN 500, rộng đổi theo máy: 4:3 -> 667, 16:9 -> 889, 20:9 -> 1111.
// Không hằng số nào dưới đây được phép giả định W = 800.
var ON_ROWS = 9;            // trần số hàng — mọi mặt nạ phải nằm lọt trong đây
var ON_COLS = 16;           // trần số cột
var ON_TYPES = 36;          // 36 ảnh icon_N_1..36 trong drawable (cả hai bộ)
var ON_COPIES = 4;          // j5/d.java:112 -> vòng lặp trong chạy đúng 4 lần
var ON_CELLS = ON_ROWS * ON_COLS;   // 144 — bàn đầy của bản gốc, cũng là màn 100 HARD

// ── Chữ ──────────────────────────────────────────────────────────────
//
// Bản gốc KHÔNG nhúng font nào (đã soi cả cây giải nén: không một file .ttf/
// .otf trong assets lẫn res) — nó để nguyên font hệ thống Android, tức Roboto
// Bold. Nên ở đây KHÔNG có gì để chép về, và "tìm font phù hợp" là một lựa chọn
// phải tự làm chứ không phải một phép đối chiếu.
//
// ═══ BALOO 2 BOLD — VÌ SAO LÀ NÓ ═══
//
// Luật của repo: mỗi game casual một font free giấy phép OFL RIÊNG, không giẫm
// chân nhau (Galaxy Wing = Orbitron, Two Cars = Poppins, Brick Quest = Fredoka,
// Pocket Sort = Lilita One, Stack = Urbanist, Block Blast = Spartan). Baloo 2
// còn trống, và nó hợp Onet hơn cả vì ba lý do đo được:
//
//   1. NÉT BO TRÒN, THÂN DÀY. Quân cờ là 36 con vật vẽ tròn trịa, nhiều màu.
//      Một font góc cạnh đặt cạnh chúng đọc thành hai bộ art khác nhau.
//   2. ĐỌC ĐƯỢC TRÊN NỀN ĐEN. Nền màn chơi giờ đúng bản gốc là ĐEN THUẦN
//      (xem bảng màu dưới), mà chữ mảnh trên nền đen thì bị nền "ăn" mất nét.
//      Baloo 2 ở weight 700 đủ dày để không cần viền chữ.
//   3. CHỮ SỐ PHÂN BIỆT RÕ. HUD toàn số ("LV 60", "0:32", điểm 6 chữ số) và
//      Baloo 2 có 0/6/8/9 khác hẳn nhau ở cỡ 13-16 đơn vị.
//
// File nằm ở res/Onet/ chứ KHÔNG phải res/fonts/: res/Onet là thứ duy nhất
// cdn-parts.json khai cho phần Onet, để res/fonts thì bản CDN không có font và
// mọi chữ về font mặc định. Đây đúng quy ước của 6 game casual còn lại
// (res/GalaxyWing/gw_font.ttf, res/TwoCars/tc_font.ttf, ...).
//
// File là bản TĨNH weight 700 rút từ font biến thiên Baloo2[wght].ttf của
// google/fonts, rồi cắt còn ASCII in được -> 22 KB thay vì 683 KB. Giấy phép
// OFL 1.1 giữ nguyên. Vẫn CHỈ CÓ GLYPH ASCII: mọi chuỗi hiển thị phải thuần
// ASCII, chữ có dấu chỉ được nằm trong chú thích như dòng anh đang đọc.
var ON_FONT = 'res/Onet/on_font.ttf';

// Khoá localStorage — tiền tố on_ riêng, không giẫm lên bb_/bq_/gw_/tc_/ps_.
var ON_PROGRESS_KEY = 'on_progress';   // màn cao nhất theo từng độ khó
var ON_CAREER_KEY   = 'on_career';     // tổng số màn đã chơi

// ── Bảng màu ─────────────────────────────────────────────────────────
//
// ═══ ĐỌC KỸ: BẢNG NÀY ĐÃ BỊ ĐẢO NGƯỢC MỘT LẦN ═══
//
// Bản trước của khối này là tông sáng tự đặt (nền xanh sữa, ô trắng ngả tím,
// viền tím, đường nối là tia sét xanh lơ) và có hẳn một đoạn chú thích biện hộ
// rằng "chủ dự án yêu cầu thiết kế sáng nên em theo yêu cầu chứ không theo ảnh".
//
// Yêu cầu MỚI, và nó thắng: "làm lại toàn bộ giao diện lobby, ingame, thanh thời
// gian và nền ingame làm sao giống hệt bản gốc, lấy resource từ bản gốc".
// Nên toàn bộ màu tự đặt bị gỡ, thay bằng màu ĐỌC TỪ FILE của bản gốc. Mỗi hằng
// dưới đây ghi kèm đường dẫn file đã đọc để sau này kiểm lại được, đừng đổi màu
// nào mà không mở file đó ra trước.
//
// ═══ HAI MÀN HÌNH HAI NỀN NGƯỢC NHAU — ĐÂY LÀ Ý ĐỒ CỦA BẢN GỐC ═══
//   layout/start_view.xml  -> android:background="@color/white"  (SẢNH: TRẮNG)
//   layout/game_view.xml   -> android:background="@color/black"  (MÀN CHƠI: ĐEN)
// Bản trước dùng CHUNG một cặp ON_C_BG_TOP/BOT cho cả hai màn nên không thể tả
// nổi chuyện này. Giờ tách hẳn: sảnh có cặp riêng, màn chơi có hằng riêng.
// Hệ quả là chữ cũng phải tách theo — xem cặp ON_C_TEXT / ON_C_TEXT_LIGHT.

// ── Màu lấy nguyên từ values/colors.xml của bản gốc ──
var ON_C_LINE        = [0xd2, 0x4d, 0x57];  // colors.xml:61 "me" — đường nối VÀ ô đang chọn
var ON_C_MAIN        = [0x00, 0x77, 0xcc];  // colors.xml:52 "main"
var ON_C_LEVEL_TXT   = [0xff, 0x5e, 0x5e];  // colors.xml:50 game_textViewLevel_color
var ON_C_SCORE_TXT   = [0x00, 0x77, 0xcc];  // colors.xml:51 game_textViewScore_color
var ON_C_PRESS       = [0x35, 0x3b, 0x47];  // drawable/path_rectangle.xml — nền nút cột phải
var ON_C_FBTN        = [0x3e, 0xad, 0xeb];  // colors.xml fbutton_default_color — mặt nút sảnh
var ON_C_FBTN_SHADOW = [0x34, 0x93, 0xc8];  // colors.xml fbutton_default_shadow_color — gờ dưới
var ON_C_EMERALD     = [0x2e, 0xcc, 0x71];  // colors.xml fbutton_color_emerald
var ON_C_SUNFLOWER   = [0xf1, 0xc4, 0x0f];  // colors.xml fbutton_color_sun_flower

// ── Nền ──
//
// ═══ BẪY JSB: LayerGradient KHÔNG NHẬN setColor ═══
// Đổi màu một cc.LayerGradient phải qua setStartColor/setEndColor. setColor trên
// nó là phép NHÂN lên màu đang có (màu "tint" của layer), nên gọi setColor() ra
// một màu thứ ba không ai đoán được. Xem thêm StackGameLayer.js:511.
//
// Màn chơi: ĐEN THUẦN, đúng @color/black của game_view.xml. Không pha, không
// chuyển màu, không vệt sáng. Nền đen phẳng còn giết luôn lỗi #256 (đường cắt
// ngang màn) vì không còn hai màu nào để lộ ra chỗ nối.
var ON_C_GAME_BG     = [0x00, 0x00, 0x00];

// Sảnh: TRẮNG, đúng @color/white của start_view.xml. Vẫn đi qua LayerGradient
// nhưng hai đầu chỉ chênh nhau 3 bậc — đủ để mắt không thấy một mảng trắng chết,
// mà chưa đủ để đọc ra đường cắt. Trắng thuần ở cả hai đầu cũng chạy được, cặp
// này là lựa chọn có chủ ý, không phải quên sửa.
var ON_C_BG_TOP      = [0xff, 0xff, 0xff];  // đỉnh sảnh: trắng đúng bản gốc
var ON_C_BG_BOT      = [0xf2, 0xf6, 0xfa];  // đáy sảnh: trắng ngả xanh 3 bậc

// ── Ô bàn cờ: chép nguyên drawable/border_icon_1_4.xml ──
//   <solid  android:color="#ffdadfe1" />
//   <stroke android:width="0.45dip" android:color="#ff1e8bc3" />
// KHÔNG có phần tử <corners>, tức ô bản gốc là hình chữ nhật GÓC VUÔNG. Bản
// trước bo góc 8 đơn vị; đã bỏ, xem ON_CELL_RADIUS.
var ON_C_CELL_BG     = [0xda, 0xdf, 0xe1];
var ON_C_CELL_STROKE = [0x1e, 0x8b, 0xc3];

// Ô đang chọn: j5/d.java:369 -> setBackgroundResource(R.color.me), tức bản gốc
// TÔ ĐẶC cả ô bằng #d24d57 chứ không vẽ viền dày. Làm y hệt.
var ON_C_SEL         = ON_C_LINE;

// Ô được gợi ý: bản gốc (j5/c.java:39) cũng dùng R.color.me — trùng hệt màu ô
// đang chọn, vì gợi ý của nó chỉ loé 222 ms rồi tự nối luôn nên không cần phân
// biệt. Gợi ý của mình thì ĐỨNG YÊN chờ người chơi bấm, hai ô đỏ giống nhau sẽ
// đọc thành "máy đã chọn hộ", nên đây là chỗ DUY NHẤT lệch bản gốc — và vẫn lấy
// màu từ bảng gốc (fbutton_color_emerald) chứ không tự pha.
var ON_C_HINT        = ON_C_EMERALD;

// ── Chữ ──
// Hai bộ, vì hai nền ngược nhau. Dùng nhầm bộ là chữ tàng hình.
var ON_C_TEXT        = [0x33, 0x3a, 0x52];  // trên nền SÁNG (sảnh)
var ON_C_TEXT_DIM    = [0x7b, 0x86, 0xa4];  // trên nền SÁNG, chữ phụ
var ON_C_TEXT_LIGHT  = [0xff, 0xff, 0xff];  // trên nền ĐEN (màn chơi) — @color/white
var ON_C_TEXT_LIGHT_DIM = [0x9a, 0xa6, 0xb4];  // trên nền ĐEN, chữ phụ

var ON_C_ACCENT      = ON_C_MAIN;           // nút chính = @color/main
var ON_C_COIN        = [0xff, 0xb3, 0x1f];  // vàng coin — kinh tế của mình, bản gốc không có
var ON_C_PANEL       = [0x14, 0x1a, 0x20];  // khay sau bàn cờ trên nền đen, xem _drawTray

// ── Thanh giờ: chép nguyên drawable/progress_bar.xml ──
//   <gradient startColor="@color/game_textViewLevel_color"   -> #ff5e5e
//             centerColor="#fff1c85a"                        -> #f1c85a
//             endColor="@color/game_textViewScore_color"     -> #0077cc
//             angle="0" />   (góc 0 = trái sang phải)
//   <corners android:radius="0.0dip" />   (góc vuông)
//   bọc trong <clip>, tức thanh bị CẮT TỪ PHẢI VỀ, phần màu giữ nguyên vị trí.
//
// Bản trước hiểu sai chỗ này: nó chọn MỘT màu đặc theo ngưỡng phần trăm còn lại
// (>50% xanh, >20% vàng, còn lại đỏ), và tự biện hộ "thanh mỏng nên gradient chỉ
// thành vệt bùn". Sai hai lần: sai vì bản gốc là gradient thật, và sai vì thanh
// mỏng là do MÌNH đặt 14 đơn vị chứ bản gốc để 40dp. Đã sửa cả hai — thanh dày
// lên (ON_BAR_H) và vẽ gradient thật bằng nhiều lát dọc (_drawBar).
var ON_C_BAR_LOW  = [0xff, 0x5e, 0x5e];   // mốc 0.0 của dải
var ON_C_BAR_MID  = [0xf1, 0xc8, 0x5a];   // mốc 0.5
var ON_C_BAR_HIGH = [0x00, 0x77, 0xcc];   // mốc 1.0
// Rãnh sau thanh: bản gốc để trống (nền đen lộ ra). Đen trên đen thì không thấy
// thanh đâu, nên rãnh lấy màu nút của chính bản gốc (path_rectangle #353b47).
var ON_C_BAR_TRACK = ON_C_PRESS;

/** Bề dày nét đường nối: j5/d.java:326 -> paint.setStrokeWidth(5.0f). */
var ON_LINE_W = 5;
/** Đường nối hiện bao lâu rồi xoá: j5/d.java (postDelayed trong onClick) -> 250 ms. */
var ON_LINE_MS = 250;

// ── Bốn độ khó của bản gốc ───────────────────────────────────────────
//
// values/strings.xml có đúng bốn nhãn "Very easy"/"Easy"/"Medium"/"Hard", và
// GameActivity.F là số hiệu độ khó (mặc định 1, dòng 179).
var ON_MODES = [
    { id: 1, name: 'VERY EASY' },
    { id: 2, name: 'EASY' },
    { id: 3, name: 'MEDIUM' },
    { id: 4, name: 'HARD' }
];

// ═══ ĐỘ KHÓ ĐỔI CỠ BÀN, KHÔNG CHỈ ĐỔI ĐỒNG HỒ ═══
//
// Bản gốc để độ khó chỉ đổi thời gian, vì bàn của nó KHÔNG BAO GIỜ đổi cỡ (100
// màn đều là 9x16). Bản này chép theo, và đó là một lỗi thiết kế nhìn thấy được:
// chủ dự án bấm thử bốn chế độ, thấy vào bàn giống hệt nhau, và bảo
//   "4 mode cần rõ ràng hơn về số lượng ghép, ví dụ mode difficult thì vào có
//    nhiều ô hơn hẳn, cái này mày balance cho hợp lí".
// Đúng: một chế độ khó mà chỉ khác cái đồng hồ ở góc thì người chơi không cảm
// được, nhất là khi từ sảnh nhìn vào không thấy đồng hồ.
//
// Cách sửa KHÔNG phải là viết thêm bốn bảng màn. ON_LEVELS là một cái THANG xếp
// theo cỡ (20 ô -> 144 ô, ON_LADDER_N nấc); mỗi độ khó ĐI MỘT ĐOẠN KHÁC NHAU của
// cái thang đó (cửa sổ lo..hi dưới đây). Màn n của một chế độ trỏ vào nấc:
//
//     nac = lo + (hi - lo) * onLevelPos(n)          (onLevelPos: 0..1, răng cưa)
//
// Bốn cửa sổ (chỉ số nấc trong ON_LEVELS, 1-based) chọn theo ba ràng buộc, số ô
// ghi bên cạnh:
//   1. Ở CÙNG một số màn, bốn chế độ chênh nhau đủ để mắt đọc ra ngay:
//      màn 1: 24 / 28 / 36 / 48 ô; màn 100: 72 / 88 / 112 / 144.
//   2. HARD phải KẾT ở nấc cuối — bàn 9x16 = 144 ô của bản gốc, ở màn 100.
//   3. Mỗi cửa sổ phải đủ nấc để 100 màn ít lặp hình (HARD 50 nấc).
//   4. (01/11) Trùm cuối phải TO HƠN màn 99: đỉnh VE / EASY nhích 1 nấc (64 -> 72,
//      86 -> 88 ô) vì nấc cũ trùng số ô với nấc ngay dưới.
//
// Cửa sổ hẹp hơn 100 nấc nên nhiều màn rơi trúng cùng một mặt nạ. onLevelDef()
// trả bằng cách LẬT mặt nạ theo số lần nấc đó đã xuất hiện (h, v, hv) và không
// bao giờ cho hai màn liền nhau cùng một hình — xem onModePlan().
var ON_MODE_SPAN = [
    { lo:  7, hi: 44 },   // VERY EASY :  24 ->  72 ô  (frame_s  -> rect_12x6)
    { lo: 11, hi: 60 },   // EASY      :  28 ->  88 ô  (xshape   -> bridge)
    { lo: 19, hi: 72 },   // MEDIUM    :  36 -> 112 ô  (bowtie   -> rect_14x8)
    { lo: 32, hi: 81 }    // HARD      :  48 -> 144 ô  (gem_m    -> full)
];

// ═══ 100 MÀN = 4 THẾ GIỚI x 25, ĐƯỜNG KHÓ RĂNG CƯA (01/11) ═══
//
// Bản 60 màn đi một đường cong TRƠN (f^0,7) từ đầu tới cuối cửa sổ. Kéo nguyên
// đường đó ra 100 màn là 100 màn mỗi màn nhích một chút — không có nhịp, không
// có đỉnh, và đổi theme ở màn 26 chẳng khác gì màn 24. Nên đổi thành RĂNG CƯA
// theo thế giới:
//
//   - Mỗi thế giới đi một DẢI a..b của cửa sổ (ON_WORLD_BAND). Dải sau mở THẤP
//     HƠN đỉnh dải trước ~0,10 cửa sổ: vào theme mới là được thở một nhịp, rồi
//     leo vượt qua trùm cũ trong ~10 màn.
//   - Trong một thế giới, 25 màn đi theo khuôn ON_WORLD_PLAN: màn mở (tĩnh, có
//     biển tên thế giới), leo đều, 3 màn THỞ (tĩnh, lùi về ~2/3 chỗ đang đứng) ở
//     màn 8 / 13 / 19, và màn 25 là TRÙM (t = 1: bàn to nhất thế giới, onModeMask
//     còn đẩy nó lên ít nhất một cỡ ô so với mọi màn khác cùng thế giới).
//   - Cỡ bàn, mật độ loại (onLevelTypes) và giây/cặp (onLevelTime) đều đọc CÙNG
//     một onLevelPos(): màn thở dễ trên mọi trục, trùm khó trên mọi trục.
//
// Dải chọn sao cho bình quân số cặp / màn và đồng hồ / màn chỉ thấp hơn bản 60
// màn 3-5% (kinh tế coin không phình: coin trả theo màn thắng, xem onLevelCoins):
// HARD 42,5 cặp (cũ 44,4), MEDIUM 35,7 (37,5), EASY 28,3 (29,6), VE 21,0 (21,8).
var ON_WORLD_BAND = [
    { a: 0.00, b: 0.40 },   // RỪNG  1-25 : nửa dưới cửa sổ, học luật
    { a: 0.30, b: 0.64 },   // TRẠI 26-50
    { a: 0.54, b: 0.84 },   // BIỂN 51-75
    { a: 0.74, b: 1.00 }    // KẸO 76-100 : trùm cuối = đỉnh cửa sổ (HARD 144 ô)
];

// Khuôn 25 màn của một thế giới: t = vị trí trong dải (0 = a, 1 = b), role:
// 'open' màn mở theme, 'breath' màn thở, 'boss' trùm, '' màn thường. Luật dồn
// của từng màn nằm ở ON_MECH_PLAN — màn open/breath ở đó luôn là 'static'
// (onValidateLevels soát).
var ON_WORLD_PLAN = [
    { t: 0.00, role: 'open' },   //  1  mở theme, tĩnh
    { t: 0.05, role: '' },       //  2  ôn luật cũ
    { t: 0.10, role: '' },       //  3  luật đặc trưng A ra mắt
    { t: 0.15, role: '' },       //  4  luật đặc trưng B ra mắt
    { t: 0.20, role: '' },       //  5
    { t: 0.25, role: '' },       //  6
    { t: 0.30, role: '' },       //  7
    { t: 0.16, role: 'breath' }, //  8  thở
    { t: 0.35, role: '' },       //  9
    { t: 0.40, role: '' },       // 10
    { t: 0.45, role: '' },       // 11
    { t: 0.48, role: '' },       // 12  luật mới C (thế giới 1-3)
    { t: 0.32, role: 'breath' }, // 13  thở
    { t: 0.52, role: '' },       // 14
    { t: 0.56, role: '' },       // 15
    { t: 0.60, role: '' },       // 16
    { t: 0.64, role: '' },       // 17
    { t: 0.68, role: '' },       // 18
    { t: 0.50, role: 'breath' }, // 19  thở
    { t: 0.72, role: '' },       // 20  luật mới D (Biển)
    { t: 0.76, role: '' },       // 21
    { t: 0.80, role: '' },       // 22
    { t: 0.84, role: '' },       // 23
    { t: 0.88, role: '' },       // 24
    { t: 1.00, role: 'boss' }    // 25  TRÙM
];

/**
 * Thế giới (0..3), số thứ tự trong thế giới (1..25) và dòng khuôn của màn.
 * Màn quá ON_LEVEL_COUNT (chơi tiếp sau đích) đọc như màn cuối.
 * ON_WORLD_LEN khai ở khối SKIN cuối file (cùng giá trị cho onWorldOf).
 */
function onLevelSlot(level) {
    if (!(level >= 1)) level = 1;
    if (level > ON_LEVEL_COUNT) level = ON_LEVEL_COUNT;
    var w = Math.floor((level - 1) / ON_WORLD_LEN);
    if (w > ON_WORLD_BAND.length - 1) w = ON_WORLD_BAND.length - 1;
    var i = level - w * ON_WORLD_LEN;
    if (i > ON_WORLD_PLAN.length) i = ON_WORLD_PLAN.length;
    return { w: w, i: i, plan: ON_WORLD_PLAN[i - 1] };
}

/** Vị trí 0..1 của màn trên đường khó (răng cưa). Cỡ bàn, số loại, đồng hồ đều đọc cái này. */
function onLevelPos(level) {
    var s = onLevelSlot(level), b = ON_WORLD_BAND[s.w];
    return b.a + (b.b - b.a) * s.plan.t;
}

/** Vị trí THẲNG 0..1 của màn trong 100 màn. Giữ cho code cũ; luật màn đọc onLevelPos. */
function onLevelFrac(level) {
    if (level < 1) level = 1;
    if (level > ON_LEVEL_COUNT) level = ON_LEVEL_COUNT;
    return (level - 1) / (ON_LEVEL_COUNT - 1);
}

/** Màn trùm: 25 / 50 / 75 / 100. Màn quá 100 (chơi tiếp) KHÔNG còn là trùm (không thưởng trùm lặp). */
function onLevelIsBoss(level) {
    return level >= 1 && level <= ON_LEVEL_COUNT && (level % ON_WORLD_LEN) === 0;
}

/** Số ô của nấc n (1-based) trên thang. */
function onRungCells(n) { return onMaskCells(ON_MASKS[ON_LEVELS[n - 1].m]); }

/** Nấc thô theo onLevelPos, chưa đẩy trùm. */
function onModeRung(mode, level) {
    var w = ON_MODE_SPAN[(mode || 0) - 1];
    var lo = w ? w.lo : 1, hi = w ? w.hi : ON_LADDER_N;
    return Math.round(lo + (hi - lo) * onLevelPos(level));
}

/**
 * Màn số `level` của độ khó `mode` lấy mặt nạ ở nấc nào của ON_LEVELS
 * (1..ON_LADDER_N).
 *
 * Trùm được ĐẨY lên tới nấc đầu tiên có số ô LỚN HƠN mọi màn khác cùng thế
 * giới (thang có những đoạn phẳng — 7 nấc liền 72 ô — nên t = 1 chưa chắc đã to
 * hơn màn 24). Không vượt quá đỉnh cửa sổ.
 *
 * mode rỗng/0 -> cửa sổ là cả cái thang. Nhánh đó chỉ còn cho script kiểm thử
 * và cho code cũ nào lỡ quên truyền mode; mọi đường gọi trong game có mode thật.
 */
function onModeMask(mode, level) {
    var n = onModeRung(mode, level), s = onLevelSlot(level), j, c, top = 0;
    if (s.plan.role !== 'boss') return n;
    var w = ON_MODE_SPAN[(mode || 0) - 1], hi = w ? w.hi : ON_LADDER_N;
    var base = s.w * ON_WORLD_LEN;
    for (j = 1; j < ON_WORLD_LEN; j++) {
        c = onRungCells(onModeRung(mode, base + j));
        if (c > top) top = c;
    }
    while (n < hi && onRungCells(n) <= top) n++;
    return n;
}

// ═══ MÀU THEO ĐỘ KHÓ ════════════════════════════════════════════════
//
// Chủ dự án: "màu nút level khác nhau theo độ khó (dễ = xanh lá, vừa = vàng/cam,
// khó = đỏ)". Sảnh có HAI thứ mang nghĩa độ khó, và cả hai đều phải nhuộm, nếu
// không thì màu nói một nửa câu chuyện:
//
//   1. BỐN CHIP CHẾ ĐỘ (VERY EASY .. HARD) — độ khó do người chơi CHỌN.
//   2. HÀNG "LEVEL n / 100" ngay dưới lưới chip — lấy LẠI ĐÚNG màu của chip đang
//      chọn, qua chính onModeColor(), chứ không tự tính màu riêng.
//
// Bản trước nhuộm hàng LEVEL theo NẤC MẶT NẠ onModeMask() để nó nói độ khó THẬT
// của màn (màn 60 VERY EASY 40 ô đúng là dễ hơn màn 30 HARD 48 ô). Đã bỏ — chủ
// dự án: "màu của khu level x/y đổi màu theo màu độ khó bên trên". Hai khối màu
// dán sát nhau mà lệch màu thì người chơi đọc thành lỗi màu, không đọc thành
// thông tin; sảnh từ đây chỉ còn MỘT thang màu.
//
// Vì vậy onLevelTier()/onTierColor()/onTierName() hiện KHÔNG có chỗ gọi. Giữ lại
// vì nấc mặt nạ vẫn là thang khó thật của game: chỗ nào sau này cần xếp bậc theo
// màn (huy hiệu, bảng xếp hạng) thì gọi lại, đừng đẻ ra bảng màu thứ hai.
//
// BỐN MÀU LẤY NGUYÊN TỪ colors.xml CỦA BẢN GỐC (values/colors.xml), không pha
// thêm màu nào:
//     fbutton_color_emerald    #2ecc71   xanh lá
//     fbutton_color_sun_flower #f1c40f   vàng
//     fbutton_color_carrot     #e67e22   cam
//     fbutton_color_alizarin   #e74c3c   đỏ
// Bốn màu này nằm cùng một bảng (Flat UI) nên đứng cạnh nhau không chửi nhau,
// và chúng vốn là màu NÚT của thư viện FButton mà bản gốc dùng — tức đây đúng
// là "màu nút" của game này chứ không phải màu mượn ở đâu về.
var ON_C_CARROT   = [0xe6, 0x7e, 0x22];  // colors.xml fbutton_color_carrot
var ON_C_ALIZARIN = [0xe7, 0x4c, 0x3c];  // colors.xml fbutton_color_alizarin

var ON_TIER_COLORS = [ON_C_EMERALD, ON_C_SUNFLOWER, ON_C_CARROT, ON_C_ALIZARIN];
var ON_TIER_NAMES  = ['EASY', 'MEDIUM', 'HARD', 'EXPERT'];

/** Màu của chip chế độ i (1..4): mỗi chế độ đúng một bậc màu. */
function onModeColor(mode) {
    var i = (mode || 1) - 1;
    if (i < 0) i = 0;
    if (i >= ON_TIER_COLORS.length) i = ON_TIER_COLORS.length - 1;
    return ON_TIER_COLORS[i];
}

/**
 * Bậc khó (0..3) của màn `level` ở chế độ `mode`, chia đều thang ON_LADDER_N nấc.
 *
 * Chia đều chứ không đặt ngưỡng tay: mọi con số khác trong file này (số ô, số
 * loại, thời gian) đều nội suy tuyến tính trên cùng thang đó, đặt ngưỡng riêng
 * ở đây là đẻ ra một định nghĩa "khó" thứ hai, và hai định nghĩa thì sớm muộn
 * cũng lệch nhau.
 */
function onLevelTier(mode, level) {
    var nac = onModeMask(mode, level);
    var t = Math.floor((nac - 1) * ON_TIER_COLORS.length / ON_LADDER_N);
    if (t < 0) t = 0;
    if (t >= ON_TIER_COLORS.length) t = ON_TIER_COLORS.length - 1;
    return t;
}

function onTierColor(tier) { return ON_TIER_COLORS[tier] || ON_TIER_COLORS[0]; }
function onTierName(tier)  { return ON_TIER_NAMES[tier]  || ON_TIER_NAMES[0]; }

/** Cùng màu nhưng tối đi — dùng làm GỜ dưới nút FButton. */
function onShade(c, k) {
    k = (k === undefined) ? 0.80 : k;
    return [Math.round(c[0] * k), Math.round(c[1] * k), Math.round(c[2] * k)];
}

/**
 * Chữ trắng hay chữ đen thì đọc được trên nền `c`.
 *
 * Cần thật, không phải cho vui: nền vàng #f1c40f mà chữ trắng thì tương phản chỉ
 * còn ~1.9:1, tức nhãn "MEDIUM" trên chip vàng gần như biến mất — đúng cái bẫy
 * mà một bảng bốn màu luôn có ít nhất một ô dính.
 */
function onInkOn(c) {
    var lum = (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000;
    return (lum > 165) ? ON_C_TEXT : [255, 255, 255];
}

// ═════════════════════════════════════════════════════════════════════
// THƯ VIỆN MẶT NẠ HÌNH DÁNG BÀN
// ═════════════════════════════════════════════════════════════════════
//
// Mỗi mặt nạ là một mảng chuỗi: '#' là ô có quân, '.' là ô trống vĩnh viễn.
//
// BỐN RÀNG BUỘC, tất cả đã kiểm bằng máy trước khi dán vào đây:
//   1. Mọi dòng của một mặt nạ phải DÀI BẰNG NHAU (không thì onMaskCells đếm sai
//      và mảng có viền lệch cột).
//   2. Số ô '#' phải CHẴN. Lẻ một ô là dư đúng một quân không ai ăn được, và
//      người chơi sẽ ngồi hết giờ tưởng mình dốt.
//   3. Cao <= 9 hàng, rộng <= 16 cột — trần của bản gốc, cũng là trần để ô còn
//      đủ to trên khung ngang 800x500.
//   4. Không được có ô '#' bị nhốt hoàn toàn? KHÔNG cần. Ô nào cũng ăn được vì
//      đường nối được đi qua ô TRỐNG, mà '.' chính là ô trống — hình có lỗ càng
//      DỄ hơn hình đặc chứ không khó hơn.
//
// Thứ tự khai báo dưới đây gom theo CỠ để đọc cho dễ, còn thứ tự chơi thật nằm
// ở ON_LEVELS.
var ON_MASKS = {

    // ── Cỡ mở màn: 20-28 ô (10-14 cặp) ──────────────────────────────
    //
    // ═══ KHÔNG CÒN BÀN DƯỚI 20 Ô (31/10) ═══
    // Bản trước mở ở duo 4x2 = 8 ô (4 cặp) theo lời dặn cũ "mấy vòng đầu cho ít
    // thôi". Chủ dự án chơi lại và đảo: "mấy vòng đầu dễ quá, user chán". Tám
    // mặt nạ 8-18 ô (duo, bar, gem_s, step_s, hex_s, frame_s 6x4, rect_4x2,
    // zigzag) đã gỡ hẳn — màn 1 của độ khó thấp nhất giờ là frame_s 24 ô, tức
    // 12 cặp / 5 loại: đủ để phải nhìn, chưa đủ để thua.
    //
    // Bốn mặt nạ nhỏ nhất (20-22 ô) không nằm trong cửa sổ độ khó nào, giữ lại
    // làm đầu thang cho nhánh "không mode" của script kiểm thử và cho ngày nào
    // cần một bậc dễ hơn.
    bowtie_s: [
        '######',
        '.####.',
        '.####.',
        '######'
    ],
    cross_s: [
        '..##..',
        '..##..',
        '######',
        '######',
        '..##..',
        '..##..'
    ],
    pyramid_s: [
        '...##...',
        '..####..',
        '.######.',
        '########'
    ],
    arch: [
        '..######..',
        '.##....##.',
        '##......##',
        '##......##',
        '##......##'
    ],
    // frame_s có lỗ giữa: dạy người chơi rằng đường nối chui qua chỗ trống được.
    // Đây là MÀN 1 của VERY EASY. Viền dày 2 ô chứ không 1 như bản 6x4 cũ, để
    // quân rơi/dạt (cơ chế màn) còn có chỗ mà dồn.
    frame_s: [
        '########',
        '##....##',
        '##....##',
        '########'
    ],
    diamond_s: [
        '...##...',
        '..####..',
        '.######.',
        '.######.',
        '..####..',
        '...##...'
    ],
    zig: [
        '######....',
        '..######..',
        '....######',
        '..######..'
    ],
    arrow_s: [
        '....##....',
        '...####...',
        '..######..',
        '.########.',
        '...####...',
        '...####...'
    ],

    // ── Cỡ giữa: 28-54 ô (14-27 cặp) ────────────────────────────────
    xshape: [
        '##......##',
        '.##....##.',
        '..######..',
        '..######..',
        '.##....##.',
        '##......##'
    ],
    frame_m: [
        '############',
        '#..........#',
        '#..........#',
        '#..........#',
        '############'
    ],
    letter_H: [
        '##....##',
        '##....##',
        '########',
        '########',
        '##....##',
        '##....##'
    ],
    rect_8x4: [
        '########',
        '########',
        '########',
        '########'
    ],
    boat: [
        '....##....',
        '....##....',
        '..######..',
        '##########',
        '.########.',
        '..######..'
    ],
    bowtie: [
        '########',
        '.######.',
        '..####..',
        '..####..',
        '.######.',
        '########'
    ],
    rect_6x3: [
        '############',
        '############',
        '############'
    ],
    tree: [
        '....####....',
        '...######...',
        '..########..',
        '.##########.',
        '....####....',
        '....####....'
    ],
    cross_m: [
        '....####....',
        '....####....',
        '############',
        '############',
        '....####....',
        '....####....'
    ],
    heart: [
        '.##..##.',
        '########',
        '########',
        '########',
        '.######.',
        '..####..',
        '...##...'
    ],
    rect_10x4: [
        '##########',
        '##########',
        '##########',
        '##########'
    ],
    crown: [
        '##........##',
        '###......###',
        '####..##..##',
        '############',
        '############'
    ],
    stairs: [
        '##..........',
        '####........',
        '######......',
        '########....',
        '##########..',
        '############'
    ],
    butterfly: [
        '##......##',
        '####..####',
        '##########',
        '##########',
        '####..####',
        '##......##'
    ],
    gem_m: [
        '....####....',
        '..########..',
        '############',
        '############',
        '..########..',
        '....####....'
    ],
    letter_A: [
        '...####...',
        '..######..',
        '.###..###.',
        '##########',
        '##########',
        '###....###',
        '###....###'
    ],
    castle: [
        '##..##..##..##',
        '##############',
        '##############',
        '##############'
    ],
    wave: [
        '..####....####..',
        '.######..######.',
        '################',
        '################'
    ],
    letter_C: [
        '..########..',
        '.##########.',
        '###......###',
        '###.........',
        '###.........',
        '###......###',
        '.##########.',
        '..########..'
    ],

    // ── Cỡ lớn: 60-144 ô (30-72 cặp) ────────────────────────────────
    rect_10x6: [
        '##########',
        '##########',
        '##########',
        '##########',
        '##########',
        '##########'
    ],
    holes: [
        '################',
        '#..##..##..##..#',
        '################',
        '#..##..##..##..#',
        '################'
    ],
    ring: [
        '############',
        '############',
        '####....####',
        '####....####',
        '############',
        '############'
    ],
    rect_12x6: [
        '############',
        '############',
        '############',
        '############',
        '############',
        '############'
    ],
    pyramid_l: [
        '.......##.......',
        '......####......',
        '.....######.....',
        '....########....',
        '...##########...',
        '..############..',
        '.##############.',
        '################'
    ],
    spiral: [
        '################',
        '#..............#',
        '#..##########..#',
        '#..#........#..#',
        '#..#..####..#..#',
        '#..#........#..#',
        '#..##########..#',
        '#..............#',
        '################'
    ],
    rect_12x7: [
        '############',
        '############',
        '############',
        '############',
        '############',
        '############',
        '############'
    ],
    gem_l: [
        '.....######.....',
        '...##########...',
        '.##############.',
        '################',
        '################',
        '.##############.',
        '...##########...'
    ],
    rect_14x7: [
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############'
    ],
    heart_l: [
        '..####....####..',
        '.##############.',
        '################',
        '################',
        '################',
        '.##############.',
        '...##########...',
        '.....######.....'
    ],
    rect_14x8: [
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############'
    ],
    rect_16x8: [
        '################',
        '################',
        '################',
        '################',
        '################',
        '################',
        '################',
        '################'
    ],

    // ── Nối thêm 31/10: 72-132 ô, để HARD (48 -> 144) có đủ nấc ─────────
    // Trước đây từ 72 tới 144 chỉ có 13 nấc cho 60 màn HARD, tức mỗi hình lặp
    // 4-5 màn. Mười sáu hình dưới đây đều là hình TO (7-9 hàng, 12-16 cột) vì
    // đoạn thang này chỉ HARD và nửa sau MEDIUM đi qua.
    stairs_l: [
        '##..............',
        '####............',
        '######..........',
        '########........',
        '##########......',
        '############....',
        '##############..',
        '################'
    ],
    slope: [
        '########........',
        '.########.......',
        '..########......',
        '...########.....',
        '....########....',
        '.....########...',
        '......########..',
        '.......########.',
        '........########'
    ],
    letter_E: [
        '############',
        '############',
        '###.........',
        '##########..',
        '##########..',
        '###.........',
        '############',
        '############'
    ],
    diamond_l: [
        '.......##.......',
        '.....######.....',
        '...##########...',
        '.##############.',
        '################',
        '.##############.',
        '...##########...',
        '.....######.....',
        '.......##.......'
    ],
    cross_l: [
        '.....######.....',
        '.....######.....',
        '.....######.....',
        '################',
        '################',
        '################',
        '.....######.....',
        '.....######.....',
        '.....######.....'
    ],
    frame_l: [
        '################',
        '################',
        '##............##',
        '##............##',
        '##............##',
        '##............##',
        '##............##',
        '################',
        '################'
    ],
    bridge: [
        '################',
        '################',
        '##....####....##',
        '##....####....##',
        '##....####....##',
        '################',
        '################'
    ],
    crown_l: [
        '##....####....##',
        '###...####...###',
        '####..####..####',
        '################',
        '################',
        '################',
        '################'
    ],
    ring_l: [
        '################',
        '################',
        '###..........###',
        '###..........###',
        '###..........###',
        '###..........###',
        '###..........###',
        '################',
        '################'
    ],
    rect_16x6: [
        '################',
        '################',
        '################',
        '################',
        '################',
        '################'
    ],
    hourglass_l: [
        '################',
        '.##############.',
        '..############..',
        '....########....',
        '....########....',
        '..############..',
        '.##############.',
        '################'
    ],
    butterfly_l: [
        '####........####',
        '######....######',
        '################',
        '################',
        '################',
        '################',
        '######....######',
        '####........####'
    ],
    grid_l: [
        '################',
        '#..#..#..#..#..#',
        '################',
        '#..#..#..#..#..#',
        '################',
        '#..#..#..#..#..#',
        '################',
        '#..#..#..#..#..#',
        '################'
    ],
    rect_16x7: [
        '################',
        '################',
        '################',
        '################',
        '################',
        '################',
        '################'
    ],
    rect_14x9: [
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############',
        '##############'
    ],
    arena: [
        '..############..',
        '.##############.',
        '################',
        '################',
        '################',
        '################',
        '################',
        '.##############.',
        '..############..'
    ],
    // ── Bàn to CÓ HÀNH LANG trong ruột (01/11, 100 màn) ───────────────
    // Đuôi thang trước đây toàn chữ nhật đặc (112-128 ô). Đặt luật dồn mạnh
    // (pack / turn / corner / sway) lên chữ nhật đặc thì bàn bế tắc liên tục:
    // bot ngẫu nhiên đo 4-5 lần TỰ XÁO mỗi ván trên rect_14x9 (bot tham một nước
    // vẫn ~4), người chơi chỉ thấy "SHUFFLED!" nhảy liên hồi. Cùng cỡ mà có hành
    // lang giữa bàn thì đường nối có lối luồn và làn dồn bị cắt ngắn: window /
    // stripes / cross_gap còn 0,3-0,8 lần xáo mỗi ván với pack / turn. Năm hình
    // này vừa trị bế tắc vừa cho HARD / MEDIUM nửa cuối thêm hình để chơi.
    cross_gap: [
        '#######..#######',
        '#######..#######',
        '#######..#######',
        '#######..#######',
        '................',
        '#######..#######',
        '#######..#######',
        '#######..#######',
        '#######..#######'
    ],
    window: [
        '################',
        '################',
        '################',
        '#####......#####',
        '#####......#####',
        '#####......#####',
        '################',
        '################',
        '################'
    ],
    plus_hole: [
        '################',
        '################',
        '#######..#######',
        '######....######',
        '#####......#####',
        '######....######',
        '#######..#######',
        '################',
        '################'
    ],
    pillars: [
        '################',
        '################',
        '###..######..###',
        '###..######..###',
        '################',
        '###..######..###',
        '###..######..###',
        '################',
        '################'
    ],
    stripes: [
        '################',
        '################',
        '################',
        '################',
        '................',
        '################',
        '################',
        '################',
        '################'
    ],
    // full = ĐÚNG bàn của bản gốc: 9x16 = 144 ô = 36 loại x 4 quân. Cố ý để nó
    // làm màn cuối — người chơi đi hết 100 màn HARD thì "về đích" ở đúng bàn gốc.
    full: [
        '################',
        '################',
        '################',
        '################',
        '################',
        '################',
        '################',
        '################',
        '################'
    ]
};

// ── Thao tác trên mặt nạ ─────────────────────────────────────────────

/** Đếm ô '#'. Dùng cả lúc dựng màn lẫn lúc tự kiểm ở onValidateLevels(). */
function onMaskCells(m) {
    var n = 0, r, i;
    for (r = 0; r < m.length; r++) {
        for (i = 0; i < m[r].length; i++) if (m[r].charAt(i) === '#') n++;
    }
    return n;
}

/**
 * Lật mặt nạ: 'h' lật trái-phải, 'v' lật trên-dưới, rỗng thì trả nguyên.
 *
 * Vì sao cần lật: 44 mặt nạ mà muốn 60 màn thì thiếu 16. Vẽ thêm 16 hình nữa là
 * được, nhưng hình thứ 50 trở đi bắt đầu na ná nhau (cứ là một khối đối xứng có
 * lỗ). Lật một hình BẤT ĐỐI XỨNG cho ra thứ mắt đọc là "màn khác" — cầu thang
 * lên rồi cầu thang xuống, kim tự tháp rồi phễu — mà không tốn hình mới và
 * KHÔNG THỂ sai số ô (lật là song ánh, số '#' giữ nguyên).
 * Vì thế chỉ lật những mặt nạ thật sự bất đối xứng theo trục đó; lật hình vốn
 * đối xứng thì được đúng hình cũ, người chơi đọc thành lỗi lặp màn.
 */
function onFlipMask(m, dir) {
    var out = [], r, s, i;
    if (!dir) return m;
    // 'hv' = lật cả hai trục (tức xoay 180 độ). Cần từ khi độ khó có cửa sổ mặt
    // nạ riêng: một mặt nạ vốn đã mang f='v' mà lại rơi trúng nhịp phải-lật-thêm
    // thì kết quả là 'v' cộng 'h'. Xem onFlipAdd().
    if (dir.length > 1) return onFlipMask(onFlipMask(m, 'h'), 'v');
    if (dir === 'v') {
        for (r = m.length - 1; r >= 0; r--) out.push(m[r]);
        return out;
    }
    if (dir === 'h') {
        for (r = 0; r < m.length; r++) {
            s = '';
            for (i = m[r].length - 1; i >= 0; i--) s += m[r].charAt(i);
            out.push(s);
        }
        return out;
    }
    return m;
}

/**
 * Cộng thêm một phép lật vào phép lật đang có. Lật hai lần cùng trục là không
 * lật (song ánh tự nghịch đảo), nên bảng chỉ có bốn trạng thái: '', 'h', 'v',
 * 'hv'. Trả về chuỗi rỗng nghĩa là "giữ nguyên".
 */
function onFlipAdd(dir, add) {
    if (!add) return dir || '';
    if (!dir) return add;
    if (dir === add) return '';
    return 'hv';
}

// ═════════════════════════════════════════════════════════════════════
// THANG MẶT NẠ (ON_LEVELS) VÀ 100 MÀN
// ═════════════════════════════════════════════════════════════════════
//
// ═══ 100 MÀN NHƯ BẢN GỐC, NHƯNG KHÔNG CHÉP CÁCH CỦA BẢN GỐC ═══
//
// Bản gốc khai 100 màn (bảng thời gian i3.s bão hoà ở màn 71/100) nhưng cả 100
// màn ĐỀU LÀ MỘT BÀN 9x16 rải lại — chỉ có đồng hồ ngắn dần. Đó là 100 lần chơi
// cùng một màn. Không chép cách đó.
//
// Ở đây mỗi màn là một HÌNH (hoặc một chiều lật của hình) + một LUẬT DỒN riêng.
// Bản 60 màn (31/10) đã lên 100 màn ngày 01/11 theo yêu cầu chủ dự án ("tăng số
// bàn lên 100, 25 bàn thì đổi theme"): 4 thế giới x 25 màn, đường khó răng cưa
// theo thế giới (xem ON_WORLD_BAND / ON_WORLD_PLAN ở trên). Màn cuối của HARD vẫn
// rơi đúng vào bàn đầy 144 ô / 72 cặp / 36 loại — clone kết thúc ở chính bàn của
// bản gốc, giờ là màn 100 như bản gốc.
//
// Số nấc của thang (ON_LADDER_N) và số màn (ON_LEVEL_COUNT) là HAI CON SỐ KHÁC
// NHAU: thang càng nhiều nấc thì mỗi cửa sổ độ khó càng ít lặp hình.
//
// Bốn trục khó:
//   - SỐ CẶP:  cỡ mặt nạ quyết định, 12 cặp (VE màn 1) -> 72 cặp (HARD màn 100).
//   - SỐ LOẠI: theo mật độ trên số cặp, xem onLevelTypes().
//   - HÌNH:    hình nhỏ đặc -> hình to có lỗ/có nhánh, càng về sau càng nhiều ô
//              nằm sâu bên trong nên càng ít cặp ăn được ngay.
//   - LUẬT DỒN theo màn (ON_MECH_PLAN).
//
// Số ô của THANG không bao giờ giảm từ nấc đầu tới nấc cuối (thang xếp theo cỡ).
// Số ô theo MÀN thì cố ý giảm ở màn mở thế giới và màn thở — onValidateLevels()
// soát đúng các chỗ được phép giảm, chỗ khác giảm là lỗi.
var ON_LEVELS = [
    // nấc 1-6: 20-22 ô. KHÔNG độ khó nào dùng (cửa sổ thấp nhất mở ở nấc 7);
    // giữ làm đầu thang cho nhánh không-mode và cho ngày cần bậc dễ hơn.
    { m: 'bowtie_s' },                  //  1 :  20 ô
    { m: 'cross_s' },                   //  2 :  20
    { m: 'pyramid_s' },                 //  3 :  20
    { m: 'pyramid_s', f: 'v' },         //  4 :  20
    { m: 'arch' },                      //  5 :  22
    { m: 'arch', f: 'v' },              //  6 :  22

    // nấc 7-18: 24-34 ô. Đầu VERY EASY (7) và EASY (11).
    { m: 'frame_s' },                   //  7 :  24  <- VERY EASY màn 1
    { m: 'diamond_s' },                 //  8 :  24
    { m: 'zig' },                       //  9 :  24
    { m: 'zig', f: 'v' },               // 10 :  24
    { m: 'xshape' },                    // 11 :  28  <- EASY màn 1
    { m: 'arrow_s' },                   // 12 :  28
    { m: 'arrow_s', f: 'v' },           // 13 :  28
    { m: 'frame_m' },                   // 14 :  30
    { m: 'letter_H' },                  // 15 :  32
    { m: 'rect_8x4' },                  // 16 :  32
    { m: 'boat' },                      // 17 :  34
    { m: 'boat', f: 'v' },              // 18 :  34

    // nấc 19-31: 36-44 ô. Đầu MEDIUM (19).
    { m: 'bowtie' },                    // 19 :  36  <- MEDIUM màn 1
    { m: 'rect_6x3' },                  // 20 :  36
    { m: 'tree' },                      // 21 :  36
    { m: 'tree', f: 'v' },              // 22 :  36
    { m: 'cross_m' },                   // 23 :  40
    { m: 'heart' },                     // 24 :  40
    { m: 'heart', f: 'v' },             // 25 :  40
    { m: 'rect_10x4' },                 // 26 :  40
    { m: 'crown' },                     // 27 :  42
    { m: 'crown', f: 'v' },             // 28 :  42
    { m: 'stairs' },                    // 29 :  42
    { m: 'stairs', f: 'h' },            // 30 :  42
    { m: 'butterfly' },                 // 31 :  44

    // nấc 32-43: 48-64 ô. Đầu HARD (32).
    { m: 'gem_m' },                     // 32 :  48  <- HARD màn 1
    { m: 'letter_A' },                  // 33 :  48
    { m: 'letter_A', f: 'v' },          // 34 :  48
    { m: 'castle' },                    // 35 :  50
    { m: 'castle', f: 'v' },            // 36 :  50
    { m: 'wave' },                      // 37 :  52
    { m: 'wave', f: 'v' },              // 38 :  52
    { m: 'letter_C' },                  // 39 :  54
    { m: 'letter_C', f: 'h' },          // 40 :  54
    { m: 'rect_10x6' },                 // 41 :  60
    { m: 'holes' },                     // 42 :  64
    { m: 'ring' },                      // 43 :  64

    // nấc 44-59: 72-86 ô. Đỉnh VERY EASY (44).
    { m: 'rect_12x6' },                 // 44 :  72  <- VERY EASY màn 100
    { m: 'pyramid_l' },                 // 45 :  72
    { m: 'pyramid_l', f: 'v' },         // 46 :  72
    { m: 'stairs_l' },                  // 47 :  72
    { m: 'stairs_l', f: 'h' },          // 48 :  72
    { m: 'slope' },                     // 49 :  72
    { m: 'slope', f: 'h' },             // 50 :  72
    { m: 'letter_E' },                  // 51 :  74
    { m: 'letter_E', f: 'h' },          // 52 :  74
    { m: 'spiral' },                    // 53 :  76
    { m: 'diamond_l' },                 // 54 :  80
    { m: 'rect_12x7' },                 // 55 :  84
    { m: 'cross_l' },                   // 56 :  84
    { m: 'frame_l' },                   // 57 :  84
    { m: 'gem_l' },                     // 58 :  86
    { m: 'gem_l', f: 'v' },             // 59 :  86

    // nấc 60-81: 88-144 ô. Đỉnh EASY (60), MEDIUM (72), HARD về đích ở nấc 81.
    // Nấc 71 / 75 / 76 / 78 / 79 là bàn to có hành lang (01/11), xem chú thích ở ON_MASKS.cross_gap.
    { m: 'bridge' },                    // 60 :  88  <- EASY màn 100
    { m: 'crown_l' },                   // 61 :  94
    { m: 'crown_l', f: 'v' },           // 62 :  94
    { m: 'ring_l' },                    // 63 :  94
    { m: 'rect_16x6' },                 // 64 :  96
    { m: 'rect_14x7' },                 // 65 :  98
    { m: 'heart_l' },                   // 66 : 100
    { m: 'heart_l', f: 'v' },           // 67 : 100
    { m: 'hourglass_l' },               // 68 : 100
    { m: 'butterfly_l' },               // 69 : 104
    { m: 'grid_l' },                    // 70 : 104
    { m: 'cross_gap' },                 // 71 : 112
    { m: 'rect_14x8' },                 // 72 : 112  <- MEDIUM màn 100
    { m: 'rect_16x7' },                 // 73 : 112
    { m: 'rect_14x9' },                 // 74 : 126
    { m: 'window' },                    // 75 : 126
    { m: 'plus_hole' },                 // 76 : 126
    { m: 'rect_16x8' },                 // 77 : 128
    { m: 'pillars' },                   // 78 : 128
    { m: 'stripes' },                   // 79 : 128
    { m: 'arena' },                     // 80 : 132
    { m: 'full' }                       // 81 : 144  <- HARD màn 100, bàn của bản gốc
];

/** Số nấc của thang. KHÔNG phải số màn — xem chú thích trên. */
var ON_LADDER_N = ON_LEVELS.length;      // 81

/**
 * Số màn của MỖI độ khó. Hằng, không đọc từ thang. 60 -> 100 ngày 01/11.
 *
 * Tiến độ đã lưu (ONProfile 'lv', màn cao nhất ĐÃ MỞ) giữ nguyên số: ai đã mở
 * tới màn 37 của bản 60 màn thì vẫn đứng ở màn 37 (giờ là màn Trại), ai đã phá
 * đảo (lv = 61) thì đứng ở màn 61 — 40 màn mới mở ra trước mặt. Không quy đổi
 * theo tỉ lệ: quy đổi là nhảy cóc qua những màn họ chưa từng chơi.
 */
var ON_LEVEL_COUNT = 100;

// ═══ SỐ LOẠI = MẬT ĐỘ x SỐ CẶP, KHÔNG CÒN LÀ ĐƯỜNG THẲNG 3 -> 36 (31/10) ═══
//
// Bản trước: types = 3 + (màn - 1) x 33/59, kẹp theo số cặp. Nhìn thì tăng đều,
// nhưng đọc bằng đơn vị đúng của nó thì ngược đời: VERY EASY màn 60 có 20 cặp
// -> 36 bị kẹp xuống 20 loại, tức MỖI LOẠI ĐÚNG MỘT CẶP — thế bí nhất của thể
// loại này (mỗi quân chỉ có một bạn duy nhất trên cả bàn), còn HARD màn 60 (72
// cặp, 36 loại) thì mỗi loại hai cặp, dễ tìm hơn hẳn. Độ khó thật nằm ở "bao
// nhiêu quân cùng loại trên bàn", và đại lượng đo nó là MẬT ĐỘ = loại / cặp:
//   - bản gốc màn nào cũng 36 loại / 72 cặp = 0,50 (mỗi loại 4 quân);
//   - 1,00 là mỗi loại một cặp, trần tuyệt đối.
// Nên giờ types = round(cặp x mật độ), mật độ chạy từ s tới e theo onLevelPos()
// (răng cưa theo thế giới, 01/11: màn thở thưa loại hơn, trùm dày nhất), hệ số
// riêng từng độ khó. Mật độ thấp ở màn đầu VE (0,40: bàn 12 cặp ra 5 loại,
// mỗi loại ~5 quân, nhìn một cái là thấy cặp) và chạm 0,65 ở HARD về cuối — nhưng
// HARD màn 100 là 72 cặp nên 36 ảnh là trần, mật độ thật về đúng 0,50 của bản gốc.
var ON_MODE_KIND = [
    { s: 0.40, e: 0.50 },   // VERY EASY :  5 loại / 12 cặp  ->  16 / 32
    { s: 0.45, e: 0.55 },   // EASY      :  6 / 14            ->  24 / 43
    { s: 0.50, e: 0.60 },   // MEDIUM    :  9 / 18            ->  34 / 56
    { s: 0.50, e: 0.65 }    // HARD      : 12 / 24            ->  36 / 72 (trần ảnh)
];

/**
 * Số LOẠI con vật dùng ở màn `level` của độ khó `mode`, cho bàn `pairs` cặp.
 *
 * Kẹp trần theo số cặp: không thể có 20 loại trên bàn 8 cặp. Kẹp cả ON_TYPES vì
 * chỉ có đúng 36 ảnh icon. mode thiếu -> hệ số của VERY EASY.
 */
function onLevelTypes(level, pairs, mode) {
    var k = ON_MODE_KIND[(mode || 1) - 1] || ON_MODE_KIND[0];
    var d = k.s + (k.e - k.s) * onLevelPos(level);
    var n = Math.round(pairs * d);
    if (n > pairs) n = pairs;
    if (n > ON_TYPES) n = ON_TYPES;
    if (n < 1) n = 1;
    return n;
}

/** Phép lật thứ k (0..3, vòng lại) cộng vào phép lật sẵn có của nấc: '', h, v, hv. */
function onFlipStep(f, k) {
    k = k % 4;
    if (k === 1) return onFlipAdd(f, 'h');
    if (k === 2) return onFlipAdd(f, 'v');
    if (k === 3) return onFlipAdd(onFlipAdd(f, 'h'), 'v');
    return f || '';
}

/**
 * Bảng (nấc, phép lật) của cả ON_LEVEL_COUNT màn một độ khó, phần tử 1..100.
 * Tính MỘT lần rồi nhớ: mọi thứ nó đọc đều là hằng.
 *
 * Đường răng cưa cho một nấc xuất hiện ở nhiều màn KHÔNG liền nhau (màn mở thế
 * giới sau rơi lại vào nấc giữa thế giới trước). Nên phép lật đếm theo SỐ LẦN
 * nấc đó đã xuất hiện trong độ khó (lần 2 lật h, lần 3 v, lần 4 hv, lần 5 vòng
 * lại), không chỉ theo số màn liền nhau như bản 60 màn. Thêm một luật: hai màn
 * liền nhau không bao giờ ra CÙNG một hình (so cả chuỗi mặt nạ sau khi lật) —
 * trùng thì thử phép lật kế; hình đối xứng cả hai trục (lật ra chính nó) thì
 * mượn một nấc láng giềng CÙNG SỐ Ô trong cửa sổ (vd 24 ô: frame_s / diamond_s
 * / zig) — cùng số ô nên đường khó không đổi một ô nào.
 *
 * Luật dồn MẠNH (ON_MECHS.heavy: gom chặt cả bàn) rơi trúng một CHỮ NHẬT ĐẶC thì
 * cũng mượn láng giềng cùng số ô CÓ HÀNH LANG nếu có (126 ô: rect_14x9 ->
 * window / plus_hole...): chữ nhật đặc + gom chặt = bế tắc, tự xáo liên hồi.
 */
var _onPlanCache = {};
function onModePlan(mode) {
    var key = 'm' + (mode || 0);
    if (_onPlanCache[key]) return _onPlanCache[key];
    var w = ON_MODE_SPAN[(mode || 0) - 1], lo = w ? w.lo : 1, hi = w ? w.hi : ON_LADDER_N;
    var out = [null], seen = {}, prevSig = '', lv, nac, d, cand, pick, i, open;
    for (lv = 1; lv <= ON_LEVEL_COUNT; lv++) {
        nac = onModeMask(mode, lv);
        if (nac > ON_LADDER_N) nac = ON_LADDER_N;
        if (nac < 1) nac = 1;
        // Ứng viên: chính nấc này, rồi láng giềng cùng số ô (gần trước, xa sau).
        cand = [nac];
        for (d = 1; d <= 3; d++) {
            if (nac + d <= hi && onRungCells(nac + d) === onRungCells(nac)) cand.push(nac + d);
            if (nac - d >= lo && onRungCells(nac - d) === onRungCells(nac)) cand.push(nac - d);
        }
        if (onMechDef(onLevelMech(lv)).heavy && onRungSolid(nac)) {
            open = [];
            for (i = 0; i < cand.length; i++) if (!onRungSolid(cand[i])) open.push(cand[i]);
            for (i = 0; i < cand.length; i++) if (onRungSolid(cand[i])) open.push(cand[i]);
            cand = open;
        }
        pick = null;
        for (i = 0; i < cand.length && !pick; i++) pick = onPlanTry(cand[i], seen[cand[i]] || 0, prevSig);
        if (!pick) pick = onPlanTry(cand[0], seen[cand[0]] || 0, '');
        seen[pick.nac] = (seen[pick.nac] || 0) + 1;
        out.push({ nac: pick.nac, f: pick.f });
        prevSig = pick.sig;
    }
    _onPlanCache[key] = out;
    return out;
}

/** Nấc n là chữ nhật ĐẶC (không một lỗ nào)? */
function onRungSolid(n) {
    var m = ON_MASKS[ON_LEVELS[n - 1].m];
    return onMaskCells(m) === m.length * m[0].length;
}

/** Thử 4 phép lật của nấc n bắt đầu từ lượt k; trả {nac, f, sig} đầu tiên khác `avoid`, hoặc null. */
function onPlanTry(n, k, avoid) {
    var e = ON_LEVELS[n - 1], j, f, sig;
    for (j = 0; j < 4; j++) {
        f = onFlipStep(e.f || '', k + j);
        sig = onFlipMask(ON_MASKS[e.m], f).join('/');
        if (sig !== avoid) return { nac: n, f: f, sig: sig };
    }
    return null;
}

/**
 * Mô tả một màn: mặt nạ đã lật sẵn, cỡ bàn, số cặp, số loại, cơ chế dồn quân,
 * thế giới / vị trí trong thế giới / vai (open, breath, boss), biển báo đầu màn.
 *
 * level vượt quá ON_LEVEL_COUNT thì dùng lại hình + luật của màn cuối (lật vòng
 * theo số màn vượt) — người chơi hết nội dung vẫn chơi tiếp được, nhưng không
 * còn là trùm. Không throw: ném lỗi ở đây là treo màn chơi trên máy thật, mà
 * nguyên nhân chỉ là một biến đếm lệch.
 *
 * banner: biển báo đầu màn (lớp chơi hiện nguyên chuỗi, rỗng thì thôi):
 *   - trùm:  'BOSS: ' + tên luật  (màn 100: 'FINAL: ' + tên luật)
 *   - màn mở thế giới (tĩnh): tên thế giới, vd 'FARM WORLD!'
 *   - còn lại: biển của luật (ON_MECHS.banner), màn tĩnh không có biển.
 */
function onLevelDef(level, mode) {
    if (!(level >= 1)) level = 1;
    var over = level > ON_LEVEL_COUNT;
    var p = onModePlan(mode)[over ? ON_LEVEL_COUNT : level];
    var f = over ? onFlipStep(p.f, level - ON_LEVEL_COUNT) : p.f;
    var e = ON_LEVELS[p.nac - 1];
    var m = onFlipMask(ON_MASKS[e.m], f);
    var cells = onMaskCells(m);
    var pairs = cells / 2;
    var s = onLevelSlot(level);
    var mech = onLevelMech(level);
    var md = onMechDef(mech);
    var boss = onLevelIsBoss(level);
    var role = boss ? 'boss' : (over ? '' : s.plan.role);
    var banner = md.banner;
    if (boss) {
        if (level === ON_LEVEL_COUNT) banner = md.banner ? 'FINAL: ' + md.name : 'FINAL LEVEL!';
        else banner = md.banner ? 'BOSS: ' + md.name : 'BOSS LEVEL!';
    } else if (role === 'open' && !banner) {
        banner = ON_THEME_NAMES[s.w] + ' WORLD!';
    }
    return {
        level: level,
        name: e.m + (f ? ('_' + f) : ''),
        mask: m,
        rows: m.length,
        cols: m[0].length,
        cells: cells,
        pairs: pairs,
        types: onLevelTypes(level, pairs, mode),
        mech: mech,
        world: s.w,
        slot: s.i,
        role: role,
        boss: boss,
        banner: banner,
        rung: p.nac
    };
}

// ── Bộ sinh số ngẫu nhiên ────────────────────────────────────────────
//
// ═══ CHỖ NÀY SỬA MỘT LỖI CỦA BẢN GỐC, CỐ Ý ═══
//
// j5/d.java:218, hàm a() (xáo lại khi bế tắc), viết:
//     Random random = new Random(1L);
// Seed CỐ ĐỊNH. Hệ quả: mọi lần xáo lại, ở mọi máy, mọi màn, đều cho ra CÙNG
// một hoán vị của cùng một tập quân còn lại. Người chơi gặp thế bí lần thứ hai
// trong cùng một màn sẽ thấy bàn xếp y hệt lần trước.
//
// KHÔNG chép lại. Đây là lỗi kỹ thuật chứ không phải thiết kế: không có lý do
// nào để một game xáo bài lại muốn tất định, và bản thân hàm rải quân lúc vào
// màn (d.java:105) thì dùng Random() không seed — tức chính tác giả cũng không
// định làm vậy, chỉ là quên xoá seed debug.
//
// onRng() ở đây là LCG có seed để SCRIPT KIỂM THỬ chạy lại được y hệt. Lúc chơi
// thật thì truyền Math.random.
function onRng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
        // LCG Numerical Recipes. Cố ý KHÔNG dùng Math.imul: JSB build này không
        // có Math.imul (đã trả giá để biết). Nhân bằng phép nhân thường rồi lấy
        // dư 2^32 qua phép chia — với hằng số này tích lớn nhất ~2^63 vẫn nằm
        // trong dải chính xác của double cho phần dư cần lấy.
        s = (1664525 * s + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

function onShuffleArray(arr, rnd) {
    for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
}

// ── Object bàn ───────────────────────────────────────────────────────
//
// Mảng có VIỀN: (rows+2) x (cols+2). Viền luôn rỗng nên đường nối được phép đi
// vòng ra NGOÀI mép bàn — đó là luật cốt lõi của thể loại.
//   j5/d.java:107 -> new int[i13][i14] với i13 = H+2, i14 = I+2
//
// B.slots là danh sách chỉ số phẳng của các ô THUỘC MẶT NẠ. Giữ sẵn vì mọi việc
// (rải quân, xáo lại, vẽ khay) đều duyệt đúng tập đó; tính lại từ mặt nạ mỗi
// lần thì onShuffleUntilMove chạy 40 vòng sẽ quét lại vô ích 40 lần.

/** Chỉ số phẳng trong mảng có viền. r, c tính CẢ viền (ô thật là 1..rows/1..cols). */
function onIdx(B, r, c) { return r * B.pc + c; }

/** Bàn rỗng theo mặt nạ của một màn. Chưa có quân nào. */
function onNewBoard(def) {
    var B = {
        rows: def.rows,
        cols: def.cols,
        pr: def.rows + 2,
        pc: def.cols + 2,
        cells: def.cells,
        level: def.level,
        mask: def.mask,
        g: null,
        slots: [],
        mech: 'static',   // cơ chế dồn quân, đặt thật ở onSetMech bên dưới
        lanes: null
    };
    B.len = B.pr * B.pc;
    B.g = new Array(B.len);
    for (var i = 0; i < B.len; i++) B.g[i] = 0;
    for (var r = 0; r < def.rows; r++) {
        for (var c = 0; c < def.cols; c++) {
            if (def.mask[r].charAt(c) === '#') B.slots.push(onIdx(B, r + 1, c + 1));
        }
    }
    onSetMech(B, def.mech || 'static');
    return B;
}

/** Ô (r,c) có thuộc mặt nạ không? Dùng để vẽ khay nền, không dùng trong luật. */
function onInMask(B, r, c) {
    if (r < 1 || c < 1 || r > B.rows || c > B.cols) return false;
    return B.mask[r - 1].charAt(c - 1) === '#';
}

/**
 * Chia `pairs` cặp cho `types` loại sao cho MỌI LOẠI ĐỀU CÓ SỐ QUÂN CHẴN.
 *
 * Đây là ràng buộc sống còn của cả hệ thống màn. Chia theo cặp rồi mới nhân đôi
 * (thay vì chia thẳng số quân) làm cho tính chẵn thành ĐÚNG THEO XÂY DỰNG, không
 * cần kiểm lại: mỗi loại nhận k cặp -> 2k quân, luôn chẵn, và tổng luôn bằng
 * đúng số ô. Cách còn lại — rải quân rồi vá phần dư — là chỗ mà mọi bản clone
 * thể loại này đẻ ra bàn thừa một quân.
 *
 * Phần dư `pairs % types` phát cho các loại ĐẦU DANH SÁCH; danh sách loại đã
 * được xáo trước ở onDealLevel nên không có con vật nào bị thiên vị lâu dài.
 */
function onSplitPairs(pairs, types) {
    var base = Math.floor(pairs / types);
    var rem = pairs % types;
    var out = [];
    for (var i = 0; i < types; i++) out.push(base + (i < rem ? 1 : 0));
    return out;
}

/**
 * Rải quân cho một màn. Trả về object bàn ĐÃ BẢO ĐẢM CÓ NƯỚC ĐI.
 *
 * Bản gốc (j5/d.java:105-130) rải 36 loại x 4 quân vào 144 ô và KHÔNG kiểm gì
 * cả — nó chỉ phát hiện bế tắc sau cú chạm đầu tiên. Nghĩa là bản gốc mở ra bàn
 * chết được. Ở đây kiểm ngay lúc rải; lệch so với bản gốc, cố ý, và không đổi
 * luật chơi một chút nào.
 *
 * `typePool` là danh sách số hiệu ảnh dùng cho màn: xáo cả 36 rồi cắt lấy đầu,
 * nên màn 3 loại của lần chơi này khác màn 3 loại của lần trước — bàn ít loại
 * mà lần nào cũng đúng ba con vật đó thì 15 màn đầu trông y hệt nhau.
 */
function onDealLevel(level, rnd, mode) {
    rnd = rnd || Math.random;
    // mode là tham số THỨ BA chứ không phải thứ hai để không phải sửa chữ ký ở
    // mọi chỗ gọi cũ. Nó quyết cỡ bàn (xem ON_MODE_SPAN) nên đây là đường duy
    // nhất bàn thật được sinh ra — thiếu nó thì bốn độ khó lại vào chung một bàn.
    var def = onLevelDef(level, mode);
    var B = onNewBoard(def);

    var pool = [], i, t;
    for (i = 1; i <= ON_TYPES; i++) pool.push(i);
    onShuffleArray(pool, rnd);
    pool = pool.slice(0, def.types);

    var counts = onSplitPairs(def.pairs, def.types);
    var vals = [];
    for (t = 0; t < counts.length; t++) {
        for (i = 0; i < counts[t] * 2; i++) vals.push(pool[t]);
    }
    onShuffleArray(vals, rnd);
    for (i = 0; i < B.slots.length; i++) B.g[B.slots[i]] = vals[i];

    onShuffleUntilMove(B, rnd);
    B.def = def;
    return B;
}

/** Số quân còn trên bàn. */
function onRemaining(B) {
    var n = 0;
    for (var i = 0; i < B.slots.length; i++) if (B.g[B.slots[i]] !== 0) n++;
    return n;
}

// ── Tìm đường ────────────────────────────────────────────────────────
//
// ═══ ĐÂY LÀ PHẦN DỰNG LẠI, KHÔNG PHẢI PHẦN CHÉP ═══
//
// j5/a.java:352 `l(int,int,int,int)` là hàm tìm đường của bản gốc và nó KHÔNG
// decompile được (jadx: "Method dump skipped, instructions count: 846"). Máy này
// không có baksmali/apktool-smali, và thư mục decoded/ không có smali.
//
// Bốn thứ dựng lại nó, xếp theo độ chắc chắn:
//
//  1. GAMEPLAY-RULES.txt (bản dịch ngược sẵn có, đọc hết) mô tả rõ: tối đa 3
//     đoạn / 2 lần rẽ, mảng có viền để đi vòng ra ngoài.
//  2. j5/v.java onDraw() vẽ ĐÚNG BA drawLine: p1->c1, c1->c2, c2->p2. Ba đoạn
//     là ba đoạn, không hơn — đây là bằng chứng cứng nhất về hình dạng đường.
//  3. j5/a.java m():360-375 ĐỌC ĐƯỢC: nó quét các ô NẰM GIỮA hai đầu trên cùng
//     một hàng hoặc cùng một cột và đòi tất cả phải rỗng. Đó chính là kiểm tra
//     "đoạn thẳng thông" mà ba dạng còn lại đều dựa vào.
//  4. Luật chuẩn của thể loại (Shisen/Lianliankan/Onet), giống nhau ở mọi bản.
//
// LƯU Ý VỀ HÌNH DÁNG BÀN: ô nằm ngoài mặt nạ có giá trị 0, tức RỖNG, tức đường
// nối chui qua được. Đó là hành vi đúng và là lý do các hình có lỗ (frame, ring,
// spiral) lại DỄ hơn hình đặc cùng cỡ — cái lỗ là một hành lang.

/**
 * Hai ô cùng hàng (hoặc cùng cột) và mọi ô NẰM GIỮA chúng đều rỗng?
 * Hai ô trùng nhau -> true (khoảng giữa rỗng), người gọi phải tự loại.
 */
function onLineClear(B, r1, c1, r2, c2) {
    var g = B.g, i, lo, hi;
    if (r1 === r2) {
        lo = (c1 < c2 ? c1 : c2) + 1;
        hi = (c1 < c2 ? c2 : c1) - 1;
        for (i = lo; i <= hi; i++) if (g[onIdx(B, r1, i)] !== 0) return false;
        return true;
    }
    if (c1 === c2) {
        lo = (r1 < r2 ? r1 : r2) + 1;
        hi = (r1 < r2 ? r2 : r1) - 1;
        for (i = lo; i <= hi; i++) if (g[onIdx(B, i, c1)] !== 0) return false;
        return true;
    }
    return false;
}

/**
 * Đường nối giữa hai ô, hoặc null.
 *
 * Trả về mảng điểm {r,c} gồm cả hai đầu: 2 điểm (thẳng), 3 điểm (1 lần rẽ),
 * 4 điểm (2 lần rẽ). Đúng khớp ba drawLine của j5/v.java.
 *
 * KHÔNG kiểm hai ô có cùng LOẠI hay không — đó là việc của người gọi. Tách ra vì
 * hàm này còn được dùng để dò bế tắc, nơi loại đã lọc sẵn theo nhóm.
 */
function onFindPath(B, r1, c1, r2, c2) {
    if (r1 === r2 && c1 === c2) return null;
    var g = B.g;
    if (g[onIdx(B, r1, c1)] === 0 || g[onIdx(B, r2, c2)] === 0) return null;

    var r, c;

    // Dạng 1: 0 lần rẽ.
    if ((r1 === r2 || c1 === c2) && onLineClear(B, r1, c1, r2, c2)) {
        return [{ r: r1, c: c1 }, { r: r2, c: c2 }];
    }

    // Dạng 2: 1 lần rẽ. Chỉ có đúng hai điểm rẽ khả dĩ, và cả hai luôn nằm
    // TRONG bàn (không bao giờ ra viền) — đường 1 rẽ giữa hai ô trong bàn không
    // thể đi ra ngoài.
    if (r1 !== r2 && c1 !== c2) {
        if (g[onIdx(B, r1, c2)] === 0 &&
            onLineClear(B, r1, c1, r1, c2) && onLineClear(B, r1, c2, r2, c2)) {
            return [{ r: r1, c: c1 }, { r: r1, c: c2 }, { r: r2, c: c2 }];
        }
        if (g[onIdx(B, r2, c1)] === 0 &&
            onLineClear(B, r1, c1, r2, c1) && onLineClear(B, r2, c1, r2, c2)) {
            return [{ r: r1, c: c1 }, { r: r2, c: c1 }, { r: r2, c: c2 }];
        }
    }

    // Dạng 3: 2 lần rẽ, quét theo HÀNG (đường đi ngang qua hàng r).
    //
    // r chạy từ 0 tới rows+1 — hai giá trị đầu mút là VIỀN, và đó chính là cơ
    // chế cho phép đường vòng ra ngoài mép trên/dưới bàn. Bỏ r1 và r2 vì hai
    // hàng đó đã là dạng 1 rẽ ở trên.
    for (r = 0; r <= B.rows + 1; r++) {
        if (r === r1 || r === r2) continue;
        if (g[onIdx(B, r, c1)] !== 0 || g[onIdx(B, r, c2)] !== 0) continue;
        if (onLineClear(B, r1, c1, r, c1) &&
            onLineClear(B, r, c1, r, c2) &&
            onLineClear(B, r, c2, r2, c2)) {
            return [{ r: r1, c: c1 }, { r: r, c: c1 }, { r: r, c: c2 }, { r: r2, c: c2 }];
        }
    }

    // Dạng 4: 2 lần rẽ, quét theo CỘT (đường đi dọc qua cột c). Viền trái/phải.
    for (c = 0; c <= B.cols + 1; c++) {
        if (c === c1 || c === c2) continue;
        if (g[onIdx(B, r1, c)] !== 0 || g[onIdx(B, r2, c)] !== 0) continue;
        if (onLineClear(B, r1, c1, r1, c) &&
            onLineClear(B, r1, c, r2, c) &&
            onLineClear(B, r2, c, r2, c2)) {
            return [{ r: r1, c: c1 }, { r: r1, c: c }, { r: r2, c: c }, { r: r2, c: c2 }];
        }
    }

    return null;
}

/** Hai ô ăn được nhau? (cùng loại + có đường). Trả đường hoặc null. */
function onMatch(B, r1, c1, r2, c2) {
    var a = B.g[onIdx(B, r1, c1)], b = B.g[onIdx(B, r2, c2)];
    if (a === 0 || a !== b) return null;
    return onFindPath(B, r1, c1, r2, c2);
}

/**
 * Tìm MỘT cặp ăn được trên bàn. Trả { a:{r,c}, b:{r,c}, path:[...] } hoặc null.
 *
 * Đây là hai việc trong một, đúng như bản gốc: j5/a.java n():377-420 vừa là hàm
 * GỢI Ý vừa là hàm DÒ BẾ TẮC — nó quét mọi cặp chỉ số và trả về [đường, cặp]
 * hoặc null. null nghĩa là bế tắc, và bản gốc gọi a() để xáo lại.
 *
 * Bản gốc quét O(n^2) thẳng trên toàn bàn. Ở đây gom theo LOẠI trước rồi mới
 * ghép đôi trong từng nhóm: cùng kết quả, nhưng nhóm nhỏ nên số lần gọi
 * onFindPath tụt hàng chục lần. Việc này chạy sau MỖI lần ăn cặp, trên máy yếu
 * thì khác biệt đó là thật.
 */
function onFindPair(B) {
    var groups = {}, i, j, v, list, k, r, c;
    for (k = 0; k < B.slots.length; k++) {
        v = B.g[B.slots[k]];
        if (v === 0) continue;
        r = Math.floor(B.slots[k] / B.pc);
        c = B.slots[k] - r * B.pc;
        if (!groups[v]) groups[v] = [];
        groups[v].push({ r: r, c: c });
    }
    for (v in groups) {
        if (!groups.hasOwnProperty(v)) continue;
        list = groups[v];
        for (i = 0; i < list.length; i++) {
            for (j = i + 1; j < list.length; j++) {
                var p = onFindPath(B, list[i].r, list[i].c, list[j].r, list[j].c);
                if (p) return { a: list[i], b: list[j], path: p };
            }
        }
    }
    return null;
}

/** Bàn còn nước đi? Chỉ là cách gọi khác của onFindPair, cho đọc code dễ hơn. */
function onHasMove(B) { return onFindPair(B) !== null; }

/** Gỡ một cặp khỏi bàn. Không kiểm tra gì — người gọi đã có đường rồi. */
function onRemovePair(B, r1, c1, r2, c2) {
    B.g[onIdx(B, r1, c1)] = 0;
    B.g[onIdx(B, r2, c2)] = 0;
}

// ── Xáo lại ──────────────────────────────────────────────────────────

/**
 * Xáo lại các quân CÒN LẠI vào đúng các Ô ĐANG CÓ QUÂN.
 *
 * Giữ nguyên hình dáng của bàn (ô nào trống vẫn trống) — bản gốc cũng vậy
 * (j5/d.java a():218 gom giá trị khác 0 rồi phát lại vào chính các ô đó). Nếu
 * xáo cả vị trí thì người chơi mất luôn cảm giác "mình đã ăn được đến đâu", và
 * ở clone này còn tệ hơn: hình trái tim ăn dở sẽ tự đầy lại thành trái tim
 * nguyên, tức mất luôn cái hình dáng vốn là điểm chính của màn.
 *
 * KHÁC bản gốc đúng một chỗ: rnd truyền vào từ ngoài, không phải new Random(1L).
 * Xem chú thích ở onRng().
 */
function onShuffleGrid(B, rnd) {
    rnd = rnd || Math.random;
    var used = [], vals = [], i, k;
    for (i = 0; i < B.slots.length; i++) {
        k = B.slots[i];
        if (B.g[k] !== 0) { used.push(k); vals.push(B.g[k]); }
    }
    onShuffleArray(vals, rnd);
    for (i = 0; i < used.length; i++) B.g[used[i]] = vals[i];
    return B;
}

/**
 * Xáo cho tới khi bàn có nước đi. Trả số lần đã xáo (0 = vốn đã có nước).
 *
 * Vì sao phải có TRẦN: về lý thuyết một thế còn 2 quân cùng loại bị kẹt... không
 * tồn tại (2 quân cuối luôn ăn được nhau vì mọi ô khác đã rỗng). Nhưng vòng
 * while không trần trong một game là một cách treo máy chờ xảy ra. 40 lần là
 * thừa sức: xác suất một hoán vị ngẫu nhiên của >= 4 quân không có nước đi nào
 * đã rất nhỏ, 40 lần liên tiếp thì thực tế bằng 0.
 */
function onShuffleUntilMove(B, rnd, maxTries) {
    var n = 0, lim = maxTries || 40;
    while (!onHasMove(B) && n < lim) { onShuffleGrid(B, rnd); n++; }
    return n;
}

// ═════════════════════════════════════════════════════════════════════
// CƠ CHẾ MÀN: QUÂN DỒN SAU MỖI LẦN ĂN CẶP (31/10)
// ═════════════════════════════════════════════════════════════════════
//
// Chủ dự án: "thêm level quân rơi, dịch hàng như mấy game cùng thể loại cho
// phong phú". Pikachu / Onet cổ điển có đúng bộ luật này: sau mỗi cặp ăn được,
// quân còn lại trượt về một phía nên chỗ trống dồn lại, đường nối cũ mất và
// đường nối mới mở ra — người chơi phải đọc lại bàn sau MỖI nước.
//
// ═══ LÀN (LANE): CÁCH DUY NHẤT MÔ TẢ MỌI LUẬT BẰNG MỘT PHÉP TÍNH ═══
//
// Mọi luật dưới đây đều quy về một việc: chia các ô mặt nạ thành những LÀN, mỗi
// làn là một dãy ô liền nhau trên cùng hàng hoặc cùng cột, xếp từ ĐÁY (nơi quân
// dồn về) ra xa. Dồn quân = trong từng làn, gom các quân khác 0 về đầu làn, giữ
// nguyên thứ tự. onMechLanes() dựng làn MỘT LẦN lúc vào màn (B.lanes), còn
// onApplyMech() chỉ chạy phép gom — sau mỗi cặp, trên máy yếu, đúng chỗ cần rẻ.
//
// Làn bị CẮT ở ô ngoài mặt nạ: bàn hình trái tim / vòng / xoắn ốc có lỗ, quân
// rơi tới mép lỗ thì dừng chứ không "bay qua" khoảng đen — lỗ là sàn. Hệ quả là
// hình nhiều lỗ thì luật dồn ít tác dụng (làn ngắn), hình đặc thì tác dụng đủ.
// Làn một ô bỏ qua luôn vì không có gì để dồn.
//
// Tách đôi (split) và chụm giữa (join) chia bàn làm hai nửa ở mid = floor(n/2):
// nửa đầu là 1..mid, nửa sau mid+1..n. Bàn lẻ hàng (9 hàng của bản gốc) thì nửa
// trên 4 hàng, nửa dưới 5 — lệch nửa hàng, mắt không đọc ra, và tất định.
//
// So le (zip): hàng lẻ dạt trái, hàng chẵn dạt phải (hoặc cột lẻ lên, cột chẵn
// xuống) — là biến thể "dịch hàng" anh nhắc tới, hai hàng cạnh nhau chạy ngược
// chiều nên quân cùng loại cứ trôi qua nhau.
//
// `tm` là hệ số NHÂN vào đồng hồ của màn (xem onLevelTime): bàn động thì mọi cặp
// đã nhắm trước có thể mất sau nước đi kế, nên tốn thêm thời gian đọc lại bàn.
// 8-15% là phần bù, không phải phần thưởng.
//
// Chuỗi `banner` là biển báo đầu màn, THUẦN ASCII (font nhúng chỉ có glyph
// ASCII) và ngắn hơn 21 ký tự để tấm biển cỡ 30 còn lọt bàn ở máy 4:3. `name`
// ghép sau 'BOSS: ' / 'FINAL: ' ở màn trùm (onLevelDef) nên phải <= 13 ký tự.
//
// ═══ SÁU LUẬT MỚI (01/11), VẪN CHỈ LÀ LÀN + GOM ═══
//   seq   — ĐỔI HƯỚNG GIỮA VÁN: chạy luật seq[0], cứ mỗi B.every cặp ăn được thì
//           sang luật kế trong seq (vòng lại), lớp chơi hiện biển của luật mới
//           (B.mechSay). B.every = số cặp / ON_MECH_SWITCHES, tối thiểu 3 — tức
//           ván nào cũng đổi ~5 lần, bàn nhỏ hay to như nhau.
//             sway : trái <-> phải  (dây leo đung đưa — Rừng)
//             tide : xuống <-> lên  (thuỷ triều — Biển)
//             turn : xuống -> trái -> lên -> phải  (xoáy nước — Biển, Kẹo)
//   combo — GHÉP HAI PHÉP DỒN trong cùng một nước: gom theo làn của combo[0] rồi
//           gom tiếp theo combo[1]; lớp chơi nhận một danh sách {from,to} gộp (mỗi
//           quân trượt thẳng từ chỗ cũ tới chỗ cuối).
//             corner : rơi rồi dạt trái -> dồn về góc dưới-trái (đống rơm — Trại)
//             spread : tách ngang rồi tách dọc -> văng ra 4 góc (kéo kẹo — Kẹo)
//             pack   : chụm ngang rồi chụm dọc -> nén vào giữa (nén kẹo — Kẹo)
// Hệ số tm: đổi hướng / ghép = đọc lại bàn nhiều hơn một luật đơn (1,12-1,18).
// heavy: luật gom chặt cả bàn (đo bằng onet-sim: >= ~0,5 lần tự xáo / ván) — rơi
// trúng chữ nhật đặc thì onModePlan đổi sang hình cùng cỡ có hành lang nếu có.
var ON_MECHS = [
    { id: 'static',  name: 'STATIC',     banner: '',                     tm: 1.00 },
    { id: 'down',    name: 'FALL DOWN',  banner: 'TILES FALL DOWN!',     tm: 1.08 },
    { id: 'up',      name: 'RISE UP',    banner: 'TILES RISE UP!',       tm: 1.08 },
    { id: 'left',    name: 'SLIDE LEFT', banner: 'TILES SLIDE LEFT!',    tm: 1.08 },
    { id: 'right',   name: 'SLIDE RIGHT',banner: 'TILES SLIDE RIGHT!',   tm: 1.08 },
    { id: 'split_h', name: 'SPLIT',      banner: 'TILES SPLIT APART!',   tm: 1.12 },
    { id: 'join_h',  name: 'JOIN',       banner: 'TILES JOIN CENTER!',   tm: 1.12, heavy: 1 },
    { id: 'split_v', name: 'SPLIT UP-DN',banner: 'TILES SPLIT UP-DOWN!', tm: 1.12 },
    { id: 'join_v',  name: 'JOIN MIDDLE',banner: 'TILES MEET MIDDLE!',   tm: 1.12 },
    { id: 'zip_h',   name: 'ROWS ZIGZAG',banner: 'ROWS ZIGZAG!',         tm: 1.15 },
    { id: 'zip_v',   name: 'COLS ZIGZAG',banner: 'COLUMNS ZIGZAG!',      tm: 1.15 },
    { id: 'sway',    name: 'SIDE SWAY',    banner: 'SWAY LEFT-RIGHT!',    tm: 1.12, heavy: 1, seq: ['left', 'right'] },
    { id: 'tide',    name: 'TIDE UP-DOWN', banner: 'TIDE: UP AND DOWN!',  tm: 1.12, heavy: 1, seq: ['down', 'up'] },
    { id: 'turn',    name: 'GRAVITY TURNS',banner: 'GRAVITY ROTATES!',    tm: 1.18, heavy: 1, seq: ['down', 'left', 'up', 'right'] },
    { id: 'corner',  name: 'TO THE CORNER',banner: 'TILES TO CORNER!',    tm: 1.15, heavy: 1, combo: ['down', 'left'] },
    { id: 'spread',  name: 'TO 4 CORNERS', banner: 'TILES TO 4 CORNERS!', tm: 1.15, combo: ['split_h', 'split_v'] },
    { id: 'pack',    name: 'PACK CENTER',  banner: 'TILES PACK CENTER!',  tm: 1.15, heavy: 1, combo: ['join_h', 'join_v'] }
];

/** Luật seq đổi hướng ~mấy lần một ván (B.every = cặp / số này). */
var ON_MECH_SWITCHES = 6;
/** ... nhưng không đổi dày hơn 3 cặp một lần (bàn nhỏ VE). */
var ON_MECH_EVERY_MIN = 3;
/** Biển báo đổi hướng giữa ván: ngắn hơn biển đầu màn, người chơi đang chơi dở. */
var ON_MECH_SWITCH_SEC = 1.0;

/** Dòng ON_MECHS theo id; id lạ -> static (không bao giờ null, lớp chơi khỏi kiểm). */
function onMechDef(id) {
    for (var i = 0; i < ON_MECHS.length; i++) if (ON_MECHS[i].id === id) return ON_MECHS[i];
    return ON_MECHS[0];
}

// ═══ LỊCH CƠ CHẾ 100 MÀN — CHUNG CHO CẢ BỐN ĐỘ KHÓ (01/11) ═══
//
// Chung vì người chơi có thể vào thẳng HARD mà chưa chơi VE: dãy "ra mắt từng
// luật" phải có ở mọi độ khó. Độ khó khác nhau ở cỡ bàn / số loại / đồng hồ, không
// ở lịch này.
//
// Mỗi thế giới theo khuôn ON_WORLD_PLAN: màn 1 mở theme (tĩnh), 2 ôn một luật cũ,
// 3-4 ra mắt luật đặc trưng, 8/13/19 thở (tĩnh), 12 (và 20 ở Biển) ra mắt luật
// MỚI, 25 trùm = luật khó nhất của thế giới trên bàn to nhất. Luật nào cũng ra
// mắt ở một màn thường (bàn chưa to) trước khi lên trùm; không hai màn liền nhau
// cùng luật động (onValidateLevels soát).
//
//   RỪNG  1-25 : trọng lực 4 hướng (3 rơi, 4 dâng, 5 trái, 6 phải); 12 sway; trùm sway.
//   TRẠI 26-50 : hàng rào — 28/29 tách/chụm ngang, 31/32 tách/chụm dọc; 37 corner;
//                trùm corner.
//   BIỂN 51-75 : sóng — 53/54 so le hàng/cột; 62 tide; 70 turn; trùm turn.
//   KẸO 76-100 : kéo/nén kẹo — 78 spread, 79 pack, rồi trộn MỌI luật; trùm cuối
//                turn trên bàn to nhất (HARD = bàn 9x16 gốc). pack chỉ 3 lần (79 /
//                87 / 93): nó gom chặt nhất, trên bàn to tự xáo 2-4 lần / ván (sim).
var ON_MECH_PLAN = [
    // RỪNG 1-25
    'static', 'static', 'down',   'up',     'left',      //  1- 5
    'right',  'down',   'static', 'up',     'left',      //  6-10
    'right',  'sway',   'static', 'down',   'left',      // 11-15
    'sway',   'up',     'right',  'static', 'sway',      // 16-20
    'down',   'left',   'up',     'right',  'sway',      // 21-25 (trùm)
    // TRẠI 26-50
    'static', 'down',   'split_h','join_h', 'left',      // 26-30
    'split_v','join_v', 'static', 'split_h','up',        // 31-35
    'join_v', 'corner', 'static', 'join_h', 'sway',      // 36-40
    'split_v','corner', 'right',  'static', 'join_v',    // 41-45
    'split_h','corner', 'join_h', 'split_v','corner',    // 46-50 (trùm)
    // BIỂN 51-75
    'static', 'up',     'zip_h',  'zip_v',  'down',      // 51-55
    'zip_h',  'split_h','static', 'zip_v',  'join_v',    // 56-60
    'zip_h',  'tide',   'static', 'zip_v',  'corner',    // 61-65
    'tide',   'zip_h',  'sway',   'static', 'turn',      // 66-70
    'zip_v',  'tide',   'turn',   'zip_h',  'turn',      // 71-75 (trùm)
    // KẸO 76-100
    'static', 'sway',   'spread', 'pack',   'tide',      // 76-80
    'spread', 'corner', 'static', 'zip_h',  'spread',    // 81-85
    'turn',   'pack',   'static', 'zip_v',  'spread',    // 86-90
    'corner', 'tide',   'pack',   'static', 'sway',      // 91-95
    'turn',   'spread', 'corner', 'zip_h',  'turn'       // 96-100 (trùm cuối)
];

/** id cơ chế của màn `level` (kẹp 1..ON_LEVEL_COUNT). */
function onLevelMech(level) {
    if (level < 1) level = 1;
    if (level > ON_LEVEL_COUNT) level = ON_LEVEL_COUNT;
    return ON_MECH_PLAN[level - 1] || 'static';
}

/**
 * Nối các ô của một "đường đi" (walk) vào danh sách làn, CẮT ở ô ngoài mặt nạ.
 * walk là mảng [r, c] đi từ đáy ra xa. Làn dưới 2 ô không đưa vào.
 */
function onWalkLanes(B, walk, out) {
    var lane = [], i;
    for (i = 0; i < walk.length; i++) {
        if (onInMask(B, walk[i][0], walk[i][1])) lane.push(onIdx(B, walk[i][0], walk[i][1]));
        else { if (lane.length > 1) out.push(lane); lane = []; }
    }
    if (lane.length > 1) out.push(lane);
}

/** Dãy ô trên một cột `c` từ hàng r0 tới r1 (cả hai đầu, đi theo chiều r0 -> r1). */
function onColWalk(c, r0, r1) {
    var w = [], step = (r0 <= r1) ? 1 : -1, r;
    for (r = r0; r !== r1 + step; r += step) w.push([r, c]);
    return w;
}

/** Dãy ô trên một hàng `r` từ cột c0 tới c1. */
function onRowWalk(r, c0, c1) {
    var w = [], step = (c0 <= c1) ? 1 : -1, c;
    for (c = c0; c !== c1 + step; c += step) w.push([r, c]);
    return w;
}

/**
 * Dựng toàn bộ làn của bàn B theo cơ chế `mech`. Mỗi ô mặt nạ nằm trong ĐÚNG MỘT
 * làn (hoặc không làn nào nếu nó đứng một mình) — script kiểm thử soát điều này
 * trên mọi mặt nạ x mọi cơ chế, vì một ô rơi vào hai làn là quân bị nhân đôi.
 */
function onMechLanes(B, mech) {
    var out = [], R = B.rows, C = B.cols, mr = Math.floor(R / 2), mc = Math.floor(C / 2), r, c;
    if (mech === 'down') {
        for (c = 1; c <= C; c++) onWalkLanes(B, onColWalk(c, R, 1), out);
    } else if (mech === 'up') {
        for (c = 1; c <= C; c++) onWalkLanes(B, onColWalk(c, 1, R), out);
    } else if (mech === 'left') {
        for (r = 1; r <= R; r++) onWalkLanes(B, onRowWalk(r, 1, C), out);
    } else if (mech === 'right') {
        for (r = 1; r <= R; r++) onWalkLanes(B, onRowWalk(r, C, 1), out);
    } else if (mech === 'split_h') {
        // nửa trái dạt về cột 1, nửa phải dạt về cột C
        for (r = 1; r <= R; r++) {
            onWalkLanes(B, onRowWalk(r, 1, mc), out);
            onWalkLanes(B, onRowWalk(r, C, mc + 1), out);
        }
    } else if (mech === 'join_h') {
        // nửa trái chụm về cột mc, nửa phải chụm về cột mc+1
        for (r = 1; r <= R; r++) {
            onWalkLanes(B, onRowWalk(r, mc, 1), out);
            onWalkLanes(B, onRowWalk(r, mc + 1, C), out);
        }
    } else if (mech === 'split_v') {
        for (c = 1; c <= C; c++) {
            onWalkLanes(B, onColWalk(c, 1, mr), out);
            onWalkLanes(B, onColWalk(c, R, mr + 1), out);
        }
    } else if (mech === 'join_v') {
        for (c = 1; c <= C; c++) {
            onWalkLanes(B, onColWalk(c, mr, 1), out);
            onWalkLanes(B, onColWalk(c, mr + 1, R), out);
        }
    } else if (mech === 'zip_h') {
        for (r = 1; r <= R; r++) {
            onWalkLanes(B, (r % 2) ? onRowWalk(r, 1, C) : onRowWalk(r, C, 1), out);
        }
    } else if (mech === 'zip_v') {
        for (c = 1; c <= C; c++) {
            onWalkLanes(B, (c % 2) ? onColWalk(c, 1, R) : onColWalk(c, R, 1), out);
        }
    }
    // 'static' và id lạ: không làn nào -> onApplyMech không làm gì.
    return out;
}

/**
 * Đặt cơ chế cho bàn và dựng lại làn. Gọi ở onNewBoard; script kiểm thử gọi để thử mọi cơ chế.
 *
 * B.phases = các bộ làn chạy LẦN LƯỢT trong một nước (luật đơn: 1 bộ; combo: 2 bộ).
 * B.lanes  = bộ làn chạy SAU CÙNG (sau khi dồn, mọi làn của bộ này đã gom hết —
 *            script kiểm thử soát điều đó trên B.lanes).
 * B.seq / B.every / B.cyc / B.taken: trạng thái luật đổi hướng giữa ván.
 * B.mechSay: onApplyMech đặt chuỗi biển báo khi vừa đổi hướng; lớp chơi hiện rồi xoá.
 */
function onSetMech(B, mech) {
    var d = onMechDef(mech), parts, i;
    B.mech = mech || 'static';
    B.seq = d.seq || null;
    B.cyc = 0;
    B.taken = 0;
    B.mechSay = '';
    B.every = B.seq ? Math.max(ON_MECH_EVERY_MIN, Math.round(B.cells / 2 / ON_MECH_SWITCHES)) : 0;
    parts = d.combo || (B.seq ? [B.seq[0]] : [B.mech]);
    B.phases = [];
    for (i = 0; i < parts.length; i++) B.phases.push(onMechLanes(B, parts[i]));
    B.lanes = B.phases[B.phases.length - 1];
    return B;
}

/**
 * Dồn quân theo luật của bàn. SỬA THẲNG B.g, trả danh sách nước đi
 * [{from, to, v}] (chỉ số phẳng) để lớp chơi trượt sprite — rỗng là không có gì
 * nhúc nhích. Gọi ĐÚNG MỘT LẦN sau mỗi cặp ăn được (bộ đếm đổi hướng đếm ở đây).
 *
 * Luật đổi hướng (seq): cứ đủ B.every cặp thì dựng lại làn theo luật kế rồi mới
 * gom — người chơi thấy quân trượt theo hướng mới ngay ở nước đổi.
 *
 * Combo: gom lần lượt từng bộ làn, theo dõi mỗi quân đi từ ĐÂU (org[ô hiện tại]
 * = ô gốc) để trả một danh sách gộp: mỗi quân một nước, từ ô gốc tới ô cuối.
 * Quân đi rồi quay về đúng chỗ cũ thì không có nước. Gốc và đích đều không trùng
 * nhau (mỗi quân một gốc, mỗi ô một quân) — đúng điều _slideTiles cần.
 */
function onApplyMech(B) {
    var moves, org, p, i, m, tmp, o, k;
    if (!B.phases || !B.phases.length) return [];
    if (B.seq && B.every) {
        B.taken++;
        if (B.taken % B.every === 0) {
            B.cyc = (B.cyc + 1) % B.seq.length;
            B.phases = [onMechLanes(B, B.seq[B.cyc])];
            B.lanes = B.phases[0];
            B.mechSay = onMechDef(B.seq[B.cyc]).banner;
        }
    }
    if (B.phases.length === 1) return onGatherLanes(B, B.phases[0]);
    org = [];
    for (p = 0; p < B.phases.length; p++) {
        moves = onGatherLanes(B, B.phases[p]);
        tmp = [];
        for (i = 0; i < moves.length; i++) {
            m = moves[i];
            o = (org[m.from] !== undefined) ? org[m.from] : m.from;
            tmp.push(m.to, o);
        }
        for (i = 0; i < moves.length; i++) org[moves[i].from] = undefined;
        for (i = 0; i < tmp.length; i += 2) org[tmp[i]] = tmp[i + 1];
    }
    moves = [];
    for (k = 0; k < org.length; k++) {
        if (org[k] !== undefined && org[k] !== k) moves.push({ from: org[k], to: k, v: B.g[k] });
    }
    return moves;
}

/**
 * Gom quân của MỘT bộ làn. Gom ổn định trong từng làn: i chạy từ đáy ra, k là ô
 * trống gần đáy nhất; vì k <= i luôn, ghi vào lane[k] rồi xoá lane[i] không bao
 * giờ đè lên quân chưa duyệt. Các làn rời nhau nên thứ tự làn không quan trọng.
 */
function onGatherLanes(B, lanes) {
    var moves = [], g = B.g, li, i, k, lane, v;
    if (!lanes) return moves;
    for (li = 0; li < lanes.length; li++) {
        lane = lanes[li];
        k = 0;
        for (i = 0; i < lane.length; i++) {
            v = g[lane[i]];
            if (v === 0) continue;
            if (i !== k) {
                g[lane[k]] = v;
                g[lane[i]] = 0;
                moves.push({ from: lane[i], to: lane[k], v: v });
            }
            k++;
        }
    }
    return moves;
}

/**
 * Các luật đơn tạo nên luật của bàn (combo -> 2, seq -> 2-4, luật đơn -> 1), mỗi
 * cái kèm bộ làn của nó. Cho onMechCheck và onValidateLevels.
 */
function onMechSets(B) {
    var d = onMechDef(B.mech), parts = d.combo || d.seq || [B.mech], out = [], i;
    for (i = 0; i < parts.length; i++) out.push({ id: parts[i], lanes: onMechLanes(B, parts[i]) });
    return out;
}

/**
 * Soát làn của bàn, TỪNG luật đơn một (combo / seq soát mọi luật con): mỗi ô mặt
 * nạ nằm trong tối đa MỘT làn của một bộ, mọi ô trong làn đều thuộc mặt nạ, hai
 * ô liên tiếp trong làn kề nhau trên cùng hàng/cột. Trả chuỗi lỗi, rỗng là sạch.
 * Dành cho script kiểm thử; game không gọi.
 */
function onMechCheck(B) {
    if (!B.lanes || !B.phases) return 'khong co lanes';
    var sets = onMechSets(B), i, e;
    for (i = 0; i < sets.length; i++) {
        e = onLaneCheck(B, sets[i].lanes);
        if (e) return sets[i].id + ': ' + e;
    }
    return '';
}

/** Soát một bộ làn (xem onMechCheck). */
function onLaneCheck(B, lanes) {
    var seen = {}, li, i, lane, a, b, ra, ca, rb, cb;
    for (li = 0; li < lanes.length; li++) {
        lane = lanes[li];
        if (lane.length < 2) return 'lan ' + li + ' ngan hon 2 o';
        for (i = 0; i < lane.length; i++) {
            a = lane[i];
            ra = Math.floor(a / B.pc); ca = a - ra * B.pc;
            if (!onInMask(B, ra, ca)) return 'lan ' + li + ' co o ngoai mat na ' + ra + ',' + ca;
            if (seen[a]) return 'o ' + ra + ',' + ca + ' nam trong hai lan';
            seen[a] = 1;
            if (i > 0) {
                b = lane[i - 1];
                rb = Math.floor(b / B.pc); cb = b - rb * B.pc;
                if (Math.abs(ra - rb) + Math.abs(ca - cb) !== 1) return 'lan ' + li + ' khong lien o ' + i;
            }
        }
    }
    return '';
}

/** Thời lượng trượt của quân sau mỗi nước (giây). Chạm vào bàn bị khoá đúng bằng ấy. */
var ON_MOVE_SEC = 0.18;
/** Biển báo luật đầu màn hiện bao lâu. Dài hơn biển SHUFFLED (1,2 s) vì câu dài hơn và phải đọc. */
var ON_MECH_BANNER_SEC = 1.8;

// ── Thời gian một màn ────────────────────────────────────────────────
//
// ═══ CÓ. BẢN GỐC CÓ THỜI GIAN RIÊNG CHO TỪNG MÀN ═══
//
// Chủ dự án hỏi thẳng: "review lại bản gốc xem có thời gian từng level ko".
// Câu trả lời là CÓ, và đây là chỗ nó nằm — mất công tìm vì R8 đã ném hàm này
// ra khỏi package của game:
//
//   java-src/sources/com/google/android/gms/internal/measurement/i3.java:798
//   public static int s(int mode, int level)   // trả về SỐ GIÂY
//
// GameActivity.java:1090 gọi `i3.s(this.F, this.K) * 10` rồi đặt làm max cho
// ProgressBar — nhân 10 vì thanh của nó đếm bằng ĐỀ-XI-GIÂY, không phải giây.
//
// Bốn đường cong đọc được từ i3.s (bản gốc màn nào cũng 72 cặp, nên chia 72 ra
// được số giây/cặp để so với mình):
//
//   độ khó 1 VERY EASY : màn 1-2 = 600s, rồi tụt dần, bão hoà 290s từ màn 71
//                        -> 8,33 giây/cặp xuống 4,03
//   độ khó 2 EASY      : 490s (màn 1) -> 460-(lv-9)*3 -> bão hoà 270s từ màn 71
//                        -> 6,81 giây/cặp xuống 3,75
//   độ khó 3 MEDIUM    : 160-lv, bão hoà 55s từ màn 100   -> 2,21 xuống 0,76
//   độ khó 4 HARD      : 150-lv, bão hoà 45s từ màn 100   -> 2,07 xuống 0,63
//
// ═══ VÌ SAO VẪN KHÔNG CHÉP THẲNG BẢNG ĐÓ ═══
// Bảng của bản gốc ĐÚNG với bản gốc vì bản gốc màn nào cũng đủ 72 cặp. Ở clone
// này màn 1 chỉ có 4 CẶP: cho 600 giây để ăn 4 cặp là biến màn mở đầu thành trò
// đùa, và cái đồng hồ nằm đó 9 phút không nhúc nhích dạy người chơi rằng thời
// gian trong game này không quan trọng — hỏng luôn 59 màn còn lại.
//
// ═══ SỬA GÌ CHO CHUYỆN "HƠI NHANH" ═══
// Chủ dự án báo game chạy hơi nhanh. Soi lại công thức cũ thì lỗi không nằm ở
// số giây/cặp (độ khó 1 cũ là 8,0 xuống 4,0, gần như trùng khít 8,33 xuống 4,03
// của bản gốc) mà nằm ở chỗ THIẾU HẲN MỘT SỐ HẠNG:
//
//   Công thức cũ = số cặp x giây/cặp. Không có gì khác.
//
// Tức nó ngầm cho rằng chi phí chơi tỉ lệ thuần với số cặp. Sai. Vào màn còn
// một khoản CỐ ĐỊNH không co theo cỡ bàn: đọc bàn, tìm con đầu tiên, quen mắt
// với bộ icon. Bản gốc không lộ ra khoản này vì bàn nó không bao giờ đổi cỡ, và
// vì nó KHÔNG BAO GIỜ cho dưới 290 giây. Còn công thức cũ ở đây cho màn 1 độ
// khó 1 đúng 32 giây, màn 1 độ khó 4 rơi xuống sàn 30 giây. Ba mươi giây kể cả
// đồng hồ chưa chạy đã hết một phần ba vì còn đang nhìn.
//
// Nên thêm ON_TIME_BASE: một khoản cố định cộng vào mọi màn, và nâng sàn.
//
//   thời gian = ON_TIME_BASE + số_cặp x giây/cặp
//
// ═══ ĐÃ CÂN LẠI SAU KHI ĐỘ KHÓ ĐỔI CỠ BÀN ═══
//
// Bảng cũ để HARD chỉ được 1,90 giây/cặp so với 4,44 của VERY EASY — chênh 2,3
// lần. Hồi đó đúng, vì bốn chế độ chơi CÙNG một bàn nên đồng hồ là trục khó duy
// nhất. Từ khi có ON_MODE_SPAN thì HARD đã tự mang bàn to gấp 2-3,6 lần rồi;
// giữ nguyên bảng cũ là phạt hai lần trên cùng một lựa chọn, và HARD thành bất
// khả chứ không thành khó.
//
// Nên độ dốc giữa bốn chế độ được ép phẳng lại: chênh giây/cặp giờ chỉ còn ~1,3
// lần, phần khó còn lại nằm ở SỐ Ô và SỐ LOẠI.
//
// ═══ SIẾT LẠI 31/10: "MẤY VÒNG ĐẦU DỄ QUÁ" ═══
// Bảng cũ cho VE màn 1 tới 9,2 giây/cặp — bàn 4 cặp ngồi chơi 57 giây, đồng hồ
// không nhúc nhích. Giờ màn 1 đã là 12-24 cặp (xem ON_MODE_SPAN) nên phần "đọc
// bàn" đã có ON_TIME_BASE lo, còn giây/cặp hạ về mức một người chơi trung bình
// (2,5-3 giây một cặp) xong màn với khoảng NỬA đồng hồ còn lại — tức đúng mốc 3
// sao của onStars, chứ không phải 3 sao cho không. Đọc bằng giây trên mỗi Ô:
//
//     màn   1 :  VE 3,3  EASY 3,0  MED 2,7  HARD 2,3   (giây/ô)
//     màn 100 :  VE 2,4  EASY 2,0  MED 1,8  HARD 1,5   (chưa nhân tm)
//
// Thang giảm đều theo cả hai chiều, không có bậc nào rơi vực. Cộng thêm hệ số
// của cơ chế màn (ON_MECHS.tm, +8..18%) ở những màn quân dồn.
//
// ═══ 100 MÀN (01/11): GIÂY/CẶP ĐỌC onLevelPos ═══
// s -> e chạy theo vị trí răng cưa onLevelPos() chứ không theo số màn thẳng: màn
// mở thế giới / màn thở được tay rộng lại (giây/cặp cao hơn trùm trước), trùm là
// chặt nhất thế giới. Hai đầu mút (màn 1, màn 100) giữ đúng số của bản 60 màn.
//
// ═══ CÒN NEO VÀO BẢN GỐC KHÔNG? ═══
// Chỗ duy nhất còn so trực tiếp được là HARD màn 100 — đúng bàn 144 ô của bản
// gốc. Ở đó bản gốc cho 340s (dễ nhất) tới 90s (khó nhất); mình cho 222s x tm của
// luật trùm cuối. Vẫn nằm trong dải của bản gốc và vẫn CỐ Ý rộng tay, đúng lý do
// cũ: MEDIUM/HARD ở đây là lựa chọn của người mới, phải là một cái thang chứ
// không phải bức tường.
var ON_MODE_SPP = [
    { s: 5.0, e: 4.2 },   // VERY EASY -> màn 1: 12 cặp =  80s | đỉnh: 32 cặp = 154s (x tm)
    { s: 4.6, e: 3.6 },   // EASY      -> màn 1: 14 cặp =  84s | đỉnh: 43 cặp = 175s
    { s: 4.2, e: 3.2 },   // MEDIUM    -> màn 1: 18 cặp =  96s | đỉnh: 56 cặp = 199s
    { s: 3.8, e: 2.8 }    // HARD      -> màn 1: 24 cặp = 111s | đỉnh: 72 cặp = 222s
];

/** Giây cố định cộng vào mọi màn: đọc bàn + tìm con đầu tiên. Không co theo cỡ bàn. */
var ON_TIME_BASE = 20;

/**
 * Sàn tuyệt đối. Nâng 30 -> 45 vì 30 giây ở màn nhỏ độ khó HARD là chưa kịp
 * nhìn đã hết. Bản gốc sàn tận 45 giây cho MỘT BÀN 144 Ô nên 45 ở đây vẫn là
 * rất chặt. Với bảng 31/10 thì màn ngắn nhất đã 80 giây, sàn chỉ còn là lưới.
 */
var ON_TIME_FLOOR = 45;

function onLevelTime(mode, level) {
    if (level < 1) level = 1;
    var m = ON_MODE_SPP[(mode || 1) - 1] || ON_MODE_SPP[0];
    var spp = m.s + (m.e - m.s) * onLevelPos(level);
    // onLevelDef PHẢI nhận mode: từ khi độ khó đổi cỡ bàn, số cặp của cùng một
    // màn khác nhau theo chế độ. Quên mode ở đây là HARD nhận đồng hồ tính cho
    // bàn của VERY EASY — bàn to gấp ba mà giờ vẫn của bàn nhỏ.
    var def = onLevelDef(level, mode);
    var sec = Math.round((ON_TIME_BASE + def.pairs * spp) * onMechDef(def.mech).tm);
    return sec < ON_TIME_FLOOR ? ON_TIME_FLOOR : sec;
}

// Trần sao. Đặt tên hằng vì bảng kết màn phải xếp ĐÚNG bằng ấy huy chương —
// viết số rời rạc ở hai nơi là chỗ sớm muộn cũng lệch nhau.
// 5 -> 3 (chủ dự án 01/11: "sao 1 level chỉ tính 1-3 sao thôi"; bảng thắng mẫu khỉ đu dây có đúng 3 ô sao).
var ON_STAR_MAX = 3;

/**
 * Sao (1..3) cho một màn vừa xong, theo số giây CÒN LẠI.
 *
 * Gốc từ GameActivity.java:964 (thang 5, sàn 2):
 *   max(min((progress/10) * 5 / (s(F,K) * 0.5), 5), 2)
 * progress/10 chính là số giây còn lại. Giữ nguyên dạng công thức, chỉ đổi trần
 * thành ON_STAR_MAX và sàn thành 1: còn >= 1/2 thời gian là 3 sao, >= 1/3 là 2
 * sao, còn lại 1 sao — thắng thì luôn có ít nhất 1. KHÔNG phụ thuộc cỡ bàn.
 */
function onStars(remainSec, totalSec) {
    if (!totalSec) return 1;
    var v = Math.floor((remainSec * ON_STAR_MAX) / (totalSec * 0.5));
    if (v > ON_STAR_MAX) v = ON_STAR_MAX;
    if (v < 1) v = 1;
    return v;
}

// ── Số gợi ý miễn phí ────────────────────────────────────────────────
//
// ═══ 3 LƯỢT CHO CẢ ĐỜI HỒ SƠ, KHÔNG PHẢI 5 LƯỢT MỖI MÀN ═══
//
// Bản gốc đặt lại M = 5 ở đầu MỖI màn (GameActivity.java:1089), và clone chép
// đúng thế: _reset() gán this._freeHints = 5. Hệ quả là gợi ý gần như vô hạn —
// hết lượt thì chỉ cần sang màn kế (hoặc chơi lại chính màn đó) là có ngay 5
// lượt mới. Một vật phẩm hồi đầy sau mỗi màn thì không còn là vật phẩm, và ba
// món trong ON_BOOSTERS (hint 25 coin) mất luôn lý do tồn tại: không ai mua thứ
// mình được phát không mỗi 60 giây.
//
// Chủ dự án chốt: cho sẵn 3 lượt, dùng hết là hết, SANG MÀN KHÔNG RESET. Muốn
// thêm thì mua bằng coin — đúng đường mà cửa hàng đã dựng sẵn.
//
// Con số này giờ chỉ là VỐN BAN ĐẦU của một hồ sơ mới; số lượt còn lại sống
// trong ONProfile (khoá 'fh') chứ không nằm trong OnetGameLayer nữa, vì thoát
// game rồi vào lại mà lượt hồi về 3 thì cũng là reset, chỉ chậm hơn một nhịp.
var ON_FREE_HINTS = 3;

// ── Điểm ─────────────────────────────────────────────────────────────
//
// j5/d.java:385 -> gameActivity.L += 20; (mỗi cặp ăn được cộng 20)
// GameActivity.java:1085 -> L = max(0, (K-1) * ((H*I)/2) * 20)
//   tức điểm khởi đầu của màn K = số cặp của tất cả các màn trước x 20.
//
// Bản gốc nhân được vì mọi màn cùng 72 cặp. Ở đây phải CỘNG DỒN thật vì mỗi màn
// một cỡ. Vòng lặp 99 bước ở màn 100, chạy đúng một lần lúc vào màn; onLevelDef
// đọc bảng nấc đã nhớ (onModePlan) nên mỗi bước chỉ là tra bảng. Điểm vào màn
// 100 HARD ~83 nghìn — vẫn 5 chữ số như bản 60 màn (~53 nghìn).
var ON_PT_PER_PAIR = 20;

function onLevelBaseScore(level, mode) {
    var v = 0;
    for (var i = 1; i < level; i++) v += onLevelDef(i, mode).pairs * ON_PT_PER_PAIR;
    return v;
}

// ── Vật phẩm mua bằng coin ───────────────────────────────────────────
//
// Bản gốc CÓ gợi ý (M = 5 lượt miễn phí mỗi màn, GameActivity:1089) và có xem
// quảng cáo để nhận thêm 5 ("View ads to receive 5 help", strings.xml) và có
// cộng giờ ("+30 Seconds (%d)", strings.xml). Ba vật phẩm dưới đây vì thế KHÔNG
// phải bịa ra — chúng là đúng ba thứ bản gốc bán, chỉ đổi cách trả tiền từ xem
// quảng cáo sang coin của repo.
//
// GIÁ thì bản gốc giấu (nó không bán bằng tiền trong game), nên tự đặt. Neo:
// một màn xong ăn 60-90 coin (xem onLevelCoins), nên cả ba giá đều nằm dưới thu
// nhập MỘT màn. Thứ tự giá theo đúng thứ tự sức mạnh:
//
//  - hint 25: chỉ CHỈ RA một cặp vốn đã có sẵn. Không tạo ra nước đi mới, không
//    kéo dài thời gian. Rẻ nhất vì nó chỉ mua hộ người chơi vài giây tìm kiếm.
//  - shuffle 35: xáo lại bàn. Đắt hơn hint vì nó đổi cả thế bàn, nhưng game này
//    TỰ xáo khi bế tắc thật (onShuffleUntilMove), nên mua shuffle chỉ là để
//    thoát một bàn xấu — có ích, không quyết định thắng thua.
//  - time 50: cộng 30 giây, đúng con số của bản gốc ("+30 Seconds"). Đắt nhất
//    và đắt gấp đôi hint là có chủ ý: THỜI GIAN là điều kiện thua duy nhất của
//    game này, nên đây là vật phẩm duy nhất thực sự mua được chiến thắng.
//
// ═══ LỖI ĐÃ SỬA Ở ĐÂY: BA NÚT CÙNG HIỆN MỘT MŨI TÊN ĐỎ ═══
//
// Trường `ico` trước đây ghi 'on_btn_hint' / 'on_btn_replay' / 'on_save'. Nhưng
// ONAssets.UI[] giữ tên KHÔNG có tiền tố ('btn_hint', 'btn_replay', 'save') —
// tiền tố 'on_' là thứ ONAssets tự ghép vào lúc dựng đường dẫn file. Tra không
// thấy tên, ONAssets.makeUI() rơi về ảnh dự phòng 'btn_exit', mà btn_exit chính
// là cái mũi tên đỏ trong khung. Cả ba nút cùng trượt nên cả ba cùng ra một ảnh.
//
// Ba ảnh THẬT vẫn nằm sẵn trong res/Onet và khác nhau rõ: on_btn_hint.png là
// dấu hỏi cam, on_btn_replay.png là hai mũi tên xoay xanh lá. Nên KHÔNG phải vẽ
// thêm art nào cả, chỉ bỏ tiền tố đi.
//
// ═══ LỖI THỨ HAI, SỬA SAU: NÚT "+30s" LÀ CÁI ĐĨA MỀM ═══
//
// Sau khi bỏ tiền tố thì ba nút hiện đúng ba ảnh khác nhau, nhưng ảnh của nút
// cộng giờ là on_save.png — và on_save.png vẽ một cái ĐĨA MỀM (biểu tượng LƯU).
// Nó nằm trong APK gốc để làm nút "lưu ván", không dính gì tới thời gian. Người
// chơi nhìn nút đó chỉ đọc được một nghĩa: bấm vào là ghi lại ván chơi.
//
// res/Onet không có sẵn ảnh nào mang nghĩa thời gian (on_score.png là huy chương,
// on_level.png là vòng nguyệt quế), nên đây là chỗ DUY NHẤT phải thêm art mới:
// on_ic_timer.png — đồng hồ cát, khung xanh dương + cát vàng, cùng bảng màu với
// ON_C_ACCENT/ON_C_COIN nên đứng cạnh hai ảnh gốc không bị lạc.
var ON_TIME_BONUS = 30;      // strings.xml -> "+30 Seconds (%d)"
var ON_BOOSTERS = [
    { id: 'hint',    name: 'HINT',    cost: 25, ico: 'btn_hint' },
    { id: 'shuffle', name: 'SHUFFLE', cost: 35, ico: 'btn_replay' },
    { id: 'time',    name: '+30s',    cost: 50, ico: 'ic_timer' }
];

function onBoosterDef(id) {
    for (var i = 0; i < ON_BOOSTERS.length; i++) {
        if (ON_BOOSTERS[i].id === id) return ON_BOOSTERS[i];
    }
    return null;
}

// ══ THEME CHO POPUP DÙNG CHUNG (Popups.js) ══════════════════════════
/**
 * Popup "LEAVE GAME?" và popup hồi sinh nằm ở src/UI/Popups.js, dùng chung cho
 * mọi game casual, và bộ màu MẶC ĐỊNH của chúng là hộp navy viền neon xanh với
 * tiêu đề vàng — bộ của Galaxy Wing, game đầu tiên gọi tới.
 *
 * Bật cái đó ra giữa sảnh Animal Connect (nền TRẮNG, nút xanh #3eadeb bo góc 5,
 * chữ #333a52) thì nó không đọc ra là popup của game này: chủ dự án nhìn máy
 * thật và chê thẳng "nhìn lạc lõng". Đường xử đã có sẵn và Minesweeper/2048 đã
 * đi rồi — đặt layer._popupTheme, từng khoá một, không sửa Popups.js.
 *
 * HAI BẢN, vì game này có hai tông ngược nhau (xem chú thích bảng màu ở đầu
 * file): sảnh nền TRẮNG, màn chơi nền ĐEN. Dùng chung một bản thì đằng nào cũng
 * có một màn hình bị popup chọi vào mặt.
 *
 * Màu ở dạng [r,g,b(,a)] vì Popups.js đọc đúng dạng đó (nó nạp trước khi có
 * director ở vài đường boot, cc.color lúc ấy chưa chắc sẵn sàng).
 *
 * Nút: YES = rời game = màu @color/me (#d24d57) của bản gốc — cùng màu đường
 * nối và ô đang chọn trong bàn, tức người chơi đã học nó nghĩa "chú ý chỗ này".
 * NO = ở lại = @color/main (#0077cc), màu của mọi nút chính trong game.
 */
function onPopupTheme(dark) {
    var panel = dark ? [ON_C_PRESS[0], ON_C_PRESS[1], ON_C_PRESS[2], 255]
                     : [255, 255, 255, 255];
    var ink   = dark ? ON_C_TEXT_LIGHT : ON_C_TEXT;
    var sub   = dark ? ON_C_TEXT_LIGHT_DIM : ON_C_TEXT_DIM;
    return {
        scrim:   [24, 32, 52, 165],          // đúng lớp mờ của OnetPopup ở sảnh
        panel:   panel,
        border:  [ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1], ON_C_CELL_STROKE[2], 255],
        borderW: 2,
        // Nút của game này là khối màu ĐẶC kiểu FButton, không có viền — viền
        // quanh khối đặc là ngôn ngữ nút của một game khác.
        btnBorderW: 0,
        title:   ink,
        sub:     sub,
        // Popup hồi sinh (WATCH / GIVE UP): xanh lá = được, xám = bỏ.
        yes:     [ON_C_EMERALD[0], ON_C_EMERALD[1], ON_C_EMERALD[2], 255],
        yesEdge: [ON_C_EMERALD[0], ON_C_EMERALD[1], ON_C_EMERALD[2], 255],
        yesInk:  [255, 255, 255],
        no:      dark ? [72, 80, 96, 255] : [226, 233, 243, 255],
        noEdge:  dark ? [72, 80, 96, 255] : [226, 233, 243, 255],
        noInk:   ink,
        noIcon:  sub,
        // Popup rời game: YES đi (một chiều) / NO ở lại.
        danger:     [ON_C_LINE[0], ON_C_LINE[1], ON_C_LINE[2], 255],
        dangerEdge: [ON_C_LINE[0], ON_C_LINE[1], ON_C_LINE[2], 255],
        dangerInk:  [255, 255, 255],
        neutral:     [ON_C_MAIN[0], ON_C_MAIN[1], ON_C_MAIN[2], 255],
        neutralEdge: [ON_C_MAIN[0], ON_C_MAIN[1], ON_C_MAIN[2], 255],
        neutralInk:  [255, 255, 255],
        // Nút "< BACK" dùng chung: sảnh và màn chơi đều tự vẽ nút quay lại của
        // mình, mấy khoá này chỉ có tác dụng nếu ai đó gọi _addBackButton — để
        // sẵn cho đúng tông, khỏi lệch nếu chuyện đó xảy ra.
        backBg:   dark ? [ON_C_PRESS[0], ON_C_PRESS[1], ON_C_PRESS[2], 230]
                       : [255, 255, 255, 235],
        backEdge: [ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1], ON_C_CELL_STROKE[2], 210],
        backInk:  dark ? ON_C_TEXT_LIGHT : ON_C_MAIN
    };
}

// ── Coin ─────────────────────────────────────────────────────────────
//
// Thắng một màn: 40 nền + 10 mỗi sao (2..5 sao) = 60..90 coin.
//
// Con số neo vào Block Rush và Brick Quest, không phải chọn bừa: một ván ở hai
// game đó ra khoảng 75 coin, và cả thang giá skin/điểm danh của bốn game casual
// hiện có đều dựng quanh mốc ấy. Bốn game nằm cạnh nhau trong CÙNG một danh
// sách; một game ra 5 coin/ván còn game bên cạnh ra 75 thì người chơi đọc thành
// "game này keo", không đọc thành "hai hệ kinh tế khác nhau".
//
// CỐ Ý KHÔNG thưởng theo cỡ bàn: màn 100 (72 cặp) ăn đúng bằng màn 1 (12 cặp).
// Nếu trả theo số cặp thì màn cuối thành chỗ cày coin và người chơi bỏ hết phần
// giữa. Ở đây phần thưởng cho việc CHƠI GIỎI (số sao), không cho việc chọn bàn
// to — mà bàn to thì tự nó đã lâu hơn, tức coin/phút vốn đã thấp hơn rồi.
//
// 100 màn (01/11) KHÔNG đổi công thức: coin trả theo MÀN THẮNG, và bình quân một
// màn của bản 100 màn ngắn hơn bản 60 màn chỉ 3-5% (xem ON_WORLD_BAND) — coin/phút
// gần như giữ nguyên, tổng coin cả hành trình tăng đúng theo số giờ chơi thêm.
// Thêm DUY NHẤT thưởng trùm ON_COIN_BOSS cho lần ĐẦU phá màn 25/50/75/100 (4 lần
// một độ khó = +200 coin trên ~7.500 coin của 100 màn, ~3%) — ONProfile.bossBonus()
// chỉ trả khi màn trùm đang là màn cao nhất đã mở, chơi lại trùm cũ không cày được.
//
// Thua (hết giờ) thì được một phần theo TỈ LỆ cặp đã ăn, tối đa 25. Không cho 0:
// hết giờ ở màn 40 sau khi đã ăn gần hết mà về tay không thì lần sau người chơi
// chọn màn dễ hơn để farm, chứ không chơi tiếp màn khó.
// Thang 3 sao (01/11): 45 + 15 x sao = 60 / 75 / 90, đúng dải 60..90 của thang 5 sao cũ (40 + 10 x 2..5).
var ON_COIN_BASE = 45;
var ON_COIN_PER_STAR = 15;
var ON_COIN_LOSE_MAX = 25;
var ON_COIN_BOSS = 50;

function onLevelCoins(won, stars, pairsDone, pairsTotal) {
    if (won) return ON_COIN_BASE + ON_COIN_PER_STAR * (stars || 1);
    var f = pairsTotal > 0 ? (pairsDone / pairsTotal) : 0;
    if (f < 0) f = 0;
    if (f > 1) f = 1;
    return Math.floor(ON_COIN_LOSE_MAX * f);
}

// ── Bố cục màn ngang ─────────────────────────────────────────────────
//
// Khung 800x500 FIXED_HEIGHT: CAO luôn 500, RỘNG đổi theo máy (4:3 -> 667,
// 16:9 -> 889, 20:9 -> 1111). Mọi số đo ngang phải tính từ W, không được viết
// sẵn 800 — đó đúng là lỗi đã làm hỏng bố cục Brick Quest một lần.
//
// Hình dạng bố cục:
//   +-------------------------------------------+
//   | HUD: màn | thanh giờ | điểm | tạm dừng     |  <- dải trên, cao ON_HUD_H
//   +----------------------------------+--------+
//   |                                  | HINT   |
//   |          KHAY BÀN CỜ             | SHUF   |  <- cột phải, rộng ON_RAIL_W
//   |                                  | +30s   |
//   +----------------------------------+--------+
//
// Vì sao vật phẩm nằm CỘT PHẢI chứ không phải hàng dưới như bản dọc: màn ngang
// thì chiều cao mới là thứ hiếm (chỉ 500), chiều rộng thì thừa (>= 667). Đặt
// vật phẩm nằm ngang dưới đáy là cắt mất 46 đơn vị của 500 -> ô nhỏ đi ~9%.
// Đặt sang phải là cắt 116 của 667+ -> ô không đổi vì bàn bị chặn bởi chiều cao
// trước. Thêm nữa cột phải rơi đúng dưới ngón cái phải khi cầm máy ngang.
// ═══ RESKIN 4 THẾ GIỚI (31/10/2026): SỐ ĐO LẤY TỪ MOCKUP ANH DUYỆT ═══
// Anh: "phần bàn chơi nhiều diện tích hơn, bớt ở topbar và dãy item bên phải cho nhỏ đi". Mockup (16:9, W = 889):
// topbar 454..500 (cao 46), cột vật phẩm rộng 82 sát mép phải, khung bàn CỐ ĐỊNH từ x 19 tới sát cột, đáy chừa banner.
// Các số cũ (HUD 56 + đệm 8, cột 116) nằm trong lịch sử git.
var ON_SIDE_PAD  = 12;
var ON_TOP_PAD   = 0;
// 46 -> 56. Chủ dự án: "trong game: menu, lv, huy chương cho to hơn". Ba cụm đó
// nằm gọn trong dải này nên phóng to chúng mà giữ dải 46 là icon 24 chạm cả mép
// trên lẫn mép dưới, không còn khoảng thở. 10 đơn vị lấy thêm này trừ vào chiều
// cao bàn (fieldH), tức ~2% của ~430 — ô cờ nhỏ đi chưa tới một pixel.
var ON_HUD_H     = 46;
var ON_GAP       = 10;
var ON_RAIL_W    = 82;
var ON_BOT_PAD   = 12;
var ON_TRAY_PAD  = 8;    // (cũ) khay nền phình ra quanh bàn cờ, tối thiểu
var ON_FRAME_L   = 19;   // mép trái khung gỗ/đá/kẹo của bàn
var ON_FRAME_TOP = 8;
var ON_BH_FTOP   = 87;   // mép trên khung bàn cách mép trên màn (mockup onet_themes: 84-88 đv tuỳ thế giới)    // khe giữa đỉnh khung và đáy topbar
var ON_FRAME_IX  = 21;   // bề dày viền khung (ngang): ô bắt đầu cách mép khung
var ON_FRAME_IY  = 16;   // bề dày viền khung (dọc)

/**
 * Bo góc ô bàn cờ. BẰNG 0 LÀ CỐ Ý, ĐỪNG "SỬA".
 *
 * drawable/border_icon_1_4.xml của bản gốc là <shape> chỉ có <solid> và
 * <stroke>, KHÔNG có phần tử <corners>. Trong Android thiếu <corners> nghĩa là
 * góc vuông tuyệt đối. Bản trước bo 8 đơn vị và đó là lý do bàn cờ nhìn "mềm"
 * hơn hẳn ảnh gốc dù màu đã đúng.
 *
 * Giữ hằng số này thay vì xoá hẳn lời gọi onRoundRect: một ngày nào đó muốn thử
 * lại thì đổi đúng một số ở đây.
 */
var ON_CELL_RADIUS = 0;

/**
 * Bề dày thanh giờ.
 *
 * Bản gốc: dimens.xml game_progressBar_height = 40dp trên bề rộng 525dp, tức tỉ
 * lệ 1:13. Bản trước ở đây để 14 đơn vị trên ~500 đơn vị rộng, tỉ lệ 1:36 —
 * mảnh gấp ba bản gốc, và chính vì mảnh nên người viết trước đã kết luận "vẽ
 * gradient lên đây chỉ thành vệt bùn" rồi bỏ gradient luôn. Sửa gốc rễ: dày lên
 * 22 đơn vị (vừa khít trong dải HUD cao 46) thì gradient ba chặng đọc được, và
 * thanh cũng thành thứ đập vào mắt đầu tiên đúng như bản gốc.
 */
var ON_BAR_H = 22;
/**
 * Khay được phình ra tối đa bao nhiêu quanh bàn.
 *
 * Bàn 4x2 dù ô đã kịch trần vẫn nhỏ hơn sân nhiều. Hai cách xử đều xấu:
 *   - khay ôm sát bàn (8 đơn vị): cụm bàn+khay bé tí trôi giữa nền — đúng lỗi cũ;
 *   - khay chiếm cả sân: một tấm panel rỗng huếch với 8 quân nằm giữa.
 * Nên khay phình theo chỗ trống nhưng có TRẦN: nó lấy tối đa 56 đơn vị mỗi bên,
 * đủ để thành một tấm thẻ cân đối quanh bàn nhỏ, và tự co lại về 8 khi bàn to
 * (bàn 9x16, màn 100 HARD) vì lúc đó chẳng còn chỗ trống nào để lấy.
 */
var ON_TRAY_PAD_MAX = 56;

/**
 * Ô nhỏ nhất còn bấm được, tính bằng đơn vị thiết kế.
 *
 * Khung ngang cao 500 nên hệ số quy đổi trên máy 1080p ngang là 1080/500 = 2,16.
 * 26 đơn vị x 2,16 = 56 px ~ 3,6 mm. Đó là sàn tuyệt đối và chỉ chạm tới ở bàn
 * 9 hàng đầy; thực tế bàn 9 hàng cho ô ~44 đơn vị (~95 px, 6 mm) nên thoải mái.
 */
var ON_CELL_MIN = 26;

/**
 * Ô LỚN NHẤT. Đây là thứ bản dọc không cần mà bản này bắt buộc phải có.
 *
 * ═══ 64 LÀ QUÁ NHỎ — ĐÃ SỬA, ĐỌC KỸ TRƯỚC KHI HẠ LẠI ═══
 *
 * Trần cũ là 64. Hậu quả nhìn thấy trên máy thật ở màn 1 (bàn 4x2): bàn ra đúng
 * 256x128 đơn vị, thả giữa một vùng trống 723x408 — chưa tới 1/8 màn hình, tám
 * con vật bé tí trôi giữa biển trắng. Đó KHÔNG phải lỗi "màn ít ô": ít ô là cố ý
 * ("mấy vòng đầu cho ít thôi"). Lỗi là ô không chịu giãn ra theo chỗ trống.
 *
 * Trần mới 104 đơn vị. Con số này không chọn bừa, nó là TRẦN CHẤT LƯỢNG ẢNH:
 *   - ảnh con vật gốc rộng 128 px (ONAssets.nativeIcon);
 *   - quân vẽ ở ON_ICON_R = 0,86 lần cỡ ô, tức 104 x 0,86 = 89 đơn vị;
 *   - máy 1080p ngang quy đổi 1080/500 = 2,16 -> 89 x 2,16 = 193 px.
 * Tức ảnh 128 px bị kéo lên 1,5 lần. Quá 1,5 lần thì nét vẽ bắt đầu nhoè thấy
 * được, và đó mới là thứ chặn trần chứ không phải cảm tính "to xấu".
 *
 * Ở màn 1 trần này cho bàn 416x208 (gấp 2,6 lần diện tích cũ), còn bàn 9x16 thì
 * trần không đụng tới vì bàn 16x9 vốn chỉ được 45 đơn vị/ô.
 */
var ON_CELL_MAX = 104;

/**
 * Toàn bộ số đo bố cục, tính từ bề rộng/bề cao THẬT của màn và cỡ bàn của MÀN
 * ĐANG CHƠI. Lớp chơi và script kiểm bố cục dùng chung đúng hàm này.
 *
 * ═══ SÂN CHƠI LÀ VÙNG CÒN LẠI, KHAY PHÌNH TRONG SÂN ĐÓ ═══
 *
 * "Vùng còn lại" = màn hình trừ dải HUD ở trên VÀ trừ cột vật phẩm ở phải. Mọi
 * phép căn giữa bên dưới là căn giữa vùng đó, không phải căn giữa màn hình —
 * căn giữa màn hình là bàn chui một nửa xuống dưới cột HINT/SHUFFLE/+30s.
 *
 * Khay thì ôm bàn nhưng phình theo chỗ trống, tối đa ON_TRAY_PAD_MAX mỗi bên
 * (xem chú thích ở hằng số đó).
 *
 * Sân còn cách cột vật phẩm đúng ON_GAP: trước đây mép phải sân trùng khít
 * railX, nên bàn đầy 9x16 là khay dính vào nút HINT.
 *
 * ═══ THAM SỐ `bot`: DẢI BANNER Ở ĐÁY ═══
 *
 * Chủ dự án: "trong bàn chơi, để khu chơi nhỏ hơn 1 chút để có thể show banner
 * bên dưới". Banner là một View của Android nằm ĐÈ lên mặt GL, Cocos không tự
 * biết nó chiếm chỗ — nên chỗ phải do bố cục tự chừa ra.
 *
 * Chừa bằng cách nâng ĐÁY của cả sân lẫn cột vật phẩm lên `bot` đơn vị thiết kế.
 * Không hạ trần (hudY) xuống: dải HUD đang neo mép trên và banner neo mép dưới,
 * ăn cả hai đầu là bàn bị bóp hai lần cho một cái banner.
 *
 * Cột vật phẩm cũng phải nâng theo, không chỉ mỗi bàn: ba nút HINT/SHUFFLE/+30s
 * căn giữa theo railH, banner che đáy cột mà railY giữ nguyên thì nút dưới cùng
 * chui một nửa xuống dưới banner.
 *
 * `bot` = 0 cho ra ĐÚNG bố cục cũ, nên script kiểm bố cục và các đường gọi không
 * truyền tham số này vẫn chạy y như trước.
 */
function onLayout(W, H, rows, cols, bot) {
    W = Math.round(W); H = Math.round(H);
    rows = rows || ON_ROWS; cols = cols || ON_COLS;
    bot = Math.max(0, Math.round(bot || 0));
    // Trần an toàn: banner cao quá nửa màn là số đo hỏng (đổi hướng màn giữa
    // chừng, hoặc Java trả về pixel của scene khác). Chừa nửa màn cho banner thì
    // bàn không còn chỗ nào để vẽ, mà đó là hỏng game chứ không phải xấu.
    if (bot > H * 0.34) bot = Math.floor(H * 0.34);

    // HUD theo mockup onet_themes.png (ON_BH_ART ở OnetGameLayer.js): khung bàn bắt đầu ON_BH_FTOP đv dưới mép trên màn,
    // cột phải = khung cột của mockup (mép phải cách mép màn col[0], rộng col[2]). Chưa có bảng (script kiểm bố cục
    // chạy trong node) thì như cũ.
    var BA = (typeof ON_BH_ART !== 'undefined') ?
        ON_BH_ART[(typeof _onSkinTheme !== 'undefined' && _onSkinTheme) || 'jungle'] : null;
    var hudY = BA ? H - ON_BH_FTOP + ON_FRAME_TOP : H - ON_TOP_PAD - ON_HUD_H;
    var railX = BA ? W - BA.at.col[0] - BA.at.col[2] : W - ON_SIDE_PAD - ON_RAIL_W;

    // ═══ KHUNG BÀN CỐ ĐỊNH (reskin) ═══
    // Mockup vẽ một khung lớn chiếm hết sân, bàn nhỏ thì nằm giữa khung chứ khung
    // không co theo bàn. Nên "khay" (trayX..) giờ chính là khung, không phụ thuộc
    // số hàng/cột — đổi màn không phải dựng lại khung, chỉ đổi cỡ ô.
    var frX = ON_FRAME_L;
    var frY = ON_BOT_PAD + bot;
    var frW = (railX - ON_GAP) - frX;
    var frH = (hudY - ON_FRAME_TOP) - frY;

    // Vùng xếp bàn = khung trừ viền + đệm của khung thế giới đang nạp (ON_FRAME_ART.ins, đo trên mockup). Không có
    // (script kiểm bố cục chạy trong node, chưa nạp thế giới nào) thì dùng số chung ON_FRAME_IX / IY.
    var fa = (typeof ON_FRAME_ART !== 'undefined' && typeof _onSkinTheme !== 'undefined') ?
        ON_FRAME_ART[_onSkinTheme || 'jungle'] : null;
    var ins = fa ? fa.ins : [ON_FRAME_IX, ON_FRAME_IY, ON_FRAME_IX, ON_FRAME_IY];
    var areaX = frX + ins[0];
    var areaY = frY + ins[3];
    var areaW = frW - ins[0] - ins[2];
    var areaH = frH - ins[1] - ins[3];

    // Ô LẤP HẾT chỗ được phép, chỉ dừng ở trần chất lượng ảnh (ON_CELL_MAX).
    var cell = Math.floor(Math.min(areaW / cols, areaH / rows));
    if (cell > ON_CELL_MAX) cell = ON_CELL_MAX;
    if (cell < 1) cell = 1;

    var boardW = cell * cols;
    var boardH = cell * rows;
    var boardX = areaX + Math.floor((areaW - boardW) / 2);
    var boardY = areaY + Math.floor((areaH - boardH) / 2);

    return {
        W: W, H: H, rows: rows, cols: cols, bot: bot,
        cell: cell,
        boardX: boardX, boardY: boardY, boardW: boardW, boardH: boardH,
        trayX: frX, trayY: frY, trayW: frW, trayH: frH,
        hudY: hudY, hudH: ON_HUD_H,
        hudX: ON_SIDE_PAD, hudW: W - 2 * ON_SIDE_PAD,
        railX: railX, railW: ON_RAIL_W,
        railY: frY, railH: frH,
        // "Vừa" nghĩa là: bàn lọt vùng, không đè HUD, không đè cột phải, và ô
        // không nhỏ tới mức không bấm được.
        fits: (boardW <= areaW) && (boardH <= areaH) && (cell >= ON_CELL_MIN)
    };
}

/**
 * Đa giác lồi hình CHỮ NHẬT BO GÓC quanh (x, y, w, h), bán kính góc r.
 *
 * ═══ VÌ SAO PHẢI TỰ DỰNG ĐA GIÁC ═══
 *
 * Cocos không có "vẽ chữ nhật bo góc", và Scale9Sprite thì phải có bitmap
 * 9-slice — mà ảnh 9-slice có cửa sổ trong suốt ở giữa là kéo giãn RÁCH (bài học
 * từ khung Galaxiga). Nên nút và khay ở game này dựng bằng đa giác tự tính rồi
 * đưa cho drawPoly.
 *
 * drawPoly TÔ ĐẶC được vì đa giác này LỒI (nó tô theo quạt tam giác từ đỉnh
 * đầu). Tuyệt đối không đổi sang drawSolidPoly: hàm đó ném lỗi IM LẶNG trong bản
 * release của JSB này, hình biến mất mà không có dòng log nào.
 *
 * seg = số đoạn thẳng mỗi góc. 4 đoạn đã đủ mịn ở cỡ nút 26-72 đơn vị; tăng lên
 * chỉ tốn đỉnh chứ mắt không thấy khác.
 */
function onRoundRect(x, y, w, h, r, seg) {
    var maxR = Math.min(w, h) / 2;
    if (r === undefined || r === null) r = maxR * 0.44;
    if (r > maxR) r = maxR;
    if (r < 0.5) r = 0.5;
    seg = seg || 4;

    // Bốn tâm góc, đi ngược chiều kim đồng hồ từ góc dưới-phải.
    var cs = [
        [x + w - r, y + r,     -Math.PI / 2],
        [x + w - r, y + h - r, 0],
        [x + r,     y + h - r, Math.PI / 2],
        [x + r,     y + r,     Math.PI]
    ];
    var pts = [], k, i, a;
    for (k = 0; k < 4; k++) {
        for (i = 0; i <= seg; i++) {
            a = cs[k][2] + (Math.PI / 2) * (i / seg);
            pts.push(cc.p(cs[k][0] + r * Math.cos(a), cs[k][1] + r * Math.sin(a)));
        }
    }
    return pts;
}

/** Tâm ô (r, c) theo toạ độ cocos. Hàng 1 ở TRÊN CÙNG, trục y cocos đi lên. */
function onCellCX(L, c) { return L.boardX + (c - 0.5) * L.cell; }
function onCellCY(L, r) { return L.boardY + L.boardH - (r - 0.5) * L.cell; }

/**
 * Điểm chạm -> ô, hoặc null nếu ngoài bàn.
 *
 * ═══ BẮT CHẠM THEO Ô GẦN NHẤT, KHÔNG THEO HÌNH ẢNH ═══
 *
 * Ảnh con vật chỉ vẽ ở 0,86 lần cỡ ô (xem ON_ICON_R) để giữa các ô có khe nhìn
 * cho ra hình lưới. Nhưng vùng CHẠM thì lấy trọn ô, không có khe nào cả: mỗi bên
 * hụt 7% là mất gần 14 px vùng chạm, đủ để cứ bấm sát mép là không ăn. Người
 * chơi sẽ đọc thành "game bị đơ" chứ không đọc thành "mình bấm trượt".
 *
 * Cho phép chạm lố ra ngoài mép bàn nửa ô (ON_TOUCH_SLOP) vì hàng/cột ngoài
 * cùng không có ô hàng xóm để bấm nhầm sang.
 */
var ON_ICON_R = 0.86;
var ON_TOUCH_SLOP = 0.5;

function onCellAt(L, x, y) {
    var c = Math.floor((x - L.boardX) / L.cell) + 1;
    var r = Math.floor((L.boardY + L.boardH - y) / L.cell) + 1;
    var slop = L.cell * ON_TOUCH_SLOP;
    if (x < L.boardX - slop || x > L.boardX + L.boardW + slop) return null;
    if (y < L.boardY - slop || y > L.boardY + L.boardH + slop) return null;
    if (c < 1) c = 1;
    if (c > L.cols) c = L.cols;
    if (r < 1) r = 1;
    if (r > L.rows) r = L.rows;
    return { r: r, c: c };
}

// ── Tự kiểm bảng màn ─────────────────────────────────────────────────
//
// Chạy được cả trong node (script kiểm thử) lẫn trong game. Trả về mảng chuỗi
// lỗi, RỖNG là sạch. Cố ý không throw: gọi nhầm lúc đang chơi thì tệ nhất là
// tốn vài mili giây, chứ không giết màn chơi.
//
// Quét CẢ BỐN ĐỘ KHÓ, không chỉ cái thang gốc: mỗi độ khó là một dãy 100 màn
// riêng, và lỗi hay gặp nhất (số ô lẻ, số loại vượt số cặp, cỡ bàn tụt sai chỗ)
// hoàn toàn có thể chỉ xuất hiện ở một độ khó. Từ 01/11 soát thêm HÌNH của
// đường khó răng cưa (trùm to nhất thế giới, trùm sau to hơn trùm trước, màn mở
// thế giới nhỏ hơn trùm trước, giữa thế giới không tụt trừ màn thở) và LỊCH
// luật (màn mở/thở tĩnh, trùm động, không hai màn liền nhau cùng luật động, luật
// nào cũng ra mắt ở màn thường trước khi lên trùm, biển báo ASCII < 21 ký tự).
function onAsciiOk(s) {
    for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c < 32 || c > 126) return false;
    }
    return s.length < 21;
}
function onValidateLevels() {
    var err = [], mi, i, j, def, prev, w, tag, B, chk, sets, md, mode, wc, bossCells, lastBoss, firstSeen = {};
    if (ON_MECH_PLAN.length !== ON_LEVEL_COUNT) {
        err.push('ON_MECH_PLAN co ' + ON_MECH_PLAN.length + ' muc, can ' + ON_LEVEL_COUNT);
    }
    if (ON_WORLD_PLAN.length !== ON_WORLD_LEN) err.push('ON_WORLD_PLAN co ' + ON_WORLD_PLAN.length + ' muc, can ' + ON_WORLD_LEN);
    if (ON_WORLD_LEN * ON_WORLD_BAND.length !== ON_LEVEL_COUNT) err.push('ON_WORLD_LEN x so dai != ON_LEVEL_COUNT');
    if (ON_WORLD_BAND.length !== ON_THEMES.length) err.push('so dai ON_WORLD_BAND != so the gioi ON_THEMES');
    if (ON_WORLD_PLAN[ON_WORLD_LEN - 1].role !== 'boss' || ON_WORLD_PLAN[ON_WORLD_LEN - 1].t !== 1) err.push('khuon: man cuoi the gioi phai la boss t=1');
    if (ON_WORLD_BAND[ON_WORLD_BAND.length - 1].b !== 1) err.push('dai cuoi phai ket o 1 (HARD man cuoi = ban goc)');
    for (i = 0; i < ON_MODE_SPAN.length; i++) {
        if (ON_MODE_SPAN[i].lo < 1 || ON_MODE_SPAN[i].hi > ON_LADDER_N || ON_MODE_SPAN[i].lo > ON_MODE_SPAN[i].hi) {
            err.push('ON_MODE_SPAN[' + i + '] ngoai thang 1..' + ON_LADDER_N);
        }
    }
    // Bảng luật: biển báo / tên đọc được, luật con tồn tại và là luật ĐƠN.
    for (i = 0; i < ON_MECHS.length; i++) {
        md = ON_MECHS[i];
        if (!onAsciiOk(md.banner)) err.push('ON_MECHS ' + md.id + ': banner ngoai ASCII hoac >= 21 ky tu');
        if (md.name.length > 13 || !onAsciiOk(md.name)) err.push('ON_MECHS ' + md.id + ': name > 13 ky tu (BOSS: + name phai < 21)');
        sets = md.combo || md.seq || [];
        for (j = 0; j < sets.length; j++) {
            var sub = onMechDef(sets[j]);
            if (sub.id !== sets[j] || sub.combo || sub.seq || sub.id === 'static') err.push('ON_MECHS ' + md.id + ': luat con la "' + sets[j] + '"');
        }
    }
    // Lịch luật (chung bốn độ khó).
    for (i = 1; i <= ON_LEVEL_COUNT; i++) {
        var mk = ON_MECH_PLAN[i - 1], role = onLevelSlot(i).plan.role;
        if (onMechDef(mk).id !== mk) err.push('man ' + i + ': co che la "' + mk + '"');
        if ((role === 'open' || role === 'breath') && mk !== 'static') err.push('man ' + i + ' (' + role + ') phai tinh, dang la ' + mk);
        if (role === 'boss' && mk === 'static') err.push('man ' + i + ' (trum) dang tinh');
        if (i > 1 && mk !== 'static' && mk === ON_MECH_PLAN[i - 2]) err.push('man ' + (i - 1) + '-' + i + ' lien nhau cung luat ' + mk);
        if (mk !== 'static' && !firstSeen[mk]) {
            firstSeen[mk] = i;
            if (role === 'boss') err.push('luat ' + mk + ' ra mat ngay o man trum ' + i);
        }
    }
    for (i = 1; i < ON_MECHS.length; i++) {
        if (!firstSeen[ON_MECHS[i].id]) err.push('luat ' + ON_MECHS[i].id + ' khong co man nao');
    }
    for (mi = 0; mi < ON_MODES.length; mi++) {
        mode = ON_MODES[mi].id;
        prev = -1; lastBoss = 0; wc = [];
        for (i = 1; i <= ON_LEVEL_COUNT; i++) {
            def = onLevelDef(i, mode);
            tag = ON_MODES[mi].name + ' man ' + i;
            w = def.mask[0].length;
            for (var r = 0; r < def.mask.length; r++) {
                if (def.mask[r].length !== w) {
                    err.push(tag + ' (' + def.name + '): dong ' + r + ' lech rong');
                }
            }
            if (def.rows > ON_ROWS) err.push(tag + ': cao ' + def.rows + ' > ' + ON_ROWS);
            if (def.cols > ON_COLS) err.push(tag + ': rong ' + def.cols + ' > ' + ON_COLS);
            if (def.cells % 2) err.push(tag + ': so o LE = ' + def.cells);
            if (def.types > def.pairs) err.push(tag + ': ' + def.types + ' loai > ' + def.pairs + ' cap');
            if (!onAsciiOk(def.banner)) err.push(tag + ': bien bao "' + def.banner + '" ngoai ASCII hoac >= 21 ky tu');
            // Hình răng cưa: giữa thế giới (màn thường + trùm) không tụt so với
            // màn thường trước nó; màn mở / màn thở được tụt, đó là chủ ý.
            if (def.slot === 1) { prev = -1; wc = []; }
            if (def.role === '' || def.role === 'boss') {
                if (def.cells < prev) err.push(tag + ': ' + def.cells + ' o < man thuong truoc ' + prev);
                prev = def.cells;
            }
            if (def.role === 'open' && lastBoss && def.cells >= lastBoss) {
                err.push(tag + ' (mo the gioi): ' + def.cells + ' o, khong nho hon trum truoc ' + lastBoss);
            }
            if (def.role === 'boss') {
                for (j = 0; j < wc.length; j++) {
                    if (wc[j] >= def.cells) { err.push(tag + ' (trum): ' + def.cells + ' o, khong to hon man khac cung the gioi (' + wc[j] + ')'); break; }
                }
                if (def.cells <= lastBoss) err.push(tag + ' (trum): ' + def.cells + ' o <= trum truoc ' + lastBoss);
                lastBoss = def.cells;
            } else {
                wc.push(def.cells);
            }
            // Làn của cơ chế màn này phải sạch (mỗi ô một làn, làn liền ô), soát
            // TỪNG luật con của combo / seq. Mỗi luật con phải có ít nhất một làn.
            B = onNewBoard(def);
            chk = onMechCheck(B);
            if (chk) err.push(tag + ' (' + def.mech + '): ' + chk);
            if (def.mech !== 'static') {
                sets = onMechSets(B);
                for (j = 0; j < sets.length; j++) {
                    if (!sets[j].lanes.length) err.push(tag + ' (' + def.mech + '/' + sets[j].id + '): khong co lan nao');
                }
            }
        }
        bossCells = onLevelDef(ON_LEVEL_COUNT, mode).cells;
        if (mode === ON_MODES[ON_MODES.length - 1].id && bossCells !== ON_CELLS) {
            err.push(ON_MODES[mi].name + ' man ' + ON_LEVEL_COUNT + ': ' + bossCells + ' o, phai la ban goc ' + ON_CELLS);
        }
    }
    return err;
}

// Cho phép chạy file này cả trong node.js (kiểm thử headless) lẫn trong JSB.
// ══ SKIN 4 THẾ GIỚI (reskin 31/10/2026) ════════════════════════════════
//
// Anh duyệt 8 mockup Codex: Rừng / Trại / Biển / Kẹo, "cả 4 và thay đổi cho đỡ nhàm chán". Mỗi thế giới 25 màn
// từ 01/11 (bản đầu 15 màn): 1-25 Rừng, 26-50 Trại, 51-75 Biển, 76-100 Kẹo; sảnh khoác thế giới của màn đang chọn.
// Bộ ảnh cắt bằng tools/on_art.py -> res/Onet/on_<t>_ui (mảnh), on_<t>_tiles (36 ô con vật), on_<t>_bgl / _bgb.
//
// MỘT thế giới nạp tại một thời điểm (atlas UI 2048x~1280 + ô 1024x924 + 2 nền 1440x810 ~ 24 MB RAM texture):
// đổi thế giới thì gỡ bộ cũ rồi nạp đồng bộ bộ mới (~0,1 s, chỉ xảy ra lúc qua màn 25/50/75 hoặc bấm +/- qua ranh
// ở sảnh — đều đứng sau bảng kết màn / một cú bấm).
//
// Tên frame mang tiền tố on_<t>_: SpriteFrameCache dùng chung cả app và addSpriteFrames BỎ QUA tên đã có.
var ON_ART_S       = 1.8;                                    // px atlas / đơn vị thiết kế
var ON_THEMES      = ['jungle', 'farm', 'ocean', 'candy'];
var ON_THEME_NAMES = ['JUNGLE', 'FARM', 'OCEAN', 'CANDY'];
var ON_WORLD_LEN   = 25;   // số màn một thế giới; khuôn màn trong thế giới là ON_WORLD_PLAN (khối THANG MẶT NẠ)

/** Thế giới (0..3) của một màn. Màn quá 100 (chơi tiếp sau đích) vẫn ở thế giới cuối. */
function onWorldOf(level) {
    var w = Math.floor((Math.max(1, level || 1) - 1) / ON_WORLD_LEN);
    return w < 0 ? 0 : (w > 3 ? 3 : w);
}

/**
 * Bảng màu chữ theo thế giới, đo trên mockup: ink = chữ chính, out = viền chữ, title = chữ tiêu đề / số nổi,
 * dim = chữ phụ, line = đường nối + vệt chọn, scrim = lớp mờ sau popup.
 */
// panelInk / panelDim = chữ TRONG ruột popup: Rừng + Biển ruột tối (chữ sáng), Trại + Kẹo ruột kem (chữ nâu).
var ON_SKIN_PAL = {
    jungle: { ink: [255, 246, 222], out: [66, 36, 12],  title: [255, 222, 110], dim: [236, 214, 170],
              line: [255, 214, 90],  scrim: [16, 22, 8, 170],  panelInk: [255, 236, 200], panelDim: [214, 186, 140] },
    farm:   { ink: [255, 248, 230], out: [104, 36, 22], title: [255, 228, 120], dim: [244, 214, 186],
              line: [255, 214, 90],  scrim: [30, 14, 8, 170],  panelInk: [104, 44, 26], panelDim: [150, 92, 60] },
    ocean:  { ink: [255, 255, 255], out: [16, 52, 104], title: [255, 232, 120], dim: [196, 228, 255],
              line: [255, 226, 110], scrim: [6, 20, 44, 170],  panelInk: [255, 255, 255], panelDim: [190, 222, 250] },
    candy:  { ink: [255, 255, 255], out: [112, 56, 40], title: [255, 236, 150], dim: [255, 226, 214],
              line: [255, 214, 90],  scrim: [60, 20, 40, 160], panelInk: [120, 60, 44], panelDim: [168, 112, 96] }
};

// Mảnh kéo Scale9. Tool giữ 30% mỗi cạnh + dải giữa 12 px (compact9); popup giữ nguyên ảnh nên chừa 30%; khung
// popup sảnh không tấm biển (pp_frame) chừa 18% - viền mỏng, dải kéo rộng thì dây leo / kem rắc bị kéo ít hơn.
var ON_NINE_FULL = { popup: 0.3, pp_frame: 0.18 };

// Thế giới đã thay bộ UI vẽ lại sạch bằng Codex (tools/on_kit.py, anh 01/11 "làm lại hết theme jungle, làm kĩ"): chữ tĩnh
// (tên độ khó, tiêu đề popup) vẽ SẴN trong ảnh -> code không viết đè. Mảnh chung on_pi (thẻ Daily, nút CLAIM / x2 / GO /
// DONE, thẻ Shop có tên) cũng đã vẽ chữ sẵn - áp cho mọi thế giới, không theo cờ này. Trại / Biển / Kẹo theo sau (anh
// 02/11: "làm 3 theme còn lại như làm theme 1"); Biển nút độ khó để trống (code viết tên + dòng "N TILES").
var ON_KIT = { jungle: true, farm: true, ocean: true, candy: true };

// Khung bàn cắt THẲNG từ mockup (tools/on_frame.py -> on_<t>_frame.webp, 1,728 px/đv = cỡ mockup): Scale9 chỉ kéo
// 1-1,25 lần nên dây leo / đá / kẹo rắc không nhoè. m = lề ngoài thân khung [trái(=phải), trên, dưới] px (dây leo,
// kem chảy tràn ra), cap = capInsets px [x, y từ trên, w, h], ins = viền + đệm tới ô con vật [trái, trên, phải, dưới]
// đơn vị thiết kế (onLayout xếp bàn trong đó). Bảng do tools/on_frame.py in ra — chạy lại tool thì dán lại.
var ON_FRAME_K = 1.728;
var ON_FRAME_ART = {
    jungle: { m: [26, 18, 26], cap: [61, 43, 1231, 566], ins: [20.3, 14.5, 20.3, 16.2],
        rail: { cap: [68, 232, 12, 16], w: 86.2, h: 300.9, dt: 18.5 }, bt: [[-0.9, 55.3], [-1.2, 142.1], [-0.9, 232.3]] },
    farm: { m: [10, 10, 10], cap: [61, 48, 1198, 635], ins: [29.5, 22, 29.5, 24.3],
        rail: { cap: [65, 167, 12, 16], w: 82.2, h: 294.6, dt: 90.9 }, bt: [[-0.9, 52.7], [-0.9, 143.2], [-0.9, 236.1]] },
    ocean: { m: [8, 8, 10], cap: [52, 39, 1256, 564], ins: [25.5, 17.9, 25.5, 20.3],
        rail: { cap: [61, 259, 12, 16], w: 78.1, h: 349.0, dt: 13.3 }, bt: [[0.0, 67.1], [-0.3, 161.2], [-0.3, 268.2]] },
    candy: { m: [12, 10, 26], cap: [88, 58, 1214, 569], ins: [44, 27.8, 44, 38.2],
        rail: { cap: [71, 300, 12, 16], w: 89.1, h: 318.3, dt: 35.9 }, bt: [[0.0, 63.1], [-0.3, 156.8], [-0.3, 258.7]] }
};

var _onSkinTheme = null;

function _onSkinFiles(t) {
    var r = 'res/Onet/on_' + t;
    return { ui: r + '_ui.webp', uiP: r + '_ui.plist', tl: r + '_tiles.webp', tlP: r + '_tiles.plist',
             fr: r + '_frame.webp', frP: r + '_frame.plist', bgl: r + '_bgl.webp', bgb: r + '_bgb.webp',
             lb: r + '_lobby.webp', lbP: r + '_lobby.plist', hd: r + '_hud.webp', hdP: r + '_hud.plist',
             pp: r + '_pop.webp', ppP: r + '_pop.plist', bh: r + '_bh.webp', bhP: r + '_bh.plist',
             pf: [r + '_pf_daily.webp', r + '_pf_shop.webp', r + '_pf_tasks.webp',
                  r + '_pe_win.webp', r + '_pe_lose.webp'] };
}

// item popup Daily / Shop / Tasks CHUNG 4 thế giới (tools/on_popup.py): nạp một lần, không gỡ khi đổi thế giới
var ON_PI_TEX = 'res/Onet/on_pi.webp', ON_PI_PLIST = 'res/Onet/on_pi.plist';
// món đồ bảng thắng / thua / hồi sinh CHUNG 4 thế giới (tools/on_endpop.py): nạp một lần cùng on_pi
var ON_PE_TEX = 'res/Onet/on_pe.webp', ON_PE_PLIST = 'res/Onet/on_pe.plist';
var _onPiLoaded = false;

/**
 * Nạp bộ ảnh của thế giới `theme` (tên trong ON_THEMES hoặc số 0..3), gỡ bộ đang dùng nếu khác. Đồng bộ.
 * Gỡ cả texture cũ CÙNG KHOÁ trước khi nạp: bản CDN mới đè file cũ thì textureCache vẫn giữ ảnh cũ trong phiên
 * (bài học Minesweeper / anh-cdn-khong-an-ngay-trong-phien).
 */
function onSkinUse(theme) {
    if (typeof theme === 'number') theme = ON_THEMES[theme] || ON_THEMES[0];
    if (_onSkinTheme === theme) return theme;
    onSkinUnload();
    var f = _onSkinFiles(theme);
    try {
        var keys = [f.ui, f.tl, f.fr, f.lb, f.hd, f.pp, f.bh].concat(f.pf);
        for (var i = 0; i < keys.length; i++) {
            if (cc.textureCache.getTextureForKey(keys[i])) cc.textureCache.removeTextureForKey(keys[i]);
        }
        cc.textureCache.addImage(f.ui);
        cc.spriteFrameCache.addSpriteFrames(f.uiP, f.ui);
        cc.textureCache.addImage(f.tl);
        cc.spriteFrameCache.addSpriteFrames(f.tlP, f.tl);
        cc.textureCache.addImage(f.fr);
        cc.spriteFrameCache.addSpriteFrames(f.frP, f.fr);
        // mảnh sảnh cắt từ mockup (tools/on_lobby.py, xem ON_LOBBY_ART ở OnetLobby.js)
        cc.textureCache.addImage(f.lb);
        cc.spriteFrameCache.addSpriteFrames(f.lbP, f.lb);
        // HUD bàn chơi cắt từ mockup (tools/on_hud.py, xem ON_HUD_ART ở OnetGameLayer.js)
        cc.textureCache.addImage(f.hd);
        cc.spriteFrameCache.addSpriteFrames(f.hdP, f.hd);
        // HUD bàn theo mockup onet_themes.png (tools/on_bhud.py, xem ON_BH_ART ở OnetGameLayer.js)
        cc.textureCache.addImage(f.bh);
        cc.spriteFrameCache.addSpriteFrames(f.bhP, f.bh);
        // mảnh popup Daily / Shop / Tasks theo mẫu 01/11 (tools/on_popup.py, xem ON_POP_LAY ở OnetLobby.js)
        cc.textureCache.addImage(f.pp);
        cc.spriteFrameCache.addSpriteFrames(f.ppP, f.pp);
        // khung popup (on_<t>_pf_<kind>.webp, ảnh rời) nạp lúc mở popup; item chung on_pi nạp một lần
        if (!_onPiLoaded) {
            if (cc.textureCache.getTextureForKey(ON_PI_TEX)) cc.textureCache.removeTextureForKey(ON_PI_TEX);
            cc.textureCache.addImage(ON_PI_TEX);
            cc.spriteFrameCache.addSpriteFrames(ON_PI_PLIST, ON_PI_TEX);
            if (cc.textureCache.getTextureForKey(ON_PE_TEX)) cc.textureCache.removeTextureForKey(ON_PE_TEX);
            cc.textureCache.addImage(ON_PE_TEX);
            cc.spriteFrameCache.addSpriteFrames(ON_PE_PLIST, ON_PE_TEX);
            _onPiLoaded = true;
        }
        if (cc.textureCache.getTextureForKey(f.bgl)) cc.textureCache.removeTextureForKey(f.bgl);
        if (cc.textureCache.getTextureForKey(f.bgb)) cc.textureCache.removeTextureForKey(f.bgb);
    } catch (e) { cc.log('onSkinUse ' + theme + ': ' + e); }
    _onSkinTheme = theme;
    return theme;
}

function onSkinUnload() {
    if (!_onSkinTheme) return;
    var f = _onSkinFiles(_onSkinTheme);
    try {
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.uiP);
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.tlP);
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.frP);
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.lbP);
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.hdP);
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.bhP);
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.ppP);
        cc.textureCache.removeTextureForKey(f.ui);
        cc.textureCache.removeTextureForKey(f.tl);
        cc.textureCache.removeTextureForKey(f.fr);
        cc.textureCache.removeTextureForKey(f.lb);
        cc.textureCache.removeTextureForKey(f.hd);
        cc.textureCache.removeTextureForKey(f.bh);
        cc.textureCache.removeTextureForKey(f.pp);
        for (var i = 0; i < f.pf.length; i++) cc.textureCache.removeTextureForKey(f.pf[i]);
        cc.textureCache.removeTextureForKey(f.bgl);
        cc.textureCache.removeTextureForKey(f.bgb);
    } catch (e) { cc.log('onSkinUnload: ' + e); }
    _onSkinTheme = null;
}

function onSkinTheme() { return _onSkinTheme || ON_THEMES[0]; }
function onPal() { return ON_SKIN_PAL[onSkinTheme()]; }

function onC(a, alpha) {
    return cc.color(a[0], a[1], a[2], alpha !== undefined ? alpha : (a.length > 3 ? a[3] : 255));
}

function onFrame(name) {
    var f = cc.spriteFrameCache.getSpriteFrame('on_' + onSkinTheme() + '_' + name);
    if (!f) cc.log('Onet: thieu frame ' + onSkinTheme() + '_' + name);
    return f;
}

/** Sprite atlas, cỡ theo đơn vị thiết kế (đã nhân 1 / ON_ART_S). */
function onSp(name) {
    var f = onFrame(name);
    var sp = f ? new cc.Sprite(f) : new cc.Sprite();
    sp.setScale(1 / ON_ART_S);
    return sp;
}

/** Sprite co ĐỀU cho cao đúng h (đơn vị thiết kế). */
function onSpH(name, h) {
    var sp = onSp(name), cs = sp.getContentSize();
    if (cs.height > 0) sp.setScale(h / cs.height);
    return sp;
}

/** Sprite co ĐỀU cho rộng đúng w. */
function onSpW(name, w) {
    var sp = onSp(name), cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(w / cs.width);
    return sp;
}

/**
 * Khung Scale9 cỡ w x h (đơn vị thiết kế). Góc giữ nguyên tỉ lệ ở cỡ atlas (k = 1 / ON_ART_S); khung nhỏ hơn hai
 * góc cộng lại thì cả khung co theo (k nhỏ hơn) chứ không để góc chồng nhau. Dựng MỘT lần, không đổi cỡ mỗi khung.
 */
function onNine(name, w, h, k) {
    var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : (cc.Scale9Sprite || null);
    var f = onFrame(name);
    if (!f) return new cc.Node();
    var r = f.getOriginalSize();
    var full = ON_NINE_FULL[name];
    var cx = full ? Math.floor(r.width * full) : Math.max(2, Math.floor((r.width - 12) / 2) - 1);
    var cy = full ? Math.floor(r.height * full) : Math.max(2, Math.floor((r.height - 12) / 2) - 1);
    k = k || (1 / ON_ART_S);
    // Khung nhỏ quá: co cả khung (góc nhỏ lại) thay vì để Scale9 bóp méo góc.
    var need = Math.min(w / ((2 * cx + 2) * k), h / ((2 * cy + 2) * k));
    if (need < 1) k *= need;
    if (!S9) {
        var sp = new cc.Sprite(f);
        sp.setScale(w / r.width, h / r.height);
        return sp;
    }
    var n = new S9(f);
    n.setCapInsets(cc.rect(cx, cy, Math.max(1, r.width - 2 * cx), Math.max(1, r.height - 2 * cy)));
    n.setContentSize(cc.size(w / k, h / k));
    n.setScale(k);
    return n;
}

/**
 * Chip icon trái + ruột trống phải (ví ở sảnh / HUD) rộng wpx px atlas: rộng hơn mảnh gốc thì DÃN NGANG bằng Scale9 một
 * cột kéo 2 px ở 58% bề ngang (giữa ruột trống, sau icon) — icon, đầu bo, lá trang trí giữ nguyên, cao không kéo.
 * sc = px atlas -> màn. Dựng MỘT lần khi dựng sảnh / HUD.
 */
function onChip(f, wpx, sc, x, y, parent, z) {
    var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : (cc.Scale9Sprite || null);
    var r = f ? f.getOriginalSize() : cc.size(1, 1), n;
    if (!f) n = new cc.Sprite();
    else if (wpx <= r.width + 0.5 || !S9) n = new cc.Sprite(f);
    else {
        n = new S9(f);
        var cx = Math.floor(r.width * 0.58), cy = Math.floor(r.height * 0.4);
        n.setCapInsets(cc.rect(cx, cy, 2, Math.max(1, r.height - 2 * cy)));
        n.setContentSize(cc.size(wpx, r.height));
    }
    n.setScale(sc);
    n.setPosition(x, y);
    parent.addChild(n, z || 0);
    return n;
}

/** Ô con vật loại 1..36 của thế giới đang nạp, cạnh đúng `size` đơn vị thiết kế. */
function onTileSp(type, size) {
    var n = Math.round(type || 1);
    if (n < 1) n = 1;
    if (n > 36) n = ((n - 1) % 36) + 1;
    var sp = onSp(n < 10 ? 't0' + n : 't' + n);
    var cs = sp.getContentSize();
    if (cs.width > 0 && size > 0) sp.setScale(size / cs.width);
    return sp;
}

/** Nền phủ kín màn (co theo cạnh thiếu, cắt phần thừa), tâm giữa màn. kind = 'bgl' (sảnh) | 'bgb' (bàn chơi). */
function onBgSprite(kind, W, H) {
    var sp = new cc.Sprite(_onSkinFiles(onSkinTheme())[kind]);
    var cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(Math.max(W / cs.width, H / cs.height));
    sp.setPosition(W / 2, H / 2);
    return sp;
}

/**
 * Chữ Lilita One (font mockup). `out` = bề dày viền (0 = không viền), màu viền mặc định là viền của thế giới.
 * enableOutline bọc try: bản JSB nào thiếu thì còn chữ trơn chứ không ném lỗi giữa ctor.
 */
function onTxt(str, size, col, out, outCol) {
    var l = new ccui.Text(str, ON_FONT, size);
    l.setAnchorPoint(cc.p(0.5, 0.5));
    l.setColor(onC(col || onPal().ink));
    if (out) {
        try { l.enableOutline(onC(outCol || onPal().out), out); } catch (e) {}
    }
    return l;
}

/** Cỡ chữ lớn nhất (dò xuống từ size) để chuỗi lọt maxW. ccui.Text rời (không gắn cây) chỉ để đo. */
function onFitSize(str, maxW, size, minSize) {
    var s = size, lo = minSize || 10;
    while (s > lo) {
        var t = new ccui.Text(str, ON_FONT, s);
        if (t.getContentSize().width <= maxW) break;
        s--;
    }
    return s;
}

/**
 * Hiện dần node (lớp mờ sau popup, nền che bàn): độ mờ 0 -> a trong d giây (mặc định 0,2). Lớp mờ KHÔNG phóng theo hộp
 * (anh 02/11: "layer nền đen ko chạy action như popup trông rất lộ mà chỉ fade in nhẹ lên thôi"). LayerColor: độ mờ
 * chính là alpha màu của nó -> a = alpha màu lớp (onC(pal.scrim).a).
 */
function onFadeIn(n, a, d) {
    n.setOpacity(0);
    n.runAction(cc.fadeTo(d || 0.2, a));
    return n;
}

/**
 * ═══ HOẠT CẢNH "WOW" CHO SẢNH + POPUP (anh 05/11) ═══
 *
 * Anh: "khi vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và thích thú". Chỉ THÊM chuyển động -
 * bố cục, luật, kinh tế giữ nguyên. Mọi hằng thời gian / biên độ nằm ở bảng ON_FX dưới đây.
 *
 * Luật chung (bẫy JSB đã gặp ở game khác):
 *  - hoạt cảnh VÀO kết thúc đúng toạ độ / scale / độ mờ cũ (đọc lại TRƯỚC khi dời); vùng chạm luôn đặt theo chỗ CUỐI và
 *    không khoá chạm trong lúc chạy;
 *  - ccui.Text / Scale9 không mờ tin được trên JSB -> chữ chỉ bung / trượt (ẩn tới lượt bằng setVisible); độ mờ chỉ
 *    dùng cho sprite thường + lớp mờ; lúc RÚT popup có fadeOut cascade nhưng node bị gỡ ngay sau 0,12 s nên chữ có
 *    không mờ cũng không đọng lại;
 *  - repeatForever phải là action NGOÀI CÙNG: vòng lặp bắt đầu trễ = sequence(delay, callFunc(runAction(repeatForever
 *    TẠO MỚI))) - action tạo sẵn để lâu mới chạy có thể chết câm;
 *  - cc.scaleTo nhận số TUYỆT ĐỐI: nhân với scale gốc (sx / sy riêng - chữ hay bị ép ngang);
 *  - cc.moveTo / moveBy là "stackable": không setPosition node đang trượt (xem _rollCoinTo ở sảnh);
 *  - mảnh lấp lánh = sao có sẵn của thế giới (on_<t>_star_big, thiếu thì on_pe_star) cộng sáng - atlas Onet không có
 *    mảnh sparkle / vệt sáng riêng; không tự vẽ bằng DrawNode.
 */
var ON_FX = {
    // popup
    scrim: 0.15,          // lớp mờ hiện dần (giây)
    boxFrom: 0.55,        // khối popup (khung + tiêu đề + nội dung + nút) bung 0,55 -> 1,04 -> 1
    boxOver: 1.04,
    boxUp: 0.15,          //   pha phồng (easeOut)
    boxDown: 0.08,        //   pha về đúng cỡ - tổng ~0,23 s
    itemAt: 0.12,         // nội dung bắt đầu hiện (giữa lúc khối đang bung)
    itemGap: 0.07,        // so le giữa hai ô / hàng / nút
    itemIn: 0.26,         // một ô nảy lên: 0 -> 1,08 -> 1
    itemOver: 1.08,
    itemRise: 14,         //   kèm trồi lên (đv)
    letterGap: 0.028,     // tiêu đề cong bảng thắng: từng chữ bật so le
    count: 0.5,           // số đếm lên (giây)
    countSteps: 14,       //   số bước đổi chữ (không đổi mỗi khung)
    bump: 1.16,           // ô vừa nhận / vừa mua phồng một nhịp
    closeT: 0.12,         // rút khi đóng: 0,12 s về 0,85 + mờ, rồi gỡ (đang rút không nhận chạm)
    closeTo: 0.85,
    breathT: 0.7,         // nút chính "thở": nửa chu kỳ (vòng 1,4 s)
    breathK: 1.05,        //   biên độ
    twT: 0.5,             // một nhịp lấp lánh: nở + xoay + tắt
    twH: 18,              //   cỡ sao lấp lánh (đv)
    burstN: 6,            // chùm sao toé ra (logo rơi xuống, sao bảng thắng đập vào, nhận thưởng)
    burstT: 0.45,
    // sảnh: mỗi lần vào sảnh / đổi thế giới các cụm hiện lần lượt trong ~0,85 s rồi vào vòng lặp nhẹ
    lbIn: 0.3,            // một cụm trượt / bung vào
    lbLogoDY: 170,        // logo rơi từ trên xuống (đv), easeBackOut nảy nhẹ
    lbLogoT: 0.5,
    lbSlide: 140,         // back / ví trượt từ mép vào (đv)
    lbRowDX: 300,         // hàng con vật trượt từ phải vào
    lbRise: 90,           // DAILY / TASKS / SHOP trồi từ dưới lên
    lbGap: 0.065,         // nút so le
    lbBtnFrom: 0.6,       // nút bung 0,6 -> 1,06 -> 1
    lbBtnOver: 1.06,
    lbMascotDY: 190,      // linh vật rơi xuống bệ
    lbPlayBounce: 0.3,    // PLAY: thở 2 nhịp rồi nảy một cú (squash) + nghỉ
    lbDaily: 0.8,         // popup điểm danh tự bật SAU khi sảnh hiện xong
    lbTwPer: [2.3, 2.9, 2.6, 3.3],     // chu kỳ 4 sao lấp lánh quanh logo / PLAY / linh vật
    lbDrift: 6.5          // hạt sáng trôi chậm lên (chu kỳ một lượt, giây)
};

/** Blend cộng sáng cho mảnh lấp lánh (texture premultiplied thì ONE, không thì SRC_ALPHA) - như ALArt.additive. */
function onFxAdd(sp) {
    var tx = sp.getTexture && sp.getTexture();
    var pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
    sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    return sp;
}

/** Mảnh sao lấp lánh của thế giới đang nạp (sao vàng on_<t>_star_big; thiếu thì sao bảng kết màn on_pe_star). */
function onFxStarFrame() {
    return cc.spriteFrameCache.getSpriteFrame('on_' + onSkinTheme() + '_star_big') ||
           cc.spriteFrameCache.getSpriteFrame('on_pe_star');
}

/**
 * Bung một node vào chỗ CUỐI hiện tại: ẩn tới lượt (trễ d giây), rồi from -> over -> đúng scale cũ (opt.t giây), có thể
 * kèm trồi từ dưới lên opt.rise đv. opt = { from, over, t, rise }. Trả về thời điểm xong.
 */
function onFxPop(n, d, opt) {
    opt = opt || {};
    var sx = n.getScaleX(), sy = n.getScaleY(), p = n.getPosition();
    var from = opt.from === undefined ? 0 : opt.from, over = opt.over || ON_FX.itemOver, t = opt.t || ON_FX.itemIn;
    var rise = opt.rise || 0;
    n.setVisible(false);
    n.setScale(sx * from, sy * from);
    if (rise) n.setPosition(p.x, p.y - rise);
    var grow = cc.sequence(cc.scaleTo(t * 0.62, sx * over, sy * over).easing(cc.easeOut(2)), cc.scaleTo(t * 0.38, sx, sy));
    var go = rise ? cc.spawn(grow, cc.moveTo(t * 0.62, cc.p(p.x, p.y)).easing(cc.easeOut(2))) : grow;
    n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { n.setVisible(true); }), go));
    return d + t;
}

/** Trượt vào chỗ CUỐI hiện tại từ (dx, dy) lệch, ẩn tới lượt; easeBackOut = vượt nhẹ rồi về (logo rơi "nảy"). */
function onFxSlide(n, d, dx, dy, t) {
    var p = n.getPosition();
    n.setVisible(false);
    n.setPosition(p.x + dx, p.y + dy);
    n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { n.setVisible(true); }),
                            cc.moveTo(t || ON_FX.lbIn, cc.p(p.x, p.y)).easing(cc.easeBackOut())));
    return d + (t || ON_FX.lbIn);
}

/** Sprite hiện dần + phóng nhẹ 0,92 -> 1 (tấm khung lớn: bung mạnh trông nặng nề). */
function onFxFadeGrow(sp, d, t) {
    var sx = sp.getScaleX(), sy = sp.getScaleY(), o = sp.getOpacity();
    sp.setOpacity(0);
    sp.setScale(sx * 0.92, sy * 0.92);
    sp.runAction(cc.sequence(cc.delayTime(d),
                             cc.spawn(cc.fadeTo(t, o), cc.scaleTo(t, sx, sy).easing(cc.easeBackOut()))));
}

/**
 * Hiện dần + trồi lên rise đv về đúng chỗ cũ (node gom nhiều sprite - vd tiêu đề cong RT: phóng quanh gốc node là lệch).
 * Cần cascade opacity (bật ở đây); con là sprite thường thì mờ được trên JSB.
 */
function onFxFadeRise(n, d, rise, t) {
    var x = n.getPositionX(), y = n.getPositionY(), o = n.getOpacity();
    n.setCascadeOpacityEnabled(true);
    n.setOpacity(0);
    n.setPosition(x, y - rise);
    n.runAction(cc.sequence(cc.delayTime(d),
                            cc.spawn(cc.fadeTo(t, o), cc.moveTo(t, x, y).easing(cc.easeBackOut()))));
}

/**
 * Nút chính "thở" scale gốc (sx, sy) <-> x k, bắt đầu sau d giây. sx / sy truyền vào khi node đang bị bung (scale lúc
 * gọi chưa phải scale cuối).
 */
function onFxBreathe(n, d, sx, sy, k, T) {
    if (sx === undefined) { sx = n.getScaleX(); sy = n.getScaleY(); }
    k = k || ON_FX.breathK; T = T || ON_FX.breathT;
    n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
        n.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(T, sx * k, sy * k).easing(cc.easeSineInOut()),
            cc.scaleTo(T, sx, sy).easing(cc.easeSineInOut()))));
    })));
}

/** Phồng một nhịp (ô vừa nhận / vừa mua): x ON_FX.bump rồi về đúng scale gốc. */
function onFxBump(n, sx, sy) {
    if (sx === undefined) { sx = n.getScaleX(); sy = n.getScaleY(); }
    n.runAction(cc.sequence(cc.scaleTo(0.09, sx * ON_FX.bump, sy * ON_FX.bump).easing(cc.easeOut(2)),
                            cc.scaleTo(0.16, sx, sy).easing(cc.easeBackOut())));
}

/** Lắc ngang (bấm mua thiếu xu): lệch a đv 4 nhịp rồi về đúng chỗ. */
function onFxShake(n, a) {
    var p = n.getPosition();
    a = a || 5;
    n.runAction(cc.sequence(cc.moveTo(0.04, cc.p(p.x + a, p.y)), cc.moveTo(0.04, cc.p(p.x - a, p.y)),
                            cc.moveTo(0.04, cc.p(p.x + a * 0.5, p.y)), cc.moveTo(0.04, cc.p(p.x, p.y))));
}

/**
 * Sao lấp lánh tại (x, y) của `parent`: nở + xoay rồi tắt, lặp mỗi `per` giây, bắt đầu sau d giây (lệch pha giữa các
 * sao). Cỡ h đv. Không có mảnh sao thì thôi (trả null).
 */
function onFxTwinkle(parent, x, y, h, d, per, z) {
    var f = onFxStarFrame();
    if (!f) return null;
    var sp = new cc.Sprite(f), s = (h || ON_FX.twH) / Math.max(1, f.getOriginalSize().height), T = ON_FX.twT;
    onFxAdd(sp);
    sp.setPosition(x, y);
    sp.setScale(0);
    parent.addChild(sp, z || 0);
    sp.runAction(cc.sequence(cc.delayTime(d || 0), cc.callFunc(function () {
        sp.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.sequence(cc.scaleTo(T * 0.4, s).easing(cc.easeOut(2)), cc.scaleTo(T * 0.6, 0).easing(cc.easeIn(2))),
                     cc.rotateBy(T, 120)),
            cc.delayTime(Math.max(0.05, (per || 2.4) - T)))));
    })));
    return sp;
}

/**
 * Chùm sao toé ra từ (x, y) (một lần rồi tự gỡ): n sao bay ra bán kính r đv, nở rồi tắt + mờ dần. Trễ d giây.
 */
function onFxBurst(parent, x, y, r, h, d, n, z) {
    var f = onFxStarFrame();
    if (!f) return;
    n = n || ON_FX.burstN;
    var T = ON_FX.burstT, s0 = (h || ON_FX.twH) / Math.max(1, f.getOriginalSize().height);
    for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + 0.4, s = s0 * (i % 2 ? 0.7 : 1);
        var sp = new cc.Sprite(f);
        onFxAdd(sp);
        sp.setPosition(x, y);
        sp.setScale(0);
        parent.addChild(sp, z || 0);
        sp.runAction(cc.sequence(cc.delayTime(d || 0),
            cc.spawn(cc.moveTo(T, cc.p(x + Math.cos(a) * r, y + Math.sin(a) * r)).easing(cc.easeOut(2)),
                     cc.sequence(cc.scaleTo(T * 0.35, s).easing(cc.easeOut(2)), cc.scaleTo(T * 0.65, s * 0.2)),
                     cc.sequence(cc.delayTime(T * 0.45), cc.fadeOut(T * 0.55)),
                     cc.rotateBy(T, 150)),
            cc.removeSelf()));
    }
}

/**
 * Hạt sáng trôi chậm lên (nền sảnh): từ (x, y) trôi (dx, dy) trong `per` giây, hiện dần - tắt dần, lặp. Đặt lại chỗ
 * xuất phát bằng callFunc GIỮA hai lượt (không setPosition lúc moveBy đang chạy - stackable).
 */
function onFxDrift(parent, x, y, dx, dy, h, d, per, z) {
    var f = onFxStarFrame();
    if (!f) return null;
    var sp = new cc.Sprite(f), s = h / Math.max(1, f.getOriginalSize().height);
    per = per || ON_FX.lbDrift;
    onFxAdd(sp);
    sp.setScale(s);
    sp.setOpacity(0);
    sp.setPosition(x, y);
    parent.addChild(sp, z || 0);
    sp.runAction(cc.sequence(cc.delayTime(d || 0), cc.callFunc(function () {
        sp.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(function () { sp.setPosition(x, y); sp.setOpacity(0); }),
            cc.spawn(cc.moveBy(per, dx, dy),
                     cc.sequence(cc.fadeTo(per * 0.3, 190), cc.delayTime(per * 0.4), cc.fadeTo(per * 0.3, 0)),
                     cc.rotateBy(per, 200)))));
    })));
    return sp;
}

/**
 * Số đếm lên: nhãn `t` chạy from -> to (chuỗi = pre + số + suf) trong dur giây, bắt đầu sau d; ON_FX.countSteps bước
 * (không đổi chữ mỗi khung), bước cuối là ĐÚNG chuỗi đích rồi nảy nhẹ. Nhãn bị gỡ thì action chết theo.
 */
function onFxCount(t, from, to, d, pre, suf, dur) {
    pre = pre || ''; suf = suf || ''; dur = dur || ON_FX.count;
    var n = ON_FX.countSteps, acts = [cc.delayTime(d || 0)], i, sx = t.getScaleX(), sy = t.getScaleY();
    t.setString(pre + from + suf);
    for (i = 1; i <= n; i++) {
        var f = 1 - (1 - i / n) * (1 - i / n);                 // nhanh rồi chậm dần
        var v = (i === n) ? to : Math.round(from + (to - from) * f);
        acts.push(cc.delayTime(dur / n));
        acts.push(cc.callFunc((function (v) { return function () { t.setString(pre + v + suf); }; })(v)));
    }
    acts.push(cc.scaleTo(0.07, sx * 1.15, sy * 1.15), cc.scaleTo(0.12, sx, sy));
    t.runAction(cc.sequence.apply(cc, acts));
}

/**
 * Rút popup: khối `box` (khung + nội dung) về ON_FX.closeTo + mờ (cascade), lớp mờ `scrim` (nếu có) tắt dần, xong gọi
 * done (gỡ node). Người gọi tự chặn chạm trong lúc rút (cờ đóng).
 */
function onFxClose(box, scrim, done) {
    var T = ON_FX.closeT, sx = box.getScaleX(), sy = box.getScaleY();
    box.stopAllActions();
    box.setCascadeOpacityEnabled(true);
    box.runAction(cc.spawn(cc.scaleTo(T, sx * ON_FX.closeTo, sy * ON_FX.closeTo).easing(cc.easeIn(2)), cc.fadeOut(T)));
    if (scrim) scrim.runAction(cc.fadeTo(T, 0));
    box.runAction(cc.sequence(cc.delayTime(T), cc.callFunc(function () { if (done) done(); })));
}

/** Khối popup bung 0,55 -> 1,04 -> 1 (~0,23 s) quanh điểm neo của nó (scale gốc 1). */
function onFxBox(box) {
    box.setScale(ON_FX.boxFrom);
    box.runAction(cc.sequence(cc.scaleTo(ON_FX.boxUp, ON_FX.boxOver).easing(cc.easeOut(2)),
                              cc.scaleTo(ON_FX.boxDown, 1.0)));
}

/**
 * Tâm dọc biển tên của khung popup `panel` (onNine('popup', ...)) có mép trên ở `top`, cao `ph`: ON_KIT_ART[thế giới]
 * .plank = px từ mép trên khung tới tâm mặt biển (tools/on_kit.py) x tỉ lệ khung; thế giới chưa đo thì 8,5 % cao như cũ.
 */
function onPlankY(panel, top, ph) {
    var A = (typeof ON_KIT_ART !== 'undefined') ? ON_KIT_ART[onSkinTheme()] : null;
    if (!A || !A.plank) return top - ph * 0.085;
    return top - A.plank * panel.getScaleY();
}

/**
 * Hộp thoại dùng chung (popup rời game / hồi sinh / thông báo): khung popup của thế giới đang nạp, tiêu đề trên
 * biển tên, nút xanh / cam / lam. Giữ các chốt của Popups.js: nuốt hết chạm, cửa sổ điếc `deaf` giây đầu.
 *
 * opt = { title, sub, note, buttons: [{ text, kind: 'g' | 'o' | 'b', cb, main }], deaf, onOutside, pop, sparkle, w, h }
 * Trả { node, close(ngay) }. Nút ăn lúc NHẢ tay (trượt ra khỏi nút là huỷ). main = nút chính "thở"; sparkle = sao lấp
 * lánh quanh biển tên + góc khung (LEAVE GAME?). close() RÚT hộp (0,12 s, đang rút nuốt chạm) rồi gỡ; close(true) gỡ ngay.
 */
function onDialog(layer, opt) {
    var W = layer._W, H = layer._H, pal = onPal(), F = ON_FX, anim = (opt.pop !== false);
    var node = new cc.Node();
    layer.addChild(node, 200);

    var sc = onC(pal.scrim), scrim = new cc.LayerColor(sc, W, H);
    node.addChild(scrim, 0);
    // hộp (khung + chữ + nút) cỡ cả màn neo giữa -> bật ra quanh tâm màn; lớp mờ đứng ngoài, chỉ hiện dần
    var box = new cc.Node();
    box.setContentSize(cc.size(W, H));
    box.setAnchorPoint(cc.p(0.5, 0.5));
    box.setPosition(W / 2, H / 2);
    node.addChild(box, 1);

    var btns = opt.buttons || [];
    var bw = 168, bh = 54, bgap = 22;
    var pw = opt.w || Math.max(420, btns.length * bw + (btns.length - 1) * bgap + 90);
    pw = Math.min(pw, W - 40);
    var ph = opt.h || (opt.note ? 286 : 256);
    var px = (W - pw) / 2, py = (H - ph) / 2;

    var panel = onNine('popup', pw, ph);
    panel.setPosition(W / 2, H / 2);
    box.addChild(panel, 0);

    // Nội dung hiện so le SAU khi khối bung (anh 05/11 "wow"): tiêu đề -> dòng phụ -> từng nút; chữ chỉ bung (không mờ)
    var at = F.itemAt, seq = 0;
    var pop = function (n) { if (anim) onFxPop(n, at + (seq++) * F.itemGap, { rise: F.itemRise }); };

    // tiêu đề đúng tâm mặt biển tên (anh 02/11: "Popup leave game title đặt hơi cao, đặt vào giữa slot bên dưới")
    var plankY = onPlankY(panel, py + ph, ph);
    var t = onTxt(opt.title, onFitSize(opt.title, pw * 0.5, 30, 18), pal.title, 3);
    t.setPosition(W / 2, plankY);
    box.addChild(t, 1);
    pop(t);

    if (opt.sub) {
        var s = onTxt(opt.sub, 20, pal.panelInk, 0);
        s.setPosition(W / 2, py + ph - 108);
        box.addChild(s, 1);
        pop(s);
    }
    if (opt.note) {
        var nt = onTxt(opt.note, 22, pal.title, 2);
        nt.setPosition(W / 2, py + ph - 144);
        box.addChild(nt, 1);
        pop(nt);
    }

    var rects = [], i;
    var total = btns.length * bw + (btns.length - 1) * bgap;
    var bx0 = W / 2 - total / 2, by = py + 40;
    for (i = 0; i < btns.length; i++) {
        var b = btns[i], cx = bx0 + i * (bw + bgap) + bw / 2, cy = by + bh / 2;
        // holder = nhún khi BẤM (press); inner = bung vào + "thở" - tách hai node để hai việc không giành scale
        var holder = new cc.Node();
        holder.setPosition(cx, cy);
        box.addChild(holder, 1);
        var inner = new cc.Node();
        holder.addChild(inner, 0);
        inner.addChild(onNine('btn_' + (b.kind || 'g'), bw, bh), 0);
        var lb = onTxt(b.text, onFitSize(b.text, bw - 24, 24, 14), [255, 255, 255], 2, [40, 40, 40]);
        lb.setPosition(0, 2);
        inner.addChild(lb, 1);
        var endAt = at + seq * F.itemGap + F.itemIn;
        pop(inner);
        if (b.main) onFxBreathe(inner, anim ? endAt + 0.1 : 0, 1, 1);
        rects.push({ x: cx - bw / 2, y: by, w: bw, h: bh, holder: holder, cb: b.cb });
    }

    // Lấp lánh cho có hồn (anh 05/11 - LEAVE GAME?): sao nở / tắt lệch pha ở hai đầu biển tên + hai góc chéo khung
    if (opt.sparkle) {
        var tw = t.getContentSize().width, tws = [
            [W / 2 - tw / 2 - 16, plankY + 12, 20, 2.1], [W / 2 + tw / 2 + 14, plankY - 6, 15, 2.6],
            [px + 26, py + 26, 17, 2.9], [px + pw - 24, py + ph - 70, 15, 2.4]];
        for (i = 0; i < tws.length; i++) {
            onFxTwinkle(box, tws[i][0], tws[i][1], tws[i][2], (anim ? 0.45 : 0) + i * 0.5, tws[i][3], 3);
        }
    }

    // Bật ra khi mở: lớp mờ hiện dần 0,15 s, cả khối bung 0,55 -> 1,04 -> 1 (ON_FX). Không còn dừng director (xem
    // onLeavePopup) nên sao lấp lánh / nút thở chạy suốt lúc hộp mở.
    if (anim) {
        onFadeIn(scrim, sc.a, F.scrim);
        onFxBox(box);
    }

    var closed = false, down = -1;
    var deafUntil = Date.now() + Math.round((opt.deaf || 0) * 1000);
    function hit(p) {
        for (var k = 0; k < rects.length; k++) {
            var r = rects[k];
            if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return k;
        }
        return -1;
    }
    function press(k) {
        if (down >= 0) rects[down].holder.setScale(1);
        down = k;
        if (k >= 0) rects[k].holder.setScale(0.95);
    }
    var api = {
        node: node,
        // rút (0,12 s) rồi gỡ; `now` = gỡ ngay (sắp thay scene). closed bật ngay -> đang rút nuốt chạm, không bấm lại được
        close: function (now) {
            if (closed) return;
            closed = true;
            if (now || !anim) { node.removeFromParent(true); return; }
            onFxClose(box, scrim, function () { node.removeFromParent(true); });
        }
    };
    cc.eventManager.addListener({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch) {
            if (closed) return true;
            if (Date.now() < deafUntil) return true;
            press(hit(touch.getLocation()));
            return true;
        },
        onTouchMoved: function (touch) {
            if (closed) return;
            if (down >= 0 && hit(touch.getLocation()) !== down) press(-1);
        },
        onTouchEnded: function (touch) {
            if (closed) return;
            var p = touch.getLocation(), k = down;
            press(-1);
            if (k >= 0 && hit(p) === k) {
                if (rects[k].cb) rects[k].cb(api);
                return;
            }
            if (opt.onOutside && (p.x < px || p.x > px + pw || p.y < py || p.y > py + ph)) opt.onOutside(api);
        },
        onTouchCancelled: function () { if (!closed) press(-1); }
    }, node);
    return api;
}

/**
 * Popup rời game (thay _showExitPopup của Popups.js — popup chung chỉ đổi được màu, không khoác được khung của
 * thế giới). YES về danh sách game; NO / chạm ngoài hộp / back cứng lần hai thì đóng (rút 0,12 s).
 *
 * KHÔNG dừng director nữa (anh 05/11 - brief "wow"): popup này chỉ mở ở SẢNH, dừng director thì sao lấp lánh / nút thở
 * đứng im (và setTimeout của noti cũng treo theo - xem ghi nhớ popup-leave-game-pause-treo-noti). Hộp vẫn nuốt mọi chạm
 * nên sảnh bên dưới không bấm xuyên được. resume() giữ lại phòng director đang bị dừng từ chỗ khác.
 */
function onLeavePopup(layer) {
    if (layer._onLeave) { layer._onLeave.close(); layer._onLeave = null; cc.director.resume(); return; }
    var d = onDialog(layer, {
        title: 'LEAVE GAME?',
        sub: 'BACK TO THE GAME LIST',
        sparkle: true,
        buttons: [
            { text: 'YES', kind: 'o', cb: function () {
                layer._onLeave = null;
                cc.director.resume();
                GameUtils.backToMainScene();
            } },
            { text: 'NO', kind: 'g', main: true, cb: function (d) {
                d.close(); layer._onLeave = null; cc.director.resume();
            } }
        ],
        onOutside: function (d) { d.close(); layer._onLeave = null; cc.director.resume(); }
    });
    layer._onLeave = d;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        ON_ROWS: ON_ROWS, ON_COLS: ON_COLS, ON_TYPES: ON_TYPES,
        ON_COPIES: ON_COPIES, ON_CELLS: ON_CELLS,
        ON_MASKS: ON_MASKS, ON_LEVELS: ON_LEVELS,
        ON_LEVEL_COUNT: ON_LEVEL_COUNT, ON_LADDER_N: ON_LADDER_N,
        ON_MODES: ON_MODES, ON_MODE_SPP: ON_MODE_SPP, ON_MODE_KIND: ON_MODE_KIND,
        ON_MODE_SPAN: ON_MODE_SPAN,
        onModeMask: onModeMask, onLevelFrac: onLevelFrac,
        ON_WORLD_BAND: ON_WORLD_BAND, ON_WORLD_PLAN: ON_WORLD_PLAN, ON_WORLD_LEN: ON_WORLD_LEN,
        onLevelSlot: onLevelSlot, onLevelPos: onLevelPos, onLevelIsBoss: onLevelIsBoss,
        onModeRung: onModeRung, onModePlan: onModePlan, onWorldOf: onWorldOf,
        ON_MECHS: ON_MECHS, ON_MECH_PLAN: ON_MECH_PLAN,
        ON_MOVE_SEC: ON_MOVE_SEC, ON_MECH_BANNER_SEC: ON_MECH_BANNER_SEC,
        ON_MECH_SWITCHES: ON_MECH_SWITCHES, ON_MECH_EVERY_MIN: ON_MECH_EVERY_MIN,
        ON_MECH_SWITCH_SEC: ON_MECH_SWITCH_SEC,
        onMechDef: onMechDef, onLevelMech: onLevelMech,
        onMechLanes: onMechLanes, onSetMech: onSetMech,
        onApplyMech: onApplyMech, onMechCheck: onMechCheck,
        onGatherLanes: onGatherLanes, onMechSets: onMechSets,
        ON_COIN_BOSS: ON_COIN_BOSS,
        ON_TIER_COLORS: ON_TIER_COLORS, ON_TIER_NAMES: ON_TIER_NAMES,
        onModeColor: onModeColor, onLevelTier: onLevelTier,
        onTierColor: onTierColor, onTierName: onTierName,
        onShade: onShade, onInkOn: onInkOn,
        ON_FREE_HINTS: ON_FREE_HINTS, ON_PT_PER_PAIR: ON_PT_PER_PAIR,
        ON_BOOSTERS: ON_BOOSTERS, ON_TIME_BONUS: ON_TIME_BONUS,
        ON_CELL_MIN: ON_CELL_MIN, ON_CELL_MAX: ON_CELL_MAX,
        ON_CELL_RADIUS: ON_CELL_RADIUS, ON_BAR_H: ON_BAR_H,
        ON_TIME_BASE: ON_TIME_BASE, ON_TIME_FLOOR: ON_TIME_FLOOR,
        ON_ICON_R: ON_ICON_R,
        onMaskCells: onMaskCells, onFlipMask: onFlipMask,
        onLevelTypes: onLevelTypes, onLevelDef: onLevelDef,
        onSplitPairs: onSplitPairs,
        onIdx: onIdx, onNewBoard: onNewBoard, onInMask: onInMask,
        onRng: onRng, onShuffleArray: onShuffleArray,
        onDealLevel: onDealLevel, onRemaining: onRemaining,
        onLineClear: onLineClear, onFindPath: onFindPath, onMatch: onMatch,
        onFindPair: onFindPair, onHasMove: onHasMove, onRemovePair: onRemovePair,
        onShuffleGrid: onShuffleGrid, onShuffleUntilMove: onShuffleUntilMove,
        onLevelTime: onLevelTime, onStars: onStars,
        onLevelBaseScore: onLevelBaseScore, onLevelCoins: onLevelCoins,
        onBoosterDef: onBoosterDef,
        onLayout: onLayout, onRoundRect: onRoundRect,
        onCellCX: onCellCX, onCellCY: onCellCY,
        onCellAt: onCellAt, onValidateLevels: onValidateLevels
    };
}
