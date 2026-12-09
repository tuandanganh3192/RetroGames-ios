/**
 * Flappy Bird — FlappyBirdHDGameLayer.js
 *
 * Chạm để vỗ cánh, lách qua khe giữa hai ống. Đúng một luật chơi, không hơn.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * VÌ SAO GAME NÀY LÀ SPRITE CHỨ KHÔNG PHẢI DrawNode
 *
 * Khác Two Cars (bản gốc Flutter, trong APK không có lấy một sprite nào nên
 * buộc phải vẽ tay), Flappy Bird có bộ art gốc đầy đủ: 26 file, gói trong một
 * spritesheet ở res/FlappyBirdHD. Nên trong file này KHÔNG có một hàm vẽ hình
 * nào cả — mọi thứ trên màn hình đều là ảnh gốc. Chỗ duy nhất còn dùng
 * cc.DrawNode là mảng màu tô phần màn thừa dưới mặt đất trên máy dài hơn 16:9,
 * và màu ấy cũng đọc từ hàng pixel cuối của base.png.
 *
 * Điểm cũng vậy: dựng bằng mười sprite chữ số của bản gốc (FBHAssets.makeNumber),
 * không phải ccui.Text. Chữ ccui.Text chỉ còn ở mấy nhãn phụ mà bộ art gốc không
 * có ảnh tương ứng (BEST, TAP TO PLAY AGAIN).
 *
 * ════════════════════════════════════════════════════════════════════════════
 * BỐN ĐIỀU ĐÁNG GHI LẠI
 *
 * 1. TOẠ ĐỘ tính bằng ĐƠN VỊ ẢNH (khung 288x512 của bản gốc), quy sang đơn vị
 *    thiết kế ở đúng lúc đặt sprite, qua FBH.x/FBH.y. Xem đầu FlappyBirdHDDefs.js.
 *    Đừng ai viết số 500 hay số 889 vào file này.
 *
 * 2. MỘT VÁN CÓ HAI MÀN. Tới FBH_ACT2_AT điểm thì trời đổi ngày<->đêm, ống
 *    chuyển xanh->đỏ, khe hẹp lại và ống chạy nhanh hơn — bốn thứ cùng lúc, kèm
 *    một tiếng báo. Bản gốc chỉ có đúng một trục khó dần và chơi phút thứ nhất
 *    với phút thứ năm nhìn y hệt nhau; đây là lý do để chơi tiếp ván nữa.
 *
 * 3. Ván MỞ MÀN bằng trời ngày hay trời đêm thì LUÂN PHIÊN theo số ván đã chơi
 *    (FBHProfile.startsAtNight), không bốc ngẫu nhiên. Xem chú thích ở đó.
 *
 * 4. TRẦN MÀN HÌNH chỉ CHẶN chứ không giết. Bản gốc cho chết khi chạm trần, mà
 *    trần thì vô hình — người chơi không bao giờ hiểu vừa đâm vào cái gì.
 */

/**
 * Nhãn chữ dùng chung. Chỉ dùng cho mấy dòng phụ mà bộ art gốc KHÔNG có ảnh
 * tương ứng (BEST, TAP TO PLAY AGAIN...). Điểm số thì luôn dựng bằng sprite chữ
 * số — xem FBHAssets.makeNumber.
 *
 * Luôn kèm viền tối: chữ trắng trơn đặt trên nền trời ngày (78,192,202) hay trên
 * dải bụi cây sáng ở chân màn (233,252,217) là gần như đọc không ra, mà cùng một
 * dòng chữ ấy còn phải đọc được cả trên trời đêm. Viền giải quyết cả hai mà không
 * phải kê thêm mảng nền — bộ art gốc không có ảnh nào làm nền cho chữ.
 */
function fbhLabel(str, size, color) {
    var t = new ccui.Text(str, res.FONT_GAME, size);
    t.setColor(color || cc.color(255, 255, 255));
    if (t.enableOutline) t.enableOutline(cc.color(58, 46, 46, 255),
                                         Math.max(2, Math.round(size / 7)));
    return t;
}

var FlappyBirdHDGameLayer = cc.Layer.extend({

    ctor: function () { this._super(); this.init(); return true; },

    init: function () {
        this._super();

        FBH.measure();
        this._W = FBH.W;
        this._H = FBH.H;

        FBHAssets.preload();
        FlappyBirdHDSoundEngine.init();

        this._best  = FBHProfile.best();
        this._pipes = [];

        // Popups.js (nút back + hai popup dùng chung) đọc bảng này, từng khoá một.
        this._popupTheme = FBH_POPUP_THEME;

        this._buildWorld();
        this._buildUI();
        this._initInput();
        this._backBtn = _addBackButton(this);

        this._reset();
        this.scheduleUpdate();
        return true;
    },

    // ════════════════════════════════════════════════════════
    //  DỰNG MÀN
    // ════════════════════════════════════════════════════════

    /**
     * Mọi thứ thuộc thế giới trong game nằm trong _world để RUNG được cả cụm
     * lúc chim đập vào ống. HUD không ở trong đó — bảng điểm mà rung theo thì
     * nhìn như lỗi hiển thị chứ không như một cú va.
     */
    _buildWorld: function () {
        this._world = new cc.Node();
        this.addChild(this._world, 0);

        var night = FBHProfile.startsAtNight();
        this._night = night;

        // Hai tấm nền chồng lên nhau: _bgA là trời đang hiện, _bgB là trời sắp
        // tới, mờ dần hiện lên lúc sang màn hai. Hai sprite chứ không phải một
        // sprite đổi khung: đổi khung là cắt phựt, mà cú chuyển cảnh này phải
        // đủ chậm để người chơi đang nhìn khe ống vẫn kịp nhận ra.
        this._bgA = new cc.Sprite(FBHAssets.bgFrame(night));
        this._bgA.setAnchorPoint(0.5, 0);
        fbhPlace(this._bgA, FBH_ART_W / 2, 0);
        this._world.addChild(this._bgA, -20);

        this._bgB = new cc.Sprite(FBHAssets.bgFrame(!night));
        this._bgB.setAnchorPoint(0.5, 0);
        this._bgB.setOpacity(0);
        fbhPlace(this._bgB, FBH_ART_W / 2, 0);
        this._world.addChild(this._bgB, -19);

        // Máy dài hơn 16:9 thì dư một dải dưới đáy khung ảnh. Tô bằng đúng màu
        // hàng pixel cuối của base.png nên không thấy mối nối. Trên máy 16:9
        // (offY = 0) khối này cao 0 và không tồn tại trên màn.
        //
        // z = 4, tức TRÊN ống (2) và trên dải đất (3), chứ không phải sau lưng
        // chúng. Ống dưới cao 320 đơn vị ảnh và được đặt theo mép trên của nó,
        // nên chân ống thò xuống quá đáy khung ảnh; nằm dưới nó thì cả khúc chân
        // ống hiện lù lù trong dải đất — đúng lỗi chủ dự án chụp lại. Dải này
        // không đè lên đất thật (đất bắt đầu từ FBH.y(0) đi lên) nên kéo lên
        // trên không che mất gì.
        if (FBH.offY > 0) {
            var dn = new cc.DrawNode();
            dn.drawSolidRect(cc.p(0, 0), cc.p(FBH.W, FBH.y(0)), FBH_DIRT);
            this._world.addChild(dn, 4);
        }

        this._pipeNode = new cc.Node();
        this._world.addChild(this._pipeNode, 2);

        // Dải đất: HAI bản base.png (rộng 336) nối nhau, trượt sang trái rồi
        // quấn vòng. Bề ngang nhìn thấy là 288 nên hai bản luôn phủ kín.
        this._groundX = 0;
        this._ground = [];
        for (var i = 0; i < 2; i++) {
            var g = FBHAssets.make(FBHAssets.NAMES.base);
            g.setAnchorPoint(0, 0);
            fbhPlace(g, i * 336, 0);
            this._world.addChild(g, 3);
            this._ground.push(g);
        }

        this._birdFrames = FBHAssets.birdFrames(FBHProfile.bird());
        this._bird = new cc.Sprite(this._birdFrames[1]);
        this._bird.setScale(FBH.S);
        this._world.addChild(this._bird, 5);

        // Chớp trắng lúc va chạm.
        this._flash = new cc.LayerColor(cc.color(255, 255, 255, 0), FBH.W, FBH.H);
        this.addChild(this._flash, 50);
    },

    _buildUI: function () {
        var CX = FBH_ART_W / 2;

        // ── Điểm đang chơi: sprite chữ số, to, trên đỉnh màn ──
        //
        // KHÔNG phóng to thêm cùng đợt với mấy nhãn chữ bên dưới, dù nó cũng là
        // "chữ" theo mắt người chơi: đây là mười sprite pixel art vẽ cho khung
        // 288x512, và đã bị nhân sẵn S = 1.736 — đúng cái trần mà đầu Defs ghi là
        // phóng quá là nét viền 1 px vỡ thành bậc thang. Chữ số cao 36 đơn vị ảnh
        // tức 62 điểm thiết kế, vốn đã là thứ to nhất trên màn.
        this._scoreNode = FBHAssets.makeNumber(0);
        fbhPlace(this._scoreNode, CX, FBH_SCORE_Y);
        this.addChild(this._scoreNode, 10);

        // ── Màn GET READY ──
        this._readyNode = new cc.Node();
        this.addChild(this._readyNode, 11);

        // message.png KHÔNG phải một dòng chữ nhỏ: 184x267, tức hơn nửa chiều cao
        // khung ảnh. Trong đó đã có sẵn tên game, chữ "Get Ready!", một con chim
        // mẫu và cặp mũi tên TAP. Mép trên (499) vừa chạm trần, mép dưới dừng ở
        // 232 — chừa hẳn khoảng dưới cho con chim bồng bềnh và hàng chọn màu. Hạ
        // thấp hơn là con chim thật chui vào giữa tấm ảnh, đứng cạnh con chim vẽ
        // sẵn trong ảnh, nhìn ra thành hai con.
        //
        // NEO MÉP TRÊN (anchor 0.5, 1) chứ không neo tâm: banner đè vào đúng dải
        // trên cùng, và cách duy nhất nhường chỗ mà không đụng tới con chim là
        // ghìm mép dưới rồi co ảnh từ trên xuống. Với anchor tâm thì mỗi lần đổi
        // cỡ lại phải tự tính lại tâm. Cỡ và vị trí thật do _layoutTopHud đặt.
        this._msg = FBHAssets.make(FBHAssets.NAMES.message);
        this._msg.setAnchorPoint(0.5, 1);
        this._msg.setPositionX(FBH.x(CX));
        this._readyNode.addChild(this._msg);

        // Ba con chim để chọn màu. Con đang chọn sáng và to hơn; hai con kia mờ
        // đi. Không vẽ thêm khung chọn hay dấu tích nào — bộ art gốc không có
        // hình nào cho việc đó, và chênh lệch độ mờ đã đủ đọc.
        this._pickBirds = [];
        this._pickHit = [];
        for (var i = 0; i < FBH_BIRDS.length; i++) {
            var ax = CX + (i - 1) * 58;
            var sp = new cc.Sprite(FBHAssets.birdFrames(FBH_BIRDS[i].id)[1]);
            fbhPlace(sp, ax, FBH_PICK_Y, 1.35);
            this._readyNode.addChild(sp);
            this._pickBirds.push(sp);
            this._pickHit.push({ ax: ax, ay: FBH_PICK_Y, r: 29 });
        }

        // Cỡ 20 chứ không 13: ở cỡ cũ dòng này rộng 213 điểm trên một màn rộng
        // 500 — nó biến thành một vệt xám mảnh dưới chân màn, và người chơi
        // không hề biết ba con chim kia bấm được. Cỡ 20 thì dòng rộng 328, còn
        // 86 điểm lề mỗi bên nên không bao giờ chạm mép màn. Xem FBH_HINT_Y về
        // chuyện vì sao nó cũng phải lùi xuống.
        this._hint = fbhLabel('TAP A BIRD TO CHANGE COLOR', FBH_HINT_SZ);
        this._hint.setPosition(FBH.x(CX), FBH.y(FBH_HINT_Y));
        this._readyNode.addChild(this._hint);

        // ── Bảng thua ──
        this._overNode = new cc.Node();
        this._overNode.setVisible(false);
        this.addChild(this._overNode, 12);

        var go = FBHAssets.make(FBHAssets.NAMES.gameover);
        fbhPlace(go, CX, 400);
        this._overNode.addChild(go);

        // Ba nhãn chữ dưới đây đều to lên, nhưng KHÔNG nhân chung một hệ số.
        //
        // Ràng buộc không phải bề ngang mà là khe DỌC: bảng thua xếp sáu tầng
        // chồng nhau trong dải 176..421, mỗi lần một dòng dày lên là hai khe hai
        // bên nó hẹp lại. Hộp chữ font 8-bit cao 1,2 lần cỡ chữ, quy sang đơn vị
        // ảnh là chia tiếp cho 1,736 — cỡ 26 ra 18 đơn vị, tức nửa trên nửa dưới
        // mỗi bên 9. Đo theo đó thì khe hẹp nhất còn lại (NEW BEST tới mép dưới
        // gameover.png) là 12 đơn vị. Dưới 10 là bắt đầu đọc ra như chữ dính nhau.
        //
        // 'BEST' lấy 24 chứ không 26 như hai dòng kia: nó chỉ là cái nhãn của con
        // số ngay dưới, to bằng dòng "TAP TO PLAY AGAIN" thì nó tranh mất chỗ của
        // chính con số mà nó đang giới thiệu.
        this._newBest = fbhLabel('NEW BEST!', 26, cc.color(255, 220, 60));
        this._newBest.setPosition(FBH.x(CX), FBH.y(358));
        this._overNode.addChild(this._newBest);

        this._finalNode = FBHAssets.makeNumber(0);
        fbhPlace(this._finalNode, CX, 314);
        this._overNode.addChild(this._finalNode);

        var bestLbl = fbhLabel('BEST', 24);
        bestLbl.setPosition(FBH.x(CX), FBH.y(266));
        this._overNode.addChild(bestLbl);

        this._bestNode = FBHAssets.makeNumber(this._best);
        fbhPlace(this._bestNode, CX, 236, 0.62);
        this._overNode.addChild(this._bestNode);

        // 176 chứ không 158: dòng "TOTAL PIPES" từng nằm ở 196 vừa bị bỏ, để
        // nguyên chỗ cũ thì giữa kỷ lục và dòng này há ra một khoảng trống bằng
        // hai dòng chữ, đọc như bảng bị mất mất một mục.
        this._retry = fbhLabel('TAP TO PLAY AGAIN', 26);
        this._retry.setPosition(FBH.x(CX), FBH.y(176));
        this._overNode.addChild(this._retry);
        this._retry.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.55, 110), cc.fadeTo(0.55, 255))));

        // ── Đếm ngược sau hồi sinh ──
        //
        // Ba con số dựng bằng SPRITE CHỮ SỐ của bộ art gốc (FBHAssets.makeNumber),
        // giống hệt bảng điểm — chứ không phải một nhãn chữ font app. Chỉ chữ "GO!"
        // mới phải đi đường fbhLabel, vì bộ art gốc không có ảnh nào cho nó.
        //
        // Nằm ngoài _overNode và _readyNode: nó hiện ở một pha riêng, không thuộc
        // màn GET READY lẫn bảng thua.
        this._countNode = FBHAssets.makeNumber(FBH_COUNT_N);
        fbhPlace(this._countNode, CX, FBH_COUNT_Y);
        this._countNode.setVisible(false);
        this.addChild(this._countNode, 13);

        this._countGo = fbhLabel('GO!', 40, cc.color(255, 220, 60));
        this._countGo.setPosition(FBH.x(CX), FBH.y(FBH_COUNT_Y));
        this._countGo.setVisible(false);
        this.addChild(this._countGo, 13);

        // Ba con số đứng một mình không nói được nó đang đếm cái gì: người vừa xem
        // xong quảng cáo không biết mình đang chờ hay đang phải chạm. Một dòng chữ
        // ngay trên đầu trả lời câu đó. Tắt ở nhịp "GO!" — lúc ấy nó thành thừa và
        // còn cãi nhau với chính chữ GO!.
        this._countCap = fbhLabel('GAME CONTINUES IN', FBH_COUNT_CAP_SIZE, FBH_COUNT_COL);
        this._countCap.setPosition(FBH.x(CX), FBH.y(FBH_COUNT_CAP_Y));
        this._countCap.setVisible(false);
        this.addChild(this._countCap, 13);

        this._layoutTopHud();
    },

    /**
     * Đặt bảng điểm và message.png.
     *
     * Banner đã dời xuống đáy (lý do ở onEnter) nên mép trên không còn phải né
     * quảng cáo nữa. Nhưng vẫn còn một thứ chiếm chỗ ở đó: nút BACK. Tấm
     * message.png ở cỡ gốc trải tới 499, trong khi mép dưới nút BACK nằm ở khoảng
     * 480 — hai cái đè lên nhau đúng chỗ chữ "FlappyBird". Xem FBH_MSG_BACK_GAP
     * trong Defs về cách gỡ và về ba cách đã loại.
     */
    _layoutTopHud: function () {
        this._scoreNode.setPositionY(FBH.y(FBH_SCORE_Y));

        // Mép DƯỚI nút BACK, quy về đơn vị ảnh. offY tự triệt tiêu trong phép đổi
        // (y = (ay + offY) * S và ah = 512 + offY), nên con số này không phụ thuộc
        // màn máy dài ngắn ra sao.
        var backBot = FBH_ART_H - (FBH_POPUP_THEME.backH + FBH_BACK_PAD) / FBH.S;

        // Ghìm mép DƯỚI ở 232 rồi co từ trên xuống. Anchor của _msg là (0.5, 1)
        // nên setPositionY đặt MÉP TRÊN — mép trên = đáy + chiều cao đã co.
        var maxTop = backBot - FBH_MSG_BACK_GAP;
        var k = (maxTop - FBH_MSG_BOT) / FBH_MSG_H;
        if (k > 1) k = 1;                       // màn rộng bất thường thì đừng phóng to
        this._msg.setScale(FBH.S * k);
        this._msg.setPositionY(FBH.y(FBH_MSG_BOT + FBH_MSG_H * k));
    },

    _initInput: function () {
        var self = this;
        cc.eventManager.addListener({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                if (!touches.length) return;
                self._onTap(touches[0].getLocation());
            }
        }, this);

        // Bàn phím để chạy thử trên máy tính. Trên điện thoại không ai gửi sự
        // kiện này nên nó chỉ nằm im.
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (key) {
                if (key === cc.KEY.space || key === cc.KEY.up)
                    self._onTap(cc.p(FBH.W / 2, FBH.H / 2));
            }
        }, this);
    },

    /**
     * Một cú chạm. Nút BACK có listener TOUCH_ONE_BY_ONE riêng nuốt trước, nên
     * chỗ này chỉ còn phần màn hình trống.
     */
    _onTap: function (loc) {
        if (this._state === 'ready') {
            // Chạm trúng một con chim trong hàng chọn màu thì ĐỔI MÀU chứ không
            // vào ván. Kiểm trước, vì hàng chọn nằm giữa màn và chạm nhầm ở đây
            // là mất luôn cơ hội đổi màu (vào ván rồi thì hàng đó biến mất).
            for (var i = 0; i < this._pickHit.length; i++) {
                var h = this._pickHit[i];
                var dx = loc.x - FBH.x(h.ax), dy = loc.y - FBH.y(h.ay);
                var r = FBH.d(h.r);
                if (dx * dx + dy * dy <= r * r) {
                    this._pickBird(FBH_BIRDS[i].id);
                    return;
                }
            }
            this._start();
            return;
        }
        if (this._state === 'playing') { this._flap(); return; }
        if (this._state === 'over')    { this._replay(); return; }
    },

    /**
     * Bấm chơi lại từ bảng thua. Xin một quảng cáo chèn trước khi dựng ván mới.
     *
     * Đây là chỗ chèn rẻ nhất trong cả game: người chơi vừa chủ động bấm để rời
     * một màn hình đứng yên, tức là họ đang chờ sẵn một cú chuyển cảnh. Chèn vào
     * lúc chim vừa rơi xuống đất thì cắt ngang đúng giây họ đang nhìn xem mình
     * chết ở đâu và được bao nhiêu điểm.
     *
     * Và đây là chỗ chèn DUY NHẤT của game. Trước kia _land còn bắn thêm một cú qua
     * CasualAds.gameOver -> roundEnded ở nhánh GIVE UP; cú đó cách cú này vài giây
     * nên nó luôn đóng dấu mốc van 60 giây bên Java trước, và cú ở đây thì luôn bị
     * van chặn — chỗ rẻ nhất lại là chỗ không bao giờ chạy. Đã bỏ cú kia (xem _land).
     * Đừng nhét quảng cáo trở lại vào giây vừa chết, sẽ vô hiệu hoá lại chỗ này.
     *
     * Đổi state NGAY dòng đầu: quảng cáo chèn mất một nhịp mới hiện lên, mà trong
     * nhịp đó bảng thua vẫn đứng đó nhận chạm — không khoá là chạm thêm hai cái
     * nữa thành ba lần xin quảng cáo chồng nhau.
     */
    _replay: function () {
        if (this._state !== 'over') return;
        this._state = 'waiting';

        var self = this;
        CasualAds.showThen('fbh_replay', function () {
            // Ván có thể đã bị bỏ hẳn trong lúc quảng cáo chiếu: người chơi bấm
            // BACK rồi chọn rời game. Layer đã ra khỏi sân khấu, dựng lại ván
            // trên nó là chạm vào một đống node đã huỷ.
            if (self.isRunning && !self.isRunning()) return;
            self._reset();
        });
    },

    _pickBird: function (id) {
        if (FBHProfile.bird() === id) return;
        FBHProfile.selectBird(id);
        this._birdFrames = FBHAssets.birdFrames(id);
        this._bird.setSpriteFrame(this._birdFrames[1]);
        this._syncPicker();
        FlappyBirdHDSoundEngine.playSwoosh();
    },

    _syncPicker: function () {
        var sel = FBHProfile.bird();
        for (var i = 0; i < FBH_BIRDS.length; i++) {
            var on = (FBH_BIRDS[i].id === sel);
            this._pickBirds[i].setOpacity(on ? 255 : 110);
            this._pickBirds[i].setScale(FBH.S * (on ? 1.55 : 1.15));
        }
    },

    // ════════════════════════════════════════════════════════
    //  VÒNG ĐỜI VÁN
    // ════════════════════════════════════════════════════════

    _reset: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._state    = 'ready';
        this._score    = 0;
        this._t        = 0;
        this._speed    = FBH_SPEED;
        this._gap      = FBH_GAP;
        this._distSince = FBH_SPACING;   // ống đầu tiên sinh ngay nhịp update đầu
        this._shake    = 0;
        this._flapT    = 0;
        this._flapIdx  = 1;
        this._sinceFlap = 99;

        this._clearPipes();

        // Trời trở về mốc mở màn của ván này. Hai tấm nền phải đặt lại CẢ khung
        // lẫn độ mờ: ván trước có thể đã kết thúc ở giữa cú chuyển cảnh.
        this._night = FBHProfile.startsAtNight();
        this._bgA.stopAllActions();
        this._bgB.stopAllActions();
        this._bgA.setSpriteFrame(FBHAssets.bgFrame(this._night));
        this._bgB.setSpriteFrame(FBHAssets.bgFrame(!this._night));
        this._bgA.setOpacity(255);
        this._bgB.setOpacity(0);

        // Bắt đầu ván ngay TẠI CHỖ con chim đang bồng bềnh, không nhảy lên giữa
        // màn: cú nhảy đó xảy ra đúng lúc người chơi vừa chạm, nhìn ra như game
        // vừa giật một cái chứ không như ván vừa bắt đầu.
        this._birdY  = FBH_READY_Y;
        this._birdVY = 0;
        this._birdAng = 0;
        this._bird.setRotation(0);
        this._bird.setSpriteFrame(this._birdFrames[1]);
        this._bird.setVisible(true);

        this._world.setPosition(0, 0);
        this._flash.setOpacity(0);

        FBHAssets.setNumber(this._scoreNode, 0);
        this._scoreNode.setVisible(false);
        this._overNode.setVisible(false);
        // Ván mới thì pha đếm ngược của ván trước phải tắt hẳn: người chơi có thể
        // bấm chơi lại ngay giữa lúc đang đếm ở một đường nào đó về sau.
        this._countNode.setVisible(false);
        this._countGo.setVisible(false);
        this._countCap.setVisible(false);
        this._readyNode.setVisible(true);
        this._syncPicker();
        this._layoutBird();
    },

    _start: function () {
        this._state = 'playing';
        this._readyNode.setVisible(false);
        this._scoreNode.setVisible(true);
        FlappyBirdHDSoundEngine.playSwoosh();
        this._flap();
    },

    _flap: function () {
        this._birdVY = FBH_FLAP_V;
        this._sinceFlap = 0;
        FlappyBirdHDSoundEngine.playWing();
    },

    /**
     * Chim vừa chạm vào cái gì đó. Chưa mở bảng thua ngay: còn một nhịp rơi tự
     * do xuống đất nữa (state 'dying'), đúng như bản gốc. Nhịp đó không phải để
     * làm đẹp — nó là khoảng thời gian người chơi nhìn lại xem mình vừa chết ở
     * chỗ nào, và nó là lý do hit với die là hai tiếng khác nhau.
     */
    _hit: function (onGround) {
        if (this._state !== 'playing') return;
        this._state = 'dying';
        this._shake = 0.28;
        this._flash.stopAllActions();
        this._flash.setOpacity(170);
        this._flash.runAction(cc.fadeTo(0.22, 0));
        FlappyBirdHDSoundEngine.playHit();

        if (onGround) {
            // Chết vì đâm xuống đất thì không còn quãng rơi nào nữa.
            this._birdVY = 0;
            this._land();
        } else {
            this._birdVY = Math.min(this._birdVY, 120);
            FlappyBirdHDSoundEngine.playDie();
        }
    },

    /**
     * Chim đã nằm trên đất. Mời hồi sinh rồi mới lật bảng thua.
     *
     * KHÔNG dùng CasualAds.gameOver ở đây, dù nó dựng đúng cái popup này. Lý do là
     * VAN 60 GIÂY bên Java (MyGameAds.passesGates, minAdIntervalSeconds = 60, đo
     * bằng elapsedRealtime): quảng cáo chèn ĐẦU TIÊN chiếu được sẽ đóng dấu mốc thời
     * gian và khoá mọi lần xin trong 60 giây kế tiếp. gameOver lại nhét một cú
     * roundEnded vào đúng nhánh GIVE UP — tức ngay giây vừa chết. Cú đó thắng, và cú
     * quảng cáo ở _replay (chỗ ta CỐ Ý chọn để chiếu, vì người chơi lúc đó đã hết
     * cay và đang chủ động xin ván mới) rơi cách nó vài giây nên LUÔN LUÔN bị van
     * chặn. Kết quả là chỗ chiếu chính thức của game này chưa từng chạy một lần nào.
     *
     * Nên nhánh GIVE UP giờ đi thẳng sang bảng thua, không đụng tới roundEnded /
     * showThen nữa. Quảng cáo chèn của game chỉ còn một chỗ duy nhất: _replay.
     *
     * Nhánh WATCH thì vẫn qua CasualAds._playRevive, và vẫn phải qua chứ không tự
     * gọi showRewardedForReward: bên trong đó còn giữ suất hồi sinh (một lần mỗi
     * ván, tiêu TRƯỚC khi chiếu để quảng cáo hỏng không trả lại suất) và cái đồng hồ
     * 15 giây cho trường hợp callback đóng không bao giờ tới. Chép lại từng ấy thứ
     * ra đây là chép lại cả chỗ để sót.
     *
     * Bất biến phải giữ: dù người chơi tắt quảng cáo, quảng cáo lỗi, hay kho trống
     * không có gì để chiếu, cả ba đường đều dẫn tới ĐÚNG MỘT lần chạy tiếp — hoặc
     * _revive, hoặc _toGameOver, không bao giờ cả hai và không bao giờ không cái
     * nào. Game casual không có màn hình nào khác để quay về; kẹt ở đây là kẹt hẳn.
     * (_playRevive lo giữ bất biến đó cho nhánh WATCH: hỏng kiểu gì nó cũng gọi tiếp
     * onEnd, tức _toGameOver.)
     */
    _land: function () {
        if (this._state === 'waiting' || this._state === 'over') return;
        this._state = 'waiting';
        this._birdVY = 0;
        this._birdY = FBH_GROUND_H + FBH_HIT_RY;

        var self = this;
        var toOver = function () { self._toGameOver(); };

        // Hết suất hồi sinh (đã dùng trong ván này) hoặc kho rewarded trống thì đừng
        // mở popup mời một thứ không bấm được.
        if (!CasualAds.canRevive()) { toOver(); return; }

        _showRevivePopup(this,
            function () { CasualAds._playRevive(function () { self._revive(); }, toOver); },
            toOver);
    },

    /**
     * Sống lại giữa ván: giữ nguyên điểm, dọn sạch ống ở gần rồi bay tiếp.
     *
     * Dọn cả ống ĐÃ ĐI QUA chim: chim hồi sinh ở giữa màn, mà ống vừa giết mình
     * thì đang nằm ngay đó — không dọn là sống lại được nửa giây rồi chết lại,
     * còn suất hồi sinh thì đã tiêu.
     */
    _revive: function () {
        for (var i = this._pipes.length - 1; i >= 0; i--) {
            if (this._pipes[i].ax < FBH_BIRD_X + 210) this._removePipe(i);
        }
        this._distSince = 0;

        this._birdY  = 300;
        this._birdVY = FBH_FLAP_V * 0.5;
        this._birdAng = 0;
        this._sinceFlap = 0;
        this._bird.setVisible(true);
        this._shake = 0;
        this._layoutBird();

        // KHÔNG vào thẳng 'playing': đếm 3-2-1-GO! trước. Trong pha 'count' thì
        // update() không gọi _stepBird nên chim treo tại chỗ (không rơi), và _onTap
        // không có nhánh nào cho state này nên mọi cú chạm rơi vào khoảng không.
        // Xem FBH_COUNT_STEP trong Defs về lý do.
        this._state  = 'count';
        this._countT = (FBH_COUNT_N + 1) * FBH_COUNT_STEP;   // +1 cho nhịp "GO!"
        this._countStep = -1;                                 // ép vẽ ngay nhịp đầu
        this._tickCount(0);
    },

    /**
     * Một nhịp của pha đếm ngược. dt = 0 nghĩa là "chỉ dựng hình, đừng trừ giờ" —
     * dùng lúc vừa vào pha, không thì nhịp đầu tiên chớp một khung hình trắng.
     */
    _tickCount: function (dt) {
        this._countT -= dt;
        if (this._countT <= 0) {
            this._countNode.setVisible(false);
            this._countGo.setVisible(false);
            this._countCap.setVisible(false);
            this._state = 'playing';
            this._sinceFlap = 0;
            return;
        }

        // step đi từ N+1 (nhịp đầu) xuống 1 (nhịp "GO!").
        var step = Math.ceil(this._countT / FBH_COUNT_STEP);
        if (step !== this._countStep) {
            this._countStep = step;
            if (step > 1) {
                FBHAssets.setNumber(this._countNode, step - 1);
                // Chữ số bộ art gốc màu trắng, trùng hệt số điểm đang hiện ở trên
                // đầu màn — nhuộm vàng cho khỏi lẫn. setNumber dựng lại sprite mỗi
                // nhịp nên phải nhuộm lại sau MỖI lần gọi, không nhuộm một lần được.
                var kids = this._countNode.getChildren();
                for (var ci = 0; ci < kids.length; ci++) {
                    kids[ci].setColor(FBH_COUNT_COL);
                }
                this._countNode.setVisible(true);
                this._countGo.setVisible(false);
                this._countCap.setVisible(true);
            } else {
                this._countNode.setVisible(false);
                this._countGo.setVisible(true);
                this._countCap.setVisible(false);
            }
            FlappyBirdHDSoundEngine.playSwoosh();
        }

        // Mỗi nhịp bung to rồi rút về cỡ thường. Cái nảy ấy là thứ nói cho mắt biết
        // con số VỪA ĐỔI — không có nó thì 3 và 2 chỉ là hai hình tĩnh thay nhau và
        // rất dễ đọc nhầm là màn hình bị treo.
        var frac = 1 - (this._countT - (step - 1) * FBH_COUNT_STEP) / FBH_COUNT_STEP;
        var k = 1.35 - 0.35 * Math.min(1, frac * 2.2);
        this._countNode.setScale(FBH.S * k);
        this._countGo.setScale(k);
    },

    _toGameOver: function () {
        this._state = 'over';

        // Số ống đã qua CHÍNH LÀ điểm: mỗi ống lách qua cộng đúng một điểm, kể cả
        // sau khi hồi sinh. Nên truyền cùng một con số vào cả hai tham số.
        //
        // Tổng ống cộng dồn cả đời VẪN được ghi (FBHProfile.pipes), chỉ là không
        // còn bày trên bảng thua nữa: người vừa thua đọc đúng hai con số — ván này
        // được mấy, kỷ lục là mấy. Con số thứ ba chỉ tăng đều đặn và không nói lên
        // điều gì về ván vừa rồi, nó chỉ làm loãng hai con số kia.
        var isBest = FBHProfile.endRun(this._score, this._score);
        this._best = FBHProfile.best();

        FBHAssets.setNumber(this._finalNode, this._score);
        FBHAssets.setNumber(this._bestNode, this._best);
        this._newBest.setVisible(isBest);

        this._scoreNode.setVisible(false);
        this._overNode.setVisible(true);
        FlappyBirdHDSoundEngine.playSwoosh();
        if (isBest) FlappyBirdHDSoundEngine.playBest();
    },

    // ════════════════════════════════════════════════════════
    //  ỐNG
    // ════════════════════════════════════════════════════════

    _clearPipes: function () {
        for (var i = this._pipes.length - 1; i >= 0; i--) this._removePipe(i);
        this._pipes = [];
    },

    _removePipe: function (i) {
        var p = this._pipes[i];
        this._pipeNode.removeChild(p.top, true);
        this._pipeNode.removeChild(p.bot, true);
        this._pipes.splice(i, 1);
    },

    _spawnPipe: function () {
        var gapBot = FBH_GAP_MIN + Math.random() * (FBH_GAP_MAX - FBH_GAP_MIN);
        var ax = FBH_ART_W + FBH_PIPE_W;
        var frame = FBHAssets.pipeFrame(this._night);

        // Ống DƯỚI: mũ nằm ở mép TRÊN của ảnh gốc, nên dùng nguyên ảnh, neo mép
        // trên vào đáy khe.
        var bot = new cc.Sprite(frame);
        bot.setAnchorPoint(0.5, 1);
        fbhPlace(bot, ax, gapBot);

        // Ống TRÊN: lật dọc để mũ xuống dưới, neo mép dưới vào nóc khe.
        var top = new cc.Sprite(frame);
        top.setAnchorPoint(0.5, 0);
        top.setFlippedY(true);
        fbhPlace(top, ax, gapBot + this._gap);

        this._pipeNode.addChild(bot);
        this._pipeNode.addChild(top);
        this._pipes.push({ ax: ax, gapBot: gapBot, gap: this._gap,
                           scored: false, top: top, bot: bot });
    },

    // ════════════════════════════════════════════════════════
    //  VÒNG LẶP
    // ════════════════════════════════════════════════════════

    update: function (dt) {
        if (dt > 0.05) dt = 0.05;   // app vừa quay lại từ nền: đừng tua một cú
        this._t += dt;

        if (this._state === 'ready') {
            // Chim bồng bềnh tại chỗ, đúng như bản gốc.
            this._birdY = FBH_READY_Y + Math.sin(this._t * 5.0) * 7;
            this._birdAng = 0;
            this._animFlap(dt);
            this._layoutBird();
            return;
        }

        // Pha đếm ngược sau hồi sinh: KHÔNG cuộn đất, KHÔNG đẩy ống, KHÔNG rơi.
        // Chỉ vỗ cánh tại chỗ cho con chim trông còn sống. Xem _tickCount.
        if (this._state === 'count') {
            this._tickCount(dt);
            this._animFlap(dt);
            this._stepShake(dt);
            this._layoutBird();
            return;
        }

        if (this._state === 'playing') {
            this._scrollWorld(dt);
            this._movePipes(dt);
            this._animFlap(dt);
        }

        if (this._state === 'playing' || this._state === 'dying') {
            this._stepBird(dt);
        }

        this._stepShake(dt);
        this._layoutBird();
    },

    /** Đất trôi cùng tốc độ với ống — nếu lệch thì mắt đọc ra ngay. */
    _scrollWorld: function (dt) {
        this._groundX -= this._speed * dt;
        while (this._groundX <= -336) this._groundX += 336;
        for (var i = 0; i < 2; i++) {
            this._ground[i].setPositionX(FBH.x(this._groundX + i * 336));
        }
    },

    _movePipes: function (dt) {
        var d = this._speed * dt;
        this._distSince += d;
        if (this._distSince >= FBH_SPACING) {
            this._distSince -= FBH_SPACING;
            this._spawnPipe();
        }

        for (var i = this._pipes.length - 1; i >= 0; i--) {
            var p = this._pipes[i];
            p.ax -= d;
            p.bot.setPositionX(FBH.x(p.ax));
            p.top.setPositionX(FBH.x(p.ax));

            if (!p.scored && p.ax + FBH_CAP_HW < FBH_BIRD_X) {
                p.scored = true;
                this._addScore();
            }
            if (p.ax < -FBH_PIPE_W) this._removePipe(i);
        }
    },

    _addScore: function () {
        this._score += 1;
        FBHAssets.setNumber(this._scoreNode, this._score);
        FlappyBirdHDSoundEngine.playPoint();

        if (this._score === FBH_ACT2_AT) this._enterAct2();
    },

    /**
     * Sang màn hai. Bốn thứ đổi cùng lúc; xem chú thích số 2 ở đầu file.
     *
     * Ống ĐANG trên màn giữ nguyên màu cũ, chỉ ống sinh ra từ đây mới đổi: đổi
     * cả loạt thì mấy cái ống người chơi đang lách qua nhấp nháy đổi màu ngay
     * trước mũi, đọc ra như lỗi hiển thị chứ không như một cột mốc.
     */
    _enterAct2: function () {
        this._night = !this._night;
        this._gap   = FBH_GAP2;
        this._speed = FBH_SPEED2;

        var self = this;
        this._bgB.stopAllActions();
        this._bgB.setOpacity(0);
        this._bgB.runAction(cc.sequence(
            cc.fadeIn(FBH_FADE_T),
            cc.callFunc(function () {
                // Gộp lại về một tấm: _bgA thành trời mới, _bgB trở lại vô hình
                // và sẵn sàng cho lần sau. Nếu để nguyên hai tấm chồng nhau thì
                // ván sau _reset phải đoán xem tấm nào đang hiện.
                self._bgA.setSpriteFrame(FBHAssets.bgFrame(self._night));
                self._bgB.setSpriteFrame(FBHAssets.bgFrame(!self._night));
                self._bgB.setOpacity(0);
            })
        ));

        FlappyBirdHDSoundEngine.playAct2();
    },

    // ── chim ────────────────────────────────────────────────

    _animFlap: function (dt) {
        this._flapT += dt;
        if (this._flapT < FBH_FLAP_DT) return;
        this._flapT -= FBH_FLAP_DT;
        // Vòng 0-1-2-1: lên, giữa, xuống, giữa. Chạy thẳng 0-1-2 rồi nhảy về 0
        // thì cánh giật một cái ở chỗ nối.
        this._flapIdx = (this._flapIdx + 1) % 4;
        this._bird.setSpriteFrame(this._birdFrames[[0, 1, 2, 1][this._flapIdx]]);
    },

    _stepBird: function (dt) {
        this._birdVY -= FBH_GRAVITY * dt;
        if (this._birdVY < -FBH_MAX_FALL) this._birdVY = -FBH_MAX_FALL;
        this._birdY += this._birdVY * dt;
        this._sinceFlap += dt;

        // Trần: CHẶN, không giết. Xem chú thích số 4 đầu file.
        var ceil = FBH_ART_H - FBH_CEIL_PAD - FBH_HIT_RY;
        if (this._birdY > ceil) { this._birdY = ceil; this._birdVY = 0; }

        // Góc: ngóc lên ngay sau cú vỗ, giữ FBH_ANG_HOLD giây rồi chúi dần theo
        // vận tốc rơi. Cắm thẳng 90 độ chỉ khi đã chết.
        if (this._state === 'dying') {
            this._birdAng = fbhLerp(this._birdAng, FBH_ANG_DOWN - 5, Math.min(1, dt * 9));
        } else if (this._sinceFlap < FBH_ANG_HOLD) {
            this._birdAng = FBH_ANG_UP;
        } else {
            var k = fbhClamp((-this._birdVY) / FBH_MAX_FALL, 0, 1);
            this._birdAng = fbhLerp(FBH_ANG_UP, FBH_ANG_DOWN, k);
        }

        // Chạm đất.
        if (this._birdY - FBH_HIT_RY <= FBH_GROUND_H) {
            this._birdY = FBH_GROUND_H + FBH_HIT_RY;
            if (this._state === 'playing') { this._hit(true); }
            else                           { this._land(); }
            return;
        }

        if (this._state === 'playing' && this._hitPipes()) this._hit(false);
    },

    /** Chim có chạm ống nào không. Bốn chữ nhật mỗi cặp — xem FBH_CAP_* ở Defs. */
    _hitPipes: function () {
        var bx = FBH_BIRD_X, by = this._birdY;
        for (var i = 0; i < this._pipes.length; i++) {
            var p = this._pipes[i];
            if (p.ax + FBH_CAP_HW < bx - FBH_HIT_RX) continue;
            if (p.ax - FBH_CAP_HW > bx + FBH_HIT_RX) continue;

            var gt = p.gapBot + p.gap;
            if (fbhHitRect(bx, by, FBH_HIT_RX, FBH_HIT_RY,
                           p.ax - FBH_CAP_HW, p.gapBot - FBH_CAP_H,
                           p.ax + FBH_CAP_HW, p.gapBot)) return true;
            if (fbhHitRect(bx, by, FBH_HIT_RX, FBH_HIT_RY,
                           p.ax - FBH_BODY_HW, p.gapBot - FBH_PIPE_H,
                           p.ax + FBH_BODY_HW, p.gapBot - FBH_CAP_H)) return true;
            if (fbhHitRect(bx, by, FBH_HIT_RX, FBH_HIT_RY,
                           p.ax - FBH_CAP_HW, gt,
                           p.ax + FBH_CAP_HW, gt + FBH_CAP_H)) return true;
            if (fbhHitRect(bx, by, FBH_HIT_RX, FBH_HIT_RY,
                           p.ax - FBH_BODY_HW, gt + FBH_CAP_H,
                           p.ax + FBH_BODY_HW, gt + FBH_PIPE_H)) return true;
        }
        return false;
    },

    _layoutBird: function () {
        this._bird.setPosition(FBH.x(FBH_BIRD_X), FBH.y(this._birdY));
        // cocos quay THEO CHIỀU KIM ĐỒNG HỒ, còn _birdAng dương nghĩa là ngóc
        // mũi lên — nên phải đảo dấu. Quên chỗ này là chim bay ngửa.
        this._bird.setRotation(-this._birdAng);
    },

    _stepShake: function (dt) {
        if (this._shake <= 0) {
            if (this._world.getPositionX() !== 0) this._world.setPosition(0, 0);
            return;
        }
        this._shake -= dt;
        var a = Math.max(0, this._shake) / 0.28;
        var m = FBH.d(5) * a;
        this._world.setPosition((Math.random() * 2 - 1) * m,
                                (Math.random() * 2 - 1) * m);
    },

    // ════════════════════════════════════════════════════════
    //  BANNER
    // ════════════════════════════════════════════════════════

    /**
     * Banner neo DƯỚI — ngoại lệ của quy ước "casual dọc thì neo trên".
     *
     * Từng neo trên, và trông hỏng: banner 320x50 canh giữa phủ gần hết bề ngang
     * mép trên, nên nút BACK ở góc trên trái phải tụt xuống tránh nó và thành ra
     * lơ lửng giữa trời, không dính vào đâu. Chủ dự án xem ảnh chụp máy thật rồi
     * bảo trả BACK về chỗ cũ và đưa banner xuống dưới.
     *
     * Xuống dưới ở game này AN TOÀN, khác hẳn Stack/Lines7/Onet: đáy màn là dải
     * đất base.png cao 112 đơn vị ảnh, mà chim CHẾT ngay khi chạm mặt cỏ ở mép
     * TRÊN dải đó (FBH_GROUND_H). Tức cả dải đất là vùng chết — không có nút, không
     * có thông tin, chim không bao giờ vào tới. Máy dài hơn 16:9 còn dôi thêm một
     * dải nữa cũng dồn xuống đúng chỗ này (xem FBH.offY).
     *
     * Không truyền onHeight: không có gì cần nhường chỗ nữa. Bảng điểm, message.png
     * và nút BACK giữ nguyên bố cục gốc — _layoutTopHud vẫn được _buildUI gọi một
     * lần với _bannerH = 0.
     */
    onEnter: function () {
        this._super();
        CasualAds.attachBanner(this, 'FlappyBirdHD', null,
                               MyGameAds.BannerAnchor.Bottom);
    },

    onExit: function () {
        // Không còn listener nào để gỡ, nhưng vẫn gọi: detachBanner là hàm chịu
        // được layer không có listener, và giữ cặp attach/detach cân nhau thì mai
        // này ai thêm onHeight lại cũng không phải nhớ sửa hai chỗ.
        CasualAds.detachBanner(this);
        FlappyBirdHDSoundEngine.stopAll();
        this._super();
    }
});
