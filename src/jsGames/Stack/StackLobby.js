/**
 * StackLobby.js — SẢNH của Stack Tower.
 *
 * Cùng lối với BlockBlastLobby/TwoCarsLobby/BrickQuestLobby: một cửa vào trước
 * khi chơi, cộng ví coin, điểm danh ngày, nhiệm vụ ngày và mở khoá skin. Ba
 * popup (StackMissions, StackDaily, StackShop) nằm luôn cuối file này.
 *
 * ── SẢNH LÀ MỘT NỬA CỦA BÀN CHƠI, KHÔNG PHẢI MỘT TRANG KHÁC ──────────
 *
 * Đây là điều chi phối cả file. Home không có nút PLAY, không có danh sách,
 * không có thẻ chỉ số: nó là ĐÚNG khung hình đầu tiên của ván sắp chơi — cùng
 * dải nền, cùng khối nền, cùng toạ độ — phủ thêm tên game và một dòng mời chạm.
 * Chạm vào bất cứ đâu là chữ tan đi và ván bắt đầu; không có màn hình nào bị
 * thay. Muốn giữ được điều đó thì ba chỗ phải khớp tuyệt đối với StackGameLayer:
 * hàng bảng màu (stkStartRow), tung độ mặt trên tầng 0 (stkTopY) và cách vẽ
 * khối (_baseCube). Cả ba nay đọc chung một nguồn ở StackDefs.js nên không còn
 * cách nào lệch nhau — trước đây tung độ ấy là round(H * 0.44) gõ tay ở hai
 * file, và đó là loại lệch chỉ lộ ra khi đã cầm máy thật.
 *
 * Dòng "TAP TO START" cũng vậy: nó ở stkTapY(H), đúng chỗ mà màn thua đặt dòng
 * "TAP TO RESTART", để lời mời chạm luôn xuất hiện ở một điểm duy nhất.
 *
 * Mọi thứ còn lại lùi xuống thanh tab đáy màn: SKINS, HOME, MISSIONS, và DAILY
 * chỉ hiện khi còn thưởng chưa nhận.
 *
 * Logo là ẢNH GỐC (Stack_Title2 trong bundle) chứ không phải chữ ccui.Text —
 * đây là thứ hiếm hoi trong game này mà bản gốc có sẵn file ảnh.
 *
 * ── Tông màu: THẺ TRẮNG trên nền xanh ngọc, không phải thẻ navy ───────
 *
 * Bản đầu tô thẻ xanh navy (20, 24, 40) đè lên nền xanh ngọc của bảng màu gốc.
 * Hai tông chỏi nhau, chữ xám nhạt trên thẻ tối thì chìm, và cả sảnh trông
 * không dính dáng gì tới cái game phía sau nút PLAY. Ảnh chụp tab MISSIONS của
 * bản gốc làm ngược hẳn: nền là ĐÚNG dải xanh ngọc ấy, mọi thẻ đều TRẮNG mờ,
 * chữ xanh đậm, thanh tiến độ xanh lá, và dưới cùng là một thanh điều hướng
 * trắng. Bản này chép lại bố cục đó.
 *
 * Hai màu chốt lấy thẳng từ dữ liệu gốc chứ không chọn bằng mắt: 3B8686 và
 * A8DBA8 là bgStartColor/bgEndColor của dòng 0 ColorSet_Default (xem
 * STK_PALETTES trong StackDefs.js).
 */

// Mảng số chứ không cc.color: file này nạp cùng lúc với StackDefs, mà bảng màu
// thì đọc được cả ở chỗ chưa có cocos. _stkC dựng màu ngay lúc dùng.
var STK_UI = {
    card:    [255, 255, 255, 232],   // thẻ thường
    cardOk:  [206, 240, 214, 244],   // thẻ nhiệm vụ đã đủ điều kiện nhận
    // Thẻ đã nhận rồi, lùi về sau. Phải ĐỤC (alpha cao) chứ không phải trắng
    // mờ: skin tối đổi nền sảnh sang xanh than, trắng-alpha-150 trên nền đó ra
    // xám đục và chữ mực chìm hẳn vào. Màu xám ngả xanh đặc này đọc y như nhau
    // trên cả hai tông nền.
    cardDim: [222, 231, 228, 240],
    ink:     [22, 66, 70],           // chữ chính trên thẻ
    ink2:    [110, 148, 150],        // chữ phụ
    green:   [56, 168, 112],         // nút chính, thanh đã xong
    blue:    [72, 152, 206],         // thanh tiến độ đang chạy
    track:   [216, 230, 228],        // rãnh thanh tiến độ
    // Số tiền. Đổi tên gold -> gem và đổi luôn màu vì tiền của Stack là VIÊN
    // KIM CƯƠNG chứ không phải đồng xu (bộ icon gốc tên `cs_gem*`) — để lại
    // sắc vàng cạnh viên kim cương trắng-lam là hai thứ đá nhau. Xanh lam đậm
    // này lấy từ chính vùng đậm nhất của cs_gem_fill.png bản gốc.
    gem:     [30, 158, 190],
    // Nút nhấn mạnh (xem quảng cáo nhân đôi). Giữ nguyên sắc hổ phách của
    // STK_UI.gold cũ chứ KHÔNG đổi sang `gem`: nó đứng ngay cạnh nút CLAIM màu
    // lục, cần một sắc nóng để tách ra; mà `gem` lam lại quá gần `blue` đang
    // dùng cho nút CLOSE ở cùng hộp thoại. Đây là nút, không phải con số tiền,
    // nên nó không có lý do gì phải đổi màu theo đồng tiền.
    hot:     [214, 152, 40],
    // Thẻ VÍ ở góc phải trên: ĐẬM và trong, không dùng thẻ trắng như các thẻ
    // khác. Viên kim cương gốc là nét TRẮNG phát sáng, đặt trên nền trắng thì
    // biến mất; nền tối vừa làm nó nổi lên vừa cho thấy dải nền phía sau.
    wallet:  [14, 46, 54, 170],
    teal:    [59, 134, 134]          // nền dự phòng khi ảnh gradient hỏng
};
function _stkC(a) { return cc.color(a[0], a[1], a[2], a.length > 3 ? a[3] : 255); }

/**
 * Đỉnh của một chữ nhật bo góc. 5 điểm mỗi góc là đủ mượt ở cỡ thẻ trong sảnh.
 *
 * Vì sao tự sinh đa giác chứ không kéo giãn stk_panel.png: ảnh đó là khối bo
 * góc ĐẶC cỡ gần vuông, ép thành thẻ 468x52 thì bán kính góc giãn theo hai
 * chiều khác nhau, bốn góc thành bốn hình bầu dục — đúng bài học vụ khung
 * Galaxiga. Đa giác này lồi nên drawPoly tô được; nhớ JSB KHÔNG có
 * drawSolidPoly, màu tô phải truyền vào tham số thứ hai.
 */
function _stkRoundPts(x, y, w, h, r) {
    if (r > h / 2) r = h / 2;
    if (r > w / 2) r = w / 2;
    var pts = [], seg = 5, i, j;
    var cs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0],
              [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
    for (i = 0; i < 4; i++) {
        for (j = 0; j <= seg; j++) {
            var a = cs[i][2] + (Math.PI / 2) * (j / seg);
            pts.push(cc.p(cs[i][0] + Math.cos(a) * r, cs[i][1] + Math.sin(a) * r));
        }
    }
    return pts;
}

/**
 * Thẻ bo góc + bóng đổ.
 *
 * Vệt đen mờ lệch xuống 3 px là bóng: nền xanh ngọc và thẻ trắng gần nhau về
 * độ sáng, thiếu bóng thì thẻ dính bẹp vào nền.
 */
function _stkCard(dn, x, y, w, h, colArr, radius) {
    var r = radius === undefined ? 14 : radius;
    dn.drawPoly(_stkRoundPts(x + 1, y - 3, w, h, r),
                cc.color(0, 0, 0, 34), 0, cc.color(0, 0, 0, 0));
    dn.drawPoly(_stkRoundPts(x, y, w, h, r), _stkC(colArr), 0, cc.color(0, 0, 0, 0));
}

/**
 * Nút đặc có gờ dưới đậm hơn thân.
 *
 * Cái gờ ấy là thứ DUY NHẤT cho biết chỗ đó bấm được khi cả trang toàn thẻ
 * trắng phẳng — mọi nút trong ảnh bản gốc đều có. Vùng chạm tính cả gờ.
 */
function _stkBtnShape(dn, x, y, w, h, color) {
    var r = Math.min(14, h / 2, w / 2);
    dn.drawPoly(_stkRoundPts(x, y - 4, w, h, r),
                cc.color(Math.round(color.r * 0.66), Math.round(color.g * 0.66),
                         Math.round(color.b * 0.66), 255),
                0, cc.color(0, 0, 0, 0));
    dn.drawPoly(_stkRoundPts(x, y, w, h, r), color, 0, cc.color(0, 0, 0, 0));
}

// ── THẺ VÍ VÀ ĐÀN XU BAY ─────────────────────────────────────────────
//
// Hai thứ này dựng thành hàm dùng chung ở tầng file chứ không nằm trong sảnh,
// vì popup NHIỆM VỤ cũng cần đúng cái ví ấy (#310): popup phủ kín màn bằng lớp
// mờ đen, nên cái ví thật của sảnh nằm khuất phía sau: bấm CLAIM mà cho xu bay
// về một con số bị che thì người chơi không thấy gì hết. Popup dựng lấy MỘT
// THẺ VÍ RIÊNG ở đúng toạ độ thẻ ví của sảnh, nổi trên lớp mờ. Đóng popup ra là
// thẻ ví của sảnh hiện lại ngay chỗ đó với cùng con số — mắt không nhận ra vừa
// đổi hai node khác nhau.

// Kích thước và chỗ đứng của thẻ ví. Cả sảnh lẫn popup đọc chung, lệch một
// pixel là lúc đóng popup con số nhảy chỗ.
var STK_WAL = { w: 152, h: 36, mx: 162, my: 46, icx: 22, lblx: 42 };

/**
 * Mép trên DÙNG ĐƯỢC của màn: chiều cao màn trừ dải banner đang che.
 *
 * Sảnh Stack trước đây không hề biết tới banner, và đó là lỗi anh báo ("ở lobby
 * khi có banner đè lên các btn trên top"). Nguyên nhân không phải sảnh tự bật
 * quảng cáo lên: CasualAds.detachBanner chỉ gỡ cái listener chiều cao chứ KHÔNG
 * ẩn banner, nên bấm BACK từ ván về sảnh là banner của ván còn nguyên trên màn.
 * Sảnh vẽ nút BACK ở H-46 và thẻ ví ở H-46 — tức đúng trong dải bị che, bấm
 * không được.
 *
 * Hỏi thẳng CasualAds thay vì bắt mỗi lớp tự giữ một biến _bannerH: ba popup
 * (nhiệm vụ, điểm danh, cửa hàng) cũng đặt thẻ ví và nút đóng ở mép trên, mà
 * chúng là node rời chỉ sống vài giây — cho chúng đăng ký listener banner rồi
 * gỡ đúng lúc là ba chỗ nữa để quên.
 */
function _stkTop(H) {
    var b = 0;
    try { b = CasualAds.bannerHeight() || 0; } catch (ex) { b = 0; }
    return H - b;
}

/**
 * Thẻ ví: [viên kim cương][số], có LOÉ SÁNG, GIẬT MÌNH và số CHẠY DẦN.
 *
 * Trả về một cc.Node đã gắn sẵn mấy hàm stk*: node này còn phải sống qua nhiều
 * lần dựng lại giao diện nên nó không thể là mấy nét vẽ trong _dn như bản cũ —
 * DrawNode bị clear mỗi lần _buildUI, mà thứ đang chạy action thì không được
 * biến mất giữa chừng.
 *
 * Con số ví KHÔNG phải lúc nào cũng bằng STKProfile.coins(): trong lúc đàn xu
 * còn đang bay, ví phải giữ số CŨ. Nên số hiển thị là trạng thái riêng của thẻ
 * (stkSet đặt thẳng, stkRollTo mới cho nó chạy tới số mới).
 */
function _stkWalletChip(W, H, value) {
    var chip = new cc.Node();
    var homeX = W - STK_WAL.mx, homeY = H - STK_WAL.my;
    chip.setPosition(homeX, homeY);

    var dn = new cc.DrawNode();
    _stkCard(dn, 0, 0, STK_WAL.w, STK_WAL.h, STK_UI.wallet);
    chip.addChild(dn, 0);

    // Tấm loé: khối bo góc ĐẶC gốc (stk_panel) tô trắng, thường ngày trong
    // suốt. Dùng cc.Sprite chứ không thêm nét vào DrawNode vì setOpacity trên
    // DrawNode không tin được trên JSB — mà cả hiệu ứng này chỉ là opacity.
    var flash = null;
    try {
        flash = STKAssets.makePanel(STK_WAL.w, STK_WAL.h);
        flash.setPosition(STK_WAL.w / 2, STK_WAL.h / 2);
        flash.setColor(cc.color(255, 255, 255));
        flash.setOpacity(0);
        chip.addChild(flash, 1);
    } catch (ex) { flash = null; }

    try {
        var ic = STKAssets.makeIcon('diamond', 22);
        ic.setPosition(STK_WAL.icx, STK_WAL.h / 2);
        chip.addChild(ic, 2);
    } catch (ex2) {}

    var lbl = new ccui.Text('' + value, STK_FONT, 19);
    lbl.setAnchorPoint(cc.p(0, 0.5));
    lbl.setPosition(STK_WAL.lblx, STK_WAL.h / 2);
    lbl.setColor(cc.color(255, 255, 255));
    chip.addChild(lbl, 3);

    var shown = value, rollFrom = 0, rollTo = null, rollT = 0, rollDur = 0.5;

    /** Đích cho đàn xu bay tới: đúng viên kim cương trên thẻ. */
    chip.stkTarget = function () {
        return cc.p(homeX + STK_WAL.icx, homeY + STK_WAL.h / 2);
    };

    /**
     * DỜI CHỖ ĐỨNG của thẻ — dùng cho BÀN CHƠI, nơi banner quảng cáo về muộn
     * 1-3 giây rồi đẩy cả cụm HUD tụt xuống (#531).
     *
     * Phải đi đường này chứ KHÔNG setPosition từ ngoài. Ba thứ trong thẻ đọc
     * homeX/homeY từ closure: stkTarget (đích cho xu bay), stkShake (rung xong
     * phải về ĐÚNG chỗ, bằng cc.moveTo toạ độ tuyệt đối), và cả chính cú
     * setPosition mở màn của stkShake. setPosition trần là thẻ hiện một nơi,
     * xu bay về một nẻo, rung xong lại nhảy ngược lên chỗ cũ.
     *
     * stopAllActions trước khi dời: banner có thể về đúng lúc thẻ đang rung.
     *
     * Sảnh KHÔNG gọi hàm này — sảnh tự tính chỗ theo _stkTop(H) ngay lúc dựng.
     */
    chip.stkHome = function (x, y) {
        homeX = x; homeY = y;
        chip.stopAllActions();
        chip.setPosition(homeX, homeY);
    };

    chip.stkValue = function () { return shown; };

    chip.stkSet = function (v) {
        shown = v; rollTo = null;
        lbl.setString('' + v);
    };

    chip.stkRollTo = function (target) {
        rollFrom = shown;
        rollTo = target;
        rollT = 0;
        // Chạy nhanh hay chậm theo số tiền, nhưng kẹp lại: 40 coin mà chạy 3
        // giây thì sốt ruột, 1000 coin mà chạy 0,2 giây thì không kịp đọc.
        rollDur = Math.max(0.4, Math.min(0.9, Math.abs(target - shown) / 240));
    };

    chip.stkTick = function (dt) {
        if (rollTo === null) return;
        rollT += dt;
        var k = Math.min(1, rollT / rollDur);
        var e = 1 - (1 - k) * (1 - k);
        shown = Math.round(rollFrom + (rollTo - rollFrom) * e);
        lbl.setString('' + shown);
        if (k >= 1) rollTo = null;
    };

    /**
     * Xu chạm ví: loé một cái, giật mình một cái, nhãn nảy một cái.
     *
     * Cú GIẬT đi theo 5 chặng lệch dần về 0 (6, -9, 7, -5, 1 px) chứ không phải
     * một cú nảy đối xứng: nảy đều thì ra cái nhún nhịp nhàng, còn tắt dần mới
     * ra "bị đập vào". Mỗi chặng dời TUYỆT ĐỐI về quanh chỗ đứng gốc chứ không
     * moveBy — nhiều đồng xu chạm liên tiếp thì cú giật sau cắt ngang cú trước,
     * moveBy sẽ để thẻ trôi khỏi góc màn và không bao giờ về.
     */
    chip.stkShake = function () {
        chip.stopAllActions();
        chip.setPosition(homeX, homeY);
        var st = [[0, 6], [-5, -9], [6, 7], [-4, -5], [3, 1]], acts = [];
        for (var i = 0; i < st.length; i++) {
            acts.push(cc.moveTo(0.035, cc.p(homeX + st[i][0], homeY + st[i][1])));
        }
        acts.push(cc.moveTo(0.05, cc.p(homeX, homeY)));
        chip.runAction(cc.sequence(acts));
    };

    chip.stkFlash = function () {
        if (!flash) return;
        flash.stopAllActions();
        flash.setOpacity(0);
        flash.runAction(cc.sequence(cc.fadeTo(0.05, 190), cc.fadeOut(0.3)));
    };

    chip.stkLand = function () {
        chip.stkFlash();
        chip.stkShake();
        lbl.stopAllActions();
        lbl.setScale(1);
        lbl.runAction(cc.sequence(
            cc.scaleTo(0.07, 1.28),
            cc.scaleTo(0.12, 1.0).easing(cc.easeBackOut())));
    };

    return chip;
}

/**
 * ĐÀN XU BAY VỀ VÍ, có ĐUÔI MỜ theo sau.
 *
 * Chép đúng cách đã duyệt ở Galaxy Wing (GalaxyWingLobby._flyCoins): bung ra
 * một vòng nhỏ, ĐỨNG LẠI nửa nhịp, rồi hút về ví theo đường cong. Khoảng đứng
 * lại giữa chừng mới là thứ làm mắt kịp bám vào đàn xu — bay thẳng một mạch thì
 * nhanh quá, chỉ thấy loé một cái.
 *
 * Đuôi: mỗi đồng kéo theo hai bản sao mờ hơn, CHẠY ĐÚNG đường cong ấy nhưng
 * chậm 0,055 s và 0,11 s. Hai bản sao chỉ hiện ở chặng bay về (setVisible sau
 * khi chờ xong) — cho chúng hiện từ đầu thì lúc cả đàn đang đứng yên chờ, ba
 * bản chồng khít lên nhau thành một đồng xu dày cộm chứ không ra vệt đuôi.
 *
 * `onLand` gọi mỗi lần một đồng CHÍNH chạm ví (bản sao mờ không gọi). Trả về số
 * đồng dựng được — 0 nghĩa là thiếu ảnh, nơi gọi phải tự cập nhật ví.
 */
function _stkFlyCoins(fly, fromX, fromY, count, tx, ty, onLand) {
    var flew = 0;
    var POP = 0.16, HOLD = 0.16, DUR = 0.5;
    var GHOSTS = [{ op: 118, lag: 0.055 }, { op: 54, lag: 0.11 }];

    for (var i = 0; i < count; i++) {
        (function (i) {
            var sp;
            try { sp = STKAssets.makeIcon('diamond', 22); } catch (ex) { return; }
            if (!sp) return;
            flew++;
            sp.setPosition(fromX, fromY);
            fly.addChild(sp, 2);

            // makeIcon co ảnh về 22 px BẰNG setScale, nên tỉ lệ đó nằm ngay trên
            // thuộc tính scale. cc.scaleTo nhận giá trị TUYỆT ĐỐI — truyền 1.25
            // là xoá luôn phép co, xu phình ra bằng ảnh gốc và che kín cả logo.
            var s0 = sp.getScale() || 1;

            var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
            var rad = 26 + Math.random() * 16;
            var mx = fromX + Math.cos(ang) * rad;
            var my = fromY + Math.sin(ang) * rad;
            var c1 = cc.p(mx + (tx - mx) * 0.25, my + 90 + Math.random() * 40);
            var c2 = cc.p(mx + (tx - mx) * 0.75, ty + 40);
            var lead = i * 0.045;

            sp.runAction(cc.sequence(
                cc.delayTime(lead),
                cc.spawn(cc.moveTo(POP, cc.p(mx, my)), cc.scaleTo(POP, s0 * 1.25)),
                cc.delayTime(HOLD),
                cc.spawn(cc.bezierTo(DUR, [c1, c2, cc.p(tx, ty)]),
                         cc.scaleTo(DUR, s0 * 0.75)),
                cc.callFunc(function () {
                    if (sp.getParent()) sp.removeFromParent();
                    if (onLand) onLand();
                })
            ));

            for (var g = 0; g < GHOSTS.length; g++) {
                (function (gh) {
                    var gs;
                    try { gs = STKAssets.makeIcon('diamond', 22); } catch (ex) { return; }
                    if (!gs) return;
                    gs.setPosition(mx, my);
                    gs.setScale(s0 * 1.25);
                    gs.setOpacity(gh.op);
                    gs.setVisible(false);
                    fly.addChild(gs, 1);
                    gs.runAction(cc.sequence(
                        cc.delayTime(lead + POP + HOLD + gh.lag),
                        cc.callFunc(function () { gs.setVisible(true); }),
                        cc.spawn(cc.bezierTo(DUR, [c1, c2, cc.p(tx, ty)]),
                                 cc.scaleTo(DUR, s0 * 0.55),
                                 cc.fadeOut(DUR)),
                        cc.removeSelf()));
                })(GHOSTS[g]);
            }
        })(i);
    }
    return flew;
}

var StackLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = STK_FONT;   // popup thoát dùng chung (Popups.js) đọc font này
        this._hit = [];
        // 'home' | 'shop' | 'missions'. SKINS và MISSIONS là TRANG, không phải
        // popup — xem chú thích ở _buildUI.
        this._page = 'home';

        // Dải nền dọc THẬT (cc.LayerGradient), đúng cùng loại node mà bàn chơi
        // dùng — hai bên phải ra cùng một dải pixel thì cú chạm vào chơi mới
        // không thấy nền đổi. Bản trước xếp 48 ô drawSolidRect nên nền sảnh có
        // bậc còn nền bàn chơi thì mượt.
        this._bg = STKAssets.makeGradient(this._W, this._H,
                                          cc.color(59, 134, 134), cc.color(168, 219, 168));
        this.addChild(this._bg, -20);

        // Màn sao, cùng một hàm với bàn chơi (z -15: trên dải nền -20, dưới
        // khối nền ở lớp _dn). Sảnh có thì bàn chơi cũng phải có và ngược lại —
        // chạm vào chơi mà bầu trời bỗng mọc sao ra là lộ ngay cú chuyển màn.
        // Số đốm để makeStarField tự quyết (#307) — bỏ con 46 gõ tay ở đây, hai
        // chỗ gõ hai lần là sảnh với bàn chơi thưa dày khác nhau.
        this._stars = STKAssets.makeStarField(this._W, this._H);
        this.addChild(this._stars, -15);

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);
        this._fly = new cc.Node();          // coin đang bay: KHÔNG dọn khi dựng
        this.addChild(this._fly, 6);        // lại giao diện, nếu không nửa chừng
                                            // dựng lại là coin biến mất giữa trời

        StackSoundEngine.init();
        STKProfile.ensureMissions();

        // Sảnh dùng logo gốc + icon gốc + ảnh xem trước skin, nên phải đợi ảnh
        // xong mới vẽ được — giống GalaxyWingLobby.
        var self = this;
        STKAssets.preload(function () {
            self._ready = true;
            self._paintBg();
            self._buildUI();
            if (STKProfile.dailyStatus().canClaim) self._openDaily();
        });

        this.scheduleUpdate();
        this._initTouch();
        this._initKeyBack();
        return true;
    },

    /**
     * Đọc TRƯỚC bảng màu của ván sắp tới.
     *
     * `stkStartRow` trả về hàng mà StackGameLayer sẽ dùng cho khối nền của ván
     * kế tiếp; sảnh vẽ nền và khối bằng chính hàng ấy nên lúc chạm để vào chơi
     * không có một pixel nào đổi màu. Không có hàm này thì sảnh vẽ hàng 0 còn
     * ván chơi bốc hàng khác, và cú chạm thành một cái chớp đổi tông.
     */
    _palette: function () {
        var id = STKProfile.selected();
        return stkColorOf(stkColorInit(id, stkStartRow(id)));
    },

    /** Nền = dải dọc của ván sắp tới. Đổi skin thì gọi lại. */
    _paintBg: function () {
        try {
            var c = this._palette();
            this._bg.setStartColor(cc.color(c.bgTop[0], c.bgTop[1], c.bgTop[2]));
            this._bg.setEndColor(cc.color(c.bgBot[0], c.bgBot[1], c.bgBot[2]));
        } catch (ex) { cc.log('StackLobby: nen loi ' + ex); }
    },

    /**
     * ── MÀN HOME TỐI GIẢN ────────────────────────────────────────────
     *
     * Bản trước nhồi vào sảnh: thẻ ba chỉ số, nút PLAY, ba dòng nhiệm vụ, dòng
     * skin đang dùng, thanh điều hướng — bảy khối nội dung xếp dọc, và cả bảy
     * đều biến mất ngay khi bấm PLAY. Người chơi đi qua một trang dày đặc để
     * tới một trang trống trơn; đó chính là "cảm giác chuyển giữa lobby và in
     * game" mà anh muốn bỏ.
     *
     * Bố cục mới chép ảnh sảnh bản gốc: tên game, một dòng mời chạm, và MỘT
     * KHỐI đứng sẵn giữa màn. Cái khối ấy không phải hình trang trí — nó được
     * vẽ ở ĐÚNG toạ độ, ĐÚNG kích thước và ĐÚNG màu của khối nền mà
     * StackGameLayer sắp dựng (xem _baseCube), nên chạm vào là chữ tan đi còn
     * khối thì đứng nguyên tại chỗ. Không có màn hình nào bị thay, chỉ có chữ
     * biến mất.
     *
     * Nhiệm vụ và cửa hàng không mất đi, chúng lùi vào hai tab dưới đáy. Điểm
     * danh cũng là một tab, nhưng NHẬN RỒI THÌ TAB ẤY BIẾN — không để lại một
     * cái nút bấm vào chỉ để đọc "come back tomorrow".
     *
     * ── SKINS/MISSIONS LÀ TRANG, KHÔNG PHẢI POPUP ───────────────────────
     *
     * Thanh đáy là một thanh TAB: bấm vào một tab thì phải ĐỔI TRANG, chứ không
     * phải mở một hộp thoại nổi lên trên trang cũ. Bản trước làm popup nên tab
     * SKINS sáng lên rồi lại tắt ngay khi popup đóng, và cả thanh tab hoá ra chỉ
     * là ba cái nút mở hộp thoại đội lốt tab. Nay _page quyết định vẽ gì trong
     * vùng giữa, thanh tab tô sáng đúng trang đang mở, giống hệt sảnh 7x7 và
     * Block Blast.
     *
     * Hai lớp StackShop/StackMissions ở cuối file GIỮ NGUYÊN, không xoá: chúng
     * không còn được sảnh gọi nữa nhưng vẫn là bản popup chạy được, và xoá đi thì
     * lần sau muốn bật lại phải viết lại từ đầu. StackDaily thì vẫn là popup thật
     * — nó tự bật khi mở sảnh, không phải một trang người chơi lui tới.
     */
    _buildUI: function () {
        var W = this._W, H = this._H;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];

        var navH = Math.round(Math.max(54, Math.min(68, H * 0.075)));

        // ── khối nền: vẽ TRƯỚC mọi thứ khác, nó là lớp sâu nhất ─────
        this._baseCube();

        // ── thanh trên ──────────────────────────────────────────────
        // Cả hai thứ ở mép trên (BACK và ví) đo từ _stkTop chứ không từ H — xem
        // chú thích ở _stkTop. Chỉ hai thứ này thôi: logo và dòng mời chạm nằm ở
        // 0,795H và 0,655H, thừa xa dải banner.
        var top = _stkTop(H);
        this._card(10, top - 46, 86, 36, STK_UI.card);
        this._label('< BACK', 53, top - 28, 15, _stkC(STK_UI.ink));
        this._hit.push({ x: 10, y: top - 46, w: 86, h: 36, act: 'back' });

        /*
         * VÍ — thẻ bo tròn TỐI ở góc phải trên, đúng bố cục bản gốc.
         *
         * Icon 22 px chứ không 20: viên kim cương gốc (cs_gem_text) cao hơn
         * rộng (72 x 90), nên ở bề ngang 20 nó chỉ cao 25 — thấp hơn cả chữ số
         * cỡ 19 bên cạnh. 22 cho ra cao 27,5, ngang tầm với chữ.
         *
         * Icon để TRẮNG NGUYÊN, không tô lại: ảnh gốc là nét trắng phát sáng,
         * cả cái đẹp của nó nằm ở chỗ ấy, mà nền thẻ đã tối sẵn nên trắng nổi
         * rõ. Chỉ chữ số mới lấy màu xanh lam của viên kim cương.
         *
         * Từ #310 thẻ này là MỘT NODE RIÊNG (_stkWalletChip) dựng đúng một lần,
         * không phải mấy nét trong _dn nữa: nó phải loé sáng, giật mình và chạy
         * số, mà _dn thì bị clear mỗi lần dựng lại giao diện — thứ đang chạy
         * action không được biến mất giữa chừng. Popup nhiệm vụ dựng một thẻ y
         * hệt ở đúng chỗ này, xem _stkWalletChip.
         */
        if (!this._wallet) {
            this._wallet = _stkWalletChip(W, top, STKProfile.coins());
            this.addChild(this._wallet, 5);   // trên _icons (3), dưới _fly (6)
        }
        if (!this._rolling) this._wallet.stkSet(STKProfile.coins());

        // ── nội dung giữa: tuỳ trang ────────────────────────────────
        // Vùng dùng được nằm giữa thanh tab (navH) và hàng BACK/ví (top - 56).
        if (this._page === 'shop') {
            this._pageSkins(navH, top - 56);
            this._navBar(navH);
            return;
        }
        if (this._page === 'missions') {
            this._pageMissions(navH, top - 56);
            this._navBar(navH);
            return;
        }

        // ── tên game + lời mời ──────────────────────────────────────
        //
        // Logo là ảnh gốc (Stack_Title2). 300 px trên bề rộng 500 để hai bên
        // còn 100 px lề mỗi phía, đúng tỉ lệ ảnh sảnh bản gốc.
        try {
            var logo = STKAssets.makeLogo(300);
            logo.setPosition(W / 2, Math.round(H * 0.795));
            this._icons.addChild(logo);
        } catch (ex) {
            this._label('STACK', W / 2, Math.round(H * 0.795), 52, cc.color(255, 255, 255));
        }

        // stkTapY chứ không phải 0,655 gõ tay: màn thua trong ván đặt dòng
        // "TAP TO RESTART" ở ĐÚNG tung độ này, để lời mời chạm luôn hiện ra ở
        // một chỗ duy nhất trên màn dù đang ở sảnh hay vừa thua.
        var tap = this._label('TAP TO START', W / 2, stkTapY(H), 34,
                              cc.color(255, 255, 255));
        // Nhịp thở dùng CHUNG với "TAP TO RESTART" của màn thua (#312): xem
        // stkBreathe trong StackDefs.js. Hai dòng chữ ấy đứng đúng một toạ độ
        // và nối tiếp nhau trên màn nên lệch nhịp là thấy ngay.
        stkBreathe(tap);

        /*
         * KỶ LỤC — cùng một cụm [vương miện][chữ] với trong ván (#276).
         *
         * Bản cũ ở đây là dòng chữ trần cỡ 15, trong khi HUD ván chơi và bảng
         * kết thúc ván đều đã có vương miện gốc cỡ 26 + chữ cỡ 22. Ba chỗ in
         * cùng một con số mà một chỗ trông khác hẳn thì người chơi phải đọc lại
         * từ đầu mỗi lần đổi màn.
         *
         * Căn giữa THEO CẢ CỤM, đúng cách _setOverlay làm: bề rộng chữ đổi theo
         * số chữ số nên căn riêng từng cái là cụm trôi dần sang trái khi kỷ lục
         * lên bốn chữ số. ccui.Text trên JSB có lúc trả bề rộng 0 ngay sau khi
         * dựng, nên có đường ước lượng 0,62 * cỡ chữ mỗi ký tự dự phòng.
         */
        var best = this._loadInt(STK_BEST_KEY);
        if (best > 0) {
            var bstr = 'BEST ' + best;
            var by = Math.round(H * 0.595);
            var bt = this._label(bstr, 0, by, 22, cc.color(255, 255, 255), 0);
            var bw = bt.getContentSize().width;
            if (!(bw > 0)) bw = Math.round(bstr.length * 22 * 0.62);
            var total = 26 + 8 + bw;
            bt.setPositionX(Math.round(W / 2 - total / 2 + 26 + 8));
            this._icon('crown', Math.round(W / 2 - total / 2 + 13), by, 26);
        }

        // ── thanh tab ───────────────────────────────────────────────
        this._navBar(navH);

        // CHẠM VÀO ĐÂU CŨNG CHƠI. Đăng ký CUỐI danh sách vì _initTouch duyệt
        // theo thứ tự và lấy ô đầu tiên trúng — mọi nút thật đã nằm trên nó.
        this._hit.push({ x: 0, y: navH, w: W, h: H - navH, act: 'play' });
    },

    /**
     * TRANG SKINS — lưới 4 cột, thay cho popup StackShop.
     *
     * Vẫn là một tấm thẻ trắng chứ không vẽ trần lên nền: nền sảnh là dải xanh
     * ngọc của ván sắp chơi, mà mười ba ô skin cũng có màu riêng của chúng — xếp
     * thẳng lên nền thì hai lớp màu đánh nhau. Khác popup ở chỗ KHÔNG có lớp mờ
     * đen phủ màn và thẻ ăn trọn vùng giữa hai thanh, nên nó đọc ra là một trang
     * chứ không phải một hộp thoại nổi.
     *
     * `bot`/`top` là mép trên thanh tab và mép dưới hàng BACK/ví.
     */
    _pageSkins: function (bot, top) {
        var W = this._W;
        var COLS = 4, GAP = 8, PAD = 12;
        var skins = STKProfile.SKINS;
        var rows = Math.ceil(skins.length / COLS);

        var pw = Math.min(W - 24, 476);
        var cellW = Math.floor((pw - PAD * 2 - GAP * (COLS - 1)) / COLS);
        var headH = 56;
        // Ô co lại nếu màn ngắn: 112 là cỡ trên máy cao, còn máy 4:3 thì vùng giữa
        // chỉ chừng 470 px cho 4 hàng. Sàn 84 vì dưới mức ấy ảnh skin 62 px cộng
        // hai dòng chữ là tràn.
        var avail = (top - bot) - headH - 16 - (rows - 1) * GAP;
        var cellH = Math.max(84, Math.min(112, Math.floor(avail / rows)));

        var ph = headH + rows * cellH + (rows - 1) * GAP + 16;
        var px = Math.round((W - pw) / 2);
        var py = Math.round(bot + ((top - bot) - ph) / 2);

        this._card(px, py, pw, ph, [252, 255, 253, 252], 18);
        this._label('SKIN SHOP', px + pw / 2, py + ph - 30, 23, _stkC(STK_UI.ink));

        for (var i = 0; i < skins.length; i++) {
            var r = Math.floor(i / COLS), c = i % COLS;
            this._skinCell(skins[i],
                           px + PAD + c * (cellW + GAP),
                           py + ph - headH - (r + 1) * cellH - r * GAP,
                           cellW, cellH);
        }
    },

    /** Một ô skin. Chép nguyên StackShop._cell, chỉ đổi chỗ ghi node. */
    _skinCell: function (sk, x, y, w, h) {
        var owned = STKProfile.owns(sk.id);
        var sel = (STKProfile.selected() === sk.id);
        var afford = STKProfile.coins() >= sk.cost;

        this._card(x, y, w, h,
                   sel ? STK_UI.cardOk
                       : (owned ? [244, 249, 248, 255] : [234, 239, 238, 255]), 12);
        if (sel) {
            this._dn.drawPoly(_stkRoundPts(x, y, w, h, 12), cc.color(0, 0, 0, 0),
                              3, _stkC(STK_UI.green));
        }

        var pw2 = Math.min(w - 20, h - 46);
        try {
            var sp = STKAssets.makeSkin(sk.id, pw2);
            sp.setPosition(x + w / 2, y + h - 8 - pw2 / 2);
            // Chưa mua thì xám đi. setColor trên cc.Sprite thường chạy thật;
            // đừng đổi sang Scale9Sprite ở đây.
            if (!owned) sp.setColor(cc.color(150, 158, 158));
            this._icons.addChild(sp);
        } catch (ex) {}

        if (!owned) this._icon('lock', x + w - 16, y + h - 16, 16, _stkC(STK_UI.ink2));
        // KHÔNG dùng stk_equipped.png: file trích ra từ bundle gốc là một ô
        // trắng đặc, không có hình gì. Dấu tick xanh nói đúng ý "đang dùng".
        if (sel)    this._icon('check', x + 16, y + h - 16, 18, _stkC(STK_UI.green));

        this._label(sk.name, x + w / 2, y + 32, 11,
                    owned ? _stkC(STK_UI.ink) : _stkC(STK_UI.ink2));

        if (sel) {
            this._label('IN USE', x + w / 2, y + 14, 12, _stkC(STK_UI.green));
        } else if (owned) {
            this._label('TAP TO USE', x + w / 2, y + 14, 10, _stkC(STK_UI.blue));
        } else {
            this._icon('diamond', x + w / 2 - 22, y + 14, 14, _stkC(STK_UI.gem));
            this._label('' + sk.cost, x + w / 2 - 8, y + 14, 13,
                        afford ? _stkC(STK_UI.gem) : cc.color(198, 92, 92), 0);
        }
        this._hit.push({ x: x, y: y, w: w, h: h, act: 'pick:' + sk.id });
    },

    /**
     * TRANG MISSIONS — thay cho popup StackMissions.
     *
     * Nút CLAIM bắn thẳng vào _payout của SẢNH, nên đàn xu bay về đúng cái ví ở
     * góc phải trên đang hiện sẵn. Popup phải tự dựng một thẻ ví giả ở đúng toạ
     * độ ấy (xem _stkWalletChip) chỉ vì lớp mờ đen của nó che mất ví thật — bỏ
     * popup đi là bỏ luôn được cả cái thẻ giả đó.
     */
    _pageMissions: function (bot, top) {
        var W = this._W;
        var ms = STKProfile.missions();
        var PAD = 14, GAP = 10, headH = 58;
        var pw = Math.min(W - 24, 470);

        var avail = (top - bot) - headH - 16 - (ms.length - 1) * GAP;
        var rowH = Math.max(54, Math.min(62, Math.floor(avail / ms.length)));

        var ph = headH + ms.length * rowH + (ms.length - 1) * GAP + 16;
        var px = Math.round((W - pw) / 2);
        var py = Math.round(bot + ((top - bot) - ph) / 2);

        this._card(px, py, pw, ph, [252, 255, 253, 252], 18);
        this._label('DAILY MISSIONS', px + pw / 2, py + ph - 30, 23, _stkC(STK_UI.ink));

        for (var i = 0; i < ms.length; i++) {
            this._missionRow(ms[i], i, px + PAD,
                             py + ph - headH - (i + 1) * rowH - i * GAP,
                             pw - PAD * 2, rowH);
        }
    },

    /** Một dòng nhiệm vụ. Chép nguyên StackMissions._row. */
    _missionRow: function (m, index, x, y, w, h) {
        var done = m.prog >= m.target;
        this._card(x, y, w, h,
                   m.claimed ? STK_UI.cardDim : (done ? STK_UI.cardOk : STK_UI.card), 12);

        var bw = 100, bh = Math.min(36, h - 12);
        var bx = x + w - bw - 10, by = y + (h - bh) / 2;
        var padL = 13;
        var barX = x + padL, barH = 9, barY = y + 13;
        var barW = (bx - 12) - barX - 50;      // 50 px chừa cho "3/5"

        this._label(m.label, x + padL, y + h - 16, 13,
                    m.claimed ? _stkC(STK_UI.ink2) : _stkC(STK_UI.ink), 0);

        this._dn.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW, barY + barH),
                               _stkC(STK_UI.track));
        var f = m.target > 0 ? Math.min(1, m.prog / m.target) : 0;
        if (f > 0) {
            this._dn.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW * f, barY + barH),
                                   done ? _stkC(STK_UI.green) : _stkC(STK_UI.blue));
        }
        this._label(m.prog + '/' + m.target, barX + barW + 8, barY + barH / 2, 12,
                    _stkC(STK_UI.ink2), 0);

        if (m.claimed) {
            this._icon('check', bx + bw / 2 - 22, by + bh / 2, 16, _stkC(STK_UI.green));
            this._label('DONE', bx + bw / 2 + 8, by + bh / 2, 12, _stkC(STK_UI.ink2));
        } else if (done) {
            this._button(bx, by, bw, bh, _stkC(STK_UI.green), 'CLAIM',
                         cc.color(255, 255, 255), 'claim:' + index, 14);
        } else {
            this._icon('diamond', bx + bw / 2 - 22, by + bh / 2, 16, _stkC(STK_UI.gem));
            this._label('+' + STKProfile.missionReward(m.type), bx + bw / 2 + 10,
                        by + bh / 2, 14, _stkC(STK_UI.gem));
        }
    },

    /**
     * KHỐI NỀN ĐỨNG SẴN — bản sao chính xác khối tầng 0 của bàn chơi.
     *
     * Ba con số dưới đây không được phép đoán, chúng phải khớp từng pixel với
     * StackGameLayer, nếu không thì lúc vào chơi khối nhảy một cái và cả ý đồ
     * "không thấy chuyển màn" sụp:
     *
     *   - topY  = stkTopY(H) — chính là this._topY của bàn chơi, tung độ màn
     *     của MẶT TRÊN tầng 0. Gọi CHUNG một hàm ở StackDefs chứ không gõ lại
     *     round(H * 0.44) ở đây: hai chỗ gõ tay là hai chỗ phải nhớ sửa cùng
     *     lúc, mà cái giá của việc quên là khối nhảy ngay lúc vào ván.
     *   - nửa cạnh 1,5 đơn vị (STK_BASE / 2), chiếu qua STK_ISO_X/Y.
     *   - thân kéo xuống H + 400 px, đúng cái bệ mà _reset dựng để tháp không
     *     trông như treo lơ lửng.
     *
     * Màu lấy từ _palette(), tức bảng màu của ván sắp tới — cũng là màu mà
     * StackGameLayer gán cho this._tower[0].col. Ba mặt nhân độ sáng 1 / 0,72 /
     * 0,50 y hệt _drawBlock.
     *
     * drawPoly chứ KHÔNG drawSolidPoly: JSB không có drawSolidPoly, gọi vào là
     * ném lỗi im lặng trong bản release.
     */
    _baseCube: function () {
        var W = this._W, H = this._H;
        var topY = stkTopY(H);
        var id = STKProfile.selected();
        var row = stkStartRow(id);

        /*
         * CỘT KHỞI TẠO LÀ MỘT CHỒNG GẠCH ĐỔI MÀU, không phải một trụ một sắc
         * (#270).
         *
         * StackGameLayer._reset dựng bệ theo đúng công thức này (cùng `row`,
         * cùng `stkColorStep`, cùng số tầng), nên chạm để vào chơi thì từng viên
         * gạch của cột đứng nguyên màu cũ. Hai bên lệch một nấc thôi là cả cột
         * đổi sắc trong một khung — lộ ngay cú chuyển màn mà cả file này sinh ra
         * để giấu đi.
         */
        // Hoa văn của skin đang mặc, để cột nền của sảnh trông đúng chất liệu
        // mà người chơi vừa mua. Bốc một lần rồi đưa xuống _cube.
        this._pat = stkSkinPattern(id);

        var deep = Math.ceil(topY / STK_LEVEL_H) + 2;
        var pre = stkColorInit(id, row), cols = [stkColorOf(pre).block];
        for (var i = 0; i < deep; i++) {
            stkColorStep(pre);
            cols.push(stkColorOf(pre).block);
        }

        // Vẽ từ TẦNG SÂU NHẤT lên: mặt bên tầng trên phải đè mặt trên tầng dưới,
        // mà DrawNode vẽ theo thứ tự nạp.
        for (var L = deep; L >= 0; L--) {
            this._cube(W / 2, topY - L * STK_LEVEL_H, cols[L],
                       (L === deep) ? (STK_LEVEL_H + 400) : STK_LEVEL_H);
        }
    },

    /** Một viên gạch nền: mặt trên tâm ở (cx, cy), thân cao `h` px. */
    _cube: function (cx, cy, col, h) {
        var hx = STK_BASE / 2, hz = STK_BASE / 2;
        var A = cc.p(cx + (-hx + hz) * STK_ISO_X, cy + (-hx - hz) * STK_ISO_Y);
        var B = cc.p(cx + ( hx + hz) * STK_ISO_X, cy + ( hx - hz) * STK_ISO_Y);
        var C = cc.p(cx + ( hx - hz) * STK_ISO_X, cy + ( hx + hz) * STK_ISO_Y);
        var D = cc.p(cx + (-hx - hz) * STK_ISO_X, cy + (-hx + hz) * STK_ISO_Y);

        var top   = cc.color(col[0], col[1], col[2]);
        var right = cc.color(Math.round(col[0] * 0.72), Math.round(col[1] * 0.72),
                             Math.round(col[2] * 0.72));
        var left  = cc.color(Math.round(col[0] * 0.50), Math.round(col[1] * 0.50),
                             Math.round(col[2] * 0.50));
        var none  = cc.color(0, 0, 0, 0);

        this._dn.drawPoly([A, B, cc.p(B.x, B.y - h), cc.p(A.x, A.y - h)], right, 0, none);
        this._dn.drawPoly([D, A, cc.p(A.x, A.y - h), cc.p(D.x, D.y - h)], left, 0, none);
        this._dn.drawPoly([A, B, C, D], top, 0, none);

        // Cùng hoa văn với ván chơi — xem StackGameLayer._drawBlock.
        STKAssets.drawSkinPattern(this._dn, A, B, C, D, h, col, this._pat);
    },

    /**
     * Thanh tab dưới đáy — chép bố cục bản gốc (SHOP / SKINS / HOME / MISSIONS
     * / RANKINGS), giữ lại đúng những tab dẫn tới một màn hình CÓ THẬT.
     *
     * DAILY chỉ có mặt khi còn phần thưởng chưa nhận. Nhận rồi thì tab biến,
     * ba tab còn lại giãn ra chia đều bề ngang — đó là yêu cầu "daily rồi thì
     * ko hiện ở home nữa", và nó cũng đúng: một cái nút mà bấm vào chỉ để đọc
     * "mai quay lại" thì không đáng chiếm một phần tư đáy màn.
     */
    _navBar: function (h) {
        var W = this._W;
        this._card(-12, -12, W + 24, h + 12, STK_UI.card);

        // `page` là trang mà tab dẫn tới; tab nào TRÙNG _page thì tô sáng. Bản
        // trước ghim cứng HOME là tab sáng vì hai tab kia chỉ mở popup — nay
        // chúng là trang thật nên dấu sáng phải đi theo trang đang mở.
        //
        // DAILY không có `page`: nó vẫn là popup, nhận xong quay lại đúng trang
        // đang đứng chứ không nhảy về HOME.
        var tabs = [{ act: 'page:shop', page: 'shop', icon: 'store', label: 'SKINS' },
                    { act: 'page:home', page: 'home', icon: 'home',  label: 'HOME'  },
                    { act: 'page:missions', page: 'missions',
                      icon: 'mission', label: 'MISSIONS' }];
        if (STKProfile.dailyStatus().canClaim) {
            tabs.push({ act: 'daily', icon: 'star', label: 'DAILY', dot: true });
        }

        var n = tabs.length, cw = W / n;
        for (var i = 0; i < n; i++) {
            var cx = cw * i + cw / 2, on = (tabs[i].page === this._page);
            if (on) {
                this._dn.drawSolidRect(cc.p(cw * i + 14, h - 3),
                                       cc.p(cw * i + cw - 14, h),
                                       _stkC(STK_UI.green));
            }
            this._icon(tabs[i].icon, cx, h / 2 + 8, 24,
                       on ? _stkC(STK_UI.green) : _stkC(STK_UI.ink2));
            this._label(tabs[i].label, cx, h / 2 - 16, 11,
                        on ? _stkC(STK_UI.green) : _stkC(STK_UI.ink2));
            // Chấm đỏ: có thứ đang chờ nhận. Cùng dấu hiệu với ảnh bản gốc.
            if (tabs[i].dot) {
                this._dn.drawDot(cc.p(cx + 15, h / 2 + 19), 5, cc.color(226, 72, 72));
            }
            if (tabs[i].act) {
                this._hit.push({ x: cw * i, y: 0, w: cw, h: h, act: tabs[i].act });
            }
        }
    },

    // ── helper vẽ ───────────────────────────────────────────────────

    _card: function (x, y, w, h, colArr, radius) {
        _stkCard(this._dn, x, y, w, h, colArr, radius);
    },

    _button: function (x, y, w, h, color, label, labelColor, act, size) {
        _stkBtnShape(this._dn, x, y, w, h, color);
        this._label(label, x + w / 2, y + h / 2, size || 16, labelColor);
        this._hit.push({ x: x, y: y - 4, w: w, h: h + 4, act: act });
    },
    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, STK_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },
    /**
     * `color` là bắt buộc ở chỗ nào icon nằm trên nền sáng.
     *
     * Bộ icon gốc của Stack vẽ MÀU TRẮNG (bản gốc dùng chúng trên nền tối). Đặt
     * nguyên lên thẻ trắng của sảnh mới thì gần như tàng hình — thấy rõ nhất ở
     * thanh dưới cùng. Tô lại bằng setColor, chạy thật trên JSB vì đây là
     * cc.Sprite thường chứ không phải Scale9Sprite.
     */
    _icon: function (name, x, y, tw, color) {
        try {
            var sp = STKAssets.makeIcon(name, tw);
            sp.setPosition(x, y);
            if (color) sp.setColor(color);
            this._icons.addChild(sp);
        } catch (ex) { /* thiếu icon thì bỏ, không được vẽ thay bằng hình bịa */ }
    },
    _loadInt: function (key) {
        try { var raw = cc.sys.localStorage.getItem(key); return raw ? (parseInt(raw, 10) || 0) : 0; }
        catch (ex) { return 0; }
    },
    _loadCareer: function () {
        var c = { games: 0, blocks: 0, combo: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(STK_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                if (typeof o.games === 'number')  c.games = o.games;
                if (typeof o.blocks === 'number') c.blocks = o.blocks;
                if (typeof o.combo === 'number')  c.combo = o.combo;
            }
        } catch (ex) {}
        return c;
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    /**
     * Phím back cứng — đi qua ĐÚNG _onButton('back') chứ không tự viết lại luật.
     *
     * Nút BACK ở đây có hai nghĩa tuỳ trang (trang con thì lùi về home, ở home mới
     * hỏi thoát game — xem _onButton). Chép lại luật ấy vào đây là hai đường rẽ
     * cùng một việc, sửa một chỗ quên chỗ kia. Gọi thẳng _onButton là xong.
     *
     * Trước đây sảnh chỉ có listener CHẠM nên phím back rơi xuống listener
     * fixed-priority rỗng của BaseUI và không làm gì cả.
     *
     * Thẻ điểm danh (StackDaily) là node CON nên nhận phím trước và tự nuốt.
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (cc.director.isPaused()) return;   // popup thoát đang mở
                self._onButton('back');
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        if (act === 'play') { this._scene.startGame(); return; }
        if (act === 'daily') { this._openDaily(); return; }

        // BACK ở trang con là LÙI VỀ HOME, chỉ ở HOME nó mới hỏi thoát game.
        // Cùng luật với mũi tên back của sảnh 7x7: một trang không có đường ra
        // nào khác thì mũi tên phải là đường ra ấy — mà ở đây thanh tab cũng ra
        // được, nên đây thuần là cho thuận tay.
        if (act === 'back') {
            if (this._page !== 'home') { this._page = 'home'; this._buildUI(); return; }
            _showExitPopup(this);
            return;
        }

        if (act.indexOf('page:') === 0) {
            var p = act.slice(5);
            if (p === this._page) return;
            this._page = p;
            this._buildUI();
            return;
        }

        // Mua/chọn skin ngay trong trang. Đổi skin là đổi luôn dải nền sảnh, vì
        // nền phải là dải màu của ván SẮP chơi (xem _paintBg).
        if (act.indexOf('pick:') === 0) {
            var id = act.slice(5);
            if (STKProfile.owns(id)) {
                STKProfile.selectSkin(id);
            } else if (STKProfile.buySkin(id)) {
                STKProfile.selectSkin(id);
                STKProfile.missionProgress('buy', 1, 'add');
                Analytics.logEvent('stk_buy_skin', 'count');
                StackSoundEngine.playBest();
            } else {
                StackSoundEngine.playCut();   // không đủ coin: một tiếng cụp
            }
            this._paintBg();
            this._buildUI();
            return;
        }

        // Nhận nhiệm vụ: xu bay từ chính nút CLAIM về ví thật ở góc phải trên.
        // Toạ độ nút lấy từ ô chạm vừa trúng chứ không đoán — _hit còn nguyên vì
        // _payout mới là chỗ dựng lại giao diện.
        if (act.indexOf('claim:') === 0) {
            var idx = parseInt(act.slice(6), 10);
            var from = this._hitOf(act);
            var got = STKProfile.claimMission(idx);
            if (got > 0) {
                Analytics.logEvent('stk_mission_claim', 'count');
                StackSoundEngine.playBest();
                this._payout(got, from.x, from.y);
            } else {
                this._buildUI();
            }
            return;
        }
    },

    /** Tâm của ô chạm mang đúng act này. Dùng làm điểm xuất phát cho đàn xu. */
    _hitOf: function (act) {
        for (var i = 0; i < this._hit.length; i++) {
            var b = this._hit[i];
            if (b.act === act) return cc.p(b.x + b.w / 2, b.y + b.h / 2);
        }
        return cc.p(this._W / 2, this._H / 2);
    },

    _openDaily: function () {
        var self = this;
        this.addChild(new StackDaily(function (got) {
            if (got > 0) self._payout(got, self._W / 2, self._H / 2);
            else self._buildUI();
        }), 200);
    },

    /**
     * Nhận thưởng: coin bay từ chỗ vừa bấm về ví, số trong ví chạy dần lên.
     *
     * Cùng cách với Galaxy Wing và Block Blast, và vì đúng một lý do anh đã nói
     * ở cả hai game kia: bấm CLAIM mà số chỉ nhảy một cái thì người chơi không
     * biết mình vừa được gì. Phải THẤY nó bay đi đâu.
     *
     * _rolling bật lên trước khi dựng lại giao diện để nhãn ví giữ nguyên số
     * CŨ — số mới chỉ chạy tới khi đồng xu đầu tiên chạm ví.
     */
    _payout: function (amount, fromX, fromY) {
        this._rolling = true;
        this._buildUI();
        this._rolling = false;
        if (!this._wallet) return;

        // Ghi đích rồi mới thả xu. Số chỉ bắt đầu chạy ở _coinLand, tức là lúc
        // đồng đầu tiên chạm ví — gọi stkRollTo ngay tại đây thì số chạy xong
        // từ trước khi đàn xu bay tới, đúng cái lỗi anh bắt ở Galaxy Wing.
        this._rollPending = STKProfile.coins();

        var self = this, t = this._wallet.stkTarget();
        var flew = _stkFlyCoins(this._fly, fromX, fromY,
                                Math.max(4, Math.min(10, Math.round(amount / 12))),
                                t.x, t.y, function () { self._coinLand(); });
        // Không dựng nổi con xu nào (thiếu ảnh) thì vẫn phải cập nhật ví, chứ
        // không để người chơi nhận thưởng xong mà số đứng yên.
        if (!flew) {
            this._wallet.stkRollTo(this._rollPending);
            this._rollPending = null;
        }
    },

    /** Một đồng chạm ví: ví loé + giật + số bắt đầu chạy, kèm tiếng leng keng. */
    _coinLand: function () {
        StackSoundEngine.playCoin();
        if (this._rollPending !== null && this._rollPending !== undefined) {
            this._wallet.stkRollTo(this._rollPending);
            this._rollPending = null;
        }
        this._wallet.stkLand();
    },

    update: function (dt) {
        if (this._wallet) this._wallet.stkTick(dt);
    },

    /**
     * BANNER Ở SẢNH.
     *
     * Sảnh phải gắn banner chứ không chỉ ván chơi, dù chỗ đặt quảng cáo không
     * đổi: cái sảnh CẦN là tin báo CHIỀU CAO. Quảng cáo về sau khi mở màn 1-3
     * giây, mà lúc đó sảnh đã vẽ xong nút BACK và thẻ ví ở mép trên rồi — không
     * có listener thì hai thứ ấy nằm im dưới dải quảng cáo cho tới khi có ai bấm
     * một nút khác làm sảnh dựng lại.
     *
     * Thẻ ví phải VỨT ĐI dựng lại chứ không dời chỗ: homeX/homeY của nó là biến
     * đóng trong _stkWalletChip, và đàn xu bay còn lấy homeY làm đích qua
     * stkTarget. Dời bằng setPosition thì thẻ đi một đằng còn xu bay về một nẻo.
     */
    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'StackLobby', function (h) {
            if (self._lobbyBannerH === h) return;
            self._lobbyBannerH = h;
            if (!self._ready) return;
            if (self._wallet) { self._wallet.removeFromParent(); self._wallet = null; }
            self._buildUI();
        });
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._super();
    }
});


/**
 * Popup NHIỆM VỤ NGÀY.
 *
 * Ba dòng này trước nằm giữa sảnh và chiếm gần một phần ba chiều cao màn. Home
 * tối giản không còn chỗ cho chúng, nhưng BỎ HẲN thì mất luôn đường kiếm coin
 * ngoài chơi game — nên chúng chuyển nguyên vẹn vào đây, mở từ tab MISSIONS.
 *
 * ── XU BAY NGAY LÚC BẤM CLAIM (#310) ────────────────────────────────
 *
 * Bản trước dồn số coin đã nhận lại rồi trả về cho sảnh lúc ĐÓNG popup, và sảnh
 * mới cho xu bay — từ giữa màn về ví. Lý do khi ấy: cái ví nằm trên sảnh, mà
 * popup thì phủ kín màn bằng lớp mờ đen, cho xu bay tới một con số bị che thì
 * người chơi chẳng thấy gì. Nhưng hệ quả là bấm CLAIM xong KHÔNG có gì xảy ra
 * cả — phần thưởng chỉ hiện ra sau một cú bấm CLOSE nữa, ở một chỗ khác, và
 * người chơi không nối được hai việc ấy với nhau.
 *
 * Nay popup tự dựng MỘT THẺ VÍ RIÊNG (_stkWalletChip) nổi trên lớp mờ, ở đúng
 * toạ độ thẻ ví của sảnh. Bấm CLAIM là xu bay từ chính cái nút vừa bấm lên thẻ
 * ví ấy, ví loé sáng, giật mình, rồi số mới chạy dần — tất cả trong popup, thấy
 * ngay. Lúc đóng chỉ còn việc bảo sảnh dựng lại giao diện; không bay lần hai.
 */
var StackMissions = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._got = 0;
        this._hit = [];
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);

        // Thẻ ví của popup + tầng xu bay, dựng MỘT lần và không nằm trong mấy
        // node bị _build dọn: nhận thưởng là popup vẽ lại toàn bộ danh sách, mà
        // lúc ấy đàn xu đang bay giữa trời.
        this._wallet = _stkWalletChip(this._W, _stkTop(this._H), STKProfile.coins());
        this.addChild(this._wallet, 5);
        this._fly = new cc.Node();
        this.addChild(this._fly, 6);
        this._rollPending = null;

        this._build();
        this._initTouch();
        this.scheduleUpdate();
        return true;
    },

    update: function (dt) {
        if (this._wallet) this._wallet.stkTick(dt);
    },

    _build: function () {
        var W = this._W, H = this._H;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 170));

        var ms = STKProfile.missions();
        var PAD = 14, GAP = 10, rowH = 62;
        var pw = Math.min(W - 24, 470);
        var headH = 62, footH = 76;
        var ph = headH + ms.length * rowH + (ms.length - 1) * GAP + footH;
        // Căn giữa theo vùng KHÔNG bị banner che (lớp mờ ở trên vẫn phủ kín màn
        // thật): bảng cao gần 500 px, căn giữa theo H thì mép trên của nó chui
        // vào dải quảng cáo trên màn 4:3.
        var px = Math.round((W - pw) / 2), py = Math.round((_stkTop(H) - ph) / 2);

        _stkCard(this._dn, px, py, pw, ph, [252, 255, 253, 252], 18);
        this._label('DAILY MISSIONS', px + pw / 2, py + ph - 34, 23, _stkC(STK_UI.ink));

        for (var i = 0; i < ms.length; i++) {
            var y = py + ph - headH - (i + 1) * rowH - i * GAP;
            this._row(ms[i], i, px + PAD, y, pw - PAD * 2, rowH);
        }

        var bw = 200, bh = 46;
        this._btn(px + (pw - bw) / 2, py + 18, bw, bh, _stkC(STK_UI.blue), 'CLOSE', 'close');
    },

    /**
     * Một dòng nhiệm vụ: nhãn ở tầng trên, thanh tiến độ ở tầng dưới, nút nhận
     * bên phải — ba vùng không đè nhau vì mỗi vùng có phần chiều ngang riêng.
     * Thanh tiến độ vẽ bằng DrawNode chứ không phải Scale9Sprite kéo giãn: đỡ
     * một file ảnh trong gói CDN và né hẳn cái bẫy setOpacity trên Scale9Sprite.
     */
    _row: function (m, index, x, y, w, h) {
        var done = m.prog >= m.target;
        _stkCard(this._dn, x, y, w, h,
                 m.claimed ? STK_UI.cardDim : (done ? STK_UI.cardOk : STK_UI.card), 12);

        var bw = 100, bh = Math.min(36, h - 12);
        var bx = x + w - bw - 10, by = y + (h - bh) / 2;
        var padL = 13;
        var barX = x + padL, barH = 9, barY = y + 13;
        var barW = (bx - 12) - barX - 50;      // 50 px chừa cho "3/5"

        this._label(m.label, x + padL, y + h - 16, 13,
                    m.claimed ? _stkC(STK_UI.ink2) : _stkC(STK_UI.ink), 0);

        this._dn.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW, barY + barH),
                               _stkC(STK_UI.track));
        var f = m.target > 0 ? Math.min(1, m.prog / m.target) : 0;
        if (f > 0) {
            this._dn.drawSolidRect(cc.p(barX, barY), cc.p(barX + barW * f, barY + barH),
                                   done ? _stkC(STK_UI.green) : _stkC(STK_UI.blue));
        }
        this._label(m.prog + '/' + m.target, barX + barW + 8, barY + barH / 2, 12,
                    _stkC(STK_UI.ink2), 0);

        if (m.claimed) {
            this._icon('check', bx + bw / 2 - 22, by + bh / 2, 16, _stkC(STK_UI.green));
            this._label('DONE', bx + bw / 2 + 8, by + bh / 2, 12, _stkC(STK_UI.ink2));
        } else if (done) {
            this._btn(bx, by, bw, bh, _stkC(STK_UI.green), 'CLAIM', 'claim:' + index, 14);
        } else {
            this._icon('diamond', bx + bw / 2 - 22, by + bh / 2, 16, _stkC(STK_UI.gem));
            this._label('+' + STKProfile.missionReward(m.type), bx + bw / 2 + 10,
                        by + bh / 2, 14, _stkC(STK_UI.gem));
        }
    },

    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, STK_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },
    _icon: function (name, x, y, tw, color) {
        try {
            var sp = STKAssets.makeIcon(name, tw);
            sp.setPosition(x, y);
            if (color) sp.setColor(color);
            this._icons.addChild(sp);
        } catch (ex) {}
    },
    _btn: function (x, y, w, h, color, label, act, size) {
        _stkBtnShape(this._dn, x, y, w, h, color);
        this._label(label, x + w / 2, y + h / 2, size || 17, cc.color(255, 255, 255));
        this._hit.push({ x: x, y: y - 4, w: w, h: h + 4, act: act });
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Cùng lý do với StackDaily và StackShop: popup gỡ listener của
                // chính nó giữa lúc listener đang chạy, không chặn cứng là cú
                // bấm xuyên xuống trúng vùng "chạm đâu cũng chơi" của sảnh.
                if (event && event.stopPropagation) event.stopPropagation();
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        // Truyền cả VÙNG CHẠM, không chỉ mã lệnh: đàn xu phải
                        // bay ra từ đúng cái nút vừa bấm (#310), mà chỗ đứng
                        // của nút chỉ có ở đây.
                        self._onButton(b.act, b);
                        return true;
                    }
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    _onButton: function (act, hit) {
        if (act === 'close') {
            if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
            this.removeFromParent();
            this._onDone(this._got);
            return;
        }
        if (act.indexOf('claim:') === 0) {
            var got = STKProfile.claimMission(parseInt(act.slice(6), 10));
            var fx = hit ? hit.x + hit.w / 2 : this._W / 2;
            var fy = hit ? hit.y + hit.h / 2 : this._H / 2;
            // Vẽ lại danh sách TRƯỚC rồi mới thả xu: _build dọn _dn/_txt/_icons,
            // còn đàn xu nằm trong _fly nên không bị dọn — làm ngược thứ tự cũng
            // được, nhưng thế này thì dòng nhiệm vụ đã chuyển sang DONE ngay lúc
            // đồng xu đầu tiên rời khỏi nút.
            this._build();
            if (got > 0) {
                this._got += got;
                Analytics.logEvent('stk_mission_claim', 'count');
                this._payout(got, fx, fy);
            }
        }
    },

    /**
     * Xu bay từ nút CLAIM lên thẻ ví của popup. Số trong ví CHỈ chạy khi đồng
     * đầu tiên chạm tới — ghi số đích vào _rollPending rồi chờ, chứ gọi stkRollTo
     * ngay đây là số chạy xong trước cả khi xu bay tới (lỗi đã bắt ở Galaxy Wing).
     */
    _payout: function (amount, fromX, fromY) {
        var self = this;
        this._rollPending = STKProfile.coins();
        var t = this._wallet.stkTarget();
        var flew = _stkFlyCoins(this._fly, fromX, fromY,
                                Math.max(4, Math.min(10, Math.round(amount / 12))),
                                t.x, t.y, function () { self._coinLand(); });
        if (!flew) {
            this._wallet.stkRollTo(this._rollPending);
            this._rollPending = null;
        }
    },

    _coinLand: function () {
        StackSoundEngine.playCoin();
        if (this._rollPending !== null && this._rollPending !== undefined) {
            this._wallet.stkRollTo(this._rollPending);
            this._rollPending = null;
        }
        this._wallet.stkLand();
    }
});


/** Popup điểm danh Stack Tower — cùng khuôn với BlockBlastDaily. */
var StackDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._claimed = false;
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);
        this._build();
        this._initTouch();
        return true;
    },

    /**
     * Lưới 4 + 3 chứ không phải bảy ô một hàng.
     *
     * Bảy ô trên bề ngang 460 px thì mỗi ô còn 55 px — anh kêu đúng chỗ này,
     * "các slot bé quá". Xuống hai hàng thì ô rộng 101 px, đủ chỗ cho một đồng
     * xu 30 px và con số đọc được từ xa. Hàng dưới ba ô căn giữa: bảy không
     * chia hết cho bốn, đẩy ba ô còn lại về trái trông như bị hụt.
     */
    _build: function () {
        var W = this._W, H = this._H;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 170));

        var st = STKProfile.dailyStatus();
        var rewards = STKProfile.dailyRewards();

        var PAD = 14, GAP = 10, COLS = 4;
        var pw = Math.min(W - 24, 462);
        var cellW = Math.floor((pw - PAD * 2 - GAP * (COLS - 1)) / COLS), cellH = 86;
        var headH = 84, footH = 96;
        var ph = headH + cellH * 2 + GAP + footH;
        // Căn giữa theo vùng không bị banner che — xem chú thích cùng loại ở
        // StackMissions._build.
        var px = Math.round((W - pw) / 2), py = Math.round((_stkTop(H) - ph) / 2);

        _stkCard(this._dn, px, py, pw, ph, [252, 255, 253, 252], 18);

        this._label('DAILY CHECK-IN', px + pw / 2, py + ph - 32, 24, _stkC(STK_UI.ink));
        this._label('DAY ' + st.day + '   ·   STREAK ' + st.streak,
                    px + pw / 2, py + ph - 60, 13, _stkC(STK_UI.ink2));

        for (var i = 0; i < rewards.length; i++) {
            var r = (i < COLS) ? 0 : 1, c = (i < COLS) ? i : i - COLS;
            var n = (r === 0) ? COLS : rewards.length - COLS;
            var rowW = n * cellW + (n - 1) * GAP;
            var cxp = px + Math.round((pw - rowW) / 2) + c * (cellW + GAP);
            var cy = py + ph - headH - (r + 1) * cellH - r * GAP;
            this._cell(i + 1, rewards[i], cxp, cy, cellW, cellH, st);
        }

        // ── chân popup ──────────────────────────────────────────────
        var bh = 54, by = py + 22;
        if (!st.canClaim) {
            // Mở lại từ thanh dưới sau khi đã nhận: chỉ xem lịch, không có gì
            // để bấm ngoài ĐÓNG. Vẫn để CLAIM xám thì người chơi bấm hụt.
            this._label('COME BACK TOMORROW FOR DAY ' + Math.min(7, st.day + 1),
                        px + pw / 2, by + bh + 22, 13, _stkC(STK_UI.ink2));
            this._btn(px + (pw - 200) / 2, by, 200, bh, _stkC(STK_UI.blue), 'CLOSE', 'close');
            return;
        }

        var reward = st.reward;
        if (MyGameAds.getInstance().isRewardedForRewardReady()) {
            var bw = Math.floor((pw - PAD * 2 - 12) / 2);
            this._btn(px + PAD, by, bw, bh, _stkC(STK_UI.green),
                      'CLAIM +' + reward, 'claim1');
            this._btn(px + PAD + bw + 12, by, bw, bh, _stkC(STK_UI.hot),
                      'x2  +' + (reward * 2), 'claim2', true);
        } else {
            this._btn(px + (pw - 240) / 2, by, 240, bh, _stkC(STK_UI.green),
                      'CLAIM +' + reward, 'claim1');
        }
    },

    /** Một ô ngày. Ngày hôm nay có viền xanh + chữ TODAY, ngày đã qua có dấu tích. */
    _cell: function (day, reward, x, y, w, h, st) {
        var passed = day < st.day || (day === st.day && !st.canClaim);
        var today = (day === st.day) && st.canClaim;

        _stkCard(this._dn, x, y, w, h,
                 today ? STK_UI.cardOk : (passed ? [236, 242, 240, 255] : [246, 250, 249, 255]),
                 12);
        if (today) {
            this._dn.drawPoly(_stkRoundPts(x, y, w, h, 12), cc.color(0, 0, 0, 0),
                              3, _stkC(STK_UI.green));
        }

        this._label('DAY ' + day, x + w / 2, y + h - 16, 12,
                    today ? _stkC(STK_UI.green) : _stkC(STK_UI.ink2));

        if (passed) {
            this._icon('check', x + w / 2, y + h / 2 - 4, 30);
        } else {
            this._icon('diamond', x + w / 2, y + h / 2 + 2, 30, _stkC(STK_UI.gem));
            this._label('' + reward, x + w / 2, y + 15, 15, _stkC(STK_UI.gem));
        }
    },

    _label: function (str, x, y, size, color) {
        var t = new ccui.Text(str, STK_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },
    _icon: function (name, x, y, tw, color) {
        try {
            var sp = STKAssets.makeIcon(name, tw);
            sp.setPosition(x, y);
            if (color) sp.setColor(color);   // icon gốc màu trắng, nền đây sáng
            this._icons.addChild(sp);
        } catch (ex) {}
    },

    /**
     * `withAd` gắn thêm icon cuộn phim vào TRƯỚC chữ.
     *
     * Anh nói "btn watch ads ko có icon như tôi muốn": chữ "AD x2" không đủ,
     * người chơi phải nhìn ra ngay là bấm vào đây sẽ phải ngồi xem video. Cả
     * cụm icon + chữ căn giữa quanh tâm nút, không phải chữ căn giữa rồi dán
     * icon lệch sang trái.
     */
    _btn: function (x, y, w, h, color, label, act, withAd) {
        _stkBtnShape(this._dn, x, y, w, h, color);
        this._hit.push({ x: x, y: y - 4, w: w, h: h + 4, act: act });

        if (!withAd) {
            this._label(label, x + w / 2, y + h / 2, 17, cc.color(255, 255, 255));
            return;
        }
        var size = 17, iw = Math.round(size * 1.6), gap = 8;
        var t = this._label(label, 0, y + h / 2, size, cc.color(255, 255, 255));
        var total = iw + gap + t.getContentSize().width;
        var left = x + w / 2 - total / 2;
        t.setAnchorPoint(cc.p(0, 0.5));
        t.setPositionX(left + iw + gap);
        this._icon('ad', left + iw / 2, y + h / 2, iw);
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Chặn cứng thay vì trông vào swallowTouches: _finish() gỡ chính
                // listener này ngay giữa lúc nó đang chạy, mà cocos chỉ nuốt chạm
                // khi listener còn _isRegistered. Thiếu dòng này thì cú bấm CLAIM
                // đóng popup xong còn bấm xuyên trúng nút của Sảnh nằm ngay dưới.
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._claimed) return true;
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Phím back NUỐT luôn, giống chạm: thẻ điểm danh không có đường đóng nào
        // ngoài CLAIM, nên back phải là không-làm-gì chứ không được rơi xuống sảnh.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, event) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (event && event.stopPropagation) event.stopPropagation();
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        var self = this;
        if (act === 'close') { this._finish(0); return; }
        if (act === 'claim1') {
            var got = STKProfile.claimDaily(false);
            Analytics.logEvent('stk_daily_claim', 'count');
            this._finish(got);
            return;
        }
        this._claimed = true;
        var settled = false, rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: _finish gỡ popup rồi cho xu bay về
        // ví, mà chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể
        // chưa về. Xem chú thích dài ở CasualAds.afterAd (#535).
        var settle = function () {
            if (settled) return; settled = true;
            CasualAds.afterAd(function () {
                if (rewarded) {
                    var got2 = STKProfile.claimDaily(true);
                    Analytics.logEvent('stk_daily_claim_x2', 'count');
                    self._finish(got2);
                } else { self._claimed = false; }
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) this._claimed = false;
    },

    /** `got` là số coin vừa nhận — sảnh cần biết để cho xu bay về ví. */
    _finish: function (got) {
        this._claimed = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        this.removeFromParent();
        this._onDone(got || 0);
    }
});


/**
 * Cửa hàng skin — lưới 4 cột.
 *
 * Vì sao là popup chứ không phải một mục trong sảnh: mười ba skin xếp dọc cần
 * ~700 px, trong khi máy 4:3 chỉ có 667 px cho CẢ sảnh. Lưới 4 cột x 4 hàng
 * gói được 16 ô trong 4 x 112 = 448 px, cộng đầu và chân popup vẫn còn vừa
 * màn thấp nhất.
 *
 * Ô là ẢNH GỐC của cửa hàng bản gốc, không phải hình tự vẽ. Ô chưa mua thì
 * làm tối đi bằng setColor (sprite thường nên chạy thật trên JSB) và gắn icon
 * ổ khoá gốc.
 */
var StackShop = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);
        this._build();
        this._initTouch();
        return true;
    },

    _build: function () {
        var W = this._W, H = this._H;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 170));

        var COLS = 4, GAP = 8, PAD = 12;
        var skins = STKProfile.SKINS;
        var rows = Math.ceil(skins.length / COLS);

        var pw = Math.min(W - 24, 476);
        var cellW = Math.floor((pw - PAD * 2 - GAP * (COLS - 1)) / COLS);
        var cellH = 112;
        var headH = 60, footH = 72;
        var ph = headH + rows * cellH + (rows - 1) * GAP + footH;
        // Căn giữa theo vùng không bị banner che — xem StackMissions._build.
        var px = Math.round((W - pw) / 2), py = Math.round((_stkTop(H) - ph) / 2);

        _stkCard(this._dn, px, py, pw, ph, [252, 255, 253, 252], 18);

        this._label('SKIN SHOP', px + pw / 2, py + ph - 32, 23, _stkC(STK_UI.ink));
        this._icon('diamond', px + 26, py + ph - 32, 20, _stkC(STK_UI.gem));
        this._label('' + STKProfile.coins(), px + 44, py + ph - 32, 17,
                    _stkC(STK_UI.gem), 0);

        for (var i = 0; i < skins.length; i++) {
            var r = Math.floor(i / COLS), c = i % COLS;
            var x = px + PAD + c * (cellW + GAP);
            var y = py + ph - headH - (r + 1) * cellH - r * GAP;
            this._cell(skins[i], x, y, cellW, cellH);
        }

        var bw = 200, bh = 46;
        this._btn(px + (pw - bw) / 2, py + 16, bw, bh, _stkC(STK_UI.blue), 'CLOSE', 'close');
    },

    _cell: function (sk, x, y, w, h) {
        var owned = STKProfile.owns(sk.id);
        var sel = (STKProfile.selected() === sk.id);
        var afford = STKProfile.coins() >= sk.cost;

        _stkCard(this._dn, x, y, w, h,
                 sel ? STK_UI.cardOk : (owned ? [244, 249, 248, 255] : [234, 239, 238, 255]),
                 12);
        if (sel) {
            this._dn.drawPoly(_stkRoundPts(x, y, w, h, 12), cc.color(0, 0, 0, 0),
                              3, _stkC(STK_UI.green));
        }

        var px2 = Math.min(w - 20, 62);
        try {
            var sp = STKAssets.makeSkin(sk.id, px2);
            sp.setPosition(x + w / 2, y + h - 8 - px2 / 2);
            // Chưa mua thì xám đi. setColor trên cc.Sprite thường chạy thật;
            // đừng đổi sang Scale9Sprite ở đây.
            if (!owned) sp.setColor(cc.color(150, 158, 158));
            this._icons.addChild(sp);
        } catch (ex) {}

        if (!owned) this._icon('lock', x + w - 16, y + h - 16, 16, _stkC(STK_UI.ink2));
        // KHÔNG dùng stk_equipped.png: file trích ra từ bundle gốc là một ô
        // trắng đặc, không có hình gì, dán lên thẻ thành cái vuông trắng vô
        // nghĩa. Dấu tick xanh nói đúng ý "đang dùng" mà lại là ảnh gốc thật.
        if (sel)    this._icon('check', x + 16, y + h - 16, 18, _stkC(STK_UI.green));

        this._label(sk.name, x + w / 2, y + 32, 11,
                    owned ? _stkC(STK_UI.ink) : _stkC(STK_UI.ink2));

        if (sel) {
            this._label('IN USE', x + w / 2, y + 14, 12, _stkC(STK_UI.green));
        } else if (owned) {
            this._label('TAP TO USE', x + w / 2, y + 14, 10, _stkC(STK_UI.blue));
        } else {
            this._icon('diamond', x + w / 2 - 22, y + 14, 14, _stkC(STK_UI.gem));
            this._label('' + sk.cost, x + w / 2 - 8, y + 14, 13,
                        afford ? _stkC(STK_UI.gem) : cc.color(198, 92, 92), 0);
        }
        this._hit.push({ x: x, y: y, w: w, h: h, act: 'pick:' + sk.id });
    },

    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, STK_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
    },
    _icon: function (name, x, y, tw, color) {
        try {
            var sp = STKAssets.makeIcon(name, tw);
            sp.setPosition(x, y);
            if (color) sp.setColor(color);   // icon gốc màu trắng, nền đây sáng
            this._icons.addChild(sp);
        } catch (ex) {}
    },
    _btn: function (x, y, w, h, color, label, act) {
        _stkBtnShape(this._dn, x, y, w, h, color);
        this._label(label, x + w / 2, y + h / 2, 17, cc.color(255, 255, 255));
        this._hit.push({ x: x, y: y - 4, w: w, h: h + 4, act: act });
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Cùng lý do với StackDaily: popup gỡ listener của chính nó
                // giữa lúc listener đang chạy, không chặn cứng là bấm xuyên.
                if (event && event.stopPropagation) event.stopPropagation();
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    _onButton: function (act) {
        if (act === 'close') {
            if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
            this.removeFromParent();
            this._onDone();
            return;
        }
        if (act.indexOf('pick:') === 0) {
            var id = act.slice(5);
            if (STKProfile.owns(id)) {
                STKProfile.selectSkin(id);
            } else if (STKProfile.buySkin(id)) {
                STKProfile.selectSkin(id);
                STKProfile.missionProgress('buy', 1, 'add');
                Analytics.logEvent('stk_buy_skin', 'count');
                StackSoundEngine.playBest();
            } else {
                StackSoundEngine.playCut();   // không đủ coin: một tiếng cụp, không popup
            }
            this._build();
        }
    }
});


/**
 * ── POPUP "CONTINUE?" RIÊNG CỦA STACK (#309) ─────────────────────────
 *
 * VÌ SAO KHÔNG SỬA src/UI/Popups.js. Popup hồi sinh dùng chung nằm trong APK,
 * KHÔNG nằm trong phần CDN của Stack (xem cdn-parts.json: phần này chỉ có bảy
 * file src/jsGames/Stack/* và thư mục res/Stack). Sửa file kia thì phải dựng
 * lại APK và mọi máy đang chạy bản cũ vẫn thấy popup cũ — nên hộp thoại này
 * dựng tại chỗ, bằng đúng bộ nét của sảnh Stack.
 *
 * Bản dùng chung là hộp 300x180, chữ 24/14, hai nút 122x42 cách nhau 16 px, nền
 * hộp là chữ nhật vuông góc. Bản này:
 *
 *   hộp   400x300 bo góc 22, dựng bằng _stkCard nên có bóng đổ như mọi thẻ khác
 *   chữ   CONTINUE? cỡ 42, dòng phụ cỡ 16
 *   nút   170x64, CÁCH NHAU 44 px (bản cũ 16)
 *
 * Bề rộng: 170 * 2 + 44 = 384, vừa trong hộp 400 còn 8 px lề mỗi bên. Đây là
 * lúc người chơi vừa thua và phải chọn nhanh giữa hai việc trái ngược nhau —
 * hai nút to và tách hẳn ra thì không có cú bấm nhầm nào.
 *
 * Hộp BẬT RA bằng scale 0,55 -> 1,04 -> 1,00 (easeBackOut). Node hộp đặt ở giữa
 * màn và mọi thứ bên trong vẽ theo toạ độ ĐỊA PHƯƠNG quanh gốc: phóng một node
 * là phóng quanh vị trí của nó, vẽ toạ độ tuyệt đối vào rồi phóng thì cả hộp
 * trượt về góc màn.
 *
 * Icon nút WATCH là ẢNH GỐC stk_ad.png (cuộn phim + tam giác PLAY) chứ không vẽ
 * tay như bản dùng chung — bản kia phải vẽ tay vì nó phục vụ ba game mà ảnh chỉ
 * có trong gói Galaxy Wing; ở đây ảnh đã nằm sẵn trong res/Stack.
 *
 * KHÔNG gọi cc.director.pause(), y như bản dùng chung: CasualAds canh giờ chờ
 * quảng cáo bằng setTimeout, mà setTimeout treo trên scheduler của director.
 * Pause là đồng hồ ấy đứng luôn và người chơi kẹt vĩnh viễn.
 */
function stkRevivePopup(layer, onYes, onNo) {
    var W = layer._W, H = layer._H;

    var popup = new cc.Node();
    layer.addChild(popup, 200);

    var scrim = new cc.DrawNode();
    scrim.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 170));
    popup.addChild(scrim, 0);

    var box = new cc.Node();
    box.setPosition(W / 2, H / 2);
    popup.addChild(box, 1);

    var PW = 400, PH = 300;
    var dn = new cc.DrawNode();
    box.addChild(dn, 0);
    _stkCard(dn, -PW / 2, -PH / 2, PW, PH, [252, 255, 253, 252], 22);

    function _lbl(str, x, y, size, color) {
        var t = new ccui.Text(str, STK_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        t.setColor(color);
        box.addChild(t, 2);
        return t;
    }

    _lbl('CONTINUE?', 0, PH / 2 - 52, 42, _stkC(STK_UI.ink));
    _lbl('WATCH A VIDEO TO SAVE YOUR TOWER', 0, PH / 2 - 100, 16, _stkC(STK_UI.ink2));

    // Điểm đang có: lý do để bấm WATCH. Bản dùng chung không in nó vì nó không
    // biết game nào đang gọi.
    var sc = (layer._score !== undefined && layer._score !== null) ? layer._score : null;
    if (sc !== null) {
        _lbl('SCORE ' + sc, 0, 6, 30, _stkC(STK_UI.gem));
    }

    var BW = 170, BH = 64, GAP = 44;
    var by = -PH / 2 + 34;
    var yesX = -(GAP / 2) - BW, noX = GAP / 2;

    _stkBtnShape(dn, yesX, by, BW, BH, _stkC(STK_UI.green));
    _stkBtnShape(dn, noX, by, BW, BH, _stkC(STK_UI.blue));

    // Cụm [icon][chữ] canh giữa THEO CẢ CỤM trong nút WATCH, đúng cách bản dùng
    // chung làm: canh chữ vào giữa rồi lắp icon vào mép trái là cụm lệch phải.
    // ccui.Text trên JSB có lúc trả bề rộng 0 ngay sau khi dựng nên có đường ước
    // lượng 0,62 * cỡ chữ mỗi ký tự dự phòng.
    var IW = 26, IGAP = 10;
    var yesLbl = new ccui.Text('WATCH', STK_FONT, 22);
    yesLbl.setAnchorPoint(cc.p(0.5, 0.5));
    yesLbl.setColor(cc.color(255, 255, 255));
    box.addChild(yesLbl, 2);
    var tw = yesLbl.getContentSize().width;
    if (!(tw > 0)) tw = Math.round(5 * 22 * 0.62);
    var total = IW + IGAP + tw;
    var left = yesX + BW / 2 - total / 2;
    yesLbl.setPosition(left + IW + IGAP + tw / 2, by + BH / 2);
    try {
        var icon = STKAssets.makeIcon('ad', IW);
        icon.setPosition(left + IW / 2, by + BH / 2);
        box.addChild(icon, 2);
    } catch (ex) { /* thiếu ảnh thì còn mỗi chữ, nút vẫn bấm được */ }

    _lbl('GIVE UP', noX + BW / 2, by + BH / 2, 22, cc.color(255, 255, 255));

    box.setScale(0.55);
    box.runAction(cc.sequence(
        cc.scaleTo(0.13, 1.04).easing(cc.easeOut(2)),
        cc.scaleTo(0.10, 1.00).easing(cc.easeBackOut())));

    // Vùng chạm tính theo toạ độ MÀN (box đứng giữa màn, tỉ lệ 1 sau khi bật
    // xong): cộng tâm màn vào toạ độ địa phương. Cộng thêm 4 px gờ dưới nút.
    var hit = [
        { x: W / 2 + yesX, y: H / 2 + by - 4, w: BW, h: BH + 4, yes: true },
        { x: W / 2 + noX,  y: H / 2 + by - 4, w: BW, h: BH + 4, yes: false }
    ];

    var answered = false;
    var listener = null;
    // Cửa sổ ĐIẾC 500 ms: người chơi vừa liên tục chạm để thả khối, popup bật ra
    // đúng lúc ngón tay đang xuống thì cú chạm thừa ấy bấm trúng nút. Giữ đúng
    // con số của bản dùng chung.
    var born = Date.now();

    function close(yes) {
        if (answered) return;
        if (Date.now() - born < 500) return;
        answered = true;
        if (listener) { cc.eventManager.removeListener(listener); listener = null; }
        popup.removeFromParent();
        if (yes) { if (onYes) onYes(); } else if (onNo) onNo(); 
    }

    listener = cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            // stopPropagation chứ không chỉ swallowTouches: popup gỡ listener của
            // chính nó giữa lúc listener đang chạy, không chặn cứng là cú bấm
            // xuyên xuống trúng vùng "chạm đâu cũng chơi" của bàn chơi.
            if (event && event.stopPropagation) event.stopPropagation();
            var loc = touch.getLocation();
            for (var i = 0; i < hit.length; i++) {
                var b = hit[i];
                if (loc.x >= b.x && loc.x <= b.x + b.w &&
                    loc.y >= b.y && loc.y <= b.y + b.h) { close(b.yes); return true; }
            }
            return true;
        }
    });
    cc.eventManager.addListener(listener, popup);
}
