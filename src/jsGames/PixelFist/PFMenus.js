// FILE: src/jsGames/PixelFist/PFMenus.js
/**
 * Các màn ngoài trận PixelFist: tiêu đề (ARCADE / VERSUS / TRAINING / OPTIONS), chọn võ sĩ, màn VS, CONTINUE?, kết quả
 * VERSUS, phim kết ARCADE. Hình hôm nay là hình tạm (khối màu + chữ); art ZPS thay vào qua PFArt (title_bg.webp, logo.webp,
 * pt_<võ sĩ> chân dung, vs_<võ sĩ>.png tranh to) — không có file thì giữ hình tạm.
 * Mỗi màn là một cc.Node con của scene (scene._swap), có onBack().
 */

/** Nền chung: ảnh `file` nếu có, không thì dải màu. */
function PFBackdrop(W, H, file, top, bot) {
    var img = PFArt.image(file);
    if (img) {
        var s = img.getContentSize(), k = Math.max(W / s.width, H / s.height);
        img.setScale(k);
        img.setPosition(W / 2, H / 2);
        return img;
    }
    var g = new cc.LayerGradient(cc.color(top[0], top[1], top[2], 255), cc.color(bot[0], bot[1], bot[2], 255));
    g.setContentSize(W, H);
    return g;
}

/** Chân dung võ sĩ cỡ d (art pt_<id> hoặc ô màu + chữ đầu). */
function PFPortrait(id, d) {
    var sp = PFArt.sprite('pt_' + id);
    if (sp) { sp.setScale(d / sp.getContentSize().width); return sp; }
    var ch = PFData.char(id), rgb = PFArt.temp(id), n = new cc.Node();
    n.setCascadeOpacityEnabled(true);
    var bg = PFArt.block(rgb[0], d, d);
    bg.setPosition(-d / 2, -d / 2);
    n.addChild(bg, 0);
    var head = PFArt.block(rgb[1], d * 0.42, d * 0.46);
    head.setPosition(-d * 0.21, -d * 0.02);
    n.addChild(head, 1);
    var body = PFArt.block(rgb[2], d * 0.7, d * 0.3);
    body.setPosition(-d * 0.35, -d * 0.5);
    n.addChild(body, 1);
    var ini = PFArt.label(ch.name.charAt(0), d * 0.3, { color: [255, 255, 255] });
    ini.setPosition(0, d * 0.2);
    n.addChild(ini, 2);
    return n;
}

// ==================================================================== tiêu đề
var PFTitle = cc.Node.extend({
    ctor: function (scene) {
        this._super();
        this.scene = scene;
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, u = H / 500, self = this;
        this.W = W; this.H = H;
        this.addChild(PFBackdrop(W, H, 'title_bg.webp', [30, 10, 50], [160, 40, 40]), 0);
        var logo = PFArt.image('logo.webp');
        if (logo) {                                       // STREET KNUCKLE: WORLD TOUR, cao tối đa 230 (trên nút ARCADE)
            var ls = logo.getContentSize();
            logo.setScale(Math.min(W * 0.6 / ls.width, 520 * u / ls.width, 230 * u / ls.height));
        } else {
            logo = new cc.Node();
            var l1 = PFArt.label('STREET', 46 * u, { color: [255, 230, 120], sw: 0.12 });
            l1.setPosition(0, 30 * u);
            logo.addChild(l1);
            var l2 = PFArt.label('KNUCKLE', 60 * u, { color: [255, 90, 60], sw: 0.12 });
            l2.setPosition(0, -34 * u);
            logo.addChild(l2);
        }
        logo.setPosition(W / 2, H - 130 * u);
        this.addChild(logo, 2);
        this._logo = logo; this._logoY = logo.getPositionY();
        var ov = new PFUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        this.ov = ov;
        var bw = 250 * u, bh = 48 * u, y = H * 0.44;
        this._main = ov.add(PFUi.button('ARCADE', bw, bh, function () { self.scene.toSelect('arcade'); }, { size: 24 * u, color: [170, 50, 40] }), W / 2, y);
        ov.add(PFUi.button('VERSUS CPU', bw, bh, function () { self.scene.toSelect('versus'); }, { size: 21 * u }), W / 2, y - 60 * u);
        ov.add(PFUi.button('TRAINING', bw, bh, function () { self.scene.toSelect('training'); }, { size: 21 * u }), W / 2, y - 120 * u);
        var sx = PFUi.safeX();                            // iOS ngang: hai nút góc trên né tai thỏ + góc bo (Android 0)
        // App "một game" trên iOS: không được rời game -> không dựng nút HOME (về danh sách game) (anh 11/12)
        if (!(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame())) {
            ov.add(PFUi.button('HOME', 110 * u, 38 * u, function () { self.scene.exitGame(); }, { size: 16 * u, color: [50, 50, 70] }), 70 * u + sx, H - 30 * u);
        }
        ov.add(PFUi.button('OPTIONS', 130 * u, 38 * u, function () { self._options(); }, { size: 16 * u, color: [50, 50, 70] }), W - 80 * u - sx, H - 30 * u);
        var p = PFSave.get();
        var best = PFArt.label('BEST ' + (p.best || 0) + '     WINS ' + (p.wins || 0), 13 * u, { color: [255, 236, 170], lite: true });
        best.setPosition(W / 2, 18 * u);
        this.addChild(best, 3);
        this._t = 0;
        this.scheduleUpdate();
        PFSound.music('title');
    },

    update: function (dt) {
        this._t += dt;
        this._logo.setPositionY(this._logoY + Math.sin(this._t * 1.5) * 4 * this.H / 500);
        var b = this._main;
        if (b && b._s0 === undefined) b.setScale(1 + Math.max(0, Math.sin(this._t * 3.2)) * 0.05);
    },

    _options: function () {
        var W = this.W, H = this.H, u = H / 500, self = this, p = PFSave.get();
        var ov = new PFUi.Overlay(W, H, 200);
        this.addChild(ov, 10);
        this._opt = ov;
        var pn = PFUi.panel(360 * u, 330 * u);
        pn.setPosition(W / 2, H / 2);
        ov.addChild(pn, 0);
        var t = PFArt.label('OPTIONS', 28 * u, { color: [255, 220, 90] });
        t.setPosition(W / 2, H / 2 + 130 * u);
        ov.addChild(t, 2);
        var DIFF = ['EASY', 'NORMAL', 'HARD'], bw = 280 * u, bh = 42 * u, y = H / 2 + 74 * u;
        var bd = ov.add(PFUi.button('CPU: ' + DIFF[p.diff], bw, bh, function () {
            p.diff = (p.diff + 1) % 3; PFSave.flush(); bd.setText('CPU: ' + DIFF[p.diff]);
        }, { size: 18 * u }), W / 2, y);
        var onoff = function (v) { return v ? 'ON' : 'OFF'; };
        var bm = ov.add(PFUi.button('MUSIC: ' + onoff(p.music), bw, bh, function () {
            p.music = !p.music; PFSave.flush(); bm.setText('MUSIC: ' + onoff(p.music)); PFSound.applySettings();
            if (p.music) PFSound.music('title', true);
        }, { size: 18 * u }), W / 2, y - 54 * u);
        var bs = ov.add(PFUi.button('SOUND: ' + onoff(p.sfx), bw, bh, function () {
            p.sfx = !p.sfx; PFSave.flush(); bs.setText('SOUND: ' + onoff(p.sfx));
        }, { size: 18 * u }), W / 2, y - 108 * u);
        var bv = ov.add(PFUi.button('VIBRATE: ' + onoff(p.vib), bw, bh, function () {
            p.vib = !p.vib; PFSave.flush(); bv.setText('VIBRATE: ' + onoff(p.vib));
        }, { size: 18 * u }), W / 2, y - 162 * u);
        ov.add(PFUi.button('CLOSE', 160 * u, 40 * u, function () { self._closeOpt(); }, { size: 18 * u, color: [40, 120, 70] }), W / 2, y - 222 * u);
    },

    _closeOpt: function () {
        if (this._opt) { this._opt.removeFromParent(true); this._opt = null; }
    },

    onBack: function () {
        if (this._opt) this._closeOpt();
        else this.scene.exitGame();
    },

    onExit: function () {
        PFArt.release('title_bg.webp');
        PFArt.release('logo.webp');
        this._super();
    }
});

// ==================================================================== chọn võ sĩ
/**
 * Màn chọn kiểu thùng game 16-bit (anh yêu cầu 29/10). Trên: lưới 5 x 2 ô chân dung khung thép (ui_tile) — 8 võ sĩ + trùm
 * M. BARON (khoá tới khi phá đảo ARCADE; ARCADE không chọn được) + RANDOM; con trỏ 1P đỏ / CPU xanh (ui_cur1 / ui_cur2)
 * nhịp nhịp. Dưới: võ sĩ đang trỏ đứng cả người trên bệ đá (1P trái nhìn phải, CPU phải nhìn trái), thở nhẹ, cứ 2,5–5 giây
 * múa vài đòn (SHOW: đổi khung có sẵn, không tạo node mỗi khung); bảng tên (ui_plate) + môn võ / quê dưới bệ.
 * Chạm ô = trỏ, chạm lại hoặc FIGHT! = chốt (võ sĩ giơ tay thắng). VERSUS / TRAINING: chốt mình rồi chọn đối thủ (bước 2).
 * Atlas võ sĩ chỉ nạp cho hai người đang hiện (PFArt.need) — không giữ cả 9 bộ.
 */
var PFSelect = cc.Node.extend({
    ctor: function (scene, mode) {
        this._super();
        this.scene = scene; this.mode = mode;
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, u = H / 500, self = this;
        this.W = W; this.H = H; this.u = u;
        this.addChild(PFBackdrop(W, H, 'select_bg.webp', [20, 14, 40], [60, 20, 60]), 0);
        this.ids = PFData.ROSTER.slice();
        this.ids.push(PFData.BOSS);
        this.ids.push('random');
        this.bossOk = mode !== 'arcade' && PFSave.get().boss;
        this.step = 0; this.pick = [null, null]; this._t = 0; this._done = false;
        var ov = new PFUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        this.ov = ov;
        this.head = PFArt.label('SELECT YOUR FIGHTER', 24 * u, { color: [255, 220, 90] });
        this.head.setPosition(W / 2, H - 24 * u);
        this.addChild(this.head, 3);
        var d = 70 * u, gx = 78 * u, gy = 80 * u, x0 = W / 2 - gx * 2, y0 = H - 92 * u;
        this.d = d;
        this.tiles = [];
        for (var i = 0; i < this.ids.length; i++) {
            var t = this._tile(this.ids[i], d, i);
            ov.add(t, x0 + (i % 5) * gx, y0 - Math.floor(i / 5) * gy);
            this.tiles.push(t);
        }
        this.curs = [this._cursor('ui_cur1', [255, 90, 60]), this._cursor('ui_cur2', [80, 150, 255])];
        this.curs[0].setVisible(true);
        this.curs[1].setVisible(false);
        this.prev = [this._preview(W * 0.2, 1), this._preview(W * 0.8, -1)];
        this.prev[1].n.setVisible(false);
        ov.add(PFUi.button('BACK', 100 * u, 36 * u, function () { self.onBack(); }, { size: 16 * u, color: [50, 50, 70] }), 62 * u + PFUi.safeX(), H - 26 * u);
        this.go = ov.add(PFUi.button('FIGHT!', 170 * u, 46 * u, function () { self._confirm(); }, { size: 22 * u, color: [170, 50, 40] }), W / 2, 34 * u);
        this.cur = Math.max(0, this.ids.indexOf(PFSave.get().last));
        this._show(this.cur);
        this.scheduleUpdate();
        PFSound.music('select');
    },

    _tile: function (id, d, i) {
        var self = this, u = this.u, n = new cc.Node(), inner = d * 0.8;
        n.setCascadeOpacityEnabled(true);
        var bg = PFArt.block([14, 10, 26], inner, inner);
        bg.setPosition(-inner / 2, -inner / 2);
        n.addChild(bg, 0);
        var locked = id === PFData.BOSS && !this.bossOk;
        if (id === 'random' || locked) {
            var q = PFArt.label(locked ? 'LOCK' : '?', (locked ? 13 : 36) * u, { color: [200, 200, 220] });
            n.addChild(q, 1);
        } else n.addChild(PFPortrait(id, inner), 1);
        var fr = PFArt.sprite('ui_tile');
        if (fr) {
            fr.setScale(d / fr.getContentSize().width);
            n.addChild(fr, 2);
        }
        n._w = d; n._h = d;
        n._cb = function () { self._tap(i); };
        if (locked) { n._off = true; n.setOpacity(140); }
        return n;
    },

    /** Con trỏ: gốc (0, 0) = giữa cạnh đáy ô; thẻ 1P / CPU nhô lên trên ô. */
    _cursor: function (frame, rgb) {
        var u = this.u, d = this.d, c = PFArt.sprite(frame);
        if (c) {
            c.setAnchorPoint(0.5, 0);
            c._k = d / c.getContentSize().width;
            c.setScale(c._k);
        } else {
            c = new cc.Node();
            var b = PFArt.block(rgb, d + 8 * u, d + 8 * u, 110);
            b.setPosition(-d / 2 - 4 * u, -4 * u);
            c.addChild(b);
            c._k = 1;
        }
        this.addChild(c, 6);
        return c;
    },

    _place: function (c, i) {
        var t = this.tiles[i];
        c.setPosition(t.getPositionX(), t.getPositionY() - this.d / 2);
    },

    _preview: function (x, face) {
        var u = this.u, o = { face: face, x: x, id: null, spr: null, fr: null, seq: null, si: 0, st: 0, next: 2, k: 1 };
        o.feet = 92 * u;
        o.n = new cc.Node();
        this.addChild(o.n, 4);
        var ped = PFArt.sprite('ui_pedestal');
        if (ped) {
            ped.setScale(185 * u / ped.getContentSize().width);    // đủ rộng cho thế đứng ZANBAT / M. BARON
            ped.setAnchorPoint(0.5, 0.62);                     // mặt đá trên của bệ ngang chân
            ped.setPosition(x, o.feet);
            o.n.addChild(ped, 0);
        }
        var plate = PFArt.sprite('ui_plate');
        if (plate) {
            plate.setScale(200 * u / plate.getContentSize().width);
            plate.setPosition(x, 30 * u);
            o.n.addChild(plate, 2);
        }
        o.name = PFArt.label('THOUSAND SHADOWS', 19 * u, { color: [255, 255, 255] });
        o.name.setPosition(x, 37 * u);
        o.n.addChild(o.name, 3);
        o.sub = PFArt.label('BOKH WRESTLING  /  MONGOLIA', 9 * u, { color: [255, 220, 90], lite: true });
        o.sub.setPosition(x, 20 * u);
        o.n.addChild(o.sub, 3);
        return o;
    },

    _setPrev: function (o, id) {
        o.id = id; o.seq = null; o.next = 1.2 + Math.random();
        var ch = id && id !== 'random' ? PFData.char(id) : null;
        o.name.setString(ch ? ch.name : id ? 'RANDOM' : '');
        o.sub.setString(ch ? ch.style + '  /  ' + ch.from : id ? '???' : '');
        o.fr = null;
        if (ch) {
            o.fr = {};
            for (var i = 0; i < PFSelect.POSES.length; i++) o.fr[PFSelect.POSES[i]] = PFArt.frame(id + '_' + PFSelect.POSES[i]);
            o.k = 190 * this.u * ch.size / 205;               // art.py chuẩn hoá tư thế đứng cao 205 px
        }
        if (!o.fr || !o.fr.idle) {
            o.fr = null;
            if (o.spr) o.spr.setVisible(false);
            return;
        }
        if (!o.spr) {
            o.spr = new cc.Sprite(o.fr.idle);
            o.spr.setAnchorPoint(0.5, 0);
            o.spr.setPosition(o.x, o.feet);
            o.n.addChild(o.spr, 1);
        } else o.spr.setSpriteFrame(o.fr.idle);
        o.spr.setVisible(true);
        o.spr.setScale(o.k * o.face, o.k);
    },

    _pose: function (o) {
        var p = o.seq[o.si], f = o.fr[p[0]];
        if (f) o.spr.setSpriteFrame(f);
        o.st = p[1];
    },

    _play: function (o, seq) {
        if (!o.fr) return;
        o.seq = seq; o.si = 0;
        this._pose(o);
    },

    _tickPrev: function (o, dt) {
        if (!o.fr || !o.spr) return;
        if (o.seq) {
            o.st -= dt;
            if (o.st <= 0) {
                o.si++;
                if (o.si < o.seq.length) this._pose(o);
                else { o.seq = null; o.spr.setSpriteFrame(o.fr.idle); o.next = 2.5 + Math.random() * 2.5; }
            }
        } else {
            o.next -= dt;
            if (o.next <= 0) this._play(o, PFSelect.SHOW[Math.floor(Math.random() * PFSelect.SHOW.length)]);
        }
        var br = o.seq ? 1 : 1 + 0.015 * Math.sin(this._t * 3 + o.face);
        o.spr.setScale(o.k * o.face, o.k * br);
    },

    update: function (dt) {
        this._t += dt;
        var pulse = 1 + 0.05 * Math.abs(Math.sin(this._t * 5));
        var live = this.curs[this.step];
        live.setScale(live._k * pulse);
        this._tickPrev(this.prev[0], dt);
        this._tickPrev(this.prev[1], dt);
    },

    _tap: function (i) {
        if (this._done) return;
        if (i === this.cur && this._shown) { this._confirm(); return; }
        PFSound.sfx('cursor');
        this._show(i);
    },

    /** Nạp atlas đúng hai võ sĩ đang hiện (bỏ RANDOM / trống). */
    _need: function (a, b) {
        a = a && a !== 'random' ? a : null;
        b = b && b !== 'random' ? b : null;
        if (a || b) PFArt.need(a || b, a && b ? b : null);
    },

    _show: function (i) {
        this.cur = i;
        this._shown = true;
        this._place(this.curs[this.step], i);
        if (this.step === 0) {
            this._need(this.ids[i], null);
            this._setPrev(this.prev[0], this.ids[i]);
        } else {
            this._need(this.pick[0], this.ids[i]);
            this._setPrev(this.prev[0], this.pick[0]);      // need() có thể vừa dựng lại bảng khung
            this._setPrev(this.prev[1], this.ids[i]);
        }
    },

    _resolve: function (id) {
        if (id !== 'random') return id;
        var l = PFData.ROSTER;
        return l[Math.floor(Math.random() * l.length)];
    },

    _confirm: function () {
        if (this._done) return;
        var id = this._resolve(this.ids[this.cur]);
        this.pick[this.step] = id;
        if (this.step === 0) {
            PFSave.get().last = id; PFSave.flush();
            if (this.mode === 'arcade') { this._done = true; this.scene.startArcade(id); return; }
            this.step = 1;
            this.head.setString('SELECT OPPONENT');
            this.curs[0].setScale(this.curs[0]._k);
            this._place(this.curs[0], this.ids.indexOf(id));
            this.curs[1].setVisible(true);
            this.prev[1].n.setVisible(true);
            this._show(this.cur);
            this._play(this.prev[0], PFSelect.CHEER);
            return;
        }
        this._done = true;
        if (this.mode === 'versus') this.scene.startVersus(this.pick[0], id);
        else this.scene.startTraining(this.pick[0], id);
    },

    onBack: function () {
        if (this._done) return;
        if (this.step === 1) {
            this.step = 0;
            this.head.setString('SELECT YOUR FIGHTER');
            this.curs[1].setVisible(false);
            this.prev[1].n.setVisible(false);
            this._setPrev(this.prev[1], null);
            var k = this.ids.indexOf(this.pick[0]);
            this._show(k >= 0 ? k : 0);
            return;
        }
        this._done = true;
        this.scene.toTitle();
    }
});
// tư thế cần cho màn chọn; các tràng múa võ [tư thế, giây] — chọn ngẫu nhiên, xong về đứng thở
PFSelect.POSES = ['idle', 'jab', 'strong', 'kick', 'block', 'win'];
PFSelect.SHOW = [
    [['jab', 0.12], ['idle', 0.1], ['jab', 0.12], ['strong', 0.32]],
    [['kick', 0.4]],
    [['jab', 0.12], ['kick', 0.34]],
    [['strong', 0.16], ['idle', 0.08], ['kick', 0.34]],
    [['block', 0.3], ['strong', 0.32]],
    [['win', 1.1]]
];
PFSelect.CHEER = [['win', 1.0]];

// ==================================================================== VS
var PFVersus = cc.Node.extend({
    ctor: function (p1, p2, sub, done) {
        this._super();
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, u = H / 500, self = this;
        this.done = done;
        this.addChild(PFBackdrop(W, H, 'vs_bg.webp', [10, 6, 20], [70, 10, 20]), 0);
        PFArt.need(p1, p2);
        var ids = [p1, p2];
        for (var i = 0; i < 2; i++) {
            var x = i ? W * 0.75 : W * 0.25, ch = PFData.char(ids[i]), by = H * 0.56;
            var pose = PFArt.anim(ids[i], 'idle'), big;
            if (pose) {                                    // tư thế đứng to, chân trên vạch tên
                big = new cc.Sprite(pose.frames[0]);
                big.setAnchorPoint(0.5, 0);
                big.setScale(300 * u * ch.size / big.getContentSize().height);
                by = H * 0.26;
            } else big = PFPortrait(ids[i], 200 * u);
            big.setPosition(i ? W + 200 * u : -200 * u, by);
            if (i) big.setScaleX(-Math.abs(big.getScaleX()));
            this.addChild(big, 1);
            big.runAction(cc.moveTo(0.25, x, by));
            var nm = PFArt.label(ch.name, 34 * u, { color: [255, 255, 255] });
            nm.setPosition(x, H * 0.16);
            this.addChild(nm, 2);
            var st = PFArt.label(ch.style + '  /  ' + ch.from, 13 * u, { color: [255, 220, 90], lite: true });
            st.setPosition(x, H * 0.16 - 30 * u);
            this.addChild(st, 2);
        }
        var vs = PFArt.label('VS', 64 * u, { color: [255, 70, 50], sw: 0.12 });
        vs.setPosition(W / 2, H * 0.56);
        vs.setScale(vs._k * 3);
        vs.runAction(cc.sequence(cc.delayTime(0.25), cc.scaleTo(0.15, vs._k)));
        this.addChild(vs, 3);
        var fl = new cc.LayerColor(cc.color(255, 255, 255, 255), W, H);    // chữ VS đập xuống: chớp trắng
        fl.setOpacity(170);
        fl.setVisible(false);
        fl.runAction(cc.sequence(cc.delayTime(0.4), cc.show(), cc.fadeOut(0.3), cc.hide()));
        this.addChild(fl, 4);
        if (sub) {
            var sl = PFArt.label(sub, 16 * u, { color: [200, 200, 230], lite: true });
            sl.setPosition(W / 2, H - 28 * u);
            this.addChild(sl, 3);
        }
        var ov = new PFUi.Overlay(W, H, 0);
        ov.onTap = function () { self._go(); };
        this.addChild(ov, 5);
        this.runAction(cc.sequence(cc.delayTime(2.6), cc.callFunc(function () { self._go(); })));
        PFSound.music('vs', true);
        PFSound.voice('vs');
    },

    _go: function () {
        if (this._gone) return;
        this._gone = true;
        this.stopAllActions();
        this.done();
    },

    onBack: function () { this._go(); }
});

// ==================================================================== CONTINUE?
var PFContinue = cc.Node.extend({
    /** id = võ sĩ người chơi: đứng bên trái trong tư thế trúng đòn, tối màu (atlas còn nạp từ trận vừa thua). */
    ctor: function (id, done) {
        this._super();
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, u = H / 500, self = this;
        this.done = done;
        this.addChild(PFBackdrop(W, H, 'vs_bg.webp', [8, 4, 14], [30, 10, 30]), 0);
        this.addChild(new cc.LayerColor(cc.color(8, 4, 14, 150), W, H), 0);
        var hit = PFArt.anim(id, 'hits'), cx = W * 0.62;
        if (hit) {
            var ch = PFData.char(id), sp = new cc.Sprite(hit.frames[0]);
            sp.setAnchorPoint(0.5, 0);
            sp.setScale(PFView.ART_SCALE * 1.45 * u * ch.size);
            sp.setPosition(W * 0.24, 26 * u);
            sp.setColor(cc.color(150, 140, 170));
            this.addChild(sp, 1);
        } else cx = W / 2;
        var t = PFArt.label('CONTINUE?', 44 * u, { color: [255, 220, 90] });
        t.setPosition(cx, H * 0.78);
        this.addChild(t, 2);
        this.num = PFArt.label('9', 96 * u, { color: [255, 236, 170] });
        this.num.setPosition(cx, H * 0.52);
        this.addChild(this.num, 2);
        var ov = new PFUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        ov.add(PFUi.button('YES', 160 * u, 48 * u, function () { self._yes(); }, { size: 22 * u, color: [40, 120, 70] }), cx - 95 * u, H * 0.18);
        ov.add(PFUi.button('NO', 160 * u, 48 * u, function () { self._end(false); }, { size: 22 * u, color: [120, 40, 50] }), cx + 95 * u, H * 0.18);
        ov.onTap = function () { self._left = Math.max(0, self._left - 1); };   // chạm ngoài nút = đếm nhanh
        // YES = xem video thưởng (PFAds.rewarded); chưa có video thì tiếp miễn phí, không ghi gì
        this.hint = PFArt.label('WATCH A SHORT VIDEO TO CONTINUE', 13 * u, { color: [200, 210, 255], lite: true });
        this.hint.setPosition(cx, H * 0.18 + 42 * u);
        this.hint.setVisible(PFAds.rewardReady());
        this.addChild(this.hint, 2);
        this._left = 9; this._shown = -1;
        this._acc = 0;
        this._adWait = false;
        this.scheduleUpdate();
        PFSound.music('');
        PFSound.voice('continue');
    },

    _yes: function () {
        if (this._gone || this._adWait) return;
        if (!PFAds.rewardReady()) { this._end(true); return; }
        var self = this;
        this._adWait = true;                                 // đồng hồ đứng trong lúc xem
        PFSound.stopAll();
        PFAds.rewarded(function (ok) {
            self._adWait = false;
            if (self._gone) return;
            if (ok) { self._end(true); return; }
            self._left = Math.max(self._left, 5);            // bỏ ngang video: quay lại đếm, còn kịp bấm lại
            self.hint.setVisible(PFAds.rewardReady());
        });
    },

    update: function (dt) {
        if (this._gone || this._adWait) return;
        this._acc += dt;
        if (this._acc >= 1) { this._acc = 0; this._left--; }
        if (this._left < 0) { this._end(false); return; }
        if (this._left !== this._shown) {                    // mỗi số: bật to rồi co về, 3 giây cuối đỏ
            this._shown = this._left;
            var n = this.num;
            n.setString(String(this._left));
            n.setTextColor(this._left <= 3 ? [255, 80, 60] : [255, 236, 170]);
            n.stopAllActions();
            n.setScale(n._k * 1.45);
            n.runAction(cc.scaleTo(0.22, n._k).easing(cc.easeOut(2.5)));
        }
    },

    _end: function (yes) {
        if (this._gone) return;
        this._gone = true;
        this.done(yes);
    },

    onBack: function () { if (!this._adWait) this._end(false); }
});

// ==================================================================== kết quả VERSUS
var PFResult = cc.Node.extend({
    ctor: function (res, p1, p2, act) {
        this._super();
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, u = H / 500;
        this.act = act;
        this.addChild(PFBackdrop(W, H, 'vs_bg.webp', [10, 6, 20], [40, 20, 70]), 0);
        var win = res.draw ? null : (res.won ? p1 : p2);
        var t = PFArt.label(res.draw ? 'DRAW GAME' : (res.won ? 'YOU WIN' : 'YOU LOSE'), 46 * u, { color: res.won ? [255, 220, 90] : [170, 190, 255] });
        t.setPosition(W / 2, H * 0.86);
        this.addChild(t, 2);
        if (win) {                                        // người thắng cả người, tư thế thắng (atlas còn từ trận)
            var wa = PFArt.anim(win, 'win'), pt;
            if (wa) {
                pt = new cc.Sprite(wa.frames[0]);
                pt.setAnchorPoint(0.5, 0);
                pt.setScale(PFView.ART_SCALE * 1.15 * u * PFData.char(win).size);
                pt.setPosition(W / 2, H * 0.29);
            } else {
                pt = PFPortrait(win, 150 * u);
                pt.setPosition(W / 2, H * 0.5);
            }
            this.addChild(pt, 1);
            var q = PFArt.label(PFMenus.quote(win), 14 * u, { color: [255, 255, 255], lite: true });
            q.setPosition(W / 2, H * 0.245);
            this.addChild(q, 2);
        }
        var ov = new PFUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        ov.add(PFUi.button('REMATCH', 170 * u, 44 * u, function () { act('rematch'); }, { size: 19 * u, color: [170, 50, 40] }), W / 2 - 190 * u, H * 0.14);
        ov.add(PFUi.button('FIGHTERS', 170 * u, 44 * u, function () { act('select'); }, { size: 19 * u }), W / 2, H * 0.14);
        ov.add(PFUi.button('TITLE', 170 * u, 44 * u, function () { act('title'); }, { size: 19 * u, color: [50, 50, 70] }), W / 2 + 190 * u, H * 0.14);
        PFSound.music(res.won ? 'win' : 'lose', true);
    },

    onBack: function () { this.act('title'); }
});

// ==================================================================== phim kết ARCADE
var PFEnding = cc.Node.extend({
    ctor: function (id, score, done) {
        this._super();
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, u = H / 500, self = this;
        this.done = done;
        var ch = PFData.char(id);
        this.addChild(PFBackdrop(W, H, 'stage_' + ch.stage + '.webp', [20, 10, 40], [200, 120, 60]), 0);
        this.addChild(new cc.LayerColor(cc.color(0, 0, 0, 120), W, H), 0);
        PFArt.need(id);
        var win = PFArt.anim(id, 'win'), pt;
        if (win) {                                         // tư thế thắng đứng giữa, chân trên dòng chữ đầu
            pt = new cc.Sprite(win.frames[0]);
            pt.setAnchorPoint(0.5, 0);
            pt.setScale(230 * u * ch.size / pt.getContentSize().height);
            pt.setPosition(W / 2, H * 0.47);
        } else {
            pt = PFPortrait(id, 140 * u);
            pt.setPosition(W / 2, H * 0.66);
        }
        this.addChild(pt, 1);
        var lines = PFMenus.ENDINGS[id] || ['THE TOURNAMENT IS OVER.'];
        this._lines = [];
        for (var i = 0; i < lines.length; i++) {
            var l = PFArt.label(lines[i], 15 * u, { color: [255, 255, 255], lite: true });
            l.setPosition(W / 2, H * 0.4 - i * 26 * u);
            l.setOpacity(0);
            l.runAction(cc.sequence(cc.delayTime(0.6 + i * 1.4), cc.fadeIn(0.5)));
            this.addChild(l, 2);
        }
        var nm = PFArt.label(ch.name + '  -  CHAMPION', 26 * u, { color: [255, 220, 90] });
        nm.setPosition(W / 2, H - 34 * u);
        this.addChild(nm, 2);
        var sc = PFArt.label('SCORE ' + score, 18 * u, { color: [255, 236, 170] });
        sc.setPosition(W / 2, 30 * u);
        sc.setOpacity(0);
        sc.runAction(cc.sequence(cc.delayTime(0.6 + lines.length * 1.4), cc.fadeIn(0.4)));
        this.addChild(sc, 2);
        var ov = new PFUi.Overlay(W, H, 0);
        ov.onTap = function () { if (self._t > 2) self._end(); };
        this.addChild(ov, 5);
        this._t = 0;
        this.scheduleUpdate();
        PFSound.music('ending', true);
    },

    update: function (dt) { this._t += dt; },

    _end: function () {
        if (this._gone) return;
        this._gone = true;
        this.done();
    },

    onBack: function () { this._end(); }
});

var PFMenus = {
    // lời thắng (màn kết quả) + phim kết từng võ sĩ: chữ hoa, mỗi dòng ngắn (nhãn <= 40 ký tự)
    QUOTES: {
        tetsu: 'DISCIPLINE BEATS TALENT. TRAIN HARDER.',
        feng: 'THE WIND DOES NOT ARGUE WITH THE TREE.',
        tank: 'THAT IS SIX POINTS FOR THE HOME TEAM!',
        batu: 'THE STEPPE IS WIDE. YOUR FALL WAS LONG.',
        kanya: 'EIGHT LIMBS. YOU BLOCKED NONE OF THEM.',
        bram: 'KEEP YOUR CHIN DOWN NEXT TIME, MATE.',
        zeca: 'THE RODA NEVER STOPS. DANCE WITH ME!',
        saya: 'YOU WATCHED MY SHADOW. I WAS BEHIND YOU.',
        aurum: 'GOLD DOES NOT RUST. NEITHER DO I.'
    },
    ENDINGS: {
        tetsu: ['REIJI RETURNS TO THE ROOFTOP DOJO.', 'NEW STUDENTS LINE UP AT DAWN.', 'THE TRAINING NEVER ENDS.'],
        feng: ['WEI FENG OPENS A FREE CLASS IN THE PARK.', 'THE OLD MASTERS NOD IN SILENCE.', 'THE WIND KEEPS MOVING.'],
        tank: ['KYLE IS DRAFTED AS A STAR LINEBACKER.', 'HE GIVES THE GOLD BELT TO HIS COACH.', 'FRIDAY NIGHTS ARE LOUD AGAIN.'],
        batu: ['ZANBAT RIDES HOME TO THE FESTIVAL.', 'THE CLANS SING HIS NAME ALL NIGHT.', 'NEXT YEAR, HE WILL DEFEND IT.'],
        kanya: ['CHANYA FUNDS A NEW GYM FOR KIDS.', 'HER FIRST STUDENT IS HER SISTER.', 'THE TEMPLE BELLS RING FOR HER.'],
        bram: ['BARLOW BUYS THE OLD DOCK GYM.', 'HE PAINTS IT RED AND OPENS THE DOORS.', 'ANYONE CAN TRAIN. NOBODY QUITS.'],
        zeca: ['BRANCO LEADS THE CARNIVAL PARADE.', 'THE WHOLE CITY JOINS THE RODA.', 'THE MUSIC NEVER STOPS.'],
        saya: ['SAYA VANISHES BEFORE THE AWARDS.', 'ONLY A SINGLE FOX MASK REMAINS.', 'THE FOREST KEEPS HER SECRET.'],
        aurum: ['M. BARON SITS ALONE ON THE GOLDEN THRONE.', 'NO ONE IS LEFT TO CHALLENGE HIM.', 'FOR NOW.']
    },
    quote: function (id) { return PFMenus.QUOTES[id] || ''; }
};
