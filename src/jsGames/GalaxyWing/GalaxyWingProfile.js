/**
 * GalaxyWingProfile.js
 * Kho dữ liệu BỀN của Galaxy Wing: ví coin, nâng cấp vĩnh viễn, điểm danh, nhiệm vụ.
 *
 * Vì sao tách riêng khỏi GameLayer/Lobby:
 *  • Đây là thứ ĐỌC/GHI localStorage. Gom một chỗ thì chỉ một nơi biết khoá lưu
 *    trông ra sao, một nơi lo dữ liệu hỏng, và cả Lobby lẫn GameLayer chỉ gọi hàm
 *    chứ không tự nắn JSON.
 *  • Toàn bộ CÂN BẰNG KINH TẾ (giá nâng cấp, thưởng điểm danh, mục tiêu nhiệm vụ)
 *    nằm đúng một file — chỉnh số đẩy qua CDN chỉ tốn blob này.
 *
 * Không đụng cc.* trừ cc.sys.localStorage, giống GameLayer._loadCareer.
 *
 * Một khoá lưu duy nhất: GW_CAREER_KEY ('gw_career'). Bản cũ chỉ có {best,stage,wins};
 * ở đây bọc thêm coin/up/daily/missions và điền mặc định cho trường thiếu, nên máy
 * đã chơi bản trước không mất thành tích. Game chưa có người dùng thật nên không cần
 * di trú cầu kỳ, nhưng _norm() vẫn làm để chắc.
 */

var GWProfile = (function () {

    // ── Cân bằng nâng cấp vĩnh viễn ─────────────────────────────────────
    // Mỗi nhánh: nhãn hiện ở màn trang bị, số cấp, và mảng GIÁ theo từng cấp.
    // Độ dài mảng cost = số cấp tối đa. Hiệu ứng của từng cấp giải ở các hàm
    // startTier/maxHp/... phía dưới, KHÔNG rải số vào đây.
    //
    //   hp     — cộng máu gốc, cho sống lâu hơn ở màn sau
    //   gun    — bậc súng KHỞI ĐẦU cao hơn, bớt cày lại từ X mỗi ván
    //   fire   — bắn nhanh hơn một chút ở mọi bậc
    //   drone  — vào ván đã có sẵn drone kèm
    //   lives  — thêm mạng khởi đầu
    //   ult    — chiêu phi công hồi nhanh hơn
    //   magnet — hút xu và vật phẩm từ xa
    //
    // GIÁ BẬC 1 PHẢI RẺ HƠN THU NHẬP MỘT VÁN. Bảng cũ mở màn ở 150 trong khi một
    // ván đầu tiên chỉ ra khoảng 110 coin (xem ba hằng số GW_COIN_* ngay dưới:
    // ~10 coin nhặt + 10 qua màn 1 + 25 hạ boss 1, người mới hiếm khi đi xa hơn).
    // Nghĩa là chơi xong ván đầu, vào màn trang bị thì KHÔNG mua nổi thứ gì —
    // người chơi đọc màn đó thành "chưa tới lượt mình", và vòng lặp
    // chơi → mua → mạnh hơn → chơi tiếp không khép lại ở đúng lúc nó cần khép
    // nhất. Giờ HULL bậc 1 giá 80: hết ván đầu là mua được ngay một thứ.
    //
    // Trần dài hạn giữ nguyên tầm cũ (1200-2500) nên phần cày về sau không bị
    // rút ngắn — chỉ có bậc đầu được kéo xuống trong tầm với.
    //
    // ── VÌ SAO BẢNG NÀY DÀI RA (bản 200 màn) ──
    // Bảng cũ mua sạch hết 8.780 coin. Hồi game có 8 màn thì đó là đích xa; từ
    // khi có 200 màn thì chỉ riêng thưởng qua màn (stage * 10) của một lượt đi
    // tới màn 60 đã là ~18.000 coin. Nghĩa là chưa đi hết một phần ba bản đồ,
    // người chơi đã mua hết mọi thứ và từ đó coin rơi trên màn thành RÁC: nhặt
    // không để làm gì, nhiệm vụ thưởng coin thành vô nghĩa, mà cái nút "x2 coin"
    // sau mỗi màn — cửa quảng cáo chính của game — cũng không còn ai bấm.
    //
    // Nên: kéo dài các nhánh cũ và mở thêm hai nhánh mới. Tổng ví cần để mua
    // sạch nay là ~47.000, xấp xỉ một lượt đi hết 200 màn. Hai nhánh mới chọn
    // theo tiêu chí "thấy được ngay lúc chơi mà không phải đọc số": ULT hồi
    // nhanh thì nút bấm được thường xuyên hơn, MAGNET thì xu tự bay vào mình.
    //
    // gun đứng yên ở 4 cấp vì nó cấp bậc súng KHỞI ĐẦU, mà bậc súng chỉ có 5
    // (GW_MAX_TIER = 4). Cấp thứ 5 sẽ là tiền vứt đi.
    var GW_UP = {
        hp:     { label: 'HULL',   max: 8, cost: [80, 200, 420, 750, 1200, 1900, 2800, 4000] },
        gun:    { label: 'CANNON', max: 4, cost: [120, 320, 700, 1400] },
        fire:   { label: 'RAPID',  max: 6, cost: [160, 420, 900, 1600, 2600, 4000] },
        drone:  { label: 'DRONE',  max: 2, cost: [260, 650] },
        lives:  { label: 'LIVES',  max: 4, cost: [350, 850, 1900, 3600] },
        ult:    { label: 'RECHARGE', max: 5, cost: [300, 700, 1400, 2400, 3800] },
        magnet: { label: 'MAGNET', max: 4, cost: [280, 640, 1300, 2300] }
    };
    var GW_UP_ORDER = ['hp', 'gun', 'fire', 'drone', 'lives', 'ult', 'magnet'];

    // ── Cân bằng nguồn coin trong ván ───────────────────────────────────
    // Đây là chỗ duy nhất định "một ván ra bao nhiêu coin". Nhặt coin rơi là nguồn
    // nền; qua màn và hạ boss là hai cột mốc thưởng đậm hơn để người chơi thấy
    // tiến bộ đáng kể mỗi lần đi xa thêm một màn.
    //
    // BỘ SỐ CŨ (5 / 10 / 25) đã đo lại 2026-08-31 và nó hỏng ở hai chỗ:
    //
    //   1. Cả bảng nâng cấp cộng lại là 44.300 coin, mà đi hết màn 53 một lần
    //      là đã đủ tiền mua sạch. Anh muốn "ít nhất 50-100 màn mới full được
    //      để user có động lực chơi" — 53 là chạm sàn, và đó còn là con số CHƯA
    //      tính x2 quảng cáo cuối ván; ai xem ads thì full ở quãng màn 30.
    //   2. Tệ hơn: 92% số vàng màn 1 đến từ đợt hộp quà, mà đợt đó màn nào cũng
    //      có. Chơi lại màn 1 bảy giây được 315 coin, còn bắn sạch quái cả màn
    //      được 20. Trò chơi tối ưu nhất là KHÔNG chơi tiếp.
    //
    // ── ĐO LẠI LẦN HAI, và lần này lộ ra lỗi ngược lại ──
    //
    // Bộ số 6/4/12 (đi cùng "đợt thưởng chỉ còn sau boss" của #304) đưa mốc full
    // về màn 93 — đúng khoảng anh đặt. Nhưng đo tiếp phần PHÂN BỔ thì hỏng:
    //
    //      chỉ 7% số vàng đến từ việc BẮN QUÁI. 93% là tiền phát sẵn.
    //      màn 1 cả màn được 14 vàng. Màn 4 được 35. Màn 5 (có boss) được 475.
    //
    // Tức là đã chữa "hộp quà chiếm 92%" thành "hộp quà + thưởng mốc chiếm 93%".
    // Bốn màn trong năm không trả công gì cho việc bắn, người chơi chỉ chờ tới
    // màn boss. Sai lầm cũ nằm ở chỗ vàng CHỈ chảy qua vật phẩm rơi — mà #303
    // vừa cắt nửa tỉ lệ rơi, nên nguồn nền gần như biến mất.
    //
    // Sửa bằng cách mở một nguồn thứ hai: MỖI XÁC ĐỊCH trả công thẳng, không
    // qua vật phẩm (GW_COIN_KILL). Nguồn này tự lớn theo màn vì màn sau đông
    // quái hơn, và nó thưởng đúng cái người chơi đang làm suốt cả ván.
    //
    // Bộ số chốt (đo bằng mô hình chạy đủ 200 màn, scratchpad/gw_gold4.js):
    //
    //      full nâng cấp  ->  màn 87 nếu không xem ads, màn 53 nếu ván nào cũng x2
    //      25% bảng -> màn 33     50% -> màn 53     75% -> màn 71
    //      vàng đến từ bắn quái: 56% (trước: 7%)
    //      vàng mỗi màn: màn 1 = 74, màn 4 = 154, màn 5 = 373, màn 20 = 1314
    //
    // Cả hai đầu vẫn trong khoảng 50-100 anh đặt ra, mà đường đi thì phẳng chứ
    // không còn răng cưa "bốn màn đói, một màn no".
    //
    // Vì sao STAGE_MUL và BOSS_MUL bị hạ tiếp (4->2, 12->5): tổng vàng một ván
    // phải giữ nguyên, chỗ thêm cho tiền công bắn quái phải rút ra từ tiền phát
    // sẵn. Không rút thì mốc full tụt về màn 64, dưới sàn 50 khi có x2 ads.
    var GW_COIN_PICKUP     = 6;    // mỗi viên coin nhặt được
    var GW_COIN_STAGE_MUL  = 2;    // qua màn: stage * số này
    var GW_COIN_BOSS_MUL   = 5;    // hạ boss: stage * số này

    // Tiền công mỗi xác, trả thẳng vào ví ván (không rơi ra vật phẩm để nhặt).
    // Bậc theo độ khó giết: grunt là quân nền, flag là con đáng săn nhất màn.
    // Cố ý KHÔNG nhân theo stage: quân số mỗi màn đã tự tăng rồi, nhân thêm nữa
    // là màn 100 trả gấp mấy chục lần màn 10 và mọi cân bằng phía trên vô nghĩa.
    var GW_COIN_KILL = { grunt: 1, guard: 2, elite: 4, flag: 6 };

    // ── Cân bằng điểm danh (chu kỳ 7 ngày) ──────────────────────────────
    // Chuỗi tăng dần rồi lặp lại từ đầu sau ngày 7. Xem ads thì NHÂN ĐÔI (Lobby lo
    // phần chiếu ads, ở đây chỉ nhân số).
    var GW_DAILY_REWARDS = [50, 80, 120, 160, 200, 260, 400];

    // ── Cân bằng nhiệm vụ hàng ngày ─────────────────────────────────────
    // Bốc 3 mẫu khác loại mỗi ngày. type khớp với GWProfile.missionProgress(type,n)
    // mà GameLayer gọi lúc chơi. target/reward là [min,max] để mỗi ngày hơi khác.
    var GW_MISSION_POOL = [
        { type: 'score',   label: 'SCORE %T IN ONE RUN',   target: [2500, 5000], reward: 60 },
        // boss hạ xuống [1,2] chứ không phải vì làm cho dễ: từ bản 200 màn,
        // boss chỉ ra 5 màn một lần thay vì màn nào cũng có. Giữ mốc 2-3 boss
        // nghĩa là bắt người chơi đi tới màn 15 trong MỘT ngày mới xong một
        // nhiệm vụ — nhiệm vụ hàng ngày mà không ai làm nổi thì bằng không có.
        { type: 'boss',    label: 'DEFEAT %T BOSSES',      target: [1, 2],       reward: 70 },
        { type: 'coin',    label: 'COLLECT %T COINS',      target: [50, 90],     reward: 50 },
        { type: 'stage',   label: 'REACH STAGE %T',        target: [5, 10],      reward: 60 },
        { type: 'kill',    label: 'DESTROY %T ENEMIES',    target: [80, 140],    reward: 50 },
        { type: 'play',    label: 'PLAY %T RUNS',          target: [3, 5],       reward: 40 }
    ];
    var GW_MISSION_COUNT = 3;

    // ── Thành tựu vĩnh viễn (clone AchievementSheet của Galaxiga) ────────
    // Khác nhiệm vụ hàng ngày ở đúng một điểm, và đó là điểm quan trọng: nhiệm vụ
    // RESET mỗi sáng, nên mọi thứ người chơi làm hôm qua coi như bốc hơi. Thành tựu
    // cộng dồn vĩnh viễn, nên ván nào cũng đẩy được một cái kim nào đó nhích lên —
    // kể cả ván thua từ màn 2. Đó là thứ giữ người chơi ở lại sau tuần đầu, lúc
    // điểm danh đã hết mới mẻ.
    //
    // Bốn mốc mỗi nhánh, thưa dần: mốc 1 gần như chạm được ngay ván đầu (để người
    // chơi HIỂU cơ chế qua việc nhận được thưởng chứ không qua việc đọc), mốc 4 là
    // mục tiêu dài hạn.
    //
    //   stat  — tên bộ đếm trong p.stats, riêng 'stage' đọc p.stage (màn XA NHẤT
    //           từng tới, không cộng dồn — cộng dồn số màn thì mốc "tới màn 20" mất
    //           hết ý nghĩa).
    var GW_ACHI = [
        { id: 'kills',  stat: 'kills',  title: 'EXTERMINATOR', desc: 'DESTROY %N ENEMIES',
          steps: [100, 600, 2000, 6000], rewards: [40, 100, 240, 500] },
        { id: 'bosses', stat: 'bosses', title: 'BOSS HUNTER',  desc: 'DEFEAT %N BOSSES',
          steps: [1, 6, 20, 50],         rewards: [50, 130, 300, 600] },
        { id: 'runs',   stat: 'runs',   title: 'VETERAN',      desc: 'PLAY %N RUNS',
          steps: [5, 25, 80, 200],       rewards: [30, 90, 220, 450] },
        // Mốc màn dàn theo cột mốc boss KHỔNG LỒ (20/60/120) chứ không phải số
        // tròn cho đẹp: người chơi chạm mốc đúng lúc vừa hạ một con boss to,
        // nên phần thưởng đọc như phần thưởng cho trận đó. Mốc 4 là 150/200 -
        // cố tình KHÔNG phải 200: đòi đi hết game mới có mốc cuối thì với người
        // chơi bình thường nó là mốc không tồn tại.
        { id: 'stage',  stat: 'stage',  title: 'PATHFINDER',   desc: 'REACH STAGE %N',
          steps: [5, 20, 60, 150],       rewards: [60, 200, 500, 1200] }
    ];
    var GW_ACHI_STATS = ['kills', 'bosses', 'runs'];

    var KEY = (typeof GW_CAREER_KEY !== 'undefined') ? GW_CAREER_KEY : 'gw_career';

    var _p = null;   // bản nạp trong RAM; nạp một lần rồi giữ

    // ── nạp / ghi ───────────────────────────────────────────────────────

    /** Điền mọi trường thiếu để phần còn lại của module khỏi phải kiểm null. */
    function _norm(raw) {
        var p = raw || {};
        if (typeof p.best  !== 'number') p.best  = 0;
        if (typeof p.stage !== 'number') p.stage = 0;
        if (typeof p.wins  !== 'number') p.wins  = 0;
        if (typeof p.coins !== 'number') p.coins = 0;
        // Sàn ví của bản thử. Đặt ở đây chứ không ở hàm coins() vì phải TIÊU
        // được: coins() chỉ đổi con số hiện ra, còn spend() vẫn đọc ví thật rồi
        // báo không đủ tiền - đúng chỗ cần thử thì lại không thử được.
        if (typeof GW_CHEAT !== 'undefined' && GW_CHEAT.on && GW_CHEAT.coins) {
            p.coins = Math.max(p.coins, GW_CHEAT.coins);
        }
        if (!p.up || typeof p.up !== 'object') p.up = {};
        for (var i = 0; i < GW_UP_ORDER.length; i++) {
            var k = GW_UP_ORDER[i];
            if (typeof p.up[k] !== 'number') p.up[k] = 0;
            // kẹp lại phòng khi dữ liệu hỏng hoặc bảng đổi max
            p.up[k] = Math.max(0, Math.min(GW_UP[k].max, p.up[k]));
        }
        if (!p.daily || typeof p.daily !== 'object') p.daily = { last: '', streak: 0 };
        if (!p.missions || typeof p.missions !== 'object') p.missions = { date: '', items: [] };
        // Cờ BOOST vào ván: bật ở Sảnh khi xem quảng cáo, GameLayer tiêu lúc bắt đầu
        // ván. Lưu vào localStorage nên sống qua bước đổi scene Sảnh -> GameLayer.
        if (typeof p.boost !== 'boolean') p.boost = false;
        // CHEAT gói test "mở hết bản đồ": cờ riêng, không bịa sao / mốc màn (thành tựu REACH STAGE khỏi tự nhảy).
        if (typeof p.unlockAll !== 'boolean') p.unlockAll = false;
        // Bộ đếm cộng dồn + số mốc ĐÃ NHẬN của từng nhánh thành tựu. Máy đã chơi
        // bản trước vào đây với stats = 0: họ mất công cày trước đó, nhưng bịa số
        // cho họ thì mốc đầu tự nhảy sẵn và cả cơ chế mất buổi ra mắt.
        if (!p.stats || typeof p.stats !== 'object') p.stats = {};
        for (var s = 0; s < GW_ACHI_STATS.length; s++) {
            if (typeof p.stats[GW_ACHI_STATS[s]] !== 'number') p.stats[GW_ACHI_STATS[s]] = 0;
        }
        // Sao của từng màn cho màn BẢN ĐỒ: p.stars[stage] = 0..3.
        // Dùng object chứ không mảng vì mảng JSON hoá ra có phần tử null ở chỗ
        // trống, và số màn còn tăng - object thì thêm màn không phải di trú gì.
        if (!p.stars || typeof p.stars !== 'object') p.stars = {};
        if (!p.achi || typeof p.achi !== 'object') p.achi = {};
        for (var a = 0; a < GW_ACHI.length; a++) {
            var id = GW_ACHI[a].id;
            if (typeof p.achi[id] !== 'number') p.achi[id] = 0;
            p.achi[id] = Math.max(0, Math.min(GW_ACHI[a].steps.length, p.achi[id]));
        }
        return p;
    }

    function _load() {
        if (_p) return _p;
        var raw = null;
        try {
            var s = cc.sys.localStorage.getItem(KEY);
            if (s) raw = JSON.parse(s);
        } catch (ex) { /* hỏng thì coi như chơi lần đầu */ }
        _p = _norm(raw);
        return _p;
    }

    function _save() {
        try {
            cc.sys.localStorage.setItem(KEY, JSON.stringify(_p));
        } catch (ex) { /* hết chỗ lưu thì bỏ qua, không được làm sập ván */ }
    }

    /** 'YYYY-MM-DD' theo giờ MÁY. Điểm danh tính theo ngày lịch của người chơi. */
    function _today() {
        var d = new Date();
        var m = d.getMonth() + 1, day = d.getDate();
        return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
    }

    /** Số ngày lịch giữa hai chuỗi 'YYYY-MM-DD' (b - a). Dùng để biết đứt chuỗi. */
    function _daysBetween(a, b) {
        if (!a) return 999;
        var pa = a.split('-'), pb = b.split('-');
        var ta = Date.UTC(+pa[0], +pa[1] - 1, +pa[2]);
        var tb = Date.UTC(+pb[0], +pb[1] - 1, +pb[2]);
        return Math.round((tb - ta) / 86400000);
    }

    function _randInt(lo, hi) {
        return lo + Math.floor(Math.random() * (hi - lo + 1));
    }

    return {

        // đọc bảng cân bằng ra ngoài cho Equip/Lobby vẽ, khỏi khai lại số
        UP: GW_UP,
        UP_ORDER: GW_UP_ORDER,

        // ── ví coin ─────────────────────────────────────────────────────
        coins: function () { return _load().coins; },

        addCoins: function (n) {
            if (!n) return;
            _load().coins += Math.max(0, Math.round(n));
            _save();
        },

        /** Tiêu coin. Trả true nếu đủ và đã trừ; false thì không đụng ví. */
        spend: function (n) {
            var p = _load();
            if (p.coins < n) return false;
            p.coins -= n;
            _save();
            return true;
        },

        // ── nâng cấp vĩnh viễn ───────────────────────────────────────────
        upLevel: function (key) { return _load().up[key] || 0; },
        upMax:   function (key) { return GW_UP[key] ? GW_UP[key].max : 0; },

        /** Giá cấp KẾ TIẾP, hoặc -1 nếu đã kịch trần. */
        upCost: function (key) {
            var def = GW_UP[key]; if (!def) return -1;
            var lv = this.upLevel(key);
            if (lv >= def.max) return -1;
            return def.cost[lv];
        },

        /** Mua một cấp nếu đủ coin và chưa kịch trần. Trả true nếu mua được. */
        buyUp: function (key) {
            var cost = this.upCost(key);
            if (cost < 0) return false;
            if (!this.spend(cost)) return false;
            _load().up[key]++;
            _save();
            return true;
        },

        // ── hiệu ứng nâng cấp (GameLayer đọc lúc bắt đầu ván) ─────────────
        /** Bậc súng khởi đầu 0..GW_MAX_TIER. Mỗi cấp gun cho khởi đầu cao thêm một bậc. */
        startTier: function () {
            var lv = this.upLevel('gun');
            var cap = (typeof GW_MAX_TIER !== 'undefined') ? GW_MAX_TIER : 4;
            return Math.min(cap, lv);
        },
        /** Máu tối đa gốc + 10 mỗi cấp hull. */
        maxHp: function () {
            var base = (typeof GW_PLAYER_MAX_HP !== 'undefined') ? GW_PLAYER_MAX_HP : 100;
            return base + this.upLevel('hp') * 10;
        },
        /** Số frame giảm khỏi fireRate mỗi bậc (bắn nhanh hơn). */
        fireBonus: function () { return this.upLevel('fire'); },
        /** Số drone cấp 1 có sẵn khi vào ván. */
        startDrones: function () { return this.upLevel('drone'); },
        /** Số mạng khởi đầu = mạng gốc + cấp lives. */
        startLives: function () {
            var base = (typeof GW_PLAYER_LIVES !== 'undefined') ? GW_PLAYER_LIVES : 3;
            return base + this.upLevel('lives');
        },

        /**
         * Hệ số nhân vào thời gian hồi chiêu ULT: mỗi cấp bớt 12%.
         *
         * Nhân chứ không trừ thẳng số giây: hồi chiêu gốc nằm ở GW_ULT.cooldown,
         * chỉnh cân bằng ở đó là chuyện thường, mà trừ thẳng thì tới một ngày nào
         * đó hạ cooldown xuống 4 giây là năm cấp nâng cấp cho ra số ÂM. Kịch năm
         * cấp còn 0.52 lần, tức gần gấp đôi số lần bấm được chiêu — mạnh, nhưng
         * đây là thứ đắt gần 8.600 coin.
         */
        ultCdMul: function () {
            return Math.max(0.4, 1 - this.upLevel('ult') * 0.12);
        },

        /**
         * Bán kính HÚT vật phẩm, tính bằng đơn vị thiết kế. 0 = chưa mua, vật
         * phẩm rơi thẳng như cũ.
         *
         * Trả 0 chứ không trả một bán kính nhỏ mặc định: người chưa mua mà thấy
         * xu hơi bị hút một tí thì sẽ không hiểu mình mua thêm để được gì.
         */
        magnetRadius: function () {
            var lv = this.upLevel('magnet');
            return lv <= 0 ? 0 : 70 + (lv - 1) * 45;
        },

        // hằng số nguồn coin, cho GameLayer dùng
        COIN_PICKUP:    GW_COIN_PICKUP,
        COIN_STAGE_MUL: GW_COIN_STAGE_MUL,
        COIN_BOSS_MUL:  GW_COIN_BOSS_MUL,

        /**
         * Tiền công cho một xác địch. Loại nào lạ (boss con, thiên thạch...)
         * thì trả về tiền công của grunt chứ không trả 0 — thà trả hụt còn hơn
         * để một cả nhánh địch mới thêm về sau lặng lẽ không sinh vàng.
         */
        coinForKill: function (type) {
            var n = GW_COIN_KILL[type];
            return (n === undefined) ? GW_COIN_KILL.grunt : n;
        },

        // ── boost vào ván (mua bằng quảng cáo ở Sảnh) ────────────────────
        /** Bật cờ boost cho ván kế. Gọi sau khi xem xong rewarded ad. */
        grantLaunchBoost: function () { _load().boost = true; _save(); },
        /** Sảnh hỏi để vẽ nút ở trạng thái "đã sẵn boost". */
        hasLaunchBoost: function () { return !!_load().boost; },
        /** GameLayer TIÊU cờ lúc vào ván: trả true nếu có, và hạ cờ ngay. */
        takeLaunchBoost: function () {
            var p = _load();
            var had = !!p.boost;
            p.boost = false;
            _save();
            return had;
        },

        // ── điểm danh hàng ngày ──────────────────────────────────────────
        /**
         * Trạng thái điểm danh hôm nay:
         *   { canClaim, streak, day (1..7), reward }
         * streak là chuỗi HIỆN TẠI (đã tính đứt nếu bỏ ngày). day là ô hôm nay sẽ
         * nhận nếu điểm danh. reward là coin cơ bản (chưa nhân ads).
         */
        dailyStatus: function () {
            var p = _load();
            var today = _today();
            var gap = _daysBetween(p.daily.last, today);

            var streak;
            if (gap === 0)      streak = p.daily.streak;      // đã điểm danh hôm nay
            else if (gap === 1) streak = p.daily.streak;      // liền mạch, hôm nay là bước kế
            else                streak = 0;                   // đứt chuỗi, làm lại từ đầu

            var canClaim = (gap !== 0);
            // Ô hôm nay: nếu điểm danh được thì là streak+1 (mod 7); nếu đã nhận thì
            // là ô vừa nhận.
            var dayIdx = canClaim ? (streak % GW_DAILY_REWARDS.length)
                                  : ((streak - 1 + GW_DAILY_REWARDS.length) % GW_DAILY_REWARDS.length);
            return {
                canClaim: canClaim,
                streak:   streak,
                day:      dayIdx + 1,
                reward:   GW_DAILY_REWARDS[dayIdx]
            };
        },

        /** Bảng thưởng 7 ngày, cho Lobby vẽ dãy ô. */
        dailyRewards: function () { return GW_DAILY_REWARDS; },

        /**
         * Nhận thưởng điểm danh. doubled=true thì nhân đôi (đã xem ads).
         * Trả về số coin thực nhận, hoặc 0 nếu hôm nay đã nhận rồi.
         */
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
        },

        // ── nhiệm vụ hàng ngày ───────────────────────────────────────────
        /** Bốc 3 nhiệm vụ mới cho hôm nay nếu ngày đã đổi. Gọi khi mở Lobby. */
        ensureMissions: function () {
            var p = _load();
            var today = _today();
            if (p.missions.date === today && p.missions.items.length) return;

            // bốc GW_MISSION_COUNT mẫu KHÁC LOẠI
            var pool = GW_MISSION_POOL.slice();
            var items = [];
            for (var n = 0; n < GW_MISSION_COUNT && pool.length; n++) {
                var idx = Math.floor(Math.random() * pool.length);
                var m = pool.splice(idx, 1)[0];
                var target = _randInt(m.target[0], m.target[1]);
                // score làm tròn về bội 100 cho đẹp
                if (m.type === 'score') target = Math.round(target / 100) * 100;
                items.push({
                    type:    m.type,
                    label:   m.label.replace('%T', target),
                    target:  target,
                    prog:    0,
                    claimed: false
                });
            }
            p.missions = { date: today, items: items };
            _save();
        },

        missions: function () { this.ensureMissions(); return _load().missions.items; },

        /**
         * Ghi tiến độ cho MỌI nhiệm vụ cùng type. mode:
         *   'add' (mặc định) — cộng dồn (coin nhặt, địch giết, boss hạ, số ván)
         *   'max'            — lấy lớn nhất (điểm cao nhất, màn xa nhất trong một ván)
         * Gọi từ GameLayer lúc chơi. Không tự động phát thưởng — người chơi bấm nhận
         * ở Lobby để có phản hồi rõ ràng.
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

        /** Số coin thưởng của loại nhiệm vụ (sảnh ghi lên nút "CLAIM +70"). */
        missionReward: function (type) {
            for (var i = 0; i < GW_MISSION_POOL.length; i++) {
                if (GW_MISSION_POOL[i].type === type) return GW_MISSION_POOL[i].reward;
            }
            return 50;
        },

        /** Nhiệm vụ đã đạt target và chưa nhận thì phát thưởng. Trả coin nhận, 0 nếu không. */
        claimMission: function (index) {
            var p = _load();
            var it = p.missions.items[index];
            if (!it || it.claimed || it.prog < it.target) return 0;
            it.claimed = true;
            // tra reward từ pool theo type
            var reward = 50;
            for (var i = 0; i < GW_MISSION_POOL.length; i++) {
                if (GW_MISSION_POOL[i].type === it.type) { reward = GW_MISSION_POOL[i].reward; break; }
            }
            p.coins += reward;
            _save();
            return reward;
        },

        /**
         * CHEAT (chỉ gói test, xem GW_CHEAT_PKGS ở Lobby): đẩy mọi nhiệm vụ hôm nay
         * chưa nhận lên đủ target, và bộ đếm của từng nhánh AWARDS lên đúng mốc đang
         * làm — bảng nhiệm vụ hiện CLAIM ngay để thử luồng nhận thưởng. Không phát
         * coin: người thử vẫn phải bấm CLAIM như người chơi thật.
         */
        cheatCompleteMissions: function () {
            this.ensureMissions();
            var p = _load(), i;
            for (i = 0; i < p.missions.items.length; i++) {
                var it = p.missions.items[i];
                if (!it.claimed) it.prog = it.target;
            }
            for (i = 0; i < GW_ACHI.length; i++) {
                var a = GW_ACHI[i], tier = p.achi[a.id];
                if (tier >= a.steps.length) continue;
                var need = a.steps[tier];
                if (a.stat === 'stage') { if (p.stage < need) p.stage = need; }
                else if (typeof p.stats[a.stat] === 'number' && p.stats[a.stat] < need) p.stats[a.stat] = need;
            }
            _save();
        },

        // ── CHEAT gói test (bảng CHEAT ở sảnh, gwCheatOn) ───────────────
        /** Mọi nhánh nâng cấp lên kịch trần. */
        cheatMaxUpgrades: function () {
            var p = _load();
            for (var i = 0; i < GW_UP_ORDER.length; i++) p.up[GW_UP_ORDER[i]] = GW_UP[GW_UP_ORDER[i]].max;
            _save();
        },
        /** Mở hết bản đồ (cờ unlockAll, RESET ALL DATA mới tắt). */
        cheatUnlockAll: function () {
            _load().unlockAll = true;
            _save();
        },
        /** Xoá sạch hồ sơ Galaxy Wing như máy mới cài: ví 0, nâng cấp 0, bản đồ khoá, điểm danh từ ngày 1. */
        cheatReset: function () {
            _p = _norm(null);
            _save();
        },

        // ── thành tích (thay _loadCareer/_saveCareer cũ của GameLayer) ────
        best:  function () { return _load().best; },
        bestStage: function () { return _load().stage; },
        wins:  function () { return _load().wins; },

        // ── thành tựu vĩnh viễn ──────────────────────────────────────────
        /** Cộng vào một bộ đếm cộng dồn. GameLayer gọi kèm chỗ đã gọi missionProgress. */
        addStat: function (name, n) {
            var p = _load();
            if (typeof p.stats[name] !== 'number') return;
            p.stats[name] += (n || 1);
            _save();
        },

        stat: function (name) {
            if (name === 'stage') return _load().stage;
            return _load().stats[name] || 0;
        },

        /**
         * Trạng thái MỐC ĐANG LÀM của từng nhánh, cho Lobby vẽ thành danh sách.
         * Nhánh đã ăn hết mốc trả về maxed=true và giữ nguyên số cuối để vẫn hiện
         * ra được là "xong" chứ không biến mất khỏi bảng.
         */
        achievements: function () {
            var p = _load(), out = [];
            for (var i = 0; i < GW_ACHI.length; i++) {
                var a = GW_ACHI[i];
                var tier = p.achi[a.id];
                var maxed = tier >= a.steps.length;
                var idx = maxed ? a.steps.length - 1 : tier;
                var value = this.stat(a.stat);
                out.push({
                    id:     a.id,
                    title:  a.title,
                    desc:   a.desc.replace('%N', a.steps[idx]),
                    tier:   idx + 1,
                    total:  a.steps.length,
                    value:  Math.min(value, a.steps[idx]),
                    target: a.steps[idx],
                    reward: a.rewards[idx],
                    maxed:  maxed,
                    done:   !maxed && value >= a.steps[idx]
                });
            }
            return out;
        },

        /** Bao nhiêu nhánh đang bấm nhận được — Lobby chấm huy hiệu đỏ lên nút. */
        achiClaimable: function () {
            var list = this.achievements(), n = 0;
            for (var i = 0; i < list.length; i++) if (list[i].done) n++;
            return n;
        },

        /** Nhận mốc hiện tại của một nhánh. Trả coin nhận, 0 nếu chưa đạt/đã hết mốc. */
        claimAchievement: function (id) {
            var p = _load();
            for (var i = 0; i < GW_ACHI.length; i++) {
                var a = GW_ACHI[i];
                if (a.id !== id) continue;
                var tier = p.achi[id];
                if (tier >= a.steps.length) return 0;
                if (this.stat(a.stat) < a.steps[tier]) return 0;
                p.achi[id] = tier + 1;
                p.coins += a.rewards[tier];
                _save();
                return a.rewards[tier];
            }
            return 0;
        },

        /** Ghi kết quả một ván vào thành tích. */
        recordRun: function (score, stage, won) {
            var p = _load();
            if (score > p.best)  p.best  = score;
            if (stage > p.stage) p.stage = stage;
            if (won) p.wins++;
            _save();
        },

        // ── sao từng màn (màn bản đồ) ────────────────────────────────────

        /** Số sao đã đạt ở một màn, 0..3. */
        starsOf: function (stage) {
            var v = _load().stars[String(stage)];
            return (typeof v === 'number') ? v : 0;
        },

        /** Tổng sao đã gom, để đề trên đầu màn bản đồ. */
        totalStars: function () {
            var st = _load().stars, n = 0;
            for (var k in st) if (st.hasOwnProperty(k) && typeof st[k] === 'number') n += st[k];
            return n;
        },

        /**
         * Ghi sao qua màn. CHỈ ĐI LÊN: chơi lại màn cũ cẩu thả không được phép
         * xoá mất ba sao đã cày.
         *
         * @param stage  màn vừa qua
         * @param n      số sao lần này (1 qua màn / 2 không mất mạng / 3 không dính đòn)
         * @return true nếu đây là kỷ lục mới của màn đó — màn bản đồ lấy cái này
         *         để biết có phải chớp ngôi sao mới ăn được lên hay không.
         */
        setStars: function (stage, n) {
            var p = _load();
            var key = String(stage);
            var old = (typeof p.stars[key] === 'number') ? p.stars[key] : 0;
            n = Math.max(0, Math.min(3, n));
            if (n <= old) return false;
            p.stars[key] = n;
            _save();
            return true;
        },

        /**
         * Màn cao nhất được phép chọn trên bản đồ.
         *
         * = màn xa nhất đã QUA, cộng một. p.stage là màn ĐÃ TỚI (recordRun ghi
         * số màn đang đứng lúc thua), nên nó chưa chắc đã qua; sao mới là bằng
         * chứng qua màn. Lấy màn có sao lớn nhất rồi +1, kẹp trong GW_LAST_STAGE.
         *
         * p.stage đi kèm làm SÀN, không cộng một: người chơi cũ (bản trước khi
         * có chấm sao) có hồ sơ đi tới màn 6, thậm chí thắng cả game, mà bảng
         * sao thì rỗng — chỉ tính sao là bản đồ khoá họ về màn 1, xoá sạch công
         * đã cày. Tới được màn 6 thì mở màn 6, không mở màn 7: p.stage là màn
         * đứng lúc THUA, chưa phải màn đã qua.
         */
        unlockedStage: function () {
            // Cờ thử đè lên hồ sơ mà KHÔNG ghi đè hồ sơ: xem được đoạn xa của
            // bản đồ rồi tắt cờ là mọi thứ về đúng tiến độ thật, không phải đi
            // dọn dữ liệu bịa ra lúc thử.
            if (typeof GW_CHEAT !== 'undefined' && GW_CHEAT.on && GW_CHEAT.unlocked) {
                return Math.max(1, Math.min(GW_LAST_STAGE, GW_CHEAT.unlocked));
            }
            var p = _load();
            var last0 = (typeof GW_LAST_STAGE !== 'undefined') ? GW_LAST_STAGE : 8;
            if (p.unlockAll) return last0;
            var st = p.stars, top = 0;
            for (var k in st) {
                if (!st.hasOwnProperty(k)) continue;
                var i = parseInt(k, 10);
                if (st[k] > 0 && i > top) top = i;
            }
            var last = (typeof GW_LAST_STAGE !== 'undefined') ? GW_LAST_STAGE : 8;
            var old = (typeof p.stage === 'number') ? p.stage : 0;
            return Math.max(1, Math.min(last, Math.max(top + 1, old)));
        }
    };
})();
