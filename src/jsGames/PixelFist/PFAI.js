// FILE: src/jsGames/PixelFist/PFAI.js
/**
 * PFAI — máy đánh: mỗi khung đọc PFMatch rồi đặt this.dir (hướng tuyệt đối numpad) + this.btn (bitmask nút), y như một
 * tay cầm. Không đọc trộm tay cầm người chơi, chỉ nhìn trạng thái trên màn (đòn đang ra, đạn, khoảng cách).
 *
 * Độ khó lv 0..1 điều khiển: thời gian phản xạ, tỉ lệ đỡ / đoán đòn thấp-cao, chống nhảy, trừng phạt đòn hụt, giữ chuỗi.
 * Chiêu ra bằng nút S + hướng (giống người chơi cảm ứng) nên mọi võ sĩ dùng chung một bộ não; tính cách lấy từ ch.ai
 * (bal / zone / rush / grab) + tên chiêu chống nhảy / đạn / lao / nắm / phản / né của từng người.
 *
 * Mọi quyết định "một lần cho mỗi sự kiện" (một đòn, một cú nhảy, một viên đạn) để máy không giật qua lại mỗi khung.
 * Không cấp phát gì trong khung chạy.
 */
var PFAI = function (match, idx, level, seed) {
    this.m = match;
    this.idx = idx;
    this.seed = (Math.abs(seed | 0) % 2147483646) + 1;
    this.dir = 5;
    this.btn = 0;
    this.setLevel(level === undefined ? 0.5 : level);
    this._bind();
    this.reset();
};

PFAI.SLOT = { n: 5, f: 6, b: 4, d: 2, u: 8 };

// chuỗi đánh: cặp [hướng tương đối, nút]; hướng 0 = chiêu kết (đổi theo võ sĩ lúc chạy)
PFAI.STR = [
    [5, 1, 5, 1, 5, 1],          // P P P
    [5, 1, 5, 1, 0, 4],          // P P > chiêu
    [5, 2, 5, 2],                // K K
    [5, 2, 0, 4],                // K > chiêu
    [2, 1, 2, 1, 0, 4],          // ngồi P P > chiêu
    [2, 2, 0, 4],                // ngồi K > chiêu
    [3, 2]                       // quét ngã
];

PFAI.I = { WAIT: 0, WALKF: 1, WALKB: 2, GUARD: 3 };

(function () {
    var S = PFFighter.S, D = PFData, B = PFData.BTN, I = PFAI.I, MIR = PFInput.MIRROR;

    function lerp(a, b, t) { return a + (b - a) * t; }

    PFAI.prototype = {
        setLevel: function (lv) {
            lv = Math.max(0, Math.min(1, lv));
            this.lv = lv;
            this.react = Math.round(lerp(16, 4, lv));      // khung từ lúc thấy tới lúc phản ứng
            this.blockP = lerp(0.08, 0.85, lv);
            this.readP = lerp(0.45, 0.95, lv);              // đoán đúng đòn thấp / cao
            this.aaP = lerp(0.1, 0.85, lv);
            this.punishP = lerp(0.15, 0.9, lv);
            this.keepP = lerp(0.45, 1, lv);                 // đánh tiếp chuỗi khi trúng
            this.revP = lerp(0.03, 0.3, lv);                // tung chiêu bất tử lúc dậy
            this.projP = lerp(0.25, 0.75, lv);              // xử lý đạn (nhảy / bắn lại / né) thay vì đứng đỡ
            this.idleK = lerp(2.5, 0.4, lv);                // càng dễ càng hay đứng ngẩn
        },

        _bind: function () {
            var me = this.m.f[this.idx], ch = me.ch, ai = ch.ai || {}, mv = ch.moves;
            this.kind = ai.kind || 'bal';
            this.aa = ai.aa ? mv[ai.aa] : null;
            this.projMv = ai.proj ? mv[ai.proj] : null;
            this.rush = ai.rush ? mv[ai.rush] : null;
            this.grabMv = ai.grab ? mv[ai.grab] : null;
            this.lowMv = ai.low ? mv[ai.low] : null;
            this.counterMv = ai.counter ? mv[ai.counter] : null;
            this.dodge = ai.dodge ? mv[ai.dodge] : null;
            this.tele = ai.tele ? mv[ai.tele] : null;
            // chiêu kết chuỗi: chiêu lao có hitbox > chiêu chống nhảy > đạn
            var e = this.rush && this.rush.hb && !this.rush.grab ? this.rush : (this.aa || this.projMv);
            this.ender = e;
            this.enderDir = e ? PFAI.SLOT[e.sp] : 0;
        },

        reset: function () {
            this.dir = 5; this.btn = 0;
            this.intent = I.WAIT; this.it = 0;
            this.qd = 0; this.qb = 0; this.qn = 0;     // một lệnh đang giữ: hướng tương đối, nút (chỉ khung đầu), số khung
            this.qPressed = 0;
            this.str = null; this.si = 0; this.sWait = 0; this.sMvT0 = -1; this.sBlockOk = false; this.sSuper = false;
            this.oMvKey = -1; this.oMvSeen = 0;
            this.blk = 0; this.blkLow = false;
            this.oAir = false; this.oAirSeen = 0; this.aaMode = 0;
            this.projSeen = [false, false, false, false];
            this.jin = false;
            this.wakeSet = false; this.wakeAct = 0; this.wakeLow = true;
            this.punKey = -1;
            this.oMvDone = false;
            this.landStr = false;
            this.afterHit = false; this.gLow = true;
            this.mash = 0;
        },

        /** Park-Miller (16807 * seed vừa trong số thực 53 bit, không cần Math.imul của ES2015). */
        rnd: function () {
            this.seed = this.seed * 16807 % 2147483647;
            return (this.seed - 1) / 2147483646;
        },

        /** Hướng tương đối (6 = về phía đối thủ) -> tuyệt đối. */
        _abs: function (rel, me) { return me.face > 0 ? rel : MIR[rel]; },

        /** Hướng đỡ tuyệt đối: lùi xa đối thủ (ngồi nếu low). */
        _guardDir: function (me, o, low) {
            var away = me.x > o.x ? 6 : me.x < o.x ? 4 : (me.face > 0 ? 4 : 6);
            return low ? away - 3 : away;
        },

        /** Khoảng từ thân mình tới mép thân đối thủ phía mình — so với reach của đòn. */
        _inRange: function (mv, me, o, slack) {
            if (!mv) return false;
            var d = Math.abs(o.x - me.x) - 34 * o.ch.size;
            return d <= mv.reach + (slack || 0);
        },

        _hold: function (rel, btn, n) { this.qd = rel; this.qb = btn; this.qn = n; this.qPressed = 0; },

        _press: function (me, rel, btn) {
            this.dir = this._abs(rel, me);
            this.btn = btn;
        },

        _startStr: function (k, me, o, blockOk) {
            if (!this.ender && PFAI.STR[k].indexOf(0) >= 0) k = 0;
            this.str = PFAI.STR[k]; this.si = 0; this.sWait = 0; this.sMvT0 = me.mvT0;
            this.sBlockOk = blockOk;
            this.sSuper = me.meter >= D.SUPER_COST && this.rnd() < this.lv;
            this.qn = 0;
            this.intent = I.WAIT; this.it = 0;
        },

        // ------------------------------------------------------------ mỗi khung
        step: function () {
            var m = this.m, me = m.f[this.idx], o = m.f[1 - this.idx];
            this.btn = 0;
            if (m.state !== PFMatch.R.FIGHT) { this.dir = 5; if (m.state === PFMatch.R.INTRO) this.reset(); return; }
            if (m.flash > 0) { if (m.flashBy !== this.idx) this.dir = this._guardDir(me, o, false); return; }
            var st = me.st, dist = Math.abs(o.x - me.x);
            this._watch(me, o, dist);

            if (st === S.DIZZY) {                                     // bấm loạn cho tỉnh
                this.mash++;
                this.dir = (this.mash & 4) ? 4 : 6;
                this.btn = (this.mash & 1) ? B.P : 0;
                return;
            }
            if (st === S.HIT || st === S.LAUNCH || st === S.THROWN || st === S.LOCKED || st === S.KO || st === S.KD) {
                this.str = null; this.qn = 0; this.jin = false; this.afterHit = true;
                this.dir = 5;
                return;
            }
            if (st !== S.GETUP) this.wakeSet = false;
            else { this._wakeup(me, o, dist); return; }
            if (this.landStr && me.y <= 0 && st !== S.AIR && st !== S.MOVE) {     // nhảy vào trúng -> nối chuỗi khi đáp
                this.landStr = false;
                if (o.st === S.HIT) this._startStr(this.ender && this.rnd() < 0.6 ? 1 : 0, me, o, false);
            }
            if (this.str && this._string(me, o)) return;
            if (st === S.MOVE) { this._inMove(me, o); return; }
            if (st === S.AIR || st === S.PREJUMP) { this._air(me, o, dist); return; }
            if (st === S.BLOCK) {
                this.afterHit = true;
                this.dir = this._guardDir(me, o, this.blkLow);
                if (me.blockstun <= 2 && o.st === S.MOVE && o.mf > o.mv.T1 && this.punKey !== o.mvT0) {   // đỡ xong, đối thủ hở
                    this.punKey = o.mvT0;
                    if (this.rnd() < this.punishP) this._punish(me, o, dist);
                }
                return;
            }
            if (!me.free()) { this.dir = 5; return; }
            this._neutral(me, o, dist);
        },

        /** Ghi nhận sự kiện từ đối thủ (đòn mới, cú nhảy mới, đạn mới) để phản ứng sau `react` khung. */
        _watch: function (me, o, dist) {
            if (o.st === S.MOVE && o.mvT0 !== this.oMvKey) { this.oMvKey = o.mvT0; this.oMvSeen = 0; this.oMvDone = false; }
            else this.oMvSeen++;
            var air = o.y > 0;
            if (air && !this.oAir) { this.oAirSeen = 0; this.aaMode = 0; }
            else this.oAirSeen++;
            this.oAir = air;
            if (this.blk > 0) this.blk--;
        },

        // ------------------------------------------------------------ trung lập
        _neutral: function (me, o, dist) {
            if (this.afterHit) {                                     // vừa ăn đòn / đỡ xong: thủ tiếp vài khung (đối thủ hay đè)
                this.afterHit = false;
                if (this.rnd() < this.blockP && dist < 260) {
                    this.str = null; this.qn = 0;
                    this.intent = I.GUARD; this.it = Math.round(lerp(4, 20, this.lv) * (0.5 + this.rnd()));
                    this.gLow = this.rnd() < 0.65;
                }
            }
            if (this._react(me, o, dist)) return;
            if (this.qn > 0) { this._playHold(me); return; }
            if (this.blk > 0) { this.dir = this._guardDir(me, o, this.blkLow); return; }
            if (this.it > 0) { this.it--; this._intentDir(me, o); return; }
            this._choose(me, o, dist);
        },

        _playHold: function (me) {
            this.dir = this._abs(this.qd, me);
            if (!this.qPressed) { this.btn = this.qb; this.qPressed = 1; }
            this.qn--;
        },

        _intentDir: function (me, o) {
            switch (this.intent) {
                case I.WALKF: this.dir = this._abs(6, me); break;
                case I.WALKB: this.dir = this._abs(4, me); break;
                case I.GUARD:
                    if (o.y > 0) this.gLow = false;                  // đòn trên không phải đứng đỡ
                    else if (o.st === S.MOVE && this.oMvSeen >= this.react && o.mv.lvl === 'L') this.gLow = true;
                    this.dir = this._guardDir(me, o, this.gLow);
                    break;
                default: this.dir = 5;
            }
        },

        /** Phản ứng ưu tiên: chống nhảy, đạn, đòn đang tới, trừng phạt đòn hụt. true = đã ra lệnh. */
        _react: function (me, o, dist) {
            // chống nhảy
            if (this.oAir && this.oAirSeen >= this.react) {
                if (this.aaMode === 0) this.aaMode = this.rnd() < this.aaP ? (this.aa ? 1 : 2) : 3;
                var dx = (o.x - me.x) * me.face;
                if (this.aaMode === 1 && dx > -20 && dx < 150 && o.y < 190 && (o.vy < 0 || o.y < 90)) {
                    this.aaMode = 3;
                    if (me.meter >= D.SUPER_COST && this.rnd() < this.lv * 0.4) this._press(me, 5, B.X);
                    else this._press(me, PFAI.SLOT[this.aa.sp], B.S);
                    return true;
                }
                if (this.aaMode === 2 && dist < 260) { this.dir = this._guardDir(me, o, false); return true; }
            }
            // đạn đang bay tới
            var pr = this.m.proj;
            for (var i = 0; i < pr.length; i++) {
                var p = pr[i];
                if (!p.on) { this.projSeen[i] = false; continue; }
                if (p.own === me || this.projSeen[i]) continue;
                var pd = (me.x - p.x) * (p.vx > 0 ? 1 : -1);
                if (pd < 0 || pd > 330) continue;
                if (pd > 330 - this.react * Math.abs(p.vx)) continue;      // chưa kịp thấy
                this.projSeen[i] = true;
                if (this._vsProj(me, o, p, pd)) return true;
            }
            // đòn của đối thủ trong tầm
            if (o.st === S.MOVE && !this.oMvDone && this.oMvSeen >= this.react) {
                var mv = o.mv;
                if (o.mf <= mv.T1 && (mv.hb || mv.grab) && Math.abs(o.x - me.x) < mv.reach + 70) {
                    this.oMvDone = true;
                    return this._vsMove(me, o, mv);
                }
            }
            // đối thủ hụt đòn, đang thu tay
            if (o.st === S.MOVE && o.mf > o.mv.T1 + 1 && o.mv.TOT - o.mf > 6 && this.punKey !== o.mvT0) {
                this.punKey = o.mvT0;
                if (this.rnd() < this.punishP && this._punish(me, o, dist)) return true;
            }
            return false;
        },

        _vsProj: function (me, o, p, pd) {
            if (this.rnd() >= this.projP) {                          // đứng đỡ
                this.blk = Math.ceil(pd / Math.max(1, Math.abs(p.vx))) + 6;
                this.blkLow = p.d && p.d.lvl === 'L';
                this.dir = this._guardDir(me, o, this.blkLow);
                return true;
            }
            var r = this.rnd();
            if (this.dodge && r < 0.45 && pd < 200) { this._press(me, PFAI.SLOT[this.dodge.sp], B.S); return true; }
            if (this.tele && r < 0.4) { this._press(me, PFAI.SLOT[this.tele.sp], B.S); return true; }
            if (this.projMv && !me.projOn && r < 0.75) { this._press(me, PFAI.SLOT[this.projMv.sp], B.S); return true; }
            if (pd > 90 && pd < 260) { this.jin = true; this._hold(9, 0, 6); this._playHold(me); return true; }
            this.blk = 30; this.blkLow = false;
            this.dir = this._guardDir(me, o, false);
            return true;
        },

        _vsMove: function (me, o, mv) {
            if (mv.grab) {                                          // nắm thì nhảy thoát
                if (this.rnd() < this.blockP * 0.7) { this._hold(8, 0, 5); this._playHold(me); return true; }
                return false;
            }
            if (this.counterMv && this.rnd() < this.lv * 0.5 && mv.T0 - o.mf > 2) {
                this._press(me, PFAI.SLOT[this.counterMv.sp], B.S);
                return true;
            }
            if (this.rnd() < this.blockP) {
                var low = mv.lvl === 'L', high = mv.lvl === 'H' || o.y > 0;
                var guess = this.rnd() < this.readP;
                this.blkLow = guess ? (low || (!high && this.rnd() < 0.6)) : !low;
                this.blk = Math.max(8, mv.T1 - o.mf + 10);
                this.dir = this._guardDir(me, o, this.blkLow);
                return true;
            }
            return false;
        },

        /** Đối thủ hở: tuyệt chiêu / chuỗi / chiêu lao. true = đã ra lệnh. */
        _punish: function (me, o, dist) {
            var su = me.ch.supMove;
            if (me.meter >= D.SUPER_COST && this._inRange(su, me, o, 10) && this.rnd() < 0.5 + this.lv * 0.4) {
                this._press(me, 5, B.X);
                return true;
            }
            if (this._inRange(me.ch.moves.p1, me, o, 0)) { this._startStr(this.rnd() < 0.5 ? 1 : 4, me, o, false); return this._string(me, o); }
            if (this.rush && this.rush.hb && this._inRange(this.rush, me, o, -20)) { this._press(me, PFAI.SLOT[this.rush.sp], B.S); return true; }
            if (this._inRange(me.ch.moves.k1, me, o, 0)) { this._startStr(3, me, o, false); return this._string(me, o); }
            return false;
        },

        // ------------------------------------------------------------ chọn ý định
        _choose: function (me, o, dist) {
            var k = this.kind, band = dist < 135 ? 0 : dist < 290 ? 1 : 2, r = this.rnd();
            var w = this._w, n = 0;
            if (!w) w = this._w = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            for (var i = 0; i < w.length; i++) w[i] = 0;
            // 0 đứng, 1 tiến, 2 lùi, 3 thủ, 4 đạn, 5 lao, 6 nhảy vào, 7 chuỗi, 8 ném, 9 nắm, 10 đòn thấp / quét, 11 chọc xa, 12 dịch chuyển, 13 chiêu thấp
            w[0] = this.idleK;
            var canProj = this.projMv && !me.projOn;
            if (band === 2) {
                w[1] = k === 'zone' ? 1 : k === 'bal' ? 4 : 6;
                w[4] = canProj ? (k === 'zone' ? 5 : 2.5) : 0;
                w[6] = k === 'rush' ? 0.6 : 0.3;
                w[2] = k === 'zone' ? 0.5 : 0;
                w[13] = this.lowMv && !me.projOn ? 1.5 : 0;
                w[12] = this.tele ? 0.5 : 0;
            } else if (band === 1) {
                w[1] = k === 'zone' ? 1 : k === 'rush' || k === 'grab' ? 4 : 3;
                w[2] = k === 'zone' ? 2 : 0.4;
                w[3] = 1;
                w[4] = canProj ? (k === 'zone' ? 2.5 : 1) : 0;
                w[5] = this.rush && this._inRange(this.rush, me, o, 0) ? (k === 'rush' ? 2.5 : 1) : 0;
                w[6] = k === 'rush' ? 2 : 1.2;
                w[11] = this._inRange(me.ch.moves.k1, me, o, 10) ? 2 : 0;
                w[12] = this.tele ? 0.7 : 0;
                w[13] = this.lowMv && !me.projOn ? 0.8 : 0;
            } else {
                w[7] = k === 'rush' ? 5 : k === 'zone' ? 3 : 4;
                w[3] = (k === 'zone' ? 2 : 1.5) * (0.4 + this.lv * 1.8);
                w[2] = k === 'zone' ? 2 : 0.6;
                w[8] = this.m.throwable(me, o, -1) ? (k === 'grab' ? 2.5 : 1.3) : 0;
                w[9] = this.grabMv && this._inRange(this.grabMv, me, o, -6) ? 3 : 0;
                w[10] = 1.3;
                w[1] = 0.6;
            }
            for (i = 0; i < w.length; i++) n += w[i];
            r *= n;
            var c = 0;
            for (i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) { c = i; break; } }
            var dur = 8 + Math.floor(this.rnd() * 22);
            switch (c) {
                case 0: this.intent = I.WAIT; this.it = Math.floor(dur * (1.6 - this.lv)); break;
                case 1: this.intent = I.WALKF; this.it = dur; break;
                case 2: this.intent = I.WALKB; this.it = dur >> 1; break;
                case 3: this.intent = I.GUARD; this.it = dur; this.gLow = this.rnd() < 0.65; break;
                case 4: this._hold(PFAI.SLOT[this.projMv.sp], B.S, 1); break;
                case 5: this._hold(PFAI.SLOT[this.rush.sp], B.S, 1); break;
                case 6: this.jin = true; this._hold(9, 0, 6); break;
                case 7: this._startStr(Math.floor(this.rnd() * 6), me, o, this.rnd() < 0.5); this._string(me, o); return;
                case 8: this._hold(6, B.P, 1); break;
                case 9: this._hold(PFAI.SLOT[this.grabMv.sp], B.S, 1); break;
                case 10: this._startStr(this.rnd() < 0.5 ? 6 : 5, me, o, false); this._string(me, o); return;
                case 11: this._hold(this.rnd() < 0.5 ? 6 : 5, B.K, 1); break;
                case 12: this._hold(PFAI.SLOT[this.tele.sp], B.S, 1); break;
                case 13: this._hold(PFAI.SLOT[this.lowMv.sp], B.S, 1); break;
            }
            if (this.qn > 0) this._playHold(me);
            else this._intentDir(me, o);
        },

        // ------------------------------------------------------------ chuỗi đánh (xác nhận trúng rồi mới bấm tiếp)
        /** true = chuỗi còn chạy, đã ra lệnh khung này. */
        _string: function (me, o) {
            var s = this.str, si = this.si;
            if (si === 0) {                                          // bấm đòn đầu
                this._press(me, s[0], s[1]);
                this.si = 2; this.sWait = 0;
                return true;
            }
            var rel = s[si - 2] || this.enderDir;
            // chờ đòn vừa bấm ra (khựng trúng đòn không tính)
            if (me.st !== S.MOVE || me.mvT0 === this.sMvT0) {
                if (me.hitstop <= 0 && ++this.sWait > 8) { this.str = null; return false; }
                this.dir = this._abs(s[si - 1] === B.S ? rel : 5, me);
                return true;
            }
            var mv = me.mv;
            if (mv.special) {                                       // chiêu kết đã ra: tuyệt chiêu nối nếu đủ nộ
                this.dir = 5;
                if (this.sSuper && !mv.super && me.hitDone && o.st === S.HIT && me.meter >= D.SUPER_COST) {
                    this._press(me, 5, B.X); this.str = null; return true;
                }
                if (!this.sSuper || me.mf > mv.T1 + 2) this.str = null;
                return true;
            }
            if (si >= s.length) { this.str = null; return false; }
            if (!me.hitDone) {
                this.dir = 5;
                if (me.mf > mv.T1 + 1) this.str = null;              // hụt: thôi
                return true;
            }
            var onHit = o.st === S.HIT || o.st === S.LAUNCH;
            if ((!onHit && !this.sBlockOk) || (onHit && this.rnd() >= this.keepP && si > 2)) { this.str = null; return false; }
            var d = s[si] || this.enderDir, b = s[si + 1];
            if (b === B.S && !this.ender) { this.str = null; return false; }
            this._press(me, d, b);
            this.sMvT0 = me.mvT0; this.si = si + 2; this.sWait = 0;
            return true;
        },

        _inMove: function (me, o) {
            var mv = me.mv;
            this.dir = 5;
            // chiêu trúng -> tuyệt chiêu nối
            if (mv.special && !mv.super && me.hitDone && o.st === S.HIT && me.meter >= D.SUPER_COST && this.rnd() < this.lv * 0.15) this.btn = B.X;
        },

        _air: function (me, o, dist) {
            this.dir = 5;
            if (this.qn > 0) { this._playHold(me); return; }
            if (!this.jin || me.airAtk || me.st !== S.AIR) return;
            var jk = me.ch.moves.jk;
            if (me.vy < 2 && me.y < 160 && this._inRange(jk, me, o, 30)) {
                this.btn = B.K;
                this.jin = false;
                this.landStr = true;
            }
        },

        _wakeup: function (me, o, dist) {
            if (!this.wakeSet) {
                this.wakeSet = true;
                this.str = null; this.qn = 0; this.jin = false;
                this.wakeAct = this.rnd() < this.revP ? (me.meter >= D.SUPER_COST && this.rnd() < 0.5 ? 2 : 1) : 0;
                this.wakeLow = this.rnd() < 0.6;
            }
            this.dir = this._guardDir(me, o, this.wakeLow);
            if (me.sf >= D.GETUP - 2 && this.wakeAct && dist < 200) {
                if (this.wakeAct === 2) this._press(me, 5, B.X);
                else if (this.aa) this._press(me, PFAI.SLOT[this.aa.sp], B.S);
                this.wakeAct = 0;
            }
        }
    };
})();
