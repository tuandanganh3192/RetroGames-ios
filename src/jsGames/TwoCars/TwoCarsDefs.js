/**
 * TwoCars — TwoCarsDefs.js — hằng số, nhịp độ, và bộ SKIN (ảnh) dùng chung.
 *
 * Reskin 31/10/2026 (anh duyệt mockup Codex): bỏ hẳn hình vẽ DrawNode của bản cũ, mọi thứ là sprite cắt từ mockup.
 * Bốn chủ đề — BEACH (mặc định) + NEON / SPACE / CANDY mua bằng coin, thay cho bảng CAR SKINS cũ. Mỗi chủ đề có
 * đường riêng (tc_<t>_road.webp, nối liền trên-dưới để cuộn), bộ xe + vật ăn + vật né riêng (tc_<t>.webp), và bộ
 * khung sảnh / popup / HUD + nền sảnh + màu chữ riêng (tc_<t>_ui.webp, tc_<t>_bgl.webp, TC_PAL) — anh 31/10: "thay cả
 * theme lobby khi đổi theme". Ảnh dựng bằng tools/tc_art.py.
 *
 * Hệ toạ độ: y HƯỚNG LÊN, đúng hệ gốc của cocos. Vật thể sinh ở trên cao rồi tụt dần về 0, nên "gần người chơi"
 * nghĩa là y NHỎ.
 */

// ── Font ────────────────────────────────────────────────────────────
// Lilita One (OFL) — font của mockup. Một file cho cả điểm lớn lẫn nhãn phụ: bản cũ tách Poppins Bold / SemiBold,
// Lilita chỉ có một độ đậm. Giữ hai tên biến để chỗ gọi cũ không phải sửa.
var TC_FONT       = 'res/TwoCars/tc_lilita.ttf';
var TC_FONT_TITLE = TC_FONT;

// ── Hình học sân ────────────────────────────────────────────────────
// Bốn làn KHÔNG còn chia đều hết bề ngang màn như bản cũ: ảnh đường có lề cát / neon / thiên thạch hai bên, mặt
// đường chỉ là khúc giữa. Mép trái / phải mặt đường (đơn vị thiết kế, màn rộng 500) đo trên chính ảnh đường bằng
// tools/tc_art.py (3 vạch làn sáng nhất) — xem TC_ROAD_ART ở bộ skin bên dưới. Bề ngang một làn = (r - l) / 4, tính
// lúc chạy. Chiều cao màn đọc lúc chạy (500 x 800..1111), đừng ai viết số 800 vào game này.

// Xe đứng ở đâu tính theo chiều cao màn. Thấp quá thì không kịp nhìn, cao quá thì hết chỗ cho HUD.
var TC_CAR_Y_FRAC = 0.17;

// Cỡ sprite đo trên mockup (đv): xe 74 x 110, vật ăn 56, vật né 64. Lớn hơn hẳn bản DrawNode (46 x 74 / 50 / 44)
// vì mockup vẽ thế — làn cũng hẹp lại (~108 thay 125), nên vùng va chạm dưới đây tính lại theo cỡ mới.
var TC_CAR_W     = 74;
var TC_CAR_H     = 110;

// Nửa chiều cao vùng va chạm: vật thể đi qua dải [carY-h, carY+h] là tính chạm. TÁCH theo loại, cùng tinh thần với
// TC_HIT_DX_* bên dưới (tha vật né, rộng tay với vật ăn):
//   vật né  40 — GIỮ ĐÚNG số của bản cũ dù sprite to hơn (chạm mép ngoài là 32 + 55 = 87): dải va chạm dọc chính là
//           thời gian vật né chiếm làn, nới theo cỡ hình là bóp mất ~30% quỹ đổi làn ở tốc độ mở màn (cặp "vuông rồi
//           tròn cùng làn"). Xe lướt qua góc thùng mà không nổ — người chơi không bao giờ kêu chỗ đó.
//   vật ăn  62 — nửa cao xe + 7: vật chạm tới cản trước / cản sau là ăn, khỏi cảnh "chạm rồi mà không ăn".
// Cả hai đều chỉ NỚI quỹ thời gian so với bản cũ (40 / 40), không bóp chỗ nào.
var TC_HIT_H     = 40;   // vật né
var TC_HIT_H_C   = 62;   // vật ăn

var TC_OBJ_R     = 28;   // nửa cạnh vật ăn (sprite 56)
var TC_OBJ_SQ    = 64;   // cạnh vật né

// ── Nửa bề NGANG vùng va chạm ───────────────────────────────────────
//
// So bằng KHOẢNG CÁCH X THẬT giữa tâm xe và tâm vật thể, không so số hiệu làn: số hiệu làn lật ngay khoảnh khắc
// ngón tay chạm màn, còn xe thì còn trượt TC_SWITCH_T giây nữa mới sang tới nơi (anh báo 31/08: vừa chạm để né là
// ô vuông bên kia đã nổ, xe còn chưa rời làn cũ).
//
// Hai làn cùng bên cách nhau một bề làn (~96-108 tuỳ chủ đề), cả hai ngưỡng dưới đây đều nhỏ hơn số đó — không có
// chuyện một vật thể tính là chạm cả hai làn.
//
// Vật né (chạm là CHẾT) tha 20 điểm: chết vì lướt qua đúng cái góc là loại thua người chơi không bao giờ chấp nhận.
// Vật ăn (chạm là ĂN) nới thêm 6: bỏ lỡ một vật ăn cũng là thua, nên chỗ nào nghi ngờ thì cho ăn.
var TC_HIT_DX_S  = TC_OBJ_SQ / 2 + TC_CAR_W / 2 - 20;  // 49
var TC_HIT_DX_C  = TC_OBJ_R      + TC_CAR_W / 2 + 6;   // 71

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
// BỘ SKIN (reskin 31/10/2026)
// ════════════════════════════════════════════════════════════════════
//
// tc_<t>_ui    mảnh sảnh + popup + HUD của chủ đề t — 1,8 px atlas / đv
// tc_<t>       2 xe + 2 vật ăn + 2 vật né của chủ đề t — 2 px atlas / đv (thứ mắt nhìn suốt ván nên nét hơn)
// tc_<t>_road  nền đường chủ đề t, 864 px rộng = 500 đv (1,728 px / đv), nối liền trên-dưới
// tc_<t>_bgl   nền sảnh chủ đề t (864 x 1536)
// tc_thumbs    4 ảnh thẻ chủ đề (cắt từ mockup sảnh Beach), dùng chung mọi chủ đề
//
// Tên frame mang tiền tố tc_<t>_u_ / tc_<t>_ / tc_thumb_: SpriteFrameCache dùng chung cả app và addSpriteFrames BỎ QUA
// tên đã có. MỘT chủ đề nạp tại một thời điểm; đổi chủ đề (mua / chọn ở sảnh) thì gỡ bộ cũ rồi nạp bộ mới, đồng bộ.
var TC_ART_S   = 1.8;
var TC_ART_SC  = 2.0;
var TC_ROAD_K  = 1.728;
var TC_THEMES  = ['beach', 'neon', 'space', 'candy'];

// Chiều cao một khúc đường + mép trái / phải mặt đường (đv). tools/tc_art.py in bảng này — chạy lại tool thì dán lại.
var TC_ROAD_ART = {
    beach: { h: 590.3, l: 33.9, r: 465.6 },
    neon: { h: 818.3, l: 57.3, r: 441.6 },
    space: { h: 794.0, l: 58.4, r: 440.4 },
    candy: { h: 817.1, l: 53.5, r: 445.9 }
};

// Viền ô trống (px atlas, [trái, trên, phải, dưới]) của thẻ chủ đề / thẻ đang chọn / khung xem trước theo chủ đề —
// Scale9 cap của sảnh (TwoCarsLobby). panelLum = độ sáng ruột popup (chọn màu chữ trong popup). tools/tc_art.py in.
var TC_UI_ART = {
    beach: { card: [21, 19, 20, 88], cardOn: [23, 21, 23, 90], frame: [25, 26, 25, 25], panelLum: 206 },
    neon: { card: [29, 26, 28, 89], cardOn: [28, 27, 28, 95], frame: [40, 38, 39, 37], panelLum: 37 },
    space: { card: [30, 28, 28, 99], cardOn: [38, 34, 39, 102], frame: [46, 42, 46, 41], panelLum: 198 },
    candy: { card: [30, 30, 31, 96], cardOn: [40, 40, 43, 103], frame: [38, 40, 40, 40], panelLum: 224 }
};

// Màu hạt bắn khi ăn (trái / phải) theo chủ đề — lấy từ màu vật ăn trên mockup.
var TC_THEME_FX = {
    beach: { l: [236, 84, 60],  r: [40, 196, 196] },
    neon:  { l: [255, 60, 200], r: [60, 220, 255] },
    space: { l: [255, 150, 50], r: [90, 170, 255] },
    candy: { l: [255, 120, 170], r: [110, 220, 170] }
};

// Màu chữ theo chủ đề (đo trên mockup): ink = chữ trên nền, out = viền chữ, panel / panel2 = chữ chính / phụ trong
// ruột popup, gold = chữ vàng (SELECTED, SPEED UP), outG / outB / outT = viền chữ trên nút xanh / nút phụ / biển tên,
// scrim = lớp tối sau popup. Biến TC_INK... bên dưới là màu của chủ đề ĐANG NẠP (tcThemeUse gán lại) — mọi chỗ dựng
// chữ đọc chúng, nên đổi chủ đề không phải sửa từng chỗ gọi.
var TC_PAL = {
    beach: { ink: [255, 255, 255], out: [70, 36, 18], panel: [96, 52, 24], panel2: [140, 92, 52], gold: [255, 222, 110],
             outG: [28, 96, 24], outB: [86, 44, 18], outT: [14, 84, 96], scrim: [10, 20, 30, 165] },
    neon:  { ink: [255, 255, 255], out: [52, 12, 72], panel: [245, 236, 255], panel2: [200, 170, 240],
             gold: [255, 222, 110], outG: [16, 80, 40], outB: [70, 16, 80], outT: [70, 10, 90], scrim: [10, 4, 26, 175] },
    space: { ink: [255, 255, 255], out: [10, 26, 60], panel: [22, 40, 76], panel2: [70, 96, 140],
             gold: [255, 222, 110], outG: [16, 72, 40], outB: [16, 40, 84], outT: [10, 34, 80], scrim: [2, 6, 22, 175] },
    candy: { ink: [255, 255, 255], out: [122, 48, 70], panel: [120, 56, 60], panel2: [168, 108, 104],
             gold: [255, 222, 110], outG: [28, 104, 66], outB: [92, 46, 22], outT: [24, 112, 128],
             scrim: [60, 20, 40, 160] }
};
var TC_INK, TC_OUT, TC_PANEL, TC_PANEL2, TC_GOLD, TC_OUT_G, TC_OUT_B, TC_OUT_T, TC_SCRIM;

function _tcApplyPal(t) {
    var p = TC_PAL[t] || TC_PAL.beach, ua = TC_UI_ART[t] || TC_UI_ART.beach;
    TC_INK = p.ink; TC_OUT = p.out; TC_GOLD = p.gold; TC_SCRIM = p.scrim;
    TC_OUT_G = p.outG; TC_OUT_B = p.outB; TC_OUT_T = p.outT;
    // ruột popup ảnh mới tối / sáng khác dự kiến thì đảo màu chữ trong ruột cho chắc đọc được
    var dark = ua.panelLum < 128;
    TC_PANEL = (dark === (p.panel[0] + p.panel[1] + p.panel[2] > 384)) ? p.panel : (dark ? [245, 245, 255] : [70, 40, 30]);
    TC_PANEL2 = (dark === (p.panel2[0] + p.panel2[1] + p.panel2[2] > 384)) ? p.panel2 : (dark ? [190, 200, 230] : [130, 96, 80]);
}
_tcApplyPal('beach');

var _tcTheme = null, _tcThumbsOn = false;

function _tcThemeFiles(t) {
    var r = 'res/TwoCars/tc_' + t;
    return { a: r + '.webp', p: r + '.plist', ua: r + '_ui.webp', up: r + '_ui.plist', road: r + '_road.webp',
             bgl: r + '_bgl.webp' };
}

function _tcDropTex(key) {
    try { if (cc.textureCache.getTextureForKey(key)) cc.textureCache.removeTextureForKey(key); } catch (e) {}
}

/**
 * Nạp bộ ảnh chủ đề `t` (gỡ bộ đang dùng nếu khác) + atlas ảnh thẻ dùng chung (một lần). Trả tên chủ đề thật đã nạp.
 * Gỡ texture cũ CÙNG KHOÁ trước khi nạp: bản CDN mới đè file cũ thì textureCache vẫn giữ ảnh cũ trong phiên (bài học
 * Minesweeper / Onet).
 */
function tcThemeUse(t) {
    if (TC_THEMES.indexOf(t) < 0) t = TC_THEMES[0];
    if (!_tcThumbsOn) {
        try {
            _tcDropTex('res/TwoCars/tc_thumbs.webp');
            cc.textureCache.addImage('res/TwoCars/tc_thumbs.webp');
            cc.spriteFrameCache.addSpriteFrames('res/TwoCars/tc_thumbs.plist', 'res/TwoCars/tc_thumbs.webp');
        } catch (e) { cc.log('tcThumbs: ' + e); }
        _tcThumbsOn = true;
    }
    if (_tcTheme === t) return t;
    tcThemeUnload();
    var f = _tcThemeFiles(t);
    try {
        _tcDropTex(f.a);
        _tcDropTex(f.ua);
        _tcDropTex(f.road);
        _tcDropTex(f.bgl);
        cc.textureCache.addImage(f.a);
        cc.spriteFrameCache.addSpriteFrames(f.p, f.a);
        cc.textureCache.addImage(f.ua);
        cc.spriteFrameCache.addSpriteFrames(f.up, f.ua);
    } catch (e) { cc.log('tcThemeUse ' + t + ': ' + e); }
    _tcTheme = t;
    _tcApplyPal(t);
    return t;
}

function tcThemeUnload() {
    if (!_tcTheme) return;
    var f = _tcThemeFiles(_tcTheme);
    try {
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.p);
        cc.spriteFrameCache.removeSpriteFramesFromFile(f.up);
        cc.textureCache.removeTextureForKey(f.a);
        cc.textureCache.removeTextureForKey(f.ua);
        cc.textureCache.removeTextureForKey(f.road);
        cc.textureCache.removeTextureForKey(f.bgl);
    } catch (e) { cc.log('tcThemeUnload: ' + e); }
    _tcTheme = null;
}

/** Rời hẳn Two Cars: trả hết texture (TwoCarsGameScene.onExit). */
function tcUnloadAll() {
    tcThemeUnload();
    if (!_tcThumbsOn) return;
    try {
        cc.spriteFrameCache.removeSpriteFramesFromFile('res/TwoCars/tc_thumbs.plist');
        cc.textureCache.removeTextureForKey('res/TwoCars/tc_thumbs.webp');
    } catch (e) { cc.log('tcUnloadAll: ' + e); }
    _tcThumbsOn = false;
}

function tcTheme() { return _tcTheme || TC_THEMES[0]; }
function tcRoadFile(t) { return _tcThemeFiles(t || tcTheme()).road; }
function tcUiArt() { return TC_UI_ART[tcTheme()] || TC_UI_ART.beach; }

function tcC(a, alpha) {
    return cc.color(a[0], a[1], a[2], alpha !== undefined ? alpha : (a.length > 3 ? a[3] : 255));
}

/** Khoá frame của mảnh UI `name`: ảnh thẻ (thumb_<t>) ở atlas chung, còn lại ở atlas UI của chủ đề đang nạp. */
function _tcKey(name) {
    return name.indexOf('thumb_') === 0 ? 'tc_' + name : 'tc_' + tcTheme() + '_u_' + name;
}

function _tcFrame(key) {
    var f = cc.spriteFrameCache.getSpriteFrame(key);
    if (!f) cc.log('TwoCars: thieu frame ' + key);
    return f;
}

/** Sprite mảnh UI của chủ đề đang nạp, cỡ theo đơn vị thiết kế (đã nhân 1 / TC_ART_S). */
function tcSp(name) {
    var f = _tcFrame(_tcKey(name));
    var sp = f ? new cc.Sprite(f) : new cc.Sprite();
    sp.setScale(1 / TC_ART_S);
    return sp;
}

/** Sprite co ĐỀU cho cao đúng h (đv). */
function tcSpH(name, h) {
    var sp = tcSp(name), cs = sp.getContentSize();
    if (cs.height > 0) sp.setScale(h / cs.height);
    return sp;
}

/** Sprite co ĐỀU cho rộng đúng w (đv). */
function tcSpW(name, w) {
    var sp = tcSp(name), cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(w / cs.width);
    return sp;
}

/** Sprite xe / vật của chủ đề đang nạp: kind = car_l | car_r | coin_l | coin_r | box_l | box_r. */
function tcObjSp(kind) {
    var f = _tcFrame('tc_' + tcTheme() + '_' + kind);
    var sp = f ? new cc.Sprite(f) : new cc.Sprite();
    sp.setScale(1 / TC_ART_SC);
    return sp;
}

/**
 * Khung Scale9 cỡ w x h (đv) từ mảnh UI. Mảnh giữ nguyên ảnh (không ép giữa) nên góc chừa 30% mỗi cạnh; khung nhỏ
 * hơn hai góc cộng lại thì cả khung co theo chứ không để góc chồng nhau. Dựng MỘT lần, không đổi cỡ mỗi khung hình.
 */
function tcNine(name, w, h) {
    var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : (cc.Scale9Sprite || null);
    var f = _tcFrame(_tcKey(name));
    if (!f) return new cc.Node();
    var r = f.getOriginalSize();
    var cx = Math.floor(r.width * 0.3), cy = Math.floor(r.height * 0.3);
    var k = 1 / TC_ART_S;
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
 * Khung Scale9 với cap riêng: cap = [trái, trên, phải, dưới] px atlas (đúng bề dày viền của mảnh), thu `s` lần so với
 * cỡ mảnh — viền mỏng đi đúng s lần, ruột co giãn tự do. Dùng cho khung xem trước + thẻ chủ đề: mảnh Codex viền dày /
 * dải tên cao hơn mockup, kéo đều thì sai tỉ lệ.
 */
function tcNineCap(name, w, h, cap, s) {
    var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite : (cc.Scale9Sprite || null);
    var f = _tcFrame(_tcKey(name));
    if (!f) return new cc.Node();
    var r = f.getOriginalSize(), k = s / TC_ART_S;
    if (!S9) {
        var sp = new cc.Sprite(f);
        sp.setScale(w / r.width, h / r.height);
        return sp;
    }
    var n = new S9(f);
    n.setCapInsets(cc.rect(cap[0], cap[1], r.width - cap[0] - cap[2], r.height - cap[1] - cap[3]));
    n.setContentSize(cc.size(w / k, h / k));
    n.setScale(k);
    return n;
}

// Nút popup (anh 31/10: nút to nút nhỏ, lấn viền): MỌI kiểu nút dựng cùng một cỡ. Ảnh WATCH / GIVE UP có icon + lá ở
// đầu trái nên không co đều được — cắt Scale9 giữ nguyên hai đầu, chỉ khúc thân co giãn. cap = [trái, trên, phải,
// dưới], text = [mép trái, mép phải] vùng chữ, đều px atlas đo trên ảnh nút; hk = cao ảnh / cao nút (lá chìa ra dưới
// thân nút WATCH / GIVE UP có bóng, nên nút trơn thấp hơn chút cho thân ba nút trông cao bằng nhau).
var TC_BTN = {
    watch: { f: 'btn_watch', cap: [150, 30, 50, 30], text: [160, 44], hk: 1 },
    giveup: { f: 'btn_giveup', cap: [122, 30, 40, 30], text: [124, 26], hk: 1 },
    g: { f: 'btn_g', cap: [50, 30, 50, 30], text: [24, 24], hk: 0.93 }
};

/** Mặt nút popup kiểu `kind` cỡ w x h (đv). Trả { face, x: tâm vùng chữ so với tâm nút, tw: bề rộng vùng chữ }. */
function tcPopBtn(kind, w, h) {
    var d = TC_BTN[kind] || TC_BTN.g, f = _tcFrame(_tcKey(d.f));
    var fh = f ? f.getOriginalSize().height : 100;
    var hh = h * d.hk, k = hh / fh;
    var face = tcNineCap(d.f, w, hh, d.cap, k * TC_ART_S);
    var l = d.text[0] * k, r = w - d.text[1] * k;
    return { face: face, x: (l + r) / 2 - w / 2, tw: r - l };
}

/**
 * Hàng nút popup cùng cỡ bw x bh, đứng giữa tại (cx, y) của `parent`. specs = [{ kind, text }]. Chữ mọi nút cùng một
 * cỡ (cỡ của nút chật nhất) cho cân. Trả [{ x, y, w, h, holder, inner }] theo toạ độ của parent. Mặt nút + chữ nằm
 * trong `inner` (con của holder): holder lo lượt bung + lún khi bấm, inner lo nhịp thở — hai cỡ nhân nhau, không giành.
 */
function tcBtnRow(parent, specs, cx, y, bw, bh, gap, z) {
    var n = specs.length, i, parts = [], out = [], size = 22;
    for (i = 0; i < n; i++) {
        parts.push(tcPopBtn(specs[i].kind, bw, bh));
        size = Math.min(size, tcFitSize(specs[i].text, parts[i].tw - 4, 22, 12));
    }
    var x = cx - (n * bw + (n - 1) * gap) / 2 + bw / 2;
    for (i = 0; i < n; i++, x += bw + gap) {
        var holder = new cc.Node();
        holder.setPosition(x, y);
        holder.setCascadeOpacityEnabled(true);
        parent.addChild(holder, z || 2);
        var inner = new cc.Node();
        inner.setCascadeOpacityEnabled(true);
        holder.addChild(inner, 0);
        inner.addChild(parts[i].face, 0);
        var lb = tcTxt(specs[i].text, size, TC_INK, 2, specs[i].kind === 'giveup' ? TC_OUT_B : TC_OUT_G);
        lb.setPosition(parts[i].x, 2);
        inner.addChild(lb, 1);
        out.push({ x: x - bw / 2, y: y - bh / 2, w: bw, h: bh, holder: holder, inner: inner });
    }
    return out;
}

/** Nền sảnh của chủ đề đang nạp, phủ kín màn (co theo cạnh thiếu, cắt phần thừa), tâm giữa màn. */
function tcBgSprite(W, H) {
    var sp = new cc.Sprite(_tcThemeFiles(tcTheme()).bgl);
    var cs = sp.getContentSize();
    if (cs.width > 0) sp.setScale(Math.max(W / cs.width, H / cs.height));
    sp.setPosition(W / 2, H / 2);
    return sp;
}

/**
 * Chữ Lilita One. `out` = bề dày viền (0 = không viền), màu viền mặc định nâu đậm của mockup.
 * enableOutline bọc try: bản JSB nào thiếu thì còn chữ trơn chứ không ném lỗi giữa ctor.
 */
function tcTxt(str, size, col, out, outCol) {
    var l = new ccui.Text(str, TC_FONT, size);
    l.setAnchorPoint(cc.p(0.5, 0.5));
    l.setColor(tcC(col || TC_INK));
    if (out) {
        try { l.enableOutline(tcC(outCol || TC_OUT), out); } catch (e) {}
    }
    return l;
}

/** Cỡ chữ lớn nhất (dò xuống từ size) để chuỗi lọt maxW. ccui.Text rời (không gắn cây) chỉ để đo. */
function tcFitSize(str, maxW, size, minSize) {
    var s = size, lo = minSize || 10;
    while (s > lo) {
        var t = new ccui.Text(str, TC_FONT, s);
        if (t.getContentSize().width <= maxW) break;
        s--;
    }
    return s;
}

/** Nhịp "chạm được": phập phồng chậm. Đổi cỡ chứ không mờ — ccui.Text không ăn fadeTo. */
function tcPulse(node) {
    node.stopAllActions();
    node.setScale(1);
    node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, 1.06), cc.scaleTo(0.55, 1))));
}

// ════════════════════════════════════════════════════════════════════
// HOẠT CẢNH SẢNH + POPUP (anh 05/11/2026: "khi vào sảnh, hoặc mở popup đều chưa có hiệu ứng, action khiến user wow và
// thích thú, làm từng game sống động hơn")
// ════════════════════════════════════════════════════════════════════
//
// Two Cars là game tốc độ nên sảnh vào kiểu xe đua: cụm nào cũng TRƯỢT vào có đà rồi PHANH NẢY (easeBackOut vượt đích
// ~10% rồi lùi về), biển tên + nút PLAY kéo hai bóng mờ y như vệt đổi làn của xe trong ván; khung xem trước cuộn đường
// nhanh gấp `boost` rồi phanh dần về nhịp demo, hai xe lao từ dưới lên. Toạ độ / cỡ CUỐI của mọi thứ giữ đúng bố cục đã
// duyệt — hoạt cảnh chỉ xuất phát từ chỗ khác rồi về đúng chỗ đó. Ô chạm của sảnh tính theo toạ độ cuối, không chặn
// chạm lúc đang vào.
//
// Atlas game KHÔNG có mảnh glow / sparkle / vệt sáng: hạt lấp lánh dùng vật ăn của chủ đề (vỏ sò / cầu neon / cầu năng
// lượng / kẹo), "vệt tốc độ" là bóng mờ của chính mảnh đang lao, "sáng nhịp" là bản sao cộng sáng (blend ONE) của chính
// mảnh. Không DrawNode, không vẽ thêm ảnh.
//
// Mọi hằng thời gian (giây) gom ở bảng này. Mốc sảnh (`*At`) tính từ lúc dựng sảnh.
var TC_FX = {
    // ── sảnh: lượt vào (~0,9 s) ──
    barAt: 0,     barDur: 0.28,          // nút back + CHEAT trượt từ mép trái, ví từ mép phải
    logoAt: 0,    logoDur: 0.42,         // biển tên rơi từ trên xuống, nảy khi chạm
    logoDy: 170,                         // quãng rơi (đv * k)
    bestAt: 0.3,                         // vương miện + chữ BEST bung khi biển tên vừa chạm
    coinAt: 0.12, countDur: 0.55,        // ví / BEST đếm lên
    frameAt: 0.04, frameDur: 0.26,       // khung xem trước co từ 1,05 về 1 (easeOut: không được nhỏ hơn ô cắt)
    boost: 3.2,   boostDur: 0.85,        // demo: đường nhanh gấp boost rồi phanh dần về 1
    carIn: 0.55,  carDy: 190, carGap: 0.07, // demo: hai xe lao từ dưới khung lên chỗ đứng (đv * k), xe phải trễ carGap
    playAt: 0.16, playDur: 0.38,         // PLAY trượt từ ngoài mép trái vào
    titleAt: 0.3,                        // chữ THEMES bung
    cardAt: 0.36, cardGap: 0.07, cardDur: 0.32,  // 4 thẻ trượt vào so le (cột trái từ trái, cột phải từ phải)
    introEnd: 0.95,                      // hết lượt vào; dựng lại sảnh SAU mốc này (banner về muộn) thì không chạy lại
    // ── sảnh: đổi chủ đề (chạm thẻ) ──
    swapDy: 46, swapEnd: 0.5,            // biển tên nảy nhẹ (đv * k); hết lượt đổi
    // ── dùng chung ──
    pop: 0.22, popFrom: 0.6,             // bung: scale popFrom -> ~1,04 (easeBackOut) -> 1
    ghost: [110, 55], ghostLag: 0.14,    // bóng mờ: độ đục từng bóng; bóng i chạy chậm hơn (1 + lag * i) lần
    burst: 0.55,                         // hạt toé: đời một hạt
    // ── sảnh: vòng lặp sau lượt vào ──
    breath: 0.7, breathK: 1.05,          // PLAY / nút chính thở: nửa chu kỳ, cỡ đỉnh
    halo: 3.2, haloDur: 0.6, haloK: 1.16, haloOp: 120,  // bản sao PLAY cộng sáng loé ra mỗi `halo` giây
    float: 1.6, floatDy: 4,              // biển tên nhấp nhô: nửa chu kỳ, biên độ (đv * k)
    crown: 2.6,                          // vương miện nảy / lắc mỗi chu kỳ
    drift: 6, driftLife: 3.6, driftOp: 150, driftRise: 70,  // hạt chủ đề trôi chậm sau UI: số hạt, đời, độ đục, quãng
    // ── popup ──
    scrim: 0.15,                         // lớp tối mờ dần vào
    open: 0.23, openFrom: 0.55,          // cả khối khung + tiêu đề + nội dung + nút bung cùng nhau
    close: 0.13, closeK: 0.85,           // rút: co về closeK + mờ rồi gỡ; đang rút không nhận chạm
    itemAt: 0.16, itemGap: 0.05,         // ô / hàng trong popup nảy lần lượt sau khi khối bung
    btnGap: 0.07,                        // nút bung so le
    glow: 0.9, glowOp: 95,               // ô hôm nay / biển tên LEAVE sáng nhịp: nửa chu kỳ, độ đục đỉnh
    twinkle: 2.2,                        // hạt lấp lánh quanh popup: chu kỳ
    spin: 1.6,                           // đồng coin lật (scaleX) mỗi chu kỳ
    flyN: 7, fly: 0.45, flyGap: 0.05     // điểm danh xong: số xu bay về ví, thời gian bay, so le
};

/** Ease-back-out của cocos (cùng công thức cc.easeBackOut) — cho chuyển động tự tính trong update. */
function tcBackOut(t) {
    var s = 1.70158;
    t -= 1;
    return t * t * ((s + 1) * t + s) + 1;
}

/**
 * Bung: node đang ở cỡ CUỐI (sx, sy) -> đặt về `from` lần rồi bung về đúng cỡ cũ. delay > 0 thì ẩn tới lượt mình
 * (đứng sẵn cỡ nhỏ trông như lỗi). `ease` mặc định easeBackOut (vượt ~4% rồi lùi).
 */
function tcFxPop(node, delay, from, dur, ease) {
    var sx = node.getScaleX(), sy = node.getScaleY();
    node.setScale(sx * from, sy * from);
    var go = cc.scaleTo(dur, sx, sy).easing(ease || cc.easeBackOut());
    if (delay > 0) {
        node.setVisible(false);
        node.runAction(cc.sequence(cc.delayTime(delay), cc.show(), go));
    } else {
        node.runAction(go);
    }
}

/**
 * Trượt vào: node đang ở toạ độ CUỐI -> dời (dx, dy) rồi lao về đúng chỗ cũ, phanh nảy (easeBackOut). Trong lúc trượt
 * không được ai setPosition / moveBy node này (moveTo của engine stackable — xem jsb-bay-api-cocos).
 */
function tcFxSlide(node, delay, dx, dy, dur) {
    var p = node.getPosition();
    node.setPosition(p.x + dx, p.y + dy);
    node.runAction(cc.sequence(cc.delayTime(delay), cc.moveTo(dur, cc.p(p.x, p.y)).easing(cc.easeBackOut())));
}

/**
 * Vệt tốc độ: hai bóng mờ (bản sao `make()`, đã đúng cỡ) lao cùng chỗ cùng lúc với mảnh chính nhưng chậm hơn chút nên
 * tụt lại phía sau — y kiểu bóng mờ đổi làn của xe trong ván. Về tới đích thì mờ hẳn rồi tự gỡ. Bản sao tạo + addChild
 * + runAction ngay trong khung (node chưa gắn / action hoãn thì JSB nhả).
 */
function tcFxGhosts(parent, z, make, x0, y0, x1, y1, delay, dur) {
    for (var i = 0; i < TC_FX.ghost.length; i++) {
        var g = make();
        g.setPosition(x0, y0);
        g.setOpacity(TC_FX.ghost[i]);
        parent.addChild(g, z);
        g.runAction(cc.sequence(cc.delayTime(delay),
            cc.moveTo(dur * (1 + TC_FX.ghostLag * (i + 1)), cc.p(x1, y1)).easing(cc.easeBackOut()),
            cc.fadeTo(0.1, 0), cc.removeSelf()));
    }
}

/**
 * Hạt toé: n mảnh vật ăn của chủ đề (trái / phải xen kẽ) bay ra từ (x, y) của parent, xoay, mờ dần rồi tự gỡ.
 * `r` = tầm bay (đv), `s` = cỡ so với vật ăn trong ván.
 */
function tcFxBurst(parent, z, x, y, n, r, s) {
    var F = TC_FX;
    for (var i = 0; i < n; i++) {
        var a = Math.PI * 2 * (i + Math.random() * 0.7) / n, d = r * (0.55 + Math.random() * 0.5);
        var sp = tcObjSp(i % 2 ? 'coin_r' : 'coin_l');
        sp.setScale(sp.getScale() * s * (0.7 + Math.random() * 0.6));
        sp.setRotation(Math.random() * 360);
        sp.setPosition(x, y);
        parent.addChild(sp, z);
        sp.runAction(cc.sequence(
            cc.spawn(cc.moveBy(F.burst, cc.p(Math.cos(a) * d, Math.sin(a) * d)).easing(cc.easeOut(2.5)),
                     cc.rotateBy(F.burst, (Math.random() - 0.5) * 540),
                     cc.sequence(cc.delayTime(F.burst * 0.45), cc.fadeTo(F.burst * 0.55, 0))),
            cc.removeSelf()));
    }
}

/**
 * Hạt lấp lánh tại chỗ: vật ăn của chủ đề, cộng sáng, nở 0 -> s rồi tắt, vừa xoay; lặp mãi cùng chu kỳ TC_FX.twinkle,
 * lệch pha `phase` giây. Vòng lặp tạo ngay lúc runAction, repeatForever ngoài cùng.
 */
function tcFxTwinkle(parent, z, x, y, s, phase, side) {
    var F = TC_FX, sp = tcObjSp(side ? 'coin_r' : 'coin_l'), k = sp.getScale() * s;
    sp.setPosition(x, y);
    sp.setScale(0.01);
    sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
    parent.addChild(sp, z);
    var ph = phase % (F.twinkle - 0.75);
    sp.runAction(cc.repeatForever(cc.sequence(cc.delayTime(ph), cc.scaleTo(0.3, k).easing(cc.easeSineOut()),
        cc.scaleTo(0.45, 0.01).easing(cc.easeSineIn()), cc.delayTime(F.twinkle - 0.75 - ph))));
    sp.runAction(cc.repeatForever(cc.rotateBy(F.twinkle, 200)));
    return sp;
}

/**
 * Số đếm lên trên nhãn `lbl`: from -> to trong dur giây (chậm dần ở cuối), chữ = fmt(số). Mỗi nấc là một callFunc
 * chạy TRÊN CHÍNH NHÃN: nhãn bị gỡ thì đếm dừng theo, không đụng node chết.
 */
function tcFxCount(lbl, from, to, delay, dur, fmt) {
    if (from === to) { lbl.setString(fmt(to)); return; }
    var n = 14, acts = [cc.delayTime(Math.max(0, delay))];
    var step = function (p) {
        return cc.callFunc(function () { lbl.setString(fmt(Math.round(from + (to - from) * tcEaseOut(p)))); });
    };
    for (var i = 1; i <= n; i++) {
        acts.push(step(i / n));
        if (i < n) acts.push(cc.delayTime(dur / n));
    }
    lbl.setString(fmt(from));
    lbl.runAction(cc.sequence.apply(cc, acts));
}

/** Thở: scale base <-> base * TC_FX.breathK mãi mãi. Gọi lúc node đã ở cỡ cuối (sau lượt bung). */
function tcFxBreath(node, sx, sy) {
    var F = TC_FX, k = F.breathK;
    node.runAction(cc.repeatForever(cc.sequence(
        cc.scaleTo(F.breath, sx * k, sy * k).easing(cc.easeSineInOut()),
        cc.scaleTo(F.breath, sx, sy).easing(cc.easeSineInOut()))));
}

/** Chạy fn() sau `delay` giây — action treo trên CHÍNH `node`, node bị gỡ thì fn không bao giờ chạy. */
function tcFxLater(node, delay, fn) {
    if (delay <= 0) { fn(); return; }
    node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(fn)));
}

/**
 * Bản sao cộng sáng của chính mảnh (ô hôm nay, biển tên popup...) phủ lên nó, độ đục dập dềnh 0 <-> TC_FX.glowOp:
 * "sáng nhịp" mà không cần mảnh glow riêng. Trả node để người gọi đặt toạ độ / z.
 */
function tcFxGlow(sp) {
    var F = TC_FX;
    sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
    sp.setOpacity(0);
    sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(F.glow, F.glowOp).easing(cc.easeSineInOut()),
                                              cc.fadeTo(F.glow, 0).easing(cc.easeSineInOut()))));
    return sp;
}

/**
 * Hộp thoại dùng chung (popup hồi sinh / rời game): khung cát của mockup, biển tên xanh ngọc vắt trên mép trên, nút
 * gỗ / xanh lá. Giữ các chốt của Popups.js: nuốt hết chạm, cửa sổ điếc `deaf` giây đầu.
 *
 * opt = { title, sub, buttons: [{ text, kind: 'watch' | 'giveup' | 'g', cb }], deaf, onOutside, main, glow }
 *   main  — số thứ tự nút chính (thở sau lượt bung); bỏ trống = không nút nào thở
 *   glow  — biển tên sáng nhịp + hạt lấp lánh quanh khung (LEAVE GAME?: anh muốn popup rời game "có hồn")
 * Trả { node, close() }. Nút ăn lúc NHẢ tay (trượt ra khỏi nút là huỷ).
 *
 * Hoạt cảnh (TC_FX, anh 05/11): lớp tối mờ dần vào; khung + biển tên + chữ + nút là con của MỘT khối `body`, bung cùng
 * nhau 0,55 -> ~1,04 -> 1; rồi dòng chữ phụ + từng nút bung so le, nút chính thở. close() rút nhanh (co + mờ) rồi mới
 * gỡ; trong lúc rút listener vẫn còn và nuốt chạm (closed = true) — không có cú chạm nào lọt xuống màn dưới.
 */
function tcDialog(layer, opt) {
    var W = layer._W, H = layer._H, F = TC_FX;
    var node = new cc.Node();
    layer.addChild(node, 200);
    var scrim = new cc.LayerColor(tcC(TC_SCRIM), W, H);
    node.addChild(scrim, 0);

    // Khung kéo hết bề ngang màn (chừa 8 đv mỗi bên), cao 262; biển tên 333 rộng. Anh 31/10: khung 441 của mockup
    // + nút 208 / 182 thì hai nút lấn qua viền tre, nút to nút nhỏ -> khung rộng ra, mọi nút cùng cỡ 154 x 52 (tcBtnRow).
    var k = Math.min(1, (W - 24) / 450);
    var pw = W - 16, ph = 262 * k;
    var cx = W / 2, cy = H * 0.55;
    var px = cx - pw / 2, py = cy - ph / 2;
    var body = new cc.Node();
    body.setPosition(cx, cy);
    body.setCascadeOpacityEnabled(true);
    node.addChild(body, 1);

    var panel = tcNine('panel', pw, ph);
    body.addChild(panel, 0);
    var plate = tcSpW('plate', 333 * k);
    plate.setPosition(0, ph / 2 - 4 * k);
    body.addChild(plate, 1);
    var t = tcTxt(opt.title, tcFitSize(opt.title, 280 * k, 38, 20), TC_INK, 3, TC_OUT_T);
    t.setPosition(0, ph / 2 - 2 * k);
    body.addChild(t, 2);
    var s = null;
    if (opt.sub) {
        s = tcTxt(opt.sub, tcFitSize(opt.sub, pw - 70 * k, 21, 13), TC_PANEL, 0);
        s.setPosition(0, 22 * k);
        body.addChild(s, 2);
    }

    var btns = opt.buttons || [], rects = [], i;
    var row = tcBtnRow(body, btns, 0, -ph / 2 + 70 * k, 154 * k, 52 * k, 18 * k, 2);
    for (i = 0; i < row.length; i++) {
        rects.push({ x: cx + row[i].x, y: cy + row[i].y, w: row[i].w, h: row[i].h, holder: row[i].holder,
                     cb: btns[i].cb });
    }

    // ── hoạt cảnh mở ──
    scrim.setOpacity(0);
    scrim.runAction(cc.fadeTo(F.scrim, TC_SCRIM[3]));
    body.setScale(F.openFrom);
    body.runAction(cc.scaleTo(F.open, 1).easing(cc.easeBackOut()));
    if (s) tcFxPop(s, F.itemAt, 0.5, F.pop);
    var bAt = F.itemAt + 0.06;
    for (i = 0; i < row.length; i++) tcFxPop(row[i].holder, bAt + i * F.btnGap, F.popFrom, F.pop);
    if (opt.main !== undefined && row[opt.main]) {
        var mi = row[opt.main].inner;
        tcFxLater(mi, bAt + opt.main * F.btnGap + F.pop + 0.05, function () { tcFxBreath(mi, 1, 1); });
    }
    if (opt.glow) {
        // biển tên sáng nhịp: bản sao cộng sáng nằm ngay trên biển, dưới chữ
        var pg = tcFxGlow(tcSpW('plate', 333 * k));
        pg.setPosition(0, ph / 2 - 4 * k);
        body.addChild(pg, 1);
        // lấp lánh: hai đầu biển tên + bốn chỗ sát viền trong khung, lệch pha cho không loé cùng lúc
        var tw = [[-166, ph / 2 / k + 6], [166, ph / 2 / k - 2], [-pw / 2 / k + 34, -ph / 2 / k + 30],
                  [pw / 2 / k - 34, -ph / 2 / k + 34], [-pw / 2 / k + 30, 30], [pw / 2 / k - 30, 6]];
        for (i = 0; i < tw.length; i++) {
            tcFxTwinkle(body, 3, tw[i][0] * k, tw[i][1] * k, 0.42, F.open + i * 0.37, i % 2);
        }
    }

    var closed = false, down = -1;
    var deafUntil = Date.now() + Math.round((opt.deaf || 0) * 1000);
    function hit(p) {
        for (var q = 0; q < rects.length; q++) {
            var r = rects[q];
            if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return q;
        }
        return -1;
    }
    function press(q) {
        if (down >= 0) rects[down].holder.setScale(1);
        down = q;
        if (q >= 0) rects[q].holder.setScale(0.95);
    }
    var api = {
        node: node,
        close: function () {
            if (closed) return;
            closed = true;
            scrim.stopAllActions();
            body.stopAllActions();
            scrim.runAction(cc.fadeTo(F.close, 0));
            body.runAction(cc.spawn(cc.scaleTo(F.close, F.closeK).easing(cc.easeIn(2)), cc.fadeTo(F.close, 0)));
            node.runAction(cc.sequence(cc.delayTime(F.close + 0.02), cc.removeSelf()));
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
            var p = touch.getLocation(), q = down;
            press(-1);
            if (q >= 0 && hit(p) === q) {
                TwoCarsSoundEngine.playClick();
                if (rects[q].cb) rects[q].cb(api);
                return;
            }
            if (opt.onOutside && (p.x < px || p.x > px + pw || p.y < py || p.y > py + ph + 40 * k)) opt.onOutside(api);
        },
        onTouchCancelled: function () { if (!closed) press(-1); }
    }, node);
    return api;
}

/**
 * Popup rời game (thay _showExitPopup của Popups.js — popup chung chỉ đổi được màu, không khoác được khung Beach).
 * YES về danh sách game; NO / chạm ngoài hộp / back cứng lần hai thì đóng.
 *
 * KHÔNG còn cc.director.pause() (anh 05/11 muốn popup có hoạt cảnh + lấp lánh; director dừng thì action đứng im): popup
 * này CHỈ mở ở sảnh (trong ván nút / phím back về sảnh, không hỏi), sảnh không có gì chạy ngầm cần dừng — demo khung
 * xem trước cứ chạy sau lớp tối. Hộp vẫn nuốt hết chạm (listener của node z 200, swallow). Giữ lời gọi resume cho chắc:
 * nơi khác lỡ pause thì YES / NO vẫn trả director về chạy.
 */
function tcLeavePopup(layer) {
    if (layer._tcLeave) { layer._tcLeave.close(); layer._tcLeave = null; cc.director.resume(); return; }
    layer._tcLeave = tcDialog(layer, {
        title: 'LEAVE GAME?',
        sub: 'BACK TO THE GAME LIST',
        main: 1,
        glow: true,
        buttons: [
            { text: 'YES', kind: 'giveup', cb: function () {
                cc.director.resume();
                GameUtils.backToMainScene();
            } },
            { text: 'NO', kind: 'g', cb: function (d) {
                d.close(); layer._tcLeave = null; cc.director.resume();
            } }
        ],
        onOutside: function (d) { d.close(); layer._tcLeave = null; cc.director.resume(); }
    });
}

/**
 * Popup hồi sinh (thay _showRevivePopup): cùng chốt điếc 0,5 s; KHÔNG pause director — setTimeout canh giờ quảng
 * cáo của CasualAds treo trên scheduler, pause là kẹt. Chạm ngoài hộp không tính là bỏ cuộc (đã có nút GIVE UP).
 * Nút chính (thở) là WATCH.
 */
function tcRevivePopup(layer, onYes, onNo) {
    var answered = false;
    tcDialog(layer, {
        title: 'CONTINUE?',
        sub: 'WATCH A VIDEO TO REVIVE',
        deaf: 0.5,
        main: 0,
        buttons: [
            { text: 'WATCH', kind: 'watch', cb: function (d) {
                if (answered) return; answered = true; d.close(); onYes();
            } },
            { text: 'GIVE UP', kind: 'giveup', cb: function (d) {
                if (answered) return; answered = true; d.close(); onNo();
            } }
        ]
    });
}

/** Ease-out bậc ba — dùng cho cú trượt đổi làn. */
function tcEaseOut(t) {
    var m = 1 - t;
    return 1 - m * m * m;
}

// Nút CHEAT coin ở sảnh (anh 01/11: "2 cars thêm btn cheat, giúp cheat gold"): CHỈ hai gói app test, như AL_CHEAT_PKGS /
// BM_CHEAT_PKGS — tên gói lấy từ NativeUtils, bản app thật dùng chung code này mà không thấy nút.
var TC_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var TC_CHEAT_COINS = 1000;

function tcCheatOn() {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
    return TC_CHEAT_PKGS.indexOf(pkg) >= 0;
}
