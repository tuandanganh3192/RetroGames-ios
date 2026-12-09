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
        this._H0 = size.height;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = BQ_FONT;  // popup thoát dùng chung (Popups.js) đọc font này
        this._hit = [];

        var base = new cc.DrawNode();
        // Nền phủ CẢ màn: banner về chậm vài giây, chỗ nó sắp chiếm không được để trống.
        base.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H0), cc.color(12, 16, 34));
        this.addChild(base, -10);

        // Dải nền của thanh trên cùng. Phải là DrawNode RIÊNG, đặt giữa nền
        // (z=-10) và _art (z=1): _buildUI chạy lại nhiều lần nên nó cần một mặt
        // vẽ xoá đi vẽ lại được, mà vẽ chung vào _dn (z=2) thì mảng nền này nằm
        // ĐÈ lên chính mấy cái nút của thanh.
        this._headDn = new cc.DrawNode();
        this.addChild(this._headDn, 0);

        this._art = new cc.Node();      // khung/nút bằng ảnh gốc
        this.addChild(this._art, 1);
        this._dn = new cc.DrawNode();   // nét neon + nền mờ
        this.addChild(this._dn, 2);
        this._txt = new cc.Node();
        this.addChild(this._txt, 3);
        this._icons = new cc.Node();
        this.addChild(this._icons, 4);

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
                self._ready = true;
                self._buildUI();
                if (BQProfile.dailyStatus().canClaim) {
                    self.addChild(new BrickQuestDaily(function () { self._buildUI(); }), 200);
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

    /**
     * Dựng cả sảnh.
     *
     * Thứ tự tính toán là TỪ HAI ĐẦU VÀO GIỮA, không phải từ trên xuống: dải tiêu
     * đề ghim ở đỉnh, quầy booster ghim ở đáy, PLAY ghim theo một tỉ lệ trong
     * khoảng còn lại, và mảng minh hoạ nhận đúng phần thừa. Làm ngược lại (xếp
     * dần từ trên xuống) thì màn 4:3 — cao chỉ ~667 thay vì ~889 — sẽ đẩy quầy
     * booster tụt xuống dưới mép dưới màn hình, đúng kiểu lỗi chỉ hiện trên một
     * cỡ máy.
     *
     * ═══ BỐ CỤC MỚI (task #351) — SÁU KHOANG, KHÔNG CÒN MỘT CỘT GIỮA ═══
     *
     * Bản trước xếp MỌI THỨ vào một cột căn giữa: tên game, BEST, LAST RUN, PLAY,
     * quầy — bảy dòng chồng lên nhau ở đúng W/2. Hệ quả là không có khoang nào
     * tách khỏi khoang nào; mắt phải đọc từ trên xuống hết cả sảnh mới biết đâu
     * là thông tin, đâu là chỗ bấm. Và ba thứ nhỏ (DAILY kẹp giữa BACK với ví,
     * BEST, LAST RUN) tranh nhau vai trò "dòng thứ hai".
     *
     * Bản này chia sáu khoang, mỗi khoang một VIỆC và một HÌNH DẠNG khác nhau:
     *
     *   1. THANH TRÊN   — BACK trái, ví phải. Chỉ còn hai món, không nhồi DAILY
     *                     vào giữa nữa: ba nút trong một dải cao 78 là ba khung
     *                     viền chạm nhau, và cái ở giữa thì không ai tìm ở đó.
     *   2. TÊN GAME     — một khối chữ, không khung. Đây là chỗ DUY NHẤT của sảnh
     *                     không có viền, nên nó tự tách ra làm nhãn hiệu.
     *   3. HAI THẺ SỐ   — BEST và LAST RUN nằm CẠNH NHAU chứ không xếp chồng. Đổi
     *                     trục là đổi hẳn cách đọc: hai con số cùng cỡ, cạnh nhau,
     *                     đọc ra ngay là "kỷ lục / vừa rồi" — trước kia BEST cỡ 21
     *                     còn LAST RUN cỡ 12 nằm dưới, nhìn ra một dòng chú thích.
     *                     Bỏ luôn viên kim cương cạnh chữ BEST: BEST là ĐIỂM, đeo
     *                     icon tiền vào là nói sai đơn vị.
     *   4. DẢI DAILY    — một băng ngang trọn bề rộng, chỉ hiện khi còn nhận được.
     *                     Đây là chỗ DAILY dọn về từ thanh trên: ở đây nó có chỗ
     *                     nói cả "ngày mấy" lẫn "được bao nhiêu", và nó nằm trên
     *                     đường mắt đi từ tên game xuống nút PLAY.
     *   5. PLAY         — to hơn hẳn bản cũ (0,098H thay 0,086H, rộng 0,78W thay
     *                     0,66W) và là khung rộng nhất phần thân. Đây là "nút PLAY
     *                     phải nổi hơn nhiều" của yêu cầu.
     *   6. QUẦY BOOSTER — giữ nguyên ba hàng ngang, đã cân xong ở đợt trước.
     *
     * Tông màu KHÔNG đổi: vẫn nền (12,16,34), vẫn bảng neon BQ_C, vẫn khung ảnh
     * gốc viền mỏng. Đổi bố cục chứ không đổi theme.
     */
    _buildUI: function () {
        var W = this._W, H = this._H;
        if (!this._ready || this._dead) return;
        this._art.removeAllChildren();
        this._dn.clear();
        this._headDn.clear();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];

        // Ví bám số thật, TRỪ khi đang có bầy đá quý trên đường bay: lúc đó số
        // phải đứng yên chờ chúng tới (xem _gemLand). Cú bò đang chạy dở thì bỏ —
        // nhãn cũ sắp bị gỡ, để nó chạy tiếp trên nhãn mới là kéo ngược con số về
        // giá trị cũ ngay sau khi vừa in số thật lên.
        this._gemRoll = null;
        if (!this._gemPending) this._gemShown = BQProfile.gems();

        var M = Math.round(W * 0.032);          // lề trái/phải

        // ══ dải tiêu đề: BACK + ví ══════════════════════════════════════
        //
        // KHÔNG dùng BQUi.banner nữa. Ảnh bq_ui_banner.png là dải đen có sẵn HAI
        // nét lơ chạy hết bề ngang, một trên một dưới — đúng "2 đường trên dưới"
        // chủ dự án bảo bỏ. Và vì trong dải đó còn ba tấm panel nữa (BACK, DAILY,
        // ví), mỗi tấm lại mang viền riêng, nên chỗ đó là bốn lớp viền chồng nhau:
        // một nửa của "border đậm, đè nhau".
        //
        // Thay bằng một mảng ĐẶC không viền, sáng hơn nền một chút. Nó vẫn tách
        // được thanh trên cùng khỏi phần thân sảnh, nhưng không thêm nét nào.
        // Dải thấp hơn bản cũ (0,092H -> 0,082H, sàn 78 -> 72) vì nó chỉ còn hai
        // món: DAILY đã dọn xuống khoang riêng.
        var headH = Math.max(72, Math.round(H * 0.082));
        this._headDn.drawSolidRect(cc.p(0, H - headH), cc.p(W, H),
                                   cc.color(19, 25, 50));

        var midY = H - headH / 2;

        // Nút BACK cao 0,52 dải chứ không 0,42: viền 9-slice ăn theo pixel gốc nên
        // nút càng thấp thì ruột phẳng còn lại càng mỏng, và chữ 14px nằm trên một
        // dải ruột 10px chính là cái nhìn ra "border đè vào text".
        var backW = Math.round(W * 0.19), backH = Math.round(headH * 0.52);
        this._button(M, midY - backH / 2, backW, backH,
                     { label: 'BACK', size: 14, color: BQ_C.cyan, act: 'back' });

        // Ví kim cương. Nhớ lại vị trí ba mảnh để _shakeWallet giật rồi trả về đúng
        // chỗ, và nhớ chỗ đứng của viên đá để _flyGems biết bay về đâu.
        var pw = Math.round(W * 0.26), ph = Math.round(headH * 0.50);
        var px = W - M - pw, py = midY - ph / 2;
        var wPill = this._pill(px, py, pw, ph);
        var gem = BQUi.gem(Math.round(ph * 0.62));
        var gemX = px + ph * 0.52, gemY = midY;
        gem.setPosition(cc.p(gemX, gemY));
        this._icons.addChild(gem);
        var wLbl = this._label('' + this._gemShown, px + ph * 0.95, midY, 17, BQ_C.gold, 0);
        this._gemLbl = wLbl;
        this._gemIcon = cc.p(gemX, gemY);
        this._wallet = [
            { n: wPill, x: px,             y: py },
            { n: gem,   x: gemX,           y: gemY },
            { n: wLbl,  x: px + ph * 0.95, y: midY }
        ];

        // ══ quầy booster (ghim ĐÁY) ═════════════════════════════════════
        //
        // Vì sao quầy nằm ở đáy chứ không phải một popup riêng: booster là thứ mua
        // NGAY TRƯỚC khi bấm PLAY, nên nó phải nằm trong tầm mắt cùng lúc với nút
        // PLAY. Giấu sau một nút SHOP thì cả vòng kinh tế biến mất khỏi màn hình
        // và kim cương lại thành con số vô nghĩa — đúng cái vừa phải sửa.
        //
        // BA HÀNG NGANG, không còn ba thẻ dọc. Thẻ dọc chia bề ngang 468 làm ba
        // nên mỗi thẻ chỉ còn ~150 đơn vị, và chừng ấy bề ngang bắt bốn thứ (icon,
        // tên, mô tả, giá) phải XẾP CHỒNG lên nhau theo chiều dọc trong một ô cao
        // chưa tới 122 — hết chỗ, nên tên phải hạ xuống 11, mô tả xuống 9, còn giá
        // bị đẩy vào đúng dải viền đáy. Hàng ngang dùng trọn 468 đơn vị đó theo
        // chiều mắt đọc: icon | tên + mô tả | giá, mỗi thứ một cột, không thứ nào
        // phải né thứ nào.
        var rowH   = Math.max(46, Math.min(56, Math.round(H * 0.058)));
        var rowGap = 8;
        var shopBot = 12;
        var shopH = BQ_BOOSTERS.length * rowH + (BQ_BOOSTERS.length - 1) * rowGap;
        // +30 chừa cho dòng tiêu đề quầy: _shopRow đặt tâm cụm icon+chữ ở
        // (đáy quầy + shopH + 13) và cỡ chữ 13 nên mép trên cụm rơi vào +22.
        // Lấy 30 để còn 8 đơn vị thoáng, không cho PLAY chạm vào tiêu đề quầy.
        var shopTop = shopBot + shopH + 30;
        this._shopRow(M, shopBot, W - 2 * M, rowH, rowGap);

        // ══ tên game (ghim ĐỈNH) ════════════════════════════════════════
        var top = H - headH - Math.round(H * 0.012);

        // Cỡ chữ tên game co theo bề ngang: 500 đơn vị là mốc thiết kế, máy hẹp
        // hơn thì "BRICK QUEST" (11 ký tự) chạm hai mép.
        var titleSize = Math.max(30, Math.min(42, Math.round(W * 0.084)));
        var titleY = top - Math.round(titleSize * 0.85);
        this._label('BRICK QUEST', W / 2, titleY, titleSize, BQ_C.white);
        var tagY = titleY - titleSize * 0.60;
        this._label('BREAK - BOUNCE - SURVIVE', W / 2, tagY, 11, BQ_C.mute);

        // ══ hai thẻ số, NẰM CẠNH NHAU ═══════════════════════════════════
        var cr = BQProfile.career();
        // Lấy số LỚN HƠN giữa hai nguồn. BQ_BEST_KEY là khoá chính, nhưng nó là
        // một khoá trần dễ bị bản cũ/dọn dẹp xoá lẻ, còn cr.bestScore đi cùng ví
        // trong 'bq_profile'. Hai nguồn đo cùng một thứ nên max() luôn đúng, và
        // kỷ lục không bao giờ tự nhiên tụt về 0.
        var best = Math.max(this._loadBest(), cr.bestScore);
        var career = this._loadCareer();
        var statH = 54, statGap = 10;
        var statW = Math.floor((W - 2 * M - statGap) / 2);
        var statY = Math.round(tagY - 16 - statH);
        this._statCard(M, statY, statW, statH, 'BEST SCORE', '' + best, BQ_C.gold);
        this._statCard(M + statW + statGap, statY, statW, statH, 'LAST RUN',
                       career.last > 0 ? ('' + career.last) : '-', BQ_C.cyan);

        // ══ bảng thành tích dài hạn (task #225) ═════════════════════════
        // "Thoát ra lobby cũng ko có thông số": hai thẻ trên chỉ nói được ván
        // VỪA RỒI và ván HAY NHẤT, không nói được cả quá trình. Dải này là chỗ
        // trả lời — bốn con số bền, đọc từ BQProfile chứ không từ BQ_CAREER_KEY
        // (xem chú thích khối career đầu BrickQuestProfile.js).
        var crH = 58;
        var crY = statY - 10 - crH;
        this._careerRow(M, crY, W - 2 * M, crH, cr);

        // Một dòng nói thẳng luật của chế độ, ngay dưới bảng thành tích: người
        // chơi thua xong về sảnh, thấy bốn con số vẫn còn nguyên nhưng vào ván
        // lại bắt đầu từ chương 1, và họ hiểu nhầm là tiến độ bị mất. Dòng này
        // nói rõ cái gì giữ lại, cái gì làm lại. Một dòng chữ nhỏ, không popup —
        // luật của game thì phải nằm sẵn trên màn, không bắt bấm mới đọc được.
        var noteY = crY - 14;
        this._label('ENDLESS RUN - EVERY GAME STARTS OVER, ONLY RECORDS CARRY ON',
                    W / 2, noteY, 10, BQ_C.dim);

        // ══ dải điểm danh ═══════════════════════════════════════════════
        // Chỉ hiện khi CÒN NHẬN ĐƯỢC. Popup tự bật lúc vào sảnh, nhưng đóng nhầm
        // thì không còn cửa nào mở lại — dải này là cửa đó. Đã nhận rồi thì giấu
        // hẳn, vì một chỗ bấm vào chỉ để nghe "quay lại mai" là rác.
        var bodyBot = noteY - 12;
        var dst = BQProfile.dailyStatus();
        if (dst.canClaim) {
            var dh = 46;
            bodyBot = bodyBot - 10 - dh;
            this._dailyStrip(M, bodyBot, W - 2 * M, dh, dst);
        }

        // ══ PLAY ════════════════════════════════════════════════════════
        // To hơn hẳn bản cũ: 0,098H (cũ 0,086) và 0,78W (cũ 0,66). Nó là khung
        // rộng nhất của phần thân — rộng hơn cả hai thẻ số cộng lại — nên mắt
        // rơi vào đây trước mọi thứ khác, không cần thêm một nét neon nào.
        var playH = Math.max(76, Math.round(H * 0.098));
        var playW = Math.min(Math.round(W * 0.78), W - 2 * M);
        // Đặt PLAY ở 30% chiều cao khoảng trống — cùng tỉ lệ Block Blast dùng.
        // Thấp hơn giữa nên ngón cái với tới được, nhưng vẫn chừa một khoảng thoáng
        // bên dưới để nó không dính vào quầy booster.
        var freeTop = bodyBot - 14, freeBot = shopTop + 10;
        var playCY = freeBot + Math.max(playH / 2 + 6, (freeTop - freeBot) * 0.30);
        var playY = Math.round(playCY - playH / 2);

        // ĐÚNG MỘT ĐƯỜNG VIỀN, và là viền của chính tấm ảnh nút.
        //
        // Trước đây ở đây còn một _neonRect nữa, vẽ lùi vào 3 đơn vị. Nó là bốn
        // nét DrawNode nên GÓC VUÔNG, trong khi viền ảnh thì BO TRÒN — hai đường
        // khác dáng chạy song song cách nhau 3 đơn vị, mắt đọc ra ngay là hai
        // lớp, đúng cái chủ dự án chỉ ra. Lớp bị bỏ là _neonRect chứ không phải
        // viền ảnh, vì viền ảnh là art gốc và không gỡ ra khỏi tấm nút được.
        //
        // Dòng phụ giờ NÓI RA CÁCH TÍNH ĐIỂM (task #352) thay vì hô khẩu hiệu:
        // "score as high as you can" không dạy được gì, còn ba con số thì dạy
        // người chơi biết đập nhiều viên trong MỘT lượt mới là chỗ ăn điểm.
        this._button((W - playW) / 2, playY, playW, playH, {
            label: 'PLAY', size: 30, color: BQ_C.green,
            sub: 'ENDLESS  -  10 / BRICK  +  COMBO & TURN BONUS',
            subColor: BQ_C.mute, act: 'play'
        });

        // ══ mảng minh hoạ (nhận phần thừa) ══════════════════════════════
        // Vẽ bằng CHÍNH gạch, bóng và đường ngắm của ván chơi, không phải hình
        // trang trí riêng: sảnh nói trước cho người chơi biết trong bàn sẽ thấy
        // cái gì. Chỉ vẽ khi còn đủ chỗ — màn 4:3 hết chỗ thì bỏ hẳn, tốt hơn là
        // bóp méo cả bố cục.
        //
        // Ngưỡng 74 -> 92: mảng minh hoạ giờ có thêm đường ngắm nảy vách chạy từ
        // quả bóng lên tới hàng gạch, mà đường đó cần khoảng đứng riêng. Dưới 92
        // đơn vị thì bóng dính vào gạch và đường ngắm chỉ còn hai ba chấm — thà
        // bỏ hẳn.
        var artTop = bodyBot - 14, artBot = playY + playH + 12;
        if (artTop - artBot > 92) this._illustration(artBot, artTop - artBot);
    },

    /**
     * Một thẻ số của khoang 3 (task #351).
     *
     * Hai dòng, căn giữa theo chiều dọc quanh tâm thẻ: nhãn nhỏ ở trên, con số to
     * ở dưới. Tính khoảng hở từ TỔNG chiều cao hai dòng chứ không đóng cứng hai
     * mốc y, nên thẻ cao 54 hay 60 thì trên/dưới vẫn hở đều — không có cỡ máy nào
     * con số tì vào viền.
     *
     * Thẻ KHÔNG bấm được: nó là thông tin, không phải nút. Nên nó dùng _pill chứ
     * không _button, và không đẩy gì vào _hit.
     */
    _statCard: function (x, y, w, h, cap, val, color) {
        this._pill(x, y, w, h);
        var mid = y + h / 2;
        this._label(cap, x + w / 2, mid + 12, 11, BQ_C.dim);
        this._label(val, x + w / 2, mid - 10, 21, color);
    },

    /**
     * Dải thành tích dài hạn: bốn cột trong MỘT tấm nền (task #225).
     *
     * Một tấm chứ không bốn thẻ rời: bốn tấm panel cạnh nhau là bốn cặp viền
     * chạm nhau, đúng cái "border đậm, đè nhau" cả sảnh vừa gỡ xong. Bốn cột
     * chia đều bề rộng, mỗi cột hai dòng căn giữa — không kẻ nét ngăn nào, vì
     * khoảng trắng giữa hai cột đã đủ tách và mỗi nét thêm vào là một nét nữa
     * phải nhìn.
     *
     * Chữ cố ý to hơn thẻ số ở trên một bậc về nhãn (11) và chỉ nhỏ hơn một bậc
     * về con số (18 so với 21): đây là thông tin phải ĐỌC ĐƯỢC TỪ XA, không phải
     * chú thích.
     */
    _careerRow: function (x, y, w, h, cr) {
        this._pill(x, y, w, h);

        // BEST TURN chứ không BEST SCORE: điểm đã có thẻ riêng ngay trên. Bốn con
        // số ở đây cố ý đo bốn thứ khác nhau — bền bỉ (RUNS), trụ lâu (TURN), đi
        // xa (CHAPTER), phá nhiều (BRICKS) — nên không cột nào lặp lại cột nào.
        var caps = ['RUNS', 'BEST TURN', 'CHAPTER', 'BRICKS'];
        var vals = ['' + cr.runs, '' + cr.bestTurn,
                    '' + cr.bestChapter, '' + cr.bricks];
        var cols = [BQ_C.white, BQ_C.cyan, BQ_C.pink, BQ_C.green];

        var cw = w / caps.length;
        var mid = y + h / 2;
        for (var i = 0; i < caps.length; i++) {
            var cx = x + cw * (i + 0.5);
            this._label(caps[i], cx, mid + 13, 11, BQ_C.dim);
            this._label(vals[i], cx, mid - 11, 18, cols[i]);
        }
    },

    /**
     * Dải điểm danh trọn bề rộng (task #351).
     *
     * Bố cục ba cột theo chiều mắt đọc, KHÔNG căn giữa: chấm báo + chữ ở trái,
     * chỗ bấm ở phải. Căn giữa như nút DAILY cũ thì nó lại thành một cái nhãn
     * nữa giữa màn, mà cả sảnh vừa bỏ kiểu xếp đó đi.
     */
    _dailyStrip: function (x, y, w, h, st) {
        this._pill(x, y, w, h);
        var mid = y + h / 2;

        var dot = BQUi.dot(13);
        dot.setPosition(cc.p(x + 20, mid));
        this._icons.addChild(dot);

        this._label('DAILY CHECK-IN READY', x + 36, mid + 10, 13, BQ_C.gold, 0);
        this._label('DAY ' + st.day + '  -  STREAK ' + st.streak,
                    x + 36, mid - 10, 10, BQ_C.dim, 0);

        // Số thưởng đeo icon kim cương: đây LÀ kim cương, khác hẳn hai thẻ số ở
        // trên (điểm), nên icon ở đây nói đúng đơn vị.
        this._icons.addChild(BQUi.gemLabel('+' + st.reward, BQ_FONT, 15,
                                           x + w - 56, mid, BQ_C.gold));

        this._hit.push({ x: x, y: y, w: w, h: h, act: 'daily' });
    },

    /**
     * Mảng minh hoạ: một MẨU SÂN THẬT, không phải hình trang trí.
     *
     * ── VÌ SAO VẼ LẠI ───────────────────────────────────────────────────
     * Bản cũ là năm viên gạch vuông TRƠN cộng hai chấm bóng. Nó lấp được chỗ
     * trống nhưng không nói gì cả: người mở app lần đầu nhìn vào chỉ thấy năm ô
     * màu, không đoán ra đây là game bắn bóng phá gạch. Chủ dự án bảo "thêm số,
     * thêm tam giác, thêm đường line bắn cho sinh động" — cả ba đều là thứ trong
     * bàn CÓ THẬT, nên bản này chép nguyên ba thứ đó về:
     *
     *   1. SỐ MÁU trên mặt gạch, dựng đúng cách _attachLabel bên GameLayer làm:
     *      nhãn là CON của sprite gạch và được co ngược 1/scale, nên chữ ra đúng
     *      cỡ điểm dù viên gạch bị thu nhỏ bao nhiêu. Số truyền vào là MÁU THẬT
     *      rồi cho bqHpColor() tự suy ra bậc màu — y hệt _spawnBlock. Làm ngược
     *      lại (chọn màu rồi bịa số) là sảnh nói dối: người chơi học được "ô tím
     *      là số to" ở sảnh rồi vào bàn thấy khác.
     *
     *   2. HAI VIÊN TAM GIÁC ở hai đầu hàng, góc vuông quay xuống phía trong
     *      (br bên trái, bl bên phải) nên hai cạnh huyền đổ ra ngoài thành một
     *      mái dốc. Đó vừa là dáng đẹp vừa là lời giải thích: nhìn ra ngay rằng
     *      bóng chạm mái đó thì văng chéo.
     *
     *   3. ĐƯỜNG NGẮM CHẤM CHẤM có MỘT lần nảy vách, đúng số lần _drawAim mô
     *      phỏng. Cộng thêm hai nét vách sân mờ ở hai bên để cú gãy của đường
     *      ngắm đọc ra là "nảy tường" chứ không phải một chỗ gấp khúc vô cớ.
     *
     * ĐƯỜNG NGẮM VẼ MỘT LẦN vào _dn rồi thôi. Tuyệt đối không đặt nó vào update
     * và clear()+vẽ lại mỗi khung: rác cc.p làm hỏng bộ nhớ SpiderMonkey rồi
     * SIGSEGV — đã trả giá một lần ở màn chơi.
     *
     * _dn nằm ở z=2 còn gạch và bóng ở _icons z=4, nên đường ngắm luôn chạy PHÍA
     * SAU gạch và bóng; không phải cắt đường cho khỏi đè lên chúng.
     *
     * setBlockWidth là trạng thái toàn cục của BQAssets, nhưng lớp game gọi lại
     * nó ngay trong _boot mỗi lần vào bàn, nên đặt cỡ ở đây không ảnh hưởng ván.
     */
    _illustration: function (y, h) {
        var W = this._W;
        // 0,42 -> 0,36 chiều cao: hàng gạch phải nhường bớt chỗ cho đường ngắm
        // bên dưới. Trần 58 và ràng buộc bề ngang giữ nguyên.
        var cell = Math.min(58, Math.floor(h * 0.36), Math.floor((W - 80) / 5));
        if (cell < 24) return;

        BQAssets.setBlockWidth(cell);

        // Máu thật, không phải chỉ số màu. Đối xứng thoai thoải để mắt đọc ra một
        // bức tường; hai đầu là tam giác.
        var wall = [
            { sh: 'br', hp: 8  },
            { sh: '',   hp: 24 },
            { sh: '',   hp: 40 },
            { sh: '',   hp: 16 },
            { sh: 'bl', hp: 8  }
        ];

        var step = cell + 3;
        var rowW = wall.length * step - 3;
        // Hàng gạch ghim mép TRÊN của khoảng được cấp (chứ không đặt theo một tỉ
        // lệ giữa): phần thừa khi máy cao phải rơi hết xuống dưới cho đường ngắm,
        // đặt theo tỉ lệ thì phần thừa bị chia đôi và nửa trên thành khoảng trống.
        var cy = y + h - cell * 0.62 - 4;
        var left  = W / 2 - rowW / 2;
        var right = W / 2 + rowW / 2;

        try {
            var fs = Math.max(15, Math.round(cell * 0.42));
            for (var i = 0; i < wall.length; i++) {
                var b = wall[i];
                var tier = bqHpColor(b.hp);
                var sp = b.sh ? BQAssets.makeTri(b.sh, tier) : BQAssets.makeSquare(tier);
                sp.setPosition(W / 2 + (i - 2) * step, cy);
                this._icons.addChild(sp);
                this._brickLabel(sp, b.hp, b.sh, fs);
            }

            // ── đường ngắm ──────────────────────────────────────────────
            // Dựng bằng HÌNH HỌC chứ không mô phỏng từng bước như _drawAim: ở đây
            // không có gạch để đâm vào, chỉ cần một chữ V đúng luật phản xạ. Chọn
            // điểm chạm vách theo tỉ lệ f = dx1/(dx1+dx2) thì hai đoạn tự có cùng
            // độ dốc — tức là một cú nảy đúng, không phải một chỗ gấp khúc vẽ đại.
            var bx = W / 2 + step * 1.10;      // chỗ quả bóng đứng
            var by = y + 20;
            var tx = W / 2 - step * 0.40;      // chỗ đường ngắm cắm vào tường gạch
            var ty = cy - cell / 2 - 3;

            // CHẶN GÓC THOẢI. Độ dốc của cả chữ V chỉ phụ thuộc (chiều cao leo
            // được) / (tổng quãng ngang), mà chiều cao thì co theo máy còn bề
            // ngang hàng gạch thì gần như không: trên máy 4:3 khoảng minh hoạ chỉ
            // cao ~126 nên đường ngắm tụt xuống 13 độ — nhìn ra một nét gạch ngang
            // chứ không ra một tia bắn. Kéo cả hai đầu về phía vách cho tới khi
            // đạt 24 độ thì chữ V nhỏ lại nhưng vẫn là chữ V.
            //
            // Máy 16:9 trở lên không bao giờ chạm nhánh này (32-48 độ sẵn), nên
            // đây thuần là lưới an toàn cho máy thấp.
            var run    = (right - bx) + (right - tx);
            var maxRun = (ty - by) / Math.tan(24 * Math.PI / 180);
            if (run > maxRun) {
                var sh = maxRun / run;
                bx = right - (right - bx) * sh;
                tx = right - (right - tx) * sh;
            }

            var dx1 = right - bx;              // đoạn 1: đi lên PHẢI tới vách
            var dx2 = right - tx;              // đoạn 2: nảy lại, đi lên TRÁI
            var f   = dx1 / (dx1 + dx2);
            var py  = by + (ty - by) * f;      // độ cao chỗ chạm vách
            var dy1 = py - by, dy2 = ty - py;
            var len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
            var len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);

            // Hai vách sân, mờ hẳn: chúng chỉ cần đủ để giải thích cú nảy, không
            // được thành thêm một cặp đường viền nữa trên màn.
            var wallCol = cc.color(120, 170, 235, 60);
            this._dn.drawSegment(cc.p(left,  by - 6), cc.p(left,  cy + cell / 2), 1.0, wallCol);
            this._dn.drawSegment(cc.p(right, by - 6), cc.p(right, cy + cell / 2), 1.0, wallCol);

            // Chấm cách nhau 30 đơn vị, bán kính 3 — cùng cỡ với đường ngắm trong
            // bàn (_drawAim: bước 13, cứ 3 bước một chấm). Bắt đầu từ 22 để chấm
            // đầu không chui vào trong quả bóng, dừng trước đích 6 để không đâm
            // vào mặt gạch. Đoạn sau cú nảy mờ hơn, cũng đúng như trong bàn.
            for (var d = 22; d < len1 + len2 - 6; d += 30) {
                var px, pz, a;
                if (d <= len1) {
                    a = d / len1;
                    px = bx + dx1 * a; pz = by + dy1 * a;
                    this._dn.drawDot(cc.p(px, pz), 3, cc.color(255, 255, 255, 165));
                } else {
                    a = (d - len1) / len2;
                    px = right - dx2 * a; pz = py + dy2 * a;
                    this._dn.drawDot(cc.p(px, pz), 3, cc.color(255, 255, 255, 95));
                }
            }

            // Quả bóng đang chờ bắn: ảnh ball_out — đúng viên vẽ bệ phóng trong
            // bàn, nên chỗ này đọc ra là "bệ" chứ không phải một quả bị kẹt.
            var pad = BQAssets.makeBall(0);
            pad.setPosition(bx, by);
            this._icons.addChild(pad);

            // Một quả đang bay, đặt trên đoạn SAU cú nảy: nó vừa nói "đường chấm
            // chấm kia là quỹ đạo, không phải nét trang trí", vừa nói cú nảy đã
            // xảy ra thật chứ không phải chỗ gấp khúc.
            //
            // Bỏ quả này khi nó rơi quá gần bệ phóng (máy thấp, chữ V bị chặn góc
            // nên co lại): hai quả bóng bán kính 16 nằm cách nhau 30 đơn vị là
            // hai vòng tròn dính vào nhau thành hình số 8.
            var fx = right - dx2 * 0.55, fy = py + dy2 * 0.55;
            if ((fx - bx) * (fx - bx) + (fy - by) * (fy - by) >= 38 * 38) {
                var fly = BQAssets.makeBall(3);
                fly.setPosition(fx, fy);
                this._icons.addChild(fly);
            }
        } catch (ex) {
            // Thiếu một file ảnh thì bỏ cả mảng minh hoạ, không để nửa vời.
            cc.log('BQ lobby: khong ve duoc minh hoa - ' + ex);
        }
    },

    /**
     * Dán số máu lên mặt một viên gạch của mảng minh hoạ.
     *
     * Chép nguyên cách BrickQuestGameLayer._attachLabel làm, và phải chép cả ba
     * chi tiết chứ không chỉ hai:
     *  - nhãn là CON của sprite gạch, nên nó đi theo mọi phép đặt vị trí;
     *  - setScale(1/k) bù lại phép co của sprite, nếu không chữ bé lại theo gạch;
     *  - với tam giác thì đẩy chữ về phía GÓC VUÔNG, vì nửa ô bên kia là vùng
     *    trong suốt và chữ đặt giữa ô sẽ có một nửa nằm trên khoảng không.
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

    // ── quầy booster ────────────────────────────────────────────────────

    /**
     * Quầy booster: một dòng tiêu đề + ba HÀNG NGANG xếp chồng.
     *
     * `y` là đáy quầy, `rowH` chiều cao một hàng, `gap` khe giữa hai hàng. Hàng
     * ĐẦU tiên của bảng vẽ ở TRÊN CÙNG, không phải dưới cùng: trục y của cocos đi
     * từ dưới lên, mà mắt đọc danh sách từ trên xuống, nên thứ tự trong
     * BQ_BOOSTERS (rẻ -> đắt) chỉ đọc ra đúng khi hàng i nằm càng cao càng nhỏ.
     */
    _shopRow: function (x, y, w, rowH, gap) {
        var n = BQ_BOOSTERS.length;
        var shopH = n * rowH + (n - 1) * gap;

        // Dòng tiêu đề quầy. Ba thay đổi, cả ba đều nhằm đúng lời chê "chữ mờ xám
        // trên nền xanh đậm, khó đọc":
        //   - cỡ 12 -> 13;
        //   - đi kèm ICON kim cương thật (BQUi.gemLabel) thay vì chữ trần: mắt
        //     bắt được cái icon từ xa rồi mới đọc chữ, nên dòng này không còn
        //     phải một mình gánh việc thu hút chú ý;
        //   - cả cụm icon+chữ tự căn giữa quanh tâm quầy, không đoán offset tay.
        // Dòng này nằm trên nền trơn (12,16,34) chứ không trên tấm panel nào.
        this._icons.addChild(BQUi.gemLabel('BOOSTERS - SPEND YOUR GEMS', BQ_FONT, 13,
                                           x + w / 2, y + shopH + 13, BQ_C.gold));

        for (var i = 0; i < n; i++) {
            var top = y + shopH - (i + 1) * rowH - i * gap;
            this._boosterRow(BQ_BOOSTERS[i], x, top, w, rowH);
        }
    },

    /**
     * Một hàng booster.
     *
     * ── VÌ SAO ĐỔI TỪ THẺ DỌC SANG HÀNG NGANG ───────────────────────────
     * Đợt trước đã gỡ được cái lồng-panel-trong-panel, nhưng cái còn lại thì
     * không gỡ được bằng cách sửa vặt: ba thẻ chia đôi bề ngang 468 thành ba cột
     * ~150, mà bốn thứ phải nói (icon, tên, mô tả, giá) thì buộc phải XẾP CHỒNG
     * theo chiều dọc trong một ô cao chưa tới 122. Hệ quả dây chuyền:
     *   - tên phải hạ xuống 11, mô tả xuống 9 mới nhét vừa bề ngang -> khó đọc;
     *   - bốn mốc dọc bị nén tới mức mốc thấp nhất (giá, y+15) rơi vào đúng dải
     *     viền đáy của tấm ảnh (dày 20 đơn vị) -> "số coin đè vào border";
     *   - và phải kẻ thêm một nét ngăn + một nét gạch chân để tách bốn tầng ấy
     *     ra -> mép dưới mỗi thẻ có tới ba nét sáng chồng nhau.
     * Cả ba đều là triệu chứng của MỘT nguyên nhân: thiếu bề ngang.
     *
     * Hàng ngang dùng trọn 468 đơn vị theo đúng chiều mắt đọc, mỗi thứ một cột:
     *
     *   ┌────────────────────────────────────────────────────────────┐
     *   │ [icon]   EXTRA BALLS                  x2      [gem] 60     │
     *   │          START WITH +5 BALLS                               │
     *   └────────────────────────────────────────────────────────────┘
     *     34        cột chữ (~300 đơn vị)      đang có     giá
     *
     * Đổi được ba thứ cùng lúc: tên lên 14 và mô tả lên 11 (bề ngang thừa mứa);
     * giá đứng giữa hàng theo chiều dọc nên cách viền trên/dưới đều nhau, không
     * còn dính mép nào; và KHÔNG CẦN nét kẻ nào nữa — bốn cột đã tự tách nhau
     * bằng khoảng trắng, nên cả hàng chỉ còn ĐÚNG MỘT đường viền là viền ảnh.
     *
     * Giá của nó là chiều cao: 3 hàng + 2 khe ≈ 154..184 đơn vị, hơn thẻ dọc
     * (96..122) chừng 55. Chỗ ấy lấy từ khoảng trống giữa sảnh, và cả trên máy
     * 4:3 — chỗ chật nhất — mảng minh hoạ vẫn còn hơn 110 đơn vị (xem script quét
     * bố cục), tức vẫn vẽ được.
     *
     * CẢ HÀNG là vùng bấm. Luôn bấm được: thiếu kim cương thì _onButton giật ví,
     * nói ra "thiếu tiền" rõ hơn hẳn một cái nút chết không phản ứng gì.
     */
    _boosterRow: function (def, x, y, w, h) {
        this._pill(x, y, w, h);

        var have = BQProfile.propCount(def.id);
        var afford = BQProfile.gems() >= def.cost;
        var midY = y + h / 2;

        // ── cột 1: icon ────────────────────────────────────────────────
        // Icon dùng lại ĐÚNG vật phẩm trong bàn là cố ý: viên ball3 trong bàn cho
        // thêm bóng, nên hàng "EXTRA BALLS" đeo đúng viên đó thì không cần ai giải
        // thích. Người chơi học luật một lần rồi dùng lại được ở cả hai nơi.
        //
        // Cỡ icon chặn theo CHIỀU CAO HÀNG trừ 16 (8 đơn vị hở mỗi mép), trần 34:
        // to hơn nữa thì nó cao bằng cả hai dòng chữ cộng lại và cột đầu nặng hơn
        // phần nội dung.
        var icoW = Math.max(22, Math.min(34, h - 16));
        var icoCX = x + 14 + icoW / 2;
        try {
            var ico = BQAssets.makeItem(def.ico);
            var cur = ico.getContentSize().width * ico.getScale();
            if (cur > 0) ico.setScale(ico.getScale() * (icoW / cur));
            ico.setPosition(icoCX, midY);
            this._icons.addChild(ico);
        } catch (ex) {
            this._dn.drawDot(cc.p(icoCX, midY), icoW * 0.32, BQ_C.cyan);
        }

        // ── cột 2: tên + mô tả, căn TRÁI ───────────────────────────────
        // Căn trái chứ không căn giữa cột: ba cái tên dài ngắn khác nhau, căn giữa
        // thì ba chữ cái đầu nằm ba chỗ và mắt phải đi tìm lại mỗi hàng.
        //
        // Cụm hai dòng căn giữa theo chiều dọc quanh midY, tính từ tổng chiều cao
        // của chính hai dòng đó — nên hàng cao 46 hay 56 thì khoảng hở trên/dưới
        // vẫn luôn bằng nhau, không có cỡ máy nào chữ tì vào viền.
        var nameSize = (h >= 50) ? 14 : 13;
        var noteSize = (h >= 50) ? 11 : 10;
        var halfTxt = (nameSize + noteSize + 3) / 2;
        var textX = x + 24 + icoW;

        // Tên luôn TRẮNG, kể cả khi thiếu tiền: thiếu tiền không phải lý do để
        // giấu tên món đồ đi.
        this._label(def.name, textX, midY + halfTxt - nameSize / 2, nameSize,
                    BQ_C.white, 0);
        this._label(def.note, textX, midY - halfTxt + noteSize / 2, noteSize,
                    BQ_C.dim, 0);

        // ── cột 4: giá ─────────────────────────────────────────────────
        // Tâm cụm ghim ở x+w-42 chứ không căn phải theo bề rộng cụm: gemLabel căn
        // GIỮA, nên ghim tâm là ba cái giá thẳng một cột dù "60" ngắn hơn "180".
        // Cụm rộng nhất (icon 18 + khe 6 + "180" ~26) là 50, tức mép phải rơi vào
        // x+w-17 — còn 17 đơn vị hở, quá đủ cho dải viền 10 đơn vị.
        this._icons.addChild(BQUi.gemLabel('' + def.cost, BQ_FONT, 16,
                                           x + w - 42, midY,
                                           afford ? BQ_C.gold : BQ_C.off));

        // ── cột 3: số lượng đang có ────────────────────────────────────
        // Chỉ hiện khi khác 0 — "x0" trên cả ba hàng là ba con số vô nghĩa chiếm
        // chỗ. Căn PHẢI, mép phải cách mép trái cụm giá 11 đơn vị.
        if (have > 0) {
            this._label('x' + have, x + w - 78, midY, 12, BQ_C.green, 1);
        }

        this._hit.push({ x: x, y: y, w: w, h: h, act: 'buy:' + def.id });
    },

    // ── chrome: mọi thứ dưới đây là ẢNH GỐC ────────────────────────────

    /**
     * Ô nền của sảnh — VIỀN MỎNG.
     *
     * Mọi khung của sảnh (ví, nút, hàng booster) đều đi qua đây hoặc qua _button,
     * và cả hai dùng BQUi.panelThin: đó là chỗ DUY NHẤT quyết bề dày viền của cả
     * màn, nên chỉnh BQ_BORDER_K một chỗ là cả sảnh đổi theo, không sót cái nào.
     * Xem mục A ở đầu file và chú thích BQUi._sliceThin.
     */
    _pill: function (x, y, w, h) {
        var sp = BQUi.panelThin(w, h, BQ_BORDER_K);
        sp.setAnchorPoint(cc.p(0, 0));
        sp.setPosition(cc.p(x, y));
        this._art.addChild(sp, 0);
        return sp;
    },

    /**
     * Nút bấm được.
     *
     * cfg: { label, size, color, sub, subSize, subColor, icon, act }
     *
     * ── KHÔNG CÒN GẠCH CHÂN, VÀ VÌ SAO BỎ ĐƯỢC ──────────────────────────
     * Trước đây mỗi nút được kẻ thêm một nét ngang ở y+5 để phân biệt với ô nền
     * tĩnh, vì BQUi.button và BQUi.panel là CÙNG một tấm ảnh. Nét ấy nằm ở y+5,
     * tức nằm gọn TRONG dải viền của tấm ảnh, nên nó chỉ làm mép dưới dày thêm —
     * và sau khi viền đã được làm mỏng đi một nửa thì nó thành thứ dày nhất còn
     * lại trên nút. Đúng chỗ chủ dự án chỉ.
     *
     * Bỏ được vì việc nó gánh đã hết: sau đợt xếp lại này, cả sảnh chỉ còn ĐÚNG
     * MỘT ô nền tĩnh là ví kim cương — mà ví thì đeo viên đá, nằm trên thanh tiêu
     * đề, và không nằm cạnh nút nào để mà so. Mọi khung còn lại trong thân sảnh
     * đều bấm được. Không còn sự nhầm lẫn nào để phòng.
     *
     * KHÔNG có tham số nhuộm nền — xem chú thích đầu file: setColor nhân màu nên
     * nhuộm sáng một khối tối chỉ làm nó tối thêm, và đó chính là nguyên nhân
     * "btn khó nhìn". Muốn nút nổi thì đổi MÀU CHỮ và cỡ chữ.
     */
    _button: function (x, y, w, h, cfg) {
        var sp = BQUi.panelThin(w, h, BQ_BORDER_K);
        sp.setAnchorPoint(cc.p(0, 0));
        sp.setPosition(cc.p(x, y));
        this._art.addChild(sp, 0);

        var cx = x + w / 2;
        var hasSub = !!cfg.sub;
        var ly = hasSub ? (y + h * 0.60) : (y + h / 2);
        var size = cfg.size || 16;

        if (cfg.icon === 'gem') {
            this._icons.addChild(
                BQUi.gemLabel(cfg.label, BQ_FONT, size, cx, ly, cfg.color));
        } else if (cfg.icon === 'ad') {
            this._icons.addChild(
                BQUi.adLabel(cfg.label, BQ_FONT, size, cx, ly, cfg.color));
        } else {
            this._label(cfg.label, cx, ly, size, cfg.color);
        }

        if (hasSub) {
            this._label(cfg.sub, cx, y + h * 0.26, cfg.subSize || 10,
                        cfg.subColor || BQ_C.mute);
        }

        this._hit.push({ x: x, y: y, w: w, h: h, act: cfg.act });
        return sp;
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
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        var self = this;
        if (!act) return;
        if (act === 'play') { this._scene.startGame(); return; }
        if (act === 'back') { _showExitPopup(this); return; }
        if (act === 'daily') {
            this.addChild(new BrickQuestDaily(function () { self._buildUI(); }), 200);
            return;
        }
        if (act.indexOf('buy:') === 0) {
            var id = act.slice(4);
            if (BQProfile.buyProp(id)) {
                Analytics.logEvent('bq_buy_prop', 'count');
                if (BrickQuestSoundEngine.playBest) BrickQuestSoundEngine.playBest();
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
 *  - Popup phải nảy vào chứ không hiện đứng sẵn (_popIn).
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
        this._art = new cc.Node();
        this.addChild(this._art, 2);
        this._txt = new cc.Node();
        this.addChild(this._txt, 3);
        this._icons = new cc.Node();
        this.addChild(this._icons, 4);
        // Nét neon để riêng, TRÊN _art. Hai lý do: vẽ chung với nền mờ thì nó nằm
        // dưới ảnh nút và mất hút; và _popIn phóng cả cụm khung, mà nền mờ thì
        // KHÔNG được phóng (phủ kín màn, phóng là hở bốn mép) — hai thứ đó phải
        // ở hai node khác nhau mới xử lý được riêng.
        this._neon = new cc.DrawNode();
        this.addChild(this._neon, 5);

        this._build();
        this._initTouch();
        return true;
    },

    _build: function () {
        var W = this._W, H = this._H;
        this._dn.clear();
        this._neon.clear();
        this._art.removeAllChildren();
        this._txt.removeAllChildren();
        this._icons.removeAllChildren();
        this._hit = [];
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 200));

        // ── VÌ SAO ĐỔI TỪ MỘT DẢI NGANG SANG LƯỚI 4+3 (task #350, #351) ─────
        //
        // Bản cũ xếp CẢ BẢY ô thành một hàng ngang trong khung rộng 470. Bề ngang
        // là thứ đắt nhất ở đây (màn thiết kế chỉ 500 đơn vị), nên mỗi ô còn 57.
        // Mà tấm 'panel' là ảnh 90x90 với cap inset 20, và _slice kẹp viền về 30%
        // cạnh ngắn → viền vẫn ăn 17 đơn vị mỗi bên, tức ô 57 chỉ còn ~23 đơn vị
        // ruột phẳng cho một viên đá và một con số ba chữ số. ĐÓ là "ô quá nhỏ,
        // viền dày đè vào chữ" — không sửa được bằng cách chỉnh cỡ chữ, vì gốc
        // của nó là hình học.
        //
        // Lưới 4+3 đổi chiều nén: bảy ô chia hai hàng nên mỗi ô rộng gấp gần hai
        // lần (104), và ô cuối — ngày 7, phần thưởng to nhất — chiếm hai cột để
        // nó nhìn ra là phần thưởng đích chứ không phải ô thứ bảy giống hệt sáu ô
        // trước. Cộng thêm panelThin (viền mỏng một nửa: 10 đơn vị thay vì 17)
        // thì ruột phẳng đi từ ~23 lên ~84 đơn vị, gấp ba lần rưỡi.
        // ── ĐỢT #226: PHÓNG TO CẢ BẢNG ──────────────────────────────────
        // Chủ dự án vẫn chê "các slot bé quá, button cũng bé". Bản #350 đã đổi
        // được CHIỀU nén (dải ngang -> lưới 4+3) nhưng vẫn giữ nguyên cỡ ô 104x94
        // trong một khung cao 428 — tức khung còn thừa chỗ mà ô thì không lớn
        // theo. Bản này lấy nốt chỗ thừa đó: khung cao 480, ô cao 110, chữ mỗi
        // dòng lên một bậc, nút 190x64.
        //
        // Trần 480 là con số ĐO ĐƯỢC chứ không phải chọn đẹp: màn hẹp nhất repo
        // hỗ trợ là 4:3, tức cao 667 đơn vị (bề ngang ghim 500), nên khung 480
        // còn chừa 93 đơn vị mỗi mép trên/dưới. Cao hơn nữa là bảng chạm mép trên
        // máy 4:3 — lỗi chỉ hiện trên một cỡ máy, loại khó thấy nhất.
        var pw = Math.min(W - 12, 486), ph = 480;
        var px = (W - pw) / 2, py = (H - ph) / 2;
        var top = py + ph;
        var pop = BQUi.popup(pw, ph);
        pop.setAnchorPoint(cc.p(0, 0));
        pop.setPosition(cc.p(px, py));
        this._art.addChild(pop, 0);

        var st = BQProfile.dailyStatus();
        var rewards = BQProfile.dailyRewards();
        this._label('DAILY CHECK-IN', W / 2, top - 36, 24, BQ_C.gold);
        this._label('DAY ' + st.day + '   STREAK ' + st.streak, W / 2, top - 64,
                    13, BQ_C.mute);

        var pad = 12, gap = 9, cols = 4, cellH = 110;
        var cellW = Math.floor((pw - 2 * pad - (cols - 1) * gap) / cols);
        var gridW = cols * cellW + (cols - 1) * gap;
        var gx = px + Math.round((pw - gridW) / 2);
        var row1 = top - 86 - cellH;
        var row2 = row1 - gap - cellH;

        for (var i = 0; i < rewards.length; i++) {
            var cx, cy, cw = cellW;
            if (i < 4)      { cx = gx + i * (cellW + gap);       cy = row1; }
            else if (i < 6) { cx = gx + (i - 4) * (cellW + gap); cy = row2; }
            else            { cx = gx + 2 * (cellW + gap);       cy = row2;
                              cw = cellW * 2 + gap; }
            this._dayCell(cx, cy, cw, cellH, i + 1, rewards[i], st.day);
        }

        // Nói ra luật chuỗi ngày. Bảy ô tăng dần 40 -> 350 tự nó không giải thích
        // vì sao ngày mai lại nhiều hơn hôm nay, và nghỉ một ngày thì mất gì.
        //
        // GỘP về MỘT dòng (task #226). Bản cũ tách làm hai dòng 11/10; gộp lại
        // được hai thứ cùng lúc: chữ lên 12 nên đọc được, và dành ra 20 đơn vị
        // cho dòng nhắc trạng thái quảng cáo — thứ trước nay không có chỗ nào nói.
        this._label('COME BACK TOMORROW OR THE STREAK RESTARTS AT DAY 1',
                    W / 2, row2 - 30, 12, BQ_C.mute);

        // ── HAI NÚT, VÀ NÚT QUẢNG CÁO LUÔN CÓ MẶT ───────────────────────
        //
        // Căn ĐỐI XỨNG quanh tâm popup: khối gộp (bw + gap + bw) chia đôi ở W/2
        // nên không nút nào tràn ra mép khung, dù chữ trong nút dài ngắn ra sao.
        //
        // BẢN CŨ CHỈ VẼ NÚT x2 KHI isRewardedForRewardReady() TRẢ TRUE, và đó là
        // lời chê "btn watch ads ko có icon": mediation no-fill khoảng chín phần
        // mười số lần đo (xem bài học banner), nên phần lớn lượt mở bảng điểm danh
        // KHÔNG có nút quảng cáo nào trên màn — người chơi không thấy cái icon
        // cuộn phim vì không có cái nút nào để mà đeo icon.
        //
        // Giờ nút LUÔN vẽ, và trạng thái quảng cáo chỉ đổi MÀU CHỮ (vàng = xem
        // được, xám off = chưa có hàng) chứ không giấu nút. Bấm lúc chưa có hàng
        // thì hiện một dòng nhắc ngay dưới, xem _onButton — thà nói "chưa có
        // quảng cáo" còn hơn để cái nút biến mất không lời giải thích.
        var reward = st.reward, bh = 64, by = py + 40;
        var canAd = false;
        try { canAd = MyGameAds.getInstance().isRewardedForRewardReady(); }
        catch (ex) { canAd = false; }

        var bw = 190, bgap = 16, half = (bw + bgap) / 2;
        this._btn(W / 2 - half - bw / 2, by, bw, bh, 'CLAIM +' + reward, 'claim1', 19);
        // Bỏ chữ "AD" khỏi nhãn: icon cuộn phim đã nói đúng chuyện đó rồi, giữ
        // lại thì nút không đủ chỗ cho cả ba món.
        this._btn(W / 2 + half - bw / 2, by, bw, bh, 'x2 +' + (reward * 2),
                  'claim2', 19, true, !canAd);

        // Dòng nhắc dùng chung, dựng SẴN rỗng ở đây chứ không tạo lúc cần: tạo
        // trong _onButton thì bấm nhiều lần là xếp nhiều nhãn chồng lên nhau, và
        // _txt chỉ được dọn ở _build nên chúng nằm đó cho tới lúc đóng bảng.
        //
        // Đặt TRÊN hai nút (giữa dòng luật chuỗi ngày và mép trên nút) chứ không
        // dưới: mép dưới khung chỉ còn 40 đơn vị, mà dải viền của bq_ui_popup ăn
        // 20 — nhét chữ xuống đó là chữ nằm đúng trên viền.
        this._hintLbl = this._label('', W / 2, by + bh + 11, 11, BQ_C.gold);

        this._popIn();
    },

    /**
     * Một ô ngày của lưới điểm danh.
     *
     * `w` khác cellW ở đúng một chỗ: ô ngày 7 rộng hai cột. Mọi thứ bên trong đo
     * theo w/h chứ không theo hằng số, nên ô rộng gấp đôi tự có viên đá và con số
     * to hơn — không cần một nhánh riêng cho nó.
     *
     * VIỀN đi qua BQUi.panelThin chứ không BQUi.panel: xem lý do dài ở _build.
     */
    _dayCell: function (x, y, w, h, day, reward, todayDay) {
        var isToday = (day === todayDay), passed = (day < todayDay);

        var cell = BQUi.panelThin(w, h, BQ_BORDER_K);
        cell.setAnchorPoint(cc.p(0, 0));
        cell.setPosition(cc.p(x, y));
        this._art.addChild(cell, 0);

        // Ô hôm nay được viền neon vàng thay vì nhuộm nền: setColor NHÂN màu,
        // nhuộm khối xanh đêm bằng màu sáng chỉ làm nó tối thêm — đúng cái bẫy
        // đã làm cả sảnh "btn khó nhìn".
        if (isToday) this._neonRect(x + 4, y + 4, w - 8, h - 8, BQ_C.gold, 1.2);

        // Cỡ chữ và cỡ viên đá đều lên một bậc theo ô cao 110 (task #226). Viên đá
        // đo theo CẠNH NGẮN của ô nên ô ngày 7 rộng gấp đôi không cho ra một viên
        // to méo mó — chiều cao mới là thứ giới hạn nó.
        var cxm = x + w / 2;
        this._label('DAY ' + day, cxm, y + h - 20, 14,
                    isToday ? BQ_C.gold : (passed ? BQ_C.off : BQ_C.mute));

        if (passed) {
            var ck = BQUi.check(Math.min(46, Math.round(h * 0.42)));
            ck.setPosition(cc.p(cxm, y + h * 0.42));
            this._art.addChild(ck, 1);
            return;
        }

        var gemY = y + h * 0.50;
        var g = BQUi.gem(Math.min(62, Math.round(Math.min(w, h) * 0.52)));
        g.setPosition(cc.p(cxm, gemY));
        this._art.addChild(g, 1);
        this._label('' + reward, cxm, y + 18, (w > 140) ? 20 : 17, BQ_C.gold);

        // Nhớ chỗ viên đá của ĐÚNG ô hôm nay: nhận xong bầy đá xuất phát từ đây
        // bay lên ví. Bay từ nút CLAIM thì không nói được là của ngày nào.
        if (isToday) this._todayGem = cc.p(cxm, gemY);
    },

    /**
     * Popup nảy vào màn thay vì hiện đứng sẵn.
     *
     * Phóng từ tâm màn: node _art/_txt/_icons không có contentSize nên mỏ neo vô
     * nghĩa, phải tự dời gốc — con ở (x,y) với tỉ lệ s rơi vào (node.x + s·x).
     * Muốn tâm C đứng yên thì node.pos phải là C·(1−s). Cho vị trí và tỉ lệ chạy
     * cùng một hàm easing thì hệ thức đó đúng ở MỌI khung hình chứ không riêng
     * lúc đầu và lúc cuối, nên khung không trượt khỏi tâm giữa chừng.
     *
     * Nền mờ không tham gia: nó là DrawNode phủ kín màn, phóng nó là hở bốn mép.
     */
    _popIn: function () {
        if (this._poppedIn) return;
        this._poppedIn = true;

        var self = this;
        // Nuốt mọi cú chạm trong lúc khung còn đang nảy: ngón tay vừa bấm mở sảnh
        // rất dễ chạm tiếp vào đúng chỗ nút CLAIM sắp bay tới.
        this._popBusy = true;
        this.scheduleOnce(function () { self._popBusy = false; }, 0.32);

        var s0 = 0.62;
        var c = cc.p(this._W / 2 * (1 - s0), this._H / 2 * (1 - s0));
        var pair = [this._art, this._txt, this._icons, this._neon];
        for (var i = 0; i < pair.length; i++) {
            pair[i].setScale(s0);
            pair[i].setPosition(c.x, c.y);
            pair[i].runAction(cc.spawn(
                cc.scaleTo(0.30, 1).easing(cc.easeBackOut()),
                cc.moveTo(0.30, 0, 0).easing(cc.easeBackOut())
            ));
        }
    },

    /**
     * Viền neon mảnh, kẻ bằng bốn nét thay vì một drawRect có màu tô: drawRect vẽ
     * cả ruột, mà ruột ở đây đã là ảnh gốc rồi — tô đè lên là phủ mất khối xanh
     * đêm. Bốn drawSegment chỉ đụng vào mép.
     *
     * Bề dày mặc định 1.0 chứ không 1.5-1.8: drawSegment vẽ nét có hai mép mềm,
     * ở 1.8 nó ra một dải sáng rộng gần 3 px chứ không ra một nét.
     *
     * Chỉ POPUP còn dùng hàm này, và chỉ để đánh dấu Ô HÔM NAY — tức nó là một
     * cái highlight, không phải một cái khung. Sảnh đã bỏ hẳn viền neon: ở đó nó
     * chồng lên viền bo góc của tấm ảnh thành hai lớp (xem mục B đầu file).
     */
    _neonRect: function (x, y, w, h, color, lw) {
        var d = this._neon, t = lw || 1.0;
        d.drawSegment(cc.p(x, y),         cc.p(x + w, y),     t, color);
        d.drawSegment(cc.p(x + w, y),     cc.p(x + w, y + h), t, color);
        d.drawSegment(cc.p(x + w, y + h), cc.p(x, y + h),     t, color);
        d.drawSegment(cc.p(x, y + h),     cc.p(x, y),         t, color);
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
     * Một nút của bảng điểm danh.
     *
     * `isAd` bật thì nhãn đi kèm ICON CUỘN PHIM (BQUi.adLabel — cùng ảnh, cùng
     * công thức căn với Galaxy Wing, xem BQUi._iconLabel). `dimmed` bật thì đổi
     * sang màu off: nút vẫn ở đó, vẫn bấm được, chỉ nói rằng bấm bây giờ chưa
     * chắc có hàng.
     *
     * Cụm icon+chữ bọc trong try/catch và RƠI VỀ nhãn trần nếu hỏng. Đây không
     * phải phòng xa vô cớ: thiếu đúng một file bq_ui_ad.png (phần CDN về dở
     * dang) là new cc.Sprite ném lỗi giữa lòng _build, và cả bảng điểm danh
     * trống trơn chứ không phải chỉ mất cái icon.
     */
    _btn: function (x, y, w, h, label, act, size, isAd, dimmed) {
        // Viền mỏng như mọi khung khác của popup sau đợt #350: BQUi.button dựng
        // nguyên bản thì hai cái nút là thứ dày viền nhất còn lại trên màn, đứng
        // ngay dưới bảy ô vừa được làm mỏng.
        var sp = BQUi.panelThin(w, h, BQ_BORDER_K);
        sp.setAnchorPoint(cc.p(0, 0));
        sp.setPosition(cc.p(x, y));
        this._art.addChild(sp, 1);
        // Nét neon dưới chân: BQUi.button và BQUi.panel là cùng một tấm ảnh, không
        // có nét này thì nút bấm được trông y hệt ô nền tĩnh. Kéo từ y+5 lên y+9
        // cho khớp viền mới — y+5 giờ nằm lọt trong dải viền và chỉ làm mép dưới
        // dày thêm chứ không đọc ra một nét riêng.
        var col = dimmed ? BQ_C.off : (isAd ? BQ_C.gold : BQ_C.green);
        var done = false;
        if (isAd) {
            try {
                this._icons.addChild(
                    BQUi.adLabel(label, BQ_FONT, size || 16, x + w / 2, y + h / 2, col));
                done = true;
            } catch (ex) {
                cc.log('BQ daily: thieu icon quang cao - ' + ex);
            }
        }
        if (!done) this._label(label, x + w / 2, y + h / 2, size || 16, col);
        this._neon.drawSegment(cc.p(x + w * 0.20, y + 9), cc.p(x + w * 0.80, y + 9),
                               1.1, col);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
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

    _finish: function (got) {
        this._claimed = true;
        this._gone = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        if (this._keyListener) { cc.eventManager.removeListener(this._keyListener); this._keyListener = null; }

        // Lấy sảnh TRƯỚC khi tự gỡ mình ra: sau removeFromParent thì getParent()
        // trả null, không còn chỗ nào thả bầy đá quý.
        var lobby = this.getParent();
        var from = this._todayGem;
        this.removeFromParent();

        // Thả đá TRƯỚC _onDone: _onDone dựng lại sảnh, mà _flyGems mới là chỗ cắm
        // cờ giữ số trên ví đứng yên. Gọi ngược lại là ví nhảy số ngay lúc bầy đá
        // còn chưa rời ô ngày hôm nay.
        // `from` là chỗ viên đá của ô HÔM NAY (_dayCell ghi lại). Nếu vì lý do nào đó
        // không có — bảng dựng lúc không ô nào là hôm nay, hoặc ô hôm nay đã đánh dấu
        // `passed` — thì vẫn phải thả đá, chỉ là xuất phát từ giữa màn. Bỏ qua cả cú
        // bay là người chơi bấm CLAIM xong không thấy gì động đậy, đúng cái anh kêu.
        if (lobby && got > 0 && lobby._flyGems) {
            var fx = from ? from.x : this._W / 2;
            var fy = from ? from.y : this._H / 2;
            lobby._flyGems(fx, fy, Math.min(10, 4 + Math.round(got / 40)));
        }
        this._onDone();
    }
});
