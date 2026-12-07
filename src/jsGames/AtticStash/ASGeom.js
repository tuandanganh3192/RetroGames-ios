/**
 * ASGeom — HÌNH HỌC CẢNH Attic Stash bản 2 (ES5 thuần, KHÔNG cc): dùng chung cho luật (ASCore), bot (ASBot), game và công
 * cụ node (tools/as/eval2.js, phys-test2.js). Thay luật cũ "món bị che = có trong danh sách by" bằng hình học thật:
 *
 *   - Món nằm trên MẶT ĐỠ: mỗi món thuộc một "làn" (lv.lanes[ln] = {s: mặt, r: hàng, b: y đáy}) — cột đồ chồng thẳng đứng trên
 *     một chỗ của mặt kệ / sàn hộc / lòng thùng. Món dưới cùng của làn có ĐÁY THẤP NHẤT (bmax) ở y = b; món trên tựa lên MẶT TRÊN
 *     PHẲNG của món ngay dưới (shape.face[2]). Chỉ món có face mới đỡ món khác (tools/as/as2_geom.py, bảng TABLE).
 *   - NHẶT ĐƯỢC = phần NHÌN THẤY >= lv.thr (mặc định 0,5) diện tích alpha: điểm mẫu (lưới 32x32 bước 2) của món không bị món vẽ
 *     sau (z lớn hơn) hay lớp phủ trước của nền (gờ kệ, khung hộc, vách thùng; z lớn hơn) che.
 *   - Rút một món: các món tựa trên nó RƠI theo phương thẳng đứng xuống vật đỡ kế tiếp trong làn (x giữ nguyên) -> remove()
 *     trả danh sách {i, y0, y1}; phần nhìn thấy tính lại (bộ đệm vis theo cột x chồng nhau). restore() làm ngược (hoàn tác).
 *
 *   ASGeom.register(geomJson, bgName, bgJson)  // geom.json (res/AtticStash/items) + nền (res/AtticStash/bg/<tên>.json)
 *   var G = ASGeom.create(lv);                 // lv bản 2 (tools/as/gen_scene2.py)
 *   G.visible(i) G.pickable(i) G.remove(i) G.restore(i) G.hit(x, y) G.coverers(i) G.clone() G.key()
 * Toạ độ thiết kế 1080 x 1920, y XUỐNG; món: x, y = TÂM khung (khung = ảnh đã xoay nếu shape.rot), w, h = cỡ hiện của khung.
 */
var ASGeom = (function () {
    var GRID = 32, STRIDE = 2, THR = 0.5, EPS = 1e-6;
    var _shapes = {}, _raw = null, _bgs = {};
    var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', _b64 = null;

    function b64bits(s) {
        if (!_b64) { _b64 = {}; for (var k = 0; k < 64; k++) _b64[B64.charAt(k)] = k; }
        var bytes = [], buf = 0, bits = 0, i;
        for (i = 0; i < s.length; i++) {
            var v = _b64[s.charAt(i)];
            if (v === undefined) continue;
            buf = ((buf << 6) | v) & 0xffffff;
            bits += 6;
            if (bits >= 8) { bits -= 8; bytes.push((buf >> bits) & 255); }
        }
        var out = [], row = GRID >> 3;
        for (var gy = 0; gy < GRID; gy++) {
            for (var gx = 0; gx < GRID; gx++) out.push((bytes[gy * row + (gx >> 3)] >> (7 - (gx & 7))) & 1);
        }
        return out;
    }

    function register(geomJson, bgName, bgJson) {
        if (geomJson) { _raw = geomJson.items || geomJson; _shapes = {}; }
        if (bgName && bgJson) _bgs[bgName] = bgJson;
    }

    /** Hình của một loại món (giải mã + điểm mẫu, nhớ đệm). */
    function shape(name) {
        if (_shapes[name]) return _shapes[name];
        var r = _raw && _raw[name];
        if (!r) throw new Error('ASGeom: thieu hinh ' + name);
        var bits = b64bits(r.m), sm = [], gx, gy;
        for (gy = 0; gy < GRID; gy += STRIDE) {
            for (gx = 0; gx < GRID; gx += STRIDE) {
                if (bits[gy * GRID + gx]) sm.push((gx + 0.5) / GRID, (gy + 0.5) / GRID);
            }
        }
        var s = { name: name, bits: bits, sm: sm, ns: sm.length / 2, bmax: r.bmax, face: r.face || null, com: r.com,
                  stand: r.stand, rot: r.rot || 0, W: r.W, H: r.H, w0: r.w0 || r.W, h0: r.h0 || r.H, bot: r.bot, top: r.top,
                  foot: r.foot };
        _shapes[name] = s;
        return s;
    }

    function Geo() {}

    Geo.prototype.setup = function (lv) {
        var bg = _bgs[lv.scene];
        if (!bg) throw new Error('ASGeom: chua register nen ' + lv.scene);
        var n = lv.items.length, i, j;
        this.lv = lv;
        this.n = n;
        this.thr = lv.thr || THR;
        this.it = [];
        this.on = [];
        this.vis = [];
        for (i = 0; i < n; i++) {
            var src = lv.items[i];
            var sh = shape(lv.kinds[src.k]);
            this.it.push({ k: src.k, sh: sh, x: src.x, y: src.y, w: src.w, h: src.h, z: src.z, ln: src.ln, st: src.st,
                           x0: src.x - src.w / 2, x1: src.x + src.w / 2 });
            this.on.push(true);
            this.vis.push(-1);
        }
        this.lanes = [];
        for (i = 0; i < lv.lanes.length; i++) this.lanes.push({ b: lv.lanes[i].b, list: [] });
        for (i = 0; i < n; i++) this.lanes[this.it[i].ln].list.push(i);
        var self = this;
        for (i = 0; i < this.lanes.length; i++) {
            this.lanes[i].list.sort(function (a, b) { return self.it[a].st - self.it[b].st; });
            this.relayout(i);
        }
        // lớp phủ nền
        this.ov = [];
        var ovs = bg.overlays || [];
        for (i = 0; i < ovs.length; i++) {
            var o = ovs[i], ya = 1e9, yb = -1e9;
            for (j = 0; j < o.spans.length; j++) {
                var sp = o.spans[j];
                for (var q = 0; q < sp.length; q++) { if (sp[q] < ya) ya = sp[q]; if (sp[q] > yb) yb = sp[q]; }
            }
            this.ov.push({ id: o.id, z: o.z, x0: o.x0, dx: o.dx, spans: o.spans, xa: o.x0, xb: o.x0 + o.dx * o.spans.length,
                           ya: ya, yb: yb });
        }
        // quan hệ tĩnh theo trục x (x không bao giờ đổi): láng giềng, ứng viên che, lớp phủ có thể che
        this.xnb = [];
        this.occ = [];
        this.ovc = [];
        for (i = 0; i < n; i++) {
            var a = this.it[i], nb = [], oc = [], vc = [];
            for (j = 0; j < n; j++) {
                var b = this.it[j];
                if (b.x1 <= a.x0 || b.x0 >= a.x1) continue;
                nb.push(j);
                if (j !== i && b.z > a.z) oc.push(j);
            }
            for (j = 0; j < this.ov.length; j++) {
                var o2 = this.ov[j];
                if (o2.z > a.z && o2.xb > a.x0 && o2.xa < a.x1) vc.push(j);
            }
            this.xnb.push(nb);
            this.occ.push(oc);
            this.ovc.push(vc);
        }
        return this;
    };

    /** Đặt lại y các món còn trên cảnh của làn l theo trọng lực. Trả các món đổi chỗ [{i, y0, y1}]. */
    Geo.prototype.relayout = function (l) {
        var ln = this.lanes[l], cur = ln.b, moves = [];
        for (var q = 0; q < ln.list.length; q++) {
            var i = ln.list[q];
            if (!this.on[i]) continue;
            var t = this.it[i], sh = t.sh;
            var ny = cur - sh.bmax * t.h + t.h / 2;
            if (Math.abs(ny - t.y) > 0.01) moves.push({ i: i, y0: t.y, y1: ny });
            t.y = ny;
            cur = sh.face ? (ny - t.h / 2 + sh.face[2] * t.h) : (ny - t.h / 2);
        }
        return moves;
    };

    /** Điểm (px, py) có nằm trong phần đặc của món j không (mặt nạ 32x32). */
    Geo.prototype.maskHit = function (j, px, py) {
        var t = this.it[j];
        var fx = (px - t.x0) / t.w, fy = (py - (t.y - t.h / 2)) / t.h;
        if (fx < 0 || fx >= 1 || fy < 0 || fy >= 1) return false;
        return t.sh.bits[((fy * GRID) | 0) * GRID + ((fx * GRID) | 0)] === 1;
    };

    function spanHit(o, px, py) {
        var c = Math.floor((px - o.x0) / o.dx);
        if (c < 0 || c >= o.spans.length) return false;
        var sp = o.spans[c];
        for (var q = 0; q < sp.length; q += 2) if (py >= sp[q] && py <= sp[q + 1]) return true;
        return false;
    }

    /** Phần nhìn thấy của món i (0..1). */
    Geo.prototype.visible = function (i) {
        if (!this.on[i]) return 0;
        if (this.vis[i] >= 0) return this.vis[i];
        var t = this.it[i], sm = t.sh.sm, oc = this.occ[i], vc = this.ovc[i];
        var top = t.y - t.h / 2, bot = t.y + t.h / 2, act = [], ova = [], q, j;
        for (q = 0; q < oc.length; q++) {
            j = oc[q];
            if (!this.on[j]) continue;
            var b = this.it[j];
            if (b.y - b.h / 2 >= bot || b.y + b.h / 2 <= top) continue;
            act.push(j);
        }
        for (q = 0; q < vc.length; q++) {
            var o = this.ov[vc[q]];
            if (o.ya > bot || o.yb < top) continue;
            ova.push(o);
        }
        var seen = 0, ns = sm.length / 2;
        for (var s = 0; s < sm.length; s += 2) {
            var px = t.x0 + sm[s] * t.w, py = top + sm[s + 1] * t.h, hid = false;
            for (q = 0; q < act.length && !hid; q++) if (this.maskHit(act[q], px, py)) hid = true;
            for (q = 0; q < ova.length && !hid; q++) if (spanHit(ova[q], px, py)) hid = true;
            if (!hid) seen++;
        }
        this.vis[i] = ns ? seen / ns : 0;
        return this.vis[i];
    };

    Geo.prototype.pickable = function (i) {
        return this.on[i] && this.visible(i) >= this.thr - EPS;
    };

    Geo.prototype._dirty = function (i, moves) {
        var q, l = this.xnb[i];
        for (q = 0; q < l.length; q++) this.vis[l[q]] = -1;
        for (var m = 0; m < moves.length; m++) {
            l = this.xnb[moves[m].i];
            for (q = 0; q < l.length; q++) this.vis[l[q]] = -1;
        }
    };

    /** Rút món i khỏi cảnh: trả các món rơi [{i, y0, y1}] (theo thứ tự từ dưới lên). */
    Geo.prototype.remove = function (i) {
        if (!this.on[i]) return [];
        this.on[i] = false;
        var moves = this.relayout(this.it[i].ln);
        this._dirty(i, moves);
        return moves;
    };

    /** Đặt món i về làn cũ (hoàn tác): các món phía trên được nâng lại. */
    Geo.prototype.restore = function (i) {
        if (this.on[i]) return [];
        this.on[i] = true;
        var moves = this.relayout(this.it[i].ln);
        this._dirty(i, moves);
        return moves;
    };

    /** Món nhìn thấy tại điểm chạm (z cao nhất có phần đặc ở đó, không bị lớp phủ che tại điểm đó). -1 nếu không có. */
    Geo.prototype.hit = function (px, py) {
        var best = -1, bz = -1e9, i, q;
        for (i = 0; i < this.n; i++) {
            if (!this.on[i]) continue;
            var t = this.it[i];
            if (t.z <= bz || !this.maskHit(i, px, py)) continue;
            var cov = false, vc = this.ovc[i];
            for (q = 0; q < vc.length && !cov; q++) if (spanHit(this.ov[vc[q]], px, py)) cov = true;
            if (cov) continue;
            best = i; bz = t.z;
        }
        return best;
    };

    /** Ai đang che món i: {items: [j...], overlays: [id...]} (rung khi chạm món kẹt). */
    Geo.prototype.coverers = function (i) {
        var t = this.it[i], sm = t.sh.sm, top = t.y - t.h / 2, its = {}, ovs = {}, q, out = { items: [], overlays: [] };
        for (var s = 0; s < sm.length; s += 2) {
            var px = t.x0 + sm[s] * t.w, py = top + sm[s + 1] * t.h;
            for (q = 0; q < this.occ[i].length; q++) {
                var j = this.occ[i][q];
                if (this.on[j] && !its[j] && this.maskHit(j, px, py)) its[j] = 1;
            }
            for (q = 0; q < this.ovc[i].length; q++) {
                var o = this.ov[this.ovc[i][q]];
                if (!ovs[o.id] && spanHit(o, px, py)) ovs[o.id] = 1;
            }
        }
        for (var k in its) if (its.hasOwnProperty(k)) out.items.push(+k);
        for (var k2 in ovs) if (ovs.hasOwnProperty(k2)) out.overlays.push(k2);
        return out;
    };

    /** Món i đang đỡ những món nào (ngay trên nó trong làn, còn trên cảnh). */
    Geo.prototype.above = function (i) {
        var list = this.lanes[this.it[i].ln].list, out = [], seen = false;
        for (var q = 0; q < list.length; q++) {
            if (list[q] === i) { seen = true; continue; }
            if (seen && this.on[list[q]]) out.push(list[q]);
        }
        return out;
    };

    /** Bản sao trạng thái (dữ liệu tĩnh dùng chung) — bot gợi ý thử nước trên bản sao. */
    Geo.prototype.clone = function () {
        var g = new Geo(), i;
        g.lv = this.lv; g.n = this.n; g.thr = this.thr; g.lanes = this.lanes; g.ov = this.ov;
        g.xnb = this.xnb; g.occ = this.occ; g.ovc = this.ovc;
        g.on = this.on.slice();
        g.vis = this.vis.slice();
        g.it = [];
        for (i = 0; i < this.n; i++) {
            var t = this.it[i];
            g.it.push({ k: t.k, sh: t.sh, x: t.x, y: t.y, w: t.w, h: t.h, z: t.z, ln: t.ln, st: t.st, x0: t.x0, x1: t.x1 });
        }
        return g;
    };

    Geo.prototype.key = function () {
        var s = '';
        for (var i = 0; i < this.n; i++) s += this.on[i] ? '1' : '0';
        return s;
    };

    return {
        GRID: GRID, STRIDE: STRIDE, THR: THR,
        register: register, shape: shape,
        create: function (lv) { return new Geo().setup(lv); },
        hasScene: function (name) { return !!_bgs[name]; },
        bg: function (name) { return _bgs[name] || null; }
    };
})();
