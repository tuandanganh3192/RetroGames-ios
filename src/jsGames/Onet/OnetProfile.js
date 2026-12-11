/**
 * OnetProfile.js
 * Kho dữ liệu BỀN của Animal Connect: ví coin, tiến độ màn, kho vật phẩm,
 * điểm danh, nhiệm vụ ngày.
 *
 * Cùng khuôn với BBProfile/BQProfile, nhưng có hai khác biệt CỐ Ý, cả hai đều do
 * game này khác thể loại:
 *
 *  1. KHÔNG BÁN SKIN, NHƯNG CÓ CHỌN BỘ ẢNH — VÀ MIỄN PHÍ.
 *     Ba game kia bán skin vì màu khối/xe chỉ là trang trí. Ở đây "skin" duy
 *     nhất có thể có là bộ ảnh con vật, và giờ res/Onet có đủ HAI bộ (xem
 *     OnetAssets.js). Vẫn không bán:
 *       - hai bộ không có bộ nào đẹp hơn bộ nào, nên bán là bán một lựa chọn
 *         thẩm mỹ chứ không bán một phần thưởng. Người chơi thích bộ bị khoá thì
 *         cả 20 màn đầu ngồi nhìn bộ mình không thích — đó là làm game xấu đi để
 *         đổi lấy vài chục coin.
 *       - đây là bộ ảnh của chính bản gốc, không phải hàng tự vẽ để bán.
 *     Nên coin ở đây vẫn chỉ mua vật phẩm; iconSet chỉ là một tuỳ chọn được nhớ.
 *
 *  2. CÓ TIẾN ĐỘ MÀN. Ba game kia là endless, chỉ cần lưu kỷ lục. Onet chơi
 *     theo màn (GameActivity.java:985 -> K++ sau mỗi màn thắng), mỗi màn một
 *     hình dáng và một quỹ thời gian khác nhau, nên phải nhớ người chơi đang ở
 *     màn mấy — RIÊNG CHO TỪNG ĐỘ KHÓ, vì bốn độ khó cho bốn quỹ giờ khác hẳn
 *     nhau (ON_MODE_SPP).
 *
 * Khoá lưu riêng 'on_profile'. ON_PROGRESS_KEY/ON_CAREER_KEY là hai khoá KHÁC do
 * GameLayer ghi — cùng lý do như Brick Quest: GameLayer ghi đè cả cục mỗi ván,
 * chung khoá với ví là mất coin.
 */

var ONProfile = (function () {

    // ── Điểm danh (chu kỳ 7 ngày) ───────────────────────────────────────
    // Giữ đúng thang của Block Rush / Brick Quest. Bốn game casual nằm cạnh nhau
    // trong cùng một danh sách; thang thưởng lệch nhau là người chơi so bì ngay.
    var ON_DAILY_REWARDS = [40, 70, 100, 140, 180, 230, 350];

    // ── Nhiệm vụ hàng ngày ──────────────────────────────────────────────
    //
    // ═══ MỐC ĐÃ HẠ LẠI KHI BÀN CỜ THÔI CỐ ĐỊNH ═══
    //
    // Bản trước ra mốc theo bàn 72 cặp của bản gốc: "ăn 70-120 cặp" là 1-2 màn,
    // "xong màn còn 120-220 giây" là chuyện thường vì màn nào cũng có 600 giây.
    //
    // Giờ màn 1 chỉ có 4 cặp và tổng giờ 32 giây. Giữ nguyên mốc cũ thì nhiệm vụ
    // "còn 120 giây" thành BẤT KHẢ THI ở 30 màn đầu — quỹ giờ của cả màn còn
    // chưa tới 120. Đó là kiểu lỗi không crash, không log, chỉ âm thầm làm người
    // chơi mới không bao giờ nhận được thưởng ngày.
    //
    // Mốc mới neo vào màn CỠ TRUNG (~20 cặp, ~120 giây ở độ khó 1):
    //  - "ăn 40-90 cặp" = 2-4 màn cỡ trung, xong trong một buổi chơi.
    //  - "còn 20-60 giây" đạt được ở mọi cỡ màn, vì sàn giờ là 30 giây.
    //  - "chuỗi 4-7" là ăn liên tiếp không bấm trượt; màn nhỏ nhất có 4 cặp nên
    //    trần 7 vẫn cần một màn cỡ vừa — cố ý, chuỗi là thứ duy nhất trong game
    //    thưởng cho việc nhìn bàn trước khi bấm.
    //  - "2-3 sao một màn" = còn >= 1/3 (2 sao) / >= 1/2 (3 sao) thời gian lúc xong (xem onStars).
    // Nguyên tắc chung: nhiệm vụ ngày phải xong được trong một buổi chơi bình
    // thường, ở BẤT KỲ màn nào người chơi đang đứng, nếu không thì nó chỉ là một
    // dòng chữ xám nằm đó.
    var ON_MISSION_POOL = [
        { type: 'pairs', label: 'MATCH %T PAIRS',        target: [40, 90],  reward: 50, mode: 'add' },
        { type: 'level', label: 'CLEAR %T LEVELS',       target: [2, 4],    reward: 60, mode: 'add' },
        { type: 'stars', label: 'EARN %T STARS IN A LEVEL', target: [2, 3], reward: 65, mode: 'max' },
        { type: 'chain', label: 'REACH A %T MATCH CHAIN', target: [4, 7],   reward: 60, mode: 'max' },
        { type: 'fast',  label: 'CLEAR A LEVEL WITH %T SEC LEFT', target: [20, 60], reward: 70, mode: 'max' },
        { type: 'play',  label: 'PLAY %T LEVELS',        target: [3, 6],    reward: 40, mode: 'add' }
    ];
    var ON_MISSION_COUNT = 3;

    var KEY = 'on_profile';
    var _p = null;

    function _randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

    function _norm(raw) {
        var p = raw || {}, i;
        if (typeof p.coins !== 'number') p.coins = 0;

        // Màn cao nhất ĐÃ MỞ, theo từng độ khó. Khoá là số hiệu độ khó 1..4 để
        // khớp thẳng với tham số mode của onLevelTime() — đừng đổi sang chỉ số
        // mảng 0..3, đó là chỗ dễ lệch một đơn vị nhất.
        //
        // 60 -> 100 màn (01/11): GIỮ NGUYÊN số đã lưu, không quy đổi. Hồ sơ cũ
        // có lv 1..61 (61 = đã phá màn 60) đều hợp lệ trong bản 100 màn; ai phá
        // đảo bản cũ đứng ở màn 61, 40 màn mới mở ra trước mặt. Số lạ (không
        // phải số, < 1, NaN) về 1 như cũ; số lớn hơn 101 (không thể có, trừ khi
        // sửa tay) để nguyên — sảnh kẹp hiển thị ở ON_LEVEL_COUNT, màn chơi
        // nhận màn > 100 như "chơi tiếp sau đích" (onLevelDef).
        if (!p.lv || typeof p.lv !== 'object') p.lv = {};
        for (i = 0; i < ON_MODES.length; i++) {
            var id = ON_MODES[i].id;
            if (typeof p.lv[id] !== 'number' || !(p.lv[id] >= 1)) p.lv[id] = 1;
            else p.lv[id] = Math.floor(p.lv[id]);
        }
        if (typeof p.mode !== 'number') p.mode = 1;
        // Màn sảnh hiện khi mở ra, theo từng độ khó (khoá như p.lv) - anh 05/11: màn đang chơi dở, hoặc màn KẾ nếu vừa
        // thắng. Chưa có = chưa chơi màn nào ở độ khó đó -> sảnh hiện màn mới mở nhất như cũ.
        if (!p.last || typeof p.last !== 'object') p.last = {};

        // Bộ ảnh con vật đang chọn (1 = Pokémon, 2 = Animals).
        //
        // Mặc định 1 (Pokémon) theo chốt của chủ dự án ngày 2026-08-31. Trước đó
        // để mặc định 2 vì lo bản quyền Nintendo; anh đã biết và vẫn chọn Pokémon,
        // nên đừng tự đổi lại. Bộ 2 vẫn còn nguyên, đổi ở nút ICONS.
        //
        // Đây là mặc định cho HỒ SƠ MỚI thôi: ai đã chơi rồi thì iconSet đã nằm
        // trong localStorage nên giữ nguyên lựa chọn cũ của họ.
        if (p.iconSet !== 1 && p.iconSet !== 2) p.iconSet = 1;

        // Tổng số sao đã kiếm — chỉ để khoe ở sảnh, không mua được gì. Có nó vì
        // game theo màn cần MỘT con số cho thấy "mình đã đi được bao xa" mà
        // không phải là điểm (điểm ở đây chỉ là màn hiện tại x 1440, xem
        // onLevelBaseScore, nên nó không nói lên kỹ năng).
        // Tắt tiếng. Bảng tạm dừng của màn chơi bật/tắt cái này (nút SOUND, ảnh
        // gốc on_music_on/off.png). Phải nằm trong hồ sơ chứ không chỉ trong
        // OnetSoundEngine: engine dựng lại mỗi lần vào game, nên để riêng ở đó
        // thì người chơi tắt tiếng xong thoát ra vào lại là tiếng kêu trở lại —
        // đúng thứ làm người ta gỡ app khi đang ngồi chỗ đông người.
        if (typeof p.muted !== 'boolean') p.muted = false;

        if (typeof p.stars !== 'number') p.stars = 0;
        if (typeof p.best !== 'number') p.best = 0;   // sao cao nhất một màn

        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        if (!p.missions || typeof p.missions !== 'object') p.missions = { date: '', items: [] };
        // Thang sao 5 -> 3 (01/11): nhiệm vụ "EARN 4/5 STARS" bốc trước đó không còn đạt được -> kẹp về trần mới.
        var its = p.missions.items || [];
        for (i = 0; i < its.length; i++) {
            if (!its[i] || its[i].type !== 'stars' || !(its[i].target > ON_STAR_MAX)) continue;
            its[i].target = ON_STAR_MAX;
            its[i].label = 'EARN ' + ON_STAR_MAX + ' STARS IN A LEVEL';
            if (its[i].prog > ON_STAR_MAX) its[i].prog = ON_STAR_MAX;
        }

        // ── Gợi ý miễn phí: VỐN CHUNG, KHÔNG HỒI THEO MÀN ───────────────
        //
        // Trước đây con số này là một biến trong OnetGameLayer, gán lại 5 ở đầu
        // mỗi màn (_reset). Nghĩa thật của nó khi đó là "gợi ý không giới hạn,
        // chỉ hơi phiền": hết lượt thì chơi lại màn là đầy lại.
        //
        // Giờ nó sống ở đây, tiêu một lần là mất hẳn, sang màn không hồi. Nằm
        // trong hồ sơ chứ không trong lớp game vì cả hai lý do đều bắt buộc:
        //   - màn chơi dựng lại mỗi lần vào, biến trong lớp là mất sạch;
        //   - thoát ra sảnh rồi vào lại cũng phải giữ nguyên, nếu không thì vẫn
        //     là reset, chỉ mất thêm hai cú chạm.
        //
        // Hồ sơ CŨ (đã chơi trước bản này) không có khoá 'fh' -> được cấp đủ 3
        // lượt. Cố ý: đây là lần đầu con số này thành hữu hạn, cắt luôn của
        // người đang chơi dở là phạt họ vì một thay đổi họ không gây ra.
        if (typeof p.fh !== 'number' || p.fh < 0) p.fh = ON_FREE_HINTS;

        // Kho vật phẩm: mua ở sảnh HOẶC ngay trong màn, tiêu dần từng lượt dùng.
        if (!p.props || typeof p.props !== 'object') p.props = {};
        for (i = 0; i < ON_BOOSTERS.length; i++) {
            var pid = ON_BOOSTERS[i].id;
            if (typeof p.props[pid] !== 'number') p.props[pid] = 0;
        }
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

        // ── ví ───────────────────────────────────────────────────────────
        coins: function () { return _load().coins; },
        addCoins: function (n) { if (n > 0) { _load().coins += Math.round(n); _save(); } },
        /** Đặt thẳng ví (chỉ bảng CHEAT của gói test), không âm. */
        setCoins: function (n) { _load().coins = Math.max(0, Math.round(n) || 0); _save(); },
        spend: function (n) {
            var p = _load();
            if (p.coins < n) return false;
            p.coins -= n; _save(); return true;
        },
        /** Coin cho một màn vừa xong. Công thức nằm ở OnetDefs để test gọi được. */
        levelCoins: function (won, stars, pairsDone, pairsTotal) {
            return onLevelCoins(won, stars, pairsDone, pairsTotal);
        },

        // ── bộ ảnh con vật ──────────────────────────────────────────────
        iconSet: function () { return _load().iconSet; },

        /**
         * Đổi bộ và ĐẨY LUÔN sang ONAssets.
         *
         * Đẩy ngay tại đây chứ không để người gọi tự nhớ: có ba chỗ đổi bộ (sảnh,
         * popup, lúc khởi động) và chỉ cần một chỗ quên gọi ONAssets.setSet là ổ
         * đĩa lưu một đằng còn màn hình vẽ một nẻo — mà lỗi đó chỉ lộ ra sau khi
         * thoát app và mở lại, tức rất khó lần ra.
         */
        setIconSet: function (n) {
            if (n !== 1 && n !== 2) return false;
            var p = _load();
            p.iconSet = n; _save();
            if (typeof ONAssets !== 'undefined' && ONAssets.setSet) ONAssets.setSet(n);
            return true;
        },

        /**
         * Gọi một lần lúc mở game: dựng lại trạng thái ONAssets VÀ trạng thái
         * tắt tiếng từ ổ đĩa.
         *
         * Tên hàm chỉ nói tới iconSet vì lịch sử, nhưng đây là điểm "nạp lại mọi
         * tuỳ chọn" duy nhất và đã có sẵn ở CẢ HAI đường vào (sảnh và màn chơi).
         * Thêm một hàm applySound() nữa là thêm một chỗ có thể quên gọi.
         */
        applyIconSet: function () {
            var p = _load();
            if (typeof ONAssets !== 'undefined' && ONAssets.setSet) {
                ONAssets.setSet(p.iconSet);
            }
            if (typeof OnetSoundEngine !== 'undefined' && OnetSoundEngine.setMuted) {
                OnetSoundEngine.setMuted(p.muted);
            }
        },

        // ── tắt tiếng ───────────────────────────────────────────────────
        muted: function () { return _load().muted; },

        /** Ghi vào hồ sơ VÀ đẩy sang engine, cùng lý do như setIconSet. */
        setMuted: function (v) {
            var p = _load();
            p.muted = !!v; _save();
            if (typeof OnetSoundEngine !== 'undefined' && OnetSoundEngine.setMuted) {
                OnetSoundEngine.setMuted(p.muted);
            }
        },

        // ── độ khó + tiến độ màn ────────────────────────────────────────
        mode: function () { return _load().mode; },
        setMode: function (m) {
            var p = _load();
            for (var i = 0; i < ON_MODES.length; i++) {
                if (ON_MODES[i].id === m) { p.mode = m; _save(); return true; }
            }
            return false;
        },
        /** CHEAT (gói test): mở hết ON_LEVEL_COUNT màn ở cả bốn độ khó. */
        unlockAll: function () {
            var p = _load();
            for (var i = 0; i < ON_MODES.length; i++) {
                var m = ON_MODES[i].id;
                if ((p.lv[m] || 1) < ON_LEVEL_COUNT) p.lv[m] = ON_LEVEL_COUNT;
            }
            _save();
        },
        /** Màn sảnh hiện khi mở ra ở độ khó `mode`; 0 = chưa có (xem _norm). */
        lastLevel: function (mode) {
            var v = _load().last[mode || _load().mode];
            return (typeof v === 'number' && v >= 1) ? Math.floor(v) : 0;
        },
        /** Vào màn n -> n; thắng màn n -> n + 1. Kẹp 1..ON_LEVEL_COUNT: thắng màn 100 về sảnh vẫn hiện 100. */
        setLastLevel: function (mode, n) {
            var p = _load(), m = mode || p.mode;
            n = Math.max(1, Math.min(ON_LEVEL_COUNT, Math.floor(n) || 1));
            if (p.last[m] !== n) { p.last[m] = n; _save(); }
        },
        /** Màn cao nhất đã mở ở một độ khó (mặc định độ khó đang chọn). */
        level: function (mode) {
            var p = _load();
            return p.lv[mode || p.mode] || 1;
        },
        /**
         * Ghi nhận thắng màn `level` ở độ khó `mode` -> mở màn kế.
         *
         * Dùng max chứ không ++ : người chơi được phép chơi lại màn cũ (sảnh cho
         * chọn), và chơi lại màn 3 khi đã mở tới màn 12 mà lại tụt về 4 thì là
         * mất tiến độ. Bản gốc không có chuyện này vì nó không cho chọn màn
         * (GameActivity.java:985 chỉ có K++).
         */
        advance: function (mode, level) {
            var p = _load(), m = mode || p.mode;
            var next = level + 1;
            if (next > (p.lv[m] || 1)) { p.lv[m] = next; _save(); }
            return p.lv[m];
        },
        /**
         * Thưởng phá màn TRÙM (25/50/75/100) — ON_COIN_BOSS, chỉ lần ĐẦU: màn trùm
         * phải đang là màn cao nhất đã mở của độ khó đó. Gọi TRƯỚC advance() (advance
         * mở màn kế là điều kiện này hết đúng). Chơi lại trùm cũ / màn quá 100 -> 0,
         * nên không thành chỗ cày coin.
         *
         * Hồ sơ của bản 60 màn: lv tối đa 61 nên trùm 75 / 100 vẫn còn nguyên; trùm
         * 25 / 50 ai đã vượt qua rồi thì không được trả bù (không có cách biết họ đã
         * "phá" màn đó theo luật mới hay chưa) — cố ý, khoản này nhỏ.
         */
        bossBonus: function (mode, level) {
            var p = _load(), m = mode || p.mode;
            if (!onLevelIsBoss(level)) return 0;
            return ((p.lv[m] || 1) === level) ? ON_COIN_BOSS : 0;
        },
        stars: function () { return _load().stars; },
        bestStars: function () { return _load().best; },
        addStars: function (n) {
            var p = _load();
            if (n > 0) { p.stars += n; if (n > p.best) p.best = n; _save(); }
        },

        // ── gợi ý miễn phí ───────────────────────────────────────────────
        /** Còn mấy lượt gợi ý được phát không. Xem chú thích 'fh' ở _norm. */
        freeHints: function () { return _load().fh; },
        /**
         * Tiêu một lượt. Trả false khi đã hết — người gọi rơi sang đường mua
         * bằng coin, KHÔNG được tự ý phát thêm.
         */
        useFreeHint: function () {
            var p = _load();
            if (p.fh <= 0) return false;
            p.fh--; _save(); return true;
        },

        // ── vật phẩm ─────────────────────────────────────────────────────
        propCount: function (id) { return _load().props[id] || 0; },
        /** Mua một lượt dùng. Trả false nếu không đủ coin. */
        buyProp: function (id) {
            var def = onBoosterDef(id);
            if (!def) return false;
            if (!this.spend(def.cost)) return false;
            var p = _load();
            p.props[id] = (p.props[id] || 0) + 1;
            _save();
            return true;
        },
        /** Tiêu một lượt dùng. Trả false nếu kho rỗng. */
        useProp: function (id) {
            var p = _load();
            if (!p.props[id]) return false;
            p.props[id]--; _save(); return true;
        },
        /** Tặng thẳng (thưởng quảng cáo), không trừ coin. */
        grantProp: function (id, n) {
            var p = _load();
            p.props[id] = (p.props[id] || 0) + (n || 1);
            _save();
        },

        // ── điểm danh ────────────────────────────────────────────────────
        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % ON_DAILY_REWARDS.length)
                               : ((streak - 1 + ON_DAILY_REWARDS.length) % ON_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1, reward: ON_DAILY_REWARDS[idx] };
        },
        dailyRewards: function () { return ON_DAILY_REWARDS; },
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

            var pool = ON_MISSION_POOL.slice(), items = [];
            for (var n = 0; n < ON_MISSION_COUNT && pool.length; n++) {
                var m = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
                var target = _randInt(m.target[0], m.target[1]);
                // Làm tròn về mốc đọc được: "MATCH 97 PAIRS" đọc như số bịa,
                // "MATCH 100 PAIRS" đọc như một cái mốc.
                if (m.type === 'pairs') target = Math.round(target / 10) * 10;
                if (m.type === 'fast')  target = Math.round(target / 10) * 10;
                items.push({ type: m.type, label: m.label.replace('%T', target),
                             target: target, prog: 0, claimed: false });
            }
            p.missions = { date: today, items: items };
            _save();
        },
        missions: function () { this.ensureMissions(); return _load().missions.items; },

        /**
         * Ghi tiến độ. mode 'add' cộng dồn, 'max' lấy lớn nhất (sao/chuỗi/thời
         * gian còn lại là thành tích của MỘT màn, cộng dồn thì vô nghĩa).
         * Không tự phát thưởng — người chơi bấm nhận ở sảnh để thấy rõ mình được
         * cái gì.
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
            for (var i = 0; i < ON_MISSION_POOL.length; i++) {
                if (ON_MISSION_POOL[i].type === type) return ON_MISSION_POOL[i].reward;
            }
            return 50;
        },
        /** Kiểu ghi tiến độ của một type — GameLayer khỏi phải nhớ. */
        missionMode: function (type) {
            for (var i = 0; i < ON_MISSION_POOL.length; i++) {
                if (ON_MISSION_POOL[i].type === type) return ON_MISSION_POOL[i].mode;
            }
            return 'add';
        }
    };
})();
