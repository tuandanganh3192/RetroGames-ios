// FILE: src/jsGames/SweetDash/SDText.js
/**
 * Mọi chuỗi chữ của Gummy Rush (mã nội bộ SweetDash; tiếng Anh; font Asap ExtraBold nhúng — chỉ dùng ký tự ASCII + '•').
 *   SDText.T.play; SDText.num(1250) -> '1,250'
 */
var SDText = (function () {
    var T = {
        game: 'GUMMY RUSH', loading: 'LOADING', play: 'PLAY', best: 'BEST', score: 'SCORE', distance: 'DISTANCE',
        jump: 'JUMP', slide: 'SLIDE',
        paused: 'PAUSED', resume: 'CONTINUE', restart: 'RESTART', home: 'HOME', again: 'PLAY AGAIN',
        revive: 'KEEP RUNNING?', reviveSub: 'Watch a video to continue', watch: 'CONTINUE', noThanks: 'NO THANKS',
        noVideo: 'No video right now', over: 'GAME OVER', newBest: 'NEW RECORD!', coins: 'COINS', gems: 'GEMS',
        candies: 'JELLIES', magnet: 'MAGNET!', giant: 'GROW!', dash: 'SODA ROCKET!', heart: '+ENERGY', combo: 'COMBO',
        energy: 'ENERGY', fever: 'FEVER TIME!', feverEnd: 'GREAT!', flyTip: 'TAP TO FLY UP',
        sound: 'SOUND', music: 'MUSIC', on: 'ON', off: 'OFF', settings: 'SETTINGS', close: 'CLOSE', m: 'm',
        fallOut: 'OOPS!', hpOut: 'OUT OF ENERGY',
        // dàn 15 hero (03/12): chữ báo kỹ năng có thời lượng + combo ẩn lần đầu trong ván ("COMBO: BUBBLE TROUBLE!")
        goldRush: 'GOLD RUSH!', frost: 'FROST TIME!', bubble: 'BUBBLE RIDE!', stars: 'METEOR STORM!', pair: 'COMBO: ',
        lives: 'LIVES', full: 'FULL', noLives: 'OUT OF LIVES', noLivesSub: 'Next life in', getLife: '+1 LIFE',
        weekly: 'WEEKLY RANKING', world: 'WORLD', timeLeft: 'time left', you: 'You', lv: 'Lv.', xp: 'XP',
        locked: 'Reach Lv.', soon: 'COMING SOON', soonSub: 'This feature is on its way!',
        heroes: 'HEROES', pets: 'PETS', treasures: 'TREASURES', shop: 'SHOP', missions: 'MISSIONS', mail: 'MAIL',
        heroName: 'GUMMY', levelUp: 'LEVEL UP!', candyBonus: 'CANDY BONUS', x2coins: 'x2 COINS',
        leaveT: 'LEAVE GAME?', leaveQ: 'Back to the main menu?', leaveSub: 'Your progress is saved.', stay: 'STAY', leave: 'LEAVE',
        // ván hướng dẫn (SDTut) — Gummy nói, ngắn như bản gốc cùng thể loại; lời nhắc bấm (tutJump...) hiện khi thời gian dừng chờ bấm
        // (bóng thoại: chữ thường + hoa như mockup anh duyệt rl-tut/codex/mock_tut.png)
        tutHi: "Hi! I'm Gummy!", tutJelly: 'Run and grab the jellies!', tutCoin: 'Coins unlock new heroes!',
        tutObst: 'Watch out! Jump over it!', tutGreat: 'Great jump!', tutTall: 'Too tall? Double jump!', tutCool: 'Awesome!',
        tutLow: 'Too low? Slide under it!', tutPerfect: 'Perfect!', tutEnergy: 'Energy drains as you run...',
        tutHeart: 'Grab hearts to refill it!', tutHole: "Careful! Don't fall in!", tutNice: 'Nice one!',
        tutLetters: 'Collect F-E-V-E-R for Fever Time!', tutPower: 'Power-ups give you a boost!', tutMagnet: 'A magnet pulls jellies in!',
        tutReady: "You're ready! Let's run!",
        tutJump: 'Tap JUMP!', tutAgain: 'Tap again in the air!', tutSlide: 'Hold SLIDE!', tutKeep: 'Keep holding!', tutFly: 'Tap to fly up!',
        tutorial: 'TUTORIAL', tutRun: 'PLAY', swapBtn: 'SWITCH', controls: 'CONTROLS', jumpW: 'JUMP', slideW: 'SLIDE', tutDone: 'WELL DONE!', tutDoneSub: "You're ready to run!", tutGo: "LET'S GO!", tutSkip: 'SKIP'
    };

    function num(n) {
        var s = String(Math.max(0, Math.round(n || 0))), out = '';
        while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3); }
        return s + out;
    }

    return { T: T, num: num };
})();
