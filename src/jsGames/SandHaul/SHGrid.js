// FILE: src/jsGames/SandHaul/SHGrid.js
/**
 * Lưới hạt cát của tranh (GR 2) — viết lại bằng JS từ thuật toán sand_grid.gd của Sand Haulers (đã AUDIT với
 * SandPhysicsPass::execute của game gốc). Không đụng cc.
 *
 * Ô: id[i] (Uint8Array, hàng 0 = TRÊN, i = y * W + x): 0 = trống, 1..254 = cát màu đó; sh[i] = độ sáng hạt (đi theo hạt).
 * "Lỗ" (state 2 của bản gốc) gộp làm ô trống: mọi phép đọc của luật (vật lý: ô trống HOẶC lỗ đều là chỗ trống; hút,
 * màu lộ, đếm: chỉ đếm cát) không phân biệt hai trạng thái này, còn lượt quét cuối pass chỉ đổi lỗ -> trống (AUDIT #46,
 * #47 "không ảnh hưởng gameplay"). Kết quả luật vì vậy trùng bản có lỗ.
 *
 * Vật lý mới (nhóm 29, GR 2.2.2, AUDIT #42-45): 1 lượt mỗi 3 khung (khung 3, 6, 9...), chạy TẠI CHỖ trong một khung:
 *   - hàng từ H-2 lên 0; trong một hàng: nửa trái x = 0 .. half-1, rồi nửa phải x = W-1 .. half (từ mép vào giữa);
 *   - hạt thử chéo RA NGOÀI trước, thẳng sau cùng (nửa trái: ↙ ↘ ↓; nửa phải: ↘ ↙ ↓);
 *   - tại chỗ: ô vừa trống được hạt phía trên lấp ngay trong cùng lượt -> cả cột tụt 1 ô mỗi lượt; mỗi hạt đi tối đa
 *     1 ô / lượt (nó rơi vào hàng đã xử lý).
 * Chỉ xét ô ỨNG VIÊN (hạt có thể có chỗ trống bên dưới): cờ theo ô cho lượt này (cf) và lượt sau (nf) + số cờ mỗi hàng;
 * hàng không có cờ bỏ qua cả hàng -> tranh đứng yên tốn 0. Duyệt theo thứ tự hạng trong hàng nên trùng quét toàn bộ.
 *
 *   var g = SHGrid.create(W, H, ids, shades, cfg.sand);
 *   g.step();                       // 1 khung mô phỏng
 *   var n = g.collect(slots, 6, 40, false, 48);  // g.out[2k] = slot, g.out[2k+1] = ô
 *   g.erase(i);  g.reachFlags(6);  g.total
 */
var SHGrid = (function () {
    var ANY = 255;                 // màu "mọi màu" (máy bay cầu vồng): SHSim.RAINBOW_COLOR; lưới đổi id 255 -> trống nên không trùng

    function Grid() {}

    Grid.prototype.setup = function (w, h, ids, shades, sandCfg) {
        var n = w * h, i, x, y;
        this.W = w;
        this.H = h;
        this.N = n;
        this.half = w >> 1;
        this.passInterval = Math.max(1, (sandCfg && sandCfg.new_pass_interval_frames) | 0 || 3);
        this.id = new Uint8Array(n);
        this.sh = new Uint8Array(n);
        this.count = new Int32Array(256);
        this.colCount = new Int32Array(w);
        this.total = 0;
        // thứ tự trong hàng: hạng r -> x (edges_in: nửa trái 0..half-1, nửa phải W-1..half)
        this.xOf = new Int32Array(w);
        for (x = 0; x < w; x++) {
            var r = x < this.half ? x : this.half + (w - 1 - x);
            this.xOf[r] = x;
        }
        for (i = 0; i < n; i++) {
            var v = ids[i];
            if (v === 255) v = 0;
            this.id[i] = v;
            this.sh[i] = v ? (shades ? shades[i] : 255) : 0;
            if (v) { this.count[v]++; this.colCount[i % w]++; this.total++; }
        }
        this.initialTotal = this.total;
        this.cf = new Uint8Array(n);
        this.nf = new Uint8Array(n);
        this.cr = new Int32Array(h);
        this.nr = new Int32Array(h);
        this.frame = 0;
        this.passes = 0;
        this.movesLast = 0;
        this.movesTotal = 0;
        this.reach = new Uint8Array(256);
        this._hist = new Int32Array(256);
        this._need = new Int32Array(256);
        this._cols = new Uint8Array(w);
        this._taken = new Int32Array(16);
        this._colPart = new Int32Array(w);
        this._colPartF = -1;
        this.out = new Int32Array(2 * n);
        this.dirty = true;
        this.dy0 = 0;
        this.dy1 = h - 1;
        // ứng viên ban đầu: hạt có ô trống bên dưới (tranh thường phủ kín 100 % -> không có)
        for (y = h - 2; y >= 0; y--) {
            for (x = 0; x < w; x++) {
                i = y * w + x;
                if (!this.id[i]) continue;
                var b = i + w;
                if (!this.id[b] || (x > 0 && !this.id[b - 1]) || (x < w - 1 && !this.id[b + 1])) this._push(i, y);
            }
        }
        return this;
    };

    Grid.prototype._push = function (i, y) {
        if (!this.nf[i] && this.id[i]) { this.nf[i] = 1; this.nr[y]++; }
    };

    Grid.prototype.isClear = function () { return this.total < 1; };

    Grid.prototype._markRows = function (a, b) {
        if (!this.dirty) { this.dirty = true; this.dy0 = a; this.dy1 = b; return; }
        if (a < this.dy0) this.dy0 = a;
        if (b > this.dy1) this.dy1 = b;
    };

    /** Lớp vẽ đã tải lên: xoá cờ bẩn. */
    Grid.prototype.clearDirty = function () { this.dirty = false; this.dy0 = this.H; this.dy1 = -1; };

    /**
     * Màu có cát trong `rows` HÀNG đáy (computeReachableColors, GR 2.3; không BFS). reach[id] = 1. reach[ANY] (255, lưới không
     * bao giờ có id 255) = 1 khi có BẤT KỲ màu nào lộ -> máy bay cầu vồng (màu ANY, đạo cụ 16/11) dùng chung phép đọc reach[màu].
     */
    Grid.prototype.reachFlags = function (rows) {
        var re = this.reach, id = this.id, c, any = 0;
        for (c = 0; c < 256; c++) re[c] = 0;
        for (var i = Math.max(0, this.H - rows) * this.W; i < this.N; i++) {
            c = id[i];
            if (c) { re[c] = 1; any = 1; }
        }
        re[ANY] = any;
        return re;
    };

    /** Số hạt mỗi màu trong `rows` hàng đáy (bot / debug). Mảng dùng lại. */
    Grid.prototype.reachHist = function (rows) {
        var h = this._hist, id = this.id, c;
        for (c = 0; c < 256; c++) h[c] = 0;
        for (var i = Math.max(0, this.H - rows) * this.W; i < this.N; i++) {
            c = id[i];
            if (c) h[c]++;
        }
        return h;
    };

    /**
     * SandCollectionJob (GR 1.5, AUDIT #29-34). slots: [{color, rem, part}] theo thứ tự ưu tiên (id slot). Mỗi cột (trái
     * -> phải) chỉ xét `rows` hạt CÁT tính từ đáy (bỏ ô trống; hạt khác màu vẫn bị đếm); hạt khớp màu thuộc về slot đầu
     * tiên còn nhận được (≤ rem, ≤ maxPer nếu > 0, cột trong cửa sổ part ±1 trừ khi ignoreWindow = búa). Slot màu ANY (máy
     * bay cầu vồng) khớp MỌI màu — cùng luật cửa sổ / thứ tự / trần mỗi lượt.
     * Ghi cặp (slot, ô) vào this.out, trả số cặp. KHÔNG xoá hạt (người gọi erase sau khi sinh hạt bay).
     */
    Grid.prototype.collect = function (slots, rows, maxPer, ignoreWindow, pf) {
        var ns = slots.length;
        if (ns === 0 || this.total <= 0) return 0;
        var W = this.W, H = this.H, id = this.id, x, si, s;
        var cp = this._colPart;
        if (this._colPartF !== pf) {
            for (x = 0; x < W; x++) cp[x] = Math.floor(x / W * pf);
            this._colPartF = pf;
        }
        var need = this._need, cols = this._cols;
        for (x = 0; x < 256; x++) need[x] = 0;
        if (this._taken.length < ns) this._taken = new Int32Array(ns * 2);
        var taken = this._taken;
        for (si = 0; si < ns; si++) taken[si] = 0;
        for (x = 0; x < W; x++) cols[x] = ignoreWindow ? 1 : 0;
        var totalNeed = 0, needAny = 0;
        for (si = 0; si < ns; si++) {
            s = slots[si];
            if (s.color === ANY) needAny += s.rem; else need[s.color] += s.rem;
            totalNeed += s.rem;
            if (!ignoreWindow) {
                var p = s.part;
                var lo = Math.max(0, Math.ceil((p - 1) * W / pf) - 1), hi = Math.min(W - 1, Math.ceil((p + 2) * W / pf) + 1);
                for (x = lo; x <= hi; x++) if (cp[x] >= p - 1 && cp[x] <= p + 1) cols[x] = 1;
            }
        }
        var out = this.out, n = 0, cc = this.colCount;
        for (x = 0; x < W; x++) {
            if (totalNeed <= 0) break;
            if (!cols[x] || cc[x] === 0) continue;
            var gp = cp[x], c = 0, i = (H - 1) * W + x;
            while (i >= 0 && c < rows) {
                var v = id[i];
                if (v) {
                    c++;
                    if (need[v] > 0 || needAny > 0) {
                        for (si = 0; si < ns; si++) {
                            s = slots[si];
                            if (s.color !== v && s.color !== ANY) continue;
                            var tk = taken[si];
                            if (tk >= s.rem) continue;
                            if (maxPer > 0 && tk >= maxPer) continue;
                            if (ignoreWindow || (gp >= s.part - 1 && gp <= s.part + 1)) {
                                out[n++] = si;
                                out[n++] = i;
                                taken[si] = tk + 1;
                                if (s.color === ANY) needAny--; else need[v]--;
                                totalNeed--;
                                break;
                            }
                        }
                    }
                }
                i -= W;
            }
        }
        return n >> 1;
    };

    /** eraseSandsDeferred (GR 2.3): hạt bị hút -> ô trống; hạt phía trên thành ứng viên của lượt sau. */
    Grid.prototype.erase = function (i) {
        var v = this.id[i];
        if (!v) return;
        var W = this.W, x = i % W, y = (i - x) / W;
        this.count[v]--;
        this.total--;
        this.colCount[x]--;
        this.id[i] = 0;
        this.sh[i] = 0;
        if (y > 0) {
            var u = i - W;
            this._push(u, y - 1);
            if (x > 0) this._push(u - 1, y - 1);
            if (x < W - 1) this._push(u + 1, y - 1);
        }
        this._markRows(y, y);
    };

    /** Một khung mô phỏng (SandPainting::update): đếm khung, lượt vật lý ở khung 3, 6, 9... Trả số hạt đã dời. */
    Grid.prototype.step = function () {
        this.frame++;
        var m = 0;
        if (this.frame % this.passInterval === 0) m = this._pass();
        this.movesLast = m;
        this.movesTotal += m;
        return m;
    };

    /** SandPhysicsPass::execute — một lượt nguyên khối, tại chỗ (xem đầu file). */
    Grid.prototype._pass = function () {
        // lượt này lấy tập ứng viên đã gom (lượt trước + erase); tập cũ đã rỗng hết sau lượt trước
        var cf = this.nf, cr = this.nr;
        this.nf = this.cf;
        this.nr = this.cr;
        this.cf = cf;
        this.cr = cr;
        var nf = this.nf, nr = this.nr;
        var W = this.W, H = this.H, half = this.half, wm1 = W - 1, xOf = this.xOf;
        var id = this.id, sh = this.sh, cc = this.colCount;
        var moves = 0, y0 = H, y1 = -1;
        this.passes++;
        for (var y = H - 2; y >= 0; y--) {
            if (cr[y] === 0) continue;
            var row = y * W, nextOk = y + 1 < H - 1, upOk = y > 0, rowMoves = moves;
            for (var r = 0; r < W && cr[y] > 0; r++) {
                var x = xOf[r], i = row + x;
                if (!cf[i]) continue;
                cf[i] = 0;
                if (--cr[y] < 0) cr[y] = 0;
                var v = id[i];
                if (!v) continue;
                var bl = i + W, t = -1;
                if (x < half) {
                    if (x > 0 && !id[bl - 1]) t = bl - 1;
                    else if (x < wm1 && !id[bl + 1]) t = bl + 1;
                } else {
                    if (x < wm1 && !id[bl + 1]) t = bl + 1;
                    else if (x > 0 && !id[bl - 1]) t = bl - 1;
                }
                if (t < 0) {
                    if (id[bl]) continue;
                    t = bl;
                }
                id[t] = v;
                sh[t] = sh[i];
                id[i] = 0;
                sh[i] = 0;
                moves++;
                var tx = x + (t - bl);
                if (tx !== x) { cc[x]--; cc[tx]++; }
                // lượt sau: hạt vừa rơi nếu vẫn còn chỗ trống bên dưới (các hàng dưới t đã chốt trong lượt này)
                if (nextOk && !nf[t]) {
                    var tb = t + W;
                    if (!id[tb] || (tx > 0 && !id[tb - 1]) || (tx < wm1 && !id[tb + 1])) { nf[t] = 1; nr[y + 1]++; }
                }
                // lượt này: các hạt phía trên ô vừa trống (hàng y-1 xử lý ngay sau)
                if (upOk) {
                    var u = i - W;
                    if (id[u] && !cf[u]) { cf[u] = 1; cr[y - 1]++; }
                    if (x > 0 && id[u - 1] && !cf[u - 1]) { cf[u - 1] = 1; cr[y - 1]++; }
                    if (x < wm1 && id[u + 1] && !cf[u + 1]) { cf[u + 1] = 1; cr[y - 1]++; }
                }
            }
            if (moves !== rowMoves) {
                if (y < y0) y0 = y;
                if (y + 1 > y1) y1 = y + 1;
            }
        }
        if (moves) this._markRows(y0, y1);
        return moves;
    };

    /** Đếm lại toàn lưới (test): true khi bộ đếm khớp. */
    Grid.prototype.verifyCounts = function () {
        var c = new Int32Array(256), cols = new Int32Array(this.W), t = 0;
        for (var i = 0; i < this.N; i++) {
            var v = this.id[i];
            if (v) { c[v]++; cols[i % this.W]++; t++; }
        }
        if (t !== this.total) return false;
        for (var k = 0; k < 256; k++) if (c[k] !== this.count[k]) return false;
        for (var x = 0; x < this.W; x++) if (cols[x] !== this.colCount[x]) return false;
        return true;
    };

    /** Băm FNV-1a của id (test tất định). */
    Grid.prototype.hash = function () {
        var h = 0x811c9dc5, id = this.id;
        for (var i = 0; i < this.N; i++) {
            h ^= id[i];
            h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
        }
        return h >>> 0;
    };

    Grid.prototype.pendingCandidates = function () {
        var s = 0;
        for (var y = 0; y < this.H; y++) s += this.nr[y];
        return s;
    };

    return {
        ANY: ANY,
        create: function (w, h, ids, shades, sandCfg) { return new Grid().setup(w, h, ids, shades, sandCfg); }
    };
})();
