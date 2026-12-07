// FILE: src/jsGames/SandHaul/SHTrack.js
/**
 * Ray thẳng dưới tranh (BQRingTrackCtl chế độ linear, GR 1.4, AUDIT mục B #13-26) — viết lại từ track.gd của Sand Haulers.
 * Xe vào ở mép trái, chạy sang phải 180 px/s, bị tranh hút; xe đầy (filled + đang bay >= cap) trả slot NGAY, tới mép
 * phải thì rời ray x2 tốc độ; xe chưa đầy tới mép phải thì vào hàng chờ cổng (ẩn) rồi vào lại từ trái. x = tâm xe,
 * px thiết kế. Không đụng cc.
 *
 * loop (tự chọn, anh chốt hiển thị vòng oval 12/11 — skin "Sky Sand: Airport Jam"):
 *   'portal' = đúng bản gốc: chưa đầy tới mép phải -> vào hàng chờ ẩn, vào lại ở trái NGAY khi đủ khe;
 *   'oval'   = ray hiện thành vòng oval: đoạn trên (leftX..rightX) là chỗ hút; chưa đầy thì xuống đoạn dưới (RETURN, không
 *              hút) chạy hết return_len px với cruise x return_speed_mult rồi mới vào hàng chờ ở đầu trái. Đây là
 *              ĐỔI LUẬT (máy bay vắng mặt khỏi vùng hút lâu hơn) — số đo + quyết định ở docs/SANDHAUL-KE-HOACH.md.
 * Xe đầy rời ray (EXITING) = máy bay rẽ ra nhánh đường băng đầu phải rồi cất cánh — chỉ là hình (SHBoard), x logic
 * vẫn chạy tới removeX như bản gốc.
 * full_rush_mult (tự chọn, profile live): xe đủ 100 % (filled >= cap, hạt đã đáp hết) chạy cruise x số này tới mép phải
 * (= chỗ rẽ đường băng) thay vì lăn x1 như bản gốc — mockup: đầy là cất cánh ngay. Không vượt xe trước (luật cũ giữ).
 *
 * 'ring' (phương án C, anh chốt 13/11 khuya: "xe đường chính tự tính toán dừng lại nhường đường cho xe mới vào ... mượt mà"):
 *   vòng KHÉP KÍN có chỗ thật từng xe — quãng s (0 = đầu làn trên tại tâm cua trái xl, chiều kim đồng hồ: làn trên ->
 *   cua phải -> làn dưới -> cua trái), chu vi P = 2 (xr - xl) + 2 pi r. Mỗi xe có tốc độ v, tăng tốc ring_accel, phanh
 *   ring_brake, bám xe trước (không vượt, không đè): trên làn trên cách (span hai xe) / 2 như luật gốc, ngoài làn trên cách
 *   theo dài HÌNH (ring_vis_k x span + ring_pad, trong cua x ring_curve_gap_k). Tốc độ đích: làn trên cruise (đầy: x
 *   full_rush_mult), ngoài làn trên cruise x return_speed_mult (trong cua x ring_curve_k); vào đoạn chậm thì phanh trước.
 *   Cổng làn trên (sGate = leftX): như _canEnter gốc — xe chỉ qua cổng khi xe vừa vào làn trên đã đi >= (span + span lớn) / 2.
 *   Xe từ bãi tới (execSlot) ĐỨNG CHỜ ở vạch dừng đường nối (queue, hiện trên màn, FIFO); đầu hàng NHẬP làn dưới tại
 *   sJoin (x = track_join_x) khi: khe phía trước đủ và xe phía sau phanh kịp (v² / 2 phanh + khe) — xe sau tự phanh nhường;
 *   kiểu KHOÁ KÉO: sau một lượt nhập, xe vòng đang tới gần (trong ring_yield_zone px) được đi trước một xe rồi mới nhập
 *   tiếp. Xe nhập bắt đầu từ v = 0 (c.mergeAge: SHBoard vẽ đường cong từ vạch dừng lên làn). Tới chỗ rẽ (rightX) mà đầy
 *   -> EXITING (đường băng), chưa đầy -> chạy tiếp vòng (laps++). Không có hàng chờ ẩn / đường về theo thời gian (ret rỗng).
 */
var SHTrack = (function () {
    var ACTIVE = 0, QUEUED = 1, EXITING = 2, DONE = 3, RETURN = 4;

    function TCar() {}
    TCar.prototype.remaining = function () { return this.cap - this.filled - this.inFlight; };
    TCar.prototype.isFull = function () { return this.filled + this.inFlight >= this.cap; };
    /** Số ghế sáng = ceil(ghế * (filled + đang bay) / cap) (GR 1.4). */
    TCar.prototype.litSeats = function () {
        if (this.cap <= 0) return this.seats;
        return Math.min(this.seats, Math.ceil(this.seats * (this.filled + this.inFlight) / this.cap));
    };

    function Track() {}

    Track.prototype.configure = function (cfg, slots, layout) {
        this.cruise = cfg.cruise_speed;
        this.exitMult = cfg.exit_speed_mult;
        this.ringScale = cfg.ring_car_scale;
        this.spanSmall = cfg.span_small;
        this.spanLarge = cfg.span_large;
        this.largeMin = cfg.large_seats_min;
        this.vipId = cfg.vip_slot_id;
        this.capacity = slots.initial;
        this.maxCapacity = slots.max;
        this.leftX = layout.track_left;
        this.rightX = layout.track_right;
        this.removeX = layout.design_w + layout.track_exit_remove_margin;
        this.loop = cfg.loop === 'oval' || cfg.loop === 'ring' ? cfg.loop : 'portal';
        // đường về đoạn dưới oval = 2 khúc cua bán kính loop_radius + một đoạn thẳng dài bằng đoạn trên; có
        // track_turn_right (v6: nhánh đường băng rẽ TRƯỚC cua phải) thì cộng đoạn trên chạy tiếp rightX -> cua phải và đoạn
        // dưới dài (cua phải - trái)
        this.turnRX = layout.track_turn_right > this.rightX ? layout.track_turn_right : this.rightX;
        this.loopR = layout.track_radius > 0 ? layout.track_radius : (cfg.loop_radius || 70);   // SHBoard đo từ art
        this.returnLen = cfg.return_len > 0 ? cfg.return_len :
            (this.turnRX - this.rightX) + (this.turnRX - this.leftX) + 2 * Math.PI * this.loopR;
        this.rushMult = cfg.full_rush_mult > 0 ? cfg.full_rush_mult : 0;
        this.returnMult = cfg.return_speed_mult > 0 ? cfg.return_speed_mult : 1;
        this.ret = [];       // đang chạy đường về (oval), rx = quãng đã chạy
        this.y = 0;
        this.occupied = 0;
        this.vipCount = 0;
        this.nextSlot = 0;
        this.cars = [];      // ACTIVE + EXITING (trên màn)
        this.queue = [];     // hàng chờ cổng (ẩn)
        this.done = [];      // đã rời màn
        this.tileSands = 2;
        this._uid = 0;
        if (this.loop === 'ring') this._ringSetup(cfg, layout);
        return this;
    };

    // ------------------------------------------------------------------ vòng khép kín 'ring'
    Track.prototype._ringSetup = function (cfg, layout) {
        var r = this.loopR;
        this.xl = layout.track_turn_left > 0 ? layout.track_turn_left : this.leftX;
        this.xr = this.turnRX;
        this.LA = this.xr - this.xl;
        this.P = 2 * this.LA + 2 * Math.PI * r;
        this.sGate = Math.max(0, this.leftX - this.xl);
        this.sFork = this.rightX - this.xl;
        this.joinX = layout.track_join_x > 0 ? layout.track_join_x : (this.xl + this.xr) * 0.5;
        this.sJoin = this.LA + Math.PI * r + (this.xr - this.joinX);
        this.rAcc = cfg.ring_accel || 900;
        this.rBrk = cfg.ring_brake || 1600;
        this.visK = cfg.ring_vis_k || 0.72;
        this.rPad = cfg.ring_pad === undefined ? 14 : cfg.ring_pad;
        this.curveK = cfg.ring_curve_k || 0.85;
        this.curveGapK = cfg.ring_curve_gap_k || 1.2;
        this.yieldZone = cfg.ring_yield_zone || 320;
        this.yieldWait = cfg.ring_yield_wait === undefined ? 0.6 : cfg.ring_yield_wait;
        this.yieldBrk = cfg.ring_yield_brake || 900;
        this.yieldCar = null;            // xe vòng đang phanh nhường cho đầu hàng
        this.passed = true;              // khoá kéo: đã có xe vòng đi qua chỗ nhập từ lượt nhập trước
        this._near = { ahead: null, dA: 0, behind: null, dB: 0 };
        this._bounds = [this.LA, this.LA + Math.PI * r, 2 * this.LA + Math.PI * r, 0, this.sGate];
    };

    /** Quãng từ s0 tiến tới s1 theo chiều chạy (0..P). */
    Track.prototype.ahead = function (s0, s1) {
        var d = s1 - s0;
        while (d < 0) d += this.P;
        while (d >= this.P) d -= this.P;
        return d;
    };

    Track.prototype.onTop = function (s) { return s < this.LA; };
    Track.prototype.inCurve = function (s) {
        var b = this.LA + Math.PI * this.loopR;
        return (s >= this.LA && s < b) || s >= b + this.LA;
    };

    /** Tốc độ đích tại quãng s của xe c. */
    Track.prototype.vCap = function (c, s) {
        if (this.onTop(s)) return this.cruise * (this.rushMult && c.filled >= c.cap ? this.rushMult : 1);
        return this.cruise * this.returnMult * (this.inCurve(s) ? this.curveK : 1);
    };

    /** Khe tối thiểu (quãng) xe b phải giữ sau xe a. */
    Track.prototype.gapOf = function (a, b) {
        if (this.onTop(a.s) && this.onTop(b.s)) return (a.span + b.span) * 0.5;
        var g = this.visK * (a.span + b.span) * 0.5 + this.rPad;
        return this.inCurve(a.s) || this.inCurve(b.s) ? g * this.curveGapK : g;
    };

    /** Xe vòng đứng ngay trước / ngay sau quãng s (bỏ qua xe `skip`): out.ahead / dA, out.behind / dB. */
    Track.prototype.nearAt = function (s, skip, out) {
        out.ahead = null; out.behind = null; out.dA = Infinity; out.dB = Infinity;
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i];
            if (c === skip || c.state !== ACTIVE) continue;
            var da = this.ahead(s, c.s), db = this.ahead(c.s, s);
            if (da < out.dA) { out.dA = da; out.ahead = c; }
            if (db < out.dB) { out.dB = db; out.behind = c; }
        }
        return out;
    };

    Track.prototype._ringPlace = function (c) {
        c.x = this.onTop(c.s) ? this.xl + c.s : -1e5;     // x logic chỉ có nghĩa trên làn trên (hút / búa)
    };

    Track.prototype._updateRing = function (dt) {
        this._releaseFull();
        var cars = this.cars, n = cars.length, i, j, c, keep = [];
        var lim = this._lim || (this._lim = []), vn = this._vn || (this._vn = []), B = this._bounds;
        this._pickYield();
        // 1. tốc độ + quãng được phép đi của từng xe theo chỗ CŨ của xe trước (không ai đè ai sau bước này)
        for (i = 0; i < n; i++) {
            c = cars[i];
            if (c.state !== ACTIVE) continue;
            var lead = null, d = Infinity;
            for (j = 0; j < n; j++) {
                var o = cars[j];
                if (o === c || o.state !== ACTIVE) continue;
                var dd = this.ahead(c.s, o.s);
                if (dd > 0 && dd < d) { d = dd; lead = o; }
            }
            var L = lead ? d - this.gapOf(lead, c) : Infinity;
            // cổng làn trên: xe chưa qua cổng, xe dẫn vừa qua cổng chưa đi đủ khe nhập (_canEnter gốc) -> dừng ở cổng
            if (lead && !(this.onTop(c.s) && c.s >= this.sGate) && this.onTop(lead.s) && lead.s >= this.sGate) {
                var need = (c.span + this.ringScale * this.spanLarge) * 0.5;
                if (lead.s - this.sGate < need) L = Math.min(L, this.ahead(c.s, this.sGate));
            }
            lim[i] = Math.max(0, L);
            var cap = this.vCap(c, c.s);
            if (c === this.yieldCar) {                    // nhường: dừng trước ngã ba, đủ khe cho xe nhập (phanh êm)
                var ly = this.ahead(c.s, this.sJoin) - this.gapOf(this.queue[0] || c, c) - 10;
                if (ly < 0 || ly > this.yieldZone) this.yieldCar = null;
                else cap = Math.min(cap, Math.sqrt(2 * this.yieldBrk * ly));
            }
            // phanh trước khi vào đoạn chậm hơn (cua / làn trên) trong tầm phanh
            for (j = 0; j < B.length; j++) {
                var db2 = this.ahead(c.s, B[j]);
                if (db2 > 0 && db2 < 260) {
                    var vz = this.vCap(c, (B[j] + 0.5) % this.P);
                    cap = Math.min(cap, Math.sqrt(vz * vz + 2 * this.rBrk * db2));
                }
            }
            var v = c.v || 0;
            v = v < cap ? Math.min(cap, v + this.rAcc * dt) : Math.max(cap, v - this.rBrk * dt);
            vn[i] = Math.min(v, Math.sqrt(2 * this.rBrk * lim[i]));
        }
        // 2. đi + rẽ đường băng
        for (i = 0; i < n; i++) {
            c = cars[i];
            if (c.state === EXITING) {
                c.x += dt * this.cruise * this.exitMult;
                if (c.x > this.removeX) { c.state = DONE; this.done.push(c); continue; }
                keep.push(c);
                continue;
            }
            var mv = Math.min(vn[i] * dt, lim[i]), s0 = c.s, dj = this.ahead(s0, this.sJoin);
            c.v = dt > 0 ? mv / dt : 0;
            c.s = s0 + mv;
            if (c.s >= this.P) c.s -= this.P;
            if (c.mergeAge !== undefined) c.mergeAge += dt;
            if (dj > 0 && dj <= mv) this.passed = true;
            if (s0 < this.sFork && s0 + mv >= this.sFork) {
                if (c.isFull()) { c.state = EXITING; c.x = this.rightX; keep.push(c); continue; }
                c.laps++;
            }
            this._ringPlace(c);
            keep.push(c);
        }
        this.cars = keep;
        // 3. nhập vòng từ vạch dừng (đầu hàng)
        if (this.queue.length) this._tryMerge();
    };

    /**
     * Khoá kéo (anh: "các xe đường chính tự tính toán dừng lại nhường đường cho xe đó vào và đi tiếp hay đi trước"): đầu
     * hàng chờ đã chờ >= ring_yield_wait s và từ lượt nhập trước đã có xe vòng đi qua -> xe vòng gần nhất đang tới ngã ba
     * (trong ring_yield_zone) nếu còn phanh êm kịp (gia tốc ring_yield_brake) thì phanh dừng trước ngã ba; không kịp thì nó
     * đi trước, xe sau nó nhường.
     */
    Track.prototype._pickYield = function () {
        var h = this.queue[0];
        if (!h || h.qAge < this.yieldWait || !this.passed) { this.yieldCar = null; return; }
        if (this.yieldCar && this.yieldCar.state === ACTIVE) return;
        var nb = this.nearAt(this.sJoin, null, this._near), b = nb.behind;
        this.yieldCar = null;
        if (!b || nb.dB > this.yieldZone) return;
        var room = nb.dB - this.gapOf(h, b) - 10, v = b.v || 0;
        if (room > 0 && v * v <= 2 * this.yieldBrk * room) this.yieldCar = b;
    };

    Track.prototype._tryMerge = function () {
        var h = this.queue[0], nb = this.nearAt(this.sJoin, null, this._near);
        if (nb.ahead && nb.dA < this.gapOf(nb.ahead, h) + 8) return false;
        if (nb.behind) {
            var vb = nb.behind.v || 0;
            if (nb.dB < this.gapOf(h, nb.behind) + vb * vb / (2 * this.rBrk) + 6) return false;
            if (!this.passed && nb.dB < this.yieldZone) return false;     // khoá kéo: xe vòng đang tới được đi trước
        }
        this.queue.shift();
        if (this.yieldCar === nb.behind) this.yieldCar = null;
        h.state = ACTIVE;
        h.s = this.sJoin;
        h.v = 0;
        h.mergeAge = 0;
        this._ringPlace(h);
        this.cars.push(h);
        this.passed = false;
        return true;
    };

    Track.prototype.isFull = function () { return this.capacity <= this.occupied; };

    Track.prototype.occupySlot = function () {
        if (this.occupied >= this.capacity) return -1;
        this.occupied++;
        this.nextSlot++;
        return this.nextSlot;
    };

    Track.prototype.releaseSlot = function () { this.occupied = Math.max(0, this.occupied - 1); };
    Track.prototype.canExpand = function () { return this.capacity < this.maxCapacity; };
    Track.prototype.expand = function () {
        if (this.capacity >= this.maxCapacity) return false;
        this.capacity++;
        return true;
    };
    Track.prototype.vipBusy = function () { return this.vipCount > 0; };

    /**
     * execSlot: đưa xe từ bãi lên ray. quota <= 0 (đường dự phòng GR 3.6) -> cap = ghế * max(1, floor(25 t² / 7)).
     */
    Track.prototype.execSlot = function (slot, parkId, size, seats, color, quota, now) {
        var c = new TCar();
        c.uid = ++this._uid;
        c.parkId = parkId;
        c.size = size;
        c.seats = seats;
        c.color = color;
        c.cap = quota > 0 ? quota : seats * Math.max(1, Math.floor(25 * this.tileSands * this.tileSands / 7));
        c.filled = 0;
        c.inFlight = 0;
        c.slot = slot;
        c.vip = slot === this.vipId;
        c.spawnTime = now;
        c.laps = 0;
        c.released = false;
        c.span = (seats >= this.largeMin ? this.spanLarge : this.spanSmall) * this.ringScale;
        c.x = this.leftX;
        if (c.vip) this.vipCount = 1;
        if (this.loop === 'ring') {                       // tới vạch dừng: vào hàng chờ, đầu hàng thì thử nhập ngay
            c.s = this.sJoin; c.v = 0; c.qAge = 0;
            c.state = QUEUED;
            this.queue.push(c);
            if (this.queue.length === 1) this._tryMerge();
            return c;
        }
        if (!this.queue.length && this._canEnter(c)) { c.state = ACTIVE; this.cars.push(c); }
        else { c.state = QUEUED; this.queue.push(c); }
        return c;
    };

    Track.prototype._canEnter = function (c) {
        var minX = Infinity;
        for (var i = 0; i < this.cars.length; i++) if (this.cars[i].x < minX) minX = this.cars[i].x;
        if (minX === Infinity) return true;
        return minX - this.leftX >= (c.span + this.ringScale * this.spanLarge) * 0.5;
    };

    /** dt đã nhân timeScale (x3 khi bãi hết xe). */
    Track.prototype.update = function (dt) {
        if (this.loop === 'ring') {
            for (var qi = 0; qi < this.queue.length; qi++) this.queue[qi].qAge += dt;
            this._updateRing(dt);
            return;
        }
        this._releaseFull();
        this.cars.sort(function (a, b) { return b.x - a.x || a.uid - b.uid; });
        var keep = [], ahead = null;
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i];
            if (c.state === EXITING) {
                c.x += dt * this.cruise * this.exitMult;
                if (c.x > this.removeX) { c.state = DONE; this.done.push(c); continue; }
            } else {
                var nx = c.x + dt * this.cruise * (this.rushMult && c.filled >= c.cap ? this.rushMult : 1);
                if (ahead !== null) nx = Math.min(nx, ahead.x - (ahead.span + c.span) * 0.5);
                nx = Math.max(nx, c.x);
                if (nx >= this.rightX) {
                    if (c.isFull()) { c.state = EXITING; c.x = nx; }
                    else if (this.loop === 'oval') { c.state = RETURN; c.laps++; c.rx = 0; c.x = this.rightX; this.ret.push(c); continue; }
                    else { c.state = QUEUED; c.laps++; this.queue.push(c); continue; }
                } else c.x = nx;
            }
            keep.push(c);
            ahead = c;
        }
        this.cars = keep;
        if (this.ret.length) {
            var rk = [], adv = dt * this.cruise * this.returnMult;
            for (var j = 0; j < this.ret.length; j++) {
                var rc = this.ret[j];
                rc.rx += adv;
                if (rc.rx >= this.returnLen) { rc.rx = this.returnLen; rc.state = QUEUED; this.queue.push(rc); }
                else rk.push(rc);
            }
            this.ret = rk;
        }
        while (this.queue.length && this._canEnter(this.queue[0])) {
            var q = this.queue.shift();
            q.x = this.leftX;
            q.state = ACTIVE;
            this.cars.push(q);
        }
    };

    /** Xe đầy -> trả slot ngay (GR 1.6); xe VIP thì nhả ô VIP. */
    Track.prototype._releaseFull = function () {
        var i;
        for (i = 0; i < this.cars.length; i++) if (!this.cars[i].released && this.cars[i].isFull()) this._release(this.cars[i]);
        for (i = 0; i < this.queue.length; i++) if (!this.queue[i].released && this.queue[i].isFull()) this._release(this.queue[i]);
        for (i = 0; i < this.ret.length; i++) if (!this.ret[i].released && this.ret[i].isFull()) this._release(this.ret[i]);
    };

    /** Xe ngoài đoạn hút đang chờ quay lại (hàng chờ + đường về oval) — "hàng chờ cổng" của luật thua (AUDIT #55). */
    Track.prototype.waiting = function () {
        if (this.loop === 'ring') {                       // hàng chờ vạch dừng + xe vòng đang ở ngoài làn trên
            var w = this._wait || (this._wait = []);
            w.length = 0;
            for (var i = 0; i < this.queue.length; i++) w.push(this.queue[i]);
            for (i = 0; i < this.cars.length; i++) if (this.cars[i].state === ACTIVE && !this.onTop(this.cars[i].s)) w.push(this.cars[i]);
            return w;
        }
        return this.ret.length ? this.queue.concat(this.ret) : this.queue;
    };

    Track.prototype._release = function (c) {
        c.released = true;
        if (c.vip) this.vipCount = 0; else this.releaseSlot();
    };

    /** Xe hút được lúc này: trên đoạn thẳng, không đang rời, còn chỗ. Thứ tự = id slot (VIP 101) rồi uid (AUDIT #25). */
    Track.prototype.collectable = function () {
        var out = [];
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i];
            if (c.state === ACTIVE && c.x >= this.leftX && c.x <= this.rightX && c.remaining() > 0) out.push(c);
        }
        if (out.length > 1) out.sort(function (a, b) { return a.slot - b.slot || a.uid - b.uid; });
        return out;
    };

    Track.prototype.findAt = function (px, py, halfH) {
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i];
            if (c.state === ACTIVE && Math.abs(px - c.x) <= c.span * 0.5 && Math.abs(py - this.y) <= halfH) return c;
        }
        return null;
    };

    return {
        ACTIVE: ACTIVE, QUEUED: QUEUED, EXITING: EXITING, DONE: DONE, RETURN: RETURN,
        create: function (cfg, slots, layout) { return new Track().configure(cfg, slots, layout); }
    };
})();
