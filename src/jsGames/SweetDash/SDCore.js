// FILE: src/jsGames/SweetDash/SDCore.js
/**
 * Lõi Gummy Rush (mã nội bộ SweetDash; logic THUẦN, không cc — chạy được trong node: tools/sd/*.js). Một ván = SDCore.Run:
 *   var r = new SDCore.Run(seed);        // r.gen (SDGen) tự nối đoạn (chunk) phía trước
 *   r.step(1 / 60, { jump: nhấnKhungNày, slide: đangGiữ });   // bước CỐ ĐỊNH 1/60 s (lớp hiển thị cộng dồn dt)
 *   r.events -> [{ t: 'jump' | 'djump' | 'land' | 'hit' | 'smash' | 'wall' | 'candy' | 'coin' | 'heart' | 'power' |
 *                  'power_end' | 'combo' | 'letter' | 'fever' | 'fly' | 'fever_end' | 'dead', ... }]
 *                  (lớp hiển thị đọc rồi r.events.length = 0)
 * Hệ toạ độ thế giới: đơn vị thiết kế (khung 800 x 500 FIXED_HEIGHT), x tăng sang phải, y LÊN, y = 0 = mặt đất chuẩn.
 * Ô lưới đoạn: rộng CELL (40), hàng ROW (30) — SDChunks.
 *
 * Thông số = CHUẨN CẢM GIÁC THỂ LOẠI (bảng thông số lõi trong REPORT nghiên cứu, mục 3.1 — chỉ dùng SỐ làm chuẩn cảm giác,
 * không chép map / art / tên), quy đổi theo TỈ LỆ CHIỀU CAO MÀN: khung gốc cao 320, khung mình 500 -> F = 500 / 320 = 1,5625.
 *   chạy 300 -> 468,75 đv/s; nhảy 1 cao 80 -> 125 (25 % màn), bay 150 / 300 = 0,5 s -> G = 4000, JUMP_V = 1000;
 *   nhảy đôi THÊM 85 -> 132,8 (26,6 % màn) -> DJUMP_V = sqrt(2 G 132,8) = 1030,8; máu 100, va chạm -40, tụt 3 / s (hết sau
 *   33,3 s nếu không ăn bình), bất tử sau va chạm 2 s; tăng tốc theo combo 0,03 = +3 % tốc gốc mỗi bậc combo (bậc = 20 kẹo
 *   liền, tối đa 8 bậc = +24 %; REPORT không ghi đơn vị bậc — đây là cách mình hiểu, xem docs/GAMES/SweetDash.md).
 *   FEVER (bonus time): ăn đủ 5 chữ F-E-V-E-R (bộ ghép rải trong map, chữ nào thiếu rải lại) -> bay FV_T giây trên cao nhặt kẹo,
 *   không chướng ngại, không tụt máu. Thông số bay theo REPORT (JumpSpeed 170, Gravity 100, DownSpeed -180) x F: chạm = vận tốc
 *   lên 265,6 đv/s, trọng lực 156,25 đv/s^2, rơi tối đa 281,25 đv/s. REPORT không ghi thời lượng -> 6 s (CFG FV_T).
 * Tích phân trọng lực CHÍNH XÁC theo bước (y += v dt - G dt^2 / 2): đỉnh nhảy đúng số quy đổi, không thấp đi theo dt.
 *
 * Hiệu ứng ngoài ván (SDData.mods(hồ sơ) -> new Run(seed, { mods: M })): kỹ năng hero (M.sk), năng lực thú (M.pet), kho báu
 * (cộng dồn bị động: fvT, hpAdd, coinP, candyP, drainK, magT, giantT, dashT, heartK, invT), boost trước ván (head, energy,
 * magStart). Không truyền mods = NOM (trung tính) = đúng bảng cảm giác gốc. Hẹn giờ kỹ năng / thú chỉ chạy lúc chạy thường
 * (không tính FEVER). Bot mô phỏng trước (dry) chạy cùng kỹ năng ảnh hưởng vật lý (lướt, xuyên, khổng lồ) nhưng KHÔNG đụng thế
 * giới chung (rải kẹo, biến / phá chướng ngại, cho chữ, cho xu).
 * Sự kiện thêm: 'skill' (a = loại), 'skill_end', 'pet' (a = loại, b = chướng ngại / danh sách kẹo đổi), 'shield' (khiên chặn 1 va
 * chạm), 'sweet' (chướng ngại -> kẹo), 'zap' (tia điện LEMON ZAP phá chướng ngại), 'pair' (a = id hero: combo ẩn kích LẦN ĐẦU trong ván).
 * Dàn 15 hero (03/12): lướt rơi chậm khi GIỮ nhảy (inp.hold, MALLOW), hồi sinh 1 lần (PUDDING — trước thú phượng hoàng), xu x2 + mưa xu
 * (CAPTAIN), nhảy ba (CLOUD), chậm màn (FROST: bước vật lý x FROST_K), bong bóng làn trên (ASTRO), mưa sao kẹo 'S' = 5 kẹo (STAR);
 * thú: chuỗi kẹo dai, va chạm nhẹ, đại bác kẹo, kẹo to, tụt chậm, hồi chiêu nhanh, vật phẩm nhiều; 15 combo ẩn theo cặp (M.combo).
 */
var SDCore = (function () {
    var C = {
        CELL: 40, ROW: 30,
        REF_H: 320, F: 500 / 320,          // khung gốc thể loại -> khung mình (quy đổi theo chiều cao màn)
        G: 4000, JUMP_V: 1000, DJUMP_V: Math.sqrt(2 * 4000 * 85 * 500 / 320), FALL_MAX: 1800,
        V0: 300 * 500 / 320,               // 468,75 đv/s
        COMBO_ACC: 0.03, COMBO_STEP: 20, COMBO_LV: 8,   // +3 % V0 mỗi 20 kẹo liền, tối đa 8 bậc
        ACC: 30,                           // tốc thật đuổi tốc đích +-30 đv/s^2 (mượt, bot nhìn trước đoán đúng)
        W: 46, H: 84, HS: 56,              // hộp va chạm: rộng, cao đứng (đỉnh mũ), cao khi trượt; hình cao ~111 kể kẹo mút trên mũ
        FOOT: 12,                           // nửa bề rộng bàn chân (đỡ trên nền)
        STEP: 6,                           // bậc nhỏ hơn thế coi như đi lên được (không tính đâm tường)
        PIT: 26,                           // tụt dưới mặt nền hơn thế = đã trong hố (không cứu bằng đâm tường)
        DEATH_Y: -150,                     // rơi tới đây = chết
        COYOTE: 0.08, JBUF: 0.10,          // nhảy trễ sau khi rời mép / nhớ lệnh nhảy bấm sớm trước khi chạm đất
        HP_MAX: 100, HIT: 40, INV: 2.0,    // máu, trừ mỗi va chạm, bất tử sau va chạm (nháy)
        DRAIN: 3,                          // máu tụt mỗi giây
        HEART: 25, REVIVE_HP: 100,
        GIANT_T: 6, GIANT_K: 1.6, DASH_T: 4.5, DASH_K: 1.7, MAGNET_T: 8, MAGNET_R: 260, POST_INV: 1.0,
        COMBO_GAP: 0.8,
        PTS: { c: 10, p: 30, B: 120, o: 0, h: 0, M: 50, G: 50, D: 50, smash: 40 },
        COIN: { o: 1, B: 0 },
        R: { c: 16, p: 17, B: 22, o: 16, h: 22, M: 24, G: 24, D: 24 },
        METER: 40,                         // 1 m = 40 đv (HUD quãng đường)
        HANG_CLEAR: 74,                    // vật treo: mép dưới cao hơn mặt nền
        OB: { r: [64, 40], b: [64, 40], T: [76, 160], H: [52, 2000] },  // [rộng, cao] chướng ngại
        // FEVER (bonus time): REPORT 3.1 Fever JumpSpeed 170 / Gravity 100 / DownSpeed -180 quy đổi x F
        FV_JUMP: 170 * 500 / 320, FV_G: 100 * 500 / 320, FV_DOWN: -180 * 500 / 320,
        FV_T: 6, FV_TOP: 250,              // thời lượng (REPORT không ghi), trần bay (chân, trên mặt đất)
        // map thiên đường (anh 02/12, học Bonus Time gốc: nền liền không hố, kín màn kẹo dạng lưới): thế giới sau FV_CUT đv (ngoài
        // màn lúc bay lên) bị thay bằng nền phẳng tới hết FEVER + FV_SAFE đv (đáp xuống an toàn, không hố / chướng ngại)
        FV_CUT: 1300, FV_SAFE: 1000, FV_GX: 56, FV_GY: 48, FV_ROWS: 7, FV_SEG: 8,     // FV_SEG: số cột mỗi khúc một kiểu xếp kẹo (07/12)
        FV_PTS: 50,                        // điểm mỗi chữ F-E-V-E-R
        ZAP_T: 1.2,                        // LEMON ZAP: phá chướng ngại trong quãng chạy 1,2 s phía trước (~560 đv ở tốc gốc)
        // dàn 15 hero (03/12)
        FLOAT_V: 150,                      // MALLOW lướt: rơi đều tối đa 150 đv/s (rơi thường tới 1800) — từ đỉnh nhảy 1 bay thêm ~0,6 s
        FROST_K: 0.7,                      // MINT FROST: bước vật lý / hẹn giờ x 0,7 (chậm màn 30 %), kẹo x2 điểm
        BUB_Y: 150, BUB_RISE: 6,           // BUBBLE ASTRO: chân ở làn trên 150 đv (trên chướng ngại cao 160 - hộp), tiến về làn 6 / s
        GOLD_RAIN: 6,                      // CAPTAIN Gold Rush: số xu mưa phía trước mỗi lần kích
        STAR_RATE: 4, STAR_N: 5,           // STAR SPRINKLE: sao / giây lúc mưa, kẹo mỗi sao
        CANNON_R: 900,                     // TOFFEE PARROT: tầm bắn chướng ngại phía trước (~1,9 s ở tốc gốc, trong màn)
        SPOUT_GAP: 3, ARMOR_T: 2, ARMOR_K: 1.5   // combo CLOUD SPOUT tối đa 1 lần / 3 s; CHOCO ARMOR điểm x1,5 trong 2 s
    };
    // hộp va chạm lấy từ bảng art SDKit.BOX (đổi art = sửa hộp ở đó); thiếu bảng (harness lõi) thì giữ số trên
    if (typeof SDKit !== 'undefined' && SDKit.BOX) {
        var BX = SDKit.BOX;
        C.W = BX.hero[0]; C.H = BX.hero[1]; C.HS = BX.hero[2];
        C.OB = { r: BX.r, b: BX.b, T: BX.T, H: [BX.H[0], BX.H[1]] };
        C.HANG_CLEAR = BX.H[2];
        C.R = BX.item;
    }

    /** Tốc đích theo combo (chưa nhân lướt): V0 x (1 + 0,03 x bậc), bậc = combo / 20 (tối đa 8). */
    function speedFor(combo) {
        return C.V0 * (1 + C.COMBO_ACC * Math.min(C.COMBO_LV, Math.floor(combo / C.COMBO_STEP)));
    }
    C.VMAX = speedFor(1e9);
    C.PET_R = 170;                     // bán kính hút kẹo của thú (nam châm vật phẩm 260)
    // hiệu ứng trung tính (không hero / thú / kho báu / boost): đúng bảng cảm giác gốc
    var NOM = { sk: null, pet: null, fvT: 0, hpAdd: 0, coinP: 0, candyP: 0, drainK: 1, magT: 0, giantT: 0, dashT: 0, heartK: 1,
                invT: 0, head: 0, energy: 0, magStart: 0, combo: '', comboGap: 0, hitK: 1, powK: 1, luck: 0 };

    function drainAt() { return C.DRAIN; }

    /** Một ván. seed: số nguyên (bộ ghép đoạn ngẫu nhiên tất định). o.noGen = true: harness tự nạp thế giới. */
    function Run(seed, o) {
        o = o || {};
        var M = this.M = o.mods || NOM;
        this.seed = seed | 0;
        this.floors = [];   // { x0, x1, y, solid, k: 'g' | 'b' | 'p' }  sắp theo x0
        this.obs = [];      // { k, x0, x1, y0, y1, hit, gone }
        this.items = [];    // { k, x, y, got, mag, cl: màu kẹo 0..4 theo nhóm đường kẹo }
        this.phr = 0;       // đếm nhóm (dải) đường kẹo đã nối: dải kế tiếp đổi màu (SDChunks)
        this.events = [];
        this.x = 0; this.x0 = 0; this.y = 0; this.vy = 0;
        this.ground = true; this.jumps = 0; this.slide = false; this.coyote = 0; this.jbuf = 0; this.stuck = false;
        this.hpMax = C.HP_MAX + M.hpAdd + M.energy; this.hp = this.hpMax; this.inv = 0; this.dead = ''; this.t = 0;
        this.giant = 0; this.dash = 0; this.magnet = 0;
        this.score = 0; this.candyPts = 0; this.coins = 0; this.candies = 0; this.meters = 0;
        this.combo = 0; this.comboT = 0; this.bestCombo = 0; this.hits = 0; this.smashed = 0;
        this.revives = 0;
        this.byHit = false;   // chết vì chướng ngại (hết máu ngay cú va) -> dáng bị đập + dậy sau đập (khác gục hết năng lượng)
        // kỹ năng hero / thú: hẹn giờ (giây chạy thường), đếm, trạng thái; skUsed / petUsed = số lần kích (harness, nhiệm vụ)
        this.skT = 0; this.skN = 0; this.jumpN = 0; this.skNext = M.sk && M.sk.k === 'dash' ? M.sk.every : 0; this.skUsed = 0;
        this.petT = 0; this.petUsed = 0; this.shield = 0; this.phase = 0; this.pmag = 0; this.coinF = 0; this.zapped = 0;
        var sk = M.sk ? M.sk.k : '';
        this.jumpsMax = sk === 'hop' ? 3 : 2;                         // COTTON CLOUD: nhảy ba
        this.glideMax = sk === 'float' ? M.sk.dur + (M.combo === 'mallow' ? 1 : 0) : 0;   // MALLOW: giây lướt mỗi lần bay
        this.glideT = this.glideMax; this.gliding = false;
        this.wob = sk === 'wobble' ? 1 : 0;                           // PUDDING: hồi sinh 1 lần / ván (trước phượng hoàng)
        this.gold = 0; this.frost = 0; this.bubble = 0; this.stars = 0; this.starAcc = 0; this.starI = 0;
        this.pmagK = 1; this.armorT = 0; this.spoutT = -99; this.hopN = 0; this.pairN = 0; this.pairShown = false;
        this.rs = (this.seed * 7919 + 101) >>> 0;                     // số ngẫu nhiên tất định của combo (vật phẩm sao ước)
        this.saves = M.pet && M.pet.k === 'cushion' ? M.pet.val : 0;
        this.reborn = M.pet && M.pet.k === 'rebirth' ? 1 : 0;
        this.headM = M.head;
        if (M.magStart > 0) this.magnet = M.magStart;
        this.lit = 0;       // bit chữ F-E-V-E-R đã ăn (0..31)
        this.fever = 0;     // giây bay còn lại
        this.ffloor = false;   // vừa hết FEVER: nền ảo y = 0 tới khi đứng lên nền thật
        this.fevers = 0;
        this.speed = C.V0; this.vBase = C.V0;
        this._fi = 0; this._oi = 0; this._ii = 0;
        this.fixSpeed = 0;  // harness: tốc độ cố định (kiểm đoạn ở 330 / 445 / 560)
        this.dry = false;   // true = bot mô phỏng trước: không đụng cờ chướng ngại / vật phẩm, chạm = dead 'hit'
        this.gen = o.noGen || typeof SDGen === 'undefined' ? null : new SDGen.Gen(this, this.seed);
        if (this.gen) this.gen.fill(this.x + 2400);
    }

    var RP = Run.prototype;

    RP.ev = function (t, a, b) { this.events.push({ t: t, a: a, b: b }); };

    /** Nạp một đoạn đã parse (SDChunks.parse) tại gốc X. Trả X cuối đoạn. Kẹo 'c' tô màu theo nhóm: (phr + nhóm) % 5. */
    RP.addChunk = function (ch, X, pick) {
        var i, f;
        for (i = 0; i < ch.floors.length; i++) {
            f = ch.floors[i];
            this.floors.push({ x0: X + f.x0, x1: X + f.x1, y: f.y, solid: f.solid, k: f.k });
        }
        for (i = 0; i < ch.obs.length; i++) {
            f = ch.obs[i];
            this.obs.push({ k: f.k, x0: X + f.x0, x1: X + f.x1, y0: f.y0, y1: f.y1, hit: false, gone: false });
        }
        for (i = 0; i < ch.items.length; i++) {
            f = ch.items[i];
            var k = pick ? pick(f.k) : f.k;
            if (!k) continue;
            var it = { k: k, x: X + f.x, y: f.y, got: false, mag: false, n: f.n || 0 };
            if (f.art) it.art = f.art;            // thuộc hình / chữ kẹo (SDChunks art): tim theo lịch không đổi vào đây
            if (f.art) it.ar = f.ar | 0;          // hàng trong hình (0 = dưới): hàng trên vẽ đè hàng dưới (kẹo xếp chồng như gốc)
            if (k === 'c') it.cl = f.cl !== undefined ? f.cl : (this.phr + (f.ph | 0)) % 5;   // hình / chữ (SDChunks art) có màu riêng
            this.items.push(it);
        }
        this.phr += ch.phN || 1;
        return X + ch.len;
    };

    /** Bỏ phần thế giới đã qua (gọi thưa: mỗi lần nối đoạn). Trả số phần tử đã bỏ (lớp hiển thị tự gỡ sprite theo x). */
    RP.prune = function (xMin) {
        var n = 0;
        while (this.floors.length && this.floors[0].x1 < xMin) { this.floors.shift(); n++; }
        while (this.obs.length && this.obs[0].x1 < xMin) { this.obs.shift(); n++; }
        while (this.items.length && this.items[0].x < xMin) { this.items.shift(); n++; }
        this._fi = 0; this._oi = 0; this._ii = 0;
        return n;
    };

    RP.k = function () { return this.giant > 0 ? C.GIANT_K : 1; };
    RP.boxH = function () { return (this.slide ? C.HS : C.H) * this.k(); };

    /** Mặt đỡ cao nhất dưới chân có đỉnh <= yTop (+ nền ảo y = 0 khi đang lướt). */
    RP.support = function (x, yTop) {
        var best = null, by = -1e9, F = this.floors, fw = C.FOOT * this.k();
        for (var i = this._fi; i < F.length; i++) {
            var f = F[i];
            if (f.x0 > x + fw) break;
            if (f.x1 < x - fw) continue;
            if (f.y <= yTop + 0.5 && f.y > by) { by = f.y; best = f; }
        }
        if ((this.dash > 0 || this.ffloor) && by < 0 && yTop >= -0.5) return DASH_FLOOR;
        return best;
    };
    var DASH_FLOOR = { x0: -1e9, x1: 1e9, y: 0, solid: false, k: 'v' };

    RP.hurt = function (n, why) {
        if (this.dry) { this.dead = 'hit'; return; }   // mô phỏng của bot: chạm là hỏng nhánh
        if (this.shield > 0) {                           // khiên kỹ năng: chặn trọn 1 va chạm (không mất máu, không mất combo)
            this.shield = 0; this.skT = 0; this.inv = C.INV + this.M.invT;
            this.ev('shield', why);
            if (this.M.combo === 'choco') {              // CHOCO ARMOR: nổ 5 kẹo + điểm x1,5 trong 2 s
                this.burst(this.x + 90, this.y + 40, 5, 'c');
                this.armorT = C.ARMOR_T;
                this.pair();
            }
            return;
        }
        this.hp -= n * this.M.hitK;                      // FLAN SNAIL: va chạm nhẹ hơn
        this.inv = C.INV + this.M.invT;
        this.hits++;
        this.combo = this.M.comboGap > 0 ? Math.floor(this.combo / 2) : 0;   // MALLOW HAMSTER: chỉ mất nửa chuỗi
        this.ev('hit', why);
        if (this.hp <= 0) { this.die('hp'); if (this.dead) this.byHit = true; }
    };

    RP.die = function (why) {
        if (this.dead) return;
        // hồi sinh LẦN LƯỢT (anh chốt 03/12): hết năng lượng lần 1 -> PUDDING (mức của PUDDING), lần 2 -> PHOENIX (mức của PHOENIX)
        if (!this.dry && why === 'hp' && this.wob > 0) { this.wobble(); return; }
        if (!this.dry && why === 'hp' && this.reborn > 0) {               // thú: sống lại 1 lần / ván với val x máu tối đa
            this.reborn = 0; this.petUsed++;
            this.hp = Math.max(1, this.hpMax * this.M.pet.val); this.inv = Math.max(this.inv, 2);
            this.ev('pet', 'rebirth');
            if (this.M.combo === 'lemon') {                                // THUNDERBIRD: sét phá mọi chướng ngại trên màn + Lemon Zap ngay
                this.zapRange(this.x - 60, this.x + 900);
                this.skT = this.M.sk.cd;
                this.pair();
            }
            return;
        }
        if (!this.dry && why === 'fall' && this.saves > 0 && this.relocate()) {   // thú: đỡ khỏi hố (val lần / ván) — cừu trước PUDDING
            this.saves--; this.petUsed++; this.inv = Math.max(this.inv, 2);
            this.ev('pet', 'cushion');
            if (this.M.combo === 'queen') {                                // ROYAL CUSHION: bật lên kèm vòng kẹo to + 1 s bất tử
                this.inv = Math.max(this.inv, 3);
                this.ring(this.x + 60, this.y - 40, 5, 'B');
                this.pair();
            }
            return;
        }
        if (!this.dry && why === 'fall' && this.wob > 0 && this.relocate()) { this.wobble(); return; }
        this.dead = why;
        this.deadT = 0; this.sunk = false;
        this.hp = Math.max(0, this.hp);
        this.ev('dead', why);
    };

    /** Sau khi chết (hết máu / chạm) mà đang trên không: trôi tới chậm dần + rơi theo trọng lực xuống mặt đỡ bên dưới rồi nằm
     *  (anh 02/12: chết giữa không trung thì lơ lửng). Trên hố: chìm xuống sông tới DEATH_Y (sunk: hồi sinh thì đặt lại như rơi hố). */
    RP.settle = function (dt) {
        if (this.ground || this.dry || this.dead === 'fall' || this.sunk || this.fever > 0) return;
        this.deadT = (this.deadT || 0) + dt;
        this.x += this.speed * dt * Math.max(0, 1 - this.deadT / 0.45);
        var prevY = this.y;
        this.y += this.vy * dt - 0.5 * C.G * dt * dt;
        this.vy = Math.max(-C.FALL_MAX, this.vy - C.G * dt);
        if (this.vy > 0) return;
        var s = this.support(this.x, prevY);
        if (s && this.y <= s.y + 0.01) { this.y = s.y; this.vy = 0; this.ground = true; this.ev('land'); }
        else if (!s && this.y < C.DEATH_Y) { this.y = C.DEATH_Y; this.vy = 0; this.sunk = true; }
    };

    /** Một bước cố định dt. inp = { jump: bool (vừa nhấn), slide: bool (đang giữ) }. */
    RP.step = function (dt, inp) {
        if (this.dead) { this.settle(dt); return; }
        this.t += dt;
        if (this.fever > 0) { this.stepFever(dt, inp); return; }
        // MINT FROST: chậm màn — đếm giờ thật, bước vật lý / hẹn giờ / tụt máu x FROST_K
        if (this.frost > 0) {
            if ((this.frost -= dt) <= 0) { this.frost = 0; this.ev('skill_end', 'frost'); }
            else dt *= C.FROST_K;
        }
        var F = this.floors, i, f;
        // con trỏ đầu danh sách (thế giới chỉ đi tới)
        while (this._fi < F.length && F[this._fi].x1 < this.x - 200) this._fi++;
        while (this._oi < this.obs.length && this.obs[this._oi].x1 < this.x - 200) this._oi++;
        while (this._ii < this.items.length && this.items[this._ii].x < this.x - 300) this._ii++;

        // tốc: đuổi tốc đích theo combo, CHỈ khi đứng trên nền (đang bay thì giữ tốc: cung nhảy đã bấm là cố định, người chơi +
        // bot đoán đúng chỗ rơi). Bot mô phỏng trước: combo giữ nguyên như lúc chụp trạng thái.
        if (this.ground) {
            var vt = speedFor(this.combo), dv = C.ACC * dt;
            this.vBase = this.vBase < vt ? Math.min(vt, this.vBase + dv) : Math.max(vt, this.vBase - dv);
        }
        if (this.headM > 0) { if (this.meters < this.headM) this.dash = Math.max(this.dash, 0.05); else this.headM = 0; }   // boost HEAD START
        this.speed = (this.fixSpeed || this.vBase) * (this.dash > 0 ? C.DASH_K : 1);
        var px = this.x, prevY = this.y, gk = this.k(), hw = C.W * 0.5 * gk;
        if (!this.stuck) this.x += this.speed * dt;
        this.meters = Math.floor((this.x - this.x0) / C.METER);

        // ---- nhảy (đệm bấm sớm + nhảy trễ sau mép); trong bong bóng không nhảy
        if (inp && inp.jump && this.bubble <= 0) this.jbuf = C.JBUF;
        if (this.coyote > 0) this.coyote -= dt;
        if (this.jbuf > 0) {
            if (this.ground || this.coyote > 0) {
                this.vy = C.JUMP_V; this.ground = false; this.coyote = 0; this.jumps = 1; this.jbuf = 0; this.slide = false;
                this.ev('jump'); this.onJump();
            } else if (this.jumps < this.jumpsMax && !this.stuck) {
                var third = this.jumps >= 2;                                    // COTTON CLOUD: lần nhảy thứ 3 trên không
                this.vy = third ? C.DJUMP_V * Math.sqrt(this.M.sk.x || 1) : C.DJUMP_V; this.jumps = Math.max(2, this.jumps + 1); this.jbuf = 0;
                this.ev('djump', third ? 3 : 2); this.onJump();
                if (third) this.onHop();
            } else this.jbuf -= dt;
        }
        var wasSlide = this.slide;
        this.slide = !!(inp && inp.slide) && this.ground && this.bubble <= 0;
        if (this.slide && !wasSlide) this.ev('slide');

        // ---- rơi / đứng
        if (this.bubble > 0) {                                // BUBBLE ASTRO: trôi về làn trên, không trọng lực, không nhảy / trượt
            this.ground = false; this.slide = false; this.jumps = 1; this.vy = 0; this.coyote = 0; this.jbuf = 0;
            this.y += (C.BUB_Y - this.y) * Math.min(1, dt * C.BUB_RISE);
        } else if (!this.ground) {
            // MALLOW: GIỮ nhảy lúc đang rơi -> lướt rơi đều FLOAT_V tới khi hết glideT (nạp lại khi chạm đất)
            if (this.glideT > 0 && inp && inp.hold && this.vy <= 0) {
                this.vy = Math.max(this.vy - C.G * dt, -C.FLOAT_V);
                this.y += this.vy * dt;
                this.glideT -= dt;
                if (!this.gliding) {
                    this.gliding = true; this.skUsed++; this.ev('skill', 'float');
                    if (this.M.combo === 'mallow') this.pair();
                }
                if (this.M.combo === 'mallow') this.pmag = Math.max(this.pmag, dt * 2);   // BUBBLE TROUBLE: hút kẹo lúc lướt
            } else {
                if (this.gliding) { this.gliding = false; this.ev('skill_end', 'float'); }
                this.y += this.vy * dt - 0.5 * C.G * dt * dt;     // trọng lực đều: tích phân đúng (đỉnh không lệch theo dt)
                this.vy -= C.G * dt;
                if (this.vy < -C.FALL_MAX) this.vy = -C.FALL_MAX;
            }
            if (this.vy <= 0) {
                var s = this.support(this.x, prevY);
                if (s && this.y <= s.y + 0.01) {               // 0,01: sai số dấu phẩy động đúng lúc chạm (đủ 0,5 s bay)
                    this.y = s.y; this.vy = 0; this.ground = true; this.jumps = 0; this.stuck = false;
                    this.glideT = this.glideMax;
                    if (this.gliding) { this.gliding = false; this.ev('skill_end', 'float'); }
                    this.ev('land');
                    if (this.jbuf > 0) {          // bấm sớm: bật lại ngay
                        this.vy = C.JUMP_V; this.ground = false; this.jumps = 1; this.jbuf = 0; this.ev('jump'); this.onJump();
                    }
                }
            }
        } else {
            var s2 = this.support(this.x, this.y);
            if (!s2 || s2.y < this.y - 0.5) {     // chạy khỏi mép
                this.ground = false; this.coyote = C.COYOTE; this.jumps = 0; this.vy = 0;
                if (this.slide) this.slide = false;
            } else this.y = s2.y;
        }

        // ---- tường (mép trái nền đặc cao hơn chân): bậc nhỏ đi lên, cao hơn = đâm (trừ máu) rồi đẩy lên mặt;
        //      đang trong hố (tụt sâu) = kẹt, rơi tiếp tới chết
        var r0 = px + hw, r1 = this.x + hw;
        for (i = this._fi; i < F.length; i++) {
            f = F[i];
            if (f.x0 > r1) break;
            if (!f.solid || f.x0 < r0 - 0.01 || f.x0 > r1) continue;
            if (this.y >= f.y - C.STEP) { if (this.y < f.y) { this.y = f.y; this.vy = 0; this.ground = true; this.jumps = 0; } continue; }
            if (this.y < -C.PIT && this.dash <= 0 && this.bubble <= 0) { this.stuck = true; this.x = f.x0 - hw - 0.5; continue; }
            this.y = f.y; this.vy = 0; this.ground = true; this.jumps = 0;
            if (this.giant > 0 || this.dash > 0) this.ev('wall', 0);
            else if (this.inv <= 0 && this.phase <= 0 && this.bubble <= 0) { this.ev('wall', 1); this.hurt(C.HIT, 'wall'); }
            else this.ev('wall', 0);
            if (this.dead) return;
        }

        if (this.ffloor && this.ground) {
            var sr = this.support(this.x, this.y);
            if (sr !== DASH_FLOOR) this.ffloor = false;
        }
        if (this.y < C.DEATH_Y) { this.die('fall'); return; }

        // ---- chướng ngại
        gk = this.k(); hw = C.W * 0.5 * gk;
        var bx0 = this.x - hw, bx1 = this.x + hw, by0 = this.y, by1 = this.y + this.boxH();
        var O = this.obs, power = this.giant > 0 || this.dash > 0;
        for (i = this._oi; i < O.length; i++) {
            var ob = O[i];
            if (ob.x0 > bx1) break;
            if (ob.gone || ob.x1 < bx0 || ob.y0 >= by1 || ob.y1 <= by0) continue;
            if (this.bubble > 0) continue;                 // bong bóng: miễn thương
            if (this.phase > 0) {                          // kỹ năng xuyên: đi qua chướng ngại
                if (this.M.combo === 'soda' && !this.dry && !ob.fz) { ob.fz = 1; this.burst((ob.x0 + ob.x1) * 0.5 + 60, ob.y1, 2, 'c'); this.pair(); }   // FIZZY POP
                continue;
            }
            if (this.dry) { if (!power && this.inv <= 0) { this.dead = 'hit'; return; } continue; }
            if (power) {
                ob.gone = true; this.smashed++; this.addPts(C.PTS.smash, false);
                this.ev('smash', ob);
                if (this.dash > 0 && this.M.combo === 'imp') { this.burst((ob.x0 + ob.x1) * 0.5 + 60, ob.y1, 3, 'c'); this.pair(); }   // DRAGON DASH
            } else if (this.inv <= 0 && !ob.hit) {
                ob.hit = true;
                this.hurt(C.HIT, ob.k);
                if (this.dead) return;
            }
        }

        // ---- vật phẩm (+ nam châm hút); bot mô phỏng (dry) bỏ qua
        if (this.bubble > 0) this.pmag = Math.max(this.pmag, dt * 2);   // bong bóng hút kẹo hai làn
        var I = this.items, cx = this.x, cy = this.y + this.boxH() * 0.5, magR = this.magnet > 0 ? C.MAGNET_R : (this.pmag > 0 ? C.PET_R * this.pmagK : 0);
        for (i = this.dry ? I.length : this._ii; i < I.length; i++) {
            var it = I[i];
            if (it.got) continue;
            if (it.x > this.x + C.MAGNET_R + 40) break;
            // bong bóng (làn trên) hút cả tim + chữ FEVER trên đường bên dưới (không thì kỹ năng làm mất bình máu / chữ)
            if (magR > 0 && !it.mag && (it.k === 'c' || it.k === 'p' || it.k === 'o' || it.k === 'B' || it.k === 'S' ||
                                       (this.bubble > 0 && (it.k === 'h' || it.k === 'L')))) {
                var dx = it.x - cx, dy = it.y - cy;
                if (dx > -80 && dx < magR && dy > -magR && dy < magR) it.mag = true;
            }
            if (it.mag) {
                var ddx = cx - it.x, ddy = cy - it.y, dd = Math.sqrt(ddx * ddx + ddy * ddy), v = Math.max(900, this.speed * 2.4) * dt;
                if (dd <= v + 4) { it.x = cx; it.y = cy; } else { it.x += ddx / dd * v; it.y += ddy / dd * v; }
            }
            var r = C.R[it.k] || 14;
            if (it.x + r < bx0 || it.x - r > bx1 || it.y + r < by0 || it.y - r > by1) continue;
            this.collect(it);
        }

        // ---- kỹ năng hero / thú (hẹn giờ chạy thường)
        if (this.M.sk || this.M.pet) { this.tick(dt); if (this.dead) return; }
        // ---- máu, hẹn giờ
        if (!this.dry && !(this.frost > 0 && this.M.combo === 'frost')) this.hp -= C.DRAIN * this.M.drainK * dt;   // DEEP FREEZE: không tụt
        if (this.inv > 0) this.inv -= dt;
        if (this.armorT > 0) this.armorT -= dt;
        if (!this.dry && this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
        if (this.magnet > 0 && (this.magnet -= dt) <= 0) { this.magnet = 0; this.ev('power_end', 'M'); }
        if (this.giant > 0 && (this.giant -= dt) <= 0) { this.giant = 0; this.inv = Math.max(this.inv, C.POST_INV); this.ev('power_end', 'G'); }
        if (this.dash > 0) {
            this.dash -= dt;
            if (this.dash <= 0) {
                var sp = this.support(this.x, this.y);
                if (sp === DASH_FLOOR) this.dash = 0.02;                          // đang lướt trên hố: chờ tới nền thật
                else { this.dash = 0; this.inv = Math.max(this.inv, C.POST_INV); this.ev('power_end', 'D'); }
            }
        }
        if (this.hp <= 0 && !this.dry) this.die('hp');
        this.score = this.candyPts + this.meters;
    };

    RP.addPts = function (n, combo) {
        if (combo) {
            this.combo++;
            this.comboT = this.M.comboGap || C.COMBO_GAP;        // MALLOW HAMSTER: chuỗi giữ lâu hơn
            if (this.combo > this.bestCombo) this.bestCombo = this.combo;
            if (this.combo % 25 === 0) this.ev('combo', this.combo);
        }
        var mul = combo ? Math.min(3, 1 + Math.floor(this.combo / 25) * 0.5) : 1;
        if (combo && this.frost > 0) mul *= 2;                          // MINT FROST: kẹo x2 điểm
        if (combo && this.bubble > 0) mul *= 2;                         // BUBBLE ASTRO (03/12): kẹo trong bong bóng x2 điểm
        if (this.armorT > 0) mul *= C.ARMOR_K;                          // CHOCO ARMOR: điểm x1,5
        this.candyPts += Math.round(n * mul * (1 + this.M.candyP));
    };

    RP.collect = function (it) {
        it.got = true;
        var k = it.k;
        if (k === 'c' || k === 'p' || k === 'B') {
            this.candies++; this.addPts(C.PTS[k], true); this.ev('candy', it);
            if (k === 'B' && this.M.sk && this.M.sk.k === 'royal' && !this.dry) { this.skUsed++; this.addCoins(this.M.sk.val); }   // kẹo to thành xu vàng
        }
        else if (k === 'S') {                                           // STAR SPRINKLE: sao = 5 kẹo
            for (var q = 0; q < C.STAR_N; q++) { this.candies++; this.addPts(C.PTS.c, true); }
            this.ev('candy', it);
        }
        else if (k === 'o') { this.addCoins(C.COIN.o); this.ev('coin', it); }
        else if (k === 'h') { this.hp = Math.min(this.hpMax, this.hp + C.HEART * this.M.heartK); this.ev('heart', it); }
        else if (k === 'M') { this.magnet = (C.MAGNET_T + this.M.magT) * this.M.powK; this.addPts(C.PTS.M, false); this.ev('power', it); }
        else if (k === 'G') { this.giant = (C.GIANT_T + this.M.giantT) * this.M.powK; this.addPts(C.PTS.G, false); this.ev('power', it); }
        else if (k === 'D') { this.dash = (C.DASH_T + this.M.dashT) * this.M.powK; this.addPts(C.PTS.D, false); this.ev('power', it); }
        else if (k === 'L') {
            this.addPts(C.FV_PTS, false);
            this.lit |= 1 << it.n;
            this.ev('letter', it);
            if (this.lit === 31 && !this.dry) this.startFever();
        }
    };

    /**
     * Vào FEVER: bay FV_T giây. Dọn chướng ngại + vật phẩm trong quãng bay (+ 700 đv đáp xuống), rải kẹo theo sóng để lái lên
     * xuống nhặt. Sự kiện 'fever' mang danh sách vật phẩm bị bỏ (lớp hiển thị trả sprite).
     */
    RP.startFever = function () {
        var fvT = this.fevDur(), x0 = this.x, xe = this.x + (this.fixSpeed || this.vBase) * fvT, x1 = xe + C.FV_SAFE, i;
        var xc = x0 + C.FV_CUT, cut = !this.dry && this.gen && xe > xc;
        if (this.gen) this.gen.fill(cut ? xc + 10 : x1 + 800);
        var I = this.items, keep = [], drop = [], pat = [], n = 0;
        if (cut) {
            // thay thế giới phía trước (ngoài màn): nền phẳng [xc, xe + FV_SAFE], bộ ghép nối tiếp từ đó
            var F = this.floors, nf = [];
            for (i = 0; i < F.length; i++) {
                if (F[i].x0 >= xc) continue;
                if (F[i].x1 > xc) F[i].x1 = xc;
                nf.push(F[i]);
            }
            nf.push({ x0: xc, x1: x1, y: 0, solid: true, k: 'g' });
            this.floors = nf;
            var O = this.obs, no = [];
            for (i = 0; i < O.length; i++) if (O[i].x0 < xc) no.push(O[i]);
            this.obs = no;
            this._fi = 0; this._oi = 0;
            this.gen.end = x1;
            this.cutX = xc;
        }
        for (i = 0; i < this.obs.length; i++) {
            var o = this.obs[i];
            if (o.x1 > x0 && o.x0 < x1) o.gone = true;
        }
        for (i = 0; i < I.length; i++) {
            var it = I[i];
            if (it.x > x0 + 20 && (it.x < x1 || cut) && !it.got) { it.dropped = true; drop.push(it); } else keep.push(it);
        }
        // kín màn kẹo dạng lưới như Bonus Time gốc (FV_ROWS hàng từ sát nền tới trần bay). 07/12 (anh: "theme fever nhiều cách xếp kẹo
        // hơn"): mỗi khúc FV_SEG cột một kiểu xếp (FV_PATS: lưới cũ, sọc cầu vồng, chéo, kim cương, trái tim, sóng vàng), thứ tự xoay
        // theo lần FEVER; mọi kiểu kín ô như lưới cũ (mật độ giữ), tỉ lệ kẹo vàng ~0,15-0,3
        var GX = C.FV_GX, GY = C.FV_GY, R = C.FV_ROWS, NP = FV_PATS.length;
        for (var x = x0 + 300; x < xe - 120; x += GX) {
            var seg = Math.floor(n / C.FV_SEG), j = n % C.FV_SEG, pf = FV_PATS[(seg + this.fevers * 2) % NP];
            for (var r = 0; r < R; r++) {
                var c = pf(j, r, n);
                if (!c) continue;
                var it2 = { k: c[0], x: x, y: 26 + r * GY, got: false, mag: false };
                if (c[1] !== undefined) it2.cl = c[1];
                pat.push(it2);
            }
            n++;
        }
        // dải kẹo trên nền đáp (an toàn)
        for (x = xe + 80; x < x1 - 120; x += GX) pat.push({ k: 'c', x: x, y: 18, got: false, mag: false });
        // trộn theo x (lõi duyệt vật phẩm theo x tăng dần)
        var out = [], a = 0, b = 0;
        while (a < keep.length || b < pat.length) {
            if (b >= pat.length || (a < keep.length && keep[a].x <= pat[b].x)) out.push(keep[a++]); else out.push(pat[b++]);
        }
        this.items = out;
        this._ii = 0;
        this.fever = fvT; this.fevers++; this.lit = 0;
        if (this.gen) this.gen.nextL = 0;
        this.ground = false; this.slide = false; this.jumps = 2; this.jbuf = 0; this.coyote = 0;
        this.vy = C.FV_JUMP; this.dash = 0; this.giant = 0;
        this.bubble = 0; this.frost = 0; this.stars = 0; this.gliding = false;   // kỹ năng có thời lượng dừng khi vào FEVER
        this.ev('fever', drop);
    };

    /**
     * Kiểu xếp kẹo FEVER: f(j cột trong khúc 0..FV_SEG-1, r hàng 0 = sát nền .. 6, n cột toàn cục) -> [loại, màu kẹo dẻo cl 0-4
     * (đỏ / vàng / xanh lá / xanh dương / tím)] | null (bỏ ô). 'p' gấu vàng, 'B' kẹo mút to 30 đv (bỏ ô trên / dưới), 'o' xu.
     */
    var HEART = ['.......', '...X...', '..XXX..', '.XXXXX.', 'XXXXXXX', 'XXXXXXX', '.XX.XX.'];     // hàng 0 (dưới) -> 6 (trên)
    var FV_PATS = [
        function (j, r, n) {                 // lưới cũ (02/12): hàng 2, 5 gấu vàng, kẹo mút to giữa, xu trên cùng
            if (n % 10 === 5 && r === 3) return ['B'];
            if (n % 10 === 5 && (r === 2 || r === 4)) return null;
            if (n % 5 === 0 && r === 6) return ['o'];
            return [r % 3 === 2 ? 'p' : 'c'];
        },
        function (j, r) {                    // sọc cầu vồng ngang, gấu vàng giữa + chấm đôi
            if (j === 7 && r === 6) return ['o'];
            if (r === 3 || (j % 2 === 0 && (r === 1 || r === 5))) return ['p'];
            return ['c', [0, 1, 2, 3, 4, 0, 1][r]];
        },
        function (j, r) {                    // chéo cầu vồng, đường gấu vàng chéo
            if (j === 0 && r === 6) return ['o'];
            if ((j + r) % 4 === 0) return ['p'];
            return ['c', (j - r + 70) % 5];
        },
        function (j, r) {                    // kim cương: kẹo mút to giữa, vòng gấu vàng, nền tím
            var d = Math.abs(j - 3) + Math.abs(r - 3);
            if (j === 7) return r % 2 ? ['p'] : ['c', 4];
            if (d === 0) return ['B'];
            if (d === 1) return null;
            if (d === 2) return ['p'];
            return ['c', d === 3 ? 0 : 4];
        },
        function (j, r) {                    // trái tim đỏ trên nền xanh, đáy gấu vàng
            if (j === 7) return r === 6 ? ['o'] : ['c', 3];
            if (HEART[r].charAt(j) === 'X') return ['c', 0];
            return r === 0 ? ['p'] : ['c', 3];
        },
        function (j, r) {                    // sóng: dải gấu vàng uốn lượn, kẹo xanh lá / vàng xen cột
            var w = Math.round(3 + 2.6 * Math.sin(j / 8 * 2 * Math.PI));
            if (r === w) return ['p'];
            if (r === 6 && j === 2) return ['o'];
            return ['c', Math.abs(r - w) === 1 ? 1 : 2];
        }
    ];

    /** Một bước khi đang bay FEVER (không chướng ngại, không tụt máu; chạm = bay lên, thả = rơi chậm). */
    RP.stepFever = function (dt, inp) {
        while (this._ii < this.items.length && this.items[this._ii].x < this.x - 300) this._ii++;
        this.speed = this.fixSpeed || this.vBase;
        this.x += this.speed * dt;
        this.meters = Math.floor((this.x - this.x0) / C.METER);
        if (inp && inp.jump) { this.vy = C.FV_JUMP; this.ev('fly'); }
        this.y += this.vy * dt - 0.5 * C.FV_G * dt * dt;
        this.vy -= C.FV_G * dt;
        if (this.vy < C.FV_DOWN) this.vy = C.FV_DOWN;
        if (this.y < 0) { this.y = 0; if (this.vy < 0) this.vy = 0; }
        if (this.y > C.FV_TOP) { this.y = C.FV_TOP; if (this.vy > 0) this.vy = 0; }
        var hw = C.W * 0.5, bx0 = this.x - hw, bx1 = this.x + hw, by0 = this.y, by1 = this.y + C.H, I = this.items;
        for (var i = this.dry ? I.length : this._ii; i < I.length; i++) {
            var it = I[i];
            if (it.got) continue;
            if (it.x > bx1 + 40) break;
            var r = C.R[it.k] || 14;
            if (it.x + r < bx0 || it.x - r > bx1 || it.y + r < by0 || it.y - r > by1) continue;
            this.collect(it);
        }
        if (this.inv > 0) this.inv -= dt;
        if (!this.dry && this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
        this.fever -= dt;
        if (this.fever <= 0) {
            this.fever = 0; this.ffloor = true; this.jumps = 1;
            this.inv = Math.max(this.inv, C.POST_INV);
            this.ev('fever_end');
        }
        this.score = this.candyPts + this.meters;
    };

    /**
     * Hồi sinh (rewarded, 1 lần / ván): máu HEAL, bất tử 3 s. Chết vì hố: đặt lại trên đoạn nền phẳng >= 6 ô phía trước
     * (rơi nhẹ xuống), gỡ chướng ngại 10 ô đầu. Trả true nếu đặt được.
     */
    RP.revive = function () {
        if (!this.dead) return false;
        var why = this.dead;
        this.dead = ''; this.stuck = false; this.revives++; this.byHit = false;
        this.hp = this.hpMax * C.REVIVE_HP / C.HP_MAX; this.inv = 3.0; this.combo = 0;
        if ((why === 'fall' || this.sunk) && !this.relocate()) { this.dead = why; return false; }
        this.sunk = false;
        this.ev('revive', why);
        return true;
    };

    /** Đặt lại người chạy trên đoạn nền phẳng >= 6 ô phía trước (rơi nhẹ xuống), gỡ chướng ngại 10 ô đầu. Trả false nếu không có. */
    RP.relocate = function () {
        var F = this.floors, best = null;
        for (var i = 0; i < F.length; i++) {
            var f = F[i];
            if (f.k !== 'g' || f.x1 - Math.max(f.x0, this.x) < 6 * C.CELL) continue;
            if (f.x1 < this.x + 40) continue;
            best = f; break;
        }
        if (!best) return false;
        this.stuck = false;
        this.x = Math.max(best.x0 + C.CELL, this.x + C.CELL);
        this.y = best.y + 150; this.vy = 0; this.ground = false; this.jumps = 1;
        for (var j = 0; j < this.obs.length; j++) {
            var o = this.obs[j];
            if (o.x1 > this.x - 40 && o.x0 < this.x + 10 * C.CELL) o.gone = true;
        }
        this._fi = this._oi = this._ii = 0;
        return true;
    };

    /** Thời lượng FEVER: gốc + kho báu + kỹ năng hoàng hậu. */
    RP.fevDur = function () {
        return C.FV_T + this.M.fvT + (this.M.sk && this.M.sk.k === 'royal' ? this.M.sk.dur : 0);
    };

    /** Cộng xu (kho báu +% cộng dồn phần lẻ, xu nhận = phần nguyên). */
    RP.addCoins = function (n) {
        this.coinF += n * (1 + this.M.coinP) * (this.gold > 0 ? 2 : 1);   // CAPTAIN Gold Rush: xu x2
        this.coins = Math.floor(this.coinF + 1e-9);
    };

    /** Mỗi lần nhảy (nhảy 1 / đôi): kỹ năng nảy rải val kẹo mỗi lần nhảy thứ `every`. */
    RP.onJump = function () {
        var S = this.M.sk;
        this.jumpN++;
        if (!S || S.k !== 'bounce') return;
        this.skN++;
        if (this.skN % S.every === 0 && !this.dry) {
            this.skUsed++;
            var hb = this.M.combo === 'gummy';                 // HONEY BOUNCE: +2 kẹo, ong hút ngay
            this.spawnArc(S.val + (hb ? 2 : 0));
            if (hb) { this.pmag = Math.max(this.pmag, 1.5); this.pair(); }
            this.ev('skill', 'bounce');
        }
    };

    /** COTTON CLOUD: lần nhảy thứ 3 — rắc val kẹo phía trước; combo CLOUD SPOUT: 3 kẹo gần nhất thành kẹo to (tối đa 1 lần / 3 s). */
    RP.onHop = function () {
        var S = this.M.sk;
        this.hopN++;
        if (this.dry) return;
        this.skUsed++;
        if (S.val > 0) this.burst(this.x + 120, this.y + 30, S.val, 'c');
        this.ev('skill', 'hop');
        if (this.M.combo === 'cloud' && this.t - this.spoutT >= C.SPOUT_GAP) {
            var L = this.bigify(3);
            if (L.length) { this.spoutT = this.t; this.ev('pet', 'bigcandy', L); this.pair(); }
        }
    };

    /** Combo ẩn kích: đếm + báo LẦN ĐẦU trong ván ('pair', lớp hiển thị hiện chữ "COMBO: <tên>!"). */
    RP.pair = function () {
        if (this.dry) return;
        this.pairN++;
        if (!this.pairShown) { this.pairShown = true; this.ev('pair', this.M.combo); }
    };

    /** Số ngẫu nhiên tất định 0..1 (combo, không đụng bộ ghép đoạn). */
    RP.rnd = function () {
        this.rs = (this.rs * 1103515245 + 12345) >>> 0;
        return (this.rs >>> 8) / 16777216;
    };

    /** Nổ n vật phẩm k ('c' kẹo / 'o' xu / 'B' kẹo to) thành vòng cung thấp trước x (cao y..y + 40, không dưới 24). */
    RP.burst = function (x, y, n, k) {
        var add = [], y0 = Math.max(24, Math.min(200, y));
        for (var i = 0; i < n; i++) {
            var u = n > 1 ? i / (n - 1) : 0.5;
            var it = { k: k, x: x + i * 34, y: y0 + 40 * Math.sin(u * Math.PI), got: false, mag: false, n: 0 };
            if (k === 'c') it.cl = (this.phr + i) % 5;
            add.push(it);
        }
        this.insertItems(add);
        return add;
    };

    /** Vòng n vật phẩm k quanh (x, y) (ROYAL CUSHION: kẹo to). */
    RP.ring = function (x, y, n, k) {
        var add = [];
        for (var i = 0; i < n; i++) {
            var a = Math.PI * (0.15 + 0.7 * (n > 1 ? i / (n - 1) : 0.5));
            add.push({ k: k, x: x + 120 + Math.cos(a) * 70, y: Math.max(24, y + 60 + Math.sin(a) * 60), got: false, mag: false, n: 0 });
        }
        this.insertItems(add);
    };

    /** n kẹo thường gần nhất phía trước (ngoài hình / chữ kẹo) thành kẹo to. Trả danh sách đã đổi. */
    RP.bigify = function (n) {
        var I = this.items, out = [];
        for (var i = this._ii; i < I.length && out.length < n; i++) {
            var it = I[i];
            if (it.x < this.x + 60) continue;
            if (it.x > this.x + 900) break;
            if (it.got || it.k !== 'c' || it.art) continue;
            it.k = 'B'; out.push(it);
        }
        return out;
    };

    /** PUDDING Wobble Revive: hồi val x năng lượng tối đa (rơi hố: giữ năng lượng nếu đang cao hơn); DOUBLE WOBBLE: + khiên caramel. */
    RP.wobble = function () {
        this.wob = 0; this.skUsed++;
        this.hp = Math.max(1, this.hp, this.hpMax * this.M.sk.val); this.inv = Math.max(this.inv, 2);
        this.ev('skill', 'wobble');
        if (this.M.combo === 'pudding') { this.shield = 1; this.pair(); }
    };

    /** TOFFEE PARROT: chướng ngại gần nhất phía trước trong tầm (null = không có). */
    RP.cannonTarget = function () {
        var O = this.obs;
        for (var i = this._oi; i < O.length; i++) {
            var o = O[i];
            if (o.gone || o.x0 < this.x + 40) continue;
            if (o.x0 > this.x + C.CANNON_R) break;
            return o;
        }
        return null;
    };

    /** Bắn đại bác kẹo vào chướng ngại o: phá (+ điểm phá), nổ val kẹo (coins: thành xu — combo BROADSIDE). */
    RP.cannon = function (o, coins) {
        o.gone = true; this.smashed++; this.petUsed++;
        this.addPts(C.PTS.smash, false);
        this.ev('pet', 'cannon', o);
        this.burst((o.x0 + o.x1) * 0.5 - 20, o.y0 > 10 ? o.y0 - 40 : 40, this.M.pet.val, coins ? 'o' : 'c');
    };

    /** Phá mọi chướng ngại trong [x0, x1] (THUNDERBIRD). */
    RP.zapRange = function (x0, x1) {
        var O = this.obs, n = 0;
        for (var i = 0; i < O.length; i++) {
            var o = O[i];
            if (o.gone || o.x1 < x0 || o.x0 > x1) continue;
            o.gone = true; n++; this.smashed++; this.zapped++;
            this.addPts(C.PTS.smash, false);
            this.ev('zap', o);
        }
        return n;
    };

    /** STAR SPRINKLE: một sao kẹo rơi xuống trước mặt (cao xoay vòng 4 làn với tới được). */
    RP.dropStar = function () {
        var ys = [40, 95, 150, 70, 125], x = this.x + 360 + (this.starI % 3) * 48;
        this.insertItems([{ k: 'S', x: x, y: ys[this.starI % ys.length], got: false, mag: false, n: 0, drop: 1 }]);
        this.starI++;
    };

    /** Rải n kẹo thành vòng cung phía trước (cao hơn chân 60-100 đv). */
    RP.spawnArc = function (n) {
        var add = [], y0 = Math.max(0, this.y);
        for (var i = 0; i < n; i++) {
            var u = n > 1 ? i / (n - 1) : 0.5;
            add.push({ k: i === n - 1 ? 'p' : 'c', x: this.x + 140 + i * 34, y: y0 + 60 + 40 * Math.sin(u * Math.PI), got: false, mag: false, n: 0 });
        }
        this.insertItems(add);
    };

    /** Chép thêm vật phẩm vào danh sách (giữ thứ tự x tăng dần). */
    RP.insertItems = function (add) {
        if (!add.length) return;
        add.sort(function (a, b) { return a.x - b.x; });
        var I = this.items, out = [], a = 0, b = 0;
        while (a < I.length || b < add.length) {
            if (b >= add.length || (a < I.length && I[a].x <= add[b].x)) out.push(I[a++]); else out.push(add[b++]);
        }
        this.items = out;
        this._ii = 0;
    };

    /** Kỹ năng phù thuỷ: chướng ngại trong quãng chạy dur giây phía trước thành kẹo to. Trả số đã biến. */
    RP.sweeten = function (dur) {
        var x0 = this.x + 40, x1 = this.x + (this.fixSpeed || this.vBase) * dur, O = this.obs, add = [], n = 0;
        for (var i = 0; i < O.length; i++) {
            var o = O[i];
            if (o.gone || o.x1 < x0 || o.x0 > x1) continue;
            o.gone = true; n++;
            add.push({ k: 'B', x: (o.x0 + o.x1) * 0.5, y: o.y0 > 10 ? Math.max(24, o.y0 - 30) : Math.max(24, (o.y1 - o.y0) * 0.5),
                       got: false, mag: false, n: 0 });
            this.ev('sweet', o);
        }
        this.insertItems(add);
        return n;
    };

    /** Kỹ năng LEMON ZAP: tia điện phá mọi chướng ngại trong quãng chạy t giây phía trước (+ điểm phá như khổng lồ). Trả số đã phá. */
    RP.zap = function (t) {
        var x0 = this.x + 20, x1 = this.x + (this.fixSpeed || this.vBase) * t, O = this.obs, n = 0;
        for (var i = 0; i < O.length; i++) {
            var o = O[i];
            if (o.gone || o.x1 < x0 || o.x0 > x1) continue;
            o.gone = true; n++; this.smashed++; this.zapped++;
            this.addPts(C.PTS.smash, false);
            this.ev('zap', o);
        }
        return n;
    };

    /** Cho chữ F-E-V-E-R còn thiếu đầu tiên (thú cú mèo). */
    RP.giveLetter = function () {
        if (this.lit === 31) return;
        for (var q = 0; q < 5; q++) if (!(this.lit & (1 << q))) break;
        this.collect({ k: 'L', n: q, x: this.x, y: this.y + 60, got: false, mag: false });
    };

    /** Hẹn giờ kỹ năng hero + năng lực thú (mỗi bước chạy thường). */
    RP.tick = function (dt) {
        var S = this.M.sk, P = this.M.pet;
        if (S) {
            var k = S.k;
            if (k === 'dash') {
                if (this.meters >= this.skNext) { this.skNext += S.every; this.dash = Math.max(this.dash, S.dur); this.skUsed++; this.ev('skill', k); }
            } else if (k === 'shield') {
                if (!this.shield && (this.skT += dt) >= S.cd) { this.shield = 1; this.skT = 0; this.skUsed++; this.ev('skill', k); }
            } else if (k === 'phase' || k === 'sweet' || k === 'heart' || k === 'zap' || k === 'gold' || k === 'frost' || k === 'bubble' || k === 'stars') {
                if ((this.skT += dt) >= S.cd) {
                    this.skT = 0; this.skUsed++;
                    if (k === 'phase') this.phase = S.dur;
                    else if (k === 'heart') {                                                       // PEACHY: hồi năng lượng theo nhịp
                        this.hp = Math.min(this.hpMax, this.hp + S.val);
                        if (this.M.combo === 'peachy') { this.petT += 2; this.pair(); }              // TWIN HEARTS: rùa hồi sớm 2 s
                    }
                    else if (k === 'zap') { this.pmag = Math.max(this.pmag, S.dur); if (!this.dry) this.zap(C.ZAP_T); }   // LEMON ZAP
                    else if (k === 'gold') {                                                        // CAPTAIN: xu x2 + mưa xu
                        this.gold = S.dur;
                        if (!this.dry) {
                            this.burst(this.x + 300, 30, C.GOLD_RAIN, 'o');
                            var bt = this.M.combo === 'captain' ? this.cannonTarget() : null;       // BROADSIDE: vẹt bắn ngay, kẹo thành xu
                            if (bt) { this.cannon(bt, true); this.petT = 0; this.pair(); }
                        }
                    }
                    else if (k === 'frost') { this.frost = S.dur; if (this.M.combo === 'frost') this.pair(); }   // MINT FROST (DEEP FREEZE)
                    else if (k === 'bubble') {                                                      // BUBBLE ASTRO
                        this.bubble = S.dur; this.slide = false; this.gliding = false; this.stuck = false;   // trong hố cũng được nhấc lên
                        this.pmagK = this.M.combo === 'astro' ? 1.5 : 1;                             // TWIN BUBBLE: hút rộng x1,5
                        if (this.M.combo === 'astro') this.pair();
                    }
                    else if (k === 'stars') { this.stars = S.dur; this.starAcc = 1; }                // STAR SPRINKLE: sao đầu rơi ngay
                    else if (!this.dry) {
                        this.sweeten(S.dur);
                        if (this.M.combo === 'lolli') { this.giveLetter(); this.pair(); }            // NIGHT SPELL: cú mang thêm 1 chữ
                    }
                    this.ev('skill', k);
                }
            }
        }
        if (this.gold > 0 && (this.gold -= dt) <= 0) { this.gold = 0; this.ev('skill_end', 'gold'); }
        if (this.bubble > 0 && (this.bubble -= dt) <= 0) {
            this.bubble = 0; this.ffloor = true; this.jumps = 1; this.pmagK = 1;              // thả xuống: nền ảo tới khi chạm nền thật
            this.inv = Math.max(this.inv, C.POST_INV);
            this.ev('skill_end', 'bubble');
            if (this.M.combo === 'astro' && !this.dry) this.burst(this.x + 80, this.y - 30, 10, 'c');   // TWIN BUBBLE: vỡ ra 10 kẹo
        }
        if (this.stars > 0) {
            if (!this.dry) { this.starAcc += dt * C.STAR_RATE; while (this.starAcc >= 1) { this.starAcc -= 1; this.dropStar(); } }
            if ((this.stars -= dt) <= 0) {
                this.stars = 0; this.ev('skill_end', 'stars');
                if (this.M.combo === 'star' && !this.dry) {                                     // WISH UPON A STAR: sao vàng = vật phẩm
                    var pw = ['M', 'G', 'D'][Math.floor(this.rnd() * 3)];
                    this.insertItems([{ k: pw, x: this.x + 420, y: 60, got: false, mag: false, n: 0, drop: 1, wish: 1 }]);
                    this.pair();
                }
            }
        }
        if (this.phase > 0 && (this.phase -= dt) <= 0) { this.phase = 0; this.inv = Math.max(this.inv, C.POST_INV); this.ev('skill_end', 'phase'); }
        if (this.pmag > 0) this.pmag = Math.max(0, this.pmag - dt);
        if (P && P.cd > 0 && (this.petT += dt) >= P.cd) {
            var pk = P.k;
            if (pk === 'cannon') {                                                   // TOFFEE PARROT: chờ có chướng ngại trong tầm
                this.petT = P.cd;
                var ct = this.dry ? null : this.cannonTarget();
                if (ct) { this.petT = 0; this.cannon(ct, false); }
                return;
            }
            this.petT = 0; this.petUsed++;
            if (pk === 'bigcandy') { if (!this.dry) this.ev('pet', 'bigcandy', this.bigify(P.val)); return; }   // COTTON WHALE: kẹo to
            if (pk === 'vacuum') this.pmag = Math.max(this.pmag, P.dur);
            else if (pk === 'heal') {
                this.hp = Math.min(this.hpMax, this.hp + P.val);
                if (this.M.combo === 'peachy' && this.M.sk) { this.skT += 2; this.pair(); }    // TWIN HEARTS: PEACHY hồi sớm 2 s
            }
            else if (pk === 'giant') this.giant = Math.max(this.giant, P.dur);
            else if (!this.dry && pk === 'coin') this.addCoins(P.val);
            else if (!this.dry && pk === 'letter') this.giveLetter();
            this.ev('pet', pk);
        }
    };

    /** Trạng thái người chạy (bot / harness chép để mô phỏng trước). */
    RP.snap = function () {
        return { x: this.x, y: this.y, vy: this.vy, ground: this.ground, jumps: this.jumps, slide: this.slide, coyote: this.coyote,
                 jbuf: this.jbuf, stuck: this.stuck, hp: this.hp, inv: this.inv, dead: this.dead, giant: this.giant, dash: this.dash,
                 magnet: this.magnet, t: this.t, vBase: this.vBase, combo: this.combo, comboT: this.comboT,
                 fever: this.fever, ffloor: this.ffloor, lit: this.lit, hpMax: this.hpMax, jumpsMax: this.jumpsMax,
                 skT: this.skT, skN: this.skN, skNext: this.skNext, petT: this.petT, shield: this.shield,
                 phase: this.phase, pmag: this.pmag, saves: this.saves, reborn: this.reborn, headM: this.headM, meters: this.meters,
                 glideT: this.glideT, gliding: this.gliding, bubble: this.bubble, frost: this.frost, gold: this.gold, stars: this.stars,
                 pmagK: this.pmagK, armorT: this.armorT, wob: this.wob,
                 _fi: this._fi, _oi: this._oi, _ii: this._ii };
    };
    RP.load = function (s) { for (var k in s) if (s.hasOwnProperty(k)) this[k] = s[k]; };

    return { C: C, Run: Run, speedFor: speedFor, drainAt: drainAt, DASH_FLOOR: DASH_FLOOR, NOM: NOM };
})();
