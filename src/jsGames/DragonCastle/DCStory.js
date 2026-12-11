// FILE: src/jsGames/DragonCastle/DCStory.js
/**
 * DCStory — phim mo dau va phim ket theo nhip cutscene cua Bomb Knight 3D (src/cutscenes/script.ts): moi nhip mot tranh
 * ve lien khoi phu kin man (res/DragonCastle/story/<phim>_<n>.webp, tools/dc/story.py), troi + phong cham (Ken Burns),
 * chuyen canh mo dan, dong chu tren dai toi mong sat day man (chu hien tung tu: mo + nay len). Nhac + tieng theo moc nhu
 * ban 3D (mo dau: intro > boss > round-map;
 * ket: fire-suit > stage-clear > ending, no lien tiep luc lau dai sap). Hieu ung: chop sang + rung khi rong cap cong chua,
 * rung + loe khi bom no / lau dai no. Phim ket dung o the cam on (logo + diem). Cham = nhip sau, SKIP = bo qua.
 * Moi luc chi giu texture cua nhip dang chieu + nhip ke tiep (anh 1280 x 845), nhip cu go ngay khi mo xong.
 */
var DCStory = cc.Node.extend({
    ctor: function (kind, done, score) {
        this._super();
        this.kind = kind;
        this._done = done;
        this.score = score || 0;
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height;
        this.W = W; this.H = H;
        this.scenes = kind === 'intro' ? DCStory.INTRO : DCStory.ENDING;
        var black = new cc.LayerColor(cc.color(0, 0, 0, 255), W, H);
        this.addChild(black, -1);
        this.stage = new cc.Node();
        this.addChild(this.stage, 0);
        this.flash = new cc.LayerColor(cc.color(255, 255, 255, 255), W, H);
        this.flash.setOpacity(0);
        this.addChild(this.flash, 3);
        this.veil = new cc.LayerColor(cc.color(6, 4, 14, 255), W, H);
        this.veil.setOpacity(0);
        this.addChild(this.veil, 4);
        // dai chu mong (BAR px) + vien mo 14 px phia tren: khong che nhan vat; chu nam giua dai
        var B = DCStory.BAR;
        this.bar = new cc.Node();
        this.bar.setCascadeOpacityEnabled(true);
        this.bar.addChild(new cc.LayerColor(cc.color(4, 2, 10, 150), W, B));
        var soft = new cc.LayerGradient(cc.color(4, 2, 10, 150), cc.color(4, 2, 10, 0), cc.p(0, 1));
        soft.setContentSize(cc.size(W, 14));
        soft.setPosition(0, B);
        this.bar.addChild(soft);
        this.addChild(this.bar, 5);
        this.caption = new cc.Node();
        this.addChild(this.caption, 6);
        this._words = [];
        this._loaded = {};
        this._imgs = [];
        this._i = -1;
        this._t = 0;
        var self = this;
        var ov = new DCUi.Overlay(W, H, 0);
        this.addChild(ov, 9);
        // iOS ngang: SKIP lui vao trong le tai tho + goc bo (DCUi.safeX; Android 0 = y nhu cu)
        this._safeX = DCUi.safeX();
        ov.add(DCUi.roundButton('ui_btn_play', 38, 'SKIP', function () { self.finish(); }, { size: 16, side: 'left' }), W - 30 - this._safeX, H - 28);
        ov.onTap = function () { if (self._t > 0.6) self._nextScene(); };
        this.scheduleUpdate();
        this._nextScene();
    },

    _file: function (i) {
        var sc = this.scenes[i];
        return sc && sc.img ? 'story/' + sc.img + '.webp' : null;
    },

    /** Nap truoc texture cua nhip i (dong bo, goi luc canh dang troi cham cho do giat). */
    _load: function (i) {
        var f = this._file(i);
        if (!f || this._loaded[f]) return;
        this._loaded[f] = 1;
        DCArt.texture(f);
    },

    _drop: function (f) {
        if (!f || !this._loaded[f]) return;
        delete this._loaded[f];
        DCArt.release(f);
    },

    _nextScene: function () {
        this._i++;
        this._t = 0;
        this._cue = 0;
        if (this._i >= this.scenes.length) { this.finish(); return; }
        var sc = this.scenes[this._i];
        if (sc.music) DCSound.music(sc.music, true);
        var txt = sc.text;
        if (txt.indexOf('{score}') >= 0) txt = txt.replace('{score}', String(this.score));
        this._setCaption(txt);
        if (sc.img) {
            this._load(this._i);
            var f = this._file(this._i);
            var sp = DCArt.image(f);
            sp._file = f;
            sp.setOpacity(this._imgs.length ? 0 : 255);
            this.stage.addChild(sp, this._i);
            this._imgs.push(sp);
            this._pan(sp, sc, 0);
        }
        if (sc.act === 'thanks') this._thanks();
    },

    /** Dat anh theo tien do p (0..1) cua nhip: pan = [fx0, fy0, zoom0, fx1, fy1, zoom1], f = 0 mep trai / tren, 1 mep phai / duoi. */
    _pan: function (sp, sc, p) {
        var q = sc.pan || [0.5, 0.5, 1, 0.5, 0.5, 1];
        var e = p * p * (3 - 2 * p);
        var fx = q[0] + (q[3] - q[0]) * e, fy = q[1] + (q[4] - q[1]) * e, z = q[2] + (q[5] - q[2]) * e;
        var cs = sp.getContentSize(), s = Math.max(this.W / cs.width, this.H / cs.height) * z;
        var sx = cs.width * s - this.W, sy = cs.height * s - this.H;
        sp.setScale(s);
        sp.setPosition(this.W / 2 + sx * (0.5 - fx), this.H / 2 - sy * (0.5 - fy));
    },

    /**
     * Dong chu = moi tu mot nhan (dung MOT lan luc vao nhip, khong setString moi khung), xep giua theo be ngang that cua
     * tung tu; update() cho tu thu i hien o 0,3 + i * WORD_GAP giay (mo dan + nay tu duoi len).
     */
    _setCaption: function (txt) {
        this.caption.removeAllChildren(true);
        this._words = [];
        this.bar.setVisible(!!txt);
        if (!txt) return;
        var ws = txt.split(' '), size = DCStory.TEXT, gap = size * 0.3, total = 0, i;
        for (i = 0; i < ws.length; i++) {
            if (!ws[i]) continue;
            var lb = DCArt.label(ws[i], size, { color: [255, 244, 220], ax: 0, lite: true });
            lb.setOpacity(0);
            this.caption.addChild(lb);
            this._words.push({ n: lb, w: lb.textWidth() });
            total += lb.textWidth();
        }
        total += gap * Math.max(0, this._words.length - 1);
        // dong dai qua man thi thu ca dong lai
        var k = Math.min(1, (this.W - 40 - 2 * this._safeX) / Math.max(1, total));
        this.caption.setScale(k);
        this.caption.setPosition(this.W / 2 - total * k / 2, DCStory.BAR / 2);
        var x = 0;
        for (i = 0; i < this._words.length; i++) {
            this._words[i].x = x;
            this._words[i].n.setPosition(x, -6);
            x += this._words[i].w + gap;
        }
    },

    _revealWords: function (t) {
        for (var i = 0; i < this._words.length; i++) {
            var wd = this._words[i];
            if (wd.done) continue;
            var a = Math.min(1, Math.max(0, (t - 0.3 - i * DCStory.WORD_GAP) / 0.22));
            var e = 1 - (1 - a) * (1 - a);
            wd.n.setOpacity(Math.round(255 * a));
            wd.n.setPosition(wd.x, -6 * (1 - e) + Math.sin(a * Math.PI) * 2);
            if (a >= 1) wd.done = true;
        }
    },

    _thanks: function () {
        var W = this.W, H = this.H;
        var logo = DCArt.image('logo.webp');
        var ls = logo.getContentSize(), lw = Math.min(W * 0.5, 440);
        logo.setScale(lw / ls.width);
        logo.setPosition(W / 2, H * 0.62);
        logo.setOpacity(0);
        this.addChild(logo, 7);
        var t = DCArt.label('THANK YOU FOR PLAYING!', 30, { color: [255, 236, 160] });
        t.setPosition(W / 2, H * 0.3);
        t.setOpacity(0);
        this.addChild(t, 7);
        var s = DCArt.label('SCORE ' + this.score, 22, { color: [255, 255, 255] });
        s.setPosition(W / 2, H * 0.2);
        s.setOpacity(0);
        this.addChild(s, 7);
        this._end = [logo, t, s];
        this._usedLogo = true;
    },

    update: function (dt) {
        this._t += dt;
        var sc = this.scenes[this._i];
        if (!sc) return;
        var t = this._t, p = Math.min(1, t / sc.dur);
        this._revealWords(t);
        // tieng theo moc trong nhip (kich ban cutscene ban 3D): [giay, sfx, bien the]
        var cues = sc.sfx || [];
        while (this._cue < cues.length && t >= cues[this._cue][0]) { DCSound.sfx(cues[this._cue][1], cues[this._cue][2]); this._cue++; }
        // anh moi mo dan 0,6 s tren anh cu roi go anh cu
        var cur = this._imgs[this._imgs.length - 1];
        if (cur && sc.img) {
            this._pan(cur, sc, p);
            if (cur.getOpacity() < 255) cur.setOpacity(Math.min(255, Math.round(t / 0.6 * 255)));
            while (this._imgs.length > 1 && cur.getOpacity() >= 255) {
                var old = this._imgs.shift();
                var f = old._file;
                old.removeFromParent(true);
                this._drop(f);
            }
        }
        if (t > 1.2) this._load(this._i + 1);
        // rung / loe / chop theo tung nhip
        var fx = sc.fx || {}, shake = 0, fl = 0, k;
        if (fx.shake) for (k = 0; k < fx.shake.length; k++) {
            var d = t - fx.shake[k][0];
            if (d >= 0 && d < fx.shake[k][1]) shake = Math.max(shake, fx.shake[k][2] * (1 - d / fx.shake[k][1]));
        }
        if (fx.flash) for (k = 0; k < fx.flash.length; k++) {
            var g = t - fx.flash[k][0];
            if (g >= 0 && g < fx.flash[k][1]) fl = Math.max(fl, fx.flash[k][2] * (1 - g / fx.flash[k][1]));
        }
        this.stage.setPosition(shake ? Math.sin(t * 83) * shake : 0, shake ? Math.cos(t * 67) * shake * 0.7 : 0);
        this.flash.setOpacity(Math.round(fl * 255));
        if (fx.tint) this.flash.setColor(cc.color(fx.tint[0], fx.tint[1], fx.tint[2]));
        else this.flash.setColor(cc.color(255, 255, 255));
        if (sc.act === 'thanks' && this._end) {
            var a = Math.min(1, t / 1.0);
            this.veil.setOpacity(Math.round(a * 170));
            for (k = 0; k < this._end.length; k++) this._end[k].setOpacity(Math.round(255 * Math.min(1, Math.max(0, (t - 0.4 - k * 0.35) / 0.6))));
        }
        if (t > sc.dur) this._nextScene();
    },

    finish: function () {
        if (this._finished) return;
        this._finished = true;
        this.unscheduleUpdate();
        if (this._done) this._done();
    },

    onBack: function () { this.finish(); },

    onExit: function () {
        for (var f in this._loaded) DCArt.release(f);
        this._loaded = {};
        if (this._usedLogo) DCArt.release('logo.webp');
        this._super();
    }
});

// Nhip theo src/cutscenes/script.ts cua ban 3D (lab 6 s, kidnap 6,5 s, flight 6 s, set-out 4 s; ket: chase 6 s,
// surrender 6,5 s, reunion 6 s, explosion 8 s). Vua rong thay Dark Knight. fx: shake [giay, keo dai, bien do],
// flash [giay, keo dai, do sang 0..1], tint mau loe.
DCStory.INTRO = [
    { img: 'intro_1', music: 'intro', dur: 6, pan: [0.42, 0.3, 1.0, 0.5, 0.55, 1.08],
        text: 'The Old Wizard trained a young knight in his tower.' },
    { img: 'intro_2', music: 'boss', dur: 6.5, pan: [0.5, 0.12, 1.12, 0.5, 0.4, 1.0],
        sfx: [[0.15, 'boss-teleport'], [0.9, 'boss-shield', 3], [3.2, 'boss-phase']],
        fx: { flash: [[0.1, 0.35, 0.9], [0.55, 0.3, 0.7], [3.1, 0.35, 0.8]], shake: [[0.1, 0.9, 7], [3.1, 0.6, 5]] },
        text: 'One stormy night, the Dragon King carried off Princess Aria!' },
    { img: 'intro_3', dur: 6, pan: [0.0, 0.08, 1.14, 1.0, 0.3, 1.14],
        text: 'He flew to his Dragon Castle on the burning mountain.' },
    { img: 'intro_4', music: 'round-map', dur: 4.5, pan: [0.35, 0.6, 1.0, 0.55, 0.5, 1.1],
        sfx: [[0.5, 'bonus', 1]],
        text: 'The young KNIGHT sets out to rescue her!' }
];
DCStory.ENDING = [
    { img: 'ending_1', music: 'fire-suit', dur: 6, pan: [0.3, 0.88, 1.06, 0.7, 0.92, 1.12],
        sfx: [[0.4, 'explosion', 1], [1.5, 'explosion', 2], [2.6, 'explosion', 3], [4.0, 'explosion', 4]],
        fx: { flash: [[0.4, 0.3, 0.45], [1.5, 0.3, 0.4], [2.6, 0.3, 0.45], [4.0, 0.3, 0.4]], tint: [255, 190, 90],
            shake: [[0.4, 0.4, 6], [1.5, 0.4, 5], [2.6, 0.4, 6], [4.0, 0.4, 5]] },
        text: 'The knight chased the Dragon King through his castle!' },
    { img: 'ending_2', music: 'stage-clear', dur: 6.5, pan: [0.4, 0.85, 1.0, 0.48, 0.92, 1.08],
        sfx: [[0.3, 'boss-die']],
        text: '“I give up! I give up!”' },
    { img: 'ending_3', music: 'ending', dur: 6, pan: [0.45, 0.8, 1.0, 0.5, 0.9, 1.08],
        sfx: [[0.6, 'bonus', 2]],
        text: 'Princess Aria and the Old Wizard were together again!' },
    { img: 'ending_4', dur: 8, pan: [0.6, 0.15, 1.0, 0.7, 0.35, 1.1],
        sfx: [[2.2, 'explosion', 1], [3.0, 'explosion', 2], [3.7, 'explosion', 3], [4.6, 'boss-die'], [5.4, 'explosion', 4]],
        fx: { flash: [[2.2, 0.3, 0.35], [3.0, 0.3, 0.35], [3.7, 0.3, 0.4], [4.6, 0.6, 0.5], [5.4, 0.3, 0.35]], tint: [255, 200, 120],
            shake: [[2.2, 0.4, 4], [3.0, 0.4, 4], [3.7, 0.4, 5], [4.6, 1.0, 9], [5.4, 0.5, 5]] },
        text: 'Then the Dragon Castle blew up, and the mountain fell to rubble.' },
    { act: 'thanks', dur: 7, text: '' }
];
/** Dai chu cao BAR (man 500), co chu TEXT, moi tu hien cach nhau WORD_GAP giay. */
DCStory.BAR = 40;
DCStory.TEXT = 17;
DCStory.WORD_GAP = 0.09;
