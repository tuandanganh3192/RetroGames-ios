/**
 * StackProfile.js
 * Kho dữ liệu BỀN của Stack Tower: ví coin, skin khối, điểm danh, nhiệm vụ ngày.
 *
 * Cùng khuôn với BBProfile/BQProfile/GWProfile. Ba khác biệt cố ý, đều có lý do
 * đến từ bản gốc:
 *
 *  1. KHÔNG có booster. Bản gốc Stack không bán vật phẩm ảnh hưởng ván chơi —
 *     cửa hàng của nó chỉ có skin (49 cái) và một "extra life" đổi bằng gem
 *     xem quảng cáo. Thêm booster vào đây là bịa ra thể loại khác.
 *
 *  2. Skin ĐỔI HẲN BẢNG MÀU chứ không gắn thêm hoạ tiết. Ở Block Rush màu là
 *     thông tin (phân biệt mảnh), nên skin không được đụng tới màu. Ở Stack
 *     màu KHÔNG mang thông tin nào — nó chỉ là dải chuyển sắc theo chiều cao —
 *     nên đổi bảng màu là đúng cách bản gốc làm skin.
 *
 *  3. Giá skin KHÔNG còn là số gốc (#343). Bản gốc là 200/300/400 theo hạng,
 *     nhưng thang ấy dựng trên một ván ~69 xu; kinh tế thật ra ~400 xu/ván nên
 *     cả cửa hàng mua sạch trong hai ván. Nay neo lại theo luật "skin rẻ nhất =
 *     10 ván CHƠI THẬT, đã trừ điểm danh và nhiệm vụ ngày": 5500 -> 55000.
 *     Bảng đầy đủ và phép tính ở STK_SKINS trong StackDefs.js, số gốc vẫn ghi
 *     nguyên trong chú thích ở đó.
 *
 * Khoá lưu riêng 'stk_profile'. STK_BEST_KEY/STK_CAREER_KEY là hai khoá KHÁC do
 * GameLayer ghi — cùng lý do như Brick Quest: GameLayer ghi đè cả cục career
 * mỗi ván, chung khoá với ví là mất coin.
 */

var STKProfile = (function () {

    var KEY = 'stk_profile';
    var _p = null;

    function _randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

    function _norm(raw) {
        var p = raw || {};
        if (typeof p.coins !== 'number') p.coins = 0;
        if (!p.skins || typeof p.skins !== 'object') p.skins = { owned: ['stack'], sel: 'stack' };
        if (!p.skins.owned || !p.skins.owned.length) p.skins.owned = ['stack'];
        if (!p.skins.sel) p.skins.sel = 'stack';
        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        if (!p.missions || typeof p.missions !== 'object') p.missions = { date: '', items: [] };
        return p;
    }
    function _load() {
        if (_p) return _p;
        var raw = null;
        try { var s = cc.sys.localStorage.getItem(KEY); if (s) raw = JSON.parse(s); }
        catch (ex) {}
        _p = _norm(raw);
        _cheat(_p);
        return _p;
    }

    /**
     * Nạp trạng thái giả để tự test trên máy. Xem STK_CHEAT trong StackDefs.js.
     *
     * Vì sao phải làm bằng cờ trong code chứ không sửa file từ ngoài: bản
     * release không cho `run-as`, mà BlueStacks Android 11 thì `adb root` chạy
     * xong vẫn Permission denied ở /data/data/com.app.test/files/. Không có
     * đường nào chạm vào localStorage ngoài chính game.
     *
     * KHÔNG gọi _save(): cheat chỉ sống trong phiên đang chạy. Hạ cờ rồi publish
     * lại là máy trở về sạch, không để lại ví phồng cho người chơi thật.
     */
    function _cheat(p) {
        if (typeof STK_CHEAT === 'undefined' || !STK_CHEAT.on) return;
        if (STK_CHEAT.coins > p.coins) p.coins = STK_CHEAT.coins;
        if (STK_CHEAT.daily) { p.daily.last = ''; p.daily.streak = STK_CHEAT.daily - 1; }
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

    return {
        SKINS: STK_SKINS,

        // ── ví ───────────────────────────────────────────────────────────
        coins: function () { return _load().coins; },
        addCoins: function (n) { if (n > 0) { _load().coins += Math.round(n); _save(); } },
        spend: function (n) {
            var p = _load();
            if (p.coins < n) return false;
            p.coins -= n; _save(); return true;
        },
        runCoins: function (score, perfects, isBest) { return stkRunCoins(score, perfects, isBest); },
        /**
         * Thưởng CUỐI VÁN theo số gạch — nguồn thu thứ hai, tách hẳn khỏi tiền
         * khít trả trong ván (#341). GameLayer gọi thẳng cái này chứ không gọi
         * runCoins: bảng tổng kết phải in RIÊNG từng nguồn, mà runCoins thì đã
         * gộp cả ba lại thành một số.
         */
        blockCoins: function (blocks) { return stkBlockCoins(blocks); },

        // ── skin ─────────────────────────────────────────────────────────
        skinDef: function (id) {
            for (var i = 0; i < STK_SKINS.length; i++) if (STK_SKINS[i].id === id) return STK_SKINS[i];
            return STK_SKINS[0];
        },
        owns: function (id) {
            var o = _load().skins.owned;
            for (var i = 0; i < o.length; i++) if (o[i] === id) return true;
            return false;
        },
        selected: function () { return _load().skins.sel; },
        buySkin: function (id) {
            if (this.owns(id)) return false;
            var def = this.skinDef(id);
            if (!this.spend(def.cost)) return false;
            _load().skins.owned.push(id); _save(); return true;
        },
        selectSkin: function (id) {
            if (!this.owns(id)) return false;
            _load().skins.sel = id; _save(); return true;
        },

        // ── điểm danh ────────────────────────────────────────────────────
        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % STK_DAILY_REWARDS.length)
                               : ((streak - 1 + STK_DAILY_REWARDS.length) % STK_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1, reward: STK_DAILY_REWARDS[idx] };
        },
        dailyRewards: function () { return STK_DAILY_REWARDS; },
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

        // ── nhiệm vụ ─────────────────────────────────────────────────────
        /** Bốc 3 nhiệm vụ khác loại cho hôm nay nếu ngày đã đổi. Gọi khi mở sảnh. */
        ensureMissions: function () {
            var p = _load(), today = _today();
            if (p.missions.date === today && p.missions.items.length) return;

            var pool = STK_MISSION_POOL.slice(), items = [];
            for (var n = 0; n < STK_MISSION_COUNT && pool.length; n++) {
                var m = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
                var target = _randInt(m.target[0], m.target[1]);
                // Điểm cộng dồn làm tròn về bội 10: "SCORE 87 IN TOTAL" đọc như
                // một con số bịa, "SCORE 90" đọc như một cái mốc.
                if (m.type === 'total') target = Math.round(target / 10) * 10;
                items.push({ type: m.type, label: m.label.replace('%T', target),
                             target: target, prog: 0, claimed: false });
            }
            p.missions = { date: today, items: items };
            _save();
        },
        missions: function () {
            this.ensureMissions();
            var items = _load().missions.items;
            if (typeof STK_CHEAT !== 'undefined' && STK_CHEAT.on && STK_CHEAT.missionsAlmost) {
                // Đẩy tới SÁT mốc chứ không tới mốc: còn phải chơi một ván nữa
                // nút CLAIM mới sáng, tức là test được cả đường tiến độ lẫn
                // đường nhận thưởng. Đặt sẵn "đã đủ" là bỏ qua mất nửa đường.
                for (var i = 0; i < items.length; i++) {
                    if (!items[i].claimed) {
                        items[i].prog = Math.max(items[i].prog, items[i].target - 1);
                    }
                }
            }
            return items;
        },

        /**
         * Ghi tiến độ. mode 'add' cộng dồn, 'max' lấy lớn nhất (điểm một ván và
         * chuỗi khít là thành tích của MỘT ván, cộng dồn thì vô nghĩa).
         * Không tự phát thưởng — người chơi bấm nhận ở sảnh để thấy rõ mình
         * được cái gì.
         */
        missionProgress: function (type, amount, mode) {
            var p = _load();
            if (!p.missions.items.length) return;
            var changed = false;
            for (var i = 0; i < p.missions.items.length; i++) {
                var it = p.missions.items[i];
                if (it.type !== type || it.claimed) continue;
                var v = (mode === 'max') ? Math.max(it.prog, amount) : it.prog + amount;
                if (v > it.target) v = it.target;
                if (v !== it.prog) { it.prog = v; changed = true; }
            }
            if (changed) _save();
        },
        claimMission: function (index) {
            var p = _load();
            var it = p.missions.items[index];
            if (!it || it.claimed || it.prog < it.target) return 0;
            it.claimed = true;
            var reward = this.missionReward(it.type);
            p.coins += reward; _save();
            return reward;
        },
        /**
         * Tiền thưởng của một nhiệm vụ. Sảnh cần con số này TRƯỚC khi nhiệm vụ
         * xong — treo "..." ở ô thưởng là bắt người chơi cày mà không biết cày
         * để lấy gì.
         */
        missionReward: function (type) {
            for (var i = 0; i < STK_MISSION_POOL.length; i++) {
                if (STK_MISSION_POOL[i].type === type) return STK_MISSION_POOL[i].reward;
            }
            return 60;
        },
        // ── cheat (chỉ gói test: bảng CHEAT ở sảnh, stkCheatOn) ──────────────
        /** Cộng / trừ thẳng vào ví (không âm), ghi luôn như tiền thật. Trả số dư mới. */
        cheatCoins: function (d) {
            var p = _load();
            p.coins = Math.max(0, p.coins + Math.round(d));
            _save();
            return p.coins;
        },
        /** done: mọi nhiệm vụ chưa nhận lên ĐỦ mốc (nút CLAIM sáng); không: cả 3 về 0 và chưa nhận (nhận lại được). */
        cheatMissions: function (done) {
            this.ensureMissions();
            var items = _load().missions.items;
            for (var i = 0; i < items.length; i++) {
                if (done) { if (!items[i].claimed) items[i].prog = items[i].target; }
                else { items[i].prog = 0; items[i].claimed = false; }
            }
            _save();
        },

        /** Kiểu ghi tiến độ của một type — GameLayer khỏi phải nhớ. */
        missionMode: function (type) {
            for (var i = 0; i < STK_MISSION_POOL.length; i++) {
                if (STK_MISSION_POOL[i].type === type) return STK_MISSION_POOL[i].mode;
            }
            return 'add';
        }
    };
})();
