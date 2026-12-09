/**
 * TwoCarsProfile.js
 * Kho dữ liệu BỀN của Two Cars: ví coin, điểm danh, và CHỦ ĐỀ (bộ đường + xe + vật).
 *
 * Vì sao Two Cars KHÔNG có nâng cấp sức mạnh như Galaxy Wing: đây là game kỹ năng thuần — chia đôi chú ý, phản xạ
 * đổi làn. Cắm meta-power (chậm lại, thêm mạng, hút xa) vào là phá đúng cái làm nên game, và biến nó thành
 * trả-tiền-để-thắng. Nên coin để mở khoá CHỦ ĐỀ — đổi hình chứ không đổi luật.
 *
 * Reskin 31/10/2026: bảng CAR SKINS (5 cặp màu) thay bằng 4 chủ đề có ảnh riêng — BEACH mặc định + NEON / SPACE /
 * CANDY mua bằng coin (anh chốt). Dữ liệu skin cũ (p.skins) GIỮ NGUYÊN trong kho, không xoá: bản live (chưa reskin)
 * cùng app vẫn đọc nó. Lần đầu mở bản mới, skin đã mua quy sang chủ đề (_migrate).
 *
 * Khoá lưu RIÊNG 'tc_profile', KHÔNG dùng chung TC_CAREER_KEY: GameLayer ghi đè cả cục career mỗi ván, để chung khoá
 * là coin / chủ đề bị xoá sạch mỗi lần thua. Ba khoá tách bạch: best ở TC_BEST_KEY, thống kê ở TC_CAREER_KEY,
 * ví / chủ đề / điểm danh ở đây.
 */

var TCProfile = (function () {

    // ── Chủ đề: BEACH mặc định, ba chủ đề còn lại mua bằng coin ─────────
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
    // Người đang tiết kiệm mua CHỦ ĐỀ ĐẦU TIÊN nằm ở quãng q 0,12 → 0,05, tức điểm TB
    // khoảng 18-25. Cộng TC_COIN_BEST_BONUS: hai chục ván đầu phá kỷ lục chừng 3-4 lần
    // (kỷ lục càng cao càng khó phá — dãy điều hoà), tức thêm ~5 coin/ván khi chia đều.
    //
    //     => LẤY TRÒN 30 COIN MỘT VÁN cho quãng đầu.
    //
    // Anh chốt: 15-20 ván mới mua nổi món đầu → 30 x 15..20 = 450..600 → CHỌN 500.
    // Các món sau nhân dần ~1,7 lần, giá TĂNG NGHIÊM NGẶT. Reskin giữ đúng ba bậc đầu
    // của bảng skin cũ cho ba chủ đề mua:
    //
    //     chủ đề   giá    số ván (ở mức 30 coin/ván)
    //     NEON     500    ~17
    //     SPACE    900    ~30
    //     CANDY   1500    ~50
    //
    // Điểm danh 7 ngày (TC_DAILY_REWARDS, tổng 1.110 coin một tuần) vẫn là đường tắt cố
    // ý để lại: người chơi đều đặn mở app có thể mua chủ đề đầu mà không cần cày 17 ván.
    var TC_THEME_DEFS = [
        { id: 'beach', name: 'BEACH', cost: 0 },
        { id: 'neon',  name: 'NEON',  cost: 500 },
        { id: 'space', name: 'SPACE', cost: 900 },
        { id: 'candy', name: 'CANDY', cost: 1500 }
    ];

    // Skin cũ -> chủ đề (cùng bậc giá). ROYAL (2500, đắt nhất) mở cả ba.
    var TC_SKIN_TO_THEME = { sunset: ['neon'], mono: ['space'], toxic: ['candy'], royal: ['neon', 'space', 'candy'] };

    // ── Nguồn coin ──────────────────────────────────────────────────────
    // Two Cars không có vật phẩm trong ván; coin quy từ ĐIỂM lúc kết ván (điểm =
    // số vật ăn được). 1 điểm = 1 coin, cộng thưởng nếu lập kỷ lục.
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
        if (!p.themes || typeof p.themes !== 'object') _migrate(p);
        if (!p.themes.owned || !p.themes.owned.length) p.themes.owned = ['beach'];
        if (!p.themes.sel || p.themes.owned.indexOf(p.themes.sel) < 0) p.themes.sel = 'beach';
        return p;
    }

    /** Lần đầu mở bản có chủ đề: skin đã mua quy sang chủ đề cùng bậc giá; đang dùng skin nào thì dùng chủ đề đó. */
    function _migrate(p) {
        var owned = ['beach'], sel = 'beach';
        var old = (p.skins && p.skins.owned) || [];
        for (var i = 0; i < old.length; i++) {
            var m = TC_SKIN_TO_THEME[old[i]] || [];
            for (var j = 0; j < m.length; j++) if (owned.indexOf(m[j]) < 0) owned.push(m[j]);
        }
        var cur = p.skins && TC_SKIN_TO_THEME[p.skins.sel];
        if (cur) sel = cur[0];
        p.themes = { owned: owned, sel: sel };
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

        // ── chủ đề ───────────────────────────────────────────────────────
        THEMES: TC_THEME_DEFS,
        themeDef: function (id) {
            for (var i = 0; i < TC_THEME_DEFS.length; i++) if (TC_THEME_DEFS[i].id === id) return TC_THEME_DEFS[i];
            return TC_THEME_DEFS[0];
        },
        ownsTheme: function (id) { return _load().themes.owned.indexOf(id) >= 0; },
        theme: function () { return _load().themes.sel; },

        /** Mua chủ đề nếu đủ coin. Trả true nếu vừa mua được. */
        buyTheme: function (id) {
            if (this.ownsTheme(id)) return false;
            var def = this.themeDef(id);
            if (def.id !== id || !this.spend(def.cost)) return false;
            _load().themes.owned.push(id);
            _save();
            return true;
        },

        /** Chọn chủ đề đã sở hữu. */
        selectTheme: function (id) {
            if (!this.ownsTheme(id)) return false;
            _load().themes.sel = id; _save(); return true;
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
