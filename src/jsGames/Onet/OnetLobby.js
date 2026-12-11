/**
 * OnetLobby.js — SẢNH của Animal Connect.
 *
 * ═══ VIẾT LẠI: SẢNH CŨ CHỮ ĐÈ NHAU ═══
 *
 * Bản trước dựng cho khung DỌC rộng 500 và đặt mọi thứ bằng toạ độ tính tay
 * (_stack() nội suy mười con số giữa hai mảng min/max). Hai hậu quả:
 *
 *  1. Sang khung NGANG (cao 500, rộng 667-1111) thì cả cột dọc đó vừa hụt chiều
 *     cao vừa thừa chiều ngang — mọi thứ chồng lên nhau.
 *  2. Chiều rộng của CHỮ thì không ai đo. "ANIMAL CONNECT" cỡ 28 và cái ví coin
 *     cùng nằm trên một hàng, ở máy 4:3 chúng chạm nhau. Đó không phải lỗi thẩm
 *     mỹ, đó là lỗi bố cục: đặt chữ bằng toạ độ cứng thì sớm muộn cũng đè.
 *
 * Nên sảnh này theo ba nguyên tắc, và cả ba đều được ép bằng code chứ không
 * bằng lời hứa:
 *
 *  A. ĐO TRƯỚC KHI ĐẶT. Mọi chuỗi đi qua _measure() hoặc _fit(); hộp nào ôm chữ
 *     thì bề rộng hộp TÍNH TỪ bề rộng chữ đo được, không phải từ số ước lượng.
 *     ccui.Text.getContentSize() là cách đo duy nhất tin được trên JSB này (đã
 *     dùng ở GalaxyWing và Brick Quest).
 *
 *  B. TỐI GIẢN. Trên sảnh chỉ còn: tên game, ví, độ khó, số màn, PLAY. Điểm
 *     danh / nhiệm vụ / cửa hàng / chọn bộ ảnh đều nằm SAU nút, trong popup.
 *     Sảnh cũ nhét cả ba danh sách đó lên màn hình và đó là lý do nó chật.
 *
 *  C. TÔNG SÁNG, đúng yêu cầu của chủ dự án. Xem chú thích bảng màu trong
 *     OnetDefs.js để biết chỗ này lệch gì so với ảnh tham khảo và vì sao.
 *
 * Bốn popup nằm cuối file, tất cả dựng trên OnetPopup — cùng một cái khung,
 * cùng một cách chặn chạm xuyên, khỏi phải sửa bốn nơi khi có bẫy mới.
 */

/**
 * ═══ SẢNH CẮT THẲNG TỪ MOCKUP (anh 01/11) ═══
 *
 * Anh: "các button ở lobby tràn ra khỏi khung, text không đẹp như mockup" + "Tuyệt đối tuân thủ phải làm giống hệt
 * mockup". Bản trước ghép mảnh của tờ ui_lobby_<t> (Codex vẽ riêng, tỉ lệ khác mockup: PLAY Trại / Biển / Kẹo rộng
 * hơn ô của nó nên lòi khỏi khung, nút độ khó mỗi thế giới một cỡ) theo số đo của RIÊNG mockup Rừng.
 * Giờ mọi mảnh sảnh lấy từ mockup của chính thế giới đó (tools/on_lobby.py -> res/Onet/on_<t>_lobby.webp), đặt
 * đúng toạ độ mockup. 01/11 tối: anh chê bản cắt GrabCut "cắt nham nhở" -> mảnh tách từ "tấm tách" Codex (chính
 * mockup, nền thay magenta, chữ động xoá; trùng toạ độ mockup 0-1 px), ruột mảnh giữ đúng màu mockup.
 * Bảng dưới do tool in ra — chạy lại tool thì dán lại:
 *   at  = tâm từng mảnh (đv thiết kế 889x500, y từ DƯỚI); minus / plus = mảnh nút -/+; _minus / _plus = tâm vùng
 *         chạm -/+;
 *   d   = tâm 4 ô độ khó (mảnh on<i> = đang chọn, off<i> = không chọn);
 *   txt = chữ động đo trên mockup: fill / out = màu ruột / viền, dk = 1 khi mặt nền tối (hộp đo là RUỘT chữ),
 *         0 khi mặt sáng (hộp đo gồm cả viền); ln = [tâm x, tâm y, cao, rộng] từng dòng.
 */
var ON_LOBBY_ART = {
    jungle: {
        at: { _minus: [98.2, 203.8], _plus: [389.2, 203.8], back: [77.6, 462.1], coin: [791.8, 457.7], daily: [225.4, 46.0], dot: [204.3, 67.1], logo: [438.1, 454.9], lv: [243.7, 203.4], mbody: [625.9, 316.2], minus: [98.1, 203.4], mped: [650.3, 219.6], panel: [241.9, 253.4], play: [241.1, 128.1], plus: [388.6, 203.4], row: [638.1, 151.3], shop: [665.3, 46.0], tasks: [447.4, 51.7], world: [246.3, 397.6] },
        d: [[154.8, 340.0], [335.7, 338.5], [154.8, 270.5], [335.7, 270.5]],
        txt: { world: { fill: [252, 246, 202], out: [41, 6, 0], dk: 1, ln: [[249.2, 397.3, 19.1, 210.1]] },
               lv: { fill: [251, 251, 245], out: [5, 53, 2], dk: 1, ln: [[246.3, 204.2, 20.8, 138.3]] },
               coin: { fill: [252, 251, 247], out: [50, 5, 1], dk: 1, ln: [[812.3, 459.5, 18.5, 28.4]] },
               d: [{ fill: [251, 251, 245], out: [3, 37, 1], dk: 1, ln: [[158.0, 340.5, 19.1, 127.3]] },
                   { fill: [250, 220, 61], out: [51, 7, 1], dk: 0, ln: [[337.7, 340.3, 25.5, 66.6]] },
                   { fill: [250, 208, 60], out: [48, 6, 0], dk: 0, ln: [[157.1, 272.0, 25.5, 101.3]] },
                   { fill: [250, 132, 97], out: [53, 3, 1], dk: 0, ln: [[335.4, 272.0, 25.5, 72.3]] }] } },
    farm: {
        at: { _minus: [133.2, 182.5], _plus: [408.0, 182.5], back: [72.1, 455.4], coin: [791.5, 455.1], daily: [289.7, 35.8], dot: [359.7, 53.2], logo: [446.2, 448.8], lv: [269.4, 182.5], mbody: [629.1, 285.9], minus: [132.5, 182.8], mped: [617.0, 196.4], panel: [273.5, 243.6], play: [269.1, 110.2], plus: [406.9, 182.8], row: [647.4, 128.7], shop: [602.2, 36.1], tasks: [446.5, 35.5], world: [268.6, 385.1] },
        d: [[191.9, 324.1], [355.1, 322.6], [192.4, 249.7], [355.1, 249.7]],
        txt: { world: { fill: [251, 248, 229], out: [52, 4, 1], dk: 1, ln: [[268.6, 385.4, 17.4, 186.4]] },
               lv: { fill: [251, 249, 243], out: [51, 8, 1], dk: 1, ln: [[271.4, 183.4, 20.8, 136.6]] },
               coin: { fill: [251, 249, 246], out: [50, 10, 2], dk: 1, ln: [[815.5, 459.2, 20.3, 32.4]] },
               d: [{ fill: [252, 252, 250], out: [4, 18, 1], dk: 1, ln: [[195.0, 324.3, 17.9, 118.1]] },
                   { fill: [252, 250, 241], out: [57, 8, 2], dk: 0, ln: [[358.8, 323.2, 23.7, 62.5]] },
                   { fill: [251, 249, 241], out: [58, 8, 2], dk: 0, ln: [[193.6, 250.5, 22.0, 92.0]] },
                   { fill: [252, 250, 237], out: [61, 8, 2], dk: 0, ln: [[359.4, 250.5, 23.2, 66.0]] }] } },
    ocean: {
        at: { _minus: [114.5, 196.2], _plus: [384.5, 196.2], back: [68.3, 454.3], coin: [815.5, 457.2], daily: [287.9, 50.0], dot: [331.3, 68.5], logo: [436.7, 440.1], lv: [248.9, 196.4], mbody: [643.6, 303.2], minus: [113.7, 196.7], mped: [639.8, 216.7], panel: [238.7, 246.5], play: [248.6, 131.3], plus: [383.7, 196.7], row: [639.5, 153.0], shop: [640.7, 48.3], tasks: [458.4, 50.3], world: [224.9, 402.5] },
        d: [[165.2, 336.5], [329.9, 334.5], [166.7, 263.0], [330.2, 262.7]],
        txt: { world: { fill: [251, 252, 253], out: [1, 28, 83], dk: 1, ln: [[231.5, 402.5, 15.6, 165.5]] },
               lv: { fill: [251, 252, 253], out: [1, 38, 104], dk: 1, ln: [[249.5, 197.6, 17.9, 112.3]] },
               coin: { fill: [253, 253, 252], out: [47, 17, 2], dk: 1, ln: [[831.1, 458.6, 15.6, 25.5]] },
               d: [{ fill: [251, 253, 252], out: [2, 83, 18], dk: 1, ln: [[167.3, 346.3, 15.6, 106.5], [167.3, 320.6, 10.4, 48.6]] },
                   { fill: [252, 253, 254], out: [2, 45, 132], dk: 0, ln: [[330.2, 345.5, 20.8, 55.0], [331.1, 320.6, 13.9, 55.6]] },
                   { fill: [252, 253, 254], out: [1, 48, 135], dk: 0, ln: [[167.0, 274.0, 20.3, 83.9], [168.4, 248.8, 13.9, 56.7]] },
                   { fill: [252, 253, 254], out: [1, 48, 136], dk: 0, ln: [[330.2, 274.0, 20.3, 59.6], [333.4, 248.8, 13.9, 53.2]] }] } },
    candy: {
        at: { _minus: [111.2, 203.8], _plus: [378.8, 203.8], back: [59.3, 456.0], coin: [805.4, 457.5], daily: [321.2, 49.7], dot: [381.4, 62.2], logo: [442.2, 449.6], lv: [244.8, 204.2], mbody: [630.0, 301.8], minus: [111.7, 204.2], mped: [639.3, 217.0], panel: [250.6, 252.3], play: [245.4, 135.4], plus: [378.8, 204.2], row: [641.6, 175.9], shop: [625.7, 45.1], tasks: [469.1, 49.7], world: [246.3, 392.3] },
        d: [[165.5, 333.3], [329.9, 333.3], [166.7, 266.5], [329.3, 266.5]],
        txt: { world: { fill: [252, 250, 240], out: [73, 17, 2], dk: 1, ln: [[248.0, 390.3, 17.9, 189.3]] },
               lv: { fill: [253, 252, 250], out: [73, 18, 3], dk: 1, ln: [[246.0, 204.0, 20.3, 135.4]] },
               coin: { fill: [254, 254, 254], out: [60, 14, 2], dk: 1, ln: [[827.9, 457.5, 20.3, 30.7]] },
               d: [{ fill: [252, 254, 251], out: [3, 75, 4], dk: 1, ln: [[168.4, 334.2, 19.1, 127.3]] },
                   { fill: [254, 254, 253], out: [115, 30, 2], dk: 0, ln: [[332.8, 334.2, 23.7, 64.8]] },
                   { fill: [254, 253, 251], out: [106, 15, 1], dk: 1, ln: [[167.6, 265.9, 17.9, 93.2]] },
                   { fill: [253, 251, 248], out: [133, 7, 8], dk: 1, ln: [[330.5, 266.8, 18.5, 64.8]] }] } }
};

var ON_LB_K = 1536 / 889;     // px mảnh / đv thiết kế (cỡ mockup)
// Nâng linh vật (đv) cho đáy thú đứng TRÊN mặt bệ (anh 05/11 "Gui candy: Thỏ bị thấp, chân ko đặt đúng vào bệ"): hộp
// mảnh thỏ Kẹo đáy trùng ĐÁY bệ (196,2 đv) -> thỏ đứng trước cả bệ, dãy thú che chân. Ba thế giới kia đáy thú ở
// 42-46 % cao bệ tính từ đáy; Kẹo 18 đv = 43 % bệ 41,7 đv. Bảng ON_LOBBY_ART do tool in ra nên chỉnh để riêng ở đây.
var ON_LB_LIFT = { candy: 18 };
var ON_COIN_GROW = 120;        // chip ví sảnh dãn tối đa (đv) theo số xu, quá nữa mới ép ngang chữ
var ON_CAP_K = 0.70;          // cao chữ hoa / cỡ font của Lilita One (on_font.ttf: 70 / 100)
// Nút độ khó ĐANG CHỌN (anh 01/11: "khi chọn độ khó, màu btn đều là xanh lá, phải đổi theo màu độ khó"): mảnh on<i>
// là nút VERY EASY đang chọn của mockup đổi sắc sang màu độ khó (đo trên ba nút của mockup Kẹo); chữ trắng, viền
// tối cùng sắc nút (cũng đo trên mockup Kẹo).
// Anh 01/11 tối: "Easy và medium đang cùng màu, đổi màu text và nút" -> 4 màu tách hẳn: VERY EASY xanh lá, EASY XANH
// DƯƠNG, MEDIUM cam, HARD đỏ (cả nút đang chọn lẫn chữ trên nút kem không chọn).
var ON_LB_SEL_FILL = [252, 252, 246];
var ON_LB_SEL_OUT  = [[3, 73, 4], [10, 46, 112], [104, 14, 1], [131, 6, 7]];
// Chữ độ khó KHÔNG chọn trên nút kem (Rừng / Trại): màu của độ khó, viền tối của mockup.
var ON_LB_VE_INK   = [98, 196, 50];
var ON_LB_D_INK    = [[98, 196, 50], [58, 150, 245], [255, 146, 34], [244, 96, 78]];

/** Nút CHEAT ở sảnh: CHỈ hai gói test (như SS_CHEAT_PKGS / AL_CHEAT_PKGS) — gói khác dùng chung CDN không thấy. */
var ON_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var ON_CHEAT_COINS = [100, 1000, -100, -1000];

function onCheatOn() {
    var pkg = (typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS) ? NativeUtils.getPackageNameJS() : '';
    return ON_CHEAT_PKGS.indexOf(pkg) >= 0;
}

var OnetLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = ON_FONT;   // popup thoát dùng chung (Popups.js) đọc font này
        // ...và bảng màu của nó. Không có dòng này thì popup "LEAVE GAME?" bật ra
        // giữa sảnh trắng là một hộp navy viền neon của Galaxy Wing — chủ dự án
        // nhìn máy thật và chê "lạc lõng". Bản LIGHT vì sảnh nền trắng; màn chơi
        // (nền đen) lấy bản dark. Xem onPopupTheme trong OnetDefs.js.
        this._popupTheme = onPopupTheme(false);
        this._hit = [];

        // Ví: số coin ĐANG HIỆN, có thể khác số thật trong lúc bầy xu còn bay.
        // Xem _flyCoins/_coinLand ở cuối lớp — đây là chỗ khai để _buildUI lần
        // đầu không đọc phải undefined.
        this._coinShown = ONProfile.coins();
        this._coinPending = false;
        // Xem chú thích _dead ở OnetPopup. Ảnh thế giới nay nạp đồng bộ (onSkinUse) nên khe "bấm BACK lúc đang tải"
        // của bản 72 ảnh cũ đã đóng, giữ cờ phòng khi đổi lại nạp bất đồng bộ.
        this._dead = false;
        // Popup thẻ đang mở (DAILY/TASKS/SHOP), để phím back cứng biết phải
        // đóng nó thay vì hỏi thoát game. Xem _initKeyBack.
        this._pop = null;

        // Nền cảnh của thế giới (onBgSprite) dựng trong _buildUI, vì thế giới đổi theo màn đang chọn.
        this._bg = null;
        this._theme = null;
        this._spr = new cc.Node();
        this.addChild(this._spr, 0);

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);
        this._icons = new cc.Node();
        this.addChild(this._icons, 3);

        OnetSoundEngine.init();
        ONProfile.ensureMissions();

        // Sảnh khoe ảnh con vật thật, nên phải đợi ảnh xong mới vẽ được — giống
        // GalaxyWingLobby và BlockBlastLobby.
        var self = this;
        var top0 = ONProfile.level(ONProfile.mode());
        var lv0 = Math.min(ONProfile.lastLevel() || top0, top0, ON_LEVEL_COUNT);   // thế giới của màn sảnh sắp hiện
        ONAssets.preload(function () {
            if (self._dead) return;
            self._ready = true;
            self._buildUI();
            // Điểm danh tự bật SAU khi sảnh hiện xong (ON_FX.lbDaily, anh 05/11 "wow"): bật ngay thì cả màn hoạt cảnh
            // vào của sảnh nằm sau lớp mờ. Trong lúc chờ người chơi đã mở popup khác / hỏi rời game / vào bàn thì thôi
            // (lần vào sảnh sau sẽ bật lại - hôm nay vẫn chưa nhận).
            if (ONProfile.dailyStatus().canClaim) {
                self.runAction(cc.sequence(cc.delayTime(ON_FX.lbDaily), cc.callFunc(function () {
                    if (self._dead || self._pop || self._onLeave || !ONProfile.dailyStatus().canClaim) return;
                    self._pop = new OnetDaily(function () {
                        self._pop = null; self._buildUI();
                    });
                    self.addChild(self._pop, 200);
                })));
            }
        }, lv0);

        this._initTouch();
        this._initKeyBack();
        return true;
    },

    /**
     * ═══ SẢNH KHÔNG CÓ BANNER, VÀ PHẢI TỰ TẮT BANNER CỦA MÀN CHƠI ═══
     *
     * Màn chơi bật banner đáy (xem onEnter của OnetGameLayer). Thoát về sảnh thì
     * CasualAds.detachBanner chỉ gỡ cái listener báo chiều cao — nó KHÔNG ẩn
     * banner. Không có dòng dưới đây thì banner của màn chơi nằm lại đè lên hàng
     * DAILY / TASKS / SHOP của sảnh.
     *
     * Vì sao sảnh không tự bày banner luôn cho tiện: hàng liên kết ở y 16..62,
     * mà banner cao chừng 69 đơn vị thiết kế thì phủ trọn hàng đó và còn đội lên
     * cả dòng chữ dưới nút PLAY ở y 100. Bày được banner ở sảnh nghĩa là dựng lại
     * toàn bộ cột trái, mà anh chỉ yêu cầu banner "trong bàn chơi".
     *
     * hideBanner() cũng xoá luôn chiều cao đang nhớ, nên lần vào màn chơi sau
     * onLayout bắt đầu lại từ 0 rồi mới nhận số thật — không có nhánh nào đọc
     * phải chiều cao cũ.
     */
    onEnter: function () {
        this._super();
        try {
            if (cc.sys.isNative && typeof MyGameAds !== 'undefined') {
                MyGameAds.getInstance().hideBanner();
            }
        } catch (ex) {}
    },

    /**
     * Sảnh rời scene: cắm bia mộ để mọi callback bất đồng bộ còn treo (preload
     * ảnh, callback đóng popup) tự tắt thay vì vẽ vào node đã giải phóng.
     */
    onExit: function () {
        this._dead = true;
        this._super();
    },

    // ── đo chữ ──────────────────────────────────────────────────────
    //
    // Hai hàm này là cả nguyên tắc (A) ở đầu file. Chúng dựng một ccui.Text rời
    // (KHÔNG gắn vào cây node) chỉ để hỏi cỡ rồi vứt. Node rời không được vẽ nên
    // không tốn gì; đây cũng là cách duy nhất biết bề rộng chữ TRƯỚC khi quyết
    // định đặt nó ở đâu.

    /** Bề rộng chuỗi ở một cỡ chữ, tính bằng đơn vị thiết kế. */
    _measure: function (str, size) {
        var t = new ccui.Text(str, ON_FONT, size);
        return t.getContentSize().width;
    },

    /**
     * Cỡ chữ lớn nhất mà chuỗi vẫn lọt trong maxW, dò xuống từ size.
     *
     * Dò từng bậc 1 chứ không chia đôi: dải chỉ 8-10 bậc, và chia đôi trên một
     * hàm không hoàn toàn đơn điệu (font bitmap làm tròn theo pixel) thì có lúc
     * trả về cỡ nhỏ hơn cần thiết mà không ai hiểu tại sao.
     */
    _fit: function (str, maxW, size, minSize) {
        var s = size, lo = minSize || 10;
        while (s > lo && this._measure(str, s) > maxW) s--;
        return s;
    },
    /**
     * ═══ SẢNH THEO MOCKUP (reskin 31/10/2026) ═══
     *
     * Số đo lấy từ mockup Rừng (16:9, W = 889, H = 500): nút back (74, 466), logo giữa trên (444, 462), chip coin neo
     * mép phải; tấm panel trái (238, 251) chứa biển WORLD, lưới độ khó 2x2, hàng - LEVEL n / 100 +, nút PLAY; bên phải
     * linh vật thế giới trên bệ (625, 305) và hàng 5 con vật (646, 143); đáy DAILY / TASKS / SHOP.
     * Máy hẹp hơn 16:9 thì cả cụm co theo k = W / 889 quanh tâm màn (4:3 ra 0,75); máy rộng hơn thì cụm đứng giữa,
     * back và chip coin vẫn bám hai mép.
     *
     * Thế giới của sảnh = thế giới của MÀN ĐANG CHỌN: bấm +/- qua ranh 25/50/75 là đổi bộ ảnh (onSkinUse, đồng bộ).
     * Dựng lại toàn bộ mỗi lần đổi (bấm +/-, đổi độ khó, đóng popup) — vài chục sprite, không phải mỗi khung.
     * Nút ICONS đã bỏ: mỗi thế giới có bộ con vật riêng nên không còn chọn bộ (anh duyệt mockup chỉ có 3 nút đáy).
     */
    _buildUI: function () {
        // Đích của callback bất đồng bộ (đóng popup) — layer đã rời scene thì thôi.
        if (this._dead) return;

        var W = this._W, H = this._H, i, self = this;

        var mode = ONProfile.mode();
        var unlocked = ONProfile.level(mode);
        if (unlocked > ON_LEVEL_COUNT) unlocked = ON_LEVEL_COUNT;
        // Lần dựng ĐẦU của sảnh (this._pick chưa có): hiện màn vừa chơi ở độ khó này - chưa xong thì đúng màn đó, thắng
        // rồi thì màn kế, kẹp 100 (anh 05/11, ONProfile.lastLevel); chưa chơi màn nào -> màn mới mở nhất; không quá màn
        // đã mở. Bộ đếm đi được vào vùng CHƯA MỞ để xem trước (trần là ON_LEVEL_COUNT = 100), PLAY mới chặn.
        if (!this._pick) this._pick = Math.min(ONProfile.lastLevel(mode) || unlocked, unlocked);
        if (this._pick > ON_LEVEL_COUNT) this._pick = ON_LEVEL_COUNT;
        if (this._pick < 1) this._pick = 1;
        var locked = (this._pick > unlocked);

        var world = onWorldOf(this._pick);
        // Hoạt cảnh VÀO (anh 05/11 "wow") chỉ khi vào sảnh / đổi thế giới (nền đổi = "sang trang"); dựng lại vì +/-, đổi độ
        // khó, đóng popup thì mọi thứ đứng sẵn đúng chỗ (vòng lặp nhẹ vẫn chạy). Ví đếm từ 0 chỉ ở lần vào sảnh đầu.
        var intro = false, first = !this._introDone;
        var selFx = this._fxSel, lvFx = this._fxLv;
        this._fxSel = false; this._fxLv = false;
        if (ON_THEMES[world] !== this._theme || !this._bg) {
            intro = true;
            this._introDone = true;
            this._theme = ON_THEMES[world];
            onSkinUse(this._theme);
            if (this._bg) this._bg.removeFromParent(true);
            this._bg = onBgSprite('bgl', W, H);
            this.addChild(this._bg, -10);
        }
        var pal = onPal();
        OnetSoundEngine.music(this._theme);

        this._dn.clear();
        this._spr.removeAllChildren();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];

        var k = Math.min(1, W / 889);
        var ox = W / 2 - 444.5 * k, oy = H / 2 - 250 * k;
        var X = function (x) { return ox + x * k; };
        var Y = function (y) { return oy + y * k; };
        var put = function (node, x, y, z, parent) {
            node.setPosition(x, y);
            node.setScale(node.getScale() * k);
            (parent || self._spr).addChild(node, z || 0);
            return node;
        };
        var label = function (str, size, col, out, x, y, outCol) {
            var t = onTxt(str, Math.max(10, Math.round(size * k)), col, out, outCol);
            t.setPosition(x, y);
            self._txt.addChild(t);
            return t;
        };
        var hitAt = function (x, y, w, h, act) {
            self._hit.push({ x: x - w * k / 2, y: y - h * k / 2, w: w * k, h: h * k, act: act });
        };

        // Mảnh cắt từ mockup (ON_LOBBY_ART): đặt đúng tâm mockup, co theo k. Máy hẹp hơn 16:9 co cả cụm, máy rộng
        // hơn thì cụm đứng giữa, back và ví bám hai mép (đúng khoảng cách tới mép như mockup).
        var A = ON_LOBBY_ART[this._theme], at = A.at, T = A.txt;
        var k = Math.min(1, W / 889);
        var ox = W / 2 - 444.5 * k, oy = H / 2 - 250 * k;
        var X = function (x) { return ox + x * k; };
        var Y = function (y) { return oy + y * k; };
        var lb = function (name, x, y, z, parent) {
            var f = cc.spriteFrameCache.getSpriteFrame('on_' + self._theme + '_lb_' + name);
            if (!f) cc.log('Onet: thieu frame ' + self._theme + '_lb_' + name);
            var sp = f ? new cc.Sprite(f) : new cc.Sprite();
            sp.setScale(k / ON_LB_K);
            sp.setPosition(x, y);
            (parent || self._spr).addChild(sp, z || 0);
            return sp;
        };
        var dim = function (sp) {              // cỡ mảnh theo đv thiết kế (chưa nhân k)
            var c = sp.getContentSize();
            return { w: c.width / ON_LB_K, h: c.height / ON_LB_K };
        };
        var hitAt = function (x, y, w, h, act) {
            self._hit.push({ x: x - w * k / 2, y: y - h * k / 2, w: w * k, h: h * k, act: act });
        };
        // Chữ đặt vào hộp chữ đo trên mockup. Mặt tối: hộp đo là ruột chữ = cao chữ hoa; mặt sáng: hộp gồm cả viền
        // (~19% cao chữ mỗi bên). Cỡ font = cao chữ hoa / ON_CAP_K, viền = 19% cao chữ (mockup viền dày).
        var text = function (str, st, li, fill, out, maxW, cx, cy) {
            var ln = st.ln[li || 0];
            var cap = st.dk ? ln[2] : ln[2] / 1.38;
            var t = onTxt(str, Math.max(9, Math.round(cap / ON_CAP_K * k)), fill || st.fill,
                          Math.max(2, Math.round(cap * 0.19 * k)), out || st.out);
            t.setPosition(cx !== undefined ? cx : X(ln[0]), cy !== undefined ? cy : Y(ln[1]));
            var w = t.getContentSize().width;
            if (maxW && w > maxW * k) t.setScaleX(maxW * k / w);
            self._txt.addChild(t);
            return t;
        };
        // Hoạt cảnh vào (ON_FX.lb*): cụm hiện LẦN LƯỢT ~0,85 s - logo rơi nảy + sao toé, back / ví trượt từ mép, nút bung
        // so le 0,6 -> 1,06 -> 1, linh vật rơi xuống bệ, hàng con vật trượt vào, DAILY / TASKS / SHOP trồi lên. Mảnh +
        // chữ của một cụm cùng nhịp (cùng d). Không có intro thì hai hàm này không làm gì (node đứng sẵn đúng chỗ).
        var F = ON_FX;
        var pop = function (n, d, from, over) {
            if (intro && n) onFxPop(n, d, { from: from === undefined ? F.lbBtnFrom : from, over: over || F.lbBtnOver, t: F.lbIn });
            return n;
        };
        var slide = function (n, d, dx, dy, t) { if (intro && n) onFxSlide(n, d, dx * k, dy * k, t); return n; };

        // ── dải trên: back (bám mép trái) | logo | ví (bám mép phải) ─
        var bkX = at.back[0] * k, bkY = Y(at.back[1]);
        var bkS = lb('back', bkX, bkY, 1), bd = dim(bkS);
        // App "một game" trên iOS: không được rời game -> ẩn back (về danh sách game), không có ô chạm (anh 11/12).
        // Vẫn dựng mảnh để bd giữ chỗ cho nút CHEAT bên phải; KHÔNG slide (onFxSlide bật lại setVisible(true)).
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            slide(bkS, 0.05, -F.lbSlide, 0);
            hitAt(bkX, bkY, bd.w + 12, bd.h + 12, 'back');
        } else bkS.setVisible(false);
        if (onCheatOn()) {
            // Nút CHEAT (gói test): mảnh nút cam của thế giới, ngay phải nút back. onNine trả node ĐÃ co (cỡ màn) —
            // không setScale lại (bản trước setScale(k) đè mất tỉ lệ của onNine: nút to ~1,8 lần, đè lên back).
            var chW = 80, chH = 32, chX = bkX + (bd.w / 2 + 10 + chW / 2) * k;
            var fo = onFrame('btn_o'), ro = fo ? fo.getOriginalSize() : cc.size(1, 1);
            var ch = onNine('btn_o', chW * k, chH * k, chH * k / ro.height);
            ch.setPosition(chX, bkY);
            this._spr.addChild(ch, 1);
            var cht = onTxt('CHEAT', Math.round(16 * k), [255, 255, 255], 2, [90, 40, 10]);
            cht.setPosition(chX, bkY + 1 * k);
            this._txt.addChild(cht);
            slide(ch, 0.05, -F.lbSlide, 0);
            slide(cht, 0.05, -F.lbSlide, 0);
            hitAt(chX, bkY, chW, chH + 8, 'cheat');
        }
        // logo rơi từ trên xuống, nảy nhẹ (easeBackOut) + hai chùm sao toé ở hai đầu lúc chạm chỗ
        var lg = lb('logo', X(at.logo[0]), Y(at.logo[1]), 1), lgd = dim(lg);
        slide(lg, 0, 0, F.lbLogoDY, F.lbLogoT);
        if (intro) {
            onFxBurst(this._icons, X(at.logo[0]) - lgd.w * 0.36 * k, Y(at.logo[1]), 48 * k, 20 * k, F.lbLogoT * 0.7, 0, 3);
            onFxBurst(this._icons, X(at.logo[0]) + lgd.w * 0.36 * k, Y(at.logo[1]), 48 * k, 20 * k, F.lbLogoT * 0.7 + 0.06, 0, 3);
        }

        // Ví: chip mockup (đồng xu vẽ sẵn bên trái), số căn giữa phần trống bên phải đồng xu — đúng tâm số "40" của
        // mockup (anh 01/11: "text tiền chưa vào giữa"). Số dài hơn khe thì chip DÃN sang trái (mép phải giữ khoảng
        // cách tới mép màn, cột kéo nằm giữa phần trống) thay vì ép chữ (anh 01/11 tối "slot gold bị co"); quá
        // ON_COIN_GROW mới ép ngang. Đo theo số lớn hơn giữa số đang hiện và số trong ví (xu đang bò lên).
        if (!this._coinPending) this._coinShown = ONProfile.coins();
        var cdx = W - (889 - at.coin[0]) * k, cdy = Y(at.coin[1]), cl = T.coin.ln[0];
        var cf = cc.spriteFrameCache.getSpriteFrame('on_' + this._theme + '_lb_coin');
        var cr = cf ? cf.getOriginalSize() : cc.size(1, 1), cd = { w: cr.width / ON_LB_K, h: cr.height / ON_LB_K };
        this._coinMaxW = 2 * (at.coin[0] + cd.w / 2 - 16 - cl[0]);
        this._coinLbl = text('' + Math.max(this._coinShown, ONProfile.coins()), T.coin, 0, null, null, 0);
        var cext = Math.max(0, Math.min(ON_COIN_GROW, this._coinLbl.getContentSize().width / k + 4 - this._coinMaxW));
        this._coinLbl.setString('' + this._coinShown);
        var chip = onChip(cf, (cd.w + cext) * ON_LB_K, k / ON_LB_K, cdx - cext * k / 2, cdy, this._spr, 1);
        this._coinMaxW += cext;
        var cw = this._coinLbl.getContentSize().width;
        if (cw > this._coinMaxW * k) this._coinLbl.setScaleX(this._coinMaxW * k / cw);
        this._coinLbl.setPosition(cdx + (cl[0] - at.coin[0] - cext / 2) * k, Y(cl[1]));
        this._coinPos = cc.p(cdx + (cl[0] - at.coin[0] - cext / 2) * k, Y(cl[1]));   // chỗ CUỐI (xem _rollCoinTo)
        this._coinSX = this._coinLbl.getScaleX();
        this._coinSlot = cc.p(cdx - (cext + cd.w * 0.27) * k, cdy);
        // ví trượt từ mép phải vào; lần vào sảnh đầu số đếm từ 0 lên (xu đang bay về thì để _rollCoinTo lo)
        slide(chip, 0.1, F.lbSlide, 0);
        slide(this._coinLbl, 0.1, F.lbSlide, 0);
        if (intro && first && !this._coinPending && this._coinShown > 0) {
            onFxCount(this._coinLbl, 0, this._coinShown, 0.1 + F.lbIn, '', '', 0.6);
        }

        // ── khung trái + biển WORLD (khung hiện dần + phóng nhẹ, biển bung đầu tiên) ───────────
        var pn = lb('panel', X(at.panel[0]), Y(at.panel[1]), 0);
        if (intro) onFxFadeGrow(pn, 0, 0.26);
        var wsp = lb('world', X(at.world[0]), Y(at.world[1]), 1), wd = dim(wsp);
        var wtx = text('WORLD ' + (world + 1) + ' - ' + ON_THEME_NAMES[world], T.world, 0, null, null, wd.w - 30);
        pop(wsp, 0.12); pop(wtx, 0.12);

        // ── lưới độ khó 2x2: đang chọn = màu của độ khó đó ───────────
        for (i = 0; i < ON_MODES.length; i++) {
            var md = ON_MODES[i], on = (md.id === mode), st = T.d[i];
            var dx = X(A.d[i][0]), dy = Y(A.d[i][1]), dAt = 0.18 + i * F.lbGap;
            var dsp = lb((on ? 'on' : 'off') + i, dx, dy, 1), dd = dim(dsp);
            pop(dsp, dAt);
            if (on && selFx && !intro) onFxBump(dsp);          // vừa chọn độ khó: nút phồng một nhịp
            hitAt(dx, dy, on ? dd.w - 10 : dd.w, on ? dd.h - 10 : dd.h, 'mode:' + md.id);
            var fill = null, out = null;
            if (on && i > 0) {
                fill = ON_LB_SEL_FILL; out = ON_LB_SEL_OUT[i];
            } else if (!on && i === 0) {
                var s1 = (this._theme === 'candy') ? T.d[0] : T.d[1];
                fill = (this._theme === 'jungle' || this._theme === 'farm') ? ON_LB_VE_INK : s1.fill;
                out = s1.out;
            } else if (!on && (this._theme === 'jungle' || this._theme === 'farm')) {
                fill = ON_LB_D_INK[i];          // nút kem: chữ mang màu độ khó (EASY / MEDIUM / HARD không trùng màu)
            } else if (!on && i === 1 && this._theme === 'candy') {
                out = ON_LB_SEL_OUT[1];         // mặt EASY Kẹo đã đổi xanh dương: viền chữ xanh đậm
            }
            // bộ Codex: tên vẽ sẵn trong nút - trừ thế giới có dòng phụ (Biển: nút trống, code viết cả hai dòng)
            var dt1 = null, dt2 = null;
            if (!ON_KIT[this._theme] || st.ln.length > 1) dt1 = text(md.name, st, 0, fill, out, dd.w - 26);
            // Biển (mockup): dòng phụ "N TILES" = số ô của màn đang chọn ở độ khó đó
            if (st.ln.length > 1) dt2 = text(onLevelDef(this._pick, md.id).cells + ' TILES', st, 1, fill, out, dd.w - 26);
            pop(dt1, dAt); pop(dt2, dAt);
            if (on && selFx && !intro) { if (dt1) onFxBump(dt1); if (dt2) onFxBump(dt2); }
        }

        // ── - LEVEL n / 100 + (nút -/+ là mảnh riêng: khung trái của tấm tách Codex để rỗng) ──────
        var lvAt = 0.18 + ON_MODES.length * F.lbGap;
        if (at.minus) pop(lb('minus', X(at.minus[0]), Y(at.minus[1]), 1), lvAt);
        if (at.plus) pop(lb('plus', X(at.plus[0]), Y(at.plus[1]), 1), lvAt);
        var lvp = lb('lv', X(at.lv[0]), Y(at.lv[1]), 1);
        if (locked) lvp.setColor(cc.color(150, 150, 150));
        var lvd = dim(lvp), ll = T.lv.ln[0];
        var lvT = text('LEVEL ' + this._pick + ' / ' + ON_LEVEL_COUNT, T.lv, 0, locked ? [220, 220, 220] : null, null,
                       lvd.w - 28 - (locked ? 30 : 0), X(ll[0]) + (locked ? 12 * k : 0), Y(ll[1]));
        this._lvT = lvT;
        this._lvMaxW = (lvd.w - 28 - (locked ? 30 : 0)) * k;
        var lk = null;
        if (locked) {
            // Ổ khoá tự vẽ (on_ic_lock.png) — một trong hai icon tự vẽ anh đã duyệt giữ lại.
            lk = new cc.Sprite('res/Onet/on_ic_lock.png');
            lk.setScale(24 * k / Math.max(1, lk.getContentSize().height));
            lk.setPosition(X(ll[0]) + 12 * k - lvT.getContentSize().width * lvT.getScaleX() / 2 - 16 * k, Y(ll[1]));
            this._icons.addChild(lk);
        }
        // bung SAU khi đặt ổ khoá (ổ khoá đọc scale cuối của nhãn); vừa bấm +/- thì nhãn phồng một nhịp
        pop(lvp, lvAt); pop(lvT, lvAt); pop(lk, lvAt);
        if (lvFx && !intro) onFxBump(lvT);
        hitAt(X(at._minus[0]), Y(at._minus[1]), 60, 58, 'lv:-1');
        hitAt(X(at._plus[0]), Y(at._plus[1]), 60, 58, 'lv:1');

        // ── PLAY: màn chưa mở thì xám, bấm chỉ kêu deny (vẫn đăng ký vùng chạm) ─
        // màu nút theo độ khó đang chọn (anh 01/11 tối): RẤT DỄ = nút xanh lá gốc, DỄ / VỪA / KHÓ = lb_play1..3 đổi
        // sắc từ chính nút gốc sang màu nút độ khó (tools/on_lobby.py)
        var mi = 0;
        for (i = 0; i < ON_MODES.length; i++) if (ON_MODES[i].id === mode) mi = i;
        var pl = lb(mi ? 'play' + mi : 'play', X(at.play[0]), Y(at.play[1]), 1);
        if (locked) pl.setColor(cc.color(140, 140, 140));
        var pd = dim(pl);
        hitAt(X(at.play[0]), Y(at.play[1]), pd.w, pd.h, 'play');
        // PLAY bung cuối cụm trái (vượt 1,1), rồi "thở" 1 <-> 1,05 hai nhịp + một cú nảy squash, lặp (màn khoá: đứng im,
        // không mời bấm nút xám). Đọc scale TRƯỚC khi bung.
        var ps = pl.getScale(), playAt = lvAt + 0.08, playEnd = playAt + F.lbIn;
        pop(pl, playAt, F.lbBtnFrom, 1.1);
        if (!locked) {
            var B2 = F.breathT, bk2 = F.breathK;
            pl.runAction(cc.sequence(cc.delayTime(intro ? playEnd + 0.1 : 0), cc.callFunc(function () {
                pl.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(B2, ps * bk2).easing(cc.easeSineInOut()), cc.scaleTo(B2, ps).easing(cc.easeSineInOut()),
                    cc.scaleTo(B2, ps * bk2).easing(cc.easeSineInOut()), cc.scaleTo(B2, ps).easing(cc.easeSineInOut()),
                    cc.scaleTo(0.09, ps * 1.09, ps * 0.93), cc.scaleTo(0.1, ps * 0.97, ps * 1.05),
                    cc.scaleTo(0.14, ps).easing(cc.easeBackOut()), cc.delayTime(F.lbPlayBounce))));
            })));
        }

        // ── phải: linh vật trên bệ + hàng con vật (nguyên mockup) ────
        // Bệ đứng yên, thú (mảnh rời lb_mbody) thở neo CHÂN và lâu lâu NHẢY lên (anh 01/11 tối "Thú chính ở lobby lâu
        // lâu có action nhảy lên cho sinh động"): mỗi vòng thở 3 nhịp rồi một cú nhảy (nhún - bật - rơi - nảy nhẹ), ~6 s.
        // Hàng con vật vẽ SAU để đè phần bệ chồng lên nó.
        // Vào sảnh (05/11): bệ bung, thú RƠI xuống bệ (nảy nhẹ), hàng con vật trượt từ phải vào; vòng thở / nhảy của thú
        // chỉ bắt đầu SAU cú rơi (moveBy của cú nhảy là tương đối - chạy chồng lên cú rơi là lệch chỗ).
        pop(lb('mped', X(at.mped[0]), Y(at.mped[1]), 0), 0.1, 0.7, 1.04);
        var ms = lb('mbody', X(at.mbody[0]), 0, 0);
        var md0 = dim(ms);
        ms.setAnchorPoint(cc.p(0.5, 0));
        ms.setPosition(X(at.mbody[0]), Y(at.mbody[1] + (ON_LB_LIFT[this._theme] || 0) - md0.h / 2));
        var s0 = ms.getScale(), jh = Math.round(md0.h * 0.16 * k);
        var breathe = function () { return cc.sequence(cc.scaleTo(0.75, s0 * 1.025), cc.scaleTo(0.75, s0)); };
        var msLoop = function () {
            // RepeatForever phải là action ngoài cùng (nằm trong Sequence là chết im trên JSB)
            ms.runAction(cc.repeatForever(cc.sequence(
                breathe(), breathe(), breathe(),
                cc.scaleTo(0.12, s0 * 1.08, s0 * 0.9),
                cc.spawn(cc.moveBy(0.28, 0, jh).easing(cc.easeOut(2)), cc.scaleTo(0.28, s0 * 0.95, s0 * 1.07)),
                cc.spawn(cc.moveBy(0.24, 0, -jh).easing(cc.easeIn(2)), cc.scaleTo(0.24, s0)),
                cc.scaleTo(0.08, s0 * 1.07, s0 * 0.92),
                cc.scaleTo(0.14, s0).easing(cc.easeBackOut())
            )));
        };
        if (intro) {
            var msEnd = onFxSlide(ms, 0.16, 0, F.lbMascotDY * k, 0.45);
            ms.runAction(cc.sequence(cc.delayTime(msEnd + 0.1), cc.callFunc(msLoop)));
        } else msLoop();
        slide(lb('row', X(at.row[0]), Y(at.row[1]), 0), 0.26, F.lbRowDX, 0, 0.34);

        // ── đáy: DAILY / TASKS / SHOP; chấm đỏ ở góc trên phải ICON của nút (ON_KIT_ART[t].dot, đo trên mảnh Codex - anh
        // 02/11 "nút alert ở button để cạnh icon hơn và nhấp nháy nhẹ"; thế giới chưa đo: chỗ mockup, TASKS cùng độ lệch) ─
        // Vào sảnh: ba nút trồi từ dưới lên so le, chấm đỏ bung sau nút của nó rồi mới thở.
        var KD = ON_KIT_ART[this._theme] && ON_KIT_ART[this._theme].dot, ds = k / ON_LB_K;
        var KB = (ON_KIT_ART[this._theme] && ON_KIT_ART[this._theme].btn) || {};   // nút vẽ to hơn: co + dời tâm
        var acts = [['daily', 'pop:daily', ONProfile.dailyStatus().canClaim],
                    ['tasks', 'pop:task', this._hasClaimable()],
                    ['shop', 'pop:shop', false]];
        var dotLoop = function (dot) {
            // thở nhẹ: phồng 15 % + mờ bớt rồi về, 1,1 s một nhịp
            dot.runAction(cc.repeatForever(cc.sequence(
                cc.spawn(cc.scaleTo(0.55, ds * 1.15).easing(cc.easeSineInOut()), cc.fadeTo(0.55, 150)),
                cc.spawn(cc.scaleTo(0.55, ds).easing(cc.easeSineInOut()), cc.fadeTo(0.55, 255)))));
        };
        for (i = 0; i < acts.length; i++) {
            var n = acts[i][0], bk = KB[n] ? KB[n][0] : 1, by = KB[n] ? KB[n][1] : at[n][1], nAt = 0.36 + i * F.lbGap;
            var bs = lb(n, X(at[n][0]), Y(by), 1), ad = dim(bs);
            if (bk !== 1) bs.setScale(bs.getScale() * bk);
            slide(bs, nAt, 0, -F.lbRise);
            hitAt(X(at[n][0]), Y(by), ad.w * bk, ad.h * bk + 6, acts[i][1]);
            if (acts[i][2]) {
                var dd = (KD && KD[n]) || [at.dot[0] - at.daily[0], at.dot[1] - at.daily[1]];
                var dot = lb('dot', X(at[n][0] + dd[0] * bk), Y(by + dd[1] * bk), 3, this._icons);
                if (intro) {
                    var dEnd = onFxPop(dot, nAt + F.lbIn, { over: 1.3, t: 0.22 });
                    dot.runAction(cc.sequence(cc.delayTime(dEnd + 0.05), cc.callFunc((function (d0) {
                        return function () { dotLoop(d0); };
                    })(dot))));
                } else dotLoop(dot);
            }
        }

        // ── vòng lặp nhẹ: 4 sao lấp lánh lệch pha (hai đầu logo, góc PLAY, cạnh linh vật) + 3 hạt sáng trôi chậm lên sau
        // khung (nền cảnh bên phải). Mảnh sao của thế giới cộng sáng - không vẽ bằng DrawNode.
        var tw0 = intro ? 1.0 : 0.2, tws = [
            [X(at.logo[0]) - lgd.w * 0.42 * k, Y(at.logo[1]) + lgd.h * 0.22 * k, 22],
            [X(at.logo[0]) + lgd.w * 0.43 * k, Y(at.logo[1]) - lgd.h * 0.18 * k, 17],
            [X(at.play[0]) + pd.w * 0.40 * k, Y(at.play[1]) + pd.h * 0.30 * k, 19],
            [X(at.mbody[0]) + md0.w * 0.36 * k, Y(at.mbody[1] + (ON_LB_LIFT[this._theme] || 0)) + md0.h * 0.30 * k, 16]];
        for (i = 0; i < tws.length; i++) {
            onFxTwinkle(this._icons, tws[i][0], tws[i][1], tws[i][2] * k, tw0 + i * 0.55, F.lbTwPer[i], 4);
        }
        var drs = [[560, 110, 22, 170, 12], [760, 80, -28, 190, 10], [838, 240, -16, 150, 13]];
        for (i = 0; i < drs.length; i++) {
            onFxDrift(this._spr, X(drs[i][0]), Y(drs[i][1]), drs[i][2] * k, drs[i][3] * k, drs[i][4] * k,
                      (intro ? 0.9 : 0) + i * 1.9, F.lbDrift + i * 0.7, -1);
        }
    },


    /** Có nhiệm vụ nào xong mà chưa nhận? Chỉ để chấm đỏ trên nút TASKS. */
    _hasClaimable: function () {
        var m = ONProfile.missions();
        for (var i = 0; i < m.length; i++) {
            if (!m[i].claimed && m[i].prog >= m[i].target) return true;
        }
        return false;
    },

    /**
     * 'm:ss'. HIỆN KHÔNG AI GỌI: chỗ duy nhất dùng nó là dòng "N PAIRS M KINDS
     * m:ss" dưới hàng chọn màn, mà dòng đó chủ dự án đã bảo bỏ. Giữ lại vì nó
     * đứng một mình, không kéo theo gì, và định dạng đồng hồ là thứ sảnh sẽ cần
     * lại ngay khi có ai muốn khoe thời gian màn ở đâu đó.
     */
    _timeStr: function (sec) {
        var m = Math.floor(sec / 60), s = sec % 60;
        return m + ':' + (s < 10 ? '0' + s : s);
    },
    /** Một đồng xu bay: sprite coin của thế giới (DrawNode cũ nướng màu sẵn nên không mờ được; sprite thì được). */
    _coinDot: function (r, alpha) {
        var sp = onSpH('pp_coin', r * 2.2);
        if (alpha < 255) sp.setOpacity(alpha);
        return sp;
    },


    /**
     * Bầy xu bung ra ở (fromX,fromY), đứng một nhịp rồi bay về ví góc trên phải.
     *
     * onLand (tuỳ chọn) chạy ĐÚNG lúc xu tới nơi và chạy TRƯỚC _coinLand: popup
     * điểm danh mượn chỗ này để tự đóng, và nó phải đóng trước khi con số bò lên,
     * nếu không thì cú nhảy số diễn ra sau tấm mờ của popup và người chơi không
     * thấy phần thưởng của mình rơi vào ví.
     *
     * Trả về số giây tới lúc hạ cánh, cho người gọi nào cần canh thêm việc khác.
     */
    _flyCoins: function (fromX, fromY, count, onLand) {
        var self = this;
        if (this._dead) { if (onLand) onLand(); return 0; }
        var to = this._coinSlot || cc.p(this._W - 60, this._H - 34);
        count = Math.max(1, Math.min(10, count || 6));
        var dur = 0.52, hold = 0.45, pop = 0.16;

        this._coinPending = true;
        var landAt = (count - 1) * 0.05 + hold + dur * 0.72;
        this.scheduleOnce(function () {
            if (self._dead) return;
            if (onLand) onLand();
            self._coinLand();
        }, landAt);

        for (var i = 0; i < count; i++) {
            (function (i) {
                var delay = i * 0.05;
                // Toả theo hình TRÒN chứ không rắc ngẫu nhiên trong một ô chữ
                // nhật: toả tròn đọc ra "nổ tung ra từ chỗ vừa bấm", rắc trong ô
                // đọc ra "một vốc xu bị đổ".
                var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
                var rad = 24 + Math.random() * 16;
                var sx = fromX + Math.cos(ang) * rad;
                var sy = fromY + Math.sin(ang) * rad * 0.6;
                var ghosts = [
                    { a: 255, lag: 0.00, main: true },
                    { a: 120, lag: 0.06, main: false },
                    { a: 55,  lag: 0.12, main: false }
                ];
                for (var g = 0; g < ghosts.length; g++) {
                    (function (gh) {
                        var c = self._coinDot(9, gh.a);
                        c.setPosition(sx, sy);
                        self.addChild(c, 300);
                        var pre;
                        if (gh.main) {
                            // Chỉ xu CHÍNH hiện trong lúc đứng chờ. Hai bản mờ mà
                            // cũng hiện thì suốt nửa giây đứng yên chúng nằm chồng
                            // đúng lên xu chính, thành một cục dày sáng hơn hẳn —
                            // đuôi mờ chỉ có nghĩa khi đang di chuyển.
                            c.setScale(0.2);
                            pre = cc.sequence(
                                cc.delayTime(delay),
                                cc.scaleTo(pop * 0.6, 1.25).easing(cc.easeOut(2)),
                                cc.scaleTo(pop * 0.4, 1.0),
                                cc.delayTime(hold - pop)
                            );
                        } else {
                            c.setVisible(false);
                            pre = cc.sequence(
                                cc.delayTime(delay + hold + gh.lag),
                                cc.callFunc(function () { c.setVisible(true); })
                            );
                        }
                        c.runAction(cc.sequence(
                            pre,
                            cc.spawn(
                                // Vòng cung: xu vọt lên rồi mới quặt vào ví. Đường
                                // thẳng nhìn ra như bị hút, đường cong nhìn ra như
                                // được ném — nhẹ hơn, đỡ máy móc.
                                cc.bezierTo(dur, [
                                    cc.p(sx + (to.x - sx) * 0.25, sy + 80),
                                    cc.p(sx + (to.x - sx) * 0.75, to.y + 55),
                                    cc.p(to.x, to.y)
                                ]),
                                cc.sequence(cc.delayTime(dur * 0.78),
                                            cc.scaleTo(dur * 0.22, 0.1))
                            ),
                            cc.removeSelf()
                        ));
                    })(ghosts[g]);
                }
            })(i);
        }
        return landAt;
    },

    /** Xu đã tới ví: hạ cờ giữ số rồi cho con số bò lên số thật. */
    _coinLand: function () {
        if (this._dead) return;
        this._coinPending = false;
        this._rollCoinTo(ONProfile.coins());
    },

    /**
     * Con số trong ví BÒ từ số cũ lên số mới, kèm một cú nện.
     *
     * Bò chứ không gán thẳng: gán thẳng báo được "có gì đó vừa đổi" nhưng không
     * báo được ĐỔI BAO NHIÊU — mắt đọc số cũ ở khung hình này, số mới ở khung
     * hình sau, còn phần thưởng thì phải tự trừ trong đầu. Bò lên thì chính quãng
     * bò là phần thưởng, đọc ra ngay.
     *
     * Đọc lại self._coinLbl mỗi bước chứ không giữ tham chiếu: sảnh có thể vẽ lại
     * giữa chừng (popup đóng) và nhãn cũ khi đó đã bị removeAllChildren dọn đi.
     */
    _rollCoinTo: function (target) {
        var self = this;
        var from = this._coinShown;
        if (this._coinRoll) { this.unschedule(this._coinRoll); this._coinRoll = null; }

        if (this._coinLbl) {
            var sx = this._coinSX || 1;
            this._coinLbl.stopAllActions();
            // dừng giữa lúc ví còn trượt vào / số còn đếm (hoạt cảnh vào sảnh): về đúng chỗ cuối, hiện ra
            if (this._coinPos) this._coinLbl.setPosition(this._coinPos);
            this._coinLbl.setVisible(true);
            this._coinLbl.setScale(sx, 1);
            this._coinLbl.runAction(cc.sequence(
                cc.scaleTo(0.08, sx * 1.32, 1.32),
                cc.scaleTo(0.12, sx, 1.0).easing(cc.easeBackOut())
            ));
        }
        OnetSoundEngine.playCoin();

        if (target === from) { this._coinShown = target; return; }
        var dur = 0.45, t = 0;
        var step = function (dt) {
            t += dt;
            var f = t / dur;
            if (f > 1) f = 1;
            self._coinShown = Math.round(from + (target - from) * f);
            if (self._coinLbl) self._coinLbl.setString('' + self._coinShown);
            if (f >= 1) { self.unschedule(step); self._coinRoll = null; }
        };
        this._coinRoll = step;
        this.schedule(step);
    },

    // ── chạm ────────────────────────────────────────────────────────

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
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        if (b.act.indexOf('lv:') === 0) self._lvHoldStart(parseInt(b.act.slice(3), 10));
                        else self._onButton(b.act);
                        return true;
                    }
                }
                return false;
            },
            onTouchEnded: function () { self._lvHoldEnd(); },
            onTouchCancelled: function () { self._lvHoldEnd(); }
        });
        cc.eventManager.addListener(this._listener, this);
    },
    /**
     * ═══ PHÍM BACK CỨNG ═══
     * AppActivity không nạp chồng onBackPressed: phím JS không ăn rơi xuống finish() = ĐÓNG HẲN APP. Nên: đang mở
     * popup thì lùi một nấc, popup rời game đang mở thì đóng nó (onLeavePopup tự bật/tắt), ở sảnh trần mới hỏi rời.
     * Gắn theo node: tự gỡ khi sảnh rời cây node.
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._dead) return;
                if (self._pop && !self._pop._dead && !self._onLeave) { self._pop._finish(); return; }
                onLeavePopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    /**
     * Giữ -/+ (anh 01/11 tối "giữ trừ/cộng level thì số tăng tốc chạy nhanh"): chạm = một bước + vẽ lại như cũ; giữ
     * quá 0,4 s thì lặp, nhịp nhanh dần 8 -> ~30 bước/s. Khi đang lặp CHỈ đổi chuỗi nhãn LEVEL (dựng lại cả sảnh
     * 30 lần/s là rác native - xem chú thích _buildUI); thả tay mới vẽ lại một lần (khoá / số ô / thế giới theo màn).
     */
    _lvHoldStart: function (dir) {
        var self = this;
        this._lvHoldEnd();
        var v = this._pick + dir;
        if (v < 1 || v > ON_LEVEL_COUNT) { OnetSoundEngine.playDeny(); return; }
        this._onButton('lv:' + dir);
        var h = { dir: dir, t: 0, next: 0.4, n: 0, moved: false };
        this._lvHold = h;
        this._lvTick = function (dt) {
            if (self._dead || self._lvHold !== h) return;
            h.t += dt;
            while (h.t >= h.next) {
                h.t -= h.next;
                h.n++;
                h.next = Math.max(0.033, 0.12 * Math.pow(0.88, h.n));
                var nv = self._pick + h.dir;
                if (nv < 1 || nv > ON_LEVEL_COUNT) { self._lvHoldEnd(); return; }
                self._pick = nv;
                h.moved = true;
                if (h.n % 3 === 1) OnetSoundEngine.playSelect();
                var t = self._lvT;
                if (t) {
                    t.setString('LEVEL ' + nv + ' / ' + ON_LEVEL_COUNT);
                    var w = t.getContentSize().width;
                    t.setScaleX(self._lvMaxW && w > self._lvMaxW ? self._lvMaxW / w : 1);
                }
            }
        };
        this.schedule(this._lvTick);
    },

    _lvHoldEnd: function () {
        var h = this._lvHold;
        if (!h) return;
        this._lvHold = null;
        if (this._lvTick) { this.unschedule(this._lvTick); this._lvTick = null; }
        if (h.moved && !this._dead) { this._fxLv = true; this._buildUI(); }
    },

    _onButton: function (act) {
        var self = this;
        var redraw = function () { self._pop = null; self._buildUI(); };

        if (act === 'play') {
            // Chốt khoá ở ĐÂY chứ không chỉ ở nút xám: _pick đi được vào vùng chưa mở để xem trước.
            var top = Math.min(ONProfile.level(ONProfile.mode()), ON_LEVEL_COUNT);
            if (this._pick > top) { OnetSoundEngine.playDeny(); return; }
            this._scene.startGame(ONProfile.mode(), this._pick);
            return;
        }
        if (act === 'back') { onLeavePopup(this); return; }
        if (act === 'cheat') {
            OnetSoundEngine.playSelect();
            this._pop = new OnetCheat(redraw);
            this.addChild(this._pop, 200);
            return;
        }

        if (act.indexOf('mode:') === 0) {
            ONProfile.setMode(parseInt(act.slice(5), 10));
            // Giữ nguyên màn đang chọn (anh 01/11 tối "khi đổi độ khó, level bên dưới giữ nguyên"): độ khó mới chưa mở
            // tới màn đó thì nhãn xám + khoá như khi bấm + đi quá, PLAY chặn (xem _buildUI).
            OnetSoundEngine.playSelect();
            this._fxSel = true;            // _buildUI: nút độ khó vừa chọn phồng một nhịp
            redraw();
            return;
        }
        if (act.indexOf('lv:') === 0) {
            var v = this._pick + parseInt(act.slice(3), 10);
            if (v < 1 || v > ON_LEVEL_COUNT) { OnetSoundEngine.playDeny(); return; }
            this._pick = v;
            OnetSoundEngine.playSelect();
            this._fxLv = true;             // _buildUI: nhãn LEVEL phồng một nhịp
            redraw();
            return;
        }
        if (act.indexOf('pop:') === 0) {
            var which = act.slice(4);
            OnetSoundEngine.playSelect();
            // Nhớ popup vào this._pop để phím back cứng đóng được nó; redraw xoá lại về null khi popup tự đóng.
            if (which === 'daily') this._pop = new OnetDaily(redraw);
            else if (which === 'task') this._pop = new OnetTasks(redraw);
            else if (which === 'shop') this._pop = new OnetShop(redraw);
            else return;
            this.addChild(this._pop, 200);
        }
    }
});

/**
 * Xem quảng cáo thưởng rồi gọi lại cb(được_thưởng_hay_không).
 *
 * Chép đúng ba cái chốt của CasualAds._playRevive, và chép có lý do: cả ba đều
 * là hoá đơn đã trả rồi.
 *   1. onClosed bắn cả khi người chơi tua ra sớm -> phải xem cờ rewarded, không
 *      được coi "đóng" là "đã xem".
 *   2. Có lúc chẳng callback nào tới -> đồng hồ canh.
 *   3. Kho rewarded rỗng thì showRewardedForReward trả false NGAY và sẽ không có
 *      sự kiện đóng nào -> chốt tại chỗ, đừng bắt người chơi nhìn màn hình trống
 *      15 giây sau khi vừa bấm.
 * Ngoài native (trình duyệt lúc dựng thử) thì coi như không xem được, chứ không
 * tặng không: tặng không ở đây là mỗi lần chạy thử lại thấy một con số khác.
 */
function _onWatchAd(cb) {
    if (!cc.sys.isNative || typeof MyGameAds === 'undefined') { cb(false); return; }
    var settled = false, got = false, tid = null;
    // cb dựng lại popup/nhãn, nên đi qua CasualAds.afterAd: chạy ngay trong
    // callback đóng quảng cáo thì ngữ cảnh GL có thể chưa về.
    // Xem chú thích dài ở CasualAds.afterAd (#535).
    var settle = function () {
        if (settled) return;
        settled = true;
        if (tid) clearTimeout(tid);
        CasualAds.afterAd(function () { cb(got); });
    };
    tid = setTimeout(settle, 15000);
    var shown = MyGameAds.getInstance().showRewardedForReward(
        function () { got = true; }, settle);
    if (!shown) settle();
}

/**
 * ═══ POPUP SẢNH THEO DEMO ANH DUYỆT 01/11 ═══
 * Demo: scratch-mh/onet-reskin-art/gen2/on_popups_concept.png (ô trên trái = Daily, dưới trái = Shop),
 * on_tasks_concept.png (ô trái = Tasks). Anh 01/11 tối: "Item phải giống nhau giữa các theme, title phải khớp slot bên
 * dưới, uốn cong,.. tất cả phải giống hệt mockup demo". Mảnh = tấm tách Codex của chính demo (tools/on_popup.py):
 *   - khung mỗi thế giới (kể cả biển tên trống + nút X, Tasks kể cả tấm lót + 3 hàng): ảnh rời on_<t>_pf_<kind>.webp;
 *   - item CHUNG 4 thế giới (thẻ ngày, CLAIM, x2, thẻ shop, huy hiệu, thanh, xu + nút nhiệm vụ): atlas on_pi.
 * Mọi toạ độ = đv quanh TÂM MÀN như demo (y lên), co theo this._s (màn hẹp / thấp thì co cả popup).
 *
 * ON_POP_ART (in bởi tools/on_popup.py): items = tâm từng mảnh item; f = [tâm x, tâm y, rộng, cao] khung; x = [tâm,
 * bán kính] nút X; p = [tâm, rộng, cao] ruột biển tên; title = lệch tâm chữ demo so với tâm ruột biển Rừng; fill = lề
 * ruột thanh [trái, phải, lệch y, cao]; bar = cỡ rãnh; btn / tcoin = [tâm, rộng, cao] nút / xu trong mảnh go (hàng 1);
 * dim = màu nhuộm ô đã nhận (thẻ ngày 1 tối / thẻ thường).
 */
var ON_PI_K = 1536 / 889;          // px tấm Codex (on_pi, on_<t>_pf_*) / đv
var ON_TITLE_CAP = 73;             // px cao ruột chữ hoa trong ảnh tiêu đề on_pi_t_* (on_kit.py TITLE_H 132)
var ON_POP_ART = {
    items: { b_chain: [-185.5, -9.3], b_fast: [-185.5, -115.2], b_level: [-185.5, 95.5], b_pairs: [-185.2, 94.6], b_play: [-185.5, -115.8], b_stars: [-185.8, -8.1], bar: [-12.2, -137.2], check: [-204.6, 74.6], claim: [-107.9, -172.5], d1: [-206.9, 77.2], d2: [-86.8, 76.9], d3: [32.1, 77.5], d4: [-207.2, -59.4], d5: [-87.1, -59.4], d6: [32.1, -59.4], d7: [179.7, 8.1], glow: [-86.8, 76.9], go: [177.4, 93.7], ok: [177.7, -10.2], s1: [-179.4, -2.6], s2: [5.5, -2.6], s3: [189.0, -2.6], sb1: [-180.0, -103.9], sb2: [4.9, -104.2], sb3: [188.7, -103.9], x2: [133.1, -172.5] },
    fill: [2.3, 2.3, 0.0, 25.5], bar: [233.8, 30.1], btn: [177.4, 75.2, 109.4, 42.8], tcoin: [149.3, 115.1, 38.2, 38.2], dim: [188.0, 175.0, 175.0],
    jungle: { f: { daily: [-3.8, 19.9, 633.8, 445.1], shop: [0.0, 21.4, 642.4, 442.2], tasks: [6.4, 7.5, 560.3, 450.3] }, x: { daily: [271.2, 165.8, 24.0], shop: [269.1, 165.8, 25.2], tasks: [245.1, 173.0, 20.8] }, p: { daily: [12.4, 192.4, 283.0, 52.7], shop: [9.8, 190.1, 178.3, 53.8], tasks: [0.6, 190.7, 257.0, 55.0] } },
    farm: { f: { daily: [-0.3, 23.1, 634.9, 437.6], shop: [-0.3, 26.6, 645.3, 427.1], tasks: [6.7, 12.7, 562.0, 449.1] }, x: { daily: [268.0, 154.8, 28.6], shop: [271.4, 168.7, 27.2], tasks: [235.9, 176.2, 24.6] }, p: { daily: [15.3, 190.4, 260.9, 50.9], shop: [-2.0, 191.0, 173.1, 44.0], tasks: [8.4, 197.3, 250.6, 56.7] } },
    ocean: { f: { daily: [-0.3, 19.9, 611.8, 446.2], shop: [-0.3, 25.4, 618.7, 410.9], tasks: [9.3, 13.9, 563.7, 448.0] }, x: { daily: [267.7, 155.4, 28.1], shop: [258.1, 169.6, 23.7], tasks: [240.5, 174.8, 23.7] }, p: { daily: [11.6, 181.4, 275.5, 55.0], shop: [1.9, 186.0, 171.7, 37.6], tasks: [3.8, 191.3, 243.7, 43.4] } },
    candy: { f: { daily: [-0.9, 25.7, 616.4, 442.8], shop: [0.9, 23.4, 626.8, 435.8], tasks: [3.8, 12.1, 556.2, 443.3] }, x: { daily: [273.2, 149.6, 28.6], shop: [274.6, 158.0, 28.9], tasks: [244.8, 166.1, 23.7] }, p: { daily: [1.2, 180.0, 284.8, 49.8], shop: [1.4, 181.4, 197.4, 53.8], tasks: [7.5, 186.0, 241.9, 44.6] } },
    title: { daily: [1.4, 6.1], shop: [-1.5, 5.5], tasks: [4.9, 3.3] }
};
// Co / dời khung popup Trại / Biển / Kẹo cho RUỘT khớp ruột khung Rừng (item chung 4 thế giới đặt theo Rừng): anh 05/11
// "background có vẻ bé nên slot tràn ra ngoài (gui jungle thì vừa đẹp)". [sx, sy, ox, oy]: điểm đo trên khung thế giới
// (đv quanh tâm màn, ON_POP_ART.<t>) -> (sx * x + ox, sy * y + oy). In bởi tools/on_popfit.py (Tasks: khớp 3 hàng kem;
// Daily / Shop: khớp ruột tối), lệch tỉ lệ ngang / dọc <= 4%. Thế giới không có ở đây = giữ nguyên (Rừng).
var ON_POP_FIT = {
    farm: { daily: [1.0449, 1.0291, -0.7, 0.1], shop: [1.0139, 1.0077, -2.6, 12.2], tasks: [1.0368, 0.9969, 1.5, 0.9] },
    ocean: { daily: [1.0563, 1.0561, 0.8, 11.2], shop: [1.0356, 1.0437, 0.0, -0.9], tasks: [1.0038, 1.0155, 0.3, -1.7] },
    candy: { daily: [1.0569, 1.0992, 3.3, 9.5], shop: [1.0197, 1.0605, -3.8, 15.6], tasks: [1.0382, 1.0539, 3.6, 1.8] }
};
// chữ tối trên tấm sáng (số xu, OWNED, tên nhiệm vụ) - item chung theo Rừng
var ON_POP_INK = [62, 36, 16];
var ON_POP_BTN_OUT = { g: [24, 92, 14], o: [140, 56, 6] };   // viền chữ trắng trên nút xanh / cam
/**
 * Chữ đo trên demo (scratchpad meas_txt.py: bbox nét chữ, đv; cap = cao chữ hoa). title = [cap, bề ngang tối đa,
 * bán kính cung]: demo uốn chữ tiêu đề theo cung tròn (hai đầu thấp hơn giữa: Daily ~11 đv ở chữ D cách giữa 129 đv).
 * Daily: tag / amt = [lệch x, lệch y so với tâm thẻ, cap]; claim / x2 = [tâm x, tâm y, cap] tuyệt đối.
 * Shop: [lệch x, lệch y so với tâm thẻ, cap]. Tasks: rows = tâm hàng; name = [mép trái, lệch y, cap], name2 = lệch y
 * hai dòng, nameR = mép phải; bar = lệch y thanh 1 dòng / 2 dòng; cnt = [tâm x, cap]; rew = [mép trái, lệch y, cap];
 * btnT = cap chữ nút.
 */
var ON_POP_LAY = {
    daily: { title: [37, 290, 750], tag: [0, 45.2, 15.5], amt: [-0.3, -44.2, 18.5], tag7: [2.5, 107.3, 17.5],
             amt7: [0.1, -108.8, 19.5], claim: [-108.2, -169.5, 30], x2: [164.5, -170.1, 30] },
    shop: { title: [38, 130, 430], name: [-1, -12.5, 19.6], own: [0.5, -48.4, 11.8], price: [26.4, -100.8, 22.5] },
    tasks: { title: [26.5, 239, 850], rows: [93.6, -10.7, -115.0], name: [-128.6, 17.6, 14.5], name2: [25.3, 3.9],
             nameR: 128, bar: [-17.1, -22.2], cnt: [-14.7, 13], rew: [178.2, 19.6, 19.5], btnT: 18 }
};

/**
 * OnetPopup — khung chung của bốn popup ở sảnh.
 *
 * Có bốn hộp thoại; nếu mỗi hộp tự dựng nền, tự bắt chạm, tự đóng thì mỗi cái
 * bẫy phải sửa bốn lần. Bẫy ở đây có thật và đã cắn một lần rồi: chạm XUYÊN
 * popup xuống nút sảnh bên dưới. Nên onTouchBegan của khung này LUÔN trả true —
 * chạm ra ngoài tấm nền vẫn bị nuốt. Đắt hơn stopPropagation một chút nhưng
 * không thể quên ở popup thứ năm.
 *
 * Lớp con chỉ cần: gọi _super(tiêu đề, w, h, cb), vẽ ruột trong _body(), và cài
 * _onAct().
 */
var OnetPopup = cc.Layer.extend({

    ctor: function (title, w, h, onClose) {
        this._super();
        var W = cc.winSize.width, H = cc.winSize.height;
        this._W = W; this._H = H;
        this._title = title;
        this._onClose = onClose;
        this._hit = [];
        // Bia mộ cho callback bất đồng bộ. Là boolean JS THUẦN, cố ý: mọi cách
        // hỏi "node còn sống không" của cocos (isRunning, getParent) đều phải
        // chạm vào phần native — mà chính phần native đó mới là thứ có thể đã
        // bị giải phóng. Hỏi nó để biết nó còn hay không là tự sập.
        this._dead = false;

        // Kẹp theo màn: cùng một popup phải sống được ở máy 4:3 rộng 667.
        w = Math.min(w, W - 40);
        h = Math.min(h, H - 40);
        this._px = Math.floor((W - w) / 2);
        this._py = Math.floor((H - h) / 2);
        this._pw = w; this._ph = h;

        // ═══ LỚP MỜ TÁCH KHỎI RUỘT POPUP ═══
        //
        // Trước đây lớp mờ toàn màn được vẽ vào chính _dn cùng với tấm popup. Nó
        // chạy được, nhưng khoá luôn đường làm hiệu ứng BẬT RA: muốn phóng to
        // tấm popup thì phải phóng cái node chứa nó, mà nếu lớp mờ nằm cùng node
        // thì nó co lại theo và bốn góc màn hình hở ra nền sảnh.
        //
        // Vẽ đúng MỘT LẦN ở ctor, không đụng tới trong _rebuild: nó không bao giờ
        // đổi, mà DrawNode thì càng ít clear càng ít cửa cho cú sập GL.
        var sc = onC(onPal().scrim);
        this._scrim = new cc.LayerColor(sc, W, H);
        this.addChild(this._scrim, -1);
        onFadeIn(this._scrim, sc.a, ON_FX.scrim);   // hiện dần, không phóng theo ruột (anh 02/11)

        // ═══ NODE RUỘT, PHÓNG QUANH TÂM TẤM POPUP ═══
        //
        // Ruột vẽ bằng TOẠ ĐỘ TUYỆT ĐỐI của màn hình (mọi hàm _box/_label đều
        // nhận x,y màn hình), nên muốn phóng quanh tâm tấm popup phải làm đúng
        // hai việc: cho node một contentSize bằng cả màn, và đặt điểm neo vào
        // đúng tâm tấm. Khi đó cc.scaleTo phóng quanh tâm tấm mà không phải sửa
        // một dòng nào trong bốn lớp con.
        //
        // cc.Node (khác cc.Layer) KHÔNG bỏ qua điểm neo, nên cách này chạy được;
        // đổi sang cc.Layer là điểm neo mất tác dụng và popup phóng từ góc trái
        // dưới màn hình.
        this._content = new cc.Node();
        this._content.setContentSize(cc.size(W, H));
        this._content.setAnchorPoint(cc.p((this._px + w / 2) / W, (this._py + h / 2) / H));
        this._content.setPosition(this._px + w / 2, this._py + h / 2);
        this.addChild(this._content, 0);

        // Tầng: mảnh khung / nút (sprite) < DrawNode (thanh tiến độ) < chữ < icon.
        this._spr = new cc.Node();   this._content.addChild(this._spr, 0);
        this._dn = new cc.DrawNode();
        this._content.addChild(this._dn, 1);
        this._txt = new cc.Node();   this._content.addChild(this._txt, 2);
        this._icons = new cc.Node(); this._content.addChild(this._icons, 3);
        // Tầng CỤM (05/11): mỗi ô ngày / hàng nhiệm vụ / thẻ shop là một node riêng chứa đủ mảnh + chữ + icon của nó
        // (z trong cụm giữ thứ tự sprite < chữ < icon) -> cả ô nảy lên quanh tâm của nó, lần lượt. Nằm trên khung (_spr),
        // dưới tiêu đề (_txt) và đĩa nút X phủ lại (_icons). Xem _grp / _put.
        this._items = new cc.Node(); this._content.addChild(this._items, 1);
        this._grps = [];
        this._g = null;
        this._fresh = true;            // lần dựng ĐẦU: nội dung hiện so le + số đếm lên (dựng lại sau nhận / mua thì không)

        this._initTouch();
        this._popIn();
        return true;
    },

    /**
     * Hiệu ứng bật ra: cả KHỐI (khung + tiêu đề + nội dung + nút) 0,55 -> 1,04 -> 1 (~0,23 s, ON_FX.box*); nội dung chính
     * hiện so le SAU đó (_ppIntro).
     *
     * Khối chỉ có SCALE, không có fade. ccui.Text trên JSB này không mờ được (đã ghi ở
     * OnetGameLayer._buildToast), mà popup thì gần như toàn chữ — làm nửa vời
     * kiểu "khung mờ dần còn chữ hiện ngay" nhìn còn tệ hơn không có gì.
     *
     * runAction chạy được dù node chưa gắn vào cây: cocos treo hành động ở trạng
     * thái tạm dừng rồi tự chạy tiếp ở onEnter. Nhờ vậy lớp con gọi _super(...)
     * trong ctor là xong, không phải nhớ gọi thêm gì sau addChild.
     */
    _popIn: function () {
        onFxBox(this._content);
    },

    /**
     * Mở một CỤM tâm (sx, sy) toạ độ màn: mọi mảnh / chữ / icon vẽ sau đó (tới _grpEnd) vào cụm theo toạ độ tương đối
     * (_put) -> cụm nảy lên / phồng quanh tâm của nó mà toạ độ cuối không đổi. _grp(x, y) = cùng thứ, đv quanh tâm màn.
     */
    _grpXY: function (sx, sy) {
        var g = new cc.Node();
        g.setPosition(sx, sy);
        g._gx = sx; g._gy = sy;
        this._items.addChild(g);
        this._grps.push(g);
        this._g = g;
        return g;
    },
    _grp: function (x, y) { return this._grpXY(this._X(x), this._Y(y)); },
    _grpEnd: function () { this._g = null; },
    /** Gắn node (đã đặt toạ độ màn) vào cụm đang mở (đổi sang toạ độ tương đối, z theo tầng) hoặc vào tầng `layer`. */
    _put: function (node, layer) {
        var g = this._g;
        if (!g) { layer.addChild(node); return node; }
        var p = node.getPosition();
        node.setPosition(p.x - g._gx, p.y - g._gy);
        g.addChild(node, layer === this._txt ? 2 : (layer === this._icons ? 3 : 0));
        return node;
    },
    /** Thời điểm cụm thứ i (mặc định: cụm vừa mở) bắt đầu nảy lên (_ppIntro). */
    _gAt: function (i) {
        if (i === undefined) i = this._grps.length - 1;
        return ON_FX.itemAt + Math.max(0, i) * ON_FX.itemGap;
    },
    /** Lần dựng đầu: các cụm nảy lên lần lượt (0 -> 1,08 -> 1 + trồi lên), sau khi khối popup đã bung. */
    _ppIntro: function () {
        var rise = ON_FX.itemRise * (this._s || 1);
        for (var i = 0; i < this._grps.length; i++) onFxPop(this._grps[i], this._gAt(i), { rise: rise });
    },
    /** Lúc cụm vừa mở đứng yên xong (lần dựng đầu), dùng cho vòng lặp / số đếm bắt đầu sau khi ô đã hiện. */
    _gEnd: function () { return this._fresh ? this._gAt() + ON_FX.itemIn : 0; },
    /** Sao lấp lánh trong cụm đang mở (toạ độ đv quanh tâm màn), cỡ h đv; lệch pha d, chu kỳ per giây. */
    _ppTwinkle: function (x, y, h, d, per) {
        var g = this._g, sx = this._X(x), sy = this._Y(y);
        if (g) onFxTwinkle(g, sx - g._gx, sy - g._gy, h * this._s, d, per, 4);
        else onFxTwinkle(this._icons, sx, sy, h * this._s, d, per, 4);
    },
    /**
     * "Vệt sáng quét" quanh ô của cụm đang mở (ô hôm nay - anh 05/11): một sao cộng sáng chạy vòng theo viền ô w x h đv
     * (tâm cụm), mỗi vòng ~1,6 s rồi nghỉ. Atlas không có mảnh vệt sáng nên dùng sao chạy viền thay vì dải sáng cắt theo ô.
     */
    _ppSweep: function (w, h, d) {
        var g = this._g, f = onFxStarFrame();
        if (!g || !f) return;
        var s = this._s, hw = w * s / 2, hh = h * s / 2, T = 1.6, per = (w + h) * 2;
        var sp = new cc.Sprite(f), k = 15 * s / Math.max(1, f.getOriginalSize().height);
        onFxAdd(sp);
        sp.setScale(0);
        sp.setPosition(-hw, hh);
        g.addChild(sp, 5);
        var leg = function (x, y, len) { return cc.moveTo(T * len / per, cc.p(x, y)); };
        sp.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
            sp.runAction(cc.repeatForever(cc.sequence(
                cc.callFunc(function () { sp.setPosition(-hw, hh); }),
                cc.scaleTo(0.12, k),
                leg(hw, hh, w), leg(hw, -hh, h), leg(-hw, -hh, w), leg(-hw, hh, h),
                cc.scaleTo(0.12, 0),
                cc.delayTime(0.9))));
            sp.runAction(cc.repeatForever(cc.rotateBy(1, 200)));
        })));
    },

    // Ba hàm đo/vẽ dưới đây trùng tên với bên OnetLobby và cố ý trùng: hai lớp
    // không có quan hệ thừa kế, gộp lại thì phải đẻ thêm một lớp tiện ích chung
    // chỉ để nuôi sáu dòng.
    _measure: function (str, size) {
        return new ccui.Text(str, ON_FONT, size).getContentSize().width;
    },

    _fit: function (str, maxW, size, minSize) {
        var s = size, lo = minSize || 9;
        while (s > lo && this._measure(str, s) > maxW) s--;
        return s;
    },

    /** Chữ của popup: màu chữ thế giới + viền đậm (đọc được trên cả bốn nền popup: nâu, kem, xanh đậm, hồng). */
    _label: function (str, x, y, size, color, anchorX) {
        var t = onTxt(str, size, null, 2);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._put(t, this._txt);
        return t;
    },

    /** Mảnh UI của thế giới trong popup (đồng xu, nút vật phẩm...), cao `size`. */
    _icon: function (name, x, y, size) {
        var sp = onSpH(name, size || 20);
        sp.setPosition(x, y);
        this._put(sp, this._icons);
        return sp;
    },

    /** Nút kéo Scale9: kind 'g' xanh (mặc định) | 'o' cam | 'b' lam | 'off' xám (thiếu tiền — vẫn bấm được, kêu deny). */
    _btn: function (x, y, w, h, act, kind) {
        var b = onNine('btn_' + (kind === 'off' ? 'b' : (kind || 'g')), w, h);
        b.setPosition(x + w / 2, y + h / 2);
        if (kind === 'off') b.setColor(cc.color(150, 150, 150));
        this._put(b, this._spr);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
        return b;
    },

    // ── popup theo demo 01/11 (ON_POP_ART / ON_POP_LAY): toạ độ đv quanh tâm màn như demo, co theo this._s ──────────
    /** Co + đặt popup `kind` theo khung của thế giới (gọi trong ctor lớp con, trước _rebuild). */
    _ppSetup: function (kind) {
        var W = this._W, H = this._H, A = ON_POP_ART[onSkinTheme()] || ON_POP_ART.jungle;
        var ft = ON_POP_FIT[onSkinTheme()];
        this._ppFitM = (ft && ft[kind]) || [1, 1, 0, 0];
        var f = this._ppMap(A.f[kind]), x = this._ppMap(A.x[kind]);
        // hộp khung + nút X (đv quanh tâm màn): ngang giữ tâm màn như demo, dọc được dịch cho lọt
        var l = Math.min(f[0] - f[2] / 2, x[0] - x[2]), r = Math.max(f[0] + f[2] / 2, x[0] + x[2]);
        var t = Math.max(f[1] + f[3] / 2, x[1] + x[2]), b = f[1] - f[3] / 2;
        var s = Math.min(1, (W / 2 - 6) / Math.max(-l, r), (H - 8) / (t - b));
        this._kind = kind;
        this._L = ON_POP_LAY[kind];
        this._s = s;
        this._cx = W / 2;
        this._cy = H / 2;
        if (this._cy + t * s > H - 4) this._cy = H - 4 - t * s;
        else if (this._cy + b * s < 4) this._cy = 4 - b * s;
        this._pw = f[2] * s; this._ph = f[3] * s;
        this._px = this._X(f[0]) - this._pw / 2; this._py = this._Y(f[1]) - this._ph / 2;
        this._content.setAnchorPoint(cc.p(this._X(f[0]) / W, this._Y(f[1]) / H));
        this._content.setPosition(this._X(f[0]), this._Y(f[1]));
    },
    _X: function (x) { return this._cx + x * this._s; },
    _Y: function (y) { return this._cy + y * this._s; },
    /**
     * Hộp đo trên khung thế giới -> chỗ khung co theo ON_POP_FIT (this._ppFitM, _ppSetup): [x, y, w, h] (khung / ruột biển
     * tên) hoặc [x, y, r] (nút X: bán kính theo trung bình hai trục).
     */
    _ppMap: function (b) {
        var m = this._ppFitM || [1, 1, 0, 0];
        if (b.length === 3) return [m[0] * b[0] + m[2], m[1] * b[1] + m[3], b[2] * (m[0] + m[1]) / 2];
        return [m[0] * b[0] + m[2], m[1] * b[1] + m[3], b[2] * m[0], b[3] * m[1]];
    },

    /** Mảnh item chung on_pi_<name>, tâm (x, y) đv, đúng cỡ tấm (px / ON_PI_K). sp._w / sp._h = cỡ đv. */
    _pi: function (name, x, y, parent) {
        var f = cc.spriteFrameCache.getSpriteFrame('on_pi_' + name);
        if (!f) cc.log('Onet: thieu frame on_pi_' + name);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var cs = f ? f.getOriginalSize() : cc.size(0, 0);
        sp.setScale(this._s / ON_PI_K);
        sp.setPosition(this._X(x), this._Y(y));
        sp._w = cs.width / ON_PI_K; sp._h = cs.height / ON_PI_K;
        this._put(sp, parent || this._spr);
        return sp;
    },

    /** Mảnh on_pi_<name> kéo Scale9 cỡ w x h đv (góc giữ `cap` px, mặc định 42% cạnh ngắn), tâm (x, y). */
    _piNine: function (name, x, y, w, h, cap) {
        var f = cc.spriteFrameCache.getSpriteFrame('on_pi_' + name);
        if (!f) { cc.log('Onet: thieu frame on_pi_' + name); return new cc.Node(); }
        var r = f.getOriginalSize(), c0 = Math.round(Math.min(r.width, r.height) * 0.42);
        var cx = Math.min(cap ? cap[0] : c0, Math.floor(r.width / 2) - 1);
        var cy = Math.min(cap ? cap[1] : c0, Math.floor(r.height / 2) - 1);
        var n = new ccui.Scale9Sprite(f);
        n.setCapInsets(cc.rect(cx, cy, Math.max(1, r.width - 2 * cx), Math.max(1, r.height - 2 * cy)));
        n.setContentSize(cc.size(Math.max(2 * cx + 2, w * ON_PI_K), Math.max(2 * cy + 2, h * ON_PI_K)));
        n.setScale(this._s / ON_PI_K);
        n.setPosition(this._X(x), this._Y(y));
        this._put(n, this._spr);
        return n;
    },

    /**
     * Chữ Lilita cao chữ hoa `cap` đv, tâm (x, y); out = màu viền (null = không viền); ax = neo ngang; ow = bề dày viền
     * theo cao chữ (mặc định 0,19).
     */
    _ppTxt: function (str, x, y, cap, fill, out, ax, maxW, ow) {
        var s = this._s;
        var t = onTxt(str, Math.max(9, Math.round(cap / ON_CAP_K * s)), fill,
                      out ? Math.max(1, Math.round(cap * (ow || 0.19) * s)) : 0, out || undefined);
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, 0.5));
        t.setPosition(this._X(x), this._Y(y));
        var w = t.getContentSize().width;
        if (maxW && w > maxW * s) t.setScaleX(maxW * s / w);
        this._put(t, this._txt);
        return t;
    },

    /**
     * Tiêu đề UỐN CUNG như demo: từng chữ một đặt trên cung tròn bán kính R đv (tâm cung dưới chữ), xoay theo tiếp
     * tuyến; tâm chữ giữa ở (x, y). Khoảng cách chữ lấy từ bề ngang chuỗi con (giữ kerning của font). Bề ngang chuỗi
     * về đúng `maxW` như demo: dài hơn thì NÉN NGANG từng chữ (giữ cao chữ - chữ demo đặc, hẹp), ngắn hơn thì giãn
     * khoảng cách tối đa 8%.
     */
    _ppArc: function (str, x, y, cap, maxW, R, fill, out) {
        var s = this._s, fz = Math.max(9, Math.round(cap / ON_CAP_K * s));
        var ow = Math.max(1, Math.round(cap * 0.14 * s)), i;
        // tâm chữ i = bề ngang chuỗi con tới hết chữ i - nửa chữ i (JSB bỏ dấu cách cuối chuỗi khi đo: xem _eArc bảng
        // kết màn, OnetGameLayer.js)
        var mid = [];
        for (i = 0; i < str.length; i++) {
            mid.push(str.charAt(i) === ' ' ? 0 : this._measure(str.slice(0, i + 1), fz) - this._measure(str.charAt(i), fz) / 2);
        }
        var tot = this._measure(str, fz), k = maxW * s / Math.max(1, tot), Rp = R * s;
        var gk = Math.min(1, k), sk = Math.min(1.08, k);     // nén chữ / dãn khoảng cách
        for (i = 0; i < str.length; i++) {
            var ch = str.charAt(i);
            if (ch === ' ') continue;
            var a = (mid[i] - tot / 2) * sk / Rp;         // góc (rad) theo độ dài cung
            var t = onTxt(ch, fz, fill, ow, out);
            t.setScaleX(gk);
            t.setRotation(a * 180 / Math.PI);
            t.setPosition(this._X(x) + Rp * Math.sin(a), this._Y(y) - Rp * (1 - Math.cos(a)));
            this._txt.addChild(t);
        }
    },

    _ppHit: function (x, y, w, h, act) {
        var s = this._s;
        var b = { x: this._X(x) - w * s / 2, y: this._Y(y) - h * s / 2, w: w * s, h: h * s, act: act };
        this._hit.push(b);
        return b;
    },

    /** Khung (ảnh rời của thế giới: biển tên + nút X vẽ sẵn) + ruột (_body) + tiêu đề uốn cung trên biển tên. */
    _ppFrame: function () {
        var t = onSkinTheme(), A = ON_POP_ART[t] || ON_POP_ART.jungle, k = this._kind, L = this._L, pal = onPal();
        // khung (+ biển tên, nút X vẽ sẵn) co / dời theo ON_POP_FIT cho ruột khớp Rừng - item trong ruột giữ toạ độ Rừng
        var f = this._ppMap(A.f[k]), fm = this._ppFitM || [1, 1, 0, 0];
        var fr = new cc.Sprite('res/Onet/on_' + t + '_pf_' + k + '.webp');
        fr.setScale(this._s / ON_PI_K * fm[0], this._s / ON_PI_K * fm[1]);
        fr.setPosition(this._X(f[0]), this._Y(f[1]));
        this._spr.addChild(fr);
        this._body();
        this._g = null;              // tiêu đề / nút X dưới đây vào tầng chung, không vào cụm cuối của ruột
        // chữ: tâm = tâm ruột biển của thế giới + độ lệch chữ demo (Rừng); cao / bề ngang không tràn ruột biển
        var p = this._ppMap(A.p[k]), o = ON_POP_ART.title[k], cap = Math.min(L.title[0], p[3] * 0.8), mw = Math.min(L.title[1], p[2]);
        // ảnh chữ riêng thế giới (on_pi_t_<k>_<t>, Biển viền xanh navy) hoặc bộ chung
        var tf = ON_KIT[t] ? (cc.spriteFrameCache.getSpriteFrame('on_pi_t_' + k + '_' + t) ||
                              cc.spriteFrameCache.getSpriteFrame('on_pi_t_' + k)) : null;
        var ta = ON_KIT_ART[t] && ON_KIT_ART[t].title && ON_KIT_ART[t].title[k];
        if (tf) {
            // ảnh chữ Codex (anh 01/11: "dùng codex gen luôn ảnh text thay vì dùng text"): rộng tối đa bề ngang chữ demo
            // (+ viền) và 90% ruột biển, chữ hoa không cao quá chữ demo; tâm RUỘT chữ (bỏ khối 3D dưới chân) đặt đúng
            // tâm ruột biển (anh 02/11: "title cho vào giữa slot nền")
            var ts = tf.getOriginalSize(), tsp = new cc.Sprite(tf);
            tsp.setScale(this._s * Math.min(Math.min(L.title[1] * 1.03, p[2] * 0.9) / ts.width, cap / ON_TITLE_CAP));
            if (ta) tsp.setAnchorPoint(cc.p(ta[0], ta[1]));
            tsp.setPosition(this._X(p[0]), this._Y(p[1]));
            this._txt.addChild(tsp);
        } else {
            this._ppArc(this._title, p[0] + o[0], p[1] + o[1], cap, mw, L.title[2], pal.title, pal.out);
        }
        var x = this._ppMap(A.x[k]);
        this._ppHit(x[0], x[1], 2 * x[2] + 16, 2 * x[2] + 16, 'close');
        // nút X vẽ sẵn trong khung, thẻ / mảnh ruột vẽ SAU khung đè lên góc nút (Shop: thẻ 3) -> phủ lại đĩa nút cắt từ
        // chính khung (on_popup.py x_piece) lên lớp trên cùng (anh 02/11: "btn close bị slot đè vào")
        var xf = cc.spriteFrameCache.getSpriteFrame('on_' + t + '_pp_x_' + k);
        if (xf) {
            var xs = new cc.Sprite(xf);
            xs.setScale(this._s / ON_PI_K * fm[0], this._s / ON_PI_K * fm[1]);
            xs.setPosition(this._X(x[0]), this._Y(x[1]));
            this._icons.addChild(xs);
        }
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (self._closing) return true;     // đang rút (0,12 s): nuốt chạm, không bấm lại được
                var loc = touch.getLocation();
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        // Truyền cả ô CHẠM sang _onAct: mấy nút phát thưởng cần
                        // biết ngón tay vừa bấm ở đâu để thả bầy xu bay lên từ
                        // đúng chỗ đó. Tính lại toạ độ nút trong _onAct thì phải
                        // chép lại cả đoạn bố cục của _body — hai bản sao của
                        // cùng một phép tính, sớm muộn cũng lệch.
                        if (b.act === 'close') self._finish();
                        else self._onAct(b.act, b);
                        return true;
                    }
                }
                return true;   // nuốt cả cú chạm trượt — xem chú thích lớp
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    /**
     * Vẽ (hoặc vẽ lại) toàn bộ popup: nền mờ, tấm trắng, tiêu đề, nút X, rồi ruột.
     *
     * Xoá sạch rồi dựng lại từ đầu chứ không sửa từng node sau khi nhận thưởng:
     * sửa từng node là mở cửa cho hai nguồn sự thật, mà popup nào ở đây cũng chỉ
     * vài chục node.
     */
    _rebuild: function () {
        // ═══ CHỐT CHỐNG SẬP GL — ĐỌC KỸ TRƯỚC KHI GỠ ═══
        //
        // Popup này vẽ bằng cc.DrawNode, mà DrawNode giữ buffer BÊN GL. Khi popup
        // đã removeFromParent thì phần native của _dn được thả, còn biến JS _dn
        // vẫn trỏ vào đó. Gọi _dn.clear() lúc ấy là ghi vào vùng nhớ đã giải
        // phóng — đúng chữ ký của cú sập đã bắt được:
        //     Fatal signal 11 (SIGSEGV), fault addr 0x0 in tid ... (GLThread ...)
        //
        // Đường vào duy nhất là callback BẤT ĐỒNG BỘ của quảng cáo có thưởng
        // (_onAct 'claim2'): quảng cáo chạy 15-30 giây, thừa thời gian để người
        // chơi bấm X đóng popup. Lúc callback về thì popup đã chết từ lâu.
        if (this._dead) return;

        this._dn.clear();
        this._spr.removeAllChildren();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._items.removeAllChildren();
        this._grps = [];
        this._g = null;
        this._hit = [];

        if (this._L) this._ppFrame();     // popup theo mẫu 01/11 (Daily / Shop / Tasks)
        else this._plainFrame();
        this._g = null;
        // lần dựng đầu: các cụm nội dung nảy lên lần lượt sau khi khối bung (dựng lại sau nhận / mua: đứng sẵn)
        if (this._fresh) { this._fresh = false; this._ppIntro(); }
    },

    /** Khung chung (popup không theo mẫu 01/11 - CHEAT): tấm popup của thế giới, tiêu đề, nút X, rồi ruột. */
    _plainFrame: function () {
        var x = this._px, y = this._py, w = this._pw, h = this._ph, pal = onPal();
        // Khung popup của thế giới; tiêu đề ngồi trên biển tên giữa mép trên (ảnh vẽ sẵn trong khung).
        var panel = onNine('popup', w, h);
        panel.setPosition(x + w / 2, y + h / 2);
        this._spr.addChild(panel);
        var t = onTxt(this._title, onFitSize(this._title, w * 0.46, 26, 16), pal.title, 3);
        t.setPosition(x + w / 2, y + h - h * 0.085);
        this._txt.addChild(t);
        // Nút đóng tròn ở góc trên phải, thò ra ngoài khung một nửa như mọi popup kiểu này.
        var cs = 40;
        this._icon('close', x + w - 14, y + h - 14, cs);
        this._hit.push({ x: x + w - 14 - cs / 2 - 6, y: y + h - 14 - cs / 2 - 6, w: cs + 12, h: cs + 12, act: 'close' });

        this._body();
    },

    /** Lớp con cài đè. Để trống ở đây để popup thiếu sót vẫn mở/đóng được. */
    _body: function () {},
    _onAct: function () {},

    /**
     * Đóng: RÚT nhanh (ON_FX.closeT 0,12 s - khối về 0,85 + mờ, lớp mờ tắt) rồi mới gỡ (_finishNow). Đang rút thì
     * _closing nuốt mọi chạm; gọi lần hai (back cứng, xu hạ cánh) không làm gì.
     */
    _finish: function () {
        if (this._closing || this._dead) return;
        this._closing = true;
        var self = this;
        onFxClose(this._content, this._scrim, function () { self._finishNow(); });
    },

    /**
     * Gỡ listener TRƯỚC khi rời cây node. Ngược lại thì trên JSB còn một listener
     * trỏ vào node đã giải phóng, và cú chạm tiếp theo là "Invalid Native Object".
     */
    _finishNow: function () {
        if (this._dead) return;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        // Cắm bia mộ TRƯỚC removeFromParent, không phải sau: giữa hai lệnh đó
        // removeFromParent có thể thả nốt tham chiếu cuối và gọi cleanup, mà
        // cleanup lại chạy được callback của người khác. Đặt cờ sau là để hở
        // đúng cái khe mà cờ này sinh ra để bịt.
        this._dead = true;
        var cb = this._onClose;
        this._onClose = null;
        this.removeFromParent();
        if (cb) cb();
    }
});

/**
 * OnetDaily — điểm danh 7 ngày.
 *
 * Tự bật khi vào sảnh mà hôm nay chưa nhận (giấu sau nút thì phần lớn người chơi
 * không bao giờ mở), và vẫn mở lại được bằng nút DAILY để xem chuỗi.
 */
var OnetDaily = OnetPopup.extend({
    ctor: function (onClose) {
        this._super('DAILY BONUS', 613, 388, onClose);
        this._ppSetup('daily');
        this._rebuild();
        return true;
    },

    /**
     * Demo (anh 01/11): ngày 1-6 hai hàng ba thẻ bên trái, thẻ ngày 7 (rương) cao bằng hai hàng bên phải, dưới là CLAIM
     * + x2 (xem quảng cáo). Thẻ = mảnh demo: ngày 1 đã nhận = d1 (tối + tích), ngày 2 hôm nay = d2 (viền xanh sáng),
     * còn lại thẻ thường của ô (ngày 1 / 2 thường dùng thẻ ngày 3 - cùng đống xu nhỏ). Ngày khác đã nhận = thẻ thường
     * nhuộm màu thẻ 1 + dấu tích; hôm nay = thẻ thường + viền sáng (thẻ 7: viền kéo Scale9 + nhịp phóng).
     */
    _body: function () {
        var L = this._L, P = ON_POP_ART.items, JP = ON_SKIN_PAL.jungle, dim = onC(ON_POP_ART.dim);
        var st = ONProfile.dailyStatus();
        var rewards = ONProfile.dailyRewards();
        var n = Math.min(7, rewards.length);
        var col = [P.d1[0], P.d2[0], P.d3[0]], row = [P.d1[1], P.d4[1]];
        for (var i = 0; i < n; i++) {
            var day = i + 1;
            var taken = st.canClaim ? (day < st.day) : (day <= st.day);
            var today = !taken && day === st.day;
            var big = (i === 6);
            var x = big ? P.d7[0] : col[i % 3], y = big ? P.d7[1] : row[Math.floor(i / 3)];
            // mỗi thẻ ngày là một CỤM (thẻ + viền sáng + dấu tích + chữ) nảy lên lần lượt ngày 1 -> 7 (05/11)
            this._grp(x, y);
            var sp = this._pi(big ? 'd7' : 'd' + day, x, y);
            if (taken) {
                sp.setColor(dim);
                var ck = big ? this._pi('check', x, y - 8, this._icons)
                             : this._pi('check', x + P.check[0] - P.d1[0], y + P.check[1] - P.d1[1], this._icons);
                if (big) ck.setScale(ck.getScale() * 1.6);
            }
            if (today) {
                // viền sáng của thẻ 2 phủ lên thẻ thường; thẻ 7 to hơn -> kéo Scale9 cho ôm thẻ (+ phần viền thò ra)
                var g = cc.spriteFrameCache.getSpriteFrame('on_pi_glow'), d3 = cc.spriteFrameCache.getSpriteFrame('on_pi_d3');
                if (big && g && d3) {
                    var gr = g.getOriginalSize(), dr = d3.getOriginalSize();
                    var cap = Math.round(Math.min(gr.width, gr.height) * 0.3);
                    this._piNine('glow', x, y, sp._w + (gr.width - dr.width) / ON_PI_K, sp._h + (gr.height - dr.height) / ON_PI_K,
                                 [cap, cap]);
                } else {
                    // viền sáng là sprite thường -> sáng nhịp bằng độ mờ (Scale9 thẻ 7 thì không mờ tin được)
                    var gl = this._pi('glow', x + P.glow[0] - P.d2[0], y + P.glow[1] - P.d2[1]);
                    gl.runAction(cc.sequence(cc.delayTime(this._gEnd()), cc.callFunc((function (gl) {
                        return function () {
                            gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.55, 140).easing(cc.easeSineInOut()),
                                                                      cc.fadeTo(0.55, 255).easing(cc.easeSineInOut()))));
                        };
                    })(gl))));
                }
                // ô hôm nay: cả cụm phồng nhịp (cũ: chỉ thẻ 7 phồng) + sao chạy vòng viền ô (thay vệt sáng quét)
                onFxBreathe(this._g, this._gEnd() + 0.05, 1, 1, 1.04, 0.55);
                this._ppSweep(sp._w * 0.94, sp._h * 0.94, this._gEnd() + 0.2);
            }
            var tg = big ? L.tag7 : L.tag, am = big ? L.amt7 : L.amt;
            var tf = taken ? [200, 192, 180] : JP.ink;
            this._ppTxt('DAY ' + day, x + tg[0], y + tg[1], tg[2], tf, JP.out, 0.5, (big ? 120 : 100) - 20);
            var at = this._ppTxt('' + rewards[i], x + am[0], y + am[1], am[2], ON_POP_INK, null);
            // số xu của thẻ đếm từ 0 lên khi thẻ vừa hiện (lần mở đầu)
            if (this._fresh && rewards[i] > 0) onFxCount(at, 0, rewards[i], this._gAt() + 0.12, '', '', 0.42);
        }

        if (st.canClaim) {
            // Nhận thẳng, hoặc xem quảng cáo lấy gấp đôi. Nút thường đứng TRƯỚC (bên trái): lựa chọn mặc định.
            // CLAIM = nút chính "thở"; x2 lấp lánh nhẹ ở góc.
            this._grp(P.claim[0], P.claim[1]);
            var c = this._pi('claim', P.claim[0], P.claim[1]);
            this._ppHit(P.claim[0], P.claim[1], c._w + 8, c._h + 8, 'claim');
            onFxBreathe(this._g, this._gEnd() + 0.1, 1, 1);
            this._grp(P.x2[0], P.x2[1]);
            var x2 = this._pi('x2', P.x2[0], P.x2[1]);
            this._ppHit(P.x2[0], P.x2[1], x2._w + 8, x2._h + 8, 'claim2');
            this._ppTwinkle(P.x2[0] + x2._w * 0.4, P.x2[1] + x2._h * 0.3, 22, this._gEnd() + 0.3, 2.2);
            this._grpEnd();
        } else {
            this._grp((P.claim[0] + P.x2[0]) / 2, P.claim[1]);
            // giữa khoảng nâu trống dưới hàng thẻ: đáy thẻ thấp nhất .. mép trên viền khung (~11 đv trên tâm nút CLAIM) -
            // tâm nút CLAIM nằm trên viền (anh 02/11: "Come back tomorrow để cao lên vào khu nâu thừa bên trên")
            var f4 = cc.spriteFrameCache.getSpriteFrame('on_pi_d4'), f7 = cc.spriteFrameCache.getSpriteFrame('on_pi_d7');
            var cb = Math.min(P.d4[1] - (f4 ? f4.getOriginalSize().height / ON_PI_K : 130) / 2,
                              P.d7[1] - (f7 ? f7.getOriginalSize().height / ON_PI_K : 270) / 2);
            this._ppTxt('COME BACK TOMORROW', (P.claim[0] + P.x2[0]) / 2, (cb + P.claim[1] + 11) / 2, L.claim[2] * 0.75,
                        JP.ink, JP.out, 0.5, P.x2[0] - P.claim[0] + 200);
            this._grpEnd();
        }
    },

    /**
     * Nhận xong: vẽ lại ô hôm nay thành ĐÃ NHẬN, thả bầy xu bay lên từ đúng nút
     * vừa bấm, và TỰ ĐÓNG khi xu tới ví.
     *
     * Ba việc đó là một chuỗi chứ không phải ba tuỳ chọn. Bản trước nhận xong chỉ
     * đổi chữ nút thành "COME BACK TOMORROW" rồi đứng im, nên người chơi không
     * biết mình vừa được bao nhiêu (số trong ví bị chính popup che), cũng không
     * biết đã xong hay chưa — phải tự đi tìm nút X. Xu bay về ví trả lời cả hai
     * câu đó bằng hình, còn cú tự đóng thì dọn nốt việc cuối.
     *
     * Đóng ĐÚNG lúc xu hạ cánh (callback của _flyCoins) chứ không sau một khoảng
     * đếm bừa: sớm hơn thì bầy xu bay tới một cái ví chưa hiện ra, muộn hơn thì
     * con số đã nhảy xong sau tấm mờ và người chơi không thấy gì.
     */
    _payout: function (got, hit) {
        var self = this;
        this._claiming = true;
        this._rebuild();
        // ô vừa nhận (giờ đã có dấu tích) phồng một nhịp + chùm sao toé (05/11); cụm thứ day-1 = thẻ ngày đó
        var dg = this._grps[ONProfile.dailyStatus().day - 1];
        if (dg) {
            onFxBump(dg, 1, 1);
            onFxBurst(this._icons, dg.getPositionX(), dg.getPositionY(), 70 * this._s, 24 * this._s, 0, 0, 5);
        }
        var lobby = this.getParent();
        if (!lobby || !lobby._flyCoins) { this._finish(); return; }
        var fx = hit ? hit.x + hit.w / 2 : this._W / 2;
        var fy = hit ? hit.y + hit.h / 2 : this._H / 2;
        lobby._flyCoins(fx, fy, Math.min(10, 4 + Math.round(got / 40)), function () {
            if (!self._dead) self._finish();
        });
    },

    _onAct: function (act, hit) {
        var self = this;
        // Đang trả thưởng (xu còn bay, hoặc quảng cáo x2 còn chạy) thì nuốt mọi
        // cú chạm: bấm CLAIM lần hai lúc đó không cộng thêm đồng nào (dailyStatus
        // đã chốt) nhưng lại thả thêm một bầy xu và hẹn thêm một cú tự đóng.
        if (this._claiming) return;

        if (act === 'claim') {
            var got = ONProfile.claimDaily(false);
            if (got <= 0) { this._rebuild(); return; }
            OnetSoundEngine.playCoin();
            this._payout(got, hit);
            return;
        }
        if (act === 'claim2') {
            this._claiming = true;
            _onWatchAd(function (ok) {
                // Không xem được thì vẫn trả phần thưởng ĐƠN. Nuốt luôn lượt điểm
                // danh của hôm nay chỉ vì kho quảng cáo rỗng là lỗi của game đổ
                // lên đầu người chơi.
                //
                // GHI THƯỞNG TRƯỚC, VẼ SAU, và ghi cả khi popup đã chết: ghi
                // thưởng chỉ đụng localStorage nên luôn an toàn, còn vẽ thì đụng
                // DrawNode của một node có thể đã được giải phóng. Người chơi xem
                // hết quảng cáo rồi đóng popup vẫn phải được nhận coin — mất
                // thưởng vì mình đóng sớm là lỗi không ai hiểu nổi.
                var g = ONProfile.claimDaily(ok);
                if (self._dead) return;
                self._claiming = false;
                if (g <= 0) { self._rebuild(); return; }
                OnetSoundEngine.playCoin();
                self._payout(g, hit);
            });
        }
    }
});

/**
 * OnetTasks — ba nhiệm vụ ngày.
 *
 * Chỉ hiện và cho nhận. Tiến độ do màn chơi ghi qua ONProfile.missionProgress;
 * popup tuyệt đối không tự tính lại, nếu không sẽ có hai cách hiểu "xong".
 */
var OnetTasks = OnetPopup.extend({
    ctor: function (onClose) {
        this._super('DAILY TASKS', 519, 363, onClose);
        this._ppSetup('tasks');
        this._rebuild();
        return true;
    },

    /**
     * Demo A (anh 01/11): tấm lót + 3 hàng nằm sẵn trong khung của thế giới; mỗi hàng: huy hiệu theo loại nhiệm vụ,
     * tên + thanh tiến độ (số đếm trên thanh), xu thưởng + nút (GO cam = chưa xong, CLAIM xanh = xong chờ nhận, DONE =
     * đã nhận: nút xanh nhuộm tối). Xu + nút là MỘT mảnh (xu ngồi đè mép nút như demo).
     */
    _body: function () {
        var L = this._L, P = ON_POP_ART.items, JP = ON_SKIN_PAL.jungle, ink = ON_POP_INK, dim = onC(ON_POP_ART.dim);
        // hàng của mỗi huy hiệu trên tấm (đo lệch dọc so với hàng đó)
        var BR = { level: 0, stars: 1, fast: 2, pairs: 0, chain: 1, play: 2 };
        var B = ON_POP_ART.btn, FB = ON_POP_ART.fill, BW = ON_POP_ART.bar;
        var ms = ONProfile.missions();
        for (var i = 0; i < ms.length && i < L.rows.length; i++) {
            var m = ms[i], y = L.rows[i], done = (m.prog >= m.target);
            // mỗi hàng nhiệm vụ là một CỤM nảy lên lần lượt (05/11); thanh chạy từ 0, số đếm lên khi hàng vừa hiện
            this._grp(0, y);
            var bp = P['b_' + m.type];
            if (bp) {
                var bd = this._pi('b_' + m.type, bp[0], y + bp[1] - L.rows[BR[m.type]]);
                if (m.claimed) bd.setColor(dim);
            }

            // tên: hơi dài thì ép ngang (tới 0,85 - demo viết "EARN 4 STARS IN A LEVEL" một dòng), dài hẳn thì xuống
            // hai dòng như demo ("CLEAR A LEVEL WITH / 30 SEC LEFT"): dòng 1 lấy nhiều chữ nhất còn lọt, số không đứng
            // cuối dòng 1 (đi cùng chữ sau nó: "30 SEC")
            var maxW = L.nameR - L.name[0], s9 = this._s;
            var t1 = this._ppTxt(m.label, L.name[0], y + L.name[1], L.name[2], ink, null, 0);
            var w1 = t1.getContentSize().width, two = false;
            if (w1 > maxW * s9 && w1 <= maxW * s9 / 0.85) t1.setScaleX(maxW * s9 / w1);
            else if (w1 > maxW * s9) {
                t1.removeFromParent();
                var w = m.label.split(' '), j = w.length - 1, fz = Math.max(9, Math.round(L.name[2] / ON_CAP_K * s9));
                while (j > 1 && this._measure(w.slice(0, j).join(' '), fz) > maxW * s9) j--;
                if (j > 1 && /^[0-9]+$/.test(w[j - 1])) j--;
                this._ppTxt(w.slice(0, j).join(' '), L.name[0], y + L.name2[0], L.name[2], ink, null, 0, maxW);
                this._ppTxt(w.slice(j).join(' '), L.name[0], y + L.name2[1], L.name[2], ink, null, 0, maxW);
                two = true;
            }

            // thanh: rãnh (mảnh nguyên) + ruột xanh kéo Scale9 theo tiến độ (đầu tròn giữ nguyên), số đếm giữa thanh;
            // tên hai dòng thì thanh tụt xuống như demo
            var by = y + L.bar[two ? 1 : 0], bx = P.bar[0];
            this._pi('bar', bx, by);
            var f = Math.min(1, m.prog / m.target);
            if (f > 0) {
                var ff = cc.spriteFrameCache.getSpriteFrame('on_pi_fill');
                var rf = ff ? ff.getOriginalSize() : cc.size(40, 40), capF = Math.round(rf.height * 0.5);
                var inW = BW[0] - FB[0] - FB[1], fw = Math.max((2 * capF + 2) / ON_PI_K, inW * f);
                var fn = this._piNine('fill', bx - BW[0] / 2 + FB[0] + fw / 2, by + FB[2], fw, FB[3], [capF, Math.round(rf.height * 0.4)]);
                if (this._fresh) {
                    // ruột chạy từ mép trái tới tiến độ: neo mép trái (vẽ y hệt neo giữa khi đủ scale) rồi kéo scale ngang
                    var fp = fn.getPosition(), fsc = fn.getScaleX(), fcw = fn.getContentSize().width;
                    fn.setAnchorPoint(cc.p(0, 0.5));
                    fn.setPosition(fp.x - fcw * fsc / 2, fp.y);
                    fn.setScale(fsc * 0.04, fsc);
                    fn.runAction(cc.sequence(cc.delayTime(this._gEnd()), cc.scaleTo(0.45, fsc, fsc).easing(cc.easeOut(2))));
                }
            }
            var ct = this._ppTxt(m.prog + '/' + m.target, L.cnt[0], by + 0.5, L.cnt[1], [255, 255, 255], JP.out);
            if (this._fresh && m.prog > 0) onFxCount(ct, 0, m.prog, this._gEnd(), '', '/' + m.target, 0.45);

            // xu thưởng + nút (một mảnh, đặt theo hàng 1 / 2 của tấm)
            var ok = done && !m.claimed;
            var gy = y + (ok ? P.ok[1] - L.rows[1] : P.go[1] - L.rows[0]);
            var gb = this._pi(ok ? 'ok' : (m.claimed ? 'dn' : 'go'), ok ? P.ok[0] : P.go[0], gy);
            var rw = ONProfile.missionReward(m.type);
            var rt = this._ppTxt('' + rw, L.rew[0], y + L.rew[1], L.rew[2], ink, null, 0);
            if (this._fresh && rw > 0) onFxCount(rt, 0, rw, this._gEnd() + 0.05, '', '', 0.4);
            var ny = y + B[1] - L.rows[0];
            if (ok) {
                this._ppHit(B[0], ny, B[2] + 8, B[3] + 8, 'claim:' + i);
                // nhiệm vụ xong chờ nhận: nút CLAIM "thở" + lấp lánh (nút chính của popup)
                onFxBreathe(gb, this._gEnd() + 0.1);
                this._ppTwinkle(B[0] + B[2] * 0.42, ny + B[3] * 0.35, 20, this._gEnd() + 0.3, 2.0);
            }
            else if (!done) this._ppHit(B[0], ny, B[2] + 8, B[3] + 8, 'go');
        }
        this._grpEnd();
    },

    _onAct: function (act, hit) {
        // GO: chưa xong -> về sảnh chơi tiếp (nút PLAY ngay dưới popup)
        if (act === 'go') { this._finish(); return; }
        if (act.indexOf('claim:') === 0) {
            var ci = parseInt(act.slice(6), 10);
            var got = ONProfile.claimMission(ci);
            if (got > 0) {
                OnetSoundEngine.playCoin();
                // Xu bay từ ĐÚNG nút CLAIM vừa bấm về ví ở góc, y như điểm danh —
                // hai chỗ phát thưởng ở sảnh phải cùng một ngôn ngữ hình ảnh, nếu
                // không thì cái nào có hiệu ứng sẽ được đọc là "thưởng xịn hơn".
                //
                // KHÁC điểm danh một chỗ: popup này KHÔNG tự đóng. Có ba nhiệm vụ
                // trong danh sách, đóng sau mỗi lần nhận là bắt người chơi mở lại
                // đúng cái popup đó thêm hai lần nữa.
                var lobby = this.getParent();
                if (lobby && lobby._flyCoins) {
                    var fx = hit ? hit.x + hit.w / 2 : this._W / 2;
                    var fy = hit ? hit.y + hit.h / 2 : this._H / 2;
                    lobby._flyCoins(fx, fy, Math.min(8, 3 + Math.round(got / 40)));
                }
            }
            this._rebuild();
            // hàng vừa nhận phồng một nhịp (05/11)
            if (got > 0 && this._grps[ci]) onFxBump(this._grps[ci], 1, 1);
        }
    }
});

/**
 * OnetShop — mua sẵn lượt trợ giúp bằng coin.
 *
 * Giá lấy thẳng từ ON_BOOSTERS (lý giải giá nằm ở OnetDefs.js). Popup này KHÔNG
 * được có bảng giá riêng: hai bảng giá lệch nhau là kiểu lỗi người chơi phát
 * hiện trước mình.
 */
var OnetShop = OnetPopup.extend({
    ctor: function (onClose) {
        this._super('SHOP', 612, 360, onClose);
        this._ppSetup('shop');
        this._rebuild();
        return true;
    },

    /**
     * Demo 3 (anh 01/11): ba thẻ đứng (icon to, tên, "OWNED n", nút giá) = ba mảnh demo, thứ tự ON_BOOSTERS (gợi ý,
     * xáo, +30s). KHÔNG hiện ví trong popup (anh: "ko cần hiển thị tiền như hiện tại") - ví ở góc sảnh, mua xong số ở
     * đó bò xuống (_onAct). Thiếu tiền thì nút giá nhuộm tối nhưng vẫn BẤM ĐƯỢC (kêu deny): khoá hẳn là bấm không phản
     * hồi, tưởng máy đơ.
     */
    _body: function () {
        var L = this._L, P = ON_POP_ART.items, JP = ON_SKIN_PAL.jungle;
        var coins = ONProfile.coins();
        for (var i = 0; i < ON_BOOSTERS.length && i < 3; i++) {
            var b = ON_BOOSTERS[i], c = P['s' + (i + 1)], pb = P['sb' + (i + 1)], x = c[0], y = c[1];
            // mỗi thẻ (thẻ + nút giá + chữ) là một CỤM nảy lên lần lượt (05/11)
            this._grp(x, y);
            var card = this._pi('s' + (i + 1), x, y);
            if (coins < b.cost) this._pi('sb' + (i + 1), pb[0], pb[1]).setColor(cc.color(150, 150, 150));
            var bw = cc.spriteFrameCache.getSpriteFrame('on_pi_sb' + (i + 1));
            var br = bw ? bw.getOriginalSize() : cc.size(150, 60);
            this._ppHit(pb[0], pb[1], br.width / ON_PI_K + 8, br.height / ON_PI_K + 8, 'buy:' + b.id);
            this._ppTxt('OWNED ' + ONProfile.propCount(b.id), x + L.own[0], y + L.own[1], L.own[2], ON_POP_INK, null, 0.5,
                        card._w - 40);
            this._ppTxt('' + b.cost, x + L.price[0], y + L.price[1], L.price[2], [255, 255, 255], ON_POP_BTN_OUT.g);
            // icon vật phẩm lấp lánh lệch pha (nửa trên thẻ)
            this._ppTwinkle(x + card._w * 0.22, y + card._h * 0.3, 20, this._gEnd() + 0.2 + i * 0.6, 2.4 + i * 0.3);
        }
        this._grpEnd();
    },

    /** Mua: trừ xu, vẽ lại thẻ (OWNED), và cho số ở ví góc sảnh BÒ xuống ngay (anh 01/11: "Shop khi mua ko thấy tiền ở
     *  lobby thay đổi" - trước đây ví chỉ cập nhật khi đóng popup). */
    _onAct: function (act) {
        if (act.indexOf('buy:') === 0) {
            var id = act.slice(4), bi = -1, ok = ONProfile.buyProp(id);
            for (var i = 0; i < ON_BOOSTERS.length; i++) if (ON_BOOSTERS[i].id === id) bi = i;
            if (ok) {
                var lobby = this.getParent();
                if (lobby && lobby._rollCoinTo) lobby._rollCoinTo(ONProfile.coins());
                else OnetSoundEngine.playCoin();
            } else OnetSoundEngine.playDeny();
            this._rebuild();
            // mua được: thẻ phồng + chùm sao toé ở icon; thiếu xu: thẻ lắc ngang (05/11)
            var g = this._grps[bi];
            if (g) {
                if (ok) {
                    onFxBump(g, 1, 1);
                    onFxBurst(this._icons, g.getPositionX(), g.getPositionY() + 40 * this._s, 60 * this._s, 22 * this._s, 0, 0, 5);
                } else onFxShake(g, 6 * this._s);
            }
        }
    }
});

/**
 * Bảng CHEAT (chỉ gói test, onCheatOn) — anh 01/11 "thêm nút cheat tiền và mở all level": cộng / trừ xu ngay vào ví
 * (không âm), mở hết ON_LEVEL_COUNT màn cho cả bốn độ khó. Đóng thì sảnh dựng lại (ví, số màn, khoá PLAY).
 */
var OnetCheat = OnetPopup.extend({
    ctor: function (onClose) {
        this._super('CHEAT', 480, 300, onClose);
        this._rebuild();
        return true;
    },

    _body: function () {
        var x = this._px, y = this._py, w = this._pw, h = this._ph, pal = onPal();
        // cụm (05/11): dòng ví, từng nút, nút mở màn - nảy lên lần lượt như popup khác
        this._grpXY(x + w / 2, y + h - 70);
        this._icon('pp_coin', x + w / 2 - 34, y + h - 70, 28);
        this._label('' + ONProfile.coins(), x + w / 2 - 14, y + h - 70, 24, onC(pal.title), 0);
        var bw = 120, bh = 46, gap = 14, G = ON_CHEAT_COINS, i;
        var x0 = x + w / 2 - (2 * bw + gap) / 2;
        for (i = 0; i < G.length; i++) {
            var bx = x0 + (i % 2) * (bw + gap), by = y + h - 140 - Math.floor(i / 2) * (bh + 12);
            this._grpXY(bx + bw / 2, by + bh / 2);
            this._btn(bx, by, bw, bh, 'c:' + G[i], G[i] > 0 ? 'g' : 'o');
            this._label((G[i] > 0 ? '+' : '') + G[i], bx + bw / 2, by + bh / 2 + 1, 22, cc.color(255, 255, 255));
        }
        var uw = 2 * bw + gap, ux = x0, uy = y + 30;
        this._grpXY(ux + uw / 2, uy + bh / 2);
        this._btn(ux, uy, uw, bh, 'unlock', 'b');
        this._label('UNLOCK ALL ' + ON_LEVEL_COUNT + ' LEVELS', ux + uw / 2, uy + bh / 2 + 1, 20, cc.color(255, 255, 255));
        this._grpEnd();
    },

    _onAct: function (act) {
        if (act.indexOf('c:') === 0) {
            ONProfile.setCoins(ONProfile.coins() + parseInt(act.slice(2), 10));
            OnetSoundEngine.playCoin();
            this._rebuild();
        } else if (act === 'unlock') {
            ONProfile.unlockAll();
            OnetSoundEngine.playCoin();
            this._rebuild();
        }
    }
});
