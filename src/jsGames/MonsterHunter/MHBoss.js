// FILE: src/jsGames/MonsterHunter/MHBoss.js
/**
 * MHBoss — script boss (BossSkillBehavior + các BossSkillXX bản gốc) cho MHBattle, không đụng cocos.
 *
 * make(tênScript, battle, m) chạy lúc boss vừa sinh (đã có hàng ký hiệu đầu): cộng HP thưởng theo điểm,
 * đăng ký ngưỡng HP; trả {update(dt), onOut(), onCaught(), exit()}. MHBattle chỉ gọi update khi boss đang
 * 'move' (trong chuỗi bóng thì dừng), boss chạm đất là script dừng hẳn (exit chạy lúc RemovePokemon).
 * Hình / tiếng theo prefab gốc (BossSkillXX gốc, effects = LevelDesignData.bossSkillDatas[id].effects = MHFxSkill.boss):
 * sự kiện 'fx' của MHBattle — 'sfx', 'ab' (AddBehitEffect), 'spawn' (ObjectPool.Spawn), 'attach' (Spawn con của hình
 * boss), 'abStop' (Recycle), 'shake' (DOShakePosition gốc thành viên) — MHSkillFx vẽ.
 * Di chuyển qua m.req: {x, y, sp} = hướng đơn vị, hoặc {tx, ty, sp} = tới điểm (tới nơi thì đứng);
 * bỏ sp = tốc độ riêng (có tính chậm). m.air = true: không bao giờ chạm đất.
 * Quái con: đội hình Attack, role 0, không gem, không script.
 */
var MHBoss = (function () {
    var R = MHRules;
    // GestureDifficultyType
    var EASY1 = 1, EASY3 = 3, HARD1 = 5, LEVEL7 = 12;

    function Boss(b, m, v) {
        this.b = b; this.m = m; this.v = v || []; this.keys = []; this.lastHp = -1;
        this.efx = (typeof MHFxSkill !== 'undefined' && MHFxSkill.boss[m.id]) || [];
    }
    var BP = Boss.prototype;
    /** bossSkillDatas[id].effects[i] (tên prefab). */
    BP.e = function (i) { return this.efx[i] || null; };
    /** z TransformComponent của boss = z container (MHBattle m.z = -10 z). */
    BP.zo = function () { return -(this.m.z || 10) / 10; };
    /** MyPkmGroup duyệt từ cuối về đầu (túi Artemis, thứ tự tạo + swap-remove). */
    BP.team = function (fn) {
        var bag = this.b.bag.slice();
        for (var j = bag.length - 1; j >= 0; j--) {
            var mb = this.b.member(bag[j]);
            if (mb) fn(bag[j], mb);
        }
    };
    /** Ngưỡng HP: chỉ xét khi tổng HP đổi (mốc bị nhảy qua thì mất); mốc bằng HP đầu chạy ngay khung 1. */
    BP.key = function (hp, fn) { this.keys.push({ hp: hp, fn: fn }); };
    BP.update = function (dt) {
        var hp = this.m.hp;
        if (hp !== this.lastHp) {
            this.lastHp = hp;
            for (var i = 0; i < this.keys.length; i++) if (this.keys[i].hp === hp) this.keys[i].fn.call(this);
        }
        if (this.step && this.m.script === this && this.m.st === 'move') this.step(dt);
    };
    BP.child = function (id, p, hp, g, sp) {
        return this.b.spawn({ id: id, p: p, hp: hp, g: g, sp: sp, f: 0, mt: -1, gem: false });
    };
    BP.pick = function (ids) { return ids[R.randInt(this.b.rng, 0, ids.length)]; };
    /** AddHealthBasedOnScore. */
    BP.bonus = function (n) { if (n > 0) this.b.addHealth(this.m, n); };
    BP.at = function (x, y) { return Math.abs(this.m.x - x) < 0.01 && Math.abs(this.m.y - y) < 0.01; };

    var S = {};
    /** id 3, 6, 9, 26, 86: rơi chậm (1,5), 10 ngưỡng HP đẻ quái con. v = [minHp, maxHp, ids...] */
    S.BossSkillGeneral = function (k) {
        var b = k.b, m = k.m, v = k.v, lo = v[0], hi = v[1], ids = v.slice(2), sc = b.score;
        m.sp = 1.5;
        k.bonus(sc < 100 ? 15 : sc < 200 ? 12 : sc < 300 ? 8 : sc < 400 ? 5 : 0);
        if (sc >= 500) k.bonus(20);
        [33, 28, 25, 20, 16, 14, 12, 9, 6, 3].forEach(function (h) {
            k.key(h, function () {
                k.child(k.pick(ids), 0.1, R.randInt(b.rng, lo, hi + 1), LEVEL7, R.randFloat(b.rng, 4, 5));
                if (b.rng() < 0.65) k.child(k.pick(ids), 0.85, R.randInt(b.rng, lo, hi + 1), LEVEL7, R.randFloat(b.rng, 3.8, 4.5));
            });
        });
        k.onOut = function () { b.push(m, 1.0, 0.3, 2); };
    };
    /** id 12, 29: HP 33/6 đẻ một con, HP 22/11 rắc bụi ngủ lên cả đội 6 s. v = [sleepS, childId] */
    S.BossSkill12 = function (k) {
        var b = k.b, m = k.m, sleep = k.v[0] || 6, kid = k.v[1], sc = b.score;
        m.sp = 1.5;
        if (sc >= 120) k.bonus(3);
        if (sc >= 190) k.bonus(3);
        if (sc >= 260) k.bonus(3);
        [33, 6].forEach(function (h) { k.key(h, function () { k.child(kid, 0.1, 1, EASY1, 5.0); }); });
        // CallbackCreateSleepPowder, cùng một khung: SFX_Buff_01, SleepPowder_spread ở boss, SleepPowerFallingEffect giữa
        // màn SAU lưng boss (z + 1), rồi SleepBEOnMyTeam từng thành viên: 2D_StatusSleep_01_Loop ở (r, r, -0,1) gốc thành
        // viên (r = halfWidth), hết / gục thì SkillBtnRecoverEffect
        [22, 11].forEach(function (h) {
            k.key(h, function () {
                b.fx('sfx', { clip: 'SFX_Buff_01' });
                b.fx('ab', { fx: k.e(3), m: m });
                b.fx('spawn', { fx: k.e(0), x: 0, y: 0, z: k.zo() + 1 });
                k.team(function (i, mb) {
                    b.memberStatus(i, 'sleep', sleep, false, { on: k.e(1), end: k.e(2), x: mb.body, y: mb.body, z: -0.1 });
                });
            });
        });
        k.onOut = function () { b.push(m, 1.2, 0.3, 2); };
    };
    /** id 15: bay tới (x, 0) rồi lơ lửng mãi, đẻ kim độc theo ngưỡng HP. */
    S.BossSkill15 = function (k) {
        var b = k.b, m = k.m, x0 = m.x, sc = b.score;
        m.air = true;
        if (sc >= 140) k.bonus(4);
        if (sc >= 210) k.bonus(4);
        if (sc >= 280) k.bonus(4);
        [27, 17, 11, 5].forEach(function (h) {
            k.key(h, function () { k.child(15, 0.1, 3, EASY1, 5.5); k.child(15, 0.9, 1, HARD1, 5.1); });
        });
        [22, 14, 3].forEach(function (h) {
            k.key(h, function () { k.child(13, 0.1, 2, EASY3, 5.0); k.child(13, 0.9, 2, EASY3, 4.5); });
        });
        k.step = function () { m.req = { tx: x0, ty: 0 }; };
    };
    /**
     * id 18, 76, 79: hạ xuống độ cao lượn, lượn qua lại; hết giờ bổ nhào xuống đất (6), chạm là bay về giữa (12) NGAY
     * (gốc không đứng lại trên đất); thành viên trúng: SFX_PunchAttack_01 (mỗi con một tiếng), gốc thành viên rung 0,6 s
     * (DOShakePosition 0,2 m, vibrato 10), hết rung thì normalBehitEffect3 + đòn (cả khi đang miễn). Bão lá
     * BossBackgroundStorm18 sinh lúc boss ra ở (0, 0, z boss), Recycle ở OnExit. v = [delayFirst, -, variation, ids...]
     */
    S.BossSkill18 = function (k) {
        var b = k.b, m = k.m, v = k.v, ids = v.slice(3), sc = b.score, side = 1, h;
        var hoverY = b._upper(0.3, 1, 2), st = 0, timer = 0, key = 'storm' + m.uid;
        var T_HIT = MHData.timing.WildAttackDuration || 0.6;
        var delay = v[0] + R.randFloat(b.rng, -0.5, 0.7);
        // halfWidth gốc = TransformComponent.halfWidth = bán kính boss (m.r, đã x 1,1), không phải m.hw (lề sinh)
        var inset = Math.max(m.r, 1.6) + 0.5, minX = -b.hx + inset, maxX = b.hx - inset, goRight = b.rng() < 0.5;
        m.air = true;
        b.fx('spawn', { fx: k.e(0), x: 0, y: 0, z: k.zo(), key: key });
        k.exit = function () { b.fx('abStop', { key: key }); };
        k.bonus(sc < 100 ? 9 : sc < 200 ? 6 : 0);
        if (sc >= 120) k.bonus(3);
        if (sc >= 170) k.bonus(5);
        if (sc >= 220) k.bonus(5);
        if (sc >= 260) k.bonus(8);
        if (b.zone > 6) { k.bonus(15); side = 2; }
        function school() {
            k.child(k.pick(ids), 0.25, side, LEVEL7, 4.4);
            k.child(k.pick(ids), 0.75, side, LEVEL7, 4.4);
            k.child(k.pick(ids), 0.5, 2, EASY3, 5.0);
        }
        for (h = 4; h < m.hp; h += b.rng() < 0.5 ? 4 : 5) k.key(h, school);
        /** ActionOnTarget: rung gốc thành viên, OnComplete m__0 (còn hợp lệ) -> AddDamage -> behit + gục. */
        function strike(i) {
            b.fx('sfx', { clip: 'SFX_PunchAttack_01', free: true });
            b.fx('shake', { slot: i, dur: T_HIT, str: 0.2, vib: 10 });
            b.later(T_HIT, function () {
                var mb = b.member(i);
                if (!mb || !mb.alive || !mb.on) return;
                b.fx('ab', { fx: 'normalBehitEffect3', m: null, slot: i });
                b.hitMember(i, 'boss18');
            });
        }
        /** DeterminTargetInCollision: tâm TransformComponent thành viên = hình quái (vị trí logic + 0,23 m), bán kính mb.r. */
        function struck() {
            var bag = b.bag.slice();
            for (var j = 0; j < bag.length; j++) {
                var i = bag[j], mb = b.member(i);
                if (!mb || !mb.alive || !mb.on) continue;
                var rr = m.cr + mb.r, dx = mb.x - m.x, dy = mb.y + 0.23 - m.y;
                if (dx * dx + dy * dy <= rr * rr) strike(i);
            }
        }
        k.step = function (dt) {
            var gy;
            switch (st) {
            case 0:                                   // rơi như thường tới độ cao lượn
                if (m.y <= hoverY) st = 1;
                break;
            case 1:                                   // lượn, đếm giờ bổ nhào
                timer += dt;
                if (timer >= delay) { st = 2; break; }
                var tx = goRight ? maxX : minX;
                if (k.at(tx, hoverY)) { goRight = !goRight; tx = goRight ? maxX : minX; }
                m.req = { tx: tx, ty: hoverY };
                break;
            case 2:
                gy = b.groundY + m.r;
                if (k.at(m.x, gy)) { struck(); st = 4; break; }
                m.req = { tx: m.x, ty: gy, sp: 6 };
                break;
            case 4:                                   // về giữa màn ở độ cao lượn
                if (k.at(0, hoverY)) { st = 1; timer = 0; delay = v[0] + R.randFloat(b.rng, -v[2], v[2]); break; }
                m.req = { tx: 0, ty: hoverY, sp: 12 };
                break;
            }
        };
    };
    /**
     * id 19, 20, 64, 65: lần đầu xuống tới y ngẫu nhiên trong (-2, 0): skill_lightning, effects[0] (tụ điện) ở boss, rồi
     * mỗi thành viên ThunderEffect + StunBEOnMyTeam (vẻ StunEffect ở gốc thành viên, hết không có hiệu ứng). v = [stunS]
     */
    S.BossSkill19 = function (k) {
        var b = k.b, m = k.m, stun = k.v[0] || 4, yThr = R.randFloat(b.rng, -2, 0), fired = false;
        k.step = function () {
            if (fired || m.y > yThr) return;
            fired = true;
            b.fx('sfx', { clip: 'skill_lightning' });
            b.fx('ab', { fx: k.e(0), m: m });
            k.team(function (i, mb) {
                if (!mb.alive || !mb.on) return;
                b.fx('ab', { fx: k.e(1), m: null, slot: i });
                b.memberStatus(i, 'stun', stun, false, { on: k.e(2), x: 0, y: 0, z: 0 });
            });
        };
    };
    /**
     * id 30: túi gem BonusGemWrapper là con của HÌNH boss (theo tỉ lệ, lắc, co vào bóng), Recycle ở OnExit. Bắt được thì
     * thêm bonusGem 5 (BossSkill30.OnMonsterDefeated): SkillButtonRecoverEffect ở TransformComponent - (0, 0, 3),
     * AddGemIncrement(5 gem, 9 viên, toả 1,3), cộng hồ sơ, sfx_drop_gem.
     */
    S.BossSkill30 = function (k) {
        var b = k.b, m = k.m, key = 'gem' + m.uid;
        b.fx('attach', { fx: k.e(0), m: m, key: key });
        k.exit = function () { b.fx('abStop', { key: key }); };
        k.onCaught = function () { b.addGems(5, { x: m.x, y: m.y, z: k.zo() - 3, fly: 9, range: 1.3, recover: true }); };
    };
    /**
     * id 40: hạ xuống rồi đứng yên, đẻ đàn theo ngưỡng HP; còn 0,8 s: SelfExplode_tuluc ở boss; còn 0,3 s: SFX_EarthMagic_02
     * + SelfExplodeEffect cả màn (z boss - 0,2: trước đội, dưới thanh HUD); hết giờ hạ MyPkmGroup bag[0] (không behit) rồi
     * bay về chỗ sinh và biến mất (không tính bắt). v = [delayBeforeRun, subSpeed]
     */
    S.BossSkill40 = function (k) {
        var b = k.b, m = k.m, v = k.v, sc = b.score, left = v[0] || 22, sub = v[1] || 5.5;
        var hoverY = b._upper(0.1, 1, 2), x0 = m.x, y0 = m.y, st = 0, warned = 0, weak = [38, 71, 38];
        m.air = true;
        k.bonus(sc < 100 ? 10 : sc < 200 ? 8 : sc < 300 ? 6 : 0);
        [30, 27, 19, 15, 9, 3].forEach(function (h) {
            k.key(h, function () {
                k.child(k.pick(weak), 0.1, R.randInt(b.rng, 2, 4), EASY3, 5.0);
                k.child(k.pick(weak), 0.9, R.randInt(b.rng, 2, 4), LEVEL7, 4.5);
            });
        });
        [23, 5].forEach(function (h) {
            k.key(h, function () {
                [0.1, 0.367, 0.633, 0.9].forEach(function (p) { k.child(k.pick(weak), p, 1, EASY3, sub); });
            });
        });
        k.key(13, function () { k.child(39, 0.3, 1, HARD1, sub); k.child(39, 0.7, 1, HARD1, sub); });
        k.step = function (dt) {
            if (st === 1) {
                if (k.at(x0, y0)) { b.remove(m, 'flee'); return; }
                m.req = { tx: x0, ty: y0, sp: 15 };
                return;
            }
            left -= dt;
            if (left <= 0.8 && warned < 1) { warned = 1; b.fx('ab', { fx: k.e(0), m: m }); }
            if (left <= 0.3 && warned < 2) {
                warned = 2;
                b.fx('sfx', { clip: 'SFX_EarthMagic_02' });
                b.fx('spawn', { fx: k.e(1), x: 0, y: 0, z: k.zo() - 0.2, layer: 'team' });
            }
            if (left <= 0) {
                st = 1;
                if (b.bag.length) b.hitMember(b.bag[0], 'boss');
                return;
            }
            m.req = m.y > hoverY + 0.1 || !k.at(x0, m.y) ? { tx: x0, ty: hoverY } : { x: 0, y: 0, sp: 0 };
        };
    };

    return {
        scripts: Object.keys(S),
        make: function (name, b, m) {
            var f = S[name];
            if (!f) return null;
            var bs = MHData.boss[m.id] || {};
            var k = new Boss(b, m, bs.v);
            f(k);
            return k;
        }
    };
})();
