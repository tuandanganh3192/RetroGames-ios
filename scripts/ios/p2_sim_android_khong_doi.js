// Gia lap node (nhanh ios P2, 08/12/2026): chay CUNG kich ban tren JS CU va JS MOI, ghi lai moi loi goi
// jsb.reflection.callStaticMethod + popup cap nhat + khoa localStorage. Android phai GIONG HET.
// Cach chay: xem docs/ios/KE-HOACH-IOS.md muc 8.2 -> node p2_sim_android_khong_doi.js <thu muc cu> <thu muc moi> [dump]
var fs = require('fs'), vm = require('vm'), path = require('path');

function extractMethod(src, startMarker) {
    // Lay than ham "backToGameMenu: function () {...}" CUA GuiRetroGames (lan xuat hien sau marker).
    var i = src.indexOf(startMarker);
    var j = src.indexOf('backToGameMenu: function () {', i);
    var k = j + 'backToGameMenu: function () '.length, depth = 0, e = k;
    for (; e < src.length; e++) {
        if (src[e] === '{') depth++;
        else if (src[e] === '}') { depth--; if (depth === 0) break; }
    }
    return 'function () ' + src.substring(k, e + 1);
}

function run(dir, os, impl, files) {
    var calls = [], timers = [], popups = [], lsWrites = [], logs = [];
    var store = {};
    var noop = function () {};
    var deep = function () { return new Proxy(function () {}, { get: function (t, p) { return p === Symbol.toPrimitive ? function () { return 0; } : deep(); }, apply: function () { return deep(); } }); };
    var cc = {
        log: function () { logs.push([].slice.call(arguments).join(' ')); }, error: function () {},
        sys: { isNative: true, os: os, OS_ANDROID: 'Android', OS_IOS: 'iOS',
               localStorage: { getItem: function (k) { return store.hasOwnProperty(k) ? store[k] : null; },
                               setItem: function (k, v) { lsWrites.push(k + '=' + v); store[k] = '' + v; },
                               removeItem: function (k) { delete store[k]; } },
               openURL: function (u) { popups.push('openURL ' + u); } },
        view: { getScaleY: function () { return 2; } },
        director: { isPaused: function () { return false; } },
        Class: { extend: null }
    };
    cc.Class.extend = function ext(props) {
        var Parent = this;
        var C = function () { if (this.ctor) this.ctor.apply(this, arguments); };
        C.prototype = Object.create(Parent.prototype || Object.prototype);
        for (var k in props) C.prototype[k] = props[k];
        C.extend = ext;
        return C;
    };
    cc.Class.prototype = {};
    var ctx = {
        cc: cc, console: console, JSON: JSON, Math: Math, Date: Date, Array: Array, Object: Object,
        jsb: { reflection: { callStaticMethod: function () {
            var a = [].slice.call(arguments);
            calls.push(a.map(function (x) { return typeof x === 'string' ? x : JSON.stringify(x); }).join('|'));
            return impl.apply(null, a);
        } } },
        setTimeout: function (fn, ms) { timers.push(fn); return timers.length; },
        GameUtils: { getDefaultRetroGamesTimeDelay: function () { return 0; }, DEFAULT_NUMBER_PRESS_TO_SHOW_ADS: 3,
                     DEFAULT_REQUIRE_INTERNET_TO_PLAY: false, DEFAULT_FIRST_FREE_PLAYS: 2, DEFAULT_MIN_AD_INTERVAL_SECONDS: 60,
                     ENABLE_RATE_APP: true },
        HttpUtils: { get: function (url, cb) { calls.push('HTTP ' + url); ctx.__httpCb = cb; } },
        gv: { guiMgr: { getGuiById: function () { return null; },
                        addGui: function (g) { popups.push('addGui ' + (g && g.url)); } } },
        GuiId: {}, LayerId: {},
        PopupForceUpdate: function (c, u) { this.url = u; popups.push('PopupForceUpdate ' + c + ' ' + u); },
        PopupRateApp: function () { popups.push('PopupRateApp'); },
        Geolocation: { getInstance: function () { return { getCountryCode: function () { return 'VN'; } }; } }
    };
    ctx.window = ctx;
    vm.createContext(ctx);
    files.forEach(function (f) {
        var src = fs.readFileSync(path.join(dir, f), 'utf8');
        if (f === 'GUIs.js') {
            var body = extractMethod(src, 'var GuiRetroGames = GuiGameMenu.extend');
            vm.runInContext('this.__backToGameMenu = ' + body + ';', ctx);
            return;
        }
        vm.runInContext(src + '\n;this.MyGameAds = typeof MyGameAds !== "undefined" ? MyGameAds : this.MyGameAds;' +
            'this.JsonRemoteConfig = typeof JsonRemoteConfig !== "undefined" ? JsonRemoteConfig : this.JsonRemoteConfig;' +
            'this.NativeUtils = typeof NativeUtils !== "undefined" ? NativeUtils : this.NativeUtils;' +
            'this.CacheUtils = typeof CacheUtils !== "undefined" ? CacheUtils : this.CacheUtils;' +
            'this.CacheKey = typeof CacheKey !== "undefined" ? CacheKey : this.CacheKey;' +
            'this.UIUtils = typeof UIUtils !== "undefined" ? UIUtils : this.UIUtils;' +
            'this.Analytics = typeof Analytics !== "undefined" ? Analytics : this.Analytics;', ctx, { filename: f });
    });
    function flush() { var n = 0; while (timers.length && n++ < 50) { var t = timers.shift(); try { t(); } catch (e) { logs.push('TIMER ERR ' + e); } } }
    var out = {};
    var step = function (name, fn) { calls.push('## ' + name); try { out[name] = fn(); } catch (e) { out[name] = 'THROW ' + e; } flush(); };

    var A = ctx.MyGameAds.getInstance();
    var R = ctx.JsonRemoteConfig.getInstance();
    step('ads.init', function () { A.init(); });
    step('cfg.init+remote', function () {
        R.init();
        ctx.__httpCb(true, { adsNetwork: 0, adsType: 1, numberPressToShowAds: 3, firstFreePlays: 1,
            minAdIntervalSeconds: 30, showBanner: true, forceUpdate: true, forceUpdateContent: 'upd',
            forceUpdateUrl: 'https://play.google.com/x', analyticsKey: 'k',
            levelPlayAppKeyIOS: 'IOSKEY', levelPlayInterstitialIdIOS: 'I1', levelPlayRewardedIdIOS: 'R1',
            levelPlayBannerIdIOS: 'B1', appStoreIdIOS: '123', forceUpdateUrlIOS: '' });
    });
    step('canOpen', function () { return A.canShowAdOnGameOpen(); });
    step('canInGame', function () { return A.canShowAdInGame('end'); });
    step('rewardReady', function () { return A.isRewardedForRewardReady(); });
    step('showRewarded', function () { return A.showRewardedForReward(function () { calls.push('cb rewarded'); }, function () { calls.push('cb closed'); }); });
    step('gameAdsReady', function () { return A.isGameAdsReady(); });
    step('showGameAds', function () { A.showGameAds(function () { calls.push('cb gameAdClosed'); }); });
    step('cb.intClosed', function () { A.onInterstitialAdClosed(); A.onRewardedVideoClosed(); A.onRewardedVideoRewarded(); });
    step('showBanner', function () { A.showBanner(1, 'Menu'); });
    step('bannerH', function () { return [A.getBannerHeightPx(), A.getBannerHeight()]; });
    step('syncBanner', function () { A.syncBannerHeight(); return A.getBannerHeightPx(); });
    step('onBannerH', function () { A.onBannerHeightChanged(150); return A.getBannerHeight(); });
    step('canBanner', function () { return A.canShowBanner(); });
    step('hideBanner', function () { A.hideBanner(); });
    step('retryBanner', function () { A.retryBanner(); });
    step('testMode', function () { R.adsTestMode = true; A.loadRemoteData(); A.showGameAds(function () { calls.push('cb test closed'); }); return A.canShowAdOnGameOpen(); });
    step('testModeOff', function () { R.adsTestMode = false; A.loadRemoteData(); });
    step('removeAds', function () { A.onRemoveAdsSuccess(); });
    step('forceUpdate', function () { ctx.UIUtils.showForceUpdate('c', 'https://play.google.com/y'); });
    step('nu.rate', function () { ctx.NativeUtils.rateApp(); });
    step('nu.sync', function () { ctx.NativeUtils.syncAnalytics('k', 'h', 'd', '{}'); });
    step('nu.boot', function () { ctx.NativeUtils.onBootComplete(); ctx.NativeUtils.openPendingGameIfAny(); });
    step('analytics._syncNative', function () {
        var An = ctx.Analytics; An._key = function () { return 'k'; }; An._host = function () { return 'h'; };
        An._distinctId = 'd'; An._base = { a: 1 }; An._syncNative();
    });
    if (ctx.__backToGameMenu) step('gui.backToGameMenu', function () {
        var self = { refreshTabs: function () { calls.push('refreshTabs'); }, gameClickCount: 2,
                     loadNewGames: function () { calls.push('loadNewGames'); } };
        ctx.__backToGameMenu.call(self);
    });
    return { calls: calls, popups: popups, lsWrites: lsWrites, out: out, fieldCount: R.fields.length };
}

var files = ['CacheUtils.js', 'NativeUtils.js', 'UIUtils.js', 'MyGameAds.js', 'RemoteConfig.js', 'Analytics.js', 'GUIs.js'];
var androidImpl = function (c, m, s) {
    if (!s) return undefined;
    var r = s.slice(-1);
    if (r === 'Z') return true;
    if (r === 'I') return m === 'showGameAds' ? 1 : 120;
    if (r === 'V') return undefined;
    return 'str';
};
var oldA = run(process.argv[2], 'Android', androidImpl, files);
var newA = run(process.argv[3], 'Android', androidImpl, files);
var same = JSON.stringify(oldA) === JSON.stringify(newA);
console.log('ANDROID calls old=' + oldA.calls.length + ' new=' + newA.calls.length +
            ' popups=' + newA.popups.length + ' lsWrites=' + newA.lsWrites.length + ' fields old/new=' + oldA.fieldCount + '/' + newA.fieldCount);
console.log('ANDROID GIONG HET (calls + popups + localStorage + ket qua): ' + same);
if (!same) {
    var a = oldA.calls, b = newA.calls;
    for (var i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { console.log('LECH tai ' + i + ': ' + a[i] + ' || ' + b[i]); break; }
    console.log(JSON.stringify(oldA.out), '\n', JSON.stringify(newA.out));
    console.log(JSON.stringify(oldA.popups), '\n', JSON.stringify(newA.popups));
}
if (process.argv[4] === 'dump') console.log(newA.calls.join('\n'));

// iOS: ObjC tra ket qua gia (AdsIOS)
var iosImpl = function (c, m) {
    if (c === 'AdsIOS') {
        if (m === 'showGameAds') return 1;
        if (m === 'getBannerHeightPx') return 180;
        if (/^(can|is|show)/.test(m)) return true;
        return undefined;
    }
    if (m === 'getVersionCode') return 7;
    return undefined;
};
var ios = run(process.argv[3], 'iOS', iosImpl, files);
console.log('\n=== iOS (JS moi) ===\nfields=' + ios.fieldCount + ' out=' + JSON.stringify(ios.out));
console.log(ios.calls.join('\n'));
console.log('popups: ' + JSON.stringify(ios.popups));
console.log('lsWrites iOS-only keys: ' + JSON.stringify(ios.lsWrites.filter(function (x) { return /IOS/.test(x); })));
var iosOld = run(process.argv[2], 'iOS', iosImpl, files);
console.log('\n=== iOS (JS cu, de so) calls AdsIOS: ' + iosOld.calls.filter(function (x) { return /AdsIOS/.test(x); }).length);
var iosThrow = run(process.argv[3], 'iOS', function () { throw new Error('class not found'); }, files);
console.log('iOS khi cau ObjC nem loi (thieu lop): out=' + JSON.stringify(iosThrow.out));
