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
        // Xem chú thích _dead ở OnetPopup. Sảnh cần cờ này vì lý do RIÊNG: nó vẽ
        // sau một lần preload ảnh bất đồng bộ, mà preload 72 ảnh trên máy yếu mất
        // vài giây — thừa thời gian để người chơi bấm BACK về danh sách game.
        this._dead = false;
        // Popup thẻ đang mở (DAILY/TASKS/SHOP/ICONS), để phím back cứng biết phải
        // đóng nó thay vì hỏi thoát game. Xem _initKeyBack.
        this._pop = null;

        // ═══ NỀN SẢNH: TRẮNG, ĐÚNG BẢN GỐC ═══
        //
        // layout/start_view.xml, thẻ RelativeLayout gốc:
        //     android:background="@color/white"
        //
        // Ngược hẳn màn chơi (@color/black) — đó là ý đồ của bản gốc chứ không
        // phải nhầm lẫn, và giờ clone làm theo cả hai. Xem chú thích bảng màu
        // trong OnetDefs.js.
        //
        // Vẫn đi qua LayerGradient dù hai đầu chỉ chênh 3 bậc: một mảng trắng
        // tuyệt đối trên màn 500 đơn vị nhìn ra "chưa vẽ xong", còn 3 bậc thì đủ
        // để có chiều sâu mà chưa đủ để mắt đọc ra đường cắt (lỗi #256 cũ).
        //
        // BẪY JSB: đổi màu dải này về sau phải qua setStartColor/setEndColor.
        // setColor trên cc.LayerGradient là phép NHÂN, ra màu sai.
        var base = new cc.LayerGradient(
            cc.color(ON_C_BG_TOP[0], ON_C_BG_TOP[1], ON_C_BG_TOP[2]),
            cc.color(ON_C_BG_BOT[0], ON_C_BG_BOT[1], ON_C_BG_BOT[2]),
            cc.p(0, -1));
        base.setContentSize(cc.size(this._W, this._H));
        this.addChild(base, -10);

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
        ONAssets.preload(function () {
            // Rời sảnh trong lúc còn đang nạp ảnh: bỏ hết, đừng dựng giao diện lên
            // một layer đã bị gỡ (xem chú thích _dead). addChild vào node chết
            // cũng sập y như vẽ vào DrawNode chết.
            if (self._dead) return;
            ONProfile.applyIconSet();
            self._ready = true;
            self._buildUI();
            if (ONProfile.dailyStatus().canClaim) {
                self._pop = new OnetDaily(function () {
                    self._pop = null; self._buildUI();
                });
                self.addChild(self._pop, 200);
            }
        });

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
     * DAILY / TASKS / SHOP / ICONS của sảnh.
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

    _buildUI: function () {
        // Cùng lý do với OnetPopup._rebuild: hàm này là đích của hai callback bất
        // đồng bộ (preload ảnh, onClose của popup) và nó mở đầu bằng _dn.clear().
        if (this._dead) return;

        var W = this._W, H = this._H, i;
        this._dn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];

        var mode = ONProfile.mode();
        var unlocked = ONProfile.level(mode);
        if (unlocked > ON_LEVEL_COUNT) unlocked = ON_LEVEL_COUNT;
        // Màn đang chọn. MẶC ĐỊNH là màn mới mở nhất (chỗ người chơi đang đứng),
        // nhưng bộ đếm được phép đi tiếp vào vùng CHƯA MỞ để xem trước — nên trần
        // ở đây là ON_LEVEL_COUNT chứ không phải unlocked nữa.
        //
        // this._pick = 0 là quy ước "chưa chọn gì / vừa đổi độ khó" -> nhảy về
        // màn mới mở nhất của độ khó vừa chọn.
        if (!this._pick) this._pick = unlocked;
        if (this._pick > ON_LEVEL_COUNT) this._pick = ON_LEVEL_COUNT;
        if (this._pick < 1) this._pick = 1;

        var txt  = cc.color(ON_C_TEXT[0], ON_C_TEXT[1], ON_C_TEXT[2]);
        var dim  = cc.color(ON_C_TEXT_DIM[0], ON_C_TEXT_DIM[1], ON_C_TEXT_DIM[2]);
        var main = cc.color(ON_C_MAIN[0], ON_C_MAIN[1], ON_C_MAIN[2]);
        var coinC = cc.color(ON_C_COIN[0], ON_C_COIN[1], ON_C_COIN[2]);
        var white = cc.color(255, 255, 255);

        // ═══ BỐ CỤC LẤY THẲNG TỪ layout/start_view.xml ═══
        //
        // Bản gốc, đọc từ file:
        //   - nền trắng;
        //   - GIỮA MÀN là một cặp NẰM NGANG: bên trái một CỘT DỌC ba FButton
        //     (PLAY NOW / CONTINUE / SETTINGS), bên phải là @drawable/img_start
        //     — con linh vật, bọc trong ShimmerFrameLayout cho nó lấp lánh;
        //   - trên cùng giữa: một dòng chữ màu @color/main;
        //   - dưới cùng giữa: một HÀNG BỐN CHỮ LIÊN KẾT màu @color/main
        //     (rank / rate / share / feedback), không khung nút.
        //
        // Bản trước ở đây xếp mọi thứ thành một cột dọc căn giữa màn, nên chiều
        // cao 500 chật cứng còn hai bên trống hoác, và bỏ hẳn linh vật.
        //
        // Bố cục mới bám đúng khung xương đó, chỉ thay nội dung ba nút vì clone
        // có nhiều lựa chọn hơn (độ khó, chọn màn):
        //   trái  = cột điều khiển  (độ khó 2x2, chọn màn, PLAY)
        //   phải  = linh vật on_hero.png + dải con vật của bộ đang chọn
        //   đáy   = bốn chữ liên kết DAILY / TASKS / SHOP / ICONS
        //
        // Hai tâm cột theo TỈ LỆ bề ngang chứ không phải số cứng: W chạy từ 667
        // tới 1111, đóng cứng là ở máy 4:3 hai cột chồng lên nhau.
        var colCX  = Math.round(W * 0.30);
        var heroCX = Math.round(W * 0.73);

        // ── dải trên: BACK | tên game | ví ──────────────────────────
        //
        // Ba khối trên một hàng, và đây chính là hàng từng đè nhau. Cách chữa:
        // hai khối hai bên có bề rộng ĐO ĐƯỢC, tên game lấy phần giữa còn lại
        // rồi tự co cỡ chữ cho vừa. Ở mọi tỉ lệ máy, ba khối không thể chạm.
        // ═══ CỠ CHỮ VÀ CỠ NÚT: ĐÃ PHÓNG TO HAI ĐỢT, ĐỪNG HẠ LẠI ═══
        //
        // Đợt 1 — "lobby: các button to ra, text to ra, hiện đang nhỏ quá".
        // Đợt 2 — "lobby để các button và text to hơn, các nút bên trái căn vuông
        //          vức hơn (4 button mode đang hơi bé), bỏ text 4 pairs 3 kinds,
        //          4 btn tab bên dưới cũng cho to hơn".
        //
        // Đợt 2 làm hai việc, và việc thứ hai mới là việc chính:
        //
        //  1. Mọi cỡ chữ/nút lên thêm một bậc nữa.
        //  2. BA KHỐI CỦA CỘT TRÁI (lưới độ khó 2x2, hàng chọn màn, nút PLAY) từ
        //     nay DÙNG CHUNG MỘT BỀ RỘNG colW. Trước đó mỗi khối tự tính bề rộng
        //     theo chữ bên trong nó nên ba khối lệch mép trái phải nhau vài chục
        //     đơn vị — đó chính là cái "chưa vuông vức" mà chủ dự án nhìn ra.
        //     colW lấy bề rộng LỚN NHẤT trong ba nhu cầu rồi ép ngược lại cho cả
        //     ba, nên không khối nào bị chữ tràn.
        //
        // Bỏ luôn dòng "N PAIRS  M KINDS  m:ss" dưới hàng chọn màn (chủ dự án bảo
        // bỏ) — chỗ trống đó chia cho ba khối cao lên.
        //
        // Mốc dọc mới của cột trái (H = 500 cố định ở khung ngang):
        //     dải trên      442..490    (cao 48)
        //     chip độ khó   356 / 284   (cao 60, khe 12)
        //     chọn màn      208..260    (cao 52)
        //     PLAY          106..186    (cao 80)
        //     dòng dưới nút 82
        //     hàng liên kết 14..70      (cao 56)
        // Khe hẹp nhất còn 12 đơn vị (dòng dưới nút -> hàng liên kết). Nâng cỡ
        // nào lên nữa là phải tính lại cả cột chứ không chỉ đổi một số.
        var barY = H - 58, barH = 48;

        // Nút BACK mang ảnh gốc on_btn_exit.png LẬT NGANG: ảnh vẽ mũi tên chạy ra
        // khỏi khung (hướng phải), lật lại thành chạy vào (hướng trái) — đúng
        // nghĩa "quay lại" mà không phải xin thêm file ảnh.
        var backW = this._measure('BACK', 20) + 58;
        this._btn(12, barY, backW, barH, 'back');
        this._icon('btn_exit', 12 + 26, barY + barH / 2, 23, true);
        this._label('BACK', 12 + 45, barY + barH / 2, 20, main, 0);

        // ═══ VÍ ĐỢI XU HẠ CÁNH MỚI NHẢY SỐ ═══
        //
        // Trước đây chỗ này đọc thẳng ONProfile.coins(), nên khi nhận thưởng ở
        // popup điểm danh thì con số đã cộng xong NGAY lúc bấm CLAIM: bầy xu bay
        // về một ô đã hiện sẵn số mới, mắt không nối được hai việc với nhau và cả
        // hiệu ứng thành ra vô nghĩa. Trong lúc _coinPending còn dựng, ví giữ
        // nguyên số cũ; _coinLand() mới hạ cờ và cho số bò lên.
        //
        // Bề rộng ô thì tính theo số ĐÍCH (số thật), không theo số đang hiện: nếu
        // không thì ô phình ra đúng lúc số đang chạy và cả dải trên giật một cái.
        if (!this._coinPending) this._coinShown = ONProfile.coins();
        var coinStr = '' + this._coinShown;
        var coinW = this._measure('' + ONProfile.coins(), 23) + 56;
        var coinX = W - 12 - coinW;
        this._panel(coinX, barY, coinW, barH);
        this._dn.drawDot(cc.p(coinX + 24, barY + barH / 2), 12, coinC);
        this._coinLbl = this._label(coinStr, coinX + 41, barY + barH / 2, 23, txt, 0);
        // Đích của bầy xu: đúng cái chấm vàng trong ví.
        this._coinSlot = cc.p(coinX + 24, barY + barH / 2);

        // Tên game màu @color/main, đúng textViewMessage của start_view.xml.
        var midX = 12 + backW, midW = coinX - midX;
        var titleSize = this._fit('ANIMAL CONNECT', midW - 24, 40, 20);
        this._label('ANIMAL CONNECT', midX + midW / 2, barY + barH / 2, titleSize, main);

        // ── CỘT PHẢI: LINH VẬT ──────────────────────────────────────
        //
        // ═══ img_start.png QUAY LẠI SẢNH ═══
        // Bản trước CỐ Ý bỏ ảnh này, và chú thích trong OnetAssets.js còn ghi lý
        // do "sảnh mới không có chỗ cho một linh vật to". Quyết định đó bị đảo
        // ngược theo yêu cầu mới ("lấy resource từ bản gốc... tận dụng hết những
        // gì resource gốc có"), và chỗ thì có sẵn: nửa phải của màn ngang vốn
        // đang bỏ trống, đúng chỗ bản gốc đặt nó.
        //
        // Ảnh nằm ở res/Onet/on_hero.png (chép từ drawable/img_start.png).
        //
        // Bản gốc bọc nó trong ShimmerFrameLayout (quét một vệt sáng qua ảnh mỗi
        // 1500 ms). JSB không có shimmer, mà tự dựng thì phải cắt mặt nạ theo
        // từng khung — quá đắt cho một sảnh. Thay bằng nhịp THỞ: phóng to thu nhỏ
        // 4% trong 1,5 giây, ĐÚNG chu kỳ shimmer_duration của bản gốc. Cùng mục
        // đích (ảnh không đứng chết), cùng nhịp, rẻ hơn nhiều bậc.
        //
        // ═══ LINH VẬT GIỜ LÀ MỘT CON TRONG BỘ ĐANG CHỌN, BỐC NGẪU NHIÊN ═══
        //
        // img_start.png là một con vật CỐ ĐỊNH, và nó không thuộc bộ nào cả: người
        // chơi chọn bộ POKEMON xong nhìn lên vẫn thấy đúng con của bản gốc đứng
        // đó. Chủ dự án chốt: con to bên cạnh cột nút phải bốc ngẫu nhiên TRONG BỘ
        // ĐANG DÙNG, đổi bộ là đổi theo.
        //
        // Bốc ở _pickHero() (một lần mỗi lượt vào sảnh, và thêm một lần nữa mỗi
        // khi bộ đổi) chứ KHÔNG bốc ngay tại đây: _buildUI chạy lại sau mỗi cú
        // bấm +/- chọn màn, bốc trong này là con vật nhấp nháy đổi liên tục dưới
        // ngón tay.
        //
        // Ảnh gốc 128 px kéo lên 190 thì mềm nét, nên chỉ lấy 168 — ở cỡ đó nó
        // vẫn là khối lớn nhất nửa phải màn hình mà chưa lộ răng cưa.
        //
        // on_hero.png KHÔNG xoá khỏi res/Onet và vẫn nằm trong ONAssets.UI: nó là
        // ảnh gốc, còn được nạp trước cùng lượt, và chỗ nào cần một hình "của
        // game" chứ không phải "của bộ icon" thì lấy lại được ngay. Xoá đi là mọi
        // bản clone đang chạy phải tải lại blob chỉ để bớt 36 KB.
        var heroCY = Math.round(H * 0.50);
        this._pickHero();
        try {
            var hero = ONAssets.makeTileAt(this._heroType, 168);
            var hs = hero.getScale();
            hero.setPosition(heroCX, heroCY + 26);
            hero.stopAllActions();
            hero.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(0.75, hs * 1.04),
                cc.scaleTo(0.75, hs)
            )));
            this._icons.addChild(hero);
        } catch (exh) {}

        // Dải con vật dưới linh vật: đây là chỗ DUY NHẤT ở sảnh cho thấy bộ ảnh
        // đang chọn trông ra sao. Đổi bộ ở popup xong quay ra là thấy đổi ngay.
        var heroes = ONAssets.heroIcons(5, this._pick);
        for (i = 0; i < heroes.length; i++) {
            try {
                var sp = ONAssets.makeTileAt(heroes[i], 38);
                sp.setPosition(heroCX + (i - 2) * 46, heroCY - 108);
                sp.stopAllActions();
                this._icons.addChild(sp);
            } catch (ex) {}
        }

        // ── CỘT TRÁI: điều khiển ────────────────────────────────────
        //
        // Chọn độ khó xếp LƯỚI 2x2 chứ không một hàng bốn chip như bản trước.
        // Một hàng bốn chip rộng ~376 đơn vị, mà cột trái ở máy 4:3 chỉ có ~300 —
        // nó tràn sang cả linh vật. 2x2 rộng bằng nửa và cao thêm 40, mà chiều
        // cao thì cột này đang thừa.
        // ═══ BA KHỐI DÙNG CHUNG MỘT BỀ RỘNG colW ═══
        // Lưới độ khó, hàng chọn màn và nút PLAY phải TRÙNG mép trái/phải. Trước
        // đây mỗi khối tự tính bề rộng theo chữ bên trong nên ba mép lệch nhau —
        // đúng cái "chưa vuông vức" chủ dự án nhìn ra. Nên đo cả ba nhu cầu ở đây,
        // lấy cái lớn nhất, rồi ép ngược lại cho cả ba.
        var chipH = 60, chipGap = 12, nameW = 0;
        for (i = 0; i < ON_MODES.length; i++) {
            var w = this._measure(ON_MODES[i].name, 20);
            if (w > nameW) nameW = w;
        }
        var stepH = 52;
        var locked = (this._pick > unlocked);
        var lvStr = 'LEVEL ' + this._pick + ' / ' + ON_LEVEL_COUNT;
        var lvTxtW = Math.ceil(this._measure(lvStr, 24));
        // +36 đệm hai bên chữ; +30 là chỗ CHỪA SẴN cho ổ khoá, chừa cả khi màn
        // đang mở: thiếu nó thì hàng phình ra rồi co lại mỗi lần bấm +/- qua ranh
        // giới đã-mở/chưa-mở, và chữ nhảy chỗ theo.
        var lvW = lvTxtW + 36 + 30;

        var colW = Math.max(
            2 * (Math.ceil(nameW) + 34) + chipGap,   // lưới độ khó 2x2
            lvW + 2 * (stepH + 6),                   // hàng  -  LEVEL n / 60  +
            320                                      // sàn thị giác của nút PLAY
        );
        // Trần an toàn: ở máy 4:3 (W = 667) cột trái không được lấn sang linh vật
        // ở heroCX = 0,73W. Với ba nhu cầu hiện tại colW ra ~342 nên trần này
        // không bao giờ chạm — nó chỉ đứng đó phòng khi đổi chữ dài hơn.
        colW = Math.min(colW, Math.round(W * 0.56));
        var colX = colCX - Math.floor(colW / 2);

        var chipW = Math.floor((colW - chipGap) / 2);
        var chipY0 = H - 144;
        for (i = 0; i < ON_MODES.length; i++) {
            var md = ON_MODES[i];
            var on = (md.id === mode);
            var cx = colX + (i % 2) * (chipW + chipGap);
            var cy = chipY0 - Math.floor(i / 2) * (chipH + chipGap);
            // Chữ căn giữa MẶT nút, không phải giữa cả khối: mặt bị gờ đẩy lên
            // lipH nên tâm mặt cao hơn tâm khối đúng lipH/2. Bỏ qua thì chữ
            // trên chip đang chọn tụt thấp hơn chữ trên chip không chọn.
            //
            // ═══ MỖI CHIP MỘT MÀU THEO ĐỘ KHÓ ═══
            // Trước đây bốn chip cùng một màu xanh #3eadeb, chỉ khác nhau ở chỗ
            // cái nào đang được chọn — tức màu không nói gì về việc HARD khó hơn
            // EASY. Giờ bốn chip lấy bốn màu FButton của chính bản gốc theo thang
            // xanh lá -> vàng -> cam -> đỏ (xem ON_TIER_COLORS trong OnetDefs.js).
            // Chip ĐANG CHỌN tô đặc màu đó; ba chip kia vẫn là tấm trắng nhẹ,
            // nhưng CHỮ mang màu của mình nên thang màu đọc được cả khi không
            // chọn — không thì mỗi lúc chỉ nhìn thấy một mắt xích của thang.
            var mc = onModeColor(md.id);
            var mcol = cc.color(mc[0], mc[1], mc[2]);
            var lip = 0;
            if (on) {
                var sh = onShade(mc);
                lip = this._btnF(cx, cy, chipW, chipH, 'mode:' + md.id,
                                 mcol, cc.color(sh[0], sh[1], sh[2]));
            } else {
                this._btn(cx, cy, chipW, chipH, 'mode:' + md.id);
            }
            // Chữ trên nền vàng #f1c40f mà để trắng thì gần như tàng hình — hỏi
            // onInkOn() thay vì đóng cứng màu trắng.
            var ink = onInkOn(mc);
            var cmid = cy + chipH / 2 + lip / 2;
            this._label(md.name, cx + chipW / 2, cmid + 10, 20,
                        on ? cc.color(ink[0], ink[1], ink[2]) : mcol);
            // Dòng nhỏ dưới tên: BAO NHIÊU Ô ở màn đang chọn nếu bấm chế độ này.
            // Chip cao 60 nên có chỗ cho nó, và đây là chỗ DUY NHẤT ở sảnh nói
            // cho người chơi biết bốn nút này khác nhau cái gì — trước đó bốn chip
            // chỉ khác nhau ở đồng hồ, mà đồng hồ thì không nhìn thấy từ sảnh.
            this._label(onLevelDef(this._pick, md.id).cells + ' TILES',
                        cx + chipW / 2, cmid - 13, 14,
                        on ? cc.color(ink[0], ink[1], ink[2], 215) : dim);
        }

        // ── chọn màn ────────────────────────────────────────────────
        //
        // Bản gốc KHÔNG cho chọn màn (GameActivity.java:985 chỉ có K++). Ở đây
        // cho, vì clone này mỗi màn một hình dáng: chơi lại đúng cái hình mình
        // thích là lý do chính để quay lại game, mà ép tuyến tính thì hình ở màn
        // 12 người chơi chỉ gặp đúng một lần trong đời.
        //
        // ═══ MẪU SỐ LÀ 60, KHÔNG PHẢI SỐ MÀN ĐÃ MỞ ═══
        // Bản trước ghi 'LEVEL 1 / ' + unlocked, tức người chơi mới vào đọc được
        // đúng dòng "LEVEL 1 / 1" và hiểu thành "game này có một màn". Chủ dự án
        // đã hỏi thẳng "có bao nhiêu level?" — chính là triệu chứng của lỗi này.
        // Chữ luôn nằm giữa colCX, ổ khoá lấn vào phần chừa 30 đơn vị nói trên.
        // Hàng này rộng ĐÚNG colW nên hai nút -/+ thẳng mép với lưới chip trên và
        // nút PLAY dưới.
        var stepY = chipY0 - (chipH + chipGap) - 24 - stepH;
        var stepX = colX, stepW = colW;
        this._btn(stepX, stepY, stepH, stepH, 'lv:-1');
        this._label('-', stepX + stepH / 2, stepY + stepH / 2, 32, main);

        // ═══ Ô "LEVEL n / 60" MANG ĐÚNG MÀU ĐỘ KHÓ Ở TRÊN ═══
        //
        // Bản trước nhuộm ô này theo NẤC MẶT NẠ của chính màn (onLevelTier), tức
        // một thang màu THỨ HAI: chip HARD đỏ mà ô ngay dưới nó ra vàng, vì màn 1
        // của HARD chỉ 20 ô. Lý lẽ "ô này nói độ khó THẬT của màn" thì đúng trên
        // giấy, nhưng trên máy hai khối màu dán sát nhau lệch màu chỉ đọc được
        // thành lỗi — chủ dự án nhìn vào là báo ngay.
        //
        // Nên bỏ thang thứ hai: ô này gọi đúng onModeColor(mode), CÙNG hàm mà
        // chip độ khó ở trên dùng (OnetDefs.js), nên bấm sang độ khó khác là cả
        // cụm đổi màu theo một nhịp. Độ khó riêng của từng màn không mất thông
        // tin: số ô vẫn nằm ở dòng "N TILES" trên từng chip.
        //
        // Màn CHƯA MỞ thì xám hết, kể cả khi độ khó của nó là đỏ: lúc đó thứ
        // người chơi cần đọc là "chưa vào được", không phải "khó cỡ nào".
        var lvC = onModeColor(mode);
        var lvBoxW = lvW, lvBoxX = colCX - Math.floor(lvBoxW / 2);
        var lvInk;
        if (locked) {
            // Vẽ thẳng bằng _dn chứ không qua _btnFilled: ô này KHÔNG phải nút,
            // nó chỉ là cái nhãn có nền. Đăng ký vùng chạm cho nó là nuốt mất cú
            // chạm rơi vào khoảng giữa hai nút -/+ mà chẳng làm gì.
            var lvGrey = cc.color(206, 213, 224);
            this._dn.drawPoly(onRoundRect(lvBoxX, stepY, lvBoxW, stepH,
                                          this._radius(lvBoxW, stepH)),
                              lvGrey, 1, lvGrey);
            lvInk = cc.color(255, 255, 255, 235);
        } else {
            var tsh = onShade(lvC);
            this._btnF(lvBoxX, stepY, lvBoxW, stepH, null,
                       cc.color(lvC[0], lvC[1], lvC[2]), cc.color(tsh[0], tsh[1], tsh[2]));
            var ti = onInkOn(lvC);
            lvInk = cc.color(ti[0], ti[1], ti[2]);
        }
        // Chữ căn giữa MẶT nút chứ không giữa cả khối — mặt bị gờ đẩy lên, cùng
        // lý do đã ghi ở chip độ khó.
        var lvMidY = stepY + stepH / 2 + (locked ? 0 : Math.max(3, Math.round(stepH * 0.09)) / 2);
        this._label(lvStr, colCX, lvMidY, 24, lvInk);
        if (locked) {
            this._icon('ic_lock', colCX - lvTxtW / 2 - 22, lvMidY, 26);
        }
        this._btn(stepX + stepW - stepH, stepY, stepH, stepH, 'lv:1');
        this._label('+', stepX + stepW - stepH / 2, stepY + stepH / 2, 32, main);

        // ═══ ĐÃ BỎ DÒNG "N PAIRS  M KINDS  m:ss" ═══
        // Chủ dự án bảo bỏ. Nó nằm ngay dưới hàng chọn màn, và ba con số nhồi vào
        // một dòng cỡ 15 thì không ai đọc — riêng số ô thì giờ đã có trên từng
        // chip độ khó (dòng "N TILES"), tức thông tin không mất, chỉ chuyển sang
        // chỗ nó có ích: ngay trên cái nút quyết định con số đó.
        // Chỗ trống thu được chia cho ba khối cột trái cao lên.

        // ── PLAY ────────────────────────────────────────────────────
        //
        // Nút chính, kiểu FButton của bản gốc (mặt #3eadeb + gờ dưới #3493c8).
        //
        // Mang ảnh gốc on_btn_play.png. Ảnh là vòng tròn XANH LÁ với tam giác
        // rỗng ở giữa, mà nút thì nền xanh dương -> đặt thẳng lên là hai màu
        // đánh nhau và cái tam giác rỗng biến mất vào nền. Nên có một ĐĨA TRẮNG
        // vẽ dưới ảnh: vòng xanh lá nổi trên đĩa trắng, tam giác rỗng lại đọc
        // được. Không tô lại màu ảnh được — setColor trên sprite là phép NHÂN,
        // chỉ làm tối đi chứ không đổi xanh lá thành trắng.
        var playW = colW, playH = 80;
        var playY = stepY - 22 - playH;
        var playX = colX;
        // Màn chưa mở thì nút xám và bấm vào chỉ kêu "deny" — vẫn ĐĂNG KÝ vùng
        // chạm chứ không bỏ hẳn: nút chết im là người chơi tưởng máy đơ.
        var playLip = 0;
        if (locked) {
            this._btnFilled(playX, playY, playW, playH, 'play', cc.color(176, 186, 200));
        } else {
            playLip = this._btnF(playX, playY, playW, playH, 'play');
        }
        var playMidY = playY + playH / 2 + playLip / 2;
        this._dn.drawDot(cc.p(playX + 60, playMidY), 23, cc.color(255, 255, 255, 235));
        this._icon('btn_play', playX + 60, playMidY, 38);
        this._label('PLAY', playX + 60 + (playW - 60) / 2, playMidY, 38, white);

        // Dòng dưới nút: khoá thì nói RÕ phải làm gì để mở, không thì khoe sao.
        if (locked) {
            this._label('LOCKED  -  CLEAR LEVEL ' + unlocked + ' FIRST',
                        colCX, playY - 24, 17, dim);
        } else {
            var stars = ONProfile.stars();
            if (stars > 0) {
                this._label(stars + ' STARS COLLECTED', colCX, playY - 24, 17, dim);
            }
        }

        // ── hàng chữ liên kết ở đáy ─────────────────────────────────
        //
        // Bản gốc: một LinearLayout ngang bốn TextView màu @color/main, KHÔNG có
        // khung nút nào (style start_textViewFunction chỉ đặt màu + hiệu ứng nhấn
        // của hệ thống). Bản trước ở đây vẽ bốn cái hộp viền có icon — đó là bốn
        // khối nặng ở đáy, cạnh tranh thẳng với nút PLAY.
        //
        // Giờ chỉ còn CHỮ, nhưng vẫn giữ hai thứ bản gốc không có và mình cần:
        //   - icon nhỏ trước chữ, vì bốn nhãn này (DAILY/TASKS/SHOP/ICONS) là
        //     tính năng của repo chứ không phải liên kết ngoài, người chơi cần
        //     nhận ra chúng nhanh hơn đọc chữ;
        //   - CHẤM ĐỎ trên nhãn nào đang có thứ để nhận. Không có nó thì người
        //     chơi phải mở từng popup để kiểm tra, và sẽ không mở cái nào.
        //
        // Ảnh của từng nhãn:
        //   DAILY -> on_gift.png     (hộp quà)
        //   TASKS -> on_ic_check.png (dấu tích)
        //   SHOP  -> on_score.png    (huy chương vàng — TẠM. Bộ ảnh gốc không có
        //            ảnh nào ra nghĩa "cửa hàng"; đây là chỗ chủ dự án nên xem
        //            lại nếu thấy vàng-huy-chương đọc thành "thành tích")
        //   ICONS -> chính CON VẬT của bộ đang dùng. Đổi bộ là nhãn đổi theo.
        var acts = [
            { act: 'pop:daily', name: 'DAILY', ico: 'gift',     dot: ONProfile.dailyStatus().canClaim },
            { act: 'pop:task',  name: 'TASKS', ico: 'ic_check', dot: this._hasClaimable() },
            { act: 'pop:shop',  name: 'SHOP',  ico: 'score',    dot: false },
            { act: 'pop:set',   name: 'ICONS', ico: null,       dot: false }
        ];
        var bw = 0;
        for (i = 0; i < acts.length; i++) {
            var lw = this._measure(acts[i].name, 21);
            if (lw > bw) bw = lw;
        }
        // Bề rộng vùng CHẠM, không phải bề rộng hộp vẽ — không còn hộp nào nữa.
        // 42 là chỗ cho icon, 24 là đệm hai bên để ngón tay không hụt.
        bw = Math.ceil(bw) + 42 + 24;
        var bh = 56, bgap = 24;
        var bTotal = bw * acts.length + bgap * (acts.length - 1);
        var bx0 = Math.floor((W - bTotal) / 2), by0 = 14;
        for (i = 0; i < acts.length; i++) {
            var bx = bx0 + i * (bw + bgap);
            // Chỉ đăng ký vùng chạm, KHÔNG vẽ khung.
            this._hit.push({ x: bx, y: by0, w: bw, h: bh, act: acts[i].act });
            if (acts[i].ico) {
                this._icon(acts[i].ico, bx + 25, by0 + bh / 2, 28);
            } else {
                try {
                    var av = ONAssets.makeTileAt(heroes[0], 32);
                    av.setPosition(bx + 25, by0 + bh / 2);
                    av.stopAllActions();
                    this._icons.addChild(av);
                } catch (ex2) {}
            }
            this._label(acts[i].name, bx + 46, by0 + bh / 2, 21, main, 0);
            if (acts[i].dot) {
                this._dn.drawDot(cc.p(bx + bw - 13, by0 + bh - 12), 7, cc.color(255, 94, 94));
            }
        }
    },

    /**
     * Bốc con vật làm linh vật sảnh — một lần mỗi lượt vào sảnh, bốc lại khi
     * người chơi đổi bộ.
     *
     * Nhớ luôn BỘ đã bốc theo (_heroSet) chứ không chỉ nhớ số hiệu con: hai bộ
     * dùng chung dải số 1..36, giữ nguyên số thì đổi bộ vẫn ra ảnh khác — nhưng
     * ra đúng "con thứ 12 của bộ kia", tức người chơi đổi bộ hai lần là quay về
     * đúng con cũ. Bốc lại thì mỗi lần đổi bộ là một con mới, đúng thứ chủ dự án
     * muốn thấy khi bấm nút ICONS.
     */
    _pickHero: function () {
        var set = ONProfile.iconSet();
        if (this._heroType && this._heroSet === set) return;
        this._heroSet = set;
        this._heroType = 1 + Math.floor(Math.random() * ONAssets.iconCount());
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

    // ── vẽ ──────────────────────────────────────────────────────────

    /**
     * ═══ BÁN KÍNH BO GÓC = 5, LẤY TỪ FButton ═══
     *
     * Mọi nút của start_view.xml là info.hoang8f.widget.FButton. Thư viện đó bo
     * góc mặc định fbutton_default_corner_radius = 5dp trên nút cao 48dp, tức
     * ~10% chiều cao — góc "mềm" chứ vẫn đọc ra là hình chữ nhật.
     *
     * Bản trước dùng min(14, cạnh ngắn * 0,34): trên chip cao 32 ra bán kính 10,
     * gần thành viên con nhộng, không còn giống nút bản gốc nữa.
     */
    _radius: function (w, h) {
        return Math.max(3, Math.min(6, Math.min(w, h) * 0.14));
    },

    /**
     * Tấm nền TRẮNG viền xanh — kiểu "nút phụ" của sảnh.
     *
     * Bản gốc chỉ có một kiểu nút (FButton đặc màu). Kiểu viền nhẹ này là của
     * clone, dành cho những chỗ bản gốc không có: BACK, +/- chọn màn, chip độ
     * khó chưa chọn. Chúng phải NHẸ HƠN nút PLAY về mặt thị giác, nếu cũng đặc
     * màu thì cả sảnh có sáu nút xanh và mắt không biết bấm cái nào.
     *
     * drawPoly, KHÔNG drawSolidPoly: drawSolidPoly chết im trong bản release
     * của JSB này (Two Cars đã mất xe vì nó).
     */
    _panel: function (x, y, w, h, fill) {
        this._dn.drawPoly(onRoundRect(x, y, w, h, this._radius(w, h)),
                          fill || cc.color(255, 255, 255, 240), 1.5,
                          cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1],
                                   ON_C_CELL_STROKE[2], 210));
    },

    _btn: function (x, y, w, h, act) {
        this._panel(x, y, w, h);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },

    /**
     * ═══ NÚT KIỂU FButton — ĐÚNG NÚT CỦA BẢN GỐC ═══
     *
     * info.hoang8f.widget.FButton vẽ hai lớp: một MẶT phẳng màu chính, và một
     * GỜ cùng màu nhưng tối hơn chạy dọc ĐÁY nút (thư viện gọi là "shadow",
     * mặc định fbutton_default_shadow_height = 4dp). Không đổ bóng mờ, không
     * chuyển sắc — đó là toàn bộ ngôn ngữ nút của bản gốc.
     *
     * Cách vẽ: một hình bo góc màu GỜ ở dưới, rồi mặt nút bo góc đè lên trên,
     * cao hơn đúng lipH. Nhìn ra khối dày chứ không phải mảng màu phẳng.
     *
     * Vùng CHẠM tính cả gờ — ngón tay chạm vào gờ vẫn phải ăn.
     */
    _btnF: function (x, y, w, h, act, face, lip) {
        var r = this._radius(w, h);
        var lipH = Math.max(3, Math.round(h * 0.09));
        var f = face || cc.color(ON_C_FBTN[0], ON_C_FBTN[1], ON_C_FBTN[2]);
        var l = lip  || cc.color(ON_C_FBTN_SHADOW[0], ON_C_FBTN_SHADOW[1],
                                 ON_C_FBTN_SHADOW[2]);
        // Viền vẽ CÙNG MÀU với ruột (dày 1) chứ không để dày 0: mép đa giác tô
        // đặc bị răng cưa, và drawPoly với lineWidth 0 còn cho kết quả khác nhau
        // giữa các bản JSB.
        this._dn.drawPoly(onRoundRect(x, y, w, h, r), l, 1, l);
        this._dn.drawPoly(onRoundRect(x, y + lipH, w, h - lipH, r), f, 1, f);
        if (act) this._hit.push({ x: x, y: y, w: w, h: h, act: act });
        return lipH;
    },

    /** Nút ĐẶC một màu, không gờ — chỉ dùng cho trạng thái CHẾT (màn bị khoá). */
    _btnFilled: function (x, y, w, h, act, col) {
        this._dn.drawPoly(onRoundRect(x, y, w, h, this._radius(w, h)), col, 1, col);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },

    /**
     * Một ảnh UI gốc của res/Onet đặt vào sảnh.
     *
     * flip lật ngang bằng cách NHÂN vào scale sẵn có — ONAssets._make đã đặt
     * scale để co ảnh 128 px về cỡ mong muốn, gán đè setScaleX(-1) là ảnh phình
     * về nguyên cỡ gốc.
     *
     * Bọc try/catch vì đây là sảnh: thiếu một file ảnh thì mất một cái icon, chứ
     * không được phép làm chết cả sảnh và chặn đường vào game.
     */
    _icon: function (name, x, y, size, flip) {
        try {
            var sp = ONAssets.makeUI(name, size || 20);
            if (flip) sp.setScaleX(-sp.getScaleX());
            sp.setPosition(x, y);
            sp.stopAllActions();
            this._icons.addChild(sp);
            return sp;
        } catch (ex) { return null; }
    },

    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, ON_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },

    // ── xu bay về ví ────────────────────────────────────────────────
    //
    // Chép lối của Galaxy Wing (GalaxyWingLobby._flyCoins) vì lối đó đã chạy
    // thật và đã trả giá cho ba chi tiết mà bản đầu tiên nào cũng bỏ qua:
    //
    //   1. NHỊP ĐỨNG LẠI trước khi bay. Xu vọt đi ngay từ khung hình đầu thì mắt
    //      còn đang ở chỗ ngón tay vừa bấm, nhìn lên chỉ kịp thấy vệt sáng đã ở
    //      góc màn. Bung ra, nảy một cái, đứng nửa giây — rồi mới bay.
    //   2. ĐUÔI MỜ bằng hai bản chậm pha, không phải bằng motion blur.
    //   3. SỐ ĐỢI XU HẠ CÁNH mới nhảy (xem _coinShown ở _buildUI).
    //
    // Khác một chỗ so với bản Galaxy Wing, và khác vì JSB: bên đó xu là sprite
    // nên mờ dần được bằng cc.fadeOut. Ở đây không có ảnh đồng xu (ví của sảnh vẽ
    // bằng drawDot), mà cc.DrawNode thì KHÔNG nghe setOpacity — buffer màu của nó
    // đã nướng sẵn lúc vẽ. Nên độ mờ nằm trong ALPHA CỦA MÀU lúc drawDot, và lúc
    // biến mất thì thu nhỏ về 0 chứ không mờ dần.
    //
    // Mỗi xu là một DrawNode vẽ ĐÚNG MỘT LẦN lúc dựng, sau đó chỉ setPosition/
    // setScale. Tuyệt đối không clear+vẽ lại theo khung hình: đó là con đường
    // thẳng tới SIGSEGV trong SpiderMonkey (đã dính ở Two Cars).

    /** Một đồng xu: chấm vàng ON_C_COIN + một vệt sáng lệch tâm cho ra khối tròn. */
    _coinDot: function (r, alpha) {
        var dn = new cc.DrawNode();
        dn.drawDot(cc.p(0, 0), r,
                   cc.color(ON_C_COIN[0], ON_C_COIN[1], ON_C_COIN[2], alpha));
        if (alpha > 200) {
            dn.drawDot(cc.p(-r * 0.3, r * 0.3), r * 0.3, cc.color(255, 248, 214, 210));
        }
        return dn;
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
            this._coinLbl.stopAllActions();
            this._coinLbl.setScale(1);
            this._coinLbl.runAction(cc.sequence(
                cc.scaleTo(0.08, 1.32),
                cc.scaleTo(0.12, 1.0).easing(cc.easeBackOut())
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
                        loc.y >= b.y && loc.y <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    /**
     * ═══ PHÍM BACK CỨNG ═══
     *
     * Animal Connect là game casual DUY NHẤT từng thiếu đoạn này, và cái giá của
     * nó không phải "phím back không làm gì": AppActivity không nạp chồng
     * onBackPressed, nên phím nào JS không ăn thì rơi xuống mặc định của
     * Activity = finish() = ĐÓNG HẲN APP. Trên máy test thì cái hiện ra ngay sau
     * đó là app đang nằm dưới trong ngăn xếp, nhìn y như app tự nhảy sang game
     * khác. Chép đúng nếp của BlockBlastLobby: đang mở thẻ thì lùi một nấc, ở
     * sảnh trần mới hỏi rời game.
     *
     * Gắn theo node (addListener(l, this)) chứ không phải fixed-priority: kiểu
     * này tự gỡ khi sảnh rời cây node, khỏi để lại listener trỏ vào node đã giải
     * phóng khi vào bàn chơi.
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._dead) return;
                // Popup hỏi thoát (Popups.js) dừng director khi mở. Bấm back thêm
                // lần nữa lúc nó đang hiện thì không được chồng popup thứ hai lên.
                if (cc.director.isPaused()) return;
                if (self._pop && !self._pop._dead) { self._pop._finish(); return; }
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        var self = this;
        var redraw = function () { self._pop = null; self._buildUI(); };

        if (act === 'play') {
            // Chốt khoá ở ĐÂY chứ không chỉ ở chỗ vẽ nút xám: _pick đi được vào
            // vùng chưa mở (để xem trước), nên nếu chỉ đổi màu nút thì người chơi
            // vẫn vào chơi được màn 60 ngay từ đầu.
            var top = Math.min(ONProfile.level(ONProfile.mode()), ON_LEVEL_COUNT);
            if (this._pick > top) { OnetSoundEngine.playDeny(); return; }
            this._scene.startGame(ONProfile.mode(), this._pick);
            return;
        }
        if (act === 'back') { _showExitPopup(this); return; }

        if (act.indexOf('mode:') === 0) {
            ONProfile.setMode(parseInt(act.slice(5), 10));
            // Bỏ màn đang chọn: mỗi độ khó có tiến độ riêng, giữ số cũ là mở
            // được màn 40 ở độ khó dễ rồi nhảy thẳng sang HARD màn 40.
            this._pick = 0;
            OnetSoundEngine.playSelect();
            redraw();
            return;
        }
        if (act.indexOf('lv:') === 0) {
            var d = parseInt(act.slice(3), 10);
            // Trần là 60, KHÔNG phải số màn đã mở: người chơi cuộn xem trước được
            // cả 60 màn, chỉ không bấm PLAY vào màn chưa mở (chốt ở nhánh 'play').
            var v = this._pick + d;
            if (v < 1 || v > ON_LEVEL_COUNT) { OnetSoundEngine.playDeny(); return; }
            this._pick = v;
            OnetSoundEngine.playSelect();
            redraw();
            return;
        }
        if (act.indexOf('pop:') === 0) {
            var which = act.slice(4);
            OnetSoundEngine.playSelect();
            // Nhớ popup vào this._pop để phím back cứng đóng được nó (_initKeyBack);
            // redraw đã lo xoá lại về null khi popup tự đóng.
            if (which === 'daily') this._pop = new OnetDaily(redraw);
            else if (which === 'task') this._pop = new OnetTasks(redraw);
            else if (which === 'shop') this._pop = new OnetShop(redraw);
            else if (which === 'set')  this._pop = new OnetIconSet(redraw);
            else return;
            this.addChild(this._pop, 200);
            return;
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
        this._scrim = new cc.DrawNode();
        this._scrim.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(24, 32, 52, 165));
        this.addChild(this._scrim, -1);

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

        this._dn = new cc.DrawNode();
        this._content.addChild(this._dn, 0);
        this._txt = new cc.Node();   this._content.addChild(this._txt, 1);
        this._icons = new cc.Node(); this._content.addChild(this._icons, 2);

        this._initTouch();
        this._popIn();
        return true;
    },

    /**
     * Hiệu ứng bật ra: nhỏ -> vọt quá cỡ một chút -> hụt lại -> về đúng cỡ.
     *
     * Chỉ có SCALE, không có fade. ccui.Text trên JSB này không mờ được (đã ghi ở
     * OnetGameLayer._buildToast), mà popup thì gần như toàn chữ — làm nửa vời
     * kiểu "khung mờ dần còn chữ hiện ngay" nhìn còn tệ hơn không có gì.
     *
     * runAction chạy được dù node chưa gắn vào cây: cocos treo hành động ở trạng
     * thái tạm dừng rồi tự chạy tiếp ở onEnter. Nhờ vậy lớp con gọi _super(...)
     * trong ctor là xong, không phải nhớ gọi thêm gì sau addChild.
     */
    _popIn: function () {
        var c = this._content;
        c.setScale(0.62);
        c.runAction(cc.sequence(
            cc.scaleTo(0.11, 1.05).easing(cc.easeOut(2)),
            cc.scaleTo(0.07, 0.98),
            cc.scaleTo(0.05, 1.0)
        ));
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

    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, ON_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },

    /** Hộp bo góc — cùng hình dáng với nút ở sảnh và ở màn chơi. */
    _box: function (x, y, w, h, fill) {
        // drawPoly, không drawSolidPoly — xem chú thích cùng chỗ ở OnetLobby.
        this._dn.drawPoly(onRoundRect(x, y, w, h, Math.min(14, Math.min(w, h) * 0.34)),
                          fill || cc.color(ON_C_CELL_BG[0], ON_C_CELL_BG[1], ON_C_CELL_BG[2]),
                          1.5,
                          cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1],
                                   ON_C_CELL_STROKE[2], 200));
    },

    /** Ảnh UI gốc trong popup. Thiếu ảnh thì bỏ qua, không giết popup. */
    _icon: function (name, x, y, size) {
        try {
            var sp = ONAssets.makeUI(name, size || 20);
            sp.setPosition(x, y);
            sp.stopAllActions();
            this._icons.addChild(sp);
            return sp;
        } catch (ex) { return null; }
    },

    _btn: function (x, y, w, h, act, fill) {
        this._box(x, y, w, h, fill);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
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
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];

        var x = this._px, y = this._py, w = this._pw, h = this._ph;
        // Lớp mờ KHÔNG vẽ ở đây nữa — nó nằm ở _scrim, ngoài node ruột, vẽ một
        // lần trong ctor. Xem chú thích ở đó.
        // Tấm popup bo góc, cùng hàm với nút — xem _box.
        this._dn.drawPoly(onRoundRect(x, y, w, h, 18, 5),
                          cc.color(255, 255, 255, 250), 2,
                          cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1], ON_C_CELL_STROKE[2]));

        this._label(this._title, x + w / 2, y + h - 28, 24,
                    cc.color(ON_C_TEXT[0], ON_C_TEXT[1], ON_C_TEXT[2]));
        // Nút đóng dùng ảnh gốc on_ic_close.png (dấu X đen) thay cho chữ 'X' —
        // chữ X của font và dấu X biểu tượng là hai thứ khác nhau, cái sau đọc ra
        // "đóng" ngay cả khi liếc qua.
        var cs = 34;
        this._btn(x + w - cs - 8, y + h - cs - 8, cs, cs, 'close');
        this._icon('ic_close', x + w - cs / 2 - 8, y + h - cs / 2 - 8, 16);

        this._body();
    },

    /** Lớp con cài đè. Để trống ở đây để popup thiếu sót vẫn mở/đóng được. */
    _body: function () {},
    _onAct: function () {},

    /**
     * Gỡ listener TRƯỚC khi rời cây node. Ngược lại thì trên JSB còn một listener
     * trỏ vào node đã giải phóng, và cú chạm tiếp theo là "Invalid Native Object".
     */
    _finish: function () {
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
        // Cao 300 chứ không 250: cả bốn popup của sảnh đã lên một cỡ theo yêu cầu
        // "text to ra" (xem chú thích cỡ chữ trong OnetLobby._buildUI). Màn chỉ
        // cao 500 nên 300 là mức còn chừa được lề 100 mỗi bên.
        this._super('DAILY BONUS', 560, 300, onClose);
        this._rebuild();
        return true;
    },

    _body: function () {
        var x = this._px, y = this._py, w = this._pw, h = this._ph;
        var txt = cc.color(ON_C_TEXT[0], ON_C_TEXT[1], ON_C_TEXT[2]);
        var dim = cc.color(ON_C_TEXT_DIM[0], ON_C_TEXT_DIM[1], ON_C_TEXT_DIM[2]);
        var coinC = cc.color(ON_C_COIN[0], ON_C_COIN[1], ON_C_COIN[2]);
        var acc = cc.color(ON_C_ACCENT[0], ON_C_ACCENT[1], ON_C_ACCENT[2]);

        var st = ONProfile.dailyStatus();
        var rewards = ONProfile.dailyRewards();
        var n = rewards.length;

        var pad = 16, gap = 6;
        var cw = Math.floor((w - pad * 2 - gap * (n - 1)) / n);
        var ch = 98, cy = y + h - 164;
        for (var i = 0; i < n; i++) {
            var cx = x + pad + i * (cw + gap);
            var day = i + 1;
            var taken = st.canClaim ? (day < st.day) : (day <= st.day);
            var today = (day === st.day);
            // Ba trạng thái, ba màu nền, không thêm chữ nào: đã nhận / hôm nay /
            // chưa tới. Nhét chữ "TAKEN" vào ô rộng 70 là chữ tràn ô.
            this._box(cx, cy, cw, ch,
                      taken ? cc.color(225, 240, 228)
                            : (today ? cc.color(255, 246, 224) : null));
            this._label('D' + day, cx + cw / 2, cy + ch - 18, 15, dim);
            if (taken) this._label('OK', cx + cw / 2, cy + ch - 52, 15, cc.color(40, 120, 60));
            else this._dn.drawDot(cc.p(cx + cw / 2, cy + ch - 52), 13, coinC);
            this._label('' + rewards[i], cx + cw / 2, cy + 18, 17, taken ? dim : txt);
        }

        this._label('STREAK ' + st.streak + ' DAYS', x + w / 2, y + 86, 16, dim);

        if (st.canClaim) {
            // Hai nút: nhận thẳng, hoặc xem quảng cáo lấy gấp đôi. Nút thường
            // đứng TRƯỚC (bên trái) vì đó mới là lựa chọn mặc định; đảo lại là
            // đang lùa người chơi vào quảng cáo.
            var bw = 176, bh = 48, bgap = 16;
            var bx = x + Math.floor((w - bw * 2 - bgap) / 2), by = y + 18;
            this._btn(bx, by, bw, bh, 'claim');
            this._label('CLAIM ' + st.reward, bx + bw / 2, by + bh / 2, 19, txt);
            this._btn(bx + bw + bgap, by, bw, bh, 'claim2', acc);
            this._label('AD  x2', bx + bw + bgap + bw / 2, by + bh / 2, 19, cc.color(255, 255, 255));
        } else {
            this._label('COME BACK TOMORROW', x + w / 2, y + 42, 18, txt);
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
        this._super('DAILY TASKS', 520, 300, onClose);
        this._rebuild();
        return true;
    },

    _body: function () {
        var x = this._px, y = this._py, w = this._pw, h = this._ph;
        var txt = cc.color(ON_C_TEXT[0], ON_C_TEXT[1], ON_C_TEXT[2]);
        var dim = cc.color(ON_C_TEXT_DIM[0], ON_C_TEXT_DIM[1], ON_C_TEXT_DIM[2]);
        var acc = cc.color(ON_C_ACCENT[0], ON_C_ACCENT[1], ON_C_ACCENT[2]);
        var coinC = cc.color(ON_C_COIN[0], ON_C_COIN[1], ON_C_COIN[2]);

        var ms = ONProfile.missions();
        var pad = 16, rowH = 68, gap = 8, top = y + h - 50;
        for (var i = 0; i < ms.length; i++) {
            var m = ms[i];
            var ry = top - (i + 1) * rowH - i * gap;
            var rx = x + pad, rw = w - pad * 2;
            this._box(rx, ry, rw, rowH);

            // Cột phải đo trước, chữ nhiệm vụ lấy đúng chỗ CÒN LẠI rồi tự co.
            // Đây là chỗ dễ đè nhất popup này: nhãn dài tới "CLEAR A LEVEL WITH
            // 60 SEC LEFT".
            var done = (m.prog >= m.target);
            var btnW = Math.ceil(this._measure('CLAIM', 16)) + 30, btnH = 40;
            var bx = rx + rw - btnW - 10, by = ry + (rowH - btnH) / 2;
            if (m.claimed) {
                this._label('DONE', bx + btnW / 2, ry + rowH / 2, 16, cc.color(40, 120, 60));
            } else if (done) {
                this._btn(bx, by, btnW, btnH, 'claim:' + i, acc);
                this._label('CLAIM', bx + btnW / 2, by + btnH / 2, 16, cc.color(255, 255, 255));
            } else {
                // Chưa xong thì hiện TIỀN THƯỞNG chứ không bỏ trống: cày mà không
                // biết cày để lấy gì thì không ai cày.
                this._dn.drawDot(cc.p(bx + 12, ry + rowH / 2), 9, coinC);
                this._label('' + ONProfile.missionReward(m.type),
                            bx + 28, ry + rowH / 2, 16, dim, 0);
            }

            // Trừ cả cột phải LẪN chỗ cho con số "12 / 40" nằm cuối thanh tiến độ:
            // thiếu khoản trừ thứ hai thì ở máy 4:3 con số chạm vào nút CLAIM.
            var textW = rw - btnW - 106;
            var size = this._fit(m.label, textW, 17, 11);
            this._label(m.label, rx + 12, ry + rowH - 24, size, txt, 0);

            // Thanh tiến độ: con số trần ("12/40") không cho cảm giác gần xong hay
            // chưa, mà đó mới là thứ khiến người chơi chơi thêm một màn.
            var pw = textW, ph = 9, px = rx + 12, py = ry + 15;
            this._dn.drawSolidRect(cc.p(px, py), cc.p(px + pw, py + ph), cc.color(226, 232, 244));
            var f = Math.min(1, m.prog / m.target);
            if (f > 0) {
                this._dn.drawSolidRect(cc.p(px, py), cc.p(px + pw * f, py + ph),
                                       done ? cc.color(46, 196, 123) : acc);
            }
            this._label(m.prog + ' / ' + m.target, px + pw + 8, py + ph / 2, 14, dim, 0);
        }
    },

    _onAct: function (act, hit) {
        if (act.indexOf('claim:') === 0) {
            var got = ONProfile.claimMission(parseInt(act.slice(6), 10));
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
        this._super('SHOP', 520, 320, onClose);
        this._rebuild();
        return true;
    },

    _body: function () {
        var x = this._px, y = this._py, w = this._pw, h = this._ph;
        var txt = cc.color(ON_C_TEXT[0], ON_C_TEXT[1], ON_C_TEXT[2]);
        var dim = cc.color(ON_C_TEXT_DIM[0], ON_C_TEXT_DIM[1], ON_C_TEXT_DIM[2]);
        var acc = cc.color(ON_C_ACCENT[0], ON_C_ACCENT[1], ON_C_ACCENT[2]);
        var coinC = cc.color(ON_C_COIN[0], ON_C_COIN[1], ON_C_COIN[2]);

        // Số dư đặt ngay dưới tiêu đề: giá thì nằm trên từng nút, người chơi phải
        // so được hai con số mà không cần đóng popup ra xem ví.
        var coins = ONProfile.coins();
        this._dn.drawDot(cc.p(x + w / 2 - 32, y + h - 62), 11, coinC);
        this._label('' + coins, x + w / 2 - 16, y + h - 62, 19, txt, 0);

        var pad = 16, rowH = 64, gap = 8, top = y + h - 84;
        for (var i = 0; i < ON_BOOSTERS.length; i++) {
            var b = ON_BOOSTERS[i];
            var ry = top - (i + 1) * rowH - i * gap;
            var rx = x + pad, rw = w - pad * 2;
            this._box(rx, ry, rw, rowH);

            // Icon THẬT của từng món. Đây đúng là chỗ lỗi cũ lộ ra: ba món hiện
            // chung một ảnh mũi tên đỏ, vì tên ảnh trong ON_BOOSTERS có tiền tố
            // 'on_' thừa nên makeUI trượt và rơi về ảnh thay thế btn_exit.
            try {
                var ic = ONAssets.makeUI(b.ico, 34);
                ic.setPosition(rx + 30, ry + rowH / 2);
                this._icons.addChild(ic);
            } catch (ex) {}

            this._label(b.name, rx + 60, ry + rowH / 2 + 11, 18, txt, 0);
            this._label('OWNED ' + ONProfile.propCount(b.id), rx + 60, ry + rowH / 2 - 13, 14, dim, 0);

            var enough = (coins >= b.cost);
            var btnW = Math.ceil(this._measure('999', 17)) + 52, btnH = 42;
            var bx = rx + rw - btnW - 10, by = ry + (rowH - btnH) / 2;
            // Thiếu tiền thì nút vẫn BẤM ĐƯỢC, chỉ xám đi và kêu "deny". Khoá hẳn
            // thì người chơi bấm mà không thấy phản hồi nào và tưởng máy đơ.
            this._btn(bx, by, btnW, btnH, 'buy:' + b.id, enough ? acc : cc.color(232, 236, 244));
            // Đồng xu LUÔN vàng, kể cả khi nút đang xanh. Trước đây nó trắng cho
            // ăn nhập với chữ giá, nhưng chấm trắng trên nền xanh không đọc ra là
            // TIỀN — nó chỉ là một cái chấm. Cả sảnh, điểm danh, nhiệm vụ đều lấy
            // ON_C_COIN làm dấu hiệu "đây là xu", nút mua không được là ngoại lệ.
            // Chữ giá thì giữ trắng: nó tựa vào hình đồng xu bên cạnh để có nghĩa,
            // còn bản thân nó cần tương phản mạnh nhất với nền nút.
            this._dn.drawDot(cc.p(bx + 18, by + btnH / 2), 9, coinC);
            this._label('' + b.cost, bx + 34, by + btnH / 2, 17,
                        enough ? cc.color(255, 255, 255) : dim, 0);
        }
    },

    _onAct: function (act) {
        if (act.indexOf('buy:') === 0) {
            if (ONProfile.buyProp(act.slice(4))) OnetSoundEngine.playCoin();
            else OnetSoundEngine.playDeny();
            this._rebuild();
        }
    }
});

/**
 * OnetIconSet — chọn bộ con vật.
 *
 * MIỄN PHÍ, không bán. Hai bộ không bộ nào "xịn" hơn bộ nào, nên bán một bộ là
 * bán khẩu vị chứ không bán phần thưởng. Đổi là ăn ngay: sảnh vẽ lại theo bộ mới
 * (dải con vật trên đầu), người chơi thấy liền thứ mình vừa chọn.
 */
var OnetIconSet = OnetPopup.extend({
    ctor: function (onClose) {
        this._super('ICON SET', 520, 290, onClose);
        this._rebuild();
        return true;
    },

    _body: function () {
        var x = this._px, y = this._py, w = this._pw, h = this._ph;
        var txt = cc.color(ON_C_TEXT[0], ON_C_TEXT[1], ON_C_TEXT[2]);
        var dim = cc.color(ON_C_TEXT_DIM[0], ON_C_TEXT_DIM[1], ON_C_TEXT_DIM[2]);
        var acc = cc.color(ON_C_ACCENT[0], ON_C_ACCENT[1], ON_C_ACCENT[2]);

        var sets = ONAssets.setList();
        var cur = ONProfile.iconSet();
        var pad = 16, rowH = 96, gap = 10, top = y + h - 50;

        for (var i = 0; i < sets.length; i++) {
            var s = sets[i];
            var ry = top - (i + 1) * rowH - i * gap;
            var rx = x + pad, rw = w - pad * 2;
            var on = (s.id === cur);
            this._box(rx, ry, rw, rowH, on ? cc.color(232, 240, 255) : null);
            this._label(s.label, rx + 16, ry + rowH / 2, 19, on ? acc : txt, 0);

            // Xem thử 5 con của ĐÚNG bộ đó, kể cả bộ đang không dùng — chọn mù
            // giữa hai cái tên "POKEMON" và "ANIMALS" thì cũng như không cho chọn.
            var btnW = Math.ceil(this._measure('SELECT', 17)) + 30, btnH = 42;
            var previewX = rx + 124;
            var previewW = rw - 124 - btnW - 24;
            var picks = ONAssets.heroIcons(5, s.id * 5);
            var step = Math.min(52, Math.floor(previewW / picks.length));
            for (var k = 0; k < picks.length; k++) {
                try {
                    var sp = ONAssets.makeTileOfSet(s.id, picks[k], step - 10);
                    sp.setPosition(previewX + step / 2 + k * step, ry + rowH / 2);
                    this._icons.addChild(sp);
                } catch (ex) {}
            }

            var bx = rx + rw - btnW - 10, by = ry + (rowH - btnH) / 2;
            if (on) {
                this._label('IN USE', bx + btnW / 2, ry + rowH / 2, 17, dim);
            } else {
                this._btn(bx, by, btnW, btnH, 'set:' + s.id, acc);
                this._label('SELECT', bx + btnW / 2, by + btnH / 2, 17, cc.color(255, 255, 255));
            }
        }
    },

    _onAct: function (act) {
        if (act.indexOf('set:') === 0) {
            ONProfile.setIconSet(parseInt(act.slice(4), 10));
            OnetSoundEngine.playSelect();
            this._rebuild();
        }
    }
});
