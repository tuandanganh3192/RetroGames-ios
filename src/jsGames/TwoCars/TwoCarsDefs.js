/**
 * TwoCars — TwoCarsDefs.js — hằng số, bảng màu, và mấy hàm vẽ hình dùng chung.
 *
 * Vì sao game này không có file Assets như Galaxy Wing: bản gốc viết bằng Flutter,
 * toàn bộ đồ hoạ vẽ trong CustomPaint và nằm trong mã máy của libapp.so — trong APK
 * không có lấy một sprite nào ngoài icon launcher. Nên ở đây mọi thứ vẽ bằng
 * cc.DrawNode. Bảng màu dưới đây lấy từ icon launcher của bản gốc.
 *
 * Hệ toạ độ: y HƯỚNG LÊN, đúng hệ gốc của cocos. Vật thể sinh ở trên cao rồi tụt
 * dần về 0, nên "gần người chơi" nghĩa là y NHỎ.
 */

// ── Font riêng ──────────────────────────────────────────────────────
// Bản gốc là app Flutter, không nhúng font chữ riêng (chỉ Roboto mặc định), nên
// không có "font gốc" để lấy. Dùng Poppins (geometric, sạch, giấy phép OFL) cho
// hợp cái tối giản của Two Cars, thay font 8-bit chung của app. File đi kèm bundle
// (res/TwoCars), chỉ đổi trong game này.
//   TC_FONT_TITLE  Poppins Bold      — điểm lớn, tiêu đề
//   TC_FONT        Poppins SemiBold  — nút, nhãn phụ
var TC_FONT_TITLE = 'res/TwoCars/tc_font_title.ttf';
var TC_FONT       = 'res/TwoCars/tc_font.ttf';

// ── Bảng màu ────────────────────────────────────────────────────────
// Lấy trực tiếp từ ảnh chụp bản gốc. Mặt đường là MỘT màu chàm phẳng, không có
// dải sáng dải tối gì cả — bản trước tự nghĩ ra mấy tầng nền đó và nhìn ra game
// khác hẳn.
var TC_ROAD      = cc.color(59, 63, 158);    // mặt đường, phẳng, tràn hết bề ngang
var TC_LANE_LINE = cc.color(150, 156, 228);  // vạch chia làn
var TC_BODY      = cc.color(24, 33, 76);     // ruột xe, nhìn từ trên xuống
var TC_RED       = cc.color(228, 60, 92);    // xe trái
var TC_TEAL      = cc.color(56, 176, 192);   // xe phải
var TC_WHITE     = cc.color(255, 255, 255);
// Hình đồng hồ cát nằm giữa ruột xe. Xám ngả xanh, không phải trắng tinh: trắng
// tinh thì nó chọi với vành trắng bao ngoài và thân xe mất chiều sâu.
var TC_GLASS     = cc.color(206, 214, 232);

// ── Hình học sân ────────────────────────────────────────────────────
// Bốn làn chia đều HẾT bề ngang màn, không chừa lề, không chừa khe giữa. Bề ngang
// một làn tính lúc chạy (_laneW = W/4) chứ không ghim số ở đây: bề ngang ghim cứng
// 500 (FIXED_WIDTH) nhưng chiều cao đọc lúc chạy, và đừng ai viết số 800 vào game
// này — máy 20:9 cho ra ~1111.

// Xe đứng ở đâu tính theo chiều cao màn. Thấp quá thì không kịp nhìn, cao quá thì
// hết chỗ cho HUD.
var TC_CAR_Y_FRAC = 0.17;

var TC_CAR_W     = 46;
var TC_CAR_H     = 74;

// Nửa chiều cao vùng va chạm. Vật thể đi qua dải [carY-h, carY+h] là tính chạm.
var TC_HIT_H     = 40;

var TC_OBJ_R     = 25;   // bán kính vòng tròn phải ăn
var TC_OBJ_SQ    = 44;   // cạnh ô vuông phải né

// ── Nửa bề NGANG vùng va chạm ───────────────────────────────────────
//
// Trước đây không có hai số này: chạm hay không được quyết bằng `o.lane === s.lane`,
// tức so SỐ HIỆU LÀN. Mà số hiệu làn lật ngay khoảnh khắc ngón tay chạm màn, còn
// cái xe thì còn trượt TC_SWITCH_T giây nữa mới sang tới nơi. Hậu quả đúng như anh
// báo 31/08: vừa chạm để né là ô vuông bên kia đã nổ, xe còn chưa rời làn cũ. Kéo
// dài cú trượt từ 0,11 lên 0,18 giây làm khe hở đó rộng gấp rưỡi.
//
// Giờ so bằng KHOẢNG CÁCH X THẬT giữa tâm xe và tâm vật thể. Hai làn cùng bên cách
// nhau W/4 (125 điểm ở khung dọc 500), nên cả hai ngưỡng dưới đây đều còn cách xa
// nửa làn — không có chuyện một vật thể tính là chạm cả hai làn.
//
// Ô vuông (chạm là CHẾT) tha thêm 8 điểm: chết vì lướt qua đúng cái góc là loại
// thua người chơi không bao giờ chấp nhận. Vòng tròn (chạm là ĂN) thì nới rộng
// thêm 6: bỏ lỡ một vòng tròn cũng là thua, nên chỗ nào nghi ngờ thì cho ăn.
var TC_HIT_DX_S  = TC_OBJ_SQ / 2 + TC_CAR_W / 2 - 8;   // 37
var TC_HIT_DX_C  = TC_OBJ_R    + TC_CAR_W / 2 + 6;     // 54

// ── Nhịp độ ─────────────────────────────────────────────────────────
//
// Bậc tăng CŨ là 7,5 px/giây mỗi 8 vòng tròn, tức +2,5% sau cả một quãng dài — có
// tăng, nhưng dưới ngưỡng cảm nhận, và phải ăn 448 vòng tròn mới chạm trần 720.
// Không ai chơi tới đó. Anh hỏi 31/08 "tốc độ đã tăng dần chưa" chính là vì nhìn
// mãi không thấy game nhanh lên. Bậc mới: 16 px/giây mỗi 6 vòng, chạm trần ở
// khoảng 158 vòng — vẫn xa, nhưng mỗi lần hiện chữ SPEED UP là thấy khác thật.
var TC_SPEED_0     = 300;   // px/giây lúc mới vào
var TC_SPEED_MAX   = 720;
var TC_LEVEL_EVERY = 6;     // ăn bấy nhiêu vòng tròn thì lên một cấp

// ── #361: GIỮ NHỊP MỞ MÀN LÂU HƠN ───────────────────────────────────────────
//
// Bậc CŨ là một đường THẲNG: v = 300 + 16 · cấp, chạm trần 720 ở cấp 27 (162 điểm). Cái
// sai của nó nằm ở ĐẦU chứ không phải ở cuối: cú tăng tốc ĐẦU TIÊN rơi vào đúng điểm
// thứ 6 — người chơi còn chưa quen việc lái hai xe một lúc thì game đã nhanh lên, và ba
// mươi giây đầu đã đi qua bốn năm bậc. Anh báo: "tăng tốc quá nhanh, user chưa kịp làm
// quen đã chết".
//
// Bậc MỚI có hai phần:
//
//   1. QUÃNG GIỮ NHỊP — TC_SPEED_HOLD cấp đầu (4 cấp = 24 vòng tròn ≈ 20 giây đầu) KHÔNG
//      đổi gì hết. Không riêng tốc độ: quỹ thời gian đổi làn (TC_ROW_GAP_T) và tỉ lệ cặp
//      tròn+vuông cũng đứng yên — xem tcRamp(). Giữ mỗi tốc độ mà vẫn bóp hai thứ kia thì
//      game vẫn khó lên đều đều, chỉ là khó theo đường khác.
//
//   2. ĐƯỜNG CONG BẬC HAI — thoải ở đầu, dốc lên sau, và chạm trần 720 ở ĐÚNG cấp 27 như
//      đường cũ. Không đẩy trần đi xa hơn: người chơi giỏi vẫn phải gặp tốc độ tối đa ở
//      cùng chỗ, chỉ có quãng đầu là dễ thở hơn.
//
//        v(cấp) = 300 + 8·n + 0,446·n²      với n = max(0, cấp − 4)
//
//      Bước nhảy vì thế TO DẦN: cấp 4→5 chỉ +8 px/giây, cấp 26→27 tới +28. Đúng cái
//      "mỗi lần hiện chữ SPEED UP là thấy khác thật" mà bản trước cố đạt bằng bậc thẳng.
//
//      Đối chiếu cấp / điểm / tốc độ CŨ → MỚI:
//        cấp  1 (đ.  6)  316 → 300      cấp 16 (đ. 96)  556 → 460
//        cấp  4 (đ. 24)  364 → 300      cấp 20 (đ.120)  620 → 542
//        cấp  8 (đ. 48)  428 → 339      cấp 24 (đ.144)  684 → 638
//        cấp 12 (đ. 72)  492 → 392      cấp 27 (đ.162)  720 → 720
var TC_SPEED_HOLD  = 4;      // số cấp đầu giữ NGUYÊN nhịp mở màn
var TC_SPEED_STEP  = 8;      // hệ số bậc nhất của đường cong (cũ: bậc thẳng 16)
var TC_SPEED_ACC   = 0.446;  // hệ số bậc hai — chọn để v(cấp 27) = TC_SPEED_MAX

/**
 * Cấp DÙNG ĐỂ TÍNH ĐỘ KHÓ. TC_SPEED_HOLD cấp đầu không tính: đó là quãng làm quen.
 * Mọi thứ ăn theo độ khó (tốc độ, quỹ đổi làn, tỉ lệ cặp) đều phải đi qua hàm này, không
 * đọc thẳng this._level — bỏ sót một chỗ là quãng giữ nhịp thủng đúng chỗ đó.
 */
function tcRamp(level) {
    var n = level - TC_SPEED_HOLD;
    return n > 0 ? n : 0;
}

/** Tốc độ rơi ở một cấp, theo đường cong ở trên. */
function tcSpeedAt(level) {
    var n = tcRamp(level);
    if (n <= 0) return TC_SPEED_0;
    var v = TC_SPEED_0 + TC_SPEED_STEP * n + TC_SPEED_ACC * n * n;
    return v > TC_SPEED_MAX ? TC_SPEED_MAX : v;
}

// Khoảng cách tối thiểu giữa hai hàng cùng một bên, tính bằng giây bay. Đây là
// tham số CÂN BẰNG QUAN TRỌNG NHẤT: nó là quỹ thời gian để đổi làn. Hạ xuống dưới
// ~0.42 thì ở tốc độ cao game thành không thể chơi chứ không phải khó.
var TC_ROW_GAP_T   = 0.62;

// Vì sao riêng tăng tốc độ rơi KHÔNG làm game khó thêm mấy: khoảng cách sinh hàng
// được quy đổi theo tốc độ hiện tại (xem _trySpawn), nên hàng vẫn tới đều đặn
// TC_ROW_GAP_T giây một lần dù xe đi nhanh cỡ nào — số quyết định mỗi phút không
// đổi, chỉ có cảnh chạy vèo hơn. Muốn khó thật thì phải bóp chính quỹ thời gian đó.
//
// Sàn 0,46 chứ không phải 0,42: 0,42 là mốc "không chơi được" ghi ở trên, đâm thẳng
// vào sàn ấy là hết đường lùi. TC_SWITCH_T (0,18) vẫn chỉ ăn 39% quỹ ở mức sàn.
var TC_ROW_GAP_MIN  = 0.46;
var TC_ROW_GAP_STEP = 0.008;   // mỗi cấp bóp bớt bấy nhiêu giây

// Thời gian xe trượt sang làn bên cạnh.
//
// 0,18 chứ không phải 0,11 (anh yêu cầu 31/08: "cho ô tô di chuyển sang chậm hơn
// chút"). 0,11 giây là 6-7 khung hình — mắt không thấy cú trượt, chỉ thấy xe
// NHẢY sang làn bên, và vệt đuôi cũng không kịp hình thành.
//
// Trần an toàn là TC_ROW_GAP_T = 0,62 giây: đó là quỹ thời gian giữa hai hàng
// cùng bên, đổi làn lâu hơn quỹ đó là người chơi không thể né kịp dù bấm đúng.
// 0,18 mới ăn 29% quỹ, còn rộng. Đừng nâng quá 0,3.
var TC_SWITCH_T    = 0.18;

// Mở màn dịu: trong bấy nhiêu GIÂY đầu mỗi ván, các hàng thưa hẳn ra và KHÔNG có
// cặp tròn+vuông, để người chơi mới kịp làm quen với việc lái cả hai xe. Hết
// khoảng này thì trở lại nhịp bình thường. Two Cars phạt rất nặng (lọt một vòng
// tròn là thua ngay), nên một quãng vào bài tử tế là chuyện giữ chân, không phải
// làm game dễ đi.
var TC_WARMUP_T    = 2.4;

// Hồi sinh xong thì dọn mọi vật thể nằm dưới mốc carY + bấy nhiêu px. Phải lớn hơn
// hẳn TC_HIT_H: chỉ dọn đúng cái vừa giết mình thì người chơi sống lại được nửa giây
// rồi chết vào cái ngay sau nó, mà suất hồi sinh thì đã tiêu mất rồi.
var TC_REVIVE_CLEAR = 320;

// ── localStorage ────────────────────────────────────────────────────
var TC_BEST_KEY   = 'tc_best';
var TC_CAREER_KEY = 'tc_career';

// ════════════════════════════════════════════════════════════════════
// HÌNH VẼ DÙNG CHUNG
// ════════════════════════════════════════════════════════════════════

/**
 * Chữ nhật bo góc, vẽ đặc.
 *
 * cc.DrawNode không có sẵn hàm này. Dựng đa giác LỒI (bo góc bằng bốn cung phần
 * tư nên luôn lồi) rồi tô đặc bằng drawPoly.
 *
 * Dùng drawPoly chứ KHÔNG drawSolidPoly: bản dựng JSB (SpiderMonkey) của engine
 * này KHÔNG có drawSolidPoly — gọi nó ném TypeError mỗi frame, nuốt im trong bản
 * release, khiến xe và ô vuông (cả hai đi qua hàm này) vẽ ra vô hình trong khi
 * vòng tròn dùng drawDot vẫn hiện. Mọi game khác trong repo đều dùng drawPoly.
 * Chữ ký: drawPoly(points, fillColor, borderWidth, borderColor).
 */
function tcRoundRect(dn, cx, cy, w, h, r, color, bw, bc) {
    var hw = w / 2, hh = h / 2;
    r = Math.min(r, hw, hh);
    var pts = [];
    var corners = [
        [cx + hw - r, cy + hh - r, 0],            // trên-phải
        [cx - hw + r, cy + hh - r, Math.PI / 2],  // trên-trái
        [cx - hw + r, cy - hh + r, Math.PI],      // dưới-trái
        [cx + hw - r, cy - hh + r, Math.PI * 1.5] // dưới-phải
    ];
    for (var c = 0; c < 4; c++) {
        var ox = corners[c][0], oy = corners[c][1], a0 = corners[c][2];
        for (var s = 0; s <= 4; s++) {
            var a = a0 + (Math.PI / 2) * (s / 4);
            pts.push(cc.p(ox + Math.cos(a) * r, oy + Math.sin(a) * r));
        }
    }
    dn.drawPoly(pts, color, bw || 0, bc || cc.color(0, 0, 0, 0));
}

/**
 * Vẽ một chiếc xe — dựng lại theo ĐÚNG art trên icon/banner của bản gốc.
 *
 * Cả ba hình của game — xe, vòng tròn, ô vuông — đều theo cùng một công thức ba
 * lớp: viền mỏng màu đội, VÀNH TRẮNG DÀY, rồi ruột sẫm. Vành trắng mới là thứ làm
 * nên bộ mặt game; nó dày gấp đôi viền màu và đó là lý do ba hình đọc được ngay cả
 * khi nhỏ bằng đầu ngón tay trên nền chàm.
 *
 * Trong ruột sẫm là một hình ĐỒNG HỒ CÁT màu sáng — hai hình thang chụm eo ở giữa
 * thân. Đây là chi tiết có thật trên icon gốc (xem launcher_icon.png: hai khối ở
 * góc dưới phải đều có hình sáng thắt eo nằm giữa ruột navy), không phải bịa. Bản
 * trước thay nó bằng một dải ngang màu đội gọi là "mui xe"; dải đó làm thân xe bị
 * cắt đôi và trông y như ô vuông có sọc, tức là chính cái hình mà người chơi phải
 * NÉ — nhầm hai thứ đó là thua ngay.
 *
 * Hai hình thang vẽ RIÊNG chứ không ghép thành một đa giác: hình thắt eo là đa giác
 * LÕM, mà drawPoly chỉ tô đúng đa giác lồi.
 *
 * `tilt` là độ nghiêng khi đang đổi làn, [-1, 1]; dịch xe theo hướng đi làm cú đổi
 * làn đọc được bằng mắt ngoại vi trong lúc mắt chính đang nhìn bên kia.
 *
 * `alpha` (0-255, bỏ trống = đặc) có mặt để tcDrawTrail vẽ được ĐÚNG chiếc xe này
 * mờ đi làm vệt đuôi, thay vì vẽ một khối bo góc trơn. Phải nhân vào CẢ BỐN lớp;
 * để sót một lớp là lớp đó nổi đặc lên giữa cái bóng mờ và trông như lỗi vẽ.
 */
function tcDrawCar(dn, cx, cy, color, tilt, w, h, alpha) {
    w = w || TC_CAR_W;
    h = h || TC_CAR_H;
    var a = (alpha === undefined || alpha === null) ? 255 : Math.max(0, Math.min(255, Math.round(alpha)));
    if (a <= 0) return;
    var x = cx + (tilt || 0) * 3.5;
    // 0.36 chứ không phải 0.5: bo hết cỡ thì ra viên thuốc, mà viên thuốc thì
    // không ai đọc ra là xe.
    var r = w * 0.36;
    var k = w / TC_CAR_W;   // mọi bề dày co theo cỡ xe, để vẽ nhỏ ở sảnh vẫn đúng nét

    // ═══ VIỀN MÀU DÀY LÊN (anh yêu cầu 31/08) ═══
    //
    // Anh: "vẽ viền ô tô rõ màu xanh đỏ hơn". Bản trước viền màu chỉ dày 2,5 đơn
    // vị còn vành trắng dày 6 — tức phần nhìn thấy nhiều nhất của chiếc xe là màu
    // TRẮNG, mà trắng thì hai xe giống hệt nhau. Người chơi phải phân biệt xe
    // trái/phải bằng màu, nên cái vành dày nhất phải là vành MÀU.
    //
    // Đảo tỉ lệ: viền màu 6 đơn vị (5*k -> 12*k), vành trắng còn 3,5. Vành trắng
    // giữ lại chứ không bỏ vì nó là thứ tách chiếc xe khỏi nền chàm — bỏ hẳn thì
    // xe đỏ chìm vào mặt đường tím. Ruột sẫm co từ w-17k xuống w-19k, đủ chỗ cho
    // hình đồng hồ cát mà không đội vào vành.
    var cCol = cc.color(color.r, color.g, color.b, a);
    var cWht = cc.color(TC_WHITE.r, TC_WHITE.g, TC_WHITE.b, a);
    var cBdy = cc.color(TC_BODY.r,  TC_BODY.g,  TC_BODY.b,  a);
    var cGls = cc.color(TC_GLASS.r, TC_GLASS.g, TC_GLASS.b, a);

    tcRoundRect(dn, x, cy, w,          h,          r,             cCol);
    tcRoundRect(dn, x, cy, w - 12 * k, h - 12 * k, r -  6   * k,  cWht);
    tcRoundRect(dn, x, cy, w - 19 * k, h - 19 * k, r -  9.5 * k,  cBdy);

    var gw = (w - 19 * k) * 0.74;   // bề ngang chỗ rộng nhất của đồng hồ cát
    var gh = (h - 19 * k) * 0.62;   // chiều cao cả hình
    var ww = gw * 0.26;             // bề ngang chỗ thắt eo
    var hy = gh / 2;
    dn.drawPoly([cc.p(x - gw / 2, cy + hy), cc.p(x + gw / 2, cy + hy),
                 cc.p(x + ww / 2, cy),      cc.p(x - ww / 2, cy)],
                cGls, 0, cc.color(0, 0, 0, 0));
    dn.drawPoly([cc.p(x - ww / 2, cy),      cc.p(x + ww / 2, cy),
                 cc.p(x + gw / 2, cy - hy), cc.p(x - gw / 2, cy - hy)],
                cGls, 0, cc.color(0, 0, 0, 0));
}

/**
 * Đuôi mờ đằng sau xe khi ĐANG ĐỔI LÀN.
 *
 * Vẽ bản sao thân xe ở những vị trí x vừa đi qua, mờ dần về phía sau — đúng kiểu
 * vệt trên banner game. Xe đứng yên thì mọi vị trí cũ trùng vị trí hiện tại nên
 * không có vệt nào: đuôi chỉ xuất hiện đúng lúc có chuyển động, không phải một
 * quầng sáng dán cứng dưới xe.
 *
 * ═══ VỆT LÀ CHÍNH CHIẾC XE, MỜ ĐI (anh yêu cầu 31/08) ═══
 *
 * Anh: "vệt là hình chính ô tô đó nhưng mờ hơn". Bản trước vẽ MỘT khối bo góc màu
 * trơn — không vành trắng, không ruột sẫm, không đồng hồ cát — nên cái vệt trông
 * như một mảng màu bôi ra chứ không ra bóng của chiếc xe. Giờ gọi thẳng tcDrawCar
 * với alpha thấp, tức vệt có đủ bốn lớp y hệt xe thật.
 *
 * Đắt hơn: mỗi bóng là 5 lần drawPoly thay vì 1, sáu bóng thành 30. Vẫn rẻ so với
 * hàng chục vật thể đang rơi, và cả cụm này chỉ tồn tại đúng lúc đang đổi làn.
 *
 * Alpha trần 96: cao hơn nữa thì bóng gần nhất gần đặc bằng xe thật, và trong nửa
 * giây người chơi thấy HAI chiếc xe cùng màu — ở game mà thua vì nhìn nhầm làn thì
 * đó là lỗi chết người.
 */
function tcDrawTrail(dn, trail, x, cy, color) {
    var n = trail.length;
    for (var t = n - 1; t >= 1; t--) {
        var gx = trail[t];
        var d  = Math.abs(gx - x);
        if (d < 0.8) continue;                  // đứng yên: không có gì để kéo vệt
        var f  = (1 - t / n) * Math.min(1, d / 30);
        var s  = 1 - t * 0.045;
        tcDrawCar(dn, gx, cy, color, 0, TC_CAR_W * s, TC_CAR_H * s, 96 * f);
    }
}

/** Vòng tròn phải ăn: viền màu, vành trắng, ruột đặc màu. */
function tcDrawRing(dn, cx, cy, r, color, alpha) {
    var a = (alpha === undefined) ? 255 : alpha;
    var c = cc.color(color.r, color.g, color.b, a);
    var w = cc.color(255, 255, 255, a);
    dn.drawDot(cc.p(cx, cy), r,        c);
    dn.drawDot(cc.p(cx, cy), r * 0.84, w);
    dn.drawDot(cc.p(cx, cy), r * 0.47, c);
}

/**
 * Ô vuông phải né. Cùng ba lớp như vòng tròn, chỉ khác dáng.
 *
 * Cố tình để hai thứ giống nhau về chất liệu và chỉ khác hình: người chơi phân biệt
 * "ăn" với "né" bằng TRÒN hay VUÔNG, không phải bằng màu — vì màu đã dành để chỉ
 * vật này thuộc xe nào.
 */
function tcDrawBlock(dn, cx, cy, s, color, alpha) {
    var a = (alpha === undefined) ? 255 : alpha;
    var c = cc.color(color.r, color.g, color.b, a);
    var w = cc.color(255, 255, 255, a);
    tcRoundRect(dn, cx, cy, s,        s,        s * 0.28, c);
    tcRoundRect(dn, cx, cy, s * 0.84, s * 0.84, s * 0.23, w);
    tcRoundRect(dn, cx, cy, s * 0.46, s * 0.46, s * 0.13, c);
}

/** Trộn hai màu, t=0 ra a, t=1 ra b. */
function tcMix(a, b, t) {
    return cc.color(
        Math.round(a.r + (b.r - a.r) * t),
        Math.round(a.g + (b.g - a.g) * t),
        Math.round(a.b + (b.b - a.b) * t)
    );
}

/** Ease-out bậc ba — dùng cho cú trượt đổi làn. */
function tcEaseOut(t) {
    var m = 1 - t;
    return 1 - m * m * m;
}
