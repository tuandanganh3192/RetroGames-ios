// FILE: src/jsGames/SweetDash/SDText.js
/**
 * Mọi chuỗi chữ của Gummy Rush (mã nội bộ SweetDash; tiếng Anh; font Asap ExtraBold nhúng — chỉ dùng ký tự ASCII + '•').
 *   SDText.T.play; SDText.num(1250) -> '1,250'
 */
var SDText = (function () {
    var T = {
        game: 'GUMMY RUSH', loading: 'LOADING', play: 'PLAY', best: 'BEST', score: 'SCORE', distance: 'DISTANCE',
        jump: 'JUMP', slide: 'SLIDE', tapJump: 'TAP LEFT SIDE TO JUMP', tapTwice: 'TAP AGAIN IN THE AIR: DOUBLE JUMP',
        holdSlide: 'HOLD RIGHT SIDE TO SLIDE',
        paused: 'PAUSED', resume: 'CONTINUE', restart: 'RESTART', home: 'HOME', again: 'PLAY AGAIN',
        revive: 'KEEP RUNNING?', reviveSub: 'Watch a video to continue', watch: 'CONTINUE', noThanks: 'NO THANKS',
        noVideo: 'No video right now', over: 'GAME OVER', newBest: 'NEW RECORD!', coins: 'COINS', gems: 'GEMS',
        candies: 'JELLIES', magnet: 'MAGNET!', giant: 'GROW!', dash: 'SODA ROCKET!', heart: '+ENERGY', combo: 'COMBO',
        energy: 'ENERGY', fever: 'FEVER TIME!', feverEnd: 'GREAT!', flyTip: 'TAP TO FLY UP',
        sound: 'SOUND', music: 'MUSIC', on: 'ON', off: 'OFF', settings: 'SETTINGS', close: 'CLOSE', m: 'm',
        fallOut: 'OOPS!', hpOut: 'OUT OF ENERGY',
        lives: 'LIVES', full: 'FULL', noLives: 'OUT OF LIVES', noLivesSub: 'Next life in', getLife: '+1 LIFE',
        weekly: 'WEEKLY RANKING', world: 'WORLD', timeLeft: 'time left', you: 'You', lv: 'Lv.', xp: 'XP',
        locked: 'Reach Lv.', soon: 'COMING SOON', soonSub: 'This feature is on its way!',
        heroes: 'HEROES', pets: 'PETS', treasures: 'TREASURES', shop: 'SHOP', missions: 'MISSIONS', mail: 'MAIL',
        heroName: 'GUMMY', levelUp: 'LEVEL UP!', candyBonus: 'CANDY BONUS'
    };

    function num(n) {
        var s = String(Math.max(0, Math.round(n || 0))), out = '';
        while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3); }
        return s + out;
    }

    return { T: T, num: num };
})();
