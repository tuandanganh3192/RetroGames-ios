/**
 * BlockBlastProfile.js
 * Kho dữ liệu BỀN của Block Rush: ví coin, skin khối, điểm danh, nhiệm vụ ngày.
 *
 * Cùng khuôn với BQProfile/GWProfile, nhưng có một khác biệt cố ý: ở đây coin
 * mua được cả SKIN (chỉ trang trí) lẫn BOOSTER (ảnh hưởng ván chơi). Galaxy
 * Wing bán nâng cấp, Brick Quest/Two Cars chỉ bán skin — Block Rush nằm giữa,
 * và lý do là bản gốc có sẵn ba booster (bằng chứng: các thư mục Trait
 * 'refreshBlock*', 'propHammer*', 'revokeStep*'), bỏ hẳn đi thì mất một phần
 * thể loại. Bù lại booster ở đây là HÀNG TIÊU HAO mua từng lượt, không phải
 * chỉ số vĩnh viễn: không có đường nào để người chơi mua thành mạnh hơn hẳn.
 *
 * Khoá lưu riêng 'bb_profile'. BB_BEST_KEY/BB_CAREER_KEY là hai khoá KHÁC do
 * GameLayer ghi — cùng lý do như Brick Quest: GameLayer ghi đè cả cục career
 * mỗi ván, chung khoá với ví là mất coin.
 */

var BBProfile = (function () {

    // ── Skin: đổi CẢ CĂN PHÒNG, không chỉ đổi viên đá ───────────────────
    //
    // Bộ cũ (CLASSIC/GEMS/DIAMOND/STAR) chỉ khác nhau ở viên đá ~20 px dán giữa
    // khối. Đứng trong sảnh xem trước thì bốn ô gần như y hệt nhau, mà bỏ 480
    // coin ra rồi vào ván chơi cũng không thấy đổi gì — tiền tiêu mà màn hình
    // không đổi thì lần sau không ai tiêu nữa. Nên mỗi skin bây giờ mang theo
    // tông NỀN TRANG, tông TẤM BÀN CỜ và viên đá; đổi skin là đổi hẳn không khí.
    // Tên đặt theo thứ NHÌN THẤY (AURORA, SUNSET…) chứ không phải "color 1,
    // color 2" — anh đã phản ánh đúng lỗi đặt tên đó bên Brick Quest.
    //
    // Skin vẫn KHÔNG đụng vào màu khối: màu là thông tin thị giác duy nhất tách
    // các mảnh đã đặt ra khỏi nhau, bôi hết thành một tông là làm bàn cờ khó
    // đọc. Sáu viên đá lấy từ art gốc 'textures/skin/block/skinGems10x'.
    //
    //   gem = 0      -> không gắn gì
    //   gem = -1     -> mỗi màu khối một viên khác nhau (viên = (màu-1) % 6)
    //   gem = 1..6   -> ghim đúng một viên cho mọi khối
    //
    // bg/deep là hai đầu dải nền trang. plate là màu TÔ tấm bàn cờ, mà tô trong
    // JSB là phép NHÂN nên chỉ tối đi được chứ không sáng lên: tấm gốc vốn xanh
    // đen (24,30,59), mọi giá trị ở đây là kéo nó lệch hệ màu, [255,255,255] là
    // để nguyên. Để mảng số chứ không cc.color vì file này cũng phải chạy được
    // dưới node (bộ mô phỏng cân bằng) — node không có cc.
    //
    // Giá: một ván "người chơi thường" ra ~76 coin (xem BB_COIN_PER_POINT), ván
    // ĐẦU luôn là kỷ lục nên còn +40. Bậc đầu 90 vừa tầm ngay sau ván đầu — vào
    // sảnh mà cả bảng đều xám thì sảnh trông như chỗ chưa dùng được. Bậc cuối
    // 700 là đích của người chơi vài buổi, không phải bức tường.
    var BB_SKINS = [
        // CLASSIC không gõ lại con số nào: nó LÀ tông mặc định của game, và tông
        // đó ở BB_PALETTE (Defs nạp trước file này — xem thứ tự trong
        // cdn-parts.json). Chép lại ở đây là dựng sẵn chỗ để hai bên lệch nhau
        // sau lần chỉnh tông tiếp theo.
        { id: 'classic',  name: 'CLASSIC',  cost: 0,   gem: 0,
          bg: BB_PALETTE.bg, deep: BB_PALETTE.deep, plate: BB_PALETTE.plate },
        { id: 'aurora',   name: 'AURORA',   cost: 90,  gem: -1,
          bg: [ 28, 116, 130], deep: [ 16,  72,  88], plate: [140, 235, 230] },
        { id: 'sunset',   name: 'SUNSET',   cost: 220, gem: 3,
          bg: [148,  70, 118], deep: [ 88,  38,  86], plate: [255, 175, 185] },
        { id: 'forest',   name: 'FOREST',   cost: 400, gem: 2,
          bg: [ 44, 116,  76], deep: [ 26,  74,  52], plate: [165, 235, 175] },
        { id: 'midnight', name: 'MIDNIGHT', cost: 700, gem: 5,
          bg: [ 38,  40,  74], deep: [ 16,  18,  38], plate: [125, 135, 195] }
    ];

    // ── Điểm danh (chu kỳ 7 ngày) ───────────────────────────────────────
    // Giữ đúng thang của Brick Quest. Ba game casual nằm cạnh nhau trong cùng
    // một danh sách; thang thưởng lệch nhau là người chơi so bì ngay.
    var BB_DAILY_REWARDS = [40, 70, 100, 140, 180, 230, 350];

    // ── Nhiệm vụ hàng ngày ──────────────────────────────────────────────
    //
    // Mốc lấy từ mô phỏng chứ không bịa (300 ván, AI "người chơi thường"):
    // trung vị 47 lượt / 381 điểm / 17 hàng một ván, p75 là 73 lượt / 624 điểm
    // / 29 hàng. Nhiệm vụ đặt quanh p50-p75 của MỘT ván, hoặc cộng dồn 2-3 ván.
    // Nguyên tắc: nhiệm vụ ngày phải xong được trong một buổi chơi bình thường,
    // nếu không thì nó chỉ là một dòng chữ xám nằm đó.
    var BB_MISSION_POOL = [
        { type: 'score', label: 'SCORE %T IN ONE RUN', target: [400, 700],  reward: 55, mode: 'max' },
        { type: 'lines', label: 'CLEAR %T LINES',      target: [30, 55],    reward: 50, mode: 'add' },
        { type: 'multi', label: 'CLEAR %T LINES AT ONCE', target: [2, 3],   reward: 65, mode: 'max' },
        { type: 'streak', label: 'REACH A %T TURN STREAK', target: [3, 5],  reward: 60, mode: 'max' },
        { type: 'place', label: 'PLACE %T PIECES',     target: [70, 130],   reward: 45, mode: 'add' },
        { type: 'play',  label: 'PLAY %T RUNS',        target: [3, 5],      reward: 40, mode: 'add' }
    ];
    var BB_MISSION_COUNT = 3;

    var KEY = 'bb_profile';
    var _p = null;

    // ── Ván đang dở (nút RESUME ở sảnh) ─────────────────────────────────
    //
    // Khoá RIÊNG, không nhét vào 'bb_profile'. Hai lý do: ví coin được đọc/ghi ở
    // rất nhiều chỗ và mỗi lần ghi là ghi lại CẢ cục JSON — kéo theo cả bàn cờ 64
    // ô là phí; và nếu bản lưu ván có gì hỏng thì xoá riêng nó được, không phải
    // đụng tới coin/skin của người chơi.
    //
    // RUN_VER đóng dấu định dạng. Bản cập nhật sau này có thể đổi số hàng, đổi
    // bảng mảnh, đổi cách sinh đợt; nạp một bản lưu cũ vào luật mới thì hoặc là
    // bàn cờ méo, hoặc là chỉ số mảnh trỏ ra ngoài bảng và game chết ngay giữa
    // ván. Đọc thấy ver lạ thì VỨT, coi như không có ván dở — mất một ván dở là
    // phiền, mở lên thấy game đứng hình là mất người chơi.
    var RUN_KEY = 'bb_run';
    var RUN_VER = 1;

    function _randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

    function _norm(raw) {
        var p = raw || {};
        if (typeof p.coins !== 'number') p.coins = 0;
        // Cheat test: nạp ví để soi được đường mua/chọn skin trên máy thật.
        // PHẢI về 0 trước khi publish (xem BB_CHEAT_COINS bên dưới file Defs).
        if (typeof BB_CHEAT_COINS === 'number' && BB_CHEAT_COINS > 0) {
            p.coins = BB_CHEAT_COINS;
        }
        if (!p.skins || typeof p.skins !== 'object') p.skins = { owned: ['classic'], sel: 'classic' };
        if (!p.skins.owned || !p.skins.owned.length) p.skins.owned = ['classic'];
        if (!p.skins.sel) p.skins.sel = 'classic';
        // Di trú bộ skin cũ (gems/diamond/star) sang bộ theme mới. Thiếu bước
        // này thì máy đang cài bản cũ vào sảnh là kẹt ở một id đã chết:
        // skinDef() rơi về 'classic' còn owns() vẫn báo chưa mua, nên ô nào
        // cũng xám mà bấm SELECT không ăn.
        var MOVED = { gems: 'aurora', diamond: 'sunset', star: 'forest' };
        var owned = [], seen = {};
        for (var s = 0; s < p.skins.owned.length; s++) {
            var oid = MOVED[p.skins.owned[s]] || p.skins.owned[s];
            var known = false;
            for (var k = 0; k < BB_SKINS.length; k++) if (BB_SKINS[k].id === oid) known = true;
            if (known && !seen[oid]) { seen[oid] = 1; owned.push(oid); }
        }
        if (owned.indexOf('classic') < 0) owned.unshift('classic');
        p.skins.owned = owned;
        p.skins.sel = MOVED[p.skins.sel] || p.skins.sel;
        if (owned.indexOf(p.skins.sel) < 0) p.skins.sel = 'classic';
        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        // Cheat test: mở lại điểm danh để soi lượt xu bay bao nhiêu lần cũng được.
        // Đi theo BB_CHEAT_SETUP chứ không theo ví: xoá dấu điểm danh mỗi lần nạp
        // hồ sơ là ngày nào cũng thấy "nhận thưởng", tức là không còn thử được
        // đúng cái luồng một-ngày-một-lần.
        if (typeof BB_CHEAT_SETUP !== 'undefined' && BB_CHEAT_SETUP) p.daily.last = '';
        if (!p.missions || typeof p.missions !== 'object') p.missions = { date: '', items: [] };
        // Kho booster: mua ở sảnh HOẶC ngay trong ván, tiêu dần từng lượt dùng.
        if (!p.props || typeof p.props !== 'object') p.props = {};
        for (var i = 0; i < BB_BOOSTERS.length; i++) {
            var id = BB_BOOSTERS[i].id;
            if (typeof p.props[id] !== 'number') p.props[id] = 0;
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
        SKINS: BB_SKINS,

        // ── ví ───────────────────────────────────────────────────────────
        coins: function () { return _load().coins; },
        addCoins: function (n) { if (n > 0) { _load().coins += Math.round(n); _save(); } },
        spend: function (n) {
            var p = _load();
            if (p.coins < n) return false;
            p.coins -= n; _save(); return true;
        },
        runCoins: function (score, isBest) { return bbRunCoins(score, isBest); },

        // ── skin ─────────────────────────────────────────────────────────
        skinDef: function (id) {
            for (var i = 0; i < BB_SKINS.length; i++) if (BB_SKINS[i].id === id) return BB_SKINS[i];
            return BB_SKINS[0];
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
        /** 0 = không gắn đá, -1 = đá theo màu khối, 1..6 = ghim một viên. */
        selectedGem: function () { return this.skinDef(this.selected()).gem; },

        // ── booster ──────────────────────────────────────────────────────
        propCount: function (id) { return _load().props[id] || 0; },
        /** Mua một lượt dùng. Trả false nếu không đủ coin. */
        buyProp: function (id) {
            var def = bbBoosterDef(id);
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

        // ── điểm danh ────────────────────────────────────────────────────
        dailyStatus: function () {
            var p = _load(), today = _today();
            var gap = _daysBetween(p.daily.last, today);
            var streak = (gap === 0 || gap === 1) ? p.daily.streak : 0;
            var canClaim = (gap !== 0);
            var idx = canClaim ? (streak % BB_DAILY_REWARDS.length)
                               : ((streak - 1 + BB_DAILY_REWARDS.length) % BB_DAILY_REWARDS.length);
            return { canClaim: canClaim, streak: streak, day: idx + 1, reward: BB_DAILY_REWARDS[idx] };
        },
        dailyRewards: function () { return BB_DAILY_REWARDS; },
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

        // ── ván đang dở ──────────────────────────────────────────────────

        /**
         * Cất ván đang chơi. `st` do GameLayer dựng; ở đây chỉ đóng dấu ver và
         * ghi xuống. Không tự đoán trường nào cần — bên nào tạo ra trạng thái
         * thì bên đó biết đủ, chép tri thức đó sang hai file là dựng sẵn chỗ để
         * quên đồng bộ.
         */
        saveRun: function (st) {
            if (!st) return;
            st.ver = RUN_VER;
            try { cc.sys.localStorage.setItem(RUN_KEY, JSON.stringify(st)); } catch (ex) {}
        },

        /**
         * Đọc ván dở, hoặc null nếu không có / không dùng được.
         *
         * Kiểm THẬT chứ không chỉ kiểm ver: bản lưu có thể sinh ra từ một máy
         * đang chạy bản cũ, hoặc từ localStorage bị cắt giữa chừng. Bàn cờ sai
         * độ dài, đợt mảnh thiếu, chỉ số mảnh trỏ ra ngoài bảng — mỗi cái đều
         * làm ván chơi chết ngay khi dựng, mà lúc đó người chơi chỉ thấy "bấm
         * RESUME thì đứng hình". Thà báo không có ván dở.
         */
        loadRun: function () {
            var st = null;
            try {
                var s = cc.sys.localStorage.getItem(RUN_KEY);
                if (s) st = JSON.parse(s);
            } catch (ex) { return null; }
            if (!st || st.ver !== RUN_VER) return null;
            if (!st.grid || st.grid.length !== BB_CELLS) return null;
            if (!st.wave || st.wave.length !== BB_WAVE) return null;
            if (!st.used || st.used.length !== BB_WAVE) return null;
            if (!st.color || st.color.length !== BB_WAVE) return null;
            for (var i = 0; i < BB_WAVE; i++) {
                if (typeof st.wave[i] !== 'number' || !BB_PIECES[st.wave[i]]) return null;
            }
            // Ván chưa đặt được ô nào thì coi như chưa có ván: mời người chơi
            // "chơi tiếp" một bàn trống 0 điểm là một cái nút vô nghĩa.
            if (!(st.score > 0) && !(st.placed > 0)) return null;
            return st;
        },

        clearRun: function () {
            try { cc.sys.localStorage.removeItem(RUN_KEY); } catch (ex) {}
        },

        hasRun: function () { return this.loadRun() !== null; },

        // ── nhiệm vụ ─────────────────────────────────────────────────────
        /** Bốc 3 nhiệm vụ khác loại cho hôm nay nếu ngày đã đổi. Gọi khi mở sảnh. */
        ensureMissions: function () {
            var p = _load(), today = _today();

            // Cheat test đi kèm BB_CHEAT_SETUP: bơm cả ba nhiệm vụ về trạng thái
            // "xong, chưa nhận" mỗi lần mở sảnh. Không có nhánh này thì muốn soi
            // đường xu bay về ví phải cày đủ 30-55 hàng hoặc 3-5 ván THẬT — quá
            // tốn để thử một hoạt ảnh dài 0,4 giây. Tắt cùng lúc với BB_CHEAT_SETUP.
            if (typeof BB_CHEAT_SETUP !== 'undefined' && BB_CHEAT_SETUP &&
                p.missions.items.length) {
                for (var c = 0; c < p.missions.items.length; c++) {
                    p.missions.items[c].prog = p.missions.items[c].target;
                    p.missions.items[c].claimed = false;
                }
                _save();
            }

            if (p.missions.date === today && p.missions.items.length) return;

            var pool = BB_MISSION_POOL.slice(), items = [];
            for (var n = 0; n < BB_MISSION_COUNT && pool.length; n++) {
                var m = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
                var target = _randInt(m.target[0], m.target[1]);
                // Điểm làm tròn về bội 50: "SCORE 437" đọc như một con số bịa,
                // "SCORE 450" đọc như một cái mốc.
                if (m.type === 'score') target = Math.round(target / 50) * 50;
                items.push({ type: m.type, label: m.label.replace('%T', target),
                             target: target, prog: 0, claimed: false });
            }
            p.missions = { date: today, items: items };
            _save();
        },
        missions: function () { this.ensureMissions(); return _load().missions.items; },

        /**
         * Ghi tiến độ. mode 'add' cộng dồn, 'max' lấy lớn nhất (điểm/chuỗi/nổ
         * nhiều hàng một lúc là thành tích của MỘT ván, cộng dồn thì vô nghĩa).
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
            for (var i = 0; i < BB_MISSION_POOL.length; i++) {
                if (BB_MISSION_POOL[i].type === type) return BB_MISSION_POOL[i].reward;
            }
            return 50;
        },
        /** Kiểu ghi tiến độ của một type — GameLayer khỏi phải nhớ. */
        missionMode: function (type) {
            for (var i = 0; i < BB_MISSION_POOL.length; i++) {
                if (BB_MISSION_POOL[i].type === type) return BB_MISSION_POOL[i].mode;
            }
            return 'add';
        }
    };
})();
