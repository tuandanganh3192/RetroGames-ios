// FILE: src/jsGames/SweetDash/SDPlay.js
/**
 * BÀN CHƠI Gummy Rush (mã SweetDash): lõi SDCore chạy bước cố định 1/60 s, lớp này chỉ VẼ theo trạng thái lõi + nhận chạm + HUD
 * + popup. Bố cục theo mockup "11 GUMMY RUSH" anh duyệt (đo bằng script: runner-work/g/measure.py; bảng SDPlay.M = px mockup
 * 1012 x 627, quy ra đv x 500 / 627):
 *   - Trên trái: tim + thanh ENERGY (3 lớp, ruột ProgressTimer) + 5 ô chữ F-E-V-E-R; trên giữa: khung SCORE (6 chữ số) + ô đếm
 *     kẹo; trên phải: ô xu + nút tạm dừng; hai góc dưới: nút JUMP / SLIDE (viên bè ngang trong mờ như gốc, SDPlay.CTL; chạm bất kỳ
 *     đâu trong nửa màn = nút bên đó sáng dáng nhấn; SDSave.swap() đảo 2 nút + 2 nửa). Khối nào chạm vùng banner (đỉnh giữa) thì hạ xuống
 *     dưới banner; lề tai thỏ S hai bên (SDArt.safeSide).
 *   - Thế giới: nền xa nhà máy (thị sai 0,2) + cảnh giữa (máy sô-cô-la, chai soda, ống, băng chuyền gấu, hũ kẹo; thị sai 0,5) +
 *     đường băng bánh quế (mặt đứng y = GY, mảnh lặp theo nhịp cột thép) + sông sô-cô-la trong hố + bục nổi 3 mảnh + chướng
 *     ngại (đậu dẻo / thùng gấu / chồng donut / móc kẹo treo trên cột) + vật phẩm; thú cupcake bay theo sau nhân vật.
 *     Vẽ LƯỜI theo khung nhìn + bể sprite theo (lớp, khung); không tạo object / chuỗi mỗi khung (rác JS dồn dập = SIGSEGV
 *     SpiderMonkey arm); chỉ tạo khi có sự kiện.
 *   - FEVER: ăn đủ 5 chữ F-E-V-E-R -> bonus 6 s bay trên cao nhặt kẹo (thông số REPORT 3.1, SDCore); chạm = vỗ bay lên.
 *   - Điều khiển: chạm nửa TRÁI = nhảy (chạm lần 2 trên không = nhảy đôi), giữ nửa PHẢI = trượt; phím lên / cách / xuống.
 *   - Chết -> 1 s -> hồi sinh bằng video (1 lần / ván) -> hoặc bảng kết quả (điểm đếm lên, kỷ lục, XP / cấp / gems) ->
 *     interstitial theo nhịp SDAds.interAfter -> ván mới (trừ 1 mạng, SDController.tryStart) / sảnh. KHÔNG banner (07/12).
 */
var SDPlay = cc.Layer.extend({
    /** o.tut: ván HƯỚNG DẪN (SDTut) — chuỗi đoạn riêng, dừng chờ bấm, không thua, không banner / boost / thống kê; xong -> sảnh. */
    ctor: function (ctl, o) {
        this._super();
        this.ctl = ctl;
        var tutOn = !!(o && o.tut && typeof SDTut !== 'undefined');
        var ws = cc.winSize, W = ws.width, HH = ws.height, self = this;
        this.W = W; this.HH = HH;
        this.btns = []; this.pops = [];
        this.S = SDArt.safeSide();
        var ids = ['ui', 'hud', 'game', 'ground', 'ui2', 'items', 'hb', 'obs', 'ctl'];
        for (var i = 0; i < ids.length; i++) if (!SDArt.loaded(ids[i])) SDArt.loadPage(ids[i]);
        SDArt.loadFile(SDKit.FILES.bgRun);

        var P = SDSave.get();
        // hình hero + thú đang dùng (SDSkins): nạp trang của bộ này, gỡ trang skin khác (đổi hero không rò bộ nhớ). Bộ chưa tải về máy
        // (gói tải riêng, SDParts) -> ván chạy bằng bộ mặc định CẢ hình lẫn kỹ năng (không bao giờ chặn lượt chơi)
        var U = SDParts.use(P.hero, P.pet, false), Pm = P;
        if (U.h !== P.hero || U.p !== P.pet) {
            Pm = {};
            for (var pk in P) if (P.hasOwnProperty(pk)) Pm[pk] = P[pk];
            Pm.hero = U.h; Pm.pet = U.p;
        }
        this.skin = SDKit.crSkin(U.H);
        this.petSkin = U.PT;
        this.runNo = P.runs;
        this.seed = ((Date.now() % 2147483647) ^ (P.runs * 7919)) >>> 0;
        // hero / thú / kho báu đang dùng + boost đã mua cho ván này (SDData.mods); boost dùng một lần
        this.boosts = tutOn ? {} : SDMeta.takeBoosts(P);
        SDSave.flush();
        this.mods = SDData.mods(Pm, this.boosts);
        this.run = new SDCore.Run(this.seed, { mods: this.mods, noGen: tutOn });
        if (typeof SDCheat !== 'undefined') SDCheat.hookRun(this.run);       // gói test: bất tử bật / tắt (bọc trên chính ván này)
        this.C = SDCore.C;
        this.GY = SDPlay.GY;
        this.K = 500 / 627;                          // px mockup bàn chơi -> đv
        this.PX = this.S + Math.max(120, Math.min(190, W * 0.182));
        this.tut = tutOn ? SDTut.attach(this) : null;   // bộ ghép đoạn hướng dẫn + bọc không thua (trước khi vẽ thế giới)
        this.DT = 1 / 60;
        this.acc = 0;
        this.inp = { jump: false, slide: false, hold: false };     // hold = đang GIỮ nút / phím nhảy (MALLOW lướt)
        this.slideTouches = 0; this.keySlide = false;
        this.jumpTouches = 0; this.keyJump = false; this._tJump = {};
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
        var L = ['riverL', 'blockL', 'groundL', 'platL', 'decoL', 'obL', 'hvL', 'itemL', 'petL', 'heroL', 'fxL'];
        for (i = 0; i < L.length; i++) {
            this[L[i]] = new cc.Node();
            this.world.addChild(this[L[i]], i);
        }
        this._buildHeaven();
        this._buildHero();
        this._buildPet();
        this._buildHud();
        this._buildControls();
        this._buildFx();
        if (this.tut) this.tut.mount();       // chữ gợi ý cũ (TAP LEFT SIDE / HOLD RIGHT SIDE) bỏ 03/12: ván hướng dẫn SDTut dạy bằng hình nút

        // KHÔNG banner trong ván (anh 07/12: "bỏ show banner trong game đi, game này không còn banner ở đâu cả") — hạ banner còn
        // sót từ portal; bannerH giữ 0 nên HUD / camera / popup không chừa chỗ banner
        SDAds.hideBanner();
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
                if (code === cc.KEY.up || code === cc.KEY.space || code === cc.KEY.w) { if (me._jumpPress()) { me.keyJump = true; me._jumpVis(); } }
                else if (code === cc.KEY.down || code === cc.KEY.s) { me.keySlide = true; me._slideState(); }
            },
            onKeyReleased: function (code) {
                if (code === cc.KEY.down || code === cc.KEY.s) { me.keySlide = false; me._slideState(); }
                if (code === cc.KEY.up || code === cc.KEY.space || code === cc.KEY.w) { me.keyJump = false; me._jumpVis(); }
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
        SDAds.hideBanner();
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

    /**
     * Map thiên đường FEVER (anh 02/12, học Bonus Time gốc): nền trời kẹo (4 tấm ghép gương như nền xa) + đường mây kẹo lát theo
     * camera (lớp hvL trong world, dưới vật phẩm). Vào FEVER: nhà máy trượt xuống, thiên đường trượt từ trên vào (nhân vật như bay
     * lên); còn HV.out giây thì trượt trả lại để nền đáp an toàn đã về chỗ khi nhân vật rơi xuống.
     */
    _buildHeaven: function () {
        var F = SDKit.FILES, H = SDPlay.HV, i;
        this.hvK = 0;
        SDArt.loadFile(F.bgHeaven); SDArt.loadFile(F.hvFloor);
        var tex = cc.textureCache.addImage(F.bgHeaven);
        var tw = tex ? tex.getContentSize().width : 1536, th = tex ? tex.getContentSize().height : 1024;
        this.hvBgK = SDPlay.BG_H / th; this.hvBgW = tw * this.hvBgK;
        this.hvBg = new cc.Node();
        this.addChild(this.hvBg, 1);
        this.hvBgs = [];
        for (i = 0; i < 4; i++) {
            var sp = new cc.Sprite(F.bgHeaven);
            sp.setAnchorPoint(0, 0);
            sp.setScale(this.hvBgK);
            if (i % 2) sp.setFlippedX(true);
            this.hvBg.addChild(sp);
            this.hvBgs.push(sp);
        }
        var ft = cc.textureCache.addImage(F.hvFloor), fw = ft ? ft.getContentSize().width : 1536, fh = ft ? ft.getContentSize().height : 640;
        this.hvFk = H.body / ((1 - H.top) * fh);
        this.hvFw = fw * this.hvFk;
        // đường chân giữa khúc kẹo xoắn trên cùng (mặt sàn thiên đường đo ảnh thật, SDKit.GROUND.hvMid; trước 03/12 nâng cố định 10)
        this.hvSink = (SDKit.GROUND.hvMid - H.top) * fh * this.hvFk;
        this.hvFl = [];
        var n = Math.ceil((this.W + 160) / this.hvFw) + 1;
        for (i = 0; i < n; i++) {
            var f = new cc.Sprite(F.hvFloor);
            f.setAnchorPoint(0, 1 - H.top);
            f.setScale(this.hvFk);
            this.hvL.addChild(f);
            this.hvFl.push(f);
        }
        this.hvBg.setVisible(false);
        this.hvL.setVisible(false);
        // màn loé chuyển cảnh (anh 07/12 "chuyển cảnh khi fever chưa mượt, đoạn cuối còn nhìn rõ hàng kẹo chuyển xuống"): trong world
        // TRÊN mọi lớp nền (nhà máy + đường mây kẹo hvL; cùng z 6, thêm sau hvL), DƯỚI kẹo / nhân vật -> che đổi nền, còn Gummy + kẹo vẫn hiện sáng trên lớp loé; sáng dần tới
        // gần kín lúc đổi nền (giữa quãng) rồi tan -> không còn thấy đường mây kẹo trượt ngang màn
        var fc = SDPlay.HV.flash;
        this.hvFlash = new cc.LayerColor(cc.color(fc[0], fc[1], fc[2], 255), this.W + 80, this.HH + 80);
        this.hvFlash.setOpacity(0);
        this.hvFlash.setVisible(false);
        this.world.addChild(this.hvFlash, 6);
    },

    /**
     * Nhà máy <-> thiên đường theo FEVER (hvK 0 -> 1 trong HV.t giây; về thì ngược lại); trả độ lệch dọc (đv) cho nền xa nhà máy.
     * 07/12 (anh: "chưa mượt, đoạn cuối còn nhìn rõ hàng kẹo chuyển xuống"; gốc Bonus Time: bay vụt lên trời, loé sáng rồi đã ở trên
     * mây): KHÔNG trượt cả màn nữa. Nửa đầu: nhà máy trôi xuống HV.drift màn (như nhân vật bay lên) trong khi màn loé sáng dần; giữa
     * quãng loé gần kín (HV.peak) thì đổi nền; nửa sau: thiên đường đã gần đúng chỗ, trôi nốt HV.drift màn xuống chỗ, loé tan.
     * Hai nền không bao giờ cùng hiện.
     */
    _drawHeaven: function (dt) {
        var R = this.run, H = SDPlay.HV, tgt = R.fever > H.out && !R.dead ? 1 : 0;
        this.hvK = Math.max(0, Math.min(1, this.hvK + (tgt ? 1 : -1) * dt / H.t));
        var k = this.hvK, i, sm = function (t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
        var dy = this.HH * H.drift, on = k >= 0.5, fac = !on;
        var fy = fac ? -sm(k * 2) * dy : -dy, hy = on ? (1 - sm((k - 0.5) * 2)) * dy : dy;
        var fl = 1 - Math.abs(k * 2 - 1);                               // 0 hai đầu, 1 giữa quãng
        var fo = k > 0 && k < 1 ? Math.round(H.peak * sm(fl * H.flashUp)) : 0;
        this.hvFlash.setVisible(fo > 0);
        this.hvFlash.setOpacity(fo);
        if (fo > 0) this.hvFlash.setPosition(this.camX - 40, this.camY - this.GY - 40);     // phủ màn (toạ độ world)
        this.hvBg.setVisible(on); this.hvL.setVisible(on);
        var FL = ['riverL', 'blockL', 'groundL', 'platL', 'decoL', 'obL'];
        for (i = 0; i < FL.length; i++) { this[FL[i]].setPositionY(fy); this[FL[i]].setVisible(fac); }
        for (i = 0; i < 4; i++) this.bg[i].setVisible(fac);
        if (!on) return fy * H.bgPar;                                    // nền xa trôi theo thị sai (vẫn phủ kín màn)
        var per = this.hvBgW * 2, off = (this.camX * 0.2) % per;
        if (off < 0) off += per;
        for (i = 0; i < 4; i++) this.hvBgs[i].setPosition(-off + i * this.hvBgW, -this.camY * 0.25);     // nền trời đứng yên (trôi lên = hở đáy màn)
        var w = this.hvFw, n0 = Math.floor((this.camX - 80) / w);
        for (i = 0; i < this.hvFl.length; i++) {
            var f = this.hvFl[i], m = n0 + i;
            f.setFlippedX(m % 2 !== 0);              // lát gương: mép nối liền
            f.setPosition(m * w, this.hvSink + hy * H.floorPar);      // đường mây kẹo chỉ lún nhẹ vào chỗ dưới lớp loé đang tan
        }
        return fy * H.bgPar;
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
        // khiên bọc (SDPlay.SHIELD): vòm SAU lưng hero (z 1) + bản sao hero cộng sáng vàng (z 3, hero ửng sáng bên trong) + vòm TRƯỚC
        // bán trong (z 4) — hiện khi đang có khiên (R.shield: kĩ năng BJORN / combo ZOMBO), bật phồng lúc có, vỡ phồng mờ lúc chặn va
        this.shB = SDArt.sprite('fx.shB'); this.shB.setVisible(false); this.heroL.addChild(this.shB, 1);
        this.shF = SDArt.sprite('fx.shF'); this.shF.setVisible(false); this.heroL.addChild(this.shF, 4);
        this.shG = new cc.Sprite(); SDSkins.setFrame(this.shG, H.run.f[0]); this.shGF = H.run.f[0];
        this.shG.setBlendFunc(cc.SRC_ALPHA, cc.ONE); this.shG.setVisible(false); this.heroL.addChild(this.shG, 3);
        this.shA = 0; this.shBrk = -1;
        this.hero = new cc.Sprite();
        this.heroE = SDSkins.setFrame(this.hero, H.run.f[0]) || 1;
        this.hero.setScale(H.k * this.heroE);
        this.heroL.addChild(this.hero, 2);
        // hero huyền thoại pha lê (Sugar Queen, anh 02/12: "khi chơi có cảm giác óng ánh lấp lánh quý"): bản sao CÙNG khung phủ cộng
        // sáng, màu xoay cầu vồng + nhịp sáng (SDPlay.PRISM) + hạt lấp lánh fx.twinkle quanh thân
        this.prism = null;
        if (SDPlay.PRISM.ids.indexOf(H.id) >= 0) {
            this.prism = new cc.Sprite();
            SDSkins.setFrame(this.prism, H.run.f[0]);
            this.prism.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            this.prism.setOpacity(0);
            this.heroL.addChild(this.prism, 3);
            this.prismF = H.run.f[0];
            this.prismT = 0;
        }
        this.hk = 1;                 // tỉ lệ khổng lồ đang hiện (chuyển mượt)
        this.ha = { cur: H.run.f[0], runPh: 0, takeoff: 0, land: 0, spin: 0, hit: 0, getup: 0, slideT: 0, revive: 0, giantPose: 0, downT: 0,
                    flyT: 0, skill: 0, tilt: 0 };
        this.orbs = []; this.orbT = -1;      // cầu kẹo kĩ năng LORD BRIMSTONE (_orbsGo / _drawOrbs)
        // POPPY (08/12, thay DRIZZLE) Bubble Float: BÓNG kẹo cao su = sprite riêng '<id>_umb' (neo = móc dưới bóng = đầu sợi gum trên nắm tay)
        // sau người, phập phồng + đung đưa quanh đầu sợi; hết lướt = bóng NỔ 2 khung '<id>_pop1' / '<id>_pop2' (neo đặt cùng tâm bóng)
        this.umb = null; this.ha.glT = 0; this.umbOut = 0; this.umbPop = null;
        if (this.run.M.sk && this.run.M.sk.k === 'float' && SDArt.frame(H.id + '_umb')) {
            this.umb = new cc.Sprite();
            this.umbF = H.id + '_umb';
            this.umbE = SDSkins.setFrame(this.umb, this.umbF) || 1;
            this.umbCur = this.umbF;
            this.umb.setVisible(false);
            this.heroL.addChild(this.umb, 1);
            this.umbG2 = SDArt.frame(H.id + '_glide2') ? H.id + '_glide2' : null;
            if (SDArt.frame(H.id + '_pop1') && SDArt.frame(H.id + '_pop2')) this.umbPop = [H.id + '_pop1', H.id + '_pop2'];
        }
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

    /** Hiệu ứng riêng lúc kỹ năng kích: PEACHY hồi năng lượng (tim HUD nảy + lấp lánh hồng), LEMON ZAP (loé điện trước nắm tay);
     *  dàn 15 hero (03/12, HÌNH TẠM bằng sprite có sẵn — art riêng chờ vẽ, danh sách ở runner-work/heroes15/code/art_thieu.md). */
    _skillFx: function (k) {
        var R = this.run, X = SDPlay.FX_COL;
        if (k === 'heart') {
            this._bump(this.heart, this.heart.sdK);
            this._fx('fx.glitter', R.x, R.y + 60, 1.3, 0.5, [255, 160, 190]);
        } else if (k === 'zap') this._fx('fx.flash', R.x + 70, R.y + 56, 1.4, 0.3, SDPlay.ZAP_COL);
        else if (k === 'wobble') { SDSound.play('revive'); this.ha.revive = 0.7; this._fx('fx.glitter', R.x, R.y + 60, 1.6, 0.6, X.wobble); }
        else if (k === 'gold') { this._say(SDText.T.goldRush, X.gold); this._fx('fx.glitter', R.x, R.y + 60, 1.8, 0.6, X.gold); }
        else if (k === 'frost') { this._say(SDText.T.frost, X.frost); this._fx('fx.flash', R.x, R.y + 60, 2.6, 0.5, X.frost); }
        else if (k === 'bubble') { this._say(SDText.T.bubble, X.bubble); this._fx('fx.flash', R.x, R.y + 60, 2.0, 0.35, X.bubble); }
        else if (k === 'stars') { this._say(SDText.T.stars, X.stars); this._orbsGo(); }
        else if (k === 'hop') this._fx('fx.glitter', R.x, R.y + 10, 1.4, 0.4, X.hop);
    },

    /** Kẹo thường vừa thành kẹo to (COTTON WHALE / CLOUD SPOUT): trả sprite cũ (vẽ lại đúng hình kẹo to) + lấp lánh. */
    _bigify: function (L) {
        if (!L) return;
        for (var i = 0; i < L.length; i++) { this._itemOff(L[i]); this._fx('fx.twinkle', L[i].x, L[i].y, 1.5, 0.35, SDPlay.FX_COL.hop); }
    },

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
        // thanh "còn bao xa tới bình máu to" ngay dưới ENERGY (mockup rl-play/codex/mock_hud_potion.png, anh duyệt 03/12; SDGen.heartBar):
        // rãnh < ruột cc.ProgressTimer < viền (bar3), đầu Gummy chạy dọc thanh, bình tim cuối thanh, số mét còn lại
        // 09/12 (anh: "thanh khoảng cách máu là phụ, cho nhỏ và thẳng sát dưới như gốc"): thanh + bình + số trong khối con gP thu
        // M.hbK, đặt sát dưới ENERGY, mép trái thẳng mép trái rãnh ENERGY (như play_howfar dưới gauge của Cookie Run)
        this.gP = new cc.Node();
        this.gL.addChild(this.gP, 2);
        this.hb = SDUi.bar3(this.gP, 'hb.track', 'hb.fill', 'hb.frame', 0, 0, M.hb[2] * K, 2);
        this.hbMark = SDPlay.ringSprite('hb.mark');
        this.hb.node.addChild(this.hbMark, 5);
        this.hbPot = SDPlay.ringSprite('hb.pot');
        this.gP.addChild(this.hbPot, 4);
        this.hbNum = SDUi.num(this.gL, T.hb, 3, 'l', { adv: T.hbAdv, z: 6 });
        this.hbM = SDArt.label(SDText.T.m, T.hb, { ax: 0 });
        this.gL.addChild(this.hbM, 6);
        this.hbV = { x0: 0, x1: 1, f: 0, m: 0 };
        this.hbF = -1; this.hbW = -1;
        this.fv = [];
        for (i = 0; i < 5; i++) {
            var off = SDArt.sprite('hud.fvOff' + i), on = SDArt.sprite('hud.fvOn' + i);
            on.setVisible(false);
            off.setScale(off.getScale() * SDPlay.M.fvK); on.setScale(on.getScale() * SDPlay.M.fvK);
            off.sdK = off.getScale(); on.sdK = on.getScale();               // _litBump phóng quanh sdK
            this.gL.addChild(off, 3); this.gL.addChild(on, 3);
            this.fv.push({ off: off, on: on });
        }
        // ---- SCORE + kẹo: khối con gS trong nhóm PHẢI (trái ô xu), thu SDPlay.M.SC (09/12: không còn khung to giữa màn)
        this.gR = new cc.Node();
        this.hud.addChild(this.gR, 1);
        this.gC = new cc.Node();
        this.gR.addChild(this.gC, 1);
        this.scFrame = SDArt.sprite('hud.score');
        this.gC.addChild(this.scFrame, 1);
        // 6 chữ số như mockup; 7-8 chữ số thì thu dãy số cho vừa lòng khung (80 % bề ngang khung)
        this.scNum = SDUi.num(this.gC, T.score, 8, 'c', { pad: 6, adv: T.scoreAdv, maxW: SDPlay.M.score[2] * this.K * 0.8 });
        this.scNum.set(0);
        this.jPill = SDArt.sprite('hud.pillJelly');
        this.gC.addChild(this.jPill, 1);
        this.jIcon = SDArt.sprite('hud.jelly');
        this.gC.addChild(this.jIcon, 2);
        // số kẹo không tràn mép phải ô kẹo (mép trong ô - số bắt đầu ở jNum, chừa 9 px mockup)
        this.jNum = SDUi.num(this.gC, T.jelly, 6, 'l', { color: [104, 14, 7], plain: true, adv: T.jellyAdv,
                                                         maxW: (SDPlay.M.jelly[0] + SDPlay.M.jelly[2] / 2 - 9 - SDPlay.M.jNum[0]) * this.K });
        this.jNum.set(0);
        // ---- nhóm phải: xu + tạm dừng
        this.coPill = SDUi.pill3(this.gR, 'hud.cp', SDPlay.M.coin[2] * K, 1);
        this.coIcon = SDArt.sprite('hud.coin');
        this.gR.addChild(this.coIcon, 2);
        // số xu: giữa khoảng [mép phải icon + 3, mép phải viên - 8] (đv nhóm phải), dài quá thì thu cho vừa
        var MC = SDPlay.M.coin, CI = SDPlay.COIN_IC, pl = (MC[0] - MC[2] / 2) * K, pr = (MC[0] + MC[2] / 2) * K;
        var nx0 = pl - CI.out + CI.d + 3, nx1 = pr - 8;
        this.coNumX = (nx0 + nx1) * 0.5 / K;
        this.coNum = SDUi.num(this.gR, T.coin, 6, 'c', { adv: T.coinAdv, maxW: nx1 - nx0 });
        this.coNum.set(0);
        this.pauseBtn = SDUi.btn(this, this.gR, 'hud.pause', 0, 0, { z: 5, hitW: 72, hitH: 72 }, function () { self.pauseGame(); });
        // gói test: nút CHEAT nhỏ dưới tạm dừng (SDCheat; gói store không có)
        this.cheatBtn = typeof SDCheat !== 'undefined' ? SDCheat.playBtn(this, this.gR) : null;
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
        var SC = M.SC, CI = SDPlay.COIN_IC, icL = M.coin[0] - M.coin[2] / 2 - CI.out / K;          // mép trái icon xu (px mockup): lấn trái viên CI.out đv
        var scW = M.score[2] * SC, scCx = icL - M.scGap - scW * 0.5, scL = scCx - scW * 0.5;       // khối điểm (px mockup, nhóm phải)
        // dàn ngang (FEVER cạnh thanh bình máu) cần fvEnd px; màn hẹp (4:3, tai thỏ) không đủ thì FEVER về hàng 3 dưới thanh như cũ
        // (FV_COL) thay vì thu cả HUD (chữ < 11 dp)
        var potEnd = M.hbAt[0] + (M.hbNum[0] - (M.hb[0] - M.hb[2] / 2)) * M.hbK + (M.lEnd - M.hbNum[0]);                        // mép phải dải bình máu (px mockup)
        var enEnd = M.en[0] + M.en[2] / 2;
        var row = (Math.max(M.fvEnd, potEnd, enEnd) + (999.7 - scL)) * K + 24 <= W - 2 * S, lE = row ? Math.max(M.fvEnd, potEnd, enEnd) : Math.max(potEnd, enEnd);
        var F = row ? { x: M.fv0[0], y: M.fv0[1], st: M.fvStep, k: M.fvK } : SDPlay.FV_COL;
        this.fvRow = row;
        var need = (lE + (999.7 - scL)) * K + 24;
        var hk = Math.min(1, (W - 2 * S) / need);
        this.hudK = hk;
        var u = function (px) { return px * K * hk; };
        var rStart = W - S - u(1012 - scL);
        var drop = function (x0, x1, top) {        // top = px mockup mép trên của nhóm
            return bh > 0 && x1 > bx0 && x0 < bx1 ? Math.max(0, bh + 4 - u(top)) : 0;
        };
        // nhóm trái: gốc = góc trên trái (sau lề tai thỏ)
        var lx0 = S + u(M.heart[0] - M.heart[2] / 2), dl = drop(lx0, S + u(lE), 13.9);
        this.gL.setPosition(S, HH - dl); this.gL.setScale(hk);
        var L = function (n, mx, my) { n.setPosition(mx * K, -my * K); };
        L(this.heart, M.heart[0], M.heart[1]);
        L(this.en.node, M.en[0], M.en[1]);
        // ENERGY: '%' sát mép phải rãnh, chữ số ngay trước '%' (bề ngang '%' theo font thật)
        var exr = this.en.hx + this.en.hw * 0.5 - 7;
        this.enPctSign.setPosition(exr, this.en.hy + 1);
        this.enPct.n.setPosition(exr - this.enPctSign.textW(), this.en.hy + 1);
        // thanh bình máu: viền theo mockup, bình tim TO đè đầu phải thanh (che đầu rãnh + viền), số mét bên phải bình (chữ 'm' theo
        // bề ngang số, _drawHb); đầu Gummy chạy từ mép trái lòng thanh tới sát vòng bình (f = 1: mép phải đầu chạm mép trái vòng)
        var hb0 = M.hb[0] - M.hb[2] / 2, P = function (n, mx, my) { n.setPosition((mx - hb0) * K, -(my - M.hb[1]) * K); };
        this.gP.setPosition(M.hbAt[0] * K, -M.hbAt[1] * K); this.gP.setScale(M.hbK);
        P(this.hb.node, M.hb[0], M.hb[1]);
        P(this.hbPot, M.hbPot[0], M.hbPot[1]);
        this.hbNum.n.setPosition((M.hbAt[0] + (M.hbNum[0] - hb0) * M.hbK) * K + 2, -(M.hbAt[1] + (M.hbNum[1] - M.hb[1]) * M.hbK) * K);
        var gm = SDKit.piece(SDKit.A['hb.mark'].f), gp = SDKit.piece(SDKit.A['hb.pot'].f), pk = this.hbPot.getScaleX() / K;
        this.hbX0 = this.hb.hx - this.hb.hw * 0.5;
        this.hbX1 = (M.hbPot[0] - M.hb[0] - M.hbPot[2] * 0.5) * K - (gm.ring[2] - gm.ring[0]) * 0.5 * this.hbMark.getScaleX() + SDPlay.HB_TUCK;
        var rcy = (gp.ring[1] + gp.ring[3]) * 0.5, gf = SDKit.piece(SDKit.A['hb.frame'].f), fh = (gf.by1 - gf.by0) * 0.5 * this.hb.frame.getScaleY() / K;
        var potTop = M.hbPot[1] - (rcy - gp.by0) * pk, potBot = Math.max(M.hbPot[1] + (gp.by1 - rcy) * pk, M.hb[1] + fh);
        this.hbF = -1; this.hbW = -1;
        for (i = 0; i < 5; i++) {
            var fo = this.fv[i];
            if (fo.k0 === undefined) { fo.k0 = fo.off.sdK / M.fvK; fo.k1 = fo.on.sdK / M.fvK; }   // cỡ gốc (trước thu fvK)
            fo.off.sdK = fo.k0 * F.k; fo.on.sdK = fo.k1 * F.k;
            fo.off.setScale(fo.off.sdK); fo.on.stopAllActions(); fo.on.setScale(fo.on.sdK);
            L(fo.off, F.x + F.st * i, F.y); L(fo.on, F.x + F.st * i, F.y);
        }
        L(this.pwBox, row ? M.pw[0] : F.x + F.st * 5 + 8, row ? M.pw[1] : F.y);
        // khối điểm (con của nhóm phải): tâm khung SCORE tại scCx (px mockup), thu SC quanh mép trên
        this.gC.setPosition(-(1012 - scCx) * K, 0); this.gC.setScale(SC);
        var C = function (n, mx, my) { n.setPosition((mx - M.score[0]) * K, -my * K); };
        C(this.scFrame, M.score[0], M.score[1]);
        C(this.scNum.n, M.scoreNum[0], M.scoreNum[1]);
        C(this.jPill, M.jelly[0], M.jelly[1]);
        C(this.jIcon, M.jIcon[0], M.jIcon[1]);
        C(this.jNum.n, M.jNum[0], M.jNum[1]);
        // nhóm phải: gốc = góc trên phải (trước lề tai thỏ)
        var dr = drop(rStart, W - S, 5.8 * SC);
        this.gR.setPosition(W - S, HH - dr); this.gR.setScale(hk);
        var R = function (n, mx, my) { n.setPosition(-(1012 - mx) * K, -my * K); };
        R(this.coPill, M.coin[0], M.coin[1]);
        R(this.coIcon, icL + CI.d * 0.5 / K, M.coIcon[1]);
        R(this.coNum.n, this.coNumX, M.coNum[1]);
        R(this.pauseBtn.n, M.pause[0], M.pause[1]);
        if (this.cheatBtn) R(this.cheatBtn.n, M.pause[0], M.pause[1] + SDPlay.CHEAT_DY);
        // hộp thật (đv màn) để harness đo
        var y = function (my, d) { return HH - d - u(my); };
        var rx = function (mx) { return W - S - u(1012 - mx); }, lx = function (mx) { return S + u(mx); };
        this.hudBoxes = {
            energy: { x0: lx0, x1: lx(M.en[0] + M.en[2] / 2), y0: y(75.8, dl), y1: y(13.9, dl) },
            potion: { x0: lx(M.hbAt[0]), x1: lx(M.hbAt[0] + (M.hbNum[0] - hb0) * M.hbK + 2 / K + (M.lEnd - M.hbNum[0])), y0: y(M.hbAt[1] + (potBot + 0.3 - M.hb[1]) * M.hbK, dl),
                      y1: y(M.hbAt[1] + (potTop - 0.3 - M.hb[1]) * M.hbK, dl) },     // thanh + bình (cả nút chai) + số (khối gP thu hbK)
            fever: { x0: lx(F.x - 23 * F.k), x1: lx(F.x + F.st * 4 + 23 * F.k), y0: y(F.y + 21.8 * F.k, dl), y1: y(F.y - 21.8 * F.k, dl) },
            score: { x0: rx(scL), x1: rx(scL + scW), y0: y(143.5 * SC, dr), y1: y(5.8 * SC, dr) },          // khung SCORE + ô kẹo (thu SC, nhóm phải)
            coin: { x0: rx(icL), x1: rx(M.coin[0] + M.coin[2] / 2), y0: y(Math.max(64, M.coIcon[1] + CI.d * 0.5 / K), dr), y1: y(Math.min(20, M.coIcon[1] - CI.d * 0.5 / K), dr) },
            pause: { x0: rx(M.pause[0] - M.pause[2] / 2), x1: rx(M.pause[0] + M.pause[2] / 2), y0: y(M.pause[1] + M.pause[2] / 2, dr), y1: y(M.pause[1] - M.pause[2] / 2, dr) }
        };
        if (this.cheatBtn) {         // vùng chạm nút CHEAT (gói test)
            var cb = this.cheatBtn, cy0 = M.pause[1] + SDPlay.CHEAT_DY, chw = cb.w * 0.5 / K, chh = cb.h * 0.5 / K;
            this.hudBoxes.cheat = { x0: rx(M.pause[0] - chw), x1: rx(M.pause[0] + chw), y0: y(cy0 + chh, dr), y1: y(cy0 - chh, dr) };
        }
    },

    /** Nút JUMP / SLIDE: viên bè ngang kính kẹo trong mờ (trang ctl), dáng nhấn = đổi khung (kính dâu đặc) cùng cỡ, cùng tâm. */
    _buildControls: function () {
        var C = SDPlay.CTL;
        this.ctrl = new cc.Node();
        this.addChild(this.ctrl, 11);
        var mk = function (key) {
            var sp = SDArt.sprite(key);
            if (sp.setCascadeOpacityEnabled) sp.setCascadeOpacityEnabled(true);
            sp.setOpacity(255);
            sp.sdW = C.w; sp.sdH = C.h;
            return sp;
        };
        this.jumpBtn = mk('ctl.jump');
        this.slideBtn = mk('ctl.slide');
        this.ctrl.addChild(this.jumpBtn, 1);
        this.ctrl.addChild(this.slideBtn, 1);
        this.jumpK = this.jumpBtn.getScale(); this.slideK = this.slideBtn.getScale();
        this.fJump = [SDArt.frame('ctl_jump'), SDArt.frame('ctl_jumpP')];
        this.fSlide = [SDArt.frame('ctl_slide'), SDArt.frame('ctl_slideP')];
        this.jumpOn = false; this.slideOn = false;
        this.placeCtl();
    },

    /** Đặt 2 nút theo SDSave.swap(): mặc định JUMP góc dưới TRÁI / SLIDE góc dưới PHẢI (đảo: ngược lại, vùng chạm nửa màn đảo
     *  theo). Lề như gốc (CTL.mx / my tính từ mép bầu dục) + lề tai thỏ S. Gọi lại được giữa ván (đổi tuỳ chọn). */
    placeCtl: function () {
        var C = SDPlay.CTL, S = this.S, hw = C.w * 0.5, hh = C.h * 0.5;
        var xL = S + C.mx + hw, xR = this.W - S - C.mx - hw, y = C.my + hh;
        this.swapped = typeof SDSave.swap === 'function' ? SDSave.swap() : false;
        this.jumpBtn.setPosition(this.swapped ? xR : xL, y);
        this.slideBtn.setPosition(this.swapped ? xL : xR, y);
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

    // ================================================================== nhập
    _touches: function (ts, ph) {
        for (var i = 0; i < ts.length; i++) {
            var t = ts[i], pt = t.getLocation(), id = t.getID();
            if (ph === 'b') {
                if (SDUi.route(this, 'b', pt)) { this._tBtn = this._tBtn || {}; this._tBtn[id] = 1; continue; }
                if (this.state !== 'run') continue;
                // nửa màn của JUMP (mặc định trái; đảo nút -> phải); FEVER: chạm đâu cũng bay
                if ((pt.x < this.W * 0.5) !== !!this.swapped || this.run.fever > 0) {
                    if (this._jumpPress() && !this._tJump[id]) { this._tJump[id] = 1; this.jumpTouches++; this._jumpVis(); }
                } else { this._tSlide = this._tSlide || {}; if (!this._tSlide[id]) { this._tSlide[id] = 1; this.slideTouches++; } this._slideState(); }
            } else {
                if (this._tBtn && this._tBtn[id]) { this._tBtn[id] = 0; SDUi.route(this, ph, pt); continue; }
                if (this._tJump[id]) { this._tJump[id] = 0; this.jumpTouches = Math.max(0, this.jumpTouches - 1); this._jumpVis(); }
                if (this._tSlide && this._tSlide[id]) { this._tSlide[id] = 0; this.slideTouches = Math.max(0, this.slideTouches - 1); this._slideState(); }
            }
        }
    },

    /** Nhận một lần nhảy; true = đã nhận (nút sáng dáng nhấn tới khi nhả ngón). */
    _jumpPress: function () {
        if (this.state !== 'run' || this.pops.length) return false;
        if (this.tut && !this.tut.allow('jump')) return false;   // hướng dẫn: chỉ nhận đúng nút đang dạy
        this.inp.jump = true;
        this.jumpBtn.stopAllActions();
        this.jumpBtn.setScale(this.jumpK * 0.92);
        this.jumpBtn.runAction(cc.scaleTo(0.12, this.jumpK));
        return true;
    },

    /** Dáng nút JUMP: nhấn (kính dâu) khi còn ngón giữ trên nửa màn JUMP / phím giữ, thường khi nhả. */
    _jumpVis: function () {
        var on = this.jumpTouches > 0 || this.keyJump;
        this.inp.hold = on;
        if (on === this.jumpOn) return;
        this.jumpOn = on;
        this.jumpBtn.setSpriteFrame(this.fJump[on ? 1 : 0]);
    },

    _slideState: function () {
        var on = this.slideTouches > 0 || this.keySlide;
        if (on && this.tut && !this.tut.allow('slide')) on = false;
        this.inp.slide = on;
        this.slideBtn.setScale(this.slideK * (on ? 0.96 : 1));
        if (on !== this.slideOn) { this.slideOn = on; this.slideBtn.setSpriteFrame(this.fSlide[on ? 1 : 0]); }
    },

    _clearInput: function () {
        this.inp.jump = false; this.inp.slide = false; this.inp.hold = false; this.slideTouches = 0; this.keySlide = false; this._tSlide = {};
        this.jumpTouches = 0; this.keyJump = false; this._tJump = {};
        if (this.slideBtn) { this.slideBtn.setScale(this.slideK); this.slideOn = false; this.slideBtn.setSpriteFrame(this.fSlide[0]); }
        if (this.jumpBtn) { this.jumpOn = false; this.jumpBtn.setSpriteFrame(this.fJump[0]); }
    },

    // ================================================================== vòng chính
    update: function (dt) {
        dt = Math.min(dt || 0, 0.05);
        this.timeT += dt;
        var R = this.run, T = this.tut, rdt = dt;
        if (this.state === 'run' && !this.pops.length) {
            // hướng dẫn: tới chỗ phải bấm thì dừng NGAY (ts 0, không chậm dần) tới khi bấm đúng, rồi chạy lại ngay tốc thường
            var ts = T ? T.scale() : 1;
            rdt = dt * ts;
            this.acc += rdt;
            var n = 0;
            while (this.acc >= this.DT && n < 4) {
                if (T && T.block(this.inp)) { this.acc = 0; rdt = 0; break; }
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
            if (T) T.update();
        } else if (this.state === 'getup') {
            this.getT += dt;
            if (this.getT >= this.getSeq.f.length / this.getSeq.fps) { this.state = 'run'; this.acc = 0; }
        } else if (this.state === 'dying') {
            // chết giữa không trung: rơi xuống nền rồi mới tính giờ (tối đa 2,5 s phòng kẹt)
            this.acc += dt;
            while (this.acc >= this.DT) { R.settle(this.DT); this.acc -= this.DT; }
            if (R.events.length) R.events.length = 0;
            this.airT = (this.airT || 0) + dt;
            if (R.ground || R.sunk || R.dead === 'fall' || this.airT > 2.5) this.dieT += dt;
            if (this.dieT >= 1.05 && !this._dyingDone) {
                this._dyingDone = true;
                this._afterDeath();
            }
        }
        if (this.trimAt && this.timeT > this.trimAt) { this.trimAt = 0; this._trimPools(16); }
        this._render(T && this.state === 'run' && !this.pops.length ? rdt : dt);      // dừng chờ bấm: nhân vật / thú đứng hình
    },

    _events: function () {
        var E = this.run.events, C = this.C;
        for (var i = 0; i < E.length; i++) {
            var e = E[i], t = e.t;
            if (t === 'jump') { SDSound.play('jump'); this.ha.takeoff = 0.08; }
            else if (t === 'djump') { SDSound.play('djump'); this.ha.spin = this.skin.spin.f.length / this.skin.spin.fps; this._fx('fx.twinkle', this.run.x, this.run.y + 10, e.a === 3 ? 2.4 : 1.6, 0.3, e.a === 3 ? SDPlay.FX_COL.hop : null); }
            else if (t === 'land') { this.ha.land = this.skin.landT || 0.07; }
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
            else if (t === 'combo') { SDSound.play('combo'); if (!this.tut) this._say(SDText.T.combo + ' x' + e.a, [255, 220, 120]); }   // hướng dẫn: không chen bóng thoại
            else if (t === 'letter') { SDSound.play('power'); this._grab(e.a, C.FV_PTS); this._litBump(e.a.n); }
            else if (t === 'fever') { for (var j = 0; j < e.a.length; j++) this._itemOff(e.a[j]); if (this.run.cutX) { this._cutRuns(this.run.cutX); this.run.cutX = 0; } this._feverOn(); }
            else if (t === 'fly') { SDSound.play('jump'); this.ha.flyT = 0.25; }
            else if (t === 'fever_end') { this._say(SDText.T.feverEnd, [255, 236, 120]); this.rays.setVisible(false); this.trimAt = this.timeT + 2.5; }
            else if (t === 'dead') { this._onDead(e.a); }
            else if (t === 'revive') { SDSound.play('revive'); this.ha.revive = 0.7; }
            // kỹ năng hero / năng lực thú: khung KỸ NĂNG của hero / thú (kit3) thay chữ báo, tiếng giữ
            // khiên (BJORN): không hiện khung kĩ năng (vòm vẽ liền trong khung = "như lớp phía trên") — vòm bọc SDPlay._drawShield bật phồng
            else if (t === 'skill') { if (e.a !== 'bounce' && e.a !== 'dash') SDSound.play('power'); if (e.a !== 'shield') this._skillPose(); this._skillFx(e.a); }
            else if (t === 'shield') { SDSound.play('smash'); this._fx('fx.flash', this.run.x + 20, this.run.y + 46, 1.0, 0.3, [255, 214, 120]); this.shBrk = 0; }
            else if (t === 'sweet') { this._smash(e.a); }
            else if (t === 'zap') { SDSound.play('smash'); this._fx('fx.flash', (e.a.x0 + e.a.x1) * 0.5, e.a.y0 + 30, 1.2, 0.3, SDPlay.ZAP_COL); this._smash(e.a); }
            else if (t === 'pet') {
                if (e.a === 'rebirth' || e.a === 'cushion') { SDSound.play('revive'); this.ha.revive = 0.7; }
                else if (e.a === 'cannon') { SDSound.play('smash'); this._fx('fx.flash', (e.b.x0 + e.b.x1) * 0.5, e.b.y0 + 30, 1.3, 0.3, SDPlay.FX_COL.cannon); this._smash(e.b); }
                else if (e.a === 'bigcandy') this._bigify(e.b);
                this._petPose();
            }
            else if (t === 'pair') {                    // combo ẩn kích lần đầu trong ván: chữ báo (popup SECRET COMBO! hiện lúc USE / EQUIP cặp —
                SDSound.play('best'); this._say(SDText.T.pair + SDData.combo(e.a).name + '!', [255, 170, 210]);    // anh 07/12, SDHeroes._use)
            }
        }
        E.length = 0;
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
        if (!P.fvTip && !this.tut) {                 // ván hướng dẫn tự nhắc chạm bay (SDTut)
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
        this.airT = 0;
        this.acc = 0;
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
        if (R.dead === 'fall' || R.sunk || (R.dead && R.y < 0)) ty = this.camY;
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
        var by = -this.camY * 0.25 + this._drawHeaven(dt);
        for (var i = 0; i < 4; i++) this.bg[i].setPosition(-off + i * this.bgW, by);   // lật gương tại chỗ (setFlippedX không dời hình)
        this._drawMid();
        var vl = this.camX - 80, vr = this.camX + W + 80;
        this._scanFloors();
        this._drawRuns(vr);
        this._drawObs(vl, vr);
        this._drawItems(vl, vr);
        this._recycle(vl);
        this._drawHero(dt);
        this._drawOrbs(dt);
        this._drawPet(dt);
        this._drawHud(dt);
    },

    _drawMid: function () {
        var mx = this.camX * 0.5, base = this.GY + 128 - this.camY * 0.5;
        this.mid.setPosition(-mx, base);
        var vr = mx + this.W + 300, vl = mx - 400, KEYS = SDPlay.MID;
        while (KEYS.length && this.midNext < vr) {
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
    /** Sau FEVER (lưới kẹo kín màn): bể sprite phình vài trăm cái ẩn -> gỡ bớt, mỗi bể giữ tối đa max cái rảnh. */
    _trimPools: function (max) {
        for (var key in this.pools) {
            if (!this.pools.hasOwnProperty(key)) continue;
            var f = this.pools[key].free;
            while (f.length > max) f.pop().removeFromParent(true);
        }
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

    /** FEVER thay thế giới sau xc (ngoài màn) bằng nền phẳng: bỏ dải chưa vẽ sau xc, dải vắt qua xc cắt tại xc (đất phẳng y 0 nối
     *  liền vào nền mới, khối / bục thì đóng mép). */
    _cutRuns: function (xc) {
        var rs = this.runs;
        for (var i = rs.length - 1; i >= 0; i--) {
            var r = rs[i];
            if (r.x0 >= xc - 0.5) { rs.splice(i, 1); continue; }
            if (r.x1 > xc) { r.x1 = xc; r.final = !(r.k === 'g' && r.y === 0); r.ended = false; }
        }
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
            sp.setPosition(xb, y + G.sink);
            sp.setLocalZOrder(this.zc - depth * 100000);
            this.tiles.push({ sp: sp, xr: xb + wb + 40 });
            if (r.k === 'g' || y - body <= -this.GY) break;
            y = y - body + 4;
            depth++;
        }
    },

    /** Sông sô-cô-la trong hố [x0, x1]: tấm nối đuôi lật gương xen kẽ, nằm SAU đường băng (mép tràn vào dưới thân đường). Sâu ĐÚNG tới
     *  đáy thân đường băng (anh 07/12 "chỗ vực có socola nâu lộ thừa bên dưới"): trước đó tấm sâu 172 đv, thò 58 đv dưới đáy đường xuống
     *  dải nền trống bên dưới. Đáy nội dung art river_t = h - RIVER_BOT px (đo alpha: 6,5 hàng trong suốt cuối). */
    _river: function (x0, x1) {
        var G = SDKit.GROUND, g = SDKit.piece(G.river), gt = SDKit.piece(G.tile);
        var depth = (gt.bot - gt.surf) * G.k + G.riverY;            // mặt sông (riverY) -> đáy thân đường băng
        var k = depth / Math.max(1, g.h - SDPlay.RIVER_BOT - g.surf), w = g.w * k, x = x0 - 30, n = 0;
        while (x < x1 + 30 && n < 12) {
            var sp = this._get(this._pool(this.riverL, 'rv', G.river));
            sp.setAnchorPoint(0, 1 - g.surf / g.h);
            sp.setScale(k);
            sp.setFlippedX(n % 2 === 1);
            sp.setPosition(x, G.riverY + G.sink);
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
            sp.setPosition(x, r.y + G.pfSink);
            sp.setLocalZOrder(this.zc);
            var w = (i === 0 ? wl : i === parts.length - 1 ? wr : wm) * sx;
            x += w - 0.4;
            this.tiles.push({ sp: sp, xr: x + 40 });
        }
    },

    // ---- chướng ngại: bộ dụng cụ làm bánh (trang obs). Mỗi loại va chạm 2-3 hình (SDKit.OBS), chọn tất định theo hạt giống ván +
    //      toạ độ; cụm treo liền nhau cùng một hình. Đứng: TÂM DẢI ĐẾ (GOB feet) đặt đúng đường chân -> đế phủ bề sâu mặt sàn. Treo:
    //      mũi dưới = mép dưới hộp va chạm (y0 - 2), khúc cán kéo dọc từ mép cắt trên lên quá đỉnh màn. Hộp va chạm theo LOẠI không đổi.
    _obVar: function (ob) {
        if (ob.sdVar !== undefined) return ob.sdVar;
        var L = SDKit.OBS[ob.k] || [], n = L.length || 1, last = this.obLastH;
        if (ob.k === 'H' && last && ob.x0 - last.x1 < 60) ob.sdVar = last.v;
        else {
            var h = (Math.floor(ob.x0 / 4) + (this.seed % 9973) * 7919) % 2147483647;
            h = (h * 16807) % 2147483647;
            h = (h * 16807) % 2147483647;
            ob.sdVar = h % n;
        }
        if (ob.k === 'H') this.obLastH = { x1: ob.x1, v: ob.sdVar };
        return ob.sdVar;
    },

    _drawObs: function (vl, vr) {
        var O = this.run.obs;
        for (var i = 0; i < O.length; i++) {
            var ob = O[i], v = ob.sdV;
            if (ob.x0 > vr) break;
            if (!v) {
                if (ob.gone || ob.x1 < vl) continue;
                var cx = (ob.x0 + ob.x1) * 0.5, key = SDKit.OBS[ob.k][this._obVar(ob)];
                v = ob.sdV = { sps: [], fly: false, key: key };
                var d = SDKit.A[key], g = SDKit.piece(d.f), k = d.k;
                var sp = this._get(this._pool(this.obL, 'o', d.f));
                sp.setScale(k);
                if (ob.k === 'H') {
                    sp.setAnchorPoint(g.hx / g.w, 1 - g.tip / g.h);
                    sp.setPosition(cx, ob.y0 - 2);
                    sp.setLocalZOrder(2);
                    v.sps.push(sp);
                    // khúc cán = 3 hàng trên cùng của mảnh (cùng bề ngang / tâm cán): kéo dọc từ mép cắt lên quá đỉnh màn
                    var ds = SDKit.A[key + 's'], gs = SDKit.piece(ds.f);
                    var top = ob.y0 - 2 + g.tip * k - 0.5, need = this.HH + 260 - top;
                    var rp = this._get(this._pool(this.obL, 'o', ds.f));
                    rp.setAnchorPoint(g.hx / gs.w, 0);
                    rp.setScale(k, need / (gs.h * k));
                    rp.setPosition(cx, top);
                    rp.setLocalZOrder(1);
                    v.sps.push(rp);
                } else {
                    sp.setAnchorPoint(g.feet[0] / g.w, 1 - g.feet[1] / g.h);
                    sp.setPosition(cx, ob.y0);
                    sp.setLocalZOrder(0);
                    v.sps.push(sp);
                }
            } else if (ob.gone && !v.fly) {
                this._obGone(ob, false);
            }
        }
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
        if (it.k === 'c') return 'it.c' + (it.cl !== undefined ? it.cl : Math.floor(it.x / 40) % 5);   // cl: màu theo nhóm đường kẹo
        if (it.k === 'L') return 'it.L' + it.n;
        if (it.k === 'p' && it.art) return 'it.ps';   // gấu vàng trong hình / chữ: cùng cỡ kẹo hình (lưới dày, không đè hàng xóm)
        if (it.k === 'S') return SDKit.A['it.S'] ? 'it.S' : 'fx.star';   // mưa kẹo LORD BRIMSTONE: cầu kẹo cứng xoáy lửa 'it.S' (H4 07/12); thiếu art -> sao tô vàng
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
                sp.setLocalZOrder(it.art ? 3 + (it.ar | 0) : 2);     // hình / chữ: hàng trên đè hàng dưới (cố định, không theo bể)
                v = it.sdV = { sp: sp, glow: null, ph: (it.x * 0.013) % 6.28, t0: it.drop ? t : -1 };
                if (it.k === 'S' && key === 'fx.star') { sp.setScale(SDArt.scaleOf(key) * SDPlay.STAR_TMP); sp.setColor(cc.color(255, 214, 80)); }
                else sp.setColor(cc.color(255, 255, 255));
                if (it.k === 'M' || it.k === 'G' || it.k === 'D' || it.k === 'h' || it.k === 'L') {
                    var g = this._get(this._pool(this.itemL, 'i', SDKit.A['fx.glow'].f));
                    g.setScale(SDArt.scaleOf('fx.glow') * (it.k === 'h' || it.k === 'L' ? 0.7 : 1));
                    g.setLocalZOrder(1);
                    g.setOpacity(200);
                    v.glow = g;
                }
            }
            var bob = v.glow ? Math.sin(t * 4 + v.ph) * 4 : 0;
            if (v.t0 >= 0) bob += Math.max(0, 1 - (t - v.t0) / SDPlay.DROP_T) * SDPlay.DROP_H;   // sao / vật phẩm sao ước: rơi từ trên xuống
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

    /** Bụi trượt: quầng mềm fx.glow màu kem, mờ dần + nở + trôi ngược về sau (SDPlay.SLIDE_MO). */
    _puff: function (x, y, k, dur) {
        var SL = SDPlay.SLIDE_MO, self = this, d = SDKit.A['fx.glow'];
        var sp = this._get(this._pool(this.fxL, 'f', d.f));
        sp.setAnchorPoint(0.5, 0.5);
        var s = SDArt.scaleOf('fx.glow') * k;
        sp.setScale(s * 0.5, s * 0.32);
        sp.setPosition(x, y);
        sp.setOpacity(SL.dustOp);
        sp.setColor(cc.color(SL.dustCol[0], SL.dustCol[1], SL.dustCol[2]));
        sp.runAction(cc.sequence(cc.spawn(cc.scaleTo(dur, s * 1.1, s * 0.62), cc.fadeOut(dur), cc.moveBy(dur, cc.p(SL.dustDx, SL.dustDy))),
                                 cc.callFunc(function () { self._put(sp); })));
    },

    _say: function (text, col) {
        var b = this.banner;
        b.stopAllActions();
        b.setText(text);
        if (col) b.setTextColor(col);
        b.setVisible(true);
        b.setOpacity(255);
        b.setScale(0.5);
        var V = this.tut && this.tut.view;
        this._sayPlace(V && V.bub.isVisible() ? V.bubBox : null);
        b.runAction(cc.sequence(cc.scaleTo(0.22, 1).easing(cc.easeBackOut()), cc.delayTime(0.7), cc.fadeOut(0.3), cc.hide()));
    },

    /**
     * Chữ nổi (MAGNET! / +ENERGY / COMBO / FEVER...) né bóng thoại hướng dẫn (bb = hộp bóng, đv màn; null = giữa màn 0,6 như cũ).
     * Thử lần lượt: chỗ cũ -> phải bóng -> dưới bóng (bên phải Gummy) -> trên bóng -> trái bóng; chỗ hợp lệ = trong màn (lề tai thỏ),
     * cách bóng / Gummy / khối HUD >= 8 đv, tính cả lúc nảy (easeBackOut ~1,05) + bóng chữ. SDTut gọi lại khi bóng đổi lúc chữ còn hiện.
     */
    _sayPlace: function (bb) {
        var b = this.banner, W = this.W, HH = this.HH, x = W * 0.5, y = HH * 0.6;
        if (bb) {
            var q = b.sdMain.getScaleY(), G = 8, K = 1.06;
            var hw = b.inkW() * 0.5 * K, hh = (b.sdMain.getContentSize().height * q * 0.5 + 34 * 0.08) * K;
            var R = this.run, gy = this.GY + R.y - this.camY;
            var avoid = [bb, { x0: this.PX - 34, x1: this.PX + 34, y0: gy, y1: gy + 111 }], B = this.hudBoxes;
            if (B) for (var k in B) if (B.hasOwnProperty(k)) avoid.push(B[k]);
            var xL = this.S + 8 + hw, xR = W - this.S - 8 - hw, yB = this.GY + 8 + hh, yT = HH - 8 - hh;
            var cx = Math.max(xL, Math.min(xR, x));
            var C = [[x, y], [bb.x1 + G + hw, y], [Math.max(cx, this.PX + 34 + G + hw), bb.y0 - G - hh], [cx, bb.y1 + G + hh], [bb.x0 - G - hw, y]];
            var ok = function (px, py) {
                if (px < xL - 0.01 || px > xR + 0.01 || py < yB - 0.01 || py > yT + 0.01) return false;
                var m = G - 0.05;                                         // ứng viên sát đúng G: sai số phẩy động không loại oan
                for (var i = 0; i < avoid.length; i++) {
                    var a = avoid[i];
                    if (a.x0 < px + hw + m && a.x1 > px - hw - m && a.y0 < py + hh + m && a.y1 > py - hh - m) return false;
                }
                return true;
            };
            var hit = -1;
            for (var i = 0; i < C.length && hit < 0; i++) if (ok(C[i][0], C[i][1])) hit = i;
            // không chỗ nào sạch hết (khổ rất hẹp): phải bóng, ép vào màn
            if (hit < 0) { x = Math.max(xL, Math.min(xR, C[1][0])); y = bb.y0 - G - hh > yB ? bb.y0 - G - hh : y; }
            else { x = C[hit][0]; y = C[hit][1]; }
            this.sayAt = hit;
        } else this.sayAt = 0;
        b.setPosition(x, y);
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
            if (R.dead === 'fall' || R.sunk || !R.ground) return H.fall;   // đang rơi xuống nền / chìm sông
            a.downT += dt;
            if (R.byHit && H.crash) {                                          // chết vì chướng ngại: bị đập lăn ra rồi nằm (gốc anim14 + 15)
                var ck = Math.floor(a.downT * H.crash.fps);
                return ck < H.crash.f.length ? H.crash.f[ck] : H.lie;
            }
            var df = H.down.f;
            return df[Math.min(df.length - 1, Math.floor(a.downT * H.down.fps))];
        }
        if (this.state === 'getup') {                                         // hồi sinh: dậy tại chỗ theo chuỗi khung gốc (anim19 / 20)
            var gs = this.getSeq, gi = Math.min(gs.f.length - 1, Math.floor(this.getT * gs.fps));
            a.getDy = gs.dy[gi];
            return gs.f[gi];
        }
        a.getDy = 0;
        if (R.fever > 0) {
            a.runPh += dt;
            if (R.vy > -40 || a.flyT > 0) return H.fly.f[Math.floor(a.runPh * H.fly.fps) % H.fly.f.length];
            a.tilt = H.dive.tilt || 0;           // hero mới: lao = khung bay nghiêng đầu xuống
            return H.dive.f[Math.floor(a.runPh * H.dive.fps) % H.dive.f.length];
        }
        if (a.revive > 0) return H.revive.f[Math.floor((0.7 - a.revive) * H.revive.fps) % 2];
        if (R.bubble > 0) { a.runPh += dt; return H.fly.f[Math.floor(a.runPh * H.fly.fps) % H.fly.f.length]; }   // BUBBLE ASTRO
        if (R.gliding) {                                                      // POPPY lướt: khung thổi bóng (kỹ năng 1) rồi treo dưới bóng
            a.glT += dt;
            if (!this.umb) return H.skill.f[1];
            if (a.glT < SDPlay.UMB.pop) return H.skill.f[0];
            // chân đung đưa theo nhịp ô: 2 dáng treo (cùng thân trên, chỉ khác chân) đổi ở 2 đầu nhịp lắc
            return this.umbG2 && Math.cos((a.glT - SDPlay.UMB.pop) * SDPlay.UMB.w) < 0 ? this.umbG2 : H.skill.f[1];
        }
        a.glT = 0;
        if (a.giantPose > 0) return H.giant;
        if (a.hit > 0) return H.hit.f[Math.min(H.hit.f.length - 1, Math.floor((0.36 - a.hit) * H.hit.fps))];
        // kỹ năng kích (không đè dáng trượt: hộp va chạm thấp): khung 1 rồi khung 2 (đỉnh hiệu ứng)
        if (a.skill > 0 && !R.slide) return H.skill.f[a.skill > SDPlay.SKILL_T - 0.2 ? 0 : 1];
        if (R.dash > 0 && R.ground) { a.runPh += dt * H.dash.fps; return H.dash.f[Math.floor(a.runPh) % H.dash.f.length]; }
        if (R.slide) {
            a.slideT += dt;
            a.wasSlide = true;
            if (a.slideT < 0.07) return H.slideIn;
            return H.slide.f[Math.floor(a.slideT * H.slide.fps) % 2];
        }
        if (a.wasSlide && R.ground) { a.wasSlide = false; a.getup = 0.08; }
        if (a.getup > 0) { a.getup -= dt; return H.getup; }
        if (!R.ground) {
            if (a.spin > 0) { var sn = H.spin.f.length; return H.spin.f[Math.min(sn - 1, Math.floor((sn / H.spin.fps - a.spin) * H.spin.fps))]; }
            if (a.takeoff > 0) return H.takeoff;
            if (H.air) return H.air.f[Math.floor(this.timeT * H.air.fps) % H.air.f.length];   // gốc: cả cú nhảy 1 dáng ngồi, 2 khung 24 / s
            if (R.vy > 260) return H.rise;
            if (R.vy > -260) return H.apex;
            return H.fall;
        }
        if (a.land > 0) return H.land;
        a.runPh += dt * H.run.fps * Math.max(1, R.speed / C.V0);
        return H.run.f[Math.floor(a.runPh) % H.run.f.length];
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
        if (a.getDy) yOff += a.getDy * H.k * this.heroE * this.hk;          // hồi sinh: bật lên (px khung, theo gốc)
        // TRƯỢT (anh 09/12: "dáng slide giờ là 1 hình, nhìn khá cứng, cho cử động nhẹ"): khung trượt vẽ lại là MỘT dáng -> nảy nhẹ trên
        // sàn theo nhịp (nén / giãn quanh chân + nhấp nhô + lắc rất nhẹ) và bụi kem tung sau lưng; không đổi hộp va chạm
        var bk = H.k * this.heroE * this.hk, SL = SDPlay.SLIDE_MO;
        if (R.slide && R.ground && a.slideT >= 0.07 && !R.dead) {
            // 09/12 lần 2 (anh: "nhìn khá giả, sửa nhẹ nhàng và thật hơn"): bỏ lắc, chỉ rung rất nhẹ như thân miết trên sàn (2 sin lệch
            // nhịp -> không đều máy móc) + làn bụi kem mờ trôi ngược về sau (fx.glow), không còn tia lấp lánh
            var ph = (a.slideT - 0.07) * Math.PI * 2, w = Math.sin(ph * SL.f) * 0.65 + Math.sin(ph * SL.f * 1.73 + 1.1) * 0.35;
            yOff += SL.dy * (0.5 + 0.5 * w) * this.hk;
            this.hero.setScale(bk * (1 + SL.sq * w), bk * (1 - SL.sq * w));
            this.slDust = (this.slDust || 0) - dt;
            if (this.slDust <= 0) {
                this.slDust = SL.dust[0] * (0.7 + Math.random() * 0.6);
                this._puff(R.x - SL.dust[1] * this.hk + Math.random() * 8, R.y + 4 + Math.random() * 5, SL.dust[2] * (0.8 + Math.random() * 0.5), SL.dust[3]);
            }
        } else this.hero.setScale(bk);
        this.hero.setPosition(R.x, Math.max(R.y, -400) + yOff);
        var blink = R.inv > 0 && R.giant <= 0 && R.dash <= 0 && !R.dead && R.fever <= 0 && this.state !== 'getup' && Math.floor(this.timeT * 12) % 2 === 1;
        var op = blink ? 90 : 255;
        if ((R.dead === 'fall' || R.dead && !R.ground) && R.y < -14) op = Math.max(0, Math.round(255 * (1 + (R.y + 14) / 70)));   // chìm vào sông sô-cô-la
        this.hero.setOpacity(op);
        if (this.umb) this._drawUmb(dt, op, yOff);
        if (this.prism) this._drawPrism(dt, op);
        this._drawShield(dt, op);
        // hào quang nam châm / lướt; tia sáng FEVER sau lưng
        var gOn = R.magnet > 0 || R.dash > 0 || R.fever > 0 || R.bubble > 0 || R.gold > 0 || R.frost > 0;
        this.glow.setVisible(gOn);
        if (gOn) {
            // dàn 15 hero: bong bóng / Gold Rush / Frost Time = quầng có sẵn tô màu (TẠM, chờ art bong bóng / băng riêng)
            var gc = R.bubble > 0 ? SDPlay.FX_COL.bubble : R.gold > 0 ? SDPlay.FX_COL.gold : R.frost > 0 ? SDPlay.FX_COL.frost : null;
            if (gc !== this.glowC) { this.glowC = gc; this.glow.setColor(gc ? cc.color(gc[0], gc[1], gc[2]) : cc.color(255, 255, 255)); }
            this.glow.setPosition(R.x, R.y + 50 * this.hk);
            this.glow.setScale(SDArt.scaleOf('fx.glow') * ((R.bubble > 0 ? 1.9 : 1.5) + Math.sin(this.timeT * 8) * 0.08));
            this.glow.setRotation((this.timeT * 60) % 360);
        }
        if (this.rays.isVisible()) {
            this.rays.setPosition(R.x, R.y + 50);
            this.rays.setRotation((this.timeT * 30) % 360);
            this.rays.setOpacity(170);
        }
    },

    /** Bubble Float (POPPY, 08/12 thay DRIZZLE; luật anh: "vật hiệu ứng là sprite riêng có chuyển động, không đứng chết"): khung treo
     *  (kỹ năng 2 / glide2) có sợi gum từ môi qua 2 nắm tay, KHÔNG có bóng; bóng '<id>_umb' vẽ SAU người, neo ở móc dưới bóng = đầu sợi gum
     *  (SDPlay.UMB.grip, đo trên trang đã đóng). Bóng lắc ±amp° quanh đầu sợi, người treo lắc ±ampB° quanh cùng điểm (trễ pha lag) như
     *  con lắc; bóng phập phồng (breath); thổi = nở back-out 'open' giây sau khung thổi; hết lướt = NỔ: khung pop1 rồi pop2 (vụn gum văng,
     *  nở to dần + mờ) trong 'close' giây. Hero không có khung nổ thì khép nhỏ dần như cũ. */
    _drawUmb: function (dt, op, yOff) {
        var R = this.run, a = this.ha, U = SDPlay.UMB, H = this.skin, on = R.gliding && a.glT >= U.pop && !R.dead;
        if (!on) {
            if (this.umbOut > 0) this.umbOut = Math.max(0, this.umbOut - dt);
            if (this.umbOut <= 0) { if (this.umb.isVisible()) this.umb.setVisible(false); this._umbFrame(this.umbF); return; }
        } else { this.umbOut = U.close; this._umbFrame(this.umbF); }
        var t = on ? a.glT - U.pop : 0, k = H.k * this.hk, d2r = Math.PI / 180;
        var th = on ? U.amp * Math.sin(t * U.w) : this.umbTh || 0, thB = U.ampB * Math.sin(t * U.w - U.lag);
        if (on) this.umbTh = th;                                   // nổ giữ góc lắc cuối
        var gx = U.grip[0] * k, gy = U.grip[1] * k;
        var Gx = R.x + gx, Gy = Math.max(R.y, -400) + yOff + gy;
        if (on) {
            // người treo xoay quanh nắm tay (cocos: góc dương = kim đồng hồ)
            var c = Math.cos(thB * d2r), s = Math.sin(thB * d2r);
            this.hero.setRotation(thB); this.heroTilt = thB;
            this.hero.setPosition(Gx - (gx * c + gy * s), Gy - (-gx * s + gy * c));
        }
        var pop = on ? Math.min(1, t / U.open) : this.umbOut / U.close;
        var e = on ? 1 + 1.7 * Math.pow(pop - 1, 3) + 0.7 * Math.pow(pop - 1, 2) : pop;   // back-out khi thổi phồng
        var bop = op;
        if (!on && this.umbPop) {                                  // NỔ: pop1 (vỏ rách) rồi pop2 (vụn văng), nở to dần, pop2 mờ dần
            var q = 1 - this.umbOut / U.close;
            this._umbFrame(q < U.popSplit ? this.umbPop[0] : this.umbPop[1]);
            e = 1 + U.popGrow * q;
            if (q >= U.popSplit) bop = Math.round(op * Math.max(0, 1 - (q - U.popSplit) / (1 - U.popSplit)));
        }
        var sc = k * this.umbE * U.k * Math.max(0.05, e), br = on ? Math.sin(t * U.w * 2) * U.breath : 0;
        this.umb.setVisible(true);
        this.umb.setPosition(Gx, Gy);
        this.umb.setRotation(th);
        this.umb.setScale(sc * (1 + br), sc * (1 - br));
        this.umb.setOpacity(bop);
    },

    /** đổi khung sprite bóng (bóng / nổ 1 / nổ 2) khi khác khung đang hiện */
    _umbFrame: function (f) {
        if (this.umbCur === f) return;
        var e = SDSkins.setFrame(this.umb, f);
        if (e) { this.umbCur = f; this.umbE = e; }
    },

    /** METEOR STORM (LORD BRIMSTONE, H5 08/12, anh: "tạo nhiều quả cầu để mấy quả cầu đứng im trông rất giả"): khung kĩ năng chỉ còn
     *  tay mở gọi phép (Codex gỡ cầu); cầu kẹo cứng xoáy lửa 'it.S' là sprite riêng: lần lượt bật ra từ lòng bàn tay, bay vào vòng
     *  quỹ đạo elip quanh thân (nửa trước đè người, nửa sau sau người, xa thì nhỏ + tối), nhấp nhô lệch pha, tự xoay, quầng cộng sáng
     *  phập phồng + loé lấp lánh, rồi lần lượt phóng vút lên trời phía trước (mưa kẹo SDCore rơi xuống). Số trong SDPlay.ORB. */
    _orbsGo: function () {
        this._orbsClear();
        if (!SDKit.A['it.S']) return;
        var O = SDPlay.ORB, i;
        this.orbT = 0;
        this.orbSl = !!this.run.slide;                 // đang trượt: không hiện khung kĩ năng -> cầu bật ra từ trước ngực
        for (i = 0; i < O.n; i++) {
            this.orbs.push({ sp: null, gl: null, ph: i * 6.2832 / O.n, st: O.spawn[0] + i * O.spawn[1], lt: O.launch + i * O.gap,
                             spin: (i % 2 ? -1 : 1) * (O.spin[0] + (O.spin[1] - O.spin[0]) * i / Math.max(1, O.n - 1)),
                             tw: O.tw * (0.3 + i / O.n), l0: null, done: false, z: -1, c: -1 });
        }
    },

    _orbsClear: function () {
        for (var i = 0; i < this.orbs.length; i++) { this._put(this.orbs[i].sp); this._put(this.orbs[i].gl); }
        this.orbs = []; this.orbT = -1;
    },

    _drawOrbs: function (dt) {
        if (this.orbT < 0) return;
        var R = this.run;
        if (R.dead || R.fever > 0) { this._orbsClear(); return; }
        this.orbT += dt;
        var O = SDPlay.ORB, t = this.orbT, hk = this.hk, bx = R.x, by = Math.max(R.y, -400);
        var hand = this.orbSl ? O.handSl : O.hand, kS = SDArt.scaleOf('it.S'), kG = SDArt.scaleOf('fx.glow'), left = 0;
        for (var i = 0; i < this.orbs.length; i++) {
            var o = this.orbs[i];
            if (o.done) continue;
            left++;
            if (t < o.st) continue;
            if (!o.sp) {
                o.sp = this._get(this._pool(this.heroL, 'orb', SDKit.A['it.S'].f));
                o.sp.setAnchorPoint(0.5, 0.5);
                o.gl = this._get(this._pool(this.heroL, 'orbg', SDKit.A['fx.glow'].f));
                if (!o.gl.sdAdd) { o.gl.setBlendFunc(cc.SRC_ALPHA, cc.ONE); o.gl.sdAdd = 1; }
                o.gl.setColor(cc.color(O.glowC[0], O.glowC[1], O.glowC[2]));
                this._orbSpark(bx + hand[0] * hk, by + hand[1] * hk, O.sparkK[1]);
            }
            var u = t - o.st, th = o.ph + O.w * t, cs = Math.cos(th), sn = Math.sin(th);
            var ox = O.c[0] + O.rx * cs, oy = O.c[1] + O.ry * sn + Math.sin(t * O.bob[1] + o.ph * 1.7) * O.bob[0];
            var dep = -sn, s = 1, al = 255;
            if (u < O.fly) {                                                // bật ra từ tay: trượt dần vào quỹ đạo, phóng từ nhỏ
                var e = u / O.fly, eo = 1 - (1 - e) * (1 - e) * (1 - e), eb = 1 + 2.7 * Math.pow(e - 1, 3) + 1.7 * Math.pow(e - 1, 2);
                ox = hand[0] + (ox - hand[0]) * eo; oy = hand[1] + (oy - hand[1]) * eo;
                s = 0.25 + 0.75 * eb; dep = 1 + (dep - 1) * eo;
            }
            var lu = t - o.lt;
            if (lu > 0) {                                                   // phóng: vút lên trời phía trước, nhanh dần, nhỏ + mờ
                if (!o.l0) { o.l0 = [ox, oy, s, dep]; this._orbSpark(bx + ox * hk, by + oy * hk, O.sparkK[1]); }
                ox = o.l0[0] + O.v[0] * lu + 0.5 * O.a[0] * lu * lu;
                oy = o.l0[1] + O.v[1] * lu + 0.5 * O.a[1] * lu * lu;
                s = o.l0[2] * (1 - 0.35 * Math.min(1, lu / O.life)); dep = Math.max(o.l0[3], 0.2);
                al = Math.round(255 * Math.max(0, Math.min(1, (O.life - lu) / (O.life * 0.35))));
                if (lu >= O.life) { this._put(o.sp); this._put(o.gl); o.sp = o.gl = null; o.done = true; continue; }
            }
            var x = bx + ox * hk, y = by + oy * hk, k = s * (1 + O.depth * dep) * hk;
            var z = dep >= 0 ? 5 : 1;
            if (z !== o.z) { o.z = z; o.sp.setLocalZOrder(z); o.gl.setLocalZOrder(z - 1); }
            var c = Math.round(255 - O.dark * Math.max(0, -dep));
            if (c !== o.c) { o.c = c; o.sp.setColor(cc.color(c, c, c)); }
            o.sp.setPosition(x, y);
            o.sp.setScale(kS * O.k * k);
            o.sp.setRotation((t * o.spin) % 360);
            o.sp.setOpacity(al);
            o.gl.setPosition(x, y);
            o.gl.setScale(kG * O.k * k * (O.glow[0] + O.glow[1] * Math.sin(t * O.glow[3] + o.ph * 2.3)));
            o.gl.setOpacity(Math.round(O.glow[2] * (0.75 + 0.25 * Math.max(0, dep)) * al / 255));
            if ((o.tw -= dt) <= 0) {                                        // loé lấp lánh trên mặt cầu (nửa trước)
                o.tw = O.tw * (0.7 + Math.random() * 0.6);
                if (dep > -0.2 && al > 128) this._orbSpark(x - O.sparkDx * k, y + O.sparkDx * k, O.sparkK[0] * k);
            }
        }
        if (!left) this._orbsClear();
    },

    /** Loé lấp lánh cầu kẹo: fx.twinkle cộng sáng (bể riêng 'oz'), bật to nhanh rồi xoay thu nhỏ + mờ. */
    _orbSpark: function (x, y, k) {
        var d = SDKit.A['fx.twinkle'], self = this, O = SDPlay.ORB;
        if (!d) return;
        var sp = this._get(this._pool(this.fxL, 'oz', d.f));
        if (!sp.sdAdd) { sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE); sp.sdAdd = 1; }
        sp.setAnchorPoint(0.5, 0.5);
        var s = SDArt.scaleOf('fx.twinkle') * k, a = O.sparkT * 0.3, b = O.sparkT - a;
        sp.setScale(s * 0.1);
        sp.setPosition(x, y);
        sp.setOpacity(255);
        sp.setRotation(Math.random() * 45);
        sp.setColor(cc.color(O.sparkC[0], O.sparkC[1], O.sparkC[2]));
        sp.runAction(cc.sequence(cc.scaleTo(a, s).easing(cc.easeBackOut()),
            cc.spawn(cc.scaleTo(b, s * 0.1), cc.rotateBy(b, 90), cc.fadeOut(b)), cc.callFunc(function () { self._put(sp); })));
    },

    /** Lớp óng ánh của hero pha lê: cùng khung / vị trí / cỡ / góc với hero; màu xoay cầu vồng, độ sáng nhấp nháy; rải hạt lấp lánh
     *  quanh thân theo nhịp (đứng yên / chết thì thôi). */
    /** Khiên bọc quanh hero (anh 08/12: vòng vàng trông như lớp phía trên, không giống được bọc): vòm sau (shB, sau hero) + vòm trước
     *  (shF: chỉ vành / dải quấn / điểm loé đậm, lõi mờ) + bản sao hero cộng sáng vàng nhẹ; cao vòm = SHIELD.h x cao thân, đang trượt
     *  dẹt theo SHIELD.sl; bật phồng (SHIELD.pop) khi có khiên, thở nhẹ, chặn va -> vỡ: phồng SHIELD.brk[0] + mờ trong SHIELD.brk[1] s. */
    _drawShield: function (dt, op) {
        var S = SDPlay.SHIELD, R = this.run, on = R.shield > 0 && !R.dead, brk = this.shBrk >= 0;
        if (brk) { this.shBrk += dt; if (this.shBrk >= S.brk[1]) { this.shBrk = -1; brk = false; this.shA = 0; } }
        if (!on && !brk) { this.shA = 0; this.shB.setVisible(false); this.shF.setVisible(false); this.shG.setVisible(false); return; }
        if (on) this.shA = Math.min(1, this.shA + dt / S.pop);
        var a = this.shA, k = brk ? 1 + (S.brk[0] - 1) * (this.shBrk / S.brk[1]) : (a < 1 ? 1 + 2.7 * Math.pow(a - 1, 3) + 1.7 * Math.pow(a - 1, 2) : 1);
        var fade = brk ? 1 - this.shBrk / S.brk[1] : Math.min(1, a * 2);
        var br = 1 + S.breathe[0] * Math.sin(this.timeT * S.breathe[1]);
        var hH = this.skin.h * (this.skin.gk || 1) * this.hk, sl = R.slide ? S.sl : [1, 1];
        var dh = S.h * hH * k * br, kk = SDArt.scaleOf('fx.shB') / SDKit.A['fx.shB'].h;
        var x = R.x + S.dx * hH, y = Math.max(R.y, -400) + S.cy * dh * sl[1];
        var i, sps = [this.shB, this.shF];
        for (i = 0; i < 2; i++) {
            sps[i].setVisible(true); sps[i].setPosition(x, y);
            sps[i].setScale(kk * dh * sl[0], kk * dh * sl[1]);
            sps[i].setOpacity(Math.round((i ? S.opF : S.opB) * fade * op / 255));
        }
        var h = this.hero, g = this.shG;
        if (this.ha.cur !== this.shGF) { SDSkins.setFrame(g, this.ha.cur); this.shGF = this.ha.cur; }
        g.setVisible(true); g.setPosition(h.getPositionX(), h.getPositionY()); g.setScale(h.getScaleX()); g.setRotation(h.getRotation());
        g.setColor(cc.color(S.glow[0], S.glow[1], S.glow[2]));
        g.setOpacity(Math.round((S.glow[3] + S.glow[4] * Math.sin(this.timeT * S.breathe[1])) * fade * op / 255));
    },

    _drawPrism: function (dt, op) {
        var P = SDPlay.PRISM, sp = this.prism, h = this.hero, R = this.run;
        if (this.ha.cur !== this.prismF) { SDSkins.setFrame(sp, this.ha.cur); this.prismF = this.ha.cur; }
        sp.setPosition(h.getPositionX(), h.getPositionY());
        sp.setScale(h.getScaleX());
        sp.setRotation(h.getRotation());
        var t = this.timeT, hu = (t * P.hue) % 1, c = SDPlay.hsv(hu, P.sat, 1);
        sp.setColor(cc.color(c[0], c[1], c[2]));
        var lv = P.op[0] + (P.op[1] - P.op[0]) * (0.5 + 0.5 * Math.sin(t * P.pulse));
        sp.setOpacity(Math.round(lv * op / 255));
        if (R.dead || op < 128) return;
        this.prismT -= dt;
        if (this.prismT > 0) return;
        this.prismT = P.every * (0.6 + Math.random() * 0.8);
        var bw = P.box[0] * this.hk, bh = P.box[1] * this.hk, k = P.k[0] + Math.random() * (P.k[1] - P.k[0]);
        var col = P.cols[Math.floor(Math.random() * P.cols.length)];
        this._prismSpark('fx.twinkle', h.getPositionX() + (Math.random() - 0.55) * bw, R.y + P.box[2] * this.hk + Math.random() * bh, k, P.life, col);
    },

    /** Hạt lấp lánh của hero pha lê (thử máy 02/12: fx.twinkle thường nhỏ, thưa, nhạt -> không ra "quý"): cộng sáng (blend ONE,
     *  bể riêng 'pz' để không lẫn blend với fx khác), bật to nhanh (P.pop phần đời) rồi xoay thu nhỏ + mờ dần như đá quý loé. */
    _prismSpark: function (key, x, y, k, dur, col) {
        var d = SDKit.A[key], self = this, P = SDPlay.PRISM;
        var sp = this._get(this._pool(this.fxL, 'pz', d.f));
        if (!sp.sdAdd) { sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE); sp.sdAdd = 1; }
        sp.setAnchorPoint(0.5, 0.5);
        var s = SDArt.scaleOf(key) * k, a = dur * P.pop, b = dur - a;
        sp.setScale(s * 0.1);
        sp.setPosition(x, y);
        sp.setOpacity(255);
        sp.setRotation(Math.random() * 45);
        sp.setColor(cc.color(col[0], col[1], col[2]));
        sp.runAction(cc.sequence(cc.scaleTo(a, s).easing(cc.easeBackOut()),
            cc.spawn(cc.scaleTo(b, s * 0.1), cc.rotateBy(b, 90), cc.fadeOut(b)), cc.callFunc(function () { self._put(sp); })));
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
        this._drawHb();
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

    /** Thanh bình máu: ruột + đầu Gummy theo quãng đã đi trong chặng (SDGen.heartBar, ghi vào this.hbV — không tạo object mỗi khung),
     *  số mét còn lại (0 = chưa có bình phía trước: ẩn số). */
    _drawHb: function () {
        var G = this.run.gen, v = this.hbV;
        if (!G || !G.heartBar) return;
        G.heartBar(this.run.x, v);
        var f = Math.round(v.f * 400) / 400;
        if (f !== this.hbF) {
            this.hbF = f;
            // đầu Gummy: mép trái lòng thanh -> sát vòng bình; ruột tới tâm đầu (f = 1: đầy, đuôi rãnh nằm dưới bình)
            var x = this.hbX0 + (this.hbX1 - this.hbX0) * f;
            this.hb.setPct(f >= 1 ? 100 : (x - this.hbX0) / this.hb.hw * 100);
            this.hbMark.setPosition(x, this.hb.hy);
        }
        var m = v.m > 999 ? 999 : v.m;
        this.hbNum.set(m);
        var w = m > 0 ? this.hbNum.width() : -2;
        if (w !== this.hbW) {
            this.hbW = w;
            var on = m > 0;
            this.hbNum.n.setVisible(on);
            this.hbM.setVisible(on);
            if (on) this.hbM.setPosition(this.hbNum.n.getPositionX() + w + SDPlay.TXT.hb * 0.04, this.hbNum.n.getPositionY());
        }
    },

    // ================================================================== popup
    /** Popup mở: ẩn CẢ 3 khối HUD (giữa: popup kết quả có điểm riêng; trái / phải: dưới lớp tối, ẩn đi thì popup phóng to được ở
     *  mọi tỉ lệ màn — chỉ còn tránh banner); đóng hết thì hiện lại. */
    onPop: function (open) {
        if (this.gC) this.gC.setVisible(!open);
        if (this.gL) this.gL.setVisible(!open);
        if (this.gR) this.gR.setVisible(!open);
    },

    /** Hộp (toạ độ màn) các khối HUD còn hiện + banner: popup đặt đỉnh dưới đáy chúng (SDUi.Pop). */
    popAvoid: function () {
        var B = this.hudBoxes, out = [];
        if (B) {
            if (this.gL.isVisible()) out.push({ x0: Math.min(B.energy.x0, B.potion.x0), x1: Math.max(B.energy.x1, B.potion.x1, B.fever.x1), y0: Math.min(B.energy.y0, B.potion.y0, B.fever.y0), y1: B.energy.y1 });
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
        var p = new SDUi.Pop(this, 214, { title: SDText.T.paused, h: 310, titleSize: 28, grow: SDPlay.POP_GROW, onBack: function () { resume(); } });
        p.kbtn('green', 0, p.my(184), { w: 176, h: 50, text: SDText.T.resume, size: 23, icon: 'ic.play', iconH: 30, ix: -56, tx: 18 }, resume);
        // hướng dẫn: RESTART = chạy lại ván hướng dẫn (không trừ mạng); HOME = bỏ qua hướng dẫn (đánh dấu xong) -> sảnh
        p.kbtn('yellow', 0, p.my(295), { w: 176, h: 50, text: SDText.T.restart, size: 23, icon: 'k4.ic.restart', iconH: 31.6, ix: -49.2, tx: 23 }, function () {
            p.close();
            if (self.tut) { ctl.startTut(); return; }
            self._finish(false); ctl.tryStart(self);
        });
        p.kbtn('orange', 0, p.my(406), { w: 176, h: 50, text: SDText.T.home, size: 23, icon: 'ic.home', iconH: 30, ix: -56, tx: 19 }, function () {
            p.close();
            if (self.tut) { SDTut.complete(SDSave.get(), 0); SDDiag.send('sd_tut', 'skip'); ctl.toLobby(); return; }
            self._finish(false); ctl.toLobby();
        });
        p.open();
    },

    /** Hồi sinh sau quảng cáo: chết vì máu (gục / bị đập) thì dậy tại chỗ theo chuỗi khung gốc rồi mới chạy. Trả false nếu không đặt được. */
    _reviveNow: function () {
        var R = this.run, H = this.skin, how = R.dead === 'hp' ? (R.byHit ? 'crash' : 'down') : '';
        if (!R.revive()) return false;
        this.state = 'run';
        this.acc = 0;
        if (how && H.revSeq) {
            this._events();
            this.ha.revive = 0;
            this.state = 'getup'; this.getT = 0; this.getSeq = H.revSeq[how];
        }
        SDSound.music(true, 'run');
        return true;
    },

    _revivePop: function () {
        var self = this, R = this.run;
        this.state = 'revive';
        var no = function () { if (done) return; done = true; p.close(); self._result(); };
        var p = new SDUi.Pop(this, 222, { title: SDText.T.revive, h: 309, titleSize: 24.4, grow: SDPlay.POP_GROW, onBack: function () { no(); } });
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
                if (!ok || !self._reviveNow()) self._result();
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
        if (this.tut) return {};                    // ván hướng dẫn: không kỷ lục / XP / nhiệm vụ / điểm tuần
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

    /**
     * Popup GAME OVER (07/12 G2 mục 1 — anh: "popup game over bé và xấu, vẽ lại cho đẹp hơn, nên có xem thêm quảng cáo (vd nhân đôi xu
     * nhận được)"): theo mockup Codex runner-work/rl-g/mock/mock_gameover.png (px mockup -> SDPlay.GO, đo điểm ảnh
     * runner-work/rl-g/g2/meas_over*.py). Khung NGANG to (85 % cao màn), tấm GAME OVER đè mép trên khung; TRÁI: viên NEW RECORD! (không kỷ
     * lục mà lên cấp: LEVEL UP!), SCORE + điểm to đếm lên trên tia vàng xoay + quầng + lấp lánh, BEST, huy hiệu cấp + thanh XP 3 lớp
     * (ruột ProgressTimer) chạy từ XP cũ (lên cấp: đầy -> huy hiệu nảy số mới -> chạy tiếp) + "+N XP"; PHẢI: 3 viên kem mét / kẹo / xu
     * bung lần lượt (xu đếm thêm thưởng kẹo), dòng CANDY BONUS; DƯỚI: HOME (hồng) | x2 COINS (vàng, quầng + lấp lánh: xem video -> cộng
     * thêm đúng số xu ván này, xu bung từ nút bay vào hàng xu + đếm gấp đôi, nút xám; 1 lần) | PLAY AGAIN (xanh). Món chờ lượt ẨN hẳn tới
     * lượt. Thứ tự nút giữ cho harness: [PLAY AGAIN, HOME, x2].
     */
    _result: function () {
        var self = this, R = this.run, ctl = this.ctl, runNo = this.runNo;
        this.state = 'over';
        var res = this._finish(true), P = SDSave.get(), T = SDText.T;
        var rec = res.best || res.first;
        SDSound.play(rec ? 'best' : 'over');
        var G = SDPlay.GO, q = G.q, U = SDTreasure.U, MAR = SDUi.MAROON;
        var X = function (px) { return (px - G.c[0]) * q; }, Y = function (py) { return (G.c[1] - py) * q; };
        var cs = function (cap) { return cap * q / G.capK; };           // cỡ chữ (đv) theo cao chữ hoa / chữ số đo trên mockup
        var home = function () { p.close(); SDAds.interAfter(runNo, 'home', function () { ctl.toLobby(); }); };
        var again = function () { p.close(); SDAds.interAfter(runNo, 'again', function () { ctl.tryStart(self); }); };
        var p = new SDUi.Pop(this, G.f[0] * q, { title: T.over, h: G.f[1] * q, titleSize: cs(G.titleCap), dy: G.dy,
            plate: { w: G.plate[0] * q, h: G.plate[1] * q, top: G.plate[2] * q, kind: 'over' }, onBack: function () { home(); } });
        this.overPop = p;
        // hiện lần lượt: ẩn hẳn tới lượt rồi bung (cỡ tuyệt đối)
        var later = function (nd, t, k0) {
            var k = k0 || nd.getScale();
            nd.setVisible(false);
            nd.runAction(cc.sequence(cc.delayTime(t), cc.callFunc(function () { nd.setVisible(true); nd.setScale(k * 0.5); }),
                cc.scaleTo(0.24, k).easing(cc.easeBackOut())));
        };
        var lab = function (str, cap, cx, cy, o) {                    // nhãn nâu đỏ: TÂM MỰC chữ hoa đúng (cx, cy) px mockup
            o = o || {};
            var sz = cs(cap), l = p.text(str, sz, 0, 0, { z: o.z || 6, color: o.color, plain: o.plain, edge: o.edge, maxW: o.maxW });
            SDUi.inkAt(l, str, sz, X(cx), Y(cy));
            return l;
        };
        // ---- TRÁI: quầng nắng vàng tia rộng sau điểm (art Codex g2.glow theo mockup; xoay chậm + thở), lấp lánh nháy quanh
        SDUi.need('g2k');
        var ry = U.spr(p.box, 'g2.glow', X(G.glow[0]), Y(G.glow[1]), { h: G.glow[2] * q, c: true }, 1), rk = ry.getScale();
        // đo vòng quanh điểm (g2/meas_glow.py): mockup lõi trắng ngà, viền ngoài vàng cam đậm. Lớp NGOÀI nhuộm vàng cam (viền đậm), lớp
        // TRONG (to G.glow2) không nhuộm, đè lên -> lõi trắng ngà sáng
        ry.setColor(cc.color(G.glowTint[0], G.glowTint[1], G.glowTint[2]));
        ry.setOpacity(0); ry.setScale(rk * 0.5);
        ry.runAction(cc.sequence(cc.delayTime(0.12), cc.spawn(cc.fadeTo(0.35, G.glowOp), cc.scaleTo(0.4, rk).easing(cc.easeBackOut())),
            cc.callFunc(function () { ry.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, rk * 1.04), cc.scaleTo(1.1, rk * 0.97)))); })));
        ry.runAction(cc.repeatForever(cc.rotateBy(24, 360)));
        // lớp 2 nhỏ hơn quay ngược: tia đan nhau + lõi đậm như mockup (đo: mockup gấp ~2 lần số điểm vàng đậm quanh điểm so với 1 lớp)
        var r2 = U.spr(p.box, 'g2.glow', X(G.glow[0]), Y(G.glow[1]), { h: G.glow[2] * G.glow2 * q, c: true }, 1), rk2 = r2.getScale();
        r2.setOpacity(0); r2.setScale(rk2 * 0.5); r2.setRotation(11);
        r2.runAction(cc.sequence(cc.delayTime(0.2), cc.spawn(cc.fadeTo(0.35, G.glowOp2), cc.scaleTo(0.4, rk2).easing(cc.easeBackOut()))));
        r2.runAction(cc.repeatForever(cc.rotateBy(30, -360)));
        // sao lấp lánh quanh điểm / nút x2 (G3 08/12, anh: "Score ko có ánh sáng lấp lánh sao đằng sau như mockup"): sao 4 cánh trắng viền
        // vàng (art Codex g3.spark vẽ lại đúng sao mockup) LUÔN hiện đúng chỗ + cỡ mockup, nhấp nháy nhẹ (co 0,88 - 1,1, mờ 215 - 255) lệch
        // pha từng sao; trước fx.twinkle mờ 0 phần lớn thời gian -> gần như không thấy
        SDUi.need('g3k');
        p.sparks = [];
        var twink = function (L, t0) {
            for (var i = 0; i < L.length; i++) {
                var tq = L[i], tw = U.spr(p.box, 'g3.spark', X(tq[0]), Y(tq[1]), { h: tq[2] * q * G.sparkK, c: true }, 7), tk = tw.getScale();
                var d0 = (i % 4) * 0.23 + (i % 3) * 0.11, per = 0.9 + (i % 3) * 0.18;
                tw.setOpacity(0); tw.setScale(tk * 0.3);
                tw.runAction(cc.sequence(cc.delayTime(t0 + i * 0.05), cc.spawn(cc.fadeIn(0.2), cc.scaleTo(0.25, tk).easing(cc.easeBackOut())),
                    cc.delayTime(d0), cc.callFunc((function (sp, k, T) {
                        return function () {
                            sp.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(T * 0.5, k * 0.88), cc.fadeTo(T * 0.5, 215)),
                                cc.spawn(cc.scaleTo(T * 0.5, k * 1.1), cc.fadeTo(T * 0.5, 255)))));
                        };
                    })(tw, tk, per))));
                p.sparks.push(tw);
            }
        };
        twink(G.tw, 0.4);
        // viên NEW RECORD! (kỷ lục) / LEVEL UP! (lên cấp)
        if (rec || res.lvUp) {
            var rp = SDUi.pillLabel(p.box, rec ? T.newBest : T.levelUp, G.rec[2] * q, { h: G.rec[3] * q, size: cs(G.recCap), z: 6 });
            rp.setPosition(X(G.rec[0]), Y(G.rec[1]));
            SDUi.inkAt(rp.lb, rec ? T.newBest : T.levelUp, cs(G.recCap), 0, G.recTy * q);        // chữ giữa viên (mặt cao hơn tâm hộp như mockup)
            later(rp, 0.35);
            p.recPill = rp;
        }
        lab(T.score, G.scoreLbCap, G.scoreLb[0], G.scoreLb[1]);
        // G3 08/12: số điểm có VIỀN TRẮNG ngà quanh chữ như mockup (phần sáng quanh SCORE), không bóng lệch
        var ssz = cs(G.scoreCap), sc = SDUi.num(p.box, ssz, 8, 'c', { comma: true, color: MAR, edge: G.scoreHalo, halo: true, owK: G.scoreHaloK,
            adv: G.scoreAdv, maxW: G.scoreMaxW * q });
        sc.n.setPosition(X(G.score[0]), Y(G.score[1]) - SDArt.CAP_DY * ssz);
        sc.n.setLocalZOrder(6);
        sc.set(0);
        p.scoreNum = sc;
        p.scoreTarget = R.score;
        p.bestLb = lab(T.best + ' ' + SDText.num(P.best), G.bestCap, G.best[0], G.best[1]);
        // ---- huy hiệu cấp + thanh XP (3 lớp, ruột ProgressTimer) + "+N XP": chạy từ XP trước ván
        var need = SDMeta.need, lv1 = res.lv || P.lv, lv0 = lv1 - (res.lvUp | 0), xp1 = P.xp | 0, xp0 = xp1 - (res.xp | 0), l;
        for (l = lv0; l < lv1; l++) xp0 += need(l);
        xp0 = Math.max(0, xp0);
        var bar = SDUi.bar3(p.box, 'ui.xpTrack', 'ui.xpFill', 'ui.xpFrame', X((G.xp[0] + G.xp[1]) * 0.5), Y(G.xp[2]), (G.xp[1] - G.xp[0]) * q, 5);
        var bdg = U.spr(p.box, 'ui.badge', X(G.badge[0]), Y(G.badge[1]), { h: G.badge[2] * q, c: true }, 7), bk = bdg.getScale();
        var lvSz = cs(G.lvCap), lvLb = SDArt.label(String(lv0), lvSz, { edge: [146, 1, 7] });
        p.add(lvLb, 0, 0, 8);
        SDUi.inkAt(lvLb, String(lv0), lvSz, X(G.lv[0]), Y(G.lv[1]));
        var xpSz = cs(G.xpTxtCap), xpLb = SDArt.label('', xpSz, { edge: [4, 31, 35] });
        p.add(xpLb, 0, 0, 8);
        var xpSet = function (lv, xp) {
            var s = T.xp + ' ' + xp + '/' + need(lv);
            xpLb.setText(s);
            SDArt.fit(xpLb, (G.xp[1] - G.badge[0] - G.badge[2] * 0.5) * q - 14);
            SDUi.inkAt(xpLb, s, xpSz, X(G.xpTxt[0]), Y(G.xpTxt[1]));
        };
        xpSet(lv0, Math.min(xp0, need(lv0)));
        bar.setPct(xp0 / need(lv0) * 100);
        p.xpBar = bar; p.lvLb = lvLb; p.xpLb = xpLb;
        p.xpPlus = lab('+' + SDText.num(res.xp | 0) + ' ' + T.xp, G.xpPlusCap, G.xpPlus[0], G.xpPlus[1]);
        later(p.xpPlus, 0.75);
        // chạy XP: 0,75 s sau mở, mỗi cấp 0,5 s (đầy -> huy hiệu nảy số mới -> chạy tiếp), bước 1 / 30 s
        (function () {
            var steps = [], lv = lv0, x = xp0, t = 0.75, i;
            while (lv < lv1) { steps.push([lv, x, need(lv), 0.45]); x = 0; lv++; }
            steps.push([lv1, x, xp1, 0.55]);
            var seq = [cc.delayTime(t)];
            for (i = 0; i < steps.length; i++) {
                (function (st, last) {
                    var n = 14, j;
                    for (j = 1; j <= n; j++) {
                        (function (f) {
                            seq.push(cc.delayTime(st[3] / n));
                            seq.push(cc.callFunc(function () {
                                var v = st[1] + (st[2] - st[1]) * f;
                                bar.setPct(v / need(st[0]) * 100);
                                xpSet(st[0], Math.round(v));
                            }));
                        })(j / n);
                    }
                    if (!last) seq.push(cc.callFunc(function () {
                        var nl = st[0] + 1;
                        lvLb.setText(String(nl));
                        SDUi.inkAt(lvLb, String(nl), lvSz, X(G.lv[0]), Y(G.lv[1]));
                        bar.setPct(0);
                        bdg.runAction(cc.sequence(cc.scaleTo(0.1, bk * 1.25), cc.scaleTo(0.2, bk).easing(cc.easeBackOut())));
                        U.sparkle(self, bdg, 8, 40, true);
                        SDSound.play('combo');
                    }));
                })(steps[i], i === steps.length - 1);
            }
            bar.node.runAction(cc.sequence(seq));
        })();
        // ---- PHẢI: 3 viên kem (mét / kẹo / xu) bung lần lượt, số giữa phần sau icon như mockup
        var ROW = [['k4.ic.flag', G.icFlag, SDText.num(R.meters) + ' ' + T.m], ['hud.jelly', G.icJelly, SDText.num(R.candies)],
                   ['k2.ic.coin', G.icCoin, SDText.num(R.coins)]];
        p.rowIc = [];
        for (var ri = 0; ri < 3; ri++) {
            var ry0 = G.rowY[ri], pl = SDUi.row(p.box, G.row[1] * q, { h: G.row[2] * q, z: 4 });
            pl.setPosition(X(G.row[0]), Y(ry0));
            var ic = U.spr(p.box, ROW[ri][0], X(ROW[ri][1][0]), Y(ROW[ri][1][1]), { h: ROW[ri][1][2] * q, c: true }, 5);
            var nl2 = lab(ROW[ri][2], G.numCap, G.numX, G.numY[ri], { maxW: (G.row[0] + G.row[1] * 0.5 - G.icFlag[0]) * q - 40 });
            later(pl, 0.3 + ri * 0.12); later(ic, 0.34 + ri * 0.12); later(nl2, 0.36 + ri * 0.12);
            p.rowIc.push(ic);
            if (ri === 2) { p.coinLb = nl2; p.coinIc = ic; }
        }
        var bonus = res.bonus | 0, earned = (R.coins | 0) + bonus;
        p.earned = earned;
        if (bonus > 0) {
            p.bonusLb = lab(T.candyBonus + ' +' + SDText.num(bonus), G.bonusCap, G.bonus[0], G.bonus[1]);
            later(p.bonusLb, 0.95);
            var coinLb = p.coinLb;
            U.countLabel(this, coinLb, R.coins | 0, earned, '', 0.6, 1.1);
            coinLb.runAction(cc.sequence(cc.delayTime(1.75), cc.callFunc(function () { if (!p.dbl) self._overNum(p, coinLb, earned); })));
        }
        // ---- DƯỚI: HOME | x2 COINS (video) | PLAY AGAIN — cùng tâm dọc + cùng cao, chữ cùng cỡ + cùng đường chân
        var bh = G.btnH * q, by = Y(G.btnY), bsz = cs(G.btnCap), bty = Y(G.btnTy) - by - SDArt.CAP_DY * bsz;
        var B = G.btn;
        p.kbtn('green', X(B.again[0]), by, { w: B.again[1] * q, h: bh, text: T.again, size: bsz, ty: bty, icon: 'k4.ic.restart', iconH: B.again[3] * q,
            ix: (B.again[2] - B.again[0]) * q, tx: (B.again[4] - B.again[0]) * q }, again);
        p.kbtn('pink', X(B.home[0]), by, { w: B.home[1] * q, h: bh, text: T.home, size: bsz, ty: bty, icon: 'ic.home', iconH: B.home[3] * q,
            ix: (B.home[2] - B.home[0]) * q, tx: (B.home[4] - B.home[0]) * q }, home);
        // quầng vàng + lấp lánh quanh nút x2 (mời xem)
        var xg = U.spr(p.box, 'fx.glow', X(B.x2[0]), by, { h: G.x2Glow * q }, 2), xgk = xg.getScale();
        xg.setScale(xgk * 1.6, xgk);
        xg.setOpacity(0);
        xg.runAction(cc.sequence(cc.delayTime(0.4), cc.fadeTo(0.3, 200), cc.callFunc(function () {
            xg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 120), cc.fadeTo(0.6, 210))));
        })));
        twink(G.tw2, 0.6);
        var x2 = p.kbtn('gold', X(B.x2[0]), by, { w: B.x2[1] * q, h: bh, text: T.x2coins, size: bsz, ty: bty, icon: 'k4.ic.camera',
            iconH: B.x2[3] * q / SDUi.CAM_W, ix: (B.x2[2] - B.x2[0]) * q, tx: (B.x2[4] - B.x2[0]) * q }, function () {
            if (p.dbl || p.adBusy || p._closed) return;
            p.adBusy = true;
            SDAds.rewarded('x2coins', function (ok) {
                p.adBusy = false;
                if (p._closed) return;
                if (!ok) { U.toast(self, T.noVideo, x2.n); return; }
                self._overDouble(p, x2, xg);
            });
        });
        p.x2Btn = x2; p.x2Glow = xg;
        if (earned <= 0) this._overX2Off(p, x2, xg);          // ván 0 xu: nhân đôi 0 vô nghĩa -> nút xám ngay, không mời xem video
        p.open();
        // nút x2 thở (cỡ tuyệt đối, sau khi Pop.open bung xong)
        var xk = x2.n.getScale() / 0.6;
        x2.n.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () {
            if (!p.dbl && x2.on) x2.n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, xk * 0.95), cc.scaleTo(0.45, xk))));      // thở NHỎ lại (chữ không phóng > 1)
        })));
        // đếm điểm lên (0,9 s)
        var target = R.score, t = 0;
        sc.n.runAction(cc.repeat(cc.sequence(cc.delayTime(1 / 30), cc.callFunc(function () {
            t += 1 / 30;
            var qq = Math.min(1, t / 0.9);
            sc.set(Math.round(target * (1 - (1 - qq) * (1 - qq))));
        })), 30));
        sc.n.runAction(cc.sequence(cc.delayTime(1.05), cc.callFunc(function () { sc.set(target); })));
    },

    /** Số trên nhãn hàng xu = n (đặt thẳng, giữ tâm mực theo mockup). */
    _overNum: function (p, lb, n) {
        var G = SDPlay.GO, s = SDText.num(n);
        lb.setText(s);
        SDUi.inkAt(lb, s, G.numCap * G.q / G.capK, (G.numX - G.c[0]) * G.q, (G.c[1] - G.numY[2]) * G.q);
    },

    /** Xem video x2 xong: cộng thêm đúng số xu ván này (xu nhặt + thưởng kẹo), xu bung từ nút bay vào icon hàng xu, số đếm lên gấp đôi,
     *  nút x2 thành xám (tắt), quầng tắt. Một lần / ván. */
    _overDouble: function (p, x2, xg) {
        if (p.dbl) return;
        p.dbl = true;
        var self = this, P = SDSave.get(), add = p.earned | 0, U = SDTreasure.U, G = SDPlay.GO;
        P.coins = Math.max(0, (P.coins | 0) + add);
        SDSave.flush();
        SDDiag.send('sd_x2', 'n' + this.runNo + ' +' + add);
        this._overX2Off(p, x2, xg);
        // xu bung từ nút, bay vào icon hàng xu (toạ độ trong khối popup)
        var from = x2.n.getPosition(), to = p.coinIc.getPosition(), n = 12, i;
        for (i = 0; i < n; i++) {
            var s = SDArt.sprite('k2.ic.coin'), k = G.flyH * G.q / SDUi.contentPx('k2.ic.coin').h, ang = (i / n - 0.5) * 2.6;
            s.setPosition(from.x, from.y);
            s.setScale(k * 0.4);
            p.box.addChild(s, 30);
            s.runAction(cc.sequence(cc.delayTime(i * 0.04), cc.spawn(cc.moveBy(0.22, cc.p(Math.sin(ang) * 60, 40 + Math.cos(ang) * 20)), cc.scaleTo(0.22, k)),
                cc.moveTo(0.4, cc.p(to.x, to.y)).easing(cc.easeIn(2)), cc.removeSelf()));
        }
        SDSound.play('coin');
        var lb = p.coinLb, ik = p.coinIc.getScale();
        U.countLabel(this, lb, add, add * 2, '', 0.5, 0.62);
        lb.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () { self._overNum(p, lb, add * 2); })));
        p.coinIc.runAction(cc.sequence(cc.delayTime(0.66), cc.scaleTo(0.08, ik * 1.25), cc.scaleTo(0.2, ik).easing(cc.easeBackOut()),
            cc.callFunc(function () { U.sparkle(self, p.coinIc, 8, 40, true); SDSound.play('coin'); })));
    },

    /** Nút x2 COINS thành xám (tắt, cùng chỗ cùng cỡ), quầng tắt: đã nhân đôi, hoặc ván 0 xu (nhân đôi 0 vô nghĩa). */
    _overX2Off: function (p, x2, xg) {
        var G = SDPlay.GO;
        x2.on = false;
        x2.n.stopAllActions();
        x2.n.setScale(1);
        x2.n.setVisible(false);
        xg.stopAllActions(); xg.setVisible(false);
        var gb = p.kbtn('grey', x2.n.getPositionX(), x2.n.getPositionY(), { w: G.btn.x2[1] * G.q, h: G.btnH * G.q, text: SDText.T.x2coins,
            size: G.btnCap * G.q / G.capK, ty: x2.ty, icon: 'k4.ic.camera', iconH: x2.ic ? x2.ic.sdK * SDUi.contentPx('k4.ic.camera').h : 20,
            ix: x2.ic ? x2.ic.getPositionX() : 0, tx: x2.tx }, function () {});
        gb.on = false;
        p.x2Grey = gb;
    },

    /**
     * Hết ván hướng dẫn (SDTut bước end): bảng nhẹ WELL DONE! (khung popup có sẵn) — kẹo + xu nhặt được, nút LET'S GO! -> đánh dấu
     * xong (+ xu) -> sảnh. Back = như nút. GUI thật chờ duyệt mockup.
     */
    _tutEnd: function () {
        var R = this.run, ctl = this.ctl, done = false;
        this.state = 'over';
        this._clearInput();
        SDSound.play('best');
        var go = function () {
            if (done) return;
            done = true;
            p.close();
            SDTut.complete(SDSave.get(), R.coins);
            ctl.toLobby();
        };
        var p = new SDUi.Pop(this, 218, { title: SDText.T.tutDone, h: 250, titleSize: 26, grow: SDPlay.POP_GROW, onBack: go });
        p.text(SDText.T.tutDoneSub, 19, 0, p.h * 0.5 - 78, { maxW: p.w - 40 });
        var row = function (y, key, ih, str) {
            var r = SDUi.row(p.box, 150, { h: 27, z: 4 });
            r.setPosition(0, y);
            var ic = SDArt.sprite(key);
            ic.setScale(ih / SDUi.contentPx(key).h);
            p.add(ic, -50, y, 6);
            return p.text(str, 18.3, 10, y, { maxW: 90, z: 6 });
        };
        row(8, 'hud.jelly', 19.5, SDText.num(R.candies));
        row(-30, 'ui.coin', 21, '+' + SDText.num(R.coins));
        p.kbtn('green', 0, -p.h * 0.5 + 40, { w: 150, h: 46, text: SDText.T.tutGo, size: 21 }, go);
        p.open();
        this.tutPop = p;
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
// popup trong ván (tạm dừng / hồi sinh / kết quả): phóng đều tới 1,4 lần khung mockup g8 (mockup 4 popup một màn: khung 62 % cao
// màn, nút 27-31 dp — anh 02/12 "bé tí, khó bấm"); có banner thì SDUi.Pop tự hạ còn ~1,31 (đỉnh khối cách đáy banner 12 đv)
SDPlay.POP_GROW = 1.4;
// popup GAME OVER (07/12 G2 mục 1): số đo px mockup Codex runner-work/rl-g/mock/mock_gameover.png (màn game 1536 x 886 px ở y 65..950,
// đo điểm ảnh runner-work/rl-g/g2/meas_over.py / meas_over2.py / meas_over3.py). q = đv / px (cao màn 500 đv); c = tâm khung; f = khung
// (mép NGOÀI viền sọc [226..1301] x [153.5..904]); plate = [rộng, cao, tâm dưới mép trên khung] tấm GAME OVER (cả viền vàng [401..1131] x
// [132..262]); *Cap = cao chữ hoa / chữ số mockup (px) -> cỡ chữ = cap x q / capK; tâm chữ = TÂM MỰC chữ hoa; rows = [tâm x, rộng, cao]
// viên kem, rowY tâm dọc 3 viên; ic* = [tâm x, tâm y, cao] icon; btn.* = [tâm x, rộng, tâm x icon, cao icon, tâm x chữ] (nút cùng tâm dọc
// btnY, cùng cao btnH = mép ngoài viền nút; chữ cùng cỡ btnCap, cùng tâm mực btnTy); tw / tw2 = lấp lánh [x, y, cao] quanh điểm / nút x2.
SDPlay.GO = {
    q: 500 / 886, capK: 0.70, c: [763.5, 528.75], f: [1075, 750.5], dy: -1.7,
    plate: [730, 130, 43.5], titleCap: 59,
    glow: [553.5, 478, 640], glowOp: 255, glow2: 1.04, glowOp2: 255, glowTint: [255, 180, 80],
    tw: [[347, 394, 44], [753, 393.5, 41], [779, 441.5, 25], [321, 448, 32], [351.5, 540, 34], [756, 541, 36]], sparkK: 1.4,
    rec: [551.5, 317, 389, 66], recCap: 32, recTy: 1.5,
    scoreLb: [546.5, 383], scoreLbCap: 32, score: [556.5, 471], scoreCap: 94, scoreAdv: 0.53, scoreMaxW: 470, scoreHalo: [255, 251, 238], scoreHaloK: 0.035,
    best: [555, 568], bestCap: 32,
    badge: [330, 646, 100], lv: [332, 646], lvCap: 36,
    xp: [358, 675, 647], xpTxt: [494, 648], xpTxtCap: 20, xpPlus: [747, 650.5], xpPlusCap: 25,
    row: [1032.5, 417, 95], rowY: [353, 458, 563.5],
    icFlag: [905, 348.5, 77], icJelly: [913, 456, 64], icCoin: [912, 559.5, 65],
    numX: 1104, numY: [350, 456, 563], numCap: 40,
    bonus: [1038, 650.5], bonusCap: 28,
    btnY: 778, btnH: 100, btnCap: 30, btnTy: 775.7,
    btn: { home: [416.5, 269, 345, 59, 460.5], x2: [736, 340, 640.5, 36, 786.5], again: [1083.5, 331, 968.5, 61, 1122.5] },
    x2Glow: 200,
    tw2: [[673, 703, 30], [815.5, 703, 30], [779, 703.5, 15], [571, 718, 18], [566.5, 839.5, 29], [906, 842, 28], [695.5, 853, 18], [812, 851.5, 13]],
    flyH: 50
};
/** Icon xu HUD (anh 07/12): đường kính nội dung d đv (= 'hud.coin' w), lấn trái mép viên xu out đv (che kín đầu tròn trái). */
SDPlay.COIN_IC = { d: 42, out: 2 };
SDPlay.RIVER_BOT = 6.5;
SDPlay.CHEAT_DY = 76;       // nút CHEAT (gói test) dưới nút tạm dừng: tâm thấp hơn tâm tạm dừng 76 px mockup bàn chơi (vùng chạm không chồng)
SDPlay.BG_H = 686;          // nền xa cao (đv): băng chuyền gấu của nền ở 291 đv như mockup
SDPlay.PET_FV = [58, 62, 0.85, 14];   // FEVER: thú lùi 58 đv, giữa thân cao hơn chân 62 x hk (vai thân bay), cỡ x0,85, bám nhanh x14 / s
SDPlay.PET_Y = 80;          // giữa thân thú cao hơn chân nhân vật (đv): ngang vai hero cao 104 (luật thú bay cạnh vai)
SDPlay.ZAP_COL = [150, 225, 255];   // màu loé tia điện LEMON ZAP
// dàn 15 hero (03/12): màu tô hiệu ứng TẠM (sprite có sẵn) cho kỹ năng / thú mới — art riêng chờ vẽ (runner-work/heroes15/code/art_thieu.md)
SDPlay.FX_COL = { wobble: [255, 214, 120], gold: [255, 214, 80], frost: [160, 235, 255], bubble: [255, 140, 220], stars: [255, 230, 120],
                  hop: [255, 190, 230], cannon: [255, 180, 90] };
SDPlay.STAR_TMP = 0.95;     // sao kẹo tạm (fx.star 40 đv) -> ~38 đv như kẹo vàng 40
SDPlay.DROP_T = 0.45;       // sao kẹo / vật phẩm sao ước rơi xuống chỗ trong 0,45 s
SDPlay.DROP_H = 260;        // từ cao hơn chỗ 260 đv
// cầu kẹo kĩ năng LORD BRIMSTONE (_orbsGo): đv quanh CHÂN hero (x hk); hand = tâm cầu trên lòng bàn tay khung kĩ năng 1-2 (đo trên
// trang sd_h_star đã đóng: (38,4 / 95,6), (38,9 / 97,8), bán kính cầu 16-17 đv), handSl = tâm cầu cầm thấp cạnh hông ở khung trượt thấp (R2 08/12 tối, trang sd_hx_star: (3,0 / 31,1) đv); n cầu, spawn =
// [giây cầu đầu, cách nhau], fly = giây bay từ tay vào quỹ đạo; quỹ đạo elip tâm c, bán trục rx / ry (nghiêng nhìn từ trên), w rad/s,
// bob = [biên đv, rad/s]; k = cỡ so it.S (38 đv -> ~31 đv = cầu trên tay); depth = phóng thêm khi ở nửa trước, dark = tối khi ở sau;
// spin = độ/s tự xoay [min, max] (đổi chiều xen kẽ); glow = quầng fx.glow [cỡ, biên phập phồng, độ mờ, rad/s]; tw = giây giữa 2 lần
// loé; launch = giây cầu đầu phóng, gap = cách nhau, v / a = vận tốc / gia tốc phóng (đv/s, đv/s²), life = giây bay tới khi tan
SDPlay.ORB = { n: 4, hand: [38.6, 96.7], handSl: [3, 31], spawn: [0.05, 0.09], fly: 0.3, c: [12, 60], rx: 74, ry: 22, w: 4.4,
               bob: [5, 5.3], k: 0.82, depth: 0.16, dark: 80, spin: [200, 330], glow: [0.62, 0.1, 190, 9], glowC: [255, 150, 60],
               tw: 0.36, sparkK: [0.75, 1.5], sparkDx: 6, sparkT: 0.32, sparkC: [255, 236, 170],
               launch: 0.95, gap: 0.12, v: [220, 560], a: [520, 1150], life: 0.6 };
// khiên bọc: h = cao vòm / cao thân (vòm gốc ôm BJORN 198 / 130 px), cy = tâm vòm trên chân (phần cao vòm), dx = lệch ngang (phần cao
// thân), sl = [ngang, dọc] lúc trượt, pop = giây bật phồng, breathe = [biên, rad/s], brk = [phồng khi vỡ, giây], opB / opF = độ đục vòm
// sau / trước, glow = [r, g, b, đục, biên] bản sao hero cộng sáng
SDPlay.SHIELD = { h: 1.5, cy: 0.33, dx: 0.02, sl: [1.3, 0.62], pop: 0.28, breathe: [0.025, 3.2], brk: [1.35, 0.32], opB: 125, opF: 255,
                  glow: [255, 196, 90, 46, 14] };
// Bóng kẹo cao su POPPY (Bubble Float): grip = đầu sợi gum so neo chân khung treo (px khung x e, pack_heroes log 'UMB'); pop = giây khung
// thổi bóng (kỹ năng 1) trước khi treo; open = giây bóng phồng; close = giây NỔ (popSplit = phần đầu hiện vỏ rách pop1, sau đó vụn pop2
// mờ dần; popGrow = nở thêm lúc nổ); amp / ampB = độ lắc bóng / người (°), w = rad/s, lag = trễ pha người (rad); k = phóng bóng so cỡ
// trên trang (bóng rộng ~1,7 lần cao người treo); breath = phập phồng
SDPlay.UMB = { grip: [14.9, 224.5], pop: 0.12, open: 0.2, close: 0.16, popSplit: 0.4, popGrow: 0.35, amp: 5, ampB: 4, w: 4.6, lag: 0.7, k: 1.35, breath: 0.04 };   // 1 dong: catinh/demo/mk_demo.py doc bang regex
SDPlay.SKILL_T = 0.7;       // giây hiện khung KỸ NĂNG hero khi kỹ năng kích (thay chữ báo)
SDPlay.PET_POSE_T = 0.8;    // giây hiện khung kỹ năng của thú khi năng lực thú kích
// map thiên đường FEVER: top = mốc neo tờ sàn (tỉ lệ từ đỉnh tờ), body = thân mây dưới mốc (đv, phủ tới đáy màn + chỗ camera nâng),
// t = giây trượt, out = còn bao nhiêu giây FEVER thì trượt trả nhà máy. Đường chân giữa khúc kẹo xoắn: SDKit.GROUND.hvMid (this.hvSink)
SDPlay.HV = { top: 0.18, body: 230, t: 0.6, out: 0.45, drift: 0.22, bgPar: 0.25, floorPar: 0.3, peak: 252, flashUp: 1.7, flash: [255, 244, 238] };     // t: s chuyển cảnh; drift: phần màn trôi mỗi nửa; peak: độ kín màn loé giữa quãng
// hero pha lê (óng ánh): ids skin; op = độ mờ lớp cộng sáng [thấp, cao], pulse = nhịp sáng (rad/s), hue = vòng màu / s, sat = độ đậm
// màu phủ; hạt lấp lánh (_prismSpark): mỗi `every` s (±40 %), trong hộp [rộng, cao, đáy trên chân] đv quanh thân, cỡ k, sống life s
// (pop = phần đời bật to), màu cols. Thử máy 02/12 bản đầu (op 55-125, k 0,55-1, every 0,11) quá nhạt -> tăng sáng / cỡ / dày
SDPlay.PRISM = { ids: ['queen'], op: [70, 150], pulse: 3.2, hue: 0.35, sat: 0.5, every: 0.07, box: [120, 160, 8], k: [1.0, 1.9],
                 life: 0.55, pop: 0.3, cols: [[255, 255, 255], [255, 190, 235], [170, 235, 255], [215, 190, 255], [255, 236, 160], [190, 255, 220]] };
/** Sprite mảnh tròn (đầu Gummy / bình tim, trang hb): neo = TÂM vòng tròn chính (GEN ring; mũ / cổ chai / tia thò ra không lệch tâm). */
SDPlay.ringSprite = function (key) {
    var sp = SDArt.sprite(key), g = SDKit.piece(SDKit.A[key].f);
    if (g && g.ring) sp.setAnchorPoint((g.ring[0] + g.ring[2]) * 0.5 / g.w, 1 - (g.ring[1] + g.ring[3]) * 0.5 / g.h);
    return sp;
};
/** HSV (0..1) -> [r, g, b] 0..255. */
SDPlay.hsv = function (h, s, v) {
    var i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s), r, g, b;
    switch (i % 6) {
        case 0: r = v; g = t; b = p; break;
        case 1: r = q; g = v; b = p; break;
        case 2: r = p; g = v; b = t; break;
        case 3: r = p; g = q; b = v; break;
        case 4: r = t; g = p; b = v; break;
        default: r = v; g = p; b = q;
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
};
SDPlay.MID = [];            // bỏ món cảnh giữa (anh 02/12: đồ treo lơ lửng, trượt khác nền) — nền xa đã có chai / ống / băng chuyền gấu
// cỡ chữ HUD (đv ở hudK = 1): chiều cao chữ số Asap ExtraBold = mockup bàn chơi (runner-work/txt/measure_txt.py); *Adv = bước chữ số
// đo trên mockup (em, giãn khoảng không giãn hình)
// cử động lúc trượt: f nhịp nảy (lần / s), dy nảy lên (đv), sq nén giãn, rot lắc (độ), dust [mỗi (s), lùi sau chân (đv), cỡ, đời (s)]
SDPlay.SLIDE_MO = { f: 7, dy: 0.9, sq: 0.007, dust: [0.075, 40, 0.42, 0.42], dustCol: [244, 228, 204], dustOp: 120, dustDx: -46, dustDy: 10 };
SDPlay.FV_COL = { x: 62.7, y: 148, st: 42.2, k: 1 };    // F-E-V-E-R hàng 3 dưới thanh bình máu (màn hẹp không dàn ngang được)
SDPlay.HB_TUCK = 1.2;       // đv: đầu Gummy (f = 1) lấn vào vòng bình tim — sát, không hở khe
SDPlay.TXT = { score: 41.7, scoreAdv: 0.584, jelly: 23.6, jellyAdv: 0.557, coin: 24.0, coinAdv: 0.547, energy: 16.9, energyAdv: 0.543,
               hb: 17.2, hbAdv: 0.56 };
// px mockup bàn chơi (1012 x 627): [tâm x, tâm y, rộng] — đo bằng runner-work/g/measure.py (khớp mẫu mảnh kit trên mockup)
SDPlay.M = {
    // 09/12 (anh: "thanh máu, độ dài đến bình máu, fever cùng 1 cột -> che bàn chơi; điểm + jelly không cần to giữa, tham khảo gốc"):
    // DÀN NGANG như Cookie Run playing.ccbi (gauge năng lượng dài 75 % bề ngang, điểm nhỏ góc phải): hàng 1 tim + ENERGY dài 300,
    // hàng 2 thanh bình máu + F-E-V-E-R ngay bên phải (fvK 0,88, bước 38); SCORE + kẹo thu SC 0,62 về nhóm phải, trái ô xu
    // 09/12 lần 2: F-E-V-E-R lên hàng 1 ngay sau ENERGY (thu 0,8, bước 35); thanh bình máu thành dải phụ nhỏ dưới ENERGY (hbAt / hbK)
    heart: [53.6, 46.2, 66.3], en: [241.9, 44.9, 300], fv0: [412, 46], fvStep: 35, fvK: 0.8, fvEnd: 572,
    // ô quyền năng đang có: dưới dải bình máu
    pw: [40, 132], SC: 0.62, scGap: 10,
    // dải bình máu: mép trái thanh tại hbAt (px mockup, tâm dọc thanh), thu hbK (bar3 phóng đều theo bề ngang: dài hơn là dày hơn,
    // nên giữ thanh 259 x 0,72); số mét ngoài khối thu (cỡ chữ giữ >= 11 dp)
    hbAt: [95, 100], hbK: 0.72,
    // thanh bình máu (mockup HUD bình máu anh duyệt 03/12, đo tờ 1536 x 1024 -> px mockup bàn chơi x 0,7298 theo tim + ENERGY):
    // hb = viền [tâm x, tâm y, rộng], hbPot = vòng bình tim [tâm, tâm, đường kính], hbNum = mép trái + tâm y số mét; FEVER hạ xuống
    // dưới thanh như mockup; lEnd = mép phải nhóm trái (hết chữ "999m", thật tối đa "200m"). Anh 03/12: bình TO hơn (vòng 38 -> 54,
    // cả bình kể nút chai ~ cao nhóm ENERGY) ĐÈ đầu phải thanh (che đuôi rãnh + viền, như bình cắm vào cuối thanh): nút chai không
    // chạm đáy ENERGY (75,8) -> thanh hạ 103,3 -> 108,5, tâm vòng thấp hơn tâm thanh 2, FEVER 152,5 -> 160 (dưới đáy bình)
    hb: [159.9, 108.5, 259.1], hbPot: [281, 110.5, 54], hbNum: [314, 109.5], lEnd: 376.3,
    score: [507.6, 56.1, 260.3], scoreNum: [506, 63], jelly: [507.2, 121.5, 131.3], jIcon: [475.5, 120.5], jNum: [500, 119.5],
    coin: [846.8, 42, 138.5], coIcon: [805.5, 42], coNum: [867.5, 42.5], pause: [964.6, 44.5, 70.2]
};
// nút JUMP / SLIDE (đv, mép bầu dục): gốc Cookie Run playing.ccbi màn 480 x 320, nút 99 x 73 (20,6 % W x 22,8 % H), lề trái 4 /
// đáy 5, SLIDE lề phải 4 / đáy 4 -> màn 16:9 (889 x 500) = 183 x 114, lề 7,4 / 7,8. Tờ Codex dẹt hơn gốc (1,47 : 1) nên giữ cùng
// DIỆN TÍCH, không ép: 175 x 119 (19,7 % W x 23,8 % H ở 16:9); cỡ cố định mọi tỉ lệ màn (như HUD, neo góc + lề tai thỏ)
SDPlay.CTL = { w: 175, h: 119, mx: 7.4, my: 7.8,
    // hộp CHỮ JUMP / SLIDE trên nút (đv quanh tâm, gồm viền nâu; đo trên trang ctl: thành phần viền chữ + mũi tên x -53..54,
    // chữ y -42..-8): bàn tay / huy hiệu ván hướng dẫn không được đè
    txt: [-54, -43, 54, -6] };
