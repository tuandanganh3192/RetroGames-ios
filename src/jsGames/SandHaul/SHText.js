// FILE: src/jsGames/SandHaul/SHText.js
/**
 * Chữ của Sky Sand: Airport Jam (tiếng Anh như mockup anh duyệt ss_*.png). Một chỗ để sửa câu chữ; khoá trùng tên nhãn
 * trong SHArt.TEXT (cỡ / vị trí, khung 1080 x 1620 của mockup). Art thật (sh_*) không có chữ nướng sẵn: mọi chữ do code viết.
 */
var SHText = {
    level: 'LEVEL %d',
    win_title: 'LEVEL COMPLETE!',
    win_claim: 'CLAIM x3',
    win_continue: 'CONTINUE',
    revive_title: 'RUNWAY FULL!',
    revive_body: 'Add 1 more slot to keep going?',
    revive_free: 'FREE',
    revive_giveup: 'GIVE UP',
    slot_close: 'NO THANKS',
    fail_title: 'LEVEL FAILED',
    fail_body: "Don't give up!",
    fail_retry: 'TRY AGAIN',
    fail_home: 'HOME',
    boost_title: 'NEW BOOSTER!',
    boost_ok: 'GOT IT',
    boost_desc: {
        hammer: 'Tap a plane on the\nrunway to fill it\ninstantly!',
        wand: 'Tap any plane in the\napron to send it to\nthe VIP spot!',
        rainbow: 'A rainbow plane\ntakes sand of\nEVERY colour!'
    },
    // hammer = khoá cũ, icon phễu đổ đầy (ui5); rainbow = máy bay cầu vồng (16/11, thay Shuffle)
    boost_name: { hammer: 'Quick Fill', wand: 'Magic Wand', rainbow: 'Rainbow Plane' },
    more_title: 'GET MORE',
    more_body: 'Watch a short video\nto get 1 %s',
    more_free: 'FREE',
    set_title: 'SETTINGS',
    lvl_title: 'SELECT LEVEL',
    set_music: 'MUSIC',
    set_sound: 'SOUND',
    set_vibrate: 'VIBRATE',
    set_privacy: 'PRIVACY POLICY',
    hint_hammer: 'Tap a plane on the taxiway',
    hint_wand: 'Tap a plane in the apron',
    praise: ['Nice!', 'Great!', 'Awesome!', 'Amazing!'],     // khen chuỗi cất cánh (SHBoard._praise)
    // NPC hướng dẫn (SHGuide, 15/11)
    tut_tap: 'Tap this plane to send\nit to the taxiway!',
    tut_sand: 'Each plane collects sand\nof its own colour!',
    tut_win: 'Clear the whole picture\nto win. Have fun!',
    guide_hammer: 'Tap any circled plane\nto fill it up instantly!',
    guide_rainbow: 'Rainbow Plane takes\nsand of ANY colour!',
    rainbow_hint: 'Rainbow Plane is coming!',
    guide_wand: 'Tap a plane in the apron\nto fly it to the VIP spot!',
    toast_locked: 'Unlocks at level %d',
    toast_coins: 'Not enough coins',
    toast_no_ad: 'No video right now, try later',
    toast_max_slot: 'Taxiway is at max size',
    toast_reason: {
        busy: 'Wait a moment', no_sand: 'No sand left', no_track_car: 'No plane on the taxiway',
        vip_busy: 'VIP spot is busy', no_parked: 'No plane in the apron'
    },
    cheat: 'CHEAT',
    cheat_go: 'PLAY',
    cheat_coins: '+10,000 coins',
    cheat_boost: '+5 each booster',
    cheat_win: 'Win this level',
    cheat_bot: 'Auto-play bot',
    cheat_add: 'ADD',
    cheat_win_btn: 'WIN',

    fmt: function (s) {
        var a = arguments, k = 1;
        return String(s).replace(/%[sd]/g, function () { return k < a.length ? String(a[k++]) : ''; });
    },

    /** 1250 -> "1,250" (như mockup). */
    num: function (n) {
        var s = String(Math.max(0, Math.floor(n))), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return s + out;
    }
};
