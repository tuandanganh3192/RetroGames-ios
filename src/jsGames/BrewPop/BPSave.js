// FILE: src/jsGames/BrewPop/BPSave.js
/**
 * Hồ sơ Brew Pop! (localStorage 'bp_profile'). Số khởi đầu và luật theo Foodie Pop gốc (META-FEATURES.md): 900 gem,
 * 5 mạng (hồi 1 mạng / 30 phút, hồi đầy 800 gem), dụng cụ cấp 1 (tối đa 5), booster mở ở ngày 3 / 9 / 12 / 16 (tặng 2 cái
 * lúc mở), x2 tốc độ: mỗi ngày chơi xem 1 QC (hoặc dùng phút mua ở shop), quà ngày (1 ô miễn phí + thang 4 ô xem quảng cáo, reset nửa đêm), điểm danh 7
 * ngày. Chỉ quảng cáo, không IAP.
 *
 * Mỗi tiệm một bản ghi riêng ở shops[id] = { day: ngày đang tới, best: ngày cao nhất đã thắng, tools, decor }; tiệm kế mở
 * khi tiệm trước thắng ngày 30 (map_metadata_config.numRequiredLevels gốc). Hồ sơ v1 (chỉ tiệm 1) tự chuyển sang v2.
 */
var BPSave = (function () {
    var KEY = 'bp_profile';
    var LIFE_MAX = 5, LIFE_SEC = 30 * 60;
    var _p = null;

    function shopRec() { return { day: 1, best: 0, tools: {}, decor: {} }; }

    function fresh() {
        return {
            v: 3, shop: 'hut', coins: 0, gems: 900,
            lives: LIFE_MAX, lifeAt: 0, infUntil: 0,          // lifeAt: mốc (ms) mạng kế tiếp hồi (0 = đầy); infUntil: tim vô hạn tới
            boosters: { pick: 0, shift: 0, auto: 0, stack: 0 }, boostGift: {},
            // giây x2 mua ở shop còn lại; day: 'tiệm:ngày' đã xem QC mở x2 (anh 24/11 "nút 2x đang cho xem free, mỗi day cần xem
            // quảng cáo mới cho bật": bỏ 5 phút tặng sẵn, mỗi ngày chơi xem 1 QC thì bật / tắt tuỳ ý cả ngày đó)
            x2: { bank: 0, on: false, day: '', free0: 1 },
            tut: {}, retry: 0,
            shops: { hut: shopRec() },
            daily: { date: '', free: 0, ads: 0 },             // free: đã nhận ô miễn phí hôm nay; ads: số ô QC đã nhận
            login: { last: '', n: 0, days: 0 },               // n: số ô 7 ngày đã nhận (0..7); days: số ngày đã đăng nhập
            shopAds: { date: '', n: 0 },                      // ngọc miễn phí ở cửa hàng: số lần xem hôm nay
            gemAds: { date: '', n: 0, next: 0 },              // nút Free ở sảnh: lượt QC hôm nay + mốc (ms) lượt kế mở
            needAds: { date: '', n: 0 },                      // popup thiếu gem: lượt QC hôm nay
            coinAds: { date: '', n: 0 },                      // popup thiếu xu / GET COINS: lượt QC hôm nay
            set: { music: 1, sound: 1, vib: 1 }
        };
    }

    /** v1 -> v2: dời ngày / dụng cụ / trang trí của tiệm 1 vào shops.hut. */
    function migrate(p) {
        // v3 (13/11): tiệm 1 đổi sang thực đơn đồ ăn (dụng cụ, ngày chơi, hướng dẫn mới) -> bản thử chơi lại từ đầu
        if (!(p.v >= 3)) return fresh();
        if (p.v >= 2) return p;
        var r = shopRec();
        r.day = p.day || 1; r.best = p.best || 0; r.tools = p.tools || {}; r.decor = p.decor || {};
        p.shops = { hut: r };
        delete p.day; delete p.best; delete p.tools; delete p.decor;
        p.v = 2;
        return p;
    }

    function load() {
        if (_p) return _p;
        var raw = null;
        try { raw = cc.sys.localStorage.getItem(KEY); } catch (e) { raw = null; }
        var p = null;
        try { p = raw ? JSON.parse(raw) : null; } catch (e2) { p = null; }
        var f = fresh();
        if (!p || typeof p !== 'object') p = f;
        p = migrate(p);
        for (var k in f) if (f.hasOwnProperty(k) && p[k] === undefined) p[k] = f[k];
        if (!p.shops[p.shop]) p.shops[p.shop] = shopRec();
        // hồ sơ cũ: thu 5 phút x2 tặng sẵn một lần (quỹ còn <= 300 s = chưa mua thêm ở shop)
        if (p.x2 && !p.x2.free0) { p.x2.free0 = 1; p.x2.day = p.x2.day || ''; if (p.x2.bank <= 300) { p.x2.bank = 0; p.x2.on = false; } }
        _p = p;
        regen();
        return _p;
    }

    function get() { return _p || load(); }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('BPSave.flush: ' + e); }
    }

    /** Bản ghi của tiệm id (mặc định tiệm đang chọn), tạo nếu chưa có. */
    function shop(id) {
        var p = get();
        id = id || p.shop;
        if (!p.shops[id]) p.shops[id] = shopRec();
        return p.shops[id];
    }

    /** Ngày (YYYY-MM-DD giờ máy) — quà ngày / điểm danh / lượt QC cửa hàng reset lúc nửa đêm. */
    function today() {
        var d = new Date();
        function z(n) { return n < 10 ? '0' + n : '' + n; }
        return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
    }

    function infinite() { return get().infUntil > Date.now(); }

    /** Hồi mạng theo giờ thật. */
    function regen() {
        var p = _p, now = Date.now();
        if (p.lives >= LIFE_MAX) { p.lifeAt = 0; return; }
        if (!p.lifeAt) p.lifeAt = now + LIFE_SEC * 1000;
        while (p.lives < LIFE_MAX && now >= p.lifeAt) {
            p.lives++;
            p.lifeAt = p.lives >= LIFE_MAX ? 0 : p.lifeAt + LIFE_SEC * 1000;
        }
    }

    /** Giây tới mạng kế (0 = đầy). */
    function nextLifeSec() {
        var p = get();
        regen();
        return p.lives >= LIFE_MAX ? 0 : Math.max(0, Math.ceil((p.lifeAt - Date.now()) / 1000));
    }

    function canPlay() { var p = get(); regen(); return infinite() || p.lives > 0; }

    function loseLife() {
        var p = get();
        regen();
        if (infinite()) { flush(); return; }
        if (p.lives > 0) p.lives--;
        if (p.lives < LIFE_MAX && !p.lifeAt) p.lifeAt = Date.now() + LIFE_SEC * 1000;
        flush();
    }

    function addLives(n) {
        var p = get();
        regen();
        p.lives = Math.min(LIFE_MAX, p.lives + n);
        if (p.lives >= LIFE_MAX) p.lifeAt = 0;
        flush();
    }

    /** Cộng phút tim vô hạn. */
    function addInfinite(min) {
        var p = get(), now = Date.now();
        p.infUntil = Math.max(p.infUntil || 0, now) + min * 60000;
        flush();
    }

    /** Trả gem: đủ thì trừ + true. */
    function spendGems(n) {
        var p = get();
        if (p.gems < n) return false;
        p.gems -= n;
        flush();
        return true;
    }

    function spendCoins(n) {
        var p = get();
        if (p.coins < n) return false;
        p.coins -= n;
        flush();
        return true;
    }

    /** Thưởng dạng { gems, coins, pick, shift, auto, stack, inf (phút) }. */
    function grant(r) {
        var p = get();
        if (r.gems) p.gems += r.gems;
        if (r.coins) p.coins += r.coins;
        var B = ['pick', 'shift', 'auto', 'stack'];
        for (var i = 0; i < B.length; i++) if (r[B[i]]) p.boosters[B[i]] = (p.boosters[B[i]] || 0) + r[B[i]];
        if (r.inf) addInfinite(r.inf);
        flush();
    }

    return {
        load: load, get: get, flush: flush, shop: shop, today: today, regen: regen, nextLifeSec: nextLifeSec,
        canPlay: canPlay, loseLife: loseLife, addLives: addLives, addInfinite: addInfinite, infinite: infinite,
        spendGems: spendGems, spendCoins: spendCoins, grant: grant, LIFE_MAX: LIFE_MAX, LIFE_SEC: LIFE_SEC
    };
})();
