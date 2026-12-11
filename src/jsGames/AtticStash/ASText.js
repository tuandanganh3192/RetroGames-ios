// FILE: src/jsGames/AtticStash/ASText.js
/**
 * Mọi chuỗi chữ tiếng Anh của Attic Stash (font nhúng Baloo 2 chỉ có ASCII — không dấu tiếng Việt trên màn).
 *   ASText.T.play; ASText.fmt('LEVEL {0}', 7); ASText.num(1250) -> '1,250'
 */
var ASText = (function () {
    var T = {
        title1: 'ATTIC', title2: 'STASH',
        play: 'PLAY', level: 'LEVEL {0}', pickTitle: 'SELECT LEVEL', levelHard: 'HARD LEVEL', levelSuper: 'SUPER HARD',
        next: 'NEXT', claim: 'CLAIM', x3: 'x3', retry: 'TRY AGAIN', home: 'HOME',
        winTitle: 'LEVEL {0} CLEAR!', loseTitle: 'OUT OF SPACE!', loseSub: 'The tray is full.',
        revive: '+2 SLOTS', reviveSub: 'Watch a video to keep playing',
        leaveTitle: 'LEAVE LEVEL?', leaveSub: 'Your progress in this level will be lost.', leave: 'LEAVE', stay: 'KEEP PLAYING',
        newBoost: 'NEW BOOSTER!', gotIt: 'GOT IT',
        bHint: 'HINT', bUndo: 'UNDO', bSlots: '+1 SLOT',
        bHintSub: 'Lights up matching items to pick.', bUndoSub: 'Puts your last pick back.', bSlotsSub: 'Adds one tray slot for this level.',
        free: 'FREE', freeHint: 'FREE HINT',
        tut1: 'Tap 3 matching items!', tut2: 'Tap the items that are not covered.',
        blocked: 'Something is on top!', oneLeft: 'One slot left!', noUndo: 'Nothing to undo', maxSlots: 'Tray is at max size',
        locked: 'Unlocks at level {0}', noVideo: 'No video right now. Try again later.', lockLv: 'LV{0}'
    };

    function fmt(s) {
        var a = arguments;
        return String(s).replace(/\{(\d+)\}/g, function (m, i) { return String(a[(i | 0) + 1]); });
    }

    function num(n) {
        var s = String(Math.max(0, Math.round(n || 0)));
        var out = '';
        while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3); }
        return s + out;
    }

    return { T: T, fmt: fmt, num: num };
})();
