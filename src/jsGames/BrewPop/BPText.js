// FILE: src/jsGames/BrewPop/BPText.js
/** Chữ hiển thị của Brew Pop! (tiếng Anh, đúng chữ trên mockup đã duyệt m4_* / m5_*). */
var BPText = {
    day: function (n) { return 'DAY ' + n; },
    speed: '2x',
    stack: function (n) { return 'x' + n; },
    shops: {
        hut: { name: 'Mossy Hut', sign: 'MOSSY HUT' },
        cave: { name: 'Desert Oasis', sign: 'DESERT OASIS' },       // 20/11 đổi theme sa mạc (trước Crystal Cave)
        lava: { name: 'Frosty Igloo', sign: 'FROSTY IGLOO' }
    },
    tools: { cauldron: 'Fryer', mortar: 'Mortar', infuser: 'Infuser', filler: 'Soda Tap', griddle: 'Griddle',
             board: 'Board', coat: 'Flour Bowl',
             // tiệm 2 (Desert Oasis) / tiệm 3 (Frosty Igloo)
             grinder: 'Bean Mill', maker: 'Brewer', oven: 'Clay Oven',
             conemaker: 'Cone Press', blender: 'Blender', shaver: 'Ice Shaver', mixer: 'Shake Mixer' },
    decor: { lantern: ['Lantern', 'Post'], flowers: ['Flower', 'Pots'], sign: ['Shop', 'Sign'], bench: ['Garden', 'Bench'] },
    boosters: {
        pick: { name: 'Magic Hand', desc: ['Grab any ingredient', 'from the back rows!'] },
        shift: { name: 'Crate Lift', desc: ['Push the back crates', 'up to the front!'] },
        auto: { name: 'Auto Brew', desc: ['Brews one whole order', 'for a customer!'] },
        stack: { name: 'Magic Sack', desc: ['Packs 5 table cells', 'into one sack!'] }
    },
    // hướng dẫn ngày 1 (BPBoard._tut*): mỗi câu 1-2 dòng; thẻ chạm để qua câu
    tut: {
        hi: [['Welcome to your very own', 'magic diner!'], ["Let's open for business!"]],
        want: [['Your first customer wants', 'a yummy burger!']],
        tap: ['Tap the ingredient you need!'],
        cook: ['It cooks by itself, then goes', 'to the customer. Nice!'],
        rules: [['Well done! Serve every', 'customer to finish the day.'], ['Careful! If the table', 'fills up, you lose!'],
                ["Don't keep customers", 'waiting too long!']],
        next: 'Tap to continue'
    },
    // giới thiệu khách đặc biệt lần đầu (BPBoard._introCust): mỗi trang 2 dòng
    intro: {
        hurry: [['This guest is in a hurry!', 'Watch the ring on the order.'], ['Serve before the ring runs', 'out, or the day is lost!']],
        courier: [['The Owl Courier is here', 'to pick up a delivery!'], ['Finish every dish before', 'the ring runs out!']],
        // trum hung du (anh 20/11 "de nguoi choi co tam li phai lam nhanh")
        boss: [['The Ogre Warlord stomps in', 'and he HATES waiting!'], ['Serve him before the ring', 'runs out, or the day is lost!']]
    },
    // khách đặc biệt riêng tiệm 2-3 (BPG.SHOPCUST, 20/11): thiếu thì dùng intro chung
    introShop: {
        cave: { courier: [['The Falcon Courier is here', 'to pick up a delivery!'], ['Finish every dish before', 'the ring runs out!']],
                boss: [['The Sphinx Pharaoh is here', 'and he HATES waiting!'], ['Serve him before the ring', 'runs out, or the day is lost!']] },
        lava: { courier: [['The Husky Courier is here', 'to pick up a delivery!'], ['Finish every dish before', 'the ring runs out!']],
                boss: [['The Yeti King stomps in', 'and he HATES waiting!'], ['Serve him before the ring', 'runs out, or the day is lost!']] }
    },
    ui: {
        full: 'Full', play: 'PLAY', dayN: function (n) { return 'Day ' + n; }, tabShop: 'SHOP', tabHome: 'HOME',
        tabMap: 'MAP', dayOf: function (n, m) { return 'Day ' + n + '/' + m; }, needDay: 'Day 30',
        upgrade: 'UPGRADE', tools: 'Tools', decor: 'Decor', faster: 'Faster cooking', maxed: 'Max speed',
        // thẻ dụng cụ (anh 16/11 "text thừa": 5 thẻ cùng một dòng Faster cooking) -> tốc độ nấu hiện tại » cấp sau
        speedUp: function (a, b) { return 'Speed ×' + a + ' » ×' + b; },
        speedMax: function (a) { return 'Max speed ×' + a; },
        built: function (n, m) { return n + '/' + m; },
        win: function (n) { return 'DAY ' + n + ' COMPLETE!'; }, next: 'NEXT', x2: 'x2',
        closed: 'SHOP CLOSED!', lostLife: 'You lost a life', retry: 'RETRY', home: 'HOME',
        save: {
            slots: { title: 'OUT OF SPACE!', msg: ['Pack the table into', 'a magic bag?'] },
            move: { title: 'NO MOVES!', msg: ['Push the stuck crates', 'back to the front?'] },
            time: { title: "TIME'S UP!", msg: ['Calm the customers', 'and keep serving?'] }
        },
        free: 'FREE', hard: 'HARD DAY!', superHard: 'SUPER HARD!', newBooster: 'NEW BOOSTER!', gotIt: 'GOT IT',
        daily: 'DAILY GIFTS', claim: 'CLAIM', resets: function (t) { return 'Resets in ' + t; },
        login: '7-DAY LOGIN', loginDay: function (n) { return 'Day ' + n; },
        paused: 'PAUSED', settings: 'SETTINGS', music: 'Music', sound: 'Sound', vib: 'Vibration', resume: 'RESUME', quit: 'QUIT',
        noLives: 'NO LIVES!', nextLife: function (t) { return 'Next life in ' + t; },
        leftToday: function (n) { return n + ' left today'; }, plusMin: function (n) { return '+' + n + 'm'; },
        adNotReady: 'No video right now. Try again later!', noGems: 'Not enough gems', noFreeGems: 'No more free gems today!',
        noGemsTitle: 'NEED GEMS', needMore: function (n) { return 'You need ' + n + ' more gems'; },
        watchFor: 'Watch a video for free gems!', noMoreVideos: 'No more free videos today', later: 'LATER', shop: 'SHOP',
        winFirst: function (n) { return 'Win Day ' + n + ' first!'; },
        boss: 'BOSS!',
        freeGem: 'Free', freeDone: 'Done', nextFree: function (t) { return 'Next free gems in ' + t; },
        freeTomorrow: 'More free gems tomorrow!', loginTomorrow: 'Come back tomorrow for your next gift!', tipGems: function (n) { return '+' + n; },
        exitTitle: 'EXIT GAME', exitMsg: ['Back to the game menu?', 'Your progress is saved.'], stay: 'STAY', exit: 'EXIT',
        noCoins: 'Not enough coins to build', noCoinsTitle: 'NEED COINS', getCoinsTitle: 'GET COINS',
        needCoins: function (n) { return 'You need ' + n + ' more coins'; }, earnCoins: 'Serve customers to earn coins!',
        tradeGems: function (g, c) { return 'Trade ' + g + ' gems for ' + c + ' coins'; },
        tip: ['Tap an order to', 'see its recipe!'],
        locked: function (s) { return 'Pass day 30 of ' + s + ' to unlock'; }, soon: 'Coming soon!',
        bought: 'Got it!', infLives: 'Unlimited lives!'
    }
};
