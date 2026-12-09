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
var ON_CELLS = ON_ROWS * ON_COLS;   // 144 — bàn đầy của bản gốc, cũng là màn 60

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
// Cách sửa KHÔNG phải là viết thêm bốn bảng màn. ON_LEVELS đã là một cái thang
// 60 nấc xếp theo cỡ (8 ô -> 144 ô); chỉ cần mỗi độ khó ĐI MỘT ĐOẠN KHÁC NHAU
// của cái thang đó. Màn n của một chế độ trỏ vào nấc:
//
//     nac = lo + (hi - lo) * (n - 1) / 59
//
// Bốn cửa sổ dưới đây chọn theo ba ràng buộc:
//   1. Ở CÙNG một số màn, bốn chế độ phải chênh nhau đủ để mắt đọc ra ngay. Màn
//      1:  8 / 12 / 16 / 20 ô. Màn 30:  22 / 36 / 42 / 48. Màn 60: 40 / 54 / 86
//      / 144. Chênh thấp nhất là 1,7 lần, cao nhất 3,6 lần.
//   2. HARD phải KẾT ở nấc 60 — bàn 9x16 = 144 ô của bản gốc. Mất mốc đó là mất
//      luôn ý nghĩa "clone này kết thúc ở chính bàn của bản gốc".
//   3. VERY EASY phải MỞ ở nấc 1 (8 ô), vì đó là chỗ người chưa biết luật vào.
//
// Cái giá: cửa sổ hẹp hơn 60 nấc thì hai màn liền nhau rơi trúng cùng một mặt
// nạ (VERY EASY có 30 nấc cho 60 màn nên gần như màn nào cũng lặp một lần).
// onLevelDef() trả bằng cách LẬT mặt nạ ở lần lặp thứ hai — không phải hình mới,
// nhưng là hình khác chiều, cộng với số loại con vật vẫn tăng đều theo số màn
// thật. Mặt nạ đối xứng thì lật ra chính nó và hai màn đó đúng là giống nhau;
// đổi lại là không phải vẽ thêm 180 mặt nạ nữa.
var ON_MODE_SPAN = [
    { lo:  1, hi: 30 },   // VERY EASY :   8 ->  40 ô
    { lo:  3, hi: 44 },   // EASY      :  12 ->  54 ô
    { lo:  9, hi: 54 },   // MEDIUM    :  16 ->  86 ô
    { lo: 16, hi: 60 }    // HARD      :  20 -> 144 ô
];

/**
 * Màn số `level` của độ khó `mode` lấy mặt nạ ở nấc nào của ON_LEVELS (1..60).
 *
 * mode rỗng/0 -> trả thẳng level, tức đi nguyên cái thang. Nhánh đó chỉ còn cho
 * onValidateLevels và cho code cũ nào lỡ quên truyền mode; mọi đường gọi trong
 * game đều có mode thật.
 */
function onModeMask(mode, level) {
    if (level < 1) level = 1;
    if (level > ON_LEVEL_COUNT) level = ON_LEVEL_COUNT;
    var w = ON_MODE_SPAN[(mode || 0) - 1];
    if (!w) return level;
    return Math.round(w.lo + (w.hi - w.lo) * (level - 1) / (ON_LEVEL_COUNT - 1));
}

// ═══ MÀU THEO ĐỘ KHÓ ════════════════════════════════════════════════
//
// Chủ dự án: "màu nút level khác nhau theo độ khó (dễ = xanh lá, vừa = vàng/cam,
// khó = đỏ)". Sảnh có HAI thứ mang nghĩa độ khó, và cả hai đều phải nhuộm, nếu
// không thì màu nói một nửa câu chuyện:
//
//   1. BỐN CHIP CHẾ ĐỘ (VERY EASY .. HARD) — độ khó do người chơi CHỌN.
//   2. HÀNG "LEVEL n / 60" ngay dưới lưới chip — lấy LẠI ĐÚNG màu của chip đang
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
 * Bậc khó (0..3) của màn `level` ở chế độ `mode`, chia đều thang 60 nấc.
 *
 * Chia đều chứ không đặt ngưỡng tay: mọi con số khác trong file này (số ô, số
 * loại, thời gian) đều nội suy tuyến tính trên cùng thang đó, đặt ngưỡng riêng
 * ở đây là đẻ ra một định nghĩa "khó" thứ hai, và hai định nghĩa thì sớm muộn
 * cũng lệch nhau.
 */
function onLevelTier(mode, level) {
    var nac = onModeMask(mode, level);
    var t = Math.floor((nac - 1) * ON_TIER_COLORS.length / ON_LEVEL_COUNT);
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

    // ── Cỡ mở màn: 8-22 ô (4-11 cặp) ────────────────────────────────
    // Chủ dự án dặn "mấy vòng đầu cho ít thôi". 4 cặp ở màn 1 là đủ để hiểu
    // luật trong 20 giây mà không ai thua.
    duo: [
        '####',
        '####'
    ],
    bar: [
        '######',
        '######'
    ],
    gem_s: [
        '.##.',
        '####',
        '####',
        '.##.'
    ],
    step_s: [
        '##....',
        '####..',
        '######'
    ],
    hex_s: [
        '.####.',
        '######',
        '.####.'
    ],
    // frame_s có lỗ giữa: dạy người chơi rằng đường nối chui qua chỗ trống được.
    frame_s: [
        '######',
        '#....#',
        '#....#',
        '######'
    ],
    rect_4x2: [
        '########',
        '########'
    ],
    zigzag: [
        '######....',
        '..######..',
        '....######'
    ],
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
    // full = ĐÚNG bàn của bản gốc: 9x16 = 144 ô = 36 loại x 4 quân. Cố ý để nó
    // làm màn cuối — người chơi đi hết 60 màn thì "về đích" ở đúng bàn gốc.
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
// BẢNG 60 MÀN
// ═════════════════════════════════════════════════════════════════════
//
// ═══ VÌ SAO ĐÚNG 60 MÀN, KHÔNG PHẢI 100 NHƯ BẢN GỐC ═══
//
// Bản gốc khai 100 màn (bảng thời gian i3.s bão hoà ở màn 71/100) nhưng cả 100
// màn ĐỀU LÀ MỘT BÀN 9x16 rải lại — chỉ có đồng hồ ngắn dần. Đó là 100 lần chơi
// cùng một màn. Không chép cách đó.
//
// Ở đây mỗi màn là một HÌNH KHÁC NHAU, và mỗi hình phải tự nó đáng chơi. Con số
// 60 đến từ ba ràng buộc gặp nhau, không phải chọn cho tròn:
//
//   1. Có 44 mặt nạ vẽ được mà vẫn khác nhau rõ ràng bằng mắt (thư viện trên).
//      Vẽ ép thêm chỉ ra hình trùng ý.
//   2. Lật được 16 mặt nạ bất đối xứng -> trần thực tế là 60.
//   3. 60 màn x trung bình ~2 phút = khoảng 2 giờ cho một độ khó, nhân 4 độ khó
//      là 8 giờ nội dung. Đó đúng tầm mấy game casual khác của repo.
//
// Và 60 màn cho một đường cong ĐẸP: màn cuối rơi đúng vào bàn đầy 144 ô / 72 cặp
// / 36 loại — tức bản clone kết thúc ở chính bàn của bản gốc. Nếu để 100 màn thì
// từ màn 45 trở đi phải lặp lại hình, mất hẳn ý nghĩa đó.
//
// Ba trục khó tăng cùng lúc, đúng yêu cầu "tăng dần về số lượng cặp và số loại":
//   - SỐ CẶP:  4 (màn 1) -> 72 (màn 60), do cỡ mặt nạ quyết định.
//   - SỐ LOẠI: 3 -> 36, tính bằng công thức tuyến tính ở onLevelTypes().
//   - HÌNH:    hình nhỏ đặc -> hình to có lỗ/có nhánh, càng về sau càng nhiều ô
//              nằm sâu bên trong nên càng ít cặp ăn được ngay.
//
// Số ô của bảng này KHÔNG BAO GIỜ GIẢM khi đi từ màn 1 tới màn 60 — đã kiểm
// bằng onValidateLevels(). Giảm giữa chừng là người chơi đọc thành "màn này dễ
// hơn màn trước", tức hỏng cảm giác leo thang.
var ON_LEVELS = [
    // màn 1-16: làm quen. 4 -> 11 cặp, hình nhỏ, nhìn hết bàn trong một cái liếc.
    { m: 'duo' },                       //  1 :   8 ô
    { m: 'bar' },                       //  2 :  12
    { m: 'gem_s' },                     //  3 :  12
    { m: 'step_s' },                    //  4 :  12
    { m: 'step_s', f: 'h' },            //  5 :  12
    { m: 'hex_s' },                     //  6 :  14
    { m: 'frame_s' },                   //  7 :  16
    { m: 'rect_4x2' },                  //  8 :  16
    { m: 'zigzag' },                    //  9 :  18
    { m: 'zigzag', f: 'v' },            // 10 :  18
    { m: 'bowtie_s' },                  // 11 :  20
    { m: 'cross_s' },                   // 12 :  20
    { m: 'pyramid_s' },                 // 13 :  20
    { m: 'pyramid_s', f: 'v' },         // 14 :  20
    { m: 'arch' },                      // 15 :  22
    { m: 'arch', f: 'v' },              // 16 :  22

    // màn 17-35: khúc giữa. 14 -> 22 cặp, bắt đầu có hình rỗng ruột và hình cao.
    { m: 'xshape' },                    // 17 :  28
    { m: 'frame_m' },                   // 18 :  30
    { m: 'letter_H' },                  // 19 :  32
    { m: 'rect_8x4' },                  // 20 :  32
    { m: 'boat' },                      // 21 :  34
    { m: 'boat', f: 'v' },              // 22 :  34
    { m: 'bowtie' },                    // 23 :  36
    { m: 'rect_6x3' },                  // 24 :  36
    { m: 'tree' },                      // 25 :  36
    { m: 'tree', f: 'v' },              // 26 :  36
    { m: 'cross_m' },                   // 27 :  40
    { m: 'heart' },                     // 28 :  40
    { m: 'heart', f: 'v' },             // 29 :  40
    { m: 'rect_10x4' },                 // 30 :  40
    { m: 'crown' },                     // 31 :  42
    { m: 'crown', f: 'v' },             // 32 :  42
    { m: 'stairs' },                    // 33 :  42
    { m: 'stairs', f: 'h' },            // 34 :  42
    { m: 'butterfly' },                 // 35 :  44

    // màn 36-47: bàn to. 24 -> 32 cặp, đã kín gần nửa khung ngang.
    { m: 'gem_m' },                     // 36 :  48
    { m: 'letter_A' },                  // 37 :  48
    { m: 'letter_A', f: 'v' },          // 38 :  48
    { m: 'castle' },                    // 39 :  50
    { m: 'castle', f: 'v' },            // 40 :  50
    { m: 'wave' },                      // 41 :  52
    { m: 'wave', f: 'v' },              // 42 :  52
    { m: 'letter_C' },                  // 43 :  54
    { m: 'letter_C', f: 'h' },          // 44 :  54
    { m: 'rect_10x6' },                 // 45 :  60
    { m: 'holes' },                     // 46 :  64
    { m: 'ring' },                      // 47 :  64

    // màn 48-60: về đích. 36 -> 72 cặp, kết ở đúng bàn 9x16 của bản gốc.
    { m: 'rect_12x6' },                 // 48 :  72
    { m: 'pyramid_l' },                 // 49 :  72
    { m: 'pyramid_l', f: 'v' },         // 50 :  72
    { m: 'spiral' },                    // 51 :  76
    { m: 'rect_12x7' },                 // 52 :  84
    { m: 'gem_l' },                     // 53 :  86
    { m: 'gem_l', f: 'v' },             // 54 :  86
    { m: 'rect_14x7' },                 // 55 :  98
    { m: 'heart_l' },                   // 56 : 100
    { m: 'heart_l', f: 'v' },           // 57 : 100
    { m: 'rect_14x8' },                 // 58 : 112
    { m: 'rect_16x8' },                 // 59 : 128
    { m: 'full' }                       // 60 : 144 <- bàn của bản gốc
];

var ON_LEVEL_COUNT = ON_LEVELS.length;   // 60

/**
 * Số LOẠI con vật dùng ở màn n: 3 ở màn 1, 36 ở màn 60, tuyến tính ở giữa.
 *
 * Vì sao tuyến tính chứ không phải cong: trục khó thứ hai này người chơi cảm
 * nhận qua "bàn trông rối cỡ nào", mà độ rối tăng gần như tuyến tính theo số
 * loại. Làm cong thì có đoạn hai màn liền nhau cùng số loại, cùng số cặp, cùng
 * cỡ hình -> đọc thành lặp màn.
 *
 * Kẹp trần theo số cặp: không thể có 20 loại trên bàn 8 cặp. Kẹp cả ON_TYPES vì
 * chỉ có đúng 36 ảnh icon.
 */
function onLevelTypes(level, pairs) {
    var n = Math.round(3 + (level - 1) * (ON_TYPES - 3) / (ON_LEVEL_COUNT - 1));
    if (n > pairs) n = pairs;
    if (n > ON_TYPES) n = ON_TYPES;
    if (n < 1) n = 1;
    return n;
}

/**
 * Mô tả một màn: mặt nạ đã lật sẵn, cỡ bàn, số cặp, số loại.
 *
 * level vượt quá 60 thì quay lại dùng mặt nạ cuối (bàn đầy) — người chơi hết
 * nội dung vẫn chơi tiếp được, chỉ là đồng hồ ngắn dần. Không throw: ném lỗi ở
 * đây là treo màn chơi trên máy thật, mà nguyên nhân chỉ là một biến đếm lệch.
 */
function onLevelDef(level, mode) {
    if (level < 1) level = 1;
    var nac = onModeMask(mode, level);
    var idx = nac - 1;
    if (idx >= ON_LEVEL_COUNT) idx = ON_LEVEL_COUNT - 1;
    if (idx < 0) idx = 0;
    var e = ON_LEVELS[idx];
    // Cửa sổ độ khó hẹp hơn 60 nấc -> màn này và màn trước có thể trỏ cùng một
    // nấc. Lật thêm một lần ở màn sau để hai bàn không ra hệt nhau. Xem chú thích
    // ON_MODE_SPAN.
    var f = (level > 1 && onModeMask(mode, level - 1) === nac)
            ? onFlipAdd(e.f, 'h') : (e.f || '');
    var m = onFlipMask(ON_MASKS[e.m], f);
    var cells = onMaskCells(m);
    var pairs = cells / 2;
    return {
        level: level,
        name: e.m + (f ? ('_' + f) : ''),
        mask: m,
        rows: m.length,
        cols: m[0].length,
        cells: cells,
        pairs: pairs,
        types: onLevelTypes(level, pairs)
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
        slots: []
    };
    B.len = B.pr * B.pc;
    B.g = new Array(B.len);
    for (var i = 0; i < B.len; i++) B.g[i] = 0;
    for (var r = 0; r < def.rows; r++) {
        for (var c = 0; c < def.cols; c++) {
            if (def.mask[r].charAt(c) === '#') B.slots.push(onIdx(B, r + 1, c + 1));
        }
    }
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
// Nên độ dốc giữa bốn chế độ được ép phẳng lại: chênh giây/cặp giờ chỉ còn ~1,6
// lần, phần khó còn lại nằm ở SỐ Ô. Đọc bằng đơn vị đúng của nó — giây trên mỗi
// Ô, tức thứ đo áp lực thật:
//
//     màn  1 :  VE 7,1  EASY 5,7  MED 4,9  HARD 4,1   (giây/ô)
//     màn 60 :  VE 3,5  EASY 3,0  MED 2,4  HARD 1,9
//
// Thang giảm đều theo cả hai chiều, không có bậc nào rơi vực.
//
// ═══ CÒN NEO VÀO BẢN GỐC KHÔNG? ═══
// Neo cũ (màn 60 độ khó 1 = 340s, khớp i3.s) đã HẾT nghĩa: màn 60 của VERY EASY
// bây giờ là 40 ô chứ không phải 144 ô, không so với bản gốc được nữa. Chỗ duy
// nhất còn so trực tiếp được là HARD màn 60 — đúng bàn 144 ô của bản gốc. Ở đó
// bản gốc cho 340s (dễ nhất) tới 90s (khó nhất); mình cho 279s. Vẫn nằm trong
// dải của bản gốc và vẫn CỐ Ý rộng tay, đúng lý do cũ: MEDIUM/HARD ở đây là lựa
// chọn của người mới, phải là một cái thang chứ không phải bức tường.
var ON_MODE_SPP = [
    { s: 9.2, e: 6.0 },   // VERY EASY -> màn 1:  4 cặp =  57s | màn 60: 20 cặp = 140s
    { s: 8.2, e: 5.2 },   // EASY      -> màn 1:  6 cặp =  69s | màn 60: 27 cặp = 160s
    { s: 7.2, e: 4.3 },   // MEDIUM    -> màn 1:  8 cặp =  78s | màn 60: 43 cặp = 205s
    { s: 6.2, e: 3.6 }    // HARD      -> màn 1: 10 cặp =  82s | màn 60: 72 cặp = 279s
];

/** Giây cố định cộng vào mọi màn: đọc bàn + tìm con đầu tiên. Không co theo cỡ bàn. */
var ON_TIME_BASE = 20;

/**
 * Sàn tuyệt đối. Nâng 30 -> 45 vì 30 giây ở màn nhỏ độ khó HARD là chưa kịp
 * nhìn đã hết. Bản gốc sàn tận 45 giây cho MỘT BÀN 144 Ô nên 45 ở đây vẫn là
 * rất chặt.
 */
var ON_TIME_FLOOR = 45;

function onLevelTime(mode, level) {
    if (level < 1) level = 1;
    var m = ON_MODE_SPP[(mode || 1) - 1] || ON_MODE_SPP[0];
    var t = level;
    if (t > ON_LEVEL_COUNT) t = ON_LEVEL_COUNT;
    var f = (t - 1) / (ON_LEVEL_COUNT - 1);
    var spp = m.s + (m.e - m.s) * f;
    // onLevelDef PHẢI nhận mode: từ khi độ khó đổi cỡ bàn, số cặp của cùng một
    // màn khác nhau theo chế độ. Quên mode ở đây là HARD nhận đồng hồ tính cho
    // bàn của VERY EASY — bàn to gấp ba mà giờ vẫn của bàn nhỏ.
    var sec = Math.round(ON_TIME_BASE + onLevelDef(level, mode).pairs * spp);
    return sec < ON_TIME_FLOOR ? ON_TIME_FLOOR : sec;
}

// Trần sao. Đặt tên hằng vì bảng kết màn phải xếp ĐÚNG bằng ấy huy chương —
// viết số 5 rời rạc ở hai nơi là chỗ sớm muộn cũng lệch nhau.
var ON_STAR_MAX = 5;

/**
 * Sao (2..5) cho một màn vừa xong, theo số giây CÒN LẠI.
 *
 * GameActivity.java:964:
 *   max(min((progress/10) * 5 / (s(F,K) * 0.5), 5), 2)
 * progress đếm theo phần mười giây (setMax = s(F,K)*10 ở dòng 1090) nên
 * progress/10 chính là số giây còn lại. Rút gọn: còn >= một nửa thời gian là 5
 * sao, và sàn là 2 sao — thắng thì không bao giờ dưới 2. Công thức này KHÔNG phụ
 * thuộc cỡ bàn nên giữ nguyên được dù đã thay hẳn bảng thời gian ở trên.
 */
function onStars(remainSec, totalSec) {
    if (!totalSec) return 2;
    var v = Math.floor((remainSec * ON_STAR_MAX) / (totalSec * 0.5));
    if (v > ON_STAR_MAX) v = ON_STAR_MAX;
    if (v < 2) v = 2;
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
// một cỡ. Vòng lặp tối đa 59 bước, chạy đúng một lần lúc vào màn — không đáng
// để nhớ đệm, mà nhớ đệm thì lại thành một biến toàn cục nữa phải dọn.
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
// CỐ Ý KHÔNG thưởng theo cỡ bàn: màn 60 (72 cặp) ăn đúng bằng màn 1 (4 cặp).
// Nếu trả theo số cặp thì màn cuối thành chỗ cày coin và người chơi bỏ hết phần
// giữa. Ở đây phần thưởng cho việc CHƠI GIỎI (số sao), không cho việc chọn bàn
// to — mà bàn to thì tự nó đã lâu hơn, tức coin/phút vốn đã thấp hơn rồi.
//
// Thua (hết giờ) thì được một phần theo TỈ LỆ cặp đã ăn, tối đa 25. Không cho 0:
// hết giờ ở màn 40 sau khi đã ăn gần hết mà về tay không thì lần sau người chơi
// chọn màn dễ hơn để farm, chứ không chơi tiếp màn khó.
var ON_COIN_BASE = 40;
var ON_COIN_PER_STAR = 10;
var ON_COIN_LOSE_MAX = 25;

function onLevelCoins(won, stars, pairsDone, pairsTotal) {
    if (won) return ON_COIN_BASE + ON_COIN_PER_STAR * (stars || 2);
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
var ON_SIDE_PAD  = 12;
var ON_TOP_PAD   = 8;
// 46 -> 56. Chủ dự án: "trong game: menu, lv, huy chương cho to hơn". Ba cụm đó
// nằm gọn trong dải này nên phóng to chúng mà giữ dải 46 là icon 24 chạm cả mép
// trên lẫn mép dưới, không còn khoảng thở. 10 đơn vị lấy thêm này trừ vào chiều
// cao bàn (fieldH), tức ~2% của ~430 — ô cờ nhỏ đi chưa tới một pixel.
var ON_HUD_H     = 56;
var ON_GAP       = 10;
var ON_RAIL_W    = 116;
var ON_BOT_PAD   = 12;
var ON_TRAY_PAD  = 8;    // khay nền phình ra quanh bàn cờ, tối thiểu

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
 * (màn 60) vì lúc đó chẳng còn chỗ trống nào để lấy.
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
 * Ở màn 1 trần này cho bàn 416x208 (gấp 2,6 lần diện tích cũ), còn màn 60 thì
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
 * railX, nên bàn đầy ở màn 60 là khay dính vào nút HINT.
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

    var hudY = H - ON_TOP_PAD - ON_HUD_H;
    var railX = W - ON_SIDE_PAD - ON_RAIL_W;

    var fieldX = ON_SIDE_PAD;
    var fieldY = ON_BOT_PAD + bot;
    var fieldW = (railX - ON_GAP) - fieldX;
    var fieldH = (hudY - ON_GAP) - fieldY;

    // Vùng đặt ô, thụt vào trong sân ON_TRAY_PAD mỗi bên (chỗ cho mép khay).
    var areaX = fieldX + ON_TRAY_PAD;
    var areaY = fieldY + ON_TRAY_PAD;
    var areaW = fieldW - 2 * ON_TRAY_PAD;
    var areaH = fieldH - 2 * ON_TRAY_PAD;

    // Ô LẤP HẾT chỗ được phép, chỉ dừng ở trần chất lượng ảnh (ON_CELL_MAX).
    var cell = Math.floor(Math.min(areaW / cols, areaH / rows));
    if (cell > ON_CELL_MAX) cell = ON_CELL_MAX;
    if (cell < 1) cell = 1;

    var boardW = cell * cols;
    var boardH = cell * rows;
    // Căn giữa trong vùng chứ không ghim mép: bàn 4x2 ghim mép trái trông như
    // bị rơi ra khỏi bố cục, căn giữa thì trông như cố ý.
    var boardX = areaX + Math.floor((areaW - boardW) / 2);
    var boardY = areaY + Math.floor((areaH - boardH) / 2);

    // Khay ăn hết chỗ trống còn lại của sân, nhưng không quá ON_TRAY_PAD_MAX.
    // Tính RIÊNG hai trục: bàn 2x8 (rất bẹt) thì trên/dưới còn nhiều chỗ mà
    // trái/phải gần như hết — dùng chung một con số là khay méo theo trục hẹp.
    var padX = Math.min(ON_TRAY_PAD_MAX, Math.floor((fieldW - boardW) / 2));
    var padY = Math.min(ON_TRAY_PAD_MAX, Math.floor((fieldH - boardH) / 2));
    if (padX < ON_TRAY_PAD) padX = ON_TRAY_PAD;
    if (padY < ON_TRAY_PAD) padY = ON_TRAY_PAD;

    return {
        W: W, H: H, rows: rows, cols: cols, bot: bot,
        cell: cell,
        boardX: boardX, boardY: boardY, boardW: boardW, boardH: boardH,
        trayX: boardX - padX, trayY: boardY - padY,
        trayW: boardW + 2 * padX, trayH: boardH + 2 * padY,
        hudY: hudY, hudH: ON_HUD_H,
        hudX: ON_SIDE_PAD, hudW: W - 2 * ON_SIDE_PAD,
        railX: railX, railW: ON_RAIL_W,
        railY: ON_BOT_PAD + bot, railH: (hudY - ON_GAP) - (ON_BOT_PAD + bot),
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
// Sáu thứ kiểm ở đây đúng là sáu thứ mà một bảng màn viết tay hay sai nhất.
// Quét CẢ BỐN ĐỘ KHÓ, không chỉ cái thang gốc: từ khi có ON_MODE_SPAN thì mỗi
// độ khó là một dãy 60 màn riêng, và ba lỗi hay gặp nhất (số ô lẻ, số loại vượt
// số cặp, cỡ bàn tụt lùi) hoàn toàn có thể chỉ xuất hiện ở một độ khó.
function onValidateLevels() {
    var err = [], mi, i, def, prev, w, tag;
    for (mi = 0; mi < ON_MODES.length; mi++) {
        prev = -1;
        for (i = 1; i <= ON_LEVEL_COUNT; i++) {
            def = onLevelDef(i, ON_MODES[mi].id);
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
            if (def.cells < prev) err.push(tag + ': ' + def.cells + ' o < man truoc ' + prev);
            prev = def.cells;
        }
    }
    return err;
}

// Cho phép chạy file này cả trong node.js (kiểm thử headless) lẫn trong JSB.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        ON_ROWS: ON_ROWS, ON_COLS: ON_COLS, ON_TYPES: ON_TYPES,
        ON_COPIES: ON_COPIES, ON_CELLS: ON_CELLS,
        ON_MASKS: ON_MASKS, ON_LEVELS: ON_LEVELS,
        ON_LEVEL_COUNT: ON_LEVEL_COUNT,
        ON_MODES: ON_MODES, ON_MODE_SPP: ON_MODE_SPP,
        ON_MODE_SPAN: ON_MODE_SPAN, onModeMask: onModeMask,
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
