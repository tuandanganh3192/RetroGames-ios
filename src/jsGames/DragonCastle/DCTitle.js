// FILE: src/jsGames/DragonCastle/DCTitle.js
/**
 * DCTitle — man tieu de theo mockup da duyet (title_bg + logo_final): START / CONTINUE (man da luu) + NEW GAME (nut tron
 * vien vang), HI, nut Home
 * (ve danh sach game) + bat / tat tieng. Nen phu kin man (cover), logo dat khoang troi trong phia tren.
 */
var DCTitle = cc.Node.extend({
    ctor: function (scene) {
        this._super();
        this.scene = scene;
        var ws = cc.director.getWinSize(), W = ws.width, H = ws.height, self = this;
        var bg = DCArt.image('title_bg.webp');
        var bs = bg.getContentSize(), s = Math.max(W / bs.width, H / bs.height);
        bg.setScale(s);
        bg.setPosition(W / 2, H / 2);
        this.addChild(bg, 0);
        var logo = DCArt.image('logo.webp');
        var ls = logo.getContentSize();
        // logo nho gon sat mep tren, giua man thang hang nut START (anh che logo to 29/10: truoc 0,46 W, lech trai)
        var lw = Math.min(W * DCTitle.LOGO_W, 330);
        logo.setScale(lw / ls.width);
        logo.setPosition(W / 2, H - DCTitle.LOGO_TOP - ls.height * lw / ls.width / 2);
        this.addChild(logo, 2);
        this._logo = logo;
        this._logoY = logo.getPositionY();
        var ov = new DCUi.Overlay(W, H, 0);
        this.addChild(ov, 5);
        this._ov = ov;
        var p = DCSave.get();
        // nut tron vien vang + chu (khong dung ruy bang lam nut); nut chinh nhip nhe cho mat de thay. CONTINUE + NEW GAME
        // CUNG co, cung hang, chu cung co (anh che 30/10 "kich thuoc ko deu": truoc 84 / 64, lech nhau 6 px)
        var y = H * DCTitle.BTN_Y, d = DCTitle.BTN, fs = DCTitle.BTN_FONT;
        if (p.resume && p.resume.stageId && p.resume.stageId !== '1-1') {
            this._main = ov.add(DCUi.roundButton('ui_btn_play', d, 'CONTINUE ' + p.resume.stageId, function () { self.scene.startGame(false); }, { size: fs }), W / 2 - DCTitle.BTN_STEP / 2, y);
            ov.add(DCUi.roundButton('ui_btn_retry', d, 'NEW GAME', function () { self.scene.startGame(true); }, { size: fs }), W / 2 + DCTitle.BTN_STEP / 2, y);
        } else {
            this._main = ov.add(DCUi.roundButton('ui_btn_play', d, 'START', function () { self.scene.startGame(true); }, { size: fs }), W / 2, y);
        }
        // iOS ngang: nut X / banh rang lui vao trong le tai tho + goc bo (DCUi.safeX; Android 0 = y nhu cu)
        var SX = DCUi.safeX();
        // thoat ra sanh app: nut X (nha = HOME ve man tieu de trong tam dung / GAME OVER, khong dung trung)
        // ban mot game tren iOS khong duoc roi game: khong tao nut X (phim back cung giu nguyen) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) ov.add(DCUi.iconButton('ui_btn_close', 40, function () { self.scene.exitGame(); }), 30 + SX, H - 30);
        // banh rang: mo bang SETTINGS (MUSIC / SOUND rieng + CHEAT o goi test); truoc chi tat tieng va mo di nen anh tuong
        // nut hong (29/10)
        ov.add(DCUi.iconButton('ui_btn_settings', 44, function () { self._settings(); }), W - 32 - SX, H - 32);
        // diem cao: chu day du + cup (nhu HUD), so co dau phay, khong dem so 0 (anh che "HI 005200" kho hieu 29/10)
        var hiRow = new cc.Node();
        var hi = DCArt.label('HIGH SCORE  ' + DCTitle.fmt(p.hi), DCTitle.HI_SIZE, { color: [255, 236, 170], ax: 0 });
        var cup = DCArt.sprite('ui_ico_trophy');
        var cs = cup.getContentSize(), ch = DCTitle.HI_SIZE * 1.25;
        cup.setScale(ch / Math.max(cs.width, cs.height));
        var tw = hi.textWidth(), gap = 8, full = ch + gap + tw;
        cup.setPosition(-full / 2 + ch / 2, 0);
        hi.setPosition(-full / 2 + ch + gap, 0);
        hiRow.addChild(cup);
        hiRow.addChild(hi);
        hiRow.setPosition(W / 2, DCTitle.HI_Y);
        this.addChild(hiRow, 3);
        this._hiRow = hiRow;
        this._t = 0;
        this.scheduleUpdate();
        DCSound.music('title');
    },

    update: function (dt) {
        this._t += dt;
        this._logo.setPositionY(this._logoY + Math.sin(this._t * 1.6) * 3);
        if (this._main) this._main._icon.setScale(this._main._icon._k * (1 + Math.max(0, Math.sin(this._t * 3.2)) * 0.07));
    },

    _settings: function () {
        if (this._panel) return;
        var ws = cc.director.getWinSize(), self = this;
        // nut + dong diem cao cua man tieu de an di khi bang mo (truoc lo mo chu START / HIGH SCORE sau bang)
        var show = function (on) { self._ov.setVisible(on); self._hiRow.setVisible(on); };
        show(false);
        this._panel = DCUi.settings(this, ws.width, ws.height, {
            onClose: function () { self._panel = null; show(true); },
            onCheat: function (st) {
                st.close();
                show(false);
                self._panel = DCCheat.open(self, ws.width, ws.height, {
                    stageId: null, world: null,
                    onStage: function (id) { self._panel = null; self.scene.startAt(id); },
                    onClose: function () { self._panel = null; show(true); }
                });
            }
        });
    },

    onBack: function () {
        if (this._panel) { this._panel.close(); return; }
        this.scene.exitGame();
    },

    onExit: function () {
        DCArt.release('title_bg.webp');
        DCArt.release('logo.webp');
        this._super();
    }
});
/** Logo: rong LOGO_W x man (toi da 330), cach mep tren LOGO_TOP; hang nut chinh o BTN_Y x cao man. */
DCTitle.LOGO_W = 0.35;
DCTitle.LOGO_TOP = 14;
DCTitle.BTN_Y = 0.29;
/** Nut man tieu de: duong kinh, co chu, khoang tam hai nut (CONTINUE + NEW GAME). */
DCTitle.BTN = 88;
DCTitle.BTN_FONT = 21;
DCTitle.BTN_STEP = 190;
/** Dong diem cao duoi cung: co chu, cao tam dong (tinh tu day man). */
DCTitle.HI_SIZE = 22;
DCTitle.HI_Y = 22;
/** 5200 -> "5,200". */
DCTitle.fmt = function (n) {
    var s = String(Math.max(0, Math.floor(n || 0)));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};
