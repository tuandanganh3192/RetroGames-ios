/**
 * PocketSortGameLayer.js — màn chơi chính của Pocket Sort (chế độ VÔ TẬN).
 *
 * Đây là bản viết lại hoàn toàn. Bản trước dựng cho chế độ Calendar: 38 màn dựng sẵn,
 * kéo-thả coin, dọn sạch bàn là thắng. Ảnh chụp game gốc (IMG_0150..0154) cho thấy chế
 * độ CHÍNH không phải như vậy: bàn gần như trống, coin vào bàn qua nút DROP lấy từ hàng
 * chờ, và mục tiêu là leo bậc coin chứ không có vạch đích. Hai chế độ khác nhau tới mức
 * dùng chung một lớp vẽ chỉ tổ đẻ ra cờ if rối; luật chế độ Calendar vẫn còn nguyên
 * trong PocketSortDefs.js cho lần sau, còn file này chỉ phục vụ chế độ vô tận.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * BỐN QUYẾT ĐỊNH ĐÁNG GHI LẠI
 *
 * 1. CHẠM–CHẠM, KHÔNG KÉO–THẢ. Bản gốc chạm ô nguồn rồi chạm ô đích. Kéo-thả nghe tự
 *    nhiên hơn nhưng ô ở đây cao gần gấp đôi bề ngang và chồng coin che gần hết ô, nên
 *    ngón tay che đúng chỗ cần nhìn. Chạm-chạm còn cho phép đổi ý bằng cách chạm lại ô
 *    nguồn, và tutorial dạy được thành hai bước rõ ràng TAKE rồi PLACE.
 *
 * 2. SPRITE SOI GƯƠNG DỮ LIỆU. this._coins[i][k] luôn là sprite của st.slots[i][k].
 *    Mỗi nước đi: pop n sprite khỏi mảng nguồn TRƯỚC khi gọi ps2Move, push đúng mấy
 *    sprite đó sang mảng đích SAU, rồi mới chạy hoạt hình. Nhờ vậy viên coin bay trên
 *    màn hình đúng là viên coin trong dữ liệu — không dựng lại sprite, không nhấp nháy.
 *
 * 3. LƯU SAU MỖI NƯỚC ĐI, không lưu lúc thoát. Chủ dự án đã than đúng chuyện này ở
 *    Brick Quest: "đang chơi giữa chừng... thoát ra lobby cũng ko có thông số, vào chơi
 *    lại chơi lại từ đầu". Android giết activity chạy nền không báo trước, nên mọi
 *    đường đi qua _endTurn() đều gọi PSProfile.saveRun(ps2Save(st)).
 *
 * 4. RÃNH Ô VẼ BẰNG DrawNode, không dùng ps_grooves.png. File đó là một khối 371x291
 *    chứa SẴN BA cột rãnh; nhét vào một ô dọc là bóp méo. Vẽ tay thì rãnh tự khớp với
 *    `step` của bố cục, tức mỗi vạch rãnh đúng bằng một chỗ đặt coin — nhìn ô trống là
 *    đếm được còn mấy chỗ.
 *
 * Bẫy JSB đã tránh: không drawSolidPoly (drawPoly có màu nền thay thế); không setOpacity
 * trên cc.DrawNode/ccui.Text (alpha nhét vào cc.color); không kéo giãn frame có ô trong
 * suốt (nút DROP là thân đặc + viền vàng tự vẽ, KHÔNG đụng ps_btn_green_wide).
 */

// Thứ tự chồng lớp. Coin dùng PS2_Z_COIN + k nên viên đỉnh chồng (k lớn nhất, nằm THẤP
// nhất trên màn vì chồng treo từ mép trên xuống) luôn nằm trên cùng — đúng thứ mắt hiểu
// là "viên gần mình nhất, viên sắp nhấc".
var PS2_Z_TABLE  = 0;
var PS2_Z_BOARD  = 5;
var PS2_Z_GROOVE = 6;
var PS2_Z_OVL    = 10;
var PS2_Z_COIN   = 20;
var PS2_Z_TAG    = 40;
// Cọc ĐANG NHẤC nằm TRÊN CẢ NHÃN của mọi ô khác (45..54, nhãn của nó là 56).
//
// Cú nhấc 0,64 đường kính cho cọc hàng dưới thò hẳn vào lòng ô hàng trên. Coin của ô
// trên (20..29) thì bị che đúng như phải thế, nhưng NHÃN SỐ của ô trên trước đây ở 40 —
// cao hơn cả cọc đang nhấc (30..39) — nên nó nổi lên trên mặt đồng vừa nhấc. Đó chính là
// "coin 8 bị dưới số 5" trong ảnh anh gửi: đồng 8 nhấc lên, số 5 của ô trên in đè lên nó.
var PS2_Z_SEL    = 45;
var PS2_Z_FLY    = 60;
var PS2_Z_FX     = 70;
var PS2_Z_HUD    = 80;
var PS2_Z_BANNER = 90;
var PS2_Z_DIM    = 120;
var PS2_Z_TUT    = 130;
var PS2_Z_PANEL  = 140;

var PS2_UNDO_MAX = 20;

// Số thẻ nhiệm vụ dựng sẵn. Quét cả 166 màn của bảng gốc thì không màn nào quá 2 thẻ
// (135 màn 1 thẻ, 31 màn 2 thẻ), nhưng ps2StageGoals có thể gom tới 5 màn nếu bảng đổi,
// nên dựng dư một cái. Thẻ thừa chỉ ẩn đi, không tốn gì.
var PS2_GOAL_CARDS = 3;
var PS2_GOAL_GAP   = 10;
// Ba số dưới đây đọc thẳng từ ảnh nền thẻ GỐC (ps_goal_card.png = GoalCardBack2,
// 144x169), không phải ướm bằng mắt — xem chú thích chỗ dựng thẻ trong _buildHud.
var PS2_GOAL_CARD_AR = 0.852;   // 144/169
var PS2_GOAL_ICO_Y   = 0.133;   // tâm ô lõm sẫm (chỗ đặt đồng tiền), so với tâm thẻ
var PS2_GOAL_NUM_Y   = -0.299;  // tâm dải kem đáy (chỗ đặt số còn thiếu)

// Ô KHOÁ CHỈ LÀ MỘT NÉT KHẮC, không có màu nền nào cả. Xem chú thích dài ở nhánh ô khoá
// trong _drawOverlays để biết vì sao — hai số dưới đây là màu của nét khắc đó, đo trên
// IMG_0209 bằng cách quét ngang qua ranh giới hai ô.
var PS2_ENGRAVE_DARK  = [120, 45, 16, 165];
var PS2_ENGRAVE_LIGHT = [176, 86, 38, 140];

/** Đỉnh của hình chữ nhật bo góc. drawPoly tô được vì hình này luôn lồi. */
function ps2RoundPts(x, y, w, h, r) {
    if (r > w / 2) r = w / 2;
    if (r > h / 2) r = h / 2;
    if (r < 1) r = 1;
    var pts = [], i, a;
    var seg = 5;                       // 5 đoạn/góc đủ mượt ở cỡ nút, rẻ hơn 12
    var cx = [x + w - r, x + r, x + r, x + w - r];
    var cy = [y + h - r, y + h - r, y + r, y + r];
    for (i = 0; i < 4; i++) {
        for (a = 0; a <= seg; a++) {
            var ang = (i * 90 + (a / seg) * 90) * Math.PI / 180;
            pts.push(cc.p(cx[i] + Math.cos(ang) * r, cy[i] + Math.sin(ang) * r));
        }
    }
    return pts;
}

/** Tô một khối bo góc. drawPoly chứ KHÔNG drawSolidPoly — JSB không có hàm kia. */
function ps2Round(dn, x, y, w, h, r, fill, lw, line) {
    dn.drawPoly(ps2RoundPts(x, y, w, h, r), fill, lw || 0, line || fill);
}

/** Chỉ viền, không nền — khung chọn ô và khung sáng của tutorial. */
function ps2Frame(dn, x, y, w, h, r, lw, line) {
    dn.drawPoly(ps2RoundPts(x, y, w, h, r), cc.color(0, 0, 0, 0), lw, line);
}

/**
 * Khung XANH ôm trọn một ô, vẽ quanh gốc toạ độ (tâm ô).
 *
 * ══ VÌ SAO KHUNG PHẢI NẰM HẲN RA NGOÀI LÒNG Ô ═════════════════════════════════
 *
 * Bản trước vẽ khung THỤT VÀO 3 px so với mép ô, nét ngoài dày 9 px:
 *
 *     ps2Frame(dn, -cellW/2 + 3, ..., cellW - 6, ..., 12, 9, ...)
 *
 * Nhưng đường kính coin là 0,96 lòng ô (PS2_COIN_K) — nghĩa là trong lòng ô chỉ
 * còn đúng 2% mỗi bên, ô 90 px thì được 1,8 px. Mà drawPoly đặt nét ĐỐI XỨNG qua
 * đường vẽ, nên nét 9 px ở vị trí thụt 3 px trải từ -1,5 px tới +7,5 px tính từ mép
 * ô: nó ăn sâu 5,7 px vào MẶT đồng xu. Đó đúng là "border đè lên coin".
 *
 * Sửa bằng hai việc, làm cả hai chứ không chọn một:
 *
 *   1. ĐẨY RA NGOÀI. Mép trong của nét dày nhất vẫn còn cách mép ô một khoảng.
 *      Chỗ để thì thừa: vách gỗ dọc rộng 0,35 lòng ô, vách ngang 0,61 lòng ô, viền
 *      gỗ ngoài cùng 0,56/0,45 — khung dày nhất ở đây chỉ nhô ra ~0,15 lòng ô nên
 *      không bao giờ chạm ô bên cạnh (kiểm bằng ps_layout_check.js).
 *   2. HẠ XUỐNG DƯỚI COIN. Kể cả lúc cụm coin được nhấc lên 0,64 đường kính và nhô
 *      hẳn ra khỏi miệng rãnh, khung vẫn nằm dưới nên không có nét nào cắt ngang
 *      mặt đồng — bên gọi phải addChild ở z NHỎ HƠN PS2_Z_COIN.
 */
function ps2CellRing(dn, L) {
    var lw   = Math.max(3, Math.round(L.cellW * 0.05));
    var halo = lw + Math.max(2, Math.round(lw * 1.2));
    var pad  = Math.ceil(halo / 2) + Math.max(3, Math.round(L.cellW * 0.03));
    var x = -L.cellW / 2 - pad, y = -L.cellH / 2 - pad;
    var w = L.cellW + pad * 2,  h = L.cellH + pad * 2;
    var r = Math.max(8, Math.round(L.cellW * 0.20));
    ps2Frame(dn, x, y, w, h, r, halo, cc.color(120, 255, 130, 80));
    ps2Frame(dn, x, y, w, h, r, lw,   cc.color(160, 255, 160, 255));
    return pad + halo / 2;                 // nhô ra bao nhiêu px, cho script kiểm
}

/**
 * Tô một hình BẦU DỤC. Ellipse là hình lồi nên drawPoly tô được — vẫn drawPoly chứ
 * không drawSolidPoly (JSB không có hàm kia), và cũng không dùng drawCircle rồi kéo
 * scaleX: DrawNode kéo giãn thì nét viền méo theo.
 *
 * Nút DROP của bản gốc là ba lớp bầu dục lồng nhau chứ không phải hình chữ nhật bo
 * góc — đo trên ảnh: ở cột x=200 (gần mép trái) tấm kem chỉ cao 174 px trong khi lòng
 * vòng vàng cao 218 px, tức hai đầu THÓT lại. Bo góc kiểu capsule thì hai đầu vẫn
 * thẳng đứng, nhìn ra viên thuốc con nhộng.
 */
function ps2EllipsePts(cx, cy, rx, ry, seg) {
    var pts = [], i;
    seg = seg || 40;
    for (i = 0; i < seg; i++) {
        var a = i / seg * Math.PI * 2;
        pts.push(cc.p(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry));
    }
    return pts;
}

function ps2Ellipse(dn, cx, cy, rx, ry, fill) {
    if (rx < 1) rx = 1;
    if (ry < 1) ry = 1;
    dn.drawPoly(ps2EllipsePts(cx, cy, rx, ry), fill, 0, fill);
}

/** Thân nút + dải sáng, theo màu. Hàm chứ không phải hằng: cc.color cần cc dựng xong. */
function ps2BtnInk(kind) {
    if (kind === 'red')    return [cc.color(206, 66, 56, 255),  cc.color(238, 112, 96, 255)];
    if (kind === 'yellow') return [cc.color(228, 162, 38, 255), cc.color(250, 206, 96, 255)];
    return [cc.color(74, 173, 56, 255), cc.color(124, 208, 84, 255)];
}

/**
 * Vẽ một nút bo góc: vành kem — thân — dải sáng nửa trên.
 *
 * VÌ SAO KHÔNG DÙNG ps_btn_* NỮA. Bộ ảnh nút là 142x156, CAO hơn rộng, góc bo rất
 * tròn; PSAssets.makeButton chỉ setScaleX/setScaleY nên kéo phi tỉ lệ. Nút DROP rộng
 * 430 cao 102 ăn hệ số 3,03 ngang và 0,65 dọc — bán kính góc bị kéo theo, thành nửa
 * hình bầu dục dài hơn 100 px mỗi bên, và vành kem dày 9 px trong ảnh nở thành vòng
 * kem to đùng. Cả nút đọc ra một viên thuốc con nhộng thay vì hình chữ nhật bo góc.
 * Ghi chú "khối bo góc ĐẶC nên co giãn tự do" ở makeButton chỉ đúng cho nút gần vuông.
 *
 * ps2Round nhận thẳng bán kính nên hình giữ nguyên ở mọi tỉ lệ.
 *
 * Vành kem dày theo chiều CAO: nút ở đây lúc nào cũng dẹt, lấy theo chiều rộng thì máy
 * to có vành dày 30 px.
 */
function ps2Btn(dn, x, y, w, h, kind) {
    var ink = ps2BtnInk(kind);
    var rim = Math.max(3, Math.round(h * 0.07));
    var rad = Math.round(h * 0.30);
    ps2Round(dn, x, y, w, h, rad, cc.color(246, 232, 200, 255));
    ps2Round(dn, x + rim, y + rim, w - rim * 2, h - rim * 2, Math.max(4, rad - rim), ink[0]);
    // Dải sáng cắt vào hai bên thêm chút nữa để mép nó không chạm vành kem — chạm thì
    // nhìn ra hai lớp viền chứ không ra chỗ bắt sáng.
    var gx = x + rim + Math.round(h * 0.10);
    ps2Round(dn, gx, y + Math.round(h * 0.52), w - (gx - x) * 2, Math.round(h * 0.34),
             Math.max(3, Math.round(h * 0.16)), ink[1]);
}

/** Chữ chuẩn của game: font gốc + viền tối, vì mặt bàn gỗ nâu nuốt chữ không viền. */
function ps2Text(s, size, color, outline) {
    var t = new ccui.Text('' + s, PS_FONT, size);
    t.setAnchorPoint(cc.p(0.5, 0.5));
    t.setColor(color || cc.color(255, 255, 255));
    if (t.enableOutline && outline !== false) {
        t.enableOutline(cc.color(58, 26, 12, 255), Math.max(2, Math.round(size / 7)));
    }
    return t;
}

/**
 * Số bậc in trên mặt đồng xu. KHÁC ps2Text ở chỗ không viền.
 *
 * ps2Text bọc viền nâu vì chữ HUD nằm trên mặt bàn gỗ nâu, không viền thì chìm. Số bậc
 * thì nằm trong lòng ellipse tối khoét giữa mặt đồng xu — đã tương phản sẵn. Bọc thêm
 * viền dày size/7 ở đó là nét chữ bè ra, các chữ số dính vào nhau, và cái viền nâu cắt
 * đồng xu làm hai. Thay bằng bóng chìm một hướng: mặt đồng xu là chỗ LÕM nên chữ phải
 * đổ bóng xuống dưới, giống hệt bản gốc.
 *
 * Màu mực do bên gọi đặt sau bằng setColor(ps2TierInk(bậc)) — xem PS2_INK.
 */
function ps2CoinNum(size) {
    var t = new ccui.Text('', PS_FONT, size);
    t.setAnchorPoint(cc.p(0.5, 0.5));
    if (t.enableShadow) {
        t.enableShadow(cc.color(0, 0, 0, 110),
                       cc.size(0, -Math.max(1, Math.round(size * 0.07))), 0);
    }
    return t;
}

/**
 * Xem một quảng cáo có thưởng rồi chạy onReward.
 *
 * CasualAds chỉ có cửa hồi sinh và cửa hết ván, không có cửa "xem lấy đồ", nên dựng tại
 * chỗ theo đúng khuôn CasualAds._playRevive: chốt kết quả MỘT lần, có đồng hồ canh vì
 * callback đóng quảng cáo không chắc được gọi, và kho rỗng thì trả lời NGAY thay vì để
 * người chơi nhìn màn hình trống tưởng game treo.
 */
function ps2WatchAd(onReward, onFail) {
    var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
    if (!ads || !ads.isRewardedForRewardReady()) { if (onFail) onFail(); return; }

    var rewarded = false, settled = false, timer = null;
    // onReward/onFail dựng node mới (thuê ô, nhãn, popup), nên đi qua
    // CasualAds.afterAd: chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL
    // có thể chưa về. Xem chú thích dài ở CasualAds.afterAd (#535).
    var settle = function () {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        CasualAds.afterAd(function () {
            if (rewarded) { if (onReward) onReward(); } else { if (onFail) onFail(); }
        });
    };
    timer = setTimeout(settle, 30000);
    var shown = ads.showRewardedForReward(function () { rewarded = true; }, settle);
    if (!shown) settle();
}


var PocketSortGameLayer = cc.Layer.extend({

    ctor: function () {
        this._super();

        this._st      = null;
        this._L       = null;
        this._coins   = [];     // _coins[i][k] soi gương st.slots[i][k]
        this._tags    = [];     // nhãn bậc in trên viên đỉnh của mỗi ô
        this._ovl     = [];     // lớp phủ ô khoá / ô mua / ô thuê
        this._sel     = -1;     // ô đang chọn, -1 = chưa chọn gì
        this._busy    = false;  // đang chạy hoạt hình, khoá chạm
        this._ready   = false;
        this._leaving = false;
        this._undo    = [];
        this._tut     = null;
        this._rentT   = 0;
        this._panel   = null;   // bảng đang mở (cài đặt / cửa hàng); nuốt hết chạm
        this._bannerDirty = false; // banner về lúc đang bận, chờ chỗ an toàn để dựng lại
        this._boost   = null;   // chế độ đang chờ chọn ô: 'swap' | 'magnet' | 'tow'
        this._boostA  = -1;     // ô nguồn của SWAP (cần hai cú chạm)
        this._over    = false;
        this._adWait  = false;  // đang chờ quảng cáo chèn của RESTART RUN (#533)

        return true;
    },

    onEnter: function () {
        this._super();

        var size = cc.director.getWinSize();
        this._W = size.width;

        // ══ BANNER NEO DƯỚI ═══════════════════════════════════════════════════
        //
        // Bản trước gắn banner KHÔNG truyền anchor, mà CasualAds.attachBanner mặc
        // định là Top — banner nằm đè lên dải ví và chữ LEVEL. Cách bù cũng sai
        // theo: hạ `_H` xuống để "cả cảnh tụt xuống". Nó chỉ đúng với neo trên, và
        // ngay cả thế thì mọi popup dùng chung (Popups.js đọc layer._H) cũng bị co
        // theo, dim không phủ hết màn.
        //
        // Giờ neo DƯỚI (xem lời gọi attachBanner cuối hàm): `_H` giữ nguyên chiều
        // cao THẬT của màn, còn dải banner được chừa bằng tham số botY của
        // psLayout2 — nó nâng `barY` lên, kéo theo nút DROP và bàn, trong khi dải
        // ví/LEVEL vẫn bám mép trên. Cả hai trạng thái (có/không banner) đều là
        // cùng một phép tính, chỉ khác một con số, nên không có chỗ nào đè nhau.
        this._H0 = size.height;
        try { this._bannerH = CasualAds.bannerHeight() || 0; } catch (exb) { this._bannerH = 0; }
        this._H = this._H0;
        this._L = psLayout2(this._W, this._H, 0, this._bannerH);

        // Popups.js dùng chung đọc đúng biến này để lấy font của game đang mở.
        this._uiFont = PS_FONT;

        PocketSortSoundEngine.init();

        var self = this;
        PSAssets.preload(function () {
            if (self._leaving) return;
            // Ván phải được NẠP TRƯỚC khi dựng bàn: bố cục bây giờ phụ thuộc số hàng
            // đang dùng (xem ps2VisRows), mà số hàng chỉ đọc ra được từ trạng thái ván.
            // Dựng bàn trước rồi mới nạp ván thì lần đầu vào game luôn vẽ đủ ba hàng,
            // rồi khung sau mới co lại — người chơi thấy bàn giật một cái ngay lúc mở.
            self._loadRun();
            self._L = psLayout2(self._W, self._H, ps2VisRows(self._st), self._bannerH);
            PSAssets.setCoinWidth(self._L.coinD);
            self._buildScene();
            self._startRun();
            self._ready = true;
            self.scheduleUpdate();
        });

        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._onBack();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);

        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { self._onTap(t.getLocation()); return true; },
            onTouchEnded: function () { }
        });
        cc.eventManager.addListener(this._touchLsn, this);

        // Gắn banner NEO DƯỚI. Đây là ngoại lệ mà ghi chú của CasualAds.attachBanner
        // đòi phải có lý do riêng, và ở đây có: đỉnh màn là dải ví + chữ LEVEL + tấm
        // nhiệm vụ — ba thứ CHỮ, neo trên là banner đè thẳng lên chúng. Còn đáy màn,
        // sau khi psLayout2 nâng barY lên, là dải trống hoàn toàn: thanh công cụ và
        // nút DROP đã dịch lên trên banner, không còn nút nào nằm dưới nữa.
        //
        // Quảng cáo hầu như LUÔN về muộn: lần đo trên máy, vào màn thấy đủ ba item,
        // vài giây sau banner lên và cắt mất nửa dưới hàng item. Bản trước bỏ qua hẳn
        // trường hợp này (`if (self._ready) return;`) vì sợ đổi _L mà hình đã vẽ theo
        // toạ độ cũ thì bấm ô này ăn ô kia. Nỗi sợ đó đúng, nhưng cách chữa không phải
        // là mặc kệ — mà là dựng lại CẢ hình LẪN _L một lượt, đúng như _relayout vẫn
        // làm giữa ván mỗi khi mở thêm một hàng ô.
        CasualAds.attachBanner(this, 'PocketSort', function (h) {
            if (self._leaving || self._bannerH === h) return;
            self._bannerH = h;
            if (!self._ready) { self._L = psLayout2(self._W, self._H, 0, h); return; }
            self._applyBannerH();
        }, (typeof MyGameAds !== 'undefined' && MyGameAds.BannerAnchor)
               ? MyGameAds.BannerAnchor.Bottom : 0);
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._leaving = true;
        this.unscheduleAllCallbacks();
        this._super();
    },

    _onBack: function () {
        if (this._panel) { this._closePanel(); return; }
        _showExitPopup(this);
    },

    // ─── Dựng cảnh ───────────────────────────────────────────────────────────

    _buildScene: function () {
        var L = this._L, i;

        // _world ôm mọi thứ thuộc về BÀN. Rung màn hình lúc gộp chỉ rung nút này, HUD
        // đứng yên — HUD rung theo thì số gem nhảy loạn, nhìn như lỗi vẽ.
        this._world = new cc.Node();
        this.addChild(this._world, 0);

        // Nền gỗ phủ CẢ màn (_H0), không co theo _H: dải chừa cho banner vẫn phải
        // có nền, vì quảng cáo về chậm vài giây và trước lúc đó chỗ ấy là vệt trống.
        var table = PSAssets.makeWood('table', this._W, this._H0 || this._H);
        table.setAnchorPoint(cc.p(0, 0));
        table.setPosition(0, 0);
        this._world.addChild(table, PS2_Z_TABLE);

        var board = PSAssets.makeWood('board', L.boardW, L.boardH);
        board.setAnchorPoint(cc.p(0, 0));
        board.setPosition(L.boardX, L.boardY);
        this._world.addChild(board, PS2_Z_BOARD);

        // Viền nổi quanh tấm gỗ: hai đường, đậm ngoài nhạt trong. Đủ để tấm gỗ tách khỏi
        // mặt bàn cùng tông mà không phải thêm file ảnh nào.
        var rim = new cc.DrawNode();
        ps2Frame(rim, L.boardX + 1, L.boardY + 1, L.boardW - 2, L.boardH - 2, 16, 3,
                 cc.color(88, 42, 22, 235));
        ps2Frame(rim, L.boardX + 5, L.boardY + 5, L.boardW - 10, L.boardH - 10, 13, 2,
                 cc.color(196, 122, 66, 130));
        this._world.addChild(rim, PS2_Z_BOARD + 1);

        this._grooveDn = new cc.DrawNode();
        this._world.addChild(this._grooveDn, PS2_Z_GROOVE);

        // KHÔNG CÒN DrawNode KHUNG Ô ĐANG CHỌN.
        //
        // Chỗ này từng có this._selDn để vẽ viền xanh ôm ô đang chọn. Chủ dự án bỏ:
        // "lúc chọn ko cần border, chỉ cần khối coin nổi lên thôi". Bỏ hẳn cái node chứ
        // không chỉ bỏ nét vẽ — giữ lại là giữ luôn cú dn.clear() chạy mỗi lần chạm ô,
        // mà clear-rồi-vẽ-lại DrawNode nhiều lần chính là đường vào SIGSEGV đã dính ở
        // Two Cars. Viền xanh vẫn còn, nhưng chỉ ở đúng khoảnh khắc GỘP THẬT (_mergeFx).
        this._fx = new cc.Node();
        this._world.addChild(this._fx, PS2_Z_FX);

        // ══ #191 — BÀN SÁNG LÊN KHI ĐANG CẦM MÓN ĐỒ ═══════════════════════════════
        // Anh: "khi dùng item có hiệu ứng bàn sáng lên, chỉ item đó sáng". Trước đây dấu
        // hiệu duy nhất nằm dưới chân màn (ô booster phập phồng) trong khi mắt người chơi
        // đang ở giữa bàn — nên bấm SWAP xong nhìn lên chẳng thấy gì đổi.
        //
        // Vệt sáng nằm Ở DƯỚI coin (PS2_Z_GROOVE + 2, coin ở 20): nó rọi lên mặt gỗ và
        // rãnh ô, không phủ trắng lên coin. Một SPRITE ảnh gốc ps_glow chứ không phải
        // DrawNode vẽ lại mỗi khung — bài học SIGSEGV ở Two Cars.
        var lit = PSAssets.make('glow', 0);
        var ls  = lit.getContentSize();
        if (ls.width > 0 && ls.height > 0) {
            lit.setScaleX(L.boardW * 1.06 / ls.width);
            lit.setScaleY(L.boardH * 1.10 / ls.height);
        }
        lit.setPosition(L.boardX + L.boardW / 2, L.boardY + L.boardH / 2);
        lit.setOpacity(0);
        lit.setVisible(false);
        this._world.addChild(lit, PS2_Z_GROOVE + 2);
        this._litFx = lit;

        for (i = 0; i < PS_SLOTS; i++) {
            this._coins.push([]);

            // 0,54 chứ không phải 0,40 như bản cũ: đo chữ số trên ảnh gốc ra chiều cao
            // nét ≈ 0,33 đường kính, mà cỡ chữ của ccui.Text lớn hơn chiều cao nét chừng
            // 1,4 lần. Cỡ cũ cho ra chữ số bé tí lọt thỏm trong ellipse.
            var tag = ps2CoinNum(Math.max(12, Math.round(L.coinD * 0.54)));
            tag.setVisible(false);
            this._world.addChild(tag, PS2_Z_TAG);
            this._tags.push(tag);

            var p = psSlotPos2(L, i);
            var ovl = new cc.Node();
            ovl.setPosition(p.x, p.y);
            this._world.addChild(ovl, PS2_Z_OVL);
            this._ovl.push(ovl);
        }

        this._buildHud();
        this._buildDrop();
        this._buildBar();
    },

    /**
     * Vẽ lại toàn bộ rãnh. Gọi lại mỗi khi trạng thái ô đổi (mua ô, thuê hết hạn, mở
     * khoá) chứ không gọi mỗi khung hình — DrawNode vẽ lại là dựng lại cả buffer.
     */
    _drawGrooves: function () {
        var L = this._L, dn = this._grooveDn, i, k;
        dn.clear();

        for (i = 0; i < PS_SLOTS; i++) {
            if (this._st.states[i] !== PS_SLOT_OPEN) continue;

            var p = psSlotPos2(L, i);
            // Rãnh rộng ĐÚNG BẰNG ô, không thụt vào 5 px như bản cũ. Ô khoá / ô mua ở
            // _drawOverlays vẫn vẽ nguyên cellW, nên thụt riêng chỗ này là hàng trên
            // (toàn ô khoá) trông rộng hơn hẳn hàng dưới — bàn gãy làm hai tầng.
            var x = p.x - L.cellW / 2, y = p.y - L.cellH / 2;
            var w = L.cellW, h = L.cellH;

            // Lòng rãnh tối hơn mặt gỗ: ô là chỗ LÕM, không phải miếng dán lên bàn.
            // Màu đo thẳng trên IMG_0209: mặt khía #692f28, vạch ngăn #4e1f17.
            ps2Round(dn, x, y, w, h, 9, cc.color(105, 47, 40, 255), 2,
                     cc.color(78, 31, 23, 255));

            // ══ MƯỜI KHÍA NGANG — TRẢ LẠI ĐÚNG CHỖ ĐÃ XOÁ NHẦM ═══════════════════
            //
            // Bản trước em xoá dãy khía này và thay bằng ba vệt bóng ở miệng rãnh, lấy lý
            // do là Table.png trong bundle `tutorials` vẽ rãnh trơn. Sai, và anh chỉ đúng
            // mặt: "slot mở có các sọc ngang, soi thật kĩ để tìm đúng art".
            //
            // Table.png không chứng minh được gì: nó là hình BÓNG TRẮNG một màu (silhouette
            // dạy người chơi), mọi chi tiết bên trong đều bị bôi trắng — dùng nó để kết
            // luận "rãnh không có vạch" thì cũng như dùng biển báo giao thông để kết luận
            // ô tô không có cửa sổ.
            //
            // Bằng chứng thật là chỗ đáng ra phải nhìn từ đầu: cắt IMG_0209 ở khoảng TRỐNG
            // của một ô đang vơi (x 134..320, y 1180..1440) thì thấy rõ mồn một dãy vạch
            // ngang. Đo được vạch ở y = 1206, 1242, 1278, 1313, 1347, 1382, 1416 — bước
            // 35,0 px trên màn 1242, đúng bằng bước xếp chồng xu. Tức là mỗi khía = MỘT
            // CHỖ ĐẶT XU, hệt như đo lần đầu đã kết luận.
            //
            // Nên bước khía lấy thẳng L.step chứ không chia đều chiều cao ô, và mốc lấy
            // từ psCoinPos2: có thế thì lúc ô vơi nửa chừng, viên xu cuối mới ngồi khít
            // một khía chứ không nằm chèn lên vạch.
            var step  = Math.max(4, L.step);
            var sepH  = Math.max(1, Math.round(step * 0.10));   // 3,5/35 trên ảnh gốc
            var litH  = Math.max(1, Math.round(step * 0.22));
            var seat0 = y + h - L.lip - L.coinH / 2;            // tâm chỗ đặt xu số 0
            var xa = x + 3, xb = x + w - 3;
            for (k = 1; k <= PS_CAP; k++) {
                var yb = seat0 - (k - 0.5) * step;
                if (yb <= y + 3) break;
                if (yb + sepH >= y + h - 3) continue;
                // Mỗi khía sáng dần về phía ĐÁY nó (#6e322a) rồi tối sập ở vạch ngăn —
                // đó là cái làm dãy khía ra chiều sâu chứ không phải mấy đường kẻ phẳng.
                var lit = Math.min(litH, y + h - 3 - (yb + sepH));
                if (lit > 0) {
                    dn.drawSolidRect(cc.p(xa, yb + sepH), cc.p(xb, yb + sepH + lit),
                                     cc.color(110, 50, 42, 255));
                }
                dn.drawSolidRect(cc.p(xa, yb), cc.p(xb, yb + sepH),
                                 cc.color(78, 31, 23, 255));
            }
        }
    },

    // ─── Coin: sprite soi gương dữ liệu ──────────────────────────────────────

    /** Đặt sprite thứ k của ô i về đúng chỗ và đúng lớp. */
    _place: function (i, k) {
        var sp = this._coins[i][k];
        if (!sp) return;
        var p = psCoinPos2(this._L, i, k);
        sp.stopAllActions();
        sp.setPosition(p.x, p.y);
        sp.setLocalZOrder(PS2_Z_COIN + k);
        sp.setScale(1);
    },

    /** Dựng lại toàn bộ sprite của một ô từ dữ liệu. Dùng lúc nạp ván và sau khi gộp. */
    _rebuild: function (i) {
        var arr = this._coins[i], k;
        for (k = 0; k < arr.length; k++) {
            if (arr[k] && arr[k].getParent()) arr[k].removeFromParent();
        }
        arr.length = 0;

        var s = this._st.slots[i];
        for (k = 0; k < s.length; k++) {
            var sp = PSAssets.makeCoin3d(psTier(s[k]), this._L.coinD);
            this._world.addChild(sp, PS2_Z_COIN + k);
            arr.push(sp);
            this._place(i, k);
        }
        this._retag(i);
    },

    _rebuildAll: function () {
        for (var i = 0; i < PS_SLOTS; i++) this._rebuild(i);
    },

    /**
     * Nhãn bậc in trên viên ĐỈNH chồng. Chỉ một nhãn cho cả ô: viên đỉnh là viên duy
     * nhất lộ trọn mặt, mấy viên sau chỉ hở vành nên in số lên là chữ đè lên vành.
     */
    _retag: function (i) {
        var s = this._st.slots[i], t = this._tags[i];
        // Nhãn có thể đang chạy dở cú đi theo cụm nhấc của _drawSel; không dừng thì
        // setPosition bên dưới bị action ghi đè lại ngay khung hình sau.
        t.stopAllActions();
        t.setLocalZOrder(PS2_Z_TAG);   // trả lớp về mặc định sau cú nhấc (xem PS2_Z_SEL)
        if (!s.length || this._st.states[i] !== PS_SLOT_OPEN) { t.setVisible(false); return; }
        t.setVisible(true);
        var tier = psTier(s[s.length - 1]);
        t.setString('' + tier);
        t.setColor(ps2TierInk(tier));      // mực ăn theo màu đồng xu, xem PS2_INK
        var p = psCoinPos2(this._L, i, s.length - 1);
        t.setPosition(p.x, p.y - Math.round(this._L.coinH * 0.07));
    },

    // ─── HUD ─────────────────────────────────────────────────────────────────
    //
    // Bố cục bám ảnh gốc IMG_0154 nhưng ép vào hai dải mà psLayout2 chừa ra (42 px và
    // 78 px). Ảnh gốc chừa hẳn 340/2688 chiều cao cho phần đầu; ở đây chỉ 150, vì bàn
    // được ưu tiên to hơn. Đổi lại mọi cụm phải TỰ CHỪA CHỖ chứ không căn theo bề rộng
    // chữ: chữ "LEVEL 12" dài hơn "LEVEL 1" nên căn theo chữ là kiểu đè nhau mà chủ dự
    // án đã bắt được ở mấy game trước. Mọi ô dưới đây có toạ độ cố định và được script
    // kiểm bố cục khẳng định là không giao nhau.

    _hudBoxes: function () {
        var L = this._L, W = this._W;
        var pillH = 34, pillY = L.pillY + Math.round((L.pillH - pillH) / 2);
        // qh bám L.queueH chứ không đóng cứng: khối đầu co được (vòng ép dải cố định ở
        // psLayout2), mà số đóng cứng nằm đây thì tấm mục tiêu vẫn to như cũ rồi thò
        // ngược lên dòng LEVEL — đúng kiểu lỗi "sửa một đầu quên đầu kia".
        var pad = L.padX, avail = W - pad * 2, qy = L.queueY + 2;
        var qh = Math.max(40, (L.queueH || 78) - 4);

        // Bề rộng CHIA THEO MÀN, không đóng cứng.
        //
        // Bản đầu em đóng cứng 190 / 118 / 62 / 76 / 100 px vì máy test là 900x1600, chỗ
        // nào cũng thừa. Script kiểm bố cục (ps-layout-check.js) dựng thử ở 375x667 và
        // 414x736 rồi chỉ mặt ra 20 chỗ đè nhau: "lvl đè heart", "q2 đè f0", "cart đè b0",
        // "gear đè b2". Đúng loại lỗi chủ dự án bắt được nhiều nhất ở game khác ("border
        // đè vào text", "chữ đè nhau"), chỉ khác là lần này bắt được trước khi lên máy.
        //
        // Cách chia: hàng A ba viên thuốc, hàng B tấm nhiệm vụ bên trái + 3 nút chức năng
        // bên phải, hàng C giỏ + bánh răng ở hai mép và ba booster ở giữa.

        // Hàng trên giờ chỉ còn HAI cụm (LEVEL trái, kim cương phải) chứ không phải ba
        // viên thuốc chia đôi bề ngang như bản trước — ô tim đã gỡ từ mục #130.
        var pillW = Math.min(118, Math.floor(avail * 0.30));
        var lvlW  = Math.min(200, avail - pillW - 16);

        // GIỎ HÀNG ĐÃ GỠ, bánh răng dọn về đúng chỗ nó.
        //
        // Ảnh gốc có giỏ hàng vì bản gốc bán gem bằng tiền thật. Ở đây không có gì để
        // bán — bảng shop mở ra chỉ là mấy dòng chữ. Chủ dự án chốt: "ko có shop nên bỏ
        // đi, để setting sang đấy". Nên góc TRÁI giờ là bánh răng, góc phải bỏ trống, và
        // ba booster chiếm trọn phần còn lại thay vì nép vào giữa hai cái nút.
        //
        // Ô BOOSTER LÀ Ô VUÔNG, không phải thẻ nằm ngang.
        //
        // Bản cũ để mỗi ô rộng tới 120 x 52 rồi tự vẽ khối bo góc bằng DrawNode, icon nép
        // trái và chữ "x2" nép phải. Đo trên ảnh chủ dự án gửi (IMG_0210) thì ô gốc là
        // 112 x 118 px trên màn rộng 1242 — tức GẦN VUÔNG, icon nằm giữa và số lượt là
        // một huy hiệu tròn đè lên góc dưới-phải. Ảnh nền chính là ButtonSlotOrange /
        // ButtonSlotLocked (đã có sẵn: ps_slot_orange / ps_slot_lock), nên ô phải vuông
        // thì mới đặt ảnh vào được mà không kéo méo.
        // BÁNH RĂNG XUỐNG GÓC DƯỚI-PHẢI, ĐÚNG CHỖ ẢNH GỐC ĐẶT NÓ.
        //
        // Lệnh trước ("settings cho lên góc trên trái, level dịch ra giữa") bị chính ảnh
        // gốc phủ nhận, và anh chốt lại bằng "Xếp lại UI giống ảnh". Soi IMG_0209: hàng
        // đáy chạy giỏ hàng — ba booster — BÁNH RĂNG, còn góc trên-trái là chữ "LEVEL 10"
        // với dãy thẻ mục tiêu ngay dưới nó. Giỏ hàng thì mình đã gỡ (không có gì để bán),
        // nên hàng đáy còn ba booster ở giữa và bánh răng chốt mép phải.
        //
        // Về lại dải đáy thì bánh răng cũng lấy lại được cỡ 56 của bản đầu — ở hàng trên
        // nó bị dòng LEVEL cao 36 px kẹp xuống 40.
        var gearW = Math.min(56, L.barH - 10);
        var gearX = W - pad - gearW;
        var gearY = L.barY + Math.round((L.barH - gearW) / 2);

        // Ba ô booster CĂN GIỮA cả bề ngang màn và ăn gần trọn chiều cao dải đáy.
        // Cạnh ô = min(72, dải đáy trừ hai vành 6 px, và phần chia đều theo bề ngang SAU
        // KHI đã nhường chỗ cho bánh răng — quên vế cuối là ô thứ ba chui vào bánh răng
        // ở màn hẹp.
        var bGap  = 16;
        var bw    = Math.min(72, L.barH - 12,
                             Math.floor((avail - gearW - 14 - bGap * 2) / 3));
        var bTotal = bw * 3 + bGap * 2;
        var bx0   = Math.round((W - bTotal) / 2);
        if (bx0 + bTotal > gearX - 10) bx0 = gearX - 10 - bTotal;
        if (bx0 < pad) bx0 = pad;
        var by    = L.barY + Math.round((L.barH - bw) / 2);

        // Chữ LEVEL chốt MÉP TRÁI, thẳng hàng với dãy thẻ mục tiêu ngay dưới nó — ảnh gốc
        // xếp hai thứ này thành một khối lề trái, không phải hai thứ rời căn giữa.
        var lvlX = pad;

        // NÚT DROP KHOÁ ĐÚNG TỈ LỆ ẢNH GỐC.
        //
        // Bản cũ cho nút ăn gần trọn bề ngang bàn (min(boardW-30, 430)) trên chiều cao
        // 48..102, ra tỉ lệ 3,8:1 tới 4,2:1. Đo trên ảnh chủ dự án gửi (IMG_0210) thì nút
        // gốc là 412 x 176 = 2,341:1 và chỉ rộng bằng 54,8% bàn — nó là một viên thuốc
        // gọn nằm giữa, không phải cái thanh chắn ngang màn.
        //
        // Khoá tỉ lệ không chỉ để giống ảnh: nút giờ là ẢNH 9-slice, mà 9-slice kéo quá
        // tay thì dải giữa bị bè ra trông thấy. Khoá rồi thì ruột nút (cụm đồng + chữ)
        // chỉ còn là phần trăm cố định — hết sạch loại lỗi "chữ đè lên đồng ở màn hẹp".
        // Chiều cao ưu tiên giữ nguyên; chỉ khi bàn quá hẹp mới hạ theo bề ngang.
        var dropH = L.dropH;
        var dropW = Math.round(dropH * PS2_DROP_AR);
        var dropMax = Math.min(L.boardW - 30, 430);
        if (dropW > dropMax) { dropW = dropMax; dropH = Math.round(dropW / PS2_DROP_AR); }

        return {
            lvl:   { x: lvlX, y: pillY, w: lvlW, h: pillH },
            gem:   { x: W - pad - pillW,         y: pillY, w: pillW, h: pillH },
            // Ô NHIỆM VỤ ăn TRỌN bề ngang hàng.
            //
            // Ba thứ từng chia hàng này với nó đều đã bị gỡ theo lệnh "giữ kim cương
            // thôi": hai ô hàng chờ (bản gốc không cho xem trước, và chính chúng là lý
            // do mỗi lần DROP chỉ ra một bậc — xem ps2Drop trong PocketSortDefs.js), rồi
            // đến ô tim và ba tấm live-ops. Không co tấm nhiệm vụ lại cho "cân": nó là
            // thứ DUY NHẤT nói cho người chơi biết màn này phải làm gì, để nó rộng hết
            // cỡ thì đọc được từ xa mà không cần nhìn kỹ.
            goal:  { x: pad, y: qy, w: avail, h: qh },
            drop:  { x: Math.round((W - dropW) / 2),
                     y: L.dropY + Math.round((L.dropH - dropH) / 2),
                     w: dropW, h: dropH },
            gear:  { x: gearX, y: gearY, w: gearW, h: gearW },
            b0:    { x: bx0,                     y: by, w: bw, h: bw },
            b1:    { x: bx0 + bw + bGap,         y: by, w: bw, h: bw },
            b2:    { x: bx0 + (bw + bGap) * 2,   y: by, w: bw, h: bw }
        };
    },

    _buildHud: function () {
        var B = this._hudBoxes(), self = this;
        this._B = B;

        this._hud = new cc.Node();
        this.addChild(this._hud, PS2_Z_HUD);

        // VIÊN THUỐC KIM CƯƠNG LÀ ẢNH GỐC, không còn ps2Round.
        //
        // Bản gốc dùng PlateBackHudProgress.png (54x168 -> đã rút ra ps_pill.png) cho CẢ
        // hàng tim lẫn hàng kim cương ở đỉnh màn: một viên kem bo tròn hai đầu, mặt trên
        // sáng (242,224,193) chuyển dần xuống mép dưới nâu (174,141,102) — cái mép nâu đó
        // là thứ làm viên thuốc có độ dày, mà tự vẽ bằng ps2Round thì chỉ ra một khối
        // phẳng viền nâu. Em đã dò màu ảnh chụp của chủ dự án (237,222,193 ở mặt,
        // 235,219,185 phía dưới) rồi đối chiếu 360 sprite trong bundle mới chốt được đúng
        // file này.
        //
        // Ảnh 54x76 là viên thuốc DỌC: hai đầu trên/dưới bo tròn bán kính 27, hai cạnh
        // trái/phải thẳng. 9-slice theo CHIỀU NGANG với cap 24 px (tính trên ảnh gốc) giữ
        // nguyên hai đầu bo rồi kéo dài đoạn giữa — ra đúng viên thuốc nằm ngang. Kéo dọc
        // thì mất dải chuyển sắc, nên tuyệt đối không.
        var gemBg = PSAssets.button9('pill', B.gem.w, B.gem.h, 24);
        gemBg.setPosition(B.gem.x + B.gem.w / 2, B.gem.y + B.gem.h / 2);
        this._hud.addChild(gemBg, 0);

        // "LEVEL 8" là chữ trần trên nền gỗ, KHÔNG có viên thuốc và KHÔNG có thanh kinh
        // nghiệm — em xoá cả hai. Lý do không phải thẩm mỹ: cấp giờ do bảng màn quyết
        // (ps2ApplyStage đặt st.lvl = PlayerLevel của màn), nên thanh xp chỉ còn là cái
        // vạch chạy theo một con số không điều khiển gì nữa. Thứ đo tiến trình thật bây
        // giờ là ô nhiệm vụ ngay bên dưới.
        this._lvlTxt = ps2Text('LEVEL 1', 26, cc.color(255, 244, 226));
        this._lvlTxt.setAnchorPoint(cc.p(0, 0.5));
        this._lvlTxt.setPosition(B.lvl.x + 2, B.lvl.y + B.lvl.h / 2);
        this._hud.addChild(this._lvlTxt, 2);

        // Ô nhiệm vụ: tấm kem bo góc, mặt đồng tiền NHÌN THẲNG (ps_coin_*) bên trái và số
        // đồng còn thiếu bên phải. Dùng ảnh nhìn thẳng chứ không phải ảnh nghiêng của bàn
        // chơi: ở đây mục đích là ĐỌC RA BẬC, mà bậc chỉ đọc được khi thấy trọn mặt số.
        //
        // Xếp NGANG chứ không chồng dọc như bản trước. Tấm này giờ rộng gấp gần ba lần
        // (chỗ hai ô hàng chờ để lại), xếp dọc thì đồng tiền bé tí nằm giữa một khoảng
        // trắng mênh mông. Nằm ngang thì đồng tiền to gần bằng chiều cao tấm và con số
        // đứng cạnh nó — đọc được mục tiêu chỉ bằng một cái liếc.
        // ══ MỘT MÀN CÓ THỂ CÓ NHIỀU NHIỆM VỤ — NÊN CHỖ NÀY LÀ DÃY THẺ ═════════════
        //
        // Bản trước vẽ ĐÚNG MỘT cụm "GOAL — đồng tiền — xN", vì bên dưới `st.goal` chỉ
        // là một số nguyên. Bản gốc không thế: widget nhiệm vụ của nó là một DANH SÁCH
        // thẻ (sharedui_assets_all/GoalsWidgetHudElement/*.json có `cardPrefab` +
        // `itemsRoot`, còn GoalCardView/*.json có `coinIcon` + `remainingLabel` +
        // `completedMark`), và trong 166 màn gốc có 31 màn hiện hai thẻ cùng lúc —
        // thường là "1 đồng bậc trên + 9 đồng bậc dưới", tức đúng câu chủ dự án nói:
        // bậc to hơn coin đang có nên PHẢI gộp mới đạt. Xem ps2StageGoals() bên Defs.
        //
        // Dựng SẴN đủ số thẻ tối đa rồi ẩn bớt, không dựng lại mỗi màn: nền thẻ là
        // DrawNode, dựng lại mỗi lần đổi màn là dựng lại buffer cho một hình không đổi
        // (và đây chính là loại thao tác đã từng làm crash SpiderMonkey ở game khác).
        // Đổi màn chỉ còn setPosition/setVisible/setString.
        //
        // KHÔNG CÒN KHAY NỀN SAU DÃY THẺ.
        //
        // Bản trước vẽ hai lớp ps2Round làm một cái khay kem có viền nâu, thẻ nằm trong
        // đó. Cái khay ấy là em bịa: soi ảnh chụp bản gốc (ref_topbar) thì hai thẻ mục
        // tiêu đặt THẲNG lên nền gỗ, không có tấm nào phía sau. Thẻ đã là ảnh gốc
        // (GoalCardBack2) vốn tự có khung kem riêng, nhồi thêm khay kem nữa thành ra
        // kem chồng kem — đúng kiểu "ghép" chủ dự án bảo bỏ.
        var gb = B.goal;

        // ══ DÒNG CHỮ "Objective to complete:" ĐÃ GỠ ═══════════════════════════════
        //
        // Nó vào đây từ lệnh "chỗ goal hiển thị text kiểu 'mục tiêu phải hoàn thành:'
        // viết bằng tiếng anh", nhưng ảnh gốc anh gửi sau đó (IMG_0209) không có dòng nào
        // như thế: dưới chữ "LEVEL 10" là thẳng dãy thẻ, mỗi thẻ tự có đồng xu bậc mấy và
        // số còn thiếu in ngay dưới. Tấm thẻ ĐÃ là câu nói đó rồi.
        //
        // Và nó tốn đúng thứ đang thiếu: một dòng chữ + hai vành hở ăn ~28 px, cộng với
        // dải ví tách riêng nữa là 50 px — chính 50 px mà anh bảo "ko có chỗ cho banner".
        // Gỡ dòng chữ, gộp hai dải (xem PS2_TOP_H bên Defs) thì thẻ VẪN cao 80 px.
        //
        // Bề ngang thẻ KHÔNG tự đặt mà bám tỉ lệ ẢNH GỐC: nền thẻ là ps_goal_card.png
        // (GoalCardBack2, 144x169 => 0,852). Đặt khác tỉ lệ ảnh là ép ảnh giãn lệch —
        // đúng lỗi chủ dự án bắt ở nút DROP.
        var cardH = gb.h - 8;
        var cardW = Math.round(cardH * PS2_GOAL_CARD_AR);
        var cIco  = Math.round(cardH * 0.52);
        var gcy   = gb.y + Math.round(gb.h / 2);

        this._goalGeo   = { cardW: cardW, cardH: cardH, gap: PS2_GOAL_GAP, cy: gcy, ico: cIco };
        this._goalCards = [];
        for (var gi = 0; gi < PS2_GOAL_CARDS; gi++) {
            var card = new cc.Node();
            card.setPosition(gb.x, gcy);
            this._hud.addChild(card, 2);

            // NỀN THẺ LÀ ẢNH GỐC, không còn ps2Round tự vẽ.
            //
            // GoalCardBack2.png của bản gốc không phải một khối bo góc trơn: nó có khung
            // kem ngoài, ô lõm sẫm ở giữa (chỗ đặt đồng tiền) và một dải kem ở đáy (chỗ
            // đặt con số còn thiếu). Ba tầng đó là lý do thẻ nhìn ra thẻ; vẽ lại bằng
            // một hình chữ nhật bo góc thì mất sạch, đúng thứ chủ dự án bảo "tìm lại
            // toàn bộ resource gốc cho tao".
            var cbg = PSAssets.makeH('goal_card', cardH);
            card.addChild(cbg, 0);

            // SỐ BẬC IN LÊN MẶT ĐỒNG. Bộ ps_coin_* là đĩa màu trơn, không có số vẽ sẵn —
            // chỉ bàn chơi mới có số, mà số đó là nhãn ccui.Text dựng riêng (xem _tags).
            // Thiếu nó thì thẻ nhiệm vụ hiện một chấm tròn tím vô nghĩa: người chơi biết
            // "cần 2 đồng" nhưng không biết đồng NÀO, mà toàn bộ nhiệm vụ nằm ở chữ
            // "đồng nào". Mười bốn bậc chỉ khác nhau ở sắc màu, mắt không phân biệt nổi.
            //
            // 0,133 và -0,299 ở dưới KHÔNG phải số ướm: quét cột giữa ps_goal_card.png
            // ra ô lõm sẫm chiếm y 11..113 và dải kem đáy chiếm y 114..156 (ảnh 144x169,
            // tâm ở 84,5). Quy về tâm ảnh: tâm ô lõm +22,5 px = +0,133·h, tâm dải kem
            // -50,5 px = -0,299·h. Đồng tiền phải rơi đúng lòng ô lõm, con số phải rơi
            // đúng dải kem — lệch ra là nhìn thấy ngay vì hai vùng đó khác màu rõ.
            var cIcoSp = PSAssets.make('coin_1', cIco);
            cIcoSp.setPosition(0, Math.round(cardH * PS2_GOAL_ICO_Y));
            card.addChild(cIcoSp, 1);

            // Nhích LÊN 5% đường kính. ps2CoinNum bật enableShadow đổ bóng xuống dưới,
            // mà bóng cũng tính vào khung chữ, nên đặt node đúng tâm đồng thì phần MỰC
            // bị đẩy xuống nửa độ dày bóng — đúng cái chủ dự án thấy: "số trong coin
            // phần goal hơi thấp". Bù lại bằng chính lượng đó.
            var cNum = ps2CoinNum(Math.max(11, Math.round(cIco * 0.46)));
            cNum.setPosition(0, Math.round(cardH * PS2_GOAL_ICO_Y) +
                                Math.max(1, Math.round(cIco * 0.05)));
            card.addChild(cNum, 2);

            // Con số dưới thẻ là SỐ CÒN THIẾU, không phải tổng: bản gốc đặt tên trường
            // là `remainingLabel` (sharedui_assets_all/GoalCardView/*.json).
            var cTxt = ps2Text('0', Math.max(13, Math.round(cardH * 0.24)),
                               cc.color(74, 44, 22), false);
            cTxt.setPosition(0, Math.round(cardH * PS2_GOAL_NUM_Y));
            card.addChild(cTxt, 2);

            // completedMark của bản gốc: dấu tích xanh đè lên thẻ đã xong. Vẽ MỘT LẦN
            // rồi chỉ bật/tắt.
            // Ảnh gốc là SlotCompleted.png (đã có sẵn trong res: ps_slot_done, 64x64) —
            // đĩa tròn xanh lá có dấu tích trắng viền đen. Bản cũ vẽ hai nét drawSegment
            // xanh trần: không có đĩa, không có viền, nằm trên nền kem của thẻ thì nhạt
            // nhoè. Ảnh có sẵn mà lại đi vẽ tay đúng là chỗ chủ dự án bắt.
            var cOk = PSAssets.make('slot_done', Math.round(cardH * 0.46));
            cOk.setPosition(0, Math.round(cardH * PS2_GOAL_ICO_Y));
            cOk.setVisible(false);
            card.addChild(cOk, 3);

            this._goalCards.push({ node: card, ico: cIcoSp, num: cNum, txt: cTxt, ok: cOk });
        }

        // Ô TIM ĐÃ GỠ. Nó đếm ngược một thứ không tồn tại: ván này không có chỗ nào
        // trừ mạng, không có màn hình "hết tim, chờ 8 phút hoặc trả tiền". Một cái
        // đồng hồ chạy mà không nối vào luật chơi thì chỉ tổ làm người chơi ngờ rằng
        // lát nữa mình sẽ bị chặn. Đỉnh màn giờ đúng hai thứ: đang ở cấp mấy, và có
        // bao nhiêu kim cương.
        var gemIco = PSAssets.make('gem', 32);
        gemIco.setPosition(B.gem.x + 26, B.gem.y + B.gem.h / 2);
        this._hud.addChild(gemIco, 2);
        this._gemTxt = ps2Text('0', 19, cc.color(74, 38, 20), false);
        this._gemTxt.setAnchorPoint(cc.p(0.5, 0.5));
        this._gemTxt.setPosition(B.gem.x + 44 + (B.gem.w - 44) / 2, B.gem.y + B.gem.h / 2);
        this._hud.addChild(this._gemTxt, 2);
        this._gemPos = cc.p(B.gem.x + 26, B.gem.y + B.gem.h / 2);

        // BA TẤM LIVE-OPS ĐÃ GỠ ("Level 8" xe cứu hộ, "Level 5" lịch điểm danh,
        // "TREASURE" rương báu). Cả ba chưa bao giờ mở ra được cái gì — chúng là ảnh
        // chụp lại giao diện của bản gốc, nơi có máy chủ sự kiện đứng sau. Ở đây chúng
        // chỉ là ba cái khoá vĩnh viễn, và cái khoá vĩnh viễn thì tệ hơn chỗ trống:
        // nó hứa một trò chơi lớn hơn trò chơi thật.
        this._toastN = new cc.Node();
        this.addChild(this._toastN, PS2_Z_BANNER);
    },

    /**
     * Nút DROP — BA ẢNH GỐC GHÉP LẠI, KHÔNG CÒN NÉT VẼ TAY NÀO.
     *
     * ══ VÌ SAO BỎ HẾT BẢN TỰ VẼ ═══════════════════════════════════════════════════
     *
     * Hai lần trước em đo ảnh chụp nút gốc tới từng điểm ảnh rồi ĐẮP LẠI bằng ps2Frame
     * + ps2Ellipse: vòng vàng, đĩa kem, ba lớp bầu dục xanh. Càng đo kỹ càng ra xấu, và
     * chủ dự án chốt lại bằng một câu: "nút drop m vẽ méo xẹo vậy, tìm resource từ game
     * gốc đi, khả năng có sẵn btn, ảnh 2 đồng coin có khi sẵn trong btn hoặc ảnh riêng,
     * ko phải ghép như mày".
     *
     * Anh nói đúng, và tệ hơn thế: ẢNH ĐÃ NẰM SẴN TRONG res TỪ ĐẦU.
     *   res/PocketSort/ps_btn_green.png  = ButtonBrGreen.png (142x156) của bản gốc
     *   res/PocketSort/ps_btn_red.png    = ButtonBrRed.png
     *   res/PocketSort/ps_coins_dbl.png  = CoinsDblIcon.png (165x129) — ĐÚNG cụm hai
     *                                      đồng vàng trên nút, một ảnh liền, không ghép
     * Hai ảnh nút thì em nạp rồi nhưng chỉ dùng cho chỗ khác; ảnh cụm đồng thì chưa ai
     * lôi ra. Bầu dục vẽ tay không bao giờ ra được cái gờ nổi + vành khía của ảnh thật,
     * nên mọi công đo đạc trước đó là công cốc.
     *
     * ══ CÁCH KÉO NÚT VUÔNG THÀNH NÚT DÀI ══════════════════════════════════════════
     *
     * Ảnh nút gốc gần vuông (142x156), chỗ cần là viên thuốc nằm ngang. Kéo bằng
     * setScaleX riêng thì vành be dày ra ngang, mỏng đi dọc — đúng cái "méo xẹo".
     * Nên: PSAssets.button9() 9-slice CHỈ THEO CHIỀU NGANG (xem chú thích ở đó).
     *
     * ══ VÀ HỘP NÚT BỊ KHOÁ ĐÚNG TỈ LỆ ẢNH GỐC ════════════════════════════════════
     *
     * Trên ảnh IMG_0210 nút chiếm 412 x 176, tức 2,341 : 1, và chỉ rộng bằng 54,8% bề
     * ngang bàn. Bản cũ cho nút ăn gần trọn bàn (dw = min(boardW-30, 430)) nên tỉ lệ
     * chạy tới 4,2 : 1 — vừa không giống ảnh, vừa đẻ ra cả một trang phép co để chữ
     * khỏi bò vào cụm đồng. _hudBoxes() giờ khoá hộp theo PS2_DROP_AR, nên ruột nút
     * chỉ còn là mấy phần trăm cố định (ps2DropGeom) và không thể đè nhau nữa.
     */
    _buildDrop: function () {
        var b = this._hudBoxes().drop;
        this._drop = new cc.Node();
        this.addChild(this._drop, PS2_Z_HUD);

        this._dropOk = this._dropFace(b, 'btn_green');
        this._dropNo = this._dropFace(b, 'btn_red');
        this._dropNo.setVisible(false);

        var G = ps2DropGeom(b);

        // MỘT ảnh cho cả hai đồng, không phải hai sprite xoay ngược chiều tự xếp.
        // Xoay-rồi-xếp là chính cái "ghép" chủ dự án bắt được: bóng đổ giữa hai đồng và
        // chỗ đồng phải khuất sau đồng trái nằm sẵn trong ảnh gốc, tự xếp không ra được.
        var coins = PSAssets.makeH('coins_dbl', Math.round(G.coinH));
        coins.setPosition(Math.round(G.coinX), Math.round(G.coinY));
        this._drop.addChild(coins, 4);

        var txt = ps2Text('DROP', G.ts, cc.color(255, 255, 255));
        txt.setPosition(Math.round(G.textX), Math.round(G.textY));
        this._drop.addChild(txt, 9);
    },

    /**
     * Một mặt nút DROP (xanh = bấm được, đỏ = bấm là thua).
     *
     * Dựng SẴN cả hai mặt rồi chỉ setVisible để đổi. Không dựng lại sprite mỗi lần đổi
     * trạng thái: nút này đổi mặt sau gần như mỗi nước đi.
     */
    _dropFace: function (b, name) {
        var sp = PSAssets.button9(name, b.w, b.h, PS2_DROP_CAP);
        sp.setPosition(b.x + b.w / 2, b.y + b.h / 2);
        this._drop.addChild(sp, 0);
        return sp;
    },

    /**
     * Thanh đáy: bánh răng — ba booster.
     *
     * Ảnh gốc có ba tấm ghi "Level 2 / Level 4 / Level 7", tức ba booster khoá theo cấp.
     * Bỏ khoá theo lệnh "3 item dưới ko khoá theo level": cả ba dùng được ngay từ ván
     * đầu. Khoá theo cấp ở bản gốc có lý do của nó — nó là lịch dạy, mở dần cho người
     * mới. Nhưng ở đây ba booster này đã có giá GEM rồi; khoá thêm một lần nữa theo cấp
     * là chặn hai lớp cho cùng một thứ, và người chơi nhìn ra ba cái ổ khoá vĩnh viễn
     * chứ không nhìn ra ba món đồ.
     */
    _buildBar: function () {
        var B = this._hudBoxes(), i;
        this._bar = new cc.Node();
        this.addChild(this._bar, PS2_Z_HUD);

        // ══ KHÔNG CÒN DrawNode Ở THANH ĐÁY ═════════════════════════════════════════
        //
        // Bản cũ có this._barDn: mỗi lần _refreshHud() chạy là dn.clear() rồi ps2Round
        // lại đĩa bánh răng và ba ô booster. Hai cái sai chồng nhau:
        //   1. Chủ dự án đã chỉ mặt: "tìm resource từ game gốc đi... ko phải ghép như
        //      mày". Cả bốn khối này đều CÓ ảnh gốc sẵn trong res (ps_gear_back =
        //      SettingsButtonBack, ps_slot_orange = ButtonSlotOrange, ps_slot_lock =
        //      ButtonSlotLocked, ps_badge_red/green = CounterRed/CounterGreen).
        //   2. clear-rồi-vẽ-lại một DrawNode nhiều lần là đúng đường vào SIGSEGV đã
        //      dính ở Two Cars (rác cc.p làm hỏng bộ nhớ SpiderMonkey). _refreshHud()
        //      chạy sau MỖI nước đi, nên đây là chỗ nguy nhất trong game.
        // Giờ ảnh đặt một lần ở đây; _refreshBar chỉ còn đổi texture và đổi chữ.
        var gearBack = PSAssets.makeH('gear_back', B.gear.h);
        gearBack.setPosition(B.gear.x + B.gear.w / 2, B.gear.y + B.gear.h / 2);
        this._bar.addChild(gearBack, 0);

        var gearIco = PSAssets.make('gear', Math.round(B.gear.w * 0.60));
        gearIco.setPosition(B.gear.x + B.gear.w / 2, B.gear.y + B.gear.h / 2);
        this._bar.addChild(gearIco, 2);

        // Tên là `_bTile` chứ KHÔNG phải `_boost`.
        //
        // Bản trước đặt trùng tên với `this._boost` — biến giữ booster ĐANG BẬT ('swap' /
        // 'magnet' / 'tow'). Dựng thanh đáy xong là `this._boost` thành một mảng 3 phần
        // tử, tức luôn truthy, nên `_onSlot` rẽ thẳng vào `_boostSlot` ở MỌI cú chạm ô:
        // không nhấc được coin, không đi được nước nào, cả game chỉ còn cái nút DROP.
        // Chưa kể `_panelOpen` gán `this._boost = null` để tắt booster — lần `_refreshBar`
        // kế tiếp đọc `.length` của null là văng.
        this._bTile = [];
        for (i = 0; i < 3; i++) {
            var b = B['b' + i], def = PS_BOOSTERS[i];
            var cx = b.x + b.w / 2, cy = b.y + b.h / 2;

            // Ô nền = ButtonSlotOrange (ps_slot_orange). Co theo CHIỀU CAO, không kéo
            // giãn hai chiều: ảnh 110x104 hơi bè ngang, thu theo cao thì ô rộng thêm
            // 3 px mỗi bên — vẫn lọt khe 14 px giữa hai ô.
            // Quầng sáng nằm DƯỚI ô nền (z -1): chỉ ô đang bật mới bật nó lên, hai ô kia
            // tối om — đó là vế "chỉ item đó sáng" của #191. Dựng sẵn ở đây rồi giấu đi,
            // chứ không tạo/huỷ mỗi lần bật: tạo sprite giữa ván là một cú nạp texture
            // đúng lúc người chơi đang chờ phản hồi.
            var glow = PSAssets.make('glow', 0);
            var gs = glow.getContentSize();
            if (gs.width > 0 && gs.height > 0) {
                glow.setScaleX(b.w * 1.9 / gs.width);
                glow.setScaleY(b.h * 1.9 / gs.height);
            }
            glow.setPosition(cx, cy);
            glow.setOpacity(0);
            glow.setVisible(false);
            this._bar.addChild(glow, -1);

            var back = PSAssets.makeH('slot_orange', b.h);
            back.setPosition(cx, cy);
            this._bar.addChild(back, 0);

            var ico = PSAssets.makeBooster(def.id, Math.round(b.w * 0.60));
            ico.setPosition(cx, cy + Math.round(b.h * 0.03));
            this._bar.addChild(ico, 2);

            // Huy hiệu góc dưới-phải, đúng chỗ ảnh gốc đặt: đỏ + số khi còn lượt, xanh
            // + dấu cộng khi hết. Ổ khoá đã gỡ cùng luật khoá theo cấp — hết lượt là
            // mời mua, không phải chặn.
            var bd = Math.round(b.h * 0.46);
            var badge = PSAssets.makeH('badge_red', bd);
            badge.setPosition(cx + Math.round(b.w * 0.36), cy - Math.round(b.h * 0.36));
            this._bar.addChild(badge, 3);

            var lab = ps2Text('', Math.max(11, Math.round(bd * 0.52)),
                              cc.color(255, 255, 255));
            lab.setPosition(badge.getPositionX(),
                            badge.getPositionY() + Math.max(1, Math.round(bd * 0.04)));
            this._bar.addChild(lab, 4);

            // ── GIÁ KIM CƯƠNG IN THẲNG LÊN Ô ────────────────────────────────
            //
            // Trước đây ô chỉ có hai trạng thái: số lượt còn lại, hoặc dấu +. Người chơi
            // không có cách nào biết món đồ giá bao nhiêu cho tới khi bấm vào và ăn một
            // dòng toast "Need 110 gems" bay mất sau 1,2 giây. Giờ giá nằm sẵn trên ô như
            // mọi cửa hàng khác: viên gem + con số, trên một dải kem (ps_row) vắt ngang
            // mép dưới ô — che một dải mỏng chân biểu tượng, đúng kiểu ruy-băng giá của
            // thể loại này.
            //
            // Dải giá và huy hiệu KHÔNG bao giờ hiện cùng lúc, xem _refreshBar.
            var pw = Math.round(b.w * 1.02), ph = Math.round(bd * 0.80);
            var py = cy - Math.round(b.h * 0.34);
            var pill = PSAssets.button9('row', pw, ph, 60);
            pill.setPosition(cx, py);
            this._bar.addChild(pill, 3);

            var pgem = PSAssets.make('gem', Math.round(ph * 0.86));
            pgem.setPosition(cx - Math.round(pw * 0.28), py);
            this._bar.addChild(pgem, 4);

            var plab = ps2Text('' + def.cost, Math.max(11, Math.round(ph * 0.60)),
                               cc.color(74, 44, 22), false);
            plab.setAnchorPoint(cc.p(0, 0.5));
            plab.setPosition(cx - Math.round(pw * 0.12), py);
            this._bar.addChild(plab, 5);

            this._bTile.push({ def: def, back: back, ico: ico, badge: badge,
                               lab: lab, bd: bd, box: b, glow: glow,
                               pill: pill, pgem: pgem, plab: plab });
        }
    },

    // ─── Làm mới HUD ─────────────────────────────────────────────────────────

    _refreshHud: function () {
        var st = this._st;

        this._lvlTxt.setString('LEVEL ' + st.lvl);
        this._refreshGoal();
        this._gemTxt.setString('' + PSProfile.gems());

        this._refreshBar();
        this._refreshDrop();
    },

    /**
     * Dãy thẻ nhiệm vụ: mỗi thẻ một bậc coin + số đồng CÒN THIẾU.
     *
     * Dãy thẻ chốt MÉP TRÁI, thẳng cột với chữ "LEVEL n" ở dòng trên — ảnh gốc xếp hai
     * thứ này thành một khối lề trái ở góc trên-trái màn. Bản trước căn giữa cả bề
     * ngang, nên màn một thẻ thì cái thẻ duy nhất trôi ra giữa màn còn chữ LEVEL đứng
     * một mình bên trái: hai dòng của cùng một khối mà không dòng nào thẳng dòng nào.
     */
    _refreshGoal: function () {
        var st = this._st, gb = this._B.goal, G = this._goalGeo, i;
        var goals = (st.goals && st.goals.length) ? st.goals : [];
        var n = Math.max(1, Math.min(PS2_GOAL_CARDS, goals.length));
        var x0 = gb.x + 2;

        var cx = x0 + G.cardW / 2;
        for (i = 0; i < this._goalCards.length; i++) {
            var c = this._goalCards[i];
            if (i >= n) { c.node.setVisible(false); continue; }

            var g = goals[i] || { tier: ps2GoalTier(st), need: 1, got: 0 };
            // GIỮ SỐ LẠI trong lúc đồng xu còn đang bay lên thẻ (xem _goalFly). ps2Merges
            // đã cộng `got` ngay lúc gộp, nên không giữ thì con số tụt xuống trước khi
            // đồng xu cất cánh — người chơi thấy "x2 -> x1" rồi mới thấy xu bay tới, tức
            // là hiệu ứng đi sau kết quả, mất sạch cái nối nhân-quả.
            var hold = (this._goalHold && this._goalHold[g.tier]) || 0;
            var left = Math.max(0, g.need - g.got + hold);
            c.node.setVisible(true);
            c.node.setPosition(cx + i * (G.cardW + G.gap), G.cy);
            PSAssets.swap(c.ico, 'coin_' + g.tier, G.ico);
            c.num.setString('' + g.tier);
            c.num.setColor(ps2TierInk(g.tier));
            c.txt.setString('x' + left);
            c.ok.setVisible(left === 0);
            c.ico.setVisible(left > 0);
            c.num.setVisible(left > 0);
        }
    },

    /**
     * Nhiệm vụ vừa tụt một nấc: đập nhẹ đúng THẺ vừa được chấm, không đập cả dãy —
     * màn hai thẻ mà cả hai cùng nảy thì không ai biết mình vừa hoàn thành cái nào.
     *
     * Số nảy 1.15 lần trong 0.1 giây — đúng ProgressPunchScale / ProgressPunchDurationSec
     * trong GameplayData của bản gốc, không phải em bịa nhịp.
     */
    _goalPunch: function (tier) {
        var goals = (this._st.goals || []), idx = 0, i;
        for (i = 0; i < goals.length; i++) if (goals[i].tier === tier) { idx = i; break; }
        this._refreshGoal();
        var c = this._goalCards[Math.min(idx, this._goalCards.length - 1)];
        if (!c) return;

        c.txt.stopAllActions();
        c.txt.setScale(1);
        c.txt.runAction(cc.sequence(cc.scaleTo(0.10, 1.15), cc.scaleTo(0.10, 1.0)));
        // Số bậc là node ANH EM của đồng xu, không phải node con, nên phải lắc riêng —
        // quên nó thì đồng xu nghiêng qua nghiêng lại còn con số đứng im giữa mặt đồng.
        var wob = function (nd) {
            nd.stopAllActions();
            nd.runAction(cc.sequence(cc.rotateTo(0.06, -10), cc.rotateTo(0.12, 10),
                                     cc.rotateTo(0.06, 0)));
        };
        wob(c.ico);
        wob(c.num);
    },

    // ─── Đồng xu bay lên thẻ mục tiêu ────────────────────────────────────────
    //
    // Anh: "merge đc goal có hiệu ứng bay lên trên chỗ goal, bay đến nơi, số trừ".
    // Bản gốc làm đúng thế — trong bundle sharedui còn nguyên tên component `GoalFly`
    // và `GoalFlyBezierMover` bên cạnh `GoalCardView`.
    //
    // Chỗ khó không phải cái đường bay mà là THỨ TỰ. ps2Merges() cộng `got` ngay lúc
    // tính nước đi, xong _endTurn lại gọi _refreshHud -> _refreshGoal. Cứ để vậy thì số
    // trên thẻ tụt ngay lúc mười viên còn đang dồn về tâm, đồng xu bay tới chỉ còn là
    // một cái bóng đi sau. Nên có "phiếu giữ": bao nhiêu đồng đang bay thì cộng bấy
    // nhiêu vào số CÒN LẠI hiển thị, đồng nào hạ cánh mới trả phiếu.
    //
    // Đường bay dựng bằng HAI chặng cc.moveTo (lên đỉnh cung rồi đổ xuống thẻ) chứ không
    // dùng cc.bezierTo: đây đúng loại API dễ vắng mặt trong JSB rồi hỏng câm ở bản
    // release, y như cc.drawSolidPoly đã làm mất xe ở Two Cars. moveTo/scaleTo/rotateBy
    // thì cả file này đang dùng, chắc chắn có.

    _goalHoldAdd: function (tier) {
        this._goalHold = this._goalHold || {};
        this._goalHold[tier] = (this._goalHold[tier] || 0) + 1;
    },

    _goalRelease: function (tier) {
        if (!this._goalHold || !this._goalHold[tier]) return;
        this._goalHold[tier] -= 1;
        if (!this._goalHold[tier]) delete this._goalHold[tier];
    },

    _goalFly: function (slot, tier, done) {
        var self = this, L = this._L;
        var goals = (this._st.goals || []), idx = -1, i;
        for (i = 0; i < goals.length; i++) if (goals[i].tier === tier) { idx = i; break; }
        var card = (idx >= 0 && idx < this._goalCards.length) ? this._goalCards[idx] : null;

        var land = function () {
            self._goalRelease(tier);
            self._goalPunch(tier);
            if (done) done();
        };
        // Không tìm ra thẻ (màn vừa đổi mục tiêu giữa chừng): trả phiếu ngay, đừng treo
        // chuỗi gộp lại chờ một chuyến bay không có đích.
        if (!card || !card.node.isVisible()) { land(); return; }

        var from = psSlotPos2(L, slot);
        var to   = card.node.getPosition();
        var fly  = PSAssets.make('coin_' + tier, Math.round(L.cellW * 0.74));
        fly.setPosition(from.x, from.y);
        fly.setScale(0.25);
        this.addChild(fly, PS2_Z_BANNER);

        // Đỉnh cung lệch về phía thẻ để đường bay là một nét cong, không phải chữ V.
        var apex = cc.p(Math.round((from.x + to.x) / 2 + (to.x >= from.x ? 30 : -30)),
                        Math.round(Math.max(from.y, to.y) + L.cellH * 0.26));

        fly.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.16, apex).easing(cc.easeSineOut()),
                     cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut())),
            cc.spawn(cc.moveTo(0.30, cc.p(to.x, to.y)).easing(cc.easeSineIn()),
                     cc.scaleTo(0.30, 0.42),
                     cc.rotateBy(0.30, 220)),
            cc.callFunc(function () {
                if (self._leaving) return;
                PocketSortSoundEngine.playReveal();
                land();
            }),
            cc.removeSelf()));
    },

    /**
     * Thanh đáy chỉ ĐỔI ẢNH, không vẽ lại gì.
     *
     * Hàm này chạy sau mỗi nước đi (qua _refreshHud). Bản cũ clear rồi vẽ lại bốn khối
     * bo góc bằng DrawNode ở đây — vừa không phải art gốc, vừa là đúng kiểu dùng
     * DrawNode đã gây SIGSEGV ở Two Cars. Giờ chỉ còn đổi texture ô nền, đổi ảnh huy
     * hiệu và đổi chữ.
     */
    _refreshBar: function () {
        var i, armed = this._boost;
        for (i = 0; i < this._bTile.length; i++) {
            var bs = this._bTile[i], n = PSProfile.boosterCount(bs.def.id);
            // Ô NỀN LUÔN LÀ ButtonSlotOrange, kể cả khi hết lượt.
            //
            // Trước đây hết lượt thì đổi sang ButtonSlotLocked — một tấm xám gần trong
            // suốt. Ba món hết lượt cùng lúc (đúng lúc mới vào game) là cả hàng đáy chỉ
            // còn ba vệt mờ, đúng như anh tả "3 button item bị mờ background": nhìn ra ba
            // nút hỏng chứ không ra ba món đồ đang mời mua. Trạng thái hết lượt đã có
            // huy hiệu XANH mang dấu + nói hộ rồi, không cần dìm cả ô.
            PSAssets.swap(bs.back, 'slot_orange', 0);
            var s0 = bs.box.h / Math.max(1, bs.back.getContentSize().height);

            PSAssets.swap(bs.badge, n > 0 ? 'badge_red' : 'badge_green', 0);
            bs.badge.setScale(bs.bd / Math.max(1, bs.badge.getContentSize().height));

            bs.lab.setString(n > 0 ? ('' + n) : '+');

            // BA TRẠNG THÁI, KHÔNG PHẢI HAI:
            //   còn lượt          -> huy hiệu ĐỎ + số lượt
            //   hết lượt, đủ gem  -> dải GIÁ (viên gem + con số) — bấm là trả gem luôn
            //   hết lượt, thiếu gem -> huy hiệu XANH + dấu '+' — bấm là mở bảng xem
            //                        quảng cáo lấy gem
            //
            // Dấu '+' giờ có nghĩa hẹp và đúng: "nạp thêm gem". Trước đây nó ôm cả hai
            // việc (mua đồ lẫn nạp gem) nên bấm vào chẳng đoán được sẽ ra cái gì.
            var afford = PSProfile.gems() >= bs.def.cost;
            var showPrice = (n <= 0 && afford);
            bs.pill.setVisible(showPrice);
            bs.pgem.setVisible(showPrice);
            bs.plab.setVisible(showPrice);
            bs.plab.setString('' + bs.def.cost);
            bs.badge.setVisible(!showPrice);
            bs.lab.setVisible(!showPrice);

            // ĐANG BẬT thì phải NHÌN RA.
            //
            // Đo trên máy: bấm SWAP xong màn hình y hệt lúc chưa bấm. Cả dấu hiệu duy
            // nhất là một dòng toast sống 1,2 giây rồi tự bay đi — chớp mắt là mất, mà
            // người chơi lúc đó đang nhìn xuống ngón tay chứ không nhìn giữa bàn. Nên
            // món đồ chạy đúng nhưng với người chơi vẫn là "bấm chẳng thấy gì" — cùng
            // một triệu chứng với lỗi ads cũ, chỉ khác nguyên nhân.
            //
            // Chỉ báo phải SỐNG suốt lúc chờ chọn ô: ô đang bật thì phập phồng, hai ô
            // kia mờ đi. Không thêm chữ vì hàng đáy đã kín và mọi khoảng trống quanh đó
            // đều đã bị vòng "ép dải cố định" gặm sạch ở máy màn vuông.
            //
            // Phập phồng bằng cc.action trên SPRITE, không phải vẽ lại DrawNode mỗi
            // khung — đúng bài học Two Cars.
            var on = (armed === bs.def.id);
            if (on !== bs.on) {
                bs.on = on;
                bs.back.stopAllActions();
                bs.glow.stopAllActions();
                if (on) {
                    bs.back.runAction(cc.repeatForever(cc.sequence(
                        cc.scaleTo(0.30, s0 * 1.16), cc.scaleTo(0.30, s0))));
                    // Quầng sáng thở LỆCH PHA với ô nền (ô phình thì quầng dịu, ô co thì
                    // quầng bừng) nên hai chuyển động không cộng dồn thành một cú giật.
                    bs.glow.setVisible(true);
                    bs.glow.setOpacity(0);
                    bs.glow.runAction(cc.repeatForever(cc.sequence(
                        cc.fadeTo(0.30, 235), cc.fadeTo(0.30, 120))));
                } else {
                    bs.glow.runAction(cc.sequence(cc.fadeTo(0.16, 0), cc.hide()));
                }
            }
            // Đổi ảnh nền xong là scale phải đặt lại theo ảnh MỚI. Ô đang phập phồng
            // thì để hành động tự lo, đặt đè vào là giật một cái mỗi lượt.
            if (!on) bs.back.setScale(s0);
            // Chỉ mờ khi CÓ MÓN KHÁC ĐANG BẬT (để mắt bám vào món đang bật). Hết lượt
            // không còn bị mờ nữa — xem ghi chú ở chỗ swap nền bên trên.
            bs.ico.setOpacity(armed && !on ? 90 : 255);
        }

        // ── Đèn bàn (#191) ───────────────────────────────────────────────────
        // Đổi trạng thái mới đụng tới action: _refreshBar chạy sau MỌI nước đi, gọi
        // runAction vô điều kiện là mỗi lượt lại reset cái nhịp thở về đầu.
        var litOn = !!armed;
        if (this._litFx && litOn !== this._litOn) {
            this._litOn = litOn;
            this._litFx.stopAllActions();
            if (litOn) {
                this._litFx.setVisible(true);
                this._litFx.runAction(cc.repeatForever(cc.sequence(
                    cc.fadeTo(0.45, 88), cc.fadeTo(0.45, 34))));
            } else {
                this._litFx.runAction(cc.sequence(cc.fadeTo(0.20, 0), cc.hide()));
            }
        }
    },

    /** Nút DROP đỏ = bấm vào là thua. Cho thấy TRƯỚC khi bấm, không phạt bất ngờ. */
    _refreshDrop: function () {
        var ok = ps2CanDrop(this._st);
        this._dropOk.setVisible(ok);
        this._dropNo.setVisible(!ok);

        // Hai đồng trên nút chỉ là TRANG TRÍ, cố định vàng trơn không số — bản 1.12 mà
        // chủ dự án chốt làm chuẩn không hé lộ rổ phát ra ngoài nút. Nên ở đây không
        // đụng gì vào chúng: đổi mặt xanh/đỏ là hết việc của hàm này.
    },

    _mmss: function (sec) {
        if (!sec || sec < 0) sec = 0;
        var m = Math.floor(sec / 60), s = sec % 60;
        return m + ':' + (s < 10 ? '0' : '') + s;
    },

    /** Rương đầy sau mỗi 20 lần gộp — nguồn gem thứ hai, không phụ thuộc bậc mới. */
    _toast: function (msg) {
        this._toastN.removeAllChildren();
        var t = ps2Text(msg, 19, cc.color(255, 238, 168));
        t.setPosition(this._W / 2, this._L.dropY + this._L.dropH + 34);
        this._toastN.addChild(t);
        t.runAction(cc.sequence(cc.moveBy(1.2, 0, 40), cc.removeSelf()));
    },

    // ─── Lớp phủ ô khoá / mua / thuê ─────────────────────────────────────────

    /**
     * Ba loại ô chưa mở, mỗi loại một tấm phủ kín ô.
     *
     * Nền tấm phủ vẽ bằng DrawNode chứ không kéo giãn ps_slot_lock/ps_slot_orange: hai
     * file đó là khối bo góc đặc nên kéo được, NHƯNG tỉ lệ ô ở đây (1 : 1.95) khác xa
     * tỉ lệ file, kéo ra là góc bo méo thành bầu dục. Icon bên trong thì vẫn dùng ảnh
     * gốc, vì icon giữ nguyên tỉ lệ.
     *
     * CHỈ MỘT tấm xanh được khoe cùng lúc. Ở màn 12 bảng gốc ghi ô 9 và ô 10 CÙNG là
     * State 40 (mua được), nhưng ảnh chụp chỉ thấy ô 9 là tấm xanh "Level 11 / 600" còn
     * ô 10 chỉ là một ổ khoá vàng nhỏ. Tức là bản gốc bày đúng MỘT lời chào mua tại một
     * thời điểm, mấy ô mua được tiếp theo thì rút về ổ khoá. Vẽ hết thành tấm xanh sẽ
     * thành ba tấm quảng cáo chen nhau trên một cái bàn chỉ có 15 ô.
     */
    _drawOverlays: function () {
        var L = this._L, st = this._st, i;
        var nextBuy = ps2NextBuySlot(st);

        for (i = 0; i < PS_SLOTS; i++) {
            var n = this._ovl[i];
            // Chữ đồng hồ thuê sống TRONG lớp phủ này: gỡ con là nó chết, phải nhả tham chiếu
            // cùng lúc. Bản trước giữ lại -> hết giờ thuê (ô về KHOÁ, kind vẫn là THUÊ) thì
            // update() gọi setString lên node đã chết mỗi 0,5 s: "Invalid Native Object", cả
            // nhịp update văng giữa chừng, ô thuê thứ hai không bao giờ hết hạn (soát máy 04/11).
            if (this._rentTxt) this._rentTxt[i] = null;
            n.removeAllChildren();

            // Hàng bị cắt khỏi tấm gỗ thì mọi thứ của nó biến mất theo. Không ẩn thì ô
            // khoá hàng trên vẫn vẽ lơ lửng bên trên mép gỗ.
            n.setVisible(ps2SlotShown(L, i));
            if (!ps2SlotShown(L, i)) continue;

            var kind = st.kinds[i], open = st.states[i] === PS_SLOT_OPEN;
            var w = L.cellW, h = L.cellH;
            var x = -w / 2, y = -h / 2;

            if (kind === PS2_KIND_RENT && open) {
                // Ô thuê đang chạy: chỉ một nhãn đếm ngược ở mép trên, không che coin.
                var t = ps2Text('', 15, cc.color(255, 226, 120));
                t.setPosition(0, h / 2 - 12);
                n.addChild(t, 2);
                this._rentTxt = this._rentTxt || {};
                this._rentTxt[i] = t;
                continue;
            }
            if (open) continue;

            var dn = new cc.DrawNode();
            n.addChild(dn, 0);

            if (kind === PS2_KIND_LOCK || (kind === PS2_KIND_BUY && i !== nextBuy)) {
                // Ô KHOÁ KHÔNG CÓ MÀU NỀN. Nó là một Ô VUÔNG KHẮC CHÌM trên mặt gỗ, và
                // vân gỗ nhìn thấy trong ô chính là vân của MẶT BÀN chạy xuyên qua.
                //
                // Đây là bản thứ ba của chỗ này, hai bản trước đều tự vẽ nền rồi tự vẽ vân:
                //   1. tô (96,58,34) — tối hơn cả lòng rãnh, ô khoá nhìn y hệt ô trống;
                //   2. tô #c2642f (mã màu LockedFlatWood.png) — ra một miếng cam bẹt;
                //   3. tô #8f3815 rồi rải vệt ngang — ra cái thang, đúng thứ mà ô MỞ đang vẽ.
                // Cả ba đều sai cùng một lý do: coi ô khoá là vật thể đặt LÊN bàn.
                //
                // Bằng chứng đóng đinh, quét trên IMG_0209 ở màn 1242 px:
                //   - trong lòng ô khoá (x=230): 120..158 quanh 140
                //   - khe gỗ giữa hai ô (x=327):  128..154 quanh 140
                //   Hai vùng cùng một dải sáng tối. Nếu ô khoá là tấm ván riêng thì lòng ô
                //   phải lệch hẳn so với khe; ở đây không lệch, và mấy đường vân cong chạy
                //   liên tục từ ô này sang ô kia — cùng MỘT tấm gỗ.
                //   - quét ngang qua ranh giới (y=900): nền 142 → rãnh tối 138 (x 320..324)
                //     → gờ sáng 154 (x 326..334) → rãnh tối 132 → nền ô sau 135.
                //   Đó là NÉT KHẮC: một rãnh tối kèm một gờ sáng, không phải viền của khối.
                //
                // Nên ở đây chỉ vẽ đúng nét khắc đó và để mặt bàn lộ ra. Được luôn cái lợi
                // là vân gỗ giờ là vân THẬT của art gốc (ps_board.png) chứ không phải vệt
                // em bịa — đúng yêu cầu "tìm đúng art".
                var ed = PS2_ENGRAVE_DARK, el = PS2_ENGRAVE_LIGHT;
                var lw = Math.max(1, Math.round(w * 0.022));
                // Gờ sáng nằm NGOÀI rãnh tối (ảnh gốc: tối trước, sáng sau, tính từ lòng ô
                // đi ra). Vẽ gờ trước để rãnh đè lên mép trong của nó, cho ra chuyển mềm.
                ps2Round(dn, x + lw, y + lw, w - lw * 2, h - lw * 2, 10,
                         cc.color(0, 0, 0, 0), lw,
                         cc.color(el[0], el[1], el[2], el[3]));
                ps2Round(dn, x, y, w, h, 10, cc.color(0, 0, 0, 0), lw,
                         cc.color(ed[0], ed[1], ed[2], ed[3]));
                // Ổ khoá vàng nằm GIỮA ô và ngồi trên một tấm đệm chìm — xem lại ảnh:
                // ô khoá có một hình vuông bo góc tối hơn ôm lấy ổ khoá. Bản trước treo
                // ổ khoá lửng ở 22% từ đỉnh xuống, không có đệm.
                //
                // ══ Ổ KHOÁ CHO MỌI Ô CHƯA MỞ, KHÔNG RIÊNG Ô SẮP TỚI LƯỢT MUA ═══════
                //
                // Trước, cả khối này nằm trong `if (kind === PS2_KIND_BUY)`, mà tới đây
                // thì ô BUY duy nhất còn lọt vào nhánh này là ô "chưa tới lượt"
                // (i !== nextBuy). Hệ quả trên máy: cả bàn chỉ ĐÚNG MỘT ô có ổ khoá,
                // mấy ô PS2_KIND_LOCK còn lại chỉ là cái khung khắc rỗng — nhìn hệt một
                // ô mở nhưng chưa có coin nào. Chủ dự án bắt ngay: "các ô chưa mở đều
                // cần có khoá".
                //
                // Nhánh này CHỈ chứa ô chưa mở (đã `continue` ở trên với ô mở), nên vẽ
                // ổ khoá vô điều kiện ở đây là đúng nghĩa "ô nào chưa mở cũng có khoá".
                var pad = Math.round(w * 0.62);
                ps2Round(dn, -pad / 2, -pad / 2, pad, pad, 8,
                         cc.color(0, 0, 0, 34), Math.max(1, Math.round(w * 0.018)),
                         cc.color(el[0], el[1], el[2], 110));
                var lk = PSAssets.make('lock_small', Math.round(w * 0.38));
                lk.setPosition(0, 0);
                n.addChild(lk, 1);

            } else if (kind === PS2_KIND_BUY) {
                var off = ps2SlotOffer(st, i) || { gems: PS2_BUY_GEMS, lvl: st.lvl };
                ps2Round(dn, x, y, w, h, 10, cc.color(96, 196, 66, 255), 3,
                         cc.color(52, 130, 30, 255));
                var bt = ps2Text('Level ' + off.lvl, 16, cc.color(255, 255, 255));
                bt.setPosition(0, h / 2 - 20);
                n.addChild(bt, 1);
                var plus = PSAssets.make('slot_green', Math.round(w * 0.62));
                plus.setPosition(0, 0);
                n.addChild(plus, 1);
                var gm = PSAssets.make('gem', 24);
                gm.setPosition(-Math.round(w * 0.22), -h / 2 + 22);
                n.addChild(gm, 1);
                var pr = ps2Text('' + off.gems, 17, cc.color(255, 255, 255));
                pr.setAnchorPoint(cc.p(0, 0.5));
                pr.setPosition(-Math.round(w * 0.08), -h / 2 + 22);
                n.addChild(pr, 1);

            } else if (kind === PS2_KIND_RENT) {
                ps2Round(dn, x, y, w, h, 10, cc.color(244, 148, 40, 255), 3,
                         cc.color(176, 92, 16, 255));
                var et = ps2Text('Extra', 16, cc.color(255, 255, 255));
                et.setPosition(0, h / 2 - 20);
                n.addChild(et, 1);
                var hg = PSAssets.make('hourglass', Math.round(w * 0.60));
                hg.setPosition(0, 0);
                n.addChild(hg, 1);
                var st2 = ps2Text(PS2_RENT_SEC + ' Sec', 16, cc.color(255, 236, 140));
                st2.setPosition(0, -h / 2 + 20);
                n.addChild(st2, 1);
            }
        }
    },

    // ─── Vòng đời một ván ────────────────────────────────────────────────────

    /**
     * Nạp ván (hoặc mở ván mới) và CHỈ thế. Tách khỏi _startRun vì bố cục bàn giờ
     * phụ thuộc trạng thái ván: phải biết ván có mấy hàng ô rồi mới gọi psLayout2 được.
     */
    _loadRun: function () {
        var blob = PSProfile.run();
        var st = null;

        if (blob) {
            try { st = ps2Load(blob); } catch (e) { st = null; }
        }
        if (!st) {
            st = ps2NewGame();
            // Chỉ ván MỚI mới tốn mạng. Mở lại ván đang dở mà cũng tính mạng thì mỗi
            // lần Android giết app chạy nền là người chơi mất oan một mạng.
            PSProfile.useLife();

            // ══ BÀN DẠY PHẢI ĐẺ RA MỘT LẦN GỘP THẬT ═══════════════════════════════
            // Trước đây tutorial chỉ đi tìm một nước hợp lệ bất kỳ trên bàn ngẫu nhiên,
            // nên chín trong mười lần người mới học xong ba bước mà VẪN chưa từng thấy
            // coin gộp — thứ duy nhất đáng học ở game này. ps2TutorialSeed nhồi 4 viên
            // cùng bậc vào ô nguồn và 6 viên cùng bậc ấy vào ô đích: rót xong là đúng
            // PS_CAP, gộp nổ ngay trước mắt. Chỉ đụng vào ván MỚI và chỉ khi chưa học,
            // nên người đang chơi dở không bị xáo bàn.
            if (!PSProfile.tutorialDone()) this._tutSeed = ps2TutorialSeed(st);
        }
        this._st = st;
    },

    /**
     * Dựng lại bàn theo số hàng mới. Gọi khi lên màn làm lộ thêm một hàng ô.
     *
     * Gỡ ĐÚNG mấy node mình tạo rồi dựng lại, KHÔNG removeAllChildren(). Ở đây `this`
     * là Layer chứ không phải Scene nên chưa dính bẫy camera của 2048, nhưng quét sạch
     * con vẫn cuốn theo cả banner quảng cáo do CasualAds gắn vào và bảng PERFECT đang
     * mở — mà _stageUp mở bảng đó ngay sau khi gọi hàm này.
     */
    _relayout: function (rows, force) {
        var i;
        if (!force && this._L && this._L.rows === rows) return;

        var kill = [this._world, this._hud, this._drop, this._bar, this._toastN];
        for (i = 0; i < kill.length; i++) {
            if (kill[i] && kill[i].getParent()) kill[i].removeFromParent(true);
        }
        this._coins.length = 0;
        this._tags.length  = 0;
        this._ovl.length   = 0;
        this._rentTxt = null;
        this._sel = -1;

        // PHẢI truyền lại chiều cao banner. Quên nó ở đây là bàn dựng lại theo bố cục
        // "không banner" ngay giữa ván (lúc mở thêm một hàng ô), thanh booster tụt xuống
        // đúng chỗ banner đang nằm — đè lại đúng cái vừa sửa ở mục 4.
        this._L = psLayout2(this._W, this._H, rows, this._bannerH || 0);
        PSAssets.setCoinWidth(this._L.coinD);
        this._buildScene();

        this._drawGrooves();
        this._drawOverlays();
        this._rebuildAll();
        this._drawSel();
        this._refreshHud();
    },

    /**
     * Quảng cáo về muộn: dựng lại bàn theo chiều cao banner mới.
     *
     * Không dựng NGAY nếu đang có việc dở — _busy là lúc coin đang bay/gộp, _panel là
     * bảng cài đặt đang mở, _tut là ngón tay hướng dẫn đang chỉ vào một ô cụ thể. Ba
     * chỗ đó đều giữ tham chiếu tới node sắp bị gỡ, dựng lại giữa chừng là mất coin
     * hoặc trỏ vào node đã chết. Hoãn lại, _endTurn sẽ làm khi lượt đóng.
     */
    _applyBannerH: function () {
        if (!this._ready || this._leaving) return;
        if (this._busy || this._panel || this._tut) { this._bannerDirty = true; return; }
        this._bannerDirty = false;
        // force = true: số hàng KHÔNG đổi, chỉ chiều cao dải trống dưới đáy đổi, nên
        // cái chốt `_L.rows === rows` của _relayout sẽ nuốt mất lệnh nếu không ép.
        this._relayout(this._L ? this._L.rows : ps2VisRows(this._st), true);
    },

    _startRun: function () {
        var self = this;
        if (!this._st) this._loadRun();

        this._sel = -1;
        this._undo.length = 0;
        this._busy = false;
        CasualAds.runStarted();

        this._drawGrooves();
        this._drawOverlays();
        this._rebuildAll();
        this._drawSel();
        this._refreshHud();
        this._save();

        if (!PSProfile.tutorialDone()) {
            this.scheduleOnce(function () { self._tutStart(); }, 0.45);
        }
    },

    _save: function () { PSProfile.saveRun(ps2Save(this._st)); },

    /** Đóng một lượt: lưu, làm mới HUD, mở khoá chạm. Mọi nhánh chơi đều về đây. */
    _endTurn: function () {
        this._busy = false;
        this._drawGrooves();
        this._drawOverlays();
        this._refreshHud();
        this._save();
        if (this._tut) this._tutAdvance();
        // Banner về giữa lúc đang bận thì _applyBannerH treo cờ lại; lượt đã đóng, giờ
        // là chỗ an toàn duy nhất để dựng lại bàn.
        if (this._bannerDirty && !this._tut) this._applyBannerH();
    },

    _pushUndo: function () {
        this._undo.push(JSON.stringify(ps2Save(this._st)));
        while (this._undo.length > PS2_UNDO_MAX) this._undo.shift();
    },

    // ─── Chạm ────────────────────────────────────────────────────────────────

    _inBox: function (b, p) {
        return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    },

    /** Ô nào dưới ngón tay. -1 = không ô nào. */
    _hitSlot: function (p) {
        var L = this._L;
        if (p.x < L.gridX || p.x > L.gridX + L.gridW) return -1;
        if (p.y < L.gridY || p.y > L.gridY + L.gridH) return -1;

        // Đếm theo L.rows chứ KHÔNG phải PS_ROWS. Lưới giờ co theo level (ps2VisRows);
        // lấy hằng số 3 ở đây thì bàn hai hàng vẫn quy chiếu như bàn ba hàng, chạm hàng
        // dưới ăn vào ô hàng trên — đúng loại lỗi "nhìn một đằng bấm một nẻo".
        var rows = L.rows || PS_ROWS;
        var col = Math.floor((p.x - L.gridX) / (L.cellW + L.gap));
        var rowFromTop = Math.floor((L.gridY + L.gridH - p.y) / (L.cellH + L.gapY));
        if (col < 0 || col >= PS_COLS || rowFromTop < 0 || rowFromTop >= rows) return -1;

        // Rơi đúng vào khe giữa hai ô thì coi như trượt: nhận bừa sang ô bên cạnh dễ
        // làm người chơi đổ nhầm chồng, mà nước đi ở đây không có nút hoàn tác miễn phí.
        var lx = (p.x - L.gridX) - col * (L.cellW + L.gap);
        var ly = (L.gridY + L.gridH - p.y) - rowFromTop * (L.cellH + L.gapY);
        if (lx > L.cellW || ly > L.cellH) return -1;

        // Lật hàng lại: psSlotPos2 vẽ hàng 0 ở DƯỚI cùng (thứ tự mở ô của bản gốc chạy
        // trái→phải, dưới→trên), còn phép chia trên đây đếm từ mép TRÊN xuống. Không lật
        // thì chạm hàng dưới lại ăn vào ô hàng trên — cả bàn soi gương theo chiều dọc.
        return (rows - 1 - rowFromTop) * PS_COLS + col;
    },

    _onTap: function (p) {
        if (!this._ready || this._leaving) return;
        // Bảng mở thì nuốt hết chạm — và phải xét TRƯỚC `_busy`. Màn PERFECT! bật lên
        // ngay giữa chuỗi hoạt hình gộp, lúc đó `_busy` vẫn đang bật; xét _busy trước thì
        // hai cái nút Next / Get x2 bấm không ăn, người chơi kẹt cứng ở màn thưởng.
        if (this._panel) { this._onPanelTap(p); return; }
        if (this._busy) return;
        if (this._tut && !this._tutAllows(p)) { return; }

        var B = this._B;

        if (this._inBox(B.drop, p)) { this._doDrop(); return; }
        if (this._inBox(B.gear, p)) { this._openSettings(); return; }

        var i;
        for (i = 0; i < 3; i++) {
            if (this._inBox(B['b' + i], p)) { this._useBooster(i); return; }
        }

        var s = this._hitSlot(p);
        if (s < 0) { this._clearSel(); return; }
        this._onSlot(s);
    },

    _onSlot: function (i) {
        var st = this._st;

        if (this._boost) { this._boostSlot(i); return; }
        if (st.states[i] !== PS_SLOT_OPEN) { this._onClosedSlot(i); return; }

        if (this._sel < 0) {
            if (!st.slots[i].length) { PocketSortSoundEngine.playDeny(); return; }
            this._sel = i;
            this._drawSel();
            PocketSortSoundEngine.playPick();
            return;
        }

        if (this._sel === i) { this._clearSel(); PocketSortSoundEngine.playCancel(); return; }

        if (psCanMove(st, this._sel, i)) { this._doMove(this._sel, i); return; }

        // Đích không nhận: nếu ô vừa chạm có coin thì hiểu là ĐỔI Ý chọn ô khác, chứ
        // không kêu sai. Bắt người chơi bấm huỷ rồi mới chọn lại là thừa một cú chạm.
        if (st.slots[i].length) {
            // MỘT cọc dâng tại một thời điểm. Bản trước gán thẳng `this._sel = i` mà
            // không hạ cọc cũ: cọc cũ đã bị _drawSel đẩy lên 0,64 đường kính và phóng
            // to, giờ không còn ai trả nó về — hai cọc cùng lơ lửng, nhìn như đang chọn
            // cả hai. _clearSel() là chỗ duy nhất trả lại đủ ba thứ (chỗ đứng, cỡ, lớp).
            this._clearSel();
            this._sel = i;
            this._drawSel();
            PocketSortSoundEngine.playPick();
        } else {
            PocketSortSoundEngine.playDeny();
            this._nudge(i);
        }
    },

    _clearSel: function () {
        if (this._sel < 0) return;
        // _place() trả lại CẢ BA thứ cú nhấc đã đổi: chỗ đứng, cỡ và lớp vẽ. Bản trước
        // chỉ trả lại cỡ, nên khi có nhấc thật thì bỏ chọn xong coin đứng lơ lửng.
        var i = this._sel, arr = this._coins[i], k;
        for (k = 0; k < arr.length; k++) this._place(i, k);
        this._sel = -1;
        this._retag(i);
        this._drawSel();
    },

    /**
     * Ô đang chọn: cụm coin sắp nhấc ĐI LÊN THẬT. KHÔNG ĐÓNG KHUNG.
     *
     * ══ VÌ SAO ĐỔI TỪ "PHÌNH TẠI CHỖ" SANG NHẤC THẬT ═══════════════════════════
     *
     * Bản trước chỉ cho cụm phình 1,04 -> 1,11 rồi bảo là không nhấc được vì chồng treo
     * từ mép trên xuống nên nhấc sẽ đè hàng dưới. Sai ở chỗ hiểu sai hướng: cụm sắp
     * nhấc là mấy viên nằm THẤP NHẤT trên màn, nên "nhấc" là đi LÊN, tức là đi vào
     * trong lòng ô, đè lên mấy viên phía sau nó — đúng như bản gốc.
     *
     * Bản gốc có số hẳn hoi cho việc này: LookAndFeel."RaiseHeight" = 1.2, mà đường
     * kính coin là 2.0 đơn vị thế giới ⇒ nhấc 0,6 đường kính. Đo lại trên máy đang
     * chạy bản gốc: cụm nhảy lên 58 px trên đường kính 90 px = 0,63, và phình thêm
     * ~1,03 lần. Hai nguồn độc lập khớp nhau nên đây là số thật, không phải phỏng.
     *
     * Nhấc bao nhiêu còn bị KẸP lại theo chỗ trống thật phía trên cụm: ô mới có một
     * viên thì viên đó đang nằm sát mép trên rồi, nhấc đủ 0,6 đường kính là nó chui ra
     * khỏi khay. Cho phép ăn nốt khe gỗ giữa hai hàng, không hơn — quá khe là đè vào
     * coin của ô trên, thành ra hai ô dính nhau.
     */
    _drawSel: function () {
        var L = this._L;
        // Tutorial bước TAKE kết thúc bằng việc CHỌN được ô, mà chọn ô không đi qua
        // _endTurn (chưa phải một nước đi), nên phải bắt nhịp ở đây.
        if (this._tut) this._tutAdvance();
        if (this._sel < 0) return;

        var s = this._st.slots[this._sel];
        var n = psTopRun(s), k;

        // ══ CHỌN Ô THÌ KHÔNG ĐÓNG KHUNG GÌ HẾT ════════════════════════════════════
        //
        // Ô này đã qua hai đời khung: khung VÀNG mách nước "bỏ vào đây là đủ 10" (chủ
        // dự án gỡ: "ko cần báo hiệu"), rồi khung XANH ôm ô đang chọn. Giờ gỡ nốt cái
        // thứ hai: "lúc chọn ko cần border, chỉ cần khối coin nổi lên thôi".
        //
        // Và đúng là không mất gì: cụm coin nhấc lên 0,64 đường kính kèm sóng chạy dọc
        // cọc đã tự nói "đang cầm cọc này" rõ hơn một nét viền. Viền xanh vẫn còn dùng,
        // nhưng dành riêng cho khoảnh khắc GỘP THẬT (_mergeFx) — ở đó nó là phần
        // thưởng chứ không phải nhãn dán.
        var kTop = s.length - n;                       // viên cao nhất trên màn của cụm
        // KHÔNG kẹp cú nhấc vào chỗ trống còn lại trong ô. Đo trên bản gốc: cụm được chọn
        // nhấc đúng 0,64 đường kính và NHÔ HẲN RA NGOÀI miệng rãnh — coin vẽ đè lên gỗ nên
        // không sao. Bản kẹp trước đó cho cụm 10 viên (ô đầy, chỗ trống = 0) nhấc vỏn vẹn
        // 34/88 px, sờ vào như bàn phím lún chứ không phải nhấc cả cụm lên tay.
        var lift = L.raise;

        // ══ NHẤC THÀNH SÓNG, KHÔNG NHẤC CẢ TẤM ═══════════════════════════════════
        //
        // Cả cụm bật lên cùng một lúc thì trông như một miếng bìa cứng. Bản gốc cho
        // từng viên đi lệch nhau một nhịp, thành gợn sóng chạy dọc cọc — và nó có số
        // hẳn hoi trong LookAndFeel: CoinsWaveDurationPerCoin 0.05, tổng cả dải bó
        // trong CoinsMoveWaveTotalDelay 0.125. Cụm 2 viên thì cách nhau trọn 0,05 s
        // cho rõ từng viên; cụm 10 viên thì bó lại còn 0,014 s để sóng không lê thành
        // đoàn tàu. Cùng công thức với cú bay ở _doMove, nên hai chuyển động cùng nhịp.
        //
        // Sóng chạy từ viên THẤP NHẤT trên màn (k lớn nhất) ngược lên: đó là viên nằm
        // ở miệng rãnh, viên mà ngón tay chạm vào. Tay chạm đâu thì sóng bắt đầu ở đó.
        var dPer = Math.min(PS2_WAVE_PER, PS2_WAVE_TOTAL / Math.max(1, n - 1));

        for (k = kTop; k < s.length; k++) {
            var sp = this._coins[this._sel][k];
            if (!sp) continue;
            var base = psCoinPos2(L, this._sel, k);
            sp.stopAllActions();
            // Trên MỌI coin đứng yên (20..29) VÀ trên MỌI nhãn bậc của ô khác (40).
            //
            // Bản trước để 30..39, tức dưới nhãn: cọc hàng dưới nhấc lên thò vào lòng ô
            // hàng trên thì che được coin của ô đó nhưng KHÔNG che được con số của nó —
            // số của ô trên in đè lên mặt đồng vừa nhấc. Nhãn của chính ô đang nhấc được
            // đẩy lên 56 ngay bên dưới, nên vẫn thấy mình đang cầm bậc mấy.
            sp.setLocalZOrder(PS2_Z_SEL + k);
            sp.runAction(cc.sequence(
                cc.delayTime(dPer * (s.length - 1 - k)),
                cc.spawn(
                    cc.moveTo(0.09, cc.p(base.x, base.y + lift)).easing(cc.easeQuadraticActionOut()),
                    cc.scaleTo(0.09, PS2_RAISE_S))));
        }

        // Nhãn bậc in trên viên đỉnh, mà viên đỉnh vừa bị nhấc — nhãn phải đi theo, không
        // thì con số rơi lại giữa chồng. Viên đỉnh là viên mở sóng (trễ 0) nên nhãn cũng
        // không trễ.
        var t = this._tags[this._sel];
        if (t && t.isVisible()) {
            var tp = psCoinPos2(L, this._sel, s.length - 1);
            t.stopAllActions();
            t.setLocalZOrder(PS2_Z_SEL + PS_CAP + 2);   // trên cả cọc vừa nhấc
            t.runAction(cc.moveTo(0.09,
                cc.p(tp.x, tp.y - Math.round(L.coinH * 0.07) + lift))
                .easing(cc.easeQuadraticActionOut()));
        }
    },

    /** Lắc nhẹ một ô để nói "không được" mà không cần chữ. */
    _nudge: function (i) {
        var n = this._ovl[i];
        n.stopAllActions();
        n.runAction(cc.sequence(cc.moveBy(0.05, 5, 0), cc.moveBy(0.05, -10, 0),
                                cc.moveBy(0.05, 5, 0)));
    },

    // ─── Hoạt hình cho MAGNET (#191) ─────────────────────────────────────────
    //
    // Anh: "dùng thì các đồng coin có action, hiện tại dùng item thấy coin đổi luôn mà
    // ko có cảm giác". Đúng: _boostSlot gọi psApplyMagnet rồi _rebuild(i) ngay trong
    // cùng một khung hình, nên cả chồng coin NHẢY sang thứ tự mới — không ai kịp thấy
    // chuyện gì vừa xảy ra, mà đây lại là món đắt nhất bảng.
    //
    // Chia làm hai nhịp có một khoảng lặng ở giữa: cả chồng xoáy bốc lên rồi teo lại
    // (_spinOut), tới lúc khuất mới đổi dữ liệu, rồi chồng MỚI xoáy ngược rơi xuống
    // (_spinIn). Vẫn là moveBy/scaleTo/rotateBy — không có API nào lạ với JSB.

    /** Nhấc cả chồng coin của ô `i` lên, xoáy và teo dần. `done` gọi khi khuất hẳn. */
    _spinOut: function (i, done) {
        var arr = this._coins[i], L = this._L, k, self = this;
        var lift = Math.round(L.coinD * 0.75), per = 0.024;
        for (k = 0; k < arr.length; k++) {
            var sp = arr[k];
            sp.stopAllActions();
            sp.runAction(cc.sequence(
                cc.delayTime(per * k),
                cc.spawn(cc.moveBy(0.22, 0, lift),
                         cc.rotateBy(0.22, 220),
                         cc.scaleTo(0.22, 0.12))));
        }
        this._tags[i].setVisible(false);
        // Hẹn giờ treo trên _fx: nó là node cố định của bàn, không bị _rebuild gỡ mất
        // giữa chừng như mấy sprite coin ở trên.
        this._fx.runAction(cc.sequence(
            cc.delayTime(per * Math.max(0, arr.length - 1) + 0.23),
            cc.callFunc(function () { if (!self._leaving) done(); })));
    },

    /** Thả chồng coin VỪA DỰNG LẠI của ô `i` từ trên xuống, xoáy ngược lại. */
    _spinIn: function (i, done) {
        var arr = this._coins[i], L = this._L, k, self = this;
        var lift = Math.round(L.coinD * 0.75), per = 0.024;
        for (k = 0; k < arr.length; k++) {
            var sp = arr[k], p = psCoinPos2(L, i, k);
            sp.stopAllActions();
            sp.setPosition(p.x, p.y + lift);
            sp.setRotation(-220);
            sp.setScale(0.12);
            sp.runAction(cc.sequence(
                cc.delayTime(per * k),
                cc.spawn(cc.moveTo(0.24, cc.p(p.x, p.y)),
                         cc.rotateTo(0.24, 0),
                         cc.scaleTo(0.24, 1).easing(cc.easeBackOut()))));
        }
        this._fx.runAction(cc.sequence(
            cc.delayTime(per * Math.max(0, arr.length - 1) + 0.25),
            cc.callFunc(function () {
                if (self._leaving) return;
                // Trả mọi thứ về đúng vị trí/lớp chuẩn: easeBackOut vọt quá 1 rồi mới
                // về, kết thúc sớm một khung là còn dư scale lẻ.
                for (var j = 0; j < self._coins[i].length; j++) self._place(i, j);
                self._retag(i);
                done();
            })));
    },

    // ─── Nước đi ─────────────────────────────────────────────────────────────

    _doMove: function (from, to) {
        var st = this._st, L = this._L, self = this;

        this._clearSel();
        this._pushUndo();

        var n = Math.min(psTopRun(st.slots[from]), psSlotFree(st.slots[to]));
        var base = st.slots[to].length;

        // Gỡ sprite khỏi mảng nguồn TRƯỚC khi đổi dữ liệu, đẩy sang mảng đích SAU — và
        // đảo thứ tự, vì ps2Move pop từ đỉnh nguồn nên viên trên cùng lại thành viên
        // dưới cùng của phần mới ở đích. Sai chỗ này thì mấy viên coin đổi chỗ cho nhau
        // giữa lúc bay, nhìn ra ngay.
        var moved = this._coins[from].splice(st.slots[from].length - n, n);
        var res = ps2Move(st, from, to);
        if (!res) { this._rebuild(from); this._rebuild(to); return; }

        var k;
        for (k = 0; k < n; k++) this._coins[to].push(moved[n - 1 - k]);

        this._busy = true;
        PocketSortSoundEngine.playDrop(res.coin);

        // ══ NHỊP BAY: chép số của bản gốc, không đặt bừa nữa ═══════════════════
        //
        // LookAndFeel: CoinsBaseMoveDuration 0.25, CoinsMoveSpeed 38 (đơn vị thế giới/
        // giây), CoinsMoveWaveTotalDelay 0.125, CoinsWaveDurationPerCoin 0.05,
        // CoinsMovingParabolaHeight 2.5. Quy về đường kính coin (2.0 đơn vị) thì vòng
        // cung cao 1,25 đường kính và tốc độ 19 đường kính/giây.
        //
        // Thời lượng lấy MAX của mốc nền và quãng-đường/tốc-độ: sang ô bên cạnh thì
        // 0,25 s, mà quăng chéo cả bàn thì ~0,35 s. Bản trước đóng cứng 0,18 s cho mọi
        // cú — vừa nhanh hơn gốc gần một nửa vừa mất cái nhịp "xa thì lâu hơn".
        //
        // Trễ theo viên là NHỎ HƠN giữa mốc mỗi viên và tổng trễ chia đều: cụm 2 viên
        // thì cách nhau 0,05 s cho rõ từng viên, cụm 10 viên thì bó lại còn 0,014 s để
        // cả dải vẫn gói gọn trong 0,125 s chứ không lê thành đoàn tàu.
        var arc  = Math.round(L.coinD * PS2_ARC_K);
        var dPer = Math.min(PS2_WAVE_PER, PS2_WAVE_TOTAL / Math.max(1, n - 1));
        var src  = psCoinPos2(L, from, st.slots[from].length);

        var last = 0;
        for (k = 0; k < n; k++) {
            var idx = base + k;
            var sp = this._coins[to][idx];
            var dst = psCoinPos2(L, to, idx);
            var dx = dst.x - src.x, dy = dst.y - src.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var t = Math.max(PS2_MOVE_DUR, dist / (PS2_MOVE_SPD * L.coinD));
            var d = dPer * k;
            if (d + t > last) last = d + t;
            sp.stopAllActions();
            sp.setScale(1);
            sp.setLocalZOrder(PS2_Z_FLY + k);
            sp.runAction(cc.sequence(
                cc.delayTime(d),
                cc.jumpTo(t, cc.p(dst.x, dst.y), arc, 1)));
        }

        this._retag(from);
        this.scheduleOnce(function () {
            if (self._leaving) return;
            var j;
            for (j = 0; j < self._coins[to].length; j++) self._place(to, j);
            self._retag(to);
            self._runMerges();
        }, last + PS2_REPLACE_D);
    },

    // ─── Nút DROP ────────────────────────────────────────────────────────────

    _doDrop: function () {
        var st = this._st, L = this._L, self = this;

        if (!ps2CanDrop(st)) { this._gameOver(); return; }

        this._clearSel();
        this._pushUndo();

        var pre = [], i;
        for (i = 0; i < PS_SLOTS; i++) pre.push(st.slots[i].length);

        var res = ps2Drop(st);
        if (!res) { this._gameOver(); return; }

        // Bước DROP của tutorial đóng lại NGAY TẠI ĐÂY.
        //
        // Bản trước để _tutAdvance() tự soi `st.drops > T.drops` từ _endTurn. Trên máy
        // nó không bao giờ khớp: đóng game rồi mở lại, tutorial chạy lại từ bước TAKE,
        // tức markTutorial() chưa từng được gọi — người chơi bị kẹt vĩnh viễn với bong
        // bóng "Tap DROP" che mất hàng ô giữa, và vì tutorial chặn mọi chạm ngoài khung
        // vàng nên không thoát ra được bằng cách chơi tiếp.
        //
        // Không đi dò tiếp xem nhịp nào nuốt mất lần soi đó, vì cách soi mới là chỗ sai:
        // "đã rót được một lượt chưa" là việc CHÍNH HÀM NÀY vừa làm xong, biết chắc chắn.
        // Bắt nó ở đây thì không còn phụ thuộc vào việc _endTurn có chạy đúng nhịp không.
        //
        // Từ #189 thì chỗ này KHÔNG đóng tutorial nữa mà sang bước 3 (chỉ lên thẻ mục
        // tiêu); bước 3 tự hết giờ rồi mới gọi _tutDone. Vẫn phải bắt ở đây chứ không
        // giao lại cho _tutAdvance, vì lý do gốc bên trên không hề mất đi.
        if (this._tut && this._tut.step === 2) this._tutShow(3);

        this._busy = true;
        // Bậc của step ĐẦU TIÊN, không phải "bậc của lượt": từ khi máy phát rót nhiều ô
        // một lúc thì mỗi ô một bậc riêng, lượt này không còn một bậc chung nào cả. Kêu
        // đúng một tiếng cho cả lượt thay vì ba tiếng chồng lên nhau.
        PocketSortSoundEngine.playDrop(res.steps[0].tier);

        var from = cc.p(this._B.drop.x + this._B.drop.w / 2,
                        this._B.drop.y + this._B.drop.h / 2);
        var last = 0, si, k;

        // Bước giãn trễ co lại khi lượt rót to (xem PS2_DROP_WAVE_MAX): từ #357 một cú
        // DROP có thể ra 5 cọc x 6 đồng, giữ nguyên 0,05 s mỗi bậc là khoá tay người chơi
        // gần một giây cho một cú bấm.
        var maxN = 0;
        for (si = 0; si < res.steps.length; si++) {
            if (res.steps[si].n > maxN) maxN = res.steps[si].n;
        }
        var lastIdx = (res.steps.length - 1) * 2 + Math.max(0, maxN - 1);
        var dPer = (lastIdx > 0)
            ? Math.min(PS2_WAVE_PER, PS2_DROP_WAVE_MAX / lastIdx)
            : PS2_WAVE_PER;

        for (si = 0; si < res.steps.length; si++) {
            var step = res.steps[si];
            for (k = 0; k < step.n; k++) {
                var idx = pre[step.slot] + k;
                var sp = PSAssets.makeCoin3d(step.tier, L.coinD);
                sp.setPosition(from.x, from.y);
                this._world.addChild(sp, PS2_Z_FLY + si * 4 + k);
                this._coins[step.slot].push(sp);

                // CoinsSpawnedParabolaHeight 2.5 — cùng thước với cú bay thường, tính
                // theo ĐƯỜNG KÍNH chứ không theo chiều cao ô: theo chiều cao ô thì màn
                // càng cao coin quăng càng vống, mà cỡ coin lại không đổi.
                var dst = psCoinPos2(L, step.slot, idx);
                var d = dPer * (si * 2 + k), t = PS2_MOVE_DUR;
                if (d + t > last) last = d + t;
                sp.runAction(cc.sequence(
                    cc.delayTime(d),
                    cc.jumpTo(t, cc.p(dst.x, dst.y), Math.round(L.coinD * PS2_ARC_K), 1)));
            }
        }

        this.scheduleOnce(function () {
            if (self._leaving) return;
            var a, b;
            for (a = 0; a < res.steps.length; a++) {
                var sl = res.steps[a].slot;
                for (b = 0; b < self._coins[sl].length; b++) self._place(sl, b);
                self._retag(sl);
            }
            self._runMerges();
        }, last + 0.05);
    },

    // ─── Gộp ─────────────────────────────────────────────────────────────────

    /**
     * ps2Merges() quét cả bàn và có thể trả VỀ NHIỀU sự kiện (gộp xong đẻ ra coin bậc
     * trên, ô khác lại vừa đủ 10). Chạy hoạt hình lần lượt từng cái chứ không cùng lúc:
     * hai banner AUTOMERGE chồng lên nhau thì không đọc được cái nào.
     */
    _runMerges: function () {
        var self = this;
        var evs = ps2Merges(this._st);
        if (!evs || !evs.length) { this._endTurn(); return; }

        // Đặt phiếu giữ cho MỌI mục tiêu vừa được chấm, đặt NGAY tại đây — trước bất kỳ
        // lần _refreshGoal nào. ps2Merges() ở dòng trên đã cộng `got` rồi, nên chậm một
        // nhịp là con số kịp tụt trước lúc đồng xu bay. Xem _goalFly.
        var qi;
        for (qi = 0; qi < evs.length; qi++) {
            if (evs[qi].goalHit) this._goalHoldAdd(evs[qi].goalTier);
        }

        qi = 0;
        var next = function () {
            if (self._leaving) return;
            if (qi >= evs.length) { self._endTurn(); return; }
            var ev = evs[qi++];
            self._mergeFx(ev, function () {
                if (self._leaving) return;
                // Xong màn thì DỪNG chuỗi lại để khoe PERFECT!, rồi mới chạy tiếp mấy sự
                // kiện gộp còn lại. Chạy tiếp ngay thì viền gộp của ô sau đè lên màn
                // thưởng, mà màn thưởng lại đang chờ người chơi bấm nút.
                var after = function () {
                    if (self._leaving) return;
                    if (ev.stageDone) self._stageUp(next);
                    else next();
                };
                // Chuyến bay nằm TRONG chuỗi: sự kiện gộp kế tiếp phải đợi đồng xu hạ
                // cánh, không thì hai ba đồng cùng bay chồng lên nhau và màn PERFECT!
                // bật ra trước khi số trên thẻ kịp trừ.
                if (ev.goalHit) self._goalFly(ev.slot, ev.goalTier, after);
                else after();
            });
        };
        next();
    },

    /**
     * Qua màn: nhích bảng màn lên một nấc rồi mở màn thưởng PERFECT!.
     *
     * Bàn KHÔNG bị dọn (xem ps2NextStage) — đó là điều kiện để nhiệm vụ "9 đồng bậc 14"
     * còn khả thi: người chơi gom xuyên nhiều màn trong cùng một ván.
     */
    _stageUp: function (cb) {
        var st = this._st, self = this;
        var before = st.lvl;
        ps2NextStage(st);
        // Mục tiêu thay bộ mới thì phiếu giữ của bộ cũ hết nghĩa. Không dọn thì một tier
        // trùng tên ở màn sau bị cộng nhầm, thẻ hiện thừa một đơn vị mãi không trừ.
        this._goalHold = {};
        PocketSortSoundEngine.playWin();
        // Màn mới có thể mở thêm một hàng ô — bàn phải dựng lại theo số hàng mới, không
        // thì hàng đó nằm ngoài tấm gỗ. Đặt TRƯỚC _perfect: bảng PERFECT gắn thẳng vào
        // layer, dựng lại bàn sau khi mở bảng là bàn nhảy lên trước mặt người chơi.
        this._relayout(ps2VisRows(st));
        this._drawGrooves();
        this._drawOverlays();
        this._refreshHud();
        this._save();
        this._perfect(st.lvl > before, function () {
            if (self._leaving) return;
            self._refreshHud();
            if (cb) cb();
        });
    },

    /**
     * Màn "PERFECT!" giữa hai màn chơi.
     *
     * Dựng riêng chứ không mượn _panelOpen: ảnh gốc KHÔNG có thân bảng kem, không có nút
     * X, chữ đặt thẳng lên nền tối tràn màn hình. Nhét vào _panelOpen thì phải bịa thêm
     * một cái khung mà bản gốc không có, lại còn cái nút X cho người chơi đóng ngang —
     * mà đóng ngang thì mất luôn phần thưởng.
     *
     * Vẫn gán vào this._panel để dùng lại đường định tuyến chạm của _onPanelTap; body đặt
     * bằng cả màn hình nên chạm ra ngoài nút KHÔNG đóng — phải bấm Next hoặc Get x2.
     */
    _perfect: function (levelUp, done) {
        var W = this._W, H = this._H, self = this;
        var cx = W / 2;
        var gems = PS2_STAGE_GEMS;
        var taken = false;

        var node = new cc.Node();
        this.addChild(node, PS2_Z_PANEL);
        var P = { node: node, boxes: [], body: { x: 0, y: 0, w: W, h: H } };

        var dim = new cc.DrawNode();
        dim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(34, 16, 46, 236), 0,
                     cc.color(34, 16, 46, 236));
        node.addChild(dim, 0);

        var title = ps2Text('PERFECT!', Math.round(Math.min(W * 0.16, 66)),
                            cc.color(255, 200, 40));
        title.setPosition(cx, H * 0.78);
        node.addChild(title, 1);
        title.setScale(0.3);
        title.runAction(cc.scaleTo(0.24, 1.0).easing(cc.easeBackOut()));

        // Đống gem: một viên to ở giữa, hai viên nhỏ nép hai bên. Bộ ảnh gốc mình trích
        // được chỉ có MỘT viên gem rời (ps_gem.png), không có ảnh đống gem, nên em xếp
        // ba viên cùng file thay vì vẽ tay một đống mới.
        var gy = H * 0.56, gsz = Math.round(Math.min(W * 0.20, 96));
        var g1 = PSAssets.make('gem', Math.round(gsz * 0.62));
        g1.setPosition(cx - gsz * 0.46, gy - gsz * 0.12);
        node.addChild(g1, 1);
        var g2 = PSAssets.make('gem', Math.round(gsz * 0.62));
        g2.setPosition(cx + gsz * 0.42, gy - gsz * 0.16);
        node.addChild(g2, 1);
        var g0 = PSAssets.make('gem', gsz);
        g0.setPosition(cx - gsz * 0.06, gy + gsz * 0.10);
        node.addChild(g0, 2);

        var gtx = ps2Text('' + gems, Math.round(gsz * 0.46), cc.color(255, 255, 255));
        gtx.setAnchorPoint(cc.p(0, 0.5));
        gtx.setPosition(cx + gsz * 0.62, gy - gsz * 0.06);
        node.addChild(gtx, 3);

        // THANH "New Feature" ĐÃ GỠ theo lệnh của chủ dự án.
        //
        // Nó đo tiến trình tới mốc featureUnlocks của bản gốc (PS2_FEATURE_STAGES = màn
        // 9 / 19). Vấn đề: bên mình KHÔNG có tính năng nào thật sự mở ra ở hai mốc đó —
        // chúng là mốc của bản gốc, nơi màn 9 mở rương và màn 19 mở sự kiện. Ở đây thanh
        // chạy đầy rồi hiện "Feature Unlocked!" mà chẳng có gì mở, đúng kiểu lời hứa
        // suông mà ba tấm live-ops ở đỉnh màn đã bị gỡ vì nó. ps2FeatureProgress vẫn còn
        // trong Defs (có bài kiểm tra dùng), chỉ là màn thưởng không gọi tới nữa.

        if (levelUp) {
            var lt = ps2Text('LEVEL ' + this._st.lvl, 22, cc.color(255, 236, 180));
            lt.setPosition(cx, H * 0.67);
            node.addChild(lt, 1);
        }

        // Trả thưởng CHỈ MỘT LẦN dù bấm kiểu gì: cờ `taken` chặn trường hợp bấm Get x2 rồi
        // quảng cáo hỏng, rơi về nhánh thất bại và cộng thêm lần nữa.
        //
        // GEM CỘNG VÀO VÍ KHI VIÊN CUỐI HẠ CÁNH, không phải lúc bấm nút — cùng một luật
        // với _goalFly và _gemFly: số chỉ đổi khi có vật thể tới nơi, không thì người chơi
        // không nối được "đống gem vừa xem" với "con số góc màn".
        var pay = function (mul) {
            if (taken) return;
            taken = true;
            var total = gems * mul;

            // Gỡ bảng khỏi đường định tuyến chạm NGAY, nhưng ảnh còn mờ dần 0,14s để
            // đống gem bay ra từ đúng chỗ mắt đang nhìn. Không sợ người chơi chạm bậy
            // lúc bay: cả chuỗi này nằm trong _runMerges nên _busy vẫn đang bật.
            self._panel = null;
            node.runAction(cc.sequence(cc.fadeOut(0.14), cc.removeSelf()));

            self._gemShower(cc.p(cx, gy), gsz, total, function () {
                if (self._leaving) return;
                // QUẢNG CÁO CHÈN TRƯỚC KHI VÀO MÀN SAU.
                //
                // Chỉ ở đường Next. Ai vừa bấm Get x2 là vừa xem xong một quảng cáo có
                // thưởng — dí thêm quảng cáo chèn ngay sau đó là dạy người chơi rằng bấm
                // nút thưởng thì bị phạt hai lần. CasualAds.showThen tự hỏi van tần suất
                // bên Java rồi mới chiếu, chiếu không được thì chạy `next` luôn.
                if (mul > 1) { if (done) done(); return; }
                CasualAds.showThen('pocketsort_next_level', function () {
                    if (self._leaving) return;
                    if (done) done();
                });
            });
        };

        var bwid = Math.min(Math.floor((W - 60) / 2), 190), bhh = 68;
        var byy = H * 0.20;
        this._panelBtn(node, P, 'green', cx - bwid - 8, byy, bwid, bhh, 'Next',
                       function () { pay(1); });
        this._panelBtn(node, P, 'yellow', cx + 8, byy, bwid, bhh,
                       'Get x' + PS2_REWARD_MUL, function () {
            // Quảng cáo hỏng thì vẫn trả thưởng gốc chứ không nuốt luôn: người chơi bấm
            // nhầm hay mạng rớt mà mất cả phần thưởng là kiểu ức chế không đáng có.
            ps2WatchAd(function () {
                if (self._leaving || taken) return;
                // XEM XONG PHẢI THẤY NÓ NHÂN ĐÔI.
                //
                // Bản trước xem quảng cáo xong bảng đóng cái rụp, số trên ví nhảy thẳng
                // từ 0 lên 120 — không có một khung hình nào nói rằng cái nút vừa bấm đã
                // ăn thua. Giờ: đống gem nảy lên, chữ "x2" bung ra, con số tự đếm từ
                // `gems` lên `gems * 2` rồi mới bay về ví.
                self._x2Burst(node, cx, gy, gsz, gtx, gems, function () {
                    pay(PS2_REWARD_MUL);
                });
            }, function () { pay(1); });
        });

        this._panel = P;
        PocketSortSoundEngine.playReveal();
    },

    /**
     * Hiệu ứng nhân đôi phần thưởng ở màn PERFECT!.
     *
     * Chạy TRÊN chính bảng đang mở (`node`) để đống gem không bị nhân bản: mấy viên gem
     * gốc nảy tại chỗ, một vòng gem con bung ra rồi mờ đi, chữ x2 bật lên, con số đếm dần.
     * Tổng 0,72s — đủ đọc, chưa đủ sốt ruột.
     *
     * Vẽ bằng SPRITE và cc.action, không đụng DrawNode: một DrawNode vẽ lại mỗi khung là
     * đường thẳng tới SIGSEGV (bài học Two Cars).
     */
    _x2Burst: function (node, cx, gy, gsz, gtx, gems, cb) {
        var self = this, i;

        PocketSortSoundEngine.playWin();
        this._buzz();

        // Vòng gem bung ra tám hướng rồi tan.
        for (i = 0; i < 8; i++) {
            var a = i * Math.PI / 4;
            // Bọc một tầng vì cùng lý do đã ghi ở _gemShower: scaleTo(0.42, 0.2) dưới
            // đây ghi đè phép co của PSAssets.make, viên gem đang lẽ ra teo đi thì lại
            // phình về 0,2 lần CỠ ẢNH GỐC — to hơn cả lúc xuất phát.
            var sp = new cc.Node();
            sp.setCascadeOpacityEnabled(true);
            sp.addChild(PSAssets.make('gem', Math.round(gsz * 0.34)), 0);
            sp.setPosition(cx, gy);
            sp.setOpacity(230);
            node.addChild(sp, 4);
            sp.runAction(cc.sequence(
                cc.spawn(cc.moveBy(0.42, Math.cos(a) * gsz * 1.5, Math.sin(a) * gsz * 1.5)
                           .easing(cc.easeSineOut()),
                         cc.scaleTo(0.42, 0.2),
                         cc.fadeOut(0.42)),
                cc.removeSelf()));
        }

        var x2 = ps2Text('x' + PS2_REWARD_MUL, Math.round(gsz * 0.9), cc.color(255, 226, 84));
        x2.setPosition(cx, gy + gsz * 0.95);
        x2.setScale(0.2);
        node.addChild(x2, 5);
        x2.runAction(cc.sequence(
            cc.scaleTo(0.18, 1.25).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1.0),
            cc.delayTime(0.28),
            cc.fadeOut(0.16),
            cc.removeSelf()));

        // Con số đếm lên. Mười hai nhịp bằng cc.sequence chứ không schedule riêng: hành
        // động chết theo node, không sợ còn treo lại sau khi bảng đóng.
        var steps = [], k;
        for (k = 1; k <= 12; k++) {
            (function (kk) {
                steps.push(cc.delayTime(0.035));
                steps.push(cc.callFunc(function () {
                    gtx.setString('' + Math.round(gems + gems * kk / 12));
                }));
            })(k);
        }
        steps.push(cc.delayTime(0.20));
        steps.push(cc.callFunc(function () {
            if (self._leaving) return;
            if (cb) cb();
        }));
        gtx.runAction(cc.sequence(steps));
        gtx.runAction(cc.sequence(cc.scaleTo(0.14, 1.45).easing(cc.easeBackOut()),
                                  cc.scaleTo(0.16, 1.0)));
    },

    /**
     * Đống gem tách thành mấy viên bay về ô kim cương ở đỉnh màn, tới nơi ví mới cộng.
     *
     * Hai chặng cc.moveTo chứ không cc.bezierTo — JSB nuốt bezier, đúng lý do _goalFly
     * cũng phải bẻ đường bay làm hai đoạn.
     */
    _gemShower: function (from, gsz, total, cb) {
        var self = this, dst = this._gemPos;
        var n = 7, landed = 0, i;

        if (!dst) {                       // HUD chưa dựng: trả tiền thẳng, đừng treo chuỗi
            PSProfile.addGems(total);
            if (cb) cb();
            return;
        }

        for (i = 0; i < n; i++) {
            // ══ VIÊN GEM PHẢI ĐƯỢC BỌC MỘT TẦNG ════════════════════════════════
            //
            // PSAssets.make() chỉnh cỡ bằng setScale(tw / bề-rộng-ảnh) — đúng cái bẫy
            // đã ghi ở _makeCoinNode bên PocketSortAssets.js. Ở đây setScale(0.55)
            // rồi scaleTo(1.0) GHI ĐÈ luôn phép co ấy, nên viên gem nhảy về cỡ ảnh
            // gốc: ps_gem.png rộng ~200 px trên bàn thiết kế rộng 500, tức mỗi viên
            // chiếm 40% bề ngang màn. Chủ dự án bắt được đúng chỗ này ("hình kim
            // cương lúc xuất phát bay hơi to") — và nó là LỖI, không phải số chỉnh sai.
            //
            // Bọc vào một cc.Node thì phép co nằm ở CON, scale hiệu ứng nằm ở CHA,
            // đúng cách _gemFly và _banner đã làm. Kèm cascade opacity để sau này có
            // fadeOut thì đứa con cũng mờ theo.
            var sp = new cc.Node();
            sp.setCascadeOpacityEnabled(true);
            var gi = PSAssets.make('gem', Math.round(gsz * 0.34));
            sp.addChild(gi, 0);
            sp.setPosition(from.x + (i / (n - 1) - 0.5) * gsz * 1.1,
                           from.y + ((i % 2) ? gsz * 0.16 : -gsz * 0.16));
            sp.setScale(0.55);
            this.addChild(sp, PS2_Z_PANEL + 1);

            var apex = cc.p(Math.round((sp.getPositionX() + dst.x) / 2),
                            Math.round(Math.max(from.y, dst.y) + gsz * 0.55));

            sp.runAction(cc.sequence(
                cc.delayTime(0.10 + i * 0.05),
                cc.spawn(cc.moveTo(0.18, apex).easing(cc.easeSineOut()),
                         cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut())),
                cc.spawn(cc.moveTo(0.30, cc.p(dst.x, dst.y)).easing(cc.easeSineIn()),
                         cc.scaleTo(0.30, 0.40),
                         cc.rotateBy(0.30, 180)),
                cc.callFunc(function () {
                    if (self._leaving) return;
                    landed++;
                    PocketSortSoundEngine.playCoin();
                    // Viên cuối mới cộng tiền — cộng từng viên thì con số nhảy bảy lần
                    // với bảy cái số lẻ chẳng ai đọc kịp.
                    if (landed >= n) {
                        PSProfile.addGems(total);
                        self._refreshHud();
                        if (cb) cb();
                    }
                    self._gemTxt.stopAllActions();
                    self._gemTxt.setScale(1);
                    self._gemTxt.runAction(cc.sequence(cc.scaleTo(0.07, 1.30),
                                                       cc.scaleTo(0.09, 1.0)));
                }),
                cc.removeSelf()));
        }
    },

    // ─── Vòng lặp ────────────────────────────────────────────────────────────

    update: function (dt) {
        if (!this._ready || this._leaving) return;

        // Ô thuê đếm ngược. Chỉ đụng tới hai lần một giây: đếm ngược ở đây là chữ, cập
        // nhật 60 lần/giây chỉ tốn điện mà mắt không thấy khác.
        this._rentT += dt;
        if (this._rentT < 0.5) return;
        this._rentT = 0;

        var now = Date.now(), i, changed = false;
        for (i = 0; i < PS_SLOTS; i++) {
            if (this._st.kinds[i] !== PS2_KIND_RENT) continue;
            var left = ps2RentLeft(this._st, i, now);
            if (this._rentTxt && this._rentTxt[i]) {
                this._rentTxt[i].setString(left > 0 ? this._mmss(left) : '');
            }
        }

        if (!this._busy) {
            var exp = ps2ExpireRent(this._st, now);
            if (exp) {
                changed = true;
                this._rebuildAll();
                this._toast(exp.extended ? 'RENT EXTENDED' : 'RENT EXPIRED');
            }
        }
        // Không còn nhánh `else`: nhánh đó chỉ để tích tắc lại đồng hồ hồi tim mỗi
        // giây, mà ô tim đã gỡ. Nhịp này giờ chỉ còn việc đếm giờ thuê ô.
        if (changed) { this._drawGrooves(); this._drawOverlays(); this._refreshHud(); this._save(); }
    },

    // ─── Hiệu ứng gộp ────────────────────────────────────────────────────────
    //
    // Gộp là khoảnh khắc DUY NHẤT đáng ăn mừng của game này: mười viên biến thành hai
    // viên bậc trên, và đó cũng là lúc duy nhất người chơi nhận gem. Nên nó được dựng
    // thành một chuỗi có mở đầu, cao trào, kết — chứ không phải một cú chớp rồi thôi.
    //
    //   0.00  mười viên co lại, xoay, dồn về tâm ô
    //   0.30  loé sáng + vòng xung + tia + 8 hạt lấp lánh văng ra
    //   0.34  viền xanh phát sáng ôm cột + chữ "Automerge" vàng trượt xuống bám mép ô
    //   0.46  coin bậc mới bung ra 0 -> 1.25 -> 1
    //   0.60  nhãn +gem nổi lên rồi bay về ví, số gem chỉ nhảy KHI nhãn tới nơi
    //
    // Bám ảnh gốc IMG_0152: viền xanh ôm đúng lòng ô (không phải cả cột), chữ vàng nằm
    // VẮT lên mép trên ô chứ không trôi giữa màn.

    _mergeFx: function (ev, done) {
        var self = this, L = this._L, i;
        var p = psSlotPos2(L, ev.slot);

        PocketSortSoundEngine.playSorted();
        this._shake(ev.top ? 9 : 5);
        this._buzz();

        // 1) Mười viên cũ dồn về tâm. Splice ra khỏi mảng soi gương trước, vì dữ liệu
        //    đã bị ps2Merges thay bằng coin bậc mới rồi — để lại là mảng lệch dữ liệu.
        var old = this._coins[ev.slot].splice(0, this._coins[ev.slot].length);
        this._tags[ev.slot].setVisible(false);
        for (i = 0; i < old.length; i++) {
            var sp = old[i];
            sp.stopAllActions();
            sp.setLocalZOrder(PS2_Z_FX - 1);
            // CoinsCollapseDuration 0.025 = nhịp lệch giữa hai viên khi cả chồng dồn về
            // tâm. Bó chặt hơn 0,02 cũ một chút nhưng đó là số của bản gốc.
            sp.runAction(cc.sequence(
                cc.delayTime(PS2_COLLAPSE_D * i),
                cc.spawn(cc.moveTo(0.24, cc.p(p.x, p.y)).easing(cc.easeSineIn()),
                         cc.scaleTo(0.24, 0.15),
                         cc.rotateBy(0.24, 220)),
                cc.removeSelf()));
        }

        // 2) Loé sáng
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._flash(p, ev);
        }, 0.30);

        // 3) Viền xanh ôm ô. Chữ "Automerge" đã BỎ theo yêu cầu của anh: gộp là việc
        //    game tự làm, dán nhãn lên chỉ che mất chính cái mình muốn khoe — mười viên
        //    dồn về tâm rồi bung ra thành coin bậc trên. Riêng cú gộp lên bậc cao nhất
        //    vẫn giữ chữ JACKPOT vì đó là phần thưởng hiếm, không phải lời tường thuật.
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._banner(ev.slot, ev.top ? 'JACKPOT' : null);
        }, 0.34);

        // 4) Coin bậc mới bung ra
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._rebuild(ev.slot);
            var arr = self._coins[ev.slot], k;
            for (k = 0; k < arr.length; k++) {
                arr[k].setScale(0.01);
                arr[k].runAction(cc.sequence(
                    cc.delayTime(PS2_REPLACE_D * k),   // CoinsReplaceDelay 0.04
                    cc.scaleTo(0.13, 1.25),
                    cc.scaleTo(0.09, 1.0)));
            }
            if (arr.length) PocketSortSoundEngine.playReveal();
        }, 0.46);

        // 5) Thưởng gem
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._gemFly(p, ev.gems);
        }, 0.60);

        this.scheduleOnce(function () {
            if (self._leaving) return;
            if (done) done();
        }, 1.15);
    },

    /** Chớp sáng ở tâm ô: quầng + vòng xung + tia + hạt văng. */
    _flash: function (p, ev) {
        var L = this._L, i;
        var big = Math.round(L.cellW * 1.5);

        var glow = PSAssets.make('glow', big);
        glow.setPosition(p.x, p.y);
        glow.setScale(0.2);
        this._fx.addChild(glow, 0);
        glow.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.30, 1.0), cc.fadeOut(0.30)),
                                   cc.removeSelf()));

        var ring = PSAssets.make('ring', Math.round(L.cellW * 0.9));
        ring.setPosition(p.x, p.y);
        ring.setScale(0.1);
        this._fx.addChild(ring, 1);
        ring.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.38, 2.2), cc.fadeOut(0.38)),
                                   cc.removeSelf()));

        var burst = PSAssets.make('burst', big);
        burst.setPosition(p.x, p.y);
        burst.setScale(0.3);
        this._fx.addChild(burst, 2);
        burst.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.42, 1.15), cc.rotateBy(0.42, 90), cc.fadeOut(0.42)),
            cc.removeSelf()));

        // Tám hạt bay đều quanh vòng tròn. Đều tay chứ không ngẫu nhiên: ngẫu nhiên hay
        // dồn cục về một phía, nhìn như lỗi chứ không như pháo hoa.
        var n = ev.top ? 14 : 8;
        for (i = 0; i < n; i++) {
            var a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
            var d = L.cellW * (0.6 + Math.random() * 0.5);
            var s = PSAssets.make('sparkle', Math.round(L.coinD * 0.42));
            s.setPosition(p.x, p.y);
            this._fx.addChild(s, 3);
            s.runAction(cc.sequence(
                cc.spawn(cc.moveBy(0.42, Math.cos(a) * d, Math.sin(a) * d).easing(cc.easeSineOut()),
                         cc.rotateBy(0.42, 320),
                         cc.sequence(cc.scaleTo(0.14, 1.3), cc.scaleTo(0.28, 0.1))),
                cc.removeSelf()));
        }
    },

    /**
     * Viền xanh phát sáng ôm ô + chữ vàng vắt lên mép trên ô.
     *
     * Chữ rộng hơn ô nên phải kẹp lại trong màn: cột ngoài cùng bên phải mà không kẹp
     * thì mất nửa chữ. Bề rộng chữ ước lượng theo cỡ font (Lilita One ~0.56 em/ký tự)
     * chứ không đo getContentSize — ccui.Text trên JSB trả cỡ 0 ngay sau khi tạo.
     */
    _banner: function (slot, word) {
        var L = this._L, self = this;
        var p = psSlotPos2(L, slot);

        var glowDn = new cc.DrawNode();
        ps2CellRing(glowDn, L);
        glowDn.setPosition(p.x, p.y);
        // DƯỚI coin (PS2_Z_COIN = 20), không phải trên nhãn như bản trước (z 42).
        // Vẫn TRÊN rãnh gỗ và tấm gỗ nên khung đọc rõ trên nền nâu. Xem ps2CellRing.
        this._world.addChild(glowDn, PS2_Z_GROOVE + 1);
        glowDn.runAction(cc.sequence(
            cc.repeat(cc.sequence(cc.scaleTo(0.22, 1.05), cc.scaleTo(0.22, 1.0)), 3),
            cc.removeSelf()));

        // word rỗng = chỉ khoe viền xanh, không dán chữ (xem chú thích ở _mergeFx).
        if (!word) return;

        var node = new cc.Node();
        var size = Math.max(20, Math.round(L.cellW * 0.30));
        var half = Math.round(word.length * size * 0.56 / 2) + 8;
        var bx = Math.max(half + 6, Math.min(this._W - half - 6, p.x));
        node.setPosition(bx, p.y + L.cellH / 2 + 30);
        this.addChild(node, PS2_Z_BANNER);

        var coin = PSAssets.make('coin_ui', Math.round(size * 2.1));
        coin.setPosition(p.x - bx, 0);
        node.addChild(coin, 0);

        var t = ps2Text(word, size, cc.color(255, 206, 56));
        t.setPosition(0, 0);
        node.addChild(t, 1);

        node.setScale(0.4);
        node.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut()),
                     cc.moveBy(0.16, 0, -18)),
            cc.delayTime(0.62),
            cc.moveBy(0.20, 0, 26),
            cc.removeSelf()));
    },

    /**
     * Nhãn +gem nổi lên rồi bay về ví. Số gem trong HUD chỉ nhảy KHI nhãn tới nơi —
     * đúng bài học ở Galaxy Wing: cộng tiền trước lúc xu bay tới thì người chơi không
     * nối được "phần thưởng này" với "ví tăng".
     */
    _gemFly: function (p, gems) {
        if (!gems) return;
        var self = this, g = this._gemPos;

        var node = new cc.Node();
        node.setPosition(p.x, p.y);
        this.addChild(node, PS2_Z_BANNER);

        var ico = PSAssets.make('gem', 30);
        ico.setPosition(-20, 0);
        node.addChild(ico, 0);

        var t = ps2Text('+' + gems, 22, cc.color(255, 158, 236));
        t.setAnchorPoint(cc.p(0, 0.5));
        node.addChild(t, 1);

        node.runAction(cc.sequence(
            cc.moveBy(0.34, 0, 44).easing(cc.easeSineOut()),
            cc.delayTime(0.10),
            cc.spawn(cc.moveTo(0.36, cc.p(g.x, g.y)).easing(cc.easeSineIn()),
                     cc.scaleTo(0.36, 0.45)),
            cc.callFunc(function () {
                if (self._leaving) return;
                PSProfile.addGems(gems);
                self._gemTxt.setString('' + PSProfile.gems());
                self._gemTxt.stopAllActions();
                self._gemTxt.setScale(1);
                self._gemTxt.runAction(cc.sequence(cc.scaleTo(0.08, 1.3), cc.scaleTo(0.10, 1.0)));
                PocketSortSoundEngine.playCoin();
            }),
            cc.removeSelf()));
    },

    /**
     * Rung máy một nhịp ngắn.
     *
     * ĐƯỜNG ĐÚNG LÀ cc.Device.vibrate, KHÔNG PHẢI jsb.Device.vibrate.
     *
     * Bản trước hỏi `jsb.Device` trước rồi mới lùi về `navigator.vibrate`. Trên JSB thì
     * jsb.Device KHÔNG TỒN TẠI và navigator cũng không có vibrate, nên cả hai nhánh đều
     * trượt — hàm này chạy xong mà máy chưa bao giờ rung một lần nào. Bằng chứng nằm
     * trong chính bản engine của dự án: jsb_cocos2dx_auto.cpp:67440 đăng ký lớp Device
     * vào namespace "cc" (register_all_cocos2dx lấy ns = "cc"), st_funcs có "vibrate";
     * không có chỗ nào gán nó sang jsb. Quyền VIBRATE đã khai sẵn ở manifest của module
     * framework nên không phải build lại gì.
     *
     * Vẫn bọc try/catch và vẫn giữ hai đường lùi: bản web/simulator dùng navigator.
     */
    _buzz: function () {
        if (!PSProfile.setting('vibrate')) return;
        try {
            if (typeof cc !== 'undefined' && cc.Device && cc.Device.vibrate) {
                cc.Device.vibrate(0.06);
            } else if (typeof jsb !== 'undefined' && jsb.Device && jsb.Device.vibrate) {
                jsb.Device.vibrate(0.06);
            } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(60);
            }
        } catch (e) {}
    },

    /** Rung BÀN, không rung HUD: HUD rung theo thì số gem nhảy loạn, nhìn như lỗi vẽ. */
    _shake: function (amp) {
        var n = this._world;
        n.stopAllActions();
        n.setPosition(0, 0);
        n.runAction(cc.sequence(
            cc.moveBy(0.04, amp, -amp * 0.6), cc.moveBy(0.05, -amp * 1.7, amp * 1.2),
            cc.moveBy(0.05, amp * 1.2, -amp * 0.8), cc.moveBy(0.04, -amp * 0.5, amp * 0.2),
            cc.callFunc(function () { n.setPosition(0, 0); })));
    },

    // ─── Tutorial lần đầu ────────────────────────────────────────────────────
    //
    // Bám ảnh gốc IMG_0150/0151. Ảnh gốc dạy một điều đáng chú ý: KHÔNG có lớp phủ tối.
    // Bàn vẫn sáng nguyên, chỉ ô cần chạm được đóng khung vàng, còn lời thoại nằm trong
    // bong bóng trắng có avatar vịt bên trái. Dự tính ban đầu của em là làm nền tối bằng
    // bốn dải DrawNode; bỏ, vì (a) ảnh gốc không làm thế, (b) bốn dải giáp nhau trên JSB
    // hay hở một đường chỉ sáng, (c) tối nền làm coin — thứ người mới cần nhìn rõ nhất —
    // thành xám xịt, phản tác dụng.
    //
    // Ba bước TAKE → PLACE → DROP, và trong lúc học thì mọi chỗ chạm khác đều bị chặn:
    // người mới lỡ mở cửa hàng hay bấm booster giữa chừng là lạc, mà tutorial chỉ chạy
    // đúng một lần trong đời nên không có lần hai để sửa.

    /**
     * Chọn sẵn cặp ô (nguồn, đích) để dạy. Ưu tiên nước rót được nhiều viên và đổ vào ô
     * ĐÃ có coin cùng bậc, để ngay nước đầu người chơi thấy được ý đồ "gom cùng màu".
     */
    _tutPick: function () {
        var st = this._st, best = null, i, j;
        for (i = 0; i < st.slots.length; i++) {
            if (st.states[i] !== PS_SLOT_OPEN || !st.slots[i].length) continue;
            for (j = 0; j < st.slots.length; j++) {
                if (j === i || st.states[j] !== PS_SLOT_OPEN) continue;
                if (!psCanMove(st, i, j)) continue;
                var n = Math.min(psTopRun(st.slots[i]), psSlotFree(st.slots[j]));
                var score = n * 10 + (st.slots[j].length ? 5 : 0);
                if (!best || score > best.score) best = { from: i, to: j, score: score };
            }
        }
        return best;
    },

    _tutStart: function () {
        if (this._leaving || this._tut || PSProfile.tutorialDone()) return;

        // Cặp ô do ps2TutorialSeed nhồi sẵn (xem _loadRun) được ưu tiên, nhưng vẫn phải
        // qua psCanMove: nếu vì lý do gì đó ván được nạp lại từ blob cũ mà cờ tutorial
        // chưa tắt thì hai ô ấy có thể đã khác, dạy bừa là treo người chơi.
        var pick = null;
        if (this._tutSeed) {
            var s = this._tutSeed;
            if (psCanMove(this._st, s.from, s.to)) pick = { from: s.from, to: s.to };
            this._tutSeed = null;
        }
        if (!pick) pick = this._tutPick();
        // Bàn mở màn không có nước đi mẫu thì thôi, đánh dấu đã học luôn: thà bỏ tutorial
        // còn hơn treo người chơi trước một khung vàng chạm vào không ăn.
        if (!pick) { PSProfile.markTutorial(); return; }

        var L = this._L;
        this._tut = {
            step: -1, from: pick.from, to: pick.to,
            toLen: this._st.slots[pick.to].length,
            fromLen: this._st.slots[pick.from].length,
            drops: this._st.drops
        };

        var root = new cc.Node();
        this.addChild(root, PS2_Z_TUT);
        this._tut.root = root;

        this._tut.dn = new cc.DrawNode();
        root.addChild(this._tut.dn, 0);

        // ══ KHUNG VÀNG CỦA Ô PHẢI NẰM DƯỚI COIN ═══════════════════════════════════
        // `root` ngồi ở PS2_Z_TUT (130) nên mọi thứ vẽ vào T.dn đều đè lên coin — đóng
        // khung ô nguồn là gạch một vệt vàng ngang mặt mấy đồng coin trong ô, đúng thứ
        // đang bảo người ta nhìn. Nhưng root là con của Layer, mà _world cũng là con của
        // Layer, nên KHÔNG có cách nào xen root vào giữa các lớp bên trong _world: anh em
        // cùng cha thì hoặc trên hết hoặc dưới hết. Vậy phải có DrawNode thứ hai NẰM TRONG
        // _world, ở PS2_Z_OVL + 1 (11): trên nắp ô đóng/khoá, dưới PS2_Z_COIN (20).
        // T.dn giữ lại cho nút DROP và thẻ mục tiêu — hai thứ ở ngoài _world.
        this._tut.dnLow = new cc.DrawNode();
        this._world.addChild(this._tut.dnLow, PS2_Z_OVL + 1);

        // Bong bóng thoại. Bề rộng cố định theo bàn, KHÔNG theo bề rộng chữ: đo chữ rồi
        // dựng khung quanh nó là đúng cái kiểu đẻ ra lỗi "border đè vào text" mà chủ dự
        // án đã bắt được ở Brick Quest.
        var bw = Math.min(this._W - 40, L.boardW - 16);
        var bh = Math.max(74, Math.round(L.cellH * 0.46));
        var bub = new cc.Node();
        bub.setPosition(this._W / 2 + 26, 0);
        root.addChild(bub, 1);
        this._tut.bub = bub;

        // Bong bóng là ẢNH GỐC ps_bubble (119x128) — khối bo góc kem có gờ dưới sẫm,
        // 9-slice hai chiều. ps2Round trước đó cho ra một hình chữ nhật trắng phẳng.
        var bd = PSAssets.slice9('bubble', bw - 52, bh, 40);
        bd.setPosition(-bw / 2 + (bw - 52) / 2, 0);
        bub.addChild(bd, 0);

        this._tut.txt = ps2Text('', 30, cc.color(122, 58, 32), false);
        this._tut.txt.setPosition(-bw / 2 + (bw - 52) / 2, 0);
        bub.addChild(this._tut.txt, 1);
        // Bề rộng LÒNG bong bóng, để _tutType còn biết mà bóp chữ lại. Câu dài hơn chỗ
        // này thì chữ tràn ra hai bên và mép trái chui vào sau đầu con vịt — trên máy
        // 'Merge these coins to WIN' đọc ra thành 'erge these coins to WIN'. Trừ tiếp
        // 12% làm lề, chữ chạm sát vành kem cũng xấu.
        this._tut.bubW = Math.round((bw - 52) * 0.88);

        var duck = PSAssets.make('duck', Math.round(bh * 1.5));
        duck.setPosition(-bw / 2 - 6, 0);
        bub.addChild(duck, 2);

        this._tut.finger = PSAssets.makeFinger(Math.round(L.coinD * 1.1));
        // Đầu ngón nằm ở góc trên-trái của ảnh nên neo lệch lên, không neo giữa: neo giữa
        // thì cả bàn tay đè lên ô còn đầu ngón lại chỉ ra ngoài.
        this._tut.finger.setAnchorPoint(cc.p(0.24, 0.88));
        root.addChild(this._tut.finger, 2);

        this._tutShow(0);
    },

    /** Bước hiện tại: đặt khung vàng + ngón tay + lời thoại. */
    _tutShow: function (step) {
        var T = this._tut, L = this._L;
        if (!T) return;
        T.step = step;

        var box, word, low = false, row;
        if (step === 0)      { box = this._tutCell(T.from); word = 'Tap to TAKE';  low = true; }
        else if (step === 1) { box = this._tutCell(T.to);   word = 'Tap to PLACE'; low = true; }
        else if (step === 2) { box = this._B.drop;          word = 'Tap DROP'; }
        // Bước 3: chỉ lên thẻ mục tiêu. Ba bước đầu chỉ dạy THAO TÁC (nhấc, đặt, thả) mà
        // không hề nói chơi để làm gì; người mới xong tutorial vẫn ngơ ngác không biết
        // thắng bằng cách nào. Bước này chỉ đọc, không phải chạm, nên nó tự chạy tiếp sau
        // ít giây (xem cái hẹn giờ ở cuối hàm).
        else {
            // Khung phải ôm ĐÚNG dãy thẻ, không phải ôm this._B.goal: hộp ấy chạy hết bề
            // ngang màn (xem _layoutBoxes — nó là chỗ dành cho tối đa PS2_GOAL_CARDS thẻ),
            // nên màn một thẻ thì viền thành một gạch dài ôm phần lớn khoảng trống và ngón
            // tay chỉ vào không khí. Dựng lại hộp y như cách _refreshGoal xếp thẻ.
            var G = this._goalGeo;
            var gn = Math.max(1, Math.min(PS2_GOAL_CARDS,
                     (this._st.goals && this._st.goals.length) || 1));
            box = { x: this._B.goal.x + 2,
                    y: G.cy - G.cardH / 2,
                    w: gn * G.cardW + (gn - 1) * G.gap,
                    h: G.cardH };
            word = 'Reach this GOAL';
        }
        T.box = box;

        T.dn.clear();
        T.dnLow.clear();
        // Viền mỏng lại (5 → 2). Nét 5 px trên bàn thiết kế rộng 500 nở thành 9 px thật,
        // dày gần bằng nửa đường kính coin, nhìn như một cái gông chứ không phải chỉ dẫn.
        ps2Frame(low ? T.dnLow : T.dn, box.x - 3, box.y - 3, box.w + 6, box.h + 6, 14, 2,
                 cc.color(255, 216, 72, 255));

        // Bong bóng luôn nằm ở HÀNG KHÔNG chứa mục tiêu, nếu không nó che đúng thứ đang
        // bảo người ta nhìn.
        // Hàng 0 giờ là hàng DƯỚI CÙNG, mà ván mở màn chỉ mở mấy ô ở hai hàng dưới — nên
        // đẩy bong bóng lên hàng TRÊN (chỗ còn khoá, chắc chắn không có gì để nhìn) thay
        // vì chỉ "tránh sang hàng khác" như trước, kẻo nó đậu đúng lên ô đích.
        if (step === 2)      row = -1;              // nút DROP ở đáy → bong bóng lên trên
        else if (step === 3) row = PS_ROWS - 1;     // thẻ mục tiêu ở đỉnh → xuống hàng đáy
        else row = Math.floor((step === 0 ? T.from : T.to) / PS_COLS);
        var bubRow = (row >= PS_ROWS - 1) ? 0 : (PS_ROWS - 1);
        T.bub.setPositionY(psSlotPos2(L, bubRow * PS_COLS).y);
        this._tutType(word);

        var fx = box.x + box.w * 0.5, fy = box.y + box.h * 0.34;
        T.finger.stopAllActions();
        T.finger.setPosition(fx, fy);
        T.finger.setScale(1);
        T.finger.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.30, 0.88), cc.delayTime(0.06), cc.scaleTo(0.34, 1.0),
            cc.delayTime(0.30))));

        T.bub.setScale(0.6);
        T.bub.runAction(cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut()));

        // Bước 3 không có gì để chạm nên phải TỰ đóng, nếu không người chơi ngồi nhìn cái
        // khung vàng mãi. Hẹn giờ treo trên T.root chứ không trên T.bub: bong bóng còn bị
        // _tutDone gỡ đi giữa chừng, mà action chết theo node thì cái hẹn không bao giờ nổ.
        // 3,0 s là đủ đọc hết câu sáu chữ kể cả phần gõ từng ký tự ở đầu.
        if (step === 3) {
            var self = this;
            T.root.runAction(cc.sequence(cc.delayTime(3.0), cc.callFunc(function () {
                if (self._tut === T) self._tutDone();
            })));
        }
    },

    /**
     * #187 — chữ hiện ra từng ký tự cho ra dáng có người đang nói.
     *
     * KHÔNG dùng một action cho mỗi ký tự rồi cc.spawn: cách ấy đẻ ra hàng chục node
     * action sống song song. Ở đây là MỘT cc.sequence gồm các cặp delay + callFunc, con
     * trỏ chạy tuần tự, dừng lại chỉ cần stopAllActions. 0,032 s/ký tự ≈ 31 ký tự/giây —
     * nhanh hơn tốc độ đọc nên không ai phải chờ chữ.
     */
    _tutType: function (word) {
        var txt = this._tut && this._tut.txt;
        if (!txt) return;
        txt.stopAllActions();

        // Bóp chữ vừa lòng bong bóng TRƯỚC khi gõ, và đo trên câu ĐẦY ĐỦ chứ không đo
        // từng ký tự một: đo dần thì chữ tự nhỏ lại giữa lúc đang gõ, nhìn như bị lỗi.
        // Đây là cái chốt chặn chung — sau này đổi câu dài mấy cũng không tràn nữa.
        txt.setScale(1);
        txt.setString(word);
        var wpx = txt.getContentSize().width, lim = this._tut.bubW || 0;
        txt.setScale((lim > 0 && wpx > lim) ? (lim / wpx) : 1);

        txt.setString('');
        var acts = [], i;
        for (i = 1; i <= word.length; i++) {
            acts.push(cc.delayTime(0.032));
            acts.push(cc.callFunc((function (n) {
                return function () { txt.setString(word.substring(0, n)); };
            })(i)));
        }
        if (acts.length) txt.runAction(cc.sequence(acts));
    },

    /** Hình chữ nhật của một ô, theo hệ toạ độ màn (lớp tutorial nằm ngoài _world). */
    _tutCell: function (i) {
        var L = this._L, p = psSlotPos2(L, i);
        return { x: p.x - L.cellW / 2, y: p.y - L.cellH / 2, w: L.cellW, h: L.cellH };
    },

    /**
     * Chạm có được phép không. Chạm sai KHÔNG im lặng: ngón tay giật một cái để nói
     * "chỗ này cơ" — im lặng thì người chơi tưởng máy đơ rồi thoát game.
     */
    _tutAllows: function (p) {
        var T = this._tut;
        if (!T || !T.box) return true;
        var b = T.box;
        if (p.x >= b.x - 6 && p.x <= b.x + b.w + 6 &&
            p.y >= b.y - 6 && p.y <= b.y + b.h + 6) return true;

        PocketSortSoundEngine.playDeny();
        T.finger.stopAllActions();
        T.finger.setScale(1);
        T.finger.runAction(cc.sequence(
            cc.scaleTo(0.07, 1.22), cc.scaleTo(0.09, 1.0),
            cc.callFunc(function () {
                T.finger.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(0.30, 0.88), cc.delayTime(0.06), cc.scaleTo(0.34, 1.0),
                    cc.delayTime(0.30))));
            })));
        return false;
    },

    /**
     * Gọi từ _drawSel (đổi ô đang chọn) và _endTurn (xong một nước). Tự SOI TRẠNG THÁI
     * chứ không đếm bước mù: hai chỗ gọi có thể cùng bắn trong một cú chạm, đếm mù là
     * nhảy cóc mất một bước.
     */
    _tutAdvance: function () {
        var T = this._tut;
        if (!T) return;
        if (T.step === 0 && this._sel === T.from) { this._tutShow(1); return; }
        // Soi CẢ ô nguồn: nếu nước rót vừa làm ô đích đầy 10 viên thì nó gộp ngay, ô đích
        // co từ 10 xuống còn 1 viên bậc trên — chỉ nhìn `length > toLen` là bước 1 không
        // bao giờ qua và tutorial treo cứng (gặp thật trên máy, ván mở màn của người mới).
        // Ô nguồn thì luôn vơi đi sau một nước hợp lệ, kể cả có gộp hay không.
        if (T.step === 1 && (this._st.slots[T.to].length > T.toLen ||
                             this._st.slots[T.from].length < T.fromLen)) {
            this._tutShow(2); return;
        }
        // Thả xong thì chưa hết: còn một bước nữa chỉ lên thẻ mục tiêu để nói cho người
        // chơi biết rốt cuộc phải làm gì mới thắng (#189).
        if (T.step === 2 && this._st.drops > T.drops) { this._tutShow(3); }
    },

    _tutDone: function () {
        var T = this._tut;
        if (!T) return;
        this._tut = null;
        PSProfile.markTutorial();
        PocketSortSoundEngine.playWin();
        T.finger.stopAllActions();
        T.finger.runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        T.dn.clear();
        // dnLow sống trong _world nên KHÔNG chết theo T.root — phải tự gỡ, không thì cái
        // khung vàng cuối cùng nằm lại trên bàn suốt ván.
        T.dnLow.clear();
        T.dnLow.removeFromParent();
        T.txt.stopAllActions();
        T.txt.setString('Nice!');
        T.bub.runAction(cc.sequence(cc.delayTime(0.9),
                                    cc.scaleTo(0.18, 0.4), cc.removeSelf()));
        T.root.runAction(cc.sequence(cc.delayTime(1.3), cc.removeSelf()));
    },

    _tutStop: function () {
        if (!this._tut) return;
        this._tut.root.removeFromParent();
        this._tut.dnLow.removeFromParent();      // cùng lý do đã ghi ở _tutDone
        this._tut = null;
    },

    // ─── Bảng nổi (cài đặt / cửa hàng) ───────────────────────────────────────
    //
    // Một khuôn duy nhất cho mọi bảng, và mọi vùng chạm là hình chữ nhật KHAI SẴN
    // trong P.boxes chứ không phải ccui.Button. Lý do: cả màn chơi này chỉ có đúng một
    // touch listener; trộn thêm ccui.Button là hai hệ chạm chạy song song, mà trên JSB
    // thứ tự nuốt sự kiện giữa hai hệ đó không ổn định — bấm một nút ăn hai lần là bug
    // rất khó lần ra.

    _panelOpen: function (title, ph, build) {
        this._clearSel();
        this._boost = null;
        // Tắt booster thì phải TẮT LUÔN cái phập phồng báo hiệu, không thì bảng đóng lại
        // là còn một ô cứ nhấp nháy mãi trong khi chẳng còn món nào đang bật.
        if (this._bTile) this._refreshBar();
        var W = this._W, H = this._H, self = this;
        var cx = W / 2, cy = H / 2;
        var pw = Math.min(W - 56, 440);

        var node = new cc.Node();
        this.addChild(node, PS2_Z_PANEL);
        var P = { node: node, boxes: [], body: { x: cx - pw / 2, y: cy - ph / 2, w: pw, h: ph } };

        var dim = new cc.DrawNode();
        dim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 180), 0, cc.color(0, 0, 0, 180));
        node.addChild(dim, 0);

        // THÂN BẢNG LÀ ẢNH GỐC (PopupBackBr -> ps_panel), 9-slice cả hai chiều.
        //
        // Bản cũ đắp bằng ps2Round + ps2Frame: một khối kem phẳng viền nâu 5 px. Ảnh
        // gốc không phẳng — nó có vành cam dày đổ bóng, một gờ trong sẫm hơn và ruột
        // kem hơi ngả xám ở đáy. Ba tầng đó mới ra cái hộp thoại; hai đường ps2Round
        // thì ra cái khung Word.
        var bd = PSAssets.panel9(pw, ph);
        bd.setPosition(cx, cy);
        node.addChild(bd, 1);

        // TẤM TIÊU ĐỀ PHẢI ÉP CẢ HAI CHIỀU.
        //
        // ps_popup_head là ảnh 108x118 — CAO hơn rộng. PSAssets.make chỉ nhận bề ngang
        // rồi setScale ĐỀU, nên đặt ngang 0,84·pw (≈370) là ảnh cao theo thành ≈404: một
        // khối đỏ gần vuông, to hơn nửa cái bảng, trùm lên tận dòng SOUND. Nhìn ra một
        // mảng đỏ vô nghĩa chứ không ra cái ruy-băng tiêu đề.
        //
        // Bug này nằm sẵn từ trước nhưng chưa ai thấy: bảng duy nhất người chơi hay mở
        // là CÀI ĐẶT, mà cửa vào nó trước đây nằm ở góc phải cạnh giỏ hàng. Gỡ giỏ hàng
        // xong bánh răng dọn sang trái, bấm phát đầu là lòi ra.
        //
        // Ảnh là khối bo góc ĐẶC nên ép phi tỉ lệ được (khác hẳn khung có cửa sổ ở
        // Galaxiga). Ép về dải ngang 0,72·pw x 0,30 lần bề ngang đó.
        var headW = Math.round(pw * 0.72), headH = Math.round(headW * 0.30);
        var head  = PSAssets.make('popup_head', headW);
        var headS = head.getContentSize();
        if (headS.height > 0) head.setScaleY(headH / headS.height);
        head.setPosition(cx, cy + ph / 2);
        node.addChild(head, 2);
        var ht = ps2Text(title, 28, cc.color(255, 240, 196));
        ht.setPosition(cx, cy + ph / 2);
        node.addChild(ht, 3);

        var close = PSAssets.makeClose(48);
        close.setPosition(cx + pw / 2 - 6, cy + ph / 2 + 2);
        node.addChild(close, 4);
        P.boxes.push({ b: { x: cx + pw / 2 - 34, y: cy + ph / 2 - 26, w: 60, h: 60 },
                       fn: function () { self._closePanel(); } });

        this._panel = P;
        node.setScale(0.7);
        node.runAction(cc.scaleTo(0.16, 1.0).easing(cc.easeBackOut()));
        build.call(this, node, P, cx, cy, pw, ph);
        return P;
    },

    /**
     * Nút trong bảng: thân nút đặc + chữ. Vùng chạm khai riêng, không đo chữ.
     *
     * Vẽ bằng ps2Btn thay vì kéo ảnh ps_btn_*: nút ở đây là 280x60, tức hệ số 1,97
     * ngang và 0,38 dọc trên ảnh 142x156 — RESTART RUN vì thế ra một viên thuốc con
     * nhộng viền kem dày. Cùng một con bệnh với nút DROP, xem ghi chú ps2Btn.
     */
    _panelBtn: function (node, P, kind, x, y, w, h, label, fn) {
        var bg = new cc.DrawNode();
        ps2Btn(bg, x, y, w, h, kind);
        node.addChild(bg, 5);
        var t = ps2Text(label, Math.max(17, Math.round(h * 0.36)), cc.color(255, 255, 255));
        t.setPosition(x + w / 2, y + h / 2 + 2);
        node.addChild(t, 6);
        P.boxes.push({ b: { x: x, y: y, w: w, h: h }, fn: fn });
        return t;
    },

    _onPanelTap: function (p) {
        var P = this._panel, i;
        if (!P) return;
        for (i = P.boxes.length - 1; i >= 0; i--) {
            if (this._inBox(P.boxes[i].b, p)) {
                PocketSortSoundEngine.playTap();
                P.boxes[i].fn();
                return;
            }
        }
        // Chạm ra ngoài thân bảng = đóng. Chạm TRONG thân mà không trúng nút thì lờ đi,
        // không đóng: người chơi hay chạm hụt vào mép nút, đóng bảng lúc đó rất bực.
        if (!this._inBox(P.body, p)) this._closePanel();
    },

    _closePanel: function () {
        var P = this._panel;
        if (!P) return;
        this._panel = null;
        P.node.runAction(cc.sequence(cc.scaleTo(0.12, 0.7), cc.removeSelf()));
        // Bảng đóng là một chỗ an toàn nữa để nuốt cờ banner đang treo. Không đợi
        // _endTurn được: người chơi có thể mở cài đặt rồi ngồi im, không đi nước nào.
        if (this._bannerDirty) this._applyBannerH();
    },

    // ─── Cài đặt ─────────────────────────────────────────────────────────────

    _openSettings: function () {
        var self = this;
        // ══ CHỈ CÒN HAI DÒNG: SOUND VÀ VIBRATE ════════════════════════════════════
        //
        // Dòng MUSIC đã GỠ. Anh bảo "check cả sound/music/rung xem có hoạt động ko?
        // Chưa hoạt động thì sửa hoặc bỏ" — và MUSIC là cái không có gì để sửa: game
        // này KHÔNG có nhạc nền. Rà cả src/ chỉ đúng một chỗ đụng tới nhạc, chính là
        // cái setMusicVolume mà công tắc này gọi; không có một playMusic nào trong
        // toàn bộ dự án. Tức công tắc đang chỉnh âm lượng của một bản nhạc không tồn
        // tại. Thà hai dòng chạy thật còn hơn ba dòng có một dòng giả.
        //
        // Cao 368 chứ không phải 430: bớt một dòng thì bớt đúng 62+8 px, để nguyên là
        // giữa dòng cuối và hai cái nút hở ra một mảng kem trống.
        this._panelOpen('SETTINGS', 368, function (node, P, cx, cy, pw, ph) {
            var keys = ['sound', 'vibrate'];
            var icos = ['ico_sound', 'ico_vibrate'];
            var labs = ['SOUND', 'VIBRATE'];
            var rowH = 62, top = cy + ph / 2 - 96;
            var txts = [];

            var mk = function (r) {
                var y = top - r * (rowH + 8);
                // Nền dòng = PaperColorBeige (ps_row), 9-slice ngang. Trước là ps2Round
                // màu (238,214,178) — em bịa màu đó ra; ảnh gốc là (243,228,207) và có
                // mép dưới sẫm dần, tức có độ dày chứ không phẳng lì.
                var rd = PSAssets.button9('row', pw - 52, rowH, 60);
                rd.setPosition(cx, y);
                node.addChild(rd, 2);

                var ico = PSAssets.make(icos[r], 38);
                ico.setPosition(cx - pw / 2 + 62, y);
                node.addChild(ico, 3);

                var lb = ps2Text(labs[r], 22, cc.color(120, 62, 30), false);
                lb.setAnchorPoint(cc.p(0, 0.5));
                lb.setPosition(cx - pw / 2 + 92, y);
                node.addChild(lb, 3);

                // TÂM VIÊN ON/OFF LÙI VÀO 96 px, KHÔNG PHẢI 76.
                //
                // Viên rộng 100, nền dòng rộng pw-52 tức mép phải ở cx+pw/2-26. Đặt tâm
                // ở cx+pw/2-76 thì mép phải viên rơi ĐÚNG cx+pw/2-26 — trùng khít mép
                // dòng, mà mép dòng là phần vành nổi của ảnh ps_row nên nhìn ra viên
                // đang trèo lên viền. Lùi thêm 20 px là viên nằm hẳn trong lòng kem.
                var pcx = cx + pw / 2 - 96;

                var vt = ps2Text('', 22, cc.color(255, 255, 255));
                vt.setPosition(pcx, y);
                node.addChild(vt, 4);
                txts[r] = vt;

                // VIÊN ON/OFF: HAI ẢNH GỐC CHỒNG NHAU, ẨN/HIỆN — không vẽ lại.
                //
                // Bản cũ gọi pill.clear() rồi ps2Round lại mỗi lần bấm. Hai cái sai:
                // đó là hình tự chế, và clear-rồi-vẽ-lại DrawNode chính là đường đã
                // dẫn tới SIGSEGV ở Two Cars. Ảnh gốc có sẵn cả cặp: ButtonSmallGreen
                // (ps_btn_small_green) cho BẬT, ButtonSmallGrayBLocked
                // (ps_btn_small_off) — bản "khoá" nhạt của cùng bộ nút — cho TẮT.
                // Nguồn 90x90, kéo ngang bằng 9-slice, cap 42 px trên ảnh gốc.
                var pOn  = PSAssets.button9('btn_small_green', 100, 38, 42);
                var pOff = PSAssets.button9('btn_small_off',   100, 38, 42);
                pOn.setPosition(pcx, y);
                pOff.setPosition(pcx, y);
                node.addChild(pOn, 3);
                node.addChild(pOff, 3);

                var paint = function () {
                    var on = PSProfile.setting(keys[r]);
                    pOn.setVisible(on);
                    pOff.setVisible(!on);
                    vt.setString(on ? 'ON' : 'OFF');
                };
                paint();

                P.boxes.push({
                    b: { x: cx - pw / 2 + 26, y: y - rowH / 2, w: pw - 52, h: rowH },
                    fn: function () {
                        PSProfile.toggleSetting(keys[r]);
                        paint();
                        // Áp NGAY, không đợi mở lại game. SOUND tự động (_play bên sound
                        // engine đọc thẳng PSProfile); VIBRATE chỉ lưu cờ, _buzz() đọc
                        // lại mỗi lần rung — nên bật xong rung luôn một nhịp để anh nghe
                        // thấy công tắc có ăn thật.
                        if (keys[r] === 'vibrate' && PSProfile.setting('vibrate')) self._buzz();
                    }
                });
            };
            // keys.length, KHÔNG phải hằng 3. Lúc gỡ dòng MUSIC em rút mảng keys xuống
            // hai phần tử nhưng để nguyên số 3 ở đây, nên dòng thứ ba vẫn được dựng:
            // keys[2] undefined nên nhãn rỗng và icon rỗng — nhìn thì chỉ thấy một mảng
            // nền kem với nửa viên xanh thò ra sau nút RESTART RUN. Tệ hơn: nó đẩy một
            // ô chạm vào P.boxes phủ đúng lên nút RESTART RUN, nên bấm restart là trúng
            // công tắc ma này chứ không trúng nút.
            for (var r = 0; r < keys.length; r++) mk(r);

            // ══ ĐƯỜNG VỀ MENU ═══════════════════════════════════════════════════
            //
            // Trước đây màn chơi KHÔNG có cửa ra nào nhìn thấy được. Có nút back
            // cứng của máy (onKeyReleased -> _onBack -> _showExitPopup) nhưng trên
            // máy dùng cử chỉ vuốt thì người chơi không nhìn ra nó, mà cả bàn thì
            // không có một chữ "back" nào. Chủ dự án nói đúng: "chưa có cách về
            // menu".
            //
            // Đặt trong bảng CÀI ĐẶT vì bánh răng là nút duy nhất luôn hiện ở thanh
            // đáy. Không thêm nút X ngoài bàn: mặt bàn đã kín, mà một nút thoát nằm
            // cạnh nút DROP thì sớm muộn cũng có người bấm nhầm.
            //
            // Gọi thẳng _showExitPopup — popup dùng chung của app, nút YES của nó
            // chạy GameUtils.backToMainScene(), tức về đúng danh sách game chứ
            // không phải chỉ đóng bảng. Đóng bảng TRƯỚC khi mở popup: hai lớp cùng
            // nuốt chạm chồng lên nhau thì bấm YES không ăn.
            self._panelBtn(node, P, 'green', cx - 150, cy - ph / 2 + 96, 300, 58,
                'RESTART RUN',
                function () {
                    self._closePanel();
                    self._requestRestart();
                });

            self._panelBtn(node, P, 'red', cx - 150, cy - ph / 2 + 26, 300, 58,
                'BACK TO MENU',
                function () {
                    self._closePanel();
                    _showExitPopup(self);
                });
        });
    },

    /**
     * RESTART RUN trong bảng cài đặt — đi qua cửa quảng cáo chèn (#533).
     *
     * ══ VÌ SAO NÚT NÀY PHẢI CÓ QUẢNG CÁO ══════════════════════════════════════════
     *
     * Bấm nút này là VỨT cả ván đang chơi dở rồi dựng ván mới — đúng nghĩa "hết một
     * ván" như lúc thua, chỉ khác là người chơi tự chọn. Đường thua đã đi qua
     * CasualAds.gameOver từ lâu; riêng nút này thì gọi thẳng _restart(), nên với
     * người chơi có thói quen restart thay vì chơi tới lúc thua thì cả phiên chơi
     * không có lấy một quảng cáo chèn nào. Cùng loại bệnh với #439 (Stack),
     * #449 (Minesweeper), #375 (nút restart bên game giả lập).
     *
     * KHÔNG cài ngưỡng "ván quá ngắn thì tha" như Minesweeper. Ở đó nút restart nằm
     * ngay trên thanh HUD, chạm nhầm suốt; ở đây nút nằm trong bảng cài đặt, sau hai
     * cú chạm, và nó xoá sạch tiến độ — không ai bấm nhầm hai lần liên tiếp. Van giãn
     * cách bên Java (minAdIntervalSeconds) vẫn là lá chắn cuối.
     *
     * ══ VÌ SAO PHẢI scheduleOnce ══════════════════════════════════════════════════
     *
     * `next` của showThen là callback ĐÓNG QUẢNG CÁO. Nó đi từ Java qua
     * BaseAds.runOnGLThread -> Cocos2dxGLSurfaceView.queueEvent, mà hàng đợi đó có
     * thể được rút ra chạy TRƯỚC khi EGL surface dựng lại xong lúc app resume. Còn
     * _restart() thì dựng lại toàn bộ sprite của bàn — cấp texture trong khoảng đó
     * hoặc hỏng im lặng (hình không hiện) hoặc chết hẳn. Đây đúng là ba triệu chứng
     * đã gặp bên Stack (#532).
     *
     * scheduleOnce đẩy việc sang scheduler, mà scheduler chỉ chạy từ
     * Cocos2dxRenderer.onDrawFrame -> director.mainLoop() — tức là chắc chắn đang ở
     * giữa một khung vẽ thật, ngữ cảnh GL sống.
     */
    _requestRestart: function () {
        if (this._adWait || this._leaving) return;
        var self = this;
        this._adWait = true;
        this._busy   = true;   // khoá chạm suốt nhịp chờ quảng cáo bật lên

        CasualAds.showThen('pocketsort_restart', function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self.scheduleOnce(function () {
                if (self._leaving) return;
                if (self.isRunning && !self.isRunning()) return;
                self._adWait = false;
                self._restart();
            }, 0);
        });
    },

    /**
     * Dựng lại ván từ đầu. Dùng chung cho RESTART và cho lúc thua mà không hồi sinh.
     *
     * ══ VÌ SAO PHẢI VỨT this._st ═══════════════════════════════════════════════════
     *
     * Bản trước gỡ sprite rồi gọi thẳng _startRun(). Mà _startRun mở đầu bằng
     * `if (!this._st) this._loadRun();` — _st vẫn đang giữ nguyên ván cũ nên _loadRun
     * KHÔNG chạy, và _rebuildAll() dựng lại y hệt bàn vừa xoá. Bấm RESTART RUN xong màn
     * hình nhấp một cái rồi trở lại đúng thế cờ cũ: đúng cái "nút rerun ko chạy đc".
     * PSProfile.clearRun() ở bên gọi cũng vô ích vì ván mới không hề được nạp từ đó.
     *
     * Thêm _relayout: ván mới về màn 1, số hàng ô hiện ra ít hơn ván đang chơi dở, mà
     * _L thì vẫn là bố cục của số hàng cũ.
     */
    _restart: function () {
        var i;
        for (i = 0; i < this._coins.length; i++) {
            while (this._coins[i].length) this._coins[i].pop().removeFromParent();
        }
        this._over   = false;
        this._busy   = false;
        this._boost  = null;
        this._boostA = -1;
        this._sel    = -1;
        this._undo.length = 0;

        PSProfile.clearRun();
        this._st = null;
        this._loadRun();
        this._relayout(ps2VisRows(this._st), true);
        this._startRun();
    },

    // ─── Nạp gem bằng quảng cáo ──────────────────────────────────────────────
    //
    // Không có mua bằng tiền thật: app này chưa gắn IAP. Nguồn gem duy nhất ngoài gộp
    // coin là xem quảng cáo, nên bảng này chỉ có đúng một nút — thà một nút chạy được
    // còn hơn ba nút trong đó hai nút bấm vào hiện "coming soon".
    //
    // Nút giỏ hàng ở thanh đáy đã gỡ, nên bảng này không còn cửa vào cố định nữa: nó
    // bật lên ĐÚNG lúc người chơi bấm booster mà không đủ gem (xem _useBooster). Đó là
    // lúc duy nhất người ta thật sự cần gem.

    /**
     * @param need   cần bao nhiêu gem thì mới coi là xong (0 = xem một lần rồi thôi)
     * @param after  chạy sau khi ĐỦ gem và bảng đã đóng — chỗ nối lại việc đang dở
     *
     * `after` là mảnh còn thiếu của lỗi "click vào báo xem ads nhưng xem xong ko có
     * tác dụng": bản trước xem xong chỉ cộng gem rồi đóng bảng, người chơi phải tự
     * đoán ra là còn phải bấm lại món đồ lần nữa. Xem _useBooster.
     *
     * Chưa đủ gem thì KHÔNG đóng bảng: một lượt quảng cáo cho PS2_AD_GEMS gem, đóng
     * bảng sau mỗi lượt là bắt người chơi bấm lại từ đầu. Giữ bảng và ghi thẳng còn
     * thiếu bao nhiêu.
     *
     * PS2_AD_GEMS chứ không phải PS2_GEM_NEW như bản trước: PS2_GEM_NEW là hằng số của
     * hệ merge (thưởng mở bậc mới), mượn nó làm giá quảng cáo là buộc hai thứ chẳng liên
     * quan vào nhau — chỉnh cân bằng merge một cái là giá quảng cáo đổi theo mà không ai
     * ngờ tới.
     */
    _openGemAd: function (need, after) {
        var self = this;
        this._panelOpen('GET GEMS', 296, function (node, P, cx, cy, pw, ph) {
            var gem = PSAssets.make('gem', 92);
            gem.setPosition(cx, cy + 44);
            node.addChild(gem, 3);

            var t = ps2Text('+' + PS2_AD_GEMS + ' GEMS', 30, cc.color(255, 158, 236));
            t.setPosition(cx, cy - 22);
            node.addChild(t, 3);

            var say = function () {
                var miss = need ? Math.max(0, need - PSProfile.gems()) : 0;
                hint.setString(miss > 0 ? ('Need ' + miss + ' more') : 'Watch a short video');
            };
            var hint = ps2Text('Watch a short video', 19, cc.color(140, 92, 56), false);
            hint.setPosition(cx, cy - 52);
            node.addChild(hint, 3);
            say();

            var btn = self._panelBtn(node, P, 'green', cx - 140, cy - ph / 2 + 26, 280, 60,
                'WATCH AD', function () {
                    btn.setString('LOADING...');
                    ps2WatchAd(function () {
                        if (self._leaving) return;
                        PSProfile.addGems(PS2_AD_GEMS);
                        self._refreshHud();
                        self._toast('+' + PS2_AD_GEMS + ' gems');
                        PocketSortSoundEngine.playCoin();
                        btn.setString('WATCH AD');
                        say();
                        if (need && PSProfile.gems() < need) return;   // xem tiếp
                        self._closePanel();
                        if (after) after();
                    }, function () {
                        if (self._leaving) return;
                        btn.setString('NO VIDEO YET');
                    });
                });
        });
    },

    // ─── Booster ─────────────────────────────────────────────────────────────
    //
    // Ba ô dưới chân màn trong ảnh gốc ghi "Level 2 / 4 / 7", tức là mở dần theo cấp.
    // Em ghép ba ô đó vào đúng ba booster đã có sẵn trong PocketSortDefs (rewind / swap
    // / magnet) thay vì bịa hệ mới: model đã có psApplySwap, psApplyMagnet và ván đã tự
    // lưu blob nên hoàn tác chỉ là nạp lại blob cũ.
    //
    // Khoá theo cấp đã gỡ theo lệnh "3 item dưới ko khoá theo level". Rào duy nhất còn
    // lại là giá gem — một rào là đủ, hai rào chồng lên nhau chỉ làm ba món đồ trông
    // như ba cái ổ khoá vĩnh viễn.

    /**
     * ══ LỖI "XEM ADS XONG KHÔNG CÓ TÁC DỤNG" — NGUYÊN NHÂN GỐC ═══════════════════
     *
     * Bản trước, nhánh hết lượt kết thúc bằng `return` ở CẢ HAI đường:
     *
     *     if (đủ gem && buyBooster()) { toast('Bought'); refresh(); }
     *     else { toast('Need N gems'); this._openGemAd(); }
     *     return;                     // <── và hết
     *
     * Nghĩa là mua xong cũng KHÔNG bật món đồ, mà xem quảng cáo xong thì càng không:
     * `_openGemAd` chỉ cộng gem rồi đóng bảng, không ai quay lại chỗ người chơi đang
     * đứng. Đúng như chủ dự án tả — bấm vào, nó mời xem quảng cáo, xem xong bàn cờ y
     * nguyên. Người chơi phải tự đoán ra là còn phải bấm lại lần nữa, mà lần đó mới
     * là lần thật sự dùng đồ.
     *
     * Giờ cả ba đường đều CHẢY TIẾP vào _armBooster: mua bằng gem xong bật luôn, xem
     * quảng cáo đủ gem xong quay lại đúng món vừa bấm (tham số `after` của
     * _openGemAd), còn sẵn lượt thì bật thẳng.
     *
     * ══ VÀ TRỪ LƯỢT ĐÚNG LÚC ════════════════════════════════════════════════════
     *
     * Bản trước trừ lượt NGAY khi bật (`PSProfile.useBooster` ở đầu), trước cả khi
     * người chơi kịp chọn ô. Mở bảng cài đặt lúc đó là `_panelOpen` gán `_boost =
     * null` — lượt bay, chẳng làm được gì. Với người chơi thì đó cũng là "dùng không
     * được". Nên SWAP/MAGNET giờ chỉ trừ trong _boostSlot, tức đúng lúc nước đi thật
     * sự xảy ra. REWIND vẫn trừ tại chỗ vì nó chạy xong ngay trong cùng cú bấm.
     */
    _useBooster: function (i) {
        var b = PS_BOOSTERS[i], self = this;
        if (!b) return;

        if (PSProfile.boosterCount(b.id) <= 0) {
            if (PSProfile.gems() >= b.cost && PSProfile.buyBooster(b.id)) {
                // Trả gem là phải THẤY mất gem: nói thẳng số trừ, không nói suông
                // "Bought". Giá đã in sẵn trên ô nên hai con số khớp nhau.
                this._toast(b.name + '  -' + b.cost + ' gems');
                this._refreshHud();
                this._armBooster(i);
                return;
            }
            // Hết gem thì mở thẳng bảng xem quảng cáo: giỏ hàng đã gỡ nên đây là
            // đường duy nhất còn lại để có gem. Chỉ toast "hết gem" rồi thôi là
            // đẩy người chơi vào ngõ cụt.
            PocketSortSoundEngine.playDeny();
            this._toast('Need ' + b.cost + ' gems for ' + b.name);
            this._openGemAd(b.cost, function () {
                if (self._leaving) return;
                self._useBooster(i);      // đủ gem rồi thì đi lại đúng đường trên
            });
            return;
        }

        this._armBooster(i);
    },

    /** Bật một booster đã chắc chắn còn lượt. */
    _armBooster: function (i) {
        var b = PS_BOOSTERS[i];
        if (!b || PSProfile.boosterCount(b.id) <= 0) return;

        if (b.id === 'rewind') {
            if (!this._undo.length) {
                PocketSortSoundEngine.playDeny();
                this._toast('Nothing to undo');
                return;
            }
            // _undo giữ CHUỖI JSON (đóng băng sâu, tránh mọi tham chiếu chung với ván
            // đang chạy), nên phải parse lại trước khi nạp.
            var st0 = ps2Load(JSON.parse(this._undo.pop()));
            if (!st0) { this._toast('Nothing to undo'); return; }
            PSProfile.useBooster(b.id);
            this._st = st0;
            this._sel = -1;
            this._rebuildAll();
            this._drawSel();
            // REWIND chạy xong ngay trong cú bấm nên không có chỗ cho hai nhịp xoáy như
            // MAGNET. Bù bằng một cú nảy đồng loạt: cả bàn "giật mình" một cái, đủ để mắt
            // biết bàn vừa bị thay chứ không phải mình nhớ nhầm (#191).
            var ai, ak, arr2;
            for (ai = 0; ai < PS_SLOTS; ai++) {
                arr2 = this._coins[ai];
                for (ak = 0; ak < arr2.length; ak++) {
                    arr2[ak].setScale(0.55);
                    arr2[ak].runAction(cc.sequence(
                        cc.delayTime(0.012 * ak),
                        cc.scaleTo(0.20, 1).easing(cc.easeBackOut())));
                }
            }
            PocketSortSoundEngine.playRewind();
            this._toast('Rewound');
            this._endTurn();
            return;
        }

        this._clearSel();
        this._boost  = b.id;             // 'swap' | 'magnet'
        this._boostA = -1;
        this._refreshBar();
        this._toast(b.hint);
        PocketSortSoundEngine.playBooster();
    },

    /** Chạm ô trong lúc đang bật booster / xe cẩu. */
    _boostSlot: function (i) {
        var st = this._st, mode = this._boost;
        // Rào chắn: lượt bị trừ ở CUỐI nước đi nên về lý thuyết không thể hết giữa
        // chừng, nhưng nếu có đường nào lọt (nạp lại ván, bảng khác trừ mất) thì tắt
        // chế độ chứ đừng cho dùng chùa.
        if (mode !== 'tow' && PSProfile.boosterCount(mode) <= 0) {
            this._boost = null; this._boostA = -1;
            PocketSortSoundEngine.playDeny();
            return;
        }
        if (st.states[i] !== PS_SLOT_OPEN) { PocketSortSoundEngine.playDeny(); return; }

        if (mode === 'magnet') {
            if (st.slots[i].length < 2) { PocketSortSoundEngine.playDeny(); return; }
            // Trừ lượt Ở ĐÂY, không phải lúc bật — xem ghi chú _useBooster.
            PSProfile.useBooster('magnet');
            this._boost = null;
            this._refreshBar();          // tắt đèn bàn + quầng sáng ngay khi món đồ nổ
            // _busy bật suốt hai nhịp xoáy: chạm giữa chừng là _rebuild chạy trên một
            // mảng sprite đang bay, đúng kiểu sai lệch dữ liệu-hình ảnh khó lần ra nhất.
            this._busy = true;
            PocketSortSoundEngine.playBooster();
            var self = this;
            this._spinOut(i, function () {
                psApplyMagnet(self._st, i);
                self._rebuild(i);
                self._spinIn(i, function () { self._endTurn(); });
            });
            return;
        }

        if (mode === 'tow') {
            if (!st.slots[i].length) { PocketSortSoundEngine.playDeny(); return; }
            var arr = this._coins[i], k;
            for (k = 0; k < arr.length; k++) {
                arr[k].runAction(cc.sequence(
                    cc.delayTime(0.03 * k),
                    cc.spawn(cc.moveBy(0.36, this._W, 60), cc.rotateBy(0.36, 300)),
                    cc.removeSelf()));
            }
            this._coins[i] = [];
            st.slots[i].length = 0;
            this._boost = null;
            this._retag(i);
            this._endTurn();
            return;
        }

        // SWAP: chạm ô nguồn rồi ô đích, bỏ qua luật cùng bậc.
        if (this._boostA < 0) {
            if (!st.slots[i].length) { PocketSortSoundEngine.playDeny(); return; }
            this._boostA = i;
            this._sel = i;
            this._drawSel();
            return;
        }
        if (this._boostA === i) { this._boostA = -1; this._clearSel(); return; }
        PSProfile.useBooster('swap');   // trừ lượt ở đây, xem ghi chú _useBooster

        // ══ SWAP CŨNG PHẢI BAY, KHÔNG ĐƯỢC NHẢY (#191) ═══════════════════════════
        // Bản trước: psApplySwap rồi _rebuildAll ngay — coin biến mất ở ô này, hiện ra ở
        // ô kia trong cùng một khung hình. Giờ dải coin đỉnh bay theo đúng vòng cung của
        // nước đi thường (jumpTo, PS2_ARC_K), tới nơi mới dựng lại bàn.
        //
        // KHÔNG tái dụng _doMove: hàm đó gọi ps2Move, tức là vẫn xét luật khớp bậc — mà
        // cả giá trị của SWAP nằm ở chỗ nó BỎ QUA luật ấy.
        var a = this._boostA, self = this, L = this._L, k;
        this._boost  = null;
        this._boostA = -1;
        this._sel    = -1;
        this._drawSel();
        this._refreshBar();              // tắt đèn bàn + quầng sáng

        var nMove = Math.min(psTopRun(st.slots[a]), psSlotFree(st.slots[i]));
        var dstBase = st.slots[i].length;
        // Tách sprite ra khỏi mảng nguồn TRƯỚC khi đổi dữ liệu (cùng lý do đã ghi ở
        // _doMove). Chúng không thuộc mảng nào trong lúc bay, nên _rebuildAll ở cuối
        // không dọn hộ — phải tự gỡ.
        var moved = this._coins[a].splice(st.slots[a].length - nMove, nMove);
        if (!psApplySwap(st, a, i)) {
            for (k = 0; k < moved.length; k++) this._coins[a].push(moved[k]);
            this._rebuild(a);
            this._endTurn();
            return;
        }

        this._busy = true;
        PocketSortSoundEngine.playDrop(psTier(st.slots[i][dstBase] || 1));

        var last = 0;
        for (k = 0; k < nMove; k++) {
            // Đảo thứ tự: viên trên cùng ở nguồn thành viên dưới cùng của phần mới ở đích.
            var sp = moved[nMove - 1 - k];
            var dst = psCoinPos2(L, i, dstBase + k);
            var d = 0.03 * k, t = 0.26;
            if (d + t > last) last = d + t;
            sp.stopAllActions();
            sp.setScale(1);
            sp.setLocalZOrder(PS2_Z_FLY + k);
            sp.runAction(cc.sequence(
                cc.delayTime(d),
                cc.jumpTo(t, cc.p(dst.x, dst.y), Math.round(L.coinD * PS2_ARC_K), 1)));
        }
        this._retag(a);

        this.scheduleOnce(function () {
            if (self._leaving) return;
            var m;
            for (m = 0; m < moved.length; m++) {
                if (moved[m] && moved[m].getParent()) moved[m].removeFromParent();
            }
            self._rebuildAll();
            self._endTurn();
        }, last + 0.05);
    },

    // ─── Ô chưa mở ───────────────────────────────────────────────────────────

    _onClosedSlot: function (i) {
        var st = this._st, self = this;
        var kind = st.kinds[i];

        if (kind === PS2_KIND_BUY) {
            // Giá và mốc cấp lấy TỪ BẢNG MÀN (Slots.SlotsStates[i].Price /
            // OpenAtPlayerLevel), không phải một con số đóng cứng: cùng một ô số 9 mà ở
            // màn 8 là 600 gem còn ở màn 6 lại là 1200, đóng cứng là sai một trong hai.
            var off = ps2SlotOffer(st, i) || { gems: PS2_BUY_GEMS, lvl: st.lvl };
            if (!PSProfile.spendGems(off.gems)) {
                PocketSortSoundEngine.playDeny();
                this._toast('Need ' + off.gems + ' gems (or reach Level ' + off.lvl + ')');
                return;
            }
            ps2BuySlot(st, i);
            PocketSortSoundEngine.playBuy();
            this._endTurn();
            return;
        }

        if (kind === PS2_KIND_RENT) {
            // Thuê được bằng gem HOẶC bằng một video. Có đường miễn phí thì người chơi
            // hết gem vẫn gỡ được thế bí, không phải bỏ ván.
            if (PSProfile.gems() >= PS2_RENT_GEMS) {
                PSProfile.spendGems(PS2_RENT_GEMS);
                ps2RentSlot(st, i, Date.now());
                PocketSortSoundEngine.playBuy();
                this._endTurn();
                return;
            }
            this._toast('Watching video...');
            ps2WatchAd(function () {
                if (self._leaving) return;
                ps2RentSlot(self._st, i, Date.now());
                PocketSortSoundEngine.playBuy();
                self._endTurn();
            }, function () {
                if (self._leaving) return;
                self._toast('Need ' + PS2_RENT_GEMS + ' gems');
            });
            return;
        }

        // Ô khoá cứng: bảng màn không hứa hẹn gì cho nó, nên cũng không hứa gì với người
        // chơi. Chỉ nói chung chung "chơi tiếp thì mở" thay vì bịa ra một mốc cấp.
        PocketSortSoundEngine.playDeny();
        this._toast('Clear more goals to unlock');
        this._nudge(i);
    },

    // ─── Thua ván ────────────────────────────────────────────────────────────
    //
    // Không còn sảnh (task #235) nên "kết thúc" không có chỗ nào để về: bấm bỏ qua là
    // dựng luôn ván mới ngay tại chỗ. Hồi sinh thì hốt ô đầy nhất — đó là ô chặn đường
    // nhiều nhất, trả lại đúng chỗ trống mà người chơi đang thiếu.

    _gameOver: function () {
        if (this._over || this._leaving) return;
        this._over = true;
        this._busy = true;
        this._clearSel();

        PocketSortSoundEngine.playLose();
        PSProfile.noteRun(this._st.lvl, this._st.maxTier);
        PSProfile.clearRun();

        var self = this;
        CasualAds.gameOver(this,
            function () { self._revive(); },
            function () { self._restart(); });
    },

    _revive: function () {
        var i = ps2FullestSlot(this._st);
        this._over = false;
        this._busy = false;
        if (i < 0) { this._endTurn(); return; }

        var arr = this._coins[i], k;
        for (k = 0; k < arr.length; k++) {
            arr[k].runAction(cc.sequence(
                cc.delayTime(0.03 * k),
                cc.spawn(cc.scaleTo(0.22, 0.1), cc.fadeOut(0.22)),
                cc.removeSelf()));
        }
        this._coins[i] = [];
        this._st.slots[i].length = 0;
        this._retag(i);
        PocketSortSoundEngine.playRevive();
        this._endTurn();
    }
});
