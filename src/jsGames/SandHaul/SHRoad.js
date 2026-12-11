// FILE: src/jsGames/SandHaul/SHRoad.js
/**
 * Đường lăn VÒNG OVAL dưới tranh (skin "Sky Sand: Airport Jam", art track_loop của agent art 12/11) — CHỈ LÀ HÌNH: đổi
 * trạng thái logic của một xe trên ray (SHTrack) ra tư thế máy bay trên màn. Không đụng cc (test được trong node).
 *
 *   làn TRÊN y = trackY, x leftX -> rightX (= chỗ rẽ nhánh đường băng), mũi hướng phải: ACTIVE (vùng hút, đúng x logic);
 *   RETURN (chưa đầy, quãng rx của logic oval, tổng = SHTrack.returnLen): chạy tiếp làn trên rightX -> turnRX, khúc cua
 *       PHẢI (tâm (turnRX, y + r)), làn DƯỚI y + 2r về trái, khúc cua TRÁI (tâm (leftX, y + r)) lên lại đầu làn trên;
 *   QUEUED + RETURN trên hình: spaceOut() xếp thành một chuỗi theo thứ tự vào làn trên, cách nhau khoảng mockup
 *       (276 px, thu theo sức chứa ray), KHÔNG BAO GIỜ đè (SHBoard._syncChain cho chỗ hình chạy mượt tới đích);
 *   EXITING (đầy): nhánh đường băng VẼ TRÊN ART (geometry.track_loop.branch: từ chỗ rẽ lên ~45 độ) — Bézier bậc 2 tiếp
 *       tuyến làn trên -> điểm cuối nhánh, rồi bốc lên dốc dần (climbDeg), phóng to + mờ dần, trong lúc x logic chạy
 *       rightX -> removeX (x2 tốc độ ray). Chỗ gắn hoạt cảnh cất cánh (khói, gió, sao, giấy màu).
 * Ray kiểu 'portal' (luật gốc, vào lại ngay) vẫn vẽ được: QUEUED đứng ở cuối khúc cua trái, không có chặng RETURN.
 *
 * pose(c, out): out.x, out.y (px thiết kế, y xuống), out.rot (độ, cocos chiều kim đồng hồ, 0 = mũi LÊN; hướng đi =
 * rot - 90), out.s (hệ số cỡ), out.a (0..1), out.lift (0..1 tiến độ bốc lên), out.leg ('top' | 'ret' | 'queue' |
 * 'takeoff').
 *
 * HÌNH HỌC HÌNH (vòng 7, 13/11 — anh: "ko vào giữa đường băng ... đoạn cua nhìn cực kì giả"): opt.lanes = tâm làn ĐO TRÊN
 * PIXEL art (tools/sandhaul/measure_lanes.py, px màn): làn trên yu / dưới yd, tâm hai khúc cua (xl, cy) / (xr, cy), bán
 * kính tâm làn theo góc rl / rr (0 = lên, 90 = ra ngoài, 180 = xuống, bước 4 độ — khúc cua art là gần elip, không tròn).
 * Đường về = MỘT đường gấp khúc dày (chỗ rẽ -> cua phải -> làn dưới -> cua trái -> đầu làn trên), u = quãng theo hình.
 * Số logic (track_left / right / turn_right / r của SHTrack) KHÔNG đổi: rx logic ánh xạ sang u hình qua bảng "thời gian"
 * (uOfRx) — phanh vào cua (K_IN), trong cua nhanh dần tới K_OUT, ra cua vọt về 1 (dốc RAMP px), tổng thời gian đường về giữ
 * nguyên. Máy bay ACTIVE: x logic < xl thì nằm trên đầu cua trái (u = total - (xl - x)).
 */
var SHRoad = (function () {
    var R2D = 180 / Math.PI;

    function Road(sim, opt) {
        opt = opt || {};
        var t = sim.track;
        this.left = t.leftX;
        this.right = t.rightX;
        this.turnR = t.turnRX || t.rightX;
        this.y = sim.trackY;
        this.r = t.loopR || sim.cfg.track.loop_radius || 70;
        this.removeX = t.removeX;
        this.over = this.turnR - this.right;
        this.bend = Math.PI * this.r;
        this.straight = this.turnR - this.left;
        this.total = this.over + 2 * this.bend + this.straight;
        // nhánh đường băng: P0 chỗ rẽ, P2 cuối nhánh trên art (opt.branch [x, y]), P1 = giao làn trên với đường qua P2 theo
        // hướng nhánh (branchDeg, âm = lên) -> Bézier tiếp tuyến làn ở P0, hướng nhánh ở P2
        var deg = opt.branchDeg === undefined ? -45 : opt.branchDeg, a = deg / R2D;
        var p2 = opt.branch || [this.right + 100, this.y - 100 * Math.tan(-a)];
        var k = Math.tan(a) !== 0 ? (this.y - p2[1]) / Math.tan(a) : 0;
        this.b0 = [this.right, this.y];
        this.b1 = [Math.max(this.right, p2[0] + k), this.y];
        this.b2 = p2;
        this.branchDeg = deg;
        this.blen = this._blen();
        this.climbDeg = opt.climbDeg === undefined ? -72 : opt.climbDeg;
        this.queueGap = opt.queueGap || 120;
        this.queuePad = opt.queuePad === undefined ? 14 : opt.queuePad;
        this.laneClear = opt.laneClear || 62;
        this.lift = null;                     // SHBoard gán: y logic -> độ nâng hình (làn trên vẽ cao hơn, xem SHBoard._laneY)
        this.maxLen = opt.maxLen || 180;
        this.rlen = t.returnLen > 0 ? t.returnLen : this.total;
        this._buildPath(opt.lanes);
    }

    // tốc độ hình trong khúc cua (vòng 7, taxi9 "drift U-turn"): phanh vào cua (dốc cos RAMP px: 1 -> K_IN), trong cua tăng
    // dần K_IN -> K_OUT, ra cua dốc K_OUT -> 1 — chậm lúc vào, vọt lúc ra; tổng thời gian đường về giữ nguyên (uOfRx)
    var K_IN = 0.72, K_OUT = 0.92, RAMP = 46, STEP_DEG = 2;   // vòng 7b cua rộng: phanh nhẹ (vòng 7 cua hẹp: 0,5 / 0,9)

    /** Bán kính tâm làn tại góc a (độ, 0..180) từ bảng bước 4 độ (nội suy tuyến tính). */
    function rAt(tab, a) {
        var f = Math.max(0, Math.min(tab.length - 1, a / 4)), i = Math.floor(f), j = Math.min(tab.length - 1, i + 1);
        return tab[i] + (tab[j] - tab[i]) * (f - i);
    }

    /**
     * Đường về theo HÌNH: mảng điểm px[], py[], quãng cộng dồn S[], hướng rot[] tại đỉnh, trọng số tốc độ w và "thời
     * gian" cộng dồn T[] (dT = dS / w). Không có opt.lanes thì dựng từ số logic (tròn r, tâm left / turnR, làn y / y + 2r).
     */
    Road.prototype._buildPath = function (V) {
        var xl, xr, cy, yu, yd, rl, rr, i, a;
        if (V) { xl = V.xl; xr = V.xr; cy = V.cy; yu = V.yu; yd = V.yd; rl = V.rl; rr = V.rr; }
        else {
            xl = this.left; xr = this.turnR; yu = this.y; yd = this.y + 2 * this.r; cy = this.y + this.r;
            rl = []; for (i = 0; i <= 45; i++) rl.push(this.r);
            rr = rl;
        }
        this.vl = xl; this.vr = xr; this.vcy = cy; this.vyu = yu; this.vyd = yd;
        var X = [], Y = [], C = [];                      // C = 1 trong khúc cua
        function push(x, y, c) { X.push(x); Y.push(y); C.push(c); }
        push(Math.min(this.right, xr), yu, 0);
        // nối đầu / cuối khúc cua cho khớp đúng tâm hai làn thẳng (bảng đo lệch vài px ở 0 / 180 độ): pha 24 độ
        function radius(tab, ang, r0, r1) {
            var r = rAt(tab, ang);
            if (ang < 24) r += (r0 - rAt(tab, 0)) * (1 - ang / 24);
            if (ang > 156) r += (r1 - rAt(tab, 180)) * ((ang - 156) / 24);
            return r;
        }
        for (a = 0; a <= 180; a += STEP_DEG) {
            var t = a * Math.PI / 180, R = radius(rr, a, cy - yu, yd - cy);
            push(xr + R * Math.sin(t), cy - R * Math.cos(t), a > 0 && a < 180 ? 1 : 0);
        }
        for (a = 180; a >= 0; a -= STEP_DEG) {
            var t2 = a * Math.PI / 180, R2 = radius(rl, a, cy - yu, yd - cy);
            push(xl - R2 * Math.sin(t2), cy - R2 * Math.cos(t2), a > 0 && a < 180 ? 1 : 0);
        }
        var n = X.length, S = [0], rot = [];
        for (i = 1; i < n; i++) S.push(S[i - 1] + Math.sqrt((X[i] - X[i - 1]) * (X[i] - X[i - 1]) + (Y[i] - Y[i - 1]) * (Y[i] - Y[i - 1])));
        for (i = 0; i < n; i++) {
            var p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1);
            rot.push(90 + Math.atan2(Y[q] - Y[p], X[q] - X[p]) * R2D);
        }
        for (i = 1; i < n; i++) while (rot[i] - rot[i - 1] < -180) rot[i] += 360;
        // trọng số tốc độ: vào cua K_IN, trong cua K_IN -> K_OUT, dốc RAMP px hai đầu (cos) -> bảng thời gian
        var cs = [], ce = [];
        for (i = 1; i < n; i++) {
            if (C[i] && !C[i - 1]) cs.push(S[i - 1]);
            if (!C[i] && C[i - 1]) ce.push(S[i]);
        }
        function w(sv) {
            var k = 1, m;
            for (var j = 0; j < cs.length; j++) {
                if (sv >= cs[j] && sv <= ce[j]) return K_IN + (K_OUT - K_IN) * (sv - cs[j]) / Math.max(1, ce[j] - cs[j]);
                if (sv < cs[j] && cs[j] - sv < RAMP) {
                    m = 0.5 - 0.5 * Math.cos(Math.PI * (cs[j] - sv) / RAMP);
                    k = Math.min(k, K_IN + (1 - K_IN) * m);
                }
                if (sv > ce[j] && sv - ce[j] < RAMP) {
                    m = 0.5 - 0.5 * Math.cos(Math.PI * (sv - ce[j]) / RAMP);
                    k = Math.min(k, K_OUT + (1 - K_OUT) * m);
                }
            }
            return k;
        }
        var W = [], T = [0];
        for (i = 0; i < n; i++) W.push(w(S[i]));
        for (i = 1; i < n; i++) T.push(T[i - 1] + (S[i] - S[i - 1]) * 2 / (W[i] + W[i - 1]));
        this.px = X; this.py = Y; this.S = S; this.rotT = rot; this.W = W; this.T = T; this.curve = C;
        this.cs = cs; this.ce = ce;                      // quãng đầu / cuối từng khúc cua (tiến độ cua out.cp)
        // làn dưới thẳng: từ cuối cua phải (điểm 1 + 180 / STEP_DEG) tới đầu cua trái
        var ib = 1 + 180 / STEP_DEG;
        this.uB0 = S[ib]; this.uB1 = S[ib + 1];
        this.total = S[n - 1];
        this.over = Math.max(0, xr - this.right);
    };

    /** Chỉ số đoạn chứa quãng v trong mảng tăng A (tìm nhị phân). */
    function seg(A, v) {
        var lo = 0, hi = A.length - 1;
        if (v <= A[0]) return 0;
        if (v >= A[hi]) return hi - 1;
        while (hi - lo > 1) { var m = (lo + hi) >> 1; if (A[m] <= v) lo = m; else hi = m; }
        return lo;
    }

    /** rx logic (0..returnLen) -> u hình: cùng tỉ lệ THỜI GIAN (chậm trong khúc cua, tổng thời gian giữ). */
    Road.prototype.uOfRx = function (rx) {
        var T = this.T, tt = Math.max(0, Math.min(1, (rx || 0) / this.rlen)) * T[T.length - 1], i = seg(T, tt);
        var f = (tt - T[i]) / Math.max(1e-6, T[i + 1] - T[i]);
        return this.S[i] + (this.S[i + 1] - this.S[i]) * f;
    };

    /** Hệ số tốc độ hình tại quãng u (1 đoạn thẳng, K_IN -> K_OUT trong cua) — hàng chờ chạy chậm lại trong cua. */
    Road.prototype.speedAt = function (u) {
        if (u >= this.total || u <= 0) return 1;
        var i = seg(this.S, u);
        return this.W[i];
    };

    /** u trên làn DƯỚI tại x hình (kẹp trong đoạn thẳng làn dưới) — chỗ máy bay từ bãi nhập vòng (SHBoard._stepTransit). */
    Road.prototype.uOfBottomX = function (x) { return Math.max(this.uB0, Math.min(this.uB1, this.uB0 + (this.vr - x))); };

    /** u của máy bay ACTIVE ở x logic trên làn trên (x < đầu cua trái thì lùi vào cua). */
    Road.prototype.uOfX = function (x) { return this.total + (x - this.vl); };

    Road.prototype._bez = function (t, out) {
        var u = 1 - t, A = this.b0, B = this.b1, C = this.b2;
        out.x = u * u * A[0] + 2 * u * t * B[0] + t * t * C[0];
        out.y = u * u * A[1] + 2 * u * t * B[1] + t * t * C[1];
        var dx = 2 * u * (B[0] - A[0]) + 2 * t * (C[0] - B[0]), dy = 2 * u * (B[1] - A[1]) + 2 * t * (C[1] - B[1]);
        out.rot = 90 + Math.atan2(dy, dx) * R2D;
        return out;
    };

    Road.prototype._blen = function () {
        var p = { x: 0, y: 0, rot: 0 }, q = { x: 0, y: 0, rot: 0 }, L = 0;
        this._bez(0, p);
        for (var i = 1; i <= 16; i++) {
            this._bez(i / 16, q);
            L += Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y));
            p.x = q.x; p.y = q.y;
        }
        return Math.max(1, L);
    };

    /** Điểm trên đường về theo quãng HÌNH u (0 = chỗ rẽ trên làn trên, total = đầu làn trên bên trái); out.curve = trong cua. */
    Road.prototype.along = function (u, out) {
        var S = this.S, i = seg(S, Math.max(0, Math.min(this.total, u)));
        var f = Math.max(0, Math.min(1, (u - S[i]) / Math.max(1e-6, S[i + 1] - S[i])));
        out.x = this.px[i] + (this.px[i + 1] - this.px[i]) * f;
        out.y = this.py[i] + (this.py[i + 1] - this.py[i]) * f;
        var r = this.rotT[i] + (this.rotT[i + 1] - this.rotT[i]) * f;
        out.rot = ((r % 360) + 360) % 360;
        out.curve = this.curve[i] || this.curve[i + 1] ? 1 : 0;
        out.cp = -1;                                     // tiến độ trong khúc cua 0..1 (SHBoard: drift quay đầu), -1 = ngoài cua
        for (var j = 0; j < this.cs.length; j++) {
            if (u >= this.cs[j] && u <= this.ce[j]) { out.cp = (u - this.cs[j]) / Math.max(1, this.ce[j] - this.cs[j]); break; }
        }
        return out;
    };

    /**
     * Chỗ HÌNH của máy bay ngoài đoạn hút (hàng chờ + đường về) để KHÔNG BAO GIỜ đè nhau (anh dặn 12/11): một chuỗi theo
     * quãng u trên đường về (0 = chỗ rẽ, total = đầu làn trên), thứ tự = thứ tự sẽ vào làn trên: hàng chờ (FIFO) rồi xe
     * đang về (rx giảm dần).
     *   - đầu hàng chờ: lùi khỏi điểm nhập đúng phần khe nhập còn thiếu (luật `_canEnter`) -> khi đủ khe thì nó vừa tới
     *     điểm nhập, vào làn trên không giật;
     *   - mỗi xe sau cách xe trước >= max(gap, nửa dài hai xe + pad) — gap = khoảng 2 máy bay chờ trên mockup (35 % / 72 %);
     *     xe đang về chạy đúng rx của logic, chỉ dừng lại sau đuôi hàng (rồi nhập hàng đúng chỗ đó);
     *   - chuỗi dài hơn đường về thì thu gap đều cho vừa; vẫn không vừa (rất hiếm, 10 máy bay lớn) thì THU NHỎ cả chuỗi
     *     (hệ số f) thay vì cho đè.
     * lenOf(c) = dài hình máy bay (px). Trả { uid: [u, f] } (dùng lại một object).
     */
    Road.prototype.spaceOut = function (track, lenOf) {
        var q = track.queue, ret = track.ret, list = this.chain || (this.chain = []), res = this._res || (this._res = {}), i;
        list.length = 0;
        for (var k in res) if (res.hasOwnProperty(k)) delete res[k];
        for (i = 0; i < q.length; i++) list.push(q[i]);
        if (ret.length) {
            var r0 = list.length;
            for (i = 0; i < ret.length; i++) list.push(ret[i]);
            var tail = list.slice(r0).sort(function (a, b) { return (b.rx || 0) - (a.rx || 0) || a.uid - b.uid; });
            for (i = 0; i < tail.length; i++) list[r0 + i] = tail[i];
        }
        var n = list.length;
        if (!n) return res;
        var nat = this._nat || (this._nat = []), len = this._len || (this._len = []), u = this._u || (this._u = []);
        var minX = Infinity;
        for (i = 0; i < track.cars.length; i++) if (track.cars[i].x < minX) minX = track.cars[i].x;
        for (i = 0; i < n; i++) {
            var c = list[i];
            len[i] = lenOf(c);
            if (c.state === 1) {
                if (i === 0) {
                    var need = (c.span + track.ringScale * track.spanLarge) * 0.5, have = minX === Infinity ? need : minX - this.left;
                    nat[i] = this.total - Math.max(0, need - have);
                } else nat[i] = this.total;
            } else nat[i] = Math.min(this.total, this.uOfRx(c.rx || 0));
        }
        var pad = this.queuePad;
        // mọi cặp liền nhau cách max(gap, không-đè) theo ĐÍCH của xe trước (xe đang về theo sau giữ sẵn khoảng gap -> tới
        // đuôi hàng là đúng chỗ, không phải lùi); xe vừa rời làn trên (u < 0 nếu giữ gap) chỉ cần không đè. Hàng chờ không
        // vừa đường về -> false (thu gap / thu nhỏ).
        // xe phải DỪNG (đích < chỗ tự nhiên) thì không được dừng sát chỗ rẽ: chừa uMin = đủ chỗ cho một máy bay dài nhất
        // trên làn trên đang tới chỗ rẽ (không thì đuôi hàng đè máy bay đang hút ở cuối làn trên)
        // máy bay ACTIVE dẫn đầu làn trên (x lớn nhất) đang tới chỗ rẽ: xe dừng nào cũng phải ở trước nó đủ xa
        var maxLen = this.maxLen, lead = null;
        for (i = 0; i < track.cars.length; i++) {
            var a = track.cars[i];
            if (a.state === 0 && (lead === null || a.x > lead.x)) lead = a;
        }
        var leadU = lead ? lead.x - this.right : -1e9, leadL = lead ? lenOf(lead) : 0;
        function pass(gap, f) {
            for (var j = 0; j < n; j++) {
                if (j === 0) { u[0] = nat[0]; continue; }
                var dmin = ((len[j - 1] + len[j]) * 0.5 + pad) * f, uj = Math.min(nat[j], u[j - 1] - Math.max(gap, dmin));
                var uMin = Math.max(((len[j] + Math.max(maxLen, len[j])) * 0.5 + pad) * f,
                                    leadU + ((len[j] + leadL) * 0.5 + pad) * f);
                if (uj < nat[j] - 0.5 && uj < uMin) {
                    if (list[j].state === 1) return false;
                    uj = Math.min(nat[j], u[j - 1] - dmin);
                    if (uj < nat[j] - 0.5 && uj < uMin) return false;
                }
                u[j] = uj;
            }
            return true;
        }
        // gap = khoảng mockup, thu theo sức chứa ray: hàng dài nhất = sức chứa - 1 (có hàng chờ thì luôn có >= 1 máy bay
        // trên làn trên chắn điểm nhập) phải vừa đường về
        var gap = Math.min(this.queueGap, (this.total - track.ringScale * track.spanLarge) / Math.max(1, track.capacity - 2));
        var f = 1, lo, hi, it;
        if (!pass(gap, 1)) {
            if (pass(0, 1)) {
                lo = 0; hi = gap;
                for (it = 0; it < 18; it++) { var mid = (lo + hi) * 0.5; if (pass(mid, 1)) lo = mid; else hi = mid; }
                gap = lo;
            } else {
                gap = 0; lo = 0.2; hi = 1;
                for (it = 0; it < 18; it++) { var mf = (lo + hi) * 0.5; if (pass(0, mf)) lo = mf; else hi = mf; }
                f = lo;
            }
            pass(gap, f);
        }
        // [đích, hệ số cỡ, chặn dưới: máy bay dẫn đầu làn trên tới chỗ rẽ thì xe nào đứng ở đầu đường về phải ở trước nó]
        for (i = 0; i < n; i++) res[list[i].uid] = [Math.max(0, u[i]), f, leadU + ((len[i] + leadL) * 0.5 + pad) * f];
        this.gapNow = gap;
        this.fNow = f;
        return res;
    };

    /** Điểm (x, y) tại quãng u của cả vòng: u <= total = đường về (along), u > total = làn trên x = trái + (u - total). */
    Road.prototype.posAt = function (u, out) {
        if (u <= this.total) return this.along(u, out);
        out.x = this.vl + (u - this.total);
        out.y = this.vyu;
        out.rot = 90;
        out.curve = 0;
        out.cp = -1;
        return out;
    };

    /**
     * Quãng u lớn nhất <= uPrev - d mà máy bay ở đó KHÔNG đè máy bay ở uPrev theo chỗ HÌNH trên màn: máy bay đường lăn
     * luôn gần nằm ngang (nghiêng <= 40 độ ở khúc cua) -> đè = |dx| < d VÀ |dy hình| < laneClear (= cao hình máy bay taxi;
     * hai làn hình cách 2r + nâng làn trên = 98 px không tính là đè). Khúc cua làm dây cung ngắn hơn cung -> lùi thêm.
     * Bước 4 px, tối đa 60 bước.
     */
    Road.prototype.limitBehind = function (uPrev, d) {
        var a = this._pa || (this._pa = { x: 0, y: 0, rot: 0 }), b = this._pb || (this._pb = { x: 0, y: 0, rot: 0 });
        this.posAt(uPrev, a);
        var u = uPrev - d, hc = this.laneClear;
        for (var i = 0; i < 60 && u > 0; i++) {
            this.posAt(u, b);
            if (Math.abs(a.x - b.x) >= d || Math.abs(this.visY(a.y) - this.visY(b.y)) >= hc) break;
            u -= 4;
        }
        return u;
    };

    /** y hình (y xuống) của điểm ở tâm làn y: trừ độ nâng làn trên nếu SHBoard gán `lift`. */
    Road.prototype.visY = function (y) { return this.lift ? y - this.lift(y) : y; };

    /** Tư thế trên đường về tại quãng u (hàng chờ / đường về dùng chung, xem spaceOut). */
    Road.prototype.alongPose = function (u, f, leg, out) {
        this.along(u, out);
        out.s = f;
        out.a = 1;
        out.lift = 0;
        out.leg = leg;
        return out;
    };

    Road.prototype.pose = function (c, out, queueIndex) {
        out.s = 1;
        out.a = 1;
        out.lift = 0;
        if (c.state === 2) {                                   // EXITING: nhánh đường băng + cất cánh
            // tăng tốc mạnh trên đường băng (vòng 7): quãng hình = tot x v^1,7 (x logic vẫn đều) -> chậm lúc rẽ, vọt khi bốc
            var tot = Math.max(1, this.removeX - this.right), v0 = Math.max(0, Math.min(1, (c.x - this.right) / tot));
            var d = tot * Math.pow(v0, 1.7);
            out.curve = 0;
            out.cp = -1;
            if (d <= this.blen) {
                this._bez(d / this.blen, out);
            } else {
                var rest = d - this.blen, span = Math.max(1, tot - this.blen), v = Math.min(1, rest / span);
                var deg = this.branchDeg + (this.climbDeg - this.branchDeg) * Math.min(1, v * 2);
                var a2 = (this.branchDeg + deg) * 0.5 / R2D;      // hướng trung bình đoạn cong (gần đúng)
                out.x = this.b2[0] + Math.cos(a2) * rest;
                out.y = this.b2[1] + Math.sin(a2) * rest;
                out.rot = 90 + deg;
                out.lift = v * v * (3 - 2 * v);
            }
            out.s = 1 + 0.4 * out.lift;
            var u = d / tot;
            out.a = u < 0.85 ? 1 : Math.max(0, 1 - (u - 0.85) / 0.15);
            out.leg = 'takeoff';
        } else if (c.state === 4) {                            // RETURN
            this.along(this.uOfRx(c.rx || 0), out);
            out.leg = 'ret';
        } else if (c.state === 1) {                            // QUEUED: chờ ở cuối khúc cua trái
            this.along(this.total - (queueIndex || 0) * this.queueGap - 1, out);
            out.leg = 'queue';
        } else {                                               // ACTIVE: làn trên, đúng x logic (trước đầu làn = trên cua trái)
            if (c.x < this.vl) this.along(this.total - (this.vl - c.x), out);
            else { out.x = c.x; out.y = this.vyu; out.rot = 90; out.curve = 0; out.cp = -1; }
            out.leg = 'top';
        }
        return out;
    };

    // ================================================================== vòng khép kín 'ring' (phương án C)
    /**
     * Hình của SHTrack 'ring': mọi chỗ đã THẬT trong logic (quãng s, không đè) nên ở đây chỉ đổi s -> điểm (không xếp chuỗi).
     *   ACTIVE: điểm trên vòng (làn trên y = yu từ xl tới xr, cua phải tâm (xr, cy), làn dưới y = yd, cua trái tâm (xl, cy));
     *     vừa nhập (c.mergeAge < MERGE_T): Bézier vạch dừng H -> giữa ngã ba (joinX, yd) -> điểm vòng, t = smoothstep.
     *   QUEUED: đường chờ = từ H xuống làn trên vòng quanh bãi rồi sang TRÁI theo làn đó; xe thứ k ở quãng q (SHBoard làm mượt).
     *   EXITING (anh 13/11 khuya: đường băng ngắn như mockup + cất cánh phải "đã"): p = tiến độ logic 0..1 (x rightX ->
     *     removeX, ~1,4 s). Pha lăn p 0..TK.pL: từ chỗ rẽ qua nhánh + đường băng tới CHỖ NHẤC BÁNH (cuối opt.fork), vận tốc
     *     đầu = vận tốc logic lúc rẽ (không khựng), tăng tốc đều; pha bay p TK.pL..1: thẳng theo trục đường băng thêm TK.climb
     *     px, vận tốc liền mạch rồi tăng tiếp (vụt qua mép trên màn). lift = smoothstep quanh chỗ nhấc bánh, cỡ 1 -> 1 + TK.grow
     *     (lại gần máy quay), chỉ mờ ở TK.fade cuối (lúc đó đã ra khỏi màn).
     * opt: { fork: [[x, y], ...], joinX, holdY, ringTop (tâm làn trên vòng quanh bãi), ringLeft (tâm cạnh trái), queueGap }.
     */
    var MERGE_T = 0.5;

    function Ring(sim, opt) {
        var t = sim.track;
        this.t = t;
        this.r = t.loopR;
        this.vl = t.xl; this.vr = t.xr; this.vyu = sim.trackY; this.vyd = sim.trackY + 2 * t.loopR; this.vcy = sim.trackY + t.loopR;
        this.y = this.vyu;
        this.right = t.rightX;
        this.removeX = t.removeX;
        this.joinX = opt.joinX || t.joinX;
        this.holdY = opt.holdY || this.vyd + 60;
        this.ringTop = opt.ringTop || this.holdY + 35;
        this.ringLeft = opt.ringLeft === undefined ? 35 : opt.ringLeft;
        this.ringRight = opt.ringRight === undefined ? 1045 : opt.ringRight;
        this.ringBot = opt.ringBot || this.ringTop + 700;
        this.queueGap = opt.queueGap || 150;
        this.cornerR = opt.cornerR || 28;
        this.lift = function () { return 0; };
        var F = opt.fork;
        if (!F || F.length < 2) {                       // không có số đo art: cung r 100 rồi thẳng lên y 150
            F = [];
            var rf = 100;
            for (var a = 0; a <= 90; a += 6) {
                var th = a * Math.PI / 180;
                F.push([this.right + rf * Math.sin(th), this.vyu - rf + rf * Math.cos(th)]);
            }
            F.push([this.right + rf, 150]);
        }
        this.fork = F;
        this.fS = [0];
        for (var i = 1; i < F.length; i++) {
            var dx = F[i][0] - F[i - 1][0], dy = F[i][1] - F[i - 1][1];
            this.fS.push(this.fS[i - 1] + Math.sqrt(dx * dx + dy * dy));
        }
        this.fLen = this.fS[F.length - 1];
        this.qSeg = Math.max(1, this.ringTop - this.holdY);
    }

    /** Điểm vòng tại quãng s (y xuống). out.rot (0 = mũi lên, 90 = phải), out.cp tiến độ trong cua (-1 ngoài cua). */
    Ring.prototype.at = function (s, out) {
        var t = this.t, r = this.r, LA = t.LA, b = Math.PI * r, th;
        s = ((s % t.P) + t.P) % t.P;
        out.curve = 0; out.cp = -1;
        if (s < LA) { out.x = this.vl + s; out.y = this.vyu; out.rot = 90; out.leg = 'top'; return out; }
        out.leg = 'ret';
        if (s < LA + b) {
            th = (s - LA) / r;
            out.x = this.vr + r * Math.sin(th); out.y = this.vcy - r * Math.cos(th); out.rot = 90 + th * R2D;
            out.curve = 1; out.cp = th / Math.PI;
            return out;
        }
        if (s < 2 * LA + b) { out.x = this.vr - (s - LA - b); out.y = this.vyd; out.rot = 270; return out; }
        th = (s - 2 * LA - b) / r;
        out.x = this.vl - r * Math.sin(th); out.y = this.vcy + r * Math.cos(th); out.rot = 270 + th * R2D;
        out.curve = 1; out.cp = th / Math.PI;
        return out;
    };

    /**
     * Điểm trên đường chờ tại quãng q (0 = vạch dừng, mũi lên; qua góc bo thì theo làn trên vòng quanh bãi RA XA đường nối,
     * rồi xuống cạnh). Hàng chờ HAI PHÍA (vòng 11): side 0 = phía trái (làn trên chạy sang phải tới đường nối, mũi phải),
     * side 1 = phía phải (gương: làn trên chạy sang trái, mũi trái) — máy bay từ bãi nhập hàng theo phía nó tới (mũi tên
     * vẽ trên art: làn dưới chạy từ giữa ra góc, hai cạnh đi lên, làn trên chạy vào đường nối).
     */
    Ring.prototype.queueAt = function (q, out, side) {
        var c = this.cornerR, a = this.qSeg, J = this.joinX, sg = side ? -1 : 1;
        out.curve = 0; out.cp = -1; out.leg = 'queue';
        if (q <= a - c) { out.x = J; out.y = this.holdY + q; out.rot = 0; return out; }
        var arc = Math.PI * c * 0.5;
        if (q <= a - c + arc) {                          // góc bo: tâm (joinX -/+ c, ringTop - c)
            var th = (q - (a - c)) / c;
            out.x = J - sg * c + sg * c * Math.cos(th); out.y = this.ringTop - c + c * Math.sin(th); out.rot = sg * th * R2D;
            return out;
        }
        var q2 = q - (a - c + arc), top = side ? (this.ringRight - c) - (J + c) : (J - c) - (this.ringLeft + c);   // làn trên tới góc
        if (q2 <= top) { out.x = J - sg * (c + q2); out.y = this.ringTop; out.rot = side ? 270 : 90; return out; }
        q2 -= top;
        var ex = side ? this.ringRight : this.ringLeft;
        if (q2 <= arc) {                                 // góc trên: tâm (cạnh +/- c, ringTop + c), từ làn trên xuống cạnh (mũi xoay về LÊN)
            var t2 = q2 / c;
            out.x = ex + sg * c - sg * c * Math.sin(t2); out.y = this.ringTop + c - c * Math.cos(t2); out.rot = (side ? 270 : 90) - sg * t2 * R2D;
            return out;
        }
        q2 -= arc;
        var sideLen = Math.max(0, this.ringBot - this.ringTop - 2 * c);
        if (q2 <= sideLen) { out.x = ex; out.y = this.ringTop + c + q2; out.rot = 0; return out; }     // cạnh: đi lên, mũi lên
        q2 -= sideLen;
        if (q2 <= arc) {                                 // góc dưới: tâm (cạnh +/- c, ringBot - c), từ cạnh xuống làn dưới (mũi xoay từ LÊN sang hướng góc)
            var t3 = q2 / c;
            out.x = ex + sg * c - sg * c * Math.cos(t3); out.y = this.ringBot - c + c * Math.sin(t3); out.rot = -sg * t3 * R2D;
            return out;
        }
        out.x = ex + sg * (c + q2 - arc); out.y = this.ringBot; out.rot = side ? 90 : 270;   // làn dưới: chạy từ giữa ra góc
        return out;
    };

    /** Quãng tối đa của đường chờ phía side (vạch dừng -> làn trên -> xuống cạnh -> góc dưới -> làn dưới tới giữa). */
    Ring.prototype.queueMax = function (side) {
        var c = this.cornerR, arc = Math.PI * c * 0.5, top = side ? this.ringRight - 2 * c - this.joinX : this.joinX - 2 * c - this.ringLeft;
        var bot = side ? this.ringRight - c - (this.ringLeft + this.ringRight) * 0.5 : (this.ringLeft + this.ringRight) * 0.5 - this.ringLeft - c;
        return this.qSeg - c + 3 * arc + top + Math.max(0, this.ringBot - this.ringTop - 2 * c) + Math.max(0, bot);
    };

    /**
     * Đường lăn (tâm làn, y xuống) từ điểm nhập làn vòng quanh bãi tới vạch dừng, theo mũi tên vẽ trên art (vòng 11): làn
     * dưới chạy từ giữa ra hai góc, hai cạnh đi lên, làn trên chạy vào đường nối x = joinX; góc = cung 1/4 bán kính cornerR
     * (bước ARC_STEP độ). edge = mép bãi máy bay vừa ra, (ex, ey) = chỗ ra; điểm nhập = hình chiếu chỗ ra lên làn tiến thêm
     * `ahead` px theo chiều chạy (kẹp trước góc). Trả mảng {x, y, arc} (điểm đầu = điểm nhập, cuối = vạch dừng), out.side =
     * phía hàng chờ (0 trái / 1 phải).
     */
    var ARC_STEP = 10;
    Ring.prototype.lanePts = function (edge, ex, ey, ahead, out) {
        var T = this.ringTop, L = this.ringLeft, Rr = this.ringRight, B = this.ringBot, c = this.cornerR, J = this.joinX, side = 0, yS = null;
        out.length = 0;
        function p(x, y, arc) { out.push({ x: x, y: y, arc: arc ? 1 : 0 }); }
        function arc(cx, cy, a0, a1) {                   // cung tâm (cx, cy) từ góc a0 tới a1 (độ, 0 = +x, 90 = +y xuống), bỏ điểm đầu
            var n = Math.max(1, Math.round(Math.abs(a1 - a0) / ARC_STEP));
            for (var k = 1; k <= n; k++) { var t = (a0 + (a1 - a0) * k / n) / R2D; p(cx + c * Math.cos(t), cy + c * Math.sin(t), 1); }
        }
        if (edge === 'bottom') {
            if (ex < (L + Rr) * 0.5) { side = 0; var x0 = Math.max(L + c, Math.min(ex - ahead, Rr - c)); p(x0, B, 0); if (x0 > L + c + 0.5) p(L + c, B, 0); arc(L + c, B - c, 90, 180); yS = B - c; edge = 'left'; }
            else { side = 1; var x1 = Math.min(Rr - c, Math.max(ex + ahead, L + c)); p(x1, B, 0); if (x1 < Rr - c - 0.5) p(Rr - c, B, 0); arc(Rr - c, B - c, 90, 0); yS = B - c; edge = 'right'; }
        }
        if (edge === 'left') {
            side = 0;
            if (yS === null) { yS = Math.max(T + c, Math.min(B - c, ey - ahead)); p(L, yS, 0); }
            if (yS > T + c + 0.5) p(L, T + c, 0);
            arc(L + c, T + c, 180, 270);
            p(J - c, T, 0);
            arc(J - c, T - c, 90, 0);
        } else if (edge === 'right') {
            side = 1;
            if (yS === null) { yS = Math.max(T + c, Math.min(B - c, ey - ahead)); p(Rr, yS, 0); }
            if (yS > T + c + 0.5) p(Rr, T + c, 0);
            arc(Rr - c, T + c, 0, -90);
            p(J + c, T, 0);
            arc(J + c, T - c, 90, 180);
        } else if (Math.abs(ex - J) <= c) {              // ra ngay dưới đường nối: lên thẳng vạch dừng
            side = ex <= J ? 0 : 1;
        } else if (ex < J) {                             // mép trên bên trái: vào làn trên chạy sang phải tới đường nối
            side = 0;
            var xa = Math.min(ex + ahead, J - c);
            p(xa, T, 0);
            if (xa < J - c - 0.5) p(J - c, T, 0);
            arc(J - c, T - c, 90, 0);
        } else {
            side = 1;
            var xb = Math.max(ex - ahead, J + c);
            p(xb, T, 0);
            if (xb > J + c + 0.5) p(J + c, T, 0);
            arc(J + c, T - c, 90, 180);
        }
        p(J, this.holdY, 0);
        out.side = side;
        return out;
    };

    /** Cất cánh vòng C: pL = tiến độ lúc nhấc bánh, climb = quãng bay sau đó (px), pre / rise = lift bắt đầu trước pL / dài,
     *  grow = cỡ thêm khi bay lên, fade = phần cuối mờ dần. */
    Ring.TK = { pL: 0.42, climb: 640, pre: 0.04, rise: 0.3, grow: 0.7, fade: 0.06 };

    Ring.prototype._forkAt = function (d, out) {
        var F = this.fork, S = this.fS, i = 0;
        if (d >= this.fLen) {                            // quá đỉnh đường băng: bay tiếp thẳng lên
            var n = F.length, ex = F[n - 1][0] - F[n - 2][0], ey = F[n - 1][1] - F[n - 2][1], el = Math.sqrt(ex * ex + ey * ey) || 1;
            out.x = F[n - 1][0] + ex / el * (d - this.fLen); out.y = F[n - 1][1] + ey / el * (d - this.fLen);
            out.rot = 90 + Math.atan2(ey, ex) * R2D;
            return out;
        }
        while (i < S.length - 2 && S[i + 1] < d) i++;
        var f = Math.max(0, Math.min(1, (d - S[i]) / Math.max(1e-6, S[i + 1] - S[i])));
        out.x = F[i][0] + (F[i + 1][0] - F[i][0]) * f;
        out.y = F[i][1] + (F[i + 1][1] - F[i][1]) * f;
        out.rot = 90 + Math.atan2(F[i + 1][1] - F[i][1], F[i + 1][0] - F[i][0]) * R2D;
        return out;
    };

    Ring.prototype.pose = function (c, out, q, side) {
        out.s = 1; out.a = 1; out.lift = 0;
        if (c.state === 2) {                                   // EXITING: nhánh rẽ + đường băng ngắn + cất cánh
            var t = this.t, K = Ring.TK, tot = Math.max(1, this.removeX - this.right), p = Math.max(0, Math.min(1, (c.x - this.right) / tot));
            var T = tot / Math.max(1, t.cruise * (t.exitMult || 1)), v0 = t.cruise * (t.rushMult || 1), F = this.fLen, d, u, k, m, vL;
            k = Math.min(1, v0 * T * K.pL / Math.max(1, F));                    // dốc đầu = vận tốc lúc rẽ
            vL = F * (k + 2 * (1 - k)) / (K.pL * T);                             // vận tốc lúc nhấc bánh
            if (p <= K.pL) { u = p / K.pL; d = F * (k * u + (1 - k) * u * u); }
            else {
                u = (p - K.pL) / (1 - K.pL);
                m = Math.min(1, vL * (1 - K.pL) * T / K.climb);
                d = F + K.climb * (m * u + (1 - m) * u * u);
            }
            this._forkAt(d, out);
            out.curve = 0; out.cp = -1;
            var w = Math.max(0, Math.min(1, (p - K.pL + K.pre) / K.rise));
            out.lift = w * w * (3 - 2 * w);
            out.s = 1 + K.grow * out.lift;
            out.a = p < 1 - K.fade ? 1 : Math.max(0, (1 - p) / K.fade);
            out.leg = 'takeoff';
            return out;
        }
        if (c.state === 1) return this.queueAt(q || 0, out, side || 0);  // QUEUED (q = quãng hình trên đường chờ phía side)
        this.at(c.s, out);
        if (c.mergeAge !== undefined && c.mergeAge < MERGE_T) {
            var u = Math.max(0, Math.min(1, c.mergeAge / MERGE_T)), w = u * u * (3 - 2 * u), m = 1 - w;
            var x0 = this.joinX, y0 = this.holdY, x1 = this.joinX, y1 = this.vyd, x2 = out.x, y2 = out.y;
            out.x = m * m * x0 + 2 * m * w * x1 + w * w * x2;
            out.y = m * m * y0 + 2 * m * w * y1 + w * w * y2;
            var dx = 2 * m * (x1 - x0) + 2 * w * (x2 - x1), dy = 2 * m * (y1 - y0) + 2 * w * (y2 - y1);
            if (dx * dx + dy * dy > 1e-6) out.rot = 90 + Math.atan2(dy, dx) * R2D;
            else out.rot = 0;
            out.leg = 'merge';
        }
        return out;
    };

    return {
        create: function (sim, opt) { return new Road(sim, opt); },
        createRing: function (sim, opt) { return new Ring(sim, opt || {}); },
        MERGE_T: MERGE_T
    };
})();
