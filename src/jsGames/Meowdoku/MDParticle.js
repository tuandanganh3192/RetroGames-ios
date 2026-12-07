// FILE: src/jsGames/Meowdoku/MDParticle.js
/**
 * MDParticle — CPUParticles2D của Godot 4.6 trên cocos2d-js (JSB), port từ godot 4.6-stable scene/2d/cpu_particles_2d.cpp
 * (dưới đây viết tắt "cpu:<dòng>").
 *
 * Mỗi node CPUParticles2D (MDLayout.Node) có một emitter: mô phỏng y hệt _update_internal / _particles_process (thời
 * gian chu kỳ, fixed_fps + fract_delta, explosiveness, randomness theo idhash, lifetime_randomness, one_shot + tín hiệu
 * finished; mỗi hạt gieo PCG32 bằng seed + 2i + cycle nên use_fixed_seed cho hiệu ứng giống hệt mỗi lần). Vẽ bằng một
 * cc.Sprite / hạt (pool cố định theo amount, không DrawNode, không cấp phát mỗi khung) dưới một node chứa giao cho
 * node._setDraw (phần vẽ _dr: nhận modulate / self_modulate qua cascade màu, globalZOrder qua MDLayout.setGZ).
 *   - local_coords bật: hạt sống trong toạ độ node. Tắt (mặc định 4.x): hạt sống trong toạ độ canvas (transform Godot
 *     tính lên tới CanvasLayer / gốc), vẽ thì đổi ngược về toạ độ node của khung hiện tại (node chạy thì hạt ở lại).
 *   - CanvasItemMaterial: blend_mode + particles_animation (khung h × v theo INSTANCE_CUSTOM.z).
 *   - Toạ độ Godot y xuống: điểm (x, y) của node -> (x, -y) cocos dưới node; góc Godot (rad, chiều kim đồng hồ) -> độ cocos.
 *
 * GPUParticles2D: thuộc tính đổi sang CPUParticles2D như CPUParticles2D::convert_from_particles (nút "Convert to
 * CPUParticles2D" của Godot; gpuProps bên dưới) rồi chạy cùng emitter, cộng hai phần chỉ ParticleProcessMaterial có mà
 * convert bỏ: alpha_curve (COLOR.a nhân mẫu đường cong theo tuổi hạt) và particle_flag_damping_as_friction (v -= v² ·
 * damping · 0,05 · dt). Khác gốc: không turbulence (nhiễu 3D của shader GPU), số ngẫu nhiên theo PCG32 của bản CPU thay hash
 * GPU (hình pháo hoa khác từng hạt, phân bố như nhau); sub_emitter / inherit_velocity bỏ (layout không gắn sub emitter,
 * node phát đứng yên).
 *
 * API: MDParticle.attach(node) -> emitter (cũng gán node.particles); emitter.setEmitting(b) / restart(keepSeed) /
 * isEmitting() / refresh() / update(dt) / syncZ(); MDParticle.tick(dt) chạy mọi emitter đang sống mỗi khung.
 */
var MDParticle = (function () {
    var PI = Math.PI, TAU = PI * 2, DEG = PI / 180;

    // ------------------------------------------------------------------ số học 32 bit (ES5; có bản gốc thì dùng)
    var imul = Math.imul || function (a, b) {
        var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
        return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
    };
    var _f32 = typeof Float32Array !== 'undefined' ? new Float32Array(1) : null;
    /** Làm tròn về float32 (real_t của Godot bản single, cũng là kiểu trả của randf). */
    var fround = Math.fround || function (x) {
        if (!_f32) return x;
        _f32[0] = x;
        return _f32[0];
    };
    var clz32 = Math.clz32 || function (x) {
        x = x >>> 0;
        if (x === 0) return 32;
        var n = 0;
        if (x < 0x10000) { n += 16; x *= 0x10000; }
        if (x < 0x1000000) { n += 8; x *= 0x100; }
        if (x < 0x10000000) { n += 4; x *= 0x10; }
        if (x < 0x40000000) { n += 2; x *= 4; }
        if (x < 0x80000000) n += 1;
        return n;
    };
    var POW2 = [];                  // POW2[k] = 2^-k
    for (var _k = 0; _k < 70; _k++) POW2.push(Math.pow(2, -_k));

    // ------------------------------------------------------------------ PCG32 (RandomNumberGenerator của Godot)
    // thirdparty/misc/pcg.cpp:6 pcg32_random_r, :18 pcg32_srandom_r; trạng thái 64 bit giữ thành 2 nửa 32 bit.
    var MH = 0x5851F42D, ML = 0x4C957F2D;                           // 6364136223846793005
    var M0 = ML & 0xFFFF, M1 = ML >>> 16, M2 = MH & 0xFFFF, M3 = MH >>> 16;
    var SEQ_H = 0x14057B7E, SEQ_L = 0xF767814F;                     // RandomPCG::DEFAULT_INC = 1442695040888963407
    function PCG() { this.sh = 0; this.sl = 0; this.ih = 0; this.il = 1; }
    PCG.prototype = {
        /** pcg32_random_r: uint32 (XSH RR trên trạng thái cũ), đẩy state = state * MUL + inc. */
        next: function () {
            var h = this.sh, l = this.sl;
            var a0 = l & 0xFFFF, a1 = l >>> 16, a2 = h & 0xFFFF, a3 = h >>> 16;
            var c0 = a0 * M0;
            var c1 = a1 * M0 + a0 * M1 + (c0 >>> 16);
            var c2 = a2 * M0 + a1 * M1 + a0 * M2 + Math.floor(c1 / 65536);
            var c3 = a3 * M0 + a2 * M1 + a1 * M2 + a0 * M3 + Math.floor(c2 / 65536);
            var lo = (c0 & 0xFFFF) + (c1 & 0xFFFF) * 65536 + this.il;
            var hi = (c2 & 0xFFFF) + (c3 & 0xFFFF) * 65536 + this.ih + (lo >= 4294967296 ? 1 : 0);
            this.sl = lo >>> 0;
            this.sh = hi >>> 0;
            var xh = ((h >>> 18) ^ h) >>> 0, xl = (((l >>> 18) | (h << 14)) ^ l) >>> 0;
            var xs = ((xl >>> 27) | (xh << 5)) >>> 0, rot = h >>> 27;
            return ((xs >>> rot) | (xs << ((32 - rot) & 31))) >>> 0;
        },
        /** pcg32_srandom_r(initstate, initseq) với initstate / initseq 64 bit (nửa cao, nửa thấp). */
        srandom: function (stH, stL, sqH, sqL) {
            this.ih = ((sqH << 1) | (sqL >>> 31)) >>> 0;
            this.il = ((sqL << 1) | 1) >>> 0;
            this.sh = 0; this.sl = 0;
            this.next();
            var lo = this.sl + (stL >>> 0);
            this.sh = (this.sh + (stH >>> 0) + (lo >= 4294967296 ? 1 : 0)) >>> 0;
            this.sl = lo >>> 0;
            this.next();
        },
        /** RandomNumberGenerator::set_seed (random_pcg.h:63): srandom(seed, DEFAULT_INC). seed uint32 ở đây. */
        seed: function (s) { this.srandom(0, s >>> 0, SEQ_H, SEQ_L); },
        /** RandomPCG::randf (random_pcg.h:107): mũ theo số bit 0 đầu của lần rút 1, định trị float32 từ lần rút 2. */
        randf: function () {
            var e = this.next();
            if (e === 0) return 0;
            return fround((this.next() | 0x80000001) >>> 0) * POW2[32 + clz32(e)];
        }
    };

    /** idhash (cpu:661) — chọn pha ngẫu nhiên của randomness. */
    function idhash(x) {
        x = imul(((x >>> 16) ^ x) >>> 0, 0x45d9f3b) >>> 0;
        x = imul(((x >>> 16) ^ x) >>> 0, 0x45d9f3b) >>> 0;
        return ((x >>> 16) ^ x) >>> 0;
    }
    var _rs = 0;                    // hạt giống của rand_from_seed (uint32), đặt lại = p.seed mỗi bước của hạt
    /** rand_from_seed (cpu:668): Park-Miller (Schrage) trên int32, trả real_t trong [0, 1]. */
    function rfs() {
        var s = _rs | 0;
        if (s === 0) s = 305420679;
        var k = (s / 127773) | 0;
        s = 16807 * (s - k * 127773) - 2836 * k;
        if (s < 0) s += 2147483647;
        _rs = s >>> 0;
        return fround((_rs % 65536) / 65535.0);
    }
    function lerp(a, b, t) { return a + (b - a) * t; }

    // RNG toàn cục Math::rand() / Math::randf() (seed ngẫu nhiên, ring / points / seed không cố định) — tiêm được
    var _random = Math.random;
    function randU32() { return Math.floor(_random() * 4294967296) >>> 0; }

    // ------------------------------------------------------------------ Curve / Gradient
    /** Curve {k:'curve', pts:[[x, y], tiếp tuyến trái, phải, kiểu trái, kiểu phải, ...]} -> điểm (cache trên tài nguyên). */
    function curveOf(r) {
        if (!r || r.k !== 'curve') return null;
        if (r._mdp) return r._mdp;
        var pts = r.pts || [], x = [], y = [], lt = [], rt = [];
        for (var i = 0; i + 4 < pts.length; i += 5) {
            var p = pts[i] || [0, 0];
            x.push(+p[0]); y.push(+p[1]); lt.push(+pts[i + 1] || 0); rt.push(+pts[i + 2] || 0);
        }
        r._mdp = { x: x, y: y, lt: lt, rt: rt, n: x.length };
        return r._mdp;
    }
    /** Curve::sample (curve.cpp:379): get_index (:123) tìm nhị phân + bezier bậc 3 (sample_local_nocheck :402). */
    function curveSample(c, off) {
        var n = c.n, X = c.x, Y = c.y;
        if (n === 0) return 0;
        if (n === 1) return Y[0];
        var imin = 0, imax = n - 1, i = -1;
        while (imax - imin > 1) {
            var m = (imin + imax) >> 1, a = X[m], b = X[m + 1];
            if (a < off && b < off) imin = m;
            else if (a > off) imax = m;
            else { i = m; break; }
        }
        if (i < 0) i = off > X[imax] ? imax : imin;
        if (i === n - 1) return Y[i];
        var local = off - X[i];
        if (i === 0 && local <= 0) return Y[0];
        var d = X[i + 1] - X[i];
        if (Math.abs(d) < 0.00001) return Y[i + 1];                 // is_zero_approx
        local /= d;
        d /= 3.0;
        var y0 = Y[i], y1 = Y[i + 1], yac = y0 + d * c.rt[i], ybc = y1 - d * c.lt[i + 1];
        var omt = 1.0 - local, omt2 = omt * omt, t2 = local * local;  // Math::bezier_interpolate (math_funcs.h:442)
        return y0 * omt2 * omt + yac * omt2 * local * 3.0 + ybc * omt * t2 * 3.0 + y1 * t2 * local;
    }
    /** Gradient {k:'grad', offsets, colors, interp} -> điểm sắp theo offset (số điểm = số màu như set_colors). */
    function gradOf(r) {
        if (!r || r.k !== 'grad') return null;
        if (r._mdp) return r._mdp;
        var off = r.offsets || [], col = r.colors || [], pts = [], i, j;
        for (i = 0; i < col.length; i++) {
            var c = col[i] && col[i].c ? col[i].c : [0, 0, 0, 1];
            pts.push({ o: i < off.length ? +off[i] : 0, c: [c[0], c[1], c[2], c[3] === undefined ? 1 : c[3]] });
        }
        for (i = 1; i < pts.length; i++) {             // _update_sorting (ổn định)
            var t = pts[i];
            for (j = i - 1; j >= 0 && pts[j].o > t.o; j--) pts[j + 1] = pts[j];
            pts[j + 1] = t;
        }
        var O = [], C = [];
        for (i = 0; i < pts.length; i++) { O.push(pts[i].o); C.push(pts[i].c); }
        r._mdp = { o: O, c: C, n: O.length, interp: r.interp || 0 };
        return r._mdp;
    }
    function cp4(out, c) { out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; out[3] = c[3]; return out; }
    function cubic(f, t, pre, post, w) {                // Math::cubic_interpolate (math_funcs.h:343)
        return 0.5 * ((f * 2.0) + (-pre + t) * w + (2.0 * pre - 5.0 * f + 4.0 * t - post) * (w * w) +
            (-pre + 3.0 * f - 3.0 * t + post) * (w * w * w));
    }
    /** Gradient::get_color_at_offset (gradient.h:151) -> out [r, g, b, a] (không cấp phát). Không gian màu sRGB. */
    function gradSample(g, off, out) {
        var n = g.n, O = g.o, C = g.c;
        if (n === 0) { out[0] = 0; out[1] = 0; out[2] = 0; out[3] = 1; return out; }
        var low = 0, high = n - 1, mid = 0;
        while (low <= high) {
            mid = (low + high) >> 1;
            if (O[mid] > off) high = mid - 1;
            else if (O[mid] < off) low = mid + 1;
            else return cp4(out, C[mid]);
        }
        if (O[mid] > off) mid--;
        var first = mid, second = mid + 1;
        if (second >= n) return cp4(out, C[n - 1]);
        if (first < 0) return cp4(out, C[0]);
        var w = (off - O[first]) / (O[second] - O[first]), c1 = C[first], c2 = C[second], k;
        if (g.interp === 1) return cp4(out, c1);                         // CONSTANT
        if (g.interp === 2) {                                            // CUBIC
            var c0 = C[first - 1 < 0 ? first : first - 1], c3 = C[second + 1 >= n ? second : second + 1];
            for (k = 0; k < 4; k++) out[k] = cubic(c1[k], c2[k], c0[k], c3[k], w);
            return out;
        }
        for (k = 0; k < 4; k++) out[k] = c1[k] + (c2[k] - c1[k]) * w;   // LINEAR: Color::lerp
        return out;
    }

    // ------------------------------------------------------------------ transform Godot (y xuống), E = [a, b, c, d, tx, ty]
    /**
     * get_global_transform() của node: chuỗi transform Godot lên tới CanvasLayer / gốc, đúng cách MDLayout đặt node cocos
     * (_applyXf): Node2D = T(pos)·R(rot)·S(scale); Control = T(pos + pivot)·R·S·T(-pivot) (pivot chỉ khi cỡ > 0); Node
     * trơn không có transform; CanvasLayer = khung nhìn (dừng).
     */
    function globalXf(node, E) {
        var a = 1, b = 0, c = 0, d = 1, tx = 0, ty = 0;
        for (var n = node; n && !n.isLayer; n = n.gParent) {
            if (!n.is2D && !n.isControl) continue;
            var r = n.grot || 0, sx = n.gsx, sy = n.gsy, cr = 1, sr = 0;
            if (r) { cr = Math.cos(r); sr = Math.sin(r); }
            var la = cr * sx, lb = sr * sx, lc = -sr * sy, ld = cr * sy, ox = n.gx, oy = n.gy;
            if (n.isControl) {
                var po = n.P.pivot_offset, pr = n.P.pivot_offset_ratio, px = 0, py = 0;
                if (po && po.length === 2) { px = po[0]; py = po[1]; }
                if (pr && pr.length === 2) { px += pr[0] * n.gw; py += pr[1] * n.gh; }
                if (!(n.gw > 0)) px = 0;
                if (!(n.gh > 0)) py = 0;
                ox += px - (la * px + lc * py);
                oy += py - (lb * px + ld * py);
            }
            var na = la * a + lc * b, nb = lb * a + ld * b, nc = la * c + lc * d, nd = lb * c + ld * d;
            var ntx = la * tx + lc * ty + ox, nty = lb * tx + ld * ty + oy;
            a = na; b = nb; c = nc; d = nd; tx = ntx; ty = nty;
        }
        E[0] = a; E[1] = b; E[2] = c; E[3] = d; E[4] = tx; E[5] = ty;
        return E;
    }
    function invert(E, O) {
        var det = E[0] * E[3] - E[1] * E[2];
        if (!det) { O[0] = 1; O[1] = 0; O[2] = 0; O[3] = 1; O[4] = 0; O[5] = 0; return O; }   // scale 0: không thấy gì
        var id = 1 / det, a = E[3] * id, b = -E[1] * id, c = -E[2] * id, d = E[0] * id;
        O[0] = a; O[1] = b; O[2] = c; O[3] = d;
        O[4] = -(a * E[4] + c * E[5]);
        O[5] = -(b * E[4] + d * E[5]);
        return O;
    }
    function identity(E) { E[0] = 1; E[1] = 0; E[2] = 0; E[3] = 1; E[4] = 0; E[5] = 0; return E; }

    // ------------------------------------------------------------------ hằng
    // enum Parameter (cpu_particles_2d.h): tên thuộc tính <tên>_min / _max / _curve (cpu:1585-1638)
    var PARAMS = ['initial_velocity', 'angular_velocity', 'orbit_velocity', 'linear_accel', 'radial_accel',
        'tangential_accel', 'damping', 'angle', 'scale_amount', 'hue_variation', 'anim_speed', 'anim_offset'];
    var PIDX = {};
    for (var _p = 0; _p < PARAMS.length; _p++) PIDX[PARAMS[_p]] = _p;
    var P_VEL = 0, P_ANGVEL = 1, P_ORBIT = 2, P_LIN = 3, P_RAD = 4, P_TAN = 5, P_DAMP = 6, P_ANGLE = 7, P_SCALE = 8,
        P_HUE = 9, P_ASPEED = 10, P_AOFF = 11;
    // tên tham số của ParticleProcessMaterial theo PARAMS (chỉ scale khác: scale_min / scale_max / scale_curve)
    var GPU_PARAMS = ['initial_velocity', 'angular_velocity', 'orbit_velocity', 'linear_accel', 'radial_accel',
        'tangential_accel', 'damping', 'angle', 'scale', 'hue_variation', 'anim_speed', 'anim_offset'];

    /** Tài nguyên con của CurveTexture / GradientTexture1D ({$} của curve / gradient) hoặc chính nó nếu đã là curve / grad. */
    function innerRef(node, v, key) {
        var r = v && v.$ !== undefined && node.res ? node.res(v) : null;
        if (!r) return undefined;
        if (r.k === 'curve' || r.k === 'grad') return v;
        return r[key];
    }
    function v3to2(v, dx, dy) { return v && v.length >= 2 ? [+v[0], +v[1]] : [dx, dy]; }
    /**
     * Thuộc tính CPUParticles2D của node GPUParticles2D — CPUParticles2D::convert_from_particles (Godot 4.6): emitting,
     * amount, lifetime, one_shot, preprocess, explosiveness, randomness, local_coords, fixed_fps (GPU mặc định 30),
     * fract_delta, speed_scale, draw_order, texture, material, seed; từ process_material: direction / gravity (Vector3 ->
     * Vector2, gravity mặc định (0, -9,8)), spread, color, color_ramp / color_initial_ramp (GradientTexture1D -> Gradient),
     * align_y, emission shape / bán kính / box -> rect, lifetime_randomness, mọi tham số min / max / curve (CurveTexture ->
     * Curve; scale -> scale_amount, CurveXYZTexture -> split_scale). Thêm _alpha_curve / _damping_friction (xem đầu file).
     */
    function gpuProps(node) {
        var P = node.P, m = P.process_material && node.res ? node.res(P.process_material) : null, o = {}, k, i;
        var copy = ['emitting', 'amount', 'lifetime', 'one_shot', 'preprocess', 'explosiveness', 'randomness', 'local_coords',
            'fract_delta', 'speed_scale', 'draw_order', 'texture', 'material', 'use_fixed_seed', 'seed'];
        for (i = 0; i < copy.length; i++) if (P[copy[i]] !== undefined) o[copy[i]] = P[copy[i]];
        o.fixed_fps = num(P.fixed_fps, 30);                             // GPUParticles2D mặc định 30 (CPU 0)
        if (!m || m.type !== 'ParticleProcessMaterial') return o;
        o.direction = v3to2(m.direction, 1, 0);
        if (m.spread !== undefined) o.spread = m.spread;
        o.gravity = v3to2(m.gravity, 0, -9.8);
        if (m.color) o.color = m.color;
        o.color_ramp = innerRef(node, m.color_ramp, 'gradient');
        o.color_initial_ramp = innerRef(node, m.color_initial_ramp, 'gradient');
        o.particle_flag_align_y = m.particle_flag_align_y === true;
        if (m.emission_shape !== undefined) o.emission_shape = m.emission_shape;
        if (m.emission_sphere_radius !== undefined) o.emission_sphere_radius = m.emission_sphere_radius;
        if (m.emission_box_extents) o.emission_rect_extents = v3to2(m.emission_box_extents, 1, 1);
        if (m.lifetime_randomness !== undefined) o.lifetime_randomness = m.lifetime_randomness;
        for (i = 0; i < PARAMS.length; i++) {
            var g = GPU_PARAMS[i], c = PARAMS[i];
            if (m[g + '_min'] !== undefined) o[c + '_min'] = m[g + '_min'];
            if (m[g + '_max'] !== undefined) o[c + '_max'] = m[g + '_max'];
            var cv = m[g + '_curve'];
            if (!cv) continue;
            var cr = node.res ? node.res(cv) : null;
            if (cr && cr.k === 'ctex' && cr.curve_x) {                  // CurveXYZTexture (chỉ scale): tách trục
                if (c === 'scale_amount') { o.split_scale = true; o.scale_curve_x = cr.curve_x; o.scale_curve_y = cr.curve_y; }
                continue;
            }
            k = innerRef(node, cv, 'curve');
            if (k) o[c + '_curve'] = k;
        }
        o._alpha_curve = innerRef(node, m.alpha_curve, 'curve');
        o._damping_friction = m.particle_flag_damping_as_friction === true;
        return o;
    }
    // hằng GL của glBlendFunc
    var GL_ZERO = 0, GL_ONE = 1, GL_ONE_MINUS_SRC_COLOR = 0x0301, GL_SRC_ALPHA = 0x0302, GL_ONE_MINUS_SRC_ALPHA = 0x0303,
        GL_DST_COLOR = 0x0306;
    /**
     * blend_mode của CanvasItemMaterial -> blend cocos. Godot (renderer Compatibility, drivers/gles3/
     * rasterizer_canvas_gles3.cpp:755-795) trộn màu thẳng: MIX (SRC_ALPHA, 1-SRC_ALPHA), ADD (SRC_ALPHA, ONE), SUB
     * (REVERSE_SUBTRACT SRC_ALPHA, ONE), MUL (DST_COLOR, ZERO), PREMULT (ONE, 1-SRC_ALPHA). Ảnh cocos đã nhân sẵn alpha
     * (PNG premultiplied + opacityModifyRGB) cho ra rgb·a, nên nguồn đổi SRC_ALPHA -> ONE là ra đúng công thức Godot.
     * SUB: cocos không đặt được blend equation từng node -> gần đúng dst·(1 − src). MUL với ảnh nhân sẵn: dst·(1 − a + rgb·a)
     * (Godot nhân cả điểm trong suốt). Chế độ này không có trong game (chỉ 0 và 1).
     */
    function blendPair(mode, pm) {
        switch (mode) {
            case 1: return [pm ? GL_ONE : GL_SRC_ALPHA, GL_ONE];
            case 2: return [GL_ZERO, GL_ONE_MINUS_SRC_COLOR];
            case 3: return pm ? [GL_DST_COLOR, GL_ONE_MINUS_SRC_ALPHA] : [GL_DST_COLOR, GL_ZERO];
            case 4: return [GL_ONE, GL_ONE_MINUS_SRC_ALPHA];
            case 5: return [GL_ONE, GL_ZERO];
            default: return [pm ? GL_ONE : GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA];
        }
    }

    function num(v, dv) { return typeof v === 'number' && v === v ? v : dv; }
    function vecOr(v, x, y) { return v && v.length === 2 ? v : [x, y]; }
    function cl255(v) {
        v = Math.round(v * 255);
        return v < 0 ? 0 : v > 255 ? 255 : (v === v ? v : 0);
    }
    function newParticle() {
        // struct Particle (cpu_particles_2d.h:86); transform = cột x (ax, ay), cột y (bx, by), gốc (tx, ty)
        return { active: false, tx: 0, ty: 0, ax: 1, ay: 0, bx: 0, by: 1, rd: 0, bsx: 1, bsy: 1, rotation: 0,
            vx: 0, vy: 0, angleRand: 0, scaleRand: 0, hueRand: 0, animRand: 0, sr: 1, sg: 1, sb: 1, sa: 1,
            time: 0, lifetime: 0, br: 1, bg: 1, bb: 1, ba: 1, seed: 0, cr: 1, cg: 1, cb: 1, ca: 1, c1: 0, c2: 0, c3: 1 };
    }
    function newState() {
        // giá trị đã đẩy xuống sprite (tránh gọi JSB thừa)
        return { v: false, f: 0, x: NaN, y: NaN, k: 0, r: NaN, rx: NaN, ry: NaN, sx: NaN, sy: NaN, cr: -1, cg: -1, cb: -1,
            o: -1, z: 0 };
    }

    // ------------------------------------------------------------------ đăng ký + khung
    var _live = [];                 // emitter đang xử lý (set_process_internal(true))
    var _lastDt = 1 / 60;           // delta khung gần nhất (get_process_delta_time)
    var _ticks = 0;
    var _g = [0, 0, 0, 1];          // màu tạm
    var _cc = { r: 255, g: 255, b: 255 };
    /** Số khung hiện tại: cc.director.getTotalFrames (tăng sau mỗi lần vẽ); không có thì đếm tick. */
    function frameNo() {
        var d = cc.director;
        return d && d.getTotalFrames ? d.getTotalFrames() : _ticks;
    }
    function validNode(n) {
        return !!n && (!cc.sys || !cc.sys.isObjectValid || cc.sys.isObjectValid(n));
    }
    function running(n) { return typeof n.isRunning === 'function' ? n.isRunning() : true; }
    function visibleInTree(n) { return n.isVisibleInTree ? n.isVisibleInTree() : n.isVisible(); }

    // ------------------------------------------------------------------ Emitter
    function Emitter(node) {
        this.node = node;
        node.particles = this;
        this.parts = [];
        this.sprites = [];
        this._S = [];
        this._ord = [];
        this.mins = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
        this.maxs = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
        this.curves = [null, null, null, null, null, null, null, null, null, null, null, null];
        this.emitting = false;
        this.active = false;
        this.time = 0;
        this.frameRemainder = 0;
        this.cycle = 0;
        this.seed = randU32();                          // set_seed(Math::rand()) (cpu:1677)
        this._pSeed = undefined;
        this._reqTime = 0;
        this._proc = false;
        this._inLive = false;
        this._redraw = false;
        this._doneFrame = -1;
        this._fin = false;
        this._E = [1, 0, 0, 1, 0, 0];
        this._Ei = [1, 0, 0, 1, 0, 0];
        this.rng = new PCG();
        this.frames = [null];
        this._texKey = null;
        this._bf = null;
        var c = new cc.Node();
        c.setCascadeOpacityEnabled(true);
        c.setCascadeColorEnabled(true);
        c.setAnchorPoint(0, 0);
        c.setVisible(false);
        this.container = c;
        this.refresh();
        node._setDraw(c);
        // emitting mặc định true (constructor gọi set_emitting(true), cpu:1674; .tscn bỏ giá trị mặc định)
        if (node.P.emitting !== false) this.setEmitting(true);
    }

    Emitter.prototype = {
        /** Đọc lại thuộc tính từ node.P (gọi sau khi đổi thuộc tính); đổi amount thì như set_amount (mọi hạt tắt). */
        /** Thuộc tính kiểu CPUParticles2D (GPUParticles2D: đổi qua gpuProps). */
        _props: function () { return this.node.gType === 'GPUParticles2D' ? gpuProps(this.node) : this.node.P; },
        refresh: function () {
            var n = this.node, P = this._props(), i, k;
            var lt = num(P.lifetime, 1);
            if (lt > 0) this.lifetime = lt;                         // set_lifetime từ chối <= 0 (cpu:85)
            else if (!this.lifetime) this.lifetime = 1;
            this.oneShot = P.one_shot === true;
            this.preprocess = num(P.preprocess, 0);
            this.speedScale = num(P.speed_scale, 1);
            this.explosiveness = fround(num(P.explosiveness, 0));
            this.randomness = fround(num(P.randomness, 0));
            this.lifetimeRandomness = num(P.lifetime_randomness, 0);
            this.fixedFps = Math.floor(num(P.fixed_fps, 0));
            this.fractDelta = P.fract_delta !== false;
            this.localCoords = P.local_coords === true;             // mặc định false (cpu:1676)
            this.drawOrder = num(P.draw_order, 0);
            this.useFixedSeed = P.use_fixed_seed === true;
            if (P.seed !== this._pSeed) {                           // set_seed chỉ khi thuộc tính đổi
                this._pSeed = P.seed;
                if (typeof P.seed === 'number') this.seed = P.seed >>> 0;
            }
            var dir = vecOr(P.direction, 1, 0);
            this.dirAngle = Math.atan2(fround(dir[1]), fround(dir[0]));   // Vector2::angle
            this.spread = fround(num(P.spread, 45));
            var g = vecOr(P.gravity, 0, 980);
            this.gravX = g[0]; this.gravY = g[1];
            // set_param_min / set_param_max (cpu:352, 367) theo thứ tự thuộc tính: min > max thì kéo bên kia theo
            var mins = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], maxs = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
            for (k in P) {
                if (!P.hasOwnProperty(k)) continue;
                var m = /^(.+)_(min|max)$/.exec(k);
                if (!m || PIDX[m[1]] === undefined || typeof P[k] !== 'number') continue;
                var pi = PIDX[m[1]], v = fround(P[k]);
                if (m[2] === 'min') { mins[pi] = v; if (mins[pi] > maxs[pi]) maxs[pi] = v; }
                else { maxs[pi] = v; if (mins[pi] > maxs[pi]) mins[pi] = v; }
            }
            this.mins = mins; this.maxs = maxs;
            for (i = 1; i < PARAMS.length; i++) this.curves[i] = curveOf(n.res(P[PARAMS[i] + '_curve']));
            var col = P.color && P.color.c ? P.color.c : [1, 1, 1, 1];
            this.cr = col[0]; this.cg = col[1]; this.cb = col[2]; this.ca = col[3] === undefined ? 1 : col[3];
            this.ramp = gradOf(n.res(P.color_ramp));
            this.initRamp = gradOf(n.res(P.color_initial_ramp));
            this.shape = num(P.emission_shape, 0);
            this.sphereR = fround(num(P.emission_sphere_radius, 1));
            var ex = vecOr(P.emission_rect_extents, 1, 1);
            this.rectX = ex[0]; this.rectY = ex[1];
            this.points = P.emission_points || [];
            this.normals = P.emission_normals || [];
            this.ecolors = P.emission_colors || [];
            this.ringIn = num(P.emission_ring_inner_radius, 0.8);
            this.ringR = num(P.emission_ring_radius, 1);
            this.alignY = P.particle_flag_align_y === true;
            this.splitScale = P.split_scale === true;
            this.scx = curveOf(n.res(P.scale_curve_x));
            this.scy = curveOf(n.res(P.scale_curve_y));
            this.alphaCurve = curveOf(n.res(P._alpha_curve));               // chỉ GPUParticles2D
            this.dampFriction = P._damping_friction === true;
            var amount = Math.max(1, Math.floor(num(P.amount, 8)));
            if (amount !== this.parts.length) {
                // set_amount (cpu:67): đổi cỡ, mọi hạt tắt
                while (this.parts.length < amount) this.parts.push(newParticle());
                this.parts.length = amount;
                this._ord.length = 0;
                for (i = 0; i < amount; i++) { this.parts[i].active = false; this._ord.push(i); }
            }
            this._setupDraw();
        },

        /** Khung ảnh (theo particles_animation), blend, pool sprite = amount. */
        _setupDraw: function () {
            var n = this.node, P = this._props(), i;
            var t = n.res(P.texture), m = n.res(P.material);
            var mat = m && m.k === 'cmat' ? m : null;
            if (m && !mat && !this._warnMat) { this._warnMat = true; cc.log('MDParticle: material khong phai CanvasItemMaterial ' + n.gName); }
            var anim = !!(mat && mat.particles_animation);
            var hf = anim ? Math.max(1, Math.floor(num(mat.particles_anim_h_frames, 1))) : 1;
            var vf = anim ? Math.max(1, Math.floor(num(mat.particles_anim_v_frames, 1))) : 1;
            this.animLoop = anim && mat.particles_anim_loop === true;
            this.blendMode = mat ? num(mat.blend_mode, 0) : 0;
            var key = (t ? t.k + ':' + t.path + ':' + JSON.stringify(t.region || null) + JSON.stringify(t.margin || null) : '') +
                '|' + hf + 'x' + vf;
            var S = this._S, sp = this.sprites, cont = this.container, s;
            if (key !== this._texKey) {
                this._texKey = key;
                this._buildFrames(t, hf, vf);
                for (i = 0; i < S.length; i++) S[i].f = -1;         // _sync gắn lại khung
            }
            while (sp.length > this.parts.length) { s = sp.pop(); S.pop(); s.removeFromParent(); }
            var added = false;
            while (sp.length < this.parts.length) {
                var f0 = this.frames[0];
                s = f0 ? new cc.Sprite(f0) : new cc.Sprite();
                if (!f0 && s.setTextureRect) s.setTextureRect(cc.rect(0, 0, 1, 1));
                s.setVisible(false);
                cont.addChild(s);
                sp.push(s);
                S.push(newState());
                if (this._bf) s.setBlendFunc(this._bf[0], this._bf[1]);
                added = true;
            }
            var tex = this.frames[0] ? this.frames[0].getTexture() : (sp.length && sp[0].getTexture ? sp[0].getTexture() : null);
            var pm = !!(tex && tex.hasPremultipliedAlpha && tex.hasPremultipliedAlpha());
            var bf = blendPair(this.blendMode, pm);
            if (!this._bf || bf[0] !== this._bf[0] || bf[1] !== this._bf[1]) {
                this._bf = bf;
                for (i = 0; i < sp.length; i++) sp[i].setBlendFunc(bf[0], bf[1]);
            }
            if (this.blendMode === 2 && !this._warnSub) { this._warnSub = true; cc.log('MDParticle: blend SUB gan dung ' + n.gName); }
            if (added) this.syncZ();
        },
        /**
         * Quad Godot = texture->get_size() căn giữa (cpu:181; không texture = 1×1 trắng), particles_animation chia cỡ đỉnh
         * cho (h, v) và dời UV tới ô khung (canvas_item_material.cpp:118-135). Khung con lấy qua MDArt.region (nằm trong
         * SpriteFrameCache nên JSB không nhả).
         */
        _buildFrames: function (t, hf, vf) {
            var base = t ? MDLayout.texFrame(t, this.node) : null;
            this.frames = [];
            this._qx = 1; this._qy = 1;
            if (!base) { this.frames.push(null); return; }
            var R = base.getRect(), ts = MDLayout.texSize(t);
            if (R.width > 0 && R.height > 0 && ts[0] > 0 && ts[1] > 0) { this._qx = ts[0] / R.width; this._qy = ts[1] / R.height; }
            if (hf === 1 && vf === 1) { this.frames.push(base); return; }
            var fw = R.width / hf, fh = R.height / vf;
            var ox = t.k === 'atex' && t.region && t.region.r ? t.region.r[0] : 0;
            var oy = t.k === 'atex' && t.region && t.region.r ? t.region.r[1] : 0;
            for (var k = 0; k < hf * vf; k++) {
                var col = k % hf, row = Math.floor(k / hf);
                this.frames.push(MDArt.region(t.path, ox + col * fw, oy + row * fh, fw, fh) || base);
            }
        },
        /** Đổi khung sprite; setSpriteFrame sang texture khác làm cocos đặt lại blend (updateBlendFunc) nên đặt lại. */
        _applyFrame: function (s, f) {
            if (f) s.setSpriteFrame(f);
            else {
                if (s.setTexture) s.setTexture(null);
                if (s.setTextureRect) s.setTextureRect(cc.rect(0, 0, 1, 1));
            }
            if (this._bf) s.setBlendFunc(this._bf[0], this._bf[1]);
        },
        /** Đặt lại globalZOrder cả phần vẽ theo node._gzv (MDLayout.applyZ cũng tự làm khi z đổi). */
        syncZ: function () {
            if (this.node._gzv !== undefined) MDLayout.setGZ(this.container, this.node._gzv);
        },

        // ---------------- điều khiển (API Godot)
        isEmitting: function () { return this.emitting; },
        /** set_emitting (cpu:43): bật lại one_shot không cố định seed thì gieo seed mới; thời gian 0 thì chạy ngay một lượt. */
        setEmitting: function (v) {
            v = !!v;
            this.node.P.emitting = v;
            if (this.emitting === v) return;
            if (v && !this.useFixedSeed && this.oneShot) this.seed = randU32();
            this.emitting = v;
            if (v) this._startEmitting();
        },
        /** restart(keep_seed) (cpu:314). */
        restart: function (keepSeed) {
            this.time = 0;
            this.frameRemainder = 0;
            this.cycle = 0;
            this.emitting = false;
            for (var i = 0; i < this.parts.length; i++) this.parts[i].active = false;
            if (!keepSeed && !this.useFixedSeed) this.seed = randU32();
            this.emitting = true;
            this.node.P.emitting = true;
            this._startEmitting();
        },
        /** request_particles_process: thêm thời gian xử lý ở lượt sau. */
        requestProcess: function (t) { this._reqTime = t; },
        activeCount: function () {
            var c = 0;
            for (var i = 0; i < this.parts.length; i++) if (this.parts[i].active) c++;
            return c;
        },
        /** Một lượt _update_internal với delta dt (MDParticle.tick gọi; tự gọi thì không kiểm isRunning). */
        update: function (dt) { return this._update(dt); },
        /** PANDOKU lag (05/11): tắt phát + bỏ ngay mọi hạt đang bay (node hiệu ứng dùng lại thay cho huỷ / dựng mới). */
        clear: function () {
            this.emitting = false;
            this.node.P.emitting = false;
            this.time = 0; this.frameRemainder = 0; this.cycle = 0;
            var parts = this.parts, sp = this.sprites, S = this._S;
            for (var i = 0; i < parts.length; i++) {
                parts[i].active = false;
                if (S[i] && S[i].v) { sp[i].setVisible(false); S[i].v = false; }
            }
            this.active = false;
            this._setRedraw(false);
            this._setProc(false);
        },
        /** Gỡ khỏi danh sách chạy + bỏ phần vẽ. */
        destroy: function () {
            this._proc = false;
            this.emitting = false;
            this.active = false;
            if (this.node._dr === this.container) this.node._setDraw(null);
            if (this.node.particles === this) this.node.particles = null;
        },

        /** _set_emitting (cpu:58) + lượt đầu trước khi vẽ (cpu:62 / NOTIFICATION_DRAW cpu:1263). */
        _startEmitting: function () {
            this.active = true;
            this._setProc(true);
            // PANDOKU lag: có preprocess thì lượt đầu (chạy preprocess, hạt trang thắng ~100 ms / bộ trên Pie64) để tick làm
            // (cùng khung nếu bật trước bước hạt, không thì khung sau): node bị ẩn ngay sau khi dựng (nhóm EffectRayLightcat3
            // hiện sẵn rồi anim Appear ẩn) thì khỏi preprocess — như Godot, _update_internal không chạy khi ẩn. Hạt hiện chậm
            // tối đa một khung.
            if (this.time === 0 && this.preprocess > 0) return;
            if (this.time === 0 && validNode(this.node) && running(this.node) && this._update(_lastDt)) {
                this._doneFrame = frameNo();                    // tick trong cùng khung bỏ qua (như Godot: một lượt / khung)
            }
        },
        _setProc: function (v) {
            this._proc = v;
            if (v && !this._inLive) { this._inLive = true; _live.push(this); }
        },
        _setRedraw: function (v) {
            if (this._redraw === v) return;
            this._redraw = v;
            this.container.setVisible(v);
        },

        /**
         * PANDOKU lag: trạng thái sau preprocess chỉ phụ thuộc lifetime cuối (hạt sống <= lifetime; pha chu kỳ = time mod
         * lifetime) -> bỏ bớt số nguyên lần lifetime, giữ > 1 lifetime (mọi hạt kịp sinh lại). one_shot giữ nguyên.
         */
        _preTime: function () {
            var pre = this.preprocess, life = this.lifetime;
            if (!this.oneShot && life > 0 && pre > 2 * life) pre -= (Math.floor(pre / life) - 1) * life;
            return pre;
        },
        /** PANDOKU lag: bước mô phỏng preprocess (thô theo lifetime, không nhỏ hơn bước thường ft). */
        _preStep: function (ft) {
            return Math.max(ft, this.lifetime > 0 ? this.lifetime / PRE_STEPS_PER_LIFE : ft);
        },
        /** PANDOKU lag: giá preprocess ước theo số hạt x số bước mô phỏng (ngân sách mỗi khung của tick). */
        _preCost: function () {
            var ft = this.fixedFps > 0 ? 1.0 / this.fixedFps : 1.0 / 30.0;
            return this.parts.length * Math.ceil(this._preTime() / this._preStep(ft));
        },
        /** _update_internal (cpu:683). Trả true nếu đã xử lý. */
        _update: function (delta) {
            var n = this.node;
            if (!this.parts.length || !visibleInTree(n)) { this._setRedraw(false); return false; }   // ẩn: không chạy
            if (!this.active && !this.emitting) {
                this._setProc(false);
                this._setRedraw(false);
                this.time = 0;
                this.frameRemainder = 0;
                this.cycle = 0;
                return true;
            }
            this._setRedraw(true);
            if (this.localCoords) identity(this._E); else globalXf(n, this._E);
            var ft = this.fixedFps > 0 ? 1.0 / this.fixedFps : 1.0 / 30.0;
            var todo = this._reqTime;
            this._reqTime = 0;
            var preT = this.time === 0 && this.preprocess > 0 ? this._preTime() : 0;
            var tmp = this.speedScale;
            this.speedScale = 1.0;
            // PANDOKU lag (05/11): preprocess mô phỏng bước thô (lifetime / PRE_STEPS_PER_LIFE, không nhỏ hơn ft) — chỉ để
            // rải sẵn hạt, bước vẽ thật vẫn là bước thường ngay sau
            if (preT > 0) {
                var fp = this._preStep(ft);
                while (preT > 1e-9) { var st = Math.min(fp, preT); this._process(st, true); preT -= st; }
            }
            // PANDOKU lag: bước trước bước cuối chỉ mô phỏng (bỏ màu / scale / hướng vẽ của _shade)
            while (todo > 0) { this._process(ft, todo > ft); todo -= ft; }
            this.speedScale = tmp;
            if (this.fixedFps > 0) {
                var ld = delta;
                if (ld > 0.1) ld = 0.1;                         // tránh kẹt khi fps < 10
                else if (ld <= 0.0) ld = 0.001;
                todo = this.frameRemainder + ld;
                while (todo >= ft) { this._process(ft); todo -= ft; }
                this.frameRemainder = todo;
            } else {
                this._process(delta);
            }
            this._sync();
            if (this._fin) {
                // Godot phát finished giữa _particles_process; ở đây phát sau khi đẩy sprite (handler có thể gỡ node)
                this._fin = false;
                n.emit('finished');
            }
            return true;
        },

        /** _particles_process (cpu:749). */
        _process: function (pDelta, simOnly) {
            pDelta *= this.speedScale;
            var parts = this.parts, pcount = parts.length, life = this.lifetime;
            var prevTime = this.time;
            this.time += pDelta;
            if (this.time > life) {
                this.time = this.time % life;                   // Math::fmod
                this.cycle++;
                if (this.oneShot && this.cycle > 0) {           // set_emitting(false)
                    this.emitting = false;
                    this.node.P.emitting = false;
                }
            }
            var time = this.time, systemPhase = time / life, expl = this.explosiveness, rnd = this.randomness, E = this._E;
            var shouldBeActive = false;
            for (var i = 0; i < pcount; i++) {
                var p = parts[i];
                if (!this.emitting && !p.active) continue;
                var localDelta = pDelta;
                // pha 0 (sinh) .. 1 (chết) của hạt như shader gốc; nhân lifetime ra thời điểm sinh lại
                var restartPhase = i / pcount;
                if (rnd > 0.0) {
                    var sd = this.cycle >>> 0;
                    if (restartPhase >= systemPhase) sd = (sd - 1) >>> 0;
                    sd = imul(sd, pcount) >>> 0;
                    sd = (sd + i) >>> 0;
                    restartPhase += rnd * ((idhash(sd) % 65536) / 65536.0) * 1.0 / pcount;
                }
                restartPhase *= (1.0 - expl);
                var restartTime = restartPhase * life, restart = false;
                if (time > prevTime) {
                    // restart_time >= prev_time để hạt sinh ngay lượt đầu
                    if (restartTime >= prevTime && restartTime < time) {
                        restart = true;
                        if (this.fractDelta) localDelta = time - restartTime;
                    }
                } else if (localDelta > 0.0) {
                    if (restartTime >= prevTime) {
                        restart = true;
                        if (this.fractDelta) localDelta = life - restartTime + time;
                    } else if (restartTime < time) {
                        restart = true;
                        if (this.fractDelta) localDelta = time - restartTime;
                    }
                }
                if (p.time * (1.0 - expl) > p.lifetime) restart = true;
                var tv = 0.0;
                if (restart) {
                    if (!this.emitting) { p.active = false; continue; }
                    p.active = true;
                    this._spawn(p, i);
                } else if (!p.active) {
                    continue;
                } else if (p.time > p.lifetime) {
                    p.active = false;
                    tv = 1.0;
                } else {
                    tv = this._integrate(p, localDelta, E[4], E[5]);
                }
                if (simOnly) this._step(p, localDelta); else this._shade(p, tv, localDelta);
                shouldBeActive = true;
            }
            // is_equal_approx(time, 0) (CMP_EPSILON 1e-5)
            if (Math.abs(this.time) >= 0.00001 && this.active && !shouldBeActive) {
                this.active = false;
                this._fin = true;
            }
        },

        /** Nhánh restart (cpu:843-951): gieo hạt i của chu kỳ hiện tại. */
        _spawn: function (p, i) {
            var mins = this.mins, maxs = this.maxs, C = this.curves, rng = this.rng;
            var texAngle = 1.0, texAnimOff = 1.0;
            if (C[P_ANGLE]) {
                texAngle = curveSample(C[P_ANGLE], 0);
                texAnimOff = curveSample(C[P_ANGLE], 0);        // Godot đọc nhầm angle_curve cho anim offset (cpu:860-863), giữ nguyên
            }
            p.seed = (this.seed + i + i + this.cycle) >>> 0;     // seed + uint32(i) + i + cycle (cpu:865)
            rng.seed(p.seed);
            p.angleRand = rng.randf();
            p.scaleRand = rng.randf();
            p.hueRand = rng.randf();
            p.animRand = rng.randf();
            if (this.initRamp) {
                gradSample(this.initRamp, rng.randf(), _g);
                p.sr = _g[0]; p.sg = _g[1]; p.sb = _g[2]; p.sa = _g[3];
            } else { p.sr = 1; p.sg = 1; p.sb = 1; p.sa = 1; }
            var a1 = this.dirAngle + (rng.randf() * 2.0 - 1.0) * this.spread * DEG;
            var vm = lerp(mins[P_VEL], maxs[P_VEL], rng.randf());
            p.vx = Math.cos(a1) * vm;
            p.vy = Math.sin(a1) * vm;
            p.rotation = texAngle * lerp(mins[P_ANGLE], maxs[P_ANGLE], p.angleRand) * DEG;
            p.c1 = 0;
            p.c2 = texAnimOff * lerp(mins[P_AOFF], maxs[P_AOFF], p.animRand);
            p.c3 = fround(1.0 - rng.randf() * this.lifetimeRandomness);
            p.tx = 0; p.ty = 0; p.ax = 1; p.ay = 0; p.bx = 0; p.by = 1;
            p.time = 0;
            p.lifetime = this.lifetime * p.c3;
            p.br = 1; p.bg = 1; p.bb = 1; p.ba = 1;
            var t, rad;
            switch (this.shape) {
                case 1:                                         // SPHERE
                    t = TAU * rng.randf();
                    rad = this.sphereR * rng.randf();
                    p.tx = Math.cos(t) * rad; p.ty = Math.sin(t) * rad;
                    break;
                case 2: {                                       // SPHERE_SURFACE
                    var s = rng.randf();
                    t = TAU * rng.randf();
                    rad = this.sphereR * Math.sqrt(1.0 - s * s);
                    p.tx = Math.cos(t) * rad; p.ty = Math.sin(t) * rad;
                    break;
                }
                case 3: {                                       // RECTANGLE (đối số Vector2 tính trái -> phải như clang)
                    var rx = rng.randf() * 2.0 - 1.0, ry = rng.randf() * 2.0 - 1.0;
                    p.tx = rx * this.rectX; p.ty = ry * this.rectY;
                    break;
                }
                case 4:
                case 5: {                                       // POINTS / DIRECTED_POINTS: Math::rand() % pc
                    var pc = this.points.length;
                    if (!pc) break;
                    var idx = randU32() % pc, pt = this.points[idx];
                    p.tx = pt[0]; p.ty = pt[1];
                    if (this.shape === 5 && this.normals.length === pc) {
                        var nx = this.normals[idx][0], ny = this.normals[idx][1];
                        var vx = nx * p.vx + ny * p.vy, vy = ny * p.vx - nx * p.vy;   // m2 = [normal, normal.orthogonal()]
                        p.vx = vx; p.vy = vy;
                    }
                    if (this.ecolors.length === pc) {
                        var ec = this.ecolors[idx] && this.ecolors[idx].c ? this.ecolors[idx].c : [1, 1, 1, 1];
                        p.br = ec[0]; p.bg = ec[1]; p.bb = ec[2]; p.ba = ec[3] === undefined ? 1 : ec[3];
                    }
                    break;
                }
                case 6: {                                       // RING: Godot dùng RNG toàn cục Math::randf (không theo seed)
                    t = TAU * _random();
                    var o2 = this.ringR * this.ringR, i2 = this.ringIn * this.ringIn;
                    rad = Math.sqrt(_random() * (o2 - i2) + i2);
                    p.tx = Math.cos(t) * rad; p.ty = Math.sin(t) * rad;
                    break;
                }
            }
            if (!this.localCoords) {
                // velocity_xform (basis) + emission_xform * transform (cpu:947-950)
                var E = this._E;
                var gvx = E[0] * p.vx + E[2] * p.vy, gvy = E[1] * p.vx + E[3] * p.vy;
                p.vx = gvx; p.vy = gvy;
                var gx = E[0] * p.tx + E[2] * p.ty + E[4], gy = E[1] * p.tx + E[3] * p.ty + E[5];
                p.tx = gx; p.ty = gy;
                p.ax = E[0]; p.ay = E[1]; p.bx = E[2]; p.by = E[3];
            }
        },

        /** Nhánh hạt đang sống (cpu:957-1053); (ox, oy) = gốc emission_xform. Trả tv. */
        _integrate: function (p, localDelta, ox, oy) {
            var mins = this.mins, maxs = this.maxs, C = this.curves;
            _rs = p.seed;
            p.time += localDelta;
            p.c1 = fround(p.time / this.lifetime);
            var tv = fround(p.time / p.lifetime);
            var tLinVel = 1.0, tOrbit = 1.0, tAngVel = 1.0, tLin = 1.0, tTan = 1.0, tRad = 1.0, tDamp = 1.0, tAngle = 1.0,
                tASpeed = 1.0, tAOff = 1.0;
            if (C[P_VEL]) tLinVel = curveSample(C[P_VEL], tv);
            if (C[P_ORBIT]) tOrbit = curveSample(C[P_ORBIT], tv);
            if (C[P_ANGVEL]) tAngVel = curveSample(C[P_ANGVEL], tv);
            if (C[P_LIN]) tLin = curveSample(C[P_LIN], tv);
            if (C[P_TAN]) tTan = curveSample(C[P_TAN], tv);
            if (C[P_RAD]) tRad = curveSample(C[P_RAD], tv);
            if (C[P_DAMP]) tDamp = curveSample(C[P_DAMP], tv);
            if (C[P_ANGLE]) tAngle = curveSample(C[P_ANGLE], tv);
            if (C[P_ASPEED]) tASpeed = curveSample(C[P_ASPEED], tv);
            if (C[P_AOFF]) tAOff = curveSample(C[P_AOFF], tv);
            var fx = this.gravX, fy = this.gravY, px = p.tx, py = p.ty, l, v;
            // gia tốc thẳng / xuyên tâm / tiếp tuyến: rand_from_seed chỉ rút khi vế điều kiện đúng (thứ tự rút quan trọng)
            l = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
            if (l > 0.0) {
                v = tLin * lerp(mins[P_LIN], maxs[P_LIN], rfs());
                fx += p.vx / l * v; fy += p.vy / l * v;
            }
            var dx = px - ox, dy = py - oy, dl = Math.sqrt(dx * dx + dy * dy);
            if (dl > 0.0) {
                v = tRad * lerp(mins[P_RAD], maxs[P_RAD], rfs());
                fx += dx / dl * v; fy += dy / dl * v;
            }
            if (dl > 0.0) {                                     // yx = (diff.y, diff.x) * (-1, 1) -> (-dy, dx)
                v = tTan * lerp(mins[P_TAN], maxs[P_TAN], rfs());
                fx += -dy / dl * v; fy += dx / dl * v;
            }
            p.vx += fx * localDelta;
            p.vy += fy * localDelta;
            var orbit = tOrbit * lerp(mins[P_ORBIT], maxs[P_ORBIT], rfs());
            if (orbit !== 0.0) {
                var ang = orbit * localDelta * TAU, ca = Math.cos(-ang), sa = Math.sin(-ang);   // Transform2D(-ang)
                p.tx += (ca * dx - sa * dy) - dx;
                p.ty += (sa * dx + ca * dy) - dy;
            }
            if (C[P_VEL]) {
                l = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
                if (l !== 0) { p.vx = p.vx / l * tLinVel; p.vy = p.vy / l * tLinVel; }
            }
            if (maxs[P_DAMP] + tDamp > 0.0) {
                l = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
                var damp = tDamp * lerp(mins[P_DAMP], maxs[P_DAMP], rfs()), nv = l;
                // particle_flag_damping_as_friction (ParticleProcessMaterial): khối lượng hạt giả định 0,05 kg
                if (!this.dampFriction) nv = l - damp * localDelta;
                else if (l > 0.001) nv = l - l * l * damp * 0.05 * localDelta;
                if (nv < 0.0) { p.vx = 0; p.vy = 0; }
                else if (l !== 0) { p.vx = p.vx / l * nv; p.vy = p.vy / l * nv; }
            }
            var baseAngle = tAngle * lerp(mins[P_ANGLE], maxs[P_ANGLE], p.angleRand);
            baseAngle += p.c1 * this.lifetime * tAngVel * lerp(mins[P_ANGVEL], maxs[P_ANGVEL], rfs());
            p.rotation = baseAngle * DEG;
            p.c2 = tAOff * lerp(mins[P_AOFF], maxs[P_AOFF], p.animRand) + tv * tASpeed * lerp(mins[P_ASPEED], maxs[P_ASPEED], rfs());
            return tv;
        },

        /**
         * PANDOKU lag: phần mô phỏng của _shade cho bước preprocess (không phải bước cuối): bước vị trí + hướng align_y nhớ
         * vận tốc cuối (khác 0) — _shade bước sau chuẩn hoá lại nên bỏ scale không đổi kết quả.
         */
        _step: function (p, localDelta) {
            if (this.alignY && p.vx * p.vx + p.vy * p.vy > 0.0) { p.bx = p.vx; p.by = p.vy; }
            p.tx += p.vx * localDelta;
            p.ty += p.vy * localDelta;
        },
        /** Màu + scale + hướng + bước vị trí (cpu:1055-1136), chung cho mọi nhánh. */
        _shade: function (p, tv, localDelta) {
            var mins = this.mins, maxs = this.maxs, C = this.curves;
            var tsx = 1.0, tsy = 1.0;
            if (this.splitScale) {
                tsx = this.scx ? curveSample(this.scx, tv) : 1.0;
                tsy = this.scy ? curveSample(this.scy, tv) : 1.0;
            } else if (C[P_SCALE]) {
                tsx = tsy = curveSample(C[P_SCALE], tv);
            }
            // hue: không có hue_variation_curve thì góc = 0 (tex_hue_variation mặc định 0.0, cpu:1078) — giữ như Godot
            // PANDOKU lag (16/11): góc 0 -> cos 1, sin 0 đúng như Math.cos / sin(0), khỏi gọi hai hàm lượng giác mỗi hạt
            var hc = 1.0, hs = 0.0;
            if (C[P_HUE]) {
                var ha = curveSample(C[P_HUE], tv) * TAU * lerp(mins[P_HUE], maxs[P_HUE], p.hueRand);
                hc = Math.cos(ha); hs = Math.sin(ha);
            }
            var r, g, b, a;
            if (this.ramp) {
                gradSample(this.ramp, tv, _g);
                r = _g[0] * this.cr; g = _g[1] * this.cg; b = _g[2] * this.cb; a = _g[3] * this.ca;
            } else { r = this.cr; g = this.cg; b = this.cb; a = this.ca; }
            // hue_rot_mat.xform_inv(rgb) = Mᵀ·rgb, hàng M[j] = mat1[j] + mat2[j]·cos + mat3[j]·sin (cpu:1087-1107);
            // góc 0 vẫn còn -0.001 ở hàng 3 -> r, g hụt 0.001·b như bản gốc
            var m00 = 0.299 + 0.701 * hc + 0.168 * hs, m01 = 0.587 - 0.587 * hc + 0.330 * hs, m02 = 0.114 - 0.114 * hc - 0.497 * hs;
            var m10 = 0.299 - 0.299 * hc - 0.328 * hs, m11 = 0.587 + 0.413 * hc + 0.035 * hs, m12 = 0.114 - 0.114 * hc + 0.292 * hs;
            var m20 = 0.299 - 0.300 * hc + 1.250 * hs, m21 = 0.587 - 0.588 * hc - 1.050 * hs, m22 = 0.114 + 0.886 * hc - 0.203 * hs;
            p.cr = (m00 * r + m10 * g + m20 * b) * p.br * p.sr;
            p.cg = (m01 * r + m11 * g + m21 * b) * p.bg * p.sg;
            p.cb = (m02 * r + m12 * g + m22 * b) * p.bb * p.sb;
            p.ca = a * p.ba * p.sa;
            if (this.alphaCurve) p.ca *= curveSample(this.alphaCurve, tv);   // GPU: COLOR.a *= alpha_curve(tuổi hạt)
            if (this.alignY) {
                if (p.vx * p.vx + p.vy * p.vy > 0.0) { p.bx = p.vx; p.by = p.vy; }
                var l = p.bx * p.bx + p.by * p.by;
                if (l !== 0) { l = Math.sqrt(l); p.bx /= l; p.by /= l; }
                p.ax = p.by; p.ay = -p.bx;                      // orthogonal()
                p.rd = Math.atan2(p.ay, p.ax);
            } else {
                // cột (cos, -sin), (sin, cos): góc hạt quay ngược chiều Node2D (như shader ParticleProcessMaterial)
                // PANDOKU lag (16/11): góc không đổi (đa số hạt không quay) -> dùng lại cos / sin lần trước
                if (p._rotK !== p.rotation) { p._rotK = p.rotation; p._rotC = Math.cos(p.rotation); p._rotS = Math.sin(p.rotation); }
                var cr = p._rotC, sr = p._rotS;
                p.ax = cr; p.ay = -sr; p.bx = sr; p.by = cr;
                p.rd = -p.rotation;
            }
            var bs = lerp(mins[P_SCALE], maxs[P_SCALE], p.scaleRand), bsx = tsx * bs, bsy = tsy * bs;
            if (bsx < 0.00001) bsx = 0.00001;
            if (bsy < 0.00001) bsy = 0.00001;
            p.ax *= bsx; p.ay *= bsx; p.bx *= bsy; p.by *= bsy;
            p.bsx = bsx; p.bsy = bsy;
            p.tx += p.vx * localDelta;
            p.ty += p.vy * localDelta;
        },

        /** _update_particle_data_buffer (cpu:1144) -> sprite: hạt tắt ẩn; toạ độ canvas đổi về toạ độ node khi local_coords tắt. */
        _sync: function () {
            var parts = this.parts, sp = this.sprites, S = this._S, n = parts.length, i;
            var global = !this.localCoords, Ei = this._Ei, qx = this._qx, qy = this._qy;
            var frames = this.frames, nf = frames.length;
            if (global) invert(this._E, Ei);
            if (this.drawOrder === 1) this._sortLifetime();
            for (i = 0; i < n; i++) {
                var p = parts[i], s = sp[i], st = S[i];
                if (!p.active) {
                    if (st.v) { s.setVisible(false); st.v = false; }
                    continue;
                }
                if (!st.v) { s.setVisible(true); st.v = true; }
                var f = 0;
                if (nf > 1) {                                   // particle_frame = floor(INSTANCE_CUSTOM.z * tổng khung)
                    f = Math.floor(p.c2 * nf);
                    if (!this.animLoop) f = f < 0 ? 0 : f > nf - 1 ? nf - 1 : f;
                    else f = f - nf * Math.floor(f / nf);
                }
                if (st.f !== f) { st.f = f; this._applyFrame(s, frames[f]); }
                var x = p.tx, y = p.ty, rot, sx, sy, skew = false, rx = 0, ry = 0;
                if (!global) {
                    rot = p.rd / DEG; sx = p.bsx * qx; sy = p.bsy * qy;
                } else {
                    var gx = Ei[0] * x + Ei[2] * y + Ei[4], gy = Ei[1] * x + Ei[3] * y + Ei[5];
                    x = gx; y = gy;
                    var a = Ei[0] * p.ax + Ei[2] * p.ay, b = Ei[1] * p.ax + Ei[3] * p.ay;
                    var c = Ei[0] * p.bx + Ei[2] * p.by, d = Ei[1] * p.bx + Ei[3] * p.by;
                    var angX = Math.atan2(b, a), angY = Math.atan2(-c, d), dA = angX - angY;
                    dA -= TAU * Math.round(dA / TAU);
                    sx = Math.sqrt(a * a + b * b) * qx;
                    sy = Math.sqrt(c * c + d * d) * qy;
                    rot = angX / DEG;
                    if (Math.abs(dA) > 1e-4 && s.setRotationSkewX) {
                        // trục nghiêng (cha scale không đều): cocos rotationSkewY = góc trục x, rotationSkewX = góc trục y
                        skew = true; rx = angY / DEG; ry = rot;
                    }
                }
                if (st.x !== x || st.y !== y) { s.setPosition(x, -y); st.x = x; st.y = y; }
                if (!skew) {
                    if (st.k !== 0 || st.r !== rot) { s.setRotation(rot); st.r = rot; st.k = 0; }
                } else if (st.k !== 1 || st.rx !== rx || st.ry !== ry) {
                    s.setRotationSkewX(rx); s.setRotationSkewY(ry);
                    st.rx = rx; st.ry = ry; st.k = 1;
                }
                if (st.sx !== sx || st.sy !== sy) { s.setScale(sx, sy); st.sx = sx; st.sy = sy; }
                var cr = cl255(p.cr), cg = cl255(p.cg), cb = cl255(p.cb), o = cl255(p.ca);
                if (st.cr !== cr || st.cg !== cg || st.cb !== cb) {
                    _cc.r = cr; _cc.g = cg; _cc.b = cb;
                    s.setColor(_cc);
                    st.cr = cr; st.cg = cg; st.cb = cb;
                }
                if (st.o !== o) { s.setOpacity(o); st.o = o; }
            }
        },
        /** DRAW_ORDER_LIFETIME: hạt già (time lớn) vẽ trước (SortLifetime, cpu_particles_2d.h). */
        _sortLifetime: function () {
            var ord = this._ord, parts = this.parts, S = this._S, sp = this.sprites, n = ord.length, i, j;
            for (i = 1; i < n; i++) {
                var t = ord[i], tt = parts[t].time;
                for (j = i - 1; j >= 0 && parts[ord[j]].time < tt; j--) ord[j + 1] = ord[j];
                ord[j + 1] = t;
            }
            for (i = 0; i < n; i++) {
                var k = ord[i];
                if (S[k].z !== i) { sp[k].setLocalZOrder(i); S[k].z = i; }
            }
        }
    };

    // ------------------------------------------------------------------ API
    /** Emitter của node CPUParticles2D (dựng một lần; node.P.emitting khác false thì phát ngay). */
    function attach(node) {
        if (node.particles && node.particles.node === node) return node.particles;
        return new Emitter(node);
    }
    /**
     * Mỗi khung: _update_internal cho emitter đang xử lý. Bỏ qua node chưa chạy (ngoài cây); gỡ node JSB đã giải phóng;
     * emitter vừa chạy lượt đầu trong khung này (setEmitting / restart) không chạy lại.
     */
    var PRE_BUDGET = 1200;                 // PANDOKU lag: ngân sách preprocess mỗi khung (hạt x bước)
    var PRE_STEPS_PER_LIFE = 30;           // PANDOKU lag: số bước mô phỏng preprocess mỗi lifetime
    function tick(dt) {
        _lastDt = dt;
        var f = frameNo(), i, e, preCost = 0;
        for (i = 0; i < _live.length; i++) {
            e = _live[i];
            if (!e._proc) continue;
            if (!validNode(e.node) || e.node.particles !== e) { e._proc = false; continue; }
            if (e._doneFrame === f) continue;
            if (!running(e.node)) continue;
            // PANDOKU lag (05/11): trang thắng bật ~20 emitter tia sáng có preprocess cùng một khung (đo BlueStacks 175 ms)
            // -> mỗi khung chỉ chạy preprocess tới PRE_BUDGET (hạt x bước; emitter đầu tiên luôn chạy), còn lại khung sau
            if (e.time === 0 && e.preprocess > 0 && e.parts.length && visibleInTree(e.node)) {
                var pc = e._preCost();
                if (preCost > 0 && preCost + pc > PRE_BUDGET) continue;
                preCost += pc;
            }
            try {
                e._update(dt);
            } catch (err) {
                e._proc = false;
                cc.log('MDParticle ' + e.node.gName + ': ' + err + '\n' + (err && err.stack));
            }
        }
        _ticks++;
        var w = 0;
        for (i = 0; i < _live.length; i++) {
            e = _live[i];
            if (e._proc) _live[w++] = e; else e._inLive = false;
        }
        _live.length = w;
    }
    /** Bỏ mọi emitter khỏi danh sách chạy (rời game). */
    function reset() {
        for (var i = 0; i < _live.length; i++) { _live[i]._proc = false; _live[i]._inLive = false; }
        _live.length = 0;
    }

    return {
        attach: attach,
        tick: tick,
        reset: reset,
        /** Thay Math.random cho RNG toàn cục của Godot (Math::rand / Math::randf). */
        setRandom: function (fn) { _random = fn || Math.random; },
        live: function () { return _live.length; },
        Emitter: Emitter,
        /** Thuộc tính CPUParticles2D đổi từ node GPUParticles2D (convert_from_particles + alpha_curve / ma sát). */
        gpuProps: gpuProps,
        util: {
            PCG: PCG, idhash: idhash, fround: fround, globalXf: globalXf, blendPair: blendPair,
            /** rand_from_seed(seed) -> [seed mới, giá trị]. */
            randFromSeed: function (seed) { _rs = seed >>> 0; var v = rfs(); return [_rs, v]; },
            curveSample: function (res, x) { var c = curveOf(res); return c ? curveSample(c, x) : null; },
            gradSample: function (res, x) { var g = gradOf(res); return g ? gradSample(g, x, [0, 0, 0, 1]) : null; }
        }
    };
})();
