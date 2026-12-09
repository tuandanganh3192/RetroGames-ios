// FILE: src/jsGames/PixelFist/PFEngine.js
/**
 * PFEngine — lõi trận đấu 1v1, JS thuần (không dùng cc.*), chạy bước cố định 60 khung / giây, chạy được trong node để
 * test (tools/pf/sim.js).
 *
 * PFFighter = máy trạng thái một võ sĩ: think() đọc tay cầm -> đổi trạng thái / ra đòn, tick() trôi khung + vật lý.
 * PFMatch = hai võ sĩ + đạn + va chạm + hiệp đấu. Mỗi khung step(dirA, nútA, dirB, nútB):
 *   ghi tay cầm -> (khựng tuyệt chiêu) -> khựng trúng đòn riêng từng người -> think -> tick -> đẩy thân / tường / quay
 *   mặt -> va chạm (ném, đòn, đạn) -> hiệp đấu.
 * Luật chính (kinh điển của thể loại): giữ lùi để đỡ (đòn thấp phải ngồi đỡ, đòn trên không phải đứng đỡ, trên không
 * không đỡ được); đòn thường trúng / bị đỡ thì nối chuỗi cùng nút hoặc huỷ sang chiêu; chiêu trúng thì huỷ sang tuyệt
 * chiêu; đòn trúng lúc đối thủ đang khởi động = phản đòn (+15% sát thương, +3 khung choáng); combo giảm dần sát thương;
 * đòn trúng người trên không -> văng, rơi nằm (chỉ chiêu có jug mới đánh tiếp được, tối đa 2 lần); tích choáng tới
 * STUN_MAX -> choáng váng; ném không ném được người đang trúng đòn / đỡ / vừa dậy.
 *
 * Không cấp phát trong khung chạy (bài học SIGSEGV arm64 của repo): hộp, sự kiện, đạn đều dựng sẵn.
 */
var PFFighter = function (match, idx) {
    this.m = match;
    this.idx = idx;
    this.inp = new PFInput();
    this.ch = null;
    this.meter = 0;
    this.wins = 0;
};

PFFighter.S = {
    IDLE: 0, WALKF: 1, WALKB: 2, CROUCH: 3, PREJUMP: 4, AIR: 5, LAND: 6, MOVE: 7, BLOCK: 8, GUARD: 9, HIT: 10,
    LAUNCH: 11, KD: 12, GETUP: 13, THROWN: 14, THROWING: 15, DIZZY: 16, KO: 17, WIN: 18, LOSE: 19, INTRO: 20,
    LOCKED: 21, LOCKING: 22
};
PFFighter.NAMES = ['idle', 'walkf', 'walkb', 'crouch', 'prejump', 'jump', 'land', 'move', 'block', 'guard', 'hit',
    'launch', 'kd', 'getup', 'thrown', 'throw', 'dizzy', 'ko', 'win', 'lose', 'intro', 'locked', 'locking'];

(function () {
    var S = PFFighter.S, D = PFData, B = PFData.BTN;

    PFFighter.prototype = {
        setChar: function (id) {
            this.ch = PFData.char(id);
            this.maxHp = this.ch.hp;
            this.meter = 0;
            this.wins = 0;
        },

        resetRound: function (x, face) {
            this.x = x; this.y = 0; this.vx = 0; this.vy = 0; this.pvx = 0; this.face = face;
            this.hp = this.maxHp; this.stun = 0; this.stunCool = 0;
            this.st = S.INTRO; this.sf = 0; this.mv = null; this.mf = 0; this.mvT0 = 0;
            this.hitstop = 0; this.hitstun = 0; this.blockstun = 0; this.kdT = 0; this.throwInv = 0; this.dizzyT = 0;
            this.hitDone = 0; this.hitN = 0; this.lastHitF = -99; this.airAtk = 0; this.jdir = 0; this.low = 0;
            this.combo = 0; this.comboDmg = 0; this.juggle = 0; this.airReset = 0; this.ko = 0;
            this.armorLeft = 0; this.lockT = 0; this.lockI = 0; this.holdT = 0; this.grabDmg = 0; this.tossBack = 0;
            this.landRec = D.LAND_REC; this.projOn = false; this.frozen = 0;
            this.anim = 'intro'; this.af = 0;
            this.inp.reset();
        },

        // ------------------------------------------------------------ trạng thái
        _set: function (st) {
            this.st = st; this.sf = 0; this.af = 0;
            switch (st) {
                case S.IDLE: this.anim = 'idle'; break;
                case S.WALKF: this.anim = 'walkf'; break;
                case S.WALKB: this.anim = 'walkb'; break;
                case S.CROUCH: this.anim = 'crouch'; break;
                case S.PREJUMP: this.anim = 'prejump'; break;
                case S.AIR: this.anim = this.jdir > 0 ? 'jumpf' : this.jdir < 0 ? 'jumpb' : 'jump'; break;
                case S.LAND: this.anim = 'land'; break;
                case S.BLOCK: this.anim = this.low ? 'blockc' : 'blocks'; break;
                case S.GUARD: this.anim = 'blocks'; break;
                case S.HIT: this.anim = this.low ? 'hitc' : 'hits'; break;
                case S.LAUNCH: this.anim = 'launch'; break;
                case S.KD: this.anim = 'kd'; break;
                case S.GETUP: this.anim = 'getup'; break;
                case S.THROWN: this.anim = 'thrown'; break;
                case S.THROWING: this.anim = 'throw'; break;
                case S.DIZZY: this.anim = 'dizzy'; break;
                case S.KO: this.anim = 'ko'; break;
                case S.WIN: this.anim = 'win'; break;
                case S.LOSE: this.anim = 'lose'; break;
                case S.INTRO: this.anim = 'intro'; break;
                case S.LOCKED: this.anim = 'hits'; break;
                case S.LOCKING: this.anim = 'sup'; break;
            }
        },

        free: function () {
            var s = this.st;
            return s === S.IDLE || s === S.WALKF || s === S.WALKB || s === S.CROUCH || s === S.GUARD ||
                (s === S.LAND && this.sf >= this.landRec);
        },

        crouching: function () {
            var s = this.st;
            if (s === S.CROUCH) return true;
            if (s === S.MOVE) return !!this.mv.crouch;
            if (s === S.BLOCK || s === S.HIT) return !!this.low;
            return false;
        },

        // ------------------------------------------------------------ đọc tay cầm
        think: function (o) {
            var st = this.st;
            if (this.free()) { this._neutral(o); return; }
            switch (st) {
                case S.PREJUMP:
                    if (this.sf >= D.JUMP_SQUAT) this._jump();
                    break;
                case S.AIR:
                    this._airThink();
                    break;
                case S.MOVE:
                    this._moveThink(o);
                    break;
                case S.BLOCK:
                    if (this.blockstun <= 0) this._neutral(o);
                    break;
                case S.HIT:
                    if (this.hitstun <= 0 && !this._dizzyCheck()) this._neutral(o);
                    break;
                case S.KD:
                    if (this.kdT <= 0) this._set(S.GETUP);
                    break;
                case S.GETUP:
                    if (this.sf >= D.GETUP) { this.throwInv = D.THROW_INV; if (!this._dizzyCheck()) this._neutral(o); }
                    break;
                case S.DIZZY:
                    if (this.inp.edge[(this.inp.t - 1) & PFInput.M]) this.dizzyT -= 4;      // bấm loạn để tỉnh nhanh
                    if (this.dizzyT <= 0) { this.stun = 0; this.throwInv = D.THROW_INV; this._neutral(o); }
                    break;
            }
        },

        _neutral: function (o) {
            var inp = this.inp, d = inp.rel(this.face), buf = D.BTN_BUF;
            this.landRec = D.LAND_REC;
            if (this._trySuper(false) || this._trySpecial(o, false)) return;
            var pP = inp.pressed(B.P, buf), pK = inp.pressed(B.K, buf);
            if (pP >= 0 && (d === 6 || d === 4) && this.m.throwable(this, o, -1)) {
                inp.consume(B.P, pP);
                this.m.grab(this, o, this.ch.moves.thr, d === 4);
                return;
            }
            if (pP >= 0 || pK >= 0) {
                var useP = pP >= pK, id;
                if (useP) id = d <= 3 ? 'c2p' : d === 6 ? 'f6p' : 'p1';
                else id = d === 3 ? 'c3k' : d <= 3 ? 'c2k' : d === 6 ? 'f6k' : 'k1';
                inp.consume(useP ? B.P : B.K, useP ? pP : pK);
                this.start(this.ch.moves[id]);
                return;
            }
            if (d >= 7) { this.jdir = d === 9 ? 1 : d === 7 ? -1 : 0; this._set(S.PREJUMP); return; }
            if (d <= 3) { if (this.st !== S.CROUCH) this._set(S.CROUCH); return; }
            if (d === 6) { if (this.st !== S.WALKF) this._set(S.WALKF); return; }
            if (d === 4) {
                var g = this.m.threat(this, o) ? S.GUARD : S.WALKB;
                if (this.st !== g) this._set(g);
                return;
            }
            if (this.st !== S.IDLE) this._set(S.IDLE);
        },

        _slot: function () {
            var d = this.inp.rel(this.face);
            return d >= 7 ? 'u' : d === 2 ? 'd' : (d === 6 || d === 3) ? 'f' : (d === 4 || d === 1) ? 'b' : 'n';
        },

        _bySlot: function (slot) {
            var l = this.ch.spList;
            for (var i = 0; i < l.length; i++) if (l[i].sp === slot) return l[i];
            return null;
        },

        _spOk: function (sp) { return !(sp.proj && this.projOn); },

        /** Chiêu bằng lệnh tay + nút, hoặc nút S + hướng. cancel: chỉ tính lần bấm sau khi đòn hiện tại bắt đầu. */
        _trySpecial: function (o, cancel) {
            var inp = this.inp, l = this.ch.spList, buf = this._buf(cancel), since = cancel ? this.mvT0 - 1 : undefined, ft;
            for (var i = 0; i < l.length; i++) {
                var sp = l[i];
                if (!sp.btnMask || (ft = inp.pressed(sp.btnMask, buf, since)) < 0) continue;
                if (!inp.motion(sp.cmd, this.face) || !this._spOk(sp)) continue;
                inp.consume(sp.btnMask, ft);
                this.start(sp);
                return true;
            }
            if ((ft = inp.pressed(B.S, buf, since)) >= 0) {
                var s2 = this._bySlot(this._slot());
                if (!s2 || !this._spOk(s2)) s2 = this._bySlot('n');
                inp.consume(B.S, ft);
                if (s2 && this._spOk(s2)) { this.start(s2); return true; }
            }
            return false;
        },

        _trySuper: function (cancel) {
            if (this.meter < D.SUPER_COST) return false;
            var inp = this.inp, su = this.ch.supMove, buf = this._buf(cancel), since = cancel ? this.mvT0 - 1 : undefined;
            var ft = inp.pressed(B.X, buf, since);
            if (ft < 0 && (ft = inp.pressed(su.btnMask, buf, since)) >= 0 && !inp.motion('236236', this.face)) ft = -1;
            if (ft < 0) return false;
            inp.consume(B.X | su.btnMask, ft);
            this.meter -= D.SUPER_COST;
            this.start(su);
            this.m.superFlash(this);
            return true;
        },

        /** Hạn đệm nút: lúc huỷ / nối chuỗi cộng thêm số khung đã khựng (bấm trong lúc khựng trúng đòn vẫn ăn). */
        _buf: function (cancel) { return D.BTN_BUF + (cancel ? this.frozen : 0); },

        _airThink: function () {
            if (this.airAtk) return;
            var inp = this.inp, pP = inp.pressed(B.P, D.BTN_BUF), pK = inp.pressed(B.K, D.BTN_BUF);
            if (pP < 0 && pK < 0) return;
            var useP = pP >= pK;
            inp.consume(useP ? B.P : B.K, useP ? pP : pK);
            this.airAtk = 1;
            this.start(this.ch.moves[useP ? 'jp' : 'jk']);
        },

        _moveThink: function (o) {
            var mv = this.mv, f = this.mf, inp = this.inp, buf = this._buf(true);
            var open = (this.hitDone || (mv.cancelFrom && f >= mv.cancelFrom)) && f <= mv.T1 + D.CANCEL_REC;
            if (open && !mv.super) {
                if (mv.normal || mv.cancelFrom) {
                    if (this._trySuper(true) || this._trySpecial(o, true)) return;
                    // nối chuỗi nhận mọi lần bấm từ lúc đòn này ra (bấm dồn trên cảm ứng vẫn ra đủ chuỗi)
                    var cf, cb = Math.max(buf, inp.t - this.mvT0 + 2);
                    if (mv.chain && (cf = inp.pressed(mv.btnMask, cb, this.mvT0 - 1)) >= 0) {
                        inp.consume(mv.btnMask, cf);
                        this.start(this.ch.moves[mv.chain]);
                        return;
                    }
                    if (mv.cancelFrom && (cf = inp.pressed(B.P, cb, this.mvT0 - 1)) >= 0) {
                        inp.consume(B.P, cf);
                        this.start(this.ch.moves.p3);
                        return;
                    }
                } else if (mv.special && this.hitDone && this._trySuper(true)) return;
            }
            if (f >= mv.TOT && !(this.y > 0)) this._endMove();
        },

        _endMove: function () {
            var d = this.inp.rel(this.face);
            this.mv = null;
            if (this.y > 0) { this.airAtk = 1; this._set(S.AIR); this.anim = 'fall'; }
            else if (d <= 3) this._set(S.CROUCH);
            else this._set(S.IDLE);
        },

        /** Bắt đầu đòn / chiêu. */
        start: function (mv) {
            var air = this.y > 0;
            this.st = S.MOVE; this.sf = 0; this.af = 0;
            this.mv = mv; this.mf = 0; this.mvT0 = this.inp.t;
            this.hitDone = 0; this.hitN = 0; this.lastHitF = -99; this.frozen = 0;
            this.armorLeft = mv.armor ? mv.armor[2] : 0;
            this.anim = mv.anim;
            if (!air) this.vx = 0;
            if (mv.special) this.meter = Math.min(D.METER_MAX, this.meter + (mv.super ? 0 : 6));
            this.m.ev('move', this.idx, this.x, this.y, mv.special ? (mv.super ? 3 : 2) : 1);
        },

        _jump: function () {
            var j = this.ch.jump;
            this.vy = j[0];
            this.vx = this.jdir * this.face * j[2];
            this.y = 0.01;
            this.airAtk = 0;
            this._set(S.AIR);
            this.m.ev('jump', this.idx, this.x, 0, 0);
        },

        _dizzyCheck: function () {
            if (this.stun < D.STUN_MAX) return false;
            this.stun = 0;
            this.dizzyT = D.DIZZY;
            this._set(S.DIZZY);
            this.m.ev('dizzy', this.idx, this.x, this.y + 200, 0);
            return true;
        },

        // ------------------------------------------------------------ trôi khung + vật lý
        tick: function (o) {
            this.sf++; this.af++;
            if (this.throwInv > 0) this.throwInv--;
            if (this.stunCool > 0) this.stunCool--;
            else if (this.stun > 0) this.stun = Math.max(0, this.stun - 0.25);
            var st = this.st, ch = this.ch;
            if (st !== S.HIT && st !== S.LAUNCH && st !== S.LOCKED && st !== S.DIZZY && st !== S.THROWN && st !== S.KD) {
                this.combo = 0; this.comboDmg = 0;
            }
            if (st !== S.LAUNCH) this.juggle = 0;
            switch (st) {
                case S.WALKF: this.vx = ch.walkF * this.face; break;
                case S.WALKB: this.vx = -ch.walkB * this.face; break;
                case S.MOVE: this._moveTick(o); break;
                case S.HIT: this.hitstun--; this.vx = 0; break;
                case S.BLOCK: this.blockstun--; this.vx = 0; break;
                case S.KD: this.kdT--; this.vx = 0; break;
                case S.DIZZY: this.dizzyT--; this.vx = 0; break;
                case S.THROWING: this._throwTick(o); break;
                case S.LOCKING: this._lockTick(o); break;
                case S.AIR: case S.LAUNCH: break;
                default: if (this.y <= 0) this.vx = 0;
            }
            // vật lý
            if (this.y > 0 || this.vy > 0) {
                var g = st === S.LAUNCH || st === S.KO ? 0.7 : ch.jump[1];
                var seg = st === S.MOVE ? this._seg() : null;
                if (!(seg && seg[3])) this.vy -= g;
                this.x += this.vx;
                this.y += this.vy;
                if (this.y <= 0) { this.y = 0; this.vy = 0; this._land(); }
            } else {
                this.x += this.vx;
            }
            if (this.pvx) {
                this.x += this.pvx;
                this.pvx *= 0.8;
                if (Math.abs(this.pvx) < 0.15) this.pvx = 0;
            }
        },

        _seg: function () {
            var s = this.mv.mv;
            if (!s) return null;
            for (var i = 0; i < s.length; i++) if (this.mf >= s[i][0] && this.mf <= s[i][1]) return s[i];
            return null;
        },

        _moveTick: function (o) {
            var mv = this.mv;
            this.mf++;
            var seg = this._seg();
            if (seg) {
                this.vx = seg[2] * this.face;
                if (seg[3]) { this.vy = seg[3]; if (this.y <= 0) this.y = 0.01; }
            } else if (this.y <= 0) this.vx = 0;
            if (mv.proj && this.mf === mv.T0 + 1) this.m.spawnProj(this, mv.proj);
            if (mv.tele && this.mf === mv.tele.at) {
                var lim = D.STAGE_HALF - 40, nx = o.x - o.face * mv.tele.behind;
                if (nx < -lim || nx > lim) nx = o.x + o.face * mv.tele.behind;
                this.x = Math.max(-lim, Math.min(lim, nx));
                this.face = o.x >= this.x ? 1 : -1;
                this.m.ev('tele', this.idx, this.x, this.y, 0);
            }
        },

        _land: function () {
            var st = this.st;
            if (st === S.LAUNCH || st === S.KO) {
                if (this.ko) { this._set(S.KO); this.m.ev('down', this.idx, this.x, 0, 1); return; }
                if (this.airReset) { this.airReset = 0; this.landRec = 6; this._set(S.LAND); return; }
                this.kdT = D.KD_TIME;
                this._set(S.KD);
                this.m.ev('down', this.idx, this.x, 0, 0);
                return;
            }
            if (st === S.MOVE) {
                this.landRec = this.mv.air && this.mv.special ? 12 : D.LAND_REC;
                this.mv = null;
            } else this.landRec = D.LAND_REC;
            this.vx = 0;
            this._set(S.LAND);
            this.m.ev('land', this.idx, this.x, 0, 0);
        },

        _throwTick: function (o) {
            var gap = (this.ch.pushW + o.ch.pushW) / 2 - 6;
            if (this.sf < this.holdT) {
                o.x = this.x + this.face * gap;
                o.y = 0;
            } else if (this.sf === this.holdT) {
                this.m.throwHit(this, o);
            } else if (this.sf >= this.holdT + 16) {
                this.mv = null;
                this._set(S.IDLE);
            }
        },

        _lockTick: function (o) {
            var L = this.mv.lock;
            this.lockT++;
            while (this.lockI < L.hits.length && this.lockT >= L.hits[this.lockI][0]) {
                var h = L.hits[this.lockI++];
                this.m.lockHit(this, o, h[1], this.lockI === L.hits.length);
            }
            if (this.lockI >= L.hits.length && this.lockT >= L.end + 24) { this.mv = null; this._set(S.IDLE); }
        },

        // ------------------------------------------------------------ hộp (toạ độ thế giới [x0, y0, x1, y1])
        world: function (b, out) {
            var cx = this.x + this.face * b[0];
            out[0] = cx - b[2] / 2; out[1] = this.y + b[1] - b[3] / 2;
            out[2] = cx + b[2] / 2; out[3] = this.y + b[1] + b[3] / 2;
            return out;
        },

        /** Hộp thân bị đánh. proj = đang xét đạn. false = bất tử lúc này. */
        hurt: function (out, proj) {
            var st = this.st, mv = this.mv, f = this.mf;
            if (st === S.KD || st === S.GETUP || st === S.THROWN || st === S.LOCKED || st === S.KO || st === S.INTRO ||
                st === S.WIN || st === S.LOSE || st === S.THROWING || st === S.LOCKING) return false;
            var b;
            if (st === S.MOVE) {
                if (mv.inv && f >= mv.inv[0] && f <= mv.inv[1]) return false;
                if (proj && mv.pinv && f >= mv.pinv[0] && f <= mv.pinv[1]) return false;
            }
            if (this.y > 0 || st === S.AIR || st === S.LAUNCH) b = this.ch.hurtAir;
            else if (this.crouching()) b = this.ch.hurtCrouch;
            else b = this.ch.hurtStand;
            if (st === S.MOVE && mv.duck && f >= mv.duck[0] && f <= mv.duck[1]) b = this.ch.hurtCrouch;
            this.world(b, out);
            return true;
        },

        /** Tay / chân đang vươn ra cũng bị đánh (từ khung ra đòn tới hết pha hồi) — đánh hụt thì bị trừng phạt. */
        limb: function (out) {
            if (this.st !== S.MOVE || !this.mv.hb || this.mf <= this.mv.T0) return false;
            var mv = this.mv, f = this.mf;
            if (mv.inv && f >= mv.inv[0] && f <= mv.inv[1]) return false;
            var b = mv.hb, cx = this.x + this.face * b[0];
            out[0] = cx - b[2] * 0.4; out[2] = cx + b[2] * 0.4;
            out[1] = this.y + b[1] - b[3] * 0.4; out[3] = this.y + b[1] + b[3] * 0.4;
            return true;
        },

        /** Hitbox đang có hiệu lực khung này. */
        hitbox: function (out) {
            if (this.st !== S.MOVE) return false;
            var mv = this.mv, f = this.mf;
            if (!mv.hb || f <= mv.T0 || f > mv.T1) return false;
            if (this.hitDone && !(mv.multi && f - this.lastHitF >= mv.multi)) return false;
            this.world(mv.hb, out);
            return true;
        },

        solid: function () {
            var st = this.st;
            if (st === S.THROWN || st === S.LOCKED || st === S.KO || st === S.KD) return false;
            if (st === S.MOVE && this.mv.noPush && this.mf >= this.mv.noPush[0] && this.mf <= this.mv.noPush[1]) return false;
            return true;
        }
    };
})();

// ==================================================================== trận đấu
var PFMatch = function (chA, chB, opts) {
    opts = opts || {};
    this.f = [new PFFighter(this, 0), new PFFighter(this, 1)];
    this.f[0].setChar(chA);
    this.f[1].setChar(chB);
    this.training = !!opts.training;
    this.stage = opts.stage || this.f[1].ch.stage;
    this.proj = [];
    for (var i = 0; i < 4; i++) this.proj.push({ on: false, own: null, x: 0, y: 0, vx: 0, vy: 0, g: 0, w: 0, h: 0, life: 0, t: 0,
        cool: 0, hits: 0, d: null, face: 1 });
    this.evs = [];
    for (var j = 0; j < 32; j++) this.evs.push({ k: '', i: 0, x: 0, y: 0, v: 0 });
    this.evN = 0;
    this.bA = [0, 0, 0, 0]; this.bB = [0, 0, 0, 0]; this.bH = [0, 0, 0, 0]; this.bL = [0, 0, 0, 0]; this.bP = [0, 0, 0, 0];
    this.round = 0;
    this.over = -1;          // -1 đang đấu; 0 / 1 người thắng; 2 hoà (arcade: người chơi thua)
    this.frame = 0;
    this._newRound();
};

PFMatch.R = { INTRO: 0, FIGHT: 1, KO: 2, TIME: 3, OVER: 4 };

(function () {
    var S = PFFighter.S, D = PFData, R = PFMatch.R;

    function overlap(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }

    PFMatch.prototype = {
        _newRound: function () {
            this.round++;
            this.state = R.INTRO; this.t = 0;
            this.time = D.ROUND_TIME; this.timeF = 0;
            this.flash = 0; this.flashBy = -1;
            this.winner = -1;
            this.f[0].resetRound(-170, 1);
            this.f[1].resetRound(170, -1);
            this.mid = 0;
            for (var i = 0; i < this.proj.length; i++) this.proj[i].on = false;
            if (this.training) { this.f[0].meter = D.METER_MAX; this.f[1].meter = D.METER_MAX; }
        },

        ev: function (k, i, x, y, v) {
            if (this.evN >= this.evs.length) return;
            var e = this.evs[this.evN++];
            e.k = k; e.i = i; e.x = x; e.y = y; e.v = v;
        },

        superFlash: function (f) {
            this.flash = D.SUPER_FLASH;
            this.flashBy = f.idx;
            this.ev('super', f.idx, f.x, f.y + 120, 0);
        },

        /** Một khung. dir* = hướng tuyệt đối numpad (6 = phải), btn* = bitmask P 1 / K 2 / S 4 / X 8. */
        step: function (dA, bA, dB, bB) {
            var A = this.f[0], Bf = this.f[1];
            this.frame++;
            this.evN = 0;
            A.inp.push(dA, bA);
            Bf.inp.push(dB, bB);
            if (this.state === R.OVER) return;
            if (this.flash > 0) { this.flash--; return; }
            var fa = A.hitstop > 0, fb = Bf.hitstop > 0;
            if (fa) { A.hitstop--; A.frozen++; }
            if (fb) { Bf.hitstop--; Bf.frozen++; }
            var ctl = this.state === R.FIGHT;
            if (ctl) {
                if (!fa) A.think(Bf);
                if (!fb) Bf.think(A);
            }
            if (!fa) A.tick(Bf);
            if (!fb) Bf.tick(A);
            this._push();
            this._walls();
            this._faces();
            if (ctl) this._collide();
            this._projTick(ctl);
            this._round();
        },

        // ------------------------------------------------------------ thân / tường / quay mặt
        _push: function () {
            var A = this.f[0], Bf = this.f[1];
            if (!A.solid() || !Bf.solid()) return;
            var a0 = A.y, a1 = A.y + A.ch.pushH * (A.y > 0 ? 0.7 : 1), b0 = Bf.y, b1 = Bf.y + Bf.ch.pushH * (Bf.y > 0 ? 0.7 : 1);
            if (a0 >= b1 || b0 >= a1) return;
            var dx = Bf.x - A.x, minD = (A.ch.pushW + Bf.ch.pushW) / 2, ov = minD - Math.abs(dx);
            if (ov <= 0) return;
            var s = dx > 0 ? 1 : dx < 0 ? -1 : A.face;
            var W = D.STAGE_HALF - 30;
            var ax = A.x - s * ov / 2, bx = Bf.x + s * ov / 2;
            if (ax < -W) { bx += -W - ax; ax = -W; } else if (ax > W) { bx -= ax - W; ax = W; }
            if (bx < -W) { ax += -W - bx; bx = -W; } else if (bx > W) { ax -= bx - W; bx = W; }
            A.x = ax; Bf.x = bx;
        },

        _walls: function () {
            var A = this.f[0], Bf = this.f[1], W = D.STAGE_HALF - 30;
            A.x = Math.max(-W, Math.min(W, A.x));
            Bf.x = Math.max(-W, Math.min(W, Bf.x));
            var dx = Bf.x - A.x, ad = Math.abs(dx);
            if (ad > D.MAX_SEP) {
                var ex = ad - D.MAX_SEP, s = dx > 0 ? 1 : -1;
                var aAway = -s * (A.vx + A.pvx) > 0, bAway = s * (Bf.vx + Bf.pvx) > 0;
                if (aAway && !bAway) A.x += s * ex;
                else if (bAway && !aAway) Bf.x -= s * ex;
                else { A.x += s * ex / 2; Bf.x -= s * ex / 2; }
            }
            this.mid = (A.x + Bf.x) / 2;
        },

        _faces: function () {
            for (var i = 0; i < 2; i++) {
                var f = this.f[i], o = this.f[1 - i], st = f.st;
                if (f.y > 0) continue;
                if (st === S.IDLE || st === S.WALKF || st === S.WALKB || st === S.CROUCH || st === S.GUARD || st === S.LAND ||
                    st === S.PREJUMP || st === S.INTRO || (st === S.GETUP && f.sf >= D.GETUP - 1)) {
                    var dx = o.x - f.x;
                    if (dx > 1 && f.face < 0) f.face = 1;
                    else if (dx < -1 && f.face > 0) f.face = -1;
                }
            }
        },

        /** Mép tường (bị đẩy lùi thì người đánh lùi thay). */
        cornered: function (f, away) {
            var W = D.STAGE_HALF - 32;
            if (away > 0 && f.x >= W) return true;
            if (away < 0 && f.x <= -W) return true;
            var o = this.f[1 - f.idx];
            return Math.abs(f.x - o.x) >= D.MAX_SEP - 2 && (f.x - o.x) * away > 0;
        },

        /** Đối thủ đang đe doạ (đòn đang khởi động / ra trong tầm, hoặc đạn bay tới gần) — giữ lùi = đứng thủ, không lùi. */
        threat: function (f, o) {
            var dist = Math.abs(o.x - f.x);
            if (o.st === S.MOVE && o.mv.hb && o.mf <= o.mv.T1 && dist < o.mv.reach + 60) return true;
            for (var i = 0; i < this.proj.length; i++) {
                var p = this.proj[i];
                if (p.on && p.own !== f && Math.abs(p.x - f.x) < 260 && (f.x - p.x) * p.vx > 0) return true;
            }
            return false;
        },

        // ------------------------------------------------------------ ném
        throwable: function (att, def, range) {
            var st = def.st;
            if (def.y > 0 || att.y > 0 || def.throwInv > 0) return false;
            if (st === S.HIT || st === S.BLOCK || st === S.LAUNCH || st === S.KD || st === S.GETUP || st === S.THROWN ||
                st === S.LOCKED || st === S.KO || st === S.THROWING || st === S.LOCKING || st === S.INTRO) return false;
            if (st === S.MOVE && def.mv.inv && def.mf >= def.mv.inv[0] && def.mf <= def.mv.inv[1]) return false;
            var dx = def.x - att.x;
            if (dx * att.face < -10) return false;
            if (range < 0) return Math.abs(dx) - (att.ch.pushW + def.ch.pushW) / 2 <= D.THROW_RANGE;
            return Math.abs(dx) <= range * att.ch.size;
        },

        grab: function (att, def, mv, back) {
            if (mv.lock) { this._lock(att, def, mv); return; }
            var g = mv.grab;
            att.mv = mv;
            att.st = S.THROWING; att.sf = 0; att.af = 0; att.anim = mv.id === 'thr' ? 'throw' : mv.anim;
            att.holdT = g.hold; att.grabDmg = g.dmg; att.tossBack = back ? 1 : 0; att.vx = 0;
            def.mv = null; def.vx = 0; def.vy = 0; def.y = 0; def.pvx = 0;
            def._set(S.THROWN);
            this.ev('grab', att.idx, (att.x + def.x) / 2, 120, 0);
        },

        throwHit: function (att, def) {
            var dmg = att.grabDmg, toss = att.tossBack ? -1 : 1;
            def.hp = Math.max(0, def.hp - dmg);
            def.combo = 1; def.comboDmg = dmg;
            if (att.tossBack) def.x = att.x - att.face * 50;
            def.vx = att.face * toss * 4.5; def.vy = 7; def.y = 0.01;
            def.juggle = 9; def.airReset = 0;
            if (def.hp <= 0) def.ko = 1;
            def._set(S.LAUNCH);
            if (att.tossBack) att.face = -att.face;
            att.meter = Math.min(D.METER_MAX, att.meter + 10);
            att.hitstop = def.hitstop = 10;
            this.ev('hit', att.idx, def.x, 90, 3);
        },

        // ------------------------------------------------------------ tuyệt chiêu khoá
        _lock: function (att, def, mv) {
            att.mv = mv;                                         // đổi đòn cùng khung có thể đã xoá att.mv -> dùng mv giữ lại
            att._set(S.LOCKING);
            att.anim = 'sup';
            att.lockT = 0; att.lockI = 0; att.vx = 0;
            def.mv = null; def.vx = 0; def.vy = 0; def.y = 0; def.pvx = 0;
            def._set(S.LOCKED);
            var W = D.STAGE_HALF - 30;
            def.x = Math.max(-W, Math.min(W, att.x + att.face * mv.lock.gap));
            att.x = def.x - att.face * mv.lock.gap;
            this.ev('lock', att.idx, def.x, 120, 0);
        },

        lockHit: function (att, def, dmg, last) {
            def.combo++;
            def.comboDmg += dmg;
            def.hp = Math.max(0, def.hp - dmg);
            this.ev('hit', att.idx, def.x, 120, last ? 4 : 2);
            if (last) {
                def.vx = att.face * 5; def.vy = 9; def.y = 0.01; def.juggle = 9; def.airReset = 0;
                if (def.hp <= 0) def.ko = 1;
                def._set(S.LAUNCH);
                att.hitstop = def.hitstop = 16;
            } else {
                att.hitstop = def.hitstop = 4;
            }
        },

        // ------------------------------------------------------------ va chạm
        _collide: function () {
            var A = this.f[0], Bf = this.f[1];
            var rA = this._probe(A, Bf, this.bA), rB = this._probe(Bf, A, this.bB);
            if (rA === 2 && rB === 2) {                         // cùng ném: gỡ nhau ra
                A.pvx = -A.face * 6; Bf.pvx = -Bf.face * 6; A.hitDone = 1; Bf.hitDone = 1;
                this.ev('tech', 0, this.mid, 120, 0);
                return;
            }
            var mA = A.mv, mB = Bf.mv;                           // giữ lại: đòn trúng trước xoá mv của người kia (đổi đòn)
            if (rA === 2 && rB !== 1) this.grab(A, Bf, mA, false);
            if (rB === 2 && rA !== 1) this.grab(Bf, A, mB, false);
            if (rA === 1) this.hit(A, Bf, mA, null);
            // A vừa khoá Bf bằng tuyệt chiêu thì đòn của Bf cùng khung không còn (đang bị khoá)
            if (rB === 1 && Bf.st !== S.LOCKED) this.hit(Bf, A, mB, null);
        },

        /** 0 không gì, 1 đòn chạm thân, 2 nắm được (chiêu ném). */
        _probe: function (att, def, hb) {
            if (att.st !== S.MOVE) return 0;
            var mv = att.mv;
            if (mv.grab && !att.hitDone && att.mf > mv.T0 && att.mf <= mv.T1) {
                if (this.throwable(att, def, mv.grab.range)) return 2;
                return 0;
            }
            if (!att.hitbox(hb)) return 0;
            if (def.hurt(this.bH, false) && overlap(hb, this.bH)) return 1;
            if (def.limb(this.bL) && overlap(hb, this.bL)) return 1;
            return 0;
        },

        _canBlock: function (def, sx, lvl) {
            var st = def.st;
            if (def.y > 0) return false;
            if (!(st === S.IDLE || st === S.WALKB || st === S.GUARD || st === S.CROUCH || st === S.BLOCK ||
                  (st === S.LAND && def.sf >= def.landRec))) return false;
            var a = def.inp.abs, hx = (a === 1 || a === 4 || a === 7) ? -1 : (a === 3 || a === 6 || a === 9) ? 1 : 0;
            var away = def.x > sx ? 1 : def.x < sx ? -1 : -def.face;
            if (hx !== away) return false;
            var low = a <= 3;
            if (lvl === 'L' && !low) return false;
            if (lvl === 'H' && low) return false;
            return true;
        },

        /** Đòn (mv) hoặc đạn (p) của att chạm def. Trả true nếu có tác dụng (trúng / đỡ / bắt / gỡ). */
        hit: function (att, def, mv, p) {
            var src = mv || p.d, lvl = src.lvl || 'M', sx = p ? p.x : att.x;
            if (def.st === S.LAUNCH && (p || !mv.jug || def.juggle >= 2)) return false;
            if (mv) { att.hitDone = 1; att.lastHitF = att.mf; att.hitN++; }
            var away = def.x > sx ? 1 : def.x < sx ? -1 : att.face;
            // đỡ bằng tay không (counter) — Feng
            var dm = def.st === S.MOVE ? def.mv : null;
            if (dm && dm.counter && def.mf >= dm.counter.from && def.mf <= dm.counter.to) {
                this.ev('parry', def.idx, def.x + def.face * 40, 130, 0);
                if (mv) att.hitstop = 22;
                def.hitstop = 4;
                if (!p || Math.abs(att.x - def.x) < 170) {
                    def.face = att.x >= def.x ? 1 : -1;
                    def.start(def.ch.moves[dm.counter.move]);
                }
                return true;
            }
            var blocked = this._canBlock(def, sx, lvl);
            if (blocked) {
                var chip = src.chip || (mv && mv.super ? Math.round(src.dmg * 0.25) : 0);
                def.low = def.inp.abs <= 3 ? 1 : 0;
                def.blockstun = src.bs || 12;
                def._set(S.BLOCK);
                def.vx = 0;
                if (chip) def.hp = Math.max(0, def.hp - chip);
                if (this.cornered(def, away) && mv) att.pvx = -away * (src.push || 6);
                else def.pvx = away * (src.push || 6);
                def.hitstop = 7;
                if (mv) att.hitstop = 7;
                att.meter = Math.min(D.METER_MAX, att.meter + 3);
                def.meter = Math.min(D.METER_MAX, def.meter + 2);
                this.ev('block', def.idx, def.x - away * 30, 120, 0);
                if (def.hp <= 0) this._koLaunch(att, def, away);
                return true;
            }
            // giáp: nhận sát thương, không khựng
            if (dm && dm.armor && def.mf >= dm.armor[0] && def.mf <= dm.armor[1] && def.armorLeft > 0) {
                def.armorLeft--;
                def.hp = Math.max(0, def.hp - src.dmg);
                def.hitstop = 10;
                if (mv) att.hitstop = 10;
                this.ev('armor', def.idx, def.x, 120, 0);
                if (def.hp <= 0) this._koLaunch(att, def, away);
                return true;
            }
            if (mv && mv.lock) { this._lock(att, def, mv); return true; }
            // trúng
            var counter = dm && def.mf <= dm.T0 ? 1 : 0;
            def.combo++;
            var n = def.combo, scale = n <= 2 ? 1 : Math.max(mv && mv.super ? 0.5 : 0.35, 1 - 0.12 * (n - 2));
            var dmg = Math.round(src.dmg * scale * (counter ? 1.15 : 1));
            var wasDizzy = def.st === S.DIZZY;
            def.hp = Math.max(0, def.hp - dmg);
            def.comboDmg += dmg;
            if (wasDizzy) def.stun = 0;
            else { def.stun += dmg * 0.24; def.stunCool = 90; }
            att.meter = Math.min(D.METER_MAX, att.meter + (mv && mv.normal ? 8 : 12));
            def.meter = Math.min(D.METER_MAX, def.meter + Math.round(dmg * 0.1));
            var stop = dmg < 40 ? 8 : dmg < 75 ? 10 : 12;
            var wasLow = def.crouching() ? 1 : 0;
            def.mv = null; def.pvx = 0;
            if (def.hp <= 0) {
                this._koLaunch(att, def, away);
                stop = 24;
            } else if (def.y > 0 || src.kd || def.st === S.LAUNCH || def.st === S.AIR) {
                var trip = src.kd && lvl === 'L' && def.y <= 0;
                def.vx = away * (trip ? 1.5 : src.kd ? 3.5 : 2.5);
                def.vy = trip ? 4.5 : src.kd ? 8 : 6;
                def.airReset = (!src.kd && dmg < 45 && def.y > 0) ? 1 : 0;
                if (def.y <= 0) def.y = 0.01;
                def.juggle++;
                def._set(S.LAUNCH);
            } else {
                def.low = wasLow;
                def.hitstun = (src.hs || 14) + (counter ? 3 : 0);
                def._set(S.HIT);
                def.vx = 0;
                if (this.cornered(def, away) && mv) att.pvx = -away * (src.push || 6);
                else def.pvx = away * (src.push || 6);
            }
            def.hitstop = stop;
            if (mv) att.hitstop = stop;
            this.ev('hit', att.idx, def.x - away * 20, def.y + 120, dmg < 40 ? 1 : dmg < 75 ? 2 : 3);
            if (counter) this.ev('counter', att.idx, def.x, def.y + 200, 0);
            if (def.combo >= 2) this.ev('combo', att.idx, def.x, 0, def.combo);
            return true;
        },

        _koLaunch: function (att, def, away) {
            def.ko = 1;
            def.vx = away * 4.5; def.vy = 9; def.y = Math.max(def.y, 0.01);
            def.mv = null;
            def._set(S.LAUNCH);
            this.ev('ko', def.idx, def.x, 120, 0);
        },

        // ------------------------------------------------------------ đạn
        spawnProj: function (f, d) {
            for (var i = 0; i < this.proj.length; i++) {
                var p = this.proj[i];
                if (p.on) continue;
                p.on = true; p.own = f; p.d = d; p.t = 0; p.cool = 0;
                p.face = f.face;
                p.x = f.x + f.face * 95 * f.ch.size; p.y = d.y;     // trước bàn tay của tư thế chưởng (art 29/10), không lồng vào cánh tay
                p.vx = d.vx * f.face; p.vy = d.vy || 0; p.g = d.g || 0;
                p.w = d.w; p.h = d.h; p.life = d.life; p.hits = d.hits || 1;
                f.projOn = true;
                this.ev('proj', f.idx, p.x, p.y, 0);
                return;
            }
        },

        _projEnd: function (p, why) {
            p.on = false;
            if (p.own) p.own.projOn = false;
            this.ev('pend', p.own ? p.own.idx : 0, p.x, p.y, why);
        },

        _pbox: function (p, out) {
            out[0] = p.x - p.w / 2; out[2] = p.x + p.w / 2; out[1] = p.y - p.h / 2; out[3] = p.y + p.h / 2;
            return out;
        },

        _projTick: function (ctl) {
            var lim = D.STAGE_HALF + 100, i, j, p, q;
            for (i = 0; i < this.proj.length; i++) {
                p = this.proj[i];
                if (!p.on) continue;
                if (this.flash > 0) continue;
                p.t++;
                if (p.cool > 0) p.cool--;
                p.x += p.vx;
                if (p.g) { p.y += p.vy; p.vy -= p.g; if (p.y <= 0) { this._projEnd(p, 0); continue; } }
                if (--p.life <= 0 || p.x < -lim || p.x > lim) { this._projEnd(p, 0); continue; }
            }
            if (!ctl) return;
            for (i = 0; i < this.proj.length; i++) {           // đạn chạm đạn: mỗi bên mất một "mạng"
                p = this.proj[i];
                if (!p.on) continue;
                for (j = i + 1; j < this.proj.length; j++) {
                    q = this.proj[j];
                    if (!q.on || q.own === p.own) continue;
                    if (!overlap(this._pbox(p, this.bA), this._pbox(q, this.bB))) continue;
                    this.ev('clash', 0, (p.x + q.x) / 2, (p.y + q.y) / 2, 0);
                    if (--p.hits <= 0) this._projEnd(p, 1);
                    if (--q.hits <= 0) this._projEnd(q, 1);
                }
            }
            for (i = 0; i < this.proj.length; i++) {
                p = this.proj[i];
                if (!p.on || p.cool > 0) continue;
                var def = this.f[1 - p.own.idx];
                if (!def.hurt(this.bH, true) || !overlap(this._pbox(p, this.bP), this.bH)) continue;
                if (this.hit(p.own, def, null, p)) {
                    p.cool = 14;
                    if (--p.hits <= 0) this._projEnd(p, 2);
                }
            }
        },

        // ------------------------------------------------------------ hiệp đấu
        _round: function () {
            var A = this.f[0], Bf = this.f[1];
            switch (this.state) {
                case R.INTRO:
                    this.t++;
                    if (this.t === 1) this.ev('round', 0, 0, 0, this.round);
                    if (this.t === 50) this.ev('fight', 0, 0, 0, this.round);
                    if (this.t >= D.INTRO) {
                        this.state = R.FIGHT; this.t = 0;
                        A._set(S.IDLE); Bf._set(S.IDLE);
                    }
                    break;
                case R.FIGHT:
                    if (this.training) { this._trainingRefill(); break; }
                    if (this.flash <= 0 && A.hitstop <= 0 && Bf.hitstop <= 0 && ++this.timeF >= D.TICK) {
                        this.timeF = 0;
                        this.time--;
                    }
                    if (A.hp <= 0 || Bf.hp <= 0) {
                        this.state = R.KO; this.t = 0;
                        this.winner = A.hp <= 0 && Bf.hp <= 0 ? 2 : A.hp <= 0 ? 1 : 0;
                        this.ev('roundko', this.winner, 0, 0, 0);
                    } else if (this.time <= 0) {
                        this.state = R.TIME; this.t = 0;
                        var ra = A.hp / A.maxHp, rb = Bf.hp / Bf.maxHp;
                        this.winner = Math.abs(ra - rb) < 1e-6 ? 2 : ra > rb ? 0 : 1;
                        this.ev('timeup', this.winner, 0, 0, 0);
                    }
                    break;
                case R.KO:
                case R.TIME:
                    this.t++;
                    if (this.t === 90) this._poses();
                    if (this.t >= D.KO_WAIT) this._endRound();
                    break;
            }
        },

        _poses: function () {
            for (var i = 0; i < 2; i++) {
                var f = this.f[i];
                if (f.st === S.KO || f.st === S.LAUNCH || f.st === S.KD) continue;
                if (f.y > 0) continue;
                f.mv = null; f.vx = 0;
                f._set(this.winner === i ? S.WIN : S.LOSE);
            }
            if (this.winner < 2 && this.f[this.winner].hp >= this.f[this.winner].maxHp) this.ev('perfect', this.winner, 0, 0, 0);
            this.ev('winpose', this.winner, 0, 0, 0);
        },

        _endRound: function () {
            var A = this.f[0], Bf = this.f[1];
            if (this.winner === 2) { A.wins++; Bf.wins++; }
            else this.f[this.winner].wins++;
            var done = (A.wins >= D.WINS || Bf.wins >= D.WINS) && A.wins !== Bf.wins;
            if (done) { this.over = A.wins > Bf.wins ? 0 : 1; this.state = R.OVER; this.ev('over', this.over, 0, 0, 0); return; }
            if (this.round >= D.MAX_ROUNDS) { this.over = 2; this.state = R.OVER; this.ev('over', 2, 0, 0, 0); return; }
            this._newRound();
        },

        _trainingRefill: function () {
            for (var i = 0; i < 2; i++) {
                var f = this.f[i];
                f.meter = D.METER_MAX;
                if (f.free() && f.sf > 40 && f.hp < f.maxHp) f.hp = f.maxHp;
                if (f.hp <= 0) f.hp = 1;
            }
        },

        /** Tâm khung nhìn (giữa hai võ sĩ, kẹp trong sàn theo nửa bề ngang khung nhìn halfView). */
        camX: function (halfView) {
            var lim = D.STAGE_HALF - halfView;
            return lim <= 0 ? 0 : Math.max(-lim, Math.min(lim, this.mid));
        }
    };
})();
