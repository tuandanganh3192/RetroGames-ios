// FILE: src/jsGames/AnimalLudo/ALSave.js
/**
 * Hồ sơ ANIMAL LUDO (localStorage 'al_profile'): xu, màn xa nhất đã mở (stage, 1..25), sao từng màn, rương sao
 * đã nhận từng đảo (bit), thú đang dùng, cấp từng thú (0 = chưa mở), mảnh từng thú, âm thanh. Đổi tên khoá là người chơi
 * cũ mất tiến độ. Mở đầu có HỔ LV1 (con trong mockup).
 * v1 (leo màn liên tục, chưa có sao): màn đã qua được tính 1 sao.
 */
var ALSave = (function () {
    var KEY = 'al_profile';
    var _p = null;

    function defaults() {
        var lv = {}, sh = {}, o = ALData.ORDER;
        for (var i = 0; i < o.length; i++) { lv[o[i]] = 0; sh[o[i]] = 0; }
        lv.tiger = 1;
        return { v: 3, coins: 300, stage: 1, best: 1, stars: zeros(ALData.STAGES), chests: zeros(ALData.ISLANDS.length),
                 animal: 'tiger', lv: lv, shards: sh, sfx: true, music: true, plays: 0, wins: 0, help: false, met: {},
                 fails: zeros(ALData.STAGES),     // số ván thua liên tiếp từng màn (LUCKY CHARM, ALData.assist)
                 dice: 1, hot: 0, tips: {} };     // cấp xúc xắc; chuỗi thắng liên tiếp (HOT STREAK); mẹo đã hiện
    }

    function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }

    function load() {
        if (_p) return _p;
        _p = defaults();
        try {
            var s = cc.sys.localStorage.getItem(KEY);
            if (s) {
                var o = JSON.parse(s), d = _p;
                for (var k in o) if (o.hasOwnProperty(k)) d[k] = o[k];
                var base = defaults();
                for (k in base.lv) if (base.lv.hasOwnProperty(k)) {
                    if (typeof d.lv[k] !== 'number') d.lv[k] = base.lv[k];
                    if (typeof d.shards[k] !== 'number') d.shards[k] = 0;
                }
                if (!d.lv[d.animal]) d.animal = 'tiger';
                if (!(d.stars instanceof Array)) {
                    d.stars = zeros(ALData.STAGES);
                    for (var g = 1; g < d.stage && g <= ALData.STAGES; g++) d.stars[g - 1] = 1;
                }
                while (d.stars.length < ALData.STAGES) d.stars.push(0);
                if (!(d.chests instanceof Array)) d.chests = zeros(ALData.ISLANDS.length);
                if (!(d.fails instanceof Array)) d.fails = zeros(ALData.STAGES);
                while (d.fails.length < ALData.STAGES) d.fails.push(0);
                while (d.chests.length < ALData.ISLANDS.length) d.chests.push(0);
                d.stage = Math.max(1, Math.min(ALData.STAGES, d.stage | 0));
                if (!d.met || typeof d.met !== 'object') d.met = {};
                if (!d.tips || typeof d.tips !== 'object') d.tips = {};
                d.dice = Math.max(1, Math.min(ALData.DICE.length, d.dice | 0));
                d.hot = d.hot | 0;
                // v3 bỏ kim cương (anh 30/10: chỉ dùng xu vàng): kim cương còn lại đổi ra xu
                if (typeof d.gems === 'number' && d.gems > 0) d.coins += d.gems * ALData.GEM_COINS;
                delete d.gems;
                d.v = 3;
            }
        } catch (e) { cc.log('ALSave.load: ' + e); }
        return _p;
    }

    function flush() {
        if (!_p) return;
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (e) { cc.log('ALSave.flush: ' + e); }
    }

    function get() { return load(); }

    /** Giá bước kế của thú a: { kind: 'unlock'|'upgrade'|'max', shards, coins }. */
    function nextCost(a) {
        var p = load(), lv = p.lv[a];
        if (lv <= 0) return { kind: 'unlock', shards: ALData.RARITY[ALData.ANIMALS[a].rarity].unlock, coins: 0 };
        if (lv >= 3) return { kind: 'max', shards: 0, coins: 0 };
        var u = ALData.UPGRADE[lv];
        return { kind: 'upgrade', shards: u[0], coins: u[1] };
    }

    function canAfford(a) {
        var p = load(), c = nextCost(a);
        return c.kind !== 'max' && p.shards[a] >= c.shards && p.coins >= c.coins;
    }

    /** Mở khoá / nâng cấp thú a; true nếu thành công. */
    function levelUp(a) {
        if (!canAfford(a)) return false;
        var p = load(), c = nextCost(a);
        p.shards[a] -= c.shards;
        p.coins -= c.coins;
        p.lv[a]++;
        if (c.kind === 'unlock') p.animal = a;
        flush();
        return true;
    }

    /** Thú nhận mảnh thưởng: thú đang dùng nếu chưa tối đa, không thì một con chưa mở / chưa tối đa ngẫu nhiên. */
    function shardTarget() {
        var p = load(), pool = [], o = ALData.ORDER;
        if (p.lv[p.animal] < 3) return p.animal;
        for (var i = 0; i < o.length; i++) if (p.lv[o[i]] < 3) pool.push(o[i]);
        return pool.length ? pool[Math.floor(Math.random() * pool.length)] : p.animal;
    }

    /** Thưởng HOT STREAK cho ván thắng thứ n liên tiếp: +10% xu mỗi ván từ ván thứ 2, tối đa +30%. */
    function hotBonus(n) { return n >= 2 ? Math.min(0.3, (n - 1) * 0.1) : 0; }

    /** Giá lên cấp xúc xắc kế (null nếu đã tối đa). */
    function diceCost() {
        var d = ALData.DICE[load().dice];
        return d ? d.cost : null;
    }

    function canDice() {
        var c = diceCost(), p = load();
        return !!c && p.coins >= c.coins;
    }

    /** Lên cấp xúc xắc; true nếu thành công. */
    function diceUp() {
        if (!canDice()) return false;
        var p = load(), c = diceCost();
        p.coins -= c.coins;
        p.dice++;
        flush();
        return true;
    }

    function starsOf(stage) { return load().stars[stage - 1] || 0; }
    /** Số ván thua liên tiếp ở màn stage (về 0 khi thắng). */
    function failsOf(stage) { return load().fails[stage - 1] || 0; }
    function cleared(stage) { return starsOf(stage) > 0; }
    function unlocked(stage) { return stage >= 1 && stage <= load().stage; }
    function islandOpen(i) { return unlocked(i * ALData.PER + 1); }

    function islandStars(i) {
        var n = 0;
        for (var j = 1; j <= ALData.PER; j++) n += starsOf(i * ALData.PER + j);
        return n;
    }

    /** Rương sao thứ t của đảo i: 'done' (đã nhận) | 'ready' | 'locked'. */
    function chestState(i, t) {
        if (load().chests[i] & (1 << t)) return 'done';
        return islandStars(i) >= ALData.STAR_CHESTS[t][0] ? 'ready' : 'locked';
    }

    /** Nhận rương sao; trả { coins, shards, animal } hoặc null. */
    function claimChest(i, t) {
        if (chestState(i, t) !== 'ready') return null;
        var p = load(), rw = ALData.STAR_CHESTS[t][1], a = null;
        p.chests[i] |= 1 << t;
        p.coins += rw.coins;
        if (rw.shards > 0) { a = shardTarget(); p.shards[a] += rw.shards; }
        flush();
        return { coins: rw.coins, shards: rw.shards, animal: a };
    }

    /**
     * Kết thúc trận màn stage: cộng thưởng, ghi sao (giữ mức cao nhất), thắng màn xa nhất thì mở màn kế.
     * rw = ALData.reward(...); trả { animal (nhận mảnh), unlocked (màn vừa mở, 0 nếu không) }.
     */
    function matchEnd(won, rw, stage, stars) {
        var p = load(), t = null, opened = 0;
        p.plays++;
        p.coins += rw.coins;
        p.fails[stage - 1] = won ? 0 : (p.fails[stage - 1] || 0) + 1;
        p.hot = won ? p.hot + 1 : 0;
        if (won) {
            p.wins++;
            if (stars > (p.stars[stage - 1] || 0)) p.stars[stage - 1] = stars;
            if (stage === p.stage && p.stage < ALData.STAGES) { p.stage++; opened = p.stage; }
            if (p.stage > p.best) p.best = p.stage;
            if (rw.shards > 0) { t = shardTarget(); p.shards[t] += rw.shards; }
        }
        flush();
        return { animal: t, unlocked: opened };
    }

    return { load: load, flush: flush, get: get, nextCost: nextCost, canAfford: canAfford, levelUp: levelUp,
             matchEnd: matchEnd, shardTarget: shardTarget, starsOf: starsOf, failsOf: failsOf, cleared: cleared, unlocked: unlocked,
             islandOpen: islandOpen, islandStars: islandStars, chestState: chestState, claimChest: claimChest,
             hotBonus: hotBonus, diceCost: diceCost, canDice: canDice, diceUp: diceUp };
})();
