var GuiStart = BaseGui.extend({
    ctor: function () {
        this._super();

        this.guiRetroGames = null;

        // Create the page view
        this.pageView = new ccui.PageView();
        this.pageView.setContentSize(cc.size(cc.winSize.width, cc.winSize.height));
        this.pageView.setAnchorPoint(cc.p(0.5, 0.5));
        this.pageView.setPosition(cc.winSize.width / 2, cc.winSize.height / 2);
        this.pageView.setBackGroundColor(cc.color.BLACK);
        this.pageView.setBackGroundColorType(ccui.Layout.BG_COLOR_SOLID);
        this.pageView.setCustomScrollThreshold(cc.winSize.width / 4);
        this.pageView.setSwallowTouches(false);
        this.pageView.setTouchEnabled(false);
        this.addChild(this.pageView, -1);

        var layout = new ccui.Layout();
        layout.setContentSize(cc.winSize);
        // Bản dọc (GameUtils.PORTRAIT_PORTAL): cùng logic, khác phần dựng hình - GUIsPortrait.js.
        this.guiRetroGames = GameUtils.PORTRAIT_PORTAL ? new GuiRetroGamesPortrait() : new GuiRetroGames();
        layout.addChild(this.guiRetroGames);
        this.pageView.addPage(layout);

        //var btnAllGame = new ccui.Button("res/menu_bar.jpg", "res/menu_bar.jpg");
        //btnAllGame.setPosition(btnAllGame.getContentSize().width/2, btnAllGame.getContentSize().height/2);
        //btnAllGame.addClickEventListener(this.onBtnAllGameClicked.bind(this));
        //this.addChild(btnAllGame);
        //
        //var btnRecentGame = new ccui.Button("res/menu_bar.jpg", "res/menu_bar.jpg");
        //btnRecentGame.setPosition(btnRecentGame.getContentSize().width/2 + cc.winSize.width/2, btnRecentGame.getContentSize().height/2);
        //btnRecentGame.addClickEventListener(this.onBtnRecentGameClicked.bind(this));
        //this.addChild(btnRecentGame);
    },

    backToGameMenu: function () {
        cc.log("GuiStart: backToGameMenu");

        //function call from GL thread, need delay for not crash
        setTimeout(function () {
            this.guiRetroGames.backToGameMenu();
        }.bind(this), 500);
    },

    //onBtnAllGameClicked: function(){
    //    this.pageView.scrollToPage(0);
    //},
    //
    //onBtnRecentGameClicked: function(){
    //    this.pageView.scrollToPage(1);
    //}

});

var GuiGameMenu = BaseGui.extend({
    ctor: function () {
        this.lbTitle = null;
        this.panelTitle = null;
        // BaseUI chi gan con JSON vao this[ten] khi ten DA khai null truoc (syncChildrenInNode).
        this.imgBg = null;
        this.panelBackground = null;
        this.imgTitleBg = null;
        this.borderBottom = null;
        this.panelAlert = null;
        this.btnPrivacyPolicy = null;

        this.btnRemoveAds = null;
        this.imgRemoveAds = null;
        this.panelRemoveAdsSuccess = null;

        this.btnSearch = null;
        this.lbSearch = null;

        this.panelSearching = null;
        this.lbSearching = null;

        this._super("res/GuiGameMenu.json");

        this.DEFAULT_ICON_GAME_RES = "res/icon_game_review/default_icon.png";
        this.BG_ICON_GAME_RES = "res/icon_game_review/bg_icon.png";
        this.currentCellFocused = null;

        this.panelAlert.setVisible(false);
        this.panelAlert.setLocalZOrder(1000);

        this.btnSearch.setVisible(false);
        this.btnSearch.setLocalZOrder(1);
        this.lbSearch.setVisible(false);
        this.lbSearch.setLocalZOrder(1);
        this.panelSearching.setVisible(false);
        this.panelSearching.setLocalZOrder(1);

        this.initRemoveAdsUI();
        this.applyMenuTheme();
        this.styleTitle();

        // Chiều cao dải banner đang ăn ở đáy màn, đơn vị thiết kế. Xem
        // applyBottomInsets bên dưới.
        this.bannerInsetY = 0;
    },

    /* --------------------------------------------------------------------- *
     * MÀN MENU KHÔNG CÓ BANNER.
     *
     * Từng có, đã gỡ theo quyết định của chủ dự án. Lý do đứng vững một mình:
     * đây là màn duy nhất người chơi BẮT BUỘC phải đi qua, mọi phiên, nhiều lần
     * một phiên. Nhét quảng cáo vào cửa ra vào là chỗ gây khó chịu trên mỗi đầu
     * người nhiều nhất mà thu về ít nhất — người ta lướt qua đây trong hai giây
     * chứ không ngồi lại. Banner sống ở trong game casual, nơi người chơi ở lại
     * hàng phút.
     *
     * Vẫn phải gọi hideBanner() chứ không chỉ "không gọi showBanner": banner là
     * MỘT view sống suốt phiên, dùng chung cho cả app. Người chơi từ một game
     * casual (đang bật banner) bấm back về đây thì view đó còn nguyên trên màn —
     * không ẩn đi là nó nằm đè lên dải tab hệ máy.
     * --------------------------------------------------------------------- */
    onEnter: function () {
        this._super();

        MyGameAds.getInstance().hideBanner();

        // Vẫn gọi: hàm này còn lo phần chừa chỗ cho dải tab. Phần banner của nó
        // giờ luôn tính ra 0 vì getBannerHeight() trả 0 khi banner đang ẩn.
        this.applyBottomInsets();

        // Sóng chữ "YOU MIGHT LIKE" chết sau replaceScene - xem restartSuggestWave.
        this.restartSuggestWave();
        // Vệt sáng trên chữ tiêu đề cũng vậy - xem styleTitle.
        this.restartTitleShine();
    },

    initTableGames: function () {
        // Chừa một khe dưới thanh tiêu đề. Bảng cao sát mép thanh thì hàng đầu dính
        // vào chữ "RETRO GAMES", trông như bị cắt cụt.
        this.TABLE_TOP_GAP = 16;
        this.TABLE_GAMES_SIZE = cc.size(cc.winSize.width,
            cc.winSize.height - this.panelTitle.getContentSize().height - this.TABLE_TOP_GAP);

        // Ô cao 320 chứ không phải 290 như thuở đầu: tên game dài nay xuống hai dòng
        // (xem setGameName), phần dưới ảnh bìa phải đủ chỗ cho cả hai dòng.
        //
        // Ảnh bìa cao cố định 217 (res/icon_game_review/default_icon.png) và neo mép
        // trên, nên chỗ còn lại cho tên = cao ô - CELL_TOP_GAP - 217 - NAME_TOP_GAP.
        // Ô 320 chừa 87 đơn vị. Từng thử 344 + cỡ 38 (task #285) nhưng chủ dự án chọn
        // quay lại chiều cao cũ, nên 320 giữ nguyên; chỗ 87 đó nay đủ cho hai dòng
        // Inter cỡ 30 (73 đơn vị) — xem NAME_FONT_SIZE bên dưới.
        this.TABLE_GAMES_CELL_SIZE = cc.size(cc.winSize.width, 320);
        this.MAX_COL = 5;

        // Ảnh bìa neo theo MÉP TRÊN ô chứ không neo tâm: chừa bao nhiêu ở trên là con
        // số cố định, còn lại bao nhiêu thì dồn hết xuống cho tên game. Neo tâm thì
        // mỗi lần đổi chiều cao ô là khe trên/khe dưới đều đổi theo, chỉnh rất mò.
        this.CELL_TOP_GAP = 12;

        // Tham số ép nhãn tên game vừa ô — xem setGameName.
        // Hàng gợi ý "YOU MIGHT LIKE" chèn lên đầu lưới — xem applySuggestRow.
        //
        // Hàng gợi ý cao hơn hàng thường đúng SUGGEST_HEADER_H, và phần dôi ra chia
        // làm HAI đầu chứ không dồn hết lên trên:
        //   HEAD — chỗ cho dòng tiêu đề, nằm TRÊN lưới ảnh bìa.
        //   TAIL — khoảng trống DƯỚI khung, đẩy hàng kế tiếp ra xa.
        //
        // Có TAIL là vì ô thường (cao 320) gần như không còn chỗ thừa ở đáy: tên game
        // hai dòng chạm sát mép dưới. Không chừa TAIL thì đáy khung dính ngay vào viền
        // ảnh bìa hàng dưới, hai đường kẻ chạy song song cách nhau hơn chục pixel.
        this.SUGGEST_HEAD_H = 76;
        this.SUGGEST_TAIL_H = 38;
        this.SUGGEST_HEADER_H = this.SUGGEST_HEAD_H + this.SUGGEST_TAIL_H;

        this.SUGGEST_TITLE = "YOU MIGHT LIKE";
        // 01/10 (bản Card Games bỏ font 8-bit): Paytone One 32, chữ hoa cao 22 như cỡ
        // 38 của font 8-bit cũ. GAP 47 chứ không còn 42: tâm hộp chữ Paytone chỉ lệch
        // tâm chữ hoa 0,07 em (8-bit lệch 0,20 em), hạ hộp 5 thì nét chữ đứng đúng chỗ cũ.
        this.SUGGEST_TITLE_SIZE = 32;
        this.SUGGEST_TITLE_X = 46;    // thẳng hàng mép trái với chữ "Privacy Policy"
        this.SUGGEST_TITLE_GAP = 47;  // từ mép trên ô xuống tâm hộp dòng chữ
        this.SUGGEST_TITLE_KERN = 2;  // khe giữa hai chữ cái, xem buildSuggestTitle
        this.SUGGEST_TITLE_COLOR = cc.color(255, 214, 92);

        // Khung bao cả hàng gợi ý.
        //
        // Ban đầu chỉ có mỗi dòng chữ treo lơ lửng phía trên: chủ dự án nhìn vào đọc
        // thành "đang giới thiệu cái ô ĐẦU TIÊN", vì chữ nằm ngay trên ô số 1 và
        // chẳng có gì nói nó ăn tới đâu. Vẽ một khung bao trọn cả năm ô thì mắt tự
        // hiểu đây là một cụm, và cũng tách cụm này khỏi lưới game bên dưới.
        //
        // KHÔNG viền: bản đầu có viền vàng dày 3, mà mỗi ảnh bìa lại sẵn một viền
        // trắng bo tròn, nên hai loại đường kẻ đứng cạnh nhau đánh nhau chan chát.
        // Giờ chỉ còn một mảng màu đặc nhạt — mắt vẫn thấy đây là một khối riêng,
        // nhưng không thêm đường kẻ nào vào màn hình. Việc "đánh dấu năm ô này khác
        // các ô khác" chuyển sang cho SUGGEST_ICON_TINT lo.
        //
        // Vẽ bằng DrawNode chứ không dùng ảnh 9-slice: không có sẵn ảnh khung nào
        // trong res của portal hợp tông, mà thêm ảnh mới thì phải đẩy kèm blob.
        this.SUGGEST_PANEL_MARGIN_X = 24;
        this.SUGGEST_PANEL_TOP = 6;       // từ mép trên ô xuống mép trên khung
        this.SUGGEST_PANEL_BOTTOM = 27;   // từ mép dưới ô lên mép dưới khung
        this.SUGGEST_PANEL_RADIUS = 20;
        this.SUGGEST_PANEL_FILL = cc.color(255, 205, 70, 62);   // 30/09 (anh): 46 -> 62, đậm hơn một chút

        // Viền ảnh bìa của năm ô gợi ý nhuộm vàng kem thay vì trắng như phần còn lại.
        // Đây mới là thứ nói "năm cái này đặc biệt" — rẻ hơn nhiều so với vẽ thêm
        // đường kẻ, vì nó dùng lại đúng cái viền vốn đã có sẵn trên mỗi ô.
        this.SUGGEST_ICON_TINT = cc.color(255, 219, 120);

        // ── Cỡ chữ tên game: 30 chứ không phải 34 như hồi còn font_8bit ──
        //
        // Hai font khai cùng một "cỡ" nhưng ra hai chiều cao chữ khác hẳn: chữ HOA
        // của font_8bit chỉ cao 0.50 em, của Inter là 0.73 em. Giữ nguyên 34 là chữ
        // to vọt lên gần một nửa so với bản cũ, tên hai dòng chạm đáy ô ngay.
        //
        //   cũ:  34 x 0.50 = 17.0 đơn vị chữ hoa, dòng cao 34 x 1.20 = 40.8
        //   mới: 30 x 0.73 = 21.8 đơn vị chữ hoa, dòng cao 30 x 1.21 = 36.3
        //
        // Tức là chữ vẫn TO HƠN bản cũ ~28% (đó là mục đích: dễ đọc hơn) mà hai dòng
        // chỉ ăn 73 trong 87 đơn vị chừa dưới ảnh bìa, còn dư khe thở.
        this.NAME_FONT_SIZE = 30;     // xem ghi chú chiều cao ô ở trên
        // 12 chứ không phải 4: ở mức 4 chữ dính sát đáy ảnh bìa, đọc như thể tên là
        // một phần của hình. Chỗ chừa dưới bìa là 87 đơn vị, hai dòng chữ ăn 73, nên
        // hạ 8 đơn vị vẫn còn 6 đơn vị hở dưới dòng thứ hai (91 - 12 - 73 = 6).
        this.NAME_TOP_GAP = 12;       // khe giữa đáy ảnh bìa và dòng tên đầu tiên
        // 1.0 chứ không còn 0.9: 0.9 là để ghì bớt font điểm ảnh vốn ô nào cũng rộng
        // bằng nhau. Inter là font tỉ lệ, bóp ngang mặc định chỉ làm nét dọc mỏng đi
        // so với nét ngang — đúng cái làm chữ khó đọc ở cỡ nhỏ.
        this.NAME_SCALE_X = 1.0;      // bề ngang mặc định
        this.NAME_MIN_SCALE_X = 0.55; // hẹp hơn mức này thì cắt chữ, đừng thu tiếp
        this.NAME_PADDING = 30;       // chừa mép để hai ô cạnh nhau không dính chữ


        // Thanh tiến độ trong panel tải — xem buildDownloadPanel. Toạ độ tính từ TÂM
        // icon, nhích lên trên một chút để ba dòng chữ/thanh cân giữa khung.
        //
        // Lõi thanh tách thành từng đốt rời cho ra chất 8-bit. 14 đốt là mức chia vừa
        // tay: mỗi đốt ~7%, đủ mịn để thấy thanh nhích đều mà đốt vẫn to rõ.
        this.BAR_BLOCKS = 14;
        this.BAR_BLOCK_W = 11;
        this.BAR_BLOCK_GAP = 4;
        this.BAR_HEIGHT = 26;
        this.BAR_Y = 4;
        this.BAR_WIDTH = this.BAR_BLOCKS * this.BAR_BLOCK_W
            + (this.BAR_BLOCKS - 1) * this.BAR_BLOCK_GAP;

        // Nhịp đổi của ba chấm chạy sau chữ DOWNLOADING.
        this.DOTS_STEP_TIME = 0.35;

        // Huy hiệu đám mây góc trên phải: game này ROM còn nằm trên máy chủ, chạm vào
        // là phải tải. Tải xong thì huy hiệu biến mất.
        //
        // Ảnh này là icon `download-cloud` của bộ Feather (giấy phép MIT), tô trắng và
        // bồi thêm viền tối 3 px bao quanh nên nổi được trên cả ảnh bìa sáng lẫn tối mà
        // không cần khung nền.
        //
        // Trước đây hình được vẽ tay bằng DrawNode theo lưới pixel cho hợp chất 8-bit,
        // sửa ba lần vẫn không đọc ra đám mây (bản cuối bị đọc nhầm thành lỗ châu mai),
        // nên đã bỏ hẳn hướng vẽ tay. Đừng quay lại.
        this.CLOUD_RES = "res/icon_game_review/cloud.png";
        // Khe từ mép ảnh bìa. Ảnh đám mây 60x51 nên phải nới rộng hơn hình vẽ tay cũ:
        // để 18 thì góc trên phải của huy hiệu ăn vào chỗ bo tròn của khung bg_icon,
        // nhìn như bị khung cắt mất; 22 là vừa đủ tách hẳn ra.
        this.CLOUD_INSET = 22;

        this.tableGames = new cc.TableView(this, this.TABLE_GAMES_SIZE);
        this.tableGames.setPosition(0, 0);
        this.tableGames.setDirection(cc.SCROLLVIEW_DIRECTION_VERTICAL);
        this.tableGames.setVerticalFillOrder(cc.TABLEVIEW_FILL_TOPDOWN);
        this.tableGames.setDelegate(this);
        this.addChild(this.tableGames);
        this.tableGames.reloadData();
    },

    onTouchUIEndEvent: function (sender) {
        switch (sender) {
            case this.btnPrivacyPolicy:
                cc.sys.openURL(GameUtils.PRIVACY_POLICY_URL);
                break;
            case this.btnSearch:
                this.onBtnSearchClicked();
                break;
            case this.btnRemoveAds:
                this.onBtnRemoveAdsClicked();
                break;
        }
    },

    showRemoveAdsSuccess: function () {
        this.panelRemoveAdsSuccess.stopAllActions();
        this.panelRemoveAdsSuccess.setVisible(true);
        this.panelRemoveAdsSuccess.setScale(0);
        this.panelRemoveAdsSuccess.runAction(cc.sequence(
            cc.scaleTo(0.3, 1).easing(cc.easeBackOut()),
            cc.delayTime(3),
            cc.callFunc(function () {
                this.panelRemoveAdsSuccess.setVisible(false);
            }.bind(this))
        ));
    },

    onBtnRemoveAdsClicked: function () {
        InAppPurchase.getInstance().payForRemoveAds(function () {
            MyGameAds.getInstance().onRemoveAdsSuccess();
            this.btnRemoveAds.setVisible(false);
            this.showRemoveAdsSuccess();
        }.bind(this));
        Analytics.logEvent("click_btn_remove_ads", "count");
    },

    initRemoveAdsUI: function () {
        this.btnRemoveAds.setVisible((GameUtils.ENABLE_REMOVE_ADS) && (!MyGameAds.getInstance().isRemovedAds()));

        this.panelRemoveAdsSuccess.setVisible(false);
        this.panelRemoveAdsSuccess.setLocalZOrder(1000);

        var pos = this.imgRemoveAds.getPosition();
        this.imgRemoveAds.runAction(
            cc.sequence(
                cc.delayTime(3),
                cc.sequence(
                    cc.moveTo(0.1, pos.x + 3, pos.y),
                    cc.moveTo(0.1, pos.x - 3, pos.y)
                ).repeat(6),
                cc.moveTo(0.1, pos.x, pos.y)
            ).repeatForever()
        );
    },

    tableCellAtIndex: function (table, idx) {
        var cell = table.dequeueCell();
        if (!cell) {
            cell = new cc.TableViewCell();
            cell.listElement = [];
            var cellSize = this.tableCellSizeForIndex(this.tableGames, idx);
            for (var i = 0; i < this.MAX_COL; i++) {
                var element = {};

                element.icon = new fr.Button(this.DEFAULT_ICON_GAME_RES, this.DEFAULT_ICON_GAME_RES);
                element.icon.setSwallowTouches(false);
                // CHỈ đặt X ở đây. Y phải đợi loadElementsInCell vì ô hàng gợi ý cao hơn
                // các ô khác, mà cell thì bị tái dùng: cái dựng cho hàng 0 lát nữa có thể
                // quay lại làm hàng 7. Tính Y một lần lúc dựng là sai ngay từ đó.
                element.icon.setPositionX(cellSize.width / this.MAX_COL * (i + 0.5));
                cell.addChild(element.icon);

                element.bg = new cc.Sprite(this.BG_ICON_GAME_RES);
                element.bg.setPosition(element.icon.getContentSize().width / 2, element.icon.getContentSize().height / 2);
                element.icon.addChild(element.bg, -1);

                // Neo MÉP TRÊN nhãn (0.5, 1): tên một dòng và tên hai dòng đều bắt đầu
                // ở cùng một độ cao, cả hàng nhìn thẳng một đường. Neo tâm như trước
                // thì tên hai dòng nở ra cả hai phía, dòng đầu trèo lên đè ảnh bìa.
                element.name = new ccui.Text("", res.FONT_MENU_NAME, this.NAME_FONT_SIZE);
                element.name.setColor(cc.WHITE);
                element.name.setScaleX(this.NAME_SCALE_X);
                element.name.setAnchorPoint(0.5, 1);
                element.name.setPosition(element.icon.getContentSize().width / 2, -this.NAME_TOP_GAP);
                // z = 2 để đứng trên icon 8-bit vẽ tay (z = 1, xem paintCasualGameIcon).
                // Nhãn nằm DƯỚI khung ảnh nên thực tế không chồng lên hình vẽ, nhưng
                // giữ thứ tự tường minh thì lần sau đổi bố cục không phải dò lại.
                element.icon.addChild(element.name, 2);

                this.buildDownloadPanel(element);
                this.buildCloudBadge(element);
                cell.listElement.push(element);
            }

            // Khung bao hàng gợi ý, z = -2 để nằm dưới cả ảnh bìa (z mặc định 0) lẫn
            // khung nền BG_ICON_GAME_RES. Chưa vẽ gì ở đây: hình phụ thuộc chiều cao ô,
            // mà chiều cao ô thì phụ thuộc cell này lát nữa rơi vào hàng nào.
            cell.suggestPanel = new cc.DrawNode();
            cell.suggestPanel.setVisible(false);
            cell.addChild(cell.suggestPanel, -2);

            // Tiêu đề hàng gợi ý. Dựng sẵn cho MỌI cell rồi ẩn đi, chứ không dựng riêng
            // cho cell hàng 0: cell được tái dùng nên không có cell nào "thuộc về" một
            // hàng cố định — cái nào rơi vào hàng 0 thì cái đó bật nhãn lên.
            cell.lbSuggest = this.buildSuggestTitle();
            cell.addChild(cell.lbSuggest);
            // Sổ cell để restartSuggestWave với tới CẢ cell đang nằm ngoài màn:
            // TableView bên JSB là C++, _cellsUsed / _cellsFreed không đọc được từ JS.
            (this._suggestCells || (this._suggestCells = [])).push(cell);
        }
        this.loadElementsInCell(cell, idx);
        return cell;
    },

    loadElementsInCell: function (cell, idx) {
        // Chiều cao THẬT của ô này. Hàng gợi ý cao hơn phần còn lại đúng SUGGEST_HEADER_H,
        // nhưng phần dôi ra chia hai đầu (xem SUGGEST_HEAD_H / SUGGEST_TAIL_H), nên chỗ
        // đặt ảnh bìa phải trừ đúng phần TRÊN — trừ cả headerH thì hàng 0 tụt xuống
        // đúng bằng phần đuôi.
        var cellH = this.tableCellSizeForIndex(this.tableGames, idx).height;
        var headerH = cellH - this.TABLE_GAMES_CELL_SIZE.height;
        var isSuggest = headerH > 0;
        var headH = isSuggest ? this.SUGGEST_HEAD_H : 0;

        if (cell.lbSuggest) {
            cell.lbSuggest.setVisible(isSuggest);
            cell.lbSuggest.setPositionY(cellH - this.SUGGEST_TITLE_GAP);
        }

        // Khung phải VẼ LẠI mỗi lần cell đổi hàng: cell tái dùng nên cùng một DrawNode
        // lúc thì phải cao 434, lúc thì không được vẽ gì. clear() trước khi vẽ, nếu
        // không các nét cũ cộng dồn lên nhau.
        if (cell.suggestPanel) {
            cell.suggestPanel.clear();
            cell.suggestPanel.setVisible(isSuggest);
            if (isSuggest) {
                var mx = this.SUGGEST_PANEL_MARGIN_X;
                var top = cellH - this.SUGGEST_PANEL_TOP;
                cell.suggestPanel.drawPoly(
                    this.roundRectPoly(mx, this.SUGGEST_PANEL_BOTTOM,
                        this.TABLE_GAMES_CELL_SIZE.width - mx * 2,
                        top - this.SUGGEST_PANEL_BOTTOM,
                        this.SUGGEST_PANEL_RADIUS),
                    this.SUGGEST_PANEL_FILL, 0, this.SUGGEST_PANEL_FILL);
            }
        }

        for (var i = 0; i < this.MAX_COL; i++) {
            var index = idx * this.MAX_COL + i;
            var element = cell.listElement[i];

            element.icon.setPositionY(cellH - headH - this.CELL_TOP_GAP
                - element.icon.getContentSize().height / 2);

            // Viền ảnh bìa: vàng kem cho hàng gợi ý, trắng cho phần còn lại. PHẢI trả
            // lại trắng ở nhánh kia — cell tái dùng, cái vừa làm hàng gợi ý lát nữa
            // trôi xuống làm hàng thường mà vẫn còn vàng thì lộ ngay.
            element.bg.setColor(isSuggest ? this.SUGGEST_ICON_TINT : cc.WHITE);

            if (index < this.gameList.length) {
                element.icon.setVisible(true);
                element.name.setVisible(true);
                var game = this.gameList[index];
                var iconRes = game.res || this.DEFAULT_ICON_GAME_RES;
                if ((game.type === "js") || (game.type === "web") || (this.isShowRealIconNESGame))
                    element.icon.loadTextures(iconRes, iconRes);
                else
                    element.icon.loadTextures(this.DEFAULT_ICON_GAME_RES, this.DEFAULT_ICON_GAME_RES);

                // Game casual thì vẽ đè icon 8-bit lên trên ảnh vừa nạp. Gọi ở LỚP CƠ SỞ để
                // GuiRetroGames lúc chưa mở khoá trông giống hệt GuiCasualGames — hai màn đó
                // hiển thị chung một CasualGameList.
                this.paintCasualGameIcon(element, game);

                element.icon.addClickEventListener(this.onGameClick.bind(this, this.tableGames, index));
                this.setGameName(element.name, game.name);

                // Trạng thái tải tra từ map theo tên game, KHÔNG lấy từ cell:
                // cell bị tái dùng khi cuộn nên nó không nhớ được nó đang là game nào.
                this.paintDownloadState(element, this.getDownloadState(game));

                // Sau paintDownloadState, vì huy hiệu ẩn đi khi panel tải đang phủ ô.
                this.paintCloudBadge(element, game);
            } else {
                element.icon.setVisible(false);
                element.name.setVisible(false);
                if (element.iconDn) element.iconDn.setVisible(false);
                this.paintDownloadState(element, null);
                this.paintCloudBadge(element, null);
            }
        }
    },

    /**
     * Vẽ icon 8-bit của một game casual đè lên ô, trả về true nếu có vẽ.
     *
     * Icon game casual là hình vẽ bằng cc.DrawNode (CasualGameIcons.js) chứ không phải file ảnh,
     * nên không nhét được vào trường `res` của GameList như game thật. Trước đây chỉ
     * GuiCasualGames biết vẽ, còn GuiRetroGames lúc chưa mở khoá rơi về ảnh mặc định nên ra
     * một lưới toàn ô "thư mục vàng" giống hệt nhau, không phân biệt được game nào —
     * dù đang hiển thị đúng cùng CasualGameList đó.
     *
     * Tra hàm vẽ theo TÊN SCENE, không theo vị trí trong CasualGameList. Bản cũ tra bằng
     * CasualGameList.indexOf(game) vào một mảng song song — đúng cho tới lần sắp xếp lại
     * danh sách đầu tiên, mà lần đó đã xảy ra (ba game cloud lên đầu). Xem chú thích đầu
     * _CasualGameIcons.
     */
    paintCasualGameIcon: function (element, game) {
        // Game nào đã có ảnh bìa thật (res/icon_casual/*.png ghép từ chính sprite của
        // game) thì loadElementsInCell đã nạp ảnh đó làm texture của button rồi — vẽ
        // đè icon 8-bit lên nữa là che mất đúng cái vừa nạp.
        if (game && game.res) {
            if (element.iconDn) element.iconDn.setVisible(false);
            return false;
        }

        // hasOwnProperty chứ không tra thẳng: game.scene là chuỗi lấy từ GameList, mà
        // GameList đi được qua CDN. Một chuỗi như "toString" tra thẳng vào object sẽ ra
        // hàm của Object.prototype và bị gọi như hàm vẽ.
        var painter = (game && game.scene
            && Object.prototype.hasOwnProperty.call(_CasualGameIcons, game.scene))
            ? _CasualGameIcons[game.scene] : null;

        if (!painter) {
            // Cell bị tái dùng khi cuộn: ô này có thể vừa vẽ game casual, giờ thành game
            // thật. Không ẩn đi thì icon cũ nằm đè lên ảnh bìa mới.
            if (element.iconDn) element.iconDn.setVisible(false);
            return false;
        }

        // DrawNode là con của chính BUTTON ở z=1, không phải của cell.
        //
        // Bản trước treo nó vào cell ở z=5 để "vẽ sau texture của button". Đúng là
        // nó phủ được default_icon.png — nhưng nó phủ luôn cả huy hiệu đám mây
        // (z=8) và panel tải (z=9), vì hai thứ đó là con của BUTTON, mà cả cây con
        // của button nằm gọn ở z=0 trên cell, tức là dưới z=5. Hệ quả: ba ô game
        // cloud không bao giờ hiện huy hiệu, và tải xong cũng chẳng thấy thanh
        // tiến độ nào — chỉ thấy ô đứng im rồi báo lỗi.
        //
        // Treo vào button thì vẫn phủ được texture: Node::visit vẽ con z<0, rồi
        // protected child (texture của ccui.Button), rồi mới tới con z>=0. Và giờ
        // nó xếp hàng cùng hệ quy chiếu với nhãn (z=2), huy hiệu (z=8), panel (z=9).
        if (!element.iconDn) {
            element.iconDn = new cc.DrawNode();
            element.icon.addChild(element.iconDn, 1);
        }
        element.iconDn.setVisible(true);
        // Toạ độ TRONG button, không phải trong cell: tâm của chính nó.
        element.iconDn.setPosition(element.icon.getContentSize().width / 2,
            element.icon.getContentSize().height / 2);

        // Sx/Sy = nửa kích thước thật của button → nền luôn phủ hết.
        // S = min(Sx,Sy) → nội dung vẫn giữ tỉ lệ vuông.
        //
        // BLEED: nới hình vẽ ra 1 px so với ảnh nền. Ảnh default_icon.png (cái thư mục
        // vàng) nằm ngay dưới và mép nó có khử răng cưa; vẽ khít đúng biên thì dọc theo
        // góc bo còn sót một sợi vàng mảnh. Nới cả hai chiều nên dáng góc không đổi:
        // CasualGameIcons dựng góc theo TỈ LỆ của nửa kích thước, không theo số px tuyệt đối.
        // 1 px lấn ra nằm gọn trong khung trắng bg_icon.png dày 7.5 px nên không lộ.
        //
        // Nửa chiều cao là 108.5 chứ không phải số nguyên — KHÔNG ceil() như bản trước,
        // vì làm tròn lên là cộng thêm một khoản nới thứ hai mà không ai biết.
        var bleed = 1;
        var icoW = element.icon.getContentSize().width;
        var icoH = element.icon.getContentSize().height;
        var icoSx = icoW / 2 + bleed;
        var icoSy = icoH / 2 + bleed;
        var icoS = Math.min(icoSx, icoSy);

        element.iconDn.clear();
        painter(element.iconDn, icoS, icoSx, icoSy);
        return true;
    },

    /**
     * Mở một game casual viết bằng JS. Dùng chung cho GuiCasualGames và GuiRetroGames chưa mở khoá.
     *
     * Không game casual nào còn nằm trong jsList (xem cdn-parts.json), nên tới
     * dòng này lớp scene vẫn chưa tồn tại. Hỏi CDN xem có bản vá mới không, rồi
     * require, rồi mới chạy.
     *
     * Hai loại game, hai đường đi khác hẳn nhau:
     *
     *   9 game pixel (PixelGames, không khai cloud) — KHÔNG đi qua CdnUpdater
     *   nữa: mã đã nằm trong APK nên require rồi chạy thẳng, xem đường tắt ngay
     *   đầu hàm. Mạng hỏng hay không cũng vậy.
     *
     *   game khai `cloud: true` — KHÔNG có bản dự phòng nào để rơi về. Tải hỏng
     *   là lớp scene không tồn tại, và `_runJSScene` sẽ ném ReferenceError giữa
     *   một cái switch không ai bắt: màn hình đứng im, app coi như treo. Nên sau
     *   khi tải xong phải HỎI LẠI `hasGame` chứ không tin là xong — callback của
     *   checkGame vẫn được gọi kể cả khi không tải được gì.
     *
     * ĐỒNG HỒ CANH: `checkGame` không hứa bao giờ cũng gọi lại. Nó đứng trên
     * XMLHttpRequest bản native, mà bản đó có những đường không bắn sự kiện nào
     * cả — DNS treo, proxy nuốt kết nối, `xhr.timeout` bị `open()` xoá tuỳ phiên
     * bản engine. Không có lưới hứng thì một ô game im lặng chết hẳn tới khi
     * thoát app, và đó đúng là thứ đã xảy ra trên máy anh: chạm mười một ô game
     * nướng sẵn, không ô nào mở.
     *
     * Nên ở đây tự đặt hạn. Quá hạn mà callback chưa về: game nướng sẵn cứ mở
     * bình thường (mã đã nằm trong APK, bản vá để lần sau), game cloud thì báo
     * lỗi. Lượt tải vẫn chạy tiếp dưới nền và vẫn ghi xuống đĩa — chỉ là không
     * còn ai đợi nó nữa.
     */
    // Đồng hồ canh KIỂU IM-LẶNG (inactivity), KHÔNG phải hạn tuyệt đối: mỗi lần
    // có byte về thì lùi hạn (xem armWatchdog trong launchJSGame). Chỉ nổ khi
    // KHÔNG có tiến độ nào suốt quãng này — tức luồng thật sự treo (không sự kiện
    // nào bắn), chứ không phải khi tải lâu.
    //
    // Phải LỚN HƠN GAME_TIMEOUT_BLIND_MS (manifest lúc chưa có game, 12s) và đủ
    // cho một MẢNH 512 KB về trên mạng chậm: bộ tải gói mảnh (CdnUpdater
    // ._applyBundle) chỉ bắn tiến độ khi cả mảnh về, XHR bản JSB không có
    // onprogress, nên 15s là coi "chậm" thành "hỏng" — dưới 35 KB/s mảnh nào
    // cũng quá 15s. 30s chịu được tới ~17 KB/s. Bản cũ đặt 6s tuyệt đối nên game
    // cloud nặng (Galaxy Wing ~228 file) đang tải dở bị báo "DOWNLOAD FAILED" ở
    // vài chục %, rồi bấm lại đẻ ra lượt tải song song, thanh % nhảy loạn.
    //
    // 12/2026: CdnUpdater gửi thêm nhịp "còn sống" (onProgress(d, t, true), mỗi
    // ALIVE_PING_MS = 5 s) trong lúc lượt tải đợi một việc CÓ HẠN (manifest, mảnh
    // đang về chậm, chờ thử lại, băm mảnh to). Nhịp đó chỉ lùi đồng hồ canh này,
    // không lùi lời nhắc "mạng chậm". Nên đồng hồ chỉ còn nổ khi chính bộ tải kẹt
    // (CdnUpdater tự huỷ lượt không một byte quá FLIGHT_SILENCE_MAX_MS = 20 s; chạm lại mở lượt
    // mới vì FLIGHT_STALL_MS = 25 s < 30 s).
    CASUAL_WATCHDOG_MS: 30000,
    // Im lặng bấy nhiêu thì nhắc "mạng chậm, vẫn đang tải" — để người chơi biết
    // app còn làm việc, khỏi chạm lại hay tắt app giữa chừng. Nhắc chứ không kết
    // luận; kết luận là việc của đồng hồ canh bên trên.
    // 12/2026: 15 -> 8 s — CdnUpdater giờ bỏ lượt sau 20 s không một byte
    // (FLIGHT_SILENCE_MAX_MS) để báo "cần mạng / thử lại", lời nhắc phải tới trước đó.
    CASUAL_SLOW_HINT_MS: 8000,
    // Game ĐÃ có trên máy: TRẦN TỔNG tính từ lúc chạm ô. Quá trần thì VÀO GAME bằng bản
    // đang có; lượt cập nhật chạy tiếp nền vào staging (CdnUpdater.detachGame), không
    // đụng game đang chơi, lần chạm sau mới ghi. Anh 02/12: "người ta mất mạng thì không
    // bao giờ cho vào game à?" — mất mạng / mạng chậm / CDN lỗi không được giữ người
    // chơi ở sảnh khi đã có bản chơi được. CdnUpdater tự làm việc này ở PRESENT_MAX_MS =
    // 8 s (sớm hơn nếu đứng 5 s / lỗi mảnh đầu); đây là lưới thứ hai phía sảnh.
    CASUAL_PRESENT_WAIT_MS: 9000,

    // Chờ bấy nhiêu giây rồi mới vẽ panel tải cho game ĐÃ có mã trên máy. Lượt
    // 304 thường ngày xong trước mốc này nên người chơi không thấy gì — hết cảnh
    // "mỗi lần ấn banner game lại thấy progress nháy một cái". Đủ ngắn để mạng
    // rác vẫn kịp báo là app đang làm việc chứ không đứng hình.
    CASUAL_REVEAL_DELAY: 0.35,

    /**
     * Game web (type "web" trong GameList): Java mở WebGameActivity, màn đó tự tải gói
     * từ cdn/web/<game.web>/ rồi chạy trong WebView. Quay về menu đi đường
     * returningFromGame -> backToGameMenu như game giả lập.
     *
     * Quảng cáo mở game chiếu ở đây, trước khi rời menu — giống game pixel nướng sẵn:
     * không có lượt tải nào bên JS để chờ.
     */
    launchWebGame: function (game) {
        // Đang tải một game cloud: lượt tải đó chạy trên luồng GL của menu, mà mở màn
        // khác lên là menu dừng vẽ, lượt tải đứng theo. Cùng luật với ô casual.
        if (this.casualDl) {
            this.hintCasualBusy();
            return;
        }
        Analytics.logEvent("open_" + this.analyticsGameName(game.name), "web");
        this.showOpenAdThen(function () {
            NativeUtils.openWebGame(game.web, game.name);
        });
    },

    launchJSGame: function (index) {
        this.launchJSGameEntry(this.gameList[index]);
    },

    /**
     * Game chủ của bản app (GameUtils.MAIN_GAME_SCENE): lần mở app đầu tiên vào thẳng game,
     * đi đúng đường của cú chạm ô (tải CDN, quảng cáo mở game, quay máy). Không đếm lượt chơi
     * từ menu (noteMenuPlay) vì người dùng chưa chạm gì. Trả true khi đã mở.
     */
    openMainGameOnce: function () {
        var scene = GameUtils.MAIN_GAME_SCENE;
        if (!scene || CacheUtils.getStringFromKey(CacheKey.MAIN_GAME_OPENED_KEY, "") === scene) return false;
        return this.openMainGame();
    },

    /**
     * Mở game chủ ngay (không xét đã mở lần nào chưa). `auto` (GuiSplash, phiên một game - GameUtils.SINGLE_MAIN_GAME):
     * { reveal: fn, fail: fn } - KHÔNG chiếu quảng cáo mở game (người dùng chưa chạm gì, đây là lúc mở app);
     * reveal() lúc scene game sắp chạy hoặc lúc phải hiện menu để thấy tiến độ tải; fail() khi không mở nổi game.
     * Trả true khi đã bắt đầu mở.
     */
    openMainGame: function (auto) {
        var scene = GameUtils.MAIN_GAME_SCENE;
        var game = null;
        for (var i = 0; scene && i < CasualGameList.length; i++) {
            if (CasualGameList[i].scene === scene) { game = CasualGameList[i]; break; }
        }
        if (!game) {
            cc.error("openMainGame: CasualGameList khong co scene " + scene);
            if (auto) auto.fail();
            return false;
        }
        CacheUtils.setStringFromKey(CacheKey.MAIN_GAME_OPENED_KEY, scene);
        this.launchJSGameEntry(game, auto);
        return true;
    },

    /**
     * Game chủ của bản app (GameUtils.MAIN_GAME_SCENE) đứng ô đầu tiên của danh sách, kể cả lưới pixel
     * vốn không có nó. Bên gọi quyết khi nào dùng: mọi danh sách tab lúc review (anh 29/10/2026: "khi
     * review thì list luôn phải có game chủ ở đầu") và lưới pixel ở MỌI chế độ — review, khoá theo nước,
     * đang delay — vì app có game chủ thì không màn nào được thiếu nó (anh chốt 29/10).
     * Trả mảng MỚI — PixelGames / list của tab là mảng dùng chung, không sửa tại chỗ.
     * onlyIfIn: chỉ kéo lên đầu khi list vốn có game chủ (tab thường ngoài review, anh 14/11/2026: "game chủ luôn
     * đặt lên đầu tiên trong lưới bìa game"), không chèn nó vào tab khác.
     */
    mainGameFirst: function (list, onlyIfIn) {
        var scene = GameUtils.MAIN_GAME_SCENE;
        if (!scene || !list) return list;
        var main = null, i;
        for (i = 0; i < (onlyIfIn ? list : CasualGameList).length; i++) {
            var g = onlyIfIn ? list[i] : CasualGameList[i];
            if (g && g.scene === scene) { main = g; break; }
        }
        if (!main) return list;
        var out = [main];
        for (i = 0; i < list.length; i++) {
            if (list[i].scene !== scene) out.push(list[i]);
        }
        return out;
    },

    launchJSGameEntry: function (game, auto) {
        // auto: lượt tự mở game chủ của phiên một game (openMainGame) - xem _runJSScene / openJSGame.
        this.mainGameAuto = auto || null;
        var part = CdnUpdater.gameForScene(game.scene);
        if (!part) {
            // Thêm game casual mới mà quên khai vào cdn-parts.json thì rơi vào đây.
            cc.error("launchJSGame: cdn-parts.json khong co phan nao cho scene " + game.scene);
            if (auto) auto.fail();
            return;
        }

        // Chạm lúc đang có một lượt tải: KHÔNG mở lượt thứ hai (hai lượt cùng ghi
        // một thư mục .tmp, lượt về sau đổi tên đè lên nửa chừng; và hai lượt
        // chia đôi băng thông, game đang tải chậm đi mà người chơi vẫn chỉ vào
        // được một game). Trước đây chỗ này return im lặng nên chạm ô khác không
        // có phản ứng gì, người chơi tưởng app đơ. Giờ:
        //   - chạm lại ĐÚNG ô đang tải -> hỏi có huỷ không, như ô ROM;
        //   - chạm ô khác -> chữ bay nói đang tải game nào, bao nhiêu %.
        if (this.casualDl) {
            if (this.casualDl.scene === game.scene) this.showCancelCasualPopup(game);
            else this.hintCasualBusy();
            return;
        }

        var self = this;

        // ĐƯỜNG TẮT CHO GAME PIXEL. Mục nào trong cdn-parts.json không khai
        // `cloud: true` thì mã của nó đã nằm trong APK từ lúc cài: chạm ô là vào
        // NGAY, không hỏi CDN, không panel tiến độ, không đồng hồ canh. Cả ba thứ
        // đó chỉ sinh ra để đợi một lượt mạng, mà nhóm này không có gì để đợi —
        // đường cũ vẫn bắt chúng ăn một round-trip manifest (tới 4 giây khi mạng
        // rác) rồi mới mở, đúng thứ người chơi cảm thấy là "ô này bấm bị lag".
        //
        // Cái mất: game pixel không còn nhận bản vá qua CDN nữa. Muốn vá một game
        // pixel thì hoặc đổi nó thành cloud, hoặc đẩy kèm một bản APK mới.
        if (!CdnUpdater.isCloud(part)) {
            CdnUpdater.requireGame(part);
            this.openJSGame(game.scene, auto);
            return;
        }

        var cloud = this.needsCasualDownload(game);
        // Phiên một game mà game chủ chưa có trên máy (phải tải): gỡ splash cho thấy tiến độ ở ô, tải xong vẫn tự vào.
        if (auto && cloud) auto.reveal();

        // Ô game biến thành panel tiến độ y như ô ROM đang tải, cho CẢ game nướng
        // sẵn: lượt hỏi CDN của chúng cũng là một cú gọi mạng, thường dưới nửa
        // giây nhưng mạng rác thì vài giây. Không vẽ gì thì người chơi chạm xong
        // nhìn một cái ô đứng im và tưởng app hỏng — rồi chạm tiếp.
        //
        // Dựng state TRƯỚC khi gọi checkGame: file nhỏ, mạng nhanh thì cả lượt
        // xong trong một nhịp, và lúc đó không còn frame nào để vẽ 0% nữa.
        //
        // Nhưng chỉ VẼ panel ngay khi chắc chắn có gì để tải (mã chưa có trên
        // máy). Đường thường ngày là một cú 304 dưới nửa giây, vẽ panel rồi xoá
        // trong hai nhịp chỉ thành một cái nháy khó chịu ở mỗi lần chạm ô. Chưa
        // rõ thì đợi REVEAL_DELAY: hoặc lượt xong trước (không ai thấy gì), hoặc
        // nó thật sự lâu (panel hiện lên, và đúng lúc cần).
        this.casualDl = { scene: game.scene, name: game.name, part: part, percent: 0, cloud: cloud, shown: cloud, cancelled: false, finish: null,
                          present: !cloud };
        // Lượt tải của cú chạm NÀY. Nhịp tiến độ muộn của một lượt cũ (đã chốt bằng
        // đồng hồ canh, lượt tải vẫn chạy nền) không được ghi % vào ô của lượt mới.
        var dl = this.casualDl;
        if (cloud) this.refreshVisibleCells();

        // Khung hình dài nhất trong lúc tải, ghi ra log lúc xong: cách duy nhất soi
        // "tải có làm giật sảnh không" trên bản release (đo 27/09 trước khi sửa:
        // 491-708 ms mỗi mảnh; mục tiêu sau sửa: dưới ~35 ms).
        var maxDt = 0;
        var frameWatch = function (dt) { if (dt > maxDt) maxDt = dt; };
        this.schedule(frameWatch);

        // Đồng hồ canh im-lặng: mỗi byte về thì lùi hạn. Nổ chỉ khi tải ĐỨNG hẳn,
        // không phải khi tải lâu — nhờ vậy game cloud nặng tải dở không bị báo lỗi oan.
        // Bộ tải đang GHI vào live/ (vài khung, review 02/12 P1): đợi nó xong — vào game
        // lúc này là chạy trên cây nửa cũ nửa mới. Bộ tải cũ không có hàm: không bao giờ đợi.
        var committing = function () { return !!(CdnUpdater.isCommitting && CdnUpdater.isCommitting(part)); };
        var watchdog = function () {
            if (committing()) { self.scheduleOnce(watchdog, 0.25); return; }
            finish(true);
        };
        // Game đã có: quá CASUAL_PRESENT_WAIT_MS từ lúc chạm là vào game luôn (trần tổng,
        // hẹn MỘT lần, byte về không lùi).
        var presentStall = function () {
            if (cloud) return;
            if (committing()) { self.scheduleOnce(presentStall, 0.25); return; }
            finish(true);
        };
        var slowHint = function () {
            if (!self.casualDl) return;
            // Vừa hiện "đang thử lại" thì thôi: hai dòng chữ cùng khung đè lên nhau.
            if (self.casualRetryAt && Date.now() - self.casualRetryAt < 3000) return;
            UIUtils.flyText("SLOW CONNECTION, STILL DOWNLOADING...");
        };
        // keepHint: nhịp "còn sống" (không có byte mới) chỉ lùi đồng hồ canh, để lời
        // nhắc "mạng chậm" vẫn hiện khi mạng đứng.
        var armWatchdog = function (keepHint) {
            self.unschedule(watchdog);
            self.scheduleOnce(watchdog, self.CASUAL_WATCHDOG_MS / 1000);
            if (keepHint) return;
            self.unschedule(slowHint);
            self.scheduleOnce(slowHint, self.CASUAL_SLOW_HINT_MS / 1000);
        };

        // Panel hiện muộn cho lượt "chắc là 304". Xem chỗ dựng casualDl.
        var reveal = function () {
            if (!self.casualDl || self.casualDl.shown) return;
            self.casualDl.shown = true;
            self.refreshVisibleCells();
        };

        var onProgress = function (done, total, alive) {
            if (!self.casualDl || self.casualDl !== dl) return;
            if (alive) {
                // { retry: n, of: m }: bộ tải đang thử lại sau lỗi mạng — nói cho người
                // chơi biết app không treo (anh 02/12: "không có mạng thì chờ bao lâu?").
                if (alive.retry) self.hintCasualRetry(alive.retry, alive.of);
                armWatchdog(true);
                return;
            }
            if (!total) return;
            // Có byte thật đang về: đây là TẢI, không phải chỉ hỏi CDN. Bật cờ
            // cloud để panel ghi DOWNLOADING kèm % thay vì LOADING trống trơn —
            // game đã nằm sẵn trên máy nhưng có BẢN VÁ mới rơi đúng vào đây, và
            // bản cũ để nguyên chữ LOADING nên người chơi ngồi nhìn một ô "đang
            // loading" hàng chục giây mà không biết nó đang tải cái gì.
            self.casualDl.cloud = true;
            self.casualDl.shown = true;
            var percent = Math.min(99, Math.floor(done * 100 / total));
            // Bộ tải mới báo tiến độ theo byte, vài chục nhịp mỗi giây; chỉ vẽ lại
            // khi con số hiện ra thật sự đổi.
            if (percent !== self.casualDl.percent || !self.casualDl.painted) {
                self.casualDl.percent = percent;
                self.casualDl.painted = true;
                self.refreshVisibleCells();
            }
            armWatchdog();
        };

        // Chốt một lần duy nhất, dù callback hay đồng hồ canh tới trước.
        var settled = false;
        var finish = function (timedOut, why) {
            if (settled) return;
            settled = true;
            self.unschedule(watchdog);
            self.unschedule(presentStall);
            self.unschedule(slowHint);
            self.unschedule(reveal);
            self.unschedule(frameWatch);
            cc.log("launchJSGame: " + part + " khung dai nhat trong luc tai " + Math.round(maxDt * 1000) + " ms");

            var quiet = self.casualDl && self.casualDl.cancelled;
            var popup = self.casualDl && self.casualDl.popup;
            self.casualDl = null;
            self.refreshVisibleCells();

            // Người chơi vừa bấm huỷ: ô trở lại bình thường, không báo lỗi,
            // không mở game. Tiến độ vẫn nằm trên đĩa cho lần chạm sau.
            if (quiet) return;

            // Popup "CANCEL DOWNLOAD?" của chính game này còn mở lúc lượt tải chốt
            // (xong hay hỏng): câu hỏi đã vô nghĩa, đóng nó đi. Chỉ đóng khi nó CÒN
            // mở: người chơi bấm NO thì popup đã tự đóng và bị giải phóng, gọi
            // destroy() lần nữa trên wrapper cũ là JSB ném "Invalid Native Object"
            // ngay giữa hàm này — game không mở, chữ cũng không hiện (bắt được 01/10
            // trên BlueStacks: chạm lại ô đang tải, bấm NO, tải xong thì đứng im).
            var popupOpen = !!popup && gv.guiMgr.getGuiById(GuiId.POPUP_CONFIRM) === popup;
            if (popupOpen) popup.destroy();

            // Game chưa có trên máy (hay vừa thành "chưa có": ghi vào game hỏng giữa chừng,
            // live/ lai — CdnUpdater._journalHeld): không có gì để chạy. Báo rõ + nút thử
            // lại; phần đã tải nằm trong staging, thử lại là tải TIẾP / làm nốt.
            if (!CdnUpdater.hasGame(part)) {
                if (auto) auto.fail();
                self.showCasualRetryPopup(game, why);
                return;
            }

            // Tải xong đúng lúc người chơi còn đang nhìn popup đó: KHÔNG lôi họ vào
            // game (cùng tiêu chí với ô ROM, launchDownloadedGame) — báo sẵn sàng,
            // chạm lại là vào. Đã bấm NO thì đi tiếp như chưa từng hỏi: tự mở game.
            if (popupOpen) {
                UIUtils.flyText("READY! TAP TO PLAY");
                return;
            }
            // Bản mới không ghi được (đầy bộ nhớ) nhưng bản cũ còn nguyên: vào bản cũ, báo nhẹ.
            if (why === "storage") UIUtils.flyText("NOT ENOUGH STORAGE TO UPDATE");
            if (timedOut) {
                cc.log("launchJSGame: " + part + " qua han cho CDN, mo ban dang co");
                // Lượt cập nhật còn chạy thì cho chạy NỀN vào staging (không đổi file dưới
                // chân game đang chơi), lần chạm sau ghi vào game.
                if (CdnUpdater.detachGame) CdnUpdater.detachGame(part);
                else CdnUpdater.cancelGame(part);
            }

            CdnUpdater.requireGame(part);
            self.openJSGame(game.scene, auto);
        };

        this.casualDl.finish = finish;
        armWatchdog();
        if (!cloud) {
            self.scheduleOnce(presentStall, self.CASUAL_PRESENT_WAIT_MS / 1000);
            self.scheduleOnce(reveal, self.CASUAL_REVEAL_DELAY);
        }
        CdnUpdater.checkGame(part, function (why) { finish(false, why); }, onProgress);
        // Móc test cdn_wipe (chỉ hai gói test) xoá game NGAY trong checkGame: ô vừa tính
        // "đã có" giờ là chưa có — đi luật game chưa có (không mở game rỗng ở mốc
        // CASUAL_PRESENT_WAIT_MS, lỗi thì popup thử lại). Máy người chơi: hasGame không
        // đổi giữa hai dòng này, nhánh không bao giờ chạy.
        if (!cloud && !settled && !CdnUpdater.hasGame(part)) {
            cloud = true;
            self.unschedule(presentStall);
            if (self.casualDl === dl) { self.casualDl.cloud = true; self.casualDl.present = false; }
        }
    },

    /**
     * Game chưa có trên máy mà lượt tải hỏng: hỏi thử lại. why = "offline" (không tới
     * được CDN) -> nói thẳng là cần mạng; còn lại -> tải hỏng, tiến độ đã giữ. YES = chạm lại ô.
     */
    showCasualRetryPopup: function (game, why, tries) {
        var self = this;
        if (gv.guiMgr.getGuiById(GuiId.POPUP_CONFIRM)) {
            // Popup cũ (vd chính popup này vừa bấm YES) còn đang đóng dở: đợi nó đi hẳn
            // rồi mở, đừng thay bằng dòng chữ bay (máy bay: lỗi về trước khi popup đóng xong).
            if ((tries || 0) < 3) {
                this.scheduleOnce(function () { self.showCasualRetryPopup(game, why, (tries || 0) + 1); }, 0.35);
                return;
            }
            UIUtils.flyText(why === "offline" ? "NO INTERNET CONNECTION!" :
                (why === "storage" ? "NOT ENOUGH STORAGE!" : (why === "storage_io" ? "STORAGE ERROR!" : "DOWNLOAD FAILED! CHECK CONNECTION")));
            return;
        }
        var offline = why === "offline";
        // "storage": đầy bộ nhớ; "storage_io": lỗi bộ nhớ khi ghi vào game (thử lại vài lần
        // thì bộ tải tự cài lại sạch) — không phải lỗi mạng.
        var storage = why === "storage", storageIo = why === "storage_io";
        var title = offline ? "NO INTERNET. RETRY?" : (storage ? "NOT ENOUGH STORAGE. RETRY?" :
            (storageIo ? "STORAGE ERROR. RETRY?" : "DOWNLOAD FAILED. RETRY?"));
        var sub = offline ? "Connect to download " + game.name : (storage ? "Free up space for " + game.name :
            (storageIo ? "Could not save " + game.name : "Progress saved: " + game.name));
        var popup = new PopupConfirm(title, sub, function () { self.launchJSGameEntry(game); });
        gv.guiMgr.addGui(popup, GuiId.POPUP_CONFIRM, LayerId.LAYER_POPUP);
    },

    // Chữ bay "đang tải game X" không lặp dày hơn mức này khi người chơi chạm
    // liên tiếp: mỗi flyText là một dòng chữ mới đè lên, chạm năm lần là năm dòng.
    CASUAL_HINT_GAP_MS: 1500,

    /** Bộ tải đang thử lại lần n / m sau lỗi mạng: chữ bay, không dày hơn CASUAL_HINT_GAP_MS. */
    hintCasualRetry: function (n, m) {
        var now = Date.now();
        if (this.casualRetryAt && now - this.casualRetryAt < this.CASUAL_HINT_GAP_MS) return;
        this.casualRetryAt = now;
        UIUtils.flyText(m > 1 ? "WEAK CONNECTION, RETRYING " + n + "/" + m + "..." : "WEAK CONNECTION, RETRYING...");
    },

    /** Chạm ô khác trong lúc đang tải một game casual: nói đang tải gì, bao nhiêu %. */
    hintCasualBusy: function () {
        var dl = this.casualDl;
        if (!dl) return;
        var now = Date.now();
        if (this.casualHintAt && now - this.casualHintAt < this.CASUAL_HINT_GAP_MS) return;
        this.casualHintAt = now;
        var name = String(dl.name || "").toUpperCase();
        UIUtils.flyText(dl.cloud
            ? "DOWNLOADING " + name + " " + dl.percent + "%, PLEASE WAIT..."
            : "LOADING " + name + ", PLEASE WAIT...", name);
    },

    /**
     * Chạm lại đúng ô đang tải: hỏi có huỷ không (cùng lý do với ô ROM — cú chạm
     * này mơ hồ, có thể chỉ là sốt ruột). Huỷ thì bộ tải dừng phát mảnh mới,
     * giữ nguyên phần đã về; lần chạm sau tải tiếp từ chỗ dở.
     */
    showCancelCasualPopup: function (game) {
        if (gv.guiMgr.getGuiById(GuiId.POPUP_CONFIRM)) return;
        var self = this;
        var popup = new PopupConfirm("CANCEL DOWNLOAD?", game.name, function () {
            var dl = self.casualDl;
            if (!dl || dl.scene !== game.scene) return;
            // Đang ghi vào game (vài khung): không huỷ được nữa — xong là tự vào.
            if (CdnUpdater.isCommitting && CdnUpdater.isCommitting(dl.part)) {
                dl.popup = null;
                return;
            }
            CdnUpdater.cancelGame(dl.part);
            if (dl.present) {
                // Game ĐÃ có: huỷ bản cập nhật (phần đã tải giữ trong staging) và vào luôn
                // bản đang có — không bắt người chơi chạm thêm lần nữa.
                dl.popup = null;
                if (dl.finish) dl.finish(false);
                return;
            }
            dl.cancelled = true;
            // Đóng ngay tại sảnh, không đợi bộ tải báo về (nó chỉ báo sau khi
            // mảnh đang về hạ xong, có thể vài giây): ô phải trông như đã huỷ
            // ngay lúc bấm, nếu không người chơi bấm huỷ tiếp.
            if (dl.finish) dl.finish(false);
        });
        // finish() cần biết popup này để đóng nó nếu tải xong trước khi người
        // chơi kịp trả lời.
        this.casualDl.popup = popup;
        gv.guiMgr.addGui(popup, GuiId.POPUP_CONFIRM, LayerId.LAYER_POPUP);
    },

    /**
     * Cú chạm mở game này có được chiếu quảng cáo không.
     *
     * Bản cơ sở chỉ hỏi Java — nơi giữ hai van thật sự: lượt chơi miễn phí đầu đời
     * (`firstFreePlays`) và giãn cách giữa hai quảng cáo (`minAdIntervalSeconds`). Cả hai
     * nằm bên Java chứ không phải ở đây vì quảng cáo GIỮA VÁN bắn từ Activity chơi game,
     * mà Activity đó không chạy engine JS nên không với tới van viết bằng JS.
     *
     * GuiRetroGames đè hàm này để thêm van thứ ba: đang có lượt tải ROM chạy thì thôi.
     * Van đó ở lại JS vì Java không biết gì về hàng đợi tải, và nó chỉ có nghĩa ở màn có
     * hàng đợi — GuiCasualGames không tải ROM bao giờ.
     *
     * GỌI ĐÚNG MỘT LẦN cho mỗi cú chạm: hàm bên Java vừa trả lời vừa TĂNG bộ đếm lượt
     * chơi và đóng dấu mốc thời gian. Hỏi hai lần là tiêu mất một lượt miễn phí.
     */
    checkShowAd: function () {
        return MyGameAds.getInstance().canShowAdOnGameOpen();
    },

    /**
     * Chiếu quảng cáo mở game rồi mới chạy `launch`. Không chiếu được thì chạy luôn.
     *
     * Ba cái bẫy, cả ba đều đã cắn một lần ở đường ROM:
     *
     *  1. Hỏi `isGameAdsReady` TRƯỚC, vì `checkShowAd` ngay sau đó đóng dấu mốc thời
     *     gian. KHÔNG ghép `isInterstitialReady || isRewardedVideoReady` như trước: với
     *     adsType = Interstitial thì kho rewarded để dành cho nút hồi sinh, nên phép hoặc
     *     đó trả "có" ở đúng cái ca mà `showGameAds` không chiếu gì cả.
     *  2. Kể cả có sẵn, mạng vẫn đứt được giữa chừng. Nên còn một đồng hồ canh: quá
     *     `AD_FALLBACK_TIMEOUT` mà chưa thấy đóng thì cứ mở game.
     *  3. Cả hai đường đều có thể về đích, nên `launch` phải được rào để chỉ chạy một lần
     *     — chạy hai lần là runScene hai lượt cho cùng một game.
     *
     * Chiếu SAU khi tải xong chứ không phải lúc vừa chạm: game cloud tải hỏng thì không
     * vào được, mà `checkShowAd` đã tiêu mất một lượt quảng cáo rồi. Đường ROM cũng theo
     * đúng nguyên tắc này (xem chỗ chặn trần hàng đợi trong openEmulatorGame).
     */
    /** Vào game JS: cú chạm ô thì qua quảng cáo mở game; lượt tự mở game chủ (auto) thì vào thẳng. */
    openJSGame: function (scene, auto) {
        var self = this;
        if (auto) { this.runJSGameScene(scene); return; }
        this.showOpenAdThen(function () { self.runJSGameScene(scene); });
    },

    showOpenAdThen: function (launch) {
        var ads = MyGameAds.getInstance();
        var ready = ads.isGameAdsReady();

        // checkShowAd() đặt SAU `ready`: nó tăng bộ đếm lượt chơi và đóng dấu mốc thời
        // gian, nên đừng hỏi khi chắc chắn không chiếu được gì.
        if (!ready || !this.checkShowAd()) {
            launch();
            return;
        }

        var done = false;
        var timeoutId = null;
        var fire = function () {
            if (done) return;
            done = true;
            if (timeoutId) clearTimeout(timeoutId);
            launch();
        };

        timeoutId = setTimeout(function () {
            cc.log("showOpenAdThen: qua han cho quang cao dong, mo game");
            fire();
        }, this.AD_FALLBACK_TIMEOUT);

        Analytics.logEvent("show_ads_by_open_game", "count");
        ads.showGameAds(fire);
    },

    // Chờ quảng cáo đóng tối đa chừng này (ms) rồi tự giải phóng. Xem bẫy 2 ở
    // showOpenAdThen; đường tải ROM dùng chung hằng số này.
    AD_FALLBACK_TIMEOUT: 15000,

    /**
     * Game casual mặc định chạy khung ngang 800×500. Game nào khai portrait:true trong
     * CasualGameList thì quay máy sang dọc và dựng ở 500×800 FIXED_WIDTH.
     *
     * FIXED_WIDTH chứ không FIXED_HEIGHT: bề NGANG mới là chiều bị bó của một game
     * bắn dọc — lưới 10 cột phải vừa khung. Ghim ngang ở 500 thì lưới luôn vừa, còn
     * chiều cao dôi ra theo tỉ lệ máy chỉ làm đường bổ nhào dài thêm, càng giống bản
     * gốc. Ghim chiều cao thì máy 20:9 co bề ngang còn 360 và lưới tràn mép.
     *
     * Quay xong MỚI runScene: layer đọc cc.winSize ngay trong init, chạy sớm một
     * nhịp là dựng cả màn chơi theo số đo của chiều cũ.
     */
    runJSGameScene: function (scene) {
        var entry = null;
        for (var i = 0; i < CasualGameList.length; i++) {
            if (CasualGameList[i].scene === scene) { entry = CasualGameList[i]; break; }
        }
        var portrait = !!(entry && entry.portrait);

        // GUIs.js đi qua CDN, GameUtils.js thì nằm cứng trong APK. Máy cài bản cũ
        // nhận file này qua CDN sẽ có GameUtils chưa biết setOrientation — gọi
        // thẳng là TypeError, chạm ô game không mở được gì. Thiếu hàm thì hạ về
        // khung ngang: Galaxy Wing vẫn chơi được (gwColGap tự co lưới), chỉ là
        // không quay máy, và người chơi lên bản APK mới sẽ có.
        if (portrait && typeof GameUtils.setOrientation !== 'function') {
            cc.log("runJSGameScene: GameUtils.setOrientation thieu, chay khung ngang");
            portrait = false;
        }
        if (!portrait) {
            cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.FIXED_HEIGHT);
            this._runJSScene(scene);
            return;
        }

        GameUtils.setOrientation(true, function () {
            // setOrientation gọi cb kể cả khi HẾT GIỜ mà máy chưa quay (máy chậm,
            // cửa sổ chia đôi, khoá xoay mức hệ thống, hoặc chạy trên desktop nơi
            // changeOrientation là no-op). Nếu cứ ép 500x800 FIXED_WIDTH lên một
            // khung vẫn đang NGANG thì scale ăn theo bề ngang lớn, winSize.height
            // co lại còn một dải — đúng triệu chứng "game bị xoay, mất nửa màn".
            //
            // Nên đọc lại khung NGAY TRƯỚC khi đặt design: quay thật rồi (khung dọc)
            // thì mới 500x800 dọc; chưa quay được thì hạ về khung ngang 800x500 y
            // như 11 game ngang — thà chơi ngang còn hơn một dải hẹp giữa màn.
            var fs = cc.view.getFrameSize();
            if (fs.height > fs.width) {
                cc.view.setDesignResolutionSize(500, 800, cc.ResolutionPolicy.FIXED_WIDTH);
            } else {
                cc.log("runJSGameScene: khung chua quay doc, ha ve khung ngang 800x500");
                cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.FIXED_HEIGHT);
            }
            this._runJSScene(scene);
        }.bind(this));
    },

    /**
     * Chuẩn hoá tên game thành đuôi của tên sự kiện analytics.
     *
     * Tách ra vì hai đường mở game (ROM và casual) phải sinh ra CÙNG một dạng tên,
     * không thì `open_Two_Cars` và `open_Two Cars` thành hai sự kiện khác nhau và
     * bảng xếp hạng tách đôi mà không ai để ý.
     */
    analyticsGameName: function (name) {
        return String(name || "").replace(/\s|\-/g, "_").replace(/\.|\'|\&|\!/g, "");
    },

    _runJSScene: function (scene) {
        // Nhớ menu nào mở game JS (casual / game bài): lúc game thoát về (GameUtils.backToMainScene chỉ đổi scene,
        // nằm trong APK nên không sửa được) onEnter của chính menu này gọi backToGameMenu như game giả lập -> tính
        // lượt + popup RATE (anh 08/12: "thoát game casual hay card đều cũng tính lượt chơi"). Phiên một game trên iOS
        // thoát game chủ thì mở lại game chủ từ chính menu này (GameUtils.leaveSingleMainGame, anh 11/12).
        gv.jsGameReturnMenu = this;
        // Lượt tự mở game chủ (phiên một game): scene game chạy ở đầu khung kế, gỡ splash che menu ngay nhịp này.
        if (this.mainGameAuto) {
            var auto = this.mainGameAuto;
            this.mainGameAuto = null;
            auto.reveal();
        }
        // Suất hồi sinh là biến dùng chung cho cả 14 game, nên phải trả lại ở đây —
        // cửa duy nhất đi vào một game casual. Từng game còn gọi runStarted() ở chỗ
        // chơi lại của mình; đây là cho ván ĐẦU TIÊN, không thì người vừa hồi sinh ở
        // game trước sang game sau là mất suất mà không hiểu vì sao.
        CasualAds.runStarted();

        // Mở game casual TRƯỚC ĐÂY không bắn sự kiện nào cả, nên mọi con số "chơi
        // game" đều chỉ là ROM và tỉ lệ ROM/Casual không tính được. Bắn ở đây vì
        // đây là cửa duy nhất đi vào một game casual — bắn ở launchJSGame thì lượt
        // mở từ tab CASUAL của GuiRetroGames đi đường khác sẽ lọt.
        var casualEntry = null;
        for (var ci = 0; ci < CasualGameList.length; ci++) {
            if (CasualGameList[ci].scene === scene) { casualEntry = CasualGameList[ci]; break; }
        }
        Analytics.logEvent(
            "open_" + this.analyticsGameName(casualEntry ? casualEntry.name : scene),
            "casual"
        );

        switch (scene) {
            case 'SMGameScene':          cc.director.runScene(new SMGameScene());          break;
            case 'TetrisGameScene':      cc.director.runScene(new TetrisGameScene());      break;
            case 'MatchThreeGameScene':  cc.director.runScene(new MatchThreeGameScene());  break;
            case 'MinesweeperGameScene': cc.director.runScene(new MinesweeperGameScene()); break;
            case 'DynomiteGameScene':    cc.director.runScene(new DynomiteGameScene());    break;
            case 'ContraGameScene':      cc.director.runScene(new ContraGameScene());      break;
            case 'SkyShooterGameScene':  cc.director.runScene(new SkyShooterGameScene());  break;
            case 'FlappyBirdGameScene':  cc.director.runScene(new FlappyBirdGameScene());  break;
            case 'Game2048GameScene':    cc.director.runScene(new Game2048GameScene());    break;
            case 'SnakeGameScene':       cc.director.runScene(new SnakeGameScene());       break;
            case 'AnimalGameScene':      cc.director.runScene(new AnimalGameScene());      break;
            case 'GalaxyWingGameScene':  cc.director.runScene(new GalaxyWingGameScene());  break;
            case 'TwoCarsGameScene':     cc.director.runScene(new TwoCarsGameScene());     break;
            case 'BrickQuestGameScene':  cc.director.runScene(new BrickQuestGameScene());  break;
            // Kenh thu cua portal test (cdn-parts.json _comment_next): cung scene, phan CDN rieng.
            case 'BrickQuestNextScene':  cc.director.runScene(new BrickQuestGameScene());  break;
            case 'GalaxyWingNextScene':  cc.director.runScene(new GalaxyWingGameScene());  break;
            case 'Lines7GameScene':      cc.director.runScene(new Lines7GameScene());      break;
            case 'RoyalMatchGameScene':  cc.director.runScene(new RoyalMatchGameScene());  break;
            case 'BlockBlastGameScene':  cc.director.runScene(new BlockBlastGameScene());  break;
            case 'PocketSortGameScene':  cc.director.runScene(new PocketSortGameScene());  break;
            case 'StackGameScene':       cc.director.runScene(new StackGameScene());       break;
            case 'OnetGameScene':        cc.director.runScene(new OnetGameScene());        break;
            // Game CŨ là case 'FlappyBirdGameScene' ở trên (nhãn hiển thị "Pixel
            // Bird"); đây là game MỚI — lớp khác, thư mục khác. Đừng gộp hai case.
            case 'FlappyBirdHDGameScene': cc.director.runScene(new FlappyBirdHDGameScene()); break;
            // Monster Catch (clone Poke Clash, chỉ bản dọc): scene ở src/jsGames/MonsterHunter/MHController.js.
            case 'MonsterHunterGameScene': cc.director.runScene(new MonsterHunterGameScene()); break;
            // Battle Match (clone Battle Match 3, chỉ bản dọc): scene ở src/jsGames/BattleMatch/BMController.js.
            case 'BattleMatchGameScene': cc.director.runScene(new BattleMatchGameScene()); break;
            // Meowdoku (clone Meowdoku 1.19.1, chỉ bản dọc): scene ở src/jsGames/Meowdoku/MDController.js.
            case 'MeowdokuGameScene': cc.director.runScene(new MeowdokuGameScene()); break;
            // Sky Sand: Airport Jam (tranh cát + sân bay, chỉ bản dọc): scene ở src/jsGames/SandHaul/SHController.js.
            case 'SandHaulGameScene': cc.director.runScene(new SandHaulGameScene()); break;
            // Witchy Feast (18/11; trước là Witch Bites, Brew Pop; quán ăn phù thuỷ, chỉ bản dọc): scene ở src/jsGames/BrewPop/BPController.js.
            case 'BrewPopGameScene': cc.director.runScene(new BrewPopGameScene()); break;
            // Attic Stash (20/11, gác mái bừa bộn + khay 7 ô bộ 3, chỉ bản dọc): scene ở src/jsGames/AtticStash/ASController.js.
            case 'AtticStashGameScene': cc.director.runScene(new AtticStashGameScene()); break;
            // Manor Mysteries (30/11, suy luận đặt nghi phạm lên sơ đồ dinh thự, chỉ bản dọc): src/jsGames/ManorMysteries/MNController.js.
            case 'ManorMysteriesGameScene': cc.director.runScene(new ManorMysteriesGameScene()); break;
            // Sweet Dash (01/12, runner chạy tự động, chỉ bản dọc nhưng CHƠI NGANG): scene ở src/jsGames/SweetDash/SDController.js
            case 'SweetDashGameScene': cc.director.runScene(new SweetDashGameScene()); break;
            // Chick Carton (20/11, kéo khay rơm hứng gà con cùng màu, chỉ bản dọc): scene ở src/jsGames/HopBox/HBController.js.
            case 'HopBoxGameScene': cc.director.runScene(new HopBoxGameScene()); break;
            // Skewer Sort (Sort xiên Halloween, chỉ bản dọc): scene ở src/jsGames/SkewerSort/SSController.js.
            case 'SkewerSortGameScene': cc.director.runScene(new SkewerSortGameScene()); break;
            // Super Pipo Run (platformer, bản dọc nhưng chơi ngang): scene ở src/jsGames/PipoRun/PRController.js.
            case 'PipoRunGameScene': cc.director.runScene(new PipoRunGameScene()); break;
            // Bomb Knight: Dragon Castle (Dyna Blaster 2D, bản dọc nhưng chơi ngang): scene ở src/jsGames/DragonCastle/DCController.js.
            case 'DragonCastleGameScene': cc.director.runScene(new DragonCastleGameScene()); break;
            // Street Knuckle: World Tour (đối kháng 1v1, bản dọc nhưng chơi ngang): scene ở src/jsGames/PixelFist/PFController.js.
            case 'PixelFistGameScene': cc.director.runScene(new PixelFistGameScene()); break;
            // Ludo Beast (id AnimalLudo; cờ cá ngựa đấu boss, bản dọc nhưng chơi ngang): scene ở src/jsGames/AnimalLudo/ALController.js.
            case 'AnimalLudoGameScene': cc.director.runScene(new AnimalLudoGameScene()); break;
            // ── nhóm bài ────────────────────────────────────────────────────
            // switch này KHÔNG có nhánh default, và đó là cái bẫy đã ăn hai lần
            // (#398 Minesweeper, #516 King Match): thiếu một case thì chạm ô
            // không có gì xảy ra — không log, không lỗi, không dấu vết. Thêm
            // game bài nào là phải thêm đúng một dòng ở đây.
            case 'KlondikeGameScene':    cc.director.runScene(new KlondikeGameScene());    break;
            case 'TriPeaksGameScene':    cc.director.runScene(new TriPeaksGameScene());    break;
            case 'GinRummyGameScene':    cc.director.runScene(new GinRummyGameScene());    break;
            case 'TonkGameScene':        cc.director.runScene(new TonkGameScene());        break;
            case 'SpadesGameScene':      cc.director.runScene(new SpadesGameScene());      break;
            case 'HeartsGameScene':      cc.director.runScene(new HeartsGameScene());      break;
            case 'TongitsGameScene':     cc.director.runScene(new TongitsGameScene());     break;
            case 'PusoyGameScene':       cc.director.runScene(new PusoyGameScene());       break;
            case 'PusoyDosGameScene':    cc.director.runScene(new PusoyDosGameScene());    break;
            case 'PokerGameScene':       cc.director.runScene(new PokerGameScene());       break;
        }
    },

    /**
     * Dựng tấm panel "đang tải" đè lên icon game. Tạo sẵn cùng cell rồi ẩn/hiện, vì
     * cell bị tái dùng khi cuộn (xem Bẫy 1).
     *
     * Nền panel KHÔNG phải hình tự vẽ, cũng không phải cc.ClippingNode: nó là chính
     * default_icon.png nhuộm đen. Cả 288 ảnh bìa đều đúng 290×217 và bo góc y hệt
     * file này, nên panel trùng khít ảnh bìa theo đúng cấu tạo, không còn chỗ nào để
     * lệch hay hở viền.
     *
     * Đã thử ClippingNode trước đó và bỏ: stencil chỉ có 1 bit, alpha test cắt cứng
     * từng điểm nên cung tròn ra bậc thang răng cưa, mà không tham số nào chỉnh được.
     * Sprite thì đi đường alpha blending bình thường, giữ nguyên viền mịn có sẵn
     * trong texture.
     *
     * Nhuộm ĐEN chứ không nhuộm màu khác cũng là cố ý: fr.Button bật cascade color và
     * tự đặt màu xám lúc chạm (BaseUI.js), mà cascade là phép nhân — nhân vào 0 vẫn
     * ra 0, nên panel không bị nhạt đi khi người chơi chạm vào icon.
     */
    buildDownloadPanel: function (element) {
        var size = element.icon.getContentSize();

        element.panel = new cc.Node();
        element.panel.setPosition(size.width / 2, size.height / 2);
        element.panel.setLocalZOrder(9);
        element.panel.setVisible(false);
        element.icon.addChild(element.panel);

        var shade = new cc.Sprite(this.DEFAULT_ICON_GAME_RES);
        shade.setColor(cc.color.BLACK);
        shade.setOpacity(205);
        element.panel.addChild(shade);

        // 01/10 (bản Card Games bỏ font 8-bit): chữ Paytone One - DOWNLOADING 22, phần
        // trăm 34 (chữ hoa cao ngang 26/40 cũ). Toạ độ +48/-58 (cũ +52/-52) giữ tâm chữ
        // hoa đúng chỗ cũ: tâm hộp Paytone lệch tâm chữ hoa 0,07 em, 8-bit lệch 0,20 em.
        var titleY = this.BAR_Y + 48;

        // Ba chấm nằm ở nhãn RIÊNG chứ không nối vào chuỗi "DOWNLOADING": nhãn canh
        // giữa mà chuỗi dài ngắn theo từng nhịp thì cả dòng chữ nhảy qua nhảy lại.
        // Tách ra rồi lùi cả cụm sang trái nửa bề rộng ba chấm, chữ đứng yên tuyệt đối.
        element.dots = new ccui.Text("...", res.FONT_UI, 22);
        element.dotsWidth = element.dots.getContentSize().width;
        element.dots.setString("");
        element.dots.setColor(cc.color(255, 255, 255));
        element.dots.setAnchorPoint(0, 0.5);

        element.title = new ccui.Text("", res.FONT_UI, 22);
        element.title.setColor(cc.color(255, 255, 255));
        element.titleY = titleY;
        element.panel.addChild(element.title);
        element.panel.addChild(element.dots);
        this.setPanelTitle(element, this.PANEL_TITLE_DOWNLOADING);

        // Khung, rãnh và các đốt CHƯA sáng đều không đổi theo phần trăm nên vẽ một
        // lần ở đây; mỗi nhịp tiến độ chỉ vẽ lại đúng mấy đốt đã sáng (element.bar).
        var hw = this.BAR_WIDTH / 2;
        var hh = this.BAR_HEIGHT / 2;
        var track = new cc.DrawNode();
        track.drawSolidRect(cc.p(-hw - 6, this.BAR_Y - hh - 6), cc.p(hw + 6, this.BAR_Y + hh + 6),
            cc.color(255, 255, 255));
        track.drawSolidRect(cc.p(-hw - 3, this.BAR_Y - hh - 3), cc.p(hw + 3, this.BAR_Y + hh + 3),
            cc.color(26, 24, 40));
        for (var b = 0; b < this.BAR_BLOCKS; b++) {
            this.drawBarBlock(track, b, cc.color(58, 55, 84));
        }
        element.panel.addChild(track);

        element.bar = new cc.DrawNode();
        element.panel.addChild(element.bar);

        element.progress = new ccui.Text("", res.FONT_UI, 34);
        element.progress.setColor(cc.color(255, 214, 0));
        element.progress.setPosition(0, this.BAR_Y - 58);
        element.panel.addChild(element.progress);
    },

    /**
     * Dựng huy hiệu đám mây ở góc trên phải ô icon. Chỉ tạo một lần lúc tạo cell —
     * hình không đổi, mỗi lần dùng lại chỉ bật/tắt `setVisible`.
     *
     * z = 8, thấp hơn panel tải (z = 9): lúc panel phủ lên thì huy hiệu nằm dưới.
     * Dù vậy `paintCloudBadge` vẫn ẩn hẳn nó đi, vì tấm che của panel chỉ mờ 205/255
     * nên mây trắng vẫn hiện lờ mờ qua.
     */
    buildCloudBadge: function (element) {
        var size = element.icon.getContentSize();
        var node = new cc.Sprite(this.CLOUD_RES);
        var badge = node.getContentSize();

        // Neo mặc định của Sprite là tâm (0.5, 0.5) nên phải lùi thêm nửa hình thì khe
        // với mép ảnh bìa mới đúng bằng CLOUD_INSET.
        node.setPosition(size.width - this.CLOUD_INSET - badge.width / 2,
            size.height - this.CLOUD_INSET - badge.height / 2);
        node.setLocalZOrder(8);
        node.setVisible(false);
        element.icon.addChild(node);
        element.cloud = node;
    },

    /** Bật huy hiệu khi game còn phải tải ROM. `game` = null nghĩa là ô trống. */
    paintCloudBadge: function (element, game) {
        if (!element.cloud) {
            return;
        }
        var show = !!game && !element.panel.isVisible() && this.needsRomDownload(game);
        element.cloud.setVisible(show);
    },

    /**
     * Game này ROM còn nằm trên máy chủ hay đã có sẵn trên máy.
     *
     * Lớp cơ sở chỉ biết một loại "còn phải tải": game casual cloud. GuiRetroGames
     * ghi đè để lo thêm ROM của năm hệ máy.
     */
    needsRomDownload: function (game) {
        return this.needsCasualDownload(game);
    },

    /**
     * Game casual này là loại cloud và mã của nó chưa có trên máy.
     *
     * Ở lớp cơ sở để CẢ HAI màn dùng chung: GuiCasualGames về nguyên tắc không có
     * ô cloud nào (nó chỉ vẽ PixelGames), nhưng cdn-parts.json đi được
     * qua CDN nên một game có thể vừa bị chuyển thành cloud giữa hai lần mở app —
     * và lúc đó hai màn phải cư xử giống nhau, không phải một màn vẽ huy hiệu còn
     * màn kia im lặng mở ra một lớp scene không tồn tại.
     */
    needsCasualDownload: function (game) {
        if (!game || game.type !== "js") return false;
        var part = CdnUpdater.gameForScene(game.scene);
        if (!part || !CdnUpdater.isCloud(part)) return false;
        return !CdnUpdater.hasGame(part);
    },

    PANEL_TITLE_DOWNLOADING: "DOWNLOADING",
    PANEL_TITLE_WAITING: "WAITING",
    PANEL_TITLE_LOADING: "LOADING",

    /**
     * Đổi dòng chữ trên panel tải và đặt lại chỗ cho cụm chữ + ba chấm.
     *
     * Phải tính lại vị trí mỗi lần đổi chữ: "WAITING" ngắn hơn "DOWNLOADING" khá nhiều,
     * mà cả cụm được canh giữa theo bề rộng chữ, nên giữ nguyên toạ độ cũ là cụm lệch
     * hẳn sang một bên ô.
     *
     * Cụm bị lùi sang trái nửa bề rộng ba chấm để lúc ba chấm chạy thì DÒNG CHỮ ĐỨNG
     * YÊN — xem lý do đầy đủ ở `buildDownloadPanel`.
     */
    setPanelTitle: function (element, text) {
        if (element.title.getString() === text) {
            return;
        }
        element.title.setString(text);
        var half = element.dotsWidth / 2;
        element.title.setPosition(-half, element.titleY);
        element.dots.setPosition(
            -half + element.title.getContentSize().width / 2, element.titleY);
    },

    /** Vẽ đốt thứ `index` của thanh tiến độ. Đốt 0 nằm sát mép trái. */
    drawBarBlock: function (node, index, color) {
        var x = -this.BAR_WIDTH / 2 + index * (this.BAR_BLOCK_W + this.BAR_BLOCK_GAP);
        var hh = this.BAR_HEIGHT / 2;
        node.drawSolidRect(cc.p(x, this.BAR_Y - hh),
            cc.p(x + this.BAR_BLOCK_W, this.BAR_Y + hh), color);
    },

    /**
     * Bật/tắt panel tải trên một ô icon.
     *
     * `download` là entry trong `this.downloads`, hoặc null khi game này không nằm
     * trong hàng đợi. Nhận nguyên cả entry chứ không riêng phần trăm vì panel còn phải
     * phân biệt "đang tải" với "đang xếp hàng" — hai thứ đó không mã hoá gọn vào một
     * con số nào mà vẫn đọc được.
     */
    paintDownloadState: function (element, download) {
        if (!download) {
            if (element.panel.isVisible()) {
                // Dừng ba chấm khi ẩn panel: mỗi ô đều có một panel, để action chạy
                // suốt thì hai chục ô đang ẩn cũng ngốn nhịp mà chẳng ai thấy.
                element.dots.stopAllActions();
                element.dots.setString("");
                element.panel.setVisible(false);
            }
            return;
        }

        if (download.checking) {
            // Game nướng sẵn: không tải gì, chỉ hỏi CDN một câu rồi mở. Không có
            // phần trăm nào để vẽ, mà "DOWNLOADING 0%" thì vừa sai vừa doạ người
            // chơi rằng sắp tốn dung lượng.
            this.setPanelTitle(element, this.PANEL_TITLE_LOADING);
            element.bar.clear();
            element.progress.setString("");
        } else if (download.waiting > 0) {
            // Chưa tới lượt: thanh để trống và ghi rõ còn mấy game phải xong trước.
            // Cố tình KHÔNG hiện "0%" — số 0 đứng yên vài phút trông y như treo máy.
            this.setPanelTitle(element, this.PANEL_TITLE_WAITING);
            element.bar.clear();
            element.progress.setString("#" + (download.waiting + 1));
        } else {
            this.setPanelTitle(element, this.PANEL_TITLE_DOWNLOADING);

            var percent = download.percent;
            var lit = Math.round(this.BAR_BLOCKS * percent / 100);
            // Có tải được tí nào thì phải sáng ít nhất một đốt: 3% mà thanh trống trơn
            // trông như đang đứng hình.
            if (lit === 0 && percent > 0) {
                lit = 1;
            }

            element.bar.clear();
            for (var b = 0; b < lit; b++) {
                this.drawBarBlock(element.bar, b, cc.color(255, 214, 0));
            }

            element.progress.setString(percent + "%");
        }

        if (!element.panel.isVisible()) {
            element.panel.setVisible(true);
            this.runDotsAnimation(element.dots);
        }
    },

    /** Cho ba chấm chạy vòng: "" → "." → ".." → "..." rồi lặp lại. */
    runDotsAnimation: function (label) {
        var steps = [];
        for (var i = 0; i < 4; i++) {
            steps.push(cc.callFunc(function (node, dots) {
                node.setString(dots);
            }, null, "...".substring(0, i)));
            steps.push(cc.delayTime(this.DOTS_STEP_TIME));
        }
        label.stopAllActions();
        label.runAction(cc.repeatForever(cc.sequence(steps)));
    },

    /**
     * Cập nhật TẠI CHỖ các ô đang hiện trên màn.
     *
     * KHÔNG dùng `reloadData`: `TableView::reloadData` đặt `_oldDirection = NONE`
     * (CCTableView.cpp:121), nên `_updateContentSize` rẽ vào nhánh
     * `_oldDirection != _direction` và gọi `setContentOffset(minContainerOffset())`
     * (CCTableView.cpp:306-317) — tức là giật danh sách về đầu. Tải một ROM bắn ra
     * cả trăm sự kiện phần trăm, thành ra cả trăm lần giật, kèm cả trăm lần nạp lại
     * texture của mọi ô.
     *
     * `cellAtIndex` chỉ trả về ô nằm trong `_cellsUsed` (CCTableView.cpp:148-162),
     * null với ô ngoài màn — nên vòng lặp này chỉ đụng vài ô đang thấy và không
     * đổi vị trí cuộn.
     *
     * CŨNG KHÔNG gọi `loadElementsInCell`: hàm đó nạp lại texture và gán lại
     * click listener cho cả 15-20 nút mỗi lần chạy. Một lượt tải bắn ra chừng
     * 100 sự kiện phần trăm ⇒ ~2000 lần dựng texture `ccui::Button` và ~2000
     * `JSFunctionWrapper` mới trong 20-30 giây. Tải ROM chỉ đổi đúng panel tiến độ,
     * nên ở đây chỉ gọi `paintDownloadState`; icon và tên game do
     * `loadElementsInCell` lo lúc tạo/tái dùng cell.
     */
    refreshVisibleCells: function () {
        if (!this.tableGames) {
            return;
        }
        var numCells = Math.ceil(this.gameList.length / this.MAX_COL);
        for (var c = 0; c < numCells; c++) {
            var cell = this.tableGames.cellAtIndex(c);   // null nếu ô không hiện trên màn
            if (!cell || !cell.listElement) {
                continue;
            }
            for (var i = 0; i < this.MAX_COL; i++) {
                var index = c * this.MAX_COL + i;
                var element = cell.listElement[i];

                // Ô thừa ở hàng cuối: không có game nào, tắt nhãn cho chắc.
                if (index >= this.gameList.length) {
                    this.paintDownloadState(element, null);
                    this.paintCloudBadge(element, null);
                    continue;
                }

                // Trạng thái tải tra từ map theo tên game, KHÔNG lấy từ cell:
                // cell bị tái dùng khi cuộn (xem Bẫy 1).
                this.paintDownloadState(element, this.getDownloadState(this.gameList[index]));

                // Huy hiệu đám mây cũng phải vẽ lại ở đây: đây là đường DUY NHẤT chạy
                // sau khi một lượt tải kết thúc, nên nếu bỏ thì mây vẫn còn trên ô của
                // game vừa tải xong cho tới lúc cuộn qua rồi cuộn lại.
                this.paintCloudBadge(element, this.gameList[index]);
            }
        }
    },

    /**
     * @return entry hàng đợi của game này, hoặc null nếu nó không đang tải/đang chờ.
     *         Lớp cơ sở chỉ biết một lượt tải: game casual cloud đang tải mã về.
     *         GuiRetroGames ghi đè để lo thêm hàng đợi ROM.
     */
    getDownloadState: function (game) {
        return this.casualDownloadState(game);
    },

    /**
     * Trạng thái panel cho lượt tải mã game casual đang chạy, hoặc null.
     *
     * MỘT lượt một lúc chứ không phải cả một hàng đợi như ROM, và cố ý như vậy:
     * lượt tải này chặn ngay trước khi mở game, người chơi đang ngồi nhìn màn hình
     * đợi nó. Xếp hàng nhiều lượt song song chỉ có nghĩa khi người ta bấm rồi đi
     * làm việc khác — mà đó là chuyện của ROM vài trăm MB, không phải mấy chục KB
     * mã game.
     *
     * `waiting: 0` cố định nên panel luôn ghi DOWNLOADING, không bao giờ WAITING.
     */
    casualDownloadState: function (game) {
        if (!this.casualDl || !game || this.casualDl.scene !== game.scene) return null;
        // Chưa tới lúc lộ diện: ô vẽ như thường. Xem CASUAL_REVEAL_DELAY.
        if (!this.casualDl.shown) return null;
        // `checking` bật khi game đã nằm sẵn trên máy: lượt này chỉ là một câu hỏi
        // CDN, không có byte nào để đếm. Panel đổi sang chữ LOADING và bỏ trống
        // thanh — xem paintDownloadState.
        return {
            waiting: 0,
            percent: this.casualDl.percent,
            checking: !this.casualDl.cloud
        };
    },

    numberOfCellsInTableView: function (table) {
        return this.gameList.length / this.MAX_COL + (this.gameList.length % this.MAX_COL > 0 ? 1 : 0);
    },

    tableCellSizeForIndex: function (table, idx) {
        if (idx === 0 && this.suggestCount > 0) {
            return cc.size(this.TABLE_GAMES_CELL_SIZE.width,
                this.TABLE_GAMES_CELL_SIZE.height + this.SUGGEST_HEADER_H);
        }
        return this.TABLE_GAMES_CELL_SIZE;
    },

    // ------------------------------------------------------------------ hàng gợi ý
    //
    // Mục đích: đẩy người chơi thử game MỚI. Trước đây ai mở app cũng rơi vào tab NES,
    // nhìn đúng năm cái ô đầu tiên, nên phần đuôi danh sách gần như không ai chạm tới.
    //
    // Cố ý KHÔNG chọn cách "mở ngẫu nhiên một tab bất kỳ": tab nhảy lung tung phá trí
    // nhớ cơ bắp, người dùng bấm chỗ cũ không ra cái cũ sẽ tưởng app lỗi. Chèn thêm một
    // hàng có nhãn rõ ràng thì vẫn giữ nguyên đường đi quen thuộc bên dưới.
    //
    // Năm ô của hàng gợi ý là BẢN SAO của game nằm đâu đó phía dưới — trùng lặp là cố ý
    // và người dùng hiểu được vì có nhãn. Nhờ trùng lặp mà chỉ số vẫn ánh xạ thẳng vào
    // gameList, không phải đẻ ra lớp ánh xạ riêng cho hàng đầu.

    /** Khoá định danh một game trong bộ nhớ "đã chơi". */
    gameKeyOf: function (game) {
        if (!game) return "";
        if (game.type === "js") return "js/" + (game.scene || game.name);
        if (game.type === "web") return "web/" + game.web;
        return (game.system || game.type || "nes") + "/" + (game.path || game.name);
    },

    PLAYED_CACHE_KEY: "RETRO_PLAYED_GAMES",
    /** Trần số khoá lưu lại. Mỗi khoá ~25 ký tự, 300 khoá ~7 KB — vẫn nhẹ. */
    PLAYED_MAX: 300,

    /** Tập game đã từng mở, đọc một lần rồi giữ trong bộ nhớ. */
    playedSet: function () {
        if (this._playedSet) {
            return this._playedSet;
        }
        this._playedSet = {};
        var raw = CacheUtils.getStringFromKey(this.PLAYED_CACHE_KEY, "");
        if (raw) {
            var parts = raw.split("|");
            for (var i = 0; i < parts.length; i++) {
                if (parts[i]) this._playedSet[parts[i]] = 1;
            }
        }
        return this._playedSet;
    },

    /** Ghi nhận người chơi đã mở game này. Gọi từ onGameClick, một đường duy nhất. */
    markGamePlayed: function (game) {
        var key = this.gameKeyOf(game);
        if (!key) return;
        var set = this.playedSet();
        if (set[key]) return;         // đã có rồi, khỏi ghi lại đĩa
        set[key] = 1;

        var keys = Object.keys(set);
        if (keys.length > this.PLAYED_MAX) {
            keys = keys.slice(keys.length - this.PLAYED_MAX);
            this._playedSet = {};
            for (var i = 0; i < keys.length; i++) this._playedSet[keys[i]] = 1;
        }
        CacheUtils.setStringFromKey(this.PLAYED_CACHE_KEY, keys.join("|"));
    },

    /**
     * Chèn hàng gợi ý lên đầu this.gameList, đặt this.suggestCount.
     *
     * Chỉ chèn khi gom đủ TRÒN một hàng game chưa chơi. Thiếu một ô là hàng đầu bị
     * khuyết trông như lỗi hiển thị; mà thiếu cũng có nghĩa người này chơi gần hết tab
     * rồi, gợi ý chẳng còn tác dụng gì.
     *
     * Năm ô lấy RẢI ĐỀU khắp danh sách chứ không lấy năm cái liền nhau: lấy liền nhau
     * thì mãi mãi chỉ quanh quẩn ở đầu danh sách, đúng cái bệnh đang muốn chữa.
     * Điểm bắt đầu đổi mỗi phiên (suggestSeed) nên mở app lần sau ra bộ khác.
     */
    /**
     * Dựng dòng tiêu đề "YOU MIGHT LIKE" thành MỘT NHÃN CHO MỖI CHỮ CÁI.
     *
     * Phải tách chữ vì hiệu ứng lượn sóng là từng chữ nảy lên lệch pha nhau — một
     * ccui.Text nguyên khối thì chỉ nhấp nhô được cả cụm, nhìn như bị giật chứ không
     * ra sóng.
     *
     * Bọc trong một cc.Node rỗng làm khay: loadElementsInCell chỉ dời khay theo chiều
     * cao ô, còn các chữ cái tự do chạy quanh gốc toạ độ của khay. Nếu đặt Y thẳng lên
     * từng chữ thì mỗi lần cell đổi hàng lại giẫm lên đúng cái moveBy đang chạy dở,
     * chữ đứng lệch hẳn một quãng.
     *
     * Bề ngang lấy từ getContentSize của chính chữ đó thay vì nhân cỡ chữ với hằng số:
     * font này không phải monospace, chữ "I" hẹp hơn "M" nhiều. Riêng dấu cách phải
     * đo thủ công vì nhãn rỗng thì content size bằng 0.
     */
    buildSuggestTitle: function () {
        var holder = new cc.Node();
        holder.setPositionX(this.SUGGEST_TITLE_X);
        holder.setVisible(false);

        var x = 0;
        for (var i = 0; i < this.SUGGEST_TITLE.length; i++) {
            var ch = this.SUGGEST_TITLE.charAt(i);
            if (ch === " ") {
                // 0,3 em: dấu cách của Paytone hẹp (0,19 em), 0,45 em như hồi font
                // 8-bit thì khe giữa hai từ toác hẳn ra so với khe giữa hai chữ cái.
                x += this.SUGGEST_TITLE_SIZE * 0.3 + this.SUGGEST_TITLE_KERN;
                continue;
            }
            var lbl = new ccui.Text(ch, res.FONT_UI, this.SUGGEST_TITLE_SIZE);
            lbl.setAnchorPoint(0, 0.5);
            lbl.setColor(this.SUGGEST_TITLE_COLOR);
            lbl.setPositionX(x);
            lbl._waveIndex = i;   // để restartSuggestWave chạy lại đúng pha
            holder.addChild(lbl);
            this.runSuggestWave(lbl, i);
            x += lbl.getContentSize().width + this.SUGGEST_TITLE_KERN;
        }
        return holder;
    },

    /**
     * Cho một chữ cái nảy lên rồi hạ xuống, lặp mãi, trễ pha theo vị trí của nó.
     *
     * Trễ 0.06s mỗi chữ nên đợt sóng chạy hết dòng mất chưa tới một giây, rồi cả dòng
     * đứng im 1.6s mới chạy đợt sau. Nếu sóng nối đuôi liên tục thì dòng chữ nhấp nháy
     * không ngừng ngay đầu màn hình, chỉ vài giây là khó chịu — thứ cần là một cái vẫy
     * tay thưa thớt, không phải cái đèn nhấp nháy.
     *
     * Bọc repeatForever trong callFunc chứ không nối thẳng vào sequence: RepeatForever
     * là action vô hạn, nhét làm mắt xích giữa của một sequence là chuyện dễ sai.
     */
    runSuggestWave: function (node, index) {
        node.runAction(cc.sequence(
            cc.delayTime(index * 0.06),
            cc.callFunc(function () {
                node.runAction(cc.sequence(
                    cc.moveBy(0.3, 0, 9).easing(cc.easeSineOut()),
                    cc.moveBy(0.3, 0, -9).easing(cc.easeSineIn()),
                    cc.delayTime(1.6)
                ).repeatForever());
            })
        ));
    },

    /**
     * Chạy lại sóng chữ sau khi từ một game quay về menu.
     *
     * 30/09 (anh phát hiện ở game bài): mở game là `cc.director.runScene(gameScene)`
     * = replaceScene, và replaceScene gửi `cleanup()` cho scene bị thay - tức
     * gv.mainScene. Node.cleanup() stopAllActions ĐỆ QUY xuống mọi con, nên 12 chữ
     * cái mất sạch action; lúc `replaceScene(gv.mainScene)` quay về thì scene còn
     * nguyên (không dựng lại) mà chữ đứng chết. Gọi ở onEnter: dừng action thừa,
     * trả chữ về y = 0 (lỡ cleanup rơi đúng giữa cú nảy) rồi chạy lại đúng pha.
     */
    restartSuggestWave: function () {
        var cells = this._suggestCells;
        if (!cells) return;
        for (var c = 0; c < cells.length; c++) {
            var holder = cells[c] && cells[c].lbSuggest;
            if (!holder) continue;
            var kids = holder.getChildren();
            for (var k = 0; k < kids.length; k++) {
                var lbl = kids[k];
                lbl.stopAllActions();
                lbl.setPositionY(0);
                this.runSuggestWave(lbl, lbl._waveIndex || 0);
            }
        }
    },

    /**
     * Sinh đường bao một hình chữ nhật bo góc, trả về mảng cc.p để đưa vào drawPoly.
     *
     * DrawNode không có sẵn hình bo góc, mà drawRect thì góc vuông chằn chặn, đặt cạnh
     * ảnh bìa vốn bo tròn nhìn rất thô. Mỗi góc thay bằng một cung 90 độ chia SEG đoạn.
     *
     * Đi NGƯỢC chiều kim đồng hồ và không lặp lại đỉnh đầu ở cuối: drawPoly tự khép kín,
     * lặp đỉnh sẽ tạo một đoạn dài 0 làm viền bị chấm đậm ở đúng chỗ đó.
     *
     * Dùng drawPoly chứ KHÔNG dùng drawSolidPoly: bên JSB không có drawSolidPoly, gọi
     * vào là ném lỗi im lặng trong bản release (đã dính một lần ở Two Cars).
     */
    roundRectPoly: function (x, y, w, h, r) {
        var SEG = 6;
        r = Math.min(r, w / 2, h / 2);
        var pts = [];
        // Tâm bốn cung, theo thứ tự: dưới-trái, dưới-phải, trên-phải, trên-trái.
        var corners = [
            [x + r, y + r, Math.PI, Math.PI * 1.5],
            [x + w - r, y + r, Math.PI * 1.5, Math.PI * 2],
            [x + w - r, y + h - r, 0, Math.PI * 0.5],
            [x + r, y + h - r, Math.PI * 0.5, Math.PI]
        ];
        for (var c = 0; c < corners.length; c++) {
            var cx = corners[c][0], cy = corners[c][1];
            var a0 = corners[c][2], a1 = corners[c][3];
            for (var s = 0; s <= SEG; s++) {
                var a = a0 + (a1 - a0) * s / SEG;
                pts.push(cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
            }
        }
        return pts;
    },

    applySuggestRow: function () {
        this.suggestCount = 0;

        // Tab CASUAL: KHÔNG gợi ý, bất kể danh sách dài bao nhiêu. Chỉ có 12 ô, nhìn
        // hết trong một màn — chèn thêm năm ô lấy từ chính 12 ô đó là hiện trùng ngay
        // trước mắt người chơi. Các tab hệ máy (NES/SNES/GBA/GENESIS/PS1) giữ nguyên:
        // ở đó danh sách dài hàng trăm game và hàng gợi ý mới có việc để làm.
        //
        // `currentSystem` chỉ tồn tại ở GuiRetroGames; GuiCasualGames không có nên
        // biểu thức ra undefined và rơi xuống nhánh dưới — đúng ý, màn đó cũng bị
        // chặn tiếp bởi ngưỡng ba hàng.
        // Tab CARDS cùng lý do, và còn gắt hơn: mới ba ô. Nó vẫn rơi qua ngưỡng
        // ba hàng bên dưới nên chặn ở đây là dư — nhưng để ngưỡng ba hàng làm
        // việc này nghĩa là ngày nào nhóm bài đủ tám game thì hàng gợi ý tự mọc
        // ra mà không ai chủ ý bật.
        if (this.currentSystem === "casual" || this.currentSystem === "cards") {
            return;
        }

        // Dưới ba hàng thì thôi: lưới ngắn thì nhìn hết một màn không cần cuộn, chèn
        // thêm năm ô trùng vào đó chỉ tổ rối. Gợi ý chỉ có nghĩa ở tab dài hàng trăm
        // game mà người ta không bao giờ cuộn tới đuôi.
        if (!this.gameList || this.gameList.length < this.MAX_COL * 3) {
            return;
        }

        // Người mới tinh thì KHÔNG gợi ý. Chưa chơi game nào thì cả tab đều "chưa
        // chơi", năm ô bốc ra chỉ là năm cái ngẫu nhiên đội lốt đề xuất — vừa vô
        // nghĩa vừa đẩy danh sách thật xuống dưới ngay lần mở app đầu tiên, đúng
        // lúc người ta cần thấy một cái lưới sạch sẽ để tự chọn. Chơi một game rồi
        // thì hàng gợi ý mới có căn cứ, và tự nó hiện ra ở lần vào menu kế tiếp.
        var played = this.playedSet();
        if (Object.keys(played).length === 0) {
            return;
        }

        var fresh = [];
        for (var i = 0; i < this.gameList.length; i++) {
            if (!played[this.gameKeyOf(this.gameList[i])]) {
                fresh.push(this.gameList[i]);
            }
        }
        if (fresh.length < this.MAX_COL) {
            return;
        }

        if (this.suggestSeed === undefined) {
            this.suggestSeed = Math.floor(Math.random() * 100000);
        }
        var step = Math.max(1, Math.floor(fresh.length / this.MAX_COL));
        var start = this.suggestSeed % fresh.length;
        var picked = [];
        for (var k = 0; k < this.MAX_COL; k++) {
            picked.push(fresh[(start + k * step) % fresh.length]);
        }

        this.suggestCount = picked.length;
        this.gameList = picked.concat(this.gameList);
    },

    /**
     * Đặt tên game vào nhãn, ép nằm gọn trong bề ngang một ô.
     *
     * ccui.Text không tự giới hạn bề ngang: nó dài bao nhiêu thì vẽ bấy nhiêu. Tên NES
     * dài nhất chỉ 26 ký tự nên chuyện này chưa bao giờ lộ ra, nhưng danh sách
     * SNES/GBA/Genesis có tên tới 64 ký tự ("Pokemon Black - Special Palace Edition 1
     * by MB Hacks Goomba V2.2"), tràn sang ô bên cạnh và đè chữ chồng lên nhau.
     *
     * Ba nấc, đi từ nhẹ tay tới nặng tay:
     *   1. Vừa một dòng thì để nguyên.
     *   2. Không vừa thì BẺ HAI DÒNG. Bẻ đôi rồi mỗi dòng chỉ còn nửa số chữ, bề ngang
     *      thường lọt ngay ở cỡ chữ bình thường — đây mới là cách đọc dễ nhất.
     *   3. Hai dòng vẫn quá dài (tên siêu dài, hoặc một từ dính liền không bẻ được)
     *      thì mới thu hẹp chữ, và hẹp tới đáy vẫn thừa thì cắt bớt dòng cuối.
     *
     * Trước đây nhảy thẳng từ nấc 1 sang nấc 3: tên dài bị bóp còn 0.55 bề ngang, chữ
     * gầy nhẳng dính vào nhau, nhìn xấu mà cũng chẳng đọc được.
     */
    setGameName: function (label, text) {
        var maxWidth = this.TABLE_GAMES_CELL_SIZE.width / this.MAX_COL - this.NAME_PADDING;

        label.setScaleX(this.NAME_SCALE_X);
        label.setString(text);

        // getContentSize() trả bề ngang CHƯA nhân scale, nên bề ngang thật = width * scaleX.
        // Với chuỗi nhiều dòng, đây là bề ngang của dòng DÀI NHẤT — đúng thứ cần chặn.
        var full = label.getContentSize().width;
        if (full <= 0) return;
        if (maxWidth / full >= this.NAME_SCALE_X) return;

        var lines = this.splitTwoLines(text);
        label.setString(lines.join("\n"));
        full = label.getContentSize().width;
        if (full <= 0) return;

        var scale = maxWidth / full;
        if (scale >= this.NAME_SCALE_X) return;
        if (scale >= this.NAME_MIN_SCALE_X) {
            label.setScaleX(scale);
            return;
        }

        label.setScaleX(this.NAME_MIN_SCALE_X);
        var budget = maxWidth / this.NAME_MIN_SCALE_X;
        // Cắt ở DÒNG CUỐI, không cắt cả chuỗi: cắt cả chuỗi là mất luôn ký tự xuống
        // dòng, hai dòng lại dính về một.
        var last = lines.length - 1;
        var tail = lines[last];
        // Ước lượng số ký tự vừa ô theo tỉ lệ rồi mới chỉnh dần: mỗi setString là một
        // lượt dựng lại label, cắt từng ký tự từ đầu sẽ tốn ~40 lượt cho mỗi nhãn.
        var keep = Math.max(1, Math.floor(tail.length * budget / full));
        lines[last] = tail.substring(0, keep) + "...";
        label.setString(lines.join("\n"));
        while (keep > 1 && label.getContentSize().width > budget) {
            keep--;
            lines[last] = tail.substring(0, keep) + "...";
            label.setString(lines.join("\n"));
        }
    },

    /**
     * Bẻ tên game làm hai dòng, chọn khoảng trắng GẦN GIỮA nhất.
     *
     * Chọn gần giữa chứ không phải chỗ đầu tiên còn vừa: hai dòng dài xấp xỉ nhau thì
     * khối chữ cân, còn bẻ kiểu "nhồi đầy dòng trên" hay ra một dòng dài kèm một dòng
     * cụt lủn. Không có khoảng trắng nào (tên dính liền) thì cắt cứng giữa chuỗi —
     * xấu, nhưng vẫn hơn để nó tràn sang ô bên cạnh.
     */
    splitTwoLines: function (text) {
        var mid = Math.floor(text.length / 2);
        var best = -1;
        for (var i = 1; i < text.length - 1; i++) {
            if (text.charAt(i) !== " ") continue;
            if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
        }
        if (best > 0) return [text.substring(0, best), text.substring(best + 1)];
        return [text.substring(0, mid), text.substring(mid)];
    },

    tableCellTouched: function (table, cell) {
        //tableGames use matrix 20x5, so need use button, cannot use tableCellTouched
    },

    tableCellHighlight: function (table, cell) {
        this.currentCellFocused = cell;
    },

    tableCellUnhighlight: function (table, cell) {
        this.currentCellFocused = null;
    },

    onGameClick: function (table, index) {
        if (!(table === this.tableGames && this.currentCellFocused)) {
            return;
        }
        this.openGameAt(index);
    },

    /**
     * Mở game ở vị trí `index` của this.gameList. Tách khỏi onGameClick (22/10/2026) cho băng chuyền YOU MIGHT
     * LIKE của menu dọc (GUIsPortrait.js) gọi thẳng: cú chạm ở đó không đi qua TableView nên không có
     * currentCellFocused để qua cửa chặn chạm nhầm ở trên. Mọi việc bên dưới giữ nguyên.
     */
    openGameAt: function (index) {
        var game = this.gameList[index];
        if (!game) return;

        // Ghi vào bộ nhớ "đã chơi" NGAY tại cú chạm, trước mọi nhánh rẽ: hàng gợi ý chỉ
        // đề xuất game chưa có trong bộ nhớ này (xem applySuggestRow). Ghi ở đây vì đây
        // là cửa duy nhất cả game giả lập lẫn game casual đều đi qua. Ghi sớm hơn cả
        // quảng cáo và bước tải ROM là cố ý — người ta đã tỏ ý muốn chơi game này rồi,
        // gợi ý lại nó ở lần mở app sau là vô duyên, kể cả khi lượt mở bị huỷ giữa chừng.
        this.markGamePlayed(game);

        // Đếm số ván NGƯỜI DÙNG MỞ, không phải số quảng cáo đã chiếu. Bộ đếm này chỉ
        // phục vụ popup mời đánh giá app (`backToGameMenu` chờ nó bằng 2). Trước đây nó
        // nằm trong `checkShowAd` và chỉ tăng khi quảng cáo được phép chiếu, nên máy nào
        // không có quảng cáo lấp đầy thì popup không bao giờ hiện.
        // Dùng `|| 0` vì chỉ GuiRetroGames khởi tạo trường này trong ctor.
        this.gameClickCount = (this.gameClickCount || 0) + 1;
        // Bộ đếm mở khoá tab (luồng review 14/09): chỉ GuiRetroGames thường mới đếm.
        this.noteMenuPlay();

        // Game casual (type "js") chạy thẳng trong JS, không qua máy giả lập.
        //
        // Nhánh này trước đây gọi this.openJSGame(index) — một hàm KHÔNG hề tồn tại ở
        // đâu trong cây mã, nên đã bị comment đi. Hệ quả: ở GuiRetroGames lúc chưa mở
        // khoá, lưới hiện đầy game casual mà chạm vào không có gì xảy ra. GuiCasualGames không
        // dính vì nó tự nối click sang hàm riêng.
        if (game.type === "js") {
            this.launchJSGame(index);
            return;
        }
        if (game.type === "web") {
            this.launchWebGame(game);
            return;
        }

        // Mọi hệ máy khai báo trong EmulatorSystems đều đi chung một đường:
        // openEmulatorGame đọc game.system (applySystemFilter gắn vào theo tab đang
        // mở) để biết gọi core nào và có cần tải ROM về không.
        //
        // Chỗ này trước đây là switch chỉ có case "nes", nên khi ba danh sách
        // SNES/GBA/Genesis còn rỗng thì không ai thấy: tap một game ngoài NES rơi
        // ra ngoài switch và im lặng không làm gì.
        if (this.isEmulatorType(game.type)) {
            this.openEmulatorGame(index);
        }
    },

    /** Lớp cơ sở không đếm gì; GuiRetroGames (màn thường) ghi đè. */
    noteMenuPlay: function () {},

    /**
     * 29/09 (anh chot thu): NEN va THANH TIEU DE khong dung anh (start/menu_bg.jpg,
     * start/title_bg.jpg) nua ma ve bang mau, chon NGAU NHIEN moi lan dung menu
     * cho co cam giac moi. Ba rang buoc anh dat:
     *   1. mau TRAM, khong sang - banner game phai noi len tren nen;
     *   2. nen va thanh tieu de cung MOT HO MAU (cung hue): thanh dam hon nen,
     *      vach duoi thanh la mau nhan lech 30 do;
     *   3. nen co HOA TIET: caro / soc ngang / soc doc / soc cheo / cham,
     *      chenh sang rat nhe so voi nen.
     * Ve MOT lan bang DrawNode luc dung menu, khong ve lai moi khung
     * (drawnode-ve-lai-moi-khung-lam-crash). Lop den mo `panelBackground`
     * (voi anh cu) tat di - nen ve da tram san.
     */
    applyMenuTheme: function () {
        // 30/09: hai anh menu_bg.jpg / title_bg.jpg da XOA khoi repo va khoi
        // GuiGameMenu.json (imgBg, imgTitleBg khong con). APK cu ngoai kia van
        // co hai node do nen van phai an chung neu gap.
        var bg = this.imgBg, title = this.panelTitle;
        if (!title || !this._rootNode) return;
        var hsl = function (h, s, l) {
            h = ((h % 360) + 360) % 360;
            var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
            var r = 0, g = 0, b = 0;
            if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
            else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
            return cc.color(Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255), 255);
        };
        var hue = Math.random() * 360;
        var base = hsl(hue, 0.30, 0.25);    // nen
        var pat  = hsl(hue, 0.30, 0.29);    // hoa tiet: sang hon nen 4%
        var bar  = hsl(hue, 0.36, 0.16);    // thanh tieu de: dam hon nen
        var edge = hsl(hue + 30, 0.55, 0.50); // vach duoi thanh tieu de
        var sz = this._rootNode.getContentSize(), W = sz.width, H = sz.height;
        var node = new cc.DrawNode();
        node.drawRect(cc.p(0, 0), cc.p(W, H), base, 0, base);
        var kind = Math.floor(Math.random() * 5), i, j;
        if (kind === 0) {            // caro
            var C = 64;
            for (i = 0; i * C < W; i++) for (j = 0; j * C < H; j++) {
                if ((i + j) % 2) node.drawRect(cc.p(i * C, j * C), cc.p(i * C + C, j * C + C), pat, 0, pat);
            }
        } else if (kind === 1) {     // soc ngang
            for (j = 0; j < H; j += 48) node.drawRect(cc.p(0, j), cc.p(W, j + 24), pat, 0, pat);
        } else if (kind === 2) {     // soc doc
            for (i = 0; i < W; i += 48) node.drawRect(cc.p(i, 0), cc.p(i + 24, H), pat, 0, pat);
        } else if (kind === 3) {     // soc cheo
            for (i = -H; i < W; i += 72) {
                node.drawPoly([cc.p(i, 0), cc.p(i + 32, 0), cc.p(i + 32 + H, H), cc.p(i + H, H)], pat, 0, pat);
            }
        } else {                     // cham
            for (i = 24; i < W; i += 48) for (j = 24; j < H; j += 48) node.drawDot(cc.p(i, j), 4, pat);
        }
        node.setPosition(0, 0);
        // z thap hon moi con trong JSON (cung z 0 thi con them sau ve DE LEN).
        this._rootNode.addChild(node, -1);
        if (bg) bg.setVisible(false);
        if (this.panelBackground) this.panelBackground.setVisible(false);
        if (this.imgTitleBg) this.imgTitleBg.setVisible(false);
        title.setBackGroundColorType(ccui.Layout.BG_COLOR_SOLID);
        title.setBackGroundColor(bar);
        title.setBackGroundColorOpacity(255);
        if (this.borderBottom) {
            this.borderBottom.setBackGroundColorType(ccui.Layout.BG_COLOR_SOLID);
            this.borderBottom.setBackGroundColor(edge);
            this.borderBottom.setBackGroundColorOpacity(255);
        }
        cc.log('MENU THEME: hue ' + Math.round(hue) + ' kind ' + kind);
    },

    /** Chữ trên thanh tiêu đề ("RETRO GAMES" trong GuiGameMenu.json). */
    setTitle: function (text) {
        if (this.lbTitle) this.lbTitle.setString(text);
        this.syncTitleFx();
    },

    /**
     * 01/10 (anh: "sửa text title trên topbar cho đẹp hơn, thêm outline, hiệu ứng").
     * Chữ tiêu đề là NĂM lớp chồng lên nhau, cùng font, cùng cỡ, cùng hộp:
     *   1. viền kem ngoài cùng + bóng đổ: nhãn riêng, viền 9;
     *   2. nút JSON lbTitle: chữ vàng đậm, viền nâu 6;
     *   3. nửa trên chữ vàng nhạt: nhãn viền 6 màu TRONG SUỐT, cắt bằng scissor;
     *   4. vệt sáng chéo quét qua chữ mỗi vài giây: mười lát scissor xếp bậc thang,
     *      hoà màu kiểu cộng sáng;
     *   5. tia lấp lánh bốn cánh ở góc phải trên khi vệt sáng đi hết chữ.
     * Không dùng ClippingNode (stencil chỉ 1 bit, xem panel tải game) cũng không dùng
     * shader riêng (mất khi GL dựng lại). Scissor của ccui.Layout đã chạy ở sảnh
     * Galaxy Wing. Các lớp trùng khít dù cỡ viền khác nhau: engine giữ nguyên bước
     * tiến chữ và nới hộp chữ đều hai phía theo cỡ viền (CCFontFreeType.cpp,
     * CCFontAtlas.cpp), nên cùng hộp, cùng neo giữa là khớp.
     */
    TITLE_FX: {
        RING: [255, 244, 214], RING_SIZE: 9,   // viền kem; nút scale 1.2 -> 11 đơn vị thiết kế
        INK: [70, 34, 6], INK_SIZE: 6,         // viền nâu; x1.2 = 7
        GOLD_LO: [255, 182, 40],               // nửa dưới chữ
        GOLD_HI: [255, 238, 150],              // nửa trên chữ
        SHADOW: [0, 0, 0, 160], SHADOW_Y: 6,   // bóng đổ thẳng xuống; x1.2 = 7
        CAP_H: 0.6875, CAP_DROP: 0.0713,       // Paytone One (em): cao chữ hoa, tâm chữ hoa dưới tâm hộp
        SHINE_SLICES: 10, SHINE_W: 40, SHINE_SLANT: 48, SHINE_ALPHA: 140,
        SHINE_TIME: 0.8, SHINE_REST: 3.6, SHINE_FIRST: 1.2
    },

    /** Một nhãn cùng bố cục với lbTitle: cùng font, cỡ, hộp, canh lề, neo, scale. */
    makeTitleLayer: function (fill, outline, outlineSize) {
        var base = this.lbTitle;
        var t = new ccui.Text(base.getString(), res.FONT_UI, base.getFontSize());
        t.ignoreContentAdaptWithSize(false);
        t.setContentSize(base.getContentSize());
        t.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
        t.setTextVerticalAlignment(cc.VERTICAL_TEXT_ALIGNMENT_CENTER);
        t.setAnchorPoint(base.getAnchorPoint());
        t.setScaleX(base.getScaleX());
        t.setScaleY(base.getScaleY());
        t.setTextColor(fill);
        t.enableOutline(outline, outlineSize);
        return t;
    },

    styleTitle: function () {
        var base = this.lbTitle, panel = this.panelTitle, C = this.TITLE_FX;
        if (!base || !panel || this._titleFx) return;
        var col = function (a) { return cc.color(a[0], a[1], a[2], a.length > 3 ? a[3] : 255); };
        var clear = cc.color(0, 0, 0, 0);
        // z DƯƠNG cho cả cụm: ccui.Layout vẽ con z âm TRƯỚC lớp màu nền của chính nó
        // (ProtectedNode::visit), lớp viền kem đặt z âm là bị nền thanh che mất.
        var z = Math.max(0, base.getLocalZOrder()) + 1;
        base.setLocalZOrder(z + 1);
        var fx = { slices: [], t: 0 };

        fx.ring = this.makeTitleLayer(col(C.RING), col(C.RING), C.RING_SIZE);
        fx.ring.enableShadow(col(C.SHADOW), cc.size(0, -C.SHADOW_Y), 0);
        panel.addChild(fx.ring, z);

        base.setTextColor(col(C.GOLD_LO));
        base.enableOutline(col(C.INK), C.INK_SIZE);

        fx.topClip = new ccui.Layout();
        fx.topClip.setClippingEnabled(true);
        fx.topClip.setClippingType(ccui.Layout.CLIPPING_SCISSOR);
        panel.addChild(fx.topClip, z + 2);
        fx.top = this.makeTitleLayer(col(C.GOLD_HI), clear, C.INK_SIZE);
        fx.topClip.addChild(fx.top);

        // Khung scissor chỉ tính lại khi node CHA đổi chỗ (Layout::scissorClippingVisit
        // xem parentFlags), nên các lát nằm trong một node cha và chỉ node cha di chuyển.
        fx.shine = new cc.Node();
        panel.addChild(fx.shine, z + 3);
        for (var i = 0; i < C.SHINE_SLICES; i++) {
            var clip = new ccui.Layout();
            clip.setClippingEnabled(true);
            clip.setClippingType(ccui.Layout.CLIPPING_SCISSOR);
            fx.shine.addChild(clip);
            var lb = this.makeTitleLayer(cc.color(255, 255, 255, C.SHINE_ALPHA), clear, C.INK_SIZE);
            // Cộng sáng (dst ONE): ra màu ánh sáng chứ không phải mảng trắng đục. Dạng
            // object vì setBlendFunc(src, dst) chỉ được bọc cho vài lớp (jsb_cocos2d.js);
            // try để một hiệu ứng trang trí không bao giờ làm gãy cả menu.
            try { lb.getVirtualRenderer().setBlendFunc({ src: cc.SRC_ALPHA, dst: cc.ONE }); } catch (e) { cc.log("title shine blend: " + e); }
            clip.addChild(lb);
            fx.slices.push({ clip: clip, label: lb, x0: 0, y0: 0 });
        }

        // Tia lấp lánh: hai hình thoi mảnh vuông góc + quầng mờ. Hình thoi là đa giác
        // LỒI: drawPoly tô theo quạt từ đỉnh đầu, hình sao lõm sẽ bị tô tràn ra ngoài.
        // Vẽ MỘT lần, sau đó chỉ đổi scale/góc (drawnode-ve-lai-moi-khung-lam-crash).
        var sp = new cc.DrawNode();
        var white = cc.color(255, 255, 255, 255);
        sp.drawDot(cc.p(0, 0), 12, cc.color(255, 255, 255, 80));
        sp.drawPoly([cc.p(0, 26), cc.p(4.5, 0), cc.p(0, -26), cc.p(-4.5, 0)], white, 0, white);
        sp.drawPoly([cc.p(26, 0), cc.p(0, 4.5), cc.p(-26, 0), cc.p(0, -4.5)], white, 0, white);
        sp.setScale(0);
        panel.addChild(sp, z + 4);
        fx.spark = sp;

        fx.tick = this.tickTitleShine.bind(this);
        this._titleFx = fx;
        this.syncTitleFx();
    },

    /** Chép chuỗi sang mọi lớp và tính lại các khung cắt (gọi sau mỗi setTitle). */
    syncTitleFx: function () {
        var fx = this._titleFx, base = this.lbTitle, C = this.TITLE_FX;
        if (!fx || !base) return;
        var text = base.getString();
        var p = base.getPosition();
        fx.ring.setString(text);
        fx.ring.setPosition(p);
        fx.top.setString(text);
        for (var i = 0; i < fx.slices.length; i++) fx.slices[i].label.setString(text);

        // Bề ngang chữ thật phải đo bằng nhãn tạm KHÔNG khoá hộp: nhãn hộp cố định
        // trả về đúng bề ngang hộp (labelttf-setdimensions-khoa-be-ngang).
        var probe = new ccui.Text(text, res.FONT_UI, base.getFontSize());
        var tw = probe.getContentSize().width * base.getScaleX();
        var em = base.getFontSize() * base.getScaleY();
        var capC = p.y - C.CAP_DROP * em, capH = C.CAP_H * em;
        var lo = capC - capH / 2 - 3, hi = capC + capH / 2 + 3;
        var size = this.panelTitle.getContentSize();
        fx.px = p.x;
        fx.py = p.y;
        fx.textL = p.x - tw / 2;
        fx.textR = p.x + tw / 2;

        // Nửa trên: từ tâm chữ hoa lên hết thanh.
        fx.topClip.setContentSize(cc.size(size.width, size.height - capC));
        fx.topClip.setPosition(0, capC);
        fx.top.setPosition(p.x, p.y - capC);

        // Vệt sáng: lát dưới cùng lệch trái nhất, lên mỗi lát dịch phải -> nghiêng "/".
        var n = fx.slices.length, h = (hi - lo) / n;
        for (i = 0; i < n; i++) {
            var sl = fx.slices[i];
            sl.x0 = i * C.SHINE_SLANT / (n - 1);
            sl.y0 = lo + i * h;
            sl.clip.setContentSize(cc.size(C.SHINE_W, h + 1));   // +1: khỏi hở khe giữa hai lát
            sl.clip.setPosition(sl.x0, sl.y0);
        }
        fx.from = fx.textL - C.SHINE_W - C.SHINE_SLANT - 10;
        fx.to = fx.textR + 10;
        fx.spark.setPosition(fx.textR - 0.14 * em, hi - 4);
        this.placeTitleShine(fx.from);
    },

    /** Đặt vệt sáng ở hoành độ X; nhãn trong mỗi lát lùi ngược lại để chữ đứng yên. */
    placeTitleShine: function (X) {
        var fx = this._titleFx;
        fx.shine.setPositionX(X);
        for (var i = 0; i < fx.slices.length; i++) {
            var sl = fx.slices[i];
            sl.label.setPosition(fx.px - X - sl.x0, fx.py - sl.y0);
        }
    },

    /** Gọi ở onEnter: replaceScene dọn mất lịch chạy, như sóng chữ YOU MIGHT LIKE. */
    restartTitleShine: function () {
        var fx = this._titleFx;
        if (!fx) return;
        this.unschedule(fx.tick);
        fx.t = -this.TITLE_FX.SHINE_FIRST;
        fx.parked = true;
        fx.sparkOn = false;
        fx.spark.setScale(0);
        this.placeTitleShine(fx.from);
        this.schedule(fx.tick);
    },

    /** Mỗi khung chỉ đổi vị trí/scale, không dựng hay vẽ lại gì. */
    tickTitleShine: function (dt) {
        var fx = this._titleFx, C = this.TITLE_FX;
        if (!fx) return;
        fx.t += dt;
        if (fx.t < 0) return;
        var t = fx.t % (C.SHINE_TIME + C.SHINE_REST);
        if (t <= C.SHINE_TIME) {
            var k = t / C.SHINE_TIME;
            k = k * k * (3 - 2 * k);                 // smoothstep: vào và ra đều mềm
            this.placeTitleShine(fx.from + (fx.to - fx.from) * k);
            fx.parked = false;
        } else if (!fx.parked) {
            this.placeTitleShine(fx.from);
            fx.parked = true;
        }
        // Lấp lánh: bật lúc vệt sáng tới gần mép phải, tắt hẳn sau 0,5 giây.
        var s = t - C.SHINE_TIME * 0.8;
        if (s >= 0 && s <= 0.5) {
            fx.spark.setScale(s < 0.15 ? s / 0.15 : 1 - (s - 0.15) / 0.35);
            fx.spark.setRotation(s * 180);
            fx.sparkOn = true;
        } else if (fx.sparkOn) {
            fx.spark.setScale(0);
            fx.sparkOn = false;
        }
    },

    /** type của game có phải một hệ máy giả lập trong EmulatorSystems không. */
    isEmulatorType: function (type) {
        for (var i = 0; i < EmulatorSystems.length; i++) {
            if (EmulatorSystems[i].id === type) {
                return true;
            }
        }
        return false;
    },

});


/*
 * LUONG REVIEW / MO KHOA TAB (anh chot 14/09) - xem so do o docs/REVIEW-FLOW.
 *
 *   reviewTabs (config) RONG:
 *     review     -> luoi game pixel, khong tab, tieu de GAMES.
 *     thuong     -> chua het delay: luoi pixel; het delay: nut SEARCH; bam xong: du tab.
 *   reviewTabs KHAC RONG (vd ["casual","cards"]):
 *     review     -> chi cac tab trong danh sach, xep DUNG thu tu danh sach, tieu de GAMES.
 *     thuong     -> het delay VA da mo >= 2 game tu menu nay: du tab;
 *                   chua du: chi cac tab trong danh sach. Khong co nut SEARCH.
 *   lockTabsCountries (config) co ma nuoc cua nguoi dung (worker suy tu IP):
 *     thuong     -> KHONG BAO GIO mo du tab, luon chi reviewTabs (01/10, ban Card Games
 *                   khai ["VN"]). Danh sach rong (mac dinh) = khong khoa ai.
 *   Tab reviewOnly (PIXEL, 05/10): chi hien khi id nam trong reviewTabs (review +
 *                   chua mo khoa); dai tab day du sau khi mo khoa KHONG co no.
 *   Dai tab luon chia deu be ngang cho so tab dang hien; 1 tab = an dai tab.
 *   Tieu de man thuong doi theo tab dang chon ("NES GAMES"); man review luon "GAMES".
 *   Ve tu game -> backToGameMenu -> refreshTabs() tinh lai theo dieu kien.
 */
var GuiRetroGames = GuiGameMenu.extend({
    /** So game phai mo tu menu nay (khong tinh man review) de mo du tab. */
    MENU_PLAYS_TO_UNLOCK: 2,

    ctor: function (opts) {
        this.gameClickCount = 0;
        // Che do review: cung lop nay nhung chi hien tab trong reviewTabs, khong
        // dem luot choi, khong tinh gio delay, khong popup game moi.
        this.reviewMode = !!(opts && opts.review);

        // Mở app lên là quay về đúng tab lần trước đang đứng. Người chơi Genesis
        // không có lý do gì phải vuốt qua bốn tab mỗi lần mở app chỉ vì "nes" là
        // mặc định trong code.
        //
        // Không phải lo tab lưu lại đã biến mất (chưa mở khoá, hoặc thiếu core):
        // initSystemTabs ở cuối ctor rà lại danh sách tab dựng được, không thấy
        // thì tự kéo currentSystem về tab đầu — xem đoạn hasCurrent ở đó.
        //
        // Chưa lưu tab nào (cài mới; màn review cũng không lưu) thì bản app có game chủ
        // mặc định đứng ở tab chứa game chủ, không phải "nes": lần mở đầu vào thẳng game
        // chủ, thoát ra là thấy ngay tab của nó (anh 31/10/2026).
        this.currentSystem = CacheUtils.getStringFromKey(this.LAST_TAB_CACHE_KEY, "") ||
                             this.mainGameTab() || "nes";
        // Man review khong dung tab luu, dung tab dau trong danh sach review.
        if (this.reviewMode) {
            var rt = JsonRemoteConfig.getInstance().getReviewTabs();
            if (rt.length) this.currentSystem = rt[0];
        }
        // PixelGames chứ không phải CasualGameList: nhánh này là màn CHƯA MỞ KHOÁ —
        // đúng cái màn người duyệt Google Play nhìn thấy, và cũng là màn của người vừa
        // cài xong (còn trong delay time, hoặc chưa bấm SEARCH). Ở đó mọi ô phải mở
        // được ngay. 12 game casual đều là game cloud, không có mã trong APK, nên chạm
        // vào là một lượt tải — mà người duyệt thì có thể đang ở mạng chặn hoặc không
        // đợi. GuiCasualGames (chế độ review) dùng đúng mảng này.
        // Danh sach that duoc refreshTabs() (cuoi initSystemTabs) dat lai theo
        // dieu kien; day chi la gia tri de initTableGames co cai ma dung.
        this.gameList = PixelGames;
        this._super();

        // Cờ này từng dùng để giấu ảnh bìa thật cho tới khi người dùng chơi đủ vài ván.
        // Giờ NUMBER_PLAY_REQUIRED_BEFORE_SHOW_REAL_ICON = 0 nên nó luôn bật, mà bộ đếm
        // lượt chơi cũng đã dời sang SharedPreferences bên Java (MyGameAds.java) nên
        // NUMBER_FIRST_PLAY_KEY không còn ai ghi nữa. Giữ nguyên biến vì buildTableCell
        // vẫn đọc, nhưng đừng đọc lại cache đã chết.
        this.isShowRealIconNESGame = (GameUtils.NUMBER_PLAY_REQUIRED_BEFORE_SHOW_REAL_ICON === 0);

        this.firstShowRetroGamesTime = 0;
        // Man review khong khoi dong dong ho delay: "lan dau mo gui" la lan dau
        // mo GuiRetroGames that.
        if (!this.reviewMode) this.initFirstShowRetroGamesTime();

        this.initTableGames();
        this.initSystemTabs();

        if (!this.reviewMode) {
            this.loadNewGames();
            JsonRemoteConfig.getInstance().setNewGamesListener(this.loadNewGames.bind(this));
        }
    },

    onEnter: function () {
        this._super();

        // Lần cài đầu (anh 08/12): chưa có config nào thì delay mặc định 60 phút dựng lưới pixel, 1-2 s sau config
        // về lại nhảy sang nút SEARCH. Chờ config (tối đa GameUtils.FIRST_CONFIG_WAIT_MS) với lưới trống rồi mới dựng.
        // Chỉ một lần mỗi phiên; quá hạn mà chưa có config thì dựng bằng mặc định như cũ (an toàn cho máy review).
        if (!this.reviewMode && this.awaitingFirstConfig === undefined) {
            var rcfg = JsonRemoteConfig.getInstance();
            this.awaitingFirstConfig = !rcfg.everLoaded && !rcfg.loaded;
            if (this.awaitingFirstConfig) {
                var waiter = this;
                var stopWait = function () {
                    if (!waiter.awaitingFirstConfig) return;
                    waiter.awaitingFirstConfig = false;
                    waiter.refreshTabs();
                };
                rcfg.addLoadedListener(stopWait);
                setTimeout(stopWait, (typeof GameUtils.FIRST_CONFIG_WAIT_MS === "number") ? GameUtils.FIRST_CONFIG_WAIT_MS : 4000);
                this.refreshTabs();
            }
        }

        // Vừa thoát một game JS do chính menu này mở (_runJSScene): đi đường backToGameMenu như game giả lập
        // (refreshTabs, popup RATE khi đủ 2 lượt, popup NEW GAME). Trễ 0,5 s như GuiStart.backToGameMenu cho cảnh menu
        // dựng xong. Màn review không có popup nên chỉ xoá cờ.
        if (gv.jsGameReturnMenu === this) {
            gv.jsGameReturnMenu = null;
            if (!this.reviewMode) {
                var me = this;
                this.scheduleOnce(function () { me.backToGameMenu(); }, 0.5);
            }
        }

        if (this.reviewMode) { this.refreshTabs(); return; }

        if (this.getTimeRemainToShowRetroGames() > 0)
            this.schedule(this.update, 0.1);
        else {
            this.processSearchGames();
        }
    },

    update: function (dt) {
        var timeRemain = this.getTimeRemainToShowRetroGames();
        //cc.log("Time remain = " + timeRemain);
        if (timeRemain <= 0) {
            this.processSearchGames();
            this.unschedule(this.update);
        }
    },

    /* -- luong review / mo khoa tab (14/09) ---------------------------------- */

    /**
     * Id tab review trong config, chi giu nhung tab da dung duoc (co trong systemTabs).
     * Giu DUNG thu tu trong config (anh chot 05/10): dai tab o man review / chua mo
     * khoa xep theo thu tu nay chu khong theo EmulatorSystems.
     */
    reviewTabs: function () {
        var ids = JsonRemoteConfig.getInstance().getReviewTabs();
        var out = [];
        for (var i = 0; i < ids.length; i++) {
            if (this.findSystemTab(ids[i]) && out.indexOf(ids[i]) < 0) out.push(ids[i]);
        }
        return out;
    },

    findSystemTab: function (systemId) {
        for (var i = 0; i < (this.systemTabs || []).length; i++) {
            if (this.systemTabs[i].systemId === systemId) return this.systemTabs[i];
        }
        return null;
    },

    menuPlays: function () {
        return CacheUtils.getNumberFromKey(CacheKey.RETRO_MENU_PLAYS_KEY, 0) | 0;
    },

    noteMenuPlay: function () {
        if (this.reviewMode) return;
        CacheUtils.setNumberFromKey(CacheKey.RETRO_MENU_PLAYS_KEY, this.menuPlays() + 1);
    },

    /** Da du dieu kien hien DU tab chua (man thuong). */
    unlockedAll: function () {
        if (this.reviewMode) return false;
        // Khoa theo quoc gia dat TRUOC delay: nuoc bi khoa thi het delay cung khong mo.
        if (JsonRemoteConfig.getInstance().isTabsLockedByCountry()) return false;
        if (this.getTimeRemainToShowRetroGames() > 0) return false;
        if (this.reviewTabs().length === 0) return this.isSearchedGames();
        return this.menuPlays() >= this.MENU_PLAYS_TO_UNLOCK;
    },

    /**
     * Id cac tab duoc hien luc nay, DUNG thu tu se xep tren dai tab: du tab = thu tu
     * EmulatorSystems; review / chua mo khoa = thu tu reviewTabs trong config.
     * Rong = luoi pixel / SEARCH.
     */
    visibleSystems: function () {
        var all = [];
        for (var i = 0; i < this.systemTabs.length; i++) {
            // Tab reviewOnly (PIXEL) chi di qua reviewTabs(), khong vao dai tab day du.
            if (!this.systemTabs[i].reviewOnly) all.push(this.systemTabs[i].systemId);
        }
        var vis;
        if (this.reviewMode) vis = this.reviewTabs();
        else if (this.unlockedAll()) vis = all;
        else vis = this.reviewTabs();
        return this.withoutLockedTabs(vis);
    },

    /**
     * 03/12 (anh): ban app co game chu la game casual, hoac ban app KHONG co list mo san (reviewTabs rong,
     * phai bam SEARCH nhu app retro) thi tab CARDS chi hien sau cardsTabDelayDays ngay ke tu luc cai
     * (DATE_INSTALLED_KEY). Ban app game chu la game bai (Card Games) / ban co list mo san: khong ap.
     */
    cardsTabGated: function () {
        var scene = GameUtils.MAIN_GAME_SCENE;
        if (scene) return this.mainGameTab() === "casual";
        return JsonRemoteConfig.getInstance().getReviewTabs().length === 0;
    },

    /** Con khoa tab CARDS khong (chua du so ngay). */
    cardsTabLocked: function () {
        if (!this.cardsTabGated()) return false;
        var days = JsonRemoteConfig.getInstance().getCardsTabDelayDays();
        if (!(days > 0)) return false;
        return this.installedWithinDays(days);
    },

    /** Cai app chua du `days` ngay (tinh tu DATE_INSTALLED_KEY). */
    installedWithinDays: function (days) {
        var installed = CacheUtils.getNumberFromKey(CacheKey.DATE_INSTALLED_KEY, 0);
        if (!installed) return true;                       // chua ghi ngay cai (khong le) -> coi nhu vua cai
        return Date.now() - installed < days * 24 * 60 * 60 * 1000;
    },

    /**
     * Tab con khoa khong (chua du so ngay ke tu luc cai). CARDS: cardsTabDelayDays + dieu kien cardsTabGated nhu cu.
     * 11/12 (anh) tab nao cung co delay: CASUAL = casualTabDelayDays, tab he may retro (NES/SNES/GBA/GENESIS/PS1)
     * = retroTabDelayDays; PIXEL khong co. Tab chua game chu khong bao gio khoa (game chu luon co duong vao).
     */
    tabLocked: function (systemId) {
        if (systemId === "cards") return this.cardsTabLocked();
        if (systemId === "pixel") return false;
        var cfg = JsonRemoteConfig.getInstance();
        var days = (systemId === "casual") ? cfg.getCasualTabDelayDays() : cfg.getRetroTabDelayDays();
        if (!(days > 0) || systemId === this.mainGameTab()) return false;
        return this.installedWithinDays(days);
    },

    withoutLockedTabs: function (ids) {
        var out = [];
        for (var i = 0; i < ids.length; i++) if (!this.tabLocked(ids[i])) out.push(ids[i]);
        return out;
    },

    /**
     * Tinh lai toan bo man theo dieu kien hien tai: tab nao hien, dai tab co hien
     * khong, bang game hien danh sach nao, tieu de. Goi luc vao man, sau SEARCH va
     * moi lan tu game ve menu.
     */
    refreshTabs: function () {
        if (!this.systemTabs) return;
        var vis = this.visibleSystems();
        for (var i = 0; i < this.systemTabs.length; i++) {
            this.systemTabs[i].visibleNow = (vis.indexOf(this.systemTabs[i].systemId) >= 0);
        }
        this.layoutSystemTabs(vis);

        if (vis.length === 0) {
            // Luong cu: het delay ma chua bam SEARCH thi luoi trong + nut SEARCH;
            // con lai (dang delay, man review, hoac nuoc bi khoa tab) la luoi game pixel.
            // Nuoc bi khoa thi khong bay nut SEARCH: bam xong cung khong mo duoc gi.
            var searching = !this.reviewMode && this.reviewTabs().length === 0 &&
                            !JsonRemoteConfig.getInstance().isTabsLockedByCountry() &&
                            this.getTimeRemainToShowRetroGames() <= 0 && !this.isSearchedGames();
            // Đang chờ config lần đầu (onEnter): lưới trống, chưa hiện game pixel lẫn nút SEARCH.
            this.gameList = (searching || this.awaitingFirstConfig) ? [] : this.mainGameFirst(PixelGames);
            if (this.tableGames) this.tableGames.reloadData();
        } else {
            if (vis.indexOf(this.currentSystem) < 0) this.currentSystem = vis[0];
            this.applySystemFilter();
        }
        this.updateSystemTabsVisual();
    },

    updateTitle: function () {
        if (this.reviewMode) { this.setTitle("GAMES"); return; }
        var tab = this.findSystemTab(this.currentSystem);
        if (!tab || !tab.visibleNow) { this.setTitle("RETRO GAMES"); return; }
        this.setTitle(tab.systemTitle);
    },

    isSearchedGames: function () {
        // Bản app có game chủ (GameUtils.MAIN_GAME_SCENE) bỏ hẳn bước SEARCH (anh 29/10/2026: "Khi có game chủ
        // rồi thì ko cần bước search game files nữa"): hết review + hết delay là vào thẳng đủ tab.
        if (GameUtils.MAIN_GAME_SCENE) return true;
        // Remote `showSearchGames` = false (anh 07/12): bỏ bước nút SEARCH, coi như đã tìm -> hết delay là hiện thẳng.
        if (!JsonRemoteConfig.getInstance().getShowSearchGames()) return true;
        var isSearched = CacheUtils.getBoolFromKey(CacheKey.SEARCHED_GAMES_KEY, false);
        return isSearched;
    },

    processSearchGames: function () {

        // Co danh sach tab review: khong co buoc SEARCH, refreshTabs tu quyet.
        var legacy = (this.reviewTabs().length === 0);
        if (!legacy || this.isSearchedGames()) {
            this.btnSearch.setVisible(false);
            this.lbSearch.setVisible(false);
            this.refreshTabs();
        } else { // not searched
            this.btnSearch.setVisible(true);
            this.lbSearch.setVisible(true);
            this.refreshTabs();
        }
    },

    onBtnSearchClicked: function () {
        CacheUtils.setBoolFromKey(CacheKey.SEARCHED_GAMES_KEY, true);

        this.btnSearch.setVisible(false);
        this.lbSearch.setVisible(false);

        this.panelSearching.setVisible(true);

        var originalStr = this.lbSearching.getString();
        this.lbSearching.runAction(cc.sequence(
            cc.sequence(
                cc.delayTime(0.1),
                cc.callFunc(function () {
                    this.lbSearching.setString(originalStr)
                }.bind(this)),
                cc.delayTime(0.1),
                cc.callFunc(function () {
                    this.lbSearching.setString(this.lbSearching.getString() + ".")
                }.bind(this)),
                cc.delayTime(0.1),
                cc.callFunc(function () {
                    this.lbSearching.setString(this.lbSearching.getString() + ".")
                }.bind(this)),
                cc.delayTime(0.1),
                cc.callFunc(function () {
                    this.lbSearching.setString(this.lbSearching.getString() + ".")
                }.bind(this))
            ).repeat(10),
            cc.callFunc(function () {
                this.panelSearching.setVisible(false);
                this.refreshTabs();
                // CỐ Ý không gọi loadNewGames() ở đây. Ngay sau khi vừa mở khoá được danh
                // sách game thật mà đã bồi ngay popup quảng bá game khác là đuổi người dùng
                // đi đúng lúc họ hào hứng nhất. Để họ chơi trước; popup sẽ có cơ hội ở lần
                // mở app sau, hoặc lúc thoát game về menu (backToGameMenu).
            }.bind(this))));
    },

    loadNewGames: function () {
        cc.log("###### loadNewGames");

        var newGameList = JsonRemoteConfig.getInstance().getNewGames();
        if (newGameList.length === 0) return;

        var gameData = newGameList[0]; //only show a banner
        if (!gameData || !gameData.imgUrl) return;
        if (!this.unlockedAll()) return;
        if (!GameUtils.canShowNewGame(gameData)) return;

        this.loadNewGameBanner(gameData.imgUrl, function (texture) {
            if (texture == null) return;
            if (gv.guiMgr.getGuiById(GuiId.POPUP_NEW_GAME)) return;

            GameUtils.markNewGameShown();
            gv.guiMgr.addGui(new PopupNewGame(texture, gameData), GuiId.POPUP_NEW_GAME, LayerId.LAYER_POPUP);
        });
    },

    /**
     * Nạp ảnh banner game mới rồi trả texture qua callback (null nếu hỏng).
     *
     * TextureCache::addImageAsync chỉ đọc file trên đĩa: CCTextureCache.cpp:209 gọi
     * isFileExist(fullpath), không khớp là callback(nullptr) ngay và KHÔNG hề đụng tới mạng.
     * Nên trên máy thật, truyền thẳng imgUrl dạng "https://..." vào đó thì texture luôn null
     * và popup game mới không bao giờ hiện được — cả tính năng chết câm mà không báo lỗi gì.
     * Phải tải file về writable path trước, rồi mới nạp từ đường dẫn cục bộ.
     */
    loadNewGameBanner: function (imgUrl, callback) {
        var cache = cc.director.getTextureCache();

        // Bản web addImageAsync nạp được URL trực tiếp, chỉ bản native mới cần tải trước.
        if (!cc.sys.isNative || imgUrl.indexOf("http") !== 0) {
            cache.addImageAsync(imgUrl, callback, this);
            return;
        }

        // URL chứa "/" và "?" nên không đặt thẳng làm tên file được; băm ra số cho gọn.
        // Đuôi .png chỉ để dễ nhìn; Image::detectFormat nhận dạng bằng magic byte đầu file
        // nên ảnh JPEG lưu tên .png vẫn nạp đúng.
        var hash = 0;
        for (var i = 0; i < imgUrl.length; i++) {
            hash = ((hash << 5) - hash + imgUrl.charCodeAt(i)) | 0;
        }
        var localPath = jsb.fileUtils.getWritablePath() + "newgame_" + (hash >>> 0) + ".png";

        // CỐ Ý tải lại mỗi lần chứ không tái dùng file cũ trên đĩa: chủ dự án thay banner
        // bằng cách up đè lên cùng tên file, mà tên file ở đây băm từ URL nên URL không đổi
        // -> tái dùng file cũ là banner mới không bao giờ hiện ra. canShowNewGame đã chặn
        // tối đa 1 lần/giờ nên nhiều nhất cũng chỉ một lượt tải mỗi giờ, không đáng tiếc.
        // Texture cũ cùng đường dẫn cũng phải bỏ, nếu không addImageAsync trả lại ảnh cũ
        // trong _textures mà không thèm đọc file mới (CCTextureCache.cpp:198).
        cache.removeTextureForKey(localPath);
        jsb.fileUtils.removeFile(localPath);

        // Giữ downloader trong thuộc tính của gui: để biến cục bộ thì GC dọn giữa chừng,
        // task tải chết im không gọi callback nào.
        this.bannerDownloader = new jsb.Downloader();
        this.bannerDownloader.setOnFileTaskSuccess(function () {
            cache.addImageAsync(localPath, callback, this);
        }.bind(this));
        this.bannerDownloader.setOnTaskError(function () {
            cc.log("loadNewGameBanner: tai banner that bai - " + imgUrl);
            // Dọn file dở dang để lần mở app sau tải lại từ đầu thay vì nạp file hỏng.
            jsb.fileUtils.removeFile(localPath);
            callback(null);
        });
        this.bannerDownloader.createDownloadFileTask(imgUrl, localPath, imgUrl);
    },

    initFirstShowRetroGamesTime: function () {
        this.firstShowRetroGamesTime = CacheUtils.getNumberFromKey(CacheKey.FIRST_SHOW_RETRO_GAMES_TIME, 0);
        if (this.firstShowRetroGamesTime === 0) {//not saved
            this.firstShowRetroGamesTime = Date.now();
            CacheUtils.setNumberFromKey(CacheKey.FIRST_SHOW_RETRO_GAMES_TIME, this.firstShowRetroGamesTime);
        }
    },

    /** Giu ten cu cho ai con goi: "da mo du tab chua". */
    checkShowRetroGames: function () {
        return this.unlockedAll();
    },

    getTimeRemainToShowRetroGames: function () {
        var timeLength = Date.now() - this.firstShowRetroGamesTime;
        return (JsonRemoteConfig.getInstance().getShowRetroGamesTimeDelay() * 60 * 1000 - timeLength);
    },

    /**
     * Van thứ ba, chỉ có ở màn này: đang có lượt tải ROM chạy thì thôi — một phiên tải chỉ
     * một quảng cáo. Bấm 3 game liên tiếp thì chỉ game đầu chiếu, hai game sau đi thẳng
     * vào hàng đợi. Van này ở LẠI JS vì Java không biết gì về hàng đợi tải ROM.
     *
     * Hai van kia (lượt chơi miễn phí, giãn cách thời gian) nằm bên MyGameAds.java; xem
     * chú thích của GuiGameMenu.checkShowAd.
     *
     * Chặn ở ĐÂY, trước _super(), là cố ý: _super() tăng bộ đếm lượt chơi và đóng dấu mốc
     * thời gian. Hỏi nó rồi mới chặn là tiêu mất một lượt miễn phí cho một quảng cáo không
     * bao giờ chiếu.
     */
    checkShowAd: function () {
        if (this.hasActiveDownload()) {
            cc.log("checkShowAd: blocked, dang co luot tai chay");
            return false;
        }
        return this._super();
    },

    /** Có lượt tải nào đang chạy hoặc đang xếp hàng không. */
    hasActiveDownload: function () {
        var downloads = this.ensureDownloadState();
        for (var key in downloads) {
            if (downloads.hasOwnProperty(key)) {
                return true;
            }
        }
        return false;
    },

    backToGameMenu: function () {
        // iOS (P2 08/12): lan dau thoat game thi xin quyen thong bao giu chan (ban iOS cua
        // RetentionScheduler.onFirstGameExit). Android khong vao dong nay.
        if (cc.sys.os === cc.sys.OS_IOS) NativeUtils.onGameExitIOS();
        // iOS (Premium 07/12): ve menu tu game gia lap -> xet loi moi Premium sau NEW GAME / RATE
        // (IOSPremiumUI.onMenuReturn, hang cho chung). Android khong vao dong nay.
        if (cc.sys.os === cc.sys.OS_IOS && typeof IOSPremiumUI !== "undefined") IOSPremiumUI.onMenuReturn("native");
        // Vua choi xong mot game: dieu kien mo khoa tab co the vua doi (du 2 luot).
        this.refreshTabs();

        //Play 2 times and not rate app
        var rateApp = CacheUtils.getBoolFromKey(CacheKey.RATE_APP, false);
        if (GameUtils.ENABLE_RATE_APP && (this.gameClickCount === 2) && !rateApp) {
            if (!gv.guiMgr.getGuiById(GuiId.POPUP_RATE_APP))
                gv.guiMgr.addGui(new PopupRateApp(), GuiId.POPUP_RATE_APP, LayerId.LAYER_POPUP);
            return;
        }
        this.loadNewGames();
    },

    applySystemFilter: function () {
        var system = this.currentSystem;
        var entry = null;
        for (var i = 0; i < EmulatorSystems.length; i++) {
            if (EmulatorSystems[i].id === system) {
                entry = EmulatorSystems[i];
                break;
            }
        }
        var list = entry ? entry.list() : [];

        // Tab không phải hệ máy (Casual) thì trả NGUYÊN mảng gốc, không sao chép: game JS
        // không cần trường `system`, vì onGameClick tách nhánh theo game.type === "js" từ
        // trước khi đụng tới core nào.
        //
        // Trước đây chỗ này còn một ràng buộc nữa, nay đã gỡ: paintCasualGameIcon từng tra
        // hàm vẽ icon bằng CasualGameList.indexOf(game), tức so sánh theo DANH TÍNH object,
        // nên sao chép ra object mới là mất sạch icon. Giờ nó tra bằng game.scene nên sao
        // chép cũng không sao — nhưng vẫn không sao chép, vì chẳng để làm gì.
        if (entry && entry.native === false) {
            this.gameList = list;
        } else {
            // Gắn system vào từng entry để openEmulatorGame biết gọi core nào.
            this.gameList = list.map(function (game) {
                if (game.system === system) {
                    return game;
                }
                var copy = {};
                for (var k in game) {
                    if (game.hasOwnProperty(k)) {
                        copy[k] = game[k];
                    }
                }
                copy.system = system;
                return copy;
            });
        }

        // Game chủ đứng ô đầu lưới bìa: lúc review chèn vào đầu mọi tab, ngoài review kéo lên đầu tab có nó.
        this.gameList = this.mainGameFirst(this.gameList, !this.reviewMode);

        // Chèn hàng gợi ý SAU khi đã gắn system: hàng đầu dùng chung đúng những object
        // trong gameList nên bấm vào ô gợi ý hay ô thật đều mở cùng một game.
        this.applySuggestRow();

        if (this.tableGames) {
            this.tableGames.reloadData();
        }
    },

    /** Tab hệ máy lần trước đang đứng. Ghi trong selectSystem, đọc trong ctor. */
    LAST_TAB_CACHE_KEY: "RETRO_LAST_SYSTEM_TAB",

    /**
     * Id tab chứa game chủ của bản app (GameUtils.MAIN_GAME_SCENE): tab đầu tiên trong
     * EmulatorSystems có game đó trong danh sách, bỏ qua tab reviewOnly (PIXEL). "" khi bản
     * app không có game chủ hoặc không tab nào chứa nó. Là tab mặc định khi chưa lưu tab.
     */
    mainGameTab: function () {
        var scene = GameUtils.MAIN_GAME_SCENE;
        if (!scene) return "";
        for (var i = 0; i < EmulatorSystems.length; i++) {
            var sys = EmulatorSystems[i];
            if (sys.reviewOnly) continue;
            var list = sys.list() || [];
            for (var j = 0; j < list.length; j++) {
                if (list[j].scene === scene) return sys.id;
            }
        }
        return "";
    },

    selectSystem: function (systemId) {
        if (this.currentSystem === systemId || this.tabSliding) {
            return;
        }
        // Hướng trượt suy từ hiệu chỉ số tab: chọn tab bên phải thì bảng đi sang trái.
        var dir = this.systemTabIndex(systemId) > this.systemTabIndex(this.currentSystem)
            ? -1 : 1;

        this.currentSystem = systemId;
        if (!this.reviewMode) CacheUtils.setStringFromKey(this.LAST_TAB_CACHE_KEY, systemId);
        Analytics.logEvent("select_system_" + systemId, "count");

        // Đổi màu tab ngay, đừng đợi hết 0.24s hiệu ứng: chạm mà nửa giây sau tab mới
        // sáng lên thì cảm giác như máy bị đơ.
        this.updateSystemTabsVisual();
        this.slideTableGames(dir);
    },

    /**
     * Trạng thái các lượt tải đang chạy. Khoá "systemId/romName", giá trị:
     *   {
     *     percent:   số 0-100, dùng để vẽ nhãn phần trăm
     *     adPending: quảng cáo của lượt bấm này còn đang chạy hay không
     *     romReady:  ROM đã tải xong chưa (chỉ dùng khi còn chờ quảng cáo đóng)
     *   }
     * Để ở đây chứ không ở cell vì cell bị tái dùng khi cuộn (xem Bẫy 1 trong brief).
     *
     * Kèm theo là `this.autoOpenKey` — khoá của game người dùng ĐANG chờ để vào.
     * Nhiều lượt tải có thể chạy cùng lúc, nhưng chỉ lượt khớp `autoOpenKey` mới
     * được tự mở game khi xong; các lượt khác chỉ lặng lẽ tắt nhãn phần trăm.
     */
    downloadKeyOf: function (systemId, romName) {
        return systemId + "/" + romName;
    },

    ensureDownloadState: function () {
        if (!this.downloads) {
            this.downloads = {};
        }
        return this.downloads;
    },

    /**
     * Trần số lượt tải cùng lúc — PHẢI khớp `RomDownloadManager.MAX_QUEUE` bên Java.
     *
     * Bản sao chứ không hỏi Java: đây chỉ là lớp chặn sớm cho đẹp, còn Java vẫn tự
     * chốt lấy. Lệch số thì hậu quả nhẹ — người dùng nhận thông báo "TOO MANY
     * DOWNLOADS!" từ Java thay vì từ JS, cùng một câu chữ.
     */
    MAX_DOWNLOADS: 3,

    countDownloads: function () {
        var downloads = this.ensureDownloadState();
        var count = 0;
        for (var key in downloads) {
            if (downloads.hasOwnProperty(key)) {
                count++;
            }
        }
        return count;
    },

    getDownloadState: function (game) {
        // Game casual hỏi trước, và phải hỏi trước: chúng không có `path`, nên
        // downloadKeyOf dựng ra khoá "nes/undefined" — trùng nhau giữa MỌI game
        // casual. Cứ một game ROM nào đó lỡ tải với path rỗng là cả 14 ô casual
        // cùng đeo panel tiến độ.
        var casual = this.casualDownloadState(game);
        if (casual) return casual;

        var downloads = this.ensureDownloadState();
        var key = this.downloadKeyOf(game.system || "nes", game.path);
        return downloads.hasOwnProperty(key) ? downloads[key] : null;
    },

    /**
     * Game này còn phải tải ROM về không — quyết định có hiện huy hiệu đám mây.
     *
     * Game casual (type "js") đẩy sang `needsCasualDownload` của lớp cơ sở: phần lớn
     * nằm sẵn trong APK, nhưng game khai `cloud` trong cdn-parts.json thì cũng phải
     * tải. Năm hệ máy còn lại đều phải tải ROM — kể cả NES, từ khi 116 ROM NES
     * chuyển lên R2.
     *
     * NHỚ KẾT QUẢ lại vì `isRomReady` là một cú nhảy JNI kèm kiểm tra file, mà hàm
     * này bị gọi cho từng ô đang hiện, mỗi nhịp cuộn VÀ mỗi sự kiện phần trăm —
     * một lượt tải bắn ra cỡ trăm sự kiện. Chỉ hỏi Java một lần cho mỗi game; khoá
     * nhớ bị xoá khi lượt tải của chính game đó xong (xem `onRomDownloadDone`).
     */
    needsRomDownload: function (game) {
        if (!game) {
            return false;
        }
        if (game.type === "js") {
            return this.needsCasualDownload(game);
        }
        // Game web tự tải trong màn chơi của nó (có thanh tiến độ riêng), ô không mang huy hiệu.
        if (game.type === "web") {
            return false;
        }
        var systemId = game.system || "nes";
        var key = this.downloadKeyOf(systemId, game.path);
        if (!this.romReadyCache) {
            this.romReadyCache = {};
        }
        if (!this.romReadyCache.hasOwnProperty(key)) {
            this.romReadyCache[key] = NativeUtils.isRomReady(systemId, game.path);
        }
        return !this.romReadyCache[key];
    },

    onRomDownloadProgress: function (systemId, romName, percent) {
        var downloads = this.ensureDownloadState();
        var key = this.downloadKeyOf(systemId, romName);
        if (!downloads[key]) {
            return;
        }
        downloads[key].percent = percent;
        // Đã có byte đầu tiên nghĩa là tới lượt rồi: hạ cờ chờ để panel đổi từ
        // WAITING sang DOWNLOADING.
        downloads[key].waiting = 0;
        this.refreshVisibleCells();
    },

    /**
     * Lượt tải này còn phải xếp sau `ahead` lượt khác.
     *
     * Java bắn lại sự kiện này cho MỌI lượt còn chờ mỗi khi một lượt rời hàng đợi, nên
     * số hiện trên ô luôn là số thật chứ không phải số lúc mới bấm.
     */
    onRomDownloadWaiting: function (systemId, romName, ahead) {
        var downloads = this.ensureDownloadState();
        var key = this.downloadKeyOf(systemId, romName);
        if (!downloads[key]) {
            return;
        }
        downloads[key].waiting = ahead;
        this.refreshVisibleCells();
    },

    onRomDownloadDone: function (systemId, romName) {
        var downloads = this.ensureDownloadState();
        var key = this.downloadKeyOf(systemId, romName);
        var state = downloads[key];

        // Lượt tải không do màn này khởi động (hoặc đã bị xoá vì thất bại) thì bỏ qua.
        if (!state) {
            return;
        }
        state.percent = 100;
        state.romReady = true;

        // ROM vừa nằm xuống ổ đĩa: bỏ kết quả `isRomReady` đã nhớ để lần vẽ kế tiếp
        // hỏi lại Java và tắt huy hiệu đám mây trên ô này.
        if (this.romReadyCache) {
            delete this.romReadyCache[key];
        }

        // Còn quảng cáo đang chạy thì GIỮ entry lại ở 100% và để hàm đóng quảng cáo
        // mở game, tránh mở game đè dưới quảng cáo.
        // Xoá entry ngay tại đây là sai: nhãn phần trăm biến mất trong khi game chưa
        // mở, nên nếu quảng cáo im lặng không gọi lại (Bẫy 3) thì người dùng không
        // còn một dấu hiệu nào để biết là phải chạm lại.
        if (state.adPending && this.autoOpenKey === key) {
            this.refreshVisibleCells();
            return;
        }

        // Huỷ hẹn giờ chờ quảng cáo trước khi vứt entry. Bỏ qua bước này thì callback
        // hết-giờ vẫn nổ sau 15s và cầm một `state` đã mồ côi — nó gọi
        // `onAdClosedForDownload`, thấy `downloads[key] !== state` nên không xoá gì,
        // nhưng vẫn có thể lôi người dùng vào `launchDownloadedGame` giữa lúc họ đang
        // ở màn khác.
        this.clearAdFallback(state);

        delete downloads[key];
        this.refreshVisibleCells();

        // Tải xong đúng lúc popup "CANCEL DOWNLOAD?" của chính game này còn mở: câu
        // hỏi đã vô nghĩa, đóng nó đi; nhưng không lôi người dùng vào game khi họ
        // đang nhìn hộp thoại (tiêu chí 4) — báo sẵn sàng, chạm lại là vào. Giống ô
        // game bài (launchJSGame). Trước 01/10 popup cứ nằm đó hỏi huỷ một lượt tải
        // đã xong, chữ READY hiện đè lên giữa hộp.
        if (this.closeCancelPopup(state)) {
            if (this.autoOpenKey === key) {
                this.autoOpenKey = null;
            }
            UIUtils.flyText("READY! TAP TO PLAY");
            return;
        }

        // Chỉ tự mở game mà người dùng ĐANG chờ. Nếu trong lúc tải họ đã bấm game
        // khác thì autoOpenKey đã đổi — lượt này tải xong thì thôi, chỉ tắt phần
        // trăm, không lôi họ vào game nữa (tiêu chí 4).
        if (this.autoOpenKey !== key) {
            return;
        }
        this.launchDownloadedGame(systemId, romName);
    },

    // Mã lý do khớp với các hằng FAIL_* trong RomDownloadManager.java.
    DOWNLOAD_FAIL_QUEUE_FULL: 1,
    DOWNLOAD_FAIL_NO_SPACE: 2,
    DOWNLOAD_FAIL_CANCELLED: 3,

    onRomDownloadFailed: function (systemId, romName, reason) {
        var downloads = this.ensureDownloadState();
        var key = this.downloadKeyOf(systemId, romName);
        var state = downloads[key];
        // Đọc TRƯỚC khi dọn: nếu quảng cáo của chính lượt này còn đang che màn hình thì
        // câu báo lỗi phải đi đường khác — xem cuối hàm.
        var adOnScreen = !!(state && state.adPending);

        delete downloads[key];
        this.refreshVisibleCells();
        // Popup "CANCEL DOWNLOAD?" của lượt này còn mở thì đóng: không còn gì để huỷ.
        this.closeCancelPopup(state);

        // Người dùng tự bấm huỷ thì họ đã biết chuyện gì xảy ra rồi — báo thêm
        // "DOWNLOAD FAILED!" chỉ làm họ tưởng máy hỏng. JS cũng đã dọn sạch state ngay
        // lúc họ xác nhận, nên đường này chỉ là tiếng vọng từ Java.
        if (reason === this.DOWNLOAD_FAIL_CANCELLED) {
            this.disarmAd(state);
            return;
        }

        // Hàng đợi đầy là ca RIÊNG: nó bị từ chối ngay chứ chưa từng chạy, mà lúc đó
        // autoOpenKey đã trỏ vào nó. Phải nói rõ nguyên nhân, không thì người dùng bấm
        // lại mãi mà lần nào cũng "thất bại" không hiểu vì sao.
        var message = null;
        if (reason === this.DOWNLOAD_FAIL_QUEUE_FULL) {
            message = "TOO MANY DOWNLOADS!";
        } else if (this.autoOpenKey === key) {
            // Chỉ báo lỗi cho lượt tải người dùng ĐANG chờ. Lượt chạy nền mà họ đã bỏ đi
            // thì im lặng: flyText đè cả màn lên việc họ đang làm, và nếu lúc đó họ đang
            // ở trong LibretroGameActivity thì director bị pause — action sẽ phát lại vào
            // một thời điểm chẳng liên quan gì.
            message = reason === this.DOWNLOAD_FAIL_NO_SPACE
                ? "NOT ENOUGH SPACE!"
                : "DOWNLOAD FAILED!";
        }

        if (this.autoOpenKey === key) {
            this.autoOpenKey = null;
        }

        if (!message) {
            this.disarmAd(state);
            return;
        }

        if (!adOnScreen) {
            this.disarmAd(state);
            UIUtils.flyText(message);
            return;
        }

        // Quảng cáo là một Activity riêng che kín màn hình, còn flyText vẽ lên
        // LAYER_LOADING của surface Cocos nằm sau nó. Bắn ngay ở đây thì chữ chạy hết
        // 2,2 giây hiệu ứng rồi tự xoá trong lúc không ai nhìn thấy, và người dùng đóng
        // quảng cáo ra chỉ thấy mình đứng giữa menu, không hiểu game đâu mất.
        //
        // Nên KHÔNG hạ `adPending` và KHÔNG huỷ hẹn giờ dự phòng ở nhánh này: cả hai còn
        // sống thì `onAdClosedForDownload` mới còn chạy, và đó là chỗ duy nhất biết đúng
        // lúc màn hình được trả lại cho mình.
        state.failMessage = message;
    },

    /** Thôi trông đợi callback quảng cáo của lượt này. Chịu được state undefined. */
    disarmAd: function (state) {
        if (!state) {
            return;
        }
        state.adPending = false;
        this.clearAdFallback(state);
    },

    /**
     * Người dùng đã xác nhận bỏ lượt tải này ở popup.
     *
     * Dọn state phía JS NGAY, không đợi Java gọi ngược: `RomDownloadManager.cancel` chỉ
     * bật cờ khi lượt đó đang tải dở, và vòng chép phải đọc hết buffer đang dang dở mới
     * thấy — có độ trễ. Trong khoảng đó ô game vẫn phải trông như đã huỷ, nếu không
     * người dùng bấm huỷ xong thấy thanh vẫn chạy sẽ bấm tiếp.
     */
    cancelDownload: function (key, systemId, romName) {
        var downloads = this.ensureDownloadState();
        var state = downloads[key];
        if (state) {
            state.adPending = false;
            this.clearAdFallback(state);
        }
        delete downloads[key];
        if (this.autoOpenKey === key) {
            this.autoOpenKey = null;
        }
        NativeUtils.cancelRomDownload(systemId, romName);
        this.refreshVisibleCells();
    },

    /**
     * Hỏi lại trước khi bỏ một lượt tải đang chạy.
     *
     * Có hỏi lại vì cú chạm này mơ hồ: người dùng có thể đang sốt ruột chạm lại chính
     * game đang tải chứ không hề muốn dừng. Huỷ thẳng thì họ mất công tải lại từ đầu.
     */
    showCancelDownloadPopup: function (key, systemId, romName, gameName) {
        if (gv.guiMgr.getGuiById(GuiId.POPUP_CONFIRM)) {
            return;
        }
        var self = this;
        var popup = new PopupConfirm("CANCEL DOWNLOAD?", gameName, function () {
            self.cancelDownload(key, systemId, romName);
        });
        // onRomDownloadDone/Failed cần biết popup này để đóng nó nếu lượt tải chốt
        // trước khi người dùng kịp trả lời (xem closeCancelPopup).
        var state = this.ensureDownloadState()[key];
        if (state) {
            state.cancelPopup = popup;
        }
        gv.guiMgr.addGui(popup, GuiId.POPUP_CONFIRM, LayerId.LAYER_POPUP);
    },

    /**
     * Đóng popup "CANCEL DOWNLOAD?" của một lượt tải nếu nó CÒN mở; true = vừa đóng.
     *
     * Người dùng bấm NO hay phím back thì popup đã tự đóng và bị giải phóng: gọi
     * destroy() lần nữa trên wrapper JS cũ là JSB ném "Invalid Native Object". Nên
     * chỉ đóng khi guiMgr còn giữ ĐÚNG popup này.
     */
    closeCancelPopup: function (state) {
        var popup = state && state.cancelPopup;
        if (!popup) {
            return false;
        }
        state.cancelPopup = null;
        if (gv.guiMgr.getGuiById(GuiId.POPUP_CONFIRM) !== popup) {
            return false;
        }
        popup.destroy();
        return true;
    },

    /**
     * Hoãn `refreshVisibleCells` sang frame kế.
     *
     * PHÒNG XA, KHÔNG CÒN LÀ BẮT BUỘC. `refreshVisibleCells` bây giờ chỉ đổi nhãn
     * phần trăm, không gán lại click listener nữa, nên gọi thẳng nó trong lòng một
     * callback click cũng không sao.
     *
     * Vẫn giữ bản hoãn frame ở chỗ gọi từ callback click, vì cái bẫy bên dưới chỉ
     * ngủ chứ chưa chết: `Widget::releaseUpEvent` gọi thẳng `_clickEventListener(this)`
     * trên chính biến thành viên, không sao chép ra biến cục bộ (UIWidget.cpp:928-930).
     * Mà `addClickEventListener` chỉ là một phép gán đè (UIWidget.cpp:960-963). Chỉ
     * cần ai đó sau này nhét lại một lệnh gán listener (ví dụ gọi lại
     * `loadElementsInCell`) vào đường vẽ lại này là hàm `std::function` đang chạy bị
     * huỷ ngay giữa chừng (nó giữ shared_ptr JSFunctionWrapper của lambda JSB) → dùng
     * vùng nhớ đã giải phóng. Cái giá của lớp phòng xa này chỉ là trễ đúng một frame.
     */
    refreshVisibleCellsNextFrame: function () {
        var self = this;
        setTimeout(function () {
            self.refreshVisibleCells();
        }, 0);
    },

    launchDownloadedGame: function (systemId, romName) {
        // Có popup đè lên hoặc màn game đã rời đi thì không lôi người dùng vào game
        // (tiêu chí 4). Popup không cần người dùng chạm mới có: `PopupNewGame` được
        // thêm từ callback `addImageAsync` do remote config bắn về, `PopupForceUpdate`
        // từ RemoteConfig.js — nên nhánh này chạy được ngay cả khi người dùng chỉ ngồi
        // chờ tải xong.
        //
        // Kiểm CỔNG TRƯỚC khi đụng vào state: ở luồng quảng cáo, entry trong map đã bị
        // xoá và nhãn phần trăm đã tắt trước khi vào đây. Nếu vừa xoá `autoOpenKey` vừa
        // bị cổng chặn thì người dùng mất sạch dấu vết — không game, không nhãn, không
        // thông báo. Vì vậy chặn thì phải báo bằng flyText để họ biết còn chạm lại được.
        //
        // KHÔNG có chuyện `isRunning()` bắt được ca "Activity native đang che kín app":
        // `cc.Node::_running` chỉ do `onEnter`/`onExit` lật, vẫn true suốt lúc Activity
        // native ở foreground, y hệt `isVisible()`. Cái thật sự chặn tự-mở-đè-lên-Activity
        // là chỗ khác: cả ba callback từ Java đều đi qua `setTimeout` của cocos — vốn
        // chạy bằng scheduler (jsb_cocos2d.js:1340-1352) — mà
        // `AppDelegate::applicationDidEnterBackground` (AppDelegate.cpp:211-214) gọi
        // `Director::stopAnimation()` → `_invalid = true` → `mainLoop` bỏ qua
        // `drawScene`/`_scheduler->update` (CCDirector.cpp:1515-1521, 1531-1534). App chạy
        // nền thì không callback tải nào chạy được. Hai lệnh kiểm dưới đây chỉ để bắt ca
        // đã rời màn danh sách game, không phải ca Activity native.
        var popupLayer = gv.layerMgr.getLayerByIndex(LayerId.LAYER_POPUP);
        if (!this.isRunning() || !this.isVisible()
            || (popupLayer && popupLayer.getChildrenCount() > 0)) {
            this.autoOpenKey = null;
            UIUtils.flyText("READY! TAP TO PLAY");
            return;
        }

        this.autoOpenKey = null;

        // Lúc này RomStore.isReady đã true, nên openLibretroGame đi thẳng nhánh mở
        // Activity chứ không tải lại lần nữa.
        NativeUtils.openGame(systemId, romName);
    },

    // AD_FALLBACK_TIMEOUT nằm ở GuiGameMenu, dùng chung cho cả hai đường mở game.

    clearAdFallback: function (state) {
        if (state && state.adTimeoutId) {
            clearTimeout(state.adTimeoutId);
            state.adTimeoutId = null;
        }
    },

    /**
     * Quảng cáo của lượt tải `key` đã đóng — hoặc đã hết giờ chờ mà không thấy gọi
     * lại. Hàm này gọi bao nhiêu lần cũng được, lần thứ hai trở đi không làm gì.
     */
    onAdClosedForDownload: function (key, systemId, romName, state) {
        if (!state.adPending) {
            return;
        }
        state.adPending = false;
        this.clearAdFallback(state);

        var downloads = this.ensureDownloadState();
        if (downloads[key] === state && state.romReady) {
            // ROM đã xong trong lúc xem quảng cáo: giờ mới xoá entry và tắt nhãn.
            // Hoãn một frame vì hàm này có thể được gọi từ GL thread (BaseAds
            // evalString qua runOnGLThread) — xem Bẫy 2 trong brief.
            delete downloads[key];
            this.refreshVisibleCellsNextFrame();
        }
        // ROM chưa xong thì cứ để entry lại, phần trăm vẫn chạy tiếp;
        // `onRomDownloadDone` sẽ lo nốt (lúc đó adPending đã false).

        if (this.autoOpenKey === key && state.romReady) {
            this.launchDownloadedGame(systemId, romName);
            return;
        }

        // Lượt tải hỏng trong lúc quảng cáo còn che màn hình: câu báo lỗi được gửi gắm
        // lại đây chờ đúng lúc này — xem onRomDownloadFailed.
        if (state.failMessage) {
            UIUtils.flyText(state.failMessage);
            state.failMessage = null;
        }
    },

    openEmulatorGame: function (index) {
        this.openGameEntry(this.gameList[index]);
    },

    /**
     * Mở game do notification giữ chân chỉ định.
     *
     * Đi ĐÚNG con đường của một cú chạm ô game chứ không phải đường tắt. Trước đây Java
     * gọi thẳng `AppActivity.openGame`, tức bỏ qua toàn bộ phía JS — và chuyện đó chỉ lộ
     * ra khi ROM không còn trên máy (người dùng xoá dữ liệu app, hoặc chưa từng tải game
     * đó): Java bắt đầu tải, nhưng `autoOpenKey` bên này vẫn null vì JS không hề biết có
     * lượt tải nào. Tải xong thì `onRomDownloadDone` thấy khoá không khớp nên bỏ về sớm,
     * game không bao giờ mở; tải hỏng thì `onRomDownloadFailed` nuốt luôn câu báo lỗi.
     * Hai chiều đều là ngõ cụt, mà người dùng chỉ thấy mình bị bỏ lại ở menu.
     *
     * Dùng lại `openGameEntry` là để khỏi phải nuôi hai bản logic song song: kiểm mạng,
     * trần hàng đợi, quảng cáo, đặt autoOpenKey — cú chạm ô làm gì thì đường này làm y hệt.
     */
    openGameFromNotification: function (systemId, romName) {
        var game = this.findEmulatorGame(systemId, romName);
        if (!game) {
            // Game đã bị gỡ khỏi danh sách ở một bản cập nhật CDN sau khi noti lên lịch.
            // Vẫn phải nói ra: cả sửa lỗi này là để bấm noti không bao giờ còn dẫn tới
            // một màn menu câm lặng.
            cc.log("openGameFromNotification: không còn game " + systemId + "/" + romName);
            UIUtils.flyText("GAME NOT AVAILABLE!");
            return;
        }
        var self = this;
        this.returnToMenuPose(function () { self.openGameEntry(game); });
    },

    /**
     * Đưa app về đúng TƯ THẾ của menu (khung ngang + scene menu) rồi mới chạy tiếp.
     *
     * Cần vì notification không đến vào lúc app đang đứng ở menu. Ca hay gặp nhất:
     * người chơi đang trong một game casual DỌC (Galaxy Shooter, Stack, Onet...) thì
     * bấm Home. AppActivity không chết — nó chỉ xuống nền, giữ nguyên hai thứ:
     *   - `setRequestedOrientation(PORTRAIT)` mà game casual đã đặt (dính theo Activity,
     *     `sensorLandscape` trong manifest chỉ là giá trị KHỞI ĐẦU nên không kéo lại được);
     *   - scene đang chạy vẫn là scene của game casual đó.
     * Bấm noti lúc này chỉ gọi onNewIntent/onResume, không dựng lại Activity, nên
     * `openGameEntry` chạy trong một app còn xoay dọc và còn đứng trong game cũ: nhãn
     * phần trăm, flyText, popup huỷ tải đều vẽ vào scene người dùng không nhìn thấy.
     * Đo trên BlueStacks Android 11: 900x1600, vẫn nguyên sảnh Galaxy Shooter.
     *
     * Trình tự giống hệt `GameUtils.backToMainScene` và cùng một lý do: quay ngang TRƯỚC,
     * rồi mới `setupDesignResolution` (hàm đó chọn FIXED_HEIGHT hay FIXED_WIDTH theo tỉ lệ
     * khung ĐANG có), rồi mới đổi scene. Không gọi thẳng backToMainScene được vì nó không
     * nhận callback, mà ta phải mở game SAU khi scene menu đã vào việc.
     *
     * Đã đúng tư thế thì đi thẳng — không replaceScene bằng chính scene đang chạy.
     */
    returnToMenuPose: function (next) {
        var atMenu = (cc.director.getRunningScene() === gv.mainScene);
        var fs = cc.view.getFrameSize();
        if (atMenu && fs.width >= fs.height) {
            next();
            return;
        }

        // Hoãn một nhịp trước khi mở: replaceScene chỉ có hiệu lực ở cuối frame, gọi
        // openGameEntry ngay sẽ chạy khi menu chưa thật sự lên sân khấu.
        var swapThenOpen = function () {
            if (cc.director.getRunningScene() !== gv.mainScene) {
                cc.director.replaceScene(gv.mainScene);
            }
            setTimeout(next, 0);
        };

        // Cùng lá chắn với runJSGameScene: máy còn APK cũ nhận GUIs.js này qua CDN có
        // thể chưa có setOrientation. Thiếu thì thôi không quay, nhưng vẫn phải kéo
        // người dùng về menu — đó mới là phần hỏng nặng.
        if (typeof GameUtils.setOrientation !== 'function') {
            cc.log("returnToMenuPose: GameUtils.setOrientation thieu, chi doi scene");
            swapThenOpen();
            return;
        }

        GameUtils.setOrientation(false, function () {
            GameUtils.setupDesignResolution();
            swapThenOpen();
        });
    },

    /**
     * Tìm entry theo hệ máy + tên ROM.
     *
     * Không tra trong `this.gameList`: danh sách đó đã lọc theo tab đang mở, nên
     * notification của một hệ khác tab hiện tại sẽ không tìm thấy gì. Trả về bản sao có
     * gắn `system`, y như `applySystemFilter` vẫn làm — `openGameEntry` đọc trường đó.
     */
    findEmulatorGame: function (systemId, romName) {
        for (var i = 0; i < EmulatorSystems.length; i++) {
            if (EmulatorSystems[i].id !== systemId) {
                continue;
            }
            var list = EmulatorSystems[i].list();
            for (var j = 0; j < list.length; j++) {
                if (list[j].path !== romName) {
                    continue;
                }
                if (list[j].system === systemId) {
                    return list[j];
                }
                var copy = {};
                for (var k in list[j]) {
                    if (list[j].hasOwnProperty(k)) {
                        copy[k] = list[j][k];
                    }
                }
                copy.system = systemId;
                return copy;
            }
            return null;
        }
        return null;
    },

    openGameEntry: function (game) {
        if (!game) {
            return;
        }
        var systemId = game.system || "nes";
        var romName = game.path;
        var self = this;

        var requireInternetToPlay = JsonRemoteConfig.getInstance().getRequireInternetToPlay();
        if (requireInternetToPlay && !NativeUtils.hasInternetConnection()) {
            UIUtils.flyText("NO INTERNET CONNECTION!");
            return;
        }

        // Hàm nằm ở GuiGameMenu, GuiRetroGames kế thừa xuống — không có biến toàn
        // cục nào tên GUIs, file này chỉ đặt tên vậy thôi.
        var eventName = this.analyticsGameName(game.name);
        var logOpen = function () {
            // itemId là HỆ MÁY chứ không phải chữ "game" cố định như trước. Tên sự
            // kiện gắn liền với từng game nên không bổ dọc được; cần một chiều rẻ
            // tiền để trả lời "hôm nay người ta chơi hệ nào" mà không phải liệt kê
            // hàng trăm tên game. Game casual bắn cùng tên sự kiện với item
            // "casual" (xem _runJSScene), nên hai nhánh cộng lại là đủ mẫu số.
            Analytics.logEvent("open_" + eventName, systemId);
        };

        var downloads = this.ensureDownloadState();
        var key = this.downloadKeyOf(systemId, romName);

        // Đang tải dở rồi thì thôi, đừng khởi động lượt thứ hai (tiêu chí 6).
        // Java cũng chặn trùng, nhưng JS không được ỷ vào đó mà bỏ qua bước này —
        // nếu bỏ, cú chạm thứ hai sẽ chạy quảng cáo lần nữa.
        if (downloads.hasOwnProperty(key)) {
            // Trừ một ca: ROM đã xong (nhãn kẹt "100%") mà callback đóng quảng cáo bị
            // mất — ví dụ một lượt `showGameAds` khác đã gọi `clearListener()`
            // (MyGameAds.js:74). Khi đó ô sẵn sàng chơi nhưng chối mọi cú chạm cho tới
            // khi hết 15 giây chốt chặn. Cú chạm này chính là ý muốn vào game, nên gỡ
            // kẹt luôn tại đây. `onAdClosedForDownload` tự chặn gọi lặp bằng `adPending`
            // nên gọi thừa cũng vô hại.
            if (downloads[key].romReady) {
                this.autoOpenKey = key;
                this.onAdClosedForDownload(key, systemId, romName, downloads[key]);
                return;
            }
            // Còn đang tải hoặc đang xếp hàng: cú chạm này gần như luôn là "tôi đổi ý"
            // — bấm nhầm game, hoặc đang ở mạng di động và thấy đĩa PS1 vài trăm MB.
            // Trước đây cú chạm bị nuốt im lặng, thành ra không có đường nào dừng lại
            // ngoài việc tắt hẳn app.
            this.showCancelDownloadPopup(key, systemId, romName, game.name);
            return;
        }

        var needsDownload = !NativeUtils.isRomReady(systemId, romName);

        // Trần hàng đợi. Java mới là nơi chốt (RomDownloadManager.MAX_QUEUE), nhưng
        // chặn sớm ở đây thì người dùng không phải xem ô nhấp nháy 0% rồi tắt, và
        // quan trọng hơn: không tiêu mất một lượt quảng cáo cho một lượt tải bị từ chối.
        // Đặt SAU `needsDownload` vì game đã tải rồi thì hàng đợi đầy hay không cũng
        // không liên quan — cứ mở.
        if (needsDownload && this.countDownloads() >= this.MAX_DOWNLOADS) {
            UIUtils.flyText("TOO MANY DOWNLOADS!");
            return;
        }

        // Bẫy 3: chỉ trông đợi callback quảng cáo khi MyGameAds thật sự sẽ gọi lại.
        //
        // Trước đây còn `&& (isInterstitialReady() || isRewardedVideoReady())` nối thêm ở
        // đây. Bỏ đi vì hai lẽ: `checkShowAd()` đã gồm sẵn `isGameAdsReady` ở cuối bộ van
        // bên Java nên vế đó thừa; và nó là lần đọc độ sẵn sàng THỨ HAI, đúng cái kiểu
        // đọc hai lần ở hai thời điểm mà showGameAds vừa được sửa để thôi làm.
        var ads = MyGameAds.getInstance();
        var showAd = this.checkShowAd();

        if (!needsDownload) {
            // Người dùng đi thẳng vào một game khác: huỷ ý định tự mở của lượt tải
            // đang chạy (nếu có), để lát nữa nó tải xong không lôi họ ra khỏi game.
            this.autoOpenKey = null;

            // Y hệt luồng NES cũ: có quảng cáo thì xem xong mới vào game.
            var actionFunc = function () {
                logOpen();
                NativeUtils.openGame(systemId, romName);
            };
            if (showAd) {
                // Chốt chặn + rào gọi một lần, y như showOpenAdThen (bẫy 2 và 3) và như
                // nhánh phải tải ngay bên dưới. Chỗ này từng là chỗ DUY NHẤT trong ba
                // đường quảng cáo thiếu nó, mà lại là đường đi nhiều nhất trong app:
                // chạm một game ROM đã tải xong.
                //
                // `showGameAds` giờ luôn gọi lại listener khi không chiếu được gì, nên
                // ca đó đã tự thoát. Đồng hồ này cho ca còn lại: quảng cáo ĐÃ hiện rồi
                // mà sự kiện đóng không bao giờ về (mất mạng giữa chừng, SDK nuốt
                // callback). Không có nó thì `openGame` không bao giờ chạy — cú chạm rơi
                // vào hư không, người chơi về lại menu và không hiểu vì sao game không mở.
                var opened = false;
                var openTimeoutId = null;
                var openOnce = function () {
                    if (opened) return;
                    opened = true;
                    if (openTimeoutId) clearTimeout(openTimeoutId);
                    actionFunc();
                };

                openTimeoutId = setTimeout(function () {
                    cc.log("openEmulatorGame: qua han cho quang cao dong, mo game");
                    openOnce();
                }, this.AD_FALLBACK_TIMEOUT);

                Analytics.logEvent("show_ads_by_open_game", "count");
                ads.showGameAds(openOnce);
            } else {
                actionFunc();
            }
            return;
        }

        // Từ đây là nhánh phải tải. Bật trạng thái tải TRƯỚC khi gọi Java để ô game
        // hiện ngay, không đợi sự kiện đầu tiên về.
        //
        // `waiting` đoán trước bằng chính số lượt JS đang giữ — trùng với cách Java
        // tính (kích thước hàng đợi trước khi chèn). Đoán đúng thì ô hiện thẳng
        // "WAITING #2"; nếu lệch, sự kiện `onRomDownloadWaiting` ngay sau đó sửa lại.
        var state = {
            percent: 0,
            waiting: this.countDownloads(),
            adPending: showAd,
            romReady: false,
            adTimeoutId: null,
            // Câu báo lỗi đang chờ quảng cáo đóng mới được nói ra (onRomDownloadFailed).
            failMessage: null
        };
        downloads[key] = state;
        this.autoOpenKey = key;   // đây là game người dùng đang chờ

        // Hoãn sang frame kế, KHÔNG vẽ lại ngay: ta đang đứng trong lòng callback
        // click của chính cái icon vừa bấm — xem `refreshVisibleCellsNextFrame`.
        this.refreshVisibleCellsNextFrame();

        logOpen();
        NativeUtils.openGame(systemId, romName); // Java thấy chưa sẵn sàng → start tải

        if (showAd) {
            Analytics.logEvent("show_ads_by_open_game", "count");
            ads.showGameAds(function () {
                // Quảng cáo đóng SAU khi tải xong → mở luôn tại đây. Đóng TRƯỚC →
                // chỉ hạ adPending, lát nữa onRomDownloadDone lo.
                self.onAdClosedForDownload(key, systemId, romName, state);
            });

            // Chốt chặn có thời hạn (Bẫy 3). `showGameAds` giờ luôn gọi lại listener,
            // kể cả khi không chiếu được gì, nên ca "không có quảng cáo" đã tự thoát.
            // Vẫn giữ đồng hồ này cho ca còn lại: quảng cáo ĐÃ hiện rồi mà sự kiện đóng
            // không bao giờ về. Không có nó thì adPending treo vĩnh viễn: nhãn kẹt ở
            // 100%, autoOpenKey kẹt, không game, không thông báo.
            state.adTimeoutId = setTimeout(function () {
                self.onAdClosedForDownload(key, systemId, romName, state);
            }, this.AD_FALLBACK_TIMEOUT);
        }
    },

    // Chiều cao dải tab dưới đáy màn hình. Bảng game bị đẩy lên đúng chừng này.
    TAB_BAR_HEIGHT: 120,

    // Icon tay cầm trong ô tab (không gian thiết kế 1920×1080).
    // Chặn theo CẢ hai chiều: 4 icon rộng xấp xỉ nhau nhưng cao khác nhau (SNES có
    // vai, GBA dày thân). Chỉ chặn bề rộng thì icon cao nhất đè lên chữ; chỉ chặn
    // chiều cao thì icon bẹt nhất trông bé tí so với ba cái kia.
    // 60 chứ không phải 66: dải tab cao 120, icon neo đáy ở -18 nên đỉnh icon nằm
    // ở +42, còn chừa 18px tới mép trên. Để 66 thì đỉnh chạm +50, chỉ hở 10px và
    // nhìn như icon dính trần. Chỗ bù lấy từ khe icon–chữ (còn 2px) chứ không lấy
    // từ đáy: chữ đã sát mép dưới màn hình rồi.
    TAB_ICON_WIDTH: 168,
    TAB_ICON_MAX_HEIGHT: 60,
    TAB_ICON_DIR: "res/icon_system/",

    // Nửa lượt trượt pageview: trượt ra 0.12s rồi trượt vào 0.12s.
    TAB_SLIDE_TIME: 0.12,

    initSystemTabs: function () {
        this.systemTabs = [];

        // Dải tab nằm dưới đáy chứ không nhét vào panelTitle: thanh tiêu đề đã kín
        // chỗ (nút "Privacy Policy" bên trái, chữ "RETRO GAMES" ở giữa).
        // Việc thu bảng game giao cho applyTabBarInset, gọi từ updateSystemTabsVisual
        // ở cuối hàm này — dải tab lúc ẩn lúc hiện nên bảng cũng phải co giãn theo.
        this.tabBarInset = false;

        // Chỉ hệ có core dùng được trên máy này mới được một ô tab. Hệ bị ẩn (vd
        // PS1 trên máy x86 giả lập, xem CoreRegistry.isSystemAvailable) KHÔNG chừa
        // chỗ trống: tính danh sách dùng được TRƯỚC rồi mới chia bề ngang, để mấy
        // tab còn lại dàn đều kín màn thay vì hụt một khoảng ở giữa.
        var available = [];
        for (var a = 0; a < EmulatorSystems.length; a++) {
            var sys = EmulatorSystems[a];
            var ok = (sys.native === false) || NativeUtils.isSystemAvailable(sys.id);
            if (ok && sys.when && !sys.when()) ok = false;
            if (ok) available.push(sys);
        }

        // Be ngang tung o KHONG chot o day nua: so tab dang hien thay doi theo
        // dieu kien (review / mo khoa), layoutSystemTabs chia lai moi lan.
        var tabWidth = cc.winSize.width / available.length;
        var self = this;

        for (var i = 0; i < available.length; i++) {
            (function (system, index) {
                // Một node bọc chứ không phải cái nhãn trần như trước: nền, icon và
                // chữ phải ẩn/hiện và đổi màu cùng nhau theo trạng thái của tab.
                var tab = new cc.Node();
                tab.setPosition(tabWidth * index + tabWidth / 2, self.TAB_BAR_HEIGHT / 2);
                tab.setLocalZOrder(10);
                tab.systemId = system.id;
                tab.systemTitle = system.title || (system.label + " GAMES");
                tab.reviewOnly = !!system.reviewOnly;
                tab.tabIndex = index;
                tab.halfWidth = tabWidth / 2;
                tab.x0 = tabWidth * index;
                tab.x1 = tabWidth * (index + 1);
                tab.visibleNow = false;
                self.addChild(tab);
                self.systemTabs.push(tab);

                // DrawNode chứ không thêm file png: nền chỉ là mấy hình chữ nhật đặc.
                tab.bg = new cc.DrawNode();
                tab.addChild(tab.bg);

                var icon = new cc.Sprite(self.TAB_ICON_DIR + system.id + ".png");
                var raw = icon.getContentSize();
                tab.icon = icon;
                tab.iconRaw = raw;
                // Trần bề ngang lấy theo Ô TAB THẬT chứ không chỉ theo hằng số.
                // TAB_ICON_WIDTH=168 được chọn hồi dải tab có sáu ô (ô rộng 133);
                // thêm tab CARDS thành bảy, ô còn 114 và icon 120 tràn sang ô bên
                // cạnh. Trừ 12 để hai icon liền nhau còn một khe nhìn thấy được.
                var iconCap = Math.min(self.TAB_ICON_WIDTH, tabWidth - 12);
                icon.setScale(Math.min(iconCap / raw.width,
                                       self.TAB_ICON_MAX_HEIGHT / raw.height));
                // Neo ĐÁY icon chứ không neo tâm: bốn icon cao thấp khác nhau, neo tâm
                // thì khe hở giữa icon và chữ mỗi tab một kiểu.
                icon.setAnchorPoint(0.5, 0);
                icon.setPosition(0, -18);
                tab.addChild(icon);

                // 01/10 (bản Card Games bỏ font 8-bit): Paytone One 24, chữ hoa cao 16.5
                // (8-bit 28 cao 14). Neo ĐỈNH hộp, đặt -18 = đúng đáy icon: đỉnh hộp
                // Paytone cách đỉnh chữ hoa 0,43 em nên chữ hoa nằm 32..15 tính từ đáy
                // dải tab, khe tới phần icon nhìn thấy 16..27 (icon có lề trong suốt
                // khác nhau). Thử -25 (giữ đỉnh chữ hoa của 8-bit) thì chân chữ chỉ
                // còn cách mép dưới màn 9, trông như dính đáy.
                tab.label = new cc.LabelTTF(system.label, res.FONT_UI, 24);
                tab.label.setAnchorPoint(0.5, 1);
                tab.label.setPosition(0, -18);
                tab.addChild(tab.label);

                // Co chữ cho vừa ô. "GENESIS" ở cỡ 28 rộng hơn ô tab khi dải tab
                // có bảy ô, và chữ tràn ra thì nó CHỒNG lên chữ của tab bên cạnh
                // chứ không bị cắt — đọc thành một mớ. Đo rồi thu bằng setScale
                // thay vì hạ fontSize: hạ cỡ thì mỗi tab một cỡ chữ, thu tỉ lệ thì
                // chỉ tab dài nhất nhỏ đi một chút và nhìn vẫn đều.
                // (LabelTTF.getContentSize() ở đây đo được chữ thật vì KHÔNG gọi
                //  setDimensions — memory labelttf-setdimensions-khoa-be-ngang.)
                var lw = tab.label.getContentSize().width;
                tab.labelRawW = lw;
                var maxW = tabWidth - 10;
                if (lw > maxW && lw > 0) tab.label.setScale(maxW / lw);

                // available[] đã lọc sẵn ở trên nên tới đây hệ nào cũng dùng được.
                // Vẫn giữ cờ này vì updateSystemTabsVisual còn đọc để ẩn/hiện tab
                // theo trạng thái mở khoá.
                tab.systemAvailable = true;

                // Vùng bấm là trọn ô tab chứ không phải bounding box của chữ: "NES"
                // hẹp hơn "GENESIS" nhiều, lấy bề rộng chữ thì ô bấm to nhỏ không đều.
                var hitTest = function (touch) {
                    var p = self.convertToNodeSpace(touch.getLocation());
                    // Đọc bannerInsetY ngay lúc chạm, không chốt sẵn: banner nạp
                    // xong là dải tab nhấc lên, vùng bấm phải đi theo. Chốt sẵn
                    // thì tab hiện ở chỗ mới mà chỉ bấm được ở chỗ cũ — mà chỗ cũ
                    // giờ nằm dưới banner, tức là không bấm được nữa.
                    // x0/x1 doc tu tab: layoutSystemTabs chia lai moi khi so tab doi.
                    var y0 = self.bannerInsetY || 0;
                    return p.y >= y0 && p.y <= y0 + self.TAB_BAR_HEIGHT
                        && p.x >= tab.x0
                        && p.x <= tab.x1;
                };

                // Scene graph priority (gắn vào lb) chứ không phải fixed priority:
                // cocos tự huỷ listener khi node bị gỡ và tự xếp theo z, nên không
                // cần dọn tay trong onExit.
                // Popup đè lên màn này cũng không lọt xuống tab được, nhưng công đó
                // là của BaseUI: BasePopup.ctor gọi setFog(true), bật
                // preventTouchBehindGuiListener — một listener phủ kín màn, nuốt
                // sạch, nằm ở layer cao hơn. Overlay nào dựng bằng BaseGui trần và
                // không bật fog thì KHÔNG có lá chắn đó.
                cc.eventManager.addListener({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: true,
                    onTouchBegan: function (touch) {
                        return tab.isVisible() && hitTest(touch);
                    },
                    // Nhả ngón ngoài ô thì huỷ, giống ccui.Button: kéo từ tab NES
                    // sang GENESIS rồi thả mà vẫn chọn NES là hành vi sai.
                    onTouchEnded: function (touch) {
                        if (hitTest(touch)) {
                            self.selectSystem(system.id);
                        }
                    }
                }, tab);
            })(available[i], i);
        }

        // Hệ đang chọn có thể là hệ không được dựng tab (bị ẩn vì thiếu core). Mặc
        // định là "nes" nên thường vẫn có, nhưng phòng ca đó thì nhảy về tab đầu,
        // kẻo mở app ra thấy lưới game trống mà không hiểu vì sao.
        var hasCurrent = false;
        for (var j = 0; j < this.systemTabs.length; j++) {
            if (this.systemTabs[j].systemId === this.currentSystem) {
                hasCurrent = true;
                break;
            }
        }
        if (!hasCurrent && this.systemTabs.length > 0) {
            this.currentSystem = this.systemTabs[0].systemId;
        }

        this.refreshTabs();
    },

    /**
     * Chia deu be ngang man hinh cho cac tab DANG HIEN (`vis`, theo thu tu), dat
     * lai vi tri, vung bam, co icon va co chu cua tung o. Tab khong hien giu
     * nguyen cho cu (dang an nen khong sao).
     */
    layoutSystemTabs: function (vis) {
        var n = vis.length;
        if (n === 0) return;
        var tabWidth = cc.winSize.width / n;
        var y = (this.bannerInsetY || 0) + this.TAB_BAR_HEIGHT / 2;
        for (var k = 0; k < n; k++) {
            var tab = this.findSystemTab(vis[k]);
            if (!tab) continue;
            tab.tabIndex = k;
            tab.halfWidth = tabWidth / 2;
            tab.x0 = tabWidth * k;
            tab.x1 = tabWidth * (k + 1);
            tab.setPosition(tabWidth * k + tabWidth / 2, y);
            var iconCap = Math.min(this.TAB_ICON_WIDTH, tabWidth - 12);
            tab.icon.setScale(Math.min(iconCap / tab.iconRaw.width,
                                       this.TAB_ICON_MAX_HEIGHT / tab.iconRaw.height));
            var maxW = tabWidth - 10;
            tab.label.setScale((tab.labelRawW > maxW && tab.labelRawW > 0) ? maxW / tab.labelRawW : 1);
        }
    },

    /**
     * Bảng game nhường chỗ cho dải tab, và CHỈ nhường khi dải tab đang hiện.
     *
     * Hai lỗi cùng nằm ở đây, cùng chữa bằng hàm này:
     *
     * 1. setViewSize chỉ đổi khung nhìn, KHÔNG tính lại vị trí container. Bản cũ thu
     *    bảng ngay trong initSystemTabs, tức là sau khi initTableGames đã reloadData
     *    xong: container vẫn nằm theo khung cũ (cao hơn 120), mép trên của nó nhô lên
     *    khỏi khung mới đúng chừng đó và hàng game đầu tiên bị xén mất phần đầu.
     *    reloadData chạy lại _updateContentSize, container được đặt lại sát mép trên.
     *
     * 2. Lúc chưa mở khoá thì dải tab bị ẩn, nhưng bảng vẫn bị thu — thừa một dải
     *    trống ở đáy mà hàng đầu thì vẫn cụt.
     */
    applyTabBarInset: function (hasTabBar) {
        if (this.tabBarInset === hasTabBar) return;
        this.tabBarInset = hasTabBar;
        this.applyBottomInsets();
    },

    /**
     * Dồn hai thứ chiếm đáy màn — banner quảng cáo và dải tab hệ máy — thành một
     * phép tính duy nhất, rồi đặt lại cả ba thứ bị ảnh hưởng.
     *
     * Thứ tự từ dưới lên: banner (View Android, ngoài tầm với của Cocos) → dải
     * tab → bảng game.
     *
     * Gộp làm một hàm chứ không hai hàm riêng vì hai dải này phải cộng dồn. Bản
     * đầu định để applyTabBarInset lo tab và một hàm khác lo banner, nhưng hàm nào
     * chạy sau cũng ghi đè vị trí của hàm chạy trước — dải tab hoặc nằm dưới
     * banner, hoặc nhảy lên gấp đôi, tuỳ thứ tự hai tin báo về.
     */
    applyBottomInsets: function () {
        if (!this.tableGames) return;   // gọi từ onEnter trước khi initTableGames xong

        var bannerH = Math.ceil(MyGameAds.getInstance().getBannerHeight());
        var tabH = this.tabBarInset ? this.TAB_BAR_HEIGHT : 0;

        this.bannerInsetY = bannerH;

        // setViewSize chỉ đổi khung nhìn, KHÔNG tính lại vị trí container: thiếu
        // reloadData thì mép trên container vẫn nằm theo khung cũ và hàng game
        // đầu tiên bị xén mất phần đầu.
        this.tableGames.setViewSize(cc.size(this.TABLE_GAMES_SIZE.width,
            this.TABLE_GAMES_SIZE.height - tabH - bannerH));
        this.tableGames.setPosition(0, tabH + bannerH);
        this.tableGames.reloadData();

        // Dải tab là các node rời (không có node bọc chung), nên nhấc từng cái.
        // Vùng bấm không phải sửa: hitTest đọc self.bannerInsetY ngay lúc chạm.
        if (this.systemTabs) {
            for (var i = 0; i < this.systemTabs.length; i++) {
                this.systemTabs[i].setPositionY(bannerH + this.TAB_BAR_HEIGHT / 2);
            }
        }
    },

    updateSystemTabsVisual: function () {
        // Tab nao hien do refreshTabs quyet (visibleNow). Dai tab chi hien khi co
        // tu HAI tab tro len: mot tab thi chon gi cung the, an luon cho rong bang.
        var shown = 0;
        for (var i = 0; i < this.systemTabs.length; i++) if (this.systemTabs[i].visibleNow) shown++;
        var barOn = (shown >= 2);
        this.applyTabBarInset(barOn);
        for (i = 0; i < this.systemTabs.length; i++) {
            var tab = this.systemTabs[i];
            tab.setVisible(barOn && tab.visibleNow && tab.systemAvailable !== false);
            var active = (tab.systemId === this.currentSystem);
            tab.label.setColor(active ? cc.color(255, 220, 0) : cc.color(180, 180, 180));
            this.paintSystemTab(tab, active);
        }
        this.updateTitle();
    },

    /**
     * Vẽ lại nền một ô tab. DrawNode không sửa được màu hình đã vẽ, nên đổi trạng
     * thái là phải clear rồi vẽ lại từ đầu.
     */
    paintSystemTab: function (tab, active) {
        var sx = tab.halfWidth;
        var sy = this.TAB_BAR_HEIGHT / 2;

        tab.bg.clear();
        // Màu phủ nửa trong suốt chứ không phải màu đặc: nền màn menu có thể đổi,
        // lớp phủ thì vẫn ra sáng/tối đúng ý trên bất kỳ nền nào.
        tab.bg.drawSolidRect(cc.p(-sx, -sy), cc.p(sx, sy),
            active ? cc.color(0, 0, 0, 90) : cc.color(0, 0, 0, 150));

        if (active) {
            // Vạch chỉ thị nằm ở CẠNH TRÊN vì dải tab ở đáy màn hình: vạch quay về
            // phía lưới game, dính liền với thứ mà tab đang lọc.
            tab.bg.drawSolidRect(cc.p(-sx, sy - 4), cc.p(sx, sy), cc.color(255, 220, 0));
        } else if (tab.tabIndex > 0) {
            // Hai tab không chọn cạnh nhau cùng một màu phủ nên không thấy đường ranh.
            tab.bg.drawSolidRect(cc.p(-sx, -sy + 14), cc.p(-sx + 2, sy - 14),
                cc.color(255, 255, 255, 30));
        }
    },

    systemTabIndex: function (systemId) {
        // Vi tri tab tren dai tab DANG XEP (layoutSystemTabs ghi tabIndex = thu tu hien).
        // Dai tab review xep theo reviewTabs, co the khac EmulatorSystems - tinh theo
        // mang thi bam tab ben phai ma bang lai truot sang phai.
        var tab = this.findSystemTab(systemId);
        if (tab && tab.visibleNow) return tab.tabIndex;
        for (var i = 0; i < EmulatorSystems.length; i++) {
            if (EmulatorSystems[i].id === systemId) {
                return i;
            }
        }
        return 0;
    },

    /**
     * Trượt bảng game ra khỏi màn rồi trả vào từ mép đối diện, kiểu pageview.
     *
     * `dir` = -1 khi chọn tab bên phải (bảng cũ đi sang trái), +1 khi chọn tab bên trái.
     *
     * Vẫn dùng đúng MỘT cc.TableView: dựng thêm bảng thứ hai chỉ để chạy hiệu ứng
     * 0.24s là nhân đôi số cell và số texture phải giữ, đổi lại chẳng thấy gì hơn.
     */
    slideTableGames: function (dir) {
        var self = this;
        var width = cc.winSize.width;
        // Đọc Y đang có chứ không viết cứng TAB_BAR_HEIGHT: applyTabBarInset đặt bảng
        // lúc thì sát đáy (dải tab ẩn) lúc thì trên dải tab. Viết cứng thì đúng được
        // đúng một trường hợp, và trượt tab xong là bảng nhảy chỗ.
        var y = this.tableGames.getPositionY();

        // Cờ chặn tái nhập: chạm nhanh sang tab thứ ba lúc hiệu ứng đang chạy sẽ chồng
        // hai action lên cùng một node và bảng kẹt luôn ngoài màn hình.
        this.tabSliding = true;

        this.tableGames.runAction(cc.sequence(
            cc.moveTo(this.TAB_SLIDE_TIME, cc.p(dir * width, y)),
            cc.callFunc(function () {
                // Đổi dữ liệu đúng lúc bảng đang khuất hẳn: applySystemFilter gọi
                // reloadData, dựng lại toàn bộ cell — làm giữa màn thì thấy rõ cú khựng.
                self.applySystemFilter();
                self.tableGames.setPosition(-dir * width, y);
            }),
            cc.moveTo(this.TAB_SLIDE_TIME, cc.p(0, y)),
            cc.callFunc(function () {
                self.tabSliding = false;
            })
        ));
    }
});

// GuiCasualGames — lưới 9 game pixel nướng sẵn, mỗi ô một icon 8-bit vẽ tay.
//
// Màn này CHỈ dùng cho chế độ review (GuiSplash gọi khi isReview()). Ở bản thường,
// tab CASUAL của GuiRetroGames hiện 12 game casual trên cloud — hai danh sách rời
// nhau hẳn, không có ô nào chung.
//
// Chỗ này cố ý dùng PixelGames chứ không phải CasualGameList: màn review phải mở
// được mọi ô ngay lập tức, không ô nào bắt người duyệt ngồi đợi tải. Xem chú thích
// đầy đủ ở đầu hai mảng trong GameList.js.
// ---------------------------------------------------------------------------
// 14/09: man review la GuiRetroGames o CHE DO REVIEW (reviewMode) - cung mot bo
// dai tab / loc luoi / tieu de, khac o cho: chi hien tab trong reviewTabs (rong thi
// luoi pixel nhu cu), tieu de luon "GAMES", khong dem luot choi, khong dong ho delay.
var GuiCasualGames = GuiRetroGames.extend({
    ctor: function () {
        this._super({ review: true });
    },

    // Không override loadElementsInCell nữa: vẽ icon 8-bit và mở game casual đã nằm ở
    // GuiGameMenu (paintCasualGameIcon / launchJSGame), dùng chung với GuiRetroGames lúc
    // chưa mở khoá. Hai màn hình đó hiển thị cùng CasualGameList nên phải giống hệt nhau —
    // giữ hai bản chép tay là chắc chắn có ngày lệch.
    //
    // Ba hàm tableCellTouched/Highlight/Unhighlight trước đây cũng bị override thành
    // rỗng ở đây. Đã bỏ: chúng chỉ ghi this.currentCellFocused chứ không vẽ gì, mà
    // GuiGameMenu.onGameClick lại đọc đúng biến đó để chặn chạm nhầm. Ghi đè rỗng làm
    // biến luôn null nên onGameClick của lớp cha không bao giờ chạy — chính là lý do
    // ngày trước phải tự nối click riêng ở đây.

    onEnter: function () {
        this._super();
        var self = this;

        function slideIn(node) {
            var ori = node.getPosition();
            node.setPositionX(ori.x + 130);
            node.setVisible(true);
            node.runAction(cc.moveTo(0.45, ori).easing(cc.easeBackOut(3)));
        }

        // Duyệt tất cả cells (tổng quát: hoạt động dù có bao nhiêu game)
        var globalIdx = 0;
        var numCells = this.numberOfCellsInTableView();
        for (var c = 0; c < numCells; c++) {
            var cell = this.tableGames.cellAtIndex(c);
            if (!cell || !cell.listElement) continue;
            for (var i = 0; i < cell.listElement.length; i++) {
                var el = cell.listElement[i];
                if (!el || !el.icon || !el.icon.isVisible()) continue;
                el.icon.setVisible(false);
                el.name.setVisible(false);
                (function (elem, delay) {
                    self.scheduleOnce(function () {
                        slideIn(elem.icon);
                        slideIn(elem.name);
                    }, delay);
                })(el, globalIdx * 0.12);
                globalIdx++;
            }
        }
    },

});
