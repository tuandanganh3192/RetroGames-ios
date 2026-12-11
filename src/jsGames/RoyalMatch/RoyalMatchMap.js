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
 * Nên nay mỗi màn là MỘT Ô trong lưới (từ 02/11 là 3 cột thùng gỗ — xem phần
 * NGHỆ THUẬT bên dưới). Hạt đường nối bỏ hẳn — trong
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
 * Các ô của một hàng là con của MỘT node hàng, nên cuộn là 7 lần setPosition chứ
 * không phải 28.
 *
 * ══ NGHỆ THUẬT: FARM MATCH KIỂU 2 (anh chọn 02/11) ══
 *
 * "Do có tận 200 level nên chọn select table phương án 2 và kéo xuống đc": mockup
 * km_lv4.png ô 2 — trong kho thóc, lưới 3 cột THÙNG GỖ. Màn đang tới là thùng XANH
 * viền vàng (số màn + icon mục tiêu + "n MOVES"), màn đã qua là thùng gỗ + huy hiệu
 * tick, màn khoá là thùng gỗ + ổ khoá; thanh xanh SELECT LEVEL + nút X đỏ bên phải,
 * thanh dưới "TAP A LEVEL TO PLAY" có hoa cúc. Mọi mảnh do Codex vẽ, cắt bằng
 * tools/km_levels.py (rm_map_*). Không nhuộm màu theo độ khó nữa: mockup để mọi
 * thùng cùng màu gỗ, chỉ thùng đang tới là xanh.
 *
 * ══ MỞ BẢNG = ĐỔI TRANG, CÁC CỤM HIỆN LẦN LƯỢT (anh 05/11 "wow") ══
 *
 * Nền kho thóc mờ vào, thanh SELECT LEVEL trượt từ trên, thanh dưới trồi từ đáy,
 * các thùng bung theo hàng (lệch cột) — trọn ~0,7 s; thùng đang tới bung xong thì
 * phập phồng + quầng vàng sáng nhịp phía sau. Nhịp ở RM_WOW (Defs). Hai thanh trượt
 * bằng NODE NHÓM (_topGrp / _botGrp) mà _placeBars không đặt chỗ (moveTo cộng dồn);
 * thùng chỉ đổi CỠ, hàng không dời — _tapAt đo theo chỗ cuối nên bấm được ngay.
 * Chỉ các hàng có mặt lúc mở mới bung; hàng lọt vào khi cuộn thì hiện thẳng.
 *
 * Bẫy đã tránh: không removeAllChildren() trên scene (đây là Layer con, gỡ chính
 * nó thôi); cả file không có DrawNode nào; phím back bắt ở onKeyReleased.
 */

/* global RM_FONT, RM_G, RMLevels, RMAssets, RMProfile, RMSound, RM_WOW, rmPopIn */

// Hai dải che trên/dưới. Hàng ô cuộn CHUI XUỐNG dưới chúng chứ không biến mất
// giữa màn, nên chúng phải đục và phải chặn chạm (xem _tapAt).
var RM_MAP_TOPBAR = 64;      // rm_map_bar_top rộng 520 -> cao 64
var RM_MAP_BOTBAR = 58;      // rm_map_bar_bot rộng 520 -> cao 60, chừa 2 cho mép gỗ

/**
 * Số cột: BA, như mockup kiểu 2 anh chọn — thùng to 110 điểm (0,22 bề ngang), lề
 * hai bên rộng để thấy đèn bão + hướng dương của kho thóc. 200 màn thành 67 hàng;
 * cuộn có quán tính (GAIN/DECAY bên dưới) và chỉ dựng node cho hàng đang thấy nên
 * thêm hàng không tốn gì.
 */
var RM_MAP_COLS = 3;

// Thùng (cả bóng đổ) vuông: tools/km_levels.py đã kéo ảnh cho vuông như mockup.
var RM_MAP_TILE_AR = 1.0;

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
    // chữ nét theo độ phân giải máy: rmTTF (Defs) — anh 09/12 "text slot coin nhòe"
    var subs = [], i, l;
    for (i = 0; i < offs.length; i++) {
        l = rmTTF(text, size);
        l.setColor(edge);
        l.setPosition(offs[i][0], offs[i][1]);
        host.addChild(l, 0);
        subs.push(l);
    }
    l = rmTTF(text, size);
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
        // iOS dọc: vùng tai thỏ / Dynamic Island (đv thiết kế) -> dải che trên (SELECT LEVEL + X) hạ xuống, phần tai thỏ
        // phía trên phủ bằng mái rơm + dây hoa (RMAssets.notchDecor, _buildBars). Android / portal cũ = 0 -> y như cũ.
        this._st = rmSafeTop();
        this._notchDeco = null;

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
        // Hàng dựng trong lúc _entering bật thì thùng bung lần lượt (_makeTile).
        this._entering = true;
        this._scrollToLevel(this._pick);
        this._initInput();
        this._enterFx();

        // Dựng lại một nhát ở khung hình sau: lúc ctor chạy, cc.view có thể chưa
        // chốt xong khung nhìn thật trên JSB. Rẻ vì cửa sổ chỉ chừng bảy hàng.
        // Hàng dựng lại ở đây vẫn bung (cú bung chạy lại từ đầu, trễ một khung —
        // khung trước thùng còn ở cỡ 0 nên không thấy giật); xong thì tắt cờ: hàng lọt
        // vào khi cuộn hiện thẳng.
        var self = this;
        this.scheduleOnce(function () {
            if (!self._closing) self._layoutMap(true);
            self._entering = false;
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

    /** Mở bảng: nền mờ vào, hai thanh trượt vào từ hai mép (nhóm node, xem đầu file). */
    _enterFx: function () {
        var F = RM_WOW;
        this._bg.setOpacity(0);
        this._bg.runAction(cc.fadeIn(F.mapFade));
        this._topGrp.setPosition(0, RM_MAP_TOPBAR + 24 + this._st);     // iOS: + tai thỏ -> thanh + mái rơm bắt đầu ngoài màn
        this._topGrp.runAction(cc.moveTo(F.mapBarT, cc.p(0, 0)).easing(cc.easeBackOut()));
        this._botGrp.setPosition(0, -(RM_MAP_BOTBAR + 24));
        this._botGrp.runAction(cc.moveTo(F.mapBarT, cc.p(0, 0)).easing(cc.easeBackOut()));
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
        // Mockup kiểu 2: thùng 0,22 bề ngang, khe ngang 0,028, bước hàng 0,256 (500 ->
        // 110 / 14 / 128). Khung ngang 800 thì vẫn theo tỉ lệ đó, chỉ chặn trên ở
        // phép chia đều để ba thùng không bao giờ tràn màn.
        gap = Math.round(this._W * 0.028);
        tw = Math.min(Math.round(this._W * 0.22), Math.floor((this._W - pad * 2 - gap * (cols - 1)) / cols));
        if (tw < 40) tw = 40;         // đường lui cho khung hẹp bất thường

        this._tw = tw;
        this._th = Math.round(tw * RM_MAP_TILE_AR);
        this._gap = gap;
        this._gapY = Math.max(gap, Math.round(tw * 128 / 110) - this._th);
        this._rowStep = this._th + this._gapY;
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
     * Nền RIÊNG, đục, chứ không để nhìn xuyên xuống sảnh (đây là lớp PHỦ, sảnh vẫn
     * còn nguyên bên dưới): kho thóc của mockup kiểu 2, Codex vẽ lại không UI
     * (rm_map_bg) — giữa là vách ván trơn cho lưới thùng chạy lên, đèn bão + hướng
     * dương + rơm ở hai bên.
     *
     * Ảnh 2:3 phủ DẢI GIỮA HAI THANH chứ không phủ cả màn: phủ cả màn 9:16 thì phải
     * phóng theo chiều cao, cắt mất 46 điểm mỗi mép — đúng chỗ hai ngọn đèn bão của
     * mockup. Hai thanh đục che phần trên/dưới nên ảnh chỉ cần kín dải giữa; banner
     * (nếu có) nằm trên thanh trên. Banner đổi cỡ thì _placeBars gọi lại hàm này.
     */
    _buildBg: function () {
        var bg = RMAssets.loose('rm_map_bg', 0);
        this.addChild(bg, 0);
        this._bg = bg;
        this._fitBg();
    },

    _fitBg: function () {
        var bg = this._bg, s = bg.getContentSize();
        var y0 = RM_MAP_BOTBAR, y1 = this._H - this._bannerH - this._st - RM_MAP_TOPBAR;
        // s.width > 0: texture chưa vào thì phép chia ra Infinity, mà
        // setScale(Infinity) không ném lỗi — nó đẩy ma trận biến hình thành NaN và
        // trên JSB một node NaN đủ sức làm hỏng cả lượt vẽ.
        if (s.width > 0 && s.height > 0) {
            bg.setScale(Math.max(this._W / s.width, (y1 - y0) / s.height));
        }
        bg.setPosition(this._W / 2, (y0 + y1) / 2);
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
        return this._H - this._bannerH - this._st - RM_MAP_TOPBAR - RM_MAP_BOTBAR;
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
        return RM_MAP_BASE * 2 + this._rows * this._th + (this._rows - 1) * this._gapY;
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
                var row = this._makeRow(r, this._entering ? r - lo : -1);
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
     * y = tâm hàng. Cuộn chỉ dời node này, các ô con đứng yên trong lòng nó.
     */
    _makeRow: function (r, k) {
        var host = new cc.Node();
        var tiles = [], F = RM_WOW;
        for (var c = 0; c < RM_MAP_COLS; c++) {
            var n = r * RM_MAP_COLS + c + 1;
            if (n > RMLevels.max()) break;      // hàng cuối có thể thiếu ô
            // k = thứ tự hàng trong khung lúc mở bảng (-1: hiện thẳng, không bung).
            var tile = this._makeTile(n, k >= 0 ? F.mapTileAt + k * F.mapRowGap + c * F.mapColGap : -1);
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
        var sh = rmTTF(s, size);
        sh.setColor(edge);
        sh.setPosition(1, -2);
        host.addChild(sh, 0);
        var l = rmTTF(s, size);
        l.setColor(fill);
        host.addChild(l, 1);
        return host;
    },

    /**
     * Số màn trên thùng: chữ kem viền nâu sẫm như mockup. Viền 4 nhãn chéo (+1 nhãn
     * chữ) chứ không 8 như rmOutlineText: mỗi hàng mới lọt vào khung là 3 thùng
     * dựng chữ cùng lúc, 5 nhãn/ô vẫn ngang 4 ô x 4 nhãn của lưới cũ.
     */
    _mkNum: function (s, size) {
        var host = new cc.Node();
        var offs = [[-2, -1], [2, -1], [-1, -3], [1, 1]];
        for (var i = 0; i < offs.length; i++) {
            var e = rmTTF(s, size);
            e.setColor(cc.color(74, 38, 12));
            e.setPosition(offs[i][0], offs[i][1]);
            host.addChild(e, 0);
        }
        var l = rmTTF(s, size);
        l.setColor(cc.color(255, 244, 222));
        host.addChild(l, 1);
        return host;
    },

    /**
     * Một THÙNG (mockup kiểu 2):
     *
     *   ĐANG TỚI    thùng XANH viền vàng (rm_map_crate_on) — số màn, icon mục tiêu,
     *               "n MOVES" (màn thưởng: BONUS), phập phồng nhẹ
     *   ĐÃ QUA      thùng gỗ — số màn + huy hiệu tick xanh
     *   CÒN KHOÁ    thùng gỗ — số màn + ổ khoá bạc
     *
     * Ô khoá vẫn ghi SỐ: kéo giữa 200 màn mà chỉ thấy một rừng ổ khoá giống hệt nhau
     * thì không đọc ra mình đang nhìn đoạn nào. Màn thưởng xu (RMLevels.isBonus) đeo
     * đồng xu nhỏ ở góc trên phải ở cả ba trạng thái — biết trước đâu là quà.
     *
     * Toạ độ theo mockup, tính theo cạnh thùng TW (gốc = tâm ảnh thùng, ảnh có cả
     * bóng đổ ở đáy nên mặt thùng lệch lên chừng 0,02).
     */
    _makeTile: function (n, delay) {
        var host = new cc.Node();
        var unlocked = RMProfile.unlocked(n);
        var isPick = unlocked && (n === this._pick);
        var TW = this._tw;
        var bonus = RMLevels.isBonus(n);

        // Thùng xanh có quầng vàng thò ra ngoài thân: ảnh rộng hơn thân 5,56%.
        var crate = isPick ? RMAssets.loose('rm_map_crate_on', TW * 1.0556)
                           : RMAssets.loose('rm_map_crate', TW * 1.0051);
        host.addChild(crate, 0);

        var num = this._mkNum(String(n), Math.round(TW * (n >= 100 ? 0.27 : 0.31)));
        num.setPosition(0, Math.round(TW * 0.24));
        host.addChild(num, 2);

        if (isPick) {
            var info = this._levelInfo(n);
            var g = info.goals, i;
            if (g.length) {
                var isz = Math.round(TW * (g.length >= 3 ? 0.22 : (g.length === 2 ? 0.27 : 0.32)));
                var istep = Math.round(TW * (g.length >= 3 ? 0.25 : 0.32));
                var x0 = -istep * (g.length - 1) / 2;
                for (i = 0; i < g.length; i++) {
                    var ic = RMAssets.goalIcon(g[i], isz);
                    if (!ic) continue;
                    ic.setPosition(x0 + istep * i, -Math.round(TW * 0.03));
                    host.addChild(ic, 2);
                }
            }
            var mv = this._mkTileText(info.bonus ? 'BONUS' : (String(info.moves) + ' MOVES'),
                                      Math.round(TW * 0.125), cc.color(255, 255, 255),
                                      cc.color(20, 70, 12));
            mv.setPosition(0, -Math.round(TW * 0.30));
            host.addChild(mv, 2);
            // Quầng vàng sau thùng đang tới, sáng nhịp (05/11): mảnh 'glow' của tờ
            // rm_b2_fx, cộng sáng lên vách ván. Sprite có sẵn + cc.Action, không vẽ gì.
            var gl = RMAssets.fx2('glow', TW * 1.7);
            if (gl) {
                gl.setColor(cc.color(255, 214, 110));
                gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                gl.setOpacity(110);
                host.addChild(gl, -1);
                gl.runAction(cc.repeatForever(cc.sequence(
                    cc.fadeTo(0.55, 200).easing(cc.easeSineInOut()),
                    cc.fadeTo(0.55, 90).easing(cc.easeSineInOut()))));
            }
        } else {
            var mark = unlocked ? RMAssets.loose('rm_map_tick', TW * 0.36)
                                : RMAssets.loose('rm_map_lock', TW * 0.33);
            mark.setPosition(0, -Math.round(TW * (unlocked ? 0.15 : 0.13)));
            host.addChild(mark, 2);
        }

        if (bonus) {
            // Đè hẳn lên góc thùng (che con ốc góc) cho đọc ra là huy hiệu, không lẫn
            // vào vân gỗ như khi nằm gọn trong lòng thùng.
            var coin = RMAssets.coin(Math.round(TW * 0.30));
            if (coin) { coin.setPosition(Math.round(TW * 0.42), Math.round(TW * 0.40)); host.addChild(coin, 3); }
        }

        host.__level = n;
        host.__unlocked = unlocked;

        // Ô đang tới phập phồng nhẹ (cc.Action lặp, KHÔNG vẽ lại mỗi khung — vẽ lại
        // mỗi khung là con bug SIGSEGV đã trả giá ở game khác). Lúc mở bảng thì bung
        // trước (rmPopIn), bung xong mới phập phồng: hai nhịp cùng đổi cỡ một node.
        var pulse = isPick ? function () {
            host.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(0.55, 1.05), cc.scaleTo(0.55, 1.0))));
        } : null;
        if (delay >= 0) rmPopIn(host, delay, 1, pulse);
        else if (pulse) pulse();
        return host;
    },

    // ── hai dải che ─────────────────────────────────────────────────────

    /**
     * Thanh trên SELECT LEVEL + nút X đỏ bên PHẢI, thanh dưới "TAP A LEVEL TO PLAY"
     * (mockup kiểu 2). Hai thanh rộng hơn màn 20 điểm: đầu bo của ảnh thò ra ngoài,
     * không để lại góc trong suốt mà hàng thùng trôi phía sau lọt qua.
     */
    _buildBars: function () {
        var BW = this._W + 20;
        // Hai NHÓM (z 5, trên lưới z 1) đứng ở (0, 0): _placeBars đặt chỗ con trong
        // nhóm, _enterFx trượt cả nhóm. _tapAt đọc chỗ nút X trong nhóm = chỗ cuối.
        this._topGrp = new cc.Node();
        this.addChild(this._topGrp, 5);
        this._botGrp = new cc.Node();
        this.addChild(this._botGrp, 5);

        this._topStrip = RMAssets.loose('rm_map_bar_top', BW);
        this._topStrip.setAnchorPoint(cc.p(0.5, 0));
        this._topGrp.addChild(this._topStrip, 0);
        // iOS tai thỏ (st > 0): mái rơm + dây hoa đè nhẹ đỉnh thanh — thêm SAU thanh (cùng z 0 -> vẽ trên thanh), chữ /
        // nút X z 1 vẫn nằm trên. Đục kín vùng st nên hàng thùng cuộn lên vẫn chui dưới. Android không tạo.
        if (this._st > 0) {
            this._notchDeco = RMAssets.notchDecor(this._W);
            this._topGrp.addChild(this._notchDeco, 0);
        }

        this._botStrip = RMAssets.loose('rm_map_bar_bot', BW);
        this._botStrip.setAnchorPoint(cc.p(0.5, 0));
        this._botGrp.addChild(this._botStrip, 0);

        this._title = rmOutlineText('SELECT LEVEL', 24,
            cc.color(255, 255, 255), cc.color(24, 74, 16));
        this._topGrp.addChild(this._title, 1);

        this._closeBtn = RMAssets.loose('rm_map_close', 46);
        this._topGrp.addChild(this._closeBtn, 1);

        this._hint = rmTTF('TAP A LEVEL TO PLAY', 17);
        this._hint.setColor(cc.color(255, 255, 255));
        this._botGrp.addChild(this._hint, 1);

        this._placeBars();
    },

    _placeBars: function () {
        var W = this._W, top = this._H - this._bannerH - this._st;     // iOS: trừ tai thỏ (st = 0 -> y như cũ)
        if (this._bg) this._fitBg();
        var th = this._topStrip.getContentSize().height * this._topStrip.getScale();
        // Thanh trên: mép dưới (nẹp gỗ) nằm đúng ở top - TOPBAR; phần dư nhô lên
        // sát banner.
        this._topStrip.setPosition(W / 2, top - th);
        // iOS tai thỏ: mái rơm + dây hoa (notchDecor) gốc = mép trên thanh, phủ kín vùng st tới mép màn.
        if (this._notchDeco) this._notchDeco.setPosition(W / 2, top);
        this._botStrip.setPosition(W / 2, 0);

        // Chữ ở giữa phần XANH (nẹp gỗ ăn 22% đáy thanh trên, 16% đỉnh thanh dưới).
        this._title.setPosition(W / 2, top - th * 0.44);
        this._closeBtn.setPosition(W - 32, top - th * 0.44);
        this._hint.setPosition(W / 2, RM_MAP_BOTBAR * 0.44);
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
        var top = this._H - this._bannerH - this._st;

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
        nd.setScale(1);                 // thùng đang bung dở (rmPopIn để cỡ 0 lúc chờ)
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
