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
// Bộ SPACE: quả cầu +1 / +3 bóng đều là cầu năng lượng cyan, sét là cầu đỏ,
// kim cương lơ — màu quầng theo đúng màu art mới.
var BQ_ITEM_GLOW = {
    plus:  { r: 120, g: 240, b: 255 },   // +1 bóng  — cyan
    ball3: { r: 160, g: 200, b: 255 },   // +3 bóng  — lam nhạt
    gem:   { r: 130, g: 210, b: 255 },   // kim cương — lơ
    bolt:  { r: 255, g: 120, b: 120 }    // sát thương x2 — đỏ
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
        BrickQuestSoundEngine.music(0.5);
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
        // Tai thỏ / Dynamic Island (iOS dọc): _H = mép trên DÙNG ĐƯỢC = H0 - safeTop -> HUD, nút LOBBY, trần sân hạ
        // theo; nền / tấm che mờ vẫn phủ 0.._H0. Android / portal cũ: safeTop = 0 -> _H == _H0 như cũ.
        this._H0 = size.height;
        this._H  = size.height - bqSafeTop();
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

        // Nền SPACE: ảnh bq_bg_board phủ kín màn (_layoutField dựng sau preload),
        // _bgDn chỉ còn lớp kính tối rất mờ trong lòng sân cho số trên gạch nổi.
        this._bgDn = new cc.DrawNode();
        this.addChild(this._bgDn, -19);

        // Đường ngắm = chuỗi sao nhỏ dựng sẵn (_aimPool, _layoutField), không vẽ
        // lại DrawNode mỗi khung.
        this._aimLayer = new cc.Node();
        this.addChild(this._aimLayer, 6);

        this._fxDn = new cc.DrawNode();
        this.addChild(this._fxDn, 7);

        // Hiệu ứng sprite cộng sáng (sóng xung kích, chớp, tia laser): mỗi cái tự
        // chạy action rồi removeSelf. Trên gạch (z=1) và mảnh vỡ, dưới bóng (z=8).
        this._glowLayer = new cc.Node();
        this.addChild(this._glowLayer, 7);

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
        // có, mà thiếu binding thì release im lặng chứ không báo. Rèm là CHÍNH ẢNH
        // NỀN, cắt đúng dải trên trần (_bgTop, dựng ở _layoutField) đặt giữa gạch
        // (z=1, kèm mảnh vỡ z=5) và HUD (z>=9): nhìn liền với nền nên không ai thấy
        // nó là tấm che. Chừa 2px để không gặm mất nét trần.

        // Khung sân kính cyan + hàng rào laser ở vạch chết (sprite, _layoutField).
        // _drawWarn chỉ đổi độ sáng / bề dày của tia laser, không vẽ lại gì.
        this._fieldLayer = new cc.Node();
        this.addChild(this._fieldLayer, 8);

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

        this._layoutField();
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
        this._quitOut = null;
        if (cc.director.isPaused && cc.director.isPaused()) cc.director.resume();
        BrickQuestSoundEngine.musicHold(false);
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

        this._layoutField();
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
        var col = BQ_ITEM_GLOW[b.kind] || { r: 255, g: 235, b: 150 };

        // Quầng = sprite chấm sáng cộng sáng (bq_glow) sau lưng quả cầu, to ~1,5
        // lần art, nở-bóp nhẹ. Node con nằm trong hệ toạ độ đã co của sprite vật
        // phẩm nên tỉ lệ theo bề ngang ảnh là đủ.
        var g = BQAssets.makeFx('glow');
        g.setColor(cc.color(col.r, col.g, col.b));
        var k = cs.width * 1.55 / g.getContentSize().width;
        g.setScale(k * 0.92);
        g.setOpacity(200);
        g.setPosition(cs.width / 2, cs.height / 2);
        b.sp.addChild(g, -1);

        // RepeatForever phải là action NGOÀI CÙNG (nhét trong cc.sequence là chết
        // im ở khung đầu). Lệch pha theo vị trí sinh ra bằng thời lượng nhịp đầu
        // ngẫu nhiên chứ không bằng delayTime đứng trước.
        var t = 0.55 + 0.2 * Math.random();
        g.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(t, k * 1.12),
            cc.scaleTo(t, k * 0.92)
        )));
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

        // Nút "< LOBBY" là ảnh in sẵn chữ (bq_u_lobby), góc trên-trái như mockup.
        this._backSp = BQUi.spH('lobby', BQ_BACK_H);
        this._backSp.setAnchorPoint(cc.p(0, 1));
        this.addChild(this._backSp, 100);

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
     *  1. cc.director.pause() DỪNG cả scheduler lẫn action: pause ngay thì cú bung
     *     đứng im ở tỉ lệ 0,55 rồi treo ở đó. Nên (anh 05/11 "mở popup chưa wow")
     *     hộp bung + nội dung hiện so le TRƯỚC, director chỉ pause ở callFunc cuối
     *     (BQ_FX_UI.pauseAt), nhạc dừng cùng nhịp đó (musicHold). Trong quãng chờ
     *     ván KHÔNG được chạy tiếp: update tự đứng khi _quitDlg còn đó (xem
     *     update) — y như hồi pause ngay khung đầu. Sau pause mọi thứ đứng im, nên
     *     popup này không có vòng lặp (nút thở / lấp lánh) — chỉ quầng vàng sau
     *     tiêu đề sáng lên rồi đứng.
     *  2. Phải resume TRƯỚC runScene ở nhánh YES. Đổi cảnh trong lúc director còn
     *     paused thì sảnh dựng xong nhưng không có nhịp update nào chạy — sảnh
     *     đứng hình, và không còn ai để bấm resume nữa. Đóng trước lúc pause thì
     *     cú pause hẹn sẵn bị huỷ cùng dlg.stopAllActions (và tự hỏi lại _quitDlg).
     *
     * Listener gắn theo NODE popup (scene-graph priority): node con được phát sự
     * kiện trước node cha, nên phím back lúc này đóng hộp thoại chứ không rơi
     * xuống listener của chính lớp game và mở thêm một hộp nữa.
     */
    _showQuitConfirm: function () {
        var self = this;
        if (this._dead || this._leaving || this._quitDlg || this._quitOut) return;
        if (this._state === 'waitad') return;
        if (this._state === 'over' || (this._turn === 0 && this._score === 0)) {
            this._quitToLobby();
            return;
        }

        var W = this._W, H = this._H, F = BQ_FX_UI;
        var dlg = new cc.Node();
        dlg.setPosition(0, 0);
        this.addChild(dlg, 200);
        this._quitDlg = dlg;

        // Nền mờ phủ TRỌN 0.._H0 kể cả dải banner: banner là View của Android nằm
        // đè lên mặt GL nên nó vẫn hiện, nhưng nền game phía sau nó mà không tối
        // đi thì nhìn ra ngay là tấm che bị hụt một dải.
        var dim = new cc.DrawNode();
        dim.drawSolidRect(cc.p(0, 0), cc.p(W, this._H0), cc.color(6, 8, 20, 214));
        dlg.addChild(dim, 0);

        // Bộ SPACE (mockup anh duyệt): khung kính popup, tiêu đề là ảnh chữ vàng
        // phát sáng, hai nút ảnh in sẵn chữ QUIT (đỏ) / KEEP PLAYING (cyan).
        // Mọi thứ trừ nền mờ là con của MỘT khối neo ở tâm khung (bung cùng nhau).
        var pw = Math.min(W - 24, 440), ph = 258;
        var px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
        var box = BQWow.group(dlg, px + pw / 2, py + ph / 2, W, this._H0, 1);
        var pop = BQUi.popup(pw, ph);
        pop.setAnchorPoint(cc.p(0, 0));
        pop.setPosition(cc.p(px, py));
        box.addChild(pop, 1);

        var mk = function (str, x, y, size, col, font) {
            var t = new ccui.Text(str, font || BQ_FONT, size);
            t.setAnchorPoint(cc.p(0.5, 0.5));
            t.setPosition(x, y);
            t.setColor(col);
            box.addChild(t, 3);
            return t;
        };

        var title = BQUi.spH('t_quit', 38);
        var tk = Math.min(1, (pw - 60) / (title.getContentSize().width * title.getScale()));
        title.setScale(title.getScale() * tk);
        title.setPosition(W / 2, py + ph - 48);
        // quầng vàng sau tiêu đề: sáng lên trong lúc hộp bung rồi đứng (director pause)
        BQWow.glowPulse(box, W / 2, py + ph - 48, pw * 0.74, 78, 0, 120, 0, cc.color(255, 200, 90), 2);
        box.addChild(title, 3);
        var l1 = mk('SCORE ' + this._score + '  -  TURN ' + this._turn,
                    W / 2, py + ph - 96, 17, cc.color(225, 235, 255), BQ_FONT_TITLE);
        var l2 = mk('YOU LOSE THIS RUN AND ITS GEMS', W / 2, py + ph - 124, 12,
                    cc.color(255, 120, 120));

        var bh = 60, by = py + 34;
        var yesSp = BQUi.spH('btn_quit', bh), noSp = BQUi.spH('btn_keep', bh);
        var yw = yesSp.getContentSize().width * yesSp.getScale();
        var nw = noSp.getContentSize().width * noSp.getScale();
        var gap = 14, sum = yw + gap + nw;
        if (sum > pw - 40) {
            var sk = (pw - 40) / sum;
            yesSp.setScale(yesSp.getScale() * sk);
            noSp.setScale(noSp.getScale() * sk);
            yw *= sk; nw *= sk; gap *= sk; bh *= sk;
            sum = pw - 40;
        }
        var yesX = Math.round(W / 2 - sum / 2), noX = Math.round(yesX + yw + gap);
        yesSp.setAnchorPoint(cc.p(0, 0));
        yesSp.setPosition(yesX, by);
        noSp.setAnchorPoint(cc.p(0, 0));
        noSp.setPosition(noX, by);
        box.addChild(yesSp, 2);
        box.addChild(noSp, 2);

        // ── chuyển động mở, rồi mới pause ──
        BQWow.boxIn(box, dim, 1);
        BQWow.stampIn(title, F.itemAt);
        BQWow.sparkBurst(box, W / 2, py + ph - 48, 6, pw * 0.36, 34, F.sparkSize * 0.8, F.itemAt + 0.1,
                         cc.color(255, 230, 160), 4);
        BQWow.popIn(l1, F.itemAt + F.itemGap);
        BQWow.popIn(l2, F.itemAt + 2 * F.itemGap);
        BQWow.popIn(yesSp, F.itemAt + 3 * F.itemGap);
        BQWow.popIn(noSp, F.itemAt + 4 * F.itemGap);
        dlg.runAction(cc.sequence(cc.delayTime(F.pauseAt), cc.callFunc(function () {
            if (self._quitDlg !== dlg || self._dead) return;
            cc.director.pause();
            BrickQuestSoundEngine.musicHold(true);   // director dừng thì bộ lặp nhạc cũng đứng -> dừng nhạc theo
        })));

        var qt = null, qk = null;
        var unhook = function () {
            if (qt) cc.eventManager.removeListener(qt);
            if (qk) cc.eventManager.removeListener(qk);
            if (self._quitTouch === qt) self._quitTouch = null;
            if (self._quitKey === qk) self._quitKey = null;
            qt = qk = null;
        };
        var close = function (fast) {
            if (self._quitDlg !== dlg) return;
            self._quitDlg = null;
            dlg.stopAllActions();                    // huỷ cú pause hẹn sẵn nếu chưa tới lúc
            cc.director.resume();
            BrickQuestSoundEngine.musicHold(false);
            // Rời ván (YES) thì gỡ luôn. Ở lại thì rút khối + nhạt nền rồi mới gỡ; trong lúc rút hai listener vẫn
            // còn và nuốt chạm / back (không lọt xuống thành một cú ngắm), _quitOut chặn mở chồng hộp mới.
            if (fast) { unhook(); if (dlg.getParent()) dlg.removeFromParent(); return; }
            self._quitOut = dlg;
            BQWow.boxOut(box, dim, 1, function () {
                unhook();
                if (self._quitOut === dlg) self._quitOut = null;
                if (dlg.getParent()) dlg.removeFromParent();
            });
        };

        this._quitTouch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._quitDlg !== dlg) return true;     // đang rút: nuốt, không nhận nút
                var loc = touch.getLocation();
                var hit = function (x, w) {
                    return loc.x >= x && loc.x <= x + w &&
                           loc.y >= by && loc.y <= by + bh;
                };
                if (hit(yesX, yw)) {
                    close(true);           // resume nằm trong close, TRƯỚC runScene
                    self._quitToLobby();
                } else if (hit(noX, nw)) {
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
        qt = this._quitTouch;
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
        qk = this._quitKey;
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
        var sp = this._backSp;
        var bw = sp.getContentSize().width * sp.getScale(), bh = BQ_BACK_H;
        var bx = 12, by = this._H - 12 - bh;
        sp.setPosition(bx, this._H - 12);
        // Vùng chạm nới 6 đv mỗi phía: nút thấp, ngón cái hay chạm hụt mép dưới.
        this._backRect = { x: bx - 6, y: by - 6, w: bw + 12, h: bh + 12 };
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
                self._hideAim();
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
        this._hideAim();

        var vx = Math.cos(this._aimAng) * BQ_BALL_SPEED;
        var vy = Math.sin(this._aimAng) * BQ_BALL_SPEED;

        // Màu bóng đổi theo lượt: một dấu hiệu rẻ tiền cho thấy ván đang tiến, vì
        // bức tường thì lượt nào cũng na ná lượt nào. Trước đây skin đã mua ghim
        // một màu cố định; skin bị gỡ nên vòng xoay năm màu là đường duy nhất.
        var tier = 1 + (this._turn % 5);

        // Giãn cách rời bệ co lại khi băng dài — xem bqBallGap. Tính MỘT lần
        // ngoài vòng lặp: nó chỉ phụ thuộc độ dài băng.
        var gap = bqBallGap(this._ballsOwned);

        // Vệt sao chổi là CON của quả bóng (z -1, cùng atlas, trộn alpha thường)
        // chứ không phải node rời: gỡ bóng là gỡ luôn vệt, và bóng + vệt chung
        // texture/blend nên cả đàn vẫn gộp chung lượt vẽ. Quả bóng xoay theo hướng
        // bay (_syncBalls) nên vệt luôn kéo sau lưng nó.
        var tc = BQ_BALL_TRAIL[tier] || BQ_BALL_TRAIL[1];
        for (var i = 0; i < this._ballsOwned; i++) {
            var sp = BQAssets.makeBall(tier);
            sp.setPosition(this._padX, this._ballY);
            var tr = BQAssets.makeFx('trail');
            tr.setBlendFunc(cc.SRC_ALPHA, cc.ONE_MINUS_SRC_ALPHA);
            tr.setAnchorPoint(cc.p(0.94, 0.5));
            tr.setScaleX(BQ_TRAIL_LEN / sp.getScale() / tr.getContentSize().width);
            tr.setScaleY(BQ_TRAIL_THICK / sp.getScale() / tr.getContentSize().height);
            tr.setPosition(sp.getContentSize().width / 2, sp.getContentSize().height / 2);
            tr.setColor(tc);
            tr.setVisible(false);
            sp.addChild(tr, -1);
            sp.setRotation(-this._aimAng * 180 / Math.PI);
            this.addChild(sp, 8);
            this._balls.push({
                x: this._padX, y: this._ballY,
                vx: vx, vy: vy,
                delay: i * gap,
                landed: false, done: false, anchor: false,
                sp: sp, tr: tr, trailOn: false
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
        // QUIT THIS RUN? đang mở: ván đứng yên ngay từ khung đầu. Director chỉ pause khi hộp bung xong
        // (BQ_FX_UI.pauseAt, xem _showQuitConfirm) — trong quãng đó bóng / tường không được chạy tiếp.
        if (this._quitDlg) return;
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
            BrickQuestSoundEngine.playLaser(); this._shake(BQ_SHAKE_MAG);
            this._beam(x, y, false); this._clearRow(r);
        } else if (kind === 'laser_v') {
            BrickQuestSoundEngine.playLaser(); this._shake(BQ_SHAKE_MAG);
            this._beam(x, y, true); this._clearCol(c);
        } else if (kind === 'bomb') {
            BrickQuestSoundEngine.playBomb(); this._shake(BQ_SHAKE_MAG * 1.6);
            this._ring(x, y, [255, 170, 80], this._cell * 2.2); this._clearAround(r, c);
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
            this._floatText('COMBO x' + this._combo + '!', x, y,
                            cc.color(130, 235, 255), 26);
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
            this._floatText('+3 BALLS', x, y, cc.color(160, 200, 255), 21);
            BrickQuestSoundEngine.playPickup();
        } else if (kind === 'bolt') {
            this._boltTurns = BQ_BOLT_TURNS;
            this._floatText('POWER x2', x, y, cc.color(255, 120, 120), 21);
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
            this._floatText('+1 BALL', x, y, cc.color(120, 240, 255), 20);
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

    /**
     * Đặt sprite theo vị trí mô phỏng. Bóng đang bay xoay theo vận tốc để vệt
     * sao chổi (con z -1) kéo đúng sau lưng; bóng chờ trong băng hoặc đã về đáy
     * thì tắt vệt. Chỉ setPosition / setRotation / setVisible: không cấp phát gì
     * trong vòng nóng này.
     */
    _syncBalls: function () {
        for (var i = 0; i < this._balls.length; i++) {
            var b = this._balls[i];
            if (!b.sp) continue;
            b.sp.setPosition(b.x, b.y);
            var fly = !b.landed && b.delay <= 0;
            if (fly) b.sp.setRotation(-Math.atan2(b.vy, b.vx) * 57.29578);
            if (fly !== b.trailOn) {
                b.trailOn = fly;
                if (b.tr) b.tr.setVisible(fly);
            }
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
            this._showRevive(function () { CasualAds._playRevive(onRevive, onEnd); },
                             onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Popup hồi sinh CONTINUE? theo mockup SPACE (anh duyệt 01/11).
     *
     * Dựng RIÊNG trong game thay vì _showRevivePopup của Popups.js: popup chung
     * vẽ bằng DrawNode cho cả bộ game casual, đổi nó là đổi cả game khác và phải
     * đẩy portal. Luồng giữ nguyên y hệt: WATCH -> onYes (CasualAds._playRevive
     * đếm suất + chiếu), NO THANKS hoặc back -> onNo (_endGame). Mỗi nút chỉ ăn
     * MỘT lần: chạm đúp lúc popup đang gỡ không gọi quảng cáo hai lượt.
     *
     * Chuyển động (anh 05/11, BQ_FX_UI): nền mờ dần vào (đứng NGOÀI khối — bản trước
     * co cả nền theo khối nên hở bốn mép lúc bung), khối bung 0,55 -> 1,04 -> 1, tiêu
     * đề đóng dấu + quầng vàng sáng nhịp + sao lấp lánh quanh tiêu đề / bốn góc, dòng
     * phụ + hai nút bung so le, WATCH (nút chính) thở + vệt sáng. KHÔNG pause director:
     * popup gắn CasualAds (setTimeout treo scheduler). Chọn xong thì gọi tiếp NGAY
     * (quảng cáo / bảng tổng kết không phải chờ), khối rút rồi mới gỡ; trong lúc rút
     * popup vẫn nuốt chạm.
     */
    _showRevive: function (onYes, onNo) {
        var self = this, W = this._W, H = this._H, F = BQ_FX_UI;
        var dlg = new cc.Node();
        this.addChild(dlg, 200);

        var dim = new cc.DrawNode();
        dim.drawSolidRect(cc.p(0, 0), cc.p(W, this._H0), cc.color(4, 6, 22, 200));
        dlg.addChild(dim, 0);

        var pw = Math.min(W - 24, 440), ph = 230;
        var px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
        var box = BQWow.group(dlg, px + pw / 2, py + ph / 2, W, this._H0, 1);
        var pop = BQUi.popup(pw, ph);
        pop.setAnchorPoint(cc.p(0, 0));
        pop.setPosition(px, py);
        box.addChild(pop, 1);

        var ty = py + ph - 50;
        BQWow.glowPulse(box, W / 2, ty, pw * 0.74, 84, 50, 130, 0.9, cc.color(255, 200, 90), 2);
        var title = BQUi.spH('t_continue', 42);
        title.setPosition(W / 2, ty);
        box.addChild(title, 3);

        var sub = new ccui.Text('WATCH A VIDEO TO REVIVE', BQ_FONT, 15);
        sub.setColor(cc.color(215, 230, 255));
        sub.setPosition(W / 2, py + ph - 96);
        box.addChild(sub, 3);

        var bh = 60, by = py + 32, gap = 14;
        var yes = BQUi.spH('btn_watch', bh), no = BQUi.spH('btn_nothanks', bh);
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
        // WATCH trong node con neo ở tâm nút: thở quanh tâm, vệt sáng đi theo
        var yb = BQWow.group(box, yx + yw / 2, by + bh / 2, W, this._H0, 2);
        yes.setAnchorPoint(cc.p(0, 0));
        yes.setPosition(yx, by);
        yb.addChild(yes, 0);
        no.setAnchorPoint(cc.p(0, 0));
        no.setPosition(nx, by);
        box.addChild(no, 2);

        // ── chuyển động mở ──
        BQWow.boxIn(box, dim, 1);
        BQWow.stampIn(title, F.itemAt);
        BQWow.sparkBurst(box, W / 2, ty, 7, pw * 0.38, 36, F.sparkSize * 0.85, F.itemAt + 0.1,
                         cc.color(255, 230, 160), 4);
        BQWow.popIn(sub, F.itemAt + F.itemGap);
        var t = BQWow.popIn(yb, F.itemAt + 2 * F.itemGap);
        BQWow.popIn(no, F.itemAt + 3 * F.itemGap);
        BQWow.breathe(yb, t);
        BQWow.shine(yb, yx + yw / 2, by + bh / 2, yw * 0.94, bh * 0.8, t + 0.35, 2, 0.4);
        var c = 24;
        BQWow.sparkleZone(box, [[W / 2 - pw * 0.34, ty - 20, pw * 0.68, 40], [W / 2 - pw * 0.34, ty - 20, pw * 0.68, 40],
                                [px - c / 2, py + ph - c / 2, c, c], [px + pw - c / 2, py + ph - c / 2, c, c],
                                [px - c / 2, py - c / 2, c, c], [px + pw - c / 2, py - c / 2, c, c]],
                          F.popT1 + F.popT2, F.twkGap * 0.75, F.twkSize, [cc.color(255, 230, 160), cc.color(200, 240, 255)], 6);

        var done = false;
        var close = function (cb) {
            if (done) return;
            done = true;
            if (cb) cb();
            BQWow.boxOut(box, dim, 1, function () {
                cc.eventManager.removeListener(touch);
                cc.eventManager.removeListener(key);
                if (dlg.getParent()) dlg.removeFromParent();
            });
        };
        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t, ev) {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (done || self._dead) return true;
                var l = t.getLocation();
                if (l.y >= by && l.y <= by + bh) {
                    if (l.x >= yx && l.x <= yx + yw) { close(onYes); return true; }
                    if (l.x >= nx && l.x <= nx + nw) { close(onNo); return true; }
                }
                return true;
            }
        });
        cc.eventManager.addListener(touch, dlg);
        var key = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                close(onNo);
            }
        });
        cc.eventManager.addListener(key, dlg);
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
        this._ovBest.setVisible(isBest);
        this._ovOver.setVisible(!isBest);
        this._bigLbl.setString('' + this._score);

        // Ba hàng lấy số từ ba cuốn sổ của _addScore, nên cột phải cộng đúng
        // bằng con số to phía trên. Cột giữa nói CÁI GÌ sinh ra chỗ điểm đó —
        // kỷ lục combo là con số duy nhất trên bảng nói chơi HAY tới đâu chứ
        // không phải chơi LÂU tới đâu.
        this._ovRows[0].det.setString(this._runBricks + ' x ' + BQ_PT_PER_BRICK);
        this._ovRows[0].pts.setString('' + this._ptBricks);
        this._ovRows[1].det.setString('BEST x' + this._bestCombo);
        this._ovRows[1].pts.setString('' + this._ptCombo);
        this._ovRows[2].det.setString('TURN ' + this._turn);
        this._ovRows[2].pts.setString('' + this._ptTurns);

        this._ovGemLbl.setString('+' + earned);

        this._setOverlay(true);
        this._ovAnim(isBest, earned, [this._ptBricks, this._ptCombo, this._ptTurns]);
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
        // Bộ gạch pha lê SPACE (01/11): trung bình nửa sáng của bq_sq_0..10.
        var pal = [
            [44, 231, 237], [246, 196, 44], [139, 232, 42], [45, 158, 251],
            [70, 235, 82], [250, 161, 43], [136, 87, 251], [48, 219, 205],
            [250, 95, 200], [245, 72, 92], [195, 81, 249]
        ];
        var t = tier;
        if (t < 0) t = 0;
        if (t > pal.length - 1) t = pal.length - 1;
        return pal[t];
    },

    /**
     * Hiệu ứng gạch VỠ: năm-bảy mảnh pha lê (sprite bq_shard_*, tô màu viên vừa
     * vỡ, cộng sáng) bắn ra tứ phía theo một cung rồi rơi, vừa xoay vừa mờ; kèm
     * một vòng sóng xung kích nở ra tại chỗ (_ring).
     *
     * Mỗi mảnh tự chạy action rồi removeSelf — không đụng vòng update, không cần
     * dọn tay. Trần số mảnh sống cùng lúc để một quả bom nổ giữa sân không sinh
     * hàng trăm node một frame.
     */
    _shatter: function (x, y, tier, half) {
        if (!this._shardLayer) return;
        if (this._shardLayer.getChildrenCount() > 90) return;

        var col = this._shardColor(tier);
        var tint = cc.color(col[0], col[1], col[2]);
        var n = 5 + Math.floor(Math.random() * 3);   // 5..7 mảnh
        var len = Math.max(8, (half || 8) * 0.95);   // mảnh dài ~ nửa ô

        for (var i = 0; i < n; i++) {
            var sp = BQAssets.makeFx('shard_' + (i % 5));
            sp.setColor(tint);
            sp.setScale(len * (0.55 + Math.random() * 0.6) / 56);
            sp.setRotation(Math.random() * 360);
            sp.setPosition(x + (Math.random() - 0.5) * half, y + (Math.random() - 0.5) * half);
            this._shardLayer.addChild(sp);

            // Cung bay: pha 1 bắn ra ngoài (có thành phần lên), pha 2 rơi xuống
            // xa hơn — hai đoạn moveBy nối nhau đọc như một parabol.
            var ang  = Math.random() * Math.PI * 2;
            var dist = 26 + Math.random() * 40;
            var ux = Math.cos(ang) * dist;
            var uy = Math.abs(Math.sin(ang)) * dist * 0.6 + 12;
            var fall = 80 + Math.random() * 100;
            var t1 = 0.14 + Math.random() * 0.06;
            var t2 = 0.36 + Math.random() * 0.16;

            sp.runAction(cc.sequence(
                cc.spawn(
                    cc.sequence(
                        cc.moveBy(t1, cc.p(ux, uy)),
                        cc.moveBy(t2, cc.p(ux * 0.5, -fall))
                    ),
                    cc.rotateBy(t1 + t2, (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 220)),
                    cc.sequence(cc.delayTime(t1 * 0.8), cc.fadeOut(t1 + t2 - t1 * 0.8))
                ),
                cc.removeSelf()
            ));
        }
        this._ring(x, y, col, half * 1.9);
    },

    /**
     * Vòng sóng xung kích + chớp sáng tại (x, y), bán kính cuối ~r. Sprite cộng
     * sáng tự chạy rồi removeSelf; trần 40 node để bom / laser dọn cả hàng không
     * sinh vài chục vòng một khung.
     */
    _ring: function (x, y, col, r) {
        var L = this._glowLayer;
        if (!L || L.getChildrenCount() > 40) return;
        var c = cc.color(Math.min(255, col[0] + 50), Math.min(255, col[1] + 50), Math.min(255, col[2] + 50));

        var ring = BQAssets.makeFx('ring');
        var k = (r * 2) / ring.getContentSize().width;
        ring.setColor(c);
        ring.setPosition(x, y);
        ring.setScale(k * 0.25);
        L.addChild(ring);
        ring.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.30, k).easing(cc.easeOut(2.2)), cc.fadeOut(0.30)),
            cc.removeSelf()));

        var fl = BQAssets.makeFx('flash');
        var kf = (r * 1.3) / fl.getContentSize().width;
        fl.setColor(c);
        fl.setPosition(x, y);
        fl.setScale(kf * 0.5);
        fl.setRotation(Math.random() * 90);
        L.addChild(fl);
        fl.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.18, kf), cc.fadeOut(0.22)),
            cc.removeSelf()));
    },

    /**
     * Tia điện quét trọn hàng (laser ngang) hoặc trọn cột (laser dọc) — đúng
     * hàng / cột mà _clearRow / _clearCol vừa dọn. Mảnh bq_beam nằm ngang, dọc
     * thì xoay 90°. Loé lên rồi mảnh dần trong ~0,4 s.
     */
    _beam: function (x, y, vertical) {
        var L = this._glowLayer;
        if (!L) return;
        var bm = BQAssets.makeFx('beam');
        var cs = bm.getContentSize();
        var len = vertical ? (this._gridTop - this._floorY) : (this._right - this._left);
        bm.setScaleX(len / cs.width);
        bm.setScaleY(this._cell * 0.9 / cs.height);
        if (vertical) {
            bm.setRotation(90);
            bm.setPosition(x, (this._gridTop + this._floorY) / 2);
        } else {
            bm.setPosition((this._left + this._right) / 2, y);
        }
        L.addChild(bm);
        bm.runAction(cc.sequence(
            cc.delayTime(0.12),
            cc.spawn(cc.scaleTo(0.28, bm.getScaleX(), 0.05), cc.fadeOut(0.28)),
            cc.removeSelf()));
        this._ring(x, y, [150, 230, 255], this._cell * 1.2);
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
        var fs = size || 20;

        // Bộ SPACE: chữ Exo 2 đậm + một bản tối lệch xuống dưới làm bóng đổ (viền
        // enableOutline không chắc chạy trên JSB). Cả cụm nảy to lên một nhịp lúc
        // xuất hiện; hai nhãn tự mờ theo đúng nhịp cũ, node cha removeSelf khi hết.
        var node = new cc.Node();
        node.setPosition(x, y);
        var sh = new cc.LabelTTF('' + text, BQ_FONT_TITLE, fs);
        sh.setColor(cc.color(6, 10, 36));
        sh.setPosition(1.5, -2);
        node.addChild(sh, 0);
        var lbl = new cc.LabelTTF('' + text, BQ_FONT_TITLE, fs);
        lbl.setColor(col || cc.color(255, 255, 255));
        node.addChild(lbl, 1);
        this._textLayer.addChild(node);

        sh.runAction(cc.sequence(cc.delayTime(d * 0.45 + h), cc.fadeOut(d * 0.55)));
        lbl.runAction(cc.sequence(cc.delayTime(d * 0.45 + h), cc.fadeOut(d * 0.55)));
        node.setScale(0.55);
        node.runAction(cc.sequence(
            cc.spawn(cc.moveBy(d, 0, 46), cc.sequence(
                cc.scaleTo(0.12, 1.12).easing(cc.easeOut(2)),
                cc.scaleTo(0.10, 1.0))),
            cc.delayTime(h),
            cc.removeSelf()));
        return node;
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
        var f = this._fence;
        if (!f) return;

        // Hàng gạch (không tính vật phẩm) thấp nhất đang ở đâu.
        var gap = 99;
        if (this._grid && this._grid.length) {
            var low = -1;
            for (var r = this._grid.length - 1; r >= 0; r--) {
                for (var c = 0; c < this._cols; c++) {
                    var b = this._grid[r][c];
                    if (b && !BQAssets.isItem(b.kind)) { low = r; break; }
                }
                if (low >= 0) break;
            }
            if (low >= 0) gap = this._maxRows - 1 - low;   // còn mấy hàng đệm trước vạch
        }

        // Bộ SPACE: vạch chết là hàng rào laser đỏ (sprite bq_fence). Lúc yên nó
        // sáng đều; còn <= 2 hàng đệm thì đập nhịp, dày và sáng lên. Chỉ đổi
        // opacity / scaleY của sprite có sẵn — không vẽ lại gì mỗi khung.
        if (gap > 2) {
            if (this._warnOn) {
                this._warnOn = false;
                f.setOpacity(BQ_FENCE_IDLE);
                f.setScaleY(this._fenceK);
            }
            return;
        }
        this._warnOn = true;

        // gap 2 → nhịp thong thả, gap 0 → gấp gáp. Người chơi đọc được mức nguy
        // hiểm qua TỐC ĐỘ nhấp nháy chứ không phải qua việc đếm hàng.
        var hz    = (gap <= 0) ? 5.0 : (gap === 1 ? 3.2 : 2.0);
        var pulse = 0.5 + 0.5 * Math.sin(this._clock * hz * Math.PI * 2);
        f.setOpacity(Math.round(120 + 135 * pulse));
        f.setScaleY(this._fenceK * (1 + 1.3 * pulse));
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
        var pool = this._aimPool;
        if (!pool) return;
        if (this._state !== 'aim' || !this._aiming) { this._hideAim(); return; }

        var x = this._padX, y = this._ballY;
        var dx = Math.cos(this._aimAng), dy = Math.sin(this._aimAng);
        var step = 13, bounced = false, n = 0;

        for (var i = 0; i < 120 && n < pool.length; i++) {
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

            // Chuỗi sao cyan dựng sẵn: chỉ dời chỗ + bật/tắt, không cấp phát. Sao
            // trắng nhỏ lẫn vào trời sao của nền (đo trên máy 01/11), nên sao to
            // hơn, màu cyan, dày gấp rưỡi và mờ dần về cuối đường.
            if (i % 2 === 1) {
                var d = pool[n++];
                d.setPosition(x, y);
                d.setOpacity(Math.max(70, (bounced ? 150 : 255) - n * 4));
                d.setVisible(true);
            }
        }
        for (var k = n; k < this._aimShown; k++) pool[k].setVisible(false);
        this._aimShown = n;
    },

    _hideAim: function () {
        var pool = this._aimPool;
        if (!pool) return;
        for (var i = 0; i < this._aimShown; i++) pool[i].setVisible(false);
        this._aimShown = 0;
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

    /**
     * Tông nền theo chương: nhuộm ảnh nền (và rèm cắt từ chính ảnh đó) về phía
     * màu sân của chương — 45% theo màu, 55% giữ nguyên ảnh. Chương MIDNIGHT ra
     * xanh đêm, EMBER ửng đỏ, TOXIC ngả lục... nền vẫn là một cái đồng hồ đo độ
     * nguy hiểm như bản màu trơn cũ. Chỉ setColor: _toneStep gọi mỗi khung lúc
     * chuyển chương.
     */
    _drawBg: function () {
        var f = this._tone.field;
        var m = Math.max(f[0], f[1], f[2], 1);
        var tint = cc.color(Math.round(255 * (0.55 + 0.45 * f[0] / m)),
                            Math.round(255 * (0.55 + 0.45 * f[1] / m)),
                            Math.round(255 * (0.55 + 0.45 * f[2] / m)));
        if (this._bgSp) this._bgSp.setColor(tint);
        if (this._bgTop) this._bgTop.setColor(tint);
    },

    /**
     * Dựng / đặt lại mọi thứ của SÂN theo hình học hiện tại (_applyCols): ảnh nền
     * phủ kín màn, rèm trên trần, lớp kính tối trong lòng sân, khung kính cyan,
     * hàng rào laser ở vạch chết + hai đầu phát, chuỗi sao đường ngắm.
     *
     * Chỉ chạy lúc khởi động và lúc banner đổi chiều cao (_applyBannerH) — không
     * bao giờ mỗi khung hình.
     */
    _layoutField: function () {
        var W = this._W, H0 = this._H0;

        // ── nền: phủ kín màn (cover), neo giữa ──
        if (!this._bgSp) {
            this._bgSp = new cc.Sprite(BQAssets.BG);
            this.addChild(this._bgSp, -20);
        }
        var cs = this._bgSp.getContentSize();
        var k = Math.max(W / cs.width, H0 / cs.height);
        this._bgSp.setScale(k);
        this._bgSp.setPosition(W / 2, H0 / 2);

        // ── rèm trên trần = đúng dải ảnh nền phía trên trần, đặt đè lên gạch ──
        var y0 = this._gridTop + 2;
        var rect = cc.rect((cs.width - W / k) / 2, (cs.height - H0 / k) / 2,
                           W / k, Math.max(1, (H0 - y0) / k));
        if (!this._bgTop) {
            this._bgTop = new cc.Sprite(BQAssets.BG, rect);
            this._bgTop.setAnchorPoint(cc.p(0.5, 1));
            this.addChild(this._bgTop, 6);
        } else {
            this._bgTop.setTextureRect(rect);
        }
        this._bgTop.setScale(k);
        this._bgTop.setPosition(W / 2, H0);

        // ── kính tối rất mờ trong lòng sân: số trắng trên gạch pha lê nổi hơn ──
        this._bgDn.clear();
        this._bgDn.drawSolidRect(cc.p(this._left, this._floorY), cc.p(this._right, this._gridTop),
                                 cc.color(4, 8, 30, BQ_FIELD_GLASS));

        // ── khung kính cyan ôm sân, đáy khung đi qua bệ phóng như mockup ──
        if (this._frame) this._frame.removeFromParent();
        var fx0 = this._left - 7, fx1 = this._right + 7;
        var fy0 = this._floorY - 3, fy1 = this._gridTop + 7;
        this._frame = BQUi.nine('frame', fx1 - fx0, fy1 - fy0, 0.5, BQ_ART.frame);
        this._frame.setAnchorPoint(cc.p(0, 0));
        this._frame.setPosition(fx0, fy0);
        this._fieldLayer.addChild(this._frame, 0);

        // ── hàng rào laser ở vạch chết ──
        if (!this._fence) {
            this._fence = BQAssets.makeFx('fence');
            this._fieldLayer.addChild(this._fence, 2);
            this._emitL = BQUi.spH('emitter', 15);
            this._fieldLayer.addChild(this._emitL, 3);
            this._emitR = BQUi.spH('emitter', 15);
            this._emitR.setFlippedX(true);
            this._fieldLayer.addChild(this._emitR, 3);
        }
        var fcs = this._fence.getContentSize();
        this._fenceK = 9 / fcs.height;
        this._fence.setScaleX((this._right - this._left) / fcs.width);
        this._fence.setScaleY(this._fenceK);
        this._fence.setOpacity(BQ_FENCE_IDLE);
        this._fence.setPosition((this._left + this._right) / 2, this._deathY);
        this._warnOn = false;
        this._emitL.setPosition(this._left - 3, this._deathY);
        this._emitR.setPosition(this._right + 3, this._deathY);

        // ── chuỗi sao đường ngắm, dựng một lần ──
        if (!this._aimPool) {
            this._aimPool = [];
            this._aimShown = 0;
            for (var i = 0; i < 62; i++) {
                var d = BQAssets.makeFx('spark');
                d.setScale(BQ_AIM_DOT / d.getContentSize().width);
                d.setColor(cc.color(110, 225, 255));
                d.setVisible(false);
                this._aimLayer.addChild(d);
                this._aimPool.push(d);
            }
        }
    },

    _initHUD: function () {
        var W = this._W, H = this._H;

        // Bộ SPACE (mockup anh duyệt 01/11): số điểm to Exo 2 đậm ở giữa đỉnh,
        // dưới là dòng BEST / TURN / BALLS, thanh năng lượng cyan và dòng mục tiêu
        // màu chanh. Cả khối nằm gọn trong BQ_TOP_PAD (120) phía trên khung sân.
        this._scoreLbl = new ccui.Text('0', BQ_FONT_TITLE, 42);
        this._scoreLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._scoreLbl.setColor(cc.color(255, 255, 255));
        this.addChild(this._scoreLbl, 50);

        // Nhãn "SCORE" cạnh con số (task #352): một con số trần ở đỉnh màn không
        // đọc ra là ĐIỂM. Neo phải tại W/2-96, lùi đủ xa cho số sáu chữ số.
        this._scoreCap = new ccui.Text('SCORE', BQ_FONT, 12);
        this._scoreCap.setAnchorPoint(cc.p(1, 0.5));
        this._scoreCap.setColor(cc.color(120, 170, 230));
        this.addChild(this._scoreCap, 50);

        this._infoLbl = new ccui.Text('', BQ_FONT, 13);
        this._infoLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._infoLbl.setColor(cc.color(205, 220, 245));
        this.addChild(this._infoLbl, 50);

        // Dòng mục tiêu ngắn hạn: "còn bao nhiêu gạch nữa thì được thêm một quả",
        // và khi bolt đang chạy thì nhường chỗ cho trạng thái x2.
        this._goalLbl = new ccui.Text('', BQ_FONT, 12);
        this._goalLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._goalLbl.setColor(BQ_GOAL_C);
        this.addChild(this._goalLbl, 50);

        // Thanh tiến độ MỐC GẠCH -> +1 BÓNG: liếc là biết, khỏi đọc số.
        this._gaugeH = 9;
        this._gaugeW = 260;

        this._gaugeBg = BQUi.gaugeBg(this._gaugeW, this._gaugeH);
        this._gaugeBg.setAnchorPoint(cc.p(0, 0.5));
        this.addChild(this._gaugeBg, 50);

        this._gauge = BQUi.gauge(this._gaugeW, this._gaugeH);
        this._gauge.setAnchorPoint(cc.p(0, 0.5));
        this._gauge.setVisible(false);   // 0% thì giấu hẳn, xem _updateGauge
        this.addChild(this._gauge, 51);

        // ── BỆ PHÓNG ──
        //
        // Vòng cổng cyan (bq_pad) + quả bóng sao nằm trong lòng nó, gói chung MỘT
        // node: dịch bệ theo ngón tay chỉ là setPosition trên node cha, hai mảnh
        // không bao giờ rời nhau. Không DrawNode nào ở đây, không vẽ lại gì.
        this._padNode = new cc.Node();
        this.addChild(this._padNode, 9);

        this._padRing = BQAssets.makePad(true);
        this._padRing.setPosition(0, -BQ_BALL_R * 0.62);
        this._padNode.addChild(this._padRing, 0);

        this._padSp = BQAssets.makeBall(0);
        this._padSp.setPosition(0, 0);
        this._padNode.addChild(this._padSp, 1);

        this._ballLbl = new ccui.Text('x1', BQ_FONT_TITLE, 17);
        this._ballLbl.setAnchorPoint(cc.p(0.5, 1));
        this._ballLbl.setColor(cc.color(255, 222, 120));
        this.addChild(this._ballLbl, 50);

        // Màn tối phủ toàn bộ vẫn là DrawNode: chỉ là một mảng đen mờ.
        this._overDn = new cc.DrawNode();
        this.addChild(this._overDn, 68);

        this._initOverBox();

        this._layoutHUD();
    },

    /**
     * Bảng tổng kết cuối ván (task #355), dựng lại theo mockup SPACE.
     *
     *  1. MỘT NODE BỌC (_ovBox) chứa tất cả, bố cục bằng toạ độ CỤC BỘ quanh tâm
     *     khung; _layoutHUD chỉ đặt MỘT vị trí, _setOverlay chỉ bật/tắt một cái.
     *  2. KHỔ CỐ ĐỊNH BQ_OV_W x BQ_OV_H rồi co cả cụm bằng setScale nếu màn
     *     hẹp/thấp hơn — bố cục chỉ có đúng một bản.
     *
     * Tiêu đề là ẢNH chữ phát sáng in sẵn (NEW BEST! vàng / RUN OVER cyan) — hai
     * sprite, _endGame bật đúng một cái. Nút PLAY AGAIN cũng in sẵn chữ.
     *
     * _ovSeq ghi các hàng theo thứ tự hiện (anh 05/11, xem _ovAnim); _ovFxB / _ovFx là
     * hai node chứa quầng / lấp lánh / chùm sao của MỘT lần hiện, dọn sạch khi ẩn bảng.
     */
    _initOverBox: function () {
        var w = BQ_OV_W, h = BQ_OV_H;
        this._ovW = w;
        this._ovH = h;

        var box = new cc.Node();
        box.setVisible(false);
        this.addChild(box, 69);
        this._ovBox = box;

        var top = h / 2;
        var xL  = -w / 2 + 34;   // cột TÊN,      neo trái
        var xM  = 62;            // cột CHI TIẾT, neo phải
        var xR  = w / 2 - 34;    // cột ĐIỂM,     neo phải

        var panel = BQUi.popup(w, h);
        panel.setAnchorPoint(cc.p(0.5, 0.5));
        panel.setPosition(0, 0);
        box.addChild(panel, 0);
        this._ovFxB = new cc.Node();     // quầng sau tiêu đề
        box.addChild(this._ovFxB, 1);
        this._ovFx = new cc.Node();      // lấp lánh / chùm sao / vòng sóng, trên chữ
        box.addChild(this._ovFx, 4);
        var seq = this._ovSeq = [];

        function lbl(str, font, size, col, ax, x, y) {
            var t = new ccui.Text(str, font, size);
            t.setAnchorPoint(cc.p(ax, 0.5));
            t.setColor(col);
            t.setPosition(x, y);
            box.addChild(t, 2);
            return t;
        }

        var cDim  = cc.color(140, 175, 225);
        var cMute = cc.color(200, 220, 250);
        var cGold = cc.color(255, 214, 110);

        this._ovBest = BQUi.spH('t_newbest', 44);
        this._ovBest.setPosition(0, top - 50);
        box.addChild(this._ovBest, 2);
        this._ovOver = BQUi.spH('t_runover', 40);
        this._ovOver.setPosition(0, top - 50);
        box.addChild(this._ovOver, 2);

        this._bigLbl = lbl('0', BQ_FONT_TITLE, 46, cc.color(255, 255, 255), 0.5, 0, top - 110);
        seq.push([this._bigLbl, lbl('SCORE', BQ_FONT, 12, cDim, 0.5, 0, top - 142)]);

        var d1 = BQUi.spW('divider', w - 70);
        d1.setPosition(0, top - 160);
        box.addChild(d1, 1);
        seq.push([d1]);

        // Ba nguồn điểm, mỗi nguồn một hàng "tên | chi tiết | điểm". Ba con số ở
        // cột phải CỘNG ĐÚNG BẰNG tổng ở trên, lấy thẳng từ ba cuốn sổ
        // _ptBricks/_ptCombo/_ptTurns chứ không tính lại.
        var names = ['BRICKS', 'COMBOS', 'SURVIVAL'];
        this._ovRows = [];
        for (var i = 0; i < 3; i++) {
            var y = top - 186 - i * 31;
            var nm = lbl(names[i], BQ_FONT, 15, cMute, 0, xL, y);
            var rw = {
                det: lbl('', BQ_FONT, 14, cDim, 1, xM, y),
                pts: lbl('', BQ_FONT_TITLE, 18, cc.color(255, 255, 255), 1, xR, y),
                at: seq.length
            };
            this._ovRows.push(rw);
            seq.push([nm, rw.det, rw.pts]);
        }

        // Công thức, in thẳng ra chứ không để người chơi đoán (task #352).
        seq.push([lbl('10 PER BRICK    10 PER COMBO BRICK    5 x TURN No.',
                      BQ_FONT, 10, cDim, 0.5, 0, top - 274)]);

        var d2 = BQUi.spW('divider', w - 70);
        d2.setPosition(0, top - 292);
        box.addChild(d2, 1);
        seq.push([d2]);

        // Hàng kim cương: chữ trái, viên đá to giữa-phải, số vàng neo phải.
        var gcap = lbl('GEMS EARNED', BQ_FONT, 15, cMute, 0, xL, top - 330);
        var gemIco = BQUi.gem(46);
        gemIco.setPosition(xR - 104, top - 330);
        box.addChild(gemIco, 2);
        this._ovGemLbl = lbl('+0', BQ_FONT_TITLE, 26, cGold, 1, xR, top - 330);
        this._ovGemIco = gemIco;
        this._ovGemAt = seq.length;
        seq.push([gcap, gemIco, this._ovGemLbl]);

        this._overBtn = BQUi.spW('btn_again', 320);
        this._overBtn.setPosition(0, -h / 2 + 58);
        box.addChild(this._overBtn, 1);
        seq.push([this._overBtn]);
    },

    /**
     * Bảng tổng kết hiện ra (anh 05/11 "mở popup chưa wow", BQ_FX_UI): nền mờ dần vào, cả bảng bung 0,55 -> 1,04
     * -> 1; tiêu đề đóng dấu (NEW BEST! đóng TO hơn + vòng sóng vàng + chùm sao + lấp lánh quanh chữ; RUN OVER
     * quầng lơ); rồi điểm to, nét chia, ba hàng điểm, công thức, hàng kim cương, nút PLAY AGAIN bung lần lượt. Điểm
     * to, điểm từng hàng và số kim cương đếm từ 0 lên (bậc cuối luôn đúng chuỗi _endGame vừa in); viên đá nảy +
     * toả sao khi số kim cương đếm xong; PLAY AGAIN thở + vệt sáng.
     *
     * Chạm vào bảng vẫn nhận NGAY (như trước) — _tapOver -> _reset -> _setOverlay(false) dừng hết ở _ovStop.
     */
    _ovAnim: function (isBest, earned, pts) {
        var F = BQ_FX_UI, box = this._ovBox, i, j;
        this._ovStop();
        BQWow.boxIn(box, this._overDn, this._ovK || 1);

        var top = this._ovH / 2, ty = top - 50;
        var title = isBest ? this._ovBest : this._ovOver;
        var t = isBest ? BQWow.stampIn(title, F.itemAt, F.bestSteps, F.bestHold) : BQWow.stampIn(title, F.itemAt);
        if (isBest) {
            var gold = cc.color(255, 225, 140);
            BQWow.glowPulse(this._ovFxB, 0, ty, 340, 100, 70, 160, 0.8, cc.color(255, 200, 80), 0);
            BQWow.ringFlash(this._ovFx, 0, ty, 380, 120, t - 0.05, gold, 0);
            BQWow.sparkBurst(this._ovFx, 0, ty, 10, 210, 64, F.sparkSize, t - 0.05, gold, 1);
            BQWow.sparkleZone(this._ovFx, [[-165, ty - 24, 330, 48]], t + 0.35, F.twkGap * 0.75, F.twkSize,
                              [gold, cc.color(255, 255, 255)], 2);
        } else {
            BQWow.glowPulse(this._ovFxB, 0, ty, 300, 84, 30, 90, 0.9, cc.color(120, 210, 255), 0);
        }

        var at = F.itemAt + F.itemGap * 2, when = [];
        for (i = 0; i < this._ovSeq.length; i++) {
            when.push(at);
            for (j = 0; j < this._ovSeq[i].length; j++) BQWow.popIn(this._ovSeq[i][j], at);
            at += F.itemGap;
        }
        BQWow.countUp(this._bigLbl, 0, this._score, 0.7, when[0] + 0.08);
        for (i = 0; i < this._ovRows.length && pts && i < pts.length; i++) {
            BQWow.countUp(this._ovRows[i].pts, 0, pts[i], F.countT, when[this._ovRows[i].at] + 0.1);
        }
        var gd = when[this._ovGemAt] + 0.1;
        var gEnd = BQWow.countUp(this._ovGemLbl, 0, earned, F.countT, gd, function (v) { return '+' + v; });
        var ico = this._ovGemIco, gs = BQWow.base(ico);
        ico.runAction(cc.sequence(cc.delayTime(gEnd),
            cc.scaleTo(0.09, gs[0] * 1.35, gs[1] * 1.35),
            cc.scaleTo(0.18, gs[0], gs[1]).easing(cc.easeBackOut())));
        BQWow.sparkBurst(this._ovFx, ico.getPositionX(), ico.getPositionY(), 7, 64, 50, F.sparkSize * 0.8, gEnd,
                         cc.color(170, 230, 255), 2);

        var btn = this._overBtn, bend = when[when.length - 1] + F.itemT, cs = btn.getContentSize();
        BQWow.breathe(btn, bend);
        this._ovShine = BQWow.shine(btn, cs.width / 2, cs.height / 2, cs.width * 0.94, cs.height * 0.8,
                                    bend + 0.4, 2, 0.4);
    },

    /** Dừng mọi chuyển động của bảng tổng kết, trả từng món về đúng cỡ / hiện, dọn quầng / sao của lần hiện trước. */
    _ovStop: function () {
        var i, j, n;
        var all = [this._ovBest, this._ovOver, this._ovGemIco];
        if (this._ovBox) {
            this._ovBox.stopAllActions();
            if (this._ovK) this._ovBox.setScale(this._ovK);
        }
        for (i = 0; i < all.length; i++) {
            n = all[i];
            if (!n) continue;
            n.stopAllActions();
            if (n.__bqS) n.setScale(n.__bqS[0], n.__bqS[1]);
        }
        for (i = 0; i < (this._ovSeq || []).length; i++) {
            for (j = 0; j < this._ovSeq[i].length; j++) {
                n = this._ovSeq[i][j];
                n.stopAllActions();
                if (n.__bqS) n.setScale(n.__bqS[0], n.__bqS[1]);
                n.setVisible(true);
            }
        }
        if (this._ovShine) {
            if (this._ovShine.getParent()) this._ovShine.removeFromParent();
            this._ovShine = null;
        }
        if (this._ovFx) this._ovFx.removeAllChildren();
        if (this._ovFxB) this._ovFxB.removeAllChildren();
        if (this._overDn) {
            this._overDn.stopAllActions();
            this._overDn.setOpacity(255);
        }
    },

    /**
     * Đặt chỗ toàn bộ HUD theo _H hiện tại — số đo lấy từ mockup bàn chơi
     * (500 đv ngang): nút LOBBY góc trái, điểm tâm ở H-28, dòng info H-58,
     * thanh H-76, dòng mục tiêu H-94; khung sân bắt đầu ở H-113.
     */
    _layoutHUD: function () {
        var W = this._W, H = this._H;

        this._scoreLbl.setPosition(cc.p(W / 2, H - 28));
        this._placeScoreCap();
        this._infoLbl.setPosition(cc.p(W / 2, H - 58));
        this._goalLbl.setPosition(cc.p(W / 2, H - 94));

        var gx = Math.round((W - this._gaugeW) / 2), gy = H - 76;
        this._gaugeBg.setPosition(cc.p(gx, gy));
        this._gauge.setPosition(cc.p(gx, gy));

        this._padTo(this._padX);
        this._ballLbl.setPosition(cc.p(this._padX, this._floorY - 12));

        // Bảng tổng kết: một vị trí, một hệ số co (chỉ khác 1 trên màn quá hẹp /
        // quá thấp).
        var k = Math.min(1, (W - 24) / this._ovW, (H * 0.80) / this._ovH);
        this._ovK = k;                   // cỡ CUỐI của bảng (cú bung _ovAnim về đúng số này)
        this._ovBox.setScale(k);
        this._ovBox.setPosition(cc.p(W / 2, this._botY + (H - this._botY) * 0.52));

        if (this._state === 'over' || this._state === 'waitad') this._drawOverlayDim();
    },

    /** Dịch cả bệ phóng. Vòng cổng và quả bóng chờ chung một node. */
    _padTo: function (x) {
        this._padX = x;
        if (this._padNode) this._padNode.setPosition(x, this._ballY);
    },

    /**
     * Ẩn/hiện QUẢ BÓNG chờ trên bệ, không ẩn vòng cổng — nó là một phần của sân.
     * Lúc đàn bóng đang bay thì vòng cổng tắt đèn (bq_pad_off), về đủ thì sáng lại.
     */
    _padShow: function (v) {
        if (this._padSp) this._padSp.setVisible(!!v);
        if (this._padRing && this._padLit !== !!v) {
            this._padLit = !!v;
            var f = BQAssets.frame(v ? 'pad' : 'pad_off');
            if (f) this._padRing.setSpriteFrame(f);
        }
    },

    _setOverlay: function (show) {
        this._overDn.clear();
        this._ovBox.setVisible(!!show);
        if (!show) { this._ovStop(); return; }
        this._drawOverlayDim();
    },

    /** Tấm che mờ của bảng kết thúc, phủ TRỌN 0.._H0 kể cả dải banner. */
    _drawOverlayDim: function () {
        this._overDn.clear();
        this._overDn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H0),
                                   cc.color(4, 6, 22, 200));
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
                                this._W / 2 + 128, this._H - 40,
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
        this._placeScoreCap();

        if (this._scoreShown === this._score) this._bumpScore();
    },

    /** Cái nảy chốt hạ của con số điểm — dấu chấm câu cho một cụm vừa cộng xong. */
    /**
     * Chữ "SCORE" đứng ngay bên trái con số (cách 8 đv) chứ không neo cứng: neo
     * cứng ở W/2-96 thì nó dính vào nút LOBBY của bộ SPACE. Chỉ gọi khi số đổi.
     */
    _placeScoreCap: function () {
        if (!this._scoreCap || !this._scoreLbl) return;
        var w = this._scoreLbl.getContentSize().width;
        this._scoreCap.setPosition(cc.p(this._W / 2 - w / 2 - 8, this._H - 32));
    },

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
            this._placeScoreCap();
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
            this._goalLbl.setColor(BQ_GOAL_C);
            this._goalLbl.setString('NEXT BALL IN ' + left + ' BRICKS');
        }

        var n = this._ballsOwned + this._pending;
        this._ballLbl.setString('x' + n);
        this._ballLbl.setPosition(cc.p(this._padX, this._floorY - 12));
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
        var min = 12;   // hai đầu tròn của thanh (cap 24 px x 9/48) + vài đv phần giữa
        if (w < min) { this._gauge.setVisible(false); return; }

        this._gauge.setVisible(true);
        BQUi.resize(this._gauge, w, this._gaugeH);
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
