// FILE: src/jsGames/SkewerSort/SSText.js
/**
 * Chữ hiển thị (tiếng Anh, như mọi game trong app) + cấu hình kinh tế / vật phẩm của Skewer Sort.
 *
 * Vật phẩm: làm đủ 7 cái (luật ở SSCore.boost*), HIỆN 4 cái (anh chốt 27/10), mỗi cái gỡ một kiểu thua:
 *   mortar (Hammer)  — chạm một xiên: dọn cả bộ ba loại đó kể cả xiên nằm lớp sau -> phục vụ khách ngay;
 *   juice (Potion)   — +20 giây đồng hồ màn -> thua vì giờ (anh 27/10: thay Freeze);
 *   tray             — thêm một quầy trống, mỗi màn một lần -> bàn chật hết chỗ;
 *   key              — gỡ ngay ô đặc biệt / giữ nắp quan tài -> các màn có khoá (từ màn 11).
 * Mỗi vật phẩm lấy bằng video tối đa 1 lần mỗi màn (SSUi.buy, anh 27/10).
 * ẨN (dùng sau, bật bằng cách thêm vào SHOWN): hourglass (Freeze: ngưng đồng hồ + kiên nhẫn khách 15 giây), broom
 * (xáo — may rủi, tray gỡ bế tắc chắc hơn), ladle (gom một quầy — Hammer làm gọn hơn).
 */
var SSDefs = {
    // anh 27/10: Potion (+20 s) thay Freeze trên thanh vật phẩm, mở ở màn 6 như Freeze cũ; Freeze ẩn
    SHOWN: ['mortar', 'juice', 'tray', 'key'],
    ORDER: ['mortar', 'juice', 'tray', 'key', 'hourglass', 'broom', 'ladle'],
    UNLOCK: { mortar: 3, juice: 6, tray: 8, key: 11, hourglass: 1, broom: 1, ladle: 1 },
    PRICE: { mortar: 200, hourglass: 80, tray: 150, key: 100, broom: 60, juice: 80, ladle: 120 },
    FREE_ON_UNLOCK: 2,
    START_COINS: 100,
    REWARD: { E: 10, N: 20, H: 35, X: 50 },
    FREEZE_SECONDS: 15,
    JUICE_SECONDS: 20,
    REVIVE_SECONDS: 30,
    LEVELS: 50,
    LOOP_FROM: 11            // hết 50 màn: chơi vòng lại màn 11..50, số màn hiển thị vẫn tăng
};

var SSText = {
    TIER: { E: 'Easy', N: 'Normal', H: 'Hard', X: 'Super Hard' },
    TIER_BANNER: { H: 'HARD!', X: 'SUPER HARD!' },

    OBST: {
        web: { title: 'Spider Web', text: 'This stall is wrapped in webs. Every match anywhere tears one layer. At 0 it opens up.' },
        stone: { title: 'Mossy Rock', text: 'Only a match in a NEIGHBOR stall (left, right, above or below) cracks the rock. Match right next to it!' },
        mummy: { title: 'Mummy', text: 'Each match unwraps one bandage, but every 15 seconds without a match it wraps one back on!' },
        coffin: { title: 'Coffin', text: 'The lid opens and shuts on a timer. While it is shut you can\'t take or place skewers. Time your moves!' }
    },
    KINDS: {
        normal: { name: 'Skeleton', text: 'Wants one kind of skewer. Match a set of 3 before the patience bar runs out, or you lose!' },
        double: { name: 'Vampire', text: 'Orders twice. When the first order is done, a second one comes with less time.' },
        hurry: { name: 'Bat', text: 'Very little patience, but only asks for a kind that already shows 3 skewers. Grab them fast!' },
        combo: { name: 'Frankie', text: 'Orders two kinds at once. Match both sets, in any order.' },
        generous: { name: 'Jack', text: 'Serve him and he gives +10 seconds to the level clock.' },
        picky: { name: 'Count Picky', text: 'While he waits, matching any OTHER kind costs him 4 seconds of patience.' },
        hungry: { name: 'Werewolf', text: 'Three orders in a row, each one more urgent than the last.' },
        easy: { name: 'Ghost', text: 'Any set of 3 will do. Take a breather!' },
        impatient: { name: 'Oni', text: 'His patience drains faster and faster. Don\'t leave him to the last second.' }
    },
    // hai thẻ truyện chạy một lần trước thẻ How to Play (SSBoard._cards, cờ ss_profile.seen.story)
    STORY: [
        { title: 'Hollow Lane', icon: 'hazel_idle', text: 'Every Halloween night, young witch Hazel and Pumpkin the cat open their skewer stall on Hollow Lane.' },
        { title: 'Hungry Monsters', icon: 'cust_normal_happy', text: 'Monsters line up for treats! Sort the mixed-up skewers and serve every order in time.' }
    ],
    INTRO: {
        basic: { title: 'How to Play', text: 'Drag a skewer to an empty spot in another stall. 3 of the same kind in one stall clear away. Clear them all to win!' },
        layers: { title: 'Next Row', text: 'The little bar under each stall shows the skewers coming next. Empty a stall and that row moves up.' },
        seats2: { title: 'Two Customers', text: 'Two seats now: two customers can wait at the same time, each with their own patience.' }
    },
    // khung chữ hướng dẫn trong ván (SSBoard._coach): bong bóng kem + Hazel chỉ tay; lần đầu gặp mỗi thứ (anh 27/10:
    // "tutorial nên có thêm text, có slot nền")
    COACH: {
        drag: 'Drag this skewer to the empty spot!',
        clear: '3 of the same kind clear away. Clear them all to win!',
        layers: 'The bar under a stall shows its next skewers. Empty the stall to bring them up!',
        hint: 'Stuck? Try this move!',
        web: 'Every match anywhere tears one layer of web!',
        stone: 'Match right NEXT to the rock to crack it!',
        mummy: 'Keep matching, or the mummy wraps back up!',
        coffin: 'Take or place skewers only while the lid is open!',
        c_normal: 'Make the set the customer wants before the bar runs out!',
        seats2: 'Two customers at once - keep both of them happy!'
    },
    BOOST: {
        mortar: { name: 'Hammer', text: 'Tap a skewer to smash every skewer of that kind on the board, even hidden ones.', aim: 'Tap a skewer to smash its kind!' },
        hourglass: { name: 'Freeze', text: 'Stops the clock and every customer\'s patience for 15 seconds.' },
        tray: { name: 'Extra Tray', text: 'Adds an empty 3-slot tray to the board until the level ends.' },
        key: { name: 'Bone Key', text: 'Tap a special stall to free it from web, rock or mummy at once. A coffin stays open for 20 seconds.', aim: 'Tap a web, rock, mummy or coffin!' },
        broom: { name: 'Shuffle', text: 'Shuffles all skewers on the open stalls.' },
        juice: { name: 'Potion', text: 'Adds 20 seconds to the level clock.' },
        ladle: { name: 'Magic Ladle', text: 'Tap a stall to pull in a full set of its most common kind and clear it.', aim: 'Tap a stall to fill it with a set!' }
    },
    UI: {
        level: 'LEVEL', play: 'PLAY', levels: 'LEVELS', paused: 'PAUSED', resume: 'RESUME', restart: 'RESTART',
        home: 'HOME', sound: 'SOUND', music: 'MUSIC', on: 'ON', off: 'OFF', complete: 'LEVEL COMPLETE!',
        next: 'NEXT', retry: 'RETRY', gotIt: 'GOT IT', go: 'LET\'S GO!', newBooster: 'NEW BOOSTER!',
        free: 'FREE x', buy: 'BUY', watch: 'WATCH', noThanks: 'NO THANKS', cont: 'CONTINUE?', close: 'CLOSE',
        timeUp: 'TIME\'S UP!', noMoves: 'NO MORE MOVES!', left: ' LEFT!', failed: 'LEVEL FAILED',
        reviveTime: 'Watch a video for +30 seconds', reviveOrder: 'Watch a video and the customer waits again',
        reviveStuck: 'Watch a video for an extra tray', notEnough: 'Not enough coins', unlockAt: 'Unlocks at level ',
        trayUsed: 'The extra tray is already out', noSpecial: 'No special stall to open', cancelAim: 'Tap the booster again to cancel',
        rewrap: 'The mummy wrapped up again!', served: 'Served!', next2: 'One more order!', wrong: 'Wrong kind!',
        anyKind: 'ANY', clearedOf: ' / ', soon: 'More levels soon - replaying the spooky ones!', reward: 'REWARD',
        adNotReady: 'No video right now, try again later', adUsed: 'Video used this level', title2: 'HALLOWEEN NIGHT', story: 'HALLOWEEN NIGHT',
        theme: 'Halloween Night',
        cheat: 'CHEAT', gold: 'GOLD', cheatTheme: 'THEME NOW', cheatAuto: 'SYSTEM'
    }
};

/** Tên theme trên bảng cheat (không đổi theo theme đang mở). */
SSText.THEME_NAMES = { halloween: 'HALLOWEEN', noel: 'NOEL' };

/**
 * Chữ riêng của theme Noel (anh duyệt ý tưởng 28/10): đêm Giáng sinh ở chợ phiên làng tuyết Pinebrook, tiên lùn Holly
 * + tuần lộc con Pip mở sạp xiên ngọt. Luật / mã ô đặc biệt / mã khách / mã vật phẩm giữ nguyên, chỉ đổi tên + lời:
 * web = băng giá phủ quầy, stone = khối băng, mummy = hộp quà buộc ruy băng, coffin = lò nướng đóng / mở cửa.
 * SSText.applyTheme(name) chép đè các khoá này lên bản gốc Halloween (giữ bản gốc để đổi qua lại trong phiên).
 */
SSText.THEMES = {
    noel: {
        OBST: {
            web: { title: 'Frost', text: 'This stall is frozen over. Every match anywhere melts one layer. At 0 it opens up.' },
            stone: { title: 'Ice Block', text: 'Only a match in a NEIGHBOR stall (left, right, above or below) cracks the ice. Match right next to it!' },
            mummy: { title: 'Gift Wrap', text: 'Each match unties one ribbon, but every 15 seconds without a match it ties one back on!' },
            coffin: { title: 'Oven', text: 'The oven door opens and shuts on a timer. While it is shut you can\'t take or place skewers. Time your moves!' }
        },
        KINDS: {
            normal: { name: 'Snowman' }, double: { name: 'Polar Bear' }, hurry: { name: 'Gingerbread' },
            combo: { name: 'Yeti' }, generous: { name: 'Santa' }, picky: { name: 'Nutcracker' },
            hungry: { name: 'Reindeer' }, easy: { name: 'Snow Bunny' }, impatient: { name: 'Penguin' }
        },
        STORY: [
            { title: 'Pinebrook Market', icon: 'hazel_idle', text: 'On Christmas Eve, Holly the elf and Pip the little reindeer open a sweet skewer stall at the Pinebrook snow market.' },
            { title: 'Snowy Guests', icon: 'cust_normal_happy', text: 'The snowstorm delayed Santa\'s sleigh, so the whole village lines up for treats! Sort the skewers and serve every order in time.' }
        ],
        COACH: {
            web: 'Every match anywhere melts one layer of frost!',
            stone: 'Match right NEXT to the ice block to crack it!',
            mummy: 'Keep matching, or the ribbon ties back up!',
            coffin: 'Take or place skewers only while the oven is open!'
        },
        BOOST: {
            mortar: { name: 'Hammer' },
            hourglass: { name: 'Freeze' },
            key: { name: 'Key', text: 'Tap a special stall to free it from frost, ice or ribbons at once. An oven stays open for 20 seconds.', aim: 'Tap frost, ice, a gift or an oven!' },
            broom: { name: 'Shuffle' },
            juice: { name: 'Cocoa', text: 'Adds 20 seconds to the level clock.' },
            ladle: { name: 'Magic Spoon' }
        },
        UI: {
            rewrap: 'The gift tied itself up again!', soon: 'More levels soon - replaying the cozy ones!',
            title2: 'CHRISTMAS EVE', story: 'CHRISTMAS EVE', theme: 'Christmas Eve'
        }
    }
};

(function () {
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function merge(dst, src) {
        for (var k in src) {
            if (src[k] && typeof src[k] === 'object' && !(src[k] instanceof Array) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
            else dst[k] = clone(src[k]);
        }
    }
    var KEYS = ['OBST', 'KINDS', 'STORY', 'COACH', 'BOOST', 'UI'], base = {};
    KEYS.forEach(function (k) { base[k] = clone(SSText[k]); });
    /** Chép chữ của theme lên SSText (halloween = bản gốc). Gọi từ SSArt.setTheme. */
    SSText.applyTheme = function (name) {
        KEYS.forEach(function (k) { SSText[k] = clone(base[k]); });
        var o = SSText.THEMES[name];
        if (o) merge(SSText, o);
    };
})();
