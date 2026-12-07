// ---------------------------------------------------------------------------
// Per-game icon painters for GuiCasualGames.
// Each function draws into a cc.DrawNode centered at origin (0,0).
//   Sx, Sy = half-width / half-height of the icon (background covers ±Sx, ±Sy).
//   S      = min(Sx, Sy) — square content box, keeps the pixel art in proportion.
//
// Bất cứ mảng nào chạy hết bề ngang icon (nền, dải đất, viền) đều phải vẽ bằng
// _fillBand chứ không phải drawSolidRect — xem chú thích của _CORNER.
// ---------------------------------------------------------------------------

// Biên góc trái-trên của ẢNH BÌA, đo thẳng từ kênh alpha của default_icon.png rồi
// chuẩn hoá theo nửa kích thước ảnh nên dùng được cho mọi cỡ:
//   u = khoảng cách vào từ MÉP TRÁI  / nửa bề ngang  (145 px)
//   v = khoảng cách vào từ MÉP TRÊN  / nửa chiều cao (108.5 px)
// Điểm đầu nằm trên mép trên, điểm cuối nằm trên mép trái. Sai số của đường gấp
// khúc này so với biên alpha đo được là 0.5 px. Cả 287 ảnh bìa game thật cũng
// đúng khuôn này, nên bám theo nó là icon AI có dáng góc y hệt ô game thật.
//
// Bản trước bo góc bằng một CUNG TRÒN bán kính 53. Cung tròn sai ở chỗ: ảnh bìa
// bắt đầu cong từ 51.6 px tính từ góc theo phương NGANG nhưng chỉ 40 px theo
// phương DỌC — nó là hình bo của một ô vuông bị kéo dẹt, không phải cung tròn.
// Hệ quả đo được trên máy: viền trắng dày 5.5 px ở cạnh thẳng nhưng chỉ còn
// 2.5 px ở góc trên và 0.5 px ở góc dưới. Đó chính là chỗ "viền to nhỏ không đều".
var _CORNER = [
    [0.3557, 0.0000],
    [0.3282, 0.0054],
    [0.3018, 0.0147],
    [0.2751, 0.0240],
    [0.2484, 0.0343],
    [0.2229, 0.0488],
    [0.1962, 0.0614],
    [0.1724, 0.0820],
    [0.1488, 0.1028],
    [0.1248, 0.1228],
    [0.1029, 0.1474],
    [0.0824, 0.1746],
    [0.0620, 0.2019],
    [0.0454, 0.2328],
    [0.0290, 0.2638],
    [0.0169, 0.2979],
    [0.0050, 0.3318],
    [0.0000, 0.3687]
];
var _CORNER_V = _CORNER[_CORNER.length - 1][1]; // vùng bo góc cao bằng chừng này nửa-chiều-cao

// Nửa bề ngang của hình tại độ cao y (gốc toạ độ ở TÂM icon).
function _halfWidthAt(Sx, Sy, y) {
    var v = (Sy - Math.abs(y)) / Sy;   // vào từ mép trên/dưới gần nhất
    if (v >= _CORNER_V) return Sx;     // đã ra khỏi vùng bo góc, cạnh thẳng
    if (v <= 0) return Sx * (1 - _CORNER[0][0]);
    for (var i = 1; i < _CORNER.length; i++) {
        if (v <= _CORNER[i][1]) {
            var a = _CORNER[i - 1], b = _CORNER[i];
            var t = (v - a[1]) / (b[1] - a[1]);
            return Sx * (1 - (a[0] + (b[0] - a[0]) * t));
        }
    }
    return Sx;
}

// Nửa chiều cao của hình tại hoành độ x — bản đối xứng của _halfWidthAt, dùng cho
// các mảng chạy hết chiều cao (đường kẻ ô của Tetris).
function _halfHeightAt(Sx, Sy, x) {
    var u = (Sx - Math.abs(x)) / Sx;
    if (u >= _CORNER[0][0]) return Sy;
    if (u <= 0) return Sy * (1 - _CORNER_V);
    for (var i = 1; i < _CORNER.length; i++) {
        if (u >= _CORNER[i][0]) {
            var a = _CORNER[i - 1], b = _CORNER[i];
            var t = (u - a[0]) / (b[0] - a[0]);
            return Sy * (1 - (a[1] + (b[1] - a[1]) * t));
        }
    }
    return Sy;
}

// Tô kín phần hình nằm giữa hai độ cao y0..y1, bám theo biên bo góc.
//
// drawSolidRect không dùng được cho các mảng chạm mép trên/mép dưới: bốn góc vuông
// của nó đâm ra ngoài biên bo tròn, che mất viền trắng. Dải đất của Super Mario
// đâm ra 4.8 px, ăn gần hết viền 6 px ở hai góc dưới.
function _fillBand(dn, Sx, Sy, y0, y1, color) {
    if (y1 < y0) { var swap = y0; y0 = y1; y1 = swap; }
    y0 = Math.max(y0, -Sy);
    y1 = Math.min(y1, Sy);
    if (y1 <= y0) return;

    // Lấy mẫu dày ở hai vùng bo góc (biên cong), thưa ở giữa (biên thẳng).
    var ys = [y0], i, yy;
    for (i = 0; i < _CORNER.length; i++) {
        yy = -Sy + _CORNER[i][1] * Sy;
        if (yy > y0 && yy < y1) ys.push(yy);
    }
    for (i = _CORNER.length - 1; i >= 0; i--) {
        yy = Sy - _CORNER[i][1] * Sy;
        if (yy > y0 && yy < y1) ys.push(yy);
    }
    ys.push(y1);

    // Đi lên theo mép phải rồi vòng xuống theo mép trái. Lát cắt ngang của một hình
    // lồi vẫn lồi, nên drawPoly quạt tam giác từ đỉnh đầu là đủ.
    var pts = [];
    for (i = 0; i < ys.length; i++) pts.push(cc.p( _halfWidthAt(Sx, Sy, ys[i]), ys[i]));
    for (i = ys.length - 1; i >= 0; i--) pts.push(cc.p(-_halfWidthAt(Sx, Sy, ys[i]), ys[i]));
    dn.drawPoly(pts, color, 0, color);
}

function _drawRoundedBg(dn, Sx, Sy, color) {
    _fillBand(dn, Sx, Sy, -Sy, Sy, color);
}

// Chữ nhật bo góc, vẽ đặc — dùng cho thân xe và viên gạch.
//
// Không gọi tcRoundRect của TwoCarsDefs.js dù hình y hệt: file icon nằm trong tầng
// giao diện và được nạp trước mọi file game, nên lúc nó chạy thì TwoCarsDefs có thể
// chưa tồn tại. Một hàm mười dòng chép lại rẻ hơn một phụ thuộc ngược tầng.
//
// Đi vòng bốn cung phần tư nên đa giác luôn LỒI, đúng điều kiện drawPoly cần.
function _iconRoundRect(dn, cx, cy, w, h, r, color) {
    var hw = w / 2, hh = h / 2;
    r = Math.min(r, hw, hh);
    var pts = [];
    var corners = [
        [cx + hw - r, cy + hh - r, 0],
        [cx - hw + r, cy + hh - r, Math.PI / 2],
        [cx - hw + r, cy - hh + r, Math.PI],
        [cx + hw - r, cy - hh + r, Math.PI * 1.5]
    ];
    for (var c = 0; c < 4; c++) {
        var ox = corners[c][0], oy = corners[c][1], a0 = corners[c][2];
        for (var s = 0; s <= 4; s++) {
            var a = a0 + (Math.PI / 2) * (s / 4);
            pts.push(cc.p(ox + Math.cos(a) * r, oy + Math.sin(a) * r));
        }
    }
    dn.drawPoly(pts, color, 0, color);
}

// Chữ số 3x5 ô, vẽ bằng những hình chữ nhật nhỏ.
//
// DrawNode không vẽ được chữ, mà 2048 thì KHÔNG NHẬN RA ĐƯỢC nếu thiếu số: bỏ số
// đi thì ô icon chỉ còn chín mảng màu kem-cam, trùng với cả tá game xếp ô khác.
// Thêm một cc.LabelTTF thì phải đổi cả chữ ký painter và cả chỗ gọi bên GUIs.js,
// nên bảng 3x5 này rẻ hơn nhiều — và ở cỡ ô 55 px nó đọc rõ.
var _DIGITS = [
    ['111', '101', '101', '101', '111'],   // 0
    ['010', '110', '010', '010', '111'],   // 1
    ['111', '001', '111', '100', '111'],   // 2
    ['111', '001', '111', '001', '111'],   // 3
    ['101', '101', '111', '001', '001'],   // 4
    ['111', '100', '111', '001', '111'],   // 5
    ['111', '100', '111', '101', '111'],   // 6
    ['111', '001', '001', '001', '001'],   // 7
    ['111', '101', '111', '101', '111'],   // 8
    ['111', '101', '111', '001', '111']    // 9
];

// Viết `text` (chỉ chữ số) căn giữa tại (cx, cy), mỗi ô của bảng là u px.
// Trả về bề ngang đã dùng để chỗ gọi tự chọn lại u nếu thấy chật.
function _iconNumber(dn, cx, cy, text, u, color) {
    var dw = 3 * u, gap = u;
    var total = text.length * dw + (text.length - 1) * gap;
    var x0 = cx - total / 2, y0 = cy - (5 * u) / 2;
    for (var i = 0; i < text.length; i++) {
        var g = _DIGITS[text.charCodeAt(i) - 48];
        var gx = x0 + i * (dw + gap);
        for (var r = 0; r < 5; r++) {
            // hàng 0 của bảng là hàng TRÊN, còn trục y hướng lên -> lật lại
            var yy = y0 + (4 - r) * u;
            for (var c = 0; c < 3; c++) {
                if (g[r][c] !== '1') continue;
                dn.drawSolidRect(cc.p(gx + c * u, yy), cc.p(gx + (c + 1) * u, yy + u), color);
            }
        }
    }
    return total;
}

// QUẢ MÌN vẽ vừa trong một ô cạnh `cw`, tâm tại (cx, cy).
//
// Gai là TAM GIÁC thon chứ không phải que bề dày đều: que thì đọc ra thành bánh răng,
// còn gai nhọn dần mới ra quả bom (cùng lý do đã ghi ở msDrawMine của
// MinesweeperDefs.js). Tam giác luôn LỒI nên drawPoly tô đúng — hình lõm thì nó trám
// thừa vào chỗ nách.
function _iconMine(dn, cx, cy, cw, col) {
    var r = cw * 0.20;
    for (var a = 0; a < 8; a++) {
        var ang = a * Math.PI / 4 + Math.PI / 8;
        var ca = Math.cos(ang), sa = Math.sin(ang);
        var px = -sa * r * 0.32, py = ca * r * 0.32;   // nửa bề rộng đáy gai
        dn.drawPoly([cc.p(cx + ca * r * 0.70 + px, cy + sa * r * 0.70 + py),
                     cc.p(cx + ca * r * 0.70 - px, cy + sa * r * 0.70 - py),
                     cc.p(cx + ca * r * 1.70,      cy + sa * r * 1.70)],
                    col, 0, col);
    }
    dn.drawSolidCircle(cc.p(cx, cy), r, 0, 16, col);
    // Chấm loé lệch lên trên-trái: hai đĩa lồng nhau là cách rẻ nhất tạo cảm giác
    // khối cầu, DrawNode không có gradient.
    dn.drawSolidCircle(cc.p(cx - r * 0.32, cy + r * 0.32), Math.max(1, r * 0.28), 0, 8,
                       cc.color(255, 255, 255, 200));
}

// LÁ CỜ cắm trong một ô cạnh `cw`, tâm ô tại (cx, cy).
//
// Ba mảnh LỒI rời nhau (cột, vải, đế) chứ không một hình: cả lá cờ gộp lại là đa giác
// lõm, drawPoly sẽ trám thừa vào nách giữa vải và cột.
function _iconFlag(dn, cx, cy, cw, colFlag, colPole) {
    var poleW = Math.max(2, Math.round(cw * 0.075));
    var poleX = cx - poleW / 2 + cw * 0.06;
    var poleB = cy - cw * 0.26, poleT = cy + cw * 0.30;
    dn.drawSolidRect(cc.p(poleX, poleB), cc.p(poleX + poleW, poleT), colPole);

    var fw = cw * 0.32, fh = cw * 0.30;
    dn.drawPoly([cc.p(poleX, poleT),
                 cc.p(poleX, poleT - fh * 1.45),
                 cc.p(poleX - fw, poleT - fh * 0.72)],
                colFlag, 0, colFlag);

    var baseW = cw * 0.44;
    dn.drawSolidRect(cc.p(cx - baseW / 2, poleB),
                     cc.p(cx + baseW / 2, poleB + Math.max(2, cw * 0.075)), colPole);
}

/**
 * Hàm vẽ icon cho từng game casual, tra theo TÊN SCENE.
 *
 * Trước đây đây là một mảng, và GUIs.paintCasualGameIcon tra bằng
 * CasualGameList.indexOf(game) — tức là hai mảng song song phải cùng thứ tự. Cách
 * đó chỉ đúng cho tới lần sắp xếp lại CasualGameList đầu tiên, mà lần đó đã xảy ra:
 * ba game cloud được đẩy lên đầu danh sách. Nếu vẫn tra bằng chỉ số thì Super Mario
 * sẽ đeo icon của Galaxy Wing và không ai nhận ra ngay vì cả hai đều vẽ được.
 *
 * Khoá là tên scene chứ không phải tên hiển thị: tên hiển thị đổi được bất cứ lúc
 * nào, còn tên scene là định danh lớp, đổi là app hỏng ngay nên không ai đổi lén.
 *
 * Ba game cloud (GalaxyWing, TwoCars, BrickQuest) giờ có ảnh bìa thật trong
 * res/icon_casual nên paintCasualGameIcon bỏ qua chúng trước khi tra tới đây. Giữ
 * hàm vẽ lại làm đường lùi: bìa nằm trong APK nên gần như không mất được, nhưng
 * nếu có thì ô vẫn ra hình game chứ không ra thư mục vàng trống.
 */
var _CasualGameIcons = {

    // Super Mario ────────────────────────────────────────────────────────
    SMGameScene: function (dn, S, Sx, Sy) {
        var g = 1; // 1-px gap between elements
        // Sky
        _drawRoundedBg(dn, Sx, Sy, cc.color(92, 148, 204));
        // Ground (green top layer)
        var groundTop = Math.round(-S * 0.45);
        _fillBand(dn, Sx, Sy, -Sy, groundTop, cc.color(80, 160, 40));
        // Dirt under ground
        _fillBand(dn, Sx, Sy, -Sy, Math.round(-S * 0.65), cc.color(130, 90, 52));
        // Cloud (three overlapping circles)
        var cY = Math.round(S * 0.45), cR = Math.round(S * 0.18);
        dn.drawSolidCircle(cc.p(-S * 0.15, cY),        cR,             0, 10, cc.color(255, 255, 255, 230));
        dn.drawSolidCircle(cc.p(S * 0.05,  cY + cR*0.4), Math.round(cR*1.25), 0, 10, cc.color(255, 255, 255, 230));
        dn.drawSolidCircle(cc.p(S * 0.25,  cY),        cR,             0, 10, cc.color(255, 255, 255, 230));
        // Mario (hat + face + body)
        var mX = Math.round(-S * 0.38), mY = groundTop + Math.round(S * 0.14);
        var mR = Math.round(S * 0.14);
        dn.drawSolidRect(cc.p(mX - mR, mY + mR * 0.5), cc.p(mX + mR, mY + mR * 1.8), cc.color(200, 50, 50));  // hat
        dn.drawSolidCircle(cc.p(mX, mY), mR, 0, 8, cc.color(255, 200, 145));                                    // face
        dn.drawSolidRect(cc.p(mX - mR, mY - mR * 2.0), cc.p(mX + mR, mY - mR * 0.2), cc.color(200, 50, 50));  // body
        // Yellow coin
        dn.drawSolidCircle(cc.p(Math.round(S * 0.3), Math.round(S * 0.1)), Math.round(S * 0.16), 0, 12, cc.color(255, 205, 0));
        // Question block
        var qX = Math.round(S * 0.3), qY = Math.round(S * 0.45), qR = Math.round(S * 0.18);
        dn.drawSolidRect(cc.p(qX - qR, qY - qR), cc.p(qX + qR, qY + qR), cc.color(200, 150, 30));
        dn.drawSolidRect(cc.p(qX - qR + 2, qY - qR + 2), cc.p(qX + qR - 2, qY + qR - 2), cc.color(255, 200, 40));
    },

    // Tetris ─────────────────────────────────────────────────────────────
    TetrisGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(12, 12, 28));
        // Subtle vertical grid lines
        var B  = Math.floor(S * 0.32);   // block size
        var g  = 1;
        // Kẻ tới đúng biên bo góc chứ không tới ±S: hai đường ngoài cùng nằm ở
        // |x| ≈ S, chạy thẳng tới ±S là thò đầu ra ngoài biên, in một vạch xám
        // lên viền trắng.
        for (var gx = -S; gx < S; gx += B) {
            var gh = _halfHeightAt(Sx, Sy, gx + 0.5);
            dn.drawSolidRect(cc.p(gx, -gh), cc.p(gx + 1, gh), cc.color(25, 25, 48));
        }
        // T-piece (cyan) – center-top
        var T = [[-1, 1], [0, 1], [1, 1], [0, 2]];
        for (var i = 0; i < 4; i++)
            dn.drawSolidRect(cc.p(T[i][0]*B + g, T[i][1]*B + g),
                             cc.p(T[i][0]*B + B - g, T[i][1]*B + B - g), cc.color(0, 220, 220));
        // L-piece (orange) – right side
        var lOX = Math.floor(S * 0.42);
        var L = [[0, -2], [0, -1], [0, 0], [1, 0]];
        for (var j = 0; j < 4; j++)
            dn.drawSolidRect(cc.p(L[j][0]*B + lOX + g, L[j][1]*B + g),
                             cc.p(L[j][0]*B + lOX + B - g, L[j][1]*B + B - g), cc.color(255, 140, 0));
        // S-piece (green) – left side
        var sOX = -Math.floor(S * 0.42);
        var Sp = [[-1, -2], [0, -2], [0, -1], [1, -1]];
        for (var k = 0; k < 4; k++)
            dn.drawSolidRect(cc.p(Sp[k][0]*B + sOX + g, Sp[k][1]*B + g),
                             cc.p(Sp[k][0]*B + sOX + B - g, Sp[k][1]*B + B - g), cc.color(0, 200, 80));
        // Stacked blocks at bottom (filled row hint)
        var stackC = [cc.color(200, 80, 200), cc.color(0, 200, 80), cc.color(255, 140, 0),
                      cc.color(0, 220, 220), cc.color(255, 240, 0)];
        // Hàng này nằm sát mép dưới nên hai ô ngoài cùng phải cắt theo biên bo góc.
        var stackHW = _halfWidthAt(Sx, Sy, -S + g);
        for (var m = 0; m < 5; m++) {
            var sx = (-2 + m) * B;
            dn.drawSolidRect(cc.p(Math.max(sx + g, -stackHW), -S + g),
                             cc.p(Math.min(sx + B - g, stackHW), -S + B - g), stackC[m]);
        }
    },

    // Match Three ─────────────────────────────────────────────────────────
    MatchThreeGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(20, 12, 38));
        var GEM_C = [
            cc.color(220, 50,  50),   cc.color(50, 100, 220),  cc.color(50, 180, 60),
            cc.color(230, 200, 30),   cc.color(160, 50,  200), cc.color(230, 120, 20)
        ];
        var R   = Math.round(S * 0.22);
        var GAP = Math.round(S * 0.55);
        // 3×3 grid of gems
        for (var row = 0; row < 3; row++) {
            for (var col = 0; col < 3; col++) {
                var gx = (col - 1) * GAP;
                var gy = (row - 1) * GAP;
                var c  = GEM_C[(row * 3 + col) % 6];
                dn.drawSolidCircle(cc.p(gx, gy), R, 0, 16, c);
                // Highlight shine
                dn.drawSolidCircle(cc.p(gx - Math.round(R * 0.35), gy + Math.round(R * 0.35)),
                                   Math.round(R * 0.3), 0, 8, cc.color(255, 255, 255, 110));
            }
        }
        // "Matched" glow on diagonal
        for (var d = 0; d < 3; d++) {
            var dx = (d - 1) * GAP, dy = (d - 1) * GAP;
            dn.drawSolidCircle(cc.p(dx, dy), R + 4, 0, 16, cc.color(255, 255, 255, 55));
        }
    },

    /**
     * Minesweeper ─────────────────────────────────────────────────────────
     *
     * Bìa là một MẨU BÀN CỜ ĐANG CHƠI DỞ 4x4, không phải "một lưới ô xám cộng vài món
     * đồ rải quanh" như bản trước. Bản trước có đủ ô, mìn, cờ, ô đỏ — nhưng ba thứ sau
     * đặt theo toạ độ riêng, lệch khỏi lưới, nên đọc ra thành mấy hình dán đè lên nhau
     * chứ không ra một ván dò mìn. Và nó thiếu hẳn thứ nhận diện mạnh nhất của game
     * này: CHỮ SỐ MÀU trên ô đã mở. Không có số thì lưới ô vuông xám trùng với cả tá
     * game xếp ô khác trong chính lưới menu.
     *
     * Bốn thứ phải thấy được, và cả bốn đều nằm ĐÚNG MỘT Ô của lưới:
     *   ô chưa mở (xanh xám, có dải sáng mép trên cho cảm giác nhô lên),
     *   chữ số 1/2/3 đúng bộ màu của bản gốc (1 xanh dương, 2 xanh lá, 3 đỏ),
     *   quả mìn nằm trên ô đỏ "vừa nổ",
     *   lá cờ đỏ cắm trên một ô chưa mở.
     *
     * Bố cục các ô đọc được như một thế cờ thật (vùng đã mở ăn dần từ trái sang, số
     * lớn dồn về phía quả mìn), chứ không phải rải ngẫu nhiên — người từng chơi dò mìn
     * nhận ra ngay, và đó chính là việc của một ô bìa.
     *
     * Màu lấy thẳng bộ MS_C của game (MinesweeperDefs.js) nhưng GÕ LẠI thành số: file
     * icon này nằm ở tầng giao diện, nạp trước mọi file game, nên lúc nó chạy thì
     * MinesweeperDefs có thể chưa tồn tại.
     */
    MinesweeperGameScene: function (dn, S, Sx, Sy) {
        var C_BG     = cc.color(201, 215, 234);   // MS_C.frame — khung quanh bàn
        var C_HID    = cc.color(150, 175, 209);   // MS_C.hidden
        var C_HID_A  = cc.color(138, 164, 201);   // MS_C.hiddenAlt — ô "đen" của caro
        var C_TOP    = cc.color(181, 201, 228);   // MS_C.hiddenTop — dải sáng mép trên
        var C_OPEN   = cc.color(249, 251, 255);   // MS_C.open
        var C_EDGE   = cc.color(225, 233, 244);   // MS_C.openEdge
        var C_BOOM   = cc.color(252, 165, 165);   // MS_C.mineHit
        var C_MINE   = cc.color(30, 41, 59);      // MS_C.mine
        var C_FLAG   = cc.color(239, 68, 68);     // MS_C.flag
        var C_POLE   = cc.color(51, 65, 85);      // MS_C.flagPole
        var C_NUM    = [null, cc.color(37, 99, 235), cc.color(21, 128, 61),
                        cc.color(220, 38, 38)];

        _drawRoundedBg(dn, Sx, Sy, C_BG);

        // Lưới 4x4 CĂN GIỮA icon.
        //
        // 0.46 chứ không 0.42 như bản trước: anh kêu bàn trong bìa bé quá. Chặn trên
        // là CHIỀU CAO — 4 ô ăn 1.84*S ≈ 200 trên 217 đơn vị, còn chừa ~8,7 mỗi đầu.
        // Bề ngang thừa mứa (200 trên 290) nên nó không phải là thứ giới hạn ở đây.
        // Đừng nới tiếp quá 0.47: hết chỗ thở ở mép trên/dưới thì bàn dính vào viền
        // bìa, mà ô bìa lại còn bị lớp bo góc của ô game trong danh sách cắt vào nữa.
        //
        // Cỡ chữ số (u) và lề ô (mg) đều suy ra từ CW nên tự lớn theo, không phải sửa.
        var CW = Math.round(S * 0.46);
        var x0 = -2 * CW, y0 = -2 * CW;
        var mg = Math.max(1, Math.round(CW * 0.06));
        var u  = Math.max(2, Math.round(CW * 0.10));   // ô của bảng chữ số 3x5

        // Bảng đọc từ TRÊN xuống, đúng như nhìn màn hình.
        //   '#' ô chưa mở   'F' ô chưa mở có cờ   'B' mìn trên ô vừa nổ
        //   '.' ô đã mở trống   '1'..'3' ô đã mở có số
        var MAP = ['11#F',
                   '12##',
                   '.2B#',
                   '.12#'];

        for (var r = 0; r < 4; r++) {
            for (var c = 0; c < 4; c++) {
                var ch = MAP[r].charAt(c);
                // Hàng 0 của bảng là hàng TRÊN, còn trục y hướng lên -> lật lại.
                var bx = x0 + c * CW, by = y0 + (3 - r) * CW;
                var ix = bx + mg, iy = by + mg;
                var iw = CW - mg * 2;
                var ccx = bx + CW / 2, ccy = by + CW / 2;

                if (ch === '#' || ch === 'F') {
                    // Ô chưa mở: nền caro rất mờ + dải sáng mép trên. Dải sáng là thứ
                    // duy nhất cho ô cảm giác NHÔ LÊN, tức là "bấm được" — đúng cái
                    // phân biệt nó với ô đã mở ở cỡ bìa bé tí này.
                    dn.drawSolidRect(cc.p(ix, iy), cc.p(ix + iw, iy + iw),
                                     ((r + c) % 2) ? C_HID_A : C_HID);
                    dn.drawSolidRect(cc.p(ix + 1, iy + iw * 0.62),
                                     cc.p(ix + iw - 1, iy + iw - 1), C_TOP);
                } else if (ch === 'B') {
                    dn.drawSolidRect(cc.p(ix, iy), cc.p(ix + iw, iy + iw), C_BOOM);
                } else {
                    // Ô đã mở: nền gần trắng + viền nhạt. Viền vẽ bằng cách tô cả ô
                    // màu viền rồi lót ruột sáng lên trên — rẻ hơn bốn dải mảnh, và
                    // không để hở góc.
                    dn.drawSolidRect(cc.p(ix, iy), cc.p(ix + iw, iy + iw), C_EDGE);
                    dn.drawSolidRect(cc.p(ix + 1, iy + 1),
                                     cc.p(ix + iw - 1, iy + iw - 1), C_OPEN);
                }

                if (ch >= '1' && ch <= '3') {
                    _iconNumber(dn, ccx, ccy, ch, u, C_NUM[ch.charCodeAt(0) - 48]);
                } else if (ch === 'B') {
                    _iconMine(dn, ccx, ccy, CW, C_MINE);
                } else if (ch === 'F') {
                    _iconFlag(dn, ccx, ccy, CW, C_FLAG, C_POLE);
                }
            }
        }
    },

    // Dino Egg Shooter (Dynomite) ─────────────────────────────────────────
    DynomiteGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(14, 19, 44));
        // Stars
        var stars = [[ 0.30, 0.70], [ 0.68, 0.52], [-0.58, 0.62],
                     [-0.80, 0.30], [ 0.52, 0.18], [-0.35, 0.45]];
        for (var si = 0; si < stars.length; si++)
            dn.drawSolidCircle(cc.p(stars[si][0]*S, stars[si][1]*S), 1.5, 0, 6, cc.color(255, 255, 255, 200));
        // Hex ball grid (2 rows at top)
        var BALL_C = [cc.color(220, 50, 50), cc.color(50, 100, 220), cc.color(50, 180, 60),
                      cc.color(230, 200, 30), cc.color(160, 50, 200)];
        var bR  = Math.round(S * 0.17);
        var bGp = Math.round(S * 0.43);
        for (var c = 0; c < 4; c++) {
            var bx = (c - 1.5) * bGp;
            dn.drawSolidCircle(cc.p(bx, S - bR - 2), bR, 0, 12, BALL_C[c % 5]);
        }
        for (var c2 = 0; c2 < 3; c2++) {
            var bx2 = (c2 - 1) * bGp + bGp * 0.5;
            var by2 = S - bR * 2 - Math.round(bGp * 0.72);
            dn.drawSolidCircle(cc.p(bx2, by2), bR, 0, 12, BALL_C[(c2 + 2) % 5]);
        }
        // Cannon base
        var canY = -S + Math.round(S * 0.28);
        dn.drawSolidCircle(cc.p(0, canY), Math.round(S * 0.20), 0, 16, cc.color(75, 95, 140));
        // Cannon barrel (pointing up)
        var barW = Math.round(S * 0.10), barH = Math.round(S * 0.45);
        dn.drawSolidRect(cc.p(-barW, canY), cc.p(barW, canY + barH), cc.color(100, 120, 170));
        // Ball loaded in cannon
        dn.drawSolidCircle(cc.p(0, canY + barH + bR), bR, 0, 12, BALL_C[0]);
    },

    // Contra ──────────────────────────────────────────────────────────────
    ContraGameScene: function (dn, S, Sx, Sy) {
        // Background: jungle green
        _drawRoundedBg(dn, Sx, Sy, cc.color(20, 60, 20));
        // Ground
        _fillBand(dn, Sx, Sy, -Sy, -S + Math.round(S * 0.3), cc.color(40, 100, 40));
        // Player soldier (green, left side)
        var pX = -Math.round(S * 0.4);
        var pY = -S + Math.round(S * 0.3);
        dn.drawSolidRect(cc.p(pX - 6,  pY),       cc.p(pX + 6,  pY + 16), cc.color(40, 160, 40));
        dn.drawSolidRect(cc.p(pX - 5,  pY + 16),  cc.p(pX + 5,  pY + 24), cc.color(220, 180, 140));
        dn.drawSolidRect(cc.p(pX - 6,  pY + 20),  cc.p(pX + 6,  pY + 26), cc.color(30, 100, 30));
        // Gun barrel pointing right
        dn.drawSolidRect(cc.p(pX + 6,  pY + 10),  cc.p(pX + 16, pY + 13), cc.color(80, 80, 80));
        // Bullet flash
        dn.drawSolidCircle(cc.p(pX + 18, pY + 11), 4, 0, 8, cc.color(255, 230, 80));
        // Enemy soldier (red, right side)
        var eX = Math.round(S * 0.3);
        var eY = -S + Math.round(S * 0.3);
        dn.drawSolidRect(cc.p(eX - 6,  eY),       cc.p(eX + 6,  eY + 16), cc.color(180, 30, 30));
        dn.drawSolidRect(cc.p(eX - 5,  eY + 16),  cc.p(eX + 5,  eY + 24), cc.color(200, 160, 120));
        dn.drawSolidRect(cc.p(eX - 6,  eY + 20),  cc.p(eX + 6,  eY + 26), cc.color(120, 15, 15));
        // Trees — ngọn cây cắt theo biên bo góc; chạy thẳng tới S là thân cây thò
        // hẳn ra ngoài, vì ở sát mép trên hình chỉ còn rộng 94/146.
        var tTop = _halfHeightAt(Sx, Sy, -S + 4);
        dn.drawSolidRect(cc.p(-S + 4,  -S + Math.round(S*0.3)), cc.p(-S + 8,  tTop), cc.color(80, 50, 20));
        dn.drawSolidCircle(cc.p(-S + 6, Math.round(S * 0.4)), Math.round(S * 0.3), 0, 10, cc.color(30, 120, 30));
        dn.drawSolidRect(cc.p(Math.round(S*0.5), -S + Math.round(S*0.3)),
                         cc.p(Math.round(S*0.5)+4, _halfHeightAt(Sx, Sy, Math.round(S*0.5)+4)), cc.color(80, 50, 20));
        dn.drawSolidCircle(cc.p(Math.round(S*0.5)+2, Math.round(S * 0.3)), Math.round(S * 0.25), 0, 10, cc.color(30, 120, 30));
    },

    // Sky Shooter ────────────────────────────────────────────────────────
    SkyShooterGameScene: function (dn, S, Sx, Sy) {
        // Space background
        _drawRoundedBg(dn, Sx, Sy, cc.color(5, 5, 20));
        // Stars
        var stars = [[-S*0.7,S*0.6],[S*0.3,S*0.8],[-S*0.2,S*0.3],[S*0.6,S*0.1],[-S*0.5,-S*0.2],[S*0.1,-S*0.5]];
        for (var i = 0; i < stars.length; i++)
            dn.drawSolidCircle(cc.p(stars[i][0], stars[i][1]), 2, 0, 6, cc.color(255,255,255,200));
        // Ship body (delta wing, blue)
        var sc = cc.color(50, 150, 255);
        var p0 = cc.p(0, S*0.5), p1 = cc.p(-S*0.6, -S*0.3), p2 = cc.p(-S*0.25, -S*0.1);
        var p3 = cc.p(0, 0),     p4 = cc.p(S*0.25, -S*0.1),  p5 = cc.p(S*0.6, -S*0.3);
        dn.drawTriangle(p0, p1, p2, sc);
        dn.drawTriangle(p0, p2, p3, sc);
        dn.drawTriangle(p0, p3, p4, sc);
        dn.drawTriangle(p0, p4, p5, sc);
        // Engine glow
        dn.drawSolidCircle(cc.p(0, -S*0.2), S*0.1, 0, 10, cc.color(255, 140, 0, 200));
        // Bullet
        dn.drawSolidRect(cc.p(-3, S*0.5), cc.p(3, S*0.85), cc.color(255, 255, 100));
    },

    // Flappy Bird ─────────────────────────────────────────────────────────
    FlappyBirdGameScene: function (dn, S, Sx, Sy) {
        // Sky
        _drawRoundedBg(dn, Sx, Sy, cc.color(100, 190, 210));
        // Ground strip
        _fillBand(dn, Sx, Sy, -Sy, -S + Math.round(S*0.3), cc.color(200, 160, 100));
        _fillBand(dn, Sx, Sy, -S + Math.round(S*0.28), -S + Math.round(S*0.36), cc.color(80, 170, 60));
        // Two pipes (green)
        var pW = Math.round(S * 0.25);
        var pX1 = Math.round(-S * 0.15), gapTop = Math.round(S * 0.25), gapBot = Math.round(-S * 0.05);
        // Bottom pipe
        dn.drawSolidRect(cc.p(pX1 - pW, -S + Math.round(S*0.3)), cc.p(pX1 + pW, gapBot), cc.color(70, 160, 50));
        dn.drawSolidRect(cc.p(pX1 - pW - 4, gapBot - 14), cc.p(pX1 + pW + 4, gapBot), cc.color(50, 130, 35));
        // Top pipe
        dn.drawSolidRect(cc.p(pX1 - pW, gapTop), cc.p(pX1 + pW, S), cc.color(70, 160, 50));
        dn.drawSolidRect(cc.p(pX1 - pW - 4, gapTop), cc.p(pX1 + pW + 4, gapTop + 14), cc.color(50, 130, 35));
        // Bird (yellow circle with eye)
        var bX = Math.round(-S * 0.55), bY = Math.round(S * 0.05);
        var bR = Math.round(S * 0.2);
        dn.drawSolidCircle(cc.p(bX, bY), bR, 0, 12, cc.color(255, 215, 0));
        dn.drawSolidCircle(cc.p(bX, bY), Math.round(bR * 0.55), 0, 10, cc.color(255, 240, 160));
        dn.drawSolidCircle(cc.p(bX + Math.round(bR*0.45), bY + Math.round(bR*0.3)), Math.round(bR*0.28), 0, 8, cc.color(255,255,255));
        dn.drawSolidCircle(cc.p(bX + Math.round(bR*0.55), bY + Math.round(bR*0.28)), Math.round(bR*0.14), 0, 6, cc.color(20,20,20));
        // Beak
        dn.drawSolidRect(cc.p(bX + Math.round(bR*0.75), bY - 3), cc.p(bX + bR + 6, bY + 3), cc.color(255, 140, 0));
    },

    // Flappy Bird (bản mới, FlappyBirdHD) ─────────────────────────────────
    //
    // Hai ô Flappy nằm cùng một lưới nên bìa phải phân biệt được từ xa. Ô trên
    // (Pixel Bird, game cũ) là trời sáng + ống xanh + chim vàng tròn. Ô này lấy
    // đúng MÀN HAI của game mới: trời đêm + ống ĐỎ + chim XANH — ba mảng màu
    // khác hẳn, không cần đọc chữ cũng biết là hai game.
    //
    // Mọi mã màu dưới đây LẤY THẲNG từ bộ sprite gốc (đo bằng PIL trên
    // tools/flappybird_src) chứ không phải chọn tay: bìa và game phải cùng một
    // bảng màu, lệch một tí là ô lưới nhìn như của game khác.
    //   trời đêm  0,135,147     ống đỏ đậm 143,86,41   ống đỏ sáng 246,152,125
    //   viền       84,56,71     cỏ 156,230,89          gờ cỏ 228,253,139
    //   đất      222,216,149    chim xanh 75,193,248   mỏ 228,96,24
    //
    // Chim vẽ bằng HÌNH CHỮ NHẬT xếp khối, không phải drawSolidCircle như ô cũ:
    // ở cỡ icon, hình tròn 12 cạnh trông như một cục nhoè, còn mấy khối vuông
    // đọc ra ngay là pixel art — mà pixel art chính là thứ game này bán.
    FlappyBirdHDGameScene: function (dn, S, Sx, Sy) {
        var INK   = cc.color( 84,  56,  71);
        var GRASS = cc.color(156, 230,  89);
        var LIP   = cc.color(228, 253, 139);
        var DIRT  = cc.color(222, 216, 149);

        _drawRoundedBg(dn, Sx, Sy, cc.color(0, 135, 147));

        // Đường chân trời của background-night.png, đo theo băng ngang: sao lác đác
        // trên trời, rồi dãy NHÀ xanh nhạt 0,179,194, rồi hai tầng BỤI CÂY xanh lá
        // 0,163,0 / 0,178,0, rồi mới tới base.png. Bản trước bỏ hết ba lớp này nên
        // hai phần ba bề ngang ô icon chỉ là một mảng xanh trơn.
        var gTop = -72;                   // mặt đất

        var SKY_HI = cc.color(0, 179, 194);
        var i;
        // Dãy nhà: cao thấp so le, đọc ra là thành phố chứ không phải một dải màu.
        var sky = [[-146, 20], [-118, 31], [-96, 14], [-72, 26], [-46, 18],
                   [-24, 34], [ 4, 22], [ 30, 29], [ 58, 16], [ 82, 27],
                   [108, 20], [130, 16]];
        for (i = 0; i < sky.length; i++) {
            var w0 = sky[i][0], w1 = (i + 1 < sky.length) ? sky[i + 1][0] : 146;
            dn.drawSolidRect(cc.p(w0, gTop + 12), cc.p(w1, gTop + 12 + sky[i][1]), SKY_HI);
        }
        // Vài ô cửa sáng — cái chấm vàng 252,184,0 đo được ở y=352 của ảnh gốc.
        var lit2 = cc.color(252, 184, 0);
        for (i = 0; i < 5; i++) {
            var lx = -104 + i * 52;
            dn.drawSolidRect(cc.p(lx, gTop + 20), cc.p(lx + 3, gTop + 24), lit2);
        }

        // Hai tầng bụi cây. _fillBand chứ không drawSolidRect: dải chạy hết bề
        // ngang, mà ở độ cao này biên đã bắt đầu cong.
        _fillBand(dn, Sx, Sy, gTop + 4, gTop + 15, cc.color(0, 178, 0));
        _fillBand(dn, Sx, Sy, gTop,     gTop + 9,  cc.color(0, 163, 0));

        // Sao: chấm 2px, chỉ ở nửa trên để không lẫn vào dãy nhà.
        var star = cc.color(174, 232, 210);
        var stars = [[-120, 88], [-92, 56], [-58, 96], [-16, 70], [16, 92],
                     [ 74, 60], [102, 84], [128, 48], [-134, 40], [-38, 38]];
        for (i = 0; i < stars.length; i++) {
            dn.drawSolidRect(cc.p(stars[i][0], stars[i][1]),
                             cc.p(stars[i][0] + 2, stars[i][1] + 2), star);
        }

        // Dải đất: đất -> cỏ -> gờ sáng -> viền, đúng thứ tự các lớp trong base.png.
        _fillBand(dn, Sx, Sy, -Sy, gTop - 16, DIRT);
        _fillBand(dn, Sx, Sy, gTop - 16, gTop - 5, GRASS);
        _fillBand(dn, Sx, Sy, gTop - 5, gTop - 2, LIP);
        _fillBand(dn, Sx, Sy, gTop - 2, gTop, INK);

        // Một cặp ống đỏ. Mũ ống rộng hơn thân đúng như ảnh gốc (FBH_CAP_HW so
        // với FBH_BODY_HW), và cả hai đều có viền tối hai bên.
        function pipe(cx, y0, y1, capAtTop) {
            var bw  = 20;   // nửa thân
            var cw  = 27;   // nửa mũ
            var ch  = 16;   // cao mũ
            var lit = 7;    // dải sáng bên trong
            var by0 = capAtTop ? y0 : y0 + ch;
            var by1 = capAtTop ? y1 - ch : y1;

            dn.drawSolidRect(cc.p(cx - bw, by0), cc.p(cx + bw, by1), cc.color(143, 86, 41));
            dn.drawSolidRect(cc.p(cx - lit, by0), cc.p(cx + lit, by1), cc.color(246, 152, 125));
            dn.drawSolidRect(cc.p(cx - bw, by0), cc.p(cx - bw + 2, by1), INK);
            dn.drawSolidRect(cc.p(cx + bw - 2, by0), cc.p(cx + bw, by1), INK);

            var cy0 = capAtTop ? y1 - ch : y0;
            dn.drawSolidRect(cc.p(cx - cw, cy0), cc.p(cx + cw, cy0 + ch), cc.color(143, 86, 41));
            dn.drawSolidRect(cc.p(cx - lit, cy0), cc.p(cx + lit, cy0 + ch), cc.color(246, 152, 125));
            dn.drawSolidRect(cc.p(cx - cw, cy0), cc.p(cx - cw + 2, cy0 + ch), INK);
            dn.drawSolidRect(cc.p(cx + cw - 2, cy0), cc.p(cx + cw, cy0 + ch), INK);
            // Vạch tối ở chân mũ ống. Thiếu vạch này thì mũ chỉ là một đoạn hơi
            // to hơn thân, ở cỡ icon mắt không tách ra được và cả cái ống đọc
            // thành một cây gậy.
            var ey = capAtTop ? cy0 : cy0 + ch - 2;
            dn.drawSolidRect(cc.p(cx - cw, ey), cc.p(cx + cw, ey + 2), INK);
        }
        // Ống trên dừng ĐÚNG ở Sy. Bản trước để y1 = S + 4: S bằng đúng nửa chiều
        // cao icon nên "+4" đó là 4 px nằm ngoài ô, đè lên viền trắng của lưới.
        // Thân ống rộng 40 nên ở độ cao Sy nó vẫn nằm gọn (biên còn rộng tới ±94).
        var pX = 44;
        pipe(pX, gTop, -4, true);          // ống dưới
        pipe(pX, 42, Sy, false);           // ống trên

        // Chim xanh, xếp bằng khối vuông.
        var bX = -62, bY = 22;
        var u  = 8;                                             // cỡ một "pixel"
        function px(gx, gy, w, h, c) {
            dn.drawSolidRect(cc.p(bX + gx * u, bY + gy * u),
                             cc.p(bX + (gx + w) * u, bY + (gy + h) * u), c);
        }
        var BODY = cc.color( 75, 193, 248);
        var BELLY= cc.color(232, 235, 236);
        px(-3, -2, 6, 4, INK);          // viền thân
        px(-2, -1, 5, 3, BODY);
        px(-2, -2, 4, 1, BELLY);        // bụng sáng
        px(-3,  0, 2, 1, BELLY);        // cánh (đang ở nhịp giữa)
        px( 1,  1, 2, 1, cc.color(250, 250, 250));   // mắt trắng
        px( 2,  1, 1, 1, INK);                        // con ngươi
        px( 3, -1, 2, 1, cc.color(228,  96,  24));    // mỏ
    },

    // 2048 ────────────────────────────────────────────────────────────────
    // Ô icon là CẬN CẢNH bàn cờ, không phải cả bàn thu nhỏ đặt giữa trang kem.
    // Bản trước dựng bàn vuông cạnh 2*(S-bPad) rồi đặt giữa ô rộng 292 — thừa ra
    // hai dải kem 50 px hai bên, và phần bàn còn lại nhỏ tới mức chín ô chỉ còn là
    // chín vệt màu. Cắt sát bốn cạnh thì ô 55 px, đủ chỗ cho SỐ.
    //
    // Bốn cột ba hàng: bàn thật là 4x4 nhưng ô icon rộng 292 cao 219, nhét bốn hàng
    // vào là ô co lại còn 47 px và số 2048 không đọc nổi. Cắt bớt một hàng vẫn ra
    // đúng cái bàn ấy, giống như nhìn gần.
    //
    // Màu lấy đúng bảng của bản gốc (nền bàn #BBADA0, ô trống #CDC1B4, rồi
    // 2/4 kem chữ sẫm, 8..64 cam dần, 128 trở lên vàng kim chữ trắng).
    Game2048GameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(187, 173, 160));

        var cell = 55, gap = 10;
        // Lề 20 px mỗi bên KHÔNG phải cho đẹp: ô ở góc trên phải chạm (125, 92.5),
        // mà nửa bề ngang của biên bo góc tại y=92.5 chỉ còn 131.8. Lề nhỏ hơn là
        // hai ô trên cùng đâm ra ngoài — đã đo bằng tools/icon_bounds_test.js.
        var xs = [-97.5, -32.5, 32.5, 97.5];
        var ys = [65, 0, -65];
        var rr = Math.round(cell * 0.10);

        var DARK  = cc.color(119, 110, 101);
        var LIGHT = cc.color(249, 246, 242);
        var TILES = {
            2:    [cc.color(238, 228, 218), DARK],
            4:    [cc.color(237, 224, 200), DARK],
            8:    [cc.color(242, 177, 121), LIGHT],
            16:   [cc.color(245, 149,  99), LIGHT],
            32:   [cc.color(246, 124,  95), LIGHT],
            64:   [cc.color(246,  94,  59), LIGHT],
            128:  [cc.color(237, 207, 114), LIGHT],
            512:  [cc.color(237, 200,  80), LIGHT],
            2048: [cc.color(237, 194,  46), LIGHT]
        };
        // 0 = ô trống. 2048 nằm góc trên trái vì mắt đọc ô icon từ đó.
        var board = [
            [2048, 512,  64,  4],
            [ 128,  32,   8,  2],
            [  16,   4,   0,  0]
        ];

        for (var r = 0; r < 3; r++) {
            for (var c = 0; c < 4; c++) {
                var v = board[r][c];
                var t = TILES[v];
                _iconRoundRect(dn, xs[c], ys[r], cell, cell, rr,
                               t ? t[0] : cc.color(205, 193, 180));
                if (!t) continue;
                // Số càng dài chữ càng nhỏ, đúng như bản gốc: "2048" bốn chữ số phải
                // vừa lòng ô 55 px nên mỗi ô của bảng chỉ còn 3 px.
                var s = String(v);
                var u = (s.length >= 4) ? 3 : (s.length === 3 ? 4 : 6);
                _iconNumber(dn, xs[c], ys[r], s, u, t[1]);
            }
        }
    },

    // Snake ───────────────────────────────────────────────────────────────
    SnakeGameScene: function (dn, S, Sx, Sy) {
        // Sân đấu: ba hình đồng tâm — viền xanh, nền tối, ruột sáng hơn một chút.
        // Bản trước dựng viền bằng bốn thanh thẳng ở ±S; bốn góc vuông của chúng
        // đâm ra ngoài biên bo góc và ăn mất viền trắng của ô.
        _drawRoundedBg(dn, Sx,     Sy,     cc.color(60, 140, 60));
        _drawRoundedBg(dn, Sx - 3, Sy - 3, cc.color(15, 20, 30));
        _drawRoundedBg(dn, Sx - 7, Sy - 7, cc.color(20, 28, 40));
        // Snake body (S-curve path)
        var cell = Math.round(S * 0.22);
        var gap  = 2;
        var segs = [
            {c:-1, r: 2}, {c: 0, r: 2}, {c: 1, r: 2}, {c: 2, r: 2},  // top row right
            {c: 2, r: 1},                                               // turn down
            {c: 2, r: 0}, {c: 1, r: 0}, {c: 0, r: 0}, {c:-1, r: 0},   // middle row left
            {c:-1, r:-1},                                               // turn down
            {c:-1, r:-2}, {c: 0, r:-2}                                 // bottom row right
        ];
        for (var i = 0; i < segs.length; i++) {
            var sx = segs[i].c * cell - cell/2;
            var sy = segs[i].r * cell - cell/2;
            var isHead = (i === 0);
            var fade = 1 - i / segs.length * 0.55;
            var g2 = Math.round(isHead ? 180 : 220 * fade);
            var bv2 = Math.round(isHead ? 0 : 80 * fade);
            dn.drawSolidRect(cc.p(sx + gap, sy + gap), cc.p(sx + cell - gap, sy + cell - gap),
                isHead ? cc.color(0, 180, 0) : cc.color(0, g2, bv2));
        }
        // Eyes on head
        var hx = segs[0].c * cell - cell/2, hy = segs[0].r * cell - cell/2;
        var hcx = hx + cell/2, hcy = hy + cell/2;
        dn.drawSolidCircle(cc.p(hcx - 3, hcy + 3), 2.5, 0, 6, cc.color(255,255,255));
        dn.drawSolidCircle(cc.p(hcx + 3, hcy + 3), 2.5, 0, 6, cc.color(255,255,255));
        // Red food
        dn.drawSolidCircle(cc.p(Math.round(S * 0.35), Math.round(-S * 0.55)), Math.round(S * 0.12), 0, 10, cc.color(220, 40, 40));
    },

    // Animal Link ────────────────────────────────────────────────────────
    AnimalGameScene: function (dn, S, Sx, Sy) {
        // Dark background
        _drawRoundedBg(dn, Sx, Sy, cc.color(20, 15, 40));
        var cell = Math.round(S * 0.30);
        var step = Math.round(S * 0.36);
        // half-cell shorthand
        var h = cell >> 1;

        // Layout: 4 cols × 2 rows, only 5 tiles placed (3 cells left empty)
        // Top row:    [Y][ ][ ][B]       ← cols -1.5, +1.5 occupied
        // Bottom row: [G][R][ ][Y]       ← cols -1.5, -0.5, +1.5 occupied
        //
        // Valid path (2 bends, through empty cells marked *):
        //   Y(top-left) →right→ *(0.5,top) →down→ *(0.5,bot) →right→ Y(bot-right)
        var placed = [
            { col: -1.5, row:  0.5, color: cc.color(248,220,50)  },  // Yellow1 (top-left)
            { col:  1.5, row:  0.5, color: cc.color(80,150,220)   },  // Blue    (top-right)
            { col: -1.5, row: -0.5, color: cc.color(90,180,100)   },  // Green   (bot-left)
            { col: -0.5, row: -0.5, color: cc.color(220,80,50)    },  // Red     (bot-center-left)
            { col:  1.5, row: -0.5, color: cc.color(248,220,50)   }   // Yellow2 (bot-right)
        ];
        for (var i = 0; i < placed.length; i++) {
            var tx = Math.round(placed[i].col * step) - h;
            var ty = Math.round(placed[i].row * step) - h;
            dn.drawSolidRect(cc.p(tx, ty), cc.p(tx + cell, ty + cell), placed[i].color);
            // small face dot
            dn.drawSolidCircle(cc.p(tx + h, ty + Math.round(cell * 0.62)), Math.round(cell * 0.21), 0, 8, cc.color(0,0,0,80));
        }

        // Connection path through the 2 empty cells (col=0.5, both rows):
        //   seg1: Yellow1 → bend1  (horizontal, top row)
        //   seg2: bend1   → bend2  (vertical, col=0.5)
        //   seg3: bend2   → Yellow2(horizontal, bottom row)
        var y1c  = Math.round( 0.5 * step);   // top row center y
        var y2c  = Math.round(-0.5 * step);   // bottom row center y
        var xL   = Math.round(-1.5 * step);   // Yellow1 center x
        var xMid = Math.round( 0.5 * step);   // empty column center x
        var xR   = Math.round( 1.5 * step);   // Yellow2 center x
        var pathColor = cc.color(255, 255, 80, 230);
        dn.drawSegment(cc.p(xL,   y1c), cc.p(xMid, y1c), 2, pathColor);  // horizontal top
        dn.drawSegment(cc.p(xMid, y1c), cc.p(xMid, y2c), 2, pathColor);  // vertical
        dn.drawSegment(cc.p(xMid, y2c), cc.p(xR,   y2c), 2, pathColor);  // horizontal bottom
        dn.drawSolidCircle(cc.p(xMid, y1c), 3, 0, 8, pathColor);          // bend dot 1
        dn.drawSolidCircle(cc.p(xMid, y2c), 3, 0, 8, pathColor);          // bend dot 2

        // Pokeball in top-right corner (above Blue tile)
        var pbx = Math.round(S * 0.60), pby = Math.round(S * 0.62);
        var pbr = Math.round(S * 0.18);
        dn.drawSolidCircle(cc.p(pbx, pby), pbr, 0, 12, cc.color(220, 40, 40));
        dn.drawSolidRect(cc.p(pbx - pbr, pby - 1.5), cc.p(pbx + pbr, pby + 1.5), cc.color(255,255,255));
        dn.drawSolidCircle(cc.p(pbx, pby), pbr * 0.32, 0, 10, cc.color(255,255,255));
        dn.drawSolidCircle(cc.p(pbx, pby), pbr * 0.16, 0, 10, cc.color(80,80,80));
    },

    // Galaxy Wing ───────────────────────────────────────────────────────
    // Đọc ra ngay là game bắn đội hình: một LƯỚI địch ở trên, một con đã tách
    // hàng bổ nhào xuống, tàu người chơi bắn lên ở dưới. Cái lưới mới là thứ
    // phân biệt ô này với Sky Shooter — ô đó vẽ địch rải rác.
    GalaxyWingGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(10, 12, 34));

        // vài ngôi sao nền
        var stars = [[-0.62, 0.20], [0.55, 0.34], [-0.20, -0.16], [0.70, -0.40], [-0.72, 0.62]];
        for (var s = 0; s < stars.length; s++) {
            dn.drawSolidCircle(cc.p(S * stars[s][0], S * stars[s][1]), 1.4, 0, 6,
                cc.color(200, 215, 255, 190));
        }

        // lưới địch 4 cột x 2 hàng ở nửa trên
        var ew = Math.round(S * 0.12), eh = Math.round(S * 0.08);
        var rowY = [Math.round(S * 0.60), Math.round(S * 0.36)];
        var rowC = [cc.color(120, 220, 255), cc.color(190, 150, 255)];
        for (var r = 0; r < 2; r++) {
            for (var c = -1.5; c <= 1.5; c++) {
                var ex = Math.round(c * S * 0.34);
                dn.drawSolidRect(cc.p(ex - ew, rowY[r] - eh), cc.p(ex + ew, rowY[r] + eh), rowC[r]);
                // hai cánh nhô ngang cho ra dáng máy bay, không thì chỉ là viên gạch
                dn.drawSolidRect(cc.p(ex - ew * 1.7, rowY[r] - eh * 0.35),
                                 cc.p(ex + ew * 1.7, rowY[r] + eh * 0.25), rowC[r]);
            }
        }

        // con đã tách hàng, đang bổ nhào
        var dx = Math.round(S * 0.40), dy = Math.round(S * 0.04);
        dn.drawSolidRect(cc.p(dx - ew, dy - eh), cc.p(dx + ew, dy + eh), cc.color(255, 150, 90));
        dn.drawSolidRect(cc.p(dx - ew * 1.6, dy - eh * 0.35),
                         cc.p(dx + ew * 1.6, dy + eh * 0.25), cc.color(255, 150, 90));
        // vệt bay phía sau, nối ngược lên chỗ nó vừa rời khỏi lưới
        dn.drawSegment(cc.p(dx + S * 0.10, dy + S * 0.26), cc.p(dx, dy + eh),
            1.5, cc.color(255, 180, 120, 150));

        // tàu người chơi ở đáy
        var py = Math.round(-S * 0.55), pw = Math.round(S * 0.15);
        dn.drawPoly([
            cc.p(0, py + S * 0.20),
            cc.p(pw, py - S * 0.06),
            cc.p(0, py + S * 0.02),
            cc.p(-pw, py - S * 0.06)
        ], cc.color(120, 235, 255), 0, cc.color(120, 235, 255));

        // hai tia đạn bay lên
        dn.drawSolidRect(cc.p(-2, py + S * 0.26), cc.p(2, py + S * 0.42), cc.color(255, 245, 140));
        dn.drawSolidRect(cc.p(-2, py + S * 0.50), cc.p(2, py + S * 0.64), cc.color(255, 245, 140));
    },

    // Two Cars ──────────────────────────────────────────────────────────
    // Phải đọc ra ngay được cái luật của game: HAI bên độc lập, mỗi bên một xe,
    // bên này phải ĂN vòng tròn còn bên kia phải NÉ khối vuông. Nên vòng tròn vẽ
    // RỖNG và khối vuông vẽ ĐẶC — đó chính là quy ước trong màn chơi (tcDrawRing
    // và tcDrawBlock), ô icon không được nói khác.
    TwoCarsGameScene: function (dn, S, Sx, Sy) {
        var BG = cc.color(26, 34, 80);
        _drawRoundedBg(dn, Sx, Sy, BG);

        var RED  = cc.color(240, 53, 94);
        var TEAL = cc.color(0, 178, 188);

        // Hai dải làn chạy hết chiều cao. Cắt theo biên bo góc bằng _halfHeightAt
        // lấy ở MÉP NGOÀI của dải: mép ngoài là chỗ xa tâm nhất nên nó chạm biên
        // trước, dùng mép trong thì hai góc của dải vẫn thò ra đè lên viền trắng.
        var bandC = cc.color(36, 46, 100);
        var bandW = Math.round(S * 0.50);
        var lanes = [-Math.round(S * 0.42), Math.round(S * 0.42)];
        for (var b = 0; b < 2; b++) {
            var x0 = lanes[b] - bandW / 2, x1 = lanes[b] + bandW / 2;
            var outer = (Math.abs(x0) > Math.abs(x1)) ? x0 : x1;
            var bh = _halfHeightAt(Sx, Sy, outer);
            dn.drawSolidRect(cc.p(x0, -bh), cc.p(x1, bh), bandC);

            // Vạch đứt giữa hai làn của cùng một bên — thứ nói rằng mỗi dải là HAI
            // làn chứ không phải một đường ray.
            // Đầu trên của vạch phải KẸP lại ở bh. Vòng lặp chỉ chặn điểm BẮT ĐẦU,
            // nên vạch cuối cùng bắt đầu ở 100,7 rồi kéo dài thêm 15,3 tới 116,1 —
            // thò ra ngoài ô 6,6 px. Kẹp thay vì bỏ hẳn vạch cuối, để dải làn vẫn
            // chạy hết cạnh trên chứ không cụt lửng giữa chừng.
            for (var dy = -bh + S * 0.12; dy < bh - S * 0.06; dy += S * 0.30) {
                dn.drawSolidRect(cc.p(lanes[b] - 1.2, dy),
                                 cc.p(lanes[b] + 1.2, Math.min(dy + S * 0.14, bh)),
                                 cc.color(70, 84, 150));
            }
        }

        // Hai xe, đứng cạnh nhau ở nửa dưới. Dáng lấy từ bản gốc: viên thuốc bo
        // tròn, giữa có hình nơ trắng (hai chỗ thắt là kính trước và kính sau).
        var carY = -Math.round(S * 0.40);
        var cw = Math.round(S * 0.30), ch = Math.round(S * 0.46);
        var carX = [-Math.round(S * 0.42), Math.round(S * 0.42)];
        var carC = [RED, TEAL];
        for (var k = 0; k < 2; k++) {
            _iconRoundRect(dn, carX[k], carY, cw, ch, Math.round(cw * 0.34), carC[k]);
            var iw = cw * 0.62, ih = ch * 0.46;
            dn.drawPoly([
                cc.p(carX[k] - iw / 2, carY + ih / 2),
                cc.p(carX[k] + iw / 2, carY + ih / 2),
                cc.p(carX[k], carY)
            ], cc.color(255, 255, 255), 0, cc.color(255, 255, 255));
            dn.drawPoly([
                cc.p(carX[k] - iw / 2, carY - ih / 2),
                cc.p(carX[k] + iw / 2, carY - ih / 2),
                cc.p(carX[k], carY)
            ], cc.color(255, 255, 255), 0, cc.color(255, 255, 255));
        }

        // Vòng tròn phải ĂN, phía trên xe đỏ. Ruột tô lại bằng đúng màu nền nên nó
        // rỗng thật chứ không phải một đĩa đậm nhạt.
        var objY = Math.round(S * 0.34);
        var ringR = Math.round(S * 0.21);
        dn.drawSolidCircle(cc.p(carX[0], objY), ringR, 0, 20, RED);
        dn.drawSolidCircle(cc.p(carX[0], objY), Math.round(ringR * 0.52), 0, 20, BG);

        // Khối vuông phải NÉ, phía trên xe xanh
        var sq = Math.round(S * 0.36);
        _iconRoundRect(dn, carX[1], objY, sq, sq, Math.round(sq * 0.22), TEAL);
    },

    // Brick Quest ───────────────────────────────────────────────────────
    // Ba thứ phải có mặt thì ô này mới khác mọi game xếp gạch khác trong app:
    // bức tường ở TRÊN, quả bóng ở DƯỚI, và ĐƯỜNG BAY chéo có một cú nảy vách nối
    // hai thứ đó. Thiếu đường bay thì nó chỉ là một đống gạch màu.
    BrickQuestGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(12, 18, 44));

        // Ba hàng gạch neon. Vài ô để trống có chủ ý: khe hở chính là thứ người
        // chơi nhắm vào, và là lý do đường bay ở dưới chĩa lên đúng chỗ đó.
        var neon = [
            cc.color(0, 224, 224), cc.color(255, 92, 176), cc.color(160, 240, 60),
            cc.color(255, 176, 48), cc.color(150, 130, 255), cc.color(90, 200, 255)
        ];
        var rows = [Math.round(S * 0.66), Math.round(S * 0.38), Math.round(S * 0.10)];
        var cols = [-0.63, -0.21, 0.21, 0.63];
        // 1 = có gạch, 0 = ô trống
        var plan = [
            [1, 1, 1, 1],
            [1, 0, 1, 1],
            [0, 1, 1, 0]
        ];
        var bw = Math.round(S * 0.36), bh = Math.round(S * 0.22);
        for (var r = 0; r < 3; r++) {
            for (var c = 0; c < 4; c++) {
                if (!plan[r][c]) continue;
                _iconRoundRect(dn, Math.round(cols[c] * S), rows[r], bw, bh,
                               Math.round(bh * 0.28), neon[(r * 4 + c) % neon.length]);
            }
        }

        // Bệ phóng ở đáy — cái mốc cho biết bóng xuất phát từ đâu.
        dn.drawSolidRect(cc.p(-S * 0.62, -S * 0.86), cc.p(S * 0.62, -S * 0.82),
                         cc.color(120, 150, 220, 170));

        // Đường bay: lên chéo, nảy vách phải, chĩa vào khe trống của hàng dưới.
        var p0 = cc.p(-S * 0.18, -S * 0.72);
        var p1 = cc.p( S * 0.78, -S * 0.20);
        var p2 = cc.p( S * 0.22, -S * 0.02);
        var trail = cc.color(255, 255, 255, 120);
        dn.drawSegment(p0, p1, 1.6, trail);
        dn.drawSegment(p1, p2, 1.6, trail);
        // chấm ở chỗ nảy, để cú nảy đọc ra là nảy chứ không phải đường gãy ngẫu nhiên
        dn.drawSolidCircle(p1, 2.6, 0, 8, cc.color(255, 255, 255, 190));

        // Quả bóng
        dn.drawSolidCircle(p0, Math.round(S * 0.11), 0, 16, cc.color(255, 255, 255));
    },

    // Lines 7x7 ─────────────────────────────────────────────────────────
    // Ô này từng vẽ SAI GAME chứ không phải vẽ xấu. Ba chỗ sai, đều đã sửa:
    //
    //   1. Vẽ BI TRÒN với bảng L7_BALL. Nhưng Lines7GameLayer._drawTile chỉ gọi
    //      drawSolidRect: quân cờ là Ô VUÔNG ĐẶC, PHẲNG, lấp gần trọn ô, màu lấy
    //      từ L7_TILE (bộ Metro đã hạ bão hoà) chứ không phải L7_BALL. L7_BALL vẫn
    //      còn trong Defs nhưng là di sản của bản dựng trước.
    //   2. Nền ĐEN #101010. Đó là skin 'slate' giá 380 coin; skin mặc định là
    //      'paper' — nền #F0F0F0, ô trống #E5E5E5, nét kẻ #D8D8D8. Người mới cài
    //      mở game ra thấy bàn SÁNG, mà icon lại đen.
    //   3. Vẽ hàng NĂM viên cùng màu và gọi đó là điều kiện ăn điểm. L7_MATCH = 4.
    //
    // Nét kẻ vẽ SAU quân cờ vì bên game _gridDn nằm ở z cao hơn _boardDn — nét đi
    // đè lên quân, đó là lý do nét giữa hai ô trống trông tối hơn nền còn nét giữa
    // hai quân tím trông sáng hơn quân.
    //
    // Không tra thẳng L7_* ở đây: file icon nạp trước mọi file game — xem chú thích
    // _iconRoundRect. Chép số thì chép đúng, đã đối chiếu từng dòng.
    Lines7GameScene: function (dn, S, Sx, Sy) {
        var PAPER = cc.color(240, 240, 240);
        var EMPTY = cc.color(229, 229, 229);
        var LINE  = cc.color(216, 216, 216);
        _drawRoundedBg(dn, Sx, Sy, PAPER);

        // Bàn 7x7 ĐỦ, không cắt bớt: game tên là 7x7, đếm không ra bảy thì hỏng
        // cái tên. Ô 25 px -> bàn 175, còn chừa dải phải cho lưới UP NEXT, đúng bố
        // cục hai cột của HUD thật.
        //
        // Mép trái ghim ở -130 chứ không phải -138: góc dưới-trái của bàn nằm ở
        // y = -87.5, mà biên bo góc ở độ cao đó chỉ rộng tới 136.8. Bản đầu để ô
        // 27 px và mép -138 thì hai góc bàn đâm ra 10.2 px.
        var N = 7, cell = 25, half = N * cell / 2;
        var bx = -130 + half;
        var by = 0;
        var lw = 1.5;                    // bề dày nét kẻ
        var r, c, x, y;

        var TILE = [
            cc.color(214,  98,  88),     // đỏ
            cc.color(100, 166, 201),     // lam
            cc.color(160, 186,  92),     // lá mạ
            cc.color(224, 171,  86),     // hổ phách
            cc.color(168, 120, 201)      // tím
        ];

        // -1 = ô trống. Hàng giữa có ĐÚNG BỐN ô đỏ liền nhau: cửa sổ dài 4 mà
        // j9.d.c() nhận, tức khoảnh khắc ngay trước khi nổ.
        var plan = [
            [-1,  1, -1, -1,  4, -1, -1],
            [ 2, -1, -1,  3, -1, -1,  1],
            [-1, -1,  1, -1, -1,  4, -1],
            [-1,  0,  0,  0,  0, -1,  2],
            [ 3, -1, -1,  1, -1, -1, -1],
            [-1,  4, -1, -1,  2, -1,  3],
            [-1, -1,  3, -1, -1,  0, -1]
        ];

        function cx(c) { return bx + (c - (N - 1) / 2) * cell; }
        function cy(r) { return by + ((N - 1) / 2 - r) * cell; }

        // Ô trống trước, rồi quân đè lên — cùng thứ tự bên game.
        for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
                x = cx(c); y = cy(r);
                dn.drawSolidRect(cc.p(x - cell / 2, y - cell / 2),
                                 cc.p(x + cell / 2, y + cell / 2), EMPTY);
                if (plan[r][c] >= 0) {
                    dn.drawSolidRect(cc.p(x - cell / 2, y - cell / 2),
                                     cc.p(x + cell / 2, y + cell / 2), TILE[plan[r][c]]);
                }
            }
        }

        // Nét kẻ phủ lên trên. Bên game hai mép TRÁI/PHẢI bị bỏ vì bàn tràn sát mép
        // màn hình nên chúng chỉ hiện được một nửa; ở đây bàn nằm gọn giữa nền giấy
        // nên kẻ đủ bốn mép, thiếu là bàn trông như bị xé cạnh.
        var x0 = bx - half, x1 = bx + half, y0 = by - half, y1 = by + half;
        for (var k = 0; k <= N; k++) {
            x = x0 + k * cell;
            dn.drawSolidRect(cc.p(x - lw, y0), cc.p(x + lw, y1), LINE);
            y = y0 + k * cell;
            dn.drawSolidRect(cc.p(x0, y - lw), cc.p(x1, y + lw), LINE);
        }

        // Lưới UP NEXT 3x2 ở dải phải — thứ HUD thật có, và là cái lấp chỗ trống
        // do bàn vuông nằm trong ô chữ nhật. Ô chưa dùng để RỖNG (chỉ có khung),
        // đúng như _strokeRect bên game vẽ ô xem trước còn trống.
        var pc = 19, pg = 3;
        var px0 = 60, py0 = 0;          // canh giữa dải phải (45..138)
        var nxt = [[0, 3, 1], [4, -1, -1]];
        for (r = 0; r < 2; r++) {
            for (c = 0; c < 3; c++) {
                x = px0 + c * (pc + pg) + pc / 2;
                y = py0 + (0.5 - r) * (pc + pg);
                if (nxt[r][c] >= 0) {
                    dn.drawSolidRect(cc.p(x - pc / 2, y - pc / 2),
                                     cc.p(x + pc / 2, y + pc / 2), TILE[nxt[r][c]]);
                } else {
                    dn.drawPoly([cc.p(x - pc / 2, y - pc / 2), cc.p(x + pc / 2, y - pc / 2),
                                 cc.p(x + pc / 2, y + pc / 2), cc.p(x - pc / 2, y + pc / 2)],
                                cc.color(0, 0, 0, 0), 1.5, LINE);
                }
            }
        }
        // Vạch nhãn "UP NEXT" — không viết được chữ nên gợi bằng một gạch mảnh.
        dn.drawSolidRect(cc.p(px0, py0 + (pc + pg) + 6),
                         cc.p(px0 + 3 * pc + 2 * pg, py0 + (pc + pg) + 10),
                         cc.color(138, 138, 138));
    },

    // Block Blast ───────────────────────────────────────────────────────
    // Thứ phân biệt game này với Tetris là KHÔNG có trọng lực: khối được
    // THẢ vào chỗ trống bất kỳ. Nên icon phải cho thấy một khối đang lơ
    // lửng NGOÀI bàn (khay đợi ở dưới) chứ không phải một khối đang rơi.
    // Bản trước hỏng hẳn chứ không phải xấu, hai lỗi cùng một gốc: mọi mốc dọc đều
    // tính theo S, mà S BẰNG ĐÚNG Sy. Hàng trên cùng của bàn nằm ở y = 125.5 nên
    // đâm ra ngoài 16 px, còn hàng "sắp nổ" ở y = -78.3 và khay chờ ở y = -78.8
    // rơi trúng nhau — hai thứ vẽ chồng lên nhau thành một mảng lộn xộn.
    //
    // Khay phải nằm ở DẢI PHẢI chứ không phải dưới đáy: bàn 8x8 dù ô chỉ 24 px đã
    // cao 192, mà ô icon chỉ cao 219 — không còn chỗ cho khay ở dưới. Ô icon lại
    // rộng 292, nên chỗ trống thật nằm ở hai bên.
    BlockBlastGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(26, 32, 66));

        var N = 8, g = 23;                       // bàn thật là 8x8
        var half = N * g / 2;                    // 92
        var bx = -128 + half;                    // dán lề trái, chừa 18 px
        var q = Math.round(g * 0.86), rr = Math.round(q * 0.26);

        var pal = [
            cc.color(255, 106, 106), cc.color(255, 176,  64),
            cc.color(112, 214, 130), cc.color( 80, 176, 255),
            cc.color(190, 128, 255)
        ];
        var EMPTY = cc.color(42, 50, 92);

        // -1 = trống, -2 = ô của hàng SẮP NỔ (sáng trắng), còn lại là chỉ số màu.
        // Hàng sắp nổ là thứ đặt tên cho game, nên nó phải nằm ở giữa bàn chứ không
        // nép mép dưới như bản trước.
        var plan = [
            [-1, -1, -1, -1, -1, -1, -1, -1],
            [-1, -1,  4,  4, -1, -1, -1, -1],
            [ 0, -1, -1,  4, -1, -1,  2, -1],
            [ 0,  0, -1, -1, -1,  2,  2, -1],
            [-2, -2, -2, -2, -2, -2, -2, -2],
            [ 3, -1, -1,  1,  1, -1, -1,  0],
            [ 3,  3, -1, -1,  1, -1, -1, -1],
            [-1,  3, -1, -1, -1, -1,  4,  4]
        ];

        var r, c, x, y, i;
        for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
                x = bx + (c - (N - 1) / 2) * g;
                y = ((N - 1) / 2 - r) * g;
                var v = plan[r][c];
                _iconRoundRect(dn, x, y, q, q, rr,
                    v === -1 ? EMPTY : (v === -2 ? cc.color(255, 255, 255, 235) : pal[v]));
            }
        }

        // Khay chờ ở dải phải: hai khối đang đợi được KÉO vào bàn. Khối nằm ngoài
        // bàn mới là thứ tách game này khỏi Tetris — ở đây không có trọng lực, khối
        // được thả vào chỗ trống bất kỳ chứ không rơi xuống.
        var tg = 19, tq = Math.round(tg * 0.86), trr = Math.round(tq * 0.26);
        var tx = 82;
        function piece(cells, ox, oy, col) {
            for (var k = 0; k < cells.length; k++) {
                _iconRoundRect(dn, ox + cells[k][1] * tg, oy - cells[k][0] * tg,
                               tq, tq, trr, col);
            }
        }
        piece([[0, 0], [1, 0], [2, 0], [2, 1]], tx, 66, cc.color(255, 176, 64));   // chữ L
        piece([[0, 0], [0, 1], [1, 0], [1, 1]], tx, -20, cc.color(80, 176, 255));  // ô vuông
        piece([[0, 0], [0, 1], [0, 2]],         tx, -80, cc.color(112, 214, 130)); // thanh 3
    },

    // Pocket Sort ───────────────────────────────────────────────────────
    // Luật: dồn xu cùng màu về một cọc; cọc đủ 10 xu cùng màu thì biến mất.
    // Icon dựng ba cọc cạnh nhau — MỘT cọc đã xếp xong toàn vàng (cái người
    // chơi đang nhắm tới), hai cọc kia còn lẫn màu. Không có cọc xong thì ô
    // icon chỉ là mấy chồng nút áo.
    PocketSortGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(38, 26, 62));

        var colX  = [-S * 0.56, 0, S * 0.56];
        var coinW = Math.round(S * 0.40), coinH = Math.round(S * 0.155);
        var step  = coinH * 0.62;              // xu chồng lên nhau, hở một dải
        var baseY = -S * 0.60;

        var gold = [cc.color(255, 206,  74), cc.color(212, 150,  30)];
        var red  = [cc.color(238,  92,  92), cc.color(180,  52,  52)];
        var blue = [cc.color( 88, 172, 255), cc.color( 44, 118, 196)];
        var mint = [cc.color(112, 216, 168), cc.color( 60, 160, 116)];

        // Bệ đỡ ba cọc.
        var k;
        for (k = 0; k < 3; k++) {
            _iconRoundRect(dn, colX[k], baseY - coinH * 0.42,
                           Math.round(coinW * 1.14), Math.round(coinH * 0.5),
                           Math.round(coinH * 0.22), cc.color(64, 46, 100));
        }

        // Cột 0 và 2 còn lẫn màu; cột 1 (giữa) đã đồng màu vàng và cao nhất.
        var stacks = [
            [red, blue, red, mint],
            [gold, gold, gold, gold, gold, gold],
            [blue, mint, blue]
        ];
        for (k = 0; k < 3; k++) {
            var st = stacks[k];
            for (var i = 0; i < st.length; i++) {
                var y = baseY + i * step;
                // vành dưới sẫm trước, mặt xu sáng đè lên -> ra khối trụ mỏng
                _iconRoundRect(dn, colX[k], y - coinH * 0.22, coinW, coinH,
                               Math.round(coinH * 0.42), st[i][1]);
                _iconRoundRect(dn, colX[k], y, coinW, coinH,
                               Math.round(coinH * 0.42), st[i][0]);
            }
        }

        // Ánh sáng trên đỉnh cọc đã xong — dấu hiệu nó sắp được thu.
        dn.drawSolidCircle(cc.p(colX[1], baseY + 5 * step + coinH * 0.5),
                           Math.round(S * 0.10), 0, 12, cc.color(255, 255, 255, 150));
    },

    // Stack (Ketchapp) ──────────────────────────────────────────────────
    // Một tháp ĐẲNG CỰ nhìn từ trên chếch xuống, các tầng lệch nhau dần và
    // hẹp lại — đúng thứ xảy ra khi người chơi bấm hụt: phần thừa bị xén đi.
    // Tỉ lệ 2:1 lấy từ STK_ISO_X / STK_ISO_Y bên StackDefs.js.
    // Dải màu là bảng ColorSet_Default đầu tiên: 3B8686 79BD9A A8DBA8 CFF09E.
    StackGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(20, 34, 44));

        // Một tầng = hình thoi (mặt trên) + hai mặt bên. Vẽ từ dưới lên để
        // tầng trên đè lên tầng dưới, khỏi phải sắp xếp chiều sâu.
        // Mốc dọc tính theo SỐ TUYỆT ĐỐI, không theo S nữa. Bản trước đặt tầng đáy ở
        // y0 = -S*0.78 = -85,4 rồi còn trừ tiếp nửa hình thoi (43,8) và bề dày tầng
        // (12) — đỉnh dưới cùng rơi xuống -141,3 trong khi mép icon chỉ ở -109,5.
        // Cả một mảng đáy tháp nằm ngoài ô. Lỗi dễ lọt vì 0,78 trông rất an toàn:
        // chỗ quên là S CHÍNH LÀ nửa chiều cao, không phải một phần của nó.
        var lv = 17;                     // chiều cao một tầng trên màn
        var y0 = -50;                    // -50 - 42,7 - 9 = -101,7, còn dư 8 px
        var tiers = [
            // [nửa rộng, lệch ngang, màu mặt trên]
            // Lệch ngang phải THẤY RÕ: tháp xếp thẳng tắp là một cái bánh cưới,
            // còn cái người chơi thật sự dựng được luôn lắc lư — mỗi lần bấm hụt
            // là tầng mới lệch đi và phần thừa bị xén mất.
            [0.78,  0.00, [ 59, 134, 134]],
            [0.72,  0.11, [121, 189, 154]],
            [0.65, -0.07, [168, 219, 168]],
            [0.58,  0.14, [207, 240, 158]],
            [0.50, -0.03, [168, 219, 168]],
            [0.42,  0.17, [121, 189, 154]],
            [0.34,  0.05, [ 59, 134, 134]]
        ];

        for (var i = 0; i < tiers.length; i++) {
            var hw = tiers[i][0] * S;
            var cx = tiers[i][1] * S;
            var cy = y0 + i * lv;
            var hh = hw * 0.5;               // 2:1 đẳng cự
            var col = tiers[i][2];
            var top   = cc.color(col[0], col[1], col[2]);
            var left  = cc.color(Math.round(col[0] * 0.62), Math.round(col[1] * 0.62),
                                 Math.round(col[2] * 0.62));
            var right = cc.color(Math.round(col[0] * 0.80), Math.round(col[1] * 0.80),
                                 Math.round(col[2] * 0.80));
            var th = 9;                      // độ dày nhìn thấy của tầng

            // Hai mặt bên trước, mặt trên sau — mặt trên phải nằm trên cùng.
            dn.drawPoly([cc.p(cx - hw, cy), cc.p(cx, cy - hh),
                         cc.p(cx, cy - hh - th), cc.p(cx - hw, cy - th)],
                        left, 0, left);
            dn.drawPoly([cc.p(cx + hw, cy), cc.p(cx, cy - hh),
                         cc.p(cx, cy - hh - th), cc.p(cx + hw, cy - th)],
                        right, 0, right);
            dn.drawPoly([cc.p(cx, cy - hh), cc.p(cx + hw, cy),
                         cc.p(cx, cy + hh), cc.p(cx - hw, cy)],
                        top, 0, top);
        }

        // Tầng đang bay ngang chờ bấm — cái làm icon này thành một GAME chứ
        // không phải một bức tranh tháp.
        var fx = S * 0.52, fy = y0 + tiers.length * lv + 9;
        var fhw = 0.30 * S, fhh = fhw * 0.5;
        var fly = cc.color(255, 226, 125);
        dn.drawPoly([cc.p(fx, fy - fhh), cc.p(fx + fhw, fy),
                     cc.p(fx, fy + fhh), cc.p(fx - fhw, fy)], fly, 0, fly);
    },

    // Onet Connect Animal ───────────────────────────────────────────────
    // Màu lấy từ values/colors.xml bản gốc: ô #DADFE1 viền #1E8BC3, đường
    // nối #D24D57 (xem ON_C_* trong OnetDefs.js).
    //
    // Bắt buộc phải có ĐƯỜNG NỐI GÃY KHÚC giữa hai ô giống nhau: luật của
    // Onet là nối được bằng tối đa ba đoạn thẳng. Bỏ đường nối đi thì icon
    // này không phân biệt nổi với bất kỳ game match-3 nào trong app.
    OnetGameScene: function (dn, S, Sx, Sy) {
        _drawRoundedBg(dn, Sx, Sy, cc.color(18, 24, 30));

        var g  = S * 0.44;
        var w  = Math.round(g * 0.86);
        var rr = Math.round(w * 0.20);
        var cellBg     = cc.color(0xda, 0xdf, 0xe1);
        var cellStroke = cc.color(0x1e, 0x8b, 0xc3);
        var main       = cc.color(0x00, 0x77, 0xcc);
        var line       = cc.color(0xd2, 0x4d, 0x57);

        // Lưới 4x4, ô có viền xanh như border_icon_1_4.xml.
        var r, c;
        for (r = -1; r <= 2; r++) {
            for (c = -2; c <= 1; c++) {
                var x = (c + 0.5) * g, y = (r - 0.5) * g;
                _iconRoundRect(dn, x, y, w, w, rr, cellStroke);
                _iconRoundRect(dn, x, y, Math.round(w * 0.86), Math.round(w * 0.86),
                               Math.round(rr * 0.86), cellBg);
            }
        }

        // Hai ô cùng loại: chấm tròn xanh đậm thay cho con vật (ô icon quá
        // nhỏ để một con vật đọc ra là con vật; điều cần nói ở đây là "hai
        // ô này GIỐNG NHAU").
        var a = cc.p(-1.5 * g,  1.5 * g);
        var b = cc.p( 1.5 * g, -0.5 * g);
        dn.drawSolidCircle(a, Math.round(w * 0.26), 0, 14, main);
        dn.drawSolidCircle(b, Math.round(w * 0.26), 0, 14, main);

        // Đường nối ba đoạn, đi vòng qua chỗ trống — hình chữ Z đặc trưng.
        //
        // Đoạn ngang chạy ở 2,05g chứ không phải 2,5g: 2,5g = 120,4 mà nửa chiều
        // cao ô chỉ có 109,5, nên cả đoạn nối cùng hai chấm bo đầu nằm ngoài ô,
        // thò 13,4 px lên viền trắng. 2,05g = 98,8, vẫn cách mép trên của hàng ô
        // trên cùng (92,8) đủ để đọc ra là đi VÒNG QUA chứ không phải cắt ngang.
        var m1 = cc.p(-1.5 * g, 2.05 * g);
        var m2 = cc.p( 1.5 * g, 2.05 * g);
        dn.drawSegment(a,  m1, 2.0, line);
        dn.drawSegment(m1, m2, 2.0, line);
        dn.drawSegment(m2, b,  2.0, line);
        dn.drawSolidCircle(m1, 2.4, 0, 8, line);
        dn.drawSolidCircle(m2, 2.4, 0, 8, line);
    }
};
