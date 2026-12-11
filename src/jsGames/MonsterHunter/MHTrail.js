// FILE: src/jsGames/MonsterHunter/MHTrail.js
/**
 * MHTrail — vệt vẽ của bản gốc (CustomTrailManager = PigeonCoopToolkit SmoothTrail, kiểu lửa thêm SmokeTrail), màu theo
 * Line shop: 0 Water (blueTrail2), 1 Grass (greenTrail2), 2 Fire (redTrail). Số liệu prefab Resources/trail/* (bản trong
 * PlayScene / StartScene y hệt):
 *   SmoothTrail: điểm điều khiển (CP) mới khi quãng đi từ CP trước >= MinControlPointDistance (Water 0,2 m, còn lại
 *     0,1 m), tối đa 50 CP; CP cuối luôn bám ngón tay; giữa hai CP 4 điểm Bezier hữu tỉ (tay cầm = nửa khoảng cách theo
 *     hướng CP trước -> CP sau, crease 0,3), tuổi nội suy theo tuổi hai CP.
 *   SmokeTrail: thêm điểm mỗi 0,1 m đi được (không có điểm lúc bắt đầu), tối đa 50, mỗi điểm trôi Random.onUnitSphere
 *     x 0,5 m/s; texture lặp theo quãng từ đầu vệt (MaterialTileLength 1 m).
 *   Lưới (TrailRenderer_Base.GenerateMesh): mỗi điểm còn sống (tuổi <= Lifetime) cho hai đỉnh P ± cross x size(tuổi /
 *     Lifetime); cross = pháp tuyến PHẢI của hướng tới điểm kế (ForwardOverride (-1, 0, 0) xoay theo vật = nhìn vào màn):
 *     vệt đi sang phải thì dải sáng của swingFX (đáy ảnh, v = 0 Unity) nằm dưới — đo video gốc 08/10. u = chỉ số đỉnh /
 *     số điểm sống / 2 (MaterialTileLength 0: cả vệt một lần texture, hai đầu swingFX tự mờ).
 *   Màu Particles/Additive: 2 x màu đỉnh (ColorOverLife) x _TintColor x texture, kẹp [0, 1], Blend SrcAlpha One.
 *   Lifetime: trận giữ của prefab (vệt 4 s, khói 2 s; size về 0 ở 44-64 % đời nên còn thấy ~1,8-2,6 s);
 *     LineSectionScrollElement.SetTrail đặt 0,5 s cho cả hai (vệt xem trước ở tab Shop).
 *   ClearTrail (chạm xuống) xoá sạch; SetEmit(false) (nhấc tay) để vệt tự tàn.
 *
 * Mô phỏng + dựng đỉnh không đụng cc (tools/mh-tests.js chạy được, parent null). Vẽ bằng cc.GLNode + shader riêng.
 * Trước GLNode là sprite "mồi" 1 texel đen cùng texture, blend (ONE, ONE): renderer flush lô sprite trước CustomCommand
 * nên texture + blend được gắn QUA bộ đệm trạng thái GL của cocos — gọi gl.blendFunc / gl.bindTexture thô là lệch bộ
 * đệm, sprite vẽ sau sẽ sai blend. Texture res/MonsterHunter/trail/*.png (tools/mh_trail_tex.py): RGB không kênh alpha
 * để cocos khỏi nhân sẵn alpha, R = xám, G = alpha.
 *
 *   var t = MHTrail.create(parent, z, line, life)   life: null = theo prefab
 *   t.clear(); t.emit(true); t.move(x, y); t.update(dt); t.emit(false); t.setLine(k); t.destroy()
 */
var MHTrail = (function () {
    var PX = 100;                               // 1 m = 100 px
    var DIR = 'res/MonsterHunter/trail/';
    var BETWEEN = 4, CREASE = 0.3, MAX_CP = 50, MAX_PTS = (MAX_CP - 1) * (BETWEEN + 1) + 1;
    var STRIDE = 8;                             // x, y, r, g, b, a, u, v
    var MAX_FADE = 2;                           // chạm xuống là ClearTrail nên thực tế chỉ còn một vệt tàn
    // size: khoá AnimationCurve [time, value (m, nửa bề rộng), inSlope, outSlope]; col: màu đầu -> cuối đời;
    // alpha: đầu -> cuối; tint: _TintColor của vật liệu; tile: MaterialTileLength (m, 0 = kéo giãn cả vệt)
    var LINES = [
        [{ kind: 'smooth', tex: 'swingFX', min: 0.2, life: 4,
           size: [[-0.001987, 0.200845, 0, 0], [0.438904, 0, 0, 0]],
           col: [0.105882, 0.529412, 0.949020, 0, 0.254902, 1], alpha: [1, 0], tint: [1, 1, 1, 1], tile: 0 }],
        [{ kind: 'smooth', tex: 'swingSolidStreak', min: 0.1, life: 4,
           size: [[-0.011311, 0.316456, 0, 0], [0.498932, 0.001373, 0, 0]],
           col: [0.203922, 0.949020, 0.105882, 0.203922, 0.949020, 0.105882], alpha: [1, 0], tint: [1, 1, 1, 1], tile: 0 }],
        [{ kind: 'smoke', tex: 'SmokePlume', min: 0.1, max: 50, life: 2, rand: 0.5,
           size: [[0, 0.32, 0, 0], [0.122502, 0.465705, -0.987052, -0.987052], [1, 0, -0.266704, -0.266704]],
           col: [1, 0.435294, 0, 1, 0, 0], alpha: [1, 0], tint: [1, 0.889655, 0, 1], tile: 1 },
         { kind: 'smooth', tex: 'swingFX', min: 0.1, life: 4,
           size: [[0, 0.35, 0, 0], [0.638000, 0.004425, 0, 0]],
           col: [0.949020, 0.368627, 0.105882, 1, 0.807843, 0], alpha: [1, 1], tint: [1, 1, 1, 1], tile: 0 }]
    ];

    /** AnimationCurve.Evaluate: Hermite giữa hai khoá (slope x dt), ngoài khoảng kẹp (PreInfinity/PostInfinity = Clamp). */
    function curve(keys, t) {
        var n = keys.length;
        if (t <= keys[0][0]) return keys[0][1];
        if (t >= keys[n - 1][0]) return keys[n - 1][1];
        for (var i = 0; i < n - 1; i++) {
            var a = keys[i], b = keys[i + 1];
            if (t > b[0]) continue;
            var dt = b[0] - a[0], s = (t - a[0]) / dt, s2 = s * s, s3 = s2 * s;
            return (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * a[3] * dt + (3 * s2 - 2 * s3) * b[1] + (s3 - s2) * b[2] * dt;
        }
        return keys[n - 1][1];
    }
    /** SmoothTrail.GetPointAlongCurve (một trục): Bezier hữu tỉ trọng số (1 - crease, crease, crease, 1 - crease). */
    function bez(p0, h1, p1, h2, t) {
        var o = 1 - t, a = o * o * o * (1 - CREASE), b = 3 * o * o * t * CREASE, c = 3 * o * t * t * CREASE, d = t * t * t * (1 - CREASE);
        return (a * p0 + b * h1 + c * h2 + d * p1) / (a + b + c + d);
    }
    /** Vector3.normalized: độ dài < 1e-5 m thì về 0. Ghi vào _n. */
    var _n = [0, 0];
    function norm(x, y) {
        var l = Math.sqrt(x * x + y * y);
        if (l > 1e-3) { _n[0] = x / l; _n[1] = y / l; } else { _n[0] = 0; _n[1] = 0; }
    }

    // ------------------------------------------------------------------ một vệt (PCTrail)
    function Run(cap) {
        this.px = new Float64Array(cap); this.py = new Float64Array(cap); this.pa = new Float64Array(cap);
        this.pd = new Float64Array(cap); this.vx = new Float64Array(cap); this.vy = new Float64Array(cap);
        this.np = 0;
        this.cx = new Float64Array(MAX_CP); this.cy = new Float64Array(MAX_CP); this.ca = new Float64Array(MAX_CP);
        this.nc = 0;
    }

    /**
     * Một thành phần vệt (SmoothTrail hoặc SmokeTrail) + bộ đỉnh. emitting/x/y do Trail cấp mỗi khung.
     */
    function Part(cfg, life, rng) {
        this.cfg = cfg;
        this.life = life || cfg.life;
        this.rng = rng || Math.random;
        this.act = null;
        this.fade = [];
        this.lx = 0; this.ly = 0; this.dist = 0;
        this.cap = cfg.kind === 'smoke' ? cfg.max : MAX_PTS;
        this.buf = new Float32Array(this.cap * 2 * (1 + MAX_FADE) * STRIDE);     // vệt đang vẽ + các vệt đang tàn
        this.strips = [0, 0, 0, 0, 0, 0];
        this.ns = 0;
        this.nv = 0;
        this._pool = [];
    }
    Part.prototype = {
        _newRun: function () { return this._pool.pop() || new Run(this.cap); },
        /** ClearSystem(false): bỏ vệt đang vẽ và mọi vệt đang tàn. */
        clear: function () {
            if (this.act) this._pool.push(this.act);
            for (var i = 0; i < this.fade.length; i++) this._pool.push(this.fade[i]);
            this.act = null;
            this.fade.length = 0;
        },
        _addCP: function (r, x, y) {
            var i;
            if (r.nc === MAX_CP) {
                for (i = 1; i < MAX_CP; i++) { r.cx[i - 1] = r.cx[i]; r.cy[i - 1] = r.cy[i]; r.ca[i - 1] = r.ca[i]; }
                r.nc--;
            }
            r.cx[r.nc] = x; r.cy[r.nc] = y; r.ca[r.nc] = 0; r.nc++;
        },
        /** SmokeTrail AddPoint: quãng từ đầu = điểm trước (vị trí đã trôi) + khoảng cách; vận tốc Random.onUnitSphere. */
        _addSmoke: function (r, x, y) {
            var i, n = r.np;
            if (n === this.cap) {
                for (i = 1; i < n; i++) {
                    r.px[i - 1] = r.px[i]; r.py[i - 1] = r.py[i]; r.pa[i - 1] = r.pa[i];
                    r.pd[i - 1] = r.pd[i]; r.vx[i - 1] = r.vx[i]; r.vy[i - 1] = r.vy[i];
                }
                n = --r.np;
            }
            var d = 0;
            if (n) { var dx = x - r.px[n - 1], dy = y - r.py[n - 1]; d = r.pd[n - 1] + Math.sqrt(dx * dx + dy * dy); }
            var z = this.rng() * 2 - 1, ph = this.rng() * Math.PI * 2, rr = Math.sqrt(Math.max(0, 1 - z * z));
            var sp = this.cfg.rand * PX;
            r.px[n] = x; r.py[n] = y; r.pa[n] = 0; r.pd[n] = d;
            r.vx[n] = rr * Math.cos(ph) * sp; r.vy[n] = rr * Math.sin(ph) * sp;
            r.np = n + 1;
        },
        /**
         * Update của SmoothTrail/SmokeTrail theo trạng thái phát CŨ (khung nhấc tay vẫn nhận vị trí cuối), rồi
         * CheckEmitChange, rồi LateUpdate (tuổi, khói trôi, nội suy, lưới).
         */
        step: function (dt, emitting, x, y) {
            var cfg = this.cfg, r = this.act, i;
            if (r) {
                var dx = x - this.lx, dy = y - this.ly;
                this.dist += Math.sqrt(dx * dx + dy * dy);
                if (this.dist > 0 && this.dist >= cfg.min * PX) {
                    if (cfg.kind === 'smooth') this._addCP(r, x, y); else this._addSmoke(r, x, y);
                    this.dist = 0;
                } else if (cfg.kind === 'smooth') { r.cx[r.nc - 1] = x; r.cy[r.nc - 1] = y; }
                this.lx = x; this.ly = y;
            }
            if (emitting && !r) {
                // OnStartEmit: SmoothTrail đặt hai CP ở chỗ chạm, SmokeTrail chưa có điểm nào
                r = this.act = this._newRun();
                r.np = 0; r.nc = 0;
                this.lx = x; this.ly = y; this.dist = 0;
                if (cfg.kind === 'smooth') { this._addCP(r, x, y); this._addCP(r, x, y); }
            } else if (!emitting && r) {
                if (this.fade.length >= MAX_FADE) this._pool.push(this.fade.shift());
                this.fade.push(r);
                this.act = r = null;
            }
            // tuổi (+ khói trôi)
            if (r) {
                if (cfg.kind === 'smooth') for (i = 0; i < r.nc; i++) r.ca[i] += dt;
                else this._age(r, dt);
                if (cfg.kind === 'smooth') this._interp(r);
            }
            for (i = this.fade.length - 1; i >= 0; i--) {
                var f = this.fade[i];
                this._age(f, dt);
                if (!this._alive(f)) { this._pool.push(f); this.fade.splice(i, 1); }
            }
            this.build();
        },
        _age: function (r, dt) {
            for (var i = 0; i < r.np; i++) {
                r.pa[i] += dt;
                if (this.cfg.kind === 'smoke') { r.px[i] += r.vx[i] * dt; r.py[i] += r.vy[i] * dt; }
            }
        },
        _alive: function (r) {
            for (var i = 0; i < r.np; i++) if (r.pa[i] < this.life) return true;
            return false;
        },
        /** SmoothTrail.UpdateTrail: điểm = CP + 4 điểm Bezier giữa mỗi cặp, tuổi nội suy theo tuổi hai CP. */
        _interp: function (r) {
            var k = 0, nc = r.nc, cx = r.cx, cy = r.cy;
            for (var i = 0; i < nc; i++) {
                r.px[k] = cx[i]; r.py[k] = cy[i]; r.pa[k] = r.ca[i]; k++;
                if (i >= nc - 1) continue;
                var x0 = cx[i], y0 = cy[i], x1 = cx[i + 1], y1 = cy[i + 1];
                var hx = x1 - x0, hy = y1 - y0, half = Math.sqrt(hx * hx + hy * hy) / 2;
                if (i === 0) norm(x1 - x0, y1 - y0); else norm(x1 - cx[i - 1], y1 - cy[i - 1]);
                var h1x = x0 + _n[0] * half, h1y = y0 + _n[1] * half;
                if (i + 1 === nc - 1) norm(x0 - x1, y0 - y1); else norm(x0 - cx[i + 2], y0 - cy[i + 2]);
                var h2x = x1 + _n[0] * half, h2y = y1 + _n[1] * half;
                for (var b = 0; b < BETWEEN; b++) {
                    var t = (b + 1) / (BETWEEN + 1);
                    r.px[k] = bez(x0, h1x, x1, h2x, t);
                    r.py[k] = bez(y0, h1y, y1, h2y, t);
                    r.pa[k] = r.ca[i] + (r.ca[i + 1] - r.ca[i]) * t;
                    k++;
                }
            }
            r.np = k;
        },
        /** GenerateMesh cho vệt đang vẽ + các vệt đang tàn -> buf (mỗi vệt một dải TRIANGLE_STRIP). */
        build: function () {
            this.ns = 0;
            this.nv = 0;
            if (this.act) this._strip(this.act);
            for (var i = this.fade.length - 1; i >= 0; i--) this._strip(this.fade[i]);
        },
        _strip: function (r) {
            var n = this._mesh(r, this.nv);
            if (!n) return;
            this.strips[2 * this.ns] = this.nv;
            this.strips[2 * this.ns + 1] = n;
            this.ns++;
            this.nv += n;
        },
        _mesh: function (r, off) {
            var cfg = this.cfg, life = this.life, np = r.np, n = 0, i;
            for (i = 0; i < np; i++) if (r.pa[i] < life) n++;
            if (n < 2) return 0;
            var buf = this.buf, o = off * STRIDE, vi = 0, c = cfg.col, al = cfg.alpha, tn = cfg.tint;
            for (i = 0; i < np; i++) {
                var age = r.pa[i];
                if (age > life) continue;
                if (i < np - 1) norm(r.px[i + 1] - r.px[i], r.py[i + 1] - r.py[i]);
                else norm(r.px[i] - r.px[i - 1], r.py[i] - r.py[i - 1]);
                var ux = _n[1], uy = -_n[0];                       // pháp tuyến phải
                var tl = age / life, s = curve(cfg.size, tl) * PX;
                var cr = (c[0] + (c[3] - c[0]) * tl) * tn[0], cg = (c[1] + (c[4] - c[1]) * tl) * tn[1];
                var cb = (c[2] + (c[5] - c[2]) * tl) * tn[2], ca = (al[0] + (al[1] - al[0]) * tl) * tn[3];
                var u0, u1;
                if (cfg.tile > 0) u0 = u1 = r.pd[i] / (cfg.tile * PX);
                else { u0 = vi / n / 2; u1 = (vi + 1) / n / 2; }
                // +cross: v = 0 của Unity = đáy ảnh = v 1 của cocos
                buf[o] = r.px[i] + ux * s; buf[o + 1] = r.py[i] + uy * s;
                buf[o + 2] = cr; buf[o + 3] = cg; buf[o + 4] = cb; buf[o + 5] = ca; buf[o + 6] = u0; buf[o + 7] = 1;
                o += STRIDE;
                buf[o] = r.px[i] - ux * s; buf[o + 1] = r.py[i] - uy * s;
                buf[o + 2] = cr; buf[o + 3] = cg; buf[o + 4] = cb; buf[o + 5] = ca; buf[o + 6] = u1; buf[o + 7] = 0;
                o += STRIDE;
                vi += 2;
            }
            return vi;
        }
    };

    // ------------------------------------------------------------------ vẽ (JSB)
    var VSH = 'attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n' +
              'varying vec4 v_color;\nvarying vec2 v_uv;\n' +
              'void main() {\n    gl_Position = CC_MVPMatrix * a_position;\n    v_color = a_color;\n    v_uv = a_texCoord;\n}\n';
    // Particles/Additive: col = 2 x màu x tex (kẹp), cộng col.rgb x col.a (blend ONE, ONE ở sprite mồi)
    var FSH = 'varying vec4 v_color;\nvarying vec2 v_uv;\n' +
              'void main() {\n    vec4 t = texture2D(CC_Texture0, v_uv);\n' +
              '    vec4 c = clamp(2.0 * v_color * vec4(t.r, t.r, t.r, t.g), 0.0, 1.0);\n' +
              '    gl_FragColor = vec4(c.rgb * c.a, 0.0);\n}\n';
    var _prog = null, _gen = 0;
    function canDraw() { return typeof cc !== 'undefined' && !!cc.GLNode && typeof gl !== 'undefined'; }
    function program() {
        if (!_prog) {
            _prog = cc.GLProgram.createWithByteArrays(VSH, FSH);
            _prog.retain();
        }
        return _prog;
    }
    function texture(name, repeat) {
        var tex = cc.textureCache.addImage(DIR + name + '.png');
        if (tex && !tex.hasMipmaps()) {
            tex.generateMipmap();
            tex.setTexParameters(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
        }
        return tex;
    }
    // mất context GL (Android tạo lại renderer): program + VBO cũ vô hiệu, dựng lại lúc vẽ
    if (canDraw() && cc.eventManager && !cc._mhTrailCtx) {
        cc._mhTrailCtx = true;
        cc.eventManager.addCustomListener('event_renderer_recreated', function () { if (MHTrail._lost) MHTrail._lost(); });
    }
    function lost() { _prog = null; _gen++; }

    var Holder = canDraw() ? cc.Node.extend({
        onExit: function () {
            var vs = this._views || [];
            for (var i = 0; i < vs.length; i++) {
                if (vs[i].vbo && vs[i].gen === _gen) gl.deleteBuffer(vs[i].vbo);
                vs[i].vbo = null;
            }
            this._super();
        }
    }) : null;

    /**
     * GLNode của một Part: sprite mồi (texture + blend qua cache) rồi lưới. Sprite nằm ngoài màn bị cocos cắt khỏi lô
     * vẽ (checkVisibility) là mất mồi, nên Trail.update dời nó theo đầu vệt (chỗ ngón tay, luôn trong màn).
     */
    function View(holder, part) {
        var tex = texture(part.cfg.tex, part.cfg.tile > 0), self = this;
        this.part = part;
        this.vbo = null;
        this.gen = _gen;
        var pr = this.pr = new cc.Sprite(tex, cc.rect(0, 0, 1, 1));
        pr.setColor(cc.color(0, 0, 0));
        pr.setBlendFunc(cc.ONE, cc.ONE);
        holder.addChild(pr);
        var gn = new cc.GLNode();
        gn.draw = function () { self.draw(); };
        holder.addChild(gn);
        holder._views.push(this);
    }
    View.prototype.draw = function () {
        var p = this.part;
        if (!p.nv) return;
        if (this.gen !== _gen) { this.gen = _gen; this.vbo = null; }
        if (!this.vbo) this.vbo = gl.createBuffer();
        var prog = program();
        prog.use();
        prog.setUniformsForBuiltins();
        cc.glEnableVertexAttribs(cc.VERTEX_ATTRIB_FLAG_POS_COLOR_TEX);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, p.buf, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(cc.VERTEX_ATTRIB_POSITION, 2, gl.FLOAT, false, STRIDE * 4, 0);
        gl.vertexAttribPointer(cc.VERTEX_ATTRIB_COLOR, 4, gl.FLOAT, false, STRIDE * 4, 8);
        gl.vertexAttribPointer(cc.VERTEX_ATTRIB_TEX_COORDS, 2, gl.FLOAT, false, STRIDE * 4, 24);
        for (var i = 0; i < p.ns; i++) gl.drawArrays(gl.TRIANGLE_STRIP, p.strips[2 * i], p.strips[2 * i + 1]);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
    };

    // ------------------------------------------------------------------ CustomTrailManager
    function Trail(parent, z, line, life, rng) {
        this.parent = parent;
        this.z = z;
        this.lifeOverride = life || 0;
        this.rng = rng;
        this.on = false;
        this.x = 0; this.y = 0;
        this.holder = null;
        this.setLine(line);
    }
    Trail.prototype = {
        /** Đổi kiểu vệt (Line shop OnItemSelected -> SetTrail): dựng lại thành phần + node vẽ. */
        setLine: function (line) {
            line = Math.max(0, Math.min(LINES.length - 1, line | 0));
            this.line = line;
            if (this.holder) { this.holder.removeFromParent(true); this.holder = null; }
            this.parts = [];
            var defs = LINES[line];
            for (var i = 0; i < defs.length; i++) this.parts.push(new Part(defs[i], this.lifeOverride, this.rng));
            if (this.parent && canDraw()) {
                this.holder = new Holder();
                this.holder._views = [];
                this.parent.addChild(this.holder, this.z);
                for (var k = 0; k < this.parts.length; k++) new View(this.holder, this.parts[k]);
                this._px = this._py = NaN;
            }
        },
        /** ClearTrail. */
        clear: function () {
            for (var i = 0; i < this.parts.length; i++) this.parts[i].clear();
            this.on = false;
        },
        /** SetEmit. */
        emit: function (on) { this.on = !!on; },
        /** Vị trí đầu vệt (px trong node cha). */
        move: function (x, y) { this.x = x; this.y = y; },
        update: function (dt) {
            for (var i = 0; i < this.parts.length; i++) this.parts[i].step(dt, this.on, this.x, this.y);
            var vs = this.holder ? this.holder._views : null;
            if (vs && (this.x !== this._px || this.y !== this._py)) {
                this._px = this.x;
                this._py = this.y;
                for (var k = 0; k < vs.length; k++) vs[k].pr.setPosition(this.x, this.y);
            }
        },
        destroy: function () {
            if (this.holder) { this.holder.removeFromParent(true); this.holder = null; }
            this.parts = [];
        }
    };

    return {
        LINES: LINES,
        create: function (parent, z, line, life, rng) { return new Trail(parent, z, line, life, rng); },
        curve: curve,
        _lost: lost
    };
})();
