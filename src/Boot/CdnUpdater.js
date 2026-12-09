/**
 * Cập nhật động qua CDN — nửa phần JS. Thiết kế đầy đủ:
 * docs/superpowers/specs/2026-08-24-boot-cpp-cdn-toan-phan-design.md
 *
 * Cơ chế có HAI nửa, và nửa quan trọng hơn KHÔNG nằm ở đây:
 *
 *   Classes/BootCdn.cpp   cả gói app  chạy TRƯỚC runScript("main.js")
 *   file này              từng game   ngay khi người dùng chạm vào ô
 *
 * Nửa C++ ôm `main.js`, `project.json` và mọi file trong `jsList` — những file
 * engine đọc xong trước khi dòng JS đầu tiên chạy, nên không đoạn JS nào đứng
 * đủ sớm để thay chúng. Ở đây chỉ còn tầng `game`: mỗi game là một hộp kín,
 * người dùng chạm vào ô nào thì mới hỏi CDN về ô đó, và bản mới ăn ngay phiên
 * đó vì file game không nằm trong jsList.
 *
 * Điều đó có nghĩa file này KHÔNG còn phải tự cập nhật chính mình nữa: nó nằm
 * trong jsList, mà jsList giờ do C++ thay được. Vẫn nên giữ nó nhỏ và chán.
 *
 * Toàn bộ cơ chế đứng trên một sự thật đã kiểm trong mã engine:
 * `ScriptingCore::compileScript` tra file qua FileUtils (tức là qua search
 * path) và tự giải mã XXTEA ngay trong đó, không phải nhánh riêng cho assets.
 * Nên chỉ cần đặt một `.jsc` tải từ CDN vào một thư mục có trong search path
 * là `require()` nạp được.
 *
 * Nguyên tắc bao trùm: MỌI thất bại đều rơi về bản nướng trong APK, im lặng.
 * Không mạng, CDN 404, manifest hỏng, sha256 lệch — tất cả đều dẫn tới "vào app
 * bình thường". Không có đường nào từ đây làm app không mở được.
 */

var CdnUpdater = {

    BASE_URL: "https://games.staticbucket.workers.dev/cdn",

    // Game: hỏi lúc người dùng vừa chạm vào ô, chưa có gì hiện lên. Đường
    // thường ngày là 304 dưới nửa giây nên không ai thấy; 4 giây là trần cho
    // trường hợp mạng rác, quá thì vào bằng bản trong APK.
    GAME_TIMEOUT_MS: 4000,
    // ...nhưng CHƯA có game trên máy thì hết hạn manifest = "DOWNLOAD FAILED",
    // không có bản nào để rơi về. Manifest Galaxy Wing 144 KB, Tongits 66 KB, qua
    // worker hỏi R2 rồi mới về: trên 3G yếu 4 giây là hụt (chính máy test đã
    // dính status 0). Người chơi lúc này đằng nào cũng sắp đợi cả một lượt tải,
    // nên cho manifest 12 giây.
    GAME_TIMEOUT_BLIND_MS: 12000,
    // Chỉ chạm tới khi thật sự CÓ bản mới. File .jsc cỡ vài chục KB nên 10 giây
    // là rộng rãi; để 20 thì lần mạng hỏng nào cũng treo màn hình 20 giây.
    BLOB_TIMEOUT_MS: 10000,
    // Số blob kéo cùng lúc. Trước đây kéo tuần tự từng file, mà một phần game
    // bây giờ là 660 file nhỏ: gần như toàn bộ thời gian là độ trễ đi-về chứ
    // không phải băng thông, nên lần mở Galaxy Wing đầu tiên mất gần hai phút.
    // Sáu lượt song song cắt nó xuống còn khoảng một phần sáu.
    //
    // Sáu chứ không phải sáu mươi: XMLHttpRequest bản JSB gọi
    // HttpClient::sendImmediate, và hàm đó đẻ HẲN một luồng hệ điều hành cho
    // mỗi lượt (networkThreadAlone) chứ không xếp vào hàng đợi có trần. Thả
    // rông là mấy trăm luồng cùng sống trên một máy tầm thấp.
    BLOB_PARALLEL: 6,
    // Quỹ thử lại cho CẢ một lượt áp manifest, không phải cho từng file.
    //
    // Vì sao cần: _apply tải theo kiểu được-cả-hoặc-không-gì, nên MỘT blob rụng là
    // vứt sạch mọi file đã về. Với phần vài chục file thì hiếm khi gặp; với phần
    // 660 file như Galaxy Wing thì xác suất "trong 660 lượt có đúng một lượt lỗi
    // vặt" là gần như chắc chắn, và lần mở game đầu tiên thất bại đi thất bại lại
    // dù mạng vẫn dùng được.
    //
    // Vì sao là quỹ CHUNG chứ không phải "mỗi file thử 3 lần": mất mạng hẳn thì
    // kiểu mỗi-file-thử-3-lần bắt người ta ngồi đợi ba lần BLOB_TIMEOUT_MS mới
    // được báo lỗi. Quỹ chung thì sáu lượt đang bay rụng cùng lúc là ăn hết sáu
    // suất, vòng sau rụng nữa là cạn quỹ và bỏ cuộc ngay — mất mạng vẫn thoát
    // nhanh, còn lỗi vặt lẻ tẻ giữa 660 file thì vá được.
    BLOB_RETRY_BUDGET: 8,

    // GÓI MẢNH (manifest.bundle, publish-cdn.py sinh): các file của phần nối liền
    // theo thứ tự manifest rồi cắt thành mảnh ~512 KB, mỗi mảnh là một blob
    // blobs/<sha256>.bin. Một máy mở game lần đầu tốn 1 + số mảnh request thay vì
    // 1 + số file (Galaxy Wing: 15 thay vì 860). Mảnh tải tuần tự, mỗi mảnh cắt
    // ra từng file, kiểm sha256 từng file rồi ghi vào staging/ — app bị giết hay
    // mất mạng giữa chừng thì lần sau chỉ tải mảnh còn thiếu. Xem _applyBundle.
    //
    // 60 giây cho một mảnh 512 KB: đủ cho đường 10 KB/s. XHR bản JSB không bắn
    // onprogress nên trong lúc một mảnh đang về không có nhịp tiến độ nào; đó là
    // lý do mảnh chỉ nửa MB chứ không phải vài MB.
    CHUNK_TIMEOUT_MS: 60000,
    // Mỗi mảnh thử lại tối đa bấy nhiêu lần (rớt mạng, cắt giữa chừng, sha lệch).
    // Cạn thì dừng nhưng GIỮ staging/, lần chạm sau tải tiếp.
    CHUNK_RETRY: 3,
    // Giãn giữa các lần thử: 2, 4, 8 giây. Thử lại NGAY thì một cú mất sóng vài
    // giây (đi qua thang máy, đổi cột sóng) là đốt sạch ba lần trong chưa tới
    // một giây rồi bỏ cuộc. setTimeout bản JSB (jsb_cocos2d.js) chạy trên
    // scheduler của director, cả GUIs.js đang dùng — đủ tin cho việc này.
    CHUNK_RETRY_WAIT_MS: [2000, 4000, 8000],
    // Cắt + băm chạy trên luồng chính. Băm SHA-256 thuần JS đo trên máy test
    // Android 11 (BlueStacks, APK arm chạy dịch) chỉ được ~1 MB/s: băm cả mảnh
    // 512 KB trong một khung là đứng hình gần nửa giây mỗi mảnh (đo 27/09:
    // khung 491-708 ms, 14 mảnh Poker = 7 giây giật). Nên băm theo KHỐI, sau
    // mỗi khối xem đã tiêu hết ngân sách khung chưa, hết thì nhường
    // (setTimeout 0 = khung sau) rồi băm tiếp. Khối 16 KB: máy chậm nhất cũng
    // chỉ ~16 ms một khối; máy thật nhanh gấp nhiều lần thì gom nhiều khối
    // vào một khung cho tới khi chạm ngân sách.
    HASH_BLOCK: 16 * 1024,
    UNPACK_BUDGET_MS: 8,

    PARTS_FILE: "cdn-parts.json",
    SEED_ROOT: "cdn-seed/",
    // Phải khớp g_root trong Classes/BootCdn.cpp. Hai bên lệch tên là C++ gác
    // một chỗ, JS hạ cờ một chỗ, và mọi bản tải về đều bị vứt sau hai lần mở —
    // hỏng im lặng, app vẫn chạy, chỉ là bản vá không bao giờ ăn.
    CDN_DIR: "cdn/",

    _parts: null,
    _required: {},
    // part.remote -> vừa có file MỚI nằm xuống đĩa trong phiên này. Xem _require.
    _dirty: {},
    // name -> đã có mã trên đĩa chưa. Xem hasGame().
    _have: {},
    // part.remote -> lượt tải đang chạy { start, waiters:[{cb,onProgress}] }. Chốt
    // MỘT lượt mỗi phần: chạm lại lúc đang tải thì bám theo, không mở lượt song
    // song. Hai _apply song song cùng ghi một .tmp, và hai mốc byte khác nhau cùng
    // ghi vào một casualDl.percent -> thanh tiến độ nhảy loạn (lỗi đã gặp ở Galaxy
    // Wing khi bấm tải lại). Xem GUIs.launchJSGame.
    _inflight: {},
    // Lượt cũ ĐỨNG IM (không một nhịp tiến độ, không một request nào gọi lại) quá
    // mốc này coi như treo chết -> cho mở lượt mới thay vì bám mãi. Đo từ nhịp
    // hoạt động cuối chứ không từ lúc bắt đầu: một phần 8 MB tải tuần tự mất
    // hơn 30 giây là chuyện thường, mà đang tải tử tế thì chạm lại phải BÁM
    // THEO, mở lượt thứ hai là tải trùng đúng những mảnh đang về. Rộng hơn mọi
    // timeout con của một lượt (CHUNK_TIMEOUT_MS) để một mảnh chậm hợp lệ không
    // bị coi là chết.
    FLIGHT_STALL_MS: 75000,

    // ----------------------------------------------------------------- công khai

    /**
     * Đọc bảng phân tầng. Gọi một lần, trước mọi thứ khác. Bảng hỏng hoặc thiếu
     * thì updater tự tắt — app chạy nguyên bản APK.
     */
    init: function () {
        this._parts = null;
        this._have = {};
        var raw = jsb.fileUtils.getStringFromFile(this.PARTS_FILE);
        if (!raw) {
            cc.log("CdnUpdater: khong thay " + this.PARTS_FILE + ", tat cap nhat dong");
            return;
        }
        try {
            this._parts = JSON.parse(raw);
        } catch (e) {
            cc.error("CdnUpdater: " + this.PARTS_FILE + " hong: " + e);
        }
    },

    /**
     * Số hiệu bản CDN đang chạy, do `BootCdn.cpp` khai qua biến `__boot` ngay
     * trước `runScript("main.js")`.
     *
     * Đọc từ đó chứ không tự mở `.cdnmeta/version` ra đọc: C++ mới là bên biết
     * cây nào THẬT SỰ nằm trong search path. Kết chuyển hỏng, bộ gác vứt bản
     * tải về — hai chuyện đó làm số trên đĩa lệch với số đang chạy, và cái
     * người ta cần nhìn là số đang chạy.
     */
    cdnVersion: function () {
        if (typeof __boot === "undefined" || !__boot) return 0;
        return __boot.cdnActive ? (__boot.cdnVersion || 0) : 0;
    },

    /**
     * Hạ cờ chống sập. Gọi khi menu đã dựng xong.
     *
     * BootCdn.cpp tăng cờ này ở mỗi lần mở app và tự vứt cây tải về khi nó sống
     * sót qua hai lần — nghĩa là bản đó chưa lần nào chạy tới được menu. Quên
     * gọi ở đây thì mọi bản vá đều bị coi là hỏng.
     */
    cdnBooted: function () {
        var writable = jsb.fileUtils.getWritablePath();
        if (writable.charAt(writable.length - 1) !== "/") writable += "/";
        var flag = writable + this.CDN_DIR + "live/BOOTFAIL";
        if (jsb.fileUtils.isFileExist(flag)) jsb.fileUtils.removeFile(flag);
    },

    checkGame: function (name, cb, onProgress) {
        var part = this._describe(name);
        if (!part) {
            cb();
            return;
        }
        var self = this;
        // Tay trắng thì ETag vô nghĩa. 304 nói "anh đang giữ đúng bản rồi" —
        // nhưng mình có giữ gì đâu, live/ trống trơn. Bẫy này có thật: game
        // cloud nào từng được nướng sẵn mà còn sót cdn-seed/ trong APK sẽ đọc
        // ra đúng cái ETag của manifest đang nằm trên CDN (seed sinh ra CHÍNH
        // TỪ lượt publish đó), ăn 304 ngay lượt đầu rồi đứng im — chạm ô là
        // "DOWNLOAD FAILED! CHECK CONNECTION" vĩnh viễn, không cách nào thoát.
        // Minesweeper dính đúng ca này. Nên: chưa có mã trên đĩa -> hỏi mù.
        // Đắt thêm đúng một manifest 1.5 KB, mà chỉ đắt vào lúc sắp tải cả
        // trăm KB blob rồi.
        var blind = !this.hasGame(name);
        this._update(part, blind ? this.GAME_TIMEOUT_BLIND_MS : this.GAME_TIMEOUT_MS, onProgress, function () {
            // Vừa có thể có file mới nằm xuống đĩa. Bỏ kết quả đã nhớ để lần vẽ
            // lưới kế tiếp hỏi lại — nếu không, huy hiệu đám mây còn nguyên trên
            // ô game người ta vừa tải xong.
            delete self._have[name];
            cb();
        }, blind);
    },

    requireGame: function (name) {
        var part = this._describe(name);
        if (!part) return false;
        return this._require(part);
    },

    /**
     * Phần game này có phải loại KHÔNG nướng vào APK không.
     *
     * Cờ đọc từ cdn-parts.json chứ không chép sang một bảng riêng bên JS: cùng
     * cái cờ đó app/build.gradle dùng để loại file khỏi APK. Hai bảng rời nhau
     * thì có ngày giao diện tưởng game nằm sẵn trong máy trong khi gradle đã
     * vứt nó đi — chạm ô là ReferenceError.
     */
    isCloud: function (name) {
        if (!this._parts || !this._parts.games) return false;
        var game = this._parts.games[name];
        return !!(game && game.cloud);
    },

    isCloudScene: function (scene) {
        var name = this.gameForScene(scene);
        return name ? this.isCloud(name) : false;
    },

    /**
     * Mã của phần này đã nằm trên đĩa chưa.
     *
     * Chỉ có nghĩa với game cloud — game nướng sẵn thì luôn có, kể cả khi chưa
     * tải bản vá nào. Giao diện hỏi hàm này để biết có phải vẽ huy hiệu đám mây
     * và có phải hiện thanh tải lúc chạm ô hay không.
     *
     * Kiểm ĐỦ mọi file .js chứ không chỉ file đầu: `_apply` tải theo kiểu được
     * cả hoặc không gì, nhưng vòng đổi tên hàng loạt ở cuối thì không nguyên tử
     * — máy hết pin đúng lúc đó là còn lại một nửa. Thiếu một file thì coi như
     * chưa có, tải lại; thừa một lượt tải rẻ hơn một lần chạm ô không mở được.
     *
     * Nhớ kết quả lại vì lưới game gọi nó mỗi lần vẽ một ô, mà mỗi lần gọi là
     * mấy chục cú kiểm tra file. Xoá bộ nhớ này ngay sau khi tải xong.
     */
    hasGame: function (name) {
        if (this._have.hasOwnProperty(name)) return this._have[name];

        var part = this._describe(name);
        if (!part) return (this._have[name] = false);
        // Game chủ nướng sẵn: mã luôn có trong APK (bản vá nếu có nằm ở live/, đứng trước).
        if (part.bakedCloud) return (this._have[name] = true);

        var list = this._requireList(part);
        var ok = list.length > 0;
        for (var i = 0; i < list.length && ok; i++) {
            // Bản release để .jsc, bản debug để .js trần. Kiểm cả hai chứ đừng
            // chọn theo build: cùng một file này chạy ở cả hai bản.
            var base = part.target + list[i].replace(/\.js$/, "");
            ok = jsb.fileUtils.isFileExist(base + ".jsc") ||
                 jsb.fileUtils.isFileExist(base + ".js");
        }
        return (this._have[name] = ok);
    },

    /** Tên phần game ứng với tên lớp scene, hoặc null. */
    gameForScene: function (scene) {
        if (!this._parts || !this._parts.games) return null;
        for (var name in this._parts.games) {
            if (!this._parts.games.hasOwnProperty(name)) continue;
            if (this._parts.games[name].scene === scene) return name;
        }
        return null;
    },

    // ------------------------------------------------------------- mô tả một phần

    /**
     * Gom mọi thứ cần biết về một phần game vào một object. Không cache: gọi
     * vài lần mỗi phiên, mà cache thì phải nghĩ tới chuyện làm mới sau khi ghi
     * file.
     */
    _describe: function (name) {
        if (!this._parts) return null;

        var game = this._parts.games ? this._parts.games[name] : null;
        if (!game || !game.files || !game.files.length) return null;

        var writable = jsb.fileUtils.getWritablePath();
        if (writable.charAt(writable.length - 1) !== "/") writable += "/";
        var root = writable + "games/" + name + "/";

        // Game chủ của bản app (GameUtils.MAIN_GAME_SCENE): cloud nhưng gradle VẪN nướng vào APK
        // kèm seed thật (publish-cdn.py game <Tên> --seed-from-cdn). Seed đó khai đúng nên dùng
        // được: lần đầu chỉ một lượt 304, bản mới chỉ tải file có sha khác, live/ đứng trước APK
        // trong search path. Đòi CẢ seed LẪN file mã thật trong APK — chỉ seed thôi là đúng cái
        // bẫy khai láo ở dưới (APK cũ còn sót seed của game đã chuyển cloud).
        var seedDir = this.SEED_ROOT + "games/" + name + "/";
        var firstSrc = game.files[0].replace(/\.js$/, "");
        var bakedCloud = !!game.cloud && jsb.fileUtils.isFileExist(seedDir + "state.json") &&
            (jsb.fileUtils.isFileExist(firstSrc + ".jsc") || jsb.fileUtils.isFileExist(firstSrc + ".js"));

        return {
            name: name,
            files: game.files,
            // Game không phụ thuộc branding -> một thư mục dùng chung cho mọi bản app.
            remote: "games/" + name,
            local: root,
            target: root + "live/",
            // Game áp ngay trong phiên nên meta đứng NGOÀI live/ được, và phải
            // đứng ngoài: _sweep xoá sạch thứ manifest không nhắc tới.
            metaDir: root,
            metaOut: root,
            // Seed = "APK đã nướng sẵn đúng bản này rồi, khỏi tải". Với game
            // cloud thì câu đó LÀ LỜI KHAI LÁO: gradle vứt hết .jsc của nó ra
            // khỏi APK, chỉ còn trơ lại manifest+etag+state của lần publish cũ.
            // Đọc phải nó là dính hai nhát cùng lúc — ETag khớp nên ăn 304,
            // mà kể cả ép 200 thì state.json cũng khớp từng sha256 nên _apply
            // thấy "không cần tải gì". Kết quả: live/ trống, hasGame() false,
            // chạm ô ra "DOWNLOAD FAILED! CHECK CONNECTION" đời đời. Minesweeper
            // và Game2048 còn sót seed từ hồi hai game đó nằm trong APK.
            seed: (game.cloud && !bakedCloud) ? null : seedDir,
            bakedCloud: bakedCloud
        };
    },

    // ------------------------------------------------------------------ nạp code

    /**
     * Nạp mã của một phần. Gọi được nhiều lần; lần thứ hai thường là no-op.
     *
     * TRỪ khi phần đó vừa tải bản mới trong phiên này (`_dirty`). Lúc đó phải
     * nạp LẠI, và nạp lại không chỉ là gọi require() thêm một lần:
     * `ScriptingCore::getScript` nhớ script đã biên dịch theo ĐƯỜNG DẪN
     * ("….jsc"), nên require() lần hai vẫn chạy đúng bytecode CŨ dù file trên
     * đĩa đã khác. Phải gọi `cc.sys.cleanScript` (tức `__cleanScript`) để xoá
     * khoá đó trước.
     *
     * Đây chính là lỗi "tải code mới xong phải tắt hẳn app vào lại mới ăn": ai đã
     * mở game một lần trong phiên thì bản vá tải về nằm im trên đĩa tới lần mở
     * app sau. Người chưa mở game lần nào trong phiên thì không thấy, vì lần
     * require đầu tiên vốn đã đọc file mới.
     *
     * Nạp lại an toàn vì cửa duy nhất gọi vào đây là cú chạm ô game ở MENU —
     * không scene nào của phần này đang chạy, và mỗi file game chỉ khai mấy biến
     * toàn cục (class scene/layer) nên chạy lại là ghi đè đúng chỗ.
     */
    _require: function (part) {
        var reload = !!this._dirty[part.remote];
        if (this._required[part.remote] && !reload) return true;

        var live = part.target;
        // Lần đầu THÊM, lần nạp lại THÊM LẠI lên đầu: nhiều phần dùng chung một
        // đường dẫn file (Tonk/Tongits/Pusoy cùng khai src/jsGames/Tonk/TgKit.js),
        // mà FileUtils lấy cái khớp ĐẦU TIÊN trong search path. Phần mở sau
        // chèn lên trước, nên phần mở trước khi nạp lại sẽ đọc nhầm bản của
        // phần kia. Chèn trùng vô hại (FileUtils không khử trùng lặp).
        if ((!this._required[part.remote] || reload) && jsb.fileUtils.isDirectoryExist(live)) {
            // Chèn lên ĐẦU search path. Cocos duyệt search path theo thứ tự và
            // lấy cái khớp đầu tiên; đứng sau assets thì bản tải về không bao
            // giờ được ngó tới. Chèn cả nhánh res/ vì file ảnh của phần này
            // được tra bằng đường dẫn tương đối gốc res/ giống hệt trong APK.
            jsb.fileUtils.addSearchPath(live + "res/", true);
            jsb.fileUtils.addSearchPath(live, true);
        }

        // FileUtils nhớ kết quả tra đường dẫn của TỪNG tên file, kể cả lần tra
        // TRƯỢT. Vòng đổi tên của _apply thay nội dung ngay tại chỗ nên đường dẫn
        // cũ vẫn đúng — nhưng bản mới có thể THÊM file, mà tên đó đã bị tra hụt
        // một lần trước đây và cái hụt ấy cũng nằm trong bộ nhớ. Xoá sạch trước
        // khi nạp lại; rẻ hơn nhiều so với một cú chạm ô không mở được.
        if (reload && jsb.fileUtils.purgeCachedEntries) jsb.fileUtils.purgeCachedEntries();

        var list = this._requireList(part);
        var ok = true;
        for (var i = 0; i < list.length; i++) {
            try {
                // Bỏ script đã biên dịch của lần trước, không thì require() dưới
                // đây chạy lại đúng bytecode cũ. Bọc try riêng: bản engine nào
                // không có __cleanScript thì thà nạp bản cũ hơn là ném lỗi.
                if (reload && cc.sys && cc.sys.cleanScript) {
                    try { cc.sys.cleanScript(list[i]); } catch (ce) { /* bỏ qua */ }
                }
                // Truyền đường dẫn .js dù trên đĩa là .jsc: compileScript tự
                // đổi đuôi và thử .jsc TRƯỚC. Ghi .jsc ở đây thì bản debug
                // (không nén bytecode) hết nạp được.
                require(list[i]);
            } catch (e) {
                cc.error("CdnUpdater: require that bai " + list[i] + ": " + e);
                ok = false;
            }
        }
        if (reload) cc.log("CdnUpdater: " + part.remote + " nap lai " + list.length + " file, ban moi an ngay");
        delete this._dirty[part.remote];
        this._required[part.remote] = true;
        return ok;
    },

    /**
     * Thứ tự require của một phần. Ưu tiên trường `require` trong manifest đã
     * tải về, chỉ rơi về cdn-parts.json khi không có.
     *
     * Vì sao ưu tiên manifest: thêm một file JS vào game thì manifest của game
     * đó biết ngay sau lần đẩy, còn cdn-parts.json trên máy là bản cũ nướng
     * trong APK. Lấy cdn-parts.json làm chân lý thì file mới tải về nằm đó
     * nhưng không ai require — thêm một file vào game hoá ra phải đẩy kèm cả
     * gói app và đợi thêm một lần mở nữa.
     *
     * Lọc lấy .js vì manifest liệt kê cả ảnh: require một file png là ném lỗi.
     *
     * Mọi đường ra đều đi qua `_asSource`: manifest ghi đuôi .jsc (đó là thứ nằm
     * trên đĩa), còn cả hai bên gọi hàm này đều cần đuôi .js. Xem `_asSource`.
     */
    _requireList: function (part) {
        var text = this._readFirst([part.metaDir + "manifest.json", part.seed && part.seed + "manifest.json"]);
        if (text) {
            try {
                var req = JSON.parse(text).require;
                if (req && req.length) {
                    var norm = [];
                    for (var k = 0; k < req.length; k++) norm.push(this._asSource(req[k]));
                    return norm;
                }
            } catch (e) {
                cc.error("CdnUpdater: manifest " + part.remote + " hong khi doc require: " + e);
            }
        }
        var out = [];
        var fallback = part.files || [];
        for (var i = 0; i < fallback.length; i++) {
            var src = this._asSource(fallback[i]);
            if (this._ext(src) === ".js") out.push(src);
        }
        return out;
    },

    /**
     * "….jsc" -> "….js". Mọi đường dẫn mã ra khỏi _requireList phải qua đây.
     *
     * Manifest liệt kê thứ nằm trên ĐĨA, tức là .jsc. Nhưng hai bên tiêu thụ danh
     * sách đó lại đều nói .js:
     *
     *   `_require`  đưa thẳng cho require(). compileScript tự đổi .js -> .jsc và
     *               thử .jsc TRƯỚC, nên đưa .js chạy được cả bản release lẫn bản
     *               debug (bản debug để .js trần, không có .jsc nào).
     *   `hasGame`   cắt đuôi bằng /\.js$/ rồi thử cả hai đuôi. Chuỗi kết thúc
     *               bằng "c" thì regex không khớp, và nó đi kiểm hai file tên
     *               "….jsc.jsc" với "….jsc.js" — hai cái không bao giờ tồn tại.
     *
     * Chính chỗ đó làm ba game cloud tải về xong vẫn báo DOWNLOAD FAILED: tải
     * thành công thật, chỉ là hàm kiểm tra hỏi sai tên file. Mười một game nướng
     * sẵn không dính vì manifest của chúng đẩy lên từ đợt trước, chưa có trường
     * `require`, nên rơi về `part.files` vốn đã ghi .js.
     */
    _asSource: function (path) {
        return (this._ext(path) === ".jsc") ? path.slice(0, -1) : path;
    },

    // --------------------------------------------------------------- luồng cập nhật

    _update: function (part, timeoutMs, onProgress, cb, ignoreEtag) {
        var self = this;

        if (!part) {
            cb();
            return;
        }

        var key = part.remote;
        var flight = this._inflight[key];
        // Lượt đã huỷ thì không bám: nó đang khép lại, chạm mới là mở lượt mới.
        if (flight && !flight.cancelled && (Date.now() - flight.last) < this.FLIGHT_STALL_MS) {
            // Đã có lượt tải phần này đang chạy: bám theo, KHÔNG mở lượt thứ hai.
            // Cùng một _apply, cùng một dòng tiến độ -> hết cảnh hai mốc byte ghi
            // loạn vào một thanh %, và không hai lượt cùng ghi đè .tmp.
            flight.waiters.push({ cb: cb, onProgress: onProgress });
            return;
        }

        flight = { last: Date.now(), waiters: [{ cb: cb, onProgress: onProgress }], cancelled: false };
        this._inflight[key] = flight;

        // Rót tiến độ / kết thúc cho MỌI người đang đợi lượt này. Mỗi nhịp tiến độ
        // cũng là bằng chứng lượt này còn sống (xem FLIGHT_STALL_MS).
        var fanProgress = function (d, t) {
            flight.last = Date.now();
            for (var i = 0; i < flight.waiters.length; i++)
                if (flight.waiters[i].onProgress) flight.waiters[i].onProgress(d, t);
        };
        var settled = false;
        var done = function () {
            if (settled) return;
            settled = true;
            // Chỉ gỡ nếu vẫn là lượt của mình: lượt cũ treo quá FLIGHT_MAX_MS có thể
            // đã bị lượt mới thay chỗ, đừng xoá nhầm lượt mới đó.
            if (self._inflight[key] === flight) delete self._inflight[key];
            var ws = flight.waiters;
            for (var i = 0; i < ws.length; i++) ws[i].cb();
        };

        var local = this._readMeta(part);

        // ignoreEtag = bên gọi vừa soi đĩa và thấy TRỐNG. Vậy thì không chỉ ETag
        // vô nghĩa, cả state.json cũng vô nghĩa: nó là bảng "file nào đã nằm
        // đúng chỗ với đúng sha256", mà chẳng file nào nằm đó cả. Tin nó thì
        // _apply lọc ra need = [] rồi báo xong trong khi live/ vẫn trống trơn.
        //
        // Quan trọng hơn: nhánh này TỰ CHỮA những máy đã lỡ dính. Máy nào từng
        // chạm ô Minesweeper trước bản vá đều đã ghi một state.json láo vào
        // writable — chỉ sửa chỗ đọc seed thì máy đó vẫn kẹt vĩnh viễn.
        if (ignoreEtag) local.state = {};

        this._request(this.BASE_URL + "/" + part.remote + "/manifest.json", {
            timeout: timeoutMs,
            etag: ignoreEtag ? null : local.etag
        }, function (status, text, etag) {
            // 304: đang giữ đúng bản CDN có. Đây là đường chạy thường ngày, và
            // là lý do cả thiết kế nướng sẵn manifest+etag vào APK.
            // 404: CDN chưa có thư mục cho phần này -> coi như không có update.
            //   0 : mất mạng hoặc quá hạn.
            if (status !== 200) {
                if (status !== 304 && status !== 404)
                    cc.log("CdnUpdater: " + part.remote + " -> status " + status + ", dung ban cu");
                done();
                return;
            }

            var manifest = null;
            try {
                manifest = JSON.parse(text);
            } catch (e) {
                cc.error("CdnUpdater: manifest " + part.remote + " hong: " + e);
                done();
                return;
            }
            if (!manifest || !manifest.files || !manifest.files.length) {
                cc.error("CdnUpdater: manifest " + part.remote + " khong co truong files");
                done();
                return;
            }

            if (flight.cancelled) {
                cc.log("CdnUpdater: " + part.remote + " huy truoc khi ap manifest");
                done();
                return;
            }
            self._apply(part, manifest, text, etag, local.state, fanProgress, done, flight);
        });
    },

    /**
     * Huỷ lượt tải phần game `name` đang chạy (người chơi bấm huỷ ở sảnh).
     *
     * Không có gì bị vứt: mảnh đang về vẫn được để rơi xuống chunks/, file đã
     * cắt vẫn nằm trong staging/, lần chạm sau tải tiếp đúng chỗ dở. Chỉ dừng
     * phát mảnh mới và dừng cắt. Mọi callback đang đợi lượt này vẫn được gọi
     * (hasGame vẫn false) — bên gọi tự biết mình vừa huỷ để không báo lỗi.
     * Trả về true nếu có lượt để huỷ.
     */
    cancelGame: function (name) {
        var part = this._describe(name);
        if (!part) return false;
        var flight = this._inflight[part.remote];
        if (!flight || flight.cancelled) return false;
        flight.cancelled = true;
        return true;
    },

    /**
     * Áp một manifest mới. Tải theo kiểu ĐƯỢC CẢ HOẶC KHÔNG GÌ: mọi file về
     * hết dưới đuôi .tmp, kiểm sha256 từng cái, chỉ khi đủ mới đổi tên đồng
     * loạt. Nửa vời là nguy hiểm hơn cũ hẳn — trộn GUIs.jsc bản mới với
     * GameList.jsc bản cũ thì hai file gọi nhau bằng những cái tên không còn
     * tồn tại.
     */
    _apply: function (part, manifest, manifestText, etag, state, onProgress, done, ctl) {
        var self = this;
        var live = part.target;
        ctl = ctl || { cancelled: false };

        var need = [];
        var bytesTotal = 0;
        var listed = {};
        for (var i = 0; i < manifest.files.length; i++) {
            var f = manifest.files[i];
            if (!f.path || !f.sha256) {
                cc.error("CdnUpdater: manifest " + part.remote + " co muc thieu path/sha256");
                done();
                return;
            }
            listed[f.path] = true;
            // Phần không có seed thì mọi file phải nằm trong live/: state khớp sha mà đĩa trống là
            // state láo (máy đã dính lỗi bên dưới trước bản vá) -> tải lại cho tự lành. Phần có seed
            // thì file có thể đang nằm trong APK, không soi được kiểu này.
            if (state[f.path] === f.sha256 && (part.seed || jsb.fileUtils.isFileExist(live + f.path))) continue;
            need.push(f);
            bytesTotal += (f.size || 0);
        }
        // state chỉ được nhắc file manifest này có: _sweep sắp xoá khỏi đĩa mọi file còn lại, mà mục
        // state của chúng ở lại thì bản sau thêm lại file đó với ĐÚNG sha cũ sẽ bị coi là "đã có",
        // không tải, game thiếu file (Pandoku dev 01/11: gỡ ảnh ở một bản rồi đưa lại y nguyên).
        for (var p in state)
            if (state.hasOwnProperty(p) && !listed[p]) delete state[p];

        if (!need.length) {
            // Không tải gì nhưng vẫn phải ghi manifest+etag mới: lần sau còn có
            // cái để gửi If-None-Match mà ăn 304.
            self._saveMeta(part, manifestText, etag, state);
            self._sweep(live, manifest);
            done();
            return;
        }

        // Manifest có gói mảnh thì đi đường mảnh (xem _applyBundle). Nó chỉ trả
        // false khi gói hỏng hoặc không phủ đủ file cần — lúc đó rơi xuống đường
        // từng file bên dưới, y như manifest chưa có bundle.
        if (manifest.bundle && self._applyBundle(part, manifest, manifestText, etag, state, need, onProgress, done, ctl))
            return;

        jsb.fileUtils.createDirectory(live);

        // Báo "có byte thật sắp về" NGAY, trước khi kéo file đầu tiên. Dòng tiến độ
        // dưới kia chỉ bắn SAU khi mỗi file tải xong, nên với một bản vá nhỏ (đúng
        // một file) nó bắn duy nhất một nhát ở giây cuối rồi lượt tải kết thúc: cả
        // quãng hỏi manifest + kéo blob, ô game vẫn ghi LOADING, và người chơi
        // không bao giờ thấy chữ DOWNLOADING dù máy đang tải bản mới thật.
        if (onProgress) onProgress(0, bytesTotal);

        var written = [];   // { tmp, dest, path, sha256 }
        var bytesDone = 0;
        var cursor = 0;     // file kế tiếp chưa ai nhận
        var active = 0;     // số lượt đang bay
        var bailed = false;
        var retriesLeft = this.BLOB_RETRY_BUDGET;

        var fail = function (why) {
            // Nhiều lượt bay song song nên nhiều lượt cùng hỏng là chuyện thường
            // (mất sóng thì cả sáu cùng rụng). Chỉ lượt đầu tiên được dọn và gọi
            // done(); những lượt sau rơi vào đây khi .tmp đã xoá xong.
            if (bailed) return;
            bailed = true;
            cc.error("CdnUpdater: " + part.remote + " bo cuoc - " + why);
            for (var k = 0; k < written.length; k++)
                jsb.fileUtils.removeFile(written[k].tmp);
            done();
        };

        // Một blob rụng vì lý do có thể do đường truyền: xếp lại cuối hàng thay vì
        // bỏ cả lượt. Không hẹn giờ chờ rồi mới thử lại — JSB không có timer nào
        // đáng tin ở tầng này, mà năm lượt còn lại vẫn đang bay nên tự nó đã giãn
        // ra rồi. Không cộng lại vào bytesTotal: file này chưa lần nào tính vào
        // bytesDone, mốc tiến độ vẫn khớp.
        var retry = function (f, why) {
            if (bailed) return;
            if (retriesLeft <= 0) {
                fail(why + " (da can quy thu lai)");
                return;
            }
            retriesLeft--;
            cc.log("CdnUpdater: " + part.remote + " thu lai " + f.path + " - " + why +
                   ", con " + retriesLeft + " luot");
            need.push(f);
            pump();
        };

        var finish = function () {
            // Đổi tên hàng loạt. Không có cách nào làm nhiều lần rename
            // thành một thao tác nguyên tử trên filesystem, nên đây là chỗ
            // cửa sổ hỏng còn sót lại — cờ boot ở init() là lưới hứng.
            for (var k = 0; k < written.length; k++) {
                var w = written[k];
                // renameFile bản 2 tham số tự xoá đích nếu đã có, không cần
                // removeFile trước — gọi thêm chỉ đẻ log lỗi lần đầu tải.
                if (!jsb.fileUtils.renameFile(w.tmp, w.dest)) {
                    fail("khong doi ten duoc " + w.dest);
                    return;
                }
                state[w.path] = w.sha256;
            }
            self._saveMeta(part, manifestText, etag, state);
            self._sweep(live, manifest);
            // Có file mới trên đĩa -> đánh dấu để _require nạp lại ngay trong
            // phiên này, kể cả khi phần này đã được require từ trước.
            self._dirty[part.remote] = true;
            cc.log("CdnUpdater: " + part.remote + " cap nhat " + written.length + " file");
            done();
        };

        var fetchOne = function (f) {
            var url = self._blobUrl(part, f.sha256 + self._ext(f.path));

            self._request(url, { timeout: self.BLOB_TIMEOUT_MS, binary: true }, function (status, data) {
                active--;
                if (bailed) return;

                // Ba nhánh dưới đây đều THỬ LẠI chứ không bỏ cuộc ngay: status 0
                // (mất sóng chốc lát / quá hạn), độ dài lệch và sha256 lệch đều là
                // triệu chứng của một phản hồi bị cắt giữa chừng. Cạn quỹ thì retry()
                // tự gọi fail(), nên đường bỏ cuộc vẫn còn nguyên.
                if (status !== 200 || !data) {
                    retry(f, "blob " + f.path + " -> status " + status);
                    return;
                }
                if (f.size && data.length !== f.size) {
                    retry(f, "blob " + f.path + " dai " + data.length + " byte, manifest noi " + f.size);
                    return;
                }
                // Kiểm băm TRƯỚC khi ghi, không phải sau: ghi rồi mới kiểm thì
                // đã tốn một vòng I/O cho dữ liệu chắc chắn vứt đi.
                var got = Sha256.hex(data);
                if (got !== f.sha256) {
                    retry(f, "blob " + f.path + " sha256 " + got + ", manifest noi " + f.sha256);
                    return;
                }

                var dest = live + f.path;
                self._ensureParent(dest);
                var tmp = dest + ".tmp";
                // Ghi hỏng là chuyện của ĐĨA (hết chỗ, không có quyền), thử lại
                // lần nữa cũng hỏng y hệt — bỏ cuộc luôn, đừng đốt quỹ.
                if (!jsb.fileUtils.writeDataToFile(data, tmp)) {
                    fail("khong ghi duoc " + tmp);
                    return;
                }

                written.push({ tmp: tmp, dest: dest, path: f.path, sha256: f.sha256 });
                bytesDone += data.length;
                if (onProgress) onProgress(bytesDone, bytesTotal);

                pump();
            });
        };

        // Giữ đủ PARALLEL lượt bay cùng lúc, lượt nào xong thì kéo file kế tiếp
        // vào chỗ trống. Mọi callback đều chạy trên luồng cocos nên không cần
        // khoá: `cursor` và `active` không bao giờ bị hai bên sờ cùng lúc.
        var pump = function () {
            if (bailed) return;
            if (ctl.cancelled) {
                fail("huy");
                return;
            }
            while (active < self.BLOB_PARALLEL && cursor < need.length) {
                active++;
                fetchOne(need[cursor++]);
            }
            // Hết file để phát VÀ không còn lượt nào đang bay -> xong.
            if (active === 0) finish();
        };

        pump();
    },

    // ------------------------------------------------------------------ gói mảnh

    /**
     * Áp manifest bằng GÓI MẢNH. Trả về true nếu đã nhận việc (xong hay hỏng đều
     * tự gọi done), false nếu gói không dùng được — bên gọi rơi về đường từng file.
     *
     * Khác đường từng file ở ba chỗ, đúng ba chỗ đã làm Galaxy Wing đốt 860
     * request mỗi máy:
     *
     *   1. Tải theo MẢNH: chỉ những mảnh có chứa file còn thiếu. Mỗi mảnh về là
     *      cắt ra từng file theo bảng offset, kiểm sha256 TỪNG FILE (đúng sha mà
     *      state.json sẽ ghi) rồi ghi vào staging/<path>.
     *   2. Giữ tiến độ: staging.json ghi path -> sha256 của file đã cắt xong, ghi
     *      lại sau mỗi mảnh. Mất mạng hay app bị giết thì lần sau đọc bảng đó,
     *      file nào còn trên đĩa với đúng sha thì khỏi tải, chỉ kéo mảnh còn thiếu.
     *      Mảnh đã tải xong mà chưa kịp cắt cũng còn nguyên trong chunks/.
     *      Không như đường từng file, hỏng giữa chừng KHÔNG xoá gì cả.
     *   3. Vẫn được-cả-hoặc-không-gì với live/: chỉ khi đủ file mới đổi tên từng
     *      file từ staging/ sang live/, nên live/ không bao giờ là bản lai giữa
     *      hai version.
     *
     * Đường đi của một mảnh (từ 27/09): jsb.Downloader kéo thẳng xuống file
     * chunks/<sha>.bin trên luồng riêng của Java, báo tiến độ theo BYTE (XHR bản
     * JSB không có onprogress nên thanh % trước đây nhảy từng mảnh), rồi JS đọc
     * file lên, cắt + băm theo khối, mỗi khung tiêu tối đa UNPACK_BUDGET_MS rồi
     * nhường. Trong lúc cắt mảnh này, mảnh kế đã tải — nhưng chỉ đi trước MỘT
     * mảnh, để lúc mạng nhanh hơn máy thì không chất đống file mảnh chưa cắt.
     *
     * Không kiểm sha của cả mảnh: sha từng file đã phủ hết byte trong mảnh, kiểm
     * thêm là băm 1 MB hai lần trên máy yếu. Mảnh lệch độ dài hay có file lệch sha
     * đều coi là mảnh hỏng, xoá file mảnh, thử lại mảnh đó.
     */
    _applyBundle: function (part, manifest, manifestText, etag, state, need, onProgress, done, ctl) {
        var self = this;
        var live = part.target;
        var staging = part.local + "staging/";
        var indexPath = part.local + "staging.json";
        var chunkDir = part.local + "chunks/";
        ctl = ctl || { cancelled: false };
        var t0 = Date.now();

        var bundle = manifest.bundle;
        var chunks = bundle && bundle.chunks;
        if (!chunks || !chunks.length) {
            cc.error("CdnUpdater: " + part.remote + " bundle rong, dung duong tung file");
            return false;
        }

        // path -> mục manifest của file CẦN (sha256 đích, size).
        var want = {};
        for (var i = 0; i < need.length; i++) want[need[i].path] = need[i];
        var byPath = {};
        for (i = 0; i < manifest.files.length; i++) byPath[manifest.files[i].path] = manifest.files[i];

        // Kiểm gói trước khi đụng mạng: mảnh nào trỏ file không có trong manifest,
        // lệch size, hay offset vượt mảnh là gói hỏng — thà tải từng file còn hơn
        // cắt ra rác rồi kiểm sha trượt hàng loạt.
        for (var c = 0; c < chunks.length; c++) {
            var ch = chunks[c];
            if (!ch || typeof ch.sha256 !== "string" || !(ch.size > 0) || !ch.files || !ch.files.length) {
                cc.error("CdnUpdater: " + part.remote + " bundle manh " + c + " thieu sha256/size/files, dung duong tung file");
                return false;
            }
            for (var k = 0; k < ch.files.length; k++) {
                var cf = ch.files[k];
                var mf = cf && byPath[cf.path];
                if (!mf || !(cf.offset >= 0) || mf.size !== cf.size || cf.offset + cf.size > ch.size) {
                    cc.error("CdnUpdater: " + part.remote + " bundle manh " + c + " muc " + k + " khong khop manifest, dung duong tung file");
                    return false;
                }
            }
        }

        // File đã cắt xong từ lần trước: chỉ tin khi còn trên đĩa VÀ sha vẫn là
        // sha manifest hiện tại đòi (publish giữa chừng thì sha đổi, file cũ bỏ).
        var staged = this._readStaged(indexPath);
        var have = {};
        for (var p in want) {
            if (!want.hasOwnProperty(p)) continue;
            if (staged[p] === want[p].sha256 && jsb.fileUtils.isFileExist(staging + p)) have[p] = true;
        }

        // Chọn mảnh: mảnh nào chứa ít nhất một file cần mà chưa có trong staging.
        var todo = [];
        var covered = {};
        var bytesTotal = 0;
        for (c = 0; c < chunks.length; c++) {
            var pick = false;
            for (k = 0; k < chunks[c].files.length; k++) {
                var fp = chunks[c].files[k].path;
                if (!want[fp]) continue;
                covered[fp] = true;
                if (!have[fp]) pick = true;
            }
            if (pick) {
                todo.push(chunks[c]);
                bytesTotal += chunks[c].size;
            }
        }
        for (p in want) {
            if (want.hasOwnProperty(p) && !covered[p]) {
                cc.error("CdnUpdater: " + part.remote + " bundle khong co " + p + ", dung duong tung file");
                return false;
            }
        }

        jsb.fileUtils.createDirectory(staging);
        jsb.fileUtils.createDirectory(chunkDir);

        // Trạng thái từng mảnh: 0 chờ tải, 1 đang tải, 2 đã nằm trong chunks/,
        // 4 đang cắt, 3 đã cắt xong. Mảnh cắt hỏng quay về 0 (xoá file, tải lại).
        var st = [];
        var tries = [];
        for (i = 0; i < todo.length; i++) { st.push(0); tries.push(0); }
        var bytesDone = 0;     // mảnh đã cắt xong
        var bytesLanded = 0;   // đã nằm trong chunks/, chưa cắt xong
        var partial = 0;       // byte đang về của mảnh đang tải
        var downloading = false;
        var unpacking = false;
        var stopped = false;

        var report = function () {
            if (onProgress) onProgress(Math.min(bytesDone + bytesLanded + partial, bytesTotal), bytesTotal);
        };

        var fail = function (why) {
            if (stopped) return;
            stopped = true;
            // KHÔNG xoá staging/ hay chunks/: đó chính là tiến độ để lần sau tải tiếp.
            cc.error("CdnUpdater: " + part.remote + " dung tai - " + why + ", giu staging de tai tiep");
            self._track("cdn_part_fail", part.name);
            done();
        };

        var cancelled = function () {
            if (!ctl.cancelled) return false;
            if (!stopped) {
                stopped = true;
                cc.log("CdnUpdater: " + part.remote + " huy tai theo yeu cau, giu staging de tai tiep");
                done();
            }
            return true;
        };

        var finish = function () {
            if (stopped) return;
            stopped = true;
            jsb.fileUtils.createDirectory(live);
            for (var q in want) {
                if (!want.hasOwnProperty(q)) continue;
                var dest = live + q;
                self._ensureParent(dest);
                // renameFile bản 2 tham số tự xoá đích nếu đã có.
                if (!jsb.fileUtils.renameFile(staging + q, dest)) {
                    stopped = false;
                    fail("khong doi ten duoc " + dest);
                    return;
                }
                state[q] = want[q].sha256;
            }
            self._saveMeta(part, manifestText, etag, state);
            self._sweep(live, manifest);
            self._removeTree(staging);
            self._removeTree(chunkDir);
            jsb.fileUtils.removeFile(indexPath);
            self._dirty[part.remote] = true;
            cc.log("CdnUpdater: " + part.remote + " cap nhat " + need.length + " file qua " + todo.length + " manh trong " + (Date.now() - t0) + " ms");
            self._track("cdn_part_done", part.name);
            done();
        };

        var chunkFile = function (ch) { return chunkDir + ch.sha256 + ".bin"; };

        // Mảnh i hỏng (tải lỗi, lệch dài, lệch sha): đợi rồi phát lại.
        var retry = function (i, why, again) {
            tries[i]++;
            var label = "manh " + (i + 1) + "/" + todo.length + " " + why;
            if (tries[i] > self.CHUNK_RETRY) {
                fail(label + " (da thu " + tries[i] + " lan)");
                return;
            }
            var wait = self.CHUNK_RETRY_WAIT_MS[Math.min(tries[i], self.CHUNK_RETRY_WAIT_MS.length) - 1];
            cc.log("CdnUpdater: " + part.remote + " thu lai " + label + " sau " + wait + " ms");
            // Nhịp tiến độ không đổi số nhưng nói với bên ngoài "vẫn sống".
            report();
            self._later(wait, again);
        };

        var pumpDownload = function () {
            if (stopped || downloading || cancelled()) return;
            var landed = 0, i;
            for (i = 0; i < st.length; i++) if (st[i] === 2) landed++;
            // Chỉ đi trước một mảnh so với việc cắt: đã có một mảnh nằm chờ cắt
            // (ngoài mảnh đang cắt) thì chưa phát mảnh mới.
            if (landed >= 1) return;
            for (i = 0; i < st.length && st[i] !== 0; i++) { /* tìm mảnh chờ đầu tiên */ }
            if (i >= st.length) return;
            var idx = i;
            var ch = todo[idx];
            var file = chunkFile(ch);
            if (jsb.fileUtils.isFileExist(file)) {
                // Còn từ lần trước (app bị giết lúc chưa kịp cắt). Cắt sẽ kiểm lại
                // độ dài + sha; sai thì xoá và tải lại.
                land(idx);
                return;
            }
            st[idx] = 1;
            downloading = true;
            partial = 0;
            ch._t0 = Date.now();
            self._fetchChunkFile(self._blobUrl(part, ch.sha256 + ".bin"), file, part.remote + "/" + ch.sha256,
                function (got) {
                    partial = Math.min(got, ch.size);
                    report();
                },
                function (err) {
                    downloading = false;
                    partial = 0;
                    if (stopped || cancelled()) return;
                    if (err) {
                        st[idx] = 0;
                        jsb.fileUtils.removeFile(file);
                        retry(idx, err, pumpDownload);
                        return;
                    }
                    land(idx);
                });
        };

        var land = function (idx) {
            st[idx] = 2;
            todo[idx]._t1 = Date.now();
            bytesLanded += todo[idx].size;
            report();
            // Cắt trước rồi mới phát mảnh kế: cắt đánh dấu "đang cắt" nên mảnh
            // vừa nằm không còn bị đếm là "chờ cắt", và mảnh kế được phát ngay.
            pumpUnpack();
            pumpDownload();
        };

        var pumpUnpack = function () {
            if (stopped || unpacking || cancelled()) return;
            var i;
            for (i = 0; i < st.length && st[i] !== 2; i++) { /* mảnh đã nằm sẵn đầu tiên */ }
            if (i >= st.length) return;
            unpacking = true;
            st[i] = 4;
            todo[i]._t1 = todo[i]._t1 || Date.now();
            todo[i]._frames = 0;
            self._unpackChunkSliced(todo[i], chunkFile(todo[i]), want, have, staging, staged, indexPath, ctl, function (why) {
                unpacking = false;
                bytesLanded -= todo[i].size;
                if (stopped || cancelled()) return;
                if (why) {
                    jsb.fileUtils.removeFile(chunkFile(todo[i]));
                    st[i] = 0;
                    retry(i, why, function () { pumpUnpack(); pumpDownload(); });
                    return;
                }
                jsb.fileUtils.removeFile(chunkFile(todo[i]));
                st[i] = 3;
                bytesDone += todo[i].size;
                // Một dòng mỗi mảnh: tải bao lâu, cắt + băm bao lâu và qua bao
                // nhiêu khung. Cách duy nhất soi được bộ tải trên bản release.
                var ch = todo[i];
                cc.log("CdnUpdater: " + part.remote + " manh " + (i + 1) + "/" + todo.length + " " + ch.size + " byte: tai "
                    + (ch._t1 && ch._t0 ? ch._t1 - ch._t0 : -1) + " ms, cat " + (Date.now() - (ch._t1 || 0)) + " ms qua "
                    + (ch._frames || 0) + " khung");
                report();
                for (var j = 0; j < st.length; j++) if (st[j] !== 3) break;
                if (j >= st.length) {
                    finish();
                    return;
                }
                pumpUnpack();
                pumpDownload();
            });
        };

        // Báo có byte sắp về ngay từ đầu (lý do xem đường từng file). Không còn
        // gì để tải (mọi file đã nằm sẵn trong staging/) thì đi thẳng tới finish.
        if (!todo.length) {
            finish();
            return true;
        }
        report();
        pumpDownload();
        return true;
    },

    /**
     * Cắt một mảnh (đã nằm trong file `file`) ra từng file cần, kiểm sha256, ghi
     * staging/<path>, cập nhật bảng staging.json, rồi cb(null); mảnh hỏng thì
     * cb(lý do) — file đã cắt ổn TRƯỚC đó trong cùng mảnh thì giữ, lần thử sau
     * khỏi cắt lại.
     *
     * Băm theo khối HASH_BLOCK và nhường khung khi hết UNPACK_BUDGET_MS (xem
     * ghi chú ở hằng số). Huỷ giữa chừng (ctl.cancelled) thì cb("huy").
     *
     * Cắt bằng ArrayBuffer.slice thành buffer MỚI chứ không tạo view lệch offset:
     * writeDataToFile bản JSB ghi từ byte 0 của cả buffer, đưa view vào là ghi
     * nguyên mảnh vào mỗi file.
     */
    _unpackChunkSliced: function (ch, file, want, have, staging, staged, indexPath, ctl, cb) {
        var self = this;
        var data = jsb.fileUtils.getDataFromFile(file);
        if (!data || !data.length) {
            cb("khong doc duoc file manh");
            return;
        }
        if (data.length !== ch.size) {
            cb("dai " + data.length + " byte, manifest noi " + ch.size);
            return;
        }
        var base = data.byteOffset || 0;
        var k = 0;
        var hasher = null;
        var pos = 0;
        var step = function () {
            // Huỷ giữa chừng: báo về để lượt đóng lại (done cho người đợi). File
            // đã cắt xong trước đó vẫn nằm trong staging/, file mảnh còn nguyên.
            if (ctl.cancelled) {
                cb("huy");
                return;
            }
            var t0 = Date.now();
            while (k < ch.files.length) {
                var cf = ch.files[k];
                var mf = want[cf.path];
                if (!mf || have[cf.path]) {
                    k++;
                    continue;
                }
                if (!hasher) {
                    hasher = Sha256.create();
                    pos = 0;
                }
                while (pos < cf.size) {
                    var n = Math.min(self.HASH_BLOCK, cf.size - pos);
                    hasher.update(data, cf.offset + pos, cf.offset + pos + n);
                    pos += n;
                    if (Date.now() - t0 >= self.UNPACK_BUDGET_MS) {
                        ch._frames = (ch._frames || 0) + 1;
                        self._later(0, step);
                        return;
                    }
                }
                var got = hasher.hex();
                hasher = null;
                if (got !== mf.sha256) {
                    cb("file " + cf.path + " sha256 " + got + ", manifest noi " + mf.sha256);
                    return;
                }
                var piece = new Uint8Array(data.buffer.slice(base + cf.offset, base + cf.offset + cf.size));
                var dest = staging + cf.path;
                self._ensureParent(dest);
                if (!jsb.fileUtils.writeDataToFile(piece, dest + ".tmp") || !jsb.fileUtils.renameFile(dest + ".tmp", dest)) {
                    cb("khong ghi duoc " + dest);
                    return;
                }
                staged[cf.path] = mf.sha256;
                have[cf.path] = true;
                k++;
                if (Date.now() - t0 >= self.UNPACK_BUDGET_MS) {
                    ch._frames = (ch._frames || 0) + 1;
                    self._later(0, step);
                    return;
                }
            }
            self._writeStaged(indexPath, staged);
            cb(null);
        };
        step();
    },

    // jsb.Downloader dùng chung cho mọi mảnh của mọi phần; tạo lười vì lúc
    // init() binding có thể chưa sẵn. identifier -> { onBytes, cb } của task.
    _dl: null,
    _dlTasks: {},

    /**
     * Bộ tải file của engine (cocos2d-x 3.17, jsb_cocos2dx_network_auto.cpp):
     * kéo trên luồng Java (loopj AsyncHttpClient), ghi <dest><suffix> rồi đổi tên,
     * callback về luồng cocos. null khi JSB không có binding — rơi về XHR.
     * timeoutInSeconds là hạn IM LẶNG của socket, không phải hạn cả file.
     */
    _downloader: function () {
        if (this._dl) return this._dl;
        if (typeof jsb === "undefined" || typeof jsb.Downloader !== "function") return null;
        var self = this;
        var dl = new jsb.Downloader({
            countOfMaxProcessingTasks: 2,
            timeoutInSeconds: Math.round(this.CHUNK_TIMEOUT_MS / 1000),
            tempFileNameSuffix: ".part"
        });
        dl.setOnTaskProgress(function (task, bytes, got, total) {
            var t = self._dlTasks[task.identifier];
            if (t && t.onBytes) t.onBytes(got, total);
        });
        dl.setOnFileTaskSuccess(function (task) {
            var t = self._dlTasks[task.identifier];
            if (!t) return;
            delete self._dlTasks[task.identifier];
            t.cb(null);
        });
        dl.setOnTaskError(function (task, code, inner, msg) {
            var t = self._dlTasks[task.identifier];
            if (!t) return;
            delete self._dlTasks[task.identifier];
            t.cb("loi " + code + "/" + inner + " " + msg);
        });
        this._dl = dl;
        return dl;
    },

    /**
     * Kéo một mảnh về file `dest`. onBytes(got, total) theo byte trong lúc về
     * (chỉ khi có jsb.Downloader); cb(null) khi file đã nằm đúng chỗ, cb(lý do)
     * khi lỗi. Đường XHR chỉ là dự phòng: về bộ nhớ rồi ghi, không có tiến độ.
     */
    _fetchChunkFile: function (url, dest, id, onBytes, cb) {
        var self = this;
        var dl = this._downloader();
        if (dl) {
            this._dlTasks[id] = { onBytes: onBytes, cb: cb };
            dl.createDownloadFileTask(url, dest, id);
            return;
        }
        this._request(url, { timeout: this.CHUNK_TIMEOUT_MS, binary: true }, function (status, data) {
            if (status !== 200 || !data) {
                cb("status " + status);
                return;
            }
            self._ensureParent(dest);
            if (!jsb.fileUtils.writeDataToFile(data, dest)) {
                cb("khong ghi duoc " + dest);
                return;
            }
            cb(null);
        });
    },

    _readStaged: function (indexPath) {
        if (!jsb.fileUtils.isFileExist(indexPath)) return {};
        try {
            var v = JSON.parse(jsb.fileUtils.getStringFromFile(indexPath));
            return (v && typeof v === "object") ? v : {};
        } catch (e) {
            return {};
        }
    },

    _writeStaged: function (indexPath, staged) {
        // Ghi .tmp rồi đổi tên: app bị giết đúng lúc ghi thì bảng cũ vẫn nguyên,
        // tệ nhất là tải lại một mảnh chứ không phải một bảng JSON cụt.
        jsb.fileUtils.writeStringToFile(JSON.stringify(staged), indexPath + ".tmp");
        jsb.fileUtils.renameFile(indexPath + ".tmp", indexPath);
    },

    /** Xoá cả cây thư mục. Engine không có removeDirectory thì xoá từng file. */
    _removeTree: function (dir) {
        if (jsb.fileUtils.removeDirectory) {
            jsb.fileUtils.removeDirectory(dir);
            return;
        }
        var stack = [dir];
        while (stack.length) {
            var d = stack.pop();
            var entries = jsb.fileUtils.listFiles(d);
            if (!entries) continue;
            for (var j = 0; j < entries.length; j++) {
                var e = entries[j];
                if (e.charAt(e.length - 1) === "/") {
                    var tail = e.slice(0, -1);
                    tail = tail.slice(tail.lastIndexOf("/") + 1);
                    if (tail !== "." && tail !== "..") stack.push(e);
                } else {
                    jsb.fileUtils.removeFile(e);
                }
            }
        }
    },

    /**
     * Địa chỉ một blob (file lẻ hay mảnh). Manifest luôn hỏi worker, còn blob thì
     * đổi được gốc qua config KV `blobBaseUrl` — đường đi sang hosting tĩnh sau
     * này mà không cần APK mới. Trống hoặc chưa có config thì dùng worker.
     */
    _blobUrl: function (part, name) {
        var base = this.BASE_URL;
        try {
            if (typeof JsonRemoteConfig !== "undefined" && JsonRemoteConfig.getInstance) {
                var cfg = JsonRemoteConfig.getInstance().blobBaseUrl;
                if (cfg && typeof cfg === "string") base = cfg.replace(/\/+$/, "");
            }
        } catch (e) { /* config chưa sẵn sàng: dùng worker */ }
        return base + "/" + part.remote + "/blobs/" + name;
    },

    /** Gọi fn sau ms. Môi trường nào không có setTimeout thì gọi ngay. */
    _later: function (ms, fn) {
        if (typeof setTimeout === "function") setTimeout(fn, ms);
        else fn();
    },

    /** Sự kiện PostHog cho lượt tải phần game; thiếu Analytics thì thôi. */
    _track: function (event, item) {
        try {
            if (typeof Analytics !== "undefined" && Analytics && Analytics.logEvent) Analytics.logEvent(event, item);
        } catch (e) { /* analytics không được làm hỏng lượt tải */ }
    },

    // ------------------------------------------------------------------ đọc/ghi meta

    /**
     * Trạng thái hiện tại của một phần: manifest đã áp, etag của nó, và bảng
     * path -> sha256 của file đang thực sự nằm trên máy.
     *
     * Ưu tiên thư mục trên máy; chưa có thì lấy bản nướng trong APK. Chính chỗ
     * rơi về seed này làm cho LẦN ĐẦU mở app cũng chỉ tốn một round-trip 304
     * thay vì tải lại toàn bộ phần vỏ mà máy đã có sẵn trong APK.
     */
    _readMeta: function (part) {
        var etag = this._readFirst([part.metaDir + "manifest.etag", part.seed && part.seed + "manifest.etag"]);
        var stateText = this._readFirst([part.metaDir + "state.json", part.seed && part.seed + "state.json"]);

        var state = {};
        if (stateText) {
            try {
                state = JSON.parse(stateText) || {};
            } catch (e) {
                cc.error("CdnUpdater: state.json cua " + part.remote + " hong, coi nhu rong");
                state = {};
            }
        }
        return { etag: etag ? etag.replace(/^\s+|\s+$/g, "") : null, state: state };
    },

    _saveMeta: function (part, manifestText, etag, state) {
        jsb.fileUtils.createDirectory(part.metaOut);
        jsb.fileUtils.writeStringToFile(manifestText, part.metaOut + "manifest.json");
        jsb.fileUtils.writeStringToFile(JSON.stringify(state), part.metaOut + "state.json");
        // ETag rỗng thì đừng ghi file rỗng: lần sau đọc ra "" rồi gửi
        // If-None-Match rỗng, server trả 200 và tải lại toàn bộ.
        if (etag)
            jsb.fileUtils.writeStringToFile(etag, part.metaOut + "manifest.etag");
    },

    _readFirst: function (paths) {
        for (var i = 0; i < paths.length; i++) {
            // null = tầng đó không tồn tại với phần này (game cloud không có
            // seed). Bỏ qua chứ đừng nối chuỗi ra "nullmanifest.json".
            if (!paths[i]) continue;
            if (!jsb.fileUtils.isFileExist(paths[i])) continue;
            var s = jsb.fileUtils.getStringFromFile(paths[i]);
            if (s) return s;
        }
        return null;
    },

    // ---------------------------------------------------------------------- dọn dẹp

    /**
     * Manifest là chân lý: dưới live/, file nào manifest không nhắc tới thì
     * xoá. Đây là cách duy nhất dọn được file đã đổi tên hoặc bị gỡ khỏi phần
     * này — không có nó thì live/ chỉ phình ra, và tệ hơn, một file cũ còn sót
     * vẫn nằm trước assets trong search path.
     *
     * Luật sạch tuyệt đối vì manifest.json và state.json nằm NGOÀI live/. Đó là
     * toàn bộ lý do có tầng live/.
     */
    _sweep: function (live, manifest) {
        var keep = {};
        for (var i = 0; i < manifest.files.length; i++)
            keep[live + manifest.files[i].path] = true;

        var stack = [live];
        while (stack.length) {
            var dir = stack.pop();
            var entries = jsb.fileUtils.listFiles(dir);
            if (!entries) continue;
            for (var j = 0; j < entries.length; j++) {
                var e = entries[j];
                if (e.charAt(e.length - 1) === "/") {
                    var tail = e.slice(0, -1);
                    tail = tail.slice(tail.lastIndexOf("/") + 1);
                    if (tail === "." || tail === "..") continue;
                    stack.push(e);
                } else if (!keep[e]) {
                    jsb.fileUtils.removeFile(e);
                }
            }
        }
    },

    // ------------------------------------------------------------------ tiện ích nhỏ

    /** "src/UI/GUIs.js" -> ".jsc". Blob luôn mang đuôi của file đích. */
    _ext: function (path) {
        var dot = path.lastIndexOf(".");
        return dot === -1 ? "" : path.slice(dot);
    },

    _ensureParent: function (fullPath) {
        var cut = fullPath.lastIndexOf("/");
        if (cut > 0) jsb.fileUtils.createDirectory(fullPath.slice(0, cut));
    },

    /**
     * Một GET. cb(status, data, etag) — status 0 nghĩa là lỗi mạng hoặc quá hạn.
     *
     * Cờ `finished` không thừa: XHR bản native chỉ bắn onerror khi lỗi mạng và
     * chỉ bắn ontimeout khi quá hạn, onreadystatechange không chạy; bản web thì
     * onreadystatechange chạy ở cả bốn readyState. Không có cờ thì hoặc gọi lại
     * nhiều lần, hoặc không bao giờ gọi. (Cùng lý do với HttpUtils._getRaw.)
     */
    _request: function (url, opts, cb) {
        var finished = false;
        var settle = function (status, data, etag) {
            if (finished) return;
            finished = true;
            cb(status, data, etag || null);
        };

        var xhr = cc.loader.getXMLHttpRequest();
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            if (xhr.status !== 200) {
                settle(xhr.status, null, null);
                return;
            }
            var etag = null;
            try {
                etag = xhr.getResponseHeader("etag") || xhr.getResponseHeader("ETag");
            } catch (e) {
                etag = null;
            }
            if (opts.binary) {
                var buf = xhr.response;
                settle(200, buf ? new Uint8Array(buf) : null, etag);
            } else {
                settle(200, xhr.responseText, etag);
            }
        };
        xhr.onerror = function () { settle(0, null, null); };
        xhr.ontimeout = function () { settle(0, null, null); };
        xhr.onabort = function () { settle(0, null, null); };
        xhr.timeout = opts.timeout;
        xhr.open("GET", url, true);
        if (opts.binary) xhr.responseType = "arraybuffer";
        // Gửi được ETag cũ là gửi. Không có (lần đầu, chưa có seed) thì bỏ
        // trống và nhận 200 — đúng một lần, sau đó có etag để dùng mãi.
        if (opts.etag) xhr.setRequestHeader("If-None-Match", opts.etag);
        xhr.send();
    }
};
