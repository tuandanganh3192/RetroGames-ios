/**
 * StackDefs.js
 * Hằng số + luật thuần của "Stack Tower" (bản clone Stack — Ketchapp,
 * com.ketchapp.stack 4.0.7 build 105).
 *
 * KHÔNG đụng tới cocos trong file này. Mô phỏng headless chạy bằng node và
 * `eval` thẳng file này để kiểm chứng toán cắt / bảng tốc độ / kinh tế; node
 * không có `cc`, nên một dòng `cc.log` lọt vào đây là mất luôn khả năng kiểm
 * chứng. Cùng lý do với BlockBlastDefs.js.
 *
 * ── Con số nào là THẬT ────────────────────────────────────────────────
 *
 * Bản gốc là Unity IL2CPP, không obfuscate. Mọi hằng dưới đây có ghi chú
 * "GỐC" đều đọc được từ nhị phân, kèm địa chỉ:
 *
 *   raw/lib/arm64-v8a/libil2cpp.so   — mã ARM64 + rodata
 *   il2cpp-dump/dump.cs              — bảng lớp/trường do Il2CppDumper sinh
 *
 * Cái nào KHÔNG tìm được thì ghi rõ "TỰ ĐẶT" ngay tại chỗ, không giấu.
 *
 * ── Vì sao MÀU lại nằm trong file luật ────────────────────────────────
 *
 * Stack không có sprite khối. Khối là mesh hộp + material tô màu lúc chạy:
 * lục hết 7.172 Sprite và 2.925 Texture2D trong bundle không có lấy một ảnh
 * khối nào. Nên với game này BẢNG MÀU CHÍNH LÀ ART GỐC, và nó phải nằm ở
 * tầng luật chứ không phải tầng vẽ — vì thứ tự màu là một máy trạng thái
 * (CSColorManager) chạy song song với ván chơi, y như bảng độ khó.
 *
 * Nguồn bảng màu: 14 ScriptableObject kiểu `ClassicColorSet` nằm trong
 * raw/assets/bin/Data (sharedassets*.assets). Bundle không kèm typetree nên
 * phải bóc theo byte thô đúng thứ tự trường khai trong dump.cs dòng
 * 240827-240890:
 *
 *     class ClassicColorSet : ScriptableObject {
 *         List<CSColorData> datas;      // 0x18
 *         List<Color>       randomBGColors; // 0x20
 *         int  gapSegment;              // 0x28
 *         bool shouldNotReverse;        // 0x2C
 *         bool fixedStartColor;         // 0x2D
 *     }
 *     class CSColorData {
 *         int   segmentCount;  // 0x10
 *         bool  useRandomBG;   // 0x14
 *         List<Color> colors;  // 0x18
 *         Color bgStartColor;  // 0x20
 *         Color bgEndColor;    // 0x30
 *         bool  reverse;       // 0x40
 *     }
 *
 * Bộ bóc: tools/extract_stack_art.py (mục ColorSet) — chạy lại được.
 */

// ── Nhận dạng ────────────────────────────────────────────────────────

// Chữ: Fredoka đậm (font của bộ mockup BÁNH NGỌT). Google Fonts chỉ phát hành dạng variable font mà JSB nạp
// variable thì ra weight 400, nên tools/stk_art.py cắt bản TĨNH wght=700 wdth=100, chỉ giữ ASCII.
// Giấy phép SIL OFL 1.1, chép kèm ở res/Stack/OFL-Fredoka.txt.
var STK_FONT = 'res/Stack/stk_fredoka.ttf';

// Màu chữ bộ bánh (đo trên mockup): nâu sô-cô-la cho chữ và viền chữ trắng, hồng dâu cho tab đang mở.
var STK_INK   = [92, 38, 24];
var STK_PINK  = [236, 72, 118];
var STK_GOLD  = [255, 206, 64];

// Khoá localStorage — tiền tố stk_ riêng, không giẫm lên bb_/bq_/gw_/tc_.
var STK_BEST_KEY   = 'stk_best';
var STK_CAREER_KEY = 'stk_career';

/**
 * Cờ tự test trên máy. PHẢI về on:false trước mỗi lần publish.
 *
 * Cùng khuôn với GW_CHEAT / BQ_CHEAT, và cùng một lý do tồn tại: máy test
 * không có root dùng được nên không có cách nào dựng sẵn trạng thái hồ sơ từ
 * bên ngoài — muốn xem cái ví đầy tiền, cái lịch điểm danh ngày 5, hay nút
 * CLAIM sáng lên thì phải nhờ chính game dựng hộ.
 *
 * Chỗ áp dụng nằm gọn trong StackProfile (_cheat và missions), nên hạ đúng
 * dòng on này là sạch cả game.
 */
var STK_CHEAT = {
    // ĐÃ TẮT (#218, chủ dự án: "bỏ hết cheat các game, giữ lại testads thôi").
    on:              false,
    coins:           99999,   // kéo ví lên mức này nếu đang thấp hơn
    daily:           0,       // >0: mở lại điểm danh, coi như đang ở ngày này
    missionsAlmost:  false,   // đẩy nhiệm vụ chưa nhận tới sát mốc (thiếu 1)

    /**
     * Mọi cú đặt đều tính là KHÍT.
     *
     * Có riêng cờ này vì hiệu ứng sóng sáng chỉ nổ khi xếp khít, mà cửa sổ khít
     * thật rộng đúng 0.15 trên biên độ quét 4.0 — gõ trúng bằng `input tap` qua
     * adb gần như bất khả, chưa nói tới việc phải trúng NĂM lần liên tiếp mới
     * xem được vòng sóng thứ ba. Bật cờ là chuỗi khít leo đều 1,2,3,... nên soi
     * được đủ các nấc chỉ trong một ván.
     *
     * Đọc trong stkCut chứ không sửa thẳng STK_PERFECT: hằng 0.15 kia là số
     * đọc ngược từ bản gốc, đè lên nó là mất luôn dấu vết nguồn gốc.
     */
    alwaysPerfect:   false
};

/**
 * Nút CHEAT ở sảnh (anh 05/11 "mở cheat theo rule chỉ mở app test để cộng coin, hoàn thành/reset mission"): CHỈ gói
 * test. Chuỗi gói lấy từ NativeUtils.getPackageNameJS (nướng cứng trong JS) như BB_CHEAT_PKGS, nên bản app khác dùng
 * chung phần game trên CDN không bao giờ thấy nút. Khác STK_CHEAT ở trên (cờ dựng trạng thái lúc nạp, đã tắt): bảng
 * cheat ghi THẲNG vào hồ sơ như người chơi tự kiếm (STKProfile.cheatCoins / cheatMissions).
 */
var STK_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var STK_CHEAT_GOLD = [1000, 10000, -1000, -10000];   // anh 05/11 "cheat cho +- 1000 và 10000"

function stkCheatOn() {
    var pkg = (typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS) ? NativeUtils.getPackageNameJS() : '';
    return STK_CHEAT_PKGS.indexOf(pkg) >= 0;
}

/**
 * Nút back tròn hồng (anh 05/11 "button back cho to hơn và hợp theme hơn"; mockup gen/stk_m_leave.png): tâm (x, mép
 * trên - y), đường kính d (cũ 41 tâm (40, -39)), vùng chạm hit x hit quanh tâm. Sảnh và ván dùng chung.
 * Nút CHEAT (gói test) cùng hàng bên phải: tâm (cx, mép trên - y), rộng cw, vùng chạm chw x chh.
 */
var STK_BACK = { x: 43, y: 42.5, d: 62.5, hit: 76, cx: 120, cw: 74, chw: 92, chh: 64 };

// ── Hình học ván chơi, đơn vị THẾ GIỚI (world unit của bản gốc) ───────
//
// GỐC. IntersectionMath.ctor (VA 0x146ECC0) nạp thẳng ba hằng vào đối tượng:
//   - intersectionSize.xy = (3.0, 0.5)   đọc ở rodata VA 0x7C2C30
//   - intersectionSize.z  = 3.0          `mov w9, #0x40400000` -> str [x19,#0x38]
//   - perfectionDistance  = 0.15         `movk w8, #0x3E19 lsl 16` -> str [x19,#0x10]
// Nghĩa là khối nền 3.0 x 3.0, dày 0.5, và ngưỡng "đặt khít" là 0.15.
var STK_BASE   = 3.0;    // bề rộng khối đầu tiên, cả hai trục
var STK_THICK  = 0.5;    // độ dày một tầng
var STK_PERFECT = 0.15;  // lệch <= ngần này thì tính là khít, khối không bị xén

// GỐC. StackMoveRepeater.ctor (VA 0x1474450) nạp một khối 16 byte từ rodata
// VA 0x7C0CA0 vào bốn trường liền nhau moveTime/initialMoveTime/moveStartX/
// moveEndX = (1.6, 1.6, 4.0, -4.0). Khối bay từ +4 sang -4 rồi QUAY LẠI:
// StackMoveRepeater.Update (VA 0x1474558) khi t >= 1 thì `eor w8, w8, #1` lật
// cờ reverseMove ở offset 0x28 và đặt lại currentTime = 0, còn hai đầu mút
// được `ldp` theo thứ tự đảo tuỳ cờ đó. Tức là con thoi qua lại, không phải
// một lượt bay rồi thôi.
var STK_TRAVEL   = 4.0;  // biên độ bay, tính từ tâm hệ toạ độ
var STK_MOVE_T0  = 1.6;  // giây cho MỘT lượt quét từ đầu này sang đầu kia

// GỐC. StackMoveRepeater.IncreaseDifficulty (VA 0x1474790): mỗi lần đặt khối
// thì difficulty++ (offset 0x2C); nếu `difficulty % 5 == speedIncreasementOffset`
// thì moveTime -= difficultyFactor. Hằng chia 5 nằm ngay trong mã (nhân
// nghịch đảo 0x66666667 rồi asr #1 — đúng khuôn chia 5 của clang), còn
// difficultyFactor và reviveDifficultyFactor đều = 0.05, nạp bằng
// `mov w8,#0xCCCD; movk w8,#0x3D4C,lsl#16; dup v1.2s,w8` trong ctor.
var STK_MOVE_STEP = 5;     // cứ 5 khối thì nhanh lên một nấc
var STK_MOVE_DEC  = 0.05;  // mỗi nấc bớt 0,05 giây

// GỐC nhưng dùng ở chỗ hơi khác. 0.6 là AbsMinMoveTime, hằng float ở rodata
// VA 0x7C06B8, bản gốc dùng nó làm sàn cho bảng độ khó SCDifficulty. Bảng
// tiers hồi sinh của repeater (rodata 0x7C2400 = 0.8/0.7) cũng không bao giờ
// xuống dưới mốc này. Ở đây lấy làm sàn cho công thức trên: chạm sàn ở khối
// thứ 100, đúng tầm một ván rất giỏi.
var STK_MOVE_MIN = 0.6;

/**
 * Thời gian một lượt quét khi đã đặt được `placed` khối.
 * Thuần số học, mô phỏng headless gọi thẳng hàm này.
 */
function stkMoveTime(placed) {
    var t = STK_MOVE_T0 - STK_MOVE_DEC * Math.floor((placed || 0) / STK_MOVE_STEP);
    return (t < STK_MOVE_MIN) ? STK_MOVE_MIN : t;
}

// GỐC. GameController khai `private const int ComboMaxCount = 8`
// (dump.cs, class GameController : MainGameController, quanh dòng 241840) và
// HapticPerfect(int combo) kẹp theo hằng đó.
var STK_COMBO_MAX = 8;

// TỰ ĐẶT. Bản gốc CÓ cơ chế khối to trở lại khi đặt khít liên tiếp — bằng
// chứng chắc: nhiệm vụ ngày `DM_Grow` (goal 8) trong bundle, và
// GameController.AddPerfectLine(int count). Nhưng con số cụ thể (mốc combo
// nào bắt đầu nở, nở bao nhiêu) không lần ra được trong nhị phân. Chọn:
// từ combo thứ 4 trở đi mỗi lần khít nở thêm 0,05 mỗi chiều, trần là khối
// nền. Lý do 4: nhỏ hơn thì lỗi đánh máy cũng nở, lớn hơn thì cả ván không
// ai thấy nó bao giờ.
var STK_GROW_FROM = 4;
var STK_GROW_STEP = 0.05;

// ── Sóng sáng lúc đặt khít ───────────────────────────────────────────
//
// Ba lần khít liên tiếp đầu bung MỘT vòng; từ lần thứ 4 bung nhiều vòng, mỗi
// lần thêm một cho tới trần STK_WAVE_MAX. Trần là 3 vì ảnh bản gốc chụp lúc
// chuỗi dài nhất cũng chỉ thấy ba vòng — thêm nữa thì mặt khối bị viền trắng
// phủ kín, không còn nhìn ra mình vừa đặt trúng chỗ nào.
//
// STK_WAVE_FROM trùng STK_GROW_FROM là cố ý chứ không phải tình cờ: đúng cái
// mốc khối bắt đầu nở ra cũng là mốc sóng thành nhiều vòng, nên hai phần
// thưởng của cùng một chuỗi khít nói cùng một câu.
var STK_WAVE_FROM = STK_GROW_FROM;   // từ lần khít thứ 4 liên tiếp: nhiều vòng
var STK_WAVE_MAX  = 3;               // trần số vòng
// Bề dày nét viền (px) của vòng trong cùng. Vòng sóng ôm theo mép khối nên nó
// tự to lên cùng khối; riêng BỀ DÀY nét là px tuyệt đối, phải nhân tay theo
// đúng hệ số phóng của phép chiếu (75/33) — để nguyên 3,4 là sợi chỉ mảnh
// vắt qua một mặt khối rộng 450 px, nhìn như vệt xước.
var STK_WAVE_TH   = 7.7;

/**
 * Số vòng sóng cho một chuỗi khít độ dài `combo` (combo đã tính cả cú vừa đặt).
 * combo 1..3 -> 1 vòng; 4 -> 2; 5 -> 3; từ đó trở đi giữ ở trần.
 * Thuần số học, kiểm được không cần cocos.
 */
function stkWaveRings(combo) {
    if (combo < STK_WAVE_FROM) return 1;
    var n = combo - STK_WAVE_FROM + 2;
    return n > STK_WAVE_MAX ? STK_WAVE_MAX : n;
}

// TỰ ĐẶT. Khối hẹp hơn ngần này thì coi như hết — không phải luật gốc, mà là
// chống một trạng thái chết: khối rộng 0,01 thì ngưỡng khít 0,15 lớn hơn cả
// khối, mọi cú đặt đều thành "khít" và ván không bao giờ kết thúc.
var STK_MIN_SIZE = 0.20;

// ── Chiếu hình đẳng cự (2D) ──────────────────────────────────────────
//
// KHAI BÁO LỆCH SO VỚI BẢN GỐC — xem báo cáo. Bản gốc là Unity 3D, camera
// phối cảnh, khối là mesh. Repo này là cocos2d-js 2D, không có mesh, nên
// khối vẽ bằng ba đa giác (mặt trên + hai mặt bên) theo phép chiếu đẳng cự.
// Màu ba mặt lấy từ ĐÚNG một màu của bảng gốc, chỉ nhân độ sáng.
//
// ── VÌ SAO PHÓNG TO GẤP HƠN HAI LẦN ──────────────────────────────────
//
// Bản trước ghim STK_ISO_X = 33 với lý do "khối đang bay ở biên không được
// tràn mép màn". Đó là chọn sai thứ để bảo toàn: nó làm khối NỀN chỉ rộng
// 6 * 33 = 198 px trên bề ngang 500, tức 40% màn — trong khi ảnh bản gốc
// cho thấy tháp rộng gần hết bề ngang, chừa mỗi bên chừng một ngón tay.
// Cái người chơi nhìn thấy suốt ván là THÁP, không phải khối ở đầu mút.
//
// Bề rộng mặt trên khối nền, tính theo trục ngang màn, là quãng giữa hai
// đỉnh trái/phải: (hx + hz) mỗi bên, cộng lại 2 * STK_BASE = 6 đơn vị. Muốn
// nó chiếm 90% của 500 px thì STK_ISO_X = 500 * 0,90 / 6 = 75, chừa đúng
// 25 px lề mỗi bên.
//
// HỆ QUẢ, và nó là hệ quả BẮT BUỘC chứ không phải lỗi: khối đang bay PHẢI
// thò ra ngoài mép. Hai hằng gốc ràng nhau — biên độ bay 4,0 trên khối rộng
// 3,0 — nghĩa là khối quét qua 8 đơn vị, gấp 2,67 lần bề rộng của chính nó.
// Tháp đã chiếm 90% màn thì 2,67 lần bề rộng ấy là 2,4 lần bề ngang màn;
// không có giá trị STK_ISO_X nào giữ được cả hai. Bản gốc cũng vậy: khối
// trượt vào từ ngoài khung. Đã kiểm: ở đầu mút xa nhất, đỉnh gần của khối
// nằm ở (4 - 3) * 75 = 75 px lệch tâm, tức LUÔN còn ít nhất một nửa khối
// trong khung — không có khoảnh khắc nào khối biến mất hẳn ở cỡ khối nền.
//
// Sửa tỉ lệ thì sửa ĐÚNG một dòng STK_VIEW_FRAC; hai hằng dưới nó tự theo.
var STK_VIEW_W    = 500;    // bề ngang màn thiết kế, FIXED_WIDTH ghim cứng
var STK_VIEW_FRAC = 0.90;   // phần bề ngang màn mà mặt trên khối nền chiếm

var STK_ISO_X   = STK_VIEW_W * STK_VIEW_FRAC / (2 * STK_BASE);  // = 75
var STK_ISO_Y   = STK_ISO_X / 2;          // px theo trục sâu (2:1, chuẩn đẳng cự)
// Chiều cao một tầng. Giữ NGUYÊN tỉ lệ dày/rộng của bản trước (22 px trên
// 198 px bề rộng = 1/9) để hình khối trông y như cũ, chỉ to hơn — đổi tỉ lệ
// này là khối hoá ra viên gạch dẹt hoặc cục xúc xắc.
var STK_LEVEL_H = STK_ISO_X * 2 / 3;      // = 50

// Tung độ màn của MẶT TRÊN tầng trên cùng, và tung độ dòng mời chạm. Hai con
// số này BUỘC phải giống nhau ở cả sảnh lẫn bàn chơi (xem đầu StackLobby:
// sảnh là khung hình đầu tiên của ván), nên chúng nằm ở đây chứ không nằm
// rải rác dưới dạng `Math.round(H * 0.44)` gõ tay hai chỗ.
var STK_TOP_FRAC = 0.44;
var STK_TAP_FRAC = 0.655;
function stkTopY(H) { return Math.round(H * STK_TOP_FRAC); }
function stkTapY(H) { return Math.round(H * STK_TAP_FRAC); }

/**
 * Vùng an toàn mép trên (tai thỏ / Dynamic Island), đơn vị thiết kế = cc.winSize: chỉ iOS dọc > 0 (GameUtils.safeTopDesign
 * của portal). Android / portal cũ chưa có hàm = 0 -> mọi thứ neo mép trên (HUD, ví, nút back, lớp kết ván, trang sảnh)
 * y như cũ. Nền, tháp bánh (stkTopY) và TAP TO START (stkTapY) KHÔNG trừ.
 */
function stkSafeTop() {
    var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
    return st > 0 ? st : 0;
}

/**
 * Nhịp thở của DÒNG MỜI CHẠM — "TAP TO START" ở sảnh và "TAP TO RESTART" ở màn
 * thua dùng CHUNG hàm này (#312).
 *
 * Vì sao lại là một hàm chứ không phải hai dòng runAction chép đôi: hai dòng
 * chữ ấy đứng ở ĐÚNG một toạ độ (stkTapY) và người chơi thấy chúng nối nhau —
 * thua xong là "TAP TO START" biến thành "TAP TO RESTART" tại chỗ. Nếu hai nơi
 * tự bốc nhịp riêng thì chỉ cần lệch 0,05 s hay 0,02 scale là khoảnh khắc
 * chuyển ấy có một cú giật, mà loại lệch đó không ai phát hiện bằng đọc code.
 * Nay đổi nhịp ở đây là đổi cả hai chỗ.
 *
 * Thở bằng SCALE chứ không bằng độ mờ: setOpacity trên ccui.Text không tin
 * được trên JSB, chữ hoặc đứng im hoặc tắt hẳn.
 *
 * Biên độ 0,96..1,06 quanh cỡ gốc, mỗi chiều 0,75 s. Cố ý KHÔNG đối xứng quanh
 * 1,0 — lệch lên trên một chút để chữ nhìn như đang phồng ra chứ không như
 * đang bị bóp.
 */
function stkBreathe(node) {
    if (!node) return;
    node.runAction(cc.repeatForever(cc.sequence(
        cc.scaleTo(0.75, 1.06).easing(cc.easeSineInOut()),
        cc.scaleTo(0.75, 0.96).easing(cc.easeSineInOut()))));
}

// ── HOẠT CẢNH "WOW" CỦA SẢNH, POPUP VÀ BẢNG KẾT VÁN (anh 05/11) ───────────
//
// Anh 05/11: "khi vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và thích thú, làm từng game
// sống động hơn". MỘT bảng hằng thời gian (giây) cho mọi hoạt cảnh mới. Chỉ THÊM chuyển động:
//  - hoạt cảnh vào kết thúc ĐÚNG toạ độ / scale / độ mờ đã duyệt (các hàm dưới đọc trị gốc TRƯỚC khi dời);
//  - vùng chạm tính theo vị trí CUỐI và không bao giờ bị chặn: món chưa tới lượt chỉ ẨN hình, ô chạm vẫn sống;
//  - vòng lặp (thở, nhún, lấp lánh) nhẹ và lệch nhịp; repeatForever luôn là action NGOÀI CÙNG (trễ rồi lặp = sequence
//    (delayTime, callFunc(runAction(repeatForever)))); không hai action dời chỗ chạy chồng trên một node (moveTo
//    trên JSB cộng dồn);
//  - chữ (ccui.Text) chỉ ẨN / HIỆN + scale, không đụng độ mờ (setOpacity trên ccui.Text không tin được trên JSB);
//  - mảnh hiệu ứng lấy trong atlas: twinkle (hạt 4 cánh), burst (vòng loé sao + tim), lglow (quầng ấm). Không vẽ
//    bằng code.
// Các hàm dưới chỉ đụng `cc` / STKAssets lúc ĐƯỢC GỌI (như stkBreathe) — lúc nạp file chỉ có số, nên node vẫn `eval`
// được file này (xem đầu file).
var STK_FX = {
    // bung một món (nút, ô, thẻ): gốc x 0,6 -> x 1,06 (0,13 s) -> gốc (0,10 s)
    popFrom: 0.6, popOver: 1.06, popT1: 0.13, popT2: 0.10,
    // POPUP: lớp mờ vào 0,15 s tới 150; khối (khung + chữ + nút) 0,55 -> 1,04 -> 1 (0,13 + 0,10 s); nội dung chính hiện
    // so le từ 0,12 s, bước 0,07; nút chính bắt đầu thở lúc 0,6 s. Đóng: rút 0,12 s về 0,85 + mờ rồi gỡ (đang rút vẫn
    // nuốt chạm).
    dimT: 0.15, dimOp: 150, boxFrom: 0.55, boxOver: 1.04, boxT1: 0.13, boxT2: 0.10,
    popBody: 0.12, popStep: 0.07, popMain: 0.6, outT: 0.12, outTo: 0.85,
    // nút chính thở 1 <-> 1,05, chu kỳ 1,4 s
    breathe: 1.05, breatheT: 1.4,
    // SẢNH, HOME: logo rơi từ cao 90 trong 0,5 s (nảy nhẹ cuối đường), loé vòng + bung hạt lúc chạm (0,36 s), rồi nhún
    // 5 đv chu kỳ 3 s; nút back / CHEAT bung lúc 0,10 / 0,17; ví trượt từ phải (+200) lúc 0,08 trong 0,35 s; TAP TO
    // START bung lúc 0,42 rồi thở như cũ (stkBreathe). Thanh tab trồi từ -100 trong 0,32 s, icon tab bung so le 0,07 từ
    // 0,16. Cửa sổ 0,9 s: banner về trong cửa sổ này thì dựng lại VẪN chạy hoạt cảnh vào (khỏi cụt giữa chừng).
    logoDrop: 90, logoT: 0.5, logoFlash: 0.36, logoBob: 5, logoBobT: 3.0,
    homeBack: 0.10, homeStep: 0.07, homeTap: 0.42,
    walletIn: 0.08, walletDx: 200, walletT: 0.35,
    navRise: 100, navT: 0.32, navIcon: 0.16, navStep: 0.07, window: 0.9,
    // hạt lấp lánh trôi chậm trên trời: [phần bề ngang, phần dải trời (đỉnh bánh +125 .. đáy ví -100), cỡ, trễ];
    // trôi lên 55 trong 3,4 s rồi nghỉ 1,2 s
    drift: [[0.12, 0.10, 16, 0.6], [0.88, 0.32, 14, 1.5], [0.20, 0.70, 12, 2.3], [0.82, 0.88, 16, 3.1],
            [0.52, 0.04, 12, 3.8]],
    driftRise: 55, driftT: 3.4, driftRest: 1.2,
    // SẢNH, trang SKINS / MISSIONS: thẻ lớn bung 0,92 -> 1; tiêu đề lúc 0,06; ô lưới gợn chéo 0,12 + (hàng + cột) x 0,06;
    // hàng nhiệm vụ trượt từ phải 70 lúc 0,14 + i x 0,09 trong 0,30 s; thanh tiến độ + số chạy từ 0 khi hàng tới
    // (0,55 s). Đổi trang: icon tab đang mở nảy + vạch hồng dài ra (0,2 s).
    cardFrom: 0.92, pageTitle: 0.06, cell0: 0.12, cellStep: 0.06,
    row0: 0.14, rowStep: 0.09, rowDx: 70, rowT: 0.30, barT: 0.55, ulT: 0.2,
    // DAILY: ô ngày bung so le 0,06 từ 0,14; ô hôm nay sáng nhịp (tới 70, chu kỳ 1,2 s), vệt sáng quét 0,7 s rồi nghỉ
    // 1,9 s, anh đào nảy; số thưởng hôm nay chạy từ 0 trong 0,45 s
    day0: 0.14, dayStep: 0.06, nowGlow: 70, nowGlowT: 1.2, sheenT: 0.7, sheenRest: 1.9, countT: 0.45,
    // BẢNG KẾT VÁN: chữ ảnh tiêu đề bung 0,4 -> 1,1 -> 1 + hiện dần; điểm to bung + chạy từ 0 lúc 0,10 trong 0,6 s; dòng
    // thưởng bung so le 0,08 từ 0,14, số mỗi dòng chạy 0,35 s
    overFrom: 0.4, overScore: 0.10, overCountT: 0.6, overRow0: 0.14, overRowStep: 0.08, overRowCount: 0.35
};

/**
 * BUNG `node` lên đúng cỡ gốc: gốc x from -> x over -> gốc (scale X / Y đọc riêng, cc.scaleTo nhận số tuyệt đối).
 * delay > 0 thì ẨN tới lượt (chỉ hình — ô chạm vẫn sống). `then` chạy khi xong: chỗ khởi vòng lặp (scale đã về gốc).
 */
function stkPopIn(node, delay, from, then, over) {
    if (!node) return;
    var F = STK_FX, sx = node.getScaleX(), sy = node.getScaleY();
    var f = from || F.popFrom, o = over || F.popOver, acts = [];
    node.setScale(sx * f, sy * f);
    if (delay > 0) {
        node.setVisible(false);
        acts.push(cc.delayTime(delay));
        acts.push(cc.callFunc(function () { node.setVisible(true); }));
    }
    acts.push(cc.scaleTo(F.popT1, sx * o, sy * o).easing(cc.easeOut(2)));
    acts.push(cc.scaleTo(F.popT2, sx, sy).easing(cc.easeBackOut()));
    if (then) acts.push(cc.callFunc(then));
    node.runAction(cc.sequence(acts));
}

/**
 * TRƯỢT `node` từ (gốc + dx, dy) về ĐÚNG chỗ gốc trong t s, nảy nhẹ cuối đường (easeBackOut; `ease` thay được, vd
 * easeBounceOut cho vật rơi); delay > 0 thì ẩn tới lượt.
 */
function stkSlideIn(node, delay, dx, dy, t, then, ease) {
    if (!node) return;
    var x = node.getPositionX(), y = node.getPositionY(), acts = [];
    node.setPosition(x + dx, y + dy);
    if (delay > 0) {
        node.setVisible(false);
        acts.push(cc.delayTime(delay));
        acts.push(cc.callFunc(function () { node.setVisible(true); }));
    }
    acts.push(cc.moveTo(t, cc.p(x, y)).easing(ease || cc.easeBackOut()));
    if (then) acts.push(cc.callFunc(then));
    node.runAction(cc.sequence(acts));
}

/** THỞ: gốc <-> amp x gốc, chu kỳ T, khởi sau `delay`. Cỡ gốc đọc lúc KHỞI — gọi khi hoạt cảnh bung đã xong. */
function stkPulse(node, delay, amp, T) {
    if (!node) return;
    var a = amp || STK_FX.breathe, h = (T || STK_FX.breatheT) / 2;
    function loop() {
        var sx = node.getScaleX(), sy = node.getScaleY();
        node.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(h, sx * a, sy * a).easing(cc.easeSineInOut()),
            cc.scaleTo(h, sx, sy).easing(cc.easeSineInOut()))));
    }
    if (delay > 0) node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(loop)));
    else loop();
}

/**
 * Hạt lấp lánh nháy lệch nhịp (dời từ StackLobby.js để bảng kết ván dùng chung): SP = [[x, y, rộng, trễ, nghỉ], ...]
 * trong `box`; nghỉ mặc định 0,4 s giữa hai lần nháy (nghỉ dài = "thỉnh thoảng"). z mặc định 3.
 */
function _stkTwinkles(box, SP, z) {
    for (var i = 0; i < SP.length; i++) {
        (function (s) {
            var sp = STKAssets.makeSparkle(s[2]);
            var k = sp.getScale();
            sp.setPosition(s[0], s[1]);
            sp.setScale(k * 0.3);
            sp.setOpacity(0);
            box.addChild(sp, (z === undefined) ? 3 : z);
            sp.runAction(cc.sequence(cc.delayTime(s[3]), cc.callFunc(function () {
                var seq = [cc.spawn(cc.scaleTo(0.35, k * 1.1), cc.fadeTo(0.35, 255), cc.rotateBy(0.35, 20)),
                           cc.spawn(cc.scaleTo(0.45, k * 0.35), cc.fadeTo(0.45, 40), cc.rotateBy(0.45, 25))];
                // nghỉ dài thì tắt hẳn trong lúc nghỉ (không để một chấm mờ đứng im); bản cũ (LEAVE / BUY) giữ nguyên
                if (s[4] !== undefined) seq.push(cc.fadeTo(0.05, 0));
                seq.push(cc.delayTime((s[4] === undefined) ? 0.4 : s[4]));
                sp.runAction(cc.repeatForever(cc.sequence(seq)));
            })));
        })(SP[i]);
    }
}

/** LOÉ MỘT LẦN: n hạt lấp lánh bung ra quanh (x, y) tới bán kính r lúc `delay`, rồi tan và tự gỡ. */
function stkSparkBurst(parent, x, y, n, r, size, delay, z) {
    for (var i = 0; i < n; i++) {
        (function (i) {
            var sp = STKAssets.makeSparkle(size * ((i % 2) ? 0.7 : 1));
            var k = sp.getScale(), a = (i / n) * Math.PI * 2 + 0.4;
            sp.setPosition(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
            sp.setScale(k * 0.3);
            sp.setOpacity(0);
            parent.addChild(sp, (z === undefined) ? 5 : z);
            sp.runAction(cc.sequence(
                cc.delayTime(delay + i * 0.04),
                cc.spawn(cc.fadeTo(0.12, 255),
                         cc.scaleTo(0.12, k * 1.3).easing(cc.easeOut(2)),
                         cc.moveTo(0.3, cc.p(x + Math.cos(a) * r, y + Math.sin(a) * r)).easing(cc.easeOut(2))),
                cc.spawn(cc.fadeOut(0.4), cc.scaleTo(0.4, k * 0.4), cc.rotateBy(0.4, 40)),
                cc.removeSelf()));
        })(i);
    }
}

/** VÒNG LOÉ (burst: vòng sáng + sao + tim hồng) nở 0,6 -> 1,5 lần bề ngang w quanh (x, y) lúc `delay`, tan, tự gỡ. */
function stkRingFlash(parent, x, y, w, delay, z) {
    var ring = STKAssets.makeRing(w), k = ring.getScale();
    ring.setPosition(x, y);
    ring.setScale(k * 0.6);
    ring.setOpacity(0);
    parent.addChild(ring, z || 0);
    ring.runAction(cc.sequence(
        cc.delayTime(delay),
        cc.spawn(cc.fadeTo(0.08, 230),
                 cc.scaleTo(0.6, k * 1.5).easing(cc.easeOut(2)),
                 cc.sequence(cc.delayTime(0.2), cc.fadeTo(0.4, 0))),
        cc.removeSelf()));
}

/** HẠT TRÔI: hạt lấp lánh hiện dần ở (x, y), trôi lên driftRise trong driftT s, tan, nghỉ rồi lặp (khởi sau delay). */
function stkDrift(parent, x, y, size, delay, z) {
    var F = STK_FX, T = F.driftT, sp = STKAssets.makeSparkle(size), k = sp.getScale();
    sp.setPosition(x, y);
    sp.setOpacity(0);
    parent.addChild(sp, z || 1);
    sp.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () {
        sp.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(function () { sp.setPosition(x, y); sp.setOpacity(0); sp.setScale(k * 0.6); }),
            cc.spawn(cc.moveBy(T, cc.p(0, F.driftRise)),
                     cc.scaleTo(T * 0.5, k),
                     cc.rotateBy(T, 90),
                     cc.sequence(cc.fadeTo(T * 0.3, 220), cc.delayTime(T * 0.35), cc.fadeTo(T * 0.35, 0))),
            cc.delayTime(F.driftRest))));
    })));
}

/**
 * SỐ CHẠY từ 0 lên `to` (easeOut bậc hai, cùng đường cong ví) trong t s sau `delay`: lbl.setString(pre + n + post).
 * `list` là mảng của lớp sở hữu nhãn — update của lớp gọi stkTickCounts; dựng lại / gỡ nhãn thì PHẢI làm rỗng mảng.
 */
function stkCount(list, lbl, to, delay, t, pre, post) {
    if (!list || !lbl) return;
    var a = pre || '', b = post || '';
    lbl.setString(a + '0' + b);
    list.push({ l: lbl, to: to, t: -(delay || 0), d: t, pre: a, post: b });
}

function stkTickCounts(list, dt) {
    if (!list) return;
    for (var i = list.length - 1; i >= 0; i--) {
        var c = list[i];
        c.t += dt;
        if (c.t < 0) continue;
        var k = Math.min(1, c.t / c.d), e = 1 - (1 - k) * (1 - k);
        c.l.setString(c.pre + Math.round(c.to * e) + c.post);
        if (k >= 1) list.splice(i, 1);
    }
}

/** POPUP MỞ: lớp mờ hiện dần tới dimOp, khối (khung + chữ + nút, MỘT node ở tâm) bung 0,55 -> 1,04 -> 1. */
function stkBoxIn(box, dim) {
    var F = STK_FX;
    if (dim) {
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(F.dimT, F.dimOp));
    }
    box.setScale(F.boxFrom);
    box.runAction(cc.sequence(
        cc.scaleTo(F.boxT1, F.boxOver).easing(cc.easeOut(2)),
        cc.scaleTo(F.boxT2, 1.0).easing(cc.easeBackOut())));
}

/**
 * POPUP ĐÓNG: khối co về 0,85 + mờ (bật lan độ mờ cho cả cây con NGAY LÚC ĐÓNG — lúc mở không đụng), lớp mờ tan,
 * xong mới `done` (gỡ). Nơi gọi giữ listener chạm tới lúc gỡ: đang rút vẫn nuốt chạm.
 */
function stkBoxOut(box, dim, done) {
    var F = STK_FX;
    if (dim) dim.runAction(cc.fadeTo(F.outT, 0));
    stkCascade(box);
    box.stopAllActions();
    box.runAction(cc.sequence(
        cc.spawn(cc.scaleTo(F.outT, F.outTo).easing(cc.easeIn(2)), cc.fadeTo(F.outT, 0)),
        cc.callFunc(done)));
}

function stkCascade(node) {
    if (!node) return;
    try { node.setCascadeOpacityEnabled(true); } catch (e) {}
    var k = node.getChildren() || [];
    for (var i = 0; i < k.length; i++) stkCascade(k[i]);
}

/**
 * Chiếu một điểm mặt phẳng (x, z) ở tầng `level` ra toạ độ màn.
 * `cx` là tâm ngang màn, `baseY` là tung độ màn của mặt trên tầng 0.
 * Thuần số học nên mô phỏng headless kiểm tra tràn biên được.
 */
function stkProject(x, z, level, cx, baseY) {
    return {
        x: cx + (x - z) * STK_ISO_X,
        y: baseY + (x + z) * STK_ISO_Y + level * STK_LEVEL_H
    };
}

// ── Toán cắt ─────────────────────────────────────────────────────────

/**
 * Cắt khối đang bay theo khối đỡ bên dưới, trên MỘT trục.
 *
 * `p`  tâm khối dưới, `s` bề rộng khối dưới (khối bay luôn cùng bề rộng —
 * bản gốc sinh khối mới đúng cỡ khối vừa đặt), `c` tâm khối bay.
 *
 * Ba kết cục, đúng thứ tự bản gốc kiểm trong IntersectionMath.IntersectWithCenter:
 *   - lệch > bề rộng  -> 'miss', không còn phần chung, thua.
 *   - lệch <= 0.15    -> 'perfect', khối được KÉO VỀ khít, không xén tí nào.
 *   - còn lại         -> 'cut', phần chung ở lại, phần thừa rơi.
 *
 * Suy ra hình học (đã kiểm bằng mô phỏng):
 *   delta = c - p ; phần chung rộng s - |delta|, tâm p + delta/2
 *   phần thừa rộng |delta|, tâm p + sign(delta)*s/2 + delta/2
 */
function stkCut(p, s, c) {
    var delta = c - p;
    var ad = delta < 0 ? -delta : delta;
    // Cờ test: KHÍT VÔ ĐIỀU KIỆN, kể cả khi khối bay đã ra ngoài hẳn tháp.
    //
    // Bản trước chỉ nới ngưỡng khít lên `win = s` rồi vẫn để nhánh 'miss' ở
    // trên chặn — mà biên độ quét là 4,0 trên khối rộng 3,0, nên quá nửa số cú
    // `input tap` qua adb vẫn rơi vào 'miss' và ván chết ở khối thứ nhất. Muốn
    // soi sóng sáng ở chuỗi khít thứ 5 thì phải chắc chắn không bao giờ chết.
    if (typeof STK_CHEAT !== 'undefined' && STK_CHEAT.on && STK_CHEAT.alwaysPerfect) {
        return { state: 'perfect', center: p, size: s, offCenter: 0, offSize: 0 };
    }
    if (ad >= s) return { state: 'miss', center: c, size: s, offCenter: c, offSize: s };
    if (ad <= STK_PERFECT) {
        return { state: 'perfect', center: p, size: s, offCenter: 0, offSize: 0 };
    }
    var sign = delta < 0 ? -1 : 1;
    return {
        state: 'cut',
        center: p + delta / 2,
        size: s - ad,
        offCenter: p + sign * s / 2 + delta / 2,
        offSize: ad
    };
}

/**
 * Hai đầu mút của lượt quét cho khối kế tiếp.
 *
 * Bản gốc quét TUYỆT ĐỐI từ +4 tới -4 quanh gốc toạ độ, không bám theo tháp.
 * Giữ nguyên như vậy, trừ một chốt an toàn: nếu tháp trôi ra ngoài tầm (về lý
 * thuyết tâm trôi được tới ~3.0 vì mỗi nhát cắt dịch tâm delta/2) thì nới đầu
 * mút ra cho khối vẫn quét qua được tháp. Không có chốt này thì ván rơi vào
 * thế không thể thắng mà nhìn thì tưởng game hỏng.
 */
function stkSweep(center) {
    var a = STK_TRAVEL, b = -STK_TRAVEL;
    if (center + 1 > a) a = center + 1;
    if (center - 1 < b) b = center - 1;
    return { from: a, to: b };
}

// ── Bảng màu gốc ─────────────────────────────────────────────────────
//
// Định dạng mỗi dòng `d`:
//   [segmentCount, useRandomBG, các màu nối liền dạng hex, bgStart, bgEnd]
// `rbg` là randomBGColors nối liền, `gap` là gapSegment, `noRev` là
// shouldNotReverse, `fixStart` là fixedStartColor.
//
// Mười ba bảng dưới đây là mười ba skin được ship. Bản gốc có 49 skin nhưng
// chỉ 14 ColorSet bóc ra được (13 dùng được + ColorSet_Dev rỗng); 35 skin còn
// lại tô bằng texture hoa văn dán lên mesh, không chuyển sang 2D được nên bỏ.
// Xem báo cáo mục "sai khác".
var STK_PALETTES = {

    stack: {  // ColorSet_Default : 54 bang mau, gapSegment 5
        gap: 5, noRev: false, fixStart: false,
        rbg: 'DA4B77E59343F8EEAB86C5CF3B868679BD9AA8DBA8CFF09EFFB88CFFD0B3F5E0D3',
        d: [
        [5,0,'3B868679BD9AA8DBA8CFF09EDFF1C3','3B8686','A8DBA8'],
        [5,1,'55413FDA4B77E59343F8EEAB86C5CF','000000','000000'],
        [5,0,'0B486B3B868679BD9AA8DBA8CFF09E','A8DBA8','3B8686'],
        [5,1,'4D3B3BDE6262FFB88CFFD0B3F5E0D3','000000','000000'],
        [2,1,'87C1EA00B4F2BFFBF990BDC3','000000','000000'],
        [5,1,'033649036564CDB380E8DDCB','000000','000000'],
        [5,0,'54798045ADA89DE0ADE5FCC2','0E9EB9','547980'],
        [5,0,'73626EB38184F0B49EF7E4BE','413E4A','73626E'],
        [4,0,'AE6650ED7C54FE895EFFA87DFFE27D','FFE27D','FE895E'],
        [3,0,'75919BACC4CCDCE8EB','BED2D9','F7F9FE'],
        [5,0,'668C4D99B333CCD91AECF1F2FFFF00','336666','668C4D'],
        [7,0,'012677005BC500B4FC17F9FF','00B4FC','005BC5'],
        [4,0,'FC580CFC6B0AF8872EFFA927FDCA49','FC580C','FDCA49'],
        [4,0,'33384E66324C992C4BCC2649','003E4F','CC2649'],
        [5,0,'C90056F60069FF41A1FF90ABFFCCD1','4D4A4B','292124'],
        [4,0,'4E006A361542573E5485AE72BCE1AB','170132','BCE1AB'],
        [7,0,'5562704ECDC4C7F464','4ECDC4','C7F464'],
        [5,0,'D80000FF4000FF8000FFC000FFDE00FFF7C1','1A1717','3A3838'],
        [5,0,'0073D80093D700ABD76CDBE7C1F9FFFFF7C1','222227','3C4D5D'],
        [5,0,'1B676B51954888C425BEF202EAFDE6','DEF295','6BDBE7'],
        [5,0,'443A3A6C5D5CA58F8CEECECB','717171','EAEAEA'],
        [5,0,'A95A52E35B5DF18052FFA446','A95A52','FFA446'],
        [5,0,'393C43686B7A868A9DBCC2DDBCC2DD','707070','EAEAEA'],
        [5,0,'39433B687A6E869D86C3DDBCBDDDBC','707070','D3E5D1'],
        [5,0,'43394377687A96869DD2BCDDD4BCDD','707070','E1D1E5'],
        [6,0,'4EB3DE8DE0A6FCF09F','F27C7C','DE528C'],
        [6,0,'4EB3DE8DE0A6FCF09F','0E9EB9','9BCCD5'],
        [6,0,'FCF09FDA9FFC9A4CB0D644BF','0E9EB9','9BCCD5'],
        [6,0,'FCF09FF27C7CDE528C','0E9EB9','9BCCD5'],
        [6,1,'009CBBBCD7F6','237FC9','B2F3FF'],
        [10,0,'237EC8B2F2FF','237FC9','B2F3FF'],
        [6,0,'003F720D6EBD58A5E3ABF0DF','23B7C9','B2F3FF'],
        [6,0,'19A2AC53C4E1FFFCCE','1AAB9E','219BE2'],
        [6,0,'1881D05196CA00C0FF00E7FF','B8ECDD','BA8EB7'],
        [6,0,'8946A6B762C1EA99D5FFCDDD','75439F','BA8EB7'],
        [6,1,'8946A6B762C1EA99D5FFCDDD','75439F','BA8EB7'],
        [6,0,'2F3A8FCCD1E4FEECE9','FEBB6D','FE7E6D'],
        [6,0,'146356A3DA8DFFF1BD','FEBB6D','F3C892'],
        [6,0,'516BEB84DFFFFFFCDC','EDD2F3','D094F3'],
        [6,0,'0B4619116530E8E8CC','FFD959','D99900'],
        [6,0,'1C2A8FA22BE0FF5DA2E8E8CC','99DDCC','4EAD95'],
        [5,0,'7432A0C336AFF56FADE8E8CC','1DB9C3','1D9CC3'],
        [4,0,'EB92BEFFEF78A8E7E9B1FFFD','1DB9C3','1D9CC3'],
        [4,0,'FD6F96FFEBA195DAC1','9C96D9','6F69AC'],
        [4,0,'E1701AF7A440F6DCBF','AAAAAA','BEA2A2'],
        [5,0,'3D7EA65C969EF6DCBF','FCDADA','FFA5A5'],
        [5,0,'005086318FB5F7D6BF','B0CAC7','6ACABF'],
        [5,0,'40514E11999E30E3CA','A3DBD0','5E8AA4'],
        [5,0,'FF6F3CFF9A3CFFC93C','A3DBD0','155263'],
        [5,0,'876445CA965CEEC373','F4DFBA','B88E80'],
        [4,0,'6240408E5540C46352C4AB8F','F7C469','C98A44'],
        [4,0,'3630624D4C7D827397D8B9C3','F1A2A2','F19292'],
        [4,0,'023E8A0077B60096C700B4D8','48CAE4','90E0EF'],
        [4,0,'023E8A0077B634A0A476C893B5E48C','D9A732','FFE4BD']
        ]
    },

    sheet: {  // ColorSet_Sheet : 17 bang mau, gapSegment 1
        gap: 1, noRev: true, fixStart: false,
        rbg: '',
        d: [
        [1,0,'CFF09EA8DBA879BD9A3B86860B486B','000000','000000'],
        [1,0,'FA6900F386306EAF7A009A9169D2E7','000000','000000'],
        [1,0,'53777A542437C02942D95B43ECD078','000000','000000'],
        [1,0,'343838005F6B008C9E00B4CC00DFFC','000000','000000'],
        [1,0,'F2C56CF0B49EB3818473626E413E4A','000000','000000'],
        [1,0,'F8B195F67280C06C846C5B7B355C7D','000000','000000'],
        [1,0,'3000185A3D31837B47ADB85FE5EDB8','000000','000000'],
        [1,0,'A3A948EDB92EF85931CE1836009989','000000','000000'],
        [1,0,'DFD85EA6F6AF66B6AB5B7C8D4F2958','000000','000000'],
        [1,0,'7DBB00FFAA00DB0092AA00FF00AAFF','000000','000000'],
        [1,0,'5956434E6B66ED834EEBCC6EB07F72','000000','000000'],
        [1,0,'26251CEB0A44F2643DF2A73D6CD88E','000000','000000'],
        [1,0,'551BB3268FBE2CB8B23DDB8FA9F04D','000000','000000'],
        [1,0,'FB6900F63700004853007E8000B9BD','000000','000000'],
        [1,0,'2B171902483E057C469BB61BF8BE00','000000','000000'],
        [1,0,'322C8EC4037AF85BA4FE9E8EF9D26A','000000','000000'],
        [1,0,'CF0638C26AE0FECD230A996F0A6789','000000','000000']
        ]
    },

    money: {  // ColorSet_Money : 5 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: '',
        d: [
        [5,0,'FFFFFFFFFFFF','E1F3E2','3B4A31'],
        [5,0,'FFFFFFFFFFFF','E1F3E2','3B4A31'],
        [5,0,'FFFFFFFFFFFF','E1F3E2','3B4A31'],
        [5,0,'FFFFFFFFFFFF','E1F3E2','3B4A31'],
        [5,0,'FFEDD7FFEDD7','F2F3E1','494A31']
        ]
    },

    picaso: {  // ColorSet_Picaso : 1 bang mau, gapSegment 1
        gap: 1, noRev: false, fixStart: false,
        rbg: '',
        d: [
        [10,0,'3333335C5C5C','000000','000000']
        ]
    },

    luckygold: {  // ColorSet_ChineseGold : 1 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: 'DA4B77E59343F8EEAB86C5CF3B868679BD9AA8DBA8CFF09EFFB88CFFD0B3F5E0D3',
        d: [
        [5,0,'BF0000E30000FF0000FF5A00FF9900','FF0000','3C0000']
        ]
    },

    fireworks: {  // ColorSet_Fireworks : 10 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: 'DA4B77E59343F8EEAB86C5CF3B868679BD9AA8DBA8CFF09EFFB88CFFD0B3F5E0D3',
        d: [
        [5,0,'BF0000FF0000FD4900FFA400','000000','510000'],
        [5,0,'BF0000FF0000FD4900FFA400','000000','510000'],
        [5,0,'BF0000FF0000FD4900FFA400','000000','510000'],
        [5,0,'BF0000FF0000FD4900FFA400','000000','510000'],
        [5,0,'BF0000FF5A00FDB700','000000','800000'],
        [5,0,'DF0000FF5A00FDB700','FF6704','FFAE00'],
        [5,0,'DF0000FF5A00FDB700','E70000','FFAE00'],
        [5,0,'DF0000FF5A00FDB700','FFAE00','FF5A00'],
        [6,0,'DF0000FF5A00FDB700','000E15','007196'],
        [6,0,'DF0000FF5A00FDB700','000E15','007196']
        ]
    },

    firstblossom: {  // ColorSet_FirstBlossom : 31 bang mau, gapSegment 5
        gap: 5, noRev: false, fixStart: false,
        rbg: 'DA4B77E59343F8EEAB86C5CF3B868679BD9AA8DBA8CFF09EFFB88CFFD0B3F5E0D3',
        d: [
        [5,0,'3B868679BD9AA8DBA8CFF09E','3B8686','A8DBA8'],
        [5,1,'55413FDA4B77E59343','000000','000000'],
        [5,0,'0B486B3B868679BD9A','A8DBA8','3B8686'],
        [5,1,'4D3B3BDE6262FFB88CFFD0B3','000000','000000'],
        [5,1,'033649036564CDB380','000000','000000'],
        [5,0,'54798045ADA89DE0AD','0E9EB9','547980'],
        [5,0,'73626EB38184F0B49E','413E4A','73626E'],
        [4,0,'AE6650ED7C54FE895EFFA87D','FFE27D','FE895E'],
        [5,0,'668C4D99B333CCD91A','336666','668C4D'],
        [7,0,'012677005BC500B4FC','00B4FC','005BC5'],
        [4,0,'FC580CFC6B0AF8872EFFA927FDCA49','FC580C','FDCA49'],
        [4,0,'33384E66324C992C4BCC2649','003E4F','CC2649'],
        [5,0,'C90056F60069FF41A1FF90AB','4D4A4B','292124'],
        [5,0,'C90056F60069FF41A1FF90AB','4D4A4B','292124'],
        [4,0,'4E006A361542573E5485AE72BCE1AB','170132','BCE1AB'],
        [7,0,'5562704ECDC4C7F464','4ECDC4','C7F464'],
        [5,0,'D80000FF4000FF8000FFC000FFDE00FFF7C1','1A1717','3A3838'],
        [5,0,'0073D80093D700ABD76CDBE7','222227','3C4D5D'],
        [5,0,'1B676B51954888C425BEF202','DEF295','6BDBE7'],
        [5,0,'443A3A6C5D5CA58F8CEECECB','717171','EAEAEA'],
        [5,0,'A95A52E35B5DF18052FFA446','A95A52','FFA446'],
        [5,0,'43394377687A96869DD2BCDD','707070','E1D1E5'],
        [6,0,'4EB3DE8DE0A6FCF09F','F27C7C','DE528C'],
        [6,0,'003F720D6EBD58A5E3','23B7C9','B2F3FF'],
        [6,0,'19A2AC53C4E1FFFCCE','1AAB9E','219BE2'],
        [6,0,'BF0000FF0202FF4500FFAE00','FF0000','3C0000'],
        [6,0,'BF0000FF0202FF4500FFAE00','FF0000','3C0000'],
        [6,0,'BF0000FF0202FF4500FFAE00','FF0000','3C0000'],
        [6,0,'BF0000FF0202FF4500FFAE00','FF0000','3C0000'],
        [6,0,'BF0000FF0202FF4500FFAE00','FF0000','3C0000'],
        [6,0,'BF0000FF0202FF4500FFAE00','FF0000','3C0000']
        ]
    },

    ceramic: {  // ColorSet_Ceramic : 2 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: '9BDDFF9B9EFFFFE7B2B7F0B4B0DECDC0C2D5',
        d: [
        [5,0,'BAD3E0BFBAE0DDBAE0E0BABC','75BA8E','539D96'],
        [5,0,'E0D4BAC0E0BABAE0CB','E6B577','E07F63']
        ]
    },

    chocolate: {  // ColorSet_Chocolate : 5 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: '65A5EC8084F1E28F7D8CC38968A89167859F',
        d: [
        [5,0,'DEAD72C6945EA67E4F826140','63A8A0','94CCC7'],
        [5,0,'DBAB92AD8F7F937769786256','BED5FF','E5ECFF'],
        [5,0,'BE9160A478498265436F512D','EEB57A','F3DAA2'],
        [5,1,'DEAD72C6945EA67E4F826140','000000','000000'],
        [5,1,'DBAB92AD8F7F937769786256','000000','000000']
        ]
    },

    ice: {  // ColorSet_Ice : 5 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: '',
        d: [
        [5,0,'FFFFFFCEE7FF9ECFFF6DB7FF','4F7470','35524F'],
        [5,0,'D3D0FFC5B8FFC2A2FFB881FF','517BE0','425FBC'],
        [5,0,'FFFFFFB6F9FF75E1FF61BCFF','805D93','462C54'],
        [5,0,'FFFFFFBFFFE98DFFD57DF3E9','344B88','203367'],
        [5,0,'FF92E7FFB3EDFFD0F1FED7FF','4B9580','31716D']
        ]
    },

    hologram: {  // ColorSet_Hologram : 5 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: '0F121A130F1A1A0F1A1A0F11',
        d: [
        [5,1,'FF00848D00FF0030FF00B7FF00FF8A41FF00FFF100FF000D','000000','000000'],
        [5,1,'FF00848D00FF0030FF00B7FF00FF8A41FF00FFF100FF000D','000000','000000'],
        [5,1,'7F00FF0034FF00A8FF00F5FF','000000','000000'],
        [5,1,'FF00848D00FF0030FF00B7FF00FF8A41FF00FFF100FF000D','000000','000000'],
        [5,1,'FF00848D00FF0030FF00B7FF00FF8A41FF00FFF100FF000D','000000','000000']
        ]
    },

    gemstone: {  // ColorSet_Gemstone : 4 bang mau, gapSegment 5
        gap: 5, noRev: true, fixStart: false,
        rbg: '',
        d: [
        [5,0,'FF5F5FE681FF6668FF51C9FF','355955','1E302E'],
        [5,0,'3CB972FFD066FF784C854CFF','3D4467','21263F'],
        [5,0,'365AFFFF5DE862C562FFF35A','4B3157','2A2641'],
        [5,0,'58C89A9939FFFF49524ED2FF','644076','462C54']
        ]
    },

    lego: {  // ColorSet_Lego : 13 bang mau, gapSegment 1
        gap: 1, noRev: true, fixStart: false,
        rbg: 'FF8F8F9ECC8CA1BFEEC8B3FFFAC188FFA2999DC5CC99A3CFA078B99EC07989D1B7D1A5CC898FB4',
        d: [
        [1,1,'FF6340FFFFFF4C77F1EEEB6861E4FF','000000','000000'],
        [1,1,'FF6DE7A7D9A69A4BD4F5627A765AFF','000000','000000'],
        [1,1,'53777AFFC200FF7CF149B24F6565EC','000000','000000'],
        [1,1,'90CCCC686984D63CCBFF94006EE26C','000000','000000'],
        [1,1,'F2C56CF0B49EC8454DAD5994255CB7','000000','000000'],
        [1,1,'F8B195F6728075CA77FFFFFF355C7D','000000','000000'],
        [1,1,'CCD45F8469FA7ACFA1CE1836BE62B6','000000','000000'],
        [1,1,'DFD85EA6F6AF66B6AB5B7C8D4F2958','000000','000000'],
        [1,1,'9DC350FFAA00FFFFFF9B5DE76EB7DB','000000','000000'],
        [1,1,'FFFFFFEB0A44F2643DF2A73D6CD88E','000000','000000'],
        [1,1,'551BB3D1713C2C98B83DDB8FF04D52','000000','000000'],
        [1,1,'736DD4D94DA386BC9DFE9E8EFFFFFF','000000','000000'],
        [1,1,'D93A62C26AE0FECD2348BC9A5AA9C5','000000','000000']
        ]
    }
};

/**
 * Cỗ máy màu — bản dựng lại của KCH.CSColorManager (dump.cs 238766-238850,
 * ResetColor VA 0x1506364, Step VA 0x1506AAC, NextColor VA 0x1506BDC,
 * CSColorData.GetColor VA 0x15066BC).
 *
 * DỮ LIỆU là gốc 100%. THUẬT TOÁN duyệt thì dựng lại theo mô hình, không dám
 * nói là khớp từng nhánh — xem báo cáo mục "không kiểm chứng được". Mô hình:
 *
 *   - Trong một CSColorData, `colors` là các mốc, giữa hai mốc liền nhau có
 *     `segmentCount` bước nội suy. Số bước của cả bảng = (số mốc - 1) * seg.
 *   - Giữa hai bảng liền nhau có thêm `gapSegment` bước NỐI.
 *   - Hết dãy bảng thì quay ngược (con thoi) trừ khi `shouldNotReverse`.
 *   - Nền: `useRandomBG` thì bốc một màu trong `randomBGColors` lúc vào bảng;
 *     ngược lại nội suy bgStart -> bgEnd theo đúng tiến độ của bảng.
 *
 * Hai trường của bản gốc KHÔNG dùng: `fixedStartColor` (chưa rõ ngữ nghĩa) và
 * `reverse` trên từng CSColorData.
 *
 * ── `gapSegment` LÀ ĐOẠN NỐI, KHÔNG PHẢI ĐOẠN ĐỨNG YÊN ───────────────
 *
 * Bản trước hiểu gapSegment là "giữ nguyên màu cuối thêm ngần ấy bước". Đọc
 * như vậy sinh ra đúng cái lỗi anh bắt được trên ảnh: gapSegment của
 * ColorSet_Default là 5, nên cứ hết một hàng là năm tầng liên tiếp TRÙNG
 * KHÍT một màu, rồi tầng thứ sáu nhảy thẳng sang màu đầu của hàng sau —
 * xanh giữ nguyên mấy tầng rồi đột ngột ra nâu. Với hàng nhiều màu thì phần
 * đứng yên còn dài hơn: hàng 0 có 5 mốc, seg 5, tức 20 bước chạy màu rồi 5
 * bước chết cứng.
 *
 * Ở đây đọc lại: gapSegment là số bước NỘI SUY giữa màu cuối bảng này và màu
 * đầu bảng kế. Cách đọc này khớp với chính cái tên ("segment" ở đây luôn
 * nghĩa là số bước nội suy, xem segmentCount) và cho ra thứ bản gốc thật sự
 * làm — màu bò đều một bước nhỏ mỗi tầng, không đoạn nào đứng, không mối nối
 * nào nhảy. Dữ liệu không đụng tới một byte nào.
 */
function stkHexColors(s) {
    var out = [], i;
    for (i = 0; i + 6 <= s.length; i += 6) {
        out.push([parseInt(s.substr(i, 2), 16),
                  parseInt(s.substr(i + 2, 2), 16),
                  parseInt(s.substr(i + 4, 2), 16)]);
    }
    return out;
}

function stkLerpColor(a, b, f) {
    return [Math.round(a[0] + (b[0] - a[0]) * f),
            Math.round(a[1] + (b[1] - a[1]) * f),
            Math.round(a[2] + (b[2] - a[2]) * f)];
}

/** Số bước nội suy của một dòng bảng màu. Luôn >= 1 để không chia cho 0. */
function stkDataSteps(row) {
    var n = stkHexColors(row[2]).length;
    var seg = row[0] > 0 ? row[0] : 1;
    var k = (n - 1) * seg;
    return k > 0 ? k : 1;
}

function stkPaletteOf(id) {
    return STK_PALETTES[id] ? STK_PALETTES[id] : STK_PALETTES.stack;
}

function stkPickBG(st) {
    var rbg = stkHexColors(st.pal.rbg || '');
    if (!rbg.length) return [20, 22, 30];
    return rbg[Math.floor(Math.random() * rbg.length)];
}

/**
 * HÀNG XUẤT PHÁT CỦA VÁN — vì sao phải có biến toàn cục này.
 *
 * Bản trước `stkColorInit` luôn bắt đầu ở hàng 0, nên MỌI ván của skin mặc định
 * đều mở màn bằng đúng dải xanh ngọc -> xanh lá của hàng đầu ColorSet_Default.
 * Chơi ba ván liền là ba lần thấy y hệt một bảng màu; muốn thấy chỗ khác của
 * bảng thì phải xếp nổi vài chục tầng. Đó chính là cái nhàm mà anh nói.
 *
 * Bốc ngẫu nhiên một hàng cho mỗi ván là mở hết 54 dải màu của bảng gốc ra ngay
 * từ khối đầu tiên, mà KHÔNG bịa thêm màu nào — vẫn đúng dữ liệu bản gốc.
 *
 * Phải là biến toàn cục (chứ không phải bốc tại chỗ trong `_reset`) vì SẢNH và
 * VÁN CHƠI phải nhìn thấy CÙNG một hàng: sảnh vẽ sẵn khối nền và dải nền của
 * ván sắp tới, chạm vào là vào chơi mà nền lẫn khối không đổi lấy một sắc. Đó
 * là điều kiện để "không có cảm giác chuyển giữa lobby và in game".
 */
var STK_START = { skin: null, row: 0 };

/** Bốc hàng xuất phát mới. Gọi lúc bắt đầu một ván, cho ván KẾ TIẾP. */
function stkRollStartRow(id) {
    var pal = stkPaletteOf(id);
    STK_START.skin = id;
    STK_START.row = Math.floor(Math.random() * pal.d.length);
    if (STK_START.row >= pal.d.length) STK_START.row = 0;
    return STK_START.row;
}

/** Hàng xuất phát của ván SẮP TỚI. Đổi skin thì bốc lại ngay. */
function stkStartRow(id) {
    if (STK_START.skin !== id) return stkRollStartRow(id);
    return STK_START.row;
}

/**
 * Màu khối tại nấc `ci` NẰM TRONG một hàng bảng màu (0 <= ci <= stkDataSteps).
 *
 * Tách khỏi `stkColorOf` vì đoạn nối cần hỏi màu ĐẦU của hàng kế tiếp trong
 * khi trạng thái vẫn đang đứng ở hàng này. Hàm thuần, không đọc `st`.
 */
function stkRowColor(row, ci) {
    var cols = stkHexColors(row[2]);
    if (cols.length < 2) return cols.length ? cols[0] : [220, 220, 220];
    var seg = row[0] > 0 ? row[0] : 1;
    var k = Math.floor(ci / seg);
    if (k < 0) k = 0;
    if (k > cols.length - 2) k = cols.length - 2;
    var f = (ci - k * seg) / seg;
    if (f < 0) f = 0;
    if (f > 1) f = 1;
    return stkLerpColor(cols[k], cols[k + 1], f);
}

/** Số nấc một hàng chiếm giữ = nội suy trong hàng + đoạn nối sang hàng sau. */
function stkRowTotal(st, di) {
    var row = st.pal.d[di] || st.pal.d[0];
    return stkDataSteps(row) + (st.pal.gap || 0);
}

/**
 * Hàng kế tiếp + chiều đi sau khi hết hàng hiện tại, KHÔNG đụng vào trạng thái.
 *
 * Cần "nhìn trước" vì cả màu khối lẫn dải nền đều phải ngả dần sang hàng sau
 * ngay TRONG lúc còn đang ở hàng này. Trước đây phép nhìn trước viết vội là
 * `st.di + st.dir` rồi kẹp biên, nên ở hàng cuối bảng nó tự trỏ về chính mình
 * (đứng im), còn lúc quay đầu thật thì lại nhảy sang hàng khác hẳn cái đã
 * ngắm — thành ra một cú giật. Đây là bản duy nhất, dùng chung cho cả ba chỗ.
 */
function stkPeekNext(st) {
    var len = st.pal.d.length;
    var di = st.di + st.dir, dir = st.dir;
    if (di >= len) {
        if (st.pal.noRev) { di = 0; dir = 1; }
        else { dir = -1; di = len - 2 >= 0 ? len - 2 : 0; }
    } else if (di < 0) {
        dir = 1;
        di = len > 1 ? 1 : 0;
    }
    return { di: di, dir: dir };
}

function stkColorInit(id, row) {
    var pal = stkPaletteOf(id);
    var di = 0;
    if (typeof row === 'number' && row >= 0 && row < pal.d.length) di = Math.floor(row);
    // `bgNext` bốc sẵn ngay từ đầu ván: dải nền hàng sau là ĐÍCH của phép nội
    // suy suốt cả hàng này, nên nó phải cố định từ trước. Bản cũ bốc lại
    // `st.bg` đúng lúc sang hàng, tức đổi đích ngay khi vừa tới nơi — nền đang
    // trôi mượt thì cụp một cái sang màu khác. Chính là chỗ giật anh thấy.
    var st = { pal: pal, di: di, ci: 0, dir: 1, bg: null, bgNext: null };
    st.bg = stkPickBG(st);
    st.bgNext = stkPickBG(st);
    return st;
}

/** Màu khối + màu nền ở trạng thái hiện tại. */
function stkColorOf(st) {
    var row = st.pal.d[st.di] || st.pal.d[0];
    var n = stkDataSteps(row);
    var gap = st.pal.gap || 0;
    var total = n + gap;
    var nx = stkPeekNext(st);
    var block;
    if (st.ci <= n) {
        block = stkRowColor(row, st.ci);
    } else {
        // Đoạn nối: kéo từ màu CUỐI hàng này sang màu ĐẦU hàng sau. Chia cho
        // (gap + 1) chứ không phải gap, vì nấc cuối cùng của đoạn nối vẫn còn
        // thuộc hàng này — nấc chạm đúng màu đầu hàng sau là nấc ci = 0 của
        // hàng sau. Chia cho gap thì hai nấc liên tiếp trùng màu, đứng lại một
        // nhịp ngay giữa chỗ đang chuyển.
        var nrow = st.pal.d[nx.di] || st.pal.d[0];
        block = stkLerpColor(stkRowColor(row, n), stkRowColor(nrow, 0),
                             (st.ci - n) / (gap + 1));
    }
    var pair = stkBGPair(st, total > 0 ? st.ci / total : 1);
    return { block: block, bg: pair[0], bgTop: pair[0], bgBot: pair[1] };
}

/**
 * Hai đầu của DẢI NỀN dọc: [màu trên, màu dưới].
 *
 * Bản trước trộn bgStartColor và bgEndColor thành MỘT màu phẳng rồi tô kín màn.
 * Đó là đọc sai dữ liệu gốc: hàng 0 của ColorSet_Default có cặp 3B8686 (xanh
 * ngọc đậm) và A8DBA8 (xanh lá nhạt), mà ảnh chụp sảnh bản gốc cho thấy đúng
 * xanh ngọc đậm Ở TRÊN chuyển dần xuống xanh lá nhạt Ở DƯỚI. Cặp ấy là hai đầu
 * của một dải dọc chứ không phải hai mốc của một phép trộn theo thời gian.
 * Trộn chúng lại là vứt mất chính cái chuyển sắc mà bảng màu sinh ra để có.
 *
 * `f` (0..1) là tiến độ qua TRỌN hàng hiện tại, kể cả đoạn nối. Dải ngả sang
 * dải của hàng KẾ TIẾP đều đặn từ nấc đầu tới nấc cuối.
 *
 * VÌ SAO KHÔNG CÒN NGƯỠNG 0.6: bản trước dùng `w = (f - 0.6) / 0.4`, tức nền
 * ĐỨNG IM suốt 60% đầu hàng rồi mới chạy dồn trong 40% còn lại. Hàng dài nhất
 * của ColorSet_Default là 8 nấc, cộng gap 5 thành 13; 60% của 13 là gần 8 khối
 * xếp mà nền không nhúc nhích, rồi 5 khối cuối đổi màu gấp ba lần bình thường.
 * Nhìn ra đúng cái "đổi màu giật cục" trong góp ý. Nội suy thẳng trên cả hàng
 * cho mỗi khối một lượng đổi bằng nhau — chậm, đều, không có nấc nào nổi bật.
 */
function stkBGPair(st, f) {
    var here = stkRowBG(st, st.di, st.bg);
    var nx = stkPeekNext(st);
    var next = stkRowBG(st, nx.di, st.bgNext);
    if (f < 0) f = 0;
    if (f > 1) f = 1;
    return [stkLerpColor(here[0], next[0], f), stkLerpColor(here[1], next[1], f)];
}

/**
 * Dải nền của MỘT hàng bảng màu.
 *
 * Hàng `useRandomBG` không có cặp màu nào (cột 3 và 4 đều 000000), bản gốc bốc
 * một màu trong randomBGColors. Một màu thì không thành dải, nên đáy lấy chính
 * màu ấy kéo sáng lên 32% — cùng chiều với mọi hàng có sẵn cặp màu (đỉnh đậm,
 * đáy nhạt), và vẫn không có màu nào do mình bịa ra.
 *
 * `rnd` là màu đã bốc sẵn cho hàng ấy (`st.bg` cho hàng đang đứng, `st.bgNext`
 * cho hàng sắp tới) — truyền vào chứ không đọc thẳng `st.bg`, vì cùng một lượt
 * gọi hàm này phải trả về được dải của HAI hàng khác nhau để nội suy giữa
 * chúng. Đọc `st.bg` cho cả hai thì hàng sau mượn màu ngẫu nhiên của hàng
 * trước, nội suy giữa hai thứ giống nhau, nền đứng im rồi nhảy.
 */
function stkRowBG(st, di, rnd) {
    var row = st.pal.d[di] || st.pal.d[0];
    if (row[1]) {
        var r = rnd || st.bg || [20, 22, 30];
        return [r, [Math.round(r[0] + (255 - r[0]) * 0.32),
                    Math.round(r[1] + (255 - r[1]) * 0.32),
                    Math.round(r[2] + (255 - r[2]) * 0.32)]];
    }
    var s0 = stkHexColors(row[3])[0] || [20, 22, 30];
    var s1 = stkHexColors(row[4])[0] || s0;
    return [s0, s1];
}

/**
 * Tiến một nấc. Gọi đúng một lần cho mỗi khối đặt được.
 *
 * Cả hàm chỉ còn MỘT bộ đếm `ci` chạy từ 0 tới hết hàng-cộng-đoạn-nối. Bản
 * trước có thêm `gapLeft`, và nó chính là thủ phạm của góp ý #254: khi hết
 * hàng, `ci` bị ghim ở nấc cuối trong suốt `gap` lượt (bảng mặc định gap = 5),
 * tức NĂM tầng liền y một màu xanh, rồi lượt thứ sáu mới nhảy sang hàng khác —
 * đúng cái "giữ một tông vài tầng rồi nhảy phát sang nâu". Nay `gap` được tiêu
 * ngay trong `ci` và `stkColorOf` đọc nó thành đoạn NỘI SUY sang hàng sau, nên
 * không có nấc nào trùng nấc nào.
 */
function stkColorStep(st) {
    if (st.ci < stkRowTotal(st, st.di)) { st.ci++; return; }
    var nx = stkPeekNext(st);
    st.di = nx.di;
    st.dir = nx.dir;
    st.ci = 0;
    // Dải nền vừa cập bến `bgNext`, giữ nguyên nó làm dải hiện tại rồi mới bốc
    // đích mới. Không bốc lại `st.bg` — làm thế là xoá đúng cái màu vừa mất cả
    // một hàng để trôi tới.
    st.bg = st.bgNext;
    st.bgNext = stkPickBG(st);
}

// ── Skin ─────────────────────────────────────────────────────────────
//
// ── GIÁ GỐC, VÀ VÌ SAO KHÔNG CÒN DÙNG NỮA (#343) ────────────────────
//
// StackSkin.GetCost() (VA 0x1525518) tra một bảng nhảy 4 byte ở rodata VA
// 0x7C2ECC chứa `00 03 04 06`, dịch ra: Common = 200, Rare = 300, Epic = 400
// coin, Special = starCost sao. 49 StackSkin ScriptableObject bóc từ
// raw/assets/bin/Data cho biết hạng và giá sao của từng cái (Ceramic 1,
// Chocolate 2, Ice 3, Hologram 5, Gemstone 7, Toy 10). Quy 1 sao = 300 coin
// (repo chỉ có MỘT loại ví) ra thang cũ: 200 / 300 / 400 / 400 / 400 / 400 /
// 300 / 600 / 900 / 1500 / 2100 / 3000.
//
// Thang ấy dựng trên một mô phỏng "người chơi thường" ra ~69 xu một ván, tức
// skin rẻ nhất khoảng ba ván. Chủ dự án đo lại trên máy thật: một ván trung
// bình có KHOẢNG 50 LẦN KHÍT — cao gấp tám lần con số mô phỏng — nên với
// kinh tế mới (400 xu/ván, xem STK_BLOCK_TIERS) toàn bộ cửa hàng cũ mua sạch
// trong chưa tới hai ván. Cửa hàng hết lý do tồn tại.
//
// Bảng giá gốc vẫn còn nguyên ở trên để không mất dấu vết nguồn, nhưng số
// trong `cost` nay là số MÌNH ĐẶT.
//
// ── THANG MỚI ───────────────────────────────────────────────────────
//
// Luật chủ dự án chốt: (a) skin rẻ nhất phải chơi ĐÚNG 10 VÁN mới mua được,
// (b) skin sau luôn đắt hơn skin trước.
//
// ĐẾM ĐỦ MỌI NGUỒN THU, KHÔNG CHỈ TIỀN VÁN. Bản tính đầu đặt rẻ nhất = 10 *
// 400 = 4000 và dừng ở đó — sai, vì ví còn hai đường vào nữa mà cả hai đều
// KHÔNG cần chơi thêm ván nào:
//
//   điểm danh ngày 1                              100 xu
//   ba nhiệm vụ ngày (bốc 3 trong 6, xem pool)    900..1500 xu, TB 1200
//   ------------------------------------------------------------------
//   thu nhập phụ NGÀY ĐẦU                         TB 1300 xu
//
// Với giá 4000 thì người chơi tới skin đầu sau (4000 - 1300) / 400 = 6,75 ván
// — hụt một phần ba so với luật "10 ván". Nên giá rẻ nhất phải là:
//
//   rẻ nhất = 10 ván * 400 + 1300 = 5300  ->  làm tròn 5500 (hàng 500)
//
// Kiểm lại ở 5500: TB (5500-1300)/400 = 10,5 ván; may nhất (bốc trúng ba
// nhiệm vụ 500) 9,75 ván; người mới thật (nhiệm vụ 'buy' không làm nổi vì
// chưa có tiền, 'revive' phải có kho rewarded) khoảng 11,5 ván. Cả ba đều
// quanh mốc 10.
//
// Còn từ skin thứ hai trở đi thì thu nhập phụ không đáng kể nữa: nó là
// ~1500 xu MỘT NGÀY, trong khi các skin sau cách nhau 2500..10000 xu.
//
// LEO: giữ NGUYÊN tỉ lệ giữa các skin của bảng trước (1 / 1,5 / 2 / 2,5 / 3 /
// 3,5 / 4,25 / 5 / 6 / 7 / 8,25 / 10 lần cái rẻ nhất), nhân tất cả cho 1,375
// rồi làm tròn về hàng 500 — lệch tối đa 2% so với tỉ lệ gốc. Rẻ/đắt vẫn gấp
// đúng 10 lần, xấp xỉ tỉ lệ 15 lần của bản gốc (200 -> 3000). Bước nhảy giãn
// dần nên bốn cái đầu vẫn với tới được trong tuần đầu, còn TOY (55000, ~134
// ván) là thứ để cày cả tháng.
//
// Thứ tự trong mảng là thứ tự hiện ở SKIN SHOP (bốn cột), nên giá tăng dần
// theo mảng cũng chính là tăng dần theo mắt nhìn — không còn cảnh ô CERAMIC
// (300) rẻ hơn ô ART I (400) đứng ngay trước nó như bảng cũ.
//
// `rar` giữ NGUYÊN hạng gốc: nó không còn quyết định giá nhưng vẫn là dữ liệu
// thật của bản gốc và sảnh có thể dùng để tô viền theo hạng.
var STK_STAR_COIN = 300;

var STK_SKINS = [
    { id: 'stack',        name: 'CLASSIC',       cost: 0,     rar: 'Common'  },
    { id: 'sheet',        name: 'VANILLA',       cost: 5500,  rar: 'Common'  },
    { id: 'money',        name: 'CHOCOLATE',     cost: 8000,  rar: 'Rare'    },
    { id: 'picaso',       name: 'MATCHA',        cost: 11000, rar: 'Epic'    },
    { id: 'fireworks',    name: 'LEMON',         cost: 14000, rar: 'Epic'    },
    { id: 'luckygold',    name: 'BLUEBERRY',     cost: 16500, rar: 'Epic'    },
    { id: 'firstblossom', name: 'RED VELVET',    cost: 19000, rar: 'Epic'    },
    { id: 'ceramic',      name: 'TIRAMISU',      cost: 23000, rar: 'Special' },
    { id: 'chocolate',    name: 'MANGO',         cost: 27500, rar: 'Special' },
    { id: 'ice',          name: 'BLACK FOREST',  cost: 33000, rar: 'Special' },
    { id: 'hologram',     name: 'RAINBOW',       cost: 38500, rar: 'Special' },
    { id: 'gemstone',     name: 'GALAXY',        cost: 45000, rar: 'Special' },
    { id: 'lego',         name: 'GOLDEN HONEY',  cost: 55000, rar: 'Special' }
];

// ── Vị bánh theo skin (bộ BÁNH NGỌT) ───────────────────────────────
//
// Mỗi skin là một VÒNG vị lặp theo tầng; tên vị là hậu tố khung top_<vị> / side_<vị> trong stk_cake.plist.
// Id skin giữ nguyên id cũ (hồ sơ người chơi đã lưu skin đã mua theo id), chỉ đổi tên hiển thị ở STK_SKINS.
// Tầng 0 là vị đầu vòng, đi XUỐNG thì lần lượt vị kế: CLASSIC = hồng / vani / sô-cô-la như mockup sảnh.
var STK_FLAVOR_CYCLE = {
    stack:        ['pink', 'van', 'choc'],
    sheet:        ['van', 'cream'],
    money:        ['dchoc', 'ganache'],
    picaso:       ['matcha', 'cream'],
    fireworks:    ['lemon', 'curd'],
    luckygold:    ['blue', 'cream'],
    firstblossom: ['rv', 'cream'],
    ceramic:      ['coffee', 'masc'],
    chocolate:    ['mango', 'cream'],
    ice:          ['dchoc', 'bfcream'],
    hologram:     ['r_red', 'r_orange', 'r_yellow', 'r_green', 'r_blue', 'r_purple'],
    gemstone:     ['gal1', 'gal2'],
    lego:         ['honey', 'hcream']
};

/** Vị của tầng `level` (âm = tầng nền dưới tầng 0) với skin `id`. */
function stkFlavorAt(id, level) {
    var cyc = STK_FLAVOR_CYCLE[id] || STK_FLAVOR_CYCLE.stack;
    var n = cyc.length;
    return cyc[((-level % n) + n) % n];
}

// ── Kinh tế ──────────────────────────────────────────────────────────
//
// TỰ ĐẶT hoàn toàn. MainGameController có trường `collectedCoin` (0x34) nhưng
// công thức đổ coin nằm trong lớp phần thưởng cloud, không có trong nhị phân.
//
// HAI NGUỒN THU, ĐẾM RIÊNG (#340/#341). Trước đây chỉ có MỘT công thức gộp
// `stkRunCoins` chạy lúc hết ván, còn phần khít thì trả trước rồi TRỪ lại —
// nên không có chỗ nào trong máy biết "ván này khít ra bao nhiêu tiền" ngoài
// một phép trừ trên ví. Nay tách hẳn:
//
//   1. KHÍT — trả ngay từng cú, STK_COIN_PER_PERFECT xu một lần.
//   2. CUỐI VÁN — thưởng theo SỐ GẠCH xếp được, thang bậc STK_BLOCK_TIERS.
//
// GameLayer cộng dồn mỗi nguồn vào một biến riêng (_coinFromPerfect /
// _coinFromBlocks) rồi đọc thẳng hai biến ấy ra bảng tổng kết. Không có chỗ
// nào lấy hiệu số ví trước/sau nữa.
//
// ── VÌ SAO THANG BẬC CHỨ KHÔNG TUYẾN TÍNH ───────────────────────────
//
// Stack là game càng lên càng khó theo cấp số: khối bay nhanh dần
// (stkMoveTime) và mặt gạch hẹp dần sau mỗi cú hụt. Trả đều 3 xu một gạch
// nghĩa là gạch thứ 60 — thứ khó nhất trong ván — đáng giá đúng bằng gạch thứ
// 2. Ba bậc dưới đây cho phần đuôi ván nặng gấp ba phần đầu, nên chơi dài mới
// là thứ đáng đổi lấy skin.
//
//   gạch  1..20   3 xu/gạch     (60 xu — mở màn, ai cũng qua)
//   gạch 21..50   5 xu/gạch    (150 xu — đoạn phải canh thật)
//   gạch 51+      9 xu/gạch          (đoạn tốc độ đã kịch)
//
// ── NEO SỐ ──────────────────────────────────────────────────────────
//
// Chủ dự án chốt mốc "một ván trung bình khoảng 50 lần khít" (#343). Một ván
// như thế xếp chừng 60 gạch (50 khít + ~10 cú lệch), ra:
//
//   khít     50 * 2                       = 100 xu
//   cuối ván 20*3 + 30*5 + 10*9 = 60+150+90 = 300 xu
//   ------------------------------------------------
//   TRUNG BÌNH MỘT VÁN                    = 400 xu
//
// 400 là con số mà thang giá skin dưới kia dựng lên: skin rẻ nhất 4000 = đúng
// 10 ván. Đổi bất kỳ hệ số nào ở đây thì phải tính lại cả bảng STK_SKINS.
var STK_COIN_PER_PERFECT = 2;
var STK_COIN_BEST_BONUS  = 40;

// `upto` là mốc TRÊN của bậc, tính dồn từ gạch thứ nhất. Bậc cuối để Infinity.
var STK_BLOCK_TIERS = [
    { upto: 20,       rate: 3 },
    { upto: 50,       rate: 5 },
    { upto: Infinity, rate: 9 }
];

// Giữ tên cũ cho chỗ nào còn hỏi "một gạch bao nhiêu": đó là bậc ĐẦU.
var STK_COIN_PER_BLOCK = STK_BLOCK_TIERS[0].rate;

/** Thưởng cuối ván theo số gạch xếp được. Cộng từng bậc, không nhân bậc cao
 *  cho cả số gạch — kiểu sau làm tiền nhảy vọt ngay tại mốc. */
function stkBlockCoins(blocks) {
    var n = blocks || 0;
    if (n <= 0) return 0;
    var c = 0, prev = 0;
    for (var i = 0; i < STK_BLOCK_TIERS.length; i++) {
        var t = STK_BLOCK_TIERS[i];
        var span = Math.min(n, t.upto) - prev;
        if (span > 0) c += span * t.rate;
        if (n <= t.upto) break;
        prev = t.upto;
    }
    return Math.round(c);
}

/**
 * Tổng thu một ván, gộp cả ba nguồn. GameLayer KHÔNG dùng hàm này nữa (nó cần
 * từng nguồn riêng để in ra bảng tổng kết) — giữ lại vì STKProfile.runCoins là
 * cửa chung của bốn game casual, và vì đây là chỗ duy nhất viết ra định nghĩa
 * "một ván đáng bao nhiêu" thành một dòng đọc được.
 */
function stkRunCoins(score, perfects, isBest) {
    var c = stkBlockCoins(score) + (perfects || 0) * STK_COIN_PER_PERFECT;
    if (isBest) c += STK_COIN_BEST_BONUS;
    return c;
}

// ── Điểm danh & nhiệm vụ ─────────────────────────────────────────────

/*
 * ĐIỂM DANH BẢY NGÀY — THANG RIÊNG CỦA STACK (#343).
 *
 * Thang cũ [40, 70, 100, 140, 180, 230, 350] là thang DÙNG CHUNG với Brick
 * Quest / Block Rush, và lý do cũ vẫn còn nguyên giá trị: bốn game casual nằm
 * cạnh nhau trong cùng một danh sách, thưởng lệch nhau là người chơi so bì.
 *
 * VÌ SAO VẪN TÁCH RA. Cái so bì được là "một ngày điểm danh ĐÁNG MẤY VÁN
 * CHƠI", không phải con số tuyệt đối — mà con số tuyệt đối chỉ so được khi
 * thu nhập một ván của bốn game bằng nhau. Nay không còn bằng nhau nữa: một
 * ván Brick Quest / Block Rush ~75 xu, một ván Stack 400 xu (xem
 * STK_BLOCK_TIERS). Giữ nguyên 40 xu ở ngày 1 nghĩa là điểm danh của Stack
 * đáng 1/10 một ván trong khi ở ba game kia nó đáng nửa ván — tức là ĐÃ lệch
 * sẵn, chỉ là lệch theo hướng biến điểm danh thành đồ trang trí.
 *
 * NEO MỚI: cả chuỗi bảy ngày cộng lại = 2200 xu ≈ 5,5 ván. Giữ nguyên HÌNH
 * DÁNG của thang cũ (leo dần, ngày 7 là ngày đậm nhất và một mình nó chiếm
 * gần một phần ba chuỗi: 350/1110 = 31,5% cũ, 700/2200 = 31,8% mới), chỉ đổi
 * độ lớn. Tất cả làm tròn tới hàng 50.
 *
 *   ngày   1    2    3    4    5    6    7   tổng
 *   xu   100  150  200  250  350  450  700   2200
 *
 * claimDaily(doubled) nhân đôi khi xem quảng cáo, nên ngày 7 tối đa 1400.
 */
var STK_DAILY_REWARDS = [100, 150, 200, 250, 350, 450, 700];

/**
 * Sáu nhiệm vụ ngày.
 *
 * LOẠI nhiệm vụ là số gốc quy đổi. Bản gốc có 8 CSMission ScriptableObject
 * (DM_Login, DM_PlayGames, DM_Score, DM_ScoreTotal, DM_Perfect, DM_Grow,
 * DM_Revive, DM_BuySkin) trả bằng XP: 5 / 15 / 25. Bản gốc dồn XP vào
 * ClassicMissionPass 4 bậc (25 XP -> 20 gem, 50 -> 20, 75 -> 20, 100 -> 1
 * sao). Ở đây không có gem/sao nên trả thẳng coin.
 *
 * HỆ SỐ QUY ĐỔI XP -> COIN LÀ x20 (#343): 15 XP -> 300, 25 XP -> 500.
 *
 * Ý ĐỊNH thì y hệt bản đầu ("ba nhiệm vụ một ngày cộng lại bằng khoảng ba ván
 * chơi — thấp hơn thì nhiệm vụ thành trang trí, cao hơn thì không ai cần chơi
 * nữa"), chỉ có thứ nó neo vào là đổi: một ván nay 400 xu chứ không phải ~69
 * xu như con số mô phỏng cũ, nên hệ số x4 cũ cho ra ~220 xu — bằng nửa ván,
 * đúng cái "trang trí" mà chú thích cũ nói phải tránh.
 *
 *   trung bình một nhiệm vụ = (300*3 + 500*3) / 6 = 400 = một ván
 *   ba nhiệm vụ một ngày    = 1200               = ba ván    <- neo
 *
 * Ba cái nhẹ (score / total / play) ăn 300, ba cái nặng (perfect / revive /
 * buy) ăn 500 — giữ đúng tỉ lệ 3:5 của thang XP gốc. Bốc 3 trong 6 nên một
 * ngày rơi vào khoảng 900..1500 xu.
 *
 * BỎ: DM_Login (trùng với điểm danh) và DM_Grow (mốc "grow 8" gắn với cơ
 * chế nở khối mà con số của nó là tự đặt, không nên lấy làm nhiệm vụ).
 *
 * MỐC (%T) là TỰ ĐẶT, quanh trung vị/p75 của mô phỏng.
 * Câu chữ dịch từ Lang_Classic_Mission.txt của bản gốc, viết hoa ASCII.
 */
var STK_MISSION_POOL = [
    { type: 'score',   label: 'SCORE %T IN A SINGLE GAME',      target: [15, 30],  reward: 300, mode: 'max' },
    { type: 'total',   label: 'SCORE %T IN TOTAL',              target: [60, 120], reward: 300, mode: 'add' },
    { type: 'play',    label: 'PLAY %T GAMES',                  target: [3, 5],    reward: 300, mode: 'add' },
    { type: 'perfect', label: 'PLACE PERFECTLY %T TILES IN A ROW', target: [3, 5], reward: 500, mode: 'max' },
    { type: 'revive',  label: 'USE EXTRA LIFE',                 target: [1, 1],    reward: 500, mode: 'add' },
    { type: 'buy',     label: 'BUY A SKIN IN THE SHOP',         target: [1, 1],    reward: 500, mode: 'add' }
];
var STK_MISSION_COUNT = 3;

// Cho phép chạy được cả trong node.js (mô phỏng headless) lẫn trong JSB.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        STK_BASE: STK_BASE, STK_THICK: STK_THICK, STK_PERFECT: STK_PERFECT,
        STK_TRAVEL: STK_TRAVEL, STK_MOVE_T0: STK_MOVE_T0,
        STK_MOVE_STEP: STK_MOVE_STEP, STK_MOVE_DEC: STK_MOVE_DEC,
        STK_MOVE_MIN: STK_MOVE_MIN, STK_COMBO_MAX: STK_COMBO_MAX,
        STK_GROW_FROM: STK_GROW_FROM, STK_GROW_STEP: STK_GROW_STEP,
        STK_MIN_SIZE: STK_MIN_SIZE,
        STK_WAVE_FROM: STK_WAVE_FROM, STK_WAVE_MAX: STK_WAVE_MAX,
        STK_WAVE_TH: STK_WAVE_TH, stkWaveRings: stkWaveRings,
        stkStartRow: stkStartRow, stkRollStartRow: stkRollStartRow,
        stkBGPair: stkBGPair, stkRowBG: stkRowBG,
        STK_ISO_X: STK_ISO_X, STK_ISO_Y: STK_ISO_Y, STK_LEVEL_H: STK_LEVEL_H,
        STK_VIEW_W: STK_VIEW_W, STK_VIEW_FRAC: STK_VIEW_FRAC,
        STK_TOP_FRAC: STK_TOP_FRAC, STK_TAP_FRAC: STK_TAP_FRAC,
        stkTopY: stkTopY, stkTapY: stkTapY,
        STK_PALETTES: STK_PALETTES, STK_SKINS: STK_SKINS,
        STK_FLAVOR_CYCLE: STK_FLAVOR_CYCLE, stkFlavorAt: stkFlavorAt,
        STK_DAILY_REWARDS: STK_DAILY_REWARDS, STK_MISSION_POOL: STK_MISSION_POOL,
        STK_MISSION_COUNT: STK_MISSION_COUNT,
        STK_COIN_PER_BLOCK: STK_COIN_PER_BLOCK,
        STK_COIN_PER_PERFECT: STK_COIN_PER_PERFECT,
        STK_COIN_BEST_BONUS: STK_COIN_BEST_BONUS,
        STK_BLOCK_TIERS: STK_BLOCK_TIERS, stkBlockCoins: stkBlockCoins,
        stkMoveTime: stkMoveTime, stkCut: stkCut, stkSweep: stkSweep,
        stkProject: stkProject, stkRunCoins: stkRunCoins,
        stkHexColors: stkHexColors, stkLerpColor: stkLerpColor,
        stkDataSteps: stkDataSteps, stkPaletteOf: stkPaletteOf,
        stkRowColor: stkRowColor, stkRowTotal: stkRowTotal,
        stkPeekNext: stkPeekNext,
        stkColorInit: stkColorInit, stkColorOf: stkColorOf, stkColorStep: stkColorStep
    };
}
