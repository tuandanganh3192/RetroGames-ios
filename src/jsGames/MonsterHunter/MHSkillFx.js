// FILE: src/jsGames/MonsterHunter/MHSkillFx.js
/**
 * MHSkillFx — hình skill đội trong trận Safari theo prefab GỐC (MHParticle + MHFxData), nhận sự kiện của MHSkills
 * (phát đúng mốc giờ SkillXX gốc, tên prefab = LevelDesignData.skillDatas[id].effects[i]). Một bộ cho mỗi lớp trận:
 *   var fx = new MHSkillFx(L)    L = MHBattleLayer (world, stage, b, mviews, memberPos, memberView, btnFx)
 *   fx.onEvent(e) -> true = đã xử lý xong (lớp trận bỏ qua); fx.update(dt) mỗi khung (cả lúc có popup: hạt, DOTween
 *   và Update của MonoBehaviour gốc không dừng); fx.busy(ô) = hình thành viên đang do skill dời (lớp trận khỏi đặt).
 *
 * Quy ước gốc:
 *   AddBehitEffect   prefab ở vị trí HÌNH (character) - (0, 0, 1), không gắn theo. Thành viên: hình quái ở ô đội (vị trí
 *                    logic + 0,23 m, z -6,6) -> vẽ ở stage trên HUD; quái hoang: tâm container -> L.world.
 *   ObjectPool.Spawn đặt vị trí, xoay gốc về 0, giữ tỉ lệ prefab (tools/mh_fx.py đã bỏ xoay / vị trí gốc). Script đặt
 *                    localScale (tia, sợi tơ, vùng cảnh báo) là THAY tỉ lệ prefab -> setLocal chia lại cho tỉ lệ prefab.
 *   Đạn (ProjectileManager) transform.up = hướng bay lúc sinh, không xoay lại; Recycle là tắt ngay (vệt / hạt mất luôn).
 *   BonusEffect      vẻ effects[0] là con của container quái ở (0, y, -1): đi theo quái, không theo tỉ lệ hình; hết (cả
 *                    lúc vào bóng) thì Recycle + AddBehitEffect(effects kết thúc). Bong bóng (SlowBubble) / luồng gió
 *                    (PushBack) dùng chính đạn làm vẻ: bong bóng DOLocalMove về tâm + DOScale 2 x halfWidth + 0,8 trong
 *                    0,5 s; luồng gió giữ độ lệch lúc chạm, trượt theo quái.
 *   Vòng sáng sau lưng (monsterbackHighlight) bật lúc tung (tỉ lệ 0 -> 1 trong 0,3 s, OutQuad), OnExit tắt ngay.
 * Xếp lớp: một sorting layer, vật trong suốt theo độ sâu (z âm hơn = gần camera = vẽ trên): trong L.world cocos z =
 * -10 z (container quái hoang m.z = 10..52 ~ z -1..-5,2); nền z 0 phủ kín emitter xếp sau nó (bg 0). Đạn của đội sinh ở
 * z ~ -1,7 nên bay SAU phần lớn quái như gốc; thiên thạch z -7 trên mọi quái.
 */
var MHSkillFx = (function () {
    var PX = 100;
    var Z_CHAR = -6.6, CHAR_DY = 23;           // hình quái thành viên: z thế giới, cao hơn vị trí logic (px)
    var STAGE_Z = 21, BTN_Z = 25;              // stage: HUD 20, nút skill / hiệu ứng nút 25
    var TEAM_Z = 2000;                         // trong playgroundContainer: trên MemberPrefab (1000), dưới thanh HUD
    var Z_ROOT = -1.6;                         // gốc thành viên (MemberPrefab) z thế giới
    var TAG_WIGGLE = 7401, TAG_HL = 7402, TAG_SHAKE = 7403;

    function zc(z) { return Math.round(-10 * z); }
    function eo(t) { t = t < 0 ? 0 : (t > 1 ? 1 : t); return 1 - (1 - t) * (1 - t); }   // OutQuad (DOTween mặc định)
    function zoOf(m) { return -(m.z || 10) / 10; }
    function rootScale(name) {
        var d = typeof MHFxData !== 'undefined' && MHFxData[name], s = d && d[0] && d[0].s;
        return s || [1, 1, 1];
    }
    /** localScale do script đặt (thay tỉ lệ gốc prefab): MHParticle nhân tỉ lệ chạy với tỉ lệ prefab nên chia lại. */
    function setLocal(fx, name, sx, sy) {
        var s = rootScale(name);
        fx.setScale(sx / s[0], sy / s[1]);
    }
    function rot(t, a) { return cc.rotateTo(t, a).easing(cc.easeQuadraticActionOut()); }

    function SkillFx(L) {
        this.L = L;
        this.keep = {};       // key -> hiệu ứng AddBehitEffect giữ lại (khiên hoá đá, hào quang lá)
        this.objs = [];       // {o, fx, t, ...} đạn / tia / vùng
        this.sta = [];        // {m, sid, d, fx, mode, t, ...} vẻ BonusEffect
        this.chains = {};     // Skill86: key -> [hiệu ứng]
        this.moves = {};      // ô -> chuyển động hình thành viên {k: 'hop' | 'home', t, ...}
        this.att = [];        // 'attach' chờ hình quái (boss phát lúc make, trước sự kiện 'spawn' dựng hình)
        this.mst = {};        // 'ô:loại' -> vẻ ngủ / choáng của boss trên thành viên
    }
    var P = SkillFx.prototype;

    // ------------------------------------------------------------------ dựng prefab
    /** Prefab trong L.world ở (x, y) m, z thế giới gốc z; up = transform.up. */
    P.world = function (name, x, y, z, up) {
        if (!name || typeof MHParticle === 'undefined') return null;
        return MHParticle.play(name, this.L.world, x * PX, y * PX, { z: zc(z), zw: z, bg: 0, up: up || null });
    };
    /**
     * Prefab trước đội + dock nhưng dưới thanh HUD (SelfExplodeEffect sortingFudge -2: z boss - 2,2 ~ -7,4, trước hình
     * thành viên -6,6, sau thanh UL / UR -10 / -9): con của playgroundContainer z 2000.
     */
    P.team = function (name, x, y, z) {
        var L = this.L;
        if (!name || typeof MHParticle === 'undefined' || !L.pg) return null;
        var p = L.pg.convertToNodeSpace(L.stage.convertToWorldSpace(cc.p(x * PX, y * PX)));
        return MHParticle.play(name, L.pg, p.x, p.y, { z: TEAM_Z, zw: z, bg: 0 });
    };
    /** AddBehitEffect: m = quái hoang (tâm container) hoặc null = hình quái của thành viên ô slot (stage, trên HUD). */
    P.ab = function (name, m, slot) {
        if (!name) return null;
        if (m) return this.world(name, m.x, m.y, zoOf(m) - 1);
        var p = this.L.memberPos(slot);
        if (!p || typeof MHParticle === 'undefined') return null;
        return MHParticle.play(name, this.L.stage, p.x, p.y, { z: STAGE_Z, zw: Z_CHAR - 1, bg: 0 });
    };

    // ------------------------------------------------------------------ sự kiện
    P.onEvent = function (e) {
        switch (e.t) {
        case 'fx': return this._fx(e);
        case 'obj': return this._obj(e);
        case 'status': this._status(e); return false;      // lớp trận còn phát tiếng / cục băng
        case 'memberStatus': this._mst(e); return false;
        case 'skillUse': this._hl(e.i, true); return false; // lớp trận vẽ SkillBtnClickedEffect
        case 'skillEnd': this._hl(e.i, false); return true;
        case 'remove': this._drop(e.m); return false;
        }
        return false;
    };
    P._fx = function (e) {
        var fx, k;
        switch (e.name) {
        case 'ab':
            fx = this.ab(e.fx, e.m, e.slot);
            if (e.key && fx) this.keep[e.key] = fx;
            return true;
        case 'abStop':
            fx = this.keep[e.key];
            delete this.keep[e.key];
            if (fx) fx.stop();
            return true;
        case 'spawn':
            fx = e.layer === 'team' ? this.team(e.fx, e.x, e.y, e.z) : this.world(e.fx, e.x, e.y, e.z);
            if (e.key && fx) this.keep[e.key] = fx;
            return true;
        case 'attach':
            this.att.push(e);
            this._attach();
            return true;
        case 'shake':
            this.shake(e.slot, e.dur, e.str, e.vib);
            return true;
        case 'btn':
            this.L.btnFx(e.slot, e.fx);
            return true;
        case 'chain':
            this._chain(e);
            return true;
        case 'chainOff':
            var list = this.chains[e.key] || [];
            delete this.chains[e.key];
            for (k = 0; k < list.length; k++) if (list[k]) list[k].stop();
            return true;
        case 'hop':
            // DOLocalJump(chỗ cũ, lực, số nhịp, giây): mỗi nhịp lên OutQuad / xuống yoyo = parabol, cả Sequence ease OutQuad
            this.moves[e.slot] = { k: 'hop', t: 0, dur: e.dur, n: e.hops, h: e.power * PX };
            return true;
        case 'wiggle':
            this._wiggle(e.slot);
            return true;
        case 'home':
            // Skill38_39 về tới nơi: DOLocalMove hình về chỗ cũ 0,3 s (vị trí logic đã về ngay)
            this.moves[e.slot] = { k: 'home', t: 0, x: e.x, y: e.y };
            return true;
        }
        return false;
    };

    // ------------------------------------------------------------------ đạn / tia / vùng
    P._obj = function (e) {
        var o = e.o, k;
        if (o.fx === undefined) return false;
        if (e.on) {
            var rec = { o: o, fx: null, t: 0 };
            if (o.fx) {
                rec.fx = this.world(o.fx, o.x, o.y, o.z === undefined ? -1.6 : o.z, o.ux !== undefined ? [o.ux, o.uy] : null);
                if (rec.fx) this._objInit(rec);
            }
            this.objs.push(rec);
            return true;
        }
        for (k = 0; k < this.objs.length; k++) {
            if (this.objs[k].o !== o) continue;
            var r = this.objs.splice(k, 1)[0];
            if (r.fx) r.fx.stop();
            break;
        }
        return true;
    };
    P._objInit = function (rec) {
        var o = rec.o, fx = rec.fx;
        switch (o.kind) {
        case 'solarBeam': setLocal(fx, o.fx, 0, 1); break;       // localScale (0, 1, 1) rồi DOScaleX
        case 'string': setLocal(fx, o.fx, 1, 0); break;          // localScale (1, 0, 1) rồi DOScaleY(khoảng cách, 0,4 s)
        case 'warnZone':
            // localScale (2R, 2R, 1); WarningZoneEffect.Update: đếm từ 0 nên khung đầu đã tắt vùng, rồi đảo mỗi 0,18 s
            setLocal(fx, o.fx, 2 * o.r, 2 * o.r);
            rec.zone = fx.sprite('zone');
            rec.cd = 0.18; rec.zon = false;
            if (rec.zone) rec.zone.setVisible(false);
            break;
        }
        this._objSync(rec, 0);
    };
    P._objSync = function (rec, dt) {
        var o = rec.o, fx = rec.fx;
        if (!fx) return;
        rec.t += dt;
        fx.setPos(o.x * PX, o.y * PX);
        switch (o.kind) {
        case 'solarBeam':
            // DOScaleX 0 -> 1,5 trong 0,33 x LDD v0 chạy riêng; Sequence chờ 0,6 s rồi DOScaleX -> 0,1 trong 0,3 s
            var g = o.grow || 0.396, t = rec.t, sx;
            if (t < g) sx = 1.5 * eo(t / g);
            else if (t < 0.6) sx = 1.5;
            else sx = 1.5 + (0.1 - 1.5) * eo((t - 0.6) / 0.3);
            setLocal(fx, o.fx, sx, 1);
            break;
        case 'string':
            var dx = o.tx - o.x, dy = o.ty - o.y;
            setLocal(fx, o.fx, 1, Math.sqrt(dx * dx + dy * dy) * eo(rec.t / (o.grow || 0.4)));
            break;
        case 'warnZone':
            rec.cd -= dt;
            if (rec.cd < 0) {
                rec.cd = 0.18;
                rec.zon = !rec.zon;
                if (rec.zone) rec.zone.setVisible(rec.zon);
            }
            break;
        }
    };
    /** Đạn thành vẻ BonusEffect (isDelete không Recycle): lấy ra khỏi danh sách đạn, hiệu ứng chạy tiếp. */
    P._adopt = function (o) {
        for (var k = 0; k < this.objs.length; k++) if (this.objs[k].o === o) return this.objs.splice(k, 1)[0];
        return null;
    };

    // ------------------------------------------------------------------ vẻ BonusEffect
    P._status = function (e) {
        var d = e.fx, m = e.m, k;
        if (!d) return;
        if (e.on) {
            var rec = { m: m, sid: e.sid, d: d, fx: null, mode: '', t: 0 };
            if (d.obj) {
                var or = this._adopt(d.obj);
                if (or && or.fx) {
                    rec.fx = or.fx; rec.mode = d.mode || 'glue'; rec.name = d.obj.fx;
                    rec.ox = d.obj.x - m.x; rec.oy = d.obj.y - m.y;
                    // halfWidth gốc = TransformComponent.halfWidth = bán kính quái (m.r); m.hw (lề sinh theo thanh máu)
                    // làm bong bóng quái nhỏ nhiều mạng to gần gấp đôi (lỗi clone, đã sửa 12/10)
                    rec.S = 2 * (m.r || 0.5) + 0.8;
                }
            } else if (d.on) rec.fx = this.world(d.on, m.x, m.y + (d.y || 0), zoOf(m) - 1);
            this.sta.push(rec);
            this._staSync(rec, 0);
            return;
        }
        for (k = 0; k < this.sta.length; k++) {
            if (this.sta[k].sid !== e.sid) continue;
            var r = this.sta.splice(k, 1)[0];
            if (r.fx) r.fx.stop();
            break;
        }
        if (d.end) this.ab(d.end, m);
    };
    P._staSync = function (rec, dt) {
        var m = rec.m, fx = rec.fx;
        if (!fx) return;
        rec.t += dt;
        if (rec.mode === 'bubble') {
            var k = eo(rec.t / 0.5), s = 1 + (rec.S - 1) * k;
            fx.setPos((m.x + rec.ox * (1 - k)) * PX, (m.y + rec.oy * (1 - k)) * PX);
            setLocal(fx, rec.name, s, s);
        } else if (rec.mode === 'glue') fx.setPos((m.x + rec.ox) * PX, (m.y + rec.oy) * PX);
        else fx.setPos(m.x * PX, (m.y + (rec.d.y || 0)) * PX);
    };
    /** Quái bị gỡ khỏi trận khi còn vẻ (không qua bóng): bỏ vẻ, không hiệu ứng kết thúc. */
    P._drop = function (m) {
        for (var k = this.sta.length - 1; k >= 0; k--) {
            if (this.sta[k].m !== m) continue;
            if (this.sta[k].fx) this.sta[k].fx.stop();
            this.sta.splice(k, 1);
        }
    };

    // ------------------------------------------------------------------ Skill86: chuỗi tia tối
    /**
     * DarkEnergy_tuluc sau lưng (vị trí logic + 0,5 z), cầu đầu ở (-0,55; +1,52) z - 1; mỗi quái theo thứ tự túi:
     * 2D_DarkHit_01 ở quái, tia từ cầu trước (localScale (1, L, 1), up = hướng tới quái; tỉ lệ prefab (1; 2,5) bị đè),
     * cầu mới ở quái. Đứng yên tới khi gỡ.
     */
    P._chain = function (e) {
        var f = e.fx || [], list = [];
        list.push(this.world(f[3], e.x, e.y, e.z + 0.5));
        var lx = e.x - 0.55, ly = e.y + 1.52, lz = e.z - 1;
        list.push(this.world(f[1], lx, ly, lz));
        for (var k = 0; k < e.list.length; k++) {
            var m = e.list[k], dx = m.x - lx, dy = m.y - ly, L = Math.sqrt(dx * dx + dy * dy);
            this.ab(f[2], m);
            var ray = this.world(f[0], lx, ly, lz, L > 1e-6 ? [dx / L, dy / L] : null);
            if (ray) setLocal(ray, f[0], 1, L);
            list.push(ray);
            lx = m.x; ly = m.y; lz = zoOf(m) - 1;
            list.push(this.world(f[1], lx, ly, lz));
        }
        this.chains[e.key] = list;
    };

    // ------------------------------------------------------------------ boss: vẻ gắn hình quái, vẻ trên thành viên
    /**
     * ObjectPool.Spawn(prefab, cha = hình boss) (BossSkill30 túi gem): con của v.wrap (tỉ lệ boss, lắc, nảy, co vào bóng),
     * z -1 sau hình quái. Quái gỡ trước khi có hình thì bỏ.
     */
    P._attach = function () {
        for (var k = this.att.length - 1; k >= 0; k--) {
            var e = this.att[k], m = e.m;
            if (m.st === 'gone') { this.att.splice(k, 1); continue; }
            var v = this.L.views && this.L.views[m.uid];
            if (!v) continue;
            this.att.splice(k, 1);
            if (!e.fx || typeof MHParticle === 'undefined') continue;
            var fx = MHParticle.play(e.fx, v.wrap, 0, 0, { z: -1, zw: zoOf(m) + 0.1, bg: 0 });
            if (fx && e.key) this.keep[e.key] = fx;
        }
    };
    /**
     * Sleep / Stun BEOnMyTeam: vẻ là con của gốc thành viên (Spawn(prefab, cha) ở (x, y, z) cục bộ — ngủ (r, r, -0,1),
     * choáng (0, 0, 0)), sau hình quái và icon (z 5000), theo cú rung. Dính lại cùng loại: giữ vẻ đang chạy. Hết / gục:
     * Recycle + AddBehitEffect(end) ở hình quái (ngủ: SkillBtnRecoverEffect; choáng: không có).
     */
    P._mst = function (e) {
        var key = e.i + ':' + e.kind, fx;
        if (e.on) {
            if (!e.fx || !e.fx.on || this.mst[key] || typeof MHParticle === 'undefined') return;
            var v = this.L.mviews && this.L.mviews[e.i];
            if (!v || !v.node) return;
            this.mst[key] = MHParticle.play(e.fx.on, v.node, e.fx.x * PX + (v.fx || 0), e.fx.y * PX + (v.fy || 0),
                                            { z: Math.round(-e.fx.z * 1000), zw: Z_ROOT + e.fx.z, bg: 0 });
            return;
        }
        fx = this.mst[key];
        delete this.mst[key];
        if (fx) fx.stop();
        if (e.fx && e.fx.end) this.ab(e.fx.end, null, e.i);
    };
    /**
     * DOShakePosition(dur, str m, vibrato, 90, false, fadeOut) lên GỐC thành viên (Mediator.go = MemberPrefab): BossSkill18
     * bổ nhào trúng, quái hoang tấn công đất (WildGroundAtk_DealDam). Gốc thành viên chỉ dời khi nhảy ra (lúc đó bỏ qua).
     */
    P.shake = function (slot, dur, str, vib) {
        var v = this.L.mviews && this.L.mviews[slot], n = v && v.node;
        if (!n || v.out || typeof MHUpgrade === 'undefined') return;
        n.stopActionByTag(TAG_SHAKE);
        if (v.home) n.setPosition(v.home);
        var a = MHUpgrade.shakeSeq(n, dur, str * PX, vib);
        a.setTag(TAG_SHAKE);
        n.runAction(a);
    };

    // ------------------------------------------------------------------ hình thành viên
    /** Skill38_39 đấm trúng: character DORotate z +50° 0,1 s, -50° 0,2 s, 0 0,1 s (Unity + ngược kim -> cocos đổi dấu). */
    P._wiggle = function (slot) {
        var n = this.L.memberView(slot);
        if (!n) return;
        n.stopActionByTag(TAG_WIGGLE);
        var a = cc.sequence(rot(0.1, -50), rot(0.2, 50), rot(0.1, 0));
        a.setTag(TAG_WIGGLE);
        n.runAction(a);
    };
    P._moves = function (dt) {
        for (var s in this.moves) {
            var mv = this.moves[s], slot = +s, n = this.L.memberView(slot), mb = this.L.b.member(slot);
            if (!n || !mb) { delete this.moves[s]; continue; }
            mv.t += dt;
            var o = this.L.memberBase ? this.L.memberBase(slot) : { x: 0, y: 0 };   // việc 12: hình dời theo thân
            var bx = o.x + (mb.x - mb.hx) * PX, by = o.y + CHAR_DY + (mb.y - mb.hy) * PX;
            if (mv.k === 'hop') {
                var u = Math.min(1, mv.t / mv.dur), tau = eo(u) * mv.n, w = u >= 1 ? 0 : tau - Math.floor(tau);
                n.setPosition(bx, by + mv.h * 4 * w * (1 - w));
                if (u >= 1) delete this.moves[s];
            } else {
                var k = eo(mv.t / 0.3);
                n.setPosition(bx + (mv.x - mb.hx) * PX * (1 - k), by + (mv.y - mb.hy) * PX * (1 - k));
                if (mv.t >= 0.3) delete this.moves[s];
            }
        }
    };
    P.busy = function (slot) { return !!this.moves[slot]; };
    /** monsterbackHighlight: tung -> SetActive + tỉ lệ 0 -> 1 trong 0,3 s; OnExit -> tắt ngay. */
    P._hl = function (i, on) {
        var v = this.L.mviews && this.L.mviews[i], n = v && v.hlBack, mb = this.L.b.member(i);
        if (!n) return;
        n.stopActionByTag(TAG_HL);
        if (!on || !mb || mb.passive) { n.setVisible(false); return; }
        n.setVisible(true);
        n.setScale(0);
        var a = cc.scaleTo(0.3, 1).easing(cc.easeQuadraticActionOut());
        a.setTag(TAG_HL);
        n.runAction(a);
    };

    // ------------------------------------------------------------------ mỗi khung
    P.update = function (dt) {
        var k;
        for (k = 0; k < this.objs.length; k++) this._objSync(this.objs[k], dt);
        for (k = 0; k < this.sta.length; k++) this._staSync(this.sta[k], dt);
        this._moves(dt);
        if (this.att.length) this._attach();
    };
    /** Gỡ hết đạn / tia (hết trận, Challenge mở popup). */
    P.clearObjs = function () {
        for (var k = 0; k < this.objs.length; k++) if (this.objs[k].fx) this.objs[k].fx.stop();
        this.objs = [];
    };

    // ------------------------------------------------------------------ dựng sẵn lúc vào trận
    /**
     * GameLogicSystem / SurvivalLogicSystem.OnStartGame gốc: CreatePool(mỗi prefab effect skill của đội, 1) — lần dùng đầu
     * khỏi dựng giữa trận. Ở đây (MHController gọi ngay sau khi dựng lớp trận): bật bể vỏ MHParticle cho thế giới / stage
     * / tầng đội (stop = cất vỏ, play lại = lấy vỏ), dựng sẵn vỏ item đang có, behit thường, gem, effect skill đội + boss
     * của khu (ở thế giới); biên dịch sẵn program loé trắng + hạt Mesh. Sprite hạt tạo dần mỗi khung (MHParticle.prewarm).
     * Trả L. Lỗi ở đây không được chặn trận: chỉ ghi log.
     */
    SkillFx.prewarm = function (L) {
        if (!L || !L.world || !L.stage || typeof MHParticle === 'undefined' || !MHParticle.prewarm) return L;
        try {
            var PW = MHParticle.prewarm, i, k, n, seen = {};
            MHParticle.host(L.world);
            MHParticle.host(L.stage);
            if (L.pg) MHParticle.host(L.pg);
            if (typeof MHArt !== 'undefined' && MHArt.warmWhite) MHArt.warmWhite();
            MHParticle.warmGL();
            var BL = typeof MHBattleLayer !== 'undefined' ? MHBattleLayer : null;
            var world = function (name, z, cz, cnt) {
                if (!name || seen[name]) return;
                seen[name] = 1;
                PW(L.world, name, { z: cz === undefined ? zc(z) : cz, zw: z, bg: 0 }, cnt || 1);
            };
            // item đang có (ItemSkill0/1/2 effects[0] ở (0, 0, -10)): trúng cả đàn cùng khung -> nhiều behit một lượt
            var items = BL && BL.ITEM_FX ? BL.ITEM_FX : [], zi = BL ? BL.Z_ITEM : 800, zb = BL ? BL.Z_BEHIT : 300;
            for (k = 0; k < items.length; k++) {
                n = typeof MHProfile !== 'undefined' && MHProfile.itemCount ? MHProfile.itemCount(k) : 0;
                if (n > 0) world(items[k], -10, zi, 1);
            }
            var own = function (k2) { return typeof MHProfile !== 'undefined' && MHProfile.itemCount && MHProfile.itemCount(k2) > 0; };
            world('explosionstart', -1, zb, 4);
            world('normalBehitEffect3', -1, zb, 4);
            world('fireBehitEffect2', -1, zb, own(0) ? 6 : 2);
            world('iceBreak', -1, zb, own(2) ? 6 : 1);
            world('SkillBtnRecoverEffect', -6, undefined, 1);
            // effect skill của đội (LevelDesignData.skillDatas[id].effects) + boss của khu: vỏ ở thế giới (đạn / behit ở
            // quái) — prefab chạy chỗ khác (nút, tầng đội) thì lượt đầu tự dựng rồi vào bể như thường. MULTI: prefab chạy
            // nhiều bản cùng lúc (Windball xuyên, anh 12/10: mỗi quái bị đẩy một luồng gió riêng + chính luồng gió)
            var fs = typeof MHFxSkill !== 'undefined' ? MHFxSkill : null, MULTI = { GustWrapper16: 3 };
            if (fs && L.b && L.b.member) {
                for (i = 0; i < 4; i++) {
                    var mb = L.b.member(i), list = mb && fs.skill ? fs.skill[mb.id] : null;
                    for (k = 0; list && k < list.length; k++) world(list[k], Z_ROOT, undefined, MULTI[list[k]] || 1);
                }
            }
            var city = typeof MHData !== 'undefined' && MHData.cities ? MHData.cities[L.zone] : null;
            if (fs && fs.boss && city) {
                var ids = [].concat(city.boss || [], city.subbosshigh || [], city.subbosshard || [], city.legendary || []);
                for (i = 0; i < ids.length; i++) {
                    var bl = fs.boss[ids[i]];
                    for (k = 0; bl && k < bl.length; k++) world(bl[k], -3, undefined, 1);
                }
            }
        } catch (e) { cc.log('MHSkillFx.prewarm: ' + e + (e && e.stack ? '\n' + e.stack : '')); }
        return L;
    };

    SkillFx.zc = zc;
    SkillFx.TAG_SHAKE = TAG_SHAKE;
    return SkillFx;
})();
