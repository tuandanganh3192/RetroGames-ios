// FILE: src/jsGames/SweetDash/SDData.js
/**
 * Bảng dữ liệu ngoài ván Gummy Rush (mã nội bộ SweetDash; THUẦN, không cc — chạy được trong node):
 *   HEROES (15), PETS (15) — 15 cặp hero + thú (pair) có COMBO ẩn (03/12): độ hiếm common / rare / epic / legendary, giá mở (xu 'c' hoặc ngọc 'g') + lv = cấp người chơi tối thiểu
 *     để mua (kinh tế chốt 02/12, runner-work/eco/SPEC_KINH_TE.md), cấp 1..LV_MAX, nâng cấp bằng
 *     xu (giá cấp n -> n+1 = up x g^(n-1) theo độ hiếm), kỹ năng / năng lực nội suy tuyến tính cấp 1 -> cấp 10 (a -> b).
 *   TREASURES (16): hiệu ứng bị động cộng dồn, sao 1..5 (trùng = lên sao), giá trị x (1 + 0,2 x (sao - 1)); ô đeo 2, ô 3 mở ở cấp
 *     người chơi SLOT3_LV; bốc 30 ngọc hoặc miễn phí bằng video mỗi 3 h; tỉ lệ bốc DRAW_RATE.
 *   SHOP (không IAP): quà ngày video, đống xu video, túi ngọc đổi xu, ngọc bằng video x / ngày.
 *   MISSIONS: 5 nhiệm vụ ngày (điểm theo độ khó, rương ở 3 / 6 / 9 điểm) + thành tích nhiều bậc.
 *   BOOSTS trước ván (xu / video), DAILY quà 7 ngày (x2 bằng video).
 * CẤU TRÚC (cấp tối đa, đường cong giá, tỉ lệ bốc, loại hiệu ứng) học từ bảng cân bằng game cùng thể loại — chỉ cấu trúc + tỉ lệ;
 * mọi tên, số, nội dung là của mình. Bảng nguồn tham khảo + so sánh: docs/GAMES/SweetDash.md mục "Dữ liệu ngoài ván".
 *
 * Tên + độ hiếm theo bộ nhân vật kẹo / gum dáng người (phiên chính 02/12, tờ ý tưởng runner-work/kit2/c_heroes.png, c_pets.png):
 * thường / hiếm (giá xu), sử thi / huyền thoại (giá ngọc).
 *   SDData.hero('imp') -> dòng bảng   SDData.skill('imp', lv) -> { k, every, cd, dur, val }   SDData.upCost('imp', lv) -> xu
 *   SDData.mods(profile, boosts) -> hiệu ứng cho new SDCore.Run(seed, { mods: ... })
 */
var SDData = (function () {
    var LV_MAX = 10, STAR_MAX = 5, SLOT3_LV = 10;
    // nâng cấp: giá cấp n -> n+1 = up x g^(n-1). Tham khảo thể loại: bước cuối / bước đầu ~5 (thường) .. ~1,85 (huyền thoại);
    // mình: 1,22^8 = 4,9 / 1,17^8 = 3,5 / 1,09^8 = 2,0 / 1,08^8 = 1,85
    var RAR = {
        common: { up: 150, g: 1.22, dupCoins: 200 },
        rare: { up: 500, g: 1.17, dupCoins: 500 },
        epic: { up: 900, g: 1.09, dupCoins: 1200 },
        legendary: { up: 1500, g: 1.08, dupCoins: 3000 }
    };
    // kỹ năng: a = cấp 1, b = cấp 10 (nội suy tuyến tính). Thể loại: hồi chiêu giảm ~40 %, độ mạnh tăng ~80 % tới cấp tối đa.
    // Dàn 02/12 (anh duyệt): mỗi hero một màu + cá tính; PEACHY = bạn đồng hành nữ của Gummy (rẻ, đầu game); LEMON ZAP thay
    // TOFFEE PIRATE; COTTON FAIRY bỏ; SOUR APPLE IMP (quỷ con cánh dơi táo xanh) thay MINTY, giữ kỹ năng lướt (hồ sơ cũ:
    // SDSave.migrate theo RETIRED dưới).
    // 03/12 (anh duyệt runner-work/heroes15/bang_mo_ta.md): +7 hero mới, mỗi hero một CẶP thú (pair) + combo ẩn (COMBOS dưới). Thứ tự =
    // hạng rồi cấp mở (giá cùng tiền tăng theo). Hero / thú mới có `nw`: lưới HEROES / PETS 4 x 2 chỉ hiện 8 thẻ cũ tới khi anh duyệt
    // lưới cuộn (SDData.shown / GRID15). Cấp mở chỉnh cho thang "giá cùng tiền + lv không giảm" (harness check ecoCheck): CAPTAIN
    // Lv 20 -> 26, CLOUD 30 -> 40, FROST 45 -> 60, ASTRO 65 -> 80 (giá giữ như bảng anh duyệt).
    // 07/12 (anh duyệt runner-work/heroes15/catinh/bang_15_catinh.md): dàn 15 hero LÀM LẠI cho cá tính rõ — GIỮ id + kỹ năng + kinh tế,
    // đổi người / tên / tên kỹ năng; `tier` = huy hiệu hạng D (khởi đầu) / C / B / A / S (cao nhất) trên thẻ (SDHeroes.TAG theo rar chỉ còn cho thú).
    var HEROES = [
        { id: 'gummy', name: 'GUMMY', tier: 'D', rar: 'common', price: null, look: 'bear', pair: 'bee',
          sk: { k: 'bounce', every: 10, val: [4, 10] }, desc: 'Jelly Bounce: every 10th jump drops {val} candies' },
        // hồi năng lượng theo nhịp: cấp 1 = 0,5 năng lượng / s (bù 17 % tụt 3 / s), cấp 10 = 1,14 / s (38 %) — ngang rùa thú
        // thường (0,4 -> 1,08 / s) nhưng là kỹ năng hero, không chiếm chỗ thú
        { id: 'peachy', name: 'JELLY BELLE', tier: 'D', rar: 'common', price: { c: 1500 }, lv: 3, look: 'peach', pair: 'turtle',
          sk: { k: 'heart', cd: [20, 14], val: [10, 16] }, desc: 'Sweet Heart: heals {val} energy every {cd}s' },
        // POPPY (08/12 thay DRIZZLE, id giữ 'mallow'): giữ JUMP trên không -> thổi bóng kẹo cao su rơi chậm (SDCore.C.FLOAT_V), tối đa dur
        // giây mỗi lần bay (nạp lại khi chạm đất); bóng = sprite riêng phập phồng / đung đưa, hết lướt thì nổ (SDPlay._drawUmb)
        { id: 'mallow', name: 'POPPY', tier: 'D', rar: 'common', price: { c: 2000 }, lv: 5, look: 'bunny', pair: 'hamster', nw: 1,
          sk: { k: 'float', dur: [1.5, 3] }, desc: 'Bubble Float: hold JUMP in the air to float {dur}s' },
        { id: 'imp', name: 'ROCKY ROAD', tier: 'C', rar: 'common', price: { c: 3000 }, lv: 8, look: 'imp', pair: 'dragon',
          sk: { k: 'dash', every: 300, dur: [1.2, 2.4] }, desc: 'Kickflip Dash: dash {dur}s every 300 m' },
        { id: 'choco', name: 'BJORN BRITTLE', tier: 'C', rar: 'rare', price: { c: 4500 }, lv: 12, look: 'knight', pair: 'penguin',
          sk: { k: 'shield', cd: [30, 18] }, desc: 'Viking Shield: block 1 hit, recharge {cd}s' },
        // PUDDING PAL: tự hồi sinh 1 lần / ván (hết năng lượng hoặc rơi hố) với val x năng lượng tối đa. Đi cùng LEMON PHOENIX: dùng
        // LẦN LƯỢT — hero trước, thú sau, mỗi lần đúng mức của con đó (anh chốt 03/12)
        { id: 'pudding', name: 'ZOMBO', tier: 'C', rar: 'rare', price: { c: 5500 }, lv: 16, look: 'flan', pair: 'snail', nw: 1,
          sk: { k: 'wobble', val: [0.2, 0.45] }, desc: 'Back From Dead: revives you once with {val}% energy' },
        // tia điện theo nhịp: phá mọi chướng ngại trong quãng SDCore.C.ZAP_T giây chạy phía trước (+ điểm phá) + hút kẹo gần
        // (bán kính thú SDCore.C.PET_R) dur giây; hiếm như CHOCO (hồi chiêu 30 -> 18 s), yếu hơn LOLLI sử thi (3 s, kẹo to)
        { id: 'lemon', name: 'DR. FIZZ', tier: 'B', rar: 'rare', price: { c: 7000 }, lv: 24, look: 'lemon', pair: 'phoenix',
          sk: { k: 'zap', cd: [30, 18], dur: [2, 4] }, desc: 'Tesla Zap: zap obstacles + magnet {dur}s every {cd}s' },
        // CARAMEL CAPTAIN: mỗi cd giây xu x2 trong dur giây + mưa xu nhỏ (SDCore.C.GOLD_RAIN đồng phía trước)
        { id: 'captain', name: 'CAPTAIN MOLASSES', tier: 'B', rar: 'rare', price: { c: 8000 }, lv: 26, look: 'pirate', pair: 'parrot', nw: 1,
          sk: { k: 'gold', cd: [35, 22], dur: [3, 6] }, desc: 'Gold Rush: coins x2 for {dur}s + coin rain every {cd}s' },
        { id: 'lolli', name: 'GRANNY GRIMBERRY', tier: 'B', rar: 'epic', price: { g: 180 }, lv: 34, look: 'witch', pair: 'owl',
          sk: { k: 'sweet', cd: [40, 26], dur: [3, 3] }, desc: 'Hex Candy: obstacles turn to candy (3s) every {cd}s' },
        // COTTON CLOUD: luôn nhảy 3 lần; lần thứ 3 cao x lần nhảy đôi (x: 0,75 -> 1) + rắc val kẹo phía trước
        { id: 'cloud', name: 'BONBON NINJA', tier: 'A', rar: 'epic', price: { g: 220 }, lv: 40, look: 'cotton', pair: 'whale', nw: 1,
          sk: { k: 'hop', val: [1, 5], x: [0.75, 1] }, desc: 'Shadow Leap: triple jump, the 3rd jump drops {val} candies' },
        { id: 'soda', name: 'COUNT CHERRYFANG', tier: 'A', rar: 'epic', price: { g: 300 }, lv: 56, look: 'ninja', pair: 'bird',
          sk: { k: 'phase', cd: [35, 22], dur: [2, 3.5] }, desc: 'Mist Form: pass through obstacles {dur}s every {cd}s' },
        // MINT FROST: mỗi cd giây chậm màn 30 % (SDCore.C.FROST_K) trong dur giây, kẹo ăn lúc đó x2 điểm
        { id: 'frost', name: 'TOFFEEBEARD', tier: 'A', rar: 'epic', price: { g: 360 }, lv: 60, look: 'yeti', pair: 'mammoth', nw: 1,
          sk: { k: 'frost', cd: [40, 25], dur: [3, 5] }, desc: 'Time Warp: slow time 30% + candy x2 for {dur}s every {cd}s' },
        { id: 'queen', name: 'EMPRESS GLACE', tier: 'S', rar: 'legendary', price: { g: 480 }, lv: 75, look: 'prism', pair: 'sheep',
          sk: { k: 'royal', val: [3, 8], dur: [1, 3] }, desc: 'Royal Decree: big candies give {val} coins, FEVER +{dur}s' },
        // BUBBLE ASTRO: mỗi cd giây bay trong bong bóng ở làn trên (SDCore.C.BUB_Y) dur giây: miễn thương, hút kẹo hai làn
        { id: 'astro', name: 'SERAPH MERINGUE', tier: 'S', rar: 'legendary', price: { g: 520 }, lv: 80, look: 'astro', pair: 'pup', nw: 1,
          // 03/12 (anh: TĂNG Bubble Ride, S phải mạnh hơn hạng A rõ ràng, không vượt QUEEN về xu — tools/sd/balance15.js): cd 45..30 ->
          // 32..20, dur 3..5 -> 4..7, kẹo ăn trong bong bóng x2 điểm. Bot (NODRAIN, 2 seed): 24848 -> 34430 điểm / phút (A cao nhất
          // CLOUD 30550), kẹo 709 -> 771 / phút, xu 63,8 -> 65,5 / phút (QUEEN 83,8)
          sk: { k: 'bubble', cd: [32, 20], dur: [4, 7] }, desc: 'Holy Flight: fly safe in a shining shield {dur}s every {cd}s, candies x2' },
        // STAR SPRINKLE: mỗi cd giây mưa sao kẹo phía trước dur giây (SDCore.C.STAR_RATE sao / s), mỗi sao = 5 kẹo
        { id: 'star', name: 'LORD BRIMSTONE', tier: 'S', rar: 'legendary', price: { g: 600 }, lv: 90, look: 'donut', pair: 'unicorn', nw: 1,
          sk: { k: 'stars', cd: [40, 28], dur: [3, 5] }, desc: 'Meteor Storm: candy meteors rain {dur}s every {cd}s' }
    ];
    // hero đã BỎ khỏi dàn (02/12): hồ sơ cũ đang có -> SDSave.migrate: có 'to' (cùng hạng, cùng giá, cùng đường giá nâng) thì đổi
    // sang hero đó ở CÙNG cấp; không có (hoặc đã có hero 'to') thì HOÀN đúng giá mở + tổng xu đã nâng (bảng giá lúc bỏ)
    var RETIRED = {
        toffee: { rar: 'rare', price: { c: 7000 }, to: 'lemon' },
        cotton: { rar: 'epic', price: { g: 230 }, to: '' },
        mint: { rar: 'common', price: { c: 3000 }, to: 'imp' }
    };
    // năng lực thú: hồi chiêu thể loại ~20-29 s cấp 1, giảm ~35 % tới cấp tối đa
    // 03/12: +7 thú cặp với hero mới (pair) + đổi tên 5 thú cũ (giữ id + năng lực): CUPCAKE BEE -> GUMMY BEE, DONUT TURTLE -> PEACH
    // TURTLE, CHOCO-MINT PENGUIN -> CHOCO PENGUIN, CANDY-CORN PHOENIX -> LEMON PHOENIX, GUMBALL BIRD -> FIZZY BIRD. Năng lực bị động
    // (combo, soften, chill, haste, luck) không có cd.
    var PETS = [
        { id: 'bee', name: 'GUMMY BEE', rar: 'common', price: null, pair: 'gummy',
          ab: { k: 'vacuum', cd: [8, 5.2], dur: [1.5, 1.5] }, desc: 'pulls nearby candies every {cd}s' },
        { id: 'owl', name: 'LOLLIPOP OWL', rar: 'common', price: { c: 1000 }, lv: 1, pair: 'lolli',
          ab: { k: 'letter', cd: [28, 18] }, desc: 'brings a missing FEVER letter every {cd}s' },
        // MALLOW HAMSTER: chuỗi kẹo khó đứt (khe giữ chuỗi 0,8 -> val giây), va chạm chỉ mất nửa chuỗi
        { id: 'hamster', name: 'MALLOW HAMSTER', rar: 'common', price: { c: 2000 }, lv: 5, pair: 'mallow', nw: 1,
          ab: { k: 'combo', val: [1.4, 2.0] }, desc: 'candy chain holds {val}s, hits only cut it in half' },
        { id: 'turtle', name: 'PEACH TURTLE', rar: 'common', price: { c: 3000 }, lv: 8, pair: 'peachy',
          ab: { k: 'heal', cd: [20, 13], val: [8, 14] }, desc: 'heals {val} energy every {cd}s' },
        { id: 'bird', name: 'FIZZY BIRD', rar: 'rare', price: { c: 5500 }, lv: 18, pair: 'soda',
          ab: { k: 'coin', cd: [12, 8], val: [2, 4] }, desc: 'brings {val} coins every {cd}s' },
        // FLAN SNAIL: va chạm mất ít năng lượng hơn val (40 -> 32 .. 24)
        { id: 'snail', name: 'FLAN SNAIL', rar: 'rare', price: { c: 7000 }, lv: 22, pair: 'pudding', nw: 1,
          ab: { k: 'soften', val: [0.2, 0.4] }, desc: 'hits cost {val}% less energy' },
        // TOFFEE PARROT: mỗi cd giây bắn kẹo đạn phá chướng ngại gần nhất phía trước (trong SDCore.C.CANNON_R), nổ ra val kẹo
        { id: 'parrot', name: 'TOFFEE PARROT', rar: 'rare', price: { c: 8000 }, lv: 26, pair: 'captain', nw: 1,
          ab: { k: 'cannon', cd: [25, 16], val: [5, 10] }, desc: 'blasts an obstacle into {val} candies every {cd}s' },
        { id: 'dragon', name: 'GUMMY DRAGON', rar: 'rare', price: { c: 9000 }, lv: 30, pair: 'imp',
          ab: { k: 'giant', cd: [40, 26], dur: [2, 3.5] }, desc: 'makes you giant {dur}s every {cd}s' },
        { id: 'sheep', name: 'MARSHMALLOW SHEEP', rar: 'epic', price: { g: 200 }, lv: 38, pair: 'queen',
          ab: { k: 'cushion', val: [1, 2] }, desc: 'saves you from {val} fall(s) per run' },
        // COTTON WHALE: mỗi cd giây val kẹo thường phía trước thành kẹo to
        { id: 'whale', name: 'COTTON WHALE', rar: 'epic', price: { g: 230 }, lv: 44, pair: 'cloud', nw: 1,
          ab: { k: 'bigcandy', cd: [18, 12], val: [6, 12] }, desc: 'turns {val} candies into big ones every {cd}s' },
        { id: 'penguin', name: 'CHOCO PENGUIN', rar: 'epic', price: { g: 260 }, lv: 50, pair: 'choco',
          ab: { k: 'points', val: [0.05, 0.15] }, desc: '+{val}% points' },
        // MINT MAMMOTH: năng lượng tụt chậm hơn val (3 -> 2,55 .. 2,1 / s)
        { id: 'mammoth', name: 'MINT MAMMOTH', rar: 'epic', price: { g: 320 }, lv: 56, pair: 'frost', nw: 1,
          ab: { k: 'chill', val: [0.15, 0.3] }, desc: 'energy drains {val}% slower' },
        { id: 'phoenix', name: 'LEMON PHOENIX', rar: 'legendary', price: { g: 380 }, lv: 65, pair: 'lemon',
          ab: { k: 'rebirth', val: [0.4, 0.8] }, desc: 'revives you once with {val}% energy' },
        // ASTRO PUP: hồi chiêu kỹ năng hero nhanh hơn val (hero theo nhịp nhảy / mét rút nhịp theo)
        { id: 'pup', name: 'ASTRO PUP', rar: 'legendary', price: { g: 450 }, lv: 72, pair: 'astro', nw: 1,
          ab: { k: 'haste', val: [0.1, 0.25] }, desc: 'hero skill recharges {val}% faster' },
        // SPRINKLE UNICORN: vật phẩm trên đường (nam châm / khổng lồ / lướt) ra nhiều hơn val, mỗi vật phẩm dài thêm val / 2
        { id: 'unicorn', name: 'SPRINKLE UNICORN', rar: 'legendary', price: { g: 520 }, lv: 85, pair: 'star', nw: 1,
          ab: { k: 'luck', val: [0.2, 0.4] }, desc: '{val}% more power-ups, each lasts longer' }
    ];
    // COMBO ẨN theo cặp hero + thú (anh duyệt 03/12: 7 cặp mới + 8 cặp cũ). Chỉ bật khi đi ĐÚNG cặp (SDData.mods -> M.combo = id hero).
    // Số + luật chạy ở SDCore (tìm `combo ===`). name / desc tiếng Anh cho popup SECRET COMBO + chữ bay trong ván.
    var COMBOS = {
        mallow: { pet: 'hamster', name: 'BUBBLE TROUBLE', desc: 'Float 1s longer and pull candies while floating' },
        pudding: { pet: 'snail', name: 'DOUBLE WOBBLE', desc: 'Wobble Revive +15% energy and a caramel shield' },
        captain: { pet: 'parrot', name: 'BROADSIDE', desc: 'Gold Rush fires the cannon, its candies turn to coins, +1s' },
        cloud: { pet: 'whale', name: 'CLOUD SPOUT', desc: 'Every 3rd jump turns 3 candies into big ones' },
        frost: { pet: 'mammoth', name: 'DEEP FREEZE', desc: 'No energy drain in Frost Time, +1s' },
        astro: { pet: 'pup', name: 'TWIN BUBBLE', desc: 'Bubble pulls wider and pops into 10 candies' },
        star: { pet: 'unicorn', name: 'WISH UPON A STAR', desc: 'Meteor Storm +1s and ends with a power-up star' },
        gummy: { pet: 'bee', name: 'HONEY BOUNCE', desc: 'Every 10th jump drops 2 more candies, the bee pulls them in' },
        peachy: { pet: 'turtle', name: 'TWIN HEARTS', desc: 'Each heal makes the other heal 2s sooner' },
        imp: { pet: 'dragon', name: 'DRAGON DASH', desc: 'Imp Dash +0.5s, smashed obstacles drop 3 candies' },
        choco: { pet: 'penguin', name: 'CHOCO ARMOR', desc: 'A blocked hit bursts 5 candies + points x1.5 for 2s' },
        lemon: { pet: 'phoenix', name: 'THUNDERBIRD', desc: 'Rebirth zaps every obstacle on screen + Lemon Zap now' },
        lolli: { pet: 'owl', name: 'NIGHT SPELL', desc: 'Every Sweet Spell brings a FEVER letter' },
        soda: { pet: 'bird', name: 'FIZZY POP', desc: 'Fizz Step +0.5s, each obstacle passed bursts 2 candies' },
        queen: { pet: 'sheep', name: 'ROYAL CUSHION', desc: 'A pit save bounces you up with big candies + 1s shield' }
    };
    var COMBO_ON = true;       // anh duyệt cả 15 combo (03/12)
    // lưới HEROES / PETS cuộn 15 thẻ (mockup anh duyệt runner-work/heroes15/gui, ghép 03/12 rl-o: SDHeroes.m15 / _view) — false = lưới
    // 4 x 2 cũ (8 thẻ, hero / thú mới nw ẩn khỏi lưới + cửa hàng). Lõi / kỹ năng / combo / harness dùng đủ 15.
    var GRID15 = true;
    // kho báu: e = [[loại, giá trị 1 sao], ...]; drainK = giảm tụt máu (tỉ lệ), heartK = bình hồi thêm (tỉ lệ), *P = phần trăm (tỉ lệ),
    // *T = giây, hpAdd = máu tối đa. Huyền thoại 2 hiệu ứng (thể loại: ~nửa đồ hạng cao có >= 2 hiệu ứng).
    var TREASURES = [
        { id: 'sprinkle', name: 'RAINBOW SPRINKLES', rar: 'common', e: [['fvT', 0.4]] },
        // tên theo HÌNH kit k_treasures (pha B, keys.md mục 4: id / hiệu ứng / số giữ nguyên, chỉ đổi tên cho khớp hình)
        { id: 'spoon', name: 'MAGIC FEATHER', rar: 'common', e: [['heartK', 0.1]] },
        { id: 'mitt', name: 'CANDY KEY', rar: 'common', e: [['hpAdd', 6]] },
        { id: 'jar', name: 'SWEET COMPASS', rar: 'common', e: [['coinP', 0.04]] },
        { id: 'whisk', name: 'MAGNET WHISK', rar: 'common', e: [['magT', 1]] },
        { id: 'bell', name: 'FEVER BELL', rar: 'rare', e: [['fvT', 0.8]] },
        { id: 'clock', name: 'CHOCO WATCH', rar: 'rare', e: [['drainK', 0.06]] },
        { id: 'piggy', name: 'LUCKY AMULET', rar: 'rare', e: [['coinP', 0.07]] },
        { id: 'cape', name: 'JELLY SHIELD', rar: 'rare', e: [['invT', 0.3]] },
        { id: 'rocket', name: 'MAGIC ORB', rar: 'rare', e: [['dashT', 0.8]] },
        { id: 'crown', name: 'CANDY CROWN', rar: 'epic', e: [['candyP', 0.06]] },
        { id: 'heart', name: 'HEART LOCKET', rar: 'epic', e: [['hpAdd', 14]] },
        { id: 'hourglass', name: 'JELLY HOURGLASS', rar: 'epic', e: [['drainK', 0.1]] },
        { id: 'mushroom', name: 'GIANT CRYSTAL', rar: 'epic', e: [['giantT', 1.2]] },
        { id: 'star', name: 'WISHING WAND', rar: 'legendary', e: [['fvT', 1.5], ['candyP', 0.05]] },
        { id: 'goldbag', name: 'GOLD MAGNET', rar: 'legendary', e: [['coinP', 0.12], ['magT', 1.5]] }
    ];
    var DRAW_RATE = { common: 0.55, rare: 0.30, epic: 0.12, legendary: 0.03 };   // thể loại không ghi tỉ lệ bốc -> số mình
    var DRAW_GEMS = 30, DRAW_FREE_MS = 3 * 3600000;
    var DUP_NEED = [1, 2, 3, 4];          // số bản trùng để lên sao 2 / 3 / 4 / 5
    var SHOP = {
        gift: { coins: 150, perDay: 1 },              // quà ngày: xem video
        pile: { coins: 100, perDay: 3 },              // đống xu: xem video
        vidGems: { gems: 5, perDay: 2 },              // ngọc bằng video x / 2 mỗi ngày
        bags: [{ gems: 20, coins: 1500 }, { gems: 50, coins: 4000 }, { gems: 120, coins: 10500 }]   // 75 -> 87,5 xu / ngọc
    };
    // nhiệm vụ ngày: op 'add' = cộng dồn trong ngày, 'max' = một ván; goal theo độ khó 1 / 2 / 3 (= điểm)
    var MISSIONS = [
        { k: 'runs', op: 'add', goal: [3, 6, 10], text: 'Play {n} runs' },
        { k: 'meters', op: 'add', goal: [1500, 4000, 8000], text: 'Run {n} m' },
        { k: 'candies', op: 'add', goal: [300, 800, 1500], text: 'Collect {n} candies' },
        { k: 'coins', op: 'add', goal: [60, 150, 300], text: 'Collect {n} coins' },
        { k: 'fevers', op: 'add', goal: [2, 5, 9], text: 'Enter FEVER {n} times' },
        { k: 'score', op: 'max', goal: [5000, 12000, 20000], text: 'Score {n} in one run' },
        { k: 'smash', op: 'add', goal: [5, 15, 30], text: 'Smash {n} obstacles' },
        { k: 'jumps', op: 'add', goal: [100, 250, 500], text: 'Jump {n} times' },
        { k: 'skill', op: 'add', goal: [3, 8, 15], text: 'Use your hero skill {n} times' },
        { k: 'pet', op: 'add', goal: [5, 12, 25], text: 'Pet helps {n} times' }
    ];
    var MISS_DIFF = [1, 2, 2, 2, 3];      // 5 nhiệm vụ / ngày, điểm = độ khó (tổng 10)
    var CHESTS = [{ at: 3, coins: 150, gems: 3 }, { at: 6, coins: 300, gems: 5 }, { at: 9, coins: 300, gems: 8 }];
    // thành tích: bậc tăng ~x15-20 từ đầu tới cuối (thể loại); thưởng theo bậc
    var ACH = [
        { k: 'meters', tiers: [1000, 5000, 20000, 60000, 150000], text: 'Run {n} m in total' },
        { k: 'candies', tiers: [500, 3000, 12000, 40000, 100000], text: 'Collect {n} candies' },
        { k: 'runs', tiers: [10, 50, 150, 400, 1000], text: 'Play {n} runs' },
        { k: 'best', tiers: [5000, 15000, 30000, 60000, 100000], text: 'Best score {n}' },
        { k: 'fevers', tiers: [5, 30, 100, 300, 800], text: 'Enter FEVER {n} times' },
        { k: 'smash', tiers: [20, 100, 400, 1200, 3000], text: 'Smash {n} obstacles' },
        { k: 'heroes', tiers: [2, 4, 6, 8], text: 'Own {n} heroes' }
    ];
    var ACH_PAY = [{ coins: 100, gems: 2 }, { coins: 250, gems: 4 }, { coins: 500, gems: 6 }, { coins: 1000, gems: 10 }, { coins: 2000, gems: 15 }];
    // boost trước ván (1 ván): giá thể loại tỉ lệ 1 : 1 : 2 (cơ bản : cơ bản : xuất phát nhanh); RANDOM = video, 1 trong RND
    // kinh tế chốt 02/12 (runner-work/eco/SPEC_KINH_TE.md): 300 / 150 / 150 (giữ tỉ lệ 2 : 1 : 1, hiệu ứng giữ nguyên)
    var BOOSTS = [
        { id: 'head', name: 'HEAD START', price: 300, m: 350 },         // lướt 350 m đầu
        { id: 'energy', name: 'BIG ENERGY', price: 150, hp: 35 },       // máu tối đa +35 cả ván
        { id: 'magnet', name: 'MAGNET START', price: 150, s: 15 }       // nam châm 15 s đầu
    ];
    var RND_BOOSTS = ['head', 'energy', 'magnet', 'lucky'];             // lucky = xu +25 % cả ván
    var LUCKY_COIN = 0.25;
    // quà ngày 7 ngày (nhận 1 lần / ngày, hết 7 ngày quay lại ngày 1; x2 bằng video)
    var DAILY = [{ coins: 100 }, { coins: 150 }, { gems: 5 }, { coins: 250 }, { draw: 1 }, { coins: 400 }, { gems: 15 }];
    // hết ván: thưởng kẹo = floor(kẹo / CANDY_PER_COIN) xu (SDSave.endRun); thưởng tuần: ngọc theo hạng 1..5 tuần cũ (SDMeta.week)
    var CANDY_PER_COIN = 25;   // 02/12: đường kẹo dày như gốc + lưới kẹo FEVER (kẹo / ván 774 -> 1530) -> 10 thành 25, xu / ván giữ ~147 như bản chốt
    var RANK_GEMS = [30, 20, 12, 8, 4];

    var byId = function (arr) { var o = {}; for (var i = 0; i < arr.length; i++) o[arr[i].id] = arr[i]; return o; };
    var H = byId(HEROES), P = byId(PETS), T = byId(TREASURES);

    function lerp(ab, lv) {
        if (!ab) return 0;
        var u = (Math.max(1, Math.min(LV_MAX, lv | 0 || 1)) - 1) / (LV_MAX - 1);
        return ab[0] + (ab[1] - ab[0]) * u;
    }
    function r2(v) { return Math.round(v * 100) / 100; }

    function hero(id) { return H[id] || null; }
    /** Combo ẩn của hero hid (bảng COMBOS: { pet, name, desc }) hoặc null. */
    function combo(hid) { return COMBOS[hid] || null; }
    /** Combo đang bật của cặp hero hid + thú pid ('' = không). */
    function comboOf(hid, pid) { return COMBO_ON && COMBOS[hid] && pid && COMBOS[hid].pet === pid ? hid : ''; }
    /** Hàng hiện ở lưới HEROES / PETS + cửa hàng (kind 'hero' | 'pet'): GRID15 false -> bỏ hero / thú mới (nw). */
    function shown(kind) {
        var A = kind === 'pet' ? PETS : HEROES, o = [];
        for (var i = 0; i < A.length; i++) if (GRID15 || !A[i].nw) o.push(A[i]);
        return o;
    }
    function pet(id) { return P[id] || null; }
    function treasure(id) { return T[id] || null; }

    /** Kỹ năng hero ở cấp lv: { k, every, cd, dur, val } (số đã nội suy). */
    function skill(id, lv) {
        var h = H[id];
        if (!h) return null;
        var s = h.sk;
        return { k: s.k, every: s.every || 0, cd: r2(lerp(s.cd, lv)), dur: r2(lerp(s.dur, lv)),
                 val: s.k === 'bounce' || s.k === 'hop' ? Math.round(lerp(s.val, lv)) : r2(lerp(s.val, lv)), x: r2(lerp(s.x, lv)) };
    }
    /** Năng lực thú ở cấp lv. */
    function ability(id, lv) {
        var p = P[id];
        if (!p) return null;
        var a = p.ab, v = lerp(a.val, lv);
        if (a.k === 'cushion') v = (lv | 0) >= LV_MAX ? 2 : 1;
        else if (a.k === 'coin' || a.k === 'cannon' || a.k === 'bigcandy') v = Math.round(v);
        else v = r2(v);
        return { k: a.k, cd: r2(lerp(a.cd, lv)), dur: r2(lerp(a.dur, lv)), val: v };
    }
    /** Giá nâng cấp cấp lv -> lv + 1 (xu) theo độ hiếm; 0 = đã tối đa. */
    function upCostR(rar, lv) {
        var R = RAR[rar];
        if (!R || lv >= LV_MAX) return 0;
        return Math.round(R.up * Math.pow(R.g, Math.max(0, lv - 1)) / 10) * 10;
    }
    /** Giá nâng cấp cấp lv -> lv + 1 (xu); 0 = đã tối đa. */
    function upCost(id, lv) {
        var row = H[id] || P[id];
        return row ? upCostR(row.rar, lv) : 0;
    }
    /** Tổng xu đã nâng từ cấp 1 lên cấp lv (độ hiếm rar). */
    function upSpent(rar, lv) { var s = 0; for (var l = 1; l < Math.min(LV_MAX, lv | 0); l++) s += upCostR(rar, l); return s; }
    /** Tổng xu nâng từ cấp 1 lên tối đa. */
    function upTotal(id) { var s = 0; for (var lv = 1; lv < LV_MAX; lv++) s += upCost(id, lv); return s; }
    /** Giá trị hiệu ứng kho báu theo sao. */
    function treVal(v, stars) { return v * (1 + 0.2 * (Math.max(1, Math.min(STAR_MAX, stars | 0 || 1)) - 1)); }

    /**
     * Hiệu ứng cho một ván từ hồ sơ p (hero / pet đang dùng + cấp, kho báu đang đeo + sao) và boost b ({ head, energy, magnet,
     * lucky } true/false — SDMeta.takeBoosts). Hồ sơ mặc định (Gummy cấp 1, không thú) -> chỉ kỹ năng nảy (không đổi vật lý).
     */
    function mods(p, b) {
        var M = { sk: null, pet: null, fvT: 0, hpAdd: 0, coinP: 0, candyP: 0, drainK: 1, magT: 0, giantT: 0, dashT: 0, heartK: 1,
                  invT: 0, head: 0, energy: 0, magStart: 0, hero: 'gummy', petId: '', combo: '', comboGap: 0, hitK: 1, powK: 1, luck: 0 };
        p = p || {};
        var hid = H[p.hero] ? p.hero : 'gummy';
        M.hero = hid;
        M.sk = skill(hid, (p.hl && p.hl[hid]) || 1);
        if (p.pet && P[p.pet] && p.pl && p.pl[p.pet]) {
            M.pet = ability(p.pet, p.pl[p.pet]);
            M.petId = p.pet;
            var pk = M.pet.k, pv = M.pet.val;
            if (pk === 'points') { M.candyP += pv; M.pet.cd = 0; }
            else if (pk === 'combo') { M.comboGap = pv; M.pet.cd = 0; }                  // khe giữ chuỗi kẹo (thay SDCore.C.COMBO_GAP)
            else if (pk === 'soften') { M.hitK = 1 - pv; M.pet.cd = 0; }                // va chạm mất ít năng lượng hơn
            else if (pk === 'chill') { M.drainK *= 1 - pv; M.pet.cd = 0; }              // tụt năng lượng chậm hơn
            else if (pk === 'luck') { M.luck = pv; M.powK = 1 + pv * 0.5; M.pet.cd = 0; }   // vật phẩm nhiều hơn + dài hơn
            else if (pk === 'haste') {                                                    // hồi chiêu hero nhanh hơn (nhịp nhảy / mét rút theo)
                M.pet.cd = 0;
                if (M.sk.cd) M.sk.cd = r2(M.sk.cd * (1 - pv));
                if (M.sk.every) M.sk.every = Math.max(1, Math.round(M.sk.every * (1 - pv)));
            }
            // combo ẩn: đúng cặp hero + thú (luật chạy ở SDCore, tìm `combo ===`)
            M.combo = comboOf(hid, p.pet);
            if (M.combo === 'imp' || M.combo === 'soda') M.sk.dur = r2(M.sk.dur + 0.5);       // DRAGON DASH / FIZZY POP: +0,5 s
            else if (M.combo === 'pudding') M.sk.val = r2(M.sk.val + 0.15);                   // DOUBLE WOBBLE: +15 % năng lượng
            else if (M.combo === 'captain' || M.combo === 'frost' || M.combo === 'star') M.sk.dur = r2(M.sk.dur + 1);   // +1 s
        }
        var tr = p.tre || {}, eq = tr.eq || [], seen = {};
        for (var i = 0; i < eq.length; i++) {
            var t = T[eq[i]];
            if (!t || seen[t.id] || !(tr.own && tr.own[t.id])) continue;
            seen[t.id] = 1;
            if (i >= 2 && (p.lv | 0) < SLOT3_LV) continue;
            for (var j = 0; j < t.e.length; j++) {
                var k = t.e[j][0], v = treVal(t.e[j][1], tr.own[t.id]);
                if (k === 'drainK') M.drainK *= 1 - v;
                else if (k === 'heartK') M.heartK += v;
                else M[k] += v;
            }
        }
        b = b || {};
        if (b.head) M.head = BOOSTS[0].m;
        if (b.energy) M.energy = BOOSTS[1].hp;
        if (b.magnet) M.magStart = BOOSTS[2].s;
        if (b.lucky) M.coinP += LUCKY_COIN;
        return M;
    }

    return { LV_MAX: LV_MAX, STAR_MAX: STAR_MAX, SLOT3_LV: SLOT3_LV, RAR: RAR, HEROES: HEROES, RETIRED: RETIRED, PETS: PETS, TREASURES: TREASURES,
             DRAW_RATE: DRAW_RATE, DRAW_GEMS: DRAW_GEMS, DRAW_FREE_MS: DRAW_FREE_MS, DUP_NEED: DUP_NEED, SHOP: SHOP,
             MISSIONS: MISSIONS, MISS_DIFF: MISS_DIFF, CHESTS: CHESTS, ACH: ACH, ACH_PAY: ACH_PAY, BOOSTS: BOOSTS,
             RND_BOOSTS: RND_BOOSTS, LUCKY_COIN: LUCKY_COIN, DAILY: DAILY, CANDY_PER_COIN: CANDY_PER_COIN, RANK_GEMS: RANK_GEMS,
             COMBOS: COMBOS, COMBO_ON: COMBO_ON, GRID15: GRID15, combo: combo, comboOf: comboOf, shown: shown,
             hero: hero, pet: pet, treasure: treasure, skill: skill, ability: ability, upCost: upCost, upSpent: upSpent, upTotal: upTotal,
             treVal: treVal, mods: mods };
})();
