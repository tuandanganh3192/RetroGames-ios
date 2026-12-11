/* BPCore.js — luật lõi Brew Pop! (không dùng cc; dùng chung game cocos (global BPCore) và tools/bp/*.js (node)).
 *
 * Làm theo luật gốc Foodie Pop! v1.16 đã dịch ngược: E:\game research\extracted\foodpop\GAMEPLAY-RULES.md (số mục trong
 * ngoặc vuông dưới đây là mục của file đó). Tóm tắt:
 *   - băng: N làn × 8 hàng (thấy 3), hàng 0 là hàng trước; chỉ chạm được bó ở hàng 0 đã đứng yên [2.1, 2.2];
 *   - mỗi đơn vị nhặt lên đi tới nhà đầu tiên có chỗ: đĩa trên kệ -> trạm đầu tiên nhận -> ô lưới; cả lô phải đủ chỗ,
 *     thiếu ô lưới thì bó rung và nằm lại [3.1.3]; nhả 1 đơn vị / 0,1 s;
 *   - trạm nấu tự động (thời gian = gốc / cookSpeed / hệ số dụng cụ), kết quả lên kệ -> trạm kế -> ô lưới (quét cột trái
 *     -> phải, trên -> dưới) -> đổi chỗ với nguyên liệu sống trên lưới -> kẹt chờ [3.1.7, 3.3];
 *   - trạm rảnh tự kéo nguyên liệu nó nấu được từ lưới mỗi 0,2 s [3.2.6]; kệ 4 đĩa quét lưới mỗi 0,4 s [5];
 *   - lưới 5×2 mỗi ô 1 món [4.1.4]; ô khoá: chặn vĩnh viễn, mở sau N món giao, mở sau N món loại d, khoá màu cần k chìa;
 *   - khách: <= 2 đang gọi (bảng 6 ô món), <= 3 xếp hàng; boss gọi một mình; khách có waitTime > 0 mới có đồng hồ, chạy
 *     theo thời gian THỰC [6.1];
 *   - thua (đều qua SaveMe): lưới đầy kẹt 2 s + đếm 3 s, băng bế tắc 2 s, khách hết giờ [7.1, 4.1.7, 2.9];
 *   - băng cạn mà đơn còn thiếu: sau 3 s nạp lại đúng nguyên liệu thiếu, tối đa 3 lần [2.9.3]; băng cạn còn khách gọi:
 *     tua nhanh ×1,75, đóng băng đồng hồ khách [7.1];
 *   - không có tim trong màn, combo, đĩa bẩn, cháy (code chết ở gốc, mục 0.2).
 *
 * Toạ độ trừu tượng cho view: làn c ở x = (c + 0.5) / N, ô lưới cột cx ở x = (cx + 0.5) / 5, trạm i ở x = (i + 0.5) / số trạm.
 * Màn (level) do tools/bp/gen.js sinh: xem mô tả ở Game().
 */
(function (root) {
    'use strict';

    var K = {
        ROWS: 8, VIS: 3, PICKANY_ROWS: 6, GC: 5, GR: 2, SHELF: 4,
        ORDERING: 2, WAITING: 3, BOARD: 6, WAIT_GAP: 0.5, WALK: 0.6, BOSS_REVEAL: 1,
        SPAWN0: 0.3, BELT_SPEED: 5, STEP: 0.1, FLY: 0.35, KEY_FLY: 1.0, SERVE_HOLD: 0.6, LEAVE: 1.2, LEAVE_BOSS: 2.0,
        SERVE_POLL: 0.4, FEED_POLL: 0.2, STUCK_POLL: 0.4, RETRY: 0.4, CONT_STEP: 0.3,
        WARN_FREE: 2, ALERT_DELAY: 2, ALERT_DUR: 3, DEADLOCK_DELAY: 2, DRAIN_DELAY: 3, DRAIN_MAX: 3,
        RUSH: 1.75, X2: 2, FREEZE_DEF: 3, STACKBOX: 5,
        EVICT_T: 3, EVICT_FREE: 3,         // trạm ghép (tiệm cổng cầu): đồ giữ >= EVICT_T s không ai cần + lưới trống >= EVICT_FREE ô -> trả xuống lưới
        STRICT: false,                     // tools (tune / run.js) bật: kế hoạch homeFor lệch thực thi _release = ném lỗi (18/11)
        TOOL_MULT: [1, 1.2, 1.4, 1.6, 1.8],
        EMO_PCT: [0, 50, 50, 100],      // Leave, Angry, Normal, Happy
        EMO_THR: [0, 10, 50, 100],
        WIN_GEMS: [20, 60, 100],
        SAVE_GEMS: [900, 1800, 2400]
    };

    function Rng(seed) { this.s = (seed >>> 0) || 0x9e3779b9; }
    Rng.prototype.next = function () {
        var s = this.s;
        s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
        this.s = s;
        return s / 4294967296;
    };
    Rng.prototype.int = function (n) { return Math.floor(this.next() * n); };

    /**
     * Tiệm rút gọn cho một màn (anh 16/11 tối: "các công cụ nấu nên chỉ hiển thị công cụ có dùng cho màn đó"): chỉ giữ
     * trạm mà nguyên liệu trên băng của màn đi qua (theo chuỗi procs). Trạm giữ _i / _n = chỗ trong tiệm đủ, để nhịp mô
     * phỏng (feedT, x) y hệt tiệm đủ (độ khó đo bằng tiệm đủ không đổi). Màn dùng đủ trạm: trả nguyên tiệm.
     */
    /**
     * Tiệm 2 / 3 (17/11, map Coffee / Ice Cream gốc): TRẠM GHÉP nhiều đầu vào (CookingStationCombineMultiChoice /
     * SharedFirst): stations[].mix = [{ in: [id ô 1, id ô 2, ...], out, t, main? }] — mỗi ô nhận một đơn vị, đủ mọi ô thì
     * việc bắt đầu (một việc một lúc), kết quả đi như trạm thường. prepShop sinh bảng tra: mixIn[id] = trạm, mixOut[out]
     * = công thức, slotsIn[k] = các id ô k nhận, servable[id] = mảnh khách gọi thẳng, mixFinal[id] = kết quả duy nhất
     * của một đầu vào (để _finalOf / bot biết đầu vào này dẫn tới gì). shop.demand = true: cổng cầu (OrderStrategy của
     * map Ice Cream gốc, GAMEPLAY-RULES 3.1.5): trạm / bộ kéo lưới chỉ nhận nguyên liệu khi có đơn mở còn thiếu kết quả.
     */
    function prepShop(shop) {
        if (shop._prep) return shop;
        shop._prep = 1;
        shop.mixIn = {}; shop.mixOut = {}; shop.servable = {}; shop.mixFinal = {};
        var i, r, k, d;
        for (i = 0; i < shop.stations.length; i++) {
            var st = shop.stations[i];
            if (!st.mix) continue;
            st.slotsIn = [];
            for (r = 0; r < st.mix.length; r++) {
                var R = st.mix[r];
                for (k = 0; k < R.in.length; k++) {
                    if (!st.slotsIn[k]) st.slotsIn[k] = [];
                    if (st.slotsIn[k].indexOf(R.in[k]) < 0) st.slotsIn[k].push(R.in[k]);
                    shop.mixIn[R.in[k]] = st.id;
                    if (shop.mixFinal[R.in[k]] === undefined) shop.mixFinal[R.in[k]] = R.out;
                    else if (shop.mixFinal[R.in[k]] !== R.out) shop.mixFinal[R.in[k]] = null;
                }
                if (!shop.mixOut[R.out]) shop.mixOut[R.out] = [];
                shop.mixOut[R.out].push({ st: st.id, in: R.in, t: R.t, main: R.main === undefined ? R.in.length - 1 : R.main });
            }
        }
        for (d in shop.dishes) if (shop.dishes.hasOwnProperty(d)) {
            var D = shop.dishes[d];
            for (k = 0; k < D.base.length; k++) shop.servable[D.base[k]] = 1;
            for (k = 0; k < D.tops.length; k++) shop.servable[D.tops[k]] = 1;
        }
        return shop;
    }

    /** Nguyên liệu THÔ cần cho mảnh `piece` (mảnh ghép nhiều đầu vào -> nhiều đơn vị; mảnh thường -> 1). */
    function rawsOf(shop, piece) {
        prepShop(shop);
        var MO = shop.mixOut, out = [], i;
        if (MO[piece]) {
            var R = MO[piece][0];
            for (i = 0; i < R.in.length; i++) out = out.concat(rawsOf(shop, R.in[i]));
            return out;
        }
        return [rawOfPiece(shop, piece)];
    }

    function levelShop(shop, lv) {
        prepShop(shop);
        var need = {}, P = shop.procs, MI = shop.mixIn, i, j, n = 0;
        for (i = 0; i < lv.lanes.length; i++) for (j = 0; j < lv.lanes[i].length; j++) {
            var id = lv.lanes[i][j].i, g = 0;
            while (g++ < 8) {
                if (P[id]) { need[P[id].st] = 1; id = P[id].out; }
                else if (MI[id]) { need[MI[id]] = 1; break; }
                else break;
            }
        }
        var st = [];
        for (i = 0; i < shop.stations.length; i++) {
            if (!need[shop.stations[i].id]) continue;
            var o = {};
            for (var k in shop.stations[i]) if (shop.stations[i].hasOwnProperty(k)) o[k] = shop.stations[i][k];
            o._i = i; o._n = shop.stations.length;
            st.push(o);
        }
        if (!st.length || st.length === shop.stations.length) return shop;
        var out = {};
        for (var q in shop) if (shop.hasOwnProperty(q)) out[q] = shop[q];
        out.stations = st;
        out.full = shop;
        return out;
    }

    function cnt(list) { var m = {}; for (var i = 0; i < list.length; i++) m[list[i]] = (m[list[i]] || 0) + 1; return m; }
    function sumv(m) { var n = 0; for (var k in m) if (m.hasOwnProperty(k)) n += m[k]; return n; }
    function copyMap(m) { var o = {}; for (var k in m) if (m.hasOwnProperty(k)) o[k] = m[k]; return o; }

    /**
     * Màn: {
     *   day, diff: 0 thường | 1 Hard | 2 Super Hard,
     *   lanes: [[{ i: id thô, n?: số đơn vị (1), f?: số lượt đông băng, h?: 1 = ẩn, k?: màu chìa }, ...], ...]
     *          phần tử 0 của mỗi làn ra băng trước,
     *   comb?: [[[làn, vị trí], ...], ...]  nhóm gộp (bó chữ nhật nhiều ô), link?: [[[làn, vị trí], ...], ...] nhóm dây,
     *   grid?: 10 phần tử (0-4 hàng trên trái -> phải, 5-9 hàng dưới): null | 'b' chặn | ['o', N] mở sau N món giao |
     *          ['s', piece, N] mở sau N món có mảnh đế `piece` | ['c', màu, k] khoá màu cần k chìa,
     *   cust: [{ k?: 0 thường | 1 shipper | 2 boss, w?: giây chờ (0 = không đồng hồ), o: [[mảnh đế, mảnh thêm...], ...] }]
     * }
     * opt: { seed, tool: { trạm: cấp 1..5 }, profit: % thêm xu cuối ngày, gate: function(slot) -> bool (tutorial) }
     */
    function Game(shop, lv, opt) {
        opt = opt || {};
        var i, j;
        this.S = shop;
        this.lv = lv;
        this.K = K;
        this.rng = new Rng(opt.seed || (lv.day * 7919 + 17));
        this.tool = opt.tool || {};
        this.profit = opt.profit || 0;
        this.gate = opt.gate || null;
        this.t = 0;                 // giờ game (có ×2 / tua nhanh)
        this.rt = 0;                // giờ thật
        this.speed = 1;
        this.rush = false;
        this.state = 'play';        // play | saveme | win | lose
        this.ev = [];
        this.seq = 1;
        this.pickAny = false;
        this.hold = 0;              // >0: đồng hồ khách dừng (booster giữ, popup)
        this.saveme = null;         // { kind: 'slots' | 'move' | 'time' }
        this.saveCount = 0;
        this.endReason = 0;
        this.coins = 0;
        this.served = 0;
        // ---- băng
        this.N = lv.lanes.length;
        this.slots = [];
        this.pend = [];
        this.filled = [];
        this.nextSpawn = [];
        this.chains = {};
        this._buildQueue(lv);
        // ---- lưới
        this.cells = [];
        for (i = 0; i < K.GC * K.GR; i++) {
            var cx = i % K.GC, cy = (i / K.GC) | 0;
            this.cells.push({ i: i, cx: cx, cy: cy, x: (cx + 0.5) / K.GC, item: null, res: 0, lock: null, cont: null });
        }
        var g = lv.grid || [];
        for (i = 0; i < g.length && i < this.cells.length; i++) {
            var e = g[i];
            if (!e) continue;
            if (e === 'b') this.cells[i].lock = { t: 'b' };
            else if (e[0] === 'o') this.cells[i].lock = { t: 'o', n: Math.max(1, e[1] | 0) };
            else if (e[0] === 's') this.cells[i].lock = { t: 's', piece: e[1], n: Math.max(1, e[2] | 0) };
            else if (e[0] === 'c') {
                var kk = Math.max(1, e[2] | 0);
                this.cells[i].lock = { t: 'c', c: e[1] | 0, un: kk, shown: kk };
            }
        }
        // ---- trạm
        this.st = [];
        prepShop(shop);
        for (i = 0; i < shop.stations.length; i++) {
            var sd = shop.stations[i];
            var si = sd._n ? sd._i : i, sn = sd._n || shop.stations.length;    // chỗ trong tiệm đủ (levelShop)
            var so = { i: i, id: sd.id, cap: sd.slots || 1, jobs: [], arriving: 0, feedT: si * 0.05,
                       x: (si + 0.5) / sn, retryT: 0, mix: sd.mix || null, slotsIn: sd.slotsIn || null, in: null, arr: null,
                       heldAt: null, busy: sd.busy || null, viaGrid: !!sd.viaGrid };
            if (so.mix) {                                   // trạm ghép: ô đầu vào (đang giữ / đang bay tới / giữ từ lúc)
                so.in = []; so.arr = []; so.heldAt = [];
                for (j = 0; j < so.slotsIn.length; j++) { so.in.push(null); so.arr.push(0); so.heldAt.push(0); }
            }
            this.st.push(so);
        }
        // ---- kệ + bay
        this.plates = [];
        this.fl = [];
        // ---- khách
        this.cust = [];
        for (i = 0; i < lv.cust.length; i++) {
            var c = lv.cust[i], ords = [];
            for (j = 0; j < c.o.length; j++) ords.push({ p: c.o[j].slice(), done: false, plate: null });
            this.cust.push({ i: i, kind: c.k || 0, wait: c.w || 0, orders: ords, state: 'queue', el: 0, emo: 3,
                             readyAt: 0, leaveAt: 0 });
        }
        this.nextC = 0;
        this.waiting = [];
        this.ordering = [];
        this.lastWait = -9;
        // ---- máy trạng thái
        this.pollServe = 0; this.pollStuck = 0;
        this.verdict = 'none';
        this.beltHasMove = true;
        this.alert = { on: false, warn: false, since: -1, count: 0, dlSince: -1 };
        this.drain = { since: -1, n: 0, plan: '' };
        this.rushT = 0;
    }

    var P = Game.prototype;

    P.emit = function (name, o) { o = o || {}; o.e = name; this.ev.push(o); return o; };
    P.drainEvents = function () { var e = this.ev; this.ev = []; return e; };

    // ===================================================================================== nạp hàng chờ của làn [1.7, 1.8]
    P._buildQueue = function (lv) {
        var N = this.N, cells = [], i, j, l;
        for (l = 0; l < N; l++) {
            var lane = lv.lanes[l], col = [];
            for (j = 0; j < lane.length; j++) {
                var q = lane[j];
                col.push({ items: [{ id: q.i, n: Math.max(1, q.n || 1) }], w: 1, h: 1, dr: j,
                           frz: q.f ? Math.max(1, q.f | 0) : 0, hid: !!q.h, key: (q.k !== undefined && q.k !== null) ? q.k : -1,
                           chain: 0, csize: 0 });
            }
            cells.push(col);
        }
        var comb = lv.comb || [], gi, a;
        for (gi = 0; gi < comb.length; gi++) {            // gộp ô thành bó chữ nhật [2.6.1]
            var grp = comb[gi], minX = 99, maxX = -1, minY = 99, maxY = -1, ok = true;
            for (a = 0; a < grp.length; a++) {
                minX = Math.min(minX, grp[a][0]); maxX = Math.max(maxX, grp[a][0]);
                minY = Math.min(minY, grp[a][1]); maxY = Math.max(maxY, grp[a][1]);
            }
            if (grp.length !== (maxX - minX + 1) * (maxY - minY + 1)) ok = false;
            for (a = 0; ok && a < grp.length; a++) {
                var cc0 = cells[grp[a][0]] && cells[grp[a][0]][grp[a][1]];
                if (!cc0 || cc0.w > 1 || cc0.h > 1 || cc0.merged) ok = false;
            }
            if (!ok) continue;
            var items = [], hid = false, frz = 0, key = -1, y, x;
            for (y = minY; y <= maxY; y++) for (x = minX; x <= maxX; x++) {
                var b = cells[x][y];
                for (i = 0; i < b.items.length; i++) items.push(b.items[i]);
                hid = hid || b.hid; frz = Math.max(frz, b.frz);
                if (key < 0 && b.key >= 0) key = b.key;
                if (!(x === minX && y === minY)) cells[x][y] = { merged: true };
            }
            var anc = cells[minX][minY];
            anc.items = items; anc.w = maxX - minX + 1; anc.h = maxY - minY + 1; anc.dr = minY;
            anc.hid = hid; anc.frz = frz; anc.key = key; anc.merged = false;
        }
        var link = lv.link || [];
        for (gi = 0; gi < link.length; gi++) {            // nối dây [2.7.1]
            var owners = [];
            for (a = 0; a < link[gi].length; a++) {
                var xx = link[gi][a][0], yy = link[gi][a][1], o = cells[xx] && cells[xx][yy];
                if (o && o.merged) {                       // ô thuộc bó gộp: tìm bó gộp phủ ô này
                    o = null;
                    for (var x2 = 0; x2 <= xx && !o; x2++) for (var y2 = 0; y2 <= yy && !o; y2++) {
                        var cand = cells[x2][y2];
                        if (cand && !cand.merged && cand.items && x2 + cand.w > xx && y2 + cand.h > yy) o = cand;
                    }
                }
                if (o && owners.indexOf(o) < 0) owners.push(o);
            }
            if (owners.length >= 2) for (a = 0; a < owners.length; a++) { owners[a].chain = gi + 1; owners[a].csize = owners.length; }
        }
        for (l = 0; l < N; l++) {
            var out = [];
            for (j = 0; j < cells[l].length; j++) if (cells[l][j] && !cells[l][j].merged) out.push(cells[l][j]);
            this.pend.push(out);
            this.filled.push(false);
            this.nextSpawn.push(0);
        }
    };

    // ===================================================================================== băng [2.1]
    P._occ = function () {
        var m = {}, s, c, r, i;
        for (i = 0; i < this.slots.length; i++) {
            s = this.slots[i];
            for (c = s.col; c < s.col + s.w; c++) for (r = s.row; r < s.row + s.h; r++) m[c * 64 + r] = s;
        }
        return m;
    };
    P._free = function (occ, col, w, row, h, self) {
        if (row < 0 || row + h > K.ROWS) return false;
        for (var c = col; c < col + w; c++) for (var r = row; r < row + h; r++) {
            var o = occ[c * 64 + r];
            if (o && o !== self) return false;
        }
        return true;
    };
    P._waitsOrder = function (col, b) {
        var j;
        for (j = col + 1; j < col + b.w && j < this.N; j++) {
            var h = this.pend[j][0];
            if (h && h.dr < b.dr) return true;
        }
        for (j = 0; j < col; j++) {
            var h2 = this.pend[j][0];
            if (h2 && j + h2.w > col && h2.dr < b.dr) return true;
        }
        return false;
    };
    P._spawn = function () {
        var occ = this._occ();
        for (var col = 0; col < this.N; col++) {
            var q = this.pend[col];
            if (!q.length) continue;
            if (!this.filled[col] && this.t < this.nextSpawn[col]) continue;
            var b = q[0];
            if (col + b.w > this.N) { b.h = b.items.length; b.w = 1; }          // hạ về 1 làn [2.6.2]
            if (this._waitsOrder(col, b)) continue;
            var r = K.ROWS - b.h;
            if (!this._free(occ, col, b.w, r, b.h, null)) { this.filled[col] = true; continue; }
            q.shift();
            var s = { id: this.seq++, col: col, row: r, w: b.w, h: b.h, y: K.ROWS, items: b.items, frz: b.frz, hid: b.hid,
                      key: b.key, chain: b.chain, csize: b.csize, busy: false };
            this.slots.push(s);
            if (s.chain) {
                var ch = this.chains[s.chain] || (this.chains[s.chain] = { id: s.chain, size: s.csize, members: [] });
                ch.members.push(s);
            }
            this.nextSpawn[col] = this.t + K.SPAWN0;
            for (var c = s.col; c < s.col + s.w; c++) for (var rr = s.row; rr < s.row + s.h; rr++) occ[c * 64 + rr] = s;
            this.emit('spawn', { slot: s });
        }
    };
    P._advance = function (gdt) {
        var list = this.slots.slice().sort(function (a, b) { return a.row - b.row; });
        var occ = this._occ(), i, s;
        for (i = 0; i < list.length; i++) {
            s = list[i];
            if (s.busy) continue;
            while (s.row > 0 && this._free(occ, s.col, s.w, s.row - 1, 1, s)) {
                for (var c = s.col; c < s.col + s.w; c++) { delete occ[c * 64 + s.row + s.h - 1]; occ[c * 64 + s.row - 1] = s; }
                s.row--;
            }
        }
        var step = K.BELT_SPEED * gdt;
        for (i = 0; i < this.slots.length; i++) {
            s = this.slots[i];
            if (s.y > s.row) s.y = Math.max(s.row, s.y - step);
            else if (s.y < s.row) s.y = Math.min(s.row, s.y + step);
            if (s.hid && s.row === 0 && s.y === 0) { s.hid = false; this.emit('reveal', { slot: s }); }   // [2.4]
        }
    };
    P.settled = function (s) { return s.y === s.row; };
    P.frontAt = function (col) {
        for (var i = 0; i < this.slots.length; i++) {
            var s = this.slots[i];
            if (s.row === 0 && s.col <= col && col < s.col + s.w) return s;
        }
        return null;
    };
    P.slotById = function (id) {
        for (var i = 0; i < this.slots.length; i++) if (this.slots[i].id === id) return this.slots[i];
        return null;
    };
    P.beltDrained = function () {
        if (this.slots.length) return false;
        for (var i = 0; i < this.N; i++) if (this.pend[i].length) return false;
        return true;
    };
    P._chainOf = function (s) { return s.chain ? this.chains[s.chain] : null; };
    P._chainReady = function (ch) {
        if (!ch) return true;
        if (ch.members.length < ch.size) return false;
        for (var i = 0; i < ch.members.length; i++) {
            var m = ch.members[i];
            if (m.row !== 0 || !this.settled(m) || m.busy) return false;
        }
        return true;
    };
    P._chainFrozen = function (s) {
        var ch = this._chainOf(s);
        if (!ch) return s.frz > 0;
        for (var i = 0; i < ch.members.length; i++) if (ch.members[i].frz > 0) return true;
        return false;
    };
    P._batch = function (s) { var ch = this._chainOf(s); return ch ? ch.members.slice() : [s]; };
    P._units = function (batch) {
        var ids = [];
        for (var i = 0; i < batch.length; i++) for (var j = 0; j < batch[i].items.length; j++) {
            var it = batch[i].items[j];
            for (var n = 0; n < it.n; n++) ids.push(it.id);
        }
        return ids;
    };

    // ===================================================================================== khách / đơn mở
    P._timed = function (c) { return c.wait > 0; };
    P._serveBefore = function (a, b) {                     // CustomerLineQuery::ServesBefore [5]
        var ta = this._timed(a), tb = this._timed(b);
        if (ta !== tb) return ta;
        if (ta && (a.wait - a.el) !== (b.wait - b.el)) return (a.wait - a.el) < (b.wait - b.el);
        var oa = this._openCount(a), ob = this._openCount(b);
        return oa === 1 && ob !== 1;
    };
    P._openCount = function (c) { var n = 0; for (var i = 0; i < c.orders.length; i++) if (!c.orders[i].done) n++; return n; };
    P._readyCust = function () {
        var out = [], i;
        for (i = 0; i < this.ordering.length; i++) if (this.ordering[i].state === 'ready') out.push(this.ordering[i]);
        var self = this;
        out.sort(function (a, b) { return self._serveBefore(a, b) ? -1 : (self._serveBefore(b, a) ? 1 : a.i - b.i); });
        return out;
    };

    // ===================================================================================== kệ phục vụ [5, 4.1.6]
    // Đĩa KHÔNG gắn cứng với đơn: mỗi lần cần, ghép đĩa <-> đơn mở (khách đang gọi) sao cho điểm lớn nhất, theo trọng số
    // của ShelfAssignment gốc (khớp 20M, xong món 1M, phần thiếu đang có trong bếp 500k, mỗi mảnh đã có 20k, khách gấp
    // 1200, đơn cuối của khách 600, giữ cặp cũ 12). Chỉ mảnh ĐẾ mới mở đĩa mới (CanOpenDish: dishKind chỉ gắn trên đế);
    // phần thêm chỉ ráp vào đĩa có sẵn khi làm điểm ghép tăng (ScoreGainForId > 0).
    var W = { MATCH: 20000000, COMPLETE: 1000000, REACH: 500000, SECURED: 20000, URG: 1200, CLOSER: 600, STABLE: 12 };
    P._dishOfBase = function (id) {
        var D = this.S.dishes;
        for (var d in D) if (D.hasOwnProperty(d) && D[d].base.indexOf(id) >= 0) return d;
        return null;
    };
    P._openOrders = function () {
        var out = [], cs = this._readyCust(), i, j;
        for (i = 0; i < cs.length; i++) {
            var c = cs[i], open = this._openCount(c);
            for (j = 0; j < c.orders.length; j++) {
                var o = c.orders[j];
                if (o.done || o.serving) continue;
                out.push({ c: c, oi: j, o: o, key: c.i + ':' + j, dish: this._dishOfBase(o.p[0]), need: cnt(o.p),
                           urg: this._timed(c) ? 5 + Math.round(5 * c.el / c.wait) : 0, closes: open === 1 ? 1 : 0 });
            }
        }
        return out;
    };
    P._fits = function (content, ord) {
        var m = {};
        for (var i = 0; i < content.length; i++) {
            var k = content[i];
            m[k] = (m[k] || 0) + 1;
            if (m[k] > (ord.need[k] || 0)) return false;
        }
        return true;
    };
    P._reach = function (content, ord, supply) {
        var miss = copyMap(ord.need), i, k;
        for (i = 0; i < content.length; i++) miss[content[i]]--;
        for (k in miss) if (miss.hasOwnProperty(k) && miss[k] > (supply[k] || 0)) return false;
        return true;
    };
    P._pairVal = function (pl, ord, supply) {
        if (pl.dish !== ord.dish || !this._fits(pl.content, ord)) return -1;
        var v = W.MATCH + W.SECURED * Math.min(pl.content.length, 20) + W.URG * ord.urg + W.CLOSER * ord.closes;
        if (pl.content.length === ord.o.p.length) v += W.COMPLETE;
        else if (supply && this._reach(pl.content, ord, supply)) v += W.REACH;
        if (pl.prev === ord.key) v += W.STABLE;
        return v;
    };
    /** Ghép đĩa với đơn (mỗi đơn tối đa 1 đĩa): trả { score, asg: [chỉ số đơn hoặc -1 cho từng đĩa] }. */
    P._solve = function (plates, orders, supply) {
        var n = plates.length, m = orders.length, vals = [], i, j, best = { score: -1, asg: [] }, used = [], cur = [];
        for (i = 0; i < n; i++) { vals.push([]); for (j = 0; j < m; j++) vals[i].push(this._pairVal(plates[i], orders[j], supply)); }
        function dfs(i, sc) {
            if (i === n) { if (sc > best.score) { best.score = sc; best.asg = cur.slice(); } return; }
            var any = false;
            for (var j = 0; j < m; j++) {
                if (used[j] || vals[i][j] < 0) continue;
                any = true;
                used[j] = 1; cur[i] = j;
                dfs(i + 1, sc + vals[i][j]);
                used[j] = 0;
            }
            cur[i] = -1;
            dfs(i + 1, sc);
            return any;
        }
        dfs(0, 0);
        return best;
    };
    /** Món đang có trong bếp, quy ra mảnh cuối (cho trọng số "đủ hàng"). committed = chỉ tính thứ CHẮC ra kết quả (việc
     *  đang nấu, đang bay vào trạm, mảnh đã xong trên lưới / ô trạm ghép giữ nguyên tên) — cho cổng cầu: nguyên liệu thô
     *  nằm lưới chưa được trạm nhận không phải "đã có". */
    P._supply = function (committed) {
        var m = {}, i, j, self = this;
        function add(id) { var f = committed ? id : self._finalOf(id); m[f] = (m[f] || 0) + 1; }
        for (i = 0; i < this.cells.length; i++) {
            if (this.cells[i].item) add(this.cells[i].item.id);
            if (this.cells[i].cont) for (j = 0; j < this.cells[i].cont.items.length; j++) add(this.cells[i].cont.items[j]);
        }
        for (i = 0; i < this.st.length; i++) {
            for (j = 0; j < this.st[i].jobs.length; j++) m[this.st[i].jobs[j].out] = (m[this.st[i].jobs[j].out] || 0) + 1;
            if (this.st[i].mix) for (j = 0; j < this.st[i].in.length; j++) if (this.st[i].in[j]) add(this.st[i].in[j]);
        }
        for (i = 0; i < this.fl.length; i++) {
            var f = this.fl[i];
            if (f.to.k === 'cell') add(f.p);
            else if (f.to.k === 'st') {
                if (!committed || f.to.ref.mix) add(f.p);
                else { var r = this._results(f.to.ref, f.p)[0]; m[r] = (m[r] || 0) + 1; }
            }
        }
        return m;
    };
    P._shelfDraft = function () {
        var T = { plates: [], orders: this._openOrders(), supply: this._supply(), n: this.plates.length };
        for (var i = 0; i < this.plates.length; i++) {
            var p = this.plates[i];
            if (p.state !== 'build') continue;
            T.plates.push({ p: p, content: p.has.concat(p.inb), dish: p.dish, prev: p.ordKey });
        }
        T.base = this._solve(T.plates, T.orders, T.supply).score;
        return T;
    };
    P._shelfPick = function (T, id) {
        if (!T.orders.length) return null;
        var best = null, bestG = 0, i, sv;
        for (i = 0; i < T.plates.length; i++) {
            var tp = T.plates[i];
            if (tp.dish !== null && this._dishOfBase(id)) continue;          // đĩa đã có đế
            tp.content.push(id);
            sv = this._solve(T.plates, T.orders, T.supply).score;
            tp.content.pop();
            if (sv - T.base > bestG) { bestG = sv - T.base; best = { k: i }; }
        }
        var dish = this._dishOfBase(id);
        if (dish && T.n < K.SHELF) {
            T.plates.push({ p: null, content: [id], dish: dish, prev: null });
            sv = this._solve(T.plates, T.orders, T.supply).score;
            T.plates.pop();
            if (sv - T.base > bestG) { bestG = sv - T.base; best = { k: -1, dish: dish }; }
        }
        return best;
    };
    /** Thử xếp mảnh vào bản nháp kệ T: trả { ti: chỉ số đĩa trong T.plates (đĩa mới = đĩa nháp p null) } hoặc null. */
    P._shelfTrial = function (T, id) {
        var r = this._shelfPick(T, id);
        if (!r) return null;
        if (r.k >= 0) { T.plates[r.k].content.push(id); r.ti = r.k; }
        else { T.plates.push({ p: null, content: [id], dish: r.dish, prev: null }); T.n++; r.ti = T.plates.length - 1; }
        T.base = this._solve(T.plates, T.orders, T.supply).score;
        return r;
    };
    P._newPlate = function (dish) {
        var used = {}, i, pos = 0;
        for (i = 0; i < this.plates.length; i++) used[this.plates[i].pos] = 1;
        while (used[pos]) pos++;
        var p = { id: this.seq++, pos: pos, dish: dish, has: [], inb: [], state: 'build', serveAt: 0, ord: null, ordKey: null };
        this.plates.push(p);
        this.emit('plate', { plate: p });
        return p;
    };
    /** Nhận thật: trả đĩa đã giữ chỗ cho mảnh (mảnh nằm trong inb tới khi bay tới) hoặc null. */
    P._shelfTake = function (id) {
        var T = this._shelfDraft(), r = this._shelfPick(T, id);
        if (!r) return null;
        var p = r.k >= 0 ? T.plates[r.k].p : this._newPlate(r.dish);
        p.inb.push(id);
        this._assign();
        return p;
    };
    /** Nhận theo đĩa nháp của kế hoạch (homeFor): đĩa nháp chưa có thật thì tạo (một lần cho cả lô). */
    P._shelfTakeAt = function (T, ti, id) {
        var tp = T.plates[ti];
        if (!tp.p) tp.p = this._newPlate(tp.dish);
        tp.p.inb.push(id);
        this._assign();
        return tp.p;
    };
    /** Tính lại cặp đĩa <-> đơn cho các đĩa đang ráp (lưu p.ord để biết đơn nào còn thiếu gì). */
    P._assign = function () {
        var T = this._shelfDraft(), r = this._solve(T.plates, T.orders, T.supply);
        for (var i = 0; i < T.plates.length; i++) {
            var j = r.asg[i], pl = T.plates[i].p;
            pl.ord = j >= 0 ? T.orders[j] : null;
            pl.ordKey = j >= 0 ? T.orders[j].key : null;
        }
    };
    P._plateLand = function (p, id) {
        var k = p.inb.indexOf(id);
        if (k >= 0) p.inb.splice(k, 1);
        p.has.push(id);
        this.emit('merge', { plate: p, piece: id });
        this._checkFull(p);
    };
    P._checkFull = function (p) {
        if (p.state !== 'build' || p.inb.length) return;
        this._assign();
        var o = p.ord;
        if (!o || o.o.p.length !== p.has.length || !this._fits(p.has, o)) {
            var os = this._openOrders();                     // đúng món của đơn khác thì giao đơn đó
            o = null;
            for (var i = 0; i < os.length && !o; i++) if (os[i].dish === p.dish && os[i].o.p.length === p.has.length && this._fits(p.has, os[i])) o = os[i];
            if (!o) return;
            p.ord = o; p.ordKey = o.key;
        }
        p.state = 'full';
        o.o.serving = true;
        p.serveAt = this.t + K.SERVE_HOLD;
        this.emit('dish', { plate: p });
    };
    P._serveTick = function () {
        for (var i = this.plates.length - 1; i >= 0; i--) {
            var p = this.plates[i];
            if (p.state !== 'full' || this.t < p.serveAt) continue;
            var c = p.ord.c, o = p.ord.o;
            this.plates.splice(i, 1);
            o.done = true;
            o.serving = false;
            this.served++;
            this.emit('serve', { plate: p, cust: c, oi: p.ord.oi });
            this._onDishServed(o.p[0]);
            if (this._openCount(c) === 0 && c.state === 'ready') {
                c.state = 'leave';
                // trùm nán lâu hơn (anh 21/11 "boss sau khi đủ nên delay thêm 1 xíu trước khi biến mất"); 24/11 anh "khi phục
                // vụ hết đồ 1 khách, delay thêm 1 tí trước khi khách và yêu cầu biến mất": khách thường 0,6 -> 1,2 s (câu khen
                // phát ở 0,7 s sau 'done', trước đó khách đi mất trước cả lời khen), trùm 1,6 -> 2,0 s
                c.leaveAt = this.rt + (c.kind === 2 ? K.LEAVE_BOSS : K.LEAVE);
                this.emit('done', { cust: c });
            }
            this._assign();
        }
    };
    /** Mảnh còn thiếu của một đơn (trừ phần đĩa được ghép với nó đã có / đang bay tới). */
    P.orderLeft = function (c, oi) {
        var o = c.orders[oi], left = cnt(o.p), i, k;
        if (o.done || o.serving) return {};
        for (i = 0; i < this.plates.length; i++) {
            var p = this.plates[i];
            if (!p.ord || p.ord.o !== o) continue;
            var ct = p.has.concat(p.inb);
            for (k = 0; k < ct.length; k++) left[ct[k]]--;
        }
        return left;
    };
    P._onDishServed = function (base) {                     // ô khoá theo đơn [4.2]
        for (var i = 0; i < this.cells.length; i++) {
            var L = this.cells[i].lock;
            if (!L) continue;
            if (L.t === 'o' || (L.t === 's' && L.piece === base)) {
                L.n--;
                this.emit('lockTick', { cell: this.cells[i] });
                if (L.n <= 0) { this.cells[i].lock = null; this.emit('unlock', { cell: this.cells[i] }); }
            }
        }
    };

    // ===================================================================================== trạm [3.2]
    P._stFree = function (st) { return st.cap - st.jobs.length - st.arriving; };
    /** Ô của trạm ghép nhận id (-1 = không nhận). */
    P._mixSlot = function (st, id) {
        if (!st.mix) return -1;
        for (var k = 0; k < st.slotsIn.length; k++) if (st.slotsIn[k].indexOf(id) >= 0) return k;
        return -1;
    };
    P._stAccepts = function (st, id) {
        if (st.mix) return this._mixSlot(st, id) >= 0;
        var pr = this.S.procs[id];
        return !!pr && pr.st === st.id;
    };
    /** Chỗ trống của trạm cho id (trừ phần lô đang xét đã giữ trong draft): trạm thường = số chỗ, trạm ghép = ô k trống. */
    P._stRoom = function (st, id, draft) {
        if (!st.mix) return this._stFree(st) - (draft ? (draft[st.i * 8] || 0) : 0);
        var k = this._mixSlot(st, id);
        if (k < 0 || st.in[k] || st.arr[k] > 0 || (draft && draft[st.i * 8 + 1 + k])) return 0;
        // ô nằm ĐÚNG chỗ làm việc (busy: máy lắc ô kem = trong bát) chỉ nhận khi trạm rảnh — 21/11: kem chờ từng đặt vào
        // bát khi bát đang lắc / sữa lắc xong chưa đi được (đè nhau). Đo bot 3 hạt ngày 16-30: không khó hơn (79 % / 72 %).
        // Máy pha KHÔNG dùng (khó hơn rõ 65 % / 90 %): cốc chờ đứng chỗ nghỉ riêng trên khay rộng
        if (st.busy && st.busy.indexOf(k) >= 0 && st.jobs.length) return 0;
        return 1;
    };
    P._stBook = function (st, id) {                        // một đơn vị đang bay tới trạm
        if (st.mix) st.arr[this._mixSlot(st, id)]++; else st.arriving++;
    };
    /** Kết quả mà id cho ra ở trạm st (trạm ghép: các công thức có id ở đúng ô). */
    P._results = function (st, id) {
        if (!st.mix) return [this._finalOf(id)];
        var k = this._mixSlot(st, id), out = [];
        for (var r = 0; r < st.mix.length; r++) if (st.mix[r].in[k] === id && out.indexOf(st.mix[r].out) < 0) out.push(st.mix[r].out);
        return out;
    };
    /** Cầu hiện tại: need = mảnh các đơn mở còn thiếu (đã trừ đĩa) + mở rộng cho đầu vào của mảnh ghép còn thiếu; sup =
     *  mảnh đang có trong bếp (quy ra mảnh cuối). D truyền lại cho nhiều lần hỏi trong một lượt. */
    P._demand = function () {
        var need = this._needMap(), sup = this._supply(true);
        return { need: need, sup: sup };
    };
    P._wants = function (st, id, D) {                      // LevelInfo::WantsStationResult [3.1.5]
        D = D || this._demand();
        var rs = this._results(st, id);
        for (var i = 0; i < rs.length; i++) if ((D.need[rs[i]] || 0) - (D.sup[rs[i]] || 0) > 0) return true;
        return false;
    };
    P._stClaim = function (id, draft, D) {                  // StationIntakeService::TryClaim [3.1.4]: trạm ĐẦU TIÊN có chỗ
        var gate = !!this.S.demand, pass, i, st;             // + đang CẦN kết quả; không trạm nào cần: trạm đầu có chỗ
        for (pass = 0; pass < 2; pass++) {                   // (tiệm có cổng cầu: không cần thì không nhận)
            for (i = 0; i < this.st.length; i++) {
                st = this.st[i];
                if (!this._stAccepts(st, id) || this._stRoom(st, id, draft) < 1) continue;
                if (pass === 0) {
                    if (!D) D = this._demand();
                    if (!this._wants(st, id, D)) continue;
                }
                if (draft) { var key = st.mix ? st.i * 8 + 1 + this._mixSlot(st, id) : st.i * 8; draft[key] = (draft[key] || 0) + 1; }
                return st;
            }
            if (gate) return null;
        }
        return null;
    };
    P.cookDur = function (st, id) {
        var lvl = Math.max(1, Math.min(5, this.tool[st.id] || 1));
        return this.S.procs[id].t / Math.max(0.01, this.S.cookSpeed || 1) / K.TOOL_MULT[lvl - 1];
    };
    P._mixDur = function (st, R) {
        var lvl = Math.max(1, Math.min(5, this.tool[st.id] || 1));
        return R.t / Math.max(0.01, this.S.cookSpeed || 1) / K.TOOL_MULT[lvl - 1];
    };
    P._stLand = function (st, id) {
        if (st.mix) {
            var k = this._mixSlot(st, id);
            st.arr[k]--;
            st.in[k] = id;
            st.heldAt[k] = this.t;
            this.emit('stHold', { st: st, slot: k, id: id });
            this._mixTry(st);
            return;
        }
        st.arriving--;
        var job = { in: id, out: this.S.procs[id].out, dur: this.cookDur(st, id), el: 0, done: false };
        st.jobs.push(job);
        this.emit('stIn', { st: st, job: job });
    };
    /** Trạm ghép đủ mọi ô + rảnh -> bắt đầu việc theo công thức khớp (job.in = đầu vào chính để vẽ, job.ins = cả bộ). */
    P._mixTry = function (st) {
        if (!st.mix || st.jobs.length >= st.cap) return;
        var k, r;
        for (k = 0; k < st.in.length; k++) if (!st.in[k]) return;
        for (r = 0; r < st.mix.length; r++) {
            var R = st.mix[r], ok = true;
            for (k = 0; k < R.in.length; k++) if (R.in[k] !== st.in[k]) { ok = false; break; }
            if (!ok) continue;
            var main = R.main === undefined ? R.in.length - 1 : R.main;
            var job = { in: st.in[main], ins: st.in.slice(), out: R.out, dur: this._mixDur(st, R), el: 0, done: false };
            for (k = 0; k < st.in.length; k++) { st.in[k] = null; st.heldAt[k] = 0; }
            st.jobs.push(job);
            this.emit('stIn', { st: st, job: job });
            return;
        }
    };
    /** Tiệm có cổng cầu: đồ giữ trong ô trạm ghép mà không đơn nào cần nữa, giữ lâu, lưới còn rộng -> trả xuống lưới
     *  (khỏi chiếm ô cho món đang cần; bộ kéo lưới sẽ lấy lại khi có cầu). */
    P._mixEvict = function (st, D) {
        for (var k = 0; k < st.in.length; k++) {
            var id = st.in[k];
            if (!id || this.t - st.heldAt[k] < K.EVICT_T || this._wants(st, id, D)) continue;
            if (this.freeCells() < K.EVICT_FREE) return;
            var cell = this._scanCell();
            if (!cell) return;
            cell.res = 1;
            st.in[k] = null;
            this._fly(id, { k: 'st', i: st.i, slot: k }, { k: 'cell', ref: cell }, 0);
            this.emit('stEvict', { st: st, slot: k, id: id });
        }
    };
    P._stTick = function (gdt) {
        var D = null;
        for (var i = 0; i < this.st.length; i++) {
            var st = this.st[i], j;
            for (j = 0; j < st.jobs.length; j++) {
                var job = st.jobs[j];
                if (job.done) continue;
                job.el += gdt;
                if (job.el >= job.dur) { job.done = true; this.emit('cooked', { st: st, job: job }); this._stRelease(st, job); }
            }
            st.retryT -= gdt;
            if (st.retryT <= 0) {
                st.retryT = K.RETRY;
                for (j = st.jobs.length - 1; j >= 0; j--) if (st.jobs[j].done) this._stRelease(st, st.jobs[j]);
                if (st.mix && this.S.demand) { if (!D) D = this._demand(); this._mixEvict(st, D); }
            }
            if (st.mix && st.jobs.length < st.cap) this._mixTry(st);
        }
    };
    /** Kết quả đi đâu: kệ -> trạm kế -> ô lưới (thứ tự quét) -> đổi chỗ với nguyên liệu sống -> nằm chờ [3.1.7, 3.3.3]. */
    P._stRelease = function (st, job) {
        var id = job.out, from = { k: 'st', i: st.i }, p = this._shelfTake(id);
        if (p) { this._dropJob(st, job); this._fly(id, from, { k: 'plate', ref: p }, 0); return true; }
        var nx = this._stClaim(id, null);
        // trạm nhận QUA KHAY (viaGrid; 24/11 anh "xay cà phê xong không cho lên khay mà lại bay vào máy"): thành phẩm trạm
        // trước hạ xuống khay trước, trạm sau kéo từ khay như mọi món; khay đầy mới chuyền thẳng (khỏi kẹt)
        if (nx && nx.viaGrid && this._scanCell()) nx = null;
        if (nx) { this._stBook(nx, id); this._dropJob(st, job); this._fly(id, from, { k: 'st', ref: nx }, 0); return true; }
        var cell = this._scanCell();
        if (cell) { cell.res = 1; this._dropJob(st, job); this._fly(id, from, { k: 'cell', ref: cell }, 0); return true; }
        var raw = this._swapRaw(st);
        if (raw) {
            var rid = raw.item.id;
            raw.item = null; raw.res = 1;
            this._dropJob(st, job);
            this._stBook(st, rid);
            this._fly(rid, { k: 'cell', i: raw.i }, { k: 'st', ref: st }, 0);
            this._fly(id, from, { k: 'cell', ref: raw }, 0);
            return true;
        }
        if (!job.owed) { job.owed = true; this.emit('jam', { st: st, job: job }); }
        return false;
    };
    P._dropJob = function (st, job) { var k = st.jobs.indexOf(job); if (k >= 0) st.jobs.splice(k, 1); };
    P._swapRaw = function (st) {
        var D = null;
        for (var i = 0; i < this.cells.length; i++) {
            var c = this.cells[i];
            if (!c.item || c.lock || c.cont || !this._stAccepts(st, c.item.id)) continue;
            if (st.mix && this._stRoom(st, c.item.id, null) < 1) continue;
            if (this.S.demand) { if (!D) D = this._demand(); if (!this._wants(st, c.item.id, D)) continue; }
            return c;
        }
        return null;
    };
    /** Trạm rảnh tự kéo món từ lưới, ưu tiên món ra mảnh đang thiếu [3.2.6]; trạm ghép ưu tiên món làm đủ bộ; tiệm cổng
     *  cầu chỉ kéo món đang cần. */
    P._feedTick = function (gdt) {
        var D = null, gate = !!this.S.demand;
        for (var i = 0; i < this.st.length; i++) {
            var st = this.st[i];
            st.feedT -= gdt;
            if (st.feedT > 0) continue;
            st.feedT = K.FEED_POLL;
            if (!st.mix && this._stFree(st) < 1) continue;
            var best = null, bestR = -1, bestD = 9, miss = 0, k;
            if (st.mix) {
                if (st.jobs.length >= st.cap) continue;
                for (k = 0; k < st.in.length; k++) if (!st.in[k] && !st.arr[k]) miss++;
                if (!miss) continue;
            }
            for (var j = 0; j < this.cells.length; j++) {
                var c = this.cells[j];
                if (!c.item || c.lock || !this._stAccepts(st, c.item.id) || this._stRoom(st, c.item.id, null) < 1) continue;
                if (!D) D = this._demand();
                var fin = this._finalOf(c.item.id), r = D.need[fin] > 0 ? 1 : 0, d = Math.abs(c.x - st.x);
                if (st.mix) {
                    if (!this._wants(st, c.item.id, D)) { if (gate) continue; r -= 2; }
                    else r += 1;
                    if (miss === 1) r += 2;                  // ô cuối: đủ bộ là nấu ngay
                } else if (gate && !this._wants(st, c.item.id, D)) continue;
                if (r > bestR || (r === bestR && d < bestD)) { best = c; bestR = r; bestD = d; }
            }
            if (!best) continue;
            var id = best.item.id;
            best.item = null;
            this._stBook(st, id);
            this._fly(id, { k: 'cell', i: best.i }, { k: 'st', ref: st }, 0);
        }
    };
    /** Mảnh cuối mà id dẫn tới: theo chuỗi procs; đầu vào trạm ghép (không phải mảnh khách gọi thẳng) chỉ ra một kết
     *  quả thì là kết quả đó, nhiều kết quả thì giữ chính nó. */
    P._finalOf = function (id) {
        var g = 0;
        while (this.S.procs[id] && g++ < 8) id = this.S.procs[id].out;
        var S = this.S;
        if (S.mixIn && S.mixIn[id] && !S.servable[id] && S.mixFinal[id]) return S.mixFinal[id];
        return id;
    };
    /** Mảnh còn thiếu của các đơn mở (khách đang gọi), trừ phần đĩa đã có / đang bay tới. Mảnh ghép còn thiếu (sau khi
     *  trừ phần bếp đang có) mở rộng thành nhu cầu từng đầu vào (bộ kéo lưới / bot biết cần cốc + bột cà phê). */
    P._needMap = function () {
        var m = {}, cs = this.ordering, i, j, k;
        for (i = 0; i < cs.length; i++) {
            if (cs[i].state !== 'ready') continue;
            for (j = 0; j < cs[i].orders.length; j++) {
                var left = this.orderLeft(cs[i], j);
                for (k in left) if (left.hasOwnProperty(k) && left[k] > 0) m[k] = (m[k] || 0) + left[k];
            }
        }
        var MO = this.S.mixOut;
        if (MO) {
            var sup = null;
            for (k in MO) {
                if (!MO.hasOwnProperty(k) || !(m[k] > 0)) continue;
                if (!sup) sup = this._supply(true);
                var res = m[k] - (sup[k] || 0), R = MO[k][0];
                if (res <= 0) continue;
                for (i = 0; i < R.in.length; i++) {
                    var held = 0;
                    for (j = 0; j < this.st.length; j++) if (this.st[j].mix && this.st[j].id === R.st && this.st[j].in[i] === R.in[i]) held = 1;
                    // cần CHÍNH đầu vào (ice cho máy xay), không phải mảnh cuối của nó (shaved) — 18/11: máy bào "cần" nên cướp
                    // viên đá của máy xay, sinh tố không bao giờ xong
                    var inp = R.in[i], add = Math.max(0, res - held);
                    if (add > 0 && inp !== k) m[inp] = (m[inp] || 0) + add;
                }
            }
        }
        return m;
    };
    // ===================================================================================== lưới [4.1]
    P._cellFree = function (c) { return !c.item && !c.res && !c.lock && !c.cont; };
    P.freeCells = function () { var n = 0; for (var i = 0; i < this.cells.length; i++) if (this._cellFree(this.cells[i])) n++; return n; };
    P._scanOrder = function () {                           // cột 0 -> 4, mỗi cột trên -> dưới
        var out = [];
        for (var cx = 0; cx < K.GC; cx++) for (var cy = 0; cy < K.GR; cy++) out.push(this.cells[cy * K.GC + cx]);
        return out;
    };
    P._scanCell = function () {
        var s = this._scanOrder();
        for (var i = 0; i < s.length; i++) if (this._cellFree(s[i])) return s[i];
        return null;
    };
    P._nearCell = function (x) {                           // món từ băng rơi vào ô gần nhất
        var s = this._scanOrder(), best = null, bd = 9;
        for (var i = 0; i < s.length; i++) {
            if (!this._cellFree(s[i])) continue;
            var d = Math.abs(s[i].x - x) + (s[i].cy === 1 ? 0.001 : 0);
            if (d < bd) { bd = d; best = s[i]; }
        }
        return best;
    };
    P._cellLand = function (cell, id) { cell.res = 0; cell.item = { id: id }; this.emit('cellIn', { cell: cell }); };
    P._serveScan = function () {                           // kệ quét lưới + túi mỗi 0,4 s [5]
        for (var q = 0; q < this.plates.length; q++) this._checkFull(this.plates[q]);
        for (var i = 0; i < this.cells.length; i++) {
            var c = this.cells[i];
            if (!c.item || c.lock) continue;
            var p = this._shelfTake(c.item.id);
            if (!p) continue;
            var id = c.item.id;
            c.item = null;
            this._fly(id, { k: 'cell', i: c.i }, { k: 'plate', ref: p }, 0);
        }
    };
    P._contTick = function (gdt) {                          // túi SaveMe / hộp StackBox nhả dần [8.4.5]
        for (var i = 0; i < this.cells.length; i++) {
            var c = this.cells[i], ct = c.cont;
            if (!ct) continue;
            ct.t -= gdt;
            if (ct.t > 0) continue;
            ct.t = K.CONT_STEP;
            for (var j = 0; j < ct.items.length; j++) {
                var id = ct.items[j], p = this._shelfTake(id), to = null;
                if (p) to = { k: 'plate', ref: p };
                else {
                    var st = this._stClaim(id, null);
                    if (st) { this._stBook(st, id); to = { k: 'st', ref: st }; }
                }
                if (!to) continue;
                ct.items.splice(j, 1);
                this._fly(id, { k: 'cont', i: c.i }, to, 0);
                break;
            }
            if (!ct.items.length) { c.cont = null; this.emit('contEnd', { cell: c }); }
        }
    };

    // ===================================================================================== nhà cho cả lô [3.1.2, 3.1.3]
    /** Kế hoạch cho cả lô: kệ / trạm / ô. Bảng cầu D tính MỘT lần rồi cộng dồn phần lô đã chiếm (_draftSup) — _release phải
     *  làm y hệt (cùng D, cùng thứ tự) để số ô dùng thật = số ô đã đếm ở đây (18/11: lava sập vì _release tính lại D sau
     *  mỗi đường bay -> đơn vị thứ 2 cùng loại hết "cần" -> rơi xuống lưới không còn ô). */
    P.homeFor = function (ids) {
        var T = this._shelfDraft(), draft = {}, D = this._demand(), cells = 0, plan = [], tg = [];
        for (var i = 0; i < ids.length; i++) {
            var st, r = this._shelfTrial(T, ids[i]);
            if (r) { plan.push('shelf'); tg.push({ ti: r.ti }); }
            else if ((st = this._stClaim(ids[i], draft, D))) { plan.push('st'); tg.push({ st: st }); this._draftSup(D, st, ids[i]); }
            else { plan.push('cell'); tg.push({}); cells++; }
        }
        var ok = cells <= this.freeCells();
        return { ok: ok, cells: cells, gridFull: !ok, plan: plan, tg: tg, T: T };
    };
    /** Một đơn vị id đã nhắm vào trạm st: cộng vào bảng cầu như _supply(true) đếm đường bay tới trạm. */
    P._draftSup = function (D, st, id) {
        var r = st.mix ? id : this._results(st, id)[0];
        D.sup[r] = (D.sup[r] || 0) + 1;
    };

    // ===================================================================================== bay
    P._fly = function (id, from, to, delay, extra) {
        var f = { id: this.seq++, p: id, from: from, to: to, t0: this.t + (delay || 0), dur: to.k === 'lock' ? K.KEY_FLY : K.FLY };
        if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) f[k] = extra[k];
        this.fl.push(f);
        this.emit('fly', { f: f });
        return f;
    };
    P._flyTick = function () {
        for (var i = 0; i < this.fl.length; i++) {
            var f = this.fl[i];
            if (this.t < f.t0 + f.dur) continue;
            this.fl.splice(i--, 1);
            var to = f.to;
            if (to.k === 'plate') this._plateLand(to.ref, f.p);
            else if (to.k === 'st') this._stLand(to.ref, f.p);
            else if (to.k === 'cell') this._cellLand(to.ref, f.p);
            else if (to.k === 'lock') this._keyLand(to.ref);
            this.emit('land', { f: f });
        }
    };

    // ===================================================================================== chạm [2.2, 3.1]
    /** Trả 'ok' | 'blocked' | 'frozen' | 'chain' | 'noroom'. */
    P.tap = function (slotId) {
        var s = this.slotById(slotId);
        if (!s || this.state !== 'play' || this.alert.on || s.busy) return 'blocked';
        if (this.gate && !this.gate(s)) return 'blocked';
        var any = this.pickAny;
        if (any) { if (s.row >= K.PICKANY_ROWS) return 'blocked'; }
        else if (s.row !== 0 || !this.settled(s)) return 'blocked';
        if (s.frz >= 1) { this.emit('bump', { slot: s, why: 'frozen' }); return 'frozen'; }
        var ch = this._chainOf(s);
        if (ch) {
            if (this._chainFrozen(s) || (!any && !this._chainReady(ch)) || (any && ch.members.length < ch.size)) {
                this.emit('bump', { slot: s, why: 'chain' });
                return 'chain';
            }
        }
        var batch = this._batch(s), ids = this._units(batch), h = this.homeFor(ids);
        if (!h.ok) {
            for (var b = 0; b < batch.length; b++) this.emit('bump', { slot: batch[b], why: 'noroom' });
            if (h.gridFull) this.emit('gridFull', {});
            return 'noroom';
        }
        var used = this._release(batch, any, h);
        if (K.STRICT && used.cells > h.cells) {                 // dùng NHIỀU ô hơn kế hoạch = lỗi (ít hơn: kệ nhận thêm, vô hại)
            throw new Error('BPCore: homeFor lech _release: ke hoach ' + h.plan.join(',') + ' (' + h.cells + ' o) / thuc thi ' +
                            used.plan.join(',') + ' (' + used.cells + ' o) ids ' + ids.join(','));
        }
        if (any) { this.pickAny = false; this.hold = Math.max(0, this.hold - 1); this.emit('pickEnd', {}); }
        else this._thaw(batch);
        return 'ok';
    };
    /** Thả lô xuống: đi ĐÚNG kế hoạch h (homeFor cùng lô, cùng thứ tự _units) — kệ theo đĩa nháp, trạm đã chọn, ô trống;
     *  không có h (gọi lẻ) thì tính lại như cũ. */
    P._release = function (batch, any, h) {
        var k = 0, i, j, n, D = this._demand(), used = { cells: 0, plan: [] }, u = 0;
        for (i = 0; i < batch.length; i++) {
            var s = batch[i], x = (s.col + s.w / 2) / this.N;
            for (j = 0; j < s.items.length; j++) for (n = 0; n < s.items[j].n; n++) {
                var id = s.items[j].id, from = { k: 'belt', x: x, row: s.row }, to = null, g = h && h.tg[u++], p = null, st = null;
                if (g && g.ti !== undefined) p = this._shelfTakeAt(h.T, g.ti, id);
                else if (g && g.st) { st = g.st; if (this._stRoom(st, id) < 1) st = null; }
                else if (!g) p = this._shelfTake(id);
                if (p) { to = { k: 'plate', ref: p }; used.plan.push('shelf'); }
                else {
                    if (!st && !(g && !g.st && g.ti === undefined)) st = this._stClaim(id, null, D);
                    if (st) { this._stBook(st, id); this._draftSup(D, st, id); to = { k: 'st', ref: st }; used.plan.push('st'); }
                    else {
                        var c = this._nearCell(x);
                        if (c) { c.res = 1; to = { k: 'cell', ref: c }; used.plan.push('cell'); used.cells++; }
                        else {
                            // không còn ô (kế hoạch lệch): tools ném lỗi để bắt; trong game bỏ đơn vị này thay vì sập
                            if (K.STRICT) throw new Error('BPCore: _release khong con o cho ' + id + ' (ke hoach lech homeFor)');
                            used.plan.push('drop');
                            this.emit('bug', { why: 'nocell', id: id });
                        }
                    }
                }
                if (to) this._fly(id, from, to, k * K.STEP);
                k++;
            }
            if (s.key >= 0) this._keyOut(s, x);
            this._removeSlot(s);
            this.emit('pick', { slot: s, any: !!any });
        }
        return used;
    };
    P._removeSlot = function (s) {
        var k = this.slots.indexOf(s);
        if (k >= 0) this.slots.splice(k, 1);
        if (s.chain && this.chains[s.chain]) {
            var ch = this.chains[s.chain], m = ch.members.indexOf(s);
            if (m >= 0) ch.members.splice(m, 1);
            ch.size--;
            if (ch.size <= 1 || !ch.members.length) {
                for (var i = 0; i < ch.members.length; i++) ch.members[i].chain = 0;
                delete this.chains[s.chain];
            }
        }
    };
    P._thaw = function (batch) {                            // làn kề trái / phải mất 1 lượt băng [2.3.1]
        var cols = {}, i;
        for (i = 0; i < batch.length; i++) {
            var s = batch[i];
            if (s.col - 1 >= 0) cols[s.col - 1] = 1;
            if (s.col + s.w < this.N) cols[s.col + s.w] = 1;
        }
        for (var c in cols) {
            if (!cols.hasOwnProperty(c)) continue;
            var f = this.frontAt(+c);
            if (f && f.frz > 0) { f.frz--; this.emit('thaw', { slot: f }); }
        }
    };
    P._keyOut = function (s, x) {                          // chìa bay tới ô khoá màu [2.5.3]
        var best = null;
        for (var i = 0; i < this.cells.length; i++) {
            var L = this.cells[i].lock;
            if (!L || L.t !== 'c' || L.c !== s.key || L.un < 1) continue;
            if (!best || L.un < best.lock.un) best = this.cells[i];
        }
        if (!best) return;
        best.lock.un--;
        this._fly('key' + s.key, { k: 'belt', x: x, row: s.row }, { k: 'lock', ref: best }, 0);
    };
    P._keyLand = function (cell) {
        var L = cell.lock;
        if (!L || L.t !== 'c') return;
        L.shown--;
        this.emit('lockTick', { cell: cell });
        if (L.shown <= 0) { cell.lock = null; this.emit('unlock', { cell: cell }); }
    };
    /** Bó này chạm được không (để view sáng / tối, bot chọn nước). */
    P.canTap = function (s) {
        if (this.state !== 'play' || this.alert.on || s.busy || s.frz >= 1) return false;
        if (this.pickAny) { if (s.row >= K.PICKANY_ROWS) return false; }
        else if (s.row !== 0 || !this.settled(s)) return false;
        var ch = this._chainOf(s);
        if (ch && (this._chainFrozen(s) || (!this.pickAny && !this._chainReady(ch)))) return false;
        return true;
    };

    // ===================================================================================== khách [6.1]
    P._custTick = function (rdt) {
        var i, c;
        if (this.nextC < this.cust.length && this.cust[this.nextC].kind !== 2 && this.waiting.length < K.WAITING
            && this.rt - this.lastWait >= K.WAIT_GAP) {
            c = this.cust[this.nextC++];
            c.state = 'wait';
            this.waiting.push(c);
            this.lastWait = this.rt;
            this.emit('custQueue', { cust: c });
        }
        if (this.nextC < this.cust.length && this.cust[this.nextC].kind === 2 && !this.waiting.length && !this.ordering.length) {
            c = this.cust[this.nextC++];                   // boss gọi món một mình
            this._admit(c, K.WALK + K.BOSS_REVEAL);
        }
        while (this.waiting.length && this.ordering.length < K.ORDERING && !this._orderingBoss()) {
            var used = 0;
            for (i = 0; i < this.ordering.length; i++) used += this.ordering[i].orders.length;
            if (used + this.waiting[0].orders.length > K.BOARD && this.ordering.length) break;
            this._admit(this.waiting.shift(), K.WALK);
        }
        for (i = 0; i < this.ordering.length; i++) {
            c = this.ordering[i];
            if (c.state === 'walk' && this.rt >= c.readyAt) { c.state = 'ready'; this.emit('custReady', { cust: c }); }
            else if (c.state === 'ready' && this._timed(c) && this.hold <= 0 && !this.rush && this.state === 'play') {
                c.el += rdt;
                var rem = Math.max(0, 1 - c.el / c.wait) * 100, emo = 3;
                for (var e = 0; e < K.EMO_THR.length; e++) if (rem <= K.EMO_THR[e]) { emo = e; break; }
                if (emo !== c.emo) { c.emo = emo; this.emit('emo', { cust: c }); }
                if (c.el >= c.wait) { c.state = 'timeout'; this.emit('timeout', { cust: c }); this._askSaveMe('time'); }
            } else if (c.state === 'leave' && this.rt >= c.leaveAt) {
                this.ordering.splice(i--, 1);
                c.state = 'gone';
                var cost = 0;
                for (var o = 0; o < c.orders.length; o++) for (var q = 0; q < c.orders[o].p.length; q++) cost += this.S.price[c.orders[o].p[q]] || 0;
                cost = Math.floor(cost * K.EMO_PCT[Math.max(1, c.emo)] / 100);
                this.coins += cost;
                this.emit('pay', { cust: c, coins: cost });
            }
        }
        if (this.nextC >= this.cust.length && !this.waiting.length && !this.ordering.length && this.state === 'play') this._win();
    };
    P._orderingBoss = function () { for (var i = 0; i < this.ordering.length; i++) if (this.ordering[i].kind === 2) return true; return false; };
    P._admit = function (c, walk) {
        c.state = 'walk';
        c.readyAt = this.rt + walk;
        c.el = 0; c.emo = 3;
        this.ordering.push(c);
        this.emit('custIn', { cust: c });
    };
    P.custLeft = function () { return this.cust.length - this.nextC + this.waiting.length + this.ordering.length; };

    // ===================================================================================== kẹt / cảnh báo [2.9, 4.1.7]
    P._kitchenBusy = function () {
        for (var i = 0; i < this.st.length; i++) {
            var st = this.st[i], j;
            if (st.arriving > 0) return true;
            if (st.mix) for (j = 0; j < st.arr.length; j++) if (st.arr[j] > 0) return true;
            for (j = 0; j < st.jobs.length; j++) if (!st.jobs[j].done) return true;
        }
        return false;
    };
    P._cookingForShelf = function () {
        var T = this._shelfDraft();
        for (var i = 0; i < this.st.length; i++) for (var j = 0; j < this.st[i].jobs.length; j++) {
            var job = this.st[i].jobs[j];
            if (!job.done && this._shelfTrial(T, job.out)) return true;
        }
        return false;
    };
    P._gridItemHasMove = function () {
        var T = this._shelfDraft(), i, j;
        for (i = 0; i < this.cells.length; i++) {
            var c = this.cells[i], list = [];
            if (c.lock) continue;
            if (c.item) list.push(c.item.id);
            if (c.cont) list = list.concat(c.cont.items);
            for (j = 0; j < list.length; j++) {
                if (this._shelfTrial(T, list[j])) return true;
                if (this._stClaim(list[j], null)) return true;
            }
        }
        return false;
    };
    P.freeableBySaveMe = function () {                     // LevelInfo::CountCellsFreeableBySaveMe [2.10.2]
        var free = 0, col = 0, bag = false;
        for (var i = 0; i < this.cells.length; i++) {
            var c = this.cells[i];
            if (this._cellFree(c)) free++;
            else if (c.item && !c.lock) col++;
            if (c.cont && c.cont.kind === 'bag') bag = true;
        }
        return Math.max(0, free + col + (bag ? 0 : -1));
    };
    P._classify = function () {                            // ConveyorStuckAlert::Classify [2.9.1]
        if (this._cookingForShelf()) return 'none';
        var minCells = 1e9, front = 0, i;
        for (i = 0; i < this.slots.length; i++) {
            var s = this.slots[i];
            if (s.row !== 0) continue;
            front++;
            var ch = this._chainOf(s);
            if (this._chainFrozen(s) || (ch && !this._chainReady(ch))) continue;
            if (s.busy || !this.settled(s)) return 'none';
            var h = this.homeFor(this._units(this._batch(s)));
            if (h.ok) return 'none';
            minCells = Math.min(minCells, h.cells);
        }
        if (!front) return 'none';
        if (minCells < 1e9 && minCells <= this.freeableBySaveMe()) return 'slots';
        return 'move';
    };
    P._hasMove = function () {
        for (var i = 0; i < this.slots.length; i++) {
            var s = this.slots[i];
            if (!this.canTap(s) || this.pickAny) continue;
            if (this.homeFor(this._units(this._batch(s))).ok) return true;
        }
        return false;
    };
    P._alertTick = function (gdt) {
        var A = this.alert, free = this.freeCells();
        var busy = this.fl.length > 0 || this.hold > 0 || this._kitchenBusy() || this._leaving();
        this._drainTick(gdt, busy || free === 0);
        if (this.verdict === 'move' && free !== 0 && !busy && !this._gridItemHasMove()) {
            if (A.dlSince < 0) A.dlSince = this.t;
            A.on = true;
            if (this.t - A.dlSince >= K.DEADLOCK_DELAY) { A.dlSince = -1; A.on = false; this._askSaveMe('move'); }
            return;
        }
        A.dlSince = -1;
        var stuck = (free === 0 && !this.beltHasMove) || this.verdict === 'slots';
        if (free > K.WARN_FREE && this.verdict !== 'slots') { this._alertOff(); return; }
        if (!stuck || busy) {
            if (A.on) this.emit('alert', { on: false });
            A.on = false; A.since = -1; A.count = 0;
            A.warn = free <= K.WARN_FREE;
            return;
        }
        A.warn = true;
        if (A.since < 0) A.since = this.t;
        if (this.t - A.since < K.ALERT_DELAY) return;
        if (!A.on) { A.on = true; A.count = 0; this.emit('alert', { on: true }); }
        A.count += gdt;
        if (A.count >= K.ALERT_DUR) { this._alertOff(); this._askSaveMe('slots'); }
    };
    P._alertOff = function () {
        var A = this.alert;
        if (A.on) this.emit('alert', { on: false });
        A.on = false; A.warn = false; A.since = -1; A.count = 0;
    };
    P._leaving = function () { for (var i = 0; i < this.ordering.length; i++) if (this.ordering[i].state === 'leave') return true; return false; };

    /** Băng cạn mà đơn còn thiếu: nạp lại đúng nguyên liệu thô còn thiếu [2.9.3]. */
    P._drainTick = function (gdt, busy) {
        var D = this.drain;
        if (busy || !this.beltDrained() || this._allServedOrPlanned() || this._gridItemHasMove()) { D.since = -1; return; }
        if (D.n >= K.DRAIN_MAX) return;
        var plan = this._missingRaw(), key = plan.join(',');
        if (D.since < 0 || key !== D.plan) { D.since = this.t; D.plan = key; return; }
        if (this.t - D.since < K.DRAIN_DELAY) return;
        D.since = -1;
        if (!plan.length) return;
        D.n++;
        var live = [], i;
        for (i = 0; i < this.N; i++) live.push(i);
        for (i = 0; i < plan.length; i++) {
            var col = live[i % live.length];
            this.pend[col].push({ items: [{ id: plan[i], n: 1 }], w: 1, h: 1, dr: 999 + i, frz: 0, hid: false, key: -1, chain: 0, csize: 0 });
        }
        this.emit('refill', { ids: plan });
    };
    P._allServedOrPlanned = function () {
        for (var i = 0; i < this.cust.length; i++) {
            var c = this.cust[i];
            if (c.state === 'gone' || c.state === 'leave') continue;
            for (var j = 0; j < c.orders.length; j++) if (!c.orders[j].done) return false;
        }
        return true;
    };
    /** Nguyên liệu thô cần thêm để làm xong mọi đơn chưa giao, sau khi trừ mọi thứ đang có trong bếp. */
    /** Mảnh h còn có thể thành mảnh q (chính nó hoặc theo chuỗi procs; mảnh ghép: là một đầu vào của công thức ra q). */
    P._canBecome = function (h, q) {
        var g = h, n = 0;
        while (g && n++ < 8) { if (g === q) return true; g = this.S.procs[g] ? this.S.procs[g].out : null; }
        return false;
    };
    /** Nguyên liệu thô còn THIẾU để xong mọi đơn (tiếp tế khi băng cạn): ghép theo MẢNH — mảnh cần (đơn còn thiếu; mảnh ghép
     *  chưa có thì cần từng đầu vào công thức) với mảnh đang có (lưới / túi / việc / ô trạm ghép / đang bay) theo "có thể
     *  thành"; 18/11: tính theo đơn vị thô thì 'shaved' trên lưới che mất 'ice' của sinh tố -> không tiếp tế -> kẹt. */
    P._missingRaw = function () {
        var need = [], have = [], i, j, k, n, S = this.S, MO = S.mixOut || {};
        for (i = 0; i < this.cells.length; i++) {
            if (this.cells[i].item) have.push(this.cells[i].item.id);
            if (this.cells[i].cont) for (j = 0; j < this.cells[i].cont.items.length; j++) have.push(this.cells[i].cont.items[j]);
        }
        for (i = 0; i < this.st.length; i++) {
            for (j = 0; j < this.st[i].jobs.length; j++) have.push(this.st[i].jobs[j].out);
            if (this.st[i].mix) for (j = 0; j < this.st[i].in.length; j++) if (this.st[i].in[j]) have.push(this.st[i].in[j]);
        }
        for (i = 0; i < this.fl.length; i++) if (this.fl[i].to.k !== 'lock') have.push(this.fl[i].p);
        for (i = 0; i < this.cust.length; i++) {
            var c = this.cust[i];
            for (j = 0; j < c.orders.length; j++) {
                if (c.orders[j].done) continue;
                var left = this.orderLeft(c, j);
                for (k in left) if (left.hasOwnProperty(k)) for (n = 0; n < left[k]; n++) need.push(k);
            }
        }
        var out = [], self = this;
        function take(q) {                                   // lấy một mảnh đang có thành được q; không có -> false
            for (var a = 0; a < have.length; a++) if (self._canBecome(have[a], q)) { have.splice(a, 1); return true; }
            return false;
        }
        for (i = 0; i < need.length; i++) {
            k = need[i];
            if (take(k)) continue;
            if (MO[k]) {                                     // mảnh ghép: cần từng đầu vào
                var R = MO[k][0];
                for (j = 0; j < R.in.length; j++) if (!take(R.in[j])) out.push(rawOfPiece(S, R.in[j]));
            } else out.push(rawOfPiece(S, k));
        }
        return out.sort();
    };

    // ===================================================================================== SaveMe [8.2]
    P._askSaveMe = function (kind) {
        if (this.state !== 'play') return;
        this.state = 'saveme';
        this.saveme = { kind: kind, gems: K.SAVE_GEMS[Math.min(this.saveCount, K.SAVE_GEMS.length - 1)] };
        this.endReason = kind === 'time' ? 5 : (kind === 'slots' ? 6 : 7);
        this.emit('saveme', { kind: kind });
    };
    P.declineSaveMe = function () {
        if (this.state !== 'saveme') return;
        this.state = 'lose';
        this.emit('lose', { reason: this.endReason });
    };
    P.applySaveMe = function () {
        if (this.state !== 'saveme') return;
        var kind = this.saveme.kind;
        this.saveCount++;
        this.state = 'play';
        this.saveme = null;
        this.endReason = 0;
        this.alert.on = false; this.alert.since = -1; this.alert.count = 0; this.alert.dlSince = -1;
        if (kind === 'slots') this._bagAll();
        else if (kind === 'move') this._unstick();
        else {
            for (var i = 0; i < this.ordering.length; i++) {
                var c = this.ordering[i];
                if (c.state === 'timeout') c.state = 'ready';
                if (this._timed(c)) { c.el = 0; c.emo = 3; }
            }
        }
        this.verdict = 'none';
        this.emit('saved', { kind: kind });
    };
    /** Gom mọi món trên lưới vào một túi đặt ở một ô; túi nhả dần lên kệ / trạm [8.4.4]. */
    P._bagAll = function () {
        var s = this._scanOrder().reverse(), items = [], at = null, i;
        for (i = 0; i < s.length; i++) {
            var c = s[i];
            if (!c.item || c.lock || c.cont) continue;
            items.push(c.item.id);
            this.emit('toBag', { cell: c, id: c.item.id });
            c.item = null;
            at = c;
        }
        if (!at) at = this._scanCell();
        if (!at) return;
        at.cont = { kind: 'bag', items: items, t: K.CONT_STEP };
        this.emit('bag', { cell: at });
    };
    /** Gỡ bế tắc băng: tan băng hàng trước, xoay bó dùng được lên trước, cắt dây, tách bó... [8.3.1] */
    P._unstick = function () {
        var col, i;
        if (this._usableFront()) return;
        var n = 0;
        for (i = 0; i < this.slots.length; i++) if (this.slots[i].row === 0 && this.slots[i].frz > 0) { this.slots[i].frz = 0; n++; this.emit('thaw', { slot: this.slots[i], all: true }); }
        if (n > 0 && this._usableFront()) return;
        for (var pass = 0; pass < 2; pass++) for (col = 0; col < this.N; col++) if (this._rotateUsable(col, pass === 0)) return;
        for (col = 0; col < this.N; col++) {
            var f = this.frontAt(col);
            if (f && f.chain && this.homeFor(this._units([f])).ok) { this._breakChain(f); return; }
        }
        for (col = 0; col < this.N; col++) {
            var f2 = this.frontAt(col);
            if (!f2 || f2.chain || f2.w > 1 || f2.key >= 0) continue;
            var tot = 0;
            for (i = 0; i < f2.items.length; i++) tot += f2.items[i].n;
            if (tot >= 2 && this.homeFor([f2.items[0].id]).ok) { this._split(f2); return; }
        }
        var cands = [];
        for (i = 0; i < this.slots.length; i++) if (this.slots[i].row >= 1) cands.push(this.slots[i]);
        while (cands.length) {
            var k = this.rng.int(cands.length), c = cands.splice(k, 1)[0];
            c.frz = 0;
            if (this._rotateToFront(c)) return;
        }
    };
    P._usableFront = function () {
        for (var col = 0; col < this.N; col++) {
            var f = this.frontAt(col);
            if (!f || this._chainFrozen(f)) continue;
            var ch = this._chainOf(f);
            if (ch && !this._chainReady(ch)) continue;
            if (this.homeFor(this._units(this._batch(f))).ok) return true;
        }
        return false;
    };
    P._rotateUsable = function (col, singleOnly) {
        for (var row = 1; row < K.ROWS; row++) {
            var s = null;
            for (var i = 0; i < this.slots.length; i++) {
                var x = this.slots[i];
                if (x.row === row && x.col <= col && col < x.col + x.w) { s = x; break; }
            }
            if (!s || s.chain || (singleOnly && (s.items.length > 1 || s.w > 1 || s.h > 1))) continue;
            if (this.homeFor(this._units([s])).ok && this._rotateToFront(s)) { s.frz = 0; return true; }
        }
        return false;
    };
    /** Đưa slot lên hàng 0, các slot phía trước trong cùng cột (gồm slot rộng nối cột) lùi xuống [8.3.1]. */
    P._rotateToFront = function (target) {
        if (target.row < 1) return false;
        var cols = {}, c, i, changed = true;
        for (c = target.col; c < target.col + target.w; c++) cols[c] = 1;
        while (changed) {                                    // bao đóng qua slot rộng ở hàng 0..target.row-1
            changed = false;
            for (i = 0; i < this.slots.length; i++) {
                var s = this.slots[i];
                if (s === target || s.row >= target.row) continue;
                var hit = false;
                for (c = s.col; c < s.col + s.w; c++) if (cols[c]) hit = true;
                if (!hit) continue;
                for (c = s.col; c < s.col + s.w; c++) if (!cols[c]) { cols[c] = 1; changed = true; }
            }
        }
        var ahead = [];
        for (i = 0; i < this.slots.length; i++) {
            var s2 = this.slots[i];
            if (s2 === target || s2.row >= target.row) continue;
            var in2 = false;
            for (c = s2.col; c < s2.col + s2.w; c++) if (cols[c]) in2 = true;
            if (!in2) continue;
            if (s2.busy) return false;
            ahead.push(s2);
        }
        for (i = 0; i < ahead.length; i++) ahead[i].row += target.h;
        target.row = 0;
        this.emit('rotate', { slot: target });
        return true;
    };
    P._breakChain = function (s) {
        var ch = this._chainOf(s);
        if (!ch) return;
        for (var i = 0; i < ch.members.length; i++) ch.members[i].chain = 0;
        for (var l = 0; l < this.N; l++) for (var j = 0; j < this.pend[l].length; j++) if (this.pend[l][j].chain === ch.id) this.pend[l][j].chain = 0;
        delete this.chains[ch.id];
        this.emit('unchain', { slot: s });
    };
    P._split = function (s) {
        var first = s.items[0], rest = [];
        if (first.n > 1) rest.push({ id: first.id, n: first.n - 1 });
        for (var i = 1; i < s.items.length; i++) rest.push(s.items[i]);
        s.items = [{ id: first.id, n: 1 }];
        s.h = 1;
        if (rest.length) this.pend[s.col].unshift({ items: rest, w: 1, h: 1, dr: -1, frz: 0, hid: false, key: -1, chain: 0, csize: 0 });
        this.emit('split', { slot: s });
    };

    // ===================================================================================== booster [8.1, 8.3, 8.4]
    P.canBoost = function (kind) {
        if (this.state !== 'play' || this.pickAny) return false;
        var i;
        if (kind === 'pick') {
            for (i = 0; i < this.slots.length; i++) {
                var s = this.slots[i];
                if (s.row < 1 || s.row >= K.PICKANY_ROWS || s.frz > 0 || s.busy || this._chainFrozen(s)) continue;
                var ch = this._chainOf(s);
                if (ch && ch.members.length < ch.size) continue;
                if (this.homeFor(this._units(this._batch(s))).ok) return true;
            }
            return false;
        }
        if (kind === 'shift') {
            var deep = -1;
            for (i = 0; i < this.slots.length; i++) deep = Math.max(deep, this.slots[i].row);
            return deep > 1;
        }
        if (kind === 'auto') return !!this._autoPick();
        if (kind === 'stack') return this._stackCells().length >= 2;
        return false;
    };
    P.boost = function (kind) {
        if (!this.canBoost(kind)) return false;
        if (kind === 'pick') { this.pickAny = true; this.hold++; this.emit('pickBegin', {}); return true; }
        if (kind === 'shift') return this._promote(2);
        if (kind === 'auto') return this._autoCook();
        if (kind === 'stack') return this._stackBox();
        return false;
    };
    P.cancelPick = function () { if (this.pickAny) { this.pickAny = false; this.hold = Math.max(0, this.hold - 1); this.emit('pickEnd', { cancel: true }); } };
    /** Đẩy khối hàng 1..row lên trước, hàng trước ra sau, tan băng + cắt dây hàng trước [8.3.3]. */
    P._promote = function (row) {
        var done = {}, moved = false;
        for (var col = 0; col < this.N; col++) {
            if (done[col]) continue;
            var f = this.frontAt(col);
            if (!f) continue;
            var cols = {}, c;
            for (c = f.col; c < f.col + f.w; c++) { cols[c] = 1; done[c] = 1; }
            var fronts = [f], H = f.h, ok = true, i;
            var shift = [];
            for (i = 0; i < this.slots.length; i++) {
                var s = this.slots[i];
                if (s === f || s.row < 1 || s.row > row) continue;
                var hit = false;
                for (c = s.col; c < s.col + s.w; c++) if (cols[c]) hit = true;
                if (!hit) continue;
                if (s.w > 1 || s.col !== f.col || s.busy) { ok = false; break; }
                shift.push(s);
            }
            if (!ok || !shift.length) continue;
            var bottom = 0;
            for (i = 0; i < shift.length; i++) bottom = Math.max(bottom, shift[i].row + shift[i].h - 1);
            for (i = 0; i < shift.length; i++) shift[i].row -= H;
            for (i = 0; i < fronts.length; i++) {
                var fr = fronts[i];
                fr.row = bottom - H + 1;
                if (fr.frz > 0) { fr.frz = 0; this.emit('thaw', { slot: fr, all: true }); }
                if (fr.chain) this._cutLink(fr);
            }
            moved = true;
        }
        if (moved) this.emit('promote', {});
        return moved;
    };
    P._cutLink = function (s) {
        var ch = this._chainOf(s);
        if (!ch) return;
        var k = ch.members.indexOf(s);
        if (k >= 0) ch.members.splice(k, 1);
        ch.size--;
        s.chain = 0;
        if (ch.size <= 1) {
            for (var i = 0; i < ch.members.length; i++) ch.members[i].chain = 0;
            for (var l = 0; l < this.N; l++) for (var j = 0; j < this.pend[l].length; j++) if (this.pend[l][j].chain === ch.id) this.pend[l][j].chain = 0;
            delete this.chains[ch.id];
        }
    };
    P._autoPick = function () {
        var os = this._openOrders(), best = null, i, j;
        for (i = 0; i < os.length; i++) {
            var pl = null;
            for (j = 0; j < this.plates.length; j++) if (this.plates[j].ord && this.plates[j].ord.o === os[i].o) pl = this.plates[j];
            if (pl && (pl.inb.length || pl.state !== 'build')) continue;
            if (!pl && this.plates.length >= K.SHELF) continue;
            if (!best || (pl && !best.pl)) best = { ord: os[i], pl: pl };
        }
        return best;
    };
    /** Làm xong ngay một đơn: lấy mảnh từ đĩa / lưới / túi / trạm / băng / hàng chờ (để không dư nguyên liệu) [8.4.2]. */
    P._autoCook = function () {
        var pk = this._autoPick();
        if (!pk) return false;
        var ord = pk.ord, p = pk.pl, left = this.orderLeft(ord.c, ord.oi), k, n;
        if (!p) {
            var used = {}, i, pos = 0;
            for (i = 0; i < this.plates.length; i++) used[this.plates[i].pos] = 1;
            while (used[pos]) pos++;
            p = { id: this.seq++, pos: pos, dish: ord.dish, has: [], inb: [], state: 'build', serveAt: 0, ord: ord, ordKey: ord.key };
            this.plates.push(p);
            this.emit('plate', { plate: p });
        }
        for (k in left) {
            if (!left.hasOwnProperty(k)) continue;
            for (n = 0; n < left[k]; n++) {
                var src = this._takeFor(k);
                p.has.push(k);
                this.emit('autoPiece', { plate: p, piece: k, src: src });
            }
        }
        p.ord = ord; p.ordKey = ord.key;
        p.state = 'full';
        ord.o.serving = true;
        p.serveAt = this.t + K.SERVE_HOLD + 0.4;
        this.emit('dish', { plate: p, auto: true });
        return true;
    };
    P._feeds = function (id, piece) { return this._finalOf(id) === piece || id === piece; };
    /** Lấy mảnh cho Auto Brew: thành phẩm có sẵn (ô / túi / trạm / ô trạm ghép) trước; mảnh ghép chưa có thì gom đủ
     *  từng đầu vào của công thức (khỏi dư đơn vị trên băng). */
    P._takeFor = function (piece) {
        var MO = this.S.mixOut, src = this._takeOne(piece, true);
        if (src) return src;
        if (MO && MO[piece]) {
            var R = MO[piece][0], first = null;
            for (var i = 0; i < R.in.length; i++) { var s2 = this._takeFor(R.in[i]); if (!first) first = s2; }
            return first || { k: 'air' };
        }
        return this._takeOne(piece, false) || { k: 'air' };
    };
    P._takeOne = function (piece, exact) {
        var i, j, self = this;
        function ok(id) { return exact ? id === piece : self._feeds(id, piece); }
        for (i = 0; i < this.cells.length; i++) {
            var c = this.cells[i];
            if (c.item && !c.lock && ok(c.item.id)) { c.item = null; return { k: 'cell', i: i }; }
        }
        for (i = 0; i < this.cells.length; i++) {
            var ct = this.cells[i].cont;
            if (!ct) continue;
            for (j = 0; j < ct.items.length; j++) if (ok(ct.items[j])) {
                ct.items.splice(j, 1);
                if (!ct.items.length) { this.cells[i].cont = null; this.emit('contEnd', { cell: this.cells[i] }); }
                return { k: 'cont', i: i };
            }
        }
        for (i = 0; i < this.st.length; i++) {
            for (j = 0; j < this.st[i].jobs.length; j++) {
                var job = this.st[i].jobs[j];
                if (ok(job.out)) { this.st[i].jobs.splice(j, 1); return { k: 'st', i: i }; }
            }
            if (this.st[i].mix) for (j = 0; j < this.st[i].in.length; j++) {
                if (this.st[i].in[j] && ok(this.st[i].in[j])) { this.st[i].in[j] = null; this.emit('stEvict', { st: this.st[i], slot: j, id: piece, auto: true }); return { k: 'st', i: i }; }
            }
        }
        if (exact) return null;
        for (i = 0; i < this.slots.length; i++) {
            var s = this.slots[i];
            for (j = 0; j < s.items.length; j++) if (ok(s.items[j].id)) {
                s.items[j].n--;
                if (s.items[j].n <= 0) s.items.splice(j, 1);
                var from = { k: 'belt', x: (s.col + s.w / 2) / this.N, row: s.row };
                if (!s.items.length) { if (s.key >= 0) this._keyOut(s, from.x); this._removeSlot(s); this.emit('pick', { slot: s, auto: true }); }
                return from;
            }
        }
        for (i = 0; i < this.N; i++) for (j = 0; j < this.pend[i].length; j++) {
            var b = this.pend[i][j];
            for (var q = 0; q < b.items.length; q++) if (ok(b.items[q].id)) {
                b.items[q].n--;
                if (b.items[q].n <= 0) b.items.splice(q, 1);
                if (!b.items.length) this.pend[i].splice(j, 1);
                return { k: 'pend', i: i };
            }
        }
        return null;
    };
    P._stackCells = function () {
        var s = this._scanOrder(), out = [];
        for (var i = 0; i < s.length && out.length < K.STACKBOX; i++) if (s[i].item && !s[i].lock && !s[i].cont) out.push(s[i]);
        return out;
    };
    /** Gom tối đa 5 ô bên trái vào một hộp đặt ở ô đầu, hộp nhả dần [8.4.3]. */
    P._stackBox = function () {
        var cells = this._stackCells();
        if (cells.length < 2) return false;
        var items = [];
        for (var i = 0; i < cells.length; i++) {
            items.push(cells[i].item.id);
            this.emit('toBag', { cell: cells[i], id: cells[i].item.id, box: true });
            cells[i].item = null;
        }
        cells[0].cont = { kind: 'box', items: items, t: K.CONT_STEP };
        this.emit('box', { cell: cells[0] });
        return true;
    };

    // ===================================================================================== vòng chính
    P._win = function () {
        this.state = 'win';
        this.coinsFinal = Math.round(this.coins * (1 + this.profit / 100));
        this.gems = K.WIN_GEMS[Math.max(0, Math.min(2, this.lv.diff | 0))];
        this.emit('win', { coins: this.coinsFinal, gems: this.gems });
    };
    P.setSpeed = function (x2) { this.speed = x2 ? K.X2 : 1; };
    /** Một bước. rdt = giây thật (đã kẹp ở view); trả số giây game đã chạy. */
    P.update = function (rdt) {
        if (rdt > 0.1) rdt = 0.1;
        if (this.state === 'win' || this.state === 'lose') return 0;
        this.rt += rdt;
        if (this.state === 'saveme') return 0;
        var gdt = rdt * this.speed * (this.rush ? K.RUSH : 1);
        this.t += gdt;
        this._spawn();
        this._advance(gdt);
        this._flyTick();
        this._stTick(gdt);
        this._feedTick(gdt);
        this._contTick(gdt);
        this.pollServe -= gdt;
        if (this.pollServe <= 0) { this.pollServe = K.SERVE_POLL; this._serveScan(); }
        this._serveTick();
        this._custTick(rdt);
        if (this.state !== 'play') return gdt;
        this.pollStuck -= gdt;
        if (this.pollStuck <= 0) {
            this.pollStuck = K.STUCK_POLL;
            this.verdict = this._classify();
            this.beltHasMove = this._hasMove();
        }
        this._alertTick(gdt);
        var hasOrdering = false;
        for (var i = 0; i < this.ordering.length; i++) if (this.ordering[i].state !== 'gone') hasOrdering = true;
        if (!this.rush && hasOrdering && this.beltDrained()) { this.rush = true; this.emit('rush', { on: true }); }
        else if (this.rush && !hasOrdering) { this.rush = false; this.emit('rush', { on: false }); }
        return gdt;
    };

    function rawOfPiece(shop, piece) {
        var guard = 0, cur = piece, found = true;
        while (found && guard++ < 8) {
            found = false;
            for (var k in shop.procs) if (shop.procs.hasOwnProperty(k) && shop.procs[k].out === cur) { cur = k; found = true; break; }
        }
        return cur;
    }

    var api = { K: K, Game: Game, Rng: Rng, rawOfPiece: rawOfPiece, rawsOf: rawsOf, prepShop: prepShop, cnt: cnt,
                levelShop: levelShop };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.BPCore = api;
})(this);
