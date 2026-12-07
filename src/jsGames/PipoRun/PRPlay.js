// FILE: src/jsGames/PipoRun/PRPlay.js
/**
 * PRPlay — một lượt chơi trên engine mới (PRWorld): chạy engine 60 khung / giây (bước cố định, tối đa 3 khung bù mỗi lần
 * vẽ), vẽ PRView, nhận nút từ PRPad, phát tiếng qua PRSound.onEvents, phủ thẻ trung gian (WORLD x-y + số mạng, TIME UP,
 * GAME OVER), lời cảm ơn cuối lâu đài, menu tạm dừng. Tiến độ: tới màn nào mở khoá màn đó (PRSave.reach), qua màn thì
 * ghi đã qua. Đệm nhảy / nhảy trễ nằm trong engine (PRFeel.JUMP_BUF / COYOTE); cần đẩy kịch vành tự chạy mà không bắn.
 *
 * Luồng lượt (this._ph): 'card' thẻ WORLD x-y trên nền đen CARD_F khung -> 'play' -> engine báo result:
 *   'dead' / 'timeup' -> trừ mạng -> còn mạng: thẻ rồi chơi lại màn (từ điểm hồi sinh nếu đã qua) / hết: thẻ GAME OVER
 *   OVER_WAIT khung rồi bảng CONTINUE / BACK TO MAP; 'clear' -> (lâu đài: lời cảm ơn MSG_F khung) -> màn sau;
 *   'warp' (ống tắt có nhãn số màn) -> màn đích.
 *
 * Quảng cáo (PRAds, cùng chính sách Dragon Castle, anh duyệt 29/10) chỉ ở chỗ nghỉ, engine giữ bằng cờ _adHold (KHÔNG
 * cc.director.pause: đồng hồ 15 s + afterAd chạy trên scheduler của director, pause là kẹt):
 *  - qua màn (màn đen chuyển cảnh, trước thẻ WORLD x-y): 'stage_clear' mỗi AD_EVERY màn, qua lâu đài 'world_clear'.
 *    Chỉ chèn SAU KHI hiệu ứng qua màn chạy xong (pháo hoa / xu phun / hoa giấy + lời cảm ơn: engine báo 'clear' lúc
 *    hiệu ứng tàn), anh 13/11 "sau khi hiệu ứng kết thúc (kết thúc màn chơi đó hoàn toàn) thì bật interstitial".
 *  - GAME OVER: CONTINUE = rewarded (không có hàng thì miễn phí), tối đa MAX_CONT lần / lượt, chơi lại đúng màn vừa chết
 *    với 3 mạng; BACK TO MAP = 'game_over'.
 *  - QUIT TO MAP trong tạm dừng = 'quit'.
 *  Không chèn giữa màn, lúc chết còn mạng, lúc bấm PLAY. Không banner.
 */
var PRPlay = cc.Layer.extend({
    ctor: function (scene, idx, conts) {
        this._super();
        this.scene = scene;
        this.idx = idx;
        this._conts = conts || 0;
        this._adHold = false;
        this._clearN = 0;
        this._overUi = null; this._overMode = '';
        this._leaving = false;
        this._gone = false;
        var ws = cc.winSize;
        this.W = ws.width; this.H = ws.height;
        this.wd = new PRWorld();
        this.wd.setGod(PRCheat.god());
        this.view = new PRView(this.wd, this.W, this.H);
        this.addChild(this.view, 0);
        var self = this;
        this.pad = new PRPad(this.W, this.H, this.view.BAND, function () { self.togglePause(); });
        this.addChild(this.pad, 5);
        this.view.pad = this.pad;
        this._buildCard();
        this._buildMsg();
        PRSound.newGame();
        this.wd.lives = 2;
        this._acc = 0;
        this._paused = false;
        this._done = false;
        this._keys = 0;
        this._installKeys();
        this._begin(idx, -1);
        this.scheduleUpdate();
        PRSave.get().last = idx;
        PRSave.get().runs++;
        PRSave.flush();
        if (PRCheat.god()) {
            var g = new PRArt.Text(11);
            g.setString('INVINCIBLE');
            g.tint(255, 120, 120);
            g.setPosition(this.W / 2, this.H - 52);
            this.addChild(g, 6);
        }
    },

    /** Vào màn idx từ cột entry (-1 = đầu màn): thẻ WORLD x-y trước. */
    _begin: function (idx, entry) {
        this.idx = idx;
        this._entry = entry;
        this._ph = 'card'; this._phF = 0;
        this._showCard('lives');
        this.pad.showHud(false);
        this.view.render(true);
        PRSound.newLevel();
        PRSave.reach(idx);
    },

    _key: function () { return PRLevels.order[this.idx]; },

    // ------------------------------------------------------------ thẻ trung gian
    _buildCard: function () {
        var c = new cc.Node();
        c.setVisible(false);
        this.addChild(c, 8);
        this.card = c;
        this.cardWorld = new PRArt.Text(22);
        this.cardWorld.setString('WORLD 1-1');
        this.cardWorld.setPosition(this.W / 2, this.H / 2 + 50);
        c.addChild(this.cardWorld);
        // tên vùng + một dòng chuyện (giai đoạn 2, 13/11): mỗi world một vùng, thuộc hạ vua rùa giữ một mảnh bản đồ
        this.cardZone = new PRArt.Text(13);
        this.cardZone.setPosition(this.W / 2, this.H / 2 + 22);
        c.addChild(this.cardZone);
        var icon = PRArt.sprite('pb_stand');
        icon.setScale(0.5);
        icon.setPosition(this.W / 2 - 50, this.H / 2 - 20);
        c.addChild(icon);
        this.cardIcon = icon;
        this.cardLives = new PRArt.Text(19, 0);
        this.cardLives.setString('x 3');
        this.cardLives.setPosition(this.W / 2 - 14, this.H / 2 - 20);
        c.addChild(this.cardLives);
        this.cardBig = new PRArt.Text(26);
        this.cardBig.setString('GAME OVER');
        this.cardBig.setPosition(this.W / 2, this.H / 2);
        c.addChild(this.cardBig);
    },

    _showCard: function (mode) {
        if (this._cardMode === mode) return;
        this._cardMode = mode;
        if (!mode) { this.card.setVisible(false); return; }
        this.card.setVisible(true);
        var lives = mode === 'lives';
        this.cardWorld.setVisible(lives);
        this.cardZone.setVisible(lives);
        this.cardIcon.setVisible(lives);
        this.cardLives.setVisible(lives);
        this.cardBig.setVisible(!lives);
        if (lives) {
            this.cardWorld.setString('WORLD ' + this._key());
            var z = PRPlay.ZONES[(this.idx >> 2) & 7], lv = this.idx & 3;
            this.cardZone.setString(lv === 3 ? z[1] : z[0]);
            this.cardLives.setString('x ' + (this.wd.lives + 1));
        } else this.cardBig.setString(mode === 'timeup' ? 'TIME UP' : 'GAME OVER');
    },

    // ------------------------------------------------------------ lời cảm ơn cuối lâu đài
    _buildMsg: function () {
        this.msg1 = new PRArt.Text(17);
        this.msg1.setString('HOORAY, PIPO!');
        this.msg1.setPosition(this.W / 2, this.H - 92);
        this.addChild(this.msg1, 7);
        this.msg2 = new PRArt.Text(14);
        this.msg2.setPosition(this.W / 2, this.H - 132);
        this.addChild(this.msg2, 7);
        this.msg3 = new PRArt.Text(14);
        this.msg3.setPosition(this.W / 2, this.H - 162);
        this.addChild(this.msg3, 7);
        this._msg(0);
    },

    _msg: function (n) {
        var last = this.idx >= PRLevels.order.length - 1;
        this.msg1.setVisible(n >= 1);
        this.msg2.setVisible(n >= 2);
        this.msg3.setVisible(n >= 3);
        // lời riêng của Pipo (12/11: bỏ câu thoại sát nguyên văn game gốc)
        this.msg2.setString(last ? 'THE PRINCESS IS FREE!' : 'THE TURTLE KING FLED');
        this.msg3.setString(last ? 'THE WATER KINGDOM IS SAVED!' : 'TO THE NEXT CASTLE!');
    },

    // ------------------------------------------------------------ bàn phím (máy có bàn phím / giả lập)
    _installKeys: function () {
        var self = this, map = {};
        map[cc.KEY.left] = 2; map[cc.KEY.right] = 1; map[cc.KEY.up] = 8; map[cc.KEY.down] = 4;
        map[cc.KEY.z] = 0x40; map[cc.KEY.x] = 0x80; map[cc.KEY.space] = 0x80;
        if (cc.KEY.a !== undefined) { map[cc.KEY.a] = 2; map[cc.KEY.d] = 1; map[cc.KEY.w] = 8; map[cc.KEY.s] = 4; }
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (code) { if (map[code]) self._keys |= map[code]; },
            onKeyReleased: function (code) { if (map[code]) self._keys &= ~map[code]; }
        }), this);
    },

    // ------------------------------------------------------------ mỗi khung
    update: function (dt) {
        if (this._paused || this._done || this._adHold) return;
        this._acc += Math.min(dt, 0.1);
        var steps = 0, t0 = Date.now();
        while (this._acc >= PRPlay.STEP && steps < 3) {
            this._acc -= PRPlay.STEP;
            steps++;
            if (this._ph !== 'play') { if (this._phase()) return; continue; }
            if (this.view.hitStop > 0) { this.view.hitStop--; continue; }
            try {
                this.wd.frame(this._input());
            } catch (e) {
                cc.log('PipoRun engine: ' + e + (e.stack ? '\n' + e.stack : ''));
                this._done = true;
                this.scene.toLobby();
                return;
            }
            this.view.step();
            PRSound.onEvents(this.wd);
            PRSound.update();
            if (this.wd.areaName === this._mainName && this.wd.p.x > this._checkX && this._checkC < 0) this._checkC = this._checkCol;
            if (this.wd.mode === 'done' && this._result()) return;
        }
        if (steps === 0) return;
        if (this._acc > PRPlay.STEP * 3) this._acc = 0;
        var t1 = Date.now();
        if (this._ph === 'play' || this._ph === 'msg') this.view.render(false);
        var pf = this._perf || (this._perf = { n: 0, core: 0, draw: 0, steps: 0, t: Date.now() });
        pf.n++; pf.steps += steps; pf.core += t1 - t0; pf.draw += Date.now() - t1;
        if (pf.n >= 600) {
            cc.log('PipoRun perf: ' + (pf.steps / ((Date.now() - pf.t) / 1000)).toFixed(1) + ' khung/s, loi ' +
                   (pf.core / pf.steps).toFixed(2) + ' ms/khung, ve ' + (pf.draw / pf.n).toFixed(2) + ' ms');
            this._perf = null;
        }
        this.pad.tick();
        this._hud();
    },

    /** Giai đoạn ngoài lúc chơi (thẻ, lời cảm ơn, GAME OVER). true = đã rời màn chơi. */
    _phase: function () {
        this._phF++;
        if (this._ph === 'card') {
            if (this._phF >= PRPlay.CARD_F) {
                this._showCard(null);
                this.pad.showHud(true);
                this._ph = 'play';
                var key = this._key();
                this.wd.startLevel(key, this._entry);
                var main = PRLevels.levels[key].areas[0];
                this._mainName = main.name;
                this._checkCol = main.check || Math.floor(main.w / 2);
                this._checkX = main.check < 0 ? 1e9 : this._checkCol * 16;      // lâu đài: không có điểm hồi sinh
                this._checkC = this._entry >= 0 ? this._entry : -1;
                PRSound.onEvents(this.wd);
                this.view.render(false);
            }
        } else if (this._ph === 'msg') {
            this.wd.frame(0);
            this.view.step();
            PRSound.onEvents(this.wd);
            this.view.render(false);
            this._msg(this._phF > 40 ? (this._phF > 100 ? 3 : 2) : 1);
            // hoa giấy rơi hết rồi mới sang màn / chèn quảng cáo (anh 13/11 "sau khi hiệu ứng kết thúc thì bật interstitial"),
            // chờ thêm tối đa MSG_FX_MAX khung
            if (this._phF >= PRPlay.MSG_F && (!this.view.fxBusy() || this._phF >= PRPlay.MSG_F + PRPlay.MSG_FX_MAX)) {
                this._msg(0); return this._next(this.idx + 1);
            }
        } else if (this._ph === 'timeup') {
            if (this._phF >= PRPlay.CARD_F) this._lose();
        } else if (this._ph === 'over') {
            if (this._phF >= PRPlay.OVER_WAIT) { this._showOver(); return true; }
        }
        return false;
    },

    /** Engine xong một lượt (mode 'done'). */
    _result: function () {
        var r = this.wd.result;
        if (r === 'clear') {
            PRSave.clear(this.idx);
            if ((this.idx & 3) === 3) { this._ph = 'msg'; this._phF = 0; return false; }
            return this._next(this.idx + 1);
        }
        if (r === 'warp') {
            var to = PRLevels.order.indexOf(this.wd.next);
            PRSave.clear(this.idx);
            return this._next(to >= 0 ? to : this.idx + 1);
        }
        if (r === 'timeup') { this._ph = 'timeup'; this._phF = 0; this._showCard('timeup'); this.pad.showHud(false); this.view.render(true); return false; }
        this._lose();
        return false;
    },

    _lose: function () {
        var wd = this.wd;
        wd.lives--;
        if (wd.lives < 0) {
            this._ph = 'over'; this._phF = 0;
            this._showCard('over');
            this.pad.showHud(false);
            this.view.render(true);
            PRSound.gameOver();
            return;
        }
        wd.p.size = 0; wd.p.fire = false; wd.p.star = 0;
        this._begin(this.idx, this._checkC);
    },

    /** Sang màn to (qua màn / ống tắt); hết màn đã làm thì về sảnh. */
    _next: function (to) {
        var castle = (this.idx & 3) === 3;
        if (to >= PRLevels.order.length) { this._won = true; this._finish(); return true; }
        this._showCard(null);
        this.view.render(true);
        var self = this;
        this._clearN++;
        if (castle || this._clearN >= PRPlay.AD_EVERY) {
            this._adHold = true;
            this.pad.reset();
            PRSound.pause(true);
            var shown = PRAds.interstitial(castle ? 'world_clear' : 'stage_clear', function () {
                if (self._gone) return;
                self._adHold = false;
                self._acc = 0;
                PRSound.pause(false);
                self._begin(to, -1);
            });
            if (shown) this._clearN = 0;
            if (this._adHold) return true;
        }
        this._begin(to, -1);
        return false;
    },

    /** Nút của khung engine sắp chạy; cần vừa vào vùng tự chạy thì coi B như đã giữ (không bắn bóng nước). */
    _input: function () {
        var pad = this.pad, inp = pad.bits | this._keys, p = this.wd.p;
        if (pad.bGap) { pad.bGap = 0; inp &= ~0x40; }
        if (pad.autoB) p.prevIn |= 0x40;
        return inp;
    },

    // so số, chỉ ghép chuỗi khi đổi (ghép 4 dòng mỗi khung là rác liên tục)
    _hud: function () {
        var wd = this.wd, p = this.pad, h = this._hv || (this._hv = [-1, -1, '', -1]), v;
        v = wd.score;
        if (v !== h[0]) { h[0] = v; p.setHud('s', p.hScore, 'SCORE ' + ('00000' + v).slice(-6)); }
        v = wd.coins;
        if (v !== h[1]) { h[1] = v; p.setHud('c', p.hCoins, 'COINS x' + (v < 10 ? '0' : '') + v); }
        v = this._key();
        if (v !== h[2]) { h[2] = v; p.setHud('w', p.hWorld, 'WORLD ' + v); }
        v = wd.time;
        if (v !== h[3]) { h[3] = v; p.setHud('t', p.hTime, 'TIME ' + ('00' + v).slice(-3)); }
    },

    // ------------------------------------------------------------ GAME OVER: CONTINUE (rewarded) / BACK TO MAP
    _showOver: function () {
        if (this._overUi) return;
        this._adHold = true;
        this._overMode = 'over';
        this._showCard(null);
        this.pad.reset();
        this.pad.showHud(false);
        var self = this, W = this.W, H = this.H, cy = H / 2, canCont = this._conts < PRPlay.MAX_CONT;
        var m = new cc.Node();
        m.addChild(new cc.LayerColor(cc.color(0, 0, 0, 150), W, H));
        var L = PRPlay._layout(H), panel = PRArt.sprite(L.panel), pk = L.ph / panel.getContentSize().height;
        panel.setScale(pk);
        panel.setPosition(W / 2, cy);
        m.addChild(panel);
        var inner = panel.getContentSize().width * pk * PRPlay.PANEL_INNER;   // bề ngang lòng tấm (trừ viền)
        var t = new PRArt.Text(L.title);
        t.setString('GAME OVER');
        t.setPosition(W / 2, cy + L.ph * 0.33);
        m.addChild(t);
        var sc = new PRArt.Text(L.label - 1);
        sc.setString('SCORE ' + ('00000' + this.wd.score).slice(-6));
        sc.setPosition(W / 2, cy + L.ph * 0.21);
        m.addChild(sc);
        var video = canCont && PRAds.rewardReady();
        var items = [], bars = [];
        var probe = new PRArt.Text(L.label);
        probe.setString('BACK TO MAP');
        var fitAll = Math.min(1, L.room / probe.textWidth());
        if (canCont) items.push(['CONTINUE', function () { self._continue(); }, L.orange, cy + L.ph * 0.04, video]);
        items.push(['BACK TO MAP', function () { self._leave('game_over'); }, L.blue, canCont ? cy - L.ph * 0.23 : cy - L.ph * 0.02, false]);
        for (var i = 0; i < items.length; i++) {
            var bar = PRArt.sprite(items[i][2]), bs = L.bw / bar.getContentSize().width;
            bar.setScale(bs);
            bar.setPosition(W / 2, items[i][3]);
            m.addChild(bar);
            bars.push({ x: W / 2, y: items[i][3], w: L.bw, h: bar.getContentSize().height * bs });
            var l = new PRArt.Text(L.label);
            l.setString(items[i][0]);
            var lx = W / 2;
            // CONTINUE bằng video: icon máy quay TRƯỚC chữ (anh 11/11), cả cụm căn giữa thanh; icon ô vuông đen-trắng
            // cao 0,7 nút (anh 12/11 "to và nổi hơn")
            var fit = fitAll;
            if (items[i][4] && PRArt.frame(PRPlay.VIDEO_ICON)) {
                var ic = PRArt.sprite(PRPlay.VIDEO_ICON), cs = ic.getContentSize(), isz = Math.round(bars[i].h * 0.7), gap = 8;
                var iw = isz * cs.width / cs.height, tw = l.textWidth(), total = iw + gap + tw;
                fit = Math.min(fitAll, L.room / total);
                isz *= fit; iw *= fit; gap *= fit; tw *= fit; total *= fit;
                ic.setScale(isz / cs.height);
                ic.setPosition(W / 2 - total / 2 + iw / 2, items[i][3] + 1);
                lx = W / 2 - total / 2 + iw + gap + tw / 2;
                m.addChild(ic);
            }
            if (fit < 1) l.setScale(l.getScale() * fit);
            l.setPosition(lx, items[i][3] + 1);
            m.addChild(l);
        }
        if (canCont) {
            var left = PRPlay.MAX_CONT - this._conts;
            var hint = new PRArt.Text(11);
            hint.setString(left + (left > 1 ? ' CONTINUES LEFT' : ' CONTINUE LEFT'));
            // chữ gợi ý không được tràn ra hai mép tấm (anh 11/11: "đang hơi dài và tràn đè vào 2 biên trái phải")
            if (hint.textWidth() > inner) hint.setScale(inner / hint.textWidth());
            // ngay sát dưới nút CONTINUE: chữ giải thích cho nút đó (anh 12/11), không lơ lửng giữa hai nút
            hint.setPosition(W / 2, bars[0].y - bars[0].h / 2 - 5 - 6);
            m.addChild(hint);
        }
        var lis = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function (tc) {
                if (self._overMode !== 'over') return;
                var p = tc.getLocation();
                for (var k = 0; k < bars.length; k++) {
                    var b = bars[k];
                    if (Math.abs(p.y - b.y) <= b.h / 2 + 3 && Math.abs(p.x - b.x) <= b.w / 2) { PRSound.play('click'); items[k][1](); return; }
                }
            }
        });
        cc.eventManager.addListener(lis, m);
        this.addChild(m, 20);
        this._overUi = m;
    },

    _continue: function () {
        if (this._overMode !== 'over') return;
        var self = this;
        var go = function () {
            if (self._gone || self._done) return;
            self._done = true;
            PRSave.score(self.wd.score);
            self.scene.startLevel(self.idx, self._conts + 1);
        };
        if (!PRAds.rewardReady()) { go(); return; }
        this._overMode = 'ad';
        PRSound.stopAll();
        PRAds.rewarded(function (ok) {
            if (self._gone) return;
            if (ok) go();
            else self._overMode = 'over';
        });
    },

    _leave: function (pos) {
        if (this._leaving || this._done) return;
        this._leaving = true;
        this._adHold = true;
        this._overMode = 'leaving';
        if (this._pauseMenu) { this._pauseMenu.removeFromParent(true); this._pauseMenu = null; }
        this._paused = false;
        PRSound.stopAll();
        var self = this;
        PRAds.interstitial(pos, function () { if (!self._gone) self._finish(); });
    },

    _finish: function () {
        if (this._done) return;
        this._done = true;
        PRSave.score(this.wd.score);
        PRSound.stopAll();
        this.scene.toLobby(this._won);
    },

    // ------------------------------------------------------------ tạm dừng
    togglePause: function () {
        if (this._done || this._adHold || this._ph !== 'play') return;
        if (this._paused) { this._closePause(); return; }
        this._paused = true;
        this.pad.reset();
        PRSound.play('pause');
        PRSound.pause(true);
        var self = this, W = this.W, H = this.H;
        var m = new cc.Node();
        m.addChild(new cc.LayerColor(cc.color(0, 0, 0, 150), W, H));
        var cy = H / 2;
        var L = PRPlay._layout(H), panel = PRArt.sprite(L.panel), pk = L.ph / panel.getContentSize().height;
        panel.setScale(pk);
        panel.setPosition(W / 2, cy);
        m.addChild(panel);
        var pw = panel.getContentSize().width * pk, ph = L.ph;
        var t = new PRArt.Text(L.title);
        t.setString('PAUSED');
        t.setPosition(W / 2, cy + ph * 0.33);
        m.addChild(t);
        var cheat = PRCheat.on();
        var items = [['RESUME', function () { self._closePause(); }, L.orange],
                     ['MUSIC ' + (PRSave.get().music ? 'ON' : 'OFF'), null, L.blue],
                     ['SOUND ' + (PRSave.get().sfx ? 'ON' : 'OFF'), null, L.blue],
                     ['VIBRATE ' + (PRSave.get().vib !== false ? 'ON' : 'OFF'), null, L.blue],
                     ['QUIT TO MAP', function () { self._leave('quit'); }, L.blue]];
        if (cheat) items.splice(4, 0, ['GOD MODE ' + (PRCheat.god() ? 'ON' : 'OFF'), null, L.blue]);
        // nút dày + cách đều trong lòng bảng (anh 12/11: "cho cao hơn nhìn cho thoáng và chữ dễ đọc")
        var n = items.length, span = ph * 0.66, step = span / n, top = cy + ph * 0.25 - step / 2, labels = [], bars = [];
        // mọi chữ một cỡ: co theo dòng dài nhất có thể có (kể cả lúc bật / tắt), không đè 2 đinh tán
        var probe = new PRArt.Text(L.label);
        probe.setString(cheat ? 'GOD MODE OFF' : 'VIBRATE OFF');
        var fitAll = Math.min(1, L.room / probe.textWidth());
        for (var i = 0; i < n; i++) {
            var by = top - i * step;
            var bar = PRArt.sprite(items[i][2]), bs = L.bw / bar.getContentSize().width;
            var bh = Math.min(bar.getContentSize().height * bs, step - 10);
            bar.setScale(bs, bh / bar.getContentSize().height);
            bar.setPosition(W / 2, by);
            m.addChild(bar);
            bars.push({ x: W / 2, y: by, w: L.bw, h: bh });
            var l = new PRArt.Text(L.label);
            l.setString(items[i][0]);
            if (fitAll < 1) l.setScale(l.getScale() * fitAll);
            l.setPosition(W / 2, by + 1);
            m.addChild(l);
            labels.push(l);
        }
        items[1][1] = function () {
            var p = PRSave.get(); p.music = !p.music; PRSave.flush();
            labels[1].setString('MUSIC ' + (p.music ? 'ON' : 'OFF'));
            PRSound.setMusic(p.music);            // bật lại: nhạc chạy lại khi đóng bảng
        };
        items[2][1] = function () {
            var p = PRSave.get(); p.sfx = !p.sfx; PRSave.flush();
            labels[2].setString('SOUND ' + (p.sfx ? 'ON' : 'OFF'));
        };
        items[3][1] = function () {
            var p = PRSave.get(); p.vib = p.vib === false; PRSave.flush();
            labels[3].setString('VIBRATE ' + (p.vib ? 'ON' : 'OFF'));
            if (p.vib) { try { if (cc.Device && cc.Device.vibrate) cc.Device.vibrate(0.04); } catch (e) { } }
        };
        if (cheat) items[4][1] = function () {
            var on = PRCheat.toggleGod();
            self.wd.setGod(on);
            labels[4].setString('GOD MODE ' + (on ? 'ON' : 'OFF'));
        };
        var lis = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function (tc) {
                var p = tc.getLocation();
                for (var k = 0; k < bars.length; k++) {
                    var b = bars[k];
                    if (Math.abs(p.y - b.y) <= b.h / 2 + 3 && Math.abs(p.x - b.x) <= b.w / 2) { PRSound.play('click'); items[k][1](); return; }
                }
                // chạm ra ngoài tấm bảng = chơi tiếp (anh 11/11)
                if (Math.abs(p.x - W / 2) > pw / 2 || Math.abs(p.y - cy) > ph / 2) self._closePause();
            }
        });
        cc.eventManager.addListener(lis, m);
        this.addChild(m, 20);
        this._pauseMenu = m;
    },

    _closePause: function () {
        if (this._pauseMenu) { this._pauseMenu.removeFromParent(true); this._pauseMenu = null; }
        this._paused = false;
        this._acc = 0;
        PRSound.pause(false);
    },

    onBack: function () {
        if (this._overUi) { if (this._overMode === 'over') this._leave('game_over'); return; }
        if (this._adHold) return;
        this.togglePause();
    },

    onExit: function () {
        this._gone = true;
        this.unscheduleUpdate();
        this._super();
    }
});

PRPlay.STEP = 1 / 60;
// thẻ màn: [tên vùng (màn x-1..x-3), tên lâu đài (x-4)] — câu chuyện 8 vùng ở docs/GAMES/PipoRun.md (giai đoạn 2)
PRPlay.ZONES = [['GREEN MEADOW', 'GREY STONE KEEP'], ['SUNNY BEACH', 'SUNKEN MOSS CASTLE'], ['NIGHT FOREST', 'HAUNTED CASTLE'],
    ['AUTUMN CANYON', 'DESERT TOMB'], ['SNOWFIELD - ICE!', 'FROZEN ICE CASTLE'], ['HAUNTED SWAMP', 'VOLCANO FORTRESS'],
    ['SCORCHING DESERT', 'IRON MACHINE FORTRESS'], ['VOLCANIC WASTELAND', 'BLACK LAVA CITADEL']];
PRPlay.CARD_F = 150;       // thẻ WORLD x-y / TIME UP (khung)
PRPlay.MSG_F = 300;        // lời cảm ơn cuối lâu đài
PRPlay.MSG_FX_MAX = 120;   // ... chờ thêm cho hoa giấy rơi hết (khung)
PRPlay.AD_EVERY = 1;       // chèn khi qua màn: mỗi màn (anh 13/11; trước 2), tần suất do portal canShowAdInGame chặn
PRPlay.MAX_CONT = 2;       // CONTINUE mỗi lượt
PRPlay.OVER_WAIT = 150;    // khung thẻ GAME OVER + nhạc trước khi mở bảng
PRPlay.PANEL_INNER = 0.8;  // phần lòng tấm ui_panel đặt chữ được (trừ viền cam tán đinh)
/** Cỡ bảng popup theo cao màn: bảng cao ui2_panel (Codex 12/11) + nút dày 5:1 (bộ ui_panel cũ đã gỡ khỏi atlas 13/11). */
PRPlay._layout = function (H) {
    var ph = Math.min(450, H - 36), k = ph / 450;
    return {
        panel: 'ui2_panel', orange: 'ui2_bar_orange', blue: 'ui2_bar_blue', ph: ph,
        bw: Math.round(268 * k), title: Math.round(27 * k), label: Math.max(13, Math.round(18 * k)),
        room: Math.round(268 * k * 0.64)      // bề ngang chữ được dùng trong nút (trừ 2 đinh tán)
    };
};
PRPlay.VIDEO_ICON = 'ui3_video';       // ô vuông đen-trắng Codex (anh 12/11: "to và nổi hơn"), 0,7 cao nút
