var HttpUtils = {
    REQUEST_TIMEOUT_MS: 10000,

    _getRaw: function (url, callbackFunc) {
        // Mỗi request có thể bắn nhiều sự kiện, và mỗi nền tảng bắn một kiểu khác nhau:
        //  - Bản web: onreadystatechange chạy ở cả readyState 1/2/3 rồi mới tới 4.
        //  - Bản native (XMLHTTPRequest.cpp): lỗi mạng (status 0/-1) chỉ bắn onerror rồi
        //    return, timeout chỉ bắn ontimeout — onreadystatechange không hề chạy.
        // Không có cờ này thì hoặc caller bị gọi lại nhiều lần cho cùng một request, hoặc
        // không bao giờ được gọi. Geolocation retry sau mỗi lần thất bại nên gọi trùng là
        // đẻ ra bão request.
        var finished = false;
        var callBack = function (result, data) {
            if (finished) return;
            finished = true;
            if (callbackFunc !== undefined) {
                callbackFunc(result, data);
            }
        };

        var xhr = cc.loader.getXMLHttpRequest();
        xhr.onreadystatechange = function () {
            // 1/2/3 là các bước trung gian, chưa có gì để kết luận thành hay bại.
            if (xhr.readyState !== 4) return;

            if (xhr.status >= 200 && xhr.status <= 207) {
                callBack(true, xhr.responseText);
            } else {
                callBack(false, "status = " + xhr.status);
            }
        };
        xhr.onerror = function () {
            cc.log("HttpUtils: request error!");
            callBack(false, "request_error");
        };
        xhr.ontimeout = function () {
            cc.log("HttpUtils: request time out!");
            callBack(false, "request_timeout");
        };
        xhr.onabort = function () {
            cc.log("HttpUtils: request aborted!");
            callBack(false, "request_aborted");
        };
        xhr.timeout = HttpUtils.REQUEST_TIMEOUT_MS;
        xhr.open("GET", url, true);
        xhr.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
        xhr.send();
    },

    get: function (url, callbackFunc) {
        this._getRaw(url, function (result, response) {
            if (!result) {
                callbackFunc(false, response);
                return;
            }

            var data = null;
            try {
                data = JSON.parse(response);
            } catch (e) {
                // JSON hỏng cũng là thất bại và phải báo cho caller. Nuốt ở đây thì
                // Geolocation không bao giờ retry còn RemoteConfig treo mãi không kết thúc.
                cc.log("HttpUtils: invalid JSON from " + url);
                callbackFunc(false, "invalid_json");
                return;
            }

            // Gọi ngoài try: nếu để trong, exception do chính caller ném ra sẽ bị bắt nhầm
            // thành lỗi parse và caller bị gọi lần thứ hai với result = false.
            callbackFunc(true, data);
        });
    }
};
