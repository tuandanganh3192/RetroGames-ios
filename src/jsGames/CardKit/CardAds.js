/**
 * CardKit — CardAds.js — vỏ mỏng bọc CasualAds cho đúng bốn nhịp của nhóm bài.
 *
 * Không viết lại logic quảng cáo nào cả: CasualAds đã giữ toàn bộ phần khó
 * (van tần suất bên Java, đồng hồ canh callback không về, dựng lại ngữ cảnh GL
 * sau khi app quay lại tiền cảnh). File này chỉ đặt TÊN cho bốn chỗ được phép
 * chiếu, để sau này soát "game bài chiếu ở đâu" bằng cách grep CardAds chứ
 * không phải đọc lại tám game.
 *
 * ── BỐN NHỊP, VÀ BA ĐIỀU CẤM ────────────────────────────────────────────
 *
 *  1. Mở game từ lưới       — interstitial, đã có sẵn ở GUIs.launchJSGame.
 *  2. Tap NEW GAME/PLAY AGAIN sau khi ván kết thúc — interstitial, onReplayTap.
 *  3. Qua màn (TriPeaks)    — interstitial, SAU KHI bảng tổng kết đóng.
 *  4. +3 lá / undo / hint   — rewarded, reward().
 *
 * CẤM:
 *  • Không chiếu GIỮA ván. Gin một ván 3-5 phút, Spades 13 nước. Cắt ngang là
 *    mất NGƯỜI CHƠI, không phải mất một lượt hiển thị.
 *  • Không chiếu đè lên bảng tổng kết (task #448). Đợi bảng đóng đã.
 *  • Banner cỡ nhỏ 320x50, CHỈ trong ván, không ở sảnh (#333, #334). Và layout
 *    phải TỤT XUỐNG theo chiều cao banner chứ không để banner đè (#473).
 */

var CardAds = {

    /**
     * Người chơi bấm chơi lại sau khi ván đã kết thúc.
     *
     * Chiếu ở CÚ TAP chứ không phải ở lúc VÁN KẾT THÚC — luật đã chốt của dự án
     * (#441, #445, #446). Lý do: lúc vừa thua người chơi còn đang nhìn kết quả,
     * quảng cáo nhảy ra lúc đó bị đọc là "game phạt mình vì thua". Ở cú tap thì
     * họ đã quyết định chơi tiếp, tức là đã sẵn sàng đợi.
     */
    onReplayTap: function (cb) {
        CasualAds.showThen('card_replay', cb);
    },

    /** Qua màn. CHỈ gọi sau khi bảng tổng kết đã đóng hẳn. */
    onLevelDone: function (cb) {
        CasualAds.showThen('card_level_done', cb);
    },

    /**
     * Rewarded. `kind` đi thẳng vào tên sự kiện analytics nên phải là chuỗi cố
     * định, không ghép từ dữ liệu người chơi.
     *
     * cb(true) = xem xong, được thưởng. cb(false) = không có hàng / bỏ giữa
     * chừng. Game PHẢI xử lý nhánh false; bản đầu của mấy game casual coi như
     * luôn thành công nên hết hàng là người chơi bấm WATCH mà không thấy gì.
     */
    reward: function (kind, cb) {
        // Bản đầu gọi CasualAds.gameOver(null, ...) — `layer` null nên nó đi
        // thẳng nhánh "hết ván": chiếu một interstitial rồi gọi cb(false) LUÔN.
        // Không nút rewarded nào của nhóm bài từng trả thưởng (soi BlueStacks
        // 11/09: HUỶ DROP của Tonk hiện "NO AD AVAILABLE" dù quảng cáo đã chiếu).
        // Đi thẳng vào rewarded như `_playRevive`, chỉ bỏ cờ một-lần-mỗi-ván.
        var ads = MyGameAds.getInstance();
        if (!ads.isRewardedForRewardReady()) { if (cb) cb(false); return; }

        var rewarded = false, settled = false, timeoutId = null;
        // Chốt đúng một lần; `onClosed` bắn cả khi tua ra sớm nên phải xem
        // `rewarded`. Hai nhánh đều lùi qua afterAd cho ngữ cảnh GL kịp dựng lại.
        var settle = function () {
            if (settled) return;
            settled = true;
            if (timeoutId) clearTimeout(timeoutId);
            Analytics.logEvent(rewarded ? 'card_reward_done' : 'card_reward_skipped', kind);
            if (rewarded) CardProfile.missionNote('video');   // nhiệm vụ "xem N video" (15/09)
            CasualAds.afterAd(function () { if (cb) cb(rewarded); });
        };
        timeoutId = setTimeout(function () {
            cc.log('CardAds: qua han cho rewarded ' + kind);
            settle();
        }, CasualAds.AD_FALLBACK_TIMEOUT);

        Analytics.logEvent('card_reward_watch', kind);
        var shown = ads.showRewardedForReward(function () { rewarded = true; }, settle);
        // Kho trống đúng khe giữa lúc hỏi và lúc chiếu: không có sự kiện đóng nào tới.
        if (!shown) settle();
    },

    /**
     * Banner trong ván.
     *
     * NEO DƯỚI cho hai game khung dọc (Klondike, TriPeaks) và NEO TRÊN cho các
     * game khung ngang. Không phải tuỳ tiện:
     *   • Khung dọc bài: mép TRÊN là nơi đặt bốn ô nền (foundation) và HUD điểm
     *     — đè vào đó là che đúng thứ người chơi nhìn nhiều nhất. Mép dưới của
     *     Klondike/TriPeaks là dải nọc/bãi thải, đẩy nó lên được.
     *   • Khung ngang bài: mép dưới LÀ tay bài của người chơi, ngón tay đặt ở
     *     đó suốt ván. Banner ở đó vừa che bài vừa hứng cú chạm nhầm — mà click
     *     rác làm tụt chất lượng traffic của cả app.
     */
    attachBanner: function (layer, placement, onHeight, portrait) {
        var anchor = portrait ? MyGameAds.BannerAnchor.Bottom : MyGameAds.BannerAnchor.Top;
        CasualAds.attachBanner(layer, placement || 'Cards', onHeight, anchor);
    },

    /**
     * Rời ván. PHẢI tự gọi `hideBanner()`, không được trông vào CasualAds.
     *
     * `CasualAds.detachBanner` chỉ gỡ listener chiều cao và cái nhịp đập mỗi
     * giây — nó KHÔNG hạ banner. Với game casual thế là đủ, vì rời game casual
     * là về `GuiRetroGames`, mà `GuiRetroGames.onEnter` gọi `hideBanner()` ngay
     * dòng đầu. Nhóm bài đi đường khác: ván -> sảnh là `_swap` bên trong CÙNG
     * một scene, không hề đi qua GuiRetroGames, nên không ai hạ banner cả —
     * banner đứng nguyên đè lên sảnh (che dòng 0/600 STARS và dòng phiên bản).
     *
     * Hạ ở đây chứ không sửa CasualAds: CasualAds là của 21 game casual đang
     * ĐÓNG BĂNG, đổi hành vi chung của nó để chữa một lỗi của nhóm bài là đổi
     * nhầm chỗ.
     */
    detachBanner: function (layer) {
        CasualAds.detachBanner(layer);
        MyGameAds.getInstance().hideBanner();
    },

    bannerHeight: function () { return CasualAds.bannerHeight(); }
};
