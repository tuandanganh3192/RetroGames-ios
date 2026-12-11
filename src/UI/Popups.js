var PopupForceUpdate = BasePopup.extend({
    ctor: function (forceUpdateContent, forceUpdateUrl) {

        this.btnOk = null;
        this.lbContent = null;

        this.forceUpdateContent = forceUpdateContent;
        this.forceUpdateUrl = forceUpdateUrl;
        this._super("res/PopupForceUpdate.json");
        this.setDestroyWhenTouchOutOfBoundingBox(false);

        this.initGui();
    },

    initGui: function () {
        this.lbContent.setString(this.forceUpdateContent);
    },

    onTouchUIEndEvent: function (sender) {
        switch (sender) {
            case this.btnOk:
                cc.sys.openURL(this.forceUpdateUrl);
                break;
        }
    }
});

var PopupNewGame = BasePopup.extend({
    ctor: function (texture, gameData) {
        this.lbName = null;
        this.banner = null;
        this.btnBanner = null;
        this.btnPlay = null;
        this.btnClose = null;
        this.gameData = null;
        this._super("res/PopupNewGame.json");
        this.initGui(texture, gameData);
        this.setDestroyWhenTouchOutOfBoundingBox(false);
    },

    initGui: function (texture, gameData) {
        Analytics.logEvent("show_new_game", "count");
        this.gameData = gameData;
        this.lbName.setString(gameData.name);
        this.banner.setTexture(texture);

        //this.banner.setScale(this.banner.getScale() - 0.02);
        //this.banner.runAction(cc.sequence(
        //    cc.scaleBy(0.5, 1.02),
        //    cc.scaleBy(0.5, 0.98)
        //).repeatForever());
    },

    onTouchUIEndEvent: function (sender) {
        switch (sender) {
            case this.btnPlay:
            case this.btnBanner:
                Analytics.logEvent("click_new_game", "count");
                cc.sys.openURL(this.gameData.downloadUrl);
                this.destroy();
                break;
            case this.btnClose:
                this.destroy();
                break;
        }
    }
});

var PopupRateApp = BasePopup.extend({
    ctor: function (forceUpdateContent, forceUpdateUrl) {
        this.btnOk = null;
        this.btnClose = null;
        this._super("res/PopupRateApp.json");
        this.initGui();
        this.setDestroyWhenTouchOutOfBoundingBox(false);
    },

    initGui: function () {
    },

    onTouchUIEndEvent: function (sender) {
        switch (sender) {
            case this.btnOk:
                this.destroy();
                NativeUtils.rateApp();
                CacheUtils.setBoolFromKey(CacheKey.RATE_APP, true);
                break;
            case this.btnClose:
                this.destroy();
                break;
        }
    }
});

/**
 * Khối bo góc ĐẶC, vẽ bằng ba mảng chữ nhật cộng bốn chấm tròn ở góc.
 *
 * Vì sao không dùng ảnh khung 9-slice: mấy ảnh khung có sẵn trong res đều có cửa sổ
 * trong suốt ở giữa (Khung_xanh/xam/vang), kéo giãn ra là rách — đã trả giá một lần
 * rồi. Vì sao không dùng `drawSolidPoly`: JSB KHÔNG có hàm đó. Và vì sao `drawDot`
 * chứ không phải `drawCircle`: `drawCircle` nhận BẢY tham số và ô thứ sáu là độ dày
 * nét chứ không phải màu — truyền màu vào đó là NaN rồi ném lỗi câm giữa ctor.
 *
 * `drawDot(tâm, bán kính, màu)` chỉ ba tham số, không lẫn được, và vẽ ra hình tròn ĐẶC.
 */
function _solidRound(dn, x, y, w, h, r, color) {
    if (r > w / 2) r = w / 2;
    if (r > h / 2) r = h / 2;
    if (r <= 0) {
        dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), color);
        return;
    }
    // Thân giữa (đủ chiều cao) + hai má trái/phải (thấp hơn đúng 2r).
    dn.drawSolidRect(cc.p(x + r, y), cc.p(x + w - r, y + h), color);
    dn.drawSolidRect(cc.p(x, y + r), cc.p(x + r, y + h - r), color);
    dn.drawSolidRect(cc.p(x + w - r, y + r), cc.p(x + w, y + h - r), color);
    dn.drawDot(cc.p(x + r, y + r), r, color);
    dn.drawDot(cc.p(x + w - r, y + r), r, color);
    dn.drawDot(cc.p(x + r, y + h - r), r, color);
    dn.drawDot(cc.p(x + w - r, y + h - r), r, color);
}

/**
 * Popup hỏi Yes/No dựng hoàn toàn bằng mã, không có file .json đi kèm.
 *
 * Ba popup trên kia đều nạp layout từ `res/Popup*.json` — file do Cocos Studio xuất ra,
 * không sửa tay được. Popup này cần một dòng chữ thay đổi theo tên game nên tự dựng
 * nhanh hơn nhiều so với việc dựng thêm một file layout nữa. `BaseGui.initJson` bỏ qua
 * bước nạp khi không truyền tham số và tự tạo `_rootNode` rỗng, nên đường này được hỗ
 * trợ sẵn.
 *
 * BẢN VẼ LẠI (task #390). Ba thứ đổi, mỗi thứ vì một lý do đo được:
 *
 *   1. FONT. Trước dùng `res.FONT_GAME` (font_8bit). Đây là popup của LƯỚI GAME, mà
 *      dòng tên game trong lưới đã bỏ font điểm ảnh từ lâu để chuyển sang
 *      `res.FONT_MENU_NAME` (Inter SemiBold) — chính vì font điểm ảnh khó đọc. Popup
 *      bật ra ngay trên lưới đó mà lại một kiểu chữ khác thì nhìn như của app khác;
 *      tệ hơn, dòng phụ CHÍNH LÀ tên game vừa hiện dưới ô, hai chỗ phải cùng nét.
 *
 *   2. CỠ CHỮ. Hai font khai cùng "cỡ" nhưng ra hai chiều cao chữ hoa khác hẳn:
 *      font_8bit 0.50 em, Inter 0.73 em (xem GUIs.js NAME_FONT_SIZE). Nên cỡ mới
 *      không so được thẳng với cỡ cũ, phải so chiều cao chữ hoa thật:
 *        tiêu đề  cũ 52 x 0.50 = 26.0  →  mới 60 x 0.73 = 43.8  (+68%)
 *        dòng phụ cũ 34 x 0.50 = 17.0  →  mới 42 x 0.73 = 30.7  (+80%)
 *        chữ nút  cũ 34 x 0.50 = 17.0  →  mới 44 x 0.73 = 32.1  (+89%)
 *      Hộp phải nở theo, nếu không chữ chạm viền.
 *
 *   3. NÚT TỰ VẼ, HAI MÀU. Trước là hai `fr.Button` cùng một ảnh `btn1.png` xanh —
 *      hai nút giống hệt nhau, khác mỗi ba chữ cái, trong một popup mà bấm nhầm là
 *      mất lượt tải dở. Nay YES (huỷ, không lấy lại được) là khối ĐỎ, NO (giữ lại)
 *      là khối XANH trung tính, lấy đúng cặp `danger`/`neutral` mà popup rời game của
 *      15 game casual đã dùng — cùng một quy ước màu trong cả app.
 *
 * @param title    dòng câu hỏi, ví dụ "CANCEL DOWNLOAD?"
 * @param subtitle dòng phụ nhỏ hơn (tên game), có thể để trống
 * @param onYes    gọi khi người dùng chọn YES, sau khi popup đã đóng
 */
var PopupConfirm = BasePopup.extend({

    PANEL_WIDTH: 1000,
    PANEL_HEIGHT: 520,
    PANEL_RADIUS: 28,
    PANEL_BORDER: 6,

    TITLE_FONT_SIZE: 60,
    SUBTITLE_FONT_SIZE: 58,
    BUTTON_FONT_SIZE: 44,

    // 380x130 thay cho ảnh btn1.png cũ (~260x70). Ô chạm to lên là mục đích chính:
    // hai nút cách nhau BUTTON_GAP đúng bằng bề rộng một ngón cái, nên trượt tay
    // không rơi sang nút kia.
    BUTTON_WIDTH: 380,
    BUTTON_HEIGHT: 130,
    BUTTON_RADIUS: 26,
    BUTTON_BORDER: 4,
    BUTTON_GAP: 80,

    // Man toi phia sau: BaseGui mac dinh 230/255 (gan den kit). Popup nay chi
    // hoi mot cau, nguoi choi van muon thay o game dang tai phia sau, nen mo hon.
    FOG_ALPHA: 140,

    ctor: function (title, subtitle, onYes) {
        this._super();
        this.onYes = onYes;
        if (this.fogLayer) this.fogLayer.setOpacity(this.FOG_ALPHA);
        // Chạm ra ngoài = KHÔNG huỷ. Đây là lựa chọn phá hoại (mất cả lượt tải dở), nên
        // bắt người dùng chọn hẳn một trong hai nút.
        this.setDestroyWhenTouchOutOfBoundingBox(false);
        this.initGui(title, subtitle);
    },

    initGui: function (title, subtitle) {
        // Cùng font với dòng tên game dưới mỗi ô bìa ở lưới — xem ghi chú lý do 1 trên kia.
        var FONT = res.FONT_MENU_NAME;

        var cx = cc.winSize.width / 2;
        var cy = cc.winSize.height / 2;

        // Kẹp theo màn hình. Lưới game chạy dọc (bề ngang 1920) nên bình thường không
        // chạm trần, nhưng popup này cũng có thể bật lúc máy đang nằm ngang — khi đó
        // chiều cao chỉ còn 1080, mà hộp 520 + viền vẫn phải nằm gọn trong đó.
        var panelW = Math.min(this.PANEL_WIDTH, cc.winSize.width - 80);
        var panelH = Math.min(this.PANEL_HEIGHT, cc.winSize.height - 80);
        var hw = panelW / 2;
        var hh = panelH / 2;
        var b = this.PANEL_BORDER;

        // Khối bo góc ĐẶC: viền trắng vẽ trước, ruột tím sẫm vẽ đè lên và thụt vào
        // đúng bề dày viền. Ruột lấy cùng màu với thanh tiến độ trên ô game
        // (GUIs.js buildDownloadPanel) để popup và ô game trông cùng một bộ.
        var panel = new cc.DrawNode();
        _solidRound(panel, cx - hw - b, cy - hh - b, panelW + b * 2, panelH + b * 2,
            this.PANEL_RADIUS + b, cc.color(255, 255, 255));
        _solidRound(panel, cx - hw, cy - hh, panelW, panelH,
            this.PANEL_RADIUS, cc.color(26, 24, 40));
        this.addChild(panel);

        var maxTextWidth = panelW - 100;

        var lbTitle = new ccui.Text(title, FONT, this.TITLE_FONT_SIZE);
        lbTitle.setColor(cc.color(255, 214, 0));
        lbTitle.setAnchorPoint(0.5, 0.5);
        lbTitle.setPosition(cx, cy + hh - 110);
        this._shrinkToWidth(lbTitle, maxTextWidth);
        this.addChild(lbTitle);

        if (subtitle) {
            var lbSubtitle = new ccui.Text(subtitle, FONT, this.SUBTITLE_FONT_SIZE);
            lbSubtitle.setColor(cc.color(255, 255, 255));
            lbSubtitle.setAnchorPoint(0.5, 0.5);
            lbSubtitle.setPosition(cx, cy + hh - 230);
            // Tên game dài hơn khung thì thu lại cho vừa, đừng để chữ tràn ra ngoài viền.
            this._shrinkToWidth(lbSubtitle, maxTextWidth);
            this.addChild(lbSubtitle);
        }

        var buttonY = cy - hh + this.BUTTON_HEIGHT / 2 + 45;
        var dx = (this.BUTTON_WIDTH + this.BUTTON_GAP) / 2;

        // YES = huỷ lượt tải = một chiều, không lấy lại được → khối ĐỎ.
        // NO  = giữ nguyên, không mất gì                     → khối XANH trung tính.
        this.btnYes = this.addButton("YES", cx - dx, buttonY, FONT,
            POPUP_THEME_DEFAULT.danger, POPUP_THEME_DEFAULT.dangerEdge,
            POPUP_THEME_DEFAULT.dangerInk);
        this.btnNo = this.addButton("NO", cx + dx, buttonY, FONT,
            POPUP_THEME_DEFAULT.neutral, POPUP_THEME_DEFAULT.neutralEdge,
            POPUP_THEME_DEFAULT.neutralInk);
    },

    /** Chữ dài hơn ô thì thu nhỏ cả nhãn cho vừa, đừng để tràn ra ngoài viền. */
    _shrinkToWidth: function (label, maxWidth) {
        var w = label.getContentSize().width;
        if (w > maxWidth && w > 0) {
            label.setScale(maxWidth / w);
        }
    },

    /**
     * Một nút TỰ VẼ: không dùng `fr.Button` và cũng không dùng ảnh nút xanh chung nữa.
     *
     * Cây node cố ý tách làm hai tầng:
     *   `button` — chỉ để đo cú chạm, KHÔNG bao giờ bị đổi tỉ lệ.
     *   `visual` — mảng màu + chữ, đây mới là thứ co lại lúc ngón tay nhấn xuống.
     * Gộp một tầng thì lúc thả tay phải quy đổi toạ độ trên một node đang scale 0.94,
     * nghĩa là mép nút lúc thả không trùng mép nút lúc bấm — bấm sát mép sẽ trượt.
     */
    addButton: function (label, x, y, font, fill, edge, ink) {
        var w = this.BUTTON_WIDTH;
        var h = this.BUTTON_HEIGHT;
        var eb = this.BUTTON_BORDER;
        var self = this;

        var button = new cc.Node();
        button.setContentSize(w, h);
        button.setAnchorPoint(0.5, 0.5);
        button.setPosition(x, y);
        this.addChild(button);

        var visual = new cc.Node();
        visual.setPosition(w / 2, h / 2);
        button.addChild(visual);

        var dn = new cc.DrawNode();
        // Viền vẽ ĐẶC (alpha 255) chứ không lấy alpha 210 của bảng màu: nút ở đây to hơn
        // nút của popup casual gấp ba, mà viền mờ trên nền tím sẫm thì ở cỡ đó nhìn ra
        // ngay là một đường xỉn chứ không phải một cái mép.
        _solidRound(dn, -w / 2, -h / 2, w, h, this.BUTTON_RADIUS, _pc(edge, 255));
        _solidRound(dn, -w / 2 + eb, -h / 2 + eb, w - eb * 2, h - eb * 2,
            this.BUTTON_RADIUS - eb, _pc(fill, 255));
        visual.addChild(dn);

        var text = new ccui.Text(label, font, this.BUTTON_FONT_SIZE);
        text.setColor(_pc(ink));
        // Truyền `font` vào tham số thứ năm là bắt buộc: bù quang học 20% chỉ đúng với
        // font_8bit. Inter đã có tâm hộp trùng tâm nét chữ, bù thêm là chữ đội lên khỏi
        // tâm nút — xem UIUtils.setOpticalCenter.
        UIUtils.setOpticalCenter(text, 0, 0, this.BUTTON_FONT_SIZE, font);
        visual.addChild(text);

        var rect = cc.rect(0, 0, w, h);
        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                var target = event.getCurrentTarget();
                if (!cc.rectContainsPoint(rect, target.convertToNodeSpace(touch.getLocation()))) {
                    return false;
                }
                visual.setScale(0.94);
                return true;
            },
            onTouchMoved: function () {
            },
            onTouchEnded: function (touch, event) {
                var target = event.getCurrentTarget();
                var inside = cc.rectContainsPoint(rect,
                    target.convertToNodeSpace(touch.getLocation()));
                visual.setScale(1);
                _stop(event);
                if (inside) {
                    self.onButtonClicked(label);
                }
            },
            onTouchCancelled: function () {
                visual.setScale(1);
            }
        });
        cc.eventManager.addListener(listener, button);

        return button;
    },

    onButtonClicked: function (label) {
        this.destroy();
        if (label === "YES" && this.onYes) {
            this.onYes();
        }
    },

    onKeyBackClicked: function () {
        this.destroy();
    }
});

// ---------------------------------------------------------------------------
// _stop — chặn cú chạm chạy tiếp xuống lớp dưới, dùng cho MỌI popup ở file này.
//
// `swallowTouches: true` một mình là KHÔNG đủ khi handler tự gỡ mình đi trong lúc
// đang chạy — mà popup nào cũng thế: bấm nút xong là removeChild(popup), kéo theo
// listener gắn trên node đó bị huỷ đăng ký. cocos2d-x 3.17 kiểm
// `isClaimed && listener->_isRegistered && listener->_needSwallow` mới nuốt, nên
// cờ _isRegistered vừa hạ là nhánh nuốt bị bỏ qua và cú chạm chảy tiếp xuống
// listener của màn phía dưới.
//
// Đã thấy trên máy: bấm NO ở "EXIT GAME?" của Sảnh Galaxy Wing thì popup đóng
// đúng, nhưng cùng ngón tay đó bấm xuyên trúng nút UPGRADES nằm ngay dưới, người
// chơi bị quăng thẳng vào màn nâng cấp.
//
// stopPropagation() thì thoát được: dispatcher kiểm `event->isStopped()` TRƯỚC
// nhánh swallow kia, nên không dính cờ _isRegistered. Nó cũng không đụng tới
// scheduler, tức là chạy được cả lúc director đang pause (popup thoát có pause).
// ---------------------------------------------------------------------------
function _stop(event) {
    if (event && event.stopPropagation) event.stopPropagation();
}

// ---------------------------------------------------------------------------
// Bảng màu popup.
//
// Hai popup ở file này dùng chung cho MỌI game casual, nên bộ màu của chúng —
// hộp xanh navy, viền xanh phát sáng, tiêu đề vàng — được chọn theo Galaxy Wing,
// game đầu tiên gọi tới. Với 7x7 thì đó là một cú chọi: cả game là mặt phẳng
// gần trắng theo lối Metro, popup bật ra là một mảng neon tối của game khác.
//
// Nên game được quyền đặt layer._popupTheme (từng khoá một, thiếu khoá nào thì
// rơi về mặc định) thay vì mỗi game tự viết lại popup — chỗ nuốt touch, cửa sổ
// điếc nửa giây, cái bẫy pause/setTimeout đều là kiến thức đắt, không nhân bản.
//
// Màu viết dạng [r,g,b,a] chứ không phải cc.color: file này nạp trước khi có
// director ở vài đường boot, mà cc.color lúc đó chưa chắc đã sẵn sàng.
// ---------------------------------------------------------------------------
var POPUP_THEME_DEFAULT = {
    scrim:   [  0,   0,   0, 170],
    panel:   [ 20,  20,  45, 255],
    border:  [100, 160, 255, 230],
    borderW: 2,
    // Viền NÚT tách riêng khỏi viền hộp: giao diện phẳng vẫn cần mép cho cái hộp
    // (để hộp tách khỏi nền cùng tông) nhưng không cần mép cho nút — nút đã là
    // khối màu đặc nằm trên nền nhạt, thêm viền là thành nút bấm của thập niên 90.
    btnBorderW: 1.5,
    title:   [255, 255, 100],
    sub:     [190, 205, 245],
    // Popup hồi sinh: WATCH / GIVE UP.
    yes:     [ 40, 140,  70, 235],
    yesEdge: [120, 240, 150, 210],
    yesInk:  [255, 255, 255],
    no:      [ 50,  55,  90, 235],
    noEdge:  [130, 145, 200, 210],
    noInk:   [230, 235, 255],
    noIcon:  [215, 225, 255],
    // Popup rời game: YES (đi, một chiều) / NO (ở lại). Khoá riêng chứ không dùng
    // chung yes/no ở trên vì hai popup gán nghĩa NGƯỢC nhau: ở đây nút bấm vào là
    // mất, còn ở kia nút bấm vào là được.
    danger:     [170,  40,  40, 235],
    dangerEdge: [255, 110, 110, 210],
    dangerInk:  [255, 255, 255],
    neutral:     [ 40,  90, 170, 235],
    neutralEdge: [110, 180, 255, 210],
    neutralInk:  [255, 255, 255],

    // ── Cỡ hình của popup CONTINUE? ──────────────────────────────────────────
    //
    // Tách thành khoá riêng (tiền tố `rev`) chứ KHÔNG dùng chung với popup rời
    // game: hai popup bật ra ở hai tâm trạng khác nhau. Popup rời game là một câu
    // hỏi hành chính, đọc xong là xong; popup này thì người chơi vừa thua, đang
    // nhìn nó để quyết có đổi 30 giây quảng cáo lấy ván chơi hay không — nên game
    // nào muốn nó to hơn thì được to riêng nó, không kéo theo cái kia.
    //
    // Mặc định KHÔNG còn là bộ số cũ (300x180, tiêu đề 24, nút 122x42 chữ 18).
    // Bộ đó bé tới mức trên máy thật hộp chỉ chiếm hơn nửa bề ngang màn dọc và
    // dòng "WATCH A VIDEO TO REVIVE" ở cỡ 14 gần như không đọc nổi — đã phải sửa
    // riêng cho Flappy Bird một lần, rồi mọi game còn lại vẫn bé y nguyên. Nên
    // lần này nâng ở MẶC ĐỊNH: một chỗ sửa, cả 15 game nhận.
    //
    // Cỡ lấy hơi lớn hơn bản Flappy Bird (420x250) vì popup này là chỗ người chơi
    // vừa thua, chỉ nhìn nó hai giây rồi quyết — chữ phải đọc được từ khoảng cách
    // cầm điện thoại bình thường, không phải soi.
    revDlgW:     430,
    revDlgH:     270,
    revTitleSz:   36,
    revSubSz:     20,
    revBtnW:     186,
    revBtnH:      66,
    revBtnSz:     26,
    // Hệ số phóng RIÊNG cho hai icon vẽ tay (khung phim WATCH, dấu X GIVE UP).
    // Phóng theo nút chứ không để nguyên: nút to ra mà icon giữ nguyên thì nó
    // teo lại thành một hạt bụi cạnh dòng chữ, đọc không ra là hình gì nữa.
    revIconK:    1.5,

    // ── Nút "< BACK" góc trên trái (xem _addBackButton) ──────────────────────
    //
    // Mặc định: mảng chữ nhật xanh sẫm + viền, chữ 16, ô 90x34 — đúng bản cũ.
    //
    // Game nào có nền tự nó đã đủ tương phản (Flappy Bird: trời một màu phẳng)
    // thì hạ backBg xuống alpha 0 và backEdgeW xuống 0 để còn mỗi chữ. Khi đó
    // PHẢI bật backOutlineW: bỏ mảng nền đi là bỏ luôn thứ giữ cho chữ trắng đọc
    // được, mà nền trời sáng thì chữ trắng trơn gần như tàng hình.
    backBg:      [ 30,  30,  50, 210],
    backEdge:    [180, 200, 255, 200],
    backEdgeW:   1.5,
    backInk:     [255, 255, 255],
    backOutline: [ 58,  46,  46, 255],
    backOutlineW:  0,
    backSz:       16,
    // Ô CHẠM, không phải ô chữ. Chữ luôn canh giữa ô này, nhưng ô được phép rộng
    // hơn chữ — ngón tay cái không bấm chính xác tới từng điểm ảnh.
    backW:        90,
    backH:        34
};

function _popupTheme(layer) {
    var src = layer._popupTheme;
    if (!src) return POPUP_THEME_DEFAULT;
    var out = {};
    for (var k in POPUP_THEME_DEFAULT) {
        out[k] = (src[k] !== undefined && src[k] !== null) ? src[k] : POPUP_THEME_DEFAULT[k];
    }
    return out;
}

/** [r,g,b] hoặc [r,g,b,a] -> cc.color. Thiếu alpha thì đặc. */
function _pc(a, alphaOverride) {
    return cc.color(a[0], a[1], a[2],
                    alphaOverride !== undefined ? alphaOverride
                                                : (a.length > 3 ? a[3] : 255));
}

/**
 * Viền hộp/nút. Rộng 0 thì KHÔNG vẽ gì cả — giao diện phẳng kiểu Metro không có
 * viền, mà drawPoly với width 0 vẫn để lại một vệt răng cưa mảnh.
 */
function _pborder(dn, x, y, w, h, col, wide) {
    if (!(wide > 0)) return;
    dn.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
                cc.color(0, 0, 0, 0), wide, _pc(col));
}

// ---------------------------------------------------------------------------
// _showExitPopup — hiện popup hỏi xác nhận thoát game
// ---------------------------------------------------------------------------
function _showExitPopup(layer) {
    var W = layer._W, H = layer._H;
    // Mỗi game có thể chỉ định font riêng qua layer._uiFont (vd Galaxy Wing dùng
    // Orbitron); không đặt thì rơi về font 8-bit chung của app.
    var FONT = layer._uiFont || res.FONT_GAME;
    var PT = _popupTheme(layer);

    var popup = new cc.Node();
    popup.setPosition(0, 0);
    layer.addChild(popup, 200);

    // Tạm dừng game ngay lập tức
    cc.director.pause();

    // Nền mờ toàn màn hình — hiện ngay, không animation
    var overlay = new cc.DrawNode();
    overlay.drawSolidRect(cc.p(0, 0), cc.p(W, H), _pc(PT.scrim));
    popup.addChild(overlay, 0);

    // Hộp dialog.
    //
    // 360x210 chứ không phải 300x160 như bản đầu: ở cỡ cũ, trên máy thật hộp chỉ
    // chiếm hơn nửa bề ngang màn dọc, hai nút 100x40 nằm cách nhau 24 điểm — bé
    // và sát tới mức ngón cái dễ bấm nhầm YES khi định bấm NO, mà YES là cú
    // KHÔNG quay lại được (rời hẳn game). Nới hộp để nới được nút và khe giữa.
    // Chặn trên theo W: game chạy ngang (danh sách game) có W lớn nên không sao,
    // nhưng máy dọc hẹp thì hộp phải chừa mép, không được tràn ra ngoài màn.
    var dlgW = Math.min(360, W - 40), dlgH = 210;
    var dlgX = (W - dlgW) / 2, dlgY = (H - dlgH) / 2;
    var dlg = new cc.DrawNode();
    // Nền hộp phải ĐẶC (alpha 255). Ở 245 thì chữ của chính màn chơi nằm dưới vẫn
    // hằn lên mờ mờ — trên Stack nó thành một dòng ma ngay dưới "BACK TO THE
    // GAME LIST", đọc như popup bị lỗi chữ. Cái mờ đã có lớp phủ đen lo rồi.
    dlg.drawSolidRect(cc.p(dlgX, dlgY), cc.p(dlgX + dlgW, dlgY + dlgH), _pc(PT.panel, 255));
    _pborder(dlg, dlgX, dlgY, dlgW, dlgH, PT.border, PT.borderW);
    popup.addChild(dlg, 1);

    // Tiêu đề.
    //
    // KHÔNG dùng "EXIT GAME?" nữa: nút YES gọi GameUtils.backToMainScene(), tức là
    // quay về danh sách game trong chính app này - không hề thoát app, cũng không
    // hề mất tiến độ đã lưu. Chữ "EXIT GAME" nói đúng cái người chơi sợ nhất, nên
    // gặp nó là họ dừng lại đoán xem bấm vào có mất gì không. Nói thẳng đích đến,
    // và thêm một dòng nhỏ hứa rằng tiến độ còn nguyên.
    var title = new ccui.Text('LEAVE GAME?', FONT, 27);
    title.setAnchorPoint(cc.p(0.5, 0.5));
    title.setPosition(cc.p(W / 2, dlgY + dlgH - 52));
    title.setColor(_pc(PT.title));
    popup.addChild(title, 2);

    var sub = new ccui.Text('BACK TO THE GAME LIST', FONT, 13);
    sub.setAnchorPoint(cc.p(0.5, 0.5));
    sub.setPosition(cc.p(W / 2, dlgY + dlgH - 92));
    sub.setColor(_pc(PT.sub));
    popup.addChild(sub, 2);

    // Toạ độ 2 nút. Khe giữa 22 mỗi bên (tổng 44) thay cho 12: YES là cú đi một
    // chiều, phải khó bấm nhầm. Nút cũng cao thêm 14 điểm cho vừa đầu ngón tay.
    var btnW = Math.min(132, (dlgW - 88) / 2), btnH = 54, btnY = dlgY + 30;
    var yesX = W / 2 - btnW - 22;
    var noX  = W / 2 + 22;

    // Nút YES
    var yesDn = new cc.DrawNode();
    yesDn.drawSolidRect(cc.p(yesX, btnY), cc.p(yesX+btnW, btnY+btnH), _pc(PT.danger));
    _pborder(yesDn, yesX, btnY, btnW, btnH, PT.dangerEdge, PT.btnBorderW);
    popup.addChild(yesDn, 2);
    var yesLbl = new ccui.Text('YES', FONT, 24);
    UIUtils.setOpticalCenter(yesLbl, yesX + btnW / 2, btnY + btnH / 2, 24, FONT);
    yesLbl.setColor(_pc(PT.dangerInk));
    popup.addChild(yesLbl, 3);

    // Nút NO
    var noDn = new cc.DrawNode();
    noDn.drawSolidRect(cc.p(noX, btnY), cc.p(noX+btnW, btnY+btnH), _pc(PT.neutral));
    _pborder(noDn, noX, btnY, btnW, btnH, PT.neutralEdge, PT.btnBorderW);
    popup.addChild(noDn, 2);
    var noLbl = new ccui.Text('NO', FONT, 24);
    UIUtils.setOpticalCenter(noLbl, noX + btnW / 2, btnY + btnH / 2, 24, FONT);
    noLbl.setColor(_pc(PT.neutralInk));
    popup.addChild(noLbl, 3);

    // Hàm đóng popup và resume game
    function closePopup() {
        layer.removeChild(popup);
        cc.director.resume();
    }

    // Touch listener — nuốt mọi touch trong khi popup mở
    var popListener = cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            var loc = touch.getLocation();
            if (loc.x >= yesX && loc.x <= yesX+btnW && loc.y >= btnY && loc.y <= btnY+btnH) {
                // YES: resume trước khi chuyển scene
                cc.director.resume();
                GameUtils.backToMainScene();
            } else if (loc.x >= noX && loc.x <= noX+btnW && loc.y >= btnY && loc.y <= btnY+btnH) {
                closePopup();
            } else if (loc.x < dlgX || loc.x > dlgX+dlgW || loc.y < dlgY || loc.y > dlgY+dlgH) {
                // Click ra ngoài hộp dialog → đóng popup
                closePopup();
            }
            _stop(event);
            return true;
        }
    });
    cc.eventManager.addListener(popListener, popup);
}

// ---------------------------------------------------------------------------
// _showRevivePopup — hỏi "xem quảng cáo để chơi tiếp?"
//
// Dùng lại đúng bộ nét của _showExitPopup: cùng hộp, cùng cỡ nút, cùng cách nuốt
// touch. Người chơi vừa thua đang cay; đây không phải chỗ để họ phải học một giao
// diện mới.
//
// KHÔNG gọi cc.director.pause() ở đây, khác _showExitPopup. setTimeout của cocos
// treo trên scheduler của director, mà CasualAds dựa vào setTimeout để canh giờ chờ
// quảng cáo. Pause là đồng hồ đó đứng luôn, quảng cáo không hiện thì kẹt vĩnh viễn.
// Không cần pause thật: game gọi hàm này lúc đã ở trạng thái thua, vòng update của
// nó đã tự đứng.
// ---------------------------------------------------------------------------
function _showRevivePopup(layer, onYes, onNo) {
    var W = layer._W, H = layer._H;
    var FONT = layer._uiFont || res.FONT_GAME;
    var PT = _popupTheme(layer);

    var popup = new cc.Node();
    popup.setPosition(0, 0);
    layer.addChild(popup, 200);

    var overlay = new cc.DrawNode();
    overlay.drawSolidRect(cc.p(0, 0), cc.p(W, H), _pc(PT.scrim));
    popup.addChild(overlay, 0);

    // Cỡ hộp lấy từ bảng màu (khoá revDlgW/revDlgH), mặc định đúng 300x180 như cũ.
    // Vẫn kẹp theo W: game dọc chạy ở bề ngang 500, đặt hụt tay một con số lớn hơn
    // là hộp tràn ra ngoài màn và hai nút bị cắt mất một nửa.
    var dlgW = Math.min(PT.revDlgW, W - 40), dlgH = PT.revDlgH;
    var dlgX = (W - dlgW) / 2, dlgY = (H - dlgH) / 2;
    var dlg = new cc.DrawNode();
    // Nền hộp phải ĐẶC (alpha 255). Ở 245 thì chữ của chính màn chơi nằm dưới vẫn
    // hằn lên mờ mờ — trên Stack nó thành một dòng ma ngay dưới "BACK TO THE
    // GAME LIST", đọc như popup bị lỗi chữ. Cái mờ đã có lớp phủ đen lo rồi.
    dlg.drawSolidRect(cc.p(dlgX, dlgY), cc.p(dlgX + dlgW, dlgY + dlgH), _pc(PT.panel, 255));
    _pborder(dlg, dlgX, dlgY, dlgW, dlgH, PT.border, PT.borderW);
    popup.addChild(dlg, 1);

    // Hai dòng chữ tụt xuống theo CỠ TIÊU ĐỀ, không theo chiều cao hộp: khoảng
    // hở trên đầu một khối chữ là chuyện của chữ. Hộp cao thêm mà khối chữ vẫn
    // dính đúng mép trên như cũ thì chỗ trống dồn hết xuống đáy, nhìn như bố cục
    // bị tụt. k = 1 khi game không đặt gì, tức toạ độ 40/74 y nguyên bản cũ.
    var k = PT.revTitleSz / 24;

    var title = new ccui.Text('CONTINUE?', FONT, PT.revTitleSz);
    title.setAnchorPoint(cc.p(0.5, 0.5));
    title.setPosition(cc.p(W / 2, dlgY + dlgH - 40 * k));
    title.setColor(_pc(PT.title));
    popup.addChild(title, 2);

    var sub = new ccui.Text('WATCH A VIDEO TO REVIVE', FONT, PT.revSubSz);
    sub.setAnchorPoint(cc.p(0.5, 0.5));
    sub.setPosition(cc.p(W / 2, dlgY + dlgH - 74 * k));
    sub.setColor(_pc(PT.sub));
    popup.addChild(sub, 2);

    // Khe 8 điểm giữa hai nút cũng nở theo nút: giữ đúng 8 khi nút to gấp rưỡi
    // thì hai khối màu gần như dính nhau thành một thanh dài, mắt đọc ra một nút.
    // Nút phải kẹp theo HỘP, không chỉ theo khoá cấu hình: hộp đã bị kẹp lại theo
    // bề ngang màn (dòng dlgW ở trên), mà nút thì không — trên máy hẹp, hộp co lại
    // còn hai nút giữ nguyên là chúng thò hẳn ra hai bên thành hộp. Chừa 20 điểm
    // mép mỗi bên và 2 khe giữa.
    var btnW = Math.min(PT.revBtnW, (dlgW - 46) / 2), btnH = PT.revBtnH;
    var btnY = dlgY + Math.round(dlgH * 24 / 180);
    var btnGap = 8 * btnW / 122;
    var yesX = W / 2 - btnW - btnGap;
    var noX  = W / 2 + btnGap;

    // Nhãn + icon đứng thành MỘT KHỐI canh giữa nút, không phải nhãn canh giữa rồi
    // icon lắp bừa vào mép trái. Bề ngang nhãn chỉ biết sau khi dựng ccui.Text, nên
    // dựng nhãn trước, đo, rồi mới chia chỗ cho cả cụm.
    // 18 chứ không 16 nữa: icon WATCH đổi từ một cái tam giác trần sang khung
    // phim có tam giác bên trong, hẹp hơn 18px thì hai dải lỗ băng phim dính
    // vào tam giác thành một cục trắng.
    //
    // Cả hai số nhân với revIconK cùng lúc với icon: chỗ chừa cho icon mà không
    // nở theo icon thì hình vẽ tràn sang đè lên chữ.
    var IK = PT.revIconK;
    var ICON_W = 18 * IK, ICON_GAP = 9 * IK;
    function _layoutIconLabel(lbl, cx, cy, fontSize) {
        var tw = lbl.getContentSize().width;
        var total = ICON_W + ICON_GAP + tw;
        var left = cx - total / 2;
        UIUtils.setOpticalCenter(lbl, left + ICON_W + ICON_GAP + tw / 2, cy, fontSize, FONT);
        return left + ICON_W / 2;   // tâm ngang của icon
    }

    // WATCH màu xanh lá, GIVE UP màu xanh dương nhạt. Đảo màu so với popup thoát là
    // cố ý: ở đó nút đỏ là nút rời game, ở đây nút sáng là nút chơi tiếp.
    var yesDn = new cc.DrawNode();
    yesDn.drawSolidRect(cc.p(yesX, btnY), cc.p(yesX+btnW, btnY+btnH), _pc(PT.yes));
    _pborder(yesDn, yesX, btnY, btnW, btnH, PT.yesEdge, PT.btnBorderW);
    popup.addChild(yesDn, 2);
    var yesLbl = new ccui.Text('WATCH', FONT, PT.revBtnSz);
    yesLbl.setColor(_pc(PT.yesInk));
    popup.addChild(yesLbl, 3);
    var yesIconX = _layoutIconLabel(yesLbl, yesX + btnW / 2, btnY + btnH / 2, PT.revBtnSz);

    // Icon WATCH: KHUNG PHIM có tam giác PLAY bên trong.
    //
    // Tam giác trần thì đúng nghĩa "chạy" nhưng trùng với nút play của mọi thứ
    // khác — người chơi đọc ra "chơi tiếp", không đọc ra "phải xem quảng cáo
    // đã". Khung phim hai dải lỗ là ký hiệu cả làng game casual dùng cho nút
    // đổi video lấy thưởng, nên nhìn là biết mình đang đổi cái gì.
    //
    // Vẽ tay chứ không dùng ảnh: popup này dùng chung cho cả ba game casual,
    // mà ảnh icon chỉ nằm trong gói res của Galaxy Wing — hai game kia mở
    // popup ra là thiếu file.
    //
    // drawPoly chứ không drawSolidPoly: bản JSB này không bind drawSolidPoly,
    // gọi vào là ném lỗi im trong bản release (đã dính một lần bên Two Cars).
    var iconY = btnY + btnH / 2;
    var yesIcon = new cc.DrawNode();
    (function (x, y, s) {
        var iw = 9 * s, ih = 6.8 * s, bar = 2.8 * s;
        var wht = _pc(PT.yesInk, 255);
        // Màu "khoét thủng" lấy ĐÚNG màu nền nút: DrawNode không xoá được pixel,
        // nên phần tối bên trong thực chất là một hình vẽ đè lên, phải trùng màu
        // nền mới ra cảm giác thủng. Lấy từ bảng màu chứ không viết cứng — game
        // đổi màu nút mà quên chỗ này thì icon hiện ra một cục kín đặc.
        var cut = _pc(PT.yes, 255);
        // Mọi số đo dưới đây nhân `s` — kể cả bề dày nét và bán kính lỗ băng phim.
        // Bỏ sót một cái là ở cỡ lớn hình méo đi chứ không chỉ nhỏ hơn: hai dải lỗ
        // giữ nguyên bề dày trong một khung đã nở ra thành hai vệt chỉ mảnh.
        yesIcon.drawSolidRect(cc.p(x - iw, y - ih), cc.p(x + iw, y + ih), wht);
        yesIcon.drawSolidRect(cc.p(x - iw + bar, y - ih + 1.1 * s),
                              cc.p(x + iw - bar, y + ih - 1.1 * s), cut);
        for (var r = -1; r <= 1; r++) {
            var hy = y + r * 4.3 * s;
            yesIcon.drawSolidRect(cc.p(x - iw + 0.9 * s, hy - 1.15 * s),
                                  cc.p(x - iw + bar - 0.9 * s, hy + 1.15 * s), cut);
            yesIcon.drawSolidRect(cc.p(x + iw - bar + 0.9 * s, hy - 1.15 * s),
                                  cc.p(x + iw - 0.9 * s, hy + 1.15 * s), cut);
        }
        yesIcon.drawPoly(
            [cc.p(x - 2.4 * s, y - 3.4 * s), cc.p(x + 3.9 * s, y),
             cc.p(x - 2.4 * s, y + 3.4 * s)],
            wht, s, wht);
    })(yesIconX, iconY, IK);
    popup.addChild(yesIcon, 3);

    var noDn = new cc.DrawNode();
    noDn.drawSolidRect(cc.p(noX, btnY), cc.p(noX+btnW, btnY+btnH), _pc(PT.no));
    _pborder(noDn, noX, btnY, btnW, btnH, PT.noEdge, PT.btnBorderW);
    popup.addChild(noDn, 2);
    var noLbl = new ccui.Text('GIVE UP', FONT, PT.revBtnSz);
    noLbl.setColor(_pc(PT.noInk));
    popup.addChild(noLbl, 3);
    var noIconX = _layoutIconLabel(noLbl, noX + btnW / 2, btnY + btnH / 2, PT.revBtnSz);

    // Icon GIVE UP: dấu X. Cùng một ngôn ngữ với nút đóng ở mọi app.
    var noIcon = new cc.DrawNode();
    var xr = 7 * IK, xc = _pc(PT.noIcon, 255);
    var xw = 1.8 * IK;
    noIcon.drawSegment(cc.p(noIconX - xr, iconY - xr), cc.p(noIconX + xr, iconY + xr), xw, xc);
    noIcon.drawSegment(cc.p(noIconX - xr, iconY + xr), cc.p(noIconX + xr, iconY - xr), xw, xc);
    popup.addChild(noIcon, 3);

    // Chốt: chỉ HAI NÚT dẫn tới đây, và chỉ một lần.
    var answered = false;
    function answer(cb) {
        if (answered) return;
        answered = true;
        layer.removeChild(popup);
        cb();
    }

    // Cửa sổ điếc: trong nửa giây đầu popup không nghe cú chạm nào.
    //
    // Người chơi chết GIỮA LÚC ĐANG LIA NGÓN TAY né đạn. Popup bật lên đúng vào
    // giữa nhịp vuốt đó, nên cú vuốt kế tiếp - thuần phản xạ, chưa kịp nhìn - rơi
    // luôn vào listener này. Đã thấy trên máy: cả popup mở ra rồi tắt ngay, mình
    // chỉ kịp thấy màn GAME OVER, không hề biết vừa được mời hồi sinh.
    //
    // Dùng Date.now() chứ không đếm frame hay setTimeout: hàm này cố ý KHÔNG pause
    // director (xem đầu file), nhưng cũng không nên phụ thuộc vào việc scheduler
    // đang chạy hay không - đồng hồ hệ thống thì lúc nào cũng đúng.
    var deafUntil = Date.now() + 500;

    var popListener = cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            var loc = touch.getLocation();
            _stop(event);
            if (Date.now() < deafUntil) return true;
            if (loc.y >= btnY && loc.y <= btnY + btnH) {
                if (loc.x >= yesX && loc.x <= yesX + btnW) { answer(onYes); return true; }
                if (loc.x >= noX  && loc.x <= noX  + btnW) { answer(onNo);  return true; }
            }
            // Chạm ra ngoài hộp KHÔNG còn tính là bỏ cuộc, khác popup thoát. Ở đây
            // câu trả lời "thôi" đã có nút GIVE UP ngay cạnh, mà cái giá của việc
            // đoán nhầm ý người chơi thì lệch hẳn: đoán nhầm thành bỏ cuộc là cướp
            // mất lượt hồi sinh của họ (và một lượt quảng cáo có thưởng), còn để
            // popup đứng đó thêm một nhịp thì chẳng mất gì - game đang chờ sẵn.
            return true;
        }
    });
    cc.eventManager.addListener(popListener, popup);
}

// ---------------------------------------------------------------------------
// _addBackButton — thêm nút "< BACK" góc trên trái vào bất kỳ game layer nào
//
// Hình dáng đọc từ layer._popupTheme, cùng cơ chế với hai popup ở trên (từng khoá
// một, thiếu thì rơi về mặc định). Mặc định là mảng chữ nhật xanh sẫm + viền như
// từ trước tới nay, nên 15 game đang gọi hàm này không đổi một điểm ảnh nào.
//
// Trả về một tay nắm nhỏ để game đẩy nút xuống khi có banner neo TRÊN. Bên gọi cũ
// bỏ qua giá trị trả về — thêm nó vào không hỏng gì.
// ---------------------------------------------------------------------------
function _addBackButton(layer, onBack) {
    var H = layer._H;
    var FONT = layer._uiFont || res.FONT_GAME;
    var PT = _popupTheme(layer);
    var btnW = PT.backW, btnH = PT.backH;
    var btnX = 8, baseY = H - btnH - 8, btnY = baseY;

    var dn = new cc.DrawNode();
    // Nền trong suốt hoàn toàn thì KHÔNG vẽ, đừng vẽ một hình alpha 0: DrawNode
    // vẫn nộp hình đó xuống GPU và vẫn cắt batch của lớp bên dưới, đổi lại không
    // một điểm ảnh nào hiện ra.
    if (PT.backBg[3] === undefined || PT.backBg[3] > 0) {
        dn.drawSolidRect(cc.p(btnX, btnY), cc.p(btnX + btnW, btnY + btnH), _pc(PT.backBg));
    }
    _pborder(dn, btnX, btnY, btnW, btnH, PT.backEdge, PT.backEdgeW);
    layer.addChild(dn, 100);

    var lbl = new ccui.Text('< BACK', FONT, PT.backSz);
    UIUtils.setOpticalCenter(lbl, btnX + btnW / 2, btnY + btnH / 2, PT.backSz, FONT);
    lbl.setColor(_pc(PT.backInk));
    // Viền chữ chỉ bật khi game xin: nút có nền thì viền là thừa, mà chữ nào cũng
    // viền thì font 8-bit ở cỡ 16 bị nét viền ăn mất khe giữa các nét, đọc thành
    // một cục.
    if (PT.backOutlineW > 0 && lbl.enableOutline)
        lbl.enableOutline(_pc(PT.backOutline), PT.backOutlineW);
    layer.addChild(lbl, 101);
    var lblY = lbl.getPositionY();

    var listener = cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch) {
            var loc = touch.getLocation();
            if (loc.x >= btnX && loc.x <= btnX + btnW &&
                loc.y >= btnY && loc.y <= btnY + btnH) {
                // Game có sảnh riêng thì truyền onBack để đi thẳng về sảnh, không
                // hỏi han gì: từ ván về sảnh là bước LÙI MỘT NẤC trong chính game,
                // không mất gì, hỏi "LEAVE GAME?" ở đó vừa sai nghĩa vừa bắt người
                // chơi bấm thêm một nhát. Game không có sảnh (rời ván là ra thẳng
                // danh sách game) thì vẫn hỏi như cũ.
                if (typeof onBack === 'function') onBack();
                else _showExitPopup(layer);
                return true;
            }
            return false;
        }
    });
    cc.eventManager.addListener(listener, layer);

    return {
        /**
         * Đẩy cả nút xuống `dy` điểm, kể cả Ô CHẠM.
         *
         * Banner 320x50 neo trên được canh giữa theo chiều ngang, nên trên máy
         * rộng 360dp trở xuống nó phủ tới tận mép trái — tức là đè lên đúng chỗ
         * nút này. Không đẩy thì cú chạm vào "< BACK" rơi vào banner: người chơi
         * không ra được khỏi game, mà lại vừa tạo một lượt click quảng cáo rác.
         *
         * Dời bằng setPosition của node chứ không vẽ lại DrawNode: hình đã nằm
         * trong buffer, đổi toạ độ node là xong, không phải dọn và vẽ lại.
         */
        setTopInset: function (dy) {
            dy = dy || 0;
            dn.setPositionY(-dy);
            lbl.setPositionY(lblY - dy);
            btnY = baseY - dy;
        }
    };
}
