// FILE: src/jsGames/MonsterHunter/MHBattle.js
/**
 * MHBattle — mô hình một lượt Safari của Monster Catch (GAMEPLAY-RULES 2.1–2.9), không đụng cocos.
 *
 * Toạ độ mét như bản gốc: gốc giữa màn, y hướng lên, ngang ±5,4 m, dọc ±hy (tuỳ máy).
 * Lớp vẽ (MHBattleLayer) mỗi khung gọi update(dt) — KHÔNG gọi khi có popup (bản gốc: popup mở là
 * thế giới đứng hình, cả hồi chiêu) — rồi drainEvents() để vẽ. Vẽ xong một nét thì gọi stroke(kiểu).
 *
 * Skill đội, item và boss nằm ở file nạp SAU (MHSkills, MHBoss), tra lúc chạy:
 *   MHSkills.make(tênScript, battle, member), MHSkills.item(k, battle)
 *       -> routine {update(dt) -> false khi xong, stop()} hoặc null
 *   MHBoss.make(tênScript, battle, m) -> {update(dt), onOut(), onCaught(), exit()} (hàm nào cũng tuỳ chọn)
 * Boss điều khiển di chuyển bằng m.req đặt lại mỗi khung: {x, y, sp} = hướng đơn vị, {tx, ty, sp} = tới điểm;
 * sp tuỳ chọn. m.air = true để không bao giờ chạm đất. Đẩy lùi luôn đè m.req.
 *
 * Chế độ Challenge (o.survival = dòng SurvivalLevelConfig, o.level = chỉ số dòng): SurvivalLogicSystem thay bộ sinh
 * quái theo turn — đợt quái theo spawnids/spawnquantities, quái rơi từ trên mép màn xuống vị trí sinh (SurvivalEnemy_Spawn)
 * rồi đi xuống như quái thường; thoát bóng thì lao thẳng vào đội (SurvivalEnemy_MoveTowardTeam). Không điểm, không gem rơi.
 */
var MHBattle = (function () {
    var R = MHRules, TM = MHData.timing;
    // Chuỗi bắt / thoát bóng / tấn công (LevelDesignData + WildFaint_*, WildGroundAtk_*)
    var T_BALL = TM.GetIntoPkballDuration || 0.25, T_CLOSE = 0.1, T_CATCH = 0.25, T_FLY = 0.25,
        T_ESCAPE = 0.96, T_SCALEUP = 0.25, T_LAST = 0.25, T_ATTACK = TM.WildAttackDuration || 0.6,
        T_JUMP = TM.JumpOutOfGroundDur || 0.65, T_OVER = 1.5, ITEM_GAP = 15;
    // scene_level2_PlayScene: GroundAnchor 1,73 m và hàng đội 2,43 m trên đáy màn; vùng nguy hiểm 4,5 m trên đất
    var GROUND_UP = 1.73, MEMBER_UP = 2.43, DANGER_UP = 4.5, DANGER_FIRST = 0.2, DANGER_EVERY = 2.4;
    var MEMBER_X = [-2.60, -0.90, 0.90, 2.67];
    var FLEE_SPEED = 20, OUT_X = 3, JUMP_DY = -6, JUMP_POWER = 2.2;
    // BonusEffectSignature (TideTarget 0, SlowBubble 1, Slow 2, PushBack 3, Stun 4, Sleep 5); đóng băng = Stun vẻ băng
    var SIG = { tie: 0, bubble: 1, slow: 2, push: 3, stun: 4, sleep: 5 };
    var FREEZING = { tie: 1, stun: 1, sleep: 1 };
    var gemDelay = -1;   // GameTools.delayDropGem: TĨNH, không reset giữa các lượt (2.8)
    // GameTools.gemEarnedIngame: TĨNH; chỉ GameLogicSystem (Safari) đặt 0 lúc vào trận, Challenge cộng tiếp số lượt trước
    var gemEarned = 0;
    // SurvivalLogicSystem / SurvivalEnemy_*: rơi 12 m/s từ mép trên + 5 m; hết trận quái lao 28 m/s, popup sau 0,7 s
    var SPD_BASE = MHData.constants.spdbasesurvival || 1.5, DROP_SPEED = 12, DROP_UP = 5, RUSH_SPEED = 28,
        SV_END = 0.7, SV_SLOTS = 4, SV_STACK = 3.2, SV_EDGE = 3, SV_HIGH_R = 0.8;

    function Battle(o) {
        o = o || {};
        this.zone = o.zone || 0;
        this.rng = o.rng || Math.random;
        this.hx = o.hx || 5.4;
        this.hy = o.hy || 9.6;
        this.floor = 0;                 // dải đáy bị banner che (m), xem setFloor
        this.groundY = -this.hy + GROUND_UP;
        // DatabaseCenter + MoveSystem: màn dài hơn 16:9 quá 0,1 thì nhân thành phần dọc của vận tốc theo tỉ lệ thực/logic;
        // rộng hơn (camera FitHeight của máy 16:10, 3:4...) thì bề ngang sân kẹp về cao x 9/16 (screenMinX/MaxX) và nhân
        // thành phần NGANG của vận tốc theo bề ngang thật / bề ngang kẹp (horizonSpdMultiplier)
        var asp = this.hy / this.hx;
        this.vMul = asp - 16 / 9 > 0.1 ? asp / (16 / 9) : 1;
        this.hMul = 16 / 9 - asp > 0.1 ? (16 / 9) / asp : 1;
        if (this.hMul > 1) this.hx = this.hy * 9 / 16;
        this.spawning = !o.noSpawn;
        this.hasItem = o.hasItem || function () { return false; };
        this.time = 0; this.score = 0; this.caught = {}; this.gems = 0; this.gemBonus = 0;
        this.ev = []; this.mons = []; this.routines = []; this.objs = []; this.timers = [];
        this.uid = 0; this.zi = 0; this.onScreen = 0; this.sid = 0;
        this.over = false; this.overT = 0; this.overSent = false; this.revived = false;
        // clock = Time.time gốc: chạy cả lúc popup dừng trận (tweens), mốc lastTimeAutoUseItem của EMERGENCY đo theo nó
        this.danger = false; this.dangerT = -1; this.clock = 0; this.lastItemAt = -1e9;
        this.sv = null;
        this._initMembers(o.team || []);
        if (o.survival) {
            this.spawning = false;
            this._svInit(o.survival, o.level | 0);
            this._svStart();
            return;
        }
        gemEarned = 0;
        this.wave = 0; this.loops = 0; this.turn = -1; this.curWave = MHData.levels[0];
        this.curTurn = null; this.line = 0; this.avail = 1; this.wait = 0;
        this._initNextTurn();
        this._startSkills();
    }
    var P = Battle.prototype;

    P._emit = function (type, o) { o = o || {}; o.t = type; this.ev.push(o); return o; };
    P.drainEvents = function () { var e = this.ev; this.ev = []; return e; };
    /** Hiệu ứng hình/tiếng cho lớp vẽ (skill, item, boss): sự kiện 'fx' mang tên + tham số. */
    P.fx = function (name, o) { o = o || {}; o.name = name; return this._emit('fx', o); };
    /**
     * Hẹn giờ trận (OnComplete của DOTween trong script boss, vd BossSkill18 rung 0,6 s rồi AddDamage): đếm cả lúc popup
     * dừng trận (tweens — DOTween không dừng) nhưng chỉ chạy hàm trong update (DamageManagerSystem chỉ chạy khi thế giới
     * chạy). Hết trận (_gameOver) thì bỏ hết.
     */
    P.later = function (t, fn) { this.timers.push({ t: t, fn: fn }); };
    P._tickTimers = function (dt, fire) {
        if (!this.timers.length) return;
        var keep = [], due = [], k;
        for (k = 0; k < this.timers.length; k++) {
            var tm = this.timers[k];
            tm.t -= dt;
            (fire && tm.t <= 0 ? due : keep).push(tm);
        }
        this.timers = keep;
        for (k = 0; k < due.length; k++) due[k].fn.call(this);
    };

    // ---------------------------------------------------------------- đội
    P._initMembers = function (team) {
        this.members = [];
        // MyPkmGroup (Artemis Bag): ô theo thứ tự tạo; RemovePokemon gỡ kiểu swap-remove (phần tử cuối nhảy vào chỗ trống)
        this.bag = [];
        for (var i = 0; i < 4; i++) {
            var t = team[i], mon = t && MHData.monsters[t.id];
            if (!mon) { this.members.push(null); continue; }
            var sk = R.skillAt(t.id, t.lv), sd = MHData.skill[t.id] || {};
            this.members.push({ slot: i, id: t.id, lv: t.lv, tier: mon.tier,
                x: MEMBER_X[i], y: -this.hy + MEMBER_UP, hx: MEMBER_X[i], hy: -this.hy + MEMBER_UP,
                r: R.radius(mon.tier) * 0.55, body: R.radius(mon.tier),
                alive: true, on: true, passive: !!sd.p, script: sd.s || '',
                values: sk ? sk.values : [], cdMax: sk ? sk.cooldown : 0, icd: mon.icd,
                cd: 0, ready: false, block: 0, blockKind: '', immune: 0, sts: {} });
            this.bag.push(i);
        }
        this.n0 = this.alive().length;
    };
    /** Artemis Bag.Remove: phần tử cuối thế vào chỗ bị gỡ (BossSkill40 đánh bag[0], không phải ô sống đầu tiên). */
    P._bagRemove = function (i) {
        var k = this.bag.indexOf(i);
        if (k < 0) return;
        this.bag[k] = this.bag[this.bag.length - 1];
        this.bag.pop();
    };
    P.member = function (i) { return this.members[i] || null; };
    /**
     * Banner neo đáy che dải f m dưới cùng (MHBattleLayer._onBanner): dock đội được nâng lên nên đất, chỗ đứng đội (cả chỗ
     * về hx / hy) và chỗ đứng quái Challenge dời theo; vạch nguy hiểm tính theo đất nên tự theo. Quái đang bay vẫn giữ hướng.
     */
    P.setFloor = function (f) {
        var d = f - this.floor, i;
        if (Math.abs(d) < 1e-6) return;
        this.floor = f;
        this.groundY += d;
        for (i = 0; i < 4; i++) { var mb = this.members[i]; if (mb) { mb.y += d; mb.hy += d; } }
        if (this.sv) {
            this.sv.R -= d;
            for (i = 0; i < this.sv.pos.length; i++) this.sv.pos[i].cy += d;
        }
    };
    /** Thành viên còn đứng trên sân. */
    P.alive = function () {
        var out = [];
        for (var i = 0; i < 4; i++) { var mb = this.members[i]; if (mb && mb.alive && mb.on) out.push(mb); }
        return out;
    };
    /**
     * GameLogicSystem / SurvivalLogicSystem.OnStartGame: bị động chạy luôn cả trận, chủ động hồi chiêu = cd x
     * initcooldownpercent. Duyệt túi MyPkmGroup từ cuối về đầu (quái tạo theo thứ tự ô): ô 3 trước, ô 0 sau.
     */
    P._startSkills = function () {
        for (var i = 3; i >= 0; i--) {
            var mb = this.members[i];
            if (!mb || !mb.alive || !mb.on) continue;
            mb.ready = false;
            mb.cd = mb.cdMax > 0 ? Math.round(mb.cdMax * mb.icd / 100) : 0;
            if (mb.passive) { this._runSkill(mb); continue; }
            if (mb.cd <= 0) { mb.cd = 0; mb.ready = true; this._emit('skillReady', { i: i }); }
        }
    };
    P._updateMembers = function (dt) {
        for (var i = 0; i < 4; i++) {
            var mb = this.members[i];
            if (!mb || !mb.alive || !mb.on) continue;
            // Sleep / Stun BEOnMyTeam: mỗi loại một đồng hồ + vẻ riêng (chữ ký 5 / 4 khác nhau nên ngủ và choáng cùng tồn
            // tại); block = khoá nút chung (tutorial còn đặt thẳng block)
            for (var kd in mb.sts) {
                var s = mb.sts[kd];
                s.t -= dt;
                if (s.t <= 0) { delete mb.sts[kd]; this._emit('memberStatus', { i: i, kind: kd, on: false, fx: s.fx }); }
            }
            if (mb.block > 0) {
                mb.block -= dt;
                if (mb.block <= 0) { mb.block = 0; mb.blockKind = ''; }
            }
            if (mb.immune > 0) {
                mb.immune -= dt;
                if (mb.immune <= 0) { mb.immune = 0; this._emit('immune', { i: i, on: false }); }
            }
            if (mb.cd > 0) {
                mb.cd -= dt;
                if (mb.cd <= 0) {
                    mb.cd = 0;
                    if (!mb.passive) { mb.ready = true; this._emit('skillReady', { i: i }); }
                }
            }
        }
    };
    /**
     * Nút skill sáng: còn sống, không bị động, hồi xong, không bị choáng/ngủ. Challenge: OnEndGame không khoá nút (thắng
     * thì 0,7 s trước popup vẫn bấm được, SkillSystem.UnregisterAll mới gỡ).
     */
    P.canUse = function (i) {
        var mb = this.members[i];
        return !!(mb && mb.alive && mb.on && !mb.passive && mb.ready && mb.block <= 0 && (!this.over || this.sv));
    };
    /** MemberObjectManager.OnSkillButtonClicked: chạy script rồi đặt lại hồi chiêu. auto = cứu nguy tự động. */
    P.useSkill = function (i, auto) {
        if (!this.canUse(i)) return false;
        var mb = this.members[i];
        this._runSkill(mb);
        mb.ready = false; mb.cd = mb.cdMax;
        this._emit('skillUse', { i: i, auto: !!auto });
        return true;
    };
    P._runSkill = function (mb) {
        var r = (typeof MHSkills !== 'undefined' && mb.script) ? MHSkills.make(mb.script, this, mb) : null;
        if (r) { r.owner = mb.slot; r.passive = mb.passive; this.routines.push(r); }
    };
    /** Item trong trận (0 Meteor, 1 Storm, 2 Freezer). Trừ kho là việc của lớp gọi (MHProfile.useItem). */
    P.useItem = function (k) {
        if (this.over) return false;
        var r = typeof MHSkills !== 'undefined' ? MHSkills.item(k, this) : null;
        if (r) { r.owner = -1; this.routines.push(r); }
        this._emit('itemUse', { k: k });
        return true;
    };
    P._updateRoutines = function (dt) {
        var list = this.routines.slice();
        for (var i = 0; i < list.length; i++) {
            var r = list[i];
            if (this.routines.indexOf(r) < 0) continue;      // đã bị gỡ trong khung này
            if (r.update(dt) === false) {
                var k = this.routines.indexOf(r);
                if (k >= 0) this.routines.splice(k, 1);
            }
        }
    };
    /** Gỡ routine của một chủ (ô đội, -1 = item); không truyền = gỡ hết. activeOnly: chừa skill bị động. */
    P._stopRoutines = function (owner, activeOnly) {
        for (var k = this.routines.length - 1; k >= 0; k--) {
            var r = this.routines[k];
            if (owner !== undefined && r.owner !== owner) continue;
            if (activeOnly && r.passive) continue;
            this.routines.splice(k, 1);
            if (r.stop) r.stop();
        }
    };
    P.killMember = function (i, why) {
        var mb = this.members[i];
        if (!mb || !mb.alive || !mb.on) return false;
        mb.alive = false; mb.ready = false; mb.block = 0; mb.blockKind = ''; mb.immune = 0;
        this._stopRoutines(i);
        // OnHPDropToZero: RemoveAllSkill (vẻ ngủ / choáng tắt, ngủ còn SkillBtnRecoverEffect) trước cú nhảy ra
        for (var kd in mb.sts) this._emit('memberStatus', { i: i, kind: kd, on: false, fx: mb.sts[kd].fx, die: true });
        mb.sts = {};
        this._emit('memberDie', { i: i, why: why || 'hit' });
        // RemovePokemon hết cú nhảy ra (JumpOutOfGroundDur): rời túi MyPkmGroup
        var self = this;
        this.later(T_JUMP, function () { self._bagRemove(i); });
        // SurvivalLogicSystem.OnEntityDeath: đếm lùi numOfMyTeamMembers, về 0 là OnEndGame
        if (this.sv) { if (--this.sv.members <= 0) this._svEnd(); }
        else if (!this.alive().length) this._gameOver();
        return true;
    };
    /**
     * Stun/Sleep của boss lên thành viên (StunBEOnMyTeam, SleepBEOnMyTeam): khoá nút skill, cả cứu nguy tự động,
     * và HUỶ skill chủ động đang chạy của thành viên đó. add = cộng dồn thời gian. fx = vẻ prefab gốc {on, end, x, y, z}
     * (MHSkillFx: on gắn vào gốc thành viên, end = AddBehitEffect lúc hết / lúc gục).
     * Dính lại cùng loại: giữ vẻ đang chạy, thời gian còn = max(còn, dur). Gốc (OnExtendExisted) đặt thời gian ĐÃ CHẠY
     * của bản cũ = dur nên lần dính lại kết thúc ngay khung sau — lỗi gốc, không chép.
     */
    P.memberStatus = function (i, kind, dur, add, fx) {
        var mb = this.members[i];
        if (!mb || !mb.alive || !mb.on || !(dur > 0)) return false;
        var s = mb.sts[kind] || (mb.sts[kind] = { t: 0, fx: fx || null });
        s.t = (add && s.t > 0) ? s.t + dur : Math.max(s.t, dur);
        mb.block = Math.max(mb.block, s.t);
        mb.blockKind = kind;
        this._stopRoutines(i, true);
        this._emit('memberStatus', { i: i, kind: kind, on: true, dur: s.t, fx: s.fx });
        return true;
    };
    /** Thành viên miễn sát thương trong dur giây (Skill11_14, Skill38_39); dur <= 0 thì gỡ. */
    P.memberImmune = function (i, dur) {
        var mb = this.members[i];
        if (!mb || !mb.alive || !mb.on) return false;
        if (!(dur > 0)) {
            if (mb.immune > 0) { mb.immune = 0; this._emit('immune', { i: i, on: false }); }
            return true;
        }
        mb.immune = Math.max(mb.immune, dur);
        this._emit('immune', { i: i, on: true, dur: mb.immune });
        return true;
    };
    /** Đòn lên thành viên đang miễn bị chặn (sự kiện 2005, sát thương về 0): Skill11_14 của ô đó nghe (onBlocked). */
    P._blocked = function (m, i) {
        this._emit('blocked', { m: m, i: i });
        var rs = this.routines.slice();
        for (var k = 0; k < rs.length; k++) if (rs[k].owner === i && rs[k].onBlocked) rs[k].onBlocked();
    };
    /** Đòn của boss lên thành viên (DamageInfo 1): đang miễn thì chặn, không thì gục. */
    P.hitMember = function (i, why) {
        var mb = this.members[i];
        if (!mb || !mb.alive || !mb.on) return false;
        if (mb.immune > 0) { this._blocked(null, i); return false; }
        return this.killMember(i, why || 'boss');
    };
    /** Đối tượng của skill (đạn, tia, gió, vùng): lớp vẽ tạo hình khi 'obj' on, đọc o.x/o.y mỗi khung. */
    P.addObj = function (o) { this.objs.push(o); this._emit('obj', { o: o, on: true }); return o; };
    P.removeObj = function (o) {
        var k = this.objs.indexOf(o);
        if (k < 0) return;
        this.objs.splice(k, 1);
        this._emit('obj', { o: o, on: false });
    };
    P._clearObjs = function () { while (this.objs.length) this.removeObj(this.objs[this.objs.length - 1]); };

    // ---------------------------------------------------------------- sinh quái (GameLogicSystem 2.2.3)
    /** InitNextTurn: bỏ turn trượt xác suất hoặc không chạy ở khu này; dòng 0 chờ delay của nó. */
    P._initNextTurn = function () {
        var L = MHData.levels, turn = null, guard = 0;
        do {
            this.turn++;
            if (this.turn >= this.curWave.turns.length) {
                this.loops++;
                if (this.loops >= this.curWave.loop) {
                    this.wave = Math.min(this.wave + 1, L.length - 1);
                    this.curWave = L[this.wave];
                    this.loops = 0;
                }
                this.turn = 0;
            }
            turn = this.curWave.turns[this.turn];
        } while ((turn.chance <= this.rng() || turn.zmax <= this.zone) && ++guard < 1000);
        this.curTurn = turn; this.line = 0; this.avail = 1; this.wait = turn.lines[0].dl;
        this._emit('turn', { wave: this.wave, turn: this.turn });
    };
    /** IsAbleToCreateWildMonsterLine: lc < 0 độc lập, lc > 0 nhóm loại trừ trong turn. */
    P._able = function (ln) {
        var lc = ln.lc;
        if (Math.abs(lc) < 1e-6) return false;
        if (lc < 0) return this.rng() <= -lc;
        var p = lc * this.avail;
        if (this.rng() <= p) { this.avail = 0; return true; }
        this.avail -= p;
        return false;
    };
    P._spawner = function (dt) {
        if (this.wait > 0) { this.wait -= dt; return; }
        this._spawnLine(this.curTurn.lines[this.line]);
        this.line++;
        for (var guard = 0; guard < 2000; guard++) {
            if (this.line >= this.curTurn.lines.length) this._initNextTurn();
            var ln = this.curTurn.lines[this.line];
            if (this._able(ln)) { this.wait += ln.dl; return; }
            this.line++;
        }
    };
    /** Skill/item "đẩy lùi lần sinh kế" (AddDelayToTheNextTurn). */
    P.addSpawnDelay = function (t) { this.wait += t; };
    /**
     * HasGemAttracted: bộ đếm tĩnh; chưa có thì khởi tạo Random(2, max + 1) rồi trừ LUÔN trong cùng lần gọi; về đúng 0 thì
     * con này mang gem và đặt lại Random(min, max + 1). Gốc chỉ khởi tạo khi < 0 nên đặt lại ra 0 (khu 10-11, min 0) là kẹt:
     * hết gem ở MỌI khu tới khi tắt game — LỖI GỐC, clone sửa (anh 09/10): 0 cũng khởi tạo lại như lần đầu.
     */
    P._gemRoll = function () {
        var rg = R.gemDropRange(this.zone);
        if (gemDelay <= 0) gemDelay = R.randInt(this.rng, 2, rg[1] + 1);
        if (gemDelay > 0) {
            gemDelay--;
            if (gemDelay === 0) { gemDelay = R.randInt(this.rng, rg[0], rg[1] + 1); return true; }
        }
        return false;
    };
    P._spawnLine = function (ln) {
        var pool = R.pool(MHData.cities[this.zone], ln.mt);
        if (!pool.length) return null;
        var id = pool[R.randInt(this.rng, 0, pool.length)];
        return this.spawn({ id: id, mt: ln.mt, hp: ln.hp, g: ln.g, f: ln.f, p: R.randFloat(this.rng, ln.p0, ln.p1),
                            sp: ln.sp, big: ln.role === 2, gem: this._gemRoll() });
    };
    P._width = function (p, h) { return (-this.hx + h) + ((this.hx - h) - (-this.hx + h)) * p; };
    P._upper = function (p, a, b) { return a + ((this.hy - b) - a) * p; };
    /**
     * Tạo một quái (cũng là SpawnMonster của boss). o = {id, hp, g (GestureDifficulty), f (formation),
     * p (0..1 vị trí), sp (tốc độ), mt (MonsterType, bỏ trống = quái con), big (role 2), gem}.
     * Formation 5 (Challenge): o.x/o.y = vị trí sinh; quái đặt ở (x, mép trên + 5 m) rồi rơi tới đó (SurvivalEnemy_Spawn),
     * vòng va chạm CircleCollider = bán kính x 0,5 (m.cr; quái khác m.cr = m.r).
     */
    P.spawn = function (o) {
        var mon = MHData.monsters[o.id];
        if (!mon) return null;
        var f = o.f || 0, p = o.p === undefined ? 0.5 : o.p, mt = o.mt === undefined ? -1 : o.mt;
        var tier = mon.tier, hp = Math.max(1, o.hp | 0), scale = (mt === 10 || mt === 13) ? 1.1 : 1;
        var r = R.radius(tier) * scale, hw = R.halfWidth(tier, hp);
        var g = o.g || 0;
        // WildPokemonTemplateArgs: từ điểm 230 mọi bộ ký hiệu (trừ hardSet1) thành easyMix
        if (this.score > R.MIX_AFTER && g !== R.HARD_SET1) g = R.EASY_MIX;
        var m = { uid: ++this.uid, id: o.id, tier: tier, mt: mt, f: f, boss: R.isBossType(mt), big: !!o.big,
                  scale: scale, hp: hp, syms: [], g: g, r: r, cr: f === 5 ? r * 0.5 : r, hw: hw,
                  sp: o.sp === undefined ? 2 : o.sp, slow: 1, freeze: 0, be: [], gem: !!o.gem,
                  x: 0, y: 0, dx: 0, dy: -1, st: 'move', t: 0, hit: true, target: -1, z: 0,
                  req: null, air: false, script: null, jx: 0, jy: 0, jdx: 0 };
        // GetMonsterZValue: quái thường xoay vòng 21 lớp, role 2 luôn trên cùng
        if (m.big) m.z = 52; else { m.z = 10 + 2 * this.zi; this.zi = (this.zi + 1) % 21; }
        // GetSpawnPos + GetSpawnFormationToDirection (2.6.1)
        if (f === 1 || f === 3) { m.x = -this.hx - hw - 0.3; m.y = this._upper(p, r, r + 1.5); }
        else if (f === 2 || f === 4) { m.x = this.hx + hw + 0.3; m.y = this._upper(p, r, r + 1.5); }
        else if (f === 5) { m.tx = o.x; m.ty = o.y; m.x = o.x; m.y = this.hy + DROP_UP; m.st = 'drop'; }
        else { m.x = this._width(p, hw); m.y = this.hy + r + 0.2; }
        if (f === 1) { m.dx = 1; m.dy = 0; }
        else if (f === 2) { m.dx = -1; m.dy = 0; }
        else if (f === 3 || f === 4) {
            var q = f === 3 ? R.randFloat(this.rng, 0, 0.5) : R.randFloat(this.rng, 0.5, 1);
            var vx = this._width(q, hw + 1.5) - m.x, vy = this.groundY - m.y, len = Math.sqrt(vx * vx + vy * vy) || 1;
            m.dx = vx / len; m.dy = vy / len;
        }
        this._newSession(m);
        this.mons.push(m); this.onScreen++;
        if (m.boss && typeof MHBoss !== 'undefined') {
            var bs = MHData.boss[o.id];
            if (bs && bs.s) m.script = MHBoss.make(bs.s, this, m);
        }
        this._emit('spawn', { m: m });
        return m;
    };
    /** GenerateGestureList: mạng cuối hiện đúng số ký hiệu còn lại, các mạng khác 5. */
    P._newSession = function (m) {
        var n = Math.min(5, m.hp);
        m.syms = [];
        for (var i = 0; i < n; i++) m.syms.push(R.randomGesture(m.g, this.rng));
    };
    /** AddHealth (boss cộng máu theo điểm): hàng ký hiệu chưa bị đụng thì sinh lại theo số mạng mới. */
    P.addHealth = function (m, n) {
        var fresh = m.syms.length === Math.min(5, m.hp);
        m.hp += n;
        if (fresh) this._newSession(m);
    };
    P.monsters = function () { return this.mons; };
    P.remove = function (m, why) {
        if (m.st === 'gone') return;
        var k = this.mons.indexOf(m);
        if (k >= 0) this.mons.splice(k, 1);
        m.st = 'gone'; m.hit = false; m.be = []; m.freeze = 0; m.slow = 1;
        // OnExit của script boss chạy ở RemovePokemon (2004) nếu tấn công đất đã thay behavior trước đó (exitLater)
        var sc = m.script || m.exitLater; m.script = null; m.exitLater = null;
        if (sc && sc.exit) sc.exit();
        this.onScreen--;
        // OnRemoveMonster: màn trống thì quái kế tiếp ra ngay (Challenge: không xét IsPause; đếm có thể âm sau hồi sinh)
        if (this.sv) { if (this.onScreen < 1) this.sv.wait = 0; }
        else if (this.onScreen < 1 && this.spawning && !this.over) this.wait = 0;
        this._emit('remove', { m: m, why: why || '' });
    };
    P._clearAll = function () {
        var list = this.mons.slice();
        for (var i = 0; i < list.length; i++) this.remove(list[i], 'clear');
        this.onScreen = 0;
    };

    // ---------------------------------------------------------------- nét vẽ và sát thương
    /**
     * Quái nhận nét: còn ký hiệu, đang nhận đòn, đã lọt hẳn mép trên (HaveEnemiesWithGesture). halfWidth gốc =
     * TransformComponent.halfWidth = bán kính (m.r, boss x 1,1); m.hw = max(bán kính, nửa thanh máu) chỉ là lề của
     * GetSpawnPos — bản trước dùng m.hw ở đây và ở mốc chạm đất: quái nhiều mạng nhận nét muộn, đi trên đất cao hơn
     * tới 0,85 m (lỗi clone, đã sửa 12/10).
     */
    P.valid = function (m) {
        return m.st !== 'gone' && m.hit && m.syms.length > 0 &&
            m.x + m.r >= -this.hx && m.x - m.r <= this.hx && m.y + m.r <= this.hy && m.y >= -this.hy;
    };
    /**
     * OnInputGesture: thử ứng viên lần lượt, ứng viên đầu tiên có quái mang ký hiệu đó thì trừ trên MỌI quái.
     * Challenge: OnEndGame để quái lại trong WildGroup (lao 28 m/s) nên 0,7 s trước popup vẫn vẽ trúng được.
     */
    P.stroke = function (g) {
        if (this.over && !this.sv) return 0;
        var cand = MHGesture.candidates(g), i, k;
        for (i = 0; i < cand.length; i++) {
            var c = cand[i], hits = [];
            for (k = 0; k < this.mons.length; k++) {
                var m = this.mons[k];
                if (this.valid(m) && m.syms.indexOf(c) >= 0) hits.push(m);
            }
            if (!hits.length) continue;
            for (k = 0; k < hits.length; k++) this._take(hits[k], c);
            this._emit('stroke', { g: g, c: c, n: hits.length });
            return c;
        }
        this._emit('miss', { g: g });
        return 0;
    };
    /**
     * Nét trúng xoá ký hiệu KHỚP ĐẦU TIÊN tính từ trái (anh chốt 09/10). Gốc lệch hai nơi: thanh (FlatHealthBar) xoá ô khớp
     * đầu tiên, HealthComponent (Classic) xoá lần xuất hiện CUỐI — giờ logic theo đúng cái người chơi nhìn thấy trên thanh.
     */
    P._take = function (m, c) {
        var idx = m.syms.indexOf(c);
        m.syms.splice(idx, 1);
        m.hp--;
        this._emit('sym', { m: m, idx: idx, c: c });
        if (!m.syms.length) this._faint(m);
    };
    /** !GameTools.IsOutsidePlayground: vòng tròn quái chạm khung màn. */
    P.inView = function (m) {
        return m.y - m.r <= this.hy && m.y + m.r >= -this.hy && m.x + m.r >= -this.hx && m.x - m.r <= this.hx;
    };
    /**
     * SkillRoutine.Dealdam: xoá n ký hiệu từ CUỐI hàng, không tràn sang mạng kế. Quái ngoài khung màn hoặc đã rời
     * nhóm wild thì không ăn (trả 0). kind ('fire'...) chỉ để lớp vẽ chọn hiệu ứng trúng đòn.
     */
    P.damage = function (m, n, kind) {
        if (m.st === 'gone' || !m.hit || !m.syms.length || !this.inView(m)) return 0;
        var k = Math.min(Math.round(Math.abs(n)), m.syms.length);
        if (k <= 0) return 0;
        var removed = m.syms.splice(m.syms.length - k, k);
        m.hp -= k;
        this._emit('dmg', { m: m, n: k, removed: removed, kind: kind || '' });
        if (!m.syms.length) this._faint(m);
        return k;
    };
    /**
     * ItemSkill0 / Skill86 (instant-defeat, yêu cầu anh 12/10): xoá sạch mạng + hàng hiện tại, chắc chắn bắt (cả boss;
     * item: cả quái chưa vào màn, Skill86 tự lọc trong màn).
     */
    P.capture = function (m, kind) {
        if (m.st === 'gone' || !m.hit || !m.syms.length) return false;
        var removed = m.syms.slice();
        m.syms = []; m.hp = 0;
        this._emit('dmg', { m: m, n: removed.length, removed: removed, kind: kind || 'fire' });
        this._faint(m);
        return true;
    };
    /** WildGroup: mọi quái đang nhận đòn, kể cả chưa vào màn. Ứng viên của mọi skill. */
    P.wild = function () {
        var out = [];
        for (var k = 0; k < this.mons.length; k++) if (this.mons[k].hit && this.mons[k].st !== 'gone') out.push(this.mons[k]);
        return out;
    };
    /**
     * ActiveSkillRoutine.GetTargets(q) tính từ (x, y): q >= số quái thì lấy hết, còn lại lấy ĐÚNG q con gần nhất (bằng
     * khoảng cách thì giữ thứ tự nhóm wild). except: bỏ một con (GetTarget). Khác gốc theo yêu cầu anh 12/10 (khớp mô tả
     * "{n} monster(s)"): gốc lấy mọi con gần bằng hoặc hơn con thứ q nên trùng khoảng cách thì trúng nhiều hơn q con.
     */
    P.targets = function (x, y, q, except) {
        var list = this.wild(), d = [], i;
        for (i = 0; i < list.length; i++) {
            if (list[i] === except) continue;
            d.push({ m: list[i], d: (list[i].x - x) * (list[i].x - x) + (list[i].y - y) * (list[i].y - y), i: i });
        }
        if (q < 1 || !d.length) return [];
        if (q >= d.length) return d.map(function (e) { return e.m; });
        d.sort(function (a, b) { return a.d - b.d || a.i - b.i; });
        var out = [];
        for (i = 0; i < q && i < d.length; i++) out.push(d[i].m);
        return out;
    };
    P.closest = function (x, y, except) { return this.targets(x, y, 1, except)[0] || null; };
    P._faint = function (m) {
        m.hit = false; m.st = 'ball'; m.t = T_BALL;
        this._clearEffects(m);    // BonusEffect nghe sự kiện 2001: vào bóng là hết hiệu ứng
        this._emit('ball', { m: m });
    };
    /**
     * WildFaint_ClosePkballBehavior, bắt được = Sequence DOTween: DOShakeRotation 0,25 s -> m__0 -> DOMove tới nút thống kê
     * 0,25 s -> m__1. m__0 (hết lắc): quái mang gem -> SkillButtonRecoverEffect + AddGemIncrement(1 gem, 1 viên, toả 0,5).
     */
    P._catchGem = function (m) {
        // SkillButtonRecoverEffect tại TransformComponent - (0, 0, 5) (WildFaint_ClosePkballBehavior)
        if (m.gem) this.addGems(1, { x: m.x, y: m.y, z: -(m.z || 10) / 10 - 5, fly: 1, range: 0.5, recover: true });
        m.st = 'fly'; m.t = T_FLY;
        this._emit('catchFly', { m: m });
    };
    /** m__1 (bóng tới nơi): sfx_catch, sự kiện 2003, gỡ bóng + RemovePokemon. */
    P._caught = function (m) {
        // sự kiện 2003: GameLogicSystem tính điểm + quái bắt được; SurvivalLogicSystem.OnEntityDeath chỉ đếm thành viên đội
        if (!this.sv) {
            this.score++;
            this.caught[m.id] = (this.caught[m.id] || 0) + 1;
        }
        if (m.script && m.script.onCaught) m.script.onCaught();
        // sự kiện 2003 cho skill bị động (Skill25_26, Skill30)
        var rs = this.routines.slice();
        for (var k = 0; k < rs.length; k++) if (rs[k].onCaught) rs[k].onCaught(m);
        this._emit('caught', { m: m, score: this.score });
        this.remove(m, 'caught');
    };
    /**
     * gemEarnedIngame += n; lớp vẽ cộng NGAY vào hồ sơ (GameTools.AddSmallNumOfGem) và cho gem bay về thanh gem
     * (GemBarIncrementEffect.AddGemIncrement). o = {x, y (m, chỗ toả), fly (số viên), range (m), recover (SkillButtonRecover-
     * Effect tại chỗ), slot (ô đội: SkillBtnClickedEffect ở nút skill + sfx_skill_ready — Skill30), bonus (gem thưởng
     * của Skill30: không tính làm gốc cho % thưởng)}.
     * gemBonusIngame gốc chỉ được đặt 0 lúc vào trận, không nơi nào cộng: gemBonus luôn 0.
     */
    P.addGems = function (n, o) {
        o = o || {};
        this.gems += n;
        gemEarned += n;
        this._emit('gem', { n: n, x: o.x || 0, y: o.y || 0, z: o.z === undefined ? null : o.z, fly: o.fly || n,
                            range: o.range === undefined ? 1 : o.range, recover: !!o.recover,
                            slot: o.slot === undefined ? -1 : o.slot });
        // Skill30 (bị động) nghe gem nhận được trong trận (quái mang gem, túi gem BossSkill30) — yêu cầu anh 12/10
        if (o.bonus) return;
        var rs = this.routines.slice();
        for (var k = 0; k < rs.length; k++) if (rs[k].onGems) rs[k].onGems(n);
    };

    // ---------------------------------------------------------------- hiệu ứng khống chế (BonusEffect)
    P.speedOf = function (m) { return m.freeze > 0 ? 0 : m.sp * (m.slow > 0 ? m.slow : 0.05); };
    /**
     * Gắn hiệu ứng: kind tie|bubble|slow|push|stun|sleep, dur giây,
     * o = {mode: 0 ExtendExisted (mặc định) | 1 OverrideExisted | 2 Independent, prop: % chậm, dist: m đẩy lùi,
     *      look: vẻ ngoài cho lớp vẽ ('ice' = đóng băng của item/Blite, 'none' = ẩn),
     *      fx: vẻ prefab gốc của BonusEffect {on, end, y, obj, mode} (MHSkills / MHSkillFx)}.
     * Mỗi lượt có mã sid riêng: sự kiện 'status' bật / tắt mang sid + fx để lớp vẽ gỡ đúng vẻ của lượt đó.
     * Trả false nếu bị "resisted" (ExtendExisted gặp hiệu ứng cùng loại, hoặc đẩy lùi quái đang đứng hình).
     */
    P.status = function (m, kind, dur, o) {
        if (m.st === 'gone' || !m.hit || !(dur > 0)) return false;
        o = o || {};
        var sig = SIG[kind], mode = o.mode === undefined ? 0 : o.mode, i, e, resisted = false;
        if (sig === undefined) return false;
        if (kind === 'push' && m.freeze > 0) return false;
        for (i = m.be.length - 1; i >= 0; i--) {
            e = m.be[i];
            if (e.sig !== sig) continue;
            if (mode === 0) {
                // ExtendExisted: ngủ cộng thêm; chậm lấy max với TỔNG thời lượng cũ (nên hiếm khi kéo dài)
                if (kind === 'sleep') e.total += dur;
                else if (kind === 'slow' || kind === 'bubble') e.total = Math.max(e.total, dur);
                resisted = true;
            } else if (mode === 1) this._endEffect(m, i);
        }
        if (resisted) return false;
        e = { sig: sig, kind: kind, total: dur, el: 0, prop: 0, v: 0, a: 0, dx: 0, dy: 0, look: o.look || '',
              fx: o.fx || null, sid: ++this.sid };
        if (FREEZING[kind]) m.freeze++;
        if (kind === 'slow' || kind === 'bubble') { e.prop = (o.prop || 0) / 100; m.slow -= e.prop; }
        if (kind === 'push') { e.v = 2 * (o.dist || 0) / dur; e.a = -e.v / dur; e.dx = -m.dx; e.dy = -m.dy; }
        m.be.push(e);
        this._emit('status', { m: m, kind: kind, on: true, dur: dur, look: e.look, fx: e.fx, sid: e.sid });
        return true;
    };
    /** Gỡ mọi hiệu ứng một loại (Skill9_52: ra khỏi tia nước là hết chậm). */
    P.endStatus = function (m, kind) {
        for (var i = m.be.length - 1; i >= 0; i--) if (m.be[i].kind === kind) this._endEffect(m, i);
    };
    P.push = function (m, dist, dur, mode) { return this.status(m, 'push', dur, { dist: dist, mode: mode }); };
    P.hasStatus = function (m, kind) {
        for (var i = 0; i < m.be.length; i++) if (m.be[i].kind === kind) return true;
        return false;
    };
    P._endEffect = function (m, i) {
        var e = m.be[i];
        m.be.splice(i, 1);
        if (FREEZING[e.kind]) m.freeze = Math.max(0, m.freeze - 1);
        if (e.prop) m.slow += e.prop;
        this._emit('status', { m: m, kind: e.kind, on: false, look: e.look, fx: e.fx, sid: e.sid });
    };
    P._clearEffects = function (m) { for (var i = m.be.length - 1; i >= 0; i--) this._endEffect(m, i); };
    P._tickEffects = function (m, dt) {
        for (var i = m.be.length - 1; i >= 0; i--) {
            var e = m.be[i];
            if (e.kind === 'push') e.v += e.a * dt;
            e.el += dt;
            if (e.el >= e.total) this._endEffect(m, i);
        }
    };
    /** Đẩy lùi đang có lực (MoveRequest ưu tiên 1 đè mọi di chuyển khác). */
    P._pushOf = function (m) {
        for (var i = 0; i < m.be.length; i++) if (m.be[i].kind === 'push' && m.be[i].v > 0) return m.be[i];
        return null;
    };

    // ---------------------------------------------------------------- hành vi từng quái
    P._updateMonsters = function (dt) {
        var list = this.mons.slice();
        for (var i = 0; i < list.length; i++) {
            var m = list[i];
            if (m.st === 'gone') continue;
            this._tickEffects(m, dt);
            this._step(m, dt);
        }
    };
    P._step = function (m, dt) {
        switch (m.st) {
        case 'move': this._move(m, dt); break;
        case 'drop': this._drop(m, dt); break;
        case 'toward': this._toward(m, dt); break;
        case 'ground': this._ground(m, dt); break;
        case 'last': this._last(m, dt); break;
        case 'attack': m.t -= dt; if (m.t <= 0) this._hitMember(m); break;
        case 'jump':
            m.t -= dt;
            this._jumpTween(m, dt);
            if (m.t <= 0) this.remove(m, 'jump');
            break;
        // WildFaint_ScaleDown hết giờ: gỡ bóng mở, ClosePkball sinh bóng đóng cùng khung
        case 'ball': m.t -= dt; if (m.t <= 0) { m.st = 'close'; m.t = T_CLOSE; this._emit('close', { m: m }); } break;
        case 'close':
            // ClosePkball.Process: hết 0,1 s thì sfx_getin_ball (cả hai nhánh) rồi bắt hoặc sắp thoát
            m.t -= dt;
            if (m.t > 0) break;
            if (m.hp <= 0) { m.st = 'catch'; m.t = T_CATCH; this._emit('catching', { m: m }); }
            else { m.st = 'escape'; m.t = T_ESCAPE; this._emit('shake', { m: m }); }
            break;
        case 'catch': m.t -= dt; if (m.t <= 0) this._catchGem(m); break;
        case 'fly': m.t -= dt; if (m.t <= 0) this._caught(m); break;
        case 'escape':
            m.t -= dt;
            if (m.t <= 0) { m.st = 'scaleup'; m.t = T_SCALEUP; this._newSession(m); this._emit('scaleup', { m: m }); }
            break;
        case 'scaleup':
            m.t -= dt;
            if (m.t > 0) break;
            // về hành vi mặc định: WildDefaultBehavior, formation 5 là SurvivalEnemy_MoveTowardTeam
            if (m.f === 5) { m.st = 'toward'; m.target = -1; } else m.st = 'move';
            m.hit = true;
            this._emit('out', { m: m });
            if (m.script && m.script.onOut) m.script.onOut();
            break;
        case 'flee':
            m.x += m.dx * FLEE_SPEED * this.hMul * dt; m.y += m.dy * FLEE_SPEED * this.vMul * dt;
            if (m.y - m.r <= this.groundY && m.dy < 0) this._jump(m);
            else if (Math.abs(m.x) > this.hx + OUT_X) this.remove(m, 'flee');
            break;
        }
    };
    /** WildDefaultBehavior (+ script boss): đi theo hướng sinh, chạm đất thì sang tấn công, bay ra khỏi màn thì mất. */
    P._move = function (m, dt) {
        m.req = null;
        if (m.script && m.script.update) m.script.update(dt);
        if (m.st !== 'move') return;
        var v = this.speedOf(m), vx = m.dx * v, vy = m.dy * v, pe = this._pushOf(m);
        if (pe) { vx = pe.dx * pe.v; vy = pe.dy * pe.v; }
        else if (m.req) {
            var s = m.freeze > 0 ? 0 : (m.req.sp === undefined ? v : m.req.sp);
            if (m.req.tx !== undefined) {
                // WildMoveToTargetPosition: đi thẳng tới điểm, tới nơi thì đứng đúng điểm (không nhân vMul)
                var ex = m.req.tx - m.x, ey = m.req.ty - m.y, dd = Math.sqrt(ex * ex + ey * ey), st = s * dt;
                if (dd <= st) { m.x = m.req.tx; m.y = m.req.ty; }
                else { m.x += ex / dd * st; m.y += ey / dd * st; }
                vx = 0; vy = 0;
            } else { vx = m.req.x * s; vy = m.req.y * s; }
        }
        m.x += vx * this.hMul * dt; m.y += vy * this.vMul * dt;
        if (!m.air && m.y - m.r <= this.groundY) {
            // OnFinishingGroundAttack / WildGroundAtk_DealDam: đổi sang behavior tấn công KHÔNG gọi OnExit của script boss;
            // OnExit chạy lúc RemovePokemon (hết cú nhảy ra) — túi gem BossSkill30 còn trên boss tới lúc đó
            if (m.script) m.exitLater = m.script;
            m.script = null;
            m.st = 'ground'; m.target = -1;
            this._emit('ground', { m: m });
            return;
        }
        if (m.x < -this.hx - OUT_X || m.x > this.hx + OUT_X) this.remove(m, 'fled');
    };
    /**
     * SurvivalEnemy_Spawn: đứng hình thì thôi; vị trí kế (bước 12 m/s, không nhân vMul) không gần đích hơn thì sang
     * WildDefaultBehavior (khung này không đi), còn không thì MoveRequest(12, xuống) — MoveSystem nhân vMul thành phần dọc.
     */
    P._drop = function (m, dt) {
        var vx = 0, vy = 0, pe = this._pushOf(m);
        if (!(m.freeze > 0)) {
            var ex = m.tx - m.x, ey = m.ty - m.y, ny = m.ty - (m.y - DROP_SPEED * dt);
            if (ex * ex + ey * ey <= ex * ex + ny * ny) m.st = 'move';
            else vy = -DROP_SPEED;
        }
        if (pe) { vx = pe.dx * pe.v; vy = pe.dy * pe.v; }
        m.x += vx * this.hMul * dt; m.y += vy * this.vMul * dt;
    };
    /**
     * SurvivalEnemy_MoveTowardTeam (quái Challenge vừa thoát bóng): mục tiêu chết thì FindTarget thành viên gần nhất; hết
     * người thì rời WildGroup + JumpOut. Chạm vòng thành viên (bán kính quái x 0,5 + thành viên) thì WildGroundAtk_DealDam
     * NGAY (không có 0,25 s cuối của DelayDealDam), còn không thì đi thẳng tới nó theo tốc độ hiện tại (cả trên không).
     */
    P._toward = function (m, dt) {
        var mb = this.members[m.target];
        if (!mb || !mb.alive || !mb.on) {
            m.target = this._nearest(m); mb = this.members[m.target];
            if (!mb) { this._jump(m); return; }
        }
        var ddx = mb.x - m.x, ddy = mb.y - m.y, rr = m.cr + mb.r;
        if (ddx * ddx + ddy * ddy <= rr * rr) { this._startAttack(m); return; }
        var vx = 0, vy = 0, pe = this._pushOf(m);
        if (pe) { vx = pe.dx * pe.v; vy = pe.dy * pe.v; }
        else if (!(m.freeze > 0)) {
            var len = Math.sqrt(ddx * ddx + ddy * ddy), v = this.speedOf(m);
            vx = ddx / len * v; vy = ddy / len * v;
        }
        m.x += vx * this.hMul * dt; m.y += vy * this.vMul * dt;
    };
    P._nearest = function (m) {
        var best = -1, bd = Infinity;
        for (var i = 0; i < 4; i++) {
            var mb = this.members[i];
            if (!mb || !mb.alive || !mb.on) continue;
            var d = (mb.x - m.x) * (mb.x - m.x) + (mb.y - m.y) * (mb.y - m.y);
            if (d < bd) { bd = d; best = i; }
        }
        return best;
    };
    /** WildGroundAtk_MoveTowardTarget: đi NGANG tới thành viên gần nhất cùng tốc độ, chạm thì đánh. */
    P._ground = function (m, dt) {
        if (m.y - m.r > this.groundY) { m.st = 'move'; return; }       // bị đẩy lên lại
        var mb = this.members[m.target];
        if (!mb || !mb.alive || !mb.on) { m.target = this._nearest(m); mb = this.members[m.target]; }
        if (!mb) { this._jump(m); return; }
        var ddx = mb.x - m.x, ddy = mb.y - m.y, rr = m.cr + mb.r;
        if (ddx * ddx + ddy * ddy <= rr * rr) {
            if (this.alive().length === 1) this._lastChance(m); else this._startAttack(m);
            return;
        }
        var pe = this._pushOf(m);
        if (pe) { m.x += pe.dx * pe.v * this.hMul * dt; m.y += pe.dy * pe.v * this.vMul * dt; return; }
        var v = this.speedOf(m) * this.hMul * dt;
        m.x += ddx > 0 ? Math.min(v, ddx) : Math.max(-v, ddx);
    };
    /**
     * WildGroundAtk_DelayDealDam: thành viên cuối thì chờ 0,25 s (còn vẽ trúng được). Time.time - lastTimeAutoUseItem > 15
     * thì GHI mốc trước (cả khi hết item) rồi mới xét HasAvaiItem để bật popup EMERGENCY.
     */
    P._lastChance = function (m) {
        m.st = 'last'; m.t = T_LAST;
        this._emit('lastChance', { m: m, i: m.target });
        if (this.clock - this.lastItemAt > ITEM_GAP) {
            this.lastItemAt = this.clock;
            if (this.hasItem()) this._emit('emergency', { m: m });
        }
    };
    /**
     * WildGroundAtk_DelayDealDam.Process: bị đẩy lên khỏi mặt đất thì về WildDefaultBehavior; hết 0,25 s mà quái còn đứng
     * hình (MoveComponent.IsFreeze: choáng / trói / ngủ - vd vừa dùng item ở popup EMERGENCY) thì CHỜ, chưa đánh; rồi
     * thành viên đích còn sống thì DealDam, không thì MoveTowardTarget. Đẩy lùi (MoveRequest ưu tiên) vẫn đẩy quái đi.
     */
    P._last = function (m, dt) {
        if (m.y - m.r > this.groundY) { m.st = 'move'; return; }
        var pe = this._pushOf(m);
        if (pe) { m.x += pe.dx * pe.v * this.hMul * dt; m.y += pe.dy * pe.v * this.vMul * dt; }
        m.t -= dt;
        if (m.t > 0 || m.freeze > 0) return;
        var mb = this.members[m.target];
        if (mb && mb.alive && mb.on) this._startAttack(m);
        else { m.st = 'ground'; m.target = -1; }
    };
    /** WildGroundAtk_DealDam: rời nhóm wild (hết vẽ trúng), 0,6 s sau thành viên gục. */
    P._startAttack = function (m) {
        m.st = 'attack'; m.t = T_ATTACK; m.hit = false;
        this._emit('attack', { m: m, i: m.target });
    };
    P._hitMember = function (m) {
        var i = m.target, mb = this.members[i];
        this._jump(m);
        if (!mb || !mb.alive || !mb.on) return;
        if (mb.immune > 0) { this._blocked(m, i); return; }
        this.killMember(i, 'hit');
    };
    /**
     * WildGroundAtk_JumpOut: nhảy (±1, −6) lực 2,2 trong 0,65 s rồi mất, không tính điểm (Random < 0,5 -> trái). Cú nhảy là
     * DOTween (chạy cả lúc trận đứng vì popup — tweens()), còn đếm ngược gỡ quái nằm trong Process (đứng theo trận).
     */
    P._jump = function (m) {
        m.st = 'jump'; m.t = T_JUMP; m.jt = 0; m.hit = false;
        m.jx = m.x; m.jy = m.y; m.jdx = this.rng() < 0.5 ? -1 : 1;
        this._clearEffects(m);
        if (m.script) m.exitLater = m.script;
        m.script = null;
        this._emit('jump', { m: m });
    };
    /** DOJump bản DOTween cũ: cả Sequence ease mặc định OutQuad -> k = OutQuad(t / D); hết tween thì đứng ở đích. */
    P._jumpTween = function (m, dt) {
        m.jt += dt;
        var u = Math.min(1, m.jt / T_JUMP), k = 1 - (1 - u) * (1 - u);
        m.x = m.jx + m.jdx * k;
        m.y = m.jy + JUMP_DY * k + 4 * JUMP_POWER * k * (1 - k);
    };
    /** Trận đứng vì popup: chỉ các DOTween còn chạy (cú nhảy ra của quái). */
    P.tweens = function (dt) {
        if (!(dt > 0)) return;
        if (dt > 0.1) dt = 0.1;
        this.clock += dt;
        this._tickTimers(dt, false);
        // chuỗi bắt bóng là Sequence DOTween (ClosePkball bỏ behavior sau khi dựng): chạy hết cả lúc có popup
        var list = this.mons.slice();
        for (var i = 0; i < list.length; i++) {
            var m = list[i];
            if (m.st === 'jump') this._jumpTween(m, dt);
            else if (m.st === 'catch' || m.st === 'fly') this._step(m, dt);
        }
    };

    // ---------------------------------------------------------------- nguy hiểm + cứu nguy tự động (2.6.5)
    P._inDanger = function (m) { return m.st !== 'gone' && m.hit && m.syms.length > 0 && m.y < this.groundY + DANGER_UP; };
    P._updateDanger = function (dt) {
        var on = false, k;
        for (k = 0; k < this.mons.length; k++) if (this._inDanger(this.mons[k])) { on = true; break; }
        if (on !== this.danger) {
            this.danger = on;
            this._emit('danger', { on: on });
            if (on && this.dangerT < 0) this.dangerT = DANGER_FIRST;
        }
        if (this.dangerT < 0) return;
        this.dangerT -= dt;
        if (this.dangerT > 0) return;
        if (!on) { this.dangerT = -1; return; }
        for (k = 3; k >= 0; k--) if (this.canUse(k)) { this.useSkill(k, true); break; }
        this.dangerT = DANGER_EVERY;
    };

    // ---------------------------------------------------------------- Challenge (SurvivalLogicSystem)
    /**
     * Ctor: IsPause, 4 vị trí sinh x = -0,375 / -0,125 / 0,125 / 0,375 bề ngang màn ở mép trên - 3 m; tâm (x, đất + 3 m),
     * hướng tâm -> vị trí = lên; bán kính mặc định = khoảng cách tâm -> vị trí. numOfMyTeamMembers = số quái trong đội.
     */
    P._svInit = function (row, level) {
        var sv = this.sv = { row: row, level: level, pause: true, wait: 0, wave: 0, left: 0, last: -1, pat: null,
                             members: 0, pos: [], R: (this.hy - SV_EDGE) - (this.groundY + SV_EDGE), ends: [],
                             finalWave: false };
        var w = this.hx * 2;
        for (var i = 0; i < SV_SLOTS; i++) {
            sv.pos.push({ x: -0.375 * w + i * 0.25 * w, cy: this.groundY + SV_EDGE, taken: 0 });
            if (this.members[i]) sv.members++;
        }
        this.onScreen = 0;
    };
    /** OnStartGame (sự kiện 9, cả sau hồi sinh): IsPause = false, tắt backgroundScore, skill như Safari. */
    P._svStart = function () {
        this.sv.pause = false;
        this._finalWave(false);
        this._startSkills();
    };
    P._finalWave = function (on) {
        if (this.sv.finalWave === on) return;
        this.sv.finalWave = on;
        this._emit('finalWave', { on: on });
    };
    /** GetSurvivalSpawnPatternData: dòng đầu tiên trùng spawnid, không có thì dòng 0. */
    function spawnPattern(id) {
        var list = MHData.spawnPat;
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return list[0];
    }
    /** Process: đứng (IsPause) / chờ delay / còn quái thì sinh tiếp / màn còn quái thì chờ / sang đợt mới. */
    P._svProcess = function (dt) {
        var sv = this.sv;
        if (sv.pause) return;
        if (sv.wait > 0) { sv.wait -= dt; return; }
        if (sv.left > 0) { this._svSpawn(); return; }
        if (this.onScreen > 0) return;
        this._svWave();
    };
    /**
     * InitNewSpawnWave: hết đợt thì OnEndGame; xoá chỗ đã chiếm ở 4 cột, lấy mẫu đợt + số quái. Kiểu 3: thêm một con
     * máu cao ở cột ngẫu nhiên (bán kính 0,8) trước. Sinh con đầu, sang đợt kế; đợt cuối thì hiện "FINAL WAVE".
     */
    P._svWave = function () {
        var sv = this.sv, row = sv.row, i;
        if (sv.wave >= row.ids.length) { this._svEnd(); return; }
        for (i = 0; i < SV_SLOTS; i++) sv.pos[i].taken = 0;
        sv.pat = spawnPattern(row.ids[sv.wave]);
        sv.left = row.qs[sv.wave];
        if (sv.pat.t === 3) {
            sv.left = row.qs[sv.wave] + 1;
            this._svOne(false, R.randInt(this.rng, 0, SV_SLOTS), SV_HIGH_R);
        }
        sv.last = -1;
        this._svSpawn();
        sv.wave++;
        if (sv.wave >= row.ids.length) this._finalWave(true);
    };
    /**
     * SpawnNewMonster(): mọi cột lùi chỗ chiếm spdlowprop x 1,5 x delay (Surround delay -1 nên lại tăng); cột ngẫu nhiên,
     * trùng cột trước thì +1 (4 về 0); rút bán kính TRƯỚC khi rẽ nhánh. Kiểu 0/2/3: một con, chờ delay. Kiểu 1 (Surround):
     * rải mỗi lần một cột chưa dùng (đủ 4 cột thì xoá dấu) tới khi số còn lại <= số đã sinh (sinh ceil(n / 2) con), rồi
     * chờ 1e9 s — chỉ OnRemoveMonster lúc màn trống mới cắt.
     */
    P._svSpawn = function () {
        var sv = this.sv, pat = sv.pat, i, dec = pat.sl * SPD_BASE * pat.dl;
        for (i = 0; i < SV_SLOTS; i++) sv.pos[i].taken -= dec;
        var idx = R.randInt(this.rng, 0, SV_SLOTS);
        if (idx === sv.last) idx++;
        var bit = idx < SV_SLOTS ? idx : 0;
        var rp = R.randFloat(this.rng, pat.r0, pat.r1);
        if (pat.t < 0 || pat.t > 3) { sv.last = bit; return; }
        if (pat.t === 1) {
            var mask = 0, n = 0;
            if (sv.left >= 1) {
                do {
                    bit = R.randInt(this.rng, 0, SV_SLOTS);
                    while (mask & (1 << bit)) { bit++; if (bit >= SV_SLOTS) bit = 0; }
                    mask |= 1 << bit;
                    if (mask === (1 << SV_SLOTS) - 1) mask = 0;
                    rp = R.randFloat(this.rng, pat.r0, pat.r1);
                    this._svOne(true, bit, rp);
                    n++;
                } while (sv.left > n);
            }
            sv.wait = 1e9; sv.left = 0;
            sv.last = bit;
            return;
        }
        this._svOne(true, bit, rp);
        sv.wait = pat.dl;
        sv.last = bit;
    };
    /**
     * SpawnNewMonster(isLow, cột, tỉ lệ bán kính): d = bán kính mặc định x tỉ lệ; quái máu thấp không sinh dưới chỗ đã
     * chiếm của cột và đẩy chỗ chiếm lên d + 3,2. Tốc = spd(low|high)prop x 1,5 x Random(0,9, 1,1), máu hp(low|high),
     * hướng xuống, formation 5, MonsterType 0, không gem.
     */
    P._svOne = function (low, col, rp) {
        var sv = this.sv, row = sv.row, pat = sv.pat, p = sv.pos[col], d = sv.R * rp;
        sv.left--;
        if (low) { if (d < p.taken) d = p.taken; p.taken = d + SV_STACK; }
        var ids = low ? row.low : row.high;
        var id = ids[R.randInt(this.rng, 0, ids.length)];
        var sp = (low ? pat.sl : pat.sh) * SPD_BASE * R.randFloat(this.rng, 0.9, 1.1);
        return this.spawn({ id: id, hp: low ? pat.hl : pat.hh, g: row.g, f: 5, mt: 0, sp: sp, x: p.x, y: p.cy + d,
                            gem: false });
    };
    /**
     * OnEndGame: IsPause; mọi quái WildGroup (từ cuối) tắt script boss, về WildDefaultBehavior tốc 28 (lao xuống, chạm
     * đất không còn ai thì nhảy ra); sự kiện 10 (khoá pause). 0,7 s sau: popup kết thúc (thắng = còn thành viên), rồi
     * SkillSystem.UnregisterAll + gỡ quái WildGroup. (Gốc khu 9-12 popup thua ném lỗi nên bỏ hai bước sau — lỗi đã sửa.)
     */
    P._svEnd = function () {
        var sv = this.sv, list = this.mons, i;
        sv.pause = true;
        for (i = list.length - 1; i >= 0; i--) {
            var m = list[i];
            if (!m.hit || m.st === 'gone') continue;
            var sc = m.script; m.script = null;
            if (sc && sc.exit) sc.exit();
            m.st = 'move'; m.sp = RUSH_SPEED; m.req = null;
        }
        this.over = true; this.overSent = false;
        sv.ends.push(SV_END);
        this._emit('over', { score: this.score, survival: true });
    };
    P._svTickEnd = function (dt) {
        var ends = this.sv.ends;
        for (var i = 0; i < ends.length; i++) {
            ends[i] -= dt;
            if (ends[i] > 0) continue;
            ends.splice(i--, 1);
            var win = this.sv.members > 0;
            this.overSent = true;
            this._emit('gameover', { survival: true, win: win, level: this.sv.level });
            this._stopRoutines();
            this._clearObjs();
            var list = this.mons.slice();
            for (var k = list.length - 1; k >= 0; k--) if (list[k].hit && list[k].st !== 'gone') this.remove(list[k], 'clear');
        }
    };
    /**
     * Chọn ô tắt khi hồi sinh (count ô còn bật): mỗi lượt idx = Random.Range(0, 4), gặp ô đã tắt thì dò tới. Gốc chỉ quay
     * về 0 khi idx > 4 nên dò tới idx 4 là IndexOutOfRange, hồi sinh hụt — LỖI GỐC, clone sửa (anh 09/10): quay vòng ở 4.
     */
    P._reviveSlots = function (count, L) {
        var en = [], n = 0, off, done = 0, idx, i;
        for (i = 0; i < L; i++) { en.push(!!this.members[i]); if (en[i]) n++; }
        off = Math.max(0, n - count);
        while (done < off) {
            idx = R.randInt(this.rng, 0, L);
            while (!en[idx]) { idx++; if (idx >= L) idx = 0; }
            en[idx] = false;
            done++;
        }
        return en;
    };
    /**
     * SurvivalLogicSystem.Revive(n): thanh gem sang chế độ 1 (lớp vẽ), cờ đã hồi sinh, numOfMyTeamMembers = n, đếm quái 0,
     * hết quái chờ sinh, LÙI một đợt, hết chờ, rồi chọn ô tắt (_reviveSlots); dựng lại các ô bật, OnStartGame (sự kiện 9).
     */
    P._svRevive = function (count) {
        var sv = this.sv, L = SV_SLOTS, i;
        this.revived = true;
        sv.members = count;
        this.onScreen = 0;
        sv.left = 0; sv.wave--; sv.wait = 0;
        var en = this._reviveSlots(count, L);
        var slots = [];
        for (i = 0; i < L; i++) {
            if (!this.members[i]) continue;
            if (en[i]) slots.push(i); else this.members[i].on = false;
        }
        this.over = false; this.overSent = false; sv.ends = [];
        for (i = 0; i < slots.length; i++) {
            var mb = this.members[slots[i]];
            mb.alive = true; mb.on = true; mb.block = 0; mb.blockKind = ''; mb.immune = 0; mb.sts = {}; mb.x = mb.hx; mb.y = mb.hy;
            this._emit('memberRevive', { i: slots[i] });
        }
        this.bag = slots.slice();
        this._svStart();
        this._emit('revive', { n: slots.length });
        return true;
    };
    P._svUpdate = function (dt) {
        this._svProcess(dt);
        this._updateMembers(dt);
        this._updateRoutines(dt);
        this._updateMonsters(dt);
        this._updateDanger(dt);
        if (this.sv.ends.length) this._svTickEnd(dt);
    };

    // ---------------------------------------------------------------- thua, hồi sinh
    P._gameOver = function () {
        if (this.over) return;
        this.over = true; this.overT = T_OVER; this.overSent = false;
        this.timers = [];
        this._stopRoutines();
        this._clearObjs();
        if (this.danger) { this.danger = false; this._emit('danger', { on: false }); }
        this.dangerT = -1;
        var list = this.mons.slice();
        for (var i = 0; i < list.length; i++) {
            var m = list[i];
            if (m.st === 'jump' || m.st === 'catch' || m.st === 'fly' || m.st === 'gone') continue;
            this._clearEffects(m);
            var sc = m.script; m.script = null;
            if (sc && sc.exit) sc.exit();
            m.st = 'flee'; m.hit = false;
        }
        this._emit('over', { score: this.score });
    };
    P.canRevive = function () { return this.over && !this.revived; };
    /**
     * GameoverRevivePopupManager.Revive + GameLogicSystem.Revive: count = số thành viên hồi ((N+1)/2 hoặc N); ô tắt chọn
     * như _reviveSlots (enabledSlot[i] = ô có quái, tắt số quái - count ô).
     */
    P.revive = function (count) {
        if (this.sv) return this.over && this.overSent && !this.revived ? this._svRevive(count) : false;
        if (!this.canRevive()) return false;
        var L = 4, i, en = this._reviveSlots(count, L);
        var slots = [];
        for (i = 0; i < L; i++) {
            if (!this.members[i]) continue;
            if (en[i]) slots.push(i); else this.members[i].on = false;
        }
        this.onScreen = 0;   // GameLogicSystem.Revive chỉ đặt monsterOnScreenCount = 0, không gỡ quái còn sót
        this._clearObjs();
        this.over = false; this.overSent = false; this.revived = true;
        for (i = 0; i < slots.length; i++) {
            var mb = this.members[slots[i]];
            mb.alive = true; mb.block = 0; mb.blockKind = ''; mb.immune = 0; mb.sts = {}; mb.x = mb.hx; mb.y = mb.hy;
            this._emit('memberRevive', { i: slots[i] });
        }
        this.bag = slots.slice();   // CreateMyPokemonCmd tạo lại theo thứ tự ô
        // waveIndex − 1, turnIndex = −1, curWaveData = waveList[0]: chạy lại W0T0 rồi về wave đang dở
        this.wave = Math.max(0, this.wave - 1); this.curWave = MHData.levels[0]; this.turn = -1; this.loops = 0;
        this._initNextTurn();
        this._startSkills();
        this._emit('revive', { n: slots.length });
        return true;
    };

    // ---------------------------------------------------------------- vòng chính
    P.update = function (dt) {
        if (!(dt > 0)) return;
        if (dt > 0.1) dt = 0.1;     // khung giật (nạp ảnh, về từ nền) không cho quái nhảy cóc
        this.time += dt;
        this.clock += dt;
        this._tickTimers(dt, true);
        if (this.sv) { this._svUpdate(dt); return; }
        if (this.over) {
            this._updateMonsters(dt);
            if (!this.overSent) {
                this.overT -= dt;
                if (this.overT <= 0) {
                    this.overSent = true;
                    // lambda OnGameover gốc: Dispatch popup thua + RemovePokemon trong cùng khung
                    this._clearAll();
                    this._emit('gameover', { score: this.score, canRevive: !this.revived });
                }
            }
            return;
        }
        if (this.spawning) this._spawner(dt);
        this._updateMembers(dt);
        this._updateRoutines(dt);
        this._updateMonsters(dt);
        if (!this.over) this._updateDanger(dt);
    };
    P.results = function () {
        var c = {}, k;
        for (k in this.caught) c[k] = this.caught[k];
        return { zone: this.zone, score: this.score, caught: c, gems: this.gems, bonus: this.gemBonus };
    };

    return {
        GROUND_UP: GROUND_UP, MEMBER_UP: MEMBER_UP, MEMBER_X: MEMBER_X, DANGER_UP: DANGER_UP,
        /** Độ dài từng pha bắt bóng (giây): lớp vẽ tính co giãn / lắc / bay theo m.t còn lại của pha. */
        T: { ball: T_BALL, close: T_CLOSE, 'catch': T_CATCH, fly: T_FLY, escape: T_ESCAPE, scaleup: T_SCALEUP },
        create: function (o) { return new Battle(o); },
        /** Đọc / đặt bộ đếm gem tĩnh (test). */
        gemDelay: function (v) { if (v !== undefined) gemDelay = v; return gemDelay; },
        /** GameTools.gemEarnedIngame (tĩnh): thanh gem chế độ 1 hiện "+" + số này. */
        gemEarned: function (v) { if (v !== undefined) gemEarned = v; return gemEarned; }
    };
})();
