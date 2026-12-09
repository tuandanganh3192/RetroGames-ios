/**
 * Flappy Bird (FlappyBirdHD) — FlappyBirdHDDefs.js
 *
 * Hằng số và mấy hàm dùng chung. Mọi con số trong file này tính bằng ĐƠN VỊ ẢNH
 * GỐC, tức toạ độ của khung 288 x 512 mà bộ sprite gốc được vẽ cho.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * VÌ SAO CÓ HỆ TOẠ ĐỘ RIÊNG THAY VÌ DÙNG THẲNG ĐƠN VỊ THIẾT KẾ
 *
 * Bộ art này là pixel art vẽ cho đúng một khung: 288 px ngang, 512 px dọc (nền
 * background-day.png chính là 288x512). Mọi tỉ lệ của nó — chim 34x24, ống rộng
 * 52, dải đất cao 112, khe giữa hai ống 100 — chỉ đọc ra đúng khi ba thứ đó giữ
 * nguyên tỉ lệ với nhau.
 *
 * Màn chơi thì chạy ở 500 x H FIXED_WIDTH (GUIs.runJSGameScene, cờ portrait).
 * Nên có ĐÚNG MỘT hệ số quy đổi:
 *
 *      FBH.S = W / 288        (500 / 288 = 1.736)
 *
 * Viết game bằng đơn vị ảnh rồi nhân S ở đúng lúc đặt lên màn. Cách kia — viết
 * thẳng bằng đơn vị thiết kế — nghĩa là mỗi con số phải tự mang sẵn 1.736 trong
 * mình, và ngày nào đổi bề ngang thiết kế là phải chỉnh tay từng số một.
 *
 * 1.736 cũng là TRẦN của việc phóng bộ art này: phóng quá ~1.8 lần thì pixel
 * art bắt đầu nhoè thành cháo. Nên bố cục dưới đây thiết kế theo kích thước
 * thật của ảnh, không có chỗ nào phóng ảnh lên cho đầy màn.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * MÀN CAO HƠN 16:9 THÌ PHẦN THỪA ĐI XUỐNG DƯỚI, KHÔNG ĐI LÊN TRÊN
 *
 * 288:512 đúng bằng 9:16. Máy 16:9 (như máy test 900x1600) thì khung ảnh phủ
 * khít màn, không dư một dòng nào. Máy 20:9 thì H/S ra ~640 đơn vị ảnh, dư 128.
 *
 * Chỗ dư đó đẩy XUỐNG DƯỚI dải đất (FBH.offY), rồi tô kín bằng đúng màu hàng
 * pixel cuối của base.png. Vì sao không đẩy lên trời — trời trông trống trải
 * hơn nhiều mà: vì ống trên dài đúng 320 đơn vị ảnh. Đẩy trần lên là ống trên
 * hụt, treo lơ lửng giữa trời, và không có cách nào kéo dài nó mà không phóng
 * ảnh. Đẩy xuống dưới thì phần thừa nằm dưới mặt đất — chỗ duy nhất trong ảnh
 * gốc là một mảng MỘT MÀU, nối vào không thấy mối.
 */

// ── Khung ảnh gốc ────────────────────────────────────────────────────
var FBH_ART_W    = 288;
var FBH_ART_H    = 512;
var FBH_GROUND_H = 112;   // base.png cao 112; mặt cỏ nằm ở mép TRÊN dải này

// Màu hàng pixel cuối của base.png (222,216,149). Dùng tô phần màn thừa nằm
// dưới dải đất trên máy dài hơn 16:9 — xem chú thích đầu file.
var FBH_DIRT = cc.color(222, 216, 149);

// ── Chim ─────────────────────────────────────────────────────────────
var FBH_BIRD_X   = 78;    // cột chim đứng, cố định suốt ván
var FBH_BIRD_W   = 34;
var FBH_BIRD_H   = 24;

// Vùng va chạm là HÌNH BẦU DỤC nhỏ hơn hẳn ảnh chim: ảnh 34x24 nhưng phần mỏ
// và đuôi thò ra ngoài thân, mà người chơi đọc "chim" là cái thân tròn ở giữa.
// Lấy đúng 34x24 thì liên tục chết vì những cú chạm mắt không thấy là chạm —
// đúng lỗi bản gốc bị chửi nhiều nhất.
var FBH_HIT_RX   = 12;
var FBH_HIT_RY   = 9;

// Ba khung vỗ cánh đổi mỗi FBH_FLAP_DT giây, theo vòng up-mid-down-mid.
var FBH_FLAP_DT  = 0.09;

// ── Vật lý ───────────────────────────────────────────────────────────
// Cả bốn số dưới đây ăn khớp với nhau, đừng chỉnh lẻ một cái:
//   một cú vỗ nâng chim v0^2/(2g) = 330^2/2300 = 47 đơn vị ảnh,
//   mất 330/1150 = 0.29 s để tới đỉnh.
// Khe rộng 100, tức một cú vỗ đi được gần nửa khe — đúng cái nhịp "vỗ đều tay"
// của bản gốc. Tăng FBH_FLAP_V lên là chim vọt qua nóc khe trong một nhịp và
// game mất hẳn độ khó.
var FBH_GRAVITY  = 1150;  // đơn vị ảnh / giây^2
var FBH_FLAP_V   = 330;   // đơn vị ảnh / giây, hướng lên
var FBH_MAX_FALL = 520;   // tốc độ rơi tối đa; không có trần thì cú rơi cuối
                          // ván nhanh tới mức khung hình bỏ qua cả dải đất
var FBH_CEIL_PAD = 4;     // chim chạm trần thì BỊ CHẶN, không chết (trần vô hình)

// Góc nghiêng theo vận tốc: ngóc lên tối đa +22 độ, cắm xuống tối đa -85 độ.
var FBH_ANG_UP   = 22;
var FBH_ANG_DOWN = -85;
// Sau khi vỗ, chim giữ tư thế ngóc bấy nhiêu giây rồi mới bắt đầu chúi.
var FBH_ANG_HOLD = 0.22;

// ── Ống ──────────────────────────────────────────────────────────────
var FBH_PIPE_W   = 52;
var FBH_PIPE_H   = 320;

// Ống KHÔNG phải một khối chữ nhật: đo trên pipe-green.png thì cái mũ (25 hàng
// pixel đầu, phía miệng ống) rộng đủ 52, còn thân bên dưới chỉ rộng 48 (x từ 2
// đến 49). Lấy một bề rộng chung cho cả hai thì hoặc là chim chết oan khi men
// theo thân ống, hoặc là chui lọt qua góc mũ ống — mà góc mũ ống chính là chỗ
// người chơi đi qua. Nên va chạm tính bằng HAI chữ nhật cho mỗi đầu ống.
var FBH_CAP_H    = 25;
var FBH_CAP_HW   = 26;    // nửa bề ngang mũ ống
var FBH_BODY_HW  = 24;    // nửa bề ngang thân ống

// Khe dọc và tốc độ, hai màn (xem FBH_ACT2_AT).
var FBH_GAP      = 100;
var FBH_GAP2     = 86;
var FBH_SPEED    = 122;   // đơn vị ảnh / giây
var FBH_SPEED2   = 146;
var FBH_SPACING  = 172;   // khoảng cách ngang giữa hai cặp ống

// Mép DƯỚI của khe được bốc trong [min, max].
//
// Hai đầu không phải chọn cho đẹp mà là RÀNG BUỘC HÌNH HỌC của ảnh ống dài 320:
//   ống dưới phải chạm đất  ->  gapBot - 320 <= 0     ->  gapBot <= 320
//   ống trên phải chạm trần ->  gapBot + gap + 320 >= 512
//                           ->  gapBot >= 192 - gap   (luôn thoả với min 160)
// Lấy hụt hai đầu một chút để khe không bao giờ dính sát đất hay sát trần.
var FBH_GAP_MIN  = 160;
var FBH_GAP_MAX  = 300;

// ── Hai màn của một ván ──────────────────────────────────────────────
// Tới mốc điểm này thì: trời đổi (ngày <-> đêm), ống đổi màu (xanh -> đỏ), khe
// hẹp lại và ống chạy nhanh hơn. Bốn thay đổi cùng một lúc là cố ý — chúng phải
// đọc ra như MỘT sự kiện ("màn hai bắt đầu"), chứ rải ra bốn mốc thì mỗi mốc
// riêng lẻ đều nhỏ tới mức không ai nhận ra.
var FBH_ACT2_AT  = 10;
var FBH_FADE_T   = 0.9;   // giây chuyển cảnh trời

// ── Bố cục màn GET READY (đơn vị ảnh) ────────────────────────────────
// message.png cao đúng 267, chiếm dải 232..499. Viết ra thành HAI MỐC chứ không
// phải một toạ độ tâm: khi có banner neo trên, tấm ảnh phải CO LẠI từ mép trên
// xuống (mép dưới đứng yên) chứ không được tụt xuống nguyên khối — tụt là con
// chim thật chui vào giữa tấm ảnh, đứng cạnh con chim vẽ sẵn trong đó.
// Xem _layoutTopHud trong GameLayer.
var FBH_MSG_TOP  = 499;
var FBH_MSG_BOT  = 232;
var FBH_MSG_H    = FBH_MSG_TOP - FBH_MSG_BOT;   // = 267, đúng chiều cao ảnh

// Ba thứ dưới đây phải nằm gọn giữa mép dưới tấm ảnh (232) và mặt đất (112).
var FBH_READY_Y  = 205;   // chim bồng bềnh tại chỗ
var FBH_PICK_Y   = 155;   // hàng ba con chim để chọn màu
// Dòng "TAP A BIRD TO CHANGE COLOR". 122 chứ không 128 như bản đầu: chữ đã tăng
// từ cỡ 13 lên FBH_HINT_SZ nên nó phải lùi xuống mới giữ được khe với hàng chim
// ở trên. Hộp chữ cỡ 20 cao ~24 điểm thiết kế = 14 đơn vị ảnh, nên dòng này
// chiếm dải 115..129: còn 7 đơn vị hở tới hàng chim (136) và vẫn đứng trên mặt
// đất (112), kể cả khi tính thêm nét viền dày ~2 đơn vị.
var FBH_HINT_Y   = 122;
var FBH_HINT_SZ  = 20;

// Bảng điểm lúc đang chơi. Toạ độ GỐC — có banner thì _layoutTopHud đẩy xuống.
var FBH_SCORE_Y  = 440;

// ── Nút BACK vs. tấm message.png ─────────────────────────────────────
//
// Nút BACK do Popups.js dựng, nằm ở góc TRÊN-TRÁI: x 8, y = H - backH - 8 (đơn vị
// THIẾT KẾ). Mà message.png cũng bắt đầu từ mép trên xuống và rộng 184 đơn vị ảnh
// đặt giữa màn, tức trải từ 52 tới 236 — chồng đúng vào góc nút BACK, và chỗ chồng
// rơi trúng chữ "FlappyBird" nằm ở dải trên cùng tấm ảnh.
//
// Cách gỡ: GHÌM MÉP DƯỚI tấm ảnh ở 232 rồi co nó lại cho tới khi mép trên chui
// xuống dưới nút BACK. Ba cách kia đều tệ hơn:
//   • hạ cả tấm ảnh xuống — dưới nó chỉ còn ~8 đơn vị hở trước khi đè lên con chim
//     bồng bềnh ở 205, không đủ;
//   • đẩy tấm ảnh sang phải cho hết chồng — phải dịch 30 đơn vị, lệch tâm thấy rõ;
//   • thu nhỏ ô chạm nút BACK — ô 132x48 là cỡ tối thiểu bấm trúng bằng ngón cái.
//
// Hệ số co ra khoảng 0.90 (chỉ nhỏ đi ~10%) và là một hằng số trên MỌI máy: S luôn
// bằng 500/288 vì khung chạy FIXED_WIDTH, chỉ có offY thay đổi theo màn dài ngắn.
var FBH_BACK_PAD     = 8;   // phải khớp với lề của _addBackButton trong Popups.js
var FBH_MSG_BACK_GAP = 7;   // khe hở giữa mép trên ảnh và mép dưới nút, đơn vị ảnh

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
var FBH_COUNT_Y    = 372;   // trên đầu chim hồi sinh (300), dưới bảng điểm (440)

// Vàng chứ không trắng: chữ số của bộ art gốc trắng y hệt số điểm đang hiện ngay
// phía trên (FBH_COUNT_Y 372 vs bảng điểm 440), hai cái chồng lên nhau trong mắt
// người chơi. Cùng tông với chữ GO! bên dưới cho cả pha đếm ngược thành một khối.
var FBH_COUNT_COL  = cc.color(255, 220, 60);

// Dòng chữ giải thích đặt ngay trên con số. 404 là khe hẹp giữa hai thứ đã có:
// con số đếm phình to nhất (scale 1.35, cao 36 gốc) chạm tới 396, còn bảng điểm
// ở 440 thò xuống tới 422. Cỡ chữ tính bằng pixel màn hình như mọi fbhLabel
// khác, 22 vừa đủ đọc mà chưa đụng hai mép ấy.
var FBH_COUNT_CAP_Y    = 404;
var FBH_COUNT_CAP_SIZE = 22;

// ── Bảng chim ────────────────────────────────────────────────────────
// Ba màu của bộ art gốc. id trùng tiền tố tên file để FBHAssets tra thẳng ra
// khung hình, khỏi cần một bảng đổi tên thứ hai.
var FBH_BIRDS = [
    { id: 'yellow', name: 'YELLOW' },
    { id: 'blue',   name: 'BLUE'   },
    { id: 'red',    name: 'RED'    }
];

// ── localStorage ─────────────────────────────────────────────────────
// Khoá RIÊNG, khác hẳn 'fb_best' của game Pixel Bird (game cũ, src/jsGames/
// FlappyBird). Hai game là hai bảng điểm; dùng chung khoá là điểm của game này
// đè lên kỷ lục nhiều năm của game kia.
var FBH_KEY = 'fbh_profile';

// ── Bảng hình cho Popups.js ──────────────────────────────────────────
//
// Popups.js dựng nút "< BACK" và hai popup dùng chung cho MỌI game casual, nên
// nó chỉ nhận số đo qua layer._popupTheme (tra từng khoá một, khoá nào không đặt
// thì rơi về mặc định). Đặt thẳng vào Popups.js là phóng to popup của cả Galaxy
// Wing, Brick Quest, Block Blast, Stack, Lines7.
//
// Màu thì KHÔNG đặt gì: bộ navy/neon mặc định vẫn đọc được trên nền trời của game
// này, và popup là chỗ người chơi vừa thua — đổi màu cho hợp game là việc trang
// trí, không đáng đánh đổi lấy rủi ro chữ chìm vào nền.
//
// Vì sao nút back của RIÊNG game này bỏ mảng nền: trời trong bộ art gốc là một
// mảng MỘT MÀU phẳng lì, chữ trắng viền tối đặt lên đó đọc rõ hơn hẳn so với khi
// bị nhốt trong một hộp xanh sẫm của app — cái hộp ấy là vật thể lạ duy nhất trên
// một màn hình toàn pixel art. Bỏ nền nhưng GIỮ ô chạm 132x48 (rộng hơn chữ):
// chữ nhỏ mà ô chạm co theo chữ là bấm mười lần trượt ba.
var FBH_POPUP_THEME = {
    backBg:       [0, 0, 0, 0],   // alpha 0 = Popups.js bỏ hẳn lệnh vẽ nền
    backEdgeW:    0,              // và bỏ luôn viền hộp
    backOutline:  [58, 46, 46, 255],   // đúng màu viền chữ của fbhLabel
    backOutlineW: 4,
    backSz:       26,
    backW:        132,
    backH:        48

    // Không còn khoá rev* ở đây nữa: cỡ popup CONTINUE? đã được nâng ngay trong
    // bảng mặc định của Popups.js, nên game này giữ override là tự chọn một bộ số
    // NHỎ HƠN cả mặc định — và mọi lần chỉnh cỡ về sau lại phải sửa hai chỗ.
};

// ════════════════════════════════════════════════════════════════════
// QUY ĐỔI ĐƠN VỊ ẢNH -> ĐƠN VỊ THIẾT KẾ
// ════════════════════════════════════════════════════════════════════

/**
 * Một thể duy nhất, dựng lại đầu mỗi lần vào lớp chơi (khung có thể vừa quay).
 *
 *   S     hệ số phóng, = W / 288
 *   offY  số đơn vị ẢNH thừa ra, dồn hết xuống dưới dải đất
 *   aw/ah bề ngang / chiều cao màn tính bằng đơn vị ảnh
 */
var FBH = {
    S: 1, offY: 0, aw: FBH_ART_W, ah: FBH_ART_H, W: 0, H: 0,

    measure: function () {
        var ws = cc.director.getWinSize();
        this.W = ws.width;
        this.H = ws.height;
        this.S = this.W / FBH_ART_W;
        this.ah = this.H / this.S;
        this.aw = FBH_ART_W;
        this.offY = Math.max(0, this.ah - FBH_ART_H);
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
 * `k` mặc định 1 = giữ đúng cỡ pixel gốc sau khi nhân S.
 */
function fbhPlace(sp, ax, ay, k) {
    sp.setScale(FBH.S * (k === undefined ? 1 : k));
    sp.setPosition(FBH.x(ax), FBH.y(ay));
    return sp;
}

/** Nội suy tuyến tính. */
function fbhLerp(a, b, t) { return a + (b - a) * t; }

/** Kẹp v vào [lo, hi]. */
function fbhClamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

/**
 * Chim (bầu dục) có chạm hình chữ nhật không.
 *
 * Không dùng hình tròn: chim rộng 34 cao 24, lấy bán kính chung thì hoặc là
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
