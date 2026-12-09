/**
 * OnetGameLayer.js — vòng chơi của Animal Connect.
 *
 * Luật: mỗi màn một HÌNH DÁNG bàn riêng (xem ON_LEVELS trong OnetDefs.js), từ
 * 8 ô ở màn 1 tới bàn đầy 144 ô ở màn 60. Chạm hai quân cùng loại; nối được
 * bằng đường tối đa 3 đoạn / 2 lần rẽ (đường được phép đi vòng ra ngoài mép
 * bàn) thì cả hai biến mất. Dọn sạch bàn trước khi hết giờ là qua màn. Bàn hết
 * nước đi thì tự xáo lại. Mọi con số cân bằng và toàn bộ thuật toán nằm trong
 * OnetDefs.js; ở đây chỉ có cách hiển thị và cách nhận thao tác.
 *
 * MÀN NGANG: 800x500 FIXED_HEIGHT. Cao luôn 500, RỘNG đổi theo máy (667 tới
 * 1111). Không được viết sẵn 800 ở bất cứ đâu — mọi số ngang lấy từ onLayout().
 *
 * CỠ BÀN ĐỔI THEO MÀN, nên this._L phải tính LẠI trong _reset() chứ không phải
 * chỉ một lần ở ctor. Phần HUD (dải trên + cột vật phẩm bên phải) thì không phụ
 * thuộc số hàng/cột nên dựng đúng một lần — đó là lý do onLayout tách hai nhóm
 * số đo đó ra.
 *
 * SÁU chỗ trong file này là kết quả của việc đọc kỹ bẫy JSB, không phải tuỳ ý:
 *
 *  1. Đường nối vẽ bằng drawSegment, KHÔNG dùng drawSolidPoly. drawSolidPoly
 *     ném lỗi IM LẶNG trong bản release của JSB này — Two Cars đã mất xe vì nó.
 *     drawSegment còn cho luôn đầu bo tròn, đúng Cap.ROUND của bản gốc
 *     (j5/d.java:325-329).
 *
 *  2. Không có hiệu ứng mờ dần ở đâu cả. setOpacity trên cc.DrawNode và
 *     ccui.Text KHÔNG tin được trên JSB — nó im lặng không làm gì. Quân biến
 *     mất bằng cách phóng to rồi gỡ hẳn khỏi cây node.
 *
 *  3. Quân đã ăn được GỠ (removeFromParent) chứ không setVisible(false). 144
 *     node cùng lúc đã là nhiều; giữ nguyên cả 144 suốt màn thì cuối màn vẫn
 *     phải duyệt 144 node mỗi khung để vẽ đúng 4 quân còn lại.
 *
 *  4. Nền ô vẽ bằng MỘT cc.DrawNode chung, vẽ lại sau mỗi lần ăn cặp. 144
 *     DrawNode riêng là 144 lần đổi trạng thái GPU mỗi khung; một DrawNode vẽ
 *     lại 72 lần một màn thì rẻ hơn nhiều bậc.
 *
 *  5. update() chỉ có đúng try/catch gọi _updateFrame. Một ngoại lệ lọt giữa
 *     update trên JSB là mất TRẮNG mọi khung hình sau đó, và trên máy nó hiện
 *     ra y hệt "game đứng hình" chứ không có dòng báo lỗi nào.
 *
 *  6. Ô bàn cờ vẽ bằng drawPoly (đa giác lồi nên nó TÔ ĐẶC được), không phải
 *     Scale9Sprite: nền ô của bản gốc là <shape> XML chứ không phải ảnh, nên
 *     không có bitmap nào để 9-slice. drawSolidPoly thì tuyệt đối không đụng —
 *     nó ném lỗi im lặng trong bản release của JSB này.
 *
 * ═══ ĐỢT SỬA GIAO DIỆN: BÁM SÁT BẢN GỐC (#278-#283) ═══
 *
 * File này từng có cả một tầng thiết kế tự đặt — nền sáng, ô bát giác tím, đường
 * nối là tia sét xanh lơ, thanh giờ một màu đặc — và mỗi chỗ đều kèm chú thích
 * biện hộ rằng nó làm theo ẢNH QUẢNG CÁO cộng với yêu cầu cũ "thiết kế sáng".
 * Yêu cầu mới đè lên toàn bộ: "làm lại toàn bộ giao diện lobby, ingame, thanh
 * thời gian và nền ingame làm sao giống hệt bản gốc, lấy resource từ bản gốc".
 *
 * Nên giờ mỗi thứ nhìn thấy được đều truy ngược ra một file của bản gốc:
 *     nền màn chơi   layout/game_view.xml         -> @color/black
 *     ô bàn cờ       drawable/border_icon_1_4.xml -> #dadfe1 + viền #1e8bc3, vuông
 *     ô đang chọn    j5/d.java:369                -> tô đặc R.color.me #d24d57
 *     đường nối      j5/d.java:325-329            -> #d24d57, dày 5, Cap.ROUND
 *     thanh giờ      drawable/progress_bar.xml    -> gradient 3 chặng, clip từ phải
 *     nút cột phải   drawable/path_rectangle.xml  -> #353b47
 *     bảng kết màn   layout/game_view_over.xml    -> scrim #bb000000, FButton
 *     thời gian màn  i3.java:798 s(mode, level)   -> xem onLevelTime()
 *
 * Chỗ nào CỐ Ý còn lệch thì có chú thích riêng ngay tại chỗ nói rõ vì sao: màu ô
 * gợi ý, khay nền dưới bàn, và bốn đường cong thời gian của độ khó 3-4.
 */

var OnetGameLayer = cc.Layer.extend({

    ctor: function (mode, level) {
        this._super();

        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._uiFont = ON_FONT;             // popup thoát dùng chung đọc font này
        // ...và bảng màu của nó. Bản DARK: màn chơi nền đen, popup trắng bật ra
        // giữa ván là một mảng chói. Xem onPopupTheme trong OnetDefs.js.
        this._popupTheme = onPopupTheme(true);

        this._mode = mode || 1;
        this._level = level || 1;

        // Bố cục tạm theo cỡ bàn của MÀN ĐẦU TIÊN. _reset() tính lại mỗi màn —
        // ở đây chỉ cần đủ để _buildHUD() biết dải trên và cột phải nằm đâu, mà
        // hai thứ đó không phụ thuộc số hàng/cột.
        // Chiều cao banner ĐANG hiện, theo đơn vị thiết kế. Hỏi ngay ở ctor chứ
        // không chờ callback của attachBanner: vào màn khi quảng cáo đã nạp sẵn
        // thì bàn phải chừa chỗ từ khung hình ĐẦU TIÊN, không thì người chơi thấy
        // bàn nhảy một cái ngay sau khi vào.
        this._bannerH = 0;
        try { this._bannerH = CasualAds.bannerHeight() || 0; } catch (exb) { this._bannerH = 0; }

        var def0 = onLevelDef(this._level, this._mode);
        this._L = onLayout(this._W, this._H, def0.rows, def0.cols, this._bannerH);

        this._ready = false;
        this._state = 'play';
        this._errCount = 0;
        this._hit = [];
        this._pauseNode = null;     // bảng tạm dừng, dựng lười lúc bấm PAUSE
        this._pauseHit = [];
        // ═══ BIA MỘ CHO CALLBACK BẤT ĐỒNG BỘ ═══
        //
        // Lớp chơi này có BA đường callback quay về sau khi nó có thể đã chết:
        //   1. ONAssets.preload  — nạp 72 ảnh, người chơi kịp bấm BACK.
        //   2. CasualAds._playRevive — quảng cáo hồi sinh chạy 15-30 giây.
        //   3. CasualAds.roundEnded — quảng cáo chèn ở bảng kết màn.
        // Cả ba đều kết thúc bằng việc vẽ lại HUD (cc.DrawNode) hoặc dựng lại bàn,
        // tức đều đâm vào bộ nhớ đã giải phóng nếu layer đã rời scene. Đây là
        // nghi phạm số một của cú sập GLThread đã bắt được ở bản soak trước.
        this._dead = false;

        var self = this;
        ONAssets.preload(function () {
            if (self._dead) return;
            // Bộ ảnh người chơi chọn ở sảnh. Đẩy vào ONAssets NGAY sau preload và
            // TRƯỚC _build: makeTile đọc bộ hiện tại lúc dựng sprite, đặt muộn
            // một nhịp là cả bàn vẽ bằng bộ cũ cho tới màn sau.
            ONProfile.applyIconSet();
            OnetSoundEngine.init();
            self._build();
            self._reset();
            self._ready = true;
        });

        this.scheduleUpdate();
        return true;
    },

    /**
     * ═══ BANNER NEO DƯỚI — NGOẠI LỆ CÓ LÝ DO ═══
     *
     * Chú thích ở CasualAds.attachBanner nói neo DƯỚI phải có lý do riêng, vì với
     * game casual màn DỌC thì mép dưới là chỗ ngón tay và chỗ để nút. Màn này
     * NGANG và bố cục hoàn toàn khác:
     *   - nút bấm dồn hết vào dải HUD trên cùng và CỘT PHẢI (HINT/SHUFFLE/+30s);
     *   - dải dưới chỉ có mép khay, không có nút nào;
     *   - neo TRÊN thì banner đè thẳng lên dải HUD — nơi có nút MENU, chữ LEVEL,
     *     thanh giờ và điểm, tức che mất mọi thứ người chơi cần đọc.
     * Chủ dự án cũng yêu cầu thẳng: "để khu chơi nhỏ hơn 1 chút để có thể show
     * banner bên dưới".
     *
     * Chỗ chừa ra do onLayout(..., bot) lo; ở đây chỉ nhận con số và dựng lại.
     *
     * SẢNH thì KHÔNG có banner — xem OnetLobby.onEnter, nó gọi hideBanner(). Lý
     * do: hàng liên kết DAILY/TASKS/SHOP/ICONS của sảnh nằm sát đáy, mà
     * detachBanner CHỈ gỡ listener chứ không tắt banner, nên thoát ván về sảnh là
     * banner còn nguyên và đè lên đúng hàng đó.
     */
    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'Onet', function (h) {
            h = h || 0;
            if (self._bannerH === h) return;
            self._bannerH = h;
            self._relayout();
        }, MyGameAds.BannerAnchor.Bottom);
    },

    onExit: function () {
        // Cắm bia mộ TRƯỚC khi gọi _super: _super mới là chỗ thật sự tháo layer
        // ra khỏi scene, nên đặt sau là để hở một khe.
        this._dead = true;
        CasualAds.detachBanner(this);
        OnetSoundEngine.stopAll();
        this._super();
    },

    /**
     * Dựng lại toàn bộ bố cục theo chiều cao banner mới, GIỮ NGUYÊN ván đang chơi.
     *
     * Quảng cáo thường về sau khi màn đã dựng xong 1-3 giây, nên đường này gần
     * như luôn chạy giữa ván. Tuyệt đối KHÔNG gọi _reset() ở đây: _reset chia lại
     * bàn, tức người chơi đang ăn dở màn thì mất trắng.
     *
     * Bàn cờ dựng lại bằng _spawnAll() chứ không chỉnh scale từng sprite: cỡ ô
     * đổi thì cả ảnh lẫn vị trí đều đổi, mà _spawnAll đọc thẳng từ this._board
     * (dữ liệu ván, không đụng tới) nên nó tự ra đúng trạng thái hiện tại.
     */
    _relayout: function () {
        if (this._dead || !this._ready || !this._board) return;

        this._L = onLayout(this._W, this._H, this._def.rows, this._def.cols, this._bannerH);
        ONAssets.setCell(this._L.cell);

        this._drawTray();
        this._spawnAll();
        this._redrawCells();

        // _buildHUD dựng lại cả tấm biển báo, nên đặt lại vị trí biển SAU nó.
        this._buildHUD();
        this._toastNode.setPosition(this._L.boardX + this._L.boardW / 2,
                                    this._L.boardY + this._L.boardH / 2);
        this._refreshHUD();
        this._drawBar();
        this._lineDn.clear();      // đường nối cũ vẽ theo lưới cũ, để lại là lệch

        // Bảng tạm dừng đang mở thì vẽ lại theo cỡ mới. _setPause(true) chỉ chạy
        // khi state là 'play', nên phải trả về 'play' một nhịp.
        if (this._state === 'pause') { this._state = 'play'; this._setPause(true); }
    },

    // ── dựng phần tĩnh ──────────────────────────────────────────────

    _build: function () {
        var W = this._W, H = this._H, L = this._L;

        // ═══ NỀN ĐEN THUẦN — ĐÚNG BẢN GỐC, ĐỪNG LÀM SÁNG LẠI ═══
        //
        // layout/game_view.xml, thẻ RelativeLayout gốc:
        //     android:background="@color/black"      (values/colors.xml -> #000000)
        //
        // Bản trước ở đây là một cc.LayerGradient tông sáng (trắng xuống xanh sữa)
        // kèm một đoạn chú thích biện hộ rằng chủ dự án muốn "thiết kế sáng". Yêu
        // cầu mới đè lên: "nền ingame làm sao giống hệt bản gốc". Nên là ĐEN, và
        // là đen PHẲNG — không pha, không dải, không vệt sáng.
        //
        // Ba thứ được lợi ngoài chuyện giống bản gốc:
        //   - lỗi #256 (vết cắt ngang màn) chết hẳn: một màu thì không có chỗ nối;
        //   - ô #dadfe1 trên nền đen tương phản 14:1, cao gấp ba lần lúc ô sáng
        //     nằm trên nền sáng — mắt tách được ô ngay cả ở bàn 144 ô;
        //   - 36 con vật đều là hình nhiều màu viền sáng, nền đen làm chúng nổi
        //     lên chứ không chìm như trên nền trắng xanh.
        //
        // Dùng cc.LayerColor chứ không LayerGradient: một màu thì gradient chỉ tốn
        // thêm một lần nội suy vô ích.
        var bg = new cc.LayerColor(
            cc.color(ON_C_GAME_BG[0], ON_C_GAME_BG[1], ON_C_GAME_BG[2], 255), W, H);
        this.addChild(bg, -20);
        this._bg = bg;

        // Khay nền dưới bàn cờ. Vẽ ở DrawNode riêng vì bàn đổi cỡ mỗi màn còn
        // nền màn hình thì không — gộp chung là mỗi màn phải vẽ lại cả nền.
        this._trayDn = new cc.DrawNode(); this.addChild(this._trayDn, 0);

        // Bốn tầng node, thứ tự z cố định. Đặt sẵn ở đây để không chỗ nào phải
        // đoán z lúc chạy: nền ô < quân < đường nối < HUD.
        this._cellDn = new cc.DrawNode(); this.addChild(this._cellDn, 1);
        this._tiles  = new cc.Node();     this.addChild(this._tiles, 2);
        this._lineDn = new cc.DrawNode(); this.addChild(this._lineDn, 3);

        this._ui    = new cc.DrawNode(); this.addChild(this._ui, 6);
        this._uiTxt = new cc.Node();     this.addChild(this._uiTxt, 7);
        this._uiIco = new cc.Node();     this.addChild(this._uiIco, 8);

        this._buildHUD();
        this._initInput();
    },

    /**
     * HUD + hàng vật phẩm. Dựng MỘT LẦN; về sau chỉ đổi chuỗi và vẽ lại thanh
     * giờ. Dựng lại ccui.Text mỗi khung là cách chắc chắn nhất để tụt khung
     * hình trên máy yếu.
     */
    _buildHUD: function () {
        var L = this._L, i;
        var hx = L.hudX, hy = L.hudY, hw = L.hudW, hh = L.hudH;
        // ═══ CHỮ TRÊN NỀN ĐEN PHẢI LÀ CHỮ SÁNG ═══
        // Bản trước lấy ON_C_TEXT (#333a52, chữ cho nền sáng) vì lúc đó nền màn
        // chơi cũng sáng. Nền giờ là đen thuần nên nguyên bộ chữ đó gần như tàng
        // hình. Dùng cặp ON_C_TEXT_LIGHT/_DIM — xem chú thích bảng màu OnetDefs.js.
        var txt = cc.color(ON_C_TEXT_LIGHT[0], ON_C_TEXT_LIGHT[1], ON_C_TEXT_LIGHT[2]);
        var dim = cc.color(ON_C_TEXT_LIGHT_DIM[0], ON_C_TEXT_LIGHT_DIM[1],
                           ON_C_TEXT_LIGHT_DIM[2]);

        // ═══ HÀM NÀY GỌI ĐƯỢC NHIỀU LẦN — ĐỪNG BỎ BA DÒNG DỌN DẸP ═══
        // Bản trước chỉ dọn _ui và _hit vì nó chạy đúng một lần lúc _build. Từ khi
        // có _relayout (banner về muộn thì dựng lại HUD theo cỡ mới), thiếu hai
        // dòng removeAllChildren là mỗi lần banner đổi chiều cao lại chồng thêm
        // một bộ chữ và một bộ icon lên bộ cũ.
        this._ui.clear();
        this._uiTxt.removeAllChildren();
        this._uiIco.removeAllChildren();
        this._hit = [];

        // ── dải trên: BACK | LV | đồng hồ | thanh giờ | điểm ─────────
        //
        // Các mốc ngang là SLOT CỐ ĐỊNH tính từ hai mép, không phải chia phần
        // trăm: chữ "LV 60" và chữ điểm dài ngắn khác nhau theo màn, chia phần
        // trăm là hai đầu bò vào giữa và đè lên thanh giờ ở màn 60. Slot rộng
        // hơn chuỗi dài nhất có thể ("LV 60" và "999999") nên không bao giờ đè.
        // ═══ NÚT GÓC TRÁI: PAUSE, KHÔNG CÒN LÀ BACK ═══
        //
        // Bản gốc (layout/game_view.xml) KHÔNG có nút back nào ở dải trên. Nó có
        // một CỘT PHẢI sáu nút: help / replay / pause / sound / soundeffect /
        // exit. Bản trước của clone chỉ lấy được "exit" trong sáu cái đó, và lấy
        // ở dạng tệ nhất: bấm một phát là mất trắng màn đang chơi, không hỏi lại.
        //
        // Cột phải của clone đã bị ba nút vật phẩm chiếm (hint/shuffle/+30s), nên
        // năm nút còn lại của bản gốc không có chỗ đứng ở đó. Cách giải: gom
        // chúng vào MỘT bảng tạm dừng — đúng thứ mà nút pause của bản gốc mở ra
        // (game_view_pause.xml). Nút góc trái vì thế đổi từ BACK thành PAUSE, và
        // EXIT chuyển vào trong bảng, sau một nhịp xác nhận.
        //
        // Nhờ vậy bốn ảnh gốc trước đây nằm chết trong res/Onet được dùng thật:
        // btn_pause (nút này), btn_play + btn_replay + sfx_on/sfx_off (trong bảng).
        //
        // ═══ NHÃN "MENU", VÀ ICON LEVEL KHÔNG CÒN ĐÈ LÊN NÚT ═══
        //
        // Chủ dự án báo hai việc cùng chỗ: "chỗ pause để là menu" và "level đang
        // bị đè vào chỗ paused".
        //
        // Lỗi đè có thật và tính ra được: nút cũ chiếm hx+4 .. hx+88, còn icon
        // level đặt tâm ở hx+96 với cỡ MẶC ĐỊNH 18 nên nó trải hx+87 .. hx+105 —
        // tức mép trái icon nằm TRONG nút. Trên máy còn tệ hơn con số: ảnh
        // level.png là vòng nguyệt quế có nhánh xoè ngang, phần xoè đó phủ hẳn
        // lên chữ cuối của nút.
        //
        // Đổi nhãn sang "MENU" trả lại 12 đơn vị (chữ ngắn hơn "PAUSE"), và cụm
        // level dời hẳn ra sau mép nút một khe 16 đơn vị. Mốc tính từ menuX/menuW
        // chứ không viết số cứng: đổi cỡ chữ nút lần sau không kéo theo lỗi đè.
        //
        // ═══ ĐỢT PHÓNG TO THỨ HAI ═══
        // "menu, lv, huy chương cho to hơn, menu và lv cách nhau xa hơn". Dải HUD
        // đã nới 46 -> 56 (ON_HUD_H) để có chỗ; ở đây mọi cỡ lên một bậc và khe
        // menu -> level đi từ 16 lên 40. Khe 16 cũ vừa đủ để hai cụm KHÔNG đè
        // nhau, mà "không đè" với "đọc ra là hai cụm riêng" là hai chuyện khác
        // nhau — 40 mới ra được cái thứ hai.
        var hcy = hy + Math.floor(hh / 2);
        var menuX = hx + 4, menuW = 104, menuH = 40;
        this._btnRect(menuX, hcy - menuH / 2, menuW, menuH, 'pause');
        this._hudIcon('btn_pause', menuX + 23, hcy, 22);
        this._mkLabel('MENU', menuX + 40, hcy, 16, txt, 0);

        // Ảnh gốc level.png / scores.png, đúng hai icon bản gốc dùng ở
        // layout/game_view.xml cho hai ô này.
        var lvIcoX = menuX + menuW + 40;
        this._hudIcon('level', lvIcoX, hcy, 24);
        this._lvLbl = this._mkLabel('LV 1', lvIcoX + 17, hcy, 20,
                                    cc.color(ON_C_LEVEL_TXT[0], ON_C_LEVEL_TXT[1],
                                             ON_C_LEVEL_TXT[2]), 0);

        var scoreIcoX = hx + hw - 128;
        this._hudIcon('score', scoreIcoX, hcy, 24);
        this._scoreLbl = this._mkLabel('0', scoreIcoX + 17, hcy, 20,
                                       cc.color(ON_C_SCORE_TXT[0], ON_C_SCORE_TXT[1],
                                                ON_C_SCORE_TXT[2]), 0);

        // ── Thanh giờ ───────────────────────────────────────────────
        //
        // Bản gốc (layout/game_view.xml) đặt ProgressBar CHÍNH GIỮA dải trên, hai
        // bên là chữ màn và chữ điểm. Làm y hệt: căn giữa theo hw chứ không đặt
        // mốc trái cứng như bản trước (hx + 250 — con số đó chỉ đúng ở một bề
        // ngang máy, máy 4:3 thì thanh lệch hẳn sang phải).
        //
        // Dày ON_BAR_H = 22 thay cho 14. Bản gốc là 40dp/525dp = 1:13; 22 trên
        // ~430 đơn vị ra 1:20, chưa bằng gốc nhưng dải HUD chỉ cao 46 nên đây là
        // trần thật. Đủ dày để dải ba màu đọc được — xem _drawBar.
        //
        // Nhưng 46% CĂN GIỮA THEO hw thì ở máy 4:3 (W = 667) thanh chạy tới tận
        // hx+262, mà đồng hồ neo phải ở barX-12 nên chữ "0:00" bắt đầu từ hx+218
        // — trong khi chữ "LV 60" kết thúc ở hx+194. Khe còn 24 đơn vị, hụt.
        // Ở màn hẹp hơn nữa thì chồng hẳn. Nên thay vì căn giữa cả dải, kẹp thanh
        // vào ĐÚNG KHE trống giữa cụm level (trái) và cụm điểm (phải), rồi mới
        // căn giữa TRONG khe đó. Máy rộng vẫn ra gần y như cũ, máy hẹp thì thanh
        // tự ngắn lại thay vì bò đè lên chữ.
        this._barH = ON_BAR_H;
        // Ba số cộng vào lvIcoX là bề rộng THẬT của những thứ đứng trước thanh, đã
        // tính lại theo cỡ chữ mới: 17 (nửa icon level) + 70 ("LV 60" cỡ 20) + 12
        // khe + 52 ("0:00" cỡ 17) + 10 khe.
        var slotL = lvIcoX + 17 + 70 + 12 + 52 + 10;
        var slotR = scoreIcoX - 20;                    // chừa cụm điểm bên phải
        var barMax = Math.floor(hw * 0.46);
        this._barW = Math.max(110, Math.min(barMax, slotR - slotL));
        this._barX = slotL + Math.floor(((slotR - slotL) - this._barW) / 2);
        this._barY = hy + Math.floor((hh - this._barH) / 2);
        // Đồng hồ số nằm BÊN TRÁI thanh, neo phải. Đặt trong lòng thanh thì chữ
        // đè lên dải màu và cả hai cùng khó đọc; đặt trên thanh thì đội cao dải
        // HUD lên và ăn mất chiều cao của bàn cờ — thứ hiếm nhất ở màn ngang.
        this._timeLbl = this._mkLabel('0:00', this._barX - 12, hcy, 17, txt, 1);

        // ── cột vật phẩm bên phải ───────────────────────────────────
        //
        // Ba nút xếp DỌC, căn giữa theo chiều cao cột. Xem lý do chọn cột phải
        // thay vì hàng đáy ở chú thích bố cục trong OnetDefs.js.
        //
        // ═══ VÍ COIN ĐỨNG NGAY TRÊN BA NÚT VẬT PHẨM ═══
        //
        // Chủ dự án: "hiển thị thêm coin trong game để user biết đang có bao nhiêu".
        //
        // Chỗ này chứ không phải dải HUD trên, vì hai lý do:
        //   - dải trên đã có bốn cụm (MENU / LV / đồng hồ+thanh / điểm) và ở máy
        //     4:3 khe giữa thanh giờ và cụm điểm chỉ còn vài chục đơn vị; nhét cụm
        //     thứ năm vào đó là quay lại đúng lỗi đè chữ đã sửa hai lần rồi;
        //   - ba nút ngay dưới ví CHÍNH LÀ ba thứ tiêu coin (nút hết hàng hiện
        //     "BUY 30"). Người chơi đọc số dư đúng lúc đang quyết định tiêu nó,
        //     chứ không phải liếc lên góc màn rồi tự trừ nhẩm.
        //
        // Ví ăn 34 + 12 đơn vị ở đỉnh cột, phần còn lại mới đem chia cho ba nút —
        // không trừ ra là nút trên cùng chui vào dưới ví.
        // ═══ HÌNH VẼ CỦA VÍ PHẢI NẰM TRONG _drawWallet, ĐỪNG VẼ THẲNG Ở ĐÂY ═══
        //
        // _ui là MỘT DrawNode dùng chung với thanh giờ, mà thanh giờ mỗi giây lại
        // _ui.clear() rồi vẽ lại (xem _drawBar / _buildBarFrame). Bản đầu vẽ thẳng
        // hộp ví ở đây: nó hiện đúng một giây rồi biến mất, chỉ còn trơ con số
        // vàng lơ lửng giữa nền đen — vì chữ là node riêng nên không bị clear.
        // Nhớ toạ độ vào this rồi vẽ qua hàm chung để _buildBarFrame gọi lại được.
        var walH = 34, walGap = 12;
        this._walRect = { x: L.railX, y: L.railY + L.railH - walH, w: L.railW, h: walH };
        this._drawWallet();
        this._coinLbl = this._mkLabel('0', this._walRect.x + 34,
                                      this._walRect.y + walH / 2, 17,
                                      cc.color(ON_C_COIN[0], ON_C_COIN[1],
                                               ON_C_COIN[2]), 0);

        var n = ON_BOOSTERS.length;
        var gap = 10;
        var railH = L.railH - walH - walGap;
        var bh = Math.floor((railH - gap * (n - 1)) / n);
        if (bh > 72) bh = 72;
        var totalH = bh * n + gap * (n - 1);
        var y0 = L.railY + Math.floor((railH - totalH) / 2);

        this._boostLbl = [];
        for (i = 0; i < n; i++) {
            var b = ON_BOOSTERS[i];
            // Xếp từ TRÊN xuống theo thứ tự khai báo: hint là nút bấm nhiều nhất
            // và trên cùng là chỗ ngón cái với tới dễ nhất khi cầm máy ngang.
            var by = y0 + (n - 1 - i) * (bh + gap);
            var cy = by + bh / 2;
            this._btnRect(L.railX, by, L.railW, bh, 'use:' + b.id);
            try {
                var ico = ONAssets.makeUI(b.ico, 26);
                ico.setPosition(L.railX + 26, cy);
                ico.stopAllActions();
                this._uiIco.addChild(ico);
            } catch (ex) {
                // Thiếu ảnh thì vẫn phải phân biệt được ba nút, nên chấm màu
                // khác nhau chứ không phải ba chấm giống nhau.
                this._ui.drawDot(cc.p(L.railX + 26, cy), 10,
                                 cc.color(ON_C_ACCENT[0], ON_C_ACCENT[1], ON_C_ACCENT[2]));
            }
            this._mkLabel(b.name, L.railX + 48, cy + 9, 13, txt, 0);
            this._boostLbl.push(this._mkLabel('', L.railX + 48, cy - 9, 12, dim, 0));
        }

        this._buildToast();
    },

    /**
     * ═══ BÁO NGẮN GIỮA BÀN — DỰNG LẠI HẲN (#282) ═══
     *
     * Chủ dự án: "các text bay ra như khi shuffle đơn giản quá, tìm cách hiển thị
     * rõ ràng hơn".
     *
     * Bản trước đúng là một dòng chữ trần: MỘT ccui.Text cỡ 24, màu cam, bật
     * setVisible(true) rồi 1 giây sau tắt. Không nền, không viền, không chuyển
     * động. Chữ cam trần nằm đè lên một bàn đầy quân nhiều màu thì mắt không bắt
     * được nó — nhất là "NO MOVE", thứ người chơi CẦN đọc nhất.
     *
     * Bản mới là một TẤM BIỂN, gồm bốn thứ bản trước không có:
     *   1. nền đặc + viền theo màu loại tin, nên chữ luôn có nền phẳng để tựa;
     *   2. một vệt màu dày bên trái tấm biển, đọc được loại tin trước cả chữ;
     *   3. chữ cỡ 30 (từ 24) bằng font Baloo 2 đã nhúng;
     *   4. CHUYỂN ĐỘNG: bật ra bằng scale 0,55 -> 1,06 -> 1,00 rồi thu về 0,8
     *      lúc tắt. Đây là phần quan trọng nhất — mắt bắt chuyển động trước khi
     *      kịp đọc chữ.
     *
     * ═══ VÌ SAO SCALE CHỨ KHÔNG MỜ DẦN ═══
     * ccui.Text KHÔNG mờ được trên JSB này (setOpacity không xuống tới chữ), đã
     * thử và thất bại một lần. Nhưng cả cc.Node lẫn cc.DrawNode đều SCALE được
     * bình thường, nên gói cả tấm biển vào một cc.Node rồi scale cái node đó.
     *
     * Node này ở z = 9, trên cả _uiIco (8): tấm biển phải che được mọi thứ, nếu
     * không thì lại thành một dòng chữ lẫn vào bàn cờ như cũ.
     */
    _buildToast: function () {
        // _buildHUD gọi lại được (banner về muộn thì _relayout dựng lại cả dải),
        // nên phải bỏ tấm biển cũ trước. Không có dòng này thì mỗi lần đổi chiều
        // cao banner lại chồng thêm một tấm biển vô hình lên scene.
        if (this._toastNode) {
            this._toastNode.stopAllActions();
            this._toastNode.removeFromParent(true);
            this._toastNode = null;
        }

        this._toastNode = new cc.Node();
        this._toastNode.setVisible(false);
        this.addChild(this._toastNode, 9);

        // Vẽ ở toạ độ CỤC BỘ quanh gốc (0,0) của node, để scale nở ra từ tâm
        // tấm biển chứ không từ góc màn hình.
        this._toastBox = new cc.DrawNode();
        this._toastNode.addChild(this._toastBox, 0);

        this._toast = new ccui.Text('', ON_FONT, 30);
        this._toast.setAnchorPoint(cc.p(0.5, 0.5));
        this._toast.setPosition(0, 0);
        this._toastNode.addChild(this._toast, 1);

        this._toastNode.setPosition(this._L.boardX + this._L.boardW / 2,
                                    this._L.boardY + this._L.boardH / 2);
    },

    /**
     * Một ảnh UI gốc đặt vào dải HUD.
     *
     * flip = true thì lật ngang. Dùng đúng một chỗ: nút BACK mượn on_btn_exit.png
     * (mũi tên chạy RA khỏi khung, hướng phải) và lật lại thành mũi tên chạy VÀO,
     * hướng trái — đúng nghĩa "quay lại". Lật bằng setScaleX chứ không xin thêm
     * một file ảnh nữa, và phải NHÂN vào scale sẵn có: ONAssets._make đã đặt
     * scale để co ảnh 128 px về đúng cỡ, gán đè setScaleX(-1) là ảnh phình về
     * nguyên cỡ gốc (đúng cái bẫy đã làm đàn xu của Stack phình to).
     */
    _hudIcon: function (name, x, y, size, flip) {
        try {
            var sp = ONAssets.makeUI(name, size || 18);
            if (flip) sp.setScaleX(-sp.getScaleX());
            sp.setPosition(x, y);
            sp.stopAllActions();
            this._uiIco.addChild(sp);
            return sp;
        } catch (ex) { return null; }
    },

    _mkLabel: function (str, x, y, size, color, anchorX) {
        var t = new ccui.Text(str, ON_FONT, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._uiTxt.addChild(t);
        return t;
    },

    /**
     * Khung một nút + đăng ký vùng chạm. Chữ thì người gọi tự đặt.
     *
     * Tách chữ ra khỏi hàm này vì nút vật phẩm có HAI dòng chữ lệch nhau, mà
     * bản cũ chỉ đỡ được một dòng căn giữa nên phần đếm số phải vẽ ngoài — kết
     * quả là hai lối đặt chữ song song trong cùng một HUD.
     */
    _btnRect: function (x, y, w, h, act) {
        this._boxOn(this._ui, x, y, w, h);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },

    /**
     * Hộp nút của MÀN CHƠI — chép drawable/path_rectangle.xml của bản gốc.
     *
     * Bản gốc bọc mọi nút cột phải (help / replay / pause / sound / soundeffect /
     * exit, xem layout/game_view.xml) trong
     *     android:background="@drawable/path_rectangle"
     * một <shape> mặt #353b47 — xám ngả xanh rất tối, đặt trên nền đen.
     *
     * Bản trước ở đây tô mặt TRẮNG alpha 238 + viền tím, hợp lý khi nền màn chơi
     * còn là tông sáng. Trên nền đen mới thì ba nút trắng dọc mép phải thành ba
     * vệt chói kéo mắt ra khỏi bàn cờ. Đổi về #353b47, viền lấy đúng màu viền ô
     * (#1e8bc3) để nút và ô đọc ra là một bộ.
     *
     * Bo góc 6 chứ không 12: path_rectangle không có <corners> nên bản gốc là góc
     * vuông tuyệt đối, nhưng nút vuông tuyệt đối cạnh ô vuông tuyệt đối làm cả
     * HUD cứng như bảng tính. 6 đơn vị gần như không đọc ra được mà vẫn đủ để nút
     * không sắc cạnh.
     *
     * Vẫn drawPoly chứ tuyệt đối không drawSolidPoly — xem ghi chú đầu file.
     */
    _boxOn: function (dn, x, y, w, h) {
        var pts = onRoundRect(x, y, w, h, Math.min(6, Math.min(w, h) * 0.34));
        dn.drawPoly(pts,
                    cc.color(ON_C_PRESS[0], ON_C_PRESS[1], ON_C_PRESS[2], 255), 1.5,
                    cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1],
                             ON_C_CELL_STROKE[2], 170));
    },

    // ── vào màn ─────────────────────────────────────────────────────

    _reset: function () {
        // Seed THẬT. Bản gốc dùng new Random(1L) khi xáo (j5/d.java:218) nên
        // mọi lần xáo cho ra cùng một bàn — đó là lỗi, không chép lại. Xem ghi
        // chú dài ở onRng() trong OnetDefs.js.
        this._board = onDealLevel(this._level, Math.random, this._mode);
        this._def = this._board.def;
        this._sp = {};                 // idx -> sprite, chỉ chứa ô còn quân

        // ═══ TÍNH LẠI BỐ CỤC MỖI MÀN ═══
        // Màn 1 là bàn 4x2, màn 60 là 16x9. Giữ nguyên this._L của màn trước là
        // vẽ bàn mới lên đúng lưới cũ: quân nằm lệch ô, và onCellAt trả về ô
        // khác hẳn ô người chơi nhìn thấy. Bấm đâu cũng trượt.
        // Tham số cuối là chiều cao banner: qua màn mà quên nó thì bàn mới trải
        // xuống hết đáy và banner ngồi đè lên hàng quân dưới cùng.
        this._L = onLayout(this._W, this._H, this._def.rows, this._def.cols, this._bannerH);
        ONAssets.setCell(this._L.cell);
        this._drawTray();
        // Tấm biển báo bám theo tâm bàn, mà bàn đổi cỡ mỗi màn nên phải đặt lại.
        this._toastNode.stopAllActions();
        this._toastNode.setVisible(false);
        this._toastNode.setPosition(this._L.boardX + this._L.boardW / 2,
                                    this._L.boardY + this._L.boardH / 2);

        this._total = onLevelTime(this._mode, this._level);
        this._timeLeft = this._total;
        this._lastTick = Math.ceil(this._total);

        this._score = onLevelBaseScore(this._level, this._mode);
        this._shown = this._score;
        this._shownInt = this._score;

        this._sel = null;              // {r,c} đang chọn
        this._chain = 0;
        this._bestChain = 0;
        this._pairs = 0;               // số cặp đã ăn TRONG MÀN NÀY
        this._shuffles = 0;
        // KHÔNG đặt lại số gợi ý ở đây nữa. Bản trước gán this._freeHints = 5 mỗi
        // lần vào màn, tức vật phẩm hint hồi đầy sau mỗi màn và chẳng ai phải mua
        // nó bao giờ. Giờ vốn nằm ở ONProfile ('fh', mặc định ON_FREE_HINTS = 3)
        // và _reset() cố tình KHÔNG chạm vào — hàm này chạy cả ở đường "sang màn
        // kế", đúng chỗ mà một dòng gán vô tình sẽ hồi lượt.
        this._hint = null;
        this._hintUntil = 0;
        this._lineUntil = 0;
        this._toastUntil = 0;
        this._t = 0;

        this._state = 'play';
        this._leaving = false;
        CasualAds.runStarted();        // trả lại suất hồi sinh: mỗi màn một lần

        this._spawnAll();
        this._redrawCells();
        this._refreshHUD();
        this._drawBar();
        this._setOverlay(false);
        // Bảng tạm dừng phải đóng theo màn: nhánh chơi-lại đã tự đóng trước khi
        // gọi vào đây, nhưng _reset còn được gọi từ đường "sang màn kế" sau
        // quảng cáo — bỏ dòng này là có ngày người chơi sang màn mới với một tấm
        // đen mờ dán trên mặt.
        this._setPause(false);
        OnetSoundEngine.playStart();
        Analytics.logEvent('on_level_start', 'count');
    },

    /**
     * Khay nền dưới bàn cờ.
     *
     * ═══ BẢN GỐC KHÔNG CÓ KHAY. CLONE NÀY BẮT BUỘC PHẢI CÓ ═══
     * layout/game_view.xml đặt layoutBoard thẳng lên nền đen, không có drawable
     * nào phía sau. Bản gốc bỏ được vì bàn nó LÚC NÀO CŨNG đầy 9x16 và luôn phủ
     * gần kín màn. Bàn ở đây đổi cỡ từ 4x2 tới 16x9 và có hình lỗ chỗ (trái tim,
     * vòng, xoắn ốc); không có khay thì màn 1 là tám ô lẻ loi trôi giữa một khung
     * đen rộng 1111 — đúng lỗi #255 chủ dự án đã báo.
     *
     * Nên khay ở lại, nhưng ĐỔI HẲN CÁCH VẼ để không phá nền đen:
     *   - mặt khay #141a20, tức chỉ sáng hơn nền đen vài bậc. Đủ để mắt đọc ra
     *     mép sân chơi, chưa đủ để thành một tấm panel xám giữa màn.
     *   - tô ĐẶC (alpha 255) chứ không 170 như bản cũ. Nền giờ là một màu phẳng
     *     nên không còn dải chuyển màu nào cần nhìn xuyên qua, mà alpha trên nền
     *     đen chỉ làm màu khay dao động theo thứ nằm dưới.
     *   - viền #1e8bc3 alpha 120: đây mới là thứ vẽ ra cái sân. Trên nền đen một
     *     đường xanh mảnh đọc rõ hơn hẳn một mảng xám.
     *   - bo góc 8 chứ không 18, cho hợp với ô góc vuông của bản gốc.
     */
    _drawTray: function () {
        var L = this._L, dn = this._trayDn;
        dn.clear();
        dn.drawPoly(onRoundRect(L.trayX, L.trayY, L.trayW, L.trayH, 8, 4),
                    cc.color(ON_C_PANEL[0], ON_C_PANEL[1], ON_C_PANEL[2], 255),
                    1.5,
                    cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1],
                             ON_C_CELL_STROKE[2], 120));
    },

    _spawnAll: function () {
        this._tiles.removeAllChildren();
        this._sp = {};
        var B = this._board;
        for (var i = 0; i < B.slots.length; i++) {
            var idx = B.slots[i];
            if (B.g[idx]) this._spawnTile(idx, B.g[idx]);
        }
    },

    _spawnTile: function (idx, type) {
        var B = this._board;
        var r = Math.floor(idx / B.pc), c = idx - r * B.pc;
        var sp;
        try {
            sp = ONAssets.makeTile(type);
        } catch (ex) {
            // Thiếu ảnh thì vẫn phải chơi được: ô rỗng không phân biệt được loại
            // là hỏng hẳn ván, còn một ô vuông trơn thì ít ra vẫn thấy có quân.
            sp = new cc.Sprite();
            return;
        }
        sp.setPosition(onCellCX(this._L, c), onCellCY(this._L, r));
        sp.stopAllActions();
        this._tiles.addChild(sp);
        this._sp[idx] = sp;
        return sp;
    },

    /**
     * ═══ Ô BÀN CỜ: BỎ BÁT GIÁC, VỀ ĐÚNG Ô VUÔNG CỦA BẢN GỐC ═══
     *
     * Bản trước vẽ ô thành BÁT GIÁC vát góc, mặt trắng ngả tím, viền tím — và tự
     * khai trong chú thích rằng đó là làm theo ảnh quảng cáo + yêu cầu tông sáng
     * chứ không theo resource. Yêu cầu mới ("giống hệt bản gốc") gỡ bỏ cả ba.
     *
     * Thứ thật, đọc từ file:
     *
     *   drawable/border_icon_1_4.xml      (ô trên bàn nhỏ, viền 0,45dp)
     *   drawable/border_icon_min_1_4.xml  (ô trên bàn lớn, viền 0,225dp)
     *       <shape>
     *         <solid  android:color="#ffdadfe1" />
     *         <stroke android:width="0.45dip" android:color="#ff1e8bc3" />
     *       </shape>
     *   -> hình chữ nhật GÓC VUÔNG (không có <corners>), mặt xám nhạt, viền xanh.
     *
     *   j5/d.java:154-185  ô là ImageView đặt background chính là shape trên,
     *                      kích thước ĐÚNG BẰNG ô, không chừa khe.
     *   j5/d.java:369      chọn một ô -> setBackgroundResource(R.color.me)
     *                      tức TÔ ĐẶC cả ô bằng #d24d57, không phải đổi viền.
     *   j5/c.java:39       gợi ý cũng dùng R.color.me y hệt.
     *
     * Ba chỗ bản này làm theo, và một chỗ không:
     *   - ô vuông, mặt #dadfe1, viền #1e8bc3: theo.
     *   - ô chọn tô ĐẶC #d24d57 (bản cũ chỉ đổi màu viền, quá nhẹ để đọc ra):
     *     theo. Quân cờ vẽ đè lên nên vẫn nhìn thấy chọn con gì.
     *   - hai ô viền dày như nhau: theo, dày 2,2 thay vì 0,45dp vì ở đây 1 đơn vị
     *     thiết kế ~ 2,16 px trên máy 1080p, 0,45dp mảnh tới mức mất hẳn.
     *   - gợi ý dùng màu KHÁC (#2ecc71): KHÔNG theo, và đây là chỗ lệch duy nhất.
     *     Gợi ý bản gốc loé 222 ms rồi tự nối luôn nên trùng màu không sao; gợi ý
     *     ở đây đứng chờ người chơi bấm, hai ô đỏ giống hệt ô đang chọn sẽ đọc
     *     thành "máy chọn hộ rồi". Lý do đầy đủ ghi ở ON_C_HINT trong OnetDefs.js.
     *
     * Khe giữa hai ô: bản gốc KHÔNG chừa khe (ImageView khít lưới), nhưng bản gốc
     * bù lại bằng viền xanh của từng ô — hai viền cạnh nhau thành một vạch đôi
     * tách ô. Ở đây giữ khe 6% cỡ ô vì trên nền ĐEN, khe hở để lọt nền đen ra
     * chính là vạch tách ô rõ nhất có thể, rõ hơn cả viền.
     *
     * Chỉ duyệt B.slots chứ không quét cả lưới: màn 1 có 8 ô trong một khung
     * 16x9, quét đủ lưới là 144 vòng lặp để vẽ 8 hình.
     */
    _redrawCells: function () {
        var L = this._L, B = this._board, dn = this._cellDn;
        var pad = Math.max(1, Math.floor(L.cell * 0.06));
        var h = L.cell / 2 - pad;
        dn.clear();

        var bgc  = cc.color(ON_C_CELL_BG[0], ON_C_CELL_BG[1], ON_C_CELL_BG[2]);
        var stc  = cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1], ON_C_CELL_STROKE[2]);
        var selc = cc.color(ON_C_SEL[0], ON_C_SEL[1], ON_C_SEL[2]);
        var hnc  = cc.color(ON_C_HINT[0], ON_C_HINT[1], ON_C_HINT[2]);

        for (var i = 0; i < B.slots.length; i++) {
            var idx = B.slots[i];
            if (!B.g[idx]) continue;
            var r = Math.floor(idx / B.pc), c = idx - r * B.pc;
            var cx = onCellCX(L, c), cy = onCellCY(L, r);

            var mark = 0;
            if (this._sel && this._sel.r === r && this._sel.c === c) mark = 1;
            else if (this._hintOn(r, c)) mark = 2;

            var face = (mark === 1) ? selc : (mark === 2 ? hnc : bgc);

            // drawPoly(pts, fill, lineW, lineColor) TÔ ĐẶC được với đa giác lồi.
            // drawSolidPoly thì tuyệt đối không đụng — nó chết im trong release.
            // ON_CELL_RADIUS = 0 -> onRoundRect kẹp về 0,5, tức góc vuông.
            dn.drawPoly(onRoundRect(cx - h, cy - h, h * 2, h * 2, ON_CELL_RADIUS, 2),
                        face, mark ? 2.6 : 2.2,
                        mark ? cc.color(255, 255, 255, 235) : stc);
        }
    },

    _hintOn: function (r, c) {
        var h = this._hint;
        if (!h || this._t > this._hintUntil) return false;
        return (h.a.r === r && h.a.c === c) || (h.b.r === r && h.b.c === c);
    },

    // ── thao tác ────────────────────────────────────────────────────

    _initInput: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!self._ready) return false;
                var loc = touch.getLocation();

                // Bảng kết màn: chỉ ăn chạm TRONG hai nút. Bản trước bấm đâu cũng
                // qua màn, nên chạm thừa của cú bấm cuối ván nuốt luôn cả bảng —
                // người chơi chưa kịp thấy mình được bao nhiêu coin.
                if (self._state === 'over' || self._state === 'clear') {
                    self._onOverlayTap(loc);
                    return true;
                }
                // Tạm dừng thì NUỐT hết chạm và chỉ nghe bốn nút của bảng: bàn cờ
                // vẫn nhìn thấy qua nền mờ #bb000000, không chặn ở đây là người
                // chơi bấm xuyên qua bảng và chọn được quân trong lúc đang dừng.
                if (self._state === 'pause') { self._onPauseTap(loc); return true; }
                if (self._state !== 'play') return true;   // 'waitad': đứng yên

                for (var i = 0; i < self._hit.length; i++) {
                    var b = self._hit[i];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        self._onButton(b.act);
                        return true;
                    }
                }
                var cell = onCellAt(self._L, loc.x, loc.y);
                if (cell) { self._onCell(cell.r, cell.c); return true; }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);
        this._initKeyBack();
    },

    /**
     * ═══ PHÍM BACK CỨNG TRONG VÁN ═══
     *
     * Bắt buộc phải có, không phải cho tiện: AppActivity không nạp chồng
     * onBackPressed, nên phím back mà JS không ăn sẽ rơi xuống mặc định của
     * Activity — tức finish(), đóng hẳn app giữa ván. Trên máy test cái lộ ra
     * ngay sau đó là app nằm dưới trong ngăn xếp, nhìn hệt như app tự nhảy sang
     * game khác.
     *
     * Back = đúng nút PAUSE, không phải nút thoát: giữa ván mà một phím lỡ tay
     * ném thẳng người chơi về sảnh thì mất cả bàn cờ lẫn thời gian. Muốn ra thì
     * qua EXIT trong bảng tạm dừng. Đang dừng thì back là chơi tiếp, để phím có
     * đường lùi đối xứng.
     *
     * Các trạng thái khác cố ý KHÔNG nhận:
     *   'over'/'clear' — bảng kết ván có nút riêng, và ở đó back rất dễ là cú bấm
     *                    thừa nối sau cú bấm cuối ván.
     *   'waitad'       — quảng cáo đang chạy, chạm gì cũng đứng yên (xem _initInput).
     */
    _initKeyBack: function () {
        var self = this;
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (self._dead || !self._ready) return;
                if (self._state === 'pause') { self._setPause(false); return; }
                if (self._state === 'play') self._setPause(true);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onCell: function (r, c) {
        var idx = onIdx(this._board, r, c);
        if (!this._board.g[idx]) return;              // ô trống: bỏ qua hẳn

        // Bấm lại đúng quân đang chọn = bỏ chọn. Có nhánh này vì không có nó thì
        // người chơi chọn nhầm sẽ phải chọn bừa một quân khác để thoát, và cú
        // chọn bừa đó lại làm đứt chuỗi.
        if (this._sel && this._sel.r === r && this._sel.c === c) {
            this._sel = null;
            this._redrawCells();
            OnetSoundEngine.playUnselect();
            return;
        }

        if (!this._sel) {
            this._sel = { r: r, c: c };
            this._redrawCells();
            OnetSoundEngine.playSelect();
            return;
        }

        var a = this._sel;
        var path = onMatch(this._board, a.r, a.c, r, c);
        if (!path) {
            // Không nối được: chuyển hẳn lựa chọn sang quân vừa bấm thay vì bỏ
            // trắng. Người chơi hầu như luôn định chọn quân mới, và bắt họ bấm
            // hai lần là cướp mất thời gian trong một game tính giờ.
            this._sel = { r: r, c: c };
            this._chain = 0;
            this._redrawCells();
            OnetSoundEngine.playDeny();
            return;
        }

        this._takePair(a, { r: r, c: c }, path);
    },

    _takePair: function (a, b, path) {
        var B = this._board;
        onRemovePair(B, a.r, a.c, b.r, b.c);
        this._popTile(onIdx(B, a.r, a.c));
        this._popTile(onIdx(B, b.r, b.c));

        this._sel = null;
        this._hint = null;
        this._pairs++;
        this._chain++;
        if (this._chain > this._bestChain) this._bestChain = this._chain;
        this._score += ON_PT_PER_PAIR;      // j5/d.java:385 -> L += 20

        this._drawPath(path);
        OnetSoundEngine.playMatch(this._chain);

        if (onRemaining(B) === 0) { this._redrawCells(); this._levelClear(); return; }

        // Bế tắc thì TỰ xáo, đúng bản gốc (j5/a.java n() trả null -> gọi a()).
        // Khác một chỗ đã khai: seed thật, không phải new Random(1L).
        if (!onHasMove(B)) {
            onShuffleUntilMove(B, Math.random);
            this._shuffles++;
            this._spawnAll();
            OnetSoundEngine.playShuffle();
            this._say('SHUFFLED!', 'ok');
        }
        this._redrawCells();
        this._refreshHUD();
    },

    /**
     * Quân biến mất: phóng to một nhịp rồi GỠ khỏi cây node.
     *
     * Phóng to chứ không mờ dần vì setOpacity không tin được trên JSB này. Nhân
     * với scale HIỆN TẠI chứ không đặt 1.35 tuyệt đối: sprite đã bị co sẵn từ
     * 128 px xuống cỡ ô, đặt tuyệt đối là quân phình ra gấp ba trước khi biến.
     */
    _popTile: function (idx) {
        var sp = this._sp[idx];
        if (!sp) return;
        delete this._sp[idx];
        var s = sp.getScale();
        sp.runAction(cc.sequence(
            cc.scaleTo(0.10, s * 1.30),
            cc.removeSelf()
        ));
    },

    /**
     * ═══ ĐƯỜNG NỐI: BỎ TIA SÉT, VỀ ĐÚNG NÉT ĐỎ CỦA BẢN GỐC ═══
     *
     * Bản gốc, đọc từ code chứ không đoán:
     *   j5/v.java onDraw   -> drawLine từng đoạn, KHÔNG zic-zac
     *   j5/d.java:326      -> paint.setStrokeWidth(5.0f)
     *   j5/d.java:325      -> paint.setColor(R.color.me)  = #d24d57
     *                         paint.setStrokeCap(Cap.ROUND)
     *   j5/d.java (postDelayed trong onClick) -> xoá sau 250 ms
     *
     * Bản trước ở đây là một TIA SÉT XANH LƠ ba lớp có zic-zac, và tự khai trong
     * chú thích rằng nó làm theo ẢNH QUẢNG CÁO chứ không theo code. Yêu cầu mới
     * là "giống hệt bản gốc", nên tia sét bị gỡ: đường giờ là các đoạn thẳng nối
     * đúng đỉnh onFindPath trả về, màu #d24d57, dày 5, đầu tròn.
     *
     * Giữ lại đúng MỘT thứ của bản cũ: một lớp quầng cùng màu, alpha thấp, dày
     * gấp 2,4. Không phải để "phát sáng" mà để nét đỏ không biến mất khi nó chạy
     * ngang qua ô #dadfe1 (đỏ trên xám nhạt tương phản kém hẳn đỏ trên nền đen).
     * Quầng cùng màu nên mắt vẫn đọc ra một nét đỏ duy nhất.
     *
     * drawSegment nhận BÁN KÍNH (không phải bề dày) và tự bo tròn hai đầu, khớp
     * Cap.ROUND của bản gốc — nhờ thế các đoạn nối nhau không hở khớp ở đỉnh rẽ.
     */
    _drawPath: function (path) {
        var L = this._L, dn = this._lineDn;
        var i;
        dn.clear();

        var pts = [];
        for (i = 0; i < path.length; i++) {
            pts.push(cc.p(onCellCX(L, path[i].c), onCellCY(L, path[i].r)));
        }

        var body = cc.color(ON_C_LINE[0], ON_C_LINE[1], ON_C_LINE[2], 255);
        var halo = cc.color(ON_C_LINE[0], ON_C_LINE[1], ON_C_LINE[2], 110);
        var rad = ON_LINE_W / 2;                      // j5/d.java:326 -> 5f

        for (i = 0; i + 1 < pts.length; i++) {
            dn.drawSegment(pts[i], pts[i + 1], rad * 2.4, halo);
        }
        for (i = 0; i + 1 < pts.length; i++) {
            dn.drawSegment(pts[i], pts[i + 1], rad, body);
        }

        this._lineUntil = this._t + ON_LINE_MS / 1000;
    },

    /**
     * Bật tấm biển báo giữa bàn. kind quyết định màu, xem _buildToast (#282).
     *
     *   'ok'   xanh lá  — việc đã xong (SHUFFLED, +30s)
     *   'bad'  đỏ       — chặn đứng người chơi (NO COINS, NO MOVE)
     *   thiếu  xanh lam — tin trung tính
     *
     * Bề rộng tấm biển đo TỪ CHỮ THẬT (getContentSize sau setString) chứ không
     * nhân số ký tự với một hằng: "+30s" và "SHUFFLED!" lệch nhau hơn hai lần, và
     * font Baloo 2 không phải font đều chữ. Đo sai là chữ tràn ra khỏi nền.
     */
    _say: function (msg, kind) {
        var c = (kind === 'ok')  ? ON_C_EMERALD
              : (kind === 'bad') ? ON_C_LINE
              : ON_C_MAIN;

        this._toast.setString(msg);
        this._toast.setColor(cc.color(255, 255, 255));

        var tw = this._toast.getContentSize().width;
        var th = this._toast.getContentSize().height;
        if (!(tw > 0)) tw = msg.length * 17;          // JSB đo hụt: đỡ bằng ước lượng
        if (!(th > 0)) th = 34;

        var padX = 26, padY = 13;
        var w = Math.ceil(tw) + padX * 2;
        var h = Math.ceil(th) + padY * 2;
        var x0 = -w / 2, y0 = -h / 2;

        var dn = this._toastBox;
        dn.clear();
        // Nền: gần đen, ĐẶC. Trong suốt là chữ lại lẫn vào quân cờ bên dưới —
        // đúng cái làm bản trước khó đọc.
        dn.drawPoly(onRoundRect(x0, y0, w, h, 10, 4),
                    cc.color(16, 20, 26, 246), 2.5,
                    cc.color(c[0], c[1], c[2], 255));
        // Vệt màu bên trái: đọc được loại tin trước cả khi kịp đọc chữ.
        var cc4 = cc.color(c[0], c[1], c[2], 255);
        dn.drawPoly(onRoundRect(x0 + 7, y0 + 8, 6, h - 16, 3, 3), cc4, 1, cc4);

        // Bật ra bằng scale. ccui.Text không mờ được trên JSB này nên chuyển động
        // là thứ DUY NHẤT còn dùng được để hút mắt — xem _buildToast.
        this._toastNode.stopAllActions();
        this._toastNode.setVisible(true);
        this._toastNode.setScale(0.55);
        this._toastNode.runAction(cc.sequence(
            cc.scaleTo(0.09, 1.06),
            cc.scaleTo(0.07, 1.00)
        ));
        this._toastUntil = this._t + 1.2;
    },

    // ── vật phẩm ────────────────────────────────────────────────────

    /**
     * Một nút vật phẩm: có sẵn thì dùng, hết thì MUA NGAY rồi dùng luôn.
     *
     * Gộp mua-và-dùng vào một cú chạm là cố ý: game đang chạy đồng hồ, bắt người
     * chơi mở cửa hàng giữa màn là bắt họ trả bằng thứ đắt nhất trong game này.
     * Vẫn không có nguy cơ tiêu nhầm tiền lớn — giá cao nhất là 50 coin, dưới
     * thu nhập một màn.
     */
    _onButton: function (act) {
        if (act === 'back')  { this._quitToLobby(); return; }
        if (act === 'pause') { this._setPause(true); return; }
        if (act.indexOf('use:') !== 0) return;
        var id = act.slice(4);

        // Gợi ý còn suất miễn phí thì tiêu suất đó trước. Suất nằm trong hồ sơ
        // (3 lượt cho cả hồ sơ, không hồi theo màn — xem ON_FREE_HINTS), nên
        // useFreeHint() vừa kiểm vừa trừ vừa ghi đĩa trong một lượt: tách ra
        // "kiểm rồi trừ" là mở đúng cái khe cho hai cú chạm nhanh tiêu một lượt.
        //
        // TIÊU SAU KHI GỢI Ý THÀNH CÔNG, không tiêu trước: _doHint trả false khi
        // bàn đã bế tắc (không còn cặp nào), và nuốt một lượt trong ba lượt của
        // cả hồ sơ để đổi lấy dòng chữ "NO MOVE" là kiểu mất mát người chơi nhớ
        // rất lâu. Bản trước trừ trước rồi mới gọi nên dính đúng chuyện đó.
        if (id === 'hint' && ONProfile.freeHints() > 0) {
            if (this._doHint()) {
                ONProfile.useFreeHint();
                this._refreshHUD();
            }
            return;
        }
        if (!ONProfile.useProp(id)) {
            if (!ONProfile.buyProp(id)) { OnetSoundEngine.playDeny(); this._say('NO COINS', 'bad'); return; }
            ONProfile.useProp(id);
            Analytics.logEvent('on_buy_' + id, 'count');
        }
        Analytics.logEvent('on_use_' + id, 'count');
        if (id === 'hint') this._doHint();
        else if (id === 'shuffle') this._doShuffle();
        else if (id === 'time') this._doTime();
    },

    /** Trả true nếu ĐÃ chỉ được một cặp — người gọi lấy đó làm mốc để trừ lượt. */
    _doHint: function () {
        var p = onFindPair(this._board);
        if (!p) { OnetSoundEngine.playDeny(); this._say('NO MOVE', 'bad'); return false; }
        this._hint = p;
        this._hintUntil = this._t + 2.0;
        this._sel = null;
        this._redrawCells();
        this._refreshHUD();
        OnetSoundEngine.playHint();
        return true;
    },

    _doShuffle: function () {
        // ═══ LỖI "BẤM SHUFFLE KHÔNG THẤY GÌ" ═══
        //
        // onShuffleUntilMove CHỈ xáo khi bàn đã bế tắc — đúng cho cú tự cứu ở
        // _takePair, nhưng sai ở đây: người chơi vừa trả 35 coin cho một bàn
        // đang còn nước đi, hàm thấy còn nước nên không xáo lần nào, và màn hình
        // đứng y nguyên. Xáo THẬT một lần trước, rồi mới nhờ onShuffleUntilMove
        // bảo đảm thế mới vẫn còn nước.
        //
        // Phần thứ hai của cùng lỗi đó nằm ở nút: ba nút vật phẩm trước đây cùng
        // hiện một ảnh mũi tên đỏ (tiền tố tên ảnh sai, xem ON_BOOSTERS trong
        // OnetDefs.js), nên người chơi bấm SHUFFLE thật ra không chắc mình đang
        // bấm nút nào. Sửa cả hai mới hết triệu chứng.
        onShuffleGrid(this._board, Math.random);
        onShuffleUntilMove(this._board, Math.random);
        this._sel = null;
        this._hint = null;
        this._spawnAll();
        this._redrawCells();
        this._refreshHUD();
        OnetSoundEngine.playShuffle();
        this._say('SHUFFLED!', 'ok');
    },

    _doTime: function () {
        this._timeLeft += ON_TIME_BONUS;         // strings.xml -> "+30 Seconds"
        // Không cho vượt quá tổng thời gian ban đầu? KHÔNG chặn: người chơi đã
        // trả 50 coin, cắt bớt phần họ mua là chỗ dễ mất lòng tin nhất. Thanh
        // giờ tự kẹp ở 100% khi vẽ (xem _drawBar).
        this._refreshHUD();
        this._drawBar();
        OnetSoundEngine.playAddTime();
        this._say('+' + ON_TIME_BONUS + 's', 'ok');
    },

    // ── kết màn ─────────────────────────────────────────────────────

    _levelClear: function () {
        this._state = 'clear';
        this._lineDn.clear();

        var remain = Math.max(0, Math.floor(this._timeLeft));
        var stars = onStars(remain, this._total);
        var coins = onLevelCoins(true, stars, this._pairs, this._def.pairs);

        ONProfile.addCoins(coins);
        ONProfile.addStars(stars);
        ONProfile.advance(this._mode, this._level);
        this._bumpCareer();
        this._writeMissions(true, stars, remain);

        Analytics.logEvent('on_level_clear', 'count');
        OnetSoundEngine.playLevelClear();

        this._setOverlay(true, true, stars, coins, remain);
        this._refreshHUD();
    },

    /**
     * Hết giờ. Mời xem quảng cáo hồi sinh trước khi chốt màn.
     *
     * 'waitad' không khớp nhánh nào trong onTouchBegan, nên màn hình tự đứng yên
     * trong lúc popup còn đó — cùng cách với Block Rush và Brick Quest.
     *
     * KHÔNG dùng CasualAds.gameOver, dù nó dựng đúng cái popup này. Van 60 giây bên
     * Java (MyGameAds.passesGates, minAdIntervalSeconds = 60, đo bằng
     * elapsedRealtime) chạy theo luật: quảng cáo chèn nào chiếu được TRƯỚC sẽ đóng
     * dấu mốc và khoá mọi lần xin trong 60 giây sau đó. gameOver nhét một cú
     * roundEnded vào nhánh GIVE UP, tức ngay giây đồng hồ vừa cạn. Cú đó thắng, và
     * cú ở _onOverlayTap — chỗ ta CỐ Ý chọn, vì lúc đó người chơi đã đọc xong bảng
     * kết màn và đang chủ động chạm để đi tiếp — nằm cách đó vài giây nên LUÔN bị
     * van chặn. Tức chỗ chiếu chính thức của game này chưa từng chạy lần nào.
     *
     * Giờ nhánh GIVE UP đi thẳng sang _endGame (chỉ mở bảng kết màn), quảng cáo
     * chèn để dành nguyên cho cú chạm vào bảng đó.
     *
     * Nhánh WATCH vẫn qua CasualAds._playRevive, và vẫn phải qua: trong đó có suất
     * hồi sinh (một màn một lần, tiêu TRƯỚC khi chiếu) và đồng hồ 15 giây cho ca
     * callback đóng không bao giờ tới.
     *
     * Hai callback dưới đây quay về SAU khi quảng cáo hồi sinh chạy xong, tức có
     * thể là 30 giây nữa. Trong 30 giây đó người chơi bấm BACK là layer đã ra khỏi
     * scene, mà _revive() thì gọi _refreshHUD()/_drawBar() — cả hai đều vẽ vào
     * DrawNode. Chốt _dead ở đây rẻ hơn nhiều so với đi vá từng hàm vẽ.
     */
    _timeUp: function () {
        var self = this;
        this._state = 'waitad';
        this._sel = null;
        this._lineDn.clear();
        this._redrawCells();
        OnetSoundEngine.playGameOver();

        var toEnd = function () { if (self._dead) return; self._endGame(); };

        // Hết suất hồi sinh hoặc kho rewarded trống thì đừng mở popup mời một thứ
        // bấm vào không có gì xảy ra.
        if (!CasualAds.canRevive()) { toEnd(); return; }

        _showRevivePopup(this,
            function () {
                CasualAds._playRevive(
                    function () { if (self._dead) return; self._revive(); },
                    toEnd);
            },
            toEnd);
    },

    /**
     * Hồi sinh: cộng thêm 2 lần mốc +30 giây của bản gốc = 60 giây.
     *
     * Gấp đôi vật phẩm mua bằng coin, và có lý do: người chơi vừa xem trọn một
     * quảng cáo có thưởng, tức đã trả đắt hơn 50 coin. Cho đúng 30 giây thì lần
     * sau họ mua vật phẩm chứ không xem quảng cáo, mà 60 giây thì vẫn không đủ
     * dọn sạch một bàn còn nhiều quân — nó chỉ cứu được người đã gần xong.
     */
    _revive: function () {
        this._timeLeft = ON_TIME_BONUS * 2;
        this._state = 'play';
        this._lastTick = Math.ceil(this._timeLeft);
        this._chain = 0;
        this._refreshHUD();
        this._drawBar();
        Analytics.logEvent('on_revive', 'count');
    },

    _endGame: function () {
        this._state = 'over';
        var coins = onLevelCoins(false, 0, this._pairs, this._def.pairs);
        ONProfile.addCoins(coins);
        this._bumpCareer();
        this._writeMissions(false, 0, 0);
        Analytics.logEvent('on_game_over', 'count');
        this._setOverlay(true, false, 0, coins, 0);
        this._refreshHUD();
    },

    _bumpCareer: function () {
        var n = this._loadInt(ON_CAREER_KEY) + 1;
        this._saveInt(ON_CAREER_KEY, n);
        // Màn cao nhất đã CHẠM tới, gộp mọi độ khó — chỉ để khoe, tiến độ thật
        // nằm trong ONProfile theo từng độ khó.
        var hi = this._loadInt(ON_PROGRESS_KEY);
        if (this._level > hi) this._saveInt(ON_PROGRESS_KEY, this._level);
    },

    /**
     * Ghi tiến độ nhiệm vụ ngày.
     *
     * Ghi ở ĐÂY chứ không ghi dần trong lúc chơi: ghi dần là mỗi cặp một lần
     * đụng localStorage, mà localStorage trên JSB ghi đồng bộ xuống ổ — 72 lần
     * ghi ổ trong một màn tính giờ.
     *
     * Kiểu ghi ('max' hay 'add') HỎI Profile chứ không viết cứng ở đây. Bảng
     * nhiệm vụ nằm trong Profile; chép kiểu ghi sang file này là dựng sẵn một
     * chỗ để hai bên lệch nhau về sau mà không ai thấy.
     */
    _writeMissions: function (won, stars, remain) {
        var run = {
            pairs: this._pairs,
            level: won ? 1 : 0,
            stars: won ? stars : 0,
            chain: this._bestChain,
            fast:  won ? remain : 0,
            play:  1
        };
        for (var type in run) {
            if (!run.hasOwnProperty(type)) continue;
            ONProfile.missionProgress(type, run[type], ONProfile.missionMode(type));
        }
    },

    /**
     * Bảng kết màn — dựng lại theo layout/game_view_over.xml của bản gốc.
     *
     * Bản gốc KHÔNG có tấm thẻ trắng ở giữa. Nó là:
     *   nền           #bb000000  (đen alpha 187 phủ kín màn)
     *   tiêu đề       TextView trắng, đậm, có shadow đen (dx 4, dy 4, radius 6)
     *   nút           FButton — mặt #3eadeb, gờ dưới #3493c8, chữ @color/main
     *
     * Bản trước ở đây dựng một tấm thẻ TRẮNG bo góc 20 với chữ tối bên trong.
     * Trên nền màn chơi sáng thì hợp; trên nền đen mới thì tấm thẻ trắng là mảng
     * chói nhất từng xuất hiện trong game, và nó không có ở bản gốc. Gỡ.
     *
     * Bóng chữ làm bằng cách vẽ chính chuỗi đó thêm một lần màu đen, lệch 3 đơn
     * vị — JSB không có setShadow cho ccui.Text. Rẻ và giống hệt.
     *
     * Dựng một lần rồi bật/tắt visible — không dựng lại mỗi màn, và nhất là
     * không dựng trong update.
     */
    /**
     * ═══ BẢNG MENU — CHÉP layout/game_view_pause.xml, TRỪ ĐỘ MỜ ═══
     *
     * File gốc, đọc ra được ba điều và làm theo hai:
     *   1. android:background="#bb000000" — màn chơi vẫn nhìn thấy mờ phía sau.
     *      ĐÂY LÀ ĐIỀU DUY NHẤT CỐ Ý LÀM KHÁC BẢN GỐC, xem mục bên dưới.
     *   2. KHÔNG có thẻ nền/card nào bọc cụm nút — chữ và nút nằm thẳng trên nền
     *      mờ. Đây là điều dễ làm sai nhất: thêm một cái card bo góc vào là ra
     *      giao diện của game khác.
     *   3. Tiêu đề trắng đậm có shadowDx=4 shadowDy=4 shadowRadius=6. JSB không
     *      có bóng chữ, nên vẽ HAI ccui.Text chồng nhau, lớp dưới màu đen lệch
     *      +3/-3 — đúng cách bảng kết màn đang làm.
     *
     * ═══ VÌ SAO CHE KÍN CHỨ KHÔNG MỜ ═══
     * Chủ dự án: "chỗ pause để là menu, cố ý che bàn chơi đi tránh user cheat ấn
     * pause rồi nhìn".
     *
     * Onet tính giờ, mà tìm cặp giống nhau là việc của MẮT chứ không phải của
     * tay. Nền #bb000000 vẫn đọc được cả bàn — người chơi chỉ cần bấm MENU là có
     * thời gian vô hạn để soi, rồi bấm RESUME và nối ngay. Đồng hồ thành vô
     * nghĩa, và bảng xếp hạng theo đó cũng vô nghĩa.
     *
     * Nên nền ở đây ĐẶC (alpha 255) chứ không mờ. Bảng vẫn ghi rõ màn mấy, đã
     * được bao nhiêu cặp, đồng hồ đang dừng — tức mọi thông tin cần để "nghĩ"
     * đều còn, chỉ riêng THẾ BÀN là không. Đúng chỗ cần chặn.
     *
     * Màu nền đặc lấy ON_C_PRESS (#353b47, nền nút của path_rectangle.xml gốc)
     * chứ KHÔNG lấy ON_C_GAME_BG: màn chơi vốn đã đen thuần, tô thêm một tấm đen
     * đặc lên thì người chơi không phân biệt được "menu đang mở" với "app vừa
     * treo". Xám xanh đậm này khác hẳn nền chơi nên vừa nhìn là biết đang ở một
     * màn hình khác.
     *
     * Bốn nút, tất cả đều mang ảnh gốc:
     *   RESUME -> on_btn_play.png       (tam giác — tiếp tục)
     *   REPLAY -> on_btn_replay.png     (mũi tên vòng — chơi lại từ đầu màn)
     *   SOUND  -> on_music_on/off.png   (cái LOA, đổi ảnh theo trạng thái)
     *   EXIT   -> on_btn_exit.png       (mũi tên ra khỏi khung — về sảnh)
     *
     * ═══ HAI CẶP ẢNH ÂM THANH BỊ ĐẶT TÊN NGƯỢC NHAU ═══
     * Đã soi mắt cả bốn file, và tên trong repo KHÔNG khớp cái ảnh vẽ gì:
     *     on_music_on.png / on_music_off.png -> cái LOA (và loa gạch chéo)
     *     on_sfx_on.png   / on_sfx_off.png   -> NỐT NHẠC
     * Tức đúng ra phải gọi ngược lại: loa là hiệu ứng, nốt nhạc là nhạc nền.
     * Nút này chỉnh hiệu ứng âm thanh (OnetSoundEngine.setMuted) nên phải lấy
     * CÁI LOA, tức phải gọi 'music_on'/'music_off'. Trông sai trong code nhưng
     * ra ĐÚNG trên màn hình — thà thế còn hơn đổi tên file, vì đổi tên là mọi
     * bản clone đang chạy phải tải lại toàn bộ blob.
     * Cặp nốt nhạc vì thế còn nằm không, và sẽ còn nằm không cho tới khi có
     * quyết định nhúng nhạc nền res/raw/music.mp3 (785 KB) của bản gốc.
     *
     * ═══ VÌ SAO DỰNG LẠI MỖI LẦN MỞ, KHÔNG DỰNG SẴN MỘT LẦN ═══
     * Nút SOUND phải đổi ảnh loa theo trạng thái tắt/bật. Đổi ảnh của một sprite
     * đã dựng đòi phải giữ tham chiếu rồi setTexture — mà bảng này mở vài giây
     * một lần chứ không phải mỗi khung hình, nên dựng lại cả cụm (4 sprite + 6
     * dòng chữ) là rẻ hơn nhiều so với việc phải giữ đúng trạng thái sống của
     * từng sprite qua các lần reset màn.
     */
    _setPause: function (on) {
        if (!on) {
            if (this._pauseNode) { this._pauseNode.removeFromParent(true); this._pauseNode = null; }
            this._pauseHit = [];
            if (this._state === 'pause') this._state = 'play';
            return;
        }
        if (this._state !== 'play') return;
        this._state = 'pause';
        if (this._pauseNode) this._pauseNode.removeFromParent(true);

        var W = this._W, H = this._H, self = this;
        this._pauseNode = new cc.Node();
        this.addChild(this._pauseNode, 45);   // dưới bảng kết màn (50), trên tất cả còn lại
        this._pauseHit = [];

        var dn = new cc.DrawNode();
        // ĐẶC, không mờ — xem mục "vì sao che kín" ở chú thích trên. Vẽ hai lớp:
        // đen kín trước để chắc chắn không sót một khe nào của bàn cờ lọt qua,
        // rồi lớp xám xanh đè lên cho ra dáng một màn hình menu.
        dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 255));
        dn.drawSolidRect(cc.p(0, 0), cc.p(W, H),
                         cc.color(ON_C_PRESS[0], ON_C_PRESS[1], ON_C_PRESS[2], 255));
        this._pauseNode.addChild(dn, 0);

        var mkTxt = function (str, x, y, size, color) {
            var t = new ccui.Text(str, ON_FONT, size);
            t.setAnchorPoint(cc.p(0.5, 0.5));
            t.setPosition(x, y);
            t.setColor(color);
            self._pauseNode.addChild(t, 2);
            return t;
        };

        var cy = Math.floor(H / 2);
        mkTxt('MENU', W / 2 + 3, cy + 96 - 3, 40, cc.color(0, 0, 0, 200));
        mkTxt('MENU', W / 2,     cy + 96,     40, cc.color(255, 255, 255));
        mkTxt('LEVEL ' + this._level + '   ' + this._pairs + '/' + this._def.pairs + ' PAIRS',
              W / 2, cy + 56, 18,
              cc.color(ON_C_TEXT_LIGHT_DIM[0], ON_C_TEXT_LIGHT_DIM[1], ON_C_TEXT_LIGHT_DIM[2]));

        // Bốn nút một HÀNG NGANG, không phải cột dọc như bản gốc: bản gốc là màn
        // dọc, còn đây cao 500 đơn vị — bốn nút cao 52 xếp dọc là 244 đơn vị, đè
        // cả lên tiêu đề.
        var bw = 140, bh = 62, gap = 14;
        var acts = [
            { act: 'p:resume', name: 'RESUME', ico: 'btn_play' },
            { act: 'p:replay', name: 'REPLAY', ico: 'btn_replay' },
            // 'music_on'/'music_off' = cái LOA. Xem chú thích tên ngược ở trên.
            { act: 'p:sfx',    name: OnetSoundEngine.muted() ? 'SOUND OFF' : 'SOUND ON',
              ico: OnetSoundEngine.muted() ? 'music_off' : 'music_on' },
            { act: 'p:exit',   name: 'EXIT', ico: 'btn_exit' }
        ];
        var total = bw * acts.length + gap * (acts.length - 1);
        var bx0 = Math.floor((W - total) / 2), by = cy - 66;
        // Bốn nút rộng 140 + 3 khe 14 = 602 đơn vị. Máy hẹp nhất là 667 nên vẫn
        // vừa, nhưng co lại cho chắc nếu có tỉ lệ lạ hơn.
        if (total > W - 24) {
            bw = Math.floor((W - 24 - gap * (acts.length - 1)) / acts.length);
            total = bw * acts.length + gap * (acts.length - 1);
            bx0 = Math.floor((W - total) / 2);
        }

        var fbc = cc.color(ON_C_FBTN[0], ON_C_FBTN[1], ON_C_FBTN[2]);
        var shc = cc.color(ON_C_FBTN_SHADOW[0], ON_C_FBTN_SHADOW[1], ON_C_FBTN_SHADOW[2]);
        for (var i = 0; i < acts.length; i++) {
            var bx = bx0 + i * (bw + gap);
            // Kiểu FButton: gờ dưới cùng màu tối hơn thò ra 4 đơn vị, mặt đè lên.
            dn.drawPoly(onRoundRect(bx, by - 4, bw, bh + 4, 5, 3), shc, 1, shc);
            dn.drawPoly(onRoundRect(bx, by, bw, bh, 5, 3), fbc, 1, fbc);
            try {
                var ico = ONAssets.makeUI(acts[i].ico, 33);
                ico.setPosition(bx + bw / 2, by + bh - 22);
                ico.stopAllActions();
                this._pauseNode.addChild(ico, 1);
            } catch (ex) {}
            mkTxt(acts[i].name, bx + bw / 2, by + 14, 15, cc.color(255, 255, 255));
            this._pauseHit.push({ x: bx, y: by - 4, w: bw, h: bh + 4, act: acts[i].act });
        }

        // Nhắc rằng đồng hồ ĐANG DỪNG. Không có dòng này thì người chơi mở bảng
        // xong vẫn hoảng, và cái hoảng đó làm hỏng đúng công dụng của nút menu.
        // Nói luôn cả chuyện bàn bị giấu: người chơi thấy bàn biến mất mà không
        // ai giải thích thì tưởng game lỗi, chứ không hiểu là cố ý.
        mkTxt('TIMER IS PAUSED  •  BOARD HIDDEN', W / 2, by - 36, 15,
              cc.color(ON_C_TEXT_LIGHT_DIM[0], ON_C_TEXT_LIGHT_DIM[1], ON_C_TEXT_LIGHT_DIM[2]));
    },

    /** Chạm khi đang tạm dừng. Trượt ra ngoài mọi nút = không làm gì (KHÔNG tự đóng). */
    _onPauseTap: function (loc) {
        var i, b;
        for (i = 0; i < this._pauseHit.length; i++) {
            b = this._pauseHit[i];
            if (loc.x < b.x || loc.x > b.x + b.w || loc.y < b.y || loc.y > b.y + b.h) continue;
            if (b.act === 'p:resume') { this._setPause(false); return; }
            if (b.act === 'p:replay') {
                // Chơi lại ĐÚNG màn này. _reset() đọc this._level nên không cần
                // đụng gì tới hồ sơ; nó cũng tự đặt _state về 'play'.
                this._setPause(false);
                this._reset();
                return;
            }
            if (b.act === 'p:sfx') {
                // Qua ONProfile chứ không gọi thẳng engine: phải NHỚ được sang
                // lần mở app sau, xem chú thích p.muted trong OnetProfile.js.
                ONProfile.setMuted(!OnetSoundEngine.muted());
                // Dựng lại bảng để nút đổi ảnh loa. _setPause(true) chặn khi state
                // khác 'play' nên phải trả về 'play' trước.
                this._state = 'play';
                this._setPause(true);
                return;
            }
            if (b.act === 'p:exit') { this._setPause(false); this._quitToLobby(); return; }
        }
    },

    /**
     * ═══ BẢNG KẾT MÀN — CHỮ TO HƠN VÀ CÓ NÚT THẬT ═══
     *
     * Chủ dự án: "màn hình tổng kết ván cũng nên để text to dễ nhìn hơn, sau 2
     * ván thì ấn chơi tiếp cho hiện ads 1 lần, thêm button x2 coin".
     *
     * Ba việc, và việc thứ hai gần như đã có sẵn: CasualAds.ROUNDS_PER_AD vốn
     * bằng 2 và _onOverlayTap vốn đã đi qua CasualAds.roundEnded, tức cứ hai ván
     * là một quảng cáo chèn — đúng nhịp anh muốn, chung cho cả app. Cái THIẾU là
     * chỗ để treo nó: bản trước bấm ĐÂU CŨNG được (nút chỉ là hình vẽ, không có
     * vùng chạm riêng), nên người chơi vuốt tay một cái là qua màn mà không kịp
     * đọc gì. Giờ có hai nút thật, hai vùng chạm riêng.
     *
     * ═══ VÌ SAO PHẢI VẼ LẠI MỖI LẦN MỞ ═══
     * Bản trước vẽ nền + nút MỘT LẦN trong nhánh khởi tạo rồi chỉ đổi chuỗi chữ.
     * Không dùng lại được nữa: nút X2 lúc có lúc không (xem hết quảng cáo rồi thì
     * nó phải biến mất), mà một cc.DrawNode đã vẽ thì không xoá riêng được một
     * hình — chỉ clear() được cả tấm. Nên tách hẳn phần vẽ ra _drawOverlay().
     */
    _setOverlay: function (on, won, stars, coins, remain) {
        if (!this._over) {
            var W = this._W, H = this._H;
            this._over = new cc.Node();
            this.addChild(this._over, 50);

            this._overDn = new cc.DrawNode();
            this._over.addChild(this._overDn);

            var cy = Math.floor(H / 2);
            // Cỡ chữ đã nâng một bậc theo lời anh: 34 -> 40 cho tiêu đề, 17 -> 21
            // cho cụm thông số. Màn ngang chỉ cao 500 nên đây là bậc cuối còn đủ
            // chỗ cho hàng huy chương và hai nút bên dưới.
            this._overBigSh = this._overText(W / 2 + 3, cy + 106 - 3, 40, cc.color(0, 0, 0, 200));
            this._overBig   = this._overText(W / 2,     cy + 106,     40, cc.color(255, 255, 255));
            this._overSub   = this._overText(W / 2,     cy + 8,      21,
                                             cc.color(ON_C_TEXT_LIGHT_DIM[0],
                                                      ON_C_TEXT_LIGHT_DIM[1],
                                                      ON_C_TEXT_LIGHT_DIM[2]));
            this._overTip   = this._overText(W / 2, 0, 18, cc.color(255, 255, 255));
            this._overX2    = this._overText(W / 2, 0, 18, cc.color(255, 255, 255));
            this._overX2Sub = this._overText(W / 2, 0, 12, cc.color(255, 255, 255, 210));

            // ═══ HÀNG SAO: HUY CHƯƠNG GỐC, KHÔNG PHẢI DẤU * ═══
            //
            // Bản trước ghi "***--  3/5" bằng chữ ASCII. Đọc được, nhưng đúng là
            // thứ chủ dự án chê "đơn giản quá": ở kích cỡ 17 thì dấu * nằm sát
            // đỉnh dòng còn dấu - nằm giữa dòng, cả cụm nhìn như lỗi phông.
            //
            // Bản gốc KHÔNG có ảnh ngôi sao (nó xài RatingBar của Android), nên
            // thay vì tự vẽ sao, mượn scores.png — cái huy chương bản gốc dùng
            // cho ĐIỂM. Nghĩa vẫn khớp: đây là mức hoàn thành của màn. Chưa đạt
            // thì cùng ảnh đó nhưng nhuộm xám và thu nhỏ, nên đếm được ngay số
            // huy chương sáng mà không cần đọc chữ.
            this._overStars = [];
            for (var si = 0; si < ON_STAR_MAX; si++) {
                try {
                    var ssp = ONAssets.makeUI('score', 30);
                    ssp.stopAllActions();
                    ssp.setPosition(W / 2 + (si - (ON_STAR_MAX - 1) / 2) * 38, cy + 56);
                    this._over.addChild(ssp);
                    this._overStars.push({ sp: ssp, s: ssp.getScale() });
                } catch (exs) {
                    // Thiếu ảnh thì thôi, bảng kết màn vẫn phải hiện được.
                }
            }
            this._overHit = [];
        }
        this._over.setVisible(!!on);
        if (!on) { this._overHit = []; return; }

        // Ghi lại thể loại ván để _drawOverlay và nhánh x2 dùng lại được mà không
        // phải truyền tay qua ba tầng.
        this._overWon   = !!won;
        this._overStar  = stars || 0;
        this._overCoins = coins || 0;
        this._overBonus = 0;        // coin được cộng thêm nhờ xem quảng cáo x2
        this._overAdBusy = false;
        this._drawOverlay();
    },

    /**
     * Vẽ toàn bộ ruột bảng kết màn theo trạng thái hiện tại, và dựng lại danh
     * sách vùng chạm. Gọi lại được: nhánh x2 gọi lần hai sau khi cộng thưởng.
     */
    _drawOverlay: function () {
        var W = this._W, H = this._H, cy = Math.floor(H / 2);
        var dn = this._overDn;
        var won = this._overWon;

        dn.clear();
        // Nền mờ chứ KHÔNG đặc như bảng MENU: ván đã xong, bàn cờ phía sau không
        // còn gì để lộ nữa. Nhìn thấy bàn trống dần phía sau còn là phần thưởng.
        dn.drawSolidRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 200));

        // ═══ HỘP NỀN ĐẶC CHO RUỘT BẢNG ═══
        //
        // Bản trước chỉ có lớp mờ ở trên, không có hộp. Anh soi máy thật và chốt
        // phải thêm: lớp mờ alpha 200 làm TỐI ô phía sau chứ không XOÁ nó, nên
        // dòng "PAIRS 0/4 / SCORE 0" nằm chồng lên mấy con vật — chữ xám trên
        // hình nhiều màu thì đọc rất mệt, đúng chỗ người chơi cần đọc nhất.
        //
        // Hộp vẽ NGAY SAU lớp mờ và TRƯỚC hai nút: cc.DrawNode vẽ theo thứ tự
        // gọi, đảo lại là hộp đè lên nút. Vì thế đoạn tính bề ngang hai nút phải
        // nằm trên hộp (xem ngay dưới) chứ không nằm ở chỗ cũ.
        //
        // Bề ngang CỐ ĐỊNH, không co theo việc có nút X2 hay không: bấm X2 xong
        // bảng vẽ lại, hộp co lại một nhịp thì cả bảng giật.
        var bh = 58, gap = 18, by = cy - 128;
        var showX2 = (this._overCoins > 0 && this._overBonus === 0);
        var wX2 = 200, wGo = 224;
        var totalW = showX2 ? (wX2 + gap + wGo) : wGo;
        // Máy hẹp nhất là 667 nên 442 luôn vừa; vẫn kẹp phòng tỉ lệ lạ.
        if (totalW > W - 24) {
            var k = (W - 24) / totalW;
            wX2 = Math.floor(wX2 * k); wGo = Math.floor(wGo * k);
            totalW = showX2 ? (wX2 + gap + wGo) : wGo;
        }
        var bx = Math.floor((W - totalW) / 2);

        // Mép trên chừa 16 trên đỉnh chữ tiêu đề (tâm cy+106, cỡ 40 -> đỉnh
        // cy+130); mép dưới chừa 18 dưới gờ nút (nút thấp nhất ở cy-132).
        var panW = Math.min(W - 32, Math.max(500, totalW + 58));
        var panX = Math.floor((W - panW) / 2);
        var panY = cy - 150, panH = 296;
        dn.drawPoly(onRoundRect(panX, panY, panW, panH, 14),
                    cc.color(ON_C_PRESS[0], ON_C_PRESS[1], ON_C_PRESS[2], 255), 2,
                    cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1],
                             ON_C_CELL_STROKE[2], 255));

        // Hàng huy chương chỉ có nghĩa khi THẮNG. Thua thì giấu hẳn chứ không
        // hiện năm cái xám: năm cái xám nằm đó trông như game bị lỗi mất ảnh.
        for (var i = 0; i < this._overStars.length; i++) {
            var it = this._overStars[i];
            it.sp.setVisible(won);
            if (!won) continue;
            if (i < this._overStar) {
                it.sp.setColor(cc.color(255, 255, 255));   // nhân với 1 = ảnh gốc
                it.sp.setScale(it.s);
            } else {
                it.sp.setColor(cc.color(64, 72, 86));      // nhuộm chìm vào nền
                it.sp.setScale(it.s * 0.78);
            }
        }

        var title = won ? ('LEVEL ' + this._level + ' CLEAR') : 'TIME UP';
        this._overBig.setString(title);
        this._overBigSh.setString(title);   // lớp bóng, phải luôn cùng chuỗi
        // Thắng thì hàng huy chương đã nói hộ dòng sao, nên phần chữ còn hai
        // dòng và phải tụt xuống cho khỏi đội vào huy chương.
        this._overSub.setPositionY(cy + (won ? -2 : 12));
        var total = this._overCoins + this._overBonus;
        this._overSub.setString(
            (won ? '' : ('PAIRS ' + this._pairs + '/' + this._def.pairs + '\n')) +
            'SCORE ' + this._score + '\n' +
            '+' + total + ' COINS' + (this._overBonus > 0 ? '  (X2)' : '')
        );

        // ── hai nút ─────────────────────────────────────────────────
        //
        // Nút giả kiểu FButton: mặt + gờ dưới cùng màu tối hơn thò ra 4 đơn vị,
        // đúng cách thư viện info.hoang8f vẽ. Viền vẽ CÙNG MÀU với mặt chứ không
        // để bề dày 0 — drawPoly với lineWidth = 0 cho kết quả không nhất quán
        // giữa các bản JSB.
        //
        // Nút X2 chỉ hiện khi ván này CÓ coin và người chơi CHƯA nhân đôi. Nhân
        // đôi xong thì nút biến mất chứ không xám lại: một nút xám nằm cạnh nút
        // CONTINUE chỉ tổ làm người chơi ngập ngừng, trong khi phần thưởng đã vào
        // ví rồi và dòng "(X2)" ở trên đã nói điều đó.
        // bh / by / showX2 / wX2 / wGo / bx đã tính ở đầu hàm, cùng chỗ với hộp
        // nền — hộp cần biết bề ngang hai nút để không hẹp hơn chúng.
        this._overHit = [];
        var self = this;
        var mkBtn = function (x, w, face, shadow, act) {
            dn.drawPoly(onRoundRect(x, by - 4, w, bh + 4, 6, 3), shadow, 1, shadow);
            dn.drawPoly(onRoundRect(x, by, w, bh, 6, 3), face, 1, face);
            self._overHit.push({ x: x, y: by - 4, w: w, h: bh + 4, act: act });
        };

        if (showX2) {
            // Vàng hướng dương cho nút thưởng, xanh cho nút đi tiếp: hai màu này
            // đều lấy từ values/colors.xml gốc, và khác nhau đủ để không ai bấm
            // nhầm nút quảng cáo khi chỉ định chơi tiếp.
            mkBtn(bx, wX2,
                  cc.color(ON_C_SUNFLOWER[0], ON_C_SUNFLOWER[1], ON_C_SUNFLOWER[2], 255),
                  cc.color(0xc8, 0xa0, 0x0c, 255), 'o:x2');
            this._overX2.setVisible(true);
            this._overX2Sub.setVisible(true);
            this._overX2.setString('X2 COINS');
            this._overX2.setPosition(bx + wX2 / 2, by + bh / 2 + 9);
            this._overX2.setColor(cc.color(0x3a, 0x2f, 0x00));
            this._overX2Sub.setString('WATCH AD  +' + this._overCoins);
            this._overX2Sub.setPosition(bx + wX2 / 2, by + bh / 2 - 12);
            this._overX2Sub.setColor(cc.color(0x5a, 0x4a, 0x00));
            bx += wX2 + gap;
        } else {
            this._overX2.setVisible(false);
            this._overX2Sub.setVisible(false);
        }

        mkBtn(bx, wGo,
              cc.color(ON_C_FBTN[0], ON_C_FBTN[1], ON_C_FBTN[2], 255),
              cc.color(ON_C_FBTN_SHADOW[0], ON_C_FBTN_SHADOW[1], ON_C_FBTN_SHADOW[2], 255),
              'o:go');
        this._overTip.setString(won ? 'NEXT LEVEL' : 'CONTINUE');
        this._overTip.setPosition(bx + wGo / 2, by + bh / 2);
    },

    /** Một dòng chữ của bảng kết màn. Thêm theo thứ tự gọi nên bóng phải gọi trước. */
    _overText: function (x, y, size, color) {
        var t = new ccui.Text('', ON_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x, y);
        t.setColor(color);
        this._over.addChild(t);
        return t;
    },

    /**
     * Chạm vào bảng kết màn.
     *
     * Thắng thì đi thẳng sang màn kế NGAY TRONG LỚP NÀY (không dựng lại scene):
     * qua màn là chuyện xảy ra hàng chục lần một buổi chơi, mà dựng lại scene là
     * nạp lại sảnh rồi lại nạp lại lớp chơi. Thua thì về sảnh — người chơi cần
     * cơ hội đổi độ khó hoặc mua vật phẩm trước khi thử lại.
     *
     * Cả hai nhánh đều đi qua CasualAds.roundEnded để quảng cáo chèn được đếm
     * đúng nhịp chung của cả app. Và đây là chỗ chiếu DUY NHẤT của game: _timeUp
     * trước kia còn bắn thêm một cú ở giây đồng hồ vừa cạn, cú đó luôn đóng dấu mốc
     * van 60 giây bên Java trước nên cú ở đây luôn bị chặn. Đã bỏ (xem _timeUp).
     * Đừng nhét quảng cáo trở lại vào khoảnh khắc hết giờ, sẽ vô hiệu hoá chỗ này.
     */
    _onOverlayTap: function (loc) {
        var i, b, act = null;
        var hits = this._overHit || [];
        for (i = 0; i < hits.length; i++) {
            b = hits[i];
            if (loc.x < b.x || loc.x > b.x + b.w || loc.y < b.y || loc.y > b.y + b.h) continue;
            act = b.act;
            break;
        }
        if (!act) return;                  // trượt ra ngoài nút: không làm gì
        if (act === 'o:x2') { this._onOverlayX2(); return; }

        var self = this;
        var won = (this._state === 'clear');
        this._state = 'waitad';
        CasualAds.roundEnded(function () {
            // Quảng cáo chèn xen vào giữa: lúc quay lại, layer có thể đã chết vì
            // người chơi bấm BACK trong lúc quảng cáo đang chiếu. _reset() dựng
            // lại toàn bộ bàn (DrawNode + hàng chục sprite) nên tuyệt đối không
            // được chạy trên xác layer.
            if (self._dead) return;
            if (won) {
                self._level = ONProfile.level(self._mode);
                self._reset();
            } else {
                self._quitToLobby();
            }
        });
    },

    /**
     * Nút X2 COINS của bảng kết màn: xem hết một quảng cáo thưởng thì được cộng
     * THÊM đúng số coin vừa nhận (tức thành gấp đôi).
     *
     * Ba điều phải giữ đúng, cả ba đều đã cắn ở game khác một lần:
     *   1. Đặt _state = 'waitad' trong lúc quảng cáo chạy. Không có nó thì chạm
     *      vào màn quảng cáo lọt xuống dưới và người chơi bấm CONTINUE mất bảng.
     *   2. Kiểm _dead sau khi quảng cáo trả về. Người chơi bấm BACK giữa chừng là
     *      lớp này đã chết, mà _drawOverlay thì đụng DrawNode native.
     *   3. Xem hỏng (kho rỗng, mạng chết) thì TRẢ LẠI nút chứ không nuốt lượt.
     *      Người chơi không xem được quảng cáo không phải lỗi của người chơi.
     */
    _onOverlayX2: function () {
        if (this._overAdBusy || this._overBonus > 0 || this._overCoins <= 0) return;
        this._overAdBusy = true;

        var self = this;
        var back = this._state;            // 'clear' hoặc 'over', phải trả lại đúng
        this._state = 'waitad';
        this._watchAd(function (ok) {
            if (self._dead) return;
            self._state = back;
            self._overAdBusy = false;
            if (ok) {
                // Ghi vào hồ sơ TRƯỚC rồi mới vẽ: ghi chỉ đụng localStorage nên
                // luôn xong, còn vẽ thì có thể sập. Mất coin vì lỗi vẽ là thứ
                // người chơi không đời nào hiểu được.
                ONProfile.addCoins(self._overCoins);
                self._overBonus = self._overCoins;
                try { OnetSoundEngine.playCoin(); } catch (exc) {}
            }
            self._drawOverlay();
        });
    },

    /**
     * Quảng cáo thưởng. Mượn thẳng _onWatchAd của OnetLobby.js — hai file luôn
     * nạp cùng nhau (cùng một phần game trên CDN), và cái đồng hồ 15 giây + cờ
     * "got" + nhánh "không hiện được thì trả false" trong đó đã chạy thật ở popup
     * điểm danh. Viết lại lần hai là có ngày hai bản lệch nhau.
     */
    _watchAd: function (cb) {
        if (typeof _onWatchAd !== 'function') { cb(false); return; }
        try { _onWatchAd(cb); } catch (ex) { cb(false); }
    },

    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        cc.director.runScene(new OnetGameScene());
    },

    // ── HUD ─────────────────────────────────────────────────────────

    _refreshHUD: function () {
        this._lvLbl.setString('LV ' + this._level);
        // Ví phải đi cùng nhịp với nhãn vật phẩm: mọi đường tiêu coin trong màn
        // đều là mua vật phẩm, mà chỗ nào mua xong cũng gọi _refreshHUD. Nếu
        // chỉ vẽ ví một lần lúc dựng HUD thì bấm BUY xong số dư vẫn đứng nguyên
        // và người chơi tưởng nút không ăn tiền.
        if (this._coinLbl) this._coinLbl.setString('' + ONProfile.coins());
        for (var i = 0; i < ON_BOOSTERS.length; i++) {
            var b = ON_BOOSTERS[i];
            var n = ONProfile.propCount(b.id);
            if (b.id === 'hint') n += ONProfile.freeHints();
            // Hết hàng thì hiện GIÁ chứ không hiện "x0": nút vẫn bấm được (nó tự
            // mua), nên nói "x0" là nói dối người chơi rằng nút đã chết.
            this._boostLbl[i].setString(n > 0 ? ('x' + n) : ('BUY ' + b.cost));
        }
    },

    /**
     * ═══ THANH GIỜ — DỰNG LẠI THEO ĐÚNG drawable/progress_bar.xml (#280) ═══
     *
     * File gốc, nguyên văn:
     *
     *   <layer-list><item android:id="@android:id/progress"><clip><shape>
     *     <corners android:radius="0.0dip" />
     *     <gradient android:startColor="@color/game_textViewLevel_color"
     *               android:centerColor="#fff1c85a"
     *               android:endColor="@color/game_textViewScore_color"
     *               android:angle="0.0" />
     *   </shape></clip></item></layer-list>
     *
     * Bốn điều đọc ra được, và bản trước sai cả bốn:
     *
     *  1. GRADIENT THẬT, ba chặng: #ff5e5e -> #f1c85a -> #0077cc.
     *     Bản trước chọn MỘT màu đặc theo ngưỡng (>50% xanh, >20% vàng, còn lại
     *     đỏ). Khác hẳn về mặt nhìn: bản gốc lúc nào cũng có đủ ba màu trên
     *     thanh, người chơi đọc được "còn bao nhiêu" qua CHIỀU DÀI mảng xanh chứ
     *     không phải chờ thanh đổi màu ở hai cái ngưỡng vô hình.
     *
     *  2. angle = 0 -> gradient chạy TRÁI SANG PHẢI. Đỏ ở đầu trái, xanh ở đầu
     *     phải. Tức đầu SẮP CẠN nằm bên trái, đúng nơi phần cuối cùng biến mất.
     *
     *  3. Bọc trong <clip>: thanh bị CẮT TỪ PHẢI VỀ, và màu ở mỗi điểm KHÔNG đổi
     *     khi thanh ngắn đi. Đây là chỗ tinh nhất. Nếu vẽ gradient co theo bề
     *     rộng còn lại thì lúc còn 10% người chơi vẫn thấy một thanh đủ đỏ-vàng-
     *     xanh, tưởng còn nhiều. Làm đúng kiểu clip thì lúc còn 10% chỉ còn một
     *     mẩu ĐỎ — đó chính là tín hiệu báo động, và nó tự đến chứ không cần
     *     ngưỡng nào cả. Nên t ở dưới chia cho w, KHÔNG chia cho w*f.
     *
     *  4. corners = 0 -> góc vuông.
     *
     * Cách vẽ gradient khi cc.DrawNode không có gradient: cắt thành SLICES lát
     * dọc, mỗi lát một màu nội suy. 48 lát trên ~500 đơn vị là mỗi lát ~10 đơn
     * vị; mắt không tách được ở cỡ đó, mà chi phí chỉ 48 hình chữ nhật MỘT LẦN
     * MỖI GIÂY (xem _updateFrame — thanh chỉ vẽ lại khi con số giây đổi).
     */
    _drawBar: function () {
        var f = this._total > 0 ? (this._timeLeft / this._total) : 0;
        if (f < 0) f = 0;
        if (f > 1) f = 1;      // mua thêm giờ có thể vượt 100%, kẹp lại khi vẽ

        var x = this._barX, y = this._barY, w = this._barW, h = this._barH;
        var i, t, c;

        this._ui.clear();
        this._buildBarFrame();

        // Rãnh TỐI (#353b47, path_rectangle của bản gốc). Bản trước để rãnh sáng
        // vì nền lúc đó sáng; trên nền đen thì rãnh phải tối, nếu không phần ĐÃ
        // HẾT giờ lại là phần sáng chói nhất thanh — ngược hẳn nghĩa.
        this._ui.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h),
                               cc.color(ON_C_BAR_TRACK[0], ON_C_BAR_TRACK[1],
                                        ON_C_BAR_TRACK[2]));

        var SLICES = 48;
        var fill = w * f;
        for (i = 0; i < SLICES; i++) {
            var sx = x + (w * i) / SLICES;
            var ex = x + (w * (i + 1)) / SLICES;
            if (sx >= x + fill) break;             // qua mép cắt thì thôi
            if (ex > x + fill) ex = x + fill;      // lát cuối cắt dở

            // t theo vị trí TUYỆT ĐỐI trên thanh, không theo phần còn lại — đây
            // là điểm 3 ở trên, thứ làm nên hành vi <clip> của bản gốc.
            t = (i + 0.5) / SLICES;
            c = (t < 0.5)
                ? this._mix(ON_C_BAR_LOW, ON_C_BAR_MID, t * 2)
                : this._mix(ON_C_BAR_MID, ON_C_BAR_HIGH, (t - 0.5) * 2);
            this._ui.drawSolidRect(cc.p(sx, y), cc.p(ex, y + h),
                                   cc.color(c[0], c[1], c[2]));
        }

        // Viền góc vuông quanh cả thanh, để rãnh tối không lẫn vào nền đen.
        this._ui.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
                          cc.color(0, 0, 0, 0), 1.5,
                          cc.color(ON_C_CELL_STROKE[0], ON_C_CELL_STROKE[1],
                                   ON_C_CELL_STROKE[2], 230));

        var s = Math.max(0, Math.ceil(this._timeLeft));
        var m = Math.floor(s / 60), ss = s % 60;
        this._timeLbl.setString(m + ':' + (ss < 10 ? '0' + ss : ss));
    },

    /** Nội suy tuyến tính hai màu [r,g,b]. k kẹp trong [0,1]. */
    _mix: function (a, b, k) {
        if (k < 0) k = 0;
        if (k > 1) k = 1;
        return [Math.round(a[0] + (b[0] - a[0]) * k),
                Math.round(a[1] + (b[1] - a[1]) * k),
                Math.round(a[2] + (b[2] - a[2]) * k)];
    },

    /**
     * Hộp ví coin ở đỉnh cột vật phẩm. Tách riêng vì nó KHÔNG phải vùng chạm nên
     * vòng lặp _hit ở _buildBarFrame không vẽ hộ được.
     */
    _drawWallet: function () {
        var r = this._walRect;
        if (!r) return;
        this._ui.drawPoly(onRoundRect(r.x, r.y, r.w, r.h, 8),
                          cc.color(ON_C_PRESS[0], ON_C_PRESS[1], ON_C_PRESS[2], 230), 1.5,
                          cc.color(ON_C_COIN[0], ON_C_COIN[1], ON_C_COIN[2], 170));
        this._ui.drawDot(cc.p(r.x + 20, r.y + r.h / 2), 9,
                         cc.color(ON_C_COIN[0], ON_C_COIN[1], ON_C_COIN[2]));
    },

    /**
     * Vẽ lại phần KHUNG của _ui (nút back + ba nút vật phẩm + ví coin).
     *
     * Phải có vì _ui là một DrawNode duy nhất và thanh giờ nằm chung trong đó:
     * cc.DrawNode không xoá được từng hình, chỉ clear() sạch cả node. Nên mỗi
     * lần thanh giờ đổi là phải vẽ lại toàn bộ khung. Rẻ: nó chạy MỘT lần mỗi
     * giây (xem _updateFrame), không phải mỗi khung.
     *
     * Chữ và icon thì KHÔNG dựng lại — chúng là node riêng, đứng yên suốt màn.
     */
    _buildBarFrame: function () {
        // Vẽ lại đúng những hộp đã đăng ký vùng chạm ở _buildHUD, không tính lại
        // toạ độ. Bản cũ tính lại và đó là một bản sao thứ hai của cùng công
        // thức bố cục — sửa một chỗ quên chỗ kia thì khung nút và vùng bấm lệch
        // nhau, mà lệch kiểu đó không crash, chỉ làm "bấm hụt".
        for (var i = 0; i < this._hit.length; i++) {
            var b = this._hit[i];
            this._boxOn(this._ui, b.x, b.y, b.w, b.h);
        }
        // Ví không có vùng chạm nên không nằm trong _hit — vẽ thêm ở đây, nếu
        // không nó chỉ sống được tới nhịp thanh giờ đầu tiên.
        this._drawWallet();
    },

    _loadInt: function (key) {
        try { var raw = cc.sys.localStorage.getItem(key); return raw ? (parseInt(raw, 10) || 0) : 0; }
        catch (ex) { return 0; }
    },
    _saveInt: function (key, v) {
        try { cc.sys.localStorage.setItem(key, '' + v); } catch (ex) {}
    },

    // ── khung hình ──────────────────────────────────────────────────

    /**
     * Lưới an toàn cho cả khung hình — bắt buộc, xem ghi chú đầu file.
     */
    update: function (dt) {
        try {
            this._updateFrame(dt);
        } catch (err) {
            this._onFrameError(err);
        }
    },

    _onFrameError: function (err) {
        this._errCount = (this._errCount || 0) + 1;
        // In MỘT LẦN. Lỗi giữa update gần như luôn lặp lại ở mọi khung sau; in
        // hết thì 60 dòng một giây đẩy trôi mất chính cái stack đầu tiên.
        if (this._errCount > 1) return;
        var msg = (err && err.message) ? err.message : String(err);
        cc.log('ON_FRAME_ERROR state=' + this._state +
               ' lv=' + this._level + ' mode=' + this._mode +
               ' pairs=' + this._pairs +
               ' left=' + (this._board ? onRemaining(this._board) : -1) + ' :: ' + msg);
        if (err && err.stack) cc.log('ON_FRAME_ERROR stack :: ' + err.stack);
    },

    /**
     * Ba việc mỗi khung, không hơn: đếm giờ, tắt đường nối/báo đã hết hạn, và
     * cho con số điểm chạy đuổi theo điểm thật.
     *
     * Thanh giờ CHỈ vẽ lại khi con số giây đổi. Vẽ mỗi khung là 60 lần clear +
     * dựng lại toàn bộ hình khối của _ui mỗi giây, để đổi một dải rộng thêm 0,4
     * đơn vị mà mắt không thấy.
     *
     * Điểm chạy đuổi vì JSB không có cc.ActionFloat nên phải tự nội suy: tốc độ
     * tỉ lệ với khoảng cách còn lại, cộng 1 để không bao giờ đứng lại cách đích
     * 0,4 điểm.
     */
    _updateFrame: function (dt) {
        if (!this._ready) return;
        if (dt > 0.05) dt = 0.05;
        this._t += dt;

        if (this._lineUntil && this._t > this._lineUntil) {
            this._lineUntil = 0;
            this._lineDn.clear();
        }
        if (this._toastUntil && this._t > this._toastUntil) {
            this._toastUntil = 0;
            // Thu nhỏ rồi mới ẩn, chứ không tắt phụt. Không mờ dần được (ccui.Text
            // không nhận setOpacity trên JSB này) nên co lại là cách duy nhất còn
            // lại để tấm biển "đi ra" thay vì biến mất.
            var node = this._toastNode;
            node.stopAllActions();
            node.runAction(cc.sequence(
                cc.scaleTo(0.12, 0.72),
                cc.callFunc(function () { node.setVisible(false); })
            ));
        }
        if (this._hint && this._t > this._hintUntil) {
            this._hint = null;
            this._redrawCells();
        }

        if (this._state === 'play') {
            this._timeLeft -= dt;
            var s = Math.ceil(this._timeLeft);
            if (s !== this._lastTick) {
                this._lastTick = s;
                this._drawBar();
                // Đếm ngược 10 giây cuối. Đây là kênh duy nhất báo sắp thua mà
                // không bắt mắt rời khỏi bàn cờ.
                if (s > 0 && s <= 10) OnetSoundEngine.playTick();
            }
            if (this._timeLeft <= 0) {
                this._timeLeft = 0;
                this._drawBar();
                this._timeUp();
                return;
            }
        }

        if (this._shown !== this._score) {
            var diff = this._score - this._shown;
            var step = (Math.abs(diff) * 6 + 1) * dt;
            if (step >= Math.abs(diff)) this._shown = this._score;
            else this._shown += (diff > 0 ? step : -step);
            var v = Math.round(this._shown);
            if (v !== this._shownInt) {
                this._shownInt = v;
                this._scoreLbl.setString('' + v);
            }
        }
    }
});
