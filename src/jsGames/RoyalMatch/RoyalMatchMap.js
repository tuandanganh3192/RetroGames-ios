/**
 * RoyalMatchMap.js — BẢNG CHỌN MÀN: LƯỚI 200 ô, cuộn dọc bằng ngón tay.
 *
 * ══ VÌ SAO TÁCH KHỎI SẢNH ══
 *
 * Trước đây bản đồ nằm ngay trong RoyalMatchLobby và hiện SẴN lúc mở sảnh. Sảnh
 * vì thế không còn chỗ nói game này là game gì: không tên, không hình, chỉ có
 * một dải nút số chạy dọc màn. Mấy game casual khác trong bộ (Galaxy Shooter,
 * Block Blast) đều mở ra bằng một trang bìa — tên game, hình, nút PLAY, dãy đồ
 * đang có — rồi mới tới chỗ chọn màn.
 *
 * Nên bản đồ là một cc.Layer PHỦ LÊN sảnh, mở khi bấm PLAY. Cùng lối với
 * GalaxyWingMap: không đổi scene (không lo xoay màn, không lo mất camera), mở/đóng
 * chỉ là addChild / removeFromParent. Sảnh truyền vào hai hàm:
 *
 *   onPick(n)   người chơi chọn màn n  -> sảnh gọi scene.startGame(n)
 *   onClose()   bấm back / nút X       -> sảnh cập nhật lại số xu
 *
 * ══ VÌ SAO BỎ CON ĐƯỜNG LƯỢN, ĐỔI SANG LƯỚI ══
 *
 * Bản trước là đường đi kiểu Candy Crush: mỗi màn một cái đĩa tròn, bốn màn một
 * chu kỳ sin, hạt đỏ rải nối giữa hai đĩa. Nhìn thẳng vào nó thì thấy ba tật:
 *
 *  1. MỘT KHUNG NHÌN CHỈ ĐƯỢC 7-8 MÀN. Bước dọc 98 điểm mà khung nhìn chỉ cao
 *     ngót 780, nên muốn tới màn 60 là vuốt tám chín nhát. Lưới 4 cột nhét 24-28
 *     màn vào cùng một khung nhìn: gấp hơn ba lần, và số hàng phải cuộn tụt từ
 *     200 xuống 50.
 *  2. CÁI ĐĨA TRÒN KHÔNG CÓ CHỖ GHI GÌ. Đường kính 70 vừa đủ một con số; muốn
 *     nói thêm màn đó đi mấy nước, phá cái gì thì không còn một điểm trống nào.
 *     Người chơi bấm vào một con số mà không biết mình sắp gặp gì.
 *  3. ĐƯỜNG LƯỢN ĂN MẤT BỀ NGANG. Biên độ sin ±72 nghĩa là hai phần ba bề ngang
 *     màn hình chỉ để cái đĩa đi qua, phần còn lại là ảnh phòng ngai vàng.
 *
 * Nên nay mỗi màn là MỘT Ô trong lưới 4 cột: ô mở thì ghi số màn to, icon mục
 * tiêu và số nước; ô chưa mở thì tấm xám + ổ khoá. Hạt đường nối bỏ hẳn — trong
 * lưới nó không nối được cái gì mà chỉ thêm mấy trăm sprite.
 *
 * ══ CHỈ DỰNG NODE CHO HÀNG ĐANG NHÌN THẤY ══
 *
 * 200 ô x (tấm nền 9-slice + số + tới 3 icon) là ngót ba nghìn sprite — dựng hết
 * là máy yếu tụt khung hình ngay ở màn CHỌN MÀN, và dựng chữ thì mỗi cc.LabelTTF
 * trên JSB là một lần vẽ chữ rồi nạp texture. Nên node chỉ dựng cho HÀNG lọt vào
 * khung nhìn (nới mỗi đầu một hàng), và chỉ dựng lại khi CỬA SỔ HÀNG ĐỔI chứ
 * không phải mỗi lần kéo (_winLo/_winHi). Kéo trong phạm vi một hàng thì chỉ có
 * setPosition trên chừng bảy node hàng, không tạo gì cả.
 *
 * Bốn ô của một hàng là con của MỘT node hàng, nên cuộn là 7 lần setPosition chứ
 * không phải 28.
 *
 * ══ NGHỆ THUẬT: KHÔNG VẼ TAY MỘT NÉT NÀO ══
 *
 * Ô vuông bo góc lấy từ chính hai cái nút của bản gốc qua RMAssets.scale9():
 * rm_btn_orange (mọi ô đã mở, nhuộm theo độ khó — xem _tone) và rm_btn_grey (ô
 * khoá).
 * Chúng là ảnh ĐỨNG 156x241 với bán kính bo góc đo được 40, mà scale9() cố ý
 * KHÔNG kéo giãn dọc — nên dải chuyển màu của nút còn nguyên, chỉ thu nhỏ đều.
 * Ô cao hơn rộng một chút (hệ số 1.16) chính là để không phải kéo dọc nhiều.
 *
 * Không dùng rm_border_fill nhuộm màu làm ô: nó là mặt nạ VUÔNG SẮC CẠNH 17x17,
 * ra bốn góc nhọn giữa một game mà mọi thứ đều bo tròn. Cũng không nhuộm lại
 * Scale9Sprite (setColor/setOpacity trên Scale9Sprite của JSB không đáng tin) —
 * ô khoá dùng đúng file nút XÁM của bản gốc thay vì hạ sáng ô xanh.
 *
 * Bẫy đã tránh: không removeAllChildren() trên scene (đây là Layer con, gỡ chính
 * nó thôi); cả file không có DrawNode nào; phím back bắt ở onKeyReleased.
 */

/* global RM_FONT, RM_G, RMLevels, RMAssets, RMProfile, RMSound */

// Hai dải che trên/dưới. Hàng ô cuộn CHUI XUỐNG dưới chúng chứ không biến mất
// giữa màn, nên chúng phải đục và phải chặn chạm (xem _tapAt).
var RM_MAP_TOPBAR = 62;
var RM_MAP_BOTBAR = 46;

/**
 * Số cột. Bốn là con số duy nhất chịu được cả hai đầu:
 *
 * Khung dọc của dự án là 500x800 FIXED_WIDTH (GUIs.runJSGameScene), tức bề ngang
 * LUÔN là 500 điểm dù máy nào. Ba cột ra ô rộng 155 — to quá, một khung nhìn chỉ
 * còn 15 màn và số 200 nằm giữa một tấm mênh mông. Năm cột ra ô rộng 91, mà số
 * màn ba chữ số cỡ 26 đã chiếm 45 điểm và hàng icon mục tiêu cần 3 x 23 + 2 khe:
 * hết chỗ. Bốn cột ra ô 109x126 — vừa đủ ba tầng chữ/icon mà vẫn thấy 6-7 hàng.
 */
var RM_MAP_COLS = 4;

// Ô cao hơn rộng bằng ấy lần. Ba tầng nội dung (số màn / icon mục tiêu / số nước)
// cần chiều cao, mà kéo cao thêm cũng không méo art vì scale9() không giãn dọc.
var RM_MAP_TILE_AR = 1.16;

// Khoảng hở giữa mép nội dung và hai dải che. Nhỏ hơn khe giữa hai hàng một chút
// nên hàng đầu/hàng cuối trông như vừa chui ra từ dưới dải chứ không dính vào nó.
var RM_MAP_BASE = 18;

// Ngón tay đi quá ngần này thì coi là CUỘN chứ không phải chạm chọn màn.
var RM_MAP_SLOP = 9;

/**
 * ══ ĐỘ NHẠY CUỘN + QUÁN TÍNH ══ (#498)
 *
 * "gui map scroll rất chậm, tìm cách làm mỗi lần scroll (vuốt tay) trôi nhanh
 * hơn và có cảm giác có gia tốc hơn."
 *
 * GAIN — lưới đi xa gấp ngần này lần quãng ngón tay. Bảng cao 50 hàng, một
 *   khung nhìn chứa chừng 4 hàng, nên kéo 1:1 thì đi hết bảng mất hơn mười cú
 *   vuốt. 1.9 là chỗ em dừng lại: 2.5 trở lên thì ngón tay nhích một tí là bảng
 *   nhảy cả hàng, mất luôn cảm giác cầm nắm.
 *
 * DECAY — mỗi giây vận tốc còn lại bao nhiêu phần. 0.06 nghĩa là sau 1 giây chỉ
 *   còn 6%, tức cú hất trôi thêm chừng 0.6-0.8 giây rồi tắt. Dùng luỹ thừa theo
 *   dt chứ không trừ dần theo khung: máy tụt khung thì trừ theo khung ra quãng
 *   trôi khác hẳn, cùng một cú vuốt mà lúc đi xa lúc đi gần.
 *
 * STOP — dưới ngần này điểm ảnh/giây thì coi như đứng, tắt hẳn bộ hẹn giờ.
 *   Không có mốc này thì vận tốc giảm theo cấp số nhân không bao giờ chạm 0 và
 *   _layoutMap chạy mãi mãi, ngốn pin cho một chuyển động không ai nhìn thấy.
 *
 * MAXV — trần vận tốc. Vuốt cực nhanh trên máy trả sự kiện thưa có thể ra vài
 *   chục nghìn điểm ảnh/giây; không chặn thì một cú vẩy tay bắn thẳng từ màn 1
 *   sang màn 200.
 */
var RM_MAP_GAIN  = 1.9;
var RM_MAP_DECAY = 0.06;
var RM_MAP_STOP  = 26;
var RM_MAP_MAXV  = 5200;

// Nhiều nhất bao nhiêu icon mục tiêu ghi lên một ô. Quét cả 200 màn thì số mục
// tiêu thật là 1..4, nhưng bốn icon cỡ 23 xếp một hàng là tràn ra khỏi ô rộng 109
// — nên ba, và màn thứ tư thì người chơi thấy ngay trong ván.
var RM_MAP_GOALS = 3;

/**
 * Chữ CÓ VIỀN, dựng bằng 9 cc.LabelTTF chồng lên nhau.
 *
 * cc.LabelTTF.enableStroke tồn tại trên bản web nhưng trên JSB nó đi qua đường vẽ
 * chữ của hệ điều hành, và trên Android thì lặng lẽ không làm gì — chữ trắng trơn
 * nằm trên nền xanh sáng là chìm nghỉm. Nên viền phải dựng thật.
 *
 * Khai ở đây, dùng chung cho cả sảnh (RoyalMatchLobby._mkText gọi vào đây). Là
 * khai báo hàm nên nó được cẩu lên đầu phạm vi toàn cục: file nào nạp trước cũng
 * không sao, miễn cả hai nạp xong trước khi có ai dựng giao diện.
 *
 * Dựng MỘT LẦN rồi chỉ rmSetText, không tạo lại mỗi khung.
 *
 * CHÚ Ý: 9 label nghĩa là 9 lần vẽ chữ + 9 texture. Dùng cho tiêu đề, nút — thứ
 * đếm trên đầu ngón tay. Ô trong lưới thì KHÔNG (28 ô x 9 = 252 texture), ở đó
 * _mkTileText chỉ dựng 2 label (một bóng, một chữ).
 */
function rmOutlineText(text, size, fill, edge) {
    var host = new cc.Node();
    var offs = [[-2, -2], [0, -2], [2, -2], [-2, 0],
                [2, 0], [-2, 2], [0, 2], [2, 2]];
    var subs = [], i, l;
    for (i = 0; i < offs.length; i++) {
        l = new cc.LabelTTF(text, RM_FONT, size);
        l.setColor(edge);
        l.setPosition(offs[i][0], offs[i][1]);
        host.addChild(l, 0);
        subs.push(l);
    }
    l = new cc.LabelTTF(text, RM_FONT, size);
    l.setColor(fill);
    host.addChild(l, 1);
    subs.push(l);
    host.__subs = subs;
    return host;
}

/** Đổi nội dung một cụm chữ do rmOutlineText dựng. */
function rmSetText(host, s) {
    if (!host || !host.__subs) return;
    for (var i = 0; i < host.__subs.length; i++) host.__subs[i].setString(s);
}

var RoyalMatchMap = cc.Layer.extend({

    /**
     * @param {function(number)} onPick   gọi với số màn được chọn
     * @param {function}         onClose  gọi khi đóng bảng
     * @param {number}           bannerH  chiều cao banner đang chiếm mép trên
     */
    ctor: function (onPick, onClose, bannerH) {
        this._super();
        var size = cc.director.getWinSize();
        this._W = size.width;
        this._H = size.height;
        this._onPick  = onPick  || function () {};
        this._onClose = onClose || function () {};
        this._uiFont  = RM_FONT;      // Popups.js dùng chung đọc cờ này
        this._bannerH = bannerH || 0;

        this._scroll = 0;
        this._winLo = -1;
        this._winHi = -1;
        this._rowPool = {};           // chỉ số hàng -> cc.Node chứa 4 ô
        this._info = {};              // số màn -> {moves, w, h, goals[]} đã rút gọn
        this._drag = null;
        this._flingFn = null;         // bộ hẹn giờ cuộn quán tính (#498)
        this._flingV = 0;
        this._busy = false;           // đã chọn màn thì nuốt mọi chạm sau đó
        this._closing = false;

        this._pick = RMProfile.level();
        if (!RMLevels.has(this._pick)) this._pick = RMLevels.max();

        this._measure();
        this._buildBg();
        this._buildMap();
        this._buildBars();
        this._scrollToLevel(this._pick);
        this._initInput();

        // Dựng lại một nhát ở khung hình sau: lúc ctor chạy, cc.view có thể chưa
        // chốt xong khung nhìn thật trên JSB. Rẻ vì cửa sổ chỉ chừng bảy hàng.
        var self = this;
        this.scheduleOnce(function () {
            if (!self._closing) self._layoutMap(true);
        }, 0);

        cc.log('RM map: luoi ' + RM_MAP_COLS + ' cot, o ' + this._tw + 'x' + this._th +
               ', ' + this._rows + ' hang, cao nhat ' + RMProfile.level() +
               '/' + RMLevels.max());
        return true;
    },

    onExit: function () {
        // Bộ hẹn giờ cuộn quán tính (#498) sống theo node; node đi rồi mà nó còn
        // chạy thì mỗi nhịp đụng vào _layoutMap của một bảng đã gỡ.
        this._stopFling();
        if (this._touchLsn) { cc.eventManager.removeListener(this._touchLsn); this._touchLsn = null; }
        if (this._keyLsn)   { cc.eventManager.removeListener(this._keyLsn);   this._keyLsn = null; }
        this._super();
    },

    /** Sảnh gọi lại khi SDK đổi chiều cao banner giữa lúc bảng đang mở. */
    setBannerH: function (h) {
        h = h || 0;
        if (h === this._bannerH || this._closing) return;
        this._bannerH = h;
        this._placeBars();
        this._clampScroll();
        this._layoutMap(true);
        // Số đo ô KHÔNG đổi theo banner: banner ăn vào chiều CAO khung nhìn, còn ô
        // tính theo bề NGANG. Đổi cỡ ô ở đây là dựng lại 28 tấm 9-slice cho một
        // thay đổi mà mắt không thấy.
    },

    // ── số đo lưới ──────────────────────────────────────────────────────

    /**
     * Chốt cỡ ô, khe, lề và số hàng. Tính từ BỀ NGANG màn hình chứ không đóng
     * cứng: khung dọc của dự án là 500 điểm ngang, nhưng file này còn bị mở ở
     * khung NGANG 800x500 khi máy không quay được màn (xem GUIs.runJSGameScene) —
     * lúc đó ô phải rộng ra theo, không thì lưới dồn về giữa còn hai bên trống.
     */
    _measure: function () {
        var cols = RM_MAP_COLS;
        var pad = Math.max(8, Math.round(this._W * 0.03));
        var gap = Math.max(6, Math.round(this._W * 0.022));

        var tw = Math.floor((this._W - pad * 2 - gap * (cols - 1)) / cols);
        if (tw < 40) tw = 40;         // đường lui cho khung hẹp bất thường

        this._tw = tw;
        this._th = Math.round(tw * RM_MAP_TILE_AR);
        this._gap = gap;
        this._rowStep = this._th + gap;
        this._rows = Math.ceil(RMLevels.max() / cols);

        // Phép chia lấy nguyên ở trên bỏ rơi vài điểm; chia đôi phần dư cho hai
        // lề nên lưới nằm CHÍNH GIỮA màn, không lệch sang trái một hai điểm.
        this._padX = Math.round((this._W - (tw * cols + gap * (cols - 1))) / 2);
    },

    /** Tâm ô theo trục ngang, cho cột `c` (0..cols-1). Không phụ thuộc cuộn. */
    _colX: function (c) {
        return this._padX + this._tw / 2 + c * (this._tw + this._gap);
    },

    // ── nền ─────────────────────────────────────────────────────────────

    /**
     * Nền RIÊNG, đục, chứ không để nhìn xuyên xuống sảnh.
     *
     * Đây là lớp PHỦ: sảnh vẫn còn nguyên bên dưới với chân dung vua, nút PLAY và
     * dãy booster. Không che thì cả cụm đó nằm lẫn sau lưới ô, đọc ra một mớ.
     * Dùng lại đúng rm_bg_room của sảnh nên chuyển cảnh không giật màu.
     */
    _buildBg: function () {
        var bg = RMAssets.loose('rm_bg_room', 0);
        var s = bg.getContentSize();
        // s.width > 0: texture chưa vào thì phép chia ra Infinity, mà
        // setScale(Infinity) không ném lỗi — nó đẩy ma trận biến hình thành NaN và
        // trên JSB một node NaN đủ sức làm hỏng cả lượt vẽ.
        if (s.width > 0 && s.height > 0) {
            bg.setScale(Math.max(this._W / s.width, this._H / s.height));
        }
        bg.setPosition(this._W / 2, this._H / 2);
        this.addChild(bg, 0);

        /**
         * ══ NỀN PHẢI TỐI HƠN NỮA ══
         *
         * rm_bg_room là ảnh phòng ngai vàng, sáng và lắm chi tiết. Lưới ô chạy đè
         * lên đó thì số màn và tấm nút phải tranh nhau với hoa văn tường — nhìn
         * rối, chưa kể chân dung vua với dãy booster của sảnh vẫn còn nằm ngay
         * bên dưới lớp phủ này.
         *
         * Hạ sáng bằng setColor chứ không chồng thêm một DrawNode đen: đây là
         * cùng một hiệu quả nhưng ít hơn một lượt vẽ toàn màn, và không phải lo
         * chuyện DrawNode nuốt setOpacity trên JSB.
         */
        bg.setColor(cc.color(96, 104, 128));
        this._bg = bg;
    },

    // ── lưới ────────────────────────────────────────────────────────────

    _buildMap: function () {
        this._mapRoot = new cc.Node();
        // z = 1: nằm DƯỚI hai dải che. Chúng đục nên che luôn phần lưới tràn ra
        // ngoài — khỏi cần ClippingNode (trên JSB nó chạy bằng stencil, có máy vẽ
        // sai, không đáng đổi lấy chút gọn gàng).
        this.addChild(this._mapRoot, 1);
    },

    _viewH: function () {
        return this._H - this._bannerH - RM_MAP_TOPBAR - RM_MAP_BOTBAR;
    },

    _viewY0: function () { return RM_MAP_BOTBAR; },

    /** Mép TRÊN khung nhìn (ngay dưới dải che trên). */
    _viewTop: function () { return this._viewY0() + this._viewH(); },

    /**
     * Chiều cao nội dung, tính theo HÀNG chứ không theo màn: 50 hàng x (cao ô +
     * khe) trừ đi cái khe cuối, cộng hai đầu chừa lề.
     */
    _contentH: function () {
        if (this._rows <= 0) return 0;
        return RM_MAP_BASE * 2 + this._rows * this._th + (this._rows - 1) * this._gap;
    },

    _maxScroll: function () { return Math.max(0, this._contentH() - this._viewH()); },

    _clampScroll: function () {
        if (this._scroll < 0) this._scroll = 0;
        var m = this._maxScroll();
        if (this._scroll > m) this._scroll = m;
    },

    /**
     * Khoảng cách từ MÉP TRÊN nội dung xuống TÂM hàng `r`.
     *
     * Lưới đọc từ trên xuống: hàng 0 là màn 1-4, hàng cuối là màn 197-200. Vì thế
     * mọi phép tính đi theo trục "xuống dưới" rồi đổi dấu một lần ở _rowY — cách
     * này ít dấu trừ lẫn lộn hơn là tính từ đáy như bản đường lượn cũ.
     */
    _rowDepth: function (r) {
        return RM_MAP_BASE + r * this._rowStep + this._th / 2;
    },

    /** Tâm hàng `r` theo toạ độ layer, đã tính cuộn. */
    _rowY: function (r) {
        return this._viewTop() + this._scroll - this._rowDepth(r);
    },

    /**
     * ══ NHẢ TAY RỒI BẢNG CÒN TRÔI ══ (#498)
     *
     * Chạy bằng schedule(fn, 0) — mỗi khung một nhịp — chứ không bằng một
     * cc.moveTo tính sẵn quãng: cú trôi phải DỪNG ĐƯỢC GIỮA CHỪNG khi ngón tay
     * chạm lại, mà action thì đã chốt đích ngay lúc tạo.
     *
     * Chạm mép trên/mép dưới là tắt luôn, không cho nó nảy: bảng chọn màn không
     * phải danh sách iOS, nảy ở đây chỉ làm hàng cuối rung rung khó bấm.
     */
    _startFling: function (v) {
        this._stopFling();
        if (!v || Math.abs(v) < RM_MAP_STOP) return;
        if (v > RM_MAP_MAXV) v = RM_MAP_MAXV;
        if (v < -RM_MAP_MAXV) v = -RM_MAP_MAXV;

        var self = this;
        this._flingV = v;
        this._flingFn = function (dt) {
            if (self._busy || self._closing || self._drag) { self._stopFling(); return; }
            // Khung đầu sau một lần đứng hình có thể to bất thường; chặn lại kẻo
            // một nhịp nhảy mất cả trang.
            if (dt > 0.05) dt = 0.05;

            self._scroll += self._flingV * dt;
            self._flingV *= Math.pow(RM_MAP_DECAY, dt);

            var before = self._scroll;
            self._clampScroll();
            // Bị kẹp lại = đã chạm mép, trôi thêm cũng không đi đâu.
            if (before !== self._scroll) { self._layoutMap(false); self._stopFling(); return; }

            self._layoutMap(false);
            if (Math.abs(self._flingV) < RM_MAP_STOP) self._stopFling();
        };
        this.schedule(this._flingFn, 0);
    },

    _stopFling: function () {
        if (!this._flingFn) return;
        this.unschedule(this._flingFn);
        this._flingFn = null;
        this._flingV = 0;
    },

    _scrollToLevel: function (n) {
        // Nhảy thẳng tới một hàng thì mọi cú trôi đang chạy đều vô nghĩa.
        this._stopFling();
        var r = Math.floor((Math.max(1, n) - 1) / RM_MAP_COLS);
        // 0.45 chứ không 0.5: hàng đang chơi tới nằm hơi CAO hơn giữa khung, nên
        // mắt thấy luôn hai ba hàng khoá phía dưới nó — thứ sắp mở ra.
        this._scroll = this._rowDepth(r) - this._viewH() * 0.45;
        this._clampScroll();
        this._layoutMap(true);
    },

    /**
     * Đặt lại lưới. `force` để dựng lại cả khi cửa sổ không đổi (đổi bố cục).
     */
    _layoutMap: function (force) {
        var step = this._rowStep;
        var view = this._viewH();

        /**
         * Hàng nào có thể lọt khung nhìn. Đo trong hệ "từ mép trên nội dung đi
         * xuống": khung nhìn phủ quãng [scroll, scroll + view], còn hàng r phủ
         * quãng [BASE + r*step, BASE + r*step + th]. Giao nhau là thấy.
         *
         * Nới mỗi đầu MỘT hàng để lúc kéo không thấy ô "bật" ra ở mép.
         */
        var lo = Math.ceil((this._scroll - RM_MAP_BASE - this._th) / step) - 1;
        var hi = Math.floor((this._scroll + view - RM_MAP_BASE) / step) + 1;
        if (lo < 0) lo = 0;
        if (hi > this._rows - 1) hi = this._rows - 1;

        var k;
        if (!force && lo === this._winLo && hi === this._winHi) {
            // Cửa sổ không đổi: chỉ dời node hàng đang có, không tạo/xoá gì.
            for (k in this._rowPool) {
                this._rowPool[k].setPositionY(this._rowY(parseInt(k, 10)));
            }
            return;
        }

        for (k in this._rowPool) {
            var num = parseInt(k, 10);
            if (num < lo || num > hi || force) {
                this._rowPool[k].removeFromParent(true);
                delete this._rowPool[k];
            }
        }

        for (var r = lo; r <= hi; r++) {
            if (!this._rowPool[r]) {
                var row = this._makeRow(r);
                this._mapRoot.addChild(row, 1);
                this._rowPool[r] = row;
            }
            this._rowPool[r].setPosition(0, this._rowY(r));
        }
        this._winLo = lo;
        this._winHi = hi;
    },

    /**
     * Một HÀNG: node neo tại x = 0 (nên toạ độ x của ô con là toạ độ màn hình),
     * y = tâm hàng. Cuộn chỉ dời node này, bốn ô con đứng yên trong lòng nó.
     */
    _makeRow: function (r) {
        var host = new cc.Node();
        var tiles = [];
        for (var c = 0; c < RM_MAP_COLS; c++) {
            var n = r * RM_MAP_COLS + c + 1;
            if (n > RMLevels.max()) break;      // hàng cuối có thể thiếu ô
            var tile = this._makeTile(n);
            tile.__cx = this._colX(c);          // tâm CỐ ĐỊNH, dùng để dò chạm
            tile.setPosition(tile.__cx, 0);
            host.addChild(tile, 1);
            tiles.push(tile);
        }
        host.__tiles = tiles;
        return host;
    },

    /**
     * Thông tin gọn của một màn, để ghi lên ô: số nước, cỡ lưới, tối đa 3 mục tiêu.
     *
     * Đệm lại trong `this._info` chứ không gọi RMLevels.decode mỗi lần dựng ô:
     * decode dựng 5 mảng cỡ 100 phần tử và giải chuỗi hex bằng ~200 lần parseInt.
     * Nó CÓ đệm riêng bên trong, nhưng kéo qua lại 50 hàng là dựng ô đi dựng ô lại
     * hàng nghìn lần, mà mỗi lần đều phải quét mảng cỏ/mật để lọc mục tiêu rỗng —
     * bản rút gọn ở đây chỉ vài chục byte một màn.
     *
     * ══ MỤC TIÊU RỖNG KHÔNG ĐƯỢC LÊN Ô ══
     *
     * 23 màn (71-75, 78, 79, 87...) khai mục tiêu GRASS/HONEY mà lưới không có ô
     * cỏ/mật nào; RMBoard._capGoals hạ chúng về 0 lúc vào ván (xem chú thích dài ở
     * RoyalMatchGameLayer). Nếu ở đây cứ vẽ ra thì ô hứa một việc mà trong ván
     * không tồn tại. Nên lọc đúng hai loại đó bằng cách soi thẳng mảng lớp phủ.
     */
    _levelInfo: function (n) {
        var got = this._info[n];
        if (got) return got;

        var out = { moves: 0, w: 0, h: 0, goals: [], bonus: false };
        var lv = null;
        try {
            lv = RMLevels.decode(n);
        } catch (ex) {
            cc.log('RM map: giai ma man ' + n + ' hong - ' + ex);
        }
        if (!lv) {
            cc.log('RM map: khong co du lieu man ' + n);
            this._info[n] = out;
            return out;
        }

        out.moves = lv.moves;
        out.w = lv.w;
        out.h = lv.h;
        // Màn thưởng xu — xem RMLevels.isBonus. Ô của nó mặc áo vàng và ghi
        // BONUS thay cho số nước, để người chơi biết trước đây là quà chứ
        // không phải màn đố bị hỏng.
        out.bonus = RMLevels.isBonus(n);

        var i, hasGrass = false, hasHoney = false;
        for (i = 0; i < lv.grass.length; i++) { if (lv.grass[i]) { hasGrass = true; break; } }
        for (i = 0; i < lv.honey.length; i++) { if (lv.honey[i]) { hasHoney = true; break; } }

        for (i = 0; i < lv.goals.length && out.goals.length < RM_MAP_GOALS; i++) {
            var g = lv.goals[i];
            if (!g || g.count <= 0) continue;
            if (g.type === RM_G.GRASS && !hasGrass) continue;
            if (g.type === RM_G.HONEY && !hasHoney) continue;
            out.goals.push(g.type);
        }

        this._info[n] = out;
        return out;
    },

    /**
     * Chữ trên ô: MỘT bóng + MỘT chữ, không phải viền 9 lớp.
     *
     * Một khung nhìn có tới 28 ô. Dùng rmOutlineText cho mỗi con số là 252 lần vẽ
     * chữ và 252 texture — và tệ hơn: mỗi lần ngón tay kéo qua một hàng là dựng
     * thêm 36 cái nữa, đủ để thấy khựng. Hai lớp thì số vẫn nổi trên tấm nút mà
     * chi phí chỉ bằng 2/9.
     */
    _mkTileText: function (s, size, fill, edge) {
        var host = new cc.Node();
        var sh = new cc.LabelTTF(s, RM_FONT, size);
        sh.setColor(edge);
        sh.setPosition(1, -2);
        host.addChild(sh, 0);
        var l = new cc.LabelTTF(s, RM_FONT, size);
        l.setColor(fill);
        host.addChild(l, 1);
        return host;
    },

    /**
     * ══ MÀU Ô CHẠY DẦN THEO ĐỘ KHÓ ══
     *
     * "màu slot level ở map thay đổi dần theo cấp, thể hiện độ khó tăng dần."
     * Xanh lá (dễ) → cốm → hổ phách → cam → đỏ (khó), kéo dài đủ 200 màn.
     *
     * Nhuộm rm_btn_ORANGE chứ không phải rm_btn_green hay rm_btn_grey, và đó là
     * điểm mấu chốt chứ không phải chuyện tuỳ tiện chọn ảnh:
     *
     *   setColor nhân màu ảnh với màu nhuộm rồi chia 255, nên kênh nào ảnh gốc
     *   đã tối thì nhuộm cách gì cũng không sáng lên được.
     *     rm_btn_green (108,165,1)  — kênh đỏ chỉ 108, không bao giờ ra cam/đỏ
     *     rm_btn_grey  (122,132,153)— cả ba kênh đều tối, nhuộm ra màu đục
     *     rm_btn_orange(255,177,0)  — đỏ CHẠM TRẦN, nên hạ đỏ xuống là ra xanh
     *                                 lá, để nguyên là cam, hạ lục là ra đỏ
     *
     * Vậy chỉ mình rm_btn_orange đi hết được dải màu cần dùng. Nhân tiện nó đúng
     * bằng cỡ và bán kính bo góc của rm_btn_green (156x241, r 40) nên hình dáng
     * ô không đổi một điểm ảnh nào.
     *
     * Trả về màu NHUỘM (`mul`), màu THẬT SỰ HIỆN RA sau khi nhân (`out`, dùng để
     * tính viền chữ cho ăn tông), và màu viền chữ sẫm (`edge`).
     */
    _tone: function (n) {
        // Mốc nhuộm. Giữa hai mốc thì nội suy thẳng.
        var K = [[1, 70, 255], [50, 150, 255], [100, 255, 255],
                 [150, 255, 190], [200, 235, 90]];
        var i, a = K[0], b = K[K.length - 1], t = 0;
        if (n <= K[0][0]) { a = b = K[0]; }
        else if (n >= K[K.length - 1][0]) { a = b = K[K.length - 1]; }
        else {
            for (i = 0; i < K.length - 1; i++) {
                if (n >= K[i][0] && n <= K[i + 1][0]) {
                    a = K[i]; b = K[i + 1];
                    t = (n - a[0]) / (b[0] - a[0]);
                    break;
                }
            }
        }
        var r = Math.round(a[1] + (b[1] - a[1]) * t);
        var g = Math.round(a[2] + (b[2] - a[2]) * t);

        // Ảnh gốc là (255,177,0): nhân xong thì đỏ = r, lục = 177·g/255, lam = 0.
        var or_ = r, og = Math.round(177 * g / 255);
        return {
            mul:  cc.color(r, g, 0),
            out:  cc.color(or_, og, 0),
            edge: cc.color(Math.round(or_ * 0.34), Math.round(og * 0.34), 8)
        };
    },

    /**
     * Một Ô: tấm nút bo góc + nội dung.
     *
     *   MỞ RỒI      màu theo độ khó (_tone) — số màn to, icon mục tiêu, số nước
     *   ĐANG TỚI    cùng màu + viền vàng + nhịp phập phồng
     *   CÒN KHOÁ    xám      — ổ khoá to giữa ô, số màn mờ dưới chân
     *
     * Ô khoá vẫn ghi SỐ (rất mờ): kéo giữa 200 màn mà chỉ thấy một rừng ổ khoá
     * giống hệt nhau thì không đọc ra mình đang nhìn đoạn nào.
     *
     * Không ghi số nước / mục tiêu cho ô khoá: đó là chỗ đáng để người chơi tò mò,
     * và cũng là 4 label bớt đi cho mỗi hàng chưa mở.
     */
    _makeTile: function (n) {
        var host = new cc.Node();
        var unlocked = RMProfile.unlocked(n);
        var isPick = (n === this._pick);
        var TW = this._tw, TH = this._th;

        var tone = unlocked ? this._tone(n) : null;

        // Ô đang chơi tới đeo thêm một viền vàng: cả bàn giờ đều có màu nên chỉ
        // mỗi nhịp phập phồng thì chưa đủ để nó nổi lên. Cùng thủ pháp với nút
        // SHUFFLE trong ván (RoyalMatchGameLayer.js:2129) — đặt một tấm nút to
        // hơn 8 điểm nằm dưới, phần thò ra chính là cái viền.
        // Ô màn thưởng cũng đeo viền, nhưng viền VÀNG KIM đậm hơn viền kem của
        // ô đang chơi tới — hai thứ khác nghĩa nên không được giống nhau. Ô vừa
        // là màn thưởng vừa là ô đang tới thì viền kem thắng: cái người chơi
        // cần biết trước hết là "mình đang ở đâu".
        var isBonus = unlocked && RMLevels.isBonus(n);
        if (unlocked && (isPick || isBonus)) {
            var rim = RMAssets.scale9('rm_btn_orange', TW + 8, TH + 8);
            if (rim) {
                rim.setColor(isPick ? cc.color(255, 252, 214)
                                    : cc.color(255, 214, 64));
                host.addChild(rim, -1);
            }
        }

        var art = unlocked ? 'rm_btn_orange' : 'rm_btn_grey';
        var bg = RMAssets.scale9(art, TW, TH);
        if (bg) {
            if (tone) bg.setColor(tone.mul);
            host.addChild(bg, 0);
        } else {
            cc.log('RM map: thieu anh o ' + art);
        }

        if (unlocked) {
            var info = this._levelInfo(n);

            // Số màn: tầng trên cùng của ô. Cỡ theo chiều cao ô nên đổi số cột là
            // chữ tự co theo, không phải dò lại bằng tay.
            // Viền chữ lấy màu SẪM của chính tông ô, không còn hai màu cứng:
            // ô màn 1 xanh lá mà viền chữ nâu, hay ô màn 200 đỏ mà viền xanh lá,
            // đều đọc ra là bẩn.
            var num = this._mkTileText(String(n), Math.round(TH * 0.24),
                cc.color(255, 255, 255), tone.edge);
            num.setPosition(0, Math.round(TH * 0.26));
            host.addChild(num, 2);

            // Hàng icon mục tiêu: tầng giữa. Icon lấy từ ATLAS nên thêm chúng
            // không sinh texture mới, khác hẳn chữ.
            var g = info.goals, i;
            if (g.length) {
                var isz = Math.round(TW * (g.length >= 3 ? 0.20 : 0.24));
                var istep = Math.round(TW * 0.26);
                var x0 = -istep * (g.length - 1) / 2;
                for (i = 0; i < g.length; i++) {
                    var ic = RMAssets.goalIcon(g[i], isz);
                    if (!ic) continue;
                    ic.setPosition(x0 + istep * i, -Math.round(TH * 0.05));
                    host.addChild(ic, 2);
                }
            }

            // Số nước: tầng dưới. Ghi kèm chữ MOVES vì một con số trơ trọi dưới
            // chân ô rất dễ đọc thành điểm cao hay số sao.
            //
            // Chữ KEM trên ô tối, TRẮNG trên ô sáng: kem nằm trên mặt hổ phách là
            // hai tông sáng cạnh nhau, đọc phải nhìn kỹ. Trước đây phân theo
            // isPick, giờ ô nào cũng có màu riêng nên phải xét ĐỘ SÁNG thật của
            // tông (out) — chỉ mấy màn giữa dải mới đủ sáng để cần chữ trắng.
            var lum = tone.out.r * 0.3 + tone.out.g * 0.6;
            // Màn thưởng ghi BONUS thay số nước: số nước ở đó chẳng nói lên gì
            // (20 nước cho một bàn quét sạch trong một hai cú), còn chữ BONUS
            // thì trả lời đúng câu người chơi sẽ hỏi khi thắng chớp nhoáng.
            var mv = this._mkTileText(
                info.bonus ? 'BONUS' : (String(info.moves) + ' MOVES'),
                Math.round(TH * (info.bonus ? 0.125 : 0.105)),
                info.bonus ? cc.color(255, 236, 140)
                           : ((lum > 190) ? cc.color(255, 255, 255) : cc.color(255, 246, 196)),
                tone.edge);
            mv.setPosition(0, -Math.round(TH * 0.32));
            host.addChild(mv, 2);
        } else {
            var lk = RMAssets.lock(Math.round(TW * 0.34));
            if (lk) {
                lk.setPosition(0, Math.round(TH * 0.06));
                host.addChild(lk, 2);
            }
            // Số màn của ô khoá: đặt ở -0,31 TH thì mép dưới chữ rơi đúng vào
            // đường viền bo của `rm_btn_grey` — đọc ra là chữ bị đè. Kéo lên
            // -0,23 TH: chân chữ nằm gọn trong lòng ô, mà vẫn còn khoảng cách
            // với ổ khoá ở trên nên không dính thành một khối.
            var dim = new cc.LabelTTF(String(n), RM_FONT, Math.round(TH * 0.13));
            dim.setColor(cc.color(228, 234, 246));
            dim.setOpacity(130);
            dim.setPosition(0, -Math.round(TH * 0.23));
            host.addChild(dim, 2);
        }

        // Ô đang chơi tới phập phồng nhẹ. cc.Action lặp, KHÔNG phải vẽ lại mỗi
        // khung — vẽ lại mỗi khung là con bug SIGSEGV đã trả giá ở game khác.
        if (isPick && unlocked) {
            host.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(0.55, 1.05), cc.scaleTo(0.55, 1.0))));
        }

        host.__level = n;
        host.__unlocked = unlocked;
        return host;
    },

    // ── hai dải che ─────────────────────────────────────────────────────

    _buildBars: function () {
        this._topStrip = RMAssets.bar(this._W, RM_MAP_TOPBAR, false);
        this.addChild(this._topStrip, 5);

        this._botStrip = RMAssets.bar(this._W, RM_MAP_BOTBAR, true);
        this.addChild(this._botStrip, 5);

        this._title = rmOutlineText('SELECT LEVEL', 22,
            cc.color(255, 255, 255), cc.color(20, 52, 104));
        this.addChild(this._title, 6);

        // Nút đóng: đĩa đỏ gốc + chữ X. Bộ art không có ảnh dấu nhân nào, mà vẽ
        // tay hai gạch chéo bằng DrawNode thì lại là hình tự chế — chữ X của đúng
        // font game đọc rõ hơn và không phá luật "chỉ dùng resource gốc".
        this._closeBtn = new cc.Node();
        var disc = RMAssets.loose('rm_btn_red', 44);
        if (disc) this._closeBtn.addChild(disc, 0);
        var x = rmOutlineText('X', 20, cc.color(255, 255, 255), cc.color(112, 20, 20));
        x.setPosition(0, 1);
        this._closeBtn.addChild(x, 1);
        this.addChild(this._closeBtn, 6);

        this._hint = new cc.LabelTTF('TAP A LEVEL TO PLAY', RM_FONT, 15);
        this._hint.setColor(cc.color(255, 238, 170));
        this.addChild(this._hint, 6);

        this._placeBars();
    },

    _placeBars: function () {
        var W = this._W, top = this._H - this._bannerH;
        // Gốc toạ độ của bar() là MÉP DƯỚI thanh; bản lật (flip) thì là mép TRÊN.
        this._topStrip.setPosition(W / 2, top - RM_MAP_TOPBAR);
        this._botStrip.setPosition(W / 2, RM_MAP_BOTBAR);

        this._title.setPosition(W / 2, top - RM_MAP_TOPBAR / 2);
        this._closeBtn.setPosition(38, top - RM_MAP_TOPBAR / 2);
        this._hint.setPosition(W / 2, RM_MAP_BOTBAR / 2);
    },

    // ── chạm ────────────────────────────────────────────────────────────

    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t, ev) {
                // Chặn cứng chứ không trông vào swallowTouches: _close() gỡ chính
                // listener này ngay giữa lúc nó đang chạy, mà cocos chỉ nuốt chạm
                // khi listener còn đăng ký — thiếu dòng này thì bấm X vừa đóng bảng
                // vừa bấm xuyên trúng nút PLAY của sảnh nằm dưới, mở lại ngay.
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (self._busy || self._closing) return true;
                var loc = t.getLocation();
                // Chạm là DỪNG cú trôi đang chạy — ngón tay bao giờ cũng thắng.
                self._stopFling();
                self._drag = { y0: loc.y, s0: self._scroll, moved: 0,
                               v: 0, tLast: Date.now() };
                return true;
            },
            onTouchMoved: function (t) {
                if (!self._drag || self._busy) return;
                var loc = t.getLocation();
                var d = self._drag;
                var prev = (d.yLast === undefined) ? d.y0 : d.yLast;
                d.moved += Math.abs(loc.y - prev);

                /*
                 * ══ VẬN TỐC NGÓN TAY, LỌC TRUNG BÌNH TRƯỢT ══ (#498)
                 *
                 * Lấy vận tốc của ĐÚNG hai điểm cuối thì nó nhảy loạn: bản
                 * Android trả sự kiện chạm không đều nhịp, có khung dt = 1 ms
                 * và ra vận tốc vống lên chục lần. Trộn 65% giá trị mới với
                 * 35% cũ cho ra con số bám tay mà không giật.
                 *
                 * Chặn dt tối thiểu 8 ms cũng vì lý do đó (một khung 60 fps là
                 * 16 ms, nên 8 đã là rất rộng rãi).
                 */
                var now = Date.now();
                var dt = (now - d.tLast) / 1000;
                if (dt < 0.008) dt = 0.008;
                d.tLast = now;
                d.v = (loc.y - prev) / dt * 0.65 + d.v * 0.35;

                d.yLast = loc.y;
                /*
                 * CỘNG, không trừ. _rowY = viewTop + scroll - depth, nên scroll
                 * tăng là cả lưới đi LÊN. Muốn lưới đi theo ngón tay (vuốt lên
                 * là màn cao hơn hiện ra từ mép dưới) thì scroll phải tăng theo
                 * quãng ngón tay đi lên. Bản trừ làm cuộn NGƯỢC: vuốt lên lại
                 * quay về màn 1 — vuốt thử trên máy thật mới thấy.
                 *
                 * RM_MAP_GAIN: "gui map scroll rất chậm". Bảng có 50 hàng, kéo
                 * 1:1 thì đi từ màn 1 tới màn 200 mất cả chục cú vuốt hết chiều
                 * cao màn hình. Nhân quãng lên là cách rẻ nhất và vẫn "dính
                 * tay" — hơn là ép người chơi vuốt nhiều lần.
                 */
                self._scroll = d.s0 + (loc.y - d.y0) * RM_MAP_GAIN;
                self._clampScroll();
                self._layoutMap(false);
            },
            onTouchEnded: function (t) {
                var d = self._drag;
                self._drag = null;
                if (self._busy || self._closing) return;
                // Ngưỡng đặt trên TỔNG quãng ngón tay đi, không phải khoảng cách
                // đầu-cuối: vuốt lên rồi xuống về đúng chỗ cũ vẫn là vuốt.
                if (d && d.moved >= RM_MAP_SLOP) {
                    // Nhả tay ra thì bảng còn trôi tiếp rồi mới đứng lại (#498).
                    // Không có đoạn này thì cuộn "chết" ngay lúc nhấc ngón, cảm
                    // giác như kéo một tấm ván nặng chứ không phải hất một cuộn
                    // giấy.
                    if (d) self._startFling(d.v * RM_MAP_GAIN);
                    return;
                }
                self._tapAt(t.getLocation());
            },
            onTouchCancelled: function () { self._drag = null; }
        });
        cc.eventManager.addListener(this._touchLsn, this);

        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                self._close();
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);
    },

    _tapAt: function (loc) {
        var top = this._H - this._bannerH;

        var c = this._closeBtn.getPosition();
        var dx = loc.x - c.x, dy = loc.y - c.y;
        if (dx * dx + dy * dy <= 30 * 30) {
            RMSound.playClick();
            this._close();
            return;
        }

        // Chạm rơi vào một trong hai dải che thì dừng ở đây: hàng đang trôi phía
        // sau chúng vẫn còn trong _rowPool, không chặn là bấm trúng một màn mà
        // mình không hề nhìn thấy.
        if (loc.y <= RM_MAP_BOTBAR || loc.y >= top - RM_MAP_TOPBAR) return;

        var hw = this._tw / 2, hh = this._th / 2;
        for (var k in this._rowPool) {
            var row = this._rowPool[k];
            var ry = row.getPositionY();
            if (Math.abs(loc.y - ry) > hh) continue;      // không phải hàng này
            var tiles = row.__tiles;
            for (var i = 0; i < tiles.length; i++) {
                var nd = tiles[i];
                // Dò theo tâm CỐ ĐỊNH (__cx), không theo getPosition: ô đang chạy
                // hoạt ảnh rung ngang thì getPosition trả chỗ tức thời, bấm hai
                // nhát liền vào cùng một ô khoá là nhát sau trượt.
                if (Math.abs(loc.x - nd.__cx) > hw) continue;
                if (!nd.__unlocked) {
                    this._denyTile(nd);
                    return;
                }
                this._pickNode(nd);
                return;
            }
            return;   // đúng hàng, nhưng rơi vào khe giữa hai ô
        }
    },

    /**
     * Ô khoá: rung ngang một nhịp + đổi dòng gợi ý dưới chân màn.
     *
     * Rung thay vì bật hộp thoại: chạm nhầm ô khoá là chuyện xảy ra liên tục, mỗi
     * lần một hộp phải bấm OK thì phiền hơn chính cái lỗi.
     */
    _denyTile: function (nd) {
        nd.stopAllActions();
        nd.setPosition(nd.__cx, 0);
        nd.runAction(cc.sequence(
            cc.moveBy(0.05, cc.p(7, 0)),  cc.moveBy(0.05, cc.p(-14, 0)),
            cc.moveBy(0.05, cc.p(12, 0)), cc.moveBy(0.05, cc.p(-5, 0))));
        RMSound.playDenied();
        if (this._hint) {
            this._hint.setString('CLEAR LEVEL ' + RMProfile.level() + ' TO UNLOCK');
            this._hint.setColor(cc.color(255, 176, 176));
        }
    },

    _pickNode: function (nd) {
        this._busy = true;
        RMSound.playClick();

        // Nhấn xuống rồi bung ra trước khi vào ván: một phần tư giây đó là phản
        // hồi duy nhất báo "đã nhận lệnh", bỏ đi thì màn hình đổi đột ngột và
        // người chơi không chắc mình vừa bấm trúng ô nào.
        var self = this, n = nd.__level;
        var go = function () {
            if (self._touchLsn) { cc.eventManager.removeListener(self._touchLsn); self._touchLsn = null; }
            if (self._keyLsn)   { cc.eventManager.removeListener(self._keyLsn);   self._keyLsn = null; }
            cc.log('RM map: chon man ' + n);
            self._onPick(n);
        };
        nd.stopAllActions();
        nd.setScale(1);
        nd.runAction(cc.sequence(
            cc.scaleTo(0.07, 0.88), cc.scaleTo(0.10, 1.14), cc.callFunc(go)));
    },

    _close: function () {
        if (this._closing) return;
        this._closing = true;
        this._stopFling();
        if (this._touchLsn) { cc.eventManager.removeListener(this._touchLsn); this._touchLsn = null; }
        if (this._keyLsn)   { cc.eventManager.removeListener(this._keyLsn);   this._keyLsn = null; }
        this.removeFromParent();
        this._onClose();
    }
});
