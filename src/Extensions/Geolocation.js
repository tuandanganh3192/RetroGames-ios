var Geolocation = cc.Class.extend({
    ctor: function () {
        this.GEOLOCATION_URL = "http://ip-api.com/json/?fields=countryCode";
        this.jsonData = null;
    },

    init: function () {
        //init from cache if saved before
        let cachedData = CacheUtils.getStringFromKey(CacheKey.GEOLOCATION_CACHED_DATA_KEY, "");
        if (cachedData.length > 0) {
            //cc.log("Geolocation, Detect Cache, setData = " + cachedData);
            this.setJsonData(JSON.parse(cachedData), false);
        }
        this.requestData();
    },

    requestData: function () {
        HttpUtils.get(this.GEOLOCATION_URL, (result, data) => {
            cc.log(">>> GEOLOCATION: result = " + result, "data = " + JSON.stringify(data));
            if (result) { //success
                //cc.log("Geolocation, request success, setData = " + JSON.stringify(data));
                this.setJsonData(data, true);
            } else {
                setTimeout(() => this.requestData(), 5000);
            }
        });
    },

    setJsonData: function (jsonData, needSave = false) {
        this.jsonData = jsonData;
        if (needSave) {
            let cachedData = JSON.stringify(this.jsonData);
            CacheUtils.setStringFromKey(CacheKey.GEOLOCATION_CACHED_DATA_KEY, cachedData);
        }
    },

    getCountryCode: function () {
        if (this.jsonData && this.jsonData["countryCode"]) {
            return this.jsonData["countryCode"];
        }
        return "";
    },
});

Geolocation.getInstance = function () {
    if (this.instance == null) {
        this.instance = new Geolocation();
    }
    return this.instance;
};