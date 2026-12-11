/**
 * Toco Wings (thư mục FlappyBirdHD) — FlappyBirdHDGameLayer.js
 *
 * Chạm để vỗ cánh, lách qua khe giữa hai cột totem. Đúng một luật chơi, không hơn.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * VÌ SAO GAME NÀY LÀ SPRITE CHỨ KHÔNG PHẢI DrawNode
 *
 * Mọi thứ trên màn hình là ảnh trong res/FlappyBirdHD (tools/fb_art.py cắt từ 4
 * mockup anh duyệt 01/11/2026 + ba tờ Codex): nền, đất, cột, chim, chữ số, logo,
 * mọi dòng chữ của màn GET READY / bảng thua, cả nút back. Trong file này KHÔNG có
 * một hàm vẽ hình nào. Chỗ duy nhất còn dùng màu phẳng là dải tô phần màn thừa
 * dưới mặt đất trên máy dài hơn 16:9, màu đọc từ đáy dải đất.
 *
 * Chữ ccui.Text chỉ còn ở pha đếm ngược sau hồi sinh (GO!, GAME CONTINUES IN):
 * mockup không vẽ pha đó nên không có ảnh để cắt — xem fbhLabel.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * BỐN ĐIỀU ĐÁNG GHI LẠI
 *
 * 1. TOẠ ĐỘ tính bằng ĐƠN VỊ ẢNH (khung 288x512 của bản gốc), quy sang đơn vị
 *    thiết kế ở đúng lúc đặt sprite, qua FBH.x/FBH.y. Xem đầu FlappyBirdHDDefs.js.
 *    Đừng ai viết số 500 hay số 889 vào file này.
 *
 * 2. MỘT VÁN CÓ HAI MÀN. Tới FBH_ACT2_AT điểm thì trời đổi ngày<->hoàng hôn, cột
 *    chuyển gỗ sáng->gỗ sơn đỏ, khe hẹp lại và cột chạy nhanh hơn — cùng lúc, kèm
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
 * Nhãn chữ dùng chung. Chỉ dùng cho mấy dòng mà mockup KHÔNG vẽ nên không có ảnh
 * cắt (GO!, GAME CONTINUES IN). Điểm số luôn dựng bằng sprite chữ số — xem
 * FBHAssets.makeNumber.
 *
 * Font Paytone One (res/FlappyBirdHD/fbh_font.ttf, rút gọn) — tròn đậm cùng họ chữ
 * TAP TO PLAY AGAIN / BEST trên mockup; font 8-bit chung của app lạc hẳn giữa art
 * mịn. Luôn kèm viền tối: chữ trắng / vàng trơn trên trời sáng là đọc không ra.
 */
var FBH_FONT = 'res/FlappyBirdHD/fbh_font.ttf';
function fbhLabel(str, size, color) {
    var t = new ccui.Text(str, FBH_FONT, size);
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
        this._popFreeze = false;
        this._overT = 0;
        this._overReady = 0;
        // Hoạt cảnh màn chờ (FBH_FX): mỗi lần màn chờ hiện tăng _readyGen — callFunc của
        // lượt cũ so số này rồi tự thôi. _hudIn: nút BACK / nhạc chỉ bung lần đầu.
        this._readyGen = 0;
        this._readyT = 0;
        this._readyLooping = false;
        this._hudIn = false;
        this._overGen = 0;

        this._buildWorld();
        this._buildUI();
        this._initInput();
        this._addTocoBack();
        this._addTocoMusic();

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
        // Trục ở giữa màn (con vẫn đặt theo toạ độ màn): lúc rung, cụm phóng nhẹ
        // quanh tâm cho mép màn không hở — xem _stepShake.
        this._world = fbhPivot(FBH_ART_W / 2, FBH.H / 2 / FBH.S - FBH.offY);
        this.addChild(this._world, 0);

        var night = FBHProfile.startsAtNight();
        this._night = night;

        // Hai tấm nền chồng lên nhau: _bgA là trời đang hiện, _bgB là trời sắp
        // tới, mờ dần hiện lên lúc sang màn hai. Hai sprite chứ không phải một
        // sprite đổi khung: đổi khung là cắt phựt, mà cú chuyển cảnh này phải
        // đủ chậm để người chơi đang nhìn khe cột vẫn kịp nhận ra.
        this._bgA = new cc.Sprite(FBHAssets.bgFrame(night));
        this._bgA.setAnchorPoint(0.5, 0);
        fbhPlace(this._bgA, FBH_ART_W / 2, 0);
        this._world.addChild(this._bgA, -20);

        this._bgB = new cc.Sprite(FBHAssets.bgFrame(!night));
        this._bgB.setAnchorPoint(0.5, 0);
        this._bgB.setOpacity(0);
        fbhPlace(this._bgB, FBH_ART_W / 2, 0);
        this._world.addChild(this._bgB, -19);

        // Máy dài hơn 16:9 thì dư một dải dưới đáy khung ảnh. Tô bằng màu đáy dải
        // đất nên không thấy mối nối; màn hai đất tối đi thì dải này chuyển màu
        // theo (tintTo, nên phải là LayerColor chứ không DrawNode). Trên máy 16:9
        // (offY = 0) khối này cao 0 và không tồn tại trên màn.
        //
        // z = 4, tức TRÊN cột (2) và trên dải đất (3), chứ không phải sau lưng
        // chúng. Cột dưới cao 320 đơn vị ảnh và được đặt theo mép trên của nó,
        // nên chân cột thò xuống quá đáy khung ảnh; nằm dưới nó thì cả khúc chân
        // cột hiện lù lù trong dải đất — đúng lỗi chủ dự án từng chụp lại. Dải này
        // không đè lên đất thật (đất bắt đầu từ FBH.y(0) đi lên) nên kéo lên trên
        // không che mất gì.
        this._dirt = null;
        if (FBH.offY > 0) {
            this._dirt = new cc.LayerColor(night ? FBH_DIRT2 : FBH_DIRT, FBH.W, FBH.y(0));
            this._world.addChild(this._dirt, 4);
        }

        this._pipeNode = new cc.Node();
        this._world.addChild(this._pipeNode, 2);

        // Dải đất: HAI bản nối nhau, trượt sang trái rồi quấn vòng ở đúng bề
        // ngang của ảnh (297 đơn vị, tools/fb_art.py chọn chỗ cắt nối liền mạch).
        // Bề ngang nhìn thấy là 288 nên hai bản luôn phủ kín. Thêm một cặp nữa của
        // màn kia nằm đè, trong suốt, mờ dần hiện lên cùng lúc với trời.
        this._baseW = FBHAssets.baseWidth();
        this._groundX = 0;
        this._ground = [];
        this._groundB = [];
        for (var i = 0; i < 2; i++) {
            var g = new cc.Sprite(FBHAssets.baseFrame(night));
            g.setAnchorPoint(0, 0);
            fbhPlace(g, i * this._baseW, 0);
            this._world.addChild(g, 3);
            this._ground.push(g);

            var gb = new cc.Sprite(FBHAssets.baseFrame(!night));
            gb.setAnchorPoint(0, 0);
            gb.setOpacity(0);
            fbhPlace(gb, i * this._baseW, 0);
            this._world.addChild(gb, 3);
            this._groundB.push(gb);
        }

        // Gốc sprite là tâm THÂN chim (FBH_BIRD_AX/AY), tức đúng tâm vùng va chạm:
        // xoay quanh thân chứ không quanh tâm khung (khung rộng vì cánh + mỏ).
        this._birdFrames = FBHAssets.birdFrames(FBHProfile.bird());
        this._bird = new cc.Sprite(this._birdFrames[1]);
        this._bird.setAnchorPoint(FBH_BIRD_AX, FBH_BIRD_AY);
        this._bird.setScale(FBH.T * FBH_BIRD_K);
        this._world.addChild(this._bird, 5);
        this._birdX = FBH_ART_W / 2;
        this._birdK = FBH_READY_K;
        this._dizzy = false;

        // Chớp trắng lúc va chạm.
        this._flash = new cc.LayerColor(cc.color(255, 255, 255, 0), FBH.W, FBH.H);
        this.addChild(this._flash, 50);
    },

    _buildUI: function () {
        var CX = FBH_ART_W / 2;

        // ── Điểm đang chơi: sprite chữ số trên đỉnh màn (mockup: "12" cao 36) ──
        this._scoreNode = FBHAssets.makeNumber(0);
        fbhPlace(this._scoreNode, CX, FBH_SCORE_Y, FBH_SCORE_K);
        this.addChild(this._scoreNode, 10);

        // ── Màn GET READY ──
        this._readyNode = new cc.Node();
        this.addChild(this._readyNode, 11);

        // message.png: logo TOCO WINGS + "Get Ready!" + hình hướng dẫn TAP, cắt
        // nguyên mảng từ mockup (215 x 242 đơn vị). Mép trên 483 vừa dưới trần, mép
        // dưới 241 — chừa khoảng dưới cho con chim bồng bềnh và hàng chọn màu.
        //
        // NEO MÉP TRÊN (anchor 0.5, 1) chứ không neo tâm: nếu phải nhường chỗ cho
        // nút BACK thì ghìm mép dưới rồi co ảnh từ trên xuống. Cỡ và vị trí thật do
        // _layoutTopHud đặt.
        //
        // Hạt nắng trôi (FBH_FX.MOTE_*) nằm SAU mọi thứ của màn chờ.
        this._moteNode = new cc.Node();
        this._readyNode.addChild(this._moteNode, -1);
        this._motes = [];
        for (var mi = 0; mi < FBH_FX.MOTE_N; mi++) {
            var mo = this._fxSprite(FBHAssets.NAMES.fxGlow, FBH_FX.MOTE_COL);
            if (!mo) break;
            this._moteNode.addChild(mo);
            this._motes.push(mo);
        }
        this._buildMsg(CX);

        // Ba con toucan để chọn màu (mockup: hàng ba con dưới con chim lớn). Con
        // đang chọn sáng và to hơn; hai con kia mờ đi — mockup cũng không vẽ khung
        // chọn hay dấu tích nào.
        this._pickBirds = [];
        this._pickHit = [];
        for (var i = 0; i < FBH_BIRDS.length; i++) {
            var ax = CX + (i - 1) * FBH_PICK_DX;
            var sp = new cc.Sprite(FBHAssets.birdFrames(FBH_BIRDS[i].id)[1]);
            sp.setAnchorPoint(FBH_BIRD_AX, FBH_BIRD_AY);
            fbhPlace(sp, ax, FBH_PICK_Y, FBH_PICK_K);
            this._readyNode.addChild(sp);
            this._pickBirds.push(sp);
            this._pickHit.push({ ax: ax, ay: FBH_PICK_Y, r: FBH_PICK_R });
        }

        // "TAP A BIRD TO CHANGE COLOR" — ảnh cắt từ mockup, không phải nhãn font.
        this._hint = FBHAssets.make(FBHAssets.NAMES.hint);
        fbhPlace(this._hint, CX, FBH_HINT_Y);
        this._readyNode.addChild(this._hint);

        // ── Bảng thua ── (mockup fb_m_over2: tấm biển gỗ SCORE | BEST, xem Defs)
        var N = FBHAssets.NAMES;
        this._overNode = new cc.Node();
        this._overNode.setVisible(false);
        this.addChild(this._overNode, 12);

        // Cụm rơi xuống cùng nhau (chữ Game Over + NEW BEST + biển), xem FBH_OVER_DROP.
        this._overDrop = new cc.Node();
        this._overNode.addChild(this._overDrop);

        // Biển + dây + nhãn + số: một khối đung đưa quanh đầu dây. Thêm TRƯỚC chữ
        // Game Over: đầu dây phải chui sau chữ.
        var g = this._boardGrp = fbhPivot(FBH_BOARD_X, FBH_OVER_PIVOT_Y);
        this._overDrop.addChild(g);
        g.addChild(fbhPlace(FBHAssets.make(N.board), FBH_BOARD_X, FBH_BOARD_Y));
        // Khúc dây nối dài đè lên đầu dây ngắn của board.png (mép dưới khớp hàng than).
        g.addChild(fbhPlace(FBHAssets.make(N.vineL), FBH_BOARD_X + FBH_VINE_L_DX, FBH_BOARD_Y + FBH_VINE_DY));
        g.addChild(fbhPlace(FBHAssets.make(N.vineR), FBH_BOARD_X + FBH_VINE_R_DX, FBH_BOARD_Y + FBH_VINE_DY));
        var lblL = fbhPlace(FBHAssets.make(N.txScore), FBH_BOARD_L_X, FBH_BOARD_LBL_Y);
        var lblR = fbhPlace(FBHAssets.make(N.txBest), FBH_BOARD_R_X, FBH_BOARD_LBL_Y);
        lblL.setColor(FBH_BOARD_LBL_TINT);
        lblR.setColor(FBH_BOARD_LBL_TINT);
        g.addChild(lblL);
        g.addChild(lblR);

        this._finalNode = FBHAssets.makeNumber(0);
        fbhPlace(this._finalNode, FBH_BOARD_L_X, FBH_BOARD_NUM_Y, FBH_BOARD_NUM_K);
        g.addChild(this._finalNode);

        this._bestNode = FBHAssets.makeNumber(this._best);
        fbhPlace(this._bestNode, FBH_BOARD_R_X, FBH_BOARD_NUM_Y, FBH_BOARD_NUM_K);
        g.addChild(this._bestNode);

        this._overDrop.addChild(fbhPlace(FBHAssets.make(N.overTitle), FBH_OVER_TITLE_X, FBH_OVER_TITLE_Y));

        // Quầng vàng SAU chữ NEW BEST (sáng nhịp từ lúc đóng dấu, FBH_FX.NB_GLOW_*).
        this._nbGlow = this._fxSprite(N.fxGlow, FBH_FX.NB_GLOW_COL);
        if (this._nbGlow) {
            this._nbGlow.setPosition(FBH.x(FBH_OVER_NEW_X), FBH.y(FBH_OVER_NEW_Y));
            this._nbGlow.setScale(FBH.T * FBH_FX.NB_GLOW_K[0], FBH.T * FBH_FX.NB_GLOW_K[1]);
            this._overDrop.addChild(this._nbGlow);
        }

        this._newBest = FBHAssets.make(N.newBest);
        fbhPlace(this._newBest, FBH_OVER_NEW_X, FBH_OVER_NEW_Y);
        this._newBestK = this._newBest.getScale();
        this._overDrop.addChild(this._newBest);

        // Lấp lánh của bảng thua: BURST_N hạt toé ra lúc NEW BEST đóng dấu + OVER_TW_N hạt
        // lấp lánh lặp trên biển / chữ Game Over. Dựng sẵn một lần, ẩn (scale 0) khi chưa dùng.
        this._burst = [];
        this._overTw = [];
        for (var bi = 0; bi < FBH_FX.BURST_N + FBH_FX.OVER_TW_N; bi++) {
            var sk = this._fxSprite(N.fxSparkle, FBH_FX.TW_COL);
            if (!sk) break;
            this._overDrop.addChild(sk);
            (bi < FBH_FX.BURST_N ? this._burst : this._overTw).push(sk);
        }

        // Nhấp nháy bắt đầu lúc chữ hiện (_stepOver), không chạy sẵn từ đây.
        this._retry = FBHAssets.make(N.txAgain);
        fbhPlace(this._retry, FBH_OVER_AGAIN_X, FBH_OVER_AGAIN_Y);
        this._overNode.addChild(this._retry);

        // ── Đếm ngược sau hồi sinh ──
        //
        // Ba con số dựng bằng SPRITE CHỮ SỐ, giống hệt bảng điểm — chứ không phải
        // một nhãn chữ font. Chỉ chữ "GO!" mới phải đi đường fbhLabel, vì không có
        // ảnh nào cho nó.
        //
        // Nằm ngoài _overNode và _readyNode: nó hiện ở một pha riêng, không thuộc
        // màn GET READY lẫn bảng thua.
        this._countNode = FBHAssets.makeNumber(FBH_COUNT_N);
        fbhPlace(this._countNode, CX, FBH_COUNT_Y, FBH_COUNT_K);
        this._countNode.setVisible(false);
        this.addChild(this._countNode, 13);

        this._countGo = fbhLabel('GO!', 44, cc.color(255, 220, 60));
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
     * Nút back tròn xanh của mockup (back.png), góc TRÊN-TRÁI.
     *
     * Không dùng _addBackButton của Popups.js: hàm chung đó chỉ vẽ chữ "< BACK" +
     * hộp màu, không nhận ảnh, và sửa nó là đụng tới 15 game khác. Hành vi giữ
     * y hệt: listener TOUCH_ONE_BY_ONE nuốt cú chạm trúng nút (nên _onTap của game
     * không nhận), bấm thì hỏi LEAVE GAME? (popup riêng _tocoPopup).
     *
     * Ô chạm rộng hơn hình 10 đơn vị mỗi bên: hình 37 đơn vị = 64 điểm thiết kế,
     * vừa cỡ ngón cái nhưng sát mép màn, chạm hụt ra ngoài là chuyện thường.
     */
    _addTocoBack: function () {
        var self = this;
        var btn = FBHAssets.make(FBHAssets.NAMES.back);
        btn.setAnchorPoint(0, 1);
        btn.setScale(FBH.T);
        btn.setPosition(FBH.d(FBH_BACK_X), FBH.H - FBH.st - FBH.d(FBH_BACK_TOP));   // st: tai thỏ iOS (Android 0)
        this.addChild(btn, 100);
        this._backSp = btn;
        // Bản một game trên iOS không được rời game: nút vẫn dựng (logo GET READY đo theo mép nút, _layoutTopHud) nhưng
        // ẩn hẳn và không gắn listener chạm (anh 11/12).
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (!canLeave) { btn.setVisible(false); return; }

        // Ô chạm đo MỘT lần ở cỡ / chỗ cuối: lần đầu vào game nút bung (FBH_FX.HUD_*),
        // đo getBoundingBox giữa lúc bung là ô chạm co theo hình.
        var pad = FBH.d(10);
        var bb = btn.getBoundingBox();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!btn.isVisible()) return false;
                var loc = touch.getLocation();
                if (loc.x >= bb.x - pad && loc.x <= bb.x + bb.width + pad &&
                    loc.y >= bb.y - pad && loc.y <= bb.y + bb.height + pad) {
                    btn.stopAllActions();   // đang bung dở thì thôi, nhấn lún như cũ
                    btn.setScale(FBH.T * 0.92);
                    return true;
                }
                return false;
            },
            onTouchEnded: function () {
                btn.setScale(FBH.T);
                self._tocoPopup(true);
            },
            onTouchCancelled: function () {
                btn.setScale(FBH.T);
            }
        }), this);
    },

    /**
     * Nút bật / tắt NHẠC, góc TRÊN-PHẢI (đối xứng nút BACK, xem FBH_BACK_* trong Defs).
     * Hai sprite (bật / tắt) đổi qua setVisible chứ không setSpriteFrame — đổi khung
     * trên JSB có lúc đặt lại blend (memory jsb-bay-api-cocos). Cùng cách nhận chạm như
     * nút BACK: TOUCH_ONE_BY_ONE nuốt cú chạm trúng nút (ô chạm rộng hơn hình 10 đơn
     * vị), nên đang chơi mà chạm góc phải là đổi nhạc chứ không vỗ cánh.
     */
    _addTocoMusic: function () {
        var N = FBHAssets.NAMES;
        var on = FBHAssets.make(N.musicOn), off = FBHAssets.make(N.musicOff);
        var x = FBH.W - FBH.d(FBH_BACK_X), y = FBH.H - FBH.st - FBH.d(FBH_BACK_TOP);
        var parts = [on, off];
        for (var i = 0; i < parts.length; i++) {
            parts[i].setAnchorPoint(1, 1);
            parts[i].setScale(FBH.T);
            parts[i].setPosition(x, y);
            this.addChild(parts[i], 100);
        }
        var sync = function () {
            var m = FlappyBirdHDSoundEngine.musicOn();
            on.setVisible(m);
            off.setVisible(!m);
        };
        sync();
        this._musicBtn = parts;

        var pad = FBH.d(10);
        var bb = on.getBoundingBox();   // đo một lần ở cỡ cuối, như nút BACK
        var press = function (k) {
            on.stopAllActions(); off.stopAllActions();
            on.setScale(FBH.T * k); off.setScale(FBH.T * k);
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                var loc = touch.getLocation();
                if (loc.x >= bb.x - pad && loc.x <= bb.x + bb.width + pad &&
                    loc.y >= bb.y - pad && loc.y <= bb.y + bb.height + pad) {
                    press(0.92);
                    return true;
                }
                return false;
            },
            onTouchEnded: function () {
                press(1);
                FlappyBirdHDSoundEngine.setMusicOn(!FlappyBirdHDSoundEngine.musicOn());
                sync();
            },
            onTouchCancelled: function () { press(1); }
        }), this);
    },

    /**
     * Đặt message.png.
     *
     * Banner đã dời xuống đáy (lý do ở onEnter) nên mép trên không còn phải né
     * quảng cáo nữa. Thứ duy nhất còn chiếm chỗ ở đó là nút BACK. Trên mockup phần
     * có hình của tấm ảnh trong mấy cột nằm dưới nút (lá ở mép trái logo) chỉ tới
     * FBH_MSG_SAFE_TOP, thấp hơn mép dưới nút, nên k = 1. Hàm vẫn tính co phòng
     * khi ai đó đổi cỡ / lề nút về sau.
     */
    _layoutTopHud: function () {
        this._scoreNode.setPositionY(FBH.y(FBH_SCORE_Y));

        // Mép DƯỚI nút BACK, quy về đơn vị ảnh. offY tự triệt tiêu trong phép đổi
        // (y = (ay + offY) * S và ah = 512 + offY), nên con số này không phụ thuộc
        // màn máy dài ngắn ra sao.
        var backH = this._backSp ? this._backSp.getContentSize().height / FBH_TEX : 37.3;
        // iOS dọc: nút hạ thêm FBH.st (điểm thiết kế) dưới tai thỏ -> đổi ra đơn vị ảnh, logo co theo như trên.
        var backBot = FBH_ART_H - FBH_BACK_TOP - backH - FBH.st / FBH.S;

        // Ghìm mép DƯỚI ở FBH_MSG_BOT rồi co từ trên xuống. Anchor của _msg là
        // (0.5, 1) nên setPositionY đặt MÉP TRÊN — mép trên = đáy + chiều cao đã co.
        var maxTop = backBot - FBH_MSG_BACK_GAP;
        var k = (maxTop - FBH_MSG_BOT) / (FBH_MSG_SAFE_TOP - FBH_MSG_BOT);
        if (k > 1) k = 1;                       // đủ chỗ thì giữ đúng cỡ mockup
        this._msg.setScale(FBH.T * k);
        this._msg.setPositionY(FBH.y(FBH_MSG_BOT + FBH_MSG_H * k));
        this._msgY = this._msg.getPositionY();   // chỗ cuối, cho hoạt cảnh vào (_readyIntro)
    },

    /**
     * message.png của màn chờ. Cắt được (FBHAssets.messageParts) thì _msg là một node
     * rỗng đúng cỡ khung 645x725 px chứa 6 mảnh ghép lại y hệt tấm gốc — node nhận đúng
     * anchor / scale / vị trí mà tấm gốc từng nhận (_layoutTopHud không đổi gì), còn từng
     * mảnh được vào lần lượt và có nhịp riêng (_readyIntro / _readyLoop). Không cắt được
     * thì dùng nguyên tấm như trước.
     *
     * Toạ độ con của _msg là PX TRONG KHUNG (1 đơn vị ảnh = FBH_TEX px).
     */
    _buildMsg: function (CX) {
        var parts = FBHAssets.messageParts();
        this._msgParts = null;
        this._logoShine = null;
        this._logoTw = [];
        if (!parts) {
            this._msg = FBHAssets.make(FBHAssets.NAMES.message);
            this._msg.setAnchorPoint(0.5, 1);
            this._msg.setPositionX(FBH.x(CX));
            this._readyNode.addChild(this._msg);
            return;
        }
        var m = this._msg = new cc.Node();
        m.setContentSize(FBHAssets.MSG_W, FBHAssets.MSG_H);
        m.setAnchorPoint(0.5, 1);
        m.setPositionX(FBH.x(CX));
        this._readyNode.addChild(m);

        // 'msg-logo.png' -> P.logo = { sp, x, y } (x, y = chỗ cuối của mảnh)
        var P = this._msgParts = {};
        for (var i = 0; i < parts.length; i++) {
            var sp = FBHAssets.make(parts[i].name);
            sp.setPosition(parts[i].x, parts[i].y);
            m.addChild(sp);
            P[parts[i].name.replace('msg-', '').replace('.png', '')] = { sp: sp, x: parts[i].x, y: parts[i].y };
        }

        // Loé của logo: bản sao chính mảnh logo, cộng sáng, nằm TRONG mảnh logo (đi theo
        // nó lúc rơi / bồng bềnh). Độ mờ 0 = không thấy.
        var lg = P.logo.sp, lsz = lg.getContentSize();
        var sh = FBHAssets.make('msg-logo.png');
        sh.setPosition(lsz.width / 2, lsz.height / 2);
        sh.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sh.setOpacity(0);
        lg.addChild(sh);
        this._logoShine = sh;

        // Hạt lấp lánh quanh logo (FBH_FX.TW_*), trên mọi mảnh.
        for (var t = 0; t < FBH_FX.TW_N; t++) {
            var tw = this._fxSprite(FBHAssets.NAMES.fxSparkle, FBH_FX.TW_COL);
            if (!tw) break;
            m.addChild(tw, 5);
            this._logoTw.push(tw);
        }
    },

    /**
     * Sprite hiệu ứng (fx-sparkle / fx-glow): cộng sáng, nhuộm col, ẩn sẵn (độ mờ 0,
     * scale 0). null nếu thiếu khung — mọi chỗ gọi bỏ qua hiệu ứng đó, game vẫn chạy.
     */
    _fxSprite: function (name, col) {
        var f = FBHAssets.frame(name);
        if (!f) return null;
        var sp = new cc.Sprite(f);
        sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        if (col) sp.setColor(col);
        sp.setOpacity(0);
        sp.setScale(0);
        return sp;
    },

    /**
     * Bung: scale k * POP_K0 -> k * POP_K1 -> k (k là scale CUỐI, tuyệt đối), độ mờ 0 -> op,
     * sau at giây. Hai hành động riêng: phần mờ mang tag FBH_FX.TAG_FADE để chỗ khác (chọn
     * màu chim) dừng được nó mà không cắt phần bung.
     */
    _fxPop: function (sp, at, k, op) {
        var X = FBH_FX;
        sp.stopAllActions();
        sp.setScale(k * X.POP_K0);
        sp.setOpacity(0);
        sp.runAction(cc.sequence(cc.delayTime(at),
            cc.scaleTo(X.POP_T * 0.6, k * X.POP_K1).easing(cc.easeSineOut()),
            cc.scaleTo(X.POP_T * 0.4, k).easing(cc.easeSineInOut())));
        var fa = cc.sequence(cc.delayTime(at), cc.fadeTo(0.12, op === undefined ? 255 : op));
        fa.setTag(X.TAG_FADE);
        sp.runAction(fa);
    },

    /**
     * Một hạt lấp lánh tự lặp: chờ ngẫu nhiên trong wait, hiện ở một chỗ bốc từ spots
     * (toạ độ của cha), loé to ra + xoay rồi tắt, lại chờ... alive() = false thì thôi
     * (màn chờ đã tắt / popup đã đóng): callFunc có thể chạy sau đó nên kiểm trước khi
     * đụng node.
     */
    _fxTwinkle: function (sp, spots, k, wait, alive, first) {
        if (!sp) return;
        var go = function (w0) {
            if (!alive()) { sp.setScale(0); return; }
            var p = spots[Math.floor(Math.random() * spots.length)];
            sp.setPosition(p[0], p[1]);
            sp.setScale(0);
            sp.setRotation(Math.random() * 90);
            sp.setOpacity(255);
            sp.runAction(cc.sequence(
                cc.delayTime(w0 + wait[0] + Math.random() * (wait[1] - wait[0])),
                cc.spawn(cc.rotateBy(0.55, 75), cc.sequence(
                    cc.scaleTo(0.2, k).easing(cc.easeSineOut()),
                    cc.delayTime(0.08),
                    cc.scaleTo(0.27, 0).easing(cc.easeSineIn()))),
                cc.callFunc(function () { go(0); })));
        };
        sp.stopAllActions();
        go(first || 0);
    },

    /**
     * Một hạt nắng: hiện mờ dần ở chỗ ngẫu nhiên giữa trời / tán rừng, trôi chậm lên
     * chếch, tắt dần, rồi lại từ chỗ khác. Chỉ chạy lúc màn chờ còn (alive).
     */
    _fxMote: function (sp, delay, alive) {
        var X = FBH_FX;
        var rnd = function (r) { return r[0] + Math.random() * (r[1] - r[0]); };
        var go = function (d0) {
            if (!alive()) { sp.setOpacity(0); return; }
            var T = rnd(X.MOTE_T), op = Math.round(rnd(X.MOTE_OP));
            fbhPlace(sp, 20 + Math.random() * (FBH_ART_W - 40), 140 + Math.random() * 290, rnd(X.MOTE_K));
            sp.setOpacity(0);
            sp.runAction(cc.sequence(
                cc.delayTime(d0),
                cc.spawn(
                    cc.moveBy(T, FBH.d((Math.random() * 2 - 1) * 18), FBH.d(22 + Math.random() * 22)),
                    cc.sequence(cc.fadeTo(T * 0.3, op), cc.delayTime(T * 0.35), cc.fadeTo(T * 0.35, 0))),
                cc.callFunc(function () { go(0); })));
        };
        sp.stopAllActions();
        go(delay);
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
        if (this._state === 'over') {
            // Bảng thua đang diễn: chạm sớm = cú vỗ thừa, bỏ; chạm sau đó = tua
            // hết hoạt cảnh (xem FBH_OVER_SKIP_T). Chữ chơi lại hiện rồi mới chơi lại.
            if (this._overT >= this._overReady) this._replay();
            else if (this._overT >= FBH_OVER_SKIP_T) this._overT = this._overReady;
            return;
        }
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
        this._pickHop();
        FlappyBirdHDSoundEngine.playSwoosh();
    },

    _syncPicker: function () {
        var sel = FBHProfile.bird();
        for (var i = 0; i < FBH_BIRDS.length; i++) {
            var on = (FBH_BIRDS[i].id === sel);
            // Đang mờ dần vào (hoạt cảnh màn chờ) thì dừng phần mờ, đặt thẳng độ mờ mới.
            this._pickBirds[i].stopActionByTag(FBH_FX.TAG_FADE);
            this._pickBirds[i].setOpacity(on ? 255 : FBH_PICK_OP_OFF);
        }
    },

    /**
     * Con đang chọn nhún một cái mỗi FBH_FX.HOP_EVERY giây (chỉ khi vòng lặp màn chờ
     * đang chạy). Đổi con thì con cũ về đúng chỗ. moveBy của engine cộng dồn, nên dừng
     * nhịp cũ RỒI mới đặt lại chỗ.
     */
    _pickHop: function () {
        var X = FBH_FX, sel = FBHProfile.bird();
        for (var i = 0; i < FBH_BIRDS.length; i++) {
            var sp = this._pickBirds[i];
            sp.stopActionByTag(X.TAG_HOP);
            sp.setPosition(FBH.x(this._pickHit[i].ax), FBH.y(FBH_PICK_Y));
            if (FBH_BIRDS[i].id !== sel || !this._readyLooping) continue;
            var a = cc.repeatForever(cc.sequence(
                cc.delayTime(X.HOP_EVERY - 0.45),
                cc.moveBy(0.2, 0, FBH.d(X.HOP_DY)).easing(cc.easeSineOut()),
                cc.moveBy(0.25, 0, -FBH.d(X.HOP_DY)).easing(cc.easeSineIn())));
            a.setTag(X.TAG_HOP);
            sp.runAction(a);
        }
    },

    /**
     * Màn chờ (GET READY — "sảnh" của game) hiện ra: mỗi lần vào game và sau mỗi ván.
     * Các cụm vào lần lượt trong ~0,9 s (bảng FBH_FX): logo rơi nảy + loé, "Get Ready!"
     * bung, hai chữ TAP trượt vào, tay + mũi tên bung, ba con chim bung so le, dòng chữ
     * dưới trồi lên, chim lớn bay vào từ mép trái (update), lần đầu thì cả nút BACK /
     * nhạc. Rồi tới vòng lặp (_readyLoop). Chạm không bị chặn: chạm trời vào ván ngay,
     * ô chạm chim chọn màu là toạ độ cố định.
     *
     * Mọi hoạt cảnh vào kết thúc ĐÚNG chỗ / cỡ / độ mờ cũ — đặt lại toàn bộ trước khi chạy
     * (ván trước có thể dừng giữa chừng).
     */
    _readyIntro: function () {
        var X = FBH_FX, U = FBH_TEX, self = this;
        this._stopReadyFx();
        var gen = this._readyGen;
        var alive = function () { return self._state === 'ready' && self._readyGen === gen; };
        this._readyT = 0;
        this._birdX = X.BIRD_IN_X;   // chim lớn bay vào: update() đưa về giữa màn

        var P = this._msgParts;
        if (P) {
            var lg = P.logo;
            lg.sp.setPosition(lg.x, lg.y + X.LOGO_DROP * U);
            lg.sp.setOpacity(0);
            lg.sp.runAction(cc.spawn(cc.fadeIn(0.12),
                cc.moveTo(X.LOGO_T, cc.p(lg.x, lg.y)).easing(cc.easeBackOut())));
            this._logoShine.setOpacity(0);
            this._logoShine.runAction(cc.sequence(cc.delayTime(X.FLASH_AT),
                cc.fadeTo(0.08, X.FLASH_OP), cc.fadeTo(0.42, 0)));

            P.ready.sp.setPosition(P.ready.x, P.ready.y);
            this._fxPop(P.ready.sp, X.READY_AT, 1);

            var sides = [[P.tapl, -1], [P.tapr, 1]];
            for (var si = 0; si < 2; si++) {
                var tp = sides[si][0];
                tp.sp.setScale(1);
                tp.sp.setOpacity(0);
                tp.sp.setPosition(tp.x + sides[si][1] * X.TAP_DX * U, tp.y);
                tp.sp.runAction(cc.sequence(cc.delayTime(X.TAP_AT), cc.spawn(cc.fadeIn(0.15),
                    cc.moveTo(X.TAP_T, cc.p(tp.x, tp.y)).easing(cc.easeBackOut()))));
            }
            P.arrow.sp.setPosition(P.arrow.x, P.arrow.y);
            P.hand.sp.setPosition(P.hand.x, P.hand.y);
            this._fxPop(P.arrow.sp, X.HAND_AT, 1);
            this._fxPop(P.hand.sp, X.HAND_AT + 0.05, 1);

            // Toạ độ trong khung message (px, gốc dưới-trái): lá hai bên, đỉnh / chân chữ.
            var spots = [[70, 630], [590, 645], [190, 685], [450, 680], [520, 470],
                         [120, 475], [330, 435], [380, 585]];
            for (var t = 0; t < this._logoTw.length; t++) {
                this._fxTwinkle(this._logoTw[t], spots, X.TW_K, X.TW_WAIT, alive, X.FLASH_AT - 0.35 + t * 0.5);
            }
        } else {
            // nguyên tấm: rơi cả tấm
            this._msg.stopAllActions();
            this._msg.setOpacity(0);
            this._msg.setPositionY(this._msgY + FBH.d(X.LOGO_DROP));
            this._msg.runAction(cc.spawn(cc.fadeIn(0.12),
                cc.moveTo(X.LOGO_T, cc.p(this._msg.getPositionX(), this._msgY)).easing(cc.easeBackOut())));
        }

        var sel = FBHProfile.bird();
        for (var i = 0; i < this._pickBirds.length; i++) {
            var pb = this._pickBirds[i];
            pb.setPosition(FBH.x(this._pickHit[i].ax), FBH.y(FBH_PICK_Y));
            this._fxPop(pb, X.PICK_AT + i * X.PICK_GAP, FBH.T * FBH_PICK_K,
                        FBH_BIRDS[i].id === sel ? 255 : FBH_PICK_OP_OFF);
        }

        var h = this._hint;
        h.stopAllActions();
        h.setOpacity(0);
        h.setPosition(FBH.x(FBH_ART_W / 2), FBH.y(FBH_HINT_Y - X.HINT_DY));
        h.runAction(cc.sequence(cc.delayTime(X.HINT_AT), cc.spawn(cc.fadeIn(X.HINT_T),
            cc.moveTo(X.HINT_T, cc.p(FBH.x(FBH_ART_W / 2), FBH.y(FBH_HINT_Y))).easing(cc.easeSineOut()))));

        if (!this._hudIn) {
            this._hudIn = true;
            this._fxPop(this._backSp, X.HUD_AT, FBH.T);
            this._fxPop(this._musicBtn[0], X.HUD_AT + X.HUD_GAP, FBH.T);
            this._fxPop(this._musicBtn[1], X.HUD_AT + X.HUD_GAP, FBH.T);
        }

        for (var mi = 0; mi < this._motes.length; mi++) this._fxMote(this._motes[mi], 0.2 + mi * 0.55, alive);

        this._readyNode.runAction(cc.sequence(cc.delayTime(X.LOOP_AT), cc.callFunc(function () {
            if (alive()) self._readyLoop();
        })));
    },

    /** Vòng lặp nhẹ của màn chờ, sau khi mọi cụm đã vào chỗ. */
    _readyLoop: function () {
        var X = FBH_FX, U = FBH_TEX;
        this._readyLooping = true;
        var P = this._msgParts;
        if (P) {
            var sine = function (a) { return a.easing(cc.easeSineInOut()); };
            P.logo.sp.runAction(cc.repeatForever(cc.sequence(
                sine(cc.moveBy(X.LOGO_BOB_T, 0, X.LOGO_BOB * U)),
                sine(cc.moveBy(X.LOGO_BOB_T, 0, -X.LOGO_BOB * U)))));
            this._logoShine.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(X.SHINE_EVERY), cc.fadeTo(0.25, X.SHINE_OP), cc.fadeTo(0.5, 0))));
            P.ready.sp.runAction(cc.repeatForever(cc.sequence(
                sine(cc.scaleTo(X.BREATH_T, X.BREATH_K)), sine(cc.scaleTo(X.BREATH_T, 1)))));
            // Bàn tay "chạm" + hai chữ TAP nhích vào cùng nhịp; mũi tên nhún cùng chu kỳ.
            var rest = X.TAP_EVERY - 0.3;
            P.hand.sp.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(0.1, X.HAND_K).easing(cc.easeSineOut()),
                cc.scaleTo(0.2, 1).easing(cc.easeBackOut()), cc.delayTime(rest))));
            var nd = X.TAP_NUDGE * U;
            P.tapl.sp.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(0.1, nd, 0), cc.moveBy(0.2, -nd, 0), cc.delayTime(rest))));
            P.tapr.sp.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(0.1, -nd, 0), cc.moveBy(0.2, nd, 0), cc.delayTime(rest))));
            P.arrow.sp.runAction(cc.repeatForever(cc.sequence(
                sine(cc.moveBy(X.TAP_EVERY / 2, 0, X.ARROW_DY * U)),
                sine(cc.moveBy(X.TAP_EVERY / 2, 0, -X.ARROW_DY * U)))));
        }
        this._pickHop();
    },

    /**
     * Tắt mọi hoạt cảnh màn chờ (vào ván / dựng lại màn chờ). _readyGen tăng: callFunc
     * nào của lượt cũ còn treo sẽ tự thôi. Không cần đặt lại chỗ: màn chờ ẩn, lần hiện
     * sau _readyIntro đặt lại hết.
     */
    _stopReadyFx: function () {
        this._readyGen++;
        this._readyLooping = false;
        this._readyNode.stopAllActions();
        var P = this._msgParts;
        if (P) {
            for (var k in P) P[k].sp.stopAllActions();
            this._logoShine.stopAllActions();
            this._logoShine.setOpacity(0);
        }
        var groups = [this._logoTw, this._motes, this._pickBirds];
        for (var g = 0; g < groups.length; g++) {
            for (var i = 0; i < groups[g].length; i++) groups[g][i].stopAllActions();
        }
        for (var t = 0; t < this._logoTw.length; t++) this._logoTw[t].setScale(0);
        for (var m = 0; m < this._motes.length; m++) this._motes[m].setOpacity(0);
        this._hint.stopAllActions();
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
        FlappyBirdHDSoundEngine.playMusic(this._night);   // nhạc theo trời (cùng bài thì chạy tiếp)
        this._bgA.stopAllActions();
        this._bgB.stopAllActions();
        this._bgA.setSpriteFrame(FBHAssets.bgFrame(this._night));
        this._bgB.setSpriteFrame(FBHAssets.bgFrame(!this._night));
        this._bgA.setOpacity(255);
        this._bgB.setOpacity(0);
        for (var gi = 0; gi < 2; gi++) {
            this._ground[gi].stopAllActions();
            this._groundB[gi].stopAllActions();
            this._ground[gi].setSpriteFrame(FBHAssets.baseFrame(this._night));
            this._groundB[gi].setSpriteFrame(FBHAssets.baseFrame(!this._night));
            this._ground[gi].setOpacity(255);
            this._groundB[gi].setOpacity(0);
        }
        if (this._dirt) {
            this._dirt.stopAllActions();
            this._dirt.setColor(this._night ? FBH_DIRT2 : FBH_DIRT);
        }

        // Bắt đầu ván ngay TẠI CHỖ con chim đang bồng bềnh, không nhảy lên xuống:
        // cú nhảy đó xảy ra đúng lúc người chơi vừa chạm, nhìn ra như game vừa giật
        // một cái chứ không như ván vừa bắt đầu. Theo chiều NGANG thì chim chờ ở
        // giữa màn (mockup GET READY) rồi lướt về FBH_BIRD_X — xem update.
        this._birdY  = FBH_READY_Y;
        this._birdVY = 0;
        this._birdAng = 0;
        this._birdX  = FBH_ART_W / 2;
        this._birdK  = FBH_READY_K;
        this._setDizzy(false);
        this._bird.setRotation(0);
        this._bird.setSpriteFrame(this._birdFrames[1]);
        this._bird.setVisible(true);

        this._world.setPosition(FBH.W / 2, FBH.H / 2);
        this._world.setScale(1);
        this._flash.setOpacity(0);

        FBHAssets.setNumber(this._scoreNode, 0);
        this._scoreNode.setVisible(false);
        this._overNode.setVisible(false);
        // Hoạt cảnh bảng thua có thể còn chạy dở (NEW BEST nhịp mãi mãi).
        this._overDrop.stopAllActions();
        this._overDrop.setPosition(0, 0);
        this._boardGrp.stopAllActions();
        this._boardGrp.setRotation(0);
        this._newBest.stopAllActions();
        this._newBest.setScale(this._newBestK);
        this._newBest.setOpacity(255);
        this._retry.stopAllActions();
        this._retry.setScale(FBH.T);
        this._overGen++;
        if (this._nbGlow) { this._nbGlow.stopAllActions(); this._nbGlow.setOpacity(0); }
        var sparks = this._burst.concat(this._overTw);
        for (var si = 0; si < sparks.length; si++) { sparks[si].stopAllActions(); sparks[si].setScale(0); }
        this._finalNode.stopAllActions();
        this._finalNode.setScale(FBH.T * FBH_BOARD_NUM_K);
        this._bestNode.stopAllActions();
        this._bestNode.setScale(FBH.T * FBH_BOARD_NUM_K);
        // Ván mới thì pha đếm ngược của ván trước phải tắt hẳn: người chơi có thể
        // bấm chơi lại ngay giữa lúc đang đếm ở một đường nào đó về sau.
        this._countNode.setVisible(false);
        this._countGo.setVisible(false);
        this._countCap.setVisible(false);
        this._readyNode.setVisible(true);
        this._syncPicker();
        this._readyIntro();
        this._layoutBird();
    },

    _start: function () {
        this._state = 'playing';
        this._stopReadyFx();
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
        this._shake = FBH_SHAKE_T;
        this._flash.stopAllActions();
        this._flash.setOpacity(FBH_FLASH_OP);
        this._flash.runAction(cc.fadeTo(FBH_FLASH_T, 0));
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
        this._setDizzy(true);

        var self = this;
        var toOver = function () { self._toGameOver(); };

        // Hết suất hồi sinh (đã dùng trong ván này) hoặc kho rewarded trống thì đừng
        // mở popup mời một thứ không bấm được.
        if (!CasualAds.canRevive()) { toOver(); return; }

        this._tocoPopup(false,
            function () { CasualAds._playRevive(function () { self._revive(); }, toOver); },
            toOver);
    },

    /**
     * Hai popup của Toco Wings (mockup fb_m_popups): tấm gỗ, nút, chữ đều là ảnh.
     * Thay cho _showExitPopup / _showRevivePopup của Popups.js (hai hàm chung vẽ
     * hộp bằng DrawNode, không nhận ảnh). HÀNH VI chép đúng hai hàm đó:
     *
     *   leave = true, LEAVE GAME?: game đứng ngay (_popFreeze: update() thôi chạy) cho
     *     tới lúc đóng; YES = về danh sách game; NO hoặc chạm ra ngoài tấm gỗ = đóng,
     *     game chạy tiếp.
     *   leave = false, CONTINUE?: điếc FBH_POP_DEAF_MS đầu; chỉ hai nút trả lời và chỉ
     *     một lần (WATCH = onYes, GIVE UP = onNo); chạm ra ngoài KHÔNG tính là bỏ cuộc.
     *
     * KHÔNG dừng director ở popup nào (05/11). CONTINUE? xưa nay đã không được dừng:
     * CasualAds canh giờ quảng cáo bằng setTimeout chạy trên scheduler — dừng là kẹt
     * vĩnh viễn. LEAVE GAME? trước đây dừng director khi bung xong; giờ popup có lấp
     * lánh / quầng sáng / nút thở chạy MÃI (anh 05/11 "LEAVE GAME có hồn"), dừng
     * director là đóng băng chúng giữa nhịp (hạt lấp lánh đứng sững nửa chừng trông như
     * lỗi). Mà mọi thứ CHẠY của ván (chim, cột, đất, đếm ngược, bảng thua đếm điểm) đều
     * đi qua update(), nên _popFreeze là đủ để game đứng — đúng điều pause từng làm.
     * Thứ duy nhất còn chạy dưới lớp phủ là vài hành động trang trí đang dở (chớp trắng
     * mờ dần, trời đổi màu, bảng thua rơi / đung đưa) — chúng tự xong, không đổi luật.
     * Kèm theo: bấm noti lúc popup đang mở không còn bị treo (memory popup-leave-game-pause).
     *
     * Hoạt cảnh (FBH_FX.POP_*): phủ tối mờ vào; cả khối (tấm gỗ + chữ + nút) bung
     * 0.55 -> 1.04 -> 1; rồi tiêu đề bung, dòng chữ nhỏ trồi lên, hai nút bung so le; nút
     * chính (WATCH / NO — giữ người chơi lại) thở; quầng ấm sau tấm gỗ sáng nhịp, hạt
     * lấp lánh loé quanh lá và mép gỗ. Ô chạm là toạ độ CUỐI (hits / pbox), không phụ
     * thuộc hoạt cảnh: bấm được ngay (trừ nửa giây điếc của CONTINUE?).
     *
     * Mọi cú chạm đều stopPropagation (_stop của Popups.js): nuốt bằng swallow thôi
     * thì cú chạm vừa đóng popup vẫn xuyên xuống nút bên dưới — xem chú thích _stop.
     */
    _tocoPopup: function (leave, onYes, onNo) {
        var self = this;
        var N = FBHAssets.NAMES, X = FBH_FX;
        var root = new cc.Node();
        this.addChild(root, 200);
        var veil = new cc.LayerColor(cc.color(0, 0, 0, 0), FBH.W, FBH.H);
        root.addChild(veil);
        veil.runAction(cc.fadeTo(X.VEIL_T, FBH_POP_VEIL));

        var answered = false;
        var alive = function () { return !answered; };
        var sine = function (a) { return a.easing(cc.easeSineInOut()); };

        // Giữa MÀN (không phải giữa khung ảnh 512: máy dài thì phần dư nằm dưới đất).
        // Mọi mảnh nằm trong box: trục phóng ở tâm tấm gỗ, mờ / hiện theo cả khối.
        var cx = FBH_ART_W / 2, cy = FBH.H / 2 / FBH.S - FBH.offY;
        var box = fbhPivot(cx, cy);
        box.setCascadeOpacityEnabled(true);
        root.addChild(box);

        // Quầng ấm SAU tấm gỗ: chỉ lộ ra viền sáng quanh tấm, sáng nhịp.
        var glow = this._fxSprite(N.fxGlow, X.GLOW_COL);
        if (glow) {
            glow.setPosition(FBH.x(cx), FBH.y(cy));
            glow.setScale(FBH.T * X.GLOW_K[0], FBH.T * X.GLOW_K[1]);
            box.addChild(glow);
            glow.runAction(cc.sequence(cc.delayTime(X.BOX_T1), cc.fadeTo(0.25, X.GLOW_OP[1]),
                cc.callFunc(function () {
                    if (!alive()) return;
                    glow.runAction(cc.repeatForever(cc.sequence(
                        sine(cc.fadeTo(X.GLOW_T, X.GLOW_OP[0])), sine(cc.fadeTo(X.GLOW_T, X.GLOW_OP[1])))));
                })));
        }

        var panel = fbhPlace(FBHAssets.make(N.popPanel), cx, cy);
        box.addChild(panel);
        var tx = cx + FBH_POP_DX;
        var title = fbhPlace(FBHAssets.make(leave ? N.popLeave : N.popContinue), tx, cy + FBH_POP_TITLE_DY);
        box.addChild(title);
        this._fxPop(title, X.TITLE_AT, FBH.T);
        var sub = fbhPlace(FBHAssets.make(leave ? N.txLeave : N.txRevive), tx, cy + FBH_POP_SUB_DY);
        box.addChild(sub);
        sub.setOpacity(0);
        sub.setPositionY(FBH.y(cy + FBH_POP_SUB_DY - X.SUB_DY));
        sub.runAction(cc.sequence(cc.delayTime(X.SUB_AT), cc.spawn(cc.fadeIn(0.18),
            cc.moveTo(0.2, cc.p(FBH.x(tx), FBH.y(cy + FBH_POP_SUB_DY))).easing(cc.easeSineOut()))));

        // Trái / phải. Màu theo NGHĨA chứ không theo vị trí: xanh = ở lại chơi,
        // đỏ = bỏ đi (mockup: WATCH xanh | GIVE UP đỏ, YES đỏ | NO xanh).
        var defs = leave
            ? [[N.btnRed, N.icX, N.txYes], [N.btnGreen, null, N.txNo]]
            : [[N.btnGreen, N.icVideo, N.txWatch], [N.btnRed, N.icX, N.txGiveUp]];
        var main = leave ? 1 : 0;   // nút xanh: ở lại chơi
        var hits = [];
        for (var i = 0; i < 2; i++) {
            var bx = tx + (i ? FBH_POP_BTN_DX : -FBH_POP_BTN_DX), by = cy + FBH_POP_BTN_DY;
            // Nút + icon + chữ chung một node trục ở tâm nút: bung / thở cùng nhau.
            var grp = fbhPivot(bx, by);
            grp.setCascadeOpacityEnabled(true);
            box.addChild(grp);
            var b = fbhPlace(FBHAssets.make(defs[i][0]), bx, by);
            grp.addChild(b);
            // Icon + chữ đứng thành MỘT khối canh giữa nút (như Popups.js).
            var lbl = FBHAssets.make(defs[i][2]);
            var lw = lbl.getContentSize().width / FBH_TEX;
            var ic = defs[i][1] ? FBHAssets.make(defs[i][1]) : null;
            var iw = ic ? ic.getContentSize().width / FBH_TEX : 0;
            var gap = ic ? FBH_POP_ICON_GAP : 0;
            var left = bx - (iw + gap + lw) / 2;
            if (ic) grp.addChild(fbhPlace(ic, left + iw / 2, by));
            grp.addChild(fbhPlace(lbl, left + iw + gap + lw / 2, by));
            // Ô chạm: nửa bề ngang chừa 3 đơn vị ở khe giữa, hai ô không chồng nhau.
            hits.push({ x: FBH.x(bx), y: FBH.y(by), hw: FBH.d(FBH_POP_BTN_DX - 3),
                        hh: b.getContentSize().height * FBH.T / 2 });
            this._fxPop(grp, X.BTN_AT + i * X.BTN_GAP, 1);
            if (i === main) {
                grp.runAction(cc.sequence(cc.delayTime(X.BREATH_AT), cc.callFunc(function (g) {
                    return function () {
                        if (!alive()) return;
                        g.runAction(cc.repeatForever(cc.sequence(
                            sine(cc.scaleTo(X.BTN_BREATH_T, X.BTN_BREATH_K)), sine(cc.scaleTo(X.BTN_BREATH_T, 1)))));
                    };
                }(grp))));
            }
        }

        // Hạt lấp lánh trên cùng: lá góc trên-trái / dưới-phải, mép gỗ, hai đầu tiêu đề,
        // góc nút chính (đơn vị ảnh tính từ tâm tấm gỗ 268 x 180).
        var mb = hits[main];
        var spots = [[-118, 74], [-102, 86], [122, 64], [124, -66], [110, -80], [-120, -62],
                     [96, 48], [-90, 48]];
        var pts = [];
        for (var pi = 0; pi < spots.length; pi++) pts.push([FBH.x(cx + spots[pi][0]), FBH.y(cy + spots[pi][1])]);
        pts.push([mb.x + mb.hw * 0.8, mb.y + mb.hh * 0.6]);
        for (var t = 0; t < X.POP_TW_N; t++) {
            var tw = this._fxSprite(N.fxSparkle, X.TW_COL);
            if (!tw) break;
            box.addChild(tw);
            this._fxTwinkle(tw, pts, FBH.T * X.TW_K, X.POP_TW_WAIT, alive, X.POP_TW_AT + t * 0.3);
        }

        var psz = panel.getContentSize();
        var pbox = { x: FBH.x(cx), y: FBH.y(cy), hw: psz.width * FBH.T / 2, hh: psz.height * FBH.T / 2 };
        function inside(r, p) { return Math.abs(p.x - r.x) <= r.hw && Math.abs(p.y - r.y) <= r.hh; }

        var deafUntil = leave ? 0 : Date.now() + FBH_POP_DEAF_MS;

        box.setScale(X.BOX_K0);
        box.setOpacity(0);
        box.runAction(cc.spawn(cc.fadeIn(0.12), cc.sequence(
            cc.scaleTo(X.BOX_T1, X.BOX_K1).easing(cc.easeSineOut()),
            cc.scaleTo(X.BOX_T2, 1).easing(cc.easeSineInOut()))));
        if (leave) this._popFreeze = true;   // game đứng ngay tới lúc đóng (xem trên)

        // Đóng: thôi nhận trả lời ngay, rút + mờ rồi mới gỡ (trong lúc rút listener
        // của root vẫn nuốt chạm). Lời đáp chạy ngay, không chờ hoạt cảnh.
        function close(cb) {
            if (answered) return;
            answered = true;
            if (leave) self._popFreeze = false;
            root.stopAllActions();
            veil.stopAllActions();
            box.stopAllActions();
            veil.runAction(cc.fadeTo(FBH_POP_OUT_T, 0));
            box.runAction(cc.spawn(
                cc.fadeOut(FBH_POP_OUT_T),
                cc.scaleTo(FBH_POP_OUT_T, FBH_POP_OUT_K).easing(cc.easeSineIn())));
            root.runAction(cc.sequence(cc.delayTime(FBH_POP_OUT_T), cc.removeSelf()));
            if (cb) cb();
        }
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                _stop(event);
                if (answered || Date.now() < deafUntil) return true;
                var p = touch.getLocation();
                if (leave) {
                    if (inside(hits[0], p)) close(function () { GameUtils.backToMainScene(); });
                    else if (inside(hits[1], p) || !inside(pbox, p)) close(null);
                } else {
                    if (inside(hits[0], p)) close(onYes);
                    else if (inside(hits[1], p)) close(onNo);
                }
                return true;
            }
        }), root);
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
            if (this._pipes[i].ax < FBH_BIRD_X + 230) this._removePipe(i);
        }
        this._distSince = 0;

        this._birdY  = 300;
        this._birdVY = FBH_FLAP_V * 0.5;
        this._birdAng = 0;
        this._sinceFlap = 0;
        this._setDizzy(false);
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
        this._countNode.setScale(FBH.T * FBH_COUNT_K * k);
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

        // Hoạt cảnh: xem FBH_OVER_DROP trong Defs. Số trên biển đếm từ 0 trong
        // _stepOver; kỷ lục mới thì ô BEST đếm cùng (kỷ lục cũ nhỏ hơn, hiện nó rồi
        // nhảy lên trông như lỗi), không thì đứng sẵn con số kỷ lục.
        this._overBest = isBest;
        this._overT = 0;
        this._overStage = 0;
        this._overShown = 0;
        this._overCountT = Math.min(FBH_OVER_COUNT_MAX, this._score * FBH_OVER_COUNT_STEP);
        this._overReady = Math.max(FBH_OVER_TAP_T, FBH_OVER_COUNT_AT + this._overCountT + 0.2);
        FBHAssets.setNumber(this._finalNode, 0);
        FBHAssets.setNumber(this._bestNode, isBest ? 0 : this._best);
        this._newBest.setVisible(false);
        this._retry.setVisible(false);

        this._scoreNode.setVisible(false);
        this._overNode.setVisible(true);

        this._overDrop.stopAllActions();
        this._overDrop.setPosition(0, FBH.d(FBH_OVER_DROP));
        this._overDrop.runAction(cc.moveTo(FBH_OVER_DROP_T, cc.p(0, 0)).easing(cc.easeBackOut()));

        // Đung đưa bắt đầu khi cụm sắp chạm chỗ (lúc dây "căng").
        var sw = [cc.delayTime(FBH_OVER_DROP_T * 0.6)];
        for (var i = 0; i < FBH_OVER_SWING.length; i++) {
            sw.push(cc.rotateTo(FBH_OVER_SWING_T, FBH_OVER_SWING[i]).easing(cc.easeSineInOut()));
        }
        this._boardGrp.stopAllActions();
        this._boardGrp.setRotation(0);
        this._boardGrp.runAction(cc.sequence(sw));

        // Lấp lánh lặp trên biển / chữ Game Over từ lúc cụm chạm chỗ (FBH_FX.OVER_TW_*).
        // Toạ độ màn của chỗ đứng CUỐI (con của _overDrop, rơi theo cụm).
        var self = this, gen = ++this._overGen;
        var alive = function () { return self._state === 'over' && self._overGen === gen; };
        var spots = [[FBH_OVER_X - 112, FBH_OVER_TITLE_Y + 14], [FBH_OVER_X + 108, FBH_OVER_TITLE_Y + 10],
                     [FBH_BOARD_X - 118, FBH_BOARD_Y + 22], [FBH_BOARD_X + 120, FBH_BOARD_Y - 20],
                     [FBH_BOARD_X - 60, FBH_BOARD_Y - 38], [FBH_BOARD_X + 70, FBH_BOARD_Y + 30]];
        var pts = [];
        for (var si = 0; si < spots.length; si++) pts.push([FBH.x(spots[si][0]), FBH.y(spots[si][1])]);
        for (var ti = 0; ti < this._overTw.length; ti++) {
            this._fxTwinkle(this._overTw[ti], pts, FBH.T * FBH_FX.TW_K, FBH_FX.OVER_TW_WAIT, alive,
                            FBH_OVER_DROP_T * 0.7 + ti * 0.45);
        }

        FlappyBirdHDSoundEngine.playSwoosh();
    },

    /**
     * Nhịp hoạt cảnh bảng thua chạy bằng update (chứ không bằng hành động cocos)
     * để chạm tua (_onTap) chỉ cần nhảy _overT tới _overReady.
     */
    _stepOver: function (dt) {
        this._overT += dt;
        var t = this._overT;

        var k = this._overCountT > 0 ? (t - FBH_OVER_COUNT_AT) / this._overCountT : (t >= FBH_OVER_COUNT_AT ? 1 : 0);
        var n = Math.floor(this._score * fbhClamp(k, 0, 1));
        if (n !== this._overShown) {
            this._overShown = n;
            FBHAssets.setNumber(this._finalNode, n);
            if (this._overBest) FBHAssets.setNumber(this._bestNode, n);
        }

        if (this._overStage === 0 && k >= 1) {
            this._overStage = 1;
            // Đếm xong: con số nảy một cái (to -> đúng cỡ), kỷ lục mới thì ô BEST nảy cùng.
            var nk = FBH.T * FBH_BOARD_NUM_K;
            var nums = this._overBest ? [this._finalNode, this._bestNode] : [this._finalNode];
            for (var ni = 0; ni < nums.length; ni++) {
                nums[ni].stopAllActions();
                nums[ni].setScale(nk * FBH_FX.NUM_POP_K);
                nums[ni].runAction(cc.scaleTo(FBH_FX.NUM_POP_T, nk).easing(cc.easeBackOut()));
            }
            if (this._overBest) this._stampNewBest();
        }
        if (this._overStage === 1 && t >= this._overReady) {
            this._overStage = 2;
            var r = this._retry;
            r.stopAllActions();
            r.setOpacity(0);
            r.setVisible(true);
            // RepeatForever phải là hành động NGOÀI CÙNG (JSB), nên chạy riêng sau khi hiện xong.
            // Nhấp nháy + thở cùng nhịp (sáng nhất lúc to nhất, FBH_FX.AGAIN_K).
            var rk = FBH.T;
            r.setScale(rk);
            r.runAction(cc.sequence(cc.fadeIn(0.25), cc.callFunc(function () {
                r.runAction(cc.repeatForever(cc.sequence(
                    cc.spawn(cc.fadeTo(0.55, 110), cc.scaleTo(0.55, rk).easing(cc.easeSineInOut())),
                    cc.spawn(cc.fadeTo(0.55, 255), cc.scaleTo(0.55, rk * FBH_FX.AGAIN_K).easing(cc.easeSineInOut())))));
            })));
        }
    },

    /** NEW BEST đóng dấu xuống (to -> đúng cỡ, quá đà chút ít) rồi nhịp nhẹ mãi. */
    _stampNewBest: function () {
        var nb = this._newBest, k = this._newBestK;
        nb.stopAllActions();
        nb.setScale(k * FBH_OVER_NEW_K0);
        nb.setOpacity(0);
        nb.setVisible(true);
        nb.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, k).easing(cc.easeBackOut())),
            cc.callFunc(function () {
                nb.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(0.55, k * 1.06).easing(cc.easeSineInOut()),
                    cc.scaleTo(0.55, k).easing(cc.easeSineInOut()))));
            })));

        // Quầng vàng sau chữ: bừng lên cùng cú đóng dấu rồi sáng nhịp mãi (tới _reset).
        var X = FBH_FX, g = this._nbGlow;
        if (g) {
            g.stopAllActions();
            g.setOpacity(0);
            g.runAction(cc.sequence(cc.fadeTo(0.15, X.NB_GLOW_OP[1]), cc.callFunc(function () {
                g.runAction(cc.repeatForever(cc.sequence(
                    cc.fadeTo(0.8, X.NB_GLOW_OP[0]).easing(cc.easeSineInOut()),
                    cc.fadeTo(0.8, X.NB_GLOW_OP[1]).easing(cc.easeSineInOut()))));
            })));
        }
        // Lấp lánh toé ra từ tâm chữ, một lần.
        var cx = FBH.x(FBH_OVER_NEW_X), cy = FBH.y(FBH_OVER_NEW_Y);
        for (var i = 0; i < this._burst.length; i++) {
            var sp = this._burst[i];
            var a = (i / this._burst.length) * Math.PI * 2 + Math.random() * 0.5;
            var r = FBH.d(X.BURST_R[0] + Math.random() * (X.BURST_R[1] - X.BURST_R[0]));
            sp.stopAllActions();
            sp.setPosition(cx + Math.cos(a) * FBH.d(20), cy + Math.sin(a) * FBH.d(6));
            sp.setScale(0);
            sp.setOpacity(255);
            sp.setRotation(Math.random() * 90);
            sp.runAction(cc.spawn(
                cc.moveBy(X.BURST_T, Math.cos(a) * r * 1.6, Math.sin(a) * r * 0.7).easing(cc.easeSineOut()),
                cc.rotateBy(X.BURST_T, 120),
                cc.sequence(cc.scaleTo(0.14, FBH.T * X.BURST_K).easing(cc.easeSineOut()),
                            cc.delayTime(X.BURST_T - 0.38),
                            cc.scaleTo(0.24, 0).easing(cc.easeSineIn()))));
        }
        FlappyBirdHDSoundEngine.playBest();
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

        // Cột DƯỚI: đầu cột nằm ở mép TRÊN của ảnh, neo mép trên vào đáy khe.
        var bot = new cc.Sprite(FBHAssets.pipeFrame(this._night, false));
        bot.setAnchorPoint(0.5, 1);
        fbhPlace(bot, ax, gapBot);

        // Cột TRÊN: khung riêng đã có đầu cột ở mép DƯỚI (không lật cột dưới như
        // ống cũ — mặt tiki sẽ lộn ngược), neo mép dưới vào nóc khe.
        var top = new cc.Sprite(FBHAssets.pipeFrame(this._night, true));
        top.setAnchorPoint(0.5, 0);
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
        if (this._popFreeze) return;   // LEAVE GAME? đang bung, director chưa dừng
        if (dt > 0.05) dt = 0.05;   // app vừa quay lại từ nền: đừng tua một cú
        this._t += dt;

        if (this._state === 'ready') {
            // Chim bồng bềnh tại chỗ, giữa màn và to hơn một nấc (mockup GET READY).
            // Màn chờ vừa hiện thì chim bay vào từ ngoài mép trái (FBH_FX.BIRD_IN_*,
            // chậm dần về cuối); chạm giữa chừng thì ván bắt đầu ngay tại chỗ đó.
            this._readyT += dt;
            var kin = fbhClamp(this._readyT / FBH_FX.BIRD_IN_T, 0, 1);
            kin = 1 - (1 - kin) * (1 - kin) * (1 - kin);
            this._birdY = FBH_READY_Y + Math.sin(this._t * 5.0) * 7;
            this._birdAng = 0;
            this._birdX = fbhLerp(FBH_FX.BIRD_IN_X, FBH_ART_W / 2, kin);
            this._birdK = FBH_READY_K;
            this._animFlap(dt);
            this._layoutBird();
            return;
        }

        // Vừa chạm chơi: lướt từ giữa màn về cột FBH_BIRD_X và co về cỡ bay. Cột
        // đầu tiên sinh ở mép phải, tới chỗ chim mất ~2 giây, lướt xong từ lâu
        // trước đó (hệ số 7/giây: 95% quãng đường trong ~0.4 giây).
        var ease = Math.min(1, dt * FBH_BIRD_SLIDE);
        this._birdX += (FBH_BIRD_X - this._birdX) * ease;
        this._birdK += (1 - this._birdK) * ease;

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
        if (this._state === 'over') this._stepOver(dt);

        this._stepShake(dt);
        this._layoutBird();
    },

    /** Đất trôi cùng tốc độ với ống — nếu lệch thì mắt đọc ra ngay. */
    _scrollWorld: function (dt) {
        this._groundX -= this._speed * dt;
        while (this._groundX <= -this._baseW) this._groundX += this._baseW;
        for (var i = 0; i < 2; i++) {
            var gx = FBH.x(this._groundX + i * this._baseW);
            this._ground[i].setPositionX(gx);
            this._groundB[i].setPositionX(gx);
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
        FlappyBirdHDSoundEngine.playMusic(this._night);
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

        // Đất đổi cùng nhịp với trời: cặp B (màn kia) mờ dần hiện lên, xong thì gộp
        // về cặp A như hai tấm nền ở trên.
        for (var gi = 0; gi < 2; gi++) {
            this._groundB[gi].stopAllActions();
            this._groundB[gi].setOpacity(0);
            this._groundB[gi].runAction(cc.sequence(
                cc.fadeIn(FBH_FADE_T),
                cc.callFunc(this._mergeGround.bind(this, gi))
            ));
        }
        if (this._dirt) {
            this._dirt.stopAllActions();
            var dc = this._night ? FBH_DIRT2 : FBH_DIRT;
            this._dirt.runAction(cc.tintTo(FBH_FADE_T, dc.r, dc.g, dc.b));
        }

        FlappyBirdHDSoundEngine.playAct2();
    },

    /** Cặp đất B vừa hiện hẳn: dồn về cặp A, B trở lại vô hình (như _bgA/_bgB). */
    _mergeGround: function (i) {
        this._ground[i].setSpriteFrame(FBHAssets.baseFrame(this._night));
        this._groundB[i].setSpriteFrame(FBHAssets.baseFrame(!this._night));
        this._groundB[i].setOpacity(0);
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

        // Góc: ngóc lên sau cú vỗ, giữ FBH_ANG_HOLD giây rồi chúi dần theo vận
        // tốc rơi. Cắm hẳn đầu chỉ khi đã chết. Góc ĐUỔI THEO góc đích chứ không
        // gán thẳng — xem FBH_ANG_RATE_* ở Defs.
        if (this._state === 'dying') {
            this._birdAng = fbhLerp(this._birdAng, FBH_ANG_DEAD, Math.min(1, dt * 9));
        } else {
            var want = FBH_ANG_UP;
            if (this._sinceFlap >= FBH_ANG_HOLD) {
                var k = fbhClamp((-this._birdVY) / FBH_MAX_FALL, 0, 1);
                want = fbhLerp(FBH_ANG_UP, FBH_ANG_DOWN, k);
            }
            var rate = want > this._birdAng ? FBH_ANG_RATE_UP : FBH_ANG_RATE_DN;
            this._birdAng = fbhLerp(this._birdAng, want, Math.min(1, dt * rate));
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
        var bx = this._birdX, by = this._birdY;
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
        if (this._dizzy) {
            // Nằm choáng: khung riêng, gốc ở tâm khung, không xoay, lún vào cỏ như
            // mockup GAME OVER.
            this._bird.setPosition(FBH.x(this._birdX), FBH.y(FBH_GROUND_H + FBH_DIZZY_DY));
            this._bird.setRotation(0);
            this._bird.setScale(FBH.T * FBH_BIRD_K);
            return;
        }
        this._bird.setPosition(FBH.x(this._birdX), FBH.y(this._birdY));
        this._bird.setScale(FBH.T * FBH_BIRD_K * this._birdK);
        // cocos quay THEO CHIỀU KIM ĐỒNG HỒ, còn _birdAng dương nghĩa là ngóc
        // mũi lên — nên phải đảo dấu. Quên chỗ này là chim bay ngửa.
        this._bird.setRotation(-this._birdAng);
    },

    /**
     * Bật / tắt tư thế nằm choáng. Khung choáng có khổ và gốc khác khung bay
     * (gốc giữa khung, không phải tâm thân), nên đổi khung thì đổi luôn anchor.
     * Lúc choáng _animFlap không chạy (state 'waiting' / 'over'), không ai đè khung.
     */
    _setDizzy: function (on) {
        this._dizzy = !!on;
        if (on) {
            this._bird.setSpriteFrame(FBHAssets.dizzyFrame(FBHProfile.bird()));
            this._bird.setAnchorPoint(0.5, 0.5);
        } else {
            this._bird.setSpriteFrame(this._birdFrames[1]);
            this._bird.setAnchorPoint(FBH_BIRD_AX, FBH_BIRD_AY);
        }
        this._layoutBird();
    },

    /**
     * Rung sau cú va: dao động tắt dần (biên độ giảm theo bình phương), dọc lệch
     * pha và nhỏ hơn ngang. Nền chỉ rộng đúng một màn, dời đi là hở mép: cụm thế
     * giới phóng theo đúng biên độ đang dời (k = 1 + 2m/W) nên mép luôn kín.
     */
    _stepShake: function (dt) {
        var cx = FBH.W / 2, cy = FBH.H / 2;
        if (this._shake <= 0) {
            if (this._world.getPositionX() !== cx || this._world.getPositionY() !== cy) {
                this._world.setPosition(cx, cy);
                this._world.setScale(1);
            }
            return;
        }
        this._shake -= dt;
        var left = Math.max(0, this._shake);
        var a = left / FBH_SHAKE_T;
        var m = FBH.d(FBH_SHAKE_AMP) * a * a;
        var w = 2 * Math.PI * FBH_SHAKE_HZ * (FBH_SHAKE_T - left);
        this._world.setScale(1 + 2 * m / FBH.W);
        this._world.setPosition(cx + Math.sin(w) * m, cy + Math.cos(w * 1.3) * m * 0.6);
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
