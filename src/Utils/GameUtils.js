var GameUtils = {};

GameUtils.DATE_PUBLISH = new Date(2026, 11, 17, 0, 0, 0, 0); // 17-12-2026 (thang dem tu 0). Retro Console iOS 1.2 (anh 17/12: tu 17/12, 21 ngay; 1.1 la 11/12):
// moc = ngay build gui duyet -> trong DATE_REVIEW ngay, config chua ve kip (may cai moi) thi isReviewOffline() = true -> Thu vien,
// khong lo portal cho reviewer. Ban lite 1.0 khong ghi DATE_INSTALLED nen user len 1.1 khong bi tinh "nguoi dung cu".
GameUtils.DATE_REVIEW = 21; //days (RC 1.2, anh 17/12)

// Bật/tắt nhánh "người dùng cũ" trong isUserPlayedOldVersion(). ĐANG BẬT.
//
// Bản cũ tắt bằng cách nhét `return false;` lên đầu hàm, phần thân thành mã chết mà nhìn
// qua vẫn tưởng đang chạy. Tách ra thành cờ để đọc phát biết ngay là đang bật hay tắt.
//
// Điều kiện để cờ này có nghĩa: DATE_PUBLISH phải đúng ngày phát hành của bản build đó.
// Suốt thời gian mốc còn là 17-7-2022 thì cờ vô dụng — mọi máy cài app đều có
// dateInstalled lớn hơn mốc nên hàm luôn trả false, vì thế nó bị để tắt.
//
// Bật lại ngày 06/09/2026 cùng lúc dời DATE_PUBLISH sang 06-9-2026, cho bản 2.0 lên
// store: đây là bản UPDATE của app đang sống, không phải app mới. Không bật thì người
// đang chơi hằng ngày hễ máy tự update là rơi vào rào review (reviewVersion = 2) và mất
// sạch 288 game emulator cho tới khi mình tự tay hạ cờ review. Bật lên thì dateInstalled
// của họ (2023/2024/2025) <= mốc 06-9-2026 -> đi thẳng vào GuiStart, không hỏi
// isReview(); còn máy người duyệt Google và user cài mới đều có dateInstalled lớn hơn
// mốc nên vẫn vào rào review như cũ.
//
// LẦN PHÁT HÀNH SAU: dời DATE_PUBLISH sang ngày phát hành mới, nếu không thì người cài
// giữa hai lần phát hành cũng bị tính là "người dùng cũ".
GameUtils.ENABLE_PLAYED_OLD_VERSION_CHECK = true;

// Số PHÚT chờ trước khi mở khoá danh sách "retrogames" khi CHƯA lấy được remote config
// `showRetroGamesTimeDelay` — mất mạng, hoặc máy vừa cài nên chưa có cache. Lấy được
// config rồi thì giá trị trên KV thắng.
//
// Anh chốt 06/09/2026: 60 phút. Fail-closed — máy không đọc nổi config thì giấu 288 game
// emulator đúng một tiếng, chứ không mở toang ngay lúc mở app.
//
// "RetroGames" = 288 game máy cũ chạy bằng emulator (NES/SNES/GBA/Genesis/PS1), phân
// biệt với Casual games — mấy game nhỏ viết bằng JS chạy thẳng trong cocos. Rào này khoá
// đúng nhóm retrogames, Casual games không bị ảnh hưởng.
//
// Tên đã qua hai đời: DEFAULT_NES_GAMES_TIME_DELAY (hồi app chỉ có mỗi hệ NES) rồi
// DEFAULT_ALL_GAMES_TIME_DELAY ("all games" nghe như gồm cả Casual games — sai).
GameUtils.DEFAULT_RETRO_GAMES_TIME_DELAY = 60;

// Số NGÀY (tính từ lúc cài, DATE_INSTALLED_KEY) phải chờ mới hiện tab CARDS, dùng khi CHƯA lấy
// được remote config `cardsTabDelayDays` (mất mạng / máy vừa cài chưa có cache). Lấy được config
// thì giá trị KV thắng và được cache lại, lần sau mất mạng vẫn dùng giá trị remote gần nhất.
// Chỉ áp cho bản app có game chủ là game casual, hoặc bản app không có danh sách mở sẵn (phải bấm
// SEARCH như app retro) - xem GuiRetroGames.cardsTabGated (anh 03/12/2026: mặc định 2 ngày).
// 0 = không chờ.
GameUtils.DEFAULT_CARDS_TAB_DELAY_DAYS = 2;

// 11/12/2026 (anh): tab nào cũng có delay riêng như tab CARDS - số NGÀY từ lúc cài mới hiện tab CASUAL
// (`casualTabDelayDays`) và các tab hệ máy retro NES/SNES/GBA/GENESIS/PS1 (`retroTabDelayDays`). Khác hẳn
// `showRetroGamesTimeDelay` (PHÚT, mốc mở đủ dải tab). Mặc định 0 = không chờ (như cũ); tab chứa game chủ
// không bao giờ bị giấu - xem GuiRetroGames.tabLocked.
GameUtils.DEFAULT_CASUAL_TAB_DELAY_DAYS = 0;
GameUtils.DEFAULT_RETRO_TAB_DELAY_DAYS = 0;

// DEFAULT_ADS_NETWORK / DEFAULT_ADS_TYPE từng nằm ở đây, đọc thẳng
// MyGameAds.AdsNetwork lúc nạp file. Không giữ được nữa: GameUtils thuộc tầng
// bootstrap (trong APK) còn MyGameAds đã dời sang tầng CDN, nên lúc GameUtils
// nạp thì MyGameAds chưa tồn tại -> ReferenceError ngay dòng đầu. Hai hằng số
// đó chỉ có một người dùng là JsonRemoteConfig.FIELDS, mà file ấy cũng ở tầng
// CDN cùng MyGameAds, nên chúng đã chuyển hẳn về sống cạnh nơi dùng.

// Số lần chạm ô game trước khi bật quảng cáo, dùng khi chưa có remote config
// `numberPressToShowAds`. Hạ 20 -> 3 ngày 06/09/2026 cho khớp giá trị đang chạy trên KV;
// để 20 thì máy chưa lấy được config gần như không bao giờ ăn quảng cáo.
GameUtils.DEFAULT_NUMBER_PRESS_TO_SHOW_ADS = 3;

// Trang privacy tự host trên Cloudflare Pages (thư mục nguồn:
// cloudflare/site/nes.snes.gba.fcemulator.classic/). Bản WordPress cũ đã lỗi thời.
// Cùng tên miền này khai làm developer website ở Play để bot lần ra /app-ads.txt.
// KHÔNG có đuôi .html: Cloudflare Pages tự 308 từ /privacy.html sang /privacy,
// dùng thẳng địa chỉ đích cho đỡ một chặng nhảy.
GameUtils.PRIVACY_POLICY_URL = "https://joybit-studio.pages.dev/privacy";   // app Retro Console (anh 09/12)

// Số lần mở game ĐẦU TIÊN sau khi cài được miễn quảng cáo. Chỉ là mặc định — giá trị
// thật lấy từ remote config `firstFreePlays`, xem JsonRemoteConfig.getFirstFreePlays().
// Bộ đếm lượt chơi và phép so nằm bên MyGameAds.java, không phải trong JS.
//
// Trước đây hằng số này là 0, khiến nhánh miễn phí trong checkShowAd không bao giờ chạy
// (`0 < 0` luôn sai): người vừa cài xong, mở game đầu tiên trong đời đã ăn quảng cáo.
// Để 1 = chỉ đúng ván đầu tiên miễn phí, từ ván thứ hai trở đi tính quảng cáo.
GameUtils.DEFAULT_FIRST_FREE_PLAYS = 1;

// Khoảng cách tối thiểu (giây) giữa hai quảng cáo từ màn danh sách game. Mặc định;
// giá trị thật lấy từ remote config `minAdIntervalSeconds`.
GameUtils.DEFAULT_MIN_AD_INTERVAL_SECONDS = 60;

GameUtils.NUMBER_PLAY_REQUIRED_BEFORE_SHOW_REAL_ICON = 0;

GameUtils.ENABLE_RATE_APP = true;
GameUtils.ENABLE_REMOVE_ADS = false;

GameUtils.DEFAULT_REQUIRE_INTERNET_TO_PLAY = false;

GameUtils.isReview = function () {
    var reviewVersion = JsonRemoteConfig.getInstance().getReviewVersion();
    if (reviewVersion != null) {
        return (reviewVersion === NativeUtils.getVersionCode());
    }
    //Using default review
    return GameUtils.isReviewOffline();
};

GameUtils.isReviewOffline = function () {
    if (Date.now() - GameUtils.DATE_PUBLISH.getTime() >= GameUtils.DATE_REVIEW * 24 * 60 * 60 * 1000) {
        return false;
    }
    return true;
};

GameUtils.setupDateInstalled = function () {
    var dateInstalled = CacheUtils.getNumberFromKey(CacheKey.DATE_INSTALLED_KEY, 0);
    if (dateInstalled === 0) { //not saved
        dateInstalled = Date.now();
        CacheUtils.setNumberFromKey(CacheKey.DATE_INSTALLED_KEY, dateInstalled);
    }
    cc.log("### dateInstalled = " + new Date(dateInstalled));
};

/**
 * Người dùng đã chơi bản CŨ: máy này cài app từ trước lần phát hành gần nhất.
 *
 * Đây là lối đi tắt đặt ở ngay đầu GuiSplash, mục đích DUY NHẤT là để nhóm người này
 * KHÔNG bị các rào phía sau chặn lại khi mình sửa remote config. Họ đã chơi game thật
 * từ lâu rồi; bật chế độ review hay kéo dài showRetroGamesTimeDelay cho bản mới mà quật
 * luôn cả họ thì hoá ra tự tay giấu mất game của những người đang chơi hằng ngày —
 * trong khi mấy rào đó chỉ sinh ra để đối phó với người review, tức máy vừa cài lần đầu.
 *
 * Nói cách khác: rào 2/3/4 lọc theo "máy mới tinh", còn hàm này khẳng định "máy này
 * không mới" nên cho qua thẳng.
 *
 * Tên cũ là isOldVersion(), dễ hiểu nhầm thành "app đang chạy bản cũ, cần cập nhật" —
 * việc đó là của forceUpdate, hoàn toàn khác.
 */
GameUtils.isUserPlayedOldVersion = function () {
    if (!GameUtils.ENABLE_PLAYED_OLD_VERSION_CHECK) return false;

    var dateInstalled = CacheUtils.getNumberFromKey(CacheKey.DATE_INSTALLED_KEY, 0);
    var result = (dateInstalled <= GameUtils.DATE_PUBLISH.getTime()); // cài trước lần phát hành mới nhất => đã chơi bản cũ
    cc.log("GameUtils.isUserPlayedOldVersion = " + result);
    return result;
};

/**
 * Chỉ KIỂM TRA, không ghi gì. Bản cũ ghi luôn mốc thời gian ngay trong hàm này, mà giữa lúc
 * kiểm tra và lúc popup thật sự hiện còn một bước tải ảnh banner qua mạng — tải hỏng là mất
 * trắng suất chiếu của cả tiếng đó. Việc ghi mốc dời sang markNewGameShown().
 */
GameUtils.canShowNewGame = function (gameData) {
    // Phiên một game không bao giờ về menu: popup này chỉ bật lên đè splash rồi nằm chết trong scene menu.
    if (GameUtils.SINGLE_MAIN_GAME) return false;
    var lastTimeShowNewGame = CacheUtils.getNumberFromKey(CacheKey.LAST_TIME_SHOW_NEW_GAME_KEY, 0);
    var now = Date.now() / 1000;
    var timeCondition = now - lastTimeShowNewGame >= 60 * 60; // only show maximum 1 TIMES per HOUR
    var userCountry = Geolocation.getInstance().getCountryCode().toLowerCase();
    var newGameCountry = (gameData["countryCode"] ? gameData["countryCode"] : "").toLowerCase();
    var countryCondition = (newGameCountry === "") || (newGameCountry === userCountry);
    cc.log("countryCondition = " + countryCondition + ", timeCondition = " + timeCondition);
    return (countryCondition && timeCondition);
};

/** Đánh dấu đã chiếu, gọi đúng lúc popup được đưa lên màn hình. */
GameUtils.markNewGameShown = function () {
    CacheUtils.setNumberFromKey(CacheKey.LAST_TIME_SHOW_NEW_GAME_KEY, Date.now() / 1000);
};

// Trước đây tách hai nhánh: review offline trả DEFAULT_RETRO_GAMES_TIME_DELAY (hồi đó là
// 0,5 phút), còn lại trả 0. Nhánh review đã chết từ lâu — isReviewOffline() chỉ đúng trong
// 7 ngày kể từ DATE_PUBLISH (17-7-2022) — nên thực tế hàm luôn trả 0. Nay gộp làm một:
// mọi máy chưa lấy được config đều chờ đủ DEFAULT_RETRO_GAMES_TIME_DELAY phút.
// 08/12 (anh): lần cài đầu (máy chưa từng có config) menu chờ config KV tối đa chừng này giây rồi mới dựng lưới.
// Không chờ thì lưới dựng bằng mặc định (delay 60 phút = lưới pixel), 1-2 s sau config về là nhảy sang nút SEARCH.
// Quá hạn mà chưa có config (mất mạng) thì dựng bằng mặc định như cũ — vẫn an toàn cho máy review.
GameUtils.FIRST_CONFIG_WAIT_MS = 4000;

GameUtils.getDefaultRetroGamesTimeDelay = function () {
    return GameUtils.DEFAULT_RETRO_GAMES_TIME_DELAY;
};

// 06/10/2026 (anh: "làm 1 phiên bản dọc, chỉ phần portal"): bản app này dựng menu theo
// chiều DỌC. Chỉ portal đổi chiều — game nào vẫn chạy đúng chiều của nó (game ngang quay
// ngang lúc mở, thoát ra quay dọc lại; game dọc giữ nguyên). Mọi chỗ đổi chiều/độ phân
// giải của menu đều hỏi cờ này: setupDesignResolution, backToMainScene, và bên portal là
// runJSGameScene / returnToMenuPose / GuiStart (GUIs.js) cùng GUIsPortrait.js.
// AppActivity khai `portrait` trong AndroidManifest.xml cho khớp — sửa một bên là phải
// sửa bên kia.
GameUtils.PORTRAIT_PORTAL = true;

// 29/10/2026 (anh: game chủ "chỉ định nghĩa ở code, ko cần cho trong config remote"): game chủ
// của bản app = `scene` của một mục trong CasualGameList (GameList.js). Lần mở app ĐẦU TIÊN
// vào thẳng game này, thoát game ra là menu vừa dựng (review hay không vẫn như cũ); các lần
// sau mở như app thường. "" = bản app không có game chủ. Bản app khác đổi đúng dòng này.
GameUtils.MAIN_GAME_SCENE = "";

// 11/12/2026 (anh): phiên này chạy kiểu "app chỉ có một game" - sau splash vào thẳng game chủ, không qua menu;
// thoát game chủ (backToMainScene) là thoát app chứ không về menu. GuiSplash.enterApp bật cờ khi
// shouldOpenMainGameOnly() đúng; hạ lại nếu không mở nổi game chủ (rơi về menu như app thường).
GameUtils.SINGLE_MAIN_GAME = false;

/**
 * Bản app có game chủ, KHÔNG phải người dùng cũ (oldUser: isUserPlayedOldVersion - người dùng cũ luôn vào menu,
 * cả Android lẫn iOS, không xét gì thêm; anh 11/12), và một trong hai điều kiện (anh 11/12/2026):
 *  - bản iOS đang trong cửa sổ review offline (isReviewOffline: chưa quá DATE_REVIEW ngày kể từ DATE_PUBLISH).
 *    Lúc review bản Android vẫn mở màn review (lưới pixel / tab review, game chủ ô đầu - mainGameFirst);
 *    riêng iOS trong cửa sổ này bỏ luôn màn đó, vào thẳng game chủ;
 *  - remote `alwaysOpenMainGame` bật trên KV - CHỈ xét khi đang đi nhánh review (`inReview`: GuiSplash.enterApp
 *    dựng màn review = không phải người dùng cũ và isReview(), tức reviewVersion trên KV khớp versionCode, hoặc
 *    KV chưa đặt reviewVersion mà còn trong cửa sổ review offline). Hết review thì cờ không có tác dụng (anh 11/12).
 */
GameUtils.shouldOpenMainGameOnly = function (inReview, oldUser) {
    if (!GameUtils.MAIN_GAME_SCENE || oldUser) return false;
    if (cc.sys.os === cc.sys.OS_IOS && GameUtils.isReviewOffline()) return true;
    if (!inReview) return false;
    var cfg = JsonRemoteConfig.getInstance();
    return !!(cfg.getAlwaysOpenMainGame && cfg.getAlwaysOpenMainGame());
};

/**
 * Game có được hiện nút rời game (nút BACK / HOME ở sảnh dẫn tới backToMainScene) không. false = phiên một game
 * trên iOS: Apple không cho app tự thoát nên rời game chỉ mở lại chính game đó - ẩn hẳn nút cho khỏi vô nghĩa
 * (anh 11/12/2026). Android giữ nút: rời game = thoát app. Mỗi game hỏi hàm này lúc dựng nút; cả phiên không đổi.
 */
GameUtils.canLeaveGame = function () {
    return !(GameUtils.SINGLE_MAIN_GAME && cc.sys.os === cc.sys.OS_IOS);
};

/**
 * Thoát game chủ khi phiên chạy kiểu một game (SINGLE_MAIN_GAME). Android: thoát app (cc.director.end ->
 * Cocos2dxHelper.terminateProcess). iOS: Apple không cho app tự thoát (bị từ chối lúc duyệt) nên mở lại game
 * chủ từ đầu - vẫn không bao giờ thấy menu. Trả false khi không làm được gì (để backToMainScene về menu như cũ).
 */
GameUtils.leaveSingleMainGame = function () {
    if (cc.sys.os !== cc.sys.OS_IOS) {
        cc.log("GameUtils: thoat game chu (ban mot game) -> thoat app");
        cc.director.end();
        return true;
    }
    var menu = gv.jsGameReturnMenu;
    if (!menu || !menu.runJSGameScene) return false;
    cc.log("GameUtils: thoat game chu (ban mot game, iOS) -> mo lai game chu");
    menu.runJSGameScene(GameUtils.MAIN_GAME_SCENE);
    return true;
};

GameUtils.setupDesignResolution = function () {
    var frameSize = cc.view.getFrameSize();
    var ratio = frameSize.width / frameSize.height;
    if (GameUtils.PORTRAIT_PORTAL) {
        // Khung dọc 1080 ngang, chiều cao co giãn theo máy (1920 ở 16:9, ~2400 ở 20:9):
        // menu dọc là lưới cuộn nên ăn hết bề cao thừa, còn bề ngang thì cố định để
        // lưới 3 cột không đổi cỡ giữa các máy. Khung còn NGANG (quay chưa kịp, cửa sổ
        // chia đôi) thì SHOW_ALL: viền đen hai bên nhưng không méo, không mất nút.
        if (frameSize.height >= frameSize.width)
            cc.view.setDesignResolutionSize(1080, 1920, cc.ResolutionPolicy.FIXED_WIDTH);
        else
            cc.view.setDesignResolutionSize(1080, 1920, cc.ResolutionPolicy.SHOW_ALL);
        return;
    }
    if (ratio >= 1.8)
        cc.view.setDesignResolutionSize(1920, 1080, cc.ResolutionPolicy.FIXED_HEIGHT);
    else
        cc.view.setDesignResolutionSize(1920, 1080, cc.ResolutionPolicy.FIXED_WIDTH);
};

/**
 * Quay máy rồi CHỜ khung hình đổi chiều thật sự mới gọi cb.
 *
 * setRequestedOrientation trả về ngay, nhưng surface GL chỉ đổi kích thước ở
 * frame sau đó vài nhịp. Ai đọc cc.winSize / getFrameSize ngay sau lời gọi sẽ
 * nhận số đo của chiều CŨ và dựng cả màn chơi theo khung sai — không sập, chỉ
 * lệch, nên rất khó truy. Vì thế mọi thứ phụ thuộc kích thước phải nằm trong cb.
 *
 * Đã đúng chiều rồi thì cb chạy đồng bộ luôn, không delay — nhánh này là đường
 * đi của 11 game ngang và của mọi lần thoát về menu, không được chậm thêm.
 */
GameUtils.setOrientation = function (portrait, cb) {
    var fs = cc.view.getFrameSize();
    if ((fs.height > fs.width) === !!portrait) {
        cb();
        return;
    }

    // Desktop/simulator: changeOrientation là no-op, khung KHÔNG bao giờ đổi. Chờ
    // chỉ tổ đen màn, gọi cb ngay để runJSGameScene hạ về khung ngang cho lẹ.
    var canRotate = cc.sys.isNative &&
        (cc.sys.os === cc.sys.OS_ANDROID || cc.sys.os === cc.sys.OS_IOS);
    if (!canRotate) {
        cb();
        return;
    }

    var want = !!portrait;
    var done = false;
    // Chỉ gọi cb khi khung THẬT SỰ đã đúng chiều (getFrameSize được cocos cập nhật
    // qua onSurfaceChanged khi surface resize). Bọc để không gọi cb hai lần.
    var settle = function () {
        if (done) return;
        var now = cc.view.getFrameSize();
        if ((now.height > now.width) === want) { done = true; cb(); }
    };

    // Tín hiệu CHÍNH: Java báo khi view đã bố trí lại xong chiều mới. Không đoán
    // mốc — máy quay xong lúc nào thì dựng game lúc đó, kể cả emulator chậm 5–7s.
    NativeUtils.changeOrientation(want, settle);

    // Lưới an toàn: phòng bản Java cũ chưa có onOrientationSettled, hoặc callback
    // rơi mất. Poll tới 12s. Máy quay thật thì settle() xong trước, poll dừng theo
    // cờ done. Hết 12s mà vẫn chưa quay (máy khoá xoay) thì gọi cb để khỏi treo —
    // runJSGameScene sẽ tự hạ về khung ngang.
    var tries = 0;
    var tick = function () {
        if (done) return;
        settle();
        if (done) return;
        if (tries >= 240) { done = true; cb(); return; }
        tries++;
        setTimeout(tick, 50);
    };
    setTimeout(tick, 50);
};

/**
 * Vùng an toàn TRÊN (Dynamic Island / tai thỏ / dải trạng thái) — CHỈ iOS, nơi khác 0 (Android giữ cách tính riêng của
 * từng game). Anh 08/12/2026: "nền vẫn full, chỉ đẩy UI xuống": game giữ nền phủ kín màn, chỉ dời HUD / nút / chữ bám mép
 * trên xuống bấy nhiêu. Đo bằng cc.view.getSafeAreaRect() (đơn vị thiết kế, gốc dưới trái) như portal (GUIsPortrait
 * rpApplyIosSafeArea), nên bản app đang có (TestFlight 7) dùng được luôn, không cần build.
 *   GameUtils.safeTopDesign(): đơn vị cc.winSize (thiết kế).
 *   GameUtils.safeTopPx():     pixel màn thật (= safeTopDesign x cc.view.getScaleY()) — cho game tính theo px màn.
 * Màn ngang: iOS trả 0 cho mép trên (tai thỏ nằm cạnh trái / phải).
 */
/**
 * CHỈ iOS (anh 08/12/2026: "Pipo vào đầu có trailer, sang sảnh nhạc trailer vẫn đè nhạc sảnh; Skewer level 1 cũng bị";
 * Bomb Knight cũng chồng nhạc). Bộ lặp nhạc liền của game casual (PRSound / SSSound / ... `_mAlive`: getState(id) > 0)
 * coi trạng thái 0 = "bản đang phát đã tắt" rồi play2d thêm một bản. Android (audio/android AudioEngine-inl.cpp) đặt
 * PLAYING ngay trong play2d; iOS (audio/apple) để INITIALIZING (0) tới khi nạp xong file — .ogg dài (trailer Pipo 77 s)
 * giải mã ~1 s -> game phát thêm bản thứ hai, chồng nhạc (đo Simulator: 2, 3, 4 bản cùng kêu). Ở đây đổi 0 -> 1 như
 * Android; ERROR (-1, id không còn) / PAUSED (2) giữ nguyên.
 */
(function () {
    if (typeof cc === 'undefined' || !cc.sys || cc.sys.os !== cc.sys.OS_IOS) return;
    if (typeof jsb === 'undefined' || !jsb.AudioEngine || jsb.AudioEngine._rgStateShim) return;
    var orig = jsb.AudioEngine.getState;
    if (typeof orig !== 'function') return;
    jsb.AudioEngine.getState = function (id) {
        var st = orig.call(jsb.AudioEngine, id);
        return st === 0 ? 1 : st;
    };
    jsb.AudioEngine._rgStateShim = true;
})();

GameUtils.safeTopDesign = function () {
    if (typeof cc === 'undefined' || !cc.sys || cc.sys.os !== cc.sys.OS_IOS || !cc.view || !cc.view.getSafeAreaRect) return 0;
    try {
        var r = cc.view.getSafeAreaRect(), H = cc.winSize.height;
        if (!r || !(r.height > 0)) return 0;
        var o = cc.view.getVisibleOrigin ? cc.view.getVisibleOrigin() : { y: 0 };
        return Math.max(0, Math.round(o.y + cc.view.getVisibleSize().height - (r.y + r.height)));
    } catch (e) {
        return 0;
    }
};

/**
 * Vùng an toàn CẠNH TRÁI / PHẢI khi màn NGANG — CHỈ iOS, nơi khác 0. Anh 08/12/2026 (Gummy Rush, Pipo, Bomb Knight, Ludo
 * Beast): nút sát mép trái / phải bị tai thỏ / Dynamic Island và góc bo màn che -> game dời UI bám mép vào bấy nhiêu,
 * nền vẫn phủ kín. Trả về {left, right} (đơn vị cc.winSize) và GameUtils.safeSideDesign() = max(left, right) để giữ bố cục
 * đối xứng (xoay 180° thì đảo đổi bên). Màn dọc: 0 (dùng safeTopDesign).
 */
GameUtils.safeSidesDesign = function () {
    var z = { left: 0, right: 0 };
    if (typeof cc === 'undefined' || !cc.sys || cc.sys.os !== cc.sys.OS_IOS || !cc.view || !cc.view.getSafeAreaRect) return z;
    try {
        var r = cc.view.getSafeAreaRect(), o = cc.view.getVisibleOrigin(), v = cc.view.getVisibleSize();
        if (!r || !(r.width > 0) || v.width <= v.height) return z;
        z.left = Math.max(0, Math.round(r.x - o.x));
        z.right = Math.max(0, Math.round(o.x + v.width - (r.x + r.width)));
    } catch (e) { /* 0 */ }
    return z;
};

GameUtils.safeSideDesign = function () {
    var z = GameUtils.safeSidesDesign();
    return Math.max(z.left, z.right);
};

GameUtils.safeTopPx = function () {
    var d = GameUtils.safeTopDesign();
    return d > 0 ? Math.round(d * (cc.view.getScaleY ? cc.view.getScaleY() : 1)) : 0;
};

/**
 * Rời một game casual về menu chính.
 *
 * Đây là CỬA DUY NHẤT mọi game casual đi ra — cả nút "< BACK" lẫn đường tự thoát của
 * Pokemon Link đều qua đây.
 *
 * CỐ Ý KHÔNG chiếu quảng cáo ở đây: mở game đã có một interstitial (showOpenAdThen)
 * và giữa các ván cũng có (roundEnded). Thêm một cái nữa ngay lúc thoát khiến người
 * chơi ngại mở lại — hại giữ chân hơn là được thêm một lượt hiển thị. Quảng cáo lúc
 * mở + giữa ván là đủ.
 */
GameUtils.backToMainScene = function () {
    if (cc.sys.os === cc.sys.OS_IOS) {
        // anh 08/12: "vào chơi game có nhạc, thoát ra menu vẫn còn" -> dừng hết tiếng của game; menu không có nhạc
        try { if (typeof jsb !== 'undefined' && jsb.AudioEngine) jsb.AudioEngine.stopAll(); } catch (e) { /* bỏ qua */ }
        try { cc.audioEngine.stopMusic(); cc.audioEngine.stopAllEffects(); } catch (e) { /* bỏ qua */ }
    }
    if (GameUtils.SINGLE_MAIN_GAME && GameUtils.leaveSingleMainGame()) return;
    // Quay về chiều của MENU (ngang, hoặc dọc nếu PORTRAIT_PORTAL) TRƯỚC khi tính
    // lại design resolution: setupDesignResolution chọn chính sách theo tỉ lệ khung
    // hiện tại, gọi lúc khung còn theo chiều của game thì menu dựng theo chính sách sai.
    GameUtils.setOrientation(!!GameUtils.PORTRAIT_PORTAL, function () {
        GameUtils.setupDesignResolution();
        cc.director.replaceScene(gv.mainScene);
    });
};