/**
 * BrickQuest — BrickQuestGameLayer.js
 *
 * Vuốt để ngắm, thả ra thì cả đàn bóng bắn lên nảy khắp sân. Mỗi cú chạm trừ một
 * máu gạch. Bóng rơi hết về đáy là hết lượt: cả bức tường tụt xuống một hàng, hàng
 * mới sinh trên đỉnh. Gạch chạm vạch chết là thua.
 *
 * CHỈ CÒN MỘT CHẾ ĐỘ: chơi vô tận, tính ĐIỂM. Chế độ 300 màn (BrickQuestLevels /
 * BrickQuestLevelSelect) đã bị gỡ hẳn cùng với skin và nhiệm vụ ngày. Điểm =
 * BQ_PT_PER_BRICK mỗi viên gạch + bqTurnPoints(lượt, combo) cuối mỗi lượt; kỷ lục
 * lưu ở BQ_BEST_KEY, và ván xong thì bqRunGems quy điểm ra kim cương để tiêu ở
 * sảnh (BQ_BOOSTERS). Toàn bộ luật số nằm trong BrickQuestDefs.js.
 *
 * Màn chơi CÓ BANNER neo ĐÁY (CasualAds.attachBanner + BannerAnchor.Bottom trong
 * onEnter). SẢNH thì không có banner nào cả — xem BrickQuestLobby.onEnter.
 *
 * VÌ SAO ĐÁY CHỨ KHÔNG PHẢI TRÊN, dù quy ước game casual dọc là neo trên: quy
 * ước đó có để tránh che NÚT và che chỗ ngón tay. Ở màn này mép dưới không có
 * nút nào — cả HUD (điểm, BEST/TURN/BALLS, thanh tiến độ, nút LOBBY) dồn hết lên
 * đỉnh, còn thao tác duy nhất là vuốt ngắm, mà vuốt thì bắt đầu ở giữa sân chứ
 * không ở sát mép. Neo trên thì banner đè thẳng lên số điểm và nút LOBBY. Chủ dự
 * án yêu cầu thẳng: "banner in game cho xuống dưới".
 *
 * Vì banner nằm dưới nên chỗ chừa ra cũng ở dưới: this._botY = chiều cao banner,
 * và SÀN (_floorY) tính từ mốc đó lên thay vì từ 0. this._H vẫn là chiều cao
 * THẬT của màn (== _H0) vì đỉnh màn không bị ai lấy mất. Chiều cao banner đổi
 * giữa ván thì hoãn tới ranh giới lượt — xem _onBannerHeight.
 *
 * Bốn điều đáng ghi lại, vì mỗi cái đều đã từng làm game hỏng theo một kiểu riêng:
 *
 * 1. Màn chơi QUAY DỌC (500x800 FIXED_WIDTH, xem GUIs.runJSGameScene). Bề ngang
 *    ghim cứng 500 nhưng chiều CAO đổi theo tỉ lệ máy — 20:9 cho ra ~1111, tức số
 *    hàng chứa được nhiều hơn hẳn máy 4:3. Nên maxRows phải tính lúc chạy; đừng ai
 *    viết số 800 vào file này.
 *
 * 2. Vật lý bóng chạy theo SUBSTEP, mỗi bước đi ngắn hơn bán kính bóng. Ở 900 px/s
 *    và 60 fps, một frame là 15 px — gấp đôi bán kính. Đi nguyên frame một nhát thì
 *    bóng nhảy qua bên kia viên gạch mà không lần nào nằm chồng lên nó, và cả đàn
 *    xuyên tường như không có gì.
 *
 * 3. Mỗi substep chỉ giải quyết ĐÚNG MỘT viên gạch, chọn viên lún sâu nhất. Giải
 *    hai viên liền trong một bước thì hai lần phản xạ nối nhau thường triệt tiêu
 *    nhau, bóng quay ngược lại đúng hướng vừa tới — nhìn như nó bật ra khỏi tường
 *    theo hướng vô lý.
 *
 * 4. Độ lớn vận tốc GIỮ NGUYÊN sau mỗi cú nảy, chỉ đổi hướng; và nếu hướng bay gần
 *    như ngang thì bị nghiêng nhẹ lại. Một quả bay ngang tuyệt đối sẽ nảy qua nảy
 *    lại giữa hai vách vĩnh viễn, và người chơi ngồi nhìn nó cho tới hết BQ_TURN_LIMIT.
 *
 * Ảnh nằm sau BrickQuestAssets — file này không nhắc tới tên file ảnh nào. Hằng số,
 * đường cong độ khó và toán va chạm nằm ở BrickQuestDefs.js.
 */

// Bốn dáng tam giác, đặt tên theo GÓC VUÔNG. Phải khớp khoá của BQ_TRI_N trong
// Defs, nếu không toán va chạm nảy theo một dáng còn mắt nhìn thấy dáng khác.
var BQ_TRI_SHAPES = ['bl', 'br', 'tr', 'tl'];

// Tường trượt xuống trong bấy nhiêu giây. Trong lúc đó không cho ngắm: vị trí
// logic của gạch đã đổi ngay lập tức còn sprite thì đang đi, bắn vào giữa chừng
// là bóng nảy vào chỗ trống.
var BQ_DESCEND_T = 0.22;

// Tốc độ bóng trượt về bệ sau khi chạm sàn. Nhanh hơn hẳn tốc độ bay để pha dọn
// dẹp cuối lượt không kéo dài — nó không có tính chơi, chỉ là chuyển cảnh.
var BQ_SLIDE_SPD = 1600;

var BQ_THICK_CHANCE = 0.18;  // tỉ lệ một viên gạch thuộc bậc "dày"
var BQ_PLUS_EVERY   = 3;     // cứ bấy nhiêu lượt thả một viên +1 bóng
// Màn đầu (turn < BQ_PLUS_EARLY_UNTIL) thả viên +1 bóng MỖI lượt, không phải cứ
// ba lượt một viên: người mới cần đàn bóng phình lên nhanh để thấy sức mạnh tăng
// rõ rệt và muốn chơi tiếp.
var BQ_PLUS_EARLY_EVERY = 1;
var BQ_PLUS_EARLY_UNTIL = 6;

// Nhịp tối thiểu giữa hai cú nảy hình của CÙNG một viên gạch, tính bằng giây.
//
// Không có cái chặn này thì mỗi cú chạm là một lần stopAllActions + runAction
// trên sprite gạch. Một lượt khá có 30 quả bóng chạm vài trăm lần, tức vài trăm
// action được cấp phát rồi huỷ giữa chừng mỗi lượt — và vì lần sau luôn huỷ lần
// trước khi chưa chạy xong, mắt gần như không thấy cú nảy nào cho ra hồn. Cách
// nhau 0,12 s thì mỗi cú nảy được chạy trọn vẹn và chi phí về gần bằng không.
var BQ_FLASH_GAP = 0.12;

// Biên độ rung màn khi bom/laser nổ. 5 px trên khung thiết kế rộng 500 là vừa
// đủ cảm được mà chữ HUD chưa bị nhoè; to hơn thì vùng chạm của nút LOBBY lệch
// khỏi chỗ mắt nhìn thấy, vì vùng chạm tính theo toạ độ tuyệt đối chứ không
// theo node đang bị dịch.
var BQ_SHAKE_MAG = 5;

// Số giây ĐỨNG THÊM của hai dòng giải thích điểm cuối lượt ("TURN 12 x5 = +60",
// "COMBO 8 x10 = +80") trước khi mờ đi — task #431.
//
// Hai dòng đó vẽ bằng _floatText với dur 1,2 s, mà trong đó chữ bắt đầu nhạt
// ngay từ giây 0,54: vừa kịp nhìn ra có chữ thì nó đã mờ, chưa đọc xong phép
// tính. Cộng 1,0 s ở đây thành: đặc tới giây 1,54, tắt hẳn ở giây 2,2.
//
// Đừng nới thêm nhiều nữa. Hai lượt bắn nhanh liền nhau cách nhau chỉ khoảng
// 2 s, và hai dòng luôn hiện ở đúng một chỗ (H*0,25 và H*0,30) nên nới quá là
// chữ lượt sau đè chữ lượt trước. Chỗ này có _clearTurnTexts đỡ, nhưng đỡ kiểu
// "lượt mới thì lượt cũ mất luôn" — nới càng nhiều thì càng nhiều lượt bị cắt
// ngang, tức là càng lâu lại càng khó đọc.
var BQ_TURN_TEXT_HOLD = 1.0;

// Nhãn đánh dấu chữ bay của phần tổng kết cuối lượt, để _clearTurnTexts nhặt
// đúng mấy dòng đó ra khỏi _textLayer mà không đụng "+3 BALLS", "COMBO x8"...
//
// Cố ý tìm theo tag chứ không giữ mảng tham chiếu tới label: chữ bay tự
// removeSelf khi hết hạn, và trong bản JSB này ôm một biến JS trỏ tới node đã bị
// gỡ là ôm một thứ có thể đã bị giải phóng bên C++. Đi qua getChildren() thì
// node nào còn trong cây mới cầm tới, không bao giờ chạm vào xác.
var BQ_TAG_TURN_TEXT = 431;

// Gia tốc hút xuống khi lượt chơi quá giờ. Đây là chỗ CỐ Ý phá luật giữ nguyên
// tốc độ: chính việc phá luật mới kéo được quả đang kẹt trong hốc về đáy.
var BQ_OVERTIME_G = 2400;

// Màu quầng sáng của từng vật phẩm — xem _haloItem.
//
// Phải TRÙNG màu chữ bay lên lúc nhặt trong _takeItem: quầng là lời hứa, chữ là
// lời xác nhận, hai màu lệch nhau thì tín hiệu tự phá nhau. Ghi bằng {r,g,b}
// thuần chứ không cc.color() vì đây là cấp cao nhất của file — giữ thói quen của
// Defs cho file nào cũng nạp được kể cả khi cc chưa sẵn sàng.
var BQ_ITEM_GLOW = {
    plus:  { r: 150, g: 255, b: 170 },   // +1 bóng  — xanh lá
    ball3: { r: 230, g: 170, b: 255 },   // +3 bóng  — tím
    gem:   { r: 130, g: 210, b: 255 },   // kim cương — lơ
    bolt:  { r: 255, g: 130, b: 130 }    // sát thương x2 — đỏ
};

var BrickQuestGameLayer = cc.Layer.extend({

    ctor: function () { this._super(); return true; },

    // ── vòng đời ────────────────────────────────────────────────────

    onEnter: function () {
        this._super();
        var self = this;

        if (!this._booted) {
            this._booted = true;
            this._boot();
        }

        // ═══ BANNER TRONG VÁN, NEO ĐÁY ═══
        //
        // Lý do chọn mép dưới nằm ở đầu file. Ở đây là ba mảnh làm cho nó chạy
        // được mà không phá ván đang chơi:
        //  1. _boot đọc CasualAds.bannerHeight() NGAY, trước khi tính hình học, nên
        //     khung hình đầu tiên đã đúng chỗ — không có cú giật "vào ván rồi sàn
        //     mới nhấc lên" cho trường hợp banner đã sẵn sàng từ trước.
        //  2. Chiều cao đổi GIỮA VÁN thì hoãn tới ranh giới lượt (_bannerPending,
        //     xem _onBannerHeight): dời sàn và cả bức tường trong lúc mấy chục quả
        //     bóng đang bay là cách chắc chắn nhất để bóng nằm lọt trong lòng gạch.
        //  3. Sân co lại có thể đẩy hàng gạch cuối xuống dưới vạch chết — vạch chết
        //     đi lên cùng với sàn. _applyBannerH bào bớt hàng TRÊN CÙNG cho vừa, vì
        //     một quả quảng cáo không được phép giết người chơi.
        //
        // attachBanner gọi callback NGAY trong lòng nó với chiều cao hiện tại; số
        // đó bằng đúng số _boot vừa đọc nên _onBannerHeight thoát ở dòng đầu.
        CasualAds.attachBanner(this, 'BrickQuest', function (h) {
            self._onBannerHeight(h);
        }, MyGameAds.BannerAnchor.Bottom);
    },

    /** Dựng trạng thái ván. Tách khỏi onEnter vì onEnter còn chạy lại khi vào lại cảnh. */
    _boot: function () {
        var size = cc.director.getWinSize();
        this._W = size.width;
        // BANNER NEO ĐÁY, nên chỗ bị lấy mất nằm ở DƯỚI:
        //   _H0 / _H  chiều cao THẬT của màn. Hai tên vẫn để bằng nhau (đỉnh màn
        //             không bị ai lấy) — giữ cả hai để HUD, bảng kết thúc và mọi
        //             chỗ đang đọc _H không phải sửa theo.
        //   _botY     mép dưới DÙNG ĐƯỢC = đúng chiều cao banner. Sàn, ray dọc và
        //             nền khoang bệ đều tính từ mốc này lên, không từ 0.
        // Phần TÔ NỀN vẫn phủ từ 0 tới _H0: banner về chậm hoặc không lấp được
        // chỗ thì dải đó phải là nền game chứ không phải màu xoá của director.
        this._H0 = size.height;
        this._H  = size.height;
        this._bannerH = 0;
        try { this._bannerH = CasualAds.bannerHeight() || 0; } catch (ex) {}
        this._botY = this._bannerH;
        this._bannerPending = -1;   // -1 = không có chiều cao nào đang chờ áp
        this._uiFont = BQ_FONT;  // back + popup hồi sinh dùng chung (Popups.js)

        this._applyCols(BQ_COLS);

        // Bệ đứng giữa cho tới khi _reset chạy. Phải đặt Ở ĐÂY vì _initHUD (chạy
        // trước _reset) gọi _layoutHUD, mà _layoutHUD đặt chỗ khoang bệ theo con
        // số này — bỏ trống thì setPosition nhận undefined và cả cụm biến mất.
        this._padX = this._W / 2;

        this._ready = false;
        this._state = 'aim';
        this._grid  = [];
        this._balls = [];
        this._parts = [];

        // Tông nền phải có TRƯỚC _drawBg đầu tiên, mà _drawBg chạy trong
        // _bootScene tức là trước _reset. Đặt ở đây thì không có cửa sổ nào mà
        // this._tone còn undefined.
        this._chapter = 1;
        this._tone    = this._toneOf(this._toneChapter());

        this._bgDn = new cc.DrawNode();
        this.addChild(this._bgDn, -20);

        this._aimDn = new cc.DrawNode();
        this.addChild(this._aimDn, 6);

        this._fxDn = new cc.DrawNode();
        this.addChild(this._fxDn, 7);

        // Vùng chứa mảnh gạch vỡ. Mỗi mảnh là một cc.DrawNode con TỰ chạy action
        // (bay ra + rơi + mờ) rồi removeSelf, nên không đụng gì tới vòng update và
        // không rò node. Đặt dưới bóng (z=5) để mảnh vỡ không che đàn bóng đang bay.
        this._shardLayer = new cc.Node();
        this.addChild(this._shardLayer, 5);

        // Rèm che khoảng TRÊN trần sân.
        //
        // Hàng gạch mới được _insertRow đặt ở hàng -1, tức là NGOÀI sân, rồi mới trôi
        // xuống chỗ của nó. Trên máy nhìn ra ngay: cả hàng gạch nổi lù lù bên trên
        // khung, đè lên dòng "BEST 0  BALLS 6" và chạm cả số điểm - trông như gạch
        // rơi từ trong bảng điểm ra.
        //
        // Không dùng node cắt (ClippingRectangleNode): binding JSB của nó không chắc
        // có, mà thiếu binding thì release im lặng chứ không báo. Một hình chữ nhật
        // ĐẶC đúng màu nền, chèn giữa gạch (z=1, kèm mảnh vỡ z=5) và HUD (z>=9), làm
        // đúng việc đó bằng thứ chắc chắn chạy. Chừa 2px để không gặm mất nét trần.
        this._maskDn = new cc.DrawNode();
        this.addChild(this._maskDn, 6);

        // Vạch chết nhấp nháy khi tường sắp chạm. Phải là DrawNode RIÊNG chứ
        // không vẽ chung vào _bgDn: _bgDn vẽ đúng một lần lúc khởi động, còn cái
        // này xoá và vẽ lại mỗi khung để nhịp nhấp nháy chạy được.
        this._warnDn = new cc.DrawNode();
        this.addChild(this._warnDn, 8);

        // Chỗ treo chữ bay ("+3 BALLS", "COMBO x8"...). Gom vào một node để
        // _clearFloats dọn được sạch trong một lệnh khi bắt đầu ván mới — chữ
        // của ván trước còn bay lơ lửng trên bảng kết thúc thì rất khó hiểu.
        this._textLayer = new cc.Node();
        this.addChild(this._textLayer, 60);

        // Đồng hồ chạy suốt cảnh, dùng cho mọi thứ cần "cách nhau bao lâu"
        // (nảy hình gạch, nhịp nhấp nháy vạch chết). Không dùng Date.now() vì
        // nó không dừng khi game tạm dừng.
        this._clock = 0;

        BrickQuestSoundEngine.init();

        this._best   = this._loadInt(BQ_BEST_KEY, 0);
        this._career = this._loadCareer();

        // Hai bộ ảnh, nạp NỐI TIẾP chứ không song song: cả hai đều gọi
        // cc.loader.load, và ván chỉ được phép bắt đầu khi CẢ HAI xong — bảng kết
        // thúc dùng ảnh của BQUi và nó có thể bật ra rất sớm (thua ngay lượt đầu
        // vẫn là chuyện có thật). Chạy song song rồi đếm cờ thì thêm một trạng thái
        // để sai; nối tiếp tốn thêm vài chục mili giây mà người chơi không thấy vì
        // màn hình lúc đó vẫn đang là màn chuyển cảnh.
        var self = this;
        BQAssets.preload(function () {
            BQUi.preload(function () { self._bootScene(); });
        });
    },

    /** Dựng cảnh sau khi cả hai bộ ảnh đã nằm trong cache. */
    _bootScene: function () {
        // Hai lần cc.loader.load nối tiếp mất vài trăm mili giây, và trong quãng đó
        // người chơi bấm back được — cảnh bị thay, layer này rời cây node, nhưng
        // callback của loader vẫn ôm `self` và vẫn sẽ chạy. Dựng cả HUD, đăng ký
        // listener và scheduleUpdate lên một layer đã rời cảnh là để lại một vòng
        // update chạy trên node chết: đúng đường sập "Invalid Native Object".
        if (this._dead || !this.getParent()) return;

        // Cỡ ô chỉ biết sau khi đọc được bề ngang màn, nên phải nói cho lớp ảnh
        // biết TRƯỚC khi dựng viên gạch đầu tiên.
        BQAssets.setBlockWidth(this._cell - 2 * BQ_BLOCK_INSET);

        this._drawBg();
        this._initHUD();
        this._initInput();
        // Back về SẢNH Brick Quest, không phải _addBackButton chung (nó bật popup
        // "EXIT GAME?" rồi rời hẳn khỏi game). Đọc this._H nên phải gọi sau khi
        // _W/_H đã đặt xong.
        this._initBackToLobby();

        this._ready = true;
        this._reset();
        this.scheduleUpdate();
    },

    onExit: function () {
        // Cắm mốc "layer này chết rồi" TRƯỚC mọi việc dọn dẹp.
        //
        // Vì sao cần: quảng cáo giữ con trỏ tới layer LÂU HƠN layer sống. CasualAds
        // gọi showRewardedForReward rồi treo thêm một setTimeout 15 giây; cả hai
        // đường đều gọi lại _revive/_endGame qua biến `self` đã bắt từ trước. Nếu
        // trong lúc chờ mà người chơi bấm back về sảnh, cc.director.runScene thả
        // cảnh cũ, C++ giải phóng mọi sprite của nó — nhưng đối tượng JS thì vẫn
        // còn, chỉ là con trỏ native bên trong đã rỗng. Gọi _padSp.setVisible()
        // lên cái xác đó là JSB deref null, tức SIGSEGV thật, không phải ngoại lệ
        // JS bắt được. Đó là kiểu "đang chơi thì crash" không để lại dòng log nào.
        //
        // Có cờ này thì mọi cửa vào muộn đều quay đầu ngay ở dòng đầu tiên.
        this._dead = true;

        // Gỡ listener chiều cao banner. Cố ý KHÔNG ẩn banner ở đây: sảnh tự lo lấy
        // — BrickQuestLobby.onEnter gọi thẳng hideBanner() (từ hồi bỏ banner ở sảnh).
        // Tắt ở cả hai đầu thì cùng một lệnh chạy hai lần cho một lần đổi cảnh.
        CasualAds.detachBanner(this);

        this.unscheduleUpdate();
        // _toneStep chạy bằng this.schedule riêng (xem _toneFadeTo) nên
        // unscheduleUpdate KHÔNG chạm tới nó. Rời cảnh giữa lúc đang chuyển tông
        // là bộ đếm còn sống và vẽ tiếp vào _bgDn đã bị thả.
        this.unschedule(this._toneStep);
        if (this._touchLsn) {
            cc.eventManager.removeListener(this._touchLsn);
            this._touchLsn = null;
        }
        // Hộp thoại "QUIT THIS RUN?" còn mở lúc layer chết là hai chuyện xấu:
        // hai listener của nó vẫn nằm trong eventManager, và cc.director đang bị
        // pause. Pause sống sót qua runScene — sảnh sẽ đứng hình, không action
        // nào chạy, người chơi tưởng app treo. Dọn ở đây vì đây là đường duy
        // nhất mọi kiểu rời cảnh đều đi qua.
        if (this._quitTouch) {
            cc.eventManager.removeListener(this._quitTouch);
            this._quitTouch = null;
        }
        if (this._quitKey) {
            cc.eventManager.removeListener(this._quitKey);
            this._quitKey = null;
        }
        this._quitDlg = null;
        if (cc.director.isPaused && cc.director.isPaused()) cc.director.resume();
        this._clearShards();
        this._clearFloats();
        this._clearBanner();
        BrickQuestSoundEngine.stopAll();
        this._super();
    },

    // ── banner trong ván ────────────────────────────────────────────

    /**
     * Mediation báo chiều cao banner (0 khi chưa có/không lấp được chỗ).
     *
     * Ba nhánh, theo đúng thứ tự nguy hiểm giảm dần:
     *  - Chưa dựng HUD (_ready false): chỉ sửa mấy con số rồi thôi. Không có
     *    sprite nào đang tồn tại để phải dời, và _bootScene sẽ đọc số mới.
     *  - Đang ngắm hoặc đang ở bảng kết thúc: áp NGAY. Không có bóng nào bay nên
     *    dời sàn là an toàn, và người chơi thấy sân ổn định trước khi bắn.
     *  - Còn lại (bóng đang bay, tường đang trôi): HOÃN. Không có ngoại lệ nào
     *    ở đây — đổi _floorY/_deathY giữa lúc vật lý đang chạy là bóng bị "bắt"
     *    hụt hoặc bị bắt sớm ở giữa không trung.
     */
    _onBannerHeight: function (h) {
        if (this._dead) return;
        h = h || 0;
        if (h === this._bannerH) return;

        if (!this._ready) {
            this._bannerH = h;
            this._botY = h;
            this._applyCols(this._cols);
            return;
        }
        if (this._state === 'aim' || this._state === 'over') {
            this._applyBannerH(h);
            return;
        }
        this._bannerPending = h;
    },

    /**
     * Áp chiều cao banner mới: tính lại hình học rồi dựng lại mọi thứ đọc nó.
     *
     * Đoạn bào hàng trên cùng là phần bắt buộc. Banner đội sàn và vạch chết lên
     * thì maxRows giảm, và nếu bức tường đang cao đúng bằng maxRows CŨ thì hàng
     * dưới cùng lập tức nằm dưới vạch chết — người chơi thua vì một quả quảng cáo
     * vừa nạp xong. Bào từ TRÊN xuống chứ không phải dưới lên: hàng trên là hàng
     * mới nhất, mất nó không đổi thế cờ; hàng dưới là hàng người chơi đã đánh dở.
     */
    _applyBannerH: function (h) {
        this._bannerH = h;
        this._bannerPending = -1;
        this._botY = h;
        this._applyCols(this._cols);

        var guard = 0;
        while (this._grid.length > this._maxRows && guard++ < 40) {
            var top = this._grid.shift();
            for (var c = 0; c < this._cols; c++) if (top[c]) this._dropBlock(top[c]);
        }

        this._drawBg();
        this._layoutHUD();
        this._layoutBack();
        this._relayout(false);
    },

    /** Áp chiều cao đang chờ, nếu có. Gọi ở ranh giới lượt — xem _onBannerHeight. */
    _flushBanner: function () {
        if (this._bannerPending >= 0) this._applyBannerH(this._bannerPending);
    },

    // ── toạ độ lưới ─────────────────────────────────────────────────

    /**
     * Đặt số cột và tính lại TOÀN BỘ hình học phụ thuộc nó.
     *
     * Số cột giờ chỉ có một giá trị (BQ_COLS = 7) vì chế độ LEVEL đã bị gỡ, nhưng
     * hàm vẫn nhận tham số và vẫn phải gom mọi thứ dẫn xuất từ cỡ ô về một chỗ:
     * banner có thể xuất hiện GIỮA VÁN, và lúc đó cả hình học phải tính lại từ
     * đầu (xem _applyBannerH). Rải các biến này ra nhiều chỗ thì chắc chắn có một
     * cái bị bỏ quên và sân lệch một cách rất khó truy.
     *
     * Sân trùng khít lưới: vách nảy đặt đúng mép trái/phải của lưới nên bóng
     * không bao giờ lọt vào dải lề rồi nảy trong đó.
     *
     * ĐÃ ĐO, KHÔNG PHẢI ĐOÁN: với khung thiết kế rộng 500 và lề 26, sân 7 cột
     * chứa được 5/9/12 hàng ở ba chiều cao 667/889/1111. Trừ thêm ~50 đơn vị
     * banner thì con số thấp nhất là 4 hàng — vẫn còn đệm trên vạch chết. Không
     * có chỗ nào hardcode chiều cao 800.
     */
    _applyCols: function (cols) {
        this._cols    = cols;
        this._cell    = (this._W - 2 * BQ_SIDE_PAD) / this._cols;
        this._left    = BQ_SIDE_PAD;
        this._right   = this._W - BQ_SIDE_PAD;
        // Trần sân bám ĐỈNH màn (banner neo đáy nên đỉnh không bị lấy mất); sàn
        // bám mốc _botY, tức nhấc lên đúng bằng chiều cao banner. Vạch chết và
        // bệ phóng đi theo sàn, nên banner không bao giờ đè lên khu bắn bóng.
        this._gridTop = this._H - BQ_TOP_PAD;
        this._floorY  = this._botY + BQ_FLOOR_PAD;
        this._deathY  = this._floorY + this._cell;
        this._maxRows = Math.floor((this._gridTop - this._deathY) / this._cell);
        this._half    = this._cell / 2 - BQ_BLOCK_INSET;
        this._ballY   = this._floorY + BQ_BALL_R;

        // Hạn dùng của thép, tính từ maxRows của CHÍNH máy này. Đây là con số
        // giữ cho lỗi cũ không quay lại: thép luôn gỉ trước khi kịp xuống vạch
        // chết, dù màn dài hay ngắn. Xem bqSteelLife trong Defs.
        this._steelLife = bqSteelLife(this._maxRows);
    },

    _cellX: function (col) { return BQ_SIDE_PAD + (col + 0.5) * this._cell; },
    _cellY: function (row) { return this._gridTop - (row + 0.5) * this._cell; },

    _rowAt: function (y) { return Math.floor((this._gridTop - y) / this._cell); },
    _colAt: function (x) { return Math.floor((x - BQ_SIDE_PAD) / this._cell); },

    _blockAt: function (row, col) {
        if (row < 0 || row >= this._grid.length) return null;
        if (col < 0 || col >= this._cols) return null;
        return this._grid[row][col];
    },

    // ── một ván ─────────────────────────────────────────────────────

    _reset: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        // Banner có thể đã đổi chiều cao trong lúc bảng kết thúc đang hiện. Áp
        // TRƯỚC khi gieo hàng mở màn: gieo xong mới đổi hình học thì ba hàng vừa
        // đặt nằm sai chỗ và _relayout phải kéo chúng đi một quãng thấy rõ.
        this._flushBanner();

        this._clearGrid();

        this._state      = 'aim';
        this._turn       = 0;
        this._score      = 0;
        this._ballsOwned = BQ_BALLS_START;

        // ── BA SỔ ĐIỂM (task #352) ──
        //
        // Điểm vẫn cộng vào _score như cũ; ba biến này chỉ GHI SỔ xem mỗi đồng
        // đến từ đâu. Có chúng thì bảng tổng kết in được "gạch trả bao nhiêu,
        // combo trả bao nhiêu, trụ lâu trả bao nhiêu" — mà đó mới là câu trả lời
        // cho "điểm tính kiểu gì". Tổng ba sổ LUÔN bằng _score; đừng ai cộng vào
        // _score mà quên cộng sổ, nếu không bảng tổng kết nói dối.
        this._ptBricks   = 0;
        this._ptCombo    = 0;
        this._ptTurns    = 0;

        // Hiệu ứng cộng điểm: con số trên HUD BÒ tới _score thay vì nhảy phắt,
        // và phần vừa cộng được gom lại thành một dòng "+n" bay lên.
        this._scoreShown = 0;
        this._scoreTick  = 0;
        this._gainAcc    = 0;
        this._gainT      = 0;
        this._pending    = 0;
        this._padX       = this._W / 2;
        this._nextPadX   = -1;
        this._turnT      = 0;
        this._aiming     = false;
        this._aimAng     = Math.PI / 2;
        this._parts      = [];

        // ── trạng thái vật phẩm / mục tiêu ngắn hạn của MỘT ván ──
        this._boltTurns  = 0;   // còn mấy lượt nữa hết hiệu lực x2 sát thương
        this._pushQueued = 0;   // mấy viên gem đã ăn mà chưa tiêu
        this._combo      = 0;   // số gạch vỡ trong lượt đang chơi
        this._bestCombo  = 0;
        this._runBricks  = 0;   // gạch phá được trong ván này (cho mốc +1 bóng)
        this._nextMilestone = BQ_BRICKS_PER_BALL;
        this._steelSeen  = false;  // đã hiện lời nhắc về thép chưa
        this._itemsTook  = 0;      // vật phẩm nhặt trong ván (cho thống kê career)
        this._runNoted   = false;  // ván này đã chốt sổ vào BQProfile chưa

        this._chapter = 1;   // chương đang chơi, dùng cho độ khó + tông nền

        // Trả nền về tông chương 1. Phải dừng bộ đếm
        // chuyển tông trước: chơi lại ngay giữa lúc nó đang chạy thì nó tiếp tục
        // kéo màu về tông chương CŨ đè lên tông vừa đặt lại.
        this.unschedule(this._toneStep);
        this._tone = this._toneOf(this._toneChapter());
        this._drawBg();
        this._clearBanner();

        // Xoá dư âm rung màn của ván trước. Phải stopAllActions TRƯỚC khi đặt lại
        // vị trí: một cú rung đang chạy dở sẽ ghi đè lên setPosition ở khung sau
        // và bỏ cả màn hình lệch chỗ suốt ván mới.
        this.stopAllActions();
        this.setPosition(0, 0);
        this._clearFloats();

        // Ba hàng mở màn, sinh theo độ khó của LƯỢT 1 chứ không theo lượt hiện
        // tại: sân lúc vào phải đọc được ngay, không phải một bức tường máu cao.
        for (var i = 0; i < BQ_SEED_ROWS; i++) this._insertRow(this._makeRow(1));
        this._relayout(false);

        this._padTo(this._padX);
        this._padShow(true);
        this._setOverlay(false);

        // ── BOOSTER ĐÃ MUA ──
        //
        // Tiêu ở ĐÂY chứ không ở lúc bấm PLAY trong sảnh: bấm PLAY rồi bấm back
        // ngay là mất trắng một món đã trả kim cương, và người chơi sẽ nhớ đúng
        // chuyện đó chứ không nhớ mười ván chạy trơn tru. Tới dòng này thì bàn cờ
        // đã dựng xong, ván chắc chắn bắt đầu.
        //
        // 'power' cố ý dùng lại đúng cơ chế _boltTurns của viên sét nhặt trong
        // bàn — thêm một đường sát thương thứ hai chỉ để phục vụ một món hàng là
        // nhân đôi số chỗ có thể sai mà không thêm gì cho người chơi.
        this._shield = false;
        if (BQProfile.useProp('ammo'))   this._ballsOwned += BQ_BOOST_AMMO;
        if (BQProfile.useProp('power'))  this._boltTurns = Math.max(this._boltTurns, BQ_BOOST_POWER);
        if (BQProfile.useProp('shield')) this._shield = true;

        // Bàn thử. Đặt SAU khi ván đã dựng xong và TRƯỚC _updateHUD, để HUD vẽ ra
        // đúng con số đã bơm chứ không phải số 0 rồi mới nhảy ở lượt kế.
        if (BQ_CHEAT.on) {
            if (BQ_CHEAT.startTurn > 0) {
                this._turn    = BQ_CHEAT.startTurn;
                this._chapter = bqChapter(this._turn);
                this._tone    = this._toneOf(this._chapter);
                this._drawBg();
            }
            if (BQ_CHEAT.gems > 0) BQProfile.addGems(BQ_CHEAT.gems);
        }
        this._soakRuns    = this._soakRuns    || 0;  // số ván bộ soak đã chơi
        this._soakRescues = this._soakRescues || 0;  // số lần cứu ở vạch chết

        this._updateHUD();

        BrickQuestSoundEngine.playStart();
    },

    // ── máy tự chơi (chỉ bàn thử, xem BQ_CHEAT) ─────────────────────

    /**
     * Chọn góc bắn cho một lượt của máy.
     *
     * Nhắm vào viên gạch THẤP NHẤT: đó cũng là viên sắp chạm vạch chết, nên máy
     * chơi theo đúng thứ tự ưu tiên của người, và ván soak kéo dài đủ lâu để lộ
     * ra thứ cần lộ. Nhắm viên bất kỳ thì tường dâng đều và ván nào cũng chết ở
     * quanh lượt 30 — không bao giờ tới được chương thứ hai.
     *
     * Vẫn cộng một chút nhiễu: bắn y hệt một góc mỗi lượt thì bóng đi lại đúng
     * một đường và cả những nhánh va chạm khác (tường bên, gạch tam giác, laser)
     * không bao giờ được chạm tới.
     */
    _soakAim: function () {
        var best = null, r, c, b;
        for (r = this._grid.length - 1; r >= 0 && !best; r--) {
            for (c = 0; c < this._cols; c++) {
                b = this._grid[r] && this._grid[r][c];
                if (b && !BQAssets.isItem(b.kind)) {
                    best = { x: this._cellX(c), y: this._cellY(r) };
                    break;
                }
            }
        }
        // Sân trắng (mọi thứ còn lại đều là vật phẩm): bắn thẳng lên, hàng sau
        // sẽ tuồn vào và lượt kế lại có đích.
        if (!best) best = { x: this._padX, y: this._H };

        // _setAim lo phần kẹp góc và ép hướng lên; nhiễu cộng SAU nó rồi kẹp lại,
        // chứ không cộng vào toạ độ đích — cộng vào toạ độ thì độ lệch góc phụ
        // thuộc khoảng cách, gạch càng gần thì lệch càng dữ.
        this._setAim(cc.p(best.x, Math.max(best.y, this._ballY + 40)));
        this._aimAng += (Math.random() - 0.5) * 0.35;   // ±10 độ

        var minRad = BQ_AIM_MIN_DEG * Math.PI / 180;
        if (this._aimAng < minRad) this._aimAng = minRad;
        if (this._aimAng > Math.PI - minRad) this._aimAng = Math.PI - minRad;
    },

    /**
     * Một nhịp của máy tự chơi. Gọi ở cuối mỗi khung hình.
     *
     * Chỉ hành động ở hai trạng thái đứng yên chờ người: 'aim' (bắn) và 'over'
     * (bấm nút trên bảng tổng kết). Mọi trạng thái khác là lúc mô phỏng đang
     * chạy, chen vào là hỏng chính cái đang muốn đo.
     */
    _soakStep: function (dt) {
        this._soakT = (this._soakT || 0) + dt;

        if (this._state === 'aim') {
            if (this._soakT < 0.12) return;   // thở một nhịp cho mắt theo kịp
            this._soakT = 0;
            this._soakAim();
            this._fire();
            return;
        }

        if (this._state === 'over') {
            if (this._soakT < 1.6) return;    // đủ lâu để bảng tổng kết vẽ xong
            this._soakT = 0;
            this._soakRuns++;
            cc.log('BQ_SOAK run=' + this._soakRuns + ' end turn=' + this._turn +
                   ' score=' + this._score + ' rescues=' + this._soakRescues +
                   ' nodes=' + this.getChildrenCount());
            this._tapOver(cc.p(this._W / 2, this._H / 2));
        }
    },

    _clearGrid: function () {
        for (var r = 0; r < this._grid.length; r++) {
            for (var c = 0; c < this._cols; c++) {
                if (this._grid[r][c]) this._dropBlock(this._grid[r][c]);
            }
        }
        this._grid = [];

        for (var i = 0; i < this._balls.length; i++) {
            // Cùng lý do với _endTurn: gỡ xong thì buông con trỏ.
            if (this._balls[i].sp) {
                this._balls[i].sp.removeFromParent();
                this._balls[i].sp = null;
            }
        }
        this._balls = [];

        // Dọn mảnh vỡ còn đang bay của ván trước — mỗi mảnh tự removeSelf khi xong,
        // nhưng bắt đầu ván mới thì phải xoá ngay, không để chúng chạy action tiếp.
        this._clearShards();
    },

    // ── sinh gạch ───────────────────────────────────────────────────

    /**
     * Dựng một viên gạch (chưa đặt vào lưới, chưa đặt vị trí).
     *
     * Nhãn số máu là CON của chính sprite gạch, không phải node riêng: một hàng
     * tụt xuống là một lệnh moveTo cho mỗi viên, nếu nhãn tách rời thì phải nhân
     * đôi số lệnh và hai thứ vẫn có cơ hội lệch nhau một frame. Nhãn được co
     * ngược lại 1/scale để chữ vẫn ra đúng cỡ điểm dù gạch bị thu nhỏ.
     */
    _spawnBlock: function (kind, shape, hp) {
        var b = {
            kind: kind, shape: shape || '', hp: hp || 0,
            tier: -1, sp: null, lbl: null,
            life: 0,      // chỉ thép dùng: còn mấy lượt nữa thì gỉ
            k: 1,         // tỉ lệ gốc của sprite, để nảy hình xong trả đúng cỡ về
            flashT: -99   // mốc thời gian lần nảy hình gần nhất
        };

        if (kind === 'tri') {
            b.tier = bqHpColor(hp);
            b.sp = BQAssets.makeTri(shape, b.tier);
        } else if (kind === 'sq') {
            b.tier = bqHpColor(hp);
            b.sp = BQAssets.makeSquare(b.tier);
        } else if (BQAssets.isItem(kind)) {
            // plus / ball3 / bolt / gem — vật phẩm, không nảy bóng, không có máu.
            b.sp = BQAssets.makeItem(kind);
        } else {
            // laser_h / laser_v / bomb / steel — đồ hoạ riêng, không đổi theo máu.
            b.sp = BQAssets.makeSpecial(kind);
        }
        this.addChild(b.sp, 1);
        b.k = b.sp.getScale();
        if (BQAssets.isItem(kind)) this._haloItem(b);

        if (kind === 'steel') {
            // Thép ĐEO SỐ ĐẾM NGƯỢC. Đây là câu trả lời cho "gạch không phá được
            // mà không biết làm sao": con số nói thẳng rằng nó sẽ tự biến mất sau
            // mấy lượt nữa, nên người chơi thôi phí bóng vào nó và đi lo chỗ khác.
            // Màu cam để không ai nhầm nó với số MÁU màu trắng của gạch thường —
            // hai con số này nghĩa hoàn toàn khác nhau.
            b.life = this._steelLife;
            this._attachLabel(b, '' + b.life, cc.color(255, 190, 90));

            // Lời nhắc luật, đúng một lần mỗi ván, ngay lúc viên thép đầu tiên
            // ra đời. Đặt ở đây chứ không ở _makeRow vì đây là chỗ DUY NHẤT thép
            // được tạo, nên không có nhánh nào lọt.
            if (!this._steelSeen) {
                this._steelSeen = true;
                this._steelHint();
            }
        } else if (!BQAssets.isItem(kind)) {
            this._attachLabel(b, '' + b.hp, cc.color(255, 255, 255));
        }
        return b;
    },

    _attachLabel: function (b, text, col) {
        var cs = b.sp.getContentSize();
        var k  = b.sp.getScale();
        var lbl = new cc.LabelTTF(text, BQ_FONT, 24);
        lbl.setColor(col || cc.color(255, 255, 255));

        // Với tam giác, đẩy chữ về phía GÓC VUÔNG: đó là phần đặc của viên gạch.
        // Để giữa ô thì nửa số chữ nằm trên vùng trong suốt, đọc không ra.
        var ox = 0, oy = 0;
        if (b.kind === 'tri') {
            ox = (b.shape === 'br' || b.shape === 'tr') ?  0.16 : -0.16;
            oy = (b.shape === 'tr' || b.shape === 'tl') ?  0.16 : -0.16;
        }
        lbl.setPosition(cs.width * (0.5 + ox), cs.height * (0.5 + oy));
        lbl.setScale(k > 0 ? 1 / k : 1);
        b.sp.addChild(lbl, 2);
        b.lbl = lbl;
    },

    /**
     * Quầng sáng thở nhè nhẹ sau lưng một viên vật phẩm.
     *
     * Vì sao cần: sau khi phóng to vật phẩm lên cỡ BQ_PICK_R, chúng đã to gần
     * bằng ô gạch, nên cái khác biệt "ăn được / phải đập" lại mờ đi đúng lúc
     * vừa được làm rõ. Quầng sáng trả lại khác biệt đó bằng HAI tín hiệu mà
     * gạch không bao giờ có: nó phát sáng, và nó động đậy.
     *
     * Màu quầng lấy ĐÚNG màu chữ bay lên lúc nhặt (xem _takeItem). Nhìn thấy
     * vòng tím là biết sắp có "+3 BALLS", vòng lơ là kim cương — người chơi
     * chọn được mục tiêu ưu tiên từ trước khi bắn, không phải nhớ mặt bốn ảnh.
     *
     * Ba chi tiết kỹ thuật buộc phải làm đúng:
     *  • Quầng là CON của sprite vật phẩm, không phải node rời. _relayout gọi
     *    stopAllActions() trên từng sprite gạch mỗi lượt; stopAllActions chỉ
     *    tác động lên chính node đó chứ không lan xuống con, nên nhịp thở sống
     *    sót qua mọi lần tụt hàng. Node rời thì còn phải tự đi theo từng cú
     *    moveTo — nhân đôi số lệnh và chắc chắn có lúc lệch một khung hình.
     *  • Vẽ MỘT LẦN quanh gốc (0,0) rồi đặt node vào tâm ảnh, nhịp thở là
     *    setScale. Tuyệt đối không clear()+vẽ lại mỗi khung: rác cc.p làm hỏng
     *    bộ nhớ SpiderMonkey rồi SIGSEGV giữa ván.
     *  • z = -1 để quầng nằm sau ảnh gốc — art gốc vẫn là thứ nhìn thấy, quầng
     *    chỉ là nền.
     */
    _haloItem: function (b) {
        var cs = b.sp.getContentSize();
        var col = BQ_ITEM_GLOW[b.kind] || cc.color(255, 235, 150);
        // Bán kính tính theo TỈ LỆ ảnh chứ không theo số pixel cố định, vì bốn
        // ảnh gốc không cùng cỡ (bq_bolt là 134 px, ba cái kia 61-63 px). Sprite
        // đã được co về đúng ITEM_TW = 46, mà node con nằm trong hệ toạ độ đã co
        // đó, nên 0.40 * bề ngang ảnh luôn quy ra 0.40 * 46 = 18,4 đơn vị màn —
        // giống hệt nhau cho cả bốn món, không phải chỉnh tay từng cái.
        //
        // Nhờ vậy vòng nét ở r * 1.16 rơi đúng ~21 đơn vị, tức gần trùng
        // BQ_PICK_R = 20: cái vòng sáng CHÍNH LÀ vùng nhặt được vẽ ra, bóng lướt
        // qua mép vòng là ăn. Người chơi ngắm theo cái nhìn thấy là ngắm đúng.
        var r = Math.min(cs.width, cs.height) * 0.40;

        var dn = new cc.DrawNode();
        dn.drawDot(cc.p(0, 0), r * 1.30, cc.color(col.r, col.g, col.b, 26));
        dn.drawDot(cc.p(0, 0), r * 1.02, cc.color(col.r, col.g, col.b, 46));
        // drawCircle: (tâm, bán kính, góc, số đoạn, nối tâm, bề dày, màu) — BẢY
        // tham số. Nhét màu vào ô thứ sáu là ra NaN và ném lỗi câm.
        dn.drawCircle(cc.p(0, 0), r * 1.16, 0, 28, false, 2, cc.color(col.r, col.g, col.b, 165));
        dn.setPosition(cs.width / 2, cs.height / 2);
        b.sp.addChild(dn, -1);

        // Lệch pha theo vị trí sinh ra để cả hàng không nở bóp cùng nhịp — cùng
        // nhịp thì nhìn ra một cái đèn nháy chứ không ra mấy món đồ rời.
        dn.setScale(0.94);
        dn.runAction(cc.sequence(
            cc.delayTime(0.35 * Math.random()),
            cc.repeatForever(cc.sequence(
                cc.scaleTo(0.62, 1.10),
                cc.scaleTo(0.62, 0.94)
            ))
        ));
    },

    /**
     * Một hàng mới cho lượt `turn`.
     *
     * Ba ràng buộc, theo đúng thứ tự quan trọng:
     *  • LUÔN còn ít nhất một ô trống. Hàng đặc kín bịt hẳn đường lên, và vì tường
     *    cứ tụt xuống nên chỉ cần một hàng như vậy là ván coi như xong.
     *  • Gạch đặc biệt ĐÈ LÊN một viên thường đã có chứ không chiếm thêm ô trống —
     *    thêm ô mới sẽ phá mất mật độ mà bqRowFill vừa quyết định.
     *  • Thép và viên +1 lấy ô trống, nhưng chỉ khi sau đó vẫn còn ô trống khác.
     */
    _makeRow: function (turn) {
        var row = [], c, i;
        for (c = 0; c < this._cols; c++) row.push(null);

        var fill   = bqRowFill(turn);
        var triC   = bqTriChance(turn);
        var filled = [];
        for (c = 0; c < this._cols; c++) {
            if (Math.random() < fill) filled.push(c);
        }
        while (filled.length >= this._cols) {
            filled.splice(Math.floor(Math.random() * filled.length), 1);
        }
        // Hàng rỗng trơn làm ván loãng hẳn một lượt, ép lấy một viên.
        if (filled.length === 0) filled.push(Math.floor(Math.random() * this._cols));

        for (i = 0; i < filled.length; i++) {
            c = filled[i];
                // Màn đầu (turn <= 4) không cho gạch dày: một viên dày sớm là bức
            // tường máu cao chắn đường, đúng thứ làm người mới nản.
            var thick = (turn > 4) && (Math.random() < BQ_THICK_CHANCE);
            // Truyền hoả lực hiện có vào: máu gạch bị kẹp theo số bóng, xem
            // bqBlockHp. _pending là bóng vừa nhặt trong lượt này, cộng vào luôn
            // vì hàng mới chỉ chạm mặt người chơi ở lượt SAU, lúc _pending đã
            // nhập kho.
            var hp = bqBlockHp(turn, thick, this._ballsOwned + this._pending);
            if (Math.random() < triC) {
                var sh = BQ_TRI_SHAPES[Math.floor(Math.random() * BQ_TRI_SHAPES.length)];
                row[c] = this._spawnBlock('tri', sh, hp);
            } else {
                row[c] = this._spawnBlock('sq', '', hp);
            }
        }

        if (Math.random() < bqSpecialChance(turn)) {
            c = filled[Math.floor(Math.random() * filled.length)];
            // `filled` và `row` được dựng cạnh nhau ngay trên, nên về lý ô này luôn
            // có gạch. Vẫn gác, vì nếu một ngày ai đó chèn thêm luật vào giữa thì
            // hỏng ở đây là hỏng lúc SINH HÀNG — ván đứng hình ngay lượt sau chứ
            // không báo gì, đúng kiểu lỗi tốn cả buổi để truy.
            if (!row[c]) return row;
            var keep = row[c].hp;
            this._dropBlock(row[c]);
            var kinds = ['laser_h', 'laser_v', 'bomb'];
            row[c] = this._spawnBlock(kinds[Math.floor(Math.random() * kinds.length)], '', keep);
        }

        var empties = [];
        for (c = 0; c < this._cols; c++) if (!row[c]) empties.push(c);

        if (empties.length >= 2 && Math.random() < bqSteelChance(turn)) {
            i = Math.floor(Math.random() * empties.length);
            row[empties[i]] = this._spawnBlock('steel', '', 0);
            empties.splice(i, 1);
        }

        var plusEvery = (turn > 0 && turn <= BQ_PLUS_EARLY_UNTIL)
            ? BQ_PLUS_EARLY_EVERY : BQ_PLUS_EVERY;
        if (empties.length >= 2 && turn % plusEvery === 0) {
            i = Math.floor(Math.random() * empties.length);
            row[empties[i]] = this._spawnBlock('plus', '', 0);
            empties.splice(i, 1);
        }

        // Vật phẩm phụ: nhiều nhất một viên mỗi hàng, và chỉ khi vẫn còn ô trống
        // khác. Xem bqExtraItem để biết vì sao ba thứ mở khoá lệch lượt nhau.
        if (empties.length >= 2) {
            var extra = bqExtraItem(turn);
            if (extra) {
                i = Math.floor(Math.random() * empties.length);
                row[empties[i]] = this._spawnBlock(extra, '', 0);
                empties.splice(i, 1);
            }
        }

        return row;
    },

    /**
     * Hàng gạch kế tiếp.
     *
     * Còn giữ hàm bọc một dòng dù chỉ còn một chế độ: đây là CỬA DUY NHẤT sinh
     * hàng mới, và _reset lẫn _endTurn đều đi qua nó. Gọi thẳng _makeRow ở hai
     * chỗ thì lần sau ai thêm luật "cứ 50 lượt chèn một hàng thép" sẽ sửa đúng
     * một chỗ và quên chỗ kia.
     */
    _nextRow: function () {
        return this._makeRow(this._turn);
    },

    /** Đưa một hàng vào đỉnh lưới. Mọi hàng cũ tự động lùi xuống một chỉ số. */
    _insertRow: function (row) {
        for (var c = 0; c < this._cols; c++) {
            // Đặt sẵn ở hàng -1 (ngay trên đỉnh) để cú tụt xuống có chỗ mà đi từ.
            if (row[c]) row[c].sp.setPosition(this._cellX(c), this._cellY(-1));
        }
        this._grid.unshift(row);

        // Cắt các hàng rỗng ở đáy, nếu không mảng phình mãi và vòng quét lân cận
        // phải kiểm những chỉ số không bao giờ có gì.
        while (this._grid.length > 0 && this._rowEmpty(this._grid[this._grid.length - 1])) {
            this._grid.pop();
        }
    },

    _rowEmpty: function (row) {
        for (var c = 0; c < this._cols; c++) if (row[c]) return false;
        return true;
    },

    _relayout: function (animate) {
        for (var r = 0; r < this._grid.length; r++) {
            for (var c = 0; c < this._cols; c++) {
                var b = this._grid[r][c];
                // Phải kiểm cả b.sp chứ không chỉ b: _dropBlock đặt sp = null rồi
                // mới có nơi khác gỡ ô khỏi lưới, nên tồn tại một nhịp mà ô còn
                // giữ một viên gạch đã mất hình. Bốn dòng dưới đều deref b.sp, và
                // deref null ở đây là ném lỗi giữa vòng update, tức mất hẳn khung
                // hình — cả bức tường đứng im trong khi bóng vẫn bay.
                if (!b || !b.sp) continue;
                var x = this._cellX(c), y = this._cellY(r);
                if (animate) {
                    // stopAllActions ở đây có thể cắt ngang cú NẢY HÌNH (_flash)
                    // đang chạy dở và bỏ viên gạch lại ở cỡ phóng to vĩnh viễn.
                    // Nên luôn trả về tỉ lệ gốc trước khi chạy lệnh mới.
                    b.sp.stopAllActions();
                    b.sp.setScale(b.k);
                    b.sp.runAction(cc.moveTo(BQ_DESCEND_T, x, y));
                } else {
                    b.sp.stopAllActions();
                    b.sp.setScale(b.k);
                    b.sp.setPosition(x, y);
                }
            }
        }
    },

    // ── back về sảnh giữa ván ───────────────────────────────────────

    /**
     * Nút "< LOBBY" góc trên trái + phím back cứng đều đưa về SẢNH Brick Quest.
     *
     * Không dùng _addBackButton chung: nó bật popup "EXIT GAME?" rồi rời hẳn khỏi
     * game về danh sách. Brick Quest CÓ sảnh (mua booster, điểm danh, xem kỷ lục),
     * nên bấm back mà văng ra tận danh sách game là mất một bậc điều hướng — muốn
     * mua một món booster phải tải lại cả game. Galaxy Wing đã sửa đúng như vậy;
     * đây là bản sao cùng cách làm.
     *
     * Vùng chạm đọc this._backRect chứ không phải biến bắt trong closure: banner
     * về muộn thì cả HUD tụt xuống, mà closure thì giữ mãi toạ độ của lần dựng
     * đầu — nút vẽ một chỗ còn bấm được ở chỗ khác, kiểu lỗi không ai đoán ra.
     *
     * Phím back cứng phải NUỐT sự kiện: listener của menu (fixed priority 1) vẫn
     * còn sống và sẽ bật popup thoát app nếu để sự kiện chạy tiếp.
     *
     * ── CẢ HAI LỐI ĐỀU PHẢI HỎI TRƯỚC (task #353) ───────────────────────
     * Trước bản này cả nút và phím back đều gọi thẳng _quitToLobby: một cú chạm
     * lỡ tay ở góc trên trái, hoặc một cú back theo phản xạ, là mất cả ván đang
     * chơi mà không có đường quay lại — kim cương cuối ván chỉ trả ở _endGame nên
     * bỏ ván giữa chừng là mất trắng phần thưởng. Giờ cả hai đi qua
     * _showQuitConfirm.
     *
     * PHÍM BACK CỨNG VẪN Ở onKeyReleased, không phải onKeyPressed: Android chỉ
     * phát được back ở nhịp nhả, bắt ở nhịp nhấn là bắt hụt và bấm back không có
     * gì xảy ra.
     */
    _initBackToLobby: function () {
        var self = this;

        this._backDn = new cc.DrawNode();
        this.addChild(this._backDn, 100);

        this._backLbl = new ccui.Text('< LOBBY', BQ_FONT, 15);
        this._backLbl.setColor(cc.color(255, 255, 255));
        this.addChild(this._backLbl, 101);

        this._layoutBack();

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var r = self._backRect;
                if (!r) return false;
                var loc = t.getLocation();
                if (loc.x >= r.x && loc.x <= r.x + r.w && loc.y >= r.y && loc.y <= r.y + r.h) {
                    self._showQuitConfirm();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(touch, this);

        var key = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._showQuitConfirm();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(key, this);
    },

    /**
     * Hỏi "bỏ ván này?" trước khi về sảnh (task #353).
     *
     * ── BA ĐƯỜNG KHÔNG HỎI, và vì sao ────────────────────────────────────
     *  • 'waitad'  — popup quảng cáo hồi sinh đang chiếm màn. Chồng thêm một hộp
     *    thoại nữa lên đó là hai hộp tranh nhau một cú chạm.
     *  • 'over'    — ván đã chốt sổ, điểm và kim cương đã vào ví ở _endGame. Không
     *    còn gì để mất thì hỏi là hỏi thừa, và một câu hỏi thừa dạy người chơi bấm
     *    YES theo phản xạ — đúng thói quen làm cho câu hỏi THẬT mất tác dụng.
     *  • lượt 0 và 0 điểm — vừa vào bàn, chưa bắn phát nào.
     *
     * ── HAI CÁI BẪY ĐÃ TRÁNH ─────────────────────────────────────────────
     *  1. cc.director.pause() DỪNG cả scheduler lẫn action, nên popup này KHÔNG
     *     có hoạt cảnh nảy vào: chạy scaleTo sau khi đã pause là một khung hình
     *     đứng ở tỉ lệ 0,6 rồi treo ở đó. Hiện thẳng, không nảy.
     *  2. Phải resume TRƯỚC runScene ở nhánh YES. Đổi cảnh trong lúc director còn
     *     paused thì sảnh dựng xong nhưng không có nhịp update nào chạy — sảnh
     *     đứng hình, và không còn ai để bấm resume nữa.
     *
     * Listener gắn theo NODE popup (scene-graph priority): node con được phát sự
     * kiện trước node cha, nên phím back lúc này đóng hộp thoại chứ không rơi
     * xuống listener của chính lớp game và mở thêm một hộp nữa.
     */
    _showQuitConfirm: function () {
        var self = this;
        if (this._dead || this._leaving || this._quitDlg) return;
        if (this._state === 'waitad') return;
        if (this._state === 'over' || (this._turn === 0 && this._score === 0)) {
            this._quitToLobby();
            return;
        }

        var W = this._W, H = this._H;
        var dlg = new cc.Node();
        dlg.setPosition(0, 0);
        this.addChild(dlg, 200);
        this._quitDlg = dlg;

        cc.director.pause();

        // Nền mờ phủ TRỌN 0.._H0 kể cả dải banner: banner là View của Android nằm
        // đè lên mặt GL nên nó vẫn hiện, nhưng nền game phía sau nó mà không tối
        // đi thì nhìn ra ngay là tấm che bị hụt một dải.
        var dim = new cc.DrawNode();
        dim.drawSolidRect(cc.p(0, 0), cc.p(W, this._H0), cc.color(6, 8, 20, 214));
        dlg.addChild(dim, 0);

        var pw = Math.min(W - 36, 396), ph = 236;
        var px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
        var pop = BQUi.popup(pw, ph);
        pop.setAnchorPoint(cc.p(0, 0));
        pop.setPosition(cc.p(px, py));
        dlg.addChild(pop, 1);

        var mk = function (str, x, y, size, col, font) {
            var t = new ccui.Text(str, font || BQ_FONT, size);
            t.setAnchorPoint(cc.p(0.5, 0.5));
            t.setPosition(x, y);
            t.setColor(col);
            dlg.addChild(t, 3);
            return t;
        };

        mk('QUIT THIS RUN?', W / 2, py + ph - 44, 24,
           cc.color(255, 214, 120), BQ_FONT_TITLE);
        // Nói ra CÁI GIÁ, không chỉ nói ra hành động. Người chơi cần biết bỏ ván
        // thì mất gì mới quyết được, mà cái mất lớn nhất là kim cương cuối ván.
        mk('SCORE ' + this._score + '  -  TURN ' + this._turn,
           W / 2, py + ph - 78, 16, cc.color(200, 216, 248));
        mk('YOU LOSE THIS RUN AND ITS GEMS', W / 2, py + ph - 102, 12,
           cc.color(255, 150, 150));

        var bw = Math.min(158, (pw - 66) / 2), bh = 56, by = py + 30;
        var yesX = Math.round(W / 2 - bw - 11);
        var noX  = Math.round(W / 2 + 11);

        // Hai nút CÙNG CỠ, chỉ khác cỡ CHỮ. "KEEP PLAYING" dài gấp ba "QUIT" nên
        // nới nút theo chữ là ra hai nút lệch cỡ, mà mắt đọc cái to hơn thành cái
        // "đúng" — ở đây thì đúng thật, nhưng đó là một tín hiệu vô tình chứ không
        // phải cố ý, và lần sau đổi chữ là nó lật ngược. Hạ cỡ chữ thì cân bằng
        // đến từ chỗ mình kiểm soát được.
        var btn = function (x, label, col, size) {
            // panelThin chứ không button: cap inset của Scale9 tính bằng pixel ảnh
            // gốc nên nút cao 56 vẫn đeo viền 16 mỗi mép, chỉ chừa 24 đơn vị ruột
            // cho chữ 22 — đúng kiểu "viền đè vào chữ" đã phải sửa khắp sảnh.
            var sp = BQUi.panelThin(bw, bh, 0.5);
            sp.setAnchorPoint(cc.p(0, 0));
            sp.setPosition(cc.p(x, by));
            dlg.addChild(sp, 2);
            mk(label, x + bw / 2, by + bh / 2, size, col);
        };
        btn(yesX, 'QUIT',         cc.color(255, 150, 150), 22);
        btn(noX,  'KEEP PLAYING', cc.color(140, 255, 190), 15);

        var close = function () {
            if (self._quitDlg !== dlg) return;
            self._quitDlg = null;
            if (self._quitTouch) {
                cc.eventManager.removeListener(self._quitTouch);
                self._quitTouch = null;
            }
            if (self._quitKey) {
                cc.eventManager.removeListener(self._quitKey);
                self._quitKey = null;
            }
            if (dlg.getParent()) dlg.removeFromParent();
            cc.director.resume();
        };

        this._quitTouch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                if (event && event.stopPropagation) event.stopPropagation();
                var loc = touch.getLocation();
                var hit = function (x) {
                    return loc.x >= x && loc.x <= x + bw &&
                           loc.y >= by && loc.y <= by + bh;
                };
                if (hit(yesX)) {
                    close();               // resume nằm trong close, TRƯỚC runScene
                    self._quitToLobby();
                } else if (hit(noX)) {
                    close();
                } else if (loc.x < px || loc.x > px + pw ||
                           loc.y < py || loc.y > py + ph) {
                    // Chạm ra ngoài khung = KHÔNG bỏ ván. Đường thoát mặc định của
                    // một hộp thoại luôn phải là đường an toàn.
                    close();
                }
                return true;
            }
        });
        cc.eventManager.addListener(this._quitTouch, dlg);

        this._quitKey = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                close();
                if (ev && ev.stopPropagation) ev.stopPropagation();
            }
        });
        cc.eventManager.addListener(this._quitKey, dlg);
    },

    /**
     * Đặt lại chỗ nút back theo _H hiện tại. Gọi lại mỗi khi banner đổi chiều cao.
     *
     * Vẽ lại _backDn ở đây là an toàn dù có luật "đừng clear rồi vẽ lại DrawNode":
     * luật đó nói về việc vẽ lại MỖI KHUNG HÌNH (rác cc.p làm hỏng bộ nhớ
     * SpiderMonkey). Đây chạy vài lần cả ván, đúng lúc chiều cao banner đổi.
     */
    _layoutBack: function () {
        var bw = 96, bh = 34, bx = 8, by = this._H - bh - 8;
        this._backRect = { x: bx, y: by, w: bw, h: bh };

        this._backDn.clear();
        this._backDn.drawSolidRect(cc.p(bx, by), cc.p(bx + bw, by + bh), cc.color(30, 30, 50, 210));
        this._backDn.drawPoly([cc.p(bx, by), cc.p(bx + bw, by), cc.p(bx + bw, by + bh), cc.p(bx, by + bh)],
                              cc.color(0, 0, 0, 0), 1.5, cc.color(180, 200, 255, 200));

        UIUtils.setOpticalCenter(this._backLbl, bx + bw / 2, by + bh / 2, 15, BQ_FONT);
    },

    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;

        // Chốt sổ TRƯỚC khi đổi cảnh.
        //
        // Trước bản này `last` và `bricks` chỉ được ghi ở _gameOver, nên bỏ ván
        // giữa chừng là mọi thứ vừa làm bốc hơi: về sảnh thấy LAST RUN 0, BRICKS 0.
        // Đúng câu chủ dự án chê "thoát ra lobby cũng ko có thông số" — không phải
        // sảnh thiếu ô hiển thị, mà là không ai ghi số vào.
        //
        // Bỏ ván vẫn là một ván đã chơi, gạch đã phá là gạch đã phá, và kỷ lục
        // điểm vẫn phải được công nhận. Cố ý KHÔNG trả kim cương ở đây: thưởng
        // chỉ trả ở _endGame, nếu không thì "chơi 30 giây rồi bấm back" lặp lại
        // là cách kiếm kim cương nhanh nhất game.
        if (this._career) {
            if (this._turn > 0) {
                this._career.last = this._score;
                if (this._score > this._best) {
                    this._best = this._score;
                    this._saveInt(BQ_BEST_KEY, this._best);
                }
                // Và chốt luôn vào hồ sơ bền, để bảng thành tích ngoài sảnh
                // (task #225) đếm cả những ván bỏ dở. _noteCareer tự chặn gọi
                // hai lần, nên bấm back ngay sau bảng kết thúc không cộng đúp.
                this._noteCareer();
            }
            this._saveCareer();
        }

        // Đặt cờ chết NGAY chứ không đợi onExit: runScene của cocos không đổi cảnh
        // tức thì mà xếp hàng tới cuối khung hình, nên giữa lúc này và onExit vẫn
        // còn vài mili giây để một callback quảng cáo kịp chen vào.
        this._dead = true;
        cc.director.runScene(new BrickQuestGameScene());
    },

    // ── điều khiển ──────────────────────────────────────────────────

    /**
     * Kéo ngón để ngắm, thả ra là bắn.
     *
     * Hướng lấy từ BỆ PHÓNG tới ngón chứ không phải từ điểm chạm đầu tới ngón:
     * bệ đứng sát đáy nên đường ngắm luôn đi qua chỗ ngón tay, người chơi trỏ vào
     * đúng viên gạch muốn đánh là được. Kiểu ná cao su (kéo ngược) đòi hỏi phải
     * dịch nghĩa trong đầu, và ở game này mắt đang bận đọc bức tường.
     *
     * swallowTouches để false: nút BACK đăng ký listener riêng trên cùng node và
     * phải còn nhận được chạm của nó.
     */
    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (touch) {
                var l = touch.getLocation();

                // Góc trên trái là nút BACK. Nhả vùng đó ra cho nó, và ngắm từ
                // sát đỉnh màn thì cũng chẳng để làm gì.
                if (l.x < 110 && l.y > self._H - 52) return false;

                if (self._state === 'over') { self._tapOver(l); return true; }
                if (self._state !== 'aim')  return false;

                self._aiming = true;
                self._setAim(l);
                return true;
            },
            onTouchMoved: function (touch) {
                if (self._aiming) self._setAim(touch.getLocation());
            },
            onTouchEnded: function () {
                if (!self._aiming) return;
                self._aiming = false;
                self._fire();
            },
            onTouchCancelled: function () {
                self._aiming = false;
                self._aimDn.clear();
            }
        });
        cc.eventManager.addListener(this._touchLsn, this);
    },

    /**
     * Góc bị kẹp BQ_AIM_MIN_DEG độ ở cả hai bên và luôn hướng lên.
     *
     * Ngón kéo xuống dưới bệ thì không có góc nào hợp lệ để nội suy, nên rơi thẳng
     * về góc biên cùng phía — người chơi vẫn thấy đường ngắm nhúc nhích theo tay
     * chứ không thấy nó biến mất.
     */
    _setAim: function (loc) {
        var dx = loc.x - this._padX;
        var dy = loc.y - this._ballY;
        var minRad = BQ_AIM_MIN_DEG * Math.PI / 180;
        var ang;

        if (dy <= 0) {
            ang = (dx >= 0) ? minRad : Math.PI - minRad;
        } else {
            ang = Math.atan2(dy, dx);
            if (ang < minRad) ang = minRad;
            if (ang > Math.PI - minRad) ang = Math.PI - minRad;
        }
        this._aimAng = ang;
    },

    _fire: function () {
        if (this._state !== 'aim') return;

        this._state    = 'fire';
        this._turnT    = 0;
        this._nextPadX = -1;
        this._landed   = 0;
        this._balls    = [];
        this._combo    = 0;   // combo đo theo TỪNG lượt bắn, xem _addCombo
        this._aimDn.clear();

        var vx = Math.cos(this._aimAng) * BQ_BALL_SPEED;
        var vy = Math.sin(this._aimAng) * BQ_BALL_SPEED;

        // Màu bóng đổi theo lượt: một dấu hiệu rẻ tiền cho thấy ván đang tiến, vì
        // bức tường thì lượt nào cũng na ná lượt nào. Trước đây skin đã mua ghim
        // một màu cố định; skin bị gỡ nên vòng xoay năm màu là đường duy nhất.
        var tier = 1 + (this._turn % 5);

        // Giãn cách rời bệ co lại khi băng dài — xem bqBallGap. Tính MỘT lần
        // ngoài vòng lặp: nó chỉ phụ thuộc độ dài băng.
        var gap = bqBallGap(this._ballsOwned);

        for (var i = 0; i < this._ballsOwned; i++) {
            var sp = BQAssets.makeBall(tier);
            sp.setPosition(this._padX, this._ballY);
            this.addChild(sp, 8);
            this._balls.push({
                x: this._padX, y: this._ballY,
                vx: vx, vy: vy,
                delay: i * gap,
                landed: false, done: false, anchor: false,
                sp: sp
            });
        }

        this._padShow(false);
        BrickQuestSoundEngine.playLaunch();
    },

    // ── vòng lặp ────────────────────────────────────────────────────

    /**
     * Lưới an toàn cho cả khung hình.
     *
     * JSB KHÔNG bắt hộ ngoại lệ ném ra giữa update: một lỗi là mọi khung hình sau
     * đó mất trắng, và trên máy nó hiện ra đúng như "game đứng hình" chứ không có
     * dòng báo lỗi nào. Bản này vừa thêm vật phẩm, combo và thép biết gỉ — tức là
     * thêm mấy đường chạy mới đụng vào lưới gạch — nên cái chụp lỗi ở đây đáng
     * giá hơn hẳn so với trước. Cùng khuôn với GalaxyWingGameLayer.
     */
    update: function (dt) {
        // unscheduleUpdate ở onExit ăn ngay, nhưng runScene chỉ đổi cảnh ở CUỐI
        // khung hình — nên vẫn còn đúng một nhịp update chạy sau khi _quitToLobby
        // đã quyết định rời đi. Nhịp đó đụng vào sprite sắp bị thả.
        if (this._dead) return;
        try {
            // Bàn thử chạy nhanh bằng cách gọi THÊM khung, không phải bằng cách
            // nhân dt — xem ghi chú soakSpeed ở BQ_CHEAT. Kẹp trần 8 để một số
            // gõ nhầm không biến máy thành đứng hình.
            var laps = bqSoak() ? Math.max(1, Math.min(8, BQ_CHEAT.soakSpeed)) : 1;
            for (var i = 0; i < laps; i++) this._updateFrame(dt);
        } catch (err) {
            this._onFrameError(err);
        }
    },

    _onFrameError: function (err) {
        this._errCount = (this._errCount || 0) + 1;
        // In MỘT LẦN. Lỗi giữa update gần như luôn lặp lại ở mọi khung sau; in hết
        // thì 60 dòng một giây đẩy trôi mất chính cái stack đầu tiên.
        if (this._errCount > 1) return;

        var msg = (err && err.message) ? err.message : String(err);
        cc.log('BQ_FRAME_ERROR turn=' + this._turn + ' state=' + this._state +
               ' rows=' + (this._grid ? this._grid.length : -1) +
               ' balls=' + (this._balls ? this._balls.length : -1) +
               ' bolt=' + this._boltTurns + ' :: ' + msg);
        if (err && err.stack) cc.log('BQ_FRAME_ERROR stack :: ' + err.stack);
    },

    _updateFrame: function (dt) {
        if (!this._ready) return;

        // Kẹp trần dt: app vừa quay lại từ nền có thể trả về cả giây. Một giây ở
        // 900 px/s là 900 px trong một frame — số substep cần thiết vọt lên và cả
        // đàn bóng nhảy qua nửa sân.
        if (dt > 0.05) dt = 0.05;

        this._clock += dt;
        this._stepFx(dt);
        this._tickScoreFx(dt);

        if (this._state === 'fire' || this._state === 'settle') {
            this._stepTurn(dt);
        } else if (this._state === 'drop') {
            this._dropT -= dt;
            if (this._dropT <= 0) this._state = 'aim';
        }

        this._drawAim();
        this._drawFx();
        this._drawWarn();

        if (bqSoak()) this._soakStep(dt);
    },

    _stepTurn: function (dt) {
        this._turnT += dt;
        var overtime = this._turnT > BQ_TURN_LIMIT;

        var waiting = 0, allDone = true, i, b;

        for (i = 0; i < this._balls.length; i++) {
            b = this._balls[i];
            // Quả neo (quả đầu tiên chạm sàn) đã done ngay lúc chạm và đứng yên
            // tại chỗ, không có gì để bước tiếp.
            if (b.done) continue;
            allDone = false;

            if (b.delay > 0) {
                b.delay -= dt;
                waiting++;
                continue;
            }
            if (b.landed) {
                this._slide(b, dt);
                continue;
            }
            this._moveBall(b, dt, overtime);
        }

        // Quả cuối vừa rời bệ thì lượt chuyển sang pha thu bóng.
        if (this._state === 'fire' && waiting === 0) this._state = 'settle';

        this._syncBalls();
        if (allDone) this._endTurn();
    },

    /**
     * Chia nhỏ bước mô phỏng sao cho mỗi bước đi ngắn hơn bán kính bóng.
     *
     * Trần 16 bước là chốt chặn chi phí: nếu có gì đó đẩy vận tốc lên rất cao
     * (chế độ quá giờ cộng gia tốc chẳng hạn), số bước tính ra có thể vọt lên hàng
     * trăm và nhân với 60 quả bóng thì frame đó đứng hình.
     */
    _moveBall: function (b, dt, overtime) {
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        var steps = Math.ceil(sp * dt / (BQ_BALL_R * 0.6));
        if (steps < 1)  steps = 1;
        if (steps > 16) steps = 16;

        var h = dt / steps;
        for (var s = 0; s < steps; s++) {
            if (b.landed) return;
            this._substep(b, h, overtime);
        }
    },

    _substep: function (b, h, overtime) {
        if (overtime) b.vy -= BQ_OVERTIME_G * h;

        b.x += b.vx * h;
        b.y += b.vy * h;

        var bounced = false;
        if (b.x - BQ_BALL_R < this._left) {
            b.x = this._left + BQ_BALL_R;
            b.vx = Math.abs(b.vx);
            bounced = true;
        } else if (b.x + BQ_BALL_R > this._right) {
            b.x = this._right - BQ_BALL_R;
            b.vx = -Math.abs(b.vx);
            bounced = true;
        }
        if (b.y + BQ_BALL_R > this._gridTop) {
            b.y = this._gridTop - BQ_BALL_R;
            b.vy = -Math.abs(b.vy);
            bounced = true;
        }
        if (bounced) {
            BrickQuestSoundEngine.playWall();
            if (!overtime) this._retune(b);
        }

        if (b.y - BQ_BALL_R <= this._floorY) { this._land(b); return; }

        this._hitBlocks(b, overtime);
    },

    /**
     * Giữ nguyên độ lớn vận tốc, và ép hướng bay luôn có thành phần dọc.
     *
     * Ngưỡng 12%: dưới mức đó quả bóng đi gần như song song với sàn, nảy qua nảy
     * lại giữa hai vách mà không bao giờ chạm hàng gạch nào. Nó không phải bế tắc
     * toán học — cuối cùng BQ_TURN_LIMIT vẫn cứu — nhưng người chơi phải ngồi nhìn
     * 13 giây không có gì xảy ra, và đó là lỗi tệ hơn.
     */
    _retune: function (b) {
        var s = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (s < 1e-6) { b.vx = 0; b.vy = BQ_BALL_SPEED; return; }

        b.vx = b.vx / s * BQ_BALL_SPEED;
        b.vy = b.vy / s * BQ_BALL_SPEED;

        var minVy = BQ_BALL_SPEED * 0.12;
        if (Math.abs(b.vy) < minVy) {
            var sy = (b.vy >= 0) ? 1 : -1;
            var sx = (b.vx >= 0) ? 1 : -1;
            b.vy = sy * minVy;
            b.vx = sx * Math.sqrt(BQ_BALL_SPEED * BQ_BALL_SPEED - minVy * minVy);
        }
    },

    /**
     * Va chạm với gạch, chỉ quét 9 ô quanh vị trí bóng.
     *
     * Quét cả lưới thì mỗi substep là ~70 phép thử, nhân 4 substep, nhân 60 quả
     * bóng, nhân 60 frame — hơn một triệu phép thử mỗi giây cho một game mà máy
     * đích là điện thoại đời cũ. Tra theo chỉ số hàng/cột đưa con số đó về 9.
     */
    _hitBlocks: function (b, overtime) {
        var r0 = this._rowAt(b.y), c0 = this._colAt(b.x);
        var best = null, bestR = 0, bestC = 0, bestB = null;

        for (var r = r0 - 1; r <= r0 + 1; r++) {
            if (r < 0 || r >= this._grid.length) continue;
            for (var c = c0 - 1; c <= c0 + 1; c++) {
                if (c < 0 || c >= this._cols) continue;
                var blk = this._grid[r][c];
                if (!blk) continue;

                var bx = this._cellX(c), by = this._cellY(r);

                // Vật phẩm KHÔNG nảy bóng: chạm là ăn rồi biến mất. Cho nó nảy
                // thì nó thành vật cản, ngược hẳn ý nghĩa của một phần thưởng.
                if (BQAssets.isItem(blk.kind)) {
                    var dx = b.x - bx, dy = b.y - by;
                    var rr = BQ_BALL_R + BQ_PICK_R;
                    if (dx * dx + dy * dy <= rr * rr) this._takeItem(r, c);
                    continue;
                }

                var hit = (blk.kind === 'tri')
                    ? bqCircleTri(b.x, b.y, BQ_BALL_R, bx, by, this._half, this._half, blk.shape)
                    : bqCircleBox(b.x, b.y, BQ_BALL_R, bx, by, this._half, this._half);
                if (!hit) continue;

                if (!best || hit.depth > best.depth) {
                    best = hit; bestR = r; bestC = c; bestB = blk;
                }
            }
        }
        if (!best) return;

        // Chỉ phản xạ khi bóng đang ĐI VÀO mặt gạch. Đã đi ra rồi mà vẫn lật dấu
        // thì nó bị hút ngược trở lại và dính luôn vào viên gạch đó.
        var vd = b.vx * best.nx + b.vy * best.ny;
        if (vd < 0) {
            b.vx -= 2 * vd * best.nx;
            b.vy -= 2 * vd * best.ny;
        }
        // Đẩy hẳn ra khỏi khối, dư nửa pixel để substep sau không thấy lún nữa.
        b.x += best.nx * (best.depth + 0.5);
        b.y += best.ny * (best.depth + 0.5);

        if (!overtime) this._retune(b);
        this._damage(bestR, bestC, bestB);
    },

    // ── gạch mất máu ────────────────────────────────────────────────

    _damage: function (r, c, blk) {
        var x = this._cellX(c), y = this._cellY(r);

        if (blk.kind === 'steel') {
            // Thép không ăn sát thương từ bóng. Dùng tiếng vách chứ không tiếng
            // chạm gạch để TAI biết ngay cú đó không sinh lợi gì — cùng một thông
            // điệp với con số đếm ngược màu cam mà MẮT đọc được.
            BrickQuestSoundEngine.playWall();
            this._flash(blk);
            return;
        }

        // x2 khi đang có bolt. Trừ thẳng vào máu chứ không gọi _damage hai lần:
        // gọi hai lần sẽ tính combo hai lần và bắn hai chùm hạt cho một cú chạm.
        blk.hp -= (this._boltTurns > 0) ? BQ_BOLT_DMG : 1;

        if (blk.hp > 0) {
            BrickQuestSoundEngine.playHit(blk.hp);
            this._refreshBlock(blk);
            this._flash(blk);
            // Một chấm loé đúng chỗ chạm. Trần hạt trong _burst tự lo phần tràn,
            // nên cứ gọi thoải mái ở đường chạy nóng này.
            this._burst(x, y, 1, blk.tier);
            return;
        }

        var kind = blk.kind;
        BrickQuestSoundEngine.playBreak();
        this._burst(x, y, 8, blk.tier);
        this._shatter(x, y, blk.tier, this._half);
        this._killBlock(r, c);
        this._addCombo(x, y);

        // Dây chuyền chỉ đi MỘT tầng: laser nổ ra không kích hoạt laser khác. Cho
        // dây chuyền nhiều tầng thì một cú chạm may mắn quét sạch nửa sân và cả
        // đường cong độ khó thành vô nghĩa.
        if (kind === 'laser_h') {
            BrickQuestSoundEngine.playLaser(); this._shake(BQ_SHAKE_MAG); this._clearRow(r);
        } else if (kind === 'laser_v') {
            BrickQuestSoundEngine.playLaser(); this._shake(BQ_SHAKE_MAG); this._clearCol(c);
        } else if (kind === 'bomb') {
            BrickQuestSoundEngine.playBomb(); this._shake(BQ_SHAKE_MAG * 1.6); this._clearAround(r, c);
        }
    },

    /**
     * Nảy hình viên gạch một cái khi trúng đòn.
     *
     * Sprite của cocos lấy gốc ở TÂM (anchor 0.5), nên setScale phóng quanh tâm
     * đúng như mong muốn — không phải lồng thêm node như mấy chỗ khác trong app.
     * Nhãn số là con của sprite nên phóng theo, và đó là chủ ý: cả viên gạch nảy
     * một cái chứ không phải cái khung nảy còn con số đứng im.
     *
     * Có cửa chặn BQ_FLASH_GAP vì đây là đường chạy nóng nhất của cả game.
     */
    _flash: function (blk) {
        if (!blk.sp) return;
        if (this._clock - blk.flashT < BQ_FLASH_GAP) return;
        blk.flashT = this._clock;
        blk.sp.stopAllActions();
        blk.sp.setScale(blk.k);
        blk.sp.runAction(cc.sequence(
            cc.scaleTo(0.05, blk.k * 1.14),
            cc.scaleTo(0.07, blk.k)
        ));
    },

    /**
     * Đếm combo trong một lượt và khoe ra ở các mốc 5.
     *
     * Combo ở đây KHÔNG phải "phá liên tiếp không hụt" — cả đàn bóng bay cùng lúc
     * nên không có khái niệm hụt. Nó là "một lượt bắn dọn được bao nhiêu viên",
     * tức đo trực tiếp chất lượng cú ngắm. Đó mới là thứ người chơi điều khiển
     * được, và vì thế mới đáng thưởng.
     */
    _addCombo: function (x, y) {
        this._combo++;
        if (this._combo > this._bestCombo) this._bestCombo = this._combo;
        if (this._combo >= BQ_COMBO_MIN && this._combo % 5 === 0) {
            this._floatText('COMBO x' + this._combo, x, y,
                            cc.color(255, 225, 120), 22);
            BrickQuestSoundEngine.playCombo(this._combo);
        }
    },

    /** Đổi texture theo bậc máu mới và cập nhật nhãn. Không tạo sprite mới. */
    _refreshBlock: function (blk) {
        if (blk.lbl) blk.lbl.setString('' + blk.hp);

        var tier = bqHpColor(blk.hp);
        if (tier === blk.tier) return;
        blk.tier = tier;
        if (blk.kind === 'sq')      BQAssets.setSquareTier(blk.sp, tier);
        else if (blk.kind === 'tri') BQAssets.setTriTier(blk.sp, blk.shape, tier);
        // laser/bomb giữ nguyên đồ hoạ riêng của chúng — đó là thứ báo cho người
        // chơi biết ô đó đáng đánh, không được để nó chìm vào bảng màu chung.
    },

    _killBlock: function (r, c) {
        var b = this._grid[r][c];
        if (!b) return;
        this._grid[r][c] = null;
        this._dropBlock(b);
        this._career.bricks++;
        this._runBricks++;
        this._addScore(BQ_PT_PER_BRICK, 'bricks');

        // Mốc gạch → thêm một quả bóng. Cộng vào _pending chứ không vào
        // _ballsOwned: _endTurn mới là chỗ duy nhất được phép đổi số bóng, và
        // đàn bóng của lượt ĐANG BAY đã tạo xong rồi, cộng vào đó cũng vô nghĩa.
        if (this._runBricks >= this._nextMilestone) {
            this._nextMilestone += BQ_BRICKS_PER_BALL;
            this._pending++;
            this._floatText('+1 BALL', this._W / 2, this._H * 0.42,
                            cc.color(150, 255, 170), 24);
            BrickQuestSoundEngine.playPickup();
            this._updateHUD();
        }
    },

    _dropBlock: function (b) {
        if (b.sp) { b.sp.stopAllActions(); b.sp.removeFromParent(); b.sp = null; }
        b.lbl = null;
    },

    /**
     * Một ô bị thuốc nổ dọn. Dùng chung cho laser hàng, laser cột và bom.
     *
     * Hai luật ở đây đều là sửa lỗi cũ, không phải nới số:
     *
     *  • THÉP GIỜ CHẾT. Trước kia laser và bom đều bỏ qua thép, với lý do "nó
     *    không phá được thì phải không phá được với tất cả". Nghe thì chặt chẽ,
     *    nhưng hệ quả là người chơi không có MỘT nước đi nào xử lý được thép, mà
     *    thép lại là thứ duy nhất giết họ. Luật mới đầy đủ và vẫn nhất quán:
     *    "bóng không phá nổi thép, thuốc nổ thì được, để lâu thì nó tự gỉ".
     *
     *  • VẬT PHẨM ĐƯỢC NHẶT chứ không bị xoá. Laser quét ngang một hàng có viên
     *    +3 bóng mà làm nó bốc hơi thì phần thưởng biến thành hình phạt cho cú
     *    đánh hay nhất lượt.
     *
     * KHÔNG kích hoạt dây chuyền: laser trong vùng nổ chỉ chết chứ không bắn
     * tiếp. Dây chuyền nhiều tầng thì một cú may quét sạch nửa sân.
     */
    _clearCell: function (r, c) {
        var b = this._grid[r][c];
        if (!b) return;
        if (BQAssets.isItem(b.kind)) { this._takeItem(r, c); return; }

        var x = this._cellX(c), y = this._cellY(r);
        // Thép chưa bao giờ ăn đòn nên tier vẫn là -1, mà -1 thì _shardColor kẹp
        // về bậc 0 màu lơ — mảnh vỡ ra xanh lơ trong khi tấm thép màu xám. Bậc 7
        // (xám xanh) là bậc gần đúng tông nhất, dùng chung với _rustSteel để hai
        // đường chết của thép nhìn giống nhau.
        var tier = (b.kind === 'steel') ? 7 : b.tier;
        this._burst(x, y, 4, tier);
        this._shatter(x, y, tier, this._half);
        this._killBlock(r, c);
        this._addCombo(x, y);
    },

    _clearRow: function (r) {
        for (var c = 0; c < this._cols; c++) this._clearCell(r, c);
    },

    _clearCol: function (c) {
        for (var r = 0; r < this._grid.length; r++) this._clearCell(r, c);
    },

    _clearAround: function (r0, c0) {
        for (var r = r0 - 1; r <= r0 + 1; r++) {
            if (r < 0 || r >= this._grid.length) continue;
            for (var c = c0 - 1; c <= c0 + 1; c++) {
                if (c < 0 || c >= this._cols) continue;
                this._clearCell(r, c);
            }
        }
    },

    // ── vật phẩm ────────────────────────────────────────────────────

    /**
     * Ăn một vật phẩm.
     *
     * Mọi hiệu ứng ĐỔI CẤU TRÚC LƯỚI đều bị hoãn tới cuối lượt (xem _pushQueued).
     * Lý do: hàm này chạy giữa vòng va chạm, trong khi vài chục quả bóng đang bay
     * và vị trí của chúng vừa được tính theo lưới hiện tại. Xáo lưới ngay tại đây
     * thì bóng bỗng nằm lọt trong lòng một viên gạch vừa trôi tới, và tuy
     * bqCircleBox có nhánh đẩy ra cho trường hợp đó, cả đàn bóng sẽ giật một cái
     * rất khó hiểu. Cộng bóng thì an toàn vì _pending chỉ được tiêu ở _endTurn.
     */
    _takeItem: function (r, c) {
        var b = this._grid[r][c];
        if (!b) return;
        var kind = b.kind;
        var x = this._cellX(c), y = this._cellY(r);

        this._grid[r][c] = null;
        this._dropBlock(b);
        this._career.picks++;
        this._itemsTook++;
        this._burst(x, y, 6);

        if (kind === 'ball3') {
            this._pending += 3;
            this._floatText('+3 BALLS', x, y, cc.color(230, 170, 255), 21);
            BrickQuestSoundEngine.playPickup();
        } else if (kind === 'bolt') {
            this._boltTurns = BQ_BOLT_TURNS;
            this._floatText('POWER x2', x, y, cc.color(255, 130, 130), 21);
            BrickQuestSoundEngine.playPower();
        } else if (kind === 'gem') {
            // Viên kim cương giờ làm HAI việc, và đó là chủ ý.
            //
            // Trước bản này nó chỉ đẩy tường lên một hàng — một viên tên là "kim
            // cương" mà không cho kim cương nào là lời hứa hụt, nhất là khi sảnh
            // đã có cửa hàng booster tính bằng kim cương. Giờ nó vừa cứu thế cờ
            // vừa nạp ví, tức là nối vòng kinh tế NGAY TRONG BÀN chứ không bắt
            // người chơi đợi tới bảng kết thúc mới thấy tiền.
            //
            // Trả vào ví NGAY (addGems ghi localStorage) chứ không cộng dồn chờ
            // cuối ván: bị crash hay bị tắt app giữa ván thì thứ đã nhặt vẫn còn.
            // Một lượt hiếm khi ăn quá một viên nên chi phí ghi không đáng kể.
            this._pushQueued++;
            BQProfile.addGems(BQ_GEM_PICK);
            this._floatText('+' + BQ_GEM_PICK + ' GEMS', x, y, cc.color(130, 210, 255), 21);
            BrickQuestSoundEngine.playPower();
        } else {
            this._pending++;
            this._floatText('+1 BALL', x, y, cc.color(150, 255, 170), 20);
            BrickQuestSoundEngine.playPickup();
        }
        this._updateHUD();
    },

    // ── thu bóng, kết lượt ──────────────────────────────────────────

    /**
     * Quả ĐẦU TIÊN chạm sàn quyết định vị trí bệ phóng lượt sau — luật của bản
     * gốc, giữ nguyên. Nó biến việc "chọn góc bắn" thành việc chọn cả góc bắn LẪN
     * chỗ đứng lượt sau, và đó là toàn bộ chiều sâu chiến thuật của game.
     */
    _land: function (b) {
        b.landed = true;
        b.y = this._ballY;
        this._landed++;

        if (this._nextPadX < 0) {
            var x = b.x;
            if (x < this._left + BQ_BALL_R)  x = this._left + BQ_BALL_R;
            if (x > this._right - BQ_BALL_R) x = this._right - BQ_BALL_R;
            this._nextPadX = x;
            b.x = x;
            b.anchor = true;   // đứng yên tại chỗ, không trượt đi đâu
            b.done   = true;
        }

        if (this._landed >= this._balls.length) BrickQuestSoundEngine.playCollect();
    },

    _slide: function (b, dt) {
        var dx = this._nextPadX - b.x;
        var step = BQ_SLIDE_SPD * dt;
        if (Math.abs(dx) <= step) {
            b.x = this._nextPadX;
            b.done = true;
            if (b.sp) { b.sp.removeFromParent(); b.sp = null; }
        } else {
            b.x += (dx > 0 ? step : -step);
        }
    },

    _syncBalls: function () {
        for (var i = 0; i < this._balls.length; i++) {
            var b = this._balls[i];
            if (b.sp) b.sp.setPosition(b.x, b.y);
        }
    },

    _endTurn: function () {
        for (var i = 0; i < this._balls.length; i++) {
            // Buông con trỏ ngay sau khi gỡ. Mảng _balls bị vứt ở dòng dưới nên về
            // lý không ai còn cầm được, nhưng một quả bóng đang dở dang vẫn có thể
            // nằm trong biến cục bộ của _stepTurn ở khung hình này — và gỡ lần thứ
            // hai một node đã thả chính là kiểu crash của Galaxy Wing task #172.
            if (this._balls[i].sp) {
                this._balls[i].sp.removeFromParent();
                this._balls[i].sp = null;
            }
        }
        this._balls = [];

        // RANH GIỚI LƯỢT — chỗ duy nhất an toàn để đổi hình học sân giữa ván.
        // Đàn bóng vừa bị dọn sạch ở trên và hàng mới chưa chen vào, nên dời cả
        // bức tường lúc này không có quả bóng nào để làm hỏng. Xem _onBannerHeight.
        this._flushBanner();

        if (this._nextPadX >= 0) this._padX = this._nextPadX;
        this._ballsOwned = Math.min(BQ_BALLS_MAX, this._ballsOwned + this._pending);
        this._pending = 0;
        this._turn++;
        this._career.turns++;

        // Bolt hết dần theo lượt. Giảm ở đây chứ không ở lúc bắn: người chơi ăn
        // bolt giữa lượt thì phải được hưởng nốt phần còn lại của chính lượt đó,
        // nếu không thì cú ăn được ngay trước khi quả cuối rơi coi như mất trắng.
        if (this._boltTurns > 0) this._boltTurns--;

        this._rustSteel();     // thép già thêm một lượt, hết hạn thì vỡ
        this._dropStrayItems(); // vật phẩm tụt quá vạch thì mất, KHÔNG giết người

        // Gem tiêu ở đây: đẩy cả tường lên một hàng TRƯỚC khi hàng mới sinh ra,
        // nên hiệu quả người chơi nhìn thấy là "lượt này tường không tụt".
        if (this._pushQueued > 0) { this._pushQueued--; this._pushUp(); }

        BrickQuestSoundEngine.playDescend();
        this._insertRow(this._nextRow());
        this._relayout(true);

        // ── ĐIỂM CUỐI LƯỢT ──
        //
        // Sống sót qua lượt thứ n đáng giá n*BQ_PT_PER_TURN, cộng thưởng combo.
        // Thang TĂNG DẦN theo lượt chứ không phẳng, vì đó là cách duy nhất để một
        // ván vô tận có đường cong: lượt 40 khó hơn lượt 4 rất nhiều, trả cùng
        // một số điểm thì bảng điểm chỉ đo được "ai ngồi lâu hơn". Phần gạch đã
        // trả riêng ở _killBlock, nên bắn giỏi và trụ lâu là hai đường ăn điểm
        // độc lập — người chơi chọn được lối chơi của mình.
        //
        // Tính TRƯỚC khi xét vạch chết: lượt vừa rồi người chơi đã đánh xong, có
        // thua ở nhịp tường tụt cũng không được phép nuốt điểm của nó.
        //
        // Tách làm HAI khoản và NÓI RA từng khoản (task #352). Trước đây cả hai
        // gộp thành một cú cộng câm vào _score, nên người chơi thấy con số nhảy
        // một phát mà không biết vì cái gì — đúng câu "điểm chưa hiểu tính kiểu
        // gì". Giờ mỗi khoản bay lên một dòng có ghi luôn phép tính.
        var spt = bqSurvivePoints(this._turn);
        var cpt = bqComboPoints(this._combo);
        this._addScore(spt, 'turns');
        if (cpt > 0) this._addScore(cpt, 'combo');

        // Nới thời gian đọc (task #431): trước đây cả hai dòng chỉ sống 1,2 s —
        // bay lên 1,2 s rồi mờ ngay từ giây 0,54, đọc chưa hết phép tính thì chữ
        // đã nhạt. Giờ thêm BQ_TURN_TEXT_HOLD giây đứng lại nên tổng là 2,2 s và
        // chữ còn ĐẶC tới giây 1,54. Nhịp bay lên không đổi (xem _floatText).
        //
        // Dọn dòng của lượt trước TRƯỚC khi đẻ dòng mới, vì hai lượt bắn nhanh
        // cách nhau có thể ngắn hơn 2,2 s.
        this._clearTurnTexts();

        if (cpt > 0) {
            this._turnText('COMBO ' + this._combo + ' x' + BQ_PT_COMBO +
                           ' = +' + cpt, this._W / 2, this._H * 0.30,
                           cc.color(255, 225, 120), 19, 1.2,
                           BQ_TURN_TEXT_HOLD);
        }
        this._turnText('TURN ' + this._turn + ' x' + BQ_PT_PER_TURN +
                       ' = +' + spt, this._W / 2, this._H * 0.25,
                       cc.color(150, 215, 255), 17, 1.2,
                       BQ_TURN_TEXT_HOLD);

        if (this._bestCombo >= BQ_COMBO_MIN && this._combo === this._bestCombo) {
            // Chỉ khoe khi lượt vừa rồi LẬP kỷ lục combo của ván, không khoe mọi
            // lượt: khoe mãi thì con số hết nghĩa và chữ che mất bức tường.
            // Dòng này KHÔNG nới thời gian — nó chỉ khoe, không có phép tính nào
            // để đọc — nhưng vẫn đóng dấu để lượt sau dọn cùng một nhịp.
            this._turnText('BEST COMBO ' + this._bestCombo, this._W / 2,
                           this._H * 0.34, cc.color(255, 210, 110), 20);
        }

        if (this._wallAtDeathLine()) { this._gameOver(); return; }

        var ch = bqChapter(this._turn);
        if (ch !== this._chapter) { this._chapter = ch; this._chapterUp(); }

        this._padTo(this._padX);
        this._padShow(true);
        this._updateHUD();

        // Nhật ký bàn thử. Bao gồm SỐ NODE của layer: rò node là kiểu hỏng duy
        // nhất không có triệu chứng nào khác — game vẫn chạy đúng, chỉ chậm dần
        // rồi hết RAM sau vài trăm lượt. Con số này phải đứng yên.
        if (bqSoak()) {
            cc.log('BQ_SOAK turn=' + this._turn +
                   ' score=' + this._score +
                   ' ch=' + this._chapter +
                   ' rows=' + this._grid.length +
                   ' balls=' + this._ballsOwned +
                   ' bricks=' + this._runBricks +
                   ' nodes=' + this.getChildrenCount());
        }

        this._state = 'drop';
        this._dropT = BQ_DESCEND_T;
    },

    /**
     * Thép già thêm một lượt; hết hạn thì gỉ và vỡ ra.
     *
     * Đây là nửa còn lại của cách sửa lỗi "gạch không phá được" (nửa kia là cho
     * thuốc nổ phá được thép, xem _clearCell). Vì hạn dùng luôn nhỏ hơn maxRows
     * ít nhất 3 hàng (bqSteelLife) và thép luôn sinh ra ở hàng 0, một viên thép
     * ở lượt thứ k nằm đúng hàng k — nên nó KHÔNG BAO GIỜ tồn tại đủ lâu để
     * xuống tới hàng maxRows. Chuyện "thép chạm vạch chết" từ nay là bất khả về
     * mặt toán học, chứ không phải chỉ khó xảy ra hơn.
     *
     * Quét ngược từ dưới lên: _killBlock chỉ gán null vào ô chứ không đụng cấu
     * trúc mảng, nhưng quét ngược vẫn là thói quen đúng khi vừa duyệt vừa xoá.
     */
    _rustSteel: function () {
        for (var r = this._grid.length - 1; r >= 0; r--) {
            for (var c = 0; c < this._cols; c++) {
                var b = this._grid[r][c];
                if (!b || b.kind !== 'steel') continue;

                b.life--;
                if (b.life > 0) {
                    if (b.lbl) b.lbl.setString('' + b.life);
                    continue;
                }
                var x = this._cellX(c), y = this._cellY(r);
                // Bậc màu 7 chỉ là để mảnh vỡ ra tông xám xanh cho hợp tấm thép;
                // thép không có bậc màu thật (b.tier để -1, mà -1 thì _shardColor
                // kẹp về bậc 0 màu lơ — sai tông hẳn).
                this._burst(x, y, 8, 7);
                this._shatter(x, y, 7, this._half);
                this._killBlock(r, c);
                BrickQuestSoundEngine.playBreak();
            }
        }
    },

    /**
     * Vật phẩm tụt quá vạch chết thì mất, và KHÔNG được tính là thua.
     *
     * Bản cũ để _wallAtDeathLine đếm cả ô vật phẩm, nghĩa là một viên "+1 bóng"
     * mà người chơi không với tới sẽ giết họ — phần thưởng hoá ra lại là cái bẫy.
     * Giờ nó chỉ lặng lẽ biến mất; mất phần thưởng đã là cái giá đủ rồi.
     */
    _dropStrayItems: function () {
        for (var r = this._grid.length - 1; r >= this._maxRows; r--) {
            if (r < 0) break;
            for (var c = 0; c < this._cols; c++) {
                var b = this._grid[r][c];
                if (!b || !BQAssets.isItem(b.kind)) continue;
                this._grid[r][c] = null;
                this._dropBlock(b);
            }
        }
    },

    /**
     * Gem: đẩy cả tường lên một hàng.
     *
     * Bỏ hàng TRÊN CÙNG khỏi mảng, thế là mọi hàng còn lại lùi một chỉ số, tức
     * lùi một ô ra XA vạch chết. Hàng trên cùng không có chỗ nào để đi tiếp (trên
     * nó là trần sân) nên nó vỡ — và đó chính là phần "đã tay" của vật phẩm này.
     *
     * Gọi ngay trước _insertRow trong _endTurn, nên tổng của hai việc là: tường
     * đứng nguyên chỗ cũ thay vì tụt xuống, kèm một hàng được dọn không công.
     */
    _pushUp: function () {
        if (!this._grid.length) return;

        var top = this._grid.shift();
        for (var c = 0; c < this._cols; c++) {
            var b = top[c];
            if (!b) continue;
            var x = this._cellX(c), y = this._cellY(0);
            if (!BQAssets.isItem(b.kind)) {
                var tier = (b.kind === 'steel') ? 7 : b.tier;
                this._burst(x, y, 5, tier);
                this._shatter(x, y, tier, this._half);
                this._career.bricks++;
                this._runBricks++;
                this._addScore(BQ_PT_PER_BRICK, 'bricks');
            }
            this._dropBlock(b);
        }

        this._shake(BQ_SHAKE_MAG);
        BrickQuestSoundEngine.playPush();
        this._floatText('WALL PUSHED UP', this._W / 2, this._H * 0.30,
                        cc.color(130, 210, 255), 20);
    },

    /**
     * Lời nhắc hiện ĐÚNG MỘT LẦN mỗi ván, lúc viên thép đầu tiên sinh ra.
     *
     * Chủ dự án báo đúng câu "gạch không phá được... ko biết làm sao?" — nghĩa là
     * ngoài chuyện luật cũ bất công, game còn chưa bao giờ NÓI luật cho người
     * chơi. Con số đếm ngược trên viên thép đã trả lời được một nửa; một dòng chữ
     * lúc gặp lần đầu trả lời nốt nửa còn lại.
     *
     * Thuần ASCII: font trong bundle chỉ có glyph ASCII, ký tự ngoài bảng đó ra ô
     * vuông trắng trên máy thật.
     */
    _steelHint: function () {
        this._floatText('STEEL: BALLS CANT BREAK IT', this._W / 2, this._H * 0.46,
                        cc.color(255, 190, 90), 19, 2.2);
        this._floatText('IT RUSTS AWAY - OR BLOW IT UP', this._W / 2, this._H * 0.42,
                        cc.color(255, 190, 90), 17, 2.4);
    },

    /**
     * Thua khi một ô GẠCH tụt tới hàng maxRows.
     *
     * Vật phẩm không tính (xem _dropStrayItems). Thép thì vẫn tính — nhưng nhờ
     * bqSteelLife nó không bao giờ xuống được tới đây nữa.
     */
    _wallAtDeathLine: function () {
        for (var r = this._maxRows; r < this._grid.length; r++) {
            for (var c = 0; c < this._cols; c++) {
                var b = this._grid[r][c];
                if (b && !BQAssets.isItem(b.kind)) return true;
            }
        }
        return false;
    },

    // ── cột mốc: chương ─────────────────────────────────────────────

    /**
     * Vừa bước sang chương mới.
     *
     * Ba việc, theo đúng thứ tự người chơi cảm nhận: NGHE (fanfare), THẤY (băng-rôn
     * + chùm sao gốc), rồi mới NHẬN (kim cương vào ví). Cộng ngay chứ không đợi
     * bấm — đây là phần thưởng cho việc sống sót, không phải một món quà phải đi
     * nhận, và ván vẫn đang chạy nên không có chỗ nào để bấm.
     *
     * Ván KHÔNG dừng lại: băng-rôn tự cuộn ra rồi cuộn vào trong khoảng 1,5 giây,
     * còn bóng và tường vẫn chạy. Dừng hẳn ván mỗi 25 lượt là cách chắc chắn nhất
     * để biến một cột mốc vui thành một cái cửa phải bấm qua.
     */
    _chapterUp: function () {
        // this._chapter đã được _endTurn đẩy lên chương MỚI trước khi gọi vào đây,
        // nên chương vừa hoàn thành là cái liền trước.
        var done = this._chapter - 1;
        var gems = bqChapterGems(done);

        BQProfile.addGems(gems);
        // Ghi ngay chương xa nhất, không đợi kết ván: tắt app giữa chừng thì
        // _endGame lẫn _quitToLobby đều không chạy, mà chương đã tới được là
        // thành tích đã có thật. Mỗi 25 lượt mới vào đây một lần nên lượt ghi
        // localStorage này không đáng kể.
        BQProfile.noteChapter(this._chapter);

        BrickQuestSoundEngine.playBest();
        this._toneFadeTo(this._chapter);
        // Dòng phụ phải NÓI RA chương là gì. Bản cũ chỉ in tên tông nền
        // ("DEEP BLUE"), nên chủ dự án thấy "CHAPTER 2 / DEEP BLUE" nhảy ra giữa
        // ván và hỏi đúng câu "ko hiểu là gì" — hai chữ đó không cho biết vì sao
        // nó hiện, cũng không cho biết mình vừa làm được gì. Ghép thêm số lượt đã
        // sống thì băng-rôn tự giải thích: chương = mỗi 25 lượt trụ được.
        // LẦN ĐẦU đổi chương thì dạy luật, những lần sau mới báo thành tích. Người
        // chơi chỉ hoang mang đúng một lần — lần đầu thấy chữ CHAPTER nhảy ra giữa
        // ván mà không hiểu nó ở đâu tới. Từ chương 3 trở đi họ đã biết rồi, lúc đó
        // câu "đã sống được N lượt" mới là thứ đáng đọc.
        var sub = (this._chapter === 2)
                ? ('EVERY ' + BQ_CHAPTER_LEN + ' TURNS = NEW CHAPTER')
                : (bqChapterDef(this._chapter).name + ' - ' +
                   (done * BQ_CHAPTER_LEN) + ' TURNS SURVIVED');
        this._showBanner('CHAPTER ' + this._chapter, sub, gems);

        BQFx.burst(this, BQFx.STAR, this._W / 2, this._H * 0.62, 67);
    },

    /**
     * Băng-rôn cột mốc: dải đen viền lơ của bản gốc, cuộn ra rồi cuộn vào.
     *
     * Cuộn theo CHIỀU DỌC (scaleY 0 → 1 → 0) chứ không trượt ngang: ảnh gốc rộng
     * đúng bằng màn hình nên trượt ngang thì hai đầu dải phải chui ra khỏi mép,
     * ăn mất một phần chữ ở giữa lúc đang bay. Co dọc thì cả dải luôn ở đúng chỗ.
     *
     * cc.Node co quanh chính gốc toạ độ của nó, mà mọi thứ bên trong đặt quanh
     * y = 0, nên chữ và ảnh cùng ép về tâm — đúng động tác một tấm băng-rôn mở ra.
     */
    _showBanner: function (title, sub, gems) {
        this._clearBanner();

        var h = Math.max(64, Math.min(96, Math.round(this._H * 0.10)));
        var node = new cc.Node();
        node.setPosition(this._W / 2, this._H * 0.60);
        node.setScaleY(0.02);
        this.addChild(node, 66);
        this._banner = node;

        var bg = BQUi.banner(this._W, h);
        bg.setAnchorPoint(cc.p(0.5, 0.5));
        node.addChild(bg, 0);

        var t = new ccui.Text(title, BQ_FONT_TITLE, 27);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(0, h * 0.20);
        t.setColor(cc.color(255, 255, 255));
        node.addChild(t, 1);

        var s = new ccui.Text(sub, BQ_FONT, 15);
        s.setAnchorPoint(cc.p(0.5, 0.5));
        s.setPosition(0, -h * 0.12);
        s.setColor(cc.color(130, 225, 255));
        node.addChild(s, 1);

        // Hàng kim cương: icon thật + số, căn giữa cả cụm quanh x = 0 để hai món
        // không bao giờ trôi khỏi nhau khi số tiền dài ra (60 -> 400).
        if (gems > 0) {
            var lbl = new ccui.Text('+' + gems, BQ_FONT, 16);
            lbl.setAnchorPoint(cc.p(0, 0.5));
            lbl.setColor(cc.color(150, 230, 255));

            var ic  = BQUi.gem(19);
            var tot = 19 + 6 + lbl.getContentSize().width;
            ic.setPosition(-tot / 2 + 9, -h * 0.34);
            lbl.setPosition(-tot / 2 + 25, -h * 0.34);

            node.addChild(ic, 1);
            node.addChild(lbl, 1);
        }

        // KHÔNG dùng cc.removeSelf() ở đuôi chuỗi. removeSelf giết node nhưng
        // this._banner vẫn trỏ vào cái xác đó; lần _clearBanner sau gọi
        // stopAllActions lên một native object đã bị thả và JSB ném
        // "Invalid Native Object". Bộ soak bắt được đúng chỗ này ở lượt 50 —
        // mốc chương, nơi băng-rôn tự tan xong rồi băng-rôn kế lại dọn nó.
        //
        // Tự dọn bằng callFunc thì con trỏ và node chết CÙNG một nhịp, nên
        // không còn cửa sổ nào để ai đó cầm nhầm cái xác.
        var self = this;
        node.runAction(cc.sequence(
            cc.scaleTo(0.16, 1, 1),
            cc.delayTime(1.25),
            cc.scaleTo(0.18, 1, 0.02),
            cc.callFunc(function () {
                if (self._banner === node) self._banner = null;
                if (node.getParent()) node.removeFromParent();
            })
        ));
    },

    /** Gỡ băng-rôn còn treo (chơi lại giữa chừng, hoặc thua ngay sau cột mốc). */
    _clearBanner: function () {
        var b = this._banner;
        this._banner = null;           // buông trước, để mọi đường thoát bên dưới
        if (!b) return;                // đều không để lại con trỏ treo

        // callFunc ở trên đã lo đường tan bình thường. Vẫn bọc try vì còn đường
        // chết thứ hai không đi qua nó: layer bị removeAllChildren lúc dọn cảnh
        // giết node mà không ai báo. Chạm vào xác đó là JSB ném ngay, và một cái
        // ném ở đây sẽ kéo sập cả khung hình chỉ vì một tấm băng-rôn.
        try {
            if (b.getParent()) b.removeFromParent();
        } catch (e) {
            /* node đã chết rồi — đúng cái ta muốn, không có gì phải dọn nữa */
        }
    },

    /**
     * Tường chạm vạch chết. Mời xem quảng cáo hồi sinh trước khi chốt ván.
     *
     * 'waitad' không khớp nhánh nào trong update lẫn trong xử lý chạm, nên màn hình
     * tự đứng yên trong lúc popup còn đó.
     */
    _gameOver: function () {
        var self = this;
        if (this._dead || this._leaving) return;

        // Bàn thử: máy không bấm được nút trong popup quảng cáo, mà 'waitad' thì
        // đứng im chờ bấm — để nguyên là bộ soak treo ở ván đầu tiên. Cứu tại chỗ
        // và chơi tiếp, có đếm số lần cứu để biết ván đã "gian" bao nhiêu.
        if (bqSoak() && BQ_CHEAT.immortal) {
            this._soakRescues++;
            cc.log('BQ_SOAK rescue #' + this._soakRescues + ' turn=' + this._turn +
                   ' chapter=' + this._chapter + ' rows=' + this._grid.length);
            this._revive();
            return;
        }

        // ── SAFETY NET (booster mua bằng kim cương) ──
        //
        // Tiêu TRƯỚC lời mời xem quảng cáo, cố ý. Người chơi đã trả 180 kim cương
        // cho đúng khoảnh khắc này; bắt họ xem hết 30 giây quảng cáo rồi mới nói
        // "à mà bạn có sẵn lá chắn" là biến món hàng thành một thứ vô dụng. Ngược
        // lại thì suất xem quảng cáo vẫn còn nguyên cho lần chạm vạch KẾ TIẾP —
        // hai đường cứu cộng lại chứ không loại nhau, và đó là thứ 180 kim cương
        // mua được: một ván dài gấp đôi.
        if (this._shield) {
            this._shield = false;
            this._floatText('SAFETY NET!', this._W / 2, this._H * 0.46,
                            cc.color(150, 230, 255), 26, 1.8);
            BrickQuestSoundEngine.playPower();
            this._revive();
            return;
        }

        this._state = 'waitad';
        this._padShow(false);
        BrickQuestSoundEngine.playGameOver();

        // KHÔNG còn quảng cáo chèn ở đây (#442).
        //
        // Trước đây chỗ này gọi CasualAds.gameOver, mà nhánh "bỏ qua" của nó đi thẳng
        // vào roundEnded: bấm NO trên popup hồi sinh là quảng cáo toàn màn bật lên
        // NGAY, cắt ngang đúng lúc người chơi đang chờ xem mình được bao nhiêu điểm và
        // bao nhiêu kim cương.
        //
        // Tệ hơn cái khó chịu: van giãn cách bên Java (minAdIntervalSeconds = 60) đóng
        // dấu mốc thời gian ngay lần chiếu đầu. Cú chiếu lúc vừa chết ăn luôn suất của
        // cú chạm PLAY AGAIN ngay sau đó — tức chỗ mình CỐ Ý đặt quảng cáo thì lần nào
        // cũng bị chặn. Cả ván giờ chỉ còn MỘT cú chiếu và nó nằm ở _tapOver.
        //
        // Tự dựng popup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng hai
        // việc "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà
        // giữ việc trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. Phần đếm
        // suất + canh giờ vẫn để CasualAds._playRevive lo, KHÔNG chép sang đây.
        //
        // canRevive() hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup,
        // bấm WATCH sẽ chẳng có gì chiếu.
        var onRevive = function () { self._revive(); };
        var onEnd    = function () { self._endGame(); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Sống lại: phá sạch mọi hàng đã tụt tới hoặc quá vạch chết, giữ nguyên lượt và
     * số bóng. Chỉ đẩy tường lên một hàng thì lượt sau nó lại chạm vạch ngay, mà
     * suất hồi sinh đã tiêu rồi.
     */
    _revive: function () {
        // Cửa hậu của quảng cáo: xem chú thích ở onExit. Hai hàm _revive/_endGame
        // là ĐÚNG hai chỗ mà CasualAds gọi ngược vào layer, nên đây là hai chỗ duy
        // nhất phải gác.
        if (this._dead || this._leaving || !this.getParent()) return;

        while (this._grid.length > this._maxRows) {
            var row = this._grid.pop();
            for (var c = 0; c < this._cols; c++) if (row[c]) this._dropBlock(row[c]);
        }
        this._relayout(false);

        this._padX = this._W / 2;
        this._padTo(this._padX);
        this._padShow(true);
        this._updateHUD();

        this._state = 'drop';
        this._dropT = BQ_DESCEND_T;
    },

    _endGame: function () {
        // Xem chú thích ở onExit: quảng cáo chèn cuối ván gọi vào đây SAU khi nó
        // đóng, mà nó có thể đóng lúc người chơi đã về sảnh từ lâu.
        if (this._dead || this._leaving || !this.getParent()) return;

        this._state = 'over';
        this._clearBanner();

        // Dòng giải thích điểm của lượt cuối giờ sống 2,2 s (task #431), mà quảng
        // cáo cuối ván không có fill thì nhảy vào đây gần như tức thì — để nguyên
        // là chữ "TURN 12 x5 = +60" nằm vắt ngang bảng tổng kết.
        this._clearTurnTexts();

        // Kỷ lục giờ đo bằng ĐIỂM, không đo bằng số lượt. Số lượt chỉ nói được
        // "ngồi lâu tới đâu"; điểm gộp cả gạch phá lẫn combo nên hai người trụ
        // cùng 30 lượt vẫn phân được ai chơi hay hơn. Khoá lưu cũng đã đổi sang
        // BQ_BEST_KEY = 'bq_best_score' để kỷ lục LƯỢT của bản cũ không bị đọc
        // nhầm thành điểm — 42 lượt mà hiện thành "BEST 42" cạnh điểm hàng nghìn
        // thì người chơi tưởng mình vừa mất kỷ lục.
        var isBest = this._score > this._best;
        if (isBest) {
            this._best = this._score;
            this._saveInt(BQ_BEST_KEY, this._best);
            BrickQuestSoundEngine.playBest();
        }

        this._career.games++;
        this._career.last = this._score;
        this._saveCareer();
        this._noteCareer();

        // Quy ĐIỂM ra kim cương, gửi vào ví bền (tiêu ở sảnh mua booster).
        var earned = BQProfile.runGems(this._score, isBest);
        BQProfile.addGems(earned);

        // Tiêu đề tách khỏi con số: trước kia chuỗi 'NEW BEST  1234' làm con số
        // trôi sang phải đúng lúc nó đáng được nhìn nhất.
        this._ovTitle.setString(isBest ? 'NEW BEST!' : 'RUN OVER');
        this._ovTitle.setColor(isBest ? cc.color(255, 214, 120)
                                      : cc.color(186, 202, 238));
        this._bigLbl.setString('' + this._score);
        this._bigLbl.setColor(isBest ? cc.color(255, 214, 120)
                                     : cc.color(255, 255, 255));

        // Ba hàng lấy số từ ba cuốn sổ của _addScore, nên cột phải cộng đúng
        // bằng con số to phía trên. Cột giữa nói CÁI GÌ sinh ra chỗ điểm đó —
        // kỷ lục combo là con số duy nhất trên bảng nói chơi HAY tới đâu chứ
        // không phải chơi LÂU tới đâu.
        this._ovRows[0].det.setString('' + this._runBricks);
        this._ovRows[0].pts.setString('' + this._ptBricks);
        this._ovRows[1].det.setString('BEST x' + this._bestCombo);
        this._ovRows[1].pts.setString('' + this._ptCombo);
        this._ovRows[2].det.setString(this._turn + ' TURNS');
        this._ovRows[2].pts.setString('' + this._ptTurns);

        this._ovGemLbl.setString('+' + earned);

        this._setOverlay(true, 'PLAY AGAIN');
        this._updateHUD();
    },

    /**
     * Chạm vào bảng kết thúc.
     *
     * Chạm CHỖ NÀO cũng nhận, không bắt trúng nút: bảng này chỉ có đúng một việc
     * để làm, bắt nhắm chuẩn là làm khó vô cớ. (Muốn đi chỗ khác thì đã có nút
     * back về sảnh ở góc, nằm ngoài bảng.)
     *
     * Đây là chỗ ĐÓN cú quảng cáo chèn đã dời khỏi _die (#442): cú chạm này là hành
     * động CHỦ ĐỘNG rời bảng tổng kết, nhịp duy nhất trong ván mà chen ngang không
     * cướp mất thứ người chơi đang xem. Xem chú thích dài ở _die.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded giữ nhịp chung cho cả
     * bộ game casual (ROUNDS_PER_AD). Gọi thẳng showThen là game này tự tách khỏi nhịp
     * đó, sau muốn giãn ra phải đi sửa từng game một.
     *
     * Đổi state sang 'waitad' NGAY dòng đầu: quảng cáo mất một nhịp mới bật lên, trong
     * nhịp đó người chơi kịp chạm thêm mấy cái nữa thành mấy lần xin quảng cáo chồng
     * nhau và mấy ván mới dựng đè lên nhau. 'waitad' rơi vào `return false` trong
     * onTouchBegan nên bảng tổng kết cứ đứng yên chờ, và nó cũng đã chặn sẵn hộp thoại
     * QUIT (xem _showQuitConfirm).
     *
     * Ba chốt sau quảng cáo: người chơi có thể về sảnh trong lúc quảng cáo đang che
     * màn; lúc callback về thì layer này đã chết và _reset() sẽ gieo lại cả bức tường
     * cho một cảnh không còn được vẽ nữa. Dùng đúng bộ chốt của _revive/_endGame.
     */
    _tapOver: function (loc) {
        if (this._state !== 'over') return;
        this._state = 'waitad';

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._dead || self._leaving || !self.getParent()) return;
            if (self.isRunning && !self.isRunning()) return;
            self._reset();
        });
    },

    // ── hiệu ứng ────────────────────────────────────────────────────

    /**
     * Tia nổ tại chỗ gạch vỡ.
     *
     * `tier` là bậc màu của viên vừa vỡ, và có mặt ở đây vì một lý do nhìn thấy
     * được: trước kia mọi hạt đều màu kem (255,240,190), nên dù gạch lơ, gạch tím
     * hay gạch cam thì cú vỡ nào cũng bung ra đúng một chùm đốm be giống hệt nhau
     * — mắt đọc thành "có cái gì đó nổ", không đọc thành "viên GẠCH ĐÓ vỡ ra".
     * Cho hạt ăn theo màu viên gạch thì tia nổ và mảnh rơi cùng một tông, cả cú
     * vỡ mới hợp thành một hành động duy nhất.
     *
     * Bỏ trống `tier` thì giữ màu kem — dùng cho viên +1 bóng, vốn là vật phẩm
     * chứ không phải gạch, và nên nổ khác gạch để không nhầm.
     */
    _burst: function (x, y, n, tier) {
        // Trần số hạt: một quả bom nổ giữa sân gọi _burst mười lần liền, mà hạt
        // chỉ là trang trí — thà thiếu vài chấm còn hơn tụt frame đúng lúc cao trào.
        if (this._parts.length > 160) return;
        var col = (tier === undefined || tier === null)
                ? [255, 240, 190]
                : this._sparkColor(tier);
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = 70 + Math.random() * 150;
            this._parts.push({
                x: x, y: y,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                life: 1, r: 2 + Math.random() * 2.5,
                col: col
            });
        }
    },

    /**
     * Màu hạt = màu gạch kéo sáng lên phía trắng.
     *
     * Không dùng thẳng _shardColor: hạt nhỏ hơn mảnh vỡ nhiều lần và mờ dần rất
     * nhanh, lấy đúng màu gốc thì mấy bậc tối (xanh lá, xanh dương) chìm hẳn vào
     * nền xanh đậm của sân. Pha 30% về trắng giữ được tông màu mà vẫn nảy khỏi nền.
     *
     * 30% chứ không nhiều hơn: mấy bậc vốn đã sáng (vàng 255,225,126) mà pha đậm
     * tay thì bạc trắng hết, và cả bảng màu lại quay về đúng cái chùm đốm trắng
     * đục không phân biệt được bậc nào với bậc nào.
     */
    _sparkColor: function (tier) {
        var c = this._shardColor(tier);
        return [
            Math.round(c[0] + (255 - c[0]) * 0.3),
            Math.round(c[1] + (255 - c[1]) * 0.3),
            Math.round(c[2] + (255 - c[2]) * 0.3)
        ];
    },

    /**
     * Bảng màu mảnh vỡ theo bậc màu gạch, để mảnh vỡ cùng tông với viên vừa vỡ.
     * Không đọc pixel texture lúc chạy (đắt, và JSB không có API tiện).
     *
     * ĐÂY LÀ MÀU ĐO TỪ CHÍNH bq_sq_0..10.png, không phải màu ước lượng. Bảng cũ
     * là một dải xanh-lá → tím → cam do người viết tự nghĩ ra, và nó lệch hẳn:
     * bậc 0 trong ảnh là LƠ nhưng bảng ghi xanh lá, bậc 1 là VÀNG nhưng bảng ghi
     * xanh ngọc. Kết quả trên máy là đập viên lơ thì bay ra mảnh xanh lá — mắt
     * đọc thành "có cái gì khác vỡ", đúng thứ mà hiệu ứng này sinh ra để tránh.
     * Sửa đồ hoạ gạch thì phải đo lại bảng này, không đoán.
     */
    _shardColor: function (tier) {
        var pal = [
            [71, 222, 255], [255, 225, 126], [222, 255, 134], [117, 178, 255],
            [113, 209, 100], [255, 185, 122], [116, 129, 255], [109, 196, 173],
            [249, 173, 252], [255, 146, 146], [187, 137, 244]
        ];
        var t = tier;
        if (t < 0) t = 0;
        if (t > pal.length - 1) t = pal.length - 1;
        return pal[t];
    },

    /**
     * Hiệu ứng gạch VỠ RƠI: bắn vài mảnh tam giác nhỏ ra tứ phía, mỗi mảnh bay
     * theo một cung (ra ngoài + lên nhẹ rồi rơi xuống theo trọng lực), vừa xoay
     * vừa mờ dần, xong thì tự removeSelf.
     *
     * Mỗi mảnh là một cc.DrawNode ĐỘC LẬP chạy action riêng — không đụng vòng
     * update, không cần dọn tay (action cuối là cc.removeSelf). Trần số mảnh sống
     * cùng lúc để một quả bom nổ giữa sân không sinh hàng trăm node một frame.
     */
    _shatter: function (x, y, tier, half) {
        if (!this._shardLayer) return;
        if (this._shardLayer.getChildrenCount() > 90) return;

        var col = this._shardColor(tier);
        var n = 5 + Math.floor(Math.random() * 3);   // 5..7 mảnh
        var sz = Math.max(3, (half || 8) * 0.35);

        for (var i = 0; i < n; i++) {
            var dn = new cc.DrawNode();
            // Một tam giác nhỏ đặc, tô bằng drawPoly (drawSolidPoly KHÔNG tồn tại
            // trong bản JSB này). drawPoly với fillColor mờ vẫn tô được phần trong.
            var a0 = Math.random() * Math.PI * 2;
            var p1 = cc.p(Math.cos(a0) * sz, Math.sin(a0) * sz);
            var p2 = cc.p(Math.cos(a0 + 2.2) * sz, Math.sin(a0 + 2.2) * sz);
            var p3 = cc.p(Math.cos(a0 + 4.2) * sz, Math.sin(a0 + 4.2) * sz);
            dn.drawPoly([p1, p2, p3],
                        cc.color(col[0], col[1], col[2], 235),
                        1, cc.color(255, 255, 255, 90));
            dn.setPosition(x, y);
            this._shardLayer.addChild(dn);

            // Cung bay: pha 1 bắn ra ngoài (có thành phần lên), pha 2 rơi xuống
            // xa hơn — hai đoạn moveBy nối nhau đọc như một parabol.
            var ang  = Math.random() * Math.PI * 2;
            var dist = 22 + Math.random() * 34;
            var ux = Math.cos(ang) * dist;
            var uy = Math.abs(Math.sin(ang)) * dist * 0.6 + 10;   // pha 1: luôn hơi lên
            var fall = 70 + Math.random() * 90;                    // pha 2: rơi
            var t1 = 0.14 + Math.random() * 0.06;
            var t2 = 0.34 + Math.random() * 0.14;

            dn.runAction(cc.sequence(
                cc.spawn(
                    cc.sequence(
                        cc.moveBy(t1, cc.p(ux, uy)),
                        cc.moveBy(t2, cc.p(ux * 0.5, -fall))
                    ),
                    cc.rotateBy(t1 + t2, (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 180)),
                    cc.sequence(cc.delayTime(t1 * 0.6), cc.fadeOut(t1 + t2 - t1 * 0.6))
                ),
                cc.removeSelf()
            ));
        }
    },

    _clearShards: function () {
        if (this._shardLayer) this._shardLayer.removeAllChildren();
    },

    // ── chữ bay, rung màn, vạch chết nhấp nháy ──────────────────────

    /**
     * Một dòng chữ bay lên rồi tan.
     *
     * Chỉ nhận ASCII. Font trong bundle không có glyph nào ngoài bảng ASCII, nên
     * mũi tên hay dấu nhân toán học ra ô vuông trắng trên máy thật — mà lỗi này
     * chỉ lộ khi cầm điện thoại lên xem, không lộ lúc đọc code. Đó là lý do mọi
     * chuỗi gọi vào đây đều viết kiểu 'COMBO x8' chứ không phải 'COMBO ×8'.
     *
     * Dùng cc.LabelTTF chứ không ccui.Text: setOpacity trên ccui.Text không đáng
     * tin trong bản JSB này, mà chữ không mờ được thì nó nằm lại trên màn.
     * Chuỗi action kết bằng removeSelf, nên kể cả khi fadeOut không ăn thì node
     * vẫn biến mất đúng hạn — hỏng thì hỏng phần đẹp, không rò node.
     *
     * `hold` là số giây ĐỨNG THÊM trước khi mờ (task #431). Cố ý tách khỏi `dur`:
     * tăng `dur` thì cú bay lên cũng chậm đi theo, chữ bò lờ đờ trông như bị treo
     * máy; còn `hold` chỉ chèn thêm khoảng lặng vào nhánh mờ nên nhịp bay lên
     * giữ nguyên y cũ, chữ chỉ nằm lại lâu hơn cho kịp đọc.
     *
     * Trả về chính cái label để chỗ gọi giữ tham chiếu mà dọn sớm nếu cần.
     */
    _floatText: function (text, x, y, col, size, dur, hold) {
        if (!this._textLayer) return null;
        var d = dur || 0.9;
        var h = hold || 0;

        var lbl = new cc.LabelTTF('' + text, BQ_FONT, size || 20);
        lbl.setPosition(x, y);
        lbl.setColor(col || cc.color(255, 255, 255));
        this._textLayer.addChild(lbl);

        lbl.runAction(cc.sequence(
            cc.spawn(cc.moveBy(d, 0, 46), cc.sequence(
                cc.delayTime(d * 0.45 + h),
                cc.fadeOut(d * 0.55))),
            cc.removeSelf()));
        return lbl;
    },

    _clearFloats: function () {
        if (this._textLayer) this._textLayer.removeAllChildren();
    },

    /**
     * Chữ bay của phần tổng kết cuối lượt — y hệt _floatText, chỉ khác là có
     * đóng dấu BQ_TAG_TURN_TEXT để lượt sau dọn được (task #431).
     */
    _turnText: function (text, x, y, col, size, dur, hold) {
        var lbl = this._floatText(text, x, y, col, size, dur, hold);
        if (lbl) lbl.setTag(BQ_TAG_TURN_TEXT);
        return lbl;
    },

    /**
     * Gỡ NGAY mấy dòng giải thích điểm của lượt trước (task #431).
     *
     * Từ khi mấy dòng đó nằm lại ~2,2 s, bắn nhanh hai lượt liền là dòng của lượt
     * mới đè lên dòng cũ ở đúng một chỗ — hai phép tính chồng nhau còn khó đọc
     * hơn cả lúc chưa nới thời gian. Nên lượt mới ra là lượt cũ đi.
     *
     * Duyệt ngược vì đang gỡ con ngay trong lúc đi qua danh sách con.
     */
    _clearTurnTexts: function () {
        if (!this._textLayer) return;
        var kids = this._textLayer.getChildren();
        if (!kids) return;
        for (var i = kids.length - 1; i >= 0; i--) {
            var lbl = kids[i];
            if (lbl && lbl.getTag() === BQ_TAG_TURN_TEXT) {
                lbl.stopAllActions();
                lbl.removeFromParent(true);
            }
        }
    },

    /**
     * Rung màn hình.
     *
     * Rung CẢ LAYER chứ không rung riêng lưới gạch: lưới không có node cha
     * chung, mỗi viên gạch là con trực tiếp của layer, nên rung "chỉ phần sân"
     * sẽ phải chạy một action cho mỗi viên — vài chục action mỗi lần nổ.
     *
     * Đổi lại, HUD cũng rung theo, và vùng chạm của nút LOBBY tính theo toạ độ
     * tuyệt đối nên trong ~0,12 s đó nó lệch khỏi chỗ mắt nhìn thấy. Chấp nhận
     * được vì biên độ chỉ 5 px và cửa sổ rất ngắn; nhưng đừng ai tăng
     * BQ_SHAKE_MAG lên nhiều lần mà không nghĩ lại chỗ này.
     *
     * setPosition(0, 0) ở cuối chuỗi là chốt chặn: hai cú nổ chồng nhau khiến
     * action sau huỷ action trước giữa chừng, và nếu không có bước ép về gốc thì
     * cả màn hình nằm lệch vĩnh viễn cho tới hết ván.
     */
    _shake: function (mag) {
        var m = mag || BQ_SHAKE_MAG;
        this.stopAllActions();
        this.setPosition(0, 0);
        this.runAction(cc.sequence(
            cc.moveBy(0.03,  m, -m * 0.6),
            cc.moveBy(0.04, -m * 1.6, m * 1.2),
            cc.moveBy(0.03,  m * 0.6, -m * 0.6),
            cc.callFunc(function (node) { node.setPosition(0, 0); })));
    },

    /**
     * Vạch chết nhấp nháy khi tường đã tới sát.
     *
     * Lỗi cũ mà chủ dự án gặp ("chơi một lúc là chết, không biết làm sao") có hai
     * nửa: luật bất công, và game không báo trước gì cả. Nửa sau vẫn còn kể cả
     * sau khi sửa thép — nét đứt đỏ vẽ một lần lúc khởi động thì sau vài chục
     * lượt mắt không còn nhìn thấy nó nữa. Khi còn 2 hàng đệm trở xuống, vạch
     * đập nhịp và dày lên, tức là cảnh báo xuất hiện ĐÚNG LÚC nó có ích.
     *
     * Nhịp lấy từ this._clock chứ không từ Date.now(): đồng hồ này dừng khi game
     * tạm dừng, nên vạch không nhấp nháy sau lưng bảng kết thúc ván.
     */
    _drawWarn: function () {
        var dn = this._warnDn;
        dn.clear();
        if (!this._grid || !this._grid.length) return;

        // Hàng gạch (không tính vật phẩm) thấp nhất đang ở đâu.
        var low = -1;
        for (var r = this._grid.length - 1; r >= 0; r--) {
            for (var c = 0; c < this._cols; c++) {
                var b = this._grid[r][c];
                if (b && !BQAssets.isItem(b.kind)) { low = r; break; }
            }
            if (low >= 0) break;
        }
        if (low < 0) return;

        var gap = this._maxRows - 1 - low;   // còn mấy hàng đệm trước vạch
        if (gap > 2) return;

        // gap 2 → nhịp thong thả, gap 0 → gấp gáp. Người chơi đọc được mức nguy
        // hiểm qua TỐC ĐỘ nhấp nháy chứ không phải qua việc đếm hàng.
        var hz    = (gap <= 0) ? 5.0 : (gap === 1 ? 3.2 : 2.0);
        var pulse = 0.5 + 0.5 * Math.sin(this._clock * hz * Math.PI * 2);
        var a     = Math.round(70 + 170 * pulse);
        var col   = cc.color(255, 70, 60, a);
        var y     = this._deathY;

        dn.drawSegment(cc.p(this._left + 2, y), cc.p(this._right - 2, y),
                       1.6 + 1.4 * pulse, col);
    },

    _stepFx: function (dt) {
        for (var i = this._parts.length - 1; i >= 0; i--) {
            var p = this._parts[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.90;
            p.vy = p.vy * 0.90 - 300 * dt;
            p.life -= dt * 2.2;
            if (p.life <= 0) this._parts.splice(i, 1);
        }
    },

    _drawFx: function () {
        var dn = this._fxDn;
        dn.clear();
        for (var i = 0; i < this._parts.length; i++) {
            var p = this._parts[i];
            var c = p.col || [255, 240, 190];
            dn.drawDot(cc.p(p.x, p.y), p.r * p.life,
                       cc.color(c[0], c[1], c[2], Math.round(220 * p.life)));
        }
    },

    /**
     * Đường ngắm chấm chấm, mô phỏng sẵn MỘT lần nảy vách.
     *
     * Một lần chứ không nhiều lần là cố ý: mô phỏng đủ sâu thì người chơi chỉ việc
     * đọc đường vẽ sẵn và game hết phần phán đoán. Một lần nảy vừa đủ để cú bắn
     * chéo vào góc trở nên tính được, phần còn lại vẫn phải tự đoán.
     */
    _drawAim: function () {
        var dn = this._aimDn;
        dn.clear();
        if (this._state !== 'aim' || !this._aiming) return;

        var x = this._padX, y = this._ballY;
        var dx = Math.cos(this._aimAng), dy = Math.sin(this._aimAng);
        var step = 13, bounced = false;

        for (var i = 0; i < 120; i++) {
            x += dx * step;
            y += dy * step;

            if (x - BQ_BALL_R < this._left) {
                if (bounced) break;
                x = this._left + BQ_BALL_R; dx = -dx; bounced = true;
            } else if (x + BQ_BALL_R > this._right) {
                if (bounced) break;
                x = this._right - BQ_BALL_R; dx = -dx; bounced = true;
            }
            if (y + BQ_BALL_R > this._gridTop) break;

            // Vật phẩm không chặn đường ngắm: bóng bay xuyên qua chúng (chỉ nhặt),
            // nên đường vẽ mà dừng ở đó là nói dối người chơi.
            var blk = this._blockAt(this._rowAt(y), this._colAt(x));
            if (blk && !BQAssets.isItem(blk.kind)) break;

            if (i % 3 === 0) {
                dn.drawDot(cc.p(x, y), 3, cc.color(255, 255, 255, bounced ? 90 : 165));
            }
        }
    },

    // ── nền, HUD, bảng kết thúc ─────────────────────────────────────

    /**
     * Tông nền của chương thứ `ch`, dạng hai mảng [r,g,b] để nội suy được.
     *
     * Trả mảng chứ không trả cc.color vì _toneStep phải trộn từng kênh; cc.color
     * là object, cộng trừ trên nó thì phải bóc ra rồi gói lại mỗi khung hình.
     */
    _toneOf: function (ch) {
        var d = bqChapterDef(ch);
        return { outer: d.top.slice(), field: d.bot.slice() };
    },

    /**
     * Chương dùng để lấy tông nền.
     *
     * Vẫn giữ hàm bọc dù chỉ còn một nguồn: _boot gọi nó TRƯỚC khi _reset chạy,
     * lúc đó this._chapter có thể còn undefined, và `|| 1` ở đây là chỗ duy nhất
     * chặn cửa sổ đó. Gọi thẳng this._chapter ở hai nơi thì lần sau ai bỏ qua
     * cái `|| 1` sẽ nhận bqChapterDef(undefined).
     */
    _toneChapter: function () {
        return this._chapter || 1;
    },

    /**
     * Chuyển tông nền sang chương `ch` trong BQ_TONE_FADE giây.
     *
     * Chạy bằng this.schedule chứ không nhét vào update: vòng update là đường
     * chạy nóng nhất của game (mấy chục quả bóng, va chạm từng ô) và nó đã có lưới
     * an toàn try/catch riêng; thêm một nhánh chỉ sống 0,6 giây mỗi 25 lượt vào đó
     * là bắt cả ván trả giá cho một hiệu ứng chuyển cảnh. Bộ đếm tự huỷ khi xong.
     */
    _toneFadeTo: function (ch) {
        this._toneFrom = { outer: this._tone.outer.slice(),
                           field: this._tone.field.slice() };
        this._toneTo   = this._toneOf(ch);
        this._toneT    = 0;

        // Huỷ lượt chuyển đang chạy dở (người chơi qua hai chương rất sát nhau khi
        // ăn được gem đẩy tường): hai bộ đếm cùng ghi vào this._tone thì màu nhảy
        // qua nhảy lại.
        this.unschedule(this._toneStep);
        this.schedule(this._toneStep, 0);
    },

    _toneStep: function (dt) {
        try {
            this._toneT += dt;
            var k = this._toneT / BQ_TONE_FADE;
            if (k >= 1) { k = 1; this.unschedule(this._toneStep); }

            var a = this._toneFrom, b = this._toneTo, i;
            for (i = 0; i < 3; i++) {
                this._tone.outer[i] = a.outer[i] + (b.outer[i] - a.outer[i]) * k;
                this._tone.field[i] = a.field[i] + (b.field[i] - a.field[i]) * k;
            }
            this._drawBg();
        } catch (e) {
            // Nền là trang trí: hỏng thì dừng hẳn hiệu ứng chứ không để nó ném lỗi
            // mỗi khung hình cho tới hết ván.
            this.unschedule(this._toneStep);
            cc.log('BrickQuest: loi doi tong nen - ' + e);
        }
    },

    _drawBg: function () {
        var dn = this._bgDn;
        var t  = this._tone;
        var outer = cc.color(t.outer[0] | 0, t.outer[1] | 0, t.outer[2] | 0);
        var field = cc.color(t.field[0] | 0, t.field[1] | 0, t.field[2] | 0);

        dn.clear();
        // Tô TỪ 0 tới _H0, tức cả dải mà banner sắp chiếm ở đáy: banner có thể về
        // muộn hoặc không lấp được chỗ, và trong quãng đó một dải trong suốt vắt
        // ngang đáy màn nhìn ra ngay — phía sau lớp này là màu xoá của director,
        // không phải nền game.
        dn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H0), outer);
        dn.drawSolidRect(cc.p(this._left, this._floorY),
                         cc.p(this._right, this._gridTop), field);

        // ── KHOANG BỆ PHÓNG (dưới sàn) ──
        //
        // Trước bản này cả dải cao 118 px dưới sàn là một mảng màu nền trơn, và bệ
        // phóng là một quả bóng mờ lơ lửng giữa hư không — chủ dự án chê đúng chỗ
        // này. Giờ nó là một KHOANG có ranh giới: nền đậm hơn sân một chút, hai
        // đường ray dọc nối xuống từ hai vách, và vệt sáng dưới chân quả bóng
        // (xem _initHUD). Mắt đọc ra "chỗ bóng nằm chờ", không ra "khoảng trống".
        //
        // Màu khoang pha 26% từ outer về field: sáng hơn viền ngoài đủ để tách ra,
        // nhưng vẫn tối hơn mặt sân nên sân vẫn là chỗ mắt nhìn vào trước.
        var mix = function (a, b, k) {
            return cc.color(Math.round(a[0] + (b[0] - a[0]) * k),
                            Math.round(a[1] + (b[1] - a[1]) * k),
                            Math.round(a[2] + (b[2] - a[2]) * k));
        };
        // Khoang dừng ở _botY chứ không ở 0: dưới mốc đó là chỗ của banner. Kéo
        // xuống 0 thì mảng màu này chui ra sau quảng cáo, và lúc quảng cáo chưa
        // về thì khoang trông cao hơn hẳn lúc nó về — một cú giật thấy rõ.
        var dock = mix(t.outer, t.field, 0.26);
        dn.drawSolidRect(cc.p(this._left, this._botY),
                         cc.p(this._right, this._floorY), dock);

        // Hai vách và trần: bóng nảy đúng vào ba đường này, phải nhìn thấy chúng.
        var wall = cc.color(90, 110, 180, 170);
        dn.drawSegment(cc.p(this._left, this._floorY), cc.p(this._left, this._gridTop), 1.5, wall);
        dn.drawSegment(cc.p(this._right, this._floorY), cc.p(this._right, this._gridTop), 1.5, wall);
        dn.drawSegment(cc.p(this._left, this._gridTop), cc.p(this._right, this._gridTop), 1.5, wall);

        // Ray dọc kéo nốt hai vách xuống đáy KHOANG, mờ hơn hẳn (alpha 70 so 170).
        // Mờ là có chủ ý: dưới sàn KHÔNG có va chạm nào, vẽ đậm bằng vách thật thì
        // người chơi tưởng bóng còn nảy ở đó.
        var rail = cc.color(90, 110, 180, 70);
        dn.drawSegment(cc.p(this._left, this._botY),
                       cc.p(this._left, this._floorY), 1.5, rail);
        dn.drawSegment(cc.p(this._right, this._botY),
                       cc.p(this._right, this._floorY), 1.5, rail);

        // Sàn: chỗ bóng bị bắt lại.
        dn.drawSegment(cc.p(this._left, this._floorY), cc.p(this._right, this._floorY),
                       2, cc.color(150, 175, 240, 200));

        this._drawCutline(dn);

        // Rèm che phần trên trần, cùng màu nền để không ai thấy nó là một tấm che.
        // Phải lấy ĐÚNG màu ngoài đang chạy chứ không phải hằng số cũ (13,16,32):
        // từ khi nền đổi tông theo chương, một cái rèm màu cố định biến thành một
        // mảng tối lù lù nằm vắt ngang đầu sân ở mọi chương không phải MIDNIGHT.
        // Che tới _H0 vì cùng lý do với nền ngoài ở trên.
        this._maskDn.clear();
        this._maskDn.drawSolidRect(cc.p(0, this._gridTop + 2), cc.p(this._W, this._H0),
                                   outer);
    },

    /**
     * Vạch chết: gạch chạm tới đây là thua.
     *
     * Vẽ tay thành nét ĐỨT ĐỎ chứ không dùng bq_cutline.png nữa. Ảnh đó là một mẩu
     * nâu đặc, kéo giãn hết bề ngang sân thì ra một thanh gỗ liền khối nằm ngay
     * trên bệ phóng — mắt đọc thành cái sàn thứ hai, không ai đoán được đó là mức
     * thua. Nét đứt đỏ thì thuộc về ngôn ngữ "nguy hiểm" mà ai cũng biết, lại còn
     * hở giữa các gạch nên không che mất viên gạch đang tụt xuống sát vạch.
     */
    _drawCutline: function (dn) {
        var y = this._deathY;
        var dash = 16, gap = 11, warn = cc.color(255, 80, 70, 190);
        for (var x = this._left + 2; x < this._right - 2; x += dash + gap) {
            var x2 = Math.min(x + dash, this._right - 2);
            dn.drawSegment(cc.p(x, y), cc.p(x2, y), 1.6, warn);
        }
    },

    /**
     * Dựng mọi node của HUD. Chỗ ĐẶT chúng nằm ở _layoutHUD.
     *
     * Tách đôi vì banner có thể đổi chiều cao giữa ván: lúc đó _H đổi và cả khối
     * HUD phải trôi theo. Gộp dựng với đặt chỗ thì đường duy nhất để xếp lại là
     * xoá đi dựng lại toàn bộ — vừa tốn, vừa làm mất mọi trạng thái đang hiện
     * (bảng kết thúc, chữ trên nút) đúng lúc người chơi đang nhìn vào nó.
     */
    _initHUD: function () {
        var W = this._W, H = this._H;

        this._scoreLbl = new ccui.Text('0', BQ_FONT_TITLE, 40);
        this._scoreLbl.setAnchorPoint(cc.p(0.5, 1));
        this._scoreLbl.setColor(cc.color(255, 255, 255));
        this.addChild(this._scoreLbl, 50);

        // Nhãn "SCORE" cạnh con số (task #352).
        //
        // Bản cũ để một con số trần ở đỉnh màn, không chú thích gì. Người chơi
        // đọc ra "một con số đang tăng" chứ không đọc ra ĐIỂM — mà cả game giờ
        // đua bằng điểm (kỷ lục đo bằng điểm, kim cương quy từ điểm). Một chữ
        // nhỏ là đủ để con số có tên.
        //
        // Đặt BÊN TRÁI con số chứ không đặt trên/dưới: cả khối đỉnh chỉ có 120
        // đơn vị (BQ_TOP_PAD) và bốn dòng đã chiếm hết; chèn thêm một dòng là đè
        // lên hàng gạch mới. Neo phải tại W/2-96 nên nó lùi ra xa tâm đủ cho số
        // sáu chữ số, và vẫn cách nút '< LOBBY' (hết ở x=104) một quãng.
        this._scoreCap = new ccui.Text('SCORE', BQ_FONT, 13);
        this._scoreCap.setAnchorPoint(cc.p(1, 0.5));
        this._scoreCap.setColor(cc.color(130, 150, 200));
        this.addChild(this._scoreCap, 50);

        this._infoLbl = new ccui.Text('', BQ_FONT, 15);
        this._infoLbl.setAnchorPoint(cc.p(0.5, 1));
        this._infoLbl.setColor(cc.color(150, 165, 220));
        this.addChild(this._infoLbl, 50);

        // Dòng mục tiêu ngắn hạn: "còn bao nhiêu gạch nữa thì được thêm một quả",
        // và khi bolt đang chạy thì nhường chỗ cho trạng thái x2.
        //
        // Đây là thứ bản cũ thiếu hẳn. Người chơi chỉ có mỗi số lượt để nhìn, mà
        // số lượt thì tăng dù chơi hay hay dở — nên không có gì để đuổi theo
        // trong lúc chơi, và đó là một nửa của "nhạt nhẽo". Một cái đích cách vài
        // chục giây cho người ta lý do bắn cú tiếp theo cho tử tế.
        this._goalLbl = new ccui.Text('', BQ_FONT, 14);
        this._goalLbl.setAnchorPoint(cc.p(0.5, 1));
        this._goalLbl.setColor(cc.color(150, 255, 170));
        this.addChild(this._goalLbl, 50);

        // Thanh tiến độ, giờ đo MỐC GẠCH → +1 BÓNG chứ không đo tiến độ map.
        //
        // Bản cũ chỉ dựng thanh này ở chế độ LEVEL, để trả lời "còn bao lâu nữa
        // thì xong?". Chế độ vô tận không có câu hỏi đó, nhưng nó có một câu khác
        // đáng hỏi không kém: "còn bao nhiêu gạch nữa thì được thêm bóng?" — và
        // dòng chữ NEXT BALL IN n BRICKS đã trả lời bằng số rồi. Một cái thanh
        // đọc được bằng LIẾC MẮT thì hơn hẳn một con số phải đọc, nhất là khi mắt
        // đang bận nhìn đàn bóng. Dùng lại đúng cặp ảnh gốc bq_ui_gauge_bg +
        // bq_ui_gauge, không phải vẽ mới.
        this._gaugeH = 9;
        this._gaugeW = Math.round(W * 0.62);

        this._gaugeBg = BQUi.gaugeBg(this._gaugeW, this._gaugeH);
        this._gaugeBg.setAnchorPoint(cc.p(0, 0.5));
        this.addChild(this._gaugeBg, 50);

        this._gauge = BQUi.gauge(this._gaugeW, this._gaugeH);
        this._gauge.setAnchorPoint(cc.p(0, 0.5));
        this._gauge.setVisible(false);   // 0% thì giấu hẳn, xem _updateGauge
        this.addChild(this._gauge, 51);

        // ── KHOANG BỆ PHÓNG ──
        //
        // Cả cụm gói trong MỘT node: nền ổ (DrawNode) + quả bóng bệ. Dịch bệ theo
        // ngón tay giờ chỉ là setPosition trên node cha, hai mảnh không bao giờ
        // rời nhau. Trước đây chỉ có mỗi quả bóng mờ trôi qua trôi lại giữa một
        // khoảng trống — đúng chỗ chủ dự án chê.
        //
        // DrawNode vẽ ĐÚNG MỘT LẦN, bằng toạ độ CỤC BỘ. Đây là điểm sống còn: vẽ
        // lại mỗi khung (dn.clear + drawDot) sinh rác cc.p làm hỏng bộ nhớ
        // SpiderMonkey và crash SIGSEGV giữa trận. Vẽ cục bộ rồi chỉ setPosition
        // node cha thì cả ván không có thêm một lệnh vẽ nào.
        this._padNode = new cc.Node();
        this.addChild(this._padNode, 9);

        // ── CHỈ CÒN ĐÚNG MỘT QUẢ BÓNG Ở ĐÂY ──
        //
        // Bản trước vẽ "lòng chén": một đĩa đặc bán kính 1,55R kèm vòng viền sáng,
        // tâm đặt tại y = -R. Trên máy nó KHÔNG đọc ra là cái chén — nó to hơn quả
        // bóng thật, tròn như quả bóng thật, chỉ thấp hơn một quãng bằng đúng một
        // bán kính. Mắt đọc ra HAI quả bóng, một to một nhỏ, dính vào nhau. Đó là
        // "1 ball to thừa" mà chủ dự án thấy.
        //
        // Giờ chỉ còn: một quầng sáng ĐỒNG TÂM với quả bóng (đồng tâm nên không
        // tách ra thành vật thứ hai được, dù có sáng hơn), một vệt sáng ngắn trên
        // đường sàn ngay dưới bóng, và hai gờ đỡ hai bên. Cả ba đều là nét chứ
        // không phải khối tròn, nên không cái nào giả làm quả bóng được nữa.
        var R  = BQ_BALL_R;
        var pd = new cc.DrawNode();
        pd.drawDot(cc.p(0, 0), R * 1.35, cc.color(90, 130, 220, 45));
        // Vệt sáng dưới chân bóng: nói "quả này đang ĐỨNG trên sàn". Nằm ở y = -R
        // vì node cha đặt tại ballY = floorY + R, nên -R rơi đúng đường sàn.
        pd.drawSegment(cc.p(-R * 1.7, -R), cc.p(R * 1.7, -R), 2.2,
                       cc.color(170, 205, 255, 210));
        // Hai gờ đỡ hai bên, cùng nằm trên đường sàn: kéo mắt về đúng chỗ bắn.
        pd.drawSegment(cc.p(-R * 3.6, -R), cc.p(-R * 1.9, -R), 1.4, cc.color(120, 160, 240, 110));
        pd.drawSegment(cc.p(R * 1.9, -R),  cc.p(R * 3.6, -R),  1.4, cc.color(120, 160, 240, 110));
        this._padNode.addChild(pd, 0);

        // Bệ phóng: ảnh "bóng đã về đáy" nên nó nhìn khác hẳn bóng đang bay, người
        // chơi không nhầm cái bệ đứng yên với một quả bị kẹt dưới sàn.
        this._padSp = BQAssets.makeBall(0);
        this._padSp.setPosition(0, 0);
        this._padNode.addChild(this._padSp, 1);

        this._ballLbl = new ccui.Text('x1', BQ_FONT, 18);
        this._ballLbl.setAnchorPoint(cc.p(0.5, 1));
        this._ballLbl.setColor(cc.color(255, 235, 150));
        this.addChild(this._ballLbl, 50);

        // Màn tối phủ toàn bộ vẫn là DrawNode: nó chỉ là một mảng đen mờ, không có
        // gì để "vẽ tay" sai, và bản gốc cũng không có ảnh nào làm việc đó.
        this._overDn = new cc.DrawNode();
        this.addChild(this._overDn, 68);

        this._initOverBox();

        this._layoutHUD();
    },

    /**
     * Bảng tổng kết cuối ván (task #355).
     *
     * ── VÌ SAO DỰNG LẠI TỪ ĐẦU ──────────────────────────────────────────
     * Bản cũ có bốn node rời nhau, mỗi node tự đặt chỗ theo một phần trăm của H:
     * khung ở 0,585H, nút ở 0,30H. Trên máy cao thì nút RỚT HẲN RA NGOÀI khung —
     * đó là "trống trải" mà chủ dự án thấy: một tấm khung to gần rỗng, chữ dồn
     * lên nửa trên, rồi một cái nút lơ lửng bên dưới không dính vào đâu. Và cả
     * bảng chỉ có ba dòng chữ nhồi trong một chuỗi xuống dòng, nên ba nguồn điểm
     * (gạch / combo / trụ lượt) không đọc ra được — chính là nửa còn lại của
     * task #352.
     *
     * ── HAI QUYẾT ĐỊNH CẤU TRÚC ─────────────────────────────────────────
     *  1. MỘT NODE BỌC (_ovBox) chứa tất cả: khung, hai nét kẻ, mọi nhãn, cái
     *     nút. Bố cục viết bằng toạ độ CỤC BỘ quanh tâm khung, nên không có gì
     *     trôi khỏi khung được nữa; _layoutHUD chỉ còn đặt MỘT vị trí và
     *     _setOverlay chỉ còn bật/tắt MỘT setVisible.
     *  2. KHỔ CỐ ĐỊNH 434x392 rồi co cả cụm bằng setScale nếu màn hẹp/thấp hơn.
     *     Bảng có mười mấy mốc y; cho từng mốc chạy theo H là mười mấy công thức
     *     phải cân lại mỗi lần sửa một dòng. Một khổ chuẩn + một hệ số co thì bố
     *     cục chỉ có đúng một bản, và bản đó luôn cân.
     *
     * Nét kẻ vẽ MỘT LẦN ở đây bằng toạ độ cục bộ — không clear/vẽ lại theo khung
     * hình, đúng luật DrawNode của repo này.
     */
    _initOverBox: function () {
        var w = 434, h = 392;
        this._ovW = w;
        this._ovH = h;

        var box = new cc.Node();
        box.setVisible(false);
        this.addChild(box, 69);
        this._ovBox = box;

        var top = h / 2;
        var xL  = -w / 2 + 24;   // cột TÊN,      neo trái
        var xM  = 46;            // cột CHI TIẾT, neo phải
        var xR  = w / 2 - 24;    // cột ĐIỂM,     neo phải

        // Khung dùng ảnh gốc bq_ui_popup, không vẽ tay.
        var panel = BQUi.popup(w, h);
        panel.setAnchorPoint(cc.p(0.5, 0.5));
        panel.setPosition(0, 0);
        box.addChild(panel, 0);

        function lbl(str, font, size, col, ax, x, y) {
            var t = new ccui.Text(str, font, size);
            t.setAnchorPoint(cc.p(ax, 0.5));
            t.setColor(col);
            t.setPosition(x, y);
            box.addChild(t, 2);
            return t;
        }

        var cDim  = cc.color(132, 152, 196);
        var cMute = cc.color(186, 202, 238);
        var cGold = cc.color(255, 214, 120);

        this._ovTitle = lbl('', BQ_FONT_TITLE, 22, cMute, 0.5, 0, top - 26);

        this._bigLbl = lbl('0', BQ_FONT_TITLE, 44, cc.color(255, 255, 255),
                           0.5, 0, top - 76);
        lbl('SCORE', BQ_FONT, 12, cDim, 0.5, 0, top - 114);

        var line = new cc.DrawNode();
        line.drawSegment(cc.p(xL, top - 132), cc.p(xR, top - 132), 0.8,
                         cc.color(90, 110, 160, 190));
        line.drawSegment(cc.p(xL, top - 258), cc.p(xR, top - 258), 0.8,
                         cc.color(90, 110, 160, 190));
        box.addChild(line, 1);

        // Ba nguồn điểm, mỗi nguồn một hàng "tên | chi tiết | điểm". Ba con số ở
        // cột phải CỘNG ĐÚNG BẰNG tổng ở trên — đó là cả mục đích của hàng này,
        // nên chúng lấy thẳng từ ba cuốn sổ _ptBricks/_ptCombo/_ptTurns chứ
        // không tính lại (tính lại là có ngày lệch tổng).
        var names = ['BRICKS', 'COMBOS', 'SURVIVAL'];
        this._ovRows = [];
        for (var i = 0; i < 3; i++) {
            var y = top - 154 - i * 30;
            lbl(names[i], BQ_FONT, 15, cMute, 0, xL, y);
            this._ovRows.push({
                det: lbl('', BQ_FONT, 14, cDim, 1, xM, y),
                pts: lbl('', BQ_FONT, 17, cc.color(255, 255, 255), 1, xR, y)
            });
        }

        // Công thức, in thẳng ra chứ không để người chơi đoán (task #352).
        lbl('10 PER BRICK    10 PER COMBO BRICK    5 x TURN No.',
            BQ_FONT, 11, cDim, 0.5, 0, top - 240);

        // Hàng kim cương. ICON ĐỨNG SAU SỐ theo đúng yêu cầu #355, nên KHÔNG
        // dùng được BQUi.gemLabel (hàm đó luôn đặt icon trước chữ). Số neo phải
        // tại xR-30, icon rộng 24 nằm giữa tại xR-12 → mép phải icon chạm đúng
        // xR, thẳng cột với ba con số điểm ở trên dù số dài ngắn thế nào.
        lbl('GEMS EARNED', BQ_FONT, 15, cMute, 0, xL, top - 282);
        this._ovGemLbl = lbl('0', BQ_FONT, 19, cGold, 1, xR - 30, top - 282);
        var gemIco = BQUi.gem(24);
        gemIco.setAnchorPoint(cc.p(0.5, 0.5));
        gemIco.setPosition(xR - 12, top - 282);
        box.addChild(gemIco, 2);

        // panelThin: nút cao 54 dựng bằng BQUi.button đeo viền 16 mỗi mép, chỉ
        // chừa 22 đơn vị ruột cho chữ 22 — chữ ngồi luôn trên viền.
        this._overBtn = BQUi.panelThin(260, 54, 0.5);
        this._overBtn.setAnchorPoint(cc.p(0.5, 0.5));
        this._overBtn.setPosition(0, top - 344);
        box.addChild(this._overBtn, 1);

        this._retryLbl = lbl('', BQ_FONT, 22, cc.color(255, 255, 255),
                             0.5, 0, top - 344);
    },

    /**
     * Đặt chỗ toàn bộ HUD theo _H hiện tại.
     *
     * Cả khối trên đỉnh phải nằm gọn trong BQ_TOP_PAD (120) đơn vị phía trên sân,
     * nếu không nó đè lên nét khung trên và lên hàng gạch mới. Bốn mốc dưới đây
     * đã đo cho vừa đúng 120:
     *   điểm  : mép trên ở H-12, cỡ chữ 40  -> chiếm tới ~H-56
     *   info  : mép trên ở H-62, cỡ chữ 15  -> tới ~H-80
     *   thanh : tâm ở H-89, cao 9           -> H-84,5 .. H-93,5
     *   goal  : mép trên ở H-96, cỡ chữ 14  -> tới ~H-113
     */
    _layoutHUD: function () {
        var W = this._W, H = this._H;

        this._scoreLbl.setPosition(cc.p(W / 2, H - 12));
        this._scoreCap.setPosition(cc.p(W / 2 - 96, H - 34));
        this._infoLbl.setPosition(cc.p(W / 2, H - 62));
        this._goalLbl.setPosition(cc.p(W / 2, H - 96));

        var gx = Math.round((W - this._gaugeW) / 2), gy = H - 89;
        this._gaugeBg.setPosition(cc.p(gx, gy));
        this._gauge.setPosition(cc.p(gx, gy));

        this._padTo(this._padX);
        this._ballLbl.setPosition(cc.p(this._padX, this._floorY - 10));

        // Bảng tổng kết: một vị trí, một hệ số co. Hệ số chỉ khác 1 trên màn quá
        // hẹp (khổ 434 + 12 lề mỗi bên) hoặc quá thấp (khổ 392 vượt 72% chiều
        // cao dùng được) — mọi máy thường thì k = 1.
        var k = Math.min(1, (W - 24) / this._ovW, (H * 0.72) / this._ovH);
        this._ovBox.setScale(k);
        this._ovBox.setPosition(cc.p(W / 2, this._botY + (H - this._botY) * 0.52));

        // Bảng kết thúc đang hiện thì cả tấm che cũng phải phủ lại theo chiều cao
        // mới, nếu không nó hụt đúng bằng chiều cao banner.
        //
        // 'waitad' cũng tính: sau khi chạm PLAY AGAIN, bảng vẫn đứng nguyên trên màn
        // trong lúc chờ quảng cáo chèn (xem _tapOver), và banner rất hay đổi chiều cao
        // đúng nhịp đó.
        if (this._state === 'over' || this._state === 'waitad') this._drawOverlayDim();
    },

    /** Dịch cả khoang bệ phóng. Bóng và ổ luôn đi cùng nhau vì chung một node. */
    _padTo: function (x) {
        this._padX = x;
        if (this._padNode) this._padNode.setPosition(x, this._ballY);
    },

    /**
     * Ẩn/hiện QUẢ BÓNG bệ, không ẩn cái ổ.
     *
     * Lúc đàn bóng đang bay thì không còn quả nào nằm chờ, nhưng cái ổ vẫn phải
     * ở đó: nó là một phần của sân, không phải một quả bóng. Ẩn cả cụm thì đáy
     * màn hình rỗng toác mỗi lượt bắn, đúng cái cảm giác "trống trải" cần bỏ.
     */
    _padShow: function (v) {
        if (this._padSp) this._padSp.setVisible(!!v);
    },

    /**
     * Bật/tắt bảng kết thúc. `label` là chữ trên nút.
     *
     * Chỉ còn một tình huống dùng tới nó (thua → PLAY AGAIN) từ khi chế độ LEVEL
     * bị gỡ, nhưng tham số vẫn giữ: nó không tốn gì và nó là chỗ mở sẵn cho bảng
     * kết thúc kiểu khác sau này, thay vì lại đóng cứng chuỗi vào trong hàm.
     */
    _setOverlay: function (show, label) {
        this._overDn.clear();
        this._ovBox.setVisible(!!show);
        if (!show) return;

        this._drawOverlayDim();
        this._retryLbl.setString(label || 'PLAY AGAIN');
    },

    /**
     * Tấm che mờ của bảng kết thúc. Tách hàm vì _layoutHUD phải vẽ lại nó khi
     * banner đổi chiều cao giữa lúc bảng đang hiện.
     *
     * Phủ TRỌN 0.._H0, kể cả dải banner ở đáy: quảng cáo là View của Android nằm
     * ĐÈ lên mặt GL nên nó vẫn hiện nguyên, còn phần nền game phía sau nó thì
     * phải tối đi cùng với cả màn — để hở đúng dải đó nhìn ra ngay là bị hụt.
     */
    _drawOverlayDim: function () {
        this._overDn.clear();
        this._overDn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H0),
                                   cc.color(8, 10, 24, 205));
    },

    // ── ĐIỂM: cộng, khoe, và bò tới nơi (task #352) ─────────────────

    /**
     * Cửa DUY NHẤT để cộng điểm. `kind` ∈ 'bricks' | 'combo' | 'turns'.
     *
     * Vì sao bắt buộc đi qua đây thay vì `this._score += n`:
     *
     *  1. GHI SỔ. Bảng tổng kết in ra ba nguồn điểm, và ba con số đó chỉ đúng khi
     *     không có đường nào cộng vòng qua. Cộng thẳng vào _score ở một chỗ nào
     *     đó là bảng tổng kết lệch tổng — mà lệch tổng thì nó còn tệ hơn không có,
     *     vì người chơi đọc xong lại càng không hiểu điểm tính kiểu gì.
     *
     *  2. HIỆU ỨNG. Mỗi cú cộng được gom vào _gainAcc; _tickScoreFx thả một dòng
     *     "+n" bay lên cạnh con số khi cụm đã chốt. Gom lại chứ không thả từng
     *     viên: một lượt khá phá vài chục viên, thả mỗi viên một nhãn là vài chục
     *     cc.LabelTTF cùng lúc đúng khung hình đắt nhất của ván.
     */
    _addScore: function (n, kind) {
        if (!(n > 0)) return;
        this._score += n;
        if (kind === 'bricks')      this._ptBricks += n;
        else if (kind === 'combo')  this._ptCombo  += n;
        else if (kind === 'turns')  this._ptTurns  += n;

        this._gainAcc += n;
        this._gainT = 0;
    },

    /**
     * Một nhịp của cú BÒ số điểm + dòng "+n" bay lên.
     *
     * Con số bò chứ không nhảy: nhảy phắt từ 1200 lên 1450 thì mắt chỉ ghi nhận
     * "số đã khác", còn bò thì nó KÉO mắt theo và người chơi cảm được là mình vừa
     * ăn một mớ. Đây cũng là chỗ duy nhất trong ván gọi setString lên _scoreLbl
     * giữa lượt, và nó bị chặn ở ~14 lần/giây — setString dựng lại texture chữ,
     * gọi mỗi khung hình là trả giá đúng lúc đàn bóng đang bay dày nhất.
     *
     * Dòng "+n" đợi 0,3 giây không có cú cộng mới rồi mới thả, hoặc thả ngay khi
     * cụm đã to hơn 200 điểm: một chuỗi phá dài thì người chơi thấy vài dòng nối
     * nhau chứ không phải một dòng khổng lồ ở cuối.
     */
    _tickScoreFx: function (dt) {
        if (!this._scoreLbl) return;

        // ── dòng "+n" ──
        if (this._gainAcc > 0) {
            this._gainT += dt;
            if (this._gainT >= 0.30 || this._gainAcc >= 200) {
                this._floatText('+' + this._gainAcc,
                                this._W / 2 + 78, this._H - 72,
                                cc.color(255, 236, 160), 20, 0.8);
                this._gainAcc = 0;
                this._gainT = 0;
            }
        }

        // ── con số bò tới nơi ──
        if (this._scoreShown === this._score) return;
        this._scoreTick += dt;
        if (this._scoreTick < 0.07) return;
        this._scoreTick = 0;

        var diff = this._score - this._scoreShown;
        // Bước bằng 1/4 quãng còn lại (tối thiểu 1, tối đa 400 một nhịp): quãng
        // ngắn thì tới nơi trong vài nhịp, quãng dài cũng không lê thê.
        var step = Math.max(1, Math.min(400, Math.ceil(Math.abs(diff) / 4)));
        this._scoreShown += (diff > 0) ? Math.min(step, diff) : Math.max(-step, diff);
        this._scoreLbl.setString('' + this._scoreShown);

        if (this._scoreShown === this._score) this._bumpScore();
    },

    /** Cái nảy chốt hạ của con số điểm — dấu chấm câu cho một cụm vừa cộng xong. */
    _bumpScore: function () {
        var l = this._scoreLbl;
        if (!l || !l.getParent()) return;
        l.stopAllActions();
        l.setScale(1);
        l.runAction(cc.sequence(
            cc.scaleTo(0.07, 1.16),
            cc.scaleTo(0.12, 1.0).easing(cc.easeBackOut())
        ));
    },

    /**
     * Cố ý KHÔNG gọi mỗi khung hình, cũng không gọi mỗi viên gạch vỡ.
     *
     * setString trên ccui.Text dựng lại texture chữ. Một lượt khá phá vài chục
     * viên, mà chuỗi phá lại dồn vào đúng lúc đàn bóng đang bay dày nhất — đó là
     * khung hình đắt nhất của cả ván, không nên nhét thêm việc vào. Nên HUD chỉ
     * cập nhật ở ranh giới lượt và ở các mốc đáng kể; phản hồi tức thời giữa lượt
     * do chữ bay và hạt lo (xem _floatText, _burst).
     */
    _updateHUD: function () {
        // Số to nhất trên màn giờ là ĐIỂM, không phải số lượt. Điểm là thứ ván
        // này tranh với kỷ lục, nên nó phải là thứ mắt bắt được mà không cần đọc.
        //
        // Con số KHÔNG in ở đây nữa — _tickScoreFx lo, nó cho số bò tới nơi thay
        // vì nhảy phắt (task #352). Chỗ này chỉ còn ép về 0 lúc ván vừa dựng lại:
        // đó là lần duy nhất không có gì để bò, và để nó bò từ điểm ván trước về
        // 0 thì người chơi thấy điểm mình tụt dần — đúng nghĩa đen ngược lại.
        if (this._score === 0) {
            this._scoreShown = 0;
            this._gainAcc = 0;
            this._scoreLbl.setString('0');
        }

        // Số lượt tụt xuống dòng phụ. Nó vẫn đáng hiện — nó là nhịp của cả game,
        // và mốc chương đếm theo nó — nhưng nó không còn là thước đo thành tích.
        this._infoLbl.setString('BEST ' + this._best +
                                '   TURN ' + this._turn +
                                '   BALLS ' + this._ballsOwned);

        this._updateGauge();

        // Bolt được ưu tiên hiển thị: nó chỉ sống 2 lượt và nó đổi hẳn cách chơi
        // (nên nhắm vào mảng dày), còn cái mốc gạch thì lúc nào cũng ở đó.
        if (this._boltTurns > 0) {
            this._goalLbl.setColor(cc.color(255, 130, 130));
            this._goalLbl.setString('POWER x2  -  ' + this._boltTurns +
                                    (this._boltTurns > 1 ? ' TURNS' : ' TURN'));
        } else {
            var left = this._nextMilestone - this._runBricks;
            if (left < 0) left = 0;
            this._goalLbl.setColor(cc.color(150, 255, 170));
            this._goalLbl.setString('NEXT BALL IN ' + left + ' BRICKS');
        }

        var n = this._ballsOwned + this._pending;
        this._ballLbl.setString('x' + n);
        this._ballLbl.setPosition(cc.p(this._padX, this._floorY - 10));
    },

    /**
     * Thanh tiến độ = đã đi được bao nhiêu phần của mốc "+1 bóng".
     *
     * Đo theo số gạch đã phá TRONG VÁN so với mốc kế tiếp. Con số này không bao
     * giờ lùi (mốc chỉ tăng, gạch chỉ cộng), nên thanh chỉ chạy tới rồi về 0 khi
     * ăn mốc — đúng cái nhịp mà mắt đọc ra là "sắp được thưởng".
     *
     * Chiều rộng dưới 2 lần bề dày viền thì Scale9Sprite không còn chỗ cho phần
     * giữa và hai đầu bo góc chồng lên nhau, ra một cục méo. Nên dưới ngưỡng đó
     * thì GIẤU hẳn thanh: 0-2% tiến độ thì không có gì để khoe.
     */
    _updateGauge: function () {
        if (!this._gauge) return;

        var left = this._nextMilestone - this._runBricks;
        if (left < 0) left = 0;
        var k = 1 - (left / BQ_BRICKS_PER_BALL);
        if (k < 0) k = 0;
        if (k > 1) k = 1;

        var w   = Math.round(this._gaugeW * k);
        var min = 30;   // 2 x cap inset (13) + vài px cho phần giữa
        if (w < min) { this._gauge.setVisible(false); return; }

        this._gauge.setVisible(true);
        this._gauge.setContentSize(cc.size(w, this._gaugeH));
    },

    // ── lưu trữ ─────────────────────────────────────────────────────

    _loadInt: function (key, dflt) {
        try {
            var n = parseInt(cc.sys.localStorage.getItem(key), 10);
            return isNaN(n) ? dflt : n;
        } catch (e) { return dflt; }
    },

    _saveInt: function (key, v) {
        try { cc.sys.localStorage.setItem(key, '' + v); } catch (e) {}
    },

    _loadCareer: function () {
        // `last` = số lượt của VÁN VÔ TẬN gần nhất. Thêm vào để sảnh trả lời được
        // câu hỏi "thoát ra lobby cũng không có thông số": chỉ có kỷ lục thì
        // người vừa thua không biết ván vừa rồi mình đi được xa hay gần so với
        // kỷ lục. Khoá cũ chưa có trường này thì vòng lặp dưới bỏ qua, còn 0 —
        // và sảnh hiểu 0 là "chưa chơi ván nào", không hiện dòng đó.
        var c = { games: 0, turns: 0, bricks: 0, picks: 0, last: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(BQ_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                for (var k in c) if (typeof o[k] === 'number') c[k] = o[k];
            }
        } catch (e) { /* dữ liệu hỏng thì coi như chơi lần đầu */ }
        return c;
    },

    _saveCareer: function () {
        try {
            cc.sys.localStorage.setItem(BQ_CAREER_KEY, JSON.stringify(this._career));
        } catch (e) { /* hết chỗ lưu thì bỏ qua, không được làm sập ván chơi */ }
    },

    /**
     * Chốt sổ ván vừa rồi vào HỒ SƠ BỀN (BQProfile), nguồn của bảng thành tích
     * ngoài sảnh — xem task #225 và khối `career` đầu BrickQuestProfile.js.
     *
     * Vì sao không nhét mấy con số này vào chính this._career: khoá BQ_CAREER_KEY
     * bị _saveCareer ghi đè nguyên cục mỗi ván, và cục đó do _loadCareer dựng ra
     * với đúng năm trường. Thêm trường vào là ván sau xoá mất, im lặng.
     *
     * Cờ _runNoted chặn cộng đúp: _endGame gọi vào đây, rồi người chơi bấm back
     * ngay trên bảng kết thúc thì _quitToLobby gọi lần nữa với đúng con số đó.
     * Cờ được hạ ở _reset, tức mỗi ván mới lại chốt được một lần.
     */
    _noteCareer: function () {
        if (this._runNoted) return;
        this._runNoted = true;
        try {
            BQProfile.noteRun(this._score, this._turn, this._runBricks,
                              this._toneChapter());
        } catch (e) { cc.log('BQ: khong ghi duoc thanh tich - ' + e); }
    }
});
