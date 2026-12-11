// FILE: src/jsGames/DragonCastle/DCSim.js
// SINH TU DONG boi tools/dc/build-sim.js tu repo web dyna-rescue-3d (src/sim + src/data + src/config). DUNG SUA TAY.
// 45 module, target es5.
var DCSim = (function () {
"use strict";
var __assign = function (t) { for (var s, i = 1, n = arguments.length; i < n; i++) { s = arguments[i];
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p)) t[p] = s[p]; } return t; };
/* iterator over arrays, typed arrays, strings, Map (entries), Set (values) and native iterators, without Symbol */
function __iter(o) {
    if (o && typeof o.next === "function") return o;
    var list = null;
    if (typeof Map !== "undefined" && o instanceof Map) { list = []; o.forEach(function (v, k) { list.push([k, v]); }); }
    else if (typeof Set !== "undefined" && o instanceof Set) { list = []; o.forEach(function (v) { list.push(v); }); }
    else if (o != null && typeof o.length === "number") list = o;
    if (!list) throw new TypeError("DCSim: object is not iterable");
    var i = 0;
    return { next: function () { return i < list.length ? { value: list[i++], done: false } : { value: void 0, done: true }; } };
}
var __values = function (o) { return __iter(o); };
var __read = function (o, n) { var it = __iter(o), ar = [], r;
    while ((n === void 0 || n-- > 0) && !(r = it.next()).done) ar.push(r.value); return ar; };
var __spreadArray = function (to, from, pack) {
    var src = (from instanceof Array) ? from : __read(from);
    for (var i = 0; i < src.length; i++) to.push(src[i]); return to; };
var __rest = function (s, e) { var t = {}; for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0) t[p] = s[p]; return t; };
var __extends = function (d, b) { for (var p in b) if (Object.prototype.hasOwnProperty.call(b, p)) d[p] = b[p];
    function __() { this.constructor = d; } d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __()); };
var __createBinding = function (o, m, k, k2) { if (k2 === undefined) k2 = k;
    Object.defineProperty(o, k2, { enumerable: true, get: function () { return m[k]; } }); };
var __exportStar = function (m, o) { for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(o, p)) __createBinding(o, m, p); };
var __makeTemplateObject = function (c, r) { c.raw = r; return c; };
var __G = Function("return this")();
(function () {
    function def(o, k, f) { if (o && !o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); }
    def(Object, "assign", function (t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i];
        if (s) for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p)) t[p] = s[p]; } return t; });
    def(Object, "entries", function (o) { var r = []; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) r.push([k, o[k]]); return r; });
    def(Object, "values", function (o) { var r = []; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) r.push(o[k]); return r; });
    def(Object, "fromEntries", function (l) { var r = {}; var a = l instanceof Array ? l : __read(l);
        for (var i = 0; i < a.length; i++) r[a[i][0]] = a[i][1]; return r; });
    def(Array.prototype, "includes", function (v) { for (var i = 0; i < this.length; i++) if (this[i] === v || (v !== v && this[i] !== this[i])) return true; return false; });
    def(Array.prototype, "flatMap", function (f, t) { var r = []; for (var i = 0; i < this.length; i++) { var x = f.call(t, this[i], i, this);
        if (x instanceof Array) { for (var j = 0; j < x.length; j++) r.push(x[j]); } else r.push(x); } return r; });
    def(Array.prototype, "flat", function () { var r = []; for (var i = 0; i < this.length; i++) { var x = this[i];
        if (x instanceof Array) { for (var j = 0; j < x.length; j++) r.push(x[j]); } else r.push(x); } return r; });
    def(Array.prototype, "at", function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
    def(String.prototype, "padStart", function (n, s) { var r = String(this); s = s === undefined ? " " : String(s);
        while (r.length < n) r = s + r; return r.length > n && s.length > 1 ? r.slice(r.length - n) : r; });
    def(String.prototype, "includes", function (s, p) { return this.indexOf(s, p || 0) >= 0; });
    var T = ["Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array", "Float32Array", "Float64Array"];
    for (var i = 0; i < T.length; i++) {
        var C = __G[T[i]]; if (typeof C !== "function") continue;
        var P = C.prototype;
        def(P, "fill", function (v, s, e) { var n = this.length; s = s === undefined ? 0 : (s < 0 ? n + s : s); e = e === undefined ? n : (e < 0 ? n + e : e);
            for (var j = s; j < e; j++) this[j] = v; return this; });
        def(P, "map", (function (C) { return function (f, t) { var r = new C(this.length); for (var j = 0; j < this.length; j++) r[j] = f.call(t, this[j], j, this); return r; }; })(C));
        def(P, "includes", function (v) { for (var j = 0; j < this.length; j++) if (this[j] === v) return true; return false; });
        def(P, "indexOf", function (v) { for (var j = 0; j < this.length; j++) if (this[j] === v) return j; return -1; });
        def(P, "some", function (f, t) { for (var j = 0; j < this.length; j++) if (f.call(t, this[j], j, this)) return true; return false; });
        def(P, "every", function (f, t) { for (var j = 0; j < this.length; j++) if (!f.call(t, this[j], j, this)) return false; return true; });
        def(P, "reduce", function (f, a) { var j = 0; if (arguments.length < 2) a = this[j++]; for (; j < this.length; j++) a = f(a, this[j], j, this); return a; });
        def(P, "forEach", function (f, t) { for (var j = 0; j < this.length; j++) f.call(t, this[j], j, this); });
        def(P, "slice", (function (C) { return function (s, e) { var n = this.length; s = s === undefined ? 0 : (s < 0 ? n + s : s);
            e = e === undefined ? n : (e < 0 ? n + e : e); var r = new C(Math.max(0, e - s)); for (var j = s; j < e; j++) r[j - s] = this[j]; return r; }; })(C));
    }
})();
var __mods = {}, __cache = {};
function __resolve(from, req) {
    if (req.charAt(0) !== ".") return req;
    var parts = from.split("/"); parts.pop();
    var segs = req.split("/");
    for (var i = 0; i < segs.length; i++) { if (segs[i] === "..") parts.pop(); else if (segs[i] !== ".") parts.push(segs[i]); }
    var p = parts.join("/");
    if (__mods[p]) return p;
    if (__mods[p + "/index"]) return p + "/index";
    throw new Error("DCSim: cannot resolve " + req + " from " + from);
}
function __require(id) {
    if (__cache[id]) return __cache[id].exports;
    var fn = __mods[id]; if (!fn) throw new Error("DCSim: no module " + id);
    var module = { exports: {} }; __cache[id] = module;
    fn(function (r) { return __require(__resolve(id, r)); }, module, module.exports);
    return module.exports;
}
__mods["sim/ai/blastLines"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blastLineCells = blastLineCells;
exports.cellOnBlastLine = cellOnBlastLine;
exports.fireSchedule = fireSchedule;
exports.cellUnderFire = cellUnderFire;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var movement_1 = require("../systems/movement");
var types_1 = require("../types");
function blastLineCells(world, bomb) {
    var e_1, _a;
    var cells = [__assign({}, bomb.cell)];
    try {
        for (var DIRS_1 = __values(types_1.DIRS), DIRS_1_1 = DIRS_1.next(); !DIRS_1_1.done; DIRS_1_1 = DIRS_1.next()) {
            var dir = DIRS_1_1.value;
            var v = movement_1.DIR_VECTOR[dir];
            for (var i = 1; i <= bomb.fire; i++) {
                var x = bomb.cell.x + v.x * i;
                var z = bomb.cell.z + v.z * i;
                var tile = (0, grid_1.tileAt)(world.grid, x, z);
                if (tile === types_1.Tile.Hard)
                    break;
                cells.push({ x: x, z: z });
                if ((tile === types_1.Tile.Soft || (0, movement_1.burningBlockAt)(world, x, z)) && gameConfig_1.gameConfig.bombs.flameStopsAtFirstSoft.value)
                    break;
            }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (DIRS_1_1 && !DIRS_1_1.done && (_a = DIRS_1.return)) _a.call(DIRS_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
    return cells;
}
function cellOnBlastLine(world, cell) {
    return world.bombs.some(function (bomb) { return blastLineCells(world, bomb).some(function (c) { return (0, grid_1.sameCell)(c, cell); }); });
}
function fireSchedule(world, extra) {
    var e_2, _a;
    var _b;
    if (extra === void 0) { extra = []; }
    var _c = world.grid, width = _c.width, height = _c.height;
    var flameTicks = Math.round(gameConfig_1.gameConfig.bombs.flameSeconds.value * types_1.TICK_HZ);
    var chainDelay = gameConfig_1.gameConfig.bombs.chainDelayTicks.value;
    var stopsAtSoft = gameConfig_1.gameConfig.bombs.flameStopsAtFirstSoft.value;
    var windows = Array.from({ length: width * height }, function () { return []; });
    var burningUntil = new Map();
    try {
        for (var _d = __values(world.flames), _e = _d.next(); !_e.done; _e = _d.next()) {
            var flame = _e.value;
            var index = flame.cell.z * width + flame.cell.x;
            windows[index].push({ from: 0, to: flame.ticksLeft - 1 });
            if (flame.brokeBlock)
                burningUntil.set(index, Math.max((_b = burningUntil.get(index)) !== null && _b !== void 0 ? _b : 0, flame.ticksLeft));
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_e && !_e.done && (_a = _d.return)) _a.call(_d);
        }
        finally { if (e_2) throw e_2.error; }
    }
    var bombs = __spreadArray(__spreadArray([], __read(world.bombs), false), __read(extra), false).map(function (bomb) { return ({
        bomb: bomb,
        time: bomb.chainId !== null ? chainDelay : bomb.remote ? Infinity : Math.max(1, bomb.fuseTicks),
        done: false,
    }); });
    var _loop_1 = function () {
        var e_3, _f, e_4, _g;
        var next = void 0;
        try {
            for (var bombs_1 = (e_3 = void 0, __values(bombs)), bombs_1_1 = bombs_1.next(); !bombs_1_1.done; bombs_1_1 = bombs_1.next()) {
                var b = bombs_1_1.value;
                if (!b.done && b.time < Infinity && (!next || b.time < next.time))
                    next = b;
            }
        }
        catch (e_3_1) { e_3 = { error: e_3_1 }; }
        finally {
            try {
                if (bombs_1_1 && !bombs_1_1.done && (_f = bombs_1.return)) _f.call(bombs_1);
            }
            finally { if (e_3) throw e_3.error; }
        }
        if (!next)
            return "break";
        next.done = true;
        var time = next.time;
        var burn = function (index) {
            windows[index].push({ from: time, to: time + flameTicks - 1 });
        };
        burn(next.bomb.cell.z * width + next.bomb.cell.x);
        try {
            for (var DIRS_2 = (e_4 = void 0, __values(types_1.DIRS)), DIRS_2_1 = DIRS_2.next(); !DIRS_2_1.done; DIRS_2_1 = DIRS_2.next()) {
                var dir = DIRS_2_1.value;
                var v = movement_1.DIR_VECTOR[dir];
                var _loop_2 = function (i) {
                    var x = next.bomb.cell.x + v.x * i;
                    var z = next.bomb.cell.z + v.z * i;
                    var tile = (0, grid_1.tileAt)(world.grid, x, z);
                    if (tile === types_1.Tile.Hard)
                        return "break";
                    var index = z * width + x;
                    burn(index);
                    var other = bombs.find(function (b) { return !b.done && b.bomb.cell.x === x && b.bomb.cell.z === z; });
                    if (other) {
                        other.time = Math.min(other.time, time + chainDelay);
                        return "break";
                    }
                    if (!stopsAtSoft)
                        return "continue";
                    var until = burningUntil.get(index);
                    if (until !== undefined && time <= until)
                        return "break";
                    if (tile === types_1.Tile.Soft && until === undefined) {
                        burningUntil.set(index, time + flameTicks);
                        return "break";
                    }
                };
                for (var i = 1; i <= next.bomb.fire; i++) {
                    var state_2 = _loop_2(i);
                    if (state_2 === "break")
                        break;
                }
            }
        }
        catch (e_4_1) { e_4 = { error: e_4_1 }; }
        finally {
            try {
                if (DIRS_2_1 && !DIRS_2_1.done && (_g = DIRS_2.return)) _g.call(DIRS_2);
            }
            finally { if (e_4) throw e_4.error; }
        }
    };
    for (;;) {
        var state_1 = _loop_1();
        if (state_1 === "break")
            break;
    }
    return { width: width, windows: windows, bombTicks: new Map(bombs.map(function (b) { return [b.bomb, b.time]; })) };
}
function cellUnderFire(world, cell) {
    return world.flames.some(function (f) { return (0, grid_1.sameCell)(f.cell, cell); }) || cellOnBlastLine(world, cell);
}

};
__mods["sim/ai/index"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
__exportStar(require("./motion"), exports);
__exportStar(require("./steering"), exports);
__exportStar(require("./blastLines"), exports);

};
__mods["sim/ai/motion"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blocksMover = blocksMover;
exports.stepGridMover = stepGridMover;
var grid_1 = require("../grid");
var movement_1 = require("../systems/movement");
var types_1 = require("../types");
var EPS = 1e-6;
function blocksMover(world, passesSoft, x, z) {
    var tile = (0, grid_1.tileAt)(world.grid, x, z);
    if (tile === types_1.Tile.Hard)
        return true;
    if ((tile === types_1.Tile.Soft || (0, movement_1.burningBlockAt)(world, x, z)) && !passesSoft)
        return true;
    return (0, movement_1.bombAt)(world, x, z) !== undefined;
}
function distanceToNextCenter(pos, dir) {
    var v = movement_1.DIR_VECTOR[dir];
    var along = v.x !== 0 ? pos.x : pos.z;
    var sign = v.x !== 0 ? v.x : v.z;
    var next = sign > 0 ? Math.ceil(along - EPS) : Math.floor(along + EPS);
    var distance = Math.abs(next - along);
    return distance < EPS ? 1 : distance;
}
function snapToCell(pos) {
    var x = Math.round(pos.x);
    var z = Math.round(pos.z);
    return Math.abs(pos.x - x) < EPS && Math.abs(pos.z - z) < EPS ? { x: x, z: z } : pos;
}
function stepGridMover(mover, tilesPerSecond, blocked, chooseDir, stopAtCenter) {
    if (stopAtCenter === void 0) { stopAtCenter = false; }
    var remaining = tilesPerSecond / types_1.TICK_HZ;
    var _loop_1 = function () {
        if ((0, movement_1.isCentered)(mover.pos)) {
            var cell_1 = (0, grid_1.cellOf)(mover.pos);
            mover.pos = { x: cell_1.x, z: cell_1.z };
            mover.dir = chooseDir(cell_1, types_1.DIRS.filter(function (d) { return !blocked(cell_1.x + movement_1.DIR_VECTOR[d].x, cell_1.z + movement_1.DIR_VECTOR[d].z); }));
        }
        var result = (0, movement_1.moveAlong)(mover.pos, mover.dir, Math.min(remaining, distanceToNextCenter(mover.pos, mover.dir)), blocked);
        if (result.moved < EPS && result.blocked) {
            var reverse = movement_1.OPPOSITE[mover.dir];
            var retry = (0, movement_1.moveAlong)(mover.pos, reverse, Math.min(remaining, distanceToNextCenter(mover.pos, reverse)), blocked);
            if (retry.moved < EPS)
                return { value: void 0 };
            mover.dir = reverse;
            mover.pos = snapToCell(retry.pos);
            remaining -= retry.moved;
            if (stopAtCenter && (0, movement_1.isCentered)(mover.pos))
                return { value: void 0 };
            return "continue";
        }
        mover.pos = result.pos;
        remaining -= result.moved;
        if (result.blocked)
            return { value: void 0 };
        mover.pos = snapToCell(mover.pos);
        if (stopAtCenter && (0, movement_1.isCentered)(mover.pos))
            return { value: void 0 };
    };
    while (remaining > EPS) {
        var state_1 = _loop_1();
        if (typeof state_1 === "object")
            return state_1.value;
    }
}

};
__mods["sim/ai/steering"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GROUP_CHOOSE_DIR = void 0;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var rng_1 = require("../rng");
var movement_1 = require("../systems/movement");
var blastLines_1 = require("./blastLines");
var BLOCKED_DIR = {
    never: function (world, open, dir) {
        var _a;
        var sides = open.filter(function (d) { return d !== movement_1.OPPOSITE[dir]; });
        return sides.length > 0 ? (0, rng_1.pick)(world.rng, sides) : ((_a = open[0]) !== null && _a !== void 0 ? _a : dir);
    },
    always: function (world, open, dir) { return (open.includes(movement_1.OPPOSITE[dir]) ? movement_1.OPPOSITE[dir] : open.length > 0 ? (0, rng_1.pick)(world.rng, open) : dir); },
    random: function (world, open, dir) { return (open.length > 0 ? (0, rng_1.pick)(world.rng, open) : dir); },
};
function wanderDir(world, _cell, open, dir, tuning) {
    if (tuning.reverseChance > 0 && (0, rng_1.chance)(world.rng, tuning.reverseChance)) {
        var reverse = movement_1.OPPOSITE[dir];
        if (open.includes(reverse))
            return reverse;
    }
    if (tuning.turnChance > 0 && (0, rng_1.chance)(world.rng, tuning.turnChance)) {
        var turns = open.filter(function (d) { return d !== dir && d !== movement_1.OPPOSITE[dir]; });
        if (turns.length > 0)
            return (0, rng_1.pick)(world.rng, turns);
    }
    if (open.includes(dir))
        return dir;
    return BLOCKED_DIR[tuning.reverseWhenBlocked](world, open, dir);
}
function nearestPlayerCell(world, from) {
    var e_1, _a;
    var best = null;
    var bestDistance = Infinity;
    try {
        for (var _b = __values(world.players), _c = _b.next(); !_c.done; _c = _b.next()) {
            var player = _c.value;
            if (!player.alive)
                continue;
            var cell = (0, grid_1.cellOf)(player.pos);
            var distance = (0, grid_1.manhattan)(from, cell);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = cell;
            }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_1) throw e_1.error; }
    }
    return best;
}
function dirsToward(from, target) {
    var dirs = [];
    if (target.x < from.x)
        dirs.push('left');
    if (target.x > from.x)
        dirs.push('right');
    if (target.z < from.z)
        dirs.push('up');
    if (target.z > from.z)
        dirs.push('down');
    return dirs;
}
function chaseDir(world, cell, open, dir, tuning, avoidBlastLines) {
    var candidates = open;
    if (avoidBlastLines) {
        var safe = open.filter(function (d) {
            var v = movement_1.DIR_VECTOR[d];
            return !(0, blastLines_1.cellOnBlastLine)(world, { x: cell.x + v.x, z: cell.z + v.z });
        });
        if (safe.length > 0)
            candidates = safe;
    }
    var target = nearestPlayerCell(world, cell);
    if (target && (0, rng_1.chance)(world.rng, tuning.chaseChance)) {
        var toward = dirsToward(cell, target).filter(function (d) { return candidates.includes(d); });
        if (toward.length > 0)
            return (0, rng_1.pick)(world.rng, toward);
    }
    if (candidates.length > 0)
        return (0, rng_1.pick)(world.rng, candidates);
    return dir;
}
exports.GROUP_CHOOSE_DIR = {
    bouncer: wanderDir,
    wanderer: wanderDir,
    'ghost-wanderer': wanderDir,
    chaser: function (world, cell, open, dir, tuning) {
        return chaseDir(world, cell, open, dir, tuning, gameConfig_1.gameConfig.enemies.passAvoidsBlastLines.value);
    },
    'ghost-chaser': function (world, cell, open, dir, tuning) { return chaseDir(world, cell, open, dir, tuning, false); },
};

};
__mods["sim/battle/bot"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.botIntent = botIntent;
var gameConfig_1 = require("../../config/gameConfig");
var enemies_1 = require("../../data/enemies");
var ai_1 = require("../ai");
var grid_1 = require("../grid");
var rng_1 = require("../rng");
var bomb_1 = require("../state/bomb");
var player_1 = require("../state/player");
var movement_1 = require("../systems/movement");
var types_1 = require("../types");
var EPS = 1e-6;
var MONSTER_RADIUS_TILES = 2;
var MONSTER_LOOKAHEAD_TILES = 3;
var DEAD_END_WATCH_TICKS = 2 * types_1.TICK_HZ;
function axisOf(dir) {
    return dir === 'left' || dir === 'right' ? 'x' : 'z';
}
function offCenterAxis(pos) {
    if (Math.abs(pos.x - Math.round(pos.x)) > EPS)
        return 'x';
    if (Math.abs(pos.z - Math.round(pos.z)) > EPS)
        return 'z';
    return null;
}
function resolveMove(pos, desired) {
    if (desired === null)
        return null;
    var offAxis = offCenterAxis(pos);
    if (offAxis === null || axisOf(desired) === offAxis)
        return desired;
    if (offAxis === 'x')
        return pos.x < Math.round(pos.x) ? 'right' : 'left';
    return pos.z < Math.round(pos.z) ? 'down' : 'up';
}
function step(c, d) {
    return { x: c.x + movement_1.DIR_VECTOR[d].x, z: c.z + movement_1.DIR_VECTOR[d].z };
}
function index(board, c) {
    return c.z * board.world.grid.width + c.x;
}
function monsterCells(world, bombs, holdTicks) {
    var e_1, _a, e_2, _b;
    if (holdTicks === void 0) { holdTicks = 0; }
    var grid = world.grid;
    var cells = new Set();
    var add = function (x, z) {
        if (x >= 0 && z >= 0 && x < grid.width && z < grid.height)
            cells.add(z * grid.width + x);
    };
    try {
        for (var _c = __values(world.enemies), _d = _c.next(); !_d.done; _d = _c.next()) {
            var enemy = _d.value;
            if (!enemy.alive)
                continue;
            var c = (0, grid_1.cellOf)(enemy.pos);
            var reach = MONSTER_RADIUS_TILES + Math.ceil((gameConfig_1.gameConfig.enemies.tuning[enemy.kind].value.tilesPerSecond * holdTicks) / types_1.TICK_HZ);
            var passesSoft = enemies_1.ENEMIES[enemy.kind].passesSoft;
            var seen = new Map([[c.z * grid.width + c.x, 0]]);
            var queue = [c];
            add(c.x, c.z);
            for (var head = 0; head < queue.length; head++) {
                var from = queue[head];
                var depth = seen.get(from.z * grid.width + from.x) + 1;
                if (depth > reach)
                    continue;
                var _loop_1 = function (d) {
                    var next = step(from, d);
                    var tile = (0, grid_1.tileAt)(grid, next.x, next.z);
                    if (tile === types_1.Tile.Hard || (tile === types_1.Tile.Soft && !passesSoft) || bombs.some(function (b) { return (0, grid_1.sameCell)(b.cell, next); }))
                        return "continue";
                    var k = next.z * grid.width + next.x;
                    if (seen.has(k))
                        return "continue";
                    seen.set(k, depth);
                    add(next.x, next.z);
                    queue.push(next);
                };
                try {
                    for (var DIRS_1 = (e_2 = void 0, __values(types_1.DIRS)), DIRS_1_1 = DIRS_1.next(); !DIRS_1_1.done; DIRS_1_1 = DIRS_1.next()) {
                        var d = DIRS_1_1.value;
                        _loop_1(d);
                    }
                }
                catch (e_2_1) { e_2 = { error: e_2_1 }; }
                finally {
                    try {
                        if (DIRS_1_1 && !DIRS_1_1.done && (_b = DIRS_1.return)) _b.call(DIRS_1);
                    }
                    finally { if (e_2) throw e_2.error; }
                }
            }
            var ahead = movement_1.DIR_VECTOR[enemy.dir];
            for (var i = 2; i <= MONSTER_LOOKAHEAD_TILES; i++)
                add(c.x + ahead.x * i, c.z + ahead.z * i);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_1) throw e_1.error; }
    }
    return cells;
}
function readBoard(world, player, extra, holdTicks) {
    if (extra === void 0) { extra = []; }
    if (holdTicks === void 0) { holdTicks = 0; }
    var bombs = __spreadArray(__spreadArray([], __read(world.bombs), false), __read(extra), false);
    var monsters = monsterCells(world, bombs);
    var goalMonsters = holdTicks > 0 ? monsterCells(world, bombs, holdTicks) : monsters;
    var watchedCells = monsterCells(world, bombs, DEAD_END_WATCH_TICKS);
    return { world: world, player: player, fire: (0, ai_1.fireSchedule)(world, extra), monsters: monsters, goalMonsters: goalMonsters, watchedCells: watchedCells, bombs: bombs };
}
function wallFor(board, c) {
    var tile = (0, grid_1.tileAt)(board.world.grid, c.x, c.z);
    return tile === types_1.Tile.Hard || (tile === types_1.Tile.Soft && !board.player.loadout.wallPass);
}
function blockingBomb(board, c) {
    if (board.player.loadout.bombPass)
        return undefined;
    return board.bombs.find(function (b) { return (0, grid_1.sameCell)(b.cell, c) && !b.walkers.includes(board.player.id); });
}
function safeIntervals(board, c) {
    var e_3, _a;
    var _b;
    var windows = board.fire.windows[index(board, c)];
    var tile = (0, grid_1.tileAt)(board.world.grid, c.x, c.z);
    if (tile === types_1.Tile.Hard || (tile === types_1.Tile.Soft && !board.player.loadout.wallPass && windows.length === 0))
        return [];
    var unsafe = __spreadArray([], __read(windows), false);
    if (tile === types_1.Tile.Soft && !board.player.loadout.wallPass)
        unsafe.push({ from: -Infinity, to: windows[0].to });
    var bomb = blockingBomb(board, c);
    if (bomb)
        unsafe.push({ from: -Infinity, to: (_b = board.fire.bombTicks.get(bomb)) !== null && _b !== void 0 ? _b : Infinity });
    unsafe.sort(function (a, b) { return a.from - b.from; });
    var out = [];
    var cursor = 0;
    try {
        for (var unsafe_1 = __values(unsafe), unsafe_1_1 = unsafe_1.next(); !unsafe_1_1.done; unsafe_1_1 = unsafe_1.next()) {
            var u = unsafe_1_1.value;
            if (u.from > cursor)
                out.push({ from: cursor, to: u.from - 1 });
            cursor = Math.max(cursor, u.to + 1);
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (unsafe_1_1 && !unsafe_1_1.done && (_a = unsafe_1.return)) _a.call(unsafe_1);
        }
        finally { if (e_3) throw e_3.error; }
    }
    if (cursor < Infinity)
        out.push({ from: cursor, to: Infinity });
    return out;
}
function deadEnd(board, c) {
    return types_1.DIRS.filter(function (d) {
        var next = step(c, d);
        return !wallFor(board, next) && !blockingBomb(board, next);
    }).length <= 1;
}
function skullAt(board, c) {
    return board.world.items.some(function (it) { return it.kind === 'skull' && (0, grid_1.sameCell)(it.cell, c); });
}
function restful(board, c) {
    var intervals = safeIntervals(board, c);
    if (intervals.length !== 1 || intervals[0].from !== 0 || intervals[0].to !== Infinity)
        return false;
    return !board.monsters.has(index(board, c)) && !cornered(board, c) && !skullAt(board, c);
}
function cornered(board, c) {
    var k = index(board, c);
    return board.goalMonsters.has(k) || (board.watchedCells.has(k) && deadEnd(board, c));
}
function escapeMove(board, avoidMonsters) {
    return routeMove(board, avoidMonsters, function (label) { return label.interval.to === Infinity && !(avoidMonsters && cornered(board, label.cell)); });
}
function routeMove(board, avoidMonsters, goal, horizon) {
    if (horizon === void 0) { horizon = Infinity; }
    var skulls = board.world.items.some(function (it) { return it.kind === 'skull'; });
    var around = searchRoute(board, avoidMonsters, skulls, goal, horizon);
    return around !== undefined || !skulls ? around : searchRoute(board, avoidMonsters, false, goal, horizon);
}
function searchRoute(board, avoidMonsters, avoidSkulls, goal, horizon) {
    var player = board.player;
    var s = Math.ceil(types_1.TICK_HZ / (0, movement_1.playerTilesPerSecond)(player) - EPS);
    var half = Math.ceil(s / 2);
    var start = (0, player_1.playerCell)(player);
    var shut = function (c) { return (avoidMonsters && board.monsters.has(index(board, c))) || (avoidSkulls && skullAt(board, c)); };
    var best = new Map();
    var open = [];
    var offer = function (cell, intervals, i, arrival, first, root) {
        var _a;
        var key = index(board, cell) * 64 + i;
        if (((_a = best.get(key)) !== null && _a !== void 0 ? _a : Infinity) <= arrival)
            return;
        best.set(key, arrival);
        open.push({ cell: cell, interval: intervals[i], key: key, arrival: arrival, first: first, root: root });
    };
    var intervalAt = function (intervals, from, to) {
        return intervals.findIndex(function (iv) { return iv.from <= from && iv.to >= to; });
    };
    var startIntervals = safeIntervals(__assign(__assign({}, board), { bombs: board.bombs.filter(function (b) { return !(0, grid_1.sameCell)(b.cell, start); }) }), start);
    var offAxis = offCenterAxis(player.pos);
    if (offAxis === null) {
        var i = intervalAt(startIntervals, 0, 0);
        if (i >= 0)
            offer(start, startIntervals, i, 0, null, true);
    }
    else {
        var along = offAxis === 'x' ? player.pos.x - start.x : player.pos.z - start.z;
        var back = offAxis === 'x' ? (along > 0 ? 'left' : 'right') : along > 0 ? 'up' : 'down';
        var onward = offAxis === 'x' ? (along > 0 ? 'right' : 'left') : along > 0 ? 'down' : 'up';
        var toCenter = Math.ceil(Math.abs(along) * s - EPS);
        var i = intervalAt(startIntervals, 0, toCenter);
        if (i >= 0)
            offer(start, startIntervals, i, toCenter, back, false);
        var ahead = step(start, onward);
        var toAhead = Math.ceil((1 - Math.abs(along)) * s - EPS);
        var crossAt = Math.max(0, Math.ceil((0.5 - Math.abs(along)) * s - EPS));
        var aheadIntervals = safeIntervals(board, ahead);
        var j = intervalAt(aheadIntervals, crossAt, toAhead);
        if (!shut(ahead) && intervalAt(startIntervals, 0, crossAt) >= 0 && j >= 0)
            offer(ahead, aheadIntervals, j, toAhead, onward, false);
    }
    var _loop_2 = function () {
        var e_4, _a;
        var at = 0;
        for (var k = 1; k < open.length; k++)
            if (open[k].arrival < open[at].arrival)
                at = k;
        var label = open.splice(at, 1)[0];
        if (best.get(label.key) !== label.arrival)
            return "continue";
        if (goal(label))
            return { value: label.first };
        if (label.arrival > horizon)
            return "continue";
        var _loop_3 = function (d) {
            var next = step(label.cell, d);
            if (shut(next))
                return "continue";
            var intervals = safeIntervals(board, next);
            intervals.forEach(function (iv, i) {
                var depart = Math.max(label.arrival, iv.from - half);
                if (depart + half > label.interval.to || depart + s > iv.to)
                    return;
                offer(next, intervals, i, depart + s, label.root ? (depart === 0 ? d : null) : label.first, false);
            });
        };
        try {
            for (var DIRS_2 = (e_4 = void 0, __values(types_1.DIRS)), DIRS_2_1 = DIRS_2.next(); !DIRS_2_1.done; DIRS_2_1 = DIRS_2.next()) {
                var d = DIRS_2_1.value;
                _loop_3(d);
            }
        }
        catch (e_4_1) { e_4 = { error: e_4_1 }; }
        finally {
            try {
                if (DIRS_2_1 && !DIRS_2_1.done && (_a = DIRS_2.return)) _a.call(DIRS_2);
            }
            finally { if (e_4) throw e_4.error; }
        }
    };
    while (open.length > 0) {
        var state_1 = _loop_2();
        if (typeof state_1 === "object")
            return state_1.value;
    }
    return undefined;
}
function hasTargetInRange(world, player, cell, rivals) {
    var e_5, _a;
    if (rivals === void 0) { rivals = true; }
    try {
        for (var DIRS_3 = __values(types_1.DIRS), DIRS_3_1 = DIRS_3.next(); !DIRS_3_1.done; DIRS_3_1 = DIRS_3.next()) {
            var d = DIRS_3_1.value;
            var v = movement_1.DIR_VECTOR[d];
            var _loop_4 = function (i) {
                var target = { x: cell.x + v.x * i, z: cell.z + v.z * i };
                var tile = (0, grid_1.tileAt)(world.grid, target.x, target.z);
                if (tile === types_1.Tile.Hard)
                    return "break";
                if (tile === types_1.Tile.Soft)
                    return { value: true };
                if (rivals && world.players.some(function (p) { return p.alive && p.id !== player.id && (0, grid_1.sameCell)((0, player_1.playerCell)(p), target); }))
                    return { value: true };
                if (world.enemies.some(function (e) { return e.alive && (0, grid_1.sameCell)((0, grid_1.cellOf)(e.pos), target); }))
                    return { value: true };
            };
            for (var i = 1; i <= player.loadout.fire; i++) {
                var state_2 = _loop_4(i);
                if (typeof state_2 === "object")
                    return state_2.value;
                if (state_2 === "break")
                    break;
            }
        }
    }
    catch (e_5_1) { e_5 = { error: e_5_1 }; }
    finally {
        try {
            if (DIRS_3_1 && !DIRS_3_1.done && (_a = DIRS_3.return)) _a.call(DIRS_3);
        }
        finally { if (e_5) throw e_5.error; }
    }
    return false;
}
function ownBombEscape(world, player, cell, avoidMonsters) {
    if (avoidMonsters === void 0) { avoidMonsters = true; }
    return escapeMove(readBoard(world, player, [freshBomb(world, player, cell)], blastHoldTicks()), avoidMonsters);
}
function freshBomb(world, player, cell, delay) {
    if (delay === void 0) { delay = 0; }
    return (0, bomb_1.createBomb)({
        id: -1,
        ownerId: player.id,
        cell: cell,
        fuseTicks: Math.round(gameConfig_1.gameConfig.bombs.fuseSeconds.value * types_1.TICK_HZ) + delay,
        fire: player.loadout.fire,
        remote: false,
        walkers: world.players.filter(function (p) { return p.alive && (p.id === player.id || (0, grid_1.sameCell)((0, player_1.playerCell)(p), cell)); }).map(function (p) { return p.id; }),
        placedTick: world.tick,
    });
}
function fireBoard(world, player, fire, bombs) {
    var none = new Set();
    return { world: world, player: player, fire: fire, monsters: none, goalMonsters: none, watchedCells: none, bombs: bombs };
}
var TRAP_RANGE_TILES = 6;
function trapTest(world, player) {
    var now;
    var hasWayOut = new Map();
    var free = function (rival) {
        var out = hasWayOut.get(rival);
        if (out === undefined) {
            now !== null && now !== void 0 ? now : (now = (0, ai_1.fireSchedule)(world));
            out = escapeMove(fireBoard(world, rival, now, world.bombs), false) !== undefined;
            hasWayOut.set(rival, out);
        }
        return out;
    };
    return function (cell, delay) {
        if (delay === void 0) { delay = 0; }
        var rivals = world.players.filter(function (p) { return p.alive && p.id !== player.id && (0, grid_1.manhattan)((0, player_1.playerCell)(p), cell) <= TRAP_RANGE_TILES && free(p); });
        if (rivals.length === 0)
            return false;
        var bomb = freshBomb(world, player, cell, delay);
        var withBomb = (0, ai_1.fireSchedule)(world, [bomb]);
        return rivals.some(function (rival) { return escapeMove(fireBoard(world, rival, withBomb, __spreadArray(__spreadArray([], __read(world.bombs), false), [bomb], false)), false) === undefined; });
    };
}
function later(fire, dt) {
    return {
        width: fire.width,
        windows: fire.windows.map(function (ws) { return ws.filter(function (w) { return w.to >= dt; }).map(function (w) { return ({ from: w.from - dt, to: w.to - dt }); }); }),
        bombTicks: new Map(__spreadArray([], __read(fire.bombTicks), false).map(function (_a) {
            var _b = __read(_a, 2), b = _b[0], t = _b[1];
            return [b, t - dt];
        })),
    };
}
function trapRoute(world, board, traps, seekTicks) {
    var _a;
    var player = board.player;
    var worthIt = function (label) {
        if (label.arrival === 0 || label.arrival > seekTicks || !traps(label.cell, label.arrival))
            return false;
        var arrivedPlayer = __assign(__assign({}, player), { id: -2, pos: { x: label.cell.x, z: label.cell.z } });
        var bomb = freshBomb(world, arrivedPlayer, label.cell, label.arrival);
        var arrived = readBoard(world, arrivedPlayer, [bomb], blastHoldTicks());
        return escapeMove(__assign(__assign({}, arrived), { fire: later(arrived.fire, label.arrival) }), true) !== undefined;
    };
    var first = (_a = routeMove(board, true, worthIt, seekTicks)) !== null && _a !== void 0 ? _a : null;
    if (first === null)
        return null;
    var v = movement_1.DIR_VECTOR[resolveMove(player.pos, first)];
    var pace = (0, movement_1.playerTilesPerSecond)(player) / types_1.TICK_HZ;
    var stepped = readBoard(world, __assign(__assign({}, player), { id: -2, pos: { x: player.pos.x + v.x * pace, z: player.pos.z + v.z * pace } }));
    return escapeMove(__assign(__assign({}, stepped), { fire: later(stepped.fire, 1) }), false) === undefined ? null : first;
}
function monsterSteps(board) {
    var e_6, _a, e_7, _b;
    var grid = board.world.grid;
    var out = new Float64Array(grid.width * grid.height).fill(Infinity);
    try {
        for (var _c = __values(board.world.enemies), _d = _c.next(); !_d.done; _d = _c.next()) {
            var enemy = _d.value;
            if (!enemy.alive)
                continue;
            var passesSoft = enemies_1.ENEMIES[enemy.kind].passesSoft;
            var start = (0, grid_1.cellOf)(enemy.pos);
            var seen = new Map([[index(board, start), 0]]);
            var queue = [start];
            for (var head = 0; head < queue.length; head++) {
                var from = queue[head];
                var depth = seen.get(index(board, from));
                out[index(board, from)] = Math.min(out[index(board, from)], depth);
                var _loop_5 = function (d) {
                    var next = step(from, d);
                    var tile = (0, grid_1.tileAt)(grid, next.x, next.z);
                    if (tile === types_1.Tile.Hard || (tile === types_1.Tile.Soft && !passesSoft) || board.bombs.some(function (b) { return (0, grid_1.sameCell)(b.cell, next); }))
                        return "continue";
                    if (seen.has(index(board, next)))
                        return "continue";
                    seen.set(index(board, next), depth + 1);
                    queue.push(next);
                };
                try {
                    for (var DIRS_4 = (e_7 = void 0, __values(types_1.DIRS)), DIRS_4_1 = DIRS_4.next(); !DIRS_4_1.done; DIRS_4_1 = DIRS_4.next()) {
                        var d = DIRS_4_1.value;
                        _loop_5(d);
                    }
                }
                catch (e_7_1) { e_7 = { error: e_7_1 }; }
                finally {
                    try {
                        if (DIRS_4_1 && !DIRS_4_1.done && (_b = DIRS_4.return)) _b.call(DIRS_4);
                    }
                    finally { if (e_7) throw e_7.error; }
                }
            }
        }
    }
    catch (e_6_1) { e_6 = { error: e_6_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_6) throw e_6.error; }
    }
    return out;
}
function fleeMove(board, fireFree) {
    var e_8, _a;
    var steps = monsterSteps(board);
    var here = (0, player_1.playerCell)(board.player);
    var best = null;
    var bestSteps = steps[index(board, here)];
    try {
        for (var DIRS_5 = __values(types_1.DIRS), DIRS_5_1 = DIRS_5.next(); !DIRS_5_1.done; DIRS_5_1 = DIRS_5.next()) {
            var d = DIRS_5_1.value;
            var next = step(here, d);
            if (!fireFree(next))
                continue;
            var s = steps[index(board, next)];
            if (s > bestSteps) {
                best = d;
                bestSteps = s;
            }
        }
    }
    catch (e_8_1) { e_8 = { error: e_8_1 }; }
    finally {
        try {
            if (DIRS_5_1 && !DIRS_5_1.done && (_a = DIRS_5.return)) _a.call(DIRS_5);
        }
        finally { if (e_8) throw e_8.error; }
    }
    return best;
}
function blastHoldTicks() {
    return Math.round((gameConfig_1.gameConfig.bombs.fuseSeconds.value + gameConfig_1.gameConfig.bombs.flameSeconds.value) * types_1.TICK_HZ);
}
function stepToward(board, from, goal, maxSteps) {
    var e_9, _a, e_10, _b, e_11, _c;
    if (maxSteps === void 0) { maxSteps = Infinity; }
    var world = board.world;
    var seen = new Set([index(board, from)]);
    var frontier = [];
    try {
        for (var DIRS_6 = __values(types_1.DIRS), DIRS_6_1 = DIRS_6.next(); !DIRS_6_1.done; DIRS_6_1 = DIRS_6.next()) {
            var d = DIRS_6_1.value;
            var c = step(from, d);
            if (!restful(board, c))
                continue;
            seen.add(index(board, c));
            frontier.push({ cell: c, first: d });
        }
    }
    catch (e_9_1) { e_9 = { error: e_9_1 }; }
    finally {
        try {
            if (DIRS_6_1 && !DIRS_6_1.done && (_a = DIRS_6.return)) _a.call(DIRS_6);
        }
        finally { if (e_9) throw e_9.error; }
    }
    for (var depth = 1; frontier.length > 0 && depth <= maxSteps; depth++) {
        var hit = frontier.filter(function (f) { return goal(f.cell); });
        if (hit.length > 0)
            return (0, rng_1.pick)(world.rng, hit).first;
        var next = [];
        try {
            for (var frontier_1 = (e_10 = void 0, __values(frontier)), frontier_1_1 = frontier_1.next(); !frontier_1_1.done; frontier_1_1 = frontier_1.next()) {
                var f = frontier_1_1.value;
                try {
                    for (var DIRS_7 = (e_11 = void 0, __values(types_1.DIRS)), DIRS_7_1 = DIRS_7.next(); !DIRS_7_1.done; DIRS_7_1 = DIRS_7.next()) {
                        var d = DIRS_7_1.value;
                        var c = step(f.cell, d);
                        var k = index(board, c);
                        if (seen.has(k) || !restful(board, c))
                            continue;
                        seen.add(k);
                        next.push({ cell: c, first: f.first });
                    }
                }
                catch (e_11_1) { e_11 = { error: e_11_1 }; }
                finally {
                    try {
                        if (DIRS_7_1 && !DIRS_7_1.done && (_c = DIRS_7.return)) _c.call(DIRS_7);
                    }
                    finally { if (e_11) throw e_11.error; }
                }
            }
        }
        catch (e_10_1) { e_10 = { error: e_10_1 }; }
        finally {
            try {
                if (frontier_1_1 && !frontier_1_1.done && (_b = frontier_1.return)) _b.call(frontier_1);
            }
            finally { if (e_10) throw e_10.error; }
        }
        frontier = next;
    }
    return null;
}
var BOT_LEVELS = {
    normal: { trapSeekTicks: 36, huntAfterSeconds: 60 },
    hard: { trapSeekTicks: 60, huntAfterSeconds: 20 },
};
var HUNT_RANGE_TILES = 2;
function botIntent(world, player, difficulty) {
    var _a, _b, _c;
    if (difficulty === void 0) { difficulty = 'normal'; }
    if (!player.alive)
        return types_1.IDLE_INTENT;
    var level = BOT_LEVELS[difficulty];
    var cell = (0, player_1.playerCell)(player);
    var board = readBoard(world, player);
    var crossing = offCenterAxis(player.pos);
    var ownBombs = world.bombs.filter(function (b) { return b.ownerId === player.id; }).length;
    var canBomb = ownBombs < player.loadout.bombs;
    var traps = trapTest(world, player);
    var canDrop = canBomb && crossing === null && !(0, movement_1.bombAt)(world, cell.x, cell.z);
    var drop = function (avoidMonsters) {
        if (avoidMonsters === void 0) { avoidMonsters = true; }
        var run = ownBombEscape(world, player, cell, avoidMonsters);
        return run === undefined ? null : { move: run, bomb: true, detonate: false };
    };
    if (!restful(__assign(__assign({}, board), { bombs: board.bombs.filter(function (b) { return !(0, grid_1.sameCell)(b.cell, cell); }) }), cell)) {
        var trap = canDrop && traps(cell) ? drop() : null;
        if (trap)
            return trap;
        var toTrap_1 = canBomb ? trapRoute(world, board, traps, level.trapSeekTicks) : null;
        if (toTrap_1 !== null)
            return { move: resolveMove(player.pos, toTrap_1), bomb: false, detonate: false };
        var farFromMonsters = __assign(__assign({}, board), { goalMonsters: monsterCells(world, board.bombs, blastHoldTicks()) });
        var clear = (_a = escapeMove(farFromMonsters, true)) !== null && _a !== void 0 ? _a : escapeMove(board, true);
        if (clear !== undefined)
            return { move: resolveMove(player.pos, clear), bomb: false, detonate: false };
        var wall = canDrop ? drop(false) : null;
        if (wall)
            return wall;
        var move = (_b = escapeMove(board, false)) !== null && _b !== void 0 ? _b : null;
        var fireFree = function (c) {
            var intervals = safeIntervals(board, c);
            return intervals.length === 1 && intervals[0].from === 0 && intervals[0].to === Infinity;
        };
        if (move === null && fireFree(cell))
            return { move: resolveMove(player.pos, fleeMove(board, fireFree)), bomb: false, detonate: false };
        return { move: resolveMove(player.pos, move), bomb: false, detonate: false };
    }
    if (crossing !== null && axisOf(player.facing) === crossing) {
        var v = movement_1.DIR_VECTOR[player.facing];
        var ahead = {
            x: v.x > 0 ? Math.ceil(player.pos.x) : v.x < 0 ? Math.floor(player.pos.x) : cell.x,
            z: v.z > 0 ? Math.ceil(player.pos.z) : v.z < 0 ? Math.floor(player.pos.z) : cell.z,
        };
        if ((0, grid_1.sameCell)(ahead, cell) || restful(board, ahead))
            return { move: player.facing, bomb: false, detonate: false };
    }
    var hunting = world.tick > level.huntAfterSeconds * types_1.TICK_HZ;
    var spare = ownBombs + 1 < player.loadout.bombs;
    var close = world.players.some(function (p) { return p.alive && p.id !== player.id && (0, grid_1.manhattan)((0, player_1.playerCell)(p), cell) <= HUNT_RANGE_TILES; });
    var worth = hunting ? hasTargetInRange(world, player, cell, false) || (hasTargetInRange(world, player, cell) && (spare || close)) : hasTargetInRange(world, player, cell);
    var attack = canDrop && (worth || traps(cell)) ? drop() : null;
    if (attack)
        return attack;
    var toTrap = canBomb ? trapRoute(world, board, traps, level.trapSeekTicks) : null;
    if (toTrap !== null)
        return { move: resolveMove(player.pos, toTrap), bomb: false, detonate: false };
    var useful = function (c) { return world.items.some(function (it) { return it.kind !== 'skull' && (0, grid_1.sameCell)(it.cell, c); }) || (canBomb && hasTargetInRange(world, player, c)); };
    var nearRival = function (c) { return world.players.some(function (p) { return p.alive && p.id !== player.id && (0, grid_1.manhattan)((0, player_1.playerCell)(p), c) <= HUNT_RANGE_TILES; }); };
    var dir = (_c = (hunting && canBomb ? stepToward(board, cell, nearRival) : null)) !== null && _c !== void 0 ? _c : stepToward(board, cell, useful);
    if (dir !== null)
        return { move: resolveMove(player.pos, dir), bomb: false, detonate: false };
    var safeDirs = types_1.DIRS.filter(function (d) { return restful(board, step(cell, d)); });
    return { move: resolveMove(player.pos, safeDirs.length > 0 ? (0, rng_1.pick)(world.rng, safeDirs) : null), bomb: false, detonate: false };
}

};
__mods["sim/bosses/arion"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arion = void 0;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var ai_1 = require("../ai");
var movement_1 = require("../systems/movement");
var common_1 = require("./common");
var cfg = gameConfig_1.gameConfig.bosses.arion;
function pointAlong(path, distance) {
    var left = distance;
    for (var i = 1; i < path.length; i++) {
        var a = path[i - 1];
        var b = path[i];
        var length = Math.abs(b.x - a.x) + Math.abs(b.z - a.z);
        if (left <= length) {
            var t = length === 0 ? 0 : left / length;
            return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        }
        left -= length;
    }
    var last = path[path.length - 1];
    return { x: last.x, z: last.z };
}
function recordCenter(boss, cell) {
    var newest = boss.trail[0];
    if (newest && (0, grid_1.sameCell)(newest, cell))
        return;
    boss.trail.unshift({ x: cell.x, z: cell.z });
    boss.trail.length = Math.min(boss.trail.length, boss.segments.length + 1);
}
function followHead(boss) {
    var path = __spreadArray([boss.pos], __read(boss.trail), false);
    boss.segments.forEach(function (segment, i) {
        segment.pos = pointAlong(path, i);
    });
}
function serpentOpen(boss, cell, open) {
    var forward = open.filter(function (d) { return d !== movement_1.OPPOSITE[boss.dir]; });
    var body = boss.trail.slice(1, boss.segments.length);
    var free = forward.filter(function (d) {
        var v = movement_1.DIR_VECTOR[d];
        return !body.some(function (c) { return c.x === cell.x + v.x && c.z === cell.z + v.z; });
    });
    return free.length > 0 ? free : forward.length > 0 ? forward : __spreadArray([], __read(open), false);
}
exports.arion = {
    enter: function (_world, boss) {
        boss.mode = 'chase';
        boss.timers.mode = (0, common_1.ticks)(cfg.angryEverySeconds.value);
        boss.trail = [__assign({}, boss.pos)];
    },
    update: function (world, boss) {
        if ((0, common_1.due)(boss, 'mode')) {
            var angry = boss.mode !== 'angry';
            boss.mode = angry ? 'angry' : 'chase';
            boss.timers.mode = (0, common_1.ticks)(angry ? cfg.angrySeconds.value : cfg.angryEverySeconds.value);
        }
        var speed = boss.mode === 'angry' ? cfg.angryTilesPerSecond.value : cfg.tilesPerSecond.value;
        var choose = (0, common_1.chaseDir)(world, boss, speed);
        (0, ai_1.stepGridMover)(boss, speed, (0, common_1.bossBlocks)(world, true), function (cell, open) {
            recordCenter(boss, cell);
            return choose(cell, serpentOpen(boss, cell, open));
        });
        followHead(boss);
        if (cfg.bombs.value === 'eat') {
            var head_1 = (0, grid_1.cellOf)(boss.pos);
            world.bombs = world.bombs.filter(function (b) { return !(0, grid_1.sameCell)(b.cell, head_1); });
        }
    },
    canTakeHit: function (_world, boss, part) {
        var segment = boss.segments[part];
        if (!segment)
            return false;
        return segment.hitStage === Math.min.apply(Math, __spreadArray([], __read(boss.segments.map(function (s) { return s.hitStage; })), false));
    },
};

};
__mods["sim/bosses/black"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bomberGuard = exports.blackBomber = void 0;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var bomb_1 = require("../state/bomb");
var movement_1 = require("../systems/movement");
var types_1 = require("../types");
var world_1 = require("../world");
var common_1 = require("./common");
var cfg = gameConfig_1.gameConfig.bosses.black;
var guardCfg = gameConfig_1.gameConfig.bosses.guard;
function enterPhaseTwo(world, boss) {
    boss.phase = 2;
    boss.mode = 'wander';
    world.events.push({ type: 'BossPhase', bossId: boss.id, phase: 2 });
    (0, common_1.setShield)(world, boss, false);
    boss.timers.shield = (0, common_1.ticks)(cfg.shieldOffSeconds.value);
    boss.timers.bombs = (0, common_1.ticks)(cfg.bombLineEverySeconds.value);
    boss.timers.teleport = (0, common_1.ticks)(cfg.teleportEverySeconds.value);
}
function dropBomb(world, boss) {
    var cell = (0, grid_1.cellOf)(boss.pos);
    if ((0, movement_1.bombAt)(world, cell.x, cell.z))
        return;
    var bomb = (0, bomb_1.createBomb)({
        id: (0, world_1.newId)(world),
        ownerId: boss.id,
        cell: cell,
        fuseTicks: (0, common_1.ticks)(gameConfig_1.gameConfig.bombs.fuseSeconds.value),
        fire: cfg.bombFire.value,
        remote: false,
        walkers: [],
        placedTick: world.tick,
    });
    world.bombs.push(bomb);
    world.events.push({ type: 'BombPlaced', bombId: bomb.id, ownerId: boss.id, cell: __assign({}, cell) });
    boss.bombsToDrop -= 1;
}
exports.blackBomber = {
    enter: function (world, boss) {
        boss.mode = 'guarded';
        (0, common_1.setShield)(world, boss, true);
    },
    update: function (world, boss) {
        var _a, _b;
        if (boss.phase === 1) {
            if ((0, common_1.liveBossesOf)(world, 'bomber-guard').length > 0) {
                boss.attackInTicks = null;
                (0, common_1.wander)(world, boss, cfg.tilesPerSecond.value);
                return;
            }
            enterPhaseTwo(world, boss);
        }
        if ((0, common_1.due)(boss, 'shield')) {
            (0, common_1.setShield)(world, boss, !boss.shield);
            boss.timers.shield = (0, common_1.ticks)(boss.shield ? cfg.shieldOnSeconds.value : cfg.shieldOffSeconds.value);
        }
        if ((0, common_1.due)(boss, 'bombs')) {
            boss.timers.bombs = (0, common_1.ticks)(cfg.bombLineEverySeconds.value);
            boss.bombsToDrop = cfg.bombLineCount.value;
        }
        if (boss.mode === 'flame') {
            if ((0, common_1.due)(boss, 'mode'))
                boss.mode = 'wander';
            boss.attackInTicks = boss.mode === 'flame' ? null : ((_a = boss.timers.teleport) !== null && _a !== void 0 ? _a : 0);
            return;
        }
        if ((0, common_1.due)(boss, 'teleport')) {
            boss.timers.teleport = (0, common_1.ticks)(cfg.teleportEverySeconds.value);
            (0, common_1.teleport)(world, boss);
            boss.mode = 'flame';
            boss.timers.mode = (0, common_1.ticks)(cfg.flameSeconds.value);
            (0, common_1.layBossFlame)(world, boss, cfg.flameLength.value, cfg.flameSeconds.value, 'green');
            boss.attackInTicks = 0;
            return;
        }
        boss.attackInTicks = (_b = boss.timers.teleport) !== null && _b !== void 0 ? _b : 0;
        if (boss.bombsToDrop > 0 && (0, movement_1.isCentered)(boss.pos))
            dropBomb(world, boss);
        (0, common_1.wander)(world, boss, cfg.tilesPerSecond.value, boss.bombsToDrop > 0);
    },
    canTakeHit: function (world) {
        return (0, common_1.liveBossesOf)(world, 'bomber-guard').length === 0;
    },
};
function igniteTouchedBombs(world, boss) {
    var e_1, _a;
    try {
        for (var _b = __values(world.bombs), _c = _b.next(); !_c.done; _c = _b.next()) {
            var bomb = _c.value;
            if (Math.hypot(bomb.cell.x - boss.pos.x, bomb.cell.z - boss.pos.z) <= 1 + 1e-6)
                (0, common_1.igniteBombAt)(world, bomb.cell);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_1) throw e_1.error; }
    }
}
function fireShots(boss) {
    var origin = (0, grid_1.cellOf)(boss.pos);
    boss.shots = types_1.DIRS.map(function (dir) { return ({ pos: { x: origin.x, z: origin.z }, dir: dir }); });
}
exports.bomberGuard = {
    enter: function (world, boss) {
        boss.mode = 'wander';
        boss.timers.mode = (0, common_1.staggeredStart)(world, (0, common_1.ticks)(guardCfg.fireballEverySeconds.value));
    },
    update: function (world, boss) {
        var _a;
        var fired = false;
        if ((0, common_1.due)(boss, 'mode')) {
            fired = boss.mode !== 'fireball';
            boss.mode = fired ? 'fireball' : 'wander';
            boss.timers.mode = (0, common_1.ticks)(fired ? guardCfg.fireballSeconds.value : guardCfg.fireballEverySeconds.value - guardCfg.fireballSeconds.value);
            if (fired && guardCfg.shot.value === 'bullet')
                fireShots(boss);
            else if (fired)
                (0, common_1.layBossFlame)(world, boss, Infinity, cfg.flameSeconds.value, 'green');
        }
        boss.attackInTicks = fired ? 0 : boss.mode === 'fireball' ? null : ((_a = boss.timers.mode) !== null && _a !== void 0 ? _a : 0);
        var near = (0, common_1.nearestPlayerDistance)(world, (0, grid_1.cellOf)(boss.pos)) <= guardCfg.chaseWithinTiles.value;
        if (boss.mode === 'fireball' && near)
            (0, common_1.chase)(world, boss, guardCfg.tilesPerSecond.value);
        else
            (0, common_1.wander)(world, boss, guardCfg.tilesPerSecond.value);
        if (boss.mode === 'fireball')
            igniteTouchedBombs(world, boss);
    },
    canTakeHit: function (_world, boss) {
        return !(boss.mode === 'fireball' && guardCfg.invulnerableAsFireball.value);
    },
};

};
__mods["sim/bosses/bubbles"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bubblesCloud = exports.bubbles = void 0;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var types_1 = require("../types");
var world_1 = require("../world");
var common_1 = require("./common");
var cfg = gameConfig_1.gameConfig.bosses.bubbles;
exports.bubbles = {
    enter: function (_world, boss) {
        boss.mode = 'wander';
        boss.timers.mode = (0, common_1.ticks)(cfg.ringAfterSeconds.value);
        boss.timers.spawn = (0, common_1.ticks)(cfg.cloudSpawnEverySeconds.value);
    },
    update: function (world, boss) {
        if ((0, common_1.due)(boss, 'spawn')) {
            boss.timers.spawn = (0, common_1.ticks)(cfg.cloudSpawnEverySeconds.value);
            if ((0, common_1.liveChildren)(world, boss).length < cfg.maxClouds.value)
                (0, world_1.spawnBoss)(world, 'bubbles-cloud', (0, grid_1.cellOf)(boss.pos), boss.id);
        }
        if (boss.mode === 'wander' && (0, common_1.due)(boss, 'mode'))
            boss.mode = 'ring';
        if (boss.mode === 'ring')
            (0, common_1.chase)(world, boss, cfg.tilesPerSecond.value);
        else
            (0, common_1.wander)(world, boss, cfg.tilesPerSecond.value);
    },
    canTakeHit: common_1.ALWAYS_HIT,
};
function ringOwner(world, cloud) {
    return world.bosses.find(function (b) { return b.id === cloud.ownerId && b.alive && b.mode === 'ring'; });
}
function flyToSlot(world, cloud, owner) {
    var ring = (0, common_1.liveChildren)(world, owner);
    var angle = (2 * Math.PI * ring.indexOf(cloud)) / ring.length;
    var radius = cfg.ringRadiusTiles.value;
    var inside = function (v, size) { return Math.min(Math.max(v, 1), size - 2); };
    var target = {
        x: inside(owner.pos.x + radius * Math.cos(angle), world.grid.width),
        z: inside(owner.pos.z + radius * Math.sin(angle), world.grid.height),
    };
    var dx = target.x - cloud.pos.x;
    var dz = target.z - cloud.pos.z;
    var distance = Math.hypot(dx, dz);
    var reach = (cfg.cloudTilesPerSecond.value + cfg.tilesPerSecond.value) / types_1.TICK_HZ;
    if (distance <= reach) {
        cloud.pos = target;
        return;
    }
    cloud.pos = { x: cloud.pos.x + (dx / distance) * reach, z: cloud.pos.z + (dz / distance) * reach };
}
exports.bubblesCloud = {
    enter: function (_world, boss) {
        boss.mode = 'chase';
    },
    update: function (world, boss) {
        var owner = ringOwner(world, boss);
        if (owner) {
            boss.mode = 'ring';
            flyToSlot(world, boss, owner);
        }
        else {
            (0, common_1.chase)(world, boss, cfg.cloudTilesPerSecond.value);
        }
    },
    canTakeHit: common_1.ALWAYS_HIT,
};

};
__mods["sim/bosses/common"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALWAYS_HIT = void 0;
exports.ticks = ticks;
exports.staggeredStart = staggeredStart;
exports.due = due;
exports.liveChildren = liveChildren;
exports.liveBossesOf = liveBossesOf;
exports.bossBlocks = bossBlocks;
exports.wander = wander;
exports.chaseDir = chaseDir;
exports.chase = chase;
exports.nearestPlayerDistance = nearestPlayerDistance;
exports.farFreeCell = farFreeCell;
exports.reachSafeFreeCell = reachSafeFreeCell;
exports.teleport = teleport;
exports.setShield = setShield;
exports.layBossFlame = layBossFlame;
exports.igniteBombAt = igniteBombAt;
exports.killBoss = killBoss;
var gameConfig_1 = require("../../config/gameConfig");
var ai_1 = require("../ai");
var grid_1 = require("../grid");
var rng_1 = require("../rng");
var movement_1 = require("../systems/movement");
var types_1 = require("../types");
var world_1 = require("../world");
var cfg = gameConfig_1.gameConfig.bosses;
function ticks(seconds) {
    return Math.round(seconds * types_1.TICK_HZ);
}
function staggeredStart(world, periodTicks) {
    return periodTicks + (0, rng_1.nextInt)(world.rng, periodTicks);
}
function due(boss, timer) {
    var _a;
    var left = ((_a = boss.timers[timer]) !== null && _a !== void 0 ? _a : 0) - 1;
    boss.timers[timer] = Math.max(left, 0);
    return left <= 0;
}
function liveChildren(world, owner) {
    return world.bosses.filter(function (b) { return b.alive && b.ownerId === owner.id; });
}
function liveBossesOf(world, kind) {
    return world.bosses.filter(function (b) { return b.alive && b.kind === kind; });
}
function bossBlocks(world, passesBombs) {
    return function (x, z) { return (0, grid_1.tileAt)(world.grid, x, z) !== types_1.Tile.Floor || (!passesBombs && (0, movement_1.bombAt)(world, x, z) !== undefined); };
}
function tuning(tilesPerSecond) {
    return { tilesPerSecond: tilesPerSecond, turnChance: cfg.wanderTurnChance.value, reverseChance: 0, chaseChance: cfg.chaseChance.value, reverseWhenBlocked: 'random' };
}
function wander(world, boss, tilesPerSecond, stopAtCenter) {
    if (stopAtCenter === void 0) { stopAtCenter = false; }
    (0, ai_1.stepGridMover)(boss, tilesPerSecond, bossBlocks(world, false), function (cell, open) { return ai_1.GROUP_CHOOSE_DIR.wanderer(world, cell, open, boss.dir, tuning(tilesPerSecond)); }, stopAtCenter);
}
function chaseDir(world, boss, tilesPerSecond) {
    return function (cell, open) { return ai_1.GROUP_CHOOSE_DIR['ghost-chaser'](world, cell, open, boss.dir, tuning(tilesPerSecond)); };
}
function chase(world, boss, tilesPerSecond) {
    (0, ai_1.stepGridMover)(boss, tilesPerSecond, bossBlocks(world, false), chaseDir(world, boss, tilesPerSecond));
}
function nearestPlayerDistance(world, from) {
    var distances = world.players.filter(function (p) { return p.alive; }).map(function (p) { return (0, grid_1.manhattan)(from, (0, grid_1.cellOf)(p.pos)); });
    return distances.length > 0 ? Math.min.apply(Math, __spreadArray([], __read(distances), false)) : Infinity;
}
function farFreeCell(world, minDistance) {
    var taken = __spreadArray(__spreadArray([], __read(world.bombs.map(function (b) { return b.cell; })), false), __read(world.bosses.filter(function (b) { return b.alive; }).map(function (b) { return (0, grid_1.cellOf)(b.pos); })), false);
    return (0, grid_1.randomFloorCell)(world.grid, world.rng, function (c) { return !taken.some(function (t) { return (0, grid_1.sameCell)(t, c); }) && nearestPlayerDistance(world, c) >= minDistance; });
}
function reachSafeFreeCell(world, tilesPerSecond) {
    var need = (0, world_1.spawnReachTiles)(tilesPerSecond);
    var walks = world.players.filter(function (p) { return p.alive; }).map(function (p) { return (0, world_1.walkDistances)(world.grid, (0, grid_1.cellOf)(p.pos), false); });
    var taken = __spreadArray(__spreadArray([], __read(world.bombs.map(function (b) { return b.cell; })), false), __read(world.bosses.filter(function (b) { return b.alive; }).map(function (b) { return (0, grid_1.cellOf)(b.pos); })), false);
    return (0, grid_1.randomFloorCell)(world.grid, world.rng, function (c) { return !taken.some(function (t) { return (0, grid_1.sameCell)(t, c); }) && walks.every(function (w) { return w[c.z * world.grid.width + c.x] >= need; }); });
}
function teleport(world, boss) {
    var to = farFreeCell(world, cfg.teleportMinPlayerDistanceTiles.value);
    if (!to)
        return;
    var from = (0, grid_1.cellOf)(boss.pos);
    boss.pos = { x: to.x, z: to.z };
    world.events.push({ type: 'BossTeleport', bossId: boss.id, from: from, to: __assign({}, to) });
}
function setShield(world, boss, on) {
    if (boss.shield === on)
        return;
    boss.shield = on;
    world.events.push({ type: 'BossShield', bossId: boss.id, on: on });
}
function layBossFlame(world, boss, length, seconds, color) {
    var e_1, _a;
    var origin = (0, grid_1.cellOf)(boss.pos);
    var cells = [];
    var dirs = [];
    try {
        for (var DIRS_1 = __values(types_1.DIRS), DIRS_1_1 = DIRS_1.next(); !DIRS_1_1.done; DIRS_1_1 = DIRS_1.next()) {
            var dir = DIRS_1_1.value;
            var v = movement_1.DIR_VECTOR[dir];
            for (var i = 1; i <= length; i++) {
                var cell = { x: origin.x + v.x * i, z: origin.z + v.z * i };
                if ((0, grid_1.tileAt)(world.grid, cell.x, cell.z) !== types_1.Tile.Floor)
                    break;
                cells.push(cell);
                dirs.push(dir);
                if ((0, movement_1.bombAt)(world, cell.x, cell.z))
                    break;
            }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (DIRS_1_1 && !DIRS_1_1.done && (_a = DIRS_1.return)) _a.call(DIRS_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
    boss.flame = { cells: cells, ticksLeft: ticks(seconds) };
    world.events.push({ type: 'BossFlame', bossId: boss.id, cells: cells.map(function (c) { return (__assign({}, c)); }), dirs: dirs, color: color });
}
function igniteBombAt(world, cell) {
    var bomb = (0, movement_1.bombAt)(world, cell.x, cell.z);
    if (bomb && bomb.chainId === null)
        bomb.chainId = (0, world_1.newChainId)(world);
}
function killBoss(world, boss, chainId) {
    var e_2, _a;
    boss.alive = false;
    boss.flame = null;
    boss.shots = [];
    world.events.push({ type: 'BossKilled', bossId: boss.id, kind: boss.kind, cell: (0, grid_1.cellOf)(boss.pos), chainId: chainId });
    if (!cfg.childrenDieWithOwner.value)
        return;
    try {
        for (var _b = __values(liveChildren(world, boss)), _c = _b.next(); !_c.done; _c = _b.next()) {
            var child = _c.value;
            killBoss(world, child, null);
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_2) throw e_2.error; }
    }
}
var ALWAYS_HIT = function () { return true; };
exports.ALWAYS_HIT = ALWAYS_HIT;

};
__mods["sim/bosses/index"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BOSS_BEHAVIOR = exports.ticks = exports.killBoss = exports.igniteBombAt = void 0;
var arion_1 = require("./arion");
var black_1 = require("./black");
var bubbles_1 = require("./bubbles");
var spidfire_1 = require("./spidfire");
var warpman_1 = require("./warpman");
var common_1 = require("./common");
Object.defineProperty(exports, "igniteBombAt", { enumerable: true, get: function () { return common_1.igniteBombAt; } });
Object.defineProperty(exports, "killBoss", { enumerable: true, get: function () { return common_1.killBoss; } });
Object.defineProperty(exports, "ticks", { enumerable: true, get: function () { return common_1.ticks; } });
exports.BOSS_BEHAVIOR = {
    arion: arion_1.arion,
    bubbles: bubbles_1.bubbles,
    'bubbles-cloud': bubbles_1.bubblesCloud,
    warpman: warpman_1.warpman,
    'warp-child': warpman_1.warpChild,
    spidfire: spidfire_1.spidfire,
    'black-bomber': black_1.blackBomber,
    'bomber-guard': black_1.bomberGuard,
};

};
__mods["sim/bosses/spidfire"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.spidfire = void 0;
var gameConfig_1 = require("../../config/gameConfig");
var movement_1 = require("../systems/movement");
var common_1 = require("./common");
var cfg = gameConfig_1.gameConfig.bosses.spidfire;
exports.spidfire = {
    enter: function (world, boss) {
        boss.mode = 'wander';
        boss.timers.shield = (0, common_1.staggeredStart)(world, (0, common_1.ticks)(cfg.shieldEverySeconds.value));
    },
    update: function (world, boss) {
        var _a;
        if (boss.mode === 'shield') {
            boss.attackInTicks = null;
            if (!(0, common_1.due)(boss, 'mode'))
                return;
            boss.mode = 'wander';
            (0, common_1.setShield)(world, boss, false);
            boss.timers.shield = (0, common_1.ticks)(cfg.shieldEverySeconds.value - cfg.shieldSeconds.value);
            boss.attackInTicks = boss.timers.shield;
            (0, common_1.wander)(world, boss, cfg.tilesPerSecond.value);
            return;
        }
        var shieldDue = (0, common_1.due)(boss, 'shield');
        boss.attackInTicks = (_a = boss.timers.shield) !== null && _a !== void 0 ? _a : 0;
        if (shieldDue && (0, movement_1.isCentered)(boss.pos)) {
            boss.mode = 'shield';
            boss.timers.mode = (0, common_1.ticks)(cfg.shieldSeconds.value);
            (0, common_1.setShield)(world, boss, true);
            (0, common_1.layBossFlame)(world, boss, cfg.flameLength.value, cfg.flameSeconds.value, 'blue');
            return;
        }
        (0, common_1.wander)(world, boss, cfg.tilesPerSecond.value, shieldDue);
    },
    canTakeHit: common_1.ALWAYS_HIT,
};

};
__mods["sim/bosses/warpman"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.warpChild = exports.warpman = void 0;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var world_1 = require("../world");
var common_1 = require("./common");
var cfg = gameConfig_1.gameConfig.bosses.warpman;
exports.warpman = {
    enter: function (world, boss) {
        var _a, _b;
        boss.mode = 'wander';
        boss.timers.teleport = (0, common_1.ticks)(cfg.teleportEverySeconds.value);
        for (var i = 0; i < cfg.childrenPerBoss.value; i++) {
            var cell = (_b = (_a = (0, common_1.reachSafeFreeCell)(world, cfg.childTilesPerSecond.value)) !== null && _a !== void 0 ? _a : (0, common_1.farFreeCell)(world, gameConfig_1.gameConfig.enemies.minSpawnDistanceTiles.value)) !== null && _b !== void 0 ? _b : (0, grid_1.cellOf)(boss.pos);
            (0, world_1.spawnBoss)(world, 'warp-child', cell, boss.id);
        }
    },
    update: function (world, boss) {
        if ((0, common_1.due)(boss, 'teleport')) {
            boss.timers.teleport = (0, common_1.ticks)(cfg.teleportEverySeconds.value);
            (0, common_1.teleport)(world, boss);
        }
        (0, common_1.wander)(world, boss, cfg.tilesPerSecond.value);
    },
    canTakeHit: common_1.ALWAYS_HIT,
};
exports.warpChild = {
    enter: function (_world, boss) {
        boss.mode = 'chase';
        boss.timers.teleport = (0, common_1.ticks)(cfg.childTeleportEverySeconds.value);
    },
    update: function (world, boss) {
        if ((0, common_1.due)(boss, 'teleport')) {
            boss.timers.teleport = (0, common_1.ticks)(cfg.childTeleportEverySeconds.value);
            (0, common_1.teleport)(world, boss);
        }
        (0, common_1.chase)(world, boss, cfg.childTilesPerSecond.value);
    },
    canTakeHit: common_1.ALWAYS_HIT,
};

};
__mods["sim/campaign"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCampaign = createCampaign;
exports.campaignReduce = campaignReduce;
exports.stageCarry = stageCarry;
exports.nextStageId = nextStageId;
var gameConfig_1 = require("../config/gameConfig");
var player_1 = require("./state/player");
function createCampaign(stageId, loadout) {
    return {
        phase: 'stage-intro',
        stageId: stageId,
        lives: gameConfig_1.gameConfig.campaign.lives.value,
        continuesLeft: gameConfig_1.gameConfig.campaign.continues.value,
        loadout: loadout !== null && loadout !== void 0 ? loadout : (0, player_1.storyStartLoadout)(),
        score: 0,
        deaths: 0,
        startStageId: stageId,
    };
}
function storyPlayerLoadout(world) {
    var player = world.players[0];
    if (!player)
        throw new Error('campaign: story world has no player');
    return player.loadout;
}
function carryOnDeath(loadout) {
    var keep = new Set(gameConfig_1.gameConfig.items.carryOnDeath.value);
    var start = (0, player_1.storyStartLoadout)();
    return {
        bombs: keep.has('bomb-up') ? loadout.bombs : start.bombs,
        fire: keep.has('fire-up') ? loadout.fire : start.fire,
        speed: keep.has('speed') && loadout.speed,
        remote: keep.has('remote') && loadout.remote,
        bombPass: keep.has('bomb-pass') && loadout.bombPass,
        wallPass: keep.has('wall-pass') && loadout.wallPass,
    };
}
function campaignReduce(state, action) {
    if (state.phase === 'stage-intro' && action.type === 'stage-ready') {
        return __assign(__assign({}, state), { phase: 'playing' });
    }
    if (state.phase === 'playing' && action.type === 'stage-cleared') {
        return __assign(__assign({}, state), { phase: 'stage-clear', score: action.world.score.total, loadout: __assign({}, storyPlayerLoadout(action.world)), lives: action.world.run.lives, deaths: action.world.run.deaths });
    }
    if (state.phase === 'playing' && action.type === 'player-died') {
        var lives = action.world.run.lives - 1;
        var loadout = carryOnDeath(storyPlayerLoadout(action.world));
        var score = action.world.score.total;
        var deaths = action.world.run.deaths;
        return lives > 0
            ? __assign(__assign({}, state), { phase: 'player-out', lives: lives, loadout: loadout, score: score, deaths: deaths }) : __assign(__assign({}, state), { phase: 'game-over', lives: lives, loadout: loadout, score: score, deaths: deaths });
    }
    if (state.phase === 'stage-clear' && action.type === 'advance') {
        var next = nextStageId(state.stageId);
        if (next === null)
            return __assign(__assign({}, state), { phase: 'ending' });
        var clearedStageNum = Number(state.stageId.split('-')[1]);
        var phase = clearedStageNum === gameConfig_1.gameConfig.campaign.stagesPerRound.value ? 'round-map' : 'stage-intro';
        return __assign(__assign({}, state), { phase: phase, stageId: next });
    }
    if (state.phase === 'round-map' && action.type === 'map-ready') {
        return __assign(__assign({}, state), { phase: 'stage-intro' });
    }
    if (state.phase === 'player-out' && action.type === 'retry') {
        return __assign(__assign({}, state), { phase: 'stage-intro' });
    }
    if (state.phase === 'game-over' && action.type === 'continue' && state.continuesLeft > 0) {
        return __assign(__assign({}, state), { phase: 'stage-intro', continuesLeft: state.continuesLeft - 1, lives: gameConfig_1.gameConfig.campaign.lives.value });
    }
    throw new Error("campaignReduce: action \"".concat(action.type, "\" is not valid in phase \"").concat(state.phase, "\""));
}
function stageCarry(state) {
    return { loadout: state.loadout, score: state.score, lives: state.lives, deaths: state.deaths, startStageId: state.startStageId };
}
function nextStageId(id) {
    var _a = __read(id.split('-'), 2), roundStr = _a[0], stageStr = _a[1];
    var round = Number(roundStr);
    var stageNum = Number(stageStr);
    var rounds = gameConfig_1.gameConfig.campaign.rounds.value;
    var stagesPerRound = gameConfig_1.gameConfig.campaign.stagesPerRound.value;
    if (stageNum < stagesPerRound)
        return "".concat(round, "-").concat(stageNum + 1);
    if (round < rounds)
        return "".concat(round + 1, "-1");
    return null;
}

};
__mods["sim/events"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

};
__mods["sim/grid"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arenaSizeFor = arenaSizeFor;
exports.inBounds = inBounds;
exports.tileAt = tileAt;
exports.setTile = setTile;
exports.isBorderCell = isBorderCell;
exports.isPillarCell = isPillarCell;
exports.createArena = createArena;
exports.cellOf = cellOf;
exports.sameCell = sameCell;
exports.manhattan = manhattan;
exports.cellsWithTile = cellsWithTile;
exports.placeSoftBlocks = placeSoftBlocks;
exports.randomFloorCell = randomFloorCell;
exports.freeCellsAwayFrom = freeCellsAwayFrom;
var gameConfig_1 = require("../config/gameConfig");
var rng_1 = require("./rng");
var types_1 = require("./types");
function arenaSizeFor(scroll) {
    if (scroll === 'single')
        return gameConfig_1.gameConfig.grid.arenaSize.value;
    return gameConfig_1.gameConfig.grid.scrollSizes.value[scroll];
}
function inBounds(grid, x, z) {
    return x >= 0 && z >= 0 && x < grid.width && z < grid.height;
}
function tileAt(grid, x, z) {
    if (!inBounds(grid, x, z))
        return types_1.Tile.Hard;
    return grid.tiles[z * grid.width + x];
}
function setTile(grid, cell, tile) {
    if (!inBounds(grid, cell.x, cell.z))
        throw new Error("Cell (".concat(cell.x, ", ").concat(cell.z, ") is outside the grid"));
    grid.tiles[cell.z * grid.width + cell.x] = tile;
}
function isBorderCell(grid, x, z) {
    return x === 0 || z === 0 || x === grid.width - 1 || z === grid.height - 1;
}
function isPillarCell(x, z) {
    return x % 2 === 0 && z % 2 === 0;
}
function createArena(size) {
    var grid = { width: size.width, height: size.height, tiles: new Uint8Array(size.width * size.height) };
    for (var z = 0; z < grid.height; z++) {
        for (var x = 0; x < grid.width; x++) {
            if (isBorderCell(grid, x, z) || isPillarCell(x, z))
                grid.tiles[z * grid.width + x] = types_1.Tile.Hard;
        }
    }
    return grid;
}
function cellOf(pos) {
    return { x: Math.round(pos.x), z: Math.round(pos.z) };
}
function sameCell(a, b) {
    return a.x === b.x && a.z === b.z;
}
function manhattan(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
}
function cellsWithTile(grid, tile) {
    var out = [];
    for (var z = 0; z < grid.height; z++) {
        for (var x = 0; x < grid.width; x++) {
            if (tileAt(grid, x, z) === tile)
                out.push({ x: x, z: z });
        }
    }
    return out;
}
function placeSoftBlocks(grid, rng, density, reserved) {
    var e_1, _a;
    var candidates = cellsWithTile(grid, types_1.Tile.Floor).filter(function (c) { return !reserved.some(function (r) { return sameCell(r, c); }); });
    var chosen = (0, rng_1.shuffled)(rng, candidates).slice(0, Math.round(density * candidates.length));
    try {
        for (var chosen_1 = __values(chosen), chosen_1_1 = chosen_1.next(); !chosen_1_1.done; chosen_1_1 = chosen_1.next()) {
            var cell = chosen_1_1.value;
            setTile(grid, cell, types_1.Tile.Soft);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (chosen_1_1 && !chosen_1_1.done && (_a = chosen_1.return)) _a.call(chosen_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
    return chosen;
}
function randomFloorCell(grid, rng, accept) {
    var _a;
    return (_a = (0, rng_1.shuffled)(rng, cellsWithTile(grid, types_1.Tile.Floor).filter(accept))[0]) !== null && _a !== void 0 ? _a : null;
}
function freeCellsAwayFrom(grid, rng, anchors, minDistance) {
    var cells = cellsWithTile(grid, types_1.Tile.Floor).filter(function (c) { return anchors.every(function (a) { return manhattan(a, c) >= minDistance; }); });
    return (0, rng_1.shuffled)(rng, cells);
}

};
__mods["sim/password"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.encodePassword = encodePassword;
exports.decodePassword = decodePassword;
var gameConfig_1 = require("../config/gameConfig");
var passwords_1 = require("../data/passwords");
var ALPHABET = gameConfig_1.gameConfig.campaign.passwordAlphabet.value;
var TAG_LETTERS = gameConfig_1.gameConfig.campaign.passwordFirstLetters.value.split('');
var CODE_LENGTH = gameConfig_1.gameConfig.campaign.passwordLength.value;
var CHECKSUM_WEIGHTS = [1, 3, 7, 11, 13];
var CHECKSUM_BASE = ALPHABET.length;
var CHECKSUM_MOD = Math.pow(CHECKSUM_BASE, 3);
function letterIndex(letter) {
    return ALPHABET.indexOf(letter);
}
function parseStageId(stageId) {
    var _a = __read(stageId.split('-'), 2), roundStr = _a[0], stageStr = _a[1];
    return { round: Number(roundStr), stageNum: Number(stageStr) };
}
function checksumOf(fieldIndices) {
    var sum = fieldIndices.reduce(function (acc, v, i) { return acc + CHECKSUM_WEIGHTS[i] * v; }, 0);
    return sum % CHECKSUM_MOD;
}
function encodePassword(payload) {
    var _a = parseStageId(payload.stageId), round = _a.round, stageNum = _a.stageNum;
    var rounds = gameConfig_1.gameConfig.campaign.rounds.value;
    var stagesPerRound = gameConfig_1.gameConfig.campaign.stagesPerRound.value;
    var bombMax = gameConfig_1.gameConfig.bombs.bombMax.value;
    var fireMax = gameConfig_1.gameConfig.bombs.fireMax.value;
    if (round < 1 || round > rounds || stageNum < 1 || stageNum > stagesPerRound) {
        throw new Error("encodePassword: stage ".concat(payload.stageId, " is out of range"));
    }
    if (payload.bombs < 1 || payload.bombs > bombMax) {
        throw new Error("encodePassword: bombs ".concat(payload.bombs, " is out of range 1-").concat(bombMax));
    }
    if (payload.fire < 1 || payload.fire > fireMax) {
        throw new Error("encodePassword: fire ".concat(payload.fire, " is out of range 1-").concat(fireMax));
    }
    var tagIndex = (round - 1) % TAG_LETTERS.length;
    var fields = [tagIndex, round - 1, stageNum - 1, payload.bombs - 1, payload.fire - 1];
    var checksum = checksumOf(fields);
    var d0 = checksum % CHECKSUM_BASE;
    var d1 = Math.floor(checksum / CHECKSUM_BASE) % CHECKSUM_BASE;
    var d2 = Math.floor(checksum / Math.pow(CHECKSUM_BASE, 2)) % CHECKSUM_BASE;
    return [
        TAG_LETTERS[tagIndex],
        ALPHABET[round - 1],
        ALPHABET[stageNum - 1],
        ALPHABET[payload.bombs - 1],
        ALPHABET[payload.fire - 1],
        ALPHABET[d0],
        ALPHABET[d1],
        ALPHABET[d2],
    ].join('');
}
function decodePassword(code) {
    var e_1, _a, e_2, _b;
    try {
        for (var _c = __values(Object.entries(passwords_1.PCE_PASSWORDS)), _d = _c.next(); !_d.done; _d = _c.next()) {
            var _e = __read(_d.value, 2), stageId = _e[0], pceCode = _e[1];
            if (pceCode === code) {
                var loadout = gameConfig_1.gameConfig.campaign.pceCodeLoadout.value;
                return { ok: true, payload: { stageId: stageId, bombs: loadout.bombs, fire: loadout.fire }, source: 'pce' };
            }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_1) throw e_1.error; }
    }
    if (code.length !== CODE_LENGTH)
        return { ok: false, reason: 'format' };
    if (!TAG_LETTERS.includes(code[0]))
        return { ok: false, reason: 'format' };
    try {
        for (var code_1 = __values(code), code_1_1 = code_1.next(); !code_1_1.done; code_1_1 = code_1.next()) {
            var letter = code_1_1.value;
            if (letterIndex(letter) < 0)
                return { ok: false, reason: 'format' };
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (code_1_1 && !code_1_1.done && (_b = code_1.return)) _b.call(code_1);
        }
        finally { if (e_2) throw e_2.error; }
    }
    var tagIndex = TAG_LETTERS.indexOf(code[0]);
    var l2 = letterIndex(code[1]);
    var l3 = letterIndex(code[2]);
    var l4 = letterIndex(code[3]);
    var l5 = letterIndex(code[4]);
    var d0 = letterIndex(code[5]);
    var d1 = letterIndex(code[6]);
    var d2 = letterIndex(code[7]);
    var expectedChecksum = checksumOf([tagIndex, l2, l3, l4, l5]);
    var actualChecksum = d0 + d1 * CHECKSUM_BASE + d2 * Math.pow(CHECKSUM_BASE, 2);
    if (actualChecksum !== expectedChecksum)
        return { ok: false, reason: 'checksum' };
    var round = l2 + 1;
    var stageNum = l3 + 1;
    var bombs = l4 + 1;
    var fire = l5 + 1;
    var rounds = gameConfig_1.gameConfig.campaign.rounds.value;
    var stagesPerRound = gameConfig_1.gameConfig.campaign.stagesPerRound.value;
    var bombMax = gameConfig_1.gameConfig.bombs.bombMax.value;
    var fireMax = gameConfig_1.gameConfig.bombs.fireMax.value;
    if (round > rounds || stageNum > stagesPerRound || bombs > bombMax || fire > fireMax) {
        return { ok: false, reason: 'range' };
    }
    return { ok: true, payload: { stageId: "".concat(round, "-").concat(stageNum), bombs: bombs, fire: fire }, source: 'own' };
}

};
__mods["sim/rng"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRng = createRng;
exports.nextFloat = nextFloat;
exports.nextInt = nextInt;
exports.chance = chance;
exports.pick = pick;
exports.shuffled = shuffled;
function createRng(seed) {
    return { state: seed >>> 0 };
}
function nextFloat(rng) {
    rng.state = (rng.state + 0x6d2b79f5) >>> 0;
    var t = rng.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function nextInt(rng, n) {
    return Math.floor(nextFloat(rng) * n);
}
function chance(rng, p) {
    return nextFloat(rng) < p;
}
function pick(rng, items) {
    if (items.length === 0)
        throw new Error('pick from an empty list');
    return items[nextInt(rng, items.length)];
}
function shuffled(rng, items) {
    var _a;
    var out = items.slice();
    for (var i = out.length - 1; i > 0; i--) {
        var j = nextInt(rng, i + 1);
        _a = __read([out[j], out[i]], 2), out[i] = _a[0], out[j] = _a[1];
    }
    return out;
}

};
__mods["sim/state/battle"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBattleState = createBattleState;
function createBattleState(setup, playerIds) {
    var _a;
    return {
        mode: setup.mode,
        winsToMatch: setup.winsToMatch,
        round: (_a = setup.round) !== null && _a !== void 0 ? _a : 1,
        slots: setup.players.map(function (p, i) {
            var _a, _b, _c, _d;
            return ({
                slot: p.slot,
                color: p.color,
                bot: p.bot,
                difficulty: (_a = p.difficulty) !== null && _a !== void 0 ? _a : 'normal',
                playerId: (_b = playerIds[i]) !== null && _b !== void 0 ? _b : -1,
                wins: (_d = (_c = setup.wins) === null || _c === void 0 ? void 0 : _c[i]) !== null && _d !== void 0 ? _d : 0,
            });
        }),
        curses: {},
        lastSkullEffect: null,
        phase: 'playing',
        roundWinner: null,
    };
}

};
__mods["sim/state/bomb"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBomb = createBomb;
exports.createFlame = createFlame;
function createBomb(init) {
    return __assign(__assign({}, init), { cell: __assign({}, init.cell), walkers: __spreadArray([], __read(init.walkers), false), chainId: null });
}
function createFlame(init) {
    return __assign(__assign({}, init), { cell: __assign({}, init.cell) });
}

};
__mods["sim/state/boss"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBoss = createBoss;
var gameConfig_1 = require("../../config/gameConfig");
var cfg = gameConfig_1.gameConfig.bosses;
var MAX_HP = {
    arion: cfg.arion.segments.value * cfg.arion.hitsPerSegment.value,
    bubbles: cfg.bubbles.hp.value,
    'bubbles-cloud': cfg.bubbles.cloudHp.value,
    warpman: cfg.warpman.hp.value,
    'warp-child': cfg.warpman.childHp.value,
    spidfire: cfg.spidfire.hp.value,
    'black-bomber': cfg.black.hp.value,
    'bomber-guard': cfg.guard.hp.value,
};
function createBoss(id, kind, cell, ownerId) {
    var segmentCount = kind === 'arion' ? cfg.arion.segments.value : 0;
    return {
        id: id,
        kind: kind,
        ownerId: ownerId,
        pos: { x: cell.x, z: cell.z },
        dir: 'down',
        hp: MAX_HP[kind],
        maxHp: MAX_HP[kind],
        segments: Array.from({ length: segmentCount }, function () { return ({ pos: { x: cell.x, z: cell.z }, hitStage: 0 }); }),
        trail: [],
        invulnTicks: 0,
        shield: false,
        phase: 1,
        mode: 'spawned',
        timers: {},
        bombsToDrop: 0,
        flame: null,
        shots: [],
        attackInTicks: null,
        alive: true,
    };
}

};
__mods["sim/state/enemy"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createEnemy = createEnemy;
function createEnemy(id, kind, cell, dir, tick) {
    return { id: id, kind: kind, pos: { x: cell.x, z: cell.z }, dir: dir, alive: true, invulnTicks: 0, spawnedTick: tick };
}

};
__mods["sim/state/player"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.storyStartLoadout = storyStartLoadout;
exports.createPlayer = createPlayer;
exports.playerCell = playerCell;
exports.killPlayer = killPlayer;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
function storyStartLoadout() {
    return {
        bombs: gameConfig_1.gameConfig.bombs.startBombs.value,
        fire: gameConfig_1.gameConfig.bombs.startFire.value,
        speed: false,
        remote: false,
        bombPass: false,
        wallPass: false,
    };
}
function createPlayer(id, slot, color, cell, loadout) {
    return {
        id: id,
        slot: slot,
        color: color,
        pos: { x: cell.x, z: cell.z },
        facing: 'down',
        moving: false,
        alive: true,
        loadout: __assign({}, loadout),
        fireSuitTicks: 0,
        speedScale: 1,
        diedAtTick: null,
    };
}
function playerCell(player) {
    return (0, grid_1.cellOf)(player.pos);
}
function killPlayer(world, player, cause) {
    if (!player.alive)
        return;
    player.alive = false;
    player.moving = false;
    player.diedAtTick = world.tick;
    if (world.mode === 'story')
        world.run.deaths += 1;
    world.events.push({ type: 'PlayerDied', playerId: player.id, slot: player.slot, cell: playerCell(player), cause: cause });
}

};
__mods["sim/state/stage"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

};
__mods["sim/step"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.step = step;
var damage_1 = require("./systems/damage");
var battle_1 = require("./systems/battle");
var bombs_1 = require("./systems/bombs");
var bosses_1 = require("./systems/bosses");
var enemies_1 = require("./systems/enemies");
var exit_1 = require("./systems/exit");
var flames_1 = require("./systems/flames");
var items_1 = require("./systems/items");
var movement_1 = require("./systems/movement");
var scoring_1 = require("./systems/scoring");
var timer_1 = require("./systems/timer");
function step(world, intents) {
    world.events.length = 0;
    world.tick += 1;
    var effective = (0, battle_1.battleIntents)(world, intents);
    (0, movement_1.movePlayers)(world, effective);
    (0, bombs_1.updateBombs)(world, effective);
    (0, flames_1.updateFlames)(world);
    (0, damage_1.applyDamage)(world);
    (0, enemies_1.updateEnemies)(world);
    (0, bosses_1.updateBosses)(world);
    (0, items_1.updateItems)(world);
    (0, exit_1.updateExit)(world);
    (0, timer_1.updateTimer)(world);
    (0, scoring_1.updateScoring)(world);
    (0, battle_1.updateBattle)(world);
}

};
__mods["sim/systems/battle"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.battleIntents = battleIntents;
exports.updateBattle = updateBattle;
exports.nextBattleRound = nextBattleRound;
var gameConfig_1 = require("../../config/gameConfig");
var bot_1 = require("../battle/bot");
var rng_1 = require("../rng");
var player_1 = require("../state/player");
var types_1 = require("../types");
var world_1 = require("../world");
function battleIntents(world, intents) {
    var e_1, _a;
    var _b;
    var battle = world.battle;
    if (!battle)
        return intents;
    var out = intents.slice();
    var _loop_1 = function (slot) {
        var player = world.players.find(function (p) { return p.id === slot.playerId; });
        if (!player || !player.alive)
            return "continue";
        var intent = slot.bot ? (0, bot_1.botIntent)(world, player, slot.difficulty) : (_b = intents[slot.slot]) !== null && _b !== void 0 ? _b : types_1.IDLE_INTENT;
        var curse = battle.curses[player.id];
        var speed = gameConfig_1.gameConfig.movement;
        player.speedScale = (curse === null || curse === void 0 ? void 0 : curse.effect) === 'slow' ? speed.skullSlowMultiplier.value : (curse === null || curse === void 0 ? void 0 : curse.effect) === 'fast' ? speed.skullFastMultiplier.value : 1;
        if ((curse === null || curse === void 0 ? void 0 : curse.effect) === 'no-bomb')
            intent = __assign(__assign({}, intent), { bomb: false });
        else if ((curse === null || curse === void 0 ? void 0 : curse.effect) === 'auto-bomb')
            intent = __assign(__assign({}, intent), { bomb: true });
        out[slot.slot] = intent;
    };
    try {
        for (var _c = __values(battle.slots), _d = _c.next(); !_d.done; _d = _c.next()) {
            var slot = _d.value;
            _loop_1(slot);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_1) throw e_1.error; }
    }
    return out;
}
function skullTicks() {
    return Math.round(gameConfig_1.gameConfig.battle.skullSeconds.value * types_1.TICK_HZ);
}
function createCurse(player, effect) {
    var baseFire = effect === 'low-fire' ? player.loadout.fire : null;
    if (effect === 'low-fire')
        player.loadout.fire = 1;
    return { effect: effect, ticksLeft: skullTicks(), baseFire: baseFire };
}
function liftCurse(player, curse) {
    if (curse.baseFire != null)
        player.loadout.fire = Math.min(curse.baseFire, gameConfig_1.gameConfig.battle.fireMax.value);
}
function rollSkullEffect(world) {
    var battle = world.battle;
    if (!battle)
        throw new Error('rollSkullEffect called outside a battle world');
    var effects = gameConfig_1.gameConfig.battle.skullEffects.value;
    var repeatBanned = gameConfig_1.gameConfig.battle.skullNoRepeat.value && battle.lastSkullEffect !== null;
    var candidates = repeatBanned ? effects.filter(function (e) { return e !== battle.lastSkullEffect; }) : effects;
    var choice = (0, rng_1.pick)(world.rng, candidates);
    battle.lastSkullEffect = choice;
    return choice;
}
function tickCurses(world) {
    var e_2, _a;
    var battle = world.battle;
    if (!battle)
        return;
    try {
        for (var _b = __values(world.players), _c = _b.next(); !_c.done; _c = _b.next()) {
            var player = _c.value;
            var curse = battle.curses[player.id];
            if (!curse)
                continue;
            curse.ticksLeft -= 1;
            if (curse.ticksLeft > 0)
                continue;
            liftCurse(player, curse);
            delete battle.curses[player.id];
            world.events.push({ type: 'SkullExpired', playerId: player.id });
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_2) throw e_2.error; }
    }
}
function handleSkullPickups(world) {
    var e_3, _a;
    var battle = world.battle;
    if (!battle)
        return;
    var _loop_2 = function (event) {
        if (event.type !== 'ItemCollected' || event.kind !== 'skull')
            return "continue";
        var player = world.players.find(function (p) { return p.id === event.playerId; });
        if (!player || !player.alive)
            return "continue";
        var effect = rollSkullEffect(world);
        var previous = battle.curses[player.id];
        if (previous)
            liftCurse(player, previous);
        battle.curses[player.id] = createCurse(player, effect);
        world.events.push({ type: 'SkullPicked', playerId: player.id, effect: effect });
    };
    try {
        for (var _b = __values(world.events.slice()), _c = _b.next(); !_c.done; _c = _b.next()) {
            var event = _c.value;
            _loop_2(event);
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_3) throw e_3.error; }
    }
}
function handleFireUpsUnderLowFire(world) {
    var e_4, _a;
    var battle = world.battle;
    if (!battle)
        return;
    var _loop_3 = function (event) {
        if (event.type !== 'ItemCollected' || event.kind !== 'fire-up')
            return "continue";
        var curse = battle.curses[event.playerId];
        var player = world.players.find(function (p) { return p.id === event.playerId; });
        if (!curse || curse.baseFire == null || !player)
            return "continue";
        curse.baseFire += 1;
        player.loadout.fire = 1;
    };
    try {
        for (var _b = __values(world.events), _c = _b.next(); !_c.done; _c = _b.next()) {
            var event = _c.value;
            _loop_3(event);
        }
    }
    catch (e_4_1) { e_4 = { error: e_4_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_4) throw e_4.error; }
    }
}
function handleSkullSpread(world) {
    var battle = world.battle;
    if (!battle)
        return;
    var threshold = gameConfig_1.gameConfig.battle.curseSpreadDistanceTiles.value;
    var alive = world.players.filter(function (p) { return p.alive; });
    for (var i = 0; i < alive.length; i++) {
        for (var j = i + 1; j < alive.length; j++) {
            var a = alive[i];
            var b = alive[j];
            var curseA = battle.curses[a.id];
            var curseB = battle.curses[b.id];
            var from = curseA && !curseB ? a : curseB && !curseA ? b : null;
            if (!from)
                continue;
            var to = from === a ? b : a;
            var distance = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
            if (distance >= threshold)
                continue;
            var effect = battle.curses[from.id].effect;
            if (gameConfig_1.gameConfig.battle.skullSpread.value === 'transfer') {
                liftCurse(from, battle.curses[from.id]);
                delete battle.curses[from.id];
            }
            battle.curses[to.id] = createCurse(to, effect);
            world.events.push({ type: 'SkullSpread', fromId: from.id, toId: to.id, effect: effect });
        }
    }
}
function checkRoundOver(world) {
    var e_5, _a;
    var battle = world.battle;
    if (!battle || battle.phase !== 'playing')
        return;
    var timeUp = world.events.some(function (e) { return e.type === 'TimeUp'; });
    if (timeUp) {
        try {
            for (var _b = __values(world.players), _c = _b.next(); !_c.done; _c = _b.next()) {
                var player = _c.value;
                if (player.alive)
                    (0, player_1.killPlayer)(world, player, 'time-up');
            }
        }
        catch (e_5_1) { e_5 = { error: e_5_1 }; }
        finally {
            try {
                if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
            }
            finally { if (e_5) throw e_5.error; }
        }
    }
    var aliveSlots = battle.slots.filter(function (slot) { var _a; return (_a = world.players.find(function (p) { return p.id === slot.playerId; })) === null || _a === void 0 ? void 0 : _a.alive; });
    if (aliveSlots.length > 1)
        return;
    if (!timeUp && world.bombs.some(function (b) { return b.chainId !== null; }))
        return;
    if (aliveSlots.length === 1) {
        var winner = aliveSlots[0];
        winner.wins += 1;
        battle.roundWinner = winner.slot;
        world.events.push({ type: 'RoundOver', winnerSlot: winner.slot, reason: 'last-alive' });
        if (winner.wins >= battle.winsToMatch) {
            battle.phase = 'match-over';
            world.events.push({ type: 'MatchOver', championSlot: winner.slot });
        }
        else {
            battle.phase = 'round-over';
        }
        return;
    }
    battle.roundWinner = null;
    battle.phase = 'round-over';
    world.events.push({ type: 'RoundOver', winnerSlot: null, reason: timeUp ? 'time-up' : 'draw' });
}
function updateBattle(world) {
    if (!world.battle)
        return;
    handleFireUpsUnderLowFire(world);
    tickCurses(world);
    handleSkullPickups(world);
    handleSkullSpread(world);
    checkRoundOver(world);
}
function nextBattleRound(world, seed) {
    var battle = world.battle;
    if (!battle)
        throw new Error('nextBattleRound called on a non-battle world');
    var setup = {
        mode: battle.mode,
        players: battle.slots.map(function (s) { return ({ slot: s.slot, color: s.color, bot: s.bot, difficulty: s.difficulty }); }),
        winsToMatch: battle.winsToMatch,
        wins: battle.slots.map(function (s) { return s.wins; }),
        round: battle.round + 1,
    };
    return (0, world_1.createBattleWorld)(setup, seed);
}

};
__mods["sim/systems/bombs"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateBombs = updateBombs;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var world_1 = require("../world");
var bomb_1 = require("../state/bomb");
var player_1 = require("../state/player");
var movement_1 = require("./movement");
var types_1 = require("../types");
function ticksFor(seconds) {
    return Math.round(seconds * types_1.TICK_HZ);
}
function explode(world, bomb, chainId) {
    var e_1, _a;
    world.bombs = world.bombs.filter(function (b) { return b.id !== bomb.id; });
    world.events.push({ type: 'BombExploded', bombId: bomb.id, ownerId: bomb.ownerId, cell: __assign({}, bomb.cell), chainId: chainId, fire: bomb.fire });
    var ticksLeft = ticksFor(gameConfig_1.gameConfig.bombs.flameSeconds.value);
    var lay = function (cell, dir, tip, brokeBlock) {
        world.flames.push((0, bomb_1.createFlame)({
            id: (0, world_1.newId)(world),
            cell: __assign({}, cell),
            ticksLeft: ticksLeft,
            chainId: chainId,
            ownerId: bomb.ownerId,
            dir: dir,
            tip: tip,
            spawnedTick: world.tick,
            brokeBlock: brokeBlock,
            penalty: null,
        }));
    };
    var stopsAtSoft = gameConfig_1.gameConfig.bombs.flameStopsAtFirstSoft.value;
    lay(bomb.cell, null, bomb.fire === 0, false);
    try {
        for (var DIRS_1 = __values(types_1.DIRS), DIRS_1_1 = DIRS_1.next(); !DIRS_1_1.done; DIRS_1_1 = DIRS_1.next()) {
            var dir = DIRS_1_1.value;
            var v = movement_1.DIR_VECTOR[dir];
            for (var i = 1; i <= bomb.fire; i++) {
                var cell = { x: bomb.cell.x + v.x * i, z: bomb.cell.z + v.z * i };
                var tile = (0, grid_1.tileAt)(world.grid, cell.x, cell.z);
                if (tile === types_1.Tile.Hard)
                    break;
                var burning = (0, movement_1.burningBlockAt)(world, cell.x, cell.z);
                var broke = tile === types_1.Tile.Soft && (0, world_1.breakSoftBlock)(world, cell, chainId);
                if (stopsAtSoft && (broke || burning)) {
                    lay(cell, dir, true, broke);
                    break;
                }
                if ((0, movement_1.bombAt)(world, cell.x, cell.z)) {
                    lay(cell, dir, true, false);
                    break;
                }
                lay(cell, dir, i === bomb.fire, broke);
            }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (DIRS_1_1 && !DIRS_1_1.done && (_a = DIRS_1.return)) _a.call(DIRS_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
}
function placeBomb(world, player) {
    var cell = (0, player_1.playerCell)(player);
    if ((0, movement_1.bombAt)(world, cell.x, cell.z))
        return;
    var inBlock = (0, grid_1.tileAt)(world.grid, cell.x, cell.z) === types_1.Tile.Soft || (0, movement_1.burningBlockAt)(world, cell.x, cell.z);
    if (inBlock && !gameConfig_1.gameConfig.bombs.placeInSoftBlock.value)
        return;
    var ownCount = world.bombs.filter(function (b) { return b.ownerId === player.id; }).length;
    if (ownCount >= player.loadout.bombs)
        return;
    var walkers = world.players.filter(function (p) { return (0, movement_1.overlapsCell)(p.pos, cell); }).map(function (p) { return p.id; });
    var remote = player.loadout.remote && gameConfig_1.gameConfig.bombs.detonatorDisablesFuse.value;
    var bomb = (0, bomb_1.createBomb)({
        id: (0, world_1.newId)(world),
        ownerId: player.id,
        cell: cell,
        fuseTicks: ticksFor(gameConfig_1.gameConfig.bombs.fuseSeconds.value),
        fire: player.loadout.fire,
        remote: remote,
        walkers: walkers,
        placedTick: world.tick,
    });
    world.bombs.push(bomb);
    world.events.push({ type: 'BombPlaced', bombId: bomb.id, ownerId: player.id, cell: __assign({}, cell) });
}
function detonate(world, ownerId) {
    var e_2, _a;
    var own = world.bombs.filter(function (b) { return b.ownerId === ownerId; }).sort(function (a, b) { return a.placedTick - b.placedTick; });
    var fired = gameConfig_1.gameConfig.bombs.detonateOrder.value === 'all' ? own : own.slice(0, 1);
    if (fired.length === 0)
        return;
    var chainId = (0, world_1.newChainId)(world);
    try {
        for (var fired_1 = __values(fired), fired_1_1 = fired_1.next(); !fired_1_1.done; fired_1_1 = fired_1.next()) {
            var bomb = fired_1_1.value;
            explode(world, bomb, chainId);
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (fired_1_1 && !fired_1_1.done && (_a = fired_1.return)) _a.call(fired_1);
        }
        finally { if (e_2) throw e_2.error; }
    }
}
function updateBombs(world, intents) {
    var e_3, _a, e_4, _b;
    var _c;
    try {
        for (var _d = __values(world.bombs.slice()), _e = _d.next(); !_e.done; _e = _d.next()) {
            var bomb = _e.value;
            if (bomb.chainId !== null) {
                explode(world, bomb, bomb.chainId);
                continue;
            }
            if (bomb.remote)
                continue;
            bomb.fuseTicks -= 1;
            if (bomb.fuseTicks <= 0)
                explode(world, bomb, (0, world_1.newChainId)(world));
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (_e && !_e.done && (_a = _d.return)) _a.call(_d);
        }
        finally { if (e_3) throw e_3.error; }
    }
    try {
        for (var _f = __values(world.players), _g = _f.next(); !_g.done; _g = _f.next()) {
            var player = _g.value;
            if (!player.alive)
                continue;
            var intent = (_c = intents[player.slot]) !== null && _c !== void 0 ? _c : types_1.IDLE_INTENT;
            if (intent.detonate && player.loadout.remote)
                detonate(world, player.id);
            if (intent.bomb)
                placeBomb(world, player);
        }
    }
    catch (e_4_1) { e_4 = { error: e_4_1 }; }
    finally {
        try {
            if (_g && !_g.done && (_b = _f.return)) _b.call(_f);
        }
        finally { if (e_4) throw e_4.error; }
    }
}

};
__mods["sim/systems/bosses"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateBosses = updateBosses;
exports.bossOnHit = bossOnHit;
var gameConfig_1 = require("../../config/gameConfig");
var bosses_1 = require("../bosses");
var grid_1 = require("../grid");
var player_1 = require("../state/player");
var types_1 = require("../types");
var movement_1 = require("./movement");
var cfg = gameConfig_1.gameConfig.bosses;
function updateBosses(world) {
    var e_1, _a, e_2, _b;
    try {
        for (var _c = __values(world.bosses.slice()), _d = _c.next(); !_d.done; _d = _c.next()) {
            var boss = _d.value;
            if (!boss.alive)
                continue;
            if (boss.invulnTicks > 0)
                boss.invulnTicks -= 1;
            var behavior = bosses_1.BOSS_BEHAVIOR[boss.kind];
            if (boss.mode === 'spawned')
                behavior.enter(world, boss);
            behavior.update(world, boss);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_1) throw e_1.error; }
    }
    try {
        for (var _e = __values(world.bosses), _f = _e.next(); !_f.done; _f = _e.next()) {
            var boss = _f.value;
            if (!boss.alive)
                continue;
            burnBossFlame(world, boss);
            flyShots(world, boss);
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_f && !_f.done && (_b = _e.return)) _b.call(_e);
        }
        finally { if (e_2) throw e_2.error; }
    }
    killPlayersOnContact(world);
}
function ownBombFlame(world, boss, part, chainId) {
    var _a, _b;
    var cell = (0, grid_1.cellOf)((_b = (_a = boss.segments[part]) === null || _a === void 0 ? void 0 : _a.pos) !== null && _b !== void 0 ? _b : boss.pos);
    return world.flames.some(function (f) { return f.chainId === chainId && f.ownerId === boss.id && (0, grid_1.sameCell)(f.cell, cell); });
}
function bossOnHit(world, bossId, partIndex, chainId) {
    var boss = world.bosses.find(function (b) { return b.id === bossId; });
    if (!boss || !boss.alive || boss.invulnTicks > 0 || boss.shield)
        return;
    if (ownBombFlame(world, boss, partIndex, chainId))
        return;
    if (!bosses_1.BOSS_BEHAVIOR[boss.kind].canTakeHit(world, boss, partIndex))
        return;
    var segment = boss.segments[partIndex];
    if (segment)
        segment.hitStage += 1;
    boss.hp -= 1;
    boss.invulnTicks = (0, bosses_1.ticks)(cfg.hitInvulnSeconds.value);
    world.events.push({ type: 'BossHit', bossId: boss.id, kind: boss.kind, part: partIndex, hp: boss.hp, chainId: chainId });
    if (boss.hp <= 0)
        (0, bosses_1.killBoss)(world, boss, chainId);
}
function exposedPlayers(world) {
    return world.players.filter(function (p) { return p.alive && p.fireSuitTicks === 0; });
}
function burnBossFlame(world, boss) {
    var e_3, _a, e_4, _b;
    var flame = boss.flame;
    if (!flame)
        return;
    var _loop_1 = function (player) {
        if (flame.cells.some(function (c) { return (0, grid_1.sameCell)(c, (0, grid_1.cellOf)(player.pos)); }))
            (0, player_1.killPlayer)(world, player, 'boss-flame');
    };
    try {
        for (var _c = __values(exposedPlayers(world)), _d = _c.next(); !_d.done; _d = _c.next()) {
            var player = _d.value;
            _loop_1(player);
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_3) throw e_3.error; }
    }
    if (boss.kind !== 'spidfire' || cfg.spidfire.flameDetonatesBombs.value)
        try {
            for (var _e = __values(flame.cells), _f = _e.next(); !_f.done; _f = _e.next()) {
                var cell = _f.value;
                (0, bosses_1.igniteBombAt)(world, cell);
            }
        }
        catch (e_4_1) { e_4 = { error: e_4_1 }; }
        finally {
            try {
                if (_f && !_f.done && (_b = _e.return)) _b.call(_e);
            }
            finally { if (e_4) throw e_4.error; }
        }
    flame.ticksLeft -= 1;
    if (flame.ticksLeft <= 0)
        boss.flame = null;
}
function touches(a, b) {
    return Math.hypot(a.x - b.x, a.z - b.z) < gameConfig_1.gameConfig.movement.enemyContactDistance.value;
}
function flyShots(world, boss) {
    if (boss.shots.length === 0)
        return;
    var blocked = function (x, z) { return (0, grid_1.tileAt)(world.grid, x, z) !== types_1.Tile.Floor; };
    var distance = cfg.guard.shotTilesPerSecond.value / types_1.TICK_HZ;
    boss.shots = boss.shots.filter(function (shot) {
        var result = (0, movement_1.moveAlong)(shot.pos, shot.dir, distance, blocked);
        shot.pos = result.pos;
        var victim = exposedPlayers(world).find(function (p) { return touches(p.pos, shot.pos); });
        if (victim) {
            (0, player_1.killPlayer)(world, victim, 'boss-flame');
            return false;
        }
        var cell = (0, grid_1.cellOf)(shot.pos);
        if ((0, movement_1.bombAt)(world, cell.x, cell.z)) {
            (0, bosses_1.igniteBombAt)(world, cell);
            return false;
        }
        return !result.blocked;
    });
}
function bodyParts(boss) {
    return boss.segments.length > 0 ? boss.segments.map(function (s) { return s.pos; }) : [boss.pos];
}
function killPlayersOnContact(world) {
    var e_5, _a;
    var _loop_2 = function (player) {
        if (!player.alive)
            return "continue";
        var touched = world.bosses.some(function (b) { return b.alive && bodyParts(b).some(function (part) { return touches(player.pos, part); }); });
        if (touched)
            (0, player_1.killPlayer)(world, player, 'boss');
    };
    try {
        for (var _b = __values(world.players), _c = _b.next(); !_c.done; _c = _b.next()) {
            var player = _c.value;
            _loop_2(player);
        }
    }
    catch (e_5_1) { e_5 = { error: e_5_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_5) throw e_5.error; }
    }
}

};
__mods["sim/systems/damage"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyDamage = applyDamage;
var gameConfig_1 = require("../../config/gameConfig");
var enemies_1 = require("../../data/enemies");
var stages_1 = require("../../data/stages");
var grid_1 = require("../grid");
var rng_1 = require("../rng");
var player_1 = require("../state/player");
var bosses_1 = require("./bosses");
var flames_1 = require("./flames");
function roundEnemyKinds(round) {
    var e_1, _a, e_2, _b;
    var kinds = new Set();
    try {
        for (var STAGES_1 = __values(stages_1.STAGES), STAGES_1_1 = STAGES_1.next(); !STAGES_1_1.done; STAGES_1_1 = STAGES_1.next()) {
            var def = STAGES_1_1.value;
            if (def.round === round)
                try {
                    for (var _c = (e_2 = void 0, __values(def.enemies)), _d = _c.next(); !_d.done; _d = _c.next()) {
                        var e = _d.value;
                        kinds.add(e.kind);
                    }
                }
                catch (e_2_1) { e_2 = { error: e_2_1 }; }
                finally {
                    try {
                        if (_d && !_d.done && (_b = _c.return)) _b.call(_c);
                    }
                    finally { if (e_2) throw e_2.error; }
                }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (STAGES_1_1 && !STAGES_1_1.done && (_a = STAGES_1.return)) _a.call(STAGES_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
    return kinds;
}
function pickPenaltyKind(world) {
    var pool = gameConfig_1.gameConfig.bombs.penaltyEnemyPool.value;
    var round = world.stage.round;
    var present = round === null ? pool : pool.filter(function (k) { return roundEnemyKinds(round).has(k); });
    return (0, rng_1.pick)(world.rng, present.length > 0 ? present : pool);
}
function penaltyWave(world, flame, source) {
    var kind = pickPenaltyKind(world);
    world.events.push({ type: 'PenaltySpawn', kind: kind, count: gameConfig_1.gameConfig.bombs.penaltySpawnCount.value, cell: __assign({}, flame.cell), source: source });
    if (gameConfig_1.gameConfig.bombs.penaltySpawnAfterFlame.value)
        flame.penalty = kind;
    else
        (0, flames_1.spawnPenaltyWave)(world, kind, flame.cell);
}
function onlyReveals(flame, revealedByChain) {
    return gameConfig_1.gameConfig.bombs.revealBlastOnlyReveals.value && flame.chainId === revealedByChain;
}
function killedByFlame(world, cell, spareBlockFlame) {
    if (spareBlockFlame === void 0) { spareBlockFlame = false; }
    return world.flames.find(function (f) { return (0, grid_1.sameCell)(f.cell, cell) && !(spareBlockFlame && f.brokeBlock); });
}
function applyDamage(world) {
    var e_3, _a, e_4, _b, e_5, _c, e_6, _d, e_7, _e;
    try {
        for (var _f = __values(world.enemies), _g = _f.next(); !_g.done; _g = _f.next()) {
            var enemy = _g.value;
            if (enemy.invulnTicks > 0 && enemy.spawnedTick !== world.tick)
                enemy.invulnTicks -= 1;
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (_g && !_g.done && (_a = _f.return)) _a.call(_f);
        }
        finally { if (e_3) throw e_3.error; }
    }
    try {
        for (var _h = __values(world.players), _j = _h.next(); !_j.done; _j = _h.next()) {
            var player = _j.value;
            if (!player.alive || player.fireSuitTicks > 0)
                continue;
            var spare = player.loadout.wallPass && !gameConfig_1.gameConfig.movement.wallPassDiesInBrokenBlock.value;
            var hit = killedByFlame(world, (0, grid_1.cellOf)(player.pos), spare);
            if (hit)
                (0, player_1.killPlayer)(world, player, 'flame');
        }
    }
    catch (e_4_1) { e_4 = { error: e_4_1 }; }
    finally {
        try {
            if (_j && !_j.done && (_b = _h.return)) _b.call(_h);
        }
        finally { if (e_4) throw e_4.error; }
    }
    try {
        for (var _k = __values(world.enemies), _l = _k.next(); !_l.done; _l = _k.next()) {
            var enemy = _l.value;
            if (!enemy.alive || enemy.invulnTicks > 0)
                continue;
            var spare = enemies_1.ENEMIES[enemy.kind].passesSoft && !gameConfig_1.gameConfig.enemies.ghostDiesInBrokenBlock.value;
            var hit = killedByFlame(world, (0, grid_1.cellOf)(enemy.pos), spare);
            if (hit) {
                enemy.alive = false;
                world.events.push({ type: 'EnemyKilled', enemyId: enemy.id, kind: enemy.kind, cell: (0, grid_1.cellOf)(enemy.pos), chainId: hit.chainId });
            }
        }
    }
    catch (e_5_1) { e_5 = { error: e_5_1 }; }
    finally {
        try {
            if (_l && !_l.done && (_c = _k.return)) _c.call(_k);
        }
        finally { if (e_5) throw e_5.error; }
    }
    var _loop_1 = function (boss) {
        if (!boss.alive || boss.invulnTicks > 0)
            return "continue";
        if (boss.segments.length > 0) {
            boss.segments.forEach(function (seg, i) {
                var hit = killedByFlame(world, (0, grid_1.cellOf)(seg.pos));
                if (hit)
                    (0, bosses_1.bossOnHit)(world, boss.id, i, hit.chainId);
            });
        }
        else {
            var hit = killedByFlame(world, (0, grid_1.cellOf)(boss.pos));
            if (hit)
                (0, bosses_1.bossOnHit)(world, boss.id, 0, hit.chainId);
        }
    };
    try {
        for (var _m = __values(world.bosses), _o = _m.next(); !_o.done; _o = _m.next()) {
            var boss = _o.value;
            _loop_1(boss);
        }
    }
    catch (e_6_1) { e_6 = { error: e_6_1 }; }
    finally {
        try {
            if (_o && !_o.done && (_d = _m.return)) _d.call(_m);
        }
        finally { if (e_6) throw e_6.error; }
    }
    var _loop_2 = function (flame) {
        if (flame.spawnedTick !== world.tick)
            return "continue";
        if (world.exit.revealed && world.exit.cell && (0, grid_1.sameCell)(flame.cell, world.exit.cell)) {
            if (onlyReveals(flame, world.exit.revealedByChain) || world.score.exitHitChains[flame.chainId])
                return "continue";
            world.score.exitHitChains[flame.chainId] = true;
            world.events.push({ type: 'ExitHit', cell: __assign({}, flame.cell), chainId: flame.chainId });
            if (world.mode === 'story' && gameConfig_1.gameConfig.bombs.exitWavePerHit.value)
                penaltyWave(world, flame, 'exit');
            return "continue";
        }
        if (world.mode === 'battle' && !gameConfig_1.gameConfig.battle.flamesDestroyItems.value)
            return "continue";
        var itemIndex = world.items.findIndex(function (it) { return (0, grid_1.sameCell)(it.cell, flame.cell); });
        if (itemIndex === -1)
            return "continue";
        var item = world.items[itemIndex];
        if (onlyReveals(flame, item.revealedByChain))
            return "continue";
        world.items.splice(itemIndex, 1);
        world.events.push({ type: 'ItemDestroyed', itemId: item.id, kind: item.kind, cell: __assign({}, flame.cell), chainId: flame.chainId });
        var spawnsWave = world.mode === 'story' ? gameConfig_1.gameConfig.bombs.itemBlastSpawnsWave.value : gameConfig_1.gameConfig.battle.flamesSpawnEnemies.value;
        if (spawnsWave)
            penaltyWave(world, flame, 'item');
    };
    try {
        for (var _p = __values(world.flames), _q = _p.next(); !_q.done; _q = _p.next()) {
            var flame = _q.value;
            _loop_2(flame);
        }
    }
    catch (e_7_1) { e_7 = { error: e_7_1 }; }
    finally {
        try {
            if (_q && !_q.done && (_e = _p.return)) _e.call(_p);
        }
        finally { if (e_7) throw e_7.error; }
    }
}

};
__mods["sim/systems/enemies"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateEnemies = updateEnemies;
var gameConfig_1 = require("../../config/gameConfig");
var enemies_1 = require("../../data/enemies");
var ai_1 = require("../ai");
var player_1 = require("../state/player");
function updateEnemies(world) {
    moveEnemies(world);
    killPlayersOnContact(world);
}
function moveEnemies(world) {
    var e_1, _a;
    var _loop_1 = function (enemy) {
        if (!enemy.alive)
            return "continue";
        var def = enemies_1.ENEMIES[enemy.kind];
        var tuning = gameConfig_1.gameConfig.enemies.tuning[enemy.kind].value;
        (0, ai_1.stepGridMover)(enemy, tuning.tilesPerSecond, function (x, z) { return (0, ai_1.blocksMover)(world, def.passesSoft, x, z); }, function (cell, open) { return ai_1.GROUP_CHOOSE_DIR[def.group](world, cell, open, enemy.dir, tuning); });
    };
    try {
        for (var _b = __values(world.enemies), _c = _b.next(); !_c.done; _c = _b.next()) {
            var enemy = _c.value;
            _loop_1(enemy);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_1) throw e_1.error; }
    }
}
function killPlayersOnContact(world) {
    var e_2, _a, e_3, _b;
    var threshold = gameConfig_1.gameConfig.movement.enemyContactDistance.value;
    try {
        for (var _c = __values(world.players), _d = _c.next(); !_d.done; _d = _c.next()) {
            var player = _d.value;
            if (!player.alive)
                continue;
            try {
                for (var _e = (e_3 = void 0, __values(world.enemies)), _f = _e.next(); !_f.done; _f = _e.next()) {
                    var enemy = _f.value;
                    if (!enemy.alive)
                        continue;
                    var distance = Math.hypot(player.pos.x - enemy.pos.x, player.pos.z - enemy.pos.z);
                    if (distance < threshold) {
                        (0, player_1.killPlayer)(world, player, 'enemy');
                        break;
                    }
                }
            }
            catch (e_3_1) { e_3 = { error: e_3_1 }; }
            finally {
                try {
                    if (_f && !_f.done && (_b = _e.return)) _b.call(_e);
                }
                finally { if (e_3) throw e_3.error; }
            }
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_2) throw e_2.error; }
    }
}

};
__mods["sim/systems/exit"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createExitState = createExitState;
exports.enemiesAndBossesAlive = enemiesAndBossesAlive;
exports.updateExit = updateExit;
var ai_1 = require("../ai");
var grid_1 = require("../grid");
var player_1 = require("../state/player");
function createExitState() {
    return { cell: null, revealed: false, open: false, cleared: false, revealedByChain: null };
}
function enemiesAndBossesAlive(world) {
    return world.enemies.filter(function (e) { return e.alive; }).length + world.bosses.filter(function (b) { return b.alive; }).length;
}
function pickFreeCell(world, avoid) {
    return (0, grid_1.randomFloorCell)(world.grid, world.rng, function (c) { return !avoid.some(function (a) { return (0, grid_1.sameCell)(a, c); }) && !(0, ai_1.cellUnderFire)(world, c); });
}
function updateExit(world) {
    if (world.mode !== 'story')
        return;
    var exit = world.exit;
    var clear = enemiesAndBossesAlive(world) === 0;
    if (world.stage.boss && exit.cell === null && clear) {
        var cell = pickFreeCell(world, world.players.map(player_1.playerCell));
        if (cell) {
            exit.cell = cell;
            exit.revealed = true;
            world.events.push({ type: 'ExitRevealed', cell: __assign({}, cell) });
        }
    }
    var exitCell = exit.cell;
    var shouldBeOpen = exitCell !== null && clear;
    if (shouldBeOpen !== exit.open) {
        exit.open = shouldBeOpen;
        if (shouldBeOpen && exitCell)
            world.events.push({ type: 'ExitOpened', cell: __assign({}, exitCell) });
    }
    if (exit.open && exitCell && !exit.cleared) {
        var stageId = world.stage.id;
        if (!stageId)
            return;
        var winner = world.players.find(function (p) { return p.alive && (0, grid_1.sameCell)((0, player_1.playerCell)(p), exitCell); });
        if (winner) {
            exit.cleared = true;
            world.events.push({ type: 'StageCleared', stageId: stageId, playerId: winner.id });
        }
    }
}

};
__mods["sim/systems/flames"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.spawnPenaltyWave = spawnPenaltyWave;
exports.updateFlames = updateFlames;
var gameConfig_1 = require("../../config/gameConfig");
var types_1 = require("../types");
var world_1 = require("../world");
var movement_1 = require("./movement");
function spawnPenaltyWave(world, kind, cell) {
    var invulnTicks = Math.round(gameConfig_1.gameConfig.bombs.penaltySpawnInvulnSeconds.value * types_1.TICK_HZ);
    for (var i = 0; i < gameConfig_1.gameConfig.bombs.penaltySpawnCount.value; i++) {
        var enemy = (0, world_1.spawnEnemy)(world, kind, cell, 'penalty');
        enemy.invulnTicks = invulnTicks;
    }
}
function updateFlames(world) {
    var e_1, _a;
    var alive = [];
    try {
        for (var _b = __values(world.flames), _c = _b.next(); !_c.done; _c = _b.next()) {
            var flame = _c.value;
            var bomb = (0, movement_1.bombAt)(world, flame.cell.x, flame.cell.z);
            if (bomb && bomb.chainId === null)
                bomb.chainId = flame.chainId;
            if (flame.spawnedTick !== world.tick)
                flame.ticksLeft -= 1;
            if (flame.ticksLeft > 0) {
                alive.push(flame);
                continue;
            }
            if (flame.penalty !== null)
                spawnPenaltyWave(world, flame.penalty, flame.cell);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_1) throw e_1.error; }
    }
    world.flames = alive;
}

};
__mods["sim/systems/items"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateItems = updateItems;
exports.applyItem = applyItem;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var player_1 = require("../state/player");
var types_1 = require("../types");
var STORY_ITEM_KINDS = new Set(gameConfig_1.gameConfig.items.storyItemKinds.value);
function isStoryItemKind(kind) {
    return STORY_ITEM_KINDS.has(kind);
}
function updateItems(world) {
    tickFireSuits(world);
    collectPickups(world);
    checkHiddenItemBlink(world);
}
function collectPickups(world) {
    var e_1, _a;
    var _loop_1 = function (player) {
        if (!player.alive)
            return "continue";
        var cell = (0, player_1.playerCell)(player);
        var index = world.items.findIndex(function (it) { return (0, grid_1.sameCell)(it.cell, cell); });
        if (index === -1)
            return "continue";
        var item = world.items[index];
        if (!item)
            return "continue";
        world.items.splice(index, 1);
        world.events.push({ type: 'ItemCollected', itemId: item.id, kind: item.kind, cell: __assign({}, item.cell), playerId: player.id });
        if (isStoryItemKind(item.kind))
            applyItem(world, player.id, item.kind);
    };
    try {
        for (var _b = __values(world.players), _c = _b.next(); !_c.done; _c = _b.next()) {
            var player = _c.value;
            _loop_1(player);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_1) throw e_1.error; }
    }
}
function tickFireSuits(world) {
    var e_2, _a;
    try {
        for (var _b = __values(world.players), _c = _b.next(); !_c.done; _c = _b.next()) {
            var player = _c.value;
            if (player.fireSuitTicks <= 0)
                continue;
            player.fireSuitTicks -= 1;
            if (player.fireSuitTicks === 0)
                world.events.push({ type: 'FireSuitEnd', playerId: player.id });
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_2) throw e_2.error; }
    }
}
function checkHiddenItemBlink(world) {
    var e_3, _a;
    if (world.mode !== 'story' || !gameConfig_1.gameConfig.items.hiddenItemBlinks.value)
        return;
    if (world.hidden.blinkStarted)
        return;
    if (world.hidden.items.length === 0)
        return;
    if (world.enemies.some(function (e) { return e.alive; }))
        return;
    world.hidden.blinkStarted = true;
    try {
        for (var _b = __values(world.hidden.items), _c = _b.next(); !_c.done; _c = _b.next()) {
            var hidden = _c.value;
            world.events.push({ type: 'HiddenItemBlinkStart', cell: __assign({}, hidden.cell) });
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_3) throw e_3.error; }
    }
}
function applyItem(world, playerId, kind) {
    var player = world.players.find(function (p) { return p.id === playerId; });
    if (!player)
        return;
    var caps = world.mode === 'battle' ? gameConfig_1.gameConfig.battle : gameConfig_1.gameConfig.bombs;
    switch (kind) {
        case 'bomb-up':
            player.loadout.bombs = Math.min(player.loadout.bombs + 1, caps.bombMax.value);
            return;
        case 'fire-up':
            player.loadout.fire = Math.min(player.loadout.fire + 1, caps.fireMax.value);
            return;
        case 'speed':
            player.loadout.speed = true;
            return;
        case 'remote':
            player.loadout.remote = true;
            return;
        case 'bomb-pass':
            player.loadout.bombPass = true;
            return;
        case 'wall-pass':
            player.loadout.wallPass = true;
            return;
        case 'fire-suit':
            player.fireSuitTicks = Math.round(gameConfig_1.gameConfig.items.fireSuitSeconds.value * types_1.TICK_HZ);
            world.events.push({ type: 'FireSuitStart', playerId: player.id });
            return;
        case '1up':
            world.run.lives += 1;
            return;
        case 'skull':
            return;
    }
}

};
__mods["sim/systems/movement"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPPOSITE = exports.DIR_VECTOR = void 0;
exports.isCentered = isCentered;
exports.bombAt = bombAt;
exports.moveAlong = moveAlong;
exports.burningBlockAt = burningBlockAt;
exports.blocksPlayer = blocksPlayer;
exports.playerTilesPerSecond = playerTilesPerSecond;
exports.movePlayer = movePlayer;
exports.overlapsCell = overlapsCell;
exports.movePlayers = movePlayers;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var types_1 = require("../types");
var EPS = 1e-6;
exports.DIR_VECTOR = {
    up: { x: 0, z: -1 },
    down: { x: 0, z: 1 },
    left: { x: -1, z: 0 },
    right: { x: 1, z: 0 },
};
exports.OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
function isCentered(pos) {
    return Math.abs(pos.x - Math.round(pos.x)) < EPS && Math.abs(pos.z - Math.round(pos.z)) < EPS;
}
function bombAt(world, x, z) {
    return world.bombs.find(function (b) { return b.cell.x === x && b.cell.z === z; });
}
function moveAlong(pos, dir, distance, blocked) {
    var v = exports.DIR_VECTOR[dir];
    var horizontal = v.x !== 0;
    var sign = horizontal ? v.x : v.z;
    var lane = Math.round(horizontal ? pos.z : pos.x);
    var start = horizontal ? pos.x : pos.z;
    var maxStep = gameConfig_1.gameConfig.movement.maxSubstepTiles.value;
    var along = start;
    var remaining = distance;
    var isBlocked = false;
    while (remaining > EPS) {
        var step = Math.min(remaining, maxStep);
        remaining -= step;
        var target = along + sign * step;
        var farCell = sign > 0 ? Math.ceil(target - EPS) : Math.floor(target + EPS);
        var hit = horizontal ? blocked(farCell, lane) : blocked(lane, farCell);
        if (hit) {
            var stop = farCell - sign;
            along = sign > 0 ? Math.max(along, Math.min(target, stop)) : Math.min(along, Math.max(target, stop));
            isBlocked = true;
            break;
        }
        along = target;
    }
    var out = horizontal ? { x: along, z: lane } : { x: lane, z: along };
    return { pos: out, moved: Math.abs(along - start), blocked: isBlocked };
}
function burningBlockAt(world, x, z) {
    return world.flames.some(function (f) { return f.brokeBlock && f.cell.x === x && f.cell.z === z; });
}
function blocksPlayer(world, player, x, z) {
    var tile = (0, grid_1.tileAt)(world.grid, x, z);
    if (tile === types_1.Tile.Hard)
        return true;
    if ((tile === types_1.Tile.Soft || burningBlockAt(world, x, z)) && !player.loadout.wallPass)
        return true;
    var bomb = bombAt(world, x, z);
    return bomb !== undefined && !player.loadout.bombPass && !bomb.walkers.includes(player.id);
}
function playerTilesPerSecond(player) {
    var m = gameConfig_1.gameConfig.movement;
    var base = player.loadout.speed ? m.speedUpTilesPerSecond.value : m.baseTilesPerSecond.value;
    return base * player.speedScale;
}
function movePlayer(world, player, dir) {
    player.moving = false;
    if (!player.alive || dir === null)
        return;
    player.facing = dir;
    var distance = playerTilesPerSecond(player) / types_1.TICK_HZ;
    var blocked = function (x, z) { return blocksPlayer(world, player, x, z); };
    var v = exports.DIR_VECTOR[dir];
    var horizontal = v.x !== 0;
    var perp = horizontal ? player.pos.z : player.pos.x;
    var lane = Math.round(perp);
    var offset = perp - lane;
    if (Math.abs(offset) < EPS) {
        var result = moveAlong(player.pos, dir, distance, blocked);
        player.moving = result.moved > EPS;
        player.pos = result.pos;
    }
    else if (Math.abs(offset) <= gameConfig_1.gameConfig.movement.cornerAssistTiles.value + EPS) {
        var aheadX = horizontal ? Math.round(player.pos.x) + v.x : lane;
        var aheadZ = horizontal ? lane : Math.round(player.pos.z) + v.z;
        if (!blocked(aheadX, aheadZ)) {
            var slide = Math.min(Math.abs(offset), distance);
            var next = perp - Math.sign(offset) * slide;
            var snapped = Math.abs(next - lane) < EPS ? lane : next;
            player.pos = horizontal ? { x: player.pos.x, z: snapped } : { x: snapped, z: player.pos.z };
            player.moving = true;
        }
    }
    releaseWalkedOffBombs(world, player);
}
function overlapsCell(pos, cell) {
    return Math.abs(pos.x - cell.x) < 1 - EPS && Math.abs(pos.z - cell.z) < 1 - EPS;
}
function releaseWalkedOffBombs(world, player) {
    var e_1, _a;
    try {
        for (var _b = __values(world.bombs), _c = _b.next(); !_c.done; _c = _b.next()) {
            var bomb = _c.value;
            if (bomb.walkers.includes(player.id) && !overlapsCell(player.pos, bomb.cell)) {
                bomb.walkers = bomb.walkers.filter(function (id) { return id !== player.id; });
            }
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_1) throw e_1.error; }
    }
}
function movePlayers(world, intents) {
    var e_2, _a;
    var _b;
    try {
        for (var _c = __values(world.players), _d = _c.next(); !_d.done; _d = _c.next()) {
            var player = _d.value;
            movePlayer(world, player, ((_b = intents[player.slot]) !== null && _b !== void 0 ? _b : types_1.IDLE_INTENT).move);
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_d && !_d.done && (_a = _c.return)) _a.call(_c);
        }
        finally { if (e_2) throw e_2.error; }
    }
}

};
__mods["sim/systems/scoring"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createScoreState = createScoreState;
exports.updateScoring = updateScoring;
var gameConfig_1 = require("../../config/gameConfig");
var grid_1 = require("../grid");
var player_1 = require("../state/player");
var types_1 = require("../types");
var exit_1 = require("./exit");
function createScoreState(total) {
    return {
        total: total,
        chainKills: {},
        bonus: {
            pending: {},
            triggered: {},
            softBlocksBroken: 0,
            exitBrokenAtCount: null,
            enemiesKilled: 0,
            hasMoved: false,
        },
        exitHitChains: {},
    };
}
function awardPoints(world, points, cell, reason, multiplier) {
    var total = Math.round(points * multiplier);
    world.score.total += total;
    world.events.push({ type: 'ScoreAwarded', points: total, cell: __assign({}, cell), reason: reason, multiplier: multiplier });
}
function updateScoring(world) {
    var e_1, _a;
    var _b;
    if (world.mode !== 'story')
        return;
    var events = world.events.slice();
    var _loop_1 = function (e) {
        if (e.type === 'EnemyKilled') {
            var k = ((_b = world.score.chainKills[e.chainId]) !== null && _b !== void 0 ? _b : 0) + 1;
            world.score.chainKills[e.chainId] = k;
            var growthBase = gameConfig_1.gameConfig.scoring.multiKill.value.base;
            var multiplier = Math.min(Math.pow(growthBase, (k - 1)), gameConfig_1.gameConfig.scoring.multiKill.value.maxMultiplier);
            awardPoints(world, gameConfig_1.gameConfig.scoring.enemyPoints.value[e.kind], e.cell, 'enemy', multiplier);
        }
        else if (e.type === 'BossKilled') {
            awardPoints(world, gameConfig_1.gameConfig.scoring.bossPoints.value[e.kind], e.cell, 'boss', 1);
        }
        else if (e.type === 'ItemCollected') {
            awardPoints(world, gameConfig_1.gameConfig.scoring.itemPoints.value, e.cell, 'item', 1);
        }
        else if (e.type === 'SoftBlockDestroyed' && gameConfig_1.gameConfig.scoring.softBlockPoints.value > 0) {
            awardPoints(world, gameConfig_1.gameConfig.scoring.softBlockPoints.value, e.cell, 'block', 1);
        }
        else if (e.type === 'StageCleared' && gameConfig_1.gameConfig.time.timeBonusPerSecond.value > 0) {
            var seconds = Math.ceil(world.timer.ticksLeft / types_1.TICK_HZ);
            var winner = world.players.find(function (p) { return p.id === e.playerId; });
            if (winner)
                awardPoints(world, seconds * gameConfig_1.gameConfig.time.timeBonusPerSecond.value, (0, player_1.playerCell)(winner), 'bonus', 1);
        }
    };
    try {
        for (var events_1 = __values(events), events_1_1 = events_1.next(); !events_1_1.done; events_1_1 = events_1.next()) {
            var e = events_1_1.value;
            _loop_1(e);
        }
    }
    catch (e_1_1) { e_1 = { error: e_1_1 }; }
    finally {
        try {
            if (events_1_1 && !events_1_1.done && (_a = events_1.return)) _a.call(events_1);
        }
        finally { if (e_1) throw e_1.error; }
    }
    updateBonuses(world, events);
}
function updateBonuses(world, events) {
    var e_2, _a;
    var bonus = world.score.bonus;
    bonus.hasMoved = bonus.hasMoved || world.players.some(function (p) { return p.moving; });
    var killedThisTick = false;
    try {
        for (var events_2 = __values(events), events_2_1 = events_2.next(); !events_2_1.done; events_2_1 = events_2.next()) {
            var e = events_2_1.value;
            if (e.type === 'SoftBlockDestroyed')
                bonus.softBlocksBroken += 1;
            else if (e.type === 'EnemyKilled') {
                bonus.enemiesKilled += 1;
                killedThisTick = true;
            }
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (events_2_1 && !events_2_1.done && (_a = events_2.return)) _a.call(events_2);
        }
        finally { if (e_2) throw e_2.error; }
    }
    if (events.some(function (e) { return e.type === 'ExitRevealed'; }))
        bonus.exitBrokenAtCount = bonus.softBlocksBroken;
    if (!world.stage.boss) {
        checkRocket(world, bonus);
        checkCrown(world, bonus);
        checkMitsumori(world, bonus);
    }
    checkGem(world, bonus);
    checkLisa(world, bonus);
    checkSaxophone(world, bonus, killedThisTick);
    awardPendingBonuses(world, bonus);
}
function spawnBonus(world, bonus, kind) {
    if (bonus.triggered[kind])
        return;
    bonus.triggered[kind] = true;
    var avoid = __spreadArray(__spreadArray([], __read(world.players.map(player_1.playerCell)), false), __read(Object.values(bonus.pending).filter(function (c) { return !!c; })), false);
    var cell = (0, grid_1.randomFloorCell)(world.grid, world.rng, function (c) { return !avoid.some(function (a) { return (0, grid_1.sameCell)(a, c); }) && !world.bombs.some(function (b) { return (0, grid_1.sameCell)(b.cell, c); }); });
    if (!cell)
        return;
    bonus.pending[kind] = cell;
    world.events.push({ type: 'BonusSpawned', bonus: kind, cell: __assign({}, cell) });
}
function checkRocket(world, bonus) {
    if (bonus.triggered.rocket)
        return;
    if ((0, grid_1.cellsWithTile)(world.grid, types_1.Tile.Soft).length === 0 && bonus.enemiesKilled === 0)
        spawnBonus(world, bonus, 'rocket');
}
function checkCrown(world, bonus) {
    if (bonus.triggered.crown)
        return;
    if (bonus.softBlocksBroken === 0 && (0, exit_1.enemiesAndBossesAlive)(world) === 0)
        spawnBonus(world, bonus, 'crown');
}
function checkMitsumori(world, bonus) {
    if (bonus.triggered.mitsumori)
        return;
    if ((0, grid_1.cellsWithTile)(world.grid, types_1.Tile.Soft).length === 0 &&
        bonus.exitBrokenAtCount !== null &&
        bonus.exitBrokenAtCount === bonus.softBlocksBroken) {
        spawnBonus(world, bonus, 'mitsumori');
    }
}
function checkGem(world, bonus) {
    if (bonus.triggered.gem || bonus.hasMoved)
        return;
    var threshold = gameConfig_1.gameConfig.scoring.gemCondition.value.standStillUntilClockSeconds * types_1.TICK_HZ;
    if (world.timer.ticksLeft === threshold)
        spawnBonus(world, bonus, 'gem');
}
function checkLisa(world, bonus) {
    if (bonus.triggered.lisa)
        return;
    var exitCell = world.exit.cell;
    if (!exitCell)
        return;
    var cond = gameConfig_1.gameConfig.scoring.lisaCondition.value;
    if (world.timer.ticksLeft !== cond.standOnExitUntilClockSeconds * types_1.TICK_HZ)
        return;
    if ((0, exit_1.enemiesAndBossesAlive)(world) !== cond.enemiesLeft)
        return;
    var onExit = world.players.some(function (p) { return p.alive && (0, grid_1.sameCell)((0, player_1.playerCell)(p), exitCell); });
    if (onExit)
        spawnBonus(world, bonus, 'lisa');
}
function checkSaxophone(world, bonus, killedThisTick) {
    if (bonus.triggered.sax || !killedThisTick)
        return;
    var cond = gameConfig_1.gameConfig.scoring.saxCondition.value;
    if (world.stage.id !== cond.stage)
        return;
    if (world.run.deaths !== 0 || world.run.startStageId !== '1-1')
        return;
    if ((0, exit_1.enemiesAndBossesAlive)(world) !== 0)
        return;
    spawnBonus(world, bonus, 'sax');
}
function awardPendingBonuses(world, bonus) {
    var e_3, _a;
    var _loop_2 = function (kind) {
        var cell = bonus.pending[kind];
        if (!cell)
            return "continue";
        var winner = world.players.find(function (p) { return p.alive && (0, grid_1.sameCell)((0, player_1.playerCell)(p), cell); });
        if (!winner)
            return "continue";
        delete bonus.pending[kind];
        var points = gameConfig_1.gameConfig.scoring.bonusPoints.value[kind];
        awardPoints(world, points, cell, 'bonus', 1);
        world.events.push({ type: 'BonusAwarded', bonus: kind, points: points, playerId: winner.id });
    };
    try {
        for (var _b = __values(Object.keys(bonus.pending)), _c = _b.next(); !_c.done; _c = _b.next()) {
            var kind = _c.value;
            _loop_2(kind);
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
        }
        finally { if (e_3) throw e_3.error; }
    }
}

};
__mods["sim/systems/timer"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTimerState = createTimerState;
exports.updateTimer = updateTimer;
var gameConfig_1 = require("../../config/gameConfig");
var ai_1 = require("../ai");
var grid_1 = require("../grid");
var player_1 = require("../state/player");
var types_1 = require("../types");
var world_1 = require("../world");
function createTimerState(seconds) {
    return { ticksLeft: Math.round(seconds * types_1.TICK_HZ), expired: false };
}
function updateTimer(world) {
    var e_1, _a;
    if (world.timer.expired)
        return;
    world.timer.ticksLeft -= 1;
    if (world.timer.ticksLeft > 0)
        return;
    world.timer.ticksLeft = 0;
    world.timer.expired = true;
    world.events.push({ type: 'TimeUp' });
    if (world.mode !== 'story')
        return;
    if (gameConfig_1.gameConfig.time.timeUpCostsLife.value)
        try {
            for (var _b = __values(world.players), _c = _b.next(); !_c.done; _c = _b.next()) {
                var player = _c.value;
                (0, player_1.killPlayer)(world, player, 'time-up');
            }
        }
        catch (e_1_1) { e_1 = { error: e_1_1 }; }
        finally {
            try {
                if (_c && !_c.done && (_a = _b.return)) _a.call(_b);
            }
            finally { if (e_1) throw e_1.error; }
        }
    spawnTimeUpWave(world);
}
function spawnTimeUpWave(world) {
    var e_2, _a;
    world.enemies.length = 0;
    var anchors = world.players.filter(function (p) { return p.alive; }).map(player_1.playerCell);
    var free = (0, grid_1.freeCellsAwayFrom)(world.grid, world.rng, anchors, gameConfig_1.gameConfig.time.pontanSpawnMinDistanceTiles.value).filter(function (c) { return !(0, ai_1.cellUnderFire)(world, c); });
    var chosen = free.slice(0, gameConfig_1.gameConfig.time.timeUpPontanCount.value);
    try {
        for (var chosen_1 = __values(chosen), chosen_1_1 = chosen_1.next(); !chosen_1_1.done; chosen_1_1 = chosen_1.next()) {
            var cell = chosen_1_1.value;
            (0, world_1.spawnEnemy)(world, 'pontan', cell, 'time-up');
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (chosen_1_1 && !chosen_1_1.done && (_a = chosen_1.return)) _a.call(chosen_1);
        }
        finally { if (e_2) throw e_2.error; }
    }
    world.events.push({ type: 'PontanWave', count: chosen.length });
}

};
__mods["sim/types"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IDLE_INTENT = exports.Tile = exports.DIRS = exports.TICK_HZ = void 0;
exports.TICK_HZ = 60;
exports.DIRS = ['up', 'down', 'left', 'right'];
exports.Tile = { Floor: 0, Hard: 1, Soft: 2 };
exports.IDLE_INTENT = { move: null, bomb: false, detonate: false };

};
__mods["sim/world"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newId = newId;
exports.newChainId = newChainId;
exports.newRunCarry = newRunCarry;
exports.walkDistances = walkDistances;
exports.spawnReachTiles = spawnReachTiles;
exports.createStageWorld = createStageWorld;
exports.createBattleWorld = createBattleWorld;
exports.spawnEnemy = spawnEnemy;
exports.spawnBoss = spawnBoss;
exports.breakSoftBlock = breakSoftBlock;
var gameConfig_1 = require("../config/gameConfig");
var enemies_1 = require("../data/enemies");
var stages_1 = require("../data/stages");
var themes_1 = require("../data/themes");
var grid_1 = require("./grid");
var rng_1 = require("./rng");
var battle_1 = require("./state/battle");
var boss_1 = require("./state/boss");
var enemy_1 = require("./state/enemy");
var player_1 = require("./state/player");
var exit_1 = require("./systems/exit");
var movement_1 = require("./systems/movement");
var scoring_1 = require("./systems/scoring");
var timer_1 = require("./systems/timer");
var types_1 = require("./types");
function newId(world) {
    return world.nextId++;
}
function newChainId(world) {
    return world.nextChainId++;
}
function newRunCarry() {
    return { loadout: (0, player_1.storyStartLoadout)(), score: 0, lives: gameConfig_1.gameConfig.campaign.lives.value, deaths: 0, startStageId: '1-1' };
}
function emptyWorld(mode, grid, rng, stage, timerSeconds, score) {
    return {
        mode: mode,
        tick: 0,
        rng: rng,
        nextId: 1,
        nextChainId: 1,
        grid: grid,
        hidden: { exit: null, items: [], blinkStarted: false },
        players: [],
        bombs: [],
        flames: [],
        items: [],
        exit: (0, exit_1.createExitState)(),
        enemies: [],
        bosses: [],
        timer: (0, timer_1.createTimerState)(timerSeconds),
        score: (0, scoring_1.createScoreState)(score),
        stage: stage,
        run: { lives: 0, deaths: 0, startStageId: null },
        battle: null,
        events: [],
    };
}
function takeCell(pool, what) {
    var cell = pool.shift();
    if (!cell)
        throw new Error("No free cell left for ".concat(what));
    return cell;
}
function walkDistances(grid, from, passesSoft) {
    var e_1, _a;
    var dist = new Float64Array(grid.width * grid.height).fill(Infinity);
    var walkable = function (x, z) {
        var tile = (0, grid_1.tileAt)(grid, x, z);
        return tile === types_1.Tile.Floor || (passesSoft && tile === types_1.Tile.Soft);
    };
    dist[from.z * grid.width + from.x] = 0;
    var queue = [from];
    for (var head = 0; head < queue.length; head++) {
        var cell = queue[head];
        var next = dist[cell.z * grid.width + cell.x] + 1;
        try {
            for (var DIRS_1 = (e_1 = void 0, __values(types_1.DIRS)), DIRS_1_1 = DIRS_1.next(); !DIRS_1_1.done; DIRS_1_1 = DIRS_1.next()) {
                var dir = DIRS_1_1.value;
                var x = cell.x + movement_1.DIR_VECTOR[dir].x;
                var z = cell.z + movement_1.DIR_VECTOR[dir].z;
                if (!(0, grid_1.inBounds)(grid, x, z) || !walkable(x, z) || dist[z * grid.width + x] <= next)
                    continue;
                dist[z * grid.width + x] = next;
                queue.push({ x: x, z: z });
            }
        }
        catch (e_1_1) { e_1 = { error: e_1_1 }; }
        finally {
            try {
                if (DIRS_1_1 && !DIRS_1_1.done && (_a = DIRS_1.return)) _a.call(DIRS_1);
            }
            finally { if (e_1) throw e_1.error; }
        }
    }
    return dist;
}
function spawnReachTiles(tilesPerSecond) {
    return tilesPerSecond * gameConfig_1.gameConfig.enemies.spawnReachSeconds.value + gameConfig_1.gameConfig.movement.enemyContactDistance.value;
}
function bossStartTilesPerSecond(kind) {
    var b = gameConfig_1.gameConfig.bosses;
    var speeds = {
        arion: b.arion.tilesPerSecond.value,
        bubbles: b.bubbles.tilesPerSecond.value,
        'bubbles-cloud': b.bubbles.cloudTilesPerSecond.value,
        warpman: b.warpman.tilesPerSecond.value,
        'warp-child': b.warpman.childTilesPerSecond.value,
        spidfire: b.spidfire.tilesPerSecond.value,
        'black-bomber': b.black.tilesPerSecond.value,
        'bomber-guard': b.guard.tilesPerSecond.value,
    };
    return speeds[kind];
}
function takeReachSafeCell(pool, what, distances, width, tilesPerSecond) {
    var need = spawnReachTiles(tilesPerSecond);
    var at = function (c) { return distances[c.z * width + c.x]; };
    var index = pool.findIndex(function (c) { return at(c) >= need; });
    if (index < 0)
        index = pool.reduce(function (best, c, i) { return (at(c) > at(pool[best]) ? i : best); }, 0);
    var _a = __read(pool.splice(index, 1), 1), cell = _a[0];
    if (!cell)
        throw new Error("No free cell left for ".concat(what));
    return cell;
}
function createStageWorld(stageId, carry, seed) {
    var e_2, _a, e_3, _b;
    var def = (0, stages_1.getStage)(stageId);
    var boss = (0, stages_1.isBossStage)(def);
    var rng = (0, rng_1.createRng)(seed);
    var grid = (0, grid_1.createArena)((0, grid_1.arenaSizeFor)(def.scroll));
    var stage = { id: def.id, round: def.round, scroll: def.scroll, theme: themes_1.ROUND_THEME[def.round], boss: boss };
    var world = emptyWorld('story', grid, rng, stage, gameConfig_1.gameConfig.time.storyClockSeconds.value, carry.score);
    world.run = { lives: carry.lives, deaths: carry.deaths, startStageId: carry.startStageId };
    if (!boss) {
        var soft = (0, grid_1.placeSoftBlocks)(grid, rng, gameConfig_1.gameConfig.grid.softBlockDensity.value, gameConfig_1.gameConfig.grid.startZone.value);
        var _c = __read(soft, 2), exitCell = _c[0], itemCell = _c[1];
        if (!exitCell || !itemCell)
            throw new Error("Stage ".concat(stageId, " needs two soft blocks to hide the exit and the item"));
        world.hidden.exit = exitCell;
        if (def.item)
            world.hidden.items.push({ cell: itemCell, kind: def.item });
    }
    var start = gameConfig_1.gameConfig.grid.playerStart.value;
    world.players.push((0, player_1.createPlayer)(newId(world), 0, 'white', start, carry.loadout));
    var pool = (0, grid_1.freeCellsAwayFrom)(grid, rng, [start], gameConfig_1.gameConfig.enemies.minSpawnDistanceTiles.value);
    var walk = walkDistances(grid, start, false);
    var ghostWalk = walkDistances(grid, start, true);
    try {
        for (var _d = __values(def.bosses), _e = _d.next(); !_e.done; _e = _d.next()) {
            var b = _e.value;
            for (var i = 0; i < b.count; i++) {
                spawnBoss(world, b.kind, takeReachSafeCell(pool, b.kind, walk, grid.width, bossStartTilesPerSecond(b.kind)));
            }
        }
    }
    catch (e_2_1) { e_2 = { error: e_2_1 }; }
    finally {
        try {
            if (_e && !_e.done && (_a = _d.return)) _a.call(_d);
        }
        finally { if (e_2) throw e_2.error; }
    }
    try {
        for (var _f = __values(def.enemies), _g = _f.next(); !_g.done; _g = _f.next()) {
            var e = _g.value;
            var distances = enemies_1.ENEMIES[e.kind].passesSoft ? ghostWalk : walk;
            var speed = gameConfig_1.gameConfig.enemies.tuning[e.kind].value.tilesPerSecond;
            for (var i = 0; i < e.count; i++)
                spawnEnemy(world, e.kind, takeReachSafeCell(pool, e.kind, distances, grid.width, speed), 'stage');
        }
    }
    catch (e_3_1) { e_3 = { error: e_3_1 }; }
    finally {
        try {
            if (_g && !_g.done && (_b = _f.return)) _b.call(_f);
        }
        finally { if (e_3) throw e_3.error; }
    }
    return world;
}
function createBattleWorld(setup, seed) {
    var e_4, _a, e_5, _b;
    var _c;
    var cfg = gameConfig_1.gameConfig.battle;
    var count = setup.players.length;
    if (count < cfg.playerCount.value.min || count > cfg.playerCount.value.max) {
        throw new Error("Battle needs ".concat(cfg.playerCount.value.min, "\u2013").concat(cfg.playerCount.value.max, " players, got ").concat(count));
    }
    var playerCount = count;
    var rng = (0, rng_1.createRng)(seed);
    var grid = (0, grid_1.createArena)(cfg.arenaSize.value);
    var stage = { id: null, round: null, scroll: 'single', theme: 't1', boss: false };
    var world = emptyWorld('battle', grid, rng, stage, cfg.clockSecondsByPlayers.value[playerCount], 0);
    var starts = cfg.startCells.value.slice(0, count);
    var reserved = starts.flatMap(function (s) { return __spreadArray([s.cell], __read(s.pocket), false); });
    var soft = (0, grid_1.placeSoftBlocks)(grid, rng, cfg.softBlockDensity.value, reserved);
    var kinds = setup.mode === 'skull' ? __spreadArray(__spreadArray([], __read(cfg.itemKinds.value), false), __read(cfg.skullModeExtraKinds.value), false) : cfg.itemKinds.value;
    var hidden = [];
    try {
        for (var kinds_1 = __values(kinds), kinds_1_1 = kinds_1.next(); !kinds_1_1.done; kinds_1_1 = kinds_1.next()) {
            var kind = kinds_1_1.value;
            for (var i = 0; i < ((_c = cfg.hiddenItemCounts.value[kind]) !== null && _c !== void 0 ? _c : 0); i++) {
                hidden.push({ cell: takeCell(soft, 'a battle item'), kind: kind });
            }
        }
    }
    catch (e_4_1) { e_4 = { error: e_4_1 }; }
    finally {
        try {
            if (kinds_1_1 && !kinds_1_1.done && (_a = kinds_1.return)) _a.call(kinds_1);
        }
        finally { if (e_4) throw e_4.error; }
    }
    world.hidden.items = hidden;
    var loadout = __assign(__assign({}, cfg.startLoadout.value), { remote: false, bombPass: false, wallPass: false });
    setup.players.forEach(function (p, i) {
        var start = starts[i];
        if (!start)
            throw new Error("No start cell for battle slot ".concat(p.slot));
        world.players.push((0, player_1.createPlayer)(newId(world), p.slot, p.color, start.cell, loadout));
    });
    var pool = (0, grid_1.freeCellsAwayFrom)(grid, rng, reserved, cfg.monsterMinDistanceFromStarts.value);
    var nearestStart = function (passesSoft) {
        return starts.map(function (s) { return walkDistances(grid, s.cell, passesSoft); }).reduce(function (a, b) { return a.map(function (d, i) { return Math.min(d, b[i]); }); });
    };
    var walk = nearestStart(false);
    var ghostWalk = nearestStart(true);
    try {
        for (var _d = __values(cfg.monstersByPlayers.value[playerCount]), _e = _d.next(); !_e.done; _e = _d.next()) {
            var m = _e.value;
            var distances = enemies_1.ENEMIES[m.kind].passesSoft ? ghostWalk : walk;
            var speed = gameConfig_1.gameConfig.enemies.tuning[m.kind].value.tilesPerSecond;
            for (var i = 0; i < m.count; i++)
                spawnEnemy(world, m.kind, takeReachSafeCell(pool, m.kind, distances, grid.width, speed), 'battle');
        }
    }
    catch (e_5_1) { e_5 = { error: e_5_1 }; }
    finally {
        try {
            if (_e && !_e.done && (_b = _d.return)) _b.call(_d);
        }
        finally { if (e_5) throw e_5.error; }
    }
    world.battle = (0, battle_1.createBattleState)(setup, world.players.map(function (p) { return p.id; }));
    return world;
}
function spawnEnemy(world, kind, cell, cause) {
    if (cause === void 0) { cause = 'stage'; }
    var enemy = (0, enemy_1.createEnemy)(newId(world), kind, cell, (0, rng_1.pick)(world.rng, types_1.DIRS), world.tick);
    world.enemies.push(enemy);
    world.events.push({ type: 'EnemySpawned', enemyId: enemy.id, kind: kind, cell: __assign({}, cell), cause: cause });
    return enemy;
}
function spawnBoss(world, kind, cell, ownerId) {
    if (ownerId === void 0) { ownerId = null; }
    var boss = (0, boss_1.createBoss)(newId(world), kind, cell, ownerId);
    world.bosses.push(boss);
    if (ownerId !== null)
        world.events.push({ type: 'BossSpawnChild', bossId: ownerId, childId: boss.id, kind: kind });
    return boss;
}
function breakSoftBlock(world, cell, chainId) {
    if ((0, grid_1.tileAt)(world.grid, cell.x, cell.z) !== types_1.Tile.Soft)
        return false;
    (0, grid_1.setTile)(world.grid, cell, types_1.Tile.Floor);
    world.events.push({ type: 'SoftBlockDestroyed', cell: __assign({}, cell), chainId: chainId });
    if (world.hidden.exit && (0, grid_1.sameCell)(world.hidden.exit, cell)) {
        world.hidden.exit = null;
        world.exit.cell = __assign({}, cell);
        world.exit.revealed = true;
        world.exit.revealedByChain = chainId;
        world.events.push({ type: 'ExitRevealed', cell: __assign({}, cell) });
    }
    var index = world.hidden.items.findIndex(function (h) { return (0, grid_1.sameCell)(h.cell, cell); });
    var hidden = world.hidden.items[index];
    if (hidden) {
        world.hidden.items.splice(index, 1);
        var item = { id: newId(world), kind: hidden.kind, cell: __assign({}, cell), revealedTick: world.tick, revealedByChain: chainId };
        world.items.push(item);
        world.events.push({ type: 'ItemRevealed', itemId: item.id, kind: item.kind, cell: __assign({}, cell) });
    }
    return true;
}

};
__mods["data/bosses"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GUARD_COLORS = exports.BOSSES = void 0;
exports.BOSSES = {
    arion: {
        kind: 'arion',
        name: 'Arion',
        nameJp: 'アーロン',
        stages: ['1-8', '3-8'],
        ownerKind: null,
        behavior: 'Rắn có cánh 6 đốt. Mỗi đốt 2 đòn, đổi màu xanh → vàng → đỏ; một đốt đã đổi màu chỉ nhận đòn tiếp khi mọi đốt khác cùng màu. Đuổi chậm, xen kẽ đuổi nhanh khi nổi giận; chỉ tấn công bằng va chạm.',
    },
    bubbles: {
        kind: 'bubbles',
        name: 'Bubbles',
        nameJp: 'バブルズ',
        stages: ['2-8', '5-8'],
        ownerKind: null,
        behavior: 'Đi lang thang và thả mây hồng chậm rãi đuổi người chơi. Sau một lúc mây xếp vòng quanh boss và boss đuổi người chơi. Mây chết thì boss đẻ thêm; boss chết thì mọi mây chết theo.',
    },
    'bubbles-cloud': {
        kind: 'bubbles-cloud',
        name: 'Bubbles Cloud',
        nameJp: '',
        stages: ['2-8', '5-8'],
        ownerKind: 'bubbles',
        behavior: 'Mây hồng 1 HP, chậm rãi đuổi người chơi; chết theo Bubbles.',
    },
    warpman: {
        kind: 'warpman',
        name: 'Warp Man',
        nameJp: 'ワープマン',
        stages: ['4-8', '6-8'],
        ownerKind: null,
        behavior: 'Ma một mắt hình giọt nhầy. Đi lang thang và định kỳ dịch chuyển tức thời. Đổi màu xanh lá → vàng → đỏ sau mỗi đòn. Mỗi con kèm 4 Warp Children.',
    },
    'warp-child': {
        kind: 'warp-child',
        name: 'Warp Child',
        nameJp: '',
        stages: ['4-8', '6-8'],
        ownerKind: 'warpman',
        behavior: 'Nhanh hơn Warp Man, cũng biết dịch chuyển, tự hủy khi boss chết.',
    },
    spidfire: {
        kind: 'spidfire',
        name: 'Spidfire',
        nameJp: 'スピッドファイヤー',
        stages: ['7-8'],
        ownerKind: null,
        behavior: 'Đi lang thang, định kỳ dựng lá chắn chống nổ. Khi có lá chắn có thể đứng lại phun lửa xanh 4 hướng dài tới 4 ô; lửa bị tường và khối chặn, giết người chơi và kích nổ bom. Đổi màu vàng → đỏ sau mỗi đòn.',
    },
    'black-bomber': {
        kind: 'black-bomber',
        name: 'Dark Knight',
        nameJp: 'ブラックボンバーマン',
        stages: ['8-8'],
        ownerKind: null,
        behavior: 'Pha 1: lá chắn không xuyên thủng, bất tử khi 4 Bomber còn sống. Pha 2: đi lang thang và thả bom thành hàng, lá chắn bật tắt định kỳ, thỉnh thoảng dịch chuyển rồi phun lửa xanh lá 4 hướng dài 4 ô.',
    },
    'bomber-guard': {
        kind: 'bomber-guard',
        name: 'Guard Knight',
        nameJp: '',
        stages: ['8-8'],
        ownerKind: 'black-bomber',
        behavior: 'Yellow, Red, Blue, Green Bomber. Đi lang thang, định kỳ hóa cầu lửa: bắn 4 hướng, đuổi người chơi khi ở gần, kích nổ bom khi chạm. 2 đòn ở dạng thường.',
    },
};
exports.GUARD_COLORS = ['yellow', 'red', 'blue', 'green'];

};
__mods["data/enemies"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ENEMY_KINDS = exports.ENEMIES = void 0;
var gameConfig_1 = require("../config/gameConfig");
var def = function (kind, name, aliases, rounds, group, passesSoft, behavior) { return ({ kind: kind, name: name, aliases: aliases, rounds: rounds, group: group, passesSoft: passesSoft, behavior: behavior }); };
var EKUTOPU_GROUP = gameConfig_1.gameConfig.enemies.ekutopuGroup.value;
exports.ENEMIES = {
    ballom: def('ballom', 'Ballom', ['Barom', 'Balloom'], '1, 8, Battle', 'bouncer', false, 'chỉ đổi hướng khi đụng khối'),
    ekutopu: def('ekutopu', 'Ekutopu', [], '1', EKUTOPU_GROUP, false, 'Shrine: "erratic"; Wiki: giống Ballom, đổi nét mặt'),
    boyon: def('boyon', 'Boyon', [], 'mọi Round', 'wanderer', false, 'đổi hướng ngẫu nhiên; hay sinh ra khi bom trúng cửa/item'),
    pass: def('pass', 'Pass', ['Parce', 'Tiglon'], 'mọi Round', 'chaser', false, 'đuổi người chơi, thường né bom'),
    pomori: def('pomori', 'Pomori', ['Pat', 'Batatak'], 'mọi Round', 'ghost-wanderer', true, 'đi lang thang'),
    telpio: def('telpio', 'Telpio', ['Terupyo', 'Kurin'], 'mọi Round', 'ghost-wanderer', true, 'đổi hướng nhiều hơn Pomori; hộ tống boss'),
    gacha: def('gacha', 'Gacha', ['Hanka'], '2', 'wanderer', false, '"speed 2" (không rõ thang đo)'),
    onil: def('onil', 'Onil', ['Oneal'], '2, 8', 'wanderer', false, 'đôi khi rẽ hoặc quay đầu'),
    uotan: def('uotan', 'Uotan', [], '3', 'wanderer', false, ''),
    boma: def('boma', 'Boma', [], '3', 'bouncer', false, 'cá; "behaves like Ballom"'),
    minvo: def('minvo', 'Minvo', [], '4', 'bouncer', false, 'mặt cười vàng nảy'),
    bafa: def('bafa', 'Bafa', ['Buffer'], '4', 'wanderer', false, 'đổi hướng khi đụng tường'),
    flapper: def('flapper', 'Flapper', [], '5', 'bouncer', false, ''),
    shashakin: def('shashakin', 'Shashakin', ['Peggi', 'Pengy'], '5', 'wanderer', false, 'chim cánh cụt/thú mỏ vịt'),
    nagacham: def('nagacham', 'Nagacham', ['BakeBake'], '6', 'bouncer', false, 'quay đầu khi đụng tường hoặc bom'),
    korisuke: def('korisuke', 'Korisuke', ['Tio'], '6', 'wanderer', false, 'chậm'),
    maron: def('maron', 'Maron', ['Buroru'], '7', 'bouncer', false, 'rẽ/quay đầu ngẫu nhiên khi đụng tường hoặc bom'),
    ojin: def('ojin', 'Ojin', [], '7', 'bouncer', false, 'giống Boyon màu vàng'),
    pontan: def('pontan', 'Pontan', [], 'time-out; 8-2 → 8-7', 'ghost-chaser', true, 'đuổi ở tốc độ tối đa'),
    kondoria: def('kondoria', 'Kondoria', ['Doria'], 'chỉ Battle', 'ghost-wanderer', true, ''),
};
exports.ENEMY_KINDS = Object.keys(exports.ENEMIES);

};
__mods["data/items"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BONUSES = exports.ITEMS = void 0;
exports.ITEMS = {
    'bomb-up': { kind: 'bomb-up', name: 'Bomb Up', nameJp: '爆弾数アップ', icon: 'bom đen', effect: '+1 bom đặt cùng lúc', story: true, battle: true },
    'fire-up': { kind: 'fire-up', name: 'Fire Up', nameJp: '火力アップ', icon: 'ngọn lửa vàng cười', effect: '+1 ô bán kính nổ', story: true, battle: true },
    speed: { kind: 'speed', name: 'Speed Shoes', nameJp: '快速シューズ', icon: 'giày trượt xanh', effect: 'đi nhanh hơn một chút', story: true, battle: false },
    remote: { kind: 'remote', name: 'Detonation Switch', nameJp: '爆破スイッチ', icon: 'bom trên trái tim hồng', effect: 'kích nổ bằng nút phụ', story: true, battle: false },
    'bomb-pass': { kind: 'bomb-pass', name: 'Bomb Pass', nameJp: '爆弾通過', icon: 'bom có vệt tốc độ', effect: 'đi xuyên qua bom', story: true, battle: false },
    'wall-pass': { kind: 'wall-pass', name: 'Wall Pass', nameJp: '壁通過', icon: 'khối gạch có vệt tốc độ', effect: 'đi xuyên soft block (không xuyên cột cứng)', story: true, battle: false },
    'fire-suit': { kind: 'fire-suit', name: 'Fire Suit', nameJp: 'ファイアースーツ', icon: 'áo sọc cam vàng', effect: 'miễn nhiễm lửa, không miễn nhiễm quái', story: true, battle: false },
    '1up': { kind: '1up', name: '1UP', nameJp: '1UP', icon: 'mũ giáp hiệp sĩ', effect: '+1 mạng', story: true, battle: false },
    skull: { kind: 'skull', name: 'Skull', nameJp: 'ドクロ', icon: 'đầu lâu', effect: 'một trong 5 lời nguyền ngẫu nhiên, 30 s, lây khi chạm', story: false, battle: true },
};
exports.BONUSES = {
    rocket: { kind: 'rocket', name: 'Rocket', original: 'PC Engine Shuttle', condition: 'phá hết soft block mà không giết quái nào' },
    gem: { kind: 'gem', name: 'Gem', original: 'PC Engine CoreGrafx', condition: 'đứng yên từ đầu stage tới khi đồng hồ chỉ 3:00' },
    crown: { kind: 'crown', name: 'Crown', original: 'PC Engine SuperGrafx', condition: 'giết hết quái mà không phá soft block nào' },
    mitsumori: { kind: 'mitsumori', name: 'Old Wizard', original: 'Dr. Mitsumori', condition: 'phá hết soft block, khối chứa cửa bị phá cuối cùng' },
    lisa: { kind: 'lisa', name: 'Princess Aria', original: 'Lisa', condition: 'chừa đúng 1 quái, đứng trên cửa tới khi đồng hồ chỉ 3:33' },
    sax: { kind: 'sax', name: 'Saxophone', original: 'Saxophone', condition: 'giết quái cuối cùng của 8-7 mà cả lượt chơi chưa chết lần nào' },
};

};
__mods["data/passwords"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PCE_PASSWORDS = void 0;
exports.PCE_PASSWORDS = {
    '1-1': 'MCHLJQPC', '1-2': 'UBFLIQVV', '1-3': 'RKZQLPHY', '1-4': 'MCZAHPCN',
    '1-5': 'RXRHGEHY', '1-6': 'MCOAHJCP', '1-7': 'MUFEOGTP', '1-8': 'MXKEOWYV',
    '2-1': 'UKBZWGVG', '2-2': 'RBCVPJHK', '2-3': 'UBRZTPVG', '2-4': 'UXNKSBVV',
    '2-5': 'RUHYLLZT', '2-6': 'RXAYLLLH', '2-7': 'MUCEEIVC', '2-8': 'RBBVMSHH',
    '3-1': 'UKZZHWST', '3-2': 'RUNYLOZP', '3-3': 'UWVVIVSG', '3-4': 'RUHAWVPN',
    '3-5': 'UUKVMHRU', '3-6': 'RKECNOLK', '3-7': 'RKECNVLY', '3-8': 'UXNVPGVH',
    '4-1': 'UOCHENZU', '4-2': 'RBCEVIHR', '4-3': 'RKCCNNLE', '4-4': 'UXNVETLV',
    '4-5': 'UWKVQIUT', '4-6': 'MAFCIPET', '4-7': 'MXRCMLCY', '4-8': 'RCLEMVNU',
    '5-1': 'UWYVLHHG', '5-2': 'UWOVLHHK', '5-3': 'RUNNLJEL', '5-4': 'MBANWJTK',
    '5-5': 'UCZHLGTA', '5-6': 'MACCWJAT', '5-7': 'UBHHLWAT', '5-8': 'UUKVHOTZ',
    '6-1': 'ROBCLBEV', '6-2': 'MBYAILVH', '6-3': 'MWCEIGCK', '6-4': 'UKEZEQHK',
    '6-5': 'MOAAMWYC', '6-6': 'RXLYNBVR', '6-7': 'UWBKBLAT', '6-8': 'MXEEMPTS',
    '7-1': 'MXEETJCY', '7-2': 'UBYZOMAK', '7-3': 'RORBGIEL', '7-4': 'RAZYJNEU',
    '7-5': 'MUEEVVYP', '7-6': 'MONAVVAP', '7-7': 'UOYZJQTU', '7-8': 'MUEEVJAE',
    '8-1': 'MWGEGOHH', '8-2': 'RUGZGHNN', '8-3': 'RAGOJVEC', '8-4': 'RXZZGHKK',
    '8-5': 'MKFAPTRK', '8-6': 'RXLOLWVK', '8-7': 'ROWFLHEC', '8-8': 'UKEOSOKH',
};

};
__mods["data/stages"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STAGES = void 0;
exports.getStage = getStage;
exports.isStageId = isStageId;
exports.isBossStage = isBossStage;
var gameConfig_1 = require("../config/gameConfig");
var SCROLL = { '1': 'single', N: 'horizontal', D: 'vertical' };
function roster(r) {
    return Object.entries(r).map(function (_a) {
        var _b = __read(_a, 2), kind = _b[0], count = _b[1];
        return ({ kind: kind, count: count });
    });
}
function idParts(id) {
    var _a = __read(id.split('-').map(Number), 2), round = _a[0], stage = _a[1];
    return { round: round, stage: stage };
}
function stage(id, scroll, enemies, item, note) {
    return __assign(__assign(__assign({ id: id }, idParts(id)), { scroll: SCROLL[scroll], enemies: roster(enemies), item: item, bosses: [] }), (note ? { note: note } : {}));
}
function bossStage(id, scroll, bosses, escorts, note) {
    return __assign(__assign(__assign({ id: id }, idParts(id)), { scroll: SCROLL[scroll], enemies: roster(escorts), item: null, bosses: bosses }), (note ? { note: note } : {}));
}
var NOTE = {
    a: '(a) Shrine ghi Ballom×2, Ekutopu×2, Boyon×2 (6 con).',
    b: '(b) Wiki ghi "in some versions" Telpio thay chỗ Pomori, nhưng không nói phiên bản nào.',
    c: '(c) Shrine ghi Boyon×2 (6 con).',
    d: '(d) Chữ của Shrine ghi Gacha×5, còn hình icon chỉ có 4.',
    e: '(e) Chữ và hình sprite của Shrine mâu thuẫn với nhau.',
    f: '(f) Shrine ghi Boyon×2–3, Pass×3, Flapper×2, Shashakin; danh sách của Wiki trùng hệt 5-4, có thể là lỗi chép.',
    g: '(g) Shrine ghi ×2.',
    h: '(h) Chữ của Shrine thiếu Onil.',
    i: '(i) Shrine ghi Boyon×2.',
    j: '(j) Shrine ghi Pontan×2 (14 con).',
};
exports.STAGES = [
    stage('1-1', '1', { ballom: 3 }, 'fire-up'),
    stage('1-2', '1', { ballom: 2, ekutopu: 1 }, 'bomb-up'),
    stage('1-3', '1', { ballom: 2, ekutopu: 2 }, 'speed'),
    stage('1-4', '1', { ballom: 2, ekutopu: 2, boyon: 1 }, 'remote'),
    stage('1-5', 'D', { ballom: 2, boyon: 2, ekutopu: 1 }, 'bomb-pass', NOTE.a),
    stage('1-6', 'D', { ballom: 2, ekutopu: 1, boyon: 1, pass: 1 }, '1up'),
    stage('1-7', 'D', { ballom: 2, boyon: 2, pass: 1, pomori: 1 }, 'wall-pass', NOTE.b),
    bossStage('1-8', '1', [{ kind: 'arion', count: 1 }], { telpio: 2 }),
    stage('2-1', '1', { boyon: 1, onil: 2, gacha: 2 }, 'fire-up'),
    stage('2-2', '1', { ballom: 2, boyon: 3, onil: 2 }, 'fire-suit', NOTE.c),
    stage('2-3', 'D', { boyon: 2, pass: 1, gacha: 2 }, 'bomb-up'),
    stage('2-4', 'D', { pass: 1, pomori: 1, onil: 2, gacha: 2 }, 'bomb-pass'),
    stage('2-5', 'N', { boyon: 2, pass: 2, pomori: 1, telpio: 1 }, 'remote'),
    stage('2-6', 'N', { boyon: 2, pass: 2, pomori: 1, onil: 1, telpio: 1 }, '1up'),
    stage('2-7', 'D', { boyon: 1, pass: 2, gacha: 4 }, 'wall-pass', NOTE.d),
    bossStage('2-8', '1', [{ kind: 'bubbles', count: 1 }], { pomori: 1, telpio: 1 }),
    stage('3-1', 'D', { boyon: 2, pass: 2, pomori: 1, uotan: 1, boma: 1 }, 'remote'),
    stage('3-2', 'N', { boyon: 2, pass: 1, pomori: 2, boma: 2 }, 'bomb-up'),
    stage('3-3', 'N', { boyon: 1, pass: 2, uotan: 2, boma: 1 }, 'fire-suit'),
    stage('3-4', 'D', { boyon: 2, pass: 2, uotan: 2, boma: 1 }, 'bomb-pass'),
    stage('3-5', 'N', { boyon: 2, pass: 3, telpio: 1, uotan: 2 }, '1up'),
    stage('3-6', 'N', { boyon: 3, pass: 1, telpio: 1, uotan: 1, boma: 2 }, 'speed'),
    stage('3-7', 'D', { boyon: 1, pass: 2, pomori: 1, uotan: 2, boma: 3 }, 'wall-pass'),
    bossStage('3-8', 'N', [{ kind: 'arion', count: 2 }], { pomori: 1, telpio: 1 }),
    stage('4-1', 'D', { boyon: 2, pass: 2, pomori: 1, minvo: 2 }, 'bomb-up'),
    stage('4-2', 'N', { boyon: 2, pass: 2, minvo: 3, bafa: 1 }, '1up'),
    stage('4-3', 'N', { boyon: 2, pass: 2, pomori: 2, minvo: 1 }, 'bomb-pass'),
    stage('4-4', 'D', { boyon: 2, pass: 5, telpio: 1, minvo: 2, bafa: 1 }, 'remote'),
    stage('4-5', 'D', { boyon: 1, pass: 3, telpio: 3, minvo: 2, bafa: 1 }, 'fire-up'),
    stage('4-6', 'N', { boyon: 1, pass: 3, minvo: 1, bafa: 3 }, 'bomb-pass'),
    stage('4-7', 'N', { pass: 3, bafa: 5 }, 'bomb-up'),
    bossStage('4-8', 'N', [{ kind: 'warpman', count: 1 }], { telpio: 2 }),
    stage('5-1', 'N', { boyon: 1, pass: 2, flapper: 2, shashakin: 3 }, 'wall-pass', NOTE.e),
    stage('5-2', 'N', { boyon: 4, pass: 2, flapper: 2, shashakin: 3 }, 'fire-up'),
    stage('5-3', 'D', { pomori: 1, telpio: 1, flapper: 3, shashakin: 3 }, 'fire-suit'),
    stage('5-4', 'N', { pass: 3, pomori: 2, flapper: 3, shashakin: 1 }, 'bomb-up'),
    stage('5-5', 'N', { boyon: 2, pass: 3, pomori: 1, telpio: 1, shashakin: 3 }, 'remote'),
    stage('5-6', 'D', { pass: 3, pomori: 2, flapper: 3, shashakin: 1 }, 'bomb-pass', NOTE.f),
    stage('5-7', 'N', { boyon: 3, telpio: 2, pomori: 1, shashakin: 3 }, '1up'),
    bossStage('5-8', 'N', [{ kind: 'bubbles', count: gameConfig_1.gameConfig.bosses.bubbles.stage58Count.value }], {}, NOTE.g),
    stage('6-1', 'N', { boyon: 2, pass: 3, nagacham: 3, korisuke: 2 }, 'bomb-up'),
    stage('6-2', 'D', { boyon: 2, pass: 3, pomori: 3, nagacham: 2, korisuke: 3 }, 'bomb-pass'),
    stage('6-3', 'N', { boyon: 1, pass: 3, telpio: 2, nagacham: 3, korisuke: 1 }, 'fire-up'),
    stage('6-4', 'D', { boyon: 3, telpio: 2, pomori: 1, nagacham: 2, korisuke: 2 }, 'bomb-up'),
    stage('6-5', 'D', { boyon: 3, pass: 3, telpio: 2, korisuke: 2 }, 'fire-suit'),
    stage('6-6', 'N', { boyon: 4, pass: 4 }, '1up'),
    stage('6-7', 'D', { boyon: 3, pass: 4, nagacham: 2, korisuke: 1 }, 'remote'),
    bossStage('6-8', 'N', [{ kind: 'warpman', count: 2 }], {}),
    stage('7-1', 'N', { boyon: 3, pass: 3, telpio: 1, maron: 2, ojin: 2 }, 'bomb-up'),
    stage('7-2', 'D', { boyon: 2, pass: 4, pomori: 2, maron: 2, ojin: 2 }, '1up'),
    stage('7-3', 'D', { boyon: 2, pass: 4, pomori: 4, maron: 4, ojin: 2 }, 'bomb-pass'),
    stage('7-4', 'N', { boyon: 3, pass: 2, telpio: 2, ojin: 3 }, 'remote'),
    stage('7-5', 'N', { boyon: 3, pass: 4, telpio: 1, pomori: 2, ojin: 4 }, '1up'),
    stage('7-6', 'N', { boyon: 3, pass: 4, telpio: 2, maron: 2, ojin: 1 }, 'bomb-up'),
    stage('7-7', 'D', { boyon: 5, telpio: 2, maron: 3, ojin: 3 }, 'wall-pass'),
    bossStage('7-8', 'N', [{ kind: 'spidfire', count: 4 }], {}),
    stage('8-1', 'N', { ballom: 2, boyon: 2, pass: 2, pomori: 2, telpio: 2, onil: 3 }, '1up'),
    stage('8-2', 'N', { ballom: 1, boyon: 2, pass: 3, telpio: 2, onil: 3, pontan: 1 }, 'fire-up', NOTE.h),
    stage('8-3', 'D', { ballom: 2, boyon: 3, pass: 4, telpio: 3, onil: 2, pontan: 1 }, 'bomb-pass', NOTE.i),
    stage('8-4', 'N', { boyon: 2, pass: 2, pomori: 2, telpio: 3, onil: 2, pontan: 2 }, 'remote'),
    stage('8-5', 'N', { ballom: 3, boyon: 3, pass: 2, pomori: 1, telpio: 2, onil: 3, pontan: 2 }, 'bomb-up'),
    stage('8-6', 'D', { boyon: 3, pass: 3, pontan: 3 }, '1up'),
    stage('8-7', 'N', { ballom: 3, boyon: 3, pass: 2, telpio: 2, onil: 2, pontan: 3 }, 'bomb-pass', NOTE.j),
    bossStage('8-8', '1', [
        { kind: 'black-bomber', count: 1 },
        { kind: 'bomber-guard', count: gameConfig_1.gameConfig.bosses.black.guards.value },
    ], {}),
];
var BY_ID = new Map(exports.STAGES.map(function (s) { return [s.id, s]; }));
function getStage(id) {
    var def = BY_ID.get(id);
    if (!def)
        throw new Error("Unknown stage ".concat(id));
    return def;
}
function isStageId(value) {
    return BY_ID.has(value);
}
function isBossStage(def) {
    return def.bosses.length > 0;
}

};
__mods["data/story"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SCREEN_TEXT = exports.INTRO_LINES = exports.ROUNDS = exports.CHARACTERS = exports.GAME_SUBTITLE = exports.GAME_TITLE = void 0;
exports.GAME_TITLE = 'BOMB KNIGHT 3D';
exports.GAME_SUBTITLE = 'Rescue Princess Aria from the Dark Knight';
exports.CHARACTERS = {
    hero: 'The Knight',
    villain: 'Dark Knight',
    princess: 'Princess Aria',
    wizard: 'Old Wizard',
    castle: 'Mechanical Castle',
};
exports.ROUNDS = {
    1: { name: 'The Wall', nameJp: '国境の壁', landmark: 'wall' },
    2: { name: 'Rocky Mountains', nameJp: '岩山', landmark: 'mountains' },
    3: { name: 'River', nameJp: '川', landmark: 'river' },
    4: { name: 'Forest', nameJp: '森', landmark: 'forest' },
    5: { name: 'Lava Cave', nameJp: '溶岩洞', landmark: 'cave' },
    6: { name: 'Inside of the Castle, Part I', nameJp: '城内1', landmark: 'castle-gate' },
    7: { name: 'Inside of the Castle, Part II', nameJp: '城内2', landmark: 'castle-floors' },
    8: { name: 'Inside of the Castle (Final Stage)', nameJp: '機械城内', landmark: 'castle-top' },
};
exports.INTRO_LINES = [
    'Long ago, the Old Wizard trained two young knights.',
    'A dark spell turned the second one evil: the Dark Knight.',
    'The Dark Knight carried off Princess Aria, the Wizard\'s dear ward.',
    'On the back of a dragon, he flew from the tower to the Mechanical Castle in the mountains.',
    'The first knight swore to protect the weak and the good.',
    'Now he sets out to rescue Princess Aria.',
];
exports.SCREEN_TEXT = {
    gameStart: 'GAME START',
    battle: 'BATTLE',
    password: 'PASSWORD',
    continue: 'CONTINUE',
    end: 'END',
    gameOver: 'GAME OVER',
    drawGame: 'DRAW GAME',
    champ: 'KNIGHT CHAMP',
    normalMode: 'NORMAL',
    skullMode: 'SKULL',
    stageCard: function (round, stage) { return "STAGE ".concat(round, "-").concat(stage); },
    roundCard: function (round) { return "ROUND ".concat(round); },
};

};
__mods["data/themes"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROUND_THEME = exports.THEMES = void 0;
exports.THEMES = {
    t1: { id: 't1', name: 'Grassland', description: 'đồng cỏ xanh, soft block gạch nâu kiểu cổ điển' },
    t2: { id: 't2', name: 'Rocky Mountains', description: 'núi đá lởm chởm' },
    t3: { id: 't3', name: 'River', description: 'sông lớn, soft block là cây chết' },
    t4: { id: 't4', name: 'Forest', description: 'rừng lớn' },
    t5: { id: 't5', name: 'Lava Cave', description: 'hang đá núi lửa' },
    t6: { id: 't6', name: 'Mechanical Castle', description: 'sàn teal hoa văn kim cương, khối máy, soft block thùng gỗ' },
};
exports.ROUND_THEME = {
    1: 't1',
    2: 't2',
    3: 't3',
    4: 't4',
    5: 't5',
    6: 't6',
    7: 't6',
    8: 't6',
};

};
__mods["config/gameConfig"] = function (require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.gameConfig = void 0;
var confirmed = function (value, source) { return ({ value: value, status: 'xác nhận', source: source }); };
var unclear = function (value, source) { return ({ value: value, status: 'chưa rõ', source: source }); };
var conflict = function (value, source, alternatives) { return ({
    value: value,
    status: 'mâu thuẫn',
    source: source,
    alternatives: alternatives,
}); };
var PROPOSAL = 'đề xuất';
var grid = {
    tileSizeUnits: confirmed(1, 'GDD A: Kích thước ô — 16×16 px, 1 unit'),
    arenaSize: confirmed({ width: 15, height: 13 }, 'GDD A: Arena một màn hình — 15×13 gồm viền; 13×11 ô đi được'),
    pillarRule: confirmed('both-even', 'GDD A: Cột cứng — ô có cả hai tọa độ chẵn; 30 cột'),
    startZone: confirmed([
        { x: 1, z: 1 },
        { x: 2, z: 1 },
        { x: 1, z: 2 },
    ], 'GDD A: Vùng xuất phát story — 3 ô góc trên-trái luôn trống (ảnh chụp)'),
    playerStart: confirmed({ x: 1, z: 1 }, 'GDD A: Vùng xuất phát story — góc trên-trái'),
    softBlocksRandomEachEntry: confirmed(true, 'GDD A: Vị trí soft block — khác nhau giữa các lần chơi'),
    softBlockDensity: unclear(0.3, 'GDD A: Số soft block — khoảng 32 ở 1-1; các stage khác không có số liệu'),
    stageKindCounts: confirmed({ single: 9, vertical: 23, horizontal: 32 }, 'GDD A: Loại stage — 9 một màn hình, 23 cuộn dọc, 32 cuộn ngang (Shrine stages)'),
    scrollSizes: unclear({ horizontal: { width: 31, height: 13 }, vertical: { width: 15, height: 25 } }, 'GDD A: Kích thước stage cuộn — chỉ biết rộng hơn 15 cột (ảnh Time Over)'),
    exitAndItemUnderDistinctSoft: confirmed(true, 'GDD A: Cửa và item — 2 soft block ngẫu nhiên, khác nhau'),
    exitAndItemOutsideStartZone: confirmed(true, 'GDD A: Cửa và item — không đặt trong vùng xuất phát'),
    bossArenaSoftBlocks: confirmed(0, 'GDD A: Boss arena — không có soft block (JA Wikipedia)'),
};
var time = {
    storyClockSeconds: confirmed(240, 'GDD B: Đồng hồ story — 4:00 mỗi stage'),
    timeUpPontanCount: confirmed(12, 'GDD B: Khi đồng hồ về 0 — xóa hết quái, thả 12 Pontan (Shrine, NEC Retro)'),
    timeUpCostsLife: confirmed(false, 'GDD B: Khi đồng hồ về 0 — không mất mạng'),
    clockStopsAtZero: confirmed(true, 'GDD B: Khi đồng hồ về 0 — đồng hồ đứng ở 0:00'),
    pontanSpawnMinDistanceTiles: unclear(5, 'GDD B: Vị trí thả Pontan — NES: ô ngẫu nhiên, không trên bom hay khối'),
    clockAfterDeath: unclear('reset', PROPOSAL),
    bossStageTimeUp: unclear('add-pontan-keep-boss', PROPOSAL),
    timeBonusPerSecond: unclear(0, PROPOSAL),
    lowTimeWarningSeconds: unclear(30, "".concat(PROPOSAL, ": GDD L kh\u00F4ng ghi \u0111\u1ED3ng h\u1ED3 c\u00F3 nh\u00E1y khi s\u1EAFp h\u1EBFt gi\u1EDD; HUD \u0111\u1ED5i m\u00E0u \u1EDF 0:30, null l\u00E0 t\u1EAFt")),
};
var bombs = {
    startBombs: confirmed(1, 'GDD C: Khởi đầu story — 1 bom, lửa 1 (Shrine)'),
    startFire: confirmed(1, 'GDD C: Khởi đầu story — 1 bom, lửa 1 (Shrine)'),
    bombMax: confirmed(10, 'GDD C: Trần bom — 10 (manual JP, NEC Retro)'),
    fireMax: conflict(5, 'GDD C: Trần lửa — 5 (manual JP "最高5レベル")', [
        { value: 15, source: 'GDD C: Trần lửa — 15 (Shrine, NEC Retro)' },
    ]),
    blastShape: confirmed('cross', 'GDD C: Hình nổ — chữ thập 4 hướng (NEC Retro)'),
    chainDelayTicks: confirmed(1, 'GDD C: Nổ dây chuyền — lửa chạm bom thì bom nổ (manual US); nổ ở tick kế tiếp'),
    flameStopsAtFirstSoft: unclear(true, 'GDD C: Lửa gặp khối — điểm dừng chưa rõ; Pierce Bomb ở game sau ngụ ý lửa không xuyên'),
    fuseSeconds: unclear(2.5, 'GDD C: Thời gian fuse — FR Wikipedia 2–3 s'),
    flameSeconds: unclear(0.5, PROPOSAL),
    burningBlock: unclear({ hotSeconds: 0.08, crumbleSeconds: 0.3, rubbleHeight: 0.25 }, "".concat(PROPOSAL, ": GDD \"\u0110\u1ED3 h\u1ECDa t\u1EEBng Round\" \u2014 ch\u01B0a c\u00F3 ngu\u1ED3n t\u1EA3 ho\u1EA1t \u1EA3nh v\u1EE1 kh\u1ED1i; kh\u1ED1i tr\u00FAng l\u1EEDa v\u1EABn ch\u1EB7n \u00F4 su\u1ED1t flameSeconds, n\u00EAn n\u00F3 \u0111\u1EE9ng t\u1EA1i \u00F4: l\u00F3e n\u00F3ng hotSeconds, s\u1EE5p trong crumbleSeconds th\u00E0nh \u0111\u1ED1ng than cao rubbleHeight, r\u1ED3i m\u1EA5t khi l\u1EEDa t\u1EAFt")),
    hiddenBombXray: unclear({ opacity: 0.85, reachTiles: 1 }, "".concat(PROPOSAL, ": ng\u01B0\u1EDDi ch\u01A1i \u0111\u1EB7t bom ngay d\u01B0\u1EDBi ch\u00E2n n\u00EAn th\u00E2n hi\u1EC7p s\u0129 che qu\u1EA3 bom; khi c\u00F3 ng\u01B0\u1EDDi ch\u01A1i c\u00E1ch \u00F4 bom d\u01B0\u1EDBi reachTiles \u00F4, ph\u1EA7n bom b\u1ECB che hi\u1EC7n xuy\u00EAn qua v\u1EDBi \u0111\u1ED9 \u0111\u1EADm opacity, \u0111\u1EC3 ng\u01B0\u1EDDi ch\u01A1i th\u1EA5y qu\u1EA3 bom ngay khung h\u00ECnh n\u00F3 r\u01A1i xu\u1ED1ng")),
    fuseSwell: unclear({ seconds: 0.5, scale: 0.2 }, "".concat(PROPOSAL, ": trong seconds cu\u1ED1i c\u1EE7a fuse, qu\u1EA3 bom ph\u1ED3ng d\u1EA7n th\u00EAm t\u1EDBi scale (nhanh d\u1EA7n v\u1EC1 cu\u1ED1i), \u0111\u1EC3 ng\u01B0\u1EDDi ch\u01A1i bi\u1EBFt s\u1EAFp n\u1ED5; bom \u0111i\u1EC1u khi\u1EC3n t\u1EEB xa kh\u00F4ng c\u00F3 fuse n\u00EAn kh\u00F4ng ph\u1ED3ng")),
    walkOffFreshBomb: unclear(true, PROPOSAL),
    placeInSoftBlock: unclear(false, 'GDD C: Đặt bom khi đứng trong khối mềm (Wall Pass) — manual / Shrine PCE không ghi; series chỉ đặt bom trên nền trống. Bomb Knight 30/10/2026: cho đặt thì quả bom nằm lẫn trong gạch, nổ xong gạch vẫn nguyên, nhìn như lỗi'),
    bombsBlockEnemies: confirmed(true, 'GDD C: Bom chặn quái — "Most enemies cannot pass through bombs" (manual US)'),
    kickThrowPunch: confirmed(false, 'GDD C: Kick, throw, punch — không tồn tại (manual JP: 8 loại item)'),
    detonatorDisablesFuse: unclear(true, 'GDD C: Detonation Switch — "kích nổ lúc nào tùy thích"; hành vi chi tiết chưa rõ'),
    detonateOrder: unclear('oldest', PROPOSAL),
    revealBlastOnlyReveals: unclear(true, 'GDD C: Bom trúng item đã lộ — quy ước series, chưa xác nhận cho PCE'),
    itemBlastSpawnsWave: conflict(false, 'Người dùng 2026-10-21 (chơi bản gốc PC Engine): bom trúng item đã lộ chỉ phá item, không sinh quái; cửa vẫn sinh 8', [{ value: true, source: 'GDD C: Bom trúng item đã lộ — item mất, sinh 8 quái (Shrine, NEC Retro)' }]),
    penaltySpawnCount: confirmed(8, 'GDD C: Bom trúng cửa đã lộ — sinh 8 quái (Shrine, NEC Retro); item: xem itemBlastSpawnsWave'),
    exitWavePerHit: unclear(true, 'GDD C: Bom trúng cửa đã lộ — chưa rõ nhiều lần trúng có sinh thêm không'),
    penaltyEnemyPool: unclear(['boyon', 'pass', 'pomori', 'telpio'], 'GDD C: Loại quái bị sinh ra — Wiki: Boyon, Pass, Pomori, Telpio'),
    penaltySpawnAfterFlame: unclear(true, PROPOSAL),
    penaltySpawnInvulnSeconds: unclear(1, PROPOSAL),
};
var movement = {
    directions: confirmed(4, 'GDD D: Hướng đi — 4 hướng trên lưới (manual US)'),
    baseTilesPerSecond: unclear(3.75, PROPOSAL),
    speedUpTilesPerSecond: unclear(5, 'GDD D: Speed Shoes — một nấc, "slightly" (Shrine)'),
    speedUpSteps: confirmed(1, 'GDD D: Speed Shoes — một nấc (Shrine)'),
    skullSlowMultiplier: confirmed(0.5, 'GDD D: Skull — chậm 1/2 (manual US)'),
    skullFastMultiplier: confirmed(3, 'GDD D: Skull — nhanh ×3 (manual US)'),
    maxSubstepTiles: unclear(0.25, 'GDD D: Skull — chia nhỏ bước mô phỏng để không xuyên tường ở ×3'),
    cornerAssistTiles: unclear(0.35, PROPOSAL),
    enemyContactDistance: unclear(0.6, 'GDD D: Chạm quái — chết ngay (manual US); khoảng cách là đề xuất'),
    flameDeathRule: unclear('center-cell', 'GDD D: Chạm lửa — chết (manual US); quy tắc ô là đề xuất'),
    respawnInvulnSeconds: unclear(0, PROPOSAL),
    wallPassDiesInBrokenBlock: unclear(true, PROPOSAL),
    characterHeightTiles: confirmed(1.25, 'GDD D: Kích thước nhân vật — sprite cao ~20 px trên ô 16 px (đo ảnh)'),
    heroDeathLook: unclear({ flashSeconds: 0.05 }, "".concat(PROPOSAL, ": GDD \"\u0110\u1ED3 h\u1ECDa t\u1EEBng Round\" \u2014 ch\u01B0a c\u00F3 ngu\u1ED3n t\u1EA3 ho\u1EA1t \u1EA3nh ch\u1EBFt; ng\u01B0\u1EDDi ch\u01A1i tr\u00FAng l\u1EEDa l\u00F3e tr\u1EAFng flashSeconds (c\u1EA3 l\u00F5i tr\u1EAFng c\u1EE7a c\u00FA n\u1ED5), r\u1ED3i ng\u00E3 trong m\u00E0u c\u1EE7a m\u00ECnh \u0111\u1EC3 ng\u01B0\u1EDDi ch\u01A1i th\u1EA5y hi\u1EC7p s\u0129 tr\u00FAng \u0111\u00F2n")),
};
var STORY_ITEMS = [
    'bomb-up',
    'fire-up',
    'speed',
    'remote',
    'bomb-pass',
    'wall-pass',
    'fire-suit',
    '1up',
];
var items = {
    storyItemKinds: confirmed(STORY_ITEMS, 'GDD E: Số loại item story — 8 (manual JP)'),
    itemsPerStage: confirmed(1, 'GDD E: Item mỗi stage — 1, theo bảng 64 stage; boss stage không có'),
    hiddenItemBlinks: confirmed(true, 'GDD E: Khối giấu item nháy — khi đã hết quái mà item chưa lộ (manual JP)'),
    exitBlockBlinks: confirmed(false, 'GDD E: Khối giấu item nháy — khối giấu cửa không nháy (manual JP)'),
    fireSuitSeconds: conflict(60, 'GDD E: Thời lượng Fire Suit — 60 s (Shrine, NEC Retro; track 1:02)', [
        { value: 30, source: 'GDD E: Thời lượng Fire Suit — 30 s (manual JP)' },
    ]),
    fireSuitProtects: confirmed('flames-only', 'GDD E: Fire Suit — chỉ chống lửa (Wiki Vest)'),
    carryOnDeath: conflict(['bomb-up', 'fire-up'], 'GDD E: Item còn lại khi chết — fan: giữ Bomb Up và Fire Up (Shrine, NEC Retro)', [{ value: [], source: 'GDD E: Item còn lại khi chết — manual JP/US: mất hết' }]),
    wallPassScope: confirmed('soft-only', 'GDD E: Wall Pass — chỉ xuyên soft block'),
    pickupReaction: unclear({ seconds: 0.3, stretch: 0.16, hop: 0.12, glow: 0.35 }, "".concat(PROPOSAL, ": ng\u01B0\u1EDDi ch\u01A1i nh\u1EB7t item th\u00EC hi\u1EC7p s\u0129 v\u01B0\u01A1n cao stretch, n\u1EA3y l\u00EAn hop \u00F4 v\u00E0 s\u00E1ng m\u00E0u item glow trong seconds; glow nh\u1ECF \u0111\u1EC3 v\u1EABn th\u1EA5y m\u00E0u hi\u1EC7p s\u0129 (0.8 ph\u1EE7 k\u00EDn hi\u1EC7p s\u0129 nh\u01B0 l\u1ED7i l\u00F3e tr\u1EAFng \u1EDF ticket 54); ch\u1EC9 l\u00E0 h\u00ECnh, kh\u00F4ng d\u1EEBng sim n\u00EAn kh\u00F4ng l\u00E0m ch\u1EADm \u0111i\u1EC1u khi\u1EC3n; gi\u1EA3m chuy\u1EC3n \u0111\u1ED9ng th\u00EC ch\u1EC9 s\u00E1ng nh\u1EB9")),
};
var ENEMY_POINTS = {
    ballom: 100,
    gacha: 100,
    boma: 100,
    minvo: 100,
    flapper: 100,
    nagacham: 100,
    maron: 100,
    pontan: 200,
    kondoria: 200,
    ekutopu: 400,
    onil: 400,
    uotan: 400,
    bafa: 400,
    shashakin: 400,
    korisuke: 400,
    ojin: 400,
    pomori: 800,
    boyon: 1000,
    telpio: 1000,
    pass: 2000,
};
var BOSS_POINTS = {
    arion: 20000,
    bubbles: 20000,
    'bubbles-cloud': 100,
    warpman: 30000,
    'warp-child': 1000,
    spidfire: 30000,
    'black-bomber': 50000,
    'bomber-guard': 1000,
};
var BONUS_POINTS = {
    rocket: 18800,
    gem: 24800,
    crown: 39800,
    mitsumori: 111110,
    lisa: 123450,
    sax: 10000000,
};
var scoring = {
    enemyPoints: confirmed(ENEMY_POINTS, 'GDD F: Quái thường — bảng điểm (manual JP, manual US, Shrine)'),
    bossPoints: confirmed(BOSS_POINTS, 'GDD F: Boss — Arion/Bubbles 20.000, Warp Man/Spidfire 30.000, Black 50.000'),
    itemPoints: confirmed(1000, 'GDD F: Item — 1.000 (Shrine, NEC Retro)'),
    multiKill: unclear({ base: 2, maxMultiplier: 8 }, 'GDD F: Giết nhiều quái một lần nổ — có thưởng (JA Wikipedia); công thức ×2^(k−1) trần ×8 là đề xuất'),
    softBlockPoints: unclear(0, PROPOSAL),
    extraLifeEveryPoints: unclear(null, PROPOSAL),
    hiScoreStorage: confirmed('localStorage', 'GDD F: Hi-score — bản gốc không lưu; localStorage là tùy chọn, intent chọn localStorage'),
    bonusPoints: confirmed(BONUS_POINTS, 'GDD: Sáu bonus ẩn — bảng điểm (Wiki Bonus Item, Shrine)'),
    bonusSpawnCell: confirmed('random-free', 'GDD: Sáu bonus ẩn — hiện ở một chỗ ngẫu nhiên (Shrine)'),
    rocketCondition: confirmed('all-soft-no-kills', 'GDD: PC Engine Shuttle — phá hết soft block mà không giết quái nào'),
    crownCondition: confirmed('all-kills-no-soft', 'GDD: PC Engine SuperGrafx — giết hết quái mà không phá soft block nào'),
    mitsumoriCondition: confirmed('all-soft-exit-last', 'GDD: Dr. Mitsumori — phá hết soft block, khối chứa cửa bị phá cuối cùng'),
    gemCondition: conflict({ standStillUntilClockSeconds: 180 }, 'GDD F: CoreGrafx — Wiki: đứng yên từ đầu stage tới khi đồng hồ chỉ 3:00', [{ value: { standStillUntilClockSeconds: 60 }, source: 'GDD F: CoreGrafx — Shrine: "don\'t move for 3 minutes"' }]),
    lisaCondition: conflict({ enemiesLeft: 1, standOnExitUntilClockSeconds: 213 }, 'GDD F: Lisa — Shrine: chừa đúng 1 quái, đứng trên cửa tới 3:33', [{ value: { enemiesLeft: 0, standOnExitUntilClockSeconds: 213 }, source: 'GDD F: Lisa — Wiki: làm lộ cửa, đứng trên cửa tới 3:33' }]),
    saxCondition: unclear({ stage: '8-7', noDeathsThisRun: true }, 'GDD: Saxophone — giết quái cuối của 8-7 mà cả lượt chưa chết; chưa ai kiểm chứng'),
};
var campaign = {
    rounds: confirmed(8, 'GDD: Tám Round — 8 Round × 8 Stage = 64 màn'),
    stagesPerRound: confirmed(8, 'GDD: Tám Round — stage thứ 8 luôn là trận boss'),
    lives: confirmed(3, 'GDD G: Mạng — 3 (manual US, manual JP)'),
    hudShowsReserveLives: confirmed(true, 'GDD G: Mạng — HUD hiện 2 mạng dự trữ ở 1-1'),
    continues: confirmed(3, 'GDD G: Continue — 3 lần (manual US)'),
    continueAtCurrentStage: confirmed(true, 'GDD G: Continue — chơi tiếp ngay tại stage đang chơi (manual US)'),
    afterDeath: unclear('restart-stage-fresh', PROPOSAL),
    passwordLength: confirmed(8, 'GDD G: Định dạng password — 8 chữ cái (suy từ 3 danh sách)'),
    passwordAlphabet: confirmed('ABCEFGHIJKLMNOPQRSTUVWXYZ', 'GDD G: Định dạng password — bảng 25 chữ, bỏ D'),
    passwordFirstLetters: confirmed('MRU', 'GDD G: Định dạng password — chữ đầu thuộc {M, R, U}'),
    passwordFields: unclear(['round', 'stage', 'bombs', 'fire', 'checksum'], 'GDD G: Nội dung password — nhiều mã cho cùng một stage; thuật toán chưa giải mã'),
    pceCodeLoadout: unclear({ bombs: 1, fire: 1 }, PROPOSAL),
    roundMusic: unclear({ 1: 'stage-1', 2: 'stage-2', 3: 'stage-1', 4: 'stage-2', 5: 'stage-1', 6: 'stage-2', 7: 'stage-3', 8: 'stage-3' }, "GDD d\u00F2ng 346: \"BGM1 d\u00F9ng cho Round 1, 3 v\u00E0 5\" \u2014 stage-1 l\u00E0 BGM1; GDD kh\u00F4ng ghi nh\u1EA1c Round 2, 4, 6, 7, 8: stage-2 cho Round 2, 4, 6 v\u00E0 stage-3 cho Round 7, 8 l\u00E0 ".concat(PROPOSAL)),
    saveSlots: confirmed(0, 'GDD G: Lưu game — PCE 3 slot, Amiga không có; intent: ngoài phạm vi'),
};
var t = function (tilesPerSecond, turnChance, reverseChance, chaseChance, reverseWhenBlocked) {
    if (reverseChance === void 0) { reverseChance = 0; }
    if (chaseChance === void 0) { chaseChance = 0; }
    if (reverseWhenBlocked === void 0) { reverseWhenBlocked = 'never'; }
    return ({
        tilesPerSecond: tilesPerSecond,
        turnChance: turnChance,
        reverseChance: reverseChance,
        chaseChance: chaseChance,
        reverseWhenBlocked: reverseWhenBlocked,
    });
};
var ENEMY_SPEED = { slow: 1.9, normal: 2.4, fast: 3.0 };
var SPEED_CLASS_NAME = { slow: 'chậm', normal: 'thường', fast: 'nhanh' };
var speed = function (cls, gddColumn) {
    return "t\u1ED1c \u0111\u1ED9 l\u1EDBp ".concat(SPEED_CLASS_NAME[cls], " ").concat(String(ENEMY_SPEED[cls]).replace('.', ','), " \u00F4/s \u2014 ng\u01B0\u1EDDi d\u00F9ng 2026-10-21 (b\u1EA3n g\u1ED1c: qu\u00E1i \u0111\u1EA7u game \u0111i ch\u1EADm, d\u1EC5 ch\u1EB7n b\u1EB1ng bom; m\u1ECDi l\u1EDBp d\u01B0\u1EDBi 3,75 \u00F4/s c\u1EE7a ng\u01B0\u1EDDi ch\u01A1i); GDD c\u1ED9t \"T\u1ED1c \u0111\u1ED9 t\u01B0\u01A1ng \u0111\u1ED1i\": ").concat(gddColumn);
};
var enemies = {
    tuning: {
        ballom: unclear(t(ENEMY_SPEED.slow, 0), "GDD H: Bouncer \u2014 \u0111i th\u1EB3ng; \u0111\u1ED5i h\u01B0\u1EDBng khi b\u1ECB ch\u1EB7n (JA Wikipedia); b\u1ECB ch\u1EB7n: r\u1EBD, ch\u1EC9 quay \u0111\u1EA7u \u1EDF ng\u00F5 c\u1EE5t (GDD d\u00F2ng 491); ".concat(speed('slow', 'chưa rõ'))),
        boma: unclear(t(ENEMY_SPEED.slow, 0), "GDD H: Bouncer \u2014 \"behaves like Ballom\"; b\u1ECB ch\u1EB7n: r\u1EBD, ch\u1EC9 quay \u0111\u1EA7u \u1EDF ng\u00F5 c\u1EE5t (GDD d\u00F2ng 491); ".concat(speed('slow', 'chưa rõ'))),
        minvo: unclear(t(ENEMY_SPEED.slow, 0), "GDD H: Bouncer; b\u1ECB ch\u1EB7n: r\u1EBD, ch\u1EC9 quay \u0111\u1EA7u \u1EDF ng\u00F5 c\u1EE5t (GDD d\u00F2ng 491); ".concat(speed('slow', 'chưa rõ'))),
        flapper: unclear(t(ENEMY_SPEED.slow, 0), "GDD H: Bouncer; b\u1ECB ch\u1EB7n: r\u1EBD, ch\u1EC9 quay \u0111\u1EA7u \u1EDF ng\u00F5 c\u1EE5t (GDD d\u00F2ng 491); ".concat(speed('slow', 'chưa rõ'))),
        nagacham: unclear(t(ENEMY_SPEED.normal, 0, 0, 0, 'always'), "GDD H: Bouncer \u2014 quay \u0111\u1EA7u khi \u0111\u1EE5ng t\u01B0\u1EDDng ho\u1EB7c bom (Wiki BakeBake; GDD d\u00F2ng 257); ".concat(speed('normal', 'bình thường'))),
        maron: unclear(t(ENEMY_SPEED.normal, 0, 0, 0, 'random'), "GDD H: Bouncer \u2014 r\u1EBD/quay \u0111\u1EA7u ng\u1EABu nhi\u00EAn khi \u0111\u1EE5ng t\u01B0\u1EDDng ho\u1EB7c bom (Wiki Buroru; GDD d\u00F2ng 259); ".concat(speed('normal', 'bình thường'))),
        ojin: unclear(t(ENEMY_SPEED.normal, 0), "GDD H: Bouncer; b\u1ECB ch\u1EB7n: r\u1EBD, ch\u1EC9 quay \u0111\u1EA7u \u1EDF ng\u00F5 c\u1EE5t (GDD d\u00F2ng 491); ".concat(speed('normal', 'chưa rõ; "giống Boyon"'))),
        boyon: unclear(t(ENEMY_SPEED.normal, 0.2), "GDD H: Wanderer \u2014 \u0111\u1ED5i h\u01B0\u1EDBng ng\u1EABu nhi\u00EAn (Wiki Boyon); b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (GDD d\u00F2ng 492); ".concat(speed('normal', 'bình thường'))),
        gacha: unclear(t(ENEMY_SPEED.normal, 0.2), "GDD H: Wanderer; b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (GDD d\u00F2ng 492); ".concat(speed('normal', '"speed 2" (không rõ thang đo)'))),
        uotan: unclear(t(ENEMY_SPEED.normal, 0.2), "GDD H: Wanderer; b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (GDD d\u00F2ng 492); ".concat(speed('normal', 'chưa rõ'))),
        bafa: unclear(t(ENEMY_SPEED.normal, 0.2), "GDD H: Wanderer \u2014 \u0111\u1ED5i h\u01B0\u1EDBng khi \u0111\u1EE5ng t\u01B0\u1EDDng (Wiki Buffer); b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (GDD d\u00F2ng 492); ".concat(speed('normal', 'chưa rõ'))),
        shashakin: unclear(t(ENEMY_SPEED.normal, 0.2), "GDD H: Wanderer; b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (GDD d\u00F2ng 492); ".concat(speed('normal', 'chưa rõ'))),
        korisuke: unclear(t(ENEMY_SPEED.slow, 0.35), "GDD H: Wanderer ch\u1EADm (Shrine); b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (\u0111\u1EC1 xu\u1EA5t, theo GDD d\u00F2ng 492); ".concat(speed('slow', 'chậm'))),
        ekutopu: conflict(t(ENEMY_SPEED.slow, 0.35), "GDD H: Ekutopu \u2014 Shrine: \"erratic\" \u2192 Wanderer ch\u1EADm; b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (\u0111\u1EC1 xu\u1EA5t, theo GDD d\u00F2ng 492); ".concat(speed('slow', 'chậm')), [
            { value: t(ENEMY_SPEED.slow, 0), source: "GDD H: Ekutopu \u2014 Wiki: gi\u1ED1ng Ballom \u2192 Bouncer; b\u1ECB ch\u1EB7n: r\u1EBD, ch\u1EC9 quay \u0111\u1EA7u \u1EDF ng\u00F5 c\u1EE5t (GDD d\u00F2ng 491); ".concat(speed('slow', 'chậm')) },
        ]),
        onil: unclear(t(ENEMY_SPEED.fast, 0.3, 0.1), "GDD H: Wanderer nhanh \u2014 \u0111\u00F4i khi r\u1EBD ho\u1EB7c quay \u0111\u1EA7u (Wiki Onil); b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (\u0111\u1EC1 xu\u1EA5t, theo GDD d\u00F2ng 492); ".concat(speed('fast', 'nhanh'))),
        pomori: unclear(t(ENEMY_SPEED.slow, 0.2), "GDD H: Ghost wanderer \u2014 xuy\u00EAn soft block, \u0111i lang thang; b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (\u0111\u1EC1 xu\u1EA5t, theo GDD d\u00F2ng 492); ".concat(speed('slow', 'chưa rõ'))),
        telpio: unclear(t(ENEMY_SPEED.fast, 0.4), "GDD H: Ghost wanderer \u2014 \u0111\u1ED5i h\u01B0\u1EDBng nhi\u1EC1u h\u01A1n Pomori (Wiki Telpio); b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (\u0111\u1EC1 xu\u1EA5t, theo GDD d\u00F2ng 492); ".concat(speed('fast', 'nhanh hơn Boyon'))),
        kondoria: unclear(t(ENEMY_SPEED.slow, 0.2), "GDD H: Ghost wanderer \u2014 ch\u1EC9 Battle (Wiki Doria); b\u1ECB ch\u1EB7n: nh\u01B0 Bouncer (\u0111\u1EC1 xu\u1EA5t, theo GDD d\u00F2ng 492); ".concat(speed('slow', 'chưa rõ'))),
        pass: unclear(t(4.5, 0, 0, 0.75), 'GDD H: Chaser — "relentlessly pursue" (Wiki Pontan, Pass); reverseWhenBlocked không dùng cho Chaser'),
        pontan: unclear(t(5.0, 0, 0, 0.9), 'GDD H: Ghost chaser — đuổi ở tốc độ tối đa (Wiki Pontan); reverseWhenBlocked không dùng cho Chaser'),
    },
    ekutopuGroup: conflict('wanderer', 'GDD H: Ekutopu — Shrine: "erratic"', [
        { value: 'bouncer', source: 'GDD H: Ekutopu — Wiki: giống Ballom' },
    ]),
    turnOnlyAtTileCenter: unclear(true, PROPOSAL),
    reverseWhenBlockedAnywhere: unclear(true, PROPOSAL),
    ghostDiesInBrokenBlock: unclear(true, 'GDD H: Ghost — NES: quái xuyên tường chết khi khối bị phá (StrategyWiki)'),
    passAvoidsBlastLines: unclear(true, 'GDD H: Pass — "usually stays away from bombs" (Wiki Pass)'),
    oneHitKill: confirmed(true, 'GDD: Quái thường — chết sau 1 đòn (Wiki Gacha, Pass)'),
    deathLook: unclear({ flashSeconds: 0.06, holdSeconds: 0.3, popSeconds: 0.4 }, "".concat(PROPOSAL, ": GDD \"\u0110\u1ED3 h\u1ECDa t\u1EEBng Round\" \u2014 ch\u01B0a c\u00F3 ngu\u1ED3n t\u1EA3 ho\u1EA1t \u1EA3nh ch\u1EBFt; qu\u00E1i tr\u00FAng l\u1EEDa l\u00F3e tr\u1EAFng flashSeconds, r\u1ED3i gi\u1EEF m\u00E0u c\u1EE7a n\u00F3 v\u00E0 run r\u1EA9y holdSeconds cho ng\u01B0\u1EDDi ch\u01A1i th\u1EA5y con n\u00E0o ch\u1EBFt, r\u1ED3i n\u1ED5 bung trong popSeconds")),
    minSpawnDistanceTiles: unclear(5, PROPOSAL),
    spawnReachSeconds: unclear(3, "".concat(PROPOSAL, " (ticket 19 balance: an enemy or boss starts where its own walk to the start cell takes this long, so an idle player survives 3 s on 95% of seeds)")),
};
var bosses = {
    profile: confirmed('pce', 'GDD I: BOSS_PROFILE — intent: chỉ hành vi PCE; preset Amiga ngoài phạm vi'),
    hitInvulnSeconds: unclear(1.0, 'GDD I: Bất tử sau khi trúng đòn — nguồn không ghi độ dài; 1,0 s là đề xuất'),
    childrenDieWithOwner: confirmed(true, 'GDD I: Bubbles, Warp Man — con chết theo bố (Wiki Bubbles, Warp Man)'),
    wanderTurnChance: unclear(0.2, 'GDD I: boss "đi lang thang" — xác suất rẽ ở tâm ô như Wanderer (đề xuất)'),
    chaseChance: unclear(0.75, 'GDD I: boss "đuổi người chơi" — xác suất chọn hướng gần người chơi như Pass (đề xuất)'),
    teleportMinPlayerDistanceTiles: unclear(3, 'GDD I: dịch chuyển tới chỗ khác — không đáp sát người chơi (đề xuất)'),
    teleportArriveScale: unclear(0.8, "".concat(PROPOSAL, ": GDD I kh\u00F4ng t\u1EA3 l\u00FAc boss \u0111\u00E1p xu\u1ED1ng; boss hi\u1EC7n ra t\u1EEB 80% c\u1EE1 th\u1EADt, kh\u00F4ng t\u1EEB 0, n\u00EAn khung h\u00ECnh n\u00E0o c\u0169ng th\u1EA5y n\u00F3")),
    arion: {
        segments: confirmed(6, 'GDD I: Arion — đầu, 4 đốt thân, đuôi = 6 đốt (manual JP)'),
        hitsPerSegment: confirmed(2, 'GDD I: Arion — mỗi đốt 2 đòn, khóa pha từng đốt (Wiki, Shrine)'),
        bombs: conflict('pass-through', 'GDD I: Arion — đi xuyên bom (Wiki, Shrine)', [
            { value: 'eat', source: 'GDD I: Arion — ăn bom (JA Wikipedia)' },
        ]),
        tilesPerSecond: unclear(2.8, 'GDD I: Arion — thời gian đề xuất (chưa rõ)'),
        angryTilesPerSecond: unclear(3.5, 'GDD I: Arion — "đuổi nhanh khi nổi giận"; 3,5 ô/s (đề xuất), chậm hơn người chơi 3,75 ô/s để chạy thoát được cơn nổi giận'),
        angrySeconds: unclear(3, 'GDD I: Arion — nổi giận 3 s (đề xuất)'),
        angryEverySeconds: unclear(8, 'GDD I: Arion — cứ 8 s một lần (đề xuất)'),
    },
    bubbles: {
        hp: conflict(3, 'GDD I: Bubbles — 3 đòn (manual JP, manual US, Wiki, JA)', [
            { value: 2, source: 'GDD I: Bubbles — 2 đòn (Shrine)' },
        ]),
        stage58Count: conflict(3, 'GDD I: Bubbles — 5-8 ×3 (Wiki, JA Wikipedia)', [
            { value: 2, source: 'GDD I: Bubbles — 5-8 ×2 (Shrine)' },
        ]),
        tilesPerSecond: unclear(1.9, PROPOSAL),
        cloudHp: confirmed(1, 'GDD I: Bubbles — mây con có 1 HP, 100 điểm (Wiki Bubbles)'),
        cloudTilesPerSecond: unclear(1.9, 'GDD I: Bubbles — mây hồng chậm rãi đuổi người chơi (Wiki)'),
        cloudSpawnEverySeconds: unclear(2, 'GDD I: Bubbles — đẻ 1 mây mỗi 2 s (đề xuất)'),
        maxClouds: unclear(8, 'GDD I: Bubbles — tối đa 8 (đề xuất)'),
        ringAfterSeconds: unclear(15, 'GDD I: Bubbles — sau 15 s mây vây quanh và boss đuổi (đề xuất)'),
        ringRadiusTiles: unclear(1.5, 'GDD I: Bubbles — mây xếp thành vòng quanh boss; bán kính là đề xuất'),
    },
    warpman: {
        hp: conflict(4, 'GDD I: Warp Man — 4 HP (Maniax tr.116, JA Wikipedia)', [
            { value: 3, source: 'GDD I: Warp Man — 3 HP (Shrine)' },
        ]),
        childHp: conflict(2, 'GDD I: Warp Child — 2 HP (Maniax, JA Wikipedia)', [
            { value: 3, source: 'GDD I: Warp Child — 3 HP (Shrine)' },
        ]),
        childrenPerBoss: confirmed(4, 'GDD I: Warp Man — mỗi con kèm 4 Warp Children (Wiki Warp Man)'),
        tilesPerSecond: unclear(2.8, PROPOSAL),
        childTilesPerSecond: unclear(3.75, 'GDD I: Warp Children — nhanh hơn boss (Wiki); số là đề xuất'),
        teleportEverySeconds: unclear(5, 'GDD I: Warp Man — dịch chuyển mỗi 5 s (đề xuất)'),
        childTeleportEverySeconds: unclear(3, 'GDD I: Warp Children — dịch chuyển mỗi 3 s (đề xuất)'),
        figureTiles: unclear({ height: 1.8, width: 1.6, maxHeight: 2.2 }, "".concat(PROPOSAL, ": GDD I ch\u1EC9 t\u1EA3 \"ma m\u1ED9t m\u1EAFt h\u00ECnh gi\u1ECDt nh\u1EA7y\", kh\u00F4ng ghi c\u1EE1 sprite; cao kho\u1EA3ng 1,9 \u00F4 \u0111\u1EC3 tr\u1ED9i h\u01A1n 4 Warp Children")),
    },
    spidfire: {
        hp: confirmed(3, 'GDD I: Spidfire — 3 HP (Wiki, Shrine)'),
        tilesPerSecond: unclear(2.8, PROPOSAL),
        shieldSeconds: unclear(2, 'GDD I: Spidfire — lá chắn 2 s (đề xuất)'),
        shieldEverySeconds: unclear(6, 'GDD I: Spidfire — cứ 6 s một lần (đề xuất)'),
        flameLength: confirmed(4, 'GDD I: Spidfire — lửa xanh 4 hướng dài tới 4 ô (Wiki Spidfire)'),
        flameSeconds: unclear(0.5, 'GDD I: Spidfire — lửa tồn tại 0,5 s (đề xuất)'),
        flameDetonatesBombs: confirmed(true, 'GDD I: Spidfire — lửa kích nổ bom (Wiki Spidfire)'),
        figureTiles: unclear({ height: 1.9, width: 2.0, maxHeight: 2.0 }, "".concat(PROPOSAL, ": GDD I kh\u00F4ng ghi c\u1EE1 sprite; ch\u00E2n r\u1ED9ng 2 \u00F4 n\u00EAn th\u00E2n cao kho\u1EA3ng 1,8 \u00F4, g\u1EA5p 1,4 l\u1EA7n qu\u00E1i th\u01B0\u1EDDng")),
    },
    guard: {
        hp: confirmed(2, 'GDD I: Bomber hộ vệ — 2 đòn ở dạng thường (Shrine, Wiki)'),
        tilesPerSecond: unclear(2.8, PROPOSAL),
        invulnerableAsFireball: unclear(true, 'GDD I: Bomber hộ vệ — bất tử ở dạng lửa (JA Wikipedia)'),
        fireballSeconds: unclear(2, 'GDD I: Bomber hộ vệ — hóa lửa 2 s (đề xuất)'),
        fireballEverySeconds: unclear(6, 'GDD I: Bomber hộ vệ — cứ 6 s một lần (đề xuất)'),
        chaseWithinTiles: unclear(3, 'GDD I: Bomber hộ vệ — đuổi khi cách 3 ô trở xuống (đề xuất)'),
        shot: conflict('bullet', 'GDD I: Bomber hộ vệ — bắn đạn 4 hướng (Shrine)', [
            { value: 'to-wall', source: 'GDD I: Bomber hộ vệ — lửa chạy "壁まで" (JA Wikipedia)' },
        ]),
        shotTilesPerSecond: unclear(6, 'GDD I: Bomber hộ vệ — tốc độ đạn (đề xuất)'),
    },
    black: {
        hp: conflict(5, 'GDD I: Black Bomberman — 5 đòn (Shrine, Wiki)', [
            { value: 4, source: 'GDD I: Black Bomberman — 4 HP (JA Wikipedia)' },
        ]),
        guards: confirmed(4, 'GDD I: Black Bomberman — bất tử khi 4 Bomber còn sống (Shrine)'),
        tilesPerSecond: unclear(2.8, PROPOSAL),
        bombLineCount: unclear(3, 'GDD I: Black Bomberman — thả 3 bom thẳng hàng (đề xuất)'),
        bombLineEverySeconds: unclear(6, 'GDD I: Black Bomberman — mỗi 6 s (đề xuất)'),
        shieldOnSeconds: unclear(3, 'GDD I: Black Bomberman — lá chắn bật 3 s (đề xuất)'),
        shieldOffSeconds: unclear(3, 'GDD I: Black Bomberman — tắt 3 s (đề xuất)'),
        teleportEverySeconds: unclear(10, 'GDD I: Black Bomberman — dịch chuyển mỗi 10 s (đề xuất)'),
        flameLength: confirmed(4, 'GDD I: Black Bomberman — lửa xanh lá 4 hướng dài 4 ô (Shrine)'),
        flameSeconds: unclear(0.5, 'GDD I: Black Bomberman — lửa tồn tại 0,5 s như Spidfire (đề xuất)'),
        bombFire: unclear(2, 'GDD I: Black Bomberman — độ dài lửa của bom nó thả (đề xuất)'),
    },
};
var MONSTERS_BY_PLAYERS = {
    2: [
        { kind: 'kondoria', count: 2 },
        { kind: 'ballom', count: 2 },
    ],
    3: [{ kind: 'kondoria', count: 2 }],
    4: [{ kind: 'kondoria', count: 2 }],
    5: [],
};
var SKULL_EFFECTS = ['slow', 'low-fire', 'fast', 'no-bomb', 'auto-bomb'];
var BATTLE_COLORS = ['white', 'black', 'red', 'blue', 'green'];
var battle = {
    playerCount: conflict({ min: 2, max: 5 }, 'GDD J: Số người — 2–5 (PCE, Amiga)', [
        { value: { min: 2, max: 4 }, source: 'GDD J: Số người — DOS 4 (FR Wikipedia, NEC Retro)' },
    ]),
    slotColors: confirmed(BATTLE_COLORS, 'GDD J: Màu slot — White, Black, Red, Blue, Green (manual US)'),
    botsDefaultOn: conflict(true, "".concat(PROPOSAL, ": user 2026-10-22 \"sao t\u00F4i ch\u1ECDn battle th\u00EC ch\u1EC9 \u0111i\u1EC1u khi\u1EC3n \u0111c black, \u1EA5n space ko \u0111\u1EB7t boom?\" \u2014 m\u1ED9t ng\u01B0\u1EDDi ch\u01A1i m\u1ED9t m\u00ECnh; \u00F4 2\u20135 m\u1EB7c \u0111\u1ECBnh l\u00E0 CPU NORMAL"), [{ value: false, source: 'GDD J: Bot — bản gốc không có; bot là tùy chọn hiện đại, tắt mặc định' }]),
    roundWinRule: confirmed('last-alive', 'GDD J: Thắng ván — người cuối cùng còn sống'),
    winsToMatch: confirmed({ min: 1, max: 5 }, 'GDD J: Thắng trận — người đầu tiên đạt N ván, N từ 1 tới 5'),
    simultaneousDeath: confirmed('draw', 'GDD J: Cùng chết — hòa; xét sau khi mọi lửa của tick đã xử lý'),
    suddenDeath: confirmed(false, 'GDD J: Sudden death — không có (Shrine)'),
    startLoadout: conflict({ bombs: 1, fire: 2, speed: true }, 'GDD J: Khởi đầu — 1 bom, lửa 2, Running Shoes (manual US)', [{ value: { bombs: 1, fire: 2, speed: false }, source: 'GDD J: Khởi đầu — Shrine không nhắc giày' }]),
    monstersByPlayers: confirmed(MONSTERS_BY_PLAYERS, 'GDD J: Quái trong arena — 2P Kondoria×2 + Ballom×2; 3P/4P Kondoria×2; 5P không có'),
    monsterMinDistanceFromStarts: unclear(4, PROPOSAL),
    betweenRounds: unclear('regenerate-arena-reset-loadout', PROPOSAL),
    bombMax: unclear(bombs.bombMax.value, 'GDD J: Trần bom và lửa — không có tài liệu; như story'),
    fireMax: unclear(bombs.fireMax.value, 'GDD J: Trần bom và lửa — không có tài liệu; như story FIRE_MAX'),
    arenaSize: confirmed({ width: 15, height: 13 }, 'GDD A: Arena Battle — một bố cục 15×13'),
    startCells: unclear([
        { cell: { x: 1, z: 1 }, pocket: [{ x: 2, z: 1 }, { x: 1, z: 2 }] },
        { cell: { x: 13, z: 1 }, pocket: [{ x: 12, z: 1 }, { x: 13, z: 2 }] },
        { cell: { x: 1, z: 11 }, pocket: [{ x: 2, z: 11 }, { x: 1, z: 10 }] },
        { cell: { x: 13, z: 11 }, pocket: [{ x: 12, z: 11 }, { x: 13, z: 10 }] },
        { cell: { x: 7, z: 6 }, pocket: [{ x: 7, z: 5 }, { x: 7, z: 7 }] },
    ], 'GDD A: Điểm xuất phát Battle — không có tài liệu; 4 góc và người thứ 5 ở (7,6)'),
    softBlockDensity: unclear(0.6, 'GDD A: Mật độ soft block Battle — ảnh giữa ván còn khoảng 43 khối'),
    clockSecondsByPlayers: confirmed({ 2: 180, 3: 210, 4: 240, 5: 270 }, 'GDD B: Đồng hồ Battle — 2P 3:00, 3P 3:30, 4P 4:00, 5P 4:30 (Shrine)'),
    timeUpResult: confirmed('draw', 'GDD B: Battle hết giờ — mọi người còn sống tự nổ; DRAW GAME (Shrine)'),
    drawCloud: confirmed(true, "GDD d\u00F2ng 294: \"M\u00E0n h\u00F2a hi\u1EC7n ch\u1EEF 'DRAW GAME' v\u00E0 m\u1ED9t \u0111\u00E1m m\u00E2y l\u1ED1c ph\u1EE7 l\u00EAn c\u1EA3 n\u0103m Bomberman\" (Shrine scr/32); m\u00E2y \u1EDF tr\u00EAn s\u00E2n, d\u01B0\u1EDBi banner DRAW GAME; c\u1EE1 v\u00E0 th\u1EDDi l\u01B0\u1EE3ng m\u00E2y: ".concat(PROPOSAL)),
    itemKinds: confirmed(['bomb-up', 'fire-up'], 'GDD E: Item Battle — Bomb Up, Fire Up (Wiki)'),
    skullModeExtraKinds: confirmed(['skull'], 'GDD E: Item Battle — thêm Skull ở Skull Mode (Wiki)'),
    hiddenItemCounts: unclear({ 'bomb-up': 10, 'fire-up': 10, skull: 3 }, 'GDD E: Số item mỗi ván Battle — không có tài liệu; skull chỉ dùng ở Skull Mode'),
    skullEffects: confirmed(SKULL_EFFECTS, 'GDD E: Skull — 5 hiệu ứng (manual US)'),
    skullSeconds: confirmed(30, 'GDD E: Skull — hết sau 30 giây (Shrine)'),
    skullNoRepeat: confirmed(true, 'GDD E: Skull — "never do the same things twice in a row" (Amiga Format)'),
    skullSpread: unclear('copy', 'GDD E: Cách lây Skull — "spread", không rõ chi tiết'),
    curseSpreadDistanceTiles: unclear(movement.enemyContactDistance.value, 'GDD E: Khoảng cách lây Skull — không có tài liệu; dùng như khoảng cách chạm quái (GDD D)'),
    flamesDestroyItems: unclear(true, 'GDD E: Item Battle trúng bom — Skull phá được; các item khác không rõ'),
    flamesSpawnEnemies: unclear(false, 'GDD E: Item Battle trúng bom — không sinh quái (đề xuất)'),
};
var camera = {
    fovDeg: unclear(35, 'GDD K: Phương án A — PerspectiveCamera FOV dọc 35°'),
    pitchDeg: unclear(60, 'GDD K: Phương án A — pitch 60° (cho phép 55–65°)'),
    yawDeg: unclear(0, 'GDD K: Phương án A — yaw 0'),
    distance: unclear(19, 'GDD K: Phương án A — khoảng cách khoảng 19 unit'),
    singleScreenTarget: unclear({ x: 7, y: 0, z: 6 }, 'GDD K: Stage một màn hình — target = (7, 0, 6)'),
    followDeadZoneTiles: unclear(1, 'GDD K: Stage cuộn — vùng chết ±1 ô'),
    followSmoothingSeconds: unclear(0.1, 'GDD K: Stage cuộn — làm mượt khoảng 0,1 s'),
    clampMarginTiles: unclear(0.5, 'GDD K: Stage cuộn — mép khung nhìn không vượt quá tường viền + 0,5 ô'),
    minVisibleWidthTiles: unclear(16, 'GDD K: Arena 15×13 trên khung 4:3 — phủ khoảng 16 ô theo chiều ngang'),
    battlePreset: unclear('original', 'GDD L: Camera Battle — preset "gốc" dùng đúng thông số story; preset "dễ đọc" ngoài phạm vi'),
    hudHeightFraction: unclear(24 / 224, 'GDD L: HUD — cao khoảng 10,7% chiều cao màn hình, ngoài viewport 3D'),
    fitMarginTiles: unclear(0.3, "".concat(PROPOSAL, ": l\u1EC1 quanh arena khi kh\u1EDBp khung h\u00ECnh (GDD K: \"tr\u1ECDn arena c\u1ED9ng n\u1EEDa \u00F4 l\u1EC1\")")),
    fitHeightTiles: unclear(1.1, "".concat(PROPOSAL, ": chi\u1EC1u cao \u0111\u1EC9nh t\u01B0\u1EDDng vi\u1EC1n d\u00F9ng khi kh\u1EDBp khung h\u00ECnh")),
    portraitAspect: unclear(0.75, "".concat(PROPOSAL, ": d\u01B0\u1EDBi t\u1EC9 l\u1EC7 r\u1ED9ng/cao n\u00E0y, stage story tr\u00EAn \u0111i\u1EC7n tho\u1EA1i d\u1ECDc b\u00E1m theo ng\u01B0\u1EDDi ch\u01A1i thay v\u00EC hi\u1EC7n c\u1EA3 arena")),
    portraitStoryColumns: unclear(11, "".concat(PROPOSAL, ": s\u1ED1 c\u1ED9t stage story hi\u1EC7n ngang m\u00E0n h\u00ECnh \u0111i\u1EC7n tho\u1EA1i d\u1ECDc")),
    touchDeckFraction: unclear(0.2, "".concat(PROPOSAL, ": ph\u1EA7n \u0111\u00E1y m\u00E0n h\u00ECnh \u0111i\u1EC7n tho\u1EA1i d\u1ECDc m\u00E0 b\u00E0n ph\u00EDm c\u1EA3m \u1EE9ng che; stage story v\u00E0 Battle \u0111\u1EB7t khung h\u00ECnh ph\u00EDa tr\u00EAn ph\u1EA7n n\u00E0y")),
    blastKick: unclear({ tiles: 0.15, seconds: 0.2 }, "".concat(PROPOSAL, ": GDD K kh\u00F4ng n\u00F3i camera ph\u1EA3n \u1EE9ng khi bom n\u1ED5; intent ch\u1ECDn \"camera shake\". M\u1ED7i v\u1EE5 n\u1ED5 h\u1EA1 camera tiles \u00F4 r\u1ED3i b\u1EADt v\u1EC1 trong seconds; v\u1EE5 n\u1ED5 sau b\u1EAFt \u0111\u1EA7u l\u1EA1i c\u00FA h\u1EA1, kh\u00F4ng c\u1ED9ng d\u1ED3n")),
    chainPeakKick: unclear({ tiles: 0.25, seconds: 0.25 }, "".concat(PROPOSAL, ": GDD C ch\u1EC9 n\u00F3i l\u1EEDa ch\u1EA1m bom th\u00EC bom n\u1ED5 \u1EDF tick k\u1EBF ti\u1EBFp, n\u00EAn m\u1ED9t d\u00E2y chuy\u1EC1n n\u1ED5 th\u00E0nh nhi\u1EC1u tick li\u1EC1n nhau. Qu\u1EA3 th\u1EE9 3 c\u1EE7a m\u1ED9t d\u00E2y chuy\u1EC1n l\u00E0 \u0111\u1EC9nh: camera h\u1EA1 tiles \u00F4, b\u1EADt v\u1EC1 trong seconds, v\u00E0 h\u00ECnh \u0111\u1EE9ng m\u1ED9t nh\u1ECBp (hitstop); c\u00E1c qu\u1EA3 sau kh\u00F4ng h\u1EA1 camera n\u1EEFa")),
    bossMarkerScreenFraction: unclear(0.06, "".concat(PROPOSAL, ": stage boss \u2014 khi m\u1ECDi boss n\u1EB1m ngo\u00E0i khung h\u00ECnh (\u0111i\u1EC7n tho\u1EA1i d\u1ECDc ch\u1EC9 hi\u1EC7n 11 c\u1ED9t), m\u1ED9t m\u0169i t\u00EAn ch\u1EC9 v\u1EC1 boss g\u1EA7n nh\u1EA5t; tr\u00EAn \u0111i\u1EC7n tho\u1EA1i d\u1ECDc n\u00F3 n\u1EB1m \u1EDF d\u1EA3i tr\u1ED1ng gi\u1EEFa HUD v\u00E0 \u0111\u1EC9nh t\u01B0\u1EDDng vi\u1EC1n xa, kh\u00F4ng che \u00F4 ch\u01A1i n\u00E0o; s\u1ED1 l\u00E0 chi\u1EC1u cao m\u0169i t\u00EAn theo chi\u1EC1u cao m\u00E0n h\u00ECnh")),
};
exports.gameConfig = {
    grid: grid,
    time: time,
    bombs: bombs,
    movement: movement,
    items: items,
    scoring: scoring,
    campaign: campaign,
    enemies: enemies,
    bosses: bosses,
    battle: battle,
    camera: camera,
};

};
return {
    require: __require,
    world: __require("sim/world"), step: __require("sim/step"), campaign: __require("sim/campaign"),
    types: __require("sim/types"), grid: __require("sim/grid"), config: __require("config/gameConfig"),
    stages: __require("data/stages"), enemies: __require("data/enemies"), bosses: __require("data/bosses"),
    items: __require("data/items"), story: __require("data/story")
};
})();
