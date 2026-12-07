// FILE: src/jsGames/AnimalLudo/ALData.js
/**
 * ALData — số liệu ANIMAL LUDO (cờ cá ngựa đấu 3 boss). Toạ độ là PIXEL ẢNH NỀN bg_board.jpg (1536 x 1024, gốc trên trái,
 * y đi xuống) đo bằng tools/al/board.py trên mockup px16_c — đổi ảnh nền là phải đo lại.
 *
 * Bàn: vòng ngoài 56 ô đi ngược kim đồng hồ trên màn (trái -> dưới -> phải -> trên). Ghế 0 = người chơi (đỏ, chuồng dưới
 * trái), 1..3 = ba boss của đảo (vàng dưới phải, xanh lá trên phải, xanh dương trên trái — ghế 3 là boss đảo; đảo 1:
 * Storm Eagle / Turtle Sage / Wolf King); lượt đi theo thứ tự ghế (cùng chiều quân chạy).
 * Màn 1..25 = 5 đảo x 5 màn (ISLANDS); màn thứ 5 mỗi đảo là màn boss.
 * Vị trí một quân tính theo quãng đường r của chính nó: -1 = trong chuồng, 0 = ô xuất quân, LAST (55) = cửa chuồng (ô ngay
 * trước ô xuất), N..END (56..61) = bậc chuồng 1..LANE_N. Ô vòng ngoài = (START[màu] + r) % N. N = số ô LOOP, LANE_N = số
 * bậc mỗi làn — engine / AI / bàn chỉ đọc mấy hằng này. Mỗi đảo chọn một bàn (B56 cũ 6 ô mỗi cạnh / B36 mới 4 ô mỗi
 * cạnh, ISLANDS[i].board), useBoard đổi cả bộ.
 */
var ALData = (function () {
    // ---- BÀN: mỗi đảo một bộ toạ độ (ISLANDS[i].board). ALGame gọi useBoard(boardOf(màn)) lúc mở ván; engine / AI / bàn chỉ
    // đọc ALData.LOOP / LANE / DEN / START / TILES / PORTAL_PAIR / N / LAST / END / CROWN... của bàn đang dùng.
    // Bàn 56 ô (6 ô mỗi cạnh, mockup px16_c, đo bằng tools/al/board.py): từ 30/10 không đảo nào dùng (cả 5 đảo lên B36), giữ
    // cho sim so sánh (BOARD=56/6 node tools/al/sim.js) và hồ sơ cũ.
    var B56 = {
        id: 56,
        LOOP: [[415, 537], [458, 537], [496, 537], [536, 537], [579, 537], [621, 537], [663, 537], [702, 573], [702, 602],
            [702, 635], [702, 670], [702, 708], [702, 749], [768, 804], [830, 749], [830, 708], [830, 670], [830, 635],
            [830, 602], [830, 573], [870, 537], [910, 537], [952, 537], [994, 537], [1036, 537], [1074, 537], [1116, 537],
            [1192, 478], [1110, 426], [1068, 426], [1030, 426], [990, 426], [948, 426], [908, 426], [868, 426], [830, 389],
            [830, 351], [830, 316], [830, 284], [830, 249], [830, 214], [768, 156], [702, 214], [702, 249], [702, 284],
            [702, 316], [702, 351], [702, 389], [668, 426], [627, 426], [587, 426], [546, 426], [505, 426], [465, 426],
            [423, 426], [347, 478]],
        LANE: {
            red: [[414, 478], [455, 479], [497, 479], [538, 478], [580, 479], [621, 479]],
            yellow: [[768, 748], [767, 711], [768, 674], [767, 639], [767, 603], [767, 569]],
            green: [[1122, 479], [1077, 479], [1034, 478], [993, 478], [951, 478], [910, 479]],
            blue: [[766, 213], [766, 246], [767, 281], [767, 315], [767, 351], [767, 387]]
        },
        DEN: {
            red: [[435, 745], [507, 743], [435, 808], [507, 808]],
            yellow: [[1027, 750], [1095, 750], [1027, 812], [1095, 812]],
            green: [[1010, 245], [1075, 245], [1010, 296], [1075, 296]],
            blue: [[447, 242], [522, 242], [450, 291], [522, 293]]
        },
        START: { red: 0, yellow: 14, green: 28, blue: 42 },
        // Ô đặc biệt theo chỉ số vòng ngoài. Bốn cửa chuồng là ô vẽ sẵn trên nền: đỏ / vàng = mũi tên LAO (+3), xanh lá = RƯƠNG,
        // xanh dương = KHIÊN. Còn lại là sprite đặt lên ô: khiên (an toàn) ở ô xuất + 8 mỗi phe, cổng dịch chuyển (một cặp
        // đối nhau, ai cũng được nhảy +28 theo chiều đi của mình), chông (lùi 3 ô).
        TILES: {
            8: 'safe', 22: 'safe', 36: 'safe', 50: 'safe', 41: 'safe',
            4: 'portal', 32: 'portal',
            11: 'trap', 39: 'trap',
            13: 'dash', 55: 'dash',
            27: 'chest'
        },
        PORTAL_PAIR: { 4: 32, 32: 4 },
        // tâm vương miện, bán kính chạm vương miện / ô (tooltip), hệ số cỡ quân, nửa bề ngang đảo cho HUD (ALPlay)
        CROWN: [768, 470], HOME_R: 46, CELL_R: 24, PIECE_K: 1, ISLE_HALF: 449,
        /** Khung sprite ô đặc biệt [w, h]: ô nhánh dọc dẹt (x 702 / 830), ô nhánh ngang cao. */
        fit: function (i) { var x = this.LOOP[i][0]; return x === 702 || x === 830 ? [50, 38] : [44, 42]; }
    };
    // Bàn 36 ô (4 ô mỗi cạnh, anh 30/10: "mỗi ô to hơn, giờ bé tí ti"; "để 4 chuồng lùi về 4 góc, lấy diện tích vẽ ô to ra nhất
    // có thể"; "làm sao gen dùng tối đa diện tích, ko cần giữ ô phải là ô vuông"): chữ thập 11 x 11 ô CHỮ NHẬT 112 x 79 quanh tâm
    // (768, 586) — bề ngang vừa khe giữa hai bảng HUD sát mép máy 16:9, bề cao: quân LV3 hàng trên cùng không chạm băng lượt (đáy
    // ~74), hàng dưới cùng sát đáy màn. Ô cuối nhánh nằm cùng hàng 4 ô, bậc làn 4 sát sân vương miện 3 x 3, chuồng ở 4 góc.
    // Khung scratch-mh/ludo-art/gen/b4/guide_wide (bàn c11 kéo về ô chữ nhật) -> Codex vẽ lại từng đảo. Thứ tự đi y như bàn 56
    // (đỏ ra từ hàng dưới nhánh trái); ô đặc biệt co theo tỉ lệ 36/56, cổng cách N/2 = 18.
    // Đảo 2 trở đi: Codex sửa bàn đảo 1 đã duyệt (b4/board_land_meadow_b.png -> board_land_<đảo>_*.png), chỉ đổi cảnh, giữ y
    // ô + chuồng (kiểm bằng chồng khung ô) nên dùng chung LOOP / LANE / DEN.
    // DEN = tâm lòng chuồng đo trên ảnh Codex (meadow: 376,327 / 1158,326 / 347,860 / 1166,860) +-60 ngang, -24 / +36 dọc. KING_H: trùm cao bằng LV3 (to hơn thì đội băng lượt).
    var B36 = {
        id: 36, CW: 112, CH: 79,
        LOOP: [[208, 665], [320, 665], [432, 665], [544, 665], [656, 744], [656, 823], [656, 902], [656, 981], [768, 981],
            [880, 981], [880, 902], [880, 823], [880, 744], [992, 665], [1104, 665], [1216, 665], [1328, 665], [1328, 586],
            [1328, 507], [1216, 507], [1104, 507], [992, 507], [880, 428], [880, 349], [880, 270], [880, 191], [768, 191],
            [656, 191], [656, 270], [656, 349], [656, 428], [544, 507], [432, 507], [320, 507], [208, 507], [208, 586]],
        LANE: {
            red: [[320, 586], [432, 586], [544, 586], [656, 586]],
            yellow: [[768, 902], [768, 823], [768, 744], [768, 665]],
            green: [[1216, 586], [1104, 586], [992, 586], [880, 586]],
            blue: [[768, 270], [768, 349], [768, 428], [768, 507]]
        },
        DEN: {
            red: [[287, 836], [407, 836], [287, 896], [407, 896]],
            yellow: [[1106, 836], [1226, 836], [1106, 896], [1226, 896]],
            green: [[1098, 302], [1218, 302], [1098, 362], [1218, 362]],
            blue: [[316, 303], [436, 303], [316, 363], [436, 363]]
        },
        START: { red: 0, yellow: 9, green: 18, blue: 27 },
        TILES: {
            5: 'safe', 14: 'safe', 23: 'safe', 32: 'safe', 26: 'safe',
            3: 'portal', 21: 'portal',
            7: 'trap', 25: 'trap',
            8: 'dash', 35: 'dash',
            17: 'chest'
        },
        PORTAL_PAIR: { 3: 21, 21: 3 },
        CROWN: [768, 586], HOME_R: 40, CELL_R: 42, PIECE_K: 1.75, KING_H: 76, ISLE_HALF: 626, ZOOM: 1, EDGE: 64,
        // ô đặc biệt vẽ lại (al_tiles, anh 30/10 "icon trông lỗi quá"): khối phủ kín ô 112 x 79 + viền
        TILE_ART: { safe: 'tl_safe', portal: 'tl_portal', trap: 'tl_spikes', sand: 'tl_sand', dash: 'tl_dash' },
        fit: function () { return [116, 82]; }
    };
    var BOARDS = { 56: B56, 36: B36 }, board = B56;
    var LOOP, LANE, DEN, START, TILES, PORTAL_PAIR, N, LANE_N, LAST, END;
    var COLORS = ['red', 'yellow', 'green', 'blue'];
    var RGB = { red: [236, 70, 60], yellow: [250, 196, 50], green: [90, 200, 80], blue: [70, 150, 245] };

    /** Ô i là cửa chuồng (ô ngay trước ô xuất của một màu, vẽ sẵn trên nền). */
    function isDoor(i) {
        for (var c = 0; c < COLORS.length; c++) if ((START[COLORS[c]] + LAST) % N === i) return true;
        return false;
    }
    var DASH = 3, TRAP_BACK = 3;

    /**
     * Thú (roster_b): nội tại có từ LV1 (LV2 mạnh hơn), chiêu chủ động mở ở LV3, hồi theo lượt của mình.
     * stats [SPEED, LUCK, POWER] theo LV1..3 — số hiển thị ở chuồng thú.
     * icon: khung al_res sk_* (Codex fx34, anh 31/10 "mục skill nhiều icon bị cắt thừa, cắt nham nhở").
     * use: 'pre' = bấm trước khi gieo (bỏ lượt chọn quân mục tiêu nếu cần), 'buff' = áp cho nước đi lượt này.
     */
    var ANIMALS = {
        tiger: {
            name: 'TIGER', rarity: 'legendary', stats: [[62, 48, 78], [70, 55, 84], [78, 62, 92]],
            passive: { name: 'PREDATOR', icon: 'sk_predator', desc: ['+1 ROLL AFTER A KICK', '+1 ROLL AFTER A KICK, KICKS +2 COMBO'] },
            active: { name: 'POUNCE', desc: 'LEAP AT A RIVAL 1-6 TILES AHEAD AND KICK IT', cd: 4, icon: 'sk_pounce', use: 'target' }
        },
        rabbit: {
            name: 'RABBIT', rarity: 'common', stats: [[74, 52, 30], [82, 58, 36], [92, 64, 42]],
            passive: { name: 'QUICK FEET', icon: 'sk_quickfeet', desc: ['ROLLS OF 1-2 MOVE +1. LEAVE DEN ON A 1', 'ROLLS OF 1-3 MOVE +1. LEAVE DEN ON A 1'] },
            active: { name: 'BIG HOP', desc: 'THIS MOVE +4 AND HOPS OVER PIECES', cd: 2, icon: 'sk_bighop', use: 'buff' }
        },
        turtle: {
            name: 'TURTLE', rarity: 'rare', stats: [[34, 56, 70], [40, 62, 78], [46, 68, 88]],
            passive: { name: 'HARD SHELL', icon: 'sk_shell', desc: ['SHELL ON EVERY EXIT, BROKEN SHELL +1 COMBO', 'SHELLS ALSO STOP SPIKES'] },
            active: { name: 'FORTRESS', desc: '2 SHIELDS ON ALL YOUR PIECES', cd: 3, icon: 'sk_fortress', use: 'now' }
        },
        eagle: {
            name: 'EAGLE', rarity: 'rare', stats: [[80, 50, 46], [86, 56, 52], [94, 62, 58]],
            passive: { name: 'SOAR', icon: 'sk_soar', desc: ['FLY OVER OTHER PIECES', 'FLY OVER PIECES AND SPIKES'] },
            active: { name: 'SKY DIVE', desc: 'MOVE A PIECE 5 TILES RIGHT NOW', cd: 5, icon: 'sk_skydive', use: 'target' }
        },
        fox: {
            name: 'FOX', rarity: 'epic', stats: [[66, 80, 44], [72, 88, 50], [78, 96, 56]],
            passive: { name: 'SLY', icon: 'sk_sly', desc: ['RE-ROLL A 1 ONCE PER TURN', 'RE-ROLL A 1 OR 2 ONCE PER TURN'] },
            active: { name: 'SWAP', desc: 'SWAP PLACES WITH A RIVAL UP TO 10 TILES AHEAD', cd: 5, icon: 'sk_swap', use: 'target' }
        },
        dragon: {
            name: 'DRAGON', rarity: 'epic', stats: [[50, 46, 86], [56, 52, 94], [62, 58, 99]],
            passive: { name: 'BLAZE', icon: 'sk_blaze', desc: ['EVERY MOVE BURNS RIVALS NEXT TO YOU', 'EVERY MOVE BURNS RIVALS 2 TILES AROUND'] },
            active: { name: 'FIRE BREATH', desc: 'KICK EVERY RIVAL 1-6 TILES AHEAD OF A PIECE', cd: 3, icon: 'sk_firebreath', use: 'target' }
        }
    };
    var ORDER = ['tiger', 'rabbit', 'turtle', 'eagle', 'fox', 'dragon'];
    var RARITY = {
        common: { name: 'COMMON', unlock: 10, rgb: [190, 196, 210] },
        rare: { name: 'RARE', unlock: 20, rgb: [80, 160, 255] },
        epic: { name: 'EPIC', unlock: 30, rgb: [190, 110, 255] },
        legendary: { name: 'LEGENDARY', unlock: 40, rgb: [255, 200, 60] }
    };
    // nâng cấp LVn -> LVn+1: [mảnh, xu]
    var UPGRADE = { 1: [20, 500], 2: [30, 1200] };

    // Xúc xắc 5 cấp (mua ở bảng DICE, cộng dồn). KHÔNG đổi xác suất ra số (than phiền số 1 của game Ludo là "xúc xắc gian"):
    // chỉ thêm cơ hội gieo lại khi kẹt và combo. Giá là chỗ tiêu xu từ đảo 2 (tools: mô phỏng tiến trình — xu dư từ đảo 3).
    // tint = màu nhuộm mặt xúc xắc die_1..6 trên HUD + màu chữ tên cấp; hình nhìn nghiêng ở menu là dice_skin_<cấp> (ALArt.dice).
    var DICE = [
        { name: 'WOOD DICE', tint: [255, 255, 255], perk: 'A PLAIN DICE', cost: null },
        { name: 'SILVER DICE', tint: [196, 222, 255], perk: 'SECOND CHANCE: NO MOVE? ROLL AGAIN, ONCE A MATCH',
          cost: { coins: 1200 } },
        { name: 'JADE DICE', tint: [150, 255, 190], perk: 'SPECIAL TILES GIVE +2 COMBO', cost: { coins: 3400 } },
        { name: 'RUBY DICE', tint: [255, 150, 150], perk: 'START EVERY MATCH WITH 2 COMBO', cost: { coins: 5800 } },
        { name: 'GOLD DICE', tint: [255, 214, 90], perk: 'EVERY 6 YOU ROLL GIVES +1 COMBO', cost: { coins: 9000 } }
    ];

    // Boss: quân, thẻ HUD, chiêu tự dùng đầu lượt khi hồi xong và có mục tiêu (ALGame.bossSkill). cd0 = số lượt chờ lúc mở
    // trận (thẻ ghi CD n). fly = quân bay qua đầu quân khác. Màu theo ghế ngồi (ALData.COLORS), không theo boss.
    // king = TRÙM ĐẢO: chỉ ra ở màn 5 (ghế 3), quân to + hào quang, ROYAL ARMOR (mọi quân vào trận có khiên), ENRAGE (quân
    // trùm bị đá về chuồng -> chiêu hồi ngay), hồi chiêu nhanh hơn 1 lượt.
    var BOSS = {
        eagle: { name: 'STORM EAGLE', fly: true,
                 skill: { name: 'THUNDER', desc: 'STRIKES THE LEADING RIVAL BACK 4 TILES', cd: 5, cd0: 4 } },
        turtle: { name: 'TURTLE SAGE',
                  skill: { name: 'SAGE HEAL', desc: 'NO TURTLE OUT: REVIVES ONE. ELSE SHIELDS THE LEADER', cd: 6, cd0: 3 } },
        ram: { name: 'MEADOW RAM',
               skill: { name: 'HEADBUTT', desc: 'THE NEAREST RIVAL 1-3 TILES AHEAD GOES BACK 3', cd: 4, cd0: 3 } },
        wolf: { name: 'WOLF KING', king: true,
                skill: { name: 'MOON CLAW', desc: 'A WOLF POUNCES ON A RIVAL 1-4 TILES AHEAD', cd: 4, cd0: 2 } },
        lizard: { name: 'DUNE LIZARD',
                  skill: { name: 'QUICKSAND', desc: 'SINKS A TILE IN FRONT OF YOUR LEADING PIECE', cd: 4, cd0: 2 } },
        cobra: { name: 'COBRA QUEEN',
                 skill: { name: 'VENOM', desc: 'POISONS THE LEADING RIVAL: IT CAN NOT MOVE NEXT TURN', cd: 4, cd0: 3 } },
        hyena: { name: 'HYENA',
                 skill: { name: 'SCAVENGE', desc: 'A HYENA LEAPS BACK ON A RIVAL 1-4 TILES BEHIND IT', cd: 4, cd0: 3 } },
        scorpion: { name: 'SCORPION KING', king: true,
                    skill: { name: 'DEATH STING', desc: 'STINGS A RIVAL 1-4 TILES AHEAD BACK TO ITS DEN', cd: 5, cd0: 3 } },
        penguin: { name: 'PENGUIN',
                   skill: { name: 'ICE SLIDE', desc: 'A PENGUIN SLIDES 5 TILES OVER PIECES', cd: 4, cd0: 2 } },
        walrus: { name: 'WALRUS',
                  skill: { name: 'TUSK SLAM', desc: 'RIVALS 1-2 TILES AHEAD OF A WALRUS GO BACK 4', cd: 4, cd0: 2 } },
        owl: { name: 'SNOW OWL', fly: true,
               skill: { name: 'SNOWBALL', desc: 'THE LEADING RIVAL GOES BACK 2 AND FREEZES', cd: 5, cd0: 3 } },
        bear: { name: 'POLAR BEAR', king: true, court: true,      // KING'S COURT: cánh cụt + hải mã màn 3-5 cũng mở trận có khiên
                skill: { name: 'FROST ROAR', desc: 'FREEZES RIVALS UP TO 3 TILES AROUND A BEAR', cd: 5, cd0: 3 } },
        phoenix: { name: 'PHOENIX', fly: true,
                   skill: { name: 'REBIRTH', desc: 'A PHOENIX RISES FROM THE DEN AND FLIES 6 TILES', cd: 5, cd0: 3 } },
        salamander: { name: 'SALAMANDER',
                      skill: { name: 'ERUPTION', desc: 'THE 2 LEADING RIVALS GO BACK 3 TILES', cd: 5, cd0: 3 } },
        crab: { name: 'MAGMA CRAB',
                skill: { name: 'EMBER SHELL', desc: 'SHIELDS EVERY CRAB ON THE ROAD', cd: 5, cd0: 3 } },
        rhino: { name: 'LAVA RHINO', king: true,
                 skill: { name: 'CHARGE', desc: 'A RHINO CHARGES UP TO 5 TILES, KICKING ALL IN ITS WAY', cd: 5, cd0: 3 } },
        bat: { name: 'VAMPIRE BAT', fly: true,
               skill: { name: 'LIFE DRAIN', desc: 'DRAINS 2 COMBO AND ONE CARD FROM YOU', cd: 4, cd0: 2 } },
        gorilla: { name: 'GORILLA KING',
                   skill: { name: 'QUAKE', desc: 'EVERY RIVAL ON THE ROAD GOES BACK 2 TILES', cd: 6, cd0: 4 } },
        raven: { name: 'RAVEN', fly: true,
                 skill: { name: 'CURSE', desc: 'YOUR NEXT ROLL CAN ONLY BE 1 TO 3', cd: 5, cd0: 3 } },
        panther: { name: 'SHADOW PANTHER', king: true,
                   skill: { name: 'AMBUSH', desc: 'A PANTHER LEAPS ON A RIVAL UP TO 8 TILES AHEAD', cd: 4, cd0: 2 } }
    };
    for (var bid in BOSS) if (BOSS.hasOwnProperty(bid)) { BOSS[bid].id = bid; BOSS[bid].card = 'boss_' + bid; }

    // Đảo: 5 màn, 3 boss thường (ghế 1 vàng, 2 xanh lá, 3 xanh dương) đánh màn 1-4; màn 5 = màn trùm: trùm đảo vào ghế 3
    // thay boss thường ghế 3. bg = bàn riêng của đảo (gen Codex, tools/al/gen_art.py); board = bộ toạ độ ô (B36 / B56) khớp bg.
    var PER = 5;
    var ISLANDS = [
        { id: 'meadow', name: 'MEADOW ISLE', bg: 'bg_board.jpg', board: 36, bosses: ['eagle', 'turtle', 'ram'], king: 'wolf' },
        { id: 'desert', name: 'DUNE ISLE', bg: 'bg_desert.jpg', board: 36, bosses: ['lizard', 'cobra', 'hyena'], king: 'scorpion' },
        { id: 'frost', name: 'FROST ISLE', bg: 'bg_frost.jpg', board: 36, bosses: ['penguin', 'walrus', 'owl'], king: 'bear' },
        { id: 'volcano', name: 'LAVA ISLE', bg: 'bg_volcano.jpg', board: 36, bosses: ['phoenix', 'salamander', 'crab'], king: 'rhino' },
        { id: 'shadow', name: 'SHADOW ISLE', bg: 'bg_shadow.jpg', board: 36, bosses: ['bat', 'gorilla', 'raven'], king: 'panther' }
    ];
    var STAGES = PER * ISLANDS.length;
    // rương sao mỗi đảo (tối đa 15 sao): mốc sao -> quà. Anh 30/10 bỏ kim cương, chỉ còn xu vàng: kim cương cũ quy 1 = 20 xu
    // (cả giá xúc xắc / mảnh ở chuồng / thưởng màn, ALSave.load đổi kim cương còn trong hồ sơ cũ ra xu).
    var GEM_COINS = 20;
    var STAR_CHESTS = [[5, { coins: 400, shards: 5 }], [10, { coins: 200, shards: 10 }], [15, { coins: 500, shards: 20 }]];

    /** Đảo (0..4) của màn stage (1..25). */
    function island(stage) { return Math.min(ISLANDS.length - 1, Math.floor((stage - 1) / PER)); }
    /** Số thứ tự màn trong đảo, 1..5. */
    function local(stage) { return (stage - 1) % PER + 1; }
    function isBossStage(stage) { return local(stage) === PER; }
    /** Tên ngắn "2-3". */
    function stageName(stage) { return (island(stage) + 1) + '-' + local(stage); }
    /** Boss theo ghế [null, ghế 1, ghế 2, ghế 3]; màn 5 ghế 3 là trùm đảo. */
    function bossesFor(stage) {
        var isl = ISLANDS[island(stage)], out = [null];
        for (var i = 0; i < 3; i++) out.push(BOSS[isl.bosses[i]]);
        if (isBossStage(stage)) out[3] = BOSS[isl.king];
        return out;
    }

    /** Số quân mỗi phe: màn 1-1, 1-2 = 2 quân (ván ~2 phút, gặp trùm đầu sớm ~35 phút thay vì ~50), còn lại 3 quân. Tự chơi
     *  (tools/al/sim.js): 4 quân mất ~84 lượt người chơi (~9 phút), 3 quân ~50 lượt, 2 quân ~26 lượt. */
    function piecesFor(stage) { return stage <= 2 ? 2 : 3; }
    /** Số quân boss có THÊM so với người chơi ở màn stage (boss phải đưa nhiều quân về hơn mới thắng): đòn bẩy màn đầu trên bàn
     *  36 ô — ván ngắn nên độ khôn boss / thẻ gần như không kéo được tỉ lệ thắng (xem BOSS_EXTRA). Tối đa 4 quân / phe (DEN). */
    function bossExtra(stage) { return BOSS_EXTRA[Math.max(1, Math.min(STAGES, stage)) - 1]; }
    /** Cấp hình quân boss theo màn trong đảo: màn 1-2 LV1, 3-4 LV2, màn boss LV3. */
    function bossLv(stage) { var l = local(stage); return l <= 2 ? 1 : l <= 4 ? 2 : 3; }

    // ---- ĐƯỜNG CONG ĐỘ KHÓ theo TỪNG MÀN — cân lại 30/10/2026 cho bàn 36 ô (anh: "cân lại độ khó cẩn thận ... độ khó tăng hợp
    // lí"). Bàn ngắn + ván 2-3 quân nên may rủi lấn kỹ năng: độ khôn / hồi chiêu boss kéo ít hơn bàn 56, phải thêm đòn bẩy:
    //  - BOSS_EXTRA: đảo 1 boss có thêm 1 quân (phải đưa 3 / 4 quân về, người chơi 2 / 3) — không có thì 1-1 kẹt 55%, 1-2 ~40%
    //    dù boss đi bừa hoàn toàn (HEAD START cũ anh đã bỏ vì boss ngồi gieo tìm 6 nhìn chán).
    //  - CD_PAD được âm (boss hồi chiêu nhanh hơn chiêu gốc, sàn 3 lượt) cho màn 4 các đảo sau; AIM tăng đều theo đảo;
    //    BOSS_TRIES 3 mọi đảo (luật ra quân như người chơi); giáp vua đảo 3 = 3 (gấu tự nó yếu: FROST ROAR đổi cách nào cũng chỉ
    //    1-4 điểm — trần màn đó do cấu trúc bàn).
    // Mục tiêu thắng% ván đầu (người chơi "giống người" khôn 0,8, hổ, LV / xúc xắc theo tiến trình) — răng cưa, mỗi vị trí trong
    // đảo khó dần qua các đảo:   đảo 1: 80/64/58/52/45   đảo 2: 62/57/53/50/42   đảo 3: 59/55/51/47/41
    //                            đảo 4: 56/52/48/44/36   đảo 5: 53/49/46/42/31
    // Số SMART / CD_PAD do scratch-mh/ludo-eval/opt.js dò (chia đôi SMART từng màn, kẹt biên thì đổi CD_PAD) rồi đo kiểm seed
    // khác 3000 ván / màn (lệch <= 3 điểm); tiến trình đủ 25 màn: scratch-mh/ludo-eval/eval.js. Đổi một số là phải chạy lại.
    var BOSS_EXTRA = [1, 1, 1, 1, 1,   0, 0, 0, 0, 0,   0, 0, 0, 0, 0,   0, 0, 0, 0, 0,   0, 0, 0, 0, 0];
    var SMART = [0.63, 0.5, 0.38, 0.88, 0.44,   0.75, 0.88, 0.88, 0.75, 0.5,   0.75, 0.75, 0.75, 0.38, 1,
                 0.65, 0.63, 0.68, 0.7, 0.75,   0.9, 0.9, 0.85, 0.85, 0.66];
    /** Độ khôn máy 0..1: chọn nước tốt nhất với xác suất này, còn lại chọn ngẫu nhiên trong các nước hợp lệ. */
    function smart(stage) { return SMART[Math.max(1, Math.min(STAGES, stage)) - 1]; }
    // Hồi chiêu boss cộng thêm theo màn (0 = chiêu gốc, âm = nhanh hơn gốc, sàn 3 lượt); trùm đảo hồi nhanh hơn KING_CD[đảo].
    var CD_PAD = [3, 2, 0, 0, 0,   2, 1, 0, -1, 1,   2, 1, 0, -1, -1,
                 4, 3, 2, 1, 2,   3, 2, 0, -1, 2];
    var KING_CD = [1, 2, 2, 2, 2];
    function cdPad(stage) { return CD_PAD[Math.max(1, Math.min(STAGES, stage)) - 1]; }
    function bossCd(b, stage) {
        return Math.max(3, b.skill.cd + cdPad(stage) - (b.king ? KING_CD[island(stage)] : 0));
    }
    /** Số lượt boss chờ lúc mở trận trước chiêu đầu. */
    function bossCd0(b, stage) {
        return Math.max(1, b.skill.cd0 + Math.ceil(cdPad(stage) / 2) - (b.king ? KING_CD[island(stage)] : 0));
    }
    // Boss nhắm người chơi khi chọn mục tiêu chiêu: hệ số nhân điểm cộng theo đảo (đảo sau boss "ghét" người chơi hơn).
    var AIM = [0.5, 0.8, 0.85, 0.9, 1];
    function aimYou(stage) { return AIM[island(stage)]; }
    /** Boss cũng mở ván với 1 quân sẵn trên ô xuất như người chơi (anh bỏ HEAD START: boss ngồi gieo tìm 6 nhìn chán). */
    function bossStartOut(stage) { return stage >= 1; }
    /** Số lần boss được gieo tìm 6 mỗi lượt khi không còn quân trên đường (người chơi luôn ROLL_TRIES): bàn 36 mọi đảo 3 như
     *  người chơi (đảo 1 đã có BOSS_EXTRA). */
    var BOSS_TRIES = [3, 3, 3, 3, 3];
    function bossTries(stage) { return BOSS_TRIES[island(stage)]; }
    /** ROYAL ARMOR: số khiên mỗi quân trùm lúc mở ván theo đảo — gấu (đảo 3) 3 lớp vì chiêu yếu nhất. */
    var KING_ARMOR = [1, 2, 3, 2, 2];
    function kingArmor(stage) { return KING_ARMOR[island(stage)]; }
    /**
     * LUCKY CHARM — trợ giúp thua liên tiếp. streak = số ván thua liên tiếp ở màn này (ALSave.failsOf). Màn 1-1 mở ván với 2 thẻ
     * mỗi loại (ván tập); thua 2 ván liên tiếp: +1 KHIÊN +1 LAO (hiện ở HUD); thua 4: 3 thẻ mỗi loại, combo mở ván 3, boss hồi
     * chiêu chậm thêm 2 lượt (ẩn). Đo: +5..8 điểm (2 ván), +12..18 điểm (4 ván) ở đảo 1-4; đảo 5 dơi hút thẻ nên chủ yếu nhờ cd.
     */
    function assist(stage, streak) {
        // combo mở ván ở đảo 1: 1-1 gần đầy (XÚC XẮC VÀNG ngay lần đá / ô đặc biệt đầu tiên = màn dạy), 1-2..1-5 sẵn 2
        // (đo: đảo 1 cũ < 1 xúc xắc vàng/ván, đảo 4 ~5).
        var a = { shield: stage <= 1 ? 2 : 1, dash: stage <= 1 ? 2 : 1, combo: stage <= 1 ? 5 : stage <= PER ? 2 : 0, cd: 0 };
        if (streak >= 4) { a.shield = 3; a.dash = 3; a.combo = Math.max(a.combo, 3); a.cd = 2; }
        else if (streak >= 2) { a.shield++; a.dash++; }
        return a;
    }
    // Sao một ván thắng theo số lần quân bị đá về chuồng: 3 sao <= STAR_LOST[đảo][0], 2 sao <= [1], còn lại 1 sao. Tự chơi
    // thú LV3 (tools/al/sim.js): ván thắng chia ~1/3 mỗi mức; đảo 4-5 boss đá nhiều hơn hẳn (trung vị 3-4 lần) nên nới mốc.
    // bàn 36 (30/10): đảo 1 boss thêm quân (BOSS_EXTRA) nên bị đá nhiều hơn -> nới [2, 4]; đảo 4-5 siết [1, 3] (trước 3 sao 60%+, đảo
    // 2-3 ~40%): ván thắng 3 sao ~40-50% mọi đảo (scratch-mh/ludo-eval/eval.js)
    var STAR_LOST = [[2, 4], [2, 4], [1, 3], [1, 3], [1, 3]];
    function starRule(stage) { return STAR_LOST[island(stage)]; }
    function stars(won, lost, stage) {
        var t = starRule(stage || 1);
        return !won ? 0 : lost <= t[0] ? 3 : lost <= t[1] ? 2 : 1;
    }
    /** Thưởng: thắng lần đầu đầy đủ, đánh lại màn đã qua thì ít hơn. */
    function reward(stage, won, home, first) {
        if (!won) return { coins: 30 + home * 15, shards: 0 };
        if (!first) return { coins: 60 + stage * 10, shards: 2 };
        // KING'S TRIBUTE: thắng vua đảo lần đầu = 20 mảnh -> 5 + 6 + 7 + 8 + 20 (+5 rương sao) = đủ LV1 -> LV3 (50 mảnh) ngay khi
        // bước sang đảo 2: "hạ vua -> mở chiêu" (tools/al/progress.js).
        return { coins: 150 + stage * 40 + (isBossStage(stage) ? 15 : 5) * GEM_COINS,
                 shards: isBossStage(stage) ? 20 : 4 + Math.min(6, stage) };
    }

    /** Bộ toạ độ bàn của màn stage (theo đảo). */
    function boardOf(stage) { return ISLANDS[island(stage)].board || 56; }

    /** Khung sprite ô đặc biệt ô i của bàn đang dùng. */
    function tileFit(i) { return board.fit(i); }

    /** Đổi sang bàn id (56 / 36): mọi số liệu ô của ALData trỏ sang bàn đó. */
    function useBoard(id) {
        board = BOARDS[id] || B56;
        LOOP = board.LOOP; LANE = board.LANE; DEN = board.DEN; START = board.START; TILES = board.TILES;
        PORTAL_PAIR = board.PORTAL_PAIR;
        N = LOOP.length; LANE_N = LANE.red.length; LAST = N - 1; END = N - 1 + LANE_N;
        D.BOARD = board.id; D.LOOP = LOOP; D.LANE = LANE; D.DEN = DEN; D.START = START; D.TILES = TILES;
        D.PORTAL_PAIR = PORTAL_PAIR; D.N = N; D.LANE_N = LANE_N; D.LAST = LAST; D.END = END;
        D.CROWN = board.CROWN; D.HOME_R = board.HOME_R; D.CELL_R = board.CELL_R; D.PIECE_K = board.PIECE_K;
        D.ISLE_HALF = board.ISLE_HALF; D.ZOOM = board.ZOOM; D.EDGE = board.EDGE; D.KING_H = board.KING_H;
        D.TILE_ART = board.TILE_ART || null;
        return D;
    }

    function cell(color, r) {
        if (r < 0) return null;
        if (r >= N) return LANE[color][r - N];
        return LOOP[(START[color] + r) % N];
    }

    var D = {
        W: 1536, H: 1024, COLORS: COLORS, RGB: RGB, BOARDS: BOARDS, useBoard: useBoard, boardOf: boardOf, tileFit: tileFit,
        isDoor: isDoor, DASH: DASH, TRAP_BACK: TRAP_BACK,
        ANIMALS: ANIMALS, ORDER: ORDER, RARITY: RARITY, UPGRADE: UPGRADE, BOSS: BOSS, ISLANDS: ISLANDS, PER: PER, DICE: DICE,
        STAGES: STAGES, STAR_CHESTS: STAR_CHESTS, GEM_COINS: GEM_COINS, SAND_MAX: 3, SAND_ROUNDS: 3, STUN_TURNS: 1,
        island: island, local: local, isBossStage: isBossStage, stageName: stageName, bossesFor: bossesFor, stars: stars, starRule: starRule,
        // START_OUT: mỗi phe mở ván với 1 quân sẵn trên ô xuất — bỏ quãng đầu ván chỉ ngồi gieo tìm số 6 (đo ở scene-test:
        // gieo chiếm ~60% thời gian ván). EXIT_ON_1 (ra quân bằng 1 hoặc 6) thử rồi bỏ: đá nhau nhiều hơn, ván dài thêm 20%.
        // tầm chiêu thú cân trên bàn 36 ô (30/10, scratch-mh/ludo-eval tune.js, 6 thú LV3 màn 2-2 / 3-2 / 4-2 / 5-2 / 5-5):
        // SKY DIVE 8 -> 5 (= 8 x 36/56; 8 ô làm đại bàng hạng RARE mạnh hơn hổ), BIG HOP +3 -> +4 hồi 2, FIRE BREATH 5 -> 6
        // hồi 3, FORTRESS 1 -> 2 khiên (FORTRESS_GUARD). Trung bình thắng: hổ 49, đại bàng 48, rùa 47, cáo 46, rồng 46, thỏ 43.
        MAX_CARDS: 3, COMBO_MAX: 6, HOP: 4, DIVE: 5, BREATH: 6, FORTRESS_GUARD: 2, LV2_SHIELD: 1, ROLL_TRIES: 3, EXIT_ON_1: false, START_OUT: true,
        piecesFor: piecesFor, bossExtra: bossExtra, bossLv: bossLv, kingArmor: kingArmor, smart: smart, bossCd: bossCd, bossCd0: bossCd0, aimYou: aimYou,
        bossStartOut: bossStartOut, bossTries: bossTries, assist: assist, reward: reward, cell: cell
    };
    useBoard(56);
    return D;
})();
