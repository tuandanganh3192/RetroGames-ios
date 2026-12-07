// FILE: src/jsGames/Meowdoku/MDAnim.js
/**
 * MDAnim — AnimationPlayer của Godot 4 cho cây MDLayout. Mỗi node AnimationPlayer có một MDAnim.Player (node.anim()).
 *
 * Track: value (interp 0 nearest / 1 linear / 2 cubic / 3-4 góc; update 0 liên tục / 1 rời rạc / 2 capture coi như liên
 * tục), bezier (điểm [v, in_t, in_v, out_t, out_v] mỗi khoá, tìm tham số theo thời gian như
 * Animation::bezier_track_interpolate), method (gọi node.call(tên, args) khi đầu đọc đi qua khoá), audio (MDSound).
 * Chuyển tiếp mỗi khoá = hàm ease(x, c) của Godot (c > 0 ease-in / out, c < 0 in-out). Loop 0 / 1 / 2 (ping-pong).
 * play(name) trên chính animation đang chạy = không làm gì; đang dừng giữa chừng = chạy tiếp (như Godot); stop() đưa về
 * đầu đoạn và áp trạng thái ở đó (keep_state = false).
 * Marker (Godot 4.4+, vd "Mark" của GenericPopup): playSection(name, từ, tới) chạy một đoạn theo tên marker / giây.
 * Mọi Player đang chạy được MDAnim.tick(dt) đẩy mỗi khung (trang gọi trong update).
 */
var MDAnim = (function () {
    var _active = [];

    function ease(x, c) {
        if (x < 0) x = 0; else if (x > 1) x = 1;
        if (c > 0) {
            if (c < 1) return 1 - Math.pow(1 - x, 1 / c);
            return Math.pow(x, c);
        }
        if (c < 0) {
            if (x < 0.5) return Math.pow(x * 2, -c) * 0.5;
            return (1 - Math.pow(1 - (x - 0.5) * 2, -c)) * 0.5 + 0.5;
        }
        return 0;
    }
    function lerp(a, b, t) {
        if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
        if (a && b && a.c && b.c) {
            return { c: [a.c[0] + (b.c[0] - a.c[0]) * t, a.c[1] + (b.c[1] - a.c[1]) * t, a.c[2] + (b.c[2] - a.c[2]) * t,
                a.c[3] + (b.c[3] - a.c[3]) * t] };
        }
        if (a && b && a.r && b.r) {
            return { r: [0, 1, 2, 3].map(function (i) { return a.r[i] + (b.r[i] - a.r[i]) * t; }) };
        }
        if (a && b && a.length !== undefined && a.length === b.length && typeof a[0] === 'number') {
            var o = [];
            for (var i = 0; i < a.length; i++) o.push(a[i] + (b[i] - a[i]) * t);
            return o;
        }
        return t < 1 ? a : b;
    }
    function interpolable(v) {
        return typeof v === 'number' || (v && (v.c || v.r || (v.length !== undefined && typeof v[0] === 'number')));
    }
    /**
     * Math::cubic_interpolate_in_time của Godot (Barry-Goldman): thời gian tính từ khoá `a` (preT âm, toT = độ dài đoạn,
     * postT = toT + đoạn sau).
     */
    function cubic(pre, a, b, post, w, preT, toT, postT) {
        function L(x, y, k) { return x + (y - x) * k; }
        var t = toT * w;
        var a1 = L(pre, a, preT === 0 ? 0 : (t - preT) / -preT);
        var a2 = L(a, b, toT === 0 ? 0.5 : t / toT);
        var a3 = L(b, post, postT - toT === 0 ? 1 : (t - toT) / (postT - toT));
        var b1 = L(a1, a2, toT - preT === 0 ? 0 : (t - preT) / (toT - preT));
        var b2 = L(a2, a3, postT === 0 ? 1 : t / postT);
        return L(b1, b2, toT === 0 ? 0.5 : t / toT);
    }
    function angleLerp(a, b, t) {
        var d = (b - a) % (Math.PI * 2);
        d = (2 * d) % (Math.PI * 2) - d;
        return a + d * t;
    }
    // PANDOKU lag (16/11): hàm bậc ba đưa ra ngoài (trước tạo closure mỗi lần gọi); chia đôi 10 vòng như Godot
    // (Animation::bezier_track_interpolate) thay 30 — lệch tối đa 0,0008 px trên mọi track bezier của mọi layout
    function bz(a, b, c, d, s) { var u = 1 - s; return u * u * u * a + 3 * u * u * s * b + 3 * u * s * s * c + s * s * s * d; }
    var BEZ_ITER = 10;
    /** Track bezier: điểm [v, in_t, in_v, out_t, out_v] mỗi khoá. */
    function bezierAt(tr, t) {
        var ts = tr.times, P = tr.points, n = ts.length;
        if (!n) return 0;
        if (t <= ts[0]) return P[0];
        if (t >= ts[n - 1]) return P[(n - 1) * 5];
        var i = 0;
        while (i < n - 2 && ts[i + 1] <= t) i++;
        var t0 = ts[i], t1 = ts[i + 1], dur = t1 - t0, x = t - t0;
        var v0 = P[i * 5], ot = P[i * 5 + 3], ov = P[i * 5 + 4];
        var v1 = P[(i + 1) * 5], it = P[(i + 1) * 5 + 1], iv = P[(i + 1) * 5 + 2];
        var p0x = 0, p0y = v0, p1x = Math.max(0, Math.min(dur, ot)), p1y = v0 + ov;
        var p2x = Math.max(0, Math.min(dur, dur + it)), p2y = v1 + iv, p3x = dur, p3y = v1;
        var lo = 0, hi = 1;
        for (var k = 0; k < BEZ_ITER; k++) {
            var mid = (lo + hi) / 2;
            if (bz(p0x, p1x, p2x, p3x, mid) < x) lo = mid; else hi = mid;
        }
        var lx = bz(p0x, p1x, p2x, p3x, lo), hx = bz(p0x, p1x, p2x, p3x, hi);
        var ly = bz(p0y, p1y, p2y, p3y, lo), hy = bz(p0y, p1y, p2y, p3y, hi);
        var c = hx - lx > 1e-9 ? (x - lx) / (hx - lx) : 0;
        return ly + (hy - ly) * c;
    }
    function keyIndex(ts, t) {
        // khoá cuối có thời gian <= t (-1 nếu trước khoá đầu)
        var lo = 0, hi = ts.length - 1, r = -1;
        while (lo <= hi) {
            var m = (lo + hi) >> 1;
            if (ts[m] <= t + 1e-6) { r = m; lo = m + 1; } else hi = m - 1;
        }
        return r;
    }
    function valueAt(tr, t) {
        var ts = tr.times, vs = tr.values, n = ts.length;
        if (!n) return undefined;
        var i = keyIndex(ts, t);
        if (i < 0) return vs[0];
        if (i >= n - 1) return vs[n - 1];
        var a = vs[i], b = vs[i + 1];
        if (tr.update === 1 || tr.interp === 0 || !interpolable(a) || !interpolable(b)) return a;
        var dur = ts[i + 1] - ts[i];
        var x = dur > 0 ? (t - ts[i]) / dur : 1;
        var c = tr.trans && tr.trans[i] !== undefined ? tr.trans[i] : 1;
        var e = c === 1 ? x : ease(x, c);
        if (tr.interp === 3 || tr.interp === 4) return angleLerp(a, b, e);
        if (tr.interp === 2 && typeof a === 'number') {
            var pre = i > 0 ? vs[i - 1] : a, post = i + 2 < n ? vs[i + 2] : b;
            var preT = i > 0 ? ts[i - 1] - ts[i] : -dur, postT = i + 2 < n ? ts[i + 2] - ts[i] : dur * 2;
            return cubic(pre, a, b, post, e, preT, dur, postT);
        }
        return lerp(a, b, e);
    }

    // ------------------------------------------------------------------ Player
    function Player(node) {
        this.node = node;
        var rn = node.get('root_node');
        this.rootPath = rn && rn.np !== undefined ? rn.np : '..';
        this.lib = {};
        var self = this;
        function addLib(lv) {
            var L = node.res(lv);
            if (!L || L.k !== 'alib') return;
            for (var k in L.anims) {
                if (!L.anims.hasOwnProperty(k)) continue;
                var a = node.res(L.anims[k]);
                if (a && a.k === 'anim') self.lib[k] = a;
            }
        }
        if (node.get('libraries/')) addLib(node.get('libraries/'));
        var libs = node.get('libraries');
        if (libs && typeof libs === 'object' && !libs.$) for (var ln in libs) if (libs.hasOwnProperty(ln)) addLib(libs[ln]);
        this.cur = null; this.name = ''; this.t = 0; this.dir = 1; this.playing = false;
        this.st = 0; this.en = 0;   // đoạn đang chạy [start_time, end_time] (play() = cả animation)
        this.speed = 1;
        this.speedScale = typeof node.get('speed_scale') === 'number' ? node.get('speed_scale') : 1;
        this.queue = [];
        this._endReached = false;
        this._cache = {};
        this._lastKey = {};
        this.onFinished = [];
    }
    Player.prototype.root = function () { return this.node.find(this.rootPath) || this.node.gParent; };
    Player.prototype.has = function (name) { return !!this.lib[name]; };
    Player.prototype.get = function (name) { return this.lib[name] || null; };
    Player.prototype.length = function (name) { var a = this.lib[name || this.name]; return a ? a.length : 0; };
    Player.prototype.mark = function (name, mk) { var a = this.lib[name]; return a && a.marks ? a.marks[mk] : undefined; };
    Player.prototype.isPlaying = function () { return this.playing; };
    function near(a, b) { return Math.abs(a - b) < 1e-5; }
    function secT(a, v, dv) {
        if (v === undefined || v === null || v === '') return dv;
        if (typeof v === 'string') { var m = a.marks ? a.marks[v] : undefined; return m === undefined ? dv : m; }
        return v < 0 ? dv : v;
    }
    /** play(tên, tốc độ = 1, từ cuối = false) = play_section(tên, -1, -1, …). */
    Player.prototype.play = function (name, speed, fromEnd) { this.playSection(name, -1, -1, speed, fromEnd); };
    /** play_backwards(tên) = play(tên, -1, -1.0, true). */
    Player.prototype.playBackwards = function (name) { this.playSection(name, -1, -1, -1, true); };
    /**
     * AnimationPlayer::play_section (Godot 4.4+, play_section_with_markers dùng tên marker): chạy [từ, tới] (giây hoặc
     * tên marker; âm / '' = đầu / cuối animation). Cùng animation đã gán: đang ở cuối đoạn thì quay về đầu đoạn, đang
     * chạy thì thôi, đang dừng giữa chừng thì chạy tiếp từ vị trí đó (play("GenericPopup") sau khi mở tới "Mark" chạy
     * nốt phần đóng). Hết đoạn phát animation_finished như hết animation.
     */
    Player.prototype.playSection = function (name, from, to, speed, fromEnd) {
        name = name || this.name;
        var a = this.lib[name];
        if (!a) { cc.log('MDAnim: thieu animation ' + name + ' (' + this.node.gName + ')'); return; }
        var sp = speed === undefined || speed === null ? 1 : speed;
        var st = secT(a, from, 0), en = secT(a, to, a.length);
        if (!this._endReached) this.queue = [];
        var same = this.name === name;
        this.cur = a; this.st = st; this.en = en;
        this.speed = Math.abs(sp); this.dir = sp < 0 ? -1 : 1;
        if (!same) {
            this.t = fromEnd ? en : st;
            this.name = name;
            this._lastKey = {};
        } else if (fromEnd && (this.t <= st || near(this.t, st))) {      // is_less_or_equal_approx
            this.seek(en, true);
        } else if (!fromEnd && (this.t >= en || near(this.t, en))) {     // is_greater_or_equal_approx
            this.seek(st, true);
        } else if (this.playing) {
            return;
        }
        this._fired = this.t;
        this.playing = true;
        if (_active.indexOf(this) < 0) _active.push(this);
        this.apply(this.t, true);
    };
    /** stop(keep_state = false): vị trí về đầu đoạn; keep_state false thì áp luôn trạng thái ở đó (seek có update). */
    Player.prototype.stop = function (keepState) {
        this.playing = false;
        this.queue = [];
        var i = _active.indexOf(this);
        if (i >= 0) _active.splice(i, 1);
        if (!this.cur) return;
        var start = this.st || 0;
        this.t = start;
        this._fired = start;
        if (!keepState) { this._lastKey = {}; this.apply(start, true); }
    };
    Player.prototype.pause = function () {
        this.playing = false;
        var i = _active.indexOf(this);
        if (i >= 0) _active.splice(i, 1);
    };
    Player.prototype.seek = function (t, update) {
        this.t = t;
        this._fired = t;
        if (update && this.cur) { this._lastKey = {}; this.apply(t, true); }
    };
    Player.prototype.queueAnim = function (name) { this.queue.push(name); };
    Player.prototype.position = function () { return this.t; };
    /** Áp trạng thái animation `name` tại thời điểm t mà không chạy (vd đặt về khung đầu). */
    Player.prototype.applyAt = function (name, t) {
        var a = this.lib[name];
        if (!a) return;
        var keep = this.cur;
        this.cur = a;
        this._lastKey = {};
        this.apply(t, true);
        this.cur = keep;
    };
    Player.prototype.update = function (dt) {
        if (!this.playing || !this.cur) return;
        var a = this.cur, st = this.st, en = this.en, prev = this.t;
        var t = prev + dt * this.speed * this.speedScale * this.dir;
        var done = false, notify = false;
        var span = en - st;
        if (a.loop === 1 && span > 0) {
            if (this.dir > 0 && t >= en) { this._fireMethods(prev, en); prev = st; t = st + ((t - st) % span); this._lastKey = {}; }
            else if (this.dir < 0 && t <= st) { this._fireMethods(prev, st); prev = en; t = en - ((en - t) % span); this._lastKey = {}; }
        } else if (a.loop === 2 && span > 0) {
            if (this.dir > 0 && t >= en) { t = en - (t - en); this.dir = -1; }
            else if (this.dir < 0 && t <= st) { t = st + (st - t); this.dir = 1; }
        } else {
            // LOOP_NONE: Godot kẹp next_pos = CLAMP(next_pos, start, end) (animation_player.cpp _process_playback_data).
            // Vị trí còn ở TRƯỚC đầu đoạn (play_section đoạn sau vị trí hiện tại khi cùng animation đang chạy — vd đóng
            // GenericPopup lúc đang mở chưa tới "Mark") thì nhảy thẳng tới đầu đoạn, không chạy nốt quãng giữa; method chỉ
            // bắn trong khung cuối [đầu đoạn - bước, đầu đoạn] (time - delta .. time như Godot). Chiều lùi đối xứng.
            if (this.dir > 0 && t < st) { prev = st - (t - prev); t = st; }
            else if (this.dir < 0 && t > en) { prev = en + (prev - t); t = en; }
            // tới mép thì hết (chỉ báo nếu trước đó chưa ở mép)
            if (this.dir > 0 && t >= en - 1e-9) { t = en; done = true; notify = prev < en - 1e-9; }
            else if (this.dir < 0 && t <= st + 1e-9) { t = st; done = true; notify = prev > st + 1e-9; }
        }
        this.t = t;
        this._fireMethods(prev, t);
        this.apply(t, false);
        if (done) {
            var finishedName = this.name;
            if (this.queue.length) {
                // _blend_post_process: còn hàng đợi thì chạy tiếp (không phát animation_finished)
                this._endReached = true;
                var nx = this.queue.shift();
                this.playing = false;
                this.play(nx);
                this._endReached = false;
                return;
            }
            this.playing = false;
            var i = _active.indexOf(this);
            if (i >= 0) _active.splice(i, 1);
            if (notify) {
                this.node.emit('animation_finished', finishedName);
                var cbs = this.onFinished.slice();
                for (var k = 0; k < cbs.length; k++) cbs[k](finishedName);
            }
        }
    };
    /** PANDOKU lag (16/11): chỉ số các track method / audio / animation của animation (nhớ trên tài nguyên). */
    function evTracks(a) {
        if (a._mdEv) return a._mdEv;
        var ev = [], tracks = a.tracks;
        for (var i = 0; i < tracks.length; i++) {
            var ty = tracks[i].type;
            if (ty === 'method' || ty === 'audio' || ty === 'animation') ev.push(i);
        }
        a._mdEv = ev;
        return ev;
    }
    Player.prototype._fireMethods = function (from, to) {
        var a = this.cur, tracks = a.tracks, lo = Math.min(from, to), hi = Math.max(from, to);
        var first = this._fired === from && from === (this.dir > 0 ? this.st : this.en);
        var ev = evTracks(a);
        for (var ei = 0; ei < ev.length; ei++) {
            var tr = tracks[ev[ei]];
            var ts = tr.times || [];
            var last = -1;
            for (var k = 0; k < ts.length; k++) {
                var kt = ts[k];
                var hit = (kt > lo + 1e-6 && kt <= hi + 1e-6) || (first && Math.abs(kt - from) < 1e-6);
                if (!hit) continue;
                if (tr.type === 'method') this._call(tr, tr.values[k]);
                else if (tr.type === 'audio') this._audio(tr, tr.clips ? tr.clips[k] : null);
                else last = k;
            }
            // track phát animation: chỉ khoá cuối trong khoảng (AnimationMixer: to_play.back())
            if (last >= 0) this._playKey(tr, tr.clips ? tr.clips[last] : null);
        }
        this._fired = to;
    };
    /**
     * Khoá track "animation" (Animation Playback Track): đích là AnimationPlayer -> play(tên) ("[stop]" = stop). Đích là
     * player nội bộ "<sprite> Track N" của SpineAnimationTrack (spine-godot, không có trong .tscn) -> SpineSprite cha:
     * set_animation(tên, loop, track_index) — tên đuôi "_looped" = bản lặp; đang chạy đúng tên chưa xong thì để yên (play()
     * cùng tên của player nội bộ không chạy lại).
     */
    Player.prototype._playKey = function (tr, clip) {
        if (!clip) return;
        var tg = this._target(tr);
        if (!tg) return;
        var n = tg.node;
        if (tg.spineTrack) {
            var sat = tg.spineTrack, spr = sat.gParent;
            if (spr && spr.lazy) spr = spr.need();
            if (!spr || !spr.get_animation_state) return;
            if (clip === '[stop]') return;
            var loop = false, name = String(clip);
            if (/_looped$/.test(name)) { loop = true; name = name.slice(0, -7); }
            var ti = typeof sat.P.track_index === 'number' ? sat.P.track_index : 0;
            var st = spr.get_animation_state();
            if (!st) return;
            var cur = st.get_current(ti);
            if (cur && cur.get_animation() && cur.get_animation().get_name() === name && cur.get_loop() === loop &&
                (loop || !cur.is_complete())) return;
            var e = st.set_animation(name, loop, ti);
            var md = sat.P.mix_duration;
            if (e && typeof md === 'number' && md >= 0) e.set_mix_duration(md);
            return;
        }
        if (n.lazy) n = n.need();
        var p = n && n.anim ? n.anim() : null;
        if (!p) return;
        if (clip === '[stop]') { p.stop(); return; }
        if (p.has(clip)) p.play(clip);
    };
    Player.prototype._target = function (tr, ti, stamp) {
        var c = this._cache[this.name] || (this._cache[this.name] = {});
        var idx = ti !== undefined ? ti : this.cur.tracks.indexOf(tr);    // PANDOKU lag: apply truyền chỉ số track
        // đích đã free: Godot xoá cache khi node rời cây (AnimationMixer) -> tìm lại theo đường dẫn
        var e = c[idx];
        if (e !== undefined) {
            if (!e) return e;
            // PANDOKU lag (16/11): cùng lượt apply (stamp) node này đã xét còn sống -> khỏi gọi gone() lần nữa
            if (stamp && e.node._mdAlive === stamp) return e;
            if (!gone(e.node)) { if (stamp) e.node._mdAlive = stamp; return e; }
        }
        var path = tr.path || '', colon = path.indexOf(':');
        var np = colon >= 0 ? path.substring(0, colon) : path, prop = colon >= 0 ? path.substring(colon + 1) : '';
        var root = this.root();
        if (root && tr.type === 'animation' && / Track \d+$/.test(np)) {
            // player nội bộ của SpineAnimationTrack: clip của nó chỉ đặt animation_name / loop lên track (spine-godot đọc lại
            // mỗi khung) -> lái thẳng SpineSprite, kể cả khi .tscn lưu sẵn node player (home_page LogoSpine Track 0)
            var sat = root.find(np.replace(/\/[^\/]*$/, ''));
            if (sat && sat.gType === 'SpineAnimationTrack') { c[idx] = { node: sat, spineTrack: sat, prop: '' }; return c[idx]; }
        }
        var node = root ? root.find(np || '.') : null;
        if (!node) cc.log('MDAnim: ' + this.node.gName + '/' + this.name + ' khong thay node ' + np);
        c[idx] = node ? { node: node, prop: prop } : null;
        return c[idx];
    };
    Player.prototype._call = function (tr, v) {
        var tg = this._target(tr);
        if (!tg || !v) return;
        var m = v.method, args = v.args || [];
        tg.node.callG(m, args);
    };
    Player.prototype._audio = function (tr, clip) {
        if (!clip || typeof MDSound === 'undefined') return;
        var st = this.node.res(clip.stream);
        if (st && st.path) MDSound.playPath(st.path);
    };
    var _applySeq = 0;
    Player.prototype.apply = function (t, force) {
        var a = this.cur;
        if (!a) return;
        var tracks = a.tracks, stamp = ++_applySeq;
        for (var i = 0; i < tracks.length; i++) {
            var tr = tracks[i];
            if (tr.type === 'value') {
                var tg = this._target(tr, i, stamp);
                if (!tg) continue;
                if (tr.update === 1 || !interpolable(tr.values && tr.values[0])) {
                    var ki = keyIndex(tr.times, t);
                    if (ki < 0) ki = 0;
                    if (!force && this._lastKey[i] === ki) continue;
                    this._lastKey[i] = ki;
                    tg.node.setProp(tg.prop, tr.values[ki]);
                } else {
                    tg.node.setProp(tg.prop, valueAt(tr, t));
                }
            } else if (tr.type === 'bezier') {
                var tb = this._target(tr, i, stamp);
                if (tb) tb.node.setProp(tb.prop, bezierAt(tr, t));
            }
        }
    };

    /**
     * Node đã free (queue_free cả cây) hoặc JSB đã nhả: AnimationPlayer của Godot mất theo cây, đích rời cây. Chỗ giữ lười
     * (free() không đánh dấu): xét node thật của nó, chưa dựng thì xét tổ tiên thật gần nhất.
     */
    function gone(n) {
        if (!n) return false;
        if (n.lazy) {
            if (n.real) return gone(n.real);
            for (var p = n.gParent; p; p = p.gParent) if (!p.lazy) return gone(p);
            return false;
        }
        return !!n._gdead || !!(cc.sys.isObjectValid && !cc.sys.isObjectValid(n));
    }
    function tick(dt) {
        var list = _active.slice();
        for (var i = 0; i < list.length; i++) {
            var p = list[i];
            // bỏ khỏi danh sách KHÔNG áp gì: stop() áp lại trạng thái đầu lên đích đã chết -> setColor : Invalid Native
            // Object, rồi stop() lần hai trong catch ném ra ngoài tick (ô sao tutorial free giữa CrossOutAppear: SIGSEGV)
            if (gone(p.node)) { p.pause(); continue; }
            try {
                p.update(dt);
            } catch (e) {
                cc.log('MDAnim.tick ' + (p.node ? p.node.gName : '?') + '/' + p.name + ': ' + e);
                p.pause();
            }
        }
    }
    /** Gỡ mọi player thuộc cây đã huỷ (trang đóng). */
    function release(root) {
        _active = _active.filter(function (p) {
            var n = p.node;
            while (n) { if (n === root) return false; n = n.gParent; }
            return true;
        });
    }

    /** Thoát game (scene cocos bị huỷ): bỏ mọi player đang chạy — node của chúng đã chết. */
    function reset() { _active = []; }

    return { Player: Player, tick: tick, reset: reset, release: release, ease: ease, valueAt: valueAt, bezierAt: bezierAt,
        active: function () { return _active.length; } };
})();
