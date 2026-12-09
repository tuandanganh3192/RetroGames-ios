var NativeUtils = {};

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
    else {
        NativeUtils.backToGameMenu();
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
};

/** Chạy lệnh mở game mà Java đã hoãn lại vì lúc đó JS chưa boot xong. */
NativeUtils.openPendingGameIfAny = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "openPendingGameIfAny", "()V");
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
    return "com.app.test";
};

NativeUtils.getVersionCode = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        var ret = jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "getVersionCode", "()I");
        cc.log("NativeUtils.getVersionCode = " + ret);
        return ret;
    }
    return 1;
};

NativeUtils.getVersionName = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        var ret = jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "getVersionName", "()Ljava/lang/String;");
        cc.log("NativeUtils.getVersionName = " + ret);
        return ret;
    }
    return "1.0";
};

NativeUtils.hasInternetConnection = function () {
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        var ret = jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "hasInternetConnection", "()Z");
        cc.log("NativeUtils.hasInternetConnection = " + ret);
        return ret;
    }
    return true;
};

NativeUtils.showToast = function (message) {
    cc.log("NativeUtils.showToast", message);
    if (cc.sys.os === cc.sys.OS_ANDROID) {
        jsb.reflection.callStaticMethod("org/cocos2dx/javascript/NativeUtils", "showToast", "(Ljava/lang/String;)V", message);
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
    // Nền khác (desktop, iOS): không có cầu gọi ngược. Bên gọi phải tự xoay xở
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
    return true;
};

NativeUtils.cancelRomDownload = function (systemId, romName) {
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
