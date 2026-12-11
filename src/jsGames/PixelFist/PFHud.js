// FILE: src/jsGames/PixelFist/PFHud.js
/**
 * PFHud — HUD trận: chân dung + thanh máu hai bên (vàng = máu, đỏ = phần vừa mất trôi về sau), đồng hồ giữa, dấu thắng
 * hiệp, tên, thanh nộ 3 nấc, điểm (ARCADE), chữ xướng giữa màn (ROUND / FIGHT / K.O. / TIME OVER / PERFECT / YOU WIN),
 * đếm combo + COUNTER bên người đánh, số liệu TRAINING.
 * Mọi node dựng một lần; tick() chỉ đổi scale / vị trí / chữ khi giá trị đổi (không rác mỗi khung).
 * Cảm giác (29/10): cụm thanh máu bên vừa mất máu rung ngang, máu < 25 % nhấp nháy cam / đỏ, chữ xướng có dải nền tối
 * viền vàng bung ra theo chiều dọc, số combo đổi màu theo độ dài chuỗi (vàng -> cam -> đỏ) và to dần.
 */
var PFHud = cc.Node.extend({
    ctor: function (W, H, m, opts) {
        this._super();
        opts = opts || {};
        this.W = W; this.H = H; this.m = m;
        this.me = opts.me || 0;
        this.mode = opts.mode || 'arcade';
        var u = H / 500;
        this.u = u;
        this._safeX = PFUi.safeX();                       // iOS ngang: cụm máu / chân dung / combo dời khỏi tai thỏ (Android 0)
        this.side = [];
        var bw = W / 2 - 46 * u - 78 * u - this._safeX, by = H - 40 * u, bh = 20 * u;
        for (var i = 0; i < 2; i++) this.side.push(this._buildSide(i, m.f[i], bw, by, bh));
        this.timer = PFArt.label('99', 34 * u, { color: [255, 236, 170] });
        this.timer.setPosition(W / 2, H - 34 * u);
        this.addChild(this.timer, 3);
        this._time = -1;
        this.score = null;
        if (this.mode === 'arcade') {
            this.score = PFArt.label('000000', 13 * u, { color: [255, 255, 255], lite: true });
            this.score.setPosition(W / 2, H - 64 * u);
            this.addChild(this.score, 3);
            this._score = -1;
        }
        // dải nền chữ xướng: tối, viền vàng trên / dưới, bung theo chiều dọc từ giữa
        this.band = PFArt.block([8, 4, 18], W, 84 * u, 175);
        this.band.setAnchorPoint(0.5, 0.5);
        this.band.setPosition(W / 2, H * 0.6);
        this.band.setVisible(false);
        this.addChild(this.band, 7);                     // dưới số combo (8) và chữ xướng (10): K.O. không che '3 HITS'
        var l1 = PFArt.block([255, 214, 90], W, 3 * u), l2 = PFArt.block([255, 214, 90], W, 3 * u);
        l1.setPosition(0, 84 * u - 3 * u);
        this.band.addChild(l1);
        this.band.addChild(l2);
        this._cLow = [cc.color(255, 120, 40), cc.color(255, 40, 40)];
        this.ann = PFArt.label('FINAL ROUND', 46 * u, { color: [255, 220, 90], sw: 0.1 });
        this.ann.setPosition(W / 2, H * 0.6);
        this.ann.setVisible(false);
        this.addChild(this.ann, 10);
        this.sub = PFArt.label('PERFECT', 24 * u, { color: [255, 255, 255] });
        this.sub.setPosition(W / 2, H * 0.6 - 50 * u);
        this.sub.setVisible(false);
        this.addChild(this.sub, 10);
        if (this.mode === 'training') {
            this.tr = PFArt.label('DAMAGE 0000   HITS 00', 14 * u, { color: [200, 240, 255], lite: true, ax: 0 });
            this.tr.setPosition(24 * u + this._safeX, H - 104 * u);
            this.addChild(this.tr, 3);
            this._trD = -1; this._trN = -1;
        }
    },

    _buildSide: function (i, f, bw, by, bh) {
        var W = this.W, H = this.H, u = this.u, sx = this._safeX, s = {}, rgb = PFArt.temp(f.ch.id);
        var g = new cc.Node();                            // cả cụm một bên: rung ngang khi mất máu
        this.addChild(g, 2);
        s.g = g; s.shk = 0; s.blk = 0;
        var left = i === 0, x0 = left ? 78 * u + sx : W - 78 * u - sx;
        // chân dung (hình tạm: ô màu + chữ đầu tên)
        var pt = PFArt.sprite('pt_' + f.ch.id);
        if (pt) pt.setScale(52 * u / pt.getContentSize().width);
        else {
            pt = new cc.Node();
            var bg = PFArt.block([16, 12, 24], 52 * u, 52 * u);
            bg.setPosition(-26 * u, -26 * u);
            pt.addChild(bg, 0);
            var fg = PFArt.block(rgb[0], 46 * u, 46 * u);
            fg.setPosition(-23 * u, -23 * u);
            pt.addChild(fg, 1);
            var ini = PFArt.label(f.ch.name.charAt(0), 26 * u, { color: rgb[2] });
            pt.addChild(ini, 2);
        }
        pt.setPosition(left ? 38 * u + sx : W - 38 * u - sx, H - 42 * u);
        if (!left) pt.setScaleX(-Math.abs(pt.getScaleX()));
        g.addChild(pt, 2);
        // thanh máu
        var fr = PFArt.block([12, 8, 20], bw + 6 * u, bh + 6 * u);
        fr.setAnchorPoint(left ? 0 : 1, 0);
        fr.setPosition(left ? x0 - 3 * u : x0 + 3 * u, by - 3 * u);
        g.addChild(fr, 1);
        var back = PFArt.block([70, 20, 30], bw, bh);
        back.setAnchorPoint(left ? 0 : 1, 0);
        back.setPosition(x0, by);
        g.addChild(back, 1);
        s.lag = PFArt.block([230, 60, 50], bw, bh);
        s.lag.setAnchorPoint(left ? 0 : 1, 0);
        s.lag.setPosition(x0, by);
        g.addChild(s.lag, 2);
        s.fill = PFArt.block([255, 214, 60], bw, bh);
        s.fill.setAnchorPoint(left ? 0 : 1, 0);
        s.fill.setPosition(x0, by);
        g.addChild(s.fill, 3);
        s.shine = PFArt.block([255, 250, 200], bw, bh * 0.3);
        s.shine.setAnchorPoint(left ? 0 : 1, 0);
        s.shine.setPosition(x0, by + bh * 0.62);
        s.shine.setOpacity(150);
        g.addChild(s.shine, 4);
        s.hp = 1; s.lagV = 1; s.lagT = 0; s.low = false;
        // tên
        var nm = PFArt.label(f.ch.name, 15 * u, { color: [255, 255, 255], ax: left ? 0 : 1, lite: true });
        nm.setPosition(left ? x0 : x0, by - 16 * u);
        g.addChild(nm, 3);
        // dấu thắng hiệp (phía trong, cạnh đồng hồ)
        s.wins = [];
        for (var k = 0; k < PFData.WINS; k++) {
            var wx = left ? W / 2 - 52 * u - k * 18 * u : W / 2 + 52 * u + k * 18 * u;
            var off = PFArt.block([40, 30, 50], 12 * u, 12 * u);
            off.setPosition(wx - 6 * u, by - 22 * u);
            g.addChild(off, 2);
            var on = PFArt.block([255, 200, 60], 12 * u, 12 * u);
            on.setPosition(wx - 6 * u, by - 22 * u);
            on.setVisible(false);
            g.addChild(on, 3);
            s.wins.push(on);
        }
        s.nWins = 0;
        // thanh nộ 3 nấc
        var mw = bw * 0.5, mh = 8 * u, mx = left ? x0 : x0 - mw, my = by - 38 * u;
        var mb = PFArt.block([20, 16, 40], mw + 4 * u, mh + 4 * u);
        mb.setPosition(mx - 2 * u, my - 2 * u);
        g.addChild(mb, 1);
        s.meter = PFArt.block([70, 160, 255], mw, mh);
        s.meter.setAnchorPoint(left ? 0 : 1, 0);
        s.meter.setPosition(left ? mx : mx + mw, my);
        g.addChild(s.meter, 2);
        for (var q = 1; q < 3; q++) {
            var sep = PFArt.block([20, 16, 40], 2 * u, mh);
            sep.setPosition(mx + mw * q / 3 - u, my);
            g.addChild(sep, 3);
        }
        s.lvl = PFArt.label('0', 14 * u, { color: [140, 200, 255], lite: true });
        s.lvl.setPosition(left ? mx + mw + 14 * u : mx - 14 * u, my + mh / 2);
        g.addChild(s.lvl, 3);
        s.mv = -1; s.full = false;
        // combo
        s.combo = PFArt.label('88 HITS', 30 * u, { color: [255, 230, 120], ax: left ? 0 : 1 });
        s.combo.setPosition(left ? 22 * u + sx : W - 22 * u - sx, H * 0.66);
        s.combo.setVisible(false);
        this.addChild(s.combo, 8);
        s.tag = PFArt.label('COUNTER', 16 * u, { color: [255, 120, 90], ax: left ? 0 : 1 });
        s.tag.setPosition(left ? 22 * u + sx : W - 22 * u - sx, H * 0.66 - 32 * u);
        s.tag.setVisible(false);
        this.addChild(s.tag, 8);
        return s;
    },

    /** Mỗi khung vẽ. */
    tick: function () {
        var m = this.m;
        for (var i = 0; i < 2; i++) {
            var f = m.f[i], s = this.side[i], hp = Math.max(0, f.hp / f.maxHp);
            if (hp !== s.hp) {
                if (hp > s.hp) s.lagV = hp;
                else s.shk = 10;
                s.hp = hp;
                s.fill.setScaleX(hp);
                s.shine.setScaleX(hp);
                s.lagT = 30;
                var low = hp < 0.25;
                if (low !== s.low) { s.low = low; s.blk = 0; s.fill.setColor(low ? this._cLow[0] : cc.color(255, 214, 60)); }
            }
            if (s.low && hp > 0 && ++s.blk % 9 === 0) s.fill.setColor(this._cLow[(s.blk / 9) & 1]);
            if (s.shk > 0) {
                s.shk--;
                s.g.setPositionX((s.shk & 2 ? 1 : -1) * 3.5 * this.u * s.shk / 10);
            }
            if (s.lagT > 0) s.lagT--;
            else if (s.lagV > s.hp) { s.lagV = Math.max(s.hp, s.lagV - 0.012); }
            s.lag.setScaleX(s.lagV);
            if (f.wins !== s.nWins) {
                s.nWins = f.wins;
                for (var k = 0; k < s.wins.length; k++) s.wins[k].setVisible(k < f.wins);
            }
            var mv = f.meter;
            if (mv !== s.mv) {
                s.mv = mv;
                s.meter.setScaleX(mv / PFData.METER_MAX);
                var lv = Math.floor(mv / PFData.SUPER_COST);
                s.lvl.setString(String(lv));
                var full = lv >= 1;
                if (full !== s.full) { s.full = full; s.meter.setColor(full ? cc.color(120, 220, 255) : cc.color(70, 160, 255)); }
            }
        }
        var t = m.training ? -2 : Math.max(0, m.time);
        if (t !== this._time) {
            this._time = t;
            this.timer.setString(t === -2 ? '--' : (t < 10 ? '0' : '') + t);
            this.timer.setTextColor(t >= 0 && t <= 10 ? [255, 110, 80] : [255, 236, 170]);
        }
        if (this.tr) {
            var d = m.f[1].comboDmg, n = m.f[1].combo;
            if (n > 0 && (d !== this._trD || n !== this._trN)) {
                this._trD = d; this._trN = n;
                this.tr.setString('DAMAGE ' + d + '   HITS ' + n);
            }
        }
    },

    setScore: function (v) {
        if (!this.score || v === this._score) return;
        this._score = v;
        var s = String(v);
        while (s.length < 6) s = '0' + s;
        this.score.setString(s);
    },

    announce: function (text, sec, color) {
        var a = this.ann, b = this.band, hold = (sec || 1) + 0.14;
        b.stopAllActions();
        b.setVisible(true);
        b.setOpacity(175);
        b.setScale(1, 0.05);
        b.runAction(cc.sequence(cc.scaleTo(0.1, 1, 1), cc.delayTime(hold - 0.1), cc.scaleTo(0.12, 1, 0.05), cc.hide()));
        a.setString(text);
        a.setTextColor(color || [255, 220, 90]);
        a.stopAllActions();
        a.setVisible(true);
        a.setOpacity(255);
        a.setScale(a._k * 2.2);
        a.runAction(cc.sequence(cc.scaleTo(0.14, a._k).easing(cc.easeOut(2)), cc.delayTime(sec || 1), cc.fadeOut(0.2), cc.hide()));
    },

    subline: function (text, sec) {
        var a = this.sub;
        a.setString(text);
        a.stopAllActions();
        a.setVisible(true);
        a.setOpacity(255);
        a.setScale(a._k * 0.6);
        a.runAction(cc.sequence(cc.delayTime(0.25), cc.scaleTo(0.12, a._k), cc.delayTime(sec || 1.2), cc.fadeOut(0.2), cc.hide()));
    },

    _combo: function (i, n) {
        var s = this.side[i], c = s.combo, k = c._k * Math.min(1.35, 1 + (n - 2) * 0.05);
        c.setString(n + ' HITS');
        c.setTextColor(n >= 7 ? [255, 80, 60] : n >= 4 ? [255, 160, 60] : [255, 230, 120]);
        c.stopAllActions();
        c.setVisible(true);
        c.setOpacity(255);
        c.setScale(k * 1.5);
        c.runAction(cc.sequence(cc.scaleTo(0.09, k).easing(cc.easeOut(2.5)), cc.delayTime(1.1), cc.fadeOut(0.25), cc.hide()));
    },

    _tag: function (i, text, rgb) {
        var s = this.side[i];
        s.tag.setString(text);
        s.tag.setTextColor(rgb);
        s.tag.stopAllActions();
        s.tag.setVisible(true);
        s.tag.setOpacity(255);
        s.tag.runAction(cc.sequence(cc.delayTime(0.7), cc.fadeOut(0.2), cc.hide()));
    },

    onEvents: function () {
        var m = this.m;
        for (var i = 0; i < m.evN; i++) {
            var e = m.evs[i];
            switch (e.k) {
                case 'round':
                    if (!m.training) this.announce(e.v >= PFData.MAX_ROUNDS || (m.f[0].wins === 1 && m.f[1].wins === 1) ? 'FINAL ROUND' : 'ROUND ' + e.v, 0.5);
                    break;
                case 'fight': if (!m.training) this.announce('FIGHT!', 0.4, [255, 90, 60]); break;
                case 'roundko': this.announce(e.i === 2 ? 'DOUBLE K.O.' : 'K.O.', 1.2, [255, 70, 50]); break;
                case 'timeup': this.announce('TIME OVER', 1.2, [255, 236, 170]); break;
                case 'perfect': this.subline('PERFECT', 1.4); break;
                case 'winpose': {
                    // hiệp chưa quyết trận: tên người thắng hiệp; hiệp cuối mới YOU WIN / YOU LOSE (thấy 'YOU LOSE' sau
                    // hiệp 1 trên máy 29/10 — tưởng thua cả trận). winpose bắn trước khi lõi cộng wins.
                    if (e.i === 2) { this.announce('DRAW', 1.4); break; }
                    var col = e.i === this.me ? [255, 220, 90] : [170, 190, 255];
                    if (m.f[e.i].wins + 1 < PFData.WINS) this.announce(m.f[e.i].ch.name + ' WINS', 1.4, col);
                    else if (this.mode === 'versus2') this.announce((e.i === 0 ? 'P1' : 'P2') + ' WINS', 1.4);
                    else this.announce(e.i === this.me ? 'YOU WIN' : 'YOU LOSE', 1.4, col);
                    break;
                }
                case 'combo': this._combo(e.i, e.v); break;
                case 'counter': this._tag(e.i, 'COUNTER', [255, 120, 90]); break;
                case 'parry': this._tag(e.i, 'PARRY', [120, 230, 255]); break;
                case 'armor': this._tag(e.i, 'ARMOR', [220, 220, 220]); break;
                case 'tech': this._tag(0, 'THROW ESCAPE', [200, 255, 200]); this._tag(1, 'THROW ESCAPE', [200, 255, 200]); break;
            }
        }
    }
});
