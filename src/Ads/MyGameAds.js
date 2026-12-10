
var MyGameAds = cc.Class.extend({
    ctor: function(){
        this.instance = null;
        this.clearListener();
        // null (chưa hỏi Java lần nào) khác 0 (đã hỏi, banner không hiện).
        this._bannerHeightPx = null;
        this._bannerHeightListeners = [];
        // Yêu cầu banner ĐANG có hiệu lực (màn nào, neo đâu), hoặc null nếu màn
        // hiện tại không muốn banner. Xem retryBanner().
        this._bannerWanted = null;
    },

    /**
     * CHẾ ĐỘ TEST QUẢNG CÁO — xem chú thích dài ở cuối file (MyGameAds.isTestMode).
     *
     * Để hàm này ở đây, cạnh mọi cửa gọi quảng cáo, chứ không rải `if` khắp nơi:
     * mỗi hàm bên dưới chỉ cần một dòng chặn đầu là xong, và không có đường nào
     * lách được xuống Java.
     */
    _testMode: function(){
        return MyGameAds.isTestMode();
    },

    init: function(){
        this.setRemovedAds(this.isRemovedAds());
        this.loadRemoteData();
    },

    loadRemoteData: function() {
        if (cc.sys.os === cc.sys.OS_ANDROID) {
            var adsNetwork = JsonRemoteConfig.getInstance().getAdsNetwork();
            var adsType = JsonRemoteConfig.getInstance().getAdsType();
            var numberPressToShowAds = JsonRemoteConfig.getInstance().getNumberPressToShowAds();
            // MỘT cờ banner duy nhất. Trước có hai (`showBannerMenu`/`showBannerPlay`)
            // nhưng chia làm hai là chia vô ích: LevelPlay chỉ có đúng một ad unit banner
            // cho cả app, hai "location" cuối cùng vẫn rót vào cùng một kho. Xem chú
            // thích dài ở đầu BaseAds.java.
            var showBanner = JsonRemoteConfig.getInstance().getShowBanner();
            // Van tần suất nằm bên Java (xem MyGameAds.java), nên hai trường này phải
            // được đẩy xuống cùng lúc với mấy trường kia — quên là van chạy bằng số
            // biên dịch sẵn và chỉnh remote không có tác dụng.
            var firstFreePlays = JsonRemoteConfig.getInstance().getFirstFreePlays();
            var minAdIntervalSeconds = JsonRemoteConfig.getInstance().getMinAdIntervalSeconds();

            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/Ads/MyGameAds", "loadRemoteData",
                "(IIIIIZ)V", adsNetwork, adsType, numberPressToShowAds,
                firstFreePlays, minAdIntervalSeconds, showBanner);

            this._pushTestMode();
            // Dò cầu banner ngay từ boot, để phán quyết có sẵn trước lúc màn đầu
            // tiên gọi hideBanner/showBanner. Tự gác gọi nhiều lần (config từ xa
            // về muộn sẽ gọi loadRemoteData lần hai).
            this._probeBannerBridge();
        }
        else if (MyGameAds._isIOS()) {
            this._loadRemoteDataIOS();
        }
    },

    /**
     * Bản iOS của loadRemoteData (nhánh ios, P2 08/12/2026) — lớp ObjC `AdsIOS`
     * (frameworks/runtime-src/proj.ios_mac/ios/AdsIOS.mm).
     *
     * Khác Android ở MỘT chỗ: Android nướng app key + ad unit vào Java và init
     * LevelPlay ngay ở AppActivity.onCreate. iOS lấy app key / ad unit từ config
     * (trường *IOS trong RemoteConfig, có cache) và rơi về khoá Info.plist khi config
     * trống — nên phải đẩy khoá xuống TRƯỚC lời gọi loadRemoteData. Lượt đầu tiên
     * AdsIOS nhận loadRemoteData là lúc nó xin ATT rồi mới init SDK (Apple bắt hỏi
     * ATT trước khi SDK quảng cáo đọc IDFA). Khoá đổi giữa phiên (config mới về) chỉ
     * ăn ở lần mở app sau: LevelPlay không init lại được trong một phiên.
     *
     * Cầu ObjC báo lỗi BẮT ĐƯỢC (khác JNI), nên không cần trò setTimeout của bản Java.
     */
    _loadRemoteDataIOS: function () {
        var cfg = JsonRemoteConfig.getInstance();
        var str = function (v) { return (typeof v === "string") ? v : ""; };
        MyGameAds._ios(null, "configureAppKey:interstitial:rewarded:banner:",
            str(cfg.levelPlayAppKeyIOS), str(cfg.levelPlayInterstitialIdIOS),
            str(cfg.levelPlayRewardedIdIOS), str(cfg.levelPlayBannerIdIOS));
        MyGameAds._ios(null, "setTestSuite:", cfg.levelPlayTestSuiteIOS === true);
        MyGameAds._ios(null, "loadRemoteData:adsType:numberPress:firstFreePlays:minInterval:showBanner:",
            cfg.getAdsNetwork() | 0, cfg.getAdsType() | 0, cfg.getNumberPressToShowAds() | 0,
            cfg.getFirstFreePlays() | 0, cfg.getMinAdIntervalSeconds() | 0, !!cfg.getShowBanner());
        this._pushTestMode();
        this._probeBannerBridge();
    },

    /**
     * Bơm cờ CHẾ ĐỘ TEST xuống Java.
     *
     * Phải đẩy xuống chứ không để mình `_testMode()` bên này là đủ, vì có nguyên một
     * nhóm điểm chiếu quảng cáo KHÔNG đi qua JS: màn chơi máy giả lập (bấm Start,
     * reset, load state, rewind, chơi lại trong menu tạm dừng) gọi thẳng
     * `MyGameAds.canShowAdInGame` bên Java. Activity đó không chạy engine JS nên
     * `_testMode()` ở file này không với tới được.
     *
     * Hậu quả khi thiếu — chính là sự cố #389: bật `adsTestMode` rồi mở game thì thấy
     * toast quảng cáo giả (đường JS), nhưng bấm load state / reset / start thì im
     * lặng hoàn toàn. Bên Java van `firstFreePlays` không bao giờ mở được, vì bộ đếm
     * lượt chơi chỉ tăng trong `canShowAdOnGameOpen` bên Java — mà hàm đó đã bị nhánh
     * test bên JS cắt ngang, không gọi xuống nữa. Bộ đếm đứng yên ở 0 vĩnh viễn.
     *
     * Gọi RIÊNG chứ không thêm tham số vào `loadRemoteData`: đổi chữ ký của hàm kia
     * là máy đang chạy APK cũ với JS mới (file này đi qua CDN, lớp Java thì không) sẽ
     * chết ngay giữa boot.
     *
     * VÀ TRY/CATCH KHÔNG ĐỠ ĐƯỢC — đây là bài học phải trả giá bằng một lần app đen
     * màn hình. Đọc `CCJavascriptJavaBridge.cpp`: thiếu hàm thì `validateMethodName`
     * đặt `m_valid = false` (`:281`), nên `call.isValid()` ở `:369`/`:384` là false,
     * cả hai nhánh bị bỏ qua và hàm rơi xuống `return false` ở `:427` mà KHÔNG hề
     * gọi `JS_ReportError`. Native trả false trong khi không có exception nào đang
     * treo — với SpiderMonkey đó là lỗi *uncatchable*: nó cắt đứt script tại chỗ,
     * `catch` bên JS không bao giờ chạy. Triệu chứng đúng như hôm 04-09-2026:
     * logcat ra `Failed to find method id of ... setTestMode (Z)V` rồi ngay dòng sau
     * là `Evaluating main.js failed (evaluatedOK == JS_FALSE)`, app đen thui.
     *
     * Nên cách gác duy nhất chạy được là ĐỪNG GỌI. Cờ test tắt (mọi bản phát hành)
     * thì bên Java `TEST_MODE` vốn đã là false — bơm thêm một phát false vào chỉ để
     * xác nhận điều đã đúng, mà đổi lại là nguy cơ chết boot trên mọi máy đang chạy
     * APK cũ hơn lớp Java này. Chỉ gọi khi BẬT, tức chỉ trên đúng cái máy vừa cài
     * APK mới để đi test quảng cáo.
     *
     * `_testModePushed` để đường tắt-lại vẫn thông: đã bơm được true một lần nghĩa là
     * hàm CÓ tồn tại, từ đó bơm false về là an toàn.
     *
     * Lớp gác thứ hai là cái `setTimeout` bọc ngoài. Lỗi uncatchable chỉ giết ĐÚNG
     * mạch script đang chạy, nên nhốt cú gọi vào một callback rỗng của riêng nó thì
     * dù APK có thiếu hàm, thứ chết đi cũng chỉ là mấy dòng này. Không có nó thì
     * lượt bật test mode trên máy chạy APK cũ sẽ giết luôn phần đuôi của callback
     * cấu hình từ xa — mất cả cấu hình quảng cáo lẫn banner, mà không một dòng log.
     */
    _testModePushed: false,

    _pushTestMode: function(){
        // iOS: cầu ObjC thiếu hàm thì ném lỗi bắt được, không giết mạch script như
        // JNI, nên bơm thẳng cả true lẫn false (bản ObjC của setTestMode luôn có).
        if (MyGameAds._isIOS()) {
            MyGameAds._ios(null, "setTestMode:", !!MyGameAds.isTestMode());
            return;
        }
        var self = this;
        var on = MyGameAds.isTestMode();
        if (!on && !this._testModePushed) return;
        setTimeout(function(){
            try {
                jsb.reflection.callStaticMethod(
                    "org/cocos2dx/javascript/Ads/MyGameAds", "setTestMode", "(Z)V", on);
                self._testModePushed = on;
                cc.log("MyGameAds: da bom adsTestMode xuong Java: " + on);
            } catch (e) {
                cc.log("MyGameAds: APK nay chua co cau setTestMode, quang cao trong may " +
                       "gia lap se chay theo van that: " + e);
            }
        }, 0);
    },

    /**
     * Cú chạm mở game này có được chiếu quảng cáo không.
     *
     * Toàn bộ phép xét nằm bên Java: nó cũng là chỗ quảng cáo giữa ván hỏi, nên hai
     * đường dùng chung một bộ đếm lượt miễn phí và một mốc thời gian. Hàm này còn
     * TĂNG bộ đếm lượt chơi, nên chỉ gọi đúng một lần cho mỗi cú chạm mở game.
     */
    canShowAdOnGameOpen: function(){
        // iOS Premium (gói IAP bỏ quảng cáo): không chiếu. Đứng trước nhánh test để test
        // cũng thấy Premium chặn. Android: _iosPremium() luôn false, không đổi gì.
        if (MyGameAds._iosPremium("canShowAdOnGameOpen")) return false;
        // Chế độ test mở cổng chứ không đóng: mục đích là đi HẾT đường quảng cáo thật
        // (gate -> show -> listener đóng) mà không phải ngồi xem, nên chặn ngay ở đây
        // là mất luôn cái cần test.
        if (this._testMode()) return true;

        if (cc.sys.os === cc.sys.OS_ANDROID) {
            return jsb.reflection.callStaticMethod("org/cocos2dx/javascript/Ads/MyGameAds", "canShowAdOnGameOpen", "()Z");
        }
        if (MyGameAds._isIOS()) {
            return MyGameAds._ios(false, "canShowAdOnGameOpen") === true;
        }
        return false;
    },

    /**
     * Quảng cáo giữa ván (cuối ván casual, thoát về menu, bấm Start bên máy giả lập).
     *
     * Khác canShowAdOnGameOpen ở chỗ KHÔNG tăng bộ đếm lượt chơi — lượt chơi đã được
     * tính lúc mở game rồi. Vẫn đóng dấu mốc thời gian nếu được phép, nên cũng chỉ
     * gọi đúng một lần cho mỗi lần định chiếu.
     *
     * `reason` chỉ để đọc log; bên Java không rẽ nhánh theo nó.
     */
    canShowAdInGame: function(reason){
        if (MyGameAds._iosPremium("canShowAdInGame")) return false;
        if (this._testMode()) return true;

        if (cc.sys.os === cc.sys.OS_ANDROID) {
            return jsb.reflection.callStaticMethod(
                "org/cocos2dx/javascript/Ads/MyGameAds", "canShowAdInGame",
                "(Ljava/lang/String;)Z", reason);
        }
        if (MyGameAds._isIOS()) {
            // Cầu ObjC bỏ qua tham số undefined/null (lệch chỉ số) nên ép về chuỗi.
            return MyGameAds._ios(false, "canShowAdInGame:",
                (reason === undefined || reason === null) ? "" : "" + reason) === true;
        }
        return false;
    },

    /** Có sẵn quảng cáo có thưởng để chiếu cho người chơi đang xin không. */
    isRewardedForRewardReady: function(){
        // Luôn "có hàng" để nút WATCH không bao giờ bị xám khi đang test.
        if (this._testMode()) return true;

        if (cc.sys.os === cc.sys.OS_ANDROID) {
            return jsb.reflection.callStaticMethod(
                "org/cocos2dx/javascript/Ads/MyGameAds", "canShowRewardedForReward", "()Z");
        }
        if (MyGameAds._isIOS()) {
            // iOS là máy thật: không có hàng thì nút WATCH phải xám như Android,
            // không "trao ngay" như lúc dựng thử trên trình duyệt.
            return MyGameAds._ios(false, "canShowRewardedForReward") === true;
        }
        return true;
    },

    /**
     * Chiếu quảng cáo CÓ THƯỞNG do người chơi chủ động xin ("xem quảng cáo để hồi sinh").
     *
     * Khác showGameAds ở ba điểm, và cả ba đều quan trọng:
     *
     *   - Ép đúng loại rewarded, không rẽ theo adsType. Người chơi đã được hứa một
     *     phần thưởng; chiếu quảng cáo chèn thay vào thì không có sự kiện "đã xem đủ"
     *     nào để mà trả thưởng.
     *   - Có thêm `onRewarded`, bắn khi mạng quảng cáo báo đã xem đủ. `onClosed` bắn
     *     khi màn quảng cáo đóng, KỂ CẢ khi người chơi tua ra sớm. Hai cái này độc lập:
     *     tua ra sớm thì chỉ có onClosed.
     *   - Bên Java truyền null cho cả hai listener của nó, để BaseAds rơi xuống nhánh
     *     gọi ngược về JS. Nếu Java tự giữ listener thì hai hàm dưới đây không bao giờ
     *     được gọi.
     *
     * Trả về `true` nếu quảng cáo thật sự được chiếu. `false` nghĩa là Java hỏi lại kho
     * ngay lúc chiếu và thấy trống — bên gọi phải đi tiếp NGAY chứ đừng ngồi chờ
     * `onClosed`, vì sẽ không có cái nào tới cả. Hai listener cũng đã được gỡ sạch, nên
     * một quảng cáo đóng muộn của lượt trước không lạc vào đây được.
     */
    showRewardedForReward: function(onRewarded, onClosed){
        this.clearListener();

        if (this._testMode()) {
            this.rewardedVideoRewardedListener = onRewarded;
            this.rewardedVideoClosedListener = onClosed;
            MyGameAds._note("REWARDED SHOWED");
            // Giữ đúng thứ tự của mạng quảng cáo thật: "đã xem đủ" tới TRƯỚC "đã đóng".
            // Bên gọi thường trả thưởng ở onRewarded rồi mới đóng popup ở onClosed;
            // đảo thứ tự là popup đóng trước khi thưởng kịp cộng.
            var self = this;
            setTimeout(function(){
                MyGameAds._note("REWARDED EARNED");
                self.onRewardedVideoRewarded();
                MyGameAds._note("REWARDED CLOSED");
                self.onRewardedVideoClosed();
            }, MyGameAds.TEST_AD_DELAY_MS);
            return true;
        }

        if (MyGameAds._isIOS()) {
            // Y hệt nhánh Android bên dưới: gắn listener TRƯỚC khi gọi xuống (AdsIOS
            // gọi ngược qua performFunctionInCocosThread, tức khung hình sau).
            this.rewardedVideoRewardedListener = onRewarded;
            this.rewardedVideoClosedListener = onClosed;
            var shownIOS = MyGameAds._ios(false, "showRewardedForReward") === true;
            cc.log("showRewardedForReward(iOS), shown: " + shownIOS);
            if (!shownIOS) this.clearListener();
            return shownIOS;
        }

        if (cc.sys.os !== cc.sys.OS_ANDROID) {
            // Trên trình duyệt lúc dựng thử: coi như xem đủ rồi đóng.
            this.rewardedVideoRewardedListener = onRewarded;
            this.rewardedVideoClosedListener = onClosed;
            this.onRewardedVideoRewarded();
            this.onRewardedVideoClosed();
            return true;
        }

        // Gắn listener TRƯỚC khi gọi xuống, ngược với showGameAds. Ở kia phải chờ Java
        // trả mã loại quảng cáo mới biết gắn vào ô nào; ở đây chỉ có đúng một ô, mà
        // callback đóng lại đi vòng qua runOnGLThread nên không thể chen vào giữa lượt
        // gọi này. Gắn sẵn thì không có khe nào để lọt tin báo đóng.
        this.rewardedVideoRewardedListener = onRewarded;
        this.rewardedVideoClosedListener = onClosed;

        var shown = jsb.reflection.callStaticMethod(
            "org/cocos2dx/javascript/Ads/MyGameAds", "showRewardedForReward", "()Z");
        cc.log("showRewardedForReward, shown: " + shown);

        if (!shown) this.clearListener();
        return shown;
    },

    onRemoveAdsSuccess: function(){
        cc.log(">>>>>>>>>>>>>>>>>>>>>:D onRemoveAdsSuccess :D<<<<<<<<<<<<<<<<<<<");
        Analytics.logEvent("remove_ads_successfully", "count");

        this.setRemovedAds(true);
        this.hideBanner();
    },

    setRemovedAds: function(isRemoved){
        cc.log("MyGameAds.setRemovedAds: " + isRemoved);
        CacheUtils.setBoolFromKey(CacheKey.REMOVED_ADS_KEY, isRemoved);
        if (cc.sys.os === cc.sys.OS_ANDROID) {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/Ads/MyGameAds", "setRemovedAds", "(Z)V", isRemoved);
        }
        else if (MyGameAds._isIOS()) {
            MyGameAds._ios(null, "setRemovedAds:", !!isRemoved);
        }
    },

    isRemovedAds: function(){
        var isRemoved = CacheUtils.getBoolFromKey(CacheKey.REMOVED_ADS_KEY, false);
        cc.log("MyGameAds.isRemovedAds: " + isRemoved);
        return isRemoved;
    },

    /**
     * Bên Java sẽ chiếu loại quảng cáo nào nếu gọi showGameAds ngay bây giờ — hay là
     * không chiếu được gì. Đây là cửa duy nhất để hỏi trước, đừng tự ghép
     * `isInterstitialReady() || isRewardedVideoReady()`: từ khi nhánh adsType
     * Interstitial thôi rơi xuống rewarded, phép hoặc đó trả "có" ở đúng cái ca mà
     * showGameAds không chiếu gì cả.
     */
    isGameAdsReady: function(){
        if (MyGameAds._iosPremium("isGameAdsReady")) return false;
        if (this._testMode()) return true;

        if (cc.sys.os === cc.sys.OS_ANDROID) {
            return jsb.reflection.callStaticMethod("org/cocos2dx/javascript/Ads/MyGameAds", "isGameAdsReady", "()Z");
        }
        if (MyGameAds._isIOS()) {
            return MyGameAds._ios(false, "isGameAdsReady") === true;
        }
        return true;
    },

    // Hai cầu `isInterstitialReady` / `isRewardedVideoReady` từng ở đây đã bỏ. Chúng
    // không còn ai gọi, và gọi thẳng chúng chính là cái lỗi vừa vá: hỏi từng loại một
    // rồi tự suy ra "sẽ chiếu được" là bỏ qua adsType. Muốn hỏi trước thì dùng
    // isGameAdsReady (quảng cáo chèn) hoặc isRewardedForRewardReady (nút hồi sinh).

    /**
     * Chiếu quảng cáo chèn (cuối ván, lúc mở game) rồi gọi lại `adClosedListener`.
     *
     * Java mới là nơi chọn loại quảng cáo — xem MyGameAds.pickGameAd bên đó — và trả
     * về mã GameAd tương ứng. Trước đây JS tự đọc lại độ sẵn sàng để ĐOÁN TRƯỚC xem
     * Java sắp chọn gì rồi mới gắn listener. Hai lần đọc ở hai thời điểm khác nhau thì
     * ra hai kết quả khác nhau được: quảng cáo hết hạn đúng vào khe giữa hai lần là
     * listener nằm sai ô, không bao giờ được gọi, bên gọi treo tới lúc hết đồng hồ canh.
     *
     * Gắn listener SAU khi Java chiếu vẫn kịp: callback đóng của mạng quảng cáo đi vòng
     * qua BaseAds rồi runOnGLThread, tức là xếp hàng sang khung hình sau, không thể chen
     * vào giữa lượt gọi jsb.reflection đang chạy ở đây.
     *
     * Không chiếu được gì thì vẫn gọi lại listener, nhưng ở khung hình sau chứ không
     * phải ngay lập tức: bên gọi (GuiGameMenu.openEmulatorGame) đang đứng trong lòng
     * callback chạm của chính nó và còn dựng nốt trạng thái sau lượt gọi này.
     */
    showGameAds: function(adClosedListener){
        this.clearListener();

        if (MyGameAds._iosPremium("showGameAds")) {
            // Hợp đồng "không chiếu gì": vẫn gọi lại listener, ở khung hình sau.
            if (adClosedListener) setTimeout(adClosedListener, 0);
            return;
        }

        if (this._testMode()) {
            this.interstitialAdClosedListener = adClosedListener;
            MyGameAds._note("ADS SHOWED");
            if (MyGameAds._isIOS()) IOSPremium._call(null, "notePremiumInterstitialShown");
            var self = this;
            setTimeout(function(){
                MyGameAds._note("ADS CLOSED");
                self.onInterstitialAdClosed();
            }, MyGameAds.TEST_AD_DELAY_MS);
            return;
        }

        if (MyGameAds._isIOS()) {
            // Cùng hợp đồng với nhánh Android bên dưới: AdsIOS.showGameAds trả mã
            // GameAd, JS gắn listener vào đúng ô; lỗi cầu = None = đi tiếp khung sau.
            var shownIOS = MyGameAds._ios(MyGameAds.GameAd.None, "showGameAds");
            cc.log("showGameAds(iOS), shown: " + shownIOS);
            if (shownIOS === MyGameAds.GameAd.Interstitial)
                this.interstitialAdClosedListener = adClosedListener;
            else if (shownIOS === MyGameAds.GameAd.RewardedVideo)
                this.rewardedVideoClosedListener = adClosedListener;
            else if (adClosedListener)
                setTimeout(adClosedListener, 0);
            return;
        }

        if (cc.sys.os !== cc.sys.OS_ANDROID) {
            // Trên trình duyệt lúc dựng thử: coi như quảng cáo hiện rồi đóng ngay.
            if (adClosedListener) setTimeout(adClosedListener, 0);
            return;
        }

        var shown = jsb.reflection.callStaticMethod(
            "org/cocos2dx/javascript/Ads/MyGameAds", "showGameAds", "()I");
        cc.log("showGameAds, shown: " + shown);

        if (shown === MyGameAds.GameAd.Interstitial)
            this.interstitialAdClosedListener = adClosedListener;
        else if (shown === MyGameAds.GameAd.RewardedVideo)
            this.rewardedVideoClosedListener = adClosedListener;
        else if (adClosedListener)
            setTimeout(adClosedListener, 0);
    },

    onInterstitialAdClosed: function(){
        cc.log("############################ JS: MyGameAds::onInterstitialAdClosed");
        if (this.interstitialAdClosedListener){
            this.interstitialAdClosedListener();
            this.interstitialAdClosedListener = null;
        }
    },

    onRewardedVideoClosed: function(){
        cc.log("############################ JS: MyGameAds::onRewardedVideoClosed");
        if (this.rewardedVideoClosedListener){
            this.rewardedVideoClosedListener();
            this.rewardedVideoClosedListener = null;
        }
    },

    onRewardedVideoRewarded: function(){
        cc.log("############################ JS: MyGameAds::onRewardedVideoRewarded");
        if (this.rewardedVideoRewardedListener){
            this.rewardedVideoRewardedListener();
            this.rewardedVideoRewardedListener = null;
        }
    },

    clearListener: function(){
        this.interstitialAdClosedListener = null;
        this.rewardedVideoClosedListener = null;
        this.rewardedVideoRewardedListener = null;
    },

    /* --------------------------------------------------------------------- *
     * BANNER
     *
     * Một banner duy nhất, đặt được ở bất cứ màn nào. Bên gọi chỉ cần biết hai
     * hàm: `showBanner(anchor)` lúc vào màn và `hideBanner()` lúc rời màn.
     *
     * Chỗ duy nhất dễ sai: banner là View Android nằm ĐÈ lên GLSurfaceView —
     * Cocos không hề biết nó tồn tại, nên không layer nào tự chừa chỗ. Màn nào
     * có nội dung sát mép (HUD dưới của Galaxy, chữ TAP TO RESTART của Stack,
     * hàng dưới cùng bàn cờ Lines7) thì PHẢI hỏi `getBannerHeight()` và đẩy nội
     * dung lên. Và phải nghe `addBannerHeightListener` nữa: quảng cáo về sau khi
     * màn đã dựng xong 1-3 giây, lúc đó chiều cao mới từ 0 nhảy lên số thật.
     * --------------------------------------------------------------------- */

    /**
     * Gọi một hàm banner bên Java, và bỏ qua sạch nếu APK trên máy chưa có hàm đó.
     *
     * Đây không phải phòng xa, đây là vá một sự cố đã xảy ra. File này đi qua CDN
     * nên máy nào cũng nhận code banner mới ngay lập tức, còn lớp Java thì chỉ đổi
     * khi người ta CÀI LẠI APK. Máy đang chạy bản cũ vì thế có JS gọi
     * `MyGameAds.showBanner/hideBanner/canShowBanner/getBannerHeightPx` mà bên
     * Java không hề có hàm nào tên vậy.
     *
     * Và nó rơi vào đúng chỗ chí mạng: `GuiRetroGames.onEnter` gọi `hideBanner()`
     * ngay dòng đầu, `CasualAds.attachBanner` gọi `showBanner()` ngay đầu onEnter
     * của sáu game casual. Mạch script bị cắt giữa onEnter là màn đó không dựng
     * xong -> ĐEN THUI, không log, không cách nào thoát. Người chơi chỉ thấy
     * "cập nhật xong thì app hỏng".
     *
     * ══ VÌ SAO KHÔNG PHẢI try/catch (bản trước ở đây SAI) ═══════════════════════
     *
     * Bản đầu của hàm này bọc `try/catch` rồi hạ cờ `_bannerBridgeDead` trong
     * `catch`. Nghe rất hợp lý, và **không chạy một lần nào**. Đọc
     * `CCJavascriptJavaBridge.cpp`: thiếu hàm thì `validateMethodName` đặt
     * `m_valid = false` (`:281`), nên `call.isValid()` ở `:369`/`:384` là false,
     * CẢ HAI nhánh bị bỏ qua và hàm rơi thẳng xuống `return false` ở `:427` —
     * **không hề gọi `JS_ReportError`**. Native trả false trong khi không có
     * exception nào đang treo: với SpiderMonkey đó là lỗi *uncatchable*, nó cắt
     * đứt script tại chỗ chứ không ném gì cho `catch` bắt. Nên `catch` không chạy,
     * `_bannerBridgeDead` mãi là false, và **mọi** lượt gọi sau đều giết tiếp một
     * khung hàm nữa. Đúng cái class lỗi mà `_pushTestMode` đã trả giá bằng một lần
     * app đen màn — xem chú thích dài ở hàm đó.
     *
     * Bằng chứng đo được 04-09-2026 trên BlueStacks A11 (APK cũ + JS mới):
     * logcat ra `Failed to find method id of ... setTestMode (Z)V` rồi **im** —
     * không có dòng log của nhánh thành công, mà cũng không có dòng của nhánh
     * `catch`. Khung hàm chết đúng tại cú gọi.
     *
     * ══ CÁCH GÁC THẬT: dò một lần trong một tick riêng ══════════════════════════
     *
     * Lỗi uncatchable chỉ giết ĐÚNG mạch script đang chạy. Nên nhốt cú gọi đầu
     * tiên vào một callback `setTimeout` của riêng nó: nếu APK thiếu hàm, thứ chết
     * đi chỉ là cái tick rỗng đó. Một tick sau đọc kết quả — thấy chưa ai kịp hạ
     * cờ "sống" thì biết cầu đã đứt, tắt hẳn cả nhóm cho tới hết phiên.
     *
     * `_callBannerJava` từ đó KHÔNG gọi gì khi chưa có phán quyết (`state 0`) hoặc
     * đã biết đứt (`state -1`). Cửa sổ mù chỉ dài đúng một nhịp dò, và cú
     * `showBanner` nào bị bỏ trong cửa sổ đó được `retryBanner()` gõ lại ngay khi
     * dò xong — `_bannerWanted` vẫn giữ nguyên yêu cầu của màn đang mở.
     *
     * `try/catch` vẫn giữ, nhưng hiểu đúng vai: nó là dây an toàn PHỤ cho những lỗi
     * *có* ném được (sai chữ ký, Java tự throw), không phải cái đỡ chính.
     */
    _bannerBridgeState: 0,      // 0 = chưa dò xong, 1 = cầu sống, -1 = cầu đứt
    _bannerProbeStarted: false,

    _probeBannerBridge: function(){
        if (this._bannerProbeStarted) return;
        this._bannerProbeStarted = true;
        if (MyGameAds._isIOS()) {
            // iOS không cần dò hai nhịp: cầu ObjC thiếu hàm thì ném lỗi BẮT ĐƯỢC,
            // _callBannerIOS hạ cờ -1 trong catch. Coi là sống ngay và gõ lại cú
            // showBanner của màn đang mở (nếu nó xin trước lúc này).
            this._bannerBridgeState = 1;
            this.retryBanner();
            return;
        }
        if (cc.sys.os !== cc.sys.OS_ANDROID) {
            this._bannerBridgeState = -1;
            return;
        }
        var self = this;

        // Tick 1: cú gọi thăm dò. Chọn getBannerHeightPx vì nó không tác dụng phụ
        // — chỉ đọc một số. Nếu APK thiếu hàm, mạch chết NGAY dòng dưới và dòng
        // hạ cờ không bao giờ chạy. Đó chính là cơ chế phát hiện.
        setTimeout(function(){
            jsb.reflection.callStaticMethod(
                "org/cocos2dx/javascript/Ads/MyGameAds", "getBannerHeightPx", "()I");
            self._bannerBridgeState = 1;
        }, 0);

        // Tick 2: đọc phán quyết. Phải là một setTimeout RIÊNG, không thể nhét vào
        // cuối tick 1 — tick 1 có thể đã chết trước khi tới đó. Chờ 50 ms cho chắc
        // thứ tự, và 50 ms thì không ai thấy: quảng cáo banner về sau 1-3 giây.
        setTimeout(function(){
            if (self._bannerBridgeState === 1) {
                cc.log("MyGameAds: cau banner OK");
                // Bù lại cú showBanner của màn đang mở nếu nó xin trong cửa sổ mù.
                self.retryBanner();
                return;
            }
            self._bannerBridgeState = -1;
            cc.log("MyGameAds: APK nay chua co cau banner, tat banner het phien");
        }, 50);
    },

    _callBannerJava: function(name, sig, a, b){
        // Chưa có phán quyết (0) cũng không gọi, y như đã biết đứt (-1). Gọi trong
        // lúc chưa dò xong thì đúng bằng việc tự tay kích cái lỗi mình đang tránh.
        if (this._bannerBridgeState !== 1) return null;
        if (MyGameAds._isIOS()) return this._callBannerIOS(name, a, b);
        try {
            if (sig.charAt(1) === ')')
                return jsb.reflection.callStaticMethod(
                    "org/cocos2dx/javascript/Ads/MyGameAds", name, sig);
            return jsb.reflection.callStaticMethod(
                "org/cocos2dx/javascript/Ads/MyGameAds", name, sig, a, b);
        } catch (e) {
            this._bannerBridgeState = -1;
            cc.log("MyGameAds: cau banner nem loi o (" + name +
                   "), tat banner het phien: " + e);
            return null;
        }
    },

    /**
     * Bản iOS của _callBannerJava: cùng bốn hàm, đổi tên Java sang selector ObjC của
     * AdsIOS. Lỗi cầu (thiếu lớp / hàm) ném được nên bắt ở đây và tắt banner hết phiên,
     * đúng vai trò cờ -1 bên Android. Chiều cao trả về là PIXEL như Android (AdsIOS nhân
     * điểm với contentScaleFactor của CCEAGLView — cùng đơn vị với cc.view.getScaleY()).
     */
    _callBannerIOS: function (name, a, b) {
        var c = MyGameAds.IOS_CLASS;
        try {
            switch (name) {
                case "canShowBanner":
                    return jsb.reflection.callStaticMethod(c, "canShowBanner");
                case "showBanner":
                    return jsb.reflection.callStaticMethod(c, "showBanner:placement:",
                        a | 0, (b === undefined || b === null) ? "" : "" + b);
                case "hideBanner":
                    return jsb.reflection.callStaticMethod(c, "hideBanner");
                case "getBannerHeightPx":
                    return jsb.reflection.callStaticMethod(c, "getBannerHeightPx");
            }
            return null;
        } catch (e) {
            this._bannerBridgeState = -1;
            cc.log("MyGameAds: cau banner iOS nem loi o (" + name + "), tat banner het phien: " + e);
            return null;
        }
    },

    /** Cấu hình từ xa + trạng thái "đã mua gỡ quảng cáo" có cho hiện banner không. */
    canShowBanner: function(){
        // Chế độ test KHÔNG mở cổng banner. Khác quảng cáo chèn/có thưởng: ở kia
        // chặn là mất luôn cái cần test (đường gate -> show -> listener đóng),
        // còn banner thì không có listener nào để đi hết, mà giả lập một dải màu
        // rỗng thì chỉ tạo cảm giác an toàn giả về layout.
        return !!this._callBannerJava("canShowBanner", "()Z");
    },

    /**
     * Hiện banner ở mép trên hoặc mép dưới.
     *
     * @param anchor    MyGameAds.BannerAnchor.Bottom (mặc định) hoặc .Top
     * @param placement nhãn để đọc báo cáo bên LevelPlay ("Menu", "Lobby",
     *                  "GalaxyWing"...). Không rẽ nhánh gì theo nó.
     *
     * Gọi lại nhiều lần với anchor khác nhau là HỢP LỆ và rẻ: chỉ đổi chỗ đặt,
     * không nạp lại quảng cáo. Java tự kiểm tra canShowBanner rồi mới hiện, nên
     * bên gọi không cần tự gác.
     */
    showBanner: function(anchor, placement){
        if (anchor === undefined || anchor === null) anchor = MyGameAds.BannerAnchor.Bottom;
        this._bannerWanted = { anchor: anchor, placement: placement || "" };
        this._callBannerJava("showBanner", "(ILjava/lang/String;)V",
                             anchor, placement || "");
    },

    /**
     * Xin lại banner cho màn ĐANG mở, nếu màn đó có xin.
     *
     * Dùng cho đúng một cảnh: mở app lúc mất mạng. Lúc đó config từ xa không về
     * được nên cờ showBanner rơi về mặc định false, MyGameAds.loadRemoteData()
     * đẩy false xuống Java, và từ đó canShowBanner() bên Java trả false cho cả
     * phiên — cú showBanner() của màn đang mở bị chặn ngay ở cổng, nên bộ retry
     * banner bên Java (IronSourceAds.watchNetwork) có mạng lại cũng không có gì
     * để nạp. Khi config về muộn (RemoteConfig tự hỏi lại), cờ mới xuống Java
     * rồi thì phải GÕ CỬA LẠI, vì màn đang mở sẽ không tự gọi showBanner lần hai.
     *
     * An toàn khi gọi thừa: Java chỉ đổi chỗ đặt chứ không nạp lại quảng cáo.
     */
    retryBanner: function(){
        var want = this._bannerWanted;
        if (!want) return;
        this._callBannerJava("showBanner", "(ILjava/lang/String;)V",
                             want.anchor, want.placement);
    },

    hideBanner: function(){
        // Xoá luôn yêu cầu: màn hiện tại đã nói rõ là KHÔNG muốn banner (menu
        // chính, sảnh Onet), nên config về muộn cũng không được dựng nó dậy.
        this._bannerWanted = null;
        this._callBannerJava("hideBanner", "()V");
        // Hạ ngay số trong bộ nhớ đệm, đừng chờ Java gọi ngược về: bên gọi
        // thường hideBanner() rồi dựng lại layout trong CÙNG khung hình đó.
        this._setBannerHeightPx(0);
    },

    /** Chiều cao banner tính bằng PIXEL màn hình. 0 nếu đang không hiện. */
    getBannerHeightPx: function(){
        if (this._bannerHeightPx !== undefined && this._bannerHeightPx !== null)
            return this._bannerHeightPx;
        // Lần đầu chưa có tin báo nào thì hỏi thẳng Java, để màn mở SAU khi
        // quảng cáo đã nạp xong vẫn chừa chỗ ngay từ khung hình đầu.
        this._bannerHeightPx = this._callBannerJava("getBannerHeightPx", "()I") | 0;
        return this._bannerHeightPx;
    },

    /**
     * Hỏi LẠI Java chiều cao banner, không tin con số đang nhớ trong JS.
     *
     * Sinh ra vì một lỗ hổng có thật giữa hai bên, và lỗ này chỉ hở khi banner
     * bị ẩn rồi hiện lại ở CÙNG một chiều cao:
     *
     *   1. Vào game A, banner nạp xong cao 150. Java nhớ mBannerHeightPx = 150,
     *      báo lên, JS cũng nhớ 150. Hai bên khớp.
     *   2. Về menu chính. Menu gọi hideBanner(): JS tự hạ số nhớ về 0 ngay trong
     *      khung hình đó (xem hideBanner ở trên), Java cũng báo 0. Nhưng Java
     *      KHÔNG xoá mBannerHeightPx — nó vẫn giữ 150 để lần sau khỏi đo lại.
     *   3. Vào game B. showBanner() bên Java có mấy đường về sớm (SDK chưa init
     *      xong, view banner vừa bị dựng lại nên đang null), và mấy đường đó
     *      nhảy qua luôn câu "có số cũ thì báo lại ngay".
     *   4. Quảng cáo về sau 1-3 giây, onAdLoaded đo được h = 150. Java gác
     *      `if (h > 0 && h != mBannerHeightPx)` — mà nó đang nhớ đúng 150, nên
     *      coi như KHÔNG CÓ GÌ ĐỔI và không báo gì cả.
     *
     * Kết cục: banner nằm chình ình trên màn, còn JS vẫn tưởng chiều cao là 0
     * nên layer không chừa chỗ — đúng cái cảnh "banner đè lên UI". Và vì nó phụ
     * thuộc vào việc SDK còn sống hay không ở bước 3 nên lúc dính lúc không.
     *
     * Chỗ dedupe hỏng nằm bên Java, nhưng sửa bên đó thì phải ra APK mới, còn
     * máy đang cài bản cũ thì chịu. Sửa ở đây thì đẩy CDN là mọi bản đều khỏi:
     * Java vẫn LUÔN trả đúng số qua getBannerHeightPx() (nó tính
     * `isBannerVisible() ? mBannerHeightPx : 0`), lỗi chỉ là không ai hỏi.
     *
     * Đi qua _setBannerHeightPx nên vẫn giữ nguyên tính chất cũ: số không đổi
     * thì không ai bị đánh thức.
     */
    syncBannerHeight: function(){
        var px = this._callBannerJava("getBannerHeightPx", "()I");
        // null = cầu banner đứt (APK cũ chưa có hàm). Đừng ép về 0: làm thế là
        // tự tay hạ chiều cao đang đúng xuống 0 mỗi giây.
        if (px === null || px === undefined) return;
        this._setBannerHeightPx(px | 0);
    },

    /**
     * Chiều cao banner quy về ĐƠN VỊ THIẾT KẾ của scene đang mở (menu 1600x900,
     * game casual 900x1600). Đây là con số layer cần để chừa chỗ.
     *
     * Cố tình BỎ QUA hai dải đen letterbox: kể cả policy có sinh letterbox thì
     * banner nằm ở mép màn hình thật, tức phần nó ăn vào vùng thiết kế ít hơn
     * con số này. Bỏ qua = chừa hơi rộng, không bao giờ chừa thiếu. Chừa rộng thì
     * hơi trống một chút, chừa thiếu thì che mất nút — chọn hướng sai an toàn.
     */
    getBannerHeight: function(){
        var px = this.getBannerHeightPx();
        if (!px) return 0;
        var scale = (cc.view && cc.view.getScaleY) ? cc.view.getScaleY() : 1;
        if (!scale || scale <= 0) return 0;
        return px / scale;
    },

    /**
     * Java gọi vào đây mỗi lần chiều cao banner đổi (nạp xong, nạp hỏng, ẩn đi,
     * đo lại sau khi xoay máy). Đừng gọi tay.
     */
    onBannerHeightChanged: function(heightPx){
        cc.log("############################ JS: MyGameAds::onBannerHeightChanged " + heightPx);
        this._setBannerHeightPx(heightPx | 0);
    },

    /**
     * Nghe chiều cao banner đổi. Trả về chính `fn` để gỡ cho gọn.
     *
     * Layer PHẢI gỡ trong onExit. Không gỡ thì listener giữ tham chiếu tới node
     * đã bị hủy, và lần banner nạp xong tiếp theo sẽ chạm vào node chết.
     *
     * `fn` nhận ĐƠN VỊ THIẾT KẾ, cùng thứ `getBannerHeight()` trả về — KHÔNG phải
     * pixel. Xem chú thích trong `_setBannerHeightPx` để biết vì sao phải nhấn
     * mạnh chuyện này.
     */
    addBannerHeightListener: function(fn){
        if (!fn) return fn;
        if (!this._bannerHeightListeners) this._bannerHeightListeners = [];
        if (this._bannerHeightListeners.indexOf(fn) < 0)
            this._bannerHeightListeners.push(fn);
        return fn;
    },

    removeBannerHeightListener: function(fn){
        if (!this._bannerHeightListeners || !fn) return;
        var i = this._bannerHeightListeners.indexOf(fn);
        if (i >= 0) this._bannerHeightListeners.splice(i, 1);
    },

    _setBannerHeightPx: function(px){
        if (this._bannerHeightPx === px) return;
        this._bannerHeightPx = px;
        if (!this._bannerHeightListeners) return;
        // Báo cho listener bằng ĐƠN VỊ THIẾT KẾ, không phải `px`.
        //
        // Tên hàm là ...Px vì tham số vào là pixel, nhưng số đi RA phải cùng đơn
        // vị với `getBannerHeight()` — bởi `CasualAds.attachBanner` gọi listener
        // lần đầu bằng chính `getBannerHeight()`. Trước đây lần đầu là đơn vị
        // thiết kế còn lần sau là pixel, nên trên máy scaleY = 2 layer chừa 75 lúc
        // dựng màn rồi giật lên 150 khi quảng cáo về sau 1-3 giây: HUD tụt gấp đôi
        // mức cần, bàn cờ co thêm một nhịp thấy rõ. Hai đường vào, một đơn vị.
        //
        // Phải đọc lại qua getBannerHeight() chứ không chia sẵn: nó có nhánh chặn
        // scale 0 và cố ý bỏ qua letterbox, chép tay lại là lệch.
        var h = this.getBannerHeight();
        // Chạy trên bản chụp: listener hay tự gỡ mình ngay trong lượt gọi này,
        // sửa mảng đang lặp là nhảy mất phần tử kế tiếp.
        var list = this._bannerHeightListeners.slice();
        for (var i = 0; i < list.length; i++){
            try { list[i](h); }
            catch (e) { cc.log("bannerHeightListener error: " + e); }
        }
    }

});

MyGameAds.getInstance = function(){
    if (this.instance == null){
        this.instance = new MyGameAds();
    }
    return this.instance;
};

/* ------------------------------------------------------------------------- *
 * CHẾ ĐỘ TEST QUẢNG CÁO
 *
 * Bật cờ này thì KHÔNG có lượt gọi nào xuống mạng quảng cáo nữa. Mọi cửa chiếu
 * quảng cáo trả lời như thể vừa chiếu xong: bắn toast mô phỏng ("ADS SHOWED",
 * "ADS CLOSED", "REWARDED EARNED"...) rồi gọi lại đúng những listener mà quảng
 * cáo thật sẽ gọi, đúng thứ tự đó.
 *
 * Vì sao cần: quảng cáo có thưởng của mấy mạng này không tắt được bằng van
 * `firstFreePlays` bên Java — van đó chỉ chặn quảng cáo chèn. Đi test tay mà mỗi
 * lần chết lại dính một video 60-90 giây không bấm back ra được thì không test
 * nổi. (Nút tròn ▶▶| trong playable ad là nút nhảy sang cửa hàng, đừng bấm.)
 *
 * Hai cách bật:
 *
 *   1. Từ xa, không cần build lại: đặt "adsTestMode": true trong
 *      cloudflare/configs/<package>.json rồi `cd cloudflare && bash push-configs.sh`.
 *      KV nhất quán chậm, chờ khoảng một phút rồi mở lại app.
 *   2. Tại chỗ: sửa MyGameAds.TEST_MODE thành true rồi publish lại phần portal.
 *
 * Trường adsTestMode cố tình KHÔNG có cache (cacheKey null trong RemoteConfig.js):
 * mỗi lần mở app nó về false, nên một lần lỡ tay bật không thể nằm lại trên máy
 * người chơi thật sau khi đã gỡ cờ trên KV.
 * ------------------------------------------------------------------------- */

/** Ép bật tại chỗ. Phải là false trong mọi bản phát hành. */
MyGameAds.TEST_MODE = false;

/**
 * Độ trễ giả lập một lượt quảng cáo, tính bằng mili giây.
 *
 * Không đặt 0: bên gọi hay đóng popup ngay sau lượt gọi này, listener chạy trong
 * cùng khung hình sẽ đụng vào node vừa bị gỡ. Một nhịp ngắn cũng đủ để thấy hai
 * cái toast tách nhau, mà vẫn coi như tức thì khi đang test.
 */
MyGameAds.TEST_AD_DELAY_MS = 350;

MyGameAds.isTestMode = function(){
    if (MyGameAds.TEST_MODE) return true;
    // RemoteConfig nạp sau MyGameAds ở một số đường boot, nên phải dò chứ không
    // gọi thẳng — thiếu nó thì coi như tắt, không được ném lỗi.
    if (typeof JsonRemoteConfig === "undefined" || !JsonRemoteConfig.getInstance) return false;
    var cfg = JsonRemoteConfig.getInstance();
    return !!(cfg && cfg.getAdsTestMode && cfg.getAdsTestMode());
};

/** Thông báo mô phỏng: một dòng log để đọc bằng logcat, một toast để nhìn bằng mắt. */
MyGameAds._note = function(what){
    var msg = "[ADS TEST] " + what;
    cc.log(msg);
    if (typeof NativeUtils !== "undefined" && NativeUtils.showToast) {
        NativeUtils.showToast(msg);
    }
};

/* ------------------------------------------------------------------------- *
 * CẦU iOS (nhánh ios, P2 08/12/2026)
 *
 * Mọi lời gọi native trên iPhone đi vào lớp ObjC `AdsIOS`. Đường Android KHÔNG đổi:
 * mọi nhánh iOS ở file này đứng sau nhánh OS_ANDROID (else if) hoặc là `if
 * (MyGameAds._isIOS())` — trên Android luôn false. Luật cầu ObjC xem đầu
 * src/Utils/NativeUtils.js (số đi xuống thành NSNumber, bool thành BOOL, không
 * truyền undefined/null/object; lỗi là exception bắt được).
 *
 * AdsIOS gọi ngược ĐÚNG các tên Java đang gọi: MyGameAds.getInstance()
 * .onInterstitialAdClosed / onRewardedVideoClosed / onRewardedVideoRewarded /
 * onBannerHeightChanged(px), và JsonRemoteConfig.getInstance().onNetworkBack().
 * ------------------------------------------------------------------------- */
MyGameAds.IOS_CLASS = "AdsIOS";

MyGameAds._isIOS = function () {
    return !!(cc.sys.isNative && cc.sys.os === cc.sys.OS_IOS);
};

/**
 * Gọi AdsIOS.<selector> với 0-6 tham số; lỗi cầu / void / nil -> `fallback`.
 * Tách nhánh theo số tham số thay vì apply(): cầu cocos đọc `this` để lấy đối
 * tượng native, gọi kiểu apply sai `this` là hỏng mà không báo rõ.
 */
MyGameAds._ios = function (fallback, selector) {
    var c = MyGameAds.IOS_CLASS, a = Array.prototype.slice.call(arguments, 2), r;
    var R = jsb.reflection;
    try {
        switch (a.length) {
            case 0: r = R.callStaticMethod(c, selector); break;
            case 1: r = R.callStaticMethod(c, selector, a[0]); break;
            case 2: r = R.callStaticMethod(c, selector, a[0], a[1]); break;
            case 3: r = R.callStaticMethod(c, selector, a[0], a[1], a[2]); break;
            case 4: r = R.callStaticMethod(c, selector, a[0], a[1], a[2], a[3]); break;
            case 5: r = R.callStaticMethod(c, selector, a[0], a[1], a[2], a[3], a[4]); break;
            case 6: r = R.callStaticMethod(c, selector, a[0], a[1], a[2], a[3], a[4], a[5]); break;
            default:
                cc.log("MyGameAds._ios(" + selector + "): qua 6 tham so");
                return fallback;
        }
    } catch (e) {
        cc.log("MyGameAds._ios(" + selector + ") loi: " + e);
        return fallback;
    }
    return (r === undefined || r === null) ? fallback : r;
};

MyGameAds.AdsNetwork = {
    IronSourceAds: 0,
    UnityAds: 1,
    AdMob: 2
};

MyGameAds.AdsType = {
    Interstitial: 0,
    RewardedVideo: 1
};

// Mép nào của màn hình. Phải khớp từng trị số với BANNER_ANCHOR_* trong
// BaseAds.java — đây là giá trị đi qua jsb.reflection.
//
// Quy ước dùng trong app: menu ngang neo DƯỚI (hàng game cuộn ngang, mép dưới là
// chỗ trống nhất), game casual dọc neo TRÊN (mép dưới màn dọc là nơi ngón tay
// đặt và cũng là chỗ mọi game để nút, che vào đó là chặn tay người chơi).
MyGameAds.BannerAnchor = {
    Bottom: 0,
    Top: 1
};

// Mã loại quảng cáo mà showGameAds vừa chiếu. Phải khớp từng trị số với ba hằng
// GAME_AD_* trong MyGameAds.java — đây là giá trị đi qua jsb.reflection, đổi một bên
// mà quên bên kia thì listener đóng nằm sai ô và không test nào bắt được.
MyGameAds.GameAd = {
    None: 0,
    Interstitial: 1,
    RewardedVideo: 2
};
/* ------------------------------------------------------------------------- *
 * PREMIUM iOS (IAP StoreKit 2, nhánh ios 07/12/2026)
 *
 * Gói Premium bỏ interstitial (kể cả "game ad" rewarded ép xem của showGameAds)
 * VÀ banner; rewarded người chơi tự bấm để lấy thưởng (showRewardedForReward)
 * giữ nguyên. Lõi nằm ở native: premium/RGPremiumStore.swift (StoreKit 2) +
 * AdsIOS.mm (chặn interstitial, ẩn / dựng lại banner) — kể cả màn giả lập ObjC.
 * Bên JS chỉ chặn thêm ở 4 cửa quảng cáo chèn (để chế độ test cũng bị chặn) và
 * cho UI màn mua gọi qua IOSPremium. Android: mọi hàm ở đây là no-op / false.
 *
 * Kết quả async: native gọi IOSPremium._onNative(event, data), event là
 * "state" | "products" | "purchase" | "restore" | "manage". data.message là câu
 * tiếng Anh hiện thẳng cho người dùng (rỗng khi người dùng tự huỷ).
 * ------------------------------------------------------------------------- */
MyGameAds._iosPremium = function (where) {
    if (!MyGameAds._isIOS()) return false;
    if (typeof IOSPremium === "undefined" || !IOSPremium.isPremium()) return false;
    if (where) cc.log("MyGameAds." + where + ": PREMIUM -> khong chieu");
    return true;
};

var IOSPremium = {
    PLANS: ["weekly", "monthly", "yearly"],
    _premium: null,            // null = chưa hỏi native
    _state: null,
    _listeners: [],
    _pending: { products: [], purchase: [], restore: [], manage: [] },

    _call: function (fallback, selector, arg) {
        if (!MyGameAds._isIOS()) return fallback;
        try {
            var r = (arg === undefined)
                ? jsb.reflection.callStaticMethod("NativeUtilsIOS", selector)
                : jsb.reflection.callStaticMethod("NativeUtilsIOS", selector, "" + arg);
            return (r === undefined || r === null) ? fallback : r;
        } catch (e) {
            cc.log("IOSPremium." + selector + " loi: " + e);
            return fallback;
        }
    },

    /** Máy có bán Premium không (iOS 15+). Android / web: false. */
    isSupported: function () { return this._call(false, "isPremiumSupported") === true; },

    /** Đang hưởng Premium (đã tính cả grace period). Android / web: false. */
    isPremium: function () {
        if (!MyGameAds._isIOS()) return false;
        if (this._premium === null) this._premium = this._call(false, "isPremium") === true;
        return this._premium;
    },

    /** {premium, plan, productId, expiresMs, inGrace, isTrial, willRenew, checked, supported} */
    getState: function () {
        if (!this._state) {
            try { this._state = JSON.parse(this._call("{}", "getPremiumState")); } catch (e) { this._state = {}; }
        }
        return this._state;
    },

    /** Chế độ thử "giả user thường" (native chỉ nhận ở Simulator / TestFlight). */
    isTestEnv: function () { return this._call(false, "isPremiumTestEnv") === true; },
    setDebugAllowed: function (on) { this._call(null, "setPremiumDebugAllowed:", on ? "1" : "0"); },
    setDebugFree: function (on) { this._call(null, "setPremiumDebugFree:", on ? "1" : "0"); },
    isDebugFree: function () { this._state = null; return !!this.getState().debugFree; },

    /** Tiền tố mã sản phẩm từ config (rỗng = mặc định "<bundle>.premium."). */
    setProductPrefix: function (prefix) { this._call(null, "setPremiumProductPrefix:", prefix || ""); },

    /** cb({status: "ok"|..., products: [{plan, productId, title, price, priceValue, currency,
     *  period, hasTrial, trialPeriod, trialDays}], message}). Giá là chuỗi bản địa hoá của App Store. */
    getProducts: function (cb) { this._ask("products", "getPremiumProducts", undefined, cb); },

    /** plan: "weekly" | "monthly" | "yearly". cb({status: success|cancelled|pending|failed|network|
     *  not_allowed|unavailable|busy, message, plan, state}). */
    purchase: function (plan, cb) { this._ask("purchase", "purchasePremium:", plan, cb); },

    /** cb({status: restored|nothing|cancelled|network|failed, message, state}). */
    restore: function (cb) { this._ask("restore", "restorePremium", undefined, cb); },

    openManageSubscriptions: function (cb) { this._ask("manage", "openManageSubscriptions", undefined, cb); },

    /** Số interstitial đã chiếu (mọi game + màn giả lập, cả mô phỏng test) kể từ lần reset trước. */
    getInterstitialCount: function () { return this._call(0, "getPremiumInterstitialCount") | 0; },
    resetInterstitialCount: function () { this._call(null, "resetPremiumInterstitialCount"); },

    /** fn(state) mỗi lần quyền Premium / gói đổi (mua, hết hạn, hoàn tiền, restore). */
    addListener: function (fn) { if (fn && this._listeners.indexOf(fn) < 0) this._listeners.push(fn); },
    removeListener: function (fn) {
        var i = this._listeners.indexOf(fn);
        if (i >= 0) this._listeners.splice(i, 1);
    },

    _ask: function (event, selector, arg, cb) {
        if (!MyGameAds._isIOS()) {
            if (cb) setTimeout(function () { cb({ status: "unavailable", message: "" }); }, 0);
            return;
        }
        this._pending[event].push(cb || null);
        this._call(null, selector, arg);
    },

    _onNative: function (event, data) {
        data = data || {};
        cc.log("IOSPremium._onNative(" + event + "): " + JSON.stringify(data));
        var st = (event === "state") ? data : data.state;
        if (st && typeof st.premium === "boolean") {
            var was = this._premium;
            this._premium = st.premium;
            this._state = st;
            if (event === "state" || was !== st.premium) {
                var ls = this._listeners.slice();
                for (var i = 0; i < ls.length; i++) {
                    try { ls[i](st); } catch (e) { cc.log("IOSPremium listener loi: " + e); }
                }
            }
        }
        if (event === "state") return;
        var q = this._pending[event] || [];
        var cb = q.length ? q.shift() : null;
        if (cb) {
            try { cb(data); } catch (e2) { cc.log("IOSPremium cb loi: " + e2); }
        } else if (data.message && (event === "purchase" || event === "restore") &&
                   typeof NativeUtils !== "undefined" && NativeUtils.showToast) {
            // Chưa có màn mua (mockup chờ duyệt) -> ai gọi không kèm cb thì vẫn thấy thông báo.
            NativeUtils.showToast(data.message);
        }
    }
};
