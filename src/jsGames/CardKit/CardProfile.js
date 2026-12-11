/**
 * CardKit — CardProfile.js — hồ sơ của MỖI game bài: ví coin, vật phẩm, tủ skin,
 * điểm danh, quota video, thống kê, độ khó bot. Cộng một khoá riêng cho
 * NHIỆM VỤ CHÉO GAME.
 *
 * ── MỖI GAME MỘT KHOÁ localStorage (anh chốt 15/09) ────────────────────
 *
 *   card_tonk, card_tongits, card_poker, card_pusoy, card_pusoydos,
 *   card_spades, card_hearts, card_gin, card_klondike, card_tripeaks
 *   card_missions                       — thứ DUY NHẤT chung
 *
 * Không có ví chung, tủ chung, chuỗi điểm danh chung. Mười game là mười hồ sơ
 * độc lập: hết tiền hay chán game này thì SANG GAME KHÁC vẫn còn nguyên tiền,
 * còn nguyên quota video. Sổ cái 15/09 chỉ ra ví chung hỏng ở ba chỗ (cày ở
 * game không mất coin rồi đốt ở game cược; cháy túi một game khoá cả tab;
 * Poker buy-in 2.000 và Hearts +8 không cân được trong cùng một ví) — tách
 * hẳn là cách chữa cả ba mà không cần hàng rào nào.
 *
 * Nhiệm vụ chéo game là ngoại lệ có chủ ý: "chơi 3 game khác nhau" phải nhìn
 * thấy cả mười game. Tiến độ ghi từ mọi game, thưởng vào ví của SẢNH ĐANG NHẬN.
 *
 * ── GAME ĐANG ĐỨNG (`use`) ──────────────────────────────────────────────
 *
 * Mọi hàm nhận `game` là tham số CUỐI, bỏ trống thì lấy game đang đứng — do
 * `CardProfile.use(game)` đặt ở ctor sảnh (CardLobby) và `_tgInit` của bàn.
 * Nhờ vậy mấy chục chỗ gọi `CardProfile.coins()` trong mười game không phải
 * sửa, mà toàn bộ logic hồ sơ nằm ở DUY NHẤT file này: sửa một chỗ, mười game
 * theo.
 *
 * ── GHI XUỐNG: GỘP, TỐI ĐA 1 LẦN / 2 GIÂY ───────────────────────────────
 *
 * Một ván Klondike là 200+ nước đi. Ghi localStorage mỗi nước là 200+ lần
 * setItem — trên máy tầm trung mỗi lần là một cú ghi đồng bộ xuống đĩa, rơi
 * đúng lúc lá bài đang bay. Nên mọi hàm đổi dữ liệu chỉ đánh dấu BẨN; một
 * đồng hồ gộp lại ghi. `flush()` được gọi cưỡng bức ở onExit của mọi scene —
 * thiếu chỗ đó là thoát app đúng lúc mất luôn coin vừa kiếm.
 */

var CardProfile = (function () {

    var PREFIX = 'card_';
    var MISSION_KEY = 'card_missions';

    /** Mười game bài. Thứ tự này là thứ tự rút nhiệm vụ, đừng đảo. */
    var GAMES = ['tonk', 'tongits', 'poker', 'pusoy', 'pusoydos',
                 'spades', 'hearts', 'gin', 'klondike', 'tripeaks'];

    var _cur = null;            // game đang đứng (CardProfile.use)
    var _store = {};            // game -> hồ sơ đã nạp
    var _dirty = {};            // game -> true nếu chưa ghi
    var _lastWrite = 0;
    var _timer = null;

    /** Hồ sơ trắng của một game. */
    function _blank(game) {
        var start = CardProfile.START_COINS[game];
        if (start === undefined) start = CardProfile.START_DEFAULT;
        // 'hint' cua game ngang CHINH LA luot PEEK: chi tang 1 (CardProfile.PEEK_GIFT).
        // Hai game doc khong co trong bang -> van tang 3 HINT.
        var gift = CardProfile.PEEK_GIFT[game];
        var p = {
            coins: start,
            peak: start,                    // đỉnh ví từng chạm — mốc mở bàn cao
            boosters: { undo: 3, hint: (gift === undefined) ? 3 : gift, wild: 1, extra: 1 },
            skins: { back: 'red', felt: 'green', owned: [] },   // xem CardSkins.js
            checkin: { day: 0, streak: 0 },
            lobbyAdDay: 0, lobbyAdCount: 0, // video sảnh hôm nay
            supportDay: 0,                  // ngày nhận hỗ trợ phá sản gần nhất
            prefs: {},                      // mức vé, số người, luật... tuỳ game
            stats: {},
            // 18/09: diem tay nghe 0..100, cai may TU CHON do kho tu no.
            // Nguoi moi bat dau o 0 = EASY (xem CardProfile.autoLevel).
            skill: 0,
            botLevel: 1,                    // 1 = NORMAL, không phải 0 = EASY (08-BOT-CHUNG §1)
            loseStreak: 0
        };
        // Vi moi sinh ra DA theo luat PEEK 03/10 - `_migrate` khong dung toi no.
        if (gift !== undefined) p.peekGift = 1;
        return p;
    }

    /** Bù khoá thiếu sau khi bản mới thêm trường. Không ghi đè giá trị đang có. */
    function _fill(dst, src) {
        for (var k in src) {
            if (!src.hasOwnProperty(k)) continue;
            if (dst[k] === undefined || dst[k] === null) {
                dst[k] = src[k];
            } else if (typeof src[k] === 'object' && !(src[k] instanceof Array)) {
                _fill(dst[k], src[k]);
            }
        }
        return dst;
    }

    /**
     * Doi luat tren vi DA CO (doc tu may, TRUOC `_fill` - `_fill` se chep co cua
     * vi moi sang). Moi muc chay MOT lan, danh dau ngay trong vi.
     *
     * 03/10 (anh chot): PEEK o game ngang chi tang 1 luot. Vi cu duoc tang 3 (Poker /
     * Pusoy Dos con nguyen 3 vi truoc nay PEEK cua hai game do chi qua video) -> cat
     * ve toi da 1. SHOP khong ban PEEK tu 20/09 nen 'hint' o day toan la luot TANG:
     * cat khong lay mat thu gi nguoi choi da bo coin mua.
     */
    function _migrate(p, game) {
        var gift = CardProfile.PEEK_GIFT[game];
        if (gift !== undefined && !p.peekGift) {
            if (p.boosters && (p.boosters.hint | 0) > gift) p.boosters.hint = gift;
            p.peekGift = 1;
        }
        return p;
    }

    function _read(key) {
        var raw = null;
        try { raw = cc.sys.localStorage.getItem(key); } catch (e) { raw = null; }
        if (!raw) return null;
        try { return JSON.parse(raw); } catch (e) { return null; }
    }

    /** Hồ sơ của `game` (bỏ trống = game đang đứng). Chưa có thì tạo trắng. */
    function _p(game) {
        game = game || _cur || 'card';
        if (_store[game]) return _store[game];
        var p = _read(PREFIX + game);
        if (!p || typeof p !== 'object') p = _blank(game);
        else _fill(_migrate(p, game), _blank(game));
        _store[game] = p;
        return p;
    }

    function _writeAll() {
        if (_timer !== null) { clearTimeout(_timer); _timer = null; }
        for (var g in _dirty) {
            if (!_dirty.hasOwnProperty(g) || !_dirty[g]) continue;
            var key = (g === '_missions') ? MISSION_KEY : PREFIX + g;
            var obj = (g === '_missions') ? _missionStore : _store[g];
            try { cc.sys.localStorage.setItem(key, JSON.stringify(obj)); }
            catch (e) { cc.log('CardProfile: ghi ' + key + ' that bai: ' + e); }
            _dirty[g] = false;
        }
        _lastWrite = Date.now();
    }

    function _touch(game) {
        _dirty[game || _cur || 'card'] = true;
        // Gộp: quá 2 giây kể từ lần ghi trước thì ghi ngay, không thì HẸN GIỜ.
        // Chỉ giữ MỘT hẹn giờ: touch liên tiếp (200 nước Klondike) không được
        // dồn thành 200 lần setItem.
        if (Date.now() - _lastWrite >= 2000) { _writeAll(); return; }
        if (_timer !== null) return;
        _timer = setTimeout(function () { _timer = null; _writeAll(); },
                            2000 - (Date.now() - _lastWrite));
    }

    function _today() {
        var d = new Date();
        return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
    }

    function _bump(p, n, game) {
        p.coins += (n | 0);
        if (p.coins < 0) p.coins = 0;
        if (p.coins > p.peak) p.peak = p.coins;
        _touch(game);
        return p.coins;
    }

    /* ── nhiệm vụ chéo game ──────────────────────────────────────────────
     *
     * Ba nhiệm vụ mỗi ngày, sinh DETERMINISTIC từ số ngày nên hai máy cùng
     * ngày ra cùng bộ. Bốn loại:
     *   hand   chơi N ván (ở một game cụ thể, hoặc bất kỳ)
     *   win    thắng N trận (một game cụ thể, hoặc bất kỳ)
     *   games  chơi ở N game KHÁC NHAU — cái kéo người sang game mới
     *   video  xem N video
     * `game` = null là "bất kỳ". Thưởng vào ví của SẢNH ĐANG NHẬN.
     */
    // 18/09 (econ-sim bo D): thuong giam mot nua - ba nhiem vu/ngay tung
    // cong ~110 coin, gan bang mot tran thang; gio ~50.
    var MISSION_POOL = [
        { kind: 'hand',  need: 6,  reward: 40,  any: true },
        { kind: 'hand',  need: 3,  reward: 50,  any: false },
        { kind: 'win',   need: 1,  reward: 60,  any: true },
        { kind: 'win',   need: 1,  reward: 70,  any: false },
        { kind: 'games', need: 3,  reward: 100, any: true },
        { kind: 'games', need: 2,  reward: 60,  any: true },
        { kind: 'video', need: 2,  reward: 50,  any: true },
        { kind: 'hand',  need: 10, reward: 70,  any: true }
    ];
    /** Game được rút cho nhiệm vụ "một game cụ thể": chỉ tám game ngang. */
    var MISSION_GAMES = ['tonk', 'tongits', 'poker', 'pusoy', 'pusoydos', 'spades', 'hearts', 'gin'];

    var _missionStore = null;

    function _rng(seed) {
        var s = seed >>> 0 || 1;
        return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    }

    function _missions() {
        var t = _today();
        if (!_missionStore) _missionStore = _read(MISSION_KEY) || { day: 0, list: [], games: [] };
        var m = _missionStore;
        if (m.day === t && m.list && m.list.length === 3) return m;
        var r = _rng(t * 2654435761);
        var used = {}, list = [];
        while (list.length < 3) {
            var tpl = MISSION_POOL[Math.floor(r() * MISSION_POOL.length)];
            if (used[tpl.kind]) continue;           // không hai nhiệm vụ cùng LOẠI
            used[tpl.kind] = true;
            var game = tpl.any ? null : MISSION_GAMES[Math.floor(r() * MISSION_GAMES.length)];
            list.push({ kind: tpl.kind, game: game, need: tpl.need, reward: tpl.reward, got: 0, claimed: false });
        }
        _missionStore = { day: t, list: list, games: [] };
        _touch('_missions');
        return _missionStore;
    }

    return {

        GAMES: GAMES,

        /** Hồ sơ thô của game. Sửa xong PHẢI gọi touch(). */
        data: function (game) { return _p(game); },

        touch: function (game) { _touch(game); },

        /** Ghi cưỡng bức mọi hồ sơ bẩn. GỌI Ở onExit CỦA MỌI SCENE GAME BÀI. */
        flush: function () { _writeAll(); },

        /* ── game đang đứng ───────────────────────────────────────────── */

        /** Đặt game đang đứng. Gọi ở ctor sảnh và _tgInit của bàn. */
        use: function (game) { if (game) _cur = game; },
        cur: function () { return _cur; },

        /* ── ví ───────────────────────────────────────────────────────── */

        coins: function (game) { return _p(game).coins; },

        addCoins: function (n, game) { return _bump(_p(game), n, game); },

        /** Trừ coin. Trả false và KHÔNG trừ gì nếu không đủ. */
        spend: function (n, game) {
            var p = _p(game);
            n = n | 0;
            if (p.coins < n) return false;
            p.coins -= n;
            _touch(game);
            return true;
        },

        /** Đỉnh ví từng chạm — mốc mở bàn cao. */
        peak: function (game) { return _p(game).peak | 0; },

        /** Tuỳ chọn riêng của game (mức vé, số người...). `val` bỏ trống = đọc. */
        pref: function (key, val, game) {
            var p = _p(game);
            if (val === undefined) return p.prefs[key];
            p.prefs[key] = val;
            _touch(game);
            return val;
        },

        /* ── vật phẩm ─────────────────────────────────────────────────── */

        booster: function (kind, game) { return _p(game).boosters[kind] | 0; },

        addBooster: function (kind, n, game) {
            var b = _p(game).boosters;
            b[kind] = (b[kind] | 0) + (n | 0);
            if (b[kind] < 0) b[kind] = 0;
            _touch(game);
            return b[kind];
        },

        useBooster: function (kind, game) {
            var b = _p(game).boosters;
            if ((b[kind] | 0) <= 0) return false;
            b[kind]--;
            _touch(game);
            return true;
        },

        /* ── tủ skin (theo game — CardSkins.js đọc/ghi qua đây) ───────── */

        skins: function (game) { return _p(game).skins; },

        /* ── thống kê ─────────────────────────────────────────────────── */

        stats: function (game) { return _p(game).stats; },

        /* ── điểm danh (theo game) ────────────────────────────────────── */

        /** Số ngày kể từ epoch theo GIỜ MÁY. Đổi múi giờ là đổi kết quả — chấp nhận. */
        today: _today,

        canCheckin: function (game) { return _p(game).checkin.day !== _today(); },

        /** { day, streak } — sảnh đọc để vẽ 7 thẻ. */
        checkinInfo: function (game) { return _p(game).checkin; },

        /**
         * Điểm danh. Trả về { streak, reward } hoặc null nếu hôm nay điểm rồi.
         * Nghỉ quá một ngày là chuỗi về 1 — không "giữ hộ".
         */
        checkin: function (game) {
            var p = _p(game), t = _today();
            if (p.checkin.day === t) return null;
            p.checkin.streak = (p.checkin.day === t - 1) ? (p.checkin.streak + 1) : 1;
            if (p.checkin.streak > 7) p.checkin.streak = 1;
            p.checkin.day = t;
            var reward = CardProfile.CHECKIN_REWARD[p.checkin.streak - 1];
            _bump(p, reward, game);
            _writeAll();   // điểm danh thì ghi NGAY: người chơi hay tắt app ngay sau đó
            return { streak: p.checkin.streak, reward: reward };
        },

        /* ── quota video sảnh + hỗ trợ phá sản (theo game) ────────────── */

        lobbyAdUsed: function (game) {
            var p = _p(game);
            return (p.lobbyAdDay === _today()) ? (p.lobbyAdCount | 0) : 0;
        },

        noteLobbyAd: function (game) {
            var p = _p(game), t = _today();
            if (p.lobbyAdDay !== t) { p.lobbyAdDay = t; p.lobbyAdCount = 0; }
            p.lobbyAdCount = (p.lobbyAdCount | 0) + 1;
            _touch(game);
        },

        supportClaimed: function (game) { return _p(game).supportDay === _today(); },

        noteSupport: function (game) { _p(game).supportDay = _today(); _touch(game); },

        /* ── nhiệm vụ chéo game (khoá chung duy nhất) ─────────────────── */

        /** Ba nhiệm vụ hôm nay: [{kind, game, need, got, reward, claimed}]. */
        missions: function () { return _missions().list; },

        /**
         * Ghi tiến độ. `kind` = 'hand' | 'win' | 'video'; `game` = game vừa
         * xảy ra (bỏ trống = game đang đứng). 'games' tự suy từ 'hand'.
         */
        missionNote: function (kind, game, n) {
            game = game || _cur;
            n = n || 1;
            var m = _missions(), i, changed = false;
            if (kind === 'hand' && game && m.games.indexOf(game) < 0) { m.games.push(game); changed = true; }
            for (i = 0; i < m.list.length; i++) {
                var q = m.list[i];
                if (q.claimed || q.got >= q.need) continue;
                if (q.kind === 'games') {
                    if (m.games.length > q.got) { q.got = Math.min(q.need, m.games.length); changed = true; }
                    continue;
                }
                if (q.kind !== kind) continue;
                if (q.game && q.game !== game) continue;
                q.got = Math.min(q.need, q.got + n);
                changed = true;
            }
            if (changed) _touch('_missions');
        },

        /** Số nhiệm vụ ĐÃ ĐỦ mà chưa nhận — chấm đỏ ở sảnh. */
        missionsClaimable: function () {
            var l = _missions().list, n = 0;
            for (var i = 0; i < l.length; i++) if (!l[i].claimed && l[i].got >= l[i].need) n++;
            return n;
        },

        /** Nhận thưởng nhiệm vụ `idx` vào ví `game`. Trả số coin, 0 nếu chưa đủ. */
        missionClaim: function (idx, game) {
            var l = _missions().list, q = l[idx];
            if (!q || q.claimed || q.got < q.need) return 0;
            q.claimed = true;
            _touch('_missions');
            _bump(_p(game), q.reward, game);
            _writeAll();
            return q.reward;
        },

        /* ── độ khó bot (theo game) ───────────────────────────────────── */

        botLevel: function (game) { return _p(game).botLevel | 0; },

        /** Diem tay nghe hien tai (0..100) - chi de soi / ghi tai lieu. */
        skill: function (game) { return _p(game).skill | 0; },

        /**
         * 18/09 (anh chot): NGUOI CHOI KHONG CON CHON DO KHO NUA - may tu chon.
         *
         * Mot diem `skill` 0..100 cho moi game, khoi diem 0 (nguoi moi luon gap
         * bot EASY). Moi lan ket tran (Pusoy: moi van) `noteResult` cong / tru
         * diem do, roi ham nay quy ra bac bot cho TRAN SAU - tuc do kho doi theo
         * tung van, khong phai mot lua chon dong bang trong SETUP.
         *
         * Nguong co DO TRE (hysteresis) va `botLevel` da luu chinh la trang thai
         * cua do tre do: len bac can 40 / 78 diem, nhung tut xuong chi khi roi
         * han ve 24 / 62. Khong co do tre thi mot van thua ngay sau khi vua len
         * bac se day nguoi choi xuong lai - do kho nhay nhu den nhap nhay.
         */
        autoLevel: function (game) {
            var p = _p(game), sk = p.skill | 0, lv = p.botLevel | 0;
            if (lv < 0) lv = 0;
            if (lv > 2) lv = 2;
            if (lv === 0) { if (sk >= CardProfile.SKILL_UP1) lv = 1; }
            else if (lv === 1) {
                if (sk >= CardProfile.SKILL_UP2) lv = 2;
                else if (sk <= CardProfile.SKILL_DOWN0) lv = 0;
            } else if (sk <= CardProfile.SKILL_DOWN1) lv = 1;
            if (lv !== (p.botLevel | 0)) { p.botLevel = lv; _touch(game); }
            return lv;
        },

        setBotLevel: function (game, lv) {
            var p = _p(game);
            p.botLevel = lv | 0;
            p.loseStreak = 0;
            _touch(game);
        },

        /**
         * Đếm thua liên tiếp. Trả true khi vừa chạm ngưỡng — lúc đó game HỎI
         * người chơi có muốn hạ độ khó không. KHÔNG BAO GIỜ tự hạ lặng lẽ
         * (08-BOT-CHUNG.md §1).
         *
         * Đây cũng là MỘT móc chung cho nhiệm vụ 'hand'/'win': cả mười game
         * đều gọi hàm này đúng một lần khi kết trận (Pusoy: mỗi ván), nên không
         * phải rải `missionNote` ra mười chỗ.
         */
        noteResult: function (game, won, weight) {
            var p = _p(game);
            CardProfile.missionNote('hand', game);
            // 18/09: cham diem tay nghe. `weight` (0,5..1,5) cho ban game noi
            // "thang dam" hay "thang sit sao" - khong truyen thi coi la 1.
            var w = (weight === undefined) ? 1 : weight;
            if (w < 0.5) w = 0.5;
            if (w > 1.5) w = 1.5;
            var sk = (p.skill | 0) + (won ? CardProfile.SKILL_WIN * w
                                          : -CardProfile.SKILL_LOSE * w);
            p.skill = Math.max(0, Math.min(100, Math.round(sk)));
            CardProfile.autoLevel(game);
            if (won) {
                CardProfile.missionNote('win', game);
                p.loseStreak = 0; _touch(game); return false;
            }
            p.loseStreak = (p.loseStreak | 0) + 1;
            _touch(game);
            // 18/09: KHONG con hoi "ha do kho?" - may da tu ha theo `skill` roi,
            // hoi them mot lan nua la hoi mot thu nguoi choi khong con chinh duoc.
            return false;
        }
    };
})();

// Quà điểm danh 7 ngày, THEO TỪNG GAME. Ngày 7 gấp bốn ngày 1 — đủ để đáng
// quay lại, không đủ để một tuần điểm danh thay được việc chơi.
// 18/09 (econ-sim bo D): 50..200 (TB 113/ngay) -> 30..200 (TB 80): ngay 7 giu
// nguyen 200 cho co cai de cho, sau ngay giua ha xuong.
CardProfile.CHECKIN_REWARD = [30, 40, 50, 60, 80, 100, 200];

CardProfile.LOSE_STREAK_ASK = 5;

// Bo so cua may tu chon do kho (18/09). Thang cong 10, thua tru 7: mot nguoi
// thang non nua so tran se TRUOT LEN, hoa nhau thi dung yen.
//   0 -> EASY, len NORMAL o 40 diem (4 tran thang lien), len HARD o 78.
//   Tut lai chi khi roi han: ve 24 (NORMAL -> EASY), ve 62 (HARD -> NORMAL).
/**
 * Bien do mot tran -> trong so cho `noteResult`.
 *
 * Tu chuan hoa theo chinh hai con so nen moi game truyen thang diem/chip/coin
 * cua minh vao, khong can biet thang diem cua game do dai bao nhieu: thang sat
 * nut chi an ~0,6 diem ky nang, ap dao thi ~1,4. Do la thu tach "vua du thang"
 * khoi "da qua tam bot nay" - ma ty le thang khong tach duoc.
 */
CardProfile.margin = function (mine, theirs) {
    var a = mine | 0, b = theirs | 0;
    var m = Math.max(1, Math.abs(a), Math.abs(b));
    var r = Math.abs(a - b) / m;
    if (r > 1) r = 1;
    return 0.6 + r * 0.8;
};

CardProfile.SKILL_WIN   = 10;
CardProfile.SKILL_LOSE  = 7;
CardProfile.SKILL_UP1   = 40;
CardProfile.SKILL_UP2   = 78;
CardProfile.SKILL_DOWN0 = 24;
CardProfile.SKILL_DOWN1 = 62;

// Vốn khởi điểm của MỖI ví game. Số chốt bằng tools/econ-sim.js — xem
// docs/CARD-GAMES/10-KINH-TE.md. Game cược cần vốn đủ cho ~10 ván ở bàn rẻ
// nhất mà không cháy; game khung dọc tiêu ít nên ít hơn.
// 18/09 (anh chot, econ-sim bo D): 1000 -> 500. Vi khoi diem TREN gia ao bai
// (500) la vao la mua duoc ngay; 500 van du ~10 van o ban re nhat, con ao bai
// 1200 thi phai choi vai ngay.
// 05/11/2026 (anh chot: "tat ca card game start voi 100 coin"): MOI vi game bai (ca Poker, Klondike,
// TriPeaks) bat dau 100 - bo muc rieng Poker 1200 / Klondike, TriPeaks 300. Chi ap cho vi MOI tao (ho so
// da co giu nguyen so du). Poker: stack = vi (toi da buyIn 250) nen 100 van vao ban duoc (20 mu lon).
CardProfile.START_DEFAULT = 100;
CardProfile.START_COINS = {};

// Luot PEEK TANG cua moi vi game ngang (vat pham 'hint'). 03/10 (anh chot): ca bay
// game co PEEK deu 1 luot - truoc la 3 (Tonk, Tongits, Gin, Hearts, Spades) va 0
// (Poker, Pusoy Dos chi co video). Het luot tang thi PEEK qua video, gioi han moi
// tran / moi van cua tung game giu nguyen. Pusoy khong co PEEK (thay hang bai doi
// thu la thang chac). Klondike / TriPeaks khong co o day: 'hint' cua chung la HINT.
CardProfile.PEEK_GIFT = {
    tonk: 1, tongits: 1, gin: 1, hearts: 1, spades: 1, poker: 1, pusoydos: 1
};
