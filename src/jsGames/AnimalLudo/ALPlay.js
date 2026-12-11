// FILE: src/jsGames/AnimalLudo/ALPlay.js
/**
 * ALPlay — một ván: ALGame (luật) + ALBoard (bàn) + ALHud, điều phối bằng hàng đợi sự kiện.
 * Mỗi lệnh lên ALGame (gieo, đi, chiêu, thẻ) đẩy sự kiện vào hàng; update() diễn lần lượt, mỗi sự kiện chờ đúng thời lượng
 * hoạt cảnh của nó; hàng trống mới tính bước kế: boss tự ra chiêu -> gieo -> ALAI chọn nước; người chơi chờ chạm.
 * Bàn + HUD chung một node `stage` co theo màn: chiều cao 1024 px ảnh = 500 đơn vị, máy hẹp hơn 3:2 thì co thêm.
 * HUD đặt đúng chỗ như mockup (sát mép đảo), máy 20:9 thì hai bên là trời nối gương.
 * Màn 1..25 (ALData.ISLANDS): nền + bộ boss theo đảo; màn thứ 5 mỗi đảo là màn boss.
 * o = { stage, animal, lv, onEnd(res), onQuit(), onRestart() }.
 */
var ALPlay = cc.Layer.extend({
    ctor: function (o) {
        this._super();
        this.o = o;
        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        var g = this.g = new ALGame({ stage: o.stage, animal: o.animal, lv: o.lv, streak: o.streak || 0, dice: o.dice || 1 });
        var sky = new cc.LayerColor(cc.color(70, 90, 170), W, H);
        this.addChild(sky, 0);
        var fit = Math.min(1, W / 750), k = H / 1024 * fit;
        var st = this.stage = new cc.Node();
        st.setScale(k);
        st.setPosition(W / 2 - 768 * k, (H - 1024 * k) / 2);
        this.addChild(st, 1);
        var isl = ALData.ISLANDS[ALData.island(o.stage)], boss = ALData.isBossStage(o.stage);
        var bo = { animal: o.animal, lv: o.lv, bossLv: ALData.bossLv(o.stage), bg: isl.bg, isle: isl.id, dice: o.dice || 1 };
        ALArt.loadIsle(isl.id);              // khung nhảy boss đảo này (trước khi dựng quân)
        this.board = new ALBoard(g, bo);
        this.board._noticeK = ALPlay.NOTICE_K;
        // camera (anh 30/10: "khi thú của mình di chuyển, camera zoom to nhẹ focus vào thú"): node bọc bàn, phóng / dời riêng
        // node này nên không đụng zoom gốc + rung (shake) của bàn; toStage / convertToNodeSpace đều tính qua nó
        this.cam = new cc.Node();
        st.addChild(this.cam, 0);
        this.cam.addChild(this.board, 0);
        this.board._cam = this.cam;
        // đảo bàn chơi to hơn (anh 30/10: người chơi nhìn vào đó nhiều nhất): phóng riêng node bàn quanh tâm đảo, tới
        // ZOOM (trần bởi băng lượt trên cùng); hai bảng HUD giữ cỡ, lùi ra ôm sát mép đảo, không vượt mép màn. Máy hẹp
        // (3:2 trở xuống) không đủ chỗ thì giữ 1 như mockup.
        // nửa bề ngang đảo + trần phóng theo bàn của đảo (B36 vẽ sẵn ô to kín chiều cao: không phóng)
        var ih = ALData.ISLE_HALF || ALPlay.ISLE_HALF;
        // hai bảng HUD sát mép màn (anh 30/10 lần 3: "2 cột thông tin sát 2 mép trái phải hơn"); bàn co cho vừa khe giữa hai bảng
        // (bàn 56 cũ không co dưới 1 như mockup)
        // iOS ngang (anh 08/12 "tai thỏ che mất khu của mình, phải đẩy lùi sang"): bảng HUD + bàn tính trong phần giữa trừ khe tai
        // thỏ / góc bo SX mỗi bên (halfIn); nền bàn + gương vẫn phủ cả màn (half). Android SX = 0: halfIn = half, y như cũ
        var SX = this._safeX = ALUi.safeSide();
        var half = W / (2 * k), halfIn = (W - 2 * SX) / (2 * k);
        var z = Math.min(ALData.ZOOM || ALPlay.ZOOM, (halfIn - ALPlay.PANEL - ALPlay.EDGE - 12) / ih);
        if (!ALData.ZOOM) z = Math.max(1, z);
        this.board.zoom(z);
        // khung phủ cho camera: vùng stage đang thấy + vùng bàn phủ (ảnh + hai dải gương 480 px, sau zoom gốc)
        var vy = (H / k - 1024) / 2, B0 = this.board;
        this._view = [768 - half, 768 + half, -vy, 1024 + vy, B0._ox - 480 * z, B0._ox + 2016 * z, B0._oy, B0._oy + 1024 * z];
        var lx = Math.min(0, Math.round(768 - halfIn + ALPlay.EDGE));
        this.hud = new ALHud(this, g, this.board, bo, -lx);
        st.addChild(this.hud, 1);
        this.hud.left.setPosition(lx, 1024);
        this.hud.right.setPosition(1536 - lx, 1024 - 30);
        var sl = ALArt.label((boss ? 'BOSS ' : 'STAGE ') + ALData.stageName(o.stage), 22,
            { color: boss ? [255, 150, 120] : [255, 240, 210] });
        sl.setPosition(this.board.P(380 + lx, 42));
        this.hud.addChild(sl, 3001);
        this._q = [];
        this._wait = 0.5;
        this._mode = '';
        this._over = false;
        var self = this;
        this._tl = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) { return self._touch(t.getLocation()); }
        });
        cc.eventManager.addListener(this._tl, this);
        this._enqueue();
        this.scheduleUpdate();
        // nhạc nền theo đảo (anh 31/10 "nhạc nền cho từng map sao cho thật phù hợp")
        ALSound.music('isle_' + isl.id);
        // boss thường chưa gặp (từ màn 1-2, lúc boss bắt đầu ra chiêu): bảng NEW RIVALS trước ván
        var met = ALSave.get().met, fresh = [];
        for (var i = 1; i < 4 && o.stage > 1; i++) {
            if (!g.seats[i].boss.king && !met[g.seats[i].boss.id]) fresh.push({ b: g.seats[i].boss, s: i });
        }
        this._told = {};
        var after = function () { self._afterIntro(); };
        this._wait = 0.6;
        if (o.stage <= 1 && !ALSave.get().help) {
            ALSave.get().help = true;
            ALSave.flush();
            this.runAction(cc.sequence(cc.delayTime(0.2), cc.callFunc(function () { self.showHelp(after); })));
        } else if (boss) {
            this._wait = 2.6;
            this.runAction(cc.sequence(cc.delayTime(0.1), cc.callFunc(function () { self._kingIntro(after); })));
        } else if (fresh.length) {
            this.runAction(cc.sequence(cc.delayTime(0.15), cc.callFunc(function () { self._rivals(fresh, after); })));
        } else {
            this.runAction(cc.sequence(cc.delayTime(0.15), cc.callFunc(after)));
        }
    },

    /**
     * Sau phần giới thiệu đầu ván: LUCKY CHARM (thua liên tiếp, ALData.assist — nói rõ để người chơi thấy mình được giúp),
     * mẹo chiêu LV3 lần đầu dùng thú đó.
     */
    _afterIntro: function () {
        var self = this, o = this.o, g = this.g, B = this.board, msgs = [], st = o.streak || 0;
        if (st >= 4) msgs.push(['LUCKY CHARM: FULL CARDS, BOSSES TIRED', [255, 230, 120]]);
        else if (st >= 2) msgs.push(['LUCKY CHARM: +1 SHIELD  +1 DASH', [255, 230, 120]]);
        for (var i = 0; i < msgs.length; i++) {
            this.runAction(cc.sequence(cc.delayTime(i * 1.0), cc.callFunc(function (n, m) {
                ALUi.notice(B, m[0], 768, 560, 30, m[1], ALPlay.TOAST_Z);
                ALSound.sfx('coin');
            }, this, msgs[i])));
        }
        this._wait = Math.max(this._wait, msgs.length * 0.95);
        var p = ALSave.get(), sk = g.skillInfo();
        if (sk && !p.tips['sk_' + o.animal]) {
            p.tips['sk_' + o.animal] = 1;
            ALSave.flush();
            var ic = this.hud.skillIcon, w = ic.getParent().convertToWorldSpace(ic.getPosition());
            this.runAction(cc.sequence(cc.delayTime(msgs.length * 1.0), cc.callFunc(function () {
                self._closeInfo();
                self._info = ALUi.bubble(self, 'NEW SKILL: ' + sk.name, 'TAP THIS ICON BEFORE YOU ROLL. ' + sk.desc,
                    w.x + 190, Math.min(self.H - 60, w.y), [255, 214, 70], 45, 4.5);
            })));
        }
    },

    onExit: function () {
        if (this._tl) cc.eventManager.removeListener(this._tl);
        this._tl = null;
        this._super();
    },

    /**
     * Camera phóng ALPlay.CAM quanh quãng quân người chơi sắp đi (giữa ô đứng - ô tới), kéo quãng đó về giữa màn
     * ALPlay.CAM_PULL nhưng không để lộ mép bàn: dời bị kẹp trong khung _view, không đủ chỗ thì chỉ phóng tại chỗ.
     * Nhả về 1 khi gieo lượt mới / đổi lượt / hết ván (_unfocus).
     */
    _focus: function (s, k, path) {
        if (!path || !path.length) return;
        var B = this.board, n = B.pieces[s][k], a = n.getPosition(), c = B.spot(s, k, path[path.length - 1]);
        var p = B.toStage((a.x + c[0]) / 2, (ALData.H - a.y + c[1]) / 2, true), f = ALPlay.CAM, v = this._view;
        var cx = (v[0] + v[1]) / 2, cy = (v[2] + v[3]) / 2, u = ALPlay.CAM_PULL;
        var x = this._camAxis(p.x + (cx - p.x) * u - f * p.x, p.x * (1 - f), v[1] - f * v[5], v[0] - f * v[4]);
        var y = this._camAxis(p.y + (cy - p.y) * u - f * p.y, p.y * (1 - f), v[3] - f * v[7], v[2] - f * v[6]);
        this._camTo(f, x, y, 0.45);
    },

    _camAxis: function (want, still, lo, hi) {
        if (lo > hi) return still;
        return Math.max(lo, Math.min(hi, want));
    },

    _unfocus: function () {
        if (this._cammed) this._camTo(1, 0, 0, 0.4);
    },

    _camTo: function (f, x, y, t) {
        var c = this.cam;
        this._cammed = f !== 1;
        c.stopActionByTag(ALPlay.CAM_TAG);
        var a = cc.spawn(cc.scaleTo(t, f), cc.moveTo(t, x, y)).easing(cc.easeSineInOut());
        a.setTag(ALPlay.CAM_TAG);
        c.runAction(a);
    },

    _enqueue: function () {
        var es = this.g.drain();
        for (var i = 0; i < es.length; i++) this._q.push(es[i]);
    },

    update: function (dt) {
        if (this._paused || this._over) return;
        if (this._wait > 0) { this._wait -= dt; return; }
        if (this._q.length) {
            var e = this._q.shift();
            this._wait = this._show(e);
            this._dirty = true;
            return;
        }
        if (this._dirty) {
            this._dirty = false;
            this.board.sync();
            this.hud.refresh();
            // diễn xong chuỗi sự kiện (quân đã đi / đá xong): camera thu về ngay, không chờ lần gieo kế (anh 31/10 "thú của mình
            // chạy xong ko thấy map zoom lại")
            this._unfocus();
        }
        this._decide();
    },

    _decide: function () {
        var g = this.g, s = g.seat();
        if (g.phase === 'over') { this._finish(); return; }
        if (!s.you) {
            this._setMode('');
            if (g.phase === 'roll') {
                if (!this._bossTried) {
                    this._bossTried = true;
                    if (g.bossSkill()) { this._enqueue(); return; }
                    // boss "nghĩ" một nhịp trước khi gieo như người thật (anh 30/10: tiết tấu ván nhanh quá)
                    this._wait = ALPlay.BOSS_THINK;
                    return;
                }
                g.roll();
                this._enqueue();
            } else if (g.phase === 'move') {
                var i = ALAI.choose(g);
                g.move(i);
                this._enqueue();
            }
            return;
        }
        if (g.phase === 'golden') { if (this._mode !== 'golden') { this._setMode('golden'); this._golden(); } return; }
        if (g.phase === 'roll') { if (this._mode !== 'roll' && this._mode !== 'target') this._setMode('roll'); return; }
        if (g.phase === 'move') {
            if (g.moves.length === 1) {
                if (this._mode !== 'auto') {
                    this._setMode('auto');
                    this.board.mark(0, [g.moves[0].k], [this._target(g.moves[0])], [!!g.moves[0].kick]);
                    this._wait = 0.35;
                    return;
                }
                this._doMove(0);
                return;
            }
            if (this._mode !== 'move') {
                this._setMode('move');
                var ks = [], ts = [], kk = [];
                for (var j = 0; j < g.moves.length; j++) { ks.push(g.moves[j].k); ts.push(this._target(g.moves[j])); kk.push(!!g.moves[j].kick); }
                this.board.mark(0, ks, ts, kk, true);
            }
        }
    },

    _target: function (m) {
        return ALData.cell('red', m.to);
    },

    _setMode: function (m) {
        if (this._mode === m) return;
        this._mode = m;
        this.hud.setDiceReady(m === 'roll');
        if (m !== 'move' && m !== 'auto' && m !== 'target') this.board.unmark();
        this.hud.refresh();
    },

    _doMove: function (i) {
        this.board.unmark();
        this._setMode('');
        this.hud._armed = false;
        this.g.move(i);
        this._enqueue();
    },

    // ------------------------------------------------------------------ chạm
    _touch: function (p) {
        if (this._paused || this._over || this._overlay) return false;
        var hud = this.hud, g = this.g;
        if (hud.hitPause(p)) { this.showPause(); return true; }
        var bs = hud.hitBoss(p);
        if (bs) { this._bossInfo(bs); return true; }
        // thẻ / chiêu: chạm lúc nào cũng phản hồi — dùng được thì dùng, không thì bong bóng lý do cạnh thẻ (anh 31/10)
        var hc = hud.hitCard(p), hs = !hc && hud.hitSkillIcon(p);
        if (hc || hs) {
            if (this._mode === 'target') { this.board.unmark(); this._mode = ''; this._setMode('roll'); }
            var why = this._why(hc || 'skill');
            if (why) this._whyTip(hc ? hud.cards[hc].sp : hud.skillIcon, why);
            else if (hc) this._tryCard(hc);
            else this._trySkill();
            return true;
        }
        if (this._q.length || this._wait > 0) { this._tileTip(p); return true; }
        if (this._mode === 'roll') {
            if (hud.hitDice(p)) {
                this._setMode('');
                g.roll();
                this._enqueue();
                return true;
            }
            if (hud.hitSkill(p)) { this._trySkill(); return true; }
            var c = hud.hitCard(p);
            if (c) { this._tryCard(c); return true; }
            this._tileTip(p);
            return true;
        }
        if (this._mode === 'move') {
            var ks = [];
            for (var i = 0; i < g.moves.length; i++) ks.push(g.moves[i].k);
            var k = this.board.pick(0, ks, p);
            if (k >= 0) {
                for (i = 0; i < g.moves.length; i++) if (g.moves[i].k === k) { this._doMove(i); break; }
            } else {
                this._tileTip(p);
            }
            return true;
        }
        if (this._mode === 'target') {
            var kk = this.board.pick(0, this._targets, p);
            this.board.unmark();
            var how = this._targetFor;
            this._mode = '';
            if (kk >= 0) {
                if (how === 'shield') g.useCard('shield', kk);
                else g.useSkill(kk);
                this._enqueue();
            } else {
                this._setMode('roll');
            }
            return true;
        }
        return true;
    },

    /** Chạm một ô chức năng trên bàn: bong bóng giải thích cạnh ô (anh 30/10: "các ô chức năng nên hiện tooltips"). */
    _tileTip: function (p) {
        var t = this.board.tileAt(p), tip = t && ALPlay.TIPS[t.kind];
        if (this._tileBub) { this._tileBub.close(); this._tileBub = null; }
        if (!tip) return false;
        var B = this.board, wp = this.stage.convertToWorldSpace(B.toStage(t.x, t.y)), lp = this.convertToNodeSpace(wp);
        // một dòng thân dưới tiêu đề (anh 30/10: "gợi ý ngắn gọn, tối đa 2 dòng"); ô xuất / làn ghép tên phe vào câu
        var body = tip[1], cn = t.color && t.color.charAt(0).toUpperCase() + t.color.slice(1);
        if (t.kind === 'lane') body = t.color === 'red' ? 'Your lane. ' + body : cn + ' lane. ' + body;
        if (t.kind === 'start') body = t.color === 'red' ? 'Roll a 6 to bring your piece out.' : cn + ' pieces come out here on a 6.';
        var rgb = t.color ? ALData.RGB[t.color] : tip[2];
        var bh = 44 + ALUi.wrap(ALArt.sentence(body), 36).length * 23, x = Math.max(196 + this._safeX, Math.min(this.W - 196 - this._safeX, lp.x));
        var y = lp.y + 36 + bh / 2;
        if (y + bh / 2 > this.H - 8) y = lp.y - 30 - bh / 2;
        this._tileBub = ALUi.bubble(this, tip[0], body, x, y, rgb, 45, 2.8);
        B.flash(t.x, t.y, rgb, 0.7);
        ALSound.sfx('click');
        return true;
    },

    /**
     * Vì sao thẻ ('shield' / 'dash') hay chiêu ('skill') chưa dùng được lúc này: [tiêu đề, câu giải thích] hoặc null (dùng được).
     */
    _why: function (kind) {
        var g = this.g, me = g.seats[0], out = g.onBoard(me), a = g.skillInfo();
        if (kind === 'skill' && !a) return ['SKILL LOCKED', 'Reach LV3 in the Beast Lair to unlock this skill.'];
        if (kind !== 'skill' && g.cards[kind] <= 0) {
            return ['NO CARD LEFT', 'Get more ' + kind + ' cards from chests, gift tiles and LV2.'];
        }
        if (g.turn !== 0) return ['NOT YOUR TURN', 'Wait for your turn, then use it before you roll.'];
        if (this._q.length || this._wait > 0 || (g.phase !== 'roll' && g.phase !== 'golden') || this._mode !== 'roll') {
            return ['ALREADY ROLLED', 'Cards and skills are used before you roll the dice.'];
        }
        if (kind === 'skill') {
            if (me.cd > 0) return ['NOT READY', 'Ready again in ' + me.cd + (me.cd > 1 ? ' turns.' : ' turn.')];
            if (g._skillUsed) return ['ALREADY USED', 'You can use your skill once per turn.'];
            if (!out) return ['NO PIECE OUT', 'Bring a piece out of your den first (roll a 6).'];
            if (!g.canSkill()) return ['NO TARGET', ALPlay.NO_TARGET[g.animal] || 'Nothing to use it on right now.'];
            return null;
        }
        if (kind === 'dash') {
            if (g._dash) return ['DASH IS ON', 'Your next move already gets +' + ALData.DASH + '.'];
            if (!out) return ['NO PIECE OUT', 'Bring a piece out of your den first (roll a 6).'];
        }
        if (kind === 'shield' && !g.shieldTargets().length) {
            return out ? ['ALL SHIELDED', 'Every piece on the board already has a shield.'] : ['NO PIECE OUT', 'Bring a piece out of your den first (roll a 6).'];
        }
        return null;
    },

    /** Bong bóng lý do bên phải ô thẻ / chiêu node (một bong bóng một lúc, dùng chung chỗ với tooltip ô). */
    _whyTip: function (node, why) {
        if (this._tileBub) { this._tileBub.close(); this._tileBub = null; }
        var wp = node.getParent().convertToWorldSpace(node.getPosition()), lp = this.convertToNodeSpace(wp);
        var bh = 44 + ALUi.wrap(ALArt.sentence(why[1]), 36).length * 23, bb = node.getBoundingBox();
        var x = Math.min(this.W - 196 - this._safeX, lp.x + bb.width / 2 + 206), y = Math.max(bh / 2 + 8, Math.min(this.H - bh / 2 - 8, lp.y));
        this._tileBub = ALUi.bubble(this, why[0], why[1], x, y, [255, 190, 120], 45, 2.6);
        node.runAction(cc.sequence(cc.rotateTo(0.05, -6), cc.rotateTo(0.05, 6), cc.rotateTo(0.05, -3), cc.rotateTo(0.05, 0)));
        ALSound.sfx('nomove');
    },

    _trySkill: function () {
        var g = this.g;
        if (!g.canSkill()) {
            var me = g.seats[0];
            ALUi.notice(this.board, me.cd > 0 ? 'READY IN ' + me.cd + ' TURNS' : 'NO TARGET', 768, 560, 26, [255, 200, 160], ALPlay.TOAST_Z);
            ALSound.sfx('nomove');
            return;
        }
        var a = g.skillInfo();
        if (a.use === 'target') {
            var t = g.skillTargets();
            this._startTarget(t, 'skill', a.name);
            return;
        }
        g.useSkill(-1);
        this._enqueue();
    },

    _tryCard: function (c) {
        var g = this.g;
        if (!g.canCard(c)) {
            var msg = g.cards[c] <= 0 ? 'NO CARD' : c === 'dash' ? 'NO PIECE OUT' : 'NO PIECE TO SHIELD';
            ALUi.notice(this.board, msg, 768, 560, 26, [255, 200, 160], ALPlay.TOAST_Z);
            ALSound.sfx('nomove');
            return;
        }
        if (c === 'dash') {
            g.useCard('dash');
            this.hud._armed = true;
            this._enqueue();
            return;
        }
        this._startTarget(g.shieldTargets(), 'shield', 'SHIELD');
    },

    _startTarget: function (ks, how, name) {
        this._targets = ks;
        this._targetFor = how;
        this.hud.setDiceReady(false);
        this._mode = 'target';
        this.board.mark(0, ks, null);
        ALUi.notice(this.board, 'TAP A PIECE: ' + name, 768, 560, 24, [160, 230, 255], ALPlay.TOAST_Z);
    },

    // ------------------------------------------------------------------ diễn sự kiện
    _cell: function (s, k) {
        var n = this.board.pieces[s][k], p = n.getPosition();
        return [p.x, ALData.H - p.y];
    },

    _say: function (txt, rgb, size) {
        ALUi.notice(this.board, txt, 768, 600, size || 32, rgb, ALPlay.TOAST_Z);
    },

    /**
     * Boss s nói một câu ngẫu nhiên theo ngữ cảnh ctx (ALPlay.CHAT) trong bong bóng thoại cạnh thẻ boss trên HUD (anh 31/10:
     * "3 boss nói random phụ thuộc vào ngữ cảnh để game sinh động hơn, ví dụ đá được mình thì nói câu khiêu khích"). s = 0:
     * boss ngẫu nhiên đáp lời người chơi. Xác suất p; các câu cách nhau ít nhất CHAT_GAP giây trừ khi force; mỗi boss một bong
     * bóng (câu mới thay câu cũ); không lặp câu vừa nói của ngữ cảnh đó.
     */
    _chat: function (s, ctx, p, force) {
        var list = ALPlay.CHAT[ctx], now = Date.now(), H = this.hud;
        if (!list || this._over || !H || !ALArt.has('bub_say')) return;
        if (!force && now - (this._chatT || 0) < ALPlay.CHAT_GAP * 1000) return;
        if (Math.random() > (p === undefined ? 1 : p)) return;
        if (!s) s = 1 + Math.floor(Math.random() * 3);
        var bc = H.bossCards[s];
        if (!bc) return;
        this._chatT = now;
        this._chatLast = this._chatLast || {};
        var i = Math.floor(Math.random() * list.length);
        if (list.length > 1 && i === this._chatLast[ctx]) i = (i + 1) % list.length;
        this._chatLast[ctx] = i;
        this._bubs = this._bubs || {};
        if (this._bubs[s]) this._bubs[s].close();
        var line = list[i], shout = line.charAt(0) === '!';
        if (shout) line = line.slice(1);
        var w = H.convertToNodeSpace(H.bossCardWorld(s)), cw = bc.sp.getContentSize().width * bc.sp.getScale();
        var b = ALUi.speech(line, { flip: true, shout: shout, size: ALPlay.CHAT_FS, zoom: ALPlay.CHAT_ZOOM });
        b.setPosition(w.x - cw / 2 + 16, w.y + 18);
        H.addChild(b, ALPlay.CHAT_Z);
        this._bubs[s] = b;
    },

    /** Diễn một sự kiện, trả số giây chờ trước sự kiện kế. */
    _show: function (e) {
        var B = this.board, H = this.hud, g = this.g, me = e.s === 0, c, d;
        switch (e.t) {
            case 'turn':
                if (!this._chatOn) { this._chatOn = true; this._chat(1 + Math.floor(Math.random() * 3), 'start', 1, true); }
                this._unfocus();
                this._bossTried = false;
                this._kicksTurn = 0;
                this._fxAt = null;
                H.setTurn(e.s);
                B.ready(e.s);
                H.refresh();
                // nghỉ giữa lượt hai người chơi: băng lượt đổi tên, quân phe mới nảy rồi mới gieo
                return ALPlay.TURN_GAP;
            case 'roll':
                this._unfocus();
                d = H.rollFx(e.s, e.v, e.golden);
                // người chơi ra 6: loé vàng đúng lúc xúc xắc đáp
                if (e.v === 6 && !e.golden) {
                    if (me) this._chat(0, 'youSix', 0.3);
                    else this._chat(e.s, 'six', 0.35);
                }
                if (me && e.v === 6 && !e.golden) {
                    this.runAction(cc.sequence(cc.delayTime(d - 0.15), cc.callFunc(function () {
                        B.flash(768, 470, [255, 225, 110], 2.4);
                        ALSound.sfx('combo');
                    })));
                }
                // boss: dừng cho người chơi kịp đọc mặt xúc xắc rồi mới đi
                return d + (me ? 0.05 : ALPlay.BOSS_READ);
            case 'reroll':
                this._say('SLY! RE-ROLL', [255, 170, 80], 28);
                return H.rollFx(e.s, e.v, false);
            case 'retry':
                if (me) this._say('TRY AGAIN  (' + e.left + ' LEFT)', [255, 240, 200], 26);
                return me ? 0.45 : 0.06;
            case 'second':
                this._say('SECOND CHANCE! ROLL AGAIN', [196, 222, 255], 30);
                ALSound.sfx('golden');
                return 0.6;
            case 'nomove':
                if (me) { this._say('NO MOVE', [255, 160, 140], 30); ALSound.sfx('nomove'); }
                return me ? 0.6 : 0.12;
            case 'extra':
                if (e.why === 'kick') this._say('PREDATOR! +1 ROLL', [255, 190, 80], 28);
                else if (me) this._say('ROLL AGAIN!', [255, 230, 120], 28);
                return me ? 0.4 : 0.1;
            case 'exit':
                if (me) this._focus(e.s, e.k, [0]);
                return B.exit(e.s, e.k);
            case 'step':
                // nước đi kết thúc bằng cú đá (sự kiện kick ngay sau): bước cuối là cú vồ
                d = this._q[0];
                if (me) this._focus(e.s, e.k, e.path);
                return B.hop(e.s, e.k, e.path, me ? ALPlay.HOP_YOU : ALPlay.HOP_BOSS, e.fly, !!(d && d.t === 'kick' && d.by === e.s)) + 0.03;
            case 'kick':
                c = this._cell(e.s, e.k);
                if (e.guard) {
                    if (e.s === 0 && e.by > 0) this._chat(e.by, 'blocked', 0.9);
                    this._say(e.left > 0 ? 'BLOCKED! 1 SHIELD LEFT' : 'BLOCKED!', [140, 210, 255], 30);
                    B.setGuard(e.s, e.k, e.left || 0);
                    B.flash(c[0], c[1], [140, 200, 255], 1.3);
                    return B.fly(e.s, e.k, e.to, 0.1) + 0.05;
                }
                this._fxAt = c;
                if (e.s === 0 && e.by > 0) this._chat(e.by, 'kickYou', 1, true);
                else if (e.by === 0 && e.s > 0) this._chat(e.s, 'kicked', 0.85, true);
                else if (e.by > 0 && e.s > 0) this._chat(e.by, 'bossKick', 0.5);
                B.kickFx(c[0], c[1], e.by === 0 ? 11 : e.s === 0 ? 8 : 5);
                B.freeze(e.s, e.k);
                if (e.s === 0) { this._say('OUCH!', [255, 140, 120], 28); this._screenFlash([255, 40, 30], 70); }
                if (e.by === 0) {
                    this._kicksTurn = (this._kicksTurn || 0) + 1;
                    if (this._kicksTurn >= 2) {
                        ALUi.notice(B, this._kicksTurn >= 3 ? 'TRIPLE KICK!!' : 'DOUBLE KICK!', 768, 500, 44, [255, 130, 60], ALPlay.TOAST_Z);
                        this._screenFlash([255, 200, 80], 60);
                    }
                    this._tip('kick', 'KICK!', 'THE RIVAL GOES BACK TO ITS DEN. EVERY KICK ALSO FILLS YOUR COMBO BAR.');
                }
                return B.fly(e.s, e.k, -1, e.by === 0 ? 0.24 : 0.18) + 0.05;
            case 'portal':
                this._fxAt = this._cell(e.s, e.k);
                this._say('PORTAL!', [190, 150, 255], 30);
                return B.warp(e.s, e.k, e.to) + 0.05;
            case 'dash':
                this._fxAt = this._cell(e.s, e.k);
                this._say('DASH +' + ALData.DASH, [120, 220, 255], 28);
                ALSound.sfx('dash');
                if (me) this._focus(e.s, e.k, e.path);
                return B.hop(e.s, e.k, e.path, 0.08, false) + 0.05;
            case 'trap':
                if (!me) this._chat(e.s, 'trap', 0.5);
                this._say('SPIKES!', [255, 120, 100], 30);
                ALSound.sfx('trap');
                B.hurt(e.s, e.k);
                return B.fly(e.s, e.k, e.to, 0.12) + 0.05;
            case 'trapimmune':
                this._say('IMMUNE!', [180, 255, 180], 26);
                return 0.35;
            case 'chest':
                ALSound.sfx('chest');
                c = ALData.LOOP[27];
                if (me) {
                    if (e.gift === 'coins') this._say('+' + e.n + ' COINS', [255, 220, 90], 30);
                    else { this._say('+1 ' + e.gift.toUpperCase() + ' CARD', [140, 220, 255], 28); H.cardFly(e.gift, c); }
                } else {
                    this._say('CHEST: ' + g.seats[e.s].boss.name + ' CD -2', ALData.RGB[ALData.COLORS[e.s]], 22);
                }
                B.flash(c[0], c[1], [255, 220, 120], 1.4);
                this._fxAt = c;
                return 0.65;
            case 'home':
                B.homeFx(e.s, e.k);
                H.refresh();
                if (me) {
                    this._chat(0, 'youHome', 0.5);
                    this._fxAt = this._cell(e.s, e.k);
                    this._say(e.n >= g.n ? 'HOME!' : 'HOME!  ' + e.n + '/' + g.n, [255, 230, 120], 34);
                    if (e.n === g.n - 1) {
                        // quân cuối: hào quang vàng + giục
                        for (var lk = 0; lk < g.n; lk++) if (g.seats[0].p[lk].r < ALData.N) B.setLast(0, lk);
                        ALUi.notice(B, 'LAST PIECE! GO GO GO!', 768, 520, 36, [255, 214, 70], ALPlay.TOAST_Z);
                        return 0.7;
                    }
                    return 0.4;
                }
                if (e.n === g.seats[e.s].n - 1 && g.winner < 0) {
                    // boss chỉ còn 1 quân: báo nguy một lần mỗi boss
                    this._danger = this._danger || {};
                    if (!this._danger[e.s]) {
                        this._danger[e.s] = 1;
                        this._chat(e.s, 'danger', 1, true);
                        ALUi.notice(B, 'DANGER! ' + g.seats[e.s].boss.name + ' NEEDS 1 MORE', 768, 520, 30, [255, 90, 60], ALPlay.TOAST_Z);
                        H.bossFlash(e.s);
                        B.shake(5);
                        this._screenFlash([255, 30, 20], 50);
                        ALSound.sfx('boss');
                        return 0.9;
                    }
                }
                this._chat(e.s, 'home', 0.55);
                return 0.35;
            case 'combo':
                if (this._fxAt) { H.comboFly(this._fxAt); this._fxAt = null; return 0.22; }
                H.refresh();
                H.comboPop();
                return 0.12;
            case 'golden':
                this._chat(0, 'golden', 0.7);
                this._say('COMBO FULL: GOLDEN DICE!', [255, 210, 60], 34);
                ALSound.sfx('golden');
                this._screenFlash([255, 210, 60], 90);
                B.shake(6);
                H.comboFull();
                return 0.9;
            case 'card':
                if (e.card === 'dash') { this._say('DASH: NEXT MOVE +' + ALData.DASH, [120, 220, 255], 26); ALSound.sfx('dash'); }
                H.refresh();
                return 0.3;
            case 'cardused':
                H.refresh();
                return 0;
            case 'guard':
                B.setGuard(e.s, e.k, true);
                c = this._cell(e.s, e.k);
                B.flash(c[0], c[1], [120, 190, 255], 1.1);
                ALSound.sfx('shield');
                return 0.3;
            case 'skill':
                this._chat(0, 'yourSkill', 0.45);
                return this._skillFx(e);
            case 'bskill':
                this._chat(e.s, 'skill', 0.7);
                return this._bossFx(e);
            case 'zap':
                if (e.s === 0 && !e.blocked) this._screenFlash([255, 40, 30], 55);
                return this._zapFx(e);
            case 'stun':
                if (e.blocked) {
                    B.setGuard(e.s, e.k, e.left || 0);
                    this._say('BLOCKED!', [140, 210, 255], 28);
                    return 0.45;
                }
                B.setStun(e.s, e.k, e.kind);
                if (me) this._say(e.kind === 'frost' ? 'FROZEN! SKIPS A TURN' : 'POISONED! SKIPS A TURN',
                    e.kind === 'frost' ? [160, 220, 255] : [170, 255, 140], 26);
                return me ? 0.55 : 0.3;
            case 'unstun':
                B.setStun(e.s, e.k, '');
                return 0.05;
            case 'sand':
                B.setSand(e.at, e.on);
                return e.on ? 0.45 : 0.1;
            case 'sink':
                this._say('QUICKSAND!', [255, 200, 120], 30);
                ALSound.sfx('trap');
                B.setSand(e.at, false);
                B.hurt(e.s, e.k);
                return B.fly(e.s, e.k, e.to, 0.12) + 0.05;
            case 'drain':
                H.refresh();
                this._say('DRAINED: ' + (e.combo ? '-' + e.combo + ' COMBO ' : '') + (e.card ? '-1 ' + e.card.toUpperCase() + ' CARD' : ''),
                    [220, 150, 255], 26);
                return 0.7;
            case 'blaze':
                c = ALData.LOOP[e.at];
                B.fire(c[0], c[1]);
                this._say('BLAZE!', [255, 150, 60], 28);
                return 0.25;
            case 'enrage':
                this._chat(e.s, 'enrage', 1, true);
                B.enrage(e.s);
                H.bossFlash(e.s);
                H.refresh();
                ALUi.notice(B, g.seats[e.s].boss.name + ' ENRAGED!', 768, 640, 32, [255, 90, 60], ALPlay.TOAST_Z);
                ALSound.sfx('boss');
                return 0.8;
            case 'curse':
                H.setCurse(e.on);
                if (e.on) this._say('CURSED! NEXT ROLL 1-3', [200, 140, 255], 28);
                return e.on ? 0.55 : 0.05;
            case 'win':
                this._unfocus();
                return 0.2;
        }
        return 0;
    },

    /**
     * Màn 5: trùm ra sân — màn tối, thẻ trùm trượt vào giữa, ISLAND BOSS + tên + chiêu + nội tại, rung; xong thẻ bay về ô
     * thẻ ghế 3 trên HUD. Lần đầu gặp trùm thì đứng chờ FIGHT!, các lần sau tự chạy.
     */
    _kingIntro: function (done) {
        var W = this.W, H = this.H, b = this.g.seats[3].boss, self = this, p = ALSave.get(), first = !p.met[b.id];
        var ov = first ? new ALUi.Overlay(W, H, 0) : new cc.Node();
        this.addChild(ov, 55);
        this._paused = true;
        if (first) {
            p.met[b.id] = 1;
            ALSave.flush();
            this._overlay = ov;
        }
        var veil = new cc.LayerColor(cc.color(20, 0, 8, 0), W, H);
        ov.addChild(veil, 0);
        veil.runAction(cc.fadeTo(0.25, 190));
        var fades = [veil];
        var card = ALArt.sprite(b.card);
        ALArt.fit(card, 160, 182);
        var k = card.getScale();
        card.setPosition(W + 160, H * 0.6);
        ov.addChild(card, 2);
        card.runAction(cc.sequence(cc.delayTime(0.15), cc.moveTo(0.28, W / 2, H * 0.6).easing(cc.easeBackOut()),
            cc.callFunc(function () { self.board.shake(14); ALSound.sfx('boss'); }),
            cc.scaleTo(0.1, k * 1.08), cc.scaleTo(0.12, k)));
        var t = ALArt.label('ISLAND BOSS', 40, { color: [255, 90, 60] });
        t.setPosition(W / 2, H * 0.88);
        t.setOpacity(0);
        ov.addChild(t, 3);
        t.runAction(cc.sequence(cc.delayTime(0.45), cc.fadeIn(0.15)));
        fades.push(t);
        var nm = ALArt.label(b.name, 30, { color: [255, 214, 70] });
        nm.setPosition(W / 2, H * 0.36);
        nm.setOpacity(0);
        ov.addChild(nm, 3);
        nm.runAction(cc.sequence(cc.delayTime(0.55), cc.fadeIn(0.15)));
        fades.push(nm);
        var lines = [[b.skill.name + ': ' + b.skill.desc, [255, 236, 210]],
            [b.court ? 'ROYAL ARMOR x' + ALData.kingArmor(this.o.stage) + " + KING'S COURT: ALL BOSSES SHIELDED"
                : ALData.kingArmor(this.o.stage) > 1 ? 'ROYAL ARMOR: EVERY PIECE STARTS WITH ' + ALData.kingArmor(this.o.stage) + ' SHIELDS'
                : 'ROYAL ARMOR: EVERY PIECE STARTS WITH A SHIELD', [160, 210, 255]],
            ['ENRAGE: KICK IT HOME AND ITS SKILL RECHARGES', [255, 150, 120]]];
        for (var i = 0; i < lines.length; i++) {
            var lb = ALArt.label(lines[i][0], 16, { color: lines[i][1], lite: true, body: true });
            lb.setPosition(W / 2, H * 0.28 - i * 21);
            lb.fitWidth(W - 60);
            lb.setOpacity(0);
            ov.addChild(lb, 3);
            lb.runAction(cc.sequence(cc.delayTime(0.7 + i * 0.12), cc.fadeIn(0.15)));
            fades.push(lb);
        }
        var fight = null, gone = false;
        var go = function () {
            if (gone) return;
            gone = true;
            if (fight) fight.setVisible(false);
            self._fadeAll(fades);
            self._flyCards([{ node: card, s: 3 }], function () {
                if (self._overlay === ov) self._overlay = null;
                self._paused = false;
                self._wait = 0.3;
                if (ov.close) ov.close(); else ov.removeFromParent(true);
                if (done) done();
            });
        };
        if (first) {
            ov._onBack = go;
            fight = ov.add(ALUi.button('FIGHT!', 200, 50, go, { size: 24 }), W / 2, 34);
            return;
        }
        ov.runAction(cc.sequence(cc.delayTime(2.3), cc.callFunc(go)));
    },

    /** Mờ dần các node (chữ, màn tối) của bảng giới thiệu. */
    _fadeAll: function (list) {
        for (var i = 0; i < list.length; i++) {
            list[i].stopAllActions();
            list[i].runAction(cc.fadeTo(0.25, 0));
        }
    },

    /**
     * Thẻ boss trên bảng giới thiệu bay về đúng ô thẻ của nó trên HUD và thu nhỏ khớp cỡ; thẻ HUD ẩn tới lúc thẻ bay
     * đáp thì hiện + loé. items = [{ node, s (ghế) }]. Xong hết gọi done.
     */
    _flyCards: function (items, done) {
        var self = this, last = 0;
        for (var i = 0; i < items.length; i++) {
            var it = items[i], bc = this.hud.bossCards[it.s], to = this.hud.bossCardWorld(it.s), d = i * 0.1;
            var ks = this.stage.getScale() * bc.sp.getScale();
            bc.sp.setVisible(false);
            it.node.stopAllActions();
            it.node.setLocalZOrder(10 + i);
            it.node.runAction(cc.sequence(cc.delayTime(d),
                cc.spawn(cc.moveTo(0.42, to.x, to.y).easing(cc.easeSineInOut()), cc.scaleTo(0.42, ks)),
                cc.callFunc(function (n, s) {
                    self.hud.bossCards[s].sp.setVisible(true);
                    self.hud.bossFlash(s);
                    ALSound.sfx('shield');
                    n.setVisible(false);
                }, this, it.s)));
            last = d + 0.42;
        }
        this.runAction(cc.sequence(cc.delayTime(last + 0.15), cc.callFunc(done)));
    },

    _skillFx: function (e) {
        var B = this.board, a = ALData.ANIMALS[e.id].active;
        this._say(a.name + '!', [255, 200, 90], 36);
        ALSound.sfx('skill');
        var c;
        if (e.id === 'tiger' || e.id === 'eagle') {
            c = this._cell(0, e.k);
            B.flash(c[0], c[1], [255, 180, 80], 1.2);
            var nx = this._q[0];
            this._focus(0, e.k, e.path);
            return B.hop(0, e.k, e.path, 0.07, true, !!(nx && nx.t === 'kick' && nx.by === 0)) + 0.15;
        }
        if (e.id === 'fox') return B.swap(0, e.k, e.to, e.vs, e.vk, e.vr) + 0.1;
        if (e.id === 'dragon') {
            var s = this.g.seats[0];
            for (var j = 1; j <= ALData.BREATH; j++) {
                var ci = this.g.idx(s, Math.min(ALData.LAST, B.pieces[0][e.k]._vr + j));
                if (ci >= 0) { c = ALData.LOOP[ci]; B.fire(c[0], c[1]); }
            }
            return 0.45;
        }
        if (e.id === 'rabbit') { this._say('NEXT MOVE +' + ALData.HOP + ', HOPS OVER', [180, 240, 255], 24); return 0.5; }
        return 0.35;
    },

    _bossFx: function (e) {
        var d = this._bossFx2(e);
        // lần đầu chiêu này ra trong ván: bong bóng giải thích, chờ thêm cho kịp đọc
        if (!this._told[e.id]) {
            this._told[e.id] = 1;
            var b = this.g.seats[e.s].boss;
            this._closeInfo();
            this._info = ALUi.bubble(this, b.name + ': ' + b.skill.name, b.skill.desc, this.W / 2, this.H * 0.74,
                ALData.RGB[ALData.COLORS[e.s]], 40, 2.6);
            d += 0.9;
        }
        return d;
    },

    _closeInfo: function () {
        if (this._info) this._info.close();
        this._info = null;
    },

    /** Chạm thẻ boss: bảng boss (ALMenus.bossInfo) + còn mấy lượt; ván dừng tới khi đóng. */
    _bossInfo: function (s) {
        if (this._overlay) return;
        var self = this, g = this.g, seat = g.seats[s];
        this._closeInfo();
        this._paused = true;
        this._overlay = ALMenus.bossInfo(this, seat.boss, {
            stage: g.stage, rgb: ALData.RGB[ALData.COLORS[s]], z: 60,
            status: g.stage <= 1 ? 'NO SKILLS IN STAGE 1-1' : seat.cd > 0 ? 'SKILL READY IN ' + seat.cd + ' TURNS' : 'SKILL READY NOW!',
            onClose: function () { self._overlay = null; self._paused = false; }
        });
    },

    /**
     * Bảng NEW RIVALS: boss thường lần đầu gặp — thẻ chân dung, tên, chiêu, giải thích. FIGHT! -> chữ mờ đi, thẻ bay về ô
     * thẻ của từng boss trên HUD rồi mới vào ván. list = [{ b, s (ghế) }].
     */
    _rivals: function (list, done) {
        if (this._overlay) return;
        var self = this, W = this.W, H = this.H, p = ALSave.get(), fades = [], items = [];
        this._paused = true;
        var ov = new ALUi.Overlay(W, H, 205);
        this._overlay = ov;
        this.addChild(ov, 60);
        if (ov._veil) fades.push(ov._veil);
        var add = function (n) { ov.addChild(n, 2); fades.push(n); };
        var t = ALArt.label(list.length > 1 ? 'NEW RIVALS!' : 'NEW RIVAL!', 38, { color: [255, 214, 70] });
        t.setPosition(W / 2, H - 38);
        add(t);
        var colW = Math.min(250, (W - 40) / list.length);
        for (var i = 0; i < list.length; i++) {
            var b = list[i].b, x = W / 2 + (i - (list.length - 1) / 2) * colW;
            var c = ALArt.sprite(b.card);
            ALArt.fit(c, 118, 134);
            c.setPosition(x, H * 0.64);
            ov.addChild(c, 3);
            items.push({ node: c, s: list[i].s });
            var nm = ALArt.label(b.name, 21, { color: ALData.RGB[ALData.COLORS[list[i].s]] });
            nm.setPosition(x, H * 0.64 - 84);
            nm.fitWidth(colW - 16);
            add(nm);
            var sn = ALArt.label(b.skill.name, 16, { color: [255, 170, 90] });
            sn.setPosition(x, H * 0.64 - 106);
            sn.fitWidth(colW - 20);
            add(sn);
            var ls = ALUi.wrap(ALArt.sentence(b.skill.desc + (b.fly ? '. FLIES OVER PIECES' : '')), 28);
            for (var j = 0; j < ls.length && j < 4; j++) {
                var lb = ALArt.label(ls[j], 15, { color: [235, 235, 245], lite: true, body: true });
                lb.setPosition(x, H * 0.64 - 126 - j * 18);
                lb.fitWidth(colW - 16);
                add(lb);
            }
            p.met[b.id] = 1;
        }
        ALSave.flush();
        var hint = ALArt.label('TAP A BOSS CARD ANYTIME TO SEE ITS SKILL', 15, { color: [190, 220, 255], lite: true, body: true });
        hint.setPosition(W / 2, 80);
        add(hint);
        var gone = false, fight;
        var go = function () {
            if (gone) return;
            gone = true;
            fight.setVisible(false);
            self._fadeAll(fades);
            self._flyCards(items, function () { self._overlay = null; self._paused = false; ov.close(); if (done) done(); });
        };
        ov._onBack = go;
        fight = ov.add(ALUi.button('FIGHT!', 220, 54, go, { size: 26 }), W / 2, 36);
        ALSound.sfx('boss');
    },

    _bossFx2: function (e) {
        var B = this.board, b = this.g.seats[e.s].boss, rgb = ALData.RGB[ALData.COLORS[e.s]], c;
        this.hud.bossFlash(e.s);
        ALUi.notice(B, b.name + ': ' + b.skill.name, 768, 640, 30, rgb, ALPlay.TOAST_Z);
        ALSound.sfx('boss');
        // nhảy / lao / trượt tới quân bị đá (sự kiện kick theo sau)
        if (e.path) {
            c = this._cell(e.s, e.k);
            B.flash(c[0], c[1], rgb, 1.2);
            if (e.id === 'rhino') B.shake(8);
            return 0.5 + B.hop(e.s, e.k, e.path, e.id === 'penguin' ? 0.06 : 0.08, e.id !== 'penguin');
        }
        if (e.revive) return 0.5 + B.exit(e.s, e.k);
        if (e.id === 'ram') {
            c = this._cell(e.s, e.k);
            B.flash(c[0], c[1], rgb, 1.2);
            B.shake(6);
            return 0.4;
        }
        if (e.id === 'owl') {
            c = this._cell(e.vs, e.vk);
            B.flash(c[0], c[1], [220, 240, 255], 1.6);
            return 0.45;
        }
        if (e.id === 'crab') { B.flash(ALData.CROWN[0], ALData.CROWN[1], [255, 150, 60], 2.6); return 0.4; }
        if (e.id === 'raven') { B.flash(ALData.CROWN[0], ALData.CROWN[1], [170, 110, 255], 2.6); B.shake(5); return 0.45; }
        if (e.id === 'scorpion' || e.id === 'cobra') {
            if (e.k >= 0) { c = this._cell(e.s, e.k); B.flash(c[0], c[1], [170, 255, 120], 1.1); }
            c = this._cell(e.vs, e.vk);
            B.flash(c[0], c[1], [170, 255, 120], 1.5);
            return 0.55;
        }
        if (e.id === 'lizard') {
            c = ALData.LOOP[e.at];
            B.flash(c[0], c[1], [255, 210, 130], 1.4);
            return 0.4;
        }
        if (e.id === 'bear' || e.id === 'walrus') {
            B.flash(ALData.CROWN[0], ALData.CROWN[1], e.id === 'bear' ? [170, 220, 255] : [220, 240, 255], 3);
            B.shake(e.id === 'walrus' ? 9 : 5);
            return 0.5;
        }
        if (e.id === 'gorilla') { B.shake(16); return 0.6; }
        if (e.id === 'salamander') { B.flash(ALData.CROWN[0], ALData.CROWN[1], [255, 120, 40], 3); return 0.5; }
        if (e.id === 'bat') { B.flash(ALData.CROWN[0], ALData.CROWN[1], [200, 120, 255], 2.4); return 0.45; }
        return 0.6;
    },

    /** Quân bị chiêu boss đánh lùi (e.to; giáp chặn thì đứng yên). */
    _zapFx: function (e) {
        var B = this.board, c = this._cell(e.s, e.k), quake = e.fx === 'quake';
        if (e.fx === 'thunder') B.thunder(e.s, e.k);
        else if (e.fx === 'erupt') B.fire(c[0], c[1]);
        else if (e.fx === 'slam') { B.flash(c[0], c[1], [220, 240, 255], 1.5); ALSound.sfx('kick'); }
        else if (e.fx === 'snow') { B.flash(c[0], c[1], [200, 235, 255], 1.6); B.puff(c[0], c[1], [220, 240, 255]); ALSound.sfx('guard'); }
        else { B.flash(c[0], c[1], [200, 160, 110], 1.1); B.hurt(e.s, e.k); }
        if (e.blocked) {
            B.setGuard(e.s, e.k, e.left || 0);
            this._say('BLOCKED!', [140, 210, 255], 28);
            return quake ? 0.3 : 0.6;
        }
        if (e.s === 0 && e.to < 0) this._say('OUCH!', [255, 140, 120], 28);
        return B.fly(e.s, e.k, e.to, quake ? 0.05 : 0.25) + (quake ? 0 : 0.1);
    },

    // ------------------------------------------------------------------ xúc xắc vàng / tạm dừng / hết ván
    _golden: function () {
        var self = this, ov = new ALUi.Overlay(this.W, this.H, 110);
        this._overlay = ov;
        this.addChild(ov, 50);
        var t = ALArt.label('GOLDEN DICE: PICK YOUR NUMBER', 30, { color: [255, 214, 70] });
        t.setPosition(this.W / 2, this.H * 0.68);
        ov.addChild(t, 2);
        // mặt xúc xắc vàng (dk_5_v); atlas cũ thì die_ nhuộm vàng
        var gold = !!ALArt.roll(ALData.DICE.length, 1), gk = gold ? 0.76 : 0.62;
        for (var v = 1; v <= 6; v++) {
            var d = ALUi.spriteButton(gold ? 'dk_' + ALData.DICE.length + '_' + v : 'die_' + v, (function (val) {
                return function () {
                    self._overlay = null;
                    ov.close();
                    self._setMode('');
                    self.g.roll(val);
                    self._enqueue();
                };
            })(v), 8);
            d.setScale(gk);
            d._sw = gk;
            d._s0 = gk;
            if (!gold) d.setColor(cc.color(255, 225, 120));
            ov.add(d, this.W / 2 + (v - 3.5) * 92, this.H * 0.45);
            var tag = this._goldenTag(v);
            if (tag) {
                var tl = ALArt.label(tag, 17, { color: tag === 'KICK!' ? [255, 130, 90] : [140, 255, 160] });
                tl.setPosition(this.W / 2 + (v - 3.5) * 92, this.H * 0.45 - 52);
                ov.addChild(tl, 3);
                ALMenus.pulse(tl, 1.12);
            }
        }
    },

    /** Số v trên xúc xắc vàng làm được gì hay: 'KICK!' (đá được boss) / 'HOME!' (đưa quân vào làn đích) / ''. */
    _goldenTag: function (v) {
        var g = this.g, save = g.die, kick = false, home = false;
        g.die = v;
        var ms = g.legal();
        g.die = save;
        for (var i = 0; i < ms.length; i++) {
            if (ms[i].kick) kick = true;
            if (ms[i].from >= 0 && ms[i].from < ALData.N && ms[i].to >= ALData.N) home = true;
        }
        return kick ? 'KICK!' : home ? 'HOME!' : '';
    },

    /** Loé màu toàn màn (bị đá: đỏ, xúc xắc vàng: vàng). */
    _screenFlash: function (rgb, a) {
        var f = new cc.LayerColor(cc.color(rgb[0], rgb[1], rgb[2]), this.W, this.H);
        f.setOpacity(0);
        this.addChild(f, 40);
        f.runAction(cc.sequence(cc.fadeTo(0.05, a), cc.fadeTo(0.32, 0), cc.removeSelf()));
    },

    /** Bong bóng mẹo một lần trong đời (ALSave tips[id]). */
    _tip: function (id, title, body) {
        var p = ALSave.get();
        if (p.tips['t_' + id]) return;
        p.tips['t_' + id] = 1;
        ALSave.flush();
        this._closeInfo();
        this._info = ALUi.bubble(this, title, body, this.W / 2, this.H - 110, [255, 214, 70], 45, 4);
    },

    showPause: function () {
        if (this._overlay) return;
        var self = this, o = this.o, W = this.W, H = this.H;
        this._paused = true;
        var ov = new ALUi.Overlay(W, H, 170);
        this._overlay = ov;
        this.addChild(ov, 60);
        var t = ALArt.label('PAUSED', 44, { color: [255, 214, 70] });
        t.setPosition(W / 2, H * 0.8);
        ov.addChild(t, 2);
        var close = function () { self._overlay = null; self._paused = false; ov.close(); };
        var p = ALSave.get();
        ov.add(ALUi.button('RESUME', 230, 64, close), W / 2, H * 0.62);
        var snd = ALUi.button('SOUND: ' + (p.sfx ? 'ON' : 'OFF'), 230, 52, function () {
            p.sfx = !p.sfx; ALSave.flush(); snd.setText('SOUND: ' + (p.sfx ? 'ON' : 'OFF'));
        }, { art: 'plate' });
        ov.add(snd, W / 2 - 122, H * 0.47);
        var mus = ALUi.button('MUSIC: ' + (p.music ? 'ON' : 'OFF'), 230, 52, function () {
            p.music = !p.music; ALSave.flush(); mus.setText('MUSIC: ' + (p.music ? 'ON' : 'OFF')); ALSound.applySettings();
        }, { art: 'plate' });
        ov.add(mus, W / 2 + 122, H * 0.47);
        ov.add(ALUi.button('HOW TO PLAY', 230, 52, function () { close(); self.showHelp(); }, { art: 'plate' }), W / 2 - 122, H * 0.34);
        ov.add(ALUi.button('RESTART', 230, 52, function () { close(); o.onRestart(); }, { art: 'plate' }), W / 2 + 122, H * 0.34);
        var q = ALUi.button('QUIT', 230, 52, function () { close(); o.onQuit(); }, { art: 'plate', color: [255, 170, 150] });
        q._back = true;
        ov.add(q, W / 2, H * 0.2);
    },

    showHelp: function (done) {
        if (this._overlay) return;
        var self = this;
        this._paused = true;
        var ov = ALMenus.help(this.W, this.H, function () { self._overlay = null; self._paused = false; if (done) done(); });
        this._overlay = ov;
        this.addChild(ov, 60);
    },

    onBack: function () {
        if (this._overlay) {
            if (this._overlay._onBack) this._overlay._onBack();
            return;
        }
        this.showPause();
    },

    _finish: function () {
        if (this._over) return;
        this._over = true;
        this._setMode('');
        var g = this.g, won = g.winner === 0, st = this.o.stage, first = !ALSave.cleared(st);
        var res = { won: won, stage: st, winner: g.winner, home: g.homeOf(0), n: g.n, stats: g.stats, first: first,
                    stars: ALData.stars(won, g.stats.lost, st), prevStars: ALSave.starsOf(st),
                    bosses: [null, g.seats[1].boss, g.seats[2].boss, g.seats[3].boss],
                    reward: ALData.reward(st, won, g.homeOf(0), first) };
        res.reward.coins += g.stats.coins;
        // HOT STREAK: thắng liên tiếp +10% xu mỗi ván từ ván thứ 2 (tối đa +30%)
        res.hot = won ? ALSave.get().hot + 1 : 0;
        res.hotBonus = ALSave.hotBonus(res.hot);
        if (res.hotBonus > 0) res.reward.coins = Math.round(res.reward.coins * (1 + res.hotBonus));
        ALSound.music(won ? 'win' : 'lose');
        var self = this, B = this.board;
        B.celebrate(won ? 0 : g.winner);
        if (won) {
            ALUi.notice(B, 'VICTORY!', 768, 520, 64, [255, 214, 70], ALPlay.TOAST_Z);
            B.confetti();
            B.shake(8);
            this._screenFlash([255, 230, 140], 80);
        } else {
            var wb = g.seats[g.winner].boss;
            ALUi.notice(B, wb.name + ' WINS', 768, 520, 44, [255, 120, 100], ALPlay.TOAST_Z);
            B.enrage(g.winner);
        }
        this.runAction(cc.sequence(cc.delayTime(won ? 1.5 : 1.2), cc.callFunc(function () { self.o.onEnd(res); })));
    }
});
// đảo to (px ảnh 1536 x 1024): ZOOM trần — mép trên ô làn xanh dương (y ~130) phóng quanh y 500 vẫn dưới đáy băng lượt
// (y ~67); ISLE_HALF = nửa bề ngang ô đi xa nhất tính từ x 768 (ô rương 1192 + nửa ô); PANEL = bề ngang bảng HUD;
// GAP = khe đảo - bảng như mockup (~50)
ALPlay.ZOOM = 1.15;
// camera theo quân người chơi đang đi: độ phóng, phần kéo quãng đi về giữa màn (0 = phóng tại chỗ), tag action
ALPlay.CAM = 1.12;
ALPlay.CAM_PULL = 0.35;
ALPlay.CAM_TAG = 7301;
// giây nghỉ khi lượt chuyển sang người chơi khác (anh muốn có khoảng nghỉ giữa các phe, trước là 0,05 - 0,15)
ALPlay.TURN_GAP = 0.7;
// bong bóng boss nói (_chat): khoảng cách tối thiểu giữa hai câu (giây), lớp trong HUD (trên băng lượt / combo 3000 - 3002)
ALPlay.CHAT_GAP = 3.5;
ALPlay.CHAT_Z = 3005;
ALPlay.CHAT_FS = 30;
// bong bóng + chữ to thêm 15% (anh 31/10)
ALPlay.CHAT_ZOOM = 1.15;
// câu boss theo ngữ cảnh; câu mở đầu bằng '!' hiện trong bong bóng gai (quát). Mỗi câu <= ~40 ký tự (bong bóng 2 dòng)
ALPlay.CHAT = {
    start: ['This crown is mine!', 'Ready to lose, little one?', 'Let the game begin!', 'I never lose on my island.',
        'Roll fast, I am hungry!'],
    kickYou: ['Back to your den!', 'Ha! See you at the start!', 'Too slow!', 'Bye bye!', 'Out of my way!',
        'Did that hurt?', 'Nice try. Now go home!', 'My road, my rules!'],
    kicked: ['!Hey! That was rude!', '!You will pay for that!', '!Grrr... not again!', 'Ouch! My tail!',
        '!Lucky shot!', 'I will be back...', '!Revenge is coming!'],
    bossKick: ['Move aside, rival!', 'No friends on this road!', 'Nothing personal.', 'Only one can win!'],
    blocked: ['!A shield?! Unfair!', 'Hiding behind a shield?', '!Grr, next time!', 'Lucky little shield...'],
    skill: ['Taste my power!', 'Watch this!', 'Behold my skill!', 'Here comes trouble!', 'Surprise!'],
    home: ['One more safe at home!', 'Almost there!', 'Home sweet home!', 'Too easy!'],
    danger: ['!One more and I win!', '!The crown is almost mine!', '!Can you stop me now?'],
    youHome: ['Hmph. Lucky roll.', 'Do not get cocky!', 'That was just luck!', 'Enjoy it while it lasts.'],
    youSix: ['A six? Hmph.', 'Show-off!', 'Lucky paws...'],
    six: ['A six! Ha!', 'Six! Watch me go!', 'The dice love me!'],
    golden: ['!Golden dice?! No fair!', 'Where did you get that?!', 'Uh oh...'],
    yourSkill: ['What was that?!', 'Cheap trick!', 'Not bad... for a beginner.'],
    trap: ['Ow! My paws!', 'Who put spikes here?!', 'Ouch ouch ouch!'],
    enrage: ['!NOW I AM ANGRY!', '!ENOUGH GAMES!', '!YOU MADE ME MAD!']
};
// lớp chữ thông báo trên bàn: trên quân (100 + y), hiệu ứng (1900 - 2200) và xúc xắc lớn (2500); trước mặc định 50 bị
// thú che (anh 31/10)
ALPlay.TOAST_Z = 2600;
// chiêu có mục tiêu không dùng được dù đã có quân ngoài: câu giải thích theo thú (ALPlay._why)
ALPlay.NO_TARGET = {
    tiger: 'No rival 1-6 tiles ahead of your pieces.',
    fox: 'No rival up to 10 tiles ahead to swap with.',
    eagle: 'No piece can dive 5 tiles from where it is.',
    dragon: 'No rival 1-6 tiles ahead of your pieces.'
};
// thông báo ruy băng giữa bàn phóng thêm (bàn 1536 x 1024 thu vào màn cao ~500)
ALPlay.NOTICE_K = 1.5;
// tooltip ô trên bàn: kind -> [tiêu đề, giải thích <= 36 ký tự = 1 dòng bong bóng, màu tiêu đề] (khớp ALGame._special / canMove)
ALPlay.TIPS = {
    safe: ['SAFE TILE', 'No kicks on this tile.', [140, 210, 255]],
    portal: ['PORTAL', 'Warps you to the portal ahead.', [200, 150, 255]],
    trap: ['SPIKES', 'Land here: go back 3 tiles.', [255, 140, 110]],
    dash: ['DASH ARROW', 'Land here: dash 3 tiles ahead.', [255, 214, 70]],
    chest: ['TREASURE CHEST', 'Win a power card or 50 coins.', [255, 214, 70]],
    sand: ['QUICKSAND', 'Lizard trap: sink back 3 tiles.', [240, 200, 130]],
    start: ['START TILE', '', [255, 255, 255]],
    lane: ['HOME LANE', 'Needs the exact roll.', [255, 255, 255]],
    home: ['HOME', 'Bring all your pieces here to win.', [255, 214, 70]]
};
// nhịp ván (anh 30/10 lần 2: "tiết tấu ván đang bị nhanh quá"): giây mỗi ô khi nhảy (người chơi / boss; trước 0,12 / 0,07),
// boss nghĩ trước khi gieo (trước 0,05), boss dừng đọc xúc xắc trước khi đi (trước 0)
ALPlay.HOP_YOU = 0.15;
ALPlay.HOP_BOSS = 0.13;
ALPlay.BOSS_THINK = 0.4;
ALPlay.BOSS_READ = 0.3;
ALPlay.ISLE_HALF = 449;
ALPlay.PANEL = 268;
ALPlay.GAP = 50;
ALPlay.EDGE = 6;              // khe mép màn - bảng HUD
