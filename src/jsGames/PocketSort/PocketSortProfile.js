/**
 * PocketSortProfile.js
 * Kho dữ liệu BỀN của Coin Sort: ví coin, MẠNG, kho booster, tiến độ màn, điểm danh,
 * nhiệm vụ ngày.
 *
 * Khác Brick Quest / Two Cars ở một điểm cốt lõi: game này là game MÀN, nên phải nhớ
 * "đã qua tới màn nào" và "còn mấy mạng". Hai thứ đó là bộ khung của cả lớp meta.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * MẠNG HỒI THEO ĐỒNG HỒ THẬT — chỗ dễ viết sai nhất
 *
 * Bản gốc: 5 mạng, mỗi mạng hồi trong 1800 giây (GameplayData.json). Cách làm sai mà
 * hay gặp là chạy một cái timer đếm ngược trong lúc app mở. Sai vì đóng app là timer
 * chết, mở lại vẫn 0 mạng — người chơi bị phạt vì đã tắt game, tức là bị phạt vì làm
 * đúng cái mà mọi game mobile đều muốn họ làm (đi ra rồi quay lại).
 *
 * Ở đây lưu MỐC THỜI GIAN thật (`lifeAt` = Date.now() lúc mạng gần nhất được nạp lại)
 * và tính số mạng hiện có bằng phép chia mỗi lần ai đó hỏi. App đóng bao lâu không
 * quan trọng, đồng hồ hệ thống vẫn chạy.
 *
 * Có một lỗ: người chơi chỉnh giờ máy tiến lên là ăn mạng miễn phí. Kệ. Bịt lỗ đó cần
 * máy chủ thời gian, mà game này KHÔNG có máy chủ và cũng không bán gì — kẻ gian lận
 * duy nhất bị hại là chính họ.
 *
 * Khoá lưu riêng 'ps_profile'.
 */

var PSProfile = (function () {

    var KEY = 'ps_profile';
    var _p = null;

    function _norm(raw) {
        var p = raw || {}, i;
        if (typeof p.coins !== 'number' || !isFinite(p.coins)) p.coins = 200;
        // 200 coin vốn ban đầu: đủ mua đúng MỘT gói booster (110) và còn dư, nên lần
        // đầu mở cửa hàng đã có việc làm được. Cho 0 thì cửa hàng là bức tường xám.

        if (typeof p.level !== 'number' || p.level < 0) p.level = 0;   // màn đang mở, 0-based
        if (p.level > psLevelCount() - 1) p.level = psLevelCount() - 1;

        if (typeof p.lives !== 'number' || p.lives < 0) p.lives = PS_MAX_LIVES;
        if (p.lives > PS_MAX_LIVES) p.lives = PS_MAX_LIVES;
        if (typeof p.lifeAt !== 'number' || !isFinite(p.lifeAt)) p.lifeAt = Date.now();

        if (!p.boosters || typeof p.boosters !== 'object') p.boosters = {};
        for (i = 0; i < PS_BOOSTERS.length; i++) {
            var id = PS_BOOSTERS[i].id;
            if (typeof p.boosters[id] !== 'number' || p.boosters[id] < 0) p.boosters[id] = 1;
            // Mỗi loại tặng 1 cái lúc tạo hồ sơ: người chơi phải DÙNG THỬ một lần thì
            // mới hiểu booster làm gì, mà hiểu rồi mới có lý do mua. Bán một thứ chưa
            // ai từng thấy hoạt động là bán mù.
        }

        // ── Chế độ chính (xếp coin vô tận) ────────────────────────────────
        // gem là ví RIÊNG, không dùng chung với coin: coin là phần thưởng của chế độ
        // màn, gem là thứ mua ô trên bàn. Trộn một ví thì mua ô xong hết tiền mua
        // booster, hai vòi thu nhập tự đá nhau.
        if (typeof p.gems !== 'number' || !isFinite(p.gems)) p.gems = 300;  // đúng số ảnh gốc
        if (typeof p.bestTier !== 'number' || p.bestTier < 1) p.bestTier = 1;
        if (typeof p.bestLvl !== 'number' || p.bestLvl < 1) p.bestLvl = 1;
        if (typeof p.tutorial !== 'number') p.tutorial = 0;   // 0 = chưa xem
        if (typeof p.welcomed !== 'number') p.welcomed = 0;   // 04/11: rồng đã chào người mới chưa (trước tutorial)
        if (typeof p.settings !== 'object' || !p.settings) p.settings = {};
        if (typeof p.settings.sound !== 'number') p.settings.sound = 1;
        if (typeof p.settings.music !== 'number') p.settings.music = 1;
        if (typeof p.settings.vibrate !== 'number') p.settings.vibrate = 1;
        if (typeof p.run !== 'object') p.run = null;   // ván đang dở, ps2Save()

        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        if (!p.quests || typeof p.quests !== 'object') p.quests = { day: '', prog: {}, taken: {} };
        if (!p.quests.prog || typeof p.quests.prog !== 'object') p.quests.prog = {};
        if (!p.quests.taken || typeof p.quests.taken !== 'object') p.quests.taken = {};
        return p;
    }

    function _load() {
        if (_p) return _p;
        var raw = null;
        try { var s = cc.sys.localStorage.getItem(KEY); if (s) raw = JSON.parse(s); }
        catch (ex) {}
        _p = _norm(raw);
        return _p;
    }
    function _save() { try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (ex) {} }

    function _today() {
        var d = new Date();
        var m = d.getMonth() + 1, day = d.getDate();
        return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
    }
    function _daysBetween(a, b) {
        if (!a) return 999;
        var pa = a.split('-'), pb = b.split('-');
        return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) -
                           Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
    }

    /**
     * Dồn thời gian đã trôi thành mạng. Gọi ở đầu MỌI hàm đọc/ghi mạng.
     *
     * Vòng while chứ không phải một phép chia rồi cộng: phải dịch `lifeAt` lên đúng
     * bội số 1800 giây đã tiêu, giữ lại phần dư. Cộng một phát rồi đặt lifeAt = now
     * là mỗi lần dồn lại vứt mất phần dư, người chơi mở app 5 lần trong nửa tiếng thì
     * không bao giờ hồi được mạng nào.
     */
    function _tick() {
        var p = _load();
        if (p.lives >= PS_MAX_LIVES) { p.lifeAt = Date.now(); return p; }
        var now = Date.now();
        var stepMs = PS_LIFE_SEC * 1000;
        if (now < p.lifeAt) { p.lifeAt = now; return p; }   // giờ máy bị vặn lùi
        var guard = 0;
        while (p.lives < PS_MAX_LIVES && now - p.lifeAt >= stepMs && guard++ < 1000) {
            p.lives++;
            p.lifeAt += stepMs;
        }
        if (p.lives >= PS_MAX_LIVES) p.lifeAt = now;
        return p;
    }

    function _questDay() {
        var p = _load(), today = _today();
        if (p.quests.day !== today) {
            p.quests.day = today;
            p.quests.prog = {};
            p.quests.taken = {};
            _save();
        }
        return p.quests;
    }

    return {

        // ── Ví ───────────────────────────────────────────────────────────
        coins: function () { return _load().coins; },
        addCoins: function (n) {
            if (n > 0) { _load().coins += Math.round(n); _save(); }
            return _load().coins;
        },
        spend: function (n) {
            var p = _load();
            if (n <= 0) return true;
            if (p.coins < n) return false;
            p.coins -= n; _save(); return true;
        },

        // ── Gem (ví của chế độ chính) ────────────────────────────────────
        gems: function () { return _load().gems; },
        addGems: function (n) {
            if (n > 0) { _load().gems += Math.round(n); _save(); }
            return _load().gems;
        },
        spendGems: function (n) {
            var p = _load();
            if (n <= 0) return true;
            if (p.gems < n) return false;
            p.gems -= n; _save(); return true;
        },

        // ── Ván đang dở của chế độ chính ─────────────────────────────────
        //
        // Lưu SAU MỖI nước đi chứ không phải lúc thoát. Người chơi bấm nút home hay bị
        // hệ thống giết app thì không có sự kiện "thoát" nào chạy cả — đó chính là ca
        // mà chủ dự án gặp ở Brick Quest: chơi giữa chừng, thoát ra, vào lại mất sạch.
        run: function () { return _load().run; },
        saveRun: function (blob) { _load().run = blob; _save(); },
        clearRun: function () { _load().run = null; _save(); },

        /** Kỷ lục để bảng kết thúc có cái mà so. */
        noteRun: function (lvl, tier) {
            var p = _load(), better = false;
            if (lvl > p.bestLvl)  { p.bestLvl = lvl;   better = true; }
            if (tier > p.bestTier) { p.bestTier = tier; better = true; }
            if (better) _save();
            return better;
        },
        bestLvl:  function () { return _load().bestLvl; },
        bestTier: function () { return _load().bestTier; },

        // ── Cài đặt + tutorial ───────────────────────────────────────────
        tutorialDone: function () { return _load().tutorial === 1; },
        markTutorial: function () { _load().tutorial = 1; _save(); },
        welcomed: function () { return _load().welcomed === 1; },
        markWelcomed: function () { _load().welcomed = 1; _save(); },
        setting: function (k) { return _load().settings[k] !== 0; },
        toggleSetting: function (k) {
            var p = _load();
            p.settings[k] = p.settings[k] ? 0 : 1;
            _save();
            return p.settings[k] === 1;
        },

        // ── Mạng ─────────────────────────────────────────────────────────
        lives: function () { return _tick().lives; },

        /** Giây còn lại tới mạng kế tiếp. 0 khi đã đầy. */
        nextLifeSec: function () {
            var p = _tick();
            if (p.lives >= PS_MAX_LIVES) return 0;
            var left = Math.ceil((p.lifeAt + PS_LIFE_SEC * 1000 - Date.now()) / 1000);
            if (left < 0) left = 0;
            if (left > PS_LIFE_SEC) left = PS_LIFE_SEC;
            return left;
        },

        /** Tiêu một mạng để vào màn. false = hết mạng, bên gọi phải chặn. */
        useLife: function () {
            var p = _tick();
            if (p.lives <= 0) return false;
            // Từ ĐẦY tụt xuống là lúc đồng hồ hồi bắt đầu chạy: trước đó lifeAt vô nghĩa.
            if (p.lives === PS_MAX_LIVES) p.lifeAt = Date.now();
            p.lives--; _save(); return true;
        },

        /** Trả lại mạng (thắng màn thì không mất mạng — chỉ thua mới mất). */
        refundLife: function () {
            var p = _tick();
            if (p.lives < PS_MAX_LIVES) { p.lives++; _save(); }
        },

        /** Mua đầy mạng bằng coin. Giá PS_REFILL_LIFE_COST cho MỘT mạng, đúng bản gốc. */
        buyLife: function () {
            var p = _tick();
            if (p.lives >= PS_MAX_LIVES) return false;
            if (!this.spend(PS_REFILL_LIFE_COST)) return false;
            p.lives++;
            if (p.lives >= PS_MAX_LIVES) p.lifeAt = Date.now();
            _save(); return true;
        },

        /** Xem quảng cáo được một mạng, không mất coin. */
        grantLife: function () {
            var p = _tick();
            if (p.lives >= PS_MAX_LIVES) return false;
            p.lives++;
            if (p.lives >= PS_MAX_LIVES) p.lifeAt = Date.now();
            _save(); return true;
        },

        // ── Tiến độ màn ──────────────────────────────────────────────────
        //
        // `level` là chỉ số màn CAO NHẤT đã mở (0-based). Thắng màn đang mở thì tiến
        // lên một; chơi lại màn cũ không đẩy nó đi.
        level: function () { return _load().level; },
        maxLevel: function () { return psLevelCount() - 1; },
        isCleared: function (idx) { return idx < _load().level; },
        advance: function (idx) {
            var p = _load();
            if (idx === p.level && p.level < psLevelCount() - 1) { p.level++; _save(); return true; }
            return false;
        },

        // ── Booster ──────────────────────────────────────────────────────
        boosterCount: function (id) {
            var b = _load().boosters;
            return (typeof b[id] === 'number') ? b[id] : 0;
        },
        useBooster: function (id) {
            var p = _load();
            if (!p.boosters[id] || p.boosters[id] <= 0) return false;
            p.boosters[id]--; _save(); return true;
        },
        /**
         * Mua một gói: giá `cost`, được `pack` cái. Số của bản gốc, xem PS_BOOSTERS.
         *
         * TRẢ BẰNG GEM, KHÔNG PHẢI COIN. Bản trước gọi this.spend() — ví COIN, ví của
         * chế độ phụ, trong màn chơi chính không có đường nào nạp vào nên nó luôn = 0.
         * Hậu quả đúng như anh tả: bấm + ra bảng quảng cáo, xem xong gem tăng thật,
         * quay lại _useBooster thấy gems() >= cost nên gọi buyBooster... rồi spend()
         * trả false vì hết COIN. Không mua được, không báo gì, bảng quảng cáo lại bật
         * lên — xem bao nhiêu lần cũng không dùng được món đồ.
         */
        buyBooster: function (id) {
            var def = psBoosterDef(id);
            if (!def) return false;
            if (!this.spendGems(def.cost)) return false;
            var p = _load();
            p.boosters[id] = (p.boosters[id] || 0) + def.pack;
            _save(); return true;
        },
        grantBooster: function (id, n) {
            var p = _load();
            p.boosters[id] = (p.boosters[id] || 0) + (n || 1);
            _save();
        },

        // ── Điểm danh ────────────────────────────────────────────────────
        dailyRewards: function () { return PS_DAILY_REWARDS; },
        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % PS_DAILY_REWARDS.length)
                               : ((streak - 1 + PS_DAILY_REWARDS.length) % PS_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1, reward: PS_DAILY_REWARDS[idx] };
        },
        claimDaily: function (doubled) {
            var st = this.dailyStatus();
            if (!st.canClaim) return 0;
            var p = _load();
            var reward = st.reward * (doubled ? 2 : 1);
            p.daily.streak = st.streak + 1;
            p.daily.last = _today();
            p.coins += reward; _save();
            return reward;
        },

        // ── Nhiệm vụ ngày ────────────────────────────────────────────────
        //
        // Ba chỉ tiêu cộng dồn trong ngày, tự xoá lúc sang ngày mới. Không có "nhận
        // thưởng tự động": người chơi phải bấm, vì cái bấm đó mới là lúc họ thấy
        // mình được thưởng.
        questList: function () {
            var q = _questDay(), out = [], i;
            for (i = 0; i < PS_QUESTS.length; i++) {
                var d = PS_QUESTS[i];
                var prog = q.prog[d.id] || 0;
                if (prog > d.goal) prog = d.goal;
                out.push({
                    id: d.id, name: d.name, goal: d.goal, reward: d.reward,
                    prog: prog, done: prog >= d.goal, taken: !!q.taken[d.id]
                });
            }
            return out;
        },
        questAdd: function (id, n) {
            var q = _questDay();
            q.prog[id] = (q.prog[id] || 0) + (n || 1);
            _save();
        },
        questClaim: function (id) {
            var q = _questDay(), i;
            for (i = 0; i < PS_QUESTS.length; i++) {
                var d = PS_QUESTS[i];
                if (d.id !== id) continue;
                if (q.taken[id]) return 0;
                if ((q.prog[id] || 0) < d.goal) return 0;
                q.taken[id] = 1;
                _load().coins += d.reward;
                _save();
                return d.reward;
            }
            return 0;
        }
    };
})();
