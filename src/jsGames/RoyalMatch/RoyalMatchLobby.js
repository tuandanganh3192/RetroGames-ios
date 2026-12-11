/**
 * RoyalMatchLobby.js — TRANG BÌA của FARM MATCH: hiên nhà trang trại lúc hoàng hôn,
 * ông nông dân đung đưa ghế bập bênh, chú chó nằm vẫy đuôi, biển tên treo dây, nút
 * PLAY và khay BOOSTERS.
 *
 * ══ SẢNH MẪU C (01/11/2026) ══
 *
 * Anh chọn mẫu C trong bốn mẫu sảnh Codex vẽ: "C, nhớ tách người ra, để làm action
 * lobby sống động, ví dụ ghế đẩu đung đưa,…". Nên cảnh KHÔNG phải một tấm ảnh dán
 * phẳng mà là nền + từng mảnh rời, mỗi mảnh một nhịp riêng:
 *
 *   rm_lobby_bg     nền hiên nhà 9:16 đã xoá người / ghế / chó / UI (940x1672)
 *   rm_lobby_chair  ông + ghế bập bênh — cả khối đung đưa, thanh cong lăn trên sàn
 *   rm_lobby_shadow_chair / _dog  bóng đổ xuống sàn (cắt mảnh ra là mất bóng)
 *   rm_lobby_dog    chó nằm — thở (co giãn dọc quanh mép dưới)
 *   rm_lobby_tail   đuôi chó — vẫy từng chặp quanh gốc, nằm SAU thân chó
 *   rm_lobby_title  biển FARM MATCH treo dây — lắc nhẹ quanh đầu dây
 *   rm_lobby_play   nút PLAY trống — chữ PLAY / LEVEL n viết bằng code
 *   rm_lobby_tray   khay BOOSTERS trống — bốn ô booster dựng bằng code
 *
 *   rm_lobby_steam1/2  làn hơi cà phê bốc từ cốc của ông
 *   rm_lobby_bubble    bong bóng thoại — thỉnh thoảng ông nói một câu về game
 *                      (anh 01/11: "thêm logic thỉnh thoảng bác nông dân nói random
 *                      1 câu liên quan đến game"); thưa thôi, không chạm để nói
 *
 * Đom đóm (rm_fx_dot) và quầng đèn lồng (rm_flash) là hạt hiệu ứng có sẵn của game,
 * vẽ cộng sáng. Hơi cà phê KHÔNG dùng rm_fx_smoke: cộng sáng trắng lên mặt / nền
 * hoàng hôn sáng thì không thấy gì. Không mảnh nào tự vẽ bằng code.
 *
 * ══ GHẾ ĐUNG ĐƯA: CẢ KHỐI LĂN TRÊN THANH CONG ══
 *
 * Đã thử và bị chê hai kiểu, đừng quay lại:
 *  - Xoay quanh "điểm thấp nhất của mảnh" — điểm đó là ĐẾ GIÀY ông (gần người xem
 *    nên thấp hơn trên ảnh), không phải thanh cong: cả ghế xoay quanh chiếc giày,
 *    hai thanh cong nhấc lên hạ xuống. Anh: "ghế đung đưa không thật, cảm giác lơ
 *    lửng trên không".
 *  - Ngả bằng skewX quanh đường sàn: thanh cong đứng im, người bị xô lệch. Anh:
 *    "phần cong tiếp xúc đất thì đứng im, phần người thì cảm giác bị kéo méo".
 * Cách đúng của ghế bập bênh thật: cả khối (ghế + ông) là vật CỨNG, xoay quanh TÂM
 * CUNG của thanh cong (cao R trên sàn, R khớp parabol trên đáy hai thanh cong ≈ 0,29
 * bề ngang ảnh) và đồng thời LĂN ngang đúng R·góc — thanh cong lăn trên sàn chứ
 * không trượt, không xoay quanh một điểm. Bóng đổ nằm trên sàn, trượt theo đúng
 * đoạn lăn đó. Thiếu bóng là mảnh nào cũng như dán nổi (Codex vẽ bóng cho ghế, chó).
 *
 * ══ TOẠ ĐỘ NỀN, KHÔNG PHẢI TOẠ ĐỘ MOCKUP ══
 *
 * Mockup km_lobC.png là 2:3, nền Codex vẽ lại là 9:16 — tức mockup kéo DỌC thêm
 * ~15% (affine SIFT: ngang x0,93, dọc x1,07). Cảnh vật (ghế, chó, đuôi, đèn) phải
 * đứng đúng chỗ trên SÀN của nền nên số trong RM_LOBBY là điểm ảnh NỀN (gốc trên-
 * trái), do tools/km_lobby.py đo trên mockup rồi quy sang. Phần giao diện (PLAY,
 * khay) thì đo theo hộp trên mockup, co theo bề ngang màn (u điểm / px mockup).
 *
 * Nền phủ kín màn theo cạnh dài hơn (máy 20:9 cắt bớt hai bên). Khay neo đáy, PLAY
 * nằm giữa khay và chân ghế; nếu màn thấp quá thì nâng cả nền lên cho chân ghế
 * khỏi chui dưới PLAY.
 *
 * ══ BIỂN TÊN TREO TỪ THANH TRÊN ══
 *
 * Trên mockup hai sợi dây chui dưới thanh xanh. Banner quảng cáo lên xuống làm
 * thanh trên tụt / nhảy, nên dây trong ảnh đã được NỐI DÀI (lặp khúc dây Codex vẽ
 * theo chu kỳ xoắn) — đầu dây luôn khuất dưới thanh dù có banner hay không. Tấm
 * bảng đặt theo nền (treo dưới xà hiên); thanh trên tụt xuống tới bảng thì đẩy bảng
 * xuống theo.
 *
 * ══ BẢN ĐỒ KHÔNG Ở ĐÂY ══
 *
 * Bấm PLAY mới phủ bảng chọn màn (RoyalMatchMap) lên trên. Bảng đó là cc.Layer chứ
 * không phải scene mới — không đổi scene thì không lo xoay màn, không lo mất camera.
 *
 * ══ VÀO SẢNH: CÁC CỤM HIỆN LẦN LƯỢT (anh 05/11: "khi vào sảnh ... chưa có hiệu
 * ứng, action khiến user wow") ══
 *
 * _enterFx(): thanh trên trượt xuống (MENU bung, ví trượt vào từ phải, số xu đếm
 * lên), biển FARM MATCH thả dây xuống rồi nảy + loé sao, PLAY bung, khay trồi lên,
 * bốn ô booster bung so le — trọn ~0,9 s. Sau đó vòng lặp nhẹ: PLAY thở + thỉnh
 * thoảng nảy loé, biển loé sao, huy hiệu ô booster đập nhịp, cánh hướng dương / lá
 * trôi chậm qua hiên. Nhịp ở RM_WOW (Defs). Đóng bảng chọn màn = đổi trang: chạy bản
 * NHẸ (PLAY + bốn ô bung lại).
 *
 * Mọi cú TRƯỢT chạy trên một node con (_signHost > _sign, _topBar, _coinIn,
 * _trayIn) mà _layout không bao giờ đặt chỗ — cc.moveTo của engine CỘNG DỒN
 * (stackable): _layout đặt chỗ giữa lúc trượt là đích lệch đúng quãng còn lại. Nút
 * chỉ đổi CỠ. Vùng bấm đọc chỗ đứng CUỐI nên chạm được ngay từ khung đầu.
 *
 * Bẫy đã tránh: không removeAllChildren() trên scene; phím back bắt ở
 * onKeyReleased; không DrawNode nào (tấm tối sau hộp mua là LayerColor để fade
 * được); mọi chuyển động là cc.Action lặp (RepeatForever nằm NGOÀI CÙNG), không
 * có hàm chạy mỗi khung.
 */

/* global RM_FONT, RM_BOOSTERS, RM_AD_COINS, RM_AD_LIMIT, RMLevels, RMAssets,
          RMProfile, RMSound, RoyalMatchMap, rmOutlineText, rmSetText,
          rmPopText, rmPopSetText, RM_COIN_WIN,
          CasualAds, GameUtils, MyGameAds, rmLeavePopup, RMPop, RM_WOW,
          rmPopIn, rmSparkle, rmTwinkle */

/**
 * Số đo sảnh mẫu C — tools/km_lobby.py in ra (lobC_table.json).
 *
 * Cảnh: x, y là điểm NEO tính bằng điểm ảnh nền (gốc trên-trái, nền 940x1672); w là
 * bề ngang mảnh trên nền; ax, ay là điểm neo trong ảnh (0..1, gốc dưới-trái như
 * cocos). Ghế neo ở điểm chạm sàn của thanh cong (tâm đung đưa), đuôi neo ở gốc
 * đuôi (tâm vẫy). cup: miệng cốc cà phê trong ảnh ghế.
 *
 * title: topY = y đầu dây CŨ (trước khi nối), ext = phần dây nối thêm / cao ảnh,
 * board = mép trên tấm bảng / cao ảnh (đo từ đỉnh ảnh).
 *
 * play / tray: hộp trên mockup (px mockup) + vị trí chuẩn hoá trong hộp (0..1, gốc
 * dưới-trái). txt / sub: tâm dòng PLAY / LEVEL; col: tâm bốn ô; ring: tâm vòng
 * booster; name / price: dòng tên / dòng giá; ...D: đường kính theo bề ngang khay.
 */
var RM_LOBBY = {
    W: 940, H: 1672,
    // say: mũi bong bóng thoại theo toạ độ ảnh ghế — phía trên bên phải mặt ông,
    // cách mặt một quãng (anh 02/11: "cao hơn và xa người hơn 1 chút").
    // R: bán kính cung thanh cong / bề ngang ảnh ghế (tâm đung đưa cao R trên sàn).
    chair: { x: 433.9, y: 1021.0, w: 486.2, ax: 0.5, ay: 0.0281, R: 0.2914,
             cup: [0.4414, 0.6181], say: [0.71, 0.79] },
    dog:   { x: 689.5, y: 1025.0, w: 271.6 },
    tail:  { x: 782.4, y: 980.2,  w: 118.5, ax: 0.16, ay: 0.30 },
    title: { x: 467.4, topY: 172.6, w: 722.8, ext: 0.4114, board: 0.5269 },
    lamp:  [79.9, 379.9],
    // Đom đóm: vạt cỏ tối sau hàng rào bên phải ghế (chỗ mockup có đốm sáng) + hai bụi
    // cây tối ở mép dưới hiên. Đặt trên trời hoàng hôn thì chấm vàng chìm mất.
    flies: [[600, 770], [700, 750], [790, 795], [880, 765], [650, 840], [860, 845],
            [70, 1110], [150, 1190], [880, 1150], [820, 1240]],
    // Bóng đổ: bề ngang theo bề ngang mảnh; dy = tâm bóng cao hơn điểm neo (px nền).
    shadow: { chair: { w: 1.06, dy: 4 }, dog: { w: 1.0, dy: 10 } },
    // Bong bóng: mũi (tip) và lòng chữ (txt: x0, y0, x1, y1) theo ảnh, gốc dưới-trái.
    // Ảnh đã giãn dọc 36% (anh: "Box nói cho cao hơn").
    bubble: { w: 210, tip: [0.0961, 0.0124], txt: [0.07, 0.20, 0.88, 0.86] },
    play:  { w: 639, h: 212, txt: 0.6368, sub: 0.3066, txtW: 275, subW: 180 },
    // Đo lại 02/11 (anh: "booster sảnh giống mockup, chữ đang bị đè"): vòng thật
    // trên mockup 155 px chứ không 173 (số cũ ăn cả bóng), tâm cao hơn — vòng cũ to
    // và thấp nên mép dưới đè lên tên.
    tray:  { w: 1011, h: 356, col: [0.1513, 0.3848, 0.6182, 0.8506], ring: 0.587,
             ringD: 0.154, badge: [0.051, -0.036], badgeD: 0.050, name: 0.300,
             price: 0.170, coinD: 0.0425, coinX: -0.0425, numX: 0.0198 },
    // Bề ngang mockup THẤY ĐƯỢC trên nền 9:16 (940 / 0,9316): u = W / số này.
    MOCK_W: 1009
};

/** Viền chữ xanh lá đậm của nút PLAY (mockup: PLAY trắng, LEVEL vàng, cùng viền). */
var RM_LOBBY_EDGE = cc.color(18, 78, 12);

/**
 * Câu bác nông dân nói ở sảnh. Mỗi câu phải ĐÚNG với game — đã soát:
 *   4 thẳng hàng -> hoả tiễn (quét hàng/cột), vuông 2x2 -> chong chóng (bay tới mục
 *   tiêu), chữ L / T -> TNT, 5 thẳng hàng -> cầu sáng; đổi chỗ hai vật đặc biệt ra
 *   combo; thắng = RM_COIN_WIN xu + RM_COIN_STAR xu mỗi nước thừa; thiếu xu thì hộp
 *   mua mời xem video lấy RM_AD_COINS xu.
 * Tên vật đặc biệt của bản FARM MATCH chưa đặt nên KHÔNG gọi tên, chỉ tả.
 * {L} = màn đang tới, {C} = số xu, {W} = xu một trận thắng. Bốn câu booster ghép từ
 * RM_BOOSTERS (tên + tip) lúc dựng để tên / công dụng luôn khớp Defs.
 */
var RM_FARMER_LINES = [
    "Line up 3 to clear 'em out!",
    'Match 4 in a row and watch it blast!',
    'A square of 4 takes off flying!',
    'L or T shapes pack a big bang!',
    'Match 5 in a row for my best trick!',
    'Swap two specials together for a combo!',
    'Every move counts, partner!',
    'Leftover moves turn into coins!',
    'Each win puts {W} coins in your pocket!',
    'Short on coins? Watch a video!',
    'Level {L} is waiting for you!',
    '{C} coins! Spend \'em wisely.',
    'My pup is rooting for you!',
    'Nothing beats a match at sunset.'
];

var RoyalMatchLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        this._scene = scene;
        return true;
    },

    onEnter: function () {
        this._super();
        /**
         * Vào lại sảnh đã dựng: không dựng lại gì, nhưng PHẢI gắn lại banner.
         *
         * onExit lúc nào cũng detachBanner (gỡ listener + tắt nhịp đập), còn cú
         * attach lại nằm dưới cái return này. Nên một vòng ra-vào để lại layer
         * sống nguyên nhưng điếc: không ai báo chiều cao banner nữa, cũng không
         * ai xin banner hiện lại. Bố cục đứng im ở số cũ, banner về thì đè lên.
         */
        if (this._booted) { this._attachBanner(); return; }
        this._booted = true;

        var size = cc.director.getWinSize();
        this._W = size.width;
        this._H = size.height;
        this._uiFont = RM_FONT;      // Popups.js (_showExitPopup) đọc cờ này
        this._bannerH = 0;
        // iOS dọc: vùng tai thỏ / Dynamic Island (đv thiết kế) -> thanh trên (MENU + ví) + biển tên hạ xuống, vùng st phía
        // trên thanh phủ bằng mái rơm + dây hoa (RMAssets.notchDecor). Android / portal cũ = 0 -> y như cũ.
        this._st = rmSafeTop();

        this._TOPBAR = 58;

        this._leaving = false;
        this._map = null;            // bảng chọn màn đang mở, nếu có

        RMSound.init();
        RMSound.music(0.38);

        this._buildScene();
        this._buildTopBar();
        this._buildSign();
        this._buildPlay();
        this._buildShop();
        this._buildTalk();
        this._buildLeaves();
        this._layout();
        this._refresh();
        this._initInput();
        this._initBackKey();
        this._enterFx(false);

        // Xếp lại một nhát ở khung hình sau. Lúc onEnter chạy, cc.view có thể chưa
        // chốt xong khung nhìn thật (JSB đo lại sau khi surface Android sẵn sàng);
        // xếp lại là rẻ vì tất cả đã dựng xong, chỉ còn setPosition.
        var self = this;
        this.scheduleOnce(function () {
            if (self._leaving) return;
            self._layout();
            // Mở bảng chọn màn ngay nếu người chơi vừa bấm MAP ở popup kết màn.
            // Phải đợi tới đây: bảng đo theo khung nhìn thật, mở sớm hơn _layout()
            // là nó tự căn theo kích thước tạm rồi lệch.
            if (self.__openMapOnEnter) { self.__openMapOnEnter = false; self._openMap(); }
        }, 0);

        cc.log('RM sanh: man cao nhat ' + RMProfile.level() + '/' + RMLevels.max() +
               ', ' + RMProfile.coins() + ' xu');

        // Gắn banner CUỐI CÙNG: attachBanner gọi onHeight ngay trong lúc gắn, mà
        // hàm đó xếp lại bố cục — gắn sớm là gọi vào chỗ chưa dựng xong.
        this._attachBanner();
    },

    /**
     * Sảnh KHÔNG có banner (anh 02/11: "Bỏ banner ở lobby"): tắt banner mà màn chơi
     * để lại rồi xếp như banner cao 0. Cả hai lối vào của onEnter đều qua đây. Màn
     * chơi vẫn tự xin banner của nó (CasualAds.attachBanner trong RoyalMatchGameLayer).
     */
    _attachBanner: function () {
        var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
        if (ads && ads.hideBanner) ads.hideBanner();
        this._applyBannerHeight(0);
    },

    onExit: function () {
        // Gỡ TRƯỚC _super(): sau _super() layer đã rời cây node, mà callback chiều
        // cao còn sống thì nó gọi vào một layer chết.
        CasualAds.detachBanner(this);
        if (this._touchLsn) { cc.eventManager.removeListener(this._touchLsn); this._touchLsn = null; }
        if (this._keyLsn) { cc.eventManager.removeListener(this._keyLsn); this._keyLsn = null; }
        this._super();
    },

    /**
     * Banner neo TRÊN nên thanh trên phải TỤT XUỐNG đúng bằng chiều cao banner,
     * không thì quảng cáo đè lên ví xu. Biển tên đi theo thanh trên (xem _layout).
     *
     * `h` đã là đơn vị thiết kế, đừng chia lại cho cc.view.getScaleY(). Chốt chặn
     * h === this._bannerH là để SDK refresh banner mỗi 30-60 giây không làm sảnh
     * nhảy một cái.
     */
    _applyBannerHeight: function (h) {
        h = h || 0;
        if (!this._booted || this._leaving) return;
        if (h === this._bannerH) return;
        this._bannerH = h;
        this._layout();
        if (this._map) this._map.setBannerH(h);
    },

    // ── cảnh: nền + ông + chó + đèn + đom đóm ──────────────────────────

    /**
     * Mọi thứ thuộc CẢNH nằm trong một node `_stage` có toạ độ = điểm nền x k (gốc
     * dưới-trái của nền). _layout chỉ dời cả khối theo chiều dọc, không đụng từng
     * mảnh — nhịp đung đưa / vẫy đuôi đang chạy không bị giật.
     *
     * Chốt chặn bề ngang > 0 ở RMAssets.loose: texture chưa vào (tải CDN dở, tên
     * sai) thì getContentSize trả 0 và phép chia ra Infinity — setScale(Infinity)
     * đẩy ma trận thành NaN, trên JSB đủ làm hỏng cả lượt vẽ.
     */
    _buildScene: function () {
        var L = RM_LOBBY, W = this._W, H = this._H;
        var k = this._k = Math.max(W / L.W, H / L.H);
        this._u = W / L.MOCK_W;
        this._bgX = (W - L.W * k) / 2;

        var st = this._stage = new cc.Node();
        this.addChild(st, 0);

        var bg = RMAssets.loose('rm_lobby_bg', L.W * k);
        bg.setAnchorPoint(cc.p(0, 0));
        st.addChild(bg, 0);

        // Quầng đèn lồng: chập chờn như ngọn lửa — đổi độ sáng không đều nhịp.
        var lamp = RMAssets.flash(110 * k, cc.color(255, 186, 96));
        if (lamp) {
            lamp.setPosition(this._bgPt(L.lamp[0], L.lamp[1]));
            lamp.setOpacity(170);
            lamp.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.14, 215), cc.fadeTo(0.22, 150), cc.fadeTo(0.10, 200),
                cc.fadeTo(0.35, 165), cc.fadeTo(0.12, 225), cc.fadeTo(0.40, 155))));
            st.addChild(lamp, 1);
        }

        this._buildFlies(st, k);

        // Đuôi SAU chó (gốc đuôi khuất dưới mông), chó, rồi ghế trước cùng: trên
        // mockup đế giày của ông đè lên mép lông chó.
        var tail = this._putPiece(st, 'rm_lobby_tail', L.tail, 2);
        var dog = this._putPiece(st, 'rm_lobby_dog', L.dog, 3);
        this._putShadow(st, 'rm_lobby_shadow_dog', L.dog, L.shadow.dog);
        var chShadow = this._putShadow(st, 'rm_lobby_shadow_chair', L.chair, L.shadow.chair);

        var sine = function (a) { return a.easing(cc.easeSineInOut()); };

        /*
         * Ghế: cây node  roll (đặt ở TÂM CUNG, chỉ lăn ngang) -> rock (chỉ xoay) ->
         * ảnh ghế (neo ở đáy thanh cong, cách tâm cung đúng R về phía dưới). Xoay rock
         * là xoay cả khối quanh tâm cung; roll trượt R·góc(rad) cùng nhịp nên thanh
         * cong lăn trên sàn. cc xoay dương = theo chiều kim đồng hồ = lăn sang phải.
         * Ngả ra sau (ông nhìn sang phải, lưng ghế bên trái) là góc âm, ngả xa hơn
         * chúi tới — nhịp của người đang thả lỏng.
         *
         * Bóng không nằm trong roll: nó phải ở DƯỚI chó (z 1 của _stage), nên chạy
         * một nhịp trượt riêng, cùng thời lượng + cùng easing => khớp từng khung.
         */
        var chair = this._chair = RMAssets.loose('rm_lobby_chair', L.chair.w * k);
        chair.setAnchorPoint(cc.p(L.chair.ax, L.chair.ay));
        var R = L.chair.R * L.chair.w * k;
        var base = this._bgPt(L.chair.x, L.chair.y);
        var roll = new cc.Node(), rock = new cc.Node();
        roll.setPosition(base.x, base.y + R);
        chair.setPosition(0, -R);
        rock.addChild(chair);
        roll.addChild(rock);
        st.addChild(roll, 4);

        var T = 1.6, BACK = -2.8, FWD = 2.0, rad = Math.PI / 180;
        var sp = chShadow.getPosition();
        rock.runAction(cc.repeatForever(cc.sequence(
            sine(cc.rotateTo(T, BACK)), sine(cc.rotateTo(T, FWD)))));
        roll.runAction(cc.repeatForever(cc.sequence(
            sine(cc.moveTo(T, base.x + R * BACK * rad, base.y + R)),
            sine(cc.moveTo(T, base.x + R * FWD * rad, base.y + R)))));
        chShadow.runAction(cc.repeatForever(cc.sequence(
            sine(cc.moveTo(T, sp.x + R * BACK * rad, sp.y)),
            sine(cc.moveTo(T, sp.x + R * FWD * rad, sp.y)))));

        // Chó thở: phồng lên 2,5% theo chiều dọc, neo mép dưới nên bụng không rời sàn.
        var ds = dog.getScale();
        dog.runAction(cc.repeatForever(cc.sequence(
            sine(cc.scaleTo(1.3, ds, ds * 1.025)), sine(cc.scaleTo(1.5, ds, ds)))));

        // Đuôi vẫy từng chặp: ba nhát nhanh rồi nghỉ, không vẫy đều như máy.
        tail.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(0.15, -13), cc.rotateTo(0.15, 9), cc.rotateTo(0.15, -13),
            cc.rotateTo(0.15, 9), cc.rotateTo(0.15, -13), sine(cc.rotateTo(0.3, 0)),
            cc.delayTime(1.6))));

        this._buildSteam(chair);
    },

    /** Điểm nền (gốc trên-trái) -> toạ độ trong _stage. */
    _bgPt: function (x, y) {
        return cc.p(x * this._k, (RM_LOBBY.H - y) * this._k);
    },

    /** Bóng đổ nằm trên sàn dưới mảnh `g` (tâm bóng = điểm neo + dy px nền). */
    _putShadow: function (parent, name, g, o) {
        var sp = RMAssets.loose(name, g.w * o.w * this._k);
        sp.setPosition(this._bgPt(g.x, g.y - o.dy));
        parent.addChild(sp, 1);
        return sp;
    },

    _putPiece: function (parent, name, g, z) {
        var sp = RMAssets.loose(name, g.w * this._k);
        sp.setAnchorPoint(cc.p(typeof g.ax === 'number' ? g.ax : 0.5,
                               typeof g.ay === 'number' ? g.ay : 0));
        sp.setPosition(this._bgPt(g.x, g.y));
        parent.addChild(sp, z);
        return sp;
    },

    /**
     * Đom đóm: mỗi con hai nhịp độc lập — trôi lơ lửng (đi rồi về) và chớp sáng.
     * Hai RepeatForever trên cùng một node là hợp lệ, miễn mỗi cái ở ngoài cùng.
     * Độ dài nhịp lệch nhau theo chỉ số để cả đàn không chớp cùng lúc.
     */
    _buildFlies: function (st, k) {
        var L = RM_LOBBY, sine = function (a) { return a.easing(cc.easeSineInOut()); };
        for (var i = 0; i < L.flies.length; i++) {
            var f = RMAssets.fx('dot', 22 * k, cc.color(255, 232, 110));
            if (!f) continue;
            f.setPosition(this._bgPt(L.flies[i][0], L.flies[i][1]));
            f.setOpacity(0);
            var dx = (i % 2 ? 1 : -1) * (14 + (i * 7) % 18) * k;
            var dy = ((i % 3) - 1) * 12 * k + 8 * k;
            var t = 2.4 + (i * 0.37) % 1.4;
            f.runAction(cc.repeatForever(cc.sequence(
                sine(cc.moveBy(t, dx, dy)), sine(cc.moveBy(t * 0.9, -dx * 0.6, -dy * 1.3)),
                sine(cc.moveBy(t * 0.8, -dx * 0.4, dy * 0.3)))));
            f.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(0.3 + (i * 0.53) % 1.7), cc.fadeTo(0.7, 235),
                cc.delayTime(0.4 + (i * 0.29) % 0.8), cc.fadeTo(0.9, 0))));
            st.addChild(f, 5);
        }
    },

    /**
     * Hơi cà phê: hai làn hơi (Codex vẽ, nền trong suốt) dựng SẴN, mỗi làn lặp vòng
     * bốc lên - tan, lệch pha nhau. Không tạo node mới mỗi vòng (node rời chưa gắn
     * bị JSB nhả giữa chừng). Là con của ảnh ghế nên ngả theo cốc; toạ độ là điểm
     * ẢNH ghế, nên số đo bằng điểm thiết kế phải nhân px (= 1 / hệ số co của ghế).
     */
    _buildSteam: function (chair) {
        var cs = chair.getContentSize(), sc = chair.getScale();
        if (!(cs.width > 0) || !(sc > 0)) return;
        var cx = RM_LOBBY.chair.cup[0] * cs.width, cy = RM_LOBBY.chair.cup[1] * cs.height;
        var px = 1 / sc;                      // 1 điểm thiết kế = px điểm ảnh ghế
        for (var i = 0; i < 2; i++) {
            var p = RMAssets.loose('rm_lobby_steam' + (i + 1), 15 * px);
            p.setAnchorPoint(cc.p(0.5, 0));
            p.setOpacity(0);
            chair.addChild(p, 1);
            this._loopSteam(p, cx + (i ? 3 : -2) * px, cy, px, p.getScale(), i === 1);
        }
    },

    /**
     * Một làn hơi: về miệng cốc - bốc lên, nở ra, tan - nghỉ. Hai làn cùng chu kỳ
     * 4 giây, làn thứ hai nghỉ TRƯỚC khi bốc nên lệch nửa nhịp.
     *
     * Vòng lặp phải chạy NGAY trong khung dựng. Bản đầu đợi một cc.delayTime rồi
     * mới runAction cái vòng đã tạo sẵn: tới lúc đó JSB đã nhả (autorelease) mấy
     * action tạo sẵn kia, callFunc không bao giờ chạy và hơi cà phê không hiện —
     * đo bằng cc.log trên máy (01/11). Cùng họ với bẫy "node chưa gắn qua khung
     * bị JSB nhả".
     */
    _loopSteam: function (p, cx, cy, px, ps, lag) {
        var reset = cc.callFunc(function () {
            p.setPosition(cx, cy);
            p.setOpacity(0);
            p.setScale(ps * 0.7, ps * 0.45);
        });
        var rise = cc.spawn(
            cc.moveBy(2.6, 5 * px, 16 * px),
            cc.sequence(cc.fadeTo(0.7, 225), cc.delayTime(0.7), cc.fadeTo(1.2, 0)),
            cc.scaleTo(2.6, ps * 1.05, ps * 1.1));
        var rest = cc.delayTime(1.4);
        p.runAction(cc.repeatForever(lag ? cc.sequence(reset, rest, rise)
                                         : cc.sequence(reset, rise, rest)));
    },

    // ── thanh trên: nút MENU + ví xu ─────────────────────────────────────

    _buildTopBar: function () {
        this._topBar = new cc.Node();
        this.addChild(this._topBar, 5);

        // Dải nền gradient gốc. RMAssets.bar() cắt ảnh làm hai mảnh để cái nẹp
        // vàng ở mép dưới giữ được bề dày thật — thu cả cột theo tỉ lệ thì nẹp
        // 16 điểm co còn 3, mất hẳn.
        this._topStrip = RMAssets.bar(this._W, this._TOPBAR, false);
        this._topBar.addChild(this._topStrip, 0);
        // iOS tai thỏ (st > 0): mái rơm + dây hoa phủ kín vùng st, mép tua đè nhẹ đỉnh thanh; thêm SAU dải nền (cùng z 0
        // -> vẽ trên dải), MENU / ví z 1 vẫn nằm trên. Android không tạo.
        this._notchDeco = null;
        if (this._st > 0) {
            this._notchDeco = RMAssets.notchDecor(this._W);
            this._topBar.addChild(this._notchDeco, 0);
        }

        // Nút MENU: cùng đường ra với phím back cứng, chỉ là nhìn thấy được. Máy
        // Android đời mới đi bằng cử chỉ vuốt, nhiều người không biết vuốt từ mép
        // là "back" — không có nút này thì họ kẹt trong game.
        this._menuBtn = new cc.Node();
        this._menuBtn.addChild(RMAssets.scale9('rm_quit_btn', 82, 38), 0);
        var ml = rmOutlineText('MENU', 15, cc.color(255, 255, 255), cc.color(96, 18, 18));
        this._menuBtn.addChild(ml, 1);
        this._topBar.addChild(this._menuBtn, 1);
        // App "một game" trên iOS: không được rời game -> ẩn MENU (về danh sách game), _onUp bỏ ô chạm của nó (anh 11/12)
        this._canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (!this._canLeave) this._menuBtn.setVisible(false);

        // Ví xu, mép phải. Mọi mảnh nằm trong _coinIn (đứng ở (0, 0) của ví) để cú
        // trượt vào của _enterFx chạy trên node mà _layout không đặt chỗ.
        this._coinPill = new cc.Node();
        this._coinIn = new cc.Node();
        this._coinPill.addChild(this._coinIn, 0);
        this._coinPanel = RMAssets.scale9('rm_goal_panel', 148, 40);
        this._coinIn.addChild(this._coinPanel, 0);
        this._coinIcon = RMAssets.coin(28);
        if (this._coinIcon) this._coinIn.addChild(this._coinIcon, 2);
        // Chữ TRẮNG TRƠN chìm nghỉm: rm_goal_panel là tấm KEM sáng, trắng trên kem
        // gần như cùng độ sáng nên số xu chỉ còn là một vệt mờ. Dùng chữ có viền —
        // ruột kem, viền nâu sẫm — thì nó nổi trên cả nền sáng lẫn nền tối, không
        // phụ thuộc tấm nền sau này có đổi màu hay không.
        this._coinLbl = rmOutlineText('0', 18,
            cc.color(255, 246, 214), cc.color(92, 50, 12));
        this._coinIn.addChild(this._coinLbl, 2);
        this._topBar.addChild(this._coinPill, 1);
    },

    // ── biển tên ────────────────────────────────────────────────────────

    /**
     * Biển FARM MATCH đã có chữ sẵn trong ảnh (Codex vẽ cùng tấm bảng), neo ở ĐỈNH
     * ảnh — tức đầu dây nối dài, khuất dưới thanh trên — nên xoay quanh neo đó là
     * tấm bảng lắc như treo thật. Biên độ nhỏ (1,3°): dây dài, bảng nặng.
     */
    _buildSign: function () {
        var L = RM_LOBBY;
        var sw = Math.min(L.title.w * this._k, this._W - 36);
        this._sign = RMAssets.loose('rm_lobby_title', sw);
        this._sign.setAnchorPoint(cc.p(0.5, 1));
        var s = this._sign.getContentSize();
        this._signH = s.width > 0 ? s.height * sw / s.width : 0;
        this._signW = sw;
        // _layout đặt chỗ _signHost; biển (con, đứng ở (0, 0)) mới là thứ thả xuống
        // lúc vào sảnh — xem bẫy moveTo cộng dồn ở đầu file.
        this._signHost = new cc.Node();
        this.addChild(this._signHost, 3);
        this._signHost.addChild(this._sign, 0);
        this._sign.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(1.7, 1.3).easing(cc.easeSineInOut()),
            cc.rotateTo(1.7, -1.3).easing(cc.easeSineInOut()))));
    },

    // ── nút PLAY ────────────────────────────────────────────────────────

    /**
     * Tấm PLAY của mẫu C (khung gỗ, lòng xanh, hoa cúc hai bên) để TRỐNG chữ: số
     * màn đổi theo người chơi nên chữ phải là chữ thật. Cỡ chữ lấy theo bề ngang
     * dòng chữ trên mockup (PLAY 275 px, LEVEL 1 180 px) chứ không đoán cỡ font —
     * font khác máy đo ra khác.
     */
    _buildPlay: function () {
        var L = RM_LOBBY, u = this._u;
        this._playBtn = new cc.Node();
        this.addChild(this._playBtn, 6);

        this._playW = L.play.w * u;
        this._playH = L.play.h * u;
        // _playBtn: bung + thở (đổi CỠ); _playIn: cú nảy thỉnh thoảng (dời chỗ) — tách
        // hai node để hai nhịp không giành nhau một thuộc tính.
        this._playIn = new cc.Node();
        this._playBtn.addChild(this._playIn, 0);
        var face = RMAssets.loose('rm_lobby_play', this._playW);
        this._playIn.addChild(face, 0);

        this._playLbl = rmPopText('PLAY', 60, cc.color(255, 255, 255), RM_LOBBY_EDGE, 3.5);
        rmPopSetText(this._playLbl, 'PLAY', L.play.txtW * u);
        this._playLbl.setPosition(0, (L.play.txt - 0.5) * this._playH);
        this._playIn.addChild(this._playLbl, 2);

        this._playSub = rmPopText('LEVEL 1', 26, cc.color(255, 228, 40), RM_LOBBY_EDGE, 2.2);
        this._playSub.setPosition(0, (L.play.sub - 0.5) * this._playH);
        this._playIn.addChild(this._playSub, 2);
        // Nhịp thở (1 <-> 1,05): _breathe(), bật sau cú bung của _enterFx.
    },

    // ── khay booster ────────────────────────────────────────────────────

    /**
     * Khay BOOSTERS (nhãn đã in sẵn trong ảnh) + bốn ô: vòng xanh viền gỗ
     * (rm_pop_ring — cùng vòng của hộp mua), ảnh booster, huy hiệu đỏ đếm số, tên,
     * giá. Mọi vị trí chuẩn hoá theo khay trên mockup nên chỉ cần bề ngang khay.
     *
     * Huy hiệu: có đồ thì ghi SỐ trên đĩa đỏ, hết đồ thì hiện DẤU CỘNG xanh (rm_plus
     * tự nó đã là nút tròn, nên tắt đĩa đỏ đi cho khỏi thò vành). Con số 0 nói "cái
     * này rỗng"; dấu cộng nói "bấm vào để lấy thêm".
     *
     * Giá ghi luôn dưới mỗi ô — ở SẢNH bấm ô nào cũng ra hộp mua (sảnh không có
     * chỗ nào DÙNG đồ), nên giá là thông tin người chơi cần trước khi bấm.
     */
    _buildShop: function () {
        var T = RM_LOBBY.tray, u = this._u;
        var TW = this._trayW = T.w * u, TH = this._trayH = T.h * u;
        this._tray = new cc.Node();
        this.addChild(this._tray, 6);
        // Mọi thứ của khay nằm trong _trayIn (đứng ở (0, 0) của khay): _enterFx cho
        // _trayIn trồi lên, _layout chỉ đặt chỗ _tray. Vùng bấm ô (hx, hy) tính từ chỗ
        // ô trong khay — không đổi khi _trayIn đang trượt.
        this._trayIn = new cc.Node();
        this._tray.addChild(this._trayIn, 0);
        this._trayIn.addChild(RMAssets.loose('rm_lobby_tray', TW), 0);

        var D = T.ringD * TW, gap = (T.col[1] - T.col[0]) * TW;
        this._cellW = gap;
        this._shopBtns = [];
        for (var i = 0; i < RM_BOOSTERS.length && i < T.col.length; i++) {
            var def = RM_BOOSTERS[i];
            var x = (T.col[i] - 0.5) * TW;

            var host = new cc.Node();
            host.setPosition(x, (T.ring - 0.5) * TH);
            host.addChild(RMAssets.loose('rm_pop_ring', D), 0);
            var icon = RMAssets.boosterIcon(def.id, D * 0.68);
            if (icon) host.addChild(icon, 1);

            var badge = new cc.Node();
            badge.setPosition(T.badge[0] * TW, T.badge[1] * TW);
            var bd = RMAssets.loose('rm_btn_red', T.badgeD * TW);
            if (bd) badge.addChild(bd, 0);
            var cnt = rmTTF('0', 15);
            cnt.setColor(cc.color(255, 255, 255));
            cnt.setPosition(0, 1);
            badge.addChild(cnt, 1);
            var plus = RMAssets.plus(T.badgeD * TW + 2);
            if (plus) badge.addChild(plus, 2);
            host.addChild(badge, 2);
            this._trayIn.addChild(host, 2);

            // Tên RM_BOOSTERS[].name, bỏ chấm than, viết hoa; đo rồi thu cho khỏi
            // thò sang ô bên cạnh (font khác máy đo ra khác).
            var nm = rmTTF(def.name.replace('!', '').toUpperCase(), 15);
            nm.setColor(cc.color(86, 42, 8));
            nm.setPosition(x, (T.name - 0.5) * TH);
            var ns = nm.getContentSize();
            if (ns.width > gap - 10 && ns.width > 0) nm.setScale((gap - 10) / ns.width);
            this._trayIn.addChild(nm, 2);

            // Hàng giá: đồng xu thật + con số, không phải chữ "250 coins".
            var price = new cc.Node();
            price.setPosition(x, (T.price - 0.5) * TH);
            var pc = RMAssets.coin(T.coinD * TW);
            if (pc) { pc.setPosition(T.coinX * TW, 0); price.addChild(pc, 0); }
            var pl = rmTTF(String(def.cost), 19);
            pl.setPosition(T.numX * TW + 4, 0);
            price.addChild(pl, 1);
            this._trayIn.addChild(price, 2);

            this._shopBtns.push({ id: def.id, cost: def.cost, host: host,
                                  cnt: cnt, plus: plus, bd: bd, badge: badge, name: nm,
                                  price: price, priceLbl: pl });
        }
    },

    // ── bác nông dân nói ────────────────────────────────────────────────

    /**
     * Bong bóng thoại dựng SẴN một lần (ảnh Codex + một LabelTTF xuống dòng), gốc
     * node = MŨI bong bóng nên bật ra từ miệng ông (scale từ mũi). Nhịp hẹn bằng
     * cc.Action trên một node riêng (_talkClock): node.schedule với hàm vô danh không
     * chạy trên JSB, còn setTimeout thì sống dai hơn layer.
     */
    _buildTalk: function () {
        var B = RM_LOBBY.bubble;
        var bw = B.w * this._W / 500;
        var bub = this._bubble = new cc.Node();
        bub.setCascadeOpacityEnabled(true);
        bub.setVisible(false);
        this.addChild(bub, 4);

        var art = RMAssets.loose('rm_lobby_bubble', bw);
        art.setAnchorPoint(cc.p(B.tip[0], B.tip[1]));
        bub.addChild(art, 0);
        var as = art.getContentSize();
        var bh = as.width > 0 ? as.height * bw / as.width : bw * 0.44;

        var tw = (B.txt[2] - B.txt[0]) * bw;
        this._talkBox = { w: tw, h: (B.txt[3] - B.txt[1]) * bh };
        this._talkLbl = rmTTF('',  17, cc.size(tw, 0),
                                        cc.TEXT_ALIGNMENT_CENTER);
        this._talkLbl.setColor(cc.color(92, 52, 12));
        this._talkLbl.setPosition(((B.txt[0] + B.txt[2]) / 2 - B.tip[0]) * bw,
                                  ((B.txt[1] + B.txt[3]) / 2 - B.tip[1]) * bh);
        bub.addChild(this._talkLbl, 1);

        this._talkLines = RM_FARMER_LINES.slice(0);
        for (var i = 0; i < RM_BOOSTERS.length; i++) {
            var d = RM_BOOSTERS[i];
            if (d.tip) this._talkLines.push(d.name.replace('!', '').toUpperCase() + ': ' + d.tip);
        }
        this._talkLast = -1;
        this._talkClock = new cc.Node();
        this.addChild(this._talkClock);
        this._queueTalk(5);
    },

    _queueTalk: function (t) {
        var self = this;
        this._talkClock.stopAllActions();
        this._talkClock.runAction(cc.sequence(cc.delayTime(t),
            cc.callFunc(function () { self._say(); })));
    },

    /** Mũi bong bóng trên màn: điểm `say` trong ảnh ghế (tính như ghế đứng thẳng). */
    _talkPoint: function () {
        var L = RM_LOBBY, c = this._chair, st = this._stage.getPosition();
        var cs = c.getContentSize(), sc = c.getScale();
        var a = this._bgPt(L.chair.x, L.chair.y);
        return cc.p(st.x + a.x + (L.chair.say[0] - L.chair.ax) * cs.width * sc,
                    st.y + a.y + (L.chair.say[1] - L.chair.ay) * cs.height * sc);
    },

    /** Nói một câu ngẫu nhiên (không lặp câu vừa nói), rồi hẹn câu sau 20-32 giây
     *  (anh: "cho tần suất nói ít thôi, ko cho touch để nói"). */
    _say: function () {
        if (this._leaving) return;
        if (this._map || this._rmLeave || (this._popup && this._popup.isVisible())) {
            this._queueTalk(4);
            return;
        }
        var n = this._talkLines.length, i = Math.floor(Math.random() * n);
        if (i === this._talkLast) i = (i + 1) % n;
        this._talkLast = i;
        var line = this._talkLines[i]
            .replace('{L}', String(RMProfile.level()))
            .replace('{C}', String(RMProfile.coins()))
            .replace('{W}', String(RM_COIN_WIN));
        var lb = this._talkLbl;
        lb.setString(line);
        lb.setScale(1);
        var ls = lb.getContentSize();
        if (ls.height > this._talkBox.h && ls.height > 0) lb.setScale(this._talkBox.h / ls.height);

        var bub = this._bubble;
        bub.stopAllActions();
        bub.setPosition(this._talkPoint());
        bub.setOpacity(255);
        bub.setScale(0.2);
        bub.setVisible(true);
        bub.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.06), cc.scaleTo(0.10, 1.0), cc.delayTime(6.5),
            cc.fadeOut(0.3), cc.hide()));
        this._queueTalk(24 + Math.random() * 12);
    },

    // ── vào sảnh: các cụm hiện lần lượt + vòng lặp nhẹ (anh 05/11 "wow") ──

    /**
     * Hoạt cảnh VÀO SẢNH. `light` = bản nhẹ khi đóng bảng chọn màn (đổi trang): chỉ
     * PLAY + bốn ô booster bung lại, thanh trên / biển / khay đã ở đó rồi.
     *
     * Toạ độ CUỐI không đổi: thứ trượt là node con mà _layout không đặt chỗ (_topBar,
     * _coinIn, _sign trong _signHost, _trayIn), thứ bung chỉ đổi cỡ (rmPopIn). Không
     * cụm nào chặn chạm — vùng bấm đo theo chỗ cuối (_onUp, hx / hy của ô).
     *
     * Vòng lặp (thở, loé, đập nhịp) bật bằng callFunc khi cụm đã vào chỗ: repeatForever
     * phải là action ngoài cùng của node. Mỗi vòng sống trên node riêng, dựng lại thì
     * stopAllActions node đó trước nên không chồng vòng.
     */
    _enterFx: function (light) {
        var F = RM_WOW, self = this, i;
        var out = function (a) { return a.easing(cc.easeBackOut()); };

        if (!light) {
            // Thanh trên (MENU + ví) trượt từ trên xuống; MENU bung; ví trượt vào từ
            // mép phải, số xu đếm từ 0.
            var bar = this._topBar;
            bar.stopAllActions();
            bar.setPosition(0, this._TOPBAR + this._st + 16);
            bar.runAction(cc.sequence(cc.delayTime(F.barAt), out(cc.moveTo(F.barT, cc.p(0, 0)))));
            rmPopIn(this._menuBtn, F.menuAt, 1);
            var ci = this._coinIn, pw = Math.min(148, this._W * 0.34);
            ci.stopAllActions();
            ci.setPosition(pw + 30, 0);
            ci.runAction(cc.sequence(cc.delayTime(F.pillAt), out(cc.moveTo(F.pillT, cc.p(0, 0)))));
            this._countCoins(0, F.countAt);

            // Biển FARM MATCH thả dây từ cao xuống, nảy như treo thật, rồi loé sao.
            var sg = this._sign;
            sg.stopAllActions();
            sg.setRotation(0);
            sg.setPosition(0, F.signUp * this._signH);
            sg.runAction(cc.sequence(cc.delayTime(F.signAt), out(cc.moveTo(F.signT, cc.p(0, 0))),
                cc.callFunc(function () { self._signLanded(); })));

            // Khay BOOSTERS trồi lên từ đáy.
            var ti = this._trayIn;
            ti.stopAllActions();
            ti.setPosition(0, -(this._trayH + 40));
            ti.runAction(cc.sequence(cc.delayTime(F.trayAt), out(cc.moveTo(F.trayT, cc.p(0, 0)))));
        }

        // PLAY bung rồi thở; bốn ô booster bung so le, xong thì huy hiệu đập nhịp.
        var t0 = light ? 0.02 : F.playAt;
        rmPopIn(this._playBtn, t0, 1, function () { self._breathe(); });
        var c0 = light ? 0.10 : F.cellAt;
        for (i = 0; i < this._shopBtns.length; i++) {
            rmPopIn(this._shopBtns[i].host, c0 + i * F.cellGap, 1);
            this._badgeLoop(this._shopBtns[i].badge, c0 + 0.4 + i * 0.35);
        }

        // PLAY thỉnh thoảng nảy + loé sao (đồng hồ riêng, không đụng nhịp thở).
        if (!this._glintClock) {
            this._glintClock = new cc.Node();
            this.addChild(this._glintClock);
        }
        this._glintClock.stopAllActions();
        this._glintClock.runAction(cc.sequence(cc.delayTime(F.glintAt), cc.callFunc(function (n) {
            n.runAction(cc.repeatForever(cc.sequence(
                cc.callFunc(function () { self._playGlint(); }), cc.delayTime(F.glintEvery))));
        })));
    },

    /** PLAY thở 1 <-> RM_WOW.breatheK. Gọi sau cú bung (rmPopIn đã dừng mọi action cũ). */
    _breathe: function () {
        var T = RM_WOW.breathe, K = RM_WOW.breatheK;
        this._playBtn.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(T, K).easing(cc.easeSineInOut()),
            cc.scaleTo(T, 1.0).easing(cc.easeSineInOut()))));
    },

    /**
     * Một nhịp "để ý tôi" của PLAY: lòng nút (_playIn) nảy lên 7 rồi rơi về đúng 0 —
     * hai moveBy ngược dấu nên cộng dồn bao nhiêu cũng về chỗ — kèm hai ngôi sao loé
     * ở mép lòng xanh. Không chạy khi bảng chọn màn / hộp thoại đang che.
     */
    _playGlint: function () {
        if (this._leaving || this._map || this._rmLeave ||
            (this._popup && this._popup.isVisible())) return;
        this._playIn.runAction(cc.sequence(
            cc.moveBy(0.12, cc.p(0, 7)).easing(cc.easeSineOut()),
            cc.moveBy(0.18, cc.p(0, -7)).easing(cc.easeSineIn())));
        var w = this._playW, h = this._playH;
        rmSparkle(this._playIn, -0.30 * w, 0.20 * h, 34, 0.05, 5, cc.color(255, 255, 230));
        rmSparkle(this._playIn, 0.27 * w, -0.16 * h, 26, 0.22, 5, cc.color(255, 255, 230));
    },

    /**
     * Huy hiệu số / dấu cộng của ô booster đập nhịp ("chấm đỏ thông báo"). Mỗi ô lệch
     * nhịp (bắt đầu `first`) cho bốn chấm không đập cùng lúc như máy.
     */
    _badgeLoop: function (badge, first) {
        var E = RM_WOW.badgeEvery;
        badge.stopAllActions();
        badge.setScale(1);
        badge.runAction(cc.sequence(cc.delayTime(first), cc.callFunc(function (n) {
            n.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(0.10, 1.28).easing(cc.easeSineOut()),
                cc.scaleTo(0.16, 1.0).easing(cc.easeSineIn()),
                cc.delayTime(E))));
        })));
    },

    /**
     * Biển vừa thả xuống: quầng ấm loé qua mặt chữ + chùm sao rải trên tấm bảng, rồi
     * bật lại nhịp lắc treo dây và một ngôi sao loé thưa trên biển.
     * Mặt bảng (phần dưới dây): từ RM_LOBBY.title.board tới đáy ảnh, đo từ đỉnh ảnh.
     */
    _signLanded: function () {
        var L = RM_LOBBY, sh = this._signH, sw = this._signW, host = this._signHost;
        var by = -(L.title.board + (1 - L.title.board) * 0.5) * sh;    // tâm tấm bảng
        var bh = (1 - L.title.board) * sh;
        var gl = RMAssets.fx2('glow', sw * 0.8);
        if (gl) {
            var gs = gl.getScale();
            gl.setColor(cc.color(255, 236, 170));
            gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            gl.setPosition(0, by);
            gl.setScale(gs * 0.5, gs * 0.22);
            gl.setOpacity(200);
            host.addChild(gl, 1);
            gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, gs * 1.1, gs * 0.4), cc.fadeOut(0.35)), cc.removeSelf()));
        }
        for (var i = 0; i < 6; i++) {
            rmSparkle(host, (Math.random() - 0.5) * sw * 0.80, by + (Math.random() - 0.5) * bh * 0.7,
                      24 + Math.random() * 14, i * 0.06, 2);
        }
        this._sign.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(1.7, 1.3).easing(cc.easeSineInOut()),
            cc.rotateTo(1.7, -1.3).easing(cc.easeSineInOut()))));
        var self = this;
        host.runAction(cc.repeatForever(cc.sequence(cc.delayTime(RM_WOW.signEvery), cc.callFunc(function () {
            if (self._map || self._rmLeave) return;
            rmSparkle(host, (Math.random() - 0.5) * sw * 0.7, by + (Math.random() - 0.5) * bh * 0.5, 30, 0, 2);
        }))));
    },

    /**
     * Số xu ở ví đếm từ `from` lên số thật sau `at` giây (RM_WOW.countN nấc). Chạy trên
     * chính cụm chữ — _refresh dừng nó rồi ghi số thật, nên mua đồ giữa chừng không bị
     * nấc đếm sau ghi đè.
     */
    _countCoins: function (from, at) {
        var F = RM_WOW, lb = this._coinLbl, to = RMProfile.coins(), steps = [cc.delayTime(at)], k;
        lb.stopAllActions();
        if (to === from) { rmSetText(lb, String(to)); return; }
        rmSetText(lb, String(from));
        for (k = 1; k <= F.countN; k++) {
            steps.push(cc.delayTime(F.countT / F.countN));
            steps.push(cc.callFunc((function (v) {
                return function () { rmSetText(lb, String(v)); };
            })(Math.round(from + (to - from) * k / F.countN))));
        }
        lb.runAction(cc.sequence(steps));
    },

    /**
     * Cánh hướng dương / lá trôi chậm qua hiên (mảnh 'petal' / 'leaf' sẵn trong tờ
     * rm_b2_fx — cùng mảnh mưa mừng thắng). Dựng SẴN RM_WOW.leaves mảnh, mỗi mảnh một
     * vòng lặp: chọn chỗ xuất phát ngẫu nhiên trên cao - lượn xuống chéo + xoay - mờ
     * dần - nghỉ. Nằm trên cảnh (z 2), dưới biển / thanh / nút.
     */
    _buildLeaves: function () {
        for (var i = 0; i < RM_WOW.leaves; i++) {
            var lf = RMAssets.fx2(i % 2 ? 'leaf' : 'petal', 15 + (i % 3) * 3);
            if (!lf) return;
            lf.setOpacity(0);
            this.addChild(lf, 2);
            lf.runAction(cc.sequence(cc.delayTime(0.8 + i * 1.7), cc.callFunc(this._leafLoop(i))));
        }
    },

    /**
     * Vòng trôi của mảnh thứ i. Action dựng NGAY trong callFunc lúc runAction: action
     * tạo sẵn rồi để qua vài giây mới chạy thì JSB đã nhả (chết câm, như hơi cà phê 01/11).
     */
    _leafLoop: function (i) {
        var W = this._W, H = this._H, T = 6.5 + i * 1.3, dir = (i % 2 ? -1 : 1), rest = 1.5 + i * 0.9;
        return function (nd) {
            nd.runAction(cc.repeatForever(cc.sequence(
                cc.callFunc(function (m) {
                    m.setPosition(W * (0.1 + Math.random() * 0.8), H * (0.62 + Math.random() * 0.14));
                    m.setRotation(Math.random() * 360);
                    m.setOpacity(0);
                }),
                cc.spawn(cc.moveBy(T, cc.p(dir * W * 0.22, -H * 0.30)).easing(cc.easeSineInOut()),
                         cc.rotateBy(T, dir * 260),
                         cc.sequence(cc.fadeTo(1.2, 205), cc.delayTime(T - 2.6), cc.fadeTo(1.4, 0))),
                cc.delayTime(rest))));
        };
    },

    // ── bố cục ──────────────────────────────────────────────────────────

    /**
     * Một hàm xếp DUY NHẤT cho cả sảnh, gọi lại mỗi lần banner đổi chiều cao.
     *
     * Đo ngược từ đáy lên: khay neo đáy (cách mép 24, máy 9:16 nền đặt khay ở ~40
     * nhưng mép sàn dưới khay trông như khay lơ lửng), PLAY giữa khay và chân ghế.
     * Nền không dời trừ khi màn thấp quá: khi đó nâng nền để chân ghế cao hơn đỉnh
     * PLAY - 12 (trên mockup PLAY cũng che chân ghế một chút).
     */
    _layout: function () {
        var L = RM_LOBBY, W = this._W, H = this._H, k = this._k;
        var top = H - this._bannerH - this._st;     // iOS: trừ tai thỏ (st = 0 -> y như cũ)

        // ── thanh trên ──
        // Gốc toạ độ của bar() là MÉP DƯỚI thanh (nẹp vàng nằm ngay dưới đó).
        this._topStrip.setPosition(W / 2, top - this._TOPBAR);
        if (this._notchDeco) this._notchDeco.setPosition(W / 2, top);     // gốc dải = mép trên thanh
        var barMid = top - this._TOPBAR / 2, barBot = top - this._TOPBAR;
        this._menuBtn.setPosition(55, barMid);

        var pw = Math.min(148, W * 0.34);
        // resize9 chứ KHÔNG setContentSize: setContentSize bỏ qua hệ số thu đều
        // của scale9 nên viên nhộng lại méo về kiểu cũ.
        RMAssets.resize9(this._coinPanel, pw, 40);
        this._coinPill.setPosition(W - 14 - pw / 2, barMid);
        if (this._coinIcon) this._coinIcon.setPosition(-pw / 2 + 20, 0);
        this._coinLbl.setPosition(12, 0);

        // ── khay, neo đáy ──
        var TH = this._trayH, PH = this._playH;
        var trayCy = 24 + TH / 2, trayTop = trayCy + TH / 2;
        this._tray.setPosition(W / 2, trayCy);

        // ── nền: căn giữa theo chiều dọc, nâng lên nếu chân ghế chui dưới PLAY ──
        var chairUp = (L.H - L.chair.y) * k;
        var b = Math.max((H - L.H * k) / 2, trayTop + 4 + PH - 12 - chairUp);
        b = Math.min(0, Math.max(H - L.H * k, b));
        this._stage.setPosition(this._bgX, b);
        var chairY = b + chairUp;

        // ── PLAY giữa khay và chân ghế ──
        var py = Math.max((trayTop + chairY) / 2, trayTop + 4 + PH / 2);
        this._playBtn.setPosition(W / 2, py);

        // ── biển tên: treo dưới xà hiên, nhưng không bao giờ chui lên thanh trên ──
        var sH = this._signH;
        var spTop = b + (L.H - L.title.topY) * k + L.title.ext * sH;
        var boardTop = spTop - L.title.board * sH, lim = barBot - 16;
        if (boardTop > lim) spTop -= boardTop - lim;
        this._signHost.setPosition(this._bgX + L.title.x * k, spTop);

        // Toạ độ màn của từng ô booster cho vùng bấm (ô là con của khay).
        for (var i = 0; i < this._shopBtns.length; i++) {
            var bt = this._shopBtns[i], hp = bt.host.getPosition();
            bt.hx = W / 2 + hp.x;
            bt.hy = trayCy + hp.y;
        }
    },

    // ── cập nhật số ─────────────────────────────────────────────────────

    _refresh: function () {
        var coins = RMProfile.coins();
        // Số xu đang đếm lên (_countCoins) thì dừng hẳn rồi ghi số thật, không thì
        // nấc đếm kế tiếp ghi đè lại con số cũ.
        this._coinLbl.stopAllActions();
        rmSetText(this._coinLbl, String(coins));

        rmPopSetText(this._playSub, 'LEVEL ' + RMProfile.level(),
                     RM_LOBBY.play.subW * this._u * 1.4);

        for (var i = 0; i < this._shopBtns.length; i++) {
            var b = this._shopBtns[i];
            var have = RMProfile.boosterCount(b.id);
            b.cnt.setString(String(have));
            b.cnt.setVisible(have > 0);
            // Đổi HẲN huy hiệu, không chồng: nút cộng xanh thay chỗ đĩa đỏ.
            if (b.plus) b.plus.setVisible(have <= 0);
            if (b.bd)   b.bd.setVisible(have > 0);
            // Nâu đậm = mua được, đỏ = chưa đủ tiền. Chữ trên nền KEM thì phải
            // TỐI — vàng kem trên kem từng làm con số 250 mất hẳn.
            b.priceLbl.setColor(coins >= b.cost ? cc.color(90, 48, 10)
                                                : cc.color(190, 52, 42));
        }
    },

    // ── đầu vào ─────────────────────────────────────────────────────────

    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !self._leaving && !self._map; },
            onTouchEnded: function (t) { self._onUp(t.getLocation()); }
        });
        cc.eventManager.addListener(this._touchLsn, this);
    },

    _hitRect: function (loc, x, y, w, h) {
        return Math.abs(loc.x - x) <= w / 2 && Math.abs(loc.y - y) <= h / 2;
    },

    _onUp: function (loc) {
        if (this._leaving || this._map) return;

        // Hộp thoại nằm trên cùng nên nó được ngó TRƯỚC. Chạm rơi vào tấm mờ mà
        // trượt cả hai nút thì vẫn bị nuốt: không nuốt thì cú đó chui xuống dưới,
        // bấm trúng ô booster đang bị hộp che và mở đè một hộp nữa.
        if (this._popupTap(loc)) return;

        var mp = this._menuBtn.getPosition();
        if (this._canLeave && this._hitRect(loc, mp.x, mp.y, 90, 44)) {
            RMSound.playClick();
            rmLeavePopup(this);
            return;
        }

        // Vùng bấm PLAY: lòng xanh của tấm (bỏ hai chùm hoa hai bên).
        var pp = this._playBtn.getPosition();
        if (this._hitRect(loc, pp.x, pp.y, this._playW * 0.84, this._playH * 0.86)) {
            RMSound.playClick();
            this._openMap();
            return;
        }

        for (var i = 0; i < this._shopBtns.length; i++) {
            var b = this._shopBtns[i];
            // Cả cột ô: vòng + tên + giá (tâm hạ xuống 18 cho phủ dòng giá).
            if (!this._hitRect(loc, b.hx, b.hy - 18, this._cellW - 4,
                               RM_LOBBY.tray.ringD * this._trayW + 64)) continue;
            RMSound.playClick();
            this._askBuy(b);
            return;
        }
    },

    // ── hộp thoại mua đồ ────────────────────────────────────────────────

    /**
     * ══ VÌ SAO BẤM MỘT CÁI KHÔNG ĐƯỢC TRỪ TIỀN NGAY ══
     *
     * Bản trước bấm vào ô booster là trừ 900 xu tức thì, không hỏi gì. Chín trăm
     * xu là bốn mươi lăm màn thắng gọn; trượt tay một cái mất sạch mà không có
     * đường lui. Còn khi không đủ tiền thì nó chỉ kêu một tiếng "không được" —
     * người chơi không biết mình thiếu bao nhiêu, cũng không biết có cách nào
     * khác để lấy.
     *
     * Giờ mỗi lần bấm đều đi qua một hộp thoại, và hộp đó tự chọn nội dung theo
     * TÌNH TRẠNG chứ không phải theo cái nút:
     *   đủ xu            -> "BUY" / "CANCEL"
     *   thiếu xu, còn lượt-> "WATCH AD" / "NO THANKS"
     *   thiếu xu, hết lượt-> chỉ "OK", nói thẳng là hết lượt hôm nay
     */
    _askBuy: function (b) {
        var self = this;
        var def = RMProfile.boosterDef(b.id);
        var name = def ? def.name.replace('!', '') : b.id;
        var coins = RMProfile.coins();

        if (coins >= b.cost) {
            this._showPopup('BUY ' + name.toUpperCase(),
                'Spend ' + b.cost + ' coins?',
                'BUY', function () { self._doBuy(b); },
                'CANCEL', null, { art: b.id, cost: b.cost });
            return;
        }

        var left = RMProfile.adLeft(b.id);
        if (left > 0 && this._adReady()) {
            this._showPopup('NEED COINS',
                'Watch an ad for ' + RM_AD_COINS + ' coins  (' + left + ' left today)',
                'WATCH AD', function () { self._watchAdFor(b); },
                'NO THANKS', null, { art: 'coins', mainIcon: 'video' });
            return;
        }

        // Hết lượt xem thì nói ĐÚNG lý do. Câu "not enough coins" ở đây là nói dối
        // một nửa: thiếu xu thì đúng, nhưng thứ người chơi vừa mất là lượt xem.
        RMSound.playDenied();
        this._showPopup(left > 0 ? 'NO ADS' : 'NO ADS LEFT',
            left > 0 ? 'No video available right now'
                     : 'You have used all ' + RM_AD_LIMIT +
                       ' ad rewards for this item today',
            'OK', null, '', null);
    },

    _doBuy: function (b) {
        if (!RMProfile.buyBooster(b.id)) { RMSound.playDenied(); return; }
        RMSound.playCoin();
        // Ô vừa mua nảy một cái: mua xong mà số chỉ lặng lẽ +1 thì trên màn 500
        // điểm gần như không nhận ra là đã trừ tiền.
        // stopAllActions + setScale(1) cũng cứu ô đang bung dở (rmPopIn để cỡ 0 lúc chờ).
        b.host.stopAllActions();
        b.host.setScale(1);
        b.host.runAction(cc.sequence(
            cc.scaleTo(0.07, 1.18), cc.scaleTo(0.10, 1.0)));
        cc.log('RM sanh: mua booster ' + b.id + ' (-' + b.cost + ' xu), con ' +
               RMProfile.coins());
        this._refresh();
    },

    /** Có quảng cáo thưởng sẵn không. */
    _adReady: function () {
        var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
        return !!(ads && ads.isRewardedForRewardReady());
    },

    /**
     * Xem quảng cáo lấy xu rồi mua luôn.
     *
     * Ghi lượt TRƯỚC khi mở (RMProfile.adUse trả false là đã hết trần, thoát
     * ngay): ghi sau thì trong lúc video đang tải, bấm thêm phát nữa là mở hai
     * quảng cáo chồng nhau và tiêu hai lượt cho một lần xem.
     *
     * Ba lớp chốt để không bao giờ kẹt: cờ `settled` (gọi lại bao nhiêu lần cũng
     * chỉ ăn một), hẹn giờ 30 giây phòng SDK không gọi callback đóng, và `shown`
     * false thì kết thúc ngay. Giống _watchAd của RoyalMatchGameLayer.
     */
    _watchAdFor: function (b) {
        var self = this;
        if (!RMProfile.adUse(b.id)) { RMSound.playDenied(); return; }

        var ads = (typeof MyGameAds !== 'undefined') ? MyGameAds.getInstance() : null;
        if (!ads || !ads.isRewardedForRewardReady()) {
            // Trả lại lượt vừa trừ. Sổ đếm là để chặn bấm chồng, không phải để
            // phạt người chơi vì SDK không có video sẵn.
            RMProfile.adRefund(b.id);
            RMSound.playDenied();
            cc.log('RM sanh: khong co quang cao san cho ' + b.id);
            return;
        }

        var rewarded = false, settled = false, timer = null;
        // Thân hàm đi qua CasualAds.afterAd: _doBuy/_refresh dựng lại cả sảnh, mà
        // chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể chưa về.
        // Xem chú thích dài ở CasualAds.afterAd (#535).
        var settle = function () {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            CasualAds.afterAd(function () {
                if (rewarded) {
                    RMProfile.addCoins(RM_AD_COINS);
                    RMSound.playCoin();
                    cc.log('RM sanh: xem quang cao xong, +' + RM_AD_COINS + ' xu, co ' +
                           RMProfile.coins());
                    self._doBuy(b);
                } else {
                    RMProfile.adRefund(b.id);
                    RMSound.playDenied();
                    cc.log('RM sanh: quang cao khong chay hoac khong nhan thuong (' +
                           b.id + ')');
                }
                if (!self._leaving) self._refresh();
            });
        };
        timer = setTimeout(settle, 30000);
        var shown = ads.showRewardedForReward(function () { rewarded = true; }, settle);
        if (!shown) settle();
    },

    /**
     * Hộp thoại dùng chung của sảnh. Dựng SẴN một lần rồi ẩn đi.
     *
     * Tấm tối là cc.LayerColor (không phải DrawNode — setOpacity không ăn trên
     * DrawNode ở JSB): mỗi lần mở nó mờ dần vào, hộp RMPop bật ra từ tâm.
     */
    _buildPopup: function () {
        var W = this._W, cx = W / 2, cy = this._H / 2;
        this._popup = new cc.Node();
        this._popup.setVisible(false);
        this.addChild(this._popup, 220);   // trên cả bảng chọn màn (z 210)

        // LayerColor (fade được) thay DrawNode: tấm tối mờ dần vào mỗi lần mở.
        this._popDim = new cc.LayerColor(cc.color(0, 0, 0, 200), W, this._H);
        this._popup.addChild(this._popDim, 0);

        /**
         * ══ HỘP CAO 300 CHỨ KHÔNG PHẢI 240 — VÌ ĐO TỪ MÉP KEM ══
         *
         * Bản trước: hộp 330x240 tâm cy-6 -> mép hộp dưới cy-126, mà 26/379
         * chiều cao cuối của rm_goal_panel là viền xanh + bóng, nên mép KEM dưới
         * chỉ tới cy-109,5. Nút cam thì đặt ở cy-128 cao 54, tức nằm ở
         * cy-155..cy-101 — TOÀN BỘ cái nút ở ngoài tấm kem, đè lên nền mờ đen.
         * Đúng cái nút CANCEL "thừa ra ngoài nền popup" ở ảnh chủ dự án gửi.
         * Luật 26/379 viết một lần ở rmPanelCream() trong RoyalMatchDefs.js.
         *
         * Giữ NGUYÊN mép trên hộp (cy+114) cho dải ruy-băng khỏi phải tính lại,
         * chỉ nới xuống dưới 60 điểm.
         */
        // Hộp FARM MATCH dùng chung với trong ván (RMPop, RoyalMatchAssets.js).
        this._pop = new RMPop(W, this._H, { w: 330, mid: -20 });
        this._popup.addChild(this._pop.node, 1);
    },

    /** kind (tuỳ chọn): { art: 'coins'|id booster, mainIcon: 'video', cost } — xem RMPop.set. */
    _showPopup: function (title, sub, mainText, onMain, altText, onAlt, kind) {
        if (!this._popup) this._buildPopup();
        var k = kind || {};
        this._pop.set({ title: title, sub: sub, main: mainText, alt: altText,
                        art: k.art, mainIcon: k.mainIcon, cost: k.cost || 0 });
        this._onPopMain = onMain || null;
        this._onPopAlt = onAlt || null;
        // Mở đè lúc hộp cũ đang rút: pop() dừng cú rút (cùng node), hộp lên lại từ đầu.
        this._popClosing = false;
        this._popup.setVisible(true);
        this._popDim.stopAllActions();
        this._popDim.setOpacity(0);
        this._popDim.runAction(cc.fadeTo(RM_WOW.dimT, 200));
        this._pop.pop();
    },

    /**
     * Đóng hộp: rút về 0,85 + mờ (RMPop.close) cùng tấm tối, XONG mới ẩn. Trong lúc rút
     * _popupTap nuốt mọi chạm (cờ _popClosing) — không bấm trúng nút lần hai, không lọt
     * xuống ô booster bên dưới.
     */
    _hidePopup: function () {
        this._onPopMain = null;
        this._onPopAlt = null;
        if (!this._popup || !this._popup.isVisible() || this._popClosing) return;
        var self = this;
        this._popClosing = true;
        this._popDim.stopAllActions();
        this._popDim.runAction(cc.fadeTo(RM_WOW.closeT, 0));
        this._pop.close(function () {
            if (!self._popClosing) return;
            self._popClosing = false;
            self._popup.setVisible(false);
        });
    },

    /** true = cú chạm đã bị hộp thoại tiêu, đừng để phần sảnh xử lý tiếp. */
    _popupTap: function (loc) {
        if (!this._popup || !this._popup.isVisible()) return false;
        if (this._popClosing) return true;          // đang rút: nuốt
        var cb = null, ph = this._pop.hit(loc);
        if (ph === 'main') {
            cb = this._onPopMain;
        } else if (ph === 'alt') {
            cb = this._onPopAlt;
        } else {
            return true;   // chạm ra ngoài hai nút: nuốt, KHÔNG đóng hộp
        }
        RMSound.playClick();
        this._hidePopup();
        if (cb) cb();
        return true;
    },

    // ── bảng chọn màn ───────────────────────────────────────────────────

    _openMap: function () {
        if (this._map || this._leaving) return;
        if (this._bubble) { this._bubble.stopAllActions(); this._bubble.setVisible(false); }
        var self = this;
        this._map = new RoyalMatchMap(
            function (n) { self._play(n); },
            function () { self._map = null; self._refresh(); self._enterFx(true); },
            this._bannerH);
        // z 210: trên mọi thứ của sảnh. Bảng có nền đục riêng nên nó che hẳn bìa.
        this.addChild(this._map, 210);
    },

    _play: function (n) {
        if (this._leaving) return;
        if (!RMLevels.has(n)) { RMSound.playDenied(); return; }
        this._leaving = true;
        this._map = null;
        cc.log('RM: PLAY man ' + n);
        this._scene.startGame(n);
    },

    // ── phím back ───────────────────────────────────────────────────────

    /**
     * onKeyReleased, KHÔNG phải onKeyPressed — phím back cứng của Android chỉ bắn
     * sự kiện released qua cocos, bắt ở pressed là bấm back không có gì xảy ra.
     *
     * Ở bìa, back nghĩa là rời game về danh sách game của app, nên đi qua đúng
     * _showExitPopup dùng chung (Popups.js) như Lines7 và mấy game casual khác:
     * người chơi đã quen hộp đó, và nó tự lo phần GameUtils.backToMainScene().
     *
     * Chốt chặn `this._map`: lúc bảng chọn màn đang mở thì chính nó xử lý back
     * (đóng bảng). Bảng có gọi stopPropagation, nhưng thứ tự ưu tiên của listener
     * bàn phím phụ thuộc thứ tự vẽ — tin vào nó không thì có ngày back vừa đóng
     * bảng vừa bật hộp thoát game.
     */
    _initBackKey: function () {
        var self = this;
        this._keyLsn = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (self._leaving || self._map) return;
                // Hộp mua đồ đang mở thì back = huỷ mua, không phải thoát game.
                if (self._popup && self._popup.isVisible()) {
                    self._hidePopup();
                    return;
                }
                rmLeavePopup(self);
            }
        });
        cc.eventManager.addListener(this._keyLsn, this);
    }
});
