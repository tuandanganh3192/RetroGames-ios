// FILE: src/jsGames/AnimalLudo/ALMap.js
/**
 * ALMap — bản đồ 5 đảo x 5 màn. Nền map_bg.jpg (1536 x 1024, ô màn vẽ sẵn trên ảnh); toạ độ ô màn / tên đảo / rương sao
 * là PIXEL ẢNH NỀN đo trên ảnh (ALMap.NODES / ALMap.ISLES) — đổi ảnh là phải đo lại. Chưa có ảnh thì nền bàn phủ tối và ô
 * màn xếp theo LAYOUT dự phòng (chỉ để chạy thử).
 * Ô màn: số màn + 3 sao (sao tốt nhất) + khoá; màn xa nhất đang mở có mũi tên nhún. Ô màn 5 có thẻ trùm đảo nhỏ phía
 * trên (đảo chưa mở: bóng đen + dấu ?). Chạm ô -> bảng màn (boss, sao tốt nhất, thưởng, PLAY). Rương sao mỗi đảo mở ở
 * 5 / 10 / 15 sao (ALData.STAR_CHESTS). Thanh trên: WORLD MAP, STABLE + DICE (nhún khi nâng cấp được), xu. Giữa đáy: PLAY
 * đánh ngay màn xa nhất đang mở (anh 30/10: bấm ô trên map hoặc bấm chơi ngay).
 * fresh = chỉ số đảo vừa mở (từ nút NEW ISLAND! ở bảng kết quả): tên đảo hiện to, ô màn nảy ra lần lượt, thẻ trùm từ bóng
 * đen hiện màu.
 */
var ALMap = cc.Layer.extend({
    ctor: function (ctl, fresh) {
        this._super();
        this.ctl = ctl;
        var W = cc.winSize.width, H = cc.winSize.height, art = ALArt.exists(ALArt.path(ALMap.BG)), self = this;
        this.W = W; this.H = H;
        // iOS ngang (anh 08/12): SX = khe tai thỏ / góc bo mỗi bên — nút / chữ thanh trên dời vào (Android SX = 0). Hai mép nền
        // chỉ lật dải trời (ALMap.EDGE) thay vì gương 480 px lộ đảo / ô màn thừa — CẢ Android (anh 09/12: máy Android rộng vẫn lỗi 2 bên)
        var SX = this._safeX = ALUi.safeSide(), TB = SX > 0 ? ALMap.TOP_SAFE : ALMap.TOP;
        var root = ALMenus.backdrop(this, art ? ALMap.BG : 'bg_board.jpg', art ? 0 : 150, false, art ? ALMap.EDGE : null);
        this.k = root.getScale();
        this.ox = root.getPositionX();
        var ov = this.ov = new ALUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        var pos = ALMap.layout(art);
        this.nodes = [];
        this.isleNames = [];
        for (var g = 1; g <= ALData.STAGES; g++) this._node(g, pos.nodes[g - 1]);
        for (var i = 0; i < ALData.ISLANDS.length; i++) this._isle(i, pos.isles[i]);
        var t = ALArt.label('WORLD MAP', 26, { ax: 0, color: [255, 214, 70] });
        t.setPosition(84 + SX, H - 36);
        this.addChild(t, 6);
        var back = ALUi.spriteButton('btn_back', function () { ctl.toTitle(); });
        back.setScale(0.6); back._sw = 0.6; back._back = true;
        ov.add(back, 44 + SX, H - 36);
        ALMenus.coinsRow(this, W - TB.coin - SX, H - 36);
        // STABLE + DICE trên thanh trên, cạnh xu (anh 30/10: chuyển khỏi góc dưới — chỗ đó đè tên đảo / sao đảo 1)
        var ra = !!ALMenus.readyAnimal(), rd = ALSave.canDice();
        var db = ALUi.button('DICE', TB.diceW, 42, function () { self._dice(); }, { art: 'plate', size: 16, color: rd ? [255, 230, 120] : null });
        var di = ALArt.diceSprite(ALSave.get().dice, 28, 28);
        di.setPosition(-34, 0);
        db.addChild(di, 3);
        db._label.setPositionX(12);
        ov.add(db, W - TB.dice - SX, H - 36);
        if (rd) ALMenus.pulse(db, 1.08);
        var sb = ov.add(ALUi.button('LAIR', TB.lairW, 42, function () { ctl.toStable(); },
            { art: 'plate', size: 16, color: ra ? [255, 230, 120] : null }), W - TB.lair - SX, H - 36);
        if (ra) ALMenus.pulse(sb, 1.08);
        // PLAY giữa đáy: vào thẳng ván màn xa nhất đang mở, không qua bảng màn
        var g0 = ALSave.get().stage;
        var pb = ALUi.button('PLAY  ' + ALData.stageName(g0), 210, 58, function () { ctl.startMatch(g0); }, { size: 24 });
        ov.add(pb, W / 2, 38);
        ALMenus.pulse(pb, 1.05);
        if (fresh > 0 && fresh < ALData.ISLANDS.length) this._reveal(fresh);
        ALSound.music('title');
    },

    /** Đảo vừa mở: tên đảo to giữa màn, ô màn nảy ra lần lượt, thẻ trùm từ bóng đen hiện màu. */
    _reveal: function (i) {
        var W = this.W, H = this.H, isl = ALData.ISLANDS[i];
        var hd = ALArt.label('NEW ISLAND', 22, { color: [255, 245, 225] });
        var nm = ALArt.label(isl.name, 46, { color: [140, 255, 170] });
        hd.setPosition(W / 2, H * 0.62);
        nm.setPosition(W / 2, H * 0.62 - 44);
        nm.fitWidth(W - 120);
        var lbs = [hd, nm];
        for (var q = 0; q < 2; q++) {
            var lb = lbs[q], k = lb.getScale();
            lb.setScale(k * 0.3);
            this.addChild(lb, 15);
            lb.runAction(cc.sequence(cc.delayTime(0.1 + q * 0.12), cc.scaleTo(0.25, k).easing(cc.easeBackOut()), cc.delayTime(1.9),
                cc.spawn(cc.moveBy(0.4, 0, 24), cc.fadeOut(0.4)), cc.removeSelf()));
        }
        ALSound.sfx('boss');
        var name = this.isleNames[i];
        if (name) {
            name.setOpacity(0);
            name.runAction(cc.sequence(cc.delayTime(2.3), cc.fadeIn(0.4)));
        }
        for (var j = 0; j < ALData.PER; j++) {
            var n = this.nodes[i * ALData.PER + j];
            n.setScale(0);
            n._s0 = 1;
            n.runAction(cc.sequence(cc.delayTime(0.7 + j * 0.2), cc.scaleTo(0.22, 1.2).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
                cc.callFunc(function () { ALSound.sfx('hop'); })));
            if (n._kc) {
                n._kc.setColor(cc.color(0, 0, 0));
                n._kc.runAction(cc.sequence(cc.delayTime(1.9), cc.tintTo(0.5, 255, 255, 255),
                    cc.callFunc(function () { ALSound.sfx('boss'); })));
            }
        }
    },

    /** Bảng DICE; nâng cấp xong thì dựng lại bản đồ (xu, nút nhún). */
    _dice: function () {
        if (this._pop) return;
        var self = this;
        this._pop = ALMenus.dicePanel(this.W, this.H, function (changed) {
            self._pop = null;
            if (changed) self.ctl.toMap();
        });
        this.addChild(this._pop, 20);
    },

    /** Pixel ảnh nền -> toạ độ màn. */
    S: function (x, y) { return cc.p(this.ox + x * this.k, (1024 - y) * this.k); },

    _node: function (g, xy) {
        var self = this, p = ALSave.get(), open = ALSave.unlocked(g), best = ALSave.starsOf(g), boss = ALData.isBossStage(g);
        var n = new cc.Node(), sz = boss ? 56 : 46;
        n._w = sz + 8; n._h = sz + 18; n._cb = function () { self._stage(g); };
        if (!open) n._cb = function () { ALUi.toast(self, 'CLEAR STAGE ' + ALData.stageName(g - 1) + ' FIRST', self.W / 2, self.H * 0.5, 22, [255, 200, 160]); ALSound.sfx('nomove'); };
        if (!ALArt.exists(ALArt.path(ALMap.BG))) {
            var disc = ALArt.sprite('ring_track');
            ALArt.fit(disc, sz, sz);
            disc.setColor(boss ? cc.color(255, 150, 120) : cc.color(255, 255, 255));
            n.addChild(disc, 0);
        }
        if (open) {
            var lb = ALArt.label(boss ? 'BOSS' : ALData.stageName(g), boss ? 15 : 17, { color: boss ? [255, 170, 140] : [255, 245, 220] });
            lb.setPosition(0, 0);
            n.addChild(lb, 2);
            for (var j = 0; j < 3; j++) {
                var st = ALArt.sprite('star');
                ALArt.fit(st, 15, 15);
                st.setPosition((j - 1) * 15, -sz / 2 - 2 + (j === 1 ? -2 : 0));
                if (j >= best) st.setColor(cc.color(60, 60, 80));
                n.addChild(st, 3);
            }
        } else {
            var lk = ALArt.sprite('rw_lock');
            ALArt.fit(lk, 24, 26);
            n.addChild(lk, 2);
        }
        if (boss) {
            // thẻ trùm nhỏ trên ô màn boss; chưa mở đảo thì chỉ là bóng đen
            var king = ALData.BOSS[ALData.ISLANDS[ALData.island(g)].king], kc = ALArt.sprite(king.card);
            ALArt.fit(kc, 50, 57);
            kc.setPosition(0, sz / 2 + 36);
            n.addChild(kc, 1);
            n._kc = kc;
            if (!ALSave.islandOpen(ALData.island(g))) {
                kc.setColor(cc.color(0, 0, 0));
                kc.setOpacity(210);
                var q = ALArt.label('?', 22, { color: [200, 200, 220] });
                q.setPosition(0, sz / 2 + 36);
                n.addChild(q, 2);
            }
        }
        if (g === p.stage && open) {
            var ar = ALArt.sprite('sel_arrow');
            ALArt.fit(ar, 26, 22);
            // sel_arrow gốc đã chỉ xuống (trước xoay 180 -> trên máy chỉ ngược lên, harness không vẽ góc xoay nên không lộ)
            ar.setPosition(boss ? 34 : 0, sz / 2 + 18);
            var k = ar.getScale();
            ar.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.35, 0, 6).easing(cc.easeSineOut()), cc.moveBy(0.35, 0, -6).easing(cc.easeSineIn()))));
            n.addChild(ar, 4);
            ar.setScale(k);
        }
        this.ov.add(n, this.S(xy[0], xy[1]).x, this.S(xy[0], xy[1]).y);
        this.nodes.push(n);
    },

    _isle: function (i, xy) {
        var self = this, isl = ALData.ISLANDS[i], open = ALSave.islandOpen(i), p = this.S(xy[0], xy[1]);
        var nm = ALArt.label(isl.name, 17, { color: open ? [255, 236, 190] : [150, 150, 170] });
        nm.setPosition(p.x, p.y);
        this.addChild(nm, 6);
        this.isleNames[i] = nm;
        if (!open) return;
        var have = ALSave.islandStars(i), ready = false;
        for (var t = 0; t < ALData.STAR_CHESTS.length; t++) if (ALSave.chestState(i, t) === 'ready') ready = true;
        var sl = ALArt.label(have + '/' + ALData.PER * 3, 15, { ax: 0, color: [255, 230, 140] });
        var st = ALArt.sprite('star');
        ALArt.fit(st, 16, 16);
        st.setPosition(p.x - 34, p.y - 20);
        this.addChild(st, 6);
        sl.setPosition(p.x - 24, p.y - 20);
        this.addChild(sl, 6);
        var ch = ALUi.spriteButton('rw_chest', function () { self._chests(i); }, 16);
        ALArt.fit(ch, 30, 30);
        ch._sw = ch.getScale();
        this.ov.add(ch, p.x + 30, p.y - 20);
        if (ready) {
            var k = ch.getScale();
            ch.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.3, k * 1.18), cc.scaleTo(0.3, k))));
        }
    },

    // ------------------------------------------------------------------ bảng màn
    _stage: function (g) {
        if (this._pop) return;
        var self = this, W = this.W, H = this.H, boss = ALData.isBossStage(g), isl = ALData.ISLANDS[ALData.island(g)];
        var ov = new ALUi.Overlay(W, H, 215);
        this._pop = ov;
        this.addChild(ov, 20);
        var close = function () { self._pop = null; ov.close(); };
        ov._onBack = function () { if (ov._info) { ov._info._onBack(); return; } close(); };
        // bảng khung vàng (anh 30/10: bỏ 3 dòng giải thích sao, làm lại bố cục): tên màn + đảo, 3 thẻ boss + chiêu ghi ngay
        // dưới thẻ (anh 31/10: "ko cần touch để xem nữa, đẩy avatar 3 boss cao hơn"), sao tốt nhất, thưởng, PLAY trong bảng.
        // Mọi hàng tính từ mép trên bảng (top)
        var pw = Math.min(W - 40, 620), ph = Math.min(H - 16, 470), cy = H / 2, top = cy + ph / 2;
        var pn = ALUi.panel(pw, ph);
        pn.setPosition(W / 2, cy);
        ov.addChild(pn, 1);
        var t = ALArt.label((boss ? 'BOSS STAGE ' : 'STAGE ') + ALData.stageName(g), 30, { color: boss ? [255, 150, 120] : [255, 214, 70] });
        t.setPosition(W / 2, top - 36);
        ov.addChild(t, 2);
        var sub = ALArt.label(isl.name, 16, { color: [255, 236, 190] });
        sub.setPosition(W / 2, top - 66);
        ov.addChild(sub, 2);
        // ba thẻ boss, ghế 3 ở giữa (màn 5: trùm, to hơn + nhãn ISLAND BOSS). Dưới thẻ: tên chiêu + giải thích cắt dòng.
        // Chạm thẻ vẫn mở bảng boss đầy đủ (ALMenus.bossInfo: hồi chiêu, nội tại)
        var bs = ALData.bossesFor(g), order = [1, 3, 2], ky = top - 160, gx = ALMap.POP_COL;
        for (var i = 0; i < 3; i++) {
            var b = bs[order[i]], c = ALArt.sprite(b.card), lead = !!b.king;
            ALArt.fit(c, lead ? 118 : 108, lead ? 134 : 123);
            var cs = c.getContentSize();
            c._w = cs.width; c._h = cs.height; c._sw = c.getScale(); c._card = b.id;
            c._cb = (function (bb, s) {
                return function () {
                    ov._info = ALMenus.bossInfo(self, bb, { stage: g, rgb: ALData.RGB[ALData.COLORS[s]], z: 30,
                        onClose: function () { ov._info = null; } });
                };
            })(b, order[i]);
            var bx0 = W / 2 + (i - 1) * gx;
            ov.add(c, bx0, ky, lead ? 3 : 2);
            if (lead) {
                var kb = ALArt.label('ISLAND BOSS', 14, { color: [255, 90, 60] });
                kb.setPosition(bx0, ky + 76);
                ov.addChild(kb, 3);
            }
            var sk = ALArt.label(b.skill.name, 16, { color: [255, 170, 90] });
            sk.setPosition(bx0, top - 248);
            sk.fitWidth(gx - 12);
            ov.addChild(sk, 2);
            var dl = ALUi.wrap(ALArt.sentence(b.skill.desc + '.'), ALMap.POP_WRAP);
            for (var q0 = 0; q0 < dl.length && q0 < 4; q0++) {
                var dlb = ALArt.label(dl[q0], 13, { color: [235, 235, 245], lite: true, body: true });
                dlb.setPosition(bx0, top - 268 - q0 * 16);
                dlb.fitWidth(gx - 12);
                ov.addChild(dlb, 2);
            }
        }
        // sao tốt nhất của màn (chỉ hình, không chữ)
        var best = ALSave.starsOf(g), sy = top - 338;
        for (var j = 0; j < 3; j++) {
            var st = ALArt.sprite('star');
            ALArt.fit(st, j === 1 ? 34 : 28, j === 1 ? 34 : 28);
            st.setPosition(W / 2 + (j - 1) * 38, sy + (j === 1 ? 4 : 0));
            if (j >= best) st.setColor(cc.color(70, 66, 80));
            ov.addChild(st, 2);
        }
        // thưởng: nhãn + xu + mảnh, căn giữa theo bề ngang thật của cả hàng
        var rw = ALData.reward(g, true, 0, !ALSave.cleared(g)), ry = sy - 38;
        var parts = [ALArt.label(ALSave.cleared(g) ? 'REPLAY' : 'FIRST CLEAR', 15, { ax: 0, color: [190, 205, 230] }),
            this._icon('rw_coin', 24), ALArt.label('+' + ALMenus.fmt(rw.coins), 19, { ax: 0, color: [255, 230, 140] }),
            this._icon('rw_shard', 24), ALArt.label('+' + rw.shards, 19, { ax: 0, color: [220, 180, 255] })];
        var gaps = [10, 4, 18, 4, 0], wsum = 0, q;
        for (q = 0; q < parts.length; q++) wsum += this._w(parts[q]) + gaps[q];
        var x = W / 2 - wsum / 2;
        for (q = 0; q < parts.length; q++) {
            var pw2 = this._w(parts[q]);
            parts[q].setPosition(parts[q]._ic ? x + pw2 / 2 : x, ry);
            ov.addChild(parts[q], 2);
            x += pw2 + gaps[q];
        }
        ov.add(ALUi.button('PLAY', 210, 56, function () { close(); self.ctl.startMatch(g); }, { size: 26 }), W / 2, cy - ph / 2 + 44);
        var bx = ALUi.spriteButton('btn_back', close);
        bx.setScale(0.6); bx._sw = 0.6; bx._back = true;
        ov.add(bx, 44 + this._safeX, H - 36);
    },

    /** Biểu tượng vuông size (đánh dấu _ic: neo giữa khi xếp hàng). */
    _icon: function (name, size) {
        var sp = ALArt.sprite(name);
        ALArt.fit(sp, size, size);
        sp._ic = true;
        return sp;
    },

    /** Bề ngang hiển thị của nhãn / hình (đã nhân scale). */
    _w: function (n) { return n.textWidth ? n.textWidth() : n.getContentSize().width * n.getScale(); },

    // ------------------------------------------------------------------ rương sao
    _chests: function (i) {
        if (this._pop) return;
        var self = this, W = this.W, H = this.H, have = ALSave.islandStars(i);
        var ov = new ALUi.Overlay(W, H, 200);
        this._pop = ov;
        this.addChild(ov, 20);
        var close = function () { self._pop = null; ov.close(); };
        ov._onBack = close;
        var t = ALArt.label(ALData.ISLANDS[i].name + ' STAR CHESTS', 28, { color: [255, 214, 70] });
        t.setPosition(W / 2, H - 50);
        t.fitWidth(W - 160);
        ov.addChild(t, 2);
        var hv = ALArt.label('STARS ' + have + '/' + ALData.PER * 3, 20, { color: [255, 230, 140] });
        hv.setPosition(W / 2, H - 90);
        ov.addChild(hv, 2);
        for (var t2 = 0; t2 < ALData.STAR_CHESTS.length; t2++) {
            var need = ALData.STAR_CHESTS[t2][0], rw = ALData.STAR_CHESTS[t2][1], y = H * 0.62 - t2 * 76;
            var ic = ALArt.sprite('rw_chest');
            ALArt.fit(ic, 46, 46);
            ic.setPosition(W / 2 - 250, y);
            ov.addChild(ic, 2);
            var st = ALArt.sprite('star');
            ALArt.fit(st, 20, 20);
            st.setPosition(W / 2 - 196, y);
            ov.addChild(st, 2);
            var nl = ALArt.label(String(need), 20, { ax: 0, color: [255, 230, 140] });
            nl.setPosition(W / 2 - 182, y);
            ov.addChild(nl, 2);
            var parts = [];
            if (rw.coins) parts.push(rw.coins + ' COINS');
            if (rw.shards) parts.push(rw.shards + ' SHARDS');
            var rl = ALArt.label(parts.join(' + '), 18, { ax: 0, color: [230, 240, 255], lite: true, body: true });
            rl.setPosition(W / 2 - 140, y);
            rl.fitWidth(220);
            ov.addChild(rl, 2);
            var state = ALSave.chestState(i, t2);
            var bt = ALUi.button(state === 'done' ? 'CLAIMED' : state === 'ready' ? 'CLAIM' : have + '/' + need, 150, 48,
                (function (tier) {
                    return function () {
                        var got = ALSave.claimChest(i, tier);
                        if (!got) return;
                        ALSound.sfx('coin');
                        close();
                        self.ctl.toMap();
                    };
                })(t2), { art: state === 'ready' ? 'green' : 'plate', size: 18 });
            if (state !== 'ready') bt.setEnabled(false);
            ov.add(bt, W / 2 + 200, y);
        }
        var x = ALUi.spriteButton('btn_back', close);
        x.setScale(0.6); x._sw = 0.6; x._back = true;
        ov.add(x, 44 + this._safeX, H - 36);
    },

    onBack: function () {
        if (this._pop) { this._pop._onBack(); return; }
        this.ctl.toTitle();
    }
});

ALMap.BG = 'map_bg.jpg';
// thanh trên (đơn vị màn, tính từ mép phải): tâm hàng xu / nút DICE / nút LAIR + bề ngang hai nút. TOP_SAFE = iOS ngang có
// khe tai thỏ (ALUi.safeSide): cả cụm dời vào SX nên gom sát + nút hẹp lại, không thì LAIR đè thẻ trùm ô màn 5-5 (x ~ W/2 + 36)
ALMap.TOP = { coin: 130, dice: 238, diceW: 124, lair: 372, lairW: 132 };
ALMap.TOP_SAFE = { coin: 118, dice: 199, diceW: 112, lair: 319, lairW: 116 };
// iOS ngang: px mép trái / phải map_bg.jpg chỉ có trời / mây (đảo bắt đầu từ x ~116 / tận x ~1460) — lật xen kẽ ra hai bên
ALMap.EDGE = [96, 64];
// bảng màn: khoảng cách tâm 3 cột thẻ boss (cũng là bề ngang cột chữ chiêu) + số ký tự mỗi dòng giải thích chiêu
ALMap.POP_COL = 180;
ALMap.POP_WRAP = 24;
// Toạ độ trên map_bg.jpg (pixel 1536 x 1024): NODES[màn - 1] = tâm MẶT TRÊN đế tròn của ô màn (đo 30/10 theo vùng đá sáng
// 60 x 41: anh muốn chữ 1-1 nằm giữa đế; tâm khung cũ lệch xuống 2-16 px), ISLES[đảo] = chỗ tên đảo (mép trước mặt đảo).
// Ảnh gen trên khung dựng sẵn (scratch-mh/ludo-art/gen/codex3/mapguide.py): hình rắn 1 Đồng Cỏ dưới trái -> 2 Sa Mạc dưới
// phải -> 3 Băng Giá giữa phải -> 4 Núi Lửa giữa trái -> 5 Rừng Đêm trên cùng.
ALMap.NODES = [
    [211, 821], [315, 798], [424, 786], [532, 794], [641, 778],
    [899, 801], [1005, 794], [1112, 792], [1221, 799], [1330, 772],
    [1322, 499], [1220, 483], [1112, 474], [1006, 477], [891, 453],
    [653, 481], [549, 470], [442, 470], [335, 476], [223, 444],
    [391, 236], [497, 220], [604, 214], [712, 220], [842, 200]
];
ALMap.ISLES = [[405, 895], [1110, 890], [1110, 575], [440, 575], [600, 315]];

/** { nodes: 25 x [x, y], isles: 5 x [x, y] } — đo trên ảnh, hoặc dự phòng khi chưa có ảnh: 5 đảo so le trái -> phải. */
ALMap.layout = function (art) {
    if (art && ALMap.NODES && ALMap.ISLES) return { nodes: ALMap.NODES, isles: ALMap.ISLES };
    var nodes = [], isles = [];
    for (var i = 0; i < ALData.ISLANDS.length; i++) {
        var cx = 240 + i * 264, cy = i % 2 ? 640 : 420;
        isles.push([cx, cy - 150]);
        for (var j = 0; j < ALData.PER; j++) {
            var a = Math.PI * (1.05 - j * 0.275);
            nodes.push([Math.round(cx + Math.cos(a) * 100), Math.round(cy + 40 - Math.sin(a) * 90)]);
        }
    }
    return { nodes: nodes, isles: isles };
};
