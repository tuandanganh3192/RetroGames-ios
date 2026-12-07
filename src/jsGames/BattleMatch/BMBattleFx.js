// FILE: src/jsGames/BattleMatch/BMBattleFx.js
/**
 * BMBattleFx — đồ nghề hình dùng chung của màn trận (MatchScene gốc của Battle Match 3) cho BMBattleBoard / BMBattleLayer.
 *
 *   Tweens   bộ chạy tween kiểu DOTween theo khung của lớp trận: mỗi tween là một chuỗi bước (DOTween Sequence), thời gian
 *            dư của bước trước chuyển sang bước sau; giá trị đầu đọc lúc bước bắt đầu (DOTween Startup). Ease mặc định
 *            OutQuad (DOTweenSettings.defaultEaseType = 6). Tween gốc KHÔNG bị kill khi tạo tween mới lên cùng node: hai
 *            tween cùng ghi thì cái tạo sau thắng (xử lý sau trong khung) — giữ y hệt. Chạy cả lúc BMMatch dừng (popup
 *            dừng gốc chỉ bật MatchSceneInit.isPause, không đụng Time.timeScale).
 *   toStage / fromStage   toạ độ cục bộ <-> stage (px gốc, gốc ở tâm màn = gốc thế giới Unity của MatchScene).
 *   play     BMParticle.play có chặn lỗi.
 *   fire     FireProjectile (RVA 0x328AFC) + lambda tới đích (0x328F3C): concentrateEffect ở điểm đầu + firingSound; đạn
 *            trong vỏ, vỏ.up = hướng bay, DOMove tới đích dur giây; tới nơi: behitEffect ở đích, behitSound, thu đạn, cb.
 *   Noti     TourNotiBehavior (thông báo "x{n} MATCHES" trượt từ mép trái).
 *   screen   DatabaseCenter.InitScreenSize: screenWidth (khung 16:9 trong màn), screenMinX.
 * Mọi số đo px gốc (1 m Unity = 100 px).
 */
var BMBattleFx = (function () {
    var D2R = Math.PI / 180;
    function outQuad(u) { return u * (2 - u); }
    function lin(u) { return u; }

    // ------------------------------------------------------------------ tween
    function Tweens() { this.list = []; }
    Tweens.prototype = {
        /**
         * Chuỗi bước trên node: bước = {d (giây), ease (mặc định OutQuad), begin(), at(k)} | {call: fn}. tag để kill có
         * chọn lọc. Trả bản ghi (w.dead = xong / bị huỷ).
         */
        seq: function (node, steps, tag) {
            var w = { n: node, s: steps, i: 0, t: 0, on: false, tag: tag === undefined ? null : tag, dead: false };
            this.list.push(w);
            return w;
        },
        /** Một bước. */
        one: function (node, step, tag) { return this.seq(node, [step], tag); },
        /** Gọi fn sau d giây (AppendInterval + AppendCallback / WaitForSeconds của hình). */
        after: function (d, fn, node, tag) { return this.seq(node || null, [{ d: d }, { call: fn }], tag); },
        update: function (dt) {
            var L = this.list.slice(), i;
            for (i = 0; i < L.length; i++) if (!L[i].dead) this._run(L[i], dt);
            for (i = this.list.length - 1; i >= 0; i--) if (this.list[i].dead) this.list.splice(i, 1);
        },
        _run: function (w, dt) {
            while (!w.dead && w.i < w.s.length) {
                var st = w.s[w.i];
                if (st.call) { w.i++; st.call(); continue; }
                if (!w.on) { w.on = true; w.t = 0; if (st.begin) st.begin(); }
                var d = st.d || 0, take = Math.min(dt, d - w.t);
                if (take > 0) { w.t += take; dt -= take; }
                // bước xong thì đặt đúng giá trị cuối (DOTween Complete), không để sai số cộng dồn của dt
                var fin = w.t >= d - 1e-9, u = fin || !(d > 0) ? 1 : w.t / d;
                if (st.at) st.at((st.ease || outQuad)(u));
                if (fin) { w.i++; w.on = false; continue; }
                return;
            }
            if (w.i >= w.s.length) w.dead = true;
        },
        /** DOKill: huỷ tween của node (tag bỏ trống = mọi tween của node). */
        kill: function (node, tag) {
            for (var i = 0; i < this.list.length; i++) {
                var w = this.list[i];
                if (w.n === node && (tag === undefined || w.tag === tag)) w.dead = true;
            }
        },
        busy: function (node, tag) {
            for (var i = 0; i < this.list.length; i++) {
                var w = this.list[i];
                if (!w.dead && w.n === node && (tag === undefined || w.tag === tag)) return true;
            }
            return false;
        },
        clear: function () { for (var i = 0; i < this.list.length; i++) this.list[i].dead = true; this.list = []; }
    };

    // bước dựng sẵn (giá trị đầu đọc lúc bước bắt đầu)
    /** DOMove / DOLocalMove (x hay y null = trục đó giữ nguyên: DOMoveX / DOMoveY). */
    function move(n, d, x, y, ease) {
        var x0 = 0, y0 = 0;
        return { d: d, ease: ease, begin: function () { x0 = n.getPositionX(); y0 = n.getPositionY(); },
                 at: function (k) {
                     if (x !== null) n.setPositionX(k === 1 ? x : x0 + (x - x0) * k);
                     if (y !== null) n.setPositionY(k === 1 ? y : y0 + (y - y0) * k);
                 } };
    }
    /** DOScale (x, y tuyệt đối). */
    function scale(n, d, sx, sy, ease) {
        var a = 1, b = 1;
        return { d: d, ease: ease, begin: function () { a = n.getScaleX(); b = n.getScaleY(); },
                 at: function (k) {
                     n.setScaleX(k === 1 ? sx : a + (sx - a) * k);
                     if (sy !== null) n.setScaleY(k === 1 ? sy : b + (sy - b) * k);
                 } };
    }
    /** DOFade (tk2d: alpha màu sprite) -> opacity 0..255. */
    function fade(n, d, op, ease) {
        var o0 = 255;
        return { d: d, ease: ease, begin: function () { o0 = n.getOpacity(); },
                 at: function (k) { n.setOpacity(Math.round(o0 + (op - o0) * k)); } };
    }
    /**
     * DOTween.Punch (DOPunchPosition / DOPunchScale; SetPunch ép OutQuad từng đoạn, cộng vào giá trị lúc bắt đầu):
     * floor(vibrato x dur) đoạn (tối thiểu 2), đoạn i dài tỉ lệ (i + 1); đích: +punch, rồi lần lượt -punch / +punch kẹp độ
     * lớn theo strength (giảm strength / số đoạn sau mỗi đoạn; đoạn lẻ x elasticity), đoạn cuối về 0.
     * get() -> [a, b], set(a, b).
     */
    function punch(get, set, dx, dy, dur, vib, el) {
        var it = Math.max(2, Math.floor(vib * dur + 1e-4)), mag = Math.sqrt(dx * dx + dy * dy), st = mag, dec = mag / it;
        var sum = it * (it + 1) / 2, keys = [], i, base = [0, 0];
        el = el === undefined ? 1 : el;
        for (i = 0; i < it; i++) {
            var k = 0;
            if (i < it - 1) {
                k = i === 0 ? 1 : (mag > 0 ? Math.min(1, (i % 2 ? st * el : st) / mag) : 0) * (i % 2 ? -1 : 1);
                st -= dec;
            }
            keys.push(k);
        }
        var steps = [{ d: 0, begin: function () { base = get(); } }], prev = 0;
        for (i = 0; i < it; i++) {
            steps.push((function (a, b, d) {
                return { d: d, at: function (e) { var q = a + (b - a) * e; set(base[0] + dx * q, base[1] + dy * q); } };
            })(prev, keys[i], dur * (i + 1) / sum));
            prev = keys[i];
        }
        return steps;
    }
    function punchPos(n, dx, dy, dur, vib, el) {
        return punch(function () { return [n.getPositionX(), n.getPositionY()]; },
                     function (a, b) { n.setPosition(a, b); }, dx, dy, dur, vib, el);
    }
    function punchScale(n, dx, dy, dur, vib, el) {
        return punch(function () { return [n.getScaleX(), n.getScaleY()]; },
                     function (a, b) { n.setScaleX(a); n.setScaleY(b); }, dx, dy, dur, vib, el);
    }
    /**
     * DOLocalJump(end, power, numJumps, dur) của DOTween: X / Z tuyến tính, Y = tween tương đối +power OutQuad lặp Yoyo
     * 2 x numJumps lần, cộng dần (end.y - y đầu) x OutQuad(tỉ lệ đã chạy); cả Sequence mang ease mặc định OutQuad.
     */
    function jump(n, d, ex, ey, power, jumps) {
        var x0 = 0, y0 = 0;
        jumps = Math.max(1, jumps || 1);
        return { d: d, ease: lin, begin: function () { x0 = n.getPositionX(); y0 = n.getPositionY(); },
                 at: function (u) {
                     var s = outQuad(u), e = s * jumps * 2, k = Math.min(Math.floor(e), jumps * 2 - 1), f = e - k;
                     n.setPosition(x0 + (ex - x0) * s, y0 + power * outQuad(k % 2 ? 1 - f : f) + (ey - y0) * outQuad(s));
                 } };
    }

    // ------------------------------------------------------------------ toạ độ
    /** Điểm (x, y) cục bộ của n -> stage: nhân biến đổi các cha tới node stage (._bmStage). Node cocos rỗng neo (0, 0). */
    function toStage(n, x, y) {
        x = x || 0; y = y || 0;
        while (n && !n._bmStage) {
            var a = -(n.getRotation ? n.getRotation() : 0) * D2R, c = Math.cos(a), s = Math.sin(a);
            var px = x * n.getScaleX(), py = y * n.getScaleY();
            x = px * c - py * s + n.getPositionX();
            y = px * s + py * c + n.getPositionY();
            n = n.getParent();
        }
        return { x: x, y: y };
    }
    /** Điểm stage -> toạ độ cục bộ của n. */
    function fromStage(n, x, y) {
        var chain = [], p;
        for (p = n; p && !p._bmStage; p = p.getParent()) chain.push(p);
        for (var i = chain.length - 1; i >= 0; i--) {
            var q = chain[i], a = -(q.getRotation ? q.getRotation() : 0) * D2R, c = Math.cos(a), s = Math.sin(a);
            var dx = x - q.getPositionX(), dy = y - q.getPositionY();
            x = (dx * c + dy * s) / (q.getScaleX() || 1);
            y = (-dx * s + dy * c) / (q.getScaleY() || 1);
        }
        return { x: x, y: y };
    }

    // ------------------------------------------------------------------ hiệu ứng
    function play(name, parent, x, y, o) {
        if (!name || !parent || typeof BMParticle === 'undefined') return null;
        try { return BMParticle.play(name, parent, x, y, o || {}); }
        catch (e) { cc.log('BMBattleFx ' + name + ': ' + e); return null; }
    }
    function sound(name, free, boost) { if (name && typeof BMSound !== 'undefined') BMSound.play(name, free, boost); }
    function epd(ele) {
        var L = BMFxRef.ldd.elementProjectileDatas;
        return L[ele] || L[0];
    }
    function copy(o, more) {
        var r = {}, k;
        for (k in o || {}) r[k] = o[k];
        for (k in more || {}) r[k] = more[k];
        return r;
    }
    /**
     * FireProjectile(start, end, dur, cb) của member / địch / rương. par = node hiệu ứng (toạ độ stage), o = tuỳ chọn
     * BMParticle (zw, bg) ở điểm đầu; o.endPar / o.endZw = node + z thế giới của behitEffect ở đích (gốc Spawn ở endPos,
     * z khác điểm đầu: đạn địch bay từ quái - 7,5 m tới block - 1 m). Không có hiệu ứng đạn (thiếu prefab) thì vẫn gọi cb
     * đúng giờ qua tw.
     */
    function fire(tw, par, ele, x0, y0, x1, y1, dur, cb, o) {
        var P = epd(ele), done = false;
        o = o || {};
        var oe = copy(o, o.endZw === undefined ? null : { zw: o.endZw }), pe = o.endPar || par;
        delete oe.endPar; delete oe.endZw;
        o = copy(o);
        delete o.endPar; delete o.endZw;
        play(P.concentrateEffect, par, x0, y0, o);
        sound(P.firingSound);
        var pr = play(P.projectile, par, x0, y0, copy(o, { up: [x1 - x0, y1 - y0] }));
        function arrive() {
            if (done) return;
            done = true;
            play(P.behitEffect, pe, x1, y1, oe);
            sound(P.behitSound);
            if (pr) pr.stop();
            if (cb) cb();
        }
        if (pr && !pr.dead) pr.moveTo(dur, x1, y1, arrive);
        else tw.after(dur, arrive);
        return pr;
    }

    // ------------------------------------------------------------------ TourNotiBehavior
    /**
     * TourNotiBehavior.Init(showPosX, hidePosX, moveDur, stayDur) (RVA 0x27722C): notiObj = chính node thông báo, bật lên,
     * đặt ở hidePos (x ẩn, y / z giữ). SetNoti (0x277410): sequence cũ còn chạy thì sequence MỚI = về hidePos (moveDur) ->
     * đổi chữ -> ra showPos (moveDur) -> chờ stayDur -> về hidePos; không thì đổi chữ ngay rồi ra / chờ / về. Sequence cũ
     * KHÔNG bị kill (hai cái cùng ghi x, cái mới thắng). DOMoveX: x thế giới = x cục bộ (cha NotificationCenter ở x 0).
     */
    function Noti(tw, node, text, showX, hideX, moveDur, stayDur) {
        this.tw = tw; this.n = node; this.text = text;
        this.showX = showX; this.hideX = hideX; this.md = moveDur; this.sd = stayDur;
        this.cur = null;
        if (node) { node.setVisible(true); node.setPositionX(hideX); }
    }
    Noti.prototype.set = function (s) {
        var self = this, n = this.n, steps = [];
        if (!n) return;
        if (this.cur && !this.cur.dead) {
            steps.push(move(n, this.md, this.hideX, null));
            steps.push({ call: function () { BMLayout.setText(self.text, s); } });
        } else BMLayout.setText(this.text, s);
        steps.push(move(n, this.md, this.showX, null), { d: this.sd }, move(n, this.md, this.hideX, null));
        this.cur = this.tw.seq(n, steps, 'noti');
    };

    /**
     * DatabaseCenter.InitScreenSize 0x31B89C: khung ScreenExtents W = 2 hx, H = 2 hy px; cao / rộng lệch 16:9 quá 0,1 mà
     * thấp hơn (máy rộng) thì screenWidth = H x 9 / 16 ở giữa, còn lại giữ W. extendedLowerLeft.x = -hx.
     */
    function screen(hx, hy) {
        var W = hx * 2, H = hy * 2, r = H / W, w = W;
        if (Math.abs(1.7777778 - r) > 0.1 && r < 1.7777778) w = H * 0.0625 * 9;
        return { w: w, minX: -w / 2, extMinX: -hx };
    }

    return {
        Tweens: Tweens, outQuad: outQuad, lin: lin,
        move: move, scale: scale, fade: fade, punch: punch, punchPos: punchPos, punchScale: punchScale, jump: jump,
        toStage: toStage, fromStage: fromStage,
        play: play, sound: sound, epd: epd, fire: fire, copy: copy,
        Noti: Noti, screen: screen
    };
})();
