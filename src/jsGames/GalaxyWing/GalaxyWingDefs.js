/**
 * GalaxyWingDefs.js
 * Bảng dữ liệu + toán đường bay cho Galaxy Wing.
 *
 * Tách khỏi GalaxyWingGameLayer.js vì hai lý do:
 *  • Cân bằng game (máu, sát thương, nhịp bắn, roster boss) là thứ sẽ bị chỉnh đi
 *    chỉnh lại nhiều nhất. Để nó nằm riêng thì mỗi lần chỉnh số chỉ đụng một file
 *    nhỏ, đẩy qua CDN cũng chỉ tốn đúng blob đó.
 *  • Toán đường bay (Bezier, ô đội hình, đường bay vào, đường lao xuống) là hàm
 *    thuần, không đụng cc.* — thử tay được mà không cần dựng cả layer.
 *
 * Hệ toạ độ: y HƯỚNG LÊN, đúng gốc của cocos. Không lật trục ở đâu cả.
 * (SkyShooterGameLayer.js làm ngược lại — y hướng xuống rồi lật lúc vẽ. Ở đây
 * bỏ hẳn cách đó: mọi phép nội suy đường bay đều dính bẫy dấu khi trục bị lật.)
 *
 * Màn chơi 800x500 nằm ngang, trong khi thể loại này gốc là màn dọc. Hệ quả phải
 * bù: quãng từ đội hình xuống chỗ người chơi chỉ còn ~270 px thay vì ~700 px, nên
 * đường lao xuống phải cong hơn và chậm hơn thì mắt mới kịp bắt.
 */

// ── CHẾ ĐỘ THỬ ĐỒ HOẠ — PHẢI TẮT TRƯỚC KHI PHÁT HÀNH ────────────────
//
// Bật để đi xuyên tám màn xem hết bộ đồ hoạ mới mà không phải chơi thật.
// TẮT = đặt `on: false`, một dòng duy nhất, không phải sửa chỗ nào khác.
//
// Có cờ này vì bộ đồ hoạ mới trải khắp tám màn: 32 biến thể địch, 8 boss, 8 làn
// đạn khác nhau. Chơi tay để nhìn thấy con elite ở màn 8 mất cả tiếng, mà lỗi
// đồ hoạ (sai chiều, nhoè, lệch tâm) chỉ lộ ra khi tận mắt thấy nó trong màn.
//
// Khi bật, lớp game hiện chữ đỏ CHEAT MODE trên HUD. Có nó để một bản build lẫn
// cờ này không bao giờ bị nhầm là bản phát hành — sót cờ là im lặng, còn chữ đỏ
// giữa màn thì không thể không thấy.
//
//   lives   không trừ mạng, không tụt bậc, không mất drone khi chết
//   dmgMul  nhân sát thương đạn người chơi (boss khổng lồ màn 200 dày hơn 37000
//           máu; để 1.0 thì riêng con đó đã ngốn mấy phút, mà bây giờ có 200
//           màn chứ không phải tám - xem hết một lượt là hết ngày)
//   startStage  vào ván là bắt đầu thẳng từ màn này (1 = như thường). Chỉ để
//           dò lỗi: một lỗi chỉ hiện ở màn 7 mà phải bắn xuyên sáu màn mới
//           tới thì mỗi lần thử mất mười lăm phút, không dựng lại đủ số lần
//           để chắc là đã sửa xong.
//   startWave  vào màn là mở thẳng từ đợt này (0 = như thường). Đợt boss khủng
//           nằm ở đợt 6/7 nên muốn NHÌN nó phải bắn qua năm đợt trước; ba lần
//           thử vừa rồi đều trôi mất đúng khoảnh khắc nó ra vì lúc chụp màn
//           hình thì nó đã chết. Kẹp theo số đợt thật của màn.
//   unlocked  coi như đã mở tới màn này trên BẢN ĐỒ (0 = đọc hồ sơ thật). Bản
//           đồ 200 màn có mấy thứ chỉ lộ ra ở đoạn xa - số ba chữ số có tràn ra
//           ngoài vòng không, nút đầu lâu ở màn 20/40/60 nhìn có ra cột mốc
//           không, thanh cuộn ở giữa dải trông thế nào - mà chơi thật tới đó
//           thì mất mấy ngày. Cờ này KHÔNG ghi vào hồ sơ, chỉ đè lúc đọc.
//   coins   sàn ví (0 = ví thật). Cây nâng cấp mua sạch hết ~47.000 coin, cày
//           thật tới đó là mấy chục màn; muốn nhìn màn UPGRADES lúc mọi nhánh
//           đã kịch trần thì phải có tiền sẵn. Chỉ NÂNG ví lên chứ không hạ,
//           và tiêu được thật để còn thử đúng đường mua.
//   soak    MÁY TỰ CHƠI để soi crash. Xem chú thích dài bên dưới.
//   soakSpeed  hệ số tua nhanh khi soak (1 = tốc thật).
var GW_CHEAT = {
    // TẮT theo lệnh chủ dự án (bản phát hành). Mấy dòng dưới cứ để nguyên giá
    // trị đã dùng lúc dò lỗi — chúng chỉ có tác dụng khi `on` là true, nên giữ
    // lại là giữ sẵn bộ số đã chỉnh vừa tay, bật lại chỉ mất một chữ.
    on:         false,
    lives:      true,
    dmgMul:     4,
    startStage: 0,
    startWave:  0,
    unlocked:   200,
    coins:      99999,
    soak:       false,
    soakSpeed:  1
};

/**
 * CHẾ ĐỘ SOAK — để máy tự chơi liền một mạch mà dò crash.
 *
 * Vì sao phải có. Chủ dự án báo "cứ vài màn là crash", mà lỗi kiểu đó không bắt
 * được bằng cách chơi tay: một lượt 200 màn x 7 đợt chơi thật mất mấy tiếng, và
 * lỗi chỉ hiện một lần trong vài chục màn nên phải chạy ĐI CHẠY LẠI mới dám kết
 * luận là đã sửa. Soak biến việc đó thành một thứ chạy được không cần người
 * ngồi: bất tử, tự lái, tự bấm NEXT, không quảng cáo, tua nhanh.
 *
 * Nó KHÔNG thay được test tay. Bất tử nghĩa là mọi đường đi qua _loseLife /
 * hồi sinh / GAME OVER đều không được chạy, mà đó cũng là chỗ có thể sập. Soak
 * để quét phần thân dài (sinh đợt, boss, chuyển màn, dọn sân); mấy đường chết
 * vẫn phải thử riêng.
 *
 * Cả năm hành vi đều nằm sau GW_CHEAT.on, nên chỉ cần một cờ đó về false là bản
 * phát hành sạch — không thêm cổng thứ hai để không có chỗ thứ hai mà quên.
 */
function gwSoak() {
    return !!(GW_CHEAT.on && GW_CHEAT.soak);
}

/**
 * Màn mở đầu một ván.
 *
 * `picked` là màn người chơi bấm trên BẢN ĐỒ (GalaxyWingMap). Cờ thử đè lên nó
 * chứ không ngược lại: bật GW_CHEAT.startStage là để dò một lỗi ở đúng màn đó,
 * mà mỗi lần vào lại phải nhớ bấm đúng nút trên bản đồ thì chỉ tổ nhầm.
 * Không có cả hai thì vào từ màn 1.
 */
function gwStartStage(picked) {
    if (GW_CHEAT.on && GW_CHEAT.startStage) {
        return Math.max(1, Math.min(GW_LAST_STAGE, GW_CHEAT.startStage));
    }
    if (picked) return Math.max(1, Math.min(GW_LAST_STAGE, picked));
    return 1;
}

// ── Font riêng của Galaxy Wing ──────────────────────────────────────
// Font 8-bit dùng chung cả app (res.FONT_GAME) nhìn thô với game bắn phi
// thuyền, nên GW dùng bộ Orbitron (font sci-fi, giấy phép OFL) — vốn nằm sẵn
// trong bộ font của Galaxiga gốc. Hai file đi kèm bundle GW (res/GalaxyWing),
// cập nhật qua CDN không cần build lại APK.
//   GW_FONT_TITLE  Orbitron Black — tiêu đề, banner, chữ to
//   GW_FONT        Orbitron Bold  — nút, số, nhãn thân
var GW_FONT_TITLE = 'res/GalaxyWing/gw_font_title.ttf';
var GW_FONT       = 'res/GalaxyWing/gw_font.ttf';

// Reskin 03/11 (sảnh mockup 6 + HUD mockup hud_1): hai font OFL, giấy phép đi kèm
// res/GalaxyWing/OFL-*.txt, chọn bằng cách so chữ số / chữ hoa với mockup:
//   GL_FONT_NUM  Russo One — số, chữ trên nút / chip, HUD
//   GL_FONT_TXT  Saira Bold độ rộng 87,5 — nhãn, dòng chú thích
// Cỡ chữ tính từ CHIỀU CAO CHỮ HOA đo trên mockup chia tỉ lệ chữ hoa của font (GL_CAP).
var GL_FONT_NUM = 'res/GalaxyWing/gw_font_num.ttf';
var GL_FONT_TXT = 'res/GalaxyWing/gw_font_txt.ttf';
var GL_CAP = {};                     // cao chữ HOA / cỡ font của từng font
GL_CAP[GL_FONT_NUM] = 0.700;
GL_CAP[GL_FONT_TXT] = 0.688;

/** 48920 -> "48,920" (ví, BEST, điểm trong trận như mockup). */
function gwFmtNum(n) {
    var s = '' + Math.max(0, Math.floor(n || 0)), out = '';
    while (s.length > 3) {
        out = ',' + s.slice(-3) + out;
        s = s.slice(0, -3);
    }
    return s + out;
}

/**
 * Vùng an toàn mép trên (tai thỏ / Dynamic Island) theo điểm thiết kế cc.winSize (08/12/2026, iOS dọc). Chỉ iOS dọc
 * > 0 (GameUtils.safeTopDesign của portal mới); Android, portal cũ chưa có hàm = 0 -> bố cục y nguyên từng điểm.
 * Sảnh / bản đồ / UPGRADES / MISSIONS / HUD trong trận đo mép trên từ H - gwSafeTop(); nền vẫn phủ kín H.
 */
function gwSafeTop() {
    var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
    return st > 0 ? st : 0;
}

// ── Phóng to MỌI object thêm 20% (#515) ─────────────────────────────
//
// Chủ dự án yêu cầu "tất cả object trong ván" to thêm 20%: tàu mình, tàu địch,
// đạn mình, đạn địch, bonus, thiên thạch, item, coin. Nên có HAI hệ số chứ
// không gộp thành một số 1.32:
//   • GW_OBJ_UPSCALE — của #515, áp cho MỌI thứ bay trên màn.
//   • GW_SHIP_UPSCALE — của #365, chỉ áp cho phi thuyền, và giờ suy ra từ
//     GW_OBJ_UPSCALE. Tách ra để lần sau đọc lại còn thấy "1.10 là của #365,
//     1.20 là của #515", chứ 1.32 nằm trơ một mình thì không ai lần được.
//
// Khai báo ở ĐẦU FILE chứ không nằm cạnh GW_SHIP_UPSCALE: GW_DRONE_OFFSET và
// GW_DRONE_HALF ở trên đó dùng tới nó, mà `var` chỉ được hoisting cái TÊN chứ
// không hoisting GIÁ TRỊ — đặt sau là hai hằng kia thành NaN, im lặng, và tàu
// bay không có drone.
//
// Đây là hệ số ẢNH và HỘP VA CHẠM, không phải hệ số tốc độ: đạn to hơn nhưng
// vẫn bay đúng GW_PBULLET_SPEED / GW_EBULLET_SPEED cũ.
//
// BOSS và GIANT KHÔNG nhân (xem GalaxyWingAssets): bề ngang của chúng vừa là
// trần độ nét vừa là ngân sách bố cục — giant_10 đã rộng 400/500 = 80% mặt màn,
// nhân thêm 20% là tràn hẳn ra ngoài. Hộp va chạm của boss suy từ cỡ sprite nên
// giữ nguyên sprite là giữ nguyên luôn độ khó của trận boss.
var GW_OBJ_UPSCALE = 1.20;

// ── Bậc máy bay ─────────────────────────────────────────────────────
// Nâng bậc bằng vật phẩm rơi ra từ địch đầu đàn, không mua bằng tiền.
// fireRate = số frame giữa hai loạt (nhỏ hơn = bắn nhanh hơn).
var GW_TIERS = [
    { name: 'X',   shots: 1, spread: 0,  fireRate: 15, dmg: 10 },
    { name: 'XX',  shots: 2, spread: 9,  fireRate: 13, dmg: 11 },
    { name: 'XXX', shots: 3, spread: 15, fireRate: 12, dmg: 12 },
    { name: 'SS',  shots: 4, spread: 20, fireRate: 10, dmg: 14 },
    { name: 'SSS', shots: 5, spread: 26, fireRate: 9,  dmg: 16 }
];
var GW_MAX_TIER = GW_TIERS.length - 1;

// ── Loại đạn ────────────────────────────────────────────────────────
//
// Anh 2026-08-31: "tàu mình có đổi đạn cho đa dạng hơn không, đạn có cấp, có
// loại (icon theo màu cho dễ nhận biết), ăn loại nào chuyển qua loại đó CÙNG
// CẤP".
//
// Hai trục tách hẳn nhau, đó là điểm mấu chốt:
//   CẤP  = GW_TIERS ở trên, leo bằng vật phẩm CANNON, mất một bậc khi chết.
//   LOẠI = bảng dưới, đổi bằng viên đá rơi ra, KHÔNG đụng gì tới cấp.
// Nhặt đá lúc đang SSS thì vẫn SSS, chỉ khác kiểu bắn. Nhờ vậy đổi loại luôn
// là quyết định "có thử không", không bao giờ là mất mát — người chơi không
// phải né vật phẩm, thứ tệ nhất một game bắn máy bay có thể bắt họ làm.
//
// Ba hệ số nhân đều đo quanh 1.0 để TỔNG SÁT THƯƠNG/GIÂY ba loại xấp xỉ bằng
// nhau; khác nhau ở CHỖ sát thương rơi vào, không phải ở lượng:
//   BLAZE  y hệt cách bắn cũ (mọi hệ số 1.0). Cố ý: cả bảng cân bằng vàng
//          của #305 đo trên nhịp bắn này, đổi nó là đo lại từ đầu.
//   VENOM  thêm hẳn một tia, đổi lại mỗi tia yếu đi và toè rộng hơn — quét
//          đám đông. Mạnh nhất ở bậc X (1 tia -> 2, gấp đôi), nhạt dần khi
//          đã mua CANNON, đúng hướng #303 muốn: vật phẩm là đòn bẩy cho đồ
//          đã mua chứ không phải đường vòng thay cho việc mua.
//   FROST  bắn dày và đạn bay nhanh, tới lưng chừng màn thì mỗi viên TÁCH ĐÔI
//          thành hai mảnh chéo — dồn hết vào mục tiêu TO (boss, thiên thạch,
//          con dày máu) vì cả hai mảnh cùng ăn vào một thân; bắn tỉa con nhỏ ở
//          xa thì phí mất một mảnh.
//
// bul  = tiền tố tên ảnh đạn, ghép với cấp 1..4 (xem GWAssets.bulletRole).
// stone = ảnh vật phẩm rơi ra, ba viên đá gốc khác nhau CẢ MÀU LẪN HÌNH
//         (khối đá / ngôi sao bốn cánh / quả cầu) để người mù màu vẫn phân
//         biệt được — chỉ khác mỗi màu là không đủ.
//
// ── QUỸ ĐẠO (#366) ──────────────────────────────────────────────────
//
// Lời chủ dự án: ba loại đạn "chỉ khác mỗi màu, đều bay thẳng". Đúng, và đó là
// lỗi thiết kế chứ không phải thiếu hiệu ứng: ba hệ số nhân ở trên chỉ đổi được
// CON SỐ, mà con số thì người chơi không nhìn thấy — họ chỉ thấy ba làn đạn
// thẳng đứng ba màu. Nên phải đổi thứ họ NHÌN được: đường bay.
//
//   blaze  'straight'  thẳng đứng, y như cũ
//   venom  'weave'     lượn hình sin quanh đường ngắm
//   frost  'split'     bay thẳng một quãng rồi TÁCH ĐÔI thành hai mảnh chéo
//
// ── #513: vì sao frost bỏ hẳn kiểu bám mục tiêu ─────────────────────
//
// Anh 2026-09-05: "đạn xanh dương khi ăn đang là đạn tự động tìm địch tấn công,
// như vậy mạnh quá, đổi sang quỹ đạo khác để cân bằng với đỏ và xanh lá nhưng
// không được giống quỹ đạo 2 đạn này".
//
// Đúng, và cắt sát thương không chữa được: đạn bám bỏ luôn CÁI GIÁ mà một game
// bắn máy bay sống nhờ nó — phải ngắm. Ai cầm frost thì cứ né, đạn tự lo phần
// còn lại; hai loại kia không có cách nào bù được chuyện đó bằng con số.
//
// Nên frost đổi sang TÁCH ĐÔI: viên đạn vẫn đi đúng chỗ người chơi ngắm (không
// tự bẻ lái), nhưng qua khỏi một mốc cao thì nứt thành hai mảnh chéo. Ba loại
// giờ ba niche không đè lên nhau:
//   blaze  một điểm, mạnh nhất, muốn trúng đâu thì trúng đó   -> dứt điểm
//   venom  lượn liên tục, phủ rộng NGAY từ nòng, điểm rơi tuỳ pha -> quét đàn
//   frost  gần thì một luồng đặc, xa thì xoè chữ V             -> mục tiêu TO
//
// Chỗ đứng riêng của frost nằm ở BỀ NGANG MỤC TIÊU: góc tách 9 độ cho hai mảnh
// cách nhau ~126 đơn vị ở tầm boss, mà thân boss rộng 150 — cả hai mảnh cùng
// ăn vào boss. Con địch thường chỉ rộng ~46 nên ở tầm đó chỉ một mảnh trúng.
// Đúng cái đánh đổi muốn có: sát thủ boss, kém khi dọn lưới ở xa.
//
// Đổi lại phải TRẢ GIÁ, không thì "loại nào bắn dễ trúng nhất" là hết chuyện
// chọn. Trục đánh đổi là ĐỘ CHÍNH XÁC đổi lấy SÁT THƯƠNG:
//
//   blaze  chính xác trung bình (trúng đúng chỗ ngắm, không hơn không kém)
//          nhưng sát thương mỗi viên CAO NHẤT bảng (1.00). Là mốc để đo hai
//          loại kia — cả bảng cân bằng vàng của #305 đo trên nhịp bắn này.
//   venom  chính xác THẤP NHẤT — nhưng phải nói cho đúng nó thấp ở đâu. Thân
//          địch rộng quãng 46 đơn vị nên biên độ lượn 18 KHÔNG làm trượt một
//          con nằm thẳng trước mũi; cái mất là chỗ ĐẠN RƠI VÀO không còn do
//          người chơi quyết. Ngắm vào đúng con đang gần chết thì nửa loạt lượn
//          sang con bên cạnh, nên venom dở nhất ở việc DỨT ĐIỂM (bắn tỉa đầu
//          đàn, dí boss còn tí máu) và giỏi nhất ở việc PHỦ (một loạt trải trên
//          dải rộng hơn cả tầm toè của SSS, dọn lưới nhanh nhất bảng).
//          Cái phủ đó là lợi thế thật nên phải trả: dmgMul 0.68 -> 0.64. Ở bậc
//          X venom vẫn hơn blaze (2 tia x 0.64 = 1.28) vì đó là lúc chưa ai có
//          gì; tới SSS thì còn 6 x 0.64 = 3.84 so với 5.00 của blaze.
//   frost  chính xác BẰNG blaze ở nửa dưới màn (vẫn là đường thẳng), rồi TỰ
//          hạ độ chính xác của chính nó ở nửa trên khi tách đôi. #513 gỡ homing
//          nên phải trả lại sát thương đã cắt: dmgMul 0.60 -> 0.80, nhịp bắn
//          rateMul 0.75 -> 0.85 (vẫn nhanh hơn blaze, chỉ bớt lố).
//          Ba mốc sát thương/giây so với blaze, tính ở bậc SSS:
//            gần, chưa tách        0.80 / 0.85 = 0.94 lần  (kém blaze một chút)
//            xa, một mảnh trúng    0.94 x 0.62 = 0.58 lần  (dở nhất bảng)
//            xa, cả hai mảnh trúng 0.94 x 1.24 = 1.17 lần  (mạnh nhất bảng)
//          Không có mốc nào vừa dễ trúng vừa mạnh: mốc 1.17 chỉ tới khi mục
//          tiêu đủ rộng để hứng cả hai mảnh, tức là boss hoặc thiên thạch.
//
// KHÔNG có loại nào vừa dễ trúng vừa mạnh — đó là điều kiện chủ dự án đặt ra.
var GW_WEAPONS = [
    { key: 'blaze', name: 'BLAZE', bul: 'bullet_r', stone: 'stone_blaze', path: 'straight',
      rgb: [255, 96,  86],  addShots: 0, dmgMul: 1.00, rateMul: 1.00, spreadMul: 1.00, speedMul: 1.00 },
    { key: 'venom', name: 'VENOM', bul: 'bullet_g', stone: 'stone_venom', path: 'weave',
      rgb: [120, 240, 90],  addShots: 1, dmgMul: 0.64, rateMul: 1.00, spreadMul: 1.35, speedMul: 1.00 },
    { key: 'frost', name: 'FROST', bul: 'bullet_b', stone: 'stone_frost', path: 'split',
      rgb: [110, 200, 255], addShots: 0, dmgMul: 0.80, rateMul: 0.85, spreadMul: 0.85, speedMul: 1.30 }
];

// Số đo của hai quỹ đạo cong. Để riêng khỏi GW_WEAPONS vì đây là chuyện VẬT LÝ
// đường bay, còn trên kia là chuyện cân bằng sát thương; trộn hai loại số vào
// một bảng thì lần sau chỉnh cái này lại tưởng đang chỉnh cái kia.
var GW_BULLET_PATH = {
    // --- venom: lượn sin quanh đường ngắm ---
    // 18 đơn vị là biên độ MỘT BÊN, tức dải quét rộng 36. Cột địch cách nhau 67
    // (GW_COL_GAP) mà thân địch rộng ~55, nên nửa khoảng trống giữa hai cột chỉ
    // còn ~6: biên độ 18 đủ để viên đạn VỚI SANG được con bên cạnh, mà chưa đủ
    // (Số cũ 58/46 là của trước #515; phóng to 20% làm cả hai cùng nở nên nửa
    // khoảng trống vẫn đúng 6 — không phải chỉnh lại biên độ.)
    // để bỏ hẳn cột mình đang nhắm. Đó đúng là chỗ muốn đứng — phủ rộng hơn
    // nhưng không thành đạn bay lạc.
    weaveAmp:  18,
    // 6.6 radian/giây ≈ một vòng lượn đầy đủ mỗi 0,95 giây. Viên đạn bay 560
    // đơn vị/giây nên một vòng lượn trải trên 530 đơn vị đường — cỡ nửa chiều
    // cao màn. Nhanh hơn nữa thì thành một dải nhoè rung, không còn đọc ra hình
    // sin; chậm hơn thì cả viên đạn chỉ kịp lượn nửa nhịp, nhìn như bắn lệch.
    weaveHz:   6.6,
    // Biên độ nở dần trong 0,18 giây đầu thay vì đầy ngay từ nòng. Không có cái
    // nở này thì viên đạn vừa ra khỏi mũi tàu đã nhảy ngang 14 đơn vị — cả loạt
    // trông như phụt lệch sang một bên chứ không như một chùm xoắn.
    weaveRamp: 0.18,

    // --- frost: tách đôi (#513) ---
    // Mốc tách đo bằng PHẦN chiều cao màn mà viên đạn đã đi được, không phải
    // bằng giây và cũng không phải bằng một toạ độ y cố định:
    //   - đo bằng giây thì máy nào tụt khung hình là mốc tách trôi chỗ khác;
    //   - đo bằng y cố định thì lúc người chơi dâng lên sát địch, viên đạn vừa
    //     ra nòng đã ở trên mốc và tách ngay tại mũi tàu.
    // Đo theo quãng đi được kể từ nòng thì mốc luôn nằm đúng một khoảng như
    // nhau phía trước tàu, dù tàu đang đứng đâu và máy chạy mượt hay giật.
    //
    // 0,22 chiều cao màn ≈ 196 đơn vị (màn 500x889). Tàu đứng ở đáy thì mốc
    // tách rơi vào khoảng 1/4 dưới của màn: đủ gần để hàng địch trên cùng luôn
    // nằm SAU mốc (thấy được chữ V), đủ xa để con bổ nhào tới sát mặt vẫn ăn
    // trọn viên chưa tách (lúc đó frost mạnh nhất, đúng ý "gần thì đặc").
    splitRise: 0.22,
    // Nửa góc của chữ V, độ. 9 độ cho hai mảnh cách nhau 2*tan(9°)*400 ≈ 126
    // đơn vị ở tầm boss — lọt trong thân boss rộng 150, nên boss ăn cả hai.
    // Rộng hơn (12 độ trở lên) là hai mảnh vượt ra ngoài mép boss và frost mất
    // hẳn lý do tồn tại; hẹp hơn (dưới 6 độ) thì nhìn không ra là đã tách.
    splitDeg:  9,
    // Sát thương MỖI MẢNH so với viên mẹ. 0.62 chứ không 0.50: tách đôi phải là
    // đánh đổi chứ không phải hình phạt. Trúng cả hai mảnh là 1.24 lần viên mẹ
    // (thưởng cho việc dí sát mục tiêu to), trúng một mảnh là 0.62 (phạt cho
    // việc bắn vu vơ vào con nhỏ ở xa). Để 0.50 thì tách đôi luôn lỗ và người
    // chơi sẽ né mốc tách bằng cách dí sát — biến frost thành trò lách luật.
    splitDmg:  0.62,
    // Van hiệu năng. Tách đôi làm số đạn trên màn gần gấp đôi, mà va chạm là
    // vòng lặp đạn x địch: bậc SSS bật OVERDRIVE (7 tia, 4 khung một loạt) đẩy
    // lên quãng 230 viên x 40 con = 9200 phép so mỗi khung, máy yếu tụt khung
    // hình ngay giữa lúc căng nhất. Quá ngưỡng này thì viên đạn hoãn tách,
    // khung sau thử lại — nên nó tự lành, không phải mất hẳn phát tách.
    splitCap:  140
};

// Ảnh đạn chỉ có 4 cấp mà bậc súng có 5. Bậc SS dùng chung ảnh với XXX: hai
// bậc đó chênh nhau ở SỐ TIA (4 với 3), nhìn đã rõ khác biệt rồi, không cần
// viên đạn to thêm một nấc nữa. Để cấp 4 (viên to nhất) dành riêng cho SSS
// thì lúc lên đỉnh mới có cái để thấy.
var GW_BULLET_LV = [1, 2, 3, 3, 4];

// ── Drone bay kèm ───────────────────────────────────────────────────
// Tối đa 2 chiếc, một bên một chiếc. Bắn thẳng, nhịp cố định, sát thương theo cấp.
var GW_MAX_DRONES    = 2;
var GW_MAX_DRONE_LV  = 3;
var GW_DRONE_DMG     = [0, 6, 9, 13];   // chỉ số = cấp drone (1..3)
var GW_DRONE_RATE    = [0, 22, 18, 14]; // frame giữa hai phát
// Lệch sang hai bên so với thân chính. Con số này phải bằng nửa thân chính
// (72/2 = 36) cộng nửa drone (47/2 ≈ 24) trừ đi phần cho hai bên gối nhẹ lên
// nhau cho ra dáng đội hình. Để 38 như cũ là drone chui hẳn vào trong cánh.
// #515 — hai số này là KHOẢNG CÁCH TRÊN MÀN nên phải nở đúng bằng phần ảnh vừa
// nở thêm, tức GW_OBJ_UPSCALE (1.20), chứ không phải GW_SHIP_UPSCALE — phần
// 1.10 của #365 đã nằm sẵn trong 56 và 24 rồi. Quên chỗ này thì tàu chính với
// drone to lên mà khoảng cách đứng yên: drone chui hẳn vào trong cánh.
var GW_DRONE_OFFSET  = Math.round(56 * GW_OBJ_UPSCALE);   // 56 -> 67
// Nửa bề ngang ảnh drone, dùng để chặn không cho nó lọt ra ngoài mép màn khi
// người chơi ép sát mép né đạn (xem _droneX bên GameLayer).
var GW_DRONE_HALF    = Math.round(24 * GW_OBJ_UPSCALE);   // 24 -> 29

// ── Đội hình ────────────────────────────────────────────────────────
//
// ĐO TRƯỚC, ĐẶT SỐ SAU (#367). Mọi con số dưới đây suy ra từ BỀ NGANG/CHIỀU CAO
// THẬT của phần đục (alpha) trên ảnh địch, hợp qua MỌI frame hoạt ảnh, đã nhân
// GW_SHIP_UPSCALE. Đo bằng tools/gw_enemy_sizes.js, ra bảng:
//
// Bảng đo LẠI sau #515 (GW_SHIP_UPSCALE 1.10 -> 1.32); trong ngoặc là số cũ:
//
//     hạng     rộng          cao          bước cột
//     grunt    55.0 (46.0)   40.4 (33.8)  1
//     guard    59.0 (50.0)   54.1 (45.9)  1     <- rộng nhất trong đám bước 1
//     raider   56.1 (46.9)   59.5 (49.8)  1
//     flag     68.2 (57.4)   62.4 (52.5)  2     <- cao nhất bảng
//     elite    71.4 (59.5)   61.4 (51.2)  2     <- rộng nhất bảng
//
// Từ đó ra ba số chặn, dùng xuyên suốt file:
//   • hai con CÙNG HÀNG rộng nhất  : guard + guard  = 59.0  -> khoảng cách cột
//     phải luôn ≥ 59 kể cả lúc kiểu động đang bóp lưới lại.  (cũ 50.0)
//   • hai con HAI HÀNG KỀ cao nhất : flag + raider  = 60.95 -> khoảng cách dọc
//     giữa hai ô kề phải luôn ≥ 60.95.                       (cũ 51.15)
//   • nửa thân rộng nhất           : elite/2        = 35.70 -> chừa mép màn.
//                                                             (cũ 29.75)
var GW_ROWS        = 4;
var GW_COL_GAP     = 67;   // khoảng cách cột MONG MUỐN; co lại nếu màn quá hẹp
// Chỉ còn là van an toàn cho màn hình lạ: với trần GW_MAX_COLS = 6 thì
// (500 - 52 - 80) / 5 = 73.6 > 67 nên gwColGap luôn trả đúng 67.
// 67 là con số DUY NHẤT còn lọt, dò bằng tools/gw_formation_audit.js trên đủ
// 200 màn x 3 tỉ lệ màn hình: 66 còn 56 cặp đè (sâu 0.8px, kiểu arc+twist),
// 68 thì 27 con tràn mép (xa 2.1px, kiểu split+snake). 67 sạch cả hai.
var GW_COL_PAD     = 40;
// 78 chứ không phải 64. Hai hàng kề nhau phải cách ≥ 60.95 (flag + raider, đã
// nhân cỡ mới #515) SAU KHI đã trừ đi mọi thứ bẻ hàng: kiểu xếp bẻ tối đa
// GW_BEND_MAX hàng giữa hai ô kề, kiểu động nhấp nhô dọc tối đa
// GW_MOTION_DY_MAX. 78 - 11.7 - 2 = 64.3 > 60.95, thừa 3.35px.
// Giữ 64 như trước #515 thì 64 - 9.6 - 2 = 52.4 < 60.95: một lưới CHỈ CẦN bẻ
// hình nhẹ là hai hàng kề đã dính nhau.
var GW_ROW_GAP     = 78;
// Đo từ MÉP TRÊN màn hình xuống ĐƯỜNG TÂM hàng đầu tiên.
//
// Phải lớn hơn hàng 2 của HUD (tâm ở H-63, chữ cao 12 nên chạm tới H-69) cộng
// nửa thân địch (~20) — tức là ít nhất 89. Số cũ 82 làm đỉnh con địch hàng trên
// leo tới H-62, chồng lên chữ hàng STAGE và CHEAT MODE: nhìn ra là cả lưới bị
// dí sát mép trên. Thêm quãng thở cho tròn 118, vẫn còn thừa chỗ cho bốn hàng
// (4 x 46 = 138) mà chưa xuống tới nửa màn.
var GW_FORM_TOP    = 118;
var GW_SWAY_AMP    = 26;   // "Dập Dềnh" — cả lưới đưa qua đưa lại bấy nhiêu px
var GW_SWAY_PERIOD = 190;  // số frame cho một chu kỳ đưa qua đưa lại

// TRẦN SỐ CỘT (#367, tính lại ở #515). Không phải chọn cho đẹp — đây là số cột
// lớn nhất còn XẾP LỌT. Ràng buộc mép màn, tính cho một bên, với cỡ thân đã
// nhân thêm 20% của #515 (nửa thân elite 29.75 -> 35.70):
//
//     nửa bề rộng lưới + lệch của kiểu 'split' + biên độ động + nửa thân elite
//      (N-1)/2·gap     +      0.30·gap         +      26      +     35.70     ≤ 250
//
// mà khoảng cách cột lại phải ≥ 59 (hai guard cạnh nhau). Thay N vào:
//
//     N = 7  ->  3.30·gap ≤ 188.30  =>  gap ≤ 57.06   <  59   KHÔNG LỌT
//     N = 6  ->  2.80·gap ≤ 188.30  =>  gap ≤ 67.25   ≥  59   lọt
//
// Nên #515 hạ trần từ 7 xuống 6 cột và nâng khoảng cách cột 58 -> 67.
//
// Bớt một cột KHÔNG làm đội hình thưa ra, vì thân địch to lên đúng phần bù:
//     cũ  7 cột: bề ngang cả khối 6·58 + 50 = 398, thân che 7·50 = 350 (87.9%)
//     mới 6 cột: bề ngang cả khối 5·67 + 59 = 394, thân che 6·59 = 354 (89.8%)
// tức bức tường địch rộng y như cũ mà còn ĐẶC hơn một chút.
//
// Mất một cột là mất quân số; phần hụt đó KHÔNG bỏ qua mà bù bằng số hàng —
// xem GW_STAGE_LAYOUTS và GW_LATE_CAP.
var GW_MAX_COLS    = 6;

// Trần CHÊNH HÀNG giữa hai ô cột-kề-nhau, tính theo đơn vị hàng. Mọi kiểu xếp
// hình đều phải nằm dưới trần này, nếu không hai con ở hai hàng kề mà lệch một
// cột sẽ tụt xuống ngang nhau rồi đè.
//     GW_ROW_GAP - (hai hàng kề cao nhất) - (nhấp nhô dọc của kiểu động)
//     = 78 - 60.95 - 2 = 15.05px  ->  15.05 / 78 = 0.193 hàng      (#515)
// Lấy 0.15 cho tròn và còn thừa 3.35px. (Trước #515: 64 - 51.15 - 2 = 10.85px,
// 10.85 / 64 = 0.169, cũng lấy 0.15.)
var GW_BEND_MAX      = 0.15;
// Trần nhấp nhô DỌC mà một kiểu động được phép tạo ra GIỮA HAI Ô KỀ NHAU.
var GW_MOTION_DY_MAX = 2;
// Hai số của kiểu 'twist' và một của 'pulse', tách ra để nhìn thấy ngay cả ba
// đều bị GW_MOTION_DY_MAX / khoảng cách cột ràng buộc (giải thích ở gwFormOffset).
var GW_TWIST_SPREAD  = 0.75;   // cũ 1.5 — lệch pha giữa cột trái và cột phải
var GW_TWIST_DY      = 8;      // cũ 9
var GW_PULSE_DY      = 2.6;    // cũ 10
// Kiểu 'split' đẩy mỗi nửa lưới ra bao nhiêu CỘT. 0.30 x 67 = 20.1px, nằm gọn
// trong khoản thừa 20.8px của ràng buộc mép màn ở trên (#515). Đẩy rồi KHÔNG co
// lưới lại (bản cũ có co) — co là bóp khoảng cách cột xuống dưới 59 rồi đè.
var GW_SPLIT_SHIFT   = 0.30;

// ── Cỡ phi thuyền (#365) ────────────────────────────────────────────
//
// Chủ dự án yêu cầu mọi phi thuyền — của mình lẫn của địch — to thêm 10%.
//
// Một hệ số dùng chung ở HAI NƠI, và bắt buộc phải là cùng một con số:
//   1. GalaxyWingAssets nhân vào `tw` (bề ngang ẢNH) của ship_/drone_/grunt_/
//      guard_/flag_/elite_/minion_.
//   2. Ngay dưới đây, nhân vào VÙNG VA CHẠM.
//
// Vì sao mục 2 phải làm tay: hộp va chạm của boss suy thẳng từ cỡ sprite
// (GWAssets.sizeOf) nên boss to lên là hộp tự to; nhưng phi thuyền thường thì
// KHÔNG — bán kính của chúng là số cứng trong file này. Bỏ qua mục 2 thì thân
// tàu to ra mà vùng ăn đạn đứng yên: đạn xuyên qua mép cánh địch mà không nổ,
// đọc ra là "game bắn không ăn".
//
// Lưu ý bán kính ở đây vốn ĐÃ nhỏ hơn nửa bề ngang ảnh khá nhiều (grunt ảnh
// rộng 40 mà r chỉ 13) — đó là chủ ý của thể loại: thân to cho đã mắt, lõi nhỏ
// để còn né được. Nhân 1.1 giữ nguyên tỉ lệ đó, không phá.
//
// #515 nhân thêm 20% nữa cho MỌI object, nên hệ số này giờ suy ra từ
// GW_OBJ_UPSCALE (khai báo ở đầu file, ngay trên GW_TIERS — phải nằm trên vì
// GW_DRONE_OFFSET dùng tới nó).
var GW_SHIP_UPSCALE = 1.10 * GW_OBJ_UPSCALE;   // = 1.32

// ── Địch ────────────────────────────────────────────────────────────
// Ba hạng, đúng ba tầng của thể loại: lính thường ở đáy lưới, cận vệ ở giữa,
// đầu đàn ở hàng trên cùng. Đầu đàn dai gấp ba và là nguồn duy nhất rơi ra vật
// phẩm nâng bậc — nên giết nó là quyết định, không phải chuyện ngẫu nhiên.
//
// shootChance ĐÃ HẠ MỘT LƯỢT (đợt #180) theo đúng lời chủ dự án: "đạn địch nhả
// ít hơn... đạn bay vừa phải ko rối mắt". Bốn con số cũ là
// 0.028 / 0.042 / 0.055 / 0.072; giờ còn 0.018 / 0.026 / 0.034 / 0.042 — tức
// khoảng 60% của cũ, đều tay cả bốn hạng để TỈ LỆ nguy hiểm giữa các hạng không
// đổi (elite vẫn rát gấp hơn hai lần grunt).
//
// Vì sao 60% chứ không phải 80%: một lưới đầy đủ là 40 con, mỗi con là một
// nguồn đạn ĐỘC LẬP, nên số đạn trên màn tỉ lệ thẳng với con số này. Cắt 20% chỉ
// thấy được nếu ngồi đếm; cắt 40% thì mắt đọc ra ngay là "màn hình thoáng".
// Phần khó bị mất ở đây được trả lại bằng chỗ khác — đội hình bay theo ĐOÀN,
// đợt laser, đợt boss con — tức là khó vì phải ĐỌC hình, không phải khó vì
// không còn khe nào để lách.
var GW_ENEMY_DEFS = {
    grunt:  { hp: 20,  score: 100, r: 13, shootChance: 0.018, diveWeight: 3 },
    guard:  { hp: 34,  score: 160, r: 14, shootChance: 0.026, diveWeight: 2 },
    flag:   { hp: 62,  score: 400, r: 17, shootChance: 0.034, diveWeight: 1 },
    // Hạng thứ tư, chen vào giữa guard và flag: dai hơn cận vệ, bắn rát nhất
    // bảng, nhưng KHÔNG rơi vật phẩm nâng bậc. Nó là mối đe doạ, không phải
    // phần thưởng — giữ nguyên vai trò "giết flag là quyết định" của flag.
    // Bổ nhào ít nhất (diveWeight 1) vì nó nguy hiểm ở chỗ đứng yên nhả đạn.
    elite:  { hp: 48,  score: 260, r: 16, shootChance: 0.042, diveWeight: 1 },
    // Hạng thứ NĂM "raider" (#363) — bộ đồ hoạ là CÔN TRÙNG chứ không phải phi
    // thuyền, xem chú thích raider_a..h bên GalaxyWingAssets.
    //
    // Chỗ của nó trong bậc thang: máu 26 (giữa grunt 20 và guard 34), điểm 130,
    // nhưng shootChance 0.014 — THẤP NHẤT cả bảng, thấp hơn cả grunt.
    //
    // Vì sao con mới lại bắn ít nhất: nó là hạng ĐÔNG và hạng BỔ NHÀO
    // (diveWeight 5, cao nhất bảng, gấp rưỡi grunt). Nguy hiểm của nó là cái
    // THÂN đang lao xuống, không phải viên đạn nó nhả. Nếu vừa đông vừa bổ nhào
    // vừa bắn như grunt thì thêm một hàng raider là cộng thêm cả một làn đạn
    // vào mặt màn — đúng thứ đợt #180 vừa cắt đi ("đạn bay vừa phải ko rối
    // mắt"). Đây là cách thêm địch mà KHÔNG thêm đạn.
    raider: { hp: 26,  score: 130, r: 13, shootChance: 0.014, diveWeight: 5 }
};

// Nới bán kính địch theo đúng hệ số ảnh (#365). Viết thành vòng lặp chứ không
// sửa tay bốn con số ở trên vì hai lý do: bảng gốc còn ĐỌC ĐƯỢC nguyên vẹn (13/
// 14/17/16 là mấy số đã cân bằng qua nhiều lượt chơi, chôn 14.3 vào đó là mất
// dấu), và hạng địch thêm sau này tự ăn theo, không ai phải nhớ nhân tay.
//
// Làm tròn LÊN nửa đơn vị thay vì round: bán kính chỉ 13 nên round(14.3)=14 ăn
// gian mất gần hết phần nới, mà đây đúng là chỗ hụt thì người chơi thấy ngay
// (bắn trúng mép cánh mà không nổ).
//
// #515 — cùng vòng lặp này BÙ MÁU. Phóng to 20% buộc trần số cột tụt từ 7 xuống
// 6 (chứng minh ở GW_MAX_COLS), tức mỗi hàng bước-1 mất một con và mỗi hàng
// bước-2 mất một con nữa. Đo bằng tools/gw_formation_audit.js --count trên đủ
// 200 màn: quân số -14.0%, TỔNG MÁU -17.2%. Quân số ít đi thì đã được trả lại
// bằng thân to hơn (mỗi con che 1.44 lần diện tích cũ, đội hình vẫn rộng đúng
// 394px như trước — không hề "thưa"), nhưng TỔNG MÁU tụt là màn hết nhanh hơn,
// tức là màn DỄ đi thật sự. Nhân 1.20 vào máu kéo tổng máu 200 màn về -0.6%:
// cùng lượng nội dung, ít con hơn nhưng mỗi con to hơn và dai hơn đúng tỉ lệ.
//
// KHÔNG nhân vào shootChance: số nguồn đạn tụt 16.5% nhưng viên đạn cũng to
// theo GW_OBJ_UPSCALE (diện tích 1.44 lần), nên phần mặt màn bị đạn phủ vẫn
// nhỉnh hơn cũ. Bù thêm nữa là thành tăng độ khó, không phải giữ nguyên.
//
// KHÔNG nhân vào score: điểm phải giữ nguyên thang cũ, không thì bảng kỷ lục
// của người chơi cũ và người chơi mới không so được với nhau.
(function () {
    for (var t in GW_ENEMY_DEFS) {
        if (!GW_ENEMY_DEFS.hasOwnProperty(t)) continue;
        var d = GW_ENEMY_DEFS[t];
        d.r  = Math.round(d.r * GW_SHIP_UPSCALE * 2) / 2;
        d.hp = Math.round(d.hp * GW_OBJ_UPSCALE);
    }
})();

// ── Số màn của cả game ──────────────────────────────────────────────
//
// Bản gốc Galaxiga chạy tới quãng màn 445 (tên file art của họ khai thẳng số
// màn: Boss_Baby1_BabyChief_Level405, Boss_Crab2_ChainsawCrab_Level445), mỗi
// màn 7 đợt. Bản này trước đó khoá cứng 8 màn — đi hết trong một buổi tối, xong
// là hết game.
//
// 200 màn x 7 đợt là mốc đặt theo SỨC CHỨA của bộ đồ hoạ chứ không phải bốc số:
// 8 bộ biến thể địch, 8 boss thường, 10 boss khủng, 8 cảnh nền. 200 màn thì mỗi
// boss khủng gánh đúng một màn mốc (cứ 20 màn một con), còn địch và nền quay
// vòng 25 lượt — đủ thưa để mỗi vòng vẫn thấy khác nhờ máu/hoả lực/kịch bản đợt
// đã đổi. Nới lên nữa thì chỉ còn là lặp lại thuần tuý.
var GW_LAST_STAGE     = 200;
var GW_WAVES_PER_STAGE = 7;

// ── Quảng cáo chèn ở bảng tổng kết màn ──────────────────────────────
//
// Bảng tổng kết là chỗ DUY NHẤT trong ván mà chèn quảng cáo không cướp mất cái
// gì: người chơi vừa buông tay, chưa vào màn sau, không có viên đạn nào đang
// bay về phía họ. Chèn giữa ván thì lúc quay lại tàu đã ăn đạn — thà đừng chèn.
//
// Chủ dự án yêu cầu chèn quảng cáo MỖI LẦN qua màn, nên hai van dưới mở hết.
// Đừng nhìn số 1 mà tưởng người mới ăn quảng cáo ngay từ màn đầu: van thật nằm
// bên Java, MyGameAds.passesGates() vẫn chặn theo FIRST_FREE_PLAYS (mấy lượt đầu
// miễn phí) và MIN_AD_INTERVAL_SECONDS (giãn cách theo giây). Hai biến ở đây chỉ
// là van THỨ HAI — để 1 nghĩa là "cứ qua màn là hỏi", còn có ra quảng cáo thật
// hay không thì bên kia quyết.
var GW_STAGE_AD_EVERY = 1;
var GW_STAGE_AD_FROM  = 1;

function gwStageAdDue(stage) {
    // Soak chạy không người trông: một quảng cáo xen kẽ là cả lượt đứng đó tới
    // sáng. Chặn ngay tại nguồn chứ không ở chỗ gọi, để sau này có thêm chỗ gọi
    // thứ hai thì cũng tự sạch.
    if (gwSoak()) return false;
    stage = Math.max(1, Math.round(stage));
    if (stage < GW_STAGE_AD_FROM) return false;
    return stage % GW_STAGE_AD_EVERY === 0;
}

// Quy màn về 1..8 để tra mấy bảng chỉ có 8 phần tử (chủ đề màu, cảnh nền, bộ
// biến thể địch). Quay vòng chứ KHÔNG kẹp: kẹp thì từ màn 9 tới màn 200 nhìn y
// hệt nhau một màu đỏ, mà quay vòng thì cứ 8 màn lại đi hết một chặng màu.
function gwCycle(stage) {
    return ((Math.max(1, Math.round(stage)) - 1) % 8) + 1;
}

// Bố cục lưới của 8 màn ĐẦU, viết tay. Đây là quãng người chơi học game nên
// từng màn được nắn riêng.
//
// Bảng này đã được LÀM MỎNG một lượt sau khi chơi thật: bản trước cho tới 32 con
// ngay từ màn 4 (flag+elite+grunt+grunt, 8 cột) và 40 con từ màn 5. Mỗi con là
// một nguồn đạn, mà đạn địch bay chậm (210) nên sống rất lâu trên màn — cộng lại
// thành một tấm lưới đạn kín mặt màn ở đúng quãng người chơi còn đang súng bậc X,
// chưa có drone, chưa có nâng cấp nào. Nhìn ra ngay trên máy: không phải khó vì
// bắn dở mà khó vì KHÔNG CÒN KHE NÀO ĐỂ BAY QUA.
//
// Nên: số con leo dần 12 → 16 → 21 → 27 → 32 → 36 → 40 → 40 thay vì nhảy cóc, và
// hạng elite (bắn rát nhất bảng) lùi từ màn 4 xuống màn 6 — tới đó người chơi đã
// đủ tiền lên bậc súng và thường đã có một drone.
// Từ màn 9 trở đi gwStageLayout tự sinh — xem chú thích ở đó.
//
// Hạng 'raider' (#363) chen vào bốn màn 2/4/5/6, THAY CHỖ một hàng grunt chứ
// không cộng thêm hàng: cộng hàng là phá luôn đường cong quân số 12→40 vừa nắn
// ở trên. Đổi grunt sang raider gần như không đổi độ khó (cùng bước cột nên
// cùng số con, máu +30% nhưng đạn -22%), mà đổi hẳn thứ người chơi nhìn thấy —
// từ màn 2 đã có côn trùng đứng chung lưới với phi thuyền.
//
// Màn 1 KHÔNG đụng: đó là màn dạy tay, một loại địch duy nhất. Màn 3/7/8 giữ
// nguyên để còn lưới "toàn phi thuyền" làm đối chứng, không thì côn trùng lại
// thành thứ mặc định và mất luôn cái tương phản vừa thêm.
//
// #367 — số CỘT của tám màn này bị trần GW_MAX_COLS = 7 cắt xuống (cũ:
// 6/8/7/9/8/9/10/10), nên bảng phải viết lại để quân số MỖI MÀN quay về mức cũ.
//
// Bảng dưới đây không phải bốc theo cảm giác: chạy đủ 200 màn, đếm quân, cộng
// máu (đã nhân gwStageHpMul) và cộng nguồn đạn (đã nhân gwStageAggro), so với
// bản trước #365 rồi chọn danh sách hàng nào lệch ít nhất mà VẪN giữ đúng thứ
// tự ra mắt từng hạng. Kết quả từng màn (con / máu, so bản cũ):
//
//     1  [grunt]                     36→42   576→672     lệch 16.7%
//     2  [raider]                    32→28   640→728     lệch 13.8%
//     3  [guard,grunt]               49→42  1254→1326    lệch 14.3%
//     4  [guard,raider,grunt]        63→63  2218→2468    lệch 11.3%
//     5  [flag,raider,grunt]         48→50  2237→2690    lệch 20.2%
//     6  [flag,elite,raider,grunt]   50→54  3294→3388    lệch  8.0%
//     7  [flag,elite,guard,guard]    55→54  4656→4944    lệch  6.2%
//     8  [flag,elite,elite,guard]    45→45  4663→5151    lệch 10.5%
//
// Bảng cũ có nhiều hàng hơn (2/2/3/3/4/4/4/4) nhưng gwBuildFormationWave cũ
// KHÔNG BAO GIỜ xếp đủ hàng (xem chú thích ở đó), nên số hàng thừa kia chưa
// từng lên màn hình. Bảng này ghi đúng cái người chơi THẬT SỰ nhìn thấy, chỉ
// bớt đi một hàng danh nghĩa chưa bao giờ dùng.
// #515 — trần cột lại tụt một nấc nữa (7 -> 6) vì phóng to 20%. Tám màn này
// chỉ đổi `cols`, KHÔNG viết lại danh sách hàng như hồi #367: đo ra thì thêm
// hàng cho màn 6/7/8 không đổi được gì (gwBuildFormationWave kẹp số hàng theo
// SỐ ĐỢT ĐỘI HÌNH của màn, mà mấy màn đó chỉ có 3 đợt nên hàng thứ 4 chưa từng
// lên màn hình — xem chú thích useRows ở đó). Riêng màn 5 có 4 đợt nên được
// thêm một hàng grunt, kéo đợt đông nhất của nó từ 12 về 15 con.
// Phần quân số hụt còn lại bù bằng MÁU, xem vòng lặp dưới GW_ENEMY_DEFS.
var GW_STAGE_LAYOUTS = [
    null,                                                            // không dùng chỉ số 0
    { rows: ['grunt'],                                     cols: 6 },
    { rows: ['raider'],                                    cols: 6 },
    { rows: ['guard', 'grunt'],                            cols: 6 },
    { rows: ['guard', 'raider', 'grunt'],                  cols: 6 },
    { rows: ['flag', 'raider', 'grunt', 'grunt'],          cols: 6 },
    { rows: ['flag', 'elite', 'raider', 'grunt'],          cols: 6 },
    { rows: ['flag', 'elite', 'guard', 'guard'],           cols: 6 },
    { rows: ['flag', 'elite', 'elite', 'guard'],           cols: 6 }
];

// Công thức trộn hàng cho màn 9 trở lên: 8 công thức, quay vòng theo màn. Đủ
// khác nhau ở TỈ LỆ ba hạng địch để mỗi màn đòi một cách dọn khác — công thức
// nhiều flag thì phải leo lên hàng trên trước, công thức nhiều elite thì phải
// dọn nhanh vì elite bắn rát nhất bảng.
//
// Sáu trong tám công thức có raider (#363), hai công thức cố tình KHÔNG có để
// vẫn còn màn toàn phi thuyền.
//
// Chỗ raider thay vào chọn theo gwRowStep chứ không chọn bừa:
//   • thay hàng grunt — cùng bước cột 1 nên cùng số con, đổi mặt không đổi số.
//   • thay hàng elite — elite bước 2 (thưa nửa hàng) còn raider bước 1, nên
//     hàng đó GẤP ĐÔI số con mà tổng máu gần như y cũ (10x26 so với 5x48) và
//     tổng đạn thì giảm hẳn. Đúng thứ cần cho quãng màn cao: đông hơn, nhìn
//     ngợp hơn, nhưng không thêm một làn đạn nào.
// KHÔNG thay hàng guard: guard cũng bước 1 nên số con y hệt, mà máu lẫn đạn đều
// tụt — thành ra chỉ làm màn nhẹ đi chứ không đổi được gì.
//
// #367 — tám công thức GIỮ NGUYÊN, không đổi một hàng nào. Cái đổi là số hàng
// được DÙNG, do gwStageLayout cắt/nối theo dải màn (xem GW_LATE_CAP): dải nào
// trước đây được thêm cột thì giờ được thêm hàng, còn tỉ lệ ba hạng địch — thứ
// làm nên tính cách của từng công thức — thì không ai chạm vào.
var GW_LATE_ROWS = [
    ['flag',  'elite', 'guard',  'raider'],
    ['elite', 'elite', 'guard',  'guard'],
    ['flag',  'flag',  'elite',  'guard'],
    ['flag',  'guard', 'guard',  'raider'],
    ['elite', 'guard', 'raider', 'grunt'],
    ['flag',  'elite', 'raider', 'guard'],
    ['flag',  'flag',  'guard',  'guard'],
    ['elite', 'flag',  'raider', 'grunt']
];

/**
 * Bố cục lưới của một màn bất kỳ.
 *
 * Tám màn đầu tra bảng tay; từ màn 9 lấy công thức quay vòng.
 *
 * #367 — bậc thang cũ "8 -> 10 -> 12 cột theo màn" đã BỎ. Đo ra thì 12 cột cho
 * khoảng cách cột 33.5px trong khi thân guard rộng 50px: ba phần năm thân con
 * này nằm đè lên con bên cạnh, và đó là gốc của 911 cặp đè trên 196/200 màn.
 * Chiều ngang 500px chỉ chứa nổi 7 cột (chứng minh ở GW_MAX_COLS), nên ý "màn
 * càng cao lưới càng dày" giờ diễn đạt bằng SỐ HÀNG chứ không phải số cột —
 * chiều dọc còn chỗ, chiều ngang thì hết.
 *
 * Bậc thang mới đọc theo đúng bậc thang cũ, đổi đơn vị:
 *
 *     màn      cột cũ   hàng mới
 *     9-24        8        3
 *     25-59      10        4
 *     60+        12        5
 *
 * Ba nấc hàng không bù đủ ba nấc cột (một hàng bước-1 ở lưới 7 cột chỉ thêm 7
 * con, còn một cột thêm tới 3-4 con cho MỌI hàng). Phần hụt được bù ở chỗ khác:
 * gwBuildFormationWave giờ xếp ĐỦ hàng ở đợt cuối màn, việc bản cũ không bao
 * giờ làm. Đo lại đủ 200 màn thì tổng lệch -2.9% quân / -6.2% máu / -3.6% đạn.
 */
// Trần SỐ HÀNG theo dải màn, thay cho bậc thang cột cũ 8/10/12.
//
// #515 — nâng một nấc (cũ [3,4,5]) để bù cho cột thứ 7 vừa mất. Nấc thứ ba giữ
// nguyên 5 vì đó là trần CHIỀU DỌC: 6 hàng x GW_ROW_GAP 78 + GW_FORM_TOP 118 =
// 508px, thử chạy audit thì màn 76 có con chui lên đè HUD. Năm hàng là hết chỗ.
var GW_LATE_CAP = [4, 5, 5];

function gwStageLayout(stage) {
    stage = Math.max(1, Math.round(stage));
    if (stage < GW_STAGE_LAYOUTS.length) return GW_STAGE_LAYOUTS[stage];
    var base = GW_LATE_ROWS[(stage - GW_STAGE_LAYOUTS.length) % GW_LATE_ROWS.length];
    var cap  = stage < 25 ? GW_LATE_CAP[0] : (stage < 60 ? GW_LATE_CAP[1] : GW_LATE_CAP[2]);
    // Cắt thì bỏ từ ĐÁY (hạng yếu nhất) — hàng trên cùng là thứ định danh công
    // thức. Nối thì lặp lại hàng đáy: hàng thêm vào luôn là hạng yếu nhất của
    // công thức đó nên phần khó thêm vào là "đông", không phải "rát".
    var rows = base;
    if (base.length !== cap) {
        rows = base.slice(0, cap);
        while (rows.length < cap) rows.push(base[base.length - 1]);
    }
    return { rows: rows, cols: GW_MAX_COLS };
}

// Địch khoẻ dần theo màn. Nhân vào máu, KHÔNG nhân vào điểm — nếu nhân cả hai thì
// điểm phình theo cấp số nhân và bảng kỷ lục thành vô nghĩa.
// Màn 1 để địch MỎNG hơn 1.0 cho người mới phá nhanh, thấy đã tay ngay.
//
// Đường cong GÃY BỐN KHÚC, dốc thoải dần. Công thức cũ (+0,28 mỗi màn, thẳng
// tuột) hợp với một game 8 màn; kéo tới màn 200 thì ra hệ số 56 — con lính
// thường dày 1120 máu, một lưới 48 con là bốn phút đứng bắn. Sát thương người
// chơi có TRẦN (SSS + drone cấp 3 + nâng cấp vĩnh viễn kịch khung, quãng
// 600 dmg/giây), nên máu địch cũng phải có trần mềm thì thời gian dọn một lưới
// mới đứng yên quanh một chỗ thay vì phình mãi.
function gwStageHpMul(stage) {
    if (stage <= 1)  return 0.8;
    if (stage <= 8)  return 1    + (stage - 2)   * 0.28;    // màn 8  -> 2,68
    if (stage <= 40) return 2.68 + (stage - 8)   * 0.115;   // màn 40 -> 6,36
    if (stage <= 100) return 6.36 + (stage - 40) * 0.07;    // màn 100 -> 10,56
    return 10.56 + (stage - 100) * 0.04;                    // màn 200 -> 14,56
}

// Hệ số HOẢ LỰC địch theo màn: nhân vào xác suất bắn. Học từ bản gốc Galaxiga —
// màn 1 dùng cơ chế "SILENCE" (StartSilence/StopShot): địch KHÔNG bắn, người mới
// chỉ cần né va chạm và bắn cho quen tay -> "màn 1 phải dễ, tạo hưng phấn". Màn 2
// bắn thưa, từ màn 3 mới đủ rát như thiết kế gốc.
//
// Từ màn 9 nhích rất chậm và có TRẦN 1,45. Đạn địch không có gì đỡ được ngoài
// né, nên nhân hoả lực là con dao hai lưỡi: elite đã 0,072 mỗi khung, nhân 2 là
// màn đặc kín đạn tới mức không còn khe nào để bay qua — khó vì không né được
// chứ không phải khó vì chơi dở.
// Bậc thang 1→8 đã được KÉO THOẢI RA: bản trước nhảy 0 → 0,6 → 1 rồi giữ nguyên 1
// suốt từ màn 3, tức là ngay màn thứ ba người chơi đã hứng đủ 100% hoả lực trong
// khi súng vẫn còn bậc X. Giờ mỗi màn nhích một nấc nhỏ và mãi màn 8 mới chạm 1 —
// vừa đúng lúc bảng GW_STAGE_LAYOUTS chạm lưới đông nhất của tám màn đầu.
//
// ĐỢT #180 hạ tiếp một lượt nữa. Bậc thang cũ là
// [0, 0, 0.30, 0.45, 0.58, 0.70, 0.80, 0.90, 1] với trần muộn 1.45;
// giờ là [0, 0, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82] với trần 1.10.
//
// Hai chỗ cắt, hai lý do khác nhau:
//
//   • Tám màn đầu (bảng dưới): nhân với shootChance đã hạ, quãng màn 3-8 chỉ còn
//     xấp xỉ 47% lượng đạn của bản trước. Đây là quãng người chơi vẫn súng bậc X,
//     chưa drone, chưa nâng cấp — chỗ duy nhất trong game mà "rối mắt" đồng
//     nghĩa với "thua vì không nhìn ra".
//   • Trần muộn 1.45 -> 1.10: 1.45 sinh ra hồi màn 200 chỉ có lưới đứng nhả đạn,
//     phải nhân hoả lực lên thì cuối game mới còn sức ép. Giờ sức ép cuối game
//     nằm ở ĐỢT (đội hình bay theo đoàn, laser, boss con nhân theo màn) nên
//     không cần nhân đạn nữa; giữ 1.45 là cộng dồn hai thứ vào cùng một chỗ.
//     Nhích 0.004/màn nên phải tới màn 78 mới chạm trần, đủ chậm để không ai
//     thấy một màn nào đó "tự nhiên rát hẳn lên".
var GW_EARLY_AGGRO = [0, 0, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82];
function gwStageAggro(stage) {
    if (stage <= 1) return 0;      // im lặng hoàn toàn
    if (stage <= 8) return GW_EARLY_AGGRO[stage];
    return Math.min(1.10, 0.82 + (stage - 8) * 0.004);
}

/**
 * TRẦN SỐ ĐẠN ĐỊCH CÙNG LÚC TRÊN MÀN.
 *
 * Van thứ hai, và là van DUY NHẤT không phụ thuộc vào việc màn đó đông hay
 * thưa. Hạ shootChance chỉ hạ được GIÁ TRỊ TRUNG BÌNH: một lưới 40 con vẫn có
 * lúc dăm chục con cùng nhả đạn trong nửa giây rồi im bặt, và chính cái cụm dồn
 * đó mới là thứ đọc ra "rối mắt" chứ không phải con số trung bình.
 *
 * Đặt trần cứng thì lúc dồn cụm đạn thừa bị BỎ, không xếp hàng, không dồn sang
 * khung sau — đơn giản là con địch đó lỡ nhịp. Người chơi không nhận ra mình
 * vừa được tha, chỉ thấy mặt màn lúc nào cũng còn khe để lách.
 *
 * 14 viên ở màn đầu: đạn địch bay 210 px/giây, màn cao ~1100 px nên một viên
 * sống hơn 5 giây — 14 viên rải trên 5 giây là quãng 3 viên mới mỗi giây, mắt
 * theo kịp. Trần leo tới 30 ở màn 80 trở đi (mỗi 5 màn thêm 1), vì lúc đó tàu đã
 * nhanh hơn và người chơi đã đọc được bài.
 *
 * Đạn boss KHÔNG tính vào trần này (xem GWBoss._shoot): boss là một nguồn đạn
 * duy nhất và có hình đọc được, chặn nó là hỏng luôn bộ chiêu.
 */
function gwEBulletCap(stage) {
    stage = Math.max(1, Math.round(stage));
    return Math.min(30, 14 + Math.floor(stage / 5));
}

// ── Bốc thăm CHỐT theo số màn ───────────────────────────────────────
//
// Kịch bản một màn phải sinh ra được (200 màn không viết tay nổi) nhưng KHÔNG
// được đổi giữa hai lần chơi: người chơi phải học được màn. Thua màn 37 rồi vào
// lại mà gặp một màn khác hẳn thì "lần này mình chơi khá hơn" biến thành "lần
// này bốc trúng bài dễ", và mọi cố gắng ghi nhớ đều vô nghĩa.
//
// Nên không dùng Math.random ở đâu trong phần sinh kịch bản: cùng một cặp
// (stage, salt) thì đời nào cũng ra đúng một số. Trả về [0,1).
//
// Dùng Lehmer/MINSTD (nhân 48271 rồi lấy dư 2^31-1) chứ không dùng băm kiểu
// murmur: băm cần Math.imul để phép nhân 32 bit không tràn, mà JSB chạy trên
// SpiderMonkey bản cũ — thiếu Math.imul là cả game đứng ngay dòng đầu tiên,
// và lỗi kiểu đó chỉ lộ ra TRÊN MÁY chứ trình duyệt vẫn chạy ngon. Ở đây mọi
// tích số đều dưới 2^53 nên số double giữ đúng tới đơn vị, không cần imul.
function gwStageRand(stage, salt) {
    var s = (stage * 7919 + salt * 104729 + 1) % 2147483647;
    if (s <= 0) s += 2147483646;
    s = (s * 48271) % 2147483647;
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
}

// ── Boss ────────────────────────────────────────────────────────────
// Mỗi màn một boss riêng, tám con tám kiểu. Tên pattern lấy đúng vốn từ mà đội
// làm game gốc dùng trong code của họ, nên đọc code này đối chiếu được với game gốc.
//
//   aimed   — bắn thẳng vào vị trí người chơi lúc nhả đạn
//   spread  — rẽ quạt cố định
//   spiral  — quay đều, nhả liên tục (Bắn Sprial)
//   ring    — nổ tròn 360 độ một lượt (Hình Tròn)
//   laser   — quét chùm tia từ trong ra ngoài (Bắn Laze Trong Ra Ngoài)
//   wave    — từng đợt sóng ngang (Bắn 3Wave)
//   minions — đẻ lính con rồi mới bắn
//   claws   — hai càng bắn độc lập, phá được riêng (BossMultyPoint)
//
// phases: các pattern lần lượt được BẬT THÊM khi máu tụt qua mốc. Pha 3 là lúc
// boss dùng cùng lúc cả ba — đó là điểm khó nhất của mỗi màn.
// w là bề ngang VẼ RA của boss, tính bằng đơn vị màn chơi. GalaxyWingAssets co
// ảnh về đúng số này. Không có trường h: chiều cao suy từ tỉ lệ ảnh thật, và hộp
// va chạm cũng suy từ sprite sau khi co — nhờ vậy vùng ăn đạn luôn khớp cái mắt
// nhìn thấy, kể cả sau này thay bộ đồ hoạ có tỉ lệ khác.
//
// color không dùng để vẽ thân boss nữa (thân là sprite) mà để tô thanh máu và
// quầng sáng lúc đổi pha, giữ mỗi boss một tông riêng.
// w đã phóng ~1.15x theo thân tàu/địch to hơn. hp hai boss đầu HẠ XUỐNG: người
// chơi mới học nhịp, lại vừa qua nhiều wave nên đã lên bậc súng — boss 900/1250
// cũ thành tường thịt "quá khó" ngay màn 1. Từ màn 3 giữ nguyên độ rắn.
// TÊN VÀ MÀU ĐỌC TỪ ẢNH THẬT (res/GalaxyWing/gw_boss_N_0.png), không phải đặt
// khơi khơi. Bộ tên cũ được nghĩ ra hồi boss còn vẽ tay bằng DrawNode; sau khi
// thay bằng art gốc Galaxiga thì gần như con nào cũng lệch:
//   boss 1 là con bướm đêm XANH LÁ  <- tên cũ BUTTERFLY QUEEN, màu hồng cánh sen
//   boss 2 là cái ĐẦU QUỶ có sừng   <- tên cũ IRON CRAB (không có càng nào)
//   boss 3 là pháo hạm lõi lửa      <- tên cũ CUTTLEFISH (không giống mực)
//   boss 4 là con nhện TÍM một mắt  <- tên cũ RED EYE, màu đỏ
//   boss 5 là chiến hạm giáp XANH   <- tên cũ STAR HERALD, màu vàng
//   boss 6 là máy bay lõi phản ứng  <- tên cũ MEDUSA CORE
//   boss 7 là mech HAI LƯỠI HÁI     <- tên cũ SIEGE SHIELD, màu xanh dương
//   boss 8 là oanh tạc cơ khổng lồ  <- tên cũ WORLD TURTLE (không phải rùa)
// Màu chỉ dùng cho thanh máu và quầng đổi pha, nên lấy đúng tông thân boss thì
// thanh máu và con boss đọc ra là một thứ.
//
// 'claws' cũng đổi chỗ: nó bắn ra từ hai điểm cách tâm 0.42w, tức là hai CÁNH
// TAY. Boss 2 (đầu quỷ, không tay) đang giữ nó còn boss 7 (đúng hai lưỡi hái)
// thì không - đổi qua lại cho khớp. Hai kiểu nhịp gần nhau (spread 62 khung,
// claws 54) nên độ khó gần như không đổi; nhánh nhẹ hơn về boss sớm là hợp lý.
// w = BỀ NGANG vẽ ra, tính bằng ĐƠN VỊ MÀN CHƠI. Màn thiết kế rộng 500
// (GUIs.js: setDesignResolutionSize(500, 800, FIXED_WIDTH)), nên w 215 là chiếm
// 43% bề ngang màn — cùng thước đo với tw bên GalaxyWingAssets, với thân tàu
// người chơi 72..86 và lính thường 40.
//
// CHÚ THÍCH CŨ Ở ĐÂY SAI, ghi lại để khỏi ai tin lại lần nữa: nó viết "w tính
// bằng pixel màn hình, máy test rộng 900" rồi suy ra "boss cuối chiếm gần một
// phần tư bề ngang màn". 900 là pixel VẬT LÝ của BlueStacks; cc.winSize.width
// dưới FIXED_WIDTH luôn trả về 500 — đúng con số truyền vào design. Hệ số 1.8
// là cầu nối giữa hai thước đo đó, không phải thước đo thứ ba.
//
// Bộ số cũ 80..135 làm con boss chỉ nhỉnh hơn thân người chơi (72) một chút:
// đứng giữa sân đầy lính thường thì nó không đọc ra "trùm cuối", chỉ ra "một con
// địch to". Nay 128..215 — boss đầu đã gấp đôi thân tàu.
//
// Đổi lại là NHOÈ, và đây là món nợ có ý thức chứ không phải sơ suất: cocos lọc
// bilinear nên trần nét của một tấm rộng P pixel là P/1.8 đơn vị màn. Cỡ gốc
// (gw_boss_N_0.png) 85, 91, 92, 97, 107, 146, 175, 232 -> trần nét chỉ 47..129.
// Tám con này đang phóng 1.7x tới 2.7x quá trần. Chấp nhận vì chủ dự án yêu cầu
// boss phải to (#179), mà bộ art boss thường của bản gốc chỉ có bấy nhiêu pixel.
// Dàn boss KHỔNG LỒ ở dưới thì KHÔNG mắc nợ này: ảnh gốc của chúng rộng 391..1384
// nên w đặt đúng bằng trần nét, vừa to hơn vừa căng nét hơn tám con này.
//
// Hộp va chạm suy từ sprite (GWBoss.ctor) nên to ra là dễ trúng đạn hơn thật.
//
// KHÔNG còn trường hp: máu do gwBossHp(stage) tính. Bảng này giờ là NGUYÊN MẪU
// (dáng, tông màu, bộ chiêu), được gwBossOf() gán vào màn theo vòng quay 8 —
// 200 màn không thể mỗi màn một con boss vẽ tay.
//
// TRƯỜNG `sig` (đợt #180) — CHIÊU RIÊNG của từng con.
//
// Chủ dự án: "có đạn đặc biệt cho riêng boss, ví dụ boss cua có thể ném cả tay
// ra". Khác với bảy chiêu chung ở trên (aimed/spread/spiral/ring/laser/wave/
// minions/claws — đều là các cách RẢI ĐẠN), chiêu riêng là một pha có MỞ ĐẦU và
// KẾT THÚC nhìn ra được, chỉ nổ ra vài lần trong cả trận:
//
//   clawThrow    ném hẳn một cái càng ra, càng bay tới đáy màn rồi quay về tay
//                boss. Chỉ con nào ĐỌC RA CÀNG/TAY trên ảnh mới được nhận.
//   beamCross    tia laze thật (dùng chung hệ tia của đợt laser): một cột dọc
//                cắm xuống chỗ người chơi vừa đứng, cộng một dải ngang.
//   spiralBurst  ba vòng xoắn ngắn bắn liên tiếp rồi im hẳn — khác 'spiral'
//                chung ở chỗ nó có điểm dừng, tức là có chỗ để phản công.
//   petalRain    một hàng đạn thả từ mép trên rơi CHẬM, chia màn thành các khe.
//                Dành cho con có cánh/dáng bay.
//   homingOrbs   ba quả cầu bám nhẹ, bay chậm bằng nửa đạn thường.
//
// Vì sao mỗi con chỉ MỘT chiêu riêng: yêu cầu kèm theo là "ko bắn quá nhiều gây
// rối mắt". Chiêu riêng nào cũng chiếm một mảng lớn mặt màn; hai chiêu riêng
// chồng nhau là không còn khe. Một chiêu, nhịp thưa (GW_SIG_COOLDOWN), nhưng
// đúng con nào ra chiêu nấy — đó mới là thứ người chơi nhớ được.
var GW_BOSS_DEFS = [
    null,
    { name: 'EMERALD MOTH',   role: 'boss_1', w: 128, color: [120, 220, 90], sig: 'petalRain',
      speed: 62, phases: [['aimed'], ['aimed', 'spread'], ['aimed', 'spread', 'wave']] },
    { name: 'CRIMSON MAW',    role: 'boss_2', w: 136, color: [225, 70, 70], sig: 'homingOrbs',
      speed: 54, phases: [['spread'], ['spread', 'aimed'], ['spread', 'aimed', 'ring']] },
    { name: 'SOLAR CORE',     role: 'boss_3', w: 132, color: [255, 170, 60], sig: 'spiralBurst',
      speed: 70, phases: [['spiral'], ['spiral', 'aimed'], ['spiral', 'aimed', 'minions']] },
    { name: 'VOID EYE',       role: 'boss_4', w: 140, color: [180, 90, 230], sig: 'beamCross',
      speed: 46, phases: [['laser'], ['laser', 'aimed'], ['laser', 'ring', 'aimed']] },
    { name: 'FROST ARBITER',  role: 'boss_5', w: 150, color: [110, 180, 255], sig: 'beamCross',
      speed: 78, phases: [['ring'], ['ring', 'spread'], ['ring', 'spread', 'spiral']] },
    { name: 'REACTOR HAWK',   role: 'boss_6', w: 165, color: [90, 220, 200], sig: 'spiralBurst',
      speed: 66, phases: [['wave'], ['wave', 'spiral'], ['wave', 'spiral', 'minions']] },
    { name: 'SCYTHE WARDEN',  role: 'boss_7', w: 185, color: [160, 210, 90], sig: 'clawThrow',
      speed: 58, phases: [['claws'], ['claws', 'laser'], ['claws', 'laser', 'aimed']] },
    { name: 'TITAN WING',     role: 'boss_8', w: 215, color: [70, 190, 130], sig: 'homingOrbs',
      speed: 50, phases: [['ring', 'minions'], ['ring', 'minions', 'laser'], ['ring', 'spiral', 'laser', 'aimed']] },

    // ── 22 boss vẽ mới (Codex, 03/11) — chủ dự án: "vẽ thêm boss ... để tránh trùng" ──
    // Ảnh MỘT KHUNG mặt quay xuống (không cần down), nhịp sống bằng _breathe như boss
    // khổng lồ (GWBoss._still). w tăng đều 160 -> 225 theo thứ tự gặp; bộ chiêu chọn theo
    // DÁNG đọc từ ảnh như bảng khổng lồ: con có càng / tay / lưỡi hái mới được 'claws' +
    // 'clawThrow', con có cánh được 'petalRain', con có nòng hai bên được 'spread'.
    { name: 'CORAL HYDRA',       role: 'boss_9', w: 160, color: [70, 220, 200], sig: 'homingOrbs', still: true,
      speed: 60, phases: [['spread'], ['spread', 'aimed'], ['spread', 'aimed', 'wave']] },
    { name: 'HIVE QUEEN',        role: 'boss_10', w: 163, color: [235, 160, 50], sig: 'petalRain', still: true,
      speed: 64, phases: [['minions'], ['minions', 'aimed'], ['minions', 'aimed', 'spread']] },
    { name: 'NEBULA JELLY',      role: 'boss_11', w: 166, color: [190, 80, 235], sig: 'homingOrbs', still: true,
      speed: 48, phases: [['ring'], ['ring', 'wave'], ['ring', 'wave', 'aimed']] },
    { name: 'THORN BLOOM',       role: 'boss_12', w: 169, color: [235, 70, 110], sig: 'petalRain', still: true,
      speed: 44, phases: [['spiral'], ['spiral', 'aimed'], ['spiral', 'aimed', 'ring']] },
    { name: 'STORM MANTA',       role: 'boss_13', w: 172, color: [70, 180, 240], sig: 'beamCross', still: true,
      speed: 70, phases: [['wave'], ['wave', 'laser'], ['wave', 'laser', 'aimed']] },
    { name: 'CLOCKWORK OWL',     role: 'boss_14', w: 175, color: [235, 160, 80], sig: 'spiralBurst', still: true,
      speed: 58, phases: [['aimed'], ['aimed', 'spiral'], ['aimed', 'spiral', 'ring']] },
    { name: 'ABYSS ANGLER',      role: 'boss_15', w: 179, color: [60, 170, 240], sig: 'beamCross', still: true,
      speed: 52, phases: [['aimed'], ['aimed', 'laser'], ['aimed', 'laser', 'wave']] },
    { name: 'VENOM COBRA',       role: 'boss_16', w: 182, color: [190, 235, 40], sig: 'spiralBurst', still: true,
      speed: 66, phases: [['wave'], ['wave', 'aimed'], ['wave', 'aimed', 'spread']] },
    { name: 'OBSIDIAN SCORPION', role: 'boss_17', w: 185, color: [195, 80, 235], sig: 'clawThrow', still: true,
      speed: 56, phases: [['claws'], ['claws', 'aimed'], ['claws', 'aimed', 'spread']] },
    { name: 'AMETHYST GOLEM',    role: 'boss_18', w: 188, color: [220, 70, 235], sig: 'clawThrow', still: true,
      speed: 46, phases: [['claws'], ['claws', 'ring'], ['claws', 'ring', 'spiral']] },
    { name: 'BONE REAPER',       role: 'boss_19', w: 191, color: [200, 235, 90], sig: 'clawThrow', still: true,
      speed: 62, phases: [['claws'], ['claws', 'laser'], ['claws', 'laser', 'aimed']] },
    { name: 'PHANTOM LANTERN',   role: 'boss_20', w: 194, color: [70, 235, 170], sig: 'homingOrbs', still: true,
      speed: 50, phases: [['wave'], ['wave', 'aimed'], ['wave', 'aimed', 'minions']] },
    { name: 'SHARK DREADNOUGHT', role: 'boss_21', w: 197, color: [130, 175, 240], sig: 'homingOrbs', still: true,
      speed: 58, phases: [['spread'], ['spread', 'minions'], ['spread', 'minions', 'laser', 'aimed']] },
    { name: 'THUNDER RAM',       role: 'boss_22', w: 200, color: [240, 200, 60], sig: 'beamCross', still: true,
      speed: 54, phases: [['aimed', 'laser'], ['aimed', 'laser', 'spread'], ['aimed', 'laser', 'spread', 'ring']] },
    { name: 'QUASAR STAR',       role: 'boss_23', w: 203, color: [255, 150, 60], sig: 'spiralBurst', still: true,
      speed: 48, phases: [['spiral'], ['spiral', 'ring'], ['spiral', 'ring', 'aimed', 'wave']] },
    { name: 'PRISM CUBE',        role: 'boss_24', w: 206, color: [200, 170, 255], sig: 'spiralBurst', still: true,
      speed: 42, phases: [['laser'], ['laser', 'ring'], ['laser', 'ring', 'spiral', 'aimed']] },
    { name: 'JADE TORTOISE',     role: 'boss_25', w: 210, color: [90, 220, 140], sig: 'homingOrbs', still: true,
      speed: 38, phases: [['spread', 'ring'], ['spread', 'ring', 'minions'], ['spread', 'ring', 'minions', 'aimed', 'laser']] },
    { name: 'FROST MAMMOTH',     role: 'boss_26', w: 213, color: [110, 180, 240], sig: 'beamCross', still: true,
      speed: 44, phases: [['ring', 'spread'], ['ring', 'spread', 'aimed'], ['ring', 'spread', 'aimed', 'laser', 'wave']] },
    { name: 'GRAVITY WARDEN',    role: 'boss_27', w: 216, color: [215, 90, 235], sig: 'homingOrbs', still: true,
      speed: 40, phases: [['ring', 'spiral'], ['ring', 'spiral', 'aimed'], ['ring', 'spiral', 'aimed', 'laser', 'minions']] },
    { name: 'SANDSTORM SPHINX',  role: 'boss_28', w: 219, color: [235, 180, 95], sig: 'petalRain', still: true,
      speed: 50, phases: [['spread', 'laser'], ['spread', 'laser', 'wave'], ['spread', 'laser', 'wave', 'aimed', 'ring']] },
    { name: 'RONIN CARRIER',     role: 'boss_29', w: 222, color: [235, 90, 80], sig: 'beamCross', still: true,
      speed: 46, phases: [['minions', 'laser'], ['minions', 'laser', 'spread'], ['minions', 'laser', 'spread', 'aimed', 'spiral']] },
    { name: 'SOLAR PHOENIX',     role: 'boss_30', w: 225, color: [255, 110, 30], sig: 'petalRain', still: true,
      speed: 56, phases: [['spread', 'wave'], ['spread', 'wave', 'spiral'], ['spread', 'wave', 'spiral', 'aimed', 'ring', 'laser']] }
];

// Thứ tự boss thường theo MÀN BOSS THƯỜNG (5, 10, 15, 25, 30, 35, 45, ... 195 — 30 màn,
// bỏ các màn chia hết 20 của boss khổng lồ): mỗi màn một con, không con nào lặp.
//
// Bản trước tra GW_BOSS_DEFS[gwCycle(stage)] nên tám con quay vòng suốt 30 màn boss,
// và VOID EYE (4) với TITAN WING (8) KHÔNG BAO GIỜ ra: màn 4 mod 8 / 0 mod 8 mà chia
// hết 5 thì chia hết 20, tức toàn là màn khổng lồ. Giữ nguyên sáu con đầu đúng như người
// chơi vẫn gặp (màn 5 FROST ARBITER, 10 CRIMSON MAW, 15 SCYTHE WARDEN, 25 EMERALD MOTH,
// 30 REACTOR HAWK, 35 SOLAR CORE), hai con bị bỏ sót vào màn 45 và 50, rồi 22 con mới.
var GW_BOSS_SEQ = [5, 2, 7, 1, 6, 3, 4, 8,
                   9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
                   20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30];

/** Màn boss thường thứ mấy (0 = màn 5). Màn không phải màn boss thì quy về màn boss liền trước. */
function gwBossSlot(stage) {
    stage = Math.max(1, Math.round(stage));
    var n = Math.floor(stage / 20) * 3 + Math.floor((stage % 20) / 5) - 1;
    var L = GW_BOSS_SEQ.length;
    return ((Math.max(0, n) % L) + L) % L;
}

// ── Boss KHỔNG LỒ ───────────────────────────────────────────────────
//
// Mười con này trích từ bundle defaultlocalgroup_assets_all của bản gốc — chỗ họ
// để riêng dàn boss "mode" vẽ nguyên tấm. Suốt mấy đợt trước thư mục đó BỊ BỎ SÓT
// khỏi ROOTS của tools/extract_galaxywing_art.py nên mới có kết luận "bản gốc
// không có boss to"; tấm to nhất trong sáu thư mục kia chỉ 232 px, còn ở đây là
// 391..1384 px.
//
// w = trần nét (rộng gốc / 1.8), không phải số bốc: xem chú thích GW_BOSS_DEFS.
// Nhờ vậy con nhỏ nhất (217) đã to hơn boss thường to nhất (215), và con cuối
// (400) chiếm 80% bề ngang màn — đúng cái dáng trong ảnh chủ dự án gửi.
//
// color KHÔNG đặt tay: lấy tông trội đo từ chính file PNG (bỏ pixel tối và pixel
// xám để viền đen với khối kim loại không nuốt mất màu), rồi kéo sáng lên cho đọc
// được trên nền đen. Nhờ vậy thanh máu và con boss luôn là một thứ, kể cả sau này
// đổi ảnh. giant_4 và giant_9 trùng tông xanh là ĐÚNG — cả hai đều họ Wheeler.
//
// Cả mười đều là MỘT KHUNG tĩnh (n=1) vì bên bản gốc vẽ tay từng tấm. Chuyển động
// phải làm bằng cc action bên GalaxyWingBoss; nếu khai n>1 thì GWAssets._build tự
// dựng cc.Animation và make() cho chạy repeatForever.
//
// Bộ chiêu chọn theo DÁNG đọc từ ảnh, không phải rải cho đều: con có càng/tay thì
// mới được 'claws', con có nòng hai bên mới được 'spread' làm chiêu gốc. Con cuối
// gộp bốn chiêu ngay từ pha 1 — nó là màn 200, đích của cả game.
//
// `sig` — xem chú thích dài ở GW_BOSS_DEFS. Bốn con được nhận 'clawThrow' đều là
// con ĐỌC RA CÀNG/TAY trên ảnh: ASTEROID CRAB (chính con chủ dự án lấy làm ví
// dụ), hai con nhện, và SCYTHE WARDEN bên bảng trên.
var GW_GIANT_DEFS = [
    { name: 'ASTEROID CRAB',  role: 'giant_1',  w: 217, color: [163, 225, 121], sig: 'clawThrow',
      speed: 44, phases: [['claws'], ['claws', 'aimed'], ['claws', 'aimed', 'spread']] },
    { name: 'HORNED WRAITH',  role: 'giant_2',  w: 238, color: [225, 70, 215], sig: 'petalRain',
      speed: 40, phases: [['spread'], ['spread', 'wave'], ['spread', 'wave', 'aimed']] },
    { name: 'KING CUTTLE',    role: 'giant_3',  w: 238, color: [80, 125, 235], sig: 'homingOrbs',
      speed: 46, phases: [['wave'], ['wave', 'spiral'], ['wave', 'spiral', 'aimed']] },
    { name: 'SIEGE WHEELER',  role: 'giant_4',  w: 243, color: [60, 215, 250], sig: 'spiralBurst',
      speed: 38, phases: [['spiral'], ['spiral', 'ring'], ['spiral', 'ring', 'aimed']] },
    { name: 'IRON CHERUB',    role: 'giant_5',  w: 274, color: [235, 200, 190], sig: 'petalRain',
      speed: 42, phases: [['ring'], ['ring', 'minions'], ['ring', 'minions', 'aimed']] },
    { name: 'CRIMSON ARACHNE', role: 'giant_6', w: 331, color: [219, 65, 122], sig: 'clawThrow',
      speed: 36, phases: [['claws', 'aimed'], ['claws', 'aimed', 'laser'], ['claws', 'laser', 'ring']] },
    { name: 'TITAN OVERLORD', role: 'giant_7',  w: 340, color: [222, 55, 95], sig: 'beamCross',
      speed: 34, phases: [['laser'], ['laser', 'spread'], ['laser', 'spread', 'minions']] },
    { name: 'VOID ARACHNE',   role: 'giant_8',  w: 345, color: [122, 62, 222], sig: 'clawThrow',
      speed: 32, phases: [['claws', 'spiral'], ['claws', 'spiral', 'ring'], ['claws', 'spiral', 'ring', 'aimed']] },
    { name: 'AZURE HALBERD',  role: 'giant_9',  w: 363, color: [90, 235, 255], sig: 'beamCross',
      speed: 30, phases: [['ring', 'aimed'], ['ring', 'aimed', 'laser'], ['ring', 'laser', 'spiral', 'wave']] },
    { name: 'TWIN-HEAD DRAGON', role: 'giant_10', w: 400, color: [220, 144, 110], sig: 'spiralBurst',
      speed: 26, phases: [['spread', 'minions'], ['spread', 'minions', 'laser', 'aimed'],
                          ['spread', 'ring', 'laser', 'aimed', 'spiral']] }
];

/**
 * Máu boss thường của một màn.
 *
 * ĐƯỜNG CONG DỐC THOẢI DẦN, cùng lý do với gwStageHpMul: sát thương người chơi có
 * TRẦN (SSS + hai drone cấp 3 + nâng cấp vĩnh viễn kịch khung, quãng 600 dmg/giây
 * kể cả ULT), nên nếu máu boss đi thẳng thì tới màn 200 một trận boss dài mấy phút
 * đứng bắn — không khó hơn, chỉ chán hơn.
 *
 * Mốc: màn 5 (boss ĐẦU TIÊN người chơi gặp) 1105 máu ~ nửa phút với súng bậc XX;
 * màn 40 là 6180, màn 100 là 11880, màn 200 là 17880 ~ 30 giây với súng kịch khung.
 * Tức là thời lượng một trận boss gần như KHÔNG ĐỔI suốt cả game, phần khó tăng
 * nằm ở mật độ đạn (bộ chiêu pha 3) chứ không nằm ở việc bắn lâu hơn.
 */
function gwBossHp(stage) {
    stage = Math.max(1, Math.round(stage));
    if (stage <= 40)  return 380 + stage * 145;             // màn 40  -> 6180
    if (stage <= 100) return 6180 + (stage - 40) * 95;      // màn 100 -> 11880
    return 11880 + (stage - 100) * 60;                      // màn 200 -> 17880
}

// Boss khổng lồ dày hơn boss thường cùng màn bấy nhiêu lần. 2.1 chứ không phải 3:
// nó đã to gấp đôi (dễ trúng đạn hơn hẳn, vì hộp va chạm suy từ sprite) và bộ chiêu
// pha 1 của nó đã bằng pha 2 của boss thường. Dày quá thì trận đánh hoá ra bào máu.
var GW_GIANT_HP_MUL = 2.1;

// Màn nào có boss thường: cứ 5 màn một lần. Với 7 wave mỗi màn thì người chơi gặp
// boss quãng mỗi 35 wave — thưa hơn bản cũ (mỗi màn một boss) rất nhiều, và đó là
// CHỦ Ý: boss mỗi màn thì boss thành thủ tục, hết là điểm nhấn.
function gwIsBossStage(stage) {
    return stage % 5 === 0;
}

// Màn nào có boss KHỔNG LỒ: cứ 20 màn một lần -> đúng 10 màn mốc cho 10 con art,
// mỗi con gánh một màn, không con nào phải dùng lại. Màn khổng lồ cũng là màn boss
// (20 chia hết cho 5) nên gwStageScript phải hỏi gwIsGiantStage TRƯỚC.
function gwIsGiantStage(stage) {
    return stage % 20 === 0 && stage / 20 <= GW_GIANT_DEFS.length;
}

/**
 * Def boss của một màn — bản SAO đã gắn máu, không phải phần tử trong bảng.
 *
 * Trả bản sao vì GWBoss có lúc muốn chỉnh def theo trận (mốc pha, tên hiển thị);
 * trả thẳng phần tử bảng thì một trận sửa vào là mọi màn sau dùng chung nguyên mẫu
 * đó đều dính — loại lỗi chỉ lộ ra sau mấy màn nên rất khó lần.
 */
function gwBossOf(stage) {
    stage = Math.max(1, Math.round(stage));
    if (gwIsGiantStage(stage)) return gwGiantOf(stage);
    var a = GW_BOSS_DEFS[GW_BOSS_SEQ[gwBossSlot(stage)]];
    return {
        name: a.name, role: a.role, w: a.w, color: a.color,
        speed: a.speed, phases: a.phases, sig: a.sig, giant: false,
        hp: Math.round(gwBossHp(stage))
    };
}

// Def boss khổng lồ của một màn mốc. Đi theo THỨ TỰ TO DẦN của bảng, nên màn 20 gặp
// con nhỏ nhất còn màn 200 gặp con to nhất — cỡ con boss tự nó là thước đo tiến độ.
function gwGiantOf(stage) {
    var i = Math.max(0, Math.min(GW_GIANT_DEFS.length - 1,
                                 Math.round(stage / 20) - 1));
    var a = GW_GIANT_DEFS[i];
    return {
        name: a.name, role: a.role, w: a.w, color: a.color,
        speed: a.speed, phases: a.phases, sig: a.sig, giant: true,
        hp: Math.round(gwBossHp(stage) * GW_GIANT_HP_MUL)
    };
}

// Mốc máu để lên pha. 0.66 và 0.33 — chia ba đều nhau.
var GW_BOSS_PHASE_MARKS = [0.66, 0.33];

// ── NHỊP SỐNG CỦA BOSS KHỔNG LỒ ─────────────────────────────────────
//
// Chủ dự án: "boss ko thấy vẫy cánh trông khá cứng". Đã lục lại cả bộ đồ hoạ
// gốc (#364: soi 43 bundle Galaxiga, đọc cả TextAsset lẫn AnimationClip, tìm
// ra 17 bộ xương Spine nhưng KHÔNG con nào là mười con boss mode này; alpha
// của chúng cũng là một khối liền nên không tách được bộ phận rời): mười con
// này bên Galaxiga vẽ tay MỘT TẤM một con, không có chuỗi frame nào để bê về
// (tám boss thường và toàn bộ lính thì có, và đang chạy). Nên cánh phải làm
// bằng phép biến hình trên chính tấm ảnh gốc.
//
// Mẹo là ép bề NGANG chứ không phóng đều. Nhìn từ trên xuống, con vật quạt
// cánh xuống thì sải cánh ngắn lại rồi dài ra — tức là bề ngang co giãn còn
// bề dọc gần như đứng yên. Phóng đều cả hai chiều (cái đang có) chỉ ra "tấm
// ảnh đang phình", nghĩa hoàn toàn khác. Bóp dọc NGƯỢC PHA một nửa biên độ
// là để khối thịt không bị đọc ra như cao su: sải ra thì thân dẹt xuống.
//
// Bốn nhịp cố tình LỆCH SỐ NGUYÊN LẦN nhau (0,95s / 1,7s / 2,7s / 3,1s). Nếu
// chúng là bội của nhau thì cứ vài giây cả bốn lại trùng đỉnh một lần, và mắt
// bắt ngay ra vòng lặp — thứ làm hỏng cảm giác "đang sống" nhanh hơn cả đứng
// im.
//
// Biên độ đã NHÂN LÊN so với bản trước (span 4,5→8,5%, nghiêng 2,6→6,5 độ,
// dập dềnh 5→13) vì bản cũ nhỏ tới mức phải dán mắt vào mới thấy. Thêm hai
// thứ nữa: bobHarm cho đường dập dềnh một hài bậc hai để nó thôi là hình sin
// trơn (sin trơn đọc ra "tấm ảnh đang được nhấc lên đặt xuống", có hài bậc
// hai thì ra "con vật đang gồng"), và sway cho con boss LẮC ngang quanh chỗ
// nó đang đi chứ không chỉ trượt ngang đều đều.
//
// flapPhase: mỗi pha máu mất đi thì cánh quạt nhanh thêm chừng này. Vừa là
// thứ trang trí vừa là tin báo: boss sắp đổi bài, người chơi thấy trước khi
// ăn loạt đạn mới.
//
// Nhóm glow* điều khiển lớp ĐÈN (gw_giant_<n>_glow.png — mắt / lòng động cơ /
// lõi năng lượng, tách ra từ CHÍNH tấm ảnh gốc bằng tools/make_giant_glow.py,
// không thêm một nét vẽ tay nào). Lớp này chạy bằng cc.Action chứ không bằng
// số học từng khung như phần thân: nó chỉ đổi MỘT thuộc tính (opacity) và
// không phải khớp pha với nhịp nào, nên fadeTo lồng repeatForever vừa gọn vừa
// để engine tự lo. glowUp ngắn hơn glowDown để ra nhịp "đập": bùng lên nhanh,
// lịm đi chậm — nhịp của thứ đang sống, chứ nhấp nháy đều hai chiều là nhịp
// của đèn báo máy móc.
var GW_GIANT_IDLE = {
    flapHz:     1.05,   // vòng quạt cánh mỗi giây
    flapPhase:  0.22,   // + bao nhiêu phần nhịp cho mỗi pha máu
    spanAmp:    0.085,  // sải cánh co giãn ±8,5% bề ngang
    thickAmp:   0.042,  // thân dẹt/dày ngược pha, nửa biên độ
    bankAmp:    6.5,    // độ nghiêng thân, đơn vị độ
    bankPeriod: 2.7,
    bobAmp:     13,     // dập dềnh lên xuống, đơn vị màn 500
    bobPeriod:  1.7,
    bobHarm:    0.35,   // sức nặng của hài bậc hai trong nhịp dập dềnh
    swayAmp:    7,      // lắc ngang quanh chỗ đang đi, đơn vị màn 500
    swayPeriod: 3.1,

    glowMin:    70,     // độ mờ lúc đèn dịu nhất (0..255)
    glowMax:    255,
    glowUp:     0.42,   // giây để đèn bùng lên
    glowDown:   0.78,   // ...và lâu hơn chừng này để lịm xuống
    glowPhase:  0.28    // mỗi pha máu nhịp đèn nhanh thêm chừng này
};

// ── ĐỘ NGHIÊNG CỦA ĐỊCH ĐỨNG ĐỘI HÌNH ───────────────────────────────
//
// Cùng một lời phàn nàn "trông khá cứng", nhưng phần lưới địch KHÔNG phải do
// thiếu hoạt ảnh: từng con vẫn đang chạy chuỗi 5-10 frame vẫy cánh. Cái sai
// là cả lưới trôi ngang mà thân thì đứng thẳng băng, y như sticker dán lên
// kính rồi kéo qua kéo lại. Máy bay có ngoặt thì phải nghiêng.
//
// K = số độ nghiêng trên mỗi đơn vị vận tốc ngang (đơn vị màn 500 / giây).
// Đội hình trôi nhanh nhất quãng 40 đơn vị/giây nên K 0,34 cho ra ~13 độ,
// vừa chạm trần. Trần 15 độ là có chủ ý: nghiêng quá thì hộp va chạm (hình
// chữ nhật, không quay theo) lệch hẳn so với hình người chơi nhìn thấy.
var GW_FORM_BANK_K   = 0.34;
var GW_FORM_BANK_MAX = 15;
// Hệ số bám: góc mới trượt tới chứ không gán thẳng. gwFormOffset là hàm của
// số khung nên lúc đội hình đổi kiểu trôi, vận tốc nhảy bậc — gán thẳng là
// cả lưới giật một cái cùng lúc.
var GW_FORM_BANK_LERP = 6;

// ── Vật phẩm rơi ────────────────────────────────────────────────────
// weight = trọng số bốc thăm. coin nặng nhất vì nó là phần thưởng nền, còn tier
// là thứ hiếm và chỉ đầu đàn mới rơi (xem gwRollDrop).
var GW_DROP_TABLE = [
    { type: 'coin',   weight: 46 },
    { type: 'heal',   weight: 16 },
    { type: 'shield', weight: 12 },
    { type: 'drone',  weight: 14 },
    { type: 'tier',   weight: 8 },
    // ĐỔI LOẠI ĐẠN (#306). Trọng số 20 nghe thì to, nhưng đây KHÔNG phải vật
    // phẩm lên sức mạnh: ba loại đạn cân bằng nhau về sát thương/giây, ăn viên
    // đá chỉ đổi CÁCH bắn chứ không đổi mức mạnh. Vì thế nó phải rơi đủ dày để
    // là một cơ chế người chơi thấy được — đo ra quãng 1,5 viên mỗi màn. Thử
    // trọng số 4 trước rồi bỏ: ra 0,3 viên/màn, tức bốn màn mới gặp một lần,
    // người chơi sẽ không bao giờ nhận ra là game có hệ thống đổi đạn.
    //
    // Đổi lại 'tier' bị rút 12 -> 8 (bậc súng giờ đã có trần trong ván ở #303
    // nên viên thứ n hay quy ra điểm) và phần 'coin' loãng đi 43% -> 37% tổng
    // rổ. Chỗ vàng hụt đã bù bằng GW_COIN_PICKUP bên Profile, đo lại bằng
    // scratchpad/gw_gold2.js chứ không ước lượng.
    { type: 'wpn',    weight: 20 },
    // BOM (đợt #180). Trọng số 7 trên tổng ~107 -> quãng 6.5% số lần rơi đồ.
    // Cộng với gwDropChance thì một lưới 40 con (đa số grunt, 14% rơi đồ) cho ra
    // trung bình chưa tới nửa quả bom mỗi đợt. Cố ý thấp: bom xoá SẠCH màn, có
    // sẵn ba bốn quả trong túi thì mọi đợt khó đều giải bằng một ngón tay, và
    // toàn bộ phần A (đội hình, quỹ đạo) coi như vẽ cho vui. Nguồn chính của bom
    // là GW_BOMB_PER_STAGE — một quả tặng mỗi màn, biết trước, tính toán được;
    // rơi thêm chỉ là tiền thưởng.
    { type: 'bomb',   weight: 7 }
];

// ── BOM XOÁ MÀN ─────────────────────────────────────────────────────
//
// Yêu cầu chủ dự án: "Thêm item cạnh util như bom clear hết địch trong scene".
// Nút bom nằm ngay dưới nút ULT ở mép trái (xem _initBomb bên GameLayer).
//
// Con số tự quyết, lý do:
//
//   PER_STAGE 1  Mỗi màn tặng đúng một quả và ĐẶT LẠI (không cộng dồn) ở đầu
//                màn. "Đặt lại" là điểm mấu chốt: cộng dồn thì người cày kỹ vào
//                màn 40 với hai chục quả bom, còn người mới vào tay không —
//                cùng một màn mà hai độ khó khác hẳn nhau, không cân được.
//                Một quả cũng vừa đủ để bom là "phao cứu một pha", không phải
//                "cách chơi".
//   MAX 3        Trần túi. Đủ chỗ cho một quả tặng + hai quả nhặt được, mà vẫn
//                không đủ để ôm bom qua cả trận boss.
//   BOSS_DMG 0.08  Bom KHÔNG giết boss, chỉ gặm 8% máu tối đa. Nếu để 0 thì
//                bấm bom giữa trận boss như bấm vào chỗ trống (boss thường không
//                có lính con), người chơi tưởng nút hỏng. Nếu để cao thì trận
//                boss thành đua xem ai nhiều bom hơn.
var GW_BOMB_PER_STAGE = 1;
var GW_BOMB_MAX       = 3;
var GW_BOMB_BOSS_DMG  = 0.08;

var GW_DROP_SPEED     = 68;   // px/giây rơi xuống
var GW_SHIELD_FRAMES  = 460;  // ~7.6 giây khiên
var GW_HEAL_AMOUNT    = 28;

/**
 * Màu VÒNG SÁNG bọc quanh từng loại vật phẩm rơi (xem _makeDropHalo).
 *
 * Cái vòng có hai việc, không phải một. Việc thứ nhất là tách "ăn được" khỏi
 * "né đi" — việc này màu nào cũng làm được, chỉ cần có vòng. Việc thứ hai là
 * cho biết SẮP ăn được cái gì trước khi kịp nhìn ra hình món đồ, và việc này
 * thì màu phải nói đúng nghĩa: xanh lá = máu, đỏ cam = bom, vàng = xu.
 *
 * Màu lấy theo đúng tông của chính món đồ bên trong chứ không phải bảng màu
 * cầu vồng cho vui: vòng lệch tông với món đồ thì hai thứ trông như hai vật
 * chồng lên nhau, hết ra "món đồ đang phát sáng".
 *
 * Trộn cộng làm mọi màu sáng lên và nhạt đi, nên ở đây phải lấy màu ĐẬM và
 * BÃO HOÀ; chọn màu pastel là ra vòng trắng bợt, sáu loại nhìn như một.
 */
var GW_DROP_HALO = {
    coin:   cc.color(255, 196,  40),   // vàng kim
    tier:   cc.color(255,  90, 210),   // hồng sen — nâng súng, món quý nhất
    drone:  cc.color(150, 120, 255),   // tím drone
    shield: cc.color( 70, 190, 255),   // xanh băng
    heal:   cc.color( 70, 255, 120),   // xanh lá y tế
    bomb:   cc.color(255, 110,  40),   // đỏ cam thuốc nổ
    // Ba viên đá đổi LOẠI đạn (#306). Vòng lấy đúng màu đạn của loại đó
    // (GW_WEAPONS[i].rgb) chứ không đặt tay một màu khác: cái vòng ở đây kiêm
    // luôn việc báo trước "nhặt cái này thì làn đạn sẽ thành màu này", nên nó
    // phải là CÙNG một màu, không phải một màu gần giống.
    wpn0:   cc.color(255,  96,  86),   // BLAZE
    wpn1:   cc.color(120, 240,  90),   // VENOM
    wpn2:   cc.color(110, 200, 255)    // FROST
};

/**
 * Bốc một vật phẩm. Địch thường không bao giờ rơi 'tier' — nếu để rơi tự do thì
 * người chơi lên SSS ngay màn 2 và bảy màn còn lại mất hết sức ép.
 */
function gwRollDrop(enemyType) {
    var pool  = [];
    var total = 0, i;
    for (i = 0; i < GW_DROP_TABLE.length; i++) {
        var d = GW_DROP_TABLE[i];
        if (d.type === 'tier' && enemyType !== 'flag') continue;
        pool.push(d);
        total += d.weight;
    }
    var r = Math.random() * total;
    for (i = 0; i < pool.length; i++) {
        r -= pool[i].weight;
        if (r <= 0) return pool[i].type;
    }
    return 'coin';
}

// Xác suất một con địch rơi đồ khi chết.
// elite dai và bắn rát hơn guard nên trả công cao hơn, nhưng vẫn dưới flag —
// flag phải là con đáng săn nhất màn.
//
// Bộ số CŨ là 0.85 / 0.45 / 0.24 / 0.14, và nó hỏng. Anh 2026-08-31: "rơi ít
// item hơn, hiện đang rơi quá nhiều, không cần nâng cấp bên ngoài mà chơi một
// lúc là mạnh như nâng cấp full". Đếm ra thì đúng: một màn cỡ 90 con địch với
// bộ số cũ rơi ra quãng 16 món, tức là cứ chưa đầy sáu giây lại có một món bay
// xuống. Mặt màn lúc nào cũng có đồ nên việc "đi nhặt" hết là một quyết định,
// còn tàu thì kịch trần mọi chỉ số trước khi hết màn 2.
//
// Chia đôi cả bảng. Vẫn giữ nguyên THỨ BẬC (flag > elite > guard > grunt) vì
// đó mới là thứ dạy người chơi nhắm con nào trước; chỉ hạ mật độ xuống mức mà
// một món rơi ra là một sự kiện.
function gwDropChance(enemyType) {
    if (enemyType === 'flag')  return 0.42;
    if (enemyType === 'elite') return 0.20;
    if (enemyType === 'guard') return 0.11;
    // raider (#363) nằm giữa grunt và guard đúng như máu của nó. Không cho bằng
    // guard: raider đông hơn (thay được cả hàng elite thưa bằng hàng đặc), cho
    // bằng guard là mật độ đồ rơi của cả màn nhích lên — thứ vừa phải chia đôi
    // ở ngay trên.
    if (enemyType === 'raider') return 0.085;
    return 0.065;
}

/**
 * TRẦN NÂNG TRONG VÁN — phần còn lại của cùng một lời phàn nàn.
 *
 * Hạ tỉ lệ rơi thôi thì chưa đủ. Bậc súng chỉ có 5 nấc (GW_TIERS) và drone chỉ
 * có 2 chiếc, nên dù rơi thưa tới đâu thì đi hết vài màn vẫn đủ số món để kịch
 * trần — nghĩa là bảng nâng cấp mua bằng vàng (CANNON, DRONE) vĩnh viễn không
 * có lý do tồn tại, ai cũng về cùng một chỗ sau mười phút.
 *
 * Nên vật phẩm nhặt trong ván chỉ được kéo tàu lên CAO HƠN nền nhà mà người
 * chơi đã mua bấy nhiêu nấc, không hơn:
 *
 *     trần trong ván = GWProfile.startTier() + GW_TIER_RUN_GAIN
 *
 * Người chưa mua CANNON đi từ X lên tới XXX bằng đồ rơi — vẫn thấy mình mạnh
 * dần trong ván, vẫn có lý do đi nhặt. Nhưng SS và SSS thì phải mua. Đúng cái
 * ranh giới anh đòi: chơi lâu KHÁC với nâng cấp full.
 *
 * Chạm trần thì món đồ không rơi vào hư không — _takeDrop quy ra điểm và ghi
 * "MAX", lối đã dùng sẵn cho bom.
 */
var GW_TIER_RUN_GAIN  = 2;
var GW_DRONE_RUN_GAIN = 1;

// ── Chủ đề màu theo màn ─────────────────────────────────────────────
// Đổi bảng màu địch + nền mỗi vài màn để tám màn không nhìn như một màn lặp lại.
var GW_THEMES = [
    null,
    { enemy: [120, 220, 255], accent: [60, 150, 220], nebula: [30,  40, 90]  },
    { enemy: [120, 220, 255], accent: [60, 150, 220], nebula: [30,  40, 90]  },
    { enemy: [160, 240, 120], accent: [90, 190, 70],  nebula: [25,  60, 45]  },
    { enemy: [255, 190, 90],  accent: [220, 130, 40], nebula: [70,  40, 20]  },
    { enemy: [255, 130, 160], accent: [210, 60, 110], nebula: [70,  20, 50]  },
    { enemy: [190, 150, 255], accent: [140, 90, 220], nebula: [45,  25, 80]  },
    { enemy: [140, 255, 220], accent: [60, 200, 170], nebula: [20,  60, 60]  },
    { enemy: [255, 100, 100], accent: [200, 50, 50],  nebula: [80,  15, 25]  }
];

// ── Người chơi ──────────────────────────────────────────────────────
var GW_PLAYER_MAX_HP   = 100;
var GW_PLAYER_LIVES    = 3;
var GW_PLAYER_SPEED    = 300;  // px/giây khi lái bằng phím
// 12 là bán kính đã cân từ trước; nhân hệ số #365 cho khớp thân tàu vừa to thêm
// 10%. Giữ nguyên phép nhân trên màn hình thay vì ghi 13.2 để sau này ai đọc còn
// biết con số gốc là 12 và vì sao nó lệch.
var GW_PLAYER_R        = 12 * GW_SHIP_UPSCALE;
var GW_INVULN_FRAMES   = 110;  // bất tử sau khi hồi sinh
var GW_PLAYER_Y        = 62;   // độ cao cố định của thân chính so với đáy

// ── Chiêu phi công (nút ULT) ────────────────────────────────────────
// Clone AazyarPilotSheet/LadyTylaPilotSheet của bản gốc Galaxiga: một chiêu BẤM
// TAY, bắn tăng cường trong `duration` giây rồi nghỉ `cooldown` giây.
//
// Vì sao game này cần nó: mọi thứ người chơi làm được tới giờ đều là bị động —
// lái và né, còn hoả lực thì do bậc súng quyết định, mua ở màn trang bị. Không có
// một nút nào để "lúc này tao muốn mạnh hơn". Đúng những khúc ngộp nhất (boss đổi
// pha, ba con bổ nhào cùng lúc) người chơi chỉ biết chịu trận. ULT cho họ một lá
// bài, và vì nó có hồi chiêu nên phải chọn lúc đánh ra — đó mới là quyết định.
//
// Số liệu đặt để chiêu ĐÁNG chờ mà không gánh cả ván: 4 giây bắn ~15 loạt 7 viên
// sát thương 5, đủ tiễn một pha boss, nhưng 22 giây hồi nghĩa là một trận boss chỉ
// dùng được hai lần.
var GW_ULT = {
    name:     'OVERDRIVE',
    duration: 4.0,   // giây chiêu chạy
    cooldown: 22.0,  // giây hồi, đếm từ lúc chiêu TẮT (không phải lúc bấm)
    fireRate: 4,     // frame giữa hai loạt trong lúc chiêu chạy
    shots:    7,     // viên mỗi loạt
    spread:   9,     // độ giữa hai viên
    dmg:      5
};

// Hình chiêu ULT = khung sáng gốc (05/11 anh: "làm giống bản ban đầu"): 3 lớp dải ôm 4 mép (dày t điểm, alpha a lúc
// nhịp đập đỉnh), màu col; chớp màu flashCol alpha flashA tắt dần trong flashT giây lúc bấm. Số y hệt DrawNode cũ.
var GW_ULT_FX = {
    col: [110, 225, 255],
    layers: [{ t: 34, a: 46 }, { t: 18, a: 92 }, { t: 6, a: 210 }],
    flashCol: [180, 245, 255], flashA: 120, flashT: 0.16
};

// ── Đạn ─────────────────────────────────────────────────────────────
// TỐC ĐỘ giữ nguyên qua #515: phóng to là chuyện KÍCH THƯỚC, đụng vào tốc độ là
// đổi luôn nhịp game và mọi con số cân bằng khác (khoảng cách né, thời gian
// đạn sống trên màn) đều lệch theo.
var GW_PBULLET_SPEED = 560;
var GW_EBULLET_SPEED = 210;
// Bán kính va chạm phải đi cùng ảnh, nếu không đạn to gấp rưỡi mà vùng ăn đạn
// đứng yên: nhìn thấy viên đạn xuyên qua mép cánh mà không nổ (#515, cùng lý do
// đã ghi ở vòng lặp bán kính địch). Làm tròn nửa đơn vị vì hai số này rất nhỏ,
// round() thường ăn gian gần hết phần nới.
var GW_PBULLET_R     = Math.round(3 * GW_OBJ_UPSCALE * 2) / 2;   // 3 -> 3.5
var GW_EBULLET_R     = Math.round(5 * GW_OBJ_UPSCALE * 2) / 2;   // 5 -> 6.0

// ── Nhịp độ lao xuống ───────────────────────────────────────────────
// Số frame trung bình giữa hai lượt có địch rời đội hình, giảm dần theo màn.
function gwDiveInterval(stage) {
    // 165 chứ không 130 ở gốc đường cong: bổ nhào là nguồn nguy hiểm THỨ HAI cạnh
    // đạn, mà mấy màn đầu người chơi còn đang học đọc đường bay. Từ quãng màn 13
    // trở đi hai công thức gặp nhau ở sàn 38 nên không ảnh hưởng khúc sau.
    return Math.max(38, 165 - stage * 10);
}
// Bao nhiêu con rời đội hình cùng lúc. Lùi hai mốc xuống (2 con từ màn 6 thay vì
// màn 4, 3 con từ màn 9 thay vì màn 7) cho khớp nhịp thoải hơn của gwStageAggro.
function gwDiveGroupSize(stage) {
    if (stage >= 9) return 3;
    if (stage >= 6) return 2;
    return 1;
}

// ── Sức ép dồn dần khi đợt kéo dài ──────────────────────────────────
// Lấy từ LevelDifficultUpSheet của bản gốc Galaxiga: mỗi đợt có hai mốc thời
// gian, quá mốc thì địch bắn nhanh hơn, bay gấp hơn, hành động dày hơn và đông
// con rời đội hình hơn.
//
// Cái này chữa một lỗi thiết kế mà chỉ lộ ra khi chơi lâu: người chơi đã lên bậc
// súng có thể ĐỨNG YÊN MỘT GÓC dưới đáy bắn lai rai, chờ từng con bổ nhào rồi né.
// Không thua, nhưng cũng chẳng có gì xảy ra — đợt kéo dài vô hạn và game biến
// thành việc vặt. Sức ép dồn dần đặt ra hạn chót mềm: dây dưa thì tự nó khó lên,
// nên cách chơi nhanh gọn mới là cách chơi dễ.
//
// KHÔNG áp cho màn 1-2 (xem gwWavePressure): người mới còn đang học nhịp, siết
// thời gian lúc đó là phá đúng cái "màn 1 phải dễ" mà cả phần còn lại đang giữ.
//
//   bullet    — nhân vào TỐC ĐỘ đạn địch
//   move      — nhân vào tốc độ bổ nhào (chia vào thời lượng đường bay)
//   action    — nhân vào KHOẢNG CÁCH giữa hai hành động, nên <1 là dày hơn
//   extraDive — cộng thêm bao nhiêu con mỗi lượt bổ nhào
// tier nằm sẵn trong bảng chứ không gán lúc chạy: gwWavePressure trả về CHÍNH các
// đối tượng này (mỗi khung hình một lần, cấp phát mới là rác vô ích), nên viết vào
// chúng là sửa vĩnh viễn bảng gốc.
var GW_WAVE_PRESSURE = [
    { time: 15, bullet: 1.15, move: 1.10, action: 0.78, extraDive: 1, tier: 1 },
    { time: 28, bullet: 1.32, move: 1.20, action: 0.58, extraDive: 2, tier: 2 }
];

var GW_PRESSURE_NONE = { bullet: 1, move: 1, action: 1, extraDive: 0, tier: 0 };

/** elapsed = số giây đã trôi trong ĐỢT hiện tại (reset mỗi đợt, không phải mỗi màn). */
function gwWavePressure(elapsed, stage) {
    // Nới từ "màn 1-2" lên "màn 1-4": bốn màn đầu giờ là quãng học nghề (xem
    // GW_EARLY_AGGRO), siết đồng hồ ở đó là dựng lại đúng bức tường đạn vừa gỡ.
    if (stage <= 4) return GW_PRESSURE_NONE;
    for (var i = GW_WAVE_PRESSURE.length - 1; i >= 0; i--) {
        if (elapsed >= GW_WAVE_PRESSURE[i].time) return GW_WAVE_PRESSURE[i];
    }
    return GW_PRESSURE_NONE;
}

// ── localStorage ────────────────────────────────────────────────────
var GW_CAREER_KEY = 'gw_career';

// ════════════════════════════════════════════════════════════════════
// TOÁN ĐƯỜNG BAY
// ════════════════════════════════════════════════════════════════════

/** Bezier bậc ba. Bốn điểm {x,y}, t trong [0,1]. */
function gwBezier(p0, p1, p2, p3, t) {
    var mt = 1 - t;
    var a  = mt * mt * mt;
    var b  = 3 * mt * mt * t;
    var c  = 3 * mt * t * t;
    var d  = t * t * t;
    return {
        x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
        y: a * p0.y + b * p1.y + c * p2.y + d * p3.y
    };
}

/**
 * Hướng tiếp tuyến của Bezier tại t, trả về góc radian.
 * Dùng để xoay thân máy bay theo đúng chiều đang bay — thiếu cái này thì con địch
 * lao xuống trông như bị kéo lê ngang chứ không phải đang bổ nhào.
 *
 * t sát 0 hoặc sát 1 thì đạo hàm có thể suy biến về 0 (khi hai điểm điều khiển
 * trùng đầu mút), nên kẹp t vào trong trước khi tính.
 */
function gwBezierAngle(p0, p1, p2, p3, t) {
    var tc = Math.max(0.001, Math.min(0.999, t));
    var mt = 1 - tc;
    var dx = 3 * mt * mt * (p1.x - p0.x) + 6 * mt * tc * (p2.x - p1.x) + 3 * tc * tc * (p3.x - p2.x);
    var dy = 3 * mt * mt * (p1.y - p0.y) + 6 * mt * tc * (p2.y - p1.y) + 3 * tc * tc * (p3.y - p2.y);
    if (dx === 0 && dy === 0) return -Math.PI / 2;
    return Math.atan2(dy, dx);
}

/**
 * Khoảng cách cột thực tế: lấy GW_COL_GAP nếu màn đủ rộng, còn hẹp thì co lại
 * cho vừa. Lưới 10 cột × 52px là 468px, cộng dao động ngang ±26 và nửa thân
 * địch nữa thì tràn khỏi khung dọc 500px — hàng ngoài cùng bay ra ngoài mép.
 * Tính theo W thay vì hằng số cứng để đổi chiều màn hình không phải chỉnh tay.
 */
function gwColGap(cols, W) {
    if (cols < 2) return GW_COL_GAP;
    var usable = W - GW_SWAY_AMP * 2 - GW_COL_PAD * 2;
    var gap = usable / (cols - 1);
    return gap < GW_COL_GAP ? gap : GW_COL_GAP;
}

/**
 * Toạ độ ô trong lưới đội hình, TRƯỚC khi cộng dao động ngang.
 * row 0 là hàng trên cùng. col 0 là cột trái ngoài cùng.
 */
function gwSlotPos(row, col, cols, W, H) {
    var gap = gwColGap(cols, W);
    var span = (cols - 1) * gap;
    return {
        x: W / 2 - span / 2 + col * gap,
        y: H - GW_FORM_TOP - row * GW_ROW_GAP
    };
}

/** Độ lệch ngang của cả lưới tại frame thứ tick ("Dập Dềnh"). */
function gwSwayOffset(tick) {
    return Math.sin((tick / GW_SWAY_PERIOD) * Math.PI * 2) * GW_SWAY_AMP;
}

// ── Cách cả lưới ĐỘNG khi đã vào chỗ ────────────────────────────────
//
// Trước đây mọi đội hình chỉ làm đúng MỘT việc: cả khối đưa qua đưa lại theo
// gwSwayOffset. Hình dạng lưới thì có bảy kiểu, nhưng động thì chỉ một, nên sau
// vài màn mắt người chơi coi như đứng yên — ngắm đâu trúng đó, không còn phải
// dẫn đạn.
//
// Năm kiểu dưới đây đều là hàm thuần của (tick, ô của con địch) nên KHÔNG cần
// lưu trạng thái gì thêm, không sợ lệch pha khi có con chết giữa chừng, và một
// con vừa bổ nhào về vẫn khớp ngay vào nhịp chung.
//
//   sway    cả khối trôi ngang — nhịp cũ, giữ cho màn đầu dễ đọc
//   snake   "uốn lượn": lệch pha theo HÀNG, lưới bò như con rắn
//   twist   "vặn xoắn": lệch pha theo CỘT, hai đầu lưới xoay ngược nhau
//   orbit   cả khối vẽ vòng tròn nhỏ, ngang lẫn dọc
//   pulse   lưới phình ra thu vào quanh tâm, như đang thở
var GW_FORM_MOTIONS = ['sway', 'snake', 'twist', 'orbit', 'pulse'];

/**
 * Kiểu động của đội hình ở (màn, đợt).
 *
 * Màn 1-2 luôn 'sway': người mới cần một mục tiêu đứng yên để học bắn trước đã.
 * Từ màn 3 mới xoay vòng qua các kiểu, chốt theo công thức nên chơi lại màn nào
 * cũng ra đúng kiểu đó — học được, chứ không phải bốc thăm.
 */
function gwFormMotion(stage, wave) {
    if (stage <= 2) return 'sway';
    return GW_FORM_MOTIONS[(stage + wave * 2) % GW_FORM_MOTIONS.length];
}

/**
 * Độ lệch {dx, dy} của MỘT con địch đang đứng đội hình.
 *
 * `slot` là ô của nó (cần .row, .col); `cols` để quy cột về khoảng -1..1 nên
 * biên độ không phụ thuộc màn rộng bao nhiêu cột.
 *
 * Biên độ dọc cố tình nhỏ hơn biên độ ngang nhiều: lưới trôi xuống sâu là chạm
 * vùng người chơi né đạn, mà chỗ đó phải để dành cho pha bổ nhào.
 */
function gwFormOffset(motion, tick, slot, cols) {
    var t = (tick / GW_SWAY_PERIOD) * Math.PI * 2;
    var row = slot.row || 0;
    // Cột quy về -1 (trái ngoài cùng) .. +1 (phải ngoài cùng).
    var c = cols > 1 ? ((slot.col || 0) / (cols - 1)) * 2 - 1 : 0;
    // Kiểu 'split' đẩy cột ngoài cùng ra quá mép lưới nên c vọt khỏi [-1,1]; kẹp
    // lại để biên độ ngang không bao giờ vượt GW_SWAY_AMP, nếu không hai con
    // ngoài cùng rơi ra ngoài mép màn đúng lúc lưới đang nở.
    if (c < -1) c = -1; else if (c > 1) c = 1;

    // BA TRẦN mà mọi nhánh dưới đây phải tôn trọng (#367):
    //   1. |dx| ≤ GW_SWAY_AMP            -> lưới không tràn mép màn.
    //   2. dx KHÔNG được bóp khoảng cách hai cột kề xuống dưới 50 (thân guard).
    //   3. dy giữa hai ô kề ≤ GW_MOTION_DY_MAX -> không ăn vào khoản dự phòng
    //      dọc mà GW_ROW_GAP đã chia cho kiểu xếp hình.
    if (motion === 'snake') {
        // Mỗi hàng chậm pha hơn hàng trên một chút -> sóng chạy dọc từ trên xuống.
        // Lệch pha theo HÀNG nên trong CÙNG một hàng mọi con đi y hệt nhau:
        // khoảng cách cột không đổi một li, muốn lệch pha bao nhiêu cũng được.
        // Biên hạ 1.25 -> 1.00 để lo trần 1.
        return { dx: Math.sin(t * 1.35 - row * 0.85) * GW_SWAY_AMP, dy: 0 };
    }
    if (motion === 'twist') {
        // Lệch pha theo CỘT: khi cột trái đang lệch phải thì cột phải lệch trái,
        // cả lưới trông như bị vặn quanh trục dọc.
        //
        // Đây là kiểu DUY NHẤT bóp được khoảng cách cột, nên độ lệch pha phải có
        // trần. Hai cột kề nhau lệch pha GW_TWIST_SPREAD·Δc, lúc xấu nhất chúng
        // xích lại 2·A·sin(spread·Δc/2). Với 7 cột (Δc = 1/3), A = 26 và spread
        // 0.75 thì ra 6.5px: khoảng cách còn 58 - 6.5 = 51.5 > 50. Số cũ 1.5 cho
        // 12.9px, tức khe chỉ còn 45 — hụt 5px so với thân guard.
        return {
            dx: Math.sin(t * 1.15 + c * GW_TWIST_SPREAD) * GW_SWAY_AMP,
            dy: Math.sin(t * 1.15 + c * GW_TWIST_SPREAD + Math.PI / 2) * GW_TWIST_DY
        };
    }
    if (motion === 'orbit') {
        // Cả khối đi chung một vòng tròn: mọi con lệch y hệt nhau nên không đụng
        // trần nào. Giữ nguyên số cũ.
        return {
            dx: Math.cos(t * 1.1) * (GW_SWAY_AMP * 0.95),
            dy: Math.sin(t * 1.1) * 13
        };
    }
    if (motion === 'pulse') {
        // Nở ra thu vào quanh tâm lưới: con ngoài rìa đi xa nhất, con giữa gần
        // như đứng yên. dx tỉ lệ THẲNG với c và k ≥ 0 nên nó chỉ NỚI khoảng cách
        // cột ra, không bao giờ bóp lại — trần 2 tự thoả.
        // Hệ số ngang 2.1 -> 1.5 để đỉnh nở (k tối đa 0.64) vừa đúng 26px.
        // Hệ số dọc 10 -> GW_PULSE_DY: dọc thì tỉ lệ với HÀNG nên hai hàng kề
        // nhau xa/gần nhau thêm 1.156·GW_PULSE_DY·k ≈ 1.9px, vừa lọt trần 3.
        var k = 0.32 + 0.32 * Math.sin(t * 0.95);
        return { dx: c * GW_SWAY_AMP * 1.5 * k, dy: -(row - 1.5) * GW_PULSE_DY * k };
    }
    return { dx: Math.sin(t) * GW_SWAY_AMP, dy: 0 };
}

/**
 * Dựng lưới cho một màn: trả về mảng {row, col, type}.
 * Hàng trên cùng của layout ứng với row 0. Cột được căn giữa theo cols của màn.
 */
/**
 * Bước nhảy cột của một hàng: hàng nào nguy hiểm thì thưa ra.
 *
 * Đầu đàn và elite đều cách một cột một con. Dày đặc cả hàng đầu đàn thì màn 6
 * trở đi biến thành bức tường máu, không còn chỗ luồn; riêng elite còn tệ hơn vì
 * shootChance của nó cao nhất bảng (0.072) — mười con một hàng là mười làn đạn
 * cùng lúc, không né được bằng kỹ năng.
 */
function gwRowStep(type) {
    return (type === 'flag' || type === 'elite') ? 2 : 1;
}

/**
 * Các kiểu XẾP HÌNH của một đợt địch.
 *
 * Mọi kiểu đều bẻ CÙNG một danh sách địch (cùng số con, cùng hạng, cùng số
 * hàng) chứ không thêm bớt con nào: đổi hình mà đổi luôn quân số thì độ khó
 * của cả tám màn lệch theo, phải cân lại từ đầu. Ở đây chỉ dời chỗ.
 *
 *   grid     - lưới chữ nhật, kiểu duy nhất bản cũ có
 *   chevron  - mũi nhọn chúc xuống, giữa hàng thấp nhất
 *   arc      - vòng cung ngửa, hai đầu hàng thấp xuống
 *   wave     - hàng uốn hình sin, lên xuống một chu kỳ
 *   stagger  - so le, con lẻ tụt xuống nửa hàng và lệch nửa cột
 *   split    - dồn hai cụm hai bên, chừa một làn trống giữa để luồn
 *   diamond  - hàng chẵn chúc xuống, hàng lẻ vồng lên -> nhìn ra hình thoi
 */
var GW_FORM_SHAPES = ['grid', 'chevron', 'arc', 'wave', 'stagger', 'split', 'diamond'];

// Tên hiển thị của từng kiểu xếp, cho dòng phụ băng báo đợt (GameLayer._waveSub).
// 'wave' KHÔNG gọi là "WAVE FORMATION": đứng ngay dưới chữ "WAVE 3/7" thì đọc ra
// lặp chữ, nên lấy theo dáng uốn của nó.
var GW_SHAPE_NAMES = {
    grid:    'GRID FORMATION',
    chevron: 'CHEVRON FORMATION',
    arc:     'ARC FORMATION',
    wave:    'SERPENT FORMATION',
    stagger: 'STAGGERED RANKS',
    split:   'SPLIT FORMATION',
    diamond: 'DIAMOND FORMATION'
};

/**
 * Kiểu xếp cho (màn, đợt). Chốt theo công thức chứ không bốc thăm: cùng một
 * màn chơi lại phải ra cùng một hình, không thì người chơi không học được màn
 * và mỗi lần thua lại là một ván khác hẳn.
 *
 * Màn 1 luôn là lưới: đó là màn dạy tay, người mới cần thấy ngay "địch xếp
 * thành hàng, bắn lên là trúng" trước khi game bắt đầu bẻ hình.
 */
function gwWaveShape(stage, wave) {
    if (stage <= 1) return 'grid';
    return GW_FORM_SHAPES[(stage * 3 + wave) % GW_FORM_SHAPES.length];
}

/**
 * Bẻ danh sách hàng (`types`, hàng 0 ở trên cùng) thành các ô {row, col, type}
 * theo `shape`. row/col trả về CÓ THỂ LÀ SỐ LẺ — gwSlotPos chỉ nhân với khoảng
 * cách hàng/cột nên số lẻ cho ra vị trí giữa hai ô, đúng cái cần để bẻ hình.
 */
function gwLayoutSlots(types, cols, shape) {
    var out = [];
    var R  = types.length;
    // Bước của u giữa HAI CỘT KỀ NHAU. Mọi biên độ bên dưới quy về số này.
    var du = (cols > 1) ? 1 / (cols - 1) : 1;
    var B  = GW_BEND_MAX;

    // Biên độ của từng kiểu KHÔNG viết tay mà suy ra từ trần B (#367).
    //
    // Lý do: cái làm hai con đè nhau không phải là "bẻ sâu bao nhiêu" mà là "giữa
    // hai ô CẠNH NHAU chênh bao nhiêu". Mỗi kiểu có một chỗ dốc nhất khác nhau,
    // nên cùng một biên độ 1.15 (bản cũ) thì chevron chỉ chênh 0.38 hàng mà arc
    // chênh tới 0.64. Chia đúng chỗ dốc nhất của từng kiểu ra thì kiểu nào cũng
    // được bẻ SÂU NHẤT CÓ THỂ mà vẫn không con nào chạm con nào — và tự co lại
    // khi màn ít cột hơn (cột thưa thì hai ô cạnh nhau cách xa hơn về u).
    //
    //   chevron  dRow = A(1-|2c|)          dốc nhất  A·2·du
    //   arc      dRow = A(2c)²             dốc nhất  A·(4du - 4du²)  (ở sát mép)
    //   wave     dRow = A(1+sin 2πu)       dốc nhất  A·2·sin(π·du)
    //   diamond  dRow = A·m·(1-|2c|)       dốc nhất  A·(|m|max·2du + 1)
    var aChevron = B / (2 * du);
    var aArc     = B / (4 * du * (1 - du));
    var aWave    = B / (2 * Math.sin(Math.PI * du));
    var aDiamond = B / (((R - 1) / 2) * 2 * du + 1);

    for (var r = 0; r < R; r++) {
        var type = types[r];
        var step = gwRowStep(type);
        var n = Math.floor((cols - 1) / step) + 1;   // số con trên hàng này
        for (var k = 0; k < n; k++) {
            var col = k * step;
            // u/c tính theo CỘT chứ không theo thứ tự con trong hàng (#367).
            // Bản cũ lấy k/(n-1): hàng bước-2 có n nhỏ hơn nên cùng một vị trí
            // trên màn lại ra u khác hẳn hàng bước-1 ngay dưới — hai hàng bị bẻ
            // hai kiểu, thành ra chúc vào nhau. Lấy theo cột thì mọi hàng cong
            // đúng một đường cong, khoảng cách dọc giữa hai hàng giữ nguyên.
            var u = (cols > 1) ? col / (cols - 1) : 0.5;
            var c = u - 0.5;                          // -0.5 mép trái .. +0.5 mép phải
            var dRow = 0, dCol = 0;

            switch (shape) {
                case 'chevron':
                    dRow = aChevron * (1 - Math.abs(2 * c));
                    break;
                case 'arc':
                    dRow = aArc * (2 * c) * (2 * c);
                    break;
                case 'wave':
                    // Chỉ cho phép chúc XUỐNG: đẩy lên là chui vào sau thanh HUD.
                    dRow = aWave * (1 + Math.sin(u * Math.PI * 2));
                    break;
                case 'stagger':
                    // So le theo CỘT CHẴN/LẺ, và KHÔNG dời cột nữa (bản cũ dời
                    // nửa cột rồi co lưới lại, khoảng cách cột tụt còn ~0.48 cột
                    // = 16px ở lưới 12 cột). Hàng bước-2 chỉ đứng ở cột chẵn nên
                    // nó luôn phẳng, còn hàng bước-1 thì cột lẻ tụt xuống — hai
                    // hàng vẫn khớp nhau vì cùng một luật chẵn/lẻ.
                    dRow = (col % 2) * B;
                    break;
                case 'split':
                    // Đẩy mỗi nửa ra ngoài rồi THÔI, không co lại. Đẩy ra thì
                    // khoảng cách trong mỗi nửa giữ nguyên và khe giữa rộng thêm
                    // 2 x GW_SPLIT_SHIFT — đúng cái "chừa một làn để luồn".
                    dCol = (c < -0.01 ? -1 : (c > 0.01 ? 1 : 0)) * GW_SPLIT_SHIFT;
                    break;
                case 'diamond':
                    // Hàng trên vồng LÊN, hàng dưới chúc XUỐNG, mạnh nhất ở giữa
                    // -> bóng của cả khối là hình thoi. Bản cũ đảo dấu theo hàng
                    // chẵn/lẻ (±0.9) nên hai hàng kề nhau chỉ còn cách 0.54 hàng
                    // = 25px trong khi thân địch cao tới 52 — đè nặng nhất bảng.
                    dRow = aDiamond * (r - (R - 1) / 2) * (1 - Math.abs(2 * c));
                    break;
            }

            out.push({
                row: r + dRow,
                col: col + dCol,
                type: type,
                // Hàng NGUYÊN, dành riêng cho việc chọn cửa bay vào: hàng đã bị
                // bẻ thành số lẻ nên không dùng thẳng làm chỉ số mảng được.
                entry: r
            });
        }
    }

    return out;
}

function gwBuildFormation(stage, shape) {
    var layout = gwStageLayout(stage);
    return gwLayoutSlots(layout.rows, layout.cols, shape || 'grid');
}

// ════════════════════════════════════════════════════════════════════
// KỊCH BẢN MỘT MÀN — mỗi đợt một KIỂU khác nhau
// ════════════════════════════════════════════════════════════════════
//
// Bản cũ: mọi đợt đều là "một lưới địch bay vào rồi đứng đó nhả đạn". Chơi ba
// màn là đọc hết bài, hai mươi đợt còn lại chỉ khác nhau ở con số máu.
//
// Bản gốc Galaxiga chạy 7 đợt một màn và ĐỔI THỂ LOẠI giữa các đợt (ảnh anh gửi:
// "WAVE 2/7"). Mỗi đợt là một câu hỏi khác nhau đặt ra cho người chơi:
//
//   form    lưới đứng đội hình, thỉnh thoảng bổ nhào  -> bắn chính xác, né lẻ
//   rush    không xếp hình, lao thẳng vào mặt liên tục -> né gấp, phản xạ
//   swarm   bầy lính con nhỏ, nhanh, đông            -> quét rộng, dọn sạch
//   meteor  không có địch, chỉ thiên thạch rơi        -> né thuần, không bắn được
//   bonus   hộp quà rơi, bắn vỡ ra mưa xu             -> nghỉ tay, ăn thưởng
//   boss    boss thường, mỗi 5 màn một lần
//   giant   boss KHỔNG LỒ, mỗi 20 màn một lần, nằm ở đợt ÁP CHÓT
//   mega    đợt thưởng ĐẬM, chỉ có ngay sau khi hạ boss khổng lồ
//
// Đây cũng là lý do 'meteor' và 'bonus' phải TÍNH GIỜ chứ không đợi "hết địch":
// hai đợt đó không có con địch nào để hết.
//
// BOSS GIỜ LÀ MỘT KIỂU ĐỢT, không còn là thứ nằm ngoài kịch bản chạy sau đợt cuối.
// Đổi vì yêu cầu "boss khủng ở wave gần cuối": nếu boss vẫn nằm ngoài thì nó vĩnh
// viễn là thứ cuối cùng của màn, không cách nào nhét đợt thưởng ra SAU nó được.
var GW_WAVE_FORM   = 'form';
var GW_WAVE_RUSH   = 'rush';
var GW_WAVE_SWARM  = 'swarm';
var GW_WAVE_METEOR = 'meteor';
var GW_WAVE_BONUS  = 'bonus';
var GW_WAVE_BOSS   = 'boss';
var GW_WAVE_GIANT  = 'giant';
var GW_WAVE_MEGA   = 'mega';
// Hai thể loại MỚI của đợt #180:
//   laser   dàn khẩu laze đứng im, nạp tia rồi bắn — tia DỌC, tia NGANG, và từ
//           #262 thêm khẩu CHỮ THẬP bắn một lúc BỐN hướng
//   mini    đợt trộn: mấy con boss con (elite/boss thu nhỏ) kèm đoàn hộ tống
var GW_WAVE_LASER  = 'laser';
var GW_WAVE_MINI   = 'mini';

/**
 * Kịch bản TÁM MÀN ĐẦU, viết tay, mỗi màn đúng 7 đợt.
 *
 * Tám màn này là quãng người chơi học game nên không giao cho máy sinh. Thứ tự
 * mở khoá thể loại là cố ý: màn 1 chỉ đội hình và một đợt bầy (địch màn 1 KHÔNG
 * BẮN — xem gwStageAggro), rush vào từ màn 3, thiên thạch mãi màn 6 mới xuất hiện
 * vì đó là đợt duy nhất không bắn trả được, gặp sớm là ức chế chứ không phải khó.
 *
 * ĐỢT THƯỞNG KHÔNG CÒN Ở MỌI MÀN. Anh 2026-08-31: "wave bonus chỉ có sau khi
 * đánh boss (to hoặc nhỏ) ở wave cuối". Luật mới, đúng một câu:
 *
 *     có boss  ->  boss ở đợt 6, thưởng ở đợt 7 (ngay SAU boss)
 *     không boss -> không có đợt thưởng, hết
 *
 * Bản cũ làm ngược: thưởng ở đợt 6, boss ở đợt 7. Nghe thì hợp lý ("nạp đồ
 * trước trận") nhưng chính nó là cái làm hỏng kinh tế game — đo ra thì đợt
 * thưởng đẻ ra 315 trên tổng 344 vàng của màn 1, tức 92% số vàng cả màn nằm ở
 * một đợt KHÔNG PHẢI ĐÁNH NHAU và màn nào cũng có. Bắn hết sạch quái một màn
 * được 20 vàng, đứng bắn hộp bảy giây được 315. Người chơi chỉ cần chơi lại
 * màn 1 là in tiền.
 *
 * Đảo lại thành phần thưởng SAU boss thì nó về đúng chỗ của một phần thưởng:
 * 5 màn mới có một lần, và phải hạ được boss mới thấy.
 */
// Đợt #180 chèn thêm hai thể loại vào tám màn này, đúng chỗ:
//   • màn 4 đợt 4 -> 'mini'  (một con boss con, xem gwMiniCount). Đặt ở màn 4 vì
//     đó là màn cuối trước trận boss đầu tiên (màn 5): gặp một con dai có thanh
//     máu riêng ngay trước đó là buổi tập dượt, không phải bất ngờ.
//   • màn 7 đợt 3 -> 'laser'. Đặt muộn vì laze là thứ DUY NHẤT trong game không
//     bắn trả được lúc nó đang nạp, người chơi phải học đọc pha nạp trước; tới
//     màn 7 thì họ đã quen với thiên thạch (màn 6) — cũng là thứ chỉ né được.
//   • màn 8 đợt 5 -> 'mini' lần hai, lúc này đã 1 con nhưng lưới đầy 40 con.
// Ô nào trước đây là GW_WAVE_BONUS giờ thành một đợt đánh nhau, TRỪ màn 5:
// màn 5 có boss nên nó giữ đợt thưởng, chỉ đảo chỗ — boss xuống đợt 6, thưởng
// lên đợt 7. Bảy màn còn lại trong tám màn đầu không có boss nên không có quà.
var GW_STAGE_SCRIPTS = [
    null,
    [GW_WAVE_FORM, GW_WAVE_FORM,   GW_WAVE_SWARM,  GW_WAVE_FORM,   GW_WAVE_FORM,  GW_WAVE_FORM,  GW_WAVE_FORM],
    [GW_WAVE_FORM, GW_WAVE_SWARM,  GW_WAVE_FORM,   GW_WAVE_FORM,   GW_WAVE_RUSH,  GW_WAVE_SWARM, GW_WAVE_FORM],
    [GW_WAVE_FORM, GW_WAVE_SWARM,  GW_WAVE_FORM,   GW_WAVE_RUSH,   GW_WAVE_FORM,  GW_WAVE_SWARM, GW_WAVE_FORM],
    [GW_WAVE_FORM, GW_WAVE_RUSH,   GW_WAVE_FORM,   GW_WAVE_MINI,   GW_WAVE_FORM,  GW_WAVE_RUSH,  GW_WAVE_FORM],
    [GW_WAVE_FORM, GW_WAVE_SWARM,  GW_WAVE_FORM,   GW_WAVE_RUSH,   GW_WAVE_FORM,  GW_WAVE_BOSS,  GW_WAVE_BONUS],
    [GW_WAVE_FORM, GW_WAVE_METEOR, GW_WAVE_FORM,   GW_WAVE_SWARM,  GW_WAVE_RUSH,  GW_WAVE_SWARM, GW_WAVE_FORM],
    [GW_WAVE_FORM, GW_WAVE_RUSH,   GW_WAVE_LASER,  GW_WAVE_FORM,   GW_WAVE_SWARM, GW_WAVE_RUSH,  GW_WAVE_FORM],
    [GW_WAVE_FORM, GW_WAVE_SWARM,  GW_WAVE_FORM,   GW_WAVE_METEOR, GW_WAVE_MINI,  GW_WAVE_SWARM, GW_WAVE_FORM]
];

// Kịch bản sinh ra rồi thì GIỮ LẠI. Không phải để chạy nhanh (sinh một màn tốn
// vài chục phép tính) mà để mọi chỗ hỏi cùng một màn đều nhận CÙNG MỘT MẢNG:
// gwWaveType, gwFormIndex, gwFormTotal gọi độc lập nhau nhiều lần trong một đợt.
var GW_SCRIPT_CACHE = {};

/**
 * Sinh kịch bản 7 đợt cho màn 9 trở lên.
 *
 * Chỉ dùng gwStageRand nên CÙNG MỘT MÀN đời nào cũng ra đúng một kịch bản: thua
 * màn 37 rồi vào lại vẫn gặp đúng bài đó. Đây là điều kiện để người chơi HỌC được
 * màn — nếu bốc thăm tươi mỗi lần thì "mình chơi khá hơn lần trước" biến thành
 * "lần này bốc trúng bài dễ", và mọi cố gắng ghi nhớ đều vô nghĩa.
 *
 * Khung cố định trước, chỗ trống mới bốc:
 *   - đợt 1 luôn là đội hình: vào màn mà gặp ngay bầy lao vào mặt thì không kịp
 *     định vị mình đang đứng đâu.
 *   - màn khổng lồ: đợt 6 boss khổng lồ, đợt 7 thưởng ĐẬM. Đây là lý do con boss
 *     to nằm ở đợt ÁP CHÓT chứ không phải đợt chót.
 *   - màn boss thường: đợt 6 boss, đợt 7 thưởng. Cùng hình dạng với màn khổng
 *     lồ, chỉ khác cỡ boss và độ đậm của quà — một luật cho cả hai loại màn
 *     boss thì không có màn nào là ngoại lệ phải nhớ riêng.
 *   - màn thường: đợt 7 là đội hình đầy đủ — gwFormIndex/gwFormTotal làm đợt
 *     'form' cuối cùng của màn đông nhất, nên đóng màn bằng đúng nó. VÀ KHÔNG
 *     CÓ ĐỢT THƯỞNG NÀO: bốn phần năm số màn giờ hoàn toàn không có hộp quà.
 */
function gwGenScript(stage) {
    var n = GW_WAVES_PER_STAGE, out = [], i, j;
    for (i = 0; i < n; i++) out.push(null);

    if (gwIsGiantStage(stage)) {
        out[n - 2] = GW_WAVE_GIANT;
        out[n - 1] = GW_WAVE_MEGA;
    } else if (gwIsBossStage(stage)) {
        out[n - 2] = GW_WAVE_BOSS;
        out[n - 1] = GW_WAVE_BONUS;
    } else {
        out[n - 1] = GW_WAVE_FORM;
    }
    out[0] = GW_WAVE_FORM;

    // 'form' đứng hai lần trong rổ để đội hình vẫn là thể loại NỀN của màn; ba
    // thể loại kia là gia vị. Rổ toàn gia vị thì màn nào cũng nháo nhào như nhau.
    var pool = [GW_WAVE_FORM, GW_WAVE_FORM, GW_WAVE_SWARM, GW_WAVE_RUSH];
    if (stage >= 10) pool.push(GW_WAVE_METEOR);
    // Hai thể loại mới vào rổ MUỘN HƠN thiên thạch một nhịp, và chỉ một suất mỗi
    // loại. Chúng đắt thời gian hơn hẳn (đợt laze phải chờ hết chu kỳ nạp-bắn,
    // đợt boss con phải bào máu), nên rổ có hai suất là màn nào cũng dài lê thê.
    if (stage >= 11) pool.push(GW_WAVE_MINI);
    if (stage >= 13) pool.push(GW_WAVE_LASER);

    // Ở ĐÂY TRƯỚC ĐÂY CÓ MỘT ĐOẠN "màn nào chưa có đợt thưởng thì ép một ô
    // trống thành đợt thưởng". Đã gỡ.
    //
    // Nó được viết vì bản đầu gieo xúc xắc 30% mỗi ô, và 11/200 màn trượt sạch
    // - người chơi không đọc được xác suất, họ chỉ thấy "màn này tự nhiên không
    // cho quà". Cách chữa hồi đó (ép mỗi màn đúng một đợt) chữa đúng triệu
    // chứng nhưng đẻ ra bệnh nặng hơn: 200/200 màn đều có một túi tiền không
    // phải đánh nhau, và đó là chỗ 92% số vàng của game chui ra.
    //
    // Giờ luật mới không cần lá chắn này nữa, vì nó KHÔNG CÒN NGẪU NHIÊN: có
    // boss thì có thưởng, không boss thì không. Người chơi đọc được luật đó
    // sau đúng hai màn boss, và nó cho họ một lý do để đi tiếp thay vì chơi lại
    // màn cũ.

    // Ô i có nhận được thể loại c không. Xét CẢ HAI bên chứ không chỉ bên trái:
    // ô cuối của màn thường đã bị ghim 'form' ngay từ đầu hàm, nên chỉ xét bên
    // trái thì hai ô áp chót cũng được phép là 'form' và ra ba đợt đội hình
    // liền - đúng cái luật này sinh ra để cấm. Lỗi đó có thật, 5/200 màn dính.
    function fits(c, at) {
        var p, run;
        if (c === GW_WAVE_FORM) {
            run = 1;
            for (p = at - 1; p >= 0 && out[p] === GW_WAVE_FORM; p--) run++;
            for (p = at + 1; p <  n && out[p] === GW_WAVE_FORM; p++) run++;
            return run <= 2;
        }
        // Hai đợt lạ GIỐNG HỆT nhau đứng cạnh nhau đọc ra như một đợt dài.
        return out[at - 1] !== c && out[at + 1] !== c;
    }

    for (i = 1; i < n; i++) {
        if (out[i]) continue;

        // Duyệt cả rổ từ chỗ bốc được, lấy ứng viên hợp lệ ĐẦU TIÊN. Viết kiểu này
        // thay vì "bốc trúng cái xấu thì +1" vì cái +1 có thể lại rơi trúng đúng
        // thứ vừa loại, mà vòng lặp thì luôn dừng và luôn có đường lui.
        var k = Math.floor(gwStageRand(stage, i) * pool.length) % pool.length;
        var pick = pool[k];
        for (j = 0; j < pool.length; j++) {
            var c = pool[(k + j) % pool.length];
            if (!fits(c, i)) continue;
            pick = c;
            break;
        }
        out[i] = pick;
    }
    return out;
}

/** Kịch bản của một màn: tám màn đầu tra bảng tay, từ màn 9 sinh rồi giữ lại. */
function gwStageScript(stage) {
    stage = Math.max(1, Math.round(stage));
    if (stage < GW_STAGE_SCRIPTS.length) return GW_STAGE_SCRIPTS[stage];
    var hit = GW_SCRIPT_CACHE[stage];
    if (!hit) {
        hit = gwGenScript(stage);
        GW_SCRIPT_CACHE[stage] = hit;
    }
    return hit;
}

/**
 * Số ĐỢT của một màn — giờ luôn là 7, kể cả đợt boss.
 * Vẫn đọc thẳng từ kịch bản chứ không trả GW_WAVES_PER_STAGE, để nếu sau này có
 * màn đặc biệt dài ngắn khác thường thì hai chỗ không bao giờ lệch nhau.
 */
function gwWaveCount(stage) {
    return gwStageScript(stage).length;
}

/** Đợt này có phải trận boss (thường hoặc khổng lồ) không. */
function gwIsBossWave(kind) {
    return kind === GW_WAVE_BOSS || kind === GW_WAVE_GIANT;
}

/** Kiểu của đợt thứ `wave` (1..gwWaveCount) trong màn. */
function gwWaveType(stage, wave) {
    var s = gwStageScript(stage);
    return s[Math.max(0, Math.min(s.length - 1, wave - 1))];
}

/**
 * Chỉ số ĐỢT ĐỘI HÌNH: đợt 'form' này là cái thứ mấy trong màn.
 *
 * gwBuildFormationWave nới dần số hàng theo số này chứ không theo số đợt tuyệt
 * đối. Không có nó thì màn 8 (đợt 'form' cuối nằm ở vị trí thứ 7) tính ra
 * "wave 7" và nhảy thẳng lên đội hình đầy đủ ngay từ đợt 'form' thứ hai.
 */
function gwFormIndex(stage, wave) {
    var s = gwStageScript(stage), n = 0;
    for (var i = 0; i < wave && i < s.length; i++) if (s[i] === GW_WAVE_FORM) n++;
    return n;
}

/** Tổng số đợt đội hình trong màn — mẫu số để biết đợt nào là đợt đầy đủ. */
function gwFormTotal(stage) {
    var s = gwStageScript(stage), n = 0;
    for (var i = 0; i < s.length; i++) if (s[i] === GW_WAVE_FORM) n++;
    return n;
}

// ── Đợt thiên thạch ─────────────────────────────────────────────────
//
// Hòn đá BẮN VỠ ĐƯỢC nhưng dai. Trước đây nó vô hạn máu, lý do ghi ở đây là "cho
// vỡ thì súng SSS đứng yên xả đạn là xong, đợt này thành bắn bia". Lý do đó sai ở
// hai chỗ:
//
//   1. Art gốc (ThienthachX1..X5) là năm MỨC VỠ của cùng một hòn. Bản gốc vẽ sẵn
//      đá nứt dần thì bên họ đá phải vỡ được — mình bê ảnh về mà khoá cứng máu là
//      dùng sai đồ của người ta.
//   2. Nỗi lo "bắn bia" nằm ở CON SỐ chứ không ở việc cho vỡ hay không. Đặt máu
//      cao hơn hẳn một con lính (grunt tầm 10-20) thì dồn hoả lực chỉ mở được một
//      khe hẹp, còn cả trận mưa vẫn phải né. Đổi lại người chơi có QUYỀN CHỌN: xả
//      đạn dọn đường hay lách qua — hay hơn hẳn "bắn vô ích, tránh đi".
//
// Đá vỡ KHÔNG cho điểm và KHÔNG rơi đồ (xem _killEnemy): phần thưởng duy nhất là
// cái khe vừa mở ra. Có thưởng thì lại thành đợt farm, đúng cái lo ban đầu.
//
// Bề ngang hòn đá KHÔNG đặt ở đây mà ở bảng GW_ART bên GWAssets (vai trò
// 'meteor'), cùng chỗ với mọi sprite khác. Trước đây có thêm GW_METEOR.tw = 52
// nằm song song, không ai đọc — sửa một trong hai chỗ là số kia thành lời nói dối.
//
//   time   đợt dài bao lâu (giây)
//   gap    giây giữa hai hòn, giảm dần theo màn
//   speed  px/giây rơi xuống
//   hp     máu một hòn; 5 mức vỡ nên cứ mất 1/5 máu là đổi frame
// #515 — hòn đá to thêm 20% (48 -> 58 đơn vị). Cùng cách xử lý như lần phóng
// trước: NHỊP RÓT phải thưa ra đúng 20% (gap x 1.20), nếu không mặt màn đặc kín
// đá. Nhưng lần này ĐỘ DÀI ĐỢT cũng dài ra đúng 20% (9.0 -> 10.8) để SỐ HÒN
// mỗi đợt không đổi — vẫn 8 hòn ở màn đầu, 16 hòn ở màn cuối. Cùng số hòn mà
// mỗi hòn phủ 1.44 lần diện tích cũ nghĩa là đợt né KHÓ HƠN chứ không dễ đi,
// đúng yêu cầu "không được giảm độ khó".
var GW_METEOR = {
    time:  10.8,
    // Hòn đá vừa được phóng từ 34 lên 48 đơn vị (GW_ART.meteor) — mỗi hòn phủ
    // gấp đôi diện tích so với trước. Giữ nguyên nhịp rót cũ là mặt màn kín đặc
    // đá, hết chỗ lách, đợt "né" thành đợt "chịu trận". Nên nhịp phải thưa hẳn:
    //
    //   gapHi 1.10  ->  9 giây / 1.10 = 8 hòn cho cả đợt ở màn đầu
    //   gapLo 0.55  ->  16 hòn ở màn cuối
    //
    // Tổng diện tích đá ở màn cuối vẫn xấp xỉ bản cũ, nhưng bằng ÍT hòn TO hơn:
    // ít vật thể rời rạc thì mắt đọc ra đường lách nhanh hơn nhiều so với một
    // trận mưa sỏi cùng diện tích.
    gapHi: 1.32,   // màn 3 trở xuống   (#515: 1.10 x 1.20)
    gapLo: 0.66,   // màn 30 trở lên    (#515: 0.55 x 1.20)
    speed: 178,
    // Đo theo bảng GW_TIERS: bậc X bắn 10 sát thương mỗi 15 khung (~40 dps) nên
    // phá một hòn mất hơn hai giây — đủ lâu để việc dọn đường là một QUYẾT ĐỊNH
    // chứ không phải phản xạ. Bậc SSS bắn 5 viên 16 sát thương, trúng chừng ba
    // viên một loạt, hạ trong nửa giây; đá rơi cách nhau 0.55-1.1 giây nên kể cả
    // súng đầy vẫn chỉ mở nổi một làn, không dọn được cả trận mưa.
    hp:    90,
    dmg:   34      // va vào là mất gần nửa máu — đủ đau để phải né thật
};

/**
 * Giãn cách hai hòn đá theo màn.
 *
 * Dốc trải trên 27 màn (3 -> 30) chứ không phải 5 màn như trước. Bản cũ chạm
 * trần dày nhất ngay ở màn 8, tức từ màn 8 tới màn 200 đợt thiên thạch y hệt
 * nhau — vừa quá tay với người mới vừa hết chỗ tăng cho người chơi lâu. Trải
 * dài ra thì mỗi lần gặp lại đợt này nó nhích lên một chút, và mức trần vẫn
 * chốt ở 16 hòn, không bao giờ thành bức tường đá.
 */
function gwMeteorGap(stage) {
    var u = Math.max(0, Math.min(1, (stage - 3) / 27));
    return GW_METEOR.gapHi + (GW_METEOR.gapLo - GW_METEOR.gapHi) * u;
}

// ── Đợt hộp quà ─────────────────────────────────────────────────────
// Hộp rơi chậm, bắn vài phát là vỡ, nổ ra một trận mưa xu (ảnh IMG_0123 của bản
// gốc). Đây là đợt DUY NHẤT không có gì hại người chơi — cố ý: một màn dài cần
// một nhịp cho người ta hạ vai xuống trước khi vào boss.
// Hộp đã to lên (GW_ART.crate_a: 58 -> 72) nên gap phải nới theo, 0.75 -> 1.05:
// giữ nhịp cũ với hộp to là hộp nọ chồng mép hộp kia thành một dải liền, không
// còn đọc ra từng cái để nhắm. 7.5 giây / 1.05 = 7 hộp một đợt.
//
// Bỏ hai khoá 'r' và 'tw' khỏi bảng này: KHÔNG chỗ nào đọc chúng. Vùng va chạm
// của hộp lấy từ cỡ sprite thật (sz.w * 0.85 trong _spawnCrate) nên tự đi theo
// GW_ART, còn bề ngang cũng do GW_ART quyết. Để lại hai con số song song là bẫy:
// người sau chỉnh 'tw: 58' ở đây rồi tưởng hộp đã to lên. Đúng cái bẫy đã gỡ cho
// GW_METEOR.tw trước đây, chỉ là sót lại ở bảng hộp.
// #515 — hộp to thêm 20% (72 -> 86), nên gap nới 20% và độ dài đợt cũng nới 20%.
// Nới cả hai chứ không chỉ gap vì SỐ HỘP phải giữ nguyên 7: hộp là nguồn xu, bớt
// một hộp là cắt thẳng vào nền kinh tế (xem GW_CRATE.coins), mà #515 chỉ được
// phép đổi kích thước chứ không đổi phần thưởng.
var GW_CRATE = {
    time:   9.0,    // #515: 7.5 x 1.20
    gap:    1.26,   // #515: 1.05 x 1.20
    speed:  62,
    hp:     26,
    // Số LOẠT đạn tối thiểu để vỡ một hộp (#267). Xem gwCrateHp.
    hits:   3,
    // 9 -> 5 (#305). Bảy hộp x 9 xu x 6 coin = 378 coin, tức MỘT đợt hộp bằng
    // hai mươi lăm màn bắn quái. Đó là lý do người chơi tối ưu sẽ chơi lại màn
    // boss thay vì đi tiếp. Hạ xuống 5 cho đợt hộp còn là phần thưởng đáng kể
    // (210 coin) mà không còn là cả nền kinh tế; phần hụt đã chuyển sang tiền
    // công mỗi xác địch, xem GW_COIN_KILL bên Profile.
    coins:  5      // số xu nổ ra mỗi hộp
};

/**
 * Máu thật của một hộp quà: đủ dai để sống qua `cfg.hits` loạt đạn của khẩu
 * súng NGƯỜI CHƠI ĐANG CẦM.
 *
 * Máu chết cứng không dùng được. Anh 2026-08-31: "đạn mạnh quá nên thùng chưa
 * rơi ra màn hình đã bị nổ và chỉ thấy vàng rơi xuống". Đúng gốc rễ: 26 máu là
 * vừa với khẩu bậc thấp, nhưng bậc XX bắn 5 viên x 22 sát thương một loạt —
 * hộp bốc hơi trong một khung hình. Buộc máu theo sát thương hiện tại thì hộp
 * nào ở bậc nào cũng phải ăn đúng ba loạt, tức lúc nào cũng nhìn kịp.
 *
 * `dmgMul` là hệ số cheat: tính cả vào, không thì bật cheat lên test là hộp lại
 * nổ tức thì và không kiểm chứng được đúng cái vừa sửa.
 */
function gwCrateHp(cfg, tierDef, dmgMul) {
    var burst = Math.max(1, tierDef.dmg * tierDef.shots) * (dmgMul || 1);
    return Math.max(cfg.hp, Math.round(burst * (cfg.hits || 3)));
}

// Ba loại hộp và thứ rơi ra. weight = trọng số bốc thăm.
// Hộp 'tier'/'drone' hiếm hơn hẳn: cả đợt mà hộp nào cũng nâng cấp thì đợt
// thưởng thành đường tắt lên SSS, bảy màn còn lại mất sức ép.
// Hộp 'crate_a' mặt in dấu HỎI, nên nó là chỗ duy nhất trong ba mẫu hộp được
// phép nổ ra thứ mà mặt hộp không hứa trước. Tách một phần trọng số của nó sang
// viên đá ĐỔI LOẠI ĐẠN (#306): đợt thưởng là lúc duy nhất người chơi được chọn
// đồ trong yên tĩnh, mà loại đạn lại đúng là thứ đáng chọn — bỏ nó ra ngoài thì
// cả hệ thống loại đạn chỉ còn trông vào tỉ lệ rơi 1% mỗi xác quái sau #303.
// Hai mẫu hộp kia giữ nguyên: mặt chúng vẽ sẵn súng và drone, đổi ruột là nói dối.
var GW_CRATE_KINDS = [
    { role: 'crate_a', drop: null,    weight: 44 },
    { role: 'crate_a', drop: 'wpn',   weight: 18 },
    { role: 'crate_b', drop: 'tier',  weight: 20 },
    { role: 'crate_c', drop: 'drone', weight: 18 }
];

// Đợt thưởng ĐẬM sau khi hạ boss khổng lồ. Cùng cơ chế, chỉ khác số:
// dài gần gấp đôi, hộp rơi dày gấp rưỡi, mỗi hộp nổ ra gấp đôi xu -> quãng 4,4 lần
// lượng xu của một đợt thưởng thường.
//
// Vì sao trả công nặng tay đến vậy: đây là phần thưởng cho MỘT MÀN MỐC (20 màn mới
// có một lần) và cho trận khó nhất của quãng đó. Nếu chỉ hơn đợt thường một chút
// thì việc "giết boss khủng xong có wave thưởng" không đọc ra là phần thưởng, chỉ
// đọc ra là một đợt nữa phải chơi. Nó cũng không phá được kinh tế: 20 màn một lần,
// tính ra chưa bằng một lần điểm danh hàng ngày.
//
// Hộp cũng dai hơn (40 máu) — súng cuối game xả một loạt là vỡ sạch cả màn hộp,
// mưa xu chồng lên nhau thành một cục, không còn thấy nó rơi.
var GW_CRATE_MEGA = {
    time:   13.0,
    gap:    0.70,   // nới cùng lý do với GW_CRATE.gap: hộp to thì phải thưa
    speed:  62,
    hp:     40,
    // Bốn loạt chứ không phải ba: đợt thưởng ĐẬM chỉ 20 màn một lần, hộp ở đây
    // là món chính của cả màn nên đáng được nhìn lâu hơn một nhịp.
    hits:   4,
    // 18 -> 10 (#305), hạ cùng nhịp với GW_CRATE.coins để giữ nguyên tỉ lệ
    // "đợt đậm gấp đôi đợt thường". Vẫn ~1110 xu một lần, vẫn là món to nhất
    // trong game, chỉ không còn lớn hơn cả hai chục màn bắn quái cộng lại.
    coins:  10
};

// Rổ hộp của đợt thưởng ĐẬM: đảo hẳn tỉ lệ, phần lớn hộp có nâng cấp bên trong.
var GW_CRATE_KINDS_MEGA = [
    { role: 'crate_a', drop: null,    weight: 16 },
    { role: 'crate_a', drop: 'wpn',   weight: 14 },
    { role: 'crate_b', drop: 'tier',  weight: 38 },
    { role: 'crate_c', drop: 'drone', weight: 32 }
];

/** Bốc một loại hộp. `mega` bật thì bốc từ rổ đậm. */
function gwRollCrate(mega) {
    var t = mega ? GW_CRATE_KINDS_MEGA : GW_CRATE_KINDS;
    var total = 0, i;
    for (i = 0; i < t.length; i++) total += t[i].weight;
    var r = Math.random() * total;
    for (i = 0; i < t.length; i++) {
        r -= t[i].weight;
        if (r <= 0) return t[i];
    }
    return t[0];
}

// ── Đợt LAZE ────────────────────────────────────────────────────────
//
// Yêu cầu chủ dự án: "có wave có địch bắn laze ngang dọc (ảnh tham khảo)".
//
// Đây là thể loại duy nhất trong game mà mối nguy KHÔNG PHẢI một vật thể bay:
// nó là một DẢI phủ nguyên một cột hoặc nguyên một hàng của màn. Vì thế nó chỉ
// công bằng nếu người chơi ĐỌC ĐƯỢC nó trước khi nó thành sát thương. Nên mỗi
// phát chia đúng ba nhịp, và nhịp nào cũng nhìn ra bằng mắt chứ không bằng
// đồng hồ:
//
//   nạp (charge)  tia MẢNH, nhấp nháy, KHÔNG sát thương — đây là lời cảnh báo
//   bắn (fire)    tia DÀY, có sát thương
//   nghỉ (rest)   tắt hẳn, khẩu đứng trơ ra làm bia
//
// 1.05 giây nạp là con số đo theo tốc độ tàu: tàu đi ngang hết bề rộng màn
// (500) trong quãng 1.1 giây, nên một giây là vừa đủ để đi từ giữa cột ra khỏi
// cột, không dư để thong thả. 0.75 giây bắn — đủ lâu để người chơi thấy mình
// vừa né đúng, chưa đủ lâu để một khẩu khoá chết một nửa màn.
//
// dmg 26: dưới GW_HEAL_AMOUNT (28) một chút. Ăn một phát laze phải đau hơn mọi
// viên đạn thường nhưng vẫn gỡ lại được bằng đúng một món hồi máu.
var GW_LASER = {
    charge: 1.05,
    fire:   0.75,
    rest:   1.30,
    dmg:    26,
    // Hệ số dày so với đốt tia gốc (gw_laser_seg cao 24 px). Lúc nạp mảnh còn
    // 1/6 để nó đọc ra là "vạch ngắm", không phải "tia đang bắn hụt".
    thin:   0.16,
    thick:  1.0,
    // Van an toàn: hết ngần này giây thì khẩu nào còn sống cũng tự rút. Đợt laze
    // kết thúc bình thường bằng cách bắn hết khẩu; van này chỉ để một khẩu kẹt
    // không treo cả ván.
    time:   26,

    // ── khẩu CHỮ THẬP (#262, "laze 4 hướng") ────────────────────────────
    // Màn đầu tiên có khẩu chữ thập. Dưới mốc này đợt laze vẫn thuần dọc/ngang
    // để người chơi kịp học luật "sợi chỉ mảnh = giây sau chỗ đó chết".
    crossFrom: 4,
    // Tốc độ XOAY của khẩu chữ thập, độ/giây, và CHỈ xoay ở nhịp nghỉ. Xoay
    // trong lúc nạp thì vạch ngắm nói dối: người chơi đọc sợi chỉ ở một góc rồi
    // tia dày lại nổ ra ở góc khác. Xoay ở nhịp nghỉ đủ để mỗi loạt cắt màn theo
    // một kiểu khác, mà giao kèo "đọc rồi né" vẫn nguyên.
    crossSpin: 26,
    // Bốn tia cắt màn thành bốn góc phần tư, nên tia mảnh hơn tia đơn một chút:
    // giữ cho mỗi góc còn đủ chỗ lách chứ không phải né bằng ăn may.
    crossThick: 0.72
};

/**
 * Số KHẨU laze của một màn. 2 khẩu ở màn đầu, thêm một khẩu mỗi 12 màn, trần 6.
 *
 * Trần 6 vì màn thiết kế rộng 500: ba tia dọc đã chiếm ba cột, thêm ba tia ngang
 * nữa là mặt màn chia thành lưới ô vuông. Quá 6 thì không còn ô nào đủ rộng cho
 * cái tàu, tức là không né được nữa — khó vì bất khả, không phải vì bài khó.
 */
function gwLaserCount(stage) {
    return Math.min(6, 2 + Math.floor(Math.max(1, stage) / 12));
}

/**
 * Chỗ đứng của từng khẩu laze, và tia của nó DỌC, NGANG hay CHỮ THẬP.
 *
 * Xen kẽ chẵn/lẻ để đợt nào cũng chắc chắn có cả hai kiểu — đúng chữ "laze
 * ngang dọc" của chủ dự án. Vị trí chốt theo gwStageRand nên chơi lại màn nào
 * cũng đúng chỗ đó.
 *
 *   dọc   khẩu treo ở khoảng 1/3 trên màn, tia phủ hết cột BÊN DƯỚI nó
 *   ngang khẩu bám mép trái hoặc mép phải, tia phủ hết hàng ngang qua màn
 *   chữ thập  (#262, từ màn GW_LASER.crossFrom) khẩu đứng giữa sân, bắn BỐN
 *             tia một lúc ra bốn phía, cắt màn thành bốn góc phần tư. Khẩu này
 *             xoay chậm ở nhịp nghỉ nên mỗi loạt chia màn một kiểu khác.
 *
 * `rays` là danh sách GÓC QUAY (độ, theo quy ước cocos: 0 = sang phải, 90 =
 * xuống, 180 = sang trái, 270 = lên). Để hướng tia nằm ở dữ liệu chứ không nằm
 * trong mấy nhánh if bên GameLayer thì thêm kiểu khẩu mới chỉ là thêm một mảng.
 *
 * `phase` là độ trễ ban đầu, rải đều trên một chu kỳ đầy đủ: không có nó thì
 * cả dàn nạp cùng lúc rồi bắn cùng lúc, mặt màn nhấp nháy hai trạng thái
 * "trống trơn" / "kín đặc" thay vì luôn còn một đường đi.
 */
function gwLaserSlots(stage, wave, W, H) {
    var n = gwLaserCount(stage);
    var cycle = GW_LASER.charge + GW_LASER.fire + GW_LASER.rest;
    // Đúng MỘT khẩu chữ thập mỗi đợt. Hai cái trở lên là hai chữ thập chồng
    // nhau chia màn thành chín ô con, chẳng ô nào lọt nổi cái tàu.
    var cross = (Math.max(1, stage) >= GW_LASER.crossFrom) ? 0 : -1;
    var out = [];
    for (var i = 0; i < n; i++) {
        var r = gwStageRand(stage, 300 + wave * 11 + i);
        if (i === cross) {
            out.push({
                dir: 'x',
                rays: [0, 90, 180, 270],
                // Giữa sân, hơi lệch theo gwStageRand. Đứng giữa thì bốn tay
                // đều với tới mép, tức bốn góc phần tư đều có chỗ đứng; nép vào
                // mép thì hai tay cụt và đợt mất hết cái hay.
                x: W * (0.42 + 0.16 * r),
                y: H * (0.46 + 0.12 * r)
            });
        } else if (i % 2 === 0) {
            var lane = Math.floor(i / 2) % 3;          // 3 cột: trái / giữa / phải
            out.push({
                dir: 'v',
                rays: [90],
                x: W * (0.20 + 0.30 * lane) + (r - 0.5) * (W * 0.10),
                y: H - GW_FORM_TOP - 20 - r * 46
            });
        } else {
            var left = (Math.floor(i / 2) % 2 === 0);
            out.push({
                dir: 'h',
                // Khẩu mọc ở mép trái thì bắn sang phải, và ngược lại — tia
                // luôn quét VÀO trong màn chứ không ra ngoài.
                rays: [left ? 0 : 180],
                // 42 chứ không 36 (#515): khẩu dùng sprite elite, nửa thân vừa
                // nở 29.75 -> 35.70 nên để 36 là thân khẩu chạm đúng mép màn.
                x: left ? 42 : W - 42,
                y: H * (0.40 + 0.30 * r)
            });
        }
        out[i].phase = (i / n) * cycle;
    }
    return out;
}

// ── Đợt BOSS CON ────────────────────────────────────────────────────
//
// Yêu cầu chủ dự án: "có wave kết hợp giữa máy bay con và boss con, số boss con
// tăng dần theo stage".
//
// "Tăng dần theo stage" hiểu đúng nghĩa: hàm dưới KHÔNG BAO GIỜ giảm khi màn
// tăng. Một con ở màn 1-8, hai con từ màn 9, cứ 8 màn thêm một, trần 6 con từ
// màn 41. Trần 6 vì mỗi con boss con chiếm quãng 90 px bề ngang, sáu con là đã
// hết bề ngang màn (500) — thêm nữa thì chúng chồng lên nhau và mất luôn ý
// nghĩa "mỗi con một thanh máu riêng".
function gwMiniCount(stage) {
    return Math.max(1, Math.min(6, 1 + Math.floor((Math.max(1, stage) - 1) / 8)));
}

// Boss con = con boss thường của màn, THU NHỎ và giảm máu.
//
//   wMul     0.46 bề ngang boss thật -> quãng 59..99 px, tức to gấp đôi rưỡi
//            một con lính (34-40) mà vẫn lọt ba con cạnh nhau trên màn rộng 500.
//   hpMul    máu = gwBossHp(stage) * 0.13. Ở màn 8 là 200 máu, quãng 5 giây với
//            súng bậc XX — dai hơn một con flag (62 x hệ số máu) đúng ba lần,
//            đủ để phải chọn "dọn nó trước hay dọn đám hộ tống trước".
//   shootMul  hoả lực bằng 55% boss thật. Nó KHÔNG có bộ chiêu ba pha, chỉ bắn
//            ngắm và toả quạt, nên nếu để nguyên hoả lực boss thì n con boss con
//            cộng lại rát hơn cả boss — sai thứ tự sức mạnh.
var GW_MINI = {
    wMul:     0.46,
    hpMul:    0.13,
    scoreMul: 9,
    speed:    38,
    shootMul: 0.55,
    // Giây giữa hai phát của MỘT con boss con. Nhân với số con thì màn 41 (6
    // con) vẫn chỉ ra quãng 3 phát/giây cho cả dàn — nằm gọn dưới trần
    // gwEBulletCap, tức là đợt này không bao giờ là đợt dày đạn nhất màn.
    fireGap:  1.85,
    // Cao thêm bấy nhiêu px trên đỉnh đầu là chỗ đặt thanh máu con.
    barLift:  14,
    barW:     46,
    barH:     4
};

// ════════════════════════════════════════════════════════════════════
// ĐOÀN — đợt rush/swarm bay THEO ĐỘI, không còn bay lẻ
// ════════════════════════════════════════════════════════════════════
//
// Bản trước: mỗi con của đợt rush/swarm là một cá thể độc lập. Nó nhận một làn
// (lane), một hạt giống lệch pha (seed), rồi tự đi hết đời mình theo hàm
// gwStreamPos. Hai con cạnh nhau chỉ khác nhau ở seed nên KHÔNG có quan hệ gì
// với nhau — mắt không nhóm chúng lại được, và đó chính là lời chủ dự án:
// "địch hiện tại bay mang tính cá nhân và lộn xộn".
//
// Bản này đổi ĐƠN VỊ của đợt: đơn vị không còn là con địch mà là ĐOÀN.
//
//   • Một đợt gồm vài đoàn, rót ra cách nhau `gap` giây.
//   • Một đoàn gồm `size` con, DÙNG CHUNG đúng MỘT quỹ đạo.
//   • Hai cách ghép con vào quỹ đạo:
//       chain  nối đuôi — con thứ i đi lại đúng đường của con đầu, CHẬM
//              i*lead giây. Ra hình một dải rắn chạy dọc theo đường cong;
//              hai đoàn ngược chiều gặp nhau là "hình chéo đan nhau".
//       rigid  đội hình cứng — mọi con cùng một thời điểm t, chỉ lệch nhau một
//              độ dời cố định (gwSquadSlot). Ra hình một KHỐI giữ nguyên hình
//              dạng suốt đường bay: hàng ngang, mũi tên, vòng cung, lưới RxC.
//
// Cả hai cách đều là HÀM THUẦN của (t, chỉ số con): không lưu trạng thái, một
// con chết giữa chừng không làm lệch những con còn lại, và cùng một màn chơi lại
// đời nào cũng ra đúng đường đó.

// Khoảng cách trong một đoàn. 46 ngang / 40 dọc: thân địch quãng 34-40 px nên
// vẫn hở một khe đủ để mắt đọc ra từng con, mà chưa rời rạc tới mức đoàn nhìn
// như mấy con đi cùng chiều tình cờ.
var GW_SQUAD_SPAN = 46;
var GW_SQUAD_ROW  = 40;
// Trần bề ngang một đoàn. Màn thiết kế rộng 500, đoàn còn trôi ngang tới ±0.32W
// nữa, nên để đoàn rộng quá 200 là hai con rìa bị đẩy ra ngoài mép.
var GW_SQUAD_MAX_SPAN = 200;

/**
 * Sáu QUỸ ĐẠO của đoàn. Tên đọc thẳng ra hình:
 *
 *   sine        bay NGANG qua màn theo hình sin, hạ dần độ cao
 *   loopDown    cả đoàn lượn XUỐNG rồi lượn LÊN, vừa đi vừa vẽ vòng tròn nhỏ
 *   crossChain  đi CHÉO một mạch; luôn rót ra thành CẶP ngược chiều nên hai dải
 *               đan qua nhau ở giữa màn
 *   arcSweep    khối vòng cung vừa xuống vừa quét ngang
 *   gridMarch   khối lưới RxC đi xuống đều, trôi ngang nhẹ
 *   diveBomb    tiến vào, khựng lại một nhịp, rồi cắm xuống có gia tốc
 */
var GW_SQUAD_PATHS = ['sine', 'loopDown', 'crossChain', 'arcSweep', 'gridMarch', 'diveBomb'];

/**
 * Cách ghép con vào quỹ đạo, hình xếp, và TRẦN TUỔI THỌ (giây, đo ở màn cao
 * 1000 px — chỗ gọi nhân thêm H/1000).
 *
 * `life` chỉ là van an toàn, không phải cách kết thúc bình thường: đường nào
 * cũng tự đưa đoàn ra khỏi màn và chỗ gọi dọn theo mép màn. Có van vì một đợt
 * treo vĩnh viễn là ván không bao giờ sang đợt sau — hỏng nặng hơn nhiều so với
 * việc một đoàn biến mất sớm nửa giây.
 */
function gwSquadPathInfo(path) {
    if (path === 'sine')       return { mode: 'chain', shape: 'line',  life: 11 };
    if (path === 'loopDown')   return { mode: 'rigid', shape: 'line',  life: 11 };
    if (path === 'crossChain') return { mode: 'chain', shape: 'line',  life: 14 };
    if (path === 'arcSweep')   return { mode: 'rigid', shape: 'arc',   life: 14 };
    if (path === 'gridMarch')  return { mode: 'rigid', shape: 'grid',  life: 16 };
    return { mode: 'rigid', shape: 'vee', life: 10 };   // diveBomb
}

/**
 * Quỹ đạo của đoàn ở màn/đợt/thứ tự nào. Chốt theo công thức chứ không bốc thăm
 * — cùng lý do với gwWaveShape: người chơi phải HỌC được màn.
 *
 * Màn 1-2 chỉ có gridMarch và sine: hai hình dễ đọc nhất, một khối đi thẳng và
 * một dải bay ngang. Người mới cần nhìn ra "chúng nó đi theo đội" trước đã.
 */
function gwSquadPath(stage, wave, idx) {
    if (stage <= 2) return (idx % 2 === 0) ? 'gridMarch' : 'sine';
    return GW_SQUAD_PATHS[(stage * 3 + wave * 2 + idx) % GW_SQUAD_PATHS.length];
}

/**
 * Kế hoạch một đợt ĐOÀN.
 *
 *   squads  số đoàn của cả đợt
 *   size    số con một đoàn
 *   gap     giây giữa hai đoàn
 *   speed   px/giây, mỗi quỹ đạo quy ra tốc độ của mình từ số này
 *   lead    giây trễ giữa hai con liền nhau ở kiểu nối đuôi
 *
 * Quân số cố tình THẤP HƠN bản cũ (rush màn 5: 3x4 = 12 con so với 20; swarm
 * màn 5: 5x5 = 25 so với 31). Đợt bay theo đoàn đọc ra dày hơn nhiều so với
 * cùng ngần ấy con bay lẻ — một khối 6 con chiếm nguyên một mảng màn, còn 6 con
 * bay lẻ thì rải mỏng ra khắp nơi. Giữ nguyên quân số cũ là đợt nào cũng kín
 * mặt màn, đúng cái phải tránh.
 */
function gwSquadPlan(stage, kind) {
    stage = Math.max(1, Math.round(stage));
    var swarm = (kind === GW_WAVE_SWARM);
    return {
        swarm:  swarm,
        squads: swarm ? Math.min(8, 4 + Math.floor(stage / 5))
                      : Math.min(6, 3 + Math.floor(stage / 8)),
        size:   swarm ? Math.min(8, 5 + Math.floor(stage / 14))
                      : Math.min(6, 4 + Math.floor(stage / 18)),
        // Đoàn sau không được rót ra khi đoàn trước còn kín màn. 2.3-2.6 giây ở
        // màn đầu, siết dần xuống sàn 1.15 — dưới nữa là hai đoàn chồng lên nhau
        // thành một đám, mất luôn cái "đọc ra từng đoàn".
        gap:    Math.max(1.15, (swarm ? 2.30 : 2.60) - stage * 0.02),
        speed:  (swarm ? 172 : 150) + stage * 4,
        amp:    swarm ? 54 : 66,
        lead:   swarm ? 0.16 : 0.22
    };
}

/**
 * Độ dời {ox, oy} của con thứ i trong đoàn `n` con, theo hình xếp.
 * oy DƯƠNG là cao hơn trên màn (trục y hướng lên).
 *
 *   line     hàng ngang
 *   vee      mũi tên chúc xuống — con giữa thấp nhất
 *   arc      vòng cung võng xuống — con giữa thấp nhất nhưng cong đều, không nhọn
 *   grid     lưới, tối đa 4 cột (rộng hơn là tràn mép màn khi đoàn trôi ngang)
 *   stagger  so le, con lẻ nhô cao nửa hàng
 */
function gwSquadSlot(shape, i, n) {
    var span = Math.min(GW_SQUAD_SPAN * (n - 1), GW_SQUAD_MAX_SPAN);
    var u = n > 1 ? i / (n - 1) : 0.5;
    var c = u - 0.5;                      // -0.5 .. +0.5

    if (shape === 'vee') {
        return { ox: c * span, oy: Math.abs(2 * c) * GW_SQUAD_ROW };
    }
    if (shape === 'arc') {
        return { ox: c * span, oy: ((2 * c) * (2 * c) - 1) * GW_SQUAD_ROW * 0.9 };
    }
    if (shape === 'grid') {
        var cols = Math.min(4, n);
        var rowN = Math.ceil(n / cols);
        var r = Math.floor(i / cols), k = i % cols;
        return {
            ox: (k - (cols - 1) / 2) * GW_SQUAD_SPAN,
            oy: ((rowN - 1) / 2 - r) * GW_SQUAD_ROW
        };
    }
    if (shape === 'stagger') {
        return { ox: c * span, oy: (i % 2) * GW_SQUAD_ROW * 0.55 };
    }
    return { ox: c * span, oy: 0 };       // 'line'
}

/**
 * Vị trí ĐẦU ĐOÀN tại thời điểm t. Hàm thuần, trả {x, y}.
 *
 * `sq` là hồ sơ đoàn do chỗ gọi dựng: {lane, dir, speed, amp, seed, dur}.
 * `px` là hoành độ người chơi — chỉ 'diveBomb' dùng tới.
 *
 * KHÔNG kẹp x vào trong màn: hai đường 'sine' và 'crossChain' phải đi được HẲN
 * ra ngoài mép thì đoàn mới thoát ra và tính là đã dọn. Kẹp lại là cả đoàn dính
 * vào mép màn đứng đó tới hết van an toàn.
 */
function gwSquadPos(path, t, sq, W, H, px) {
    var v = sq.speed, u, cx, cy, k;

    if (path === 'sine') {
        // Bay ngang cả bề rộng màn, vừa đi vừa hạ độ cao và uốn hình sin.
        var x = sq.dir > 0 ? (-70 + v * t) : (W + 70 - v * t);
        u = (sq.dir > 0 ? (x + 70) : (W + 70 - x)) / (W + 140);
        return {
            x: x,
            y: H * 0.86 - u * (H * 0.24) + Math.sin(t * 2.0 + sq.seed) * sq.amp
        };
    }

    if (path === 'loopDown') {
        // "Hình tròn lượn xuống rồi lượn lên": tâm đoàn đi xuống nửa chu kỳ sin
        // rồi quay lên đúng chỗ cũ, đồng thời cả đoàn quay quanh tâm đó. Mốc
        // 1.12H (ngoài mép trên) ở hai đầu nên đoàn vào và ra đều từ trên.
        u = Math.min(1, t / sq.dur);
        cx = W * 0.5 + Math.sin(u * Math.PI * 2 + sq.seed) * (W * 0.22) * sq.dir;
        cy = H * 1.12 - Math.sin(u * Math.PI) * (H * 0.62);
        if (t > sq.dur) cy += (t - sq.dur) * v;   // hết vòng thì vọt hẳn ra ngoài
        return {
            x: cx + Math.cos(t * 2.2 + sq.seed) * sq.amp,
            y: cy + Math.sin(t * 2.2 + sq.seed) * sq.amp * 0.5
        };
    }

    if (path === 'crossChain') {
        // Một mạch chéo. Chỗ gọi luôn rót ra CẶP dir = +1 / -1 cùng lúc, nên hai
        // dải cắt nhau ở quãng giữa màn — "hình chéo đan nhau theo team".
        return {
            x: sq.lane + sq.dir * v * 0.55 * t,
            y: H + 60 - v * 0.95 * t
        };
    }

    if (path === 'arcSweep') {
        return {
            x: W * 0.5 + Math.sin(t * 0.9 + sq.seed) * (W * 0.32) * sq.dir,
            y: H + 70 - v * 0.92 * t
        };
    }

    if (path === 'gridMarch') {
        return {
            x: sq.lane + Math.sin(t * 0.7 + sq.seed) * 46 * sq.dir,
            y: H + 90 - v * 0.88 * t
        };
    }

    // 'diveBomb': tiến vào tới 0.74H trong `dur` giây, khựng một nhịp rồi cắm
    // xuống có gia tốc. Bám theo người chơi nhưng chỉ tới 85% quãng đường —
    // bám đủ 100% là không né được bằng kỹ năng, chỉ né được bằng may.
    if (t < sq.dur) {
        return { x: sq.lane, y: H + 70 - (H * 0.26 + 70) * (t / sq.dur) };
    }
    k = t - sq.dur;
    return {
        x: sq.lane + (px - sq.lane) * Math.min(0.85, k * 0.55),
        y: H * 0.74 - (140 * k + 210 * k * k)
    };
}

/**
 * Dựng đội hình cho MỘT đợt đội hình trong màn.
 *
 * `wave` ở đây là CHỈ SỐ ĐỢT ĐỘI HÌNH (gwFormIndex) và `total` là gwFormTotal,
 * KHÔNG phải số đợt tuyệt đối. Dùng số tuyệt đối thì màn 8 có đợt đội hình thứ
 * hai nằm ở vị trí thứ 4 trong kịch bản, tính ra "wave 4" và nhảy thẳng lên đội
 * hình gần đầy ngay lần chạm trán thứ hai.
 *
 *  • Đợt đội hình CUỐI = đợt nhiều hàng nhất của màn, rồi tới boss.
 *  • Đợt sớm = ít hàng hơn, chỉ lấy các LOẠI YẾU nhất của màn (cuối mảng rows),
 *    đặt ở hàng trên để bay vào từ đỉnh màn. Càng về sau càng nhiều hàng.
 *
 * ĐÃ VÁ (#392): trước đây màn nào có ít đợt đội hình hơn số hàng của lưới thì đợt
 * cuối chưa bao giờ chạm hàng trên cùng — 140/200 màn sau #367, 200/200 trước đó.
 * Nay đợt CUỐI cắt từ đỉnh mảng rows xuống nên hàng đầu đàn luôn có mặt (xem chỗ
 * chọn `picked` bên dưới).
 *
 * Nhờ vậy độ khó trong một màn cũng tăng dần chứ không dồn hết vào một đợt.
 */
function gwBuildFormationWave(stage, wave, total) {
    var shape = gwWaveShape(stage, wave);
    var layout = gwStageLayout(stage);
    var rows = layout.rows;

    // SỐ HÀNG CỦA ĐỢT NÀY — rải đều từ 1 hàng tới ĐỦ hàng theo vị trí của đợt
    // trong màn, chứ không cộng dồn từng nấc một.
    //
    // Bản cũ viết `Math.min(rows.length - 1, wave)` kèm một nhánh
    // `if (wave >= total) return gwBuildFormation(...)` để lo đợt cuối. Nhưng
    // `wave` là CHỈ SỐ ĐỢT ĐỘI HÌNH đếm từ 0 nên giá trị lớn nhất của nó là
    // total - 1: nhánh kia KHÔNG BAO GIỜ chạy. Hậu quả im lặng suốt từ đó:
    // đội hình đầy đủ chưa từng xuất hiện, và HÀNG TRÊN CÙNG (flag — nguồn duy
    // nhất rơi vật phẩm nâng bậc) chưa từng đứng trong một đợt đội hình nào ở
    // các màn 4 hàng. Kiểm lại trên màn 61: đợt đông nhất chỉ có guard+raider+
    // grunt, không có elite ở hàng đầu.
    //
    // Công thức mới rải đều theo VỊ TRÍ của đợt trong màn — đợt cuối là lưới
    // đầy — nhưng kẹp thêm một trần `wave + 1` để không đợt nào nhảy quá MỘT
    // hàng so với đợt trước. Cái kẹp đó không phải cho đẹp: màn nào chỉ có 1-2
    // đợt đội hình (31/200 màn) thì floor(R(wave+1)/t) nhảy thẳng từ 1 hàng lên
    // đủ 4-5 hàng, đo ra màn 65 nặng thêm 176%. Kẹp lại thì màn nặng nhất còn
    // 57%, và tổng 200 màn về -2.9% con / -6.2% máu / -3.5% đạn so bản cũ.
    var t = Math.max(1, total | 0);
    var useRows = Math.min(wave + 1, Math.floor(rows.length * (wave + 1) / t));
    if (useRows < 1) useRows = 1;
    if (useRows > rows.length) useRows = rows.length;

    // lấy các loại YẾU nhất: cuối mảng rows là hàng dưới cùng (grunt), mạnh dần lên trên.
    //
    // TRỪ ĐỢT ĐỘI HÌNH CUỐI của màn: ở đó lấy từ ĐỈNH mảng xuống, tức hàng đầu đàn
    // (flag/elite) chắc chắn có mặt. Màn nào có ít đợt đội hình hơn số hàng của lưới
    // thì cắt từ dưới lên vĩnh viễn bỏ rơi hàng trên cùng — mà flag là nguồn DUY NHẤT
    // rơi vật phẩm nâng bậc, nên 140/200 màn cũ không hề có đường lên bậc. Đó là hỏng
    // đường tiến bộ, không phải một lựa chọn cân bằng.
    //
    // Giữ nguyên SỐ hàng (useRows) và chỉ đổi hàng nào được chọn, nên không có cú nhảy
    // số quân; chỉ nặng thêm ở thành phần. Đo đủ 200 màn: -1,5% quân / +9,6% máu /
    // +8,5% đạn so bản trước #365, vẫn trong ngưỡng ±10% (xem báo cáo #367, #392).
    var picked = (wave >= t - 1) ? rows.slice(0, useRows)
                                 : rows.slice(rows.length - useRows);
    return gwLayoutSlots(picked, layout.cols, shape);
}

/**
 * Đường bay VÀO của một con địch: từ ngoài màn hình về đúng ô của nó.
 * kind chọn cửa vào; idx là thứ tự trong tốp, dùng để rải điểm điều khiển sao cho
 * cả tốp bay thành một dòng chứ không chồng lên nhau.
 *
 * Trả về mảng 4 điểm cho gwBezier.
 */
function gwEntryPath(kind, slot, idx, W, H) {
    var end = { x: slot.x, y: slot.y };
    var j   = idx * 16;   // rải theo thứ tự trong tốp

    if (kind === 'leftLoop') {
        // Vào từ mép trái ở tầm thấp, vòng một vòng lớn rồi vọt lên ô của mình.
        return [
            { x: -60 - j,        y: H * 0.30 },
            { x: W * 0.24,       y: H * 0.04 },
            { x: W * 0.52 + j,   y: H * 1.02 },
            end
        ];
    }
    if (kind === 'rightLoop') {
        return [
            { x: W + 60 + j,     y: H * 0.30 },
            { x: W * 0.76,       y: H * 0.04 },
            { x: W * 0.48 - j,   y: H * 1.02 },
            end
        ];
    }
    if (kind === 'topLeft') {
        // Rơi từ trên xuống rồi tạt ngang vào chỗ — đường ngắn, dùng cho tốp bổ sung.
        return [
            { x: W * 0.12 - j,   y: H + 70 },
            { x: W * 0.05,       y: H * 0.52 },
            { x: W * 0.40,       y: H * 0.42 },
            end
        ];
    }
    if (kind === 'topRight') {
        return [
            { x: W * 0.88 + j,   y: H + 70 },
            { x: W * 0.95,       y: H * 0.52 },
            { x: W * 0.60,       y: H * 0.42 },
            end
        ];
    }
    // 'bottomSplit': chui lên từ dưới đáy, tách hai bên — cửa vào bất ngờ nhất vì
    // người chơi đang đứng ở dưới đó.
    var side = (idx % 2 === 0) ? -1 : 1;
    return [
        { x: W / 2 + side * (40 + j), y: -60 },
        { x: W / 2 + side * W * 0.46, y: H * 0.30 },
        { x: W / 2 + side * W * 0.30, y: H * 0.92 },
        end
    ];
}

var GW_ENTRY_KINDS = ['leftLoop', 'rightLoop', 'topLeft', 'topRight', 'bottomSplit'];

/**
 * Đường LAO XUỐNG từ ô đội hình. from = chỗ đang đứng, px = hoành độ người chơi.
 *
 *   swoop    — bổ nhào vòng cung, tạt qua chỗ người chơi rồi thoát xuống đáy
 *   straight — cắm thẳng vào người chơi (Phi Thân Thẳng Xuống Player)
 *   hook     — đảo sang một bên trước rồi mới quặp vào, đánh lừa hướng né
 *
 * Điểm cuối luôn nằm DƯỚI đáy màn hình: con địch phải bay hẳn ra ngoài thì mới
 * quay vòng lên trở về ô được, giống hệt cách thể loại này vận hành từ đầu.
 */
function gwDivePath(kind, from, px, W, H) {
    var side = (from.x < W / 2) ? 1 : -1;

    if (kind === 'straight') {
        return [
            { x: from.x, y: from.y },
            { x: from.x, y: from.y - 60 },
            { x: px,     y: H * 0.30 },
            { x: px,     y: -70 }
        ];
    }
    if (kind === 'hook') {
        return [
            { x: from.x,                          y: from.y },
            { x: from.x + side * 190,             y: from.y - 20 },
            { x: px - side * 150,                 y: H * 0.24 },
            { x: px + side * 40,                  y: -70 }
        ];
    }
    // 'swoop'
    return [
        { x: from.x,                  y: from.y },
        { x: from.x - side * 120,     y: from.y - 110 },
        { x: px + side * 110,         y: H * 0.20 },
        { x: px - side * 60,          y: -70 }
    ];
}

var GW_DIVE_KINDS = ['swoop', 'swoop', 'straight', 'hook'];

/**
 * Đường QUAY VỀ ô sau khi đã thoát ra khỏi đáy. Con địch xuất hiện lại ở mép trên,
 * hơi lệch sang bên, rồi lượn về đúng ô.
 */
function gwReturnPath(slot, W, H) {
    var side = (slot.x < W / 2) ? -1 : 1;
    return [
        { x: slot.x + side * 120, y: H + 60 },
        { x: slot.x + side * 90,  y: H * 0.86 },
        { x: slot.x - side * 30,  y: slot.y + 70 },
        { x: slot.x,              y: slot.y }
    ];
}
