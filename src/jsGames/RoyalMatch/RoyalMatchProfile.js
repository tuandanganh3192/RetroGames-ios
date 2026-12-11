/**
 * RoyalMatchProfile.js — kho dữ liệu BỀN của Royal Match: ví xu, tiến độ 200
 * màn, và kho booster.
 *
 * KHÁC BA GAME CASUAL KIA Ở CHỖ NÀO
 * ---------------------------------
 * Lines7 / Block Blast / Galaxy Wing là game ĐIỂM CAO: lưu một con số kỷ lục và
 * một ván dở. Royal Match là game TUYẾN TÍNH 200 màn, nên thứ phải lưu là "đã
 * qua tới màn nào". Không có ván dở: thoát giữa chừng là mất màn đang chơi, vào
 * lại thì đánh từ đầu — lưu ván dở là mở đường thoát khỏi mọi màn khó.
 *
 * ĐÃ BỎ TIM VÀ SAO
 * ----------------
 * Bản gốc có 5 tim, hồi 30 phút một quả, và chấm 1-3 sao mỗi màn. Cả hai đều đã
 * gỡ theo yêu cầu.
 *
 * Tim là cái van câu giờ của game F2P dài hơi: chặn người chơi lại để họ quay
 * lại ngày mai hoặc trả tiền. Trong bộ game casual này Royal Match chỉ là một
 * mục trong danh sách — người chơi hết tim thì họ không chờ, họ bấm sang game
 * khác và không quay lại. Bỏ tim là bỏ đúng cái cửa đuổi khách.
 *
 * Sao thì ngược lại: nó CÓ tính, có lưu, nhưng không tiêu vào đâu cả — không
 * mở khoá gì, không đổi được gì. Số liệu không ai dùng thì là rác, giữ lại chỉ
 * tổ phải vẽ thêm một ô trên sảnh và một hàng trên bảng thắng.
 *
 * Hồ sơ cũ vẫn còn khoá `lives` / `full` / `stars` trên đĩa. Không xoá: _norm bỏ
 * qua chúng, chúng nằm im vài trăm byte, còn hơn viết code dọn dẹp cho một thứ
 * chạy đúng một lần.
 *
 * Khoá lưu riêng 'rm_profile'. Không dùng chung với game nào.
 */

/* global RM_COIN_WIN, RM_COIN_STAR, RM_BOOSTERS, RMLevels, RM_CHEAT_UNLOCK_ALL,
          RM_AD_LIMIT, RM_CHEAT_GOLD, RM_CHEAT_GOLD_AMOUNT */

var RMProfile = (function () {

    var KEY = 'rm_profile';
    var _p = null;

    /**
     * Bảy mốc điểm danh. Cùng thang với Lines7 / Brick Quest để người chơi nhảy
     * qua lại giữa các game casual không thấy game này keo hơn game kia.
     */
    var RM_DAILY_REWARDS = [40, 70, 100, 140, 180, 230, 350];

    function _norm(raw) {
        var p = raw || {};
        if (typeof p.coins !== 'number') p.coins = 0;

        // Màn CAO NHẤT đã mở. 1 = người mới. Không lưu "đã qua màn nào" dạng
        // mảng: tiến độ là tuyến tính, một con số là đủ và không bao giờ lệch.
        if (typeof p.level !== 'number' || p.level < 1) p.level = 1;

        if (!p.boost || typeof p.boost !== 'object') p.boost = {};
        for (var i = 0; i < RM_BOOSTERS.length; i++) {
            var id = RM_BOOSTERS[i].id;
            if (typeof p.boost[id] !== 'number' || p.boost[id] < 0) p.boost[id] = 0;
        }

        /**
         * ══ NGƯỜI MỚI PHẢI CÓ ĐỒ ĐỂ MÀ DÙNG ══
         *
         * Đây là GỐC của lời than "3 item bên dưới cũng k dùng đc". Không phải
         * sai dây: RoyalMatchGameLayer nối đủ cả ba nút, RMBoard.hammer và
         * dropSpecial cũng chạy đúng. Chỉ là hồ sơ mới có 0 xu và 0 booster, mà
         * booster giá 900 xu (RM_BOOSTERS) và chỗ mua duy nhất là sảnh. Thắng
         * một màn được chừng 20-40 xu, tức phải qua vài chục màn mới đủ tiền
         * chạm vào cái nút đầu tiên. Trước mốc đó, bấm cái nào cũng chỉ ra tiếng
         * "không được" — nhìn y như nút chết.
         *
         * Bản gốc phát sẵn booster ngay những màn đầu để dạy người chơi chúng
         * làm gì. Ở đây làm cùng một việc: tặng một lần.
         *
         * Cờ `gift` chứ không phải "hồ sơ có tồn tại không": người đã cài bản
         * trước cũng đang kẹt ở 0/0, họ cũng phải nhận. Có cờ rồi thì _norm chạy
         * bao nhiêu lần cũng không tặng lại.
         */
        /**
         * ══ VÌ SAO CỜ QUÀ CÓ SỐ ĐỜI (1, 2, ...) CHỨ KHÔNG PHẢI BẬT/TẮT ══
         *
         * Đợt này bộ booster ĐỔI DANH SÁCH: rocket/ball bỏ đi, thay bằng arrow /
         * cannon / jester. Người đã chơi bản trước có gift=1 nên vòng lặp dưới
         * không chạy nữa — họ sẽ có 0 mũi tên, 0 pháo, 0 mũ hề và ba cái nút mới
         * lại là ba cái nút chết, đúng lời than cũ nhưng ở chỗ khác.
         *
         * Nên cờ mang SỐ ĐỜI: đổi bộ booster thì nâng số lên một, ai chưa nhận
         * đợt đó thì nhận. Nhận rồi thì thôi, không có chuyện tặng vô hạn.
         */
        /*
         * Đời 3: nạp lại cho ĐỦ 2 cái mỗi món.
         *
         * Luật "người mới có sẵn mỗi loại 2 cái" vốn đã có từ đời 2, nhưng máy
         * test chơi mấy chục màn thì tiêu sạch, còn mỗi mũ hề — nhìn vào thanh
         * dưới thấy ba cái nút đề giá 250 nên đọc ra là "game không tặng gì".
         * Nâng đời để mọi hồ sơ đang chạy được kéo lại đúng mức khởi điểm một
         * lần nữa. `< 2` chứ không phải `= 2`: ai còn 5 cái thì giữ nguyên 5.
         */
        if (!p.gift || p.gift < 3) {
            p.gift = 3;
            if (p.coins < 300) p.coins = 300;
            for (i = 0; i < RM_BOOSTERS.length; i++) {
                var gid = RM_BOOSTERS[i].id;
                if (p.boost[gid] < 2) p.boost[gid] = 2;
            }
        }

        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        return p;
    }

    function _load() {
        if (_p) return _p;
        var raw = null;
        try {
            var s = cc.sys.localStorage.getItem(KEY);
            if (s) raw = JSON.parse(s);
        } catch (ex) {}
        _p = _norm(raw);
        // Ghi lại NGAY sau khi chuẩn hoá. _norm có thể vá thêm khoá (đáng kể nhất
        // là món quà booster ở trên); không ghi thì cờ `gift` chỉ sống trong bộ
        // nhớ, lần mở app sau lại tặng tiếp — thành ra booster vô hạn.
        _save();
        return _p;
    }

    function _save() {
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (ex) {}
    }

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

        DAILY_REWARDS: RM_DAILY_REWARDS,

        // ── ví ──────────────────────────────────────────────────────────
        // Cheat vàng (RM_CHEAT_GOLD) chỉ chạm vào HAI hàm này và không ghi gì
        // xuống đĩa — xem ghi chú ở RoyalMatchDefs.js.
        coins: function () {
            if (RM_CHEAT_GOLD) return RM_CHEAT_GOLD_AMOUNT;
            return _load().coins;
        },
        addCoins: function (n) {
            if (n > 0) { _load().coins += Math.round(n); _save(); }
        },
        spend: function (n) {
            if (RM_CHEAT_GOLD) return true;
            var p = _load();
            if (p.coins < n) return false;
            p.coins -= n; _save(); return true;
        },

        // ── tiến độ ─────────────────────────────────────────────────────
        /** Màn cao nhất đã mở khoá. Sảnh mở tới đây, không hơn. */
        level: function () {
            var p = _load();
            var max = RMLevels.max();
            if (RM_CHEAT_UNLOCK_ALL) return max;
            return Math.min(p.level, max);
        },

        unlocked: function (n) { return n >= 1 && n <= this.level(); },

        /**
         * Ghi kết quả THẮNG. Trả về số xu vừa nhận để màn hình thắng khoe ra.
         *
         * Tiến độ chỉ ĐI LÊN: chơi lại màn 3 khi đang ở màn 40 không kéo tiến độ
         * về 4.
         *
         * Nước còn thừa vẫn quy ra xu — đó là phần thưởng cho việc đánh gọn, thứ
         * mà trước đây sao làm. Bỏ sao thì cái đòn bẩy đó chuyển hẳn sang ví.
         */
        winLevel: function (n, movesLeft) {
            var p = _load();
            if (n + 1 > p.level && n < RMLevels.max()) p.level = n + 1;

            var coins = RM_COIN_WIN + Math.max(0, movesLeft) * RM_COIN_STAR;
            p.coins += coins;
            _save();
            return { coins: coins };
        },

        // ── booster ─────────────────────────────────────────────────────
        boosters: function () { return RM_BOOSTERS; },

        boosterDef: function (id) {
            for (var i = 0; i < RM_BOOSTERS.length; i++)
                if (RM_BOOSTERS[i].id === id) return RM_BOOSTERS[i];
            return null;
        },

        boosterCount: function (id) { return _load().boost[id] || 0; },

        buyBooster: function (id) {
            var def = this.boosterDef(id);
            if (!def) return false;
            if (!this.spend(def.cost)) return false;
            var p = _load();
            p.boost[id] = (p.boost[id] || 0) + 1;
            _save();
            return true;
        },

        /** Tiêu một lượt booster. false = không có cái nào. */
        useBooster: function (id) {
            var p = _load();
            if (!p.boost[id]) return false;
            p.boost[id]--;
            _save();
            return true;
        },

        addBooster: function (id, n) {
            var p = _load();
            p.boost[id] = (p.boost[id] || 0) + (n || 1);
            _save();
        },

        // ── trần quảng cáo đổi xu ───────────────────────────────────────
        /**
         * Còn mấy lượt xem quảng cáo cho món `id` HÔM NAY.
         *
         * Sổ đếm mang theo NGÀY của chính nó (`p.ads.d`); sang ngày mới thì hàm
         * này tự dọn sạch chứ không cần ai gọi reset. Nếu đồng hồ máy bị vặn lùi
         * thì `d !== today` vẫn đúng, và hậu quả xấu nhất là người chơi được thêm
         * một ngày lượt — chấp nhận được, đổi lại không phải tin vào giờ server.
         */
        adLeft: function (id) {
            var p = _load(), today = _today();
            if (!p.ads || p.ads.d !== today) { p.ads = { d: today, n: {} }; _save(); }
            return Math.max(0, RM_AD_LIMIT - (p.ads.n[id] || 0));
        },

        /** Ghi một lượt đã xem. false = đã hết trần, KHÔNG được chiếu quảng cáo. */
        adUse: function (id) {
            if (this.adLeft(id) <= 0) return false;
            var p = _load();
            p.ads.n[id] = (p.ads.n[id] || 0) + 1;
            _save();
            return true;
        },

        /**
         * Trả lại một lượt vừa trừ hụt.
         *
         * Chỗ gọi tiêu lượt TRƯỚC khi mở video (nếu tiêu sau thì người chơi bấm
         * nhanh hai phát là mở hai video chồng nhau). Nhưng video có thể không
         * chạy được, hoặc chạy xong mà SDK không trả thưởng — lúc đó lượt vừa
         * trừ là trừ oan, phải hoàn.
         *
         * Chỉ hoàn khi sổ CÒN ĐÚNG NGÀY: sang ngày mới thì adLeft đã dựng sổ
         * mới rồi, hoàn vào đó là cho không một lượt của ngày hôm sau.
         */
        adRefund: function (id) {
            var p = _load();
            if (!p.ads || p.ads.d !== _today()) return;
            if (!p.ads.n[id]) return;
            p.ads.n[id]--;
            _save();
        },

        // ── điểm danh ───────────────────────────────────────────────────
        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % RM_DAILY_REWARDS.length)
                               : ((streak - 1 + RM_DAILY_REWARDS.length) % RM_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1,
                     reward: RM_DAILY_REWARDS[idx] };
        },

        claimDaily: function (doubled) {
            var st = this.dailyStatus();
            if (!st.canClaim) return 0;
            var p = _load();
            var reward = st.reward * (doubled ? 2 : 1);
            p.daily.streak = st.streak + 1;
            p.daily.last = _today();
            p.coins += reward;
            _save();
            return reward;
        }
    };
})();
