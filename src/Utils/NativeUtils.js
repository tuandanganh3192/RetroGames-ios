var NativeUtils = {};

/**
 * ── Cầu iOS (nhánh ios, 07/12/2026) ──────────────────────────────────────────
 *
 * Trên iPhone mọi lời gọi native đi vào lớp ObjC `NativeUtilsIOS`
 * (frameworks/runtime-src/proj.ios_mac/ios/NativeUtilsIOS.mm). Đường Android KHÔNG
 * đổi: mọi nhánh iOS ở file này đứng SAU nhánh OS_ANDROID hoặc chỉ chạy khi
 * _isIOS() là true.
 *
 * Cầu iOS (cocos JavaScriptObjCBridge.mm) khác cầu Android ở mấy điểm, đọc từ mã:
 *   - Cú pháp: callStaticMethod("NativeUtilsIOS", "selector:có:hai:chấm:", a, b) —
 *     KHÔNG có chuỗi chữ ký kiểu Java. Hàm ObjC phải là hàm LỚP (+).
 *   - Tham số: chuỗi -> NSString*, số -> NSNumber* (numberWithFloat, mất chính xác
 *     từ 2^24), bool -> BOOL. Không truyền object/mảng (bị từ chối).
 *   - Trả về: id (NSString* hoặc NSNumber*), BOOL, int, float. KHÔNG trả NSInteger
 *     (arm64 = "q", cầu không nhận -> lỗi).
 *   - Lỗi (thiếu lớp / thiếu hàm / sai kiểu) là JS_ReportError: exception BẮT ĐƯỢC
 *     bằng try/catch — khác Android (thiếu hàm Java = lỗi không bắt được, đen màn).
 *     Ngoại lệ duy nhất: gọi với < 2 tham số thì hàm trả false không kèm lỗi
 *     (không bắt được), nên _ios luôn truyền đủ lớp + selector.
 *
 * CHƯA build/test được (máy Windows, chưa có Mac) — xem docs/ios/KE-HOACH-IOS.md.
 */
NativeUtils.IOS_CLASS = "NativeUtilsIOS";

NativeUtils._isIOS = function () {
    return !!(cc.sys.isNative && cc.sys.os === cc.sys.OS_IOS);
};

/** Gọi NativeUtilsIOS.<selector>; lỗi / void / nil -> trả `fallback`. Tối đa 2 tham số. */
NativeUtils._ios = function (fallback, selector, a, b) {
    var r;
    try {
        if (b !== undefined)
            r = jsb.reflection.callStaticMethod(NativeUtils.IOS_CLASS, selector, a, b);
        else if (a !== undefined)
            r = jsb.reflection.callStaticMethod(NativeUtils.IOS_CLASS, selector, a);
        else
            r = jsb.reflection.callStaticMethod(NativeUtils.IOS_CLASS, selector);
    } catch (e) {
        cc.log("NativeUtils._ios(" + selector + ") loi: " + e);
        return fallback;
    }
    return (r === undefined || r === null) ? fallback : r;
};

NativeUtils.openGame = function (systemId, romName) {
    cc.log("NativeUtils.openGame : " + systemId + "/" + romName);
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod(
            "org/cocos2dx/javascript/NativeUtils",
            "openGame",
            "(Ljava/lang/String;Ljava/lang/String;)V",
            systemId,
            romName
        );
    }
    else if (NativeUtils._isIOS() &&
             NativeUtils._ios(false, "openGame:romName:", "" + systemId, "" + romName) === true) {
        // iOS P3 (RGEmulatorBridge): YES = đã nhận lượt — ROM có thì mở màn chơi, chưa
        // có thì xếp hàng tải (onRomDownload* như Android). NO (không có core trong app /
        // bản app chưa có P3) thì rơi xuống nhánh dưới, quay về menu.
    }
    else {
        NativeUtils.backToGameMenu();
    }
};

/**
 * APK này có màn chơi game web (WebGameActivity) không.
 *
 * Gọi được ở lúc nạp GameList.js. APK cũ không có hàm Java này: JSB ném lỗi
 * ("call result code"), bắt ở đây và trả false để ô game web bị ẩn chứ không
 * hiện ra một ô chạm vào không có gì xảy ra.
 */
NativeUtils.hasWebGame = function () {
    if (cc.sys.os !== cc.sys.OS_ANDROID) return false;
    try {
        return jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "hasWebGame", "()Z") === true;
    } catch (e) {
        return false;
    }
};

/** Mở game web. Tải gói và màn chờ nằm hết bên Java (WebGameActivity). */
NativeUtils.openWebGame = function (gameId, title) {
    cc.log("NativeUtils.openWebGame : " + gameId);
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod(
            "org/cocos2dx/javascript/NativeUtils",
            "openWebGame",
            "(Ljava/lang/String;Ljava/lang/String;)V",
            gameId,
            title
        );
    }
};

/**
 * Báo cho Java biết splash đã chạy xong: cấu hình từ xa đã về, code CDN đã nạp.
 *
 * Trước lúc này Java từ chối mở game — cả đường notification lẫn đường Android dựng
 * lại Activity chơi game sau khi giết process. Quên gọi hàm này thì hai đường đó tắc
 * vĩnh viễn, nên nó nằm ngay đầu enterApp() chứ không nằm trong nhánh điều kiện nào.
 */
NativeUtils.onBootComplete = function () {
    cc.log("NativeUtils.onBootComplete");
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "onBootComplete", "()V");
    }
    else if (NativeUtils._isIOS()) {
        // iOS: ObjC ghi nhận cờ boot (P2: thông báo giữ chân bấm lúc JS chưa boot
        // xong được hoãn tới openPendingGameIfAny, y như AppActivity bên Java).
        NativeUtils._ios(null, "onBootComplete");
    }
};

/** Chạy lệnh mở game mà Java đã hoãn lại vì lúc đó JS chưa boot xong. */
NativeUtils.openPendingGameIfAny = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "openPendingGameIfAny", "()V");
    }
    else if (NativeUtils._isIOS()) {
        NativeUtils._ios(null, "openPendingGameIfAny");
    }
};

/**
 * Đưa cấu hình analytics xuống tầng Java (xem `Analytics._syncNative`).
 *
 * Đây là lời gọi DUY NHẤT trong file này không trỏ vào lớp `NativeUtils` bên Java,
 * mà trỏ thẳng vào `Analytics/NativeAnalytics`. Cố ý: thêm một hàm chuyển tiếp bên
 * Java chỉ để giữ cho đường dẫn trông đều nhau là thêm một chỗ nữa phải sửa mỗi khi
 * chữ ký đổi, đổi lấy đúng con số không lợi ích.
 */
NativeUtils.syncAnalytics = function (apiKey, host, distinctId, basePropsJson) {
    // iOS (P2 08/12): lớp ObjC NativeAnalyticsIOS, cùng vai trò NativeAnalytics.java —
    // bắn sự kiện sinh ra ở tầng native (thông báo giữ chân, màn giả lập P3). Đường JS
    // (PostHog qua HTTP) vẫn chạy như cũ. Cầu ObjC không nhận undefined/null -> ép chuỗi.
    if (NativeUtils._isIOS()) {
        var s = function (v) { return (v === undefined || v === null) ? "" : "" + v; };
        NativeUtils._iosCall("NativeAnalyticsIOS", null, "configure:host:distinctId:baseProps:",
            s(apiKey), s(host), s(distinctId), s(basePropsJson));
        return;
    }
    if (cc.sys.os !== cc.sys.OS_ANDROID) return;
    jsb.reflection.callStaticMethod(
        "org/cocos2dx/javascript/Analytics/NativeAnalytics",
        "configure",
        "(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V",
        apiKey,
        host,
        distinctId,
        basePropsJson
    );
};

NativeUtils.rateApp = function () {
    cc.log("NativeUtils.rateApp");
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "rateApp", "()V");
    }
    else if (NativeUtils._isIOS()) {
        // P2: App Store id lấy từ config (appStoreIdIOS) trước, khoá Info.plist
        // RGAppStoreId sau (NativeUtilsIOS.rateApp tự đọc).
        var sid = "";
        try {
            if (typeof JsonRemoteConfig !== "undefined")
                sid = JsonRemoteConfig.getInstance().getAppStoreIdIOS() || "";
        } catch (e) { sid = ""; }
        if (sid.length > 0) NativeUtils._ios(null, "rateAppWithStoreId:", sid);
        else NativeUtils._ios(null, "rateApp");
    }
};

/**
 * Gọi một lớp ObjC BẤT KỲ (AdsIOS, RetentionIOS, NativeAnalyticsIOS...) với 0-4 tham
 * số; lỗi cầu / void / nil -> `fallback`. Chỉ dùng trong nhánh _isIOS().
 */
NativeUtils._iosCall = function (cls, fallback, selector, a, b, c, d) {
    var r, R = jsb.reflection;
    try {
        if (d !== undefined) r = R.callStaticMethod(cls, selector, a, b, c, d);
        else if (c !== undefined) r = R.callStaticMethod(cls, selector, a, b, c);
        else if (b !== undefined) r = R.callStaticMethod(cls, selector, a, b);
        else if (a !== undefined) r = R.callStaticMethod(cls, selector, a);
        else r = R.callStaticMethod(cls, selector);
    } catch (e) {
        cc.log("NativeUtils._iosCall(" + cls + "." + selector + ") loi: " + e);
        return fallback;
    }
    return (r === undefined || r === null) ? fallback : r;
};

/**
 * iOS (P2): người chơi vừa thoát một game về menu (GuiRetroGames.backToGameMenu).
 * Bản iOS của RetentionScheduler.onFirstGameExit bên Java: lần đầu thì xin quyền thông
 * báo (UNUserNotificationCenter) — đúng lúc vừa chơi xong, không xin ở màn đầu. RetentionIOS
 * tự nhớ đã hỏi, gọi thừa vô hại. Android không gọi hàm này (Java tự làm ở onResume).
 */
NativeUtils.onGameExitIOS = function () {
    if (!NativeUtils._isIOS()) return;
    NativeUtils._iosCall("RetentionIOS", null, "onFirstGameExit");
};


//call from Java
NativeUtils.backToGameMenu = function(){
    var guiStart = gv.guiMgr.getGuiById(GuiId.START);
    if (guiStart)
        guiStart.backToGameMenu();
};

NativeUtils.getPackageName = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        var ret = jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "getPackageName", "()Ljava/lang/String;");
        cc.log("NativeUtils.getPackageName = " + ret);
        return ret;
    }
    // Ngoai Android (simulator/trinh duyet) khong co JNI de hoi. Tra ve dung chuoi
    // cua getPackageNameJS() ben duoi, dung nuong cung them mot package thu hai.
    // iOS cung di duong nay (CO Y): RemoteConfig.checkClone so chuoi nay voi
    // packageName trong config; bundle id that (NativeUtilsIOS getBundleId) chi
    // trung khi anh chot bundle id = getPackageNameJS() cua ban iOS. Xem KE-HOACH-IOS.md.
    return NativeUtils.getPackageNameJS();
};

/**
 * Package name NUONG CUNG trong JS - co y khac getPackageName() o tren (ham kia hoi
 * Android). Day la cho DUY NHAT quyet dinh app doc config nao:
 * JsonRemoteConfig ghep no vao URL_TEMPLATE -> /config/<chuoi nay>.
 *
 * Nuong cung chu khong lay tu Android la co chu y: ke dong goi lai APK doi duoc
 * applicationId nhung chuoi nay van tro ve config goc, nen `checkClone` ben do van
 * bat duoc (RemoteConfig.js so packageName trong config voi getPackageName()).
 *
 * !!! MOI APP MOT GIA TRI. Quen sua la app doc nham config cua app khac - KHONG
 * bao loi gi ca, chi chay sai. Ban nes.snes.gba.fcemulator.classic 2.0 da dinh dung
 * vay ngay 06/09/2026. Doi package xong phai ra lai toan repo, xem
 * docs/HUONG-DAN-VAN-HANH.md muc 5.1.5.
 */
NativeUtils.getPackageNameJS = function () {
    return "nes.snes.gba.fcemulator.classic.ios";   // ban iOS LITE (khong doc config, chi de nhan dien)
};

NativeUtils.getVersionCode = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        var ret = jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "getVersionCode", "()I");
        cc.log("NativeUtils.getVersionCode = " + ret);
        return ret;
    }
    if (NativeUtils._isIOS()) {
        // CFBundleVersion (số build) — vai trò như versionCode của Android.
        return NativeUtils._ios(1, "getVersionCode");
    }
    return 1;
};

NativeUtils.getVersionName = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        var ret = jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "getVersionName", "()Ljava/lang/String;");
        cc.log("NativeUtils.getVersionName = " + ret);
        return ret;
    }
    if (NativeUtils._isIOS()) {
        // CFBundleShortVersionString.
        return NativeUtils._ios("1.0", "getVersionName");
    }
    return "1.0";
};

NativeUtils.hasInternetConnection = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        var ret = jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "hasInternetConnection", "()Z");
        cc.log("NativeUtils.hasInternetConnection = " + ret);
        return ret;
    }
    if (NativeUtils._isIOS()) {
        // NWPathMonitor; chưa có kết quả đầu tiên / lỗi -> coi như có mạng (như Android).
        return NativeUtils._ios(true, "hasInternetConnection");
    }
    return true;
};

NativeUtils.showToast = function (message) {
    cc.log("NativeUtils.showToast", message);
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "showToast", "(Ljava/lang/String;)V", message);
    }
    else if (NativeUtils._isIOS()) {
        NativeUtils._ios(null, "showToast:", (message === undefined || message === null) ? "" : "" + message);
    }
};


// Callback đang chờ Java báo "màn đã xoay xong thật". Chỉ giữ một cái: mỗi lần
// đổi chiều là một yêu cầu mới, cái cũ (nếu còn) coi như bỏ.
NativeUtils._orientationSettledCb = null;

NativeUtils.changeOrientation = function(isPortrait, settledCb) {
    cc.log("NativeUtils.changeOrientation: ", isPortrait);
    NativeUtils._orientationSettledCb =
        (typeof settledCb === 'function') ? settledCb : null;

    if (cc.sys.os === cc.sys.OS_ANDROID) {
        if(isPortrait){
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "changeOrientationPortrait", "()V");
        }else{
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "changeOrientationLandscape", "()V");
        }
    }
    else if (NativeUtils._isIOS()) {
        // iOS: NativeUtilsIOS đổi mặt nạ xoay của RootViewController + xin xoay
        // (requestGeometryUpdate trên iOS 16+), xoay xong gọi ngược
        // NativeUtils.onOrientationSettled() trên luồng cocos — y như Java.
        NativeUtils._ios(null, "changeOrientation:", !!isPortrait);
    }
    // Nền khác (desktop): không có cầu gọi ngược. Bên gọi phải tự xoay xở
    // bằng poll/timeout — xem GameUtils.setOrientation.
};

/**
 * Java gọi hàm này (Cocos2dxJavascriptJavaBridge.evalString trên GL thread) đúng
 * lúc VIEW đã bố trí lại xong theo chiều mới — tức lúc surface đã resize và
 * cc.view.getFrameSize() đã là số đo chiều mới. Đây là tín hiệu THẬT thay cho
 * việc đoán mốc thời gian: poll getFrameSize từ JS không biết máy quay mất bao
 * lâu (điện thoại vài trăm ms, emulator có khi 5–7s), đoán trần nào cũng trật.
 */
NativeUtils.onOrientationSettled = function() {
    var cb = NativeUtils._orientationSettledCb;
    NativeUtils._orientationSettledCb = null;
    if (cb) cb();
};

NativeUtils.isRomReady = function (systemId, romName) {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        return jsb.reflection.callStaticMethod(
            "org/cocos2dx/javascript/NativeUtils",
            "isRomReady",
            "(Ljava/lang/String;Ljava/lang/String;)Z",
            systemId,
            romName
        );
    }
    if (NativeUtils._isIOS()) {
        return NativeUtils._ios(false, "isRomReady:romName:", "" + systemId, "" + romName) === true;
    }
    return true;
};

NativeUtils.cancelRomDownload = function (systemId, romName) {
    if (NativeUtils._isIOS()) {
        return NativeUtils._ios(false, "cancelRomDownload:romName:", "" + systemId, "" + romName) === true;
    }
    if (cc.sys.os !== cc.sys.OS_ANDROID) {
        return false;
    }
    return jsb.reflection.callStaticMethod(
        "org/cocos2dx/javascript/NativeUtils",
        "cancelRomDownload",
        "(Ljava/lang/String;Ljava/lang/String;)Z",
        systemId,
        romName
    );
};

NativeUtils.isSystemAvailable = function (systemId) {
    if (NativeUtils._isIOS()) {
        // YES khi <core>.framework có trong gói app (P3). Bản app chưa nhúng core / lỗi
        // cầu -> NO -> portal ẩn tab NES/SNES/GBA/..., chỉ còn tab native:false.
        return NativeUtils._ios(false, "isSystemAvailable:", "" + systemId) === true;
    }
    if (cc.sys.os !== cc.sys.OS_ANDROID) {
        return true;
    }
    return jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "isSystemAvailable", "(Ljava/lang/String;)Z", systemId);
};

//call from Java (GL thread) — xem Bẫy 2 trong task-12-brief
NativeUtils._withRetroGames = function (fn) {
    // Hoãn sang frame kế: callback này tới từ GL thread, đụng UI thẳng thì crash.
    setTimeout(function () {
        var guiStart = gv.guiMgr.getGuiById(GuiId.START);
        if (guiStart && guiStart.guiRetroGames) {
            fn(guiStart.guiRetroGames);
        }
    }, 0);
};

NativeUtils.onRomDownloadProgress = function (systemId, romName, percent) {
    NativeUtils._withRetroGames(function (gui) {
        gui.onRomDownloadProgress(systemId, romName, percent);
    });
};

NativeUtils.onRomDownloadDone = function (systemId, romName) {
    cc.log("NativeUtils.onRomDownloadDone : " + systemId + "/" + romName);
    NativeUtils._withRetroGames(function (gui) {
        gui.onRomDownloadDone(systemId, romName);
    });
};

// `ahead` = số lượt phải tải xong trước lượt này. Luôn >= 1: lượt đang chạy không
// bao giờ đi qua đây, nó nhận onRomDownloadProgress(0) thay thế.
NativeUtils.onRomDownloadWaiting = function (systemId, romName, ahead) {
    NativeUtils._withRetroGames(function (gui) {
        gui.onRomDownloadWaiting(systemId, romName, ahead);
    });
};

/**
 * Java gọi khi người dùng bấm notification giữ chân.
 *
 * Không dùng `_withRetroGames` dù thân hàm gần y hệt: bốn callback kia chỉ cập nhật nhãn
 * phần trăm, rơi mất một lượt thì khung sau vẽ lại là xong. Lượt này là cú chạm của người
 * dùng — rơi mất nghĩa là bấm noti không có gì xảy ra, nên nhánh không tìm thấy màn game
 * phải để lại dấu vết trong log thay vì im lặng.
 */
NativeUtils.openGameFromNotification = function (systemId, romName) {
    cc.log("NativeUtils.openGameFromNotification : " + systemId + "/" + romName);
    // Popup LEAVE GAME? của game casual (Popups.js _showExitPopup) và màn tạm dừng của
    // vài game gọi cc.director.pause(). setTimeout của cocos chạy trên scheduler của
    // director, nên lúc đó lượt mở bên dưới đứng im tới khi người dùng tự đóng popup —
    // bấm noti thành ra không có gì xảy ra (đo 06/10/2026 trên BlueStacks Android 11).
    // Bấm noti là ý muốn rời game: cho director chạy lại, scene game bị thay ngay sau.
    if (cc.director.isPaused && cc.director.isPaused()) {
        cc.log("openGameFromNotification: director dang pause, cho chay lai");
        cc.director.resume();
    }
    // Hoãn sang frame kế vì lời gọi tới từ GL thread — xem Bẫy 2 trong task-12-brief.
    setTimeout(function () {
        var guiStart = gv.guiMgr.getGuiById(GuiId.START);
        if (guiStart && guiStart.guiRetroGames) {
            guiStart.guiRetroGames.openGameFromNotification(systemId, romName);
            return;
        }
        // iOS: Thư viện game (bản review / bản lite) — game mở bằng tệp người dùng nhập, tìm theo tên lưu.
        var lib = (typeof IOSLibraryUI !== "undefined" && IOSLibraryUI.gui) ? IOSLibraryUI.gui() : null;
        if (lib && lib.openFromNotification) {
            lib.openFromNotification(systemId, romName);
            return;
        }
        cc.log("openGameFromNotification: chưa dựng màn game, bỏ lượt mở này");
    }, 0);
};

// `reason` là mã lý do trong RomDownloadManager (FAIL_GENERIC/QUEUE_FULL/NO_SPACE/
// CANCELLED). Java bỏ tham số này khi giá trị âm, nên phía đây phải chịu được undefined.
NativeUtils.onRomDownloadFailed = function (systemId, romName, reason) {
    cc.log("NativeUtils.onRomDownloadFailed : " + systemId + "/" + romName
        + " reason=" + reason);
    NativeUtils._withRetroGames(function (gui) {
        gui.onRomDownloadFailed(systemId, romName, reason);
    });
};
