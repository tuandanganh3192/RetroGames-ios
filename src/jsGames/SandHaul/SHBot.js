// FILE: src/jsGames/SandHaul/SHBot.js
/**
 * Bot tham lam (harness + nút Bot gói test) — viết lại từ bot.gd của Sand Haulers. Không đụng cc.
 * Mỗi `interval` tick, nếu ray còn chỗ: bấm xe THÔNG ĐƯỜNG có màu đang lộ ở 6 hàng đáy (nhiều hạt lộ nhất trước, hoà
 * thì hạn ngạch nhỏ hơn); không có thì bấm xe thông đầu tiên (đếm "bấm sai"). assist: ray đầy mà không hạt nào đáp
 * trong stallS giây -> mua thêm chỗ. props = N: ray đầy + đứng propStall giây thì dùng đạo cụ (búa -> đũa -> máy bay cầu vồng,
 * mỗi loại tối đa N lần) — để harness chạy qua cả nhánh đạo cụ.
 *
 *   var bot = SHBot.create({ assist: true });  mỗi tick: bot.step(sim); sim.tick();
 *   SHBot.run(sim, bot, maxTicks, allowRevive) -> {result: 'win'|'lose'|'timeout', ticks, revives, ...}
 */
var SHBot = (function () {
    function Bot(o) {
        o = o || {};
        this.interval = o.interval || 6;
        this.waitForMatch = !!o.waitForMatch;
        this.assist = !!o.assist;
        this.stallS = o.stallS || 6;
        this.props = o.props | 0;
        this.propStall = o.propStall || 3;
        this.used = [0, 0, 0, 0];
        this.taps = 0;
        this.wrongTaps = 0;
        this.slotsBought = 0;
        this._t = 0;
        this._last = 0;
        this._stall = 0;
    }

    Bot.prototype.step = function (sim) {
        if (++this._t < this.interval) return;
        var dt = sim.dt * this._t;
        this._t = 0;
        if (sim.won || sim.lost || sim.paused || sim.usingProp || sim.propMode !== 0) return;
        var landed = sim.fly.landedTotal;
        if (landed !== this._last) { this._last = landed; this._stall = 0; } else this._stall += dt;
        var tr = sim.track;
        if (tr.occupied >= tr.capacity) {
            if (this.props && this._stall >= this.propStall && this._useProp(sim)) { this._stall = 0; return; }
            if (this.assist && this._stall >= this.stallS && tr.canExpand()) {
                sim.buySlot();
                this.slotsBought++;
                this._stall = 0;
            }
            return;
        }
        var ex = sim.park.exitableCars();
        if (!ex.length) return;
        var hist = sim.grid.reachHist(sim.suctionRows), pick = null;
        for (var i = 0; i < ex.length; i++) {
            var c = ex[i];
            if (hist[c.color] <= 0) continue;
            if (pick === null || hist[c.color] > hist[pick.color] || (hist[c.color] === hist[pick.color] && c.quota < pick.quota)) pick = c;
        }
        if (pick === null) {
            if (this.waitForMatch) return;
            pick = ex[0];
            this.wrongTaps++;
        }
        if (sim.tapCar(pick) === 'go') this.taps++;
    };

    /** Búa vào xe trên ray còn thiếu nhiều nhất; đũa vào xe đứng có màu đang lộ; máy bay cầu vồng. Trả true khi đã dùng. */
    Bot.prototype._useProp = function (sim) {
        var i, c, best = null;
        if (this.used[1] < this.props && sim.propBlockReason(1) === '') {
            for (i = 0; i < sim.track.cars.length; i++) {
                c = sim.track.cars[i];
                if (sim.hammerSelectable(c) && (best === null || c.remaining() > best.remaining())) best = c;
            }
            if (best && sim.beginProp(1)) {
                if (sim.tapScreen(best.x, sim.track.y) === 'hammer') { this.used[1]++; return true; }
                sim.cancelProp();
            }
        }
        if (this.used[2] < this.props && sim.propBlockReason(2) === '') {
            var hist = sim.grid.reachHist(sim.suctionRows), cars = sim.park.cars;
            for (i = 0; i < cars.length && !best; i++) if (cars[i].state === 0 && hist[cars[i].color] > 0) best = cars[i];
            if (best && sim.beginProp(2)) {
                var p = sim.parkToScreen(best.hx, best.hy);
                if (sim.tapScreen(p.x, p.y) === 'wand') { this.used[2]++; return true; }
                sim.cancelProp();
            }
        }
        if (this.used[3] < this.props && sim.propBlockReason(3) === '' && sim.beginProp(3)) { this.used[3]++; return true; }
        return false;
    };

    function run(sim, bot, maxTicks, allowRevive, onTick) {
        while (sim.tickCount < maxTicks) {
            bot.step(sim);
            sim.tick();
            if (onTick) onTick(sim);
            sim.drainEvents();
            if (sim.won) break;
            if (sim.lost) {
                if (allowRevive && sim.canRevive()) sim.revive();
                else break;
            }
        }
        return {
            result: sim.won ? 'win' : sim.lost ? 'lose' : 'timeout',
            ticks: sim.tickCount, time: Math.round(sim.time * 10) / 10, revives: sim.revives,
            slotsBought: bot.slotsBought, props: bot.used.slice(1), taps: bot.taps, wrongTaps: bot.wrongTaps, collisions: sim.park.collisions,
            left: sim.grid.total, percent: sim.progressPercent()
        };
    }

    return { create: function (o) { return new Bot(o); }, run: run };
})();
