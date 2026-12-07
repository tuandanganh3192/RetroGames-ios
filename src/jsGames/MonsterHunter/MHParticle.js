// FILE: src/jsGames/MonsterHunter/MHParticle.js
/**
 * MHParticle — chạy lại hiệu ứng hạt Shuriken GỐC (MHFxData, sinh từ prefab bởi tools/mh_fx.py) bằng sprite cocos.
 *
 *   var fx = MHParticle.play(tên, parent, x, y, {z, up: [ux, uy], zw, under, split, bg})
 *       đặt prefab ở (x, y) px trong parent (up: trục +Y của gốc — đạn gốc đặt transform.up = hướng bay). Xếp lớp kiểu Unity
 *       (vật trong suốt vẽ từ xa tới gần theo z thế giới + sortingFudge): zw = z thế giới chỗ sinh (m); emitter có
 *       zw + z node + fudge >= split (z của sprite cần so, vd quái) nằm SAU sprite đó -> vẽ vào node `under` (cùng hệ toạ
 *       độ với parent, đặt dưới sprite); > bg (z nền đục phủ cả màn) thì nằm sau nền, bị nền phủ kín -> không dựng.
 *   fx.moveTo(dur, x, y, cb)   DOMove (OutQuad) gốc hiệu ứng; fx.setPos(x, y); fx.stop() gỡ ngay (ObjectPool.Despawn)
 *   fx.setRot(độ) / fx.setUp(ux, uy) xoay gốc quanh Z (Unity: ngược chiều kim); fx.setScale(sx, sy) tỉ lệ gốc lúc chạy
 *       (localScale script đặt, vd tia kéo dài tới đích) — nhân với tỉ lệ prefab; vị trí nút con và sprite theo tỉ lệ,
 *       emitter thì không (hạt Shuriken không theo tỉ lệ cha). fx.sprite(tên nút) -> cc.Sprite của nút tk2dSprite.
 *   o.rot (độ), o.sx / o.sy: như setRot / setScale lúc tạo.
 *   MHParticle.host(node): bật bể vỏ cho node cha (ObjectPool gốc) — stop() cất vỏ thay vì gỡ, play lại lấy vỏ cất.
 *   MHParticle.prewarm(node, tên, o, n): dựng sẵn n vỏ ẩn (CreatePool gốc), sprite hạt tạo dần mỗi khung.
 *
 * Mô phỏng theo Shuriken (Unity 2017.3): phát theo nhịp (rateOverTime, hạt đầu sau 1/rate) + đợt (bursts, lặp cycleCount),
 * hình phát (cầu / nửa cầu / nón / vòng / hộp / cạnh) theo +Z / pháp tuyến cục bộ, startSpeed / Size / Rotation / Color,
 * Velocity over Lifetime (cục bộ hay thế giới, ngẫu nhiên riêng từng trục), trọng lực (thế giới, 9,81 m/s²), Force,
 * Limit Velocity (dampen; độ lớn hoặc từng trục), Inherit Velocity (Initial), Size / Color / Rotation over Lifetime,
 * Texture Sheet Animation, maxParticleSize (phần cạnh nhỏ màn = 10,8 m), rateOverDistance (hạt / m gốc đi được, rải dọc
 * quãng). Mô phỏng Local: hạt đi theo emitter; World: hạt ở lại chỗ sinh.
 * Emitter con (SubModule, e.sub / e.subOf): emitter đã gắn làm con không tự phát; Birth = mỗi hạt cha một lượt phát đi
 * theo hạt suốt đời nó (vệt lửa thiên thạch: rateOverDistance), Death = hạt cha chết thì phát một lượt tại chỗ (đợt nổ).
 * Camera tk2d trực giao nhìn theo +Z: màn = (x, y) thế giới; vật 3D (hướng phát, vận tốc) chiếu xuống mặt màn.
 *
 * Vẽ (bài học repo): sprite tạo sẵn theo bể, mỗi khung chỉ đặt vị trí / tỉ lệ / xoay / màu; không DrawNode.
 *   Billboard: quad vuông size x size, xoay startRotation (+ ngược chiều kim).
 *   Stretched Billboard: trục ngang ảnh theo vận tốc (chiếu xuống màn), mép trái ảnh (u = 0) ở chỗ hạt; lengthScale dương
 *   kéo về SAU (ngược vận tốc), âm kéo về TRƯỚC; dài = |lengthScale| x size + velocityScale x tốc. Hạt đứng yên không vẽ.
 *   Blend (ảnh atlas cocos là alpha nhân sẵn): Additive / Mobile Additive / CFX Alpha8 = (ONE, ONE); Alpha Blended =
 *   (ONE, ONE_MINUS_SRC_ALPHA); Additive (Soft) = (ONE, ONE_MINUS_SRC_COLOR). _TintColor x2 của Particles/Additive và
 *   Alpha Blended (k > 1) = thêm bản sao cộng sáng chồng lên (cộng: k bản; trộn alpha: 1 bản trộn + (k - 1) bản cộng).
 *   Cartoon FX/Alpha Blended + Additive (vòng bong bóng vỡ) = bản trộn alpha + bản cộng sáng x 2 _TintColor.a.
 *   Trail (TrailRenderer, Stretch): điểm thế giới mỗi khi dời >= minVertexDistance, sống `time` giây; vẽ 12 đoạn đều theo
 *   chiều dài, mỗi đoạn một khúc ảnh (u 0 ở đầu), bề rộng / màu theo vị trí dọc vệt.
 *   Script gốc: SM_rotateThis (xoay node), SM_randoMMoveInBox (node chạy lòng vòng trong hộp), SM_trailFade (vệt hiện /
 *   tắt dần), SM_UVScroller (cuộn ảnh vệt), CFX_AutoTimingDestructShuriken (tự gỡ sau delay giây). AudioSource phát lúc bật.
 *   Hạt Mesh (xoắn 3D của windBehit): lưới gốc MHFxMesh x startSize (m -> px), xoay quanh trục Z của hạt (Quaternion.Euler
 *   (0, 0, rot)), renderAlignment Local = theo trục transform emitter, View / World = trục màn; chiếu thẳng xuống màn (bỏ
 *   z). Mọi hạt của một emitter dựng chung một bộ đỉnh, vẽ một lần bằng cc.GLNode (kiểu MHTrail: sprite mồi 1 texel trong
 *   suốt gắn texture + blend qua bộ đệm trạng thái GL của cocos rồi mới vẽ lưới). Texture res/MonsterHunter/fxmesh (R =
 *   xám, G = alpha, không nhân sẵn): màu = kẹp(màu hạt x 2 x _TintColor x tex) — Particles/Alpha Blended / Additive.
 *   Da đứng yên (SkinnedMeshRenderer mà Animation không gắn clip: xúc tu đen của darkProjectile): tools/mh_fx.py nướng sẵn
 *   theo dáng xương prefab (nút `sm`, px hệ gốc); mỗi khung xoay theo gốc + dời tới chỗ gốc, vẽ như hạt Mesh, nằm DƯỚI mọi
 *   emitter của hiệu ứng (vật đục Unity vẽ trước hàng trong suốt). Legacy Diffuse + texture đen tuyền = đen đặc.
 *   MeshRenderer ChaosTrailEffect đã tắt ở gốc nên không vẽ.
 *   Nút tk2dSprite trong prefab (tia mặt trời / nước / tia tối, sợi tơ, gai độc, bong bóng, vùng cảnh báo, gem): sprite MHArt
 *   theo ma trận thế giới ĐỦ tỉ lệ của nút (trục x, y ảnh của ma trận chiếu xuống màn), màu tk2d _color, vật liệu tk2d
 *   AdditiveVertexColor = cộng sáng; xếp lớp cùng danh sách z với emitter (vật trong suốt).
 */
var MHParticle = (function () {
    /** Cạnh nhỏ viewport (px gốc): maxParticleSize là phần của cạnh này — bề ngang stage (1080, rộng hơn khi FitHeight). */
    function view() { return typeof MHLayout !== 'undefined' && MHLayout.hx ? MHLayout.hx() * 2 : 1080; }
    var GRAV = 981;             // Physics.gravity (px/s²)
    var STEP_PRE = 1 / 30;      // bước mô phỏng prewarm
    var TRAIL_SEG = 12;
    var D2R = Math.PI / 180;

    function rnd(a, b) { return a + Math.random() * (b - a); }

    // ------------------------------------------------------------------ đường cong / gradient
    /** AnimationCurve Unity: khoá [t, v, inSlope, outSlope], nội suy Hermite; tiếp tuyến vô hạn (1e9) = bậc thang. */
    function curve(k, t) {
        var n = k.length;
        if (!n) return 0;
        if (n === 1 || t <= k[0][0]) return k[0][1];
        if (t >= k[n - 1][0]) return k[n - 1][1];
        for (var i = 1; i < n; i++) {
            if (t > k[i][0]) continue;
            var a = k[i - 1], b = k[i], d = b[0] - a[0];
            if (d <= 0) return b[1];
            var m0 = a[3], m1 = b[2];
            if (m0 > 1e8 || m0 < -1e8 || m1 > 1e8 || m1 < -1e8) return a[1];
            var u = (t - a[0]) / d, u2 = u * u, u3 = u2 * u;
            return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * d * m0 + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * d * m1;
        }
        return k[n - 1][1];
    }
    /** MinMaxCurve: số | [a, b] | {c} | {c0, c1}; f = thời điểm 0..1, r = số ngẫu nhiên riêng của hạt. */
    function mm(v, f, r) {
        if (typeof v === 'number') return v;
        if (v.c) return curve(v.c, f);
        if (v.c0) { var a = curve(v.c0, f); return a + (curve(v.c1, f) - a) * r; }
        return v[0] + (v[1] - v[0]) * r;
    }
    /** Gradient {c: [[t, r, g, b]], a: [[t, a]], f: Fixed}: ghi rgb (0..1) vào out, trả alpha. */
    function grad(g, f, out) {
        var c = g.c, al = g.a, i, u;
        if (f <= c[0][0] || c.length === 1) { out[0] = c[0][1]; out[1] = c[0][2]; out[2] = c[0][3]; }
        else if (f >= c[c.length - 1][0]) { i = c.length - 1; out[0] = c[i][1]; out[1] = c[i][2]; out[2] = c[i][3]; }
        else {
            for (i = 1; i < c.length && f > c[i][0]; i++) {}
            var p = c[i - 1], q = c[i];
            u = g.f ? 1 : (q[0] > p[0] ? (f - p[0]) / (q[0] - p[0]) : 1);
            out[0] = p[1] + (q[1] - p[1]) * u; out[1] = p[2] + (q[2] - p[2]) * u; out[2] = p[3] + (q[3] - p[3]) * u;
        }
        if (f <= al[0][0] || al.length === 1) return al[0][1];
        if (f >= al[al.length - 1][0]) return al[al.length - 1][1];
        for (i = 1; i < al.length && f > al[i][0]; i++) {}
        var a0 = al[i - 1], a1 = al[i];
        u = g.f ? 1 : (a1[0] > a0[0] ? (f - a0[0]) / (a1[0] - a0[0]) : 1);
        return a0[1] + (a1[1] - a0[1]) * u;
    }

    // ------------------------------------------------------------------ ma trận 3x3 (hàng; cột = ảnh trục x, y, z)
    var I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    function mul3(a, b, o) {
        o = o || [];
        for (var r = 0; r < 3; r++) {
            for (var c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
        }
        return o;
    }
    /** a x diag(sx, sy, sz) (cột nhân tỉ lệ). */
    function scl3(a, sx, sy, sz, o) {
        o = o || [];
        o[0] = a[0] * sx; o[1] = a[1] * sy; o[2] = a[2] * sz;
        o[3] = a[3] * sx; o[4] = a[4] * sy; o[5] = a[5] * sz;
        o[6] = a[6] * sx; o[7] = a[7] * sy; o[8] = a[8] * sz;
        return o;
    }
    function rotZ(rad, o) {
        var c = Math.cos(rad), s = Math.sin(rad);
        o = o || [];
        o[0] = c; o[1] = -s; o[2] = 0; o[3] = s; o[4] = c; o[5] = 0; o[6] = 0; o[7] = 0; o[8] = 1;
        return o;
    }
    // màu / khung chữ nhật dùng lại: JSB đọc r, g, b / x, y, w, h ngay lúc gọi (bản SpiderMonkey này không có GC thế hệ:
    // rác mỗi khung dồn vào GC lớn)
    var _C = null, _RC = null;
    function col3(r, g, b) { if (!_C) _C = cc.color(0, 0, 0); _C.r = r; _C.g = g; _C.b = b; return _C; }
    function rect4(x, y, w, h) { if (!_RC) _RC = cc.rect(0, 0, 0, 0); _RC.x = x; _RC.y = y; _RC.width = w; _RC.height = h; return _RC; }
    /** Euler Unity (độ): Rotate(x, y, z) = quay z, rồi x, rồi y. Ghi vào o (mảng nháp dùng lại: gọi mỗi khung). */
    var _Rx = [], _Ry = [], _Rz = [], _Rt = [];
    function euler(x, y, z, o) {
        var cx = Math.cos(x * D2R), sx = Math.sin(x * D2R), cy = Math.cos(y * D2R), sy = Math.sin(y * D2R);
        var cz = Math.cos(z * D2R), sz = Math.sin(z * D2R);
        _Rx[0] = 1; _Rx[1] = 0; _Rx[2] = 0; _Rx[3] = 0; _Rx[4] = cx; _Rx[5] = -sx; _Rx[6] = 0; _Rx[7] = sx; _Rx[8] = cx;
        _Ry[0] = cy; _Ry[1] = 0; _Ry[2] = sy; _Ry[3] = 0; _Ry[4] = 1; _Ry[5] = 0; _Ry[6] = -sy; _Ry[7] = 0; _Ry[8] = cy;
        _Rz[0] = cz; _Rz[1] = -sz; _Rz[2] = 0; _Rz[3] = sz; _Rz[4] = cz; _Rz[5] = 0; _Rz[6] = 0; _Rz[7] = 0; _Rz[8] = 1;
        return mul3(_Ry, mul3(_Rx, _Rz, _Rt), o || []);
    }

    // ------------------------------------------------------------------ hình phát
    var _u = [0, 0, 0];
    function unit3(o) {
        var z = rnd(-1, 1), a = rnd(0, 2 * Math.PI), s = Math.sqrt(1 - z * z);
        o[0] = s * Math.cos(a); o[1] = s * Math.sin(a); o[2] = z;
        return o;
    }
    /** Vị trí + hướng phát trong không gian emitter (px): ghi P[0..2], V[0..2] (đơn vị). */
    function shape(sh, P, V) {
        if (!sh) { P[0] = P[1] = P[2] = 0; V[0] = 0; V[1] = 0; V[2] = 1; return; }
        var t = sh.t, r = sh.r || 0, th = sh.th === undefined ? 1 : sh.th, a, rr;
        if (t === 'sphere' || t === 'hemi') {
            unit3(V);
            if (t === 'hemi' && V[2] < 0) V[2] = -V[2];
            rr = r * (1 - th * (1 - Math.pow(Math.random(), 1 / 3)));
            P[0] = V[0] * rr; P[1] = V[1] * rr; P[2] = V[2] * rr;
        } else if (t === 'circle') {
            a = rnd(0, (sh.arc || 360) * D2R);
            V[0] = Math.cos(a); V[1] = Math.sin(a); V[2] = 0;
            rr = r * (1 - th * (1 - Math.sqrt(Math.random())));
            P[0] = V[0] * rr; P[1] = V[1] * rr; P[2] = 0;
        } else if (t === 'cone' || t === 'conev') {
            a = rnd(0, (sh.arc || 360) * D2R);
            var k = 1 - th * (1 - Math.sqrt(Math.random())), tilt = (sh.ang || 0) * D2R * k;
            P[0] = Math.cos(a) * r * k; P[1] = Math.sin(a) * r * k; P[2] = 0;
            V[0] = Math.sin(tilt) * Math.cos(a); V[1] = Math.sin(tilt) * Math.sin(a); V[2] = Math.cos(tilt);
            if (t === 'conev') { var l = Math.random() * (sh.len || 0); P[0] += V[0] * l; P[1] += V[1] * l; P[2] += V[2] * l; }
        } else if (t === 'edge') {
            P[0] = rnd(-r, r); P[1] = 0; P[2] = 0; V[0] = 0; V[1] = 1; V[2] = 0;
        } else {
            var b = sh.box || [r, r, r];
            P[0] = rnd(-b[0] / 2, b[0] / 2); P[1] = rnd(-b[1] / 2, b[1] / 2); P[2] = rnd(-b[2] / 2, b[2] / 2);
            V[0] = 0; V[1] = 0; V[2] = 1;
        }
        if (sh.sc) { P[0] *= sh.sc[0]; P[1] *= sh.sc[1]; P[2] *= sh.sc[2]; }
        if (sh.m) { app(sh.m, P, P); app(sh.m, V, V); }
        if (sh.pos) { P[0] += sh.pos[0]; P[1] += sh.pos[1]; P[2] += sh.pos[2]; }
        if (sh.sda) {
            var pl = Math.sqrt(P[0] * P[0] + P[1] * P[1] + P[2] * P[2]) || 1;
            mix(V, P[0] / pl, P[1] / pl, P[2] / pl, sh.sda);
        }
        if (sh.rda) { unit3(_u); mix(V, _u[0], _u[1], _u[2], sh.rda); }
    }
    function app(m, v, o) {
        var x = v[0], y = v[1], z = v[2];
        o[0] = m[0] * x + m[1] * y + m[2] * z; o[1] = m[3] * x + m[4] * y + m[5] * z; o[2] = m[6] * x + m[7] * y + m[8] * z;
        return o;
    }
    /** Nhân chuyển vị (ma trận xoay: nghịch đảo). */
    function appT(m, v, o) {
        var x = v[0], y = v[1], z = v[2];
        o[0] = m[0] * x + m[3] * y + m[6] * z; o[1] = m[1] * x + m[4] * y + m[7] * z; o[2] = m[2] * x + m[5] * y + m[8] * z;
        return o;
    }
    function mix(V, x, y, z, k) {
        V[0] += (x - V[0]) * k; V[1] += (y - V[1]) * k; V[2] += (z - V[2]) * k;
        var l = Math.sqrt(V[0] * V[0] + V[1] * V[1] + V[2] * V[2]) || 1;
        V[0] /= l; V[1] /= l; V[2] /= l;
    }

    // ------------------------------------------------------------------ sprite
    var _frames = {}, _sizes = {};
    function frame(name) {
        if (!(name in _frames)) _frames[name] = cc.spriteFrameCache.getSpriteFrame(name) || null;
        return _frames[name];
    }
    function fsize(name) {
        var z = _sizes[name];
        if (!z) { z = MHArt.size(name); _sizes[name] = z = { w: z.w || 1, h: z.h || 1 }; }
        return z;
    }
    function blendOf(sh) {
        if (sh === 'ab' || sh === 'mab' || sh === 'diffuse' || sh === 'abadd') return 1;
        if (sh === 'soft') return 2;
        return 0;
    }
    function setBlend(s, b) {
        if (!s.setBlendFunc) return;
        var tx = s.getTexture && s.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        var src = pm ? cc.ONE : cc.SRC_ALPHA;
        if (b === 1) s.setBlendFunc(src, cc.ONE_MINUS_SRC_ALPHA);
        else if (b === 2) s.setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_COLOR);
        else s.setBlendFunc(src, cc.ONE);
    }
    /** Lớp chồng của _TintColor x2: [{b: blend, f: hệ số opacity}] — phần tử 0 là sprite chính. */
    function layers(r) {
        var b = blendOf(r.sh), k = r.k, out = [];
        // Cartoon FX/Alpha Blended + Additive: lượt trộn alpha rồi lượt cộng sáng (alpha x _TintColor.a x 2)
        if (r.sh === 'abadd') { out.push({ b: 1, f: 1 }, { b: 0, f: 2 * (r.ka === undefined ? 0.5 : r.ka) }); return out; }
        if (!k || (r.sh !== 'add' && r.sh !== 'ab')) { out.push({ b: b, f: 1 }); return out; }
        var kr = Math.max(k[0], k[1], k[2]), ka = k[3], rest;
        if (Math.abs(kr - 1) < 0.02) kr = 1;
        if (Math.abs(ka - 1) < 0.02) ka = 1;
        if (r.sh === 'add') {
            rest = kr * ka;
            out.push({ b: 0, f: Math.min(1, rest) });
            rest -= 1;
        } else {
            out.push({ b: 1, f: ka });
            rest = (kr - 1) * ka;
        }
        while (rest > 0.02) { out.push({ b: 0, f: Math.min(1, rest) }); rest -= 1; }
        return out;
    }

    // ------------------------------------------------------------------ hạt Mesh: bộ đỉnh + vẽ cc.GLNode
    var MSTRIDE = 8;                            // x, y, r, g, b, a, u, v
    var MDIR = 'res/MonsterHunter/fxmesh/';
    var MVSH = 'attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n' +
               'varying vec4 v_color;\nvarying vec2 v_uv;\n' +
               'void main() {\n    gl_Position = CC_MVPMatrix * a_position;\n    v_color = a_color;\n    v_uv = a_texCoord;\n}\n';
    // màu đỉnh đã nhân 2 x _TintColor; texture R = xám, G = alpha. Ra màu nhân sẵn alpha: sprite mồi đặt blend
    // (ONE, 1 - SRC_ALPHA) cho Alpha Blended, (ONE, ONE) cho Additive
    var MFSH = 'varying vec4 v_color;\nvarying vec2 v_uv;\n' +
               'void main() {\n    vec4 t = texture2D(CC_Texture0, v_uv);\n' +
               '    vec4 c = clamp(v_color * vec4(t.r, t.r, t.r, t.g), 0.0, 1.0);\n' +
               '    gl_FragColor = vec4(c.rgb * c.a, c.a);\n}\n';
    var _mprog = null, _mgen = 0;
    function canGL() { return typeof cc !== 'undefined' && !!cc.GLNode && typeof gl !== 'undefined'; }
    function meshProgram() {
        if (!_mprog) { _mprog = cc.GLProgram.createWithByteArrays(MVSH, MFSH); _mprog.retain(); }
        return _mprog;
    }
    /*
     * Mất context GL (Android dựng lại renderer): program + VBO cũ vô hiệu. Listener gọi qua MHParticle (bản đang chạy)
     * như MHArt: CdnUpdater nạp lại file thì listener đóng trên biến bản cũ, bản mới giữ VBO chết — số hiệu cũ trong
     * context mới có thể trúng bộ đệm của renderer cocos (bufferData đè đỉnh, MeshHolder.onExit deleteBuffer xoá
     * mất) (12/10).
     */
    function lost() { _mprog = null; _mgen++; }
    if (canGL() && cc.eventManager && !cc._mhPartLost) {
        cc._mhPartLost = true;
        cc.eventManager.addCustomListener('event_renderer_recreated', function () {
            if (MHParticle._lost) MHParticle._lost();
        });
    }
    var MeshHolder = canGL() ? cc.Node.extend({
        onExit: function () {
            var v = this._mv;
            if (v && v.gen === _mgen && v.vbo) gl.deleteBuffer(v.vbo);
            if (v) v.vbo = null;
            this._super();
        }
    }) : null;
    /**
     * Bộ đỉnh lưới của một emitter (hay một da đứng yên): buf (đủ cho cap bản), idx (chỉ số tam giác của cap bản), n bản
     * đang vẽ. em: {box: node chứa, r: {tex, sh, k}}; nv đỉnh / tam giác `tri` mỗi bản.
     */
    function MeshView(em, nv, tri) {
        this.tri = tri;
        this.nv = nv;
        this.ni = tri.length;
        this.k = em.r.k || [1, 1, 1, 1];
        if (em.r.sh === 'mab' || em.r.sh === 'madd') this.k = [1, 1, 1, 1];
        this.add = em.r.sh === 'add' || em.r.sh === 'madd' || em.r.sh === 'a8';
        this.cap = 0;
        this.n = 0;
        this.buf = null;
        this.idx = null;
        this.vbo = null;
        this.gen = _mgen;
        this.pr = null;
        if (canGL()) {
            var self = this, holder = new MeshHolder();
            holder._mv = this;
            em.box.addChild(holder, 0);
            var tex = cc.textureCache.addImage(MDIR + em.r.tex + '.png');
            if (tex && !tex.hasMipmaps()) {
                tex.generateMipmap();
                tex.setTexParameters(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
            }
            // sprite mồi: 1 texel, trong suốt (màu đen, opacity 0) — chỉ để renderer gắn texture + blend trước lưới
            var pr = this.pr = new cc.Sprite(tex, cc.rect(0, 0, 1, 1));
            pr.setColor(cc.color(0, 0, 0));
            pr.setOpacity(0);
            pr.setBlendFunc(cc.ONE, this.add ? cc.ONE : cc.ONE_MINUS_SRC_ALPHA);
            holder.addChild(pr);
            var gn = new cc.GLNode();
            gn.draw = function () { self.draw(); };
            holder.addChild(gn);
        }
    }
    MeshView.prototype = {
        /** Đủ chỗ cho n hạt (lớn dần, không co): bộ đỉnh + chỉ số tam giác (Uint16: tối đa 65535 đỉnh). */
        ensure: function (n) {
            var lim = Math.floor(65535 / this.nv);
            if (n > lim) n = lim;
            if (n <= this.cap) return n;
            var cap = Math.max(n, this.cap * 2, 4);
            if (cap > lim) cap = lim;
            this.buf = new Float32Array(cap * this.nv * MSTRIDE);
            var idx = new Uint16Array(cap * this.ni), mi = this.tri, ni = this.ni, nv = this.nv;
            for (var k = 0; k < cap; k++) for (var j = 0; j < ni; j++) idx[k * ni + j] = mi[j] + k * nv;
            this.idx = idx;
            this.cap = cap;
            return n;
        },
        draw: function () {
            if (!this.n) return;
            if (this.gen !== _mgen) { this.gen = _mgen; this.vbo = null; }
            if (!this.vbo) this.vbo = gl.createBuffer();
            var prog = meshProgram();
            prog.use();
            prog.setUniformsForBuiltins();
            cc.glEnableVertexAttribs(cc.VERTEX_ATTRIB_FLAG_POS_COLOR_TEX);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
            gl.bufferData(gl.ARRAY_BUFFER, this.buf, gl.DYNAMIC_DRAW);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_POSITION, 2, gl.FLOAT, false, MSTRIDE * 4, 0);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_COLOR, 4, gl.FLOAT, false, MSTRIDE * 4, 8);
            gl.vertexAttribPointer(cc.VERTEX_ATTRIB_TEX_COORDS, 2, gl.FLOAT, false, MSTRIDE * 4, 24);
            // drawElements của JSB này nhận MẢNG chỉ số phía JS (ArrayBufferView -> con trỏ client), không nhận offset vào
            // IBO kiểu WebGL ("Not an ArrayBufferView object" rồi bỏ cả lệnh vẽ): không được gắn ELEMENT_ARRAY_BUFFER nào
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
            gl.drawElements(gl.TRIANGLES, this.n * this.ni, gl.UNSIGNED_SHORT, this.idx);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
        }
    };
    function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

    /** Da đứng yên: đỉnh (px, hệ gốc prefab) xoay theo gốc hiệu ứng + dời tới (fx.x, fx.y); màu trắng x texture. */
    function StaticMesh(fx, d) {
        this.fx = fx;
        this.v = d.v;
        this.box = new cc.Node();
        fx.c.addChild(this.box, -1);
        this.mv = new MeshView({ box: this.box, r: { tex: d.tex, sh: d.sh, k: null } }, d.v.length / 2, d.i);
    }
    StaticMesh.prototype.update = function () {
        var mv = this.mv, fx = this.fx, v = this.v, nv = mv.nv;
        mv.ensure(1);
        var buf = mv.buf, c = Math.cos(fx.ang), s = Math.sin(fx.ang), o = 0;
        for (var j = 0; j < nv; j++) {
            var x = v[2 * j], y = v[2 * j + 1];
            buf[o] = fx.x + c * x - s * y; buf[o + 1] = fx.y + s * x + c * y;
            buf[o + 2] = 1; buf[o + 3] = 1; buf[o + 4] = 1; buf[o + 5] = 1; buf[o + 6] = 0; buf[o + 7] = 0;
            o += MSTRIDE;
        }
        mv.n = 1;
        if (mv.pr && (mv._px !== fx.x || mv._py !== fx.y)) { mv._px = fx.x; mv._py = fx.y; mv.pr.setPosition(fx.x, fx.y); }
    };

    // ------------------------------------------------------------------ emitter
    /**
     * sub = emitter con (SubModule: e.subOf): không tự phát, chỉ phát khi hạt cha kích — Birth (theo hạt cha suốt đời
     * hạt) / Death (tại chỗ hạt cha chết, chạy hết lịch phát một lần). Hạt của emitter con lưu theo toạ độ lớp hiệu ứng
     * như mô phỏng World: transform nút con đứng yên nên Local hay World đều ở lại chỗ sinh; hình phát / vận tốc vẫn xoay
     * theo trục nút con.
     */
    function Emitter(fx, nd, e, z, cont, sub) {
        this.fx = fx;
        this.nd = nd;
        this.e = e;
        this.r = e.r;
        this.sub = !!sub;
        this.ws = !!(e.w || sub);
        this.box = new cc.Node();
        (cont || fx.c).addChild(this.box, z);
        this.ps = [];
        this.free = [];       // bộ sprite (chính + bản sao lớp) đã tạo, đang ẩn — dùng lại cho hạt sau
        this.pf = [];         // bản ghi hạt đã chết, dùng lại: mỗi hạt một đối tượng là rác dồn vào GC lớn (khựng)
        this.ifree = [];      // lượt Death đã phát xong, dùng lại
        this.zc = 0;
        this.t = 0;
        this.st = 0;          // thời gian trong vòng phát hiện tại
        this.acc = 0;
        this.dacc = 0;        // rateOverDistance tích luỹ
        this.on = !sub;       // còn phát (emitter con: theo từng lượt kích trong insts)
        this.lw = null;       // chỗ nút lần trước (rateOverDistance của emitter chính)
        this.insts = [];      // lượt Death đang phát: {s: trạng thái phát, at: [x, y, z]}
        this.birth = null;    // [Emitter con Birth], gắn bởi Effect
        this.death = null;    // [Emitter con Death]
        this.lay = layers(this.r);
        this._cn = [];        // tên khung theo chỉ số ô sheet (khỏi ghép chuỗi mỗi khung mỗi hạt)
        // Horizontal Billboard nằm trong mặt XZ: camera nhìn +Z thấy cạnh -> không vẽ; Mesh vẽ bằng MeshView
        var md = this.r.m === 'mesh' && typeof MHFxMesh !== 'undefined' ? MHFxMesh[this.r.mesh] : null;
        this.md = md;
        this.mv = md ? new MeshView(this, md.v.length / 3, md.i) : null;
        this.mesh = this.r.m === 'h' || this.r.m === 'mesh';
        var uv = e.uv;
        this.cells = uv ? uv.x * uv.y : 1;
        this.base = 'fx/' + this.r.tex;
        if (uv && uv.x === 1 && uv.y === 1) uv = null;
        this.uv = uv;
        // tấm chia N hàng mà atlas đã có cách chia khác cho emitter khác: khung "_rK_N" (tools/mh_art.py)
        this.rsuf = '';
        if (uv && uv.x === 1 && typeof MHArt !== 'undefined' && MHArt.has) {
            for (var rk = 0; rk < uv.y; rk++) if (MHArt.has(this.base + '_r' + rk + '_' + uv.y)) { this.rsuf = '_' + uv.y; break; }
        }
        this._P = [0, 0, 0];
        this._V = [0, 0, 0];
        this._W = [0, 0, 0];
        this._c = [1, 1, 1];
    }
    /**
     * Trạng thái phát của một lượt emitter con (delay tính như emitter chính); s = đối tượng cũ ghi đè (dùng lại).
     */
    function subState(e, s) {
        s = s || {};
        s.t = e.delay ? -mm(e.delay, 0, Math.random()) : 0; s.st = 0; s.acc = 0; s.dacc = 0; s.on = true;
        return s;
    }
    var _s0 = [0, 0, 0], _s1 = [0, 0, 0];
    Emitter.prototype = {
        /**
         * Lịch phát đầu lượt (dựng mới hay lấy vỏ từ bể): delay, vòng phát, đếm z; pre = chạy prewarm Shuriken (e.pre +
         * loop) — vỏ dựng sẵn (prewarm) chưa chạy thì để tới lượt play thật. Emitter con Birth / Death đã gắn trước đó.
         */
        reset: function (pre) {
            var e = this.e;
            this.zc = 0;
            this.t = e.delay ? -mm(e.delay, 0, Math.random()) : 0;
            this.st = 0; this.acc = 0; this.dacc = 0;
            this.on = !this.sub;
            this.lw = null;
            if (pre && e.pre && e.loop && !this.sub) {
                for (var t = 0; t < e.dur; t += STEP_PRE) this.step(STEP_PRE, false);
            }
        },
        cellName: function (p, f) {
            var uv = this.uv;
            if (!uv) return this.base;
            var n = uv.a === 1 ? uv.x : uv.x * uv.y;
            var fr = mm(uv.fot, f, p.ruv) * (uv.cy || 1) + (uv.sf ? mm(uv.sf, 0, p.ruv) : 0);
            var i = Math.floor(fr * n) % n;
            if (i < 0) i += n;
            var row = uv.a === 1 ? p.row : Math.floor(i / uv.x), col = uv.a === 1 ? i : i % uv.x;
            var k = uv.x === 1 ? row : row * uv.x + col, cn = this._cn[k];
            if (cn === undefined) cn = this._cn[k] = uv.x === 1 ? this.base + '_r' + row + this.rsuf : this.base + '_g' + k;
            return cn;
        },
        /** Khung đầu (ô 0 / hàng đầu): sprite tạo sẵn lúc prewarm mang khung này, lúc vẽ đổi ô nếu cần. */
        name0: function () {
            var uv = this.uv;
            if (!uv) return this.base;
            return uv.x === 1 ? this.base + '_r' + (uv.a === 1 ? (uv.row || 0) : 0) + this.rsuf : this.base + '_g0';
        },
        /** Sinh một hạt; st = thời điểm trong vòng phát (giá trị đầu theo thời gian hệ), at = gốc [x, y, z] (emitter con). */
        spawn: function (st, at) {
            var e = this.e, fx = this.fx, nd = this.nd;
            if (this.ps.length >= (e.max || 1000)) return;
            var fs = e.dur > 0 ? st / e.dur : 0;
            var life = mm(e.life, fs, Math.random());
            if (!(life > 0)) return;
            var p = this.pf.pop() || { col: [1, 1, 1, 1], bs: null };
            p.age = 0; p.sp = null;
            p.life = life;
            p.size = mm(e.size, fs, Math.random());
            var spd = e.spd ? mm(e.spd, fs, Math.random()) : 0, P = this._P, V = this._V;
            shape(e.sh, P, V);
            p.x = P[0]; p.y = P[1]; p.z = P[2];
            p.vx = V[0] * spd; p.vy = V[1] * spd; p.vz = V[2] * spd;
            if (this.ws) {
                // mô phỏng thế giới: đổi chỗ sinh + vận tốc sang toạ độ lớp hiệu ứng
                app(nd.wm, P, P);
                var o = at || nd.wp;
                p.x = o[0] + P[0]; p.y = o[1] + P[1]; p.z = o[2] + P[2];
                V[0] = p.vx; V[1] = p.vy; V[2] = p.vz;
                app(nd.wm, V, V);
                p.vx = V[0]; p.vy = V[1]; p.vz = V[2];
            }
            if (e.inh && !at && (fx.vx || fx.vy)) {
                var k = mm(e.inh[1], fs, Math.random());
                V[0] = fx.vx * k; V[1] = fx.vy * k; V[2] = 0;
                if (!this.ws) appT(nd.wm, V, V);
                p.vx += V[0]; p.vy += V[1]; p.vz += V[2];
            }
            p.sg = e.rdir && Math.random() < e.rdir ? -1 : 1;
            p.rot = e.rot ? mm(e.rot, fs, Math.random()) * p.sg : 0;
            p.grav = e.grav ? mm(e.grav, fs, Math.random()) : 0;
            p.rs = Math.random(); p.rsp = Math.random(); p.rl = Math.random(); p.rc = Math.random(); p.ruv = Math.random();
            p.rvx = Math.random(); p.rvy = Math.random(); p.rvz = Math.random();
            p.rfx = Math.random(); p.rfy = Math.random(); p.rfz = Math.random();
            p.row = this.uv && this.uv.a === 1 ? (this.uv.rr ? Math.floor(Math.random() * this.uv.y) : (this.uv.row || 0)) : 0;
            // màu đầu
            var c = e.col, col = p.col, j;
            col[0] = 1; col[1] = 1; col[2] = 1; col[3] = 1;
            if (c) {
                if (c.k) { for (j = 0; j < 4; j++) col[j] = c.k[j]; }
                else if (c.k0) { var u = Math.random(); for (j = 0; j < 4; j++) col[j] = c.k0[j] + (c.k1[j] - c.k0[j]) * u; }
                else if (c.g) { col[3] = grad(c.g, fs, col); }
                else if (c.g0) {
                    var c0 = _s0, c1 = _s1, a0 = grad(c.g0, fs, c0), a1 = grad(c.g1, fs, c1), w = Math.random();
                    for (j = 0; j < 3; j++) col[j] = c0[j] + (c1[j] - c0[j]) * w;
                    col[3] = a0 + (a1 - a0) * w;
                }
            }
            // emitter con Birth: mỗi hạt một lượt phát đi theo nó
            if (this.birth) {
                var bs = p.bs || (p.bs = []);
                bs.length = this.birth.length;
                for (var b = 0; b < this.birth.length; b++) bs[b] = subState(this.birth[b].e, bs[b]);
                p.cw = p.cw || [0, 0, 0];
                p.lw = p.lw || [0, 0, 0];
                p.hl = false;     // đã có chỗ khung trước
            }
            this.ps.push(p);
        },
        /**
         * Phát theo thời gian của trạng thái s = {t, st, acc, dacc, on} (emitter chính: chính nó; emitter con: từng lượt):
         * đợt trong [st, st + dt), nhịp tích luỹ; hết vòng thì lặp (loop) hoặc thôi phát. at = gốc lượt emitter con;
         * moved px gốc đã đi trong khung (rateOverDistance), from = chỗ đầu khung (rải hạt dọc quãng).
         */
        run: function (s, dt, at, moved, from, loop) {
            var e = this.e, i, b, k;
            if (!s.on) return;
            s.t += dt;
            if (s.t < 0) return;
            if (s.t < dt) dt = s.t;          // vừa hết delay: chỉ phần sau delay
            if (e.rod && moved > 0) {
                s.dacc += e.rod * moved / 100;
                var n0 = Math.floor(s.dacc);
                if (n0 > 0) {
                    s.dacc -= n0;
                    var to = at || this.nd.wp, q = this._W;
                    for (k = 1; k <= n0; k++) {
                        var u = from ? k / n0 : 1;
                        q[0] = from ? from[0] + (to[0] - from[0]) * u : to[0];
                        q[1] = from ? from[1] + (to[1] - from[1]) * u : to[1];
                        q[2] = from ? from[2] + (to[2] - from[2]) * u : to[2];
                        this.spawn(s.st, at || from ? q : null);
                    }
                }
            }
            var st = s.st, nt = st + dt, dur = e.dur || 1;
            for (;;) {
                var end = Math.min(nt, dur);
                if (e.bursts) {
                    for (i = 0; i < e.bursts.length; i++) {
                        b = e.bursts[i];
                        for (k = 0; k < (b[3] || 1); k++) {
                            var bt = b[0] + k * (b[4] || 0);
                            if (bt >= st && bt < end) {
                                var n = Math.round(rnd(b[1], b[2]));
                                while (n-- > 0) this.spawn(bt, at);
                            }
                        }
                    }
                }
                if (e.rate) {
                    s.acc += mm(e.rate, st / dur, Math.random()) * (end - st);
                    while (s.acc >= 1) { s.acc -= 1; this.spawn(st, at); }
                }
                if (nt < dur) { s.st = nt; return; }
                if (!loop) { s.on = false; s.st = dur; return; }
                nt -= dur;
                st = 0;
                if (nt <= 0) { s.st = 0; return; }
            }
        },
        /** Lịch phát của emitter chính (rateOverDistance theo quãng nút đi được). */
        emit: function (dt) {
            var moved = 0, wp = this.nd.wp, lw = this.lw;
            if (this.e.rod) {
                if (lw) moved = Math.sqrt((wp[0] - lw[0]) * (wp[0] - lw[0]) + (wp[1] - lw[1]) * (wp[1] - lw[1]) + (wp[2] - lw[2]) * (wp[2] - lw[2]));
                else lw = this.lw = [wp[0], wp[1], wp[2]];
            }
            this.run(this, dt, null, moved, moved > 0 ? lw : null, !!this.e.loop);
            if (lw) { lw[0] = wp[0]; lw[1] = wp[1]; lw[2] = wp[2]; }
        },
        /** Chỗ hạt theo toạ độ lớp hiệu ứng -> o. */
        wpos: function (p, o) {
            if (this.ws) { o[0] = p.x; o[1] = p.y; o[2] = p.z; return o; }
            var nd = this.nd, P = this._P;
            P[0] = p.x; P[1] = p.y; P[2] = p.z;
            app(nd.wm, P, P);
            o[0] = nd.wp[0] + P[0]; o[1] = nd.wp[1] + P[1]; o[2] = nd.wp[2] + P[2];
            return o;
        },
        /** Một bước: phát, cập nhật hạt (draw = vẽ luôn); hạt chết kích emitter con Death, hạt sống kích Birth. */
        step: function (dt, draw) {
            var k;
            if (!this.sub) this.emit(dt);
            else {
                for (k = this.insts.length - 1; k >= 0; k--) {
                    var it = this.insts[k];
                    this.run(it.s, dt, it.at, 0, null, false);
                    if (!it.s.on) { this.insts.splice(k, 1); this.ifree.push(it); }
                }
            }
            var e = this.e, nd = this.nd, ps = this.ps, V = this._V, W = this._W;
            for (var i = ps.length - 1; i >= 0; i--) {
                var p = ps[i];
                p.age += dt;
                if (p.age >= p.life) {
                    if (this.death) {
                        this.wpos(p, W);
                        for (k = 0; k < this.death.length; k++) {
                            var de = this.death[k], di = de.ifree.pop() || { s: {}, at: [0, 0, 0] };
                            subState(de.e, di.s);
                            di.at[0] = W[0]; di.at[1] = W[1]; di.at[2] = W[2];
                            de.insts.push(di);
                        }
                    }
                    this._release(p);
                    ps.splice(i, 1);
                    this.pf.push(p);
                    continue;
                }
                var f = p.age / p.life;
                // trọng lực (thế giới -Y) + Force over Lifetime vào vận tốc gốc
                var gx = 0, gy = -GRAV * p.grav, gz = 0;
                if (e.force) {
                    var fo = e.force, rx = fo.rpf ? Math.random() : p.rfx, ry = fo.rpf ? Math.random() : p.rfy, rz = fo.rpf ? Math.random() : p.rfz;
                    V[0] = mm(fo.x, f, rx); V[1] = mm(fo.y, f, ry); V[2] = mm(fo.z, f, rz);
                    if (!fo.w !== !this.ws) { if (this.ws) app(nd.wm, V, V); else appT(nd.wm, V, V); }
                    gx += V[0]; gy += V[1]; gz += V[2];
                }
                if (!this.ws && p.grav) {
                    V[0] = 0; V[1] = -GRAV * p.grav; V[2] = 0;
                    appT(nd.wm, V, V);
                    gx += V[0]; gy += V[1] + GRAV * p.grav; gz += V[2];
                }
                p.vx += gx * dt; p.vy += gy * dt; p.vz += gz * dt;
                if (e.lim) this._limit(p, f);
                // Velocity over Lifetime: cộng vào chỗ, không tích vào vận tốc gốc
                var ax = 0, ay = 0, az = 0;
                if (e.vel) {
                    var vl = e.vel;
                    V[0] = mm(vl.x, f, p.rvx); V[1] = mm(vl.y, f, p.rvy); V[2] = mm(vl.z, f, p.rvz);
                    if (!vl.w !== !this.ws) { if (this.ws) app(nd.wm, V, V); else appT(nd.wm, V, V); }
                    ax = V[0]; ay = V[1]; az = V[2];
                }
                p.ax = ax; p.ay = ay; p.az = az;
                p.x += (p.vx + ax) * dt; p.y += (p.vy + ay) * dt; p.z += (p.vz + az) * dt;
                if (e.spin) p.rot += mm(e.spin, f, p.rsp) * p.sg * dt;
                if (p.bs) {
                    // Birth: phát theo hạt (rateOverDistance rải dọc quãng hạt vừa đi)
                    var cur = this.wpos(p, p.cw), lw = p.lw, mv = 0;
                    if (p.hl) mv = Math.sqrt((cur[0] - lw[0]) * (cur[0] - lw[0]) + (cur[1] - lw[1]) * (cur[1] - lw[1]) + (cur[2] - lw[2]) * (cur[2] - lw[2]));
                    for (k = 0; k < this.birth.length; k++) {
                        var be = this.birth[k];
                        be.run(p.bs[k], dt, cur, mv, p.hl ? lw : null, !!be.e.loop);
                    }
                    lw[0] = cur[0]; lw[1] = cur[1]; lw[2] = cur[2];
                    p.hl = true;
                }
                if (draw && !this.mesh) this._draw(p, f);
            }
            if (draw && this.mv) this._drawMesh();
        },
        /** Limit Velocity over Lifetime: kẹp độ lớn (m) hoặc từng trục (x / y / z, hệ của module), dampen = phần vượt bị cắt. */
        _limit: function (p, f) {
            var L = this.e.lim, s;
            if (L.m !== undefined) {
                var lim = mm(L.m, f, p.rl), sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
                if (sp > lim && sp > 0) {
                    s = 1 + (lim / sp - 1) * L.d;
                    p.vx *= s; p.vy *= s; p.vz *= s;
                }
                return;
            }
            var V = this._V, nd = this.nd, cv = !L.w !== !this.ws;
            V[0] = p.vx; V[1] = p.vy; V[2] = p.vz;
            if (cv) { if (this.ws) appT(nd.wm, V, V); else app(nd.wm, V, V); }
            var lx = mm(L.x, f, p.rl), ly = mm(L.y, f, p.rl), lz = mm(L.z, f, p.rl);
            if (Math.abs(V[0]) > lx) V[0] -= (V[0] - (V[0] > 0 ? lx : -lx)) * L.d;
            if (Math.abs(V[1]) > ly) V[1] -= (V[1] - (V[1] > 0 ? ly : -ly)) * L.d;
            if (Math.abs(V[2]) > lz) V[2] -= (V[2] - (V[2] > 0 ? lz : -lz)) * L.d;
            if (cv) { if (this.ws) app(nd.wm, V, V); else appT(nd.wm, V, V); }
            p.vx = V[0]; p.vy = V[1]; p.vz = V[2];
        },
        /** Dựng đỉnh mọi hạt Mesh (thứ tự sinh = thứ tự vẽ): đỉnh lưới x size, xoay Z của hạt, trục emitter (Local), chiếu màn. */
        _drawMesh: function () {
            var mv = this.mv, ps = this.ps, n = mv.ensure(ps.length), e = this.e, nd = this.nd, P = this._P, c = this._c;
            var mvv = this.md.v, uv = this.md.uv, nv = mv.nv, buf = mv.buf, k = mv.k, o = 0;
            var A = this.r.al === 2 ? nd.wm : I3;
            for (var i = 0; i < n; i++) {
                var p = ps[i], f = p.age / p.life;
                var size = p.size * (e.sizeOL ? mm(e.sizeOL, f, p.rs) : 1);      // px trên 1 đơn vị lưới (m)
                var al = grad1(e, f, p, c);
                var cr = clamp01(c[0]) * k[0], cg = clamp01(c[1]) * k[1], cb = clamp01(c[2]) * k[2], ca = clamp01(al) * k[3];
                var X, Y;
                if (this.ws) { X = p.x; Y = p.y; }
                else { P[0] = p.x; P[1] = p.y; P[2] = p.z; app(nd.wm, P, P); X = nd.wp[0] + P[0]; Y = nd.wp[1] + P[1]; }
                // M = A x Rz(rot) x size, chỉ hai hàng đầu (màn x, y)
                var cs = Math.cos(p.rot * D2R) * size, sn = Math.sin(p.rot * D2R) * size;
                var m00 = A[0] * cs + A[1] * sn, m01 = A[1] * cs - A[0] * sn, m02 = A[2] * size;
                var m10 = A[3] * cs + A[4] * sn, m11 = A[4] * cs - A[3] * sn, m12 = A[5] * size;
                for (var j = 0; j < nv; j++) {
                    var vx = mvv[3 * j], vy = mvv[3 * j + 1], vz = mvv[3 * j + 2];
                    buf[o] = X + m00 * vx + m01 * vy + m02 * vz;
                    buf[o + 1] = Y + m10 * vx + m11 * vy + m12 * vz;
                    buf[o + 2] = cr; buf[o + 3] = cg; buf[o + 4] = cb; buf[o + 5] = ca;
                    buf[o + 6] = uv[2 * j]; buf[o + 7] = 1 - uv[2 * j + 1];
                    o += MSTRIDE;
                }
            }
            mv.n = n;
            if (mv.pr && n) {
                // sprite mồi phải nằm trong màn (renderer cắt sprite ngoài màn khỏi lô vẽ là mất mồi): đặt ở gốc emitter
                if (mv._px !== nd.wp[0] || mv._py !== nd.wp[1]) { mv._px = nd.wp[0]; mv._py = nd.wp[1]; mv.pr.setPosition(nd.wp[0], nd.wp[1]); }
            }
        },
        /**
         * Bộ sprite một hạt (ẩn): sprite chính trong hộp emitter + bản sao lớp _TintColor (cộng sáng) là CON của nó, neo
         * (0, 0) ở gốc khung, tỉ lệ 1: trùng khít sprite chính, đi theo vị trí / tỉ lệ / xoay / ẩn hiện của nó, vẽ ngay
         * sau nó (z con 1..) — mỗi khung bản sao chỉ còn màu + độ trong. x..o: giá trị đã đặt (khỏi gọi JSB lặp lại).
         */
        _mk: function (name, vis) {
            var L = this.lay, m = MHArt.sprite(name);
            var s = { m: m, tw: [], fr: name, ax: -1, x: NaN, y: NaN, sx: NaN, sy: NaN, r: NaN, col: -1, o: [] };
            setBlend(m, L[0].b);
            if (!vis) m.setVisible(false);
            this.box.addChild(m, 0);
            for (var j = 1; j < L.length; j++) {
                var t = MHArt.sprite(name);
                setBlend(t, L[j].b);
                if (t.setAnchorPoint) { t.setAnchorPoint(0, 0); t.setPosition(0, 0); t.setScale(1); }
                m.addChild(t, j);
                s.tw.push(t);
            }
            return s;
        },
        _sprite: function (p, name) {
            var s = this.free.pop();
            if (s) s.m.setVisible(true);
            else s = this._mk(name, true);
            this.zc++;
            s.m.setLocalZOrder(this.zc);
            p.sp = s;
            return s;
        },
        _release: function (p) {
            var s = p.sp;
            if (!s) return;
            s.m.setVisible(false);
            this.free.push(s);
            p.sp = null;
        },
        _draw: function (p, f) {
            if (this.mesh) return;
            var e = this.e, r = this.r, nd = this.nd, P = this._P, V = this._V, c = this._c;
            var size = p.size * (e.sizeOL ? mm(e.sizeOL, f, p.rs) : 1);
            if (r.mx < 5 && size > r.mx * view()) size = r.mx * view();
            var name = this.cellName(p, f), s = p.sp || this._sprite(p, name);
            if (s.fr !== name) {
                var fr = frame(name), L0 = this.lay;
                if (fr) {
                    // Sprite::setTexture (ô sheet nằm trang atlas khác) gọi updateBlendFunc -> về trộn alpha: đặt lại blend
                    s.m.setSpriteFrame(fr);
                    setBlend(s.m, L0[0].b);
                    for (var j0 = 0; j0 < s.tw.length; j0++) { s.tw[j0].setSpriteFrame(fr); setBlend(s.tw[j0], L0[j0 + 1].b); }
                }
                s.fr = name;
            }
            var X, Y;
            if (this.ws) { X = p.x; Y = p.y; }
            else { P[0] = p.x; P[1] = p.y; P[2] = p.z; app(nd.wm, P, P); X = nd.wp[0] + P[0]; Y = nd.wp[1] + P[1]; }
            var z = fsize(name), cw = z.w, ch = z.h, sx, sy, rot, ax = 0.5;
            if (r.m === 's') {
                V[0] = p.vx + p.ax; V[1] = p.vy + p.ay; V[2] = p.vz + p.az;
                if (!this.ws) app(nd.wm, V, V);
                var vxy = Math.sqrt(V[0] * V[0] + V[1] * V[1]), v3 = Math.sqrt(vxy * vxy + V[2] * V[2]);
                if (v3 < 1e-6) { sx = 0; sy = 0; rot = 0; }
                else {
                    var L = (Math.abs(r.ls) * size + (r.vs || 0) * v3) * vxy / v3;
                    var ang = Math.atan2(V[1], V[0]) / D2R + (r.ls > 0 ? 180 : 0);
                    sx = L / cw; sy = size / ch; rot = -ang; ax = 0;
                }
            } else {
                sx = size / cw; sy = size / ch; rot = -p.rot;
            }
            var a = grad1(e, f, p, c);
            var R = Math.round(Math.min(1, c[0]) * 255), G = Math.round(Math.min(1, c[1]) * 255), B = Math.round(Math.min(1, c[2]) * 255);
            var m = s.m, tw = s.tw, L2 = this.lay, j;
            // chỉ gọi JSB khi giá trị đổi (hạt không xoay / không đổi cỡ / alpha đứng: bỏ hẳn lệnh của khung đó)
            if (s.ax !== ax) { m.setAnchorPoint(ax, 0.5); s.ax = ax; }
            if (s.x !== X || s.y !== Y) { m.setPosition(X, Y); s.x = X; s.y = Y; }
            if (s.sx !== sx || s.sy !== sy) { m.setScale(sx, sy); s.sx = sx; s.sy = sy; }
            if (s.r !== rot) { m.setRotation(rot); s.r = rot; }
            var col = R * 65536 + G * 256 + B;
            if (s.col !== col) {
                var cv = col3(R, G, B);
                m.setColor(cv);
                for (j = 0; j < tw.length; j++) tw[j].setColor(cv);
                s.col = col;
            }
            for (j = 0; j < L2.length; j++) {
                var op = Math.max(0, Math.min(255, Math.round(a * L2[j].f * 255)));
                if (s.o[j] !== op) { (j ? tw[j - 1] : m).setOpacity(op); s.o[j] = op; }
            }
        },
        alive: function () { return this.on || this.ps.length > 0 || this.insts.length > 0; },
        /** Gỡ mọi hạt (sprite về free, bản ghi về pf), thôi phát: cất vỏ vào bể. */
        clear: function () {
            var i;
            for (i = 0; i < this.ps.length; i++) { this._release(this.ps[i]); this.pf.push(this.ps[i]); }
            this.ps.length = 0;
            for (i = 0; i < this.insts.length; i++) this.ifree.push(this.insts[i]);
            this.insts.length = 0;
            this.on = false;
            if (this.mv) this.mv.n = 0;
        }
    };
    /** Màu hạt = màu đầu x Color over Lifetime (một hay hai gradient); ghi rgb vào c, trả alpha. */
    var _g2 = [0, 0, 0], _gx = [0, 0, 0], _gy = [0, 0, 0];
    function grad1(e, f, p, c) {
        var a = p.col[3];
        c[0] = p.col[0]; c[1] = p.col[1]; c[2] = p.col[2];
        if (e.colOL) {
            a *= grad(e.colOL, f, _g2);
            c[0] *= _g2[0]; c[1] *= _g2[1]; c[2] *= _g2[2];
        } else if (e.colOL2) {
            var x = _gx, y = _gy, ax = grad(e.colOL2[0], f, x), ay = grad(e.colOL2[1], f, y), w = p.rc;
            a *= ax + (ay - ax) * w;
            c[0] *= x[0] + (y[0] - x[0]) * w; c[1] *= x[1] + (y[1] - x[1]) * w; c[2] *= x[2] + (y[2] - x[2]) * w;
        }
        return a;
    }

    // ------------------------------------------------------------------ trail
    function Trail(fx, nd, d, z) {
        this.fx = fx;
        this.nd = nd;
        this.d = d;
        this.box = new cc.Node();
        fx.c.addChild(this.box, z);
        this.pts = [];
        this.segs = [];
        this.name = 'fx/' + d.tex;
        var fr = frame(this.name);
        this.rect = fr ? fr.getRect() : null;
        this.lay = layers({ sh: d.sh, k: d.k });
        this.uvOff = 0;
        this._c = [1, 1, 1];
        var js = nd.def.js || [];
        for (var i = 0; i < js.length; i++) {
            if (js[i][0] === 'SM_trailFade') this.fade = js[i][1];
            if (js[i][0] === 'SM_UVScroller') this.scroll = js[i][1];
        }
    }
    Trail.prototype = {
        step: function (dt, now) {
            var d = this.d, x = this.nd.wp[0], y = this.nd.wp[1], pts = this.pts, fp = this._fp || (this._fp = []);
            var h = pts[0];
            if (!h || (x - h.x) * (x - h.x) + (y - h.y) * (y - h.y) >= d.minvd * d.minvd) {
                var q = fp.pop() || {};
                q.x = x; q.y = y; q.t = now;
                pts.unshift(q);
            }
            while (pts.length && now - pts[pts.length - 1].t > d.time) fp.push(pts.pop());
            if (this.scroll) this.uvOff += (this.scroll.scrollSpeedX || this.scroll.speedX || 0) * dt;
            this._draw(x, y, now);
        },
        /** Cất vỏ: bỏ điểm vệt, ẩn mọi đoạn (lượt sau vẽ lại từ đầu). */
        clear: function () {
            var fp = this._fp || (this._fp = []);
            while (this.pts.length) fp.push(this.pts.pop());
            this.uvOff = 0;
            for (var j = 0; j < this.segs.length; j++) for (var i = 0; i < this.segs[j].length; i++) this.segs[j][i].setVisible(false);
        },
        _alpha: function (now) {
            var fd = this.fade;
            if (!fd) return 1;
            var t = now, a = fd.fadeInTime > 0 ? Math.min(1, t / fd.fadeInTime) : 1, t2 = t - fd.fadeInTime - fd.stayTime;
            if (t2 > 0) a *= Math.max(0, 1 - t2 / (fd.fadeOutTime || 1));
            return a;
        },
        _draw: function (x, y, now) {
            var pts = this.pts, d = this.d, i, j;
            // đường gấp khúc + độ dài cộng dồn: mảng nháp dùng lại (vệt chạy mỗi khung)
            var v = this._v || (this._v = []), hd = this._hd || (this._hd = { x: 0, y: 0 }), cum = this._cum || (this._cum = []);
            var p0 = this._p0 || (this._p0 = { x: 0, y: 0 }), p1 = this._p1 || (this._p1 = { x: 0, y: 0 });
            hd.x = x; hd.y = y;
            v.length = 0; v.push(hd);
            for (i = 0; i < pts.length; i++) if (i > 0 || pts[i].x !== x || pts[i].y !== y) v.push(pts[i]);
            cum.length = 0; cum.push(0);
            for (i = 1; i < v.length; i++) cum.push(cum[i - 1] + Math.sqrt((v[i].x - v[i - 1].x) * (v[i].x - v[i - 1].x) + (v[i].y - v[i - 1].y) * (v[i].y - v[i - 1].y)));
            var S = cum[cum.length - 1], n = S > 1 && this.rect ? Math.max(1, Math.min(TRAIL_SEG, Math.ceil(S / 20))) : 0;
            var A = this._alpha(now), R = this.rect, c = this._c;
            for (j = 0; j < Math.max(n, this.segs.length); j++) {
                var sg = this.segs[j];
                if (j >= n) { if (sg) for (i = 0; i < sg.length; i++) sg[i].setVisible(false); continue; }
                if (!sg) {
                    sg = [];
                    for (i = 0; i < this.lay.length; i++) {
                        var sp = MHArt.sprite(this.name);
                        setBlend(sp, this.lay[i].b);
                        sp.setAnchorPoint(0, 0.5);
                        this.box.addChild(sp, j * 4 + i);
                        sg.push(sp);
                    }
                    this.segs[j] = sg;
                }
                var s0 = S * j / n, s1 = S * (j + 1) / n;
                at(v, cum, s0, p0); at(v, cum, s1, p1);
                var dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.sqrt(dx * dx + dy * dy), um = (j + 0.5) / n;
                var u0 = j / n + this.uvOff, uw = 1 / n;
                u0 -= Math.floor(u0);
                if (u0 + uw > 1) uw = 1 - u0;
                var rw = Math.max(1, R.width * uw), wd = curve(d.wk, um);
                var a = grad(d.g, um, c) * A;
                var cr = Math.round(Math.min(1, c[0]) * 255), cg = Math.round(Math.min(1, c[1]) * 255), cb = Math.round(Math.min(1, c[2]) * 255);
                for (i = 0; i < sg.length; i++) {
                    var q = sg[i];
                    q.setVisible(len > 0.01);
                    q.setTextureRect(rect4(R.x + R.width * u0, R.y, rw, R.height));
                    q.setPosition(p0.x, p0.y);
                    q.setRotation(-Math.atan2(dy, dx) / D2R);
                    q.setScale(len / rw, wd / R.height);
                    q.setColor(col3(cr, cg, cb));
                    q.setOpacity(Math.max(0, Math.min(255, Math.round(a * this.lay[i].f * 255))));
                }
            }
        },
        alive: function (now) { return this.pts.length > 1; }
    };
    /** Điểm trên đường gấp khúc v ở độ dài s -> o. */
    function at(v, cum, s, o) {
        for (var i = 1; i < v.length; i++) {
            if (cum[i] >= s) {
                var d = cum[i] - cum[i - 1], u = d > 0 ? (s - cum[i - 1]) / d : 0;
                o.x = v[i - 1].x + (v[i].x - v[i - 1].x) * u; o.y = v[i - 1].y + (v[i].y - v[i - 1].y) * u;
                return o;
            }
        }
        o.x = v[v.length - 1].x; o.y = v[v.length - 1].y;
        return o;
    }

    // ------------------------------------------------------------------ nút tk2dSprite trong prefab
    /** Sprite MHArt đặt theo ma trận thế giới đủ tỉ lệ của nút (cột 0 / 1 = ảnh trục x / y của sprite). */
    function SpriteNode(fx, nd, z, cont) {
        var sp = nd.def.sp;
        this.fx = fx; this.nd = nd; this.on = true;
        this.s = MHArt.sprite(sp.n, sp.ss);
        this.bx = this.s.getScaleX(); this.by = this.s.getScaleY();
        if (sp.col) {
            this.s.setColor(cc.color(Math.round(sp.col[0] * 255), Math.round(sp.col[1] * 255), Math.round(sp.col[2] * 255)));
            this.s.setOpacity(Math.round(sp.col[3] * 255));
        }
        if (sp.sh === 'tadd' && this.s.setBlendFunc) this.s.setBlendFunc(cc.ONE, cc.ONE);
        cont.addChild(this.s, z);
        this.update();
    }
    SpriteNode.prototype.update = function () {
        var m = this.nd.wf, ax = m[0], ay = m[3], bx = m[1], by = m[4];
        var lx = Math.sqrt(ax * ax + ay * ay), ly = Math.sqrt(bx * bx + by * by);
        if (ax * by - ay * bx < 0) ly = -ly;      // lật (định thức âm)
        this.s.setPosition(this.nd.wp[0], this.nd.wp[1]);
        this.s.setRotation(-Math.atan2(ay, ax) / D2R);
        this.s.setScale(this.bx * lx, this.by * ly);
    };

    // ------------------------------------------------------------------ bể vỏ hiệu ứng (ObjectPool gốc)
    /**
     * ObjectPool gốc: hiệu ứng là GameObject dùng lại (Spawn bật lại bản đã Recycle = SetActive false; CreatePool(prefab, n)
     * lúc OnStartGame dựng sẵn), hạt Shuriken không phải object nên chạy lại không tốn gì. Ở đây mỗi hạt là sprite cocos —
     * tạo native + proxy JS là phần đắt nhất (thiên thạch tới ~160 sprite một khung, ~2500 cả lượt, rồi gỡ sạch) — nên
     * dùng lại VỎ: node c, hộp emitter + bộ sprite đã tạo (ẩn trong free), vệt, nút sprite, lưới. Bể gắn vào node cha
     * (host): stop() trên cha có bể = cất vỏ (gỡ lịch, xoá hạt, ẩn c — vẫn là con của cha), play cùng prefab + cùng bộ
     * phần dựng (khoá: nền đục che emitter nào) nhận vỏ đó. Cha không có bể (hình quái, nút, Mining, test) thì như cũ.
     * Vỏ là con của cha: rời trận (gỡ lớp trận) là đi theo; bể + hàng chờ nằm trên chính node cha, module chỉ nhớ con số.
     * Đối tượng Effect mỗi lượt play là MỚI (vỏ chuyển chủ): tham chiếu cũ (keep / objs / sta của MHSkillFx) gọi stop /
     * setPos lên Effect đã chết là vô hại, không đụng lượt khác đang chạy trên cùng vỏ. fx.sprite(tên) đưa sprite ra ngoài
     * -> hiệu ứng đó không cất (bên ngoài còn giữ sprite).
     */
    var POOL_CAP = 12;          // vỏ cất tối đa mỗi khoá trong một cha (đỉnh số bản cùng lúc thường < 10)
    var WARM_BUDGET = 48;       // sprite dựng sẵn mỗi khung (~2 ms trên máy tầm trung)
    var _plans = {};            // tên -> {list: phần dựng theo thứ tự vẽ}
    var _peak = {};             // tên -> {chỉ số nút emitter: số bộ sprite nhiều nhất đã thấy trong phiên}
    /**
     * Số bộ sprite dựng sẵn cho lượt ĐẦU trong phiên (chưa có _peak): đỉnh từng emitter qua 12 lượt mô phỏng (12/10,
     * theo tên nút — tên trùng thì áp cho mọi nút cùng tên; item: emitter < 20 bộ thì để tự tạo). Thiên thạch ~4180
     * sprite (mỗi lượt thật dùng 2750-3400, đỉnh từng emitter rơi vào lượt khác nhau; lượt đầu sau dựng sẵn không tạo
     * thêm sprite nào), bão tuyết ~1560, lốc ~340 — chỉ dựng cho item đang có. Lệch dữ liệu thì chỉ dựng sẵn ít / nhiều
     * hơn, không sai hình.
     */
    var HINT = {
        meteorEffectWrapper: { 'meteorEffect': 25, 'CFXM3 Birth Fire Trail': 820, 'CFXM3 Death Sparkles': 980,
                               'CFXM3 Death Fire': 670, '2D_AirExplode_03 (3) (S=1.80)': 70, '2D_AirExplode_03 (S=1.50)': 76,
                               '2D_AirExplode_03 (1) (S=1.50)': 77, '2D_AirExplode_03 (2) (S=1.50)': 70,
                               '2D_AirExplode_03 (3) (S=1.50)': 77, '2D_AirExplode_03 (3) (S=1.50) (1)': 70,
                               '2D_AirExplode_03 (3) (S=1.50) (2)': 87,
                               // 7 cặp nút cùng tên (mỗi vụ nổ một cặp, đợt 12-30 / 1-30 hạt): số theo tên áp cho cả 7 nút
                               'Ray': 30, 'Glow': 30 },
        stormEffectWrapper: { 'Fog': 70, '2D_RainStorm_01_Loop': 101 },
        snowStormEffect: { 'snowStormEffect': 644, 'Fog': 136 },
        // behit thường (mỗi quái một cái, thiên thạch / bão tuyết trúng cả đàn cùng khung), gem: số bộ cố định mỗi lượt
        fireBehitEffect2: { 'Hit': 2, 'Star': 10, 'fireBehitEffect2': 3 },
        normalBehitEffect3: { 'normalBehitEffect3': 1, 'Ray': 10 },
        iceBreak: { 'iceBreak': 30 },
        explosionstart: { 'explosionstart': 1 },
        SkillBtnRecoverEffect: { 'SkillBtnRecoverEffect': 2, 'CFXM3 Stars': 30 }
    };
    /**
     * Trần sprite nằm chờ trong bể của MỘT cha (~1,5 KB native + proxy mỗi sprite: 9000 ~ 13 MB, chỉ trong trận): vỏ cất
     * vượt trần thì gỡ hẳn như trước. Đủ cho cả 3 item + behit dựng sẵn (~6500) + đạn thường.
     */
    var HOST_BUDGET = 9000;
    function alive(n) { return !!n && (typeof cc === 'undefined' || !cc.sys || !cc.sys.isObjectValid || cc.sys.isObjectValid(n)); }
    /** Bể của cha: p = khoá -> [vỏ], q = hàng chờ dựng sprite sẵn, tk = lịch của hàng chờ, n = số sprite đang nằm chờ. */
    function hostOf(node) { return node._mhfx || (node._mhfx = { p: {}, q: [], tk: null, n: 0 }); }
    /** Số sprite đã tạo của vỏ (hạt + đoạn vệt). */
    function shellSprites(fx) {
        var n = 0, i;
        for (i = 0; i < fx.ems.length; i++) n += fx.ems[i].free.length * fx.ems[i].lay.length;
        for (i = 0; i < fx.trs.length; i++) n += fx.trs[i].segs.length * fx.trs[i].lay.length;
        return n;
    }
    function culled(it, o) { return o.bg !== undefined && (o.zw || 0) + it.k > o.bg + 1e-6; }
    function keyOf(name, plan, o) {
        var s = name + ':';
        for (var i = 0; i < plan.list.length; i++) s += culled(plan.list[i], o) ? '0' : '1';
        return s;
    }
    function take(pl, key) {
        var list = pl.p[key];
        while (list && list.length) {
            var sh = list.pop();
            sh.parked = false;
            pl.n -= sh.ns || 0;
            if (alive(sh.c)) return sh;
        }
        return null;
    }
    function resetNode(nd) {
        var q;
        if (nd.sr) for (q = 0; q < 9; q++) nd.sr[q] = I3[q];
        if (nd.mv) for (q = 0; q < 3; q++) { nd.mv.at[q] = 0; nd.mv.to[q] = 0; nd.mv.v[q] = 0; }
    }
    /** Ghi số bộ sprite từng emitter đã cần (vào trận sau dựng sẵn đủ chừng đó). */
    function learn(fx) {
        var pk = _peak[fx.name] || (_peak[fx.name] = {});
        for (var i = 0; i < fx.ems.length; i++) {
            var em = fx.ems[i], n = em.free.length;
            if (!(pk[em.ni] >= n)) pk[em.ni] = n;
        }
    }
    /** Recycle: cất vỏ của fx vào bể của cha (quá POOL_CAP / HOST_BUDGET thì gỡ hẳn); fx mất vỏ. */
    function park(fx) {
        var pl = fx.pool, list = pl.p[fx.key] || (pl.p[fx.key] = []), c = fx.c, i;
        c.unscheduleAllCallbacks();
        for (i = 0; i < fx.ems.length; i++) fx.ems[i].clear();
        learn(fx);
        var ns = shellSprites(fx);
        if (list.length >= POOL_CAP || pl.n + ns > HOST_BUDGET) c.removeFromParent(true);
        else {
            for (i = 0; i < fx.trs.length; i++) fx.trs[i].clear();
            for (i = 0; i < fx.sms.length; i++) fx.sms[i].mv.n = 0;
            c.setVisible(false);
            var sh = fx.sh || {};
            sh.name = fx.name; sh.c = c; sh.nodes = fx.nodes; sh.ems = fx.ems; sh.trs = fx.trs; sh.spr = fx.spr;
            sh.sms = fx.sms; sh.life = fx.life; sh.parked = true; sh.ns = ns;
            pl.n += ns;
            list.push(sh);
        }
        fx.c = null; fx.sh = null; fx.nodes = []; fx.ems = []; fx.trs = []; fx.spr = []; fx.sms = [];
    }
    /** Hàng chờ dựng sprite sẵn cho vỏ sh (theo _peak / HINT), chạy dần theo lịch của cha. */
    function warm(host, sh) {
        var pl = hostOf(host), pk = _peak[sh.name] || {}, hn = HINT[sh.name] || {};
        for (var i = 0; i < sh.ems.length; i++) {
            var em = sh.ems[i];
            if (em.mesh) continue;
            var n = Math.max(pk[em.ni] || 0, hn[em.nd.def.n] || 0) - em.free.length;
            if (n > 0) pl.q.push({ sh: sh, em: em, n: n });
        }
        if (pl.q.length && !pl.tk) {
            pl.tk = function () { warmStep(host, pl); };
            host.schedule(pl.tk, 0);
        }
    }
    function warmStep(host, pl) {
        var b = WARM_BUDGET;
        while (b > 0 && pl.q.length) {
            var w = pl.q[0], k = w.em.lay.length;
            // vỏ đã được lấy ra chạy (lượt đó tự tạo phần thiếu như trước) / bể đã đầy: thôi
            if (!w.sh.parked || pl.n + k > HOST_BUDGET) { pl.q.shift(); continue; }
            var nm = w.em.name0();
            for (; b > 0 && w.n > 0 && pl.n + k <= HOST_BUDGET; w.n--, b -= k) {
                w.em.free.push(w.em._mk(nm, false));
                pl.n += k; w.sh.ns += k;
            }
            if (w.n <= 0 || pl.n + k > HOST_BUDGET) pl.q.shift();
        }
        if (!pl.q.length && pl.tk) { host.unschedule(pl.tk); pl.tk = null; }
    }
    /**
     * CreatePool(prefab, n) gốc: dựng sẵn cho đủ n vỏ ẩn của prefab `name` trong host (o như play: z, zw, bg), không
     * tiếng, không chạy; bộ sprite từng emitter tạo dần (WARM_BUDGET mỗi khung). Trả số vỏ dựng thêm.
     */
    function prewarm(host, name, o, n) {
        if (!host || typeof MHFxData === 'undefined' || !MHFxData[name]) return 0;
        var pl = hostOf(host), list, i;
        o = o || {};
        n = Math.min(n || 1, POOL_CAP);
        for (i = 0; i < n; i++) {
            list = _plans[name] ? pl.p[keyOf(name, _plans[name], o)] : null;
            if (list && list.length >= n) break;
            var fx = new Effect(name, host, 0, 0, o, true);
            if (!fx.pool || !fx.c) break;
            fx.dead = true;
            park(fx);
        }
        list = pl.p[keyOf(name, _plans[name], o)] || [];
        for (i = 0; i < list.length; i++) if (!list[i].warm) { list[i].warm = true; warm(host, list[i]); }
        return list.length;
    }

    // ------------------------------------------------------------------ hiệu ứng (một prefab)
    /** silent = dựng vỏ sẵn (prewarm): không tiếng, không lịch, không bể (dựng mới). */
    function Effect(name, parent, x, y, o, silent) {
        o = o || {};
        var def = MHFxData[name];
        this.name = name;
        this.c = null;
        this.cu = null;
        this.x = x; this.y = y; this.vx = 0; this.vy = 0;
        this.ang = o.up ? Math.atan2(o.up[1], o.up[0]) - Math.PI / 2 : (o.rot || 0) * D2R;
        this.sx = o.sx === undefined ? 1 : o.sx;
        this.sy = o.sy === undefined ? 1 : o.sy;
        this.spr = [];
        this.t = 0;
        this.tw = null;
        this.dead = false;
        this.life = 0;
        this.nodes = [];
        this.ems = [];
        this.trs = [];
        this.sms = [];
        this.silent = !!silent;
        this.pool = null;          // bể của cha (cha đã host)
        this.key = null;
        this.sh = null;            // vỏ đang dùng (lấy từ bể)
        this.noPool = false;
        if (!def) { cc.log('MHParticle: thieu ' + name); this.dead = true; return; }
        var pl = parent && parent._mhfx && !o.under ? parent._mhfx : null, sh = null;
        if (pl && _plans[name]) {
            this.key = keyOf(name, _plans[name], o);
            if (!this.silent) sh = take(pl, this.key);
        }
        if (sh) this._adopt(sh, parent, o);
        else this._build(def, parent, o);
        if (pl) { this.pool = pl; if (!this.key) this.key = keyOf(name, _plans[name], o); }
        if (!this.silent) {
            var self = this;
            this.c.schedule(function (dt) { self._tick(dt); }, 0);
        }
    }
    Effect.prototype = {
        /** Dựng mới mọi phần của prefab vào parent. */
        _build: function (def, parent, o) {
            var i;
            this.c = new cc.Node();
            parent.addChild(this.c, o.z || 0);
            if (o.under) { this.cu = new cc.Node(); o.under.addChild(this.cu, o.z || 0); }
            for (i = 0; i < def.length; i++) {
                var d = def[i], nd = { def: d, par: d.par, lp: d.p || [0, 0, 0], lm: d.m || I3, wm: I3.slice(), wp: [0, 0, 0],
                                       wf: I3.slice(), ls: d.s || null, sr: null, mv: null };
                var js = d.js || [];
                for (var k = 0; k < js.length; k++) {
                    var nm = js[k][0], f = js[k][1];
                    if (nm === 'SM_rotateThis') { nd.rs = f; nd.sr = I3.slice(); }
                    else if (nm === 'SM_randoMMoveInBox') nd.mv = { f: f, at: [0, 0, 0], to: [0, 0, 0], v: [0, 0, 0] };
                    else if (nm === 'CFX_AutoTimingDestructShuriken' && f.delay > 0) this.life = f.delay;
                }
                this.nodes.push(nd);
            }
            this._sound();
            this._xform(0);
            var plan = _plans[this.name] || (_plans[this.name] = { list: this._order() });
            var list = plan.list, byNode = {};
            for (i = 0; i < list.length; i++) {
                var it = this.nodes[list[i].i];
                // nền đục phủ cả màn (o.bg = z thế giới của nền): emitter xếp xa hơn nền thì Unity vẽ nó TRƯỚC nền rồi nền phủ kín
                // -> không dựng (Smoke_A fudge 10 của windBehit, smoke fudge 50 của fireExplosionBehit: video gốc không có khói)
                if (culled(list[i], o)) continue;
                var low = this.cu && (o.zw || 0) + list[i].k >= o.split - 1e-6;
                if (list[i].sp) { this.spr.push(new SpriteNode(this, it, i, low ? this.cu : this.c)); continue; }
                if (list[i].e) {
                    var em = new Emitter(this, it, it.def.e, i, low ? this.cu : null, it.def.e.subOf !== undefined);
                    em.ni = list[i].i;
                    this.ems.push(em);
                    byNode[list[i].i] = em;
                } else for (var q = 0; q < it.def.tr.length; q++) this.trs.push(new Trail(this, it, it.def.tr[q], i));
            }
            // gắn emitter con: [type, nút] — 0 Birth, 2 Death
            for (i = 0; i < this.ems.length; i++) {
                var sb = this.ems[i].e.sub;
                if (!sb) continue;
                for (var j = 0; j < sb.length; j++) {
                    var se = byNode[sb[j][1]];
                    if (!se) continue;
                    var key = sb[j][0] === 0 ? 'birth' : 'death';
                    (this.ems[i][key] || (this.ems[i][key] = [])).push(se);
                }
            }
            for (i = 0; i < this.nodes.length; i++) if (this.nodes[i].def.sm) this.sms.push(new StaticMesh(this, this.nodes[i].def.sm));
            for (i = 0; i < this.ems.length; i++) this.ems[i].reset(!this.silent);
        },
        /**
         * Thứ tự vẽ: xa camera (z + sortingFudge lớn) vẽ trước; bằng nhau theo thứ tự cây. Emitter con: hạt nằm quanh hạt
         * cha nên xếp theo z nút cha (transform riêng của nó bị bỏ qua). z thế giới không phụ thuộc chỗ đặt / xoay quanh Z /
         * tỉ lệ (x, y) của gốc nên tính một lần mỗi prefab.
         */
        _order: function () {
            var list = [];
            for (var i = 0; i < this.nodes.length; i++) {
                var n2 = this.nodes[i], ed = n2.def.e;
                if (ed) list.push({ k: (ed.subOf !== undefined ? this.nodes[ed.subOf].wp[2] : n2.wp[2]) / 100 + (ed.r.fudge || 0), i: i, e: true });
                if (n2.def.tr) list.push({ k: n2.wp[2] / 100, i: i, e: false });
                if (n2.def.sp) list.push({ k: n2.wp[2] / 100, i: i, e: false, sp: true });
            }
            list.sort(function (a, b) { return b.k - a.k || a.i - b.i; });
            return list;
        },
        /** Spawn bản đã Recycle: nhận vỏ sh (cùng cha), đặt lại trạng thái như dựng mới. */
        _adopt: function (sh, parent, o) {
            var i;
            this.sh = sh;
            this.c = sh.c; this.nodes = sh.nodes; this.ems = sh.ems; this.trs = sh.trs; this.spr = sh.spr; this.sms = sh.sms;
            this.life = sh.life;
            for (i = 0; i < this.nodes.length; i++) resetNode(this.nodes[i]);
            for (i = 0; i < this.ems.length; i++) this.ems[i].fx = this;
            for (i = 0; i < this.trs.length; i++) this.trs[i].fx = this;
            for (i = 0; i < this.spr.length; i++) this.spr[i].fx = this;
            for (i = 0; i < this.sms.length; i++) this.sms[i].fx = this;
            this._sound();
            this._xform(0);
            for (i = 0; i < this.spr.length; i++) { this.spr[i].on = true; this.spr[i].update(); }
            for (i = 0; i < this.ems.length; i++) this.ems[i].reset(true);
            // reorderChild (không phải setLocalZOrder): như addChild, vỏ thành con MỚI NHẤT trong cùng z
            parent.reorderChild(this.c, o.z || 0);
            this.c.setVisible(true);
        },
        /** AudioSource của prefab phát lúc bật (mỗi lượt Spawn). */
        _sound: function () {
            if (this.silent || typeof MHSound === 'undefined') return;
            for (var i = 0; i < this.nodes.length; i++) {
                var d = this.nodes[i].def;
                if (d.snd) MHSound.play(d.snd[0], true, d.snd[1]);
            }
        },
        /** Biến đổi thế giới từng node (cha trước con): gốc = (x, y) + xoay quanh Z. */
        _xform: function (dt) {
            var rm = this._rm || (this._rm = []), rp = this._rp || (this._rp = [0, 0, 0]), v = this._xv || (this._xv = [0, 0, 0]);
            var rf = this._rf || (this._rf = []), lf = this._lf || (this._lf = []);
            rotZ(this.ang, rm);
            scl3(rm, this.sx, this.sy, 1, rf);
            rp[0] = this.x; rp[1] = this.y;
            for (var i = 0; i < this.nodes.length; i++) {
                var nd = this.nodes[i], pm, pp, pf;
                if (nd.par < 0) { pm = rm; pp = rp; pf = rf; }
                else { var pa = this.nodes[nd.par]; pm = pa.wm; pp = pa.wp; pf = pa.wf; }
                var lm = nd.lm, lp = nd.lp;
                if (nd.sr) {
                    var rs = nd.rs, T = this._T || (this._T = []);
                    mul3(nd.sr, euler(rs.rotationSpeedX * dt, rs.rotationSpeedY * dt, rs.rotationSpeedZ * dt, this._E || (this._E = [])), T);
                    for (var q = 0; q < 9; q++) nd.sr[q] = T[q];
                    lm = mul3(lm, nd.sr, nd._lr || (nd._lr = []));
                }
                if (nd.mv) {
                    this._move(nd.mv, dt);
                    var ml = nd._ml || (nd._ml = [0, 0, 0]);
                    ml[0] = lp[0] + nd.mv.at[0]; ml[1] = lp[1] + nd.mv.at[1]; ml[2] = lp[2] + nd.mv.at[2];
                    lp = ml;
                }
                nd.wm = mul3(pm, lm, nd.wm);
                // ma trận đủ tỉ lệ (Transform Unity): vị trí con + sprite; emitter vẫn theo nd.wm (không tỉ lệ)
                mul3(pf, lm, lf);
                if (nd.ls) scl3(lf, nd.ls[0], nd.ls[1], nd.ls[2], nd.wf);
                else for (var q3 = 0; q3 < 9; q3++) nd.wf[q3] = lf[q3];
                app(pf, lp, v);
                nd.wp[0] = pp[0] + v[0]; nd.wp[1] = pp[1] + v[1]; nd.wp[2] = pp[2] + v[2];
            }
        },
        /** SM_randoMMoveInBox: mỗi trục chạy tới đích ngẫu nhiên trong ±dim (m) với tốc độ speed x (1 ± lệch), tới thì đổi đích. */
        _move: function (mv, dt) {
            var f = mv.f;
            for (var a = 0; a < 3; a++) {
                if (!mv.v[a]) {
                    var dim = a === 0 ? f.xDim : (a === 1 ? f.yDim : f.zDim), spd = a === 0 ? f.xspeed : (a === 1 ? f.yspeed : f.zspeed);
                    mv.to[a] = rnd(-dim, dim) * 100; mv.v[a] = spd * 100 * (1 + rnd(-f.speedDeviation, f.speedDeviation));
                }
                var d = mv.to[a] - mv.at[a], st = mv.v[a] * dt;
                if (Math.abs(d) <= st) { mv.at[a] = mv.to[a]; mv.v[a] = 0; }
                else mv.at[a] += d > 0 ? st : -st;
            }
        },
        _tick: function (dt) {
            if (this.dead) return;
            dt = Math.min(dt, 1 / 3);          // Time.deltaTime gốc kẹp maximumDeltaTime 1/3 s
            this.t += dt;
            var ox = this.x, oy = this.y;
            if (this.tw) {
                var w = this.tw;
                w.t = Math.min(w.dur, w.t + dt);
                var u = w.dur > 0 ? w.t / w.dur : 1, k = 1 - (1 - u) * (1 - u);
                this.x = w.x0 + (w.x1 - w.x0) * k;
                this.y = w.y0 + (w.y1 - w.y0) * k;
                if (w.t >= w.dur) {
                    this.tw = null;
                    if (w.cb) w.cb();
                    if (this.dead) return;
                }
            }
            if (dt > 0) { this.vx = (this.x - ox) / dt; this.vy = (this.y - oy) / dt; }
            this._xform(dt);
            var alive = false, i;
            for (i = 0; i < this.sms.length; i++) this.sms[i].update();
            for (i = 0; i < this.spr.length; i++) { this.spr[i].update(); alive = alive || this.spr[i].on; }
            for (i = 0; i < this.ems.length; i++) { this.ems[i].step(dt, true); alive = alive || this.ems[i].alive(); }
            for (i = 0; i < this.trs.length; i++) { this.trs[i].step(dt, this.t); alive = alive || this.trs[i].alive(); }
            if (!alive || (this.life > 0 && this.t >= this.life)) this.stop();
        },
        setPos: function (x, y) { this.x = x; this.y = y; this.tw = null; },
        setRot: function (deg) { this.ang = deg * D2R; },
        setUp: function (ux, uy) { this.ang = Math.atan2(uy, ux) - Math.PI / 2; },
        setScale: function (sx, sy) { this.sx = sx; this.sy = sy === undefined ? sx : sy; },
        /** cc.Sprite của nút tk2dSprite tên nm (null nếu không có). Sprite ra ngoài thì lượt này không cất vỏ. */
        sprite: function (nm) {
            for (var i = 0; i < this.spr.length; i++) {
                if (this.spr[i].nd.def.n === nm) { this.noPool = true; return this.spr[i].s; }
            }
            return null;
        },
        /** DOMove gốc (ease mặc định OutQuad) cho gốc hiệu ứng. */
        moveTo: function (dur, x, y, cb) { this.tw = { t: 0, dur: dur, x0: this.x, y0: this.y, x1: x, y1: y, cb: cb || null }; },
        stop: function () {
            if (this.dead) return;
            this.dead = true;
            this.tw = null;
            if (this.pool && !this.noPool && alive(this.c)) { park(this); return; }
            // cleanup = true: gỡ luôn lịch schedule của node. Cha đã bị gỡ trước (vẻ gắn hình quái rời trận) thì native
            // đã nhả theo cha: gọi vào là "Invalid Native Object" (lỗi JS bỏ dở cả lượt sự kiện của khung)
            if (alive(this.c)) this.c.removeFromParent(true);
            if (alive(this.cu)) this.cu.removeFromParent(true);
        }
    };

    return {
        play: function (name, parent, x, y, o) { return new Effect(name, parent, x, y, o, false); },
        /** Bật bể vỏ cho node cha (lớp trận: thế giới / stage / tầng đội). */
        host: function (node) { if (node) hostOf(node); return node; },
        prewarm: prewarm,
        /** Biên dịch sẵn program hạt Mesh (lần đầu gặp lốc / xúc tu khỏi dừng giữa trận để link shader). */
        warmGL: function () { if (canGL()) { try { meshProgram(); } catch (e) { cc.log('MHParticle.warmGL: ' + e); } } },
        HINT: HINT,
        _peak: _peak, _plans: _plans, POOL_CAP: POOL_CAP, HOST_BUDGET: HOST_BUDGET,
        _curve: curve, _mm: mm, _grad: grad, _shape: shape, _layers: layers, _lost: lost
    };
})();
