// FILE: src/jsGames/PipoRun/PRLobby.js
/**
 * PRLobby — sảnh Super Pipo Run (màn ngang): nền trời + dải đất, logo, lưới 8 world x 4 màn (màn chưa mở khoá xám, đã
 * qua có sao), nút PLAY (vào màn chọn, mặc định màn xa nhất đã mở), STORY (xem lại trailer), MUSIC / SOUND.
 */
var PRLobby = cc.Layer.extend({
    ctor: function (scene) {
        this._super();
        this.scene = scene;
        var ws = cc.winSize, W = ws.width, H = ws.height;
        this.W = W; this.H = H;
        // iOS màn ngang: tai thỏ + góc bo che mép trái / phải -> nút góc, ống, lâu đài dời vào trong (Android = 0, y nguyên)
        var SX = this._sideX = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? GameUtils.safeSideDesign() : 0;
        var p = PRSave.get();
        this.sel = Math.min(p.unlocked, p.last !== undefined ? Math.max(p.last, 0) : p.unlocked);
        if (this.sel > p.unlocked) this.sel = p.unlocked;

        // nền: nền mockup 3 lớp (trời + đồi, mây trôi chậm, bụi) đứng trên một hàng đất cỏ
        var T = 34, gy = T * 3, s = (H - gy) / PRArt.MOCK_GY, sky = PRView.SKY.day;
        this.addChild(new cc.LayerColor(cc.color(sky[0], sky[1], sky[2], 255), W, H), 0);
        var lays = PRArt.LAYERS.day;
        for (var l = 0; l < lays.length; l++) {
            var row = new cc.Node(), bw = 0;
            for (var i = 0; i === 0 || i * bw < W + bw; i++) {
                var bg = new cc.Sprite(PRArt.bg(lays[l][0]));
                bw = bg.getContentSize().width * s;
                bg.setAnchorPoint(0, 0); bg.setScale(s); bg.setPosition(i * bw, 0);
                row.addChild(bg);
            }
            var ry = gy - (lays[l][1] - PRArt.MOCK_GY) * s;
            row.setPosition(0, ry);
            this.addChild(row, 0);
            if (lays[l][4]) row.runAction(cc.repeatForever(cc.sequence(cc.moveTo(bw / 12, -bw, ry), cc.place(0, ry))));
        }
        for (var x = 0, c = 0; x < W + T; x += T, c++) {
            for (var r = 0; r < 3; r++) {
                var g = PRArt.sprite(PRArt.groundTile(c, r));
                g.setScale(T / 64 * 1.02);
                g.setPosition(x + T / 2, T * 2.5 - r * T);
                this.addChild(g, 1);
            }
        }
        // hai bên lưới màn (anh 12/11: "2 nhân vật đứng 2 bên ô level chưa hợp lí"): trái = ỐNG XUẤT PHÁT, Pipo chui lên
        // đứng trên miệng ống, bấm PLAY thì chui xuống ống vào màn; phải = LÂU ĐÀI ĐÍCH, công chúa đứng trên tường thành
        // chờ cứu (qua 8-4 thì vẫy tay mừng) -> lưới màn ở giữa thành đường đi từ ống tới lâu đài
        var cw = Math.min(80, (W - 180 - 2 * SX) / 8), tw = cw - 12, gx = W / 2 - cw * 4 + cw / 2;
        this.cw = cw; this.tw = tw; this.gx = gx;
        var gL = gx - tw / 2, gR = gx + 7 * cw + tw / 2, px = (gL + SX) / 2, pk = T / 64 * 1.02;
        var pipe = [['t_pipeTL', -0.5, 1.5], ['t_pipeTR', 0.5, 1.5], ['t_pipeL', -0.5, 0.5], ['t_pipeR', 0.5, 0.5]];
        for (var k = 0; k < pipe.length; k++) {
            var pp = PRArt.sprite(pipe[k][0]);
            pp.setScale(pk);
            pp.setPosition(px + pipe[k][1] * T, T * 3 + pipe[k][2] * T);
            this.addChild(pp, 2);
        }
        var hero = PRArt.sprite('pb_stand');
        hero.setScale(0.62);
        hero.setAnchorPoint(0.5, 0);
        this.addChild(hero, 0);                 // dưới đất + ống: lúc chui lên / xuống bị miệng ống che
        this.hero = hero;
        this.heroX = px; this.heroY = T * 5; this.heroDy = -hero.getContentSize().height * 0.62 - 2;
        this._hs = 'wait'; this._ht = 0; this._hop = 0; this._pose = '';
        this._heroAt(this.heroDy);

        var castle = PRArt.sprite('goal_castle'), cz = castle.getContentSize();
        var cs = Math.min(124, W - SX - gR - 12) / cz.width, cx = (gR + W - SX) / 2;
        castle.setScale(cs);
        castle.setAnchorPoint(0.5, 0);
        castle.setPosition(cx, T * 3);
        this.addChild(castle, 2);
        // đứng sau răng cưa giữa của tháp (mép mái cách đỉnh ảnh 32/265): răng cưa che chân như đứng trên tường thành
        this.prSave = !!p.cleared[PRLobby.LAST];
        this.prFrames = this.prSave ? ['princess3', 'princess1'] : ['princess2', 'princess1'];
        var pr = PRArt.sprite(this.prFrames[0]);
        // cao ~0,88 Pipo lớn của sảnh (anh 12/11 "chỉnh công chúa cho phù hợp hơn"), không vượt khung lâu đài; ảnh vẽ mặt
        // hướng PHẢI -> lật để QUAY MẶT sang trái về phía Pipo ở ống xuất phát (anh 12/11)
        var pk = Math.min(PRLobby.PRINCESS_H * hero.getContentSize().height * 0.62 / 120, cz.height * cs * 0.75 / 120);
        pr.setScale(-pk, pk);
        pr.setAnchorPoint(0.5, 0);
        pr.setPosition(cx, T * 3 + (cz.height - PRLobby.ROOF) * cs);
        this.addChild(pr, 1);
        this.princess = pr; this._pt = 0; this._pf = 0;

        // tiêu đề (ZPS) trên đỉnh, nhấp nhô nhẹ
        var logo = PRArt.sprite('logo');
        logo.setScale(Math.min(390, W * 0.46) / logo.getContentSize().width);
        logo.setPosition(W / 2, H - 98);
        this.addChild(logo, 3);
        logo.runAction(cc.repeatForever(cc.sequence(cc.moveBy(1.2, 0, 5), cc.moveBy(1.2, 0, -5))));

        this._buildGrid();
        this._buildButtons();
        this._installTouch();
        PRSound.music('m_title', true);
        this.scheduleUpdate();
    },

    _heroAt: function (dy) {
        this.hero.setPosition(this.heroX, this.heroY + dy);
    },

    _heroPose: function (name) {
        if (this._pose === name) return;
        this._pose = name;
        this.hero.setSpriteFrame(PRArt.frame(name));
    },

    /**
     * Hoạt cảnh sảnh theo khung (không dùng action để chạy được cả trên harness):
     *  - Pipo: chờ 0,3 s -> chui lên khỏi ống 0,5 s -> đứng (cứ ~4 s giơ tay 0,6 s; chọn màn khác = nhảy nhẹ tại chỗ)
     *    -> PLAY: chui xuống ống 0,45 s rồi vào màn.
     *  - công chúa: đổi 2 dáng mỗi 0,9 s (chắp tay chờ / đứng; đã cứu = vẫy tay / đứng).
     */
    update: function (dt) {
        dt = Math.min(dt, 0.1);
        var D = this.heroDy, t = (this._ht += dt), u;
        if (this._hs === 'wait' && t >= 0.3) { this._hs = 'rise'; this._ht = t = 0; PRSound.play('pipe'); }
        if (this._hs === 'rise') {
            u = Math.min(1, t / 0.5);
            this._heroAt(D * (1 - u) * (1 - u));
            if (u >= 1) { this._hs = 'idle'; this._ht = 0; }
        } else if (this._hs === 'idle') {
            var y = 0;
            if (this._hop > 0) { this._hop = Math.max(0, this._hop - dt); y = Math.sin(this._hop / 0.28 * Math.PI) * 14; }
            this._heroPose(y > 0 ? 'pb_jump' : (t % 4 > 3.4 ? 'pb_cheer' : 'pb_stand'));
            this._heroAt(y);
        } else if (this._hs === 'sink') {
            u = Math.min(1, t / 0.45);
            this._heroPose('pb_stand');
            this._heroAt(D * u * u);
            if (u >= 1 && !this._started) { this._started = true; this.scene.startLevel(this.sel); return; }
        }
        if ((this._pt += dt) >= 0.9) {
            this._pt = 0;
            this._pf ^= 1;
            this.princess.setSpriteFrame(PRArt.frame(this.prFrames[this._pf]));
        }
    },

    _text: function (str, size, x, y, z, ax) {
        var t = new PRArt.Text(size, ax);
        t.setString(str);
        t.setPosition(x, y);
        this.addChild(t, z);
        return t;
    },

    // lưới 8 world x 4 màn: ô kim loại tán đinh (cam = mở, xanh = đã qua, đá xám = khoá), khung sáng = màn đang chọn
    _buildGrid: function () {
        var H = this.H, p = PRSave.get();
        var cw = this.cw, tw = this.tw, ch = 40, gx = this.gx, gy = H - 238;
        var ts = tw / PRArt.frame('ui_tile').getOriginalSize().width;
        this.cells = [];
        for (var w = 0; w < 8; w++) {
            this._text('W' + (w + 1), 13, gx + w * cw, gy + 30, 3);
            for (var l = 0; l < 4; l++) {
                // màn chưa làm (ngoài PRLevels.order) luôn khoá; cheat UNLOCK ALL mở hết màn đã có
                var idx = w * 4 + l, open = idx <= p.unlocked && idx < PRLevels.order.length, done = !!p.cleared[idx];
                var x = gx + w * cw, y = gy - l * ch;
                var t = PRArt.sprite(!open ? 'ui_tile_lock' : (done ? 'ui_tile_done' : 'ui_tile'));
                t.setScale(ts);
                t.setPosition(x, y);
                this.addChild(t, 3);
                if (open) this._text((w + 1) + '-' + (l + 1), 12, x, y + 1, 4);
                var sz = t.getContentSize();
                this.cells.push({ idx: idx, x: x, y: y, w: sz.width * ts, h: sz.height * ts, open: open, sp: t });
            }
        }
        this.selMark = PRArt.sprite('ui_tile_sel');
        this.selMark.setScale(ts * 1.12);
        this.addChild(this.selMark, 5);
        this.selMark.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 120), cc.fadeTo(0.45, 255))));
        this._select(this.sel);
    },

    _select: function (idx) {
        if (this.cells && idx !== this.sel && this._hs === 'idle') this._hop = 0.28;
        this.sel = idx;
        var c = this.cells[idx];
        this.selMark.setPosition(c.x, c.y);
        if (this.playLab) this.playLab.setString('PLAY ' + ((idx >> 2) + 1) + '-' + ((idx & 3) + 1));
    },

    // nút PLAY (tấm kim loại cam) giữa dải đất; STORY / MUSIC / SOUND = ô icon gạch ở hai góc dưới (tắt = xám)
    _buildButtons: function () {
        var W = this.W, H = this.H, p = PRSave.get();
        var play = PRArt.sprite('ui_bigbtn'), ps = 250 / play.getContentSize().width;
        play.setScale(ps);
        play.setPosition(W / 2, 54);
        this.addChild(play, 5);
        // chữ đặt giữa MẶT nút (không theo tâm ảnh: ảnh có gờ dưới tối) + bù glyph (nét chữ nằm 0..33 trong khung 38) —
        // anh 11/11: "Button Play x-y, text cho thấp xuống đúng giữa button" (bản cũ y 56 cao hơn mặt nút)
        this.playLab = this._text('PLAY', 20, W / 2, PRLobby.PLAY_TY, 6);
        this.btnPlay = { x: W / 2, y: 54, w: 250, h: play.getContentSize().height * ps };
        play.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.6, ps * 1.04), cc.scaleTo(0.6, ps))));

        var self = this, S = 48, SX = this._sideX;
        function icon(frame, x, on, cb) {
            var b = PRArt.sprite(frame);
            b.setScale(S / b.getContentSize().width);
            b.setPosition(x, 52);
            self.addChild(b, 5);
            var o = { x: x, y: 52, w: S, h: S, sp: b, cb: cb };
            self._iconOn(o, on);
            return o;
        }
        this.smalls = [
            icon('ui_ic_story', 48 + SX, true, function () { self.scene.playTrailer(); }),
            icon('ui_ic_music', W - 106 - SX, p.music, function (b) {
                var q = PRSave.get(); q.music = !q.music; PRSave.flush();
                self._iconOn(b, q.music);
                PRSound.music('', false);
                if (q.music) PRSound.music('m_title', true);
            }),
            icon('ui_ic_sound', W - 48 - SX, p.sfx, function (b) {
                var q = PRSave.get(); q.sfx = !q.sfx; PRSave.flush();
                self._iconOn(b, q.sfx);
            })
        ];
        this._text('TOP ' + this._pad(p.best), 12, 62 + SX, H - 16, 6, 0);
        // nút BACK góc trên trái như các game khác của portal (anh 12/11: "chưa có button về game menu, có popup xác nhận")
        // App "một game" trên iOS: không được rời game -> không dựng nút này, không có ô chạm (anh 11/12)
        if (!(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame())) {
            var bb = PRArt.sprite('ui9_back'), BS = 48;
            bb.setScale(BS / bb.getContentSize().width);
            bb.setPosition(30 + SX, H - 28);
            this.addChild(bb, 6);
            this.btnBack = bb;
            this.smalls.push({ x: 30 + SX, y: H - 28, w: BS + 8, h: BS + 8, sp: bb, cb: function () { self._exitPop(); } });
        }
        // cheat (chỉ gói test): MỘT nút icon góc trên phải mở bảng CHEATS (anh 12/11: "cho các option cheat vào 1 nút")
        if (PRCheat.on()) {
            var cb = PRArt.sprite('ui4_cheat'), CS = 44;
            cb.setScale(CS / cb.getContentSize().width);
            cb.setPosition(W - 30 - SX, H - 28);
            this.addChild(cb, 6);
            this.smalls.push({ x: W - 30 - SX, y: H - 28, w: CS + 8, h: CS + 8, sp: cb, cb: function () { self._cheatPop(); } });
        }
        this._select(this.sel);
    },

    /** Bảng CHEATS (cùng tấm bảng / nút như PAUSED): UNLOCK ALL mở hết màn đã có, GOD MODE bật / tắt bất tử (tên như PAUSED), CLOSE. */
    _cheatPop: function () {
        var self = this, W = this.W, H = this.H, cy = H / 2;
        var m = new cc.Node();
        m.addChild(new cc.LayerColor(cc.color(0, 0, 0, 150), W, H));
        var L = PRPlay._layout(H), panel = PRArt.sprite(L.panel), pk = L.ph / panel.getContentSize().height;
        panel.setScale(pk);
        panel.setPosition(W / 2, cy);
        m.addChild(panel);
        var t = new PRArt.Text(L.title);
        t.setString('CHEATS');
        t.setPosition(W / 2, cy + L.ph * 0.33);
        m.addChild(t);
        var items = [['UNLOCK ALL', L.orange, function () { PRCheat.unlockAll(); self.scene.toLobby(); }],
                     ['GOD MODE ' + (PRCheat.god() ? 'ON' : 'OFF'), L.blue, function (b) {
                         b.lab.setString('GOD MODE ' + (PRCheat.toggleGod() ? 'ON' : 'OFF'));
                     }],
                     ['CLOSE', L.blue, function () { self._cheatClose(); }]];
        var probe = new PRArt.Text(L.label);
        probe.setString('GOD MODE OFF');
        var fit = Math.min(1, L.room / probe.textWidth()), n = items.length, step = L.ph * 0.6 / n, top = cy + L.ph * 0.18;
        this.popBars = [];
        for (var i = 0; i < n; i++) {
            var by = top - i * step, bar = PRArt.sprite(items[i][1]), bs = L.bw / bar.getContentSize().width;
            var bh = Math.min(bar.getContentSize().height * bs, step - 16);
            bar.setScale(bs, bh / bar.getContentSize().height);
            bar.setPosition(W / 2, by);
            m.addChild(bar);
            var l = new PRArt.Text(L.label);
            l.setString(items[i][0]);
            if (fit < 1) l.setScale(l.getScale() * fit);
            l.setPosition(W / 2, by + 1);
            m.addChild(l);
            this.popBars.push({ x: W / 2, y: by, w: L.bw, h: bh + 6, cb: items[i][2], lab: l });
        }
        this.popBox = { x: W / 2, y: cy, w: panel.getContentSize().width * pk, h: L.ph };
        this.addChild(m, 30);
        this._pop = m;
    },

    _cheatClose: function () {
        if (this._pop) { this._pop.removeFromParent(true); this._pop = null; }
    },

    /** Popup "EXIT GAME?" (cùng tấm bảng / nút như PAUSED + Pipo vẫy tay ui9_pipo_bye): YES = về menu game portal, NO / chạm
     *  ngoài bảng / Back = đóng. Dùng chung cơ chế _pop với bảng CHEATS (nằm trên cùng, nuốt chạm). */
    _exitPop: function () {
        if (this._pop || this._leaving) return;
        var self = this, W = this.W, H = this.H, cy = H / 2;
        var m = new cc.Node();
        m.addChild(new cc.LayerColor(cc.color(0, 0, 0, 150), W, H));
        var L = PRPlay._layout(H), panel = PRArt.sprite(L.panel), pk = L.ph / panel.getContentSize().height;
        panel.setScale(pk);
        panel.setPosition(W / 2, cy);
        m.addChild(panel);
        var t = new PRArt.Text(L.title);
        t.setString('EXIT GAME?');
        var inner = panel.getContentSize().width * pk * PRPlay.PANEL_INNER;
        if (t.textWidth() > inner * 0.9) t.setScale(t.getScale() * inner * 0.9 / t.textWidth());
        t.setPosition(W / 2, cy + L.ph * 0.33);
        m.addChild(t);
        if (PRArt.frame('ui9_pipo_bye')) {
            var bye = PRArt.sprite('ui9_pipo_bye'), bh = L.ph * 0.3;
            bye.setScale(bh / bye.getContentSize().height);
            bye.setAnchorPoint(0.5, 0);
            bye.setPosition(W / 2, cy - L.ph * 0.1);
            m.addChild(bye);
        }
        var items = [['YES', L.orange, function () { self._cheatClose(); self._leaving = true; self.scene.exitGame(); }],
                     ['NO', L.blue, function () { self._cheatClose(); }]];
        var n = items.length, step = L.ph * 0.16, top = cy - L.ph * 0.18;
        this.popBars = [];
        for (var i = 0; i < n; i++) {
            var by = top - i * step, bar = PRArt.sprite(items[i][1]), bs = L.bw / bar.getContentSize().width;
            var bh2 = Math.min(bar.getContentSize().height * bs, step - 12);
            bar.setScale(bs, bh2 / bar.getContentSize().height);
            bar.setPosition(W / 2, by);
            m.addChild(bar);
            var l = new PRArt.Text(L.label);
            l.setString(items[i][0]);
            l.setPosition(W / 2, by + 1);
            m.addChild(l);
            this.popBars.push({ x: W / 2, y: by, w: L.bw, h: bh2 + 6, cb: items[i][2], lab: l });
        }
        this.popBox = { x: W / 2, y: cy, w: panel.getContentSize().width * pk, h: L.ph };
        this.addChild(m, 30);
        this._pop = m;
    },

    // bảng CHEATS đang mở: chạm nút trong bảng, chạm ra ngoài tấm bảng = đóng (như PAUSED)
    _popTap: function (p) {
        for (var i = 0; i < this.popBars.length; i++) {
            var b = this.popBars[i];
            if (this._in(b, p)) { PRSound.play('click'); b.cb(b); return; }
        }
        if (!this._in(this.popBox, p)) this._cheatClose();
    },

    _iconOn: function (b, on) {
        b.sp.setColor(on ? cc.color(255, 255, 255) : cc.color(105, 105, 115));
        b.sp.setOpacity(on ? 255 : 200);
    },

    _pad: function (v) { var s = '' + v; while (s.length < 6) s = '0' + s; return s; },

    _installTouch: function () {
        var self = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function (t) { self._tap(t.getLocation()); }
        }), this);
    },

    _in: function (b, p) { return Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.y - b.y) <= b.h / 2; },

    _tap: function (p) {
        if (this._leaving) return;
        if (this._pop) { this._popTap(p); return; }
        for (var i = 0; i < this.cells.length; i++) {
            var c = this.cells[i];
            if (this._in(c, p)) {
                if (!c.open) { PRSound.play('bump'); return; }
                if (c.idx === this.sel) { this._go(); return; }
                PRSound.play('select');
                this._select(c.idx);
                return;
            }
        }
        if (this._in(this.btnPlay, p)) { this._go(); return; }
        for (i = 0; i < this.smalls.length; i++) {
            if (this._in(this.smalls[i], p)) { PRSound.play('click'); this.smalls[i].cb(this.smalls[i]); return; }
        }
    },

    _go: function () {
        if (this._leaving) return;
        this._leaving = true;
        PRSound.play('pipe');
        PRSound.music('', false);
        // Pipo chui xuống ống (update) rồi vào màn; còn đang chui lên thì chui xuống từ chỗ đang đứng
        var dy = this.hero.getPosition().y - this.heroY;
        this._hs = 'sink';
        this._ht = this.heroDy < 0 ? 0.45 * Math.sqrt(Math.max(0, Math.min(1, dy / this.heroDy))) : 0;
    },

    onBack: function () {
        if (this._pop) { this._cheatClose(); return; }                    // bảng CHEATS / EXIT GAME? đang mở: đóng trước
        if (this._leaving) return;
        this._exitPop();
    }
});

PRLobby.PLAY_TY = 53.5;     // y chữ PLAY x-y: mặt nút ui_bigbtn (y 54) cao hơn tâm ảnh ~1 đv, glyph cao hơn tâm khung ~1,9 đv
PRLobby.ROOF = 36;          // goal_castle v9 (320x265, plumber-art/v9_castle): mái tháp sau răng cưa cách đỉnh ảnh 36 px
PRLobby.PRINCESS_H = 0.88;  // công chúa sảnh cao 0,88 Pipo lớn của sảnh
PRLobby.LAST = 31;          // 8-4: qua rồi thì công chúa vẫy tay mừng
