/**
 * CasualAds — quảng cáo TRONG LÚC CHƠI game casual.
 *
 * Quảng cáo lúc mở game nằm ở GuiGameMenu.showOpenAdThen, không phải ở đây. File này
 * lo hai thời điểm còn lại, và hai thời điểm đó có luật ngược nhau:
 *
 *   1. HẾT VÁN (roundEnded). Người chơi KHÔNG xin. Phải qua van tần suất bên Java —
 *      lượt chơi miễn phí đầu đời, giãn cách tối thiểu giữa hai quảng cáo — và qua
 *      van đếm ván ở đây: cứ ROUNDS_PER_AD ván mới chiếu một lần.
 *
 *      ROUNDS_PER_AD hiện là 1, tức van đếm ván MỞ SUỐT, ván nào cũng xét chiếu.
 *      Chủ dự án chốt vậy (04/09/2026). Trước đó là 2, với lập luận: van bên Java
 *      tính bằng giây, mà ván Flappy Bird thua sau bốn giây là chuyện thường, nên
 *      chỉ có van thời gian thì người chơi KÉM ăn quảng cáo dày hơn người chơi giỏi
 *      — ngược cái nên làm, vì người kém mới là người dễ bỏ app. Lập luận đó vẫn
 *      đúng về lý; đổi vì doanh thu đi trước, và vì từ đợt #436 quảng cáo đã dời
 *      khỏi giây vừa thua sang cú tap chơi lại, tức chỗ chiếu đã đỡ khó chịu hẳn.
 *
 *      Bỏ van này KHÔNG có nghĩa mỗi ván một quảng cáo: van giãn cách bên Java
 *      (minAdIntervalSeconds, đang là 60) vẫn chặn. Ván nào dài hơn một phút thì
 *      thành ra ván nào cũng có; chuỗi ván ngắn liên tiếp vẫn được bỏ qua bớt.
 *
 *   2. HỒI SINH (offerRevive). Người chơi CHỦ ĐỘNG bấm nút xin xem. Không qua van
 *      nào ngoài "có sẵn quảng cáo không". Chặn là vừa làm phiền vừa mất tiền.
 *
 * LUẬT BẤT BIẾN của cả file: mọi đường đều gọi tiếp `next` đúng MỘT lần — kể cả khi
 * không chiếu được, chiếu hỏng, hay callback đóng không bao giờ tới. Game casual
 * không có màn hình nào khác để quay về; kẹt ở đây là kẹt hẳn, phải giết app.
 */
var CasualAds = {

    /**
     * Cứ bấy nhiêu ván hết thì mới xét chiếu một lần.
     *
     * 1 = mở suốt, ván nào cũng xét (chủ dự án chốt 04/09/2026). Van duy nhất còn
     * lại là van giãn cách bên Java. Xem chú thích đầu file.
     */
    ROUNDS_PER_AD: 1,

    /**
     * Chờ quảng cáo đóng tối đa chừng này (ms) rồi tự giải phóng.
     *
     * Đồng hồ này chỉ chạy khi app đang ở tiền cảnh: setTimeout của cocos treo trên
     * scheduler, mà scheduler đứng khi app xuống nền. Nên nó KHÔNG cắt ngang một
     * quảng cáo đang chiếu thật — nó chỉ bắt trường hợp quảng cáo không bao giờ hiện.
     * Đúng cái ta cần.
     */
    AD_FALLBACK_TIMEOUT: 15000,

    /**
     * Chờ chừng này (ms) sau khi quảng cáo đóng rồi mới trả quyền về cho game.
     *
     * 60 ms ~ 3-4 khung ở 60 fps. Xem afterAd bên dưới.
     */
    GL_SETTLE_DELAY: 60,

    /**
     * HOÃN CODE GAME RA KHỎI CALLBACK ĐÓNG QUẢNG CÁO (#535).
     *
     * Triệu chứng: xem xong quảng cáo (hồi sinh hoặc chèn) thì màn hình vỡ —
     * chữ mất chỉ còn cái nền, hình vừa dựng không vẽ ra, nặng thì văng game.
     * Có game dính có game không, và cùng một game thì lúc dính lúc không.
     *
     * Nguyên nhân KHÔNG nằm ở game nào cả, nó nằm ở đường đi của cú gọi:
     *
     *   BaseAds.java bắt sự kiện đóng
     *     -> AppActivity.runOnGLThread(...)
     *     -> Cocos2dxGLSurfaceView.queueEvent(...)
     *     -> Cocos2dxJavascriptJavaBridge.evalString(...) sang JS
     *
     * Luồng GL rút runnable trong hàng đợi ấy ra ở ĐẦU vòng lặp, trước cả bước
     * dựng lại EGL surface/context — mà app vừa quay về từ activity quảng cáo
     * thì context đúng là đang phải dựng lại. Cấp texture / VBO trong khe đó
     * hoặc hỏng im lặng, hoặc SIGSEGV. Đó là toàn bộ lý do "lúc bị lúc không":
     * ăn thua ở chỗ khung vẽ đầu tiên về trước hay callback về trước.
     *
     * setTimeout của cocos là lời giải, và giải bằng đúng một dòng: nó không
     * phải đồng hồ của hệ điều hành mà là một mục trong cc.director.getScheduler()
     * (xem jsb_cocos2d.js, chỗ ghi đè window.setTimeout). Scheduler chỉ chạy từ
     * director.mainLoop(), mà mainLoop chỉ chạy từ Cocos2dxRenderer.onDrawFrame.
     * Nên bất cứ thứ gì hẹn qua đây đều CHẮC CHẮN đứng giữa một khung vẽ thật,
     * tức ngữ cảnh GL đã sống. Callback quảng cáo chỉ còn việc ghi hẹn rồi thoát.
     *
     * Vì sao 60 ms chứ không 0: khung đầu tiên sau khi resume vẫn có thể là
     * khung dựng lại surface. Đợi thêm vài khung nữa thì rẻ và không ai thấy.
     *
     * Đặt ở CasualAds chứ không đi vá từng game: mọi game casual đều ra vào
     * quảng cáo qua đúng hai cửa _playRevive và showThen dưới đây, nên vá ở
     * đây là cả 19 game được vá cùng lúc, và game viết sau cũng có sẵn.
     * Những chỗ tự gọi thẳng MyGameAds (nút xem video ngoài sảnh, thuê ô của
     * Coin Merge...) thì không đi qua hai cửa này, chúng gọi CasualAds.afterAd
     * trực tiếp.
     */
    afterAd: function (fn) {
        if (typeof fn !== 'function') return;
        try {
            setTimeout(function () { fn(); }, CasualAds.GL_SETTLE_DELAY);
        } catch (ex) {
            // Không có scheduler (chạy ngoài cocos?) thì thà chạy ngay còn hơn
            // nuốt mất: luật bất biến "next chạy đúng một lần" nặng hơn.
            fn();
        }
    },

    _rounds: 0,
    _revivedThisRun: false,

    /**
     * Gọi khi bắt đầu một ván mới (hoặc chơi lại sau khi thua).
     * Trả lại quyền hồi sinh: một lần cho mỗi ván.
     */
    runStarted: function () {
        this._revivedThisRun = false;
    },

    /** Ván này đã tiêu suất hồi sinh chưa. */
    canRevive: function () {
        return !this._revivedThisRun
            && MyGameAds.getInstance().isRewardedForRewardReady();
    },

    /**
     * Cửa vào duy nhất cho các game: người chơi vừa thua.
     *
     * `onRevive` truyền null nếu game không có khái niệm hồi sinh (Tetris, 2048,
     * Minesweeper...). Lúc đó đi thẳng sang nhánh hết ván.
     *
     * `onEnd` là code hiện màn hình thua sẵn có của game. Nó LUÔN chạy, trừ đúng một
     * trường hợp: người chơi hồi sinh thành công.
     */
    gameOver: function (layer, onRevive, onEnd) {
        var self = this;

        if (onRevive && layer && this.canRevive()) {
            _showRevivePopup(layer,
                function () { self._playRevive(onRevive, onEnd); },
                function () { self.roundEnded(onEnd); });
            return;
        }

        this.roundEnded(onEnd);
    },

    /**
     * Người chơi đã bấm đồng ý xem. Tiêu suất hồi sinh NGAY tại đây, trước khi chiếu:
     * nếu tiêu sau khi có thưởng thì quảng cáo hỏng giữa chừng sẽ trả lại suất, và
     * người chơi bấm lại được vô hạn lần.
     */
    _playRevive: function (onRevive, onEnd) {
        var self = this;
        this._revivedThisRun = true;

        var rewarded = false;
        var settled = false;
        var timeoutId = null;

        // Chốt kết quả đúng một lần. `onClosed` bắn cả khi người chơi tua ra sớm,
        // nên phải xem `rewarded` để biết trả thưởng hay không.
        //
        // Hai nhánh đều đi qua afterAd, kể cả nhánh KHÔNG thưởng: quảng cáo đã
        // chiếu thật rồi thì app cũng đã đi một vòng qua activity khác, ngữ cảnh
        // GL vẫn phải dựng lại y như nhánh có thưởng. Analytics thì bắn ngay,
        // nó không đụng gì tới GL.
        var settle = function () {
            if (settled) return;
            settled = true;
            if (timeoutId) clearTimeout(timeoutId);

            if (rewarded) {
                Analytics.logEvent("casual_revive_done", "count");
                self.afterAd(onRevive);
            } else {
                Analytics.logEvent("casual_revive_skipped", "count");
                self.afterAd(function () { self.roundEnded(onEnd); });
            }
        };

        timeoutId = setTimeout(function () {
            cc.log("CasualAds: qua han cho quang cao hoi sinh");
            settle();
        }, this.AD_FALLBACK_TIMEOUT);

        Analytics.logEvent("casual_revive_watch", "count");
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; },
            settle);

        // Kho rewarded trống đúng vào khe giữa lúc canRevive() hỏi và lúc chiếu thì
        // không có quảng cáo nào hiện, và cũng không có sự kiện đóng nào sẽ tới. Chốt
        // ngay tại đây, đừng để đồng hồ canh làm việc đó: 15 giây nhìn màn hình trống
        // sau khi vừa bấm WATCH là 15 giây người chơi tưởng game treo.
        if (!shown) settle();
    },

    /**
     * Hết một ván. Đếm ván, và cứ ROUNDS_PER_AD ván thì xét chiếu một quảng cáo chèn.
     *
     * Đếm TRƯỚC khi hỏi van bên Java: van kia có thể chặn vì người chơi còn trong
     * lượt miễn phí, và ván đó vẫn phải được tính. Không thì hết cửa sổ miễn phí là
     * bộ đếm còn nguyên 0 và người chơi ăn quảng cáo ngay ván đầu tiên sau đó.
     *
     * Với ROUNDS_PER_AD = 1 thì phép chia dư luôn ra 0 nên nhánh chặn không bao giờ
     * chạy. GIỮ NGUYÊN cả bộ đếm lẫn phép chia, đừng "dọn cho gọn": đổi lại thành 2
     * hay 3 là sửa một con số, còn xoá đi rồi dựng lại là viết lại cả đoạn — mà cái
     * bẫy "đếm trước khi hỏi van Java" ở trên thì lần dựng lại nào cũng dễ sập vào.
     */
    roundEnded: function (next) {
        next = next || function () {};
        this._rounds++;

        if (this._rounds % this.ROUNDS_PER_AD !== 0) {
            next();
            return;
        }

        this.showThen("casual_round_end", next);
    },

    /**
     * Chiếu một quảng cáo chèn rồi chạy `next`. Không chiếu được thì chạy luôn.
     *
     * Ba cái bẫy, giống hệt GuiGameMenu.showOpenAdThen và cùng lý do:
     *   1. Hỏi sẵn sàng TRƯỚC. canShowAdInGame đóng dấu mốc thời gian, hỏi lúc chắc
     *      chắn không chiếu được gì là tự khoá mình mấy phút.
     *   2. Đồng hồ canh, vì callback đóng không chắc được gọi.
     *   3. Chốt `done`, vì cả đồng hồ lẫn callback đều có thể tới.
     *
     * Hỏi `isGameAdsReady` chứ không ghép `isInterstitialReady || isRewardedVideoReady`:
     * với adsType = Interstitial thì kho rewarded được để dành cho nút hồi sinh, nên
     * "có rewarded" không còn đồng nghĩa với "chiếu được quảng cáo chèn".
     */
    showThen: function (reason, next) {
        next = next || function () {};
        var ads = MyGameAds.getInstance();

        // Ba dòng log dưới đây là cách DUY NHẤT soi đường quảng cáo trên bản
        // release ở máy không root (chỉ CCLOG bên C++ bị cắt, cc.log thì sống).
        // Chúng tách được ba ca mà nhìn từ ngoài giống nhau y hệt — màn hình
        // không có gì hiện ra: game không xin, game xin mà kho rỗng, game xin
        // mà van tần suất bên Java chặn. Thiếu chúng thì mỗi lần test "cú tap
        // này đã bật quảng cáo chưa" lại phải đoán.
        if (!ads.isGameAdsReady()) {
            cc.log("CasualAds: " + reason + " - khong co hang, chay tiep");
            next();
            return;
        }
        if (!ads.canShowAdInGame(reason)) {
            cc.log("CasualAds: " + reason + " - van Java chan, chay tiep");
            next();
            return;
        }
        cc.log("CasualAds: " + reason + " - chieu quang cao chen");

        // Hai nhánh thoát sớm ở TRÊN gọi thẳng next() và giữ nguyên như vậy:
        // ở đó không có quảng cáo nào chiếu, app không rời tiền cảnh, nên
        // không có ngữ cảnh GL nào phải dựng lại. Chỉ nhánh dưới đây — nhánh
        // thật sự bật quảng cáo lên — mới cần afterAd.
        var done = false;
        var timeoutId = null;
        var fire = function () {
            if (done) return;
            done = true;
            if (timeoutId) clearTimeout(timeoutId);
            CasualAds.afterAd(next);
        };

        timeoutId = setTimeout(function () {
            cc.log("CasualAds: qua han cho quang cao " + reason + " dong");
            fire();
        }, this.AD_FALLBACK_TIMEOUT);

        Analytics.logEvent("show_ads_" + reason, "count");
        ads.showGameAds(fire);
    },

    /* --------------------------------------------------------------------- *
     * BANNER cho game casual
     *
     * Neo TRÊN, không phải dưới. Game casual chạy màn DỌC 900x1600: mép dưới là
     * nơi ngón tay đặt suốt ván và cũng là nơi mọi game để nút (Stack có TAP TO
     * RESTART, Lines7 có bốn nút item, Onet có SHUFFLE/HINT). Banner ở đó vừa che
     * nút vừa hứng những cú chạm lẽ ra là chạm vào game — mà một cú click banner
     * do chạm nhầm còn tệ hơn không có banner: LevelPlay đọc nó thành lượt click
     * rác, tụt chất lượng traffic của cả app.
     *
     * Mép trên màn dọc thì hầu hết game chỉ có HUD điểm, đẩy xuống được.
     *
     * Cách dùng trong một layer game:
     *
     *     onEnter: function () {
     *         this._super();
     *         CasualAds.attachBanner(this, "Stack", this.onBannerHeight.bind(this));
     *     },
     *     onExit: function () {
     *         CasualAds.detachBanner(this);
     *         this._super();
     *     },
     *
     * `onHeight(h)` được gọi ngay một lần lúc gắn (h có thể là 0), và gọi lại mỗi
     * lần chiều cao đổi — quảng cáo thường về sau khi màn đã dựng xong 1-3 giây,
     * nên layer PHẢI xử được cú gọi muộn đó chứ không chỉ đọc một lần lúc dựng.
     *
     * NEO DƯỚI LÀ NGOẠI LỆ, PHẢI CÓ LÝ DO RIÊNG. Truyền `anchor` chỉ khi màn chơi
     * có một dải CHẾT thật sự ở đáy — không phải "chỗ trống", mà chỗ không có nút,
     * không có thông tin, và ngón tay không đi qua. Flappy Bird là ca đó: dải đất
     * base.png cao 112 đơn vị ảnh nằm dưới mức chim chết, chim không bao giờ vào
     * được, và bố cục của game này còn dồn phần màn thừa của máy dài xuống chính
     * dải đó. Ngược lại, neo trên ở đây làm banner đè lên nút BACK góc trên trái —
     * đẩy BACK xuống thì nó lơ lửng giữa trời, chủ dự án đã bảo trả về chỗ cũ.
     *
     * @param anchor  bỏ trống = Top. Xem MyGameAds.BannerAnchor.
     * --------------------------------------------------------------------- */
    attachBanner: function (layer, placement, onHeight, anchor) {
        var ads = MyGameAds.getInstance();
        if (anchor === undefined || anchor === null) anchor = MyGameAds.BannerAnchor.Top;
        ads.showBanner(anchor, placement || "Casual");

        if (!onHeight) return;
        // Cất listener LÊN CHÍNH LAYER, không cất trong một map ở đây: layer bị huỷ
        // mà quên detach thì map giữ tham chiếu sống mãi, còn cất trên layer thì nó
        // chết cùng layer.
        layer._casualBannerListener = ads.addBannerHeightListener(onHeight);

        // Hỏi lại Java TRƯỚC khi gọi onHeight lần đầu. Con số JS đang nhớ có thể
        // là 0 cũ do màn trước gọi hideBanner(), trong khi banner đã lại đứng đó
        // rồi. Xem chú thích dài ở MyGameAds.syncBannerHeight.
        ads.syncBannerHeight();
        onHeight(ads.getBannerHeight());

        // Nhịp đập chậm: mỗi giây soi lại một lần suốt thời gian màn còn mở.
        //
        // Đường báo tin từ Java lên có ít nhất ba chỗ nuốt mất: showBanner về sớm
        // khi SDK chưa init, notify bị chặn vì JS chưa boot xong, và cái dedupe
        // hỏng ở onAdLoaded. Mỗi chỗ đều vá được riêng, nhưng vá xong vẫn phải cài
        // APK mới thì máy người chơi mới có. Một câu hỏi số nguyên mỗi giây thì rẻ
        // đến mức không cần đo, mà nó bọc kín CẢ BA đường cùng lúc — kể cả đường
        // thứ tư chưa ai tìm ra.
        //
        // Cũng là đường duy nhất bắt được lúc banner TỰ tắt giữa ván (no-fill sau
        // một nhịp refresh): lúc đó không có sự kiện nào để mà nghe.
        if (typeof layer.schedule === 'function') {
            layer._casualBannerTick = function () { ads.syncBannerHeight(); };
            layer.schedule(layer._casualBannerTick, 1.0);
        }
    },

    detachBanner: function (layer) {
        if (!layer) return;
        if (layer._casualBannerTick) {
            layer.unschedule(layer._casualBannerTick);
            layer._casualBannerTick = null;
        }
        if (!layer._casualBannerListener) return;
        MyGameAds.getInstance().removeBannerHeightListener(layer._casualBannerListener);
        layer._casualBannerListener = null;
    },

    /** Chiều cao banner theo đơn vị thiết kế của scene đang mở. 0 nếu không hiện. */
    bannerHeight: function () {
        return MyGameAds.getInstance().getBannerHeight();
    }
};
