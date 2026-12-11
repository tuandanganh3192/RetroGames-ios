// FILE: src/jsGames/DragonCastle/DCPlay.js
/**
 * DCPlay — man choi: chien dich cua sim (DCSim.campaign: the STAGE -> choi -> chet / qua man -> GAME OVER / ban do Round
 * -> ket thuc), the gioi buoc co dinh 60 tick/s (DCSim.step), ve bang DCView, HUD + nut theo mockup da duyet.
 *
 * Bo cuc (ngang, cao 500): thanh HUD cao 68/900 man, san 13 hang o chiem phan con lai, giua man; khung nhin luon 15 x 13
 * o (man cuon 31 x 13 / 15 x 25 cuon theo hiep si). Hai dai ben canh = tam canh theme (side_<theme>.webp) ve DE LEN tren
 * lop the gioi nen phan san cuon ra ngoai bi che, khong can ClippingNode. D-pad dai trai, bom + kich no dai phai.
 * Nhip giu nhu ban 3D (app/flow.ts HOLD_SECONDS): the STAGE 2,4 s, chet 2,6 s, qua man 3,2 s; sim van chay trong luc
 * giu (bom cua hiep si da chet van no, van tinh diem). Quang cao (DCAds, van tan suat Java ~60 s + luot mien phi dau):
 *  - chen (interstitial) o cho nghi: het STAGE CLEAR! truoc the man sau ('stage_clear'), qua boss Round truoc ban do
 *    ('round_clear'), bam END o GAME OVER ('game_over'), bam HOME trong tam dung ('quit'). KHONG chen ngay giay vua
 *    thua (#436: doi sang cu bam), KHONG chen truoc phim ket (qua 8-8), khong chen khi chet con mang (the STAGE lai);
 *  - co thuong (rewarded), nguoi choi tu bam, chi hien khi co hang: CONTINUE o GAME OVER; tren the STAGE: "START WITH
 *    FIRE SUIT" o man boss (ao lua SUIT_SECONDS giay luc vao man) va "KEEP POWER-UPS" sau khi chet mat do (sim chi giu
 *    BOMB UP + FIRE UP khi chet: items.carryOnDeath; xem xong tra lai ca giay / remote / bomb pass / wall pass). The co
 *    nut thi dung CARD_OFFER giay cho kip bam, cham ra ngoai van bo qua. Xem CONTINUE thi khong chen them quang cao.
 * Cam giac danh (dung bang render/vfx/eventFx.ts cua ban 3D): rung camera theo "trauma" (bom no 0,14 + 0,035 x lua,
 * chet 0,35, trung boss 0,25, boss chet 0,6, het gio 0,3...), moi qua no hat camera xuong 0,15 o roi bat ve 0,2 s, qua thu
 * 3 cua mot chuoi no 0,25 o + dung hinh 0,06 s; dung hinh (hitstop) khi giet quai 0,05 s, chet / trung boss 0,08 s.
 */
var DCPlay = cc.Node.extend({
    ctor: function (scene, camp) {
        this._super();
        this.scene = scene;
        this.camp = camp;
        var ws = cc.director.getWinSize();
        var W = ws.width, H = ws.height, hud = Math.round(H * 68 / 900);
        var T = (H - hud) / 13;
        var x0 = (W - 15 * T) / 2;
        var band = Math.max(x0, 70);
        // iOS ngang: joystick / bom / kich no dat giua phan dai CON LAI sau le tai tho + goc bo SX (DCUi.safeX, ca hai ben).
        // Android SX = 0 -> bi = band, toa do y nhu cu.
        var SX = DCUi.safeX(), bi = Math.max(band - SX, band * 0.5);
        this.L = {
            W: W, H: H, hud: hud, T: T, x0: x0, top: H - hud, safeX: SX,
            pad: { x: SX + bi / 2 + (x0 < 70 ? 6 : 0), y: H * 0.21, r: Math.min(69, bi * 0.42) },
            bomb: { x: W - SX - bi / 2 - (x0 < 70 ? 6 : 0), y: H * 0.222, r: Math.min(55, bi * 0.34) },
            det: { x: W - SX - bi / 2 - Math.min(39, bi * 0.22), y: H * 0.42, r: Math.min(27, bi * 0.17) }
        };
        this.view = new DCView(T);
        this.addChild(this.view, 0);
        this.sides = new cc.Node();
        this.addChild(this.sides, 5);
        this.hud = new DCHud(this.L, this.pauseGame.bind(this));
        this.addChild(this.hud, 20);
        this.pad = new DCPad(this.L);
        this.addChild(this.pad, 21);
        this.ui = new cc.Node();
        this.addChild(this.ui, 40);
        this.mode = 'none';
        this._acc = 0;
        this._cam = { x: 0, z: 0 };
        this._shx = 0; this._shy = 0; this._trauma = 0; this._stop = 0; this._kick = null;
        this._theme = '';
        this._combo = {};
        DCCheat.install();
        this.scheduleUpdate();
        var self = this;
        var evHide = cc.game && cc.game.EVENT_HIDE ? cc.game.EVENT_HIDE : 'game_on_hide';
        this._hide = cc.eventManager.addCustomListener(evHide, function () {
            if (self.mode === 'play') self.pauseGame();
        });
        this.showCard();
    },

    onExit: function () {
        this._gone = true;
        if (this._theme) DCArt.release('side_' + this._theme + '.webp');
        if (this._hide) cc.eventManager.removeListener(this._hide);
        this._hide = null;
        this.unscheduleUpdate();
        this._super();
    },

    // ------------------------------------------------------------------ helpers
    round: function () { return +String(this.camp.stageId).split('-')[0]; },

    _clearUi: function () {
        this.ui.removeAllChildren(true);
        this._overlay = null;
        this._banner = null;
        this._panel = null;
        this._exitMark = null;
        // lop phu ha boss nam trong ui: go cung thi bo tham chieu (goi tiep node da go = Invalid Native Object)
        this._bossWin = null;
        this._slow = 0;
    },

    /**
     * Dong chu nho noi ngay duoi HUD (GO!, HURRY UP!, huong dan REMOTE): phong vao, giu `hold` giay roi mo. Chi tao mot
     * lan moi lan goi (action cocos), khong ve lai moi khung.
     */
    _hint: function (text, rgb, size, hold, y) {
        var L = this.L, lb = DCArt.label(text, size || 24, { color: rgb || [255, 255, 255] });
        lb.setPosition(L.W / 2, y === undefined ? L.top - 46 : y);
        lb.setScale(lb.getScale() * 0.4);
        var k = lb.getScale() / 0.4;
        this.ui.addChild(lb, 4);
        lb.runAction(cc.sequence(cc.scaleTo(0.18, k * 1.12), cc.scaleTo(0.1, k), cc.delayTime(hold || 1.2),
            cc.fadeOut(0.35), cc.removeSelf()));
        return lb;
    },

    /** Chu lon nay ra giua man (STAGE CLEAR!): phong 0,2 -> 1 kieu back-out trong 0,4 s (_syncAll chay). */
    _showBanner: function (text, rgb) {
        var L = this.L, wrap = new cc.Node();
        wrap.setCascadeOpacityEnabled(true);
        wrap.addChild(DCArt.label(text, 46, { color: rgb }));
        wrap.setPosition(L.W / 2, L.top / 2 + 20);
        wrap.setScale(0.2);
        this.ui.addChild(wrap, 5);
        this._banner = { n: wrap, t: 0 };
    },

    _buildSides: function () {
        var th = DCArt.THEMES[this.round() - 1];
        if (th === this._theme) return;
        var old = this._theme;
        this._theme = th;
        this.sides.removeAllChildren(true);
        if (old) DCArt.release('side_' + old + '.webp');
        var L = this.L;
        var tex = DCArt.texture('side_' + th + '.webp');
        var ts = tex.getContentSize(), half = ts.width / 2, th2 = ts.height;
        var bands = [{ x: 0, w: Math.ceil(L.x0) + 1, src: 0 }, { x: L.x0 + 15 * L.T - 1, w: L.W - (L.x0 + 15 * L.T) + 1, src: half }];
        for (var i = 0; i < bands.length; i++) {
            var b = bands[i];
            if (b.w <= 0) continue;
            var s = Math.max(L.top / th2, b.w / half);
            var wpx = Math.min(half, b.w / s), hpx = Math.min(th2, L.top / s);
            var sx = b.src + (half - wpx) / 2, sy = (th2 - hpx) / 2;
            var sp = new cc.Sprite(tex, cc.rect(sx, sy, wpx, hpx));
            sp.setAnchorPoint(0, 0);
            sp.setScale(s);
            sp.setPosition(b.x, 0);
            this.sides.addChild(sp, 0);
            var veil = new cc.LayerColor(cc.color(10, 12, 24, 46), b.w, L.top);
            veil.setPosition(b.x, 0);
            this.sides.addChild(veil, 1);
            var gw = Math.min(18, b.w);
            var g = i === 0
                ? new cc.LayerGradient(cc.color(10, 12, 24, 0), cc.color(10, 12, 24, 150), cc.p(1, 0))
                : new cc.LayerGradient(cc.color(10, 12, 24, 150), cc.color(10, 12, 24, 0), cc.p(1, 0));
            g.setContentSize(gw, L.top);
            g.setPosition(i === 0 ? b.x + b.w - gw : b.x, 0);
            this.sides.addChild(g, 2);
        }
    },

    // ------------------------------------------------------------------ stage flow
    showCard: function () {
        var c = this.camp;
        this.mode = 'card';
        this._trauma = 0; this._stop = 0; this._kick = null; this._shx = 0; this._shy = 0;
        this._clearUi();
        this.pad.setActive(false);
        this.world = DCSim.world.createStageWorld(c.stageId, DCSim.campaign.stageCarry(c), Math.floor(Math.random() * 1e9));
        DCSave.atStage(c.stageId, DCSim.campaign.stageCarry(c), c.continuesLeft);
        this._buildSides();
        this.view.build(this.world, this.round());
        this._prevLives = this.world.run.lives;
        this._resetCam(true);
        this._syncAll(0);
        var L = this.L;
        var ov = new DCUi.Overlay(L.W, L.H, 150);
        this.ui.addChild(ov);
        this._overlay = ov;
        var rib = DCArt.sprite('ui_panel_ribbon');
        var rs = rib.getContentSize();
        var rk = Math.min(L.W * 0.62, 420) / rs.width;
        rib.setScale(rk);
        rib.setPosition(L.W / 2, L.H * 0.56);
        ov.addChild(rib, 1);
        // chu nam giua dai do mat truoc cua ruy bang (cao hon tam khung 0,17 chieu cao)
        var t = DCArt.label('STAGE ' + c.stageId, 36, { color: [255, 240, 200], stroke: [90, 10, 20] });
        t.setPosition(L.W / 2, L.H * 0.56 + rs.height * rk * 0.17);
        DCUi.fit(t, rs.width * rk * 0.64);
        ov.addChild(t, 2);
        var info = DCSim.story.ROUNDS[this.round()];
        var nm = DCPlay.ROUND_NAMES[this.round() - 1] || (info ? info.name : '');
        var sub = DCArt.label(nm, 20, { color: [255, 230, 160] });
        sub.setPosition(L.W / 2, L.H * 0.56 - rs.height * rk * 0.5 - 10);
        ov.addChild(sub, 2);
        if (this.world.stage.boss) {
            var bt = DCArt.label('BOSS STAGE', 18, { color: [255, 120, 100] });
            bt.setPosition(L.W / 2, L.H * 0.56 - rs.height * rk * 0.5 - 40);
            ov.addChild(bt, 2);
        }
        this._cardLeft = 2.4;
        this._cardAge = 0;
        this._suitBoost = false;
        var self = this;
        ov.onTap = function () { if (self._cardAge > 0.5) self._cardLeft = 0; };
        this._cardOffers(ov);
        DCSound.music('stage-start', true);
    },

    /** Nut xem video tren the STAGE (giu do da mat khi chet / ao lua o man boss). Khong co hang thi khong hien gi. */
    _cardOffers: function (ov) {
        this._offerBtns = [];
        if (!DCAds.rewardReady()) return;
        var list = [], L = this.L, self = this;
        // chu hai dong (anh 30/10 "keep power up thanh 2 dong"), icon thuong nam trong o tron ben phai nut
        if (this._lostLoadout) list.push({ id: 'keep', lines: ['KEEP', 'POWER-UPS'], badge: DCPlay._lostBadges(this._lostLoadout, this.camp.loadout) });
        if (this.world.stage.boss) list.push({ id: 'suit', lines: ['START WITH', 'FIRE SUIT'], badge: 'it_fire-suit' });
        if (!list.length) return;
        var bs = [], tot = 0, i;
        for (i = 0; i < list.length; i++) {
            var b = DCUi.videoButton(list[i].lines, list[i].badge, (function (id) { return function () { self._offer(id); }; })(list[i].id));
            b._offer = list[i].id;
            bs.push(b);
            tot += b._w;
        }
        // hai nut canh nhau cach OFFER_GAP, man hep khong du thi thu ca hang
        tot += (bs.length - 1) * DCPlay.OFFER_GAP;
        var s = Math.min(1, (L.W - 2 * L.safeX) * 0.94 / tot), x = L.W / 2 - tot * s / 2;
        for (i = 0; i < bs.length; i++) {
            bs[i].setScale(s);
            bs[i]._w *= s; bs[i]._h *= s;
            ov.add(bs[i], x + bs[i]._w / 2, L.H * DCPlay.OFFER_Y);
            x += bs[i]._w + DCPlay.OFFER_GAP * s;
            this._offerBtns.push(bs[i]);
        }
        this._cardLeft = DCPlay.CARD_OFFER;
    },

    _offer: function (id) {
        if (this.mode !== 'card') return;
        var self = this;
        this.mode = 'card-ad';
        DCAds.rewarded(function (ok) {
            if (self._gone) return;
            self.mode = 'card';
            if (!ok) { self._cardLeft = Math.max(self._cardLeft, 1.0); return; }
            for (var i = 0; i < self._offerBtns.length; i++) self._offerBtns[i].setVisible(false);
            var msg;
            if (id === 'suit') { self._suitBoost = true; msg = 'FIRE SUIT READY!'; }
            else { self._keepLoadout(); msg = 'POWER-UPS KEPT!'; }
            var lb = DCArt.label(msg, 24, { color: [255, 226, 90] });
            lb.setPosition(self.L.W / 2, self.L.H * DCPlay.OFFER_Y);
            if (self._overlay) self._overlay.addChild(lb, 6);
            self._cardLeft = 1.6;
        });
    },

    /** Tra lai do mang vao truoc khi chet cho the gioi dang dung + chien dich (va ban luu de CONTINUE o tieu de). */
    _keepLoadout: function () {
        var pre = this._lostLoadout, p = this.world.players[0];
        if (!pre || !p) return;
        var c2 = {}, k;
        for (k in this.camp) if (this.camp.hasOwnProperty(k)) c2[k] = this.camp[k];
        c2.loadout = {};
        for (k in pre) if (pre.hasOwnProperty(k)) { c2.loadout[k] = pre[k]; p.loadout[k] = pre[k]; }
        this.camp = c2;
        this._lostLoadout = null;
        DCSave.atStage(c2.stageId, DCSim.campaign.stageCarry(c2), c2.continuesLeft);
    },

    _beginPlay: function () {
        this.camp = DCSim.campaign.campaignReduce(this.camp, { type: 'stage-ready' });
        this._clearUi();
        this.mode = 'play';
        this.pad.setActive(true);
        this.pad.reset();
        this._hurry = false;
        this._hint('GO!', [140, 255, 150], 40, 0.35, this.L.H * 0.56);
        DCSound.stageMusic(this.world);
        var p = this.world.players[0];
        if (this._suitBoost && p) {
            // ao lua tu quang cao: dat thang bo dem cua sim (nhu nhat vat pham, tick sim tu tru + phat FireSuitEnd)
            p.fireSuitTicks = Math.round(DCPlay.SUIT_SECONDS * DCSim.types.TICK_HZ);
            DCSound.onEvents(this.world, [{ type: 'FireSuitStart', playerId: p.id }]);
        }
        this._suitBoost = false;
    },

    _hold: function (kind) {
        this.mode = 'hold';
        this._holdKind = kind;
        this._holdLeft = kind === 'death' ? 2.6 : 3.2;
        this.pad.setActive(false);
        DCSave.score(this.camp.score);
        // qua man: chu STAGE CLEAR! hien sau khi hiep si da bi cuon vao cua (DCView.WARP)
        if (kind === 'clear') { this.view.win = true; this._bannerIn = DCView.WARP.ticks / 60 + 0.1; }
    },

    _afterHold: function () {
        var c = { score: this.world.score.total };
        for (var k in this.camp) if (this.camp.hasOwnProperty(k) && k !== 'score') c[k] = this.camp[k];
        this.camp = c;
        DCSave.score(c.score);
        this.view.win = false;
        var self = this;
        if (c.phase === 'player-out') {
            this.camp = DCSim.campaign.campaignReduce(c, { type: 'retry' });
            this.showCard();
            return;
        }
        if (c.phase === 'game-over') {
            this.showGameOver();
            return;
        }
        if (c.phase === 'stage-clear') {
            this.camp = DCSim.campaign.campaignReduce(c, { type: 'advance' });
            this.mode = 'wait';
            // qua 8-8: vao phim ket ngay, khong chen quang cao giua cao trao
            if (this.camp.phase === 'ending') { this._next(); return; }
            DCAds.interstitial(this.camp.phase === 'round-map' ? 'round_clear' : 'stage_clear', function () { self._next(); });
        }
    },

    _next: function () {
        var c = this.camp, self = this;
        if (c.phase === 'ending') {
            DCSave.clearResume();
            var p = DCSave.get();
            p.cleared = true;
            DCSave.flush();
            this.scene.showEnding(c.score);
            return;
        }
        if (c.phase === 'round-map') {
            this.mode = 'map';
            this.scene.showMap(this.round(), function () {
                self.camp = DCSim.campaign.campaignReduce(self.camp, { type: 'map-ready' });
                self.showCard();
            });
            return;
        }
        this.showCard();
    },

    // ------------------------------------------------------------------ pause / game over
    // khong dat ten pause / resume: cc.Node trong JSB da co (dung scheduler + action cua node)
    pauseGame: function () {
        if (this.mode !== 'play') return;
        this.mode = 'pause';
        this.pad.setActive(false);
        DCSound.sfx('pause');
        var L = this.L, self = this;
        this._overlay = DCUi.popup(this.ui, L.W, L.H, { title: 'PAUSED', buttons: [
            { frame: 'ui_btn_play', text: 'RESUME', cb: function () { self.resumeGame(); } },
            { frame: 'ui_btn_home', text: 'HOME', cb: function () { self._leave('quit'); } },
            { frame: 'ui_btn_settings', text: 'SETTINGS', cb: function () { self._settings(); } }
        ] });
    },

    /** Bang SETTINGS chong len menu tam dung; CHEAT (goi test) mo bang cheat co ca vat pham + nhay man. */
    _settings: function () {
        if (this._panel || this.mode !== 'pause') return;
        var L = this.L, self = this;
        // bang tam dung an di khi bang tren mo (truoc lo mo nut RESUME / SETTINGS sau bang SETTINGS); dong thi hien lai
        var pz = this._overlay, show = function (on) { if (pz && pz.getParent()) pz.setVisible(on); };
        show(false);
        this._panel = DCUi.settings(this.ui, L.W, L.H, {
            onClose: function () { self._panel = null; show(true); },
            onCheat: function (st) {
                st.close();
                show(false);
                self._panel = DCCheat.open(self.ui, L.W, L.H, {
                    stageId: self.camp.stageId, world: self.world,
                    onStage: function (id) {
                        var p = self.world.players[0];
                        self._panel = null;
                        self.scene.startAt(id, p ? DCPlay._copy(p.loadout) : null);
                    },
                    onClose: function () { self._panel = null; show(true); }
                });
            }
        });
    },

    resumeGame: function () {
        if (this.mode !== 'pause') return;
        this._clearUi();
        this.mode = 'play';
        this.pad.setActive(true);
    },

    /** Roi man choi ve tieu de qua mot quang cao chen (END o GAME OVER / HOME trong tam dung); bam lien tiep khong goi 2 lan. */
    _leave: function (pos) {
        if (this.mode !== 'over' && this.mode !== 'pause') return;
        var self = this;
        this.mode = 'leaving';
        DCAds.interstitial(pos, function () { if (!self._gone) self.quitToTitle(); });
    },

    quitToTitle: function () {
        DCSave.score(this.world ? this.world.score.total : this.camp.score);
        this.scene.toTitle();
    },

    showGameOver: function () {
        this.mode = 'over';
        // het mang = thua han: xoa ban luu, thoat (END / tat app) la phai choi lai tu dau. Bam CONTINUE thi showCard ghi lai.
        DCSave.clearResume();
        this._clearUi();
        DCSound.music('game-over', true);
        var L = this.L, self = this, c = this.camp;
        var bs = [];
        // co quang cao: nut xem video (cung kieu nut tren the STAGE); chua co thi CONTINUE mien phi, nut tron nhu cu
        var cont = function () { self._continue(); };
        if (c.continuesLeft > 0 && DCAds.rewardReady()) bs.push({ video: ['CONTINUE', c.continuesLeft + ' LEFT'],
            badge: 'ui_ico_lives', cb: cont });
        else if (c.continuesLeft > 0) bs.push({ frame: 'ui_btn_play', text: 'CONTINUE (' + c.continuesLeft + ')',
            hint: 'free continue', cb: cont });
        bs.push({ frame: 'ui_btn_home', text: 'END', cb: function () { self._leave('game_over'); } });
        this._overlay = DCUi.popup(this.ui, L.W, L.H, { title: 'GAME OVER', sub: 'SCORE ' + c.score,
            alpha: 200, buttons: bs });
        // khong chen quang cao ngay luc thua: de nguoi choi chon CONTINUE (rewarded) hay END (chen o cu bam END)
        this.mode = 'over';
    },

    _continue: function () {
        if (this.mode !== 'over') return;
        var self = this;
        this.mode = 'over-ad';
        var go = function () {
            self.camp = DCSim.campaign.campaignReduce(self.camp, { type: 'continue' });
            self.showCard();
        };
        if (!DCAds.rewardReady()) { go(); return; }
        DCAds.rewarded(function (ok) {
            if (ok) go();
            else self.mode = 'over';
        });
    },

    onBack: function () {
        if (this._panel) { this._panel.close(); return; }
        if (this.mode === 'play') this.pauseGame();
        else if (this.mode === 'pause') this.resumeGame();
        else if (this.mode === 'card') this._cardLeft = 0;
        else if (this.mode === 'over') this._leave('game_over');
    },

    // ------------------------------------------------------------------ loop
    update: function (dt) {
        if (dt > 0.1) dt = 0.1;
        DCSound.tick();
        if (this.mode === 'card') {
            this._cardAge += dt;
            this._cardLeft -= dt;
            if (this._cardLeft <= 0) this._beginPlay();
            return;
        }
        if (this.mode !== 'play' && this.mode !== 'hold') return;
        this._shakeTick(dt);
        if (this._bossWin) this._bossWinTick(dt);
        // dung hinh: sim dung vai khung, ve van chay (rung camera, hieu ung)
        if (this._stop > 0) {
            this._stop -= dt;
            this._acc = 0;
            this._syncAll(dt);
            return;
        }
        // slow-mo sau khi ha boss (DCPlay.BOSS_WIN): sim chay cham, ve / chu / tieng van theo thoi gian that
        if (this._slow > 0) { this._slow -= dt; this._acc += dt * DCPlay.BOSS_WIN.slow; } else this._acc += dt;
        var step = 1 / 60, n = 0;
        while (this._acc >= step && n < 6) {
            this._acc -= step;
            n++;
            this._tick();
            if (this.mode !== 'play' && this.mode !== 'hold') break;
        }
        if (this.mode === 'hold') {
            if (this._bannerIn > 0 && (this._bannerIn -= dt) <= 0) this._showBanner('STAGE CLEAR!', [255, 226, 90]);
            this._holdLeft -= dt;
            if (this._holdLeft <= 0) this._afterHold();
            // qua 8-8 -> phim ket thay man choi ngay trong khung nay: node da go, goi tiep la Invalid Native Object
            if (this._gone) return;
        }
        this._syncAll(dt);
    },

    _tick: function () {
        var w = this.world;
        // lenh + mang lenh dung lai moi tick (sim chi doc trong tick, khong giu)
        var ins = this._ins || (this._ins = [null]);
        ins[0] = this.mode === 'play' ? this.pad.intent(w) : DCPlay.IDLE;
        DCSim.step.step(w, ins);
        var ev = w.events;
        if (ev.length) {
            this.view.onEvents(w, ev);
            DCSound.onEvents(w, ev);
            this._juice(w, ev);
            if (this.mode === 'play') {
                for (var i = 0; i < ev.length; i++) {
                    if (ev[i].type === 'StageCleared') {
                        this._lostLoadout = null;
                        this.camp = DCSim.campaign.campaignReduce(this.camp, { type: 'stage-cleared', world: w });
                        this._hold('clear');
                        break;
                    }
                    if (ev[i].type === 'PlayerDied') {
                        var pre = w.players[0] ? DCPlay._copy(w.players[0].loadout) : null;
                        this.camp = DCSim.campaign.campaignReduce(this.camp, { type: 'player-died', world: w });
                        this._lostLoadout = pre && DCPlay._lost(pre, this.camp.loadout) ? pre : null;
                        this._hold('death');
                        break;
                    }
                }
            }
        }
    },

    _resetCam: function (snap) {
        var w = this.world, L = this.L, p = w.players[0];
        var gx = Math.max(0, w.grid.width - 15), gz = Math.max(0, w.grid.height - 13);
        var tx = Math.min(gx, Math.max(0, p.pos.x - 7)), tz = Math.min(gz, Math.max(0, p.pos.z - 6));
        if (snap) { this._cam.x = tx; this._cam.z = tz; }
        var o = this._camT || (this._camT = { x: 0, z: 0 });
        o.x = tx; o.z = tz;
        return o;
    },

    _syncAll: function (dt) {
        var w = this.world, L = this.L;
        if (this._banner) {
            var bn = this._banner;
            bn.t += dt;
            var q = Math.min(1, bn.t / 0.4) - 1, e = 1 + 2.7 * q * q * q + 1.7 * q * q;
            bn.n.setScale(0.2 + 0.8 * e);
        }
        // thanh mau boss nam o hang tuong tren cung: hinh nao chui len duoi no (dinh dau quai / boss / hiep si o hang 1) thi
        // thanh mo di cho thay quai (anh che 30/10 "thanh mau dang de len quai"). Vung lay theo vi tri view khung truoc.
        var vw = this.view, bz = this.hud.bossZone;
        vw.cover = false;
        vw._covOn = this.hud.boss.isVisible();
        if (vw._covOn) {
            // toa do trong view tinh theo o atlas (U px), view scale T / U: doi tu toa do man ra
            var vs = vw.getScale();
            vw._covX0 = (bz.x0 - vw.getPositionX()) / vs; vw._covX1 = (bz.x1 - vw.getPositionX()) / vs;
            vw._covY = (bz.y0 - vw.getPositionY()) / vs;
        }
        this.view.sync(w);
        var t = this._resetCam(false);
        var k = Math.min(1, dt * 7);
        this._cam.x += (t.x - this._cam.x) * k;
        this._cam.z += (t.z - this._cam.z) * k;
        this.view.setPosition(L.x0 - this._cam.x * L.T + this._shx, L.top + this._cam.z * L.T + this._shy);
        var p = w.players[0];
        this.pad.setRemote(!!(p && p.alive && p.loadout.remote));
        this.pad.tick(dt);
        this._exitArrow(w, dt);
        if (!this._hurry && this.mode === 'play' && w.timer.ticksLeft > 0 && w.timer.ticksLeft <= 30 * 60) {
            this._hurry = true;
            this._hint('HURRY UP!', [255, 110, 90], 30, 1.4);
        }
        // object HUD dung lai moi khung (khong tao {} moi khung)
        var ho = this._hudO || (this._hudO = {});
        ho.stage = this.camp.stageId;
        ho.score = w.score.total;
        ho.seconds = Math.ceil(w.timer.ticksLeft / 60);
        ho.lives = Math.max(0, w.run.lives - 1);
        ho.hi = Math.max(DCSave.get().hi, w.score.total);
        ho.loadout = p ? p.loadout : null;
        ho.fireSuit = p ? p.fireSuitTicks > 0 : false;
        ho.boss = this._bossBars(w);
        ho.cover = vw.cover;
        ho.dt = dt;
        ho.god = DCCheat.god();
        this.hud.set(ho);
    },

    // ------------------------------------------------------------------ cam giac danh (ban 3D: render/vfx/eventFx.ts)
    _juice: function (w, ev) {
        var J = DCPlay.JUICE, i, e;
        for (i = 0; i < ev.length; i++) {
            e = ev[i];
            switch (e.type) {
            case 'BombExploded':
                this._addTrauma(0.14 + 0.035 * (e.fire || 1));
                var link = this._link(e.chainId, w.tick);
                if (link < 3) this._kickTo(J.kick, J.kickSec);
                else if (link === 3) { this._kickTo(J.peakKick, J.peakSec); this._hitstop(0.06); }
                break;
            case 'EnemyKilled':
                this._hitstop(0.05);
                this._comboKill(w, e);
                break;
            case 'ItemCollected':
                this._itemFly(w, e);
                if (e.kind === 'remote') this._hint('TAP DETONATE TO BLOW YOUR BOMBS!', [255, 200, 120], 20, 2.4);
                break;
            case 'PlayerDied': this._addTrauma(0.35); this._hitstop(0.08); break;
            case 'BossHit': this._addTrauma(0.25); this._hitstop(0.08); break;
            case 'BossKilled':
                this._addTrauma(e.kind === 'bubbles-cloud' || e.kind === 'warp-child' ? 0.15 : 0.6);
                this._hitstop(0.08);
                if (!this._bossWin && DCPlay.BOSS_FAMILIES.indexOf(e.kind) >= 0 && this._mainBossesLeft(w) === 0) this._bossVictory(w, e);
                break;
            case 'PenaltySpawn': case 'BossFlame': this._addTrauma(0.12); break;
            case 'TimeUp': this._addTrauma(0.3); break;
            default: break;
            }
        }
    },

    /** So boss chinh (DCPlay.BOSS_FAMILIES - khong tinh may / con / ve binh) con song. */
    _mainBossesLeft: function (w) {
        var n = 0, fam = DCPlay.BOSS_FAMILIES;
        for (var i = 0; i < w.bosses.length; i++) if (w.bosses[i].alive && fam.indexOf(w.bosses[i].kind) >= 0) n++;
        return n;
    },

    /**
     * Ha boss chinh cuoi cung cua man: moi hieu ung nam TREN THAN BOSS (anh 30/10: truoc co ruy bang BOSS DEFEATED! + loe
     * trang toan man, boss chet ma quai con con song thi popup che mat, bi quai con giet). Dung hinh + rung, xac boss loe
     * sang, chuoi 12 qua no noi tren than (ran: chay doc tung dot), sao vang toe, tieng no don theo nhip. Chi khi san
     * da sach quai (khong con gi giet duoc hiep si) moi chay cham (slow-mo) + doi nhac champion.
     */
    _bossVictory: function (w, e) {
        var J = DCPlay.BOSS_WIN, clear = this._hostilesLeft(w) === 0;
        this._hitstop(J.freeze);
        this._addTrauma(clear ? 1 : 0.7);
        if (clear) this._slow = J.slowSec;
        this._bossWin = { t: 0, booms: 0, pts: this.view.bossVictory(w, e) };
        if (clear) DCSound.music('champion', true);
    },

    _bossWinTick: function (dt) {
        var b = this._bossWin, J = DCPlay.BOSS_WIN;
        b.t += dt;
        while (b.booms < J.booms.length && b.t >= J.booms[b.booms]) {
            b.booms++;
            this._addTrauma(J.boomTrauma);
            DCSound.sfx('explosion', (b.booms % 4) + 1);
            if (b.booms === 3 && b.pts.length) this.view._stars(b.pts[0].x, b.pts[0].z, 18, this.world.tick, [255, 255, 255], 1.4);
        }
        if (b.booms >= J.booms.length) this._bossWin = null;
    },

    /** Quai + boss (ke ca may / con / ve binh) con song: con > 0 thi khong slow-mo, khong doi nhac. */
    _hostilesLeft: function (w) {
        var n = 0, i;
        for (i = 0; i < w.enemies.length; i++) if (w.enemies[i].alive) n++;
        for (i = 0; i < w.bosses.length; i++) if (w.bosses[i].alive) n++;
        return n;
    },

    /** Dem mat xich cua chuoi no (cac qua mot chuoi no cach nhau 1 tick; chuoi im 1 tick la het). */
    _link: function (chain, tick) {
        var c = this._chains || (this._chains = {});
        for (var k in c) if (c[k].tick < tick - 1) delete c[k];
        var n = (c[chain] ? c[chain].n : 0) + 1;
        c[chain] = { n: n, tick: tick };
        return n;
    },

    /** Mot qua no (cung chainId) giet tu 2 quai tro len: chu DOUBLE / TRIPLE / x4 COMBO noi to tai cho quai chet. */
    _comboKill: function (w, e) {
        var c = this._combo, id = e.chainId === undefined || e.chainId === null ? -1 : e.chainId;
        for (var k in c) if (c[k].tick < w.tick - DCPlay.COMBO_TICKS) delete c[k];
        var n = (c[id] ? c[id].n : 0) + 1;
        c[id] = { n: n, tick: w.tick };
        if (n < 2) return;
        var txt = n === 2 ? 'DOUBLE!' : n === 3 ? 'TRIPLE!' : 'x' + n + ' COMBO!';
        var col = n === 2 ? [255, 236, 120] : n === 3 ? [255, 170, 80] : [255, 110, 200];
        this.view.popup(e.cell.x, e.cell.z, txt, w.tick, col, 30 + Math.min(4, n) * 3, 34);
        this._addTrauma(0.08 * n);
    },

    /** Vat pham an duoc bay tu o len o do dang tren HUD roi HUD nay len (cocos action, tao mot lan). */
    _itemFly: function (w, e) {
        var v = this.view, hud = this.hud;
        var from = this.ui.convertToNodeSpace(v.convertToWorldSpace(cc.p(v.cx(e.cell.x), v.cy(e.cell.z))));
        var to = hud.loadTarget(e.kind);
        if (!to) return;
        to = this.ui.convertToNodeSpace(hud.convertToWorldSpace(to));
        var sp = DCArt.sprite('it_' + e.kind);
        var s0 = this.L.T * 0.9 / 70;
        sp.setScale(s0);
        sp.setPosition(from);
        this.ui.addChild(sp, 3);
        var mid = cc.p((from.x + to.x) / 2, Math.max(from.y, to.y) + 60);
        sp.runAction(cc.sequence(
            cc.spawn(cc.bezierTo(0.55, [from, mid, to]).easing(cc.easeIn(1.6)), cc.scaleTo(0.55, 26 / 70)),
            cc.callFunc(function () { hud.bump(e.kind); }),
            cc.removeSelf()));
    },

    /** Cua da mo ma nam ngoai khung nhin: hinh cua nho o mep khung + chu EXIT, nay ve phia cua. */
    _exitArrow: function (w, dt) {
        var ex = w.exit, L = this.L;
        var show = this.mode === 'play' && ex && ex.open && ex.cell;
        var cx = show ? ex.cell.x + 0.5 - this._cam.x : 0, cz = show ? ex.cell.z + 0.5 - this._cam.z : 0;
        var off = show && (cx < 0.3 || cx > 14.7 || cz < 0.3 || cz > 12.7);
        if (!off) { if (this._exitMark) this._exitMark.setVisible(false); return; }
        var m = this._exitMark;
        if (!m) {
            m = this._exitMark = new cc.Node();
            var g = DCArt.sprite('gate_3');
            g.setScale(L.T * 0.8 / 80);
            m.addChild(g);
            var t = DCArt.label('EXIT', 14, { color: [150, 240, 255] });
            t.setPosition(0, -L.T * 0.55);
            m.addChild(t);
            this.ui.addChild(m, 2);
            m._t = 0;
        }
        m.setVisible(true);
        m._t += dt;
        var mx = Math.max(0.7, Math.min(14.3, cx)), mz = Math.max(0.8, Math.min(12.2, cz));
        var dx = cx < 0.3 ? -1 : cx > 14.7 ? 1 : 0, dz = cz < 0.3 ? -1 : cz > 12.7 ? 1 : 0;
        var bob = Math.abs(Math.sin(m._t * 5)) * 7;
        m.setPosition(L.x0 + mx * L.T + dx * bob, L.top - mz * L.T - dz * bob);
    },

    _addTrauma: function (t) { this._trauma = Math.min(1, (this._trauma || 0) + t); },
    _hitstop: function (s) { this._stop = Math.max(this._stop || 0, s); },
    /** Cu hat moi thay cu cu (khong cong don), dv = o. */
    _kickTo: function (tiles, sec) { this._kick = { a: tiles * this.L.T, t: 0, d: sec }; },

    _shakeTick: function (dt) {
        var J = DCPlay.JUICE, tr = this._trauma || 0, x = 0, y = 0;
        this._shT = (this._shT || 0) + dt;
        if (tr > 0) {
            var a = J.shake * this.L.T * tr * tr * 0.5 + J.shake * this.L.T * tr * 0.5;
            x = Math.sin(this._shT * 61) * a;
            y = Math.cos(this._shT * 47 + 1.3) * a * 0.8;
            this._trauma = Math.max(0, tr - dt * J.decay);
        }
        var k = this._kick;
        if (k) {
            k.t += dt;
            var p = k.t / k.d;
            if (p >= 1) this._kick = null;
            else y -= k.a * (p < 0.2 ? p / 0.2 : (1 - (p - 0.2) / 0.8) * (1 - (p - 0.2) / 0.8));
        }
        this._shx = Math.round(x * 2) / 2;
        this._shy = Math.round(y * 2) / 2;
    },

    _bossBars: function (w) {
        if (!w.stage.boss) return null;
        // chi dung lai danh sach khi so boss / so con song / tong mau doi (truoc day tao mang + chuoi ten moi khung)
        var bs = w.bosses, nAlive = 0, hpSum = 0;
        for (var q = 0; q < bs.length; q++) if (bs[q].alive) { nAlive++; hpSum += bs[q].hp; }
        var sig = bs.length * 10000000 + nAlive * 100000 + hpSum;
        if (this._bbW === w && this._bbSig === sig) return this._bbOut;
        this._bbW = w;
        this._bbSig = sig;
        var fam = DCPlay.BOSS_FAMILIES, out = [];
        for (var f = 0; f < fam.length; f++) {
            var kind = fam[f], count = 0, hp = 0, max = 0, guarded = false;
            for (var i = 0; i < w.bosses.length; i++) {
                var b = w.bosses[i];
                if (b.kind !== kind) continue;
                count++;
                max += b.maxHp;
                if (!b.alive) continue;
                hp += b.hp;
                if (kind === 'black-bomber') {
                    for (var j = 0; j < w.bosses.length; j++) if (w.bosses[j].alive && w.bosses[j].kind === 'bomber-guard') guarded = true;
                }
            }
            if (count > 0) out.push({ kind: kind, name: DCPlay.BOSS_NAMES[kind] + (count > 1 ? ' x' + count : ''), hp: guarded ? max : hp, maxHp: max, guarded: guarded });
        }
        this._bbOut = out;
        return out;
    }
});

/** Lenh dung yen (ngoai luc choi): mot object dung chung, sim chi doc. */
DCPlay.IDLE = { move: null, bomb: false, detonate: false };
/** shake: bien do rung toi da (o) khi trauma = 1, decay: trauma giam / giay; kick: hat camera (o, giay) = camera.blastKick
 *  / chainPeakKick cua ban 3D. */
DCPlay.JUICE = { shake: 0.32, decay: 1.6, kick: 0.15, kickSec: 0.2, peakKick: 0.25, peakSec: 0.25 };
/** Giay ao lua khi xem video o man boss (vat pham that = items.fireSuitSeconds 60 s: nua thoi cho boss con kho);
 *  giay the STAGE dung khi co nut xem video. */
DCPlay.SUIT_SECONDS = 30;
/** Quai chet cung chainId trong khoang nay (tick) moi tinh vao mot combo (chuoi no lan dan qua nhieu tick). */
DCPlay.COMBO_TICKS = 40;
DCPlay.CARD_OFFER = 5;
/** Nut xem video tren the STAGE (DCUi.videoButton): tam cao OFFER_Y x cao man, hai nut cach nhau OFFER_GAP. */
DCPlay.OFFER_Y = 0.2;
DCPlay.OFFER_GAP = 24;
DCPlay._copy = function (o) { var r = {}; for (var k in o) if (o.hasOwnProperty(k)) r[k] = o[k]; return r; };
/** Chet co mat mon nao khong (so do truoc khi chet voi do sim de lai). */
DCPlay._lost = function (pre, now) {
    if (!now) return false;
    return (pre.speed && !now.speed) || (pre.remote && !now.remote) || (pre.bombPass && !now.bombPass) ||
        (pre.wallPass && !now.wallPass) || pre.bombs > now.bombs || pre.fire > now.fire;
};
/**
 * Icon trong o tron nut KEEP: MOI mon vua mat (xem xong tra ca), dat nhat truoc. Anh hoi 30/10 "giu nhieu powerup thi
 * sao" - truoc chi hien mot mon dat nhat. Sim giu BOMB UP / FIRE UP khi chet (items.carryOnDeath) nen thuong chi con
 * remote / wall pass / bomb pass / giay; config doi thi so bom / lua giam cung hien.
 */
DCPlay._lostBadges = function (pre, now) {
    now = now || {};
    var out = [], flags = [['remote', 'it_remote'], ['wallPass', 'it_wall-pass'], ['bombPass', 'it_bomb-pass'], ['speed', 'it_speed']];
    for (var i = 0; i < flags.length; i++) if (pre[flags[i][0]] && !now[flags[i][0]]) out.push(flags[i][1]);
    if (pre.bombs > (now.bombs || 0)) out.push('it_bomb-up');
    if (pre.fire > (now.fire || 0)) out.push('it_fire-up');
    return out.length ? out : ['it_bomb-up'];
};
DCPlay.BOSS_FAMILIES = ['arion', 'bubbles', 'warpman', 'spidfire', 'black-bomber'];
/**
 * Ha boss (DCPlay._bossVictory): dung hinh freeze s; san sach quai thi sim x slow trong slowSec s; tieng no + rung
 * boomTrauma o cac moc booms (s, thoi gian that).
 */
DCPlay.BOSS_WIN = { freeze: 0.22, slow: 0.35, slowSec: 1.5, booms: [0.3, 0.55, 0.8, 1.05, 1.35, 1.65], boomTrauma: 0.22 };
DCPlay.BOSS_NAMES = { arion: 'SKY SERPENT', bubbles: 'STORM OWL', warpman: 'WARP WRAITH', spidfire: 'BLUE DEMON', 'black-bomber': 'DRAGON KING' };
DCPlay.ROUND_NAMES = ['THE WALL', 'ROCKY HILLS', 'RIVER', 'AUTUMN FOREST', 'LAVA CAVE', 'PURPLE CASTLE', 'IRON FORTRESS', "DRAGON KING'S HALL"];
