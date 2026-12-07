// FILE: src/jsGames/BrewPop/BPProc.js
/**
 * Hoạt cảnh chế biến RIÊNG TỪNG MÓN (anh 16/11 tối: "Mỗi loại đồ ăn nên có anim chế biến khác nhau, ví dụ hamberger là
 * cắt ngang bánh, trứng là đập vỡ rồi thả xuống chảo, khoai tây là gọt vỏ và thái lát, cà chua là cắt lát, hiện tại dùng
 * 1 action trông giả lắm, tham khảo cách làm game gốc rồi làm lại").
 *
 * Game gốc (Foodie Pop; nghiên cứu scratch-mh/bp-art/proc-ref/REPORT.md): mỗi trạm một bộ xương Spine, mỗi nguyên liệu
 * một hoạt cảnh = kịch bản thay hình theo giờ (nguyên -> các bước -> mảnh) + tween mảnh (rơi nảy, dao vung, mảnh tách,
 * mờ), dài đúng giờ nấu thiết kế (procs.t), chạy nhanh / chậm cho vừa giờ nấu thật (timeScale = dài / giờ nấu).
 *
 * Ở đây: kịch bản khung khoá S[nguyên liệu] = { len, parts, fx }. Mảnh = sprite trong một nút gốc đặt ở tâm nguyên liệu
 * trên mặt trạm (BPBoard._stPlace), đơn vị = px hình icon nguyên liệu (cỡ 1 = icon it_<id> đặt trên trạm). Mỗi mảnh có
 * khoá theo GIÂY KỊCH BẢN cho x, y, sx, sy (s = cả hai), r (độ), o (0-255), f (đổi hình ngay lúc đó); e = cách nội suy
 * đoạn tới khoá đó ('' thẳng, i / o / io sine, q rơi, b nảy, h giữ rồi nhảy). Mảnh base 'out' = thành phẩm đặt đúng chỗ
 * + cỡ thành phẩm (lúc xong trạm bật lên đúng chỗ đó, khỏi giật); abs = cỡ tính theo px trạm (dao, vệt sáng); ov = cả
 * chỗ lẫn cỡ tính theo px trạm, gốc tâm hình trạm (mặt trước lò che món bên trong).
 * Mỗi khung: giây = tiến độ việc x len (x2 / dừng giờ / harness chụp giữa chừng đều đúng). fx bắn một lần khi giây kịch
 * bản vượt mốc t (every: lặp mỗi every giây trong [t, t1]).
 * Hình: '@in' = it_<nguyên liệu>, '@out' = it_<thành phẩm>, còn lại tên frame (pc_* = mảnh vẽ riêng, tools/bp_proc.py).
 */
var BPProc = (function () {
    // w: chỉ mảnh ou (lát trái cây) dùng — 0 = x, y theo px nguyên liệu quanh at, 1 = px thành phẩm quanh atOut
    var PROPS = ['x', 'y', 'sx', 'sy', 'r', 'o', 'w'], DEF = { x: 0, y: 0, sx: 1, sy: 1, r: 0, o: 255, w: 1 };

    function ease(e, u) {
        switch (e) {
            case 'i': return 1 - Math.cos(u * Math.PI / 2);
            case 'o': return Math.sin(u * Math.PI / 2);
            case 'io': return 0.5 - 0.5 * Math.cos(u * Math.PI);
            case 'q': return u * u;
            case 'b': var s = 1.70158, v = u - 1; return v * v * ((s + 1) * v + s) + 1;
            case 'h': return u < 1 ? 0 : 1;
            default: return u;
        }
    }

    function byT(a, b) { return a[0] - b[0]; }

    function compile(sc) {
        if (sc._c) return sc._c;
        var out = [];
        for (var i = 0; i < sc.parts.length; i++) {
            var P = sc.parts[i], tr = {}, fr = [], j, p;
            for (p = 0; p < PROPS.length; p++) tr[PROPS[p]] = [];
            for (j = 0; j < P.k.length; j++) {
                var K = P.k[j];
                for (p = 0; p < PROPS.length; p++) {
                    var nm = PROPS[p], v = K[nm];
                    if (v === undefined && K.s !== undefined && (nm === 'sx' || nm === 'sy')) v = K.s;
                    if (v !== undefined) tr[nm].push([K.t, v, K.e || '']);
                }
                if (K.f !== undefined) fr.push([K.t, K.f]);
            }
            for (p = 0; p < PROPS.length; p++) tr[PROPS[p]].sort(byT);      // khoá ghép từ nhiều đoạn: xếp theo giây
            fr.sort(byT);
            out.push({ P: P, tr: tr, fr: fr });
        }
        sc._c = out;
        return out;
    }

    function val(tk, ts, def) {
        if (!tk.length) return def;
        if (ts <= tk[0][0]) return tk[0][1];
        for (var i = 1; i < tk.length; i++) {
            if (ts < tk[i][0]) {
                var a = tk[i - 1], b = tk[i], u = (ts - a[0]) / Math.max(1e-6, b[0] - a[0]);
                return a[1] + (b[1] - a[1]) * ease(b[2], u);
            }
        }
        return tk[tk.length - 1][1];
    }

    function frameAt(fr, ts, P) {
        var f = P.f;
        for (var i = 0; i < fr.length; i++) if (fr[i][0] <= ts) f = fr[i][1];
        return f;
    }

    /** Kịch bản dùng được khi đủ mọi hình nó cần (thiếu mảnh = về động tác chung cũ). */
    function has(inp, out) {
        var sc = S[inp];
        if (!sc) return false;
        if (sc._ok !== undefined) return sc._ok;
        var ok = true, i, j;
        function need(f) { if (f && f.charAt(0) !== '@' && !BPArt.frame(f)) ok = false; }
        for (i = 0; i < sc.parts.length; i++) {
            need(sc.parts[i].f);
            for (j = 0; j < sc.parts[i].k.length; j++) need(sc.parts[i].k[j].f);
        }
        for (i = 0; i < (sc.fx || []).length; i++) {
            var f = sc.fx[i].f;
            if (typeof f === 'string') need(f); else if (f) for (j = 0; j < f.length; j++) need(f[j]);
        }
        sc._ok = ok;
        return ok;
    }

    /**
     * o: { inp, out, at: [x, y] tâm nguyên liệu (px trạm), k: cỡ nguyên liệu, q: ép dọc nguyên liệu, atOut, kOut, qOut,
     *      juice: cc.color, z }
     */
    // neo riêng từng frame (tools/bp_proc.py in KN_A): dao neo trên mép lưỡi cách mũi 1/3, vệt mờ neo điểm tương ứng,
    // vòng xoay neo tâm -> đổi frame giữa nhát dao không nhảy
    var FA = { kn_knife: [0.33, 0.0208] };

    function Player(n, inp, o) {
        this.n = n;
        this.sc = S[inp];
        this.o = o;
        this.c = compile(this.sc);
        this.last = -1;
        this.every = {};
        var root = new cc.Node();
        root.setPosition(o.at[0], o.at[1]);
        root.setScale(o.k);
        n.addChild(root, o.z || 2);
        this.root = root;
        this.sp = [];
        for (var i = 0; i < this.c.length; i++) {
            var P = this.c[i].P, f = this._name(frameAt(this.c[i].fr, -1, P));
            var s = BPArt.sprite(f);
            s._f = f;
            if (FA[f]) s.setAnchorPoint(FA[f][0], FA[f][1]);
            else if (P.ax !== undefined) s.setAnchorPoint(P.ax, P.ay);
            if (P.glow) BPFx.glowBlend(s);
            if (P.col === 'juice' && o.juice) s.setColor(o.juice);
            else if (P.col) s.setColor(cc.color(P.col[0], P.col[1], P.col[2]));
            s.setVisible(false);
            root.addChild(s, P.z !== undefined ? P.z : i);
            this.sp.push(s);
        }
    }

    Player.prototype._name = function (f) {
        if (f === '@in') return 'it_' + this.o.inp;
        if (f === '@out') return 'it_' + this.o.out;
        return f;
    };

    /** Đặt mọi mảnh ở giây ts của kịch bản + bắn fx vừa tới mốc. */
    /** Dòng chảy treo từ điểm neo (ay 1) dài đúng tới: miệng nguyên liệu ('in': tâm + pin x nửa cao hình) / mặt thành phẩm
     *  ('out': tâm thành phẩm + pin x nửa cao) / hàng pin px trạm ('y', lev theo mức) / at + pdy px ('at') / plen px cố định —
     *  hệ số dọc theo cao frame. */
    Player.prototype._pourK = function (C, P, A, ts) {
        if (C._pk !== undefined && !P.lev) return C._pk;
        var o = this.o, fh = BPArt.size(P.f).h || 1, L, pin = P.pin || 0.85;
        if (P.lev) pin = val(C.lev || (C.lev = P.lev.map(function (q) { return [q[0], q[1], q[2]]; })), ts, pin);
        if (P.plen) L = P.plen;
        else {
            var end = P.pour === 'in' ? o.at[1] + BPArt.size('it_' + o.inp).h * o.k * (o.q || 1) / 2 * pin
                    : P.pour === 'out' ? o.atOut[1] + BPArt.size('it_' + o.out).h * o.kOut * (o.qOut || 1) / 2 * pin
                    : P.pour === 'y' ? pin
                    : o.at[1] + (P.pdy || 0);
            L = (A ? A[1] : o.at[1]) - end;
        }
        C._pk = Math.max(0.05, L / fh);
        return C._pk;
    };

    Player.prototype.set = function (ts) {
        var o = this.o, k = o.k, i, stOn = false;
        for (i = 0; i < this.c.length; i++) {
            var C = this.c[i], P = C.P, s = this.sp[i], v = {};
            for (var p = 0; p < PROPS.length; p++) v[PROPS[p]] = val(C.tr[PROPS[p]], ts, DEF[PROPS[p]]);
            if (v.o <= 0.5) { s.setVisible(false); continue; }
            var f = this._name(frameAt(C.fr, ts, P));
            if (f !== s._f && BPArt.frame(f)) {
                s.setSpriteFrame(BPArt.frame(f));
                s._f = f;
                if (FA[f]) s.setAnchorPoint(FA[f][0], FA[f][1]);
            }
            var bx = 0, by = 0, bsx = 1, bsy = 1, A = P.an && o.an ? o.an[P.an] : null;
            if (P.base === 'out') {
                bx = (o.atOut[0] - o.at[0]) / k; by = (o.atOut[1] - o.at[1]) / k;
                bsx = o.kOut / k; bsy = o.kOut * (o.qOut || 1) / k;
            } else if (P.base === 'in') bsy = o.q || 1;
            if (P.abs || P.st || P.ov || A) { bsx /= k; bsy /= k; }
            if (A) { bx = (A[0] - o.at[0]) / k; by = (A[1] - o.at[1]) / k; }          // neo điểm vẽ sẵn trên trạm
            if (P.st) { bx = -o.at[0] / k; by = -o.at[1] / k; stOn = true; }          // frame trạm (cùng cỡ, đè đúng chỗ)
            if (P.ov) { bx = -o.at[0] / k; by = -o.at[1] / k; v.x /= k; v.y /= k; }   // tính theo px trạm, hình trạm vẫn hiện
            if (P.from === 'rest' && o.rest) {                                         // trượt từ chỗ nghỉ vào chỗ làm
                var u = Math.max(0, Math.min(1, (ts - P.ft[0]) / Math.max(1e-6, P.ft[1] - P.ft[0])));
                u = 1 - u * u * (3 - 2 * u);
                bx += o.rest[0] / k * u; by += o.rest[1] / k * u;
            }
            if (P.pour) bsy *= this._pourK(C, P, A, ts);
            if (P.fixA) {                                    // neo lệch tâm (phóng quanh chân đống) mà cỡ 1 vẫn trùng hình đặt giữa
                var fz = BPArt.size(f);
                bx += (P.ax - 0.5) * fz.w * bsx; by += (P.ay - 0.5) * fz.h * bsy;
            }
            var px = bx + v.x, py = by + v.y;
            if (P.ou) {             // lát trái cây (base 'out', cỡ luôn = thành phẩm): bật ra ở mép cắt nửa quả (w 0, px nguyên
                                    // liệu) rồi rơi vào ô của nó trong icon thành phẩm (w 1, px thành phẩm) — trượt hệ toạ độ
                px = v.w * bx + v.x * (1 + v.w * (bsx - 1));
                py = v.w * by + v.y * (1 + v.w * (bsy - 1));
            }
            s.setVisible(true);
            s.setPosition(px, py);
            s.setScale(bsx * v.sx, bsy * v.sy);
            s.setRotation(v.r);
            s.setOpacity(Math.round(Math.min(255, v.o)));
        }
        if (this.n._sp) this.n._sp.setVisible(!stOn);           // đang hiện frame trạm khác (nắp khuôn gập) -> ẩn hình gốc
        var FX = this.sc.fx || [];
        for (i = 0; i < FX.length; i++) {
            var e = FX[i];
            if (e.every) {
                if (ts < e.t || ts > e.t1) continue;
                var nx = this.every[i] === undefined ? e.t : this.every[i];
                while (nx <= ts) { this._fx(e); nx += e.every; }
                this.every[i] = nx;
            } else if (e.t > this.last && e.t <= ts) this._fx(e);
        }
        this.last = ts;
    };

    Player.prototype._fx = function (e) {
        var o = this.o, k = o.k, n = this.n, R = BPFx.rnd, ka = e.abs ? 1 : k;
        var A = e.an && o.an ? o.an[e.an] : null, ox = A ? A[0] : o.at[0], oy = A ? A[1] : o.at[1];
        var x = ox + (e.x || 0) * k + (e.jx ? R(-e.jx, e.jx) * k : 0), y = oy + (e.y || 0) * k;
        var col = e.col === 'juice' ? o.juice : (e.col ? cc.color(e.col[0], e.col[1], e.col[2]) : undefined);
        var f = e.f;
        if (e.k === 'snd') { BPSound.play(e.s); return; }
        if (e.k === 'spray') {
            BPFx.spray(n, x, y, f, e.n || 4, { r: (e.r || 60) * k, h: (e.h === undefined ? 50 : e.h) * k,
                                                fall: (e.fall === undefined ? 20 : e.fall) * k, t: e.d || 0.5,
                                                k0: (e.k0 || 0.5) * ka, k1: e.k1 === undefined ? undefined : e.k1 * ka,
                                                spin: e.spin, col: col, z: e.z || 6, fade: e.fade, w: (e.w || 8) * k });
        } else if (e.k === 'burst') {
            BPFx.burst(n, x, y, f, e.n || 5, { r: (e.r || 60) * k, flat: e.flat, up: (e.up || 0) * k, t: e.d || 0.4,
                                                k0: (e.k0 || 0.4) * ka, k1: e.k1 === undefined ? undefined : e.k1 * ka,
                                                spin: e.spin, col: col, z: e.z || 6, glow: e.glow, fade: e.fade, op: e.op });
        } else {
            BPFx.shot(n, typeof f === 'string' ? f : f[Math.floor(Math.random() * f.length)], x, y, {
                dx: (e.dx || 0) * k, dy: (e.dy || 0) * k, h: (e.h || 0) * k, t: e.d || 0.4,
                k0: (e.k0 === undefined ? 1 : e.k0) * ka, k1: e.k1 === undefined ? undefined : e.k1 * ka,
                rot: e.spin ? R(-e.spin, e.spin) : e.rot, r0: e.spin ? R(0, 360) : e.r0, grav: e.grav,
                col: col, z: e.z || 6, glow: e.glow, fade: e.fade, op: e.op });
        }
    };

    Player.prototype.stop = function () {
        if (this.n && this.n._sp) this.n._sp.setVisible(true);
        if (this.root) this.root.removeFromParent(true);
        this.root = null;
        this.sp = [];
    };

    // ── kịch bản ───────────────────────────────────────────────────────────────────────────────────────────────────
    // chung: rơi xuống mặt trạm từ y0 (giãn dọc lúc rơi, đáp thì bẹp rồi nảy); thành phẩm hiện dần cuối [t0, t1]
    function drop(y0, extra) {
        var k = [{ t: 0, y: y0 || 80, o: 0, sx: 0.9, sy: 1.12 }, { t: 0.07, o: 255 }, { t: 0.22, y: 0, sx: 0.94, sy: 1.08, e: 'q' },
                 { t: 0.29, sx: 1.14, sy: 0.84, e: 'o' }, { t: 0.44, sx: 1, sy: 1, e: 'b' }];
        return extra ? k.concat(extra) : k;
    }
    /** Mức đầy dần (frame cùng khung thành phẩm, base 'out'): [[frame, giây bắt đầu hiện], ...], hiện trong fd giây; mức
     *  sau hiện đủ thì mức trước tắt hẳn (không chồng 2 lớp); mức cuối giữ tới hết. */
    function levels(LV, fd, z) {
        var out = [];
        for (var i = 0; i < LV.length; i++) {
            var t0 = LV[i][1], kk = [{ t: 0, o: 0 }, { t: t0, o: 0 }, { t: t0 + fd, o: 255, e: 'io' }];
            if (i < LV.length - 1) kk.push({ t: LV[i + 1][1] + fd, o: 255 }, { t: LV[i + 1][1] + fd + 0.01, o: 0, e: 'h' });
            var q = { id: 'lv' + i, f: LV[i][0], base: 'out', z: z, k: kk };
            if (LV[i][2]) { q.ov = 1; delete q.base; kk[0].x = LV[i][2][0]; kk[0].y = LV[i][2][1]; }   // lớp phủ px trạm [x, y]
            out.push(q);
        }
        return out;
    }
    function outFade(t0, t1) { return { id: 'out', f: '@out', base: 'out', z: 20, k: [{ t: 0, o: 0 }, { t: t0, o: 0 }, { t: t1, o: 255, e: 'io' }] }; }
    function gone(t0, t1) { return [{ t: t0, o: 255 }, { t: t1, o: 0, e: 'io' }]; }
    // dao bếp kit14 (kn_knife lưỡi chĩa trái, neo FA trên mép lưỡi): khoá cho sẵn
    function knife(keys) {
        return { id: 'knife', f: 'kn_knife', abs: true, z: 30, k: keys };
    }
    // nhát chặt (anh 17/11 lượt 2 "thao tác dao đang làm như đâm, không giống làm đồ ăn": nhát cũ vung chéo rồi lao theo MŨI
    // dao = động tác đâm). Nay dao chĩa vào sâu màn (ép dài KF = nhìn chéo từ trước), nhấc THẲNG lên trên điểm cắt rồi ấn
    // THẲNG xuống theo mép lưỡi, lún qua điểm cắt một chút. gap = khoảng tới nhát trước (chặt dồn thì nhấc thấp), big = nhát bổ
    var KF = 0.62;
    function swing(k, t, x, y, gap, big) {
        var w = Math.min(0.2, (gap || 0.4) * 0.55), a = big ? 1.25 : (w < 0.1 ? 0.55 : 1);
        k.push({ t: t - w, x: x + 6 * a, y: y + 62 * a, r: -6, sx: KF, e: 'o' }, { t: t, x: x, y: y, r: -12, e: 'q' },
               { t: t + 0.06, x: x - 2, y: y - 12, r: -14, e: 'o' });
        return k;
    }
    // cắt ngang (chỏm / gốc): dao nằm ngang đủ dài, mũi chạm mép phải món (x0) rồi CƯA qua (4 nửa nhát kéo - đẩy dọc lưỡi,
    // đi dần sang trái) tới x1 đúng mốc t; trước là lao vèo theo mũi 0,1 s
    function sweep(k, t, y, x0, x1, w) {
        var W = Math.max(0.32, w || 0), n = 4, amp = 12;
        k.push({ t: t - W, x: x0, y: y, r: 0, sx: 1, e: 'o' });
        for (var i = 1; i <= n; i++) {
            var u = i / n;
            k.push({ t: t - W + W * u, x: i === n ? x1 : x0 + (x1 - x0) * u + (i % 2 ? -amp : amp), e: 'io' });
        }
        return k;
    }
    // cưa xuống (cà chua / khoai): dao ngang ở x, từ y0 xuống y1 trong [t0, t1], n nửa nhát cưa dọc lưỡi ±amp (y tuyến tính
    // khoá riêng); dao nằm SAU món -> lưỡi khuất trong món, chỉ thấy mũi + cán thò hai bên
    function sawDown(k, t0, t1, x, y0, y1, n, amp, r) {
        k.push({ t: t0, x: x, y: y0, r: r || 0 });
        for (var i = 1; i <= n; i++) k.push({ t: t0 + (t1 - t0) * i / n, x: i === n ? x : x + (i % 2 ? -amp : amp * 0.7), e: 'io' });
        k.push({ t: t1, y: y1 });
        return k;
    }
    function knifeZ(keys, z) { return { id: 'knife', f: 'kn_knife', abs: true, z: z, k: keys }; }
    function shiftY(keys, dy) {
        var o = [];
        for (var i = 0; i < keys.length; i++) {
            var c = {}, p;
            for (p in keys[i]) if (keys[i].hasOwnProperty(p)) c[p] = keys[i][p];
            if (c.y !== undefined) c.y += dy;
            o.push(c);
        }
        return o;
    }
    // tư thế nghỉ: bên phải món, mũi chếch lên trái (như gốc)
    function rest(k, t, e) { k.push({ t: t, x: 92, y: 36, r: 40, e: e || 'io' }); return k; }
    // hiện ở tư thế nghỉ [t0, t1]; tắt [t2, t3] ở chỗ đang đứng
    function knIn(t0, t1) { return [{ t: 0, o: 0, x: 92, y: 36, r: 40, f: 'kn_knife' }, { t: t0, o: 0 }, { t: t1, o: 255 }]; }
    function knOut(k, t2, t3) { k.push({ t: t2, o: 255 }, { t: t3, o: 0 }); return k; }
    // góc vệt chém theo nhát: lia chéo (swing) / lia ngang
    var CUT_V = -46, CUT_H = 0;
    // nhát cắt: chớp nhỏ chỗ lưỡi chạm + vụn / nước (17/11 bỏ vệt chém trắng viền vàng kn_swoosh: kiểu chém kiếm, không
    // phải làm bếp)
    function slash(t, x, y, rot, chip, nChip, juice) {
        var fx = [{ t: t, k: 'shot', f: 'fx_slash', x: x, y: y, k0: 0.3, k1: 0.5, d: 0.14, r0: (rot || 0) + 20, abs: true, glow: true, z: 8,
                    fade: 0.2, op: 150 }];
        if (chip) fx.push({ t: t, k: 'spray', f: chip, n: nChip || 3, x: x, y: y, r: 70, h: 40, fall: 10, d: 0.45, k0: 0.9, spin: 200 });
        if (juice) fx.push({ t: t, k: 'spray', f: ['fx_juice', 'fx_drop'], n: 3, x: x, y: y, r: 60, h: 50, fall: 16, d: 0.42, k0: 0.45, abs: true, col: 'juice', spin: 0 });
        return fx;
    }

    var S = {};

    /* bánh mì (3,33 s; anh 17/11 "cắt hamburger cắt ngang thân bánh"): rơi; dao nằm ngang (ép dẹt BN.ky: mặt lưỡi nằm ngang
       nhìn chéo) ở đường xẻ, mũi chạm mép phải bánh 0,66; 0,72-1,78 CƯA ngang qua thân bánh (8 nửa nhát kéo - đẩy, đi dần
       sang trái; dao nằm SAU bánh nên lưỡi khuất trong ruột, mũi ló ra mép trái cuối nhát), bánh rung theo nhát, vụn rơi hai
       mép; 1,83 bánh tách nửa trên / dưới, nửa trên hé mở nghiêng, dao rút ra phải; hai nửa thu về icon thành phẩm */
    var BN = { cut: -12, ky: -25, sy: 0.62, x0: 115, x1: -18, t0: 0.72, t1: 1.78, n: 8, amp: 14 };
    function bunParts() {
        var kn = [{ t: 0, o: 0, x: 150, y: BN.ky, r: 0, sy: BN.sy, f: 'kn_knife' }, { t: 0.5, o: 0 }, { t: 0.62, o: 255 },
                  { t: 0.68, x: BN.x0, e: 'o' }];
        sweepN(kn, BN.t0, BN.t1, BN.x0, BN.x1, BN.ky, BN.n, BN.amp);
        kn.push({ t: 2.12, x: 150, y: BN.ky + 4, e: 'io' }, { t: 1.98, o: 255 }, { t: 2.2, o: 0 });
        var wb = drop(80), fx = [];
        for (var i = 1; i <= BN.n; i++) {
            var t = BN.t0 + (BN.t1 - BN.t0) * i / BN.n;
            wb.push({ t: t, x: i === BN.n ? 0 : (i % 2 ? -1.4 : 1.4), sy: i === BN.n ? 1 : 0.985, e: 'io' });
            fx.push({ t: t, k: 'spray', f: 'sx_crumbs', n: 2, x: 52, y: BN.cut, r: 30, h: 14, fall: 14, d: 0.35, k0: 0.3, abs: true,
                      col: [245, 205, 140] });
            if (i >= BN.n - 2) fx.push({ t: t, k: 'spray', f: 'pc_bun_crumbs', n: 1, x: -54, y: BN.cut, r: 30, h: 16, fall: 14, d: 0.4,
                                         k0: 0.4, spin: 140 });
        }
        wb.push({ t: 1.82, o: 255 }, { t: 1.83, o: 0, e: 'h' });
        return { kn: kn, wb: wb, fx: fx };
    }
    // cưa ngang có tiến: n nửa nhát quanh đường tiến x0 -> x1 (nhát đi trước dài, nhát lùi ngắn = kéo - đẩy dọc lưỡi)
    function sweepN(k, t0, t1, x0, x1, y, n, amp) {
        k.push({ t: t0, x: x0, y: y, r: 0 });
        for (var i = 1; i <= n; i++) {
            var u = i / n;
            k.push({ t: t0 + (t1 - t0) * u, x: i === n ? x1 : x0 + (x1 - x0) * u + (i % 2 ? -amp : amp), e: 'io' });
        }
        return k;
    }
    var BU = bunParts();
    S.bun = { len: 3.33, parts: [
        { id: 'whole', f: 'pc_bun_whole', base: 'in', z: 4, k: BU.wb },
        { id: 'bot', f: 'pc_bun_bot', base: 'in', z: 2, k: [{ t: 0, o: 0, x: 0, y: -13.5, sx: 1, sy: 1 }, { t: 1.82, o: 0 },
            { t: 1.83, o: 255, e: 'h' }, { t: 1.92, sx: 1.05, sy: 0.9, e: 'o' }, { t: 2.08, sx: 1, sy: 1, e: 'b' },
            // thu về đúng cỡ + tâm nửa dưới icon thành phẩm it_bun_cut (đo harness: rộng 42,3 / 58 px màn, tâm thấp 6,5 px)
            { t: 2.45, y: -13.5, sx: 1, sy: 1 }, { t: 2.78, y: -26.8, sx: 0.74, sy: 0.74, e: 'io' }].concat(gone(2.8, 3.12)) },
        { id: 'top', f: 'pc_bun_top', base: 'in', z: 3, k: [{ t: 0, o: 0, x: 0, y: 11.5, r: 0 }, { t: 1.82, o: 0 }, { t: 1.83, o: 255, e: 'h' },
            { t: 2.0, x: -7, y: 27, r: -9, e: 'o' }, { t: 2.35, x: 0, y: 30, r: 0, e: 'io' },
            // thu về nửa trên icon thành phẩm (rộng 46,8 / 58 px màn, tâm thấp 6,8 px); mầm mọc lúc hoá icon (lấp lánh)
            { t: 2.45, y: 30, sx: 1, sy: 1 }, { t: 2.78, y: 16, sx: 0.8, sy: 0.8, e: 'io' }].concat(gone(2.8, 3.12)) },
        knifeZ(BU.kn, 1),
        outFade(2.8, 3.15)
    ], fx: BU.fx.concat([{ t: 1.83, k: 'spray', f: 'pc_bun_crumbs', n: 2, x: -10, y: -14, r: 56, h: 26, fall: 14, d: 0.42, k0: 0.55, spin: 140 },
                         { t: 1.83, k: 'spray', f: 'sx_crumbs', n: 2, x: 20, y: -14, r: 44, h: 20, fall: 10, d: 0.35, k0: 0.35, abs: true,
                           col: [245, 205, 140] },
                         // hoá icon thành phẩm (nửa trên có mầm): lấp lánh che chỗ chuyển
                         { t: 2.82, k: 'burst', f: 'fx_star4', n: 5, x: 0, y: 26, r: 56, d: 0.45, k0: 0.28, k1: 0.05, abs: true, glow: true }]) };

    /* phô mai (3,33 s gốc cut_cheese): rơi; dao dựng đứng mũi chúc xuống, 3 nhát 0,93 / 1,60 / 2,13 mỗi nhát lạng một lát
       ở mép phải khối (khối neo mép trái, ngắn dần), lát đổ nghiêng sang phải chồng lên nhau; chồng lát = thành phẩm */
    function cheeseSlice(i, t) {
        var xe = 58 * [1, 0.82, 0.64][i], x1 = 58 + i * 5, y1 = -34 + i * 9;
        return { id: 'sl' + i, f: 'ly_cheese', z: 5 + i, k: [{ t: 0, o: 0, sx: 0.12, sy: 0.5, x: xe, y: 0, r: 0 }, { t: t - 0.01, o: 0 },
            { t: t, o: 255, e: 'h' }, { t: t + 0.16, x: x1 - 6, y: y1 + 22, sx: 0.46, sy: 0.46, r: 14, e: 'o' },
            { t: t + 0.3, x: x1, y: y1, r: 4, sx: 0.5, sy: 0.4, e: 'q' }, { t: t + 0.42, sy: 0.46, e: 'b' }].concat(gone(2.85, 3.1)) };
    }
    S.cheese = { len: 3.33, parts: [
        { id: 'block', f: '@in', base: 'in', ax: 0, ay: 0.5,
          k: [{ t: 0, x: -58, y: 80, o: 0, sx: 0.9, sy: 1.12 }, { t: 0.07, o: 255 }, { t: 0.22, y: 0, sx: 0.94, sy: 1.08, e: 'q' },
              { t: 0.29, sx: 1.14, sy: 0.84, e: 'o' }, { t: 0.44, sx: 1, sy: 1, e: 'b' }, { t: 0.95, sx: 1 }, { t: 0.96, sx: 0.82, e: 'h' },
              { t: 1.62, sx: 0.82 }, { t: 1.63, sx: 0.64, e: 'h' }, { t: 2.15, sx: 0.64 }, { t: 2.16, sx: 0.46, e: 'h' }].concat(gone(2.85, 3.1)) },
        cheeseSlice(0, 0.95), cheeseSlice(1, 1.62), cheeseSlice(2, 2.15),
        knife(knOut(rest(swing(swing(swing(knIn(0.45, 0.6), 0.95, 48, -2, 0.5), 1.62, 38, -2, 0.67), 2.15, 28, -2, 0.53), 2.45),
                    2.6, 2.85)),
        outFade(2.8, 3.15)
    ], fx: slash(0.95, 44, -6, CUT_V, 'ch_cheese', 2).concat(slash(1.62, 34, -6, CUT_V, 'ch_cheese', 2),
                                                             slash(2.15, 24, -6, CUT_V, 'ch_cheese', 3)) };

    // mảnh tách khỏi thân lần lượt rồi ngả thành quạt (cà chua / hành): thân neo mép phải ngắn dần, mảnh bật ra ở mép trái
    function fanSlice(id, f, i, t, xe, yb, s, fan, tEnd) {
        return { id: id + i, f: f, z: 10 + i, k: [{ t: 0, o: 0, x: xe, y: yb, sx: s * 0.15, sy: s, r: 0 }, { t: t - 0.01, o: 0 },
            { t: t, o: 255, e: 'h' }, { t: t + 0.14, x: fan[0], y: fan[1] + 14, sx: s, sy: s, r: fan[2] * 1.6, e: 'o' },
            { t: t + 0.26, y: fan[1], r: fan[2], sy: s * 0.86, e: 'q' }, { t: t + 0.38, sy: s, e: 'b' }].concat(gone(tEnd, tEnd + 0.28)) };
    }
    // chuỗi nhát lia chéo ở các x tại các mốc ts (sau khoá pre), y = điểm cắt
    function chops(pre, xs, ts, y) {
        var k = pre.slice();
        for (var i = 0; i < ts.length; i++) swing(k, ts[i], xs[i], y, i ? ts[i] - ts[i - 1] : 0.45);
        return k;
    }

    /* cà chua (3,23 s; anh 17/11 "cà chua cần mô phỏng giống thật", hình Codex kit15): như người đứng bên kia quầy thái —
       dao nằm ngang mặt lưỡi quay ra người xem, đứng SAU lớp trước của quả, CƯA dọc lưỡi trong lúc ấn xuống (chỉ thấy mũi +
       cán thò hai bên, lưỡi khuất trong quả; nước đỏ rỉ hai mép theo nhát); tới thớt thì lát trước NGÃ về phía người xem
       (lát dựng -> nằm ép dẹt, nảy nhẹ, nước bắn), quả còn lại lộ mặt cắt to dần (cắt sâu vào giữa quả). 3 lát xếp quạt
       trước quả, phần cuống còn lại dẹp sang bên; quạt lát = thành phẩm */
    var TM = { wy: 6, cy: -6.5, top: 50, bot: -54, x: 4, amp: 12, n: 4, cut: [[0.64, 1.1], [1.28, 1.74], [1.92, 2.38]],
               face: [0.78, 0.9, 0.97], land: [[-30, -60, -5], [-4, -65, 1], [22, -70, 6]], flat: 0.72 };
    function tomParts() {
        var kn = [{ t: 0, o: 0, x: 120, y: 72, r: 12, f: 'kn_knife' }, { t: 0.4, o: 0 }, { t: 0.52, o: 255 },
                  { t: 0.62, x: TM.x, y: TM.top, r: -4, e: 'o' }];
        var face = [{ t: 0, o: 0, x: 0, y: TM.cy, s: TM.face[0] }], sl = [], fx = [], i, j;
        for (i = 0; i < 3; i++) {
            var c0 = TM.cut[i][0], c1 = TM.cut[i][1], L = TM.land[i], f0 = i ? TM.face[i - 1] : 1;
            sawDown(kn, c0, c1, TM.x, TM.top, TM.bot, TM.n, TM.amp, -4);
            kn.push({ t: c1 + 0.16, x: TM.x, y: TM.top, e: 'o' });
            for (j = 1; j <= TM.n; j++) {
                var u = j / TM.n, y = TM.top + (TM.bot - TM.top) * u;
                if (y < 40 && y > -50) fx.push({ t: c0 + (c1 - c0) * u, k: 'spray', f: 'fx_drop', n: 1, x: j % 2 ? -48 : 47, y: y, r: 24,
                                                 h: 14, fall: 16, d: 0.38, k0: 0.32, abs: true, col: 'juice' });
            }
            if (i === 0) face.push({ t: c1 - 0.01, o: 0 }, { t: c1, o: 255, e: 'h' });
            else face.push({ t: c1 - 0.01, s: TM.face[i - 1] }, { t: c1, s: TM.face[i], e: 'h' });
            // lát trước: lúc tách dựng đứng cỡ mặt cắt trước nó (pc_tm_flat ép dọc thành tròn), ngã về phía người xem
            var sx0 = f0 * 0.9, sy0 = f0 * 1.53;
            sl.push({ id: 'sl' + i, f: 'pc_tm_flat', z: 10 + i, k: [{ t: 0, o: 0, x: 0, y: TM.cy, sx: sx0, sy: sy0, r: 0 }, { t: c1 - 0.01, o: 0 },
                { t: c1, o: 255, e: 'h' }, { t: c1 + 0.05, y: TM.cy + 2, sy: sy0 * 0.96, e: 'o' },
                { t: c1 + 0.2, x: L[0], y: L[1], sx: TM.flat, sy: TM.flat, r: L[2], e: 'q' }, { t: c1 + 0.26, sy: TM.flat * 0.82, e: 'o' },
                { t: c1 + 0.36, sy: TM.flat, e: 'b' }].concat(gone(2.88, 3.12)) });
            fx.push({ t: c1 + 0.2, k: 'shot', f: 'pc_tm_juice', x: L[0], y: L[1] + 2, k0: 0.22, k1: 0.4, d: 0.3, fade: 0.5, op: 220, z: 7 },
                    { t: c1 + 0.2, k: 'spray', f: 'fx_drop', n: 2, x: L[0], y: L[1], r: 40, h: 18, fall: 10, d: 0.35, k0: 0.3, abs: true,
                      col: 'juice' });
        }
        kn.push({ t: 2.6, o: 255 }, { t: 2.8, x: 128, y: 84, r: 14, o: 0, e: 'io' });
        face.push({ t: 2.6, x: 0, y: TM.cy, o: 255 }, { t: 2.85, x: 30, y: TM.cy + 12, o: 0, e: 'io' });
        var whole = shiftY(drop(80), TM.wy).concat([{ t: 2.6, x: 0, y: TM.wy, o: 255 }, { t: 2.85, x: 30, y: TM.wy + 12, o: 0, e: 'io' }]);
        // nhát đầu đè nhẹ quả (ấn dao)
        whole.push({ t: TM.cut[0][0], sy: 1 }, { t: TM.cut[0][1] - 0.1, sy: 0.975, e: 'io' }, { t: TM.cut[0][1] + 0.1, sy: 1, e: 'b' });
        return { kn: kn, face: face, sl: sl, whole: whole, fx: fx };
    }
    var TO = tomParts();
    S.tomato = { len: 3.23, parts: [
        { id: 'whole', f: 'pc_tm_whole', z: 4, k: TO.whole },
        { id: 'face', f: 'pc_tm_face', z: 5, k: TO.face },
        knifeZ(TO.kn, 3)
    ].concat(TO.sl, [outFade(2.85, 3.15)]), fx: TO.fx };

    /* xà lách (3,33 s gốc cut_lettuce; anh 21/11 "rau chỉ 1 action dao nên nhanh quá"): rơi; 3 nhát: 0,95 vạt bên trái +
       1,45 vạt bên phải (mỗi nhát 2 lá ngoài bật ra, búp rung + nhỏ dần), 1,95 nhát bổ giữa: búp tách thành lõi (mờ
       2,22-2,38) + 2 lá cuối; lá đáp nảy nằm xuống; lá = thành phẩm */
    var LT = { cut: [[0.95, -26], [1.45, 26], [1.95, 0]], shrink: [0.93, 0.86] };
    function leaf(i, f, tg, t0, x0) {
        return { id: 'lf' + i, f: f, z: 10 + i, k: [{ t: 0, o: 0, x: x0 || 0, y: 0, s: 0.3, r: 0 }, { t: t0 - 0.01, o: 0 },
            { t: t0, o: 255, e: 'h' }, { t: t0 + 0.2, x: tg[0] * 1.25, y: tg[1] + 30, r: tg[2] * 1.8, s: tg[3], e: 'o' },
            { t: t0 + 0.4, x: tg[0], y: tg[1], r: tg[2], e: 'q' }, { t: t0 + 0.48, sx: tg[3] * 1.08, sy: tg[3] * 0.82, e: 'o' },
            { t: t0 + 0.6, sx: tg[3], sy: tg[3], e: 'b' }].concat(gone(2.85, 3.12)) };
    }
    function letWhole() {
        var k = drop(80), i;
        for (i = 0; i < 2; i++) {                            // nhát vạt: búp lún + nảy, nhỏ dần vì mất lá ngoài
            var t = LT.cut[i][0], s0 = i ? LT.shrink[0] : 1, s1 = LT.shrink[i];
            k.push({ t: t, sx: s0, sy: s0 }, { t: t + 0.04, sx: s0 * 1.06, sy: s0 * 0.88, e: 'o' }, { t: t + 0.2, sx: s1, sy: s1, e: 'b' });
        }
        k.push({ t: LT.cut[2][0] - 0.01, o: 255 }, { t: LT.cut[2][0], o: 0, e: 'h' });
        return k;
    }
    var LTA = LT.cut[0], LTB = LT.cut[1], LTC = LT.cut[2];
    S.lettuce = { len: 3.33, parts: [
        { id: 'whole', f: '@in', base: 'in', k: letWhole() },
        { id: 'core', f: 'pc_let_core', z: 4, k: [{ t: 0, o: 0, y: -30, s: 1 }, { t: LTC[0] - 0.01, o: 0 }, { t: LTC[0], o: 255, e: 'h' },
            { t: LTC[0] + 0.27, o: 255, s: 1 }, { t: LTC[0] + 0.43, o: 0, s: 0.7 }] },
        leaf(3, 'pc_let_leaf2', [-46, 4, -36, 0.55], LTA[0], LTA[1]), leaf(0, 'pc_let_leaf1', [-38, -18, -20, 0.62], LTA[0], LTA[1]),
        leaf(4, 'pc_let_leaf1', [40, 2, 30, 0.55], LTB[0], LTB[1]), leaf(1, 'pc_let_leaf2', [36, -20, 18, 0.66], LTB[0], LTB[1]),
        leaf(2, 'pc_let_leaf1', [-8, -30, 4, 0.7], LTC[0]), leaf(5, 'pc_let_leaf2', [6, -6, -6, 0.6], LTC[0]),
        knife(knOut(rest(swing(swing(swing(knIn(0.45, 0.6), LTA[0], LTA[1], 0, 0.5), LTB[0], LTB[1], 0, 0.5), LTC[0], LTC[1], 0, 0.5, true),
                         2.3), 2.45, 2.7)),
        outFade(2.8, 3.15)
    ], fx: slash(LTA[0], LTA[1], 0, CUT_V, 'ch_lettuce', 3, true).concat(slash(LTB[0], LTB[1], 0, CUT_V, 'ch_lettuce', 3, true),
        slash(LTC[0], LTC[1], 0, CUT_V, 'ch_lettuce', 5, true),
        [{ t: LTC[0], k: 'burst', f: 'ch_lettuce', n: 4, x: 0, y: 10, r: 70, up: 20, d: 0.45, k0: 0.8, spin: 200 }]) };

    /* hành tím (4,67 s gốc cut_onion): rơi; 0,77 / 1,25 hai nhát vạt dọc hai bên: vỏ khô bong ra rơi xuống (hành trần +
       chỏm + rễ lộ ra); 1,75 chém ngang chỏm văng lên; 2,30 chém ngang rễ văng xuống; 3,0 / 3,25 / 3,5 dao đứng chặt, khoanh
       hành bật ra ngả quạt; khoanh = thành phẩm */
    S.onion = { len: 4.67, parts: [
        { id: 'whole', f: '@in', base: 'in', z: 8, k: drop(80, [{ t: 0.76, o: 255 }, { t: 0.77, o: 150, e: 'h' }, { t: 1.24, o: 150 }, { t: 1.25, o: 0, e: 'h' }]) },
        { id: 'peel', f: 'pc_oni_peel', ax: 1, ay: 0.5, z: 4, k: [{ t: 0, o: 0, x: 48.5, y: -4, sx: 1 }, { t: 0.76, o: 0 }, { t: 0.77, o: 255, e: 'h' },
            { t: 3.0, sx: 1 }, { t: 3.01, sx: 0.66, e: 'h' }, { t: 3.25, sx: 0.66 }, { t: 3.26, sx: 0.33, e: 'h' }, { t: 3.5, sx: 0.33, o: 255 },
            { t: 3.51, sx: 0.01, o: 0, e: 'h' }] },
        { id: 'cap', f: 'pc_oni_cap', z: 5, k: [{ t: 0, o: 0, x: 0, y: 46, r: 0 }, { t: 0.76, o: 0 }, { t: 0.77, o: 255, e: 'h' }, { t: 1.75, x: 0, y: 46, r: 0 },
            { t: 1.92, x: 22, y: 84, r: 60, e: 'o' }, { t: 2.2, x: 66, y: 74, r: 170, o: 0, e: 'i' }] },
        { id: 'root', f: 'pc_oni_root', z: 5, k: [{ t: 0, o: 0, x: 0, y: -54, r: 0 }, { t: 0.76, o: 0 }, { t: 0.77, o: 255, e: 'h' }, { t: 2.3, x: 0, y: -54, r: 0 },
            { t: 2.45, x: -34, y: -40, r: -60, e: 'o' }, { t: 2.75, x: -76, y: -64, r: -160, o: 0, e: 'i' }] },
        { id: 'skinL', f: 'pc_oni_skin', z: 9, k: [{ t: 0, o: 0, x: -34, y: 0, r: 0, sx: 0.8, sy: 0.8 }, { t: 0.76, o: 0 }, { t: 0.77, o: 255, e: 'h' },
            { t: 0.95, x: -66, y: 18, r: -40, e: 'o' }, { t: 1.35, x: -96, y: -50, r: -110, o: 0, e: 'i' }] },
        { id: 'skinR', f: 'pc_oni_skin', z: 9, k: [{ t: 0, o: 0, x: 34, y: 0, r: 0, sx: -0.8, sy: 0.8 }, { t: 1.24, o: 0 }, { t: 1.25, o: 255, e: 'h' },
            { t: 1.43, x: 66, y: 18, r: 40, e: 'o' }, { t: 1.83, x: 96, y: -50, r: 110, o: 0, e: 'i' }] },
        fanSlice('rg', 'pc_oni_ring', 0, 3.0, -48, -4, 0.52, [-40, -22, -15], 4.2),
        fanSlice('rg', 'pc_oni_ring', 1, 3.25, -16, -4, 0.52, [-12, -28, 0], 4.2),
        fanSlice('rg', 'pc_oni_ring', 2, 3.5, 16, -4, 0.52, [18, -34, 12], 4.2),
        knife(knOut(rest(chops(rest(sweep(sweep(swing(swing(knIn(0.4, 0.55), 0.77, -44, 0, 0.5), 1.25, 44, 0, 0.48), 1.75, 46, 108, -92, 0.12),
                                           2.3, -48, 108, -92, 0.14), 2.7), [-46, -16, 16], [3.0, 3.25, 3.5], -4), 3.75), 3.8, 4.05)),
        outFade(4.2, 4.6)
    // vạt vỏ / cắt chỏm / rễ chỉ rỉ nước (vụn khoanh hành chỉ khi thái khoanh)
    ], fx: slash(0.77, -44, 0, CUT_V, null, 0, true).concat(slash(1.25, 44, 0, CUT_V, null, 0, true),
            slash(1.75, 0, 44, CUT_H, null, 0, true), slash(2.3, 0, -46, CUT_H, null, 0, true),
            slash(3.0, -46, -8, CUT_V, 'ch_onion', 2, true), slash(3.25, -16, -8, CUT_V, 'ch_onion', 2, true),
            slash(3.5, 16, -8, CUT_V, 'ch_onion', 3, true)) };

    /* hẹ (5,33 s gốc cut_spring_onion): rơi; 1,10 chém ngang chân bó: gốc + nơ văng đi; bó hẹ ngả nằm ngang (ngọn sang
       phải); 1,9-2,95 tám nhát dao lướt từ đầu cắt sang ngọn, bó ngắn dần, đống hẹ thái (thành phẩm) lớn dần; 3,3 ngọn còn
       lại gom vào đống */
    function chiveParts() {
        var body = [{ t: 0, o: 0, x: 0, y: 63, r: 0, sx: 1, sy: 1 }, { t: 1.09, o: 0 }, { t: 1.1, o: 255, e: 'h' }, { t: 1.25, x: 0, y: 63, r: 0 },
                    { t: 1.62, x: 52, y: -20, r: 90, e: 'q' }, { t: 1.7, sx: 0.84, e: 'o' }, { t: 1.8, sx: 1, e: 'b' }];
        var heap = [{ t: 0, o: 0, x: -44, y: -8, s: 0.2 }, { t: 1.89, o: 0 }, { t: 1.9, o: 255, e: 'h' }];
        var kn = rest(sweep(knIn(0.55, 0.72), 1.1, -12, 104, -92, 0.12), 1.55);
        var fx = slash(1.1, 0, -12, 0, 'ch_chive', 2, true);
        for (var i = 0; i < 8; i++) {
            var t = 1.9 + i * 0.15, sy = 1 - (i + 1) / 9, cx = 52 - 102 * sy;
            body.push({ t: t - 0.005, sy: 1 - i / 9 }, { t: t, sy: sy, e: 'h' });
            heap.push({ t: t + 0.06, s: 0.2 + 0.7 * (i + 1) / 8, x: -44 + 30 * (i + 1) / 8, e: 'b' });
            swing(kn, t, cx, -4, i ? 0.15 : 0.35);
            fx.push({ t: t, k: 'spray', f: 'ch_chive', n: 2, x: cx - 6, y: -20, r: 40, h: 26, fall: 8, d: 0.35, k0: 0.8, spin: 160 });
        }
        body.push({ t: 3.2, sy: 1 / 9, o: 255 }, { t: 3.4, sy: 0.01, o: 0, e: 'i' });
        heap.push({ t: 3.3, s: 0.9 }, { t: 3.45, s: 1.06, x: 0, y: 0, e: 'o' }, { t: 3.6, s: 1, e: 'b' });
        knOut(rest(kn, 3.15), 3.2, 3.4);
        fx.push({ t: 3.4, k: 'burst', f: 'fx_star4', n: 4, x: 0, y: 0, r: 60, d: 0.4, k0: 0.25, k1: 0.05, abs: true, glow: true });
        return { body: body, heap: heap, kn: kn, fx: fx };
    }
    var CV = chiveParts();
    S.chive = { len: 5.33, parts: [
        { id: 'whole', f: '@in', base: 'in', k: drop(80, [{ t: 1.09, o: 255 }, { t: 1.1, o: 0, e: 'h' }]) },
        { id: 'root', f: 'pc_chv_root', z: 3, k: [{ t: 0, o: 0, x: 0, y: -31, r: 0 }, { t: 1.09, o: 0 }, { t: 1.1, o: 255, e: 'h' },
            { t: 1.3, x: -40, y: -10, r: -50, e: 'o' }, { t: 1.7, x: -84, y: -56, r: -140, o: 0, e: 'i' }] },
        { id: 'body', f: 'pc_chv_body', ax: 0.5, ay: 1, z: 4, k: CV.body },
        { id: 'out', f: '@out', base: 'out', z: 6, k: CV.heap },
        knife(CV.kn)
    ], fx: CV.fx };

    /* khoai tây (9 s; anh 17/11 "thao tác gọt khoai tây rồi bổ khoai tây", hình Codex kit15): rơi; 0,5-0,9 củ (icon đứng có
       mầm) ngả nằm; GỌT 6 nhát 1,0-4,2: mép dao áp sát mặt trên củ, lưỡi xoay theo tiếp tuyến, lạng dọc theo mặt củ từ trái
       sang phải (kéo về phía cán), cuối nhát vỏ xoắn bật ra rơi khỏi thớt; vỏ mất dần (sống -> gọt nửa -> gọt xong), giữa
       chừng xoay củ trở mặt (lật ngang); rồi 3 nhát CƯA xuống (dao sau món như cà chua): bổ đôi (2 nửa ngả ra lộ mặt cắt) ->
       thái lát -> thái que (nước bột bắn); đống que = thành phẩm */
    var PO = { cy: -23.5, a: 59, b: 38.5, peel: [1.0, 1.55, 2.1, 2.75, 3.3, 3.85], sw: 0.28, flip: [2.48, 2.66],
               cuts: [[4.55, 5.15], [5.55, 6.15], [6.55, 7.15]], hl: [-27.6, 0.6], hr: [28.7, -0.8], hy: -20 };
    function poTop(x) { return PO.cy + PO.b * Math.sqrt(Math.max(0, 1 - x * x / (PO.a * PO.a))); }
    function poAng(x) {
        var u = Math.max(0.08, Math.sqrt(Math.max(0, 1 - x * x / (PO.a * PO.a))));
        return Math.atan(PO.b * x / (PO.a * PO.a * u)) * 180 / Math.PI;
    }
    function potParts() {
        var i, j, fx = [];
        // củ icon đứng ngả nằm (mầm sang trái) rồi hoà sang củ nằm kit15
        var icon = drop(80, [{ t: 0.5, x: 0, y: 0, r: 0 }, { t: 0.78, x: -4, y: -12.5, r: -90, e: 'q' }, { t: 0.78, o: 255 }, { t: 0.9, o: 0 }]);
        // chuyển động chung của củ nằm: lắc nhẹ theo nhát gọt, lật ngang (sx 1 -> -1) giữa chừng, nảy khi đáp
        var mv = [{ t: 0, x: 0, y: PO.cy, r: 0, sx: 1, sy: 1 }, { t: 0.78, sx: 1.08, sy: 0.88 }, { t: 0.92, sx: 1, sy: 1, e: 'b' }];
        for (i = 0; i < PO.peel.length; i++) mv.push({ t: PO.peel[i] + PO.sw * 0.5, r: i % 2 ? 3 : -3, e: 'io' });
        // lật = xoay củ quanh trục dọc: giữa chừng nhìn đầu củ (hẹp ~0,6), không biến mất
        var fm = (PO.flip[0] + PO.flip[1]) / 2;
        mv.push({ t: PO.flip[0], r: 0, sx: 1, y: PO.cy }, { t: fm, sx: 0.6, y: PO.cy + 8, e: 'i' }, { t: fm + 0.005, sx: -0.6, e: 'h' },
                { t: PO.flip[1], sx: -1, y: PO.cy, e: 'o' }, { t: PO.flip[1] + 0.08, sy: 0.9, e: 'o' }, { t: PO.flip[1] + 0.18, sy: 1, e: 'b' },
                { t: 4.2, r: 0, sx: -1 });
        function layer(ok) { return mv.concat(ok); }
        var raw = layer([{ t: 0, o: 0 }, { t: 0.78, o: 0 }, { t: 0.86, o: 255 }, { t: 2.44, o: 255 }, { t: 2.45, o: 0, e: 'h' }]);
        var half = layer([{ t: 0, o: 0 }, { t: 1.0 + PO.sw, o: 0 }, { t: 1.0 + PO.sw + 0.08, o: 90 }, { t: 1.55 + PO.sw + 0.08, o: 175 },
                          { t: 2.1 + PO.sw + 0.08, o: 255 }, { t: 3.85 + PO.sw + 0.08, o: 255 }, { t: 3.85 + PO.sw + 0.09, o: 0, e: 'h' }]);
        var peeled = layer([{ t: 0, o: 0 }, { t: 2.75 + PO.sw, o: 0 }, { t: 2.75 + PO.sw + 0.08, o: 90 }, { t: 3.3 + PO.sw + 0.08, o: 175 },
                            { t: 3.85 + PO.sw + 0.08, o: 255 }, { t: PO.cuts[0][1], o: 255 }, { t: PO.cuts[0][1] + 0.01, o: 0, e: 'h' }]);
        // dao: gọt (mép lưỡi áp mặt trên củ, xoay theo tiếp tuyến, lạng trái -> phải), rồi cưa xuống
        // vào: hiện bên phải trên cao rồi vòng lên trên củ tới đầu nhát 1 (nhấc cao, không lướt theo mũi)
        var kn = [{ t: 0, o: 0, x: 110, y: 60, r: 10, f: 'kn_knife' }, { t: 0.66, o: 0, x: 110, y: 60 }, { t: 0.78, o: 255 },
                  { t: 0.86, x: 30, y: 70, r: -12, e: 'o' }];
        for (i = 0; i < PO.peel.length; i++) {
            var t = PO.peel[i], x0 = -38 + (i % 2) * 6, x1 = 42, N = 5;
            // giữa 2 nhát: nhấc cao vòng về đầu nhát (giữa đường cao hơn mặt củ 34)
            if (i && i !== 3) kn.push({ t: t - 0.15, x: 4, y: poTop(0) + 34, r: -8, e: 'io' });
            kn.push({ t: t - 0.08, x: x0 - 8, y: poTop(x0) + 12, r: poAng(x0) - 6, e: 'io' }, { t: t, x: x0, y: poTop(x0) - 2, r: poAng(x0), e: 'o' });
            for (j = 1; j <= N; j++) {
                var xx = x0 + (x1 - x0) * j / N;
                kn.push({ t: t + PO.sw * j / N, x: xx, y: poTop(xx) - 2, r: poAng(xx) });
            }
            kn.push({ t: t + PO.sw + 0.06, x: x1 + 14, y: poTop(x1) + 14, r: poAng(x1) - 12, e: 'o' });
            if (i === 2) kn.push({ t: PO.flip[1], x: 30, y: poTop(0) + 40, r: -6, e: 'io' });   // chờ lật củ
            fx.push({ t: t + PO.sw - 0.02, k: 'shot', f: 'pc_po_curl' + (i % 3 + 1), x: x1 + 4, y: poTop(x1) + 6, dx: 48 + i * 5, dy: -78,
                      h: 30, d: 0.62, k0: 0.7, k1: 0.62, rot: 240, fade: 0.55, z: 7 },
                    { t: t + PO.sw * 0.5, k: 'spray', f: 'sx_crumbs', n: 1, x: 0, y: poTop(0), r: 30, h: 16, fall: 10, d: 0.3, k0: 0.22,
                      abs: true, col: [200, 140, 70] });
        }
        // 3 nhát cưa: bổ đôi / thái lát / thái que
        var top = [poTop(0) + 6, PO.hy + 44, PO.hy + 44], bot = -60;
        for (i = 0; i < 3; i++) {
            var c0 = PO.cuts[i][0], c1 = PO.cuts[i][1];
            kn.push({ t: c0 - 0.22, x: 6, y: top[i], r: -3, sx: 1, e: 'io' });
            sawDown(kn, c0, c1, 6, top[i], bot, 5, 12, -3);
            kn.push({ t: c1 + 0.15, x: 6, y: top[Math.min(2, i + 1)], e: 'o' });
            for (j = 1; j <= 5; j++) fx.push({ t: c0 + (c1 - c0) * j / 5, k: 'spray', f: 'fx_drop', n: 1, x: j % 2 ? -56 : 56,
                                                y: top[i] + (bot - top[i]) * j / 5, r: 20, h: 12, fall: 14, d: 0.32, k0: 0.26, abs: true,
                                                col: [250, 246, 225] });
            fx.push(i < 2 ? { t: c1, k: 'spray', f: 'sx_crumbs', n: 3, x: 0, y: -40, r: 60, h: 22, fall: 10, d: 0.4, k0: 0.3, abs: true,
                              col: [250, 232, 160] }
                          : { t: c1, k: 'spray', f: 'ch_potato', n: 3, x: 0, y: -30, r: 64, h: 26, fall: 12, d: 0.42, k0: 0.55, spin: 200 });
        }
        fx.push({ t: PO.cuts[2][1], k: 'shot', f: 'pc_po_starch', x: 0, y: -16, k0: 0.35, k1: 0.62, d: 0.32, fade: 0.5, op: 230, z: 7 });
        kn.push({ t: 7.45, o: 255 }, { t: 7.7, x: 128, y: 60, r: 14, o: 0, e: 'io' });
        // 2 nửa: lúc tách sát nhau nghiêng vào nhau, ngả ra hai bên (lộ mặt cắt); nhát 2 thành lát
        var c = PO.cuts;
        function halfK(d, rr) {
            return [{ t: 0, o: 0, x: d[0] * 0.55, y: PO.hy + d[1], r: rr, s: 1 }, { t: c[0][1] - 0.01, o: 0 }, { t: c[0][1], o: 255, e: 'h' },
                    { t: c[0][1] + 0.26, x: d[0], y: PO.hy + d[1], r: 0, e: 'b' }, { t: c[1][1] - 0.01, o: 255 }, { t: c[1][1] + 0.05, o: 0 }];
        }
        function pop(t0, t1, y) {
            return [{ t: 0, o: 0, x: 0, y: y, s: 0.9 }, { t: t0 - 0.01, o: 0 }, { t: t0, o: 255, e: 'h' }, { t: t0 + 0.12, s: 1.05, e: 'o' },
                    { t: t0 + 0.26, s: 1, e: 'b' }].concat(t1 ? [{ t: t1 - 0.01, o: 255 }, { t: t1 + 0.05, o: 0 }] : gone(8.1, 8.6));
        }
        return { icon: icon, raw: raw, half: half, peeled: peeled, kn: kn, fx: fx, hl: halfK(PO.hl, 12), hr: halfK(PO.hr, -12),
                 slabs: pop(c[1][1], c[2][1], -22.5), sticks: pop(c[2][1], 0, -10) };
    }
    var PT = potParts();
    S.potato = { len: 9.0, parts: [
        { id: 'icon', f: '@in', base: 'in', z: 7, k: PT.icon },
        { id: 'raw', f: 'pc_po_raw', z: 4, k: PT.raw },
        { id: 'half', f: 'pc_po_half', z: 5, k: PT.half },
        { id: 'peeled', f: 'pc_po_peeled', z: 6, k: PT.peeled },
        { id: 'hl', f: 'pc_po_hl', z: 8, k: PT.hl },
        { id: 'hr', f: 'pc_po_hr', z: 8, k: PT.hr },
        { id: 'slabs', f: 'pc_po_slabs', z: 8, k: PT.slabs },
        { id: 'sticks', f: 'pc_po_sticks', z: 9, k: PT.sticks },
        knifeZ(PT.kn, 3),
        outFade(8.05, 8.6)
    ], fx: PT.fx };

    /* trứng (vỉ 6 s gốc cook_egg_p1 + p2): lăn vào từ phải (0-1,0), nhảy lên trên vỉ, gõ 2 lần (1,23 nứt / 1,5), 1,77 tách
       hai nửa vỏ (nửa trên lệch trái, nửa dưới lệch phải, rồi văng đi), lòng trứng nhỏ giọt rơi xuống (1,77-2,47), đáp
       loang ra (2,47-2,87) thành trứng sống trên vỉ; p2 3,33-6: xèo + khói, sống -> ốp la (thành phẩm) */
    S.egg = { len: 6.0, place: 'ch_egg_raw', parts: [
        { id: 'egg', f: '@in', z: 6, k: [{ t: 0, o: 0, x: 150, y: 36, r: 0, s: 1 }, { t: 0.08, o: 255 }, { t: 1.0, x: 14, r: -380, e: 'o' },
            { t: 1.12, x: 4, y: 92, r: -372, e: 'o' }, { t: 1.2, y: 84, r: -366 }, { t: 1.23, r: -376, e: 'q' }, { t: 1.23, f: '@in' }, { t: 1.24, f: 'pc_egg_crack' },
            { t: 1.36, y: 94, r: -360, e: 'o' }, { t: 1.47, y: 86, e: 'i' }, { t: 1.5, r: -350, e: 'q' }, { t: 1.62, y: 96, r: -360, e: 'o' },
            { t: 1.76, o: 255 }, { t: 1.77, o: 0, e: 'h' }] },
        { id: 'top', f: 'pc_egg_top', z: 7, k: [{ t: 0, o: 0, x: 0, y: 115, r: 0 }, { t: 1.76, o: 0 }, { t: 1.77, o: 255, e: 'h' },
            { t: 2.07, x: -40, y: 132, r: -34, e: 'o' }, { t: 2.3, x: -44, y: 136, r: -36 }, { t: 2.62, x: -110, y: 110, r: -120, o: 0, e: 'i' }] },
        { id: 'bot', f: 'pc_egg_bot', z: 7, k: [{ t: 0, o: 0, x: 0, y: 70, r: 0 }, { t: 1.76, o: 0 }, { t: 1.77, o: 255, e: 'h' },
            { t: 2.07, x: 42, y: 104, r: 32, e: 'o' }, { t: 2.3, x: 46, y: 108, r: 34 }, { t: 2.62, x: 112, y: 84, r: 120, o: 0, e: 'i' }] },
        { id: 'drip', f: 'pc_egg_drip', ax: 0.5, ay: 0.85, z: 5, k: [{ t: 0, o: 0, x: 0, y: 92, sx: 0.5, sy: 0.3 }, { t: 1.76, o: 0 }, { t: 1.77, o: 255, e: 'h' },
            { t: 2.1, y: 84, sx: 0.66, sy: 0.72, e: 'o' }, { t: 2.47, y: 36, sx: 0.6, sy: 0.9, e: 'q' }, { t: 2.48, o: 0, e: 'h' }] },
        { id: 'pud', f: 'pc_egg_raw', z: 4, k: [{ t: 0, o: 0, x: 0, y: 4, sx: 0.4, sy: 0.5 }, { t: 2.47, o: 0 }, { t: 2.48, o: 255, e: 'h' },
            { t: 2.66, sx: 1.12, sy: 0.92, e: 'o' }, { t: 2.87, sx: 1.04, sy: 0.96, e: 'b' }, { t: 2.95, o: 255 }, { t: 3.2, o: 0, e: 'io' }] },
        { id: 'raw', f: 'ch_egg_raw', base: 'in', z: 3, k: [{ t: 0, o: 0 }, { t: 2.9, o: 0 }, { t: 3.15, o: 255, e: 'io' }, { t: 4.7, o: 255 },
            { t: 5.4, o: 0, e: 'io' }] },
        { id: 'out', f: '@out', base: 'out', z: 4, k: [{ t: 0, o: 0 }, { t: 3.6, o: 0 }, { t: 5.2, o: 255, e: 'io' }] }
    ], fx: [{ t: 1.24, k: 'burst', f: 'fx_spark', n: 3, x: -10, y: 70, r: 26, d: 0.25, k0: 0.3, k1: 0.1, abs: true, glow: true },
            { t: 1.5, k: 'burst', f: 'fx_spark', n: 2, x: 10, y: 70, r: 22, d: 0.22, k0: 0.26, k1: 0.1, abs: true, glow: true },
            { t: 1.77, k: 'spray', f: 'pc_egg_bits', n: 2, x: 0, y: 96, r: 60, h: 30, fall: 40, d: 0.45, k0: 0.7, spin: 220 },
            { t: 2.48, k: 'shot', f: 'pc_egg_sizzle', x: 0, y: 14, dy: 16, d: 0.35, k0: 0.6, k1: 1.0, fade: 0.4 },
            { t: 2.48, k: 'spray', f: ['fx_drop', 'fx_drops', 'fx_drop'], n: 6, x: 0, y: 4, r: 100, h: 60, fall: 18, d: 0.5, k0: 0.4, spin: 0, abs: true },
            { t: 2.6, t1: 5.9, every: 0.34, k: 'shot', f: 'fx_wisp', x: 0, jx: 44, y: 28, dy: 110, d: 1.0, k0: 0.45, k1: 0.95, op: 180, fade: 0.35, abs: true },
            { t: 2.6, t1: 5.9, every: 0.15, k: 'shot', f: ['fx_drop', 'fx_drops'], x: 0, jx: 54, y: 6, h: 40, dy: -6, d: 0.36, k0: 0.3, fade: 0.7, abs: true }] };

    /* thịt bò (vỉ; gốc cook_beef_p1..p4): miếng sống rơi (giấy gói văng), xèo + khói, mép xém dần (lớp it_patty_h đè lên);
       1,77 hất lật: nảy lên, dẹt như xoay quanh trục ngang, qua đỉnh đổi mặt chín (thành phẩm) rơi xuống xèo lại; khói */
    S.meat = { len: 5.43, place: 'ch_patty_raw', parts: [
        { id: 'raw', f: 'ch_patty_raw', base: 'in', z: 2, k: drop(70, [{ t: 1.77, y: 0, sy: 1 }, { t: 2.12, y: 62, sy: 0.1, e: 'o' }, { t: 2.13, o: 0, e: 'h' }]) },
        { id: 'half', f: 'it_patty_h', base: 'in', z: 3, k: [{ t: 0, o: 0, y: 0, sy: 1 }, { t: 0.6, o: 0 }, { t: 1.6, o: 255, e: 'io' }, { t: 1.77, y: 0, sy: 1 },
            { t: 2.12, y: 62, sy: 0.1, e: 'o' }, { t: 2.13, o: 0, e: 'h' }] },
        { id: 'out', f: '@out', base: 'out', z: 4, k: [{ t: 0, o: 0, y: 62, sy: 0.1, sx: 1 }, { t: 2.12, o: 0 }, { t: 2.13, o: 255, e: 'h' },
            { t: 2.5, y: 0, sy: 1, e: 'q' }, { t: 2.56, sx: 1.12, sy: 0.84, e: 'o' }, { t: 2.72, sx: 1, sy: 1, e: 'b' }] }
    ], fx: [{ t: 0.02, k: 'shot', f: 'ch_paper', x: 0, y: 70, dx: 140, dy: -50, h: 40, d: 0.5, k0: 1, k1: 0.8, rot: 170, fade: 0.5, z: 1 },
            { t: 0.22, k: 'spray', f: ['fx_drop', 'fx_drops', 'fx_drop'], n: 6, x: 0, y: 4, r: 100, h: 66, fall: 18, d: 0.5, k0: 0.42, spin: 0, abs: true },
            { t: 0.3, t1: 5.3, every: 0.32, k: 'shot', f: 'fx_wisp', x: 0, jx: 46, y: 30, dy: 110, d: 1.0, k0: 0.45, k1: 0.95, op: 190, fade: 0.35, abs: true },
            { t: 0.4, t1: 5.3, every: 0.13, k: 'shot', f: ['fx_drop', 'fx_drops'], x: 0, jx: 50, y: 6, h: 44, dy: -6, d: 0.38, k0: 0.32, fade: 0.7, abs: true },
            { t: 2.5, k: 'spray', f: ['fx_drop', 'fx_drops', 'fx_drop'], n: 6, x: 0, y: 4, r: 100, h: 66, fall: 18, d: 0.5, k0: 0.42, spin: 0, abs: true },
            { t: 2.5, k: 'burst', f: 'fx_wisp', n: 3, x: 0, y: 26, r: 40, up: 90, d: 0.9, k0: 0.5, k1: 0.95, op: 200, fade: 0.4, abs: true }] };

    /* gà tẩm bột (bát bột 2,33 s gốc flour_*): miếng sống rơi vào bột; ấn lăn 4 lần (0,23 / 1,03 / 1,40 / 2,00; nugget 6):
       bẹp + lăn nghiêng, bột phụt + bụi; lớp áo bột (thành phẩm) đậm dần 6 -> 29 -> 56 -> 100 % */
    function coat(raw, presses) {
        var tf = [{ t: 0, y: 70, sx: 0.9, sy: 1.12, r: 0 }, { t: 0.2, y: 0, e: 'q' }], fx = [], i;
        for (i = 0; i < presses.length; i++) {
            var t = presses[i], rr = i % 2 ? 12 : -12;
            if (i) tf.push({ t: t - 0.12, y: 16, sx: 0.96, sy: 1.06, r: -rr * 0.5, e: 'o' }, { t: t, y: 0, e: 'q' });
            tf.push({ t: t + 0.04, sx: 1.14, sy: 0.8, r: rr, e: 'o' }, { t: t + 0.2, sx: 1, sy: 1, r: 0, e: 'b' });
            fx.push({ t: t, k: 'shot', f: 'fx_flour', x: 0, y: 8, dy: 36, d: 0.6, k0: 0.3, k1: 0.9, op: 240, fade: 0.35, abs: true },
                    { t: t, k: 'spray', f: ['fx_flour_s', 'fx_dust'], n: 3, x: 0, y: 6, r: 70, h: 44, fall: 24, d: 0.55, k0: 0.4, spin: 0, abs: true });
        }
        var op = [{ t: 0, o: 0 }, { t: 0.23, o: 16, e: 'h' }, { t: 0.43, o: 74 }, { t: 1.13, o: 143 }, { t: 2.17, o: 255 }];
        var rk = [{ t: 0, o: 0 }, { t: 0.06, o: 255 }].concat(tf);
        return { len: 2.33, place: raw, parts: [{ id: 'raw', f: raw, base: 'in', z: 2, k: rk },
                                                { id: 'out', f: '@out', base: 'out', z: 3, k: op.concat(tf) }], fx: fx };
    }
    S.breast = coat('ch_breast_raw', [0.23, 1.03, 1.4, 2.0]);
    S.wing = coat('ch_wing_raw', [0.23, 1.03, 1.4, 2.0]);
    S.thigh = coat('ch_thigh_raw', [0.23, 1.03, 1.4, 2.0]);
    S.nugget = coat('ch_nugget_raw', [0.23, 0.6, 1.03, 1.4, 1.75, 2.05]);


    // ── tiệm 2 Crystal Cave + tiệm 3 Lava Peak (17/11; mảnh pr_* / lớp ov_* ở trang bp_cave / bp_lava, tools/bp_shop2.py) ──
    /* trái cây trên thớt (gốc cut_tomato / cut_onion). 24/11 anh: "gọt hoa quả trong map này rất xấu và giả, gọt ra mấy miếng
       bé tí rồi tự nhiên chuyển to", rồi "nát bét, nham nhở" (cũ: bổ đôi, nửa kia ngả ra rồi MỜ dần như ma; nửa còn lại thái
       ra lát ov_<lát> cỡ 0,5 — hình lớp topping, bé tí — xoè quạt; cuối cùng icon thành phẩm 3-4 lát TO hiện đè lên; nước bắn
       lấy màu icon nguyên liệu -> kiwi vỏ nâu bắn nước cam). Nay không bổ đôi, không mảnh nào mờ dần trên thớt:
       - quả rơi; có chỏm (cap) thì CƯA NGANG ở đường cắt cy, chỏm bật lên rồi rơi khỏi mép phải thớt; thân (body: chính icon
         đã cắt chỏm, Codex EDIT, cùng khung icon -> nằm y chỗ quả, đổi frame không giật) ở lại; peel = nhát gọt hai bên (dứa:
         thân đổi sang frame đã gọt ở nhát cuối, vụn vỏ bắn);
       - thái thân thành ĐÚNG số lát của icon thành phẩm: mỗi nhát MỘT lát cỡ thật, giống hệt lát trong icon (pr_<quả>_sl<i>
         tách từ chính icon, bảng SL), bật ra ở chỗ vừa thái (dải mỏng nhìn nghiêng), ngả xuống ĐÚNG Ô của nó trong bố cục
         icon (mở ra mặt lát), bẹp nảy rồi nằm yên; thân ngắn đi đúng một dải mỗi nhát, nhát cuối hết thân. Lát cắt trước
         nằm ô sau cùng, lát sau đè lát trước -> nhát cuối xong = đủ bộ lát = icon (thành phẩm hiện đè lên không đổi hình);
       - ax 'x' = chặt dọc từ phía dir (dâu đứng: lát tim; kiwi / chuối / cam: khoanh), 'y' = cưa ngang từ trên xuống (dứa
         đứng: khoanh tròn); nước bắn màu ruột quả (jc). */
    // Lát trong icon thành phẩm (tools/bp_shop2.py fruit_slices in "SL"): [frame, tâm x, đáy y, rộng, cao] px icon it_<lát>,
    // y lên, tính từ tâm icon; lát 1 = sau cùng (nhát đầu) ... n = trước nhất (nhát cuối); phần tử 6 (nếu có) = bản cắt theo
    // alpha icon (khoanh dứa: icon thấy mặt thớt qua lỗ khoanh trước, lát sau vẽ tròn đủ) -> mờ chéo sang lúc lát cuối đáp
    var SL = {
        straw_sl: [['pr_straw_sl1', -23.5, -16.0, 73, 70], ['pr_straw_sl2', -4.0, -38.0, 80, 81], ['pr_straw_sl3', 20.0, -54.0, 80, 75]],
        kiwi_sl: [['pr_kiwi_sl1', 21.0, -26.0, 78, 78], ['pr_kiwi_sl2', 0.0, -43.0, 84, 86], ['pr_kiwi_sl3', -19.5, -52.0, 81, 82]],
        pine_sl: [['pr_pine_sl1', -15.5, -26.5, 89, 82], ['pr_pine_sl2', 3.0, -45.5, 96, 88, 'pr_pine_sl2c'], ['pr_pine_sl3', 15.5, -55.5, 89, 80]],
        banana_sl: [['pr_banana_sl1', -25.0, -14.5, 70, 67], ['pr_banana_sl2', -9.0, -30.5, 78, 75], ['pr_banana_sl3', 7.5, -40.5, 77, 72],
                    ['pr_banana_sl4', 23.0, -52.5, 74, 68]],
        orange_sl: [['pr_orange_sl1', -22.0, -19.5, 76, 71], ['pr_orange_sl2', -2.5, -32.5, 91, 70], ['pr_orange_sl3', 12.5, -51.5, 95, 76]]
    };
    // lát i: hiện ở giây t ở chỗ vừa thái (tâm đáy xe, yb px nguyên liệu, w 0) là dải mỏng nhìn nghiêng (s0x x s0y cỡ lát),
    // bật nghiêng ra (lx, lr), rồi ngả xuống ô của nó (w 1, px thành phẩm) mở ra mặt lát, đáp bẹp rồi nảy; neo chân lát (ay 0)
    // -> bẹp / nghiêng quanh chỗ chạm thớt; giữ tới tHide (thành phẩm đã hiện đủ, đè kín) rồi mờ 0,12 s DƯỚI thành phẩm (chỉ
    // lộ ở lỗ khoanh dứa / mép Codex lệch icon vài px -> không bật tắt)
    function fruitSlice(L, i, t, xe, yb, s0x, s0y, lx, lr, tHide) {
        var cx = L[1], by = L[2], xm = xe + (cx - xe) * 0.6, ym = Math.max(yb, by) + 10;
        return { id: 'sl' + i, f: L[0], base: 'out', ou: 1, ax: 0.5, ay: 0, z: 2 + i, k: [
            { t: 0, o: 0, x: xe, y: yb, w: 0, sx: s0x, sy: s0y, r: 0 }, { t: t - 0.01, o: 0 },
            { t: t, o: 255, x: xe, y: yb, w: 0, sx: s0x, sy: s0y, r: 0, e: 'h' },     // dáng đầu ĐÚNG lúc hiện (khoá giữ, không nội suy từ 0)
            { t: t + 0.07, x: xe + lx, y: yb + 3, w: 0.05, sx: s0x * 1.2, sy: s0y * 1.2, r: lr, e: 'o' },
            { t: t + 0.19, x: xm, y: ym, w: 0.6, sx: 0.8, sy: 0.85, r: lr * 0.5, e: 'io' },
            { t: t + 0.27, x: cx, y: by, w: 1, sx: 1.07, sy: 0.88, r: 0, e: 'q' },
            { t: t + 0.4, sx: 1, sy: 1, e: 'b' }, { t: tHide, o: 255 }, { t: tHide + 0.12, o: 0 }] };
    }
    // lát có bản cắt L[5]: bản đủ bay / nằm như thường, lúc lát cuối đáp (tSw) mờ dần sang bản cắt nằm ngay dưới (giống hệt trừ
    // chỗ lỗ) -> lỗ khoanh trước chuyển êm sang mặt thớt giống thành phẩm, không nháy lúc thành phẩm hiện
    function fruitSliceC(L, i, t, xe, yb, s0x, s0y, lx, lr, tHide, tSw) {
        var a = fruitSlice(L, i, t, xe, yb, s0x, s0y, lx, lr, tHide), c = fruitSlice(L, i, t, xe, yb, s0x, s0y, lx, lr, tHide), j;
        if (!L[5]) return [a];
        c.id += 'c'; c.f = L[5];
        for (j = 0; j < c.k.length; j++) if (c.k[j].o !== undefined && c.k[j].t < tSw) c.k[j].o = 0;
        c.k.push({ t: tSw, o: 255, e: 'h' });
        a.k = a.k.filter(function (q) { return q.t < tHide; });
        a.k.push({ t: tSw, o: 255 }, { t: tSw + 0.15, o: 0 });
        return [c, a];
    }
    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    // nhát dao trái cây: chớp nhỏ + nước bắn màu RUỘT quả jc (24/11: màu nước trạm = màu icon nguyên liệu -> kiwi vỏ nâu bắn
    // nước cam), giọt sống ngắn + mờ sớm (giọt cũ đậu lì trên lát thành phẩm như vết bẩn)
    function fruitCut(t, x, y, rot, jc) {
        // chỉ fx_juice (hình trắng, nhuộm đúng màu ruột); fx_drop là giọt dầu cam vẽ sẵn -> chuối / dứa bắn giọt cam như dầu
        return slash(t, x, y, rot, null, 0, false).concat([{ t: t, k: 'spray', f: 'fx_juice', n: 3, x: x, y: y, r: 56, h: 40,
                                                            fall: 14, d: 0.3, k0: 0.4, abs: true, col: jc, spin: 0, fade: 0.35 }]);
    }
    /* o: len, tOut, cuts (giây từng nhát = số lát), sl (bảng SL), body (frame thân), bodyBase ('in' = cùng khung icon),
       box [x0, y0, x1, y1] khung HÌNH thân (px nguyên liệu, y lên; tools/bp_shop2.py in "than"), bx / by tâm frame thân, ax,
       dir, jc màu nước; cap + capAt [x, y, k] + cy (đường cưa) + tSplit; peel [các giây] + peeled (frame thân đã gọt) */
    function fruit(o) {
        var P = [], L = SL[o.sl], n = L.length, d = o.dir || 1, B = o.box, ax = o.ax || 'x', jc = o.jc, i, fx = [];
        var tEnd = o.tOut, ts = o.tSplit, fw = o.fw, fh = o.fh, bx = o.bx || 0, by = o.by || 0;
        var ws = (B[2] - B[0]) / n, hs = (B[3] - B[1]) / n, yc = (B[1] + B[3]) / 2;
        var tb = o.cap ? ts : o.cuts[0] - 0.02;               // lúc thân thay quả nguyên (không chỏm: cùng frame, cùng chỗ)
        // quả nguyên -> thân + chỏm (đổi tức thì, không mờ chéo): thân = Codex EDIT chính icon (cùng khung, cùng bóng), chỏm cắt
        // từ chính icon (pr_<quả>_cut) -> trùng từng điểm với quả nguyên; chuối: thân bóc vỏ cùng bóng, vỏ bật ra
        P.push({ id: 'whole', f: '@in', base: 'in', z: 9, k: drop(80, [{ t: tb - 0.01, o: 255 }, { t: tb, o: 0, e: 'h' }]) });
        if (o.cap) {
            var C = o.capAt;
            P.push({ id: 'cap', f: o.cap, z: 12, k: [{ t: 0, o: 0, x: C[0], y: C[1], r: 0, s: C[2] }, { t: ts - 0.01, o: 0 },
                { t: ts, o: 255, x: C[0], y: C[1], r: 0, s: C[2], e: 'h' }, { t: ts + 0.14, x: C[0] + 34, y: C[1] + 24, r: 60, e: 'o' },
                { t: ts + 0.42, x: 104, y: -50, r: 200, s: C[2] * 0.75, o: 255, e: 'q' }, { t: ts + 0.48, o: 0 }] });
        }
        // thân: neo ở mép XA phía thái (ax 'x') / ở ĐÁY (ax 'y'); mỗi nhát ngắn đi đúng một dải
        var xa = d > 0 ? B[2] : B[0], sk = ax === 'x' ? 'sx' : 'sy';
        // khoá thân: ngắn đi mỗi nhát; skin = lớp vỏ của dứa (nằm trên thân đã gọt, mờ dần theo 2 nhát gọt -> vỏ tróc dần, không
        // đổi hình đánh rụp)
        function bodyK(skin) {
            var k = [{ t: 0, o: 0, x: ax === 'x' ? xa : bx, y: ax === 'y' ? B[1] : by, sx: 1, sy: 1, r: 0 }, { t: tb - 0.01, o: 0 },
                     { t: tb, o: 255, e: 'h' }], j;
            if (skin) {
                for (j = 0; j < o.peel.length; j++) {
                    var o0 = j ? Math.round(255 * (1 - j / o.peel.length)) : 255;
                    k.push({ t: o.peel[j], o: o0 }, { t: o.peel[j] + 0.12, o: Math.round(255 * (1 - (j + 1) / o.peel.length)), e: 'o' });
                }
            }
            for (j = 0; j < n; j++) {
                var a0 = { t: o.cuts[j] }, a1 = { t: o.cuts[j] + 0.01, e: 'h' };
                if (!skin) a0.o = 255;
                a0[sk] = 1 - j / n;
                if (j < n - 1) a1[sk] = 1 - (j + 1) / n; else { a1[sk] = 0.01; a1.o = 0; }
                k.push(a0, a1);
            }
            return k;
        }
        var bax = ax === 'x' ? (xa - bx + fw / 2) / fw : 0.5, bay = ax === 'y' ? (B[1] - by + fh / 2) / fh : 0.5;
        P.push({ id: 'body', f: o.peeled || o.body, base: o.bodyBase, ax: bax, ay: bay, z: 10, k: bodyK(false) });
        if (o.peeled) P.push({ id: 'skin', f: o.body, base: o.bodyBase, ax: bax, ay: bay, z: 11, k: bodyK(true) });
        // mặt cắt (ax 'x'): sau mỗi nhát (trừ nhát cuối) mép vừa thái của thân lộ mặt ruột = frame lát kế tiếp ép mỏng (nhìn
        // gần như nghiêng) đứng ở đường cắt, trên thân; nhát sau thay bằng mặt mới (dâu / kiwi / cam / chuối: không còn khúc
        // thân bóp mép chỉ thấy vỏ)
        if (ax === 'x' && n > 1) {
            var fk = [{ t: 0, o: 0, x: 0, y: B[1], w: 0, sx: 0.2, sy: 1, r: 0 }], xp = 0;
            for (i = 0; i < n - 1; i++) {
                var xq = xa - d * (B[2] - B[0] - (i + 1) * ws);
                fk.push({ t: o.cuts[i], x: xp, o: i ? 255 : 0 }, { t: o.cuts[i] + 0.01, x: xq, o: 255, f: L[i + 1][0], e: 'h' });
                xp = xq;
            }
            fk.push({ t: o.cuts[n - 1], x: xp, o: 255 }, { t: o.cuts[n - 1] + 0.01, o: 0, e: 'h' });
            P.push({ id: 'face', f: L[1][0], base: 'out', ou: 1, ax: 0.5, ay: 0, z: 11, k: fk });
        }
        var tSw = o.cuts[n - 1] + 0.27;
        for (i = 0; i < n; i++) {
            if (ax === 'x') {
                P.push.apply(P, fruitSliceC(L[i], i, o.cuts[i], xa - d * (B[2] - B[0] - (i + 0.5) * ws), B[1], clamp(ws / L[i][3], 0.25, 1), 1,
                                            -d * 4, -d * 16, tEnd + 0.35, tSw));
            } else {
                P.push.apply(P, fruitSliceC(L[i], i, o.cuts[i], bx, B[3] - (i + 1) * hs, 1, clamp(hs / L[i][4], 0.2, 1), -6, -10, tEnd + 0.35, tSw));
            }
        }
        // dao (17/11 lượt 2 "dao như đâm": cưa / chặt theo mép lưỡi, không lao theo mũi): vào ở tư thế nghỉ; chỏm = cưa ngang
        // qua ở cy; gọt hai bên (peel); rồi các nhát thái đúng đường ranh từng dải (nhát cuối cắn vào trong mép xa): ax 'x' =
        // chặt dọc, ax 'y' = cưa ngang (giữa hai nhát nhấc dao lên trên đỉnh thân, lùi về phải); nghỉ rồi tắt
        var t0 = o.cap ? ts : o.cuts[0], kn = knIn(t0 - 0.55, t0 - 0.4), last = t0 - 0.5, cs = [];
        if (o.cap) {
            sweep(kn, ts, o.cy, 108, -84, 0.1);     // 20/11: -96 -> mũi dao lòi mép màn ở thớt ngoài cùng trái (tiệm 3)
            fx = fx.concat(fruitCut(ts, 0, o.cy, 0, jc));
            last = ts;
        }
        for (i = 0; i < (o.peel || []).length; i++) {
            cs.push([o.peel[i], i % 2 ? B[2] - 6 : B[0] + 6, yc]);
            // dải vỏ bay (vỏ gọt vàng nâu chấm đốm pc_po_curl; 24/11: sx_crumbs nhuộm nâu ra vụn xanh rêu như lá, sai màu)
            fx.push({ t: o.peel[i], k: 'spray', f: ['pc_po_curl1', 'pc_po_curl2'], n: 2, x: cs[cs.length - 1][1], y: yc, r: 46, h: 30,
                      fall: 24, d: 0.42, k0: 0.32, abs: true, spin: 160 });
        }
        for (i = 0; i < cs.length; i++) {
            swing(kn, cs[i][0], cs[i][1], cs[i][2], cs[i][0] - last);
            fx = fx.concat(fruitCut(cs[i][0], cs[i][1], cs[i][2], 90, jc));
            last = cs[i][0];
        }
        for (i = 0; i < n; i++) {
            var t = o.cuts[i];
            if (ax === 'x') {
                var xc = i < n - 1 ? xa - d * (B[2] - B[0] - (i + 1) * ws) : xa - d * ws * 0.3;
                swing(kn, t, xc, yc, t - last);
                fx = fx.concat(fruitCut(t, xc, yc, 90, jc));
            } else {
                var yk = i < n - 1 ? B[3] - (i + 1) * hs : B[1] + hs * 0.3;
                kn.push(i ? { t: last + 0.14, x: -96, y: B[3] + 40, e: 'o' } : { t: last + 0.16, y: B[3] + 50, e: 'o' },
                        { t: t - 0.46, x: 118, y: B[3] + 40, e: 'io' });
                sweep(kn, t, yk, 108, -84, 0.32);
                fx = fx.concat(fruitCut(t, 0, yk, 0, jc));
            }
            last = t;
        }
        rest(kn, Math.min(last + 0.3, tEnd - 0.08));
        knOut(kn, tEnd - 0.04, tEnd + 0.08);      // dao tắt nhanh (không lờ mờ trên thớt lúc trao thành phẩm)
        P.push(knife(kn));
        P.push(outFade(tEnd, tEnd + 0.35));
        return { len: o.len, parts: P, fx: fx };
    }
    // box = khung hình thân (px icon nguyên liệu từ tâm, y lên; bp_shop2 in "than"), fw x fh = cỡ frame thân; kiwi thân = chính
    // quả (it_kiwi 120 x 112, nằm ngang) thái từ PHẢI (icon thành phẩm: lát trước nhất dưới-TRÁI, lát sau cùng trên-phải)
    S.kiwi = fruit({ len: 4.0, body: '@in', bodyBase: 'in', fw: 120, fh: 112, box: [-60, -56, 60, 56], sl: 'kiwi_sl', dir: -1,
                     jc: [140, 200, 60], cuts: [1.2, 1.95, 2.7], tOut: 3.5 });
    S.strawberry = fruit({ len: 4.667, cap: 'pr_straw_cut', capAt: [2.0, 31.5, 1], cy: 18, tSplit: 0.9, body: 'pr_straw_body', bodyBase: 'in',
                           fw: 97, fh: 120, box: [-48.5, -60, 45.5, 30], sl: 'straw_sl', jc: [230, 45, 55], cuts: [2.0, 2.7, 3.4], tOut: 4.0 });
    S.pineapple = fruit({ len: 7.333, cap: 'pr_pine_cut', capAt: [0, 30, 1], cy: 2, tSplit: 1.0, body: 'pr_pine_body', bodyBase: 'in',
                          peel: [1.9, 2.5], peeled: 'pr_pine_peel', fw: 80, fh: 120, box: [-39, -60, 37, 11], ax: 'y', sl: 'pine_sl',
                          jc: [250, 205, 60], cuts: [3.5, 4.5, 5.5], tOut: 6.4 });
    // chuối: vỏ (cap pr_banana_peel) bật ra, thân = chuối bóc vỏ CÙNG BÓNG icon (pr_banana_flesh) thái 4 khoanh (icon 4 lát;
    // cũ 3 nhát); cam 3 lát (cũ 2 nhát): nhát dồn đều, lát cuối đáp xong trước tOut
    S.banana = fruit({ len: 3.33, cap: 'pr_banana_peel', capAt: [0, 6, 1], cy: 34, tSplit: 0.7, body: 'pr_banana_flesh', bodyBase: 'in',
                       fw: 116, fh: 120, box: [-58, -60, 58, 60], sl: 'banana_sl', jc: [245, 232, 170], cuts: [1.3, 1.65, 2.0, 2.35],
                       tOut: 2.85 });
    S.orange = fruit({ len: 4.03, cap: 'pr_orange_cut', capAt: [6.5, 43, 1], cy: 28, tSplit: 0.8, body: 'pr_orange_body', bodyBase: 'in',
                       fw: 107, fh: 120, box: [-53.5, -60, 51.5, 42], sl: 'orange_sl', jc: [255, 150, 35], cuts: [1.7, 2.3, 2.9], tOut: 3.4 });

    /* hạt cà phê (cối xay sa mạc 3,0 s; 21/11 anh "cà phê xay ra nên cho vào đĩa và ghép chuẩn với vòi phun"): túi hạt rơi
       xuống miệng phễu trên đỉnh (neo hopper), nghiêng đổ (hạt vỡ rơi vào phễu); bột chảy thành dòng từ VÒI (neo spout) xuống
       bát gỗ vẽ sẵn dưới vòi, bụi nâu phụt ở vòi, đống bột lớn dần TRONG lòng bát; thành phẩm (bát bột) hiện đúng chỗ + cỡ
       bát gỗ (BPG.FOOT.grinder). Gốc mảnh = chân bát (MOUTH), đơn vị = px icon túi hạt */
    /* hạt cà phê (cối xay pha lê 3,0 s). 24/11 anh "nhìn lơ lửng rất lộ và giả": chùm hạt vẽ dính icon túi đứng im giữa
       không trung + hạt vỡ nảy trên miệng phễu. Nay: túi lượn vào nghiêng đổ (icon có hạt tràn -> túi không hạt tràn
       pr_bean_pouch, Codex, cùng khung), lắc trong lúc đổ rồi rút đi; hạt pr_bean rơi TỪNG HẠT từ miệng túi (tâm miệng
       -19 / -22 px khung, xoay -70 độ, cỡ 0,72 -> (4, 16) quanh tâm miệng phễu) nhanh dần (trọng lực), xoay, khuất sau vành
       trước phễu (BPG.STLIP, hạt z 2 dưới môi z 3) */
    var BP = [{ t: 0, o: 0, x: 46, y: 118, r: -8, s: 0.72 }, { t: 0.07, o: 255 }, { t: 0.36, x: -6, y: 40, r: -70, e: 'o' },
              { t: 0.5, r: -63, e: 'io' }, { t: 0.62, r: -74, e: 'io' }, { t: 0.74, r: -65, e: 'io' }, { t: 0.86, r: -74, e: 'io' },
              { t: 0.98, r: -66, e: 'io' }, { t: 1.1, r: -72, e: 'io' }, { t: 1.22, r: -70, o: 255, e: 'io' },
              { t: 1.42, x: 26, y: 92, r: -16, o: 0, e: 'i' }];
    // túi không hạt tràn hiện đủ NGAY dưới icon (0,3 s), icon phía trên mờ đi (không chồng 2 lớp nửa trong = túi ma)
    function pouch(f, sw) {
        var k = BP.map(function (q) { var c = {}; for (var p in q) c[p] = q[p]; return c; });
        if (sw) { k[1].o = 0; k.splice(2, 0, { t: 0.299, o: 0 }, { t: 0.3, o: 255, e: 'h' }); }
        else {
            k.forEach(function (q) { if (q.o !== undefined && q.t > 0.46) q.o = 0; });   // icon tắt hẳn sau khi đổi
            k.splice(2, 0, { t: 0.3, o: 255 }, { t: 0.46, o: 0, e: 'io' });
        }
        return { id: f, f: f, base: 'in', an: 'hopper', z: 6, k: k };
    }
    // 24/11 anh "máy xay hạt cafe lúc nhả cafe ra nhìn rõ đống cafe scale ra nên nhìn đáy lửng và đỉnh đè vào vòi": bỏ đống
    // bột phóng từ 0,12 quanh tâm (đống nhỏ treo giữa miệng bát sát vòi, đáy hở lòng bát). Rồi "bát hơi to đè vào vòi"
    // (bát thành phẩm it_ground sâu hơn bát vẽ sẵn của máy, vành cao chạm vòi): bột dâng TRONG BÁT VẼ SẴN của máy theo mức:
    // Codex vẽ bột vào chính ảnh vùng bát st_grinder (bp-art/opt24/sbowl cut.py) -> lớp phủ px trạm pr_gb_l1 (lớp mỏng đáy
    // bát) / pr_gb_l2 (lưng bát) / pr_gb_full (đầy ngang vành, đỉnh hàng 180 cách đáy vòi hàng 169), chất bột hạt sần y bột
    // it_ground (Codex có ảnh bát thành phẩm làm mẫu); mức sau hiện đủ thì mức trước tắt. Xong: trạm giữ
    // lớp đầy (BPG.DONE_OV), bát bay đi từ đúng bát máy (cỡ theo bề ngang bát)
    var GL = [['pr_gb_l1', 1.1, [-11, -73.5]], ['pr_gb_l2', 1.65, [-5, -74]], ['pr_gb_full', 2.2, [-5.5, -71]]], GFD = 0.3;
    S.bean = { len: 3.0, parts: [
        pouch('pr_bean_pouch', 1),
        pouch('@in', 0),
        // bột xay rơi từ vòi: dải hạt bột Codex (sx_grounds, 24/11 thay sợi nâu trơn trông như khói), dài tới MẶT BỘT đang dâng
        // (pour 'y' + lev = hàng px trạm, y lên; đo trên st_grinder: mép trước vành ~ -81, đáy bát rỗng thấy được -79, mặt bột
        // mức 1 -77, mức 2 -72, đầy -64; đáy vòi -44)
        { id: 'flow', f: 'sx_grounds', an: 'spout', pour: 'y', ax: 0.5, ay: 1, z: 5,
          lev: [[0, -79], [GL[0][1], -79], [GL[0][1] + GFD, -77, 'io'], [GL[1][1], -77], [GL[1][1] + GFD, -72, 'io'],
                [GL[2][1], -72], [GL[2][1] + GFD, -64, 'io']],
          k: [{ t: 0, o: 0, sy: 0.05, sx: 0.5 }, { t: 0.95, o: 0, sy: 0.05 }, { t: 0.97, o: 235, e: 'h' }, { t: 1.1, sy: 1, e: 'o' },
              { t: 2.3, o: 235, sy: 1 }, { t: 2.5, o: 0, e: 'i' }] }
    ].concat(levels(GL, GFD, 4)), fx: [{ t: 0.36, t1: 1.2, every: 0.045, k: 'shot', f: 'pr_bean', an: 'hopper', x: 4, jx: 3, y: 16, dy: -58, d: 0.3, k0: 0.42,
              spin: 260, grav: 1, fade: 0.92, z: 2 },
            { t: 1.0, t1: 2.35, every: 0.22, k: 'shot', f: 'fx_dust', an: 'spout', x: 0, jx: 5, y: -6, dy: -10, d: 0.4, k0: 0.16, k1: 0.34, op: 170, col: [150, 100, 60], fade: 0.4 },
            { t: 1.4, t1: 2.4, every: 0.3, k: 'shot', f: 'fx_dust', x: 0, jx: 14, y: 44, dy: 10, d: 0.4, k0: 0.14, k1: 0.3, op: 140, col: [150, 100, 60], fade: 0.4 }] };

    /* bột bánh (lò rune 5,5 s): cốc bột trượt vào lòng lò, lửa hừng, bột phồng lên (nửa chín nhạt) rồi vàng (thành phẩm) + hơi */
    /* bột bánh (lò rune 5,5 s). 24/11 anh "nát bét": cốc bột đứng CHẮN trước miệng lò, nướng ngay ngoài lò. Nay theo px
       trạm (ov; miệng lò st_oven 225 x 224: gờ trước y -63, rộng +-55, vòm hẹp dần tới y +10): mặt trước lò st_oven_front
       (Codex khoét lòng lò, bp-art/opt24/maker2/fit_oven.py) đè lên món trong lò. Cốc bột (neo đáy) từ chỗ đặt (đáy -80,
       cỡ 1,067) nhấc qua gờ, thu nhỏ vào miệng lò (đáy -59 trên đỉnh viên đá gờ, cỡ 0,56: lọt hẳn trong lỗ) -> đổi sang bản SAU mặt trước (không
       giật: lúc đổi cả hình nằm trong lỗ) -> đặt xuống lòng lò (đáy -68, gờ che chân), nảy nhẹ; bột phồng dần (nửa chín, dâng
       từ đáy) rồi vàng; bánh chín nhấc lên miệng lò, đổi sang bản TRƯỚC, trượt ra lớn dần về đúng chỗ + cỡ thành phẩm */
    var OV_R = 1.067, OV_IN = 0.54;
    function ovPart(id, f, z, k) { return { id: id, f: f, ov: 1, ax: 0.5, ay: 0, z: z, k: k }; }
    S.batter = { len: 5.5, parts: [
        ovPart('cupF', '@in', 12, [{ t: 0, x: 0, y: -80.25, s: OV_R, o: 255 }, { t: 0.12, sx: OV_R * 1.06, sy: OV_R * 0.92, e: 'o' },
            { t: 0.3, x: 0, y: -55, sx: 0.78, sy: 0.8, e: 'io' }, { t: 0.55, y: -59, s: 0.56, e: 'io' },
            { t: 0.55, o: 255 }, { t: 0.56, o: 0, e: 'h' }]),
        ovPart('cupI', '@in', 3, [{ t: 0, o: 0, x: 0, y: -59, s: 0.56 }, { t: 0.55, o: 0 }, { t: 0.56, o: 255, y: -59, s: 0.56, e: 'h' },
            { t: 0.8, y: -68, s: OV_IN, e: 'q' }, { t: 0.88, sx: OV_IN * 1.05, sy: OV_IN * 0.94, e: 'o' }, { t: 1.0, s: OV_IN, e: 'b' },
            { t: 1.6, o: 255 }, { t: 2.2, o: 0, e: 'io' }]),
        ovPart('half', 'pr_cupcake_half', 4, [{ t: 0, o: 0, x: 0, y: -68, sx: OV_IN, sy: OV_IN * 0.86 }, { t: 1.6, o: 0 },
            { t: 2.2, o: 255, sy: OV_IN * 0.86, e: 'io' }, { t: 3.6, sy: OV_IN, o: 255 }, { t: 4.1, o: 0, e: 'io' }]),
        ovPart('cakeI', '@out', 5, [{ t: 0, o: 0, x: 0, y: -68, s: OV_IN }, { t: 3.5, o: 0 }, { t: 4.1, o: 255, e: 'io' },
            { t: 4.2, y: -68 }, { t: 4.4, y: -59, e: 'io' }, { t: 4.4, o: 255 }, { t: 4.41, o: 0, e: 'h' }]),
        { id: 'front', f: 'st_oven_front', ov: 1, z: 10, k: [{ t: 0, o: 255 }, { t: 5.5, o: 255 }] },
        ovPart('cakeF', '@out', 12, [{ t: 0, o: 0, x: 0, y: -59, s: OV_IN }, { t: 4.4, o: 0 }, { t: 4.41, o: 255, y: -59, s: OV_IN, e: 'h' },
            { t: 4.85, y: -90.39, s: OV_R, e: 'io' }, { t: 4.97, sx: OV_R * 1.06, sy: OV_R * 0.94, e: 'o' },
            { t: 5.12, s: OV_R, e: 'b' }])
    ], fx: [{ t: 0.6, t1: 4.8, every: 0.5, k: 'shot', f: 'fx_glow', x: 0, y: -10, d: 0.6, k0: 0.8, k1: 1.0, op: 120, col: [255, 150, 60], glow: true, fade: 0.6, z: 1 },
            { t: 1.6, t1: 4.3, every: 0.4, k: 'shot', f: 'fx_wisp', x: 0, jx: 22, y: 26, dy: 70, d: 0.9, k0: 0.35, k1: 0.8, op: 170, fade: 0.35, abs: true },
            { t: 4.85, k: 'burst', f: 'fx_spark', n: 4, x: 0, y: 0, r: 46, d: 0.35, k0: 0.35, k1: 0.1, abs: true, glow: true }] };

    /* cốc (máy pha sa mạc, trạm ghép bột + cốc 5,0 s; 21/11 anh "vòi thấp nên đặt cốc vào bị cốc che nên action rót nước rất
       giả", "pha xong cốc đứng đó nên nhiều lần pha cốc đè vào nhau"): 24/11 máy MỘT chỗ cốc — cốc chờ đứng sẵn dưới vòi
       (MIXAT; không còn neo rest nên bỏ qua đoạn trượt from rest), lúc pha nảy nhẹ; dòng cà phê treo từ ĐẦU VÒI (neo spout) dài đúng tới miệng cốc (pour 'in'),
       phụt hơi ở vòi lúc bắt đầu; cốc đầy dần (thành phẩm hiện dần tại chỗ), giọt bắn quanh miệng cốc; cốc nóng thêm hơi */
    function pour(hot) {
        // 24/11 anh "đổ bột cafe vào máy pha quá nhanh và ko rõ": đổ bột (BPBoard._holdPour) dài ~1,35 s -> cà phê ra từ SAU khi
        // bột vào phễu: dòng 0,62 -> 1,25, các mức lùi theo
        var fx = [{ t: 1.25, k: 'burst', f: 'fx_dust', an: 'spout', n: 3, x: 0, y: -4, r: 10, d: 0.3, k0: 0.12, k1: 0.26, col: [150, 110, 80] },
                  { t: 1.5, t1: 4.0, every: 0.3, k: 'shot', f: ['fx_drop', 'fx_drops'], x: 0, jx: 8, y: 50, dy: 6, h: 10, d: 0.25, k0: 0.13, fade: 0.6, abs: true, col: [120, 75, 40] }];
        // cốc nóng: hơi bốc từ MIỆNG cốc lúc cà phê gần đầy, ngắn + lệch hai bên, tan trước khi tới đầu vòi (anh 24/11 "khi đầy che
        // luôn miệng vòi nên ko thật")
        if (hot) fx.push({ t: 3.3, t1: 4.9, every: 0.4, k: 'shot', f: 'fx_wisp', x: 0, jx: 16, y: 16, dy: 26, d: 0.8, k0: 0.24, k1: 0.46, op: 120, fade: 0.25, abs: true });
        // mức (frame cùng khung thành phẩm, Codex vẽ: bp-art/opt24/maker2/fit.py) + giây bắt đầu hiện; mức sau hiện đủ thì
        // mức trước tắt hẳn (kính trong không chồng 2 lớp). Nguyên liệu (@in) = ly / cốc rỗng CÙNG dáng (it_cup / it_teacup mới)
        var LV = hot ? [['pr_ch_l2', 1.9], ['pr_ch_ns', 3.2]] : [['pr_cc_l1', 1.5], ['pr_cc_l2', 2.45], ['pr_coffee_c_ns', 3.35]], FD = 0.35;
        var parts = [{ id: 'cup', f: '@in', base: 'in', z: 2, k: [{ t: 0, o: 255 }, { t: 0.45, sx: 1, sy: 1 },
            { t: 0.5, sx: 1.05, sy: 0.95, e: 'o' }, { t: 0.62, sx: 1, sy: 1, e: 'b' }, { t: LV[0][1] + FD, o: 255 }, { t: LV[0][1] + FD + 0.01, o: 0, e: 'h' }] }];
        for (var i = 0; i < LV.length; i++) {
            var t0 = LV[i][1], kk = [{ t: 0, o: 0 }, { t: t0, o: 0 }, { t: t0 + FD, o: 255, e: 'io' }];
            if (i < LV.length - 1) kk.push({ t: LV[i + 1][1] + FD, o: 255 }, { t: LV[i + 1][1] + FD + 0.01, o: 0, e: 'h' });
            parts.push({ id: 'lv' + i, f: LV[i][0], base: 'out', z: 3, k: kk });
        }
        // dòng cà phê: ly trong -> tới mặt nước đang dâng (pin theo mức: đáy ly -0,8 -> 30 % -0,19 -> 65 % 0,31 -> đầy 0,84,
        // đo trên it_cup); cốc sứ đục -> vào TRONG miệng cốc, khuất sau vành trước (it_teacup cùng khung it_coffee_h chừa 35 /
        // 120 px trên cho hơi: miệng cốc hàng 36..62, dòng dừng hàng 52 = 0,13; trước 0,86 = treo lơ lửng giữa vòi và cốc)
        var lev = hot ? null : [[0, -0.8], [LV[0][1], -0.8], [LV[0][1] + FD, -0.19, 'io'], [LV[1][1], -0.19], [LV[1][1] + FD, 0.31, 'io'],
                                [LV[2][1], 0.31], [LV[2][1] + FD, 0.84, 'io']];
        parts.push({ id: 'stream', f: 'sx_coffee', an: 'spout', pour: 'in', pin: hot ? 0.13 : -0.8, lev: lev, ax: 0.5, ay: 1, z: 5,
              k: [{ t: 0, o: 0, sy: 0.05, sx: 0.55 }, { t: 1.25, o: 0, sy: 0.05 }, { t: 1.27, o: 255, e: 'h' }, { t: 1.43, sy: 1, e: 'o' },
                  { t: 4.0, o: 255, sy: 1 }, { t: 4.25, o: 0, e: 'i' }] });
        if (hot) parts.push({ id: 'steam', f: 'pr_ch_steam', base: 'out', z: 4, k: [{ t: 0, o: 0 }, { t: 4.3, o: 0 }, { t: 4.9, o: 255, e: 'io' }] });
        return { len: 5.0, parts: parts, fx: fx };
    }
    S.cup = pour(false);
    S.teacup = pour(true);
    /* ly cà phê đá: ống hút không "mọc dần" theo cà phê nữa — cà phê đầy dần bằng ly KHÔNG ống hút (pr_coffee_c_ns, Codex xoá
       ống hút khỏi it_coffee_c, cùng khung), rót xong ống hút (pr_straw_cc, cùng khung) hiện dần trong lúc trượt ngắn theo thân cắm vào ly (đầu dưới
       ống cắt ở mặt cà phê -> trượt ngắn + mờ để không lộ đầu cắt giữa không trung), nảy nhẹ;
       hai lớp ghép lại = đúng it_coffee_c (bp-art/opt24/straw/mk_straw.py) nên lúc trao thành phẩm không đổi hình */
    S.cup.parts.push({ id: 'straw', f: 'pr_straw_cc', base: 'out', z: 5,
        k: [{ t: 0, o: 0, x: 8, y: 13 }, { t: 4.42, o: 0, x: 8, y: 13 }, { t: 4.54, o: 255 }, { t: 4.6, x: 0, y: 0, e: 'q' },
            { t: 4.68, x: -0.5, y: -0.8, e: 'o' }, { t: 4.78, x: 0, y: 0, e: 'o' }] });

    /* bột ốc quế (khuôn 4,767 s): bình nghiêng rót, vũng bột loang trên mặt khuôn, nướng thành đĩa bánh quế (hơi), đĩa cuộn lại
       thành ốc quế (thành phẩm) */
    /* (21/11 anh "máy làm bánh rót bột không đúng vào bề mặt, nên có action gập lại cho thật"): gốc mảnh = TÂM lưới hồng
       khuôn dưới (MOUTH đo lại); bình nghiêng (miệng bình ngay trên tâm khuôn), dòng bột rót thẳng xuống, vũng bột loang
       vừa mặt khuôn (ép dọc theo phối cảnh khuôn); 1,6 nắp GẬP xuống (frame trạm nửa gập -> đóng, cùng khung, ẩn hình gốc),
       ép bánh, hơi bốc quanh mép khuôn; 3,05 nắp mở -> đĩa bánh quế vàng trên khuôn, cuộn tròn thành ốc quế đứng (thành
       phẩm, FOOT: mũi trên mặt khuôn) */
    S.cbatter = { len: 4.767, parts: [
        { id: 'jug', f: '@in', base: 'in', z: 6, k: [{ t: 0, o: 0, x: 90, y: 110, r: 0 }, { t: 0.1, o: 255 }, { t: 0.45, x: 58, y: 50, r: -55, e: 'o' },
            { t: 1.3, x: 56, y: 48, r: -55 }, { t: 1.55, x: 96, y: 110, r: 0, o: 0, e: 'i' }] },
        { id: 'flow', f: 'sx_stream', abs: true, plen: 26, ax: 0.5, ay: 0, z: 5, col: [246, 214, 150],
          k: [{ t: 0, o: 0, x: 0, y: 2, sy: 0.05, sx: 0.8 }, { t: 0.45, o: 0, sy: 0.05 }, { t: 0.47, o: 240, e: 'h' }, { t: 0.56, sy: 1, e: 'o' },
              { t: 1.22, o: 240, sy: 1 }, { t: 1.34, o: 0, e: 'i' }] },
        { id: 'pool', f: 'pr_batter_pool', z: 3, k: [{ t: 0, o: 0, sx: 0.2, sy: 0.12, y: 0 }, { t: 0.52, o: 0 }, { t: 0.54, o: 255, e: 'h' },
            { t: 1.35, sx: 1.2, sy: 0.74, e: 'o' }, { t: 1.62, o: 255 }, { t: 1.63, o: 0, e: 'h' }] },
        { id: 'lid', f: 'st_conemaker_half', st: true, z: 8, k: [{ t: 0, o: 0, y: 0 }, { t: 1.6, o: 0 }, { t: 1.61, o: 255, e: 'h' },
            { t: 1.72, f: 'st_conemaker_shut' }, { t: 1.76, y: -1.5, e: 'o' }, { t: 1.88, y: 0, e: 'b' }, { t: 3.05, f: 'st_conemaker_half' },
            { t: 3.17, o: 255 }, { t: 3.18, o: 0, e: 'h' }] },
        { id: 'waffle', f: 'pr_waffle', z: 4, k: [{ t: 0, o: 0, y: 1, sx: 1.18, sy: 0.74, r: 0 }, { t: 3.04, o: 0 }, { t: 3.05, o: 255, e: 'h' },
            { t: 3.55, sx: 1.18, sy: 0.74 }, { t: 3.95, sx: 0.32, sy: 0.82, y: 14, o: 255, e: 'i' }, { t: 4.0, o: 0 }] },
        { id: 'out', f: '@out', base: 'out', z: 5, k: [{ t: 0, o: 0, sx: 0.35 }, { t: 3.92, o: 0, sx: 0.35 }, { t: 4.15, o: 255, sx: 1, e: 'o' },
            { t: 4.3, sx: 1.06, sy: 0.94, e: 'o' }, { t: 4.5, sx: 1, sy: 1, e: 'b' }] }
    ], fx: [{ t: 0.5, t1: 1.25, every: 0.12, k: 'shot', f: 'fx_drop', x: 0, jx: 3, y: 26, dy: -24, d: 0.2, k0: 0.24, fade: 0.9, abs: true, col: [246, 214, 150] },
            { t: 1.72, k: 'burst', f: 'fx_wisp', n: 3, x: 0, y: 6, r: 46, flat: true, up: 10, d: 0.5, k0: 0.25, k1: 0.5, op: 170, abs: true },
            { t: 1.9, t1: 2.95, every: 0.24, k: 'shot', f: 'fx_wisp', x: 0, jx: 44, y: 4, dy: 56, d: 0.8, k0: 0.28, k1: 0.6, op: 150, fade: 0.35, abs: true },
            { t: 3.08, k: 'burst', f: 'fx_wisp', n: 4, x: 0, y: 8, r: 40, up: 30, d: 0.6, k0: 0.3, k1: 0.6, op: 170, abs: true },
            { t: 4.15, k: 'burst', f: 'fx_spark', n: 4, x: 0, y: 40, r: 40, d: 0.35, k0: 0.35, k1: 0.1, abs: true, glow: true }] };

    /* đá (máy bào 3,0 s): viên đá rơi vào phễu trên (tâm trạm = bát dưới), tuyết bay ở vòi, đống đá bào lớn dần trong bát
       (thành phẩm) */
    S.ice = { len: 3.0, parts: [
        { id: 'cubes', f: '@in', base: 'in', z: 6, k: [{ t: 0, o: 0, x: 0, y: 240, sx: 0.9, sy: 1.1 }, { t: 0.07, o: 255 }, { t: 0.3, y: 150, sx: 1, sy: 1, e: 'q' },
            { t: 0.36, sx: 1.1, sy: 0.9, e: 'o' }, { t: 0.5, sx: 1, sy: 1, e: 'b' }, { t: 0.7, o: 255 }, { t: 1.0, y: 120, s: 0.6, o: 0, e: 'i' }] },
        { id: 'mound', f: 'pr_shaved_mound', base: 'out', z: 3, k: [{ t: 0, o: 0, s: 0.2, y: 8 }, { t: 1.0, o: 0 }, { t: 1.1, o: 255, s: 0.3, e: 'h' },
            { t: 2.4, s: 1, e: 'o' }].concat(gone(2.6, 2.9)) },
        outFade(2.5, 2.9)
    ], fx: [{ t: 1.0, t1: 2.5, every: 0.15, k: 'shot', f: 'fx_flour_s', x: -4, jx: 14, y: 40, dy: -30, d: 0.45, k0: 0.3, k1: 0.6, op: 230, fade: 0.4 },
            { t: 1.0, t1: 2.4, every: 0.3, k: 'burst', f: 'fx_spark', n: 2, x: 0, y: 150, r: 30, d: 0.3, k0: 0.3, k1: 0.1, abs: true, glow: true }] };

    return { S: S, has: has, play: function (n, inp, o) { return new Player(n, inp, o); } };
})();

if (typeof module !== 'undefined') module.exports = BPProc;
