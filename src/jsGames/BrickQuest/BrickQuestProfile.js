/**
 * BrickQuestProfile.js
 * Kho dữ liệu BỀN của Brick Quest: ví KIM CƯƠNG, điểm danh 7 ngày, kho booster.
 *
 * ── Bản này bỏ gì, và vì sao ────────────────────────────────────────
 *
 * SKIN bóng và NHIỆM VỤ NGÀY đã bị gỡ hẳn theo yêu cầu của chủ dự án. Việc gỡ
 * kéo theo một hệ quả bắt buộc phải xử lý chứ không bỏ lửng được: skin là chỗ
 * TIÊU TIỀN duy nhất của game, nên bỏ skin mà giữ ví coin thì còn lại một con
 * số chạy lên mãi không mua được gì. Một loại tiền không có cửa hàng còn tệ hơn
 * không có tiền, vì nó hứa một cửa hàng không tồn tại.
 *
 * Nên ví đổi vai: giờ nó là KIM CƯƠNG, và nó mua ba món booster tiêu hao (xem
 * BQ_BOOSTERS trong Defs). Chọn kim cương chứ không giữ tên coin vì game vốn đã
 * có viên kim cương nhặt trong bàn (bq_gem.png) mà viên đó cũng chưa dẫn tới
 * đâu — gộp hai thứ dở dang thành một vòng kinh tế khép kín.
 *
 * TRƯỜNG LƯU VẪN LÀ `coins`. Cố ý không đổi tên trong localStorage: máy đang
 * cài bản cũ có sẵn vài trăm coin, đổi tên trường là số dư đó về 0 và người
 * chơi mất tiền vì một lần cập nhật. Thang giá booster (60/110/180) dựng đúng
 * bằng cỡ của thang coin cũ nên số dư cũ vẫn đúng nghĩa.
 *
 * Khoá lưu RIÊNG 'bq_profile', không đụng BQ_CAREER_KEY (GameLayer vẫn ghi đè
 * cả cục career mỗi ván; chung khoá là mất sạch ví).
 *
 * ── THÀNH TÍCH BỀN (task #225) ──────────────────────────────────────
 *
 * Chủ dự án chê "thoát ra lobby cũng ko có thông số". Sảnh trước nay chỉ có kỷ
 * lục điểm và điểm ván vừa rồi, nên người chơi không đọc được mình đã đi tới
 * đâu sau cả chục ván. Khối `career` bên dưới ghi bốn con số dài hạn: số ván đã
 * chơi, lượt cao nhất, chương xa nhất, tổng gạch đã phá (cộng kỷ lục điểm để
 * sảnh có đường dự phòng khi khoá kỷ lục riêng bị xoá).
 *
 * VÌ SAO KHÔNG LƯU VÀO BQ_CAREER_KEY — đây đúng là cái bẫy đã làm mất ví của
 * Two Cars (xem đầu TwoCarsProfile.js). BrickQuestGameLayer._saveCareer ghi
 * NGUYÊN CỤC `this._career` vào khoá đó mỗi ván, mà cục ấy chỉ có năm trường
 * {games, turns, bricks, picks, last} do _loadCareer dựng ra. Thêm trường lạ
 * vào khoá đó là ván kế tiếp xoá sạch, im lặng, không báo gì.
 *
 * Và cũng KHÔNG cần khoá thứ ba: 'bq_profile' chỉ có ĐÚNG file này ghi, nên
 * career nằm chung một cục với ví và điểm danh, một lần _save là xong cả ba.
 */

var BQProfile = (function () {

    // Bảy mốc điểm danh. GIỮ NGUYÊN thang cũ dù thu nhập một ván đã được nâng
    // (task #356: ~80 -> ~236 cho ván 25 lượt). Cố ý không nâng theo: điểm danh
    // phải là phần THÊM, không phải nguồn chính. Sau khi nâng, cả tuần điểm danh
    // (1110) chỉ còn bằng khoảng năm ván chơi tử tế, nên mở app bảy ngày vẫn
    // đáng làm mà không thay được việc chơi — đúng vai trò của nó.
    var BQ_DAILY_REWARDS = [40, 70, 100, 140, 180, 230, 350];

    var KEY = 'bq_profile';
    var _p = null;

    // Bốn con số dài hạn + kỷ lục điểm. `bestChapter` mặc định 1 chứ không 0:
    // ai mở game lên cũng đang ở chương 1, hiện số 0 là nói sai luật.
    var BQ_CAREER0 = { runs: 0, bestScore: 0, bestTurn: 0, bestChapter: 1, bricks: 0 };

    function _norm(raw) {
        var p = raw || {};
        if (typeof p.coins !== 'number') p.coins = 0;
        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };

        // Kho booster: id -> số lượt dùng còn lại. Điền sẵn đủ ba khoá để không
        // chỗ nào phải phòng undefined, và để thêm một món mới vào BQ_BOOSTERS
        // là hồ sơ cũ tự có khoá đó ở lần nạp sau.
        // Thành tích. Điền từng trường một để hồ sơ của bản cũ (chưa có khối này)
        // hay hồ sơ hỏng nửa chừng vẫn ra đủ năm con số, không chỗ nào phải phòng
        // undefined khi in ra sảnh.
        if (!p.career || typeof p.career !== 'object') p.career = {};
        for (var ck in BQ_CAREER0) {
            if (!BQ_CAREER0.hasOwnProperty(ck)) continue;
            if (typeof p.career[ck] !== 'number' || p.career[ck] < 0 ||
                !isFinite(p.career[ck])) p.career[ck] = BQ_CAREER0[ck];
        }

        if (!p.props || typeof p.props !== 'object') p.props = {};
        for (var i = 0; i < BQ_BOOSTERS.length; i++) {
            var id = BQ_BOOSTERS[i].id;
            if (typeof p.props[id] !== 'number' || p.props[id] < 0) p.props[id] = 0;
        }

        // Dọn rác của bản cũ. Ba trường này không còn ai đọc, mà JSON.stringify
        // thì vẫn ghi lại chúng mỗi lần lưu — để nguyên là mang theo vĩnh viễn
        // một mảng 300 phần tử tiến độ màn của một chế độ đã bị xoá.
        if (p.skins)    delete p.skins;
        if (p.missions) delete p.missions;
        if (p.level)    delete p.level;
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

    return {

        // ── ví kim cương ────────────────────────────────────────────────

        gems: function () { return _load().coins; },
        addGems: function (n) { if (n > 0) { _load().coins += Math.round(n); _save(); } },
        spend: function (n) {
            var p = _load();
            if (p.coins < n) return false;
            p.coins -= n; _save(); return true;
        },
        /** Kim cương quy từ ĐIỂM của ván vừa xong. Công thức nằm ở Defs. */
        runGems: function (score, isBest) { return bqRunGems(score, isBest); },

        // ── booster ─────────────────────────────────────────────────────

        propCount: function (id) { return _load().props[id] || 0; },

        /** Mua một lượt dùng. false nếu không đủ kim cương hoặc id sai. */
        buyProp: function (id) {
            var def = bqBoosterDef(id);
            if (!def) return false;
            if (!this.spend(def.cost)) return false;
            var p = _load();
            p.props[id] = (p.props[id] || 0) + 1;
            _save();
            return true;
        },

        /**
         * Tiêu một lượt dùng, trả false nếu kho rỗng.
         *
         * Lớp game gọi hàm này ở ĐẦU ván (ammo/power) hoặc đúng lúc cần cứu
         * (shield). Không tiêu sẵn lúc bấm PLAY: người chơi bấm PLAY rồi bấm
         * back ngay là mất trắng một món đã mua, và họ sẽ nhớ đúng chuyện đó.
         */
        useProp: function (id) {
            var p = _load();
            if (!p.props[id]) return false;
            p.props[id]--; _save(); return true;
        },

        // ── thành tích dài hạn ──────────────────────────────────────────

        /**
         * Bản SAO của khối thành tích, không phải chính nó.
         *
         * Sảnh chỉ đọc để in ra, nhưng trả thẳng đối tượng gốc thì một dòng gán
         * nhầm ở chỗ hiển thị là sửa luôn dữ liệu bền mà không ai ghi log gì.
         */
        career: function () {
            var c = _load().career;
            return {
                runs:        c.runs,
                bestScore:   c.bestScore,
                bestTurn:    c.bestTurn,
                bestChapter: c.bestChapter,
                bricks:      c.bricks
            };
        },

        /**
         * Chốt sổ một ván. Gọi ĐÚNG MỘT LẦN mỗi ván, lúc kết ván hoặc lúc bỏ ván
         * về sảnh — xem BrickQuestGameLayer._noteCareer, chỗ đó có cờ chặn gọi
         * hai lần. Tuyệt đối không gọi từ update: mỗi lần vào đây là một lượt ghi
         * localStorage.
         */
        noteRun: function (score, turn, bricks, chapter) {
            var c = _load().career;
            c.runs++;
            if (score   > c.bestScore)   c.bestScore   = Math.round(score);
            if (turn    > c.bestTurn)    c.bestTurn    = Math.round(turn);
            if (chapter > c.bestChapter) c.bestChapter = Math.round(chapter);
            if (bricks > 0) c.bricks += Math.round(bricks);
            _save();
        },

        /**
         * Vừa sang chương mới. Ghi riêng chứ không đợi kết ván: người chơi đi
         * được tới chương 4 rồi tắt hẳn app giữa ván (không qua cả _endGame lẫn
         * nút back) thì con số xa nhất vẫn phải được công nhận.
         */
        noteChapter: function (chapter) {
            var c = _load().career;
            if (chapter > c.bestChapter) { c.bestChapter = Math.round(chapter); _save(); }
        },

        // ── điểm danh ───────────────────────────────────────────────────

        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % BQ_DAILY_REWARDS.length)
                               : ((streak - 1 + BQ_DAILY_REWARDS.length) % BQ_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1, reward: BQ_DAILY_REWARDS[idx] };
        },
        dailyRewards: function () { return BQ_DAILY_REWARDS; },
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
