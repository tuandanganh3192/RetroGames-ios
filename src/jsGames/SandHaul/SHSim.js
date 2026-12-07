// FILE: src/jsGames/SandHaul/SHSim.js
/**
 * Một màn chơi, LOGIC THUẦN (không cc): tranh cát + bãi + ray + hạt bay — viết lại từ game_sim.gd của Sand Haulers.
 * Tick cố định 1/60 s, thứ tự mỗi tick (GR 0.1, 2.6; AUDIT #27, #42, #53-54):
 *   bãi (pha 1 quét va chạm / pha 2 đường vòng / đũa) -> ray (dt x timeScale; đứng khi dùng búa) -> hạt bay đáp ->
 *   acc += dt; reach = màu ở 6 hàng đáy -> hút (acc >= 0,02 s) hoặc búa -> vật lý cát -> acc = 0 nếu vừa hút ->
 *   kết thúc búa -> xét thua (kẹt) -> xét thắng.
 * Toạ độ màn: px thiết kế 1080 x 1920, gốc trên-trái, y XUỐNG. Bãi dùng toạ độ riêng (SHPark), đổi bằng parkToScreen.
 *
 *   var sim = SHSim.create(level, pic, 'g29', 0);     // level, pic = SHLevels.get(n)
 *   sim.tick();  sim.tapScreen(x, y);  sim.beginProp(SHSim.HAMMER); sim.revive(); sim.buySlot(); sim.drainEvents()
 * Sự kiện: bounce, left, arrive, parking_empty, toast, tutorial_done, prop_used, prop_done, win, lose, revived.
 *
 * Máy bay CẦU VỒNG (đạo cụ 3, anh 16/11 thay Shuffle "khó hiểu"): bấm -> một máy bay lớn màu RAINBOW_COLOR (= SHGrid.ANY)
 * vào đường lăn qua chỗ VIP (như máy bay đũa phép; sân đỗ giữ nguyên, đường lăn đầy vẫn dùng được), hạn ngạch rainbowCap,
 * hút hạt MỌI màu theo đúng luật hút thường (tầm hút, cửa sổ ±1 phần, <= 40 hạt / lượt, thứ tự slot); đầy thì cất cánh như
 * thường (_fullLeft chờ nó như máy bay đầy khác). Bảo toàn hạn ngạch: mỗi hạt màu c cầu vồng lấy -> trừ 1 hạn ngạch của một
 * máy bay màu c (_rainbowTake) -> tổng hạn ngạch còn lại của màu c LUÔN = số hạt c còn trên tranh như luật gốc: không máy
 * bay nào chờ cát không còn (không kẹt oan), máy bay đường lăn được trừ trước nên đầy sớm hơn và nhả chỗ.
 */
var SHSim = (function () {
    var NONE = 0, HAMMER = 1, WAND = 2, RAINBOW = 3;
    var RAINBOW_COLOR = SHGrid.ANY;

    /** Nhân mỗi pixel tranh thành s x s hạt + độ sáng từng hạt (GR 2.5: 8 % hạt tối 0,8-1,0; nhiễu 5 % tự chọn). */
    function expandGrains(pic, s, rc, seed) {
        var w = pic.w, h = pic.h, gw = w * s, gh = h * s, ids = new Uint8Array(gw * gh), sh = new Uint8Array(gw * gh);
        var r = SHTune.rng(seed), frac = rc.variance_fraction, vmin = rc.variance_min_brightness, noise = rc.grain_noise;
        for (var gy = 0; gy < gh; gy++) {
            var py = (gy / s) | 0;
            for (var gx = 0; gx < gw; gx++) {
                var i = gy * gw + gx;
                ids[i] = pic.data[py * w + ((gx / s) | 0)];
                var br = 1 - r.next() * noise;
                if (r.next() < frac) br *= r.range(vmin, 1);
                sh[i] = Math.max(1, Math.min(255, Math.round(br * 255)));
            }
        }
        return [ids, sh, gw, gh];
    }

    function Sim() {}
    Sim.CLEAR_MAX = 10;     // hết cát -> chờ máy bay đầy cuối cùng cất cánh tối đa 10 s rồi thắng (15/11)

    /** layoutPatch (tuỳ chọn): gộp đè cfg.layout — SHBoard truyền park_box theo chiều cao máy (sim và hình cùng hình học). */
    Sim.prototype.setup = function (lv, pic, prof, attempt, layoutPatch) {
        var cfg = this.cfg = SHTune.profile(prof);
        if (layoutPatch) cfg.layout = SHTune.merge(cfg.layout, layoutPatch);
        this.profile = cfg.name;
        this.level = lv;
        this.levelId = lv.id | 0;
        this.pic = pic;
        this.rng = SHTune.rng(SHTune.hash(cfg.name + '|' + this.levelId + '|' + (attempt | 0)));
        this.dt = 1 / cfg.sim_fps;
        this.time = 0;
        this.tickCount = 0;
        this.cellScale = Math.max(1, lv.cs | 0 || 2);
        var g = expandGrains(pic, this.cellScale, cfg.sand_render, this.levelId * 7919 + 13);
        this.grid = SHGrid.create(g[2], g[3], g[0], g[1], cfg.sand);
        var su = cfg.suction;
        // màn khó (su.hard_ids) giữ tầm hút nông su.rows_hard (14/11: màn thường hút sâu hơn cho nhanh, màn khó vẫn là điểm nghẽn)
        this.suctionRows = su.rows_hard && su.hard_ids && su.hard_ids.indexOf(this.levelId) >= 0 ? su.rows_hard : su.rows;
        // đường cong độ khó (15/11): gói màn có `rows` (gen-layouts ghi từ tools/sandhaul/curve.json) thì dùng tầm hút của màn —
        // màn dễ đầu game hút sâu hơn (nhiều màu lộ -> ít kẹt, nhanh qua), càng về sau càng nông
        if ((lv.rows | 0) > 0) this.suctionRows = lv.rows | 0;
        this.partFactor = su.column_part_factor;
        this.collectOnTrack = cfg.layout.collect_map === 'track';
        this.maxPer = su.max_per_slot_per_tick;
        this.interval = su.interval;
        this.acc = 0;
        this.jamDelay = cfg.rules.jam_fail_delay;
        this.propGrace = cfg.rules.prop_grace;
        this.parkEmptyScale = cfg.track.timescale_parking_empty;
        var layout = cfg.parking.layout_set === 'big' ? lv.park : (lv.ref || lv.park);
        this.park = SHPark.create(layout, cfg.parking);
        this.layoutSrc = layout;
        this.track = SHTrack.create(cfg.track, cfg.track_slots, cfg.layout);
        this.track.tileSands = this.cellScale;
        this.fly = SHFly.create(cfg.particles, SHTune.rng(this.rng.u32()), this.dt);
        this._geometry();
        this.track.y = this.trackY;
        // getEntryWorldPos = (L', y - 70) Cocos y-up = 70 px DƯỚI đường ray (GR 1.1 / 1.3)
        var L0 = cfg.layout, ent = this.track.loop === 'ring' ?
            this.screenToPark(this.track.joinX, L0.track_hold_y > 0 ? L0.track_hold_y : this.trackY + 2 * this.track.loopR + 60) :
            this.screenToPark(this.track.leftX, this.trackY + cfg.track.entry_offset_y);
        this.park.entry = ent;
        this.park.computeRealOutSteps();
        // trạng thái
        this.paused = false;
        this.won = false;
        this.clearT = 0;
        this.lost = false;
        this.failFired = false;
        this.jamOn = false;
        this.jamT = 0;
        this.grace = 0;
        this.timeScale = 1;
        this.usingProp = false;
        this.propMode = NONE;
        this.prop1Car = null;
        this.prop1Absorbing = false;
        this.prop1Finishing = false;
        this.revives = 0;
        this.slotsBought = 0;
        this.collected = 0;
        this.collectedRainbow = 0;           // phần của `collected` do máy bay cầu vồng hút (sim-test: bảo toàn hạt)
        this.rainbows = 0;
        this.events = [];
        this.allocErrors = [];
        this._slots = [];
        this._slotCar = [];
        this._p = { x: 0, y: 0 };
        this._allocate();
        this.rainbowCap = this._rainbowCap();
        this.tutorialActive = !!lv.tut;
        this.reach = this.grid.reachFlags(this.suctionRows);
        return this;
    };

    Sim.prototype._geometry = function () {
        var L = this.cfg.layout, scale = this.cfg.picture_scale, grid = this.grid;
        if (L.pic_box) { this._geometryBoxes(L); return; }
        var dispW = L.picture_base_width * scale, dispH = dispW * grid.H / grid.W;
        var bottom = L.parking_top - (L.picture_gap_base + L.picture_gap_per_scale * scale);
        this.picRect = { x: L.design_w * 0.5 - dispW * 0.5, y: bottom - dispH, w: dispW, h: dispH };
        this.cellPx = dispW / grid.W;
        this.trackY = (bottom + L.parking_top) * 0.5;
        var availH = L.design_h - L.bottom_bar_h - L.parking_top;
        this.parkScale = Math.min(availH / this.park.height, (L.design_w - 60) / this.park.width);
        this.parkOrigin = { x: (L.design_w - this.park.width * this.parkScale) * 0.5, y: L.parking_top };
    };

    /**
     * Bố cục hộp rõ ràng (v5 / v6): tranh W x H vừa pic_box, ray theo track_*. Bãi: khung bao CHẶT của hình vẽ máy bay
     * (SHPark.footprintBox — sải cánh / dáng nằm ngang) đặt vừa park_box, cỡ = min(rộng, cao, parking.max_park_scale)
     * (bãi ít máy bay không to quá mockup), canh giữa; rồi bãi LOGIC = chính park_box (SHPark.refit dời xe + đặt rect ra)
     * -> máy bay chạy ra / men theo đúng viền vàng của sân đỗ trên màn.
     */
    Sim.prototype._geometryBoxes = function (L) {
        var g = this.grid, B = L.pic_box, k = Math.min(B.w / g.W, B.h / g.H), w = g.W * k, h = g.H * k;
        this.picRect = { x: B.x + (B.w - w) * 0.5, y: B.y + (B.h - h) * 0.5, w: w, h: h };
        this.cellPx = k;
        this.trackY = L.track_y;
        var P = L.park_box, pk = this.park, bb = pk.footprintBox(), cap = +this.cfg.parking.max_park_scale;
        var bw = Math.max(1, bb.x1 - bb.x0), bh = Math.max(1, bb.y1 - bb.y0);
        var ps = Math.min(P.w / bw, P.h / bh);
        if (cap > 0) ps = Math.min(ps, cap);
        var YW = P.w / ps, YH = P.h / ps;
        pk.refit(YW, YH, (YW - bw) * 0.5 - bb.x0, (YH - bh) * 0.5 - bb.y0);
        this.parkScale = ps;
        this.parkOrigin = { x: P.x, y: P.y };
    };

    Sim.prototype.screenToPark = function (x, y) {
        return { x: (x - this.parkOrigin.x) / this.parkScale, y: (y - this.parkOrigin.y) / this.parkScale };
    };

    Sim.prototype.parkToScreen = function (x, y) {
        return { x: this.parkOrigin.x + x * this.parkScale, y: this.parkOrigin.y + y * this.parkScale };
    };

    Sim.prototype._allocate = function () {
        var pic = this.pic, s2 = this.cellScale * this.cellScale, counts = new Int32Array(256), i, c;
        for (c = 1; c < 256; c++) counts[c] = (pic.counts[c] || 0) * s2;
        this.counts = counts;
        var vehicles = [], cars = this.park.cars;
        for (i = 0; i < cars.length; i++) vehicles.push({ id: cars[i].id, bullet: cars[i].seats, step: cars[i].step });
        var al = this.cfg.allocator;
        var fm = SHAlloc.frontMid(pic.data, pic.w, pic.h, this.cellScale, al.front_segment_percent, al.mid_segment_percent);
        var forcedBox = 0, forcedColor = 0;
        // GR 3.3 bước 5: chỉ màn 1 (màn tutorial chỉ vào CCubeBox0)
        if (this.levelId === al.force_color_level && al.force_tutorial_color) {
            for (c = 1; c < 256; c++) if (fm[0][c] > 0 && (forcedColor === 0 || fm[0][c] > fm[0][forcedColor])) forcedColor = c;
            for (i = 0; i < cars.length; i++) if (cars[i].seats > 0) { forcedBox = cars[i].id; break; }
        }
        this.tutorialCarId = forcedBox > 0 ? forcedBox : 1;
        var res = SHAlloc.allocate(counts, vehicles, fm[0], fm[1], forcedBox, forcedColor, !!al.random_car_colors, this.rng);
        // vòng 6 (13/11, profile live): màn có `ref.alloc` [màu, lượng ...] theo thứ tự xe (tools/sandhaul/tune-alloc.js tìm bằng
        // SHSim + SHBot: xe ra được sớm mang đúng màu sát ray, màn dễ đầu game bot thường thắng) -> dùng nó; sai bất biến
        // (tranh đổi, số xe lệch) thì giữ kết quả allocator. ĐỔI LUẬT so với GR 3.3 (màu xe tính lại lúc vào màn).
        var A = al.level_alloc && this.layoutSrc ? this.layoutSrc.alloc : null;
        if (A && A.length === cars.length * 2) {
            var own = { success: true, error: '', assign: {} };
            for (i = 0; i < cars.length; i++) own.assign[cars[i].id] = [A[2 * i], A[2 * i + 1]];
            if (!SHAlloc.check(counts, vehicles, own).length) { res = own; this.levelAlloc = true; }
        }
        this.allocErrors = SHAlloc.check(counts, vehicles, res);
        if (res.success) {
            for (i = 0; i < cars.length; i++) {
                var a = res.assign[cars[i].id];
                if (a) { cars[i].color = a[0]; cars[i].quota = a[1]; }
            }
        }
    };

    /**
     * Hạn ngạch máy bay cầu vồng = sức chứa trung bình một máy bay LỚN của màn (allocator chia hạt theo ghế: hạt / ghế cả bãi
     * x ghế cỡ rainbow_size) x rainbow_cap_k (1,5: cân ở SHTune). Màn 10-30 (mở ở màn 10): ~940-1 920 hạt = 3-6 % tranh.
     */
    Sim.prototype._rainbowCap = function () {
        var R = this.cfg.rules, sz = this.cfg.parking.sizes, seats = 0, cars = this.park.cars, i;
        var rs = sz[Math.min(sz.length - 1, Math.max(0, R.rainbow_size | 0))].seats;
        for (i = 0; i < cars.length; i++) seats += Math.max(1, cars[i].seats);
        return Math.max(1, Math.round(this.grid.initialTotal * rs / Math.max(1, seats) * (+R.rainbow_cap_k || 1)));
    };

    // ---------------------------------------------------------------- tick
    Sim.prototype.tick = function () {
        if (this.paused || this.won || this.lost) return;
        var dt = this.dt, ev = this._pev || (this._pev = []), i;
        this.time += dt;
        this.tickCount++;
        ev.length = 0;
        this.park.update(dt, ev);
        for (i = 0; i < ev.length; i++) this._onParking(ev[i]);
        if (!this.trackPaused()) this.track.update(dt * this.timeScale);
        this.fly.update(dt);
        this.acc += dt;
        this.reach = this.grid.reachFlags(this.suctionRows);
        if (this.prop1Absorbing) this._prop1Absorb();
        else if (this.propMode !== HAMMER && this.acc >= this.interval && !this.prop1Finishing) this._runCollection();
        this.grid.step();
        if (this.acc >= this.interval) this.acc = 0;
        if (this.prop1Finishing && this.fly.count() === 0) this._prop1Complete();
        this._checkJam(dt);
        if (!this.won && this.grid.initialTotal > 0 && this.grid.isClear() && this.fly.count() === 0) {
            // hết cát: chờ máy bay ĐẦY cuối cùng cất cánh xong (DONE) mới thắng (anh 15/11 "phải sau khi máy bay cuối cùng bay đi
            // thì mới hết ván và hiện popup hoàn thành"); máy bay chưa đầy (không bao giờ cất cánh) không chờ; trần CLEAR_MAX giây
            this.clearT = (this.clearT || 0) + dt;
            if (!this._fullLeft() || this.clearT > Sim.CLEAR_MAX) {
                this.won = true;
                this.events.push({ type: 'win' });
            }
        }
    };

    /** Còn máy bay ĐẦY trên đường lăn / hàng chờ / đường về (sẽ còn cất cánh)? */
    Sim.prototype._fullLeft = function () {
        var t = this.track, L = [t.cars, t.queue, t.ret || []], i, j;
        for (i = 0; i < L.length; i++) for (j = 0; j < L[i].length; j++) if (L[i][j].isFull()) return true;
        return false;
    };

    Sim.prototype.trackPaused = function () {
        return this.propMode === HAMMER || this.prop1Absorbing || this.prop1Finishing;
    };

    Sim.prototype._onParking = function (e) {
        var c = e.car;
        if (e.type === 'bounce') {
            this.track.releaseSlot();
            c.slot = -1;
            this.events.push({ type: 'bounce', car: c.id, hit: e.hit.id, x: e.x, y: e.y });
        } else if (e.type === 'left') {
            this.events.push({ type: 'left', car: c.id });
            this._checkParkingEmpty();
        } else if (e.type === 'arrive') {
            var tc;
            if (c.vip) {
                tc = this.track.execSlot(this.track.vipId, c.id, c.size, c.seats, c.color, c.quota, this.time);
                this.usingProp = false;
                this.events.push({ type: 'prop_done', prop: WAND });
            } else tc = this.track.execSlot(c.slot, c.id, c.size, c.seats, c.color, c.quota, this.time);
            // cầu vồng đã hút hết phần màu của nó (_rainbowTake): đầy ngay, cất cánh luôn (không rơi về cap dự phòng GR 3.6)
            if (c.drained && c.quota <= 0) tc.cap = 0;
            this.events.push({ type: 'arrive', car: c.id, uid: tc.uid });
        }
    };

    Sim.prototype._checkParkingEmpty = function () {
        if (this.park.onDesktopCount() === 0 && this.timeScale !== this.parkEmptyScale) {
            this.timeScale = this.parkEmptyScale;
            this.events.push({ type: 'parking_empty' });
        }
    };

    /** Phần tranh (0..47) phía trên x của ray (AUDIT #29: collect_map 'track' tự chọn, 'picture' = đúng GR). */
    Sim.prototype.partOf = function (x) {
        if (this.collectOnTrack) {
            var t = this.track;
            return Math.floor((x - t.leftX) / Math.max(1, t.rightX - t.leftX) * this.partFactor);
        }
        return Math.floor((x - this.picRect.x) / this.picRect.w * this.partFactor);
    };

    /** GR 1.5: mọi xe hút được có màu đang lộ hút hạt cùng màu trong `rows` hạt đáy của các cột ±1/48 quanh x. */
    Sim.prototype._runCollection = function () {
        var cars = this.track.collectable();
        if (!cars.length) return;
        var slots = this._slots, slotCar = this._slotCar, n = 0;
        for (var i = 0; i < cars.length; i++) {
            var c = cars[i];
            if (!this.reach[c.color]) continue;
            var part = this.partOf(c.x);
            if (part < 0 || part >= this.partFactor) continue;
            if (!slots[n]) slots[n] = { color: 0, rem: 0, part: 0 };
            slots[n].color = c.color;
            slots[n].rem = c.remaining();
            slots[n].part = part;
            slotCar[n] = c;
            n++;
        }
        if (!n) return;
        slots.length = n;
        var got = this.grid.collect(slots, this.suctionRows, this.maxPer, false, this.partFactor);
        this._applyCollect(got, slotCar);
    };

    Sim.prototype._applyCollect = function (got, slotCar) {
        var g = this.grid, out = g.out, W = g.W, ox = this.picRect.x, oy = this.picRect.y, cp = this.cellPx;
        for (var k = 0; k < got; k++) {
            var c = slotCar[out[2 * k]], cell = out[2 * k + 1], gx = cell % W, gy = (cell - gx) / W;
            c.inFlight++;
            this.fly.spawn(c, ox + (gx + 0.5) * cp, oy + (gy + 0.5) * cp, c.x, this.trackY, cp, g.id[cell], g.sh[cell]);
            if (c.rainbow) { this._rainbowTake(g.id[cell]); this.collectedRainbow++; }
            g.erase(cell);
            this.collected++;
        }
    };

    /**
     * Cầu vồng vừa lấy 1 hạt màu v -> trừ 1 hạn ngạch của một máy bay màu v (tổng hạn ngạch còn lại của màu v = số hạt v còn
     * trên tranh, như lúc chia). Trước: máy bay đã lên đường lăn (đang chạy / chờ / về) còn thiếu ÍT nhất -> đầy sớm, cất cánh,
     * nhả chỗ; không có thì máy bay chưa tới đường lăn (bãi / đang chạy vào) có hạn ngạch LỚN nhất (chia đều, ít máy bay rỗng).
     * Hạn ngạch về 0 (màu đó hết hẳn): máy bay bãi đó tới đường lăn là đầy ngay (cap 0, _onParking) và cất cánh luôn.
     */
    Sim.prototype._rainbowTake = function (v) {
        var t = this.track, L = [t.cars, t.queue, t.ret || []], best = null, i, j, c;
        for (i = 0; i < L.length; i++) {
            for (j = 0; j < L[i].length; j++) {
                c = L[i][j];
                if (c.rainbow || c.color !== v || c.remaining() <= 0) continue;
                if (!best || c.remaining() < best.remaining() || (c.remaining() === best.remaining() && c.uid < best.uid)) best = c;
            }
        }
        if (best) { best.cap--; return; }
        var pc = this.park.cars;
        for (i = 0; i < pc.length; i++) {
            c = pc[i];
            if (c.state === SHPark.GONE || c.color !== v || c.quota <= 0) continue;
            if (!best || c.quota > best.quota) best = c;
        }
        if (best) { best.quota--; best.drained = true; }
    };

    /** GR 1.8 _checkSandJamFail: thua khi ray đầy + không tiến triển kéo dài 0,5 s; ân hạn 3 s sau mỗi đạo cụ. */
    Sim.prototype._checkJam = function (dt) {
        if (this.grace > 0) this.grace = Math.max(0, this.grace - dt);
        if (this.jamOn) this.jamT += dt;
        if (this.failFired || this.grid.isClear()) { this._jamReset(); return; }
        if (this.usingProp || this.propMode !== NONE) { this._jamReset(); this.grace = this.propGrace; return; }
        if (this.grace > 0 || !this.track.isFull()) { this._jamReset(); return; }
        if (this.hasProgress()) { this._jamReset(); return; }
        if (!this.jamOn) { this.jamOn = true; this.jamT = 0; return; }
        if (this.jamT < this.jamDelay) return;
        this.failFired = true;
        this.lost = true;
        this.events.push({ type: 'lose' });
    };

    Sim.prototype._jamReset = function () { this.jamOn = false; this.jamT = 0; };

    /** _hasAnySandMatchProgress(reach) (AUDIT #55-56). */
    Sim.prototype.hasProgress = function () {
        var re = this.reach, any = false, i, c;
        for (i = 1; i < 255; i++) if (re[i]) { any = true; break; }
        if (!any) return false;
        if (this.fly.count() > 0 || this.park.slotHeadingCount() > 0) return true;
        var tc = this.track.cars;
        for (i = 0; i < tc.length; i++) {
            c = tc[i];
            if (c.state === SHTrack.ACTIVE && c.remaining() > 0 && re[c.color]) return true;
        }
        var q = this.track.waiting();
        for (i = 0; i < q.length; i++) if (q[i].remaining() > 0 && re[q[i].color]) return true;
        return false;
    };

    // ---------------------------------------------------------------- input
    /** Chạm ở toạ độ màn (px thiết kế, y xuống). Trả mã: blocked / none / busy / full / go / hammer / wand. */
    Sim.prototype.tapScreen = function (x, y) {
        if (this.paused || this.won || this.lost) return 'blocked';
        if (this.propMode === HAMMER) return this.tapTrack(x, y);
        var p = this.screenToPark(x, y), c = this.park.carAt(p.x, p.y);
        if (!c) return 'none';
        if (this.propMode === WAND) return this._wandPick(c);
        return this.tapCar(c);
    };

    /** GR 1.3 onTouch: giữ slot NGAY rồi chạy theo mũi tên (không kiểm đường trước). */
    Sim.prototype.tapCar = function (c) {
        if (!c || c.state !== SHPark.PARKED) return 'busy';
        if (this.propMode !== NONE) return 'busy';
        var slot = this.track.occupySlot();
        if (slot === -1) {
            this.events.push({ type: 'toast', key: this.track.canExpand() ? 'buy_slot' : 'track_full' });
            return 'full';
        }
        this.park.launch(c, slot);
        if (this.tutorialActive && c.id === this.tutorialCarId) {
            this.tutorialActive = false;
            this.events.push({ type: 'tutorial_done' });
        }
        return 'go';
    };

    Sim.prototype.tapTrack = function (x, y) {
        if (this.propMode !== HAMMER) return 'none';
        var c = this.track.findAt(x, y, 70);
        if (!c || !this.hammerSelectable(c) || c.color < 1) return 'none';
        this.propMode = NONE;
        this.prop1Car = c;
        this.prop1Absorbing = true;
        this.events.push({ type: 'prop_used', prop: HAMMER, uid: c.uid });
        return 'hammer';
    };

    Sim.prototype.hammerSelectable = function (c) {
        return c.state === SHTrack.ACTIVE && !c.rainbow && c.remaining() > 0 && c.x >= this.track.leftX && c.x <= this.track.rightX;
    };

    // ---------------------------------------------------------------- đạo cụ (GR 5)
    /** '' = dùng được, còn lại = mã lý do (lớp vẽ đổi ra chữ). */
    Sim.prototype.propBlockReason = function (kind) {
        if (this.won || this.lost) return 'ended';
        if (this.usingProp || this.propMode !== NONE) return 'busy';
        if (kind === HAMMER) {
            if (this.grid.total <= 0) return 'no_sand';
            var cs = this.track.cars, any = false;
            for (var i = 0; i < cs.length; i++) if (this.hammerSelectable(cs[i])) any = true;
            if (!any) return 'no_track_car';
        } else if (kind === WAND) {
            if (this.track.vipBusy()) return 'vip_busy';
            if (this.park.parkedCount() === 0) return 'no_parked';
        } else if (kind === RAINBOW) {
            if (this.track.vipBusy()) return 'vip_busy';
            if (this.grid.total <= 0) return 'no_sand';
        }
        return '';
    };

    /**
     * HAMMER / WAND vào chế độ chọn xe (trừ lượt khi chọn: sự kiện prop_used); RAINBOW áp ngay: máy bay cầu vồng vào đường lăn
     * qua chỗ VIP (cùng đường máy bay đũa phép tới), ân hạn kẹt prop_grace như mọi đạo cụ. prop_used.uid = máy bay đường lăn.
     */
    Sim.prototype.beginProp = function (kind) {
        if (this.propBlockReason(kind) !== '') return false;
        if (kind === HAMMER || kind === WAND) {
            this.propMode = kind;
            this.usingProp = true;
        } else if (kind === RAINBOW) {
            var R = this.cfg.rules, sz = this.cfg.parking.sizes, si = Math.min(sz.length - 1, Math.max(0, R.rainbow_size | 0));
            var tc = this.track.execSlot(this.track.vipId, 0, si, sz[si].seats, RAINBOW_COLOR, this.rainbowCap, this.time);
            tc.rainbow = true;
            this.rainbows++;
            this.grace = this.propGrace;
            this.events.push({ type: 'prop_used', prop: RAINBOW, uid: tc.uid });
            this.events.push({ type: 'prop_done', prop: RAINBOW });
        }
        return true;
    };

    Sim.prototype.cancelProp = function () {
        if (this.propMode === HAMMER || this.propMode === WAND) { this.propMode = NONE; this.usingProp = false; }
    };

    Sim.prototype._wandPick = function (c) {
        this.park.lift(c);
        this.propMode = NONE;
        this.events.push({ type: 'prop_used', prop: WAND, car: c.id });
        this._checkParkingEmpty();
        return 'wand';
    };

    /** Búa (GR 5.2): rows = H, không giới hạn mỗi lượt, mọi cột; thường xong trong 1 tick. Ray đứng tới khi hạt đáp hết. */
    Sim.prototype._prop1Absorb = function () {
        var c = this.prop1Car, rem = c.remaining();
        if (rem <= 0 || this.grid.count[c.color] <= 0) { this._finishProp1(); return; }
        var part = Math.min(this.partFactor - 1, Math.max(0, this.partOf(c.x)));
        var slots = [{ color: c.color, rem: rem, part: part }];
        var got = this.grid.collect(slots, this.grid.H, 0, true, this.partFactor);
        if (!got) { this._finishProp1(); return; }
        this._applyCollect(got, [c]);
    };

    Sim.prototype._finishProp1 = function () {
        this.prop1Absorbing = false;
        if (this.fly.count() === 0) this._prop1Complete(); else this.prop1Finishing = true;
    };

    Sim.prototype._prop1Complete = function () {
        this.prop1Finishing = false;
        this.prop1Car = null;
        this.usingProp = false;
        this.events.push({ type: 'prop_done', prop: HAMMER });
    };

    // ---------------------------------------------------------------- hồi sinh / mua chỗ (GR 1.4, 1.9)
    Sim.prototype.canRevive = function () { return this.lost && this.track.canExpand(); };

    Sim.prototype.revive = function () {
        if (!this.lost || !this.track.canExpand()) return false;
        this.track.expand();
        this.revives++;
        this.lost = false;
        this.failFired = false;
        this._jamReset();
        this.acc = 0;
        this.events.push({ type: 'revived' });
        return true;
    };

    Sim.prototype.buySlot = function () {
        if (this.track.expand()) { this.slotsBought++; return true; }
        return false;
    };

    /** Cheat gói test (THẮNG NGAY): xoá hết cát còn lại; hạt đang bay vẫn đáp -> tick sau thắng như thường. */
    Sim.prototype.cheatClear = function () {
        var g = this.grid, n = g.W * g.H;
        for (var i = 0; i < n; i++) if (g.id[i]) g.erase(i);
    };

    // ---------------------------------------------------------------- tiện ích
    Sim.prototype.progressPercent = function () {
        var g = this.grid;
        if (g.initialTotal <= 0) return 100;
        return Math.min(100, Math.ceil((g.initialTotal - g.total) * 100 / g.initialTotal));
    };

    /** Băm trạng thái (test tất định). */
    Sim.prototype.stateHash = function () {
        var h = this.grid.hash(), parts = [h, this.track.occupied, this.track.capacity, this.fly.count(), this.collected], i, c;
        for (i = 0; i < this.track.cars.length; i++) {
            c = this.track.cars[i];
            parts.push(c.uid, Math.round(c.x * 100), c.filled, c.inFlight);
        }
        for (i = 0; i < this.park.cars.length; i++) {
            c = this.park.cars[i];
            parts.push(c.id, c.state, c.color, c.quota);
        }
        return SHTune.hash(parts.join(','));
    };

    Sim.prototype.drainEvents = function () {
        var e = this.events;
        this.events = [];
        return e;
    };

    return {
        NONE: NONE, HAMMER: HAMMER, WAND: WAND, RAINBOW: RAINBOW, RAINBOW_COLOR: RAINBOW_COLOR,
        create: function (lv, pic, prof, attempt, layoutPatch) { return new Sim().setup(lv, pic, prof, attempt, layoutPatch); },
        expandGrains: expandGrains
    };
})();
