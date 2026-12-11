// FILE: src/jsGames/PixelFist/PFFight.js
/**
 * PFFight — một trận: PFMatch + tay cầm người chơi (PFPad, bên 0) + máy (PFAI, hoặc bao cát TRAINING) + PFView + PFHud.
 * Bước cố định 60 khung / giây (dồn dt, tối đa 4 bước / lần vẽ); K.O. thì chậm 1/3 trong ~1 giây cho đã mắt.
 * Tạm dừng: RESUME / MOVE LIST / (TRAINING: bao cát đứng, ngồi, nhảy, đỡ hết, máy đánh) / RESTART / QUIT.
 * Hết trận -> chờ 2,5 giây -> cfg.onEnd({ won, draw, score }).
 *
 * cfg = { mode: 'arcade' | 'versus' | 'training', p1, p2, lv (độ khó máy 0..1), stage, score (điểm ARCADE mang sang),
 *         stageNo (thứ tự trận ARCADE), onEnd, onQuit }.
 * Không đặt method tên pause / resume (cc.Node JSB có sẵn, đặt trùng là bẫy).
 */
var PFFight = cc.Node.extend({
    ctor: function (cfg) {
        this._super();
        this.cfg = cfg;
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, self = this;
        this.W = W; this.H = H;
        PFArt.need(cfg.p1, cfg.p2);
        this.m = new PFMatch(cfg.p1, cfg.p2, { training: cfg.mode === 'training', stage: cfg.stage });
        this.view = new PFView(W, H, this.m);
        this.addChild(this.view, 0);
        this.hud = new PFHud(W, H, this.m, { mode: cfg.mode, me: 0 });
        this.addChild(this.hud, 5);
        this.pad = new PFPad(W, H, function () { self._openPause(); });
        this.addChild(this.pad, 6);
        if (cfg.mode === 'training') this.cpu = new PFFight.Dummy(this.m, 1);
        else this.cpu = new PFAI(this.m, 1, cfg.lv === undefined ? 0.5 : cfg.lv, (Date.now() & 0x7fffffff) + 7);
        this.score = cfg.score || 0;
        this.hud.setScore(this.score);
        this._acc = 0; this._slow = 0; this._slowT = 0; this._overT = -1; this._done = false; this._paused = false;
        this._pz = null;
        PFSound.music('st_' + this.m.stage, true);
        this.scheduleUpdate();
    },

    update: function (dt) {
        if (this._paused || this._done) return;
        if (dt > 0.1) dt = 0.1;
        this._acc += dt;
        var step = 1 / 60, n = 0;
        while (this._acc >= step && n < 4) {
            this._acc -= step;
            n++;
            if (this._slow > 0) {                     // K.O.: lõi chạy 1 khung mỗi 3 khung vẽ
                this._slow--;
                if (++this._slowT % 3) continue;
            }
            this._step();
            if (this._done) return;
        }
        this.view.render();
        this.hud.tick();
        this.pad.setSuper(this.m.f[0].meter >= PFData.SUPER_COST);
    },

    _step: function () {
        var m = this.m;
        this.cpu.step();
        m.step(this.pad.dir, this.pad.btn, this.cpu.dir, this.cpu.btn);
        if (m.evN) {
            this.view.onEvents();
            this.hud.onEvents();
            PFSound.onEvents(m, 0);
            this._events();
        }
        if (m.over >= 0) {
            if (this._overT < 0) this._overT = 150;
            else if (--this._overT <= 0) this._finish();
        }
    },

    _events: function () {
        var m = this.m, arc = this.cfg.mode === 'arcade';
        for (var i = 0; i < m.evN; i++) {
            var e = m.evs[i];
            switch (e.k) {
                case 'hit':
                    if (e.i === 0 && arc) this.score += 100 * e.v;
                    if (e.v >= 3) this._vib(e.i === 1 ? 0.05 : 0.03);
                    break;
                case 'roundko':
                    this._slow = 60; this._slowT = 0;
                    this._vib(0.12);
                    if (arc && e.i === 0) this._roundBonus();
                    break;
                case 'timeup':
                    if (arc && e.i === 0) this._roundBonus();
                    break;
                case 'perfect':
                    if (arc && e.i === 0) this.score += 5000;
                    break;
                case 'super':
                    this._vib(0.04);
                    break;
            }
        }
        if (arc) this.hud.setScore(this.score);
    },

    _roundBonus: function () {
        var f = this.m.f[0];
        this.score += 1000 + this.m.time * 100 + Math.round(f.hp / f.maxHp * 3000);
    },

    _vib: function (sec) {
        if (!PFSave.get().vib) return;
        try { if (cc.Device && cc.Device.vibrate) cc.Device.vibrate(sec); } catch (e) { /* máy không rung được */ }
    },

    _finish: function () {
        if (this._done) return;
        this._done = true;
        var m = this.m, cb = this.cfg.onEnd;
        if (cb) cb({ won: m.over === 0, draw: m.over === 2, score: this.score });
    },

    // ------------------------------------------------------------ tạm dừng
    _openPause: function () {
        if (this._paused || this._done) return;
        this._paused = true;
        this.pad.reset();
        PFSound.pause(true);
        var W = this.W, H = this.H, u = H / 500, self = this, tr = this.cfg.mode === 'training';
        var ov = new PFUi.Overlay(W, H, 170);
        this.addChild(ov, 20);
        this._pz = ov;
        var t = PFArt.label('PAUSE', 40 * u, { color: [255, 220, 90] });
        t.setPosition(W / 2, H - 104 * u);                 // dưới dòng điểm của HUD (H - 64u), không đè
        ov.addChild(t, 2);
        var y = H - 168 * u, gap = 58 * u, bw = 260 * u, bh = 44 * u;
        ov.add(PFUi.button('RESUME', bw, bh, function () { self._closePause(); }, { size: 20 * u, color: [40, 120, 70] }), W / 2, y);
        y -= gap;
        ov.add(PFUi.button('MOVE LIST', bw, bh, function () { self._moveList(); }, { size: 20 * u }), W / 2, y);
        y -= gap;
        if (tr) {
            var dm = this.cpu, db = ov.add(PFUi.button('DUMMY: ' + PFFight.Dummy.NAMES[dm.mode], bw, bh, function () {
                dm.setMode((dm.mode + 1) % PFFight.Dummy.NAMES.length);
                db.setText('DUMMY: ' + PFFight.Dummy.NAMES[dm.mode]);
            }, { size: 18 * u, color: [90, 70, 30] }), W / 2, y);
            y -= gap;
        }
        if (this.cfg.mode !== 'arcade') {
            ov.add(PFUi.button('RESTART', bw, bh, function () { self._restart(); }, { size: 20 * u }), W / 2, y);
            y -= gap;
        }
        ov.add(PFUi.button('QUIT', bw, bh, function () {
            if (self._done) return;
            self._done = true;
            PFSound.stopAll();
            PFSound.pause(false);                            // không gỡ thì nhạc tiêu đề phát ra trong trạng thái pause (câm)
            if (self.cfg.onQuit) self.cfg.onQuit();
        }, { size: 20 * u, color: [120, 40, 50] }), W / 2, y);
    },

    _closePause: function () {
        if (!this._paused) return;
        if (this._pz) { this._pz.removeFromParent(true); this._pz = null; }
        if (this._ml) { this._ml.removeFromParent(true); this._ml = null; }
        this._paused = false;
        this._acc = 0;
        this.pad.reset();
        PFSound.pause(false);
    },

    _moveList: function () {
        var W = this.W, H = this.H, u = H / 500, self = this, ch = this.m.f[0].ch;
        var ov = new PFUi.Overlay(W, H, 220);
        this.addChild(ov, 21);
        this._ml = ov;
        var pw = Math.min(W - 40 * u - 2 * PFUi.safeX(), 700 * u), ph = H - 60 * u;   // iOS ngang: bảng không lấn tai thỏ
        var pn = PFUi.panel(pw, ph);
        pn.setPosition(W / 2, H / 2);
        ov.addChild(pn, 0);
        var t = PFArt.label(ch.name + '  -  ' + ch.style, 24 * u, { color: [255, 220, 90] });
        t.setPosition(W / 2, H - 62 * u);
        ov.addChild(t, 2);
        // mỗi dòng: hình nút / cần (đúng hình trên màn) bên trái, tên chiêu bên phải — không chữ P / K / S / X, không QCF
        var y = H - 120 * u, x0 = W / 2 - pw / 2 + 44 * u, rows = [], names = [];
        for (var i = 0; i < ch.spList.length; i++) rows.push(ch.spList[i]);
        rows.push(ch.supMove);
        for (var r = 0; r < rows.length; r++) {
            var mv = rows[r];
            var ic = PFUi.icons(PFUi.moveIcons(mv), 36 * u);
            ic.setPosition(x0, y);
            ov.addChild(ic, 2);
            var nm = PFArt.label(mv.name || mv.id.toUpperCase(), 19 * u, { color: mv.super ? [255, 160, 90] : [255, 255, 255], ax: 0 });
            nm.setPosition(x0 + 150 * u, mv.super ? y + 8 * u : y);
            ov.addChild(nm, 2);
            names.push(nm);
            if (mv.super) {
                var bar = PFArt.label('USES 1 BAR OF SUPER METER', 11 * u, { color: [160, 210, 255], ax: 0, lite: true });
                bar.setPosition(x0 + 150 * u, y - 13 * u);
                ov.addChild(bar, 2);
            }
            y -= 60 * u;
        }
        // cơ bản: ném / chuỗi đòn / đỡ — cũng bằng hình
        var tips = [[['f', '+', 'P'], 'CLOSE = THROW'], [['P', 'P', 'P', '/', 'K', 'K'], 'COMBO'], [['b'], 'HOLD = BLOCK']];
        for (var k = 0; k < tips.length; k++) {
            var ti = PFUi.icons(tips[k][0], 26 * u), tt = PFArt.label(tips[k][1], 12 * u, { color: [200, 200, 220], ax: 0, lite: true });
            var tw = ti._w + 8 * u + tt.textWidth(), tx = W / 2 + (k - 1) * pw / 3 - tw / 2;
            ti.setPosition(tx, 112 * u);
            ov.addChild(ti, 2);
            tt.setPosition(tx + ti._w + 8 * u, 112 * u);
            ov.addChild(tt, 2);
        }
        // khoảng trống bên phải: võ sĩ cả người nhìn sang danh sách, lần lượt diễn từng chiêu và sáng tên chiêu đó
        ov.addChild(new PFShowcase(ch, rows, names, W / 2 + pw / 2 - 135 * u, 150 * u, Math.min(200 * u, 175 * u * ch.size)), 1);
        ov.add(PFUi.button('BACK', 180 * u, 40 * u, function () {
            ov.removeFromParent(true);
            self._ml = null;
        }, { size: 18 * u }), W / 2, 52 * u);
    },

    _restart: function () {
        this._closePause();
        this._done = true;
        if (this.cfg.onRestart) this.cfg.onRestart();
    },

    onBack: function () {
        if (this._ml) { this._ml.removeFromParent(true); this._ml = null; return; }
        if (this._paused) this._closePause();
        else this._openPause();
    }
});

/** Bao cát TRAINING: 0 đứng, 1 ngồi, 2 nhảy liên tục, 3 đỡ hết, 4 máy đánh (PFAI 0,5). */
PFFight.Dummy = function (m, idx) {
    this.m = m; this.idx = idx;
    this.dir = 5; this.btn = 0;
    this.mode = 0;
    this.ai = new PFAI(m, idx, 0.5, 99);
    this.t = 0;
};
PFFight.Dummy.NAMES = ['STAND', 'CROUCH', 'JUMP', 'BLOCK ALL', 'CPU'];
PFFight.Dummy.prototype = {
    setMode: function (k) { this.mode = k; this.ai.reset(); },
    step: function () {
        var me = this.m.f[this.idx], o = this.m.f[1 - this.idx];
        this.btn = 0;
        this.t++;
        switch (this.mode) {
            case 0: this.dir = 5; break;
            case 1: this.dir = 2; break;
            case 2: this.dir = (this.t % 50) < 6 ? 8 : 5; break;
            case 3: {
                var away = me.x > o.x ? 6 : 4;
                var high = o.y > 0 || (o.st === PFFighter.S.MOVE && o.mv && o.mv.lvl === 'H');
                this.dir = high ? away : away - 3;
                break;
            }
            default: this.ai.step(); this.dir = this.ai.dir; this.btn = this.ai.btn;
        }
    }
};

/**
 * Võ sĩ cả người trong bảng chiêu (anh muốn lấp khoảng trống bên phải, 29/10): đứng thở, rồi lần lượt diễn từng dòng —
 * chạy khung hoạt cảnh của chiêu đó (pf_anims), giữ khung ra đòn một nhịp, sáng tên chiêu; xong về đứng, sang dòng sau.
 * Chạy cả khi trận đang tạm dừng (lớp riêng, scheduleUpdate). Dãy khung dựng sẵn trong ctor, không tạo gì mỗi khung.
 * Thiếu art thì để trống.
 */
var PFShowcase = cc.Node.extend({
    ctor: function (ch, rows, names, x, feet, h) {
        this._super();
        this.names = names; this.rows = rows;
        var idle = PFArt.anim(ch.id, 'idle');
        if (!idle) return;
        this.idle = idle.frames[0];
        this.seqs = [];
        for (var i = 0; i < rows.length; i++) {
            var a = PFArt.anim(ch.id, rows[i].id), q = [];
            if (a) {
                for (var j = 0; j < a.frames.length; j++) q.push([a.frames[j], 0.12]);
                var hit = a.split ? a.frames[Math.min(a.frames.length, a.split[0]) - 1] : a.frames[a.frames.length - 1];
                q.push([hit, 0.7]);
            }
            this.seqs.push(q);
        }
        this.k = h / 205;                                    // art.py chuẩn hoá tư thế đứng cao 205 px
        this.spr = new cc.Sprite(this.idle);
        this.spr.setAnchorPoint(0.5, 0);
        this.spr.setPosition(x, feet);
        this.spr.setScale(-this.k, this.k);                  // nhìn sang trái, về phía danh sách
        this.addChild(this.spr);
        this.row = -1; this.seq = null; this.si = 0; this.st = 0; this.wait = 0.9; this._t = 0;
        this.scheduleUpdate();
    },

    _mark: function (i, on) {
        var nm = this.names[i];
        if (nm) nm.setTextColor(on ? [255, 230, 90] : this.rows[i].super ? [255, 160, 90] : [255, 255, 255]);
    },

    update: function (dt) {
        if (!this.spr) return;
        this._t += dt;
        if (!this.seq) {
            this.spr.setScale(-this.k, this.k * (1 + 0.015 * Math.sin(this._t * 3)));
            this.wait -= dt;
            if (this.wait > 0) return;
            this.row = (this.row + 1) % this.seqs.length;
            if (!this.seqs[this.row].length) { this.wait = 0.2; return; }
            this.seq = this.seqs[this.row]; this.si = 0; this.st = this.seq[0][1];
            this.spr.setScale(-this.k, this.k);
            this.spr.setSpriteFrame(this.seq[0][0]);
            this._mark(this.row, true);
            return;
        }
        this.st -= dt;
        if (this.st > 0) return;
        this.si++;
        if (this.si < this.seq.length) {
            this.spr.setSpriteFrame(this.seq[this.si][0]);
            this.st = this.seq[this.si][1];
            return;
        }
        this.seq = null;
        this.spr.setSpriteFrame(this.idle);
        this._mark(this.row, false);
        this.wait = 0.9;
    }
});
