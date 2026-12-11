/**
 * BrickQuestLobby.js
 * SẢNH của Brick Quest: một màn hình, một nút PLAY, một quầy booster.
 *
 * ── VÌ SAO SẢNH BỊ DỰNG LẠI TỪ ĐẦU ──────────────────────────────────
 *
 * Bản cũ nhồi sáu cụm vào một màn dọc: dải tiêu đề, PLAY, bảng thành tích bốn ô,
 * hàng LEVELS|MISSIONS, tiêu đề skin, rồi sáu hàng skin. Cụm nào cũng có lý do
 * riêng nhưng cộng lại thì màn hình không còn chỗ nào cho mắt nghỉ, và người mở
 * app lên phải ĐỌC mới biết bấm đâu — trong khi việc duy nhất họ muốn làm là
 * chơi. Chủ dự án chốt: làm lại theo đúng khuôn Block Blast.
 *
 * Khuôn đó (xem BlockBlastLobby._buildHome) chỉ có bốn tầng, xếp từ trên xuống:
 * TÊN GAME to → BEST → một mảng minh hoạ → MỘT nút PLAY rộng. Không tab, không
 * bảng số, không danh sách. Bản này giữ đúng bốn tầng ấy và chỉ thêm đúng một
 * cụm nữa ở đáy: quầy booster, vì kim cương phải có chỗ tiêu (xem BQ_BOOSTERS
 * trong Defs, và phần "quầy booster" bên dưới).
 *
 * ĐÃ GỠ HẲN: skin bóng, nhiệm vụ ngày (cả lớp BrickQuestMissions), nút LEVELS và
 * bảng thành tích bốn ô. Ba thứ đầu là yêu cầu trực tiếp của chủ dự án; bảng bốn
 * ô đi theo vì "BEST TURNS / CHAPTER" là ngôn ngữ của bản chia màn, mà game giờ
 * tính ĐIỂM. Con số best điểm nằm ngay dưới tên game, đúng chỗ Block Blast đặt.
 *
 * TIỀN TỆ ĐỔI TÊN: coin → KIM CƯƠNG. Lý do và cách giữ số dư cũ nằm ở đầu
 * BrickQuestProfile.js. Ở đây chỉ cần nhớ: mọi thứ từng gọi coin giờ gọi gem,
 * icon lấy bq_gem.png — chính viên kim cương nhặt được trong bàn, nên hai đầu
 * của vòng kinh tế nhìn ra là cùng một thứ.
 *
 * Chrome vẫn 100% ảnh gốc qua BQUi; _dn (DrawNode) chỉ phủ nền và kẻ nét neon.
 * Vẫn giữ nguyên bẫy setColor đã trả giá: KHÔNG nhuộm nền nút (setColor NHÂN
 * màu, nhuộm khối xanh đêm bằng màu sáng làm nó tối thêm) — phân biệt nút bằng
 * MÀU CHỮ và nét neon dưới chân.
 *
 * ── ĐỢT SỬA "BORDER ĐẬM, ĐÈ NHAU, CHỮ KHÓ ĐỌC" ──────────────────────
 * Bốn nguyên nhân, đã xử hết, ghi lại để đừng ai vô tình dựng lại:
 *  1. LỒNG PANEL TRONG PANEL. BQUi.button và BQUi.panel là CÙNG một ảnh, nên
 *     mỗi lần đặt một nút vào trong một ô nền là hai bộ viền bo góc chồng nhau.
 *     Thẻ booster từng làm đúng thế; giờ cả thẻ là một tấm và cũng là vùng bấm.
 *  2. DẢI TIÊU ĐỀ dùng bq_ui_banner.png — ảnh đó tự nó có hai nét lơ chạy hết
 *     bề ngang, một trên một dưới. Bỏ hẳn, thay bằng một mảng đặc không viền.
 *  3. NÉT NEON QUÁ DÀY. drawSegment có hai mép mềm nên 1.5-1.8 ra một dải rộng
 *     gần 3 px. Hạ về 1.0-1.1, và nút nào đã có viền kín thì bỏ gạch chân.
 *  4. CHỮ PHỤ QUÁ TỐI. mute/dim được kéo sáng hẳn lên; màu tối cũ chuyển sang
 *     BQ_C.off và chỉ còn dùng cho trạng thái "không bấm được".
 *
 * ── ĐỢT SỬA THỨ HAI: "BORDER VẪN DÀY, PLAY HAI VIỀN, QUẦY BOOSTER CHẬT" ──
 * Đợt trên mới gỡ được những nét neon mình TỰ vẽ thêm. Cái còn lại — và là cái
 * chủ dự án vẫn thấy — nằm trong chính tấm ảnh bq_ui_panel.png: Scale9 vẽ bốn
 * góc đúng 20 pixel ảnh gốc bất kể ô to nhỏ, nên khung nào cũng đeo một đường
 * viền dày y hệt nhau. Ba việc đã làm:
 *
 *  A. VIỀN MỎNG THẬT. Mọi khung của sảnh đi qua BQUi.panelThin(w, h, k) với
 *     k = BQ_BORDER_K: dựng tấm 9-slice to gấp 1/k rồi co cả node lại. Nét viền
 *     và bán kính bo góc co cùng tỉ lệ nên hình dạng y nguyên, chỉ mảnh đi một
 *     nửa. Xem chú thích dài ở BQUi._sliceThin.
 *
 *  B. PLAY CHỈ CÒN MỘT VIỀN. Trước đây nó đeo _neonRect (bốn nét DrawNode, GÓC
 *     VUÔNG) chồng lên viền bo góc của chính tấm ảnh — hai đường không cùng
 *     dáng, cách nhau 3 đơn vị, mắt đọc ra ngay là hai lớp. Lớp bị bỏ là lớp
 *     _neonRect, giữ lại viền ảnh: giữ ảnh gốc thì đúng luật chung của game, và
 *     PLAY vẫn là thứ nổi nhất màn nhờ CỠ và MÀU CHỮ chứ không nhờ thêm nét.
 *
 *  C. GẠCH CHÂN CỦA NÚT BỎ HẲN. Nó nằm ở y+5, tức nằm gọn trong dải viền của
 *     tấm ảnh, nên với viền đã mỏng nó lại là thứ làm mép dưới dày trở lại.
 *     Việc nó từng gánh — phân biệt nút bấm được với ô nền tĩnh — giờ do VỊ TRÍ
 *     và CỠ gánh: ô tĩnh (ví, hai thẻ số) đều thấp và nằm sát mép trên, còn mọi
 *     thứ bấm được thì hoặc rộng trọn màn (dải DAILY, hàng booster) hoặc to nhất
 *     màn (PLAY). Không cần thêm nét nào để nói ra chuyện đó.
 *
 *  D. QUẦY BOOSTER XẾP LẠI THÀNH BA HÀNG NGANG (xem _shopRow). Ba thẻ dọc chỉ
 *     rộng ~150 đơn vị nên tên phải 11 và mô tả phải 9 mới nhét vừa, còn giá thì
 *     bị đẩy xuống đúng dải viền đáy. Hàng ngang rộng 468 đơn vị: icon trái, tên
 *     + mô tả giữa, giá phải — mỗi thứ một cột riêng, không thứ nào phải né thứ
 *     nào, và chữ lên được 14/11.
 *
 * ── ĐỢT SỬA THỨ BA: XẾP LẠI THÀNH KHOANG (task #350, #351) ──────────
 * Hai đợt trên chữa NÉT; đợt này chữa BỐ CỤC. Chi tiết từng khoang nằm ngay
 * trên _buildUI, ở đây chỉ ghi hai điều dễ bị rút gọn mất:
 *
 *  E. SẢNH KHÔNG CÒN LÀ MỘT CỘT CĂN GIỮA. BEST và LAST RUN thành hai thẻ NẰM
 *     CẠNH NHAU; DAILY rời thanh trên xuống một dải riêng trọn bề rộng; PLAY to
 *     lên 0,098H x 0,78W. Đổi TRỤC chứ không đổi tông màu — theme neon tối giữ
 *     nguyên từng con số.
 *
 *  F. POPUP ĐIỂM DANH THÀNH LƯỚI 4+3, không còn dải bảy ô ngang. Bảy ô trong bề
 *     ngang 470 là mỗi ô 57, mà viền 9-slice ăn 17 mỗi bên — đó là gốc của "ô
 *     quá nhỏ, viền đè vào chữ", và nó là chuyện hình học nên chỉnh cỡ chữ
 *     không chữa được. Xem chú thích dài ở BrickQuestDaily._build.
 *
 * SẢNH KHÔNG CÓ BANNER (xem onEnter). Banner chỉ sống trong ván, và neo ĐÁY —
 * xem BrickQuestGameLayer.onEnter.
 *
 * ── ĐỢT "WOW" 05/11 (anh: "vào sảnh, mở popup chưa có hiệu ứng") ──────
 * Chỉ thêm chuyển động, bố cục cuối giữ nguyên từng điểm ảnh (harness so khung
 * cuối trước / sau). Thời gian: BQ_FX_UI (Defs); hàm dựng: BQWow (Ui).
 *  - MỞ sảnh: các cụm hiện lần lượt (_grpBegin / _playIntro): BACK bật + ví trượt
 *    vào đếm từ 0; logo rơi nảy, chạm chỗ thì nhún + loé + vòng sóng + chùm sao;
 *    bảng thành tích bung, sáu con số đếm lên; dải DAILY trượt từ trái; khung xem
 *    trước trồi lên, năm viên gạch bung lần lượt; PLAY bung; ba hàng booster trượt
 *    từ phải. Mua / nhận thưởng dựng lại sảnh thì KHÔNG chạy lại cú vào.
 *  - Vòng lặp: PLAY thở + vệt sáng; logo trôi khẽ + loé lại; đường ngắm chạy sáng,
 *    bệ phóng sáng nhịp, bóng sao lướt; chấm đỏ DAILY đập nhịp; nền trời lấp lánh +
 *    sao chổi (_ambient, dựng MỘT lần).
 *  - Điểm danh tự bật sau BQ_FX_UI.dailyAt (bật cùng lúc thì lớp phủ che cú vào).
 *
 * File còn chứa popup điểm danh (BrickQuestDaily) ở cuối.
 */

// Bảng màu neon dùng chung cả sảnh. Gom một chỗ vì sảnh và popup điểm danh phải
// nói cùng một thứ tiếng màu: vàng = tiền, lơ = trung tính, lá = hành động
// chính, xám lơ = chữ phụ.
//
// MUTE VÀ DIM ĐÃ ĐƯỢC KÉO SÁNG LÊN (150,178,214 -> 196,214,240 và 110,130,165 ->
// 168,188,218). Lý do: nền sảnh là (12,16,34) còn ruột tấm panel gốc là
// (18,49,73) — trên hai nền đó, xám lơ cũ cho tỉ lệ tương phản dưới 4:1 và chữ
// nhỏ (8-11 px) gần như tan vào nền. Chủ dự án chê đúng chỗ này ở dòng
// "BOOSTERS - SPEND YOUR GEMS" và ba dòng mô tả booster.
//
// `off` là màu MỚI, tách riêng cho trạng thái KHÔNG BẤM ĐƯỢC (thiếu kim cương).
// Trước đây trạng thái đó mượn `dim`, nên kéo sáng `dim` là mất luôn tín hiệu
// "món này chưa mua nổi". Hai việc khác nhau thì hai màu khác nhau.
var BQ_C = {
    gold:  cc.color(255, 214, 120),
    cyan:  cc.color(130, 232, 255),
    green: cc.color(140, 255, 190),
    pink:  cc.color(235, 150, 255),
    white: cc.color(240, 248, 255),
    mute:  cc.color(196, 214, 240),
    dim:   cc.color(168, 188, 218),
    off:   cc.color(112, 132, 166)
};

// Hệ số co viền của MỌI khung trong sảnh (xem BQUi.panelThin và mục A ở đầu
// file). 0,5 = viền và bán kính bo góc mỏng đi một nửa.
//
// Đừng hạ xuống dưới ~0,42: nét sáng trong ảnh gốc chỉ dày khoảng 5 pixel, co
// quá tay thì trên máy mật độ thấp nó rơi xuống dưới một pixel màn hình và
// khung biến mất từng đoạn.
var BQ_BORDER_K = 0.5;

var BrickQuestLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        // SẢNH KHÔNG CÒN BANNER (xem onEnter). _H0 và _H bằng nhau và bằng chiều
        // cao thật của màn; giữ cả hai tên để mọi chỗ đang đọc _H0 (nền phủ toàn
        // màn) không phải sửa theo.
        // Tai thỏ / Dynamic Island (iOS dọc): _H = đỉnh DÙNG ĐƯỢC = H0 - safeTop -> khung sảnh (_root) dựng trong 0.._H;
        // nền / hạt sao / nền mờ popup vẫn phủ _H0. Android / portal cũ: safeTop = 0 -> _H == _H0 như cũ.
        this._H0 = size.height;
        this._H = size.height - bqSafeTop();
        this._scene = scene;
        this._uiFont = BQ_FONT;  // popup thoát dùng chung (Popups.js) đọc font này
        this._hit = [];

        // Màu lót dưới ảnh nền (ảnh nạp xong mới dựng, xem preload bên dưới).
        var base = new cc.DrawNode();
        base.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H0), cc.color(8, 10, 32));
        this.addChild(base, -11);

        // Mọi thứ của sảnh nằm trong _root, toạ độ ẢO theo đúng mockup 500 x
        // BQ_LOBBY_V (đv); _buildUI co / dời _root theo khổ máy. Bốn lớp con giữ
        // thứ tự cũ: khung ảnh < nét vẽ < chữ < icon.
        //
        // Cụm hiện lần lượt (anh 05/11 "vào sảnh chưa wow"): mỗi cụm của sảnh có
        // một node CỤM riêng trong từng lớp (xem _grpBegin), nên this._art / _dn /
        // _txt / _icons là con trỏ "lớp đang dựng" — trỏ vào node cụm trong lúc
        // dựng một cụm, trỏ về lớp gốc (_artL / _dnL / _txtL / _iconsL) ngoài cụm.
        // Nét vẽ giờ là MỘT DrawNode mỗi cụm (cụm bung / trượt thì nét đi theo),
        // dựng lại cùng _buildUI chứ không bao giờ mỗi khung hình.
        this._root = new cc.Node();
        this.addChild(this._root, 1);
        // Hạt lấp lánh / sao chổi nền trời: DƯỚI khung ảnh (chỉ lộ ở chỗ trống),
        // dựng MỘT lần (_ambient) nên mua booster dựng lại sảnh không làm chúng giật.
        this._amb = new cc.Node();
        this._root.addChild(this._amb, 0);
        this._art = this._artL = new cc.Node();      // khung / nút bằng ảnh
        this._root.addChild(this._artL, 1);
        this._dnL = new cc.Node();                    // nét chia trong bảng thành tích (DrawNode theo cụm)
        this._root.addChild(this._dnL, 2);
        this._dn = null;
        this._txt = this._txtL = new cc.Node();
        this._root.addChild(this._txtL, 3);
        this._icons = this._iconsL = new cc.Node();
        this._root.addChild(this._iconsL, 4);
        // Loé / chùm sao / lấp lánh nằm TRÊN mọi thứ của sảnh (quanh logo, ví).
        this._ambTop = new cc.Node();
        this._root.addChild(this._ambTop, 5);

        BrickQuestSoundEngine.init();

        // Số kim cương ĐANG HIỆN trên ví, tách khỏi BQProfile.gems(). Lý do ở
        // _flyGems: lúc nhận thưởng con số phải đứng yên cho tới khi bầy đá quý
        // bay tới nơi rồi mới nhảy.
        this._gemShown = BQProfile.gems();

        // Hai bộ ảnh, hai lần preload: BQAssets là gạch/bóng, BQUi là chrome. Vẽ
        // sảnh khi mới có một nửa thì nửa kia hiện ra muộn vài khung hình, thấy rõ.
        var self = this;
        BQAssets.preload(function () {
            BQUi.preload(function () {
                // Hai lần nạp nối tiếp mất vài trăm mili giây, và trong quãng đó
                // người chơi bấm back về danh sách game được — cảnh bị thay,
                // layer này rời cây node, nhưng callback vẫn ôm `self`. Dựng UI
                // lên một layer đã chết là đụng vào sprite native đã thả.
                //
                // CHỈ xét `_dead`, TUYỆT ĐỐI không xét thêm getParent(). Ảnh đã nằm
                // trong cache (lần thứ hai vào sảnh) thì cả hai preload gọi lại
                // callback NGAY trong lòng ctor — lúc đó Controller còn chưa kịp
                // addChild layer này, getParent() là null, và thêm điều kiện đó vào
                // là sảnh câm lặng không vẽ gì. Sảnh trắng trơn sau khi thoát ván
                // ra là lỗi tệ hơn hẳn cái nó định phòng.
                if (self._dead) return;
                // Nền sảnh SPACE (một hành tinh góc phải trên), phủ kín màn, neo giữa.
                var bg = new cc.Sprite(BQUi.BGL);
                var bcs = bg.getContentSize();
                bg.setScale(Math.max(self._W / bcs.width, self._H0 / bcs.height));
                bg.setPosition(self._W / 2, self._H0 / 2);
                self.addChild(bg, -10);
                self._ready = true;
                self._introPending = true;     // lần dựng ĐẦU sau khi mở sảnh: các cụm hiện lần lượt
                self._buildUI();
                self._ambient();
                // Điểm danh tự bật SAU khi sảnh vào xong (BQ_FX_UI.dailyAt): bật
                // cùng lúc thì lớp phủ tối che mất cả cú vào sảnh. scheduleOnce
                // gọi trong lòng ctor vẫn đúng: node chưa chạy thì bộ hẹn giờ chờ
                // tới onEnter. Rời sảnh trước lúc đó thì hẹn giờ chết theo layer;
                // đang mở LEAVE GAME? thì thôi (dải DAILY vẫn là cửa mở lại).
                if (BQProfile.dailyStatus().canClaim) {
                    self.scheduleOnce(function () {
                        if (self._dead || self._leaveDlg || self._leaveOut) return;
                        if (!BQProfile.dailyStatus().canClaim) return;
                        self._openDaily();
                    }, BQ_FX_UI.dailyAt);
                }
            });
        });

        this._initTouch();
        this._initKeyBack();
        // Cú bò số kim cương chạy nhờ update (xem _tickGemRoll): nhãn là ccui.Text,
        // giá trị cần đổi là CHUỖI, không có cc.Action nào nội suy chuỗi được.
        this.scheduleUpdate();
        return true;
    },

    /**
     * ═══ SẢNH KHÔNG CÓ BANNER — chủ dự án quyết, đừng gắn lại ═══
     *
     * Phải GỌI HẲN hideBanner chứ không phải chỉ bỏ dòng attachBanner đi: banner
     * là một View của Android sống ngoài cocos, và CasualAds.detachBanner chỉ gỡ
     * cái listener báo chiều cao chứ KHÔNG ẩn View. Không có dòng dưới đây thì
     * banner của MÀN CHƠI (giờ neo ĐÁY) nằm lại nguyên trên màn sảnh và đè đúng
     * vào quầy booster ở đáy — chỗ vừa được vẽ lại cho dễ nhìn.
     *
     * hideBanner() cũng xoá luôn chiều cao đang nhớ, nên lần vào ván sau
     * _boot đọc lại từ 0 rồi mới nhận số thật; không nhánh nào ăn phải số cũ.
     *
     * Không còn biến _bannerH nào ở sảnh: _H == _H0, cả sảnh dùng trọn chiều
     * cao màn, và không có nhánh nào phải dựng lại UI vì quảng cáo.
     */
    onEnter: function () {
        this._super();
        try {
            if (typeof MyGameAds !== 'undefined') {
                MyGameAds.getInstance().hideBanner();
            }
        } catch (ex) {
            cc.log('BQ lobby: khong an duoc banner - ' + ex);
        }
        BrickQuestSoundEngine.music(0.38);   // nhạc nền khẽ ở sảnh, vào ván thì to lên (cùng bài, không phát lại)
    },

    onExit: function () {
        // Cắm mốc "layer này chết rồi" cho các callback nạp ảnh còn đang treo.
        this._dead = true;
        this._gemRoll = null;
        this._super();
    },

    update: function (dt) {
        if (this._dead) return;
        if (this._gemRoll) this._tickGemRoll(dt);
    },

    _buildUI: function () {
        var W = this._W, H = this._H;
        if (!this._ready || this._dead) return;
        // Con trỏ lớp về lớp gốc trước khi dọn (một cụm dở dang vì ngoại lệ không được kéo theo lần dựng sau).
        this._grpEnd();
        this._artL.removeAllChildren();
        this._dnL.removeAllChildren();
        this._txtL.removeAllChildren();
        this._iconsL.removeAllChildren();
        this._dn0 = new cc.DrawNode();
        this._dnL.addChild(this._dn0);
        this._dn = this._dn0;
        this._hit = [];
        this._grps = [];
        this._ill = null;

        // Cú vào (các cụm hiện lần lượt, BQ_FX_UI.grp) CHỈ ở lần dựng đầu sau khi mở sảnh. Mua booster / nhận
        // điểm danh dựng lại sảnh thì mọi thứ hiện đứng sẵn — người chơi vừa bấm, không phải xem lại cả màn bay vào.
        var intro = !!this._introPending;
        this._introPending = false;
        var F = BQ_FX_UI, self = this;
        // lúc cụm ở `slot` bung xong (vòng lặp của cụm bắt đầu từ đây); không có cú vào thì 0
        var done = function (slot) { return intro ? slot * F.grpGap + F.grpT : 0; };

        // Ví bám số thật, TRỪ khi đang có bầy đá quý trên đường bay: lúc đó số
        // phải đứng yên chờ chúng tới (xem _gemLand).
        this._gemRoll = null;
        if (!this._gemPending) this._gemShown = BQProfile.gems();

        // ══ KHỔ: mockup anh duyệt là 500 x 889 đv (9:16) ══════════════════
        // Máy thấp hơn thì co cả _root; máy cao hơn thì phần dư chia 40% lên
        // trên / 60% xuống dưới, riêng thanh trên cùng (BACK + ví) ghim sát đỉnh.
        var V = BQ_LOBBY_V;
        var k = Math.min(1, H / V, W / 500);
        var ox = (W - 500 * k) / 2;
        var extra = H - V * k;
        var oy = extra * 0.6;
        this._root.setScale(k);
        this._root.setPosition(ox, oy);
        this._rk = k; this._rox = ox; this._roy = oy;
        var P = extra * 0.4 / k;                     // dời thêm cho thanh trên cùng
        this._topP = P;
        var T = function (yTop) { return V - yTop; };

        // ══ thanh trên: BACK (ảnh in sẵn chữ) + ví kim cương ════════════
        // Cụm dẫn đầu (slot 0): BACK bật ra, ví trượt vào từ mép phải.
        var by = T(36) + P;
        // bản một game trên iOS không được rời game: không vẽ BACK, không vùng chạm (phím back cứng giữ nguyên) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            var back = BQUi.spH('back', 32);
            var bw = back.getContentSize().width * back.getScale();
            this._grpBegin(46 + bw / 2, by, 'pop', 0);
            back.setAnchorPoint(cc.p(0, 0.5));
            back.setPosition(46, by);
            this._art.addChild(back, 0);
            this._grpEnd();
            this._hit.push({ x: 40, y: by - 22, w: bw + 12, h: 44, act: 'back' });
        }

        var chip = BQUi.spH('gemchip', 32);
        var cw = chip.getContentSize().width * chip.getScale();
        this._grpBegin(454 - cw / 2, by, 'right', 0);
        chip.setAnchorPoint(cc.p(1, 0.5));
        chip.setPosition(454, by);
        this._art.addChild(chip, 0);
        var lx = 454 - cw * 0.40;
        var wLbl = this._label('' + this._gemShown, lx, by, 16, BQ_C.white);
        this._grpEnd();
        this._gemLbl = wLbl;
        var gx = 454 - cw * 0.77;
        this._gemIcon = cc.p(ox + gx * k, oy + by * k);
        this._wallet = [
            { n: chip, x: 454, y: by },
            { n: wLbl, x: lx,  y: by }
        ];
        this._gemSpot = cc.p(gx, by);               // chỗ viên đá in trên ví (toạ độ ảo) — lấp lánh nhẹ
        // MỞ sảnh: ví đếm từ 0 lên số thật khi vừa trượt vào (bò bằng _rollGemTo như lúc nhận thưởng, nảy chốt ở cuối).
        if (intro && !this._gemPending && BQProfile.gems() > 0) {
            this._gemShown = 0;
            wLbl.setString('0');
            wLbl.runAction(cc.sequence(cc.delayTime(F.walletAt), cc.callFunc(function () {
                if (self._dead || self._gemPending || self._gemLbl !== wLbl) return;
                self._rollGemTo(BQProfile.gems());
            })));
        }

        // ══ logo + khẩu hiệu ═════════════════════════════════════════════
        // Logo RƠI từ trên xuống nảy nhẹ; chạm chỗ thì nhún + loé (bản cộng màu của chính logo) + vòng sóng + chùm
        // sao. Sau đó trôi lên xuống rất khẽ, cứ logoFlashGap giây loé lại một lần.
        var lgx = 250, lgy = T(101);
        var gr = this._grpBegin(lgx, lgy, 'drop', 1);
        var logo = BQUi.spW('logo', 341);
        logo.setPosition(lgx, lgy);
        this._art.addChild(logo, 0);
        this._grpEnd();
        var ls = logo.getScale(), lw = 341, lh = logo.getContentSize().height * ls;
        var flash = BQWow.flashOf(logo, 'logo');
        BQWow.flashLoop(flash, F.logoFlashGap, done(1));
        logo.runAction(cc.sequence(cc.delayTime(done(1) + 0.3), cc.callFunc(function () {
            logo.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(1.6, cc.p(0, 4)).easing(cc.easeSineInOut()),
                cc.moveBy(1.6, cc.p(0, -4)).easing(cc.easeSineInOut()))));
        })));
        this._logoBox = [lgx - lw * 0.46, lgy - lh * 0.42, lw * 0.92, lh * 0.84];
        gr.land = function () {
            if (self._dead) return;
            logo.runAction(cc.sequence(
                cc.scaleTo(0.06, ls * 1.06, ls * 0.9),
                cc.scaleTo(0.08, ls * 0.98, ls * 1.04),
                cc.scaleTo(0.08, ls, ls)));
            BQWow.flash(flash, 0);
            BQWow.ringFlash(self._ambTop, lgx, lgy, lw * 1.1, lh * 2.4, 0, cc.color(150, 220, 255));
            BQWow.sparkBurst(self._ambTop, lgx, lgy, F.burstN, lw * 0.62, lh * 1.25, F.sparkSize, 0.02,
                             cc.color(255, 236, 170));
        };

        this._grpBegin(250, T(141), 'pop', 2);
        this._label('BREAK  -  BOUNCE  -  SURVIVE', 250, T(141), 11, BQ_C.mute);
        this._grpEnd();

        // ══ bảng thành tích: BEST / LAST RUN + bốn số bền (task #225) ════
        var cr = BQProfile.career();
        // Kỷ lục lấy SỐ LỚN HƠN giữa khoá chính và bản đi cùng ví: hai nguồn đo
        // cùng một thứ nên max() luôn đúng, kỷ lục không tự tụt về 0.
        var best = Math.max(this._loadBest(), cr.bestScore);
        var career = this._loadCareer();
        gr = this._grpBegin(250, T(268) + 55, 'pop', 3);
        this._statPanel(59, T(268), 382, 110, best, career, cr, gr);
        this._grpEnd();

        // Luật của chế độ nói thẳng trên màn: số còn, ván làm lại.
        this._grpBegin(250, T(282), 'pop', 4);
        this._label('ENDLESS RUN - EVERY GAME STARTS OVER, ONLY RECORDS CARRY ON',
                    250, T(282), 9, BQ_C.dim);
        this._grpEnd();

        // ══ dải điểm danh — chỉ hiện khi CÒN NHẬN ĐƯỢC ══════════════════
        // Popup tự bật lúc vào sảnh, nhưng đóng nhầm thì dải này là cửa mở lại.
        // Có dải thì khung xem trước nhường chỗ (thấp đi 52 đv).
        var vTop = 295;
        var dst = BQProfile.dailyStatus();
        if (dst.canClaim) {
            this._grpBegin(250, T(340) + 22, 'left', 4);
            this._dailyStrip(44, T(340), 412, 44, dst, done(4));
            this._grpEnd();
            vTop = 348;
        }

        // ══ khung xem trước (cửa sổ phi thuyền) + mẩu sân thật ══════════
        var vh = 469 - vTop;
        this._grpBegin(250, T(469) + vh / 2, 'rise', 5);
        var vp = BQUi.nine('viewport', 412, vh, 0.4, BQ_ART.viewport);
        vp.setAnchorPoint(cc.p(0, 0));
        vp.setPosition(44, T(469));
        this._art.addChild(vp, 1);
        this._dn.drawSolidRect(cc.p(52, T(469) + 8), cc.p(448, T(vTop) - 8), cc.color(4, 8, 30, 90));
        this._illustration(62, T(469) + 10, 376, vh - 20);
        this._grpEnd();
        this._illLoop(intro, done(5));

        // ══ PLAY (ảnh in sẵn chữ) + dòng cách tính điểm (task #352) ══════
        // Bung vào rồi "thở" (cả ảnh lẫn dòng chữ, cùng tâm nút) + vệt sáng quét qua lòng nút.
        var play = BQUi.spW('play', 408);
        var ph = play.getContentSize().height * play.getScale();
        gr = this._grpBegin(250, T(529), 'pop', 6);
        play.setPosition(250, T(529));
        this._art.addChild(play, 2);
        this._label('ENDLESS  -  10 / BRICK  +  COMBO & TURN BONUS', 250, T(529) - ph * 0.27,
                    10, BQ_C.white);
        this._grpEnd();
        this._hit.push({ x: 46, y: T(529) - ph / 2, w: 408, h: ph, act: 'play' });
        BQWow.breathe(gr.nodes[0], done(6));
        BQWow.breathe(gr.nodes[2], done(6));
        BQWow.shine(gr.nodes[0], 250, T(529) + ph * 0.04, 396, ph * 0.8, done(6) + 0.5, 3, 0.42);

        // ══ quầy booster (task #351: ba hàng ngang) ══════════════════════
        this._shopRow(44, 412, T(594), [610, 677, 744], T);

        this._grpEnd();
        if (intro) this._playIntro();
    },

    /**
     * Mở một CỤM của sảnh quanh tâm (cx, cy) (đv ảo): mỗi lớp (_art / _dn / _txt / _icons) có một node cụm phủ
     * khổ mockup, mỏ neo đặt đúng (cx, cy) — con đặt toạ độ y như cũ mà cả cụm co / dời quanh tâm đó. Trong lúc dựng
     * cụm, các hàm vẽ cũ (this._art.addChild, _label, this._dn.draw...) rơi vào cụm mà không phải sửa gì.
     * `kind` = kiểu vào (BQ_FX_UI.grp), `slot` = thứ tự hiện. Trả { nodes: [art, dn, txt, icons], land }.
     */
    _grpBegin: function (cx, cy, kind, slot) {
        var V = BQ_LOBBY_V, gr = { kind: kind, slot: slot, nodes: [], land: null, counts: [] };
        gr.nodes.push(BQWow.group(this._artL, cx, cy, 500, V));
        var dg = BQWow.group(this._dnL, cx, cy, 500, V), dn = new cc.DrawNode();
        dg.addChild(dn);
        gr.nodes.push(dg);
        gr.nodes.push(BQWow.group(this._txtL, cx, cy, 500, V));
        gr.nodes.push(BQWow.group(this._iconsL, cx, cy, 500, V));
        this._art = gr.nodes[0];
        this._dn = dn;
        this._txt = gr.nodes[2];
        this._icons = gr.nodes[3];
        this._grps.push(gr);
        return gr;
    },

    _grpEnd: function () {
        this._art = this._artL;
        this._dn = this._dn0 || null;
        this._txt = this._txtL;
        this._icons = this._iconsL;
    },

    /**
     * Cú vào sảnh: cụm slot 0 (BACK + ví) cùng nhịp đầu, các cụm sau cách nhau grpGap (cả màn ~0,9 s). Vùng chạm
     * (_hit) tính theo toạ độ CUỐI nên bấm được ngay từ khung đầu, không có cửa sổ điếc nào.
     */
    _playIntro: function () {
        var F = BQ_FX_UI, gs = this._grps || [];
        for (var i = 0; i < gs.length; i++) {
            var gr = gs[i], at = gr.slot * F.grpGap;
            BQWow.grpIn(gr.nodes, gr.kind, at, gr.land);
            for (var c = 0; c < gr.counts.length; c++) {
                var q = gr.counts[c];
                BQWow.countUp(q.lbl, 0, q.to, F.countT, at + F.grpT * 0.5);
            }
        }
    },

    /**
     * Nền trời sống (dựng MỘT lần sau lần dựng sảnh đầu): hạt sao lấp lánh rải khắp nền (dưới khung ảnh nên chỉ lộ ở
     * chỗ trống), lấp lánh quanh logo + viên đá trên ví (trên cùng), và thỉnh thoảng một sao chổi vạch ngang trời.
     */
    _ambient: function () {
        if (this._ambOn || this._dead) return;
        this._ambOn = true;
        var F = BQ_FX_UI, k = this._rk || 1;
        var x0 = -(this._rox || 0) / k, y0 = -(this._roy || 0) / k;
        var vw = this._W / k, vh = this._H0 / k;
        var star = [cc.color(255, 255, 255), cc.color(150, 225, 255), cc.color(255, 225, 150)];
        BQWow.sparkleZone(this._amb, [[x0, y0, vw, vh]], F.twkAt, F.twkGap * 0.8, F.twkSize * 0.75, star, 0);
        if (this._logoBox) {
            BQWow.sparkleZone(this._ambTop, [this._logoBox], F.twkAt + 0.4, F.twkGap * 1.3, F.twkSize,
                              [cc.color(255, 240, 190), cc.color(255, 255, 255)], 0);
        }
        if (this._gemSpot) {
            var g = this._gemSpot;
            BQWow.sparkleZone(this._ambTop, [[g.x - 9, g.y - 9, 18, 18]], F.twkAt + 1.1, 2.4, F.twkSize * 0.8,
                              [cc.color(200, 240, 255)], 0);
        }
        // Sao chổi: bóng sao + vệt của chính ván chơi, bay chéo xuống từ mép phải nửa trên màn.
        var self = this, host = new cc.Node();
        this._amb.addChild(host, 1);
        var comet = function () {
            if (self._dead) return;
            // dải trời trống quanh logo (từ đỉnh màn xuống tới mép trên bảng thành tích), dốc xuống về bên trái
            var sy = BQ_LOBBY_V - 110 + Math.random() * (110 + (self._topP || 0));
            var ex = x0 - 60, ey = sy - 90 - Math.random() * 70;
            var sx = x0 + vw + 60;
            var ball = BQAssets.makeBall(4);
            ball.setScale(ball.getScale() * 0.75);
            var tr = BQAssets.makeFx('trail');
            tr.setBlendFunc(cc.SRC_ALPHA, cc.ONE_MINUS_SRC_ALPHA);
            tr.setAnchorPoint(cc.p(0.94, 0.5));
            tr.setScaleX(BQ_TRAIL_LEN * 1.5 / ball.getScale() / tr.getContentSize().width);
            tr.setScaleY(BQ_TRAIL_THICK * 0.8 / ball.getScale() / tr.getContentSize().height);
            tr.setPosition(ball.getContentSize().width / 2, ball.getContentSize().height / 2);
            tr.setColor(BQ_BALL_TRAIL[4]);
            ball.addChild(tr, -1);
            ball.setCascadeOpacityEnabled(true);
            ball.setRotation(-Math.atan2(ey - sy, ex - sx) * 57.29578);
            ball.setPosition(sx, sy);
            ball.setOpacity(0);
            host.addChild(ball, 0);
            ball.runAction(cc.sequence(
                cc.spawn(cc.moveTo(F.cometT, cc.p(ex, ey)),
                         cc.sequence(cc.fadeTo(F.cometT * 0.2, 190), cc.delayTime(F.cometT * 0.55),
                                     cc.fadeTo(F.cometT * 0.25, 0))),
                cc.removeSelf()));
        };
        host.runAction(cc.sequence(cc.delayTime(1.6), cc.callFunc(function () {
            comet();
            host.runAction(cc.repeatForever(cc.sequence(cc.delayTime(F.cometGap), cc.callFunc(comet))));
        })));
    },

    /**
     * Bảng thành tích: hai ô BEST SCORE / LAST RUN ở hàng trên, bốn số bền
     * RUNS / BEST TURN / CHAPTER / BRICKS (đọc từ BQProfile) ở hàng dưới, trong
     * MỘT khung kính, nét chia mảnh cyan như mockup. Không bấm được.
     * `gr` = cụm đang dựng: lúc mở sảnh sáu con số đếm từ 0 lên khi bảng vừa bung (_playIntro).
     */
    _statPanel: function (x, y, w, h, best, career, cr, gr) {
        var pn = BQUi.panel(w, h);
        pn.setAnchorPoint(cc.p(0, 0));
        pn.setPosition(x, y);
        this._art.addChild(pn, 0);

        var top = y + h, mid = y + h * 0.50;
        var line = cc.color(90, 200, 255, 110);
        this._dn.drawSegment(cc.p(x + 16, mid), cc.p(x + w - 16, mid), 0.6, line);
        this._dn.drawSegment(cc.p(x + w / 2, mid + 8), cc.p(x + w / 2, top - 10), 0.6, line);
        for (var i = 1; i < 4; i++) {
            this._dn.drawSegment(cc.p(x + w * i / 4, y + 10), cc.p(x + w * i / 4, mid - 8), 0.6, line);
        }

        var cnt = function (lbl, v) { if (gr && v > 0) gr.counts.push({ lbl: lbl, to: v }); };
        this._label('BEST SCORE', x + w / 4, top - 17, 10, BQ_C.mute);
        cnt(this._label('' + best, x + w / 4, top - 38, 22, BQ_C.white), best);
        this._label('LAST RUN', x + w * 3 / 4, top - 17, 10, BQ_C.mute);
        var last = this._label(career.last > 0 ? ('' + career.last) : '-', x + w * 3 / 4, top - 38, 22, BQ_C.white);
        if (career.last > 0) cnt(last, career.last);

        var caps = ['RUNS', 'BEST TURN', 'CHAPTER', 'BRICKS'];
        var nums = [cr.runs, cr.bestTurn, cr.bestChapter, cr.bricks];
        for (var j = 0; j < 4; j++) {
            var cx = x + w * (j + 0.5) / 4;
            this._label(caps[j], cx, mid - 14, 9, BQ_C.mute);
            cnt(this._label('' + nums[j], cx, mid - 34, 19, BQ_C.white), nums[j]);
        }
    },

    /**
     * Dải điểm danh trọn bề rộng (task #351): chấm báo + chữ ở trái, phần
     * thưởng ở phải, cả dải là chỗ bấm. Khung là thanh kính của hàng booster.
     * Chấm đỏ đập nhịp (BQ_FX_UI.dot) từ lúc dải vào xong (`at` giây).
     */
    _dailyStrip: function (x, y, w, h, st, at) {
        var fr = BQUi.row(w, h);
        fr.setAnchorPoint(cc.p(0, 0));
        fr.setPosition(x, y);
        this._art.addChild(fr, 0);
        var mid = y + h / 2;

        var dot = BQUi.dot(12);
        dot.setPosition(cc.p(x + 24, mid));
        this._icons.addChild(dot);
        var F = BQ_FX_UI, ds = dot.getScale();
        dot.runAction(cc.sequence(cc.delayTime(at || 0), cc.callFunc(function () {
            dot.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(F.dotT, ds * F.dotK).easing(cc.easeSineInOut()),
                cc.scaleTo(F.dotT, ds).easing(cc.easeSineInOut()))));
        })));

        this._label('DAILY CHECK-IN READY', x + 38, mid + 8, 13, BQ_C.gold, 0);
        this._label('DAY ' + st.day + '  -  STREAK ' + st.streak, x + 38, mid - 10, 9, BQ_C.mute, 0);
        this._icons.addChild(BQUi.gemLabel('+' + st.reward, BQ_FONT, 16, x + w - 58, mid, BQ_C.gold));
        // phần thưởng lấp lánh nhẹ (mời bấm)
        BQWow.sparkleZone(this._icons, [[x + w - 92, mid - 12, 26, 24]], (at || 0) + 0.3, 1.3, 18,
                          [cc.color(200, 240, 255)], 1);

        this._hit.push({ x: x, y: y, w: w, h: h, act: 'daily' });
    },

    /**
     * Mẩu sân THẬT trong khung xem trước (x, y, w, h là lòng khung, đv ảo):
     * hàng gạch số máu thật (tam giác hai đầu đổ mái ra ngoài), bệ phóng vòng
     * cổng, đường ngắm sao nảy MỘT lần vách phải rồi cắm vào tường, và một quả
     * bóng sao đang bay kéo vệt sao chổi — đúng những thứ trong bàn.
     *
     * Vẽ MỘT lần vào _icons rồi thôi, không có gì chạy mỗi khung. Gạch / sao ngắm / bệ / bóng được ghi vào
     * this._ill để _illLoop thêm chuyển động (action, không vẽ lại gì).
     * setBlockWidth là trạng thái chung của BQAssets, nhưng lớp game gọi lại nó
     * mỗi lần vào bàn nên đặt ở đây không ảnh hưởng ván.
     */
    _illustration: function (x, y, w, h) {
        var cell = Math.min(60, Math.floor(h * 0.42), Math.floor((w - 20) / 5));
        if (cell < 22) return;

        BQAssets.setBlockWidth(cell);
        var wall = [
            { sh: 'br', hp: 8  },
            { sh: '',   hp: 24 },
            { sh: '',   hp: 40 },
            { sh: '',   hp: 16 },
            { sh: 'bl', hp: 8  }
        ];
        var step = cell + 4;
        var cxm = x + w / 2;
        var cy = y + h - cell / 2 - 6;
        var left = x + 4, right = x + w - 4;
        var ill = this._ill = { bricks: [], stars: [], ring: null, ball: null, dir: null };

        try {
            var fs = Math.max(15, Math.round(cell * 0.40));
            for (var i = 0; i < wall.length; i++) {
                var b = wall[i];
                var tier = bqHpColor(b.hp);
                var sp = b.sh ? BQAssets.makeTri(b.sh, tier) : BQAssets.makeSquare(tier);
                sp.setPosition(cxm + (i - 2) * step, cy);
                this._icons.addChild(sp);
                this._brickLabel(sp, b.hp, b.sh, fs);
                ill.bricks.push(sp);
            }

            // Bệ phóng ở đáy, lệch phải; đường ngắm lên PHẢI tới vách, nảy lại
            // lên TRÁI cắm vào giữa tường gạch.
            var bx = cxm + step * 0.9, by = y + 20;
            var tx = cxm - step * 0.35, ty = cy - cell / 2 - 4;
            var dx1 = right - bx, dx2 = right - tx;
            var f = dx1 / (dx1 + dx2);
            var py = by + (ty - by) * f;
            var dy1 = py - by, dy2 = ty - py;
            var len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
            var len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);

            var ring = BQAssets.makePad(true);
            ring.setScale(ring.getScale() * 0.8);
            ring.setPosition(bx, by - 7);
            this._icons.addChild(ring);
            ill.ring = ring;
            var pad = BQAssets.makeBall(0);
            pad.setPosition(bx, by);
            this._icons.addChild(pad);

            for (var d = 24; d < len1 + len2 - 10; d += 20) {
                var px, pz, a, op;
                if (d <= len1) { a = d / len1; px = bx + dx1 * a; pz = by + dy1 * a; op = 230; }
                else { a = (d - len1) / len2; px = right - dx2 * a; pz = py + dy2 * a; op = 120; }
                var star = BQAssets.makeFx('spark');
                star.setScale(BQ_AIM_DOT * 0.75 / star.getContentSize().width);
                star.setColor(cc.color(110, 225, 255));
                star.setOpacity(op);
                star.setPosition(px, pz);
                this._icons.addChild(star);
                ill.stars.push(star);
            }

            // Quả bóng đang bay trên đoạn nảy, vệt sao chổi kéo sau lưng.
            var t2 = 0.45;
            var fx = right - dx2 * t2, fy = py + dy2 * t2;
            var fly = BQAssets.makeBall(4);
            fly.setPosition(fx, fy);
            var tr = BQAssets.makeFx('trail');
            tr.setBlendFunc(cc.SRC_ALPHA, cc.ONE_MINUS_SRC_ALPHA);
            tr.setAnchorPoint(cc.p(0.94, 0.5));
            tr.setScaleX(BQ_TRAIL_LEN / fly.getScale() / tr.getContentSize().width);
            tr.setScaleY(BQ_TRAIL_THICK / fly.getScale() / tr.getContentSize().height);
            tr.setPosition(fly.getContentSize().width / 2, fly.getContentSize().height / 2);
            tr.setColor(BQ_BALL_TRAIL[4]);
            fly.addChild(tr, -1);
            fly.setRotation(-Math.atan2(dy2, -dx2) * 57.29578);
            this._icons.addChild(fly);
            ill.ball = fly;
            ill.dir = cc.p(-dx2 / len2, dy2 / len2);
        } catch (ex) {
            cc.log('BQ lobby: khong ve duoc minh hoa - ' + ex);
        }
    },

    /**
     * Dán số máu lên mặt một viên gạch — chép đúng BrickQuestGameLayer._attachLabel:
     * nhãn là CON của sprite, co ngược 1/scale, tam giác thì đẩy chữ về GÓC VUÔNG.
     */
    _brickLabel: function (sp, hp, shape, size) {
        var cs = sp.getContentSize();
        var k  = sp.getScale();
        var lbl = new cc.LabelTTF('' + hp, BQ_FONT, size);
        lbl.setColor(cc.color(255, 255, 255));

        var ox = 0, oy = 0;
        if (shape) {
            ox = (shape === 'br' || shape === 'tr') ?  0.16 : -0.16;
            oy = (shape === 'tr' || shape === 'tl') ?  0.16 : -0.16;
        }
        lbl.setPosition(cs.width * (0.5 + ox), cs.height * (0.5 + oy));
        lbl.setScale(k > 0 ? 1 / k : 1);
        sp.addChild(lbl, 2);
        return lbl;
    },

    /**
     * Khung xem trước "sống" (anh 05/11): lúc mở sảnh năm viên gạch bung lần lượt khi khung vừa trồi lên (`intro`);
     * sau đó (từ giây `at`) đường ngắm sáng chạy từng sao từ bệ ra tới tường, vòng cổng bệ phóng sáng nhịp, quả bóng
     * sao lướt tới lui trên đường bay. Toàn action trên sprite đã có — không vẽ lại gì.
     */
    _illLoop: function (intro, at) {
        var ill = this._ill, F = BQ_FX_UI, i;
        if (!ill) return;
        if (intro) {
            for (i = 0; i < ill.bricks.length; i++) BQWow.popIn(ill.bricks[i], at - F.grpT * 0.4 + i * 0.05, 0.26, 0.3);
        }
        var n = ill.stars.length, period = n * F.chaseT + F.chaseRest;
        for (i = 0; i < n; i++) {
            (function (st, d) {
                var s = st.getScale(), op = st.getOpacity();
                st.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
                    st.runAction(cc.repeatForever(cc.sequence(
                        cc.spawn(cc.scaleTo(0.1, s * 1.7), cc.fadeTo(0.1, 255)),
                        cc.spawn(cc.scaleTo(0.3, s), cc.fadeTo(0.3, op)),
                        cc.delayTime(Math.max(0.1, period - 0.4)))));
                })));
            })(ill.stars[i], at + 0.2 + i * F.chaseT);
        }
        var ring = ill.ring;
        if (ring) {
            ring.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
                ring.runAction(cc.repeatForever(cc.sequence(
                    cc.fadeTo(0.7, 130).easing(cc.easeSineInOut()),
                    cc.fadeTo(0.7, 255).easing(cc.easeSineInOut()))));
            })));
        }
        var ball = ill.ball, dv = ill.dir;
        if (ball && dv) {
            ball.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
                ball.runAction(cc.repeatForever(cc.sequence(
                    cc.moveBy(0.9, cc.p(dv.x * 7, dv.y * 7)).easing(cc.easeSineInOut()),
                    cc.moveBy(0.9, cc.p(-dv.x * 7, -dv.y * 7)).easing(cc.easeSineInOut()))));
            })));
        }
    },

    /**
     * Quầy booster: dòng tiêu đề kẹp giữa hai nét sáng + ba HÀNG NGANG.
     * `tops` là mép trên từng hàng theo mockup (đv tính từ đỉnh), T đổi sang
     * toạ độ ảo. Thứ tự BQ_BOOSTERS (rẻ -> đắt) đọc từ trên xuống.
     */
    _shopRow: function (x, w, headY, tops, T) {
        // Tiêu đề quầy bung (slot 7), ba hàng trượt vào từ phải lần lượt (slot 8, 9, 10).
        this._grpBegin(x + w / 2, headY, 'pop', 7);
        var head = this._label('BOOSTERS  -  SPEND YOUR GEMS', x + w / 2, headY, 11, BQ_C.mute);
        var tw = head.getContentSize().width;
        var dl = BQUi.spW('divider', 92), dr = BQUi.spW('divider', 92);
        dl.setPosition(x + w / 2 - tw / 2 - 58, headY);
        dr.setPosition(x + w / 2 + tw / 2 + 58, headY);
        this._art.addChild(dl, 0);
        this._art.addChild(dr, 0);
        this._grpEnd();

        for (var i = 0; i < BQ_BOOSTERS.length && i < tops.length; i++) {
            var y = T(tops[i] + 59);
            var gr = this._grpBegin(x + w / 2, y + 59 / 2, 'right', 8 + i);
            this._boosterRow(BQ_BOOSTERS[i], x, y, w, 59);
            this._grpEnd();
            // Vừa mua món này: cả hàng nảy + chùm sao quanh icon (sảnh dựng lại không có cú vào nên đây là phản hồi).
            if (this._justBought === BQ_BOOSTERS[i].id) this._boughtPop(gr, x + 34, y + 59 / 2);
        }
        this._justBought = null;
    },

    /** Phản hồi mua booster thành công: các node của hàng `gr` nảy 0,86 -> 1, vòng sóng + chùm sao ở icon (cx, cy). */
    _boughtPop: function (gr, cx, cy) {
        var F = BQ_FX_UI;
        for (var j = 0; j < gr.nodes.length; j++) BQWow.popIn(gr.nodes[j], 0, 0.26, 0.86);
        BQWow.ringFlash(this._ambTop, cx, cy, 70, 70, 0, cc.color(150, 230, 255));
        BQWow.sparkBurst(this._ambTop, cx, cy, 7, 70, 50, F.sparkSize * 0.8, 0.03, cc.color(220, 245, 255));
    },

    /**
     * Một hàng booster: icon tròn | tên + mô tả | (đang có) [chip giá].
     * CẢ HÀNG là vùng bấm. Thiếu kim cương thì _onButton giật ví — nói ra
     * "thiếu tiền" rõ hơn một cái nút chết.
     */
    _boosterRow: function (def, x, y, w, h) {
        var fr = BQUi.row(w, h);
        fr.setAnchorPoint(cc.p(0, 0));
        fr.setPosition(x, y);
        this._art.addChild(fr, 0);

        var have = BQProfile.propCount(def.id);
        var afford = BQProfile.gems() >= def.cost;
        var midY = y + h / 2;

        var ico = BQUi.spW(BQ_BOOSTER_ICON[def.id] || 'ic_ammo', 50);
        ico.setPosition(x + 34, midY);
        this._icons.addChild(ico);

        this._label(def.name, x + 68, midY + 9, 15, BQ_C.white, 0);
        this._label(def.note, x + 68, midY - 11, 9, BQ_C.mute, 0);

        var chip = BQUi.spH('price', 32);
        chip.setAnchorPoint(cc.p(1, 0.5));
        chip.setPosition(x + w - 12, midY);
        this._art.addChild(chip, 1);
        var cw = chip.getContentSize().width * chip.getScale();
        this._label('' + def.cost, x + w - 12 - cw * 0.38, midY, 16, afford ? BQ_C.white : BQ_C.off);

        if (have > 0) {
            this._label('x' + have, x + w - 22 - cw, midY, 13, BQ_C.green, 1);
        }

        this._hit.push({ x: x, y: y, w: w, h: h, act: 'buy:' + def.id });
    },

    _label: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, BQ_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },

    /** Kỷ lục ĐIỂM (không phải lượt — xem BQ_BEST_KEY trong Defs). */
    _loadBest: function () {
        try { var raw = cc.sys.localStorage.getItem(BQ_BEST_KEY); return raw ? (parseInt(raw, 10) || 0) : 0; }
        catch (ex) { return 0; }
    },

    /**
     * Đọc bảng thành tích mà GameLayer ghi (BQ_CAREER_KEY).
     *
     * Đọc chứ không ghi: sảnh không có quyền sửa con số của ván chơi. Hỏng dữ
     * liệu thì trả về bảng rỗng — sảnh hiện số 0 vẫn hơn là chết trắng.
     */
    _loadCareer: function () {
        var c = { games: 0, turns: 0, bricks: 0, picks: 0, last: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(BQ_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                for (var k in c) if (typeof o[k] === 'number') c[k] = o[k];
            }
        } catch (ex) {}
        return c;
    },

    // ── kim cương bay về ví (chép công thức của Galaxy Wing) ────────────

    /**
     * Bầy kim cương bung ra từ (fromX, fromY) rồi bay theo vòng cung về ô ví.
     *
     * Ba điểm bắt buộc phải giữ, chép nguyên của GalaxyWingLobby._flyCoins:
     *
     *  - NHỊP ĐỨNG LẠI (hold). Bay đi ngay từ khung hình đầu thì mắt còn đang ở
     *    chỗ ngón tay vừa bấm, nhìn lên chỉ kịp thấy vệt sáng đã ở góc màn.
     *
     *  - ĐUÔI MỜ. Mỗi viên là ba bản chồng nhau, hai bản mờ trễ pha. Nhưng hai bản
     *    mờ CHỈ hiện lúc đang bay: hiện cả trong lúc đứng chờ thì chúng nằm chồng
     *    đúng lên viên chính, thành một cục dày cộm sáng bất thường.
     *
     *  - SỐ TRÊN VÍ CHỈ NHẢY KHI ĐÁ BAY TỚI NƠI. _gemPending giữ cho _buildUI
     *    không đọc số thật; scheduleOnce hạ cờ đúng lúc viên đầu tiên chạm ví.
     */
    _flyGems: function (fromX, fromY, count) {
        if (this._dead) return;
        var self = this;
        var to = this._gemIcon || cc.p(this._W - 60, this._H - 40);
        var toX = to.x, toY = to.y;
        count = Math.max(1, Math.min(10, count || 6));
        var dur = 0.55, hold = 0.55, pop = 0.18;

        this._gemPending = true;
        this.scheduleOnce(function () { self._gemLand(); },
            (count - 1) * 0.05 + hold + dur * 0.72);

        for (var i = 0; i < count; i++) {
            (function (i) {
                var delay = i * 0.05;
                // Toả theo hình tròn chứ không rắc ngẫu nhiên trong một ô chữ nhật:
                // toả tròn nhìn ra "nổ tung ra từ chỗ vừa bấm".
                var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
                var rad = 26 + Math.random() * 16;
                var sx = fromX + Math.cos(ang) * rad;
                var sy = fromY + Math.sin(ang) * rad * 0.6;
                var ghosts = [
                    { op: 255, lag: 0.0 },
                    { op: 120, lag: 0.06 },
                    { op: 55,  lag: 0.12 }
                ];
                for (var g = 0; g < ghosts.length; g++) {
                    (function (gh, isMain) {
                        var c;
                        try { c = BQUi.gem(17); } catch (e) { return; }
                        c.setPosition(sx, sy);
                        self.addChild(c, 300);

                        var pre;
                        if (isMain) {
                            // BQUi.gem dùng setScale để co ảnh 63px về 17px, nên tỉ
                            // lệ gốc KHÁC 1 — phải nhân vào, không được gán thẳng
                            // cc.scaleTo(..., 1.25) như node thường.
                            var s0 = c.getScale();
                            c.setScale(s0 * 0.2);
                            c.setOpacity(gh.op);
                            pre = cc.sequence(
                                cc.delayTime(delay),
                                cc.scaleTo(pop * 0.6, s0 * 1.25).easing(cc.easeOut(2)),
                                cc.scaleTo(pop * 0.4, s0).easing(cc.easeBackOut()),
                                cc.delayTime(hold - pop)
                            );
                        } else {
                            c.setOpacity(0);
                            pre = cc.sequence(
                                cc.delayTime(delay + hold + gh.lag),
                                cc.callFunc(function () { c.setOpacity(gh.op); })
                            );
                        }

                        c.runAction(cc.sequence(
                            pre,
                            cc.spawn(
                                // Vòng cung: vọt lên rồi mới quặt vào ví. Đường thẳng
                                // nhìn ra như bị hút, đường cong nhìn ra như được ném.
                                cc.bezierTo(dur, [
                                    cc.p(sx + (toX - sx) * 0.25, sy + 90),
                                    cc.p(sx + (toX - sx) * 0.75, toY + 60),
                                    cc.p(toX, toY)
                                ]),
                                cc.sequence(cc.delayTime(dur * 0.6), cc.fadeOut(dur * 0.4))
                            ),
                            cc.removeSelf()
                        ));
                    })(ghosts[g], g === 0);
                }
            })(i);
        }
    },

    /** Đá quý đã tới ví: giật ô ví một cái rồi cho con số BÒ lên số mới. */
    _gemLand: function () {
        this._gemPending = false;
        if (this._dead) return;
        this._shakeWallet();
        this._rollGemTo(BQProfile.gems());
    },

    /**
     * Giật ô ví. Ba mảnh (pill, viên đá, số) giật CÙNG một đường nên nhìn ra là cả
     * ô bị nện chứ không phải ba thứ rung rời rạc.
     *
     * Dùng cho hai việc: nhận thưởng (ăn mừng) và mua hụt vì thiếu tiền (từ chối).
     * Cùng một cử động cho hai nghĩa trái ngược nghe có vẻ sai, nhưng cái nó nói
     * là "chú ý vào ví" — đúng chỗ cần nhìn trong cả hai trường hợp.
     *
     * Dịch bằng moveBy và tổng các bước đúng bằng không nên kết thúc là về đúng
     * chỗ cũ; _wallet còn giữ chỗ đứng gốc để kéo về khi cú giật này chen ngang
     * một cú giật trước còn dở.
     */
    _shakeWallet: function () {
        var parts = this._wallet;
        if (!parts || !parts.length) return;
        var steps = [[0, 6], [-5, -9], [6, 7], [-4, -5], [3, 1]];
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            if (!p.n || !p.n.getParent()) continue;
            p.n.stopAllActions();
            p.n.setPosition(p.x, p.y);
            var seq = [];
            for (var s = 0; s < steps.length; s++) {
                seq.push(cc.moveBy(s === 0 ? 0.04 : 0.05, cc.p(steps[s][0], steps[s][1])));
            }
            p.n.runAction(cc.sequence(seq));
        }
    },

    /**
     * Cho con số trên ví bò từ chỗ đang hiện tới `target`.
     *
     * Thời lượng bám theo lượng chênh nhưng chặn trong 0,35..0,9 giây: nhận 20 mà
     * bò đúng bằng thời gian nhận 2000 thì món nhỏ lê thê, còn bò theo đúng tỉ lệ
     * thì món to mất mấy giây — người chơi đã bấm sang màn khác.
     */
    _rollGemTo: function (target) {
        this._gemShown = Math.round(this._gemShown);
        if (!this._gemLbl || target === this._gemShown) {
            this._gemShown = target;
            this._gemRoll = null;
            if (this._gemLbl) this._gemLbl.setString('' + target);
            return;
        }
        var diff = Math.abs(target - this._gemShown);
        this._gemRoll = {
            from: this._gemShown, to: target, t: 0,
            dur: Math.max(0.35, Math.min(0.9, 0.30 + diff * 0.004))
        };
    },

    /** Một nhịp của cú bò số; gọi từ update. */
    _tickGemRoll: function (dt) {
        var r = this._gemRoll;
        if (!r) return;
        // Nhãn bị dựng lại (mua booster, đóng popup) thì bỏ cú bò: _buildUI đã in
        // số thật lên rồi, bò tiếp là kéo ngược con số về chỗ cũ.
        if (!this._gemLbl || !this._gemLbl.getParent()) { this._gemRoll = null; return; }
        r.t += dt;
        var k = Math.min(1, r.t / r.dur);
        // easeOut bậc hai: chạy vọt lúc đầu rồi thắng dần về đích. Chạy đều thì
        // đoạn cuối trông như treo máy.
        k = 1 - (1 - k) * (1 - k);
        this._gemShown = Math.round(r.from + (r.to - r.from) * k);
        this._gemLbl.setString('' + this._gemShown);
        if (r.t >= r.dur) {
            this._gemShown = r.to;
            this._gemLbl.setString('' + r.to);
            this._gemRoll = null;
            // Cái nảy chốt hạ, đặt Ở CUỐI cú bò chứ không ở đầu: nó là dấu chấm
            // câu "xong, đây là số của anh".
            this._gemLbl.stopAllActions();
            this._gemLbl.setScale(1);
            this._gemLbl.runAction(cc.sequence(
                cc.scaleTo(0.09, 1.30),
                cc.scaleTo(0.15, 1.0).easing(cc.easeBackOut())
            ));
        }
    },

    // ── chạm ────────────────────────────────────────────────────────────

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                var loc = touch.getLocation();
                // _hit ghi theo toạ độ ẢO của _root (mockup 500 x 889), đổi ngược.
                var k = self._rk || 1;
                var vx = (loc.x - (self._rox || 0)) / k, vy = (loc.y - (self._roy || 0)) / k;
                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (vx >= b.x && vx <= b.x + b.w &&
                        vy >= b.y && vy <= b.y + b.h) { self._onButton(b.act); return true; }
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
    },

    /**
     * ═══ PHÍM BACK CỨNG ═══
     *
     * Sảnh này trước đây chỉ có listener CHẠM, không có listener bàn phím, nên
     * phím back cứng bấm bao nhiêu lần cũng không ra được khỏi game — trong khi
     * nút BACK trên màn thì chạy tốt. Hai lối vào cùng một việc mà lệch nhau.
     *
     * Vì sao nó KHÔNG làm đóng app như trường hợp Animal Connect: BaseUI đăng ký
     * một listener bàn phím fixed-priority (BaseUI.initKeyBackListener) với
     * onKeyBackClicked() rỗng, và fixed-priority thì KHÔNG gắn theo node nên nó
     * sống xuyên qua mọi lần đổi scene. Cái listener mồ côi đó đỡ lấy phím back
     * rồi không làm gì. May, nhưng không phải thiết kế — đừng dựa vào nó.
     *
     * Gắn theo node (addListener(l, this)) để tự gỡ khi sảnh rời cây node.
     *
     * Popup điểm danh tự có listener riêng và gọi stopPropagation, mà node con thì
     * được phát sự kiện TRƯỚC node cha, nên đang mở popup thì phím back đóng popup
     * chứ không rơi xuống đây. Chốt isPaused() lo nốt trường hợp chính popup thoát
     * đang mở (_showExitPopup dừng director), khỏi chồng hai hộp thoại lên nhau.
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._dead || cc.director.isPaused()) return;
                if (self._leaveDlg) { self._closeLeave(); return; }
                self._showLeave();
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    /**
     * Popup LEAVE GAME? kiểu kính SPACE, thay _showExitPopup dùng chung (khối
     * DrawNode phẳng, lệch hẳn tông sảnh mới). Cùng hành vi: QUIT -> về danh
     * sách game (GameUtils.backToMainScene), KEEP PLAYING / chạm ngoài / back ->
     * đóng. Sảnh không có vòng chơi nên KHÔNG pause director — khỏi dính lại vụ
     * "LEAVE GAME? làm treo noti" của popup chung (và nhờ vậy lấp lánh / nút thở
     * của chính popup mới chạy được).
     *
     * Chuyển động (anh 05/11, BQ_FX_UI): nền mờ dần vào, khung + chữ + nút là con
     * của MỘT khối bung 0,55 -> 1,04 -> 1; tiêu đề đóng dấu, dòng phụ + hai nút bung
     * so le; KEEP PLAYING (đường an toàn) thở + vệt sáng; quầng vàng sau tiêu đề
     * sáng nhịp + sao lấp lánh quanh tiêu đề và bốn góc. Đóng = rút khối + nhạt nền
     * rồi mới gỡ; trong lúc rút popup vẫn nuốt chạm nhưng không nhận nút nữa.
     * Vùng chạm tính theo chỗ / cỡ CUỐI nên bấm được ngay từ khung đầu.
     */
    _showLeave: function () {
        if (this._leaveDlg || this._leaveOut || this._dead) return;
        var self = this, W = this._W, H = this._H0, F = BQ_FX_UI;
        var dlg = new cc.Node();
        this.addChild(dlg, 250);
        this._leaveDlg = dlg;

        var dim = new cc.DrawNode();
        dim.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(2, 4, 20, 200));
        dlg.addChild(dim, 0);

        var pw = Math.min(W - 24, 430), ph = 236;
        var px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
        // khối chung neo ở tâm khung: con giữ toạ độ màn y như cũ
        var box = BQWow.group(dlg, px + pw / 2, py + ph / 2, W, H, 1);
        dlg.__bqBox = box;
        dlg.__bqDim = dim;
        var pop = BQUi.popup(pw, ph);
        pop.setAnchorPoint(cc.p(0, 0));
        pop.setPosition(px, py);
        box.addChild(pop, 1);

        // Tiêu đề chữ vàng Exo 2 + bóng đổ tối (atlas không có ảnh chữ LEAVE GAME?).
        // Hai lớp chữ chung một node con để đóng dấu cùng nhau.
        var ty = py + ph - 52;
        var tn = BQWow.group(box, W / 2, ty, W, H, 3);
        var glow = BQWow.glowPulse(tn, W / 2, ty, pw * 0.72, 74, 40, 120, 0.9, cc.color(255, 200, 90), 0);
        var t0 = new ccui.Text('LEAVE GAME?', BQ_FONT_TITLE, 30);
        t0.setColor(cc.color(10, 14, 50));
        t0.setPosition(W / 2 + 1.5, ty - 2);
        tn.addChild(t0, 2);
        var t1 = new ccui.Text('LEAVE GAME?', BQ_FONT_TITLE, 30);
        t1.setColor(cc.color(255, 214, 100));
        t1.setPosition(W / 2, ty);
        tn.addChild(t1, 3);
        var sub = new ccui.Text('BACK TO THE GAME LIST', BQ_FONT, 14);
        sub.setColor(cc.color(215, 230, 255));
        sub.setPosition(W / 2, py + ph - 94);
        box.addChild(sub, 3);

        var bh = 58, by = py + 32, gap = 14;
        var yes = BQUi.spH('btn_quit', bh), no = BQUi.spH('btn_keep', bh);
        var yw = yes.getContentSize().width * yes.getScale();
        var nw = no.getContentSize().width * no.getScale();
        var sum = yw + gap + nw;
        if (sum > pw - 40) {
            var sk = (pw - 40) / sum;
            yes.setScale(yes.getScale() * sk);
            no.setScale(no.getScale() * sk);
            yw *= sk; nw *= sk; gap *= sk; bh *= sk;
            sum = pw - 40;
        }
        var yx = Math.round(W / 2 - sum / 2), nx = Math.round(yx + yw + gap);
        yes.setAnchorPoint(cc.p(0, 0));
        yes.setPosition(yx, by);
        box.addChild(yes, 2);
        // KEEP PLAYING trong node con neo ở tâm nút: thở quanh tâm, vệt sáng đi theo
        var nb = BQWow.group(box, nx + nw / 2, by + bh / 2, W, H, 2);
        no.setAnchorPoint(cc.p(0, 0));
        no.setPosition(nx, by);
        nb.addChild(no, 0);

        // ── chuyển động mở ──
        BQWow.boxIn(box, dim, 1);
        var t = BQWow.stampIn(tn, F.itemAt);
        BQWow.popIn(sub, F.itemAt + F.itemGap);
        BQWow.popIn(yes, F.itemAt + 2 * F.itemGap);
        t = BQWow.popIn(nb, F.itemAt + 3 * F.itemGap);
        BQWow.breathe(nb, t);
        BQWow.shine(nb, nx + nw / 2, by + bh / 2, nw * 0.94, bh * 0.8, t + 0.35, 2, 0.4);
        var c = 24;
        BQWow.sparkleZone(box, [[W / 2 - pw * 0.34, ty - 18, pw * 0.68, 36], [W / 2 - pw * 0.34, ty - 18, pw * 0.68, 36],
                                [px - c / 2, py + ph - c / 2, c, c], [px + pw - c / 2, py + ph - c / 2, c, c],
                                [px - c / 2, py - c / 2, c, c], [px + pw - c / 2, py - c / 2, c, c]],
                          F.popT1 + F.popT2, F.twkGap * 0.75, F.twkSize, [cc.color(255, 230, 160), cc.color(200, 240, 255)], 6);

        this._leaveTouch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t, ev) {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (self._leaveDlg !== dlg) return true;     // đang rút: nuốt chạm, không nhận nút
                var l = t.getLocation();
                if (l.y >= by && l.y <= by + bh && l.x >= yx && l.x <= yx + yw) {
                    self._closeLeave();
                    GameUtils.backToMainScene();
                } else if ((l.y >= by && l.y <= by + bh && l.x >= nx && l.x <= nx + nw) ||
                           l.x < px || l.x > px + pw || l.y < py || l.y > py + ph) {
                    self._closeLeave();
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._leaveTouch, dlg);
    },

    /**
     * Đóng LEAVE GAME?: rút khối + nhạt nền (BQ_FX_UI.outT) rồi mới gỡ. _leaveDlg buông NGAY (back / chạm lần nữa
     * không đóng hai lần); _leaveOut giữ popup đang rút để back cứng lúc đó không mở chồng popup mới.
     */
    _closeLeave: function () {
        var dlg = this._leaveDlg;
        this._leaveDlg = null;
        if (!dlg) return;
        var lt = this._leaveTouch, self = this;
        this._leaveTouch = null;
        this._leaveOut = dlg;
        var gone = function () {
            if (lt) cc.eventManager.removeListener(lt);
            if (self._leaveOut === dlg) self._leaveOut = null;
            if (dlg.getParent()) dlg.removeFromParent();
        };
        if (dlg.__bqBox) BQWow.boxOut(dlg.__bqBox, dlg.__bqDim, 1, gone);
        else gone();
    },

    /** Mở popup điểm danh (tự bật lúc vào sảnh, hoặc bấm dải DAILY). Không bao giờ mở chồng hai cái. */
    _openDaily: function () {
        if (this._dailyOn || this._dead) return;
        var self = this;
        this._dailyOn = new BrickQuestDaily(function () { self._dailyOn = null; self._buildUI(); });
        this.addChild(this._dailyOn, 200);
    },

    _onButton: function (act) {
        if (!act) return;
        if (act === 'play') { this._scene.startGame(); return; }
        if (act === 'back') { this._showLeave(); return; }
        if (act === 'daily') { this._openDaily(); return; }
        if (act.indexOf('buy:') === 0) {
            var id = act.slice(4);
            if (BQProfile.buyProp(id)) {
                Analytics.logEvent('bq_buy_prop', 'count');
                if (BrickQuestSoundEngine.playBest) BrickQuestSoundEngine.playBest();
                this._justBought = id;          // hàng vừa mua nảy + chùm sao khi dựng lại (_shopRow)
                this._buildUI();
            } else {
                // Thiếu kim cương. Giật ví thay vì im lặng: người chơi bấm mà không
                // có gì xảy ra sẽ nghĩ nút hỏng, chứ không nghĩ mình thiếu tiền.
                this._shakeWallet();
            }
            return;
        }
    }
});

/**
 * BrickQuestDaily — popup điểm danh, dựng theo đúng khuôn GalaxyWingDaily.
 *
 * BỐN THỨ CHỦ DỰ ÁN BẮT SỬA, GHI LẠI ĐỂ ĐỪNG AI RÚT GỌN VỀ NHƯ CŨ
 * ---------------------------------------------------------------
 *  - Ô mỗi ngày và nút CLAIM phải TO. Bản đầu ô cao 64, nút 175x46; rồi ô cao 88,
 *    nút 176x54. Bản này (task #350) bỏ hẳn dải bảy ô ngang: lưới 4+3, ô
 *    104x94 (ngày 7 rộng gấp đôi), nút 176x56, viền mọi khung mỏng đi một nửa
 *    qua BQUi.panelThin. Ô bé thì bảy ngày xếp thành một dải tem, không ra một
 *    phần thưởng — và ô hẹp thì viền 9-slice nuốt gần hết ruột.
 *  - Nút x2 phải mang ĐÚNG icon video mà Galaxy Wing dùng ở mọi nút WATCH AD
 *    (bq_ui_ad.png, chép nguyên từ res/GalaxyWing/ui_ad.png).
 *  - Nhận xong phần thưởng phải BAY vào ví của sảnh, và số trên ví chỉ nhảy khi
 *    nó tới nơi. Xem BrickQuestLobby._flyGems; ở đây chỉ cần nhớ chỗ viên đá của
 *    ô hôm nay và gọi sang sảnh TRƯỚC khi sảnh dựng lại.
 *  - Popup phải nảy vào chứ không hiện đứng sẵn (_open; anh 05/11 thêm: nội dung hiện so le,
 *    ô hôm nay sáng nhịp + vệt sáng, số thưởng đếm lên, đóng thì rút rồi mới gỡ).
 *
 * Bản này đổi đồng xu thành KIM CƯƠNG cho khớp ví mới (xem đầu file). Thang
 * thưởng giữ nguyên vì giá booster được dựng đúng theo thang cũ.
 */
var BrickQuestDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._hit = [];
        this._claimed = false;

        this._dn = new cc.DrawNode();   // CHỈ nền mờ, nằm dưới cùng
        this.addChild(this._dn, 1);
        // Khung + chữ + icon + nét neon là con của MỘT khối (_box) neo ở tâm màn: bung / rút cùng nhau. Nền mờ đứng
        // NGOÀI khối — nó là DrawNode phủ kín màn, co theo khối là hở bốn mép.
        this._box = BQWow.group(this, this._W / 2, this._H / 2, this._W, this._H, 2);
        this._art = this._artL = new cc.Node();
        this._box.addChild(this._artL, 2);
        this._txt = this._txtL = new cc.Node();
        this._box.addChild(this._txtL, 3);
        this._icons = this._iconsL = new cc.Node();
        this._box.addChild(this._iconsL, 4);
        // Nét neon để riêng, TRÊN _art: vẽ chung với nền mờ thì nó nằm dưới ảnh
        // nút và mất hút.
        this._neon = new cc.DrawNode();
        this._box.addChild(this._neon, 5);

        this._build();
        this._initTouch();
        return true;
    },

    _build: function () {
        var W = this._W, H = this._H;
        this._dn.clear();
        this._neon.clear();
        this._artL.removeAllChildren();
        this._txtL.removeAllChildren();
        this._iconsL.removeAllChildren();
        this._hit = [];
        this._items = [];                // thứ tự hiện so le sau cú bung (_open)
        this._today = null;
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(2, 4, 20, 205));

        // Bộ SPACE (mockup anh duyệt 01/11): khung kính popup, tiêu đề ảnh chữ vàng
        // DAILY CHECK-IN, lưới ô kính (ô hôm nay viền vàng, ô ngày 7 rộng gấp đôi),
        // hai nút ảnh: CLAIM xanh lá / x2 vàng có icon video in sẵn.
        var pw = Math.min(W - 16, 464), ph = 530;
        var px = (W - pw) / 2, py = (H - ph) / 2;
        var top = py + ph;
        var pop = BQUi.popup(pw, ph);
        pop.setAnchorPoint(cc.p(0, 0));
        pop.setPosition(cc.p(px, py));
        this._art.addChild(pop, 0);
        this._frameR = [px, py, pw, ph];

        var st = BQProfile.dailyStatus();
        var rewards = BQProfile.dailyRewards();
        var title = BQUi.spH('t_daily', 38);
        var tk = Math.min(1, (pw - 70) / (title.getContentSize().width * title.getScale()));
        title.setScale(title.getScale() * tk);
        title.setPosition(W / 2, top - 52);
        this._art.addChild(title, 2);
        this._items.push({ nodes: [title], stamp: true });
        this._titleR = [W / 2 - (pw - 70) * 0.45, top - 52 - 18, (pw - 70) * 0.9, 36];
        this._items.push({ nodes: [this._label('DAY ' + st.day + '   STREAK ' + st.streak, W / 2, top - 92, 14, BQ_C.white)] });

        // Lưới 4 + 3 ô, ô ngày 7 (phần thưởng to nhất) rộng gấp đôi.
        var pad = 24, gap = 10, cols = 4, cellH = 116;
        var cellW = Math.floor((pw - 2 * pad - (cols - 1) * gap) / cols);
        var gridW = cols * cellW + (cols - 1) * gap;
        var gx = px + Math.round((pw - gridW) / 2);
        var row1 = top - 116 - cellH;
        var row2 = row1 - gap - cellH;

        for (var i = 0; i < rewards.length; i++) {
            var cx, cy, cw = cellW;
            if (i < 4)      { cx = gx + i * (cellW + gap);       cy = row1; }
            else if (i < 6) { cx = gx + (i - 4) * (cellW + gap); cy = row2; }
            else            { cx = gx + 2 * (cellW + gap);       cy = row2;
                              cw = cellW * 2 + gap; }
            var g = this._grp(cx + cw / 2, cy + cellH / 2);
            this._dayCell(cx, cy, cw, cellH, i + 1, rewards[i], st.day);
            this._grpEnd();
            this._items.push({ nodes: g, gap: 0.045 });
            if (this._today && !this._today.nodes) this._today.nodes = g;
        }

        this._items.push({ nodes: [this._label('COME BACK TOMORROW OR THE STREAK', W / 2, row2 - 22, 11, BQ_C.mute),
                                   this._label('RESTARTS AT DAY 1', W / 2, row2 - 38, 11, BQ_C.mute)] });

        var reward = st.reward, bh = 64, by = py + 34;
        var canAd = false;
        try { canAd = MyGameAds.getInstance().isRewardedForRewardReady(); }
        catch (ex) { canAd = false; }

        var bw = Math.min(196, (pw - 2 * pad - 14) / 2);
        this._btn(W / 2 - 7 - bw, by, bw, bh, 'CLAIM +' + reward, 'claim1', 19, false, false);
        this._btn(W / 2 + 7, by, bw, bh, 'x2 +' + (reward * 2), 'claim2', 19, true, !canAd);

        // Chỗ báo "chưa có video" — ngay trên hai nút.
        this._hintLbl = this._label('', W / 2, by + bh + 12, 11, BQ_C.gold);

        this._open();
    },

    /** Cụm con quanh tâm (cx, cy) trong cả ba lớp ảnh / chữ / icon (xem BQWow.group). Trả [art, txt, icons]. */
    _grp: function (cx, cy) {
        var W = this._W, H = this._H;
        var g = [BQWow.group(this._artL, cx, cy, W, H), BQWow.group(this._txtL, cx, cy, W, H),
                 BQWow.group(this._iconsL, cx, cy, W, H)];
        this._art = g[0]; this._txt = g[1]; this._icons = g[2];
        return g;
    },

    _grpEnd: function () {
        this._art = this._artL; this._txt = this._txtL; this._icons = this._iconsL;
    },

    /**
     * Một ô ngày: ô kính (hôm nay: viền vàng phát sáng), "DAY n" trên đầu, viên
     * kim cương giữa, số thưởng dưới đáy. Ngày đã qua thay viên đá bằng dấu tích.
     * Ô hôm nay có thêm quầng vàng sau viên đá (sáng nhịp từ lúc _open), ghi vào this._today.
     */
    _dayCell: function (x, y, w, h, day, reward, todayDay) {
        var isToday = (day === todayDay), passed = (day < todayDay);

        var cell = BQUi.nine(isToday ? 'day_on' : 'day', w, h, 0.5);
        cell.setAnchorPoint(cc.p(0, 0));
        cell.setPosition(cc.p(x, y));
        this._art.addChild(cell, 0);

        var cxm = x + w / 2;
        this._label('DAY ' + day, cxm, y + h - 18, 12,
                    isToday ? BQ_C.gold : (passed ? BQ_C.off : BQ_C.white));

        if (passed) {
            var ck = BQUi.check(Math.min(44, Math.round(h * 0.38)));
            ck.setPosition(cc.p(cxm, y + h * 0.46));
            this._art.addChild(ck, 1);
            return;
        }

        var gemY = y + h * 0.50;
        var gs = Math.round(Math.min(w > 140 ? 64 : 50, h * 0.46));
        var glow = null;
        if (isToday) {
            glow = BQAssets.makeFx('glow');
            var gcs = glow.getContentSize();
            glow.setScale(gs * 1.9 / Math.max(1, gcs.width), gs * 1.9 / Math.max(1, gcs.height));
            glow.setColor(cc.color(255, 210, 110));
            glow.setPosition(cc.p(cxm, gemY));
            glow.setOpacity(0);
            this._art.addChild(glow, 1);
        }
        var g = BQUi.gem(gs);
        g.setPosition(cc.p(cxm, gemY));
        this._art.addChild(g, 1);
        var rl = this._label('' + reward, cxm, y + 17, (w > 140) ? 20 : 17, BQ_C.white);

        if (isToday) {
            this._todayGem = cc.p(cxm, gemY);
            this._today = { x: x, y: y, w: w, h: h, glow: glow, gem: g, lbl: rl, reward: reward, nodes: null };
        }
    },

    /**
     * Mở popup (anh 05/11 "mở popup chưa wow", BQ_FX_UI): nền mờ dần vào, cả khối bung 0,55 -> 1,04 -> 1; rồi tiêu
     * đề đóng dấu, dòng ngày, bảy ô, dòng nhắc, hai nút bung lần lượt. Ô hôm nay: quầng vàng sáng nhịp + cả ô thở +
     * vệt sáng quét + lấp lánh + số thưởng đếm lên. CLAIM (nút chính) thở + vệt sáng.
     *
     * Nuốt mọi cú chạm trong busyT đầu: ngón tay vừa bấm mở sảnh rất dễ chạm tiếp vào đúng chỗ nút CLAIM sắp bay
     * tới. Nút bấm được theo chỗ CUỐI ngay sau cửa sổ đó, kể cả khi còn đang bung.
     */
    _open: function () {
        if (this._opened) return;
        this._opened = true;
        var F = BQ_FX_UI, self = this;
        this._popBusy = true;
        this.scheduleOnce(function () { self._popBusy = false; }, F.busyT);

        BQWow.boxIn(this._box, this._dn, 1);
        var t = F.itemAt, i, j, end = 0;
        for (i = 0; i < this._items.length; i++) {
            var it = this._items[i];
            for (j = 0; j < it.nodes.length; j++) {
                end = it.stamp ? BQWow.stampIn(it.nodes[j], t) : BQWow.popIn(it.nodes[j], t);
            }
            if (it.after) it.after(end);
            t += (it.gap === undefined) ? F.itemGap : it.gap;
        }

        var d = this._today;
        if (d) {
            var ready = F.itemAt + 0.5;
            if (d.nodes) for (j = 0; j < d.nodes.length; j++) BQWow.breathe(d.nodes[j], ready + 0.3);
            if (d.glow) {
                d.glow.runAction(cc.sequence(cc.delayTime(ready - 0.2), cc.callFunc(function () {
                    d.glow.runAction(cc.repeatForever(cc.sequence(
                        cc.fadeTo(F.todayT, F.todayOp[1]).easing(cc.easeSineInOut()),
                        cc.fadeTo(F.todayT, F.todayOp[0]).easing(cc.easeSineInOut()))));
                })));
            }
            if (d.lbl) BQWow.countUp(d.lbl, 0, d.reward, F.countT, ready - 0.15);
            if (d.nodes) {
                BQWow.shine(d.nodes[0], d.x + d.w / 2, d.y + d.h / 2, d.w, d.h * 0.86, ready + 0.4, 3, 0.16);
                BQWow.sparkleZone(d.nodes[2], [[d.x + 8, d.y + 10, d.w - 16, d.h - 20]], ready, 0.55, 20,
                                  [cc.color(255, 230, 150), cc.color(255, 255, 255)], 2);
            }
        }
        // sao lấp lánh quanh tiêu đề
        if (this._titleR) {
            BQWow.sparkleZone(this._iconsL, [this._titleR], F.popT1 + F.popT2 + 0.2, F.twkGap, F.twkSize,
                              [cc.color(255, 230, 160), cc.color(255, 255, 255)], 9);
        }
    },

    _label: function (str, x, y, size, color) {
        var t = new ccui.Text(str, BQ_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },

    /**
     * Nút ảnh: CLAIM = btn_green trơn, x2 = btn_gold có icon video in sẵn ở đầu
     * trái (chữ dồn sang phải icon). Hết video thì nút x2 nhuộm tối + chữ xám —
     * vẫn bấm được, _onButton báo "NO VIDEO RIGHT NOW".
     * Mỗi nút là một cụm (ảnh + chữ cùng tâm nút) để bung / thở cùng nhau; CLAIM là nút chính (thở + vệt sáng).
     */
    _btn: function (x, y, w, h, label, act, size, isAd, dimmed) {
        var g = this._grp(x + w / 2, y + h / 2);
        var sp = BQUi.nine(isAd ? 'btn_gold' : 'btn_green', w, h, h / 96,
                           isAd ? [100, 30, 40, 30] : [40, 30, 40, 30]);
        sp.setAnchorPoint(cc.p(0, 0));
        sp.setPosition(cc.p(x, y));
        if (dimmed) sp.setColor(cc.color(120, 120, 130));
        this._art.addChild(sp, 1);
        var cx = isAd ? (x + w * 0.60) : (x + w / 2);
        this._label(label, cx, y + h / 2, size || 16, dimmed ? BQ_C.off : BQ_C.white);
        this._grpEnd();
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
        var main = (act === 'claim1');
        this._items.push({ nodes: g, after: main ? function (end) {
            BQWow.breathe(g[0], end);
            BQWow.breathe(g[1], end);
            BQWow.shine(g[0], x + w / 2, y + h / 2, w * 0.96, h * 0.78, end + 0.45, 3, 0.4);
        } : null });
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
                if (self._claimed || self._popBusy) return true;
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

        // Popup phải tự bắt BACK cứng, nếu không sự kiện rơi thẳng xuống sảnh và mở
        // luôn hộp thoại thoát game, chồng lên popup còn đang đứng đó.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    // Đóng KHÔNG nhận: phần thưởng vẫn còn đó cho lần mở sau, vì
                    // dailyStatus() chưa được đánh dấu đã nhận.
                    self._finish(0);
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        var self = this;
        if (act === 'claim1') {
            // Phải GIỮ LẠI số vừa nhận: _finish cần nó để quyết bắn bao nhiêu viên.
            var got = BQProfile.claimDaily(false);
            Analytics.logEvent('bq_daily_claim', 'count');
            if (BrickQuestSoundEngine.playBest) BrickQuestSoundEngine.playBest();
            this._finish(got);
            return;
        }
        this._claimed = true;
        var settled = false, rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: _finish dựng lại cả sảnh, mà chạy
        // ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể chưa về
        // (xem chú thích dài ở CasualAds.afterAd, #535). Cờ _gone hỏi BÊN TRONG
        // chỗ hoãn: hoãn thêm mấy khung là thêm mấy khung để người chơi bấm back.
        var settle = function () {
            if (settled) return; settled = true;
            CasualAds.afterAd(function () {
                // Quảng cáo có thể đóng lúc popup đã bị gỡ từ lâu (bấm back giữa chừng).
                if (self._gone) return;
                if (rewarded) {
                    var got2 = BQProfile.claimDaily(true);
                    Analytics.logEvent('bq_daily_claim_x2', 'count');
                    if (BrickQuestSoundEngine.playBest) BrickQuestSoundEngine.playBest();
                    self._finish(got2);
                } else { self._claimed = false; }
            });
        };
        var shown = false;
        try {
            shown = MyGameAds.getInstance().showRewardedForReward(
                function () { rewarded = true; }, settle);
        } catch (ex) { shown = false; }
        if (!shown) {
            this._claimed = false;
            // Nút x2 giờ luôn hiện (xem chú thích ở _build), nên phải có chỗ nói
            // ra khi mediation không có hàng. Không có dòng này thì bấm vào nút
            // đúng nghĩa là "không có gì xảy ra" — người chơi kết luận nút hỏng.
            this._hint('NO VIDEO RIGHT NOW - CLAIM OR TRY AGAIN LATER');
        }
    },

    /** In một dòng nhắc lên chỗ dành sẵn dưới hai cái nút, rồi tự mờ dần đi. */
    _hint: function (str) {
        var t = this._hintLbl;
        if (!t || !t.getParent()) return;
        t.setString(str);
        t.stopAllActions();
        // ccui.Text KHÔNG ăn setOpacity trên Android, nên mờ dần bằng fadeOut là
        // vô nghĩa ở đây; xoá chữ bằng callFunc mới thật sự tắt được dòng nhắc.
        var self = this;
        t.runAction(cc.sequence(
            cc.delayTime(2.6),
            cc.callFunc(function () {
                if (self._hintLbl && self._hintLbl.getParent()) self._hintLbl.setString('');
            })
        ));
    },

    /**
     * Đóng popup (nhận xong, hoặc back = đóng KHÔNG nhận). Đá bay + sảnh dựng lại chạy NGAY; khối popup rút + nền
     * nhạt (BQ_FX_UI.outT) rồi mới gỡ. Trong lúc rút hai listener vẫn còn: chạm / back bị nuốt (_claimed, _gone)
     * nên không lọt xuống nút của Sảnh nằm ngay dưới, cũng không đóng hai lần.
     */
    _finish: function (got) {
        if (this._gone) return;
        this._claimed = true;
        this._gone = true;

        // Lấy sảnh TRƯỚC: popup gỡ xong thì getParent() trả null, không còn chỗ nào thả bầy đá quý.
        var lobby = this.getParent();
        var from = this._todayGem;

        // Thả đá TRƯỚC _onDone: _onDone dựng lại sảnh, mà _flyGems mới là chỗ cắm
        // cờ giữ số trên ví đứng yên. Gọi ngược lại là ví nhảy số ngay lúc bầy đá
        // còn chưa rời ô ngày hôm nay.
        // `from` là chỗ viên đá của ô HÔM NAY (_dayCell ghi lại). Nếu vì lý do nào đó
        // không có — bảng dựng lúc không ô nào là hôm nay, hoặc ô hôm nay đã đánh dấu
        // `passed` — thì vẫn phải thả đá, chỉ là xuất phát từ giữa màn. Bỏ qua cả cú
        // bay là người chơi bấm CLAIM xong không thấy gì động đậy, đúng cái anh kêu.
        // Đá bay ở z 300 của sảnh, trên popup (z 200) đang rút.
        if (lobby && got > 0 && lobby._flyGems) {
            var fx = from ? from.x : this._W / 2;
            var fy = from ? from.y : this._H / 2;
            lobby._flyGems(fx, fy, Math.min(10, 4 + Math.round(got / 40)));
        }
        this._onDone();

        var self = this;
        BQWow.boxOut(this._box, this._dn, 1, function () { self._remove(); });
    },

    /** Gỡ hẳn sau cú rút: hai listener rồi chính popup. */
    _remove: function () {
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        if (this._keyListener) { cc.eventManager.removeListener(this._keyListener); this._keyListener = null; }
        if (this.getParent()) this.removeFromParent();
    }
});
