// FILE: src/jsGames/SweetDash/SDPlay.js
/**
 * BÀN CHƠI Gummy Rush (mã SweetDash): lõi SDCore chạy bước cố định 1/60 s, lớp này chỉ VẼ theo trạng thái lõi + nhận chạm + HUD
 * + popup. Bố cục theo mockup "11 GUMMY RUSH" anh duyệt (đo bằng script: runner-work/g/measure.py; bảng SDPlay.M = px mockup
 * 1012 x 627, quy ra đv x 500 / 627):
 *   - Trên trái: tim + thanh ENERGY (3 lớp, ruột ProgressTimer) + 5 ô chữ F-E-V-E-R; trên giữa: khung SCORE (6 chữ số) + ô đếm
 *     kẹo; trên phải: ô xu + nút tạm dừng; hai góc dưới: nút JUMP / SLIDE. Khối nào chạm vùng banner (đỉnh giữa) thì hạ xuống
 *     dưới banner; lề tai thỏ S hai bên (SDArt.safeSide).
 *   - Thế giới: nền xa nhà máy (thị sai 0,2) + cảnh giữa (máy sô-cô-la, chai soda, ống, băng chuyền gấu, hũ kẹo; thị sai 0,5) +
 *     đường băng bánh quế (mặt đứng y = GY, mảnh lặp theo nhịp cột thép) + sông sô-cô-la trong hố + bục nổi 3 mảnh + chướng
 *     ngại (đậu dẻo / thùng gấu / chồng donut / móc kẹo treo trên cột) + vật phẩm; thú cupcake bay theo sau nhân vật.
 *     Vẽ LƯỜI theo khung nhìn + bể sprite theo (lớp, khung); không tạo object / chuỗi mỗi khung (rác JS dồn dập = SIGSEGV
 *     SpiderMonkey arm); chỉ tạo khi có sự kiện.
 *   - FEVER: ăn đủ 5 chữ F-E-V-E-R -> bonus 6 s bay trên cao nhặt kẹo (thông số REPORT 3.1, SDCore); chạm = vỗ bay lên.
 *   - Điều khiển: chạm nửa TRÁI = nhảy (chạm lần 2 trên không = nhảy đôi), giữ nửa PHẢI = trượt; phím lên / cách / xuống.
 *   - Chết -> 1 s -> hồi sinh bằng video (1 lần / ván) -> hoặc bảng kết quả (điểm đếm lên, kỷ lục, XP / cấp / gems) ->
 *     interstitial theo nhịp SDAds.interAfter -> ván mới (trừ 1 mạng, SDController.tryStart) / sảnh. Banner gắn khi vào ván.
 */
var SDPlay = cc.Layer.extend({
    ctor: function (ctl) {
        this._super();
        this.ctl = ctl;
        var ws = cc.winSize, W = ws.width, HH = ws.height, self = this;
        this.W = W; this.HH = HH;
        this.btns = []; this.pops = [];
        this.S = SDArt.safeSide();
        var ids = ['ui', 'hud', 'game', 'ground', 'props', 'ui2', 'items'];
        for (var i = 0; i < ids.length; i++) if (!SDArt.loaded(ids[i])) SDArt.loadPage(ids[i]);
        SDArt.loadFile(SDKit.FILES.bgRun);

        var P = SDSave.get();
        // hình hero + thú đang dùng (SDSkins): nạp trang của bộ này, gỡ trang skin khác (đổi hero không rò bộ nhớ)
        this.skin = SDSkins.use(P.hero, P.pet, false);
        this.petSkin = SDSkins.pet(P.pet);
        this.runNo = P.runs;
        this.seed = ((Date.now() % 2147483647) ^ (P.runs * 7919)) >>> 0;
        // hero / thú / kho báu đang dùng + boost đã mua cho ván này (SDData.mods); boost dùng một lần
        this.boosts = SDMeta.takeBoosts(P);
        SDSave.flush();
        this.mods = SDData.mods(P, this.boosts);
        this.run = new SDCore.Run(this.seed, { mods: this.mods });
        this.C = SDCore.C;
        this.GY = SDPlay.GY;
        this.K = 500 / 627;                          // px mockup bàn chơi -> đv
        this.PX = this.S + Math.max(120, Math.min(190, W * 0.182));
        this.DT = 1 / 60;
        this.acc = 0;
        this.inp = { jump: false, slide: false, hold: false };       // hold = đang giữ nhảy (lượn: COTTON FAIRY)
        this.jumpTouches = 0; this.keyJump = false;
        this.slideTouches = 0; this.keySlide = false;
        this.state = 'run';
        this.camX = this.run.x - this.PX; this.camY = 0;
        this.zc = 1; this.tiles = []; this.runs = []; this.pools = {};
        this.shakeT = 0; this.holes = 0;
        this.timeT = 0;
        this.bannerH = 0;
        this.litShown = -1;

        this._buildBg();
        this._buildMid();
        this.world = new cc.Node();
        this.addChild(this.world, 2);
        var L = ['riverL', 'blockL', 'groundL', 'platL', 'decoL', 'obL', 'itemL', 'petL', 'heroL', 'fxL'];
        for (i = 0; i < L.length; i++) {
            this[L[i]] = new cc.Node();
            this.world.addChild(this[L[i]], i);
        }
        this._buildHero();
        this._buildPet();
        this._buildHud();
        this._buildControls();
        this._buildFx();
        this._hints(P);

        SDAds.attachBanner(this, function (h) { self.bannerH = h || 0; self._layoutHud(); });
        SDSound.music(true, 'run');
        SDSound.play('start');

        var me = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (ts) { me._touches(ts, 'b'); },
            onTouchesEnded: function (ts) { me._touches(ts, 'e'); },
            onTouchesCancelled: function (ts) { me._touches(ts, 'c'); }
        }), this);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (code) {
                if (me.state !== 'run' || me.pops.length) return;
                if (code === cc.KEY.up || code === cc.KEY.space || code === cc.KEY.w) { me._jumpPress(); me.keyJump = true; me._holdState(); }
                else if (code === cc.KEY.down || code === cc.KEY.s) { me.keySlide = true; me._slideState(); }
            },
            onKeyReleased: function (code) {
                if (code === cc.KEY.down || code === cc.KEY.s) { me.keySlide = false; me._slideState(); }
                if (code === cc.KEY.up || code === cc.KEY.space || code === cc.KEY.w) { me.keyJump = false; me._holdState(); }
            }
        }), this);
        this.scheduleUpdate();
        this._render(0);
        return true;
    },

    onEnter: function () {
        this._super();
        var self = this;
        if (cc.game && cc.game.EVENT_HIDE && !this._hideL) {
            this._hideL = cc.eventManager.addCustomListener(cc.game.EVENT_HIDE, function () { self.pauseGame(); });
        }
    },

    onExit: function () {
        if (this._hideL) { cc.eventManager.removeListener(this._hideL); this._hideL = null; }
        SDAds.detachBanner(this);
        this._super();
    },

    // ================================================================== dựng
    /** Nền xa: 4 tấm ghép gương, cao SDPlay.BG_H đv (băng chuyền gấu của nền ở đúng tầm mockup), đáy ở đáy màn. */
    _buildBg: function () {
        var tex = cc.textureCache.addImage(SDKit.FILES.bgRun);
        var tw = tex ? tex.getContentSize().width : 1472, th = tex ? tex.getContentSize().height : 1024;
        this.bgK = SDPlay.BG_H / th;
        this.bgW = tw * this.bgK;
        this.bg = [];
        for (var i = 0; i < 4; i++) {
            var sp = new cc.Sprite(SDKit.FILES.bgRun);
            sp.setAnchorPoint(0, 0);
            sp.setScale(this.bgK);
            if (i % 2) sp.setFlippedX(true);        // ghép gương: mép nối liền
            this.addChild(sp, 0);
            this.bg.push(sp);
        }
    },

    /** Cảnh giữa (thị sai 0,5): món nhà máy đứng trên kệ sau đường băng, đặt tất định theo hạt giống ván. */
    _buildMid: function () {
        this.mid = new cc.Node();
        this.addChild(this.mid, 1);
        this.midItems = [];
        this.midNext = -200;
        this.midSeed = (this.seed % 9973) + 1;
    },

    _midRnd: function () {
        this.midSeed = (this.midSeed * 16807) % 2147483647;
        return this.midSeed / 2147483647;
    },

    _buildHero: function () {
        var H = this.skin;
        this.rays = SDArt.sprite('fx.rays');
        this.rays.setVisible(false);
        this.heroL.addChild(this.rays, 0);
        this.glow = SDArt.sprite('fx.glow');
        this.glow.setVisible(false);
        this.heroL.addChild(this.glow, 1);
        this.hero = new cc.Sprite();
        this.heroE = SDSkins.setFrame(this.hero, H.run.f[0]) || 1;
        this.hero.setScale(H.k * this.heroE);
        this.heroL.addChild(this.hero, 2);
        this.hk = 1;                 // tỉ lệ khổng lồ đang hiện (chuyển mượt)
        this.ha = { cur: H.run.f[0], runPh: 0, takeoff: 0, land: 0, spin: 0, hit: 0, getup: 0, slideT: 0, revive: 0, giantPose: 0, downT: 0,
                    flyT: 0, skill: 0, tilt: 0 };
    },

    /** Thú đang dùng ('' = không) bay cạnh vai, sau lưng nhân vật (lùi 69 đv, giữa thân cao hơn chân SDPlay.PET_Y), nhấp nhô,
     *  bám độ cao nhân vật có trễ; cao SDSkins petR x cao hero (luôn nhỏ hơn hero). */
    _buildPet: function () {
        var PT = this.petSkin;
        this.pet = null;
        this.petPose = 0;
        if (!PT) return;
        this.pet = new cc.Sprite();
        this.petE = SDSkins.setFrame(this.pet, PT.fly.f[0]) || 1;
        this.petK = PT.gH / Math.max(1, PT.ch);
        this.pet.setScale(this.petK * this.petE);
        this.petL.addChild(this.pet, 0);
        this.petY = this.run.y + SDPlay.PET_Y;
        this.petF = PT.fly.f[0];
    },

    /** Kỹ năng hero kích: thay chữ báo bằng khung KỸ NĂNG của hero trong SDPlay.SKILL_T giây (tiếng giữ). */
    _skillPose: function () { this.ha.skill = SDPlay.SKILL_T; },

    /** Năng lực thú kích: khung "kỹ năng" của thú + nảy nhẹ. */
    _petPose: function () { if (this.pet) this.petPose = SDPlay.PET_POSE_T; },

    /** Vị trí khối HUD theo mockup: nhóm trái neo lề trái, nhóm giữa neo tâm màn, nhóm phải neo lề phải; y neo đỉnh màn. */
    _mx: function (mx, side) {
        var K = this.K, S = this.S;
        if (side === 'l') return S + mx * K;
        if (side === 'r') return this.W - S - (1012 - mx) * K;
        return this.W * 0.5 + (mx - 506) * K;
    },

    _buildHud: function () {
        var K = this.K, M = SDPlay.M, i, self = this;
        this.hud = new cc.Node();
        this.addChild(this.hud, 10);
        // ---- nhóm trái: tim + ENERGY + F-E-V-E-R
        this.gL = new cc.Node();
        this.hud.addChild(this.gL, 1);
        this.heart = SDArt.sprite('hud.heart');
        this.gL.addChild(this.heart, 4);
        this.en = SDUi.bar3(this.gL, 'hud.enTrack', 'hud.enFill', 'hud.enFrame', 0, 0, M.en[2] * K, 2);
        var T = SDPlay.TXT;
        this.enPct = SDUi.num(this.en.node, T.energy, 3, 'r', { adv: T.energyAdv, color: [248, 242, 214], edge: [6, 48, 6] });
        this.enPct.n.setLocalZOrder(6);
        var pc = SDArt.label('%', T.energy, { color: [248, 242, 214], edge: [6, 48, 6], ax: 1 });
        this.en.node.addChild(pc, 6);
        this.enPctSign = pc;
        this.fv = [];
        for (i = 0; i < 5; i++) {
            var off = SDArt.sprite('hud.fvOff' + i), on = SDArt.sprite('hud.fvOn' + i);
            on.setVisible(false);
            this.gL.addChild(off, 3); this.gL.addChild(on, 3);
            this.fv.push({ off: off, on: on });
        }
        // ---- nhóm giữa: SCORE + kẹo
        this.gC = new cc.Node();
        this.hud.addChild(this.gC, 1);
        this.scFrame = SDArt.sprite('hud.score');
        this.gC.addChild(this.scFrame, 1);
        // 6 chữ số như mockup; 7-8 chữ số thì thu dãy số cho vừa lòng khung (80 % bề ngang khung)
        this.scNum = SDUi.num(this.gC, T.score, 8, 'c', { pad: 6, adv: T.scoreAdv, maxW: SDPlay.M.score[2] * this.K * 0.8 });
        this.scNum.set(0);
        this.jPill = SDArt.sprite('hud.pillJelly');
        this.gC.addChild(this.jPill, 1);
        this.jIcon = SDArt.sprite('hud.jelly');
        this.gC.addChild(this.jIcon, 2);
        this.jNum = SDUi.num(this.gC, T.jelly, 6, 'l', { color: [104, 14, 7], plain: true, adv: T.jellyAdv });
        this.jNum.set(0);
        // ---- nhóm phải: xu + tạm dừng
        this.gR = new cc.Node();
        this.hud.addChild(this.gR, 1);
        this.coPill = SDUi.pill3(this.gR, 'hud.cp', SDPlay.M.coin[2] * K, 1);
        this.coIcon = SDArt.sprite('hud.coin');
        this.gR.addChild(this.coIcon, 2);
        this.coNum = SDUi.num(this.gR, T.coin, 6, 'c', { adv: T.coinAdv });
        this.coNum.set(0);
        this.pauseBtn = SDUi.btn(this, this.gR, 'hud.pause', 0, 0, { z: 5, hitW: 72, hitH: 72 }, function () { self.pauseGame(); });
        // quyền năng đang có (dưới chữ FEVER): biểu tượng + số giây
        this.pwBox = new cc.Node();
        this.gL.addChild(this.pwBox, 5);
        this.pwIcon = SDArt.sprite('it.M');
        this.pwIcon.setScale(this.pwIcon.sdK * 0.62);
        this.pwBox.addChild(this.pwIcon, 1);
        this.pwNum = SDUi.num(this.pwBox, 18, 2, 'l', {});
        this.pwNum.n.setPosition(20, 0);
        this.pwBox.setVisible(false);
        this.pwShown = '';
        this._layoutHud();
    },

    /**
     * Đặt HUD đúng toạ độ mockup (SDPlay.M) + lề tai thỏ: 3 nhóm (trái neo góc trên trái, giữa neo tâm trên, phải neo góc trên
     * phải), màn hẹp thì thu đều cả 3 nhóm (hudK); nhóm nào chạm vùng banner (giữa đỉnh màn) thì cả nhóm hạ xuống dưới banner
     * (giữ nguyên bố cục trong nhóm). Ghi this.hudBoxes (hộp thật từng khối, harness đo).
     */
    _layoutHud: function () {
        var K = this.K, M = SDPlay.M, HH = this.HH, W = this.W, S = this.S, i;
        var bw = this.bannerH > 0 ? SDAds.bannerWidth() : 0, bh = this.bannerH;
        var bx0 = (W - bw) * 0.5, bx1 = (W + bw) * 0.5;
        // màn hẹp (4:3 + tai thỏ): thu đều cả 3 nhóm cho vừa (tổng bề ngang 3 nhóm + lề + 2 khe 10 đv theo mockup)
        var need = (999.7 - 777.5 + 335.7 + 12.3 + 260.3) * K + 20;
        var hk = Math.min(1, (W - 2 * S) / need);
        this.hudK = hk;
        var u = function (px) { return px * K * hk; };
        // nhóm giữa: tâm màn, nhưng không lấn nhóm trái / phải
        var lEnd = S + u(335.7), rStart = W - S - u(1012 - 777.5), half = u(M.score[2] * 0.5);
        var cC = Math.max(lEnd + 8 + half, Math.min(rStart - 8 - half, W * 0.5));
        var drop = function (x0, x1, top) {        // top = px mockup mép trên của nhóm
            return bh > 0 && x1 > bx0 && x0 < bx1 ? Math.max(0, bh + 4 - u(top)) : 0;
        };
        // nhóm trái: gốc = góc trên trái (sau lề tai thỏ)
        var lx0 = S + u(M.heart[0] - M.heart[2] / 2), dl = drop(lx0, lEnd, 13.9);
        this.gL.setPosition(S, HH - dl); this.gL.setScale(hk);
        var L = function (n, mx, my) { n.setPosition(mx * K, -my * K); };
        L(this.heart, M.heart[0], M.heart[1]);
        L(this.en.node, M.en[0], M.en[1]);
        // ENERGY: '%' sát mép phải rãnh, chữ số ngay trước '%' (bề ngang '%' theo font thật)
        var exr = this.en.hx + this.en.hw * 0.5 - 7;
        this.enPctSign.setPosition(exr, this.en.hy + 1);
        this.enPct.n.setPosition(exr - this.enPctSign.textW(), this.en.hy + 1);
        for (i = 0; i < 5; i++) { L(this.fv[i].off, M.fv0[0] + M.fvStep * i, M.fv0[1]); L(this.fv[i].on, M.fv0[0] + M.fvStep * i, M.fv0[1]); }
        L(this.pwBox, M.fv0[0] + M.fvStep * 5 + 8, M.fv0[1]);
        // nhóm giữa: gốc = tâm trên
        var dc = drop(cC - half, cC + half, 5.8);
        this.gC.setPosition(cC, HH - dc); this.gC.setScale(hk);
        var C = function (n, mx, my) { n.setPosition((mx - 506) * K, -my * K); };
        C(this.scFrame, M.score[0], M.score[1]);
        C(this.scNum.n, M.scoreNum[0], M.scoreNum[1]);
        C(this.jPill, M.jelly[0], M.jelly[1]);
        C(this.jIcon, M.jIcon[0], M.jIcon[1]);
        C(this.jNum.n, M.jNum[0], M.jNum[1]);
        // nhóm phải: gốc = góc trên phải (trước lề tai thỏ)
        var dr = drop(rStart, W - S, 8.5);
        this.gR.setPosition(W - S, HH - dr); this.gR.setScale(hk);
        var R = function (n, mx, my) { n.setPosition(-(1012 - mx) * K, -my * K); };
        R(this.coPill, M.coin[0], M.coin[1]);
        R(this.coIcon, M.coIcon[0], M.coIcon[1]);
        R(this.coNum.n, M.coNum[0], M.coNum[1]);
        R(this.pauseBtn.n, M.pause[0], M.pause[1]);
        // hộp thật (đv màn) để harness đo
        var y = function (my, d) { return HH - d - u(my); };
        var cx = function (mx) { return cC + u(mx - 506); }, rx = function (mx) { return W - S - u(1012 - mx); }, lx = function (mx) { return S + u(mx); };
        this.hudBoxes = {
            energy: { x0: lx0, x1: lEnd, y0: y(75.8, dl), y1: y(13.9, dl) },
            fever: { x0: lx(M.fv0[0] - 23), x1: lx(M.fv0[0] + M.fvStep * 4 + 23), y0: y(128.5, dl), y1: y(84.9, dl) },
            score: { x0: cC - half, x1: cC + half, y0: y(143.5, dc), y1: y(5.8, dc) },          // khung SCORE + ô kẹo (mockup: ô kẹo nhét dưới khung)
            coin: { x0: rx(M.coin[0] - M.coin[2] / 2), x1: rx(M.coin[0] + M.coin[2] / 2), y0: y(64, dr), y1: y(20, dr) },
            pause: { x0: rx(M.pause[0] - M.pause[2] / 2), x1: rx(M.pause[0] + M.pause[2] / 2), y0: y(M.pause[1] + M.pause[2] / 2, dr), y1: y(M.pause[1] - M.pause[2] / 2, dr) }
        };
    },

    _buildControls: function () {
        var K = this.K, M = SDPlay.M;
        this.ctrl = new cc.Node();
        this.addChild(this.ctrl, 11);
        var mk = function (key, x, y) {
            var sp = SDArt.sprite(key);
            if (sp.setCascadeOpacityEnabled) sp.setCascadeOpacityEnabled(true);
            sp.setPosition(x, y);
            sp.setOpacity(235);
            return sp;
        };
        this.jumpBtn = mk('hud.jump', this._mx(M.jump[0], 'l'), (627 - M.jump[1]) * K);
        this.slideBtn = mk('hud.slide', this._mx(M.slide[0], 'r'), (627 - M.slide[1]) * K);
        this.ctrl.addChild(this.jumpBtn, 1);
        this.ctrl.addChild(this.slideBtn, 1);
        this.jumpBtn.sdW = M.jump[2] * K; this.slideBtn.sdW = M.slide[2] * K;
        this.jumpK = this.jumpBtn.getScale(); this.slideK = this.slideBtn.getScale();
    },

    _buildFx: function () {
        this.pts = [];
        for (var i = 0; i < 4; i++) {
            var l = SDArt.label('+0', 20, { color: [255, 240, 140] });
            l.setVisible(false);
            this.fxL.addChild(l, 20);
            this.pts.push(l);
        }
        this.ptI = 0;
        this.banner = SDArt.label('', 34, { color: [255, 236, 120], edge: [140, 20, 40] });
        this.banner.setPosition(this.W * 0.5, this.HH * 0.6);
        this.banner.setVisible(false);
        this.addChild(this.banner, 12);
    },

    _hints: function (P) {
        this.hint = null;
        if (P.runs > 2) return;
        var self = this, W = this.W, S = this.S;
        var a = SDArt.label(SDText.T.tapJump, 17, {}), b = SDArt.label(SDText.T.holdSlide, 17, {});
        // trên đầu nhân vật (đỉnh hình ~ GY + 111), dưới HUD
        var hy = this.GY + 150;
        a.setPosition(Math.max(S + 150, W * 0.25), hy);
        b.setPosition(Math.min(W - S - 150, W * 0.75), hy);
        SDArt.fit(a, W * 0.45); SDArt.fit(b, W * 0.45);
        this.addChild(a, 12); this.addChild(b, 12);
        var pulse = function (n) { n.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 140), cc.fadeTo(0.5, 255)))); };
        pulse(a); pulse(b);
        this.hint = { a: a, b: b, t: 9, two: false };
        SDDiag.later(this, 9.5, function () { self._hideHint('a'); self._hideHint('b'); });
    },

    _hideHint: function (w) {
        var h = this.hint;
        if (!h || !h[w] || h[w].sdGone) return;
        h[w].sdGone = true;
        h[w].stopAllActions();
        h[w].runAction(cc.sequence(cc.fadeOut(0.25), cc.hide()));
    },

    // ================================================================== nhập
    _touches: function (ts, ph) {
        for (var i = 0; i < ts.length; i++) {
            var t = ts[i], pt = t.getLocation(), id = t.getID();
            if (ph === 'b') {
                if (SDUi.route(this, 'b', pt)) { this._tBtn = this._tBtn || {}; this._tBtn[id] = 1; continue; }
                if (this.state !== 'run') continue;
                if (pt.x < this.W * 0.5 || this.run.fever > 0) {
                    this._jumpPress();
                    this._tJump = this._tJump || {};
                    if (!this._tJump[id]) { this._tJump[id] = 1; this.jumpTouches++; this._holdState(); }
                }
                else { this._tSlide = this._tSlide || {}; if (!this._tSlide[id]) { this._tSlide[id] = 1; this.slideTouches++; } this._slideState(); }
            } else {
                if (this._tBtn && this._tBtn[id]) { this._tBtn[id] = 0; SDUi.route(this, ph, pt); continue; }
                if (this._tSlide && this._tSlide[id]) { this._tSlide[id] = 0; this.slideTouches = Math.max(0, this.slideTouches - 1); this._slideState(); }
                if (this._tJump && this._tJump[id]) { this._tJump[id] = 0; this.jumpTouches = Math.max(0, this.jumpTouches - 1); this._holdState(); }
            }
        }
    },

    _jumpPress: function () {
        if (this.state !== 'run' || this.pops.length) return;
        this.inp.jump = true;
        this.jumpBtn.stopAllActions();
        this.jumpBtn.setScale(this.jumpK * 0.88);
        this.jumpBtn.runAction(cc.scaleTo(0.12, this.jumpK));
        if (this.hint) this._hideHint('a');
    },

    _slideState: function () {
        var on = this.slideTouches > 0 || this.keySlide;
        this.inp.slide = on;
        this.slideBtn.setScale(this.slideK * (on ? 0.88 : 1));
        if (on && this.hint) this._hideHint('b');
    },

    _holdState: function () { this.inp.hold = this.jumpTouches > 0 || this.keyJump; },

    _clearInput: function () {
        this.inp.jump = false; this.inp.slide = false; this.slideTouches = 0; this.keySlide = false; this._tSlide = {};
        this.inp.hold = false; this.jumpTouches = 0; this.keyJump = false; this._tJump = {};
        if (this.slideBtn) this.slideBtn.setScale(this.slideK);
    },

    // ================================================================== vòng chính
    update: function (dt) {
        dt = Math.min(dt || 0, 0.05);
        this.timeT += dt;
        var R = this.run;
        if (this.state === 'run' && !this.pops.length) {
            this.acc += dt;
            var n = 0;
            while (this.acc >= this.DT && n < 4) {
                if (this.autoInput) this.autoInput(R, this.inp);
                R.step(this.DT, this.inp);
                this.inp.jump = false;
                this.acc -= this.DT;
                n++;
                this._events();
                if (R.dead || this.state !== 'run') break;
            }
            if (this.acc > this.DT * 4) this.acc = 0;
            if (R.gen && R.gen.end < R.x + 2400) {
                R.gen.fill(R.x + 2400);
                R.prune(R.x - 700);
            }
        } else if (this.state === 'dying') {
            this.dieT += dt;
            if (this.dieT >= 1.05 && !this._dyingDone) {
                this._dyingDone = true;
                this._afterDeath();
            }
        }
        this._render(dt);
    },

    _events: function () {
        var E = this.run.events, C = this.C;
        for (var i = 0; i < E.length; i++) {
            var e = E[i], t = e.t;
            if (t === 'jump') { SDSound.play('jump'); this.ha.takeoff = 0.08; if (this.hint && !this.hint.two) this._hint2(); }
            else if (t === 'djump') { SDSound.play('djump'); this.ha.spin = 6 / this.skin.spin.fps; this._fx('fx.twinkle', this.run.x, this.run.y + 10, 1.6, 0.3); }
            else if (t === 'land') { this.ha.land = 0.07; }
            else if (t === 'slide') { SDSound.play('slide'); this.ha.slideT = 0; }
            else if (t === 'hit') {
                SDSound.play('hit');
                this.ha.hit = 0.36;
                this.shakeT = 0.22;
                this._fx('fx.flash', this.run.x + 20, this.run.y + 46, 0.9, 0.25, [255, 120, 120]);
                this._fx('fx.star', this.run.x + 10, this.run.y + 80, 1.1, 0.45);
                this.heart.stopAllActions();
                this.heart.setScale(this.heart.sdK * 1.4);
                this.heart.runAction(cc.scaleTo(0.25, this.heart.sdK));
            } else if (t === 'smash') { SDSound.play('smash'); this._smash(e.a); }
            else if (t === 'candy') {
                // tiếng kẹo dồn nhịp: cao dần theo combo, 8 nốt một vòng
                if (e.a.k === 'B') SDSound.play('big'); else SDSound.play('candy', 1 + (this.run.combo % 8) * 0.05);
                if (e.a.k === 'B' && this.run.M.sk && this.run.M.sk.k === 'royal') this._skillPose();     // SUGAR QUEEN: kẹo to thành xu
                this._grab(e.a, e.a.k === 'B' ? C.PTS.B : 0);
            }
            else if (t === 'coin') { SDSound.play('coin'); this._grab(e.a, 0); this._bump(this.coIcon, this.coIcon.sdK); }
            else if (t === 'heart') { SDSound.play('heart'); this._grab(e.a, 0); this._say(SDText.T.heart, [255, 150, 180]); this._bump(this.heart, this.heart.sdK); }
            else if (t === 'power') { this._power(e.a); }
            else if (t === 'power_end') { this.pwShown = ''; }
            else if (t === 'combo') { SDSound.play('combo'); this._say(SDText.T.combo + ' x' + e.a, [255, 220, 120]); }
            else if (t === 'letter') { SDSound.play('power'); this._grab(e.a, C.FV_PTS); this._litBump(e.a.n); }
            else if (t === 'fever') { for (var j = 0; j < e.a.length; j++) this._itemOff(e.a[j]); this._feverOn(); }
            else if (t === 'fly') { SDSound.play('jump'); this.ha.flyT = 0.25; }
            else if (t === 'fever_end') { this._say(SDText.T.feverEnd, [255, 236, 120]); this.rays.setVisible(false); }
            else if (t === 'dead') { this._onDead(e.a); }
            else if (t === 'revive') { SDSound.play('revive'); this.ha.revive = 0.7; }
            // kỹ năng hero / năng lực thú: khung KỸ NĂNG của hero / thú (kit3) thay chữ báo, tiếng giữ
            else if (t === 'skill') { if (e.a !== 'bounce' && e.a !== 'dash') SDSound.play('power'); this._skillPose(); }
            else if (t === 'shield') { SDSound.play('smash'); this._fx('fx.flash', this.run.x + 20, this.run.y + 46, 1.0, 0.3, [160, 220, 255]); this._skillPose(); }
            else if (t === 'sweet') { this._smash(e.a); }
            else if (t === 'pet') { if (e.a === 'rebirth' || e.a === 'cushion') { SDSound.play('revive'); this.ha.revive = 0.7; } this._petPose(); }
        }
        E.length = 0;
    },

    _hint2: function () {
        var h = this.hint;
        h.two = true;
        var l = SDArt.label(SDText.T.tapTwice, 18, { color: [255, 240, 150] });
        l.setPosition(this.W * 0.5, this.HH * 0.56);
        SDArt.fit(l, this.W - 40);
        this.addChild(l, 12);
        l.runAction(cc.sequence(cc.delayTime(2.6), cc.fadeOut(0.3), cc.removeSelf()));
    },

    _litBump: function (n) {
        var f = this.fv[n];
        if (!f) return;
        f.on.setVisible(true);
        f.off.setVisible(false);
        f.on.stopAllActions();
        f.on.setScale(f.on.sdK * 1.6);
        f.on.runAction(cc.scaleTo(0.25, f.on.sdK).easing(cc.easeBackOut()));
    },

    _feverOn: function () {
        SDSound.play('best');
        this._say(SDText.T.fever, [255, 210, 90]);
        this.rays.setVisible(true);
        this._fx('fx.glitter', this.run.x, this.run.y + 60, 1.8, 0.6);
        for (var i = 0; i < 5; i++) this._litBump(i);
        var P = SDSave.get();
        if (!P.fvTip) {
            P.fvTip = 1;
            var l = SDArt.label(SDText.T.flyTip, 20, { color: [255, 240, 150] });
            l.setPosition(this.W * 0.5, this.HH * 0.5);
            this.addChild(l, 12);
            l.runAction(cc.sequence(cc.delayTime(2.4), cc.fadeOut(0.3), cc.removeSelf()));
        }
    },

    _power: function (it) {
        var k = it.k;
        SDSound.play('power');
        if (k === 'M') { SDSound.play('magnet'); this._say(SDText.T.magnet, [140, 220, 255]); }
        else if (k === 'G') { SDSound.play('giant'); this._say(SDText.T.giant, [255, 170, 210]); this.ha.giantPose = 0.3; }
        else { this._say(SDText.T.dash, [255, 230, 120]); }
        this._grab(it, 0);
        this._fx('fx.glitter', this.run.x, this.run.y + 60, 1.4, 0.5);
        var f = SDArt.frame(SDKit.A['it.' + k].f);
        if (f) this.pwIcon.setSpriteFrame(f);
        this.pwShown = k;
        this.pwNum.set(-1);
    },

    _onDead: function (why) {
        this.state = 'dying';
        this.dieT = 0;
        this._dyingDone = false;
        this.ha.downT = 0;
        this._clearInput();
        SDSound.play(why === 'fall' ? 'fall' : 'over');
        SDSound.music(false);
        this._say(why === 'fall' ? SDText.T.fallOut : SDText.T.hpOut, [255, 200, 220]);
    },

    _afterDeath: function () {
        var R = this.run;
        if (R.revives === 0 && SDAds.rewardReady()) this._revivePop();
        else this._result();
    },

    // ================================================================== vẽ
    _render: function (dt) {
        var R = this.run, W = this.W, HH = this.HH, GY = this.GY;
        // camera: giữ đỉnh hình nhân vật dưới mép trên màn (trừ banner); rơi hố thì đứng yên
        this.camX = R.x - this.PX;
        var heroTop = R.y + 111 * this.hk, lim = HH - GY - 36 - this.bannerH * 0.6;
        var ty = Math.max(0, heroTop - lim);
        if (R.dead === 'fall') ty = this.camY;
        this.camY += (ty - this.camY) * Math.min(1, dt * 5);
        var sx = 0, sy = 0;
        if (this.shakeT > 0) {
            this.shakeT -= dt;
            sx = Math.sin(this.timeT * 90) * 5 * (this.shakeT / 0.22);
            sy = Math.cos(this.timeT * 77) * 3 * (this.shakeT / 0.22);
        }
        this.world.setPosition(-this.camX + sx, GY - this.camY + sy);
        // nền xa (thị sai 0,2 ngang, 0,25 dọc)
        var per = this.bgW * 2, off = (this.camX * 0.2) % per;
        if (off < 0) off += per;
        var by = -this.camY * 0.25;
        for (var i = 0; i < 4; i++) this.bg[i].setPosition(-off + i * this.bgW, by);   // lật gương tại chỗ (setFlippedX không dời hình)
        this._drawMid();
        var vl = this.camX - 80, vr = this.camX + W + 80;
        this._scanFloors();
        this._drawRuns(vr);
        this._drawObs(vl, vr);
        this._drawItems(vl, vr);
        this._recycle(vl);
        this._drawHero(dt);
        this._drawPet(dt);
        this._drawHud(dt);
    },

    _drawMid: function () {
        var mx = this.camX * 0.5, base = this.GY + 128 - this.camY * 0.5;
        this.mid.setPosition(-mx, base);
        var vr = mx + this.W + 300, vl = mx - 400, KEYS = SDPlay.MID;
        while (this.midNext < vr) {
            var key = KEYS[Math.floor(this._midRnd() * KEYS.length) % KEYS.length];
            if (this.midItems.length && this.midItems[this.midItems.length - 1].key === key) key = KEYS[(KEYS.indexOf(key) + 1) % KEYS.length];
            var d = SDKit.A[key], sp = this._get(this._pool(this.mid, 'm', d.f));
            sp.setAnchorPoint(0.5, SDKit.bottomAy(d.f));
            sp.setScale(SDArt.scaleOf(key));
            var w = SDUi.contentPx(key).w * SDArt.scaleOf(key);
            var x = this.midNext + w * 0.5;
            sp.setPosition(x, 0);
            this.midItems.push({ sp: sp, xr: x + w * 0.5, key: key });
            this.midNext = x + w * 0.5 + 60 + this._midRnd() * 160;
        }
        var I = this.midItems;
        while (I.length && I[0].xr < vl) { this._put(I[0].sp); I.shift(); }
    },

    // ---- bể sprite theo (lớp, khung)
    _pool: function (layer, lname, frame) {
        var key = lname + '|' + frame, p = this.pools[key];
        if (!p) { p = { layer: layer, frame: frame, free: [] }; this.pools[key] = p; }
        return p;
    },
    _get: function (p) {
        var sp = p.free.length ? p.free.pop() : null;
        if (!sp) {
            sp = SDArt.spriteF(p.frame);
            p.layer.addChild(sp, 0);
        } else sp.setVisible(true);
        sp.sdPool = p;
        return sp;
    },
    _put: function (sp) {
        if (!sp || !sp.sdPool) return;
        sp.stopAllActions();
        sp.setVisible(false);
        sp.setOpacity(255);
        sp.setRotation(0);
        sp.setFlippedX(false);
        sp.sdPool.free.push(sp);
    },

    // ---- đất: gom đoạn liền cùng loại / cao (qua mép đoạn ghép) thành "dải" vẽ dần theo khung nhìn
    _scanFloors: function () {
        var F = this.run.floors, i = F.length - 1;
        while (i >= 0 && !F[i].sdR) i--;
        for (i = i + 1; i < F.length; i++) {
            var f = F[i], r = null;
            for (var j = this.runs.length - 1; j >= 0 && j >= this.runs.length - 6; j--) {
                var q = this.runs[j];
                if (!q.final && q.k === f.k && q.y === f.y && Math.abs(q.x1 - f.x0) < 0.5) { r = q; break; }
            }
            if (r) r.x1 = f.x1;
            else {
                r = { k: f.k, y: f.y, x0: f.x0, x1: f.x1, c: f.x0, started: false, ended: false, final: false };
                this.runs.push(r);
            }
            f.sdR = r;
        }
        var end = this.run.gen ? this.run.gen.end : 1e12;
        for (i = 0; i < this.runs.length; i++) if (!this.runs[i].final && (end > this.runs[i].x1 + 0.5 || !this.run.gen)) this.runs[i].final = true;
    },

    /** Mặt đất kế tiếp (đầu dải 'g' sau x) — mép phải của hố. */
    _nextGround: function (x) {
        var F = this.run.floors;
        for (var i = 0; i < F.length; i++) if (F[i].k === 'g' && F[i].x0 >= x - 0.5) return F[i].x0;
        return x + 400;
    },

    _drawRuns: function (vr) {
        var G = SDKit.GROUND, k = G.k, rs = this.runs, i;
        var tileW = SDKit.piece(G.tile).w * k, capRW = SDKit.piece(G.capR).w * k, capLW = SDKit.piece(G.capL).w * k;
        for (i = 0; i < rs.length; i++) {
            var r = rs[i];
            if (r.x0 > vr) continue;
            if (r.k === 'p') { if (!r.started) this._platform(r); continue; }
            if (!r.started) {
                r.started = true;
                if (r.k === 'g' && r.x0 <= 0.5) { r.c = r.x0 - tileW * 3; }          // đầu ván: đất trải sang trái ngoài màn
                else { this._walk(r, G.capL, r.x0); r.c = r.x0 + capLW - 0.6; }
            }
            while (r.c < vr && r.c < r.x1 - capRW - 1) {
                var cx = r.c;
                if (cx + tileW > r.x1 - capRW + 0.5) { if (!r.final) break; cx = r.x1 - capRW - tileW + 0.6; }
                this._walk(r, G.tile, cx);
                r.c = cx + tileW - 0.6;                  // chồng 0,6 đv ở tâm cột thép: không hở vạch khi toạ độ lẻ
            }
            if (r.final && !r.ended && r.x1 - capRW < vr && r.c >= r.x1 - capRW - 1) {
                r.ended = true;
                this._walk(r, G.capR, r.x1 - capRW);
                if (r.k === 'g') {
                    this._river(r.x1, this._nextGround(r.x1));
                    if (this.holes < 3) {      // biển "!" trước 3 hố đầu ván (dạy người mới)
                        this.holes++;
                        var d = SDKit.A['dc.sign'], sg = this._get(this._pool(this.decoL, 'deco', d.f));
                        sg.setAnchorPoint(0.5, SDKit.bottomAy(d.f));
                        sg.setScale(SDArt.scaleOf('dc.sign'));
                        sg.setPosition(r.x1 - G.signBefore, r.y);
                        this.tiles.push({ sp: sg, xr: r.x1 });
                    }
                }
            }
        }
        // dải đã qua hẳn bên trái
        var vl = this.camX - 400;
        for (i = rs.length - 1; i >= 0; i--) if (rs[i].x1 < vl && (rs[i].ended || rs[i].k === 'p')) rs.splice(i, 1);
    },

    /** Một mảnh đường băng: mép trái tại xb, mặt đứng = r.y. Khối nâng: xếp tầng xuống tới dưới mặt đất (tầng dưới nằm sau). */
    _walk: function (r, fname, xb) {
        var G = SDKit.GROUND, g = SDKit.piece(fname), k = G.k, layer = r.k === 'g' ? this.groundL : this.blockL;
        var ay = 1 - g.surf / g.h, body = (g.bot - g.surf) * k, wb = g.w * k;
        var y = r.y, depth = 0;
        this.zc++;
        while (depth < 4) {
            var sp = this._get(this._pool(layer, r.k === 'g' ? 'g' : 'b', fname));
            sp.setAnchorPoint(0, ay);
            sp.setScale(k);
            sp.setPosition(xb, y);
            sp.setLocalZOrder(this.zc - depth * 100000);
            this.tiles.push({ sp: sp, xr: xb + wb + 40 });
            if (r.k === 'g' || y - body <= -this.GY) break;
            y = y - body + 4;
            depth++;
        }
    },

    /** Sông sô-cô-la trong hố [x0, x1]: tấm nối đuôi lật gương xen kẽ, nằm SAU đường băng (mép tràn vào dưới thân đường). */
    _river: function (x0, x1) {
        var G = SDKit.GROUND, g = SDKit.piece(G.river), d = SDKit.A['gd.river'];
        var k = d.h / Math.max(1, g.h - g.surf - (g.padT || 0)), w = g.w * k, x = x0 - 30, n = 0;
        while (x < x1 + 30 && n < 12) {
            var sp = this._get(this._pool(this.riverL, 'rv', G.river));
            sp.setAnchorPoint(0, 1 - g.surf / g.h);
            sp.setScale(k);
            sp.setFlippedX(n % 2 === 1);
            sp.setPosition(x, G.riverY);
            this.tiles.push({ sp: sp, xr: x + w + 40 });
            x += w - 0.5;
            n++;
        }
    },

    /** Bục nổi: trái + n giữa + phải, kéo ngang cho vừa đúng dải (chồng 0,4 đv: không hở vạch khi phóng lẻ). */
    _platform: function (r) {
        r.started = true;
        var G = SDKit.GROUND, k = G.k;
        var gl = SDKit.piece(G.pfL), gm = SDKit.piece(G.pfM), gr = SDKit.piece(G.pfR);
        var wl = (gl.w - (gl.padL || 0)) * k, wm = gm.w * k, wr = (gr.w - 6) * k;
        var L = r.x1 - r.x0 + 8;
        var n = Math.max(0, Math.round((L - wl - wr) / wm)), sx = L / (wl + n * wm + wr);
        var x = r.x0 - 4;
        var parts = [G.pfL];
        for (var i = 0; i < n; i++) parts.push(G.pfM);
        parts.push(G.pfR);
        this.zc++;
        for (i = 0; i < parts.length; i++) {
            var g = SDKit.piece(parts[i]);
            var sp = this._get(this._pool(this.platL, 'p', parts[i]));
            sp.setAnchorPoint(i === 0 ? (gl.padL || 0) / gl.w : 0, 1 - g.surf / g.h);
            sp.setScale(k * sx, k);
            sp.setPosition(x, r.y);
            sp.setLocalZOrder(this.zc);
            var w = (i === 0 ? wl : i === parts.length - 1 ? wr : wm) * sx;
            x += w - 0.4;
            this.tiles.push({ sp: sp, xr: x + 40 });
        }
    },

    // ---- chướng ngại
    _drawObs: function (vl, vr) {
        var O = this.run.obs, G = SDKit.GROUND;
        for (var i = 0; i < O.length; i++) {
            var ob = O[i], v = ob.sdV;
            if (ob.x0 > vr) break;
            if (!v) {
                if (ob.gone || ob.x1 < vl) continue;
                var cx = (ob.x0 + ob.x1) * 0.5;
                v = ob.sdV = { sps: [], fly: false };
                if (ob.k === 'H') {
                    // móc kẹo: mép dưới chữ J = mép dưới hộp va chạm; cột kẹo từ móc lên quá đỉnh màn
                    var hd = SDKit.A['ob.H'], hg = SDKit.piece(hd.f), hk = SDArt.scaleOf('ob.H');
                    var hook = this._get(this._pool(this.obL, 'o', hd.f));
                    hook.setAnchorPoint((hg.bx0 + hg.bx1) * 0.5 / hg.w, (hg.h - hg.by1) / hg.h);
                    hook.setScale(hk);
                    hook.setPosition(cx, ob.y0 - 2);
                    hook.setLocalZOrder(2);
                    v.sps.push(hook);
                    var px = cx + (SDPlay.HOOK_CHAIN - 0.5) * (hg.bx1 - hg.bx0) * hk;
                    var top = ob.y0 - 2 + (hg.by1 - hg.by0) * hk * 0.8;
                    var pg = SDKit.piece(G.pole), pk = SDArt.scaleOf('ob.pole'), sh = pg.h * pk - 0.5;
                    var need = Math.min(16, Math.ceil((this.HH + 260 - top) / sh));
                    for (var j = 0; j < need; j++) {
                        var rp = this._get(this._pool(this.obL, 'o', G.pole));
                        rp.setAnchorPoint((pg.bx0 + pg.bx1) * 0.5 / pg.w, 0);
                        rp.setScale(pk);
                        rp.setPosition(px, top + j * sh);
                        rp.setLocalZOrder(1);
                        v.sps.push(rp);
                    }
                } else {
                    var sp = this._obSprite(ob.k === 'r' ? 'ob.r' : ob.k === 'b' ? 'ob.b' : 'ob.T');
                    sp.setPosition(cx, ob.y0);
                    v.sps.push(sp);
                }
            } else if (ob.gone && !v.fly) {
                this._obGone(ob, false);
            }
        }
    },

    _obSprite: function (key) {
        var d = SDKit.A[key], sp = this._get(this._pool(this.obL, 'o', d.f));
        sp.setAnchorPoint(0.5, SDKit.bottomAy(d.f));
        sp.setScale(SDArt.scaleOf(key));
        sp.setLocalZOrder(0);
        return sp;
    },

    /** Chướng ngại bị phá (khổng lồ / lướt): văng lên + xoay + mờ; bị dọn khi hồi sinh / FEVER: mờ tại chỗ. */
    _obGone: function (ob, smash) {
        var v = ob.sdV, self = this;
        if (!v || v.fly) return;
        v.fly = true;
        for (var i = 0; i < v.sps.length; i++) {
            var sp = v.sps[i], done = (function (s) { return cc.callFunc(function () { self._put(s); }); })(sp);
            if (smash && i === 0) {
                sp.runAction(cc.sequence(cc.spawn(cc.moveBy(0.5, cc.p(220, 160)).easing(cc.easeOut(2)), cc.rotateBy(0.5, 300), cc.fadeOut(0.5)), done));
            } else sp.runAction(cc.sequence(cc.fadeOut(0.25), done));
        }
        v.sps = [];
    },

    _smash: function (ob) {
        this._fx('fx.flash', (ob.x0 + ob.x1) * 0.5, ob.y0 + 30, 1.0, 0.3);
        this._fx('fx.star', (ob.x0 + ob.x1) * 0.5, ob.y0 + 50, 1.0, 0.4);
        this.shakeT = 0.12;
        this._obGone(ob, true);
    },

    // ---- vật phẩm
    _itemKey: function (it) {
        if (it.k === 'c') return 'it.c' + (Math.floor(it.x / 40) % 5);
        if (it.k === 'L') return 'it.L' + it.n;
        return 'it.' + it.k;
    },

    _drawItems: function (vl, vr) {
        var I = this.run.items, t = this.timeT;
        for (var i = 0; i < I.length; i++) {
            var it = I[i], v = it.sdV;
            if (it.x > vr + 40 && !it.mag) break;
            if (it.got) continue;
            if (!v) {
                if (it.x < vl) continue;
                var key = this._itemKey(it), d = SDKit.A[key];
                if (!d) continue;
                var sp = this._get(this._pool(this.itemL, 'i', d.f));
                sp.setAnchorPoint(0.5, 0.5);
                sp.setScale(SDArt.scaleOf(key));
                sp.setLocalZOrder(2);
                v = it.sdV = { sp: sp, glow: null, ph: (it.x * 0.013) % 6.28 };
                if (it.k === 'M' || it.k === 'G' || it.k === 'D' || it.k === 'h' || it.k === 'L') {
                    var g = this._get(this._pool(this.itemL, 'i', SDKit.A['fx.glow'].f));
                    g.setScale(SDArt.scaleOf('fx.glow') * (it.k === 'h' || it.k === 'L' ? 0.7 : 1));
                    g.setLocalZOrder(1);
                    g.setOpacity(200);
                    v.glow = g;
                }
            }
            var bob = v.glow ? Math.sin(t * 4 + v.ph) * 4 : 0;
            v.sp.setPosition(it.x, it.y + bob);
            if (v.glow) { v.glow.setPosition(it.x, it.y + bob); v.glow.setRotation((t * 40) % 360); }
            if (it.x < vl) this._itemOff(it);
        }
    },

    _itemOff: function (it) {
        var v = it.sdV;
        if (!v) return;
        this._put(v.sp);
        if (v.glow) this._put(v.glow);
        it.sdV = null;
    },

    /** Nhặt: hình bay vụt lên + phóng + mờ rồi trả bể; kẹo to / chữ nổi điểm. */
    _grab: function (it, pts) {
        var v = it.sdV, self = this;
        if (!v) return;
        it.sdV = null;
        var sp = v.sp, k = sp.getScale();
        sp.stopAllActions();
        sp.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.16, k * 1.6), cc.moveBy(0.16, cc.p(10, 26)), cc.fadeOut(0.16)),
            cc.callFunc(function () { self._put(sp); })));
        if (v.glow) this._put(v.glow);
        if (it.k === 'c' || it.k === 'p') return;
        this._fx('fx.twinkle', it.x, it.y, 1.4, 0.25);
        if (pts > 0) this._pts(it.x, it.y + 20, pts);
    },

    _pts: function (x, y, n) {
        var l = this.pts[this.ptI];
        this.ptI = (this.ptI + 1) % this.pts.length;
        l.stopAllActions();
        l.setText('+' + n);
        l.setVisible(true);
        l.setOpacity(255);
        l.setPosition(x, y);
        l.runAction(cc.sequence(cc.moveBy(0.6, cc.p(0, 50)), cc.hide()));
        l.runAction(cc.sequence(cc.delayTime(0.35), cc.fadeOut(0.25)));
    },

    _fx: function (key, x, y, k, dur, col) {
        var d = SDKit.A[key], self = this;
        var sp = this._get(this._pool(this.fxL, 'f', d.f));
        sp.setAnchorPoint(0.5, 0.5);
        var s = SDArt.scaleOf(key) * (k || 1);
        sp.setScale(s * 0.4);
        sp.setPosition(x, y);
        sp.setOpacity(255);
        if (col) sp.setColor(cc.color(col[0], col[1], col[2])); else sp.setColor(cc.color(255, 255, 255));
        sp.runAction(cc.sequence(cc.spawn(cc.scaleTo(dur, s), cc.fadeOut(dur)), cc.callFunc(function () { self._put(sp); })));
    },

    _say: function (text, col) {
        var b = this.banner;
        b.stopAllActions();
        b.setText(text);
        if (col) b.setTextColor(col);
        b.setVisible(true);
        b.setOpacity(255);
        b.setScale(0.5);
        b.runAction(cc.sequence(cc.scaleTo(0.22, 1).easing(cc.easeBackOut()), cc.delayTime(0.7), cc.fadeOut(0.3), cc.hide()));
    },

    _bump: function (node, k) {
        node.stopAllActions();
        node.setScale((k || 1) * 1.2);
        node.runAction(cc.scaleTo(0.18, k || 1));
    },

    _recycle: function (vl) {
        var T = this.tiles;
        for (var i = T.length - 1; i >= 0; i--) {
            if (T[i].xr < vl) {
                this._put(T[i].sp);
                T[i] = T[T.length - 1];
                T.pop();
            }
        }
        var O = this.run.obs;
        for (i = 0; i < O.length; i++) {
            var ob = O[i];
            if (ob.x1 >= vl) break;
            if (ob.sdV && !ob.sdV.fly) {
                for (var j = 0; j < ob.sdV.sps.length; j++) this._put(ob.sdV.sps[j]);
                ob.sdV.sps = [];
                ob.sdV.fly = true;
            }
        }
    },

    // ---- nhân vật
    _heroFrame: function (dt) {
        var R = this.run, H = this.skin, a = this.ha, C = this.C;
        a.tilt = 0;
        if (a.skill > 0) a.skill -= dt;
        if (a.takeoff > 0) a.takeoff -= dt;
        if (a.land > 0) a.land -= dt;
        if (a.spin > 0) a.spin -= dt;
        if (a.hit > 0) a.hit -= dt;
        if (a.revive > 0) a.revive -= dt;
        if (a.giantPose > 0) a.giantPose -= dt;
        if (a.flyT > 0) a.flyT -= dt;
        if (R.dead) {
            if (R.dead === 'fall') return H.fall;
            a.downT += dt;
            var df = H.down.f;
            return df[Math.min(df.length - 1, Math.floor(a.downT * H.down.fps))];
        }
        if (R.fever > 0) {
            a.runPh += dt;
            if (R.vy > -40 || a.flyT > 0) return H.fly.f[Math.floor(a.runPh * H.fly.fps) % H.fly.f.length];
            a.tilt = H.dive.tilt || 0;           // hero mới: lao = khung bay nghiêng đầu xuống
            return H.dive.f[Math.floor(a.runPh * H.dive.fps) % H.dive.f.length];
        }
        if (a.revive > 0) return H.revive.f[Math.floor((0.7 - a.revive) * H.revive.fps) % 2];
        if (a.giantPose > 0) return H.giant;
        if (a.hit > 0) return H.hit.f[Math.min(2, Math.floor((0.36 - a.hit) * H.hit.fps))];
        // kỹ năng kích (không đè dáng trượt: hộp va chạm thấp): khung 1 rồi khung 2 (đỉnh hiệu ứng)
        if (a.skill > 0 && !R.slide) return H.skill.f[a.skill > SDPlay.SKILL_T - 0.2 ? 0 : 1];
        // COTTON FAIRY lượn (giữ nhảy, rơi chậm bị kẹp): khung kỹ năng (cánh xoè) luân phiên
        if (!R.ground && this.inp.hold && R.jumpsMax > 2 && R.M.sk && R.vy <= -R.M.sk.val + 1) {
            a.runPh += dt;
            return H.skill.f[Math.floor(a.runPh * H.skill.fps) % 2];
        }
        if (R.dash > 0 && R.ground) { a.runPh += dt * H.dash.fps; return H.dash.f[Math.floor(a.runPh) % 3]; }
        if (R.slide) {
            a.slideT += dt;
            a.wasSlide = true;
            if (a.slideT < 0.07) return H.slideIn;
            return H.slide.f[Math.floor(a.slideT * H.slide.fps) % 2];
        }
        if (a.wasSlide && R.ground) { a.wasSlide = false; a.getup = 0.08; }
        if (a.getup > 0) { a.getup -= dt; return H.getup; }
        if (!R.ground) {
            if (a.spin > 0) return H.spin.f[Math.min(5, Math.floor((6 / H.spin.fps - a.spin) * H.spin.fps))];
            if (a.takeoff > 0) return H.takeoff;
            if (R.vy > 260) return H.rise;
            if (R.vy > -260) return H.apex;
            return H.fall;
        }
        if (a.land > 0) return H.land;
        a.runPh += dt * H.run.fps * Math.max(1, R.speed / C.V0);
        return H.run.f[Math.floor(a.runPh) % 8];
    },

    _drawHero: function (dt) {
        var R = this.run, H = this.skin;
        var name = this._heroFrame(dt), a = this.ha;
        if (name !== a.cur) { var e = SDSkins.setFrame(this.hero, name); if (e) { a.cur = name; this.heroE = e; } }
        if (a.tilt !== this.heroTilt) { this.heroTilt = a.tilt; this.hero.setRotation(a.tilt); }
        var tk = R.giant > 0 ? this.C.GIANT_K : 1;
        this.hk += (tk - this.hk) * Math.min(1, dt * 8);
        // khung neo giữa thân (xoay / bay): nâng lên nửa thân
        var an = SDSkins.anchor(a.cur), yOff = an[1] > 0.3 ? 52 * this.hk : 0;
        // khung chạy: bù nhún (SDIdle.RUN_DY, px khung) — thân gần phẳng như game gốc, hết rung cao / thấp từng khung
        var rdy = SDIdle.RUN_DY[a.cur];
        if (rdy) yOff += rdy * H.k * this.heroE * this.hk;
        this.hero.setScale(H.k * this.heroE * this.hk);
        this.hero.setPosition(R.x, Math.max(R.y, -400) + yOff);
        var blink = R.inv > 0 && R.giant <= 0 && R.dash <= 0 && !R.dead && R.fever <= 0 && Math.floor(this.timeT * 12) % 2 === 1;
        var op = blink ? 90 : 255;
        if (R.dead === 'fall' && R.y < -14) op = Math.max(0, Math.round(255 * (1 + (R.y + 14) / 70)));   // chìm vào sông sô-cô-la
        this.hero.setOpacity(op);
        // hào quang nam châm / lướt; tia sáng FEVER sau lưng
        var gOn = R.magnet > 0 || R.dash > 0 || R.fever > 0;
        this.glow.setVisible(gOn);
        if (gOn) {
            this.glow.setPosition(R.x, R.y + 50 * this.hk);
            this.glow.setScale(SDArt.scaleOf('fx.glow') * (1.5 + Math.sin(this.timeT * 8) * 0.08));
            this.glow.setRotation((this.timeT * 60) % 360);
        }
        if (this.rays.isVisible()) {
            this.rays.setPosition(R.x, R.y + 50);
            this.rays.setRotation((this.timeT * 30) % 360);
            this.rays.setOpacity(170);
        }
    },

    _drawPet: function (dt) {
        if (!this.pet) return;
        var R = this.run, PT = this.petSkin, Y = SDPlay.PET_Y, F = SDPlay.PET_FV;
        // FEVER (bay / lao): thú bám sát ngang vai thân bay (tâm hình hero = chân + 52 x hk), đuổi nhanh, nhỏ lại một chút;
        // ngoài FEVER: ngang vai hero đứng, trễ mềm như cũ
        var fv = R.fever > 0 && !R.dead;
        var ty = fv ? R.y + F[1] * this.hk + Math.sin(this.timeT * 3.2) * 3 : Math.max(R.y, 0) + Y + Math.sin(this.timeT * 3.2) * 6;
        if (R.dead === 'fall') ty = Y;
        this.petY += (ty - this.petY) * Math.min(1, dt * (fv ? F[3] : 4));
        // lùi sau lưng: chuyển mượt KHOẢNG lùi (không làm mượt x thế giới — nhân vật chạy nhanh, làm mượt x là thú tụt lại)
        this.petDx = this.petDx === undefined ? 69 : this.petDx + ((fv ? F[0] : 69) - this.petDx) * Math.min(1, dt * 8);
        this.petFk = (this.petFk || 1) + ((fv ? F[2] : 1) - (this.petFk || 1)) * Math.min(1, dt * 6);
        this.pet.setPosition(R.x - this.petDx, this.petY);
        var pop = this.petFk, name;
        if (this.petPose > 0) {
            this.petPose -= dt;
            name = PT.skill;
            pop *= 1 + 0.14 * Math.sin(Math.min(1, (SDPlay.PET_POSE_T - this.petPose) / 0.3) * Math.PI);     // nảy 0,3 s
        } else name = PT.fly.f[0];
        // MỘT khung bay (khung Codex vẽ rời: đổi 4 khung ở 10 hình/s làm thân thú "sôi" giật) + nghiêng mềm theo nhịp nhấp nhô
        if (name !== this.petF) { var e = SDSkins.setFrame(this.pet, name); if (e) { this.petF = name; this.petE = e; } }
        this.pet.setRotation(fv ? 0 : -4 * Math.cos(this.timeT * 3.2));
        this.pet.setScale(this.petK * this.petE * pop);
    },

    _drawHud: function (dt) {
        var R = this.run;
        var pct = R.hp / R.hpMax * 100;
        this.en.setPct(pct);
        this.enPct.set(Math.round(pct));
        this.scNum.set(R.score);
        this.jNum.set(R.candies);
        this.coNum.set(R.coins);
        if (R.lit !== this.litShown && R.fever <= 0) {
            this.litShown = R.lit;
            for (var i = 0; i < 5; i++) {
                var on = (R.lit & (1 << i)) !== 0;
                this.fv[i].on.setVisible(on);
                this.fv[i].off.setVisible(!on);
            }
        }
        var pw = R.magnet > 0 ? R.magnet : R.giant > 0 ? R.giant : R.dash > 0 ? R.dash : 0;
        var show = pw > 0 && this.pwShown !== '';
        if (show !== this.pwBox.isVisible()) this.pwBox.setVisible(show);
        if (show) this.pwNum.set(Math.ceil(pw));
        // năng lượng thấp: tim đập
        if (R.hp < 30 && !R.dead) this.heart.setScale(this.heart.sdK * (1 + Math.max(0, Math.sin(this.timeT * 9)) * 0.18));
    },

    // ================================================================== popup
    /** Popup mở: ẩn khối HUD giữa (SCORE + ô kẹo — popup kết quả có điểm riêng); đóng hết thì hiện lại. */
    onPop: function (open) {
        if (this.gC) this.gC.setVisible(!open);
    },

    /** Hộp (toạ độ màn) các khối HUD còn hiện + banner: popup đặt đỉnh dưới đáy chúng (SDUi.Pop). */
    popAvoid: function () {
        var B = this.hudBoxes, out = [];
        if (B) {
            if (this.gL.isVisible()) out.push({ x0: B.energy.x0, x1: Math.max(B.energy.x1, B.fever.x1), y0: Math.min(B.energy.y0, B.fever.y0), y1: B.energy.y1 });
            if (this.gR.isVisible()) out.push({ x0: Math.min(B.coin.x0, B.pause.x0), x1: Math.max(B.coin.x1, B.pause.x1), y0: Math.min(B.coin.y0, B.pause.y0), y1: Math.max(B.coin.y1, B.pause.y1) });
            if (this.gC.isVisible()) out.push(B.score);
        }
        if (this.bannerH > 0) {
            var bw = SDAds.bannerWidth();
            out.push({ x0: (this.W - bw) * 0.5, x1: (this.W + bw) * 0.5, y0: this.HH - this.bannerH, y1: this.HH });
        }
        return out;
    },

    // Popup bàn chơi theo mockup mock2/g8 (khung 214-222 x 306-310 đv, toạ độ p.mx / p.my = px mockup so góc trên trái khung —
    // số đo runner-work/phaseB/U/g8_rects.json, cỡ chữ Asap đo bằng script). Thứ tự nút giữ cho harness: tạm dừng [CONTINUE,
    // RESTART, HOME]; hồi sinh [WATCH, NO THANKS]; kết quả [PLAY AGAIN, HOME].
    pauseGame: function () {
        if (this.state !== 'run' || this.pops.length) return;
        var self = this, ctl = this.ctl;
        this._clearInput();
        SDSound.music(false);
        var resume = function () { p.close(); SDSound.music(true, 'run'); };
        var p = new SDUi.Pop(this, 214, { title: SDText.T.paused, h: 310, titleSize: 28, onBack: function () { resume(); } });
        p.kbtn('green', 0, p.my(184), { w: 176, h: 50, text: SDText.T.resume, size: 23, icon: 'ic.play', iconH: 30, ix: -56, tx: 18 }, resume);
        p.kbtn('yellow', 0, p.my(295), { w: 176, h: 50, text: SDText.T.restart, size: 23, icon: 'k4.ic.restart', iconH: 31.6, ix: -49.2, tx: 23 }, function () {
            p.close(); self._finish(false); ctl.tryStart(self);
        });
        p.kbtn('orange', 0, p.my(406), { w: 176, h: 50, text: SDText.T.home, size: 23, icon: 'ic.home', iconH: 30, ix: -56, tx: 19 }, function () {
            p.close(); self._finish(false); ctl.toLobby();
        });
        p.open();
    },

    _revivePop: function () {
        var self = this, R = this.run;
        this.state = 'revive';
        var no = function () { if (done) return; done = true; p.close(); self._result(); };
        var p = new SDUi.Pop(this, 222, { title: SDText.T.revive, h: 309, titleSize: 24.4, onBack: function () { no(); } });
        // "Watch a video to / continue" — 2 dòng như mockup (ngắt trước từ cuối)
        var s = SDText.T.reviveSub, cut = s.lastIndexOf(' ');
        p.text(cut > 0 ? s.substring(0, cut) : s, 18.2, p.mx(197), p.my(112), { maxW: p.w - 40 });
        if (cut > 0) p.text(s.substring(cut + 1), 18.2, p.mx(198), p.my(142), { maxW: p.w - 40 });
        var hc = SDArt.sprite('k2.ic.heartClock');
        hc.setScale(74 / SDUi.contentPx('k2.ic.heartClock').h);
        p.add(hc, p.mx(197), p.my(241));
        // chùm 3 tia vàng hai bên tim + hai bên số đếm (mockup g8 KEEP RUNNING: tâm chùm px, phần vàng cao 72 / 61 px; tia kit4 mập
        // hơn -> thu 0,93)
        var fans = [['L', 86.5, 238, 72], ['R', 306, 238, 72], ['L', 129.5, 339.5, 61], ['R', 259, 339.5, 61]], fi;
        p.fans = [];
        for (fi = 0; fi < fans.length; fi++) {
            var fs = SDUi.fan(fans[fi][0], fans[fi][3] / 0.964 * 0.93 * 500 / 873);
            p.add(fs, p.mx(fans[fi][1]), p.my(fans[fi][2]), 3);
            p.fans.push(fs);
        }
        var cd = SDUi.num(p.box, 50, 1, 'c', { color: SDUi.MAROON, plain: true });
        cd.n.setPosition(p.mx(196), p.my(343));
        cd.set(5);
        var left = 5.0, done = false;
        // CONTINUE chạm đúng hình (46) — NO THANKS ngay dưới (mockup g8), hai vùng chạm không chồng
        p.kbtn('green', p.mx(195), p.my(428), { w: 179, h: 46, hitH: 46, text: SDText.T.watch, size: 22, icon: 'k4.ic.camera', iconH: 31 * 500 / 873 / SDUi.CAM_W, ix: -52.4, tx: 23.5 }, function () {
            if (done) return;
            done = true;
            SDAds.rewarded('revive', function (ok) {
                p.close();
                if (ok && R.revive()) {
                    self.state = 'run';
                    self.acc = 0;
                    SDSound.music(true, 'run');
                } else self._result();
            });
        });
        // NO THANKS: chữ đúng chỗ mockup (my 492); vùng chạm 180 x 56 đv (>= 44 dp) đặt ngay DƯỚI mép vùng CONTINUE (cách 0,5 đv) —
        // chữ là con của nút (nhấn thì cả chữ nhún), hai vùng chạm không chồng
        var ntY = p.my(428) - 23 - 0.5 - 28;
        var nt = p.btn(null, p.mx(198), ntY, { w: 180, h: 56, z: 5 }, no);
        var ntL = SDArt.label(SDText.T.noThanks, 17.2, { color: SDUi.MAROON, plain: true });
        ntL.setPosition(0, p.my(492) - ntY);
        nt.n.addChild(ntL, 1);
        nt.lb = ntL;
        p.open();
        // đếm ngược (action trên chính popup: đóng popup là dừng)
        p.layer.runAction(cc.repeat(cc.sequence(cc.delayTime(1), cc.callFunc(function () {
            if (done) return;
            left -= 1;
            cd.set(Math.max(0, left));
            if (left <= 0) no();
        })), 5));
    },

    /** Kết thúc ván: ghi lưu (một lần) — kỷ lục, xu, kẹo + XP / cấp / gems + điểm tuần (SDMeta). */
    _finish: function (show) {
        if (this._saved) return this._res;
        this._saved = true;
        var R = this.run, P = SDSave.get();
        P.playSec = (P.playSec || 0) + Math.round(R.t);
        var res = SDSave.endRun(R.score, R.meters, R.coins, R.candies);
        var m = SDMeta.endRun(P, R.score, { meters: R.meters, candies: R.candies, coins: R.coins, fevers: R.fevers, smash: R.smashed,
                                            jumps: R.jumpN, skill: R.skUsed, pet: R.petUsed });
        res.xp = m.xp; res.lvUp = m.lvUp; res.gems = m.gems; res.lv = m.lv;
        SDSave.flush();
        this._res = res;
        SDDiag.send('sd_run', 'n' + this.runNo + ' s' + R.score + ' m' + R.meters + ' ' + (R.dead || 'quit') + ' lv' + m.lv + ' fv' + R.fevers);
        return this._res;
    },

    _result: function () {
        var self = this, R = this.run, ctl = this.ctl, runNo = this.runNo;
        this.state = 'over';
        var res = this._finish(true), P = SDSave.get();
        var rec = res.best || res.first;
        SDSound.play(rec ? 'best' : 'over');
        var home = function () { p.close(); SDAds.interAfter(runNo, 'home', function () { ctl.toLobby(); }); };
        var again = function () { p.close(); SDAds.interAfter(runNo, 'again', function () { ctl.tryStart(self); }); };
        var p = new SDUi.Pop(this, 218, { title: SDText.T.over, h: 310, titleSize: 26.8, onBack: function () { home(); } });
        // viên trên cùng: kỷ lục (mockup "NEW RECORD!"); không kỷ lục mà lên cấp thì "LEVEL UP!"
        if (rec || res.lvUp) {
            var rp = SDUi.pillLabel(p.box, rec ? SDText.T.newBest : SDText.T.levelUp, 148, { h: 25, size: 16.9, z: 5 });
            rp.setPosition(p.mx(191), p.my(102));
            rp.setScale(0.4);
            rp.runAction(cc.sequence(cc.delayTime(0.35), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
        }
        p.text(SDText.T.score, 14.5, p.mx(192), p.my(141));
        var sc = SDUi.num(p.box, 34.5, 8, 'c', { comma: true, color: SDUi.MAROON, plain: true, maxW: p.w - 40 });
        sc.n.setPosition(p.mx(194), p.my(179));
        sc.n.setLocalZOrder(6);
        sc.set(0);
        p.scoreNum = sc;
        p.scoreTarget = R.score;
        // hàng kem: mét (cờ ca-rô kit4, mockup g8 hộp 68-122 x 213-258 px) / kẹo / xu
        // thưởng kẹo (SDSave.endRun: kẹo / SDData.CANDY_PER_COIN xu) > 0: 3 hàng thấp + sát lên, thêm dòng "CANDY BONUS +N" trên
        // hàng XP; hàng xu đếm từ xu nhặt lên xu nhặt + thưởng
        var bonus = res.bonus | 0, rh = bonus > 0 ? 25 : 29.5, RY = bonus > 0 ? [229, 269, 309] : [237, 285, 334];
        var row = function (py, key, ih, str, ix, iy) {
            var r = SDUi.row(p.box, 160, { h: rh, z: 4 });
            r.setPosition(p.mx(193), p.my(py));
            if (key) {
                var ic = SDArt.sprite(key);
                ic.setScale(ih * rh / 29.5 / SDUi.contentPx(key).h);
                p.add(ic, p.mx(ix || 97), p.my(py + (iy || 0) * rh / 29.5), 6);
                p.rowIc = p.rowIc || [];
                p.rowIc.push(ic);
            }
            return p.text(str, 18.3, p.mx(205), p.my(py), { maxW: 100, z: 6 });
        };
        row(RY[0], 'k4.ic.flag', 45 * 500 / 873, SDText.num(R.meters) + ' ' + SDText.T.m, 95, -1.5);
        row(RY[1], 'hud.jelly', 19.5, SDText.num(R.candies));
        var coinLb = row(RY[2], 'ui.coin', 21, SDText.num(R.coins));
        p.coinLb = coinLb;
        if (bonus > 0) {
            p.bonusLb = p.text(SDText.T.candyBonus + ' +' + SDText.num(bonus), 15.5, p.mx(194), p.my(347), { maxW: p.w - 44, z: 6 });
            p.bonusLb.setScale(p.bonusLb.getScale() * 0.4);
            var bk = p.bonusLb.getScale() / 0.4;
            p.bonusLb.runAction(cc.sequence(cc.delayTime(0.95), cc.scaleTo(0.25, bk).easing(cc.easeBackOut())));
            var c0 = R.coins, n = 12;
            for (var ci = 1; ci <= n; ci++) {
                (function (v) {
                    coinLb.runAction(cc.sequence(cc.delayTime(1.1 + 0.6 * v / n), cc.callFunc(function () {
                        coinLb.setText(SDText.num(c0 + Math.round(bonus * v / n)));
                    })));
                })(ci);
            }
        }
        // XP (+ lên cấp) + ngọc nhận cùng một hàng, cả cụm vào giữa; dưới là kỷ lục
        var xl = SDArt.label('+' + res.xp + ' ' + SDText.T.xp + (res.lvUp ? ' \u2022 ' + SDText.T.lv + ' ' + res.lv : ''), 20.9,
            { color: SDUi.MAROON, plain: true });
        var gi = null, gl = null, gw = 0;
        if (res.gems > 0) {
            gi = SDArt.sprite('ui.gem');
            gi.setScale(18 / SDUi.contentPx('ui.gem').h);
            gl = SDArt.label('+' + res.gems, 20.9, { color: SDUi.MAROON, plain: true });
            gw = 10 + 20 + 3 + gl.textW();
        }
        var xw = Math.min(xl.textW(), p.w - 44 - gw);
        SDArt.fit(xl, xw);
        var gx = p.mx(194) - (xw + gw) * 0.5, xy = p.my(381);
        p.add(xl, gx + xw * 0.5, xy, 6);
        if (gi) {
            p.add(gi, gx + xw + 10 + 10, xy, 6);
            p.add(gl, gx + xw + 10 + 20 + 3 + gl.textW() * 0.5, xy, 6);
        }
        p.text(SDText.T.best + ' ' + SDText.num(P.best), 16.8, p.mx(194), p.my(414), { maxW: p.w - 40, z: 6 });
        p.kbtn('green', p.mx(109), p.my(473), { w: 89, h: 42, text: SDText.T.again.replace(' ', '\n'), size: 15.6, lh: 13.7 }, again);
        p.kbtn('pink', p.mx(274), p.my(474), { w: 92, h: 40, text: SDText.T.home, size: 15.7, icon: 'ic.home', iconH: 22, ix: -25, tx: 14 }, home);
        p.open();
        // đếm điểm lên (0,9 s)
        var target = R.score, t = 0;
        sc.n.runAction(cc.repeat(cc.sequence(cc.delayTime(1 / 30), cc.callFunc(function () {
            t += 1 / 30;
            var q = Math.min(1, t / 0.9);
            sc.set(Math.round(target * (1 - (1 - q) * (1 - q))));
        })), 30));
        sc.n.runAction(cc.sequence(cc.delayTime(1.05), cc.callFunc(function () { sc.set(target); })));
    },

    onBack: function () {
        var P = this.pops;
        if (P.length) {
            var top = P[P.length - 1];
            if (top.onBack) top.onBack();
            return;
        }
        if (this.state === 'run') this.pauseGame();
    }
});
SDPlay.GY = 154;            // mặt đường (chân nhân vật) cách đáy màn: mockup chân y 433,5 / 627 px
SDPlay.BG_H = 686;          // nền xa cao (đv): băng chuyền gấu của nền ở 291 đv như mockup
SDPlay.PET_FV = [58, 62, 0.85, 14];   // FEVER: thú lùi 58 đv, giữa thân cao hơn chân 62 x hk (vai thân bay), cỡ x0,85, bám nhanh x14 / s
SDPlay.PET_Y = 80;          // giữa thân thú cao hơn chân nhân vật (đv): ngang vai hero cao 104 (luật thú bay cạnh vai)
SDPlay.SKILL_T = 0.7;       // giây hiện khung KỸ NĂNG hero khi kỹ năng kích (thay chữ báo)
SDPlay.PET_POSE_T = 0.8;    // giây hiện khung kỹ năng của thú khi năng lực thú kích
SDPlay.HOOK_CHAIN = 0.68;   // cột xích của móc nằm ở 68 % bề ngang hình móc
SDPlay.MID = ['pr.choc', 'pr.bottles', 'pr.pipes', 'pr.belt', 'pr.jar'];
// cỡ chữ HUD (đv ở hudK = 1): chiều cao chữ số Asap ExtraBold = mockup bàn chơi (runner-work/txt/measure_txt.py); *Adv = bước chữ số
// đo trên mockup (em, giãn khoảng không giãn hình)
SDPlay.TXT = { score: 41.7, scoreAdv: 0.584, jelly: 23.6, jellyAdv: 0.557, coin: 24.0, coinAdv: 0.547, energy: 16.9, energyAdv: 0.543 };
// px mockup bàn chơi (1012 x 627): [tâm x, tâm y, rộng] — đo bằng runner-work/g/measure.py (khớp mẫu mảnh kit trên mockup)
SDPlay.M = {
    heart: [53.6, 46.2, 66.3], en: [213.8, 44.9, 243.8], fv0: [62.7, 106.7], fvStep: 42.2,
    score: [507.6, 56.1, 260.3], scoreNum: [506, 63], jelly: [507.2, 121.5, 131.3], jIcon: [475.5, 120.5], jNum: [500, 119.5],
    coin: [846.8, 42, 138.5], coIcon: [805.5, 42], coNum: [867.5, 42.5], pause: [964.6, 44.5, 70.2],
    jump: [87.5, 545.3, 141.1], slide: [923.4, 545, 141]
};
