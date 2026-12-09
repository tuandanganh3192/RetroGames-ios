/**
 * OnetGameLayer.js — vòng chơi của Animal Connect.
 *
 * Luật: mỗi màn một HÌNH DÁNG bàn riêng (xem ON_LEVELS trong OnetDefs.js), từ
 * 24 ô ở màn 1 tới bàn đầy 144 ô ở màn 100. Chạm hai quân cùng loại; nối được
 * bằng đường tối đa 3 đoạn / 2 lần rẽ (đường được phép đi vòng ra ngoài mép
 * bàn) thì cả hai biến mất. Dọn sạch bàn trước khi hết giờ là qua màn. Bàn hết
 * nước đi thì tự xáo lại. Mọi con số cân bằng và toàn bộ thuật toán nằm trong
 * OnetDefs.js; ở đây chỉ có cách hiển thị và cách nhận thao tác.
 *
 * MÀN NGANG: 800x500 FIXED_HEIGHT. Cao luôn 500, RỘNG đổi theo máy (667 tới
 * 1111). Không được viết sẵn 800 ở bất cứ đâu — mọi số ngang lấy từ onLayout().
 *
 * CỠ BÀN ĐỔI THEO MÀN, nên this._L phải tính LẠI trong _reset() chứ không phải
 * chỉ một lần ở ctor. Phần HUD (dải trên + cột vật phẩm bên phải) thì không phụ
 * thuộc số hàng/cột nên dựng đúng một lần — đó là lý do onLayout tách hai nhóm
 * số đo đó ra.
 *
 * SÁU chỗ trong file này là kết quả của việc đọc kỹ bẫy JSB, không phải tuỳ ý:
 *
 *  1. Đường nối vẽ bằng drawSegment, KHÔNG dùng drawSolidPoly. drawSolidPoly
 *     ném lỗi IM LẶNG trong bản release của JSB này — Two Cars đã mất xe vì nó.
 *     drawSegment còn cho luôn đầu bo tròn, đúng Cap.ROUND của bản gốc
 *     (j5/d.java:325-329).
 *
 *  2. Không có hiệu ứng mờ dần ở đâu cả. setOpacity trên cc.DrawNode và
 *     ccui.Text KHÔNG tin được trên JSB — nó im lặng không làm gì. Quân biến
 *     mất bằng cách phóng to rồi gỡ hẳn khỏi cây node.
 *
 *  3. Quân đã ăn được GỠ (removeFromParent) chứ không setVisible(false). 144
 *     node cùng lúc đã là nhiều; giữ nguyên cả 144 suốt màn thì cuối màn vẫn
 *     phải duyệt 144 node mỗi khung để vẽ đúng 4 quân còn lại.
 *
 *  4. Nền ô vẽ bằng MỘT cc.DrawNode chung, vẽ lại sau mỗi lần ăn cặp. 144
 *     DrawNode riêng là 144 lần đổi trạng thái GPU mỗi khung; một DrawNode vẽ
 *     lại 72 lần một màn thì rẻ hơn nhiều bậc.
 *
 *  5. update() chỉ có đúng try/catch gọi _updateFrame. Một ngoại lệ lọt giữa
 *     update trên JSB là mất TRẮNG mọi khung hình sau đó, và trên máy nó hiện
 *     ra y hệt "game đứng hình" chứ không có dòng báo lỗi nào.
 *
 *  6. Ô bàn cờ vẽ bằng drawPoly (đa giác lồi nên nó TÔ ĐẶC được), không phải
 *     Scale9Sprite: nền ô của bản gốc là <shape> XML chứ không phải ảnh, nên
 *     không có bitmap nào để 9-slice. drawSolidPoly thì tuyệt đối không đụng —
 *     nó ném lỗi im lặng trong bản release của JSB này.
 *
 * ═══ ĐỢT SỬA GIAO DIỆN: BÁM SÁT BẢN GỐC (#278-#283) ═══
 *
 * File này từng có cả một tầng thiết kế tự đặt — nền sáng, ô bát giác tím, đường
 * nối là tia sét xanh lơ, thanh giờ một màu đặc — và mỗi chỗ đều kèm chú thích
 * biện hộ rằng nó làm theo ẢNH QUẢNG CÁO cộng với yêu cầu cũ "thiết kế sáng".
 * Yêu cầu mới đè lên toàn bộ: "làm lại toàn bộ giao diện lobby, ingame, thanh
 * thời gian và nền ingame làm sao giống hệt bản gốc, lấy resource từ bản gốc".
 *
 * Nên giờ mỗi thứ nhìn thấy được đều truy ngược ra một file của bản gốc:
 *     nền màn chơi   layout/game_view.xml         -> @color/black
 *     ô bàn cờ       drawable/border_icon_1_4.xml -> #dadfe1 + viền #1e8bc3, vuông
 *     ô đang chọn    j5/d.java:369                -> tô đặc R.color.me #d24d57
 *     đường nối      j5/d.java:325-329            -> #d24d57, dày 5, Cap.ROUND
 *     thanh giờ      drawable/progress_bar.xml    -> gradient 3 chặng, clip từ phải
 *     nút cột phải   drawable/path_rectangle.xml  -> #353b47
 *     bảng kết màn   layout/game_view_over.xml    -> scrim #bb000000, FButton
 *     thời gian màn  i3.java:798 s(mode, level)   -> xem onLevelTime()
 *
 * Chỗ nào CỐ Ý còn lệch thì có chú thích riêng ngay tại chỗ nói rõ vì sao: màu ô
 * gợi ý, khay nền dưới bàn, và bốn đường cong thời gian của độ khó 3-4.
 *
 * ═══ 31/10: QUÂN DỒN SAU MỖI LẦN ĂN (CƠ CHẾ MÀN) ═══
 *
 * Luật dồn nằm TRỌN trong OnetDefs.js (ON_MECHS / onApplyMech). File này chỉ có
 * ba móc nhỏ, gom ở mục "quân dồn" ngay sau _popTile để đợt làm lại giao diện
 * dời đi được mà không phải lần theo luật:
 *   _slideTiles(moves)  trượt sprite theo danh sách nước đi onApplyMech trả về
 *   _afterMove()        việc PHẢI làm khi quân đã dừng: dò bế tắc -> xáo
 *   _sayMech()          biển báo luật ở đầu màn
 * Trong lúc quân trượt (ON_MOVE_SEC) chạm vào bàn và nút vật phẩm bị nuốt, MENU
 * vẫn ăn; khoá bằng mốc thời gian _moveUntil (xem _updateFrame), không bằng
 * callFunc treo trên sprite.
 */

/**
 * ═══ HUD CẮT THẲNG TỪ MOCKUP BÀN CHƠI (anh 01/11) ═══
 *
 * Anh: "thanh đếm thời gian bị kéo giãn xấu, chạy giật không mượt, chưa có đổi dần về đỏ" + "Tuyệt đối tuân thủ phải
 * làm giống hệt mockup". Mảnh HUD (nút tạm dừng, chip LV / sao / xu, tấm đồng hồ, Biển thêm icon đồng hồ) cắt từ
 * board_<t>.png bằng tools/on_hud.py -> res/Onet/on_<t>_hud.webp; chữ trong mảnh đã xoá, game vẽ lại đúng hộp chữ đo
 * trên mockup. Bảng do tool in ra — chạy lại tool thì dán lại:
 *   at.<mảnh> = tâm ở khung 889x500 (y từ DƯỚI); mảnh nằm nửa phải (sao, xu) neo mép PHẢI, còn lại neo mép trái;
 *   at.timer_x = mép trái / phải tấm đồng hồ ở khung 889 (máy rộng / hẹp hơn thì tấm dài / ngắn ra, kéo Scale9 ở cột
 *   at.timer_cap[0] px của mảnh — một cột giữa rãnh trống);
 *   at.bar = [x đầu trái thanh tính từ mép trái tấm, độ lệch y tâm thanh so với tâm tấm (dương = cao hơn), cao, dài tối
 *   đa ở khung 889, bề ngang một đầu bo] (đv).
 */
// Huy hiệu số lượt + chip giá trên nút vật phẩm, đo tay trên mockup từng thế giới (lưới 10 đv, tâm nút, y XUỐNG
// dương). bd = [dx, dy, đường kính, cao chữ]; c[i] (nút 0..2) = { p: tấm chip [dx, dy, rộng, cao] hoặc 0 (Trại /
// Kẹo: xu + số nằm thẳng trên mặt nút), c: xu [dx, dy, cao], n: số [tâm dx, dy, cao chữ] }; bdo / no = viền chữ.
var ON_BOOST_CHIP = {
    jungle: { bd: [21, 22, 26, 10.4], bdo: [40, 30, 20], no: [52, 30, 14],
              c: [{ p: [11, 33, 50, 22], c: [-3.5, 33, 19], n: [19, 33, 11] }] },
    farm:   { bd: [14.5, 23, 24, 12], bdo: [16, 82, 20], no: [16, 40, 110],
              c: [{ p: 0, c: [-12.7, 26, 16.8], n: [9.6, 26, 12.2] }, { p: 0, c: [-12.7, 26, 16.8], n: [9.6, 26, 12.2] },
                  { p: 0, c: [-12.7, 35.6, 15.6], n: [9, 35.6, 11.6] }] },
    ocean:  { bd: [15.6, 27, 28, 11.6], bdo: [52, 28, 12], no: [52, 28, 12],
              c: [{ p: [0, 33, 54, 22], c: [-14.8, 31.8, 21.4], n: [11.2, 33.3, 10.4] },
                  { p: [0, 33, 54, 22], c: [-14.8, 31.8, 21.4], n: [11.2, 33.3, 10.4] },
                  { p: [0, 36.5, 54, 22], c: [-14.8, 35.3, 21.4], n: [10.9, 37.1, 10.4] }] },
    candy:  { bd: [21, 25, 27.5, 12.7], bdo: [16, 82, 20], no: [40, 30, 110],
              c: [{ p: 0, c: [-15, 24.9, 17.4], n: [11, 24.9, 12.7] }, { p: 0, c: [-15, 24.9, 17.4], n: [11, 24.9, 12.7] },
                  { p: 0, c: [-15.3, 31.5, 15.6], n: [11, 31.5, 12.7] }] }
};

var ON_HUD_ART = {
    jungle: {
        at: { bar: [80.4, -0.3, 17.4, 259.3, 9.8], coin: [808.8, 471.9], lv: [114.0, 473.1], pause: [35.9, 472.5], star: [706.1, 472.8], timer: [441.6, 471.4], timer_cap: [522, 600], timer_x: [268.0, 615.2] },
        txt: { coin: { fill: [252, 247, 209], out: [50, 21, 6], dk: 1, ln: [[824.5, 473.7, 13.3, 22.6]] },
               lv: { fill: [253, 244, 200], out: [60, 28, 6], dk: 1, ln: [[110.5, 474.2, 12.2, 35.9]] },
               star: { fill: [251, 247, 214], out: [48, 18, 4], dk: 1, ln: [[718.0, 473.1, 13.3, 22.6]] },
               time: { fill: [252, 247, 209], out: [41, 15, 3], dk: 1, ln: [[311.1, 472.2, 16.2, 42.3]] } } },
    farm: {
        at: { bar: [77.0, 0.0, 20.3, 229.2, 11.6], coin: [826.5, 476.0], lv: [151.6, 475.4], pause: [89.1, 476.0], star: [720.6, 478.0], timer: [441.9, 474.8], timer_cap: [470, 541], timer_x: [285.3, 598.5] },
        txt: { coin: { fill: [252, 252, 251], out: [19, 4, 2], dk: 1, ln: [[838.9, 475.7, 13.9, 21.4]] },
               lv: { fill: [251, 250, 249], out: [21, 5, 1], dk: 1, ln: [[150.8, 475.7, 13.9, 30.7]] },
               star: { fill: [254, 254, 254], out: [18, 4, 1], dk: 1, ln: [[735.3, 476.6, 14.5, 21.4]] },
               time: { fill: [252, 251, 251], out: [18, 4, 1], dk: 1, ln: [[326.1, 475.4, 15.6, 41.1]] } } },
    ocean: {
        at: { bar: [5.8, 0.0, 15.6, 294.6, 9.3], clock: [224.0, 476.8], coin: [744.3, 476.6], lv: [139.8, 476.6], pause: [35.6, 476.3], star: [644.2, 476.8], timer: [429.7, 476.6], timer_cap: [437, 529], timer_x: [276.7, 582.8] },
        txt: { coin: { fill: [253, 252, 249], out: [42, 19, 7], dk: 1, ln: [[757.6, 477.1, 12.2, 18.5]] },
               lv: { fill: [251, 238, 219], out: [48, 24, 9], dk: 1, ln: [[140.1, 477.1, 11.0, 30.1]] },
               star: { fill: [253, 253, 249], out: [43, 21, 9], dk: 1, ln: [[656.6, 477.1, 12.2, 17.9]] },
               time: { fill: [252, 250, 245], out: [48, 26, 12], dk: 0, ln: [[237.3, 476.8, 16.8, 48.6]] } } },
    candy: {
        at: { bar: [79.3, -0.3, 21.4, 265.7, 12.2], coin: [820.7, 475.1], lv: [145.3, 473.4], pause: [57.9, 474.2], star: [723.5, 476.6], timer: [409.2, 474.0], timer_cap: [543, 608], timer_x: [233.2, 585.1] },
        txt: { coin: { fill: [255, 255, 255], out: [59, 16, 3], dk: 1, ln: [[835.5, 475.1, 13.9, 22.6]] },
               lv: { fill: [252, 251, 251], out: [55, 15, 2], dk: 1, ln: [[144.4, 473.4, 13.9, 31.8]] },
               star: { fill: [252, 251, 250], out: [53, 14, 3], dk: 1, ln: [[741.1, 475.4, 14.5, 21.4]] },
               time: { fill: [252, 251, 250], out: [55, 15, 2], dk: 1, ln: [[272.9, 474.0, 15.0, 39.9]] } } }
};

// Bộ UI Codex (tools/on_kit.py): groove = rãnh tối trong khung đồng hồ bh_timer [trái, trên, phải, dưới) px -
// ruột thanh giờ nằm lọt trong rãnh (không tràn lên viền gỗ khi đầy); title = điểm neo [x, y] = tâm ruột vàng của
// ảnh tiêu đề on_pi_t_* (bỏ khối 3D dưới chân) -> đặt đúng tâm ruột biển tên; col = cột vật phẩm bh_col [đáy khay
// xu, bề dày viền đáy] px -> 3 nút cao bằng nhau, khe đều; plank = tâm dọc mặt biển tên khung popup (px từ mép trên) ->
// tiêu đề hộp thoại / MENU (onPlankY); dot = chấm đỏ nút DAILY / TASKS (đv lệch tâm nút, góc trên phải icon);
// btn = nút sảnh Codex vẽ to hơn hai nút kia: [hệ số co, tâm y mới đv] (anh 05/11 "button daily size ngang với task và
// shop ... biển và candy button to ra bất thường"): thân DAILY Biển 69,5 đv / Kẹo 68,3 đv, TASKS / SHOP ~56 / ~58 đv ->
// co cho thân cao bằng trung bình hai nút kia, tâm thân về cùng đường với chúng (44,7 / 45,0 đv)
var ON_KIT_ART = {
    jungle: { groove: [22, 12, 521, 52], col: [96, 22], plank: 55.5, dot: { daily: [-28.2, 22.8], tasks: [-33.4, 16.4] },
              title: { daily: [0.500, 0.540], shop: [0.498, 0.548], tasks: [0.501, 0.545] } },
    farm: { groove: [20, 11, 525, 54], col: [90, 21], plank: 65.5, dot: { daily: [-13.4, 21.9], tasks: [-20.2, 18.5] },
              title: { daily: [0.500, 0.540], shop: [0.498, 0.548], tasks: [0.501, 0.545] } },
    ocean: { groove: [21, 13, 451, 51], col: [99, 19], plank: 61.0, dot: { daily: [-35.7, 39.9], tasks: [-27.5, 15.9] },
             btn: { daily: [0.804, 44.17] },
              title: { daily: [0.500, 0.555], shop: [0.500, 0.579], tasks: [0.500, 0.553] } },
    candy: { groove: [18, 12, 453, 52], col: [94, 19], plank: 51.5, dot: { daily: [-13.9, 23.2], tasks: [-14.8, 14.0] },
             btn: { daily: [0.852, 44.69] },
              title: { daily: [0.500, 0.540], shop: [0.498, 0.548], tasks: [0.501, 0.545] } }
};

// HUD bàn theo mockup onet_themes.png (tools/on_bhud.py, atlas on_<t>_bh, mảnh 1,728 px / đv). Xem _buildHUD.
var ON_BH_K = 1.728;
var ON_BH_ART = {
    jungle: {
        at: { bar: [399.6, 631.1, 46.6, 20.3], bt_hint: [53.0, 75.8, 85.1, 83.9], bt_shuffle: [53.0, 171.3, 86.2, 97.2], bt_time: [52.7, 278.9, 86.8, 103.6], col: [15.3, 79.9, 105.3, 388.3], colart: [330.4, 52.1], lv: [259.8, 46.9], pause: [198.5, 46.0], sign: [81.9, 45.7], star: [92.0, 44.6], timer: [473.7, 46.6] },
        txt: { bt_hint: [[0.0, 46.3, 8.1, 7.5], [0.9, 66.0, 11.6, 55.6]], bt_shuffle: [[0.6, 57.9, 11.6, 61.9], [11.3, 79.9, 12.7, 18.5]], bt_time: [[1.2, 63.7, 13.9, 40.5], [11.3, 86.5, 12.2, 20.3]], coin: [69.6, 33.2, 13.9, 21.4], lv: [264.8, 46.9, 15.0, 33.6], star: [74.9, 46.6, 14.5, 20.8], time: [357.9, 46.9, 15.0, 40.5] } },
    farm: {
        at: { bar: [397.6, 627.3, 46.6, 20.3], bt_hint: [53.0, 67.7, 85.1, 83.9], bt_shuffle: [52.7, 163.2, 86.8, 97.2], bt_time: [52.7, 270.3, 86.8, 103.6], col: [17.9, 87.4, 105.3, 379.6], colart: [336.8, 49.2], lv: [263.6, 46.9], pause: [198.5, 45.4], sign: [86.8, 42.2], star: [96.6, 45.1], timer: [470.2, 46.9] },
        txt: { bt_hint: [[0.0, 46.6, 7.5, 7.5], [0.6, 66.0, 11.6, 56.1]], bt_shuffle: [[0.6, 57.9, 11.6, 61.3], [11.3, 79.3, 12.7, 19.1]], bt_time: [[0.9, 63.9, 13.3, 41.1], [10.4, 86.5, 12.2, 19.7]], coin: [68.0, 30.6, 13.9, 22.0], lv: [262.4, 46.9, 15.0, 33.0], star: [78.1, 46.3, 13.9, 20.8], time: [353.9, 46.9, 15.0, 41.1] } },
    ocean: {
        at: { bar: [394.4, 584.8, 47.5, 20.8], bt_hint: [51.8, 75.8, 83.9, 83.9], bt_shuffle: [52.1, 171.3, 85.6, 96.6], bt_time: [51.8, 278.4, 85.1, 103.0], col: [15.3, 80.4, 104.2, 387.2], colart: [350.7, 50.3], lv: [261.9, 48.0], pause: [195.9, 47.5], sign: [84.2, 50.3], star: [91.7, 47.2], timer: [448.5, 47.7] },
        txt: { bt_hint: [[0.0, 46.6, 7.5, 7.5], [0.9, 66.0, 11.6, 55.6]], bt_shuffle: [[0.3, 57.6, 12.2, 60.8], [11.0, 79.3, 12.7, 18.5]], bt_time: [[0.9, 63.1, 13.9, 40.5], [10.4, 85.9, 12.2, 20.3]], coin: [67.7, 32.4, 13.9, 20.8], lv: [261.0, 48.0, 15.0, 33.0], star: [74.9, 48.0, 13.9, 20.8], time: [353.0, 48.0, 15.0, 39.9] } },
    candy: {
        at: { bar: [393.5, 581.6, 47.2, 20.3], bt_hint: [52.7, 67.1, 84.5, 83.9], bt_shuffle: [52.7, 162.6, 86.8, 97.2], bt_time: [52.4, 269.7, 86.2, 103.6], col: [16.8, 88.5, 105.3, 379.1], colart: [305.6, 50.9], lv: [260.7, 48.0], pause: [195.9, 47.2], sign: [92.0, 51.5], star: [94.6, 46.0], timer: [445.0, 47.7] },
        txt: { bt_hint: [[-0.3, 46.6, 7.5, 7.5], [0.6, 66.0, 11.6, 55.6]], bt_shuffle: [[0.3, 57.9, 11.6, 60.8], [10.7, 79.3, 12.7, 19.1]], bt_time: [[0.3, 63.7, 13.9, 40.5], [9.8, 86.5, 12.2, 19.1]], coin: [68.2, 32.4, 13.9, 21.4], lv: [259.8, 47.5, 15.0, 32.4], star: [77.0, 47.7, 14.5, 20.8], time: [350.1, 48.0, 15.0, 40.5] } }
};

// Bảng thắng / thua / hồi sinh theo mẫu anh chọn 01/11 (tools/on_endpop.py, demo Codex gen11 thắng + gen12 thua có
// x2 / hồi sinh đủ 4 thế giới): đv quanh tâm màn. Ô chữ [x, y, cao chữ hoa, bề ngang tự nhiên của Lilita ở cỡ đó].
var ON_PE_K = 1536 / 889;          // px tấm Codex (on_pe, on_<t>_pe_*) / đv
// Bán kính cung biển tên bảng THẮNG (đv) - chữ "LEVEL n CLEAR!" uốn theo (anh 02/11). Rừng: đo trên on_jungle_pe_win,
// đường giữa mặt gỗ (trung bình mép trên / dưới, x 380-860 px) fit parabol -> R ~ 1100 đv (anh 05/11: chữ cong hơn
// biển nhìn như lỗi). Thế giới khác: chữ thẳng.
var ON_END_ARC = { jungle: 1100 };
// Bề ngang (texel RT) mỗi dải của tiêu đề cong một nhãn (_eArcRT): hẹp thì khe ở mép chữ nhỏ, nhiều sprite hơn
var ON_ARC_STRIP = 3;
// Ô SCORE bảng thắng thu thêm mép (đv) cho khỏi đè tay linh vật (Rừng: tay khỉ - anh 02/11 "slot đè lên tay khỉ")
var ON_END_TRIM = { jungle: 16 };
// tag hành động nháy thanh giờ 10 giây cuối (_barPulse); 77 = rung bảng kết màn (_eShake)
var ON_BAR_PULSE_TAG = 78;
// Ô LV topbar (_placeLv): viền gỗ mỗi bên (đv; đo trên on_<t>_bh_lv 4 thế giới: 6,9-8,1) + khe tới mép chữ (đv)
var ON_LV_PAD = 8;
var ON_LV_GAP = 3.5;
var ON_END_ART = {
    ink: { coinL: [[251, 250, 251], [55, 9, 3], 0.16], coinW: [[52, 12, 1], null, 0], dark: [[54, 12, 1], null, 0], tGive: [[250, 249, 249], [68, 11, 3], 0.13], tHome: [[251, 250, 252], [2, 27, 129], 0.15], tNext: [[251, 251, 250], [3, 45, 4], 0.15], tRetry: [[249, 250, 248], [3, 47, 3], 0.15], tWatch: [[248, 250, 249], [4, 63, 4], 0.15], tX2: [[251, 249, 250], [67, 7, 2], 0.15] },
    jungle: {
        win: { bnext: [133.1, -165.6, 233.8, 72.9], box: [86.8, -16.8, 231.5, 64.8], bx2: [-99.8, -165.6, 219.4, 74.1], coin: [38.5, -78.2, 64.2, 63.7], f: [-1.2, -6.4, 585.7, 448], st1: [-1.4, 56.7, 71.2, 66], st2: [75, 58.1, 70, 66.6], st3: [150.5, 55.5, 68.3, 66], tCoin: [121.3, -77.9, 33.3, 85.2], tLab: [83.3, 5.7, 15.9, 65], tNext: [135.4, -164.5, 25.3, 180.7], tNum: [85.6, -24.6, 33.3, 82.9], tX2: [-68.4, -165.1, 19.4, 114.2], title: [59.5, 143.1, 33.7, 302.4] },
        lose: { bhome: [142.7, -132.6, 158, 67.1], boxp: [-32.1, 26.9, 145.3, 73.5], boxs: [126.2, 26.9, 144.7, 73.5], bretry: [-26.6, -132.3, 171.3, 67.7], bx2: [125.9, -48.1, 154.5, 59], coin: [-60.2, -48.6, 59, 60.2], f: [-8.4, -6.7, 579.4, 403.4], tCoin: [5, -47.7, 26.4, 66.1], tHome: [143.1, -131.7, 23.2, 90.3], tPLab: [-32.4, 46.6, 14, 55.2], tPNum: [-32.1, 16.4, 23.7, 92], tRetry: [-25.4, -131.9, 26.1, 103.4], tSLab: [126.3, 46, 15.1, 61.7], tSNum: [127.6, 16.3, 25.7, 80.4], tX2: [151.8, -47.9, 15.5, 91.3], title: [42.9, 129.3, 41.3, 234.4] },
        rev: { bgive: [143.2, -132.3, 155.7, 67.7], boxr: [47.2, 17.9, 303.9, 91.4], bwatch: [-27.2, -132.3, 172.5, 68.9], f: [-9.3, -5.5, 578.8, 401.1], tGive: [143.2, -131.6, 20.6, 105.2], tNote: [57, -48.7, 12.6, 271], tRev: [84.5, 16.9, 48.4, 155.6], tWatch: [-3.1, -131.3, 17.9, 83.9], title: [43.1, 129.3, 41.3, 234.8] },
        title: [[254, 231, 121], [28, 1, 0], 0.2]
    },
    farm: {
        win: { bnext: [133.7, -165.6, 233.8, 72.9], box: [86.8, -15.1, 231.5, 64.8], bx2: [-99.8, -165.6, 219.4, 74.1], coin: [38.8, -77.9, 63.7, 64.2], f: [-1.4, -12.2, 579.4, 427.1], st1: [-1.2, 56.7, 71.8, 66], st2: [75, 58.1, 70, 66.6], st3: [150.5, 55.5, 68.3, 64.8], tCoin: [121.5, -77.6, 33.3, 85.2], tLab: [83.5, 6, 15.9, 65], tNext: [135.6, -164.2, 25.3, 180.7], tNum: [85.8, -24.3, 33.3, 82.9], tX2: [-68.3, -164.8, 19.4, 114.2], title: [60.4, 143.1, 33.6, 301.9] },
        lose: { bhome: [142.7, -132.6, 158, 67.1], boxp: [-32.1, 26.9, 145.3, 73.5], boxs: [126.2, 26.9, 144.7, 73.5], bretry: [-26.6, -132.6, 171.3, 68.3], bx2: [123, -47.8, 155.7, 59.6], coin: [-56.7, -47.5, 56.7, 59], f: [-9.5, -16.8, 608.3, 413.2], tCoin: [5.4, -47.5, 26.4, 66.2], tHome: [142.4, -131.6, 23.2, 90.4], tPLab: [-31.7, 46.9, 14, 55.3], tPNum: [-31.4, 16.6, 23.7, 92.1], tRetry: [-24.7, -131.8, 26.1, 103.5], tSLab: [125.8, 46.3, 15.1, 61.8], tSNum: [127.1, 16.5, 25.7, 80.5], tX2: [151.1, -47.7, 15.5, 91.4], title: [43.3, 130.3, 41.6, 236.4] },
        rev: { bgive: [143.8, -132.3, 155.7, 67.7], boxr: [47.2, 17.9, 303.9, 91.4], bwatch: [-27.2, -132.3, 172.5, 68.9], f: [-9, -16.8, 607.1, 413.2], tGive: [143.5, -131.6, 20.6, 105.2], tNote: [57.2, -48.7, 12.6, 271], tRev: [84.7, 16.9, 48.4, 155.6], tWatch: [-3, -131.3, 17.9, 83.9], title: [43.4, 129.7, 41.6, 236.6] },
        title: [[254, 228, 118], [35, 0, 0], 0.2]
    },
    ocean: {
        win: { bnext: [133.7, -165.6, 233.8, 74.1], box: [89.7, -16.2, 231.5, 64.8], bx2: [-99.8, -165.6, 219.4, 74.1], coin: [38.8, -77.9, 64.8, 64.2], f: [0, -2.9, 584.6, 423.7], st1: [-1.4, 57, 71.2, 66.6], st2: [75, 58.1, 70, 67.7], st3: [150.5, 55.8, 68.3, 65.4], tCoin: [122, -77.7, 33.3, 85.3], tLab: [83.9, 6, 15.9, 65.1], tNext: [136.1, -164.5, 25.3, 181], tNum: [86.2, -24.4, 33.3, 83], tX2: [-68.1, -165.1, 19.4, 114.4], title: [60.1, 142.5, 33.7, 302.4] },
        lose: { bhome: [144.1, -132.6, 159.7, 67.1], boxp: [-32.1, 26.9, 145.3, 73.5], boxs: [126.2, 26.9, 144.7, 73.5], bretry: [-24.9, -133.1, 174.8, 69.5], bx2: [124.4, -48.1, 154, 59], coin: [-53.2, -49.8, 59, 60.2], f: [-16.5, -8.1, 588.6, 406.3], tCoin: [6.8, -48, 26.5, 66.3], tHome: [143.7, -132.3, 23.3, 90.6], tPLab: [-30.3, 46.5, 14, 55.4], tPNum: [-30, 16.3, 23.8, 92.3], tRetry: [-23.4, -132.5, 26.2, 103.7], tSLab: [127, 45.9, 15.1, 61.9], tSNum: [128.3, 16.2, 25.8, 80.6], tX2: [152.3, -48.2, 15.5, 91.6], title: [44.5, 124, 40.4, 229.6] },
        rev: { bgive: [143.8, -132.9, 153.4, 65.4], boxr: [47.2, 17.9, 303.9, 91.4], bwatch: [-21.4, -134.6, 174.8, 70], f: [-16.5, -8.1, 588.6, 407.5], tGive: [144.6, -132.9, 20.7, 105.9], tNote: [59.1, -49.5, 12.7, 272.7], tRev: [86.4, 16.6, 48.7, 156.6], tWatch: [-0.5, -132.6, 18, 84.4], title: [44.5, 125.1, 40.4, 229.6] },
        title: [[254, 228, 117], [13, 2, 1], 0.2]
    },
    candy: {
        win: { bnext: [133.7, -165.6, 233.8, 72.9], box: [84.5, -16.2, 231.5, 64.8], bx2: [-99.8, -165.9, 219.4, 74.7], coin: [38.8, -78.2, 64.8, 64.8], f: [15.6, 5.2, 529, 397], st1: [-1.2, 57, 71.8, 66.6], st2: [75.2, 57.8, 70.6, 67.1], st3: [150.5, 55.5, 68.3, 64.8], tCoin: [121.2, -77.9, 33.3, 85.3], tLab: [83.2, 5.8, 15.9, 65.1], tNext: [135.2, -164.6, 25.3, 180.9], tNum: [85.5, -24.5, 33.3, 83], tX2: [-68.5, -165.2, 19.4, 114.3], title: [59.7, 141.9, 33.7, 302.9] },
        lose: { bhome: [142.7, -132.3, 158, 67.7], boxp: [-32.1, 26.9, 145.3, 73.5], boxs: [126.2, 26.9, 144.7, 73.5], bretry: [-26.6, -132.3, 171.3, 68.9], bx2: [125.9, -47.8, 154.5, 58.5], coin: [-56.1, -48.4, 56.7, 59.6], f: [-4.6, -3.5, 576.5, 382], tCoin: [5.9, -47.6, 26.4, 66.1], tHome: [143.2, -131.5, 23.2, 90.3], tPLab: [-31.2, 46.7, 14, 55.2], tPNum: [-30.9, 16.5, 23.7, 92], tRetry: [-24.3, -131.7, 26.1, 103.4], tSLab: [126.5, 46.1, 15.1, 61.7], tSNum: [127.8, 16.4, 25.7, 80.4], tX2: [151.8, -47.8, 15.5, 91.3], title: [44.2, 126.7, 40.7, 231.2] },
        rev: { bgive: [142.7, -132.6, 155.7, 67.1], boxr: [47.2, 17.9, 303.9, 91.4], bwatch: [-26.9, -132.6, 173.1, 68.3], f: [-4.3, -3.2, 575.9, 381.4], tGive: [143.1, -131.8, 20.6, 105.3], tNote: [56.9, -48.9, 12.6, 271.1], tRev: [84.4, 16.7, 48.4, 155.7], tWatch: [-3.1, -131.5, 17.9, 83.9], title: [44.2, 126.1, 40.7, 231.3] },
        title: [[253, 226, 116], [35, 1, 0], 0.2]
    }
};

var OnetGameLayer = cc.Layer.extend({

    ctor: function (mode, level) {
        this._super();

        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._uiFont = ON_FONT;             // popup dùng chung (Popups.js) đọc font này
        this._popupTheme = onPopupTheme(true);

        this._mode = mode || 1;
        this._level = level || 1;

        // Bố cục tạm theo cỡ bàn của MÀN ĐẦU TIÊN. _reset() tính lại mỗi màn —
        // ở đây chỉ cần đủ để _buildHUD() biết dải trên và cột phải nằm đâu, mà
        // hai thứ đó không phụ thuộc số hàng/cột.
        // Chiều cao banner ĐANG hiện, theo đơn vị thiết kế. Hỏi ngay ở ctor chứ
        // không chờ callback của attachBanner: vào màn khi quảng cáo đã nạp sẵn
        // thì bàn phải chừa chỗ từ khung hình ĐẦU TIÊN, không thì người chơi thấy
        // bàn nhảy một cái ngay sau khi vào.
        // Anh 02/11: "không hiện banner in game, để full không gian bàn chơi" -> chiều cao banner luôn 0 (onLayout,
        // bảng kết màn không chừa đáy) và onEnter TẮT banner như sảnh.
        this._bannerH = 0;

        var def0 = onLevelDef(this._level, this._mode);
        this._L = onLayout(this._W, this._H, def0.rows, def0.cols, this._bannerH);

        this._ready = false;
        this._state = 'play';
        this._errCount = 0;
        this._hit = [];
        this._pauseNode = null;     // bảng tạm dừng, dựng lười lúc bấm PAUSE
        this._pauseHit = [];
        // ═══ BIA MỘ CHO CALLBACK BẤT ĐỒNG BỘ ═══
        //
        // Lớp chơi này có BA đường callback quay về sau khi nó có thể đã chết:
        //   1. ONAssets.preload  — (nay đồng bộ, giữ chốt phòng khi đổi lại bất đồng bộ).
        //   2. CasualAds._playRevive — quảng cáo hồi sinh chạy 15-30 giây.
        //   3. CasualAds.roundEnded — quảng cáo chèn ở bảng kết màn.
        // Cả ba đều kết thúc bằng việc vẽ lại HUD (cc.DrawNode) hoặc dựng lại bàn,
        // tức đều đâm vào bộ nhớ đã giải phóng nếu layer đã rời scene. Đây là
        // nghi phạm số một của cú sập GLThread đã bắt được ở bản soak trước.
        this._dead = false;

        var self = this;
        // Nạp bộ ảnh của thế giới chứa màn này (đồng bộ — xem onSkinUse) rồi dựng.
        ONAssets.preload(function () {
            if (self._dead) return;
            OnetSoundEngine.init();
            self._build();
            self._reset();
            self._ready = true;
        }, this._level);

        this.scheduleUpdate();
        return true;
    },

    /**
     * ═══ BANNER NEO DƯỚI — NGOẠI LỆ CÓ LÝ DO ═══
     *
     * Chú thích ở CasualAds.attachBanner nói neo DƯỚI phải có lý do riêng, vì với
     * game casual màn DỌC thì mép dưới là chỗ ngón tay và chỗ để nút. Màn này
     * NGANG và bố cục hoàn toàn khác:
     *   - nút bấm dồn hết vào dải HUD trên cùng và CỘT PHẢI (HINT/SHUFFLE/+30s);
     *   - dải dưới chỉ có mép khay, không có nút nào;
     *   - neo TRÊN thì banner đè thẳng lên dải HUD — nơi có nút MENU, chữ LEVEL,
     *     thanh giờ và điểm, tức che mất mọi thứ người chơi cần đọc.
     * Chủ dự án cũng yêu cầu thẳng: "để khu chơi nhỏ hơn 1 chút để có thể show
     * banner bên dưới".
     *
     * Chỗ chừa ra do onLayout(..., bot) lo; ở đây chỉ nhận con số và dựng lại.
     *
     * SẢNH thì KHÔNG có banner — xem OnetLobby.onEnter, nó gọi hideBanner(). Lý
     * do: hàng liên kết DAILY/TASKS/SHOP của sảnh nằm sát đáy, mà
     * detachBanner CHỈ gỡ listener chứ không tắt banner, nên thoát ván về sảnh là
     * banner còn nguyên và đè lên đúng hàng đó.
     */
    onEnter: function () {
        this._super();
        // Anh 02/11: bàn chơi KHÔNG banner (full chỗ cho bàn) - tắt banner nếu màn khác còn để lại; không attachBanner
        // nên _bannerH đứng 0 và _relayout không bao giờ chạy vì banner.
        try {
            if (cc.sys.isNative && typeof MyGameAds !== 'undefined') MyGameAds.getInstance().hideBanner();
        } catch (ex) {}
    },

    onExit: function () {
        // Cắm bia mộ TRƯỚC khi gọi _super: _super mới là chỗ thật sự tháo layer
        // ra khỏi scene, nên đặt sau là để hở một khe.
        this._dead = true;
        CasualAds.detachBanner(this);
        OnetSoundEngine.stopAll();
        this._super();
    },
    /**
     * Dựng lại toàn bộ bố cục theo chiều cao banner mới, GIỮ NGUYÊN ván đang chơi.
     *
     * Quảng cáo thường về sau khi màn đã dựng xong 1-3 giây, nên đường này gần như luôn chạy giữa ván. Tuyệt đối
     * KHÔNG gọi _reset() ở đây: _reset chia lại bàn, tức người chơi đang ăn dở màn thì mất trắng. Bàn dựng lại bằng
     * _spawnAll() (đọc thẳng this._board) nên tự ra đúng thế hiện tại.
     */
    _relayout: function () {
        if (this._dead || !this._ready || !this._board) return;

        this._L = onLayout(this._W, this._H, this._def.rows, this._def.cols, this._bannerH);
        ONAssets.setCell(this._L.cell);

        this._spawnAll();
        this._buildHUD();
        this._refreshHUD();
        this._drawBar();
        this._redrawCells(true);
        this._lineDn.clear();      // đường nối cũ vẽ theo lưới cũ, để lại là lệch

        // Bảng tạm dừng đang mở thì vẽ lại theo cỡ mới. _setPause(true) chỉ chạy khi state là 'play'.
        if (this._state === 'pause') { this._state = 'play'; this._setPause(true); }
        // Bảng kết màn / hồi sinh đang mở: vẽ lại để đáy bảng lọt trên banner mới.
        if (this._over && this._over.isVisible() && this._overKind) this._drawOverlay();
    },

    // ── dựng phần tĩnh ──────────────────────────────────────────────

    /**
     * ═══ RESKIN: NỀN CẢNH CỦA THẾ GIỚI THAY NỀN ĐEN ═══
     * Mockup anh duyệt (31/10) đặt bàn trong khung gỗ / đá / kẹo trên nền cảnh của thế giới. Nền đen + ô #dadfe1 bám
     * bản gốc trước đây nằm trong lịch sử git.
     *
     * Thứ tự z cố định: nền -20 < khung 0 < quân 2 < vệt chọn 3 < đường nối 4 < HUD 6..8 < biển báo 9.
     */
    _build: function () {
        this._theme = onSkinTheme();
        this._bg = onBgSprite('bgb', this._W, this._H);
        this.addChild(this._bg, -20);

        this._frameNode = new cc.Node(); this.addChild(this._frameNode, 0);
        this._tiles   = new cc.Node();     this.addChild(this._tiles, 2);
        this._markNode = new cc.Node();    this.addChild(this._markNode, 3);
        this._lineDn  = new cc.DrawNode(); this.addChild(this._lineDn, 4);

        this._ui    = new cc.Node(); this.addChild(this._ui, 6);
        this._uiTxt = new cc.Node(); this.addChild(this._uiTxt, 7);
        this._uiIco = new cc.Node(); this.addChild(this._uiIco, 8);

        this._buildHUD();
        this._initInput();
    },

    /**
     * Đổi thế giới giữa phiên (qua màn 25 / 50 / 75): nạp bộ ảnh mới, thay nền, dựng lại HUD + khung, bỏ bảng kết màn
     * và bảng MENU đã dựng bằng ảnh thế giới cũ (chúng dựng lười lại khi cần).
     */
    _reskin: function () {
        onSkinUse(this._theme);
        if (this._bg) this._bg.removeFromParent(true);
        this._bg = onBgSprite('bgb', this._W, this._H);
        this.addChild(this._bg, -20);
        if (this._over) { this._over.removeFromParent(true); this._over = null; }
        if (this._pauseNode) { this._pauseNode.removeFromParent(true); this._pauseNode = null; }
        this._markNode.removeAllChildren();
        this._marks = null;
        this._buildHUD();
    },

    /**
     * HUD + khung bàn + cột vật phẩm, theo mockup (W = 889, H = 500): dải trên tâm y 474 — nút tạm dừng (36), huy hiệu
     * LV (114), đồng hồ + thanh giờ giữa, chip sao và chip coin neo mép phải; cột phải rộng 82 sát mép, ba nút tròn.
     * Dựng MỘT LẦN mỗi lần đổi bố cục (banner về / đổi thế giới); về sau chỉ đổi chuỗi và phần trăm thanh giờ.
     * Gọi lại được: ba dòng removeAllChildren đầu hàm là bắt buộc (không thì mỗi lần banner đổi lại chồng thêm một bộ).
     */
    _buildHUD: function () {
        var L = this._L, W = this._W, H = this._H, i;
        this._ui.removeAllChildren();
        this._uiTxt.removeAllChildren();
        this._uiIco.removeAllChildren();
        this._hit = [];

        // ── topbar theo mockup onet_themes.png (ON_BH_ART, tools/on_bhud.py): biển tên thế giới, nút dừng, biển LV, tấm
        // đồng hồ (trái, neo mép trái màn như mockup). Chip sao của mockup KHÔNG hiện (anh 01/11 tối "chỉ có coin vàng
        // chứ ko có sao"): tấm đồng hồ dài tới chỗ mép phải chip sao. Toạ độ ON_BH_ART: x từ mép trái (phải: 'r'), y
        // từ mép trên, đv.
        var self = this, th = onSkinTheme(), BA = ON_BH_ART[th] || ON_BH_ART.jungle, at = BA.at, T = BA.txt;
        var OT = ON_HUD_ART[th].txt;                     // màu chữ / viền (đo trên mockup bàn cũ, cùng tông)
        OnetSoundEngine.music(th);        // bài của thế giới (đổi thế giới giữa phiên -> _reskin -> đây)
        var Y = function (y) { return H - y; };
        var bf = function (name) {
            var f = cc.spriteFrameCache.getSpriteFrame('on_' + th + '_bh_' + name);
            if (!f) cc.log('Onet: thieu frame ' + th + '_bh_' + name);
            return f;
        };
        var bp = function (name, x, y, parent, z) {
            var f = bf(name), sp = f ? new cc.Sprite(f) : new cc.Sprite();
            sp.setScale(1 / ON_BH_K);
            sp.setPosition(x, y);
            (parent || self._ui).addChild(sp, z || 0);
            return sp;
        };
        // chữ: tâm (cx, cy) màn, cao chữ hoa cap (đv), màu chữ / viền st = { fill, out }
        var htxt = function (str, st, cap, cx, cy, maxW, parent) {
            var t = onTxt(str, Math.max(9, Math.round(cap / ON_CAP_K)), st.fill, Math.max(2, Math.round(cap * 0.18)),
                          st.out);
            t.setPosition(cx, cy);
            t._maxW = maxW || 0;
            (parent || self._uiTxt).addChild(t);
            return t;
        };

        bp('sign', at.sign[0], Y(at.sign[1]));
        var pz = bp('pause', at.pause[0], Y(at.pause[1]));
        var pr = pz.getContentSize().width / ON_BH_K / 2;
        this._hit.push({ x: at.pause[0] - pr - 8, y: Y(at.pause[1]) - pr - 8, w: 2 * pr + 16, h: 2 * pr + 16,
                         act: 'pause' });
        // ô LV: Scale9 ngang (hai đầu bo giữ nguyên, kéo dải giữa) - chữ dài hơn ô thì ô DÀI sang phải (mép trái đứng
        // yên, tối đa tới sát tấm đồng hồ) thay vì ép chữ (anh 02/11: "Slot level khi level > 10 bị tràn, tự động kéo
        // dài slot ra"); xem _placeLv
        var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : cc.Scale9Sprite;
        var lvf = bf('lv'), lvc;
        if (lvf && S9) {
            var lr = lvf.getOriginalSize(), lcx = Math.floor(lr.width * 0.4);
            lvc = new S9(lvf);
            lvc.setCapInsets(cc.rect(lcx, 1, Math.max(1, lr.width - 2 * lcx), Math.max(1, lr.height - 2)));
            lvc.setContentSize(cc.size(lr.width, lr.height));
            lvc.setScale(1 / ON_BH_K);
            lvc.setPosition(at.lv[0], Y(at.lv[1]));
            this._ui.addChild(lvc);
        } else lvc = bp('lv', at.lv[0], Y(at.lv[1]));
        var lw0 = lvc.getContentSize().width / ON_BH_K;
        this._lvGold = null;
        this._lvLbl = htxt('LV 1', OT.lv, T.lv[2], T.lv[0], Y(T.lv[1]), lw0 - 16);
        this._lvChip = lvf && S9 ? { sp: lvc, l: at.lv[0] - lw0 / 2, w0: lw0, w: lw0, max: lw0, dx: T.lv[0] - at.lv[0],
                                     h: lvc.getContentSize().height, ow: Math.max(2, Math.round(T.lv[2] * 0.18)) } : null;

        // tấm đồng hồ: mép trái như mockup, mép phải = mép phải chip sao (neo mép phải màn) -> kéo Scale9 ở một cột giữa
        // rãnh (đầu tròn + chỗ chữ giờ giữ nguyên)
        var tf = bf('timer');
        var tr = tf ? tf.getOriginalSize() : cc.size(1, 1), tw0 = tr.width / ON_BH_K;
        var sf = bf('star'), sw = sf ? sf.getOriginalSize().width / ON_BH_K : 100;
        var tl = at.timer[0] - tw0 / 2, tR = W - (at.star[0] - sw / 2);
        var tw = Math.max(tw0 * 0.8, tR - tl), tcy = Y(at.timer[1]);
        if (this._lvChip) this._lvChip.max = Math.max(lw0, tl - 3 - this._lvChip.l);     // ô LV dài tối đa tới sát tấm đồng hồ
        if (tf && S9) {
            var tp = new S9(tf), cx0 = Math.round(tr.width * 0.62);
            tp.setCapInsets(cc.rect(cx0, 1, 2, Math.max(1, tr.height - 2)));
            tp.setContentSize(cc.size(tw * ON_BH_K, tr.height));
            tp.setScale(1 / ON_BH_K);
            tp.setPosition(tl + tw / 2, tcy);
            this._ui.addChild(tp);
        }
        this._timeLbl = htxt('0:00', OT.time, T.time[2], T.time[0], Y(T.time[1]));
        this._scoreLbl = null;

        // Thanh giờ: viên nang xanh của mockup bàn cũ = 3 khúc (đầu trái, cột giữa kéo ngang, đầu phải) x 3 màu (xanh /
        // vàng / đỏ), co cho cao đúng ruột thanh của mockup mới (at.bar[3]); dài tối đa = tới mép phải rãnh (tấm đồng hồ
        // dãn thì rãnh dài theo). Mỗi KHUNG chỉ dời / co ngang các sprite này (_drawFill).
        var BB = at.bar, bx0 = BB[0], bcy = Y(BB[2]), bh = BB[3];
        var bmax = (tl + tw - (tl + tw0 - BB[1])) - bx0;
        var G = ON_KIT_ART[th] && ON_KIT_ART[th].groove;
        if (G && tf) {
            // bộ Codex: đầu phải ruột cách mép phải rãnh 3 px, viên nang cách mép trên / dưới rãnh ~3 px, tâm dọc = tâm
            // rãnh (anh 01/11 "thanh progress trong game nham nhở": ruột đầy tràn lên viền gỗ bên phải, chạm đáy rãnh)
            bmax = tl + tw - (tr.width - G[2] + 3) / ON_BH_K - bx0;
            bh = (G[3] - G[1] - 4) / ON_BH_K;     // khúc fl/fm/fr: viên nang cao đủ khúc trừ 1 px mỗi bên
            bcy = tcy - ((G[1] + G[3]) / 2 - tr.height / 2) / ON_BH_K;
        }
        var hf = cc.spriteFrameCache.getSpriteFrame('on_' + th + '_hud_fl_g');
        var fh = hf ? hf.getOriginalSize().height / ON_LB_K : bh;
        var bs = (bh / fh) / ON_LB_K;
        var hfw = hf ? hf.getOriginalSize().width * bs : 8;
        var hr = cc.spriteFrameCache.getSpriteFrame('on_' + th + '_hud_fr_g');
        var hrw = hr ? hr.getOriginalSize().width * bs : hfw;
        this._bar = { x0: bx0, max: Math.max(hfw + hrw, bmax), cap: hfw, capR: hrw, col: [], w: -1, s: bs };
        var COL = ['g', 'y', 'r'];
        var rc = function (name) {         // ô khung trong texture (cắt khúc đầu); khung xoay thì thôi không cắt
            var f = cc.spriteFrameCache.getSpriteFrame('on_' + th + '_hud_' + name);
            return (f && !(f.isRotated && f.isRotated())) ? f.getRect() : null;
        };
        // 9 khúc ruột nằm chung một node truyền độ mờ xuống con (cascade): nháy 10 giây cuối = fadeTo trên node này,
        // _drawFill vẫn tự đặt độ mờ từng khúc (pha màu xanh / vàng / đỏ) không giẫm lên nhau
        this._barNode = new cc.Node();
        this._barNode.setCascadeOpacityEnabled(true);
        this._ui.addChild(this._barNode, 1);
        var hp = function (name, x, y) {
            var f = cc.spriteFrameCache.getSpriteFrame('on_' + th + '_hud_' + name);
            if (!f) cc.log('Onet: thieu frame ' + th + '_hud_' + name);
            var sp = f ? new cc.Sprite(f) : new cc.Sprite();
            sp.setScale(bs);
            sp.setAnchorPoint(cc.p(0, 0.5));
            sp.setPosition(x, y);
            self._barNode.addChild(sp);
            return sp;
        };
        for (i = 2; i >= 0; i--) {
            var part = { l: hp('fl_' + COL[i], bx0, bcy), m: hp('fm_' + COL[i], bx0 + hfw, bcy), r: hp('fr_' + COL[i], bx0, bcy),
                         lr: rc('fl_' + COL[i]), rr: rc('fr_' + COL[i]) };
            part.mw = part.m.getContentSize().width * bs;
            this._bar.col[i] = part;
        }

        // ── khung bàn + cột vật phẩm ───────────────────────────────
        this._buildFrame();

        // Cột phải như mockup: khung cột (mảnh Codex, chip xu ở đỉnh) kéo Scale9 dọc đúng cao mockup, 3 nút vuông (mảnh
        // chung, kéo Scale9 dọc: nút 1 dòng chữ thấp hơn nút 2 dòng như mockup). Cả cột là MỘT node neo góc trên phải:
        // banner lấn chỗ thì co đều cả cột (khung, nút, chữ) cho đáy cột nằm trên khung bàn.
        var C = at.col, CA = at.colart, top = Y(C[1]);
        var avail = top - L.trayY;
        var f = Math.min(1, avail / C[3]);
        var cn = new cc.Node();
        cn.setPosition(W - C[0], top);
        cn.setScale(f);
        this._ui.addChild(cn, 1);
        this._colNode = cn;
        var cf = bf('col');
        if (cf && S9) {
            var cr = cf.getOriginalSize(), capT = Math.round((CA[1] + 12) * ON_BH_K), capB = Math.round(28 * ON_BH_K);
            var col = new S9(cf);
            col.setCapInsets(cc.rect(2, capT, Math.max(1, cr.width - 4), Math.max(1, cr.height - capT - capB)));
            col.setContentSize(cc.size(cr.width, Math.max(capT + capB + 2, C[3] * ON_BH_K)));
            col.setScale(1 / ON_BH_K);
            col.setAnchorPoint(cc.p(1, 1));
            cn.addChild(col);
        }
        // số xu trên khay chip của khung cột
        var CS = { fill: OT.coin.fill, out: OT.coin.out };
        this._coinLbl = htxt('' + ONProfile.coins(), CS, T.coin[2], -C[2] + T.coin[0], -T.coin[1], C[2] * 0.5, cn);

        var BO = { hint: [24, 92, 14], shuffle: [12, 58, 140], time: [70, 22, 120] };
        // Bộ Codex (ON_KIT_ART[th].col): 3 nút CAO BẰNG NHAU (trung bình cao mockup), khe ĐỀU - đáy khay xu / nút / nút /
        // nút / mép trên viền đáy cột (anh 02/11: "vị trí 3 item sắp xếp cho cân đối hơn, khoảng cách đều"); nhãn dời
        // nửa phần cao thêm / bớt (vẫn giữa nửa dưới nút)
        var KC = ON_KIT_ART[th] && ON_KIT_ART[th].col, BL = null;
        if (KC) {
            var nb = 0, hs = 0;
            for (i = 0; i < ON_BOOSTERS.length; i++) {
                var a0 = at['bt_' + ON_BOOSTERS[i].id];
                if (a0) { nb++; hs += a0[3]; }
            }
            var yA = KC[0] / ON_BH_K, yB = C[3] - KC[1] / ON_BH_K;
            if (nb) BL = { h: hs / nb, g: (yB - yA - hs) / (nb + 1) };
            if (BL) BL.y = yA + BL.g;
        }
        this._boost = [];
        for (i = 0; i < ON_BOOSTERS.length; i++) {
            var b = ON_BOOSTERS[i], A = at['bt_' + b.id], bt = T['bt_' + b.id] || [], bfr = bf('bt_' + b.id), ldy = 0;
            if (!A) continue;
            if (BL) {
                ldy = (BL.h - A[3]) / 2;
                A = [A[0], BL.y, A[2], BL.h];
                BL.y += BL.h + BL.g;
            }
            var bx = -C[2] + A[0], byT = -A[1], btn;
            if (bfr && S9) {
                var rr = bfr.getOriginalSize();
                var ct = Math.round(rr.height * 0.5), cb = Math.round(rr.height * 0.22);
                btn = new S9(bfr);
                btn.setCapInsets(cc.rect(2, ct, Math.max(1, rr.width - 4), Math.max(1, rr.height - ct - cb)));
                btn.setContentSize(cc.size(rr.width, Math.max(ct + cb + 2, A[3] * ON_BH_K)));
                btn.setScale(1 / ON_BH_K);
            } else btn = new cc.Sprite();
            btn.setAnchorPoint(cc.p(0.5, 1));
            btn.setPosition(bx, byT);
            cn.addChild(btn, 1);
            // vùng chạm theo toạ độ màn (cột co f quanh góc trên phải)
            this._hit.push({ x: W - C[0] + (bx - A[2] / 2 - 4) * f, y: top + (byT - A[3] - 4) * f,
                             w: (A[2] + 8) * f, h: (A[3] + 8) * f, act: 'use:' + b.id });
            // nhãn (dòng chữ trắng đo trên mockup, bỏ chấm của icon "?"): 1 dòng (HINT: "HINT x3" / "HINT ● 25") hoặc
            // 2 dòng (tên; "x2" hoặc ● giá)
            var ls = [];
            for (var j = 0; j < bt.length; j++) if (bt[j][2] >= 9) ls.push([bt[j][0], bt[j][1] + ldy, bt[j][2], bt[j][3]]);
            if (!ls.length) ls = [[0, A[3] * 0.78, 12, A[2] * 0.7]];
            var st = { fill: [255, 255, 255], out: BO[b.id] || [40, 40, 40] };
            var u = { n: -1, ls: ls, x: bx, top: byT, h: A[3], st: st, b: b, node: new cc.Node() };
            cn.addChild(u.node, 2);
            this._boost.push(u);
        }
        // Nút nhãn MỘT dòng (HINT: "HINT x3") khi hết lượt mua bằng xu thì xuống HAI dòng như SHUFFLE / +30s: tên đè lên
        // icon "?", xu + giá ở dòng dưới (anh 05/11: "chữ hint nên đè lên dấu ?, gold ở bên dưới, ko nên viết cùng dòng").
        // Mượn toạ độ 2 dòng của nút hai dòng đầu tiên (tính từ đỉnh nút; nút cao khác thì co theo cao).
        var ref = null;
        for (i = 0; i < this._boost.length && !ref; i++) if (this._boost[i].ls.length > 1) ref = this._boost[i];
        for (i = 0; ref && i < this._boost.length; i++) {
            var ub = this._boost[i], hk = ub.h / Math.max(1, ref.h);
            if (ub.ls.length === 1) ub.ls2 = [[0, ref.ls[0][1] * hk, ref.ls[0][2], ref.ls[0][3]], [0, ref.ls[1][1] * hk, ref.ls[1][2], ref.ls[1][3]]];
        }

        this._buildToast();
    },

    /**
     * Nhãn nút vật phẩm (dựng lại khi số lượt đổi - vài lần mỗi ván, không theo khung): còn hàng = "TÊN xN" (một dòng)
     * hoặc "TÊN" / "xN"; hết hàng = giá kèm đồng xu (nút vẫn bấm được, tự mua) - như mockup "SHUFFLE / ● 35".
     */
    _boostLabel: function (u, n) {
        if (u.n === n) return;
        u.n = n;
        var nd = u.node, b = u.b, ls = u.ls, st = u.st;
        nd.removeAllChildren();
        var mk = function (str, cap) {
            return onTxt(str, Math.max(9, Math.round(cap / ON_CAP_K)), st.fill, Math.max(2, Math.round(cap * 0.18)), st.out);
        };
        // cụm [chữ | đồng xu | chữ] căn giữa ở tâm dòng
        var row = function (parts, cx, cy, cap, maxW) {
            var g = new cc.Node(), x = 0, k, items = [];
            for (k = 0; k < parts.length; k++) {
                var p = parts[k], w;
                if (p === '@') {
                    var c = onSpH('pp_coin', cap * 1.35);
                    w = cap * 1.35;
                    items.push([c, w]);
                } else {
                    var t = mk(p, cap);
                    w = t.getContentSize().width;
                    items.push([t, w]);
                }
            }
            var gap = cap * 0.3, tot = 0;
            for (k = 0; k < items.length; k++) tot += items[k][1] + (k ? gap : 0);
            for (k = 0; k < items.length; k++) {
                items[k][0].setPosition(x + items[k][1] / 2, 0);
                g.addChild(items[k][0]);
                x += items[k][1] + gap;
            }
            for (k = 0; k < items.length; k++) items[k][0].setPositionX(items[k][0].getPositionX() - tot / 2);
            if (maxW && tot > maxW) g.setScaleX(maxW / tot);
            g.setPosition(cx, cy);
            nd.addChild(g);
        };
        var mw = u.ls[0][3] > 0 ? Math.max(u.ls[0][3], 60) : 70;
        if (ls.length === 1 && n <= 0 && u.ls2) ls = u.ls2;          // hết lượt: tên / xu + giá hai dòng (xem _buildHUD)
        if (ls.length === 1) {
            var l0 = ls[0];
            row(n > 0 ? [b.name + ' x' + n] : [b.name, '@', '' + b.cost], u.x + l0[0] * 0, u.top - l0[1], l0[2], mw + 10);
        } else {
            row([b.name], u.x, u.top - ls[0][1], ls[0][2], mw + 10);
            row(n > 0 ? ['x' + n] : ['@', '' + b.cost], u.x, u.top - ls[1][1], ls[1][2], mw);
        }
    },

    /** Khung bàn (Scale9 cố định cỡ sân — xem onLayout). Không phụ thuộc số hàng/cột nên đổi màn không dựng lại. */
    _buildFrame: function () {
        var L = this._L;
        this._frameNode.removeAllChildren();
        // Khung cắt từ mockup (ON_FRAME_ART): Scale9 ở cỡ px mockup rồi co 1 / ON_FRAME_K. Thân khung trùng đúng
        // trayX..trayH, lề m (dây leo, kem chảy) tràn ra ngoài.
        var fa = ON_FRAME_ART[onSkinTheme()], f = onFrame('board');
        if (!fa || !f) return;
        var K = ON_FRAME_K, m = fa.m, c = fa.cap;
        var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : cc.Scale9Sprite;
        var fr = new S9(f);
        fr.setCapInsets(cc.rect(c[0], c[1], c[2], c[3]));
        fr.setContentSize(cc.size(L.trayW * K + 2 * m[0], L.trayH * K + m[1] + m[2]));
        fr.setScale(1 / K);
        fr.setPosition(L.trayX + L.trayW / 2, L.trayY + L.trayH / 2 + (m[1] - m[2]) / (2 * K));
        this._frameNode.addChild(fr);
    },

    /**
     * Biển báo giữa bàn (SHUFFLED / NO COINS / luật màn): tấm ván 'world' của thế giới + chữ viền. Dựng lại hẳn mỗi
     * lần _say (vài giây một lần, không phải mỗi khung) vì bề rộng ván đo theo chữ.
     * Bật ra bằng scale (ccui.Text không mờ được trên JSB), z 9 trên mọi thứ.
     */
    _buildToast: function () {
        if (this._toastNode) {
            this._toastNode.stopAllActions();
            this._toastNode.removeFromParent(true);
            this._toastNode = null;
        }
        this._toastNode = new cc.Node();
        this._toastNode.setVisible(false);
        this.addChild(this._toastNode, 9);
        this._toastNode.setPosition(this._L.trayX + this._L.trayW / 2, this._L.trayY + this._L.trayH / 2);
    },

    _mkLabel: function (str, x, y, size, color, anchorX) {
        var t = onTxt(str, size, null, 2);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._uiTxt.addChild(t);
        return t;
    },

    // ── vào màn ─────────────────────────────────────────────────────

    _reset: function () {
        // Seed THẬT (bản gốc new Random(1L) là lỗi, không chép) — xem onRng() trong OnetDefs.js.
        this._board = onDealLevel(this._level, Math.random, this._mode);
        ONProfile.setLastLevel(this._mode, this._level);   // về sảnh giữa chừng -> sảnh hiện đúng màn này (anh 05/11)
        this._def = this._board.def;
        this._sp = {};                 // idx -> sprite, chỉ chứa ô còn quân

        // Qua màn 25 / 50 / 75 là sang thế giới mới: đổi bộ ảnh TRƯỚC khi dựng quân.
        var th = ON_THEMES[onWorldOf(this._level)];
        if (th !== this._theme) { this._theme = th; this._reskin(); }

        // Bố cục tính LẠI mỗi màn: cỡ ô theo số hàng/cột của màn này; tham số cuối là chiều cao banner.
        this._L = onLayout(this._W, this._H, this._def.rows, this._def.cols, this._bannerH);
        ONAssets.setCell(this._L.cell);
        this._toastNode.stopAllActions();
        this._toastNode.setVisible(false);

        this._total = onLevelTime(this._mode, this._level);
        this._timeLeft = this._total;
        this._barMax = this._total;      // thanh đầy = bao nhiêu giây (nới khi +30s vượt tổng - xem _doTime)
        this._lastTick = Math.ceil(this._total);
        this._barPulse(false);

        this._score = onLevelBaseScore(this._level, this._mode);
        this._shown = this._score;
        this._shownInt = this._score;
        this._hudSet(this._scoreLbl, '' + this._score);

        this._sel = null;              // {r,c} đang chọn
        this._chain = 0;
        this._bestChain = 0;
        this._pairs = 0;               // số cặp đã ăn TRONG MÀN NÀY
        this._shuffles = 0;
        // KHÔNG đặt lại số gợi ý ở đây: vốn nằm ở ONProfile ('fh'), hàm này chạy cả ở đường "sang màn kế".
        this._hint = null;
        this._hintUntil = 0;
        this._lineUntil = 0;
        this._toastUntil = 0;
        // Khoá trượt quân của màn trước phải xoá (chơi lại từ MENU giữa lúc quân đang trượt).
        this._moveUntil = 0;
        this._t = 0;

        this._state = 'play';
        this._leaving = false;
        CasualAds.runStarted();        // trả lại suất hồi sinh: mỗi màn một lần

        this._spawnAll();
        this._redrawCells(true);
        this._refreshHUD();
        this._drawBar();
        this._setOverlay(false);
        // Bảng tạm dừng phải đóng theo màn (đường "sang màn kế" sau quảng cáo cũng vào đây).
        this._setPause(false);
        OnetSoundEngine.playStart();
        this._sayMech();
        Analytics.logEvent('on_level_start', 'count');
    },

    _spawnAll: function () {
        this._tiles.removeAllChildren();
        this._sp = {};
        var B = this._board;
        for (var i = 0; i < B.slots.length; i++) {
            var idx = B.slots[i];
            if (B.g[idx]) this._spawnTile(idx, B.g[idx]);
        }
    },


    _spawnTile: function (idx, type) {
        var B = this._board;
        var r = Math.floor(idx / B.pc), c = idx - r * B.pc;
        var sp;
        try {
            sp = ONAssets.makeTile(type);
        } catch (ex) {
            // Thiếu ảnh thì vẫn phải chơi được: ô rỗng không phân biệt được loại
            // là hỏng hẳn ván, còn một ô vuông trơn thì ít ra vẫn thấy có quân.
            sp = new cc.Sprite();
            return;
        }
        sp.setPosition(onCellCX(this._L, c), onCellCY(this._L, r));
        sp.stopAllActions();
        this._tiles.addChild(sp);
        this._sp[idx] = sp;
        return sp;
    },
    /**
     * Vệt chọn / gợi ý: ô giờ là thẻ vẽ sẵn (không còn nền ô DrawNode), nên chỉ còn đặt vòng sáng 'sel' của thế giới
     * lên ô đang chọn (vàng) và hai ô gợi ý (xanh, nhịp thở). Ba sprite dựng một lần theo cỡ ô (force = cỡ ô đổi), các
     * lần sau chỉ dời chỗ / bật tắt — hàm này chạy mỗi cú chạm.
     */
    _redrawCells: function (force) {
        var L = this._L;
        if (force || !this._marks || this._marks.cell !== L.cell) {
            this._markNode.removeAllChildren();
            var sz = Math.floor(L.cell * ON_TILE_K) * 1.24;
            var mk = function (tint) {
                var s = onSpH('sel', sz);
                if (tint) s.setColor(cc.color(tint[0], tint[1], tint[2]));
                s.setVisible(false);
                return s;
            };
            this._marks = { cell: L.cell, sel: mk(null), h1: mk([120, 255, 150]), h2: mk([120, 255, 150]) };
            this._markNode.addChild(this._marks.sel);
            this._markNode.addChild(this._marks.h1);
            this._markNode.addChild(this._marks.h2);
            var s0 = this._marks.h1.getScale();
            for (var k = 0; k < 2; k++) {
                var hs = k ? this._marks.h2 : this._marks.h1;
                hs.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.35, s0 * 1.08), cc.scaleTo(0.35, s0))));
            }
        }
        var m = this._marks;
        if (this._sel) {
            m.sel.setPosition(onCellCX(L, this._sel.c), onCellCY(L, this._sel.r));
            m.sel.setVisible(true);
        } else {
            m.sel.setVisible(false);
        }
        var h = (this._hint && this._t <= this._hintUntil) ? this._hint : null;
        m.h1.setVisible(!!h);
        m.h2.setVisible(!!h);
        if (h) {
            m.h1.setPosition(onCellCX(L, h.a.c), onCellCY(L, h.a.r));
            m.h2.setPosition(onCellCX(L, h.b.c), onCellCY(L, h.b.r));
        }
    },


    _hintOn: function (r, c) {
        var h = this._hint;
        if (!h || this._t > this._hintUntil) return false;
        return (h.a.r === r && h.a.c === c) || (h.b.r === r && h.b.c === c);
    },

    // ── thao tác ────────────────────────────────────────────────────

    _initInput: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!self._ready) return false;
                var loc = touch.getLocation();

                // Bảng kết màn: chỉ ăn chạm TRONG hai nút. Bản trước bấm đâu cũng
                // qua màn, nên chạm thừa của cú bấm cuối ván nuốt luôn cả bảng —
                // người chơi chưa kịp thấy mình được bao nhiêu coin.
                if (self._state === 'over' || self._state === 'clear' || self._state === 'revive') {
                    self._onOverlayTap(loc);
                    return true;
                }
                // Tạm dừng thì NUỐT hết chạm và chỉ nghe bốn nút của bảng: bàn cờ
                // vẫn nhìn thấy qua nền mờ #bb000000, không chặn ở đây là người
                // chơi bấm xuyên qua bảng và chọn được quân trong lúc đang dừng.
                if (self._state === 'pause') { self._onPauseTap(loc); return true; }
                if (self._state !== 'play') return true;   // 'waitad': đứng yên

                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        // Quân đang trượt: vật phẩm nuốt chạm (gợi ý / xáo trên thế
                        // bàn chưa dừng là chỉ vào chỗ con vật chưa tới). MENU vẫn ăn.
                        if (self._moveUntil && b.act !== 'pause') return true;
                        self._onButton(b.act);
                        return true;
                    }
                }
                if (self._moveUntil) return true;       // bàn khoá trong ON_MOVE_SEC
                var cell = onCellAt(self._L, loc.x, loc.y);
                if (cell) { self._onCell(cell.r, cell.c); return true; }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
        this._initKeyBack();
    },

    /**
     * ═══ PHÍM BACK CỨNG TRONG VÁN ═══
     *
     * Bắt buộc phải có, không phải cho tiện: AppActivity không nạp chồng
     * onBackPressed, nên phím back mà JS không ăn sẽ rơi xuống mặc định của
     * Activity — tức finish(), đóng hẳn app giữa ván. Trên máy test cái lộ ra
     * ngay sau đó là app nằm dưới trong ngăn xếp, nhìn hệt như app tự nhảy sang
     * game khác.
     *
     * Back = đúng nút PAUSE, không phải nút thoát: giữa ván mà một phím lỡ tay
     * ném thẳng người chơi về sảnh thì mất cả bàn cờ lẫn thời gian. Muốn ra thì
     * qua EXIT trong bảng tạm dừng. Đang dừng thì back là chơi tiếp, để phím có
     * đường lùi đối xứng.
     *
     * Các trạng thái khác cố ý KHÔNG nhận:
     *   'over'/'clear' — bảng kết ván có nút riêng, và ở đó back rất dễ là cú bấm
     *                    thừa nối sau cú bấm cuối ván.
     *   'waitad'       — quảng cáo đang chạy, chạm gì cũng đứng yên (xem _initInput).
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._dead || !self._ready) return;
                if (self._state === 'pause') { self._setPause(false, true); return; }
                if (self._state === 'play') self._setPause(true);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onCell: function (r, c) {
        var idx = onIdx(this._board, r, c);
        if (!this._board.g[idx]) return;              // ô trống: bỏ qua hẳn

        // Bấm lại đúng quân đang chọn = bỏ chọn. Có nhánh này vì không có nó thì
        // người chơi chọn nhầm sẽ phải chọn bừa một quân khác để thoát, và cú
        // chọn bừa đó lại làm đứt chuỗi.
        if (this._sel && this._sel.r === r && this._sel.c === c) {
            this._sel = null;
            this._redrawCells();
            OnetSoundEngine.playUnselect();
            return;
        }

        if (!this._sel) {
            this._sel = { r: r, c: c };
            this._redrawCells();
            OnetSoundEngine.playSelect();
            return;
        }

        var a = this._sel;
        var path = onMatch(this._board, a.r, a.c, r, c);
        if (!path) {
            // Không nối được: chuyển hẳn lựa chọn sang quân vừa bấm thay vì bỏ
            // trắng. Người chơi hầu như luôn định chọn quân mới, và bắt họ bấm
            // hai lần là cướp mất thời gian trong một game tính giờ.
            this._sel = { r: r, c: c };
            this._chain = 0;
            this._redrawCells();
            OnetSoundEngine.playDeny();
            return;
        }

        this._takePair(a, { r: r, c: c }, path);
    },

    _takePair: function (a, b, path) {
        var B = this._board;
        onRemovePair(B, a.r, a.c, b.r, b.c);
        this._popTile(onIdx(B, a.r, a.c));
        this._popTile(onIdx(B, b.r, b.c));

        this._sel = null;
        this._hint = null;
        this._pairs++;
        this._chain++;
        if (this._chain > this._bestChain) this._bestChain = this._chain;
        this._score += ON_PT_PER_PAIR;      // j5/d.java:385 -> L += 20

        this._drawPath(path);
        OnetSoundEngine.playMatch(this._chain);

        if (onRemaining(B) === 0) { this._redrawCells(); this._levelClear(); return; }

        // Cơ chế màn: quân còn lại dồn theo luật của màn (B.g đổi NGAY, sprite
        // trượt theo sau). Có nước đi thì dò bế tắc CHỜ quân dừng — xáo ngay
        // trong lúc đang trượt là _spawnAll giật hết sprite giữa chừng, người
        // chơi thấy bàn nhảy phụt sang thế mới mà không hiểu vì sao.
        var moves = onApplyMech(B);
        // Luật đổi hướng giữa ván (sway / tide / turn): onApplyMech vừa sang hướng mới -> báo hướng đó.
        if (B.mechSay) { this._say(B.mechSay, 'info', ON_MECH_SWITCH_SEC); B.mechSay = ''; }
        if (moves.length) {
            this._slideTiles(moves);
            this._redrawCells();
            this._refreshHUD();
            return;
        }
        this._afterMove();
    },

    // ── quân dồn (cơ chế màn, xem ON_MECHS trong OnetDefs.js) ─────────
    //
    // Ba móc, cố ý nhỏ và không dính nhau: đợt làm lại giao diện muốn đổi cách
    // trượt (easing, bóng, âm thanh) thì sửa _slideTiles; luật thì ở OnetDefs.js.

    /**
     * Trượt sprite theo danh sách {from, to} onApplyMech trả về. B.g đã ở thế
     * MỚI, chỉ còn sprite là ở chỗ cũ — nên nền ô (_redrawCells) vẽ ở chỗ mới
     * ngay, con vật đuổi theo trong ON_MOVE_SEC.
     *
     * Hai vòng chứ không một: gom hết sprite ra trước rồi mới gán về ô đích. Trong
     * một làn, đích của quân này là nguồn của quân kia (A<-B, B<-C); gán ngay trong
     * một vòng là xoá nhầm sprite vừa gán ở bước trước.
     *
     * Khoá chạm bằng MỐC THỜI GIAN (_moveUntil) chứ không bằng callFunc cuối hoạt
     * cảnh: _spawnAll / _relayout có thể gỡ sprite giữa chừng, callFunc treo trên
     * sprite đã gỡ thì không bao giờ gọi và bàn khoá vĩnh viễn.
     */
    _slideTiles: function (moves) {
        var L = this._L, B = this._board, held = [], i, m, sp, r, c;
        for (i = 0; i < moves.length; i++) {
            held.push(this._sp[moves[i].from]);
            delete this._sp[moves[i].from];
        }
        for (i = 0; i < moves.length; i++) {
            m = moves[i]; sp = held[i];
            if (!sp) continue;                 // thiếu ảnh (xem _spawnTile): bỏ qua, luật vẫn đúng
            this._sp[m.to] = sp;
            r = Math.floor(m.to / B.pc); c = m.to - r * B.pc;
            sp.stopAllActions();
            sp.runAction(cc.moveTo(ON_MOVE_SEC, cc.p(onCellCX(L, c), onCellCY(L, r))));
        }
        this._moveUntil = this._t + ON_MOVE_SEC;
    },

    /**
     * Việc phải làm sau khi thế bàn đã ổn định (ngay lập tức ở màn tĩnh, sau khi
     * quân dừng ở màn động): bế tắc thì TỰ xáo, đúng bản gốc (j5/a.java n() trả
     * null -> gọi a()). Khác một chỗ đã khai: seed thật, không phải new Random(1L).
     * Chạy cả khi state không còn 'play' (hết giờ giữa lúc quân trượt): hồi sinh
     * xong mà bàn đang bế tắc không ai xáo là người chơi ngồi nhìn đồng hồ chạy.
     */
    _afterMove: function () {
        this._moveUntil = 0;
        var B = this._board;
        if (!B || onRemaining(B) === 0) return;
        if (!onHasMove(B)) {
            onShuffleUntilMove(B, Math.random);
            this._shuffles++;
            this._spawnAll();
            OnetSoundEngine.playShuffle();
            this._say('SHUFFLED!', 'ok');
        }
        this._redrawCells();
        this._refreshHUD();
    },

    /**
     * Biển báo đầu màn: chuỗi onLevelDef dựng sẵn (luật của màn / 'BOSS: ...' / 'FARM WORLD!' ở màn mở thế giới).
     * Màn tĩnh thường không có biển (banner rỗng) — không có gì mới để báo.
     */
    _sayMech: function () {
        var msg = this._def.banner;
        if (msg === undefined) msg = onMechDef(this._def.mech).banner;
        if (msg) this._say(msg, 'info', ON_MECH_BANNER_SEC);
    },

    /**
     * Quân biến mất: phóng to một nhịp rồi GỠ khỏi cây node.
     *
     * Phóng to chứ không mờ dần vì setOpacity không tin được trên JSB này. Nhân
     * với scale HIỆN TẠI chứ không đặt 1.35 tuyệt đối: sprite đã bị co sẵn từ
     * 128 px xuống cỡ ô, đặt tuyệt đối là quân phình ra gấp ba trước khi biến.
     */
    _popTile: function (idx) {
        var sp = this._sp[idx];
        if (!sp) return;
        delete this._sp[idx];
        var s = sp.getScale();
        sp.runAction(cc.sequence(
            cc.scaleTo(0.10, s * 1.30),
            cc.removeSelf()
        ));
    },
    /**
     * Đường nối vàng sáng như mockup: quầng rộng mờ + lõi kem + chấm ở mỗi đỉnh rẽ. drawSegment nhận BÁN KÍNH và tự
     * bo hai đầu nên các đoạn nối liền ở đỉnh rẽ. Vẽ một lần mỗi cặp ăn, xoá sau ON_LINE_MS.
     */
    _drawPath: function (path) {
        var L = this._L, dn = this._lineDn, pal = onPal();
        var i;
        dn.clear();

        var pts = [];
        for (i = 0; i < path.length; i++) {
            pts.push(cc.p(onCellCX(L, path[i].c), onCellCY(L, path[i].r)));
        }
        var halo = onC(pal.line, 90);
        var body = onC(pal.line, 255);
        var core = cc.color(255, 250, 225, 255);
        for (i = 0; i + 1 < pts.length; i++) dn.drawSegment(pts[i], pts[i + 1], 6.5, halo);
        for (i = 0; i + 1 < pts.length; i++) dn.drawSegment(pts[i], pts[i + 1], 3.2, body);
        for (i = 0; i + 1 < pts.length; i++) dn.drawSegment(pts[i], pts[i + 1], 1.3, core);
        for (i = 0; i < pts.length; i++) dn.drawDot(pts[i], 5.5, body);

        this._lineUntil = this._t + ON_LINE_MS / 1000;
    },

    /**
     * Bật biển báo giữa bàn. kind: 'ok' (chữ vàng), 'bad' (chữ đỏ cam), còn lại chữ kem. `sec` mặc định 1,2 s.
     * Bề rộng tấm ván đo TỪ CHỮ THẬT (getContentSize) — "+30s" và "TILES FALL DOWN!" lệch nhau ba lần.
     */
    _say: function (msg, kind, sec) {
        var pal = onPal();
        var col = (kind === 'ok') ? pal.title : (kind === 'bad' ? [255, 136, 110] : pal.ink);
        var node = this._toastNode;
        node.stopAllActions();
        node.removeAllChildren();

        var t = onTxt(msg, 30, col, 3);
        this._toast = t;                                // tools/onet-sim.js đọc chữ biển báo qua đây
        var tw = t.getContentSize().width;
        if (!(tw > 0)) tw = msg.length * 17;            // JSB đo hụt: đỡ bằng ước lượng
        var plank = onNine('world', Math.min(this._L.trayW - 40, Math.ceil(tw) + 70), 62);
        node.addChild(plank, 0);
        t.setPosition(0, 2);
        node.addChild(t, 1);

        node.setVisible(true);
        node.setScale(0.55);
        node.runAction(cc.sequence(cc.scaleTo(0.09, 1.06), cc.scaleTo(0.07, 1.00)));
        this._toastUntil = this._t + (sec || 1.2);
    },


    // ── vật phẩm ────────────────────────────────────────────────────

    /**
     * Một nút vật phẩm: có sẵn thì dùng, hết thì MUA NGAY rồi dùng luôn.
     *
     * Gộp mua-và-dùng vào một cú chạm là cố ý: game đang chạy đồng hồ, bắt người
     * chơi mở cửa hàng giữa màn là bắt họ trả bằng thứ đắt nhất trong game này.
     * Vẫn không có nguy cơ tiêu nhầm tiền lớn — giá cao nhất là 50 coin, dưới
     * thu nhập một màn.
     */
    _onButton: function (act) {
        if (act === 'back')  { this._quitToLobby(); return; }
        if (act === 'pause') { this._setPause(true); return; }
        if (act.indexOf('use:') !== 0) return;
        var id = act.slice(4);

        // Gợi ý còn suất miễn phí thì tiêu suất đó trước. Suất nằm trong hồ sơ
        // (3 lượt cho cả hồ sơ, không hồi theo màn — xem ON_FREE_HINTS), nên
        // useFreeHint() vừa kiểm vừa trừ vừa ghi đĩa trong một lượt: tách ra
        // "kiểm rồi trừ" là mở đúng cái khe cho hai cú chạm nhanh tiêu một lượt.
        //
        // TIÊU SAU KHI GỢI Ý THÀNH CÔNG, không tiêu trước: _doHint trả false khi
        // bàn đã bế tắc (không còn cặp nào), và nuốt một lượt trong ba lượt của
        // cả hồ sơ để đổi lấy dòng chữ "NO MOVE" là kiểu mất mát người chơi nhớ
        // rất lâu. Bản trước trừ trước rồi mới gọi nên dính đúng chuyện đó.
        if (id === 'hint' && ONProfile.freeHints() > 0) {
            if (this._doHint()) {
                ONProfile.useFreeHint();
                this._refreshHUD();
            }
            return;
        }
        if (!ONProfile.useProp(id)) {
            if (!ONProfile.buyProp(id)) { OnetSoundEngine.playDeny(); this._say('NO COINS', 'bad'); return; }
            ONProfile.useProp(id);
            Analytics.logEvent('on_buy_' + id, 'count');
        }
        Analytics.logEvent('on_use_' + id, 'count');
        if (id === 'hint') this._doHint();
        else if (id === 'shuffle') this._doShuffle();
        else if (id === 'time') this._doTime();
    },

    /** Trả true nếu ĐÃ chỉ được một cặp — người gọi lấy đó làm mốc để trừ lượt. */
    _doHint: function () {
        var p = onFindPair(this._board);
        if (!p) { OnetSoundEngine.playDeny(); this._say('NO MOVE', 'bad'); return false; }
        this._hint = p;
        this._hintUntil = this._t + 2.0;
        this._sel = null;
        this._redrawCells();
        this._refreshHUD();
        OnetSoundEngine.playHint();
        return true;
    },

    _doShuffle: function () {
        // ═══ LỖI "BẤM SHUFFLE KHÔNG THẤY GÌ" ═══
        //
        // onShuffleUntilMove CHỈ xáo khi bàn đã bế tắc — đúng cho cú tự cứu ở
        // _takePair, nhưng sai ở đây: người chơi vừa trả 35 coin cho một bàn
        // đang còn nước đi, hàm thấy còn nước nên không xáo lần nào, và màn hình
        // đứng y nguyên. Xáo THẬT một lần trước, rồi mới nhờ onShuffleUntilMove
        // bảo đảm thế mới vẫn còn nước.
        //
        // Phần thứ hai của cùng lỗi đó nằm ở nút: ba nút vật phẩm trước đây cùng
        // hiện một ảnh mũi tên đỏ (tiền tố tên ảnh sai, xem ON_BOOSTERS trong
        // OnetDefs.js), nên người chơi bấm SHUFFLE thật ra không chắc mình đang
        // bấm nút nào. Sửa cả hai mới hết triệu chứng.
        onShuffleGrid(this._board, Math.random);
        onShuffleUntilMove(this._board, Math.random);
        this._sel = null;
        this._hint = null;
        this._spawnAll();
        this._redrawCells();
        this._refreshHUD();
        OnetSoundEngine.playShuffle();
        this._say('SHUFFLED!', 'ok');
    },

    _doTime: function () {
        this._timeLeft += ON_TIME_BONUS;         // strings.xml -> "+30 Seconds"
        // Không cho vượt quá tổng thời gian ban đầu? KHÔNG chặn: người chơi đã
        // trả 50 coin, cắt bớt phần họ mua là chỗ dễ mất lòng tin nhất. Vượt thì
        // thanh đầy = số giây MỚI (_barMax): cũ kẹp ở 100% nên thanh đứng im tới khi
        // giờ tụt lại dưới tổng, số vẫn chạy (anh 05/11: "progress ko chạy").
        this._barMax = Math.max(this._total, this._timeLeft);
        this._barPulse(false);
        this._refreshHUD();
        this._drawBar();
        OnetSoundEngine.playAddTime();
        this._say('+' + ON_TIME_BONUS + 's', 'ok');
    },

    // ── kết màn ─────────────────────────────────────────────────────

    _levelClear: function () {
        this._state = 'clear';
        this._lineDn.clear();

        var remain = Math.max(0, Math.floor(this._timeLeft));
        var stars = onStars(remain, this._total);
        // + thưởng trùm (màn 25/50/75/100, lần đầu) — PHẢI tính trước advance(), xem ONProfile.bossBonus.
        var coins = onLevelCoins(true, stars, this._pairs, this._def.pairs) + ONProfile.bossBonus(this._mode, this._level);

        ONProfile.addCoins(coins);
        ONProfile.addStars(stars);
        ONProfile.advance(this._mode, this._level);
        ONProfile.setLastLevel(this._mode, this._level + 1);   // thắng rồi về sảnh -> màn kế (màn 100 kẹp lại 100)
        this._bumpCareer();
        this._writeMissions(true, stars, remain);

        Analytics.logEvent('on_level_clear', 'count');
        OnetSoundEngine.playLevelClear();

        this._setOverlay(true, true, stars, coins, remain);
        this._refreshHUD();
    },
    /**
     * Hết giờ. Mời xem quảng cáo hồi sinh trước khi chốt màn ('waitad': mọi chạm đứng yên trong lúc popup còn đó).
     *
     * KHÔNG dùng CasualAds.gameOver: cú roundEnded nó nhét vào nhánh GIVE UP đóng dấu van 60 giây bên Java trước, và
     * chỗ chiếu chính thức ở _onOverlayTap (người chơi đã đọc xong bảng kết màn) luôn bị chặn. Nhánh WATCH vẫn qua
     * CasualAds._playRevive (suất hồi sinh một màn một lần + đồng hồ 15 giây). Hai callback quay về sau quảng cáo,
     * có thể 30 giây sau — chốt _dead trước khi đụng node.
     */
    _timeUp: function () {
        var self = this;
        this._state = 'waitad';
        this._sel = null;
        this._lineDn.clear();
        this._redrawCells();
        OnetSoundEngine.playGameOver();

        var toEnd = function () { if (self._dead) return; self._endGame(); };

        if (!CasualAds.canRevive()) { toEnd(); return; }

        this._showRevive(
            function () {
                CasualAds._playRevive(
                    function () { if (self._dead) return; self._revive(); },
                    toEnd);
            },
            toEnd);
    },


    /**
     * Hồi sinh: cộng thêm 2 lần mốc +30 giây của bản gốc = 60 giây.
     *
     * Gấp đôi vật phẩm mua bằng coin, và có lý do: người chơi vừa xem trọn một
     * quảng cáo có thưởng, tức đã trả đắt hơn 50 coin. Cho đúng 30 giây thì lần
     * sau họ mua vật phẩm chứ không xem quảng cáo, mà 60 giây thì vẫn không đủ
     * dọn sạch một bàn còn nhiều quân — nó chỉ cứu được người đã gần xong.
     */
    _revive: function () {
        this._timeLeft = ON_TIME_BONUS * 2;
        this._barMax = Math.max(this._total, this._timeLeft);
        this._barPulse(false);
        this._state = 'play';
        this._lastTick = Math.ceil(this._timeLeft);
        this._chain = 0;
        this._refreshHUD();
        this._drawBar();
        Analytics.logEvent('on_revive', 'count');
    },

    _endGame: function () {
        this._state = 'over';
        var coins = onLevelCoins(false, 0, this._pairs, this._def.pairs);
        ONProfile.addCoins(coins);
        this._bumpCareer();
        this._writeMissions(false, 0, 0);
        Analytics.logEvent('on_game_over', 'count');
        this._setOverlay(true, false, 0, coins, 0);
        this._refreshHUD();
    },

    _bumpCareer: function () {
        var n = this._loadInt(ON_CAREER_KEY) + 1;
        this._saveInt(ON_CAREER_KEY, n);
        // Màn cao nhất đã CHẠM tới, gộp mọi độ khó — chỉ để khoe, tiến độ thật
        // nằm trong ONProfile theo từng độ khó.
        var hi = this._loadInt(ON_PROGRESS_KEY);
        if (this._level > hi) this._saveInt(ON_PROGRESS_KEY, this._level);
    },

    /**
     * Ghi tiến độ nhiệm vụ ngày.
     *
     * Ghi ở ĐÂY chứ không ghi dần trong lúc chơi: ghi dần là mỗi cặp một lần
     * đụng localStorage, mà localStorage trên JSB ghi đồng bộ xuống ổ — 72 lần
     * ghi ổ trong một màn tính giờ.
     *
     * Kiểu ghi ('max' hay 'add') HỎI Profile chứ không viết cứng ở đây. Bảng
     * nhiệm vụ nằm trong Profile; chép kiểu ghi sang file này là dựng sẵn một
     * chỗ để hai bên lệch nhau về sau mà không ai thấy.
     */
    _writeMissions: function (won, stars, remain) {
        var run = {
            pairs: this._pairs,
            level: won ? 1 : 0,
            stars: won ? stars : 0,
            chain: this._bestChain,
            fast:  won ? remain : 0,
            play:  1
        };
        for (var type in run) {
            if (!run.hasOwnProperty(type)) continue;
            ONProfile.missionProgress(type, run[type], ONProfile.missionMode(type));
        }
    },
    /**
     * ═══ BẢNG MENU — CHE KÍN BÀN ═══
     * Chủ dự án: "chỗ pause để là menu, cố ý che bàn chơi đi tránh user cheat ấn pause rồi nhìn". Nên lớp dưới là nền
     * cảnh của thế giới phủ ĐẶC cả màn (không phải lớp mờ), trên đó tấm popup: MENU, màn mấy / bao nhiêu cặp, bốn nút
     * RESUME / REPLAY / SOUND / EXIT, và dòng nhắc đồng hồ đang dừng.
     * Chữ thuần ASCII: font nhúng không có "•" (bản cũ ra ô trống trên máy).
     * Dựng lại mỗi lần mở (nút SOUND đổi chữ theo trạng thái) — vài giây một lần, không phải mỗi khung.
     */
    _setPause: function (on, anim) {
        if (!on) {
            // RÚT (anh 05/11 "wow"): RESUME / back cứng -> khối về 0,85 + mờ, nền che bàn + lớp mờ tắt dần ON_FX.closeT rồi
            // mới gỡ; trong lúc rút state vẫn 'pause' (đồng hồ đứng, chạm bị nuốt vì _pauseHit rỗng). anim = false (REPLAY /
            // EXIT / sang màn / dựng lại) thì gỡ ngay như cũ.
            if (anim && this._pauseNode && this._state === 'pause') {
                if (this._pauseClosing) return;
                this._pauseClosing = true;
                this._pauseHit = [];
                var self = this, nd = this._pauseNode;
                if (this._pauseBg) this._pauseBg.runAction(cc.fadeTo(ON_FX.closeT, 0));
                onFxClose(this._pauseBox, this._pauseScl, function () {
                    if (self._dead || self._pauseNode !== nd) return;
                    self._setPause(false);
                });
                return;
            }
            this._pauseClosing = false;
            if (this._pauseNode) { this._pauseNode.removeFromParent(true); this._pauseNode = null; }
            this._pauseBox = this._pauseBg = this._pauseScl = null;
            this._pauseHit = [];
            if (this._state === 'pause') this._state = 'play';
            return;
        }
        if (this._state !== 'play') return;
        this._state = 'pause';
        this._pauseClosing = false;
        if (this._pauseNode) this._pauseNode.removeFromParent(true);

        var W = this._W, H = this._H, pal = onPal();
        var node = new cc.Node();
        this._pauseNode = node;
        this.addChild(node, 45);   // dưới bảng kết màn (50), trên tất cả còn lại
        this._pauseHit = [];

        // nền che bàn + lớp mờ hiện dần, không phóng (anh 02/11); dựng lại vì bật / tắt tiếng thì đứng yên
        var quiet = this._pauseQuiet;
        this._pauseQuiet = false;
        var bgb = onBgSprite('bgb', W, H), sc = onC(pal.scrim), scl = new cc.LayerColor(sc, W, H);
        node.addChild(bgb, 0);
        node.addChild(scl, 1);
        if (!quiet) { onFadeIn(bgb, 255, ON_FX.scrim); onFadeIn(scl, sc.a, ON_FX.scrim); }
        this._pauseBg = bgb; this._pauseScl = scl;

        var pw = Math.min(W - 40, 620), ph = 330, cx = W / 2, cy = H / 2;
        // hộp bật ra (anh 02/11 "popup nào xuất hiện cũng cần action"): node cỡ cả màn neo giữa -> phóng quanh tâm tấm,
        // con vẫn đặt toạ độ màn; nền cảnh + lớp mờ không phóng
        var box = new cc.Node();
        box.setContentSize(cc.size(W, H));
        box.setAnchorPoint(cc.p(0.5, 0.5));
        box.setPosition(cx, cy);
        node.addChild(box, 2);
        this._pauseBox = box;
        // khối bung 0,55 -> 1,04 -> 1 rồi nội dung hiện so le: tiêu đề, dòng màn, 4 nút, dòng nhắc (05/11)
        var F = ON_FX, seq = 0;
        var pop = function (n) { if (!quiet) onFxPop(n, F.itemAt + (seq++) * F.itemGap, { rise: F.itemRise }); };
        if (!quiet) onFxBox(box);
        var panel = onNine('popup', pw, ph);
        panel.setPosition(cx, cy);
        box.addChild(panel, 0);

        var t = onTxt('MENU', 32, pal.title, 3);
        t.setPosition(cx, onPlankY(panel, cy + ph / 2, ph));
        box.addChild(t, 1);
        pop(t);
        // Ruột chia ĐỀU (anh 02/11 "menu in game cân lại cho đều, text time paused đang chờm vào mép dưới"): từ dưới biển
        // tên (15,8 % cao tấm) tới trên viền đáy (6 %): khe - dòng màn - khe - lưới nút 2 x 2 - khe - dòng nhắc - khe
        var bw = Math.min(220, (pw - 110) / 2), bh = 54, gx = 18, gy = 16;
        var yTop = cy + ph / 2 - ph * 0.158, yBot = cy - ph / 2 + ph * 0.06, hInfo = 20, hNote = 16;
        var gap = (yTop - yBot - hInfo - (2 * bh + gy) - hNote) / 4;
        var info = onTxt('LEVEL ' + this._level + '   ' + this._pairs + '/' + this._def.pairs + ' PAIRS',
                         20, pal.panelInk, 0);
        info.setPosition(cx, yTop - gap - hInfo / 2);
        box.addChild(info, 1);
        pop(info);
        var row0 = yTop - 2 * gap - hInfo - bh / 2;

        var muted = OnetSoundEngine.muted();
        var acts = [
            { act: 'p:resume', name: 'RESUME', kind: 'g' },
            { act: 'p:replay', name: 'REPLAY', kind: 'b' },
            { act: 'p:sfx',    name: muted ? 'SOUND OFF' : 'SOUND ON', kind: 'b' },
            { act: 'p:exit',   name: 'EXIT', kind: 'o' }
        ];
        // Lưới 2 x 2 trong tấm popup (bốn nút một hàng thì mỗi nút chỉ ~120 đơn vị, chữ SOUND OFF phải co nhỏ).
        for (var i = 0; i < acts.length; i++) {
            var bx = cx + (i % 2 ? 1 : -1) * (bw / 2 + gx / 2);
            var by = row0 - Math.floor(i / 2) * (bh + gy);
            // nút + chữ chung một node (tâm nút) -> bung cùng nhau; RESUME (nút chính) "thở"
            var hb = new cc.Node();
            hb.setPosition(bx, by);
            box.addChild(hb, 1);
            var b = onNine('btn_' + acts[i].kind, bw, bh);
            hb.addChild(b, 0);
            var lb = onTxt(acts[i].name, 24, [255, 255, 255], 2, [40, 40, 40]);
            lb.setPosition(0, 2);
            hb.addChild(lb, 1);
            var hbEnd = quiet ? 0 : F.itemAt + seq * F.itemGap + F.itemIn;
            pop(hb);
            if (acts[i].act === 'p:resume') onFxBreathe(hb, hbEnd + 0.1, 1, 1);
            this._pauseHit.push({ x: bx - bw / 2, y: by - bh / 2, w: bw, h: bh, act: acts[i].act });
        }

        var note = onTxt('TIMER PAUSED - BOARD HIDDEN', 16, pal.panelDim, 0);
        note.setPosition(cx, yBot + gap + hNote / 2);
        box.addChild(note, 1);
        pop(note);
    },


    /** Chạm khi đang tạm dừng. Trượt ra ngoài mọi nút = không làm gì (KHÔNG tự đóng). */
    _onPauseTap: function (loc) {
        var i, b;
        for (i = 0; i < this._pauseHit.length; i++) {
            b = this._pauseHit[i];
            if (loc.x < b.x || loc.x > b.x + b.w || loc.y < b.y || loc.y > b.y + b.h) continue;
            if (b.act === 'p:resume') { this._setPause(false, true); return; }
            if (b.act === 'p:replay') {
                // Chơi lại ĐÚNG màn này. _reset() đọc this._level nên không cần
                // đụng gì tới hồ sơ; nó cũng tự đặt _state về 'play'.
                this._setPause(false);
                this._reset();
                return;
            }
            if (b.act === 'p:sfx') {
                // Qua ONProfile chứ không gọi thẳng engine: phải NHỚ được sang
                // lần mở app sau, xem chú thích p.muted trong OnetProfile.js.
                ONProfile.setMuted(!OnetSoundEngine.muted());
                // Dựng lại bảng để nút đổi ảnh loa. _setPause(true) chặn khi state
                // khác 'play' nên phải trả về 'play' trước.
                this._state = 'play';
                this._pauseQuiet = true;
                this._setPause(true);
                return;
            }
            if (b.act === 'p:exit') { this._setPause(false); this._quitToLobby(); return; }
        }
    },
    /**
     * ═══ BẢNG KẾT MÀN / HỒI SINH ═══
     * Mẫu anh chọn 01/11: thắng = khỉ đu dây (mẫu 1, 3 ô sao), thua = khỉ ôm đồng hồ cát (mẫu 1); "các theme khác làm
     * tương tự"; "phải ghép vào game giống hệt demo mockup". Khung + biển tên + ruột kem + linh vật = ảnh rời của thế giới
     * on_<t>_pe_<win|lose>.webp; sao / hộp sáng / xu / nút = atlas chung on_pe; toạ độ + cỡ chữ đo trên demo Codex
     * (ON_END_ART, tools/on_endpop.py), đv quanh tâm màn như demo. Hồi sinh dùng khung bảng thua.
     * Lọt trên banner: cả bảng co + đẩy lên khi đáy chạm banner (demo cao ~444 / 500 đv, nút ở sát đáy).
     * Chủ dự án: "text to dễ nhìn, sau 2 ván ấn chơi tiếp cho hiện ads 1 lần, thêm button x2 coin" — nhịp quảng cáo là
     * CasualAds.roundEnded ở _onOverlayTap. Ruột dựng lại mỗi lần vẽ (_drawOverlay — nhánh x2 gọi lần hai).
     */
    _setOverlay: function (on, won, stars, coins, remain) {
        this._ensureOver();
        if (on && !this._over.isVisible()) onFadeIn(this._overScrim, this._overA, ON_FX.scrim);
        this._over.setVisible(!!on);
        if (!on) { this._overHit = []; this._overKind = null; this._overClosing = false; return; }

        this._overKind  = won ? 'win' : 'lose';
        this._overWon   = !!won;
        this._overStar  = stars || 0;
        this._overCoins = coins || 0;
        this._overBonus = 0;        // coin được cộng thêm nhờ xem quảng cáo x2
        this._overAdBusy = false;
        this._overFresh = true;     // lần vẽ đầu: nảy bảng + sao bật lần lượt
        this._drawOverlay();
    },

    /**
     * Bảng hồi sinh (thay onRevivePopup / onDialog): cùng khung bảng thua, "+60s" + WATCH (TV) / GIVE UP. Chốt điếc 0,5 s
     * như bản cũ (chạm thừa của cú bấm cuối ván). Hai callback gọi SAU khi bảng đã ẩn và state = 'waitad'.
     */
    _showRevive: function (onYes, onNo) {
        this._ensureOver();
        if (!this._over.isVisible()) onFadeIn(this._overScrim, this._overA, ON_FX.scrim);
        this._over.setVisible(true);
        this._overClosing = false;
        this._overKind = 'rev';
        this._revYes = onYes;
        this._revNo = onNo;
        this._revDeaf = Date.now() + 500;
        this._overFresh = true;
        this._state = 'revive';
        this._drawOverlay();
    },

    _ensureOver: function () {
        if (this._over) return;
        this._over = new cc.Node();
        this._over.setVisible(false);       // hiện từ ẩn -> lớp mờ hiện dần (_setOverlay / _showRevive)
        this.addChild(this._over, 50);
        var sc = onC(onPal().scrim);
        this._overA = sc.a;
        this._overScrim = new cc.LayerColor(sc, this._W, this._H);
        this._over.addChild(this._overScrim, 0);
        this._overBody = new cc.Node();
        this._overBody.setCascadeOpacityEnabled(true);      // rút bảng = mờ cả khối (_overClose)
        this._over.addChild(this._overBody, 1);
        this._overHit = [];
    },

    /**
     * Rút bảng kết màn / hồi sinh (anh 05/11): khối về 0,85 + mờ ON_FX.closeT, xong gọi cb. Chạm bị nuốt từ lúc bấm
     * (người gọi đã đặt state 'waitad', _overHit rỗng). hide = ẩn luôn lớp mờ (WATCH: quảng cáo hồi sinh); không hide
     * (NEXT / RETRY / HOME / GIVE UP) thì lớp mờ ở lại tới khi _reset / bảng thua dựng lại - không nháy lớp mờ.
     */
    _overClose: function (cb, hide) {
        var self = this;
        this._overHit = [];
        this._overClosing = true;
        onFxClose(this._overBody, hide ? this._overScrim : null, function () {
            if (self._dead) return;
            self._overClosing = false;
            if (hide) self._setOverlay(false);
            cb();
        });
    },

    /** Chùm sao toé tại toạ độ trong bảng (sao vàng đập vào ô, x2 xong) - tự gỡ. */
    _eBurst: function (x, y, r) {
        if (this._dead || !this._overBody) return;
        onFxBurst(this._overBody, x, y, (r || 46) * this._es, 22 * this._es, 0, 0, 6);
    },

    /** Bảng `kind` của thế giới đang chơi (thế giới thiếu bảng thì lấy Rừng). */
    _endArt: function (kind) {
        var T = ON_END_ART[onSkinTheme()] || ON_END_ART.jungle;
        return T[kind] || ON_END_ART.jungle[kind];
    },

    /** Co + đặt bảng: ngang giữ tâm màn như demo, dọc lọt giữa đỉnh màn và mép trên banner. */
    _endSetup: function (A) {
        var W = this._W, H = this._H, f = A.f;
        var l = f[0] - f[2] / 2, r = f[0] + f[2] / 2, t = f[1] + f[3] / 2, b = f[1] - f[3] / 2;
        // hộp bao = khung + mọi món đồ (nút bảng Kẹo thò xuống dưới khung); bỏ ô chữ (khoá t...)
        for (var k in A) {
            if (!A.hasOwnProperty(k) || k.charAt(0) === 't') continue;
            var v = A[k];
            if (!v || v.length !== 4) continue;
            l = Math.min(l, v[0] - v[2] / 2); r = Math.max(r, v[0] + v[2] / 2);
            b = Math.min(b, v[1] - v[3] / 2); t = Math.max(t, v[1] + v[3] / 2);
        }
        var bot = (this._bannerH || 0) + 4;
        var s = Math.min(1, (W / 2 - 6) / Math.max(-l, r), (H - bot - 4) / (t - b));
        var cy = H / 2;
        if (cy + b * s < bot) cy = bot - b * s;
        if (cy + t * s > H - 3) cy = H - 3 - t * s;
        this._es = s;
        this._ecx = W / 2;
        this._ecy = cy;
        // body neo ở tâm màn đã dời: con đặt theo toạ độ tương đối -> nảy (scale) quanh đúng tâm bảng
        this._overBody.setPosition(this._ecx, this._ecy);
    },

    /** Mảnh on_pe_<name> kéo vừa hộp [x, y, w, h] đv (cỡ đo trên demo của thế giới). */
    _ePiece: function (name, box, z) {
        var f = cc.spriteFrameCache.getSpriteFrame('on_pe_' + name);
        if (!f) cc.log('Onet: thieu frame on_pe_' + name);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var cs = f ? f.getOriginalSize() : cc.size(1, 1);
        sp.setScale(this._es * box[2] / Math.max(1, cs.width), this._es * box[3] / Math.max(1, cs.height));
        sp.setPosition(box[0] * this._es, box[1] * this._es);
        this._overBody.addChild(sp, z || 1);
        return sp;
    },

    /**
     * Chữ Lilita theo ô đo T = [x, y, cao chữ hoa, bề ngang tự nhiên] đv (on_endpop.py khớp chính font này vào chữ demo:
     * nét Codex gần như trùng Lilita). ink = [ruột, viền, bề dày viền / cao chữ] (viền null = không viền); ax = neo ngang
     * (0 = mép trái chữ demo). Font giữ ĐÚNG tỉ lệ, không ép / giãn ngang (anh 01/11: "Dùng font chuẩn đi"); chỉ khi
     * chuỗi dài hơn maxW đv (điểm 6 chữ số, LEVEL 100) thì thu ĐỀU cả chữ cho lọt.
     */
    _eTxt: function (str, T, ink, ax, maxW) {
        var s = this._es, fill = ink[0], out = ink[1];
        var fx = T[2] / ON_CAP_K * s, fs = Math.max(9, Math.round(fx));
        var ow = out ? Math.max(1, Math.round(T[2] * (ink[2] || 0.19) * s)) : 0;
        var t = onTxt(str, fs, fill, ow, out || undefined);
        ax = (ax === undefined) ? 0.5 : ax;
        t.setAnchorPoint(cc.p(ax, 0.5));
        // neo trái: mép mực chữ = mép trái ô đo -> lùi đúng bề dày viền (nhãn tính cả viền)
        t.setPosition((T[0] + (ax - 0.5) * T[3]) * s - (ax === 0 ? ow : 0), T[1] * s);
        // cỡ font làm tròn số nguyên -> bù cho cao chữ đúng ô đo; dài quá maxW thì thu đều
        var k = fx / fs, w = t.getContentSize().width * k;
        if (maxW && w > maxW * s) k *= maxW * s / w;
        if (Math.abs(k - 1) > 0.005) t.setScale(k);
        this._overBody.addChild(t, 3);
        return t;
    },

    /**
     * Tiêu đề: chữ demo có khối 3D nâu đậm dưới viền -> bóng cùng màu viền lệch xuống 0,12 cao chữ.
     * maxW = 1,18 x bề ngang chữ demo (LEVEL 100 CLEAR! dài hơn LEVEL 1 CLEAR! hai chữ số).
     */
    _eTitle: function (str, T, tc) {
        var t = this._eTxt(str, T, tc, 0.5, T[3] * 1.18);
        if (tc[1]) {
            try {
                t.enableShadow(cc.color(tc[1][0], tc[1][1], tc[1][2], 255), cc.size(0, -Math.max(2, Math.round(T[2] * 0.12 * this._es))), 0);
            } catch (e) {}
        }
        return t;
    },

    /** Như _ePiece nhưng kéo ngang bằng Scale9 (hai đầu bo giữ nguyên, co đều theo cao hộp) - hộp hẹp hơn mảnh demo. */
    _ePiece9: function (name, box, z) {
        var f = cc.spriteFrameCache.getSpriteFrame('on_pe_' + name);
        var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : null;
        if (!f || !S9) return this._ePiece(name, box, z);
        var cs = f.getOriginalSize(), k = box[3] / cs.height, cx = Math.floor(cs.width * 0.3);
        var n = new S9(f);
        n.setCapInsets(cc.rect(cx, 1, Math.max(1, cs.width - 2 * cx), Math.max(1, cs.height - 2)));
        n.setContentSize(cc.size(Math.max(2 * cx + 2, box[2] / k), cs.height));
        n.setScale(this._es * k);
        n.setPosition(box[0] * this._es, box[1] * this._es);
        this._overBody.addChild(n, z || 1);
        return n;
    },

    /**
     * Tiêu đề UỐN theo biển tên cong của khung (anh 02/11: "Popup clear level text cần uốn theo slot"): từng chữ trên
     * cung bán kính R đv (tâm cung dưới chữ), xoay theo tiếp tuyến; tâm chữ giữa ở ô đo T. Khoảng cách chữ lấy từ bề
     * ngang chuỗi con (giữ kerning), KHÔNG ép ngang từng chữ (cách _ppArc cũ nén chữ -> chữ gần chữ xa, đè nhau). Dài
     * quá maxW đv thì thu ĐỀU cả cụm. Bóng khối 3D như _eTitle.
     *
     * Tâm chữ i = bề ngang chuỗi con TỚI HẾT chữ i trừ nửa bề ngang riêng chữ i (anh 05/11: "chữ l ko viết hoa, các kí
     * tự đè lên nhau"). Cách cũ lấy trung bình hai chuỗi con [0, i) và [0, i] rồi trừ 2 x viền - đúng với harness cũ
     * nhưng sai trên JSB: Label TTF của cocos (CCLabelTextFormatter) KHÔNG tính viền vào bề ngang và BỎ dấu cách cuối
     * chuỗi -> chữ đầu lệch sang phải một viền (E đè chân L, L như chữ thường), chữ sau dấu cách lùi nửa dấu cách
     * ("LEVEL10CLEAR!" dính nhau). Chuỗi con luôn kết thúc ở chữ (bỏ qua dấu cách) nên hai kiểu đo cùng cho một kết quả.
     */
    _eArc: function (str, T, tc, R, maxW) {
        if (typeof cc.RenderTexture === 'function' && this._eArcRT(str, T, tc, R, maxW)) return;
        // Không dựng được RenderTexture (harness Node không có) -> kiểu cũ, mỗi chữ một nhãn.
        var s = this._es, fill = tc[0], out = tc[1], i;
        var fx = T[2] / ON_CAP_K * s, fs = Math.max(9, Math.round(fx));
        var ow = out ? Math.max(1, Math.round(T[2] * (tc[2] || 0.19) * s)) : 0;
        var wOf = function (x) { return onTxt(x, fs, fill, ow, out || undefined).getContentSize().width; };
        // Soát máy 05/11 (v16): dấu cách của font trên JSB hẹp hơn harness -> "LEVEL 1CLEAR!" dính từ. Mỗi dấu cách
        // cộng thêm 0,24 cỡ chữ (dời mọi chữ sau nó + bề ngang cả cụm) cho khoảng trắng giữa các từ rõ như nhãn liền.
        var mid = [], gap = fs * 0.24, nsp = 0;
        for (i = 0; i < str.length; i++) {
            if (str.charAt(i) === ' ') { nsp++; mid.push(0); continue; }
            mid.push(wOf(str.slice(0, i + 1)) - wOf(str.charAt(i)) / 2 + nsp * gap);
        }
        var tot = wOf(str) + nsp * gap, k = fx / fs;
        if (maxW && tot * k > maxW * s) k = maxW * s / tot;
        var Rp = R * s, x0 = T[0] * s, y0 = T[1] * s, sh = Math.max(2, Math.round(T[2] * 0.12 * s));
        for (i = 0; i < str.length; i++) {
            var ch = str.charAt(i);
            if (ch === ' ') continue;
            var a = (mid[i] - tot / 2) * k / Rp;
            var t = onTxt(ch, fs, fill, ow, out || undefined);
            if (Math.abs(k - 1) > 0.005) t.setScale(k);
            t.setRotation(a * 180 / Math.PI);
            t.setPosition(x0 + Rp * Math.sin(a), y0 - Rp * (1 - Math.cos(a)));
            if (out) {
                try { t.enableShadow(cc.color(out[0], out[1], out[2], 255), cc.size(0, -sh), 0); } catch (e) {}
            }
            this._overBody.addChild(t, 3);
        }
    },

    /**
     * Tiêu đề cong = MỘT nhãn liền rồi uốn (anh 05/11: "các chữ vẫn bị đè lên nhau, sao ko làm 1 text rồi uốn cong
     * luôn?"). Mỗi chữ một nhãn thì viền chữ sau vẽ đè lên ruột chữ trước; nhãn liền (Label::onDraw) vẽ viền MỌI chữ
     * một lượt rồi mới tới ruột, nên chữ không bao giờ đè nhau, khoảng cách là kerning gốc của font. Nhãn vẽ vào
     * RenderTexture một lần, cắt dải dọc ARC_STRIP texel, mỗi dải neo ở đường giữa chữ, đặt lên cung bán kính R (tâm
     * cung dưới chữ) và xoay theo tiếp tuyến -> nửa trên giãn, nửa dưới co liền mạch như uốn ảnh. Khe hở / chồng giữa
     * hai dải ở mép chữ ~0,1 px.
     *
     * Sắc nét: RT 1 đv = 1 texel (contentScaleFactor 1), nên nhãn dựng ở cỡ px KHUNG (r = px khung / đv) và dải thu
     * 1/r - lên màn 1 texel = 1 px. Dải là ảnh alpha nhân sẵn (vẽ vào RT trong suốt) -> blend ONE / 1-SRC_ALPHA,
     * opacityModifyRGB cho lúc mờ dần. RT + nhãn nằm (ẩn) trong cây để không bị JSB nhả trước khi renderer chạy lệnh
     * vẽ chụp (lệnh nằm trong hàng của khung này, trước lượt visit cảnh - như RP._blurRender, GUIsPortrait.js).
     * false = không dựng được RT.
     */
    _eArcRT: function (str, T, tc, R, maxW) {
        var s = this._es, fill = tc[0], out = tc[1], i;
        var fx = T[2] / ON_CAP_K * s, fs = Math.max(9, Math.round(fx));
        var ow = out ? Math.max(1, Math.round(T[2] * (tc[2] || 0.19) * s)) : 0;
        var sh = Math.max(2, Math.round(T[2] * 0.12 * s));
        var r = 1;
        try { r = cc.view.getScaleY(); } catch (e) { r = 1; }
        if (!(r >= 1)) r = 1;
        if (r > 3) r = 3;
        var owR = Math.round(ow * r), shR = Math.round(sh * r);
        var lab = onTxt(str, Math.round(fs * r), fill, owR, out || undefined);
        if (out) {
            try { lab.enableShadow(cc.color(out[0], out[1], out[2], 255), cc.size(0, -shR), 0); } catch (e) {}
        }
        var cs = lab.getContentSize(), pad = owR + 4;
        var Wt = Math.ceil(cs.width + pad * 2), Ht = Math.ceil(cs.height + pad * 2 + shR);
        var rt = null, spr = null;
        try { rt = new cc.RenderTexture(Wt, Ht); spr = rt.getSprite(); } catch (e) { spr = null; }
        if (!spr) return false;
        var hold = new cc.Node();
        hold.setCascadeOpacityEnabled(true);
        this._overBody.addChild(hold, 3);
        rt.setVisible(false);
        hold.addChild(rt);
        rt.addChild(lab);
        var cy = pad + shR + cs.height / 2;      // đường giữa chữ, texel từ đáy RT
        lab.setPosition(Wt / 2, cy);
        var begun = false;
        cc.director.pushMatrix(0);               // MATRIX_STACK_MODELVIEW
        try {
            cc.director.loadIdentityMatrix(0);
            // JSB beginWithClear phải đủ 6 tham số (r, g, b, a, depth, stencil) - xem RP._blurRender
            rt.beginWithClear(0, 0, 0, 0, 1, 0);
            begun = true;
            lab.visit();
        } catch (e) {
            cc.log('Onet _eArcRT: ' + e);
        } finally {
            if (begun) rt.end();
            cc.director.popMatrix(0);
        }
        if (!begun) { hold.removeFromParent(); return false; }
        // cỡ: như _eArc (bù làm tròn cỡ font, dài quá maxW thì thu đều); bề ngang chữ theo đv = cs.width / r
        var k = fx / fs;
        if (maxW && cs.width / r * k > maxW * s) k = maxW * s * r / cs.width;
        var tex = spr.getTexture(), sc = k / r, Rp = R * s, x0 = T[0] * s, y0 = T[1] * s, ay = cy / Ht;
        for (i = 0; i * ON_ARC_STRIP < Wt; i++) {
            var x = i * ON_ARC_STRIP, w = Math.min(ON_ARC_STRIP, Wt - x);
            var st = new cc.Sprite(tex, cc.rect(x, 0, w, Ht));
            st.setFlippedY(true);                // ảnh RT lật dọc (gốc GL ở đáy)
            st.setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_ALPHA);
            st.setOpacityModifyRGB(true);
            st.setAnchorPoint(cc.p(0.5, ay));
            st.setScale(sc);
            var a = (x + w / 2 - Wt / 2) * sc / Rp;
            st.setRotation(a * 180 / Math.PI);
            st.setPosition(x0 + Rp * Math.sin(a), y0 - Rp * (1 - Math.cos(a)));
            hold.addChild(st);
        }
        return true;
    },

    /** Rung nhẹ cả bảng kết màn (sao vàng đập vào ô): lệch vài px qua lại rồi về đúng chỗ + tiếng "cạch". */
    _eShake: function () {
        var b = this._overBody;
        if (!b || this._dead) return;
        var x0 = this._ecx, y0 = this._ecy, a = Math.max(2, 4 * this._es);
        b.stopActionByTag(77);
        b.setPosition(x0, y0);
        var act = cc.sequence(cc.moveTo(0.035, cc.p(x0 + a, y0 - a * 0.5)), cc.moveTo(0.035, cc.p(x0 - a * 0.8, y0 + a * 0.4)),
                              cc.moveTo(0.035, cc.p(x0 + a * 0.45, y0 - a * 0.2)), cc.moveTo(0.035, cc.p(x0, y0)));
        act.setTag(77);
        b.runAction(act);
        try { OnetSoundEngine.playSelect(); } catch (e) {}
    },

    /** Vùng bấm theo hộp [x, y, w, h] đv (toạ độ màn tuyệt đối, như _overHit cũ). */
    _eHit: function (box, act) {
        var s = this._es;
        this._overHit.push({ x: this._ecx + (box[0] - box[2] / 2) * s, y: this._ecy + (box[1] - box[3] / 2) * s,
                             w: box[2] * s, h: box[3] * s, act: act });
    },

    _drawOverlay: function () {
        var kind = this._overKind, A = this._endArt(kind), t = onSkinTheme(), pal = onPal();
        var I = ON_END_ART.ink, body = this._overBody, i, dk = [I.dark[0], null], self = this;
        var tc = (ON_END_ART[t] && ON_END_ART[t].title) || ON_END_ART.jungle.title || [pal.title, pal.out, 0.14];
        body.removeAllChildren();
        body.stopAllActions();
        body.setOpacity(255);
        this._overHit = [];
        this._endSetup(A);
        var s = this._es;
        // Lần vẽ đầu (anh 05/11 "wow"): khối bung 0,55 -> 1,04 -> 1, rồi tiêu đề (bảng thắng Rừng: từng chữ) -> ô điểm
        // (đếm lên) -> xu (đếm lên) -> từng nút nảy lên lần lượt, nút chính thở. ĐẾM / THỞ gọi TRƯỚC pop (pop đặt scale 0
        // tới lượt, hai hàm kia đọc scale lúc gọi). Vẽ lại sau x2: chỉ số xu đếm lên + đồng xu phồng + sao toé.
        var fresh = this._overFresh, F = ON_FX, x2fx = this._overJustX2;
        this._overJustX2 = false;
        var pop = function (ns, d) {
            if (!fresh) return;
            for (var q = 0; q < ns.length; q++) if (ns[q]) onFxPop(ns[q], d, { rise: F.itemRise * s });
        };
        // tiêu đề cong: máy = MỘT node (_eArcRT: các dải RT, neo ở tâm bảng - phóng quanh đó là lệch) -> hiện dần + trồi
        // lên (dải là sprite thường, mờ được); harness / không có RT = mỗi chữ một nhãn -> từng chữ bật so le
        var popTitle = function (c0, d) {
            if (!fresh) return;
            var ks = body.getChildren().slice(c0);
            if (ks.length === 1) { onFxFadeRise(ks[0], d, F.itemRise * s, F.itemIn); return; }
            for (var q = 0; q < ks.length; q++) onFxPop(ks[q], d + q * F.letterGap, { rise: F.itemRise * s });
        };
        var count = function (n, to, d, pre, suf) { if (fresh && to > 0) onFxCount(n, 0, to, d, pre, suf, 0.55); };
        var breathe = function (ns, d) {
            for (var q = 0; q < ns.length; q++) if (ns[q]) onFxBreathe(ns[q], fresh ? d : 0);
        };
        var c0 = body.getChildrenCount();

        var fr = new cc.Sprite('res/Onet/on_' + t + '_pe_' + (kind === 'win' ? 'win' : 'lose') + '.webp');
        fr.setScale(s / ON_PE_K);
        fr.setPosition(A.f[0] * s, A.f[1] * s);
        body.addChild(fr, 0);

        var dim = cc.color(150, 150, 150);
        if (kind === 'win') {
            if (ON_END_ARC[t]) this._eArc('LEVEL ' + this._level + ' CLEAR!', A.title, tc, ON_END_ARC[t], A.title[3] * 1.18);
            else this._eTitle('LEVEL ' + this._level + ' CLEAR!', A.title, tc);
            popTitle(c0, F.itemAt);
            // 3 ô sao (anh 02/11: "để sẵn 3 sao xám, sao vàng lần lượt đập vào, hơi rung nhẹ gui"): sao xám nằm sẵn cả 3 ô;
            // sao vàng từ to gấp 2,4 + trong suốt ĐẬP xuống đúng ô (nhanh dần), mỗi cú đập cả bảng rung nhẹ. Vẽ lại sau
            // x2 (_overFresh = false) thì sao vàng đứng yên.
            for (i = 0; i < ON_STAR_MAX; i++) {
                this._ePiece('star0', A['st' + (i + 1)], 2);
                if (i >= this._overStar) continue;
                var st = this._ePiece('star', A['st' + (i + 1)], 3);
                if (this._overFresh) {
                    var sx = st.getScaleX(), sy = st.getScaleY();
                    st.setScale(sx * 2.4, sy * 2.4);
                    st.setOpacity(0);
                    st.runAction(cc.sequence(cc.delayTime(0.32 + 0.3 * i),
                                             cc.spawn(cc.scaleTo(0.18, sx, sy).easing(cc.easeIn(2.2)), cc.fadeIn(0.1)),
                                             cc.callFunc(this._eShake, this),
                                             cc.callFunc((function (p) {
                                                 return function () { self._eBurst(p.x, p.y); };
                                             })(st.getPosition()))));
                }
            }
            if (ON_KIT[t]) {
                // ô SCORE thu mỗi mép ON_END_TRIM đv (Rừng: mép trái đè lên tay khỉ - anh 02/11 "slot đè lên tay
                // khỉ"), Scale9 giữ góc; nhãn + số xếp GIỮA ô, nhỏ đi 15 %, chừa lề trên / dưới (anh: "score đang bị
                // chạm vào vạch trên")
                var bxA = [A.box[0], A.box[1], A.box[2] - 2 * (ON_END_TRIM[t] || 0), A.box[3]];
                var lc = A.tLab[2] * 0.85, nc = A.tNum[2] * 0.85, gp = 4, top = bxA[1] + (lc + gp + nc) / 2;
                var wb = this._ePiece9('box', bxA);
                var wl = this._eTxt('SCORE', [bxA[0], top - lc / 2, lc, A.tLab[3] * 0.85], dk);
                var wn = this._eTxt('' + this._score, [bxA[0], top - lc - gp - nc / 2, nc, A.tNum[3] * 0.85], dk, 0.5, bxA[2] * 0.86);
            } else {
                var wb = this._ePiece('box', A.box);
                var wl = this._eTxt('SCORE', A.tLab, dk);
                var wn = this._eTxt('' + this._score, A.tNum, dk, 0.5, A.box[2] * 0.86);
            }
            count(wn, this._score, F.itemAt + 2 * F.itemGap + 0.1);
            pop([wb, wl, wn], F.itemAt + 2 * F.itemGap);
            var wc = this._ePiece('coin', A.coin, 2);
            var tot = this._overCoins + this._overBonus;
            var wt = this._eTxt('+' + tot, A.tCoin, I.coinW, 0);
            count(wt, tot, F.itemAt + 4 * F.itemGap + 0.1, '+');
            pop([wc, wt], F.itemAt + 4 * F.itemGap);
            if (x2fx) {
                // vừa xem xong quảng cáo x2: số xu đếm từ phần cũ lên gấp đôi, đồng xu phồng + sao toé
                onFxCount(wt, this._overCoins, tot, 0.05, '+', '', 0.5);
                onFxBump(wc);
                this._eBurst(A.coin[0] * s, A.coin[1] * s, 40);
            }
            // x2: xem quảng cáo thưởng một lần; đã nhân đôi (hoặc không có xu) thì nút nhuộm tối, không bấm
            var x2ok = (this._overCoins > 0 && this._overBonus === 0);
            var bx = this._ePiece('bx2', A.bx2), lx = this._eTxt('x2 COINS', A.tX2, I.tX2);
            if (x2ok) this._eHit(A.bx2, 'o:x2');
            else { bx.setColor(dim); lx.setColor(dim); }
            pop([bx, lx], F.itemAt + 5 * F.itemGap);
            var bn = this._ePiece('bnext', A.bnext), ln = this._eTxt('NEXT LEVEL', A.tNext, I.tNext);
            this._eHit(A.bnext, 'o:go');
            breathe([bn, ln], F.itemAt + 6 * F.itemGap + F.itemIn + 0.1);
            pop([bn, ln], F.itemAt + 6 * F.itemGap);
        } else if (kind === 'lose') {
            pop([this._eTitle('TIME UP!', A.title, tc)], F.itemAt);
            var pb = this._ePiece('boxp', A.boxp), pl = this._eTxt('PAIRS', A.tPLab, dk);
            var pn = this._eTxt(this._pairs + '/' + this._def.pairs, A.tPNum, dk, 0.5, A.boxp[2] * 0.84);
            count(pn, this._pairs, F.itemAt + F.itemGap + 0.1, '', '/' + this._def.pairs);
            pop([pb, pl, pn], F.itemAt + F.itemGap);
            var sb = this._ePiece('boxs', A.boxs), sl = this._eTxt('SCORE', A.tSLab, dk);
            var sn = this._eTxt('' + this._score, A.tSNum, dk, 0.5, A.boxs[2] * 0.84);
            count(sn, this._score, F.itemAt + 2 * F.itemGap + 0.1);
            pop([sb, sl, sn], F.itemAt + 2 * F.itemGap);
            var lc2 = this._ePiece('coin', A.coin, 2), ltot = this._overCoins + this._overBonus;
            var lt = this._eTxt('+' + ltot, A.tCoin, I.coinL, 0, A.bx2[0] - A.bx2[2] / 2 - A.tCoin[0] + A.tCoin[3] / 2 - 4);
            count(lt, ltot, F.itemAt + 3 * F.itemGap + 0.1, '+');
            pop([lc2, lt], F.itemAt + 3 * F.itemGap);
            if (x2fx) {
                onFxCount(lt, this._overCoins, ltot, 0.05, '+', '', 0.5);
                onFxBump(lc2);
                this._eBurst(A.coin[0] * s, A.coin[1] * s, 40);
            }
            var lx2ok = (this._overCoins > 0 && this._overBonus === 0);
            var lbx = this._ePiece('bx2', A.bx2), llx = this._eTxt('x2 COINS', A.tX2, I.tX2);
            if (lx2ok) this._eHit(A.bx2, 'o:x2');
            else { lbx.setColor(dim); llx.setColor(dim); }
            pop([lbx, llx], F.itemAt + 4 * F.itemGap);
            var rb = this._ePiece('bretry', A.bretry), rl = this._eTxt('RETRY', A.tRetry, I.tRetry);
            this._eHit(A.bretry, 'o:retry');
            breathe([rb, rl], F.itemAt + 5 * F.itemGap + F.itemIn + 0.1);
            pop([rb, rl], F.itemAt + 5 * F.itemGap);
            var hb = this._ePiece('bhome', A.bhome), hl = this._eTxt('HOME', A.tHome, I.tHome);
            this._eHit(A.bhome, 'o:home');
            pop([hb, hl], F.itemAt + 6 * F.itemGap);
        } else {
            pop([this._eTitle('TIME UP!', A.title, tc)], F.itemAt);
            var vb = this._ePiece('boxr', A.boxr), vt = this._eTxt('+' + (ON_TIME_BONUS * 2) + 's', A.tRev, dk, 0);
            count(vt, ON_TIME_BONUS * 2, F.itemAt + F.itemGap + 0.1, '+', 's');
            pop([vb, vt], F.itemAt + F.itemGap);
            pop([this._eTxt('WATCH A VIDEO TO KEEP PLAYING', A.tNote, dk)], F.itemAt + 2 * F.itemGap);
            var wb2 = this._ePiece('bwatch', A.bwatch), wl2 = this._eTxt('WATCH', A.tWatch, I.tWatch);
            this._eHit(A.bwatch, 'o:watch');
            breathe([wb2, wl2], F.itemAt + 3 * F.itemGap + F.itemIn + 0.1);
            pop([wb2, wl2], F.itemAt + 3 * F.itemGap);
            // WATCH (hồi sinh) lấp lánh ở góc trên phải nút
            onFxTwinkle(body, (A.bwatch[0] + A.bwatch[2] * 0.42) * s, (A.bwatch[1] + A.bwatch[3] * 0.32) * s, 22 * s,
                        fresh ? F.itemAt + 3 * F.itemGap + F.itemIn + 0.3 : 0, 2.0, 5);
            var gb = this._ePiece('bgive', A.bgive), gl = this._eTxt('GIVE UP', A.tGive, I.tGive);
            this._eHit(A.bgive, 'o:giveup');
            pop([gb, gl], F.itemAt + 4 * F.itemGap);
        }

        // bật ra khi mở như popup sảnh (anh 02/11 "popup nào xuất hiện cũng cần action"; 05/11: 0,55 -> 1,04 -> 1 cả
        // khối, ON_FX); vẽ lại sau x2 thì không bật lại
        if (this._overFresh) onFxBox(body);
        else body.setScale(1);
        this._overFresh = false;
    },


    /**
     * Chạm vào bảng kết màn.
     *
     * Thắng thì đi thẳng sang màn kế NGAY TRONG LỚP NÀY (không dựng lại scene):
     * qua màn là chuyện xảy ra hàng chục lần một buổi chơi, mà dựng lại scene là
     * nạp lại sảnh rồi lại nạp lại lớp chơi. Thua (mẫu anh chọn 01/11): RETRY chơi
     * lại đúng màn này ngay trong lớp, HOME về sảnh (đổi độ khó / mua vật phẩm).
     * Bảng hồi sinh ('revive'): WATCH / GIVE UP gọi callback của _timeUp.
     *
     * Cả hai nhánh đều đi qua CasualAds.roundEnded để quảng cáo chèn được đếm
     * đúng nhịp chung của cả app. Và đây là chỗ chiếu DUY NHẤT của game: _timeUp
     * trước kia còn bắn thêm một cú ở giây đồng hồ vừa cạn, cú đó luôn đóng dấu mốc
     * van 60 giây bên Java trước nên cú ở đây luôn bị chặn. Đã bỏ (xem _timeUp).
     * Đừng nhét quảng cáo trở lại vào khoảnh khắc hết giờ, sẽ vô hiệu hoá chỗ này.
     */
    _onOverlayTap: function (loc) {
        var i, b, act = null;
        var hits = this._overHit || [];
        for (i = 0; i < hits.length; i++) {
            b = hits[i];
            if (loc.x < b.x || loc.x > b.x + b.w || loc.y < b.y || loc.y > b.y + b.h) continue;
            act = b.act;
            break;
        }
        if (!act) return;                  // trượt ra ngoài nút: không làm gì
        if (this._state === 'revive') {
            if (Date.now() < (this._revDeaf || 0)) return;      // chạm thừa của cú bấm cuối ván
            var cb = act === 'o:watch' ? this._revYes : (act === 'o:giveup' ? this._revNo : null);
            if (!cb) return;
            this._revYes = this._revNo = null;
            this._state = 'waitad';
            // rút bảng (0,12 s) rồi mới gọi: WATCH ẩn cả lớp mờ (quảng cáo hồi sinh), GIVE UP giữ lớp mờ cho bảng thua
            // bung ra ngay tại chỗ (không nháy lớp mờ)
            this._overClose(cb, act === 'o:watch');
            return;
        }
        if (act === 'o:x2') { this._onOverlayX2(); return; }

        var self = this;
        var won = (this._state === 'clear');
        this._state = 'waitad';
        // Lần qua màn ĐẦU TIÊN (thắng màn 1 -> sang màn 2) không chiếu quảng cáo chèn (anh 02/11)
        var after = (won && this._level === 1) ? function (f) { f(); } : function (f) { CasualAds.roundEnded(f); };
        // bảng rút (0,12 s, lớp mờ ở lại tới _reset) rồi mới qua quảng cáo chèn / sang màn / về sảnh (05/11)
        this._overClose(function () { after(function () {
            // Quảng cáo chèn xen vào giữa: lúc quay lại, layer có thể đã chết vì
            // người chơi bấm BACK trong lúc quảng cáo đang chiếu. _reset() dựng
            // lại toàn bộ bàn (DrawNode + hàng chục sprite) nên tuyệt đối không
            // được chạy trên xác layer.
            if (self._dead) return;
            if (won) {
                // màn KẾ của màn vừa thắng - KHÔNG phải màn cao nhất đã mở (anh 02/11: chơi lại màn 11 thắng, NEXT nhảy
                // sang 100 vì cheat đã mở hết 100 màn)
                self._level = self._level + 1;
                self._reset();
            } else if (act === 'o:retry') {
                self._reset();             // chơi lại đúng màn vừa thua (_reset đọc this._level)
            } else {
                self._quitToLobby();
            }
        }); }, false);
    },

    /**
     * Nút X2 COINS của bảng kết màn: xem hết một quảng cáo thưởng thì được cộng
     * THÊM đúng số coin vừa nhận (tức thành gấp đôi).
     *
     * Ba điều phải giữ đúng, cả ba đều đã cắn ở game khác một lần:
     *   1. Đặt _state = 'waitad' trong lúc quảng cáo chạy. Không có nó thì chạm
     *      vào màn quảng cáo lọt xuống dưới và người chơi bấm CONTINUE mất bảng.
     *   2. Kiểm _dead sau khi quảng cáo trả về. Người chơi bấm BACK giữa chừng là
     *      lớp này đã chết, mà _drawOverlay thì đụng DrawNode native.
     *   3. Xem hỏng (kho rỗng, mạng chết) thì TRẢ LẠI nút chứ không nuốt lượt.
     *      Người chơi không xem được quảng cáo không phải lỗi của người chơi.
     */
    _onOverlayX2: function () {
        if (this._overAdBusy || this._overBonus > 0 || this._overCoins <= 0) return;
        this._overAdBusy = true;

        var self = this;
        var back = this._state;            // 'clear' hoặc 'over', phải trả lại đúng
        this._state = 'waitad';
        this._watchAd(function (ok) {
            if (self._dead) return;
            self._state = back;
            self._overAdBusy = false;
            if (ok) {
                // Ghi vào hồ sơ TRƯỚC rồi mới vẽ: ghi chỉ đụng localStorage nên
                // luôn xong, còn vẽ thì có thể sập. Mất coin vì lỗi vẽ là thứ
                // người chơi không đời nào hiểu được.
                ONProfile.addCoins(self._overCoins);
                self._overBonus = self._overCoins;
                self._overJustX2 = true;   // _drawOverlay: số xu đếm lên gấp đôi + đồng xu phồng + sao toé
                try { OnetSoundEngine.playCoin(); } catch (exc) {}
            }
            self._drawOverlay();
        });
    },

    /**
     * Quảng cáo thưởng. Mượn thẳng _onWatchAd của OnetLobby.js — hai file luôn
     * nạp cùng nhau (cùng một phần game trên CDN), và cái đồng hồ 15 giây + cờ
     * "got" + nhánh "không hiện được thì trả false" trong đó đã chạy thật ở popup
     * điểm danh. Viết lại lần hai là có ngày hai bản lệch nhau.
     */
    _watchAd: function (cb) {
        if (typeof _onWatchAd !== 'function') { cb(false); return; }
        try { _onWatchAd(cb); } catch (ex) { cb(false); }
    },

    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        cc.director.runScene(new OnetGameScene());
    },
    /** Nhãn LV; Biển = "LV" vàng + số trắng hai nhãn liền, cụm căn giữa _lvCX, dài quá chip thì ép ngang cả cụm. */
    _placeLv: function () {
        var g = this._lvGold, nl = this._lvLbl, C = this._lvChip;
        if (!g || !nl) {
            if (C && nl) {
                // ô dài theo SỐ CHỮ SỐ (anh 05/11: "mới LV 4 text đã tràn ra, cho slot dài hơn"): ruột ô = rộng - viền gỗ
                // ON_LV_PAD hai bên phải chứa chuỗi mẫu toàn '0' (chữ số rộng nhất -> LV 1-9 cùng một cỡ, 10-99 một cỡ)
                // + viền chữ + khe ON_LV_GAP. Cũ: chữ + 16 đv - không trừ viền gỗ ~8 đv / bên, không tính viền chữ (JSB
                // không tính viền vào bề ngang nhãn) -> ô Rừng (58 đv) giữ nguyên cỡ tới LV 9, chữ đè lên viền.
                // Tối đa C.max (sát tấm đồng hồ), không ngắn hơn cỡ gốc; mép trái đứng yên, chữ giữa ô.
                var lv = 'LV ' + (this._level || 1), pad = 2 * (C.ow + ON_LV_PAD + ON_LV_GAP);
                nl.setString(lv.replace(/[0-9]/g, '0'));
                var w = Math.min(C.max, Math.max(C.w0, nl.getContentSize().width + pad));
                if (Math.abs(w - C.w) > 0.01) {
                    C.w = w;
                    C.sp.setContentSize(cc.size(w * ON_BH_K, C.h));
                    C.sp.setPositionX(C.l + w / 2);
                    // chữ ĐÚNG giữa ô (bỏ lệch C.dx đo trên chữ "LV 1" mockup: Rừng +5 đv -> ô dài ra thì chữ lệch phải)
                    nl.setPositionX(C.l + w / 2);
                }
                nl._maxW = w - pad;
            }
            this._hudSet(nl, 'LV ' + (this._level || 1));
            return;
        }
        nl.setString('' + (this._level || 1));
        var wg = g.getContentSize().width, tw = wg + this._lvSp + nl.getContentSize().width;
        var lk = (nl._maxW && tw > nl._maxW) ? nl._maxW / tw : 1, lx = this._lvCX - tw * lk / 2;
        g.setScaleX(lk);
        nl.setScaleX(lk);
        g.setPositionX(lx);
        nl.setPositionX(lx + (wg + this._lvSp) * lk);
    },

    /** Đổi chuỗi nhãn HUD; dài quá bề ngang chip (t._maxW, đv) thì ép ngang. */
    _hudSet: function (t, str) {
        if (!t) return;
        t.setString(str);
        if (!t._maxW) return;
        var w = t.getContentSize().width;
        t.setScaleX(w > t._maxW ? t._maxW / w : 1);
    },

    _refreshHUD: function () {
        this._placeLv();
        // Ví đi cùng nhịp với nhãn vật phẩm: mọi đường tiêu coin trong màn là mua vật phẩm, và chỗ nào mua xong cũng
        // gọi _refreshHUD.
        this._hudSet(this._coinLbl, '' + ONProfile.coins());
        for (var i = 0; i < this._boost.length; i++) {
            var u = this._boost[i], b = u.b;
            var n = ONProfile.propCount(b.id);
            if (b.id === 'hint') n += ONProfile.freeHints();
            // Hết hàng thì hiện GIÁ chứ không "0": nút vẫn bấm được (nó tự mua).
            this._boostLabel(u, n);
        }
    },

    /**
     * Thanh giờ: ProgressTimer cắt từ PHẢI về (phần còn lại co dần về đầu trái), chỉ đổi phần trăm — gọi mỗi giây
     * (xem _updateFrame), không dựng lại node. Mua thêm giờ có thể vượt 100%: kẹp khi vẽ.
     */
    _drawBar: function () {
        this._drawFill();
        var s = Math.max(0, Math.ceil(this._timeLeft));
        var m = Math.floor(s / 60), ss = s % 60;
        this._timeLbl.setString(m + ':' + (ss < 10 ? '0' + ss : ss));
    },


    /**
     * Thanh giờ, gọi MỖI KHUNG (anh 01/11: "chạy giật không mượt"): dài = phần giờ còn lại. Viên nang ĐẦY (đầu trái bo +
     * khúc giữa + đầu phải bo) bị CẮT VUÔNG dần từ phải (anh 02/11: "ban đầu vẫn bo tròn, đếm lùi dần, chạy ở đoạn giữa
     * là thẳng vì đã qua đoạn tròn"): đầy -> hai đầu bo; qua khỏi đầu phải -> mép phải thẳng; còn trong đầu trái -> cắt
     * luôn đầu trái. Cắt khúc đầu = setTextureRect giữ phần trái của khung. Chỉ đổi vị trí / scaleX / ô texture /
     * opacity của 9 sprite dựng sẵn ở _buildHUD; bề dài không đổi quá 0,25 đv thì thôi không đụng.
     */
    _drawFill: function () {
        var B = this._bar;
        if (!B) return;
        var full = Math.max(this._total || 0, this._barMax || 0);     // +30s vượt tổng: thanh đầy = số giây mới
        var f = full > 0 ? (this._timeLeft / full) : 0;
        if (f < 0) f = 0;
        if (f > 1) f = 1;
        var len = B.max * f;
        if (Math.abs(len - B.w) < 0.25 && B.f !== undefined && Math.abs(f - B.f) < 0.004) return;
        B.w = len;
        B.f = f;
        // màu: xanh tới 60% -> vàng dần (đủ vàng ở 40%) -> đỏ dần (đủ đỏ ở 20%) - anh 02/11 "màu đổi sớm hơn 1 chút"
        // (cũ: vàng từ 50%, đỏ chỉ đủ khi về 0)
        var op = f >= 0.6 ? [255, 0, 0] : (f >= 0.4 ? [Math.round(255 * (f - 0.4) / 0.2), 255, 0]
                 : (f >= 0.2 ? [0, Math.round(255 * (f - 0.2) / 0.2), 255] : [0, 0, 255]));
        var s0 = B.s, mEnd = B.max - B.capR;          // mép trái khúc đầu phải khi đầy
        var clip = function (sp, rc, w) {               // giữ phần TRÁI rộng w đv của khúc đầu, mép phải cắt thẳng
            if (!rc) return;
            var wp = Math.max(0.5, Math.min(rc.width, w / s0));
            sp.setTextureRect(cc.rect(rc.x, rc.y, wp, rc.height), false, cc.size(wp, rc.height));
        };
        for (var i = 0; i < 3; i++) {
            var P = B.col[i], on = (len > 0.5 && op[i] > 0);
            P.l.setVisible(on);
            P.m.setVisible(on && len > B.cap + 0.1);
            P.r.setVisible(on && len > mEnd + 0.1);
            if (!on) continue;
            P.l.setOpacity(op[i]); P.m.setOpacity(op[i]); P.r.setOpacity(op[i]);
            clip(P.l, P.lr, Math.min(len, B.cap));
            if (len > B.cap + 0.1) P.m.setScaleX(s0 * Math.max(0.01, (Math.min(len, mEnd) - B.cap) / P.mw));
            if (len > mEnd + 0.1) {
                P.r.setPositionX(B.x0 + mEnd);
                clip(P.r, P.rr, len - mEnd);
            }
        }
    },

    /**
     * Một nhịp nháy của thanh giờ, gọi cùng tiếng tick mỗi giây trong 10 giây cuối (anh 05/11: "progress khi có tiếng tick
     * sắp hết giờ thì cũng nhấp nháy"): mờ nhanh 0,12 s rồi sáng lại 0,38 s - tick sau lại nháy, nên nhịp nháy trùng nhịp
     * tiếng và tự tắt khi không còn tick (+30s / hồi sinh / hết giờ). on = false: dừng ngay, sáng hẳn.
     */
    _barPulse: function (on) {
        var n = this._barNode;
        if (!n) return;
        n.stopActionByTag(ON_BAR_PULSE_TAG);
        n.setOpacity(255);
        if (!on) return;
        var a = cc.sequence(cc.fadeTo(0.12, 70), cc.fadeTo(0.38, 255));
        a.setTag(ON_BAR_PULSE_TAG);
        n.runAction(a);
    },

    _loadInt: function (key) {
        try { var raw = cc.sys.localStorage.getItem(key); return raw ? (parseInt(raw, 10) || 0) : 0; }
        catch (ex) { return 0; }
    },
    _saveInt: function (key, v) {
        try { cc.sys.localStorage.setItem(key, '' + v); } catch (ex) {}
    },

    // ── khung hình ──────────────────────────────────────────────────

    /**
     * Lưới an toàn cho cả khung hình — bắt buộc, xem ghi chú đầu file.
     */
    update: function (dt) {
        try {
            this._updateFrame(dt);
        } catch (err) {
            this._onFrameError(err);
        }
    },

    _onFrameError: function (err) {
        this._errCount = (this._errCount || 0) + 1;
        // In MỘT LẦN. Lỗi giữa update gần như luôn lặp lại ở mọi khung sau; in
        // hết thì 60 dòng một giây đẩy trôi mất chính cái stack đầu tiên.
        if (this._errCount > 1) return;
        var msg = (err && err.message) ? err.message : String(err);
        cc.log('ON_FRAME_ERROR state=' + this._state +
               ' lv=' + this._level + ' mode=' + this._mode +
               ' pairs=' + this._pairs +
               ' left=' + (this._board ? onRemaining(this._board) : -1) + ' :: ' + msg);
        if (err && err.stack) cc.log('ON_FRAME_ERROR stack :: ' + err.stack);
    },

    /**
     * Ba việc mỗi khung, không hơn: đếm giờ, tắt đường nối/báo đã hết hạn, và
     * cho con số điểm chạy đuổi theo điểm thật.
     *
     * Thanh giờ CHỈ vẽ lại khi con số giây đổi. Vẽ mỗi khung là 60 lần clear +
     * dựng lại toàn bộ hình khối của _ui mỗi giây, để đổi một dải rộng thêm 0,4
     * đơn vị mà mắt không thấy.
     *
     * Điểm chạy đuổi vì JSB không có cc.ActionFloat nên phải tự nội suy: tốc độ
     * tỉ lệ với khoảng cách còn lại, cộng 1 để không bao giờ đứng lại cách đích
     * 0,4 điểm.
     */
    _updateFrame: function (dt) {
        if (!this._ready) return;
        if (dt > 0.05) dt = 0.05;
        this._t += dt;

        if (this._lineUntil && this._t > this._lineUntil) {
            this._lineUntil = 0;
            this._lineDn.clear();
        }
        if (this._toastUntil && this._t > this._toastUntil) {
            this._toastUntil = 0;
            // Thu nhỏ rồi mới ẩn, chứ không tắt phụt. Không mờ dần được (ccui.Text
            // không nhận setOpacity trên JSB này) nên co lại là cách duy nhất còn
            // lại để tấm biển "đi ra" thay vì biến mất.
            var node = this._toastNode;
            node.stopAllActions();
            node.runAction(cc.sequence(
                cc.scaleTo(0.12, 0.72),
                cc.callFunc(function () { node.setVisible(false); })
            ));
        }
        if (this._hint && this._t > this._hintUntil) {
            this._hint = null;
            this._redrawCells();
        }
        // Quân đã trượt xong: mở khoá chạm và dò bế tắc. Nằm NGOÀI nhánh 'play'
        // có chủ ý — xem _afterMove.
        if (this._moveUntil && this._t > this._moveUntil) this._afterMove();

        if (this._state === 'play') {
            this._timeLeft -= dt;
            this._drawFill();
            var s = Math.ceil(this._timeLeft);
            if (s !== this._lastTick) {
                this._lastTick = s;
                this._drawBar();
                // Đếm ngược 10 giây cuối. Đây là kênh duy nhất báo sắp thua mà
                // không bắt mắt rời khỏi bàn cờ. Thanh giờ nháy một nhịp cùng
                // mỗi tiếng tick (anh 05/11) - hết tick là hết nháy.
                if (s > 0 && s <= 10) {
                    OnetSoundEngine.playTick();
                    this._barPulse(true);
                }
            }
            if (this._timeLeft <= 0) {
                this._timeLeft = 0;
                this._drawBar();
                this._timeUp();
                return;
            }
        }

        if (this._shown !== this._score) {
            var diff = this._score - this._shown;
            var step = (Math.abs(diff) * 6 + 1) * dt;
            if (step >= Math.abs(diff)) this._shown = this._score;
            else this._shown += (diff > 0 ? step : -step);
            var v = Math.round(this._shown);
            if (v !== this._shownInt) {
                this._shownInt = v;
                this._hudSet(this._scoreLbl, '' + v);
            }
        }
    }
});
