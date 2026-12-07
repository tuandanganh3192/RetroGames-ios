/**
 * Lines7Profile.js
 * Kho dữ liệu BỀN của 7x7: ví coin, điểm danh, NHIỆM VỤ NGÀY, skin bàn cờ, và ván
 * đang chơi dở.
 *
 * Bản gốc không có gì để lưu ngoài ván dở và một con số kỷ lục — không coin, không
 * gem, không gacha, không server (App.java: đúng một sản phẩm IAP "remove_ads").
 * Phần kinh tế ở đây là thứ THÊM VÀO cho hợp với ba game casual cloud đang có
 * trong repo, không phải thứ khôi phục từ bản gốc. Ván-dở thì ngược lại: bản gốc
 * CÓ thật (strings.xml có chuỗi "Resume", ảnh IMG_0141 có ô "Resume Game"), nên
 * phần đó là khôi phục chứ không phải bịa.
 *
 * Coin KHÔNG mua được điểm, cũng không mua được lợi thế vĩnh viễn. Nó chỉ mua:
 *   - lượt booster trong ván (giá ở Lines7Defs, L7_BOOSTERS)
 *   - skin BÀN CỜ ở sảnh: đổi màu nền/ô, KHÔNG đụng tới năm màu quân cờ.
 *
 * Vì sao skin không được đụng vào màu quân: năm màu ở L7_TILE là bộ mặt của game.
 * Cho người chơi đổi chúng là vứt đúng cái thứ khiến game này nhìn ra là nó. Nền
 * thì vốn chỉ là một mảng phẳng, đổi thoải mái.
 *
 * Khoá lưu riêng 'l7_profile', không đụng L7_BEST_KEY / L7_CAREER_KEY (GameLayer
 * ghi đè trọn cục career mỗi ván; chung khoá là mất coin). Ván dở lại tách tiếp
 * sang 'l7_run' vì nó là cục dữ liệu DUY NHẤT bị ghi lại sau MỖI nước đi — nhét
 * chung vào profile thì mỗi nước đi phải tuần tự hoá lại cả ví lẫn nhiệm vụ.
 */

var L7Profile = (function () {

    // ── Skin bàn cờ ─────────────────────────────────────────────────────
    /**
     * Mỗi skin: bg = nền màn, cell = ô lưới, line = nét kẻ, hud = chữ phụ,
     * ink = chữ chính. Tất cả đều là [r,g,b] cho khớp lối của Lines7Defs.
     *
     * BỐN SKIN CŨ ĐÃ BỊ THAY. Chúng đều là bảng TỐI (midnight/slate/forest/wine)
     * dựng cho lớp vẽ tối trước đây. Nay game đổi sang tông SÁNG theo ảnh chụp máy
     * thật, nên một bảng skin toàn màu tối nghĩa là mua skin nào cũng phá luôn bộ
     * mặt vừa dựng. Bộ mới đi theo đúng ngôn ngữ Metro phẳng của ảnh: nền gần
     * trắng, chữ đen, khác nhau ở SẮC ĐỘ ẤM/LẠNH chứ không ở độ chói.
     *
     * Riêng 'slate' giữ lại tên cũ nhưng nay mang ĐÚNG hai mã màu tối trích được
     * từ dex (#101010 / #252525, xem khối L7_BG trong Lines7Defs.js). Nó là bậc
     * đắt nhất vì "chế độ tối" đúng là thứ bản gốc có thật — công đọc dex không phí,
     * chỉ đổi chỗ từ mặc định sang phần thưởng. Đây cũng là skin DUY NHẤT phải lật
     * ink sang sáng, nên trường `ink` mới là bắt buộc chứ không phải tuỳ chọn.
     *
     * Giá: mô phỏng headless 40 ván cho thu nhập một ván trung vị 79 coin (người
     * chơi giỏi) và 13 coin (người chơi vụng); ván đầu đời luôn là kỷ lục nên được
     * cộng thêm 30 (L7_COIN_BEST_BONUS).
     *
     * Bậc đầu để 45 chứ không phải 80: nguyên tắc đang dùng ở các game khác là món
     * RẺ NHẤT phải thấp hơn thu nhập MỘT ván của NGƯỜI MỚI, mà người mới thì rơi vào
     * nhánh vụng chứ không phải nhánh giỏi — 13 + 30 = 43. Để 80 nghĩa là phải đánh
     * giỏi ngay ván đầu mới mua nổi, tức là đa số người mới vào sảnh vẫn thấy cả bảng
     * xám ngắt, đúng cái phải tránh. Để 45 thì ván đầu tiên gần như chạm tới, và cộng
     * thêm điểm danh ngày 1 là mua được ngay trong phiên đầu.
     */
    var L7_SKINS = [
        { id: 'paper', name: 'PAPER', cost: 0,
          bg: [240, 240, 240], cell: [229, 229, 229], line: [216, 216, 216],
          hud: [138, 138, 138], ink: [26, 26, 26] },
        { id: 'linen', name: 'LINEN', cost: 45,
          bg: [244, 241, 234], cell: [232, 226, 212], line: [219, 211, 193],
          hud: [138, 129, 114], ink: [42, 38, 32] },
        { id: 'mint',  name: 'MINT',  cost: 160,
          bg: [236, 244, 240], cell: [218, 233, 226], line: [198, 220, 209],
          hud: [123, 151, 139], ink: [18, 51, 42] },
        { id: 'slate', name: 'SLATE', cost: 380,
          bg: [16, 16, 16],    cell: [37, 37, 37],    line: [56, 56, 56],
          hud: [154, 154, 154], ink: [240, 240, 240] }
    ];

    var L7_DEFAULT_SKIN = 'paper';

    // Bảy mốc điểm danh. Cùng thang với Brick Quest để người chơi nhảy qua lại
    // giữa các game casual không thấy game này keo hơn hay hào phóng hơn game kia.
    // Ngày 7 gấp gần chín lần ngày 1 vì đó là lý do duy nhất để quay lại đủ tuần.
    var L7_DAILY_REWARDS = [40, 70, 100, 140, 180, 230, 350];

    /**
     * Nhiệm vụ ngày — mượn CẤU TRÚC của Brick Quest (ba việc, đổi mới mỗi ngày,
     * phải tự bấm nhận), nhưng nội dung phải là nội dung của game này.
     *
     * Vì sao không bê nguyên pool của Brick Quest: ở đó nhiệm vụ đếm gạch/lượt/vật
     * phẩm — game này không có khái niệm nào trong ba cái đó. Sáu loại dưới đây là
     * sáu con số mà Lines7GameLayer thật sự đếm được mà không phải thêm biến mới.
     *
     * Mức chỉ tiêu bám vào cùng bộ mô phỏng 40 ván đã dùng cho giá booster:
     *   - người chơi vụng: trung vị 4 lần ăn, ~19 nước đi, điểm 160, combo cao nhất 1
     *   - người chơi giỏi: trung vị 61 lần ăn, ~120 nước đi, điểm 6.170, combo 4
     * Nên chỉ tiêu đặt ở khoảng GIỮA hai mức và CỘNG DỒN QUA NHIỀU VÁN (mode 'add')
     * với bốn loại đếm được tích luỹ. Hai loại còn lại ('combo', 'score') là thành
     * tích trong MỘT ván nên phải là mode 'max' — cộng dồn combo qua nhiều ván thì
     * con số mất hết ý nghĩa.
     *
     * Thưởng 40-65 coin, tức ba việc/ngày ra khoảng 150 coin — xấp xỉ hai ván ra
     * hồn. Cố ý đặt dưới mức điểm danh ngày 7 (350) để điểm danh vẫn là lý do mạnh
     * nhất để quay lại, còn nhiệm vụ là lý do để CHƠI chứ không phải để mở app rồi
     * tắt.
     */
    var L7_MISSION_POOL = [
        { type: 'line',  label: 'CLEAR %T LINES',      target: [10, 18],   reward: 55, mode: 'add' },
        { type: 'tile',  label: 'REMOVE %T TILES',     target: [50, 90],   reward: 55, mode: 'add' },
        { type: 'move',  label: 'MAKE %T MOVES',       target: [50, 90],   reward: 45, mode: 'add' },
        { type: 'play',  label: 'PLAY %T ROUNDS',      target: [3, 5],     reward: 40, mode: 'add' },
        { type: 'combo', label: 'REACH A %Tx COMBO',   target: [3, 5],     reward: 60, mode: 'max' },
        { type: 'score', label: 'SCORE %T IN A ROUND', target: [500, 900], reward: 65, mode: 'max' }
    ];
    var L7_MISSION_COUNT = 3;

    var KEY     = 'l7_profile';
    var RUN_KEY = 'l7_run';
    var _p = null;

    function _norm(raw) {
        var p = raw || {};
        if (typeof p.coins !== 'number') p.coins = 0;
        if (!p.skins || typeof p.skins !== 'object') p.skins = { owned: [], sel: '' };
        if (!p.skins.owned || !p.skins.owned.length) p.skins.owned = [];
        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        if (!p.mis || typeof p.mis !== 'object') p.mis = { day: '', list: [] };

        /**
         * DỌN HỒ SƠ CŨ. Máy nào đã chạy bản tối sẽ có sel='midnight' và
         * owned=['midnight'] — bốn id đó nay không còn tồn tại. Không dọn thì
         * skinDef() rơi về phần tử 0 ('paper') trong khi owns('paper') trả false,
         * và người chơi kẹt ở một skin không chọn lại được.
         *
         * Bỏ id lạ, và LUÔN ĐẢM BẢO sở hữu skin mặc định. Coin đã tiêu cho skin cũ
         * coi như mất — chấp nhận, vì bản tối chưa từng được phát hành thật.
         */
        var clean = [], i, j, ok;
        for (i = 0; i < p.skins.owned.length; i++) {
            ok = false;
            for (j = 0; j < L7_SKINS.length; j++) if (L7_SKINS[j].id === p.skins.owned[i]) ok = true;
            if (ok && clean.indexOf(p.skins.owned[i]) < 0) clean.push(p.skins.owned[i]);
        }
        if (clean.indexOf(L7_DEFAULT_SKIN) < 0) clean.push(L7_DEFAULT_SKIN);
        p.skins.owned = clean;
        if (clean.indexOf(p.skins.sel) < 0) p.skins.sel = L7_DEFAULT_SKIN;

        return p;
    }
    /**
     * CHEAT VÍ ĐẦY — và phần dọn dẹp khi tắt. Xem khối L7_CHEAT ở đầu Lines7Defs.js
     * để biết vì sao công tắc nằm ở đó chứ không ở đây.
     *
     * Hai nhánh, và nhánh THỨ HAI mới là nhánh dễ quên:
     *
     *   bật  → nhồi ví lên L7_CHEAT.coins, đóng dấu `cheat = 1`, KHÔNG _save().
     *          Không lưu là cố ý (đúng lối STK_CHEAT/BQ_CHEAT): tiền cheat chỉ sống
     *          trong phiên đang chạy, tắt app là hết. Nhưng đóng dấu thì buộc phải
     *          lưu — nếu không thì nhánh tắt chẳng có gì để nhận ra, nên dấu được
     *          lưu bằng chính _save() ở nhánh dưới... không được, lúc bật thì không
     *          ai gọi _save() cả. Vậy dấu phải lưu NGAY tại đây, và đó là lần ghi
     *          đĩa DUY NHẤT của nhánh bật: ghi mỗi con dấu, ví thì không.
     *          Hệ quả có chủ ý: ví trên đĩa vẫn là ví thật, chỉ ví trong RAM là
     *          ví cheat. addCoins/spend về sau có _save() thì mới đè ví cheat xuống
     *          đĩa — chấp nhận, vì nhánh tắt bên dưới dọn được đúng trường hợp đó.
     *
     *   tắt  → thấy dấu `cheat` nghĩa là máy này đã từng chạy bản test. Ví về 0,
     *          xoá dấu, lưu. Đây là chỗ học của TEST_NOTIF_MINUTES trong
     *          RetentionScheduler.java: công tắc về 0 thì nó gọi cancelUniqueWork
     *          để HUỶ lịch bản test đã đặt, chứ không chỉ thôi đặt lịch mới. Cùng
     *          một lý do: bản release cài đè lên bản test (không gỡ app) thì
     *          localStorage còn nguyên, và một cái ví 99999 xu sót lại trông y hệt
     *          như release vẫn đang cheat.
     *
     * Ví về 0 chứ không trừ phần chênh: xu cheat đã cộng vào cùng một con số với xu
     * chơi thật, không tách lại được. Về 0 là cách duy nhất chắc chắn sạch — và hồ
     * sơ dính dấu này thì đằng nào cũng là hồ sơ của máy test.
     */
    function _cheat(p) {
        if (typeof L7_CHEAT === 'undefined') return;

        if (L7_CHEAT.on) {
            if (p.coins < L7_CHEAT.coins) p.coins = L7_CHEAT.coins;
            if (p.cheat !== 1) { p.cheat = 1; _save(); }
            return;
        }

        if (p.cheat) {
            cc.log('L7: cheat da tat -> don vi test');
            p.coins = 0;
            delete p.cheat;
            _save();
        }
    }

    function _load() {
        if (_p) return _p;
        var raw = null;
        try { var s = cc.sys.localStorage.getItem(KEY); if (s) raw = JSON.parse(s); }
        catch (ex) {}
        _p = _norm(raw);
        _cheat(_p);   // sau khi _p đã gán: _cheat có thể gọi _save(), mà _save() đọc _p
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

    /** Chỉ tiêu bốc trong khoảng [lo, hi], làm tròn về bội 5 cho số đọc ra tử tế. */
    function _rollTarget(def) {
        var lo = def.target[0], hi = def.target[1];
        var v = lo + Math.floor(Math.random() * (hi - lo + 1));
        if (v >= 20) v = Math.round(v / 5) * 5;
        if (v >= 200) v = Math.round(v / 50) * 50;
        return v;
    }

    return {
        SKINS: L7_SKINS,

        coins: function () { return _load().coins; },
        addCoins: function (n) { if (n > 0) { _load().coins += Math.round(n); _save(); } },
        spend: function (n) { var p = _load(); if (p.coins < n) return false; p.coins -= n; _save(); return true; },

        /** Quy một ván ra coin. Công thức nằm ở Lines7Defs để mô phỏng headless dùng chung. */
        runCoins: function (score, isBest) { return l7RunCoins(score, isBest); },

        skinDef: function (id) {
            for (var i = 0; i < L7_SKINS.length; i++) if (L7_SKINS[i].id === id) return L7_SKINS[i];
            return L7_SKINS[0];
        },
        owns: function (id) {
            var o = _load().skins.owned;
            for (var i = 0; i < o.length; i++) if (o[i] === id) return true;
            return false;
        },
        selected: function () { return _load().skins.sel; },
        /** Bảng màu đang chọn — GameLayer và Lobby đều vẽ nền theo cái này. */
        theme: function () { return this.skinDef(this.selected()); },
        buySkin: function (id) {
            if (this.owns(id)) return false;
            var def = this.skinDef(id);
            if (!this.spend(def.cost)) return false;
            _load().skins.owned.push(id); _save(); return true;
        },
        selectSkin: function (id) { if (!this.owns(id)) return false; _load().skins.sel = id; _save(); return true; },

        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % L7_DAILY_REWARDS.length)
                               : ((streak - 1 + L7_DAILY_REWARDS.length) % L7_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1, reward: L7_DAILY_REWARDS[idx] };
        },
        dailyRewards: function () { return L7_DAILY_REWARDS; },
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

        // ── Nhiệm vụ ngày ───────────────────────────────────────────────
        /**
         * Bốc lại ba việc nếu đã sang ngày mới. Gọi được vô tư ở bất cứ đâu — nó tự
         * biết hôm nay đã bốc chưa.
         *
         * Ba việc bốc KHÁC LOẠI nhau. Nếu để trùng loại thì một nước đi có thể tích
         * cho hai ô cùng lúc và bảng nhiệm vụ trông như bị lỗi.
         */
        ensureMissions: function () {
            var p = _load(), today = _today();
            if (p.mis.day === today && p.mis.list.length === L7_MISSION_COUNT) return;

            var pool = L7_MISSION_POOL.slice(0), list = [], k, def;
            while (list.length < L7_MISSION_COUNT && pool.length) {
                k = Math.floor(Math.random() * pool.length);
                def = pool.splice(k, 1)[0];
                list.push({ type: def.type, target: _rollTarget(def), prog: 0, done: false });
            }
            p.mis.day = today;
            p.mis.list = list;
            _save();
        },

        /** Định nghĩa gốc của một loại việc — chỗ vẽ cần `label` và `reward`. */
        missionDef: function (type) {
            for (var i = 0; i < L7_MISSION_POOL.length; i++)
                if (L7_MISSION_POOL[i].type === type) return L7_MISSION_POOL[i];
            return null;
        },

        /** Ba việc hôm nay, mỗi phần tử đã ghép sẵn label/reward để chỗ vẽ khỏi tra lại. */
        missions: function () {
            this.ensureMissions();
            var out = [], list = _load().mis.list, i, def;
            for (i = 0; i < list.length; i++) {
                def = this.missionDef(list[i].type);
                if (!def) continue;
                out.push({
                    type:   list[i].type,
                    target: list[i].target,
                    prog:   list[i].prog,
                    done:   list[i].done,
                    reward: def.reward,
                    label:  def.label.replace('%T', String(list[i].target))
                });
            }
            return out;
        },

        /**
         * Ghi tiến độ. `mode` lấy theo định nghĩa của loại việc chứ không do chỗ gọi
         * quyết: 'add' cộng dồn, 'max' chỉ nhận nếu cao hơn cái đang có.
         *
         * CỐ Ý KHÔNG TỰ TRẢ THƯỞNG khi đủ chỉ tiêu. Người chơi phải vào sảnh bấm
         * nhận — giống hệt Brick Quest. Trả tự động thì coin rơi vào ví giữa lúc
         * đang chơi, không ai nhìn thấy, và cả hệ nhiệm vụ thành vô hình.
         */
        missionProgress: function (type, amount) {
            if (!(amount > 0)) return;
            this.ensureMissions();
            var p = _load(), list = p.mis.list, dirty = false, i, def;
            for (i = 0; i < list.length; i++) {
                if (list[i].type !== type || list[i].done) continue;
                def = this.missionDef(type);
                if (!def) continue;
                if (def.mode === 'max') { if (amount > list[i].prog) { list[i].prog = amount; dirty = true; } }
                else                    { list[i].prog += amount; dirty = true; }
                if (list[i].prog > list[i].target) list[i].prog = list[i].target;
            }
            if (dirty) _save();
        },

        /** Nhận thưởng việc thứ `index`. Trả 0 nếu chưa đủ hoặc đã nhận rồi. */
        claimMission: function (index, doubled) {
            this.ensureMissions();
            var p = _load(), m = p.mis.list[index];
            if (!m || m.done || m.prog < m.target) return 0;
            var def = this.missionDef(m.type);
            if (!def) return 0;
            var reward = def.reward * (doubled ? 2 : 1);
            m.done = true;
            p.coins += reward; _save();
            return reward;
        },

        /** Có ít nhất một việc bấm nhận được — sảnh chấm đỏ lên ô Daily nhờ cái này. */
        missionReady: function () {
            var ms = this.missions();
            for (var i = 0; i < ms.length; i++) if (!ms[i].done && ms[i].prog >= ms[i].target) return true;
            return false;
        },

        // ── Ván đang chơi dở ────────────────────────────────────────────
        /**
         * Ghi/đọc ván dở cho ô "Resume Game" ở sảnh (IMG_0141).
         *
         * Lưu thẳng mảng bàn cờ 49 số. Nghe thô nhưng chuỗi JSON ra khoảng 150 byte,
         * và mọi cách nén lại (chuỗi hoá base-6, bitmask) đều đổi lấy một chỗ dễ sai
         * khi sau này L7_NCOLORS đổi. Không đáng.
         *
         * `ver` để nếu mai này đổi cấu trúc thì ván cũ bị bỏ qua chứ không dựng lại
         * sai — bàn cờ dựng sai còn tệ hơn mất ván.
         */
        saveRun: function (st) {
            try {
                st.ver = 1;
                cc.sys.localStorage.setItem(RUN_KEY, JSON.stringify(st));
            } catch (ex) {}
        },
        loadRun: function () {
            try {
                var s = cc.sys.localStorage.getItem(RUN_KEY);
                if (!s) return null;
                var st = JSON.parse(s);
                if (!st || st.ver !== 1 || !st.board || st.board.length !== L7_CELLS) return null;
                return st;
            } catch (ex) { return null; }
        },
        clearRun: function () { try { cc.sys.localStorage.removeItem(RUN_KEY); } catch (ex) {} },
        hasRun: function () { return !!this.loadRun(); }
    };
})();
