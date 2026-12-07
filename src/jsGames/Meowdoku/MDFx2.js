// FILE: src/jsGames/Meowdoku/MDFx2.js
/**
 * MDFx2 — phần vẽ đường + hiệu ứng bàn của Meowdoku:
 *   - Builder: port y hệt LineBuilder Godot 4.6 (scene/2d/line_builder.cpp) — dải tam giác của Line2D: width_curve
 *     (Curve::sample_baked), gradient (Gradient::get_color_at_offset), texture_mode NONE / TILE / STRETCH, joint SHARP /
 *     BEVEL / ROUND, cap NONE / BOX / ROUND, closed. Line2D::_draw (line_2d.cpp:273-305): < 2 điểm hoặc width 0 thì
 *     không vẽ; antialiased không đổi hình (4.6 bỏ qua cờ này).
 *   - LineDraw: gắn lên node Line2D của MDLayout thay DRAW.Line2D mặc định (DrawNode đoạn thẳng, không texture /
 *     gradient / bề rộng cong): cc.GLNode + shader dựng sẵn ShaderPositionTextureColor (CC_MVPMatrix), đỉnh nhân sẵn
 *     alpha x màu hiển thị của node (modulate / self_modulate). Texture + blend gắn qua "sprite mồi" 1 texel trong suốt
 *     đứng ngay trước GLNode (renderer flush lô sprite trước CustomCommand nên texture / blend đi qua bộ đệm trạng thái
 *     GL của cocos — cách của MHTrail.js). Hình chỉ dựng lại khi điểm / thuộc tính đổi; vẽ trong draw(), không tạo cc.p.
 *   - TrailPreview: addons/trail_preview/tw.gd (vệt sáng của điểm bay: ScoreTrail trong effect_score_trail.tscn).
 *   - BoardPatternSweepOverlay: scripts/module/game/view/board_pattern_sweep_overlay.gd (board_intro 4 -> is_pattern_sweep,
 *     board_intro_config.gd:31-32): làm tối bàn trừ ô vùng đặc biệt, viền Line2D quanh vùng, dải sáng quét chéo.
 *   - PreCatFxDirector: pre_cat_fx_director.gd — pre_cat_fx = 0 (đóng băng) không có biến thể (:32-51, :102-105): chỉ cổng.
 * Không có gl (test dưới cocos giả) thì bỏ phần vẽ GL / ClippingNode, logic + hình học vẫn chạy (LineDraw.geometry).
 */
var MDFx2 = (function () {
    var PI = Math.PI;
    var CMP_EPSILON = 0.00001;
    var JOINT_SHARP = 0, JOINT_BEVEL = 1, JOINT_ROUND = 2;          // Line2D::LineJointMode
    var CAP_NONE = 0, CAP_BOX = 1, CAP_ROUND = 2;                    // Line2D::LineCapMode
    var TEX_NONE = 0, TEX_TILE = 1, TEX_STRETCH = 2;                 // Line2D::LineTextureMode
    var UP = 0, DOWN = 1;                                            // LineBuilder::Orientation

    function num(v, dv) { return typeof v === 'number' ? v : dv; }
    function isZeroApprox(v) { return Math.abs(v) < CMP_EPSILON; }
    /** Math::is_equal_approx (float). */
    function eqApprox(a, b) {
        if (a === b) return true;
        var tol = CMP_EPSILON * Math.abs(a);
        if (tol < CMP_EPSILON) tol = CMP_EPSILON;
        return Math.abs(a - b) < tol;
    }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function live(n) { return n && n.lazy && n.real ? n.real : n; }
    function canGL() {
        return typeof cc !== 'undefined' && !!cc.GLNode && typeof gl !== 'undefined' && !!gl && !!cc.shaderCache;
    }

    // ------------------------------------------------------------------ Curve (scene/resources/curve.cpp)
    /** Điểm của tài nguyên curve JSON {k:'curve', pts:[[x, y], lt, rt, lmode, rmode, ...]} (cache trên tài nguyên). */
    function curveData(res) {
        if (res._mdC) return res._mdC;
        var p = res.pts || [], c = { xs: [], ys: [], lt: [], rt: [], n: 0 };
        for (var i = 0; i + 4 < p.length + 1 && p[i]; i += 5) {
            c.xs.push(+p[i][0]); c.ys.push(+p[i][1]); c.lt.push(num(p[i + 1], 0)); c.rt.push(num(p[i + 2], 0));
        }
        c.n = c.xs.length;
        c.minD = num(res.min_domain, 0);
        c.range = num(res.max_domain, 1) - c.minD;
        c.res = Math.max(1, num(res.bake_resolution, 100));     // _bake_resolution mặc định 100 (curve.h)
        res._mdC = c;
        return c;
    }
    /** Curve::get_index (:123-149): tìm nhị phân cận dưới. */
    function curveIndex(c, off) {
        var imin = 0, imax = c.n - 1;
        while (imax - imin > 1) {
            var m = (imin + imax) >> 1, a = c.xs[m], b = c.xs[m + 1];
            if (a < off && b < off) imin = m;
            else if (a > off) imax = m;
            else return m;
        }
        if (off > c.xs[imax]) return imax;
        return imin;
    }
    /** Math::bezier_interpolate. */
    function bezier(s, c1, c2, e, t) {
        var o = 1.0 - t, o2 = o * o, t2 = t * t;
        return s * o2 * o + c1 * o2 * t * 3.0 + c2 * o * t2 * 3.0 + e * t2 * t;
    }
    /** Curve::sample (:379-400) + sample_local_nocheck (:402-430). */
    function curveSampleC(c, off) {
        if (!c.n) return 0;
        if (c.n === 1) return c.ys[0];
        var i = curveIndex(c, off);
        if (i === c.n - 1) return c.ys[i];
        var local = off - c.xs[i];
        if (i === 0 && local <= 0) return c.ys[0];
        var d = c.xs[i + 1] - c.xs[i];
        if (isZeroApprox(d)) return c.ys[i + 1];
        local /= d;
        d /= 3.0;
        return bezier(c.ys[i], c.ys[i] + d * c.rt[i], c.ys[i + 1] - d * c.lt[i + 1], c.ys[i + 1], local);
    }
    function curveSample(res, off) { return curveSampleC(curveData(res), off); }
    /** Curve::sample_baked (:532-569) với bộ đệm _bake (:502-523). */
    function curveBaked(res, off) {
        var c = curveData(res), b = c.baked, R = c.res, i;
        if (!isFinite(off)) return 0;
        if (!b) {
            b = c.baked = [];
            for (i = 0; i < R; i++) b.push(0);
            for (i = 1; i < R - 1; i++) b[i] = curveSampleC(c, c.range * i / (R - 1) + c.minD);
            if (c.n) { b[0] = c.ys[0]; b[R - 1] = c.ys[c.n - 1]; }
        }
        if (R === 1) return b[0];
        var fi = (off - c.minD) / c.range * (R - 1);
        i = Math.floor(fi);
        if (i < 0) { i = 0; fi = 0; } else if (i >= R) { i = R - 1; fi = 0; }
        if (i + 1 < R) return b[i] + (b[i + 1] - b[i]) * (fi - i);
        return b[R - 1];
    }

    // ------------------------------------------------------------------ Gradient (scene/resources/gradient.h)
    function gradData(res) {
        if (res._mdG) return res._mdG;
        var offs = res.offsets || [], cols = res.colors || [], pts = [], i;
        for (i = 0; i < offs.length; i++) {
            var cv = cols[i] && cols[i].c ? cols[i].c : (cols[i] || [0, 0, 0, 1]);
            pts.push({ o: +offs[i], c: [cv[0], cv[1], cv[2], cv[3] === undefined ? 1 : cv[3]], k: i });
        }
        pts.sort(function (a, b) { return a.o - b.o || a.k - b.k; });           // _update_sorting
        res._mdG = { p: pts, interp: num(res.interp, 0) };
        return res._mdG;
    }
    function setC(out, c) { out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; out[3] = c[3]; return out; }
    function cubicI(from, to, pre, post, w) {           // Math::cubic_interpolate
        return 0.5 * ((from * 2.0) + (-pre + to) * w + (2.0 * pre - 5.0 * from + 4.0 * to - post) * (w * w) +
            (-pre + 3.0 * from - 3.0 * to + post) * (w * w * w));
    }
    /** Gradient::get_color_at_offset: tìm nhị phân, LINEAR lerp / CONSTANT / CUBIC; ghi vào out. */
    function gradAt(res, off, out) {
        var g = gradData(res), P = g.p, n = P.length;
        if (!n) return setC(out, [0, 0, 0, 1]);
        var low = 0, high = n - 1, mid = 0;
        while (low <= high) {
            mid = (low + high) >> 1;
            if (P[mid].o > off) high = mid - 1;
            else if (P[mid].o < off) low = mid + 1;
            else return setC(out, P[mid].c);
        }
        if (P[mid].o > off) mid--;
        var first = mid, second = mid + 1;
        if (second >= n) return setC(out, P[n - 1].c);
        if (first < 0) return setC(out, P[0].c);
        var a = P[first], b = P[second], r = (off - a.o) / (b.o - a.o), k;
        if (g.interp === 1) return setC(out, a.c);
        if (g.interp === 2) {
            var p0 = first - 1 < 0 ? first : first - 1, p3 = second + 1 >= n ? second : second + 1;
            for (k = 0; k < 4; k++) out[k] = cubicI(a.c[k], b.c[k], P[p0].c[k], P[p3].c[k], r);
            return out;
        }
        for (k = 0; k < 4; k++) out[k] = a.c[k] + (b.c[k] - a.c[k]) * r;
        return out;
    }
    function gradFirst(res, out) { var P = gradData(res).p; return setC(out, P.length ? P[0].c : [0, 0, 0, 1]); }
    function gradLast(res, out) { var P = gradData(res).p; return setC(out, P.length ? P[P.length - 1].c : [0, 0, 0, 1]); }

    // ------------------------------------------------------------------ Geometry2D::segment_intersects_segment
    var _ix = 0, _iy = 0;
    function segInter(ax, ay, bx, by, cx, cy, dx, dy) {
        var Bx = bx - ax, By = by - ay, Cx = cx - ax, Cy = cy - ay, Dx = dx - ax, Dy = dy - ay;
        var ABlen = Bx * Bx + By * By;
        if (ABlen <= 0) return false;
        var Bnx = Bx / ABlen, Bny = By / ABlen;
        var c1 = Cx * Bnx + Cy * Bny, c2 = Cy * Bnx - Cx * Bny;
        var d1 = Dx * Bnx + Dy * Bny, d2 = Dy * Bnx - Dx * Bny;
        if ((c2 < -CMP_EPSILON && d2 < -CMP_EPSILON) || (c2 > CMP_EPSILON && d2 > CMP_EPSILON)) return false;
        if (eqApprox(c2, d2)) return false;
        var ABpos = d1 + (c1 - d1) * d2 / (d2 - c2);
        if (ABpos < 0 || ABpos > 1) return false;
        _ix = ax + Bx * ABpos;
        _iy = ay + By * ABpos;
        return true;
    }

    // ------------------------------------------------------------------ LineBuilder (line_builder.cpp)
    /** Mảng ra dùng lại giữa các lần dựng: vx/vy (đỉnh), col (4 số / màu; 1 màu nếu không gradient), ux/uy, idx. */
    function Builder() {
        this.vx = []; this.vy = []; this.col = []; this.ux = []; this.uy = []; this.idx = [];
        this.nv = 0; this.nc = 0; this.nu = 0; this.ni = 0;
        this._ic = false; this._tm = TEX_NONE; this._rp = 8;
        this._last = [0, 0];
        this._c0 = [0, 0, 0, 1]; this._c1 = [0, 0, 0, 1]; this._ce = [0, 0, 0, 1];
    }
    Builder.prototype = {
        _v: function (x, y) { this.vx[this.nv] = x; this.vy[this.nv] = y; return this.nv++; },
        _c: function (r, g, b, a) { var k = this.nc * 4; this.col[k] = r; this.col[k + 1] = g; this.col[k + 2] = b; this.col[k + 3] = a; this.nc++; },
        _uv: function (u, v) { this.ux[this.nu] = u; this.uy[this.nu] = v; this.nu++; },
        _i: function (a) { this.idx[this.ni++] = a; },
        /** strip_begin (:434-452). */
        _stripBegin: function (ux, uy, dx, dy, c, uvx) {
            var vi = this.nv;
            this._v(ux, uy); this._v(dx, dy);
            if (this._ic) { this._c(c[0], c[1], c[2], c[3]); this._c(c[0], c[1], c[2], c[3]); }
            if (this._tm !== TEX_NONE) { this._uv(uvx, 0); this._uv(uvx, 1); }
            this._last[UP] = vi;
            this._last[DOWN] = vi + 1;
        },
        /** strip_add_quad (:454-479). */
        _stripAddQuad: function (ux, uy, dx, dy, c, uvx) {
            var vi = this.nv, L = this._last;
            this._v(ux, uy); this._v(dx, dy);
            if (this._ic) { this._c(c[0], c[1], c[2], c[3]); this._c(c[0], c[1], c[2], c[3]); }
            if (this._tm !== TEX_NONE) { this._uv(uvx, 0); this._uv(uvx, 1); }
            this._i(L[UP]); this._i(vi + 1); this._i(L[DOWN]);
            this._i(L[UP]); this._i(vi); this._i(vi + 1);
            L[UP] = vi;
            L[DOWN] = vi + 1;
        },
        /** strip_add_tri (:481-503). */
        _stripAddTri: function (x, y, ori) {
            var vi = this.nv, L = this._last, opp = ori === UP ? DOWN : UP;
            this._v(x, y);
            if (this._ic) { var k = (this.nc - 1) * 4, C = this.col; this._c(C[k], C[k + 1], C[k + 2], C[k + 3]); }
            if (this._tm !== TEX_NONE) { var li = L[opp]; this._uv(this.ux[li], this.uy[li]); }
            this._i(L[opp]); this._i(vi); this._i(L[ori]);
            L[opp] = vi;
        },
        /** strip_add_arc (:505-532). */
        _stripAddArc: function (cx, cy, ad, ori) {
            var opp = ori === UP ? DOWN : UP, li = this._last[opp];
            var bx = this.vx[li] - cx, by = this.vy[li] - cy, radius = Math.sqrt(bx * bx + by * by);
            var step = PI / this._rp, steps = Math.abs(ad) / step;
            if (ad < 0) step = -step;
            var t = Math.atan2(by, bx), end = t + ad;
            for (var ti = 0; ti < steps; ++ti, t += step) this._stripAddTri(cx + Math.cos(t) * radius, cy + Math.sin(t) * radius, ori);
            this._stripAddTri(cx + Math.cos(end) * radius, cy + Math.sin(end) * radius, ori);
        },
        /** new_arc (:534-598): quạt riêng, UV lấy trong ô vuông uv_rect (rx, ry, rw, rh). */
        _newArc: function (cx, cy, bx, by, ad, c, rx, ry, rw, rh) {
            var radius = Math.sqrt(bx * bx + by * by), step = PI / this._rp, steps = Math.abs(ad) / step, ti;
            if (ad < 0) step = -step;
            var t = Math.atan2(by, bx), end = t + ad, ttb = -PI / 2.0, tt = ttb, tex = this._tm !== TEX_NONE;
            var vi = this.nv;
            this._v(cx, cy);
            if (this._ic) this._c(c[0], c[1], c[2], c[3]);
            if (tex) this._uv(rx + rw * 0.5, ry + rh * 0.5);
            for (ti = 0; ti < steps; ++ti, t += step) {
                this._v(cx + Math.cos(t) * radius, cy + Math.sin(t) * radius);
                if (this._ic) this._c(c[0], c[1], c[2], c[3]);
                if (tex) {
                    this._uv(rx + rw * 0.5 * (Math.cos(tt) + 1.0), ry + rh * 0.5 * (Math.sin(tt) + 1.0));
                    tt += step;
                }
            }
            this._v(cx + Math.cos(end) * radius, cy + Math.sin(end) * radius);
            if (this._ic) this._c(c[0], c[1], c[2], c[3]);
            if (tex) {
                tt = ttb + ad;
                this._uv(rx + rw * 0.5 * (Math.cos(tt) + 1.0), ry + rh * 0.5 * (Math.sin(tt) + 1.0));
            }
            var vi0 = vi;
            for (ti = 0; ti < steps; ++ti) { this._i(vi0); this._i(++vi); this._i(vi + 1); }
        },
        /**
         * LineBuilder::build (:45-432). o = {xs, ys, n, closed, width, curve (tài nguyên curve | null), gradient (tài
         * nguyên grad | null), default_color [r,g,b,a], texture_mode, joint_mode, begin_cap, end_cap, sharp_limit,
         * round_precision, tile_aspect}. Toạ độ Godot cục bộ của Line2D (y xuống).
         */
        build: function (o) {
            this.nv = 0; this.nc = 0; this.nu = 0; this.ni = 0;
            this._last[0] = 0; this._last[1] = 0;
            var xs = o.xs, ys = o.ys, n = o.n, i, t;
            if (n < 2) return;
            if (!(o.tile_aspect > 0)) return;
            var width = o.width, hw = width / 2, hwSq = hw * hw, slSq = o.sharp_limit * o.sharp_limit;
            var wrap = !!o.closed && n > 2;
            var grad = o.gradient || null, curve = o.curve || null;
            this._ic = !!grad;
            var rc = !!curve, tm = this._tm = o.texture_mode;
            this._rp = o.round_precision;
            var bcap = o.begin_cap, ecap = o.end_cap, jmode = o.joint_mode, ta = o.tile_aspect;
            var dreq = this._ic || rc || tm === TEX_TILE || tm === TEX_STRETCH;
            var p0x = xs[0], p0y = ys[0];
            var f0x = xs[1] - p0x, f0y = ys[1] - p0y;
            t = f0x * f0x + f0y * f0y;
            if (t !== 0) { t = Math.sqrt(t); f0x /= t; f0y /= t; }
            var u0x = f0y, u0y = -f0x;                                  // orthogonal() = (y, -x)
            var pu0x = p0x, pu0y = p0y, pd0x = p0x, pd0y = p0y;
            var c0 = this._c0, c1 = this._c1;
            c0[0] = c0[1] = c0[2] = 0; c0[3] = 1; c1[0] = c1[1] = c1[2] = 0; c1[3] = 1;
            var cd1 = 0, total = 0, wf = 1, mhw = hw;
            if (rc) { wf = curveBaked(curve, 0); mhw = hw * wf; }
            if (dreq) {
                for (i = 1; i < n; i++) total += dist(xs[i], ys[i], xs[i - 1], ys[i - 1]);
                if (wrap) total += dist(xs[n - 1], ys[n - 1], p0x, p0y);
                else {
                    if (bcap === CAP_BOX || bcap === CAP_ROUND) total += mhw;
                    if (ecap === CAP_BOX || ecap === CAP_ROUND) total += rc ? hw * curveBaked(curve, 1) : hw;
                }
            }
            if (dreq && isZeroApprox(total)) return;
            if (this._ic) gradFirst(grad, c0);
            else { var dc = o.default_color; this._c(dc[0], dc[1], dc[2], dc[3]); }
            var uvx0 = 0, uvx1 = 0;
            pu0x += u0x * mhw; pu0y += u0y * mhw;
            pd0x -= u0x * mhw; pd0y -= u0y * mhw;
            if (!wrap) {
                if (bcap === CAP_BOX) {
                    pu0x -= f0x * mhw; pu0y -= f0y * mhw;
                    pd0x -= f0x * mhw; pd0y -= f0y * mhw;
                    cd1 = mhw;
                } else if (bcap === CAP_ROUND) {
                    if (tm === TEX_TILE) uvx0 = wf * 0.5 / ta;
                    else if (tm === TEX_STRETCH) uvx0 = width * wf / total;
                    this._newArc(p0x, p0y, pu0x - p0x, pu0y - p0y, -PI, c0, 0, 0, uvx0 * 2, 1);
                    cd1 = mhw;
                }
                this._stripBegin(pu0x, pu0y, pd0x, pd0y, c0, uvx0);
            }
            var segs = wrap ? n : n - 2, first = wrap ? -1 : 1;
            var fpux = 0, fpuy = 0, fpdx = 0, fpdy = 0, firstSharp = false;
            var q1x = 0, q1y = 0;
            for (i = first; i <= segs; ++i) {
                var k1 = i === -1 ? n - 1 : i % n, k2 = (i + 1) % n;
                q1x = xs[k1]; q1y = ys[k1];
                var q2x = xs[k2], q2y = ys[k2];
                var f1x = q2x - q1x, f1y = q2y - q1y;
                t = f1x * f1x + f1y * f1y;
                if (t !== 0) { t = Math.sqrt(t); f1x /= t; f1y /= t; }
                var u1x = f1y, u1y = -f1x;
                var ori = (u0x * f1x + u0y * f1y) > 0 ? UP : DOWN;
                if (dreq && i >= 1) cd1 += dist(p0x, p0y, q1x, q1y);
                if (this._ic) gradAt(grad, cd1 / total, c1);
                if (rc) { wf = curveBaked(curve, cd1 / total); mhw = hw * wf; }
                var in0x = u0x * mhw, in0y = u0y * mhw, in1x = u1x * mhw, in1y = u1y * mhw;
                if (ori === DOWN) { in0x = -in0x; in0y = -in0y; in1x = -in1x; in1y = -in1y; }
                var inter = segInter(p0x + in0x, p0y + in0y, q1x + in0x, q1y + in0y, q1x + in1x, q1y + in1y,
                    q2x + in1x, q2y + in1y);
                var cix, ciy, cox, coy;
                if (inter) { cix = _ix; ciy = _iy; cox = 2 * q1x - cix; coy = 2 * q1y - ciy; }
                else { cix = q1x + in0x; ciy = q1y + in0y; cox = q1x - in0x; coy = q1y - in0y; }
                var cux, cuy, cdx, cdy;
                if (ori === UP) { cux = cix; cuy = ciy; cdx = cox; cdy = coy; }
                else { cux = cox; cuy = coy; cdx = cix; cdy = ciy; }
                var jm = jmode, pu1x, pu1y, pd1x, pd1y;
                if (inter) {
                    var dsq = (cox - q1x) * (cox - q1x) + (coy - q1y) * (coy - q1y);
                    if (jm === JOINT_SHARP && dsq / (hwSq * wf * wf) > slSq) jm = JOINT_BEVEL;
                    if (jm === JOINT_SHARP) { pu1x = cux; pu1y = cuy; pd1x = cdx; pd1y = cdy; }
                    else if (ori === UP) { pu1x = cux; pu1y = cuy; pd1x = q1x - u0x * mhw; pd1y = q1y - u0y * mhw; }
                    else { pu1x = q1x + u0x * mhw; pu1y = q1y + u0y * mhw; pd1x = cdx; pd1y = cdy; }
                } else {
                    if (jm === JOINT_SHARP) jm = JOINT_BEVEL;
                    pu1x = cux; pu1y = cuy; pd1x = cdx; pd1y = cdy;
                }
                if (tm === TEX_TILE) uvx1 = cd1 / (width * ta);
                else if (tm === TEX_STRETCH) uvx1 = cd1 / total;
                setC(c0, c1);
                u0x = u1x; u0y = u1y; f0x = f1x; f0y = f1y; p0x = q1x; p0y = q1y;
                if (inter) {
                    if (jm === JOINT_SHARP) { pu0x = pu1x; pu0y = pu1y; pd0x = pd1x; pd0y = pd1y; }
                    else if (ori === UP) { pu0x = cux; pu0y = cuy; pd0x = q1x - u1x * mhw; pd0y = q1y - u1y * mhw; }
                    else { pu0x = q1x + u1x * mhw; pu0y = q1y + u1y * mhw; pd0x = cdx; pd0y = cdy; }
                } else {
                    pu0x = q1x + u1x * mhw; pu0y = q1y + u1y * mhw;
                    pd0x = q1x - u1x * mhw; pd0y = q1y - u1y * mhw;
                }
                if (i === -1) continue;                                 // lượt "đi giả" của đường kín
                if (wrap && i === 0) {
                    var mx = (pu1x + pd1x) / 2, my = (pu1y + pd1y) / 2, lf = 1.0 / wf;
                    fpux = mx + (pu1x - mx) * lf; fpuy = my + (pu1y - my) * lf;
                    fpdx = mx + (pd1x - mx) * lf; fpdy = my + (pd1y - my) * lf;
                    firstSharp = jm === JOINT_SHARP;
                }
                if (wrap && rc && !firstSharp && i === segs) {
                    var fx = (fpux + fpdx) / 2, fy = (fpuy + fpdy) / 2;
                    this._stripAddQuad(fx + (fpux - fx) * wf, fy + (fpuy - fy) * wf, fx + (fpdx - fx) * wf,
                        fy + (fpdy - fy) * wf, c1, uvx1);
                    return;
                }
                this._stripAddQuad(pu1x, pu1y, pd1x, pd1y, c1, uvx1);
                if (jm !== JOINT_SHARP) {
                    var cbx, cby, cex, cey;
                    if (ori === UP) { cbx = pd1x; cby = pd1y; cex = pd0x; cey = pd0y; }
                    else { cbx = pu1x; cby = pu1y; cex = pu0x; cey = pu0y; }
                    if (jm === JOINT_BEVEL && !(wrap && i === segs)) this._stripAddTri(cex, cey, ori);
                    else if (jm === JOINT_ROUND && !(wrap && i === segs)) {
                        var vbx = cbx - q1x, vby = cby - q1y, vex = cex - q1x, vey = cey - q1y;
                        var cr = vbx * vey - vby * vex;
                        if (cr === 0) cr = 0;                           // -0 -> +0 (góc PI chứ không -PI)
                        this._stripAddArc(q1x, q1y, Math.atan2(cr, vbx * vex + vby * vey), ori);
                    }
                    if (!inter) this._stripBegin(pu0x, pu0y, pd0x, pd0y, c1, uvx1);
                }
            }
            if (!wrap) {
                q1x = xs[n - 1]; q1y = ys[n - 1];
                if (dreq) cd1 += dist(p0x, p0y, q1x, q1y);
                if (this._ic) gradLast(grad, c1);
                if (rc) { wf = curveBaked(curve, 1); mhw = hw * wf; }
                var eux = q1x + u0x * mhw, euy = q1y + u0y * mhw, edx = q1x - u0x * mhw, edy = q1y - u0y * mhw;
                if (ecap === CAP_BOX) {
                    eux += f0x * mhw; euy += f0y * mhw; edx += f0x * mhw; edy += f0y * mhw;
                    cd1 += mhw;
                }
                if (tm === TEX_TILE) uvx1 = cd1 / (width * ta);
                else if (tm === TEX_STRETCH) uvx1 = cd1 / total;
                this._stripAddQuad(eux, euy, edx, edy, c1, uvx1);
                if (ecap === CAP_ROUND) {
                    var ce = this._ce;
                    if (this._ic) gradLast(grad, ce); else { ce[0] = ce[1] = ce[2] = 0; ce[3] = 1; }
                    var dd = 0;
                    if (tm === TEX_TILE) dd = wf / ta;
                    else if (tm === TEX_STRETCH) dd = width * wf / total;
                    this._newArc(q1x, q1y, eux - q1x, euy - q1y, PI, ce, uvx1 - 0.5 * dd, 0, dd, 1);
                }
            }
        }
    };

    // ------------------------------------------------------------------ biến đổi canvas (trường Godot)
    /** Transform2D toàn cục (canvas, y xuống) [a, b, c, d, tx, ty] của node — như MDParticle.util.globalXf. */
    function globalXf(node, E) {
        var a = 1, b = 0, c = 0, d = 1, tx = 0, ty = 0;
        for (var n = live(node); n && !n.isLayer; n = live(n.gParent)) {
            if (n.lazy) {
                // chỗ giữ lười: đọc thẳng P (position / scale / rotation của Node2D)
                if (!n.is2D && !(n.gType && /2D$/.test(n.gType))) continue;
                var lp = n.P.position || [0, 0], ls = n.P.scale || [1, 1], lr = num(n.P.rotation, 0);
                var lc = Math.cos(lr), lsn = Math.sin(lr);
                var la = lc * ls[0], lb = lsn * ls[0], lcc = -lsn * ls[1], ld = lc * ls[1];
                var na0 = la * a + lcc * b, nb0 = lb * a + ld * b, nc0 = la * c + lcc * d, nd0 = lb * c + ld * d;
                var ntx0 = la * tx + lcc * ty + lp[0], nty0 = lb * tx + ld * ty + lp[1];
                a = na0; b = nb0; c = nc0; d = nd0; tx = ntx0; ty = nty0;
                continue;
            }
            if (!n.is2D && !n.isControl) continue;
            var r = n.grot || 0, sx = n.gsx, sy = n.gsy, cr = 1, sr = 0;
            if (r) { cr = Math.cos(r); sr = Math.sin(r); }
            var xa = cr * sx, xb = sr * sx, xc = -sr * sy, xd = cr * sy, ox = n.gx, oy = n.gy;
            if (n.isControl) {
                var po = n.P.pivot_offset, pr = n.P.pivot_offset_ratio, px = 0, py = 0;
                if (po && po.length === 2) { px = po[0]; py = po[1]; }
                if (pr && pr.length === 2) { px += pr[0] * n.gw; py += pr[1] * n.gh; }
                if (!(n.gw > 0)) px = 0;
                if (!(n.gh > 0)) py = 0;
                ox += px - (xa * px + xc * py);
                oy += py - (xb * px + xd * py);
            }
            var na = xa * a + xc * b, nb = xb * a + xd * b, nc = xa * c + xc * d, nd = xb * c + xd * d;
            var ntx = xa * tx + xc * ty + ox, nty = xb * tx + xd * ty + oy;
            a = na; b = nb; c = nc; d = nd; tx = ntx; ty = nty;
        }
        E[0] = a; E[1] = b; E[2] = c; E[3] = d; E[4] = tx; E[5] = ty;
        return E;
    }
    function invertXf(E, O) {
        var det = E[0] * E[3] - E[1] * E[2];
        if (!det) { O[0] = 1; O[1] = 0; O[2] = 0; O[3] = 1; O[4] = 0; O[5] = 0; return O; }
        var id = 1 / det, a = E[3] * id, b = -E[1] * id, c = -E[2] * id, d = E[0] * id;
        O[0] = a; O[1] = b; O[2] = c; O[3] = d;
        O[4] = -(a * E[4] + c * E[5]);
        O[5] = -(b * E[4] + d * E[5]);
        return O;
    }
    var _xf = [1, 0, 0, 1, 0, 0], _xi = [1, 0, 0, 1, 0, 0];

    // ------------------------------------------------------------------ LineDraw: vẽ Line2D bằng GL
    var STRIDE = 8;                                       // x, y, r, g, b, a, u, v
    var _gen = 0;                                         // tăng khi mất context GL (VBO cũ vô hiệu)
    var SHADER = (typeof cc !== 'undefined' && cc.SHADER_POSITION_TEXTURECOLOR) || 'ShaderPositionTextureColor';
    if (canGL() && cc.eventManager && !cc._mdFx2Ctx) {
        cc._mdFx2Ctx = true;
        // một listener cho cả phiên (file có thể nạp lại qua CDN): gọi qua biến toàn cục
        cc.eventManager.addCustomListener('event_renderer_recreated', function () {
            if (typeof MDFx2 !== 'undefined' && MDFx2._lost) MDFx2._lost();
        });
    }
    function lost() { _gen++; }

    var Holder = canGL() ? cc.Node.extend({
        onExit: function () {
            var v = this._mdView;
            if (v && v.vbo && v.gen === _gen) gl.deleteBuffer(v.vbo);
            if (v) v.vbo = null;
            this._super();
        }
    }) : null;

    /** Bộ vẽ GL của một Line2D: sprite mồi (texture + blend) rồi GLNode; là phần vẽ (_dr) của node. */
    function View(line) {
        var self = this;
        this.line = line;
        this.vbo = null;
        this.gen = _gen;
        this.f32 = null;
        this.nv = 0;
        this.fillVer = -1;
        this.cr = -1; this.cg = -1; this.cb = -1; this.co = -1;
        this.prKey = null;
        this.pr = null;
        var root = this.root = new Holder();
        root._mdView = this;
        root.setCascadeOpacityEnabled(true);
        root.setCascadeColorEnabled(true);
        var gn = this.gn = new cc.GLNode();
        gn.draw = function () { self.draw(); };
        root.addChild(gn, 1);
    }
    View.prototype = {
        /** Sprite mồi theo texture + blend hiện tại của line. */
        sync: function () {
            var st = this.line._mdLine, bl = this.line._blend || [cc.ONE, cc.ONE_MINUS_SRC_ALPHA];
            var key = (st.texPath || '') + '|' + bl[0] + ',' + bl[1];
            if (key === this.prKey) return;
            this.prKey = key;
            if (this.pr) { this.pr.removeFromParent(); this.pr = null; }
            if (!st.frame) return;
            var pr = this.pr = new cc.Sprite(st.frame.getTexture(), cc.rect(0, 0, 1, 1));
            pr.setAnchorPoint(0.5, 0.5);
            pr.setOpacity(0);
            pr.setBlendFunc(bl[0], bl[1]);
            if (st.n) pr.setPosition(st.xs[0], -st.ys[0]);
            this.root.addChild(pr, 0);
            if (this.line._gzv !== undefined) pr.setGlobalZOrder(this.line._gzv);
        },
        /** Đổ đỉnh (mở chỉ số thành tam giác rời) nhân màu hiển thị. */
        fillBuf: function (dc, dop) {
            var st = this.line._mdLine, b = st.b, ni = b.ni, need = ni * STRIDE;
            if (!this.f32 || this.f32.length < need) this.f32 = new Float32Array(Math.max(need, 64) * 2);
            var f = this.f32, o = 0, one = b.nc === 1, C = b.col, tex = b._tm !== TEX_NONE;
            var tr = dc.r / 255, tg = dc.g / 255, tb = dc.b / 255, ta = dop / 255;
            var fr = st.frame, rc = fr.getRectInPixels ? fr.getRectInPixels() : fr.getRect();
            var T = fr.getTexture(), TW = T.getPixelsWide ? T.getPixelsWide() : T.getContentSize().width;
            var TH = T.getPixelsHigh ? T.getPixelsHigh() : T.getContentSize().height;
            var u0 = rc.x / TW, du = rc.width / TW, v0 = rc.y / TH, dv = rc.height / TH;
            for (var i = 0; i < ni; i++) {
                var vi = b.idx[i], k = one ? 0 : vi * 4, a = C[k + 3] * ta;
                f[o] = b.vx[vi]; f[o + 1] = -b.vy[vi];
                f[o + 2] = C[k] * tr * a; f[o + 3] = C[k + 1] * tg * a; f[o + 4] = C[k + 2] * tb * a; f[o + 5] = a;
                f[o + 6] = tex ? u0 + b.ux[vi] * du : u0; f[o + 7] = tex ? v0 + b.uy[vi] * dv : v0;
                o += STRIDE;
            }
            this.nv = ni;
        },
        draw: function () {
            var line = this.line, st = line._mdLine;
            if (!st || line._gdead || !st.frame || st.n < 2) return;
            if (st.builtVer !== st.ver) buildLine(line);
            if (!st.b.ni) return;
            var dc = this.gn.getDisplayedColor(), dop = this.gn.getDisplayedOpacity();
            if (!dop) return;
            if (this.fillVer !== st.builtVer || dc.r !== this.cr || dc.g !== this.cg || dc.b !== this.cb || dop !== this.co) {
                this.fillBuf(dc, dop);
                this.fillVer = st.builtVer;
                this.cr = dc.r; this.cg = dc.g; this.cb = dc.b; this.co = dop;
            }
            if (this.gen !== _gen) { this.gen = _gen; this.vbo = null; }
            if (!this.vbo) this.vbo = gl.createBuffer();
            var prog = cc.shaderCache.getProgram(SHADER);
            if (!prog) return;
            prog.use();
            prog.setUniformsForBuiltins();
            cc.glEnableVertexAttribs(cc.VERTEX_ATTRIB_FLAG_POS_COLOR_TEX);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
            gl.bufferData(gl.ARRAY_BUFFER, this.f32.subarray(0, this.nv * STRIDE), gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_POSITION, 2, gl.FLOAT, false, STRIDE * 4, 0);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_COLOR, 4, gl.FLOAT, false, STRIDE * 4, 8);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_TEX_COORDS, 2, gl.FLOAT, false, STRIDE * 4, 24);
            gl.drawArrays(gl.TRIANGLES, 0, this.nv);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
        }
    };

    /** Khoá thuộc tính ảnh hưởng hình (đổi thì dựng lại). */
    function propKey(line) {
        var P = line.P, dc = P.default_color && P.default_color.c ? P.default_color.c : null;
        return [num(P.width, 10), P.closed ? 1 : 0, num(P.texture_mode, 0), num(P.joint_mode, 0), num(P.begin_cap_mode, 0),
            num(P.end_cap_mode, 0), num(P.sharp_limit, 2), num(P.round_precision, 8), P.width_curve ? P.width_curve.$ : '-',
            P.gradient ? P.gradient.$ : '-', P.texture ? P.texture.$ : '-', dc ? dc.join(',') : '-'].join('|');
    }
    function lineTex(line) {
        var t = line.P.texture ? line.res(line.P.texture) : null;
        return t && (t.k === 'tex' || t.k === 'atex' || ((t.k === 'gtex1' || t.k === 'gtex2') && t.path)) ? t : null;
    }
    /** Đầu vào LineBuilder từ thuộc tính Line2D (Line2D::_draw, line_2d.cpp:273-298). */
    var _o = { xs: null, ys: null, n: 0 };
    function params(line) {
        var P = line.P, st = line._mdLine, cv = P.width_curve ? line.res(P.width_curve) : null;
        var gr = P.gradient ? line.res(P.gradient) : null, dc = P.default_color && P.default_color.c ? P.default_color.c : [1, 1, 1, 1];
        _o.xs = st.xs; _o.ys = st.ys; _o.n = st.n;
        _o.closed = !!P.closed;
        _o.width = num(P.width, 10.0);
        _o.curve = cv && cv.k === 'curve' ? cv : null;
        _o.gradient = gr && gr.k === 'grad' ? gr : null;
        _o.default_color = [dc[0], dc[1], dc[2], dc[3] === undefined ? 1 : dc[3]];
        _o.texture_mode = num(P.texture_mode, TEX_NONE);
        _o.joint_mode = num(P.joint_mode, JOINT_SHARP);
        _o.begin_cap = num(P.begin_cap_mode, CAP_NONE);
        _o.end_cap = num(P.end_cap_mode, CAP_NONE);
        _o.sharp_limit = Math.max(0, num(P.sharp_limit, 2.0));
        _o.round_precision = Math.max(1, num(P.round_precision, 8));
        _o.tile_aspect = 1.0;
        var tx = lineTex(line);
        if (tx) {
            var ts = MDLayout.texSize(tx);
            if (ts && ts[0] > 0 && ts[1] > 0) _o.tile_aspect = ts[0] / ts[1];
        }
        return _o;
    }
    function buildLine(line) {
        var st = line._mdLine;
        st.builtVer = st.ver;
        if (st.n <= 1 || num(line.P.width, 10.0) === 0) { st.b.nv = st.b.nc = st.b.nu = st.b.ni = 0; return; }
        st.b.build(params(line));
    }
    /** _refreshDraw riêng của Line2D đã gắn (layoutTree / invalidateDraw gọi): rẻ khi không đổi gì. */
    function refreshLine() {
        var st = this._mdLine;
        if (!st) return;
        var k = propKey(this);
        if (k !== st.pkey) {
            st.pkey = k;
            st.ver++;
            var tx = lineTex(this);
            st.texPath = tx ? tx.path : null;
            st.frame = tx ? MDLayout.texFrame(tx, this) : null;
        }
        if (!canGL()) { if (this._dr) this._setDraw(null); return; }
        if (!st.texPath) {
            // Line2D không texture: không có texture cho sprite mồi -> để DRAW.Line2D mặc định (đoạn thẳng) vẽ từ P.points
            var pts = [];
            for (var i = 0; i < st.n; i++) pts.push([st.xs[i], st.ys[i]]);
            this.P.points = pts;
            if (st.view && this._dr === st.view.root) this._setDraw(null);
            st.plain(this);
            return;
        }
        if (!st.view) st.view = new View(this);
        if (this._dr !== st.view.root) this._setDraw(st.view.root);
        st.view.sync();
    }
    var LineDraw = {
        /** Gắn bộ vẽ cho node Line2D thật (idempotent); điểm ban đầu lấy từ P.points. */
        attach: function (line) {
            line = live(line);
            if (!line || line.lazy || line._mdLine) return line;
            var plain = line._refreshDraw;
            var st = line._mdLine = { xs: [], ys: [], n: 0, ver: 1, builtVer: 0, pkey: null, b: new Builder(), view: null,
                texPath: null, frame: null, plain: function (n) { plain.call(n); } };
            var pts = line.P.points || [];
            for (var i = 0; i < pts.length; i++) { st.xs[i] = +pts[i][0]; st.ys[i] = +pts[i][1]; }
            st.n = pts.length;
            line._refreshDraw = refreshLine;
            // setProp('points', [[x, y]...]) (track animation / code khác) đi qua bộ đệm của LineDraw
            var ps = {}, old = line.propSetters;
            if (old) for (var k in old) ps[k] = old[k];
            ps.points = function (v) { LineDraw.setPointsArr(this, v || []); };
            line.propSetters = ps;
            line.invalidateDraw();
            return line;
        },
        /** line.points = (xs[i], ys[i]) i < n — toạ độ cục bộ Godot của line. */
        setPoints: function (line, xs, ys, n) {
            var st = line._mdLine;
            for (var i = 0; i < n; i++) { st.xs[i] = xs[i]; st.ys[i] = ys[i]; }
            st.n = n;
            LineDraw._changed(line);
        },
        setPointsArr: function (line, pts) {
            var st = line._mdLine;
            for (var i = 0; i < pts.length; i++) { st.xs[i] = +pts[i][0]; st.ys[i] = +pts[i][1]; }
            st.n = pts.length;
            LineDraw._changed(line);
        },
        /** clear_points(). */
        clear: function (line) {
            var st = line._mdLine;
            if (!st || !st.n) return;
            st.n = 0;
            LineDraw._changed(line);
        },
        _changed: function (line) {
            var st = line._mdLine;
            st.ver++;
            var v = st.view;
            if (v && v.pr && st.n) v.pr.setPosition(st.xs[0], -st.ys[0]);   // mồi luôn trong màn (không bị cull)
            if (!st.texPath && st.pkey !== null) line.invalidateDraw();      // Line2D không texture: vẽ lại kiểu mặc định
        },
        count: function (line) { var st = line && line._mdLine; return st ? st.n : 0; },
        points: function (line) {
            var st = line._mdLine, out = [];
            for (var i = 0; i < st.n; i++) out.push([st.xs[i], st.ys[i]]);
            return out;
        },
        /** Hình hiện tại (dựng nếu cần): {vertices [[x, y]], colors [[r,g,b,a]], uvs [[u, v]], indices []}. */
        geometry: function (line) {
            var st = line._mdLine;
            if (st.pkey === null) refreshLine.call(line);
            if (st.builtVer !== st.ver) buildLine(line);
            var b = st.b, g = { vertices: [], colors: [], uvs: [], indices: b.idx.slice(0, b.ni) }, i;
            for (i = 0; i < b.nv; i++) g.vertices.push([b.vx[i], b.vy[i]]);
            for (i = 0; i < b.nc; i++) g.colors.push(b.col.slice(i * 4, i * 4 + 4));
            for (i = 0; i < b.nu; i++) g.uvs.push([b.ux[i], b.uy[i]]);
            return g;
        }
    };

    // ------------------------------------------------------------------ TrailPreview (addons/trail_preview/tw.gd)
    var MOVE_THRESHOLD = 0.01;                                                    // :4
    function np(v) { return v && v.np !== undefined ? String(v.np) : (typeof v === 'string' ? v : ''); }
    function TrailPreview(node) {
        var P = node.P;
        this.node = node;
        this.target_path = np(P.target_path);                                     // :7-8
        this.use_self_when_no_target = P.use_self_when_no_target !== false;       // :10
        this.use_parent_when_no_target = P.use_parent_when_no_target !== false;   // :11
        this.trail_line_list = [];                                                // :14 (NodePath trong .tscn, giải ở _ready)
        this._line_paths = P.trail_line_list || [];
        this.auto_collect_child_lines = P.auto_collect_child_lines !== false;     // :15
        this.recursive_collect_child_lines = P.recursive_collect_child_lines !== false;
        this.runtime_enabled = P.runtime_enabled !== false;                       // :20
        this.trail_duration = num(P.trail_duration, 0.6);                         // :24-25
        this.use_fixed_trail_length = P.use_fixed_trail_length !== false;         // :27
        this.fixed_trail_length = num(P.fixed_trail_length, 120.0);               // :29-30
        this.min_sample_distance = num(P.min_sample_distance, 2.0);               // :32-33
        this.max_points = num(P.max_points, 80);                                  // :35-36
        this.fast_move_fill_limit = num(P.fast_move_fill_limit, 32);              // :38-39
        this.stationary_fill_interval = num(P.stationary_fill_interval, 0.016);   // :41-42
        this.shrink_stop_threshold = num(P.shrink_stop_threshold, 1.0);           // :44-45
        this._px = []; this._py = []; this._ages = [];                            // _positions / _ages (:54-55)
        this._lx = 0; this._ly = 0;                                               // _last_sample_pos
        this._has_sample = false;
        this._stationary_timer = 0.0;
        this._prev_x = 0; this._prev_y = 0;
        this._has_prev_target_pos = false;
        this._current_fixed_length = 0.0;
        this._gx = []; this._gy = []; this._lpx = []; this._lpy = [];             // điểm toàn cục / cục bộ (dùng lại)
    }
    TrailPreview.prototype = {
        /** _enter_tree + _ready (:64-71): process_mode ALWAYS, set_process(true), _setup_lines. */
        _ready: function () {
            var self = this;
            for (var i = 0; i < this._line_paths.length; i++) {
                var l = this.node.find(np(this._line_paths[i]));
                if (l) this.trail_line_list.push(l);
            }
            this.node.setProcess(function (dt) { self._process(dt); });
            this._setup_lines();
        },
        /** _process(delta) (:73-115). */
        _process: function (delta) {
            var lines = this._get_trail_lines();
            if (!lines.length) return;
            var target = this._get_target_node();
            if (!target) return;
            this._setup_lines();
            this._sync_lines_layering(target, lines);
            globalXf(target, _xf);
            var tx = _xf[4], ty = _xf[5];
            var moving = this._is_target_moving(tx, ty);
            if (!this.runtime_enabled) return;
            this._sample_position(tx, ty, delta);
            if (!this._ages.length) return;
            for (var i = 0; i < this._ages.length; i++) this._ages[i] += delta;
            if (this.use_fixed_trail_length) {
                if (moving) {
                    this._current_fixed_length = this.fixed_trail_length;
                    this._trim_fixed_length_history();
                } else if (this._current_fixed_length > 0.0) {
                    var shrink = this.fixed_trail_length / Math.max(this.trail_duration, 0.001);
                    this._current_fixed_length = Math.max(0.0, this._current_fixed_length - shrink * delta);
                    if (this._current_fixed_length <= this.shrink_stop_threshold) { this.clear_trail(); return; }
                }
            } else this._trim_old_points();
            this._write_line_points();
        },
        _is_target_moving: function (x, y) {                                       // :136-144
            if (!this._has_prev_target_pos) {
                this._prev_x = x; this._prev_y = y;
                this._has_prev_target_pos = true;
                return false;
            }
            var moving = dist(this._prev_x, this._prev_y, x, y) > MOVE_THRESHOLD;
            this._prev_x = x; this._prev_y = y;
            return moving;
        },
        /** _get_target_node() (:146-162): target_path -> chính node -> cha (Node2D). */
        _get_target_node: function () {
            var n = this.node;
            if (this.target_path) {
                var t = n.find(this.target_path);
                if (t && !live(t)._gdead && (t.is2D || /2D$/.test(t.gType || ''))) return live(t).lazy ? t.need() : live(t);
            }
            if (this.use_self_when_no_target && n.is2D) return n;
            if (this.use_parent_when_no_target && n.gParent && n.gParent.is2D) return n.gParent;
            return null;
        },
        /** _sync_lines_layering (:164-168): z của line theo target (chỉ đặt khi khác). */
        _sync_lines_layering: function (target, lines) {
            for (var i = 0; i < lines.length; i++) {
                var l = lines[i];
                if (l.lazy) { l.P.z_index = target.gz; l.P.z_as_relative = target.gzRel; continue; }
                if (l.gz !== target.gz || l.gzRel !== target.gzRel) { l.gzRel = target.gzRel; l.setZ(target.gz); }
            }
        },
        /** _sample_position(pos, delta) (:170-204). */
        _sample_position: function (x, y, delta) {
            if (!this._has_sample) {
                this._append_point(x, y);
                this._lx = x; this._ly = y;
                this._has_sample = true;
                this._stationary_timer = 0.0;
                return;
            }
            var d = dist(this._lx, this._ly, x, y);
            if (d >= this.min_sample_distance) {
                this._stationary_timer = 0.0;
                var step = Math.max(this.min_sample_distance, 0.5);
                var count = Math.max(1, Math.floor(Math.ceil(d / step)));
                count = Math.min(count, this.fast_move_fill_limit);
                var fx = this._lx, fy = this._ly;
                for (var i = 1; i <= count; i++) {
                    var t = i / count;
                    this._append_point(fx + (x - fx) * t, fy + (y - fy) * t);
                }
                this._lx = x; this._ly = y;
                this._trim_max_points();
                return;
            }
            if (this._should_append_stationary_head()) {
                this._stationary_timer += delta;
                if (this._stationary_timer >= this.stationary_fill_interval) {
                    this._stationary_timer = 0.0;
                    this._append_point(x, y);
                    this._lx = x; this._ly = y;
                    this._trim_max_points();
                }
            } else this._stationary_timer = 0.0;
        },
        _should_append_stationary_head: function () {                              // :206-212
            if (this.use_fixed_trail_length) return false;
            if (this._px.length < 2) return false;
            return this._get_trail_span() > this.shrink_stop_threshold;
        },
        _get_trail_span: function () {                                             // :214-217
            var n = this._px.length;
            if (n < 2) return 0.0;
            return dist(this._px[0], this._py[0], this._px[n - 1], this._py[n - 1]);
        },
        _append_point: function (x, y) { this._px.push(x); this._py.push(y); this._ages.push(0.0); },
        _pop_front: function () { this._px.shift(); this._py.shift(); this._ages.shift(); },
        _trim_max_points: function () { while (this._px.length > this.max_points) this._pop_front(); },
        _trim_old_points: function () {                                            // :228-234
            while (this._px.length > 1 && this._ages[1] > this.trail_duration) this._pop_front();
            if (this._px.length === 1 && this._ages[0] > this.trail_duration) this.clear_trail();
        },
        /** _trim_fixed_length_history (:236-263). */
        _trim_fixed_length_history: function () {
            var n = this._px.length;
            if (n <= 2) return;
            var remaining = Math.max(this.fixed_trail_length, 0.0), keep = 0, found = false;
            for (var i = n - 1; i > 0; i--) {
                var seg = dist(this._px[i], this._py[i], this._px[i - 1], this._py[i - 1]);
                if (isZeroApprox(seg)) continue;
                if (remaining > seg) { remaining -= seg; continue; }
                keep = i - 1;
                found = true;
                break;
            }
            if (!found) return;
            while (keep > 0) { this._pop_front(); keep--; }
        },
        /** _write_line_points (:265-290): điểm toàn cục -> line.to_local -> line.points. */
        _write_line_points: function () {
            var lines = this._get_trail_lines(), i, k;
            if (!lines.length) return;
            if (this._px.length < 2) {
                for (i = 0; i < lines.length; i++) this._clear_line(lines[i]);
                return;
            }
            var cnt = this.use_fixed_trail_length ? this._build_fixed_length_points() : this._build_time_limited_points();
            for (i = 0; i < lines.length; i++) {
                var l = lines[i];
                if (cnt < 2) { this._clear_line(l); continue; }
                if (l.lazy) continue;           // Line2D lười (alpha 0 / ẩn): không vẽ gì, không cần điểm
                if (!l._mdLine) LineDraw.attach(l);
                invertXf(globalXf(l, _xf), _xi);
                for (k = 0; k < cnt; k++) {
                    var gx = this._gx[k], gy = this._gy[k];
                    this._lpx[k] = _xi[0] * gx + _xi[2] * gy + _xi[4];
                    this._lpy[k] = _xi[1] * gx + _xi[3] * gy + _xi[5];
                }
                LineDraw.setPoints(l, this._lpx, this._lpy, cnt);
            }
        },
        _clear_line: function (l) { if (!l.lazy && l._mdLine) LineDraw.clear(l); },
        /** _build_time_limited_points (:292-319) -> số điểm trong _gx/_gy. */
        _build_time_limited_points: function () {
            var first = -1, i, n = this._ages.length, k = 0;
            for (i = 0; i < n; i++) if (this._ages[i] <= this.trail_duration) { first = i; break; }
            if (first === -1) { this.clear_trail(); return 0; }
            if (first > 0) {
                var oa = this._ages[first - 1], na = this._ages[first], t = 0.0;
                if (!eqApprox(oa, na)) t = Math.max(0, Math.min(1, (this.trail_duration - oa) / (na - oa)));
                this._gx[k] = this._px[first - 1] + (this._px[first] - this._px[first - 1]) * t;
                this._gy[k] = this._py[first - 1] + (this._py[first] - this._py[first - 1]) * t;
                k++;
            }
            for (i = first; i < this._px.length; i++) { this._gx[k] = this._px[i]; this._gy[k] = this._py[i]; k++; }
            return k;
        },
        /** _build_fixed_length_points (:321-350) -> số điểm trong _gx/_gy (đuôi -> đầu). */
        _build_fixed_length_points: function () {
            var active = Math.max(this._current_fixed_length, 0.0);
            if (active <= 0.0) return 0;
            var n = this._px.length, rx = [this._px[n - 1]], ry = [this._py[n - 1]];
            for (var i = n - 1; i > 0; i--) {
                var fx = this._px[i], fy = this._py[i], tx = this._px[i - 1], ty = this._py[i - 1];
                var seg = dist(fx, fy, tx, ty);
                if (isZeroApprox(seg)) continue;
                if (active >= seg) { rx.push(tx); ry.push(ty); active -= seg; }
                else {
                    var t = Math.max(0, Math.min(1, active / seg));
                    rx.push(fx + (tx - fx) * t); ry.push(fy + (ty - fy) * t);
                    break;
                }
            }
            var k = 0;
            for (var j = rx.length - 1; j >= 0; j--) { this._gx[k] = rx[j]; this._gy[k] = ry[j]; k++; }
            return k;
        },
        /** _get_trail_lines (:352-372): trail_line_list + Line2D con (đệ quy). */
        _get_trail_lines: function () {
            var res = [], i;
            for (i = 0; i < this.trail_line_list.length; i++) {
                var l = live(this.trail_line_list[i]);
                if (l && !l._gdead && res.indexOf(l) < 0) res.push(l);
            }
            if (this.auto_collect_child_lines) this._collect_child_lines(this.node, res);
            return res;
        },
        _collect_child_lines: function (node, res) {
            var ch = node.gChildren || [];
            for (var i = 0; i < ch.length; i++) {
                var c = live(ch[i]);
                if (c.gType === 'Line2D' && res.indexOf(c) < 0) res.push(c);
                if (this.recursive_collect_child_lines && !c.lazy) this._collect_child_lines(c, res);
            }
        },
        /** _setup_lines (:374-378): top_level false, closed false, visible true (chỉ đặt khi khác). */
        _setup_lines: function () {
            var lines = this._get_trail_lines();
            for (var i = 0; i < lines.length; i++) {
                var l = lines[i];
                if (l.P.top_level) l.P.top_level = false;
                if (l.P.closed) l.setProp('closed', false);
                if (l.lazy ? l.P.visible === false : !l.gvis) l.setVisibleG(true);
            }
        },
        /** notify_target_moved() (:414-423). */
        notify_target_moved: function () {
            var target = this._get_target_node();
            if (!target) return;
            globalXf(target, _xf);
            this._sample_position(_xf[4], _xf[5], 0.0);
            if (this.use_fixed_trail_length) {
                this._current_fixed_length = this.fixed_trail_length;
                this._trim_fixed_length_history();
            }
            this._write_line_points();
        },
        /** clear_trail() (:426-440). */
        clear_trail: function () {
            this._px.length = 0; this._py.length = 0; this._ages.length = 0;
            this._has_sample = false;
            this._lx = 0; this._ly = 0;
            this._stationary_timer = 0.0;
            this._has_prev_target_pos = false;
            this._prev_x = 0; this._prev_y = 0;
            this._current_fixed_length = 0.0;
            var lines = this._get_trail_lines();
            for (var i = 0; i < lines.length; i++) this._clear_line(lines[i]);
        },
        /** Điểm vệt hiện tại (toàn cục) — cho test. */
        positions: function () {
            var out = [];
            for (var i = 0; i < this._px.length; i++) out.push([this._px[i], this._py[i]]);
            return out;
        }
    };
    MDLayout.script('addons/trail_preview/tw.gd', TrailPreview);

    // ------------------------------------------------------------------ BoardPatternSweepOverlay
    var FADE_IN_END = 0.2, HOLD_END = 0.6, SWEEP_END = 0.4333, TOTAL = 0.8333;           // :11-14
    var DIM_MAX_ALPHA = 0.35 / 2, MASK_MARGIN = 24.0, OUTLINE_WIDTH = 64.0;              // :15-17
    var OUTLINE_TEXTURE = 'assets/effect/texture/line/et_line_003.png';                  // :7-9
    var BOARD_BG_CORNER_RADIUS = 30;                       // BoardView.BOARD_BG_CORNER_RADIUS (board_view.gd:12)
    var SWEEP_HALF_WIDTH = 180.0, SWEEP_SOFTNESS = 20.0, SWEEP_ALPHA = 0.35;   // :231, board_pattern_highlight.gdshader
    var CORNER_SEGS = 8;                                   // cung bo góc của vùng tối (lệch < 0,2 px với r 30)

    function rectOf(r) {
        if (!r) return [0, 0, 0, 0];
        if (r.length === 4) return [+r[0], +r[1], +r[2], +r[3]];
        if (r.position && r.size) return [+r.position[0], +r.position[1], +r.size[0], +r.size[1]];
        return [num(r.x, 0), num(r.y, 0), num(r.w !== undefined ? r.w : r.width, 0), num(r.h !== undefined ? r.h : r.height, 0)];
    }
    /** _transform_rect(rect, transform) (:405-418): AABB của 4 góc đã biến đổi. */
    function xfRect(R, E) {
        var xs = [R[0], R[0] + R[2], R[0] + R[2], R[0]], ys = [R[1], R[1], R[1] + R[3], R[1] + R[3]];
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (var i = 0; i < 4; i++) {
            var x = E[0] * xs[i] + E[2] * ys[i] + E[4], y = E[1] * xs[i] + E[3] * ys[i] + E[5];
            if (x < x0) x0 = x; if (x > x1) x1 = x;
            if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        return [x0, y0, x1 - x0, y1 - y0];
    }
    function growInd(R, l, t, r, b) { return [R[0] - l, R[1] - t, R[2] + l + r, R[3] + t + b]; }
    function mergeR(a, b) {
        var x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]);
        return [x0, y0, Math.max(a[0] + a[2], b[0] + b[2]) - x0, Math.max(a[1] + a[3], b[1] + b[3]) - y0];
    }
    function ptEq(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return dx * dx + dy * dy < 0.01; }   // :393-394
    /** Sutherland–Hodgman: đa giác lồi poly cắt theo đa giác lồi clip (cả hai ngược chiều kim đồng hồ, toạ độ y lên). */
    function clipPoly(poly, clip) {
        var out = poly;
        for (var e = 0; e < clip.length && out.length; e++) {
            var ax = clip[e][0], ay = clip[e][1], bx = clip[(e + 1) % clip.length][0], by = clip[(e + 1) % clip.length][1];
            var inp = out;
            out = [];
            for (var i = 0; i < inp.length; i++) {
                var p = inp[i], q = inp[(i + 1) % inp.length];
                var sp = (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax), sq = (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax);
                if (sp >= 0) out.push(p);
                if ((sp >= 0) !== (sq >= 0)) {
                    var t = sp / (sp - sq);
                    out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
                }
            }
        }
        return out;
    }

    function BoardPatternSweepOverlay(node) {
        this.node = node;
        this._dim_rect = null;
        this._outline_root = null;
        this._highlight_rect = null;
        this._mask_rects = [];          // _cell_mask_texture: ô đặc biệt nắn ra px nguyên (canvas) [x0, y0, x1, y1]
        this._effect_rect = [0, 0, 0, 0];
        this._board_rect = [0, 0, 0, 0];
        this._configured = false;
        this._tween = null;
        this._play_token = 0;
        this._contours = [];
        // tham số shader hiện tại (dim_alpha / modulate viền / sweep_progress)
        this.dim_alpha = 0.0;
        this.outline_alpha = 0.0;
        this.sweep_progress = 0.0;
        this.sweep_center = 0.0;
        this._dim_view = null;
        this._hl = null;
        this._sc = { R: [] };
    }
    BoardPatternSweepOverlay.prototype = {
        /** _ready (:37-39). */
        _ready: function () {
            this.node.P.layer = 20;
            this.node.layer = 20;
            this.node.applyZ();
            this._ensure_nodes();
        },
        /** configure(board_view, region_map, special_region_ids) -> bool (:45-137). */
        configure: function (board_view, region_map, special_region_ids) {
            this._ensure_nodes();
            this.cancel();
            this._clear_outline_lines();
            this._configured = false;
            if (!board_view || !region_map || !region_map.length || !special_region_ids || !special_region_ids.length) return false;
            var bvNode = board_view.node ? board_view.node : board_view;
            bvNode = bvNode.lazy ? bvNode.need() : bvNode;
            var bv = bvNode.sobj || board_view;
            var special = {}, i, r, c;
            for (i = 0; i < special_region_ids.length; i++) special[Math.floor(+special_region_ids[i])] = true;
            var n = region_map.length;
            if (n <= 0) return false;
            var E = globalXf(bvNode, [1, 0, 0, 1, 0, 0]);
            this._board_rect = xfRect([0, 0, bvNode.gw, bvNode.gh], E);
            if (this._board_rect[2] <= 0 || this._board_rect[3] <= 0) return false;
            var flags = [], cells = [], specials = [];
            for (r = 0; r < n; r++) {
                var rowF = [], row = region_map[r] && region_map[r].length !== undefined ? region_map[r] : [];
                for (c = 0; c < n; c++) {
                    var isSp = c < row.length && !!special[Math.floor(+row[c])];
                    rowF.push(isSp);
                    var g = xfRect(rectOf(bv.cell_to_local_rect(r, c)), E);
                    cells.push(g);
                    if (isSp) specials.push(g);
                }
                flags.push(rowF);
            }
            if (!specials.length) return false;
            var gx = 0, gy = 0;
            if (n > 1) {
                gx = Math.max(0, cells[1][0] - (cells[0][0] + cells[0][2]));
                gy = Math.max(0, cells[n][1] - (cells[0][1] + cells[0][3]));
            }
            var hgx = gx * 0.5, hgy = gy * 0.5, bounds = specials[0];
            for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
                if (!flags[r][c]) continue;
                bounds = mergeR(bounds, growInd(cells[r * n + c], hgx, hgy, hgx, hgy));
            }
            var bx = Math.floor(bounds[0] - MASK_MARGIN), by = Math.floor(bounds[1] - MASK_MARGIN);
            var ex = Math.ceil(bounds[0] + bounds[2] + MASK_MARGIN), ey = Math.ceil(bounds[1] + bounds[3] + MASK_MARGIN);
            this._effect_rect = [bx, by, ex - bx, ey - by];
            var iw = Math.max(1, Math.floor(this._effect_rect[2])), ih = Math.max(1, Math.floor(this._effect_rect[3]));
            // ảnh mặt nạ L8: fill_rect của ô đặc biệt nắn ra px nguyên (_to_local_recti :397-402), cắt theo khung ảnh
            this._mask_rects = [];
            for (i = 0; i < specials.length; i++) {
                var lr = this._to_local_recti(specials[i]);
                var x0 = Math.max(0, lr[0]), y0 = Math.max(0, lr[1]), x1 = Math.min(iw, lr[0] + lr[2]), y1 = Math.min(ih, lr[1] + lr[3]);
                if (x1 > x0 && y1 > y0) this._mask_rects.push([x0 + bx, y0 + by, x1 + bx, y1 + by]);
            }
            var contours = this._build_outline_contours(flags, cells, n, hgx, hgy);
            if (!contours.length) return false;
            this._create_outline_lines(contours);
            this._apply_geometry();
            this._configured = true;
            return true;
        },
        /** play() (:140-161). */
        play: function () {
            if (!this._configured) { this.node.emit('effect_finished'); return; }
            this.cancel();
            this._play_token++;
            var token = this._play_token, self = this;
            this._dim_rect.setVisibleG(true);
            this._outline_root.setVisibleG(true);
            this._highlight_rect.setVisibleG(true);
            this._apply_elapsed(0.0);
            var tw = this._tween = MDTween.create(this.node);
            tw.setTrans(MDTween.TRANS.LINEAR);
            tw.setEase(MDTween.EASE.IN_OUT);
            tw.tweenMethod(function (e) { self._apply_elapsed(e); }, 0.0, TOTAL, TOTAL);
            tw.on('finished', function () {
                if (token !== self._play_token) return;
                self._finish_effect();
            });
        },
        /** cancel() (:164-175). */
        cancel: function () {
            this._play_token++;
            if (this._tween && this._tween.isValid()) this._tween.kill();
            this._tween = null;
            if (this._dim_rect) this._dim_rect.setVisibleG(false);
            if (this._outline_root) this._outline_root.setVisibleG(false);
            if (this._highlight_rect) this._highlight_rect.setVisibleG(false);
            this._apply_elapsed(0.0);
        },
        /**
         * _ensure_nodes (:178-205). ColorRect + ShaderMaterial gốc (board_pattern_dim / _highlight.gdshader) chưa có trong
         * MDShader: PatternDim / PatternHighlight là Control tự vẽ (DrawNode / ClippingNode) thay shader.
         */
        _ensure_nodes: function () {
            if (this._dim_rect) return;
            var self = this, root = this.node;
            this._dim_rect = this._mk('PatternDim', 'Control', { mouse_filter: 2, visible: false });
            this._dim_rect._refreshDraw = function () { self._draw_dim(); };
            this._outline_root = this._mk('PatternOutline', 'Node2D', { visible: false });
            this._highlight_rect = this._mk('PatternHighlight', 'Control', { mouse_filter: 2, visible: false });
            this._highlight_rect._refreshDraw = function () { self._draw_highlight(); };
            root.applyZ();
        },
        _mk: function (name, type, p) {
            var n = new MDLayout.Node({ n: name, t: type, p: p }, this._sc, this.node.owner || this.node);
            this.node.gAdd(n);
            n.applyZ();
            if (n.isControl) n._anchorLayout(); else n._applyXf();
            MDLayout.runReady(n);
            return n;
        },
        /** _apply_geometry (:211-232). */
        _apply_geometry: function () {
            var B = this._board_rect, R = this._effect_rect;
            this._dim_rect.setPos(B[0], B[1]);
            this._dim_rect.setSize(B[2], B[3]);
            this._highlight_rect.setPos(R[0], R[1]);
            this._highlight_rect.setSize(R[2], R[3]);
            this._dim_key = null;
            this._hl_key = null;
            this._dim_rect.invalidateDraw();
            this._highlight_rect.invalidateDraw();
        },
        /** _apply_elapsed(elapsed) (:235-258). */
        _apply_elapsed: function (elapsed) {
            var dim, ol;
            if (elapsed < FADE_IN_END) {
                var it = Math.max(0, Math.min(1, elapsed / FADE_IN_END));
                dim = DIM_MAX_ALPHA * it;
                ol = it;
            } else if (elapsed < HOLD_END) {
                dim = DIM_MAX_ALPHA;
                ol = 1.0;
            } else {
                var ot = Math.max(0, Math.min(1, (elapsed - HOLD_END) / (TOTAL - HOLD_END)));
                dim = DIM_MAX_ALPHA + (0.0 - DIM_MAX_ALPHA) * ot;
                ol = 1.0 + (0.0 - 1.0) * ot;
            }
            this.dim_alpha = dim;
            this.outline_alpha = ol;
            this.sweep_progress = Math.max(0, Math.min(1, elapsed / SWEEP_END));
            if (this._outline_root) this._outline_root.setModulate([1.0, 1.0, 1.0, ol]);
            this._update_dim_alpha();
            this._update_sweep();
        },
        /** _finish_effect (:261-267). */
        _finish_effect: function () {
            this._apply_elapsed(TOTAL);
            this._dim_rect.setVisibleG(false);
            this._outline_root.setVisibleG(false);
            this._highlight_rect.setVisibleG(false);
            this._tween = null;
            this.node.emit('effect_finished');
        },
        /** _clear_outline_lines (:270-275). */
        _clear_outline_lines: function () {
            if (!this._outline_root) return;
            var ch = this._outline_root.gChildren.slice();
            for (var i = 0; i < ch.length; i++) {
                this._outline_root.gRemove(ch[i]);
                if (!ch[i].lazy) ch[i].free();
            }
            this._contours = [];
        },
        /** _create_outline_lines(contours) (:278-293). */
        _create_outline_lines: function (contours) {
            var tex = MDLayout.texRes({ sc: this._sc }, OUTLINE_TEXTURE);
            for (var i = 0; i < contours.length; i++) {
                var ct = contours[i];
                if (ct.length < 3) continue;
                var line = new MDLayout.Node({ n: 'Outline', t: 'Line2D', p: { closed: true, width: OUTLINE_WIDTH, texture: tex,
                    texture_mode: TEX_STRETCH, joint_mode: JOINT_ROUND, round_precision: 8, antialiased: true } },
                    this._sc, this.node.owner || this.node);
                this._outline_root.gAdd(line);
                line.applyZ();
                line._applyXf();
                MDLayout.runReady(line);
                LineDraw.attach(line);
                LineDraw.setPointsArr(line, ct);
                this._contours.push(ct);
            }
        },
        /** _build_outline_contours (:296-323): cạnh ngoài của các ô đặc biệt (đã nới nửa khe). */
        _build_outline_contours: function (flags, cells, n, hgx, hgy) {
            var edges = [];
            for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
                if (!flags[r][c]) continue;
                var R = growInd(cells[r * n + c], hgx, hgy, hgx, hgy);
                var tl = [R[0], R[1]], tr = [R[0] + R[2], R[1]], br = [R[0] + R[2], R[1] + R[3]], bl = [R[0], R[1] + R[3]];
                if (r === 0 || !flags[r - 1][c]) edges.push([tl, tr]);
                if (c === n - 1 || !flags[r][c + 1]) edges.push([tr, br]);
                if (r === n - 1 || !flags[r + 1][c]) edges.push([br, bl]);
                if (c === 0 || !flags[r][c - 1]) edges.push([bl, tl]);
            }
            return this._trace_contours(edges);
        },
        /** _trace_contours(edges) (:326-348). */
        _trace_contours: function (edges) {
            var contours = [];
            while (edges.length) {
                var fe = edges.pop(), start = fe[0], cur = fe[1];
                var inc = [cur[0] - start[0], cur[1] - start[1]], pts = [start, cur], closed = ptEq(cur, start);
                while (!closed && edges.length) {
                    var ni = this._select_next_edge(edges, cur, inc);
                    if (ni < 0) break;
                    var ne = edges[ni];
                    edges.splice(ni, 1);
                    inc = [ne[1][0] - cur[0], ne[1][1] - cur[1]];
                    cur = ne[1];
                    closed = ptEq(cur, start);
                    if (!closed) pts.push(cur);
                }
                if (closed && pts.length >= 3) contours.push(this._simplify_contour(pts));
            }
            return contours;
        },
        /** _select_next_edge (:351-374): ưu tiên rẽ phải (cross > 0, y xuống), đi thẳng, rẽ trái, quay đầu. */
        _select_next_edge: function (edges, cur, inc) {
            var best = -1, bp = 99;
            for (var i = 0; i < edges.length; i++) {
                if (!ptEq(edges[i][0], cur)) continue;
                var ox = edges[i][1][0] - cur[0], oy = edges[i][1][1] - cur[1];
                var cross = inc[0] * oy - inc[1] * ox, dot = inc[0] * ox + inc[1] * oy, pr;
                if (cross > 0.01) pr = 0;
                else if (dot > 0.0) pr = 1;
                else if (cross < -0.01) pr = 2;
                else pr = 3;
                if (pr < bp) { bp = pr; best = i; }
            }
            return best;
        },
        /** _simplify_contour (:377-390): bỏ điểm thẳng hàng. */
        _simplify_contour: function (pts) {
            if (pts.length <= 3) return pts;
            var out = [], n = pts.length;
            for (var i = 0; i < n; i++) {
                var p = pts[(i - 1 + n) % n], c = pts[i], q = pts[(i + 1) % n];
                var ix = c[0] - p[0], iy = c[1] - p[1], ox = q[0] - c[0], oy = q[1] - c[1];
                if (Math.abs(ix * oy - iy * ox) > 0.01) out.push(c);
            }
            return out;
        },
        /** _to_local_recti(global_rect) (:397-402) -> [x, y, w, h] nguyên trong ảnh mặt nạ. */
        _to_local_recti: function (g) {
            var E = this._effect_rect;
            var sx = Math.floor(g[0] - E[0]), sy = Math.floor(g[1] - E[1]);
            var ex = Math.ceil(g[0] + g[2] - E[0]), ey = Math.ceil(g[1] + g[3] - E[1]);
            return [sx, sy, ex - sx, ey - sy];
        },
        /**
         * Đa giác vùng tối (board_pattern_dim.gdshader): hình chữ nhật bo góc của bàn (corner_radius_px 30) trừ các ô mặt nạ;
         * toạ độ canvas, chia dải ngang rồi cắt theo đa giác bo góc. Mép cứng (shader gốc mềm ~1 px).
         */
        dim_polygons: function () {
            var B = this._board_rect, x0 = B[0], y0 = B[1], x1 = B[0] + B[2], y1 = B[1] + B[3], i, j;
            var holes = [];
            for (i = 0; i < this._mask_rects.length; i++) {
                var m = this._mask_rects[i];
                var hx0 = Math.max(x0, m[0]), hy0 = Math.max(y0, m[1]), hx1 = Math.min(x1, m[2]), hy1 = Math.min(y1, m[3]);
                if (hx1 > hx0 && hy1 > hy0) holes.push([hx0, hy0, hx1, hy1]);
            }
            var ys = [y0, y1];
            for (i = 0; i < holes.length; i++) ys.push(holes[i][1], holes[i][3]);
            ys.sort(function (a, b) { return a - b; });
            var rects = [];
            for (i = 0; i + 1 < ys.length; i++) {
                var ya = ys[i], yb = ys[i + 1];
                if (!(yb > ya)) continue;
                var iv = [];
                for (j = 0; j < holes.length; j++) if (holes[j][1] <= ya && holes[j][3] >= yb) iv.push([holes[j][0], holes[j][2]]);
                iv.sort(function (a, b) { return a[0] - b[0]; });
                var x = x0;
                for (j = 0; j < iv.length; j++) {
                    if (iv[j][0] > x) rects.push([x, ya, iv[j][0], yb]);
                    if (iv[j][1] > x) x = iv[j][1];
                }
                if (x < x1) rects.push([x, ya, x1, yb]);
            }
            // đa giác bo góc (y lên để cắt ngược chiều kim đồng hồ): đổi y -> -y
            var rad = Math.max(0, Math.min(BOARD_BG_CORNER_RADIUS, Math.min(B[2], B[3]) * 0.5)), rr = [];
            var corners = [[x1 - rad, -(y1 - rad), -PI / 2], [x1 - rad, -(y0 + rad), 0], [x0 + rad, -(y0 + rad), PI / 2],
                [x0 + rad, -(y1 - rad), PI]];
            for (i = 0; i < 4; i++) {
                for (j = 0; j <= CORNER_SEGS; j++) {
                    var a = corners[i][2] + (PI / 2) * j / CORNER_SEGS;
                    rr.push([corners[i][0] + Math.cos(a) * rad, corners[i][1] + Math.sin(a) * rad]);
                }
            }
            var polys = [];
            for (i = 0; i < rects.length; i++) {
                var q = rects[i];
                var poly = clipPoly([[q[0], -q[3]], [q[2], -q[3]], [q[2], -q[1]], [q[0], -q[1]]], rr);
                if (poly.length < 3) continue;
                for (j = 0; j < poly.length; j++) poly[j] = [poly[j][0], -poly[j][1]];
                polys.push(poly);
            }
            return polys;
        },
        /** Phần vẽ PatternDim: DrawNode đa giác đen (vẽ một lần mỗi cấu hình), độ mờ = dim_alpha. */
        _draw_dim: function () {
            var n = this._dim_rect, key = this._board_rect.join(',') + '|' + this._mask_rects.length;
            if (this._dim_key === key && n._dr) { this._update_dim_alpha(); return; }
            this._dim_key = key;
            if (typeof cc === 'undefined' || !cc.DrawNode) return;
            var dn = new cc.DrawNode(), polys = this.dim_polygons(), B = this._board_rect, black = cc.color(0, 0, 0, 255);
            for (var i = 0; i < polys.length; i++) {
                var vs = [];
                for (var j = 0; j < polys[i].length; j++) vs.push(cc.p(polys[i][j][0] - B[0], n.gh - (polys[i][j][1] - B[1])));
                dn.drawPoly(vs, black, 0, black);
            }
            dn._selfTint = function () {};               // self_modulate không đè độ mờ do dim_alpha đặt
            n._setDraw(dn);
            this._update_dim_alpha();
        },
        _update_dim_alpha: function () {
            var d = this._dim_rect && this._dim_rect._dr;
            if (d) d.setOpacity(Math.max(0, Math.min(255, Math.round(this.dim_alpha * 255))));
        },
        /**
         * Phần vẽ PatternHighlight (board_pattern_highlight.gdshader): ClippingNode theo ô mặt nạ, trong đó dải trắng
         * alpha 0,35 vuông góc hướng (1, -1) (canvas y xuống), lõi 2 x 160 px + hai mép 20 px (smoothstep -> dốc tuyến tính).
         */
        _draw_highlight: function () {
            var n = this._highlight_rect, E = this._effect_rect, key = E.join(',') + '|' + this._mask_rects.length;
            if (this._hl_key === key && n._dr) { this._update_sweep(); return; }
            this._hl_key = key;
            this._hl = null;
            if (typeof cc === 'undefined' || !cc.ClippingNode || !cc.DrawNode || !cc.LayerColor || !cc.LayerGradient) return;
            var st = new cc.DrawNode(), white = cc.color(255, 255, 255, 255), i;
            for (i = 0; i < this._mask_rects.length; i++) {
                var m = this._mask_rects[i], ax = m[0] - E[0], ay = m[1] - E[1], bx = m[2] - E[0], by = m[3] - E[1];
                st.drawPoly([cc.p(ax, n.gh - by), cc.p(bx, n.gh - by), cc.p(bx, n.gh - ay), cc.p(ax, n.gh - ay)], white, 0, white);
            }
            var clip = new cc.ClippingNode(st);
            var holder = new cc.Node(), slider = new cc.Node();
            holder.setPosition(E[2] * 0.5, E[3] * 0.5);
            holder.setRotation(-45);                     // trục x cục bộ = (1, 1)/sqrt2 cocos = (1, -1)/sqrt2 canvas
            clip.addChild(holder);
            holder.addChild(slider);
            var L = E[2] + E[3] + SWEEP_HALF_WIDTH, e0 = Math.max(0, SWEEP_HALF_WIDTH - SWEEP_SOFTNESS);
            var A = Math.round(SWEEP_ALPHA * 255);
            var core = new cc.LayerColor(cc.color(255, 255, 255, A), e0 * 2, L * 2);
            core.setPosition(-e0, -L);
            slider.addChild(core);
            var gl0 = new cc.LayerGradient(cc.color(255, 255, 255, 0), cc.color(255, 255, 255, A), cc.p(1, 0));
            gl0.setContentSize(SWEEP_HALF_WIDTH - e0, L * 2);
            gl0.setPosition(-SWEEP_HALF_WIDTH, -L);
            slider.addChild(gl0);
            var gl1 = new cc.LayerGradient(cc.color(255, 255, 255, A), cc.color(255, 255, 255, 0), cc.p(1, 0));
            gl1.setContentSize(SWEEP_HALF_WIDTH - e0, L * 2);
            gl1.setPosition(e0, -L);
            slider.addChild(gl1);
            this._hl = { clip: clip, stencil: st, slider: slider };
            n._setDraw(clip);
            this._update_sweep();
        },
        /** Vị trí dải theo sweep_progress: center = mix(-travel, travel, progress), travel = extent + 180. */
        _update_sweep: function () {
            var E = this._effect_rect, h = Math.SQRT1_2;
            var extent = E[2] * 0.5 * h + E[3] * 0.5 * h, travel = extent + SWEEP_HALF_WIDTH;
            this.sweep_center = -travel + (travel - -travel) * this.sweep_progress;
            var H = this._hl;
            if (!H) return;
            H.slider.setPosition(this.sweep_center, 0);
            var z = this._highlight_rect._gzv;
            if (z !== undefined && H.stencil.getGlobalZOrder() !== z) H.stencil.setGlobalZOrder(z);   // stencil cùng z với ClippingNode
        },
        /** Đường viền đã dựng (toạ độ canvas) — cho test. */
        contours: function () { return this._contours.slice(); },
        mask_rects: function () { return this._mask_rects.slice(); },
        board_rect: function () { return this._board_rect.slice(); },
        effect_rect: function () { return this._effect_rect.slice(); }
    };
    MDLayout.script('scripts/module/game/view/board_pattern_sweep_overlay.gd', BoardPatternSweepOverlay);
    /** _BOARD_PATTERN_SWEEP_OVERLAY_SCRIPT.new() + name + add_child (game_page.gd:2887-2890) -> node CanvasLayer (sobj). */
    function newPatternSweepOverlay(parent) {
        var n = new MDLayout.Node({ n: 'BoardPatternSweepOverlay', t: 'CanvasLayer', p: {} }, { R: [] }, null);
        n.sobj = new BoardPatternSweepOverlay(n);
        if (parent) parent.gAdd(n);
        n.applyZ();
        n._applyXf();
        n.layoutTree();
        MDLayout.runReady(n);
        return n;
    }

    // ------------------------------------------------------------------ PreCatFxDirector (pre_cat_fx_director.gd)
    var PRE_CAT_FX_GROUP = 0;           // ABTestManager.pre_cat_fx đóng băng 0 (research/_CONTRACT.md) -> không biến thể
    var PRE_CAT_VARIANTS = {};          // _VARIANTS (:32-51) chỉ có nhóm 1..4 (WAVE / SPOTLIGHT / CAT_APPEAR / ROW_SWEEP)
    /** PreCatFxDirector.new(host, board) (:79-81); signal fx_finished qua on / off / emit. */
    function PreCatFxDirector(host, board) {
        this._host = host || null;
        this._board = board || null;
        this._entry = null;
        this._level = 0;
        this._cat_cell = { x: -1, y: -1 };
        this._playing = false;
        this._cat_revealed = false;
        this._run_gen = 0;
        this._handlers = {};
    }
    PreCatFxDirector.prototype = {
        /** prepare(level, cat_cell, is_endgame_restore) (:86-105): nhóm 0 không có trong _VARIANTS -> không chờ hiệu ứng. */
        prepare: function (level, cat_cell, is_endgame_restore) {
            this._entry = null;
            this._level = level;
            this._cat_cell = cat_cell ? { x: cat_cell.x !== undefined ? cat_cell.x : cat_cell[0],
                y: cat_cell.y !== undefined ? cat_cell.y : cat_cell[1] } : { x: -1, y: -1 };
            this._cat_revealed = false;
            if (level <= 0 || this._cat_cell.x < 0) return;
            if (is_endgame_restore) return;
            // GameState.is_pre_cat_fx_played(level) (:97) chỉ đọc; cfg.is_debug_disabled() (:100) false ở bản phát hành
            if (!PRE_CAT_VARIANTS.hasOwnProperty(PRE_CAT_FX_GROUP)) return;
            this._entry = PRE_CAT_VARIANTS[PRE_CAT_FX_GROUP];
        },
        wants_cat_hidden: function () { return !!(this._entry && this._entry.hides_cat); },     // :109-110
        cat_cell: function () { return { x: this._cat_cell.x, y: this._cat_cell.y }; },
        is_playing: function () { return this._playing; },
        is_pending: function () { return !!this._entry; },
        /** run() (:140-179) là coroutine: không có biến thể thì trả về ngay (không phát fx_finished) -> done() gọi luôn. */
        run: function (done) {
            if (!this._entry || this._playing) { if (typeof done === 'function') done(); return; }
            // các biến thể pre_cat_fx1..4 không thuộc nhóm control — không port
            if (typeof done === 'function') done();
        },
        cancel: function () {                                                  // :187-193
            this._run_gen++;
            this._playing = false;
            this._entry = null;
        },
        on: function (sig, fn) { (this._handlers[sig] || (this._handlers[sig] = [])).push(fn); return this; },
        off: function (sig, fn) { var h = this._handlers[sig]; if (h && h.indexOf(fn) >= 0) h.splice(h.indexOf(fn), 1); },
        emit: function (sig) {
            var h = (this._handlers[sig] || []).slice(), a = Array.prototype.slice.call(arguments, 1);
            for (var i = 0; i < h.length; i++) h[i].apply(null, a);
        }
    };

    return {
        Builder: Builder, LineDraw: LineDraw, TrailPreview: TrailPreview,
        BoardPatternSweepOverlay: BoardPatternSweepOverlay, newPatternSweepOverlay: newPatternSweepOverlay,
        PreCatFxDirector: PreCatFxDirector,
        curveSample: curveSample, curveBaked: curveBaked, gradAt: gradAt,
        segInter: function (ax, ay, bx, by, cx, cy, dx, dy) { return segInter(ax, ay, bx, by, cx, cy, dx, dy) ? [_ix, _iy] : null; },
        globalXf: function (n) { return globalXf(n, [1, 0, 0, 1, 0, 0]); },
        JOINT_SHARP: JOINT_SHARP, JOINT_BEVEL: JOINT_BEVEL, JOINT_ROUND: JOINT_ROUND,
        CAP_NONE: CAP_NONE, CAP_BOX: CAP_BOX, CAP_ROUND: CAP_ROUND,
        TEX_NONE: TEX_NONE, TEX_TILE: TEX_TILE, TEX_STRETCH: TEX_STRETCH,
        SWEEP: { FADE_IN_END: FADE_IN_END, HOLD_END: HOLD_END, SWEEP_END: SWEEP_END, TOTAL: TOTAL, DIM_MAX_ALPHA: DIM_MAX_ALPHA,
            MASK_MARGIN: MASK_MARGIN, OUTLINE_WIDTH: OUTLINE_WIDTH },
        _lost: lost
    };
})();
