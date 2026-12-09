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
 *
 * API cho game (12/2026) — tải GÓI PHỤ trong lúc chơi, không giật:
 *   CdnUpdater.fetchPart(name, opts, onProgress, cb)   tải phần con (nhóm `lazy` trong
 *                                                     cdn-parts.json, hoặc tập file bất kỳ)
 *   CdnUpdater.hasPart(name, opts)                     đã đủ trên máy chưa
 *   CdnUpdater.cancelPart(name)                        huỷ (giữ phần đã tải)
 * Chữ ký, mã lỗi, cách khai: xem khối "phần con (API)" dưới cancelGame.
 *
 * Luồng chính: cắt mảnh / băm / ghi đi qua jsb.cdnNative (luồng nền, APK từ 12/2026)
 * nếu có; APK cũ thì chia khung theo ngân sách UNPACK_BUDGET_MS (xem _slice).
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
    GAME_TIMEOUT_BLIND_MS: 8000,
    // 12/2026: 12 -> 8 s, thử lại MỘT lần sau 1 s nếu hụt kiểu chập chờn (quá hạn,
    // 5xx) — mạng treo thì tổng ~17 s là báo "cần mạng" (anh 02/12: "không có mạng thì
    // phải chờ bao lâu?"). Lỗi TỨC THÌ (INSTANT_FAIL_MS: không mạng, DNS hỏng, bị từ
    // chối) thì không thử lại, báo ngay. Manifest qua worker có gzip (Manor _dev
    // 184 KB -> 40 KB, Galaxy Wing 327 -> 67 KB): 8 s đủ từ ~10 KB/s.
    MANIFEST_RETRY_WAIT_MS: [1000],
    // Request hỏng KHÔNG có phản hồi HTTP nào (status 0), chưa nhận byte nào, trong
    // vòng bấy nhiêu ms kể từ lúc gửi = lỗi mạng TỨC THÌ (máy bay, không mạng, DNS
    // không phân giải, bị từ chối): thử lại là vô ích -> dừng ngay, lý do "offline".
    // Không hỏi Java xem có mạng không (APK cũ: gọi hàm Java không có là treo), chỉ
    // dựa vào chính kết quả request.
    INSTANT_FAIL_MS: 2000,
    // Chỉ chạm tới khi thật sự CÓ bản mới. File .jsc cỡ vài chục KB nên 10 giây
    // là rộng rãi; để 20 thì lần mạng hỏng nào cũng treo màn hình 20 giây.
    BLOB_TIMEOUT_MS: 10000,
    // ...cộng thêm theo cỡ file: XHR bản JSB đếm hạn TỔNG (MinXmlHttpRequest::update
    // cộng dt), không phải hạn im lặng, nên file 500 KB ở 50 KB/s với hạn cứng 10 s
    // là không bao giờ về. Hạn = BLOB_TIMEOUT_MS + size / BLOB_MIN_RATE (byte/ms,
    // 16 = ~16 KB/s), trần BLOB_TIMEOUT_MAX_MS (dưới FLIGHT_SILENCE_MAX_MS).
    BLOB_MIN_RATE: 16,
    BLOB_TIMEOUT_MAX_MS: 45000,
    // Blob rụng thì đợi bấy nhiêu rồi mới xếp lại hàng (mất sóng chốc lát).
    BLOB_RETRY_WAIT_MS: 1500,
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
    // Hạn IM LẶNG của socket khi kéo một mảnh bằng jsb.Downloader (loopj
    // setTimeout = connect + read timeout): CHỈ nổ khi bấy nhiêu giây liền không
    // có byte nào, mảnh to cỡ nào trên mạng chậm cỡ nào cũng không sao miễn byte
    // còn về. Trước 12/2026 là 60 s — dài hơn đồng hồ canh 30 s ở sảnh, nên mạng
    // đứng 30-60 s là sảnh báo DOWNLOAD FAILED trong khi lượt tải vẫn sống (review
    // 02/12). 20 s rồi thử lại (CHUNK_RETRY, có nhịp "còn sống") thì không còn cảnh đó.
    // Đường XHR dự phòng (không có jsb.Downloader) đếm hạn TỔNG: dùng hạn theo cỡ
    // như blob lẻ (_chunkXhrTimeout).
    //
    // 02/12 lần 2: 20 -> 12 s, để trong hạn im lặng cả lượt (FLIGHT_SILENCE_MAX_MS
    // 20 s) vẫn còn một lần thử lại.
    CHUNK_TIMEOUT_MS: 12000,
    // Lưới JS cho chính jsb.Downloader: task không gọi lại, không một byte nào suốt
    // bấy nhiêu ms (DNS treo — loopj không tính DNS vào timeout, lỗi Java nuốt
    // callback) thì coi như hỏng và thử lại bằng task MỚI (định danh mới, callback
    // muộn của task cũ bị bỏ qua).
    CHUNK_GUARD_MS: 16000,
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
    //
    // 02/12 (anh: "tải game ở menu thì giật, app ngoài tải vẫn mượt"): đo lại trên
    // BlueStacks lúc tải PipoRun_dev 10 MB với ngân sách 8 ms: fps rơi 60 -> 48, 64%
    // khung > 20 ms, suốt cả lượt tải. Không phải cú khựng lớn mà là giật ĐỀU: 8 ms
    // băm cộng phần vẽ của menu là tràn khung. Nên: ngân sách 3 ms, khối 4 KB (băm
    // JS trên BlueStacks ~2 KB/ms -> một khối ~2 ms, không vượt ngân sách bao nhiêu),
    // và mọi việc nặng của MỌI lượt tải dùng chung MỘT ngân sách mỗi khung (_slice):
    // sáu blob về cùng lúc không còn là sáu lần 8 ms trong một khung.
    // Đổi lại tải chậm hơn trên máy CHƯA có bộ tải native (APK cũ): đúng ý anh, "APK
    // cũ vẫn tải và chạy được dù giật"; APK mới đi đường native (_native) không tốn
    // gì của luồng chính.
    HASH_BLOCK: 4 * 1024,
    UNPACK_BUDGET_MS: 3,
    // Commit lượt chính (sảnh đợi, thanh 99 %): ngân sách mỗi khung cho vòng đổi tên.
    COMMIT_LOBBY_BUDGET_MS: 8,
    // Game ĐÃ có: lượt chạy tới lúc sắp ghi mà đã quá mốc này từ lúc chạm thì THẢ NỀN
    // (để staging, lần chạm sau ghi) — commit chia lát trên máy yếu mất vài giây, cộng
    // thêm vào là vượt trần vào game PRESENT_MAX_MS (review vòng 10).
    COMMIT_LATE_MS: 7000,
    // Một bước _runJobs dài hơn bấy nhiêu thì ghi log (P7 — đo khung giật do bộ tải).
    SLOW_STEP_MS: 50,
    // Bảng staging.json ghi tối đa mỗi bấy nhiêu (P6).
    STAGE_WRITE_MS: 500,
    // Thùng rác dưới writable path (P4, _removeTree).
    TRASH_DIR: "cdntrash/",
    // Bộ tải native (jsb.cdnNative, Classes/CdnNative.cpp, APK từ 12/2026): đọc mảnh,
    // băm, cắt, ghi file trên luồng nền. Một việc native không gọi lại sau bấy nhiêu
    // thì coi như native hỏng: tắt native cả phiên, làm lại việc đó bằng JS. Native
    // cắt một mảnh 1,4 MB chỉ vài chục ms; 10 giây là rộng mà vẫn ngắn hơn hẳn đồng
    // hồ canh im lặng 30 giây ở sảnh (GUIs.CASUAL_WATCHDOG_MS) — rơi về JS kịp gửi
    // nhịp "vẫn sống" (ctl.ping) trước khi sảnh tưởng lượt tải chết.
    NATIVE_TIMEOUT_MS: 10000,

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
    //
    // 12/2026: 25 s (trước là 75 s). Mỗi lượt giờ có nhịp "còn sống" (ALIVE_PING_MS)
    // nên lượt khoẻ không bao giờ im quá vài giây; lượt im 25 s là lượt đã chết. Và
    // phải NGẮN hơn đồng hồ canh 30 s ở sảnh: sảnh vừa báo FAILED vì lượt treo thì
    // chạm lại phải mở lượt MỚI, không bám vào đúng lượt treo đó để ăn FAILED lần nữa.
    FLIGHT_STALL_MS: 25000,
    // Nhịp "còn sống": trong lúc một lượt đang đợi việc có hạn chắc chắn (manifest,
    // mảnh, blob, native, chờ thử lại), cứ bấy nhiêu ms báo cho sảnh / bên đợi một
    // nhịp không đổi số (onProgress(d, t, true)) để đồng hồ canh không nổ oan. Chỉ báo
    // khi lượt còn có sự kiện THẬT (byte về, file băm/ghi xong, mảnh cắt xong, lên
    // lịch thử lại) trong FLIGHT_SILENCE_MAX_MS gần nhất — mọi việc con đều có hạn
    // ngắn hơn mốc đó, nên im quá mốc là lượt kẹt thật: dừng báo, huỷ lượt, gọi mọi
    // bên đợi (sảnh báo lỗi, fetchPart trả "failed").
    //
    // "Sự kiện thật" = byte về, mảnh nằm xuống, cắt / băm có tiến độ, blob xong.
    // LÊN LỊCH THỬ LẠI và nhịp còn sống KHÔNG tính (review 02/12: tính chúng là giữ
    // sảnh mãi trong lúc mạng chết) — nên 20 s không một byte là lượt bỏ, giữ staging,
    // sảnh báo "cần mạng / thử lại". Đường từng file (XHR không có nhịp byte, một blob
    // to tới BLOB_TIMEOUT_MAX_MS) dùng FLIGHT_SILENCE_BLOB_MS.
    // Đếm theo giờ thật nhưng biết app xuống nền / director.pause (scheduler đứng):
    // hai nhịp cách nhau quá xa là vừa đứng, coi như mới có sự kiện (_alive, EVENT_SHOW).
    ALIVE_PING_MS: 5000,
    FLIGHT_SILENCE_MAX_MS: 20000,
    FLIGHT_SILENCE_BLOB_MS: 50000,
    // Game ĐÃ có trên máy (lượt chạm ô không hỏi mù): người chơi đang đợi vào game,
    // bản đang có chơi được — không bao giờ bị chặn (anh 02/12: "người ta mất mạng thì
    // không bao giờ cho vào game à?"). Trả lời sảnh (vào bản đang có) ngay khi:
    //   - PRESENT_MAX_MS tính từ lúc chạm (trần TỔNG, gồm cả hỏi manifest), hoặc
    //   - PRESENT_STALL_MS không có sự kiện thật, hoặc
    //   - lỗi mảnh / blob đầu tiên.
    // Lúc đó lượt đã có manifest thì KHÔNG bỏ: nó chạy tiếp NỀN (_detach) vào staging/,
    // không bao giờ đụng live/ (game đang chạy trên đó); lần chạm ô sau mới ghi vào game
    // (đường staging sẵn có, chỉ còn đổi tên). Đường JS (APK cũ) chạy nền thì không mở
    // việc cắt / băm mới khi đang ở trong game (_inLobby) — ngân sách 3 ms mỗi khung là
    // của sảnh, không lấy của game; mạng vẫn tải tiếp (luồng Java, gần như không tốn CPU).
    PRESENT_MAX_MS: 8000,
    PRESENT_STALL_MS: 5000,
    // fetchPart dò mạng bằng một XHR manifest (If-None-Match) chạy SONG SONG với lượt
    // tải (_probePart): hỏng (status 0) mà lượt chưa về byte nào -> "offline" ngay. Máy
    // bay thật báo tức thì, DNS hỏng ~4 s, mạng treo hết hạn này — thay vì 16-20 s chờ
    // task jsb.Downloader im (loopj không báo). 8 s chứ không 4 s: mạng 2G kém vẫn kịp
    // một 304 (DNS + TCP + TLS + TTFB), không báo "cần mạng" oan.
    PROBE_TIMEOUT_MS: 8000,
    // Game ĐÃ có: manifest được hỏi tới bấy nhiêu (XHR, hạn tổng) dù sảnh đã vào game ở
    // GAME_TIMEOUT_MS — manifest 200 về chậm (mạng chậm, manifest to) vẫn thành lượt
    // NỀN vào staging thay vì không bao giờ cập nhật (review 02/12, THẤP-1). Dưới hạn
    // im lặng FLIGHT_SILENCE_MAX_MS (XHR không có nhịp byte).
    PRESENT_MANIFEST_MS: 15000,
    // Game CHƯA có, lần hỏi manifest đầu (XHR 8 s) hụt vì quá hạn: lần sau tải manifest
    // bằng jsb.Downloader — có nhịp byte, phân biệt được mạng CHẬM (byte vẫn về, đợi)
    // với mạng TREO (không byte nào trong hạn này -> báo). XHR hạn tổng 8 s × 2 thì mạng
    // < ~8 KB/s không bao giờ lấy nổi manifest Galaxy Wing ~67 KB (review 02/12, TB-1).
    MANIFEST_DL_FIRST_MS: 8000,

    // ----------------------------------------------------------------- công khai

    /**
     * Đọc bảng phân tầng. Gọi một lần, trước mọi thứ khác. Bảng hỏng hoặc thiếu
     * thì updater tự tắt — app chạy nguyên bản APK.
     */
    init: function () {
        this._parts = null;
        this._have = {};
        this._paths = {};
        this._recovered = {};
        this._trashPurge();
        this._testSoak();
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
        // Một dòng cho máy test: bản portal nào đang chạy, APK có bộ tải native không
        // (bản release tắt log C++ của BootCdn, đây là chỗ duy nhất đọc được).
        try {
            if (this._devPkg())
                cc.log("CDNDBG portal v" + this.cdnVersion() + ", jsb.cdnNative " +
                    (typeof jsb.cdnNative === "object" && jsb.cdnNative ? "v" + jsb.cdnNative.version : "khong co") +
                    // APK v8+: BootCdn đối chiếu cây live/ với seed APK (checkLiveSeed) — kết quả + thời gian.
                    (typeof __boot !== "undefined" && __boot && __boot.seedChk !== undefined
                        ? ", seed " + (__boot.seedChk || "-") + " lech " + __boot.seedMiss + " " +
                          ((__boot.seedUs || 0) / 1000).toFixed(2) + " ms" + (__boot.cdnActive ? "" : " (thuan APK)")
                        : ""));
        } catch (e) { /* móc đo: nuốt */ }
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
        var s0 = Date.now(), e0 = this._extMs;
        try {
            this._checkGame(name, cb, onProgress);
        } finally {
            this._slowCb("checkGame " + name, s0, e0);
        }
    },

    _checkGame: function (name, cb, onProgress) {
        var part = this._describe(name);
        if (!part) {
            cb();
            return;
        }
        var self = this;
        this._testWipe(name, part);
        this._testFetch();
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
        // Game ĐÃ có: lượt này là lượt "game đã có" (flight.present) — mất mạng (manifest
        // hỏng tức thì), mạng treo (hạn manifest 4 s), cập nhật dở mà mạng đứt (lỗi mảnh
        // đầu tiên / PRESENT_STALL_MS) đều trả lời ngay để sảnh vào bản đang có (anh 02/12:
        // "người ta mất mạng thì không bao giờ cho vào game à?").
        this._update(part, blind ? this.GAME_TIMEOUT_BLIND_MS : this.GAME_TIMEOUT_MS, onProgress, function (why) {
            // Vừa có thể có file mới nằm xuống đĩa. Bỏ kết quả đã nhớ để lần vẽ
            // lưới kế tiếp hỏi lại — nếu không, huy hiệu đám mây còn nguyên trên
            // ô game người ta vừa tải xong.
            delete self._have[name];
            // why: undefined khi xong / không có gì để tải; "offline" / "failed" khi lượt
            // hỏng (sảnh dùng để báo đúng câu cho game chưa có trên máy).
            cb(why);
        }, blind);
    },

    /**
     * MÓC ĐO CHỈ CHO HAI BẢN APP TEST (DEV_PKGS): ép tải lại TỪ ĐẦU một phần game để đo
     * độ mượt của bộ tải mà không phải `pm clear` cả app (mất hồ sơ test). Máy test
     * không root nên không xoá được games/<Tên>/ từ ngoài; adb lại ghi được vào thư mục
     * ngoài của app:
     *
     *   adb shell "echo PipoRun_dev > /sdcard/Android/data/<gói>/files/cdn_wipe"
     *
     * Lần chạm ô game có tên phần đúng như vậy (hoặc "*") xoá cả games/<Tên>/ (live,
     * meta, staging, chunks) rồi xoá file lệnh — mỗi lệnh ăn đúng một lần. Gói khác
     * không bao giờ đọc file này. Mọi lỗi nuốt im: móc đo không được làm hỏng lượt tải.
     */
    _testWipe: function (name, part) {
        try {
            if (!this._devPkg()) return;
            var pkg = NativeUtils.getPackageNameJS();
            var flag = "/sdcard/Android/data/" + pkg + "/files/cdn_wipe";
            if (!jsb.fileUtils.isFileExist(flag)) return;
            var want = String(jsb.fileUtils.getStringFromFile(flag) || "").replace(/\s+/g, "");
            if (want !== name && want !== "*") return;
            // Đang có lượt tải phần này: để nguyên lệnh cho lần chạm sau.
            if (this._inflight[part.remote]) return;
            this._tunePending = this._testTune(pkg);
            jsb.fileUtils.removeFile(flag);
            this._removeTree(part.local);
            delete this._have[name];
            cc.log("CDNDBG wipe " + part.local);
        } catch (e) { /* móc đo: nuốt */ }
    },

    /**
     * Cùng họ móc đo với _testWipe (chỉ DEV_PKGS, chỉ chạy kèm một lệnh wipe / fetch):
     * file cdn_tune cạnh cdn_wipe chứa JSON vài hằng số để đo so sánh không cần đẩy lại
     * portal, vd {"UNPACK_BUDGET_MS":5} hay {"native":false}. ĂN MỘT LẦN (xoá file) và
     * chỉ áp cho ĐÚNG lượt tải đi kèm (_tuneApply lúc lượt bắt đầu, _tuneRestore lúc
     * xong) — 02/12 móc này từng để native tắt cả phiên, phiên khác mượn máy tải
     * SweetDash bằng đường JS mà không biết. Trả về JSON đã đọc hoặc null.
     */
    _testTune: function (pkg) {
        try {
            var f = "/sdcard/Android/data/" + pkg + "/files/cdn_tune";
            if (!jsb.fileUtils.isFileExist(f)) return null;
            var t = JSON.parse(jsb.fileUtils.getStringFromFile(f));
            jsb.fileUtils.removeFile(f);
            cc.log("CDNDBG tune " + JSON.stringify(t) + " (cho mot luot)");
            return t;
        } catch (e) { return null; /* móc đo: nuốt */ }
    },

    /** Áp tune `t` lên hằng số; trả bản cũ để _tuneRestore trả lại. */
    _tuneApply: function (t) {
        var keys = ["UNPACK_BUDGET_MS", "HASH_BLOCK", "WRITE_INLINE"];
        // Không lưu / trả _nat: native hỏng giữa lượt (_nativeOff) phải tắt luôn cả phiên.
        var saved = { _natTune: this._natTune };
        for (var i = 0; i < keys.length; i++) {
            saved[keys[i]] = this[keys[i]];
            if (typeof t[keys[i]] === "number" && t[keys[i]] > 0)
                this[keys[i]] = (keys[i] === "UNPACK_BUDGET_MS") ? t[keys[i]] : Math.max(64, Math.floor(t[keys[i]]));
        }
        if (t.native === false) this._natTune = true;
        return saved;
    },

    _tuneRestore: function (saved) {
        if (!saved) return;
        for (var k in saved) if (saved.hasOwnProperty(k)) this[k] = saved[k];
        cc.log("CDNDBG tune het luot, tra hang so ve mac dinh");
    },

    /**
     * Móc đo thứ ba (chỉ DEV_PKGS): giả lập "game tải gói phụ lúc đang chơi". File
     * cdn_fetch chứa JSON {"name":"PipoRun","files":["res/PipoRun/bgm/"],"delay":4000}.
     * Lượt chạm ô game kế tiếp, sau `delay` ms (game đã vào), xoá các file đó khỏi
     * live/ + state rồi gọi fetchPart y như game sẽ gọi, ghi log CDNDBG. Ăn một lần.
     */
    /**
     * Móc đo thứ tư (chỉ DEV_PKGS, đọc lúc init): đo rò bộ nhớ của RIÊNG bộ tải ở sảnh,
     * không vào game. File cdn_soak chứa JSON {"n":10,"wipe":"Stack_dev","present":[...],
     * "part":{"name":"ManorMysteries","files":[...]},"parts":5,"cancelAt":800,"delay":15000}.
     * Mỗi vòng: wipe + tải lại `wipe`; `parts` lần fetchPart (lần cuối cho xong, các lần
     * trước cancelPart sau cancelAt ms); checkGame từng game trong `present`; rồi
     * cc.sys.garbageCollect và log "CDNDBG soak vong i/n xong" để adb đo meminfo. Ăn một lần.
     */
    _testSoak: function () {
        try {
            if (!this._devPkg()) return;
            var pkg = NativeUtils.getPackageNameJS();
            var flag = "/sdcard/Android/data/" + pkg + "/files/cdn_soak";
            if (!jsb.fileUtils.isFileExist(flag)) return;
            var t = JSON.parse(jsb.fileUtils.getStringFromFile(flag));
            jsb.fileUtils.removeFile(flag);
            var self = this;
            cc.log("CDNDBG soak bat dau " + JSON.stringify(t));
            this._later(t.delay || 15000, function () { self._soakRound(t, 1); }, false);
        } catch (e) { /* móc đo: nuốt */ }
    },

    _soakRound: function (t, i) {
        var self = this;
        var n = t.n || 10;
        if (i > n) { cc.log("CDNDBG soak xong " + n + " vong"); return; }
        var seq = [];
        if (t.wipe) seq.push(function (next) {
            var part = self._describe(t.wipe);
            if (!part) { next(); return; }
            self._removeTree(part.local);
            delete self._have[t.wipe];
            var s0 = Date.now();
            self.checkGame(t.wipe, function (why) {
                cc.log("CDNDBG soak " + i + " tai lai " + t.wipe + " why=" + why + " " + (Date.now() - s0) + " ms");
                next();
            }, null);
        });
        var addPart = function (k) {
            seq.push(function (next) {
                var real = self._partName(t.part.name);
                var part = real && self._describe(real);
                var sel = part && self._selectPart(part, { files: t.part.files });
                if (!sel || sel.err) { next(); return; }
                var meta = self._readMeta(part);
                for (var q = 0; q < sel.files.length; q++) {
                    jsb.fileUtils.removeFile(part.target + sel.files[q].path);
                    delete meta.state[sel.files[q].path];
                }
                jsb.fileUtils.writeStringToFile(JSON.stringify(meta.state), part.metaOut + "state.json");
                var last = k === (t.parts || 1) - 1;
                self.fetchPart(t.part.name, { files: t.part.files }, null, function (err) {
                    cc.log("CDNDBG soak " + i + " fetchPart " + k + " err=" + err);
                    next();
                });
                if (!last) self._later(t.cancelAt || 800, function () { self.cancelPart(t.part.name); }, false);
            });
        };
        if (t.part) for (var k = 0; k < (t.parts || 1); k++) addPart(k);
        var addPresent = function (name) {
            seq.push(function (next) {
                self.checkGame(name, function (why) { cc.log("CDNDBG soak " + i + " cham " + name + " why=" + why); next(); }, null);
            });
        };
        for (var p = 0; p < (t.present || []).length; p++) addPresent(t.present[p]);
        var j = 0;
        var next = function () {
            if (j < seq.length) {
                var f = seq[j++];
                self._later(300, function () { f(next); }, false);
                return;
            }
            try { if (cc.sys.garbageCollect) cc.sys.garbageCollect(); } catch (e) { /* bỏ qua */ }
            cc.log("CDNDBG soak vong " + i + "/" + n + " xong");
            self._later(t.gap || 5000, function () { self._soakRound(t, i + 1); }, false);
        };
        next();
    },

    _testFetch: function () {
        try {
            if (!this._devPkg()) return;
            var pkg = NativeUtils.getPackageNameJS();
            var flag = "/sdcard/Android/data/" + pkg + "/files/cdn_fetch";
            if (!jsb.fileUtils.isFileExist(flag)) return;
            var t = JSON.parse(jsb.fileUtils.getStringFromFile(flag));
            jsb.fileUtils.removeFile(flag);
            var tune = this._testTune(pkg);
            var self = this;
            if (t.stale) {
                // Giả "game có sẵn nhưng có bản cập nhật": xoá các file đó + mục state +
                // etag NGAY (trước khi lượt chạm này hỏi CDN) -> manifest 200, cần tải lại
                // đúng các file đó trong khi mã game vẫn đủ (hasGame true).
                // {"keep": true}: GIỮ file trong live/ (game chơi được bình thường), chỉ làm
                // lệch sha trong state — đo cập nhật nền lúc ĐANG CHƠI thật. cdn_tune đi kèm
                // (vd {"native": false}) áp cho đúng lượt chạm này.
                var sp = this._describe(this._partName(t.name));
                var ss = sp && this._selectPart(sp, { files: t.files });
                if (!ss || ss.err) { cc.log("CDNDBG stale chon loi"); return; }
                var mm = this._readMeta(sp);
                for (var q = 0; q < ss.files.length; q++) {
                    if (t.keep) {
                        mm.state[ss.files[q].path] = "0000000000000000000000000000000000000000000000000000000000000000";
                        continue;
                    }
                    jsb.fileUtils.removeFile(sp.target + ss.files[q].path);
                    delete mm.state[ss.files[q].path];
                }
                jsb.fileUtils.writeStringToFile(JSON.stringify(mm.state), sp.metaOut + "state.json");
                jsb.fileUtils.removeFile(sp.metaOut + "manifest.etag");
                if (tune) this._tunePending = tune;
                cc.log("CDNDBG stale " + ss.files.length + " file" + (t.keep ? " (giu file)" : "") + (tune ? " tune " + JSON.stringify(tune) : "") + ", cho luot cham nay tai lai");
                return;
            }
            this._later(t.delay || 4000, function () {
                try {
                    var real = self._partName(t.name);
                    var part = real && self._describe(real);
                    var sel = part && self._selectPart(part, { files: t.files });
                    if (!sel || sel.err) { cc.log("CDNDBG fetchPart chon loi " + (sel && sel.err)); return; }
                    var meta = self._readMeta(part);
                    for (var i = 0; i < sel.files.length; i++) {
                        jsb.fileUtils.removeFile(part.target + sel.files[i].path);
                        delete meta.state[sel.files[i].path];
                    }
                    jsb.fileUtils.writeStringToFile(JSON.stringify(meta.state), part.metaOut + "state.json");
                    var t0 = Date.now(), last = -1;
                    var saved = tune ? self._tuneApply(tune) : null;
                    cc.log("CDNDBG fetchPart bat dau " + sel.files.length + " file, native=" + !!self._native());
                    self.fetchPart(t.name, { files: t.files }, function (d, tot, n) {
                        var p = Math.floor(d * 10 / (tot || 1));
                        if (p !== last) { last = p; cc.log("CDNDBG fetchPart tien do " + d + "/" + tot + " (" + n + " file)"); }
                    }, function (err, info) {
                        self._tuneRestore(saved);
                        cc.log("CDNDBG fetchPart xong err=" + err + " info=" + JSON.stringify(info) + " " + (Date.now() - t0) +
                            " ms, hasPart=" + self.hasPart(t.name, { files: t.files }));
                    });
                    // {"twice": true}: gọi chồng lần hai ngay (phải bám lượt đầu, không tải đôi).
                    if (t.twice) {
                        self.fetchPart(t.name, { files: t.files }, null, function (err2, info2) {
                            cc.log("CDNDBG fetchPart#2 xong err=" + err2 + " info=" + JSON.stringify(info2) + " " + (Date.now() - t0) + " ms");
                        });
                    }
                    // {"cancelAt": ms}: cancelPart sau ms.
                    if (t.cancelAt) {
                        self._later(t.cancelAt, function () {
                            cc.log("CDNDBG cancelPart -> " + self.cancelPart(t.name) + " sau " + (Date.now() - t0) + " ms");
                        });
                    }
                } catch (e) { cc.log("CDNDBG fetchPart nem loi " + e); }
            });
        } catch (e) { /* móc đo: nuốt */ }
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
        // Ghi vào game hỏng giữa vòng đổi tên, nhật ký đang giữ: live/ lai -> coi như chưa
        // có cho tới lần chạm sau làm nốt (_update).
        if (this._heldGame[name]) return false;
        if (this._have.hasOwnProperty(name)) return this._have[name];

        var part = this._describe(name);
        if (!part) return (this._have[name] = false);
        // Lần chạm đầu trong phiên: _describe vừa thử làm nốt nhật ký commit và hỏng -> khoá.
        if (this._heldGame[name]) return false;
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

    /**
     * Tên phần game ứng với tên lớp scene, hoặc null.
     *
     * Bản DEV (31/10/2026, anh chốt khi reskin Minesweeper): cdn-parts.json khai thêm
     * mục `<Tên>_dev` (có `devOf`, KHÔNG có `scene` nên vòng dưới không bao giờ khớp
     * nó) thì hai bản app test (DEV_PKGS) mở `cdn/games/<Tên>_dev/` thay cho bản live.
     * Sửa game đang có người chơi mà vẫn thử được trên máy thật: đẩy bản dev, mọi bản
     * app khác vẫn tải `cdn/games/<Tên>/` y nguyên. Anh duyệt xong mới đẩy bản chính.
     */
    gameForScene: function (scene) {
        if (!this._parts || !this._parts.games) return null;
        for (var name in this._parts.games) {
            if (!this._parts.games.hasOwnProperty(name)) continue;
            if (this._parts.games[name].scene !== scene) continue;
            var dev = this._parts.games[name + "_dev"];
            return (dev && dev.devOf === name && this._devPkg()) ? name + "_dev" : name;
        }
        return null;
    },

    DEV_PKGS: ["com.app.test", "com.app.test.portrait"],

    _devPkg: function () {
        if (this._isDevPkg === undefined) {
            try {
                var pkg = typeof NativeUtils !== "undefined" && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : "";
                this._isDevPkg = this.DEV_PKGS.indexOf(pkg) >= 0;
            } catch (e) { this._isDevPkg = false; }
        }
        return this._isDevPkg;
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

        var desc = {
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
        if (!this._recovered) this._recovered = {};
        if (!this._recovered[name]) {
            this._recovered[name] = true;
            this._journalRecover(desc);
            this._seedCheck(desc, name);
        }
        return desc;
    },

    // ------------------------------------------------------- nhật ký commit (THẤP-5)
    //
    // Vòng đổi tên staging/.tmp -> live/ không nguyên tử: app bị giết giữa vòng là live/
    // lai hai bản (mất mạng thì chạy bản lai). Trước vòng ghi <phần>/commit.json (ghi
    // .tmp rồi đổi tên = nguyên tử): danh sách đổi tên + meta đích. Lần đầu chạm tới phần
    // này trong phiên (_describe), còn nhật ký là làm NỐT: mọi file nguồn đã được kiểm đủ
    // trước khi vòng bắt đầu, file nào còn ở chỗ cũ thì đổi tên nốt, rồi ghi meta.

    _journalPath: function (part) { return part.local + "commit.json"; },

    /** manifest.etag đang nằm trên đĩa (chỗ _saveMeta ghi); "" nếu không có. */
    _etagOnDisk: function (part) {
        var t = this._readFirst([part.metaOut + "manifest.etag"]);
        return t ? t.replace(/^\s+|\s+$/g, "") : "";
    },

    /**
     * Ghi nhật ký TRƯỚC vòng đổi tên (ghi .tmp rồi đổi tên = nguyên tử). Ba phần cách nhau
     * "\n": dòng đầu JSON {v: 2, groups, etag, prev, only}; dòng hai = state đích (JSON);
     * phần còn lại = manifest nguyên văn — không bọc qua JSON.stringify (khỏi thoát cả trăm
     * KB mỗi lần, P1). groups: [gốc nguồn, gốc đích, đuôi nguồn, [đường dẫn...]] — nguồn =
     * gốc nguồn + path + đuôi, đích = gốc đích + path. prev = manifest.etag trên đĩa TRƯỚC
     * commit (R1, M4): phiên sau chỉ làm nốt khi etag trên đĩa vẫn là prev (meta chưa ghi)
     * hoặc là etag đích (meta đã ghi xong — etag ghi SAU CÙNG); etag khác hẳn = lượt khác
     * (bộ tải cũ không biết nhật ký) đã ghi bản khác -> nhật ký cũ, bỏ.
     */
    _journalBegin: function (part, groups, manifestText, etag, stateText, only, nNew) {
        try {
            var head = JSON.stringify({ v: 2, groups: groups, etag: etag || null, prev: this._etagOnDisk(part), only: !!only,
                                        nNew: nNew || 0 });
            jsb.fileUtils.createDirectory(part.local);
            return this._writeAtomic(this._journalPath(part), head + "\n" + stateText + "\n" + (only ? "" : manifestText));
        } catch (e) { return false; }
    },

    _journalEnd: function (part) {
        try { jsb.fileUtils.removeFile(this._journalPath(part)); } catch (e) { /* bỏ qua */ }
    },

    _journalRecover: function (part) {
        try {
            var p = this._journalPath(part);
            if (!jsb.fileUtils.isFileExist(p)) return;
            var text = jsb.fileUtils.getStringFromFile(p) || "";
            var a = text.indexOf("\n"), b = a < 0 ? -1 : text.indexOf("\n", a + 1);
            var h = null;
            try { h = (a > 0 && b > a) ? JSON.parse(text.slice(0, a)) : null; } catch (e0) { h = null; }
            if (!h || h.v !== 2 || !h.groups || !h.groups.length) {
                // Nhật ký hỏng / bản v1 (chỉ từng có trên máy test): bỏ. State cũ giữ nguyên —
                // lần tải sau tải lại đúng các file lệch.
                jsb.fileUtils.removeFile(p);
                return;
            }
            var stateText = text.slice(a + 1, b), manifestText = text.slice(b + 1);
            var cur = this._etagOnDisk(part);
            if (cur !== (h.prev || "") && !(h.etag && cur === h.etag)) {
                jsb.fileUtils.removeFile(p);
                cc.log("CdnUpdater: " + part.remote + " nhat ky commit da cu (etag tren dia da doi), bo");
                this._track("cdn_commit_stale", part.name);
                return;
            }
            // Theo ĐÚNG thứ tự đã ghi (nhóm file mới trước). Dừng ở lỗi đầu tiên: hỏng trong
            // nhóm mới (h.nNew) thì chưa file cũ nào bị đè ở phiên nào -> huỷ sạch (N12-2).
            var n = 0, bad = 0, total = 0, made = {}, at = 0, failAt = -1, newIn = [];
            var nNew = typeof h.nNew === "number" ? h.nNew : 0;
            for (var g = 0; g < h.groups.length && failAt < 0; g++) {
                var gr = h.groups[g];
                for (var i = 0; i < gr[3].length; i++) {
                    total++;
                    var idx = at++;
                    var from = gr[0] + gr[3][i] + gr[2], to = gr[1] + gr[3][i];
                    if (!jsb.fileUtils.isFileExist(from)) {   // đã đổi tên trước khi bị giết
                        if (idx < nNew) newIn.push(gr[3][i]);
                        continue;
                    }
                    this._ensureParent(to, made);
                    if (jsb.fileUtils.renameFile(from, to)) {
                        n++;
                        if (idx < nNew) newIn.push(gr[3][i]);
                    } else {
                        bad++;
                        failAt = idx;
                        break;
                    }
                }
            }
            if (bad && failAt < nNew) {
                // Hỏng ở nhóm file MỚI (đĩa đầy): bản cũ nguyên vẹn. Bỏ nhật ký, state cũ +
                // các file mới đã vào (khỏi tải lại); staging giữ. Game vào bản cũ.
                jsb.fileUtils.removeFile(p);
                try {
                    var tgt = JSON.parse(stateText), old = this._readMeta(part).state;
                    for (var k2 = 0; k2 < newIn.length; k2++) if (tgt[newIn[k2]]) old[newIn[k2]] = tgt[newIn[k2]];
                    jsb.fileUtils.createDirectory(part.metaOut);
                    this._writeAtomic(part.metaOut + "state.json", JSON.stringify(old));
                } catch (e2) { /* đĩa đầy: state cũ còn nguyên là đủ */ }
                cc.error("CdnUpdater: " + part.remote + " lam not commit: het cho o nhom file moi (" + failAt + "/" + nNew + "), giu ban cu");
                this._track("cdn_commit_nospace", part.name);
                return false;
            }
            if (bad) {
                if (!h.only) {
                    // Lượt chính: live/ đang lai, không bao giờ để rơi về cây lai (N11-1).
                    // GIỮ nhật ký, game coi như chưa có; lần chạm sau (_update) thử lại —
                    // hỏng tới lần thứ REINSTALL_AFTER thì cài lại sạch (N12-3).
                    this._journalHeld[part.remote] = part.name;
                    this._heldGame[part.name] = true;
                    this._heldFails[part.remote] = (this._heldFails[part.remote] || 0) + 1;
                    cc.error("CdnUpdater: " + part.remote + " khong lam not duoc commit (" + bad + " file), giu nhat ky, khoa game");
                    this._track("cdn_commit_held", part.name);
                    return false;
                }
                // Phần con: bỏ nhật ký, state cũ -> hasPart false, game tải lại đúng nhóm đó.
                jsb.fileUtils.removeFile(p);
                cc.error("CdnUpdater: " + part.remote + " khong lam not duoc commit phan con (" + bad + " file), de lan tai sau sua");
                return false;
            }
            if (!h.only && manifestText) {
                this._saveMeta(part, manifestText, h.etag, null, stateText, true);
                try { this._sweep(part.target, JSON.parse(manifestText)); } catch (e1) { /* bỏ qua */ }
            } else {
                jsb.fileUtils.createDirectory(part.metaOut);
                this._writeAtomic(part.metaOut + "state.json", stateText);
            }
            jsb.fileUtils.removeFile(p);
            this._dirty[part.remote] = true;
            cc.log("CdnUpdater: " + part.remote + " lam not commit dang do (" + n + "/" + total + " file con lai)");
            this._track("cdn_commit_recover", part.name);
            return true;
        } catch (e) {
            cc.error("CdnUpdater: lam not commit " + part.remote + " loi: " + e);
            return false;
        }
    },

    /**
     * Đổi tên `moves` ([nguồn, đích, path, sha]) vào live/ rồi ghi meta (P1/P2). Nhật ký
     * ghi trước (THẤP-5). Thư mục đích tạo một lần mỗi thư mục. Lượt chính (sảnh đang đợi,
     * chưa vào game): làm liền một mạch — giữa chừng không ai được vào game trên live/ lai.
     * Lượt phần con (fetchPart, game ĐANG chạy): chia qua _slice trong ngân sách khung;
     * file của nhóm vào live/ dần (game chưa dùng tới trước cb — luật phía game), cờ
     * ctl.committing giữ lượt (cancelPart không cắt ngang). cb(null) xong / cb(lý do).
     */
    _commitMoves: function (part, o, cb) {
        var self = this;
        var ctl = o.ctl;
        var t0 = Date.now(), busy = 0, steps = 0, maxStep = 0;
        var stateText = null, journaled = false, made = {}, k = 0, phase = -1, nNew = 0;
        // Khoá: đang ghi thì không huỷ / không thả nền / sảnh không vào game (isCommitting).
        if (ctl) ctl.committing = true;
        var close = function (err, kind) {
            if (ctl) ctl.committing = false;
            cb(err, kind);
        };
        var step = function (frameStart, deadline, first) {
            var fresh = first || (Date.now() - frameStart) < 1;
            if (phase === -1) {
                // N11-1: đổi tên file đường dẫn MỚI TRƯỚC — nhóm này xin mục thư mục mới,
                // đĩa đầy (ENOSPC) rơi vào đây lúc bản cũ còn nguyên. File THAY CHỖ (đổi tên đè = sửa mục tại chỗ) đi SAU.
                // Trong mỗi nhóm mã .js/.jsc đi cuối: hỏng giữa nhóm đầu của lần cài mới thì
                // mã chưa đủ -> hasGame vẫn false, sảnh không mở game thiếu file.
                if (!fresh) return false;
                self._stepNote = "xep thu tu";
                // "Mới" = đường dẫn CHƯA có trong state cũ (không thuộc bản đang chạy): đè lên
                // nó (nếu có file rác) không làm hỏng bản cũ. Đường dẫn có trong state cũ mà
                // file mất thì xếp nhóm sau — hỏng ở đó là khoá game, vẫn an toàn. Không hỏi
                // đĩa (P1), không phụ thuộc liệt kê thư mục (N9-2).
                // N12-1: state cũ có thể rỗng / hỏng (vd bị giết lúc ghi state trước r9) —
                // đường dẫn không có trong state mà ĐÃ có file trên đĩa cũng là "thay chỗ".
                // Chỉ hỏi đĩa cho đường dẫn không có trong state (liệt kê thư mục; trượt thì
                // isFileExist — cụt liệt kê không được xếp nhầm vào nhóm mới).
                var unknown = [];
                for (var r0 = 0; r0 < o.moves.length; r0++)
                    if (!o.state.hasOwnProperty(o.moves[r0][2])) unknown.push(o.moves[r0][2]);
                // Lần cài đầu (chưa từng ghi meta): live/ chỉ có thể trống -> khỏi hỏi đĩa (P1).
                var liveDir = unknown.length > 0 && jsb.fileUtils.isFileExist(part.metaOut + "manifest.json") &&
                    jsb.fileUtils.isDirectoryExist(part.target);
                var ex = liveDir ? self._existSet(part.target, unknown) : null;
                var g = [[], [], [], []];   // mới-dữ liệu, mới-mã, thay-dữ liệu, thay-mã
                for (var r1 = 0; r1 < o.moves.length; r1++) {
                    var mv = o.moves[r1];
                    var has = o.state.hasOwnProperty(mv[2]) || (liveDir && self._exists(ex, mv[1]));
                    var code = /\.jsc?$/.test(mv[2]);
                    g[(has ? 2 : 0) + (code ? 1 : 0)].push(mv);
                }
                nNew = g[0].length + g[1].length;
                o.moves = g[0].concat(g[1], g[2], g[3]);
                // N12-2: nhật ký ghi ĐÚNG thứ tự này + số file mới, để làm nốt ở phiên sau
                // biết hỏng ở nhóm nào (nhóm mới -> huỷ sạch như trong phiên).
                var gi = {}, okG = true;
                for (var q = 0; q < o.groups.length; q++)
                    for (var q2 = 0; q2 < o.groups[q][3].length; q2++) gi[o.groups[q][3][q2]] = q;
                var ng = [], curG = -1;
                for (var q3 = 0; q3 < o.moves.length && okG; q3++) {
                    var x = gi[o.moves[q3][2]];
                    if (x === undefined) { okG = false; break; }
                    if (x !== curG) { ng.push([o.groups[x][0], o.groups[x][1], o.groups[x][2], []]); curG = x; }
                    ng[ng.length - 1][3].push(o.moves[q3][2]);
                }
                if (okG) o.groups = ng;
                else nNew = 0;   // không dựng được thứ tự: coi cả vòng là "thay chỗ" (an toàn)
                phase = 0;
                return false;
            }
            if (phase === 0) {
                // Nhật ký (stringify bảng + ghi) đứng riêng ở đầu một khung.
                if (!fresh) return false;
                self._stepNote = "nhat ky";
                var jState = {};
                for (var js0 in o.state) if (o.state.hasOwnProperty(js0)) jState[js0] = o.state[js0];
                for (var j = 0; j < o.moves.length; j++) jState[o.moves[j][2]] = o.moves[j][3];
                stateText = JSON.stringify(jState);
                journaled = self._journalBegin(part, o.groups, o.manifestText, o.etag, stateText, o.only, nNew);
                phase = 1;
                return false;
            }
            if (phase === 1) {
                self._stepNote = "doi ten " + k + "/" + o.moves.length;
                while (k < o.moves.length) {
                    var m = o.moves[k];
                    self._ensureParent(m[1], made);
                    // renameFile bản 2 tham số tự xoá đích nếu đã có.
                    if (!jsb.fileUtils.renameFile(m[0], m[1])) {
                        if (k < nNew) {
                            // Hỏng ở nhóm file MỚI (đĩa đầy): chưa file cũ nào bị đè — bản cũ
                            // nguyên vẹn, file mới vừa vào live/ không ai tham chiếu. Huỷ sạch:
                            // bỏ nhật ký, ghi (cố gắng, đĩa đầy thì thôi) state cũ + các file
                            // mới đã vào để lần sau khỏi tải lại; staging giữ nguyên.
                            if (journaled) self._journalEnd(part);
                            if (k > 0) {
                                jsb.fileUtils.createDirectory(part.metaOut);
                                self._writeAtomic(part.metaOut + "state.json", JSON.stringify(o.state));
                            }
                            cc.error("CdnUpdater: " + part.remote + " het cho / khong doi ten duoc " + m[1] +
                                " (nhom file moi " + k + "/" + nNew + "), giu ban cu");
                            close("khong doi ten duoc " + m[1], "storage");
                            return true;
                        }
                        // Hỏng ở nhóm THAY CHỖ (lỗi I/O / bộ nhớ chỉ đọc): live/ đang lai.
                        // why "storage_io" (lỗi bộ nhớ), khác "storage" (đầy bộ nhớ).
                        // Lượt chính: GIỮ nhật ký, game coi như CHƯA có (sảnh báo lỗi bộ nhớ,
                        // không chạy cây lai) tới khi làm nốt được — cả qua lần mở app sau
                        // (_journalRecover hỏng cũng giữ). Phần con: bỏ nhật ký, state cũ ->
                        // hasPart false, game tải lại trước khi dùng.
                        if (journaled && !o.only) {
                            self._journalHeld[part.remote] = part.name;
                            self._heldGame[part.name] = true;
                        } else if (journaled) {
                            self._journalEnd(part);
                        }
                        cc.error("CdnUpdater: " + part.remote + " khong doi ten duoc " + m[1] + " (nhom thay cho), giu nhat ky");
                        close("khong doi ten duoc " + m[1], "storage_io");
                        return true;
                    }
                    o.state[m[2]] = m[3];
                    k++;
                    if (k < o.moves.length && Date.now() >= deadline) return false;
                }
                phase = 2;
                return false;
            }
            if (phase === 2) {
                // Meta: manifest + state + etag (lượt chính), hay chỉ state (phần con).
                if (!fresh) return false;
                self._stepNote = "ghi meta";
                if (!o.only) {
                    self._saveMeta(part, o.manifestText, o.etag, o.state, stateText);
                } else {
                    jsb.fileUtils.createDirectory(part.metaOut);
                    self._writeAtomic(part.metaOut + "state.json", stateText);
                }
                phase = 3;
                return false;
            }
            if (phase === 3) {
                if (!fresh) return false;
                self._stepNote = "don live";
                if (!o.only) {
                    self._sweep(part.target, o.manifest);
                    if (o.paths.length) self._dirty[part.remote] = true;
                } else {
                    for (var i = 0; i < o.paths.length; i++) {
                        var e = self._ext(o.paths[i]);
                        if (e === ".js" || e === ".jsc") { self._dirty[part.remote] = true; break; }
                    }
                }
                if (journaled) self._journalEnd(part);
                phase = 4;
                return false;
            }
            // Trả lời người gọi ở khung RIÊNG: sảnh vào game / game dùng nhóm file ngay
            // trong lời gọi này — không dồn chung khung với bước dọn, log bước tách bạch.
            if (!fresh) return false;
            cc.log("CdnUpdater: " + part.remote + " commit " + o.moves.length + " file trong " + (Date.now() - t0) + " ms, " + steps +
                " buoc, ban " + busy + " ms, buoc dai nhat " + maxStep + " ms");
            self._stepNote = "tra loi nguoi goi";
            close(null);
            return true;
        };
        this._slice(function (frameStart, deadline, first) {
            var s0 = Date.now();
            if (ctl) ctl.real = ctl.last = s0;
            // Lượt chính: sảnh đang đợi (thanh 99 %), ngân sách khung rộng hơn chút.
            var lim = o.only ? deadline : Math.max(deadline, frameStart + self.COMMIT_LOBBY_BUDGET_MS);
            var r = step(frameStart, lim, first);
            var d = Date.now() - s0;
            busy += d;
            steps++;
            if (d > maxStep) maxStep = d;
            return r;
        }, function (e) {
            // Lỗi JS giữa vòng (không phải renameFile báo hỏng): GIỮ nhật ký — lần mở app
            // sau làm nốt như bị giết giữa chừng.
            close("loi khi ghi vao game: " + e);
        }, "commit");
    },

    /** Lượt của game `name` đang ghi vào live/ (sảnh không được vào game lúc này). */
    isCommitting: function (name) {
        try {
            var part = this._describe(name);
            var f = part && this._inflight[part.remote];
            return !!(f && f.committing);
        } catch (e) {
            return false;
        }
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
            this._paths[part.remote] = true;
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
     * Phần đã require mà lúc đó chưa có live/ (game chủ nướng APK, chưa từng tải bản vá):
     * fetchPart vừa tạo live/ thì thêm search path ngay, không đợi lần mở app sau (THẤP-4).
     */
    _ensurePaths: function (part) {
        try {
            if (!this._required[part.remote] || this._paths[part.remote]) return;
            if (!jsb.fileUtils.isDirectoryExist(part.target)) return;
            jsb.fileUtils.addSearchPath(part.target + "res/", true);
            jsb.fileUtils.addSearchPath(part.target, true);
            this._paths[part.remote] = true;
            if (jsb.fileUtils.purgeCachedEntries) jsb.fileUtils.purgeCachedEntries();
        } catch (e) { /* bỏ qua */ }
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
        // Commit trước hỏng giữa vòng đổi tên, nhật ký còn giữ: làm nốt trước khi hỏi CDN.
        // Được thì live/ đủ bản mới; không được thì nhật ký bị bỏ, state cũ -> lượt này
        // tải lại đúng các file lệch. Cả hai đường: tính lại hasGame.
        if (this._journalHeld[key] && !(flight && !flight.cancelled)) {
            var heldName = this._journalHeld[key];
            delete this._journalHeld[key];
            delete this._heldGame[heldName];
            if (this._journalRecover(part)) {
                // Như commit thành công: staging / mảnh / bảng của lượt đó hết việc.
                this._removeTree(part.local + "staging/");
                this._removeTree(part.local + "chunks/");
                jsb.fileUtils.removeFile(part.local + "staging.json");
            } else if (this._journalHeld[key]) {
                if ((this._heldFails[key] || 0) >= this.REINSTALL_AFTER && this._reinstall(part, heldName)) {
                    // Đã dời cả games/<Tên>/ vào thùng rác: tải sạch như game chưa có.
                    ignoreEtag = true;
                } else {
                    // Vẫn không làm nốt được (lỗi bộ nhớ): không tải gì thêm, báo ngay.
                    this._later(0, function () { self._out(cb, "storage_io"); });
                    return;
                }
            }
            delete this._have[heldName];
            // Sảnh hỏi mù vì hasGame vừa báo "chưa có" do chính nhật ký: giờ mã đã nằm đủ
            // thì hỏi theo ETag như game đã có (không tải lại cả phần).
            if (ignoreEtag && this.hasGame(heldName)) ignoreEtag = false;
        }
        // Móc đo cdn_tune chỉ áp cho lượt MỚI mở ngay sau lệnh wipe; không mở lượt mới
        // (bám lượt đang chạy, vào game ngay) thì bỏ, không để nằm chờ lượt sau.
        var tune = this._tunePending;
        this._tunePending = null;
        // Lượt NỀN của game đã có (đã trả lời sảnh, đang tải tiếp vào staging): chạm ô
        // là vào game ngay, lượt nền cứ chạy. Hỏi mù (game vừa mất?) thì kéo nó về tiền
        // cảnh: không có game nào đang chạy trên live/, xong là ghi luôn.
        if (flight && flight.detached && !flight.cancelled) {
            if (!ignoreEtag) {
                this._later(0, function () { self._out(cb); });
                return;
            }
            flight.detached = false;
            flight.present = false;
            flight.waiters.push({ cb: cb, onProgress: onProgress });
            return;
        }
        // Lượt đã huỷ thì không bám: nó đang khép lại, chạm mới là mở lượt mới.
        if (flight && !flight.cancelled && (Date.now() - flight.last) < this.FLIGHT_STALL_MS) {
            // Đã có lượt tải phần này đang chạy: bám theo, KHÔNG mở lượt thứ hai.
            // Cùng một _apply, cùng một dòng tiến độ -> hết cảnh hai mốc byte ghi
            // loạn vào một thanh %, và không hai lượt cùng ghi đè .tmp.
            //
            // Lượt đang chạy là lượt PHẦN CON (fetchPart, game tải gói phụ lúc đang
            // chơi rồi người chơi thoát ra sảnh chạm lại ô): vẫn bám để nhận nhịp tiến
            // độ (đồng hồ canh sảnh không nổ oan), nhưng xong thì chạy lượt hỏi CDN
            // của chính mình — lượt phần con không cập nhật phần chính.
            if (flight.kind === "part") {
                // Game ĐÃ có (không hỏi mù): không bắt người chơi đợi gói phụ tải xong —
                // bỏ lần hỏi cập nhật này, vào game ngay.
                if (!ignoreEtag) {
                    this._later(0, function () { self._out(cb); });
                    return;
                }
                // Huỷ ở sảnh (cancelGame) chỉ huỷ lượt đợi CỦA SẢNH này, không huỷ
                // lượt phần con của game (xem cancelGame).
                var w = { onProgress: onProgress, lobby: true };
                w.cb = function () {
                    if (w.cancelled) { cb(); return; }
                    self._update(part, timeoutMs, onProgress, cb, ignoreEtag);
                };
                flight.waiters.push(w);
                return;
            }
            flight.waiters.push({ cb: cb, onProgress: onProgress });
            return;
        }
        // Lượt cũ còn nằm đó nhưng đã im quá FLIGHT_STALL_MS: coi là chết, đánh dấu huỷ
        // để nếu nó có tỉnh lại thì tự dừng, không ghi chen lượt mới.
        if (flight && !flight.cancelled) {
            cc.error("CdnUpdater: " + key + " luot cu im " + (Date.now() - flight.last) + " ms, mo luot moi");
            flight.cancelled = true;
        }

        flight = { last: Date.now(), waiters: [{ cb: cb, onProgress: onProgress }], cancelled: false,
                   kind: "main", d: 0, t: 0, present: !ignoreEtag, name: part.name };
        this._yieldBg();
        this._inflight[key] = flight;
        if (tune) flight.tuneSaved = this._tuneApply(tune);

        // Rót tiến độ / kết thúc cho MỌI người đang đợi lượt này. Mỗi nhịp tiến độ
        // cũng là bằng chứng lượt này còn sống (xem FLIGHT_STALL_MS).
        var fanProgress = function (d, t) {
            flight.last = flight.real = Date.now();
            flight.d = d;
            flight.t = t;
            for (var i = 0; i < flight.waiters.length; i++)
                if (flight.waiters[i].onProgress) self._out(flight.waiters[i].onProgress, d, t);
        };
        var settled = false;
        var done = function () {
            if (settled) return;
            settled = true;
            self._aliveStop(flight);
            if (flight.tuneSaved) self._tuneRestore(flight.tuneSaved);
            // Chỉ gỡ nếu vẫn là lượt của mình: lượt cũ treo quá FLIGHT_STALL_MS có
            // thể đã bị lượt mới thay chỗ, đừng xoá nhầm lượt mới đó.
            if (self._inflight[key] === flight) delete self._inflight[key];
            var ws = flight.waiters;
            for (var i = 0; i < ws.length; i++) {
                // Một bên đợi ném lỗi không được chặn các bên sau (THẤP-6).
                try { self._out(ws[i].cb, flight.why); } catch (e) { cc.error("CdnUpdater: ben doi nem loi: " + e); }
            }
        };
        this._alive(flight, done);
        if (flight.present) this._presentGuard(flight, done);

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

        var asked = 0;
        var slowAsk = false;   // lần hỏi trước hụt vì quá hạn (không phải lỗi tức thì)
        var mfUrl = self.BASE_URL + "/" + part.remote + "/manifest.json";
        var ask = function () {
          var sent = Date.now();
          var onManifest = function (status, text, etag) {
            // 304: đang giữ đúng bản CDN có. Đây là đường chạy thường ngày, và
            // là lý do cả thiết kế nướng sẵn manifest+etag vào APK.
            // 404: CDN chưa có thư mục cho phần này -> coi như không có update.
            //   0 : mất mạng hoặc quá hạn.
            //
            // Hỏi mù (chưa có game, không có bản nào để rơi về) mà hụt vì mạng: thử
            // lại vài lần có giãn cách thay vì báo FAILED ngay (MANIFEST_RETRY_WAIT_MS).
            var instant = status === 0 && (Date.now() - sent) < self.INSTANT_FAIL_MS;
            if (ignoreEtag && (status === 0 || status >= 500) && !instant && !flight.cancelled &&
                asked < self.MANIFEST_RETRY_WAIT_MS.length) {
                slowAsk = status === 0;
                var wait = self.MANIFEST_RETRY_WAIT_MS[asked++];
                cc.log("CdnUpdater: " + part.remote + " manifest -> status " + status + ", hoi lai sau " + wait + " ms");
                self._note(flight, asked, 0);
                self._later(wait, function () {
                    if (flight.cancelled) { done(); return; }
                    ask();
                });
                return;
            }
            // Hỏng không có phản hồi HTTP (tức thì hay quá hạn) = mạng; 5xx = CDN.
            if (status !== 200 && ignoreEtag && status !== 304 && status !== 404)
                flight.why = status === 0 ? "offline" : "failed";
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
            // Manifest về = có byte thật: hạn PRESENT_STALL_MS / im lặng tính lại từ đây.
            // Từ đây lượt có việc để chạy nền (_detach) thay vì phải huỷ.
            flight.real = Date.now();
            flight.applying = true;
            self._apply(part, manifest, text, etag, local.state, fanProgress, done, flight);
          };
          // Game chưa có, lần trước hụt vì quá hạn: hỏi lại bằng jsb.Downloader (TB-1).
          if (ignoreEtag && slowAsk && self._manifestByDownloader(part, mfUrl, flight, onManifest)) return;
          self._request(mfUrl, {
            // Game đã có: sảnh được trả lời ở GAME_TIMEOUT_MS (_presentGuard), manifest
            // thì cứ đợi tới PRESENT_MANIFEST_MS rồi chạy nền (THẤP-1).
            timeout: ignoreEtag ? timeoutMs : Math.max(timeoutMs, self.PRESENT_MANIFEST_MS),
            etag: ignoreEtag ? null : local.etag
          }, onManifest);
        };
        ask();
    },

    /**
     * Manifest của game CHƯA có, tải bằng jsb.Downloader xuống file (TB-1): có nhịp
     * byte nên mạng chậm mà sống (byte vẫn về) được đợi theo im lặng CHUNK_GUARD_MS,
     * còn không một byte nào trong MANIFEST_DL_FIRST_MS là mạng treo -> status 0. Byte
     * về là sự kiện thật của lượt (hạn im lặng FLIGHT_SILENCE_MAX_MS). Không có ETag
     * (Downloader không trả header): lượt chạm sau hỏi không If-None-Match, ăn 200 một
     * lần rồi có ETag như thường. Trả false nếu không có jsb.Downloader (bên gọi dùng XHR).
     */
    _manifestByDownloader: function (part, url, flight, cb) {
        var self = this;
        // Khe của Downloader đang bị lượt khác giữ đủ (fetchPart của game đang chơi, lượt
        // nền): manifest không được xếp hàng sau chúng rồi báo "offline" oan (review M5).
        if (this._dlFull()) this._dlRetire();
        if (!this._downloader()) return false;
        // Tên RIÊNG mỗi lượt (review M6): task bỏ dở của lượt trước cùng tên sẽ nối Range
        // vào file của lượt này -> manifest hỏng. Rác manifest.*.dl* của lượt trước dọn ở đây.
        var seq = ++this._runSeq;
        var dest = part.local + "manifest." + seq + ".dl";
        jsb.fileUtils.createDirectory(part.local);
        this._sweepManifestTmp(part.local);
        var id = part.remote + "/manifest#" + seq;
        var over = false, gotAny = false, last = Date.now(), guard = null;
        cc.log("CdnUpdater: " + part.remote + " hoi manifest bang Downloader (lan truoc qua han)");
        var end = function (err, http) {
            if (over) return;
            over = true;
            self._cancelLater(guard);
            if (err) {
                jsb.fileUtils.removeFile(dest);
                cb(http || 0, null, null);
                return;
            }
            var text = jsb.fileUtils.getStringFromFile(dest);
            jsb.fileUtils.removeFile(dest);
            cb(text ? 200 : 0, text || null, null);
        };
        var arm = function (ms) {
            guard = self._later(ms, function () {
                guard = null;
                if (over) return;
                var lim = gotAny ? self.CHUNK_GUARD_MS : self.MANIFEST_DL_FIRST_MS;
                var q = Date.now() - last;
                if (q < lim) { arm(lim - q); return; }
                var t = self._dlTasks[id];
                if (t && t.dl === self._dl) self._dlRetire();
                end("manifest khong byte nao sau " + q + " ms", 0);
            });
        };
        this._fetchChunkFile(url, dest, id, function (got) {
            if (over) return;
            last = Date.now();
            if (got > 0) {
                gotAny = true;
                flight.real = flight.last = last;
            }
        }, function (err, http) { end(err, http); }, 0, flight);
        arm(this.MANIFEST_DL_FIRST_MS);
        return true;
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
        // Đang ghi vào live/ (vài khung): không huỷ — xong là vào game.
        if (flight.committing) return false;
        if (flight.kind === "part") {
            // Lượt đang chạy là lượt PHẦN CON của game (fetchPart): sảnh huỷ là huỷ
            // lượt đợi của sảnh, không cắt gói phụ game đang tải dở.
            var any = false;
            for (var i = 0; i < flight.waiters.length; i++) {
                var w = flight.waiters[i];
                if (w.lobby && !w.cancelled) {
                    w.cancelled = true;
                    w.onProgress = null;
                    any = true;
                }
            }
            return any;
        }
        flight.cancelled = true;
        return true;
    },

    /** Huỷ lượt đang chạy của phần `part` bất kể loại (fetchPart / cancelPart dùng). */
    _cancelFlight: function (part) {
        var flight = part && this._inflight[part.remote];
        if (!flight || flight.cancelled) return false;
        // Đang ghi vào live/ (chia lát, P2): không cắt ngang — xong trong vài khung.
        if (flight.committing) return false;
        flight.cancelled = true;
        // Lượt PHẦN CON (fetchPart): trả "cancelled" NGAY (review M3). Task đang về không
        // huỷ được từ JS; đợi nó (hay hạn im lặng 20 s) là bắt game đợi oan. Task về sau
        // vẫn thành tiến độ (mảnh <sha>.bin) cho lần gọi sau.
        if (flight.kind === "part" && flight.stopNow) this._later(0, flight.stopNow);
        return true;
    },

    // ------------------------------------------------------------- phần con (API)
    //
    // Cho game tải GÓI PHỤ lúc đang chơi (màn sự kiện Noel, skin, gói nhạc...) mà
    // không bắt người chơi tải trước ở sảnh. Khai trong cdn-parts.json, mục game:
    //
    //   "lazy": { "noel": ["res/ManorMysteries/noel/", "res/ManorMysteries/m_noel.ogg"] }
    //
    // Mỗi mục là đường dẫn file trong manifest (trùng hẳn) hoặc tiền tố thư mục (kết
    // thúc "/"). publish-cdn.py chép trường này vào manifest và đóng mảnh riêng mỗi
    // nhóm; lượt chạm ô game KHÔNG tải file thuộc nhóm chưa từng tải. Chỉ tài nguyên:
    // mã .js luôn tải cùng game (publish-cdn.py từ chối khai .js).
    //
    // Gọi (luồng cocos, trong game):
    //
    //   CdnUpdater.fetchPart(name, opts, onProgress, cb)
    //     name        tên phần như cdn-parts.json ("ManorMysteries"); bản app test tự
    //                 đổi sang "<tên>_dev" nếu có, y như gameForScene.
    //     opts        { sub: "noel" }              một nhóm trong `lazy`
    //                 { files: ["res/a.png", "res/dir/"] }  tập con bất kỳ (path / tiền tố "/")
    //                 null = mọi nhóm lazy.
    //     onProgress  (bytesDone, bytesTotal, filesTotal) — theo BYTE; có thể null.
    //     cb          (err, info) đúng MỘT lần, luôn bất đồng bộ:
    //                   err null  -> mọi file đã nằm trên máy đúng sha, dùng được ngay
    //                                (search path đã có sẵn, cache tra file đã xoá).
    //                                info = { already: bool, files: số file tải, bytes }
    //                   "nopart"     tên không có trong cdn-parts.json
    //                   "nogame"     game chưa tải về máy (chưa có manifest) — mở game từ
    //                                sảnh trước
    //                   "nofiles"    opts không khớp file nào trong manifest
    //                   "cancelled"  đã gọi cancelPart
    //                   "offline"    không tới được CDN (lỗi mạng tức thì, hoặc không một
    //                                byte nào suốt FLIGHT_SILENCE_MAX_MS): báo "cần kết
    //                                nối mạng" + nút thử lại
    //                   "failed"     mạng / CDN / đĩa hỏng sau khi đã thử lại. Phần đã
    //                                tải xong vẫn giữ: gọi lại là tải TIẾP phần thiếu.
    //                                Game vẫn chạy bình thường bằng những gì đang có.
    //                 info khi lỗi: { files: số file còn thiếu }
    //   Tải theo manifest ĐANG chạy trên máy (không hỏi bản mới — game đang chạy mã
    //   của bản đó). Hai lần gọi chồng nhau cùng phần: lần sau đợi lần trước xong rồi
    //   mới chạy (thường ra already). Đang có lượt cập nhật phần chính (chạm ô ở sảnh)
    //   thì cũng đợi nó xong.
    //
    //   CdnUpdater.hasPart(name, opts)   true nếu mọi file đã nằm trên máy đúng sha.
    //   CdnUpdater.cancelPart(name)      huỷ lượt đang chạy (giữ phần đã tải).
    //
    // BẮT BUỘC phía game (review 02/12):
    //   - Máy chạy portal CŨ không có các hàm này (gọi là TypeError, sập game). Luôn bọc:
    //       if (typeof CdnUpdater === "undefined" || typeof CdnUpdater.fetchPart !== "function") {
    //           cb(null, { already: true, legacy: true });   // bộ tải cũ tải CẢ gói lúc chạm ô
    //       } else CdnUpdater.fetchPart(...);
    //     Bộ tải cũ không biết manifest.lazy nên tải cả nhóm lazy cùng game — file có sẵn.
    //   - Vẫn jsb.fileUtils.isFileExist trước khi dùng file của nhóm (thiếu thì bỏ qua /
    //     hiện bản mặc định), không tin mù vào cb.
    //   - cb có thể tới SAU khi người chơi rời màn: kiểm scene / node còn sống trước khi vẽ.
    //   - Hẹn giờ của bộ tải chạy trên scheduler của director: director.pause() (màn tạm
    //     dừng của game) / app xuống nền là hẹn giờ đứng theo (jsb.Downloader vẫn kéo trên
    //     luồng Java), resume thì đi tiếp — quãng đứng không bị tính là im lặng.
    //   - Hạn: không có hạn tổng (gói to trên mạng chậm vẫn tải xong). Lỗi mạng tức thì
    //     (máy bay, DNS) -> "offline" ngay — kể cả khi task jsb.Downloader im (DNS treo):
    //     một XHR manifest dò mạng chạy song song (_probePart, PROBE_TIMEOUT_MS 8 s), hỏng
    //     mà chưa về byte nào là "offline"; quá hạn / đứt giữa chừng thì thử lại (mảnh im
    //     12 s, tới 3 lần cách 2/4/8 s); không một byte suốt FLIGHT_SILENCE_MAX_MS (20 s)
    //     -> huỷ lượt, cb("offline"). Phần đã tải giữ lại, gọi lại là tải tiếp.
    //   - Sảnh huỷ tải (chạm lại ô đang tải, bấm huỷ) KHÔNG huỷ fetchPart của game; chỉ
    //     cancelPart mới huỷ.

    fetchPart: function (name, opts, onProgress, cb) {
        var s0 = Date.now(), e0 = this._extMs;
        try {
            this._fetchPart(name, opts, onProgress, cb);
        } finally {
            this._slowCb("fetchPart " + name, s0, e0);
        }
    },

    _fetchPart: function (name, opts, onProgress, cb) {
        var self = this;
        var replied = false;
        var reply = function (err, info) {
            if (replied) return;
            replied = true;
            // Luôn bất đồng bộ, kể cả khi trả lời được ngay: bên gọi khỏi phải lo
            // cb chạy lồng trong chính lời gọi.
            self._later(0, function () {
                try { if (cb) self._out(cb, err, info); } catch (e) { cc.error("CdnUpdater.fetchPart: cb nem loi: " + e); }
            });
        };
        try {
            var real = this._partName(name);
            var part = real && this._describe(real);
            if (!part) { reply("nopart", null); return; }

            var key = part.remote;
            var cur = this._inflight[key];
            // Lượt NỀN của phần chính (game đã có, cập nhật đang chạy nền): game cần gói
            // phụ NGAY, không đợi nó (đường JS nó còn đứng chờ về sảnh). Huỷ — staging giữ,
            // lần chạm ô sau tải tiếp.
            if (cur && cur.detached && !cur.cancelled) {
                cc.log("CdnUpdater: " + key + " fetchPart nhuong: huy luot cap nhat nen (giu staging)");
                cur.cancelled = true;
                // Task tải của lượt nền vẫn chiếm khe của Downloader (không huỷ được từ JS):
                // mảnh của fetchPart đi trên một Downloader MỚI, khỏi xếp hàng sau chúng (P2).
                if (cur.dlActive > 0) this._dlRetire();
                cur = null;
            }
            if (cur && !cur.cancelled && (Date.now() - cur.last) < this.FLIGHT_STALL_MS) {
                // Đợi lượt đang chạy (phần chính hay phần con khác) xong rồi chạy lại.
                cur.waiters.push({ cb: function () { self.fetchPart(name, opts, onProgress, cb); }, onProgress: null });
                return;
            }
            if (cur && !cur.cancelled) {
                cc.error("CdnUpdater: " + key + " luot cu im " + (Date.now() - cur.last) + " ms, mo luot phan con moi");
                cur.cancelled = true;
                // Bên đợi của lượt cũ (fetchPart khác) nhận kết quả của lượt THAY, không
                // phải "cancelled" oan (review 02/12).
                cur.superseded = true;
            }

            var sel = this._selectPart(part, opts);
            if (sel.err) { reply(sel.err, null); return; }
            var local = this._readMeta(part);
            var missing = this._missingOf(part, sel.files, local.state);
            if (!missing.length) { reply(null, { already: true, files: 0, bytes: 0 }); return; }

            var bytes = 0;
            for (var i = 0; i < missing.length; i++) bytes += (missing[i].size || 0);

            var flight = { last: Date.now(), waiters: [], cancelled: false, kind: "part", only: {}, d: 0, t: 0 };
            this._yieldBg();
            for (i = 0; i < sel.files.length; i++) flight.only[sel.files[i].path] = true;
            this._inflight[key] = flight;
            var settled = false;
            var done = function () {
                if (settled) return;
                settled = true;
                self._aliveStop(flight);
                if (flight.tuneSaved) self._tuneRestore(flight.tuneSaved);
                if (self._inflight[key] === flight) delete self._inflight[key];
                // File mới vừa vào live/: xoá cache tra file của FileUtils (nó nhớ cả lần
                // tra TRƯỢT, vd game đã thử nạp ảnh Noel trước khi tải).
                try { if (jsb.fileUtils.purgeCachedEntries) jsb.fileUtils.purgeCachedEntries(); } catch (e) { /* bỏ qua */ }
                var left = self._missingOf(part, sel.files, self._readMeta(part).state);
                // Phần nướng APK chưa từng có live/: file vừa tải phải vào search path NGAY
                // (THẤP-4), không đợi lần mở app sau.
                if (!left.length) self._ensurePaths(part);
                if (!left.length) reply(null, { already: false, files: missing.length, bytes: bytes });
                else if (flight.superseded && !replied) {
                    // Bị lượt mới thay chỗ: đi theo lượt thay (bám nó, hoặc tự mở lại).
                    replied = true;
                    self.fetchPart(name, opts, onProgress, cb);
                }
                else reply(flight.cancelled && !flight.silent ? "cancelled" : (flight.why === "offline" ? "offline" : "failed"), { files: left.length });
                var ws = flight.waiters;
                for (var k = 0; k < ws.length; k++) {
                    try { ws[k].cb(); } catch (e) { cc.error("CdnUpdater: ben doi nem loi: " + e); }
                }
            };
            var fan = function (d, t) {
                flight.last = flight.real = Date.now();
                flight.d = d;
                flight.t = t;
                if (onProgress) {
                    try { self._out(onProgress, d, t, missing.length); } catch (e) { /* tiến độ không được làm hỏng lượt tải */ }
                }
                for (var k = 0; k < flight.waiters.length; k++)
                    if (flight.waiters[k].onProgress) self._out(flight.waiters[k].onProgress, d, t);
            };
            flight.stopNow = done;
            this._alive(flight, done);
            this._apply(part, sel.manifest, sel.text, local.etag, local.state, fan, done, flight);
            this._probePart(part, local.etag, flight, done);
        } catch (e) {
            cc.error("CdnUpdater.fetchPart: " + e);
            reply("failed", null);
        }
    },

    hasPart: function (name, opts) {
        try {
            var real = this._partName(name);
            var part = real && this._describe(real);
            if (!part) return false;
            var sel = this._selectPart(part, opts);
            if (sel.err) return false;
            return this._missingOf(part, sel.files, this._stateRO(part)).length === 0;
        } catch (e) {
            return false;
        }
    },

    cancelPart: function (name) {
        var real = this._partName(name);
        return real ? this._cancelFlight(this._describe(real)) : false;
    },

    /** Tên trong cdn-parts.json -> tên phần thật (bản _dev cho gói test). */
    _partName: function (name) {
        if (!this._parts || !this._parts.games || !name) return null;
        var games = this._parts.games;
        var dev = games[name + "_dev"];
        if (dev && dev.devOf === name && this._devPkg()) return name + "_dev";
        return games[name] ? name : null;
    },

    /** Nhóm lazy của `path` ("" / null nếu thuộc phần chính). Mã .js không bao giờ lazy. */
    _lazyGroup: function (part, manifest, path) {
        var lazy = this._lazyOf(part, manifest);
        if (!lazy) return null;
        var ext = this._ext(path);
        if (ext === ".js" || ext === ".jsc") return null;
        for (var g in lazy) {
            if (!lazy.hasOwnProperty(g)) continue;
            var list = lazy[g];
            if (!list || !list.length) continue;
            for (var i = 0; i < list.length; i++)
                if (this._pathHits(path, list[i])) return g;
        }
        return null;
    },

    /**
     * CHỈ manifest.lazy (publish chép sang). Không đọc `lazy` trong cdn-parts.json của
     * máy: bảng đó đi theo bản portal, manifest đi theo bản game — khai lazy ở bảng
     * trước khi mã game biết gọi fetchPart là game thiếu file (review 02/12).
     */
    _lazyOf: function (part, manifest) {
        return (manifest && manifest.lazy && typeof manifest.lazy === "object") ? manifest.lazy : null;
    },

    _pathHits: function (path, rule) {
        if (typeof rule !== "string" || !rule) return false;
        if (path === rule || this._asSource(path) === rule) return true;
        return rule.charAt(rule.length - 1) === "/" && path.indexOf(rule) === 0;
    },

    /**
     * Manifest đang có trên máy + các mục manifest được opts chọn.
     * { manifest, text, files } hoặc { err }.
     */
    _selectPart: function (part, opts) {
        var text = this._readFirst([part.metaDir + "manifest.json", part.seed && part.seed + "manifest.json"]);
        if (!text) return { err: "nogame" };
        // Manifest đã parse giữ lại theo nguyên văn (hasPart / fetchPart gọi nhiều lần trong
        // game: parse cả trăm KB mỗi lần là khung giật). Chỉ đọc, không ai sửa object này.
        var manifest;
        var mc = this._mfCache && this._mfCache[part.remote];
        if (mc && mc.text === text) {
            manifest = mc.manifest;
        } else {
            try { manifest = JSON.parse(text); } catch (e) { return { err: "nogame" }; }
            if (!this._mfCache) this._mfCache = {};
            this._mfCache[part.remote] = { text: text, manifest: manifest };
        }
        if (!manifest || !manifest.files || !manifest.files.length) return { err: "nogame" };
        // opts.files: đường dẫn trùng hẳn tra bằng map (cả nghìn mục x cả trăm luật là
        // hàng chục nghìn phép so), tiền tố "/" thì so từng cái — cùng luật _pathHits.
        var exact = null, prefixes = null;
        if (opts && opts.files && opts.files.length) {
            exact = {};
            prefixes = [];
            for (var q = 0; q < opts.files.length; q++) {
                var rule = opts.files[q];
                if (typeof rule !== "string" || !rule) continue;
                exact[rule] = true;
                if (rule.charAt(rule.length - 1) === "/") prefixes.push(rule);
            }
        }
        var files = [];
        for (var i = 0; i < manifest.files.length; i++) {
            var f = manifest.files[i];
            if (!f || !f.path || !f.sha256) continue;
            var hit = false;
            if (exact) {
                hit = exact.hasOwnProperty(f.path) || exact.hasOwnProperty(this._asSource(f.path));
                for (var k = 0; k < prefixes.length && !hit; k++) hit = f.path.indexOf(prefixes[k]) === 0;
            } else if (opts && opts.sub) {
                hit = this._lazyGroup(part, manifest, f.path) === opts.sub;
            } else {
                hit = !!this._lazyGroup(part, manifest, f.path);
            }
            if (hit) files.push(f);
        }
        if (!files.length) return { err: "nofiles" };
        return { manifest: manifest, text: text, files: files };
    },

    /**
     * Mục nào trong `files` chưa có trên máy đúng sha. CÙNG luật "đã có" với _apply
     * (_hasFile): phần nướng trong APK thì state khớp là đủ (file có thể nằm trong
     * APK, không soi live/ được).
     */
    _missingOf: function (part, files, state) {
        var out = [];
        var ex = null;
        if (!part.seed && files.length > 32) {
            var rels = [];
            for (var r = 0; r < files.length; r++) rels.push(files[r].path);
            ex = this._existSet(part.target, rels);
        }
        for (var i = 0; i < files.length; i++)
            if (!this._hasFile(part, state, files[i], ex)) out.push(files[i]);
        return out;
    },

    _hasFile: function (part, state, f, ex) {
        return state[f.path] === f.sha256 && (!!part.seed || this._exists(ex, part.target + f.path));
    },

    /**
     * Chốt một lượt đã đủ file. Lượt thường: ghi manifest + etag + state, dọn live/,
     * đánh dấu nạp lại mã. Lượt phần con (only): chỉ ghi state.json — manifest/etag
     * giữ nguyên (lượt chạm ô sau vẫn hỏi CDN đúng bản), không dọn, chỉ nạp lại mã
     * nếu có .js (phần con không có, nhưng tập file bất kỳ thì có thể).
     */
    _commit: function (part, manifest, manifestText, etag, state, only, paths, stateText) {
        if (!only) {
            this._saveMeta(part, manifestText, etag, state, stateText);
            this._sweep(part.target, manifest);
            if (paths.length) {
                // Có file mới trên đĩa -> đánh dấu để _require nạp lại ngay trong
                // phiên này, kể cả khi phần này đã được require từ trước.
                this._dirty[part.remote] = true;
            }
            return;
        }
        jsb.fileUtils.createDirectory(part.metaOut);
        this._writeAtomic(part.metaOut + "state.json", stateText || JSON.stringify(state));
        for (var i = 0; i < paths.length; i++) {
            var e = this._ext(paths[i]);
            if (e === ".js" || e === ".jsc") {
                this._dirty[part.remote] = true;
                break;
            }
        }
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
        // ctl.only (map path -> true): lượt PHẦN CON của fetchPart — chỉ tải đúng các
        // file đó, theo manifest ĐANG CÓ trên máy (không hỏi bản mới), chỉ ghi
        // state.json (giữ nguyên manifest + etag để lượt chạm ô sau vẫn hỏi CDN đúng).
        var only = ctl.only || null;

        var need = [];
        var bytesTotal = 0;
        var listed = {};
        // Một lần liệt kê live/ thay cho isFileExist từng file (P3: manifest về lúc lượt đã
        // thả nền — người chơi đang chơi — vòng này chạy trong game).
        var ex = null;
        if (!part.seed && manifest.files.length > 32) {
            var rels = [];
            for (var r0 = 0; r0 < manifest.files.length; r0++)
                if (manifest.files[r0] && manifest.files[r0].path) rels.push(manifest.files[r0].path);
            ex = this._existSet(live, rels);
        }
        for (var i = 0; i < manifest.files.length; i++) {
            var f = manifest.files[i];
            if (!f.path || !f.sha256) {
                cc.error("CdnUpdater: manifest " + part.remote + " co muc thieu path/sha256");
                done();
                return;
            }
            listed[f.path] = true;
            if (only) {
                // Lượt phần con (fetchPart): chỉ đúng tập file được hỏi.
                if (!only[f.path]) continue;
            } else if (!state.hasOwnProperty(f.path) && this._lazyGroup(part, manifest, f.path)) {
                // File của phần con (manifest.lazy) chưa từng tải: để game tự gọi
                // fetchPart lúc cần. Đã tải rồi (có trong state) thì vẫn cập nhật
                // cùng phần chính khi sha đổi, không để bản cũ nằm lại.
                continue;
            }
            // Phần không có seed thì mọi file phải nằm trong live/: state khớp sha mà đĩa trống là
            // state láo (máy đã dính lỗi bên dưới trước bản vá) -> tải lại cho tự lành. Phần có seed
            // thì file có thể đang nằm trong APK, không soi được kiểu này.
            if (this._hasFile(part, state, f, ex)) continue;
            need.push(f);
            bytesTotal += (f.size || 0);
        }
        // state chỉ được nhắc file manifest này có: _sweep sắp xoá khỏi đĩa mọi file còn lại, mà mục
        // state của chúng ở lại thì bản sau thêm lại file đó với ĐÚNG sha cũ sẽ bị coi là "đã có",
        // không tải, game thiếu file (Pandoku dev 01/11: gỡ ảnh ở một bản rồi đưa lại y nguyên).
        for (var p in state)
            if (state.hasOwnProperty(p) && !listed[p]) delete state[p];

        if (!need.length) {
            // Lượt NỀN (manifest về sau khi sảnh đã vào game, người chơi đang chạy trên
            // live/): bản mới không cần tải gì (chỉ gỡ file / đổi bảng) vẫn là đụng live/
            // (_sweep xoá file, meta đổi bản) — KHÔNG ghi lúc này (review M1). Lần chạm ô
            // sau ở sảnh hỏi lại bằng ETag cũ (200) và ghi trước khi vào game.
            if (ctl.detached && !only) {
                cc.log("CdnUpdater: " + part.remote + " ban moi khong can tai gi, de lan cham o sau ghi (dang choi)");
                done();
                return;
            }
            // Không tải gì nhưng vẫn phải ghi manifest+etag mới: lần sau còn có
            // cái để gửi If-None-Match mà ăn 304.
            self._commit(part, manifest, manifestText, etag, state, only, []);
            done();
            return;
        }

        // Manifest có gói mảnh thì đi đường mảnh (xem _applyBundle). Nó chỉ trả
        // false khi gói hỏng hoặc không phủ đủ file cần — lúc đó rơi xuống đường
        // từng file bên dưới, y như manifest chưa có bundle.
        if (manifest.bundle && self._applyBundle(part, manifest, manifestText, etag, state, need, onProgress, done, ctl))
            return;

        jsb.fileUtils.createDirectory(live);
        // Đường này không có nhịp byte trong lúc một blob đang về (XHR JSB): hạn im lặng
        // cả lượt phải dài hơn hạn một blob (BLOB_TIMEOUT_MAX_MS).
        ctl.silenceMax = self.FLIGHT_SILENCE_BLOB_MS;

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
        var verifying = 0;  // số file đã về, đang băm / ghi (_verifyWrite)
        var bailed = false;
        var finished = false;
        var retriesLeft = this.BLOB_RETRY_BUDGET;
        var waiting = 0;    // số blob đang chờ BLOB_RETRY_WAIT_MS để xếp lại hàng
        // Đuôi tạm RIÊNG mỗi lượt: callback muộn của một lượt đã bỏ cuộc (đang băm
        // native / JS lúc fail()) không được xoá nhầm .tmp của lượt mới cùng phần.
        // .tmp<N> sót lại (app bị giết) nằm trong live/ mà manifest không nhắc tới,
        // nên _sweep của lượt xong kế tiếp dọn.
        var tmpExt = ".tmp" + (++self._runSeq);
        var dead = function () { return bailed || finished; };

        // File đã tải xong ở một lượt NỀN trước (game đã có, người chơi vào game giữa
        // chừng) nằm trong staging/ + staging.json (cùng định dạng đường mảnh): dùng
        // lại, khỏi tải lại; lượt này xong thì đổi tên thẳng từ staging/ vào live/.
        var stDir = part.local + (only ? "sub-" : "") + "staging/";
        var stIndex = part.local + (only ? "sub-" : "") + "staging.json";
        var stMap = self._readStaged(stIndex);
        var rest = [];
        var stKeys = [];
        for (var s1 in stMap) if (stMap.hasOwnProperty(s1)) stKeys.push(s1);
        var stEx = stKeys.length > 32 ? self._existSet(stDir, stKeys) : null;
        for (var s0 = 0; s0 < need.length; s0++) {
            var nf = need[s0];
            if (stMap[nf.path] === nf.sha256 && self._exists(stEx, stDir + nf.path)) {
                written.push({ tmp: stDir + nf.path, dest: live + nf.path, path: nf.path, sha256: nf.sha256, staged: true });
                bytesDone += (nf.size || 0);
            } else {
                rest.push(nf);
            }
        }
        if (rest.length < need.length) {
            cc.log("CdnUpdater: " + part.remote + " dung lai " + (need.length - rest.length) + " file tai nen tu lan truoc");
            need = rest;
        }
        // Lượt nền, người chơi đang ở trong game: không phát blob mới (mỗi blob về là
        // một việc băm — chia khung bằng JS, hay callback + ghi đĩa của native); hẹn
        // kiểm lại mỗi giây.
        var holdT = null;
        var holding = function () {
            // Lượt nền: đang trong game, hoặc có lượt TIỀN CẢNH đang chạy (người chơi đợi
            // game khác / gói phụ) thì không phát blob mới (THẤP-7).
            if (!(ctl.detached && (!self._inLobby() || self._fgBusy()))) return false;
            if (!holdT) {
                holdT = self._later(1000, function () {
                    holdT = null;
                    if (dead()) return;
                    // Đợi về sảnh không phải "lượt im": lùi đồng hồ im lặng.
                    ctl.real = ctl.last = Date.now();
                    pump();
                });
            }
            return true;
        };

        var fail = function (why, kind) {
            // Nhiều lượt bay song song nên nhiều lượt cùng hỏng là chuyện thường
            // (mất sóng thì cả sáu cùng rụng). Chỉ lượt đầu tiên được dọn và gọi
            // done(); những lượt sau rơi vào đây khi .tmp đã xoá xong.
            if (bailed) return;
            bailed = true;
            if (!ctl.why) ctl.why = kind || "failed";
            cc.error("CdnUpdater: " + part.remote + " bo cuoc - " + why);
            // File lấy lại từ staging/ là tiến độ của lượt trước: giữ.
            for (var k = 0; k < written.length; k++)
                if (!written[k].staged) jsb.fileUtils.removeFile(written[k].tmp);
            done();
        };

        // Một blob rụng vì lý do có thể do đường truyền: xếp lại cuối hàng thay vì
        // bỏ cả lượt. Không hẹn giờ chờ rồi mới thử lại — JSB không có timer nào
        // đáng tin ở tầng này, mà năm lượt còn lại vẫn đang bay nên tự nó đã giãn
        // ra rồi. Không cộng lại vào bytesTotal: file này chưa lần nào tính vào
        // bytesDone, mốc tiến độ vẫn khớp.
        var retry = function (f, why) {
            if (bailed) return;
            // Game đã có: lỗi đầu tiên là người chơi vào bản đang có ngay; lượt chạy tiếp
            // nền (thử lại như thường) vào staging/.
            if (ctl.present && !ctl.detached) self._detach(ctl, "loi blob dau tien");
            if (retriesLeft <= 0) {
                fail(why + " (da can quy thu lai)", ctl.netErr ? "offline" : "failed");
                return;
            }
            retriesLeft--;
            cc.log("CdnUpdater: " + part.remote + " thu lai " + f.path + " - " + why +
                   ", con " + retriesLeft + " luot");
            // Đợi một chút rồi mới xếp lại (mất sóng chốc lát thì thử ngay cũng hụt).
            // `waiting` giữ cho pump() không tưởng đã hết việc trong lúc chờ.
            waiting++;
            self._later(self.BLOB_RETRY_WAIT_MS, function () {
                waiting--;
                if (bailed) return;
                need.push(f);
                pump();
            });
        };

        var finish = function () {
            if (finished || bailed) return;
            finished = true;
            // Kiểm ĐỦ mọi file tạm còn nằm đó TRƯỚC khi đổi tên file đầu tiên: thiếu
            // một cái mà đã đổi tên nửa số kia là live/ lai hai bản. Liệt kê thư mục một
            // lần thay cho isFileExist từng file (P1).
            var exT = null, exS = null;
            if (written.length > 32) {
                var relT = [], relS = [];
                for (var m0 = 0; m0 < written.length; m0++) (written[m0].staged ? relS : relT).push(written[m0].path);
                exT = relT.length ? self._existSet(live, relT) : {};
                exS = relS.length ? self._existSet(stDir, relS) : {};
                if (!exT || !exS) exT = exS = null;
            }
            for (var m = 0; m < written.length; m++) {
                if (!self._exists(written[m].staged ? exS : exT, written[m].tmp)) {
                    finished = false;
                    fail("mat file tam " + written[m].tmp);
                    return;
                }
            }
            // Lượt NỀN (game đã có, người chơi có thể đang chơi trên live/): KHÔNG đổi tên
            // vào live/. Cất vào staging/ + bảng, lần chạm ô sau đổi tên. Sắp ghi mà đã
            // trễ (COMMIT_LATE_MS) cũng thành lượt nền.
            self._commitLate(ctl);
            if (ctl.detached) {
                var sm = self._readStaged(stIndex);
                var kept = 0, madeS = {};
                for (var b = 0; b < written.length; b++) {
                    var wb = written[b];
                    if (wb.staged) { kept++; continue; }
                    var to = stDir + wb.path;
                    self._ensureParent(to, madeS);
                    if (jsb.fileUtils.renameFile(wb.tmp, to)) {
                        sm[wb.path] = wb.sha256;
                        kept++;
                    } else {
                        jsb.fileUtils.removeFile(wb.tmp);
                    }
                }
                self._writeStaged(stIndex, sm);
                cc.log("CdnUpdater: " + part.remote + " tai nen xong " + kept + " file vao staging, lan cham o sau ghi vao game");
                self._track("cdn_part_staged", part.name);
                done();
                return;
            }
            // Đổi tên hàng loạt qua nhật ký (THẤP-5), _commitMoves.
            var moves = [], relTmp = [], relSt = [], paths = [], fromSt = false;
            for (var k = 0; k < written.length; k++) {
                var w = written[k];
                moves.push([w.tmp, w.dest, w.path, w.sha256]);
                (w.staged ? relSt : relTmp).push(w.path);
                paths.push(w.path);
                if (w.staged) fromSt = true;
            }
            var groups = [];
            if (relTmp.length) groups.push([live, live, tmpExt, relTmp]);
            if (relSt.length) groups.push([stDir, live, "", relSt]);
            self._commitMoves(part, { moves: moves, groups: groups, manifest: manifest, manifestText: manifestText,
                                      etag: etag, state: state, only: only, paths: paths, ctl: ctl }, function (err, kind) {
                if (err) {
                    finished = false;
                    // Nhật ký còn giữ: file .tmp là nguồn để làm nốt — fail() không được xoá.
                    // Nhật ký đã bỏ (hỏng ở nhóm file mới / phần con): .tmp không ai dùng lại
                    // (lần sau ghi tên .tmpN mới) -> fail() xoá, đúng lúc đang thiếu chỗ (N12-4).
                    if (self._journalHeld[part.remote]) written = [];
                    fail(err, kind);
                    return;
                }
                if (fromSt || jsb.fileUtils.isFileExist(stIndex)) {
                    // Dọn bảng staging: bỏ mục đã vào live/ (state cùng sha), mục manifest này
                    // không còn nhắc hay lệch sha (P4). Bảng rỗng thì dọn cả cây.
                    var shaOf = {};
                    for (var y = 0; y < manifest.files.length; y++) shaOf[manifest.files[y].path] = manifest.files[y].sha256;
                    var left0 = self._readStaged(stIndex), any0 = false, ch0 = false;
                    for (var y2 in left0) {
                        if (!left0.hasOwnProperty(y2)) continue;
                        if (state[y2] === left0[y2] || shaOf[y2] !== left0[y2]) {
                            delete left0[y2];
                            jsb.fileUtils.removeFile(stDir + y2);
                            ch0 = true;
                        } else {
                            any0 = true;
                        }
                    }
                    if (!any0) {
                        self._removeTree(stDir);
                        jsb.fileUtils.removeFile(stIndex);
                    } else if (ch0) {
                        self._writeStaged(stIndex, left0);
                    }
                }
                cc.log("CdnUpdater: " + part.remote + " cap nhat " + written.length + " file" + (only ? " (phan con)" : ""));
                done();
            });
        };

        var fetchOne = function (f) {
            var url = self._blobUrl(part, f.sha256 + self._ext(f.path));

            var limit = Math.min(self.BLOB_TIMEOUT_MAX_MS,
                self.BLOB_TIMEOUT_MS + Math.ceil((f.size || 0) / self.BLOB_MIN_RATE));
            var sent = Date.now();
            self._request(url, { timeout: limit, binary: true }, function (status, data) {
                active--;
                if (bailed) return;
                // Lỗi mạng TỨC THÌ: thử lại vô ích, dừng ngay (INSTANT_FAIL_MS). Cả lượt
                // chưa về nổi một blob mà đã hai lần lỗi mạng: cũng là không có mạng.
                // "Lần thứ hai" = một request GỬI SAU lỗi mạng đầu tiên cũng hỏng (sáu
                // blob cùng rụng vì một lần chập chờn chỉ tính là một).
                if (status === 0) {
                    var again = !ctl.anyByte && ctl.netErrAt && sent > ctl.netErrAt;
                    if (!ctl.netErrAt) ctl.netErrAt = Date.now();
                    if ((Date.now() - sent) < self.INSTANT_FAIL_MS || again) {
                        fail("blob " + f.path + " -> loi mang" + (again ? " lan 2, chua blob nao ve" : " tuc thi"), "offline");
                        return;
                    }
                }

                // Ba nhánh dưới đây đều THỬ LẠI chứ không bỏ cuộc ngay: status 0
                // (mất sóng chốc lát / quá hạn), độ dài lệch và sha256 lệch đều là
                // triệu chứng của một phản hồi bị cắt giữa chừng. Cạn quỹ thì retry()
                // tự gọi fail(), nên đường bỏ cuộc vẫn còn nguyên.
                if (status !== 200 || !data) {
                    if (status === 0) ctl.netErr = true;
                    retry(f, "blob " + f.path + " -> status " + status);
                    return;
                }
                if (f.size && data.length !== f.size) {
                    retry(f, "blob " + f.path + " dai " + data.length + " byte, manifest noi " + f.size);
                    return;
                }

                var dest = live + f.path;
                self._ensureParent(dest);
                var tmp = dest + tmpExt;
                // Kiểm băm TRƯỚC khi ghi, không phải sau: ghi rồi mới kiểm thì
                // đã tốn một vòng I/O cho dữ liệu chắc chắn vứt đi. Trước 02/12 băm
                // cả file một nhát ngay trong callback (file 400 KB = cả trăm ms
                // đứng hình); giờ _verifyWrite băm trên luồng nền (native) hoặc chia
                // khung theo ngân sách chung (JS).
                verifying++;
                self._verifyWrite(data, f.sha256, tmp, function (err, kind) {
                    verifying--;
                    if (bailed) {
                        // fail() đã dọn .tmp của lượt này trước khi file này kịp ghi.
                        // Đuôi .tmp<N> là của riêng lượt này, xoá không đụng ai.
                        if (!err) jsb.fileUtils.removeFile(tmp);
                        return;
                    }
                    if (err) {
                        // Băm lệch = phản hồi hỏng -> thử lại. Ghi hỏng là chuyện của
                        // ĐĨA (hết chỗ, không có quyền), thử lại cũng hỏng y hệt — bỏ
                        // cuộc luôn, đừng đốt quỹ.
                        if (kind === "sha") retry(f, "blob " + f.path + " " + err);
                        else fail(err);
                        return;
                    }
                    written.push({ tmp: tmp, dest: dest, path: f.path, sha256: f.sha256 });
                    ctl.anyByte = true;
                    bytesDone += data.length;
                    if (onProgress) onProgress(bytesDone, bytesTotal);
                    pump();
                }, dead);
                // Khe tải đã trống (active-- ở trên): kéo blob kế trong lúc file này
                // còn đang băm.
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
            // Không phát thêm khi đã có nhiều file về mà chưa băm xong: mạng nhanh hơn
            // băm (đường JS) thì cả phần sẽ dồn trong RAM.
            var hold = cursor < need.length && holding();
            while (!hold && active < self.BLOB_PARALLEL && cursor < need.length &&
                   verifying < 2 * self.BLOB_PARALLEL) {
                active++;
                fetchOne(need[cursor++]);
            }
            // Hết file để phát, không còn lượt nào đang bay VÀ không còn file nào
            // đang băm / ghi -> xong.
            if (active === 0 && verifying === 0 && waiting === 0 && cursor >= need.length) finish();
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
        ctl = ctl || { cancelled: false };
        // Lượt phần con (fetchPart) dùng staging / chunks / bảng RIÊNG: lượt chính
        // đang dở (giữ staging để tải tiếp) và lượt phần con không bao giờ dọn hay
        // lọc tiến độ của nhau (review 02/12).
        var sub = ctl.only ? "sub-" : "";
        var staging = part.local + sub + "staging/";
        var indexPath = part.local + sub + "staging.json";
        var chunkDir = part.local + sub + "chunks/";
        var t0 = Date.now();

        var bundle = manifest.bundle;
        var chunks = bundle && bundle.chunks;
        var runTag = ++self._runSeq;
        // Manifest của fetchPart có thể là object giữ lại (_selectPart): xoá dấu đo / số
        // lần thử của lượt trước trên từng mảnh.
        for (var c0 = 0; chunks && c0 < chunks.length; c0++) {
            var k0 = chunks[c0];
            if (k0) k0._t0 = k0._t1 = k0._alt = k0._frames = k0._mode = undefined;
        }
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
        // Bỏ NGAY khỏi bảng (và ghi lại) mọi mục không khớp sha MANIFEST này (không
        // phải chỉ tập lượt này cần: file phần con đã cắt dở thì giữ). Không bỏ thì:
        // lượt này ghi staging/<p> nội dung mới, app bị giết trước khi kịp ghi bảng,
        // bảng còn nói "<p> = sha cũ" — một lượt sau đòi lại đúng sha cũ (publish
        // A -> B -> A) sẽ tin nhầm file nội dung B.
        var dropped = false;
        for (var sp in staged) {
            if (!staged.hasOwnProperty(sp)) continue;
            if (!byPath[sp] || staged[sp] !== byPath[sp].sha256) {
                delete staged[sp];
                dropped = true;
            }
        }
        if (dropped) this._writeStaged(indexPath, staged);
        var have = {};
        var stHit = [];
        for (var p in want)
            if (want.hasOwnProperty(p) && staged[p] === want[p].sha256) stHit.push(p);
        var stEx = stHit.length > 32 ? this._existSet(staging, stHit) : null;
        for (var h0 = 0; h0 < stHit.length; h0++)
            if (this._exists(stEx, staging + stHit[h0])) have[stHit[h0]] = true;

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
        this._sweepChunkDir(chunkDir);

        // Trạng thái từng mảnh: 0 chờ tải, 1 đang tải, 2 đã nằm trong chunks/,
        // 4 đang cắt, 3 đã cắt xong. Mảnh cắt hỏng quay về 0 (xoá file, tải lại).
        var st = [];
        var tries = [];
        for (i = 0; i < todo.length; i++) { st.push(0); tries.push(0); }
        var bytesDone = 0;     // mảnh đã cắt xong
        var bytesLanded = 0;   // đã nằm trong chunks/, chưa cắt xong
        var partial = {};      // chỉ số mảnh đang tải -> byte đã về của nó
        var downloading = 0;   // số mảnh đang tải
        var unpacking = false;
        var stopped = false;
        // Đi trước việc cắt bao nhiêu mảnh (đang tải + đã nằm chờ cắt). Cắt bằng JS
        // thì cắt chậm hơn mạng: một mảnh là đủ, nhiều hơn chỉ chất đống file mảnh.
        // Cắt native gần như tức thì, thời gian lúc này là độ trễ đi-về của mỗi mảnh
        // (~0,5 s qua worker) — tải hai mảnh cùng lúc rút gần nửa thời gian.
        var ahead = self._native() ? 2 : 1;

        var report = function () {
            var p = 0;
            for (var k in partial) if (partial.hasOwnProperty(k)) p += partial[k];
            if (onProgress) onProgress(Math.min(bytesDone + bytesLanded + p, bytesTotal), bytesTotal);
        };

        // P6: bảng staging.json (cả nghìn mục với game to) ghi tối đa mỗi STAGE_WRITE_MS chứ
        // không sau từng mảnh. File mảnh đã cắt chỉ xoá SAU lần ghi bảng phủ nó: app bị giết
        // trước lần ghi thì lần sau cắt lại từ file mảnh còn đó (land), không tải lại.
        var stageDirty = false, stageAt = 0, stageT = null, rmQ = [];
        var flushStage = function () {
            if (stageT) { self._cancelLater(stageT); stageT = null; }
            // Lượt đã huỷ / khép: bảng trong RAM có thể đã cũ và lượt mới có thể đang dùng
            // bảng + file mảnh — không ghi, không xoá mảnh (lần sau cắt lại từ file mảnh).
            if (ctl.cancelled || ctl.over) {
                stageDirty = false;
                rmQ = [];
                return;
            }
            if (stageDirty) {
                stageDirty = false;
                stageAt = Date.now();
                self._writeStaged(indexPath, staged);
            }
            for (var r = 0; r < rmQ.length; r++) jsb.fileUtils.removeFile(rmQ[r]);
            rmQ = [];
        };
        ctl.stageWrite = function () {
            stageDirty = true;
            if (Date.now() - stageAt >= self.STAGE_WRITE_MS) {
                flushStage();
                return;
            }
            if (!stageT) {
                stageT = self._later(self.STAGE_WRITE_MS, function () {
                    stageT = null;
                    // Lượt đã khép / huỷ (bảng trong RAM có thể đã cũ — THẤP-3a): không ghi.
                    if (!(stopped || ctl.cancelled || ctl.over)) flushStage();
                });
            }
        };

        var fail = function (why, kind) {
            if (stopped) return;
            flushStage();
            stopped = true;
            if (!ctl.why) ctl.why = kind || "failed";
            // KHÔNG xoá staging/ hay chunks/: đó chính là tiến độ để lần sau tải tiếp.
            cc.error("CdnUpdater: " + part.remote + " dung tai - " + why + ", giu staging de tai tiep");
            // Lượt nền của game đã có hỏng không phải "tải hỏng" người chơi thấy: tên riêng
            // để số liệu cdn_part_fail không phình.
            self._track(ctl.present ? "cdn_part_fail_bg" : "cdn_part_fail", part.name);
            done();
        };

        var cancelled = function () {
            if (!ctl.cancelled) return false;
            if (!stopped) {
                flushStage();
                stopped = true;
                cc.log("CdnUpdater: " + part.remote + " huy tai theo yeu cau, giu staging de tai tiep");
                done();
            }
            return true;
        };

        var finish = function () {
            if (stopped || cancelled() || ctl.over) return;
            flushStage();
            // Kiểm ĐỦ mọi file nguồn trong staging/ TRƯỚC khi đổi tên file đầu tiên:
            // thiếu một cái mà đã đổi tên nửa số kia là live/ lai hai bản. Thiếu thì
            // bỏ mục đó khỏi bảng và dừng — lần sau chỉ tải lại mảnh chứa nó. Liệt kê
            // thư mục một lần thay cho isFileExist từng file (P1).
            var names = [];
            for (var q0 in want) if (want.hasOwnProperty(q0)) names.push(q0);
            var exF = names.length > 32 ? self._existSet(staging, names) : null;
            for (var n0 = 0; n0 < names.length; n0++) {
                if (!self._exists(exF, staging + names[n0])) {
                    delete staged[names[n0]];
                    self._writeStaged(indexPath, staged);
                    fail("mat file staging " + names[n0]);
                    return;
                }
            }
            // Lượt NỀN (game đã có, người chơi có thể đang chơi trên live/): KHÔNG đổi tên
            // vào live/. Mọi file đã nằm trong staging/ + bảng; lần chạm ô sau lượt mới
            // thấy đủ (todo rỗng) và chỉ còn đổi tên. Sắp ghi mà đã trễ (COMMIT_LATE_MS)
            // cũng thành lượt nền.
            self._commitLate(ctl);
            if (ctl.detached) {
                stopped = true;
                self._removeTree(chunkDir);
                cc.log("CdnUpdater: " + part.remote + " tai nen xong " + need.length + " file vao staging trong " + (Date.now() - t0) +
                    " ms, lan cham o sau ghi vao game");
                self._track("cdn_part_staged", part.name);
                done();
                return;
            }
            stopped = true;
            jsb.fileUtils.createDirectory(live);
            var moves = [];
            for (var q = 0; q < names.length; q++) moves.push([staging + names[q], live + names[q], names[q], want[names[q]].sha256]);
            self._commitMoves(part, { moves: moves, groups: [[staging, live, "", names]], manifest: manifest,
                                      manifestText: manifestText, etag: etag, state: state, only: ctl.only || null,
                                      paths: names, ctl: ctl }, function (err, kind) {
                if (err) {
                    stopped = false;
                    fail(err, kind);
                    return;
                }
                self._removeTree(staging);
                self._removeTree(chunkDir);
                jsb.fileUtils.removeFile(indexPath);
                cc.log("CdnUpdater: " + part.remote + " cap nhat " + need.length + " file qua " + todo.length + " manh trong " + (Date.now() - t0) + " ms");
                self._track("cdn_part_done", part.name);
                done();
            });
        };

        var chunkFile = function (ch) { return chunkDir + ch.sha256 + ".bin"; };

        // Mảnh i hỏng (tải lỗi, lệch dài, lệch sha): đợi rồi phát lại.
        var retry = function (i, why, again) {
            tries[i]++;
            var label = "manh " + (i + 1) + "/" + todo.length + " " + why;
            // Game đã có: lỗi mảnh đầu tiên là người chơi vào bản đang có ngay; lượt chạy
            // tiếp nền (thử lại như thường) vào staging/.
            if (ctl.present && !ctl.detached) self._detach(ctl, "loi manh dau tien");
            if (tries[i] > self.CHUNK_RETRY) {
                fail(label + " (da thu " + tries[i] + " lan)", ctl.netErr ? "offline" : "failed");
                return;
            }
            var wait = self.CHUNK_RETRY_WAIT_MS[Math.min(tries[i], self.CHUNK_RETRY_WAIT_MS.length) - 1];
            cc.log("CdnUpdater: " + part.remote + " thu lai " + label + " sau " + wait + " ms");
            // KHÔNG báo tiến độ ở đây: lên lịch thử lại không phải sự kiện thật (nhịp
            // "còn sống" của _alive đã giữ sảnh). Báo ở đây là lượt mạng chết giữ sảnh mãi.
            // Chỉ báo CHỮ cho sảnh ("mạng yếu, đang thử lại n/3").
            self._note(ctl, tries[i], self.CHUNK_RETRY);
            self._later(wait, function () {
                if (stopped || cancelled()) return;
                again();
            });
        };

        var pumpDownload = function () {
            if (stopped || cancelled()) return;
            var landed = 0, i;
            for (i = 0; i < st.length; i++) if (st[i] === 2) landed++;
            // Chỉ đi trước `ahead` mảnh so với việc cắt (đang tải + đã nằm chờ cắt,
            // không kể mảnh đang cắt). Lượt nền: việc cắt đứng chờ về sảnh, mạng thì cứ
            // tải hết vào chunks/. Nhưng KHÔNG BAO GIỜ quá DL_SLOTS task cùng lúc: task chờ
            // trong hàng Java không có byte nào, lưới CHUNK_GUARD_MS (hẹn từ lúc tạo task)
            // sẽ bỏ oan nó rồi phát lại, hai task cùng ghi một .part (review 02/12, P1).
            var lim = ctl.detached ? Math.max(ahead, todo.length) : ahead;
            if (downloading >= self.DL_SLOTS || downloading + landed >= lim) return;
            // Lượt nền nhường khe Downloader cho mọi lượt tiền cảnh (người chơi đang đợi
            // game khác / gói phụ): không phát task mới, kiểm lại mỗi giây (review 02/12, Q1).
            // Và không lượt nào phát task khi Downloader đã đủ khe (task của lượt KHÁC):
            // task chờ trong hàng Java bị lưới 16 s bắt oan.
            if ((ctl.detached && self._fgBusy()) || self._dlFull()) {
                waitLater();
                return;
            }
            for (i = 0; i < st.length && st[i] !== 0; i++) { /* tìm mảnh chờ đầu tiên */ }
            if (i >= st.length) return;
            var idx = i;
            var ch = todo[idx];
            var file = chunkFile(ch);
            // Luôn tải vào tên tạm RIÊNG của lượt này (và của lần thử này sau khi lưới
            // CHUNK_GUARD_MS bỏ một task), xong mới đổi tên về <file>: task của một lượt /
            // lần thử đã bỏ có thể còn sống (không huỷ được từ JS) và còn ghi .part của nó
            // — dùng chung tên thì Downloader nối (Range) hai luồng vào một file (Q2).
            // runTag đếm lại từ 1 mỗi lần mở app: trùng tên .part của phiên TRƯỚC (app đã
            // bị giết, không còn ai ghi) thì Downloader nối tiếp — cùng sha mảnh nên đúng
            // nội dung, sai thì bước băm bắt. Mảnh đã xong (<sha>.bin) luôn được giữ.
            var dlFile = chunkDir + ch.sha256 + "." + runTag + (ch._alt ? "r" + ch._alt : "") + ".dl";
            if (jsb.fileUtils.isFileExist(file)) {
                // Còn từ lần trước (app bị giết lúc chưa kịp cắt). Cắt sẽ kiểm lại
                // độ dài + sha; sai thì xoá và tải lại.
                land(idx);
                return;
            }
            st[idx] = 1;
            downloading++;
            partial[idx] = 0;
            ch._t0 = Date.now();
            // Định danh RIÊNG mỗi lần thử: lưới JS (CHUNK_GUARD_MS) bỏ một task treo thì
            // callback muộn của nó tra không ra, không đụng lần thử mới.
            var id = part.remote + "/" + ch.sha256 + "#" + (++self._runSeq);
            var over = false;
            var guard = null;
            var lastByte = Date.now();
            var sentAt = lastByte, gotByte = false;
            // Hẹn MỘT lần; nổ thì so với lúc có byte cuối, còn sớm thì hẹn tiếp phần còn
            // lại (không hẹn lại ở mỗi nhịp byte — mỗi 4 KB một hẹn giờ là rác).
            var armGuard = function (ms) {
                guard = self._later(ms, function () {
                    guard = null;
                    if (over) return;
                    var quiet = Date.now() - lastByte;
                    if (quiet < self.CHUNK_GUARD_MS) {
                        armGuard(self.CHUNK_GUARD_MS - quiet);
                        return;
                    }
                    // Task treo vẫn chiếm một khe của jsb.Downloader của NÓ (không huỷ được
                    // từ JS): Downloader đó thôi nhận task mới — chỉ khi nó còn là cái
                    // đang dùng (task của lượt cũ không được thay Downloader của lượt mới).
                    var tk = self._dlTasks[id];
                    if (tk && tk.dl === self._dl) self._dlRetire();
                    // Lượt đã dừng / huỷ: không ai đợi mảnh này. Để task tự xong — về đủ
                    // thì vẫn đổi tên thành tiến độ (TB-2).
                    if (stopped || ctl.cancelled) return;
                    // Giữ mục _dlTasks: task về muộn vẫn được nhận (late) làm tiến độ.
                    ch._alt = (ch._alt || 0) + 1;
                    onEnd("task khong goi lai, khong byte nao sau " + quiet + " ms");
                });
            };
            // Task đã bị lưới bỏ (lần thử khác đã thay) mà về muộn: mảnh đủ thì giữ làm
            // tiến độ nếu chưa ai giữ và mảnh chưa cắt; không thì bỏ file tạm.
            var late = function (err) {
                if (!err && !jsb.fileUtils.isFileExist(file) && (st[idx] === 0 || st[idx] === 1)) {
                    if (!jsb.fileUtils.renameFile(dlFile, file)) jsb.fileUtils.removeFile(dlFile);
                } else {
                    jsb.fileUtils.removeFile(dlFile);
                }
            };
            var onEnd = function (err, http) {
                if (over) { late(err); return; }
                over = true;
                self._cancelLater(guard);
                downloading--;
                ctl.dlActive = Math.max(0, (ctl.dlActive || 0) - 1);
                delete partial[idx];
                // Lượt đã dừng / huỷ: mảnh về đủ vẫn là tiến độ cho lần chạm sau (task không
                // huỷ được, tải xong sau khi người chơi bấm huỷ) — nhưng chỉ khi chưa ai giữ
                // mảnh đó (late): không thay <file> lượt khác đang cắt.
                if (stopped || ctl.cancelled) {
                    late(err);
                    cancelled();
                    return;
                }
                if (!err && !jsb.fileUtils.renameFile(dlFile, file)) err = "khong doi ten duoc " + dlFile;
                if (err) jsb.fileUtils.removeFile(dlFile);
                if (err) {
                    st[idx] = 0;
                    // Không phản hồi HTTP, chưa một byte, hỏng ngay sau khi gửi = lỗi mạng
                    // tức thì (máy bay, DNS, bị từ chối): thử lại vô ích, dừng luôn (giữ
                    // staging). Quá hạn / đứt giữa chừng / 5xx thì thử lại có giãn cách.
                    // Không đo được "tức thì" trên máy thật vì loopj tự thử lại ~7,5 s trước
                    // khi báo — nên còn soi chuỗi lỗi Java (UnknownHost, ConnectException,
                    // ENETUNREACH...) và đếm: cả lượt chưa một byte mà lỗi mạng lần thứ hai.
                    if (!http) {
                        ctl.netErr = true;
                        // "Lần thứ hai" = một mảnh GỬI SAU lỗi mạng đầu tiên cũng hỏng (hai
                        // mảnh cùng rụng vì một lần chập chờn chỉ tính là một).
                        var again = !ctl.anyByte && ctl.netErrAt && sentAt > ctl.netErrAt;
                        if (!ctl.netErrAt) ctl.netErrAt = Date.now();
                        if ((!gotByte && (Date.now() - sentAt) < self.INSTANT_FAIL_MS) || self._offlineErr(err) || again) {
                            fail("manh " + (idx + 1) + "/" + todo.length + " " + err + " - khong toi duoc CDN", "offline");
                            return;
                        }
                    }
                    // Gói phụ (fetchPart) theo manifest máy đang chạy: CDN trả 404 / 410 là
                    // mảnh của bản đó đã bị dọn (đã có bản mới) — thử lại vô ích (THẤP-2).
                    if (ctl.kind === "part" && (http === 404 || http === 410)) {
                        fail("manh " + (idx + 1) + "/" + todo.length + " " + err + " - CDN khong con manh nay (ban dang chay da cu?)", "failed");
                        return;
                    }
                    retry(idx, err, pumpDownload);
                    return;
                }
                land(idx);
            };
            ctl.dlActive = (ctl.dlActive || 0) + 1;
            var viaDownloader = self._fetchChunkFile(self._blobUrl(part, ch.sha256 + ".bin"), dlFile, id,
                function (got) {
                    // Mốc byte cuối LUÔN lùi, cả khi lượt đã dừng: lưới CHUNK_GUARD_MS của
                    // task vẫn sống không được nổ oan (TB-2). Tiến độ thì chỉ lượt sống báo.
                    lastByte = Date.now();
                    if (over || stopped || ctl.cancelled || !partial.hasOwnProperty(idx)) return;
                    partial[idx] = Math.min(got, ch.size);
                    if (got > 0) gotByte = ctl.anyByte = true;
                    // Lượt nền: không ai xem tiến độ — khỏi cộng lại tổng mỗi 4 KB, chỉ
                    // lùi đồng hồ im lặng (P3).
                    if (ctl.detached) {
                        ctl.real = ctl.last = lastByte;
                        return;
                    }
                    report();
                },
                onEnd, ch.size, ctl);
            // XHR dự phòng tự có hạn (theo cỡ); lưới chỉ cho jsb.Downloader. XHR không có
            // nhịp byte trong lúc đợi: hạn im lặng cả lượt phải dài hơn hạn một mảnh.
            if (viaDownloader) armGuard(self.CHUNK_GUARD_MS);
            else ctl.silenceMax = self.FLIGHT_SILENCE_BLOB_MS;
            // Còn chỗ thì phát tiếp (ahead > 1).
            pumpDownload();
        };

        var land = function (idx) {
            st[idx] = 2;
            ctl.anyByte = true;
            todo[idx]._t1 = Date.now();
            bytesLanded += todo[idx].size;
            report();
            // Cắt trước rồi mới phát mảnh kế: cắt đánh dấu "đang cắt" nên mảnh
            // vừa nằm không còn bị đếm là "chờ cắt", và mảnh kế được phát ngay.
            pumpUnpack();
            pumpDownload();
        };

        // Lượt nền, người chơi đang ở trong game: chưa mở việc cắt mới, cả hai đường
        // (mảnh đang cắt dở thì cắt nốt — JS trong ngân sách 3 ms); kiểm lại mỗi giây.
        // Mạng vẫn tải tiếp vào chunks/.
        var holdT = null;
        var waitLater = function () {
            if (holdT) return;
            holdT = self._later(1000, function () {
                holdT = null;
                if (stopped || cancelled()) return;
                // Đợi (về sảnh / lượt tiền cảnh xong) không phải "lượt im": lùi đồng hồ im
                // lặng. Mảnh đang tải treo thì hạn mảnh (CHUNK_TIMEOUT_MS / CHUNK_GUARD_MS)
                // vẫn bắt.
                ctl.real = ctl.last = Date.now();
                pumpUnpack();
                pumpDownload();
            });
        };
        var holding = function () {
            if (!(ctl.detached && !self._inLobby())) return false;
            waitLater();
            return true;
        };
        var pumpUnpack = function () {
            if (stopped || unpacking || cancelled()) return;
            if (holding()) return;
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
                // Bảng đã ghi (ghi thưa, P6) thì xoá ngay, chưa thì xếp hàng xoá sau lần ghi.
                if (stageDirty) rmQ.push(chunkFile(todo[i]));
                else jsb.fileUtils.removeFile(chunkFile(todo[i]));
                st[i] = 3;
                bytesDone += todo[i].size;
                // Một dòng mỗi mảnh: tải bao lâu, cắt + băm bao lâu và qua bao
                // nhiêu khung. Cách duy nhất soi được bộ tải trên bản release.
                var ch = todo[i];
                cc.log("CdnUpdater: " + part.remote + " manh " + (i + 1) + "/" + todo.length + " " + ch.size + " byte: tai "
                    + (ch._t1 && ch._t0 ? ch._t1 - ch._t0 : -1) + " ms, cat " + (Date.now() - (ch._t1 || 0)) + " ms qua "
                    + (ch._frames || 0) + " khung [" + (ch._mode || "?") + (ch._mode === "js"
                        ? " doc " + ch._readMs + " bam " + ch._hashMs + " ghi " + ch._writeMs + " ms" : "") + "]");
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
        // Cho nhánh cắt mảnh (JS chậm, native rơi về JS) gửi nhịp "vẫn sống".
        ctl.ping = report;
        report();
        pumpDownload();
        return true;
    },

    /**
     * Cắt một mảnh (đã nằm trong file `file`) ra từng file cần, kiểm sha256, ghi
     * staging/<path>, cập nhật bảng staging.json, rồi cb(null); mảnh hỏng thì
     * cb(lý do) — file đã cắt ổn TRƯỚC đó trong cùng mảnh thì giữ, lần thử sau
     * khỏi cắt lại. Huỷ giữa chừng (ctl.cancelled) thì cb("huy").
     *
     * Hai đường, cùng một hợp đồng:
     *   native (APK mới có jsb.cdnNative): đọc + băm + cắt + ghi trên luồng nền,
     *          luồng chính chỉ nhận một callback. Native hỏng (ném lỗi, không gọi
     *          lại, báo lỗi nội bộ) -> tắt native cả phiên, cắt lại mảnh này bằng JS.
     *   JS     (APK cũ): việc chia nhỏ theo ngân sách chung mỗi khung (_slice).
     */
    _unpackChunkSliced: function (ch, file, want, have, staging, staged, indexPath, ctl, cb) {
        var nat = this._native();
        if (nat) {
            this._unpackNative(nat, ch, file, want, have, staging, staged, indexPath, ctl, cb);
            return;
        }
        this._unpackJs(ch, file, want, have, staging, staged, indexPath, ctl, cb);
    },

    /**
     * Đường JS. Một việc trong hàng _slice, đi từng bước nhỏ:
     *   1. đọc cả file mảnh — ĐỨNG MỘT MÌNH ở đầu một khung (đọc 0,5-1,4 MB là
     *      việc đồng bộ không chia được trên APK cũ), rồi nhường;
     *   2. băm từng khối HASH_BLOCK tới hết ngân sách khung;
     *   3. ghi file đã băm khớp: file nhỏ ghi luôn, file to (> WRITE_INLINE) để
     *      sang đầu khung sau cho một mình nó — không dồn ghi + băm vào một khung.
     *
     * Cắt bằng ArrayBuffer.slice thành buffer MỚI chứ không tạo view lệch offset:
     * writeDataToFile bản JSB ghi từ byte 0 của cả buffer, đưa view vào là ghi
     * nguyên mảnh vào mỗi file.
     */
    WRITE_INLINE: 64 * 1024,

    _unpackJs: function (ch, file, want, have, staging, staged, indexPath, ctl, cb) {
        var self = this;
        var data = null, base = 0;
        var k = 0;
        var hasher = null;
        var pos = 0;
        var pending = null;    // { cf, mf } đã băm khớp, chờ ghi
        var settled = false;
        ch._mode = "js";
        ch._frames = 0;
        ch._readMs = ch._hashMs = ch._writeMs = 0;
        var end = function (why) {
            if (settled) return;
            settled = true;
            data = null;
            cb(why);
        };
        var write = function () {
            var cf = pending.cf, mf = pending.mf;
            pending = null;
            var w0 = Date.now();
            var piece = new Uint8Array(data.buffer.slice(base + cf.offset, base + cf.offset + cf.size));
            var dest = staging + cf.path;
            self._ensureParent(dest);
            if (!jsb.fileUtils.writeDataToFile(piece, dest + ".tmp") || !jsb.fileUtils.renameFile(dest + ".tmp", dest)) {
                end("khong ghi duoc " + dest);
                return false;
            }
            ch._writeMs += Date.now() - w0;
            staged[cf.path] = mf.sha256;
            have[cf.path] = true;
            k++;
            return true;
        };
        this._slice(function (frameStart, deadline, first) {
            if (settled) return true;
            // Huỷ giữa chừng: báo về để lượt đóng lại (done cho người đợi). File
            // đã cắt xong trước đó vẫn nằm trong staging/, file mảnh còn nguyên.
            if (ctl.cancelled) {
                end("huy");
                return true;
            }
            ch._frames++;
            // Một mảnh to cắt bằng JS mất vài giây mà không có byte mới nào về: gửi
            // nhịp "vẫn sống" cho đồng hồ canh ở sảnh khoảng mỗi nửa giây.
            if (ctl.ping && ch._frames % 30 === 0) ctl.ping();
            // Việc nặng đồng bộ (đọc mảnh, ghi file to) chỉ chạy ở ĐẦU khung, khi
            // chưa ai tiêu gì của ngân sách; không thì nhường sang khung sau. `first`
            // (việc đầu tiên của khung) là chắc chắn được chạy: chỉ đo giờ thì một khung
            // lỡ qua mốc ms (nhịp ping ở trên, GC) là lỡ, đồng hồ thô / máy rất chậm có
            // thể lỡ mãi — mảnh không bao giờ được đọc (cdn-tests slowClock treo từ
            // b2c875e4).
            var fresh = first || (Date.now() - frameStart) < 1;
            if (!data) {
                if (!fresh) return false;
                var r0 = Date.now();
                self._stepNote = "doc manh " + ch.size + " byte";
                data = jsb.fileUtils.getDataFromFile(file);
                ch._readMs = Date.now() - r0;
                if (!data || !data.length) {
                    end("khong doc duoc file manh");
                    return true;
                }
                if (data.length !== ch.size) {
                    end("dai " + data.length + " byte, manifest noi " + ch.size);
                    return true;
                }
                base = data.byteOffset || 0;
                return false;
            }
            if (pending) {
                if (!fresh) return false;
                self._stepNote = "ghi " + pending.cf.size + " byte";
                if (!write()) return true;
                if (Date.now() >= deadline) return false;
            }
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
                var h0 = Date.now();
                while (pos < cf.size) {
                    var n = Math.min(self.HASH_BLOCK, cf.size - pos);
                    hasher.update(data, cf.offset + pos, cf.offset + pos + n);
                    pos += n;
                    if (Date.now() >= deadline && pos < cf.size) {
                        ch._hashMs += Date.now() - h0;
                        return false;
                    }
                }
                var got = hasher.hex();
                hasher = null;
                ch._hashMs += Date.now() - h0;
                if (got !== mf.sha256) {
                    end("file " + cf.path + " sha256 " + got + ", manifest noi " + mf.sha256);
                    return true;
                }
                pending = { cf: cf, mf: mf };
                if (cf.size > self.WRITE_INLINE || Date.now() >= deadline) return false;
                if (!write()) return true;
                if (Date.now() >= deadline) return false;
            }
            if (ctl.stageWrite) ctl.stageWrite();
            else self._writeStaged(indexPath, staged);
            end(null);
            return true;
        }, function (e) {
            end("loi JS khi cat manh: " + e);
        }, "cat js");
    },

    /**
     * Đường native: một lời gọi jsb.cdnNative.unpack cho cả mảnh. Native báo
     * (code, msg, doneCount): doneCount file ĐẦU danh sách đã nằm trong staging/
     * đúng sha (kể cả khi hỏng ở file sau), code 0 = xong, 1 = dữ liệu hỏng (độ
     * dài / sha lệch -> tải lại mảnh), 2 = ghi đĩa hỏng, 3 = native không làm được
     * (tham số lạ, lỗi nội bộ) -> rơi về JS. Mã nào khác, hoặc code 0 mà doneCount
     * không đủ, đều coi như 3. Native báo "dữ liệu hỏng" hai mảnh liên tiếp thì
     * nghi chính native: tắt, cắt lại bằng JS (JS cũng thấy hỏng thì là mảnh hỏng
     * thật, đường thử lại mảnh như cũ).
     */
    _unpackNative: function (nat, ch, file, want, have, staging, staged, indexPath, ctl, cb) {
        var self = this;
        var list = [];
        for (var k = 0; k < ch.files.length; k++) {
            var cf = ch.files[k];
            var mf = want[cf.path];
            if (!mf || have[cf.path]) continue;
            list.push({ path: cf.path, offset: cf.offset, size: cf.size, sha256: mf.sha256 });
        }
        ch._mode = "native";
        ch._frames = 0;
        if (!list.length) {
            if (ctl.stageWrite) ctl.stageWrite();
            else this._writeStaged(indexPath, staged);
            cb(null);
            return;
        }
        var settled = false;
        var timer = null;
        var fallback = function (why) {
            self._nativeOff(why);
            // Nhịp "vẫn sống" cho đồng hồ canh ở sảnh: đường JS cắt lại mảnh này mất
            // vài giây không có byte nào mới.
            if (ctl.ping) ctl.ping();
            self._unpackJs(ch, file, want, have, staging, staged, indexPath, ctl, cb);
        };
        timer = this._later(this.NATIVE_TIMEOUT_MS, function () {
            if (settled) return;
            settled = true;
            fallback("unpack khong goi lai sau " + self.NATIVE_TIMEOUT_MS + " ms");
        });
        try {
            nat.unpack(file, ch.size, staging, JSON.stringify(list), function (code, msg, doneCount) {
                if (settled) return;
                settled = true;
                var s0 = Date.now(), e0 = self._extMs;
                try {
                    self._cancelLater(timer);
                    var n = Math.min(Math.max(0, doneCount | 0), list.length);
                    for (var i = 0; i < n; i++) {
                        staged[list[i].path] = list[i].sha256;
                        have[list[i].path] = true;
                    }
                    // Lượt đã huỷ / xong: bảng trong RAM của nó đã cũ (lượt mới có thể đang ghi
                    // bảng của mình) — không ghi đè. File đã cắt nằm trong staging/ không có mục
                    // bảng thì lần sau cắt lại từ file mảnh còn giữ (THẤP-3a).
                    if (n && !(ctl.cancelled || ctl.over)) {
                        if (ctl.stageWrite) ctl.stageWrite();
                        else self._writeStaged(indexPath, staged);
                    }
                    if (code === 0 && n === list.length) {
                        self._natBad = 0;
                        cb(null);
                        return;
                    }
                    if (code === 1 || code === 2) {
                        if (code === 1 && ++self._natBad >= 2) {
                            fallback("unpack bao du lieu hong " + self._natBad + " manh lien tiep: " + msg);
                            return;
                        }
                        cb(String(msg || ("native loi " + code)));
                        return;
                    }
                    fallback("unpack: ma " + code + " " + msg + " (" + n + "/" + list.length + ")");
                } finally {
                    self._slowCb("native cat xong", s0, e0);
                }
            });
        } catch (e) {
            if (settled) return;
            settled = true;
            this._cancelLater(timer);
            fallback("unpack nem loi: " + e);
        }
    },

    /**
     * Kiểm sha256 của `data` rồi ghi nó ra `path`. cb(null) khi đã nằm trên đĩa;
     * cb(lý do, "sha") khi băm lệch (thử lại được); cb(lý do, "io") khi ghi hỏng.
     * cb gọi ĐÚNG MỘT LẦN. Native: băm + ghi trên luồng nền. JS: băm chia khung
     * theo ngân sách chung; file nhỏ ghi luôn, file to ghi ở đầu một khung riêng.
     * dead(): lượt của bên gọi đã chết (bỏ cuộc / huỷ) -> bỏ việc JS còn dở.
     */
    _verifyWrite: function (data, sha256, path, cb, dead) {
        var self = this;
        var once = false;
        var reply = function (err, kind) {
            if (once) return;
            once = true;
            cb(err, kind);
        };
        var nat = this._native();
        if (nat) {
            var settled = false;
            var timer = null;
            var fallback = function (why) {
                self._nativeOff(why);
                self._verifyWrite(data, sha256, path, reply, dead);
            };
            timer = this._later(this.NATIVE_TIMEOUT_MS, function () {
                if (settled) return;
                settled = true;
                fallback("writeVerified khong goi lai sau " + self.NATIVE_TIMEOUT_MS + " ms");
            });
            // Native ghi vào tên RIÊNG rồi JS mới đổi tên: native quá hạn mà JS đã làm
            // lại bằng đường JS (ghi `path`) thì lần ghi muộn của native không đè lên (THẤP-3b).
            var npath = path + ".n";
            try {
                nat.writeVerified(data, sha256, npath, function (code, msg) {
                    if (settled) {
                        jsb.fileUtils.removeFile(npath);
                        return;
                    }
                    settled = true;
                    // Bỏ hẹn giờ: nó giữ `data` (cả file) trong RAM tới lúc nổ.
                    self._cancelLater(timer);
                    if (code === 0 && !jsb.fileUtils.renameFile(npath, path)) {
                        jsb.fileUtils.removeFile(npath);
                        reply("khong doi ten duoc " + npath, "io");
                        return;
                    }
                    if (code === 0) reply(null);
                    else if (code === 1) reply(String(msg), "sha");
                    else if (code === 2) reply(String(msg), "io");
                    else fallback("writeVerified: ma " + code + " " + msg);
                });
            } catch (e) {
                if (settled) return;
                settled = true;
                this._cancelLater(timer);
                fallback("writeVerified nem loi: " + e);
            }
            return;
        }
        this._hashSliced(data, function (got) {
            if (got !== sha256) {
                reply("sha256 " + got + ", manifest noi " + sha256, "sha");
                return;
            }
            var write = function () {
                var ok = false;
                try { ok = jsb.fileUtils.writeDataToFile(data, path); } catch (e) { ok = false; }
                reply(ok ? null : "khong ghi duoc " + path, "io");
            };
            // File nhỏ ghi luôn (vài phần mười ms). File to ghi ở ĐẦU một khung, không
            // chung khung với khối băm cuối.
            if (data.length <= self.WRITE_INLINE) {
                write();
                return;
            }
            self._slice(function (frameStart, deadline, first) {
                if (dead && dead()) {
                    reply("luot da dung", "io");
                    return true;
                }
                if (!first && Date.now() - frameStart >= 1) return false;
                write();
                return true;
            }, function (e) { reply("loi JS khi ghi " + path + ": " + e, "io"); });
        }, function (e) { reply("loi JS khi bam: " + e, "io"); }, dead);
    },

    /**
     * Băm cả `data` theo ngân sách chung (_slice), rồi cb(hex) — đúng một lần.
     * dead() true thì bỏ dở, gọi onError("luot da dung") để bên gọi thôi đợi.
     */
    _hashSliced: function (data, cb, onError, dead) {
        var self = this;
        var hasher = Sha256.create();
        var pos = 0;
        var once = false;
        var fin = function (fn, v) {
            if (once) return;
            once = true;
            if (fn) fn(v);
        };
        this._slice(function (frameStart, deadline) {
            if (dead && dead()) {
                fin(onError, "luot da dung");
                return true;
            }
            while (pos < data.length) {
                var n = Math.min(self.HASH_BLOCK, data.length - pos);
                hasher.update(data, pos, pos + n);
                pos += n;
                if (pos < data.length && Date.now() >= deadline) return false;
            }
            fin(cb, hasher.hex());
            return true;
        }, function (e) { fin(onError, e); });
    },

    // ------------------------------------------------------- ngân sách luồng chính

    // Hàng việc nặng của MỌI lượt tải (cắt mảnh, băm, ghi) dùng chung MỘT ngân sách
    // UNPACK_BUDGET_MS mỗi khung. Mỗi việc là hàm step(frameStart, deadline) trả true
    // khi xong hẳn, false khi còn (lượt sau gọi tiếp đúng hàm đó). Việc đầu hàng
    // chạy trước; chưa xong thì nhường cả khung, không chen việc sau vào.
    _jobs: [],
    _jobsArmed: false,
    // ms đã chạy trong hàm của bên gọi (xem _out / _slowCb).
    _extMs: 0,
    // remote -> {text, state}: state.json đã parse cho _stateRO (chỉ đọc).
    _stCache: {},
    // remote -> tên phần: commit lượt chính hỏng giữa vòng đổi tên, nhật ký giữ lại (xem
    // _commitMoves); _heldGame: tên phần -> true (hasGame báo chưa có).
    _journalHeld: {},
    _heldGame: {},
    // remote -> số lần làm nốt nhật ký lượt chính hỏng (N12-3).
    _heldFails: {},
    // Số thứ tự lượt tải từng file (đuôi .tmp<N> riêng mỗi lượt, xem _apply).
    _runSeq: 0,

    _slice: function (step, onError, kind) {
        this._jobs.push({ step: step, onError: onError, kind: kind || "" });
        this._armJobs();
    },

    _armJobs: function () {
        if (this._jobsArmed || !this._jobs.length) return;
        this._jobsArmed = true;
        var self = this;
        // Không bọc đo: _runJobs tự ghi từng bước dài.
        this._later(0, function () {
            self._jobsArmed = false;
            self._runJobs();
        }, false);
    },

    _runJobs: function () {
        var frameStart = Date.now();
        var deadline = frameStart + this.UNPACK_BUDGET_MS;
        var first = true;   // việc đầu tiên của khung: chưa ai tiêu gì của ngân sách
        while (this._jobs.length) {
            var job = this._jobs[0];
            var finished;
            var s0 = Date.now(), e0 = this._extMs;
            this._stepNote = "";
            try {
                finished = job.step(frameStart, deadline, first);
                first = false;
                // P7: một bước vượt SLOW_STEP_MS là khung giật do bộ tải — ghi loại việc +
                // ghi chú (đọc / ghi bao nhiêu byte) để đo trên máy thật. Phần chạy hàm của
                // bên gọi (_out) không tính.
                var ext = this._extMs - e0;
                var sd = Date.now() - s0 - ext;
                if (sd > this.SLOW_STEP_MS)
                    cc.log("CdnUpdater: buoc " + (job.kind || "?") + " " + sd + " ms" + (this._stepNote ? " (" + this._stepNote + ")" : "") +
                        (ext > 0 ? " (+" + ext + " ms ben goi)" : ""));
            } catch (e) {
                // Một việc ném lỗi không được làm kẹt cả hàng: bỏ nó, báo chủ của nó.
                finished = true;
                cc.error("CdnUpdater: viec cat/bam nem loi: " + e);
                if (job.onError) {
                    try { job.onError(e); } catch (e2) { /* bỏ qua */ }
                }
            }
            if (!finished) break;
            // Hàng có thể đã được việc vừa xong đẩy thêm việc mới vào cuối.
            if (this._jobs[0] === job) this._jobs.shift();
            if (Date.now() >= deadline) break;
        }
        this._armJobs();
    },

    // ------------------------------------------------------------ bộ tải native

    // null = chưa dò; false = không có / đã tắt; object = jsb.cdnNative.
    _nat: null,
    // Số mảnh liên tiếp native báo "dữ liệu hỏng" (xem _unpackNative).
    _natBad: 0,

    /**
     * jsb.cdnNative (Classes/CdnNative.cpp) nếu APK này có VÀ chưa bị tắt; không thì
     * null. Dò bằng typeof trên một binding C++ — APK cũ không có thì chỉ là
     * undefined, không gọi gì sang Java (jsb.reflection tới hàm không có = treo màn đen).
     * Công tắc từ xa: config KV `cdnNative: false` tắt hẳn (lỗi native ngoài thực tế
     * mà chưa kịp ra APK sửa thì vẫn còn đường JS).
     */
    _native: function () {
        if (this._nat === false) return null;
        // Hỏi config MỖI lần, trước cả kết quả đã nhớ: config về muộn hơn lần dò đầu
        // vẫn phải tắt được. Không nhớ cái "tắt" này: config bật lại thì dùng lại.
        try {
            if (typeof JsonRemoteConfig !== "undefined" && JsonRemoteConfig.getInstance &&
                JsonRemoteConfig.getInstance().cdnNative === false)
                return null;
        } catch (e0) { /* config chưa sẵn sàng */ }
        if (this._natTune) return null;   // móc đo cdn_tune {"native":false}, chỉ trong một lượt
        if (this._nat) return this._nat;
        try {
            var n = (typeof jsb !== "undefined") ? jsb.cdnNative : null;
            if (n && typeof n === "object" && (n.version | 0) >= 1 &&
                typeof n.unpack === "function" && typeof n.writeVerified === "function") {
                this._nat = n;
                cc.log("CdnUpdater: bo tai native v" + n.version);
                return n;
            }
        } catch (e) { /* coi như không có */ }
        this._nat = false;
        return null;
    },

    /**
     * Nhịp "còn sống" của một lượt (ALIVE_PING_MS, FLIGHT_SILENCE_MAX_MS). Mỗi nhịp
     * gọi onProgress(d, t, true) của mọi bên đợi (sảnh chỉ lùi đồng hồ canh, không
     * vẽ lại %) và làm mới flight.last. Sự kiện THẬT (flight.real) do bên rót tiến
     * độ đặt. Im thật quá FLIGHT_SILENCE_MAX_MS: huỷ lượt và gọi stop() — mọi bên
     * đợi được trả lời (sảnh báo lỗi, fetchPart trả "failed"), lượt kẹt không giữ
     * chỗ mãi.
     */
    _alive: function (flight, stop) {
        var self = this;
        flight.real = Date.now();
        if (typeof setTimeout !== "function") return;   // không có hẹn giờ: thôi, đừng đệ quy
        this._watchShow();
        var prev = Date.now();
        var tick = function () {
            flight.tick = null;
            if (flight.over) return;
            var now = Date.now();
            // Hai nhịp cách nhau quá xa = scheduler vừa đứng (app xuống nền, director.pause):
            // quãng đó không phải "lượt im", đừng tự huỷ oan khi app trở lại.
            if (now - prev > 2 * self.ALIVE_PING_MS) {
                flight.real = flight.last = now;
            }
            prev = now;
            var quiet = now - flight.real;
            if (quiet >= (flight.silenceMax || self.FLIGHT_SILENCE_MAX_MS)) {
                cc.error("CdnUpdater: luot " + flight.kind + " im " + quiet + " ms khong co su kien nao, huy luot");
                self._track("cdn_flight_silent", flight.kind);
                // Lượt đã huỷ (người chơi bấm huỷ) im là vì huỷ, không phải mạng: khép lại,
                // không đổi kết quả thành "offline" (review M3).
                if (!flight.cancelled) {
                    flight.silent = true;
                    // Không một byte nào suốt quãng đó = không tới được CDN: "cần mạng".
                    if (!flight.why) flight.why = "offline";
                }
                flight.cancelled = true;
                stop();
                return;
            }
            // Lượt đã huỷ (người chơi bấm huỷ, bị lượt mới thay chỗ) vẫn canh im lặng
            // để chắc chắn khép lại, nhưng thôi báo "còn sống" cho ai.
            if (!flight.cancelled) {
                flight.last = Date.now();
                var ws = flight.waiters;
                for (var i = 0; i < ws.length; i++) {
                    if (!ws[i].onProgress) continue;
                    try { self._out(ws[i].onProgress, flight.d || 0, flight.t || 0, true); } catch (e) { /* bên đợi hỏng không được giết nhịp */ }
                }
            }
            // Nhịp kế: ALIVE_PING_MS, hoặc sớm hơn nếu hạn im lặng tới trước — để "cần
            // mạng" báo đúng 20 s chứ không trễ tới một nhịp 5 s.
            var left = (flight.silenceMax || self.FLIGHT_SILENCE_MAX_MS) - (Date.now() - flight.real);
            flight.tick = self._later(Math.max(250, Math.min(self.ALIVE_PING_MS, left)), tick);
        };
        flight.tick = this._later(this.ALIVE_PING_MS, tick);
    },

    /**
     * Lượt của game ĐÃ có (flight.present): quá PRESENT_MAX_MS từ lúc chạm, hoặc
     * PRESENT_STALL_MS không có sự kiện thật -> trả lời sảnh (vào bản đang có). Đã có
     * manifest thì lượt chạy tiếp nền (_detach); chưa có thì huỷ. Kiểm mỗi nửa giây;
     * quãng scheduler đứng (app xuống nền) không tính.
     */
    _presentGuard: function (flight, stop) {
        var self = this;
        if (typeof setTimeout !== "function") return;
        var prev = Date.now();
        var t0 = prev;
        flight.ptStart = t0;
        var tick = function () {
            flight.ptick = null;
            if (flight.over || flight.detached || flight.cancelled) return;
            if (flight.committing) {
                flight.ptick = self._later(250, tick);
                return;
            }
            var now = Date.now();
            if (now - prev > 3000) {
                flight.real = now;
                t0 += now - prev;
                flight.ptStart = t0;
            }
            prev = now;
            var quiet = now - flight.real, total = now - t0;
            // Chưa có manifest mà đã quá GAME_TIMEOUT_MS: vào game ngay, lượt hỏi manifest
            // chạy tiếp NỀN (PRESENT_MANIFEST_MS) — 200 về chậm vẫn thành cập nhật nền.
            if (!flight.applying && total >= self.GAME_TIMEOUT_MS) {
                self._detach(flight, "manifest chua ve sau " + total + " ms");
                return;
            }
            if (quiet >= self.PRESENT_STALL_MS || total >= self.PRESENT_MAX_MS) {
                var why = total >= self.PRESENT_MAX_MS ? "qua tran " + total + " ms" : "dung " + quiet + " ms khong byte nao";
                if (flight.applying) {
                    self._detach(flight, why);
                    return;
                }
                cc.log("CdnUpdater: game da co, " + why + " (chua co manifest) -> huy, vao ban dang co");
                flight.cancelled = true;
                stop();
                return;
            }
            flight.ptick = self._later(500, tick);
        };
        flight.ptick = this._later(500, tick);
    },

    /**
     * Trả lời mọi bên đợi lượt `flight` NGAY (sảnh vào bản đang có), lượt chạy tiếp NỀN:
     * xong thì dừng ở staging/, không đổi tên vào live/ (xem PRESENT_MAX_MS).
     */
    /**
     * Lượt game ĐÃ có sắp ghi vào live/ mà đã chạy >= COMMIT_LATE_MS từ lúc chạm: thả nền
     * (sảnh vào bản đang có ngay, file nằm lại staging, lần chạm sau ghi). true = đã thả.
     */
    /**
     * N12-3: nhật ký lượt chính làm nốt hỏng REINSTALL_AFTER lần (lỗi bộ nhớ không tự hết):
     * dời cả games/<Tên>/ vào thùng rác (init lần mở sau xoá), bỏ khoá + nhật ký, để lượt
     * này tải sạch. Tiến độ chơi KHÔNG nằm trong games/<Tên>/ (đã soát 02/12: mọi game lưu
     * bằng cc.sys.localStorage; file tự ghi chỉ là cache âm thanh <writable>/<x>_sounds/).
     * Bộ nhớ chỉ-đọc thật thì dời không được -> giữ khoá (false).
     */
    REINSTALL_AFTER: 2,

    _reinstall: function (part, name, why) {
        try {
            if (!this._trash(part.local)) {
                jsb.fileUtils.removeDirectory(part.local);
                if (jsb.fileUtils.isDirectoryExist(part.local)) return false;
            }
        } catch (e) { return false; }
        delete this._journalHeld[part.remote];
        delete this._heldGame[name];
        delete this._heldFails[part.remote];
        delete this._have[name];
        if (this._mfCache) delete this._mfCache[part.remote];
        delete this._stCache[part.remote];
        if (why === "seed") {
            cc.log("CdnUpdater: " + part.remote + " cay CDN lech seed APK moi -> bo, chay ban nuong trong APK (giu tien do choi: localStorage)");
            this._track("cdn_seed_reset", name);
        } else {
            cc.error("CdnUpdater: " + part.remote + " ghi vao game hong lien tuc -> cai lai sach (giu tien do choi: localStorage)");
            this._track("cdn_reinstall", name);
        }
        return true;
    },

    /**
     * Phần game NƯỚNG trong APK kèm seed (game chủ bản app — bakedCloud): live/ chỉ chứa file
     * khác seed của APK đã tải nó, còn state.json khai cả những file đang nằm trong APK. Đổi
     * APK (lên bản store mới, cài đè bản khác) thì "file trong APK" là của APK MỚI — khác nội
     * dung là game lẫn, cùng lỗi cây portal 02/12 (BootCdn.cpp checkLiveSeed).
     *
     * Nên meta giữ bản sao manifest seed mà state dựng theo (seed.json, ghi ở _saveMeta). Lần
     * mô tả đầu mỗi phiên: khác seed APK đang chạy -> soát mọi file state khai mà KHÔNG nằm
     * trong live/ (đang dựa vào APK): seed mới khác sha state (hoặc không có) là lệch. Chỉ so
     * sha của hai bảng + kiểm file có mặt, không băm.
     *   - Không lệch: ghi lại seed.json, giữ nguyên cây.
     *   - Lệch: chuyển cả games/<Tên>/ vào thùng rác (_reinstall) -> game chạy đúng bản nướng
     *     trong APK (nhất quán, chơi được cả khi mất mạng); lần chạm sau cập nhật như máy mới
     *     cài: so với seed APK mới, chỉ tải file khác seed. Không vá từng file kiểu portal: game
     *     vào được BẤT CỨ lúc nào (trần 8 s, mất mạng), không có chỗ nào chặn được tới khi vá
     *     xong — vá dở thì hoặc chạy cây lẫn, hoặc khoá game có sẵn trong APK.
     * Phần không có seed trong APK (game cloud thường, 9 game pixel) không dựa vào APK: bỏ qua.
     * Chưa có meta (chưa từng cập nhật) thì đang chạy thuần APK: không có gì để soát.
     */
    _seedCheck: function (part, name) {
        if (!part || !part.seed) return;
        try {
            var seedText = this._readFirst([part.seed + "manifest.json"]);
            if (!seedText || !jsb.fileUtils.isFileExist(part.metaDir + "state.json")) return;
            var rec = part.metaDir + "seed.json";
            if (this._readFirst([rec]) === seedText) return;
            var seedState = {};
            try { seedState = JSON.parse(this._readFirst([part.seed + "state.json"]) || "{}") || {}; } catch (e1) { seedState = {}; }
            // Tự parse state.json chứ không qua _readMeta: nó nuốt lỗi parse thành {} -> "0 lệch"
            // -> giữ cây lẫn (review vòng 15). Hỏng thì không biết file nào dựa vào APK: bỏ cây.
            var state = null;
            try { state = JSON.parse(jsb.fileUtils.getStringFromFile(part.metaDir + "state.json")); } catch (e2) { state = null; }
            if (!state || typeof state !== "object") {
                cc.log("CdnUpdater: " + part.remote + " seed APK doi, state.json hong");
                this._reinstall(part, name, "seed");
                return;
            }
            var rels = [], p;
            for (p in state) if (state.hasOwnProperty(p)) rels.push(p);
            var ex = this._existSet(part.target, rels);
            var miss = 0;
            for (var i = 0; i < rels.length; i++) {
                if (this._exists(ex, part.target + rels[i])) continue;
                if (seedState[rels[i]] !== state[rels[i]]) miss++;
            }
            if (!miss) {
                this._writeAtomic(rec, seedText);
                cc.log("CdnUpdater: " + part.remote + " seed APK doi, cay CDN van khop -> giu");
                return;
            }
            cc.log("CdnUpdater: " + part.remote + " seed APK doi, " + miss + " file dua vao APK bi lech");
            this._reinstall(part, name, "seed");
        } catch (e) {
            // Soát hỏng thì giữ nguyên như trước bản này (đường cũ), không chặn game.
            cc.error("CdnUpdater: soat seed " + part.remote + " loi: " + e);
        }
    },

    _commitLate: function (ctl) {
        if (!ctl || ctl.kind !== "main" || !ctl.present || ctl.detached || !ctl.ptStart) return false;
        var ran = Date.now() - ctl.ptStart;
        if (ran < this.COMMIT_LATE_MS) return false;
        this._detach(ctl, "sap ghi vao game luc " + ran + " ms tu luc cham");
        return !!ctl.detached;
    },

    _detach: function (flight, why) {
        if (!flight || flight.detached || flight.over || flight.cancelled) return;
        // Đang ghi vào live/: xong trong vài khung, sảnh vào game sau đó (không thả nền
        // giữa vòng đổi tên — game sẽ chạy trên cây lai).
        if (flight.committing) return;
        var self = this;
        flight.detached = true;
        this._cancelLater(flight.ptick);
        flight.ptick = null;
        var ws = flight.waiters;
        flight.waiters = [];
        cc.log("CdnUpdater: game da co, " + why + " -> vao ban dang co, cap nhat chay nen vao staging (khong dung live)");
        this._track("cdn_present_bg", flight.name || "");
        // Bất đồng bộ: _detach có thể được gọi giữa chừng một hàm của lượt tải (retry),
        // còn bên đợi (sảnh) thì nạp mã game và đổi scene.
        this._later(0, function () {
            for (var i = 0; i < ws.length; i++) {
                try { self._out(ws[i].cb); } catch (e) { cc.error("CdnUpdater: ben doi nem loi: " + e); }
            }
        });
    },

    /**
     * fetchPart: dò mạng NHẸ song song với lượt tải (review 02/12). Task jsb.Downloader
     * (loopj) gặp DNS hỏng / mạng treo thì im tới lưới CHUNK_GUARD_MS rồi hạn im lặng
     * 20 s mới thôi — game đợi gói phụ nhìn vòng xoay 20 s. Một XHR manifest (If-None-
     * Match, hạn PROBE_TIMEOUT_MS): máy bay thật status 0 tức thì, DNS hỏng ~4 s, treo
     * thì hết hạn. Probe hỏng mà lượt CHƯA về một byte nào -> dừng lượt, "offline" (task
     * đang chạy về sau vẫn nằm lại chunks/ làm tiến độ). Có byte trước thì mạng sống, bỏ
     * qua probe. 200 với ETag khác = CDN đã có bản mới hơn bản game đang chạy: chỉ ghi
     * nhận (cdn_part_outdated), vẫn tải theo manifest trên máy (mã đang chạy là bản đó).
     * Mọi lỗi nuốt im: dò mạng không được làm hỏng lượt tải.
     */
    _probePart: function (part, etag, flight, stop) {
        var self = this;
        try {
            this._request(this.BASE_URL + "/" + part.remote + "/manifest.json", {
                timeout: this.PROBE_TIMEOUT_MS,
                etag: etag
            }, function (status, text, newEtag) {
                try {
                    if (flight.over || flight.cancelled) return;
                    if (status === 0) {
                        // Đã có byte, hay đang ghi vào live/ (nhóm đã đủ trong staging, không
                        // cần mạng nữa — review N9-1): mạng mất cũng không dừng lượt.
                        if (flight.anyByte || flight.committing) return;
                        cc.log("CdnUpdater: " + part.remote + " fetchPart do mang: manifest status 0, chua byte nao -> offline");
                        flight.why = "offline";
                        flight.silent = true;      // không phải người gọi huỷ
                        flight.cancelled = true;   // lượt tải dừng ở sự kiện kế tiếp
                        stop();
                        return;
                    }
                    if (status === 200 && etag && newEtag && newEtag !== etag) {
                        cc.log("CdnUpdater: " + part.remote + " fetchPart: CDN da co ban moi hon ban dang chay (" + etag + " -> " + newEtag + ")");
                        self._track("cdn_part_outdated", part.name);
                    }
                } catch (e1) { /* bỏ qua */ }
            });
        } catch (e) { /* bỏ qua */ }
    },

    /**
     * Có lượt TIỀN CẢNH (không chạy nền, chưa huỷ, chưa xong) đang chạy không.
     */
    _fgBusy: function () {
        for (var k in this._inflight) {
            if (!this._inflight.hasOwnProperty(k)) continue;
            var f = this._inflight[k];
            if (f && !f.detached && !f.cancelled && !f.over) return true;
        }
        return false;
    },

    /**
     * Một lượt tiền cảnh sắp chạy: lượt nền nào còn task trong Downloader thì để chúng
     * ở Downloader cũ, lượt tiền cảnh đi Downloader MỚI (khe trống) — không thì mảnh của
     * nó chờ trong hàng Java, lưới 16 s bắt oan, hạn im 20 s báo "cần mạng" sai (Q1).
     * Từ đây lượt nền không phát task mới cho tới khi hết lượt tiền cảnh.
     */
    _yieldBg: function () {
        // Task đang chiếm khe Downloader hiện tại mà KHÔNG thuộc một lượt tiền cảnh còn
        // sống (lượt nền, lượt đã huỷ / dừng — task Java không huỷ được): lượt tiền cảnh
        // mới đi Downloader mới (TB-2: huỷ rồi chạm lại, lượt mới đứng 0 % ~16 s).
        var dl = this._dl;
        if (!dl) return;
        for (var id in this._dlTasks) {
            if (!this._dlTasks.hasOwnProperty(id)) continue;
            var t = this._dlTasks[id];
            if (!t || t.dl !== dl) continue;
            var f = t.owner;
            if (!f || f.detached || f.cancelled || f.over) {
                cc.log("CdnUpdater: khe Downloader dang bi task cua luot nen / da dung giu, luot tien canh di Downloader moi");
                this._dlRetire();
                return;
            }
        }
    },

    /**
     * Sảnh hết kiên nhẫn với game ĐÃ có: trả lời sảnh, lượt cập nhật chạy tiếp nền (đã
     * có manifest) hoặc huỷ (chưa có). Khác cancelGame: không bỏ phần đang tải.
     */
    detachGame: function (name) {
        var part = this._describe(name);
        var flight = part && this._inflight[part.remote];
        if (!flight || flight.cancelled || flight.kind !== "main") return false;
        if (flight.committing) return false;
        if (flight.present && flight.applying) {
            this._detach(flight, "sanh het cho");
            return true;
        }
        flight.cancelled = true;
        return true;
    },

    /**
     * Đang ở sảnh portal (không ở trong game nào). Không biết chắc thì coi như ở sảnh
     * (hành vi cũ: việc cắt / băm cứ chạy).
     */
    _inLobby: function () {
        try {
            if (typeof gv === "undefined" || !gv || !gv.mainScene || !cc.director || !cc.director.getRunningScene) return true;
            return cc.director.getRunningScene() === gv.mainScene;
        } catch (e) {
            return true;
        }
    },

    /** Chuỗi lỗi Java (jsb.Downloader) nói thẳng là không tới được mạng / CDN. */
    _offlineErr: function (msg) {
        return /UnknownHost|Unable to resolve host|No address associated|ConnectException|ENETUNREACH|EHOSTUNREACH|ECONNREFUSED|NoRouteToHost|Network is unreachable/i
            .test(String(msg || ""));
    },

    /** App trở lại từ nền: mọi lượt đang chạy coi như vừa có sự kiện (đồng hồ thật đã chạy, scheduler thì không). */
    _watchShow: function () {
        if (this._showHooked) return;
        this._showHooked = true;
        var self = this;
        try {
            if (typeof cc === "undefined" || !cc.eventManager || !cc.game || !cc.game.EVENT_SHOW) return;
            cc.eventManager.addCustomListener(cc.game.EVENT_SHOW, function () {
                var now = Date.now();
                for (var k in self._inflight) {
                    if (!self._inflight.hasOwnProperty(k) || !self._inflight[k]) continue;
                    self._inflight[k].real = self._inflight[k].last = now;
                }
            });
        } catch (e) { /* không có thì nhịp _alive vẫn tự nhận ra quãng đứng */ }
    },

    _aliveStop: function (flight) {
        flight.over = true;
        this._cancelLater(flight.tick);
        this._cancelLater(flight.ptick);
        flight.tick = flight.ptick = null;
    },

    /**
     * Báo CHỮ cho mọi bên đợi lượt `flight`: đang thử lại lần n / m (sảnh hiện "mạng yếu,
     * đang thử lại"). Đi qua onProgress(d, t, { retry: n, of: m }) — bên nhận coi như
     * nhịp còn sống (lùi đồng hồ canh, không vẽ lại %). Không phải sự kiện thật.
     */
    _note: function (flight, n, m) {
        if (!flight || !flight.waiters) return;
        var self = this;
        var info = { retry: n, of: m };
        for (var i = 0; i < flight.waiters.length; i++) {
            var w = flight.waiters[i];
            if (!w.onProgress) continue;
            try { self._out(w.onProgress, flight.d || 0, flight.t || 0, info); } catch (e) { /* bên đợi hỏng không làm hỏng lượt */ }
        }
    },

    _nativeOff: function (why) {
        if (this._nat === false) return;
        this._nat = false;
        cc.error("CdnUpdater: tat bo tai native ca phien - " + why + ", dung duong JS");
        this._track("cdn_native_off", String(why).slice(0, 80));
    },

    // jsb.Downloader dùng chung cho mọi mảnh của mọi phần; tạo lười vì lúc
    // init() binding có thể chưa sẵn. identifier -> { onBytes, cb } của task.
    // DL_SLOTS = countOfMaxProcessingTasks: một lượt không phát quá số này cùng lúc.
    DL_SLOTS: 2,
    _dl: null,
    /** Downloader hiện tại đã đủ DL_SLOTS task (của mọi lượt): task mới sẽ phải xếp hàng. */
    _dlFull: function () {
        var dl = this._downloader();
        return !!dl && (dl._load || 0) >= this.DL_SLOTS;
    },
    _dlTasks: {},

    /**
     * Bộ tải file của engine (cocos2d-x 3.17, jsb_cocos2dx_network_auto.cpp):
     * kéo trên luồng Java (loopj AsyncHttpClient), ghi <dest><suffix> rồi đổi tên,
     * callback về luồng cocos. null khi JSB không có binding — rơi về XHR.
     * timeoutInSeconds là hạn IM LẶNG của socket, không phải hạn cả file.
     */
    /** Thôi dùng Downloader hiện tại (có task bị bỏ chiếm khe); giữ tham chiếu để GC không huỷ nó giữa chừng. */
    /**
     * Đầu lượt mảnh: file tạm .dl / .dl.part trong chunks/ không thuộc task nào còn sống
     * là mồ côi (task bị lưới bỏ về muộn, app bị giết, Downloader cũ). .dl đã về đủ
     * (Java chỉ đổi .part -> .dl khi xong) mà chưa có <sha>.bin thì nhận làm mảnh (bước
     * cắt kiểm độ dài + sha); còn lại xoá (THẤP-8).
     */
    _sweepChunkDir: function (chunkDir) {
        try {
            var entries = jsb.fileUtils.listFiles(chunkDir);
            if (!entries || !entries.length) return;
            var live = {};
            for (var id in this._dlTasks) {
                if (!this._dlTasks.hasOwnProperty(id)) continue;
                var d = this._dlTasks[id] && this._dlTasks[id].dest;
                if (d) { live[d] = true; live[d + ".part"] = true; }
            }
            for (var i = 0; i < entries.length; i++) {
                var f = entries[i];
                if (f.charAt(f.length - 1) === "/" || live[f]) continue;
                var name = f.slice(f.lastIndexOf("/") + 1);
                if (/\.dl$/.test(name)) {
                    var bin = chunkDir + name.split(".")[0] + ".bin";
                    if (jsb.fileUtils.isFileExist(bin) || !jsb.fileUtils.renameFile(f, bin)) jsb.fileUtils.removeFile(f);
                } else if (/\.dl\.part$/.test(name)) {
                    jsb.fileUtils.removeFile(f);
                }
            }
        } catch (e) { /* dọn rác: nuốt */ }
    },
    /** Xoá manifest.dl / manifest.<n>.dl(.part) mồ côi (không task sống nào giữ). */
    _sweepManifestTmp: function (dir) {
        try {
            var entries = jsb.fileUtils.listFiles(dir);
            if (!entries || !entries.length) return;
            var live = {};
            for (var id in this._dlTasks) {
                if (!this._dlTasks.hasOwnProperty(id)) continue;
                var d = this._dlTasks[id] && this._dlTasks[id].dest;
                if (d) { live[d] = true; live[d + ".part"] = true; }
            }
            for (var i = 0; i < entries.length; i++) {
                var f = entries[i];
                if (live[f]) continue;
                var name = f.slice(f.lastIndexOf("/") + 1);
                if (/^manifest(\.\d+)?\.dl(\.part)?$/.test(name)) jsb.fileUtils.removeFile(f);
            }
        } catch (e) { /* dọn rác: nuốt */ }
    },
    _dlRetire: function () {
        if (!this._dl) return;
        this._dlOld = this._dlOld || [];
        // Còn task thì giữ tham chiếu (callback của chúng còn về); hết task thì nhả (THẤP-8).
        if ((this._dl._load || 0) > 0) this._dlOld.push(this._dl);
        this._dl = null;
    },

    _downloader: function () {
        if (this._dl) return this._dl;
        if (typeof jsb === "undefined" || typeof jsb.Downloader !== "function") return null;
        var self = this;
        var dl = new jsb.Downloader({
            countOfMaxProcessingTasks: this.DL_SLOTS,
            timeoutInSeconds: Math.round(this.CHUNK_TIMEOUT_MS / 1000),
            tempFileNameSuffix: ".part"
        });
        dl.setOnTaskProgress(function (task, bytes, got, total) {
            var s0 = Date.now(), e0 = self._extMs;
            var t = self._dlTasks[task.identifier];
            if (t && t.onBytes) t.onBytes(got, total);
            self._slowCb("nhip byte", s0, e0);
        });
        dl._load = 0;
        var unload = function () {
            if (dl._load > 0) dl._load--;
            if (dl !== self._dl && dl._load === 0 && self._dlOld) {
                var at = self._dlOld.indexOf(dl);
                if (at >= 0) self._dlOld.splice(at, 1);
            }
        };
        dl.setOnFileTaskSuccess(function (task) {
            var s0 = Date.now(), e0 = self._extMs;
            unload();
            var t = self._dlTasks[task.identifier];
            if (!t) return;
            delete self._dlTasks[task.identifier];
            t.cb(null);
            self._slowCb("task xong", s0, e0);
        });
        dl.setOnTaskError(function (task, code, inner, msg) {
            unload();
            var t = self._dlTasks[task.identifier];
            if (!t) return;
            delete self._dlTasks[task.identifier];
            // inner = mã HTTP Java báo (0 = không có phản hồi HTTP: mạng / quá hạn).
            t.cb("loi " + code + "/" + inner + " " + msg, inner || 0);
        });
        this._dl = dl;
        return dl;
    },

    /**
     * Kéo một mảnh về file `dest`. onBytes(got, total) theo byte trong lúc về
     * (chỉ khi có jsb.Downloader); cb(null) khi file đã nằm đúng chỗ, cb(lý do)
     * khi lỗi. Đường XHR chỉ là dự phòng: về bộ nhớ rồi ghi, không có tiến độ.
     */
    _fetchChunkFile: function (url, dest, id, onBytes, cb, size, owner) {
        var self = this;
        var dl = this._downloader();
        if (dl) {
            // owner: lượt sở hữu task (xem _yieldBg); dl: Downloader của task; dest: file
            // đích (xem _sweepChunkDir).
            this._dlTasks[id] = { onBytes: onBytes, cb: cb, owner: owner || null, dl: dl, dest: dest };
            dl._load = (dl._load || 0) + 1;
            dl.createDownloadFileTask(url, dest, id);
            return true;
        }
        // XHR đếm hạn TỔNG: hạn theo cỡ mảnh như blob lẻ, trần 50 s. Đường này không có
        // nhịp byte nào trong lúc đợi: bên gọi đặt hạn im lặng cả lượt =
        // FLIGHT_SILENCE_BLOB_MS (50 s) cho khớp.
        var limit = Math.min(50000, this.CHUNK_TIMEOUT_MS + Math.ceil((size || 0) / this.BLOB_MIN_RATE));
        this._request(url, { timeout: limit, binary: true }, function (status, data) {
            if (status !== 200 || !data) {
                cb("status " + status, status);
                return;
            }
            self._ensureParent(dest);
            if (!jsb.fileUtils.writeDataToFile(data, dest)) {
                cb("khong ghi duoc " + dest);
                return;
            }
            cb(null);
        });
        return false;
    },

    _trash: function (dir) {
        try {
            var d = dir.charAt(dir.length - 1) === "/" ? dir.slice(0, -1) : dir;
            if (!jsb.fileUtils.isDirectoryExist(d)) return true;
            var w = jsb.fileUtils.getWritablePath();
            if (w.charAt(w.length - 1) !== "/") w += "/";
            var root = w + this.TRASH_DIR;
            jsb.fileUtils.createDirectory(root);
            return jsb.fileUtils.renameFile(d, root + Date.now() + "-" + (++this._runSeq));
        } catch (e) {
            return false;
        }
    },

    /** Xoá thùng rác của phiên trước — chỉ gọi từ init (lúc splash, chưa có gì chạy). */
    _trashPurge: function () {
        try {
            var w = jsb.fileUtils.getWritablePath();
            if (w.charAt(w.length - 1) !== "/") w += "/";
            var root = w + this.TRASH_DIR;
            if (jsb.fileUtils.removeDirectory && jsb.fileUtils.isDirectoryExist(root)) jsb.fileUtils.removeDirectory(root);
        } catch (e) { /* dọn rác: nuốt */ }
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

    /**
     * Xoá cả cây thư mục. Giữa phiên KHÔNG gọi removeDirectory trên luồng chính: bản
     * Android của nó là system("rm -r ...") — fork + đợi, 10-150 ms một lần (P4; ROM chặn
     * exec thì không xoá mà vẫn báo xong). Đổi tên sang <writable>/cdntrash/<n> (tức thì,
     * cùng ổ đĩa); lần mở app sau (init, lúc splash) xoá cả thùng một lần (_trashPurge).
     * Đổi tên hỏng thì đi đường cũ. Engine không có removeDirectory thì xoá từng file.
     */
    _removeTree: function (dir) {
        if (this._trash(dir)) return;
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
    _later: function (ms, fn, tag) {
        if (typeof setTimeout === "function") {
            if (tag === false) return setTimeout(fn, ms);
            var self = this;
            return setTimeout(function () {
                var s0 = Date.now(), e0 = self._extMs;
                fn();
                self._slowCb(tag || "hen gio", s0, e0);
            }, ms);
        }
        fn();
        return null;
    },

    /**
     * P7: việc đồng bộ của bộ tải (callback, chạm ô) dài hơn SLOW_STEP_MS thì ghi log.
     * e0 = _extMs lúc vào: phần thời gian chạy hàm của bên gọi (_out) được trừ ra.
     */
    _slowCb: function (tag, s0, e0) {
        var d = Date.now() - s0;
        var ext = (typeof e0 === "number") ? this._extMs - e0 : 0;
        if (d - ext > this.SLOW_STEP_MS)
            cc.log("CdnUpdater: cham " + tag + " " + (d - ext) + " ms" + (ext > 0 ? " (+" + ext + " ms ben goi)" : ""));
    },

    /** Gọi hàm của BÊN GỌI (sảnh / game): thời gian của nó cộng vào _extMs. */
    _out: function (fn, a, b, c) {
        var c0 = Date.now();
        try {
            return fn(a, b, c);
        } finally {
            this._extMs += Date.now() - c0;
        }
    },

    /** Bỏ một hẹn giờ của _later (null thì thôi). */
    _cancelLater: function (id) {
        if (id === null || id === undefined) return;
        try {
            if (typeof clearTimeout === "function") clearTimeout(id);
        } catch (e) { /* hẹn giờ đã nổ / không có: vô hại, bên nổ tự kiểm settled */ }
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
    /**
     * state.json đã parse, CHỈ ĐỌC (hasPart gọi nhiều lần trong game): giữ theo nguyên văn,
     * file đổi là parse lại. Ai cần sửa state thì dùng _readMeta (object riêng).
     */
    _stateRO: function (part) {
        var text = this._readFirst([part.metaDir + "state.json", part.seed && part.seed + "state.json"]);
        if (!text) return {};
        var c = this._stCache[part.remote];
        if (c && c.text === text) return c.state;
        var st;
        try { st = JSON.parse(text) || {}; } catch (e) { st = {}; }
        this._stCache[part.remote] = { text: text, state: st };
        return st;
    },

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

    /** Ghi `path` qua path.tmp rồi đổi tên: bị giết giữa chừng không để lại file cụt. */
    _writeAtomic: function (path, text) {
        if (!jsb.fileUtils.writeStringToFile(text, path + ".tmp")) return false;
        return jsb.fileUtils.renameFile(path + ".tmp", path);
    },

    _saveMeta: function (part, manifestText, etag, state, stateText, recovering) {
        jsb.fileUtils.createDirectory(part.metaOut);
        // Từng file ghi .tmp rồi đổi tên (R1: bị giết đúng lúc ghi không để state.json cụt
        // -> tải lại cả phần). manifest.etag ghi SAU CÙNG: nhật ký commit dựa vào nó để biết
        // meta đã ghi xong chưa (_journalRecover).
        this._writeAtomic(part.metaOut + "manifest.json", manifestText);
        this._writeAtomic(part.metaOut + "state.json", stateText || JSON.stringify(state));
        // Seed APK mà state này dựng theo (_seedCheck): chỉ phần nướng trong APK có seed.
        // Làm nốt nhật ký (recovering) thì KHÔNG: state đó tính dưới APK của phiên trước,
        // có thể đã đổi — để _seedCheck ngay sau soát lại.
        if (part.seed && !recovering) {
            var seedText = this._readFirst([part.seed + "manifest.json"]);
            if (seedText) this._writeAtomic(part.metaOut + "seed.json", seedText);
        }
        // ETag rỗng thì đừng ghi file rỗng: lần sau đọc ra "" rồi gửi
        // If-None-Match rỗng, server trả 200 và tải lại toàn bộ.
        if (etag)
            this._writeAtomic(part.metaOut + "manifest.etag", etag);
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

    _ensureParent: function (fullPath, made) {
        var cut = fullPath.lastIndexOf("/");
        if (cut <= 0) return;
        var dir = fullPath.slice(0, cut);
        // made: thư mục đã tạo trong vòng này — vòng cả nghìn file chỉ gọi createDirectory
        // một lần mỗi thư mục (P1/P2).
        if (made) {
            if (made[dir]) return;
            made[dir] = true;
        }
        jsb.fileUtils.createDirectory(dir);
    },

    /**
     * File đang có trên đĩa trong các thư mục chứa `rels` (đường dẫn tương đối dưới `base`,
     * base kết thúc "/"): mỗi thư mục liệt kê MỘT lần (listFiles) thay cho isFileExist từng
     * file (P1-P3; cả nghìn lời gọi là cả trăm ms trên máy yếu). Trả map đường dẫn đầy đủ ->
     * true (cùng dạng base + rel, như _sweep vẫn so); null khi không liệt kê được (bên gọi
     * dùng isFileExist).
     */
    _existSet: function (base, rels) {
        try {
            if (typeof jsb.fileUtils.listFiles !== "function") return null;
            var dirs = {}, out = {};
            for (var i = 0; i < rels.length; i++) {
                var c = rels[i].lastIndexOf("/");
                dirs[c < 0 ? "" : rels[i].slice(0, c + 1)] = true;
            }
            for (var d in dirs) {
                if (!dirs.hasOwnProperty(d)) continue;
                var list = jsb.fileUtils.listFiles(base + d);
                if (!list) continue;
                for (var j = 0; j < list.length; j++) {
                    var e = list[j];
                    if (e && e.charAt(e.length - 1) !== "/") out[e] = true;
                }
            }
            return out;
        } catch (e) {
            return null;
        }
    },
    /**
     * Có file `full` không: tra tập liệt kê, TRƯỢT thì hỏi lại đĩa. listFiles (tinydir)
     * gặp một file vừa bị đổi tên giữa readdir và stat thì dừng — danh sách CỤT (review
     * N9-2); mọi chỗ gọi đều chỉ hỏi file "lẽ ra phải có", nên trượt hiếm, hỏi lại rẻ.
     */
    _exists: function (ex, full) {
        return (!!ex && !!ex[full]) || jsb.fileUtils.isFileExist(full);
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
        var self = this;
        var settle = function (status, data, etag) {
            if (finished) return;
            finished = true;
            var s0 = Date.now(), e0 = self._extMs;
            cb(status, data, etag || null);
            self._slowCb("xhr " + url.slice(url.lastIndexOf("/", url.length - 2) + 1), s0, e0);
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
