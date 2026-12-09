/**
 * RoyalMatchLobby.js — TRANG BÌA của Royal Match: tên game, chân dung vua, ví xu,
 * nút PLAY, và dãy booster đang có.
 *
 * ══ BẢN ĐỒ KHÔNG CÒN Ở ĐÂY ══
 *
 * Bản trước mở sảnh ra là thấy ngay con đường 200 chặng chiếm trọn màn hình. Nó
 * chạy được, nhưng sảnh khi ấy không nói được điều cơ bản nhất: đây là game gì.
 * Không tên, không hình, chỉ một dải nút số — mà người chơi vừa từ danh sách hơn
 * chục game casual bấm vào, họ cần một giây để chắc mình vào đúng chỗ.
 *
 * Mấy game khác trong bộ đều mở bằng một trang bìa rồi mới tới nội dung. Ở đây
 * cũng vậy: bìa là tên + vua + PLAY + đồ đang có; bấm PLAY mới phủ bảng chọn màn
 * (RoyalMatchMap) lên trên. Bảng đó là cc.Layer chứ không phải scene mới — không
 * đổi scene thì không lo xoay màn, không lo mất camera.
 *
 * ══ TIM VÀ SAO ĐÃ BỎ ══
 *
 * Thanh trên trước đây có ba viên nhộng tim / xu / sao và một đồng hồ đếm ngược
 * hồi tim chạy mỗi giây. Cả tim lẫn sao đều đã gỡ khỏi hồ sơ (lý do ghi ở đầu
 * RoyalMatchProfile.js), nên thanh trên giờ chỉ còn ví xu, và không còn hàm nào
 * chạy theo đồng hồ.
 *
 * ══ ĐO NGƯỢC TỪ ĐÁY MÀN LÊN ══
 *
 * Bảng booster neo ở đáy, nút PLAY ngồi ngay trên nó, phần dôi ra dồn hết cho
 * cụm tên game + vua. Đo xuôi từ đỉnh xuống thì mọi sai số dồn xuống đáy và trên
 * máy 20:9 cái bảng booster sẽ trôi ra khỏi mép dưới — đúng lỗi #179 cũ.
 *
 * Bẫy đã tránh: không removeAllChildren() trên scene; phím back bắt ở
 * onKeyReleased; DrawNode duy nhất (tấm mờ sau hộp thoại mua đồ) vẽ đúng một
 * lần lúc dựng, không bao giờ clear() rồi vẽ lại.
 */

/* global RM_FONT, RM_BOOSTERS, RM_AD_COINS, RM_AD_LIMIT, RMLevels, RMAssets,
          RMProfile, RMSound, RoyalMatchMap, rmOutlineText, rmSetText,
          rmPanelCream, rmFitLabel,
          CasualAds, GameUtils, MyGameAds, _showExitPopup */

/**
 * ══ BỐ CỤC HỘP THOẠI SẢNH — ĐO TỪ MÉP KEM ══
 *
 * Luật 26/379 (đáy rm_goal_panel là viền xanh, không đặt được đồ lên) viết ở
 * rmPanelCream() trong RoyalMatchDefs.js. Ở đây chỉ áp dụng.
 *
 * Mép TRÊN hộp cố định ở cy+114 — bằng đúng chỗ cũ — để dải ruy-băng ở cy+82
 * khỏi phải tính lại. Hộp dài thêm xuống dưới.
 *
 * Gốc toạ độ là tâm màn hình (cx, cy).
 */
var RM_LPOP_H       = 300;
var RM_LPOP_TOP     = 114;                                  // mép trên hộp
var RM_LPOP_CY      = RM_LPOP_TOP - RM_LPOP_H / 2;          // tâm hộp = -36
// Viết thẳng phép tính chứ KHÔNG gọi rmPanelCream() ở đây: dòng này chạy lúc
// NẠP file, mà thứ tự nạp giữa các file trong jsList không phải thứ mình muốn
// dựa vào. rmPanelCream() chỉ được gọi trong thân hàm (lúc đó đã nạp đủ).
var RM_LPOP_CREAM   = RM_LPOP_CY - RM_LPOP_H / 2 + RM_LPOP_H * 26 / 379;   // ≈ -165
var RM_LPOP_ALT_H   = 54;
var RM_LPOP_MAIN_H  = 60;
/** Nút phụ (cam): đáy cách mép kem 16 điểm. */
var RM_LPOP_ALT_Y   = Math.round(RM_LPOP_CREAM + 16 + RM_LPOP_ALT_H / 2);        // -122
/** Nút chính (xanh) khi CÓ nút phụ: cách nút phụ 14 điểm. */
var RM_LPOP_MAIN_Y  = RM_LPOP_ALT_Y + RM_LPOP_ALT_H / 2 + 14 + RM_LPOP_MAIN_H / 2;
/** Nút chính khi ĐỨNG MỘT MÌNH: giữa vùng nút. */
var RM_LPOP_SOLO_Y  = Math.round((RM_LPOP_ALT_Y - RM_LPOP_ALT_H / 2 +
                                  RM_LPOP_MAIN_Y + RM_LPOP_MAIN_H / 2) / 2);

var RoyalMatchLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        this._scene = scene;
        return true;
    },

    onEnter: function () {
        this._super();
        /**
         * Vào lại sảnh đã dựng: không dựng lại gì, nhưng PHẢI gắn lại banner.
         *
         * onExit lúc nào cũng detachBanner (gỡ listener + tắt nhịp đập), còn cú
         * attach lại nằm dưới cái return này. Nên một vòng ra-vào để lại layer
         * sống nguyên nhưng điếc: không ai báo chiều cao banner nữa, cũng không
         * ai xin banner hiện lại. Bố cục đứng im ở số cũ, banner về thì đè lên.
         */
        if (this._booted) { this._attachBanner(); return; }
        this._booted = true;

        var size = cc.director.getWinSize();
        this._W = size.width;
        this._H = size.height;
        this._uiFont = RM_FONT;      // Popups.js (_showExitPopup) đọc cờ này
        this._bannerH = 0;

        this._TOPBAR = 58;
        this._PLAY_R = 78;           // bán kính vùng bấm của đĩa PLAY

        this._leaving = false;
        this._map = null;            // bảng chọn màn đang mở, nếu có

        RMSound.init();

        this._buildBg();
        this._buildTopBar();
        this._buildTitle();
        this._buildPlay();
        this._buildShop();
        this._layout();
        this._refresh();
        this._initInput();
        this._initBackKey();

        // Xếp lại một nhát ở khung hình sau. Lúc onEnter chạy, cc.view có thể chưa
        // chốt xong khung nhìn thật (JSB đo lại sau khi surface Android sẵn sàng);
        // xếp lại là rẻ vì tất cả đã dựng xong, chỉ còn setPosition.
        var self = this;
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._layout();
            // Mở bảng chọn màn ngay nếu người chơi vừa bấm MAP ở popup kết màn.
            // Phải đợi tới đây: bảng đo theo khung nhìn thật, mở sớm hơn _layout()
            // là nó tự căn theo kích thước tạm rồi lệch.
            if (self.__openMapOnEnter) { self.__openMapOnEnter = false; self._openMap(); }
        }, 0);

        cc.log('RM sanh: man cao nhat ' + RMProfile.level() + '/' + RMLevels.max() +
               ', ' + RMProfile.coins() + ' xu');

        // Gắn banner CUỐI CÙNG: attachBanner gọi onHeight ngay trong lúc gắn, mà
        // hàm đó xếp lại bố cục — gắn sớm là gọi vào chỗ chưa dựng xong.
        this._attachBanner();
    },

    /** Xin banner + nghe chiều cao. Cả hai lối vào của onEnter đều qua đây. */
    _attachBanner: function () {
        var self = this;
        CasualAds.attachBanner(this, 'RoyalMatchLobby', function (h) {
            self._applyBannerHeight(h);
        });
    },

    onExit: function () {
        // Gỡ TRƯỚC _super(): sau _super() layer đã rời cây node, mà callback chiều
        // cao còn sống thì nó gọi vào một layer chết.
        CasualAds.detachBanner(this);
        if (this._touchLsn) { cc.eventManager.removeListener(this._touchLsn); this._touchLsn = null; }
        if (this._keyLsn) { cc.eventManager.removeListener(this._keyLsn); this._keyLsn = null; }
        this._super();
    },

    /**
     * Banner neo TRÊN nên mọi thứ phải TỤT XUỐNG đúng bằng chiều cao banner, không
     * thì quảng cáo đè lên ví xu.
     *
     * `h` đã là đơn vị thiết kế, đừng chia lại cho cc.view.getScaleY(). Chốt chặn
     * h === this._bannerH là để SDK refresh banner mỗi 30-60 giây không làm sảnh
     * nhảy một cái.
     */
    _applyBannerHeight: function (h) {
        h = h || 0;
        if (!this._booted || this._leaving) return;
        if (h === this._bannerH) return;
        this._bannerH = h;
        this._layout();
        if (this._map) this._map.setBannerH(h);
    },

    // ── nền ─────────────────────────────────────────────────────────────

    /**
     * rm_bg_room là ảnh nền DUY NHẤT của bộ art (1024x1024, phòng hoàng gia).
     * Phủ kín màn theo cạnh dài hơn rồi cắt phần thừa.
     *
     * Chốt chặn s.width > 0: nếu texture chưa vào (tải CDN dở, tên sai) thì
     * getContentSize trả 0 và phép chia ra Infinity. setScale(Infinity) không ném
     * lỗi mà đẩy ma trận biến hình thành NaN, và trên JSB một node NaN đủ sức làm
     * hỏng cả lượt vẽ — đúng kiểu hỏng "không có lỗi nào mà màn hình trống trơn".
     */
    _buildBg: function () {
        var bg = RMAssets.loose('rm_bg_room', 0);
        var s = bg.getContentSize();
        if (s.width > 0 && s.height > 0) {
            bg.setScale(Math.max(this._W / s.width, this._H / s.height));
        } else {
            cc.log('RM sanh: rm_bg_room khong co texture, bo qua nen');
        }
        bg.setPosition(this._W / 2, this._H / 2);
        this.addChild(bg, 0);
    },

    // ── thanh trên: nút MENU + ví xu ─────────────────────────────────────

    _buildTopBar: function () {
        this._topBar = new cc.Node();
        this.addChild(this._topBar, 5);

        // Dải nền gradient gốc. RMAssets.bar() cắt ảnh làm hai mảnh để cái nẹp
        // vàng ở mép dưới giữ được bề dày thật — thu cả cột theo tỉ lệ thì nẹp
        // 16 điểm co còn 3, mất hẳn.
        this._topStrip = RMAssets.bar(this._W, this._TOPBAR, false);
        this._topBar.addChild(this._topStrip, 0);

        // Nút MENU: cùng đường ra với phím back cứng, chỉ là nhìn thấy được. Máy
        // Android đời mới đi bằng cử chỉ vuốt, nhiều người không biết vuốt từ mép
        // là "back" — không có nút này thì họ kẹt trong game.
        this._menuBtn = new cc.Node();
        this._menuBtn.addChild(RMAssets.scale9('rm_quit_btn', 82, 38), 0);
        var ml = rmOutlineText('MENU', 15, cc.color(255, 255, 255), cc.color(96, 18, 18));
        this._menuBtn.addChild(ml, 1);
        this._topBar.addChild(this._menuBtn, 1);

        // Ví xu, mép phải.
        this._coinPill = new cc.Node();
        this._coinPanel = RMAssets.scale9('rm_goal_panel', 148, 40);
        this._coinPill.addChild(this._coinPanel, 0);
        this._coinIcon = RMAssets.coin(28);
        if (this._coinIcon) this._coinPill.addChild(this._coinIcon, 2);
        // Chữ TRẮNG TRƠN chìm nghỉm: rm_goal_panel là tấm KEM sáng, trắng trên kem
        // gần như cùng độ sáng nên số xu chỉ còn là một vệt mờ. Dùng chữ có viền —
        // ruột kem, viền nâu sẫm — thì nó nổi trên cả nền sáng lẫn nền tối, không
        // phụ thuộc tấm nền sau này có đổi màu hay không.
        this._coinLbl = rmOutlineText('0', 18,
            cc.color(255, 246, 214), cc.color(92, 50, 12));
        this._coinPill.addChild(this._coinLbl, 2);
        this._topBar.addChild(this._coinPill, 1);
    },

    // ── tên game + chân dung vua ────────────────────────────────────────

    _buildTitle: function () {
        // Dải ruy băng xanh gốc (rm_goal_banner) làm nền cho tên game. Đặt MỘT ảnh
        // nguyên, không 9-slice: hai đầu ruy băng cong lên, kéo giãn là thành hai
        // cái sừng.
        this._ribbon = RMAssets.loose('rm_goal_banner', 0);
        this.addChild(this._ribbon, 2);

        /**
         * ══ TÊN GAME PHẢI CONG THEO DẢI RUY-BĂNG ══
         *
         * Dải rm_goal_banner võng xuống hơn 31 điểm ở hai đầu (bảng BANNER_SAG
         * bên Assets). Đặt "KING MATCH" thành MỘT dòng chữ thẳng thì chữ K đầu
         * và chữ H cuối trôi lên khỏi nền xanh, nằm đè lên vệt vàng viền — đúng
         * chỗ chủ dự án chỉ ("text king match ngoài lobby chưa cong theo nền").
         *
         * Nên tách từng ký tự, đặt mỗi ký tự xuống đúng cao độ của dải tại cột
         * đó và xoay theo tiếp tuyến. Cùng cách RMAssets.setArcTitle() làm cho
         * tiêu đề popup, chỉ khác là ở đây mỗi ký tự là một cụm CÓ VIỀN
         * (rmOutlineText) chứ không phải LabelTTF trơn — tên game nằm trên nền
         * xanh đậm, mất viền là chữ chìm.
         *
         * Dựng thật trong _layoutTitleArc() vì đường cong phụ thuộc cỡ dải, mà
         * cỡ dải chỉ biết được lúc dựng bố cục.
         */
        this._titleLbl = new cc.Node();
        this._titleArcKey = null;
        this.addChild(this._titleLbl, 3);

        // Quầng sáng ấm sau chân dung. rm_flash vẽ CỘNG SÁNG (xem RMAssets.flash)
        // nên nó thêm ánh sáng chứ không dán một mảng màu lên nền — và vì là
        // cc.Sprite thường nên fadeTo chạy thật, khác cc.DrawNode.
        this._glow = RMAssets.flash(0, cc.color(255, 226, 150));
        if (this._glow) {
            this._glow.setOpacity(120);
            this._glow.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.9, 175), cc.fadeTo(0.9, 105))));
            this.addChild(this._glow, 2);
        }

        /*
         * Cả dàn nhân vật gốc: vua, quản gia, con chó (RMAssets.team).
         *
         * Trước đây chỗ này là rm_king — mỗi ông vua đứng một mình, sảnh nhìn
         * trống. Ảnh dàn ba nhân vật lấy nguyên từ bản gốc nên vẫn đúng tông,
         * mà khoảng giữa sảnh có người ra người.
         *
         * Vẫn để nguyên biến `_king`: bố cục bên dưới, quầng sáng rm_flash và
         * mọi phép tính cao độ đều bám vào tên này, đổi tên chỉ tổ sinh chỗ sót.
         */
        this._king = RMAssets.team(0) || RMAssets.king(0);
        this.addChild(this._king, 3);
    },

    /**
     * Rải "KING MATCH" theo đúng độ võng của dải ruy băng cỡ `w` x `h`.
     *
     * Không dùng thẳng RMAssets.setArcTitle() được vì hàm đó dựng cc.LabelTTF
     * trơn; ở đây mỗi ký tự phải là một cụm rmOutlineText (chữ kem, viền xanh
     * đậm) mới đọc được trên nền ruy băng. Phần TOÁN thì mượn nguyên: cùng
     * bannerArcY() để tra cao độ và cùng cách lấy tiếp tuyến bằng sai phân hai
     * bên, nên chữ ở sảnh và tiêu đề popup cong y hệt nhau.
     *
     * Dựng lại tốn 10 ký tự x 9 label; chốt bằng khoá "w x h" để chỉ dựng khi
     * dải thật sự đổi cỡ, chứ _layout() còn được gọi lại mỗi lần xoay màn hay
     * banner quảng cáo lên xuống.
     */
    _layoutTitleArc: function (w, h) {
        var key = Math.round(w) + 'x' + Math.round(h);
        if (this._titleArcKey === key) return;
        this._titleArcKey = key;

        // Node phẳng do chính mình dựng, không phải scene — quét sạch con ở đây
        // là an toàn.
        this._titleLbl.removeAllChildren(true);

        var TEXT = 'KING MATCH', SIZE = 34;
        var space = SIZE * 0.30, parts = [], widths = [], total = 0;
        var i, ch, nd, cw;
        for (i = 0; i < TEXT.length; i++) {
            ch = TEXT.charAt(i);
            if (ch === ' ') { parts.push(null); widths.push(space); total += space; continue; }
            nd = rmOutlineText(ch, SIZE, cc.color(255, 236, 150), cc.color(16, 48, 96));
            // host là cc.Node trần nên getContentSize() bằng 0 — phải đo ở label
            // chữ CHÍNH (cái cuối trong __subs), không đo host.
            cw = nd.__subs[nd.__subs.length - 1].getContentSize().width;
            if (!(cw > 1)) cw = space;
            parts.push(nd);
            widths.push(cw);
            total += cw;
        }
        if (!(total > 0)) return;

        var maxW = w * 0.78;
        var f = (total > maxW) ? maxW / total : 1;
        var x = -total * f / 2, d = 3, mid, y0, y1;
        for (i = 0; i < parts.length; i++) {
            cw = widths[i] * f;
            nd = parts[i];
            if (nd) {
                mid = x + cw / 2;
                y0 = RMAssets.bannerArcY(mid - d, w, h);
                y1 = RMAssets.bannerArcY(mid + d, w, h);
                nd.setScale(f);
                nd.setPosition(mid, RMAssets.bannerArcY(mid, w, h));
                // cc xoay THEO CHIỀU KIM ĐỒNG HỒ còn trục y hướng LÊN: đoạn dốc
                // xuống bên phải (y1 < y0) phải ra góc DƯƠNG.
                nd.setRotation(-Math.atan2(y1 - y0, 2 * d) * 180 / Math.PI);
                this._titleLbl.addChild(nd);
            }
            x += cw;
        }
    },

    // ── nút PLAY ────────────────────────────────────────────────────────

    /**
     * ══ VÌ SAO NÚT PLAY LÀ ĐĨA TRÒN ══
     *
     * Bộ art này KHÔNG có nút nằm ngang nào. rm_btn_green là ảnh 156x241 — một nút
     * ĐỨNG; ép nó thành 260x70 là kéo bề ngang gấp bốn lần so với chiều cao, bo
     * góc dẹp lại và dải chuyển màu dồn thành một vệt, ra đúng cái "khối chữ nhật
     * xanh phẳng lì" đã bị chê. Nút PLAY của bản gốc vốn là ĐĨA TRÒN, dựng từ hai
     * ảnh tròn thật: rm_booster_btn (mặt) + rm_booster_frame (vành).
     */
    _buildPlay: function () {
        this._playBtn = new cc.Node();
        this.addChild(this._playBtn, 4);

        var face = RMAssets.loose('rm_booster_btn', 142);
        if (face) this._playBtn.addChild(face, 0);
        var ring = RMAssets.loose('rm_booster_frame', 168);
        if (ring) this._playBtn.addChild(ring, 2);

        var EDGE = cc.color(16, 74, 12);
        this._playLbl = rmOutlineText('PLAY', 32, cc.color(255, 255, 255), EDGE);
        this._playLbl.setPosition(0, 15);
        this._playBtn.addChild(this._playLbl, 3);

        this._playSub = rmOutlineText('', 16, cc.color(255, 238, 160), EDGE);
        this._playSub.setPosition(0, -20);
        this._playBtn.addChild(this._playSub, 3);

        // Nhịp thở nhẹ để mắt bắt ngay vào nút. cc.Action lặp, không vẽ lại gì.
        this._playBtn.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.62, 1.04), cc.scaleTo(0.62, 1.0))));
    },

    // ── bảng booster ────────────────────────────────────────────────────

    /**
     * Danh sách đồ: bốn booster, mỗi ô một ảnh nút gốc + số đang có + giá xu.
     *
     * Xếp lớp Y HỆT nút booster trong ván (RoyalMatchGameLayer._buildBoosters):
     * bóng đổ → thân xanh → ảnh booster → vành vàng → huy hiệu đỏ. Bản trước ở
     * sảnh lấy luôn rm_booster_bg (đĩa ĐỎ SẪM, vốn là bóng đổ) làm mặt nút nên
     * nhìn tối thui và lệch hẳn với trong ván.
     *
     * Giá ghi thẳng dưới mỗi ô. Trước đây không ghi ở đâu cả: bấm một cái nút im
     * lìm rồi nghe tiếng "không được" mà không biết mình thiếu bao nhiêu.
     */
    _buildShop: function () {
        this._shopRoot = new cc.Node();
        this.addChild(this._shopRoot, 4);

        this._shopPanel = RMAssets.scale9('rm_goal_panel', 100, 100);
        this._shopRoot.addChild(this._shopPanel, 0);

        this._shopTitle = rmOutlineText('BOOSTERS', 15,
            cc.color(255, 236, 170), cc.color(16, 48, 96));
        this._shopRoot.addChild(this._shopTitle, 3);

        this._shopBtns = [];
        for (var i = 0; i < RM_BOOSTERS.length; i++) {
            var def = RM_BOOSTERS[i];

            var host = new cc.Node();
            var sh = RMAssets.loose('rm_booster_bg', 56);
            if (sh) { sh.setPosition(0, -3); host.addChild(sh, 0); }
            var body = RMAssets.loose('rm_booster_btn', 54);
            if (body) host.addChild(body, 1);
            var icon = RMAssets.boosterIcon(def.id, 36);
            if (icon) host.addChild(icon, 2);
            var fr = RMAssets.loose('rm_booster_frame', 64);
            if (fr) host.addChild(fr, 3);

            // Huy hiệu đỏ: có đồ thì ghi SỐ, hết đồ thì hiện DẤU CỘNG.
            //
            // Con số 0 nói "cái này rỗng"; dấu cộng nói "bấm vào để lấy thêm" — cùng
            // một chỗ, cùng một cái nhìn, nhưng một cái là lời báo còn một cái là
            // lời mời. rm_plus là khung có sẵn trong rm_atlas của bản gốc, không
            // phải hình tự vẽ.
            //
            // rm_plus tự nó ĐÃ LÀ một cái nút tròn xanh có dấu cộng, nên khi
            // hiện dấu cộng phải TẮT cái nền đỏ đi — chồng hai cái nút lên nhau
            // ra một vành đỏ thò ra sau vòng xanh.
            var badge = new cc.Node();
            badge.setPosition(21, -19);
            var bd = RMAssets.loose('rm_btn_red', 28);
            if (bd) badge.addChild(bd, 0);
            var cnt = new cc.LabelTTF('0', RM_FONT, 14);
            cnt.setColor(cc.color(255, 255, 255));
            cnt.setPosition(0, 1);
            badge.addChild(cnt, 1);
            var plus = RMAssets.plus(30);
            if (plus) { plus.setPosition(0, 0); badge.addChild(plus, 2); }
            host.addChild(badge, 4);
            this._shopRoot.addChild(host, 2);

            /*
             * ══ TÊN ĐỒ, RỒI GIÁ NGAY DƯỚI TÊN ══
             *
             * Bốn cái đĩa xanh giống nhau như đúc, chỉ khác cái hình bé tí ở
             * giữa: búa với pháo ở cỡ 36 điểm thì ai phân biệt được. Không có
             * tên thì bảng này là bốn cái nút bí ẩn, phải bấm thử từng cái rồi
             * đọc hộp thoại "BUY ROYAL HAMMER" mới biết mình vừa bấm cái gì.
             *
             * Tên lấy từ RM_BOOSTERS[].name (đúng tên bản gốc), bỏ dấu chấm
             * than và viết hoa hết cho khỏi so le hàng.
             */
            var nm = new cc.LabelTTF(def.name.replace('!', '').toUpperCase(),
                                     RM_FONT, 12);
            nm.setColor(cc.color(92, 52, 12));
            this._shopRoot.addChild(nm, 2);

            // Hàng giá: đồng xu thật + con số, không phải chữ "900 coins".
            var price = new cc.Node();
            var pc = RMAssets.coin(17);
            if (pc) { pc.setPosition(-17, 0); price.addChild(pc, 0); }
            var pl = new cc.LabelTTF(String(def.cost), RM_FONT, 15);
            pl.setPosition(8, 0);
            price.addChild(pl, 1);
            this._shopRoot.addChild(price, 2);

            this._shopBtns.push({ id: def.id, cost: def.cost, host: host,
                                  cnt: cnt, plus: plus, bd: bd, name: nm,
                                  price: price, priceLbl: pl });
        }
    },

    // ── bố cục ──────────────────────────────────────────────────────────

    /**
     * Một hàm xếp DUY NHẤT cho cả sảnh, gọi lại mỗi lần banner đổi chiều cao.
     *
     * Chuỗi khe đo NGƯỢC từ đáy lên (máy 500x889, không banner):
     *   bảng booster 14..152, hở 26, đĩa PLAY 176..332, hở 16, dòng LEVEL ~362,
     *   chân dung vua 421..643, ruy băng 754, đáy thanh trên 831.
     * Đổi một khe là phải chạy lại cả chuỗi.
     */
    _layout: function () {
        var W = this._W, top = this._H - this._bannerH;

        // ── thanh trên ──
        // Gốc toạ độ của bar() là MÉP DƯỚI thanh (nẹp vàng nằm ngay dưới đó).
        this._topStrip.setPosition(W / 2, top - this._TOPBAR);
        var barMid = top - this._TOPBAR / 2;
        this._menuBtn.setPosition(55, barMid);

        var pw = Math.min(148, W * 0.34);
        // resize9 chứ KHÔNG setContentSize: setContentSize bỏ qua hệ số thu đều
        // của scale9 nên viên nhộng lại méo về kiểu cũ.
        RMAssets.resize9(this._coinPanel, pw, 40);
        this._coinPill.setPosition(W - 14 - pw / 2, barMid);
        if (this._coinIcon) this._coinIcon.setPosition(-pw / 2 + 20, 0);
        this._coinLbl.setPosition(12, 0);

        // ── bảng booster, neo đáy ──
        //
        /*
         * Bảng cao 158 chứ không 138 như bản trước: thêm DÒNG TÊN giữa ô và
         * dòng giá thì phải có chỗ cho nó, chứ không nhồi vào khe cũ.
         *
         * ĐO THEO LÒNG KEM, KHÔNG THEO MÉP HỘP (đúng luật ghi ở đầu rmPopup
         * bên Defs): rm_goal_panel có 26/379 chiều cao dưới là viền xanh +
         * vệt xám, tức bảng cao 158 thì 11 điểm dưới cùng KHÔNG đặt được gì.
         * Lần đầu để giá ở 22 và chụp máy ra ngay lỗi đó: đồng xu tràn qua
         * viền dưới 2 điểm.
         *
         * Chuỗi khe trong bảng, tính từ đáy bảng lên — đáy dùng được là 25:
         *   giá 30 (xu 17 -> 21..39), tên 52 (-> 45..59), tâm ô 96 (vành vàng
         *   bán kính 32 -> 64..128), tiêu đề 140 (-> 132..148), nóc dùng được
         *   169. Đổi một khe là phải chạy lại cả chuỗi.
         */
        var panW = W - 28, panH = 158, panY = 14;
        RMAssets.resize9(this._shopPanel, panW, panH);
        this._shopRoot.setPosition(0, 0);
        this._shopPanel.setPosition(W / 2, panY + panH / 2);
        this._shopTitle.setPosition(W / 2, panY + panH - 18);

        /*
         * Lòng kem theo BỀ NGANG cũng thụt vào: viền trái/phải của
         * rm_goal_panel là 25/26 điểm ảnh trên ảnh rộng 108, resize9 giữ
         * nguyên viền ở cỡ đã vẽ nên rơi vào ~12 điểm mỗi bên. Ô ngoài cùng
         * bên trái có tâm ở 73 mà lòng kem bắt đầu ở 26 — chỉ còn 47 điểm về
         * bên trái, ÍT HƠN nửa ô (59). Chụp máy lần đầu ra đúng lỗi này: chữ
         * ROYAL HAMMER dính sát mép kem, không còn lề.
         */
        var padIn = 14, innerL = 14 + padIn, innerR = 14 + panW - padIn;
        var cellW = panW / this._shopBtns.length;
        for (var i = 0; i < this._shopBtns.length; i++) {
            var b = this._shopBtns[i];
            var cx = 14 + cellW * (i + 0.5);
            b.host.setPosition(cx, panY + 96);
            b.price.setPosition(cx, panY + 30);
            b.cx = cx;
            if (b.name) {
                b.name.setPosition(cx, panY + 52);
                // Không tin số đo thuộc lòng mà ĐO rồi thu: máy khác font khác
                // đo ra khác, mà thò sang ô bên cạnh thì hai tên đọc thành một
                // chuỗi dài. Trần rộng lấy min(nửa ô, lối tới mép kem) để ô đầu
                // và ô cuối cũng có lề.
                b.name.setScale(1);
                var ns = b.name.getContentSize();
                var nmax = Math.min(cellW - 16,
                                    2 * Math.min(cx - innerL, innerR - cx) - 8);
                if (ns.width > nmax && ns.width > 0)
                    b.name.setScale(nmax / ns.width);
            }
        }

        // ── đĩa PLAY, ngồi ngay trên bảng ──
        var playCy = panY + panH + 26 + this._PLAY_R;
        this._playBtn.setPosition(W / 2, playCy);

        // ── phần dôi ra: ruy băng trên cùng, vua ở giữa ──
        var lo = playCy + this._PLAY_R + 16;
        /*
         * Khoảng hở giữa mép dưới thanh trên và mép trên dải ruy băng.
         *
         * #401 kéo cụm tên game lên cho hết khoảng trống, để hở 4 — trên máy
         * thật thì 4 đơn vị ≈ 7 điểm ảnh, mắt đọc ra là DÍNH: "tên game và slot
         * nền lobby đang hơi cao, chạm vào top bar". Ruy băng lại có vệt cam đổ
         * bóng loang lên trên mép ảnh nên khoảng hở nhìn thấy còn hẹp hơn số đo.
         * 18 cho ra một đường tối rõ rệt giữa hai khối mà vẫn chưa lấn vào chỗ
         * ngồi của ông vua bên dưới (band tối thiểu 60).
         */
        var hi = top - this._TOPBAR - 18;

        var ribTw = Math.min(382, W - 44);
        var rs = this._ribbon.getContentSize();
        var ribH = (rs.width > 0) ? rs.height * ribTw / rs.width : 0;
        if (rs.width > 0) this._ribbon.setScale(ribTw / rs.width);
        var ribCy = hi - ribH / 2;
        this._ribbon.setPosition(W / 2, ribCy);
        /*
         * ĐO THẬT TRÊN ẢNH CHỤP MÁY, KHÔNG ƯỚC LƯỢNG THEO ẢNH GỐC.
         *
         * Bản trước để 9% vì tính nhẩm trên rm_goal_banner (390x141) rằng tâm
         * dải xanh cao hơn tâm ảnh 6,4%. Chụp máy ra thì chữ vẫn nằm THẤP: cắt
         * cột giữa (x=450 trên ảnh 900x1600) thấy khoảng xanh phẳng nằm giữa
         * hai nẹp vàng chạy từ hàng 149 tới 247, tâm 198; trong khi hộp chữ
         * KING MATCH chiếm 191..233, tâm 212 — lệch xuống 14 điểm ảnh.
         *
         * 14 điểm ảnh = 7,8 đơn vị thiết kế (hệ số 1,8) = thêm 5,6% chiều cao
         * dải. 9% + 5,6% ≈ 15%. Chỗ này ĐỪNG tính lại theo ảnh gốc nữa: hai
         * nẹp vàng có vệt cam đổ bóng loang xuống nên mép trong của nẹp dưới
         * cao hơn mép ảnh khá nhiều, đo trên file png không ra con số này.
         *
         * (Đây là chỗ chữ ngồi TRONG dải; còn cả cụm nằm cao hay thấp thì do
         * `hi` ở trên quyết định — xem chú thích ở đó.)
         */
        this._layoutTitleArc(ribTw, ribH);
        this._titleLbl.setPosition(W / 2, ribCy + ribH * 0.15);

        var kingHi = ribCy - ribH / 2 - 4;
        var kingLo = lo + 34;                 // chừa chỗ dòng LEVEL dưới chân vua
        var ks = this._king.getContentSize();
        var band = Math.max(60, kingHi - kingLo);
        var kingTw = Math.min(236, ks.height > 0 ? band * ks.width / ks.height : 236);
        if (ks.width > 0) this._king.setScale(kingTw / ks.width);
        var kingCy = (kingLo + kingHi) / 2;
        this._king.setPosition(W / 2, kingCy);

        if (this._glow) {
            var gs = this._glow.getContentSize();
            if (gs.width > 0) this._glow.setScale(kingTw * 2.1 / gs.width);
            this._glow.setPosition(W / 2, kingCy);
        }
    },

    // ── cập nhật số ─────────────────────────────────────────────────────

    _refresh: function () {
        var coins = RMProfile.coins();
        rmSetText(this._coinLbl, String(coins));

        rmSetText(this._playSub, 'LEVEL ' + RMProfile.level());

        for (var i = 0; i < this._shopBtns.length; i++) {
            var b = this._shopBtns[i];
            var have = RMProfile.boosterCount(b.id);
            b.cnt.setString(String(have));
            b.cnt.setVisible(have > 0);
            // Đổi HẲN huy hiệu, không chồng: nút cộng xanh thay chỗ đĩa đỏ.
            if (b.plus) b.plus.setVisible(have <= 0);
            if (b.bd)   b.bd.setVisible(have > 0);
            // Nâu đậm = mua được, đỏ = chưa đủ tiền. Nói bằng MÀU chứ không bằng
            // tiếng động lúc bấm: người chơi phải biết trước khi bấm.
            //
            // ══ VÌ SAO KHÔNG PHẢI VÀNG KEM NHƯ BẢN TRƯỚC ══
            //
            // Bản trước để (255,240,170) cho ô mua được. Chụp máy thì con số 250
            // MẤT HẲN: tấm bảng booster là ảnh nền KEM, vàng kem trên kem thì
            // chênh lệch gần bằng không. Đúng cái lỗi anh đã bắt một lần rồi ở
            // chỗ khác — "text coin lobby màu trắng bị chìm vào màu nền" — chỉ là
            // lần này nó tái diễn ở dòng giá. Chữ trên nền SÁNG thì phải TỐI.
            b.priceLbl.setColor(coins >= b.cost ? cc.color(112, 66, 16)
                                                : cc.color(190, 52, 42));
            /*
             * ══ GIÁ HIỆN LUÔN, KHÔNG ẨN NỮA ══
             *
             * Bản trước ẩn giá khi còn đồ, lý do ghi lại là "ô đang có 2 lần
             * dùng mà treo 250 bên dưới thì đọc thành bấm là mất 250 xu".
             * Nhưng ở SẢNH thì đọc như thế lại ĐÚNG: bấm ô booster ngoài sảnh
             * bao giờ cũng ra hộp mua (xem _onUp -> _askBuy), còn đồ hay không
             * cũng vậy — sảnh không có chỗ nào DÙNG đồ cả.
             *
             * Nên ẩn giá là ẩn đúng cái thông tin duy nhất người chơi cần
             * trước khi bấm, và ẩn đúng lúc bảng có đồ (tức gần như mọi lúc):
             * mở sảnh ra thấy bốn cái đĩa trơn không nói giá. Trong ván thì
             * khác — bấm là DÙNG — nên chỗ đó vẫn chỉ hiện giá khi rỗng.
             */
            b.price.setVisible(true);
        }
    },

    // ── đầu vào ─────────────────────────────────────────────────────────

    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !self._leaving && !self._map; },
            onTouchEnded: function (t) { self._onUp(t.getLocation()); }
        });
        cc.eventManager.addListener(this._touchLsn, this);
    },

    _hitRect: function (loc, x, y, w, h) {
        return Math.abs(loc.x - x) <= w / 2 && Math.abs(loc.y - y) <= h / 2;
    },

    /**
     * Vùng bấm HÌNH TRÒN cho đĩa PLAY. Kiểm bằng hộp chữ nhật thì bốn góc hộp rơi
     * ra ngoài đĩa — chạm vào khoảng trống cạnh nút vẫn mở bảng chọn màn.
     */
    _hitCircle: function (loc, node, r) {
        var p = node.getPosition();
        var dx = loc.x - p.x, dy = loc.y - p.y;
        return dx * dx + dy * dy <= r * r;
    },

    _onUp: function (loc) {
        if (this._leaving || this._map) return;

        // Hộp thoại nằm trên cùng nên nó được ngó TRƯỚC. Chạm rơi vào tấm mờ mà
        // trượt cả hai nút thì vẫn bị nuốt: không nuốt thì cú đó chui xuống dưới,
        // bấm trúng ô booster đang bị hộp che và mở đè một hộp nữa.
        if (this._popupTap(loc)) return;

        var mp = this._menuBtn.getPosition();
        if (this._hitRect(loc, mp.x, mp.y, 90, 44)) {
            RMSound.playClick();
            _showExitPopup(this);
            return;
        }

        if (this._hitCircle(loc, this._playBtn, this._PLAY_R)) {
            RMSound.playClick();
            this._openMap();
            return;
        }

        for (var i = 0; i < this._shopBtns.length; i++) {
            var b = this._shopBtns[i];
            var hp = b.host.getPosition();
            if (!this._hitRect(loc, hp.x, hp.y, 96, 108)) continue;
            RMSound.playClick();
            this._askBuy(b);
            return;
        }
    },

    // ── hộp thoại mua đồ ────────────────────────────────────────────────

    /**
     * ══ VÌ SAO BẤM MỘT CÁI KHÔNG ĐƯỢC TRỪ TIỀN NGAY ══
     *
     * Bản trước bấm vào ô booster là trừ 900 xu tức thì, không hỏi gì. Chín trăm
     * xu là bốn mươi lăm màn thắng gọn; trượt tay một cái mất sạch mà không có
     * đường lui. Còn khi không đủ tiền thì nó chỉ kêu một tiếng "không được" —
     * người chơi không biết mình thiếu bao nhiêu, cũng không biết có cách nào
     * khác để lấy.
     *
     * Giờ mỗi lần bấm đều đi qua một hộp thoại, và hộp đó tự chọn nội dung theo
     * TÌNH TRẠNG chứ không phải theo cái nút:
     *   đủ xu            -> "BUY" / "CANCEL"
     *   thiếu xu, còn lượt-> "WATCH AD" / "NO THANKS"
     *   thiếu xu, hết lượt-> chỉ "OK", nói thẳng là hết lượt hôm nay
     */
    _askBuy: function (b) {
        var self = this;
        var def = RMProfile.boosterDef(b.id);
        var name = def ? def.name.replace('!', '') : b.id;
        var coins = RMProfile.coins();

        if (coins >= b.cost) {
            this._showPopup('BUY ' + name.toUpperCase(),
                'Spend ' + b.cost + ' coins?',
                'BUY', function () { self._doBuy(b); },
                'CANCEL', null);
            return;
        }

        var left = RMProfile.adLeft(b.id);
        if (left > 0 && this._adReady()) {
            this._showPopup('NEED COINS',
                'Watch an ad for ' + RM_AD_COINS + ' coins  (' + left + ' left today)',
                'WATCH AD', function () { self._watchAdFor(b); },
                'NO THANKS', null);
            return;
        }

        // Hết lượt xem thì nói ĐÚNG lý do. Câu "not enough coins" ở đây là nói dối
        // một nửa: thiếu xu thì đúng, nhưng thứ người chơi vừa mất là lượt xem.
        RMSound.playDenied();
        this._showPopup(left > 0 ? 'NO ADS' : 'NO ADS LEFT',
            left > 0 ? 'No video available right now'
                     : 'You have used all ' + RM_AD_LIMIT +
                       ' ad rewards for this item today',
            'OK', null, '', null);
    },

    _doBuy: function (b) {
        if (!RMProfile.buyBooster(b.id)) { RMSound.playDenied(); return; }
        RMSound.playCoin();
        // Ô vừa mua nảy một cái: mua xong mà số chỉ lặng lẽ +1 thì trên màn 500
        // điểm gần như không nhận ra là đã trừ tiền.
        b.host.stopAllActions();
        b.host.setScale(1);
        b.host.runAction(cc.sequence(
            cc.scaleTo(0.07, 1.18), cc.scaleTo(0.10, 1.0)));
        cc.log('RM sanh: mua booster ' + b.id + ' (-' + b.cost + ' xu), con ' +
               RMProfile.coins());
        this._refresh();
    },

    /** Có quảng cáo thưởng sẵn không. */
    _adReady: function () {
        var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
        return !!(ads && ads.isRewardedForRewardReady());
    },

    /**
     * Xem quảng cáo lấy xu rồi mua luôn.
     *
     * Ghi lượt TRƯỚC khi mở (RMProfile.adUse trả false là đã hết trần, thoát
     * ngay): ghi sau thì trong lúc video đang tải, bấm thêm phát nữa là mở hai
     * quảng cáo chồng nhau và tiêu hai lượt cho một lần xem.
     *
     * Ba lớp chốt để không bao giờ kẹt: cờ `settled` (gọi lại bao nhiêu lần cũng
     * chỉ ăn một), hẹn giờ 30 giây phòng SDK không gọi callback đóng, và `shown`
     * false thì kết thúc ngay. Giống _watchAd của RoyalMatchGameLayer.
     */
    _watchAdFor: function (b) {
        var self = this;
        if (!RMProfile.adUse(b.id)) { RMSound.playDenied(); return; }

        var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
        if (!ads || !ads.isRewardedForRewardReady()) {
            // Trả lại lượt vừa trừ. Sổ đếm là để chặn bấm chồng, không phải để
            // phạt người chơi vì SDK không có video sẵn.
            RMProfile.adRefund(b.id);
            RMSound.playDenied();
            cc.log('RM sanh: khong co quang cao san cho ' + b.id);
            return;
        }

        var rewarded = false, settled = false, timer = null;
        // Thân hàm đi qua CasualAds.afterAd: _doBuy/_refresh dựng lại cả sảnh, mà
        // chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể chưa về.
        // Xem chú thích dài ở CasualAds.afterAd (#535).
        var settle = function () {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            CasualAds.afterAd(function () {
                if (rewarded) {
                    RMProfile.addCoins(RM_AD_COINS);
                    RMSound.playCoin();
                    cc.log('RM sanh: xem quang cao xong, +' + RM_AD_COINS + ' xu, co ' +
                           RMProfile.coins());
                    self._doBuy(b);
                } else {
                    RMProfile.adRefund(b.id);
                    RMSound.playDenied();
                    cc.log('RM sanh: quang cao khong chay hoac khong nhan thuong (' +
                           b.id + ')');
                }
                if (!self._leaving) self._refresh();
            });
        };
        timer = setTimeout(settle, 30000);
        var shown = ads.showRewardedForReward(function () { rewarded = true; }, settle);
        if (!shown) settle();
    },

    /**
     * Hộp thoại dùng chung của sảnh. Dựng SẴN một lần rồi ẩn đi.
     *
     * Tấm mờ là cc.DrawNode DUY NHẤT của file và nó vẽ ĐÚNG MỘT LẦN — không bao
     * giờ clear() rồi vẽ lại (rác cc.p làm hỏng bộ nhớ SpiderMonkey, sập giữa
     * ván). Alpha nằm thẳng trong màu truyền vào drawPoly vì setOpacity không ăn
     * trên DrawNode ở JSB.
     */
    _buildPopup: function () {
        var W = this._W, cx = W / 2, cy = this._H / 2;
        this._popup = new cc.Node();
        this._popup.setVisible(false);
        this.addChild(this._popup, 220);   // trên cả bảng chọn màn (z 210)

        var dim = new cc.DrawNode();
        dim.drawPoly([cc.p(0, 0), cc.p(W, 0), cc.p(W, this._H), cc.p(0, this._H)],
                     cc.color(0, 0, 0, 200), 0, cc.color(0, 0, 0, 0));
        this._popup.addChild(dim, 0);

        /**
         * ══ HỘP CAO 300 CHỨ KHÔNG PHẢI 240 — VÌ ĐO TỪ MÉP KEM ══
         *
         * Bản trước: hộp 330x240 tâm cy-6 -> mép hộp dưới cy-126, mà 26/379
         * chiều cao cuối của rm_goal_panel là viền xanh + bóng, nên mép KEM dưới
         * chỉ tới cy-109,5. Nút cam thì đặt ở cy-128 cao 54, tức nằm ở
         * cy-155..cy-101 — TOÀN BỘ cái nút ở ngoài tấm kem, đè lên nền mờ đen.
         * Đúng cái nút CANCEL "thừa ra ngoài nền popup" ở ảnh chủ dự án gửi.
         * Luật 26/379 viết một lần ở rmPanelCream() trong RoyalMatchDefs.js.
         *
         * Giữ NGUYÊN mép trên hộp (cy+114) cho dải ruy-băng khỏi phải tính lại,
         * chỉ nới xuống dưới 60 điểm.
         */
        var panel = RMAssets.scale9('rm_goal_panel', 330, RM_LPOP_H);
        if (panel) { panel.setPosition(cx, cy + RM_LPOP_CY); this._popup.addChild(panel, 1); }

        var rib = RMAssets.scale9('rm_goal_banner', 306, 82);
        if (rib) { rib.setPosition(cx, cy + 82); this._popup.addChild(rib, 1); }

        // +12: dải xanh viết chữ của rm_goal_banner nằm ở hàng 22..77 của ảnh
        // 390x141, phần dưới là bóng đổ trong suốt nên tâm HÌNH HỌC thấp hơn tâm
        // dải chữ. Xem chú thích dài ở RoyalMatchGameLayer._buildPopupLayer.
        // Chữ CONG theo dải: arcTitle() bẻ từng ký tự lên đường võng đo được của
        // rm_goal_banner. Xem BANNER_SAG bên RoyalMatchAssets.js.
        this._popTitle = RMAssets.arcTitle(RM_FONT, 26, cc.color(255, 240, 200), 306, 82);
        this._popTitle.setPosition(cx, cy + 82 + 12);
        this._popup.addChild(this._popTitle, 2);

        /**
         * Chữ phụ nằm trong lòng tấm KEM nên phải màu tối. Bọc chiều rộng để câu
         * dài không tràn ra hai bên tấm.
         *
         * Chiều cao truyền 0 chứ KHÔNG phải 66: LabelTTF có chiều cao cố định thì
         * CẮT phần chữ vượt ra. Câu dài nhất đang dùng là "You have used all 2 ad
         * rewards for this item today" — ở cỡ 17 trong 276 điểm là ba dòng, mà 66
         * điểm chỉ chứa được ba dòng sát sạt; thêm một chữ nữa là mất dòng cuối
         * không có dấu hiệu gì. Truyền 0 để cao tự nở, neo vẫn ở tâm nên nở đều
         * hai phía quanh y đặt sẵn.
         */
        this._popSub = new cc.LabelTTF('', RM_FONT, 17, cc.size(276, 0),
                                       cc.TEXT_ALIGNMENT_CENTER);
        this._popSub.setColor(cc.color(96, 62, 24));
        this._popSub.setPosition(cx, cy + 12);
        this._popup.addChild(this._popSub, 2);

        this._popMain = RMAssets.scale9('rm_btn_green', 190, RM_LPOP_MAIN_H);
        this._popMain.setPosition(cx, cy + RM_LPOP_MAIN_Y);
        this._popup.addChild(this._popMain, 2);
        this._popMainLbl = new cc.LabelTTF('', RM_FONT, 20);
        this._popMainLbl.setColor(cc.color(255, 255, 255));
        this._popMainLbl.setPosition(cx, cy + RM_LPOP_MAIN_Y);
        this._popup.addChild(this._popMainLbl, 3);

        this._popAlt = RMAssets.scale9('rm_btn_orange', 190, RM_LPOP_ALT_H);
        this._popAlt.setPosition(cx, cy + RM_LPOP_ALT_Y);
        this._popup.addChild(this._popAlt, 2);
        this._popAltLbl = new cc.LabelTTF('', RM_FONT, 18);
        this._popAltLbl.setColor(cc.color(255, 255, 255));
        this._popAltLbl.setPosition(cx, cy + RM_LPOP_ALT_Y);
        this._popup.addChild(this._popAltLbl, 3);
    },

    /**
     * @param altText để trống -> hộp còn MỘT nút, và nút đó tụt xuống giữa vùng
     *        nút (RM_LPOP_SOLO_Y). Giữ chỗ cũ thì đáy hộp hở một khoảng bằng cả
     *        cái nút.
     */
    _showPopup: function (title, sub, mainText, onMain, altText, onAlt) {
        if (!this._popup) this._buildPopup();
        var cx = this._W / 2, cy = this._H / 2;
        var showAlt = !!altText;

        RMAssets.setArcTitle(this._popTitle, title, 286);   // lòng dải rộng 306
        this._popSub.setString(sub || '');
        this._popMainLbl.setString(mainText || '');
        rmFitLabel(this._popMainLbl, 168);       // nút rộng 190, chừa bo góc
        this._popAltLbl.setString(altText || '');
        rmFitLabel(this._popAltLbl, 168);

        var mainY = cy + (showAlt ? RM_LPOP_MAIN_Y : RM_LPOP_SOLO_Y);
        this._popMain.setPosition(cx, mainY);
        this._popMainLbl.setPosition(cx, mainY);

        this._popAlt.setVisible(showAlt);
        this._popAltLbl.setVisible(showAlt);
        this._onPopMain = onMain || null;
        this._onPopAlt = onAlt || null;
        this._popup.setVisible(true);
    },

    _hidePopup: function () {
        if (this._popup) this._popup.setVisible(false);
        this._onPopMain = null;
        this._onPopAlt = null;
    },

    /** true = cú chạm đã bị hộp thoại tiêu, đừng để phần sảnh xử lý tiếp. */
    _popupTap: function (loc) {
        if (!this._popup || !this._popup.isVisible()) return false;
        var cb = null;
        if (this._hitRect(loc, this._popMain.getPositionX(),
                          this._popMain.getPositionY(), 200, 70)) {
            cb = this._onPopMain;
        } else if (this._popAlt.isVisible() &&
                   this._hitRect(loc, this._popAlt.getPositionX(),
                                 this._popAlt.getPositionY(), 200, 64)) {
            cb = this._onPopAlt;
        } else {
            return true;   // chạm ra ngoài hai nút: nuốt, KHÔNG đóng hộp
        }
        RMSound.playClick();
        this._hidePopup();
        if (cb) cb();
        return true;
    },

    // ── bảng chọn màn ───────────────────────────────────────────────────

    _openMap: function () {
        if (this._map || this._leaving) return;
        var self = this;
        this._map = new RoyalMatchMap(
            function (n) { self._play(n); },
            function () { self._map = null; self._refresh(); },
            this._bannerH);
        // z 210: trên mọi thứ của sảnh. Bảng có nền đục riêng nên nó che hẳn bìa.
        this.addChild(this._map, 210);
    },

    _play: function (n) {
        if (this._leaving) return;
        if (!RMLevels.has(n)) { RMSound.playDenied(); return; }
        this._leaving = true;
        this._map = null;
        cc.log('RM: PLAY man ' + n);
        this._scene.startGame(n);
    },

    // ── phím back ───────────────────────────────────────────────────────

    /**
     * onKeyReleased, KHÔNG phải onKeyPressed — phím back cứng của Android chỉ bắn
     * sự kiện released qua cocos, bắt ở pressed là bấm back không có gì xảy ra.
     *
     * Ở bìa, back nghĩa là rời game về danh sách game của app, nên đi qua đúng
     * _showExitPopup dùng chung (Popups.js) như Lines7 và mấy game casual khác:
     * người chơi đã quen hộp đó, và nó tự lo phần GameUtils.backToMainScene().
     *
     * Chốt chặn `this._map`: lúc bảng chọn màn đang mở thì chính nó xử lý back
     * (đóng bảng). Bảng có gọi stopPropagation, nhưng thứ tự ưu tiên của listener
     * bàn phím phụ thuộc thứ tự vẽ — tin vào nó không thì có ngày back vừa đóng
     * bảng vừa bật hộp thoát game.
     */
    _initBackKey: function () {
        var self = this;
        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (self._leaving || self._map) return;
                // Hộp mua đồ đang mở thì back = huỷ mua, không phải thoát game.
                if (self._popup && self._popup.isVisible()) {
                    self._hidePopup();
                    return;
                }
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);
    }
});
