// FILE: src/jsGames/MonsterHunter/MHSkills.js
/**
 * MHSkills — skill đội và item trong trận (ISkillRoutine + SkillXX / ItemSkillX bản gốc), không đụng cocos.
 *
 * MHBattle gọi make(tênScript, battle, member) khi thành viên tung skill (bị động: lúc vào trận) và item(k, battle)
 * khi dùng item; nhận routine {update(dt) -> false khi xong, stop(), onCaught(m)?, onBlocked()?}.
 *   v   = SkillConfig nội suy theo cấp (member.values)
 *   ldd = LevelDesignData.skillDatas[id] = MHData.skill[id]: d thời lượng, t mốc giờ, v hằng số (tốc độ, bán kính...)
 * Mét, gốc giữa màn, y lên. "Gần nhất" tính từ thành viên tung skill; ứng viên là MỌI quái trong nhóm wild.
 *
 * Hình + tiếng đúng mốc giờ của SkillXX gốc, theo prefab gốc: r.e(i) = LevelDesignData.skillDatas[id].effects[i]
 * (MHFxSkill, tools/mh_fx.py) nên một script dùng chung nhiều quái tự đúng prefab từng quái. Lớp vẽ (MHSkillFx) nhận:
 *   battle.fx('ab', {fx, m | null, key})   AddBehitEffect ở hình quái m (null = chính thành viên); key = giữ để 'abStop'
 *   battle.fx('spawn', {fx, x, y, z})      ObjectPool.Spawn thẳng ở (x, y) m, z thế giới gốc
 *   battle.fx('btn', {fx | null})          TurnOnSkillBtnClickedEffect ở nút skill (null = SkillBtnClickedEffect)
 *   battle.fx('sfx', {clip})               SoundManager.PlaySFX
 *   đạn / tia / vùng: battle.addObj/removeObj, o.fx = prefab (null = vô hình), o.ux/o.uy = transform.up lúc sinh,
 *       o.z = z thế giới gốc; o.x/o.y (tia: o.ax/o.ay -> o.bx/o.by) đọc mỗi khung.
 *   hiệu ứng khống chế: battle.status(m, kind, dur, {fx: {on, end, y, obj, mode}}) — vẻ gắn vào quái ở (0, y, -1),
 *       hết thì Recycle + AddBehitEffect(end); obj = đạn thành vẻ (bong bóng bọc quái, luồng gió dính theo quái).
 *   'skillEnd' {i}: OnExit tắt vòng sáng sau lưng thành viên (bật ở 'skillUse').
 *
 * Soát skill 12/10 (sổ tay "Bay rieng" / "Loi goc da sua"): routine chạy đủ len + tail như SetSkillDuration gốc (không
 * dừng sớm khi hết đạn); halfWidth của script gốc = bán kính quái m.r (knot trói, kẹp bong bóng); bong bóng Skill7_8 tan
 * khi qua mép trên màn. Kim Poiseedle (Skill13_15 xuyên): gốc dùng CHUNG một sổ va chạm cho mọi đạn của routine nên từ
 * kim thứ hai trở đi mỗi khung chạm lại tính lượt chạm mới (60 khung/s: xoá cả hàng ký hiệu mỗi lần xuyên) — clone giữ
 * sổ riêng từng kim: một lượt xuyên một lần trúng, đúng mô tả "damaged by {1}HP".
 *
 * Khác gốc theo yêu cầu anh 12/10 ("sửa cho khớp chữ": hành vi theo đúng mô tả MONS_<id>_SKILLDESC người chơi đọc):
 *   Skill7_8   {2} = số quái bị chậm mỗi lượt phun (ô "Target" bảng chỉ số): GetTargets({2}), tối đa {2} con / lượt
 *   Skill16    luồng gió xuyên: đẩy lùi MỌI quái trên đường (gốc chỉ con đầu tiên), tan khi ra khỏi mép trên màn
 *   Skill20    bỏ choáng vô hình 0,7 s mọi con trúng sét (mô tả chỉ có {3}% tê liệt)
 *   Skill21_22 bỏ chậm ẩn 60% 0,8 s khi lá chém trúng
 *   Skill30    thưởng đúng {0}% số gem nhận trong trận (gốc: 1 gem mỗi round(100/{0}) lần bắt quái mang gem)
 *   Skill38_39 lao trúng {1} con KHÁC nhau (gốc: chọn "gần nhất trừ con vừa chọn" -> đánh lại con cũ / về sớm khi quái sát
 *              nhau), chỉ nhắm con ăn được đòn
 *   Skill40    chỉ nổ quái "around it": hộp nổ SelfExplodeEffect (8,5 x 16,66 m) đặt tâm ở Meteorin (gốc: giữa màn, cả màn)
 *   Skill86    "instant-defeat": hạ hẳn mọi mạng, bắt chắc như hạ thường (gốc chỉ xoá hàng hiện tại)
 *   GetTargets (MHBattle.targets) đúng q con (gốc: trùng khoảng cách thì nhiều hơn)
 */
var MHSkills = (function () {
    var EXT = 0, OVR = 1, IND = 2, CULL = 4;
    // z thế giới gốc: TransformComponent thành viên (MemberPrefab) -1,6, hình quái thành viên (PokemonPrefab) cao hơn 0,23 m;
    // container quái hoang -m.z / 10 (MHBattle: m.z = 10..52 ~ -1..-5,2)
    var ZM = -1.6, CHAR_DY = 0.23;
    function zo(m) { return -(m.z || 10) / 10; }

    function count(P, D) { return P > 0 ? Math.floor(D / P + 1e-6) + 1 : 1; }
    function norm(x, y) { var l = Math.sqrt(x * x + y * y); return l > 1e-9 ? [x / l, y / l] : [0, 1]; }
    function seg2(px, py, ax, ay, bx, by) {
        var vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, t = 0;
        if (L > 0) t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L));
        var x = ax + vx * t - px, y = ay + vy * t - py;
        return x * x + y * y;
    }
    /** Bézier bậc hai p0 -> p1 -> p2 trong T giây (CurveProjectileData); hết đường thì then(o). */
    function bezier(o, x0, y0, x1, y1, x2, y2, T, then) {
        var age = 0;
        o.x = x0; o.y = y0;
        o.move = function (dt) {
            age += dt;
            var k = Math.min(1, age / T), u = 1 - k;
            o.x = u * u * x0 + 2 * u * k * x1 + k * k * x2;
            o.y = u * u * y0 + 2 * u * k * y1 + k * k * y2;
            if (k >= 1) { o.move = null; then(o); }
        };
    }

    // ---------------------------------------------------------------- routine (ISkillRoutine)
    var routineSeq = 0;
    function Routine(b, mb, ldd, v) {
        this.uid = ++routineSeq;     // khoá hiệu ứng kéo dài theo routine (bật lúc tung, tắt ở onStop)
        this.b = b; this.mb = mb; this.ldd = ldd || { d: 0, t: [], v: [] }; this.v = v || [];
        this.t = 0; this.len = this.ldd.d || 0; this.tail = 0; this.cbs = []; this.objs = [];
        // ISkillRoutine..ctor: skillDuration = max(duration, mọi timerEvent) — 77 / 79 có mốc 0,2 script không dùng
        var te = this.ldd.t || [];
        for (var k = 0; k < te.length; k++) if (te[k] > this.len) this.len = te[k];
        this.busy = false; this.dead = false; this.passive = false;
        // effects gốc của quái tung (LevelDesignData.skillDatas[id].effects); hl = vòng sáng sau lưng đang bật
        this.efx = (mb && typeof MHFxSkill !== 'undefined' && MHFxSkill.skill[mb.id]) || [];
        this.hl = false;
    }
    var RP = Routine.prototype;
    /** AddCallbackMethod: fn chạy ở khung có t <= key < t + dt; độ dài routine kéo tới mốc cuối. */
    RP.at = function (t, fn) {
        this.cbs.push({ t: t, fn: fn, done: false });
        if (t > this.len) this.len = t;
    };
    RP.update = function (dt) {
        if (this.dead) return false;
        var t1 = this.t + dt, due = [], i;
        for (i = this.cbs.length - 1; i >= 0; i--) {          // cùng khung: chạy ngược thứ tự đăng ký
            var c = this.cbs[i];
            if (!c.done && c.t < t1) { c.done = true; due.push(c); }
        }
        this.t = t1;
        for (i = 0; i < due.length && !this.dead; i++) due[i].fn.call(this);
        if (!this.dead && this.tick) this.tick(dt);
        if (!this.dead) this._objs(dt);
        if (this.dead) return false;
        if (this.passive || this.busy || this.t < this.len) return true;
        for (i = 0; i < this.cbs.length; i++) if (!this.cbs[i].done) return true;
        // SetSkillDuration(... + tail): routine chạy ĐỦ len + tail dù đạn đã hết (vòng sáng sau lưng tắt ở OnExit) —
        // bản trước dừng ngay khi hết đạn: vòng sáng Lilfire / Crystamew / Eagy... tắt sớm vài giây (lỗi clone, đã sửa)
        if (this.t <= this.len + this.tail) return true;
        this.stop();
        return false;
    };
    /** OnExit: RemoveAllProjectile (đạn còn bay bị Recycle), tắt vòng sáng sau lưng, dọn riêng của script. */
    RP.stop = function () {
        if (this.dead) return;
        this.dead = true;
        while (this.objs.length) this.kill(this.objs[this.objs.length - 1]);
        this.hlOff();
        if (this.onStop) this.onStop();
    };
    RP.fx = function (name, o) {
        o = o || {};
        o.id = this.mb ? this.mb.id : -1; o.slot = this.mb ? this.mb.slot : -1;
        return this.b.fx(name, o);
    };
    /** Tên prefab effects[i] của quái tung (chuỗi = tên prefab sẵn). */
    RP.e = function (i) { return typeof i === 'string' ? i : (this.efx[i] || null); };
    /** AddBehitEffect(m | chính mình, effects[i]); key: giữ hiệu ứng để tắt bằng abStop (Recycle lúc OnExit...). */
    RP.ab = function (i, m, key) { return this.fx('ab', { fx: this.e(i), m: m || null, key: key || null }); };
    RP.abStop = function (key) { return this.fx('abStop', { key: key }); };
    /** ObjectPool.Spawn(effects[i]) ở (x, y) m, z thế giới gốc. */
    RP.spawn = function (i, x, y, z) { return this.fx('spawn', { fx: this.e(i), x: x, y: y, z: z }); };
    RP.sfx = function (clip) { return this.fx('sfx', { clip: clip }); };
    /** TurnOnSkillBtnClickedEffect(effects[i]) ở nút skill. */
    RP.btn = function (i) { return this.fx('btn', { fx: this.e(i) }); };
    /** TurnOffMonsterbackHighlight (OnExit; Skill13_15 tắt sớm). */
    RP.hlOff = function () {
        if (!this.hl) return;
        this.hl = false;
        this.b._emit('skillEnd', { i: this.mb.slot });
    };
    RP.targets = function (q) { return this.b.targets(this.mb.x, this.mb.y, q); };
    RP.closest = function (except) { return this.b.closest(this.mb.x, this.mb.y, except); };
    /**
     * Đối tượng: kind, x, y, r; bay thẳng theo vx/vy hoặc move(dt); life giây; cap = tia (ax, ay -> bx, by);
     * cull = bay quá mép màn 4 m thì huỷ. Va chạm vòng tròn (tia: hình con nhộng) với quái nhóm wild:
     * hit(m) lúc bắt đầu chạm (trả true = huỷ đối tượng), stay(m, dt) mỗi khung còn chạm, leave(m) lúc rời.
     */
    RP.add = function (o) {
        o.id = this.mb ? this.mb.id : -1; o.age = 0; o.inside = {};
        if (o.vx === undefined) { o.vx = 0; o.vy = 0; }
        this.objs.push(o);
        this.b.addObj(o);
        return o;
    };
    RP.kill = function (o) {
        var k = this.objs.indexOf(o);
        if (k < 0) return;
        this.objs.splice(k, 1);
        this.b.removeObj(o);
    };
    RP.touch = function (o, m) {
        var rr = o.r + m.cr;      // ColliderManager: vòng va chạm quái (Challenge = bán kính x 0,5)
        if (o.cap) return seg2(m.x, m.y, o.ax, o.ay, o.bx, o.by) <= rr * rr;
        return (m.x - o.x) * (m.x - o.x) + (m.y - o.y) * (m.y - o.y) <= rr * rr;
    };
    /**
     * Đạn bay thẳng tới điểm (tx, ty) đã chụp lúc bắn, không đuổi theo (ProjectileManager: transform.up = hướng bay,
     * không xoay lại). ex: thêm trường (fx, z, cull...) trước khi lớp vẽ dựng hình.
     */
    RP.shoot = function (kind, x, y, tx, ty, sp, r, hit, ex) {
        var d = norm(tx - x, ty - y);
        var o = { kind: kind, x: x, y: y, r: r, vx: d[0] * sp, vy: d[1] * sp, ux: d[0], uy: d[1],
                  ang: Math.atan2(d[1], d[0]), cull: true, hit: hit };
        if (ex) for (var k in ex) o[k] = ex[k];
        return this.add(o);
    };
    RP._objs = function (dt) {
        var b = this.b, list = this.objs.slice(), i, k;
        for (i = 0; i < list.length; i++) {
            var o = list[i];
            if (this.objs.indexOf(o) < 0) continue;
            o.age += dt;
            if (o.move) o.move(dt); else { o.x += o.vx * dt; o.y += o.vy * dt; }
            if (this.objs.indexOf(o) < 0) continue;
            if ((o.life !== undefined && o.age >= o.life) ||
                (o.cull && (o.x < -b.hx - CULL || o.x > b.hx + CULL || o.y > b.hy + CULL || o.y < -b.hy - CULL))) {
                this.kill(o);
                continue;
            }
            if (!o.hit && !o.stay && !o.leave) continue;
            var ws = b.wild();
            for (k = 0; k < ws.length; k++) {
                var m = ws[k], on = this.touch(o, m), was = !!o.inside[m.uid];
                if (on && !was) {
                    o.inside[m.uid] = 1;
                    if (o.hit && o.hit(m) === true) { this.kill(o); break; }
                } else if (on) {
                    if (o.stay) o.stay(m, dt);
                } else if (was) {
                    delete o.inside[m.uid];
                    if (o.leave) o.leave(m);
                }
                if (this.dead || this.objs.indexOf(o) < 0) break;
            }
        }
    };

    // ---------------------------------------------------------------- dùng chung
    /**
     * TideTargetBonusEffect(effects [knot, untie], values null): nút trói ở chân quái (0, -halfWidth, -1).
     * halfWidth = TransformComponent.halfWidth = bán kính quái (m.r, boss x 1,1), KHÔNG phải m.hw (lề sinh theo thanh máu).
     */
    function tieList(r, list, t, on, end) {
        for (var k = 0; k < list.length; k++) {
            r.b.status(list[k], 'tie', t, { mode: IND, fx: { on: r.e(on), end: r.e(end), y: -list[k].r } });
        }
    }
    function onScreen(b) { return b.wild().filter(function (m) { return b.inView(m); }); }
    /**
     * Sleep(ExtendExisted, values [0], [effects[1] = 2D_StatusSleep_01_Loop]) lên quái trong màn; range = chỉ trong bán kính
     * quanh người tung (tâm - tâm, không cộng bán kính quái). Ext: con đang ngủ chỉ ngủ thêm, không thêm vẻ.
     */
    function sleepAll(r, t, range) {
        var b = r.b, mb = r.mb, ws = onScreen(b);
        for (var k = 0; k < ws.length; k++) {
            var m = ws[k];
            if (range !== undefined && (m.x - mb.x) * (m.x - mb.x) + (m.y - mb.y) * (m.y - mb.y) > range * range) continue;
            b.status(m, 'sleep', t, { mode: EXT, fx: { on: r.e(1) } });
        }
    }
    /**
     * Skill83_84 / Skill85: sfx_item_freezer + iceBreak ở người tung (AddBehitEffect(self)), rồi mỗi mục tiêu iceBreak +
     * StunBonusEffect độc lập với effects [iceEffect, iceBreak] (vẻ 'ice': cục băng trên quái, tan thì iceBreak lần nữa).
     */
    function freeze(r, list, t) {
        r.sfx('sfx_item_freezer');
        r.ab(1);
        for (var k = 0; k < list.length; k++) r.b.status(list[k], 'stun', t, { mode: IND, look: 'ice' });
        r.b.addSpawnDelay(0.7 * t);
    }
    /**
     * Skill4 / Skill6: mỗi phát AddBehitEffect(self, effects[2]) + đạn effects[0] vào con gần nhất (không đuổi), con đầu tiên
     * ăn sát thương thì SFX_FireHit_01 + effects[1] ở chỗ đạn (z quái - 1), đạn Recycle; từ chối (ngoài màn) thì xuyên qua.
     * Trượt thì bay mãi tới hết routine (RemoveAllProjectile). clip = tiếng mỗi phát (Skill4 skill_hit_burned, Skill6
     * skill_flamethrow). Monster 67 (Crystamew xanh) chạy đúng Skill4: prefab nước, tiếng lửa.
     */
    function shooter(r, dmg, P, D, first, rad, sp, kind, clip) {
        var b = r.b, mb = r.mb;
        r.tail = 5;
        for (var i = 0; i < count(P, D); i++) r.at(first + i * P, function () {
            r.ab(2);
            var m = r.closest();
            var o = r.shoot(kind, mb.x, mb.y, m ? m.x : mb.x, m ? m.y : mb.y + 1, sp, rad, function (t) {
                if (b.damage(t, dmg, 'fire') <= 0) return false;
                r.sfx('SFX_FireHit_01');
                r.spawn(1, o.x, o.y, zo(t) - 1);
                return true;
            }, { fx: r.e(0), z: ZM, cull: false });
            r.sfx(clip);
        });
    }
    /**
     * Skill28 / Skill29: nhịp i x P + 0,05: SFX_Buff_01, AddBehitEffect(self, SleepPowder_spread), SleepPowerFallingEffect
     * giữa màn (0, 0, z thành viên + 1: sau mọi quái); + 0,7: ru ngủ cả màn.
     */
    function powder(r, P, t, D, repel) {
        var b = r.b, ts = r.ldd.t[0] || 0.7;
        for (var i = 0; i < count(P, D); i++) (function (b0) {
            r.at(b0 + 0.05, function () {
                r.sfx('SFX_Buff_01');
                r.ab(2);
                r.spawn(0, 0, 0, ZM + 1);
            });
            r.at(b0 + ts, function () {
                if (repel) b.addSpawnDelay(repel);
                sleepAll(r, t);
                b.addSpawnDelay(0.5 * t);
            });
        })(i * P);
    }
    /**
     * Luồng gió Skill12_17_18 (Skill16 xuyên, xem dưới): chạm con đầu tiên (kể cả ngoài màn) thì PushBack(pushS) với effects [chính luồng
     * gió, null, effects[2]]: luồng gió dính theo quái suốt lúc bị đẩy, hết thì Recycle + gustDisappear ở quái. Quái đang
     * đứng hình kháng PushBack: gốc bỏ luồng gió lặp mãi tại chỗ chạm (lỗi gốc, đã sửa: tan luôn kèm gustDisappear).
     * Trượt thì bay tới hết routine.
     */
    function gust(r, kind, tx, ty, sp, rad, pushS, dist, z) {
        var b = r.b, mb = r.mb;
        var o = r.shoot(kind, mb.x, mb.y, tx, ty, sp, rad, function (m) {
            if (!b.status(m, 'push', pushS, { dist: dist, mode: IND, fx: { obj: o, mode: 'glue', end: r.e(2) } })) r.ab(2, m);
            return true;
        }, { fx: r.e(1), z: z, cull: false });
        return o;
    }

    // ---------------------------------------------------------------- skill đội
    var S = {};
    /**
     * Budlemon/Flowermon: mỗi nhịp tree_tuluc ở mình (cả khi không có mục tiêu), trói n con gần nhất (knot ở chân, hết
     * trói Untide), đẩy lùi lượt sinh 0,33 x thời gian trói. v = [P, n, tieS, D]
     */
    S.Skill1_2 = function (r) {
        var v = r.v, P = v[0], n = v[1], tie = v[2], D = v[3], b = r.b;
        for (var i = 0; i < count(P, D); i++) r.at(0.1 + i * P, function () {
            r.ab(2);
            tieList(r, r.targets(n), tie, 0, 1);
            b.addSpawnDelay(0.33 * tie);
        });
    };
    /**
     * Lightamon: trói cả nhóm + SolarBeam_tuluc (vị trí logic - 1 z), 1,8 s sau tia nắng (sau lưng mình 0,1 z) nhắm con gần
     * nhất (dài 40, bán kính 0,75; hình 28 m, bề ngang 0 -> 1,5 trong 0,33 x 1,2 s, 0,6-0,9 s co còn 0,1), 0,396 s sau
     * quét trúng một lần (SolarBeamBehitEffect), 1,2 s thì Recycle. v = [P, tieS, dmg, D]
     */
    S.Skill3 = function (r) {
        var v = r.v, P = v[0], tie = v[1], dmg = v[2], D = v[3], b = r.b, mb = r.mb;
        var life = r.ldd.v[0] || 1.2, delay = r.ldd.t[0] || 1.8;
        for (var i = 0; i < count(P, D); i++) (function (b0) {
            var beam = null;
            r.at(b0, function () {
                tieList(r, b.wild(), tie, 0, 4);
                b.addSpawnDelay(Math.min(0.8, 0.5 * tie));
                r.spawn(3, mb.x, mb.y, ZM - 1);
            });
            r.at(b0 + delay, function () {
                var m = r.closest(), d = m ? norm(m.x - mb.x, m.y - mb.y) : [0, 1];
                r.sfx('skill_concentrate');
                beam = r.add({ kind: 'solarBeam', fx: r.e(1), z: ZM + 0.1, ux: d[0], uy: d[1], grow: life * 0.33,
                               x: mb.x, y: mb.y, r: 0.75, cap: true, ax: mb.x, ay: mb.y,
                               bx: mb.x + d[0] * 40, by: mb.y + d[1] * 40, ang: Math.atan2(d[1], d[0]) });
                r.sfx('skill_beam');
            });
            r.at(b0 + delay + life * 0.33, function () {
                if (!beam) return;
                var ws = b.wild();
                for (var k = 0; k < ws.length; k++) if (r.touch(beam, ws[k]) && b.damage(ws[k], dmg, 'solar')) r.ab(2, ws[k]);
            });
            r.at(b0 + delay + life, function () { if (beam) r.kill(beam); beam = null; });
        })(0.1 + i * P);
    };
    /** Lilfire / Crystamew đỏ, xanh: v = [dmg, P, D] (66/67: [d, 0, 0] = một phát). */
    S.Skill4 = function (r) {
        shooter(r, r.v[0], r.v[1], r.v[2], r.ldd.t[0] || 0.2, r.ldd.v[1] || 0.4, r.ldd.v[2] || 11, 'fireball', 'skill_hit_burned');
    };
    /**
     * Candlire...: vùng cảnh báo (nhấp nháy, vẽ 0,92 x bán kính) ở chỗ con gần nhất sẽ tới sau 0,5 s, FireBall_tuluc ở mình,
     * thiên thạch (z -7) từ góc trên phải lao tới; qua mốc đó thì MeteorGroundExplode ở điểm đích, nổ trúng cả vùng,
     * skill_boom. v = [P, dmg, radius, D]
     */
    S.Skill5 = function (r) {
        var v = r.v, P = v[0], dmg = v[1], rad = v[2], D = v[3], b = r.b, sp = r.ldd.v[0] || 20;
        r.tail = 5;
        for (var i = 0; i < count(P, D); i++) r.at((r.ldd.t[0] || 0.1) + i * P, function () {
            var m = r.closest(), ex = 0, ey = 0;
            if (m) { var s = b.speedOf(m); ex = m.x + m.dx * s * 0.5; ey = m.y + m.dy * s * 0.5; }
            var warn = r.add({ kind: 'warnZone', fx: r.e(3), z: ZM, x: ex, y: ey, r: rad });
            r.ab(2);
            var sx = b.hx + 5, sy = b.hy + 5, d = norm(ex - sx, ey - sy);
            var met = r.add({ kind: 'meteor', fx: r.e(0), z: -7, x: sx, y: sy, r: 0.5, vx: d[0] * sp, vy: d[1] * sp,
                              ux: d[0], uy: d[1], ang: Math.atan2(d[1], d[0]) });
            r.sfx('skill_hit_burned');
            met.move = function (dt) {
                met.x += met.vx * dt; met.y += met.vy * dt;
                if (met.y >= ey) return;
                r.spawn(1, ex, ey, ZM);
                var ws = b.wild();
                for (var k = 0; k < ws.length; k++) {
                    var w = ws[k], rr = rad + w.cr;
                    if ((w.x - ex) * (w.x - ex) + (w.y - ey) * (w.y - ey) <= rr * rr) b.damage(w, dmg, 'fire');
                }
                r.kill(met); r.kill(warn);
                r.sfx('skill_boom');
            };
        });
    };
    /** Dragolire: như Skill4, nhanh hơn, tiếng skill_flamethrow. v = [P, dmg, D] */
    S.Skill6 = function (r) {
        shooter(r, r.v[1], r.v[0], r.v[2], r.ldd.t[0] || 0.3, r.ldd.v[0] || 0.5, r.ldd.v[1] || 21, 'fireball6', 'skill_flamethrow');
    };
    /**
     * Bubblin/Waterin: mỗi nhịp BackgroundBubbles ở mình + skill_bubble, bong bóng lượn tới cột của mục tiêu rồi bay lên; con
     * đầu tiên chạm bị bọc chậm (bong bóng thành vẻ: trôi về tâm quái + phình 2 x halfWidth + 0,8 trong 0,5 s, hết thì
     * bubbleBreakEffect). Hết đường cong thì bay thẳng lên, tâm qua mép trên màn (extendedUpperRight.y) là Destroy — bản
     * trước bay thêm 4 m ngoài màn, bọc cả quái chưa vào màn (lỗi clone, đã sửa). v = [P, n, q, %, slowS, D]
     * q = {2} "slow down {2} monsters" (ô "Target" bảng chỉ số; gốc không đọc — khác gốc theo yêu cầu anh 12/10): nhắm
     * GetTargets(q), mỗi lượt phun chậm tối đa q con KHÁC nhau (đủ thì bong bóng bay tiếp). Dữ liệu hiện mọi dòng n = q.
     */
    S.Skill7_8 = function (r) {
        var v = r.v, P = v[0], n = v[1], pct = v[3], dur = v[4], D = v[5], b = r.b, mb = r.mb;
        var q = v[2] > 0 ? Math.floor(v[2] + 1e-6) : n;
        var sp = r.ldd.v[0] || 5, rad = r.ldd.v[1] || 0.5, h = r.ldd.v[2] || 5;
        r.tail = 2 * b.hy / sp + 2;
        function bubble(ax, spray) {
            var o = r.add({ kind: 'bubble', fx: r.e(1), z: ZM - 1, x: mb.x, y: mb.y, r: rad, hit: function (m) {
                if (!spray.got[m.uid]) {
                    if (spray.n >= q) return false;
                    spray.got[m.uid] = 1; spray.n++;
                }
                b.status(m, 'bubble', dur, { mode: OVR, prop: pct, fx: { obj: o, mode: 'bubble', end: r.e(2) } });
                return true;
            } });
            bezier(o, mb.x, mb.y, ax, mb.y, ax, mb.y + h, (h / sp) * (1.1 + b.rng() * 0.6), function () {
                o.move = function (dt) {
                    o.y += sp * dt;
                    if (o.y > b.hy) r.kill(o);
                };
            });
        }
        for (var i = 0; i < count(P, D); i++) r.at(0.1 + i * P, function () {
            r.ab(0);
            r.sfx('skill_bubble');
            var ts = r.targets(q), spray = { n: 0, got: {} }, k;
            for (k = 0; k < n; k++) {
                if (k >= ts.length) { bubble(b._width(b.rng(), 2), spray); continue; }
                // nhắm chỗ mục tiêu sẽ tới sau 1 s, kẹp trong màn theo halfWidth (m.r)
                var m = ts[k], ax = m.x + m.dx * b.speedOf(m);
                bubble(Math.max(-b.hx + m.r, Math.min(b.hx - m.r, ax)), spray);
            }
            b.addSpawnDelay(1.5);
        });
    };
    /**
     * Cataclin/Blastdragin: waterBeam_tuluc ở mình lúc tung, 0,8 s sau cột nước đứng (NewWaterBeam9, không ngắm, hình không
     * theo bề ngang: 52 trông như 9) + skill_beam; vào cột là chậm (waterSlowEffectWrapper bám quái) + mỗi hitInterval
     * Dealdam (trúng thì waterBehit) và SFX_WaterMagic_01 (cả khi từ chối); ra là hết chậm. v = [dmg, hitInterval, %, beamS]
     */
    S.Skill9_52 = function (r) {
        var v = r.v, dmg = v[0], every = v[1], pct = v[2], dur = v[3], b = r.b, mb = r.mb;
        var w = r.ldd.v[0] || 3.6, t0 = r.ldd.t[0] || 0.8, lastDelay = -1e9;
        r.len = Math.max(r.len, t0 + dur + 0.6);
        r.ab(0);
        function pulse(m) {
            if (b.damage(m, dmg, 'water') > 0) r.ab(2, m);
            r.sfx('SFX_WaterMagic_01');
        }
        r.at(t0, function () {
            var acc = {};
            r.add({ kind: 'waterBeam', fx: r.e(1), z: ZM + 0.1, ux: 0, uy: 1,
                    x: mb.x, y: mb.y, r: w / 2, cap: true, ax: mb.x, ay: mb.y, bx: mb.x, by: mb.y + 60, life: 0.3 + dur,
                    hit: function (m) {
                        b.status(m, 'slow', dur, { mode: OVR, prop: pct, fx: { on: r.e(3) } });
                        pulse(m);
                        acc[m.uid] = 0;
                        if (b.time - lastDelay >= 1.5) { lastDelay = b.time; b.addSpawnDelay(1); }
                    },
                    stay: function (m, dt) {
                        acc[m.uid] = (acc[m.uid] || 0) + dt;
                        if (acc[m.uid] >= every) { acc[m.uid] -= every; pulse(m); }
                    },
                    leave: function (m) { delete acc[m.uid]; b.endStatus(m, 'slow'); } });
            r.sfx('skill_beam');
        });
    };
    /**
     * Greepellar: sfx_tie0, sợi tơ (sau lưng 0,1 z) dài dần 0,4 s tới chỗ con gần nhất sẽ tới (không có quái: thẳng lên mép
     * trên), 0,4 s sau Recycle tơ và trói con đó dù nó ở đâu (KnotEffectWrapper #692, UntideEffect10). v = [P, tieS, D]
     */
    S.Skill10 = function (r) {
        var v = r.v, P = v[0], tie = v[1], D = v[2], b = r.b, mb = r.mb, travel = r.ldd.v[0] || 0.4;
        b.addSpawnDelay(0.75);
        for (var i = 0; i < count(P, D); i++) (function (b0) {
            var tgt = null, str = null;
            r.at(b0, function () {
                r.sfx('sfx_tie0');
                tgt = r.closest();
                var tx = mb.x, ty = b.hy;
                if (tgt) { var s = b.speedOf(tgt); tx = tgt.x + tgt.dx * s * 0.2; ty = tgt.y + tgt.dy * s * 0.2; }
                var d = norm(tx - mb.x, ty - mb.y);
                str = r.add({ kind: 'string', fx: r.e(2), z: ZM + 0.1, ux: d[0], uy: d[1], x: mb.x, y: mb.y, tx: tx, ty: ty,
                              grow: travel });
            });
            r.at(b0 + travel, function () {
                if (str) r.kill(str);
                str = null;
                if (tgt) tieList(r, [tgt], tie, 0, 1);
            });
        })(0.1 + i * P);
    };
    /**
     * Browellar/Shelle: hoá đá, miễn mọi đòn trong v0 giây (SetSkillDuration): hardeningEffect giữ ở mình tới OnExit (cắt
     * ngang), SFX_Buff_03 lúc tung và mỗi lần chặn một đòn (sự kiện 2005).
     */
    S.Skill11_14 = function (r) {
        var t = r.v[0] || 0, b = r.b, mb = r.mb, key = 'harden' + r.uid;
        r.len = t;
        b.memberImmune(mb.slot, t);
        r.ab(0, null, key);
        r.sfx('SFX_Buff_03');
        r.onBlocked = function () { r.sfx('SFX_Buff_03'); };
        r.onStop = function () {
            r.abStop(key);
            if (r.t < t) b.memberImmune(mb.slot, 0);
        };
    };
    /**
     * Magidustar/Galebird/Hurricana: mỗi nhịp SFX_WindMagic_03, luồng gió bay thẳng vào từng mục tiêu (+ luồng dư hướng
     * (x, mép trên) với x = (minX + 2) + (W - 4) x U(0,2; 0,8)), gustConcentrate ở mình; con đầu tiên chạm bị đẩy lùi.
     * v = [P, n, dist, D]
     */
    S.Skill12_17_18 = function (r) {
        var v = r.v, P = v[0], n = v[1], dist = v[2], D = v[3], b = r.b, mb = r.mb;
        var pushS = r.ldd.v[0] || 1, rad = r.ldd.v[1] || 0.5, sp = r.ldd.v[2] || 9;
        r.tail = 6;
        for (var i = 0; i < count(P, D); i++) r.at(0.1 + i * P, function () {
            var ts = r.targets(n), tot = Math.max(n, ts.length);
            r.sfx('SFX_WindMagic_03');
            for (var k = 0; k < tot; k++) {
                if (k < ts.length) gust(r, 'gust', ts[k].x, ts[k].y, sp, rad, pushS, dist, ZM - 0.1);
                else {
                    var x = (-b.hx + 2) + (2 * b.hx - 4) * (0.2 + 0.6 * b.rng());
                    gust(r, 'gust', mb.x + x, mb.y + b.hy, sp, rad, pushS, dist, ZM - 0.1);
                }
            }
            r.ab(0);
            b.addSpawnDelay(0.5);
        });
    };
    /**
     * Lileedle/Poiseedle: mỗi phát skill_SpiderAttack + poisonConcentrate, kim độc vào con gần nhất; trúng thì SFX_Hit_09 +
     * poisonBehit ở chỗ kim, 13 mất kim, 15 xuyên. Vòng sáng sau lưng tắt sớm ở D/P x P + 0,3. v = [P, dmg, D]
     */
    S.Skill13_15 = function (r) {
        var v = r.v, P = v[0], dmg = v[1], D = v[2], b = r.b, mb = r.mb;
        var sp = r.ldd.v[0] || 16, pierce = !!r.ldd.v[1], rad = r.ldd.v[3] || 0.1;
        r.tail = 6;
        for (var i = 0; i < count(P, D); i++) r.at(0.1 + i * P, function () {
            r.sfx('skill_SpiderAttack');
            r.ab(2);
            var m = r.closest();
            var o = r.shoot('sting', mb.x, mb.y, m ? m.x : mb.x, m ? m.y : mb.y + 1, sp, rad, function (t) {
                if (b.damage(t, dmg, 'poison') <= 0) return false;
                r.sfx('SFX_Hit_09');
                r.spawn(1, o.x, o.y, ZM - 0.3);
                return !pierce;
            }, { fx: r.e(0), z: ZM - 0.3, cull: false });
        });
        r.at((count(P, D) - 1) * P + 0.3, function () { r.hlOff(); });
    };
    /**
     * Windball: SFX_WindMagic_03 + gustConcentrate, một luồng gió thẳng lên cột của mình. v = [P, dist, D]
     * Khác gốc theo yêu cầu anh 12/10 (khớp "push back any monster on the way"): gốc chạm con đầu tiên là luồng gió dính
     * theo nó (như Skill12_17_18); clone cho luồng gió XUYÊN: mỗi quái chạm (một lần / luồng) bị đẩy lùi dist m, mang một
     * bản luồng gió (cùng prefab, dính theo quái suốt lúc bị đẩy, hết thì gustDisappear); con đang đứng hình kháng đẩy chỉ
     * gustDisappear. Luồng gió tan khi ra hẳn khỏi mép trên màn (không đẩy quái chưa vào màn).
     */
    S.Skill16 = function (r) {
        var v = r.v, P = v[0], dist = v[1], D = v[2], b = r.b, mb = r.mb;
        var pushS = r.ldd.v[0] || 1, rad = r.ldd.v[1] || 0.7, sp = r.ldd.v[2] || 9, z = ZM - 0.5;
        r.tail = 6;
        function storm() {
            var o = r.shoot('gust16', mb.x, mb.y, mb.x, mb.y + 1, sp, rad, function (m) {
                if (m.freeze > 0) { r.ab(2, m); return false; }
                var g = r.add({ kind: 'gust16', fx: r.e(1), z: z, x: o.x, y: o.y, r: 0, ux: o.ux, uy: o.uy, ang: o.ang });
                if (!b.status(m, 'push', pushS, { dist: dist, mode: IND, fx: { obj: g, mode: 'glue', end: r.e(2) } })) {
                    r.ab(2, m);
                }
                r.kill(g);                 // vẻ đã chuyển cho quái (lớp vẽ nhận đạn làm vẻ), bỏ khỏi danh sách đạn
                return false;
            }, { fx: r.e(1), z: z, cull: false });
            o.move = function (dt) {
                o.x += o.vx * dt; o.y += o.vy * dt;
                if (o.y - o.r > b.hy) r.kill(o);
            };
        }
        for (var i = 0; i < count(P, D); i++) r.at((r.ldd.t[0] || 0.2) + i * P, function () {
            r.sfx('SFX_WindMagic_03');
            r.ab(0);
            storm();
        });
    };
    /**
     * Electera/Bimon: + 0,05 ElectricConcentrate + skill_electric; + 0,2 skill_electric + ElectricFieldWrapper giữa màn;
     * + 0,7 choáng n con gần nhất (StunEffect bám quái). v = [n, stunS, P, D]
     */
    S.Skill19 = function (r) {
        var v = r.v, n = v[0], stun = v[1], P = v[2], D = v[3], b = r.b;
        var tf = r.ldd.t[0] || 0.2, ts = r.ldd.t[1] || 0.7;
        for (var i = 0; i < count(P, D); i++) (function (b0) {
            r.at(b0 + 0.05, function () { r.ab(0); r.sfx('skill_electric'); });
            r.at(b0 + tf, function () { r.sfx('skill_electric'); r.spawn(2, 0, 0, ZM - 0.5); });
            r.at(b0 + ts, function () {
                var t = r.targets(n);
                for (var k = 0; k < t.length; k++) b.status(t[k], 'stun', stun, { mode: IND, fx: { on: r.e(1) } });
            });
        })(i * P);
    };
    /**
     * Voltaga/Bikamon: + 0,05 skill_electric + ElectricConcentrate20; + 0,3 skill_lightning, sét đánh n con (trúng thì
     * ThunderEffect ở quái), thiếu bao nhiêu phát trúng thì bấy nhiêu ThunderEffect trang trí
     * (x = (minX + 3) + (W - 6) x U(0,1; 0,9), y = y mình + U(4, 8)); + 0,9 mỗi con còn ký hiệu có chance% tê liệt (StunEffect).
     * Khác gốc theo yêu cầu anh 12/10 (khớp mô tả: chỉ "{3}% chance paralyze the monster"): gốc thêm choáng vô hình
     * behitDuration (LDD v0 = 0,7 s) cho MỌI con trúng sét — bỏ; gốc gieo tê liệt cho cả con được nhắm mà sét không đánh
     * (ngoài màn, vào màn đã tê) — clone chỉ gieo cho con bị sét đánh trúng.
     */
    S.Skill20 = function (r) {
        var v = r.v, P = v[0], n = v[1], dmg = Math.floor(v[2]), pct = v[3], stun = v[4], D = v[5], b = r.b, mb = r.mb;
        var t1 = r.ldd.t[0] || 0.3, t2 = r.ldd.t[1] || 0.9;
        for (var i = 0; i < count(P, D); i++) (function (b0) {
            var hit = [];
            r.at(b0 + 0.05, function () { r.sfx('skill_electric'); r.ab(0); });
            r.at(b0 + t1, function () {
                r.sfx('skill_lightning');
                var ts = r.targets(n), k;
                hit = [];
                for (k = 0; k < ts.length; k++) {
                    if (!b.damage(ts[k], dmg, 'electric')) continue;
                    hit.push(ts[k]);
                    r.ab(1, ts[k]);
                }
                for (k = hit.length; k < n; k++) r.spawn(1, (-b.hx + 3) + (2 * b.hx - 6) * (0.1 + 0.8 * b.rng()), mb.y + 4 + 4 * b.rng(), ZM);
            });
            r.at(b0 + t2, function () {
                for (var k = 0; k < hit.length; k++) {
                    var m = hit[k];
                    if (m.hit && m.syms.length && b.rng() * 100 < pct) b.status(m, 'stun', stun, { mode: IND, fx: { on: r.e(2) } });
                }
            });
        })(i * P);
    };
    /**
     * Bushmon/Treemon: hào quang lá (AddBehitEffect(self), giữ tới D rồi cắt), vòng sát thương vô hình tâm ở hào quang (hình
     * quái mình); quái lọt vào ăn sát thương -> SFX_DarkHit_01 + leaf_behit. v = [radius, dmg, D]
     * Khác gốc theo yêu cầu anh 12/10 (mô tả không có chậm): gốc thêm SlowBonusEffect ẩn 60% 0,8 s mỗi lần chém trúng — bỏ.
     */
    S.Skill21_22 = function (r) {
        var v = r.v, rad = v[0], dmg = v[1], D = v[2], b = r.b, mb = r.mb, key = 'leaf' + r.uid;
        r.len = Math.max(r.len, D);
        r.ab(0, null, key);
        r.add({ kind: 'leafShield', fx: null, x: mb.x, y: mb.y + CHAR_DY, r: rad, life: D, hit: function (m) {
            if (!b.damage(m, dmg, 'leaf')) return;
            r.sfx('SFX_DarkHit_01');
            r.ab(1, m);
        } });
        r.at(D, function () { r.abStop(key); });
        r.onStop = function () { r.abStop(key); };
    };
    /** Notera: SFX_Song_02 + 2D_Sing_01 ở mình, 0,1 s sau ru ngủ quái trong màn trong bán kính v0. v = [range, sleepS] */
    S.Skill23 = function (r) {
        r.sfx('SFX_Song_02');
        r.ab(0);
        r.at(0.1, function () { sleepAll(r, r.v[1], r.v[0]); });
    };
    /** Songmera: như Skill23, 0,3 s sau ru ngủ mọi quái trong màn. v = [sleepS] */
    S.Skill24 = function (r) {
        r.sfx('SFX_Song_02');
        r.ab(0);
        r.at(0.3, function () { sleepAll(r, r.v[0]); });
    };
    /**
     * Blehbat/Scarfang (bị động): đủ v2 lần bắt khi hết hồi chiêu thì DarkEnergy_tuluc ở mình + 2D_DarkHit_01 ở nút skill,
     * 1 s sau DarkEnergy_tuluc lần hai + skill_projectile + v0 quả DarkEnergyBall; trúng thì 2D_DarkHit_01 ở quái.
     * v = [balls, dmg, threshold]
     */
    S.Skill25_26 = function (r) {
        var v = r.v, nb = v[0], dmg = v[1], thr = v[2], b = r.b, mb = r.mb, cnt = 0, fireAt = -1;
        var sp = r.ldd.v[0] || 10, rad = r.ldd.v[1] || 0.4, delay = r.ldd.t[0] || 1;
        r.passive = true; r.len = 0;
        r.onCaught = function () {
            if (mb.cd > 0) return;
            if (++cnt < thr) return;
            cnt = 0; mb.cd = mb.cdMax; fireAt = r.t + delay;
            r.ab(3);
            r.btn(0);
        };
        /**
         * CurveProjectileData(start = người bắn, mid = (x đích, y người bắn), end = đích, T = max(1, y đích - y bắn) / tốc
         * độ): p = t / T KHÔNG kẹp — qua đích quả cầu vẫn đi tiếp (lên nhanh dần, x trôi ngược về phía người bắn), Recycle
         * khi vòng ra hẳn khỏi màn. o.ex / o.ey = điểm đích.
         */
        function ball(tx, ty) {
            var o = r.add({ kind: 'darkBall', fx: r.e(1), z: ZM - 0.23, x: mb.x, y: mb.y, r: rad, ex: tx, ey: ty,
                            hit: function (m) {
                                if (b.damage(m, dmg, 'dark') <= 0) return false;
                                r.ab(2, m);
                                return true;
                            } });
            var x0 = mb.x, y0 = mb.y, T = Math.max(1, ty - y0) / sp, age = 0;
            o.move = function (dt) {
                age += dt;
                var k = age / T, u = 1 - k;
                o.x = u * u * x0 + 2 * u * k * tx + k * k * tx;
                o.y = u * u * y0 + 2 * u * k * y0 + k * k * ty;
                if (o.y - o.r > b.hy || o.y + o.r < -b.hy || o.x + o.r < -b.hx || o.x - o.r > b.hx) r.kill(o);
            };
        }
        /**
         * OnUpdate hết fireProjCountdown: concentrateEffect lần hai rồi AddDarkEnergyBallProjectile: skill_projectile;
         * GetTargets(n), đích thấp hơn (hoặc ngang) người bắn thì y = y bắn + 1; không có quái: n điểm ngẫu nhiên
         * (GetScreenWidthProportion(r, bán kính), GetScreenUpperHeightProportion(r, 0, 0)); thiếu quái: thêm bản sao
         * vị trí ngẫu nhiên, rút trên danh sách đang dài ra (Random.Range(0, số hiện có)).
         */
        r.tick = function () {
            if (fireAt < 0 || r.t < fireAt) return;
            fireAt = -1;
            r.ab(3);
            r.sfx('skill_projectile');
            var ts = r.targets(nb), pos = [], k;
            for (k = 0; k < ts.length; k++) pos.push([ts[k].x, ts[k].y <= mb.y ? mb.y + 1 : ts[k].y]);
            if (!pos.length) for (k = 0; k < nb; k++) pos.push([b._width(b.rng(), rad), b._upper(b.rng(), 0, 0)]);
            else for (k = pos.length; k < nb; k++) pos.push(pos[MHRules.randInt(b.rng, 0, k)]);
            for (k = 0; k < nb; k++) ball(pos[k][0], pos[k][1]);
        };
    };
    /**
     * Oniona: đẩy lùi lượt sinh kế tiếp v0 giây; bonusChanceBtnEffect ở nút skill, activateEffect ở mình lúc 0, 0,6, 1,2...
     * khi còn dưới v0, SFX_Buff_03; routine dài v0 + 0,2 (vòng sáng sau lưng).
     */
    S.Skill27 = function (r) {
        var rep = r.v[0] || 0;
        r.b.addSpawnDelay(rep);
        r.btn(0);
        r.ab(1);
        r.sfx('SFX_Buff_03');
        for (var k = 1; k * 0.6 < rep - 1e-6; k++) r.at(k * 0.6, function () { r.ab(1); });
        r.len = Math.max(r.len, rep + 0.2);
    };
    /** Onionu: phấn ngủ cả màn mỗi nhịp, đẩy lùi lượt sinh 0,5 x sleepS. v = [P, sleepS, D] */
    S.Skill28 = function (r) { powder(r, r.v[0], r.v[1], r.v[2], 0); };
    /** Oniony: như Skill28, mỗi nhịp đẩy lùi thêm repelS. v = [P, sleepS, repelS, D] */
    S.Skill29 = function (r) { powder(r, r.v[0], r.v[1], r.v[3], r.v[2]); };
    /**
     * Crystamew (bị động): "Give {0}% bonus gems received" — mỗi gem nhận trong trận (quái mang gem, túi gem BossSkill30) góp
     * v0% vào quỹ, đủ 1 gem thì thưởng phần nguyên (dư giữ lại): sfx_drop_gem + sfx_skill_ready, gemEarnedIngame + k (KHÔNG
     * phải gemBonusIngame), AddGemIncrement(gemPos, k gem, 4 viên, toả 0,5) với gemPos = chỗ Crystamew lúc vào trận, cộng hồ
     * sơ, SkillBtnClickedEffect ở nút skill của nó. Gem thưởng không tính làm gốc. Không dùng effects nào của mình.
     * Khác gốc theo yêu cầu anh 12/10 (khớp % hiện ở mô tả + ô "Gem from battle +{0}%"): gốc 1 gem mỗi round(100/v0) lần
     * bắt quái mang gem (v0 = 40: 1 / 3 = 33%; cấp giữa 16 / 22 / 28 / 34: 17 / 20 / 25 / 33%) và bỏ qua gem boss.
     */
    S.Skill30 = function (r) {
        var pct = r.v[0] || 0, acc = 0, b = r.b, gx = r.mb.x, gy = r.mb.y, slot = r.mb.slot;
        r.passive = true;
        r.onGems = function (n) {
            acc += n * pct;                                 // đơn vị: phần trăm gem (cộng số nguyên, không trôi float)
            var k = Math.floor((acc + 1e-6) / 100);
            if (k < 1) return;
            acc -= k * 100;
            b.addGems(k, { x: gx, y: gy, fly: 4, range: 0.5, slot: slot, bonus: true });
        };
    };
    /**
     * Rockin/Moutin/Tigius/Megazus/Beazus: tự lao vào con gần nhất (tốc độ 16, hình không xoay), chạm con nào đánh con đó;
     * trúng: SFX_PunchAttack_01 + 2D_PunchAttack_01 ở quái, khựng 0,5 s, hình lắc +50° / -50° / 0 (71-73 kèm choáng có
     * StunEffect); hết lượt hoặc hết quái thì đi về, tới nơi hình trượt về chỗ cũ 0,3 s. Miễn đòn tới khi về chỗ.
     * Lúc tung không có quái: lao tới giữa màn rồi về (như gốc). v = [dmg, n, stunS]
     * Khác gốc theo yêu cầu anh 12/10 (khớp "dealing {0} damage(s) on {1} monster(s)"): gốc chọn kế tiếp "gần nhất trừ con
     * vừa chọn" nên ít quái thì đánh lại con cũ (ăn 2 x {0}), quái sát nhau thì thân còn đè con cũ -> tới chỗ là về sớm;
     * chạm quái ngoài màn (từ chối đòn) vẫn trừ lượt. Clone: mỗi con trúng MỘT lần, kế tiếp = con gần nhất CHƯA bị đấm và
     * ăn được đòn (trong màn); chạm mà không ăn đòn không tính lượt; tới chỗ mà mục tiêu đã đi thì nhắm lại.
     */
    S.Skill38_39 = function (r) {
        var v = r.v, dmg = v[0], left = v[1], stun = v[2] || 0, b = r.b, mb = r.mb;
        var sp = r.ldd.v[0] || 16, pauseT = r.ldd.v[1] || 0.5;
        var tgt = null, done = {}, tx = 0, ty = 0, chk = 0, pause = 0, age = 0, home = false;
        r.busy = true;
        b.memberImmune(mb.slot, 1e6);
        function fresh(m) { return m.hit && m.st !== 'gone' && m.syms.length > 0 && !done[m.uid] && b.inView(m); }
        /** Con gần nhất chưa bị lượt lao này đấm, ăn được đòn; chụp chỗ nó lúc chọn (không đuổi theo). */
        function pick() {
            var ws = b.wild(), best = null, bd = 0;
            for (var k = 0; k < ws.length; k++) {
                var m = ws[k], d = (m.x - mb.x) * (m.x - mb.x) + (m.y - mb.y) * (m.y - mb.y);
                if (fresh(m) && (!best || d < bd)) { best = m; bd = d; }
            }
            tgt = best;
            if (best) { tx = best.x; ty = best.y; }
            return best;
        }
        function goHome() {
            home = true; tgt = null; tx = mb.hx; ty = mb.hy;
            r.kill(body);                                  // thân thôi va chạm trên đường về
        }
        /** Đấm m: ăn đòn mới tính một lượt. Trả true = hết lượt / hết quái (đi về). */
        function strike(m) {
            if (home || done[m.uid] || !b.damage(m, dmg, 'punch')) return false;
            done[m.uid] = 1;
            r.sfx('SFX_PunchAttack_01');
            r.ab(0, m);
            pause = pauseT;
            r.fx('wiggle', {});
            if (stun > 0) b.status(m, 'stun', stun, { mode: IND, fx: { on: r.e(1) } });
            if (--left > 0 && pick()) return false;
            goHome();
            return true;
        }
        var body = r.add({ kind: 'charge', fx: null, x: mb.x, y: mb.y, r: mb.body, hit: strike });
        body.move = function () { body.x = mb.x; body.y = mb.y; };
        r.tick = function (dt) {
            age += dt;
            if (pause > 0) { pause -= dt; return; }
            if (!home && age > 8) goHome();                // lưới an toàn (16 m/s x 8 s), không phải luật chơi
            if (!home && (!tgt || !fresh(tgt))) {
                chk -= dt;
                if (chk <= 0) { chk = 0.2; pick(); }
            }
            var dx = tx - mb.x, dy = ty - mb.y;
            if (dx * dx + dy * dy <= 0.25) {
                if (!home) {
                    var rr = mb.body + (tgt ? tgt.cr : 0);
                    if (tgt && fresh(tgt) && (tgt.x - mb.x) * (tgt.x - mb.x) + (tgt.y - mb.y) * (tgt.y - mb.y) <= rr * rr) {
                        strike(tgt);                       // chạm sẵn từ lúc chưa ăn được đòn (ngoài màn): đấm luôn
                    } else if (tgt && fresh(tgt)) { tx = tgt.x; ty = tgt.y; }
                    else if (!pick()) goHome();
                    return;
                }
                // về tới nơi: DOLocalMove hình về chỗ cũ 0,3 s, vị trí logic về ngay
                r.fx('home', { x: mb.x, y: mb.y });
                r.busy = false;
                r.stop();
                return;
            }
            var d = norm(dx, dy);
            mb.x += d[0] * sp * dt; mb.y += d[1] * sp * dt;
        };
        r.onStop = function () { mb.x = mb.hx; mb.y = mb.hy; b.memberImmune(mb.slot, 0); };
    };
    /**
     * Meteorin: SelfExplode_tuluc ở mình; 1 s sau SFX_EarthMagic_02 + SelfExplodeEffect (z mình + 0,2) nổ; 2,1 s thì chính
     * nó gục (tính như mất một thành viên). v = [dmg]
     * Khác gốc theo yêu cầu anh 12/10 (khớp "on all monster around it"): gốc đặt vụ nổ GIỮA MÀN (0, 0) và trúng MỌI quái
     * trong màn. Mô tả không cho bán kính nên lấy đúng cỡ vụ nổ gốc: SelfExplodeEffect phát quả nổ đều trong hộp (shape Box)
     * 850 x 1666 px = 8,5 x 16,66 m (100 px = 1 m) — gốc dựng hộp này cho phủ cả màn. Clone đặt vụ nổ ở CHÍNH Meteorin
     * (vị trí logic) và chỉ trúng quái trong màn có vòng va chạm (m.cr) chạm hộp đó: hình nổ trùng đúng vùng trúng.
     */
    var EXPLODE_HX = 4.25, EXPLODE_HY = 8.33;
    S.Skill40 = function (r) {
        var dmg = r.v[0], b = r.b, mb = r.mb;
        r.ab(0);
        r.at(r.ldd.t[0] || 1, function () {
            var cx = mb.x, cy = mb.y;
            r.sfx('SFX_EarthMagic_02');
            r.spawn(1, cx, cy, ZM + 0.2);
            var ws = onScreen(b);
            for (var k = 0; k < ws.length; k++) {
                var m = ws[k], ex = Math.max(0, Math.abs(m.x - cx) - EXPLODE_HX), ey = Math.max(0, Math.abs(m.y - cy) - EXPLODE_HY);
                // Dealdam skillType 0: quái trúng không có behit (behit lửa chỉ ở chính nó lúc gục - memberDie 'explode')
                if (ex * ex + ey * ey <= m.cr * m.cr) b.damage(m, dmg, '');
            }
        });
        r.at(r.ldd.t[1] || 2.1, function () { b.killMember(mb.slot, 'explode'); });
    };
    /** Mazikep: SFX_WaterMagic_01 + nhảy tại chỗ (DOLocalJump lực 3 m, 4 nhịp, 2 s), 2 s sau 2D_Recovery_01. LDD v = [lực, nhịp, giây] */
    S.Skill51 = function (r) {
        var L = r.ldd.v;
        r.sfx('SFX_WaterMagic_01');
        r.fx('hop', { power: L[0] || 3, hops: L[1] || 4, dur: L[2] || 2 });
        r.at(r.ldd.t[0] || 2, function () { r.ab(0); });
    };
    /**
     * Eagy...Melaglide: 0,1 s SFX_WindMagic_03 + gustConcentrate ở mình, một quả gió (windProjectileEffect) vào con gần nhất;
     * chạm con đầu tiên: SFX_WindMagic_02 (cả khi từ chối), trúng thì gustDisappear + đẩy lùi (không vẻ). v = [dmg, dist]
     * 78 (Melagon) có effects gốc [waterProjEffect, gustConcentrate, ...]: quả nước lặp mãi ở chỗ tung, đạn là gustConcentrate
     * tắt sau 0,8 s rồi bay vô hình (lỗi dữ liệu gốc, đã sửa theo cùng họ 77 / 79).
     */
    S.Skill74_77 = function (r) {
        var v = r.v, dmg = v[0], dist = v[1], b = r.b, mb = r.mb;
        var pushS = r.ldd.v[0] || 1, rad = r.ldd.v[1] || 0.7, sp = r.ldd.v[2] || 12;
        var conc = r.e(0), proj = r.e(1);
        if (conc === 'waterProjEffect') { conc = 'gustConcentrate'; proj = 'windProjectileEffect'; }
        r.tail = 6;
        r.at(0.1, function () {
            b.addSpawnDelay(0.3);
            r.sfx('SFX_WindMagic_03');
            r.ab(conc);
            var m = r.closest();
            r.shoot('windBall', mb.x, mb.y, m ? m.x : mb.x, m ? m.y : mb.y + 1, sp, rad, function (t) {
                r.sfx('SFX_WindMagic_02');
                if (b.damage(t, dmg, 'wind')) {
                    r.ab(2, t);
                    b.status(t, 'push', pushS, { dist: dist, mode: IND });
                }
                return true;
            }, { fx: proj, z: ZM - 0.1, cull: false });
        });
    };
    /**
     * Swaron/Swamuzz/Swaleon: mỗi nhịp tree_tuluc ở mình, trói n con (knot ở chân, hết trói Untide); hết trói thì cả nhóm đó
     * ăn sát thương (behit thường) + skill_melee1 mỗi con trúng. v = [P, n, tieS, dmg, D]
     */
    S.Skill80_81_82 = function (r) {
        var v = r.v, P = v[0], n = v[1], tie = v[2], dmg = v[3], D = v[4], b = r.b;
        for (var i = 0; i < count(P, D); i++) (function (b0) {
            var ts = [];
            r.at(b0, function () {
                r.ab(2);
                ts = r.targets(n);
                tieList(r, ts, tie, 0, 1);
                b.addSpawnDelay(0.33 * tie);
            });
            r.at(b0 + tie, function () {
                for (var k = 0; k < ts.length; k++) if (b.damage(ts[k], dmg, 'melee')) r.sfx('skill_melee1');
            });
        })(0.1 + i * P);
    };
    /** Blite/Bliton: đóng băng n con gần nhất. v = [n, freezeS] */
    S.Skill83_84 = function (r) { freeze(r, r.targets(r.v[0]), r.v[1]); };
    /** Blitenite: đóng băng cả nhóm. v = [freezeS] */
    S.Skill85 = function (r) { freeze(r, r.b.wild(), r.v[0]); };
    /**
     * Flasire: mỗi 2 s choáng vô hình cả nhóm 1 s + chuỗi tia tối (DarkEnergy_tuluc sau lưng, cầu đầu ở (-0,55; +1,52), từ
     * cầu trước tới từng quái theo thứ tự túi: 2D_DarkHit_01, tia, cầu mới), skill_lightning; 1 s sau gỡ chuỗi, mỗi con còn
     * trong nhóm: skill_lightning + 2D_DarkHit_01, con trong màn bị HẠ HẲN (MHBattle.capture: xoá mọi mạng, vào bóng là bắt
     * chắc -> gem / điểm như hạ thường, cả boss). v = [D]
     * Khác gốc theo yêu cầu anh 12/10 (khớp "instant-defeat any foe"): gốc Dealdam(số ký hiệu hàng hiện tại) = chỉ xoá hàng
     * đang hiện, quái nhiều mạng thoát bóng ra hàng mới.
     */
    S.Skill86 = function (r) {
        var D = r.v[0], b = r.b, mb = r.mb, n = Math.floor(D / 2 + 1e-6) + 1, keys = [];
        for (var i = 0; i < n; i++) (function (b0) {
            var ws = [], key = 'chain' + r.uid + '_' + b0;
            r.at(b0, function () {
                ws = b.wild();
                for (var k = 0; k < ws.length; k++) b.status(ws[k], 'stun', 1, { mode: IND, look: 'none' });
                keys.push(key);
                r.fx('chain', { key: key, list: ws.slice(), x: mb.x, y: mb.y, z: ZM,
                                fx: [r.e(0), r.e(1), r.e(2), r.e(3)] });
                r.sfx('skill_lightning');
            });
            r.at(b0 + 1, function () {
                r.fx('chainOff', { key: key });
                for (var k = 0; k < ws.length; k++) {
                    var m = ws[k];
                    if (!m.hit || m.st === 'gone') continue;
                    r.sfx('skill_lightning');
                    r.ab(2, m);
                    if (b.inView(m)) b.capture(m, 'dark');      // Dealdam: quái ngoài màn không ăn đòn
                }
            });
        })(2 * i);
        r.onStop = function () { for (var k = 0; k < keys.length; k++) r.fx('chainOff', { key: keys[k] }); };
    };

    // ---------------------------------------------------------------- item (không có người tung, nhắm cả nhóm wild)
    var ITEM = {};
    /** Hiệu ứng cả màn của item (effects[0] ở (0, 0, -10)); meteor / storm bị Recycle khi routine hết (OnExit). */
    function itemFx(r, k, stopAtEnd) {
        r.fx('item', { k: k, on: true, key: r.uid });
        if (stopAtEnd) r.onStop = function () { r.fx('item', { k: k, on: false, key: r.uid }); };
    }
    /**
     * Meteor "Burn": meteorEffectWrapper cả màn tới hết routine (2,5 s); choáng cả nhóm 2 s (StunBonusEffect không effect:
     * không vẻ), 1,1 s sau bắt chắc mọi con đang có (cả boss, cả con chưa vào màn) - Dealdam skillType 2 = behit lửa.
     */
    ITEM.ItemSkill0 = function (r) {
        var b = r.b, ws = b.wild();
        itemFx(r, 0, true);
        for (var k = 0; k < ws.length; k++) b.status(ws[k], 'stun', 2, { mode: IND, look: 'none' });
        b.addSpawnDelay(r.ldd.d || 2.5);
        r.at(r.ldd.t[0] || 1.1, function () {
            var all = b.wild();
            for (var j = 0; j < all.length; j++) b.capture(all[j], 'fire');
        });
    };
    /** Storm "Push back": stormEffectWrapper tới hết routine (1,6 s); thổi cả nhóm lùi 14 m trong 1,2 s rồi choáng 0,5 s. */
    ITEM.ItemSkill1 = function (r) {
        var b = r.b, ws = b.wild(), dist = r.ldd.v[0] || 14, T = r.ldd.v[1] || 1.2;
        itemFx(r, 1, true);
        for (var k = 0; k < ws.length; k++) b.status(ws[k], 'push', T, { dist: dist, mode: OVR });
        b.addSpawnDelay((r.ldd.d || 1.6) + 5);
        r.at(r.ldd.t[0] || 1.2, function () {
            var all = b.wild();
            for (var j = 0; j < all.length; j++) b.status(all[j], 'stun', 0.5, { mode: IND, look: 'none' });
        });
    };
    /**
     * Freezer: snowStormEffect (tự gỡ khi tàn), mỗi con iceBreak + đóng băng 10 s (cục băng, tan thì iceBreak);
     * lượt sinh lùi 10 s.
     */
    ITEM.ItemSkill2 = function (r) {
        var b = r.b, t = r.ldd.v[0] || 10, ws = b.wild();
        itemFx(r, 2, false);
        for (var k = 0; k < ws.length; k++) b.status(ws[k], 'stun', t, { mode: IND, look: 'ice' });
        b.addSpawnDelay(r.ldd.d || 10);
    };

    return {
        Routine: Routine,
        scripts: Object.keys(S),
        make: function (name, b, mb) {
            var f = S[name];
            if (!f) return null;
            var r = new Routine(b, mb, MHData.skill[mb.id], mb.values);
            r.passive = !!mb.passive;
            // ActiveSkillRoutine..ctor: vòng sáng sau lưng bật (lớp vẽ, sự kiện 'skillUse'); bị động ghi đè rỗng
            r.hl = !r.passive;
            f(r);
            return r;
        },
        item: function (k, b) {
            var ldd = MHData.item[k], f = ldd && ITEM[ldd.s];
            if (!f) return null;
            var r = new Routine(b, null, ldd, ldd.v);
            f(r);
            return r;
        }
    };
})();
