// FILE: src/jsGames/HopBox/HBText.js
/**
 * Chữ tiếng Anh của Chick Carton (HopBox). Tên phần tử / tính năng theo skin của mình (KE-HOACH mục 3b, 7), không dùng tên gốc
 * Fluffy Drop. Câu mô tả phần tử dịch ý từ I2/level_element_* của gốc (NGHIEN-CUU Phụ lục C §8).
 */
var HBText = {
    GAME: 'Chick Carton',
    LEVEL: 'LEVEL',
    Level: 'Level',
    PLAY: 'PLAY',
    HARD: 'Hard',
    SUPER_HARD: 'Super Hard',
    DRAG_TUT: 'Drag the tray!',
    CONTINUE: 'CONTINUE',
    CLAIM: 'CLAIM',
    KEEP_GOING: 'Keep Going',
    TAP_CONTINUE: 'Tap to Continue',
    HOME: 'HOME',
    LEVEL_COMPLETE: 'LEVEL COMPLETE!',
    WELL_DONE: 'Well Done',
    ITEM_UNLOCKED: 'Item Unlocked',
    YOU_UNLOCKED: 'You have unlocked the',
    ACH_TITLE: 'ACHIEVEMENT',
    ACH_UNLOCKED: 'UNLOCKED',
    STREAK_TITLE: 'DAILY STREAK',
    STREAK_START: 'Start a new check-in round! Check in daily to claim the grand prize!',
    STREAK_MORE: 'Come back tomorrow to keep your streak!',
    LOGIN_TITLE: 'FARM CALENDAR',
    DAY: 'DAY',
    EXTRA_BONUS: 'Extra Bonus',
    GIFT_TITLE: 'MORNING BASKET',
    GIFT_DONE: 'Come back tomorrow for more gifts!',
    SETTINGS: 'SETTINGS',
    MUSIC: 'Music',
    SOUND: 'Sound',
    VIBRATE: 'Vibration',
    BREAK_TITLE: 'Taking a break?',
    BREAK_BODY: 'Leave now and this level starts over.',
    EXIT_BODY: 'Back to the game menu? Your progress is saved.',
    LEAVE: 'LEAVE',
    STAY: 'STAY',
    QUIT_TITLE: 'Leave Chick Carton?',
    HELP_TITLE: 'Help me!',
    HELP_BODY: 'No more moves. Use magnets to fill the trays!',
    HELP_FREE: 'FREE x3',
    RESTART: 'RESTART',
    MAGNET_HINT: 'Tap a tray to fill it!',
    BUY: 'BUY',
    FREE: 'FREE',
    NOT_ENOUGH: 'Not enough coins',
    AD_NOTICE_TITLE: 'Quick break!',
    AD_NOTICE_BODY: 'An ad is coming up. Tap the corner button to close the ad and keep playing.',
    AD_NOTICE_1: 'Tap the corner button to close the ad.',
    AD_NOTICE_2: 'Ads shown are not from Chick Carton!\nBeware of ads asking you to take action.',
    OK: 'OK',
    ON: 'ON',
    OFF: 'OFF',
    CHEST_FULL: 'Chest unlocked!',
    NEXT_CHEST: 'Only one more level to the next chest!',

    // phần tử (key = roadmap.elements[].key) - tên hiển thị + 1 câu mô tả
    EL: {
        elevator: ['Coop', 'Coops hold chicks. The window shows the next color.'],
        arrow: ['Arrow Tray', 'Moves only in the displayed direction!'],
        layer: ['Double Tray', 'Fill the inner layer first, then the outer one.'],
        // đợt 3 (I2 level_element_*, "holes" -> trays, "Fluffy Balls" -> chicks)
        combine: ['Tied Trays', 'Tied trays move together. Fill one of them to cut the knot.'],
        lock: ['Locked Tray', "Chained trays can't move until unlocked. Collect keys to unchain."],
        tower: ['Silo', 'Silos hold chicks. Chicks hop out on all four sides.'],
        star: ['Star Tray', 'Star chicks only hop into star trays.'],
        frozen: ['Frozen Tray', 'Break the ice by filling other trays.'],
        stone: ['Stone', 'Stones can be moved around.'],
        // đợt 4 (màn 200-450, I2 level_element_*: Crates / Barrier / Rope & Scissors / Color Path / Secret Hole / Barricade)
        crates: ['Crates', 'Break the crates by collecting chicks with hammers!'],
        gate: ['Gated Tray', 'Gates stop chicks from hopping in on that side.'],
        rope: ['Rope & Scissors', 'Collect scissors to cut the rope.'],
        floor: ['Color Path', 'Only trays of the same color can pass through.'],
        secret: ['Secret Tray', 'Secret trays can be moved. Fill the other trays to reveal them.'],
        barricade: ['Barricade', 'Shorten the barricade piece by piece by collecting chicks.']
    },
    // Pinata (màn 31, I2 pinata_*)
    // câu mở màn (StartTipsUILogic kiểu cũ, I2 level_start_text_*): mốc trăm, màn Hard (1..5 ngẫu nhiên), chơi lại
    START: {
        hundred: 'Congrats on reaching Level {0}!',
        start_1: 'Pass this level and beat {0}% players!',
        start_2: 'Warning: maximum fluff focus required!',
        start_3: 'Careful moves win tough levels.',
        start_4: 'This one looks simple... until it doesn\'t.',
        start_5: 'Deep breath... fluff steady... go!',
        restart: 'Puff up, stay calm, try again!'
    },
    PIN: {
        GUIDE: 'Move a tray through the Pinata to collect it!',
        PICK: 'Pick one!',
        OPEN_ALL: 'Open All',
        COLLECT: 'Collect',
        COLLECT_ALL: 'Collect all',
        TITLE: 'PINATA PARTY!'
    },
    // booster: tên + câu hướng dẫn trong popup Item Unlocked
    BO: {
        magnet: ['Magnet', 'Tap on a tray to fill it with chicks.'],
        claw: ['Claw', 'Tap a chick to drop it into a matching tray.'],
        shrinker: ['Shrinker', 'Tap a tray to shrink it into one cup.']
    },
    // hướng dẫn booster LẦN ĐẦU (v8): [bóng thoại chỉ ô trên kệ, bóng thoại chỉ đích trên bàn]
    BO_TUT: {
        magnet: ['The Magnet fills a tray with chicks at once. Tap it!', 'Tap this tray to fill it!'],
        claw: ['The Claw drops any chick into its tray. Tap it!', 'Tap this chick to drop it in!'],
        shrinker: ['The Shrinker turns a big tray into one cup. Tap it!', 'Tap this tray to shrink it!']
    },
    // achievement: [tiêu đề, câu {n}]
    ACH: {
        daily: ['ONE-DAY MILESTONE', '{n} LEVELS CLEARED IN ONE DAY!'],
        total: ['FARM VETERAN', '{n} LEVELS CLEARED!'],
        rescued: ['CHICK RESCUER', '{n} CHICKS RESCUED!'],
        speed: ['SPEED SOLVER', 'LEVEL CLEARED IN UNDER 60 SECONDS!'],
        days: ['EARLY BIRD', 'PLAYED ON {n} DIFFERENT DAYS!'],
        hard: ['TOUGH LEVEL SOLVER', '{n} HARD LEVELS CLEARED!']
    },
    PRAISE: ['Good!', 'Great!', 'Amazing!'],
    HALFWAY: '50% - nice!',
    COLOR_DONE: 'Color Complete!',
    WEEK: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],

    // ---------------------------------------------------------------- đợt 2 (meta màn 11-21 + màn thử): CHỈ THÊM
    // sự kiện thu thập (4 chủ đề xoay theo kỳ; key = HBMeta.eventTheme): [tên, câu Welcome, câu hướng dẫn trong màn]
    EV: {
        corn: ['CORN CRAZE', 'Complete levels, collect corn, and win rewards!', 'Collect chicks to get corn and rewards!'],
        berry: ['BERRY RUSH', 'Complete levels, collect berries, and win rewards!', 'Collect chicks to get berries and rewards!'],
        bow: ['BOW PARADE', 'Complete levels, collect bows, and win rewards!', 'Collect chicks to get bows and rewards!'],
        seed: ['SEED SPREE', 'Complete levels, collect seeds, and win rewards!', 'Collect chicks to get seeds and rewards!']
    },
    LETS_GO: 'LET\'S GO!',
    CONGRATS: 'Congratulations',
    COLLECT_REWARD: 'You got a Collection Reward!',
    GRAND_PRIZE: 'You won the Grand Prize!',
    // Duckling Derby
    DERBY: 'DUCKLING DERBY',
    DERBY_WELCOME: 'Collect ducklings, climb the leaderboard, and win great rewards!',
    HOW_TO_PLAY: 'How to Play',
    HOWTO: ['Collect Ducklings', 'Climb the Rankings', 'Move Up a League', 'Earn More Rewards'],
    HOWTO_PIC: [1, 2, 4, 3],                 // ảnh kit derby_howto_<n> theo thứ tự bước trên (3 = rổ thưởng, 4 = bục lên hạng)
    LEAGUES: ['Bronze League', 'Silver League', 'Gold League', 'Diamond League', 'Rainbow League'],
    DERBY_UP: 'Reach Rank 10 to move up when the event ends. Higher leagues offer better rewards!',
    DERBY_HOLD: 'Hold your rank to move up when the event ends. Climb higher for better rewards!',
    DERBY_ENDED: 'DERBY ENDED!',
    DERBY_MOVE_UP: 'MOVE UP A LEAGUE!',
    DERBY_RANK: 'You finished rank {n}!',
    DERBY_NO_PRIZE: 'Finish in the top 10 to win a prize next time!',
    DERBY_DOWN: 'You dropped to the {n}.',
    DERBY_STAY: 'You stay in the {n}.',
    DERBY_NEXT: 'You moved up to the {n}!',
    // Lucky Spin
    SPIN: 'SPIN',
    LUCKY_SPIN: 'LUCKY SPIN',
    SPIN_FREE: 'First spin is free today',
    SPIN_LEFT: '{n} chances remaining',
    SPIN_ONE: '1 chance remaining',
    SPIN_DONE: 'Come back tomorrow for more spins!',
    // heo đất
    PIGGY: 'PIGGY BANK',
    PIGGY_SAVE_MORE: 'Save More',
    PIGGY_BODY: 'Win levels to fill the piggy bank. Reach a goal to break it open!',
    PIGGY_READY: 'Goal reached! Break the piggy bank to collect your coins!',
    PIGGY_BREAK: 'BREAK',
    PIGGY_SAVED: 'Saved {n}',
    PIGGY_RULE: 'Win a level = +10 coins in the piggy',
    PIGGY_GET: 'GET +{n}',
    // cứu streak
    SAVE_STREAK: 'SAVE YOUR STREAK!',
    SAVE_STREAK_BODY: 'Your {n}-day streak was broken! Watch an ad to keep it going.',
    SAVE_STREAK_BTN: 'Save Streak',
    NO_THANKS: 'No, thanks',
    // màn thử
    TRY_EARLY: 'TRY IT EARLY',
    TRY_EARLY_TITLE: 'TRY IT EARLY!',
    TRY_EARLY_BODY: 'Play 2 levels with the {n} before it unlocks!',
    TRIAL: 'TRIAL',
    TRIAL_DONE: 'Trial Complete!',
    TRIAL_LEFT: 'Just {n} levels until you unlock',
    TRIAL_LEFT1: 'Just 1 level until you unlock',
    NEW: 'NEW',
    // achievement đủ bộ (title_hint kit + I2 gốc, "fluffies" -> chicks): [tên, câu {n}]
    ACH2: {
        total: ['LEVEL MASTER', '{n} LEVELS CLEARED!'],
        daily: ['ONE-DAY MILESTONE', '{n} LEVELS CLEARED IN ONE DAY!'],
        rescued: ['CHICK RESCUER', '{n} CHICKS RESCUED!'],
        speed: ['SPEED SOLVER', 'LEVEL CLEARED IN UNDER 60 SECONDS!'],
        days: ['SUNNY REGULAR', '{n} DAYS OF PLAY!'],
        hard: ['TOUGH LEVEL SOLVER', '{n} TOUGH LEVELS CLEARED!'],
        hard1: ['TOUGH LEVEL SOLVER', 'FIRST TOUGH LEVEL CLEARED!']
    },
    ACH_UNLOCKED_N: 'UNLOCKED {n}',
    CLAIM_X2: 'CLAIM x2',
    // tên bot bảng xếp hạng (lấy từ activity_tbrobotname gốc, chỉ ASCII)
    YOU: 'You',
    BOTS: ['Aaron', 'Adam', 'Adrian', 'Aiden', 'Alan', 'Albert', 'Andrew', 'Arthur', 'Blake', 'Brandon', 'Brian', 'Caleb',
           'Cameron', 'Charles', 'Chris', 'Daniel', 'David', 'Dylan', 'Edward', 'Elijah', 'Ethan', 'Felix', 'Finn', 'Gabriel',
           'George', 'Henry', 'Isaac', 'Jack', 'Jacob', 'James', 'Jason', 'Jeremy', 'John', 'Joseph', 'Julian', 'Kevin', 'Liam',
           'Lucas', 'Matthew', 'Nathan', 'Oliver', 'Owen', 'Patrick', 'Peter', 'Ryan', 'Samuel', 'Simon', 'Thomas', 'Victor',
           'Hugo', 'Leo', 'Miles', 'Theo', 'Wyatt', 'Abigail', 'Alice', 'Amelia', 'Anna', 'Ava', 'Bella', 'Brooke', 'Chloe',
           'Claire', 'Daisy', 'Ella', 'Emily', 'Emma', 'Grace', 'Hannah', 'Harper', 'Julia', 'Lily', 'Lucy', 'Mia', 'Olivia',
           'Paige', 'Riley', 'Sarah', 'Sophia', 'Stella', 'Zoe', 'Clara', 'Ember', 'Iris', 'Poppy', 'Quinn', 'Ruby', 'Willow',
           'Hazel', 'Nova', 'Olive', 'Alex', 'Charlie', 'Casey', 'Jordan', 'Morgan', 'Avery', 'Parker', 'Sophie', 'Jess',
           'player2356', 'player5072', 'player8104', 'player4019', 'player5066', 'cola321', 'cookie943', 'molly8', 'chloe834',
           'sleepysnow', 'dan66', 'peachcozy', 'sillystar', 'ghost692', 'emma_356', 'bunny641', 'blue783', 'avery233', 'leo669',
           'eric621', 'zzz484', 'rainblue', 'tinypanda', 'kitty19', 'wafflemoon', 'duck128', 'tom_527', 'luke95', 'happy474',
           'avery975', 'aaaa576', 'jack709', 'doggo61', 'kiwipizza', 'jamie802', 'milk646', 'amber586', 'waffle18', 'anna594',
           'mason770', 'pizza944', 'grace_608', 'matt231', 'fox752', 'chill696', 'hellopeach', 'bear832', 'megan209',
           'riley150', 'moon113', 'hehe719', 'snowmoon', 'kitty149', 'bluechill', 'yep702', 'toast651', 'beanpink', 'yep917',
           'kevin615', 'lucas492', 'aaaa321', 'zoe911', 'owen550', 'nick966', 'bee383', 'coffee639'],

    fmt: function (s, n) { return String(s).replace('{n}', n); },
    /** 1250 -> "1,250" */
    num: function (n) {
        var s = String(Math.max(0, Math.floor(n))), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return s + out;
    },

    // ---- Journey "Lantern Trail" (cụm 2, HBJUi / HBJMeta; I2 gốc journey_* - "Treasure Journey" -> skin Lantern Trail)
    J: {
        BUTTON: 'JOURNEY',
        TITLE: 'Lantern Trail',
        WELCOME: 'Collect stars and earn treasures along your journey!',
        GO: 'Let\'s Go!',
        GUIDE_LOBBY: 'A new Journey mode is unlocked! Tap to check it out.',
        GUIDE_NODE: 'Tap here to start your adventure',
        GUIDE_TIMER: 'The faster you clear, the more stars you earn. Don\'t worry - the timer running out won\'t make you fail!',
        COMPLETE: 'Challenge Complete!',
        JOURNEY: 'JOURNEY',
        CLAIM: 'Claim',
        EXTRA: 'Extra Bonus',
        MAP: 'MAP',
        ALL_DONE: 'Trail complete! New lanterns soon.',
        // câu khen [dòng 1, dòng 2 trước số %, dòng 2 sau số %] (số % màu xanh như mockup); 1 = mockup mj_complete (bỏ "Genius!"
        // cho vừa 2 dòng), 2-5 = I2 gốc, 6 (0 sao = hết giờ) gốc ghi "Lightning fast!" sai nghĩa -> đổi
        ENC: {
            journey_encourage_1: ['Three stars on your first try!', 'You beat ', '% of players!'],
            journey_encourage_2: ['Nailed it on your first try!', 'You beat ', '% of players!'],
            journey_encourage_3: ['Star earned!', 'You beat ', '% of players!'],
            journey_encourage_4: ['Two stars earned!', 'You beat ', '% of players!'],
            journey_encourage_5: ['Three-star clear!', 'You beat ', '% of players!'],
            journey_encourage_6: ['Trail cleared!', 'You beat ', '% of players!']
        }
    }
};
if (typeof module !== 'undefined' && module.exports) { module.exports = HBText; }
