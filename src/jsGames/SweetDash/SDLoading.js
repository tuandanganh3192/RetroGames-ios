// FILE: src/jsGames/SweetDash/SDLoading.js
/**
 * Màn NẠP của Gummy Rush (mã SweetDash): nền sảnh + logo GUMMY RUSH + Gummy chạy tại chỗ + thanh 3 lớp (rãnh / ruột
 * cc.ProgressTimer / khung — kit thanh XP của sảnh) + chữ %. Nạp THẬT từng món mỗi khung (các trang atlas còn lại, nền đường
 * chạy, tiếng): thanh hiện tiến độ thật, tối thiểu MIN_T giây cho thanh chạy mượt; đầy thì tự vào sảnh (người mới: ván hướng dẫn). Phần màn nạp tự dùng
 * (trang ui + hero + nền sảnh) nạp đồng bộ trong ctor. Không dùng cc.loader (nạp nhiều món đã có trong cache = tràn stack).
 */
var SDLoading = cc.Layer.extend({
    ctor: function (ctl) {
        this._super();
        this.ctl = ctl;
        var ws = cc.winSize;
        this.W = ws.width; this.HH = ws.height;
        this.btns = []; this.pops = [];
        this.t0 = Date.now();
        SDAds.hideBanner();
        SDArt.loadPage('ui');
        // hero đang dùng chạy tại chỗ (SDSkins: Gummy = trang 'hero', hero khác = trang skin của nó)
        this.skin = SDKit.crSkin(SDParts.use(SDSave.get().hero, '', false).H);
        SDArt.loadFile(SDKit.FILES.bgLobby);
        var W = this.W, HH = this.HH;
        this.addChild(SDArt.cover('bgLobby', W, HH), 0);
        var dim = new cc.LayerColor(cc.color(60, 16, 30, 70), W, HH);
        this.addChild(dim, 1);
        var logo = SDArt.sprite('ui.logo');
        logo.setScale(logo.sdK * 1.15);
        logo.setPosition(W * 0.5, HH * 0.64);
        this.addChild(logo, 5);
        // nhân vật chạy tại chỗ trên thanh
        this.hero = new cc.Sprite();
        this.heroE = SDSkins.setFrame(this.hero, this.skin.run.f[0]) || 1;
        this.hero.setScale(this.skin.k * this.heroE * 0.8);
        this.heroY = HH * 0.2 + 18;
        this.hero.setPosition(W * 0.5, this.heroY);
        this.addChild(this.hero, 6);
        this.heroFi = 0;
        this.bar = SDUi.bar3(this, 'ui.xpTrack', 'ui.xpFill', 'ui.xpFrame', W * 0.5, HH * 0.2, Math.min(300, W * 0.5), 4);
        this.bar.setPct(0);
        this.pctLb = SDArt.label(SDText.T.loading + ' 0%', 18, {});
        this.pctLb.setPosition(W * 0.5, HH * 0.2 - 34);
        this.addChild(this.pctLb, 5);
        // hàng nạp
        var q = [{ k: 'page', v: 'game' }, { k: 'page', v: 'hud' }, { k: 'page', v: 'ground' }, { k: 'page', v: 'obs' },
                 { k: 'page', v: 'ui2' }, { k: 'page', v: 'items' }, { k: 'page', v: 'av' }, { k: 'file', v: SDKit.FILES.bgRun },
                 { k: 'file', v: SDKit.FILES.bgHeaven }, { k: 'file', v: SDKit.FILES.hvFloor }];
        var snd = SDSound.files();
        for (var j = 0; j < snd.length; j++) q.push({ k: 'snd', v: snd[j] });
        this.q = q; this.qi = 0; this.t = 0; this.shown = 0; this.lastPct = -1; this.ph = 0; this.done = false;
        this.scheduleUpdate();
        return true;
    },

    update: function (dt) {
        if (this.done) return;
        dt = Math.min(dt, 0.1);
        this.t += dt;
        if (this.qi < this.q.length) {
            var it = this.q[this.qi++];
            try {
                if (it.k === 'page') SDArt.loadPage(it.v);
                else if (it.k === 'file') SDArt.loadFile(it.v);
                else SDSound.preloadOne(it.v);
            } catch (e) { SDDiag.error('load ' + it.v, e); }
        }
        var real = this.qi / this.q.length * 100;
        var target = Math.min(real, this.t / SDLoading.MIN_T * 100);
        this.shown = Math.min(target, this.shown + Math.max(1, (target - this.shown) * Math.min(1, dt * 8)));
        this.bar.setPct(this.shown);
        var p = Math.floor(this.shown);
        if (p !== this.lastPct) { this.lastPct = p; this.pctLb.setText(SDText.T.loading + ' ' + p + '%'); }
        this.ph += dt * this.skin.run.fps;
        var R = this.skin.run.f, fi = Math.floor(this.ph) % R.length;
        if (fi !== this.heroFi) {
            this.heroFi = fi;
            var e = SDSkins.setFrame(this.hero, R[fi]) || this.heroE;
            // bù nhún khung chạy (SDIdle.RUN_DY): thân gần phẳng, hết rung cao / thấp từng khung
            this.hero.setPositionY(this.heroY + (SDIdle.RUN_DY[R[fi]] || 0) * this.skin.k * e * 0.8);
        }
        if (this.qi >= this.q.length && this.shown >= 99.9) {
            this.done = true;
            SDDiag.send('sd_load', 'ok ' + this.q.length + ' mon ' + (Date.now() - this.t0) + 'ms');
            var ctl = this.ctl;
            SDDiag.later(this, 0.12, function () { ctl.afterLoad(); });      // người mới -> ván hướng dẫn (SDTut), còn lại -> sảnh
        }
    },

    onBack: function () { this.ctl.exitGame(); }
});
SDLoading.MIN_T = 1.1;
