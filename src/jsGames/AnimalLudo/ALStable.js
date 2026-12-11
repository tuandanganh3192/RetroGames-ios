// FILE: src/jsGames/AnimalLudo/ALStable.js
/**
 * ALStable — màn ANIMAL STABLE theo mockup upgrade_b: trái 6 thẻ thú (+ PANDA / WOLF "sắp có" vẽ sẵn trên nền), giữa thú
 * đang xem đứng trên bục (sao = cấp), phải chỉ số SPEED / LUCK / POWER, nội tại + chiêu LV3, mảnh, nút UPGRADE / UNLOCK.
 * Chạm thẻ thú đã mở = chọn dùng thú đó trong trận. Xu: mua 10 mảnh thú đang xem (SHARD_PRICE). Nút DICE (dưới băng
 * tên) mở bảng nâng cấp xúc xắc (ALMenus.dicePanel). Lên LV3 = toast SKILL UNLOCKED + biểu tượng chiêu nảy.
 * Toạ độ con = pixel mockup 1536 x 1024 (y lật), cả node co theo chiều cao màn, hai mép nối gương như bàn.
 */
var ALStable = cc.Layer.extend({
    SHARD_PRICE: 1000,          // trước 50 kim cương (anh 30/10 bỏ kim cương, quy 1 = 20 xu)
    CARD_X: [46, 263],
    CARD_Y: [132, 340, 542],

    ctor: function (ctl) {
        this._super();
        this.ctl = ctl;
        var W = cc.winSize.width, H = cc.winSize.height;
        var root = ALMenus.backdrop(this, 'stable_bg.jpg', 0, true);
        var fit = Math.min(1, W / 750);
        if (fit < 1) {
            var k = H / 1024 * fit;
            root.setScale(k);
            root.setPosition(W / 2 - 768 * k, (H - 1024 * k) / 2);
        }
        this.root = root;
        this.p = ALSave.get();
        this.view = this.p.animal;
        var ov = this.ov = new ALUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        this._build();
        this._refresh();
    },

    P: function (x, y) { return cc.p(x, 1024 - y); },

    _add: function (node, x, y, z) {
        node.setPosition(this.P(x, y));
        this.root.addChild(node, z || 2);
        return node;
    },

    _btn: function (node, x, y) {
        // nút nằm trong root (đã co): đổi sang toạ độ thế giới để Overlay thử chạm
        node.setPosition(this.P(x, y));
        this.root.addChild(node, 4);
        node._sw = this.root.getScale();
        node._s0 = node.getScale();
        this.ov._btns.push(node);
        return node;
    },

    _build: function () {
        var self = this, ctl = this.ctl, i;
        var back = ALUi.spriteButton('btn_back', function () { ctl.toTitle(); }, 20);
        back._back = true;
        this._btn(back, 67, 51);
        this.coins = this._add(ALArt.label('', 26, { color: [255, 245, 220] }), 1268, 52, 3);
        // tên màn trên biển đầu màn (chữ in sẵn ANIMAL STABLE đã xoá khỏi stable_bg.jpg — anh 31/10 "thay animal bằng beast, tôi ko
        // thích dùng từ stable, tìm từ khác")
        var ttl = this._add(ALArt.label('BEAST LAIR', 42, { color: [255, 206, 64], stroke: [62, 30, 8] }), 768, 57, 3);
        ttl.fitWidth(360);
        // thẻ thú
        this.cards = {};
        var order = ALData.ORDER;
        for (i = 0; i < order.length; i++) {
            var a = order[i], x = this.CARD_X[i % 2], y = this.CARD_Y[Math.floor(i / 2)];
            var c = { a: a, x: x, y: y };
            c.sp = this._add(ALArt.sprite('pc_tiger_1_red'), x + 99, y + 98, 2);
            c.name = this._add(ALArt.label(ALData.ANIMALS[a].name, 22, { color: [255, 255, 255] }), x + 100, y + 25, 3);
            var rar = ALData.RARITY[ALData.ANIMALS[a].rarity];
            c.rar = this._add(ALArt.label(rar.name, 15, { color: rar.rgb, ax: 0 }), x + 22, y + 167, 3);
            c.rar.fitWidth(112);
            c.lv = this._add(ALArt.label('', 16, { color: [255, 255, 255] }), x + 165, y + 166, 3);
            c.lock = this._add(ALArt.sprite('rw_lock'), x + 99, y + 86, 3);
            ALArt.fit(c.lock, 40, 46);
            c.prog = this._add(ALArt.label('', 17, { color: [255, 220, 150] }), x + 99, y + 128, 3);
            var hit = new cc.Node();
            hit._w = 190; hit._h = 186;
            hit._cb = (function (an) { return function () { self._pick(an); }; })(a);
            this._btn(hit, x + 99, y + 94);
            this.cards[a] = c;
        }
        // thẻ PANDA / WOLF trên nền: phủ tối + SOON
        for (i = 0; i < 2; i++) {
            var dim = ALArt.block([10, 8, 20], 186, 182, 150);
            dim.setPosition(this.CARD_X[i] + 6, 1024 - 740 - 186);
            this.root.addChild(dim, 2);
            this._add(ALArt.label('SOON', 26, { color: [255, 214, 70] }), this.CARD_X[i] + 99, 830, 3);
        }
        this.sel = this._add(ALArt.sprite('sel_arrow'), 0, 0, 4);
        this.sel.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.35, 0, 6), cc.moveBy(0.35, 0, -6))));
        // giữa: thú trên bục, sao, tên
        this.hero = this._add(ALArt.sprite('pc_tiger_1_red'), 768, 690, 3);
        this.hero.setAnchorPoint(0.5, 0.08);
        this.stars = [];
        var sx = [699, 769, 837], sy = [184, 177, 184];
        for (i = 0; i < 3; i++) this.stars.push(this._add(ALArt.sprite('star'), sx[i], sy[i], 3));
        this.heroName = this._add(ALArt.label('', 36, { color: [255, 236, 190] }), 768, 846, 3);
        this.heroLv = this._add(ALArt.label('', 24, { color: [60, 30, 10], stroke: [255, 230, 150], sw: 0.04 }), 768, 900, 3);
        this.inUse = this._add(ALArt.label('IN USE', 18, { color: [140, 255, 140] }), 768, 790, 4);
        // phải: chỉ số
        this.bars = [];
        var by = [228, 300, 373], bn = ['bar_y', 'bar_g', 'bar_r'];
        for (i = 0; i < 3; i++) {
            var tr = this._add(ALArt.sprite(bn[i]), 1174, by[i], 2);
            tr.setAnchorPoint(0, 0.5);
            tr.setColor(cc.color(40, 34, 50));
            tr.setScaleX(266 / tr.getContentSize().width);
            var fl = this._add(ALArt.sprite(bn[i]), 1174, by[i], 3);
            fl.setAnchorPoint(0, 0.5);
            var val = this._add(ALArt.label('', 24, { color: [255, 255, 255] }), 1468, by[i] - 14, 3);
            this.bars.push({ fill: fl, val: val, w0: fl.getContentSize().width });
        }
        // kỹ năng
        this.pIcon = this._add(ALArt.sprite('ic_tiger'), 1140, 509, 3);
        this._add(ALArt.label('PASSIVE', 15, { color: [255, 170, 60], ax: 0, lite: true }), 1200, 481, 3);
        this.pName = this._add(ALArt.label('', 22, { color: [255, 255, 255], ax: 0 }), 1200, 509, 3);
        this.pDesc = this._add(ALArt.label('', 14, { color: [150, 190, 230], ax: 0, lite: true, body: true }), 1200, 539, 3);
        this.lvBonus = this._add(ALArt.label('', 13, { color: [255, 214, 90], ax: 0, lite: true, body: true }), 1200, 562, 3);
        this.aIcon = this._add(ALArt.sprite('ic_pounce'), 1140, 622, 3);
        this._add(ALArt.label('ACTIVE', 15, { color: [90, 170, 255], ax: 0, lite: true }), 1200, 592, 3);
        this.aName = this._add(ALArt.label('', 22, { color: [255, 255, 255], ax: 0 }), 1200, 621, 3);
        this.aDesc = this._add(ALArt.label('', 14, { color: [150, 190, 230], ax: 0, lite: true, body: true }), 1200, 651, 3);
        this.aLock = this._add(ALArt.sprite('rw_lock'), 1215, 682, 3);
        ALArt.fit(this.aLock, 22, 26);
        this.aLockT = this._add(ALArt.label('', 16, { color: [255, 200, 80], ax: 0 }), 1236, 682, 3);
        // mảnh
        var st = this._add(ALArt.sprite('bar_p'), 1166, 783, 2);
        st.setAnchorPoint(0, 0.5);
        st.setColor(cc.color(40, 34, 50));
        st.setScaleX(226 / st.getContentSize().width);
        this.shard = this._add(ALArt.sprite('bar_p'), 1166, 783, 3);
        this.shard.setAnchorPoint(0, 0.5);
        this.shardW = this.shard.getContentSize().width;
        this.shardT = this._add(ALArt.label('', 20, { color: [220, 230, 255] }), 1438, 783, 3);
        // nút
        this.up = ALUi.button('UPGRADE', 370, 116, function () { self._upgrade(); }, { icon: true, size: 40 });
        this._btn(this.up, 1290, 887);
        this.upCoin = ALArt.sprite('rw_coin');
        ALArt.fit(this.upCoin, 30, 30);
        this.upCoin.setPosition(-48, -28);
        this.up.addChild(this.upCoin, 3);
        this.upPrice = ALArt.label('', 28, { ax: 0, color: [255, 236, 150] });
        this.upPrice.setPosition(-26, -28);
        this.up.addChild(this.upPrice, 3);
        this.buy = ALUi.button('+10 SHARDS   ' + ALMenus.fmt(this.SHARD_PRICE) + ' COINS', 300, 50, function () { self._buy(); }, { art: 'plate', size: 18 });
        this._btn(this.buy, 768, 975);
        // xúc xắc: nút tối dưới băng tên, viên xúc xắc cấp đang dùng
        this.diceBtn = ALUi.button('DICE', 200, 60, function () { self._dice(); }, { art: 'plate', size: 24 });
        this._btn(this.diceBtn, 580, 148);
        this.diceIc = ALArt.diceSprite(ALSave.get().dice, 42, 42);
        this.diceIc.setPosition(-56, 0);
        this.diceBtn.addChild(this.diceIc, 3);
        this.diceBtn._label.setPositionX(16);
    },

    _dice: function () {
        if (this._pop) return;
        var self = this;
        this._pop = ALMenus.dicePanel(cc.winSize.width, cc.winSize.height, function () {
            self._pop = null;
            self._refresh();
        });
        this.addChild(this._pop, 20);
    },

    _pick: function (a) {
        this.view = a;
        if (this.p.lv[a] > 0 && this.p.animal !== a) {
            this.p.animal = a;
            ALSave.flush();
            ALSound.sfx('upgrade');
        }
        this._refresh();
    },

    _upgrade: function () {
        var a = this.view;
        if (!ALSave.levelUp(a)) {
            ALUi.toast(this.root, 'NOT ENOUGH', 1290, 760, 30, [255, 150, 130]);
            ALSound.sfx('nomove');
            return;
        }
        ALSound.sfx('upgrade');
        ALUi.toast(this.root, this.p.lv[a] === 1 ? 'UNLOCKED!' : 'LEVEL UP!  LV' + this.p.lv[a], 768, 560, 40, [255, 214, 70]);
        this.hero.runAction(cc.sequence(cc.scaleTo(0.12, this.hero.getScale() * 1.2), cc.scaleTo(0.2, this.hero.getScale())));
        this._refresh();
        if (this.p.lv[a] === 3) {
            // LV3 mở chiêu: toast thứ hai + biểu tượng chiêu nảy (lần đầu vào trận còn có bong bóng NEW SKILL ở ALPlay)
            var self = this, ic = this.aIcon, k = ic.getScale();
            this.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
                ALUi.toast(self.root, 'SKILL UNLOCKED: ' + ALData.ANIMALS[a].active.name + '!', 768, 470, 36, [120, 210, 255]);
                ALSound.sfx('skill');
                ic.runAction(cc.sequence(cc.scaleTo(0.15, k * 1.5), cc.scaleTo(0.2, k), cc.scaleTo(0.15, k * 1.3), cc.scaleTo(0.2, k)));
            })));
        }
    },

    _buy: function () {
        var p = this.p;
        if (p.coins < this.SHARD_PRICE || p.lv[this.view] >= 3) {
            ALUi.toast(this.root, p.lv[this.view] >= 3 ? 'MAX LEVEL' : 'NOT ENOUGH COINS', 768, 560, 30, [255, 150, 130]);
            ALSound.sfx('nomove');
            return;
        }
        p.coins -= this.SHARD_PRICE;
        p.shards[this.view] += 10;
        ALSave.flush();
        ALSound.sfx('coin');
        this._refresh();
    },

    _refresh: function () {
        var p = this.p, a, i;
        this.coins.setString(ALMenus.fmt(p.coins));
        var dr = ALSave.canDice();
        ALArt.setDice(this.diceIc, p.dice, 42, 42);
        this.diceBtn._label.setTextColor(dr ? [255, 230, 120] : [255, 255, 255]);
        if (dr && !this._dicePulse) { this._dicePulse = true; ALMenus.pulse(this.diceBtn, 1.08); }
        else if (!dr && this._dicePulse) { this._dicePulse = false; this.diceBtn.stopAllActions(); this.diceBtn.setScale(this.diceBtn._s0); }
        for (a in this.cards) {
            if (!this.cards.hasOwnProperty(a)) continue;
            var c = this.cards[a], lv = p.lv[a], f = ALArt.frame(ALArt.pieceName(a, Math.max(1, lv), 'red'));
            if (f) c.sp.setSpriteFrame(f);
            ALArt.fit(c.sp, 168, 118);
            c.sp.setColor(lv > 0 ? cc.color(255, 255, 255) : cc.color(40, 40, 55));
            c.lock.setVisible(lv <= 0);
            c.lv.setString(lv > 0 ? 'LV' + lv : '-');
            var need = ALData.RARITY[ALData.ANIMALS[a].rarity].unlock;
            c.prog.setString(lv > 0 ? '' : p.shards[a] + '/' + need);
            if (a === this.view) this.sel.setPosition(this.P(c.x + 99, c.y - 8));
        }
        a = this.view;
        var A = ALData.ANIMALS[a], L = p.lv[a], vl = Math.max(1, L);
        var hf = ALArt.frame(ALArt.pieceName(a, vl, 'red'));
        if (hf) this.hero.setSpriteFrame(hf);
        ALArt.fit(this.hero, 420, 380, 2.0);
        this.hero.setColor(L > 0 ? cc.color(255, 255, 255) : cc.color(30, 30, 45));
        this.hero.stopActionByTag(3);
        var k = this.hero.getScale(), br = cc.repeatForever(cc.sequence(cc.scaleTo(1.0, k, k * 1.035).easing(cc.easeSineInOut()),
            cc.scaleTo(1.0, k, k).easing(cc.easeSineInOut())));
        br.setTag(3);
        this.hero.runAction(br);
        for (i = 0; i < 3; i++) this.stars[i].setColor(i < L ? cc.color(255, 255, 255) : cc.color(60, 55, 70));
        this.heroName.setString(A.name);
        this.heroLv.setString(L > 0 ? 'LV' + L : 'LOCKED');
        this.heroLv.fitWidth(60);
        this.inUse.setVisible(p.animal === a && L > 0);
        var stv = A.stats[vl - 1];
        for (i = 0; i < 3; i++) {
            this.bars[i].fill.setScaleX(266 * stv[i] / 100 / this.bars[i].w0);
            this.bars[i].val.setString(String(stv[i]));
        }
        var pi = ALArt.frame(A.passive.icon) || ALArt.frame('ic_' + a);
        if (pi) this.pIcon.setSpriteFrame(pi);
        ALArt.fit(this.pIcon, 80, 80);
        this.pName.setString(A.passive.name);
        this.pDesc.setString(A.passive.desc[L >= 2 ? 1 : 0]);
        this.pDesc.fitWidth(280);
        // thưởng LV2 (ALData.LV2_SHIELD): mọi thú, hiện rõ để lên LV2 không phải "mua không khí"
        this.lvBonus.setString(L >= 2 ? 'LV2 BONUS: +1 SHIELD CARD EVERY MATCH' : 'AT LV2: +1 SHIELD CARD EVERY MATCH');
        this.lvBonus.setTextColor(L >= 2 ? [255, 214, 90] : [130, 130, 150]);
        this.lvBonus.fitWidth(280);
        var ai = ALArt.frame(A.active.icon);
        if (ai) this.aIcon.setSpriteFrame(ai);
        ALArt.fit(this.aIcon, 82, 82);
        this.aIcon.setColor(L >= 3 ? cc.color(255, 255, 255) : cc.color(110, 110, 120));
        this.aName.setString(A.active.name);
        this.aDesc.setString(A.active.desc);
        this.aDesc.fitWidth(280);
        this.aLock.setVisible(L < 3);
        this.aLockT.setString(L < 3 ? 'UNLOCK AT LV3' : 'COOLDOWN ' + A.active.cd + ' TURNS');
        this.aLockT.setPositionX(L < 3 ? 1236 : 1200);
        // mảnh + nút
        var cost = ALSave.nextCost(a), need2 = cost.shards || 1;
        this.shard.setScaleX(226 * Math.min(1, p.shards[a] / need2) / this.shardW);
        this.shard.setVisible(cost.kind !== 'max');
        this.shardT.setString(cost.kind === 'max' ? 'MAX' : p.shards[a] + '/' + cost.shards);
        if (cost.kind === 'max') {
            this.up.setText('MAX LEVEL');
            this.upCoin.setVisible(false);
            this.upPrice.setString('');
            this.up.setEnabled(false);
        } else {
            this.up.setText(cost.kind === 'unlock' ? 'UNLOCK' : 'UPGRADE');
            // giá: icon xu, hoặc icon mảnh khi mở khoá bằng mảnh (anh 31/10 "chỗ unlock cần thêm icon shards để dễ hiểu hơn");
            // icon + chữ căn giữa nút theo bề ngang thật của chữ
            var coin = cost.coins > 0, pf = ALArt.frame(coin ? 'rw_coin' : 'rw_shard');
            if (pf) { this.upCoin.setSpriteFrame(pf); ALArt.fit(this.upCoin, 30, 30); }
            this.upCoin.setVisible(!!pf);
            this.upPrice.setString(coin ? ALMenus.fmt(cost.coins) : cost.shards + ' SHARDS');
            var pw = this.upPrice.textWidth ? this.upPrice.textWidth() : this.upPrice.getContentSize().width * this.upPrice.getScale();
            var px = -(30 + 8 + pw) / 2;
            this.upCoin.setPositionX(px + 15);
            this.upPrice.setPositionX(px + 38);
            this.up.setEnabled(ALSave.canAfford(a));
        }
        this.buy.setVisible(L < 3);
    },

    onBack: function () {
        if (this._pop) { this._pop._onBack(); return; }
        this.ctl.toTitle();
    }
});
