// FILE: src/jsGames/SandHaul/SHFly.js
/**
 * Hạt bay từ tranh vào xe (SandAbsorbParticleSystem, GR 2.4, AUDIT mục D #37-39) — viết lại từ particles.gd.
 * Mỗi hạt bị hút = 1 hạt bay; xe CHỈ được cộng cát khi hạt tới nơi (car.inFlight -> car.filled).
 * Thời điểm đáp tính theo khung như bản gốc: trễ đếm ngược trước, rồi bay; đáp ở khung ceil(trễ/dt) + max(1, ceil(T/dt)),
 * T = max(d / v, 0,01) cố định lúc sinh, v = cellPx / 0,1 * (24 ± 0,5), nhiễu đích ±27,5 px, trễ U(0; 0,1).
 * Vị trí để vẽ tính khi cần (Bézier bậc 2, điểm giữa nâng 10 px, đích bám theo xe). Không đụng cc.
 */
var SHFly = (function () {
    function Fly() {}

    Fly.prototype.configure = function (cfg, rng, dt) {
        this.speedK = cfg.speed_k;
        this.jitter = cfg.speed_jitter;
        this.noiseR = cfg.noise_base * cfg.noise_factor;
        this.maxDelay = cfg.max_delay;
        this.minFlight = cfg.min_flight;
        this.lift = cfg.bezier_lift;
        this.rng = rng;
        this.dt = dt;
        this.now = 0;
        this.ticks = 0;
        this.alive = 0;
        this.landedTotal = 0;
        this.n = 0;                        // số ô đang dùng (gồm ô đã đáp chưa dọn)
        this._alloc(1024);
        return this;
    };

    Fly.prototype._alloc = function (cap) {
        var o = this, old = o.cap ? o : null, keys = ['sx', 'sy', 'ox', 'oy', 't0', 'dur'], k, i;
        var nu = {};
        for (k = 0; k < keys.length; k++) nu[keys[k]] = new Float32Array(cap);
        nu.land = new Int32Array(cap);     // tick đáp; -1 = đã đáp
        nu.col = new Uint8Array(cap);
        nu.shade = new Uint8Array(cap);
        if (old) {
            for (k = 0; k < keys.length; k++) nu[keys[k]].set(o[keys[k]].subarray(0, o.n));
            nu.land.set(o.land.subarray(0, o.n));
            nu.col.set(o.col.subarray(0, o.n));
            nu.shade.set(o.shade.subarray(0, o.n));
        } else o.car = [];
        for (k in nu) if (nu.hasOwnProperty(k)) o[k] = nu[k];
        o.cap = cap;
        for (i = o.car.length; i < cap; i++) o.car.push(null);
    };

    Fly.prototype.count = function () { return this.alive; };

    Fly.prototype._frames = function (t) { return t <= 0 ? 0 : Math.ceil(t / this.dt - 1e-6); };

    /** start: toạ độ hạt (px thiết kế); tx, ty: vị trí xe lúc này; cellPx = cỡ hiển thị một hạt. */
    Fly.prototype.spawn = function (car, sx, sy, tx, ty, cellPx, colorId, shadeV) {
        var r = this.rng;
        var delay = r.range(0, this.maxDelay);
        var v = cellPx / 0.1 * (this.speedK + r.range(-this.jitter, this.jitter));
        var nx = r.range(-this.noiseR, this.noiseR), ny = r.range(-this.noiseR, this.noiseR);
        var dx = tx + nx - sx, dy = ty + ny - sy;
        var tf = Math.max(Math.sqrt(dx * dx + dy * dy) / Math.max(v, 1), this.minFlight);
        var nd = this._frames(delay), nf = Math.max(1, this._frames(tf));
        if (this.n >= this.cap) this._alloc(this.cap * 2);
        var i = this.n++;
        this.car[i] = car;
        this.sx[i] = sx;
        this.sy[i] = sy;
        this.ox[i] = nx;
        this.oy[i] = ny;
        this.t0[i] = this.now + nd * this.dt;
        this.dur[i] = nf * this.dt;
        this.land[i] = this.ticks + nd + nf;
        this.col[i] = colorId;
        this.shade[i] = shadeV;
        this.alive++;
    };

    /** Một khung cố định: hạt tới hạn thì đáp. Trả số hạt đáp. */
    Fly.prototype.update = function (stepDt) {
        this.now += stepDt;
        this.ticks++;
        var n = this.n;
        if (!n) return 0;
        var landed = 0, tk = this.ticks, land = this.land, car = this.car;
        for (var i = 0; i < n; i++) {
            if (land[i] >= 0 && land[i] <= tk) {
                land[i] = -1;
                var c = car[i];
                c.filled++;
                c.inFlight--;
                c.lastCol = this.col[i];       // màu hạt vừa đáp (chỉ để vẽ: đống cát máy bay cầu vồng đổi màu theo hạt rơi vào)
                car[i] = null;
                landed++;
            }
        }
        this.alive -= landed;
        this.landedTotal += landed;
        var dead = n - this.alive;
        if (this.alive === 0) this.n = 0;
        else if (dead > 256 && dead * 2 > n) this._compact();
        return landed;
    };

    Fly.prototype._compact = function () {
        var w = 0, n = this.n;
        for (var i = 0; i < n; i++) {
            if (this.land[i] < 0) continue;
            if (w !== i) {
                this.car[w] = this.car[i];
                this.sx[w] = this.sx[i];
                this.sy[w] = this.sy[i];
                this.ox[w] = this.ox[i];
                this.oy[w] = this.oy[i];
                this.t0[w] = this.t0[i];
                this.dur[w] = this.dur[i];
                this.land[w] = this.land[i];
                this.col[w] = this.col[i];
                this.shade[w] = this.shade[i];
            }
            w++;
        }
        for (var j = w; j < n; j++) this.car[j] = null;
        this.n = w;
    };

    /**
     * Vị trí vẽ hạt i, đích = (tx, ty) vị trí xe hiện tại: ghi vào out {x, y}; false khi hạt đã đáp. Chưa hết trễ thì nằm
     * ở điểm xuất phát.
     */
    Fly.prototype.positionOf = function (i, tx, ty, out) {
        if (this.land[i] < 0) return false;
        var sx = this.sx[i], sy = this.sy[i], u = (this.now - this.t0[i]) / this.dur[i];
        if (u <= 0) { out.x = sx; out.y = sy; return true; }
        if (u > 1) u = 1;
        var ex = tx + this.ox[i], ey = ty + this.oy[i], cx = (sx + ex) * 0.5, cy = (sy + ey) * 0.5 - this.lift;
        var ax = sx + (cx - sx) * u, ay = sy + (cy - sy) * u, bx = cx + (ex - cx) * u, by = cy + (ey - cy) * u;
        out.x = ax + (bx - ax) * u;
        out.y = ay + (by - ay) * u;
        return true;
    };

    return { create: function (cfg, rng, dt) { return new Fly().configure(cfg, rng, dt); } };
})();
