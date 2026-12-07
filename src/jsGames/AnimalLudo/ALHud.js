// FILE: src/jsGames/AnimalLudo/ALHud.js
/**
 * ALHud — HUD theo mockup px16_c: bảng trái (YOU, chân dung thú, LV, chiêu + vòng hồi chiêu, 2 thẻ phép, nút DICE), bảng
 * phải (3 thẻ boss + CD), băng lượt + thanh COMBO + nút tạm dừng (con HUD, toạ độ ảnh — HUD ở gốc stage, không phóng theo
 * bàn), xúc xắc lớn giữa bàn (con bàn).
 * Con của hai bảng đặt theo TOẠ ĐỘ MOCKUP (pixel 1536 x 1024): bảng trái gốc = góc trên trái mockup (0, 0); bảng phải
 * gốc = góc trên phải (1536, 30). ALPlay phóng riêng bàn (đảo to hơn) rồi lùi hai bảng ra ôm mép đảo; `shift` = số px bảng
 * đã lùi ra mỗi bên, thanh COMBO đi theo bảng phải.
 * Thẻ boss trên xuống: ghế 3 (boss đảo), ghế 2, ghế 1 — thẻ boss_<id> theo đảo (đảo 1: WOLF KING, TURTLE SAGE, STORM EAGLE).
 * Khung hai bảng theo đảo (ALArt.hud, anh 30/10: "2 cột thông tin cũng cùng theme đảo, nền của mình và địch màu theo màu
 * trên bàn"): lòng ô vẽ sẵn màu phe — ô chân dung đỏ, 3 ô boss xanh dương / xanh lá / vàng; thẻ boss co CARD_K lộ nền màu.
 * Tới lượt ai ô người đó sáng nhấp nháy màu phe (_slotGlow, "đến lượt highlight sáng để biết lượt của ai").
 */
var ALHud = cc.Node.extend({
    ctor: function (play, game, board, o, shift) {
        this._super();
        this.play = play;
        this.shift = shift || 0;
        this.g = game;
        this.board = board;
        this.o = o;
        this._buildLeft();
        this._buildRight();
        this._buildTop();
        this.refresh();
    },

    _L: function (x, y) { return cc.p(x, -y); },
    _R: function (x, y) { return cc.p(x - 1536, 30 - y); },

    _buildLeft: function () {
        var L = new cc.Node();
        this.addChild(L, 1);
        this.left = L;
        var sl = this._slots = ALHud.SLOTS[this.o.isle], hd = this._hud = sl ? ALArt.hud(this.o.isle) : null;
        var pn = hd ? new cc.Sprite(hd.tex, ALHud.rect(hd.L)) : ALArt.sprite('panel_l');
        pn.setAnchorPoint(0, 1);
        L.addChild(pn, 0);
        this.slotGlow = {};
        if (hd) this.slotGlow[0] = this._slotGlow(L, hd.L, sl.you, 0, 0);
        // chân dung: quân thú của người chơi
        var pt = ALArt.sprite(ALArt.pieceName(this.o.animal, this.o.lv, 'red'));
        ALArt.fit(pt, 150, 128);
        pt.setPosition(this._L(126, 158));
        L.addChild(pt, 1);
        this.portrait = pt;
        var lv = ALArt.label('LV ' + this.o.lv, 26, { color: [255, 240, 200] });
        lv.setPosition(this._L(146, 251));
        L.addChild(lv, 2);
        // chiêu LV3
        var act = ALData.ANIMALS[this.o.animal].active, open = this.o.lv >= 3;
        var ic = ALArt.sprite(ALArt.has(act.icon) ? act.icon : 'skill_pounce');
        ALArt.fit(ic, 104, 100);
        ic.setPosition(this._L(90, 361));
        L.addChild(ic, 1);
        this.skillIcon = ic;
        this.skillPos = this._L(90, 361);
        var sn = ALArt.label(act.name, 21, { color: [255, 236, 190] });
        sn.setPosition(this._L(100, 431));
        sn.fitWidth(118);
        L.addChild(sn, 2);
        var tr = ALArt.sprite('ring_track');
        tr.setPosition(this._L(198, 374));
        L.addChild(tr, 1);
        var rf = new cc.ProgressTimer(ALArt.sprite('ring_fill'));
        rf.setType(cc.ProgressTimer.TYPE_RADIAL);
        rf.setPercentage(100);
        rf.setPosition(this._L(198, 374));
        L.addChild(rf, 2);
        this.ring = rf;
        var cd = ALArt.label('', 26, { color: [255, 255, 255] });
        cd.setPosition(this._L(198, 374));
        L.addChild(cd, 3);
        this.cdLabel = cd;
        if (!open) {
            ic.setColor(cc.color(90, 90, 100));
            var lk = ALArt.sprite('rw_lock');
            ALArt.fit(lk, 32, 38);
            lk.setPosition(this._L(90, 352));
            L.addChild(lk, 3);
            var ul = ALArt.label('LV3', 20, { color: [255, 210, 90] });
            ul.setPosition(this._L(90, 390));
            L.addChild(ul, 3);
            rf.setVisible(false);
        }
        this.skillOpen = open;
        // thẻ phép
        this.cards = {};
        var defs = [['shield', 71, 547, 96], ['dash', 185, 547, 210]];
        for (var i = 0; i < defs.length; i++) {
            var d = defs[i], c = ALArt.sprite('card_' + d[0]), e = ALArt.sprite('card_empty');
            c.setPosition(this._L(d[1], d[2]));
            e.setPosition(this._L(d[1], d[2]));
            e.setColor(cc.color(120, 120, 140));
            L.addChild(e, 1);
            L.addChild(c, 2);
            var n = ALArt.label('', 19, { color: [255, 255, 255] });
            n.setPosition(this._L(d[3], 590));
            L.addChild(n, 3);
            var glow = ALArt.sprite('card_' + d[0]);
            ALArt.additive(glow);
            glow.setPosition(c.getPosition());
            glow.setVisible(false);
            L.addChild(glow, 3);
            this.cards[d[0]] = { sp: c, empty: e, n: n, glow: glow, pos: c.getPosition() };
        }
        // nút DICE + viên xúc xắc
        var db = ALArt.sprite('dice_btn');
        db.setPosition(this._L(125, 770));
        L.addChild(db, 1);
        this.diceBtn = db;
        var dg = ALArt.sprite('dice_btn');
        ALArt.additive(dg);
        dg.setPosition(db.getPosition());
        dg.setOpacity(0);
        L.addChild(dg, 2);
        this.diceGlow = dg;
        // viên xúc xắc đúng loại đang dùng (dk_<cấp>_5); atlas cũ thì die_5 nhuộm màu cấp (ALData.DICE)
        var dt = ALData.DICE[Math.max(0, (this.o.dice || 1) - 1)].tint, df = ALArt.roll(this.o.dice || 1, 5);
        this._diceTint = cc.color(dt[0], dt[1], dt[2]);
        var die = df ? new cc.Sprite(df) : ALArt.sprite('die_5');
        die.setPosition(this._L(126, 778));
        if (df) ALArt.fit(die, 124, 132);
        else die.setColor(this._diceTint);
        this._dieBase = df ? [255, 255, 255] : [dt[0], dt[1], dt[2]];
        L.addChild(die, 3);
        this.die = die;
    },

    _buildRight: function () {
        var R = new cc.Node();
        this.addChild(R, 1);
        this.right = R;
        var hd = this._hud;
        var pn = hd ? new cc.Sprite(hd.tex, ALHud.rect(hd.R)) : ALArt.sprite('panel_r');
        pn.setAnchorPoint(1, 1);
        R.addChild(pn, 0);
        this.bossCards = {};
        var rows = [[3, 212, 302], [2, 497, 589], [1, 783, 876]];
        // có khung đảo: thẻ dời về tâm ô màu phe (ALHud.SLOTS) và co CARD_K cho lộ nền màu quanh thẻ; vòng CD / nhãn đi theo
        // (toạ độ mockup quanh tâm thẻ cũ c0 -> quanh tâm mới cp, co K)
        var K = hd ? ALHud.CARD_K : 1, self = this, c0, cp;
        var at = function (x, y) { var q = self._R(x, y); return cc.p(cp.x + (q.x - c0.x) * K, cp.y + (q.y - c0.y) * K); };
        for (var i = 0; i < rows.length; i++) {
            var s = rows[i][0], b = this.g.seats[s].boss, r = hd && this._slots[s];
            c0 = this._R(1411, rows[i][1]);
            cp = r ? cc.p(-hd.R[2] + r[0] + r[2] / 2, -(r[1] + r[3] / 2)) : c0;
            if (r) this.slotGlow[s] = this._slotGlow(R, hd.R, r, s, -hd.R[2]);
            var c = ALArt.sprite(b.card);
            c.setPosition(cp);
            c.setScale(K);
            R.addChild(c, 1);
            var glow = ALArt.sprite(b.card);
            ALArt.additive(glow);
            glow.setPosition(cp);
            glow.setScale(K);
            glow.setOpacity(0);
            R.addChild(glow, 2);
            var tr = ALArt.sprite('ring_track');
            tr.setScale(0.5 * K);
            tr.setPosition(at(1490, rows[i][2]));
            R.addChild(tr, 3);
            var rf = new cc.ProgressTimer(ALArt.sprite('ring_fill'));
            rf.setType(cc.ProgressTimer.TYPE_RADIAL);
            rf.setScale(0.5 * K);
            rf.setPosition(at(1490, rows[i][2]));
            R.addChild(rf, 4);
            var l1 = ALArt.label('CD', 15, { color: [240, 230, 210], lite: true });
            l1.setPosition(at(1451, rows[i][2] - 9));
            R.addChild(l1, 4);
            var l2 = ALArt.label('', 17, { color: [255, 255, 255], lite: true });
            l2.setPosition(at(1451, rows[i][2] + 10));
            R.addChild(l2, 4);
            var hm = ALArt.label('', 15, { color: [255, 230, 140], lite: true });
            hm.setPosition(at(1352, rows[i][2] + 12));
            R.addChild(hm, 4);
            this.bossCards[s] = { sp: c, glow: glow, ring: rf, cd: l2, home: hm, pos: cp, king: !!b.king, k: K };
            if (b.king) {
                glow.setColor(cc.color(255, 120, 80));
                var bl = ALArt.label('ISLAND BOSS', 15, { color: [255, 120, 90] });
                bl.setPosition(at(1411, rows[i][1] - 136));
                R.addChild(bl, 5);
            }
        }
    },

    /**
     * Lớp sáng ô phe s: lòng ô [x, y, w, h] (toạ độ trong bảng, gốc trên trái) nới GLOW_PAD, cắt từ chính ảnh khung, cộng sáng,
     * nhuộm màu phe;
     * ẩn (độ mờ 0) tới khi setTurn bật. x0 = mép trái bảng trong node cha (bảng trái 0, bảng phải -bề ngang vì neo (1, 1)).
     */
    _slotGlow: function (parent, base, r, s, x0) {
        var P = ALHud.GLOW_PAD;
        r = [r[0] - P, r[1] - P, r[2] + 2 * P, r[3] + 2 * P];         // lòng ô + mép viền trong
        var g = new cc.Sprite(this._hud.tex, cc.rect(base[0] + r[0], base[1] + r[1], r[2], r[3])), c = ALData.RGB[ALData.COLORS[s]];
        ALArt.additive(g);
        g.setColor(cc.color(c[0], c[1], c[2]));
        g.setAnchorPoint(0, 1);
        g.setPosition(x0 + r[0], -r[1]);
        g.setOpacity(0);
        parent.addChild(g, 0);
        return g;
    },

    _buildTop: function () {
        var B = this.board, d = this.shift;
        var bn = ALArt.sprite('banner');
        bn.setPosition(B.P(769, 42));
        this.addChild(bn, 3000);
        this.banner = bn;
        var bl = ALArt.label('YOUR TURN', 30, { color: [255, 214, 70] });
        bl.setPosition(B.P(767, 43));
        this.addChild(bl, 3001);
        this.bannerLabel = bl;
        var cb = ALArt.sprite('combo_bar');
        cb.setPosition(B.P(1164 + d, 46));
        this.addChild(cb, 3000);
        this.segs = [];
        for (var i = 0; i < ALData.COMBO_MAX; i++) {
            var sg = ALArt.sprite('combo_seg');
            sg.setPosition(B.P(1094.5 + d + i * 28.67, 58.5));
            sg.setVisible(false);
            this.addChild(sg, 3001);
            this.segs.push(sg);
        }
        // nút tạm dừng (mũi tên quay lại của chuồng thú) bên trái băng lượt
        var pb = ALArt.sprite('btn_back');
        pb.setScale(0.62);
        pb.setPosition(B.P(500, 44));
        this.addChild(pb, 3000);
        this.pauseBtn = pb;
        // xúc xắc lớn giữa bàn
        var dsh = ALArt.sprite('ring_fill');
        dsh.setColor(cc.color(12, 8, 24));
        dsh.setVisible(false);
        B.addChild(dsh, 2499);
        this.dieShadow = dsh;
        var big = ALArt.sprite('die_1');
        big.setPosition(B.P(768, 470));
        big.setVisible(false);
        B.addChild(big, 2500);
        this.bigDie = big;
    },

    /** Băng lượt + sáng thẻ boss đang đi. */
    setTurn: function (s) {
        var txt = s === 0 ? 'YOUR TURN' : this.g.seats[s].boss.name + "'S TURN";
        this.bannerLabel.setString(txt);
        // khe chữ của băng lượt nằm giữa hai dấu chân (~250 px): tên boss dài phải co lọt khe (trước co 300 -> tràn đè dấu chân)
        this.bannerLabel.fitWidth(ALHud.BANNER_W);
        var k = this.bannerLabel.getScale();
        this.bannerLabel.setScale(k * 0.6);
        this.bannerLabel.runAction(cc.scaleTo(0.18, k).easing(cc.easeBackOut()));
        this.bannerLabel.setTextColor(s === 0 ? [255, 214, 70] : ALData.RGB[ALData.COLORS[s]]);
        for (var j = 0; j < 4; j++) {
            var sg = this.slotGlow[j];
            if (!sg) continue;
            sg.stopAllActions();
            sg.setOpacity(0);
            if (j === s) sg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 230), cc.fadeTo(0.45, 90))));
        }
        // ngoài ô nhấp nháy, 3 phe chưa tới lượt tối avatar đi (anh 31/10 "nháy đến lượt mình chưa rõ ràng") + avatar tới lượt loé
        // sáng; xúc xắc của mình tối khi chưa tới lượt
        var D = ALHud.DIM;
        this._myTurn = s === 0;
        this._applyDice();
        this._turnFx(s);
        this.portrait.stopActionByTag(7);
        var tn = s === 0 ? cc.tintTo(0.2, 255, 255, 255) : cc.tintTo(0.2, D, D, D);
        tn.setTag(7);
        this.portrait.runAction(tn);
        for (var i = 1; i < 4; i++) {
            var bc = this.bossCards[i];
            bc.glow.stopAllActions();
            bc.sp.stopAllActions();
            bc.sp.runAction(i === s ? cc.tintTo(0.2, 255, 255, 255) : cc.tintTo(0.2, D, D, D));
            if (i === s) {
                bc.glow.setOpacity(0);
                bc.glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 110), cc.fadeTo(0.45, 20))));
                bc.sp.runAction(cc.scaleTo(0.15, 1.04 * bc.k));
                bc.glow.runAction(cc.scaleTo(0.15, 1.04 * bc.k));
            } else {
                bc.glow.setOpacity(0);
                bc.sp.setScale(bc.k);
                bc.glow.setScale(bc.k);
                // trùm: thẻ luôn rực nhẹ, cả khi chưa tới lượt
                if (bc.king) bc.glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 70), cc.fadeTo(0.8, 15))));
            }
        }
    },

    /**
     * Avatar phe s vừa tới lượt loé sáng (anh 31/10 "đến lượt ai, có effect lóe sáng ở avatar để rõ hơn"): loé + sóng vòng màu
     * phe (vệt sáng al_fx cộng sáng), rồi tia lấp lánh chạy quanh góc avatar suốt lượt.
     */
    _turnFx: function (s) {
        var a = s === 0 ? this.portrait : this.bossCards[s] && this.bossCards[s].sp;
        if (!a || !ALArt.has('fxg_flash')) return;
        var par = a.getParent(), p = a.getPosition(), c = ALData.RGB[ALData.COLORS[s]], bb = a.getBoundingBox();
        var w = Math.max(bb.width, bb.height), fl = this._fx('fxg_flash', par, p, [255, 255, 255], 6);
        fl.setScale(0.3 * w / 233);
        fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, 1.5 * w / 233).easing(cc.easeSineOut()), cc.fadeOut(0.45)), cc.removeSelf()));
        var rg = this._fx('fxg_ring', par, p, c, 6);
        rg.setScale(0.25 * w / 256);
        rg.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, 1.35 * w / 256).easing(cc.easeSineOut()),
            cc.sequence(cc.delayTime(0.15), cc.fadeOut(0.25))), cc.removeSelf()));
        // lấp lánh suốt lượt: một tia nhảy vòng 4 góc avatar (tia của lượt trước gỡ đi)
        if (this._tglint) { this._tglint.stopAllActions(); this._tglint.removeFromParent(true); }
        var gl = this._fx('fxg_glint', par, p, [255, 250, 220], 7), q = 0, hw = bb.width * 0.42, hh = bb.height * 0.42;
        gl.setScale(0);
        this._tglint = gl;
        gl.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
            q = (q + 1) % 4;
            gl.setPosition(p.x + (q === 1 || q === 2 ? hw : -hw), p.y + (q < 2 ? hh : -hh));
        }), cc.spawn(cc.scaleTo(0.18, 0.32), cc.rotateBy(0.36, 90)), cc.scaleTo(0.18, 0), cc.delayTime(0.5))));
    },

    /** Vệt sáng al_fx trắng nhuộm rgb, cộng sáng, con của par ở p, lớp z. */
    _fx: function (name, par, p, rgb, z) {
        var sp = ALArt.sprite(name);
        ALArt.additive(sp);
        sp.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        sp.setPosition(p);
        par.addChild(sp, z);
        return sp;
    },

    /** Màu nút DICE + viên xúc xắc của mình: tím khi bị CURSE, tối (ALHud.DIM) khi chưa tới lượt (anh 31/10). */
    _applyDice: function () {
        var f = this._myTurn === false ? ALHud.DIM / 255 : 1, c = this._curse ? [190, 130, 255] : [255, 255, 255], b = this._dieBase;
        this.diceBtn.setColor(cc.color(Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)));
        if (b) this.die.setColor(cc.color(Math.round(b[0] * f), Math.round(b[1] * f), Math.round(b[2] * f)));
    },

    /** Quạ CURSE: nút DICE nhuộm tím + nhãn 1-3 tới lần gieo kế. */
    setCurse: function (on) {
        this._curse = !!on;
        this._applyDice();
        if (on && !this._curseLb) {
            this._curseLb = ALArt.label('ONLY 1-3', 26, { color: [210, 160, 255] });
            this._curseLb.setPosition(this._L(125, 690));
            this.diceBtn.getParent().addChild(this._curseLb, 6);
        }
        if (this._curseLb) this._curseLb.setVisible(on);
    },

    /** Ghế boss có thẻ dưới điểm chạm p, 0 nếu không. */
    hitBoss: function (p) {
        for (var s = 1; s < 4; s++) if (this._in(this.bossCards[s].sp, p, 4)) return s;
        return 0;
    },

    /** Toạ độ thế giới của thẻ boss ghế s. */
    bossCardWorld: function (s) {
        var c = this.bossCards[s].sp;
        return c.getParent().convertToWorldSpace(c.getPosition());
    },

    /** Nút DICE sáng nhấp nháy khi tới lượt gieo. */
    setDiceReady: function (on) {
        if (on === this._diceOn) return;
        this._diceOn = on;
        this.diceGlow.stopAllActions();
        this.die.stopActionByTag(5);
        if (on) {
            this.diceGlow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 120), cc.fadeTo(0.5, 0))));
            var w = cc.repeatForever(cc.sequence(cc.rotateTo(0.12, -8), cc.rotateTo(0.12, 8), cc.rotateTo(0.12, 0), cc.delayTime(0.9)));
            w.setTag(5);
            this.die.runAction(w);
        } else {
            this.diceGlow.setOpacity(0);
            this.die.setRotation(0);
        }
    },

    /**
     * Xúc xắc lớn lăn giữa bàn ra v (anh 30/10 chê "tung xúc xắc rất xấu"): viên đúng loại (người chơi = cấp xúc xắc đang
     * dùng, boss = gỗ, xúc xắc vàng = vàng) bay từ góc phe ra giữa đảo, nảy một nhịp rồi đáp, khung lộn dk_<cấp>_t1..5 khi
     * bay, đáp ra mặt v nhìn từ trên + nhún + bóng đổ dưới đất. Atlas cũ (không có dk_) thì mặt die_ nhuộm như trước.
     * Trả thời lượng tới lúc đọc được mặt.
     */
    rollFx: function (s, v, golden) {
        var big = this.bigDie, sh = this.dieShadow, B = this.board, faces = [];
        var lv = golden ? ALData.DICE.length : s === 0 ? (this.o.dice || 1) : 1, art = !!ALArt.roll(lv, 1);
        var k = art ? 1.12 : 1.0;
        big.stopAllActions();
        sh.stopAllActions();
        big.setVisible(true);
        big.setOpacity(255);
        big.setRotation(0);
        big.setColor(art ? cc.color(255, 255, 255) : golden ? cc.color(255, 220, 90) : s === 0 ? this._diceTint : cc.color(255, 255, 255));
        var from = s === 0 ? [430, 780] : s === 1 ? [1060, 780] : s === 2 ? [1045, 270] : [485, 270];
        var to = [768, 470], mid = [from[0] + (to[0] - from[0]) * 0.72, from[1] + (to[1] - from[1]) * 0.72];
        big.setPosition(B.P(from[0], from[1]));
        big.setScale(k * 0.5);
        // bóng đổ: đi thẳng dưới đất, co lại khi viên lên cao
        var GY = 64;
        sh.setVisible(true);
        sh.setOpacity(0);
        sh.setPosition(B.P(from[0], from[1] + GY));
        sh.setScale(0.5, 0.2);
        // boss gieo nhanh hơn người chơi: lượt boss là lúc chờ, ván 3 quân có ~150 lần gieo của boss
        var T = golden ? 0.3 : s === 0 ? 0.5 : 0.4, T1 = T * 0.64, T2 = T - T1;
        var n = Math.max(3, Math.round(T / 0.05));
        for (var i = 0; i < n; i++) {
            faces.push(cc.callFunc(function (node, j) {
                big.setSpriteFrame(art ? ALArt.roll(lv, 't' + (1 + j % 5)) : ALArt.frame('die_' + (1 + Math.floor(Math.random() * 6))));
            }, this, i));
            faces.push(cc.delayTime(T / n));
        }
        faces.push(cc.callFunc(function () {
            big.setSpriteFrame(art ? ALArt.roll(lv, v) : ALArt.frame('die_' + v));
            big.setRotation(0);
            ALSound.sfx('dice');
        }));
        big.runAction(cc.sequence(faces));
        var hold = s === 0 ? 0.32 : 0.3, land = s === 0 ? 0.19 : 0.16;
        big.runAction(cc.sequence(
            cc.spawn(cc.jumpTo(T1, B.P(mid[0], mid[1]), 120, 1), cc.rotateBy(T1, 540), cc.scaleTo(T1, k * 0.92)),
            cc.callFunc(function () { ALSound.sfx('tick'); }),
            cc.spawn(cc.jumpTo(T2, B.P(to[0], to[1]), 34, 1), cc.rotateBy(T2, 180), cc.scaleTo(T2, k)),
            cc.scaleTo(land * 0.3, k * 1.16, k * 0.86), cc.scaleTo(land * 0.4, k * 0.96, k * 1.05), cc.scaleTo(land * 0.3, k),
            cc.delayTime(hold),
            cc.spawn(cc.scaleTo(0.18, k * 0.6), cc.fadeOut(0.18)),
            cc.hide()
        ));
        sh.runAction(cc.sequence(
            cc.spawn(cc.moveTo(T1, B.P(mid[0], mid[1] + GY)), cc.fadeTo(T1 * 0.4, 110),
                cc.sequence(cc.scaleTo(T1 * 0.5, 0.45, 0.18), cc.scaleTo(T1 * 0.5, 0.95, 0.36))),
            cc.spawn(cc.moveTo(T2, B.P(to[0], to[1] + GY)),
                cc.sequence(cc.scaleTo(T2 * 0.5, 0.85, 0.32), cc.scaleTo(T2 * 0.5, 1.05, 0.4))),
            cc.delayTime(land + hold),
            cc.fadeOut(0.18),
            cc.hide()
        ));
        if (s === 0) {
            var self = this;
            this.die.runAction(cc.sequence(cc.delayTime(T), cc.callFunc(function () {
                self.die.setSpriteFrame(art ? ALArt.roll(lv, v) : ALArt.frame('die_' + v));
            })));
        }
        return T + land + (s === 0 ? 0.08 : 0.02);
    },

    refresh: function () {
        var g = this.g, i;
        for (var c in this.cards) {
            if (!this.cards.hasOwnProperty(c)) continue;
            var cd = this.cards[c], n = g.cards[c];
            cd.sp.setVisible(n > 0);
            cd.n.setString(n > 0 ? 'x' + n : '');
            cd.glow.setVisible(n > 0 && g.canCard(c));
            if (cd.glow.isVisible() && !cd.glow.getNumberOfRunningActions()) {
                cd.glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 90), cc.fadeTo(0.6, 0))));
            }
        }
        if (this._armed) this.cards.dash.sp.setColor(cc.color(255, 255, 160));
        else this.cards.dash.sp.setColor(cc.color(255, 255, 255));
        // chiêu
        var me = g.seats[0];
        if (this.skillOpen) {
            var full = ALData.ANIMALS[this.o.animal].active.cd;
            this.ring.setPercentage(100 * (1 - me.cd / full));
            this.cdLabel.setString(me.cd > 0 ? String(me.cd) : '');
            var ready = g.canSkill();
            this.skillIcon.setColor(me.cd > 0 ? cc.color(120, 120, 130) : cc.color(255, 255, 255));
            if (ready !== this._skillReady) {
                this._skillReady = ready;
                this.skillIcon.stopAllActions();
                this.skillIcon.setScale(this._skillK = this._skillK || this.skillIcon.getScale());
                if (ready) this.skillIcon.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.4, this._skillK * 1.08), cc.scaleTo(0.4, this._skillK))));
            }
        }
        for (i = 1; i < 4; i++) {
            var s = g.seats[i], bc = this.bossCards[i], bf = ALData.bossCd(s.boss, g.stage);
            bc.ring.setPercentage(100 * (1 - Math.min(s.cd, bf) / bf));
            bc.cd.setString(g.stage <= 1 ? '-' : String(s.cd));
            bc.home.setString('HOME ' + g.homeOf(i) + '/' + s.n);
        }
        for (i = 0; i < this.segs.length; i++) this.segs[i].setVisible(i < g.combo);
    },

    /** Ngôi sao bay từ ô (toạ độ ảnh bàn) lên ô combo kế rồi mới sáng ô đó: nối nguyên nhân (đá / ô đặc biệt) với thanh combo. */
    comboFly: function (from) {
        var B = this.board, self = this, i = Math.max(0, Math.min(this.segs.length - 1, this.g.combo - 1)), sg = this.segs[i];
        var st = ALArt.sprite('star');
        st.setScale(0.32);
        st.setColor(cc.color(255, 220, 90));
        st.setPosition(B.toStage(from[0], from[1] - 20));     // sao ở HUD: từ ô bàn (đã phóng) bay lên thanh COMBO
        this.addChild(st, 3002);
        st.runAction(cc.sequence(
            cc.spawn(cc.moveTo(0.32, sg.getPosition()).easing(cc.easeSineIn()), cc.rotateBy(0.32, 270), cc.scaleTo(0.32, 0.22)),
            cc.callFunc(function () { self.refresh(); self.comboPop(); }),
            cc.removeSelf()));
    },

    /** Thanh combo đầy: các ô loé lần lượt. */
    comboFull: function () {
        for (var i = 0; i < this.segs.length; i++) {
            var sg = this.segs[i];
            sg.stopAllActions();
            sg.setScale(1);
            sg.runAction(cc.sequence(cc.delayTime(i * 0.04), cc.scaleTo(0.08, 1.5), cc.scaleTo(0.14, 1)));
        }
    },

    comboPop: function () {
        var i = Math.max(0, this.g.combo - 1), sg = this.segs[i];
        if (!sg) return;
        sg.setScale(1.6);
        sg.runAction(cc.scaleTo(0.2, 1).easing(cc.easeBackOut()));
        ALSound.sfx('combo');
    },

    /** Thẻ boss loé khi ra chiêu. */
    bossFlash: function (s) {
        var bc = this.bossCards[s];
        if (!bc) return;
        bc.glow.runAction(cc.sequence(cc.fadeTo(0.08, 255), cc.fadeTo(0.4, 60)));
        bc.sp.runAction(cc.sequence(cc.scaleTo(0.08, 1.1 * bc.k), cc.scaleTo(0.2, 1.04 * bc.k)));
    },

    // ------------------------------------------------------------------ chạm
    _in: function (node, p, pad) {
        if (!node || !node.isVisible()) return false;
        var bb = node.getBoundingBox(), par = node.getParent();
        var lp = par.convertToNodeSpace(p);
        pad = pad || 0;
        return lp.x >= bb.x - pad && lp.x <= bb.x + bb.width + pad && lp.y >= bb.y - pad && lp.y <= bb.y + bb.height + pad;
    },
    hitDice: function (p) { return this._in(this.diceBtn, p, ALHud.DICE_HIT); },
    hitSkill: function (p) { return this.skillOpen && this._in(this.skillIcon, p, 10); },
    /** Chạm ô chiêu kể cả khi còn khoá (để giải thích vì sao chưa dùng được). */
    hitSkillIcon: function (p) { return this._in(this.skillIcon, p, 10); },
    hitPause: function (p) { return this._in(this.pauseBtn, p, 16); },
    hitCard: function (p) {
        for (var c in this.cards) if (this.cards.hasOwnProperty(c) && this._in(this.cards[c].sp, p, 4)) return c;
        return null;
    },

    /** Thẻ bay từ ô rương về khe thẻ. */
    cardFly: function (card, from) {
        var cd = this.cards[card];
        if (!cd) return;
        var sp = ALArt.sprite('card_' + card), w = this.board.convertToWorldSpace(this.board.P(from[0], from[1]));
        var lp = this.left.convertToNodeSpace(w);
        sp.setPosition(lp);
        sp.setScale(0.3);
        this.left.addChild(sp, 10);
        sp.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.2, 1.2), cc.moveBy(0.2, 0, 60)),
            cc.spawn(cc.moveTo(0.4, cd.pos).easing(cc.easeSineIn()), cc.scaleTo(0.4, 1)), cc.removeSelf()));
    }
});
// bề ngang khe chữ băng lượt (ảnh banner 422 px, hai dấu chân chiếm ~85 px mỗi đầu)
ALHud.BANNER_W = 228;
// khung dice_btn (al_res) rộng thêm 34 mỗi phía cho tia sáng (gen_art DICE_PAD): vùng chạm giữ như vòng cũ (+6)
ALHud.DICE_HIT = -28;
// khung đảo (ALArt.hud): lòng 4 ô màu phe [x, y, w, h] trong cột (gốc trên trái) — you = ô chân dung cột trái, 3 / 2 / 1 = ô boss
// cột phải theo ghế. Đo tự động trên ảnh ra (`py -3 tools/al/gen_art.py hud` in dòng này); đảo không có dòng -> khung cũ.
// Thẻ boss đặt giữa ô, co CARD_K cho lộ nền màu phe quanh thẻ; ô sáng theo lượt = lòng ô nới GLOW_PAD.
ALHud.SLOTS = {
    meadow: { you: [50, 86, 157, 130], 3: [40, 47, 212, 254], 2: [40, 331, 212, 252], 1: [40, 613, 212, 269] },
    desert: { you: [50, 85, 158, 131], 3: [43, 50, 206, 252], 2: [43, 331, 206, 252], 1: [40, 612, 209, 272] },
    frost: { you: [50, 86, 155, 131], 3: [43, 48, 206, 254], 2: [44, 331, 205, 253], 1: [44, 613, 205, 268] },
    volcano: { you: [51, 85, 157, 141], 3: [44, 51, 205, 250], 2: [44, 331, 205, 250], 1: [44, 611, 205, 271] },
    shadow: { you: [50, 85, 158, 134], 3: [43, 48, 207, 254], 2: [43, 331, 207, 252], 1: [44, 613, 205, 269] }
};
ALHud.CARD_K = 0.85;
ALHud.GLOW_PAD = 4;
// avatar phe chưa tới lượt nhuộm tối (setTurn): 255 = sáng như thường
ALHud.DIM = 105;
ALHud.rect = function (r) { return cc.rect(r[0], r[1], r[2], r[3]); };
