/**
 * TwoCarsProfile.js
 * Kho dữ liệu BỀN của Two Cars: ví coin, điểm danh, và SKIN (cặp màu hai xe).
 *
 * Vì sao Two Cars KHÔNG có nâng cấp sức mạnh như Galaxy Wing: đây là game kỹ năng
 * thuần — chia đôi chú ý, phản xạ đổi làn. Cắm meta-power (chậm lại, thêm mạng, hút
 * xa) vào là phá đúng cái làm nên game, và biến nó thành trả-tiền-để-thắng. Bản gốc
 * cũng chỉ bán MÀU XE, không bán sức mạnh. Nên ở đây coin để mở khoá skin — đổi màu
 * chứ không đổi luật.
 *
 * "Dùng art gốc": Two Cars vẽ toàn bộ bằng cc.DrawNode (xem TwoCarsDefs), màu là
 * hằng số trong code. Skin vì thế chỉ là bảng cặp màu, không thêm một file ảnh nào.
 *
 * Khoá lưu RIÊNG 'tc_profile', KHÔNG dùng chung TC_CAREER_KEY: GameLayer vẫn ghi đè
 * cả cục career {games,picks,crashes,misses} mỗi ván (TwoCarsGameLayer._saveCareer),
 * để chung khoá là coin/skin bị xoá sạch mỗi lần thua. Ba khoá tách bạch: best ở
 * TC_BEST_KEY, thống kê ở TC_CAREER_KEY, ví/skin/điểm danh ở đây.
 */

var TCProfile = (function () {

    // ── Skin: cặp màu [trái, phải] cho hai xe ───────────────────────────
    // 'classic' là màu gốc (TC_RED / TC_TEAL), giá 0, luôn mở sẵn. Số còn lại mua
    // bằng coin. Đổi màu áp cho CẢ xe lẫn vòng tròn/ô vuông bên đó, nên nhìn đồng bộ.
    //
    // ── #360: BẢNG GIÁ TÍNH LẠI THEO SỐ VÁN, KHÔNG BỐC SỐ TRÒN ─────────────
    //
    // Một ván kiếm được bao nhiêu: coin = ĐIỂM, mà điểm = số vòng tròn ăn được (xem
    // TC_COIN_PER_SCORE ngay dưới). Mô phỏng lại đúng vòng sinh hàng của
    // TwoCarsGameLayer._trySpawn với người chơi có tỉ lệ hỏng q mỗi lần buộc phải đổi
    // làn, 4.000 ván mỗi mức:
    //
    //     q = 0,12 (mới cầm máy)  điểm TB 11,5   trung vị  8    ~8,6 giây/ván
    //     q = 0,08 (đã quen tay)  điểm TB 16,7   trung vị 12    ~11  giây/ván
    //     q = 0,05 (chơi tàm tạm) điểm TB 25,3   trung vị 18    ~15  giây/ván
    //     q = 0,03 (khá)          điểm TB 42,4   trung vị 29    ~22  giây/ván
    //
    // Người đang tiết kiệm mua SKIN ĐẦU TIÊN nằm ở quãng q 0,12 → 0,05, tức điểm TB
    // khoảng 18-25. Cộng TC_COIN_BEST_BONUS: hai chục ván đầu phá kỷ lục chừng 3-4 lần
    // (kỷ lục càng cao càng khó phá — dãy điều hoà), tức thêm ~5 coin/ván khi chia đều.
    //
    //     => LẤY TRÒN 30 COIN MỘT VÁN cho quãng đầu.
    //
    // Anh chốt: 15-20 ván mới mua nổi skin đầu → 30 x 15..20 = 450..600 → CHỌN 500.
    // Các skin sau nhân dần ~1,7 lần, và giá phải TĂNG NGHIÊM NGẶT — bản cũ để SUNSET
    // và MONO cùng 250, tức skin thứ hai không hề đắt hơn skin thứ nhất, nhìn như lỗi
    // sao chép chứ không phải bậc thang.
    //
    //     skin     CŨ    MỚI    số ván (ở mức 30 coin/ván)
    //     SUNSET   250   500    ~17     (cũ ~8)
    //     MONO     250   900    ~30     (cũ ~8 — TRÙNG GIÁ SUNSET)
    //     TOXIC    450  1500    ~50     (cũ ~15)
    //     ROYAL    700  2500    ~83     (cũ ~23)
    //
    // Điểm danh 7 ngày (TC_DAILY_REWARDS, tổng 1.110 coin một tuần) vẫn là đường tắt cố
    // ý để lại: người chơi đều đặn mở app có thể mua skin đầu mà không cần cày 17 ván.
    var TC_SKINS = [
        { id: 'classic', name: 'CLASSIC', cost: 0,    left: [228, 60, 92],   right: [56, 176, 192] },
        { id: 'sunset',  name: 'SUNSET',  cost: 500,  left: [255, 140, 60],  right: [255, 90, 150] },
        { id: 'mono',    name: 'MONO',    cost: 900,  left: [235, 235, 245], right: [120, 130, 155] },
        { id: 'toxic',   name: 'TOXIC',   cost: 1500, left: [160, 240, 80],  right: [80, 200, 255] },
        { id: 'royal',   name: 'ROYAL',   cost: 2500, left: [180, 120, 255], right: [255, 200, 80] }
    ];

    // ── Nguồn coin ──────────────────────────────────────────────────────
    // Two Cars không có vật phẩm trong ván; coin quy từ ĐIỂM lúc kết ván (điểm =
    // số vòng tròn ăn được). 1 điểm = 1 coin, cộng thưởng nếu lập kỷ lục.
    var TC_COIN_PER_SCORE = 1;
    var TC_COIN_BEST_BONUS = 30;

    // ── Điểm danh 7 ngày (giống Galaxy Wing) ────────────────────────────
    var TC_DAILY_REWARDS = [40, 70, 100, 140, 180, 230, 350];

    var KEY = 'tc_profile';

    var _p = null;

    function _norm(raw) {
        var p = raw || {};
        if (typeof p.coins   !== 'number') p.coins = 0;
        if (!p.skins || typeof p.skins !== 'object') p.skins = { owned: ['classic'], sel: 'classic' };
        if (!p.skins.owned || !p.skins.owned.length) p.skins.owned = ['classic'];
        if (!p.skins.sel) p.skins.sel = 'classic';
        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        return p;
    }

    function _load() {
        if (_p) return _p;
        var raw = null;
        try {
            var s = cc.sys.localStorage.getItem(KEY);
            if (s) raw = JSON.parse(s);
        } catch (ex) { /* hỏng thì chơi lần đầu */ }
        _p = _norm(raw);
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
        SKINS: TC_SKINS,
        COIN_PER_SCORE: TC_COIN_PER_SCORE,
        COIN_BEST_BONUS: TC_COIN_BEST_BONUS,

        // ── ví ───────────────────────────────────────────────────────────
        coins: function () { return _load().coins; },
        addCoins: function (n) { if (n > 0) { _load().coins += Math.round(n); _save(); } },
        spend: function (n) {
            var p = _load();
            if (p.coins < n) return false;
            p.coins -= n; _save(); return true;
        },

        /** Tính coin thưởng cho một ván (không tự cộng). */
        runCoins: function (score, isBest) {
            return score * TC_COIN_PER_SCORE + (isBest ? TC_COIN_BEST_BONUS : 0);
        },

        // ── skin ─────────────────────────────────────────────────────────
        skinDef: function (id) {
            for (var i = 0; i < TC_SKINS.length; i++) if (TC_SKINS[i].id === id) return TC_SKINS[i];
            return TC_SKINS[0];
        },
        owns: function (id) {
            var o = _load().skins.owned;
            for (var i = 0; i < o.length; i++) if (o[i] === id) return true;
            return false;
        },
        selected: function () { return _load().skins.sel; },

        /** Mua skin nếu đủ coin. Trả true nếu vừa mua được. */
        buySkin: function (id) {
            if (this.owns(id)) return false;
            var def = this.skinDef(id);
            if (!this.spend(def.cost)) return false;
            _load().skins.owned.push(id);
            _save();
            return true;
        },

        /** Chọn skin đã sở hữu. */
        selectSkin: function (id) {
            if (!this.owns(id)) return false;
            _load().skins.sel = id; _save(); return true;
        },

        /** Cặp màu {left, right} của skin đang chọn, dạng cc.color. */
        selectedColors: function () {
            var def = this.skinDef(this.selected());
            return {
                left:  cc.color(def.left[0],  def.left[1],  def.left[2]),
                right: cc.color(def.right[0], def.right[1], def.right[2])
            };
        },

        // ── điểm danh ─────────────────────────────────────────────────────
        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % TC_DAILY_REWARDS.length)
                               : ((streak - 1 + TC_DAILY_REWARDS.length) % TC_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1, reward: TC_DAILY_REWARDS[idx] };
        },
        dailyRewards: function () { return TC_DAILY_REWARDS; },
        claimDaily: function (doubled) {
            var st = this.dailyStatus();
            if (!st.canClaim) return 0;
            var p = _load();
            var reward = st.reward * (doubled ? 2 : 1);
            p.daily.streak = st.streak + 1;
            p.daily.last = _today();
            p.coins += reward; _save();
            return reward;
        }
    };
})();
