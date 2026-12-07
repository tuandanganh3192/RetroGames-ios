// FILE: src/jsGames/ManorMysteries/MNData.js
/**
 * Manor Mysteries - dữ liệu tĩnh: nhân vật, phòng dinh thự, đồ vật, tên vụ án, mức khó.
 * ES5 thuần (chạy được cả node lẫn JSB). Mọi tên / câu chữ là của mình, không lấy từ game nào khác.
 */
var MNData = (function () {
    // Đồ vật: stand = đứng / ngồi lên được; còn lại là vật CẢN (không ai vào ô đó).
    var OBJ = {
        chair:     { stand: true,  noun: 'chair',            beside: true },
        rug:       { stand: true,  noun: 'rug',              beside: false },
        bed:       { stand: true,  noun: 'bed',              beside: true, size: 2 },
        table:     { stand: false, noun: 'table' },
        bookshelf: { stand: false, noun: 'bookshelf' },
        piano:     { stand: false, noun: 'piano' },
        plant:     { stand: false, noun: 'potted plant' },
        statue:    { stand: false, noun: 'statue' },
        clock:     { stand: false, noun: 'grandfather clock' },
        barrel:    { stand: false, noun: 'barrel' },
        cabinet:   { stand: false, noun: 'cabinet' },
        fireplace: { stand: false, noun: 'fireplace' },
        billiard:  { stand: false, noun: 'billiard table' },
        cuerack:   { stand: false, noun: 'cue rack' },
        stove:     { stand: false, noun: 'stove' },
        painting:  { stand: false, noun: 'painting' }
    };
    for (var k in OBJ) if (OBJ.hasOwnProperty(k) && OBJ[k].beside === undefined) OBJ[k].beside = true;

    // Phòng dinh thự + bộ đồ hay có (thứ tự = ưu tiên đặt). edge = đặt sát tường phòng.
    // Món ĐẦU = đồ ĐẶC TRƯNG bắt buộc (anh 01/12: tên phòng phải khớp đồ nhìn thấy): MNGen bỏ bàn nào có phòng thiếu nó
    // (sig2 = phải đủ 2 ô như bàn bi-a / bàn ăn dài). SIG = loại đồ đặc trưng theo phòng (harness kiểm).
    var ROOMS = {
        'Study':         [{ t: 'table' }, { t: 'chair' }, { t: 'bookshelf', edge: true }, { t: 'rug' }],
        'Library':       [{ t: 'bookshelf', edge: true }, { t: 'bookshelf', edge: true }, { t: 'chair' }, { t: 'rug' }],
        'Dining Room':   [{ t: 'table', blob: 2, sig2: true }, { t: 'chair' }, { t: 'chair' }, { t: 'cabinet', edge: true }],
        'Ballroom':      [{ t: 'piano' }, { t: 'rug', blob: 2 }, { t: 'statue', edge: true }, { t: 'clock', edge: true }],
        'Kitchen':       [{ t: 'stove', edge: true }, { t: 'table' }, { t: 'cabinet', edge: true }, { t: 'barrel', edge: true }, { t: 'chair' }],
        'Greenhouse':    [{ t: 'plant' }, { t: 'plant' }, { t: 'chair' }, { t: 'plant' }],
        'Parlour':       [{ t: 'fireplace', edge: true }, { t: 'chair' }, { t: 'rug', blob: 2 }, { t: 'plant' }],
        'Billiard Room': [{ t: 'billiard', blob: 2, sig2: true }, { t: 'cuerack', edge: true }, { t: 'chair' }, { t: 'clock', edge: true }],
        'Gallery':       [{ t: 'statue' }, { t: 'painting', edge: true }, { t: 'rug', blob: 2 }, { t: 'statue', edge: true }],
        'Wine Cellar':   [{ t: 'barrel', edge: true }, { t: 'barrel', edge: true }, { t: 'chair' }],
        'Hall':          [{ t: 'clock', edge: true }, { t: 'rug', blob: 2 }, { t: 'statue', edge: true }],
        'Music Room':    [{ t: 'piano' }, { t: 'chair' }, { t: 'rug' }],
        'Bedroom':       [{ t: 'bed' }, { t: 'cabinet', edge: true }, { t: 'rug' }],
        'Garden':        [{ t: 'plant' }, { t: 'statue' }, { t: 'chair' }, { t: 'plant' }]
    };
    var SIG = {};
    for (var rn in ROOMS) if (ROOMS.hasOwnProperty(rn)) SIG[rn] = { t: ROOMS[rn][0].t, two: !!ROOMS[rn][0].sig2 || ROOMS[rn][0].t === 'bed' };
    var ROOM_NAMES = [];
    for (var r in ROOMS) if (ROOMS.hasOwnProperty(r)) ROOM_NAMES.push(r);

    // Nhân vật theo chữ cái (mỗi chữ 2 biến thể nam / nữ). V luôn là nạn nhân. Dàn t6 (30/11): Agatha, Basil, Clara, Doyle,
    // Edna, Lord Victor (thay Agnes, Dr. Dalton, Eleanor, Lord Vane; pack levels/*.json đổi tên theo, lời giải giữ nguyên).
    // g: 0 = nam (He), 1 = nữ (She).
    var CAST = {
        A: [{ name: 'Ambrose', role: 'the Steward', g: 0 }, { name: 'Agatha', role: 'the Housekeeper', g: 1 }],
        B: [{ name: 'Beatrice', role: 'the Maid', g: 1 }, { name: 'Basil', role: 'the Valet', g: 0 }],
        C: [{ name: 'Colonel Crane', role: 'the Colonel', g: 0 }, { name: 'Clara', role: 'the Governess', g: 1 }],
        D: [{ name: 'Doyle', role: 'the Butler', g: 0 }, { name: 'Dorothy', role: 'the Nurse', g: 1 }],
        E: [{ name: 'Edna', role: 'the Cook', g: 1 }, { name: 'Edmund', role: 'the Nephew', g: 0 }],
        F: [{ name: 'Felix', role: 'the Gardener', g: 0 }, { name: 'Florence', role: 'the Painter', g: 1 }],
        G: [{ name: 'Greta', role: 'the Cook', g: 1 }, { name: 'Gilbert', role: 'the Chauffeur', g: 0 }],
        H: [{ name: 'Harriet', role: 'the Heiress', g: 1 }, { name: 'Hugo', role: 'the Lawyer', g: 0 }],
        V: [{ name: 'Lord Victor', role: 'the Victim', g: 0 }, { name: 'Lady Violet', role: 'the Victim', g: 1 }]
    };

    var TITLES = [
        'The Missing Will', 'A Cold Supper', 'Midnight Bells', 'The Locked Library', 'Poison at Tea',
        'The Last Waltz', 'The Broken Clock', 'Shadows in the Hall', 'The Velvet Glove', 'A Toast Gone Wrong',
        'The Silent Study', 'Tea at Four', 'Ballroom Secrets', 'The Crimson Letter', 'A Storm at Dusk',
        'The Empty Chair', 'Footsteps Upstairs', 'The Garden Gate', 'A Candle Snuffed', 'The Butler Rang Twice',
        'The Hidden Key', 'A Rose for Nobody', 'The Cellar Door', 'Fog on the Moor', 'The Final Course',
        'The Silver Spoon', 'A Bitter Brandy', 'The Portrait Room', 'Whispers at Supper', 'The Twelfth Guest'
    ];

    // 5 mức khó: cạnh lưới, số phòng, bộ luật suy luận được phép, trọng số loại lời khai.
    var LEVELS = {
        veryeasy: { key: 'veryeasy', label: 'VERY EASY', n: 5, rooms: [3, 4], rules: 1, maxAtoms: 2,
                    w: { room: 4, beside: 4, on: 3, alone: 2, with: 1.5, notOn: 0.4, corner: 0.6, border: 0.6 } },
        easy:     { key: 'easy', label: 'EASY', n: 6, rooms: [4, 5], rules: 1, maxAtoms: 2,
                    w: { room: 3.5, beside: 4, on: 3, alone: 2, with: 2, notRoom: 0.6, notOn: 0.6, corner: 0.8, border: 0.6, compass: 0.3 } },
        medium:   { key: 'medium', label: 'MEDIUM', n: 7, rooms: [4, 5], rules: 2, maxAtoms: 3, min3: 1, min4: 0,
                    w: { room: 2, beside: 4, on: 2.8, alone: 2, with: 2, notRoom: 1, notBeside: 1, notOn: 0.8, corner: 1, border: 0.6, compass: 0.8, notWith: 0.6 } },
        hard:     { key: 'hard', label: 'HARD', n: 8, rooms: [5, 6], rules: 3, maxAtoms: 3, min3: 2, min4: 1,
                    w: { room: 0.9, beside: 2.4, on: 1.6, alone: 1.2, with: 1.2, notRoom: 1.8, notBeside: 2.6, notOn: 1.3, corner: 0.9, border: 0.5, compass: 2, notWith: 1.6 } },
        expert:   { key: 'expert', label: 'EXPERT', n: 9, rooms: [6, 7], rules: 3, maxAtoms: 4, min3: 2, min4: 3,
                    w: { room: 0.7, beside: 2, on: 1.4, alone: 1, with: 1, notRoom: 2, notBeside: 3, notOn: 1.5, corner: 0.8, border: 0.4, compass: 2.6, notWith: 2 } }
    };
    var LEVEL_ORDER = ['veryeasy', 'easy', 'medium', 'hard', 'expert'];

    return { OBJ: OBJ, ROOMS: ROOMS, SIG: SIG, ROOM_NAMES: ROOM_NAMES, CAST: CAST, TITLES: TITLES, LEVELS: LEVELS, LEVEL_ORDER: LEVEL_ORDER };
})();
