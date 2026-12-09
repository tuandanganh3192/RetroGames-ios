/**
 * Analytics — bắn sự kiện lên PostHog bằng HTTP trần, không SDK.
 *
 * VÌ SAO TÊN CHUNG CHUNG: đây là mặt tiền mà cả app gọi vào, nên tên nhà cung
 * cấp KHÔNG được xuất hiện ở đây — nhà cung cấp chính là thứ sẽ đổi. Đổi tiếp
 * sang chỗ khác, hay bắn song song hai nơi, thì chỉ ruột file này đổi; hàng
 * chục chỗ gọi bên ngoài không phải đụng tới. Bài học có thật: lớp này từng
 * tên là `FirebaseAnalytics`, và gỡ Firebase kéo theo sửa 14 chỗ gọi rải khắp
 * code chỉ vì cái tên.
 *
 * VÌ SAO KHÔNG DÙNG SDK: thêm một SDK Android là thêm vài trăm KB vào APK và
 * thêm một thứ nữa phải nâng cấp. PostHog nhận thẳng JSON qua một endpoint
 * duy nhất, nên cả tầng này gọn trong một file JS — và vì nó là JS nên nó nằm
 * ở tầng CDN, sửa được từ xa mà không build lại.
 *
 * RANH GIỚI VỚI TẦNG JAVA: file này chỉ lo sự kiện SINH RA TỪ JS. Sự kiện của
 * Java (tải ROM, core lỗi, thông báo giữ chân) đi đường riêng qua
 * `NativeAnalytics.java`, cũng POST thẳng lên cùng endpoint đó. Hai bên không
 * gọi nhau, và đó là điều kiện để không đếm đôi.
 *
 * KHOÁ: `analyticsKey` là project API key của PostHog — loại khoá CHỈ GHI, các
 * trang web nhúng thẳng vào HTML. Nó nằm trong remote config không phải để
 * giấu mà để có công tắc: đặt chuỗi rỗng là tắt hẳn analytics từ xa, khỏi build
 * lại. Khoá personal API (loại đọc được dữ liệu) TUYỆT ĐỐI không có mặt trong
 * app — nó chỉ sống trong secret của Worker gửi digest về Telegram.
 *
 * MẤT SỰ KIỆN: hàng đợi nằm trong RAM. App bị kill lúc còn hàng chờ là mất
 * đúng chỗ đó. Cố ý: ghi hàng đợi xuống localStorage sau mỗi sự kiện là ghi
 * đĩa liên tục trong lúc chơi, đắt hơn giá trị của mấy sự kiện cứu được.
 */
var Analytics = {

    /** Gom đủ bấy nhiêu sự kiện thì gửi ngay, không đợi hết chu kỳ. */
    BATCH_SIZE: 10,

    /** Chu kỳ đẩy hàng đợi (ms). */
    FLUSH_INTERVAL: 30000,

    /**
     * Trần hàng đợi. Mất mạng dài mà vẫn chơi thì hàng đợi phình vô hạn; chạm
     * trần thì bỏ sự kiện CŨ nhất — cái mới luôn đáng giá hơn cái cũ.
     */
    MAX_QUEUE: 60,

    /** Bao lâu thì coi như request chết (ms). */
    TIMEOUT_MS: 10000,

    _queue: [],
    _sending: false,
    _started: false,
    _distinctId: null,
    _base: null,

    // -----------------------------------------------------------------------

    /**
     * Gọi một lần trong main.js, sau khi RemoteConfig đã dựng xong (nó đọc
     * analyticsKey từ cache ngay lúc dựng nên không phải chờ request về).
     */
    init: function () {
        if (this._started) return;
        this._started = true;

        this._distinctId = this._loadDistinctId();
        this._base = this._buildBaseProps();
        this._syncNative();

        // Đồng hồ đẩy hàng đợi. Dùng setTimeout tự hẹn lại chứ không phải một
        // node có update(): tầng này không có node nào, và setTimeout của cocos
        // treo trên scheduler của director nên nó tự đứng khi app xuống nền —
        // đúng cái ta muốn, không bắn request lúc không ai chơi.
        var self = this;
        var tick = function () {
            self.flush();
            setTimeout(tick, self.FLUSH_INTERVAL);
        };
        setTimeout(tick, this.FLUSH_INTERVAL);

        this.logEvent("app_open", "count");
    },

    /**
     * `itemId` là nhãn phụ tuỳ ý, vào PostHog thành property `item`.
     *
     * Bên Java dùng đúng tên `item` cho việc này — cùng một ý nghĩa phải nằm
     * cùng một cột, không thì mọi truy vấn trong digest phải viết hai lần.
     */
    logEvent: function (eventId, itemId) {
        // CHỈ chặn khi analytics tắt THẬT, không chặn khi chưa biết. Trước đây
        // cổng này là `_isEnabled()`, tức đòi có khoá ngay — mà máy vừa cài thì
        // chưa có cache khoá và request config mới vừa xuất phát, nên `app_open`
        // bắn ở cuối Analytics.init() bị vứt thẳng, không vào hàng đợi, không
        // log gì. Đo ngày 07/09/2026: 127/221 máy mới mất trắng app_open, bản
        // tin sáng báo 231 lượt mở app trên 247 người dùng.
        if (!this._started || this._offForGood()) return;

        var props = {};
        for (var k in this._base) {
            if (this._base.hasOwnProperty(k)) props[k] = this._base[k];
        }
        if (itemId) props.item = itemId;
        props.distinct_id = this._distinctId;

        this._queue.push({
            // Sinh MỘT LẦN lúc tạo sự kiện và giữ nguyên qua mọi lượt gửi lại:
            // đây là thứ để bên nhận nhận ra bản trùng. Thiếu nó thì một request
            // server đã nhận nhưng phản hồi rơi mất sẽ được gửi lại và đếm hai
            // lần — đo được 390/9026 bản ghi trùng (4,3%) ngày 07/09/2026.
            uuid: this._newUuid(),
            event: eventId,
            properties: props,
            timestamp: new Date().toISOString()
        });

        while (this._queue.length > this.MAX_QUEUE) this._queue.shift();

        if (this._queue.length >= this.BATCH_SIZE) this.flush();
    },

    /** Đẩy toàn bộ hàng đợi hiện có. Gửi hỏng thì trả lại hàng đợi, thử lần sau. */
    flush: function () {
        if (this._sending || this._queue.length === 0) return;
        if (!this._isEnabled()) {
            // Chưa có khoá KHÔNG có nghĩa là tắt. Config về sau vài giây, và
            // hàng đợi lúc đó đang giữ đúng cái app_open của phiên đầu tiên —
            // vứt ở đây là vứt lại đúng thứ vừa cứu được ở logEvent. Chỉ dọn khi
            // config đã về mà khoá vẫn rỗng, tức công tắc tắt thật.
            if (this._offForGood()) this._queue = [];
            return;
        }

        var batch = this._queue;
        this._queue = [];
        this._sending = true;

        var self = this;
        this._post(this._captureUrl(), {
            api_key: this._key(),
            batch: batch
        }, function (ok) {
            self._sending = false;
            if (ok) return;

            // Trả về ĐẦU hàng đợi để giữ đúng thứ tự thời gian, rồi cắt lại theo
            // trần — đợt cũ hỏng không được đẩy đợt mới ra ngoài.
            self._queue = batch.concat(self._queue);
            while (self._queue.length > self.MAX_QUEUE) self._queue.shift();
        });
    },

    // -----------------------------------------------------------------------

    /**
     * Đưa khoá, host, distinctId và thuộc tính nền xuống tầng Java.
     *
     * PHẢI đưa ĐÚNG `distinctId` này xuống, không để bên kia tự sinh: hai id
     * khác nhau trên cùng một máy là một người bị đếm thành hai, và mọi tỉ lệ
     * theo đầu người sai gấp đôi mà không có gì báo.
     *
     * Java ghi lại vào SharedPreferences chứ không giữ trong RAM, vì tiến trình
     * có thể bị giết rồi bật lại thẳng vào màn chơi game hoặc vào worker thông
     * báo — những đường không đi qua splash, tức không có ai chạy hàm này.
     */
    _syncNative: function () {
        // iOS (P2 08/12): NativeUtils.syncAnalytics có nhánh iOS (NativeAnalyticsIOS).
        // Android đi thẳng dòng gác cũ bên dưới, không đổi.
        if (cc.sys.os === cc.sys.OS_IOS && cc.sys.isNative) {
            try {
                NativeUtils.syncAnalytics(this._key(), this._host(), this._distinctId, JSON.stringify(this._base));
            } catch (e) {
                cc.error("Analytics._syncNative(iOS): " + e);
            }
            return;
        }
        if (cc.sys.os !== cc.sys.OS_ANDROID) return;
        try {
            NativeUtils.syncAnalytics(
                this._key(),
                this._host(),
                this._distinctId,
                JSON.stringify(this._base)
            );
        } catch (e) {
            // Tầng Java không nhận được cấu hình thì chỉ mất sự kiện của Java.
            // Đường JS vẫn chạy, và không có lý do gì để splash chết vì việc này.
            cc.error("Analytics._syncNative: " + e);
        }
    },

    _isEnabled: function () {
        return this._started && this._key().length > 0;
    },

    /**
     * Analytics tắt THẬT, không phải "chưa biết".
     *
     * Phân biệt hai trạng thái này là toàn bộ điểm của bản vá: khoá rỗng lúc
     * config CHƯA về là tạm thời (chờ vài giây), khoá rỗng lúc config ĐÃ về là
     * chủ ý — công tắc tắt từ xa mô tả ở đầu file. Gộp hai cái làm một chính là
     * chỗ mất app_open của mọi máy vừa cài.
     *
     * Config hỏng hẳn (hết lượt hỏi lại) thì `loaded` mãi là false, nên hàng đợi
     * chỉ nằm im — trần MAX_QUEUE 60 sự kiện chặn nó phình, không rò bộ nhớ.
     */
    _offForGood: function () {
        var cfg = JsonRemoteConfig.getInstance();
        return cfg.loaded === true && this._key().length === 0;
    },

    /**
     * JsonRemoteConfig gọi xuống ngay khi config về.
     *
     * Vì sao không để nhịp 30 giây tự lo: người dùng mở app rồi bấm vào game
     * trong vòng 30 giây là chuyện thường, và launcher game khởi động Activity
     * khác làm setTimeout của director đứng lại — hàng đợi kẹt nguyên đó tới lúc
     * quay về, hoặc mất luôn nếu tiến trình bị giết. Config vừa về là gửi ngay.
     */
    onConfigReady: function () {
        if (!this._started) return;

        // ĐẨY LẠI XUỐNG JAVA TRƯỚC. `_syncNative()` trước nay chỉ chạy một lần
        // trong init(), tức máy vừa cài thì tầng Java nhận khoá RỖNG và giữ
        // nguyên suốt phiên. Java xử lý đúng — nhét vào hàng `pending` chờ khoá —
        // nhưng không ai gọi `configure()` lần hai nên hàng đó nằm im tới lúc
        // app tắt. Đo ngày 07/09/2026: nhóm máy hỏng bắn được 0,15 sự kiện
        // native trên mỗi sự kiện JS, nhóm bình thường là 0,69 — mất ~79%
        // rom_download_*, show_ads_*, emulator_*. Gọi lại ở đây là ghi khoá thật
        // rồi `flushPending()` bên Java tự xả hàng chờ.
        this._syncNative();
        this.flush();
    },

    /**
     * Định danh sự kiện, chỉ cần đủ để bên nhận lọc bản trùng của CHÍNH máy này.
     *
     * PHẢI ĐÚNG DẠNG UUID (8-4-4-4-12 chữ số hex). Bản 08/09 ghép chuỗi
     * "<distinctId>-<giờ>-<số thứ tự>-<ngẫu nhiên>": PostHog đọc trường `uuid` theo
     * kiểu UUID thật, gặp chuỗi khác là trả 400 cho CẢ LÔ ("failed to hydrate
     * events from request"). Hàng đợi giữ lô lại rồi gửi lại mãi, nên KHÔNG một sự
     * kiện JS nào vào được: com.app.test mất trắng từ portal CDN đầu tiên có dòng
     * đó, Card Games mất từ ngày đầu, chỉ còn sự kiện bên Java (không gửi `uuid`).
     * Đo lại ngày 02/10/2026. Retro Games bản store build 06/09, trước bản vá, nên
     * không dính.
     *
     * `Math.random` của SpiderMonkey không phải nguồn mật mã, và ở đây không cần:
     * PostHog chỉ coi là trùng khi cùng máy, cùng tên sự kiện, cùng thời điểm.
     */
    _newUuid: function () {
        var hex = "";
        for (var i = 0; i < 32; i++) hex += Math.floor(Math.random() * 16).toString(16);
        // Dạng bản 4: ký tự thứ 13 là "4", ký tự thứ 17 thuộc 8/9/a/b.
        return hex.substr(0, 8) + "-" + hex.substr(8, 4) + "-4" + hex.substr(13, 3) + "-"
            + "89ab".charAt(Math.floor(Math.random() * 4)) + hex.substr(17, 3) + "-"
            + hex.substr(20, 12);
    },

    _key: function () {
        var cfg = JsonRemoteConfig.getInstance();
        return cfg.analyticsKey || "";
    },

    /**
     * Host đã chuẩn hoá. Tách riêng khỏi `_captureUrl` vì tầng Java cần đúng cái
     * host này chứ không cần đường dẫn — bên đó tự ghép endpoint của nó.
     */
    _host: function () {
        var host = JsonRemoteConfig.getInstance().analyticsHost || "";
        // Cắt gạch chéo cuối: host cấu hình sai một dấu là mọi request 404 mà
        // không có gì báo, vì bên nhận không trả lỗi cho endpoint không tồn tại.
        while (host.length > 0 && host.charAt(host.length - 1) === "/") {
            host = host.substring(0, host.length - 1);
        }
        return host;
    },

    _captureUrl: function () {
        return this._host() + "/batch/";
    },

    /**
     * Định danh máy. Ngẫu nhiên và chỉ sống trong localStorage của app — không
     * đụng tới ID quảng cáo hay bất cứ định danh nào của hệ điều hành. Người
     * dùng gỡ app là mất, đúng như mong đợi.
     */
    _loadDistinctId: function () {
        var id = CacheUtils.getStringFromKey(CacheKey.ANALYTICS_ID_KEY, "");
        if (id && id.length > 0) return id;

        id = "d" + Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36);
        CacheUtils.setStringFromKey(CacheKey.ANALYTICS_ID_KEY, id);
        return id;
    },

    /**
     * Thuộc tính gắn kèm MỌI sự kiện. Đọc một lần lúc init: mấy cầu nối JSB này
     * gọi sang Java, gọi lại ở từng sự kiện là phí.
     *
     * cdn_version quan trọng hơn app_version: code JS đổi được từ xa mà mã bản
     * APK vẫn y nguyên, nên chỉ có nó mới nói được máy đó đang chạy bản code
     * nào. Đẩy một bản CDN hỏng là thấy ngay trên biểu đồ.
     */
    _buildBaseProps: function () {
        return {
            package_name: NativeUtils.getPackageName(),
            app_version:  NativeUtils.getVersionName(),
            version_code: NativeUtils.getVersionCode(),
            cdn_version:  CdnUpdater.cdnVersion(),
            platform:     cc.sys.os
        };
    },

    /**
     * POST JSON. Viết riêng chứ không dùng HttpUtils vì HttpUtils chỉ có GET;
     * cùng kỷ luật chống gọi lại nhiều lần, vì đúng lý do đã ghi ở file đó:
     * bản native chỉ bắn onerror/ontimeout, không hề chạy onreadystatechange.
     */
    _post: function (url, body, callbackFunc) {
        var finished = false;
        var done = function (ok) {
            if (finished) return;
            finished = true;
            callbackFunc(ok);
        };

        var xhr = cc.loader.getXMLHttpRequest();
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            done(xhr.status >= 200 && xhr.status <= 207);
        };
        xhr.onerror   = function () { done(false); };
        xhr.ontimeout = function () { done(false); };
        xhr.onabort   = function () { done(false); };

        xhr.timeout = this.TIMEOUT_MS;
        xhr.open("POST", url, true);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send(JSON.stringify(body));
    }
};
