// FILE: src/jsGames/DragonCastle/DCHud.js
/**
 * DCHud — thanh tren cung theo mockup da duyet: STAGE r-s, SC diem, dong ho + thoi gian, mu hiep si + mang du tru,
 * cup + HI, nut tam dung. Duoi thanh o dai trai: do dang (bom, lua + cac mon co). Thanh mau boss nam giua hang tuong
 * vien tren cung cua san (ten + vuong mien + vach co vien vang).
 * Chi setString khi chu doi.
 */
var DCHud = cc.Node.extend({
    ctor: function (L, onPause) {
        this._super();
        this.L = L;
        this._onPause = onPause;
        var W = L.W, H = L.H, h = L.hud;
        // iOS ngang: cum chu + nut tam dung + do dang lui vao trong le tai tho / goc bo (L.safeX; Android 0 = y nhu cu)
        var SX = L.safeX || 0;
        var bg = new cc.LayerColor(cc.color(18, 22, 44, 255), W, h);
        bg.setPosition(0, H - h);
        this.addChild(bg, 0);
        // dung mockup round_1..8 da duyet: nen navy + vach vang 2 px o day (30/10 thu anh thanh HUD codex, anh che lech style)
        var line = new cc.LayerColor(cc.color(196, 150, 60, 255), W, 2);
        line.setPosition(0, H - h);
        this.addChild(line, 1);
        var y = H - h / 2, fs = Math.round(h * 0.47), ic = h * 0.74;
        // 5 cum (STAGE / SC / dong ho / mang / cup) DAN DEU tu mep trai toi nut tam dung theo be ngang that cua man (anh
        // che 29/10: truoc xep noi duoi nhau sat ben trai, ben phai trong). Do bang chu mau dai nhat (8-8, 000000, 9:59,
        // x9) nen so nhay khong xo lech; man hep qua thi thu co chu cho vua (khoang cach toi thieu HUD_GAP_MIN).
        this.stage = DCArt.label('STAGE 8-8', fs, { color: [255, 200, 80], ax: 0 });
        this.score = DCArt.label('SC 000000', fs, { ax: 0 });
        this.time = DCArt.label('9:59', fs, { color: [255, 220, 90], ax: 0 });
        this.lives = DCArt.label('x9', fs, { ax: 0 });
        this.hi = DCArt.label('000000', fs, { ax: 0 });
        var groups = [[null, this.stage], [null, this.score], ['ui_ico_clock', this.time], ['ui_ico_lives', this.lives],
            ['ui_ico_trophy', this.hi]];
        var xl = 12 + SX, xr = W - SX - h * 1.3 - 10, sum = 0, gi;
        var gw = function (g, k) { return (g[0] ? ic * k + 4 : 0) + g[1].textWidth(); };
        for (gi = 0; gi < groups.length; gi++) sum += gw(groups[gi], 1);
        var room = xr - xl, k = 1;
        if (sum + DCHud.HUD_GAP_MIN * (groups.length - 1) > room) {
            k = (room - DCHud.HUD_GAP_MIN * (groups.length - 1)) / sum;
            for (gi = 0; gi < groups.length; gi++) groups[gi][1].setScale(groups[gi][1].getScale() * k);
            sum = 0;
            for (gi = 0; gi < groups.length; gi++) sum += gw(groups[gi], k);
        }
        var gap = (room - sum) / (groups.length - 1), x = xl;
        for (gi = 0; gi < groups.length; gi++) {
            var g = groups[gi];
            if (g[0]) {
                var icn = this._icon(g[0], x + ic * k / 2, y);
                icn.setScale(icn.getScale() * k);
                x += ic * k + 4;
            }
            g[1].setPosition(x, y);
            this.addChild(g[1], 2);
            if (g[1] === this.lives) this._livesAt = cc.p(x - 12, y);
            x += g[1].textWidth() + gap;
        }
        var pz = DCArt.sprite('ui_btn_pause');
        pz.setScale(h * 0.78 / 112);
        pz.setPosition(W - SX - h * 0.7, y);
        this.addChild(pz, 2);
        this.pauseBtn = { x: W - SX - h * 0.7, y: y, r: h * 0.6 };
        // do dang + boss o dai trai, ngay duoi thanh
        this._loadNodes = {};
        // do dang (item) o dai trai: co icon theo be ngang dai (anh che 30/10 "to ra hon cho de nhin": truoc 26 / chu 15)
        // va hang dau (bom xN + lua xN ~ 4,5 co icon) phai lot dai trai, khong lan vao tuong san
        var lx = SX + Math.max(6, (L.x0 - SX) * 0.06);
        var isz = Math.round(Math.max(22, Math.min(DCHud.ITEM_MAX, L.T * 1.15, (L.x0 - 4 - lx) / 4.5)));
        this._isz = isz;
        this._ifs = Math.round(isz * 0.5);
        this.load = new cc.Node();
        this.load.setPosition(lx, H - h - 10 - isz / 2);
        // so icon toi da moi hang cho hang mon phu (toc do, remote, xuyen bom / tuong, ao lua)
        this._icols = Math.max(2, Math.floor((Math.max(L.x0, 90) - lx - 4) / (isz + 6)));
        this.addChild(this.load, 2);
        // thanh mau boss: giua hang tuong vien tren cung cua san (hang 0 luon la tuong), rong nua san, vien vang (anh che 30/10
        // "hoi chim, can noi va ro hon" - truoc la vach 9 px + chu 14 trong dai trai). Vach vang nhat chay cham sau vach do
        // (thay ro vua mat bao nhieu), trung thi loe trang + nhun, con <= 30 % mau thi do nhap nhay.
        this.boss = new cc.Node();
        this.boss.setCascadeOpacityEnabled(true);
        this.boss.setVisible(false);
        this.addChild(this.boss, 2);
        var T = L.T, bw = Math.round(Math.min(15 * T * 0.5, 460)), bh = Math.max(8, Math.round(T * 0.225));
        // ten to ~1,7 lan ban dau (anh 30/10 "to hon chut, co the hoi de vao thanh mau, khong duoc kich tran")
        var shH = Math.max(2, Math.round(bh * 0.28)), nfs = Math.max(16, Math.round(T * DCHud.BOSS_NAME_K));
        this._bw = bw;
        // ca cum (ten cao ~1,2 co chu + khe 3 + khung bh + 6) nam gon trong hang tuong cao T, cach mep tren / duoi ~0,11 T
        // (anh che 30/10 "ten boss kich mep tren": truoc dat L.top - 0,68 T, ten dinh vach HUD, chan chu de len khung)
        // khung = tam sat ZPS (DCUi.nine, cung bo voi bang popup) thu nho: vien thep PLATE_RIM x k bao quanh khe cao bh, long
        // navy cua tam lam nen vach. k lon nhat de hai hang goc (64 px anh) van vua khung. Day khung cach day hang 1.
        var BK = Math.min(DCHud.BOSS_PLATE_K, (bh - 2) / (64 - 2 * DCHud.PLATE_RIM)), rim = DCHud.PLATE_RIM * BK;
        var by = 1 + rim;
        this.boss.setPosition(W / 2, L.top - T + by);
        // vung (toa do man) DCPlay dung de xet hinh chui duoi thanh: ngang = khung + nua hinh (0,45 T) moi ben, day = day khung
        this.bossZone = { x0: W / 2 - bw / 2 - rim - T * 0.45, x1: W / 2 + bw / 2 + rim + T * 0.45, y0: L.top - T + 1 };
        var frame = DCUi.nine(bw + 2 * rim, bh + 2 * rim, BK, DCHud.BAR_PLATE);
        frame.setPosition(0, bh / 2);
        this.boss.addChild(frame);
        // layer bo neo khi dat vi tri (goc duoi-trai) nhung van xoay / scale quanh diem neo: neo (0, 0) de vach co ve trai
        this.bossTrail = new cc.LayerColor(cc.color(255, 236, 160, 255), bw, bh);
        this.bossTrail.setAnchorPoint(0, 0);
        this.bossTrail.setPosition(-bw / 2, 0);
        this.boss.addChild(this.bossTrail);
        this.bossFill = new cc.LayerColor(cc.color(230, 50, 45, 255), bw, bh);
        this.bossFill.setAnchorPoint(0, 0);
        this.bossFill.setPosition(-bw / 2, 0);
        this.boss.addChild(this.bossFill);
        this.bossShine = new cc.LayerColor(cc.color(255, 150, 130, 255), bw, shH);
        this.bossShine.setAnchorPoint(0, 0);
        this.bossShine.setPosition(-bw / 2, bh - shH - 1);
        this.boss.addChild(this.bossShine);
        this.bossName = DCArt.label('BOSS', nfs, { color: [255, 240, 200], stroke: [90, 10, 20] });
        // tam chu dat tu dinh xuong: nua chu hoa + vien (~0,36 em, do anh render) cach vach HUD BOSS_NAME_TOP * T ke ca luc
        // ca cum nhun 1,06 khi trung; hang tuong thap (T ~ 36 tren man 500) thi chan chu de nhe len khung vang
        this.bossName.setPosition(0, (T - by - Math.max(3, T * DCHud.BOSS_NAME_TOP)) / 1.06 - nfs * 0.36);
        this._bnK = this.bossName.getScale();
        this.boss.addChild(this.bossName);
        this.bossCrown = DCArt.sprite('ui_ico_crown');
        var cz = this.bossCrown.getContentSize();
        this._crownW = Math.max(18, nfs * 0.8);
        this.bossCrown.setScale(this._crownW / Math.max(cz.width, cz.height));
        this.boss.addChild(this.bossCrown);
        // cheat bat tu dang bat (goi test): chu nho duoi do dang
        // vi tri doc dat lai moi lan xep do dang (_loadout): luon duoi hang item cuoi, khong de len icon
        this.godTag = DCArt.label('INVINCIBLE', Math.max(14, Math.round(isz * 0.4)), { color: [255, 150, 200], ax: 0 });
        this.godTag.setPosition(this.load.getPositionX(), H - h - 82);
        this.godTag.setVisible(false);
        this.addChild(this.godTag, 2);
        this._last = {};
        var self = this;
        this._tl = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (t) {
                DCTouchPin.hold(t);
                var p = t.getLocation(), b = self.pauseBtn;
                if (self.isVisible() && (p.x - b.x) * (p.x - b.x) + (p.y - b.y) * (p.y - b.y) <= b.r * b.r * 1.6) {
                    if (self._onPause) self._onPause();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._tl, this);
    },

    _icon: function (name, x, y) {
        var s = DCArt.sprite(name);
        s.setScale(this.L.hud * 0.74 / 72);
        s.setAnchorPoint(0.5, 0.5);
        s.setPosition(x, y);
        this.addChild(s, 2);
        return s;
    },

    _pad6: function (n) {
        var s = String(Math.max(0, Math.floor(n)));
        while (s.length < 6) s = '0' + s;
        return s;
    },

    /** Goi moi khung: so so truoc, chi ghep chuoi / doi mau khi gia tri doi (khong tao rac moi khung, xem DCView.nm). */
    set: function (o) {
        var c = this._last;
        if (c.stage !== o.stage) { c.stage = o.stage; this.stage.setString('STAGE ' + o.stage); }
        if (c.score !== o.score) { c.score = o.score; this.score.setString('SC ' + this._pad6(o.score)); }
        var sec = Math.max(0, o.seconds);
        if (c.sec !== sec) {
            c.sec = sec;
            var m = Math.floor(sec / 60), s = sec % 60;
            this.time.setString(m + ':' + (s < 10 ? '0' : '') + s);
            var red = sec <= 30 && sec % 2 === 0;
            if (c.red !== red) { c.red = red; this.time.setTextColor(red ? DCHud.RED : DCHud.GOLD); }
        }
        if (c.lives !== o.lives) { c.lives = o.lives; this.lives.setString('x' + o.lives); }
        if (c.hi !== o.hi) { c.hi = o.hi; this.hi.setString(this._pad6(o.hi)); }
        this._loadout(o.loadout, o.fireSuit);
        this._bossBar(o.boss, o.dt || 0, !!o.cover);
        if (this._last.god !== !!o.god) { this._last.god = !!o.god; this.godTag.setVisible(!!o.god); }
    },

    /** Diem dich (toa do HUD) cho vat pham bay vao: bom / lua vao o dem, mon khac vao hang thu hai. */
    loadTarget: function (kind) {
        var lx = this.load.getPositionX(), ly = this.load.getPositionY(), sz = this._isz;
        if (kind === 'bomb-up') return cc.p(lx + sz / 2, ly);
        if (kind === 'fire-up') return cc.p(lx + (this._fireX || sz * 2) + sz / 2, ly);
        if (kind === '1up') return this._livesAt || null;
        return cc.p(lx + sz / 2 + sz, ly - sz - 6);
    },

    /** Nay nhe o do dang (hoac so mang) khi vat pham bay toi. */
    bump: function (kind) {
        var n = kind === '1up' ? this.lives : this.load;
        n.stopActionByTag(77);
        var s0 = n._bump0 || (n._bump0 = n.getScale());
        n.setScale(s0);
        var a = cc.sequence(cc.scaleTo(0.09, s0 * 1.25), cc.scaleTo(0.16, s0));
        a.setTag(77);
        n.runAction(a);
    },

    _loadout: function (lo, suit) {
        if (!lo) return;
        var c = this._last;
        if (c.lb === lo.bombs && c.lf === lo.fire && c.ls === lo.speed && c.lr === lo.remote && c.lp === lo.bombPass &&
            c.lw === lo.wallPass && c.lu === suit) return;
        c.lb = lo.bombs; c.lf = lo.fire; c.ls = lo.speed; c.lr = lo.remote; c.lp = lo.bombPass; c.lw = lo.wallPass; c.lu = suit;
        this.load.removeAllChildren(true);
        var x = 0, y = 0, sz = this._isz, fs = this._ifs, row = sz + 6, cols = this._icols, n0 = 0, self = this;
        var add = function (frame, n) {
            var s = DCArt.sprite(frame);
            s.setScale(sz / 70);
            s.setPosition(x + sz / 2, y);
            self.load.addChild(s);
            if (n !== undefined) {
                var t = DCArt.label('x' + n, fs, { ax: 0 });
                t.setPosition(x + sz + 3, y);
                self.load.addChild(t);
                x += sz + 3 + Math.max(t.textWidth(), fs * 1.6) + fs * 0.7;
            } else {
                x += sz + 6;
                // hang mon phu day thi xuong hang
                if (++n0 % cols === 0) { x = 0; y -= row; }
            }
        };
        add('it_bomb-up', lo.bombs);
        this._fireX = x;
        add('it_fire-up', lo.fire);
        y -= row; x = 0;
        var flags = 0;
        if (lo.speed) { add('it_speed'); flags++; }
        if (lo.remote) { add('it_remote'); flags++; }
        if (lo.bombPass) { add('it_bomb-pass'); flags++; }
        if (lo.wallPass) { add('it_wall-pass'); flags++; }
        if (suit) { add('it_fire-suit'); flags++; }
        // hang cuoi co icon (khong co mon phu thi la hang bom / lua); INVINCIBLE nam duoi no mot khoang
        var last = flags === 0 ? 0 : x === 0 ? y + row : y;
        this.godTag.setPositionY(this.load.getPositionY() + last - sz / 2 - DCHud.GOD_GAP);
    },

    _bossBar: function (bars, dt, cover) {
        var c = this._last;
        if (!bars || !bars.length) {
            if (c.bv !== false) { c.bv = false; c.bf = undefined; this.boss.setVisible(false); }
            return;
        }
        var hp = 0, max = 0, name = bars[0].name, guarded = false;
        for (var i = 0; i < bars.length; i++) { hp += bars[i].hp; max += bars[i].maxHp; if (bars[i].guarded) guarded = true; }
        if (c.bv !== true) { c.bv = true; this.boss.setVisible(true); this._trailF = -1; this._bossHit = 0; }
        if (c.bn !== name || c.bg !== guarded) {
            c.bn = name; c.bg = guarded;
            this.bossName.setString(name + (guarded ? '  (GUARDED)' : ''));
            this.bossName.setScale(this._bnK);
            DCUi.fit(this.bossName, this._bw - this._crownW * 2);
            this.bossCrown.setPosition(-this.bossName.textWidth() / 2 - this._crownW * 0.7, this.bossName.getPositionY() + 1);
        }
        var f = max > 0 ? hp / max : 0;
        if (c.bf !== f) {
            if (c.bf !== undefined && f < c.bf) this._bossHit = DCHud.BOSS_HIT_SEC;
            c.bf = f;
            this.bossFill.setScaleX(Math.max(0.001, f));
            this.bossShine.setScaleX(Math.max(0.001, f));
        }
        // vach tre: dung yen BOSS_TRAIL_WAIT s sau cu trung roi tut dan ve vach do; hoi mau / moi hien thi bam theo ngay
        if (this._trailF < f) { this._trailF = f; this._trailWait = 0; }
        else if (this._trailF > f) {
            if (this._bossHit > 0) this._trailWait = DCHud.BOSS_TRAIL_WAIT;
            else if ((this._trailWait -= dt) <= 0) this._trailF = Math.max(f, this._trailF - dt * DCHud.BOSS_TRAIL_SPEED);
        }
        if (c.bt !== this._trailF) { c.bt = this._trailF; this.bossTrail.setScaleX(Math.max(0.001, this._trailF)); }
        // mau vach: vua trung -> trang, co khien -> xanh, <= 30 % -> do nhap nhay; nhun nhe khi trung
        var col = 3;
        if (this._bossHit > 0) { this._bossHit -= dt; col = 0; }
        else if (guarded) col = 1;
        else if (f <= 0.3) { this._lowT = ((this._lowT || 0) + dt) % 0.5; col = this._lowT < 0.25 ? 2 : 3; }
        if (c.bc !== col) { c.bc = col; this.bossFill.setColor(DCHud.BOSS_COLS[col]); }
        var s = this._bossHit > 0 ? 1.06 : 1;
        if (c.bs !== s) { c.bs = s; this.boss.setScale(s); }
        // co hinh chui duoi thanh -> mo xuong BOSS_COVER_OP (van doc duoc), ra khoi -> hien lai; doi dan BOSS_FADE / s
        var to = cover ? DCHud.BOSS_COVER_OP : 255, op = this._bossOp === undefined ? 255 : this._bossOp;
        if (op !== to) {
            op = op < to ? Math.min(to, op + dt * DCHud.BOSS_FADE) : Math.max(to, op - dt * DCHud.BOSS_FADE);
            this._bossOp = op;
            this.boss.setOpacity(Math.round(op));
        }
    },

    onExit: function () {
        if (this._tl) cc.eventManager.removeListener(this._tl);
        this._tl = null;
        this._super();
    }
});
/** Mau dong ho: do khi con <= 30 s (nhap nhay theo giay), vang binh thuong. */
DCHud.RED = [255, 90, 70];
DCHud.GOLD = [255, 220, 90];
/** Mau vach mau boss: vua trung, co khien, con it mau (nhap nhay), thuong. */
DCHud.BOSS_COLS = [cc.color(255, 255, 255), cc.color(120, 220, 140), cc.color(255, 130, 100), cc.color(230, 50, 45)];
/** Thanh mau boss khi co hinh chui duoi: do mo (0..255) va toc do doi (don vi mo / s). */
DCHud.BOSS_COVER_OP = 80;
DCHud.BOSS_FADE = 1100;
/** Loe trang khi trung (s); vach tre dung yen bao lau roi tut, toc do tut (phan thanh / s). */
DCHud.BOSS_HIT_SEC = 0.12;
DCHud.BOSS_TRAIL_WAIT = 0.35;
DCHud.BOSS_TRAIL_SPEED = 0.7;
/** Co icon do dang toi da o dai trai va khoang tu day hang icon cuoi toi tam chu INVINCIBLE. */
DCHud.ITEM_MAX = 44;
DCHud.GOD_GAP = 16;
/** Khung thanh mau boss = tam sat DCUi.PLATE thu x BOSS_PLATE_K (tran tren), vien thep day PLATE_RIM px anh. */
DCHud.BOSS_PLATE_K = 0.45;
DCHud.PLATE_RIM = 19;
/** Tam sat cho khung boss: bo dinh tan giua canh (thu nho chi con mot cham lac), hai doan keo noi thang qua cho do. */
DCHud.BAR_PLATE = { file: 'dc_ui.webp', ox: 557, oy: 286, k: 1, cols: [[0, 32, 0], [34, 114, 1], [140, 220, 1], [222, 254, 0]],
    rows: [[0, 32, 0], [34, 44, 1], [68, 100, 0]] };
/** Co chu ten boss theo o san (T) va khoang toi thieu tu dinh chu toi vach HUD (phan o san T). */
DCHud.BOSS_NAME_K = 0.6;
DCHud.BOSS_NAME_TOP = 0.1;
/** Khoang cach toi thieu giua hai cum tren HUD; man hep hon thi thu co chu. */
DCHud.HUD_GAP_MIN = 14;
