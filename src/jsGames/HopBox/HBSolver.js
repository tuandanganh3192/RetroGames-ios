// FILE: src/jsGames/HopBox/HBSolver.js
/**
 * Solver HopBox: dò kẹt ("Help me" khi còn <= 6 hố) + tìm lời giải (bot / harness / cheat). Không có Hint (gốc tắt nút).
 * Gốc (DropEscape.Mvp.Solver: TaskSkeletonSearch + TargetMotionPlanner + WeightedAStar + TranspositionTable) chạy trên luồng phụ; JSB không có luồng nên mình CẮT LÁT: step(budgetMs) chạy tối đa
 * budgetMs rồi trả về, gọi lại khung sau. Không tạo rác mỗi khung ngoài các nút mới.
 *
 *   var s = HBSolver.create(board, { mode: 'dead' | 'solve', nodes: 65536, w: 1.5 });
 *   s.step(4);  -> 'running' | 'solved' | 'dead' | 'unknown'
 *   s.plan      -> [{ p: chỉ số hố, pid, path: [[dx,dy]..], to: [x,y], eat: [[x,y]..] }]  (khi 'solved')
 *
 * Không gian tìm kiếm = SỰ KIỆN: một hố đi đường "êm" (không nuốt gì, các hố khác đứng yên) tới chỗ bước kế tiếp nuốt bé
 * (trên sân hoặc từ máy nhả), rồi bước đó. Đi êm không đổi gì ngoài vị trí hố nên gộp được thành một nước vĩ mô.
 * Pha 2 (pha 1 cạn hoặc dùng hết min(1/4 trần, 5000) nút): thêm nước "dời chỗ" hố ra mọi ô đi êm tới được, để không báo kẹt oan
 * khi phải dời một hố cho hố khác đi qua. Chỉ báo 'dead' khi pha 2 cũng cạn; hết trần nút = 'unknown' (coi như chưa kẹt).
 * Chọn nút: A* có trọng số f = g + w h (g = số sự kiện, h = số bé còn thiếu), w = 1.5 như preset gốc
 * (DropCatSolverOptions.DeadlockCheck HeuristicWeight 1.5). Trần nút theo preset gốc (HBTune.solver).
 */
var HBSolver = (function () {
    var DIRS = HBTune.DIRS;

    function now() { return Date.now(); }

    // ---- đống nhị phân theo f (hoà: g lớn trước = sâu trước)
    function Heap() { this.a = []; }
    Heap.prototype.push = function (n) {
        var a = this.a, i = a.length, p;
        a.push(n);
        while (i > 0) {
            p = (i - 1) >> 1;
            if (less(a[p], a[i])) { break; }
            swap(a, i, p); i = p;
        }
    };
    Heap.prototype.pop = function () {
        var a = this.a, top = a[0], last = a.pop(), i = 0, l, r, m;
        if (a.length) {
            a[0] = last;
            while (true) {
                l = 2 * i + 1; r = l + 1; m = i;
                if (l < a.length && less(a[l], a[m])) { m = l; }
                if (r < a.length && less(a[r], a[m])) { m = r; }
                if (m === i) { break; }
                swap(a, i, m); i = m;
            }
        }
        return top;
    };
    function less(x, y) { return x.f < y.f || (x.f === y.f && x.g > y.g); }
    function swap(a, i, j) { var t = a[i]; a[i] = a[j]; a[j] = t; }

    function Solver(board, o) {
        o = o || {};
        var preset = o.mode === 'solve' ? { nodes: 400000, w: 1.5 } : HBTune.solver.deadlock;
        this.mode = o.mode || 'dead';
        this.cap = o.nodes || preset.nodes;
        this.w = o.w || preset.w;
        this.relocate = !!o.relocate;
        // pha 1 (chỉ sự kiện nuốt) dùng tối đa 1/4 trần nút; cạn hoặc hết phần đó thì sang pha 2 (thêm nước dời chỗ)
        this.cap1 = o.relocate ? 0 : Math.min(Math.floor(this.cap / 4), 5000);
        if (o.noRelocate) { this.cap1 = this.cap; this.noReloc = true; }   // chỉ pha 1 (đo "có cần dời chỗ không")
        // tổng thời gian tính (cộng các lát): mặc định theo preset gốc (DeadlockCheck 3500 ms); 0 = không giới hạn
        this.maxMs = o.maxMs !== undefined ? o.maxMs : (preset.ms || 0);
        // bản sao riêng: không đụng bàn đang chơi
        var b = HBCore.create(board.lv, { events: false, immediateDispenser: true });
        b.restore(board.snapshot());
        var i;
        for (i = 0; i < b.P; i++) { if (b.wait[i]) { b.wait[i] = 0; b.enqueueAdjacentForPiece(i); } }
        b.flushPending();
        this.b = b;
        this.root = { snap: b.snapshot(), g: 0, f: 0, parent: null, act: null };
        this.root.f = this.w * this.hval();
        this.open = new Heap();
        this.open.push(this.root);
        this.seen = {};
        this.seen[b.key()] = 1;
        this.nodes = 1;
        this.expanded = 0;
        this.status = 'running';
        this.plan = null;
        this.ms = 0;
        this.phase = 1;
        this.cur = null;
        this._q = []; this._par = {}; this._grp = []; this._mv = new Uint8Array(b.P);
        if (b.isWin()) { this.status = 'solved'; this.plan = []; }
    }
    var S = Solver.prototype;

    // h = số bé còn thiếu (lớp trong + ngoài) của mọi hố mục tiêu
    S.hval = function () {
        var b = this.b, i, s = 0;
        for (i = 0; i < b.P; i++) {
            if (b.rem[i] || b.beh[i] !== 0) { continue; }
            s += (b.need[i] - b.got[i]) + (b.ineed[i] > 0 ? b.ineed[i] - b.igot[i] : 0);
        }
        return s;
    };
    // cắt tỉa tĩnh: màu nào cần nhiều hơn số bé còn (sân + máy nhả) thì chắc chắn kẹt
    S.colorDead = function () {
        var b = this.b, need = [], have = [], i, k, d, q, key;
        for (i = 0; i < 20; i++) { need.push(0); have.push(0); }
        for (i = 0; i < b.P; i++) {
            if (b.rem[i] || b.beh[i] !== 0) { continue; }
            if (b.innerActive(i)) { need[b.ic[i] * 2 + b.star[i]] += b.ineed[i] - b.igot[i]; }
            need[b.pc[i] * 2 + b.star[i]] += b.need[i] - b.got[i];
        }
        for (k = 0; k < b.C; k++) { if (b.calive[k] && !b.cpin[k]) { have[b.cc[k] * 2 + b.cstar[k]]++; } }
        for (d = 0; d < b.D; d++) {
            q = b.dq[d];
            for (k = b.dhead[d]; k < q.length; k++) {
                if (!(b.dtake[d] && b.dtake[d][k])) { have[q[k].c * 2 + q[k].star]++; }
            }
        }
        for (key = 0; key < 20; key++) { if (need[key] > have[key]) { return true; } }
        return false;
    };

    // Cắt lát: việc mở một nút cũng chia nhỏ (liệt kê sự kiện từng hố, rồi từng con) để một lát không vượt ngân sách
    // quá một lần BFS của một hố. this.cur = nút đang mở dở.
    S.step = function (budgetMs) {
        if (this.status !== 'running') { return this.status; }
        var t0 = now();
        while (true) {
            if (!this.cur) {
                if (this.open.a.length === 0 || (this.phase === 1 && this.nodes >= this.cap1)) {
                    if (this.phase === 1 && this.relocate === false && !this.noReloc) {
                        // pha 2: thêm nước dời chỗ (hố dời ra cho hố khác đi qua), làm lại từ gốc
                        this.phase = 2; this.relocate = true;
                        this.seen = {}; this.b.restore(this.root.snap); this.seen[this.b.key()] = 1;
                        this.open.a.length = 0;
                        this.open.push(this.root);
                        continue;
                    }
                    this.status = 'dead';
                    break;
                }
                if (this.nodes >= this.cap) { this.status = 'unknown'; break; }
                this.cur = { node: this.open.pop(), i: 0, evs: [], k: 0, listed: false };
                this.b.restore(this.cur.node.snap);
                this.expanded++;
                if (this.colorDead()) { this.cur = null; continue; }
            }
            this.expandSome(t0, budgetMs);
            if (this.status !== 'running') { break; }
            if (now() - t0 >= budgetMs) { break; }
        }
        this.ms += now() - t0;
        if (this.status === 'running' && this.maxMs && this.ms >= this.maxMs) { this.status = 'unknown'; }
        return this.status;
    };
    // chạy liền tới khi xong (node / công cụ)
    S.run = function () {
        while (this.step(1000) === 'running') { /* tiếp */ }
        return this.status;
    };

    // ---- mở dần nút this.cur: liệt kê sự kiện từng hố (nhóm ghép: chỉ thành viên đầu nhóm cầm), rồi sinh con
    S.expandSome = function (t0, budgetMs) {
        var c = this.cur, b = this.b, node = c.node, e, key, child;
        while (!c.listed) {
            if (c.i >= b.P) { c.listed = true; break; }
            b.restore(node.snap);
            var i = c.i++;
            if (b.rem[i] || !b.canMove(i)) { continue; }
            if (b.grp[i] >= 0 && b.moveGroup(i, this._grp)[0] !== i) { continue; }
            this.events(i, c.evs, node);
            if (now() - t0 >= budgetMs) { return; }
        }
        while (c.k < c.evs.length) {
            e = c.evs[c.k++];
            b.restore(node.snap);
            if (b.G) {
                // gai đếm ngược: đi êm cũng đổi trạng thái (trừ lượt khi rời dải) -> đi từng bước thật thay vì dịch chuyển
                var okp = true, pk;
                for (pk = 0; pk < e.path.length && okp; pk++) { okp = b.tryStep(e.p, e.path[pk][0], e.path[pk][1]); }
                if (!okp) { continue; }
            } else {
                this.teleport(e.p, e.fx, e.fy);
            }
            if (e.dx !== 0 || e.dy !== 0) {
                if (!b.tryStep(e.p, e.dx, e.dy)) { continue; }   // không xảy ra nếu events() đúng luật
            }
            key = b.key();
            if (this.seen[key]) { continue; }
            this.seen[key] = 1;
            child = { snap: b.snapshot(), g: node.g + 1, f: 0, parent: node, act: e };
            if (b.isWin()) {
                this.status = 'solved';
                this.plan = this.buildPlan(child);
                this.cur = null;
                return;
            }
            child.f = child.g + this.w * this.hval();
            this.open.push(child);
            this.nodes++;
            if (this.nodes >= this.cap) { this.cur = null; return; }
            if (now() - t0 >= budgetMs) { return; }
        }
        this.cur = null;
    };

    // dời nhóm của hố i tới (x, y) cho hố cầm (không nuốt gì - chỉ dùng cho vị trí đi êm tới được)
    S.teleport = function (i, x, y) {
        var b = this.b, g = b.moveGroup(i, []), ddx = x - b.px[i], ddy = y - b.py[i], k;
        if (!ddx && !ddy) { return; }
        for (k = 0; k < g.length; k++) { b.unreg(g[k]); }
        for (k = 0; k < g.length; k++) { b.px[g[k]] += ddx; b.py[g[k]] += ddy; b.reg(g[k]); }
    };

    // BFS vị trí đi êm của nhóm hố i; bước kế tiếp nuốt được thì là một sự kiện
    S.events = function (i, out, node) {
        var b = this.b, g = b.moveGroup(i, []), k, sx = b.px[i], sy = b.py[i];
        var q = this._q, par = {}, head = 0, cur, cx, cy, d, nx, ny, nk, dd, gated = false, eat;
        for (k = 0; k < g.length; k++) { this._mv[g[k]] = 1; if (b.gates[g[k]]) { gated = true; } }
        q.length = 0;
        q.push(sx, sy);
        par[sx + ',' + sy] = null;
        var evSeen = {};
        while (head < q.length) {
            cx = q[head]; cy = q[head + 1]; head += 2;
            for (d = 0; d < 4; d++) {
                dd = DIRS[d];
                nx = cx + dd[0]; ny = cy + dd[1];
                nk = nx + ',' + ny;
                if (par[nk] !== undefined && !gated) { continue; }
                if (!this.groupDirOk(g, dd[0], dd[1])) { continue; }
                if (!this.groupOccupy(g, nx - sx, ny - sy, dd[0], dd[1])) { continue; }
                eat = this.eatAt(g, nx - sx, ny - sy, dd[0], dd[1]);
                if (eat.length) {
                    var ek = gated ? nk + ':' + d : nk;
                    if (evSeen[ek]) { continue; }
                    evSeen[ek] = 1;
                    out.push({ p: i, fx: cx, fy: cy, dx: dd[0], dy: dd[1], path: this.path(par, cx, cy, sx, sy), eat: eat });
                } else if (par[nk] === undefined) {
                    par[nk] = [cx, cy, d];
                    q.push(nx, ny);
                    if (this.relocate) {
                        out.push({ p: i, fx: nx, fy: ny, dx: 0, dy: 0, path: this.path(par, nx, ny, sx, sy), eat: [] });
                    }
                }
            }
        }
        for (k = 0; k < g.length; k++) { this._mv[g[k]] = 0; }
    };
    S.path = function (par, x, y, sx, sy) {
        var p = [], e;
        while (!(x === sx && y === sy)) {
            e = par[x + ',' + y];
            if (!e) { break; }
            p.push(DIRS[e[2]]);
            x = e[0]; y = e[1];
        }
        p.reverse();
        return p;
    };
    S.groupDirOk = function (g, ddx, ddy) {
        var k;
        for (k = 0; k < g.length; k++) { if (!this.b.dirAllowed(g[k], ddx, ddy)) { return false; } }
        return true;
    };
    S.groupOccupy = function (g, ox, oy, ddx, ddy) {
        var b = this.b, k;
        for (k = 0; k < g.length; k++) {
            if (!b.canOccupy(g[k], b.px[g[k]] + ox, b.py[g[k]] + oy, ddx, ddy, this._mv)) { return false; }
        }
        return true;
    };
    // ô nào sẽ nuốt khi nhóm đứng ở offset (ox, oy): bé trên sân (canOccupy đã bảo đảm nhận được) hoặc máy nhả có bé đầu hợp
    S.eatAt = function (g, ox, oy, ddx, ddy) {
        var b = this.b, out = [], k, m, cs, j, x, y, n, tl, t, d, hk, e;
        for (k = 0; k < g.length; k++) {
            m = g[k];
            if (b.beh[m] !== 0) { continue; }
            cs = b.cells[m];
            for (j = 0; j < cs.length; j++) {
                x = b.px[m] + ox + cs[j][0]; y = b.py[m] + oy + cs[j][1]; n = y * b.w + x;
                if (b.catAt[n] >= 0 && b.canAcceptCat(m, b.cc[b.catAt[n]], b.cstar[b.catAt[n]], b.cpin[b.catAt[n]])) { out.push([x, y]); continue; }
                tl = b.trig[n];
                if (!tl) { continue; }
                for (t = 0; t < tl.length; t++) {
                    d = tl[t]; hk = b.dHead(d);
                    if (hk < 0) { continue; }
                    e = b.dq[d][hk];
                    if (b.canAcceptCat(m, e.c, e.star) && !b.gateBlocked(m, cs[j][0], cs[j][1], b.dx[d] - x, b.dy[d] - y)) {
                        out.push([b.dx[d], b.dy[d]]);
                        break;
                    }
                }
            }
        }
        return out;
    };

    S.buildPlan = function (node) {
        var acts = [], n = node, b = this.b, a;
        while (n && n.act) {
            a = n.act;
            var steps = a.path.slice(0);
            if (a.dx || a.dy) { steps.push([a.dx, a.dy]); }
            acts.push({ p: a.p, pid: b.pid[a.p], path: steps, to: [a.fx + a.dx, a.fy + a.dy], eat: a.eat });
            n = n.parent;
        }
        acts.reverse();
        return acts;
    };


    // kiểm có cần dò kẹt chưa: DeadGameDetection.ShouldRequestAutomaticCheck RVA 0x022DB...: còn 1..6 hố cần kiểm
    function shouldCheck(board) {
        var n = board.goalLeft();
        return n > 0 && n <= HBTune.rules.deadCheckPieces;
    }

    // liệt kê sự kiện ở trạng thái hiện tại của một bàn (bot / gợi ý nhanh); relocate = thêm nước dời chỗ không nuốt
    function Lister(board, relocate) {
        this.b = board; this._q = []; this._grp = []; this._mv = new Uint8Array(board.P); this.relocate = !!relocate;
    }
    Lister.prototype = S;
    // only (tuỳ chọn): chỉ liệt kê cho hố đó (bộ sinh kiểm "khay này có nước ăn không")
    function listEvents(board, relocate, only) {
        var L = new Lister(board, relocate), out = [], i;
        for (i = 0; i < board.P; i++) {
            if (only !== undefined && only !== null && i !== only) { continue; }
            if (board.rem[i] || !board.canMove(i)) { continue; }
            if (board.grp[i] >= 0 && board.moveGroup(i, L._grp)[0] !== i) { continue; }
            L.events(i, out, null);
        }
        return out;
    }
    // làm một sự kiện bằng các bước lưới thật (tryStep); trả số bước, -1 nếu hỏng
    function applyEvent(board, e) {
        var k, n = 0, st;
        for (k = 0; k < e.path.length; k++) {
            if (!board.tryStep(e.p, e.path[k][0], e.path[k][1])) { return -1; }
            n++;
        }
        if (e.dx || e.dy) {
            if (!board.tryStep(e.p, e.dx, e.dy)) { return -1; }
            n++;
        }
        return n;
    }

    return {
        create: function (board, o) { return new Solver(board, o); },
        shouldCheck: shouldCheck,
        listEvents: listEvents,
        applyEvent: applyEvent
    };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBSolver; }
