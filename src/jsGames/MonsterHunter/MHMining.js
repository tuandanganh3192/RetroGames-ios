// FILE: src/jsGames/MonsterHunter/MHMining.js
/**
 * MHMining — luật trận Mining (MiningScene / Tournament gốc), thuần dữ liệu, chạy được trong test node.
 *
 * Gốc chạy logic theo bước CỐ ĐỊNH 0,02 s (SimTimeEngine: tích ms, mỗi 20 ms một bước, tối đa 2 bước một khung, tồn
 * quá 600 ms thì bỏ) ở CUỐI khung: TournamentSelfStateSystem (máy lượt, đứng khi có popup) rồi TournamentDamageSystem
 * (luôn chạy, cả lúc có popup). Các Sequence DOTween (quái ra đạn, bắn) chạy theo thời gian KHUNG trước đó và không dừng
 * vì popup — ở đây là bộ hẹn giờ `_at` tiến theo dt khung.
 *
 * Máy lượt: Loop(Sequence[thủ (self = đối thủ), công (self = đội)]); mỗi cặp quái mới bắt đầu bằng lượt THỦ. Đổi quái chủ
 * động: Sequence[thủ x0,65 thời gian, thủ x0,65, Loop(...)] (ba lượt thủ liền). Máy chỉ dựng lại khi popup cuối đóng
 * (cờ newPair / manual), như TSSS.OnClosePopup.
 *
 * Một lượt (MiningActionState): n ô đạn theo tier quái ra đòn, mỗi ô một thanh 1..5 ký hiệu, hiện 1-2 thanh một lúc; công:
 * xoá hết ký hiệu một ô -> đạn của đội; thủ: xoá -> bắn hạ đạn đối thủ. Hết giờ (hoặc xoá hết) -> các đạn còn bay vào
 * quái bên kia, sát thương vào hàng đợi máu (khiên đỡ trước, 0,3 s sau tụt dần trong 0,5 s).
 *
 * Màn (MHMiningLayer) rút sự kiện bằng drainEvents() và đọc timeBar / danger mỗi khung. Hội thoại (TourDialogPopup) chạy
 * bằng dialog(parts).update(dt) theo dt khung; popup đổi quái dùng changeInit / changePick / changeConfirm.
 *
 * Chế độ vẽ: DIF_MODE gốc luôn 0 (Easy — GameModeSelector không bao giờ bật), thanh nhận ký hiệu ở bất kỳ vị trí nào.
 * Lỗi gốc đã sửa: khiên còn dư lúc đổi quái bị SaveData cộng thành máu (về sân hiện "HP 360/310", thanh tràn) — lưu
 * min(FinalHp, máu tối đa): đạn đang bay vẫn trừ đúng, phần khiên thừa mất theo quái.
 */
var MHMining = (function () {
    var R = MHRules;
    var F = Math.fround || function (x) { return x; };
    var STEP = 0.02, STEP_MS = 20, MAX_STEPS = 2, MAX_LAG = 600;
    // TierGeneralInfo.minMiningProj / maxMiningProj (DatabaseCenter.InitConfigData), theo tier D C B A A+ S S+
    var PROJ = [[2, 3], [3, 4], [3, 5], [3, 6], [4, 6], [4, 6], [5, 6]];
    var MAX_HP = 5;                                     // GameTools.maxHealth: tối đa 5 ký hiệu một thanh
    var SUPER = 'SUPER EFFECTIVE', NOT_VERY = '<size=70%>NOT VERY</size>\nEFFECTIVE';
    var DIALOG_T = [2.5, 2.0, 1.5, 2.0];                // MonsterFaint / OpponentSendOut / TeamComeback / TeamGo

    function bit(i) { return 1 << i; }
    /** Số ký hiệu ô thứ k (0..n-1): tổng / n + (k >= n - tổng % n) + (k là ô cuối), tối đa 5. */
    function slotHp(total, n) {
        var q = Math.floor(total / n), r = total % n, out = [];
        for (var k = 0; k < n; k++) out.push(Math.min(q + (n - k <= r ? 1 : 0) + (k === n - 1 ? 1 : 0), MAX_HP));
        return out;
    }
    function name(p) { var m = p && MHData.monsters[p.id]; return m ? m.name : ''; }
    function sgn(v) { return v > 1 ? 1 : (v < 1 ? -1 : 0); }
    /**
     * GameTools.GetEffectiveMultiplier(hệ đòn, hệ 1, hệ 2): chỉ lấy DẤU của ô bảng khắc hệ (1,5 / 1 / 0,7), cộng hai hệ (hệ 2
     * = 9 thì bỏ); n > 0 -> 1,5^n, n < 0 -> 0,6^|n| (float32), 0 -> 1.
     */
    function eff(atk, e1, e2) {
        var row = MHData.typeChart[atk] || [];
        var n = sgn(row[e1]) + (e2 === 9 ? 0 : sgn(row[e2]));
        if (n > 0) return F(Math.pow(1.5, n));
        if (n < 0) return F(Math.pow(F(0.6), -n));
        return 1;
    }

    // ------------------------------------------------------------------ người tham chiến
    /** ParticipantMonsterData: skillData (hp/atk/def theo cấp), curHPData = HP, pokeball HUD gắn theo ô. */
    function part(id, lv, sk, ball) {
        var m = MHData.monsters[id] || { tier: 0, ele: [0, 9] };
        return { id: id, lv: lv, hp: sk.hp, atk: sk.atk, def: sk.def, cur: sk.hp, ball: ball, tier: m.tier,
                 ele: [m.ele[0], m.ele[1]] };
    }

    // ------------------------------------------------------------------ TourHealthComponent
    function Health(total) { this.delay = 0; this.init(total, total); }
    Health.prototype = {
        /** Init(total, cur): xoá hàng đợi, khiên 0, đánh dấu đổi khiên. delayProcessingDamage KHÔNG đặt lại (như gốc). */
        init: function (total, cur) {
            this.total = total; this.cur = cur; this.proc = 0; this.left = 0; this.tr = 0; this.list = [];
            this.shield = 0; this.changed = true;
        },
        /** GetFinalHp: hết máu = 0; còn thì khiên + máu - sát thương đang trừ (>= 0). */
        finalHp: function () { return this.cur < 1 ? 0 : Math.max(0, this.shield + this.cur - this.proc); },
        addShield: function (a) { this.changed = true; this.shield = Math.min(this.shield + a, this.total); },
        /** AddProcessingDamage: chưa có gì đang trừ thì chờ 0,3 s; còn sống thì cộng vào, trừ dần trong 0,5 s. */
        addProc: function (d) {
            if (this.proc < 1) this.delay = F(0.3);
            if (this.cur > 0 && this.shield + this.cur - this.proc > 0) { this.proc += d; this.left = F(0.5); this.tr = 0; }
        },
        /** ProcessingDamage: hết chờ thì trừ theo tỉ lệ thời gian (số nguyên, RoundToInt), đủ 0,5 s trừ nốt. */
        tick: function (dt) {
            if (this.delay > 0) { this.delay = F(this.delay - dt); return; }
            this.tr = F(this.tr + dt);
            if (this.tr >= this.left) { this.reduce(this.proc); this.proc = 0; return; }
            var amt = Math.min(R.roundEven(F(F(this.tr * this.proc) / this.left)), this.proc);
            if (amt > 0) {
                this.left = F(this.left - F(F(amt * this.left) / this.proc));
                this.tr = 0;
                this.reduce(amt);
            }
        },
        /** ReduceHealth: khiên đỡ trước, phần thừa trừ máu; máu về 0 thì processing = -d (dừng trừ). */
        reduce: function (d) {
            if (this.shield > 0) this.changed = true;
            this.shield -= d;
            if (this.shield < 0) { this.cur += this.shield; this.shield = 0; }
            if (this.cur < 1) { this.cur = 0; this.proc = -d; } else this.proc -= d;
        }
    };

    // ------------------------------------------------------------------ máy trạng thái (TournamentSequence / LoopState)
    function Seq(states) { this.s = states; this.i = 0; }
    Seq.prototype = {
        init: function () { this.i = 0; this.s[0].init(); },
        /** Trạng thái xong (false) thì Init trạng thái sau và chạy luôn trong cùng bước, cùng dt. */
        update: function (dt) {
            while (this.i < this.s.length) {
                if (this.s[this.i].update(dt)) break;
                this.i++;
                if (this.i < this.s.length) this.s[this.i].init();
            }
            return this.i < this.s.length;
        },
        gesture: function (g) { return this.i < this.s.length ? this.s[this.i].gesture(g) : false; }
    };
    function Loop(state) { this.s = state; }
    Loop.prototype = {
        init: function () { this.s.init(); },
        /** Con xong thì Init lại (lượt sau chạy từ bước kế), luôn trả true. */
        update: function (dt) { if (!this.s.update(dt)) this.s.init(); return true; },
        gesture: function (g) { return this.s.gesture(g); }
    };

    // ------------------------------------------------------------------ MiningActionState
    /**
     * ctor: công khi self là đội ("t"); số ô min/max theo tier quái self, sát thương mỗi đạn = ATK / max (chia nguyên).
     * Các giá trị này giữ tới khi máy dựng lại (Loop dùng lại cùng hai đối tượng mỗi vòng).
     */
    function MAS(b, self, enemy, less) {
        var m = self.cur, pr = PROJ[m.tier] || PROJ[0];
        this.b = b; this.self = self; this.enemy = enemy; this.less = !!less;
        this.atk = self.tag === 't';
        this.min = pr[0]; this.max = pr[1];
        this.dpp = Math.floor(m.atk / this.max);
        this.recover = 0; this.recoverDur = F(0.5); this.action = 0; this.actionDur = 0; this.dangerAt = 0;
        this.firing = 0; this.inProgress = true;
        this.n = 0; this.active = 0; this.show = 0; this.success = 0; this.hpN = 0;
        this.hp = [0, 0, 0, 0, 0, 0];
    }
    MAS.prototype = {
        /** Init: thanh giờ 0, tắt cảnh báo; khiên quảng cáo (lượt đầu tiên); dọn 12 ô; chia ô. */
        init: function () {
            var b = this.b, i;
            b.timeBar = 0;
            this.action = 0;
            this.inProgress = true;
            b.danger = false;
            if (b._takeShield()) {
                b.emit({ t: 'shieldFx' });
                b.sides.t.hp.addShield(MHTour.SHIELD);
            }
            for (i = 0; i < 6; i++) { b.hideProj(this.self.tag, i); b.hideProj(this.enemy.tag, i); }
            this.setup();
        },
        /**
         * SetupProjectileSlot: quái self hết máu thì thôi (lượt đứng chờ dựng máy mới). a trái 0..2, b phải 3..5; n ô:
         * 2 {a, b}; 3 {a, b, c} (c = Random(0, 6) lùi tới ô trống); 4 bỏ a, b; 5 bỏ một ô ngẫu nhiên; 6 cả sáu. 0,3 s rồi mỗi ô
         * (thứ tự chỉ số) một mốc cách 0,12 s (công: điểm hồng tâm) / 0,35 s (thủ: đạn đối thủ bay tới). Thanh giờ nạp
         * 0,6 + n x khoảng. Số ký hiệu: tổng = Random(min, max + 1) + Random(0, 3) (>= n), thủ cộng Random(0, 3) + 2; ô
         * thứ k = tổng / n + (k >= n - tổng % n) + (k là ô cuối), tối đa 5 — tổng các ô = tổng + 1.
         */
        setup: function () {
            var b = this.b, rng = b.rng, tag = this.self.tag, i, k;
            if (this.self.hp.finalHp() < 1) return;
            var a = R.randInt(rng, 0, 3), c = R.randInt(rng, 3, 6), act = 0;
            var n = this.n = R.randInt(rng, this.min, this.max + 1);
            if (n === 2) act = bit(a) | bit(c);
            else if (n === 3) {
                act = bit(a) | bit(c);
                var x = R.randInt(rng, 0, 6);
                while (act & bit(x)) { x++; if (x >= 6) x = 0; }
                act |= bit(x);
            } else if (n === 4) act = 63 & ~(bit(a) | bit(c));
            else if (n === 5) act = 63 & ~bit(R.randInt(rng, 0, 6));
            else if (n === 6) act = 63;
            this.active = act;
            var iv = F(this.atk ? 0.12 : 0.35), t = F(0.3), atk = this.atk;
            this.recover = F(0.6);
            for (i = 0; i < 6; i++) {
                if (!(act & bit(i))) continue;
                (function (s) {
                    b._at(t, function () { b.emit(atk ? { t: 'interest', s: tag, i: s } : { t: 'proj', s: tag, i: s }); });
                })(i);
                t = F(t + iv);
                this.recover = F(this.recover + iv);
            }
            var tsi = b.info, total = R.randInt(rng, tsi.g0, tsi.g1 + 1) + R.randInt(rng, 0, 3);
            if (total < n) total = n;
            if (!atk) total += R.randInt(rng, 0, 3) + 2;
            var hs = slotHp(total, n);
            for (i = 0, k = 0; i < 6; i++) this.hp[i] = (act & bit(i)) ? hs[k++] : 0;
            this.total = total;
            this.hpN = this.show = this.success = 0;
            this.recoverDur = this.recover;
        },
        update: function (dt) {
            var b = this.b;
            if (this.recover > 0) { this._recover(dt); return true; }
            if (this.action > 0) {
                this.action = F(this.action - dt);
                b.timeBar = Math.max(0, F(this.action / this.actionDur));
                if (this.action < this.dangerAt) b.danger = true;
                if (this.action <= 0) this.fire();
                return true;
            }
            if (this.firing > 0) {
                this.firing = F(this.firing - dt);
                if (this.firing <= 0) this.inProgress = false;
            }
            return this.inProgress;
        },
        /** RecoverTimeBar: nạp thanh giờ; đầy thì mở cửa sổ vẽ = oneTurnDuration x (công 1 / thủ 0,5) (x0,65), cảnh báo 35% cuối. */
        _recover: function (dt) {
            var b = this.b;
            this.recover = F(this.recover - dt);
            if (this.recover > 0) { b.timeBar = Math.max(0, F(1 - F(this.recover / this.recoverDur))); return; }
            b.timeBar = 1;
            this.actionDur = F(b.info.dur * (this.atk ? 1 : 0.5));
            if (this.less) this.actionDur = F(this.actionDur * F(0.65));
            this.action = this.actionDur;
            this.dangerAt = F(F(0.35) * this.actionDur);
            this.showBars();
        },
        /**
         * ShowProjectileHpBar: số thanh cần hiện = Random(0, min(2, số ô chưa hiện)) + 1 - số thanh đang hiện; mỗi thanh
         * bốc ô Random(0, 6) rồi dò tới ô chưa hiện (vòng qua chỉ số 6 như gốc); ký hiệu sinh lúc hiện.
         */
        showBars: function () {
            var b = this.b, rng = b.rng, nb = 0, i;
            for (i = 0; i < 6; i++) if ((this.active & bit(i)) && !(this.show & bit(i))) nb++;
            var toShow = R.randInt(rng, 0, Math.min(2, nb)) + 1 - this.hpN;
            for (var c = 0; c < toShow; c++) {
                i = R.randInt(rng, 0, 6);
                do {
                    if (!(this.show & bit(i)) && (this.active & bit(i))) break;
                    i++;
                    if (i > 6) i = 0;
                } while (this.show !== this.active);
                if (i > 5) continue;
                b.setBar(this.self.tag, i, R.sessionSymbols(this.hp[i], b.info.gd, rng));
                this.hpN++;
                this.show |= bit(i);
            }
        },
        /**
         * OnGestureDrawn: chỉ trong cửa sổ vẽ. Thử mọi thanh đang hiện chưa xong (một nét ăn được hai thanh): khớp thì
         * sfx_rightGes; thanh hết ký hiệu -> công: gọi đạn đội về ô / thủ: bắn hạ đạn đối thủ. Xong hết các ô -> bắn ngay;
         * không thì hiện thêm thanh.
         */
        gesture: function (g) {
            var b = this.b, tag = this.self.tag, sl = b.slots[tag], hit = false, done = false, i;
            if (this.action <= 0) return false;
            for (i = 0; i < 6; i++) {
                var m = bit(i);
                if (!(this.active & m) || !(this.show & m) || (this.success & m) || !sl[i].g.length) continue;
                if (!b.subHealth(tag, i, g)) continue;
                b.sfx('sfx_rightGes');
                hit = true;
                if (sl[i].g.length < 1) {
                    b.emit(this.atk ? { t: 'proj', s: tag, i: i } : { t: 'counter', s: tag, i: i });
                    this.success |= m;
                    this.hpN--;
                    done = true;
                }
            }
            if (done) {
                if (this.success === this.active) { this.action = 0; this.fire(); }
                else this.showBars();
            }
            return hit;
        },
        /**
         * StartFiringProjectile: hệ số khắc hệ M (hệ 1 quái self vào hai hệ quái bên kia), số trên mỗi đạn RoundToInt(dpp x M)
         * (xanh lá khi M > 1). Ô bắn = công: ô đã xoá / thủ: ô chưa xoá; 0,7 s rồi mỗi 0,3 s một đạn bay (mang tổng cộng dồn
         * để hiện trên quái trúng), ô còn lại hiện "MISS" 1 s. Tổng hiện >= 1: chữ khắc hệ (M != 1), 0,9 s sau sát thương
         * k x dpp vào hàng đợi quái bên kia (hệ số áp ở TournamentDamageSystem); lượt hết sau 0,7 + 0,3k + 1,5 s
         * (tổng < 1: + 0,9 s, không sát thương).
         */
        fire: function () {
            var b = this.b, self = this.self, en = this.enemy, tag = self.tag, i;
            b.danger = false;
            this.firing = F(0.7);
            var t = F(0.7), raw = 0, cum = 0, ele = self.cur.ele[0];
            var M = eff(ele, en.cur.ele[0], en.cur.ele[1]), per = R.roundEven(F(this.dpp * M));
            for (i = 0; i < 6; i++) {
                if (!(this.active & bit(i))) continue;
                if (!!(this.success & bit(i)) === this.atk) {
                    cum += per;
                    raw += this.dpp;
                    b.emit({ t: 'text', s: tag, i: i, text: String(per), green: M > 1, del: 0 });
                    b.emit({ t: 'barHide', s: tag, i: i });
                    (function (s, d) {
                        b._at(t, function () { b.emit({ t: 'fire', s: tag, i: s, dmg: d }); b.emit({ t: 'textOff', s: tag, i: s }); });
                    })(i, cum);
                    t = F(t + 0.3);
                    this.firing = F(this.firing + 0.3);
                } else {
                    b.emit({ t: 'interestOff', s: tag, i: i });
                    b.emit({ t: 'barHide', s: tag, i: i });
                    b.emit({ t: 'text', s: tag, i: i, text: 'MISS', green: false, del: 1.0 });
                }
            }
            if (cum < 1) { this.firing = F(this.firing + 0.9); return; }
            if (M !== 1) b._at(t, function () { b.emit({ t: 'effective', s: en.tag, text: M > 1 ? SUPER : NOT_VERY }); });
            t = F(t + 0.9);
            b._at(t, function () { en.hp.list.push({ dmg: raw, ele: ele }); });
            this.firing = F(this.firing + 1.5);
        }
    };

    // ------------------------------------------------------------------ trận
    function side(tag) { return { tag: tag, parts: [], cur: null, next: null, left: 0, hp: null, atkText: '', shown: -1 }; }
    function slots() { var a = []; for (var i = 0; i < 6; i++) a.push({ g: [] }); return a; }

    /**
     * o = {team: [{id, lv} | null x4] (ô đội), enemies: MHTour.enemies(info), dur, g0, g1, gd (tournamentBattleInfo),
     *      rng, takeShield(): đọc và tắt cờ khiên quảng cáo (GameTools.startTourWithInitShield)}.
     */
    function Battle(o) {
        this.o = o;
        this.rng = o.rng || Math.random;
        this.ev = [];
        this.clock = 0;
        this.timers = [];
        this.acc = 0;
        this.popups = 0;
        this.machine = null;
        this.newPair = false;
        this.manual = false;
        this.timeBar = 0;
        this.danger = false;
        this.sides = { t: side('t'), e: side('e') };
        this.slots = { t: slots(), e: slots() };
        this.initParticipants(o);
    }
    Battle.prototype = {
        emit: function (e) { this.ev.push(e); },
        drainEvents: function () { var e = this.ev; this.ev = []; return e; },
        sfx: function (n) { this.emit({ t: 'sfx', name: n }); },
        other: function (tag) { return tag === 't' ? this.sides.e : this.sides.t; },
        _takeShield: function () { return !!(this.o.takeShield && this.o.takeShield()); },
        /** Hẹn giờ theo thời gian khung (DOTween): đếm từ lúc tạo, chạy ở update() sau. */
        _at: function (dt, fn) { this.timers.push({ t: this.clock + dt, fn: fn, k: this.timers.length }); },
        _tweens: function (dt) {
            this.clock += dt;
            while (this.timers.length) {
                var best = -1, i;
                for (i = 0; i < this.timers.length; i++) {
                    if (this.timers[i].t > this.clock + 1e-9) continue;
                    if (best < 0 || this.timers[i].t < this.timers[best].t) best = i;
                }
                if (best < 0) break;
                var tm = this.timers.splice(best, 1)[0];
                tm.fn();
            }
        },

        /**
         * TSI.InitParticipants (+ CreateTourMonsterCmd / RETRY-NEXT): đối thủ theo enemySkillList (con phụ yếu ra trước), đội
         * = các ô 0..3 có quái (danh sách dồn, pokeball giữ đúng ô); mỗi bên quái đầu làm monsterData, số quái còn = cả danh
         * sách. Hai quái thu nhỏ 0, ẩn thanh máu (sự kiện init).
         */
        initParticipants: function (o) {
            var t = this.sides.t, e = this.sides.e, i;
            this.o = o;
            this.info = { dur: o.dur, g0: o.g0, g1: o.g1, gd: o.gd };
            e.parts = [];
            for (i = 0; i < o.enemies.length; i++) {
                var es = o.enemies[i];
                e.parts.push(part(es.id, es.lv, es, i));
            }
            t.parts = [];
            for (i = 0; i < 4; i++) {
                var m = o.team[i];
                if (!m || !(m.id >= 1)) continue;
                var sk = R.skillAt(m.id, m.lv);
                if (sk) t.parts.push(part(m.id, m.lv, sk, i));
            }
            var self = this;
            // CreateTourMonsterCmd tạo TourHealthComponent(HP quái đầu) một lần; RETRY / NEXT chỉ Init lại quái (máu nạp ở start)
            [t, e].forEach(function (s) {
                s.left = s.parts.length;
                if (!s.parts.length) return;
                if (!s.hp) s.hp = new Health(s.parts[0].hp);
                self._init(s, s.parts[0]);
            });
            this.emit({ t: 'init' });
        },
        /** TourMonsterComponent.Init: monsterData = nextMonsterData = p, SetMonsterData (hình, máu, tắt khiên, 6 ô). */
        _init: function (s, p) {
            s.cur = s.next = p;
            s.shown = 0;            // SetMonsterData: defShieldObject.SetActive(false)
            this.emit({ t: 'monster', s: s.tag, part: p });
            this.emit({ t: 'hp', s: s.tag, cur: p.cur, total: p.hp });
        },
        /** ParticipantMonsterData.LoadData: máu theo curHPData (khiên 0, hàng đợi xoá) rồi Init quái. */
        load: function (s, p) {
            if (typeof s === 'string') s = this.sides[s];
            s.hp.init(p.hp, p.cur);
            this._init(s, p);
        },
        /** SaveData: curHPData = FinalHp — kẹp máu tối đa (lỗi gốc: khiên dư thành máu vượt trần). */
        save: function (s) {
            if (typeof s === 'string') s = this.sides[s];
            s.cur.cur = Math.min(s.hp.finalHp(), s.cur.hp);
        },
        /** MonsterFaint.GetAvailableMonster: quái đối thủ đầu tiên còn máu. */
        firstAlive: function (s) {
            if (typeof s === 'string') s = this.sides[s];
            for (var i = 0; i < s.parts.length; i++) if (s.parts[i].cur > 0) return s.parts[i];
            return null;
        },
        /** OnStartTournamentGame (sự kiện 9): bỏ máy cũ, nạp quái đầu hai bên, hội thoại [đối thủ ra sân, đội ra sân]. */
        start: function () {
            this.machine = null;
            this.load(this.sides.t, this.sides.t.parts[0]);
            this.load(this.sides.e, this.sides.e.parts[0]);
            this.emit({ t: 'dialog', parts: [1, 3] });
        },

        // -------------------------------------------------------------- ô đạn
        /** MiningProjectileManager.HideProjectile: gỡ chữ, hồng tâm, đạn; thanh về 0. */
        hideProj: function (tag, i) { this.slots[tag][i].g = []; this.emit({ t: 'hideProj', s: tag, i: i }); },
        setBar: function (tag, i, list) {
            this.slots[tag][i].g = list.slice();
            this.emit({ t: 'bar', s: tag, i: i, g: list.slice() });
        },
        /** FlatHealthBarManager.SubstractHealth (Easy): ô KHỚP ĐẦU TIÊN từ trái biến mất; hết ô thì thanh thu lại. */
        subHealth: function (tag, i, g) {
            var sl = this.slots[tag][i], k = sl.g.indexOf(g);
            if (k < 0) return false;
            sl.g.splice(k, 1);
            this.emit({ t: 'block', s: tag, i: i, idx: k });
            if (sl.g.length < 1) this.emit({ t: 'barHide', s: tag, i: i });
            return true;
        },

        // -------------------------------------------------------------- máy lượt (TournamentSelfStateSystem)
        _pairMachine: function () {
            var t = this.sides.t, e = this.sides.e;
            return new Loop(new Seq([new MAS(this, e, t, false), new MAS(this, t, e, false)]));
        },
        _getMachine: function () {
            if (!this.machine) { this.machine = this._pairMachine(); this.machine.init(); }
            return this.machine;
        },
        popupOpen: function () { this.popups++; },
        /** OnClosePopup: về 0 popup thì dựng máy theo cờ (cặp mới -> Loop; đổi chủ động -> 2 lượt thủ x0,65 + Loop). */
        popupClose: function () {
            if (this.popups > 0) this.popups--;
            if (this.popups !== 0) return;
            var t = this.sides.t, e = this.sides.e;
            if (this.newPair) { this.machine = this._pairMachine(); this.machine.init(); this.newPair = false; }
            if (this.manual) {
                this.machine = new Seq([new MAS(this, e, t, true), new MAS(this, e, t, true), this._pairMachine()]);
                this.machine.init();
                this.manual = false;
            }
        },
        /** TournamentGestureManager.OnRecognize: thử lần lượt các ứng viên của nét, ứng viên đầu tiên trúng thì thôi. */
        stroke: function (type) {
            var c = MHGesture.candidates(type);
            for (var i = 0; i < c.length; i++) if (this._gesture(c[i])) return true;
            return false;
        },
        _gesture: function (g) {
            if (this.popups > 0) return true;
            return this._getMachine().gesture(g);
        },

        // -------------------------------------------------------------- TournamentDamageSystem
        /** GetAttackPower: hệ đòn vào hai hệ quái nhận, chữ khắc hệ (lần hai), RoundToInt(M x sát thương). */
        _attackPower: function (s, info) {
            var M = eff(info.ele, s.cur.ele[0], s.cur.ele[1]);
            if (M > 1) this.emit({ t: 'effective', s: s.tag, text: SUPER });
            else if (M < 1) this.emit({ t: 'effective', s: s.tag, text: NOT_VERY });
            return R.roundEven(F(M * info.dmg));
        },
        _setAtk: function (s, txt) {
            if (s.atkText === txt) return;
            s.atkText = txt;
            this.emit({ t: 'atk', s: s.tag, text: txt });
        },
        /**
         * Process mỗi bước: hàng đợi (đọc ngược) vào sát thương đang trừ; đang trừ thì tụt máu, chữ đỏ dưới quái = phần còn trừ,
         * hết trừ thì xoá chữ (máu 0: quái về bóng); quái còn curHPData mà FinalHp < 1 thì ngất (ngay bước sát thương vào hàng,
         * trước khi thanh máu tụt hết); khiên đổi thì vẽ lại số khiên.
         */
        _damage: function (s, dt) {
            var h = s.hp, i;
            if (!s.cur) return;
            if (h.list.length) {
                for (i = h.list.length - 1; i >= 0; i--) h.addProc(this._attackPower(s, h.list[i]));
                h.list = [];
            }
            if (h.proc > 0) {
                h.tick(dt);
                this._setAtk(s, String(h.proc));
                this.emit({ t: 'hp', s: s.tag, cur: h.cur, total: h.total });
                if (h.proc < 1) {
                    this._setAtk(s, '');
                    if (h.cur < 1) this.emit({ t: 'takeBack', s: s.tag });
                }
            }
            if (s.cur.cur > 0 && h.finalHp() < 1) {
                s.cur.cur = 0;
                this._faint(s);
            }
            if (h.changed) {
                if (h.shield !== s.shown) { s.shown = h.shield; this.emit({ t: 'shield', s: s.tag, n: h.shield < 1 ? 0 : h.shield }); }
                h.changed = false;
            }
        },
        /** OnMonsterFainted_Start: dọn 6 ô của quái ngất, bớt số quái còn, hội thoại "... FAINTED!". */
        _faint: function (s) {
            for (var i = 0; i < 6; i++) this.hideProj(s.tag, i);
            s.left--;
            this.emit({ t: 'faint', s: s.tag });
            this.emit({ t: 'dialog', parts: [0] });
        },

        /** Bước mô phỏng 0,02 s: máy lượt (khi không có popup) rồi hệ sát thương hai bên. */
        step: function (dt) {
            dt = dt || STEP;
            if (this.popups <= 0) this._getMachine().update(dt);
            this._damage(this.sides.t, dt);
            this._damage(this.sides.e, dt);
        },
        /** Mỗi khung: DOTween trước (dt khung), cuối khung các bước 20 ms (tối đa 2, tồn > 600 ms thì bỏ). */
        update: function (dt) {
            this._tweens(dt);
            this.acc += dt * 1000;
            var n = 0;
            while (this.acc >= STEP_MS && n < MAX_STEPS) { this.step(STEP); this.acc -= STEP_MS; n++; }
            if (this.acc > MAX_LAG) this.acc = 0;
        },

        // -------------------------------------------------------------- hội thoại (TourDialogPopupManager)
        dialog: function (parts) { return new Dialog(this, parts); },

        // -------------------------------------------------------------- đổi quái (ChangeMonsterPopupManger)
        /**
         * Init: đội ngất -> B1 (chọn quái kế: tiêu điểm quái còn sống đầu tiên, gốc -1, next = nó, một nút CHOOSE); đối thủ
         * ngất -> B2 (hiện quái kế của đối thủ, tiêu điểm quái đang ra sân, hai nút); còn lại A (nút đổi quái trên HUD).
         */
        changeInit: function () {
            var t = this.sides.t, e = this.sides.e, i;
            var r = { kind: 'A', enemy: e.cur, focus: t.parts.indexOf(t.cur), orig: t.cur ? t.cur.id : -1 };
            if (t.hp.finalHp() < 1) {
                r.kind = 'B1';
                r.orig = -1;
                r.focus = -1;
                for (i = 0; i < t.parts.length; i++) if (t.parts[i].cur > 0) { r.focus = i; t.next = t.parts[i]; break; }
            } else if (e.hp.finalHp() < 1) {
                r.kind = 'B2';
                r.enemy = e.next;
            }
            r.focusId = r.focus >= 0 ? t.parts[r.focus].id : -1;
            return r;
        },
        /** OnTeamParticipantClicked: quái đã ngất không nhận; tiêu điểm = mã loài, next = quái ô đó. */
        changePick: function (r, i) {
            var p = this.sides.t.parts[i];
            if (!p || p.cur < 1) return false;
            r.focus = i;
            r.focusId = p.id;
            this.sides.t.next = p;
            return true;
        },
        /**
         * Nút: trả các phần hội thoại cần mở (null = không mở) và đặt cờ dựng máy. A: CANCEL / cùng loài -> không gì; khác ->
         * [quay về, ra sân] + đổi chủ động. B2: [đối thủ ra sân] (+ [quay về, ra sân] nếu đổi khác loài) + cặp mới. B1:
         * [ra sân] + cặp mới.
         */
        changeConfirm: function (r, cancel) {
            var same = cancel || r.focusId === r.orig;
            if (r.kind === 'A') {
                if (same) return null;
                this.manual = true;
                return [2, 3];
            }
            this.newPair = true;
            if (r.kind === 'B1') return [3];
            return same ? [1] : [1, 2, 3];
        }
    };

    // ------------------------------------------------------------------ hội thoại
    /**
     * TournamentSequence các phần: 0 MonsterFaint 2,5 s (+0,3 s chờ tắt), 1 OpponentSendOut 2 s, 2 TeamComeback 1,5 s,
     * 3 TeamGo 2 s. update(dt khung) trả false khi xong (popup tự đóng). text = chữ phần hiện tại (TMP in hoa).
     */
    function Dialog(b, parts) {
        this.b = b;
        this.parts = parts.slice();
        this.i = 0;
        this.text = '';
        this.cd = 0;
        this.off = 0;
        this.opened = false;
        this.n = 0;
        if (this.parts.length) this._init();
    }
    Dialog.prototype = {
        _init: function () {
            var b = this.b, t = b.sides.t, e = b.sides.e, k = this.parts[this.i];
            this.cd = DIALOG_T[k];
            this.off = 0;
            this.opened = false;
            this.n++;
            if (k === 0) {
                if (t.hp.finalHp() < 1) {
                    b.save(t);
                    this.tag = 't';
                    this.text = 'YOUR ' + name(t.cur) + ' FAINTED!';
                } else {
                    b.save(e);
                    e.next = b.firstAlive(e);
                    this.tag = 'e';
                    this.text = "THE OPPONENT'S " + name(e.cur) + ' FAINTED!';
                }
                this.left = b.sides[this.tag].left;
            } else if (k === 1) {
                b.load(e, e.next);
                b.emit({ t: 'summon', s: 'e' });
                this.text = 'THE OPPONENT SEND OUT ' + name(e.next);
            } else if (k === 2) {
                this.text = name(t.cur) + ', COME BACK!';
                b.save(t);
                b.emit({ t: 'takeBack', s: 't' });
            } else {
                b.load(t, t.next);
                b.emit({ t: 'summon', s: 't' });
                this.text = 'GO! ' + name(t.next) + '!';
            }
        },
        /** MonsterFaint: hết 2,5 s mở popup hết trận (bên ngất hết quái; thắng khi bên ngất là đối thủ) hoặc đổi quái, 0,3 s sau xong. */
        _step: function (dt) {
            if (this.parts[this.i] !== 0) { this.cd = F(this.cd - dt); return this.cd > 0; }
            if (!this.opened) {
                this.cd = F(this.cd - dt);
                if (this.cd > 0) return true;
                this.opened = true;
                this.off = F(0.3);
                if (this.left < 1) this.b.emit({ t: 'gameover', win: this.tag === 'e' });
                else this.b.emit({ t: 'change' });
                return true;
            }
            this.off = F(this.off - dt);
            return this.off > 0;
        },
        update: function (dt) {
            while (this.i < this.parts.length) {
                if (this._step(dt)) break;
                this.i++;
                if (this.i < this.parts.length) this._init();
            }
            return this.i < this.parts.length;
        }
    };

    return {
        STEP: STEP, PROJ: PROJ, SUPER: SUPER, NOT_VERY: NOT_VERY, eff: eff, slotHp: slotHp,
        create: function (o) { return new Battle(o); },
        _Health: Health, _MAS: MAS
    };
})();
