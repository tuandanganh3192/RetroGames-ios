// FILE: src/jsGames/SandHaul/SHPark.js
/**
 * Bãi xe (OperationLayer + CCubeBox, GR 1.3, 3.2, 4.1; AUDIT mục A + I) — viết lại từ parking.gd + car_geom.gd của
 * Sand Haulers. Không đụng cc.
 * Toạ độ bãi: gốc = góc trên-trái bãi, y hướng XUỐNG, ray ở phía trên (y âm). Hướng dir 0..7 -> bảng góc GR 1.3
 * (0 lên, 1 lên-trái -50°, 2 trái, 3 xuống-trái -130°, 4 xuống, 5 xuống-phải 130°, 6 phải, 7 lên-phải 50°).
 * Góc 0 = lên, 90 = phải -> forward = (sin a, -cos a), right = (cos a, sin a). Hộp: hw = nửa bề ngang, hh = nửa chiều dài.
 *
 * Trạng thái xe: PARKED (đứng) -> OUT (pha 1: chạy theo mũi tên, quét va chạm mỗi 15 px) -> ROUTE (pha 2: vòng theo
 * biên bãi tới cổng ray, không va chạm) -> GONE (đã lên ray). Đũa: PARKED -> LIFT (bay Bézier) -> GONE.
 *
 * Vòng 7 (13/11, anh: "chưa nhìn rõ máy bay di chuyển từ ngoài vào đường băng") — chỉ khi profile đặt (live):
 *   out_accel > 0: pha 1 TĂNG TỐC từ out_v0 tới move_speed (đơn vị bãi / s²) thay vì vọt 1 800 ngay;
 *   trip_t0 > 0: pha 2 tính theo THỜI GIAN — cả chuyến (pha 1 + pha 2) gói trong T = min(trip_max, trip_t0 + trip_k x
 *   (quãng pha 1 + dài đường pha 2)) giây (0,5..0,8 s: điều phối "nhanh nhưng mắt theo kịp"), pha 2 = max(route_min,
 *   T - thời gian pha 1 đã chạy); c.routeT 0..1 (SHBoard vẽ đường cong mượt từ mép bãi vào đúng chỗ trên vòng theo
 *   routeT); kể cả xe ra mép trên (đường rỗng).
 * Mặc định (g29...) giữ đúng GR: 1 800 đều, pha 2 theo quãng.
 */
var SHPark = (function () {
    var PARKED = 0, OUT = 1, ROUTE = 2, LIFT = 3, GONE = 4;
    var D2R = Math.PI / 180;

    function fwd(a) { return { x: Math.sin(a * D2R), y: -Math.cos(a * D2R) }; }
    function rgt(a) { return { x: Math.cos(a * D2R), y: Math.sin(a * D2R) }; }
    function dot(ax, ay, bx, by) { return ax * bx + ay * by; }

    /** SAT hai hộp định hướng (tâm, trục đơn vị r/f, nửa cạnh). Chạm mép (khe = 0) = KHÔNG chồng. */
    function obbOverlap(c1x, c1y, r1, f1, hw1, hh1, c2x, c2y, r2, f2, hw2, hh2) {
        var dx = c2x - c1x, dy = c2y - c1y, ra, rb;
        ra = hw1;
        rb = hw2 * Math.abs(dot(r2.x, r2.y, r1.x, r1.y)) + hh2 * Math.abs(dot(f2.x, f2.y, r1.x, r1.y));
        if (Math.abs(dot(dx, dy, r1.x, r1.y)) >= ra + rb) return false;
        ra = hh1;
        rb = hw2 * Math.abs(dot(r2.x, r2.y, f1.x, f1.y)) + hh2 * Math.abs(dot(f2.x, f2.y, f1.x, f1.y));
        if (Math.abs(dot(dx, dy, f1.x, f1.y)) >= ra + rb) return false;
        ra = hw1 * Math.abs(dot(r1.x, r1.y, r2.x, r2.y)) + hh1 * Math.abs(dot(f1.x, f1.y, r2.x, r2.y));
        rb = hw2;
        if (Math.abs(dot(dx, dy, r2.x, r2.y)) >= ra + rb) return false;
        ra = hw1 * Math.abs(dot(r1.x, r1.y, f2.x, f2.y)) + hh1 * Math.abs(dot(f1.x, f1.y, f2.x, f2.y));
        rb = hh2;
        if (Math.abs(dot(dx, dy, f2.x, f2.y)) >= ra + rb) return false;
        return true;
    }

    function pointInObb(px, py, c) {
        var dx = px - c.px, dy = py - c.py;
        return Math.abs(dot(dx, dy, c.r.x, c.r.y)) <= c.tw && Math.abs(dot(dx, dy, c.f.x, c.f.y)) <= c.th;
    }

    /** Tia từ p (trong rect) theo f tới biên rect: {x, y, edge}. */
    function rayExit(px, py, f, R) {
        var t = Infinity, edge = 'top', tt;
        if (f.x > 1e-6) { tt = (R.x + R.w - px) / f.x; if (tt < t) { t = tt; edge = 'right'; } }
        else if (f.x < -1e-6) { tt = (R.x - px) / f.x; if (tt < t) { t = tt; edge = 'left'; } }
        if (f.y > 1e-6) { tt = (R.y + R.h - py) / f.y; if (tt < t) { t = tt; edge = 'bottom'; } }
        else if (f.y < -1e-6) { tt = (R.y - py) / f.y; if (tt < t) { t = tt; edge = 'top'; } }
        if (t === Infinity) t = 0;
        t = Math.max(t, 0);
        return { x: px + f.x * t, y: py + f.y * t, edge: edge };
    }

    /**
     * Đường pha 2 (CCubeBox::moveToRingEntry, AUDIT #9-10): men theo biên rect tới (ex, mép trên), ex = entry.x kẹp
     * trong rect; nếu cổng cao hơn mép trên thì thêm chặng tới (ex, entry.y). Bỏ chặng dài 0.
     */
    function routeToEntry(ex0, ey0, edge, R, entry) {
        var pts = [], top = R.y, ex = Math.min(R.x + R.w, Math.max(R.x, entry.x));
        if (edge === 'top') pts.push([ex, top]);
        else if (edge === 'left' || edge === 'right') { pts.push([ex0, top]); pts.push([ex, top]); }
        else {
            var cx = (ex0 - R.x) <= (R.x + R.w - ex0) ? R.x : R.x + R.w;
            pts.push([cx, R.y + R.h]);
            pts.push([cx, top]);
            pts.push([ex, top]);
        }
        if (entry.y < top - 1) pts.push([ex, entry.y]);
        var out = [], px = ex0, py = ey0;
        for (var i = 0; i < pts.length; i++) {
            var dx = pts[i][0] - px, dy = pts[i][1] - py;
            if (Math.sqrt(dx * dx + dy * dy) > 0.5) { out.push(pts[i]); px = pts[i][0]; py = pts[i][1]; }
        }
        return out;
    }

    /** Khoảng cách điểm q tới đoạn a-b. */
    function segDist(qx, qy, ax, ay, bx, by) {
        var abx = bx - ax, aby = by - ay, l2 = abx * abx + aby * aby;
        if (l2 < 1e-9) return Math.sqrt((qx - ax) * (qx - ax) + (qy - ay) * (qy - ay));
        var t = Math.min(1, Math.max(0, ((qx - ax) * abx + (qy - ay) * aby) / l2));
        var dx = qx - (ax + abx * t), dy = qy - (ay + aby * t);
        return Math.sqrt(dx * dx + dy * dy);
    }

    function Park() {}

    /** layout: {w, h, c: [x, y, size, dir, ...]} (định dạng res/SandHaul/levels); cfg = profile.parking. */
    Park.prototype.setLayout = function (layout, cfg) {
        this.width = +layout.w || 990;
        this.height = +layout.h || 990;
        this.speed = cfg.move_speed;
        this.stepPx = cfg.collision_step_px;
        this.probeStep = Math.max(1, cfg.block_probe_step);
        this.probeMax = cfg.block_probe_max;
        this.liftTime = cfg.wand_lift_time;
        this.bumpTime = cfg.bump_visual_time;
        this.outAccel = +cfg.out_accel || 0;
        this.outV0 = +cfg.out_v0 || 0;
        this.tripT0 = +cfg.trip_t0 || 0;
        this.tripK = +cfg.trip_k || 0;
        this.tripMax = +cfg.trip_max || 0;
        this.routeMin = +cfg.route_min || 0;
        this.sizes = cfg.sizes;
        this.angles = cfg.dir_angles;
        var m = cfg.exit_margin;
        this.rect = { x: -m, y: -m, w: this.width + 2 * m, h: this.height + m };
        this.entry = { x: -120, y: -70 };
        this.collisions = 0;
        this.version = 0;
        this._exV = -1;
        this._ex = [];
        this.cars = [];
        var c = layout.c || [];
        for (var k = 0; k + 3 < c.length; k += 4) {
            var car = this._makeCar(this.cars.length + 1, c[k], c[k + 1], Math.min(this.sizes.length - 1, Math.max(0, c[k + 2] | 0)), ((c[k + 3] | 0) % 8 + 8) % 8);
            this.cars.push(car);
        }
        this.version++;
        return this;
    };

    Park.prototype._makeCar = function (id, x, y, size, dir) {
        var s = this.sizes[size], ang = this.angles[dir];
        // hộp va chạm theo HƯỚNG (art apron9: sizes.hit, suy từ hình chiếm chỗ — nằm trong hình vẽ); không có thì collide GR
        var H = s.hit ? s.hit[FOOT9[dir]] : s.collide;
        var car = {
            id: id, size: size, dir: dir, angle: ang, heading: ang, seats: s.seats,
            hx: x, hy: y, px: x, py: y, f: fwd(ang), r: rgt(ang),
            hw: H[0] * 0.5, hh: H[1] * 0.5, tw: s.touch[0] * 0.5, th: s.touch[1] * 0.5,
            color: 0, quota: 0, step: 1, blockers: [], state: PARKED, slot: -1,
            exitX: 0, exitY: 0, exitEdge: 'top', route: [], leg: 0, v: 0, outT: 0, routeT: 0, routeDur: 0, routeLen: 0, rx0: 0, ry0: 0,
            bump: 0, bumpX: 0, bumpY: 0, shake: 0, liftT: 0, liftX: 0, liftY: 0, vip: false
        };
        car.radius = Math.sqrt(car.hw * car.hw + car.hh * car.hh);
        var e = rayExit(x, y, car.f, this.rect);
        car.exitX = e.x;
        car.exitY = e.y;
        car.exitEdge = e.edge;
        return car;
    };

    /**
     * Hình vẽ (không phải hộp va chạm) của xe. Art apron9 (sizes.foot, MỘT camera): hình chiếm chỗ [rộng, dài] theo khung
     * của hướng (0 lên = u, 4 xuống = d, 2 / 6 ngang = r, 1 / 7 chéo lên = ur, 3 / 5 chéo xuống = dr; trái = lật). Art cũ:
     * nằm ngang (hướng 2 / 6) = sizes.side [dài, cao] nhìn nghiêng; dọc / chéo = sizes.draw [sải cánh, dài] nhìn từ trên.
     * Trả nửa ngang / nửa dọc theo trục xe.
     */
    var FOOT9 = ['u', 'ur', 'r', 'dr', 'd', 'dr', 'r', 'ur'];
    Park.prototype.footprint = function (c) {
        var s = this.sizes[c.size], horiz = c.dir === 2 || c.dir === 6;
        if (s.foot) { var F = s.foot[FOOT9[c.dir]]; return { fw: F[0] * 0.5, fl: F[1] * 0.5 }; }
        if (horiz && s.side) return { fw: s.side[1] * 0.5, fl: s.side[0] * 0.5 };
        var d = s.draw || s.collide;
        return { fw: d[0] * 0.5, fl: d[1] * 0.5 };
    };

    /** Khung bao chặt (đơn vị bãi) của hình vẽ mọi xe đang đỗ: {x0, y0, x1, y1}. */
    Park.prototype.footprintBox = function () {
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i], f = this.footprint(c);
            var ex = Math.abs(c.r.x) * f.fw + Math.abs(c.f.x) * f.fl, ey = Math.abs(c.r.y) * f.fw + Math.abs(c.f.y) * f.fl;
            if (c.hx - ex < x0) x0 = c.hx - ex;
            if (c.hx + ex > x1) x1 = c.hx + ex;
            if (c.hy - ey < y0) y0 = c.hy - ey;
            if (c.hy + ey > y1) y1 = c.hy + ey;
        }
        if (x0 === Infinity) return { x0: 0, y0: 0, x1: this.width, y1: this.height };
        return { x0: x0, y0: y0, x1: x1, y1: y1 };
    };

    /** Đặt lại bãi logic W x H (đơn vị bãi) và dời mọi xe (dx, dy): rect ra + điểm ra tính lại. Gọi trước khi chơi. */
    Park.prototype.refit = function (W, H, dx, dy) {
        this.width = W;
        this.height = H;
        var m = this.rect.y < 0 ? -this.rect.y : 0;
        this.rect = { x: -m, y: -m, w: W + 2 * m, h: H + m };
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i];
            c.hx += dx;
            c.hy += dy;
            c.px = c.hx;
            c.py = c.hy;
            var e = rayExit(c.hx, c.hy, c.f, this.rect);
            c.exitX = e.x;
            c.exitY = e.y;
            c.exitEdge = e.edge;
        }
        this.version++;
    };

    // ---------------------------------------------------------------- truy vấn
    Park.prototype.standing = function () {
        var out = [];
        for (var i = 0; i < this.cars.length; i++) if (this.cars[i].state === PARKED) out.push(this.cars[i]);
        return out;
    };

    Park.prototype.parkedCount = function () {
        var n = 0;
        for (var i = 0; i < this.cars.length; i++) if (this.cars[i].state === PARKED) n++;
        return n;
    };

    /** getAllBoxesOnDesktop: xe còn trong bãi (đứng hoặc pha 1). */
    Park.prototype.onDesktopCount = function () {
        var n = 0;
        for (var i = 0; i < this.cars.length; i++) { var s = this.cars[i].state; if (s === PARKED || s === OUT) n++; }
        return n;
    };

    /** Xe đã bấm, giữ slot thường, chưa lên ray (pha 1 / 2) = BQRingTrackCtl+0x1fc (AUDIT #56). */
    Park.prototype.slotHeadingCount = function () {
        var n = 0;
        for (var i = 0; i < this.cars.length; i++) { var s = this.cars[i].state; if (s === OUT || s === ROUTE) n++; }
        return n;
    };

    Park.prototype.carById = function (id) { return id >= 1 && id <= this.cars.length ? this.cars[id - 1] : null; };

    /**
     * Xe đứng có vùng chạm chứa p (GR 1.3: xe đầu tiên theo thứ tự bố cục). Bãi dày (vòng 6) vùng chạm GR rộng hơn hàng ->
     * nhiều xe chứa p: lấy xe có p GẦN tâm nhất (khoảng cách chuẩn hoá theo nửa hình vẽ), hoà thì xe đầu.
     */
    Park.prototype.carAt = function (px, py) {
        var best = null, bd = Infinity;
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i];
            if (c.state !== PARKED || !pointInObb(px, py, c)) continue;
            var f = this.footprint(c), dx = px - c.px, dy = py - c.py;
            var d = Math.max(Math.abs(dot(dx, dy, c.r.x, c.r.y)) / Math.max(1, f.fw), Math.abs(dot(dx, dy, c.f.x, c.f.y)) / Math.max(1, f.fl));
            if (d < bd) { bd = d; best = c; }
        }
        return best;
    };

    /** Xe đứng bị hộp của c quét từ chỗ đỗ tới điểm ra (bước 15 px). pool = vật cản (mặc định: mọi xe đứng). */
    Park.prototype.blockersOf = function (c, pool) {
        if (!pool) pool = this.standing();
        var out = [], ax = c.hx, ay = c.hy, bx = c.exitX, by = c.exitY;
        var sx = bx - ax, sy = by - ay, n = Math.floor(Math.sqrt(sx * sx + sy * sy) / this.stepPx) + 1;
        for (var i = 0; i < pool.length; i++) {
            var o = pool[i];
            if (o === c || o.state !== PARKED) continue;
            if (segDist(o.px, o.py, ax, ay, bx, by) > o.radius + c.radius) continue;
            for (var k = 0; k <= n; k++) {
                var px = ax + sx * (k / n), py = ay + sy * (k / n);
                if (obbOverlap(px, py, c.r, c.f, c.hw, c.hh, o.px, o.py, o.r, o.f, o.hw, o.hh)) { out.push(o); break; }
            }
        }
        return out;
    };

    /** Xe đứng có đường ra thông (cache tới khi bãi đổi). */
    Park.prototype.exitableCars = function () {
        if (this._exV === this.version) return this._ex;
        var pool = this.standing(), out = [];
        for (var i = 0; i < pool.length; i++) if (!this.blockersOf(pool[i], pool).length) out.push(pool[i]);
        this._ex = out;
        this._exV = this.version;
        return out;
    };

    /** CCubeBox::isBlockingOther (GR 4.1): o chặn c khi hộp c chồng o ngay, hoặc sau khi dời 50, 100 .. 950 px theo hướng. */
    Park.prototype.blocksProbe = function (c, o) {
        if (o === c) return false;
        var reach = this.probeMax + c.radius + o.radius, dx = o.hx - c.hx, dy = o.hy - c.hy;
        if (dx * dx + dy * dy > reach * reach) return false;
        if (obbOverlap(c.hx, c.hy, c.r, c.f, c.hw, c.hh, o.hx, o.hy, o.r, o.f, o.hw, o.hh)) return true;
        for (var d = this.probeStep; d <= this.probeMax + 1e-3; d += this.probeStep) {
            if (obbOverlap(c.hx + c.f.x * d, c.hy + c.f.y * d, c.r, c.f, c.hw, c.hh, o.hx, o.hy, o.r, o.f, o.hw, o.hh)) return true;
        }
        return false;
    };

    /** RealOutStep (GR 4.1, AUDIT #84-85): 1 + số xe trong bao đóng bắc cầu của xe chặn; nằm trên vòng chặn -> 99. */
    Park.prototype.computeRealOutSteps = function () {
        var pool = this.standing(), direct = {}, i, j;
        for (i = 0; i < pool.length; i++) {
            var c = pool[i], ids = [];
            for (j = 0; j < pool.length; j++) if (pool[j] !== c && this.blocksProbe(c, pool[j])) ids.push(pool[j].id);
            c.blockers = ids;
            direct[c.id] = ids;
        }
        for (i = 0; i < pool.length; i++) {
            var cc = pool[i], seen = {}, nSeen = 0, cyc = false, stack = cc.blockers.slice();
            while (stack.length) {
                var id = stack.pop();
                if (id === cc.id) { cyc = true; continue; }
                if (seen[id]) continue;
                seen[id] = true;
                nSeen++;
                var nx = direct[id] || [];
                for (j = 0; j < nx.length; j++) if (!seen[nx[j]]) stack.push(nx[j]);
            }
            cc.step = cyc ? 99 : Math.min(99, 1 + nSeen);
        }
    };

    /** Gỡ tham lam: xe đã thông thì thông mãi, nên bãi giải được <=> gỡ lần lượt xe thông tới hết. [] = kẹt. */
    Park.prototype.solveOrder = function () {
        var pool = this.standing(), order = [], progress = true;
        while (pool.length && progress) {
            progress = false;
            var copy = pool.slice();
            for (var i = 0; i < copy.length; i++) {
                if (!this.blockersOf(copy[i], pool).length) {
                    order.push(copy[i].id);
                    pool.splice(pool.indexOf(copy[i]), 1);
                    progress = true;
                }
            }
        }
        return pool.length ? [] : order;
    };

    // ---------------------------------------------------------------- hành động
    Park.prototype.launch = function (c, slot) {
        c.state = OUT;
        c.slot = slot;
        c.px = c.hx;
        c.py = c.hy;
        c.heading = c.angle;
        c.v = this.outAccel > 0 ? Math.min(this.speed, this.outV0) : this.speed;
        c.outT = 0;
        this.version++;
    };

    /** Đũa: nhấc xe thẳng tới cổng ray (không kiểm đường). */
    Park.prototype.lift = function (c) {
        c.state = LIFT;
        c.liftT = 0;
        c.liftX = c.px;
        c.liftY = c.py;
        c.vip = true;
        this.version++;
    };

    /** Tiến các xe đang chạy. Đẩy sự kiện {type: 'bounce'|'left'|'arrive', car, hit?, x?, y?} vào ev. */
    Park.prototype.update = function (dt, ev) {
        for (var i = 0; i < this.cars.length; i++) {
            var c = this.cars[i];
            if (c.bump > 0) c.bump = Math.max(0, c.bump - dt);
            if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
            if (c.state === OUT) this._updateOut(c, dt, ev);
            else if (c.state === ROUTE) this._updateRoute(c, dt, ev);
            else if (c.state === LIFT) {
                c.liftT += dt / this.liftTime;
                if (c.liftT >= 1) {
                    c.state = GONE;
                    c.px = this.entry.x;
                    c.py = this.entry.y;
                    ev.push({ type: 'arrive', car: c });
                } else {
                    var u = c.liftT, axp = (c.liftX + this.entry.x) * 0.5, ayp = (c.liftY + this.entry.y) * 0.5 - 260;
                    var p1x = c.liftX + (axp - c.liftX) * u, p1y = c.liftY + (ayp - c.liftY) * u;
                    var p2x = axp + (this.entry.x - axp) * u, p2y = ayp + (this.entry.y - ayp) * u;
                    c.px = p1x + (p2x - p1x) * u;
                    c.py = p1y + (p2y - p1y) * u;
                }
            }
        }
    };

    Park.prototype._updateOut = function (c, dt, ev) {
        if (this.outAccel > 0) c.v = Math.min(this.speed, c.v + this.outAccel * dt);
        else c.v = this.speed;
        c.outT += dt;
        var dx = c.exitX - c.px, dy = c.exitY - c.py, dist = Math.sqrt(dx * dx + dy * dy), mv = c.v * dt;
        var tx = mv >= dist ? c.exitX : c.px + c.f.x * mv, ty = mv >= dist ? c.exitY : c.py + c.f.y * mv;
        var sx = tx - c.px, sy = ty - c.py, n = Math.floor(Math.sqrt(sx * sx + sy * sy) / this.stepPx) + 1;
        var x0 = c.px, y0 = c.py;
        for (var k = 1; k <= n; k++) {
            var px = x0 + sx * (k / n), py = y0 + sy * (k / n), hit = this._hitStanding(c, px, py);
            if (hit) {
                // va chạm: về chỗ cũ ngay, trả slot, không phạt (GR 1.3)
                this.collisions++;
                c.bumpX = px;
                c.bumpY = py;
                c.bump = this.bumpTime;
                c.px = c.hx;
                c.py = c.hy;
                c.state = PARKED;
                hit.shake = this.bumpTime * 1.5;
                this.version++;
                ev.push({ type: 'bounce', car: c, hit: hit, x: (px + hit.px) * 0.5, y: (py + hit.py) * 0.5 });
                return;
            }
        }
        c.px = tx;
        c.py = ty;
        if (mv >= dist) {
            c.state = ROUTE;
            c.route = routeToEntry(c.exitX, c.exitY, c.exitEdge, this.rect, this.entry);
            c.leg = 0;
            this.version++;
            ev.push({ type: 'left', car: c });
            if (this.tripT0 > 0) {                          // pha 2 theo thời gian (vòng 7): cả chuyến 0,5..0,8 s
                var L = 0, x0 = c.px, y0 = c.py;
                for (var k2 = 0; k2 < c.route.length; k2++) {
                    L += Math.sqrt((c.route[k2][0] - x0) * (c.route[k2][0] - x0) + (c.route[k2][1] - y0) * (c.route[k2][1] - y0));
                    x0 = c.route[k2][0]; y0 = c.route[k2][1];
                }
                c.routeLen = L;
                var lo = Math.sqrt((c.exitX - c.hx) * (c.exitX - c.hx) + (c.exitY - c.hy) * (c.exitY - c.hy));
                var trip = Math.min(this.tripMax > 0 ? this.tripMax : 9, this.tripT0 + this.tripK * (lo + L));
                c.routeDur = Math.max(this.routeMin, trip - c.outT);
                c.routeT = 0;
                c.rx0 = c.px; c.ry0 = c.py;
            } else if (!c.route.length) { c.state = GONE; ev.push({ type: 'arrive', car: c }); }
        }
    };

    Park.prototype._updateRoute = function (c, dt, ev) {
        if (this.tripT0 > 0) {
            c.routeT = Math.min(1, c.routeT + dt / Math.max(1e-3, c.routeDur));
            // chỗ logic = tỉ lệ routeT trên đường gấp khúc (không dùng cho luật; SHBoard vẽ đường cong riêng)
            var want = c.routeT * c.routeLen, x = c.rx0, y = c.ry0;
            for (var j = 0; j < c.route.length; j++) {
                var sx = c.route[j][0] - x, sy = c.route[j][1] - y, sl = Math.sqrt(sx * sx + sy * sy);
                if (sl > 1e-4) c.heading = Math.atan2(sx, -sy) / D2R;
                if (want <= sl) { x += sx * want / Math.max(1e-6, sl); y += sy * want / Math.max(1e-6, sl); want = 0; break; }
                want -= sl; x = c.route[j][0]; y = c.route[j][1];
            }
            c.px = x; c.py = y;
            if (c.routeT >= 1) { c.state = GONE; ev.push({ type: 'arrive', car: c }); }
            return;
        }
        var mv = this.speed * dt;
        while (mv > 0 && c.leg < c.route.length) {
            var tg = c.route[c.leg], dx = tg[0] - c.px, dy = tg[1] - c.py, l = Math.sqrt(dx * dx + dy * dy);
            if (l > 1e-4) c.heading = Math.atan2(dx, -dy) / D2R;
            if (mv >= l) { c.px = tg[0]; c.py = tg[1]; mv -= l; c.leg++; }
            else { c.px += dx / l * mv; c.py += dy / l * mv; mv = 0; }
        }
        if (c.leg >= c.route.length) { c.state = GONE; ev.push({ type: 'arrive', car: c }); }
    };

    Park.prototype._hitStanding = function (c, px, py) {
        for (var i = 0; i < this.cars.length; i++) {
            var o = this.cars[i];
            if (o === c || o.state !== PARKED) continue;
            var rr = o.radius + c.radius, dx = o.px - px, dy = o.py - py;
            if (dx * dx + dy * dy >= rr * rr) continue;
            if (obbOverlap(px, py, c.r, c.f, c.hw, c.hh, o.px, o.py, o.r, o.f, o.hw, o.hh)) return o;
        }
        return null;
    };

    return {
        PARKED: PARKED, OUT: OUT, ROUTE: ROUTE, LIFT: LIFT, GONE: GONE,
        create: function (layout, cfg) { return new Park().setLayout(layout, cfg); },
        obbOverlap: obbOverlap, rayExit: rayExit, routeToEntry: routeToEntry
    };
})();
