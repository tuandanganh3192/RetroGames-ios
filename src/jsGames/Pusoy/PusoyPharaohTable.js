/**
 * Pusoy - PusoyPharaohTable.js - ban PHARAOH'S GOLD (mockup 1_ban_choi + 2_trong_van, anh duyet 03/11/2026).
 *
 * `PusoyPharaoh.table` = bang ham GHI DE len PusoyTable (xem dau PusoyTable.js): ham cung ten cua PusoyTable
 * duoc giu lai duoi ten `_pt<ten>` (vd `_pt_newHand`) de goi ve ban goc khi chi can them mot buoc.
 * Luat / bot / chia diem KHONG doi - chi hinh va bo cuc:
 *   - nen ban vang vien lapis, nut MENU vuong GOC TREN TRAI, vi "YOUR WALLET" goc phai, the "HAND 1 OF 4" canh MENU;
 *   - ghe = vong vang + bang ten lapis + vi xu vang; bot co chong bai up hinh kim tu thap + bang "READY!";
 *   - xep bai NGAY TREN BAN: ba khay vang bac kim tu thap (khong con bang toi phu kin man), ten bo + sao ben
 *     trai, dau dung/sai + nut doi ben phai, dong ho huy chuong + AUTO / READY cot phai (BACK da bo 03/11 toi).
 *
 * Toa do = diem thiet ke do THANG tren mockup (ban cat 1536x864 / 1,728), man 889x500. Man rong hon (20:9)
 * thi moi nhom theo neo ngang cua no: trai (ax 0), giua (0,5), phai (1).
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var PP = PusoyPharaoh, PX = PP.PX;

    PP.add({
        pp_tb_auto: { f: 'tb/auto.webp', w: 274, h: 81 },
        pp_tb_back: { f: 'tb/back.webp', w: 273, h: 81 },
        pp_tb_bad: { f: 'tb/bad.webp', w: 70, h: 69 },
        pp_tb_emoji: { f: 'tb/emoji.webp', w: 69, h: 70 },
        pp_tb_emo_bubble: { f: 'tb/emo_bubble.webp', w: 216, h: 169 },  // bong bong emoji canh avatar (Codex 03/11)
        pp_tb_emo_panel: { f: 'tb/emo_panel.webp', w: 666, h: 547 },   // nen bang chon emoji 370 x 304 diem
        pp_tb_menu: { f: 'tb/menu.webp', w: 93, h: 89 },
        pp_tb_ok: { f: 'tb/ok.webp', w: 70, h: 70 },
        pp_tb_pill_me: { f: 'tb/pill_me.webp', w: 142, h: 48 },
        pp_tb_pill_opp: { f: 'tb/pill_opp.webp', w: 123, h: 42 },
        pp_tb_pill_top: { f: 'tb/pill_top.webp', w: 124, h: 42 },
        pp_tb_plate_me: { f: 'tb/plate_me.webp', w: 166, h: 52 },
        pp_tb_plate_opp: { f: 'tb/plate_opp.webp', w: 151, h: 41 },
        pp_tb_plate_top: { f: 'tb/plate_top.webp', w: 172, h: 47 },
        pp_tb_ready_off: { f: 'tb/ready_off.webp', w: 281, h: 94 },
        pp_tb_ready_on: { f: 'tb/ready_on.webp', w: 308, h: 128 },
        pp_tb_ready_plate: { f: 'tb/ready_plate.webp', w: 167, h: 44 },
        pp_tb_ring_me: { f: 'tb/ring_me.webp', w: 188, h: 148 },
        pp_tb_ring_opp: { f: 'tb/ring_opp.webp', w: 150, h: 104 },
        pp_tb_ring_top: { f: 'tb/ring_top.webp', w: 153, h: 108 },
        // nhan hang dang so giua ban (cuon giay coi + kim tu thap sang bac, Codex 03/11 chieu)
        pp_tb_row_back: { f: 'tb/row_back.webp', w: 353, h: 88 },
        pp_tb_row_front: { f: 'tb/row_front.webp', w: 353, h: 90 },
        pp_tb_row_middle: { f: 'tb/row_middle.webp', w: 353, h: 89 },
        pp_tb_star_off: { f: 'tb/star_off.webp', w: 32, h: 31 },
        pp_tb_star_on: { f: 'tb/star_on.webp', w: 32, h: 33 },
        pp_tb_swap: { f: 'tb/swap.webp', w: 77, h: 76 },
        pp_tb_timer: { f: 'tb/timer.webp', w: 166, h: 177 },
        pp_tb_tray0_b: { f: 'tb/tray0_b.webp', w: 442, h: 55 },
        pp_tb_tray0_f: { f: 'tb/tray0_f.webp', w: 443, h: 44 },
        pp_tb_tray1_b: { f: 'tb/tray1_b.webp', w: 603, h: 68 },
        pp_tb_tray1_f: { f: 'tb/tray1_f.webp', w: 605, h: 42 },
        pp_tb_tray2_b: { f: 'tb/tray2_b.webp', w: 620, h: 56 },
        pp_tb_tray2_f: { f: 'tb/tray2_f.webp', w: 620, h: 43 },
        pp_tb_trayg0_b: { f: 'tb/trayg0_b.webp', w: 461, h: 66 },
        pp_tb_trayg0_f: { f: 'tb/trayg0_f.webp', w: 461, h: 48 },
        pp_tb_trayg1_b: { f: 'tb/trayg1_b.webp', w: 625, h: 72 },
        pp_tb_trayg1_f: { f: 'tb/trayg1_f.webp', w: 625, h: 49 },
        pp_tb_trayg2_b: { f: 'tb/trayg2_b.webp', w: 638, h: 69 },
        pp_tb_trayg2_f: { f: 'tb/trayg2_f.webp', w: 638, h: 51 },
        pp_tb_wallet: { f: 'tb/wallet.webp', w: 407, h: 58 }
    });

    var WHITE = cc.color(255, 255, 255);
    var INK = cc.color(46, 26, 4);              // chu nau den tren nen vang (AUTO, READY, vi, READY!)
    var SH_BLUE = cc.color(8, 14, 48);          // bong chu trang tren lapis
    var SH_TABLE = cc.color(70, 36, 0);         // vien / bong chu trang tren ni vang

    /**
     * Hinh hoc (diem thiet ke, man 889x500) - do tren mockup pp_table / pp_valid (cut_tb.py + meas_txt.py).
     * ax = neo ngang khi man rong hon 889.
     */
    var G = {
        // MENU goc tren TRAI nhu mockup (03/11 toi, anh: "button menu luon ben trai nhu cu, ko tu y doi, va btn menu
        // phai cao sat goc hon" - chieu nay em hieu nham "goc tren phai" thanh ben PHAI) - mockup 78.4 / 437.8, nay nhich
        // len + vao goc. Vi ve lai goc phai co 1 (mockup), ghe tren + chong bai ve cho mockup.
        menu: [58.0, 455.0],
        wallet: [725.4, 456.0], walletK: 1, walletCap: [-53.5, 0.6, 11.6], walletNum: [67.2, 0.6, 18], walletCoin: 9.6,
        // "HAND n OF 4" (cartouche Codex title/hand_n) NGAY PHAI nut MENU, cung hang (anh 03/11 toi: "de cho khac, dam
        // bao ko bi cho nao che"): duoi = tren bang ten ghe trai (405) + bong bong emoji ghe trai (424), phai = truoc dia
        // +/- ghe tren (279).
        // 03/11 khuya (anh: "de menu va slot hand x of y thang nhau"): anh hand_n co canh bo hung o tren (hang 1..55 /
        // 243 px), THAN cartouche (hang 55..241) tam thap hon tam anh 26,5 px = 5,3 diem o be rong 150 -> dat tam ANH cao
        // hon MENU 5,3 de tam THAN = tam nut MENU (455)
        hand: [167.0, 460.3], handW: 150,
        timer: [750.3, 253.5], timerNum: [751.2, 249.6, 38],
        // 09/11 luat chung dem nguoc (anh: "...mau so chuyen nhu mau vong" + "giu mau xanh den hon nua thoi gian roi moi bat
        // dau doi mau (lam voi tat ca cac game)"): mau SO dong ho huy chuong theo phan con lai f = giay con / ARRANGE_SEC -
        // f >= hold xanh la tron, hold -> mid xanh -> vang, mid -> 0 vang -> do; so = mau do nang `lift` ve trang (doc ro
        // tren dia lapis). Pusoy khong co vong quanh avatar (ca ban xep cung luc, MOT dong ho chung).
        clockCol: { ring: [cc.color(76, 214, 106), cc.color(255, 204, 38), cc.color(255, 64, 56)], hold: 0.45, mid: 0.2,
                    lift: 0.22 },
        // bang xep: AUTO giua dong ho va READY (BACK duoi AUTO da bo - anh 03/11 toi: "co that su can thiet ko")
        auto: [762.4, 150.0], autoTxt: [24.6, 0.6, 21],
        back: [762.7, 126.2], backTxt: [1.8, 0.8, 22.5],
        ready: [762.2, 66.6], readyOn: [762.2, 65.7], readyTxt: [2.6, 6.4, 25.5],
        // READY trong BANG XEP nang len gan AUTO (03/11 toi, anh: "nut ready gan auto them 1 xiu"); man cho (bang dong)
        // giu G.ready vi REARRANGE nam ngay tren
        readyArr: 76.6,
        // 03/11 chieu (anh: "Btn emoj dang bi duoi avatar"): cheo tren-phai vong avatar, ngoai vong + bang ten, z tren ghe
        emoji: [68.0, 40.0],                       // so voi tam avatar minh
        hint: [444.4, 20.3, 18.2],
        // ghe: tam vong avatar, duong kinh long vong, lech (y) bang ten / manh vong / vi xu so voi tam
        seat: {
            me: { x: 85.4, y: 94.9, ax: 0, d: 86, ring: 'me', plate: [0.5, 52.7], ringO: [0.2, -2.9], pill: [-0.3, -57.3],
                  name: [0.5, 53.6, 15.5], chip: [7.5, -56.6, 17] },
            left: { x: 84.5, y: 355.9, ax: 0, d: 69, ring: 'opp', plate: [-0.3, 38.5], ringO: [0, -1.7], pill: [0.6, -42.2],
                    name: [-0.3, 39.4, 13.5], chip: [6.4, -41.6, 15] },
            top: { x: 368.1, y: 430.6, ax: 0.5, d: 69, ring: 'top', plate: [0.2, 40.8], ringO: [0.2, -2.4], pill: [0.2, -44.0],
                   name: [0.2, 41.7, 13.5], chip: [6.6, -43.4, 15] },
            right: { x: 799.5, y: 353.0, ax: 1, d: 69, ring: 'opp', plate: [-0.3, 38.5], ringO: [0, -1.7], pill: [0.6, -42.2],
                     name: [-0.3, 39.4, 13.5], chip: [6.4, -41.6, 15] }
        },
        // chong bai up hinh kim tu thap canh bot (mockup pp_table): tam ngang = bang READY!, hang day cach bang 25
        pyr: { left: [185.2, 320.9, 0], top: [482.1, 385.4, 0.5], right: [705.2, 320.9, 1],
               S: 0.33, step: 19, dy: 18.8, plateDY: 25, readySize: 13.5, meReadyDY: 13 },
        // quat 13 la up luc chia (mockup pp_deal): tam ngang x, la giua cao top, hai la ria cach nhau span, nghieng +-rot
        fan: { x: 442, top: 100, S: 0.86, span: 400, rot: 14, ax: 0.5 },
        // bang xep tren ban: tam khay (lop sau / dai truoc), co la, buoc, tam doc la, cot nhan + sao + dau
        tray: {
            b: [[445.0, 272.9], [447.6, 175.6], [445.9, 72.9]],
            f: [[444.7, 245.9], [447.6, 145.8], [445.9, 46.0]],
            gb: [[444.7, 275.8], [447.9, 176.8], [445.6, 76.4]],
            gf: [[444.7, 244.8], [447.9, 143.8], [445.6, 43.7]]
        },
        rows: { x: [445.0, 449.4, 446.8], y: [301.1, 189.3, 90.4], S: [0.868, 0.80, 0.80], step: [67.7, 61, 61] },
        label: { x: 226.6, starY: [250.6, 180.6, 92.3], starStep: 17.8, nameDY: 21, name2DY: [37.7, 20.7], capDY: -17.7, front1: 16.5,
                 nameSize: 16.5, capSize: 10.6 },
        marks: [[591.7, 289.6], [633.4, 192.1], [636.3, 85.6]], swap: [638.3, 136.9], markD: 38.8
    };
    PP.G_TABLE = G;

    function T(s, size, o) { return PP.text(s, size, o); }

    /** Chu trang vien nau tren ni vang (ten bo, FRONT/MIDDLE/BACK, dong huong dan) nhu mockup. */
    function tableText(s, size, o) {
        o = o || {};
        return PP.text(s, size, { color: o.color || WHITE, shadowColor: SH_TABLE, outline: cc.color(60, 30, 0),
                                  outlineW: o.outlineW || 1.2, shDY: 1.6, ax: o.ax });
    }

    /** Tron mot anh pp_* vao `parent` tai (x, y) - sprite dung co thiet ke. */
    function put(parent, k, x, y, z) { return PP.put(parent, k, x, y, z); }

    /**
     * Ghe Pharaoh - cung giao dien voi TgKit.seat ma PusoyTable / TgKit dung: avatar, ax/ay/dir/me/on, setName,
     * setAvatar, setChips, showPts/hidePts/pts, show, place, chipPlate, namePlate.
     */
    function ppSeat(layer, side, z) {
        var g = G.seat[side], W = layer.W;
        var sv = { side: side, me: side === 'me', dir: side === 'right' ? -1 : 1, on: true };
        sv.ax = layer._ppX(g.x, g.ax); sv.ay = g.y;           // 09/12: theo _ppX (khe tai tho iOS ngang)
        sv.d = g.d;
        sv.avKey = null;
        sv.avatar = TonkUi.icon(sv.me ? PP.AV_ME : 'pp_av_m_01', g.d, g.d);
        sv.avatar.setPosition(sv.ax, sv.ay);
        layer.addChild(sv.avatar, z);
        sv.ring = put(layer, 'pp_tb_ring_' + g.ring, sv.ax + g.ringO[0], sv.ay + g.ringO[1], z + 1);
        sv.namePlate = put(layer, 'pp_tb_plate_' + g.ring, sv.ax + g.plate[0], sv.ay + g.plate[1], z + 2);
        sv.name = T('', g.name[2], { color: WHITE, shadowColor: SH_BLUE });
        sv.name.setPosition(sv.ax + g.name[0], sv.ay + g.name[1]);
        layer.addChild(sv.name, z + 3);
        sv.chipPlate = put(layer, 'pp_tb_pill_' + g.ring, sv.ax + g.pill[0], sv.ay + g.pill[1], z + 2);
        sv.chip = T('0', g.chip[2], { color: INK, shadow: false });
        sv.chip.setPosition(sv.ax + g.chip[0], sv.ay + g.chip[1]);
        layer.addChild(sv.chip, z + 3);
        sv.chipIcon = sv.chipPlate;
        // diem cuoi van de len avatar (TgKit.seat cu) - ban Pharaoh dung dia +/- canh avatar (`_ppDisc`)
        sv.pts = T('', 24, { color: WHITE });
        sv.pts.setPosition(sv.ax, sv.ay);
        sv.pts.setVisible(false);
        layer.addChild(sv.pts, z + 5);
        sv.turn = new cc.Node();
        layer.addChild(sv.turn, z - 1);
        sv.dealer = new cc.Node();
        layer.addChild(sv.dealer, z - 1);
        var parts = [sv.avatar, sv.ring, sv.namePlate, sv.name, sv.chipPlate, sv.chip];
        sv.show = function (on) {
            sv.on = !!on;
            for (var i = 0; i < parts.length; i++) parts[i].setVisible(!!on);
            if (!on) sv.pts.setVisible(false);
        };
        sv.place = function () {};
        sv.placeMe = function () {};
        sv.setAvatar = function (key) {
            if (!key || sv.avKey === key) return;
            if (!TonkUi.IMG[key]) return;
            var old = sv.avatar;
            var nv = TonkUi.icon(key, g.d, g.d);
            nv.setPosition(old.getPositionX(), old.getPositionY());
            nv.setVisible(old.isVisible());
            layer.addChild(nv, z);
            old.removeFromParent(true);
            parts[0] = nv;
            sv.avatar = nv;
            sv.avKey = key;
        };
        sv.setName = function (s) {
            sv.name.setString(s);
            // bang ten co dinh (mockup): ten dai thi co chu lai cho vua bang
            var mw = (TonkUi.IMG['pp_tb_plate_' + g.ring].w * PX) - 18, w = sv.name.getContentSize().width;
            sv.name.setScale(w > mw ? mw / w : 1);
        };
        sv.setChips = function (n) {
            sv.chip.setString('' + n);
            var mw = (TonkUi.IMG['pp_tb_pill_' + g.ring].w * PX) - 26, w = sv.chip.getContentSize().width;
            sv.chip.setScale(w > mw ? mw / w : 1);
        };
        sv.setCount = function () {};
        sv.setInfo = function (s) { sv.setChips(s); };
        sv.showPts = function (v, col) {
            sv.pts.setString('' + v);
            sv.pts.setColor(col || WHITE);
            sv.pts.setVisible(true);
        };
        sv.hidePts = function () { sv.pts.setVisible(false); };
        return sv;
    }

    /* ===================================================================== *
     * BANG HAM GHI DE PusoyTable
     * ===================================================================== */
    var M = {};

    /** Tieng chung game bai (CardSnd.js) - thieu module (ban cu / harness) thi im. */
    function snd(name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); }
    function duck(ms) { if (typeof CardSnd !== 'undefined') CardSnd.duck(ms); }

    /**
     * Ban 889 -> x that theo neo ngang `ax`. 09/12 iOS ngang (anh: "10 game bai ngang van chua co safezone"): khe tai tho /
     * goc bo moi ben `_safeX` (PusoyPharaoh.safeX, Android = 0): neo trai (ax 0) cong S, neo phai (ax 1) tru S, neo giua giu
     * nguyen -> menu, HAND n OF 4, ghe trai / phai + chong bai up + bai lat cuoi van, vi, dong ho, AUTO / READY doi vao.
     */
    M._ppX = function (x, ax) {
        var sx = this._safeX;
        if (sx === undefined) sx = this._safeX = PP.safeX ? PP.safeX() : 0;
        if (ax === undefined) ax = 0.5;
        return x + (this.W - 889) * ax + (sx ? sx * (1 - 2 * ax) : 0);
    };

    /** Nut MENU vuong goc tren TRAI (mockup; 03/11 toi nhich len sat goc), khong lot bang. */
    M._tgSkin = function () {
        var self = this;
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        var a = TonkUi.IMG.pp_tb_menu;
        this._tgClose = TonkUi.iconButton(this, 'pp_tb_menu', a.w * PX, function () { self._tgMenu(); }, CardTable.Z_HUD);
        this._tgClose.setPosition(this._ppX(G.menu[0], 0), G.menu[1]);
    };

    /** Nen 5 ban Pharaoh (PusoyPharaoh.tableBg: man rong chi gian dai giua). */
    M._buildFelt = function () {
        TonkUi.preload();
        this._tgBg = PP.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
    };

    M._refreshSkin = function () {
        if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
        this._tgBg = PP.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
    };

    /** So co dau phay hang nghin (12,450) nhu mockup. */
    PP.commas = function (v) {
        var s = '' + Math.abs(v | 0), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return ((v | 0) < 0 ? '-' : '') + s + out;
    };

    /**
     * Vi goc tren phai (mockup): vien lapis "YOUR WALLET:" + dong xu + so tren nen vang, ngay trai nut MENU (co
     * G.walletK). Giu ten bien cu (_coinPlate / _coinLb / _coinXY / _coinBump) - xu bay va refreshCoins dung chung.
     */
    M._tgCoinTopRight = function () {
        var x = this._ppX(G.wallet[0], 1), y = G.wallet[1], k = G.walletK;
        if (!this._coinLb) {
            this._coinPlate = PP.img('pp_tb_wallet');
            this._coinPlate.setScale(this._coinPlate.getScale() * k);
            this.addChild(this._coinPlate, 6);
            this._coinIcon = new cc.Node();
            this.addChild(this._coinIcon, 7);
            this._coinCap = T('YOUR WALLET:', G.walletCap[2] * k, { color: WHITE, shadowColor: SH_BLUE });
            this.addChild(this._coinCap, 7);
            var lb = T('', G.walletNum[2] * k, { color: INK, shadow: false });
            this.addChild(lb, 7);
            var set0 = lb.setString;
            lb.setString = function (v) { set0.call(lb, PP.commas(v)); };
            this._coinLb = lb;
        }
        this._coinPlate.setPosition(x, y);
        this._coinCap.setPosition(x + G.walletCap[0] * k, y + G.walletCap[1] * k);
        this._coinLb.setPosition(x + G.walletNum[0] * k, y + G.walletNum[1] * k);
        this._coinLb.setString('' + CardProfile.coins());
        this._coinXY = { x: x + G.walletCoin * k, y: y };
        this._coinBump = this._coinPlate;
    };

    /**
     * "HAND n OF 4" goc tren trai: cartouche Codex (title/hand_n - cung bang to cua START bay ve) thu nho G.handW.
     * `_tgHandLbl` = node chua cartouche - dich bay / nhun (_tgPopIn) cua bang to; doi van = doi anh (_ppHandPlaque).
     */
    M._tgInfoLeft = function (rows) {
        var r = rows && rows[0];
        var txt = r ? (r.k + ' ' + r.v) : '';
        if (!this._tgHandLbl) {
            this._tgHandLbl = new cc.Node();
            this._tgHandLbl.setCascadeOpacityEnabled(true);
            this._tgHandLbl.setPosition(this._ppX(G.hand[0], 0), G.hand[1]);
            this.addChild(this._tgHandLbl, 7);
        }
        if (this._tgHandLbl._txt === txt) return;
        this._tgHandLbl._txt = txt;
        this._tgHandLbl.removeAllChildren(true);
        if (txt && this._ppHandPlaque) this._ppHandPlaque(this._tgHandLbl, txt, 0, 0, G.handW);
    };

    /** Cua hang / luat Pharaoh (PusoyPharaohShop.js / PusoyPharaohLobby.js) - chua co thi ban chung. */
    M._tgStore = function () {
        var self = this;
        if (PP.openShop) {
            return PP.openShop(this, {
                onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                onClose: function () { self.refreshCoins(); }
            });
        }
        return TgKit.table._tgStore.call(this);
    };
    M._tgRules = function () {
        if (PP.openRules) return PP.openRules(this);
        return TgKit.table._tgRules.call(this);
    };

    /**
     * MENU tha (mockup pp_menu): bang lapis vien vang (menu_panel.webp: tui vang / cuon giay / cua den da ve san)
     * ngay duoi nut MENU, ba dong SHOP / GAME RULES / LEAVE GAME (do). Man toi nhe (~58 % sang), nut MENU
     * sang de len tren man toi. Cham ngoai bang = dong. Ban test (TgKit.cheatOn) them nut CHEAT duoi bang.
     * 03/11 (anh: "ok nhe, them di"): bang 4 dong (Codex menu4.webp, them loa vang) - dong SOUND bat / tat ca nhac lan
     * tieng (CardSnd, luu theo may), cham dong do bang VAN MO; cong tac bat (long vang nut lapis phai) / tat (long lapis
     * toi nut trai).
     */
    // mockup pp_menu (nut 78.4 / 437.8) dich theo nut MENU moi (-20.4, +17.2): mep tren bang = chan nut (429,25 - giu
    // nguyen khi bang cao them). Dong = tam icon tren menu4.webp (px 102 / 193 / 278,5 / 370); o cham = giua cac vach
    // vang (px 55 | 150,5 | 235 | 321,5 | 410). Loa + song am gon trong cot icon (het px 130) - chu khong cham song am.
    var MENU = { panel: [130.6, 302.0], btn: [58.0, 455.0], lx: 105.2, rows: [372.6, 322.0, 274.5, 223.7],
                 rowB: [[345.6, 398.7], [298.7, 345.6], [250.6, 298.7], [201.5, 250.6]],
                 x0: 25.6, x1: 237.6, ph: 254.4, size: 17, dim: 107, swX: 198, swK: 0.54 };
    M._tgMenu = function () {
        var self = this, ox = this._ppX(0, 0);
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), this.W, this.H);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.12, MENU.dim));
        root.addChild(dim, 0);
        put(root, 'pp_tb_menu', MENU.btn[0] + ox, MENU.btn[1], 1);
        // goc `box` = MEP TREN giua bang: bung xuong tu duoi nut MENU
        var top = MENU.panel[1] + MENU.ph / 2;
        var box = new cc.Node();
        box.setPosition(MENU.panel[0] + ox, top);
        root.addChild(box, 2);
        put(box, 'pp_ui_menu4', 0, -MENU.ph / 2, 0);
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        var rows = [
            { label: 'SHOP', cb: function () { self._tgStore(); } },
            { label: 'SOUND', stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); PP.music('table'); }
                if (sw) { sw.on.setVisible(on); sw.off.setVisible(!on); }
            } },
            { label: 'GAME RULES', cb: function () { self._tgRules(); } },
            // thang hop hoi: PusoyTable.askLeave luc bang xep mo chi DONG bang (phim back), con mockup pp_leave hoi de len bang
            { label: 'LEAVE GAME', color: PP.RED, cb: function () { CardTable.prototype.askLeave.call(self); } }
        ];
        var rects = [], i;
        for (i = 0; i < rows.length; i++) {
            var lb = T(rows[i].label, MENU.size, { color: rows[i].color || WHITE, shadowColor: SH_BLUE, ax: 0 });
            lb.setPosition(MENU.lx - MENU.panel[0], MENU.rows[i] - top);
            box.addChild(lb, 2);
            if (rows[i].sound) {
                // cong tac (Codex pp_ui_sw_on / pp_ui_sw_off) sat vien phai dong SOUND
                var son = hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                sw = { on: PP.img('pp_ui_sw_on'), off: PP.img('pp_ui_sw_off') };
                sw.on.setScale(sw.on.getScale() * MENU.swK);
                sw.off.setScale(sw.off.getScale() * MENU.swK);
                sw.on.setPosition(MENU.swX - MENU.panel[0], MENU.rows[i] - top);
                sw.off.setPosition(MENU.swX - MENU.panel[0], MENU.rows[i] - top);
                sw.on.setVisible(son);
                sw.off.setVisible(!son);
                box.addChild(sw.on, 2);
                box.addChild(sw.off, 2);
            }
            var rb = MENU.rowB[i];
            rects.push(cc.rect(MENU.x0 + ox, rb[0], MENU.x1 - MENU.x0, rb[1] - rb[0]));
        }
        if (TgKit.cheatOn()) {
            var ch = PP.button(root, 'red', 'CHEAT', 120, function () { root.removeFromParent(true); self._tgCheat(); },
                               { size: 16, h: 40 });
            ch.setPosition(MENU.panel[0] + ox, top - MENU.ph - 26);
        }
        box.setScale(0.3);
        box.runAction(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function (touch) {
                var q = touch.getLocation();
                for (var k = 0; k < rects.length; k++) {
                    if (!cc.rectContainsPoint(rects[k], q)) continue;
                    if (rows[k].stay) { rows[k].cb(); return; }     // SOUND: bat / tat tai cho, bang van mo
                    root.removeFromParent(true);
                    snd('click');
                    rows[k].cb();
                    return;
                }
                root.removeFromParent(true);
            }
        }), root);
        root._onBack = function () { root.removeFromParent(true); };
        return root;
    };

    /**
     * Hop hoi (LEAVE GAME? va moi confirmBox khac): popup Pharaoh (PusoyPharaoh.askBox, mockup pp_leave).
     * LEAVE GAME? co cua den + dong "Back to the lobby - this match ends." + canh bao do (leaveWarning).
     */
    M.confirmBox = function (title, sub, onYes, onNo) {
        var leave = title === 'LEAVE GAME?';
        var p = PP.askBox(this, {
            title: title,
            sub: leave ? 'Back to the lobby - this match ends.' : null,
            warn: leave ? sub : null,
            art: leave ? 'pp_ui_door' : null,
            yes: leave ? 'LEAVE' : 'YES', no: leave ? 'STAY' : 'NO',
            onYes: onYes, onNo: onNo
        });
        if (!leave && sub) {
            var s = T(sub, 20, { serif: true, shadowColor: SH_BLUE });
            s.setPosition(0, 10);
            p.box.addChild(s, 3);
        }
        return p.node;
    };

    /** Nut emoji tron lapis canh avatar minh (mockup). */
    M._emoInit = function () {
        var self = this;
        if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
        var a = TonkUi.IMG.pp_tb_emoji;
        this._emoBtn = TonkUi.iconButton(this, 'pp_tb_emoji', a.w * PX, function () { self._emoPick(); }, 49);
        var sv0 = this._seat[0];
        this._emoBtn.setPosition(sv0.ax + G.emoji[0], sv0.ay + G.emoji[1]);
    };

    /**
     * Bang chon emoji: logic y TgKit._emoPick (cham o chon / cham ngoai dong / back cung dong), chi doi nen the trang
     * -> bang lapis vien vang hoa sen (Codex, cung kieu bang MENU) va le rong hon cho hoa sen goc.
     */
    M._emoPick = function () {
        var self = this;
        if (this._emoPanel) { this._emoPanel.removeFromParent(true); this._emoPanel = null; return; }
        var cols = 5, cell = 66, pad = 20;
        var pw = cols * cell + pad * 2, ph = Math.ceil(TgKit.EMO.length / cols) * cell + pad * 2;
        var bx = this._emoBtn ? this._emoBtn.getPositionX() : 106, by = this._emoBtn ? this._emoBtn.getPositionY() : 82;
        var px = Math.max(8, bx - 40), py = by + 26;
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        this._emoPanel = root;
        var a = TonkUi.IMG.pp_tb_emo_panel, panel = PP.img('pp_tb_emo_panel');
        var kx = panel.getScaleX() * pw / (a.w * PX), ky = panel.getScaleY() * ph / (a.h * PX);
        panel.setAnchorPoint(0, 0);
        panel.setPosition(px, py);
        panel.setScale(kx * 0.3, ky * 0.3);
        root.addChild(panel, 0);
        panel.runAction(cc.scaleTo(0.16, kx, ky).easing(cc.easeBackOut()));
        var rects = [], i;
        for (i = 0; i < TgKit.EMO.length; i++) {
            var cx = px + pad + (i % cols) * cell + cell / 2;
            var cy = py + ph - pad - Math.floor(i / cols) * cell - cell / 2;
            var ic = TonkUi.icon('emo_' + TgKit.EMO[i], 54, 54);
            ic.setPosition(cx, cy);
            root.addChild(ic, 1);
            rects.push({ key: TgKit.EMO[i], rect: cc.rect(cx - cell / 2, cy - cell / 2, cell, cell) });
        }
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (TonkUi.gone(root)) { PusoyPharaoh.unlisten(ls); return false; }
                return true;
            },
            onTouchEnded: function (touch) {
                var q = touch.getLocation();
                PusoyPharaoh.unlisten(ls);
                root.removeFromParent(true);
                self._emoPanel = null;
                for (var k = 0; k < rects.length; k++) {
                    if (cc.rectContainsPoint(rects[k].rect, q)) { snd('click'); self._emoShow(0, rects[k].key); return; }
                }
            }
        });
        cc.eventManager.addListener(ls, -60);
        root._onBack = function () {
            PusoyPharaoh.unlisten(ls);
            root.removeFromParent(true);
            self._emoPanel = null;
        };
    };

    /**
     * Emoji hien trong BONG BONG giay coi vien vang (Codex emo_bubble, 03/11 chieu - anh: "slot hien emoji lam giong
     * ben gin"): cach Gin - bong bong canh avatar, duoi nhon CHI VAO avatar, emoji to giua than; bung ra TU DAU DUOI,
     * lac nhe, mo di. Ghe phai lat ngang (duoi ben phai). Toa do: EMO_BUB.tip = dau duoi so voi avatar tung ghe.
     */
    var EMO_BUB = { tail: [-53.7, -46.7], body: [-0.1, 1.4], size: 56,
                    tip: { me: [40, 40], left: [44, -26], top: [44, -34], right: [-42, 10] } };
    M._emoShow = function (seat, key) {
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key]) return;
        if (sv.on === false) return;
        if (sv._emo) {
            try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('PUSOY: emoji cu da bi huy (bo qua)'); }
            sv._emo = null;
        }
        sv._emoLast = key;
        var t = EMO_BUB.tip[sv.side] || EMO_BUB.tip.left, fx = (sv.side === 'right') ? -1 : 1;
        // goc node = DAU DUOI (bung ra tu do); than bong bong lech (-tail) theo chieu lat
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(sv.ax + t[0], sv.ay + t[1]);
        var bub = PP.img('pp_tb_emo_bubble');
        bub.setPosition(-EMO_BUB.tail[0] * fx, -EMO_BUB.tail[1]);
        if (fx < 0) bub.setScaleX(-bub.getScaleX());
        node.addChild(bub, 0);
        var ic = TonkUi.icon('emo_' + key, EMO_BUB.size, EMO_BUB.size);
        ic.setPosition((EMO_BUB.body[0] - EMO_BUB.tail[0]) * fx, EMO_BUB.body[1] - EMO_BUB.tail[1]);
        node.addChild(ic, 1);
        this.addChild(node, CardTable.Z_HUD - 1);
        sv._emo = node;
        node.setScale(0.1);
        var wig = cc.sequence(cc.rotateTo(0.12, -5 * fx), cc.rotateTo(0.22, 5 * fx), cc.rotateTo(0.22, -3 * fx), cc.rotateTo(0.14, 0));
        node.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.12).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1.0),
            wig,
            cc.delayTime(Math.max(0.2, TgKit.EMO_SEC - 0.8)),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 0.6)),
            cc.callFunc(function () { if (sv._emo === node) sv._emo = null; }),
            cc.removeSelf()));
    };

    /**
     * Ban dung lan dau: ghe Pharaoh, dong ho huy chuong, nut READY / REARRANGE cua man cho (bang xep dong).
     * Thay PusoyTable._build (giu ten bien de cac ham luat dung chung).
     */
    M._build = function () {
        var i, self = this;
        this.S_ME = PP.G_SHOW.show.me.S; this.S_OPP = G.pyr.S;
        this.geo = [];
        var sides = PusoyTable.SIDES[this.nP];
        for (i = 0; i < this.nP; i++) this.geo.push(this._geoFor(sides[i]));
        this._seat = [];
        for (i = 0; i < this.nP; i++) {
            var sv = ppSeat(this, sides[i], 45);
            this._seat.push(sv);
        }
        this._tgCoinTopRight();
        this._infoX = 10; this._infoTop = 240; this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);

        // Dong ho huy chuong (bo cua man cho lan bang xep - mot dong ho chung).
        var tx = this._ppX(G.timer[0], 1);
        this._clockSp = put(this, 'pp_tb_timer', tx, G.timer[1], 6);
        this._clockLb = T('30', G.timerNum[2], { color: clockCol(1), shadowColor: SH_BLUE });
        this._clockLb.setPosition(tx + G.timerNum[0] - G.timer[0], G.timerNum[1]);
        this.addChild(this._clockLb, 7);
        // Man cho (bang xep DONG): READY vang + REARRANGE lapis dung cho READY / BACK cua bang xep.
        this._btnReady = this._ppBtn(this, 'ready', 'READY', function () { self._onReady(); });
        this._btnReady.setPosition(this._ppX(G.ready[0], 1), G.ready[1]);
        this._btnArr = this._ppBtn(this, 'back', 'REARRANGE', function () { self._ppRearrange(); }, 17);
        this._btnArr.setPosition(this._ppX(G.back[0], 1), G.back[1]);
        this._waitUi(false);

        this._hnSp = [];
        this._fx = new cc.Node();
        this.addChild(this._fx, 50);
        // bang READY! duoi chong bai tung bot (hien khi bot nop bai)
        this._ppReady = [];
        PP.music('table');
    };

    /**
     * Nut cot phai (mockup): 'auto' vang co icon phim, 'back' lapis, 'ready' (sang vang / tat xam). Cung giao dien
     * TgKit.button: setEnabled / isEnabled / setLabel / setAd / isAd. Bam luc tat KHONG goi cb.
     */
    M._ppBtn = function (parent, kind, label, cb, size) {
        var node = new cc.Node();
        var keyOn = (kind === 'ready') ? 'pp_tb_ready_on' : 'pp_tb_' + kind;
        var keyOff = (kind === 'ready') ? 'pp_tb_ready_off' : null;
        var a = TonkUi.IMG[keyOff || keyOn];
        var w = a.w * PX, h = a.h * PX;
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        var vis = new cc.Node();
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = PP.img(keyOn), off = keyOff ? PP.img(keyOff) : null;
        if (kind === 'ready') {
            // anh sang (co quang) va anh xam lech tam nhau mot chut tren mockup
            on.setPosition((G.readyOn[0] - G.ready[0]), (G.readyOn[1] - G.ready[1]));
        }
        vis.addChild(on, 0);
        if (off) vis.addChild(off, 0);
        var t = G[kind + 'Txt'];
        var col = (kind === 'back') ? WHITE : INK;
        var lb = T(label, size || t[2], { color: col, shadow: kind === 'back', shadowColor: SH_BLUE });
        lb.setPosition(t[0], t[1] - (kind === 'ready' ? 6 : 0));
        vis.addChild(lb, 2);
        var en = true, ad = false;
        var redraw = function () {
            on.setVisible(en || !off);
            if (off) off.setVisible(!en);
            lb.setColor(en ? col : cc.color(178, 178, 178));
        };
        redraw();
        node.setEnabled = function (v) { v = !!v; if (v === en) return; en = v; redraw(); };
        node.isEnabled = function () { return en; };
        node.setLabel = function (s) {
            lb.setString(s);
            var mw = w - (kind === 'auto' ? 70 : 26), lw = lb.getContentSize().width;
            lb.setScale(lw > mw ? mw / lw : 1);
        };
        node.setLabel(label);
        node.setAd = function (v) { ad = !!v; };
        node.isAd = function () { return ad; };
        node.lb = lb;
        PP.touchIn(node, vis, w, h, function () { if (en && cb) cb(); });
        parent.addChild(node, 8);
        return node;
    };

    /**
     * Hinh hoc mot ghe. Bot: chong kim tu thap 3/5/5 la up canh avatar; minh: kim tu thap ngua nho canh avatar
     * (luc dong bang xep). `bx, by` = tam cum (hang giua) - nhan ten bo / CRACK dat theo do.
     */
    M._geoFor = function (side) {
        var g = { side: side };
        if (side === 'me') {
            // 03/11 chieu (anh: "khi an ready thi bo minh thu ve vi tri nhu khi so bai chu ko ve gan avatar"): dong bang
            // xep = cum 3 hang dung cho LAT BAI (PusoyPharaohShow S.show.me), khong con kim tu thap nho canh avatar.
            var m = PP.G_SHOW.show.me;
            g.S = m.S; g.step = m.step; g.rowH = m.dyF; g.fan = 0; g.arc = 0;
            g.bx = this._ppX(m.x, m.ax); g.by = m.y;
            g.ax = this._seatX('me'); g.ay = G.seat.me.y; g.dir = 1;
        } else {
            var p = G.pyr[side];
            g.S = G.pyr.S; g.step = G.pyr.step; g.rowH = G.pyr.dy; g.fan = 0; g.arc = 0;
            g.bx = this._ppX(p[0], p[2]); g.by = p[1] + G.pyr.plateDY + G.pyr.dy;
            g.ax = this._seatX(side); g.ay = G.seat[side].y; g.dir = side === 'right' ? -1 : 1;
            g.px = g.ax;
            g.plateX = g.bx; g.plateY = p[1];
        }
        g.cardW = CardSprite.W * g.S;
        g.cardH = CardSprite.H * g.S;
        return g;
    };

    M._seatX = function (side) { var s = G.seat[side]; return this._ppX(s.x, s.ax); };

    /**
     * O thu `k` cua hang `r` tai ghe `s`. Hang 0 (3 la) tren cung, hang 2 duoi cung (de len). Luc CHIA
     * (`_ppMode` 'deal') bai minh la mot quat 13 la up giua day man (mockup pp_deal).
     */
    M._slotPos = function (s, r, k) {
        var g = this.geo[s], cap = PusoyTable.CAP[r], p;
        if (s === 0 && this._ppMode === 'deal') {
            // quat CHUAN (03/11 toi, anh: "bai xep hinh quat chua chuan va dep"): 13 la xoay quanh MOT tam duoi day man,
            // cach deu tren cung tron ban kinh R, nghieng dung theo ban kinh. (Truoc: x deu + y gay khuc |t| -> dinh nhon.)
            var f = G.fan, n = (r === 0) ? k : (r === 1 ? 3 + k : 8 + k), rad = Math.PI / 180;
            var a = (n / 12 - 0.5) * 2 * f.rot * rad, R = f.span / 2 / Math.sin(f.rot * rad);
            p = cc.p(this._ppX(f.x, f.ax) + R * Math.sin(a), f.top - R * (1 - Math.cos(a)));
            p.rot = a / rad;
            p.S = f.S;
            return p;
        }
        if (this._ppMode === 'show' || this._ppMode === 'sum' || s === 0) return this._ppShowPos(s, r, k);
        var w = g.cardW + (cap - 1) * g.step;
        p = cc.p(g.bx - w / 2 + g.cardW / 2 + k * g.step, g.by + (1 - r) * g.rowH);
        p.rot = 0;
        p.S = g.S;
        return p;
    };

    /** Bay + xoay + doi co ve o. */
    M._flyTo = function (sp, p, dur) {
        sp.moveTo(p.x, p.y, dur);
        sp.stopActionByTag(PusoyTable.TAG_ROT);
        var a = (p.S !== undefined) ? cc.spawn(cc.rotateTo(dur, p.rot || 0), cc.scaleTo(dur, p.S))
                                    : cc.rotateTo(dur, p.rot || 0);
        a.setTag(PusoyTable.TAG_ROT);
        sp.runAction(a);
    };

    /**
     * Chia: bai minh vao quat up giua day man, bot vao chong kim tu thap. Xong chia -> che do 'table'. La lay tu
     * CHONG BAI THAT giua ban (PusoyPharaohShow._ppPile): dang o cho tim nguoi thi truot ve giua truoc.
     * 05/11 (anh: "khi chia bai thi la tren cung bay ra moi hop logic"): la chia thu i = la DINH chong (z chong 100 +
     * total - i); luc roi chong la len z BAY (tren ca chong: 100 + total + 1 + i - la sau tren la truoc), cham cho moi
     * dat z dich. Truoc day dat z dich (10..42) NGAY luc roi chong -> la chui XUONG DUOI chong (nhin nhu rut tu day).
     * 05/11 chieu (anh duyet doi tieng chia "leng keng" cho moi game bai, nhu Pusoy Dos v10): truoc day moi la mot tieng
     * 'deal' (res/CardSnd/s_deal0..2) LUC ROI chong, cach 0,045 s; gio 'toss' (s_toss0 / s_toss1 xen ke - tieng la DAP
     * xuong ban) o callFunc CHAM cho cua la, khong day hon mot tieng moi PP_DEAL_SND_MIN giay (nhip 0,045 s / la -> 3 la
     * mot tieng, 0,135 s).
     */
    var PP_DEAL_GAP = 0.045, PP_DEAL_SND_MIN = 0.11;
    M._deal = function () {
        var self = this, s, r, k, i = 0, total = 13 * this.nP, t0 = 0;
        this._ppMode = 'deal';
        if (this._ppPile && this._ppPileAt !== 'deal') { this._ppPile('deal', 0.25); t0 = 0.3; }
        // la thu q co tieng (chi so xen ke) neu cach la co tieng truoc >= PP_DEAL_SND_MIN, khong thi -1
        var sndK = [], lastT = -1, kS = 0, q;
        for (q = 0; q < total; q++) {
            if (lastT < 0 || q * PP_DEAL_GAP - lastT >= PP_DEAL_SND_MIN - 1e-6) { sndK.push(kS++); lastT = q * PP_DEAL_GAP; }
            else sndK.push(-1);
        }
        for (r = 0; r < 3; r++) {
            for (k = 0; k < PusoyTable.CAP[r]; k++) {
                for (s = 0; s < this.nP; s++) {
                    (function (sp, p, delay, last, seat, rr, kk, zF, sk) {
                        var zT = seat === 0 ? 30 + (rr === 0 ? kk : (rr === 1 ? 3 + kk : 8 + kk)) : 10 + rr * 10 + kk;
                        sp.runAction(cc.sequence(
                            cc.delayTime(delay),
                            cc.callFunc(function () { sp.stopActionByTag(CardSprite.TAG_MOVE); sp.setLocalZOrder(zF); }),
                            cc.show(),
                            cc.spawn(cc.moveTo(0.22, p.x, p.y).easing(cc.easeSineOut()),
                                     cc.scaleTo(0.22, p.S),
                                     cc.rotateTo(0.22, p.rot || 0)),
                            cc.callFunc(function () {
                                sp.setLocalZOrder(zT);
                                if (sk >= 0) snd('toss', sk % 2);
                                if (last) { self._dealt = true; self._hideSlots(); self._botsReady(); self._tryArrangeMine(); }
                            })));
                    })(this.sp[s][r][k], this._slotPos(s, r, k), t0 + i * PP_DEAL_GAP, i === total - 1, s, r, k, 100 + total + 1 + i, sndK[i]);
                    i++;
                }
            }
        }
        this._ppDealFx(true);
    };

    /** Chu "DEALING..." + chong bai giua ban luc chia (mockup pp_deal) - ve o phan 2 (hieu ung). */
    M._ppDealFx = function () {};

    M._waitUi = function (on) {
        var gui = !!this._gui;
        this._clockSp.setVisible(on);
        this._clockLb.setVisible(on);
        this._btnReady.setVisible(on && !gui);
        this._btnArr.setVisible(on && !gui);
        this._btnReady.setEnabled(on);
        this._btnArr.setEnabled(on);
        this._syncMarks(on && !gui);
    };

    /** Dau dung / sai canh kim tu thap bai minh (man cho). Co dau sai thi READY xam. */
    M._syncMarks = function (on) {
        var r;
        if (!this.geo || !this.geo[0] || !this.rows) return;
        var g = this.geo[0];
        if (!this._mkSp) {
            this._mkSp = [];
            for (r = 0; r < 3; r++) {
                var nd = new cc.Node();
                this.addChild(nd, 45);
                this._mkSp.push(nd);
            }
        }
        if (!on || this.phase !== 'WAIT' || this._gui) {
            for (r = 0; r < 3; r++) this._mkSp[r].setVisible(false);
            return;
        }
        var bad = PusoyState.foulWhere(this._setting(), this.rules);
        var redA = (bad === 0) ? 1 : (bad === 1 ? 0 : -1);
        var redB = (bad === 0) ? 2 : (bad === 1 ? 1 : -1);
        var w = g.cardW + (PusoyTable.CAP[2] - 1) * g.step;
        for (r = 0; r < 3; r++) {
            var nd2 = this._mkSp[r];
            nd2.removeAllChildren(true);
            nd2.setVisible(true);
            nd2.setPosition(g.bx + w / 2 + 18, this._slotPos(0, r, 0).y);
            var mk = PP.img((r === redA || r === redB) ? 'pp_tb_bad' : 'pp_tb_ok');
            mk.setScale(mk.getScale() * 26 / G.markD);
            nd2.addChild(mk);
        }
        this._btnReady.setEnabled(bad < 0);
    };

    /** Doi ten / avatar 3 doi thu theo bo 24 mat Pharaoh (ten di theo mat) roi chia nhu cu. */
    M._newHand = function (seed) {
        var sc = this.scene;
        if (!sc.identities || sc.identities.names.length !== this.nP || !sc.identities._pp) {
            var id = TgKit.pickIdentities(sc.tableSeed || seed || ((Date.now() & 0x7fffffff) | 1), this.nP, PP.AV_POOL);
            for (var q = 1; q < id.names.length; q++) id.names[q] = PP.avName(id.avKeys[q]) || id.names[q];
            id.avKeys[0] = PP.AV_ME;
            id._pp = true;
            sc.identities = id;
        }
        this._ppMode = 'deal';
        var out = this._pt_newHand(seed);
        // o nen toi DrawNode duoi chong bai cua ban cu: ban Pharaoh co chong bai ve (_ppDealFx)
        for (var i = 0; i < (this._slots || []).length; i++) this._slots[i].setVisible(false);
        return out;
    };

    /** Vi tri cum bai luc so / tong ket - phan 2. */
    M._ppShowPos = function (s, r, k) {
        var g = this.geo[s], cap = PusoyTable.CAP[r];
        var w = g.cardW + (cap - 1) * g.step;
        var p = cc.p(g.bx - w / 2 + g.cardW / 2 + k * g.step, g.by + (1 - r) * g.rowH);
        p.rot = 0; p.S = g.S;
        return p;
    };

    /* == cho: dong ho huy chuong ========================================== */

    /**
     * 09/11 (LUAT CHUNG dem nguoc, cong thuc Poker / Tonk / Gin - LUAT_AGENT_0911): mau theo phan thoi gian CON lai f
     * (1 -> 0) - f >= G.clockCol.hold xanh la tron, roi xanh -> vang (toi .mid) -> do (f = 0); so nang .lift ve trang.
     */
    function clockCol(f) {
        var C = G.clockCol, R = C.ring, a, b, u, c, k = C.lift;
        if (f >= C.hold) c = R[0];
        else {
            if (f >= C.mid) { a = R[1]; b = R[0]; u = (f - C.mid) / (C.hold - C.mid); }
            else { a = R[2]; b = R[1]; u = Math.max(0, f) / C.mid; }
            c = cc.color(Math.round(a.r + (b.r - a.r) * u), Math.round(a.g + (b.g - a.g) * u), Math.round(a.b + (b.b - a.b) * u));
        }
        return cc.color(Math.round(c.r + (255 - c.r) * k), Math.round(c.g + (255 - c.g) * k), Math.round(c.b + (255 - c.b) * k));
    }
    PP.clockCol = clockCol;

    M._startWait = function () {
        if (this.phase !== 'WAIT') return;
        this._ppMode = 'table';
        this._left = PusoyDefs.ARRANGE_SEC;
        this._clockLb.setString('' + this._left);
        this._clockLb.setColor(clockCol(1));
        if (this._clockLb.lb) { this._clockLb.lb.stopAllActions(); this._clockLb.lb.setOpacity(255); }
        this._waitUi(true);
        this.unschedule(this._tick);
        this.schedule(this._tick, 1.0);
        this._clockShake(this._left);
    };

    /** Huy chuong lac nhe; tu 10 s lac manh dan, tu 5 s so do nhap nhay. */
    M._clockShake = function (left) {
        var sp = this._clockSp;
        sp.stopAllActions();
        sp.setRotation(0);
        var amp = 3, gap = 1.6, dt = 0.12;
        if (left <= 10) { amp = 4 + (10 - left) * 1.2; gap = Math.max(0.05, 0.9 - (10 - left) * 0.09); dt = 0.07; }
        sp.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(dt, -amp), cc.rotateTo(dt, amp), cc.rotateTo(dt, -amp * 0.6),
            cc.rotateTo(dt, amp * 0.6), cc.rotateTo(dt, 0), cc.delayTime(gap))));
        if (left <= 5 && this._clockLb.lb) {
            this._clockLb.lb.stopAllActions();
            this._clockLb.lb.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.18, 90), cc.fadeTo(0.18, 255))));
        }
    };

    M._tick = function () {
        if (this.phase !== 'WAIT') { this.unschedule(this._tick); return; }
        if (this._tgPopupOpen()) return;
        this._left--;
        if (this._left < 0) this._left = 0;
        this._clockLb.setString('' + this._left);
        if (this._left > 0 && this._left <= 3) snd('tick');      // 3 giay cuoi pha xep cua MINH: tic tac moi giay
        // 09/11: mau so theo luat chung (xanh tron > nua thoi gian -> vang -> do) - truoc: trang, do tu 5 giay cuoi
        this._clockLb.setColor(clockCol(this._left / PusoyDefs.ARRANGE_SEC));
        if (this._left <= 10 && this._left > 0) this._clockShake(this._left);
        if (this._left <= 0) this._timeUp();
    };

    /** Bang "READY!" vang duoi chong bai cua ghe (mockup) - ghe minh: dau READY! len kim tu thap. */
    M._stamp = function (s) {
        var g = this.geo[s];
        snd('flip');
        if (s === 0) {
            var w0 = PP.img('pp_tb_ready_plate');
            var t0 = T('READY!', G.pyr.readySize, { color: INK, shadow: false });
            var nd0 = new cc.Node();
            nd0.addChild(w0, 0);
            t0.setPosition(0, 0.8);
            nd0.addChild(t0, 1);
            // DUOI hang SAU cua cum nhu ghe bot (03/11 toi, anh: "nhan ready moi nguoi o duoi, cua minh tu nhien lai o tren,
            // cho xuong duoi"); cum minh (S.show.me.y) da nang len cho chua cho bang tren vien ban
            var f0 = this._slotPos(0, 2, 2);
            nd0.setPosition(g.bx, f0.y - g.cardH / 2 - G.pyr.meReadyDY);
            this._ppMyStamp = nd0;
            nd0.setCascadeOpacityEnabled(true);
            this._fx.addChild(nd0, 5);
            this._ppPop(nd0);
            if (!this._stamps) this._stamps = [];
            this._stamps.push(nd0);
            return;
        }
        var nd = new cc.Node();
        nd.setCascadeOpacityEnabled(true);
        nd.addChild(PP.img('pp_tb_ready_plate'), 0);
        var t = T('READY!', G.pyr.readySize, { color: INK, shadow: false });
        t.setPosition(0, 0.8);
        nd.addChild(t, 1);
        nd.setPosition(g.plateX, g.plateY);
        this.addChild(nd, 46);
        this._ppPop(nd);
        this._ppReady[s] = nd;
        if (!this._stamps) this._stamps = [];
        this._stamps.push(nd);
    };

    /** Nay vao: to x2,2 -> co that, hien dan. */
    M._ppPop = function (nd, k0) {
        k0 = k0 || nd.getScale();
        nd.setScale(k0 * 2.2);
        nd.setOpacity(0);
        nd.runAction(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.28, k0).easing(cc.easeBackOut())));
    };

    /**
     * Bot dang xep (03/11 chieu, anh: "doi thu cho random doi bai nhu dang choi that"): ban goc doi cho hai la up moi
     * 0,2-0,4 s trong 0,18 s - la nho giong het nhau nen chi thay nhay. Nay nhu nguoi: NHAC mot la len (to ra, noi len
     * tren chong), dua sang cho la kia trong ~0,4 s, la kia truot ve cho cu; nghi 0,5-1,3 s roi doi tiep; doi khi
     * nhac hai cap lien. Dung khi bot READY / het pha cho.
     */
    M._botArrangeFx = function (seat) {
        var self = this, all = [], r, k;
        for (r = 0; r < 3; r++) for (k = 0; k < PusoyTable.CAP[r]; k++) all.push([r, k]);
        var swap = function () {
            var a = all[(Math.random() * all.length) | 0], b = a, n = 0;
            while (b[0] === a[0] && b[1] === a[1] && n++ < 8) b = all[(Math.random() * all.length) | 0];
            if (b === a) return;
            var spA = self.sp[seat][a[0]][a[1]], spB = self.sp[seat][b[0]][b[1]];
            if (!spA || !spB) return;
            var pa = self._slotPos(seat, a[0], a[1]), pb = self._slotPos(seat, b[0], b[1]);
            self.sp[seat][a[0]][a[1]] = spB;
            self.sp[seat][b[0]][b[1]] = spA;
            spA.setLocalZOrder(60);
            spB.setLocalZOrder(10 + a[0] * 10 + a[1]);
            spA.moveTo(pb.x, pb.y + 3, 0.34);
            spA.stopActionByTag(PusoyTable.TAG_ROT);
            var up = cc.sequence(cc.scaleTo(0.12, pb.S * 1.28).easing(cc.easeSineOut()), cc.delayTime(0.16),
                                 cc.spawn(cc.scaleTo(0.14, pb.S).easing(cc.easeSineIn()), cc.moveBy(0.14, 0, -3)),
                                 cc.callFunc(function () { spA.setLocalZOrder(10 + b[0] * 10 + b[1]); }));
            up.setTag(PusoyTable.TAG_ROT);
            spA.runAction(up);
            self._flyTo(spB, pa, 0.3);
        };
        var tick = function () {
            if (!self.getParent() || self._gone) return;
            if (self._ready[seat] || self.phase === 'REVEAL' || self._ppMode === 'show' || self._ppMode === 'sum') return;
            swap();
            if (Math.random() < 0.3) self.scheduleOnce(function () {
                if (self.getParent() && !self._ready[seat] && self.phase !== 'REVEAL' && self._ppMode !== 'show') swap();
            }, 0.42);
            self.scheduleOnce(tick, 0.55 + Math.random() * 0.8);
        };
        this.scheduleOnce(tick, 0.25 + Math.random() * 0.5);
    };

    /** Con ai CHUA nop bai (minh hoac bot)? */
    M._ppAllReady = function () {
        for (var i = 0; i < this.nP; i++) if (!this._ready[i]) return false;
        return true;
    };

    /**
     * READY (bang xep hoac nut man cho): nop nhu cu; 03/11 chieu (anh: "co lua chon sep lai nhu ban cu") - trong luc
     * doi thu CHUA xep xong van con nut REARRANGE de mo lai bang (rut READY, dong ho chay tiep). Het gio / xep loi /
     * ca ban da READY thi khong.
     */
    M._onReady = function () {
        this._pt_onReady();
        this._ppArrSync();
    };

    M._checkAllReady = function () {
        this._pt_checkAllReady();
        this._ppArrSync();
    };

    M._ppCanUnready = function () {
        return this.phase === 'LOCKED' && !this._ppAllReady() && this._left > 0 && !this._foulEarly && !this._done;
    };

    /** Nut REARRANGE luc da READY: chi hien khi con rut READY duoc (cung cho nut BACK cot phai). */
    M._ppArrSync = function () {
        if (this.phase === 'WAIT') return;
        var on = this._ppCanUnready();
        this._btnArr.setVisible(on);
        this._btnArr.setEnabled(on);
    };

    /** REARRANGE: dang cho -> mo bang; da READY ma doi thu chua xong -> rut READY roi mo bang. */
    M._ppRearrange = function () {
        if (this._ppCanUnready()) {
            this.phase = 'WAIT';
            this._ready[0] = false;
            if (this.state && this.state.locked) this.state.locked[0] = false;
            if (this._ppMyStamp) {
                var st = this._stamps || [], i;
                for (i = st.length - 1; i >= 0; i--) if (st[i] === this._ppMyStamp) st.splice(i, 1);
                if (this._ppMyStamp.getParent()) this._ppMyStamp.removeFromParent(true);
                this._ppMyStamp = null;
            }
            this.unschedule(this._tick);
            this.schedule(this._tick, 1.0);
            this._clockShake(this._left);
        }
        this._openArrange(true);
    };

    /* == bang XEP tren ban (khay kim tu thap) ============================= */

    /**
     * Mo bang xep: ba khay vang giua ban, ten bo + sao ben trai, dau dung/sai + nut doi ben phai, AUTO / BACK /
     * READY cot phai, "TAP TWO CARDS TO SWAP" duoi cung. KHONG con nen toi phu man: ghe, chong bai bot, vi, MENU
     * van thay va bam duoc (mockup pp_menu: menu mo de len bang xep).
     */
    M._openArrange = function (fromTable) {
        if (this.phase !== 'WAIT' || this._gui) return;
        var self = this, r, k, i;
        var gui = new cc.Node();
        this.addChild(gui, 60);
        this._gui = gui;
        this._waitUi(true);

        gui.S = G.rows.S[1];
        gui.cardW = CardSprite.W * G.rows.S[0]; gui.cardH = CardSprite.H * G.rows.S[0];
        gui.rows = [this.rows[0].slice(), this.rows[1].slice(), this.rows[2].slice()];
        gui.map = {};
        gui.sel = -1;
        gui.drag = null;
        // lop bat cham (duoi nut, tren ban): khong nuot cham ngoai la -> MENU / emoji van bam duoc
        gui.scrim = new cc.Node();
        gui.addChild(gui.scrim, 0);

        // khay: lop sau (z 1..3) duoi la, dai hieroglyph truoc (z 100..102) de len chan la; ban sang khi hop le
        gui.tray = []; gui.trayG = [];
        for (r = 0; r < 3; r++) {
            var tb = put(gui, 'pp_tb_tray' + r + '_b', this._ppX(G.tray.b[r][0]), G.tray.b[r][1], 1 + r);
            var tf = put(gui, 'pp_tb_tray' + r + '_f', this._ppX(G.tray.f[r][0]), G.tray.f[r][1], 100 + r);
            var gb = put(gui, 'pp_tb_trayg' + r + '_b', this._ppX(G.tray.gb[r][0]), G.tray.gb[r][1], 1 + r);
            var gf = put(gui, 'pp_tb_trayg' + r + '_f', this._ppX(G.tray.gf[r][0]), G.tray.gf[r][1], 100 + r);
            gui.tray.push([tb, tf]);
            gui.trayG.push([gb, gf]);
        }

        // Ten bo + sao + chu FRONT/MIDDLE/BACK ben trai, dau dung/sai ben phai moi hang.
        gui.hn = []; gui.stars = []; gui.mark = []; gui.caps = [];
        var L = G.label, lx = this._ppX(L.x);
        for (r = 0; r < 3; r++) {
            var hn = new cc.Node();
            hn.setPosition(lx, L.starY[r]);
            gui.addChild(hn, 103);
            gui.hn.push(hn);
            var st = new cc.Node();
            st.setPosition(lx, L.starY[r]);
            gui.addChild(st, 103);
            gui.stars.push(st);
            var cap = tableText(PusoyDefs.CHI_NAME[r], L.capSize, { outlineW: 0.9 });
            cap.setPosition(lx, L.starY[r] + L.capDY);
            gui.addChild(cap, 103);
            gui.caps.push(cap);
            var mk = new cc.Node();
            mk.setPosition(this._ppX(G.marks[r][0]), G.marks[r][1]);
            gui.addChild(mk, 103);
            gui.mark.push(mk);
        }

        for (r = 0; r < 3; r++) {
            for (k = 0; k < gui.rows[r].length; k++) {
                var id = gui.rows[r][k];
                var sp = new CardSprite(id, true);
                sp._isCard = true;
                var p = this._guiSlot(r, k);
                if (fromTable && this.map[id]) {
                    var mp = this.map[id];
                    sp.setScale(mp.getScale());
                    sp.setPosition(mp.getPositionX(), mp.getPositionY());
                    sp.setRotation(mp.getRotation());
                    this.map[id].setVisible(false);
                    sp.runAction(cc.spawn(cc.moveTo(0.35, p.x, p.y).easing(cc.easeSineInOut()),
                                          cc.scaleTo(0.35, G.rows.S[r]), cc.rotateTo(0.35, 0)));
                } else {
                    sp.setScale(G.rows.S[r]);
                    sp.setPosition(p.x, p.y);
                }
                gui.addChild(sp, 10 + r * 10 + k);
                gui.map[id] = sp;
            }
        }

        // Nut doi nhanh hai hang giua / duoi.
        gui.swapP = cc.p(this._ppX(G.swap[0]), G.swap[1]);
        gui.swapSp = put(gui, 'pp_tb_swap', gui.swapP.x, gui.swapP.y, 104);

        var hint = tableText('TAP TWO CARDS TO SWAP', G.hint[2], { outlineW: 1.4 });
        hint.setPosition(this._ppX(G.hint[0]), G.hint[1]);
        gui.addChild(hint, 103);

        gui.btnAuto = this._ppBtn(gui, 'auto', 'AUTO', function () { self._guiAuto(); });
        gui.btnAuto.setPosition(this._ppX(G.auto[0], 1), G.auto[1]);
        gui.btnAuto.setAd(true);
        gui.btnReady = this._ppBtn(gui, 'ready', 'READY', function () {
            self._closeArrange(true);
            self._onReady();
        });
        gui.btnReady.setPosition(this._ppX(G.ready[0], 1), G.readyArr);
        gui.autoIdx = 0;
        this._guiRing = null; this._guiRingSp = null; this._guiLb = null;

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._guiBegan(t.getLocation()); },
            onTouchMoved: function (t) { self._guiMoved(t.getLocation()); },
            onTouchEnded: function (t) { self._guiEnded(t.getLocation()); },
            onTouchCancelled: function () { self._guiEnded(null); }
        }), gui.scrim);

        if (fromTable) {
            gui.anim = true;
            var kids0 = gui.getChildren(), q;
            for (q = 0; q < kids0.length; q++) {
                if (kids0[q] !== gui.scrim && !kids0[q]._isCard) kids0[q].setVisible(false);
            }
            this.scheduleOnce(function () {
                if (self._gui !== gui) return;
                gui.anim = false;
                var kids = gui.getChildren(), i2;
                for (i2 = 0; i2 < kids.length; i2++) kids[i2].setVisible(true);
                var r2, k2;
                for (r2 = 0; r2 < 3; r2++) {
                    for (k2 = 0; k2 < gui.rows[r2].length; k2++) {
                        var sp2 = gui.map[gui.rows[r2][k2]];
                        if (!sp2) continue;
                        var q2 = self._guiSlot(r2, k2);
                        sp2.stopAllActions();
                        sp2.setScale(G.rows.S[r2]);
                        sp2.setRotation(0);
                        sp2.setPosition(q2.x, q2.y);
                    }
                }
                self._guiRefresh();
            }, 0.36);
        }
        this._guiRefresh();
        void i;
    };

    M._guiSlot = function (r, k) {
        var R = G.rows, cap = PusoyTable.CAP[r];
        return cc.p(this._ppX(R.x[r]) + (k - (cap - 1) / 2) * R.step[r], R.y[r]);
    };

    /** La duoi diem `p` (co la tung hang khac nhau). `skip` = la dang keo. */
    M._guiCardAt = function (p, skip) {
        var gui = this._gui, r, k, best = -1, bd = 0;
        for (r = 0; r < 3; r++) {
            var hw = CardSprite.W * G.rows.S[r] / 2 + 2, hh = CardSprite.H * G.rows.S[r] / 2 + 2;
            for (k = gui.rows[r].length - 1; k >= 0; k--) {
                var id = gui.rows[r][k];
                if (id === skip) continue;
                var sp = gui.map[id];
                var dx = p.x - sp.getPositionX(), dy = p.y - sp.getPositionY();
                if (Math.abs(dx) > hw || Math.abs(dy) > hh) continue;
                var d = dx * dx + dy * dy;
                if (best < 0 || d < bd) { best = id; bd = d; }
            }
        }
        return best;
    };

    /** Cham bang xep: nut doi / la. Cham ngoai la KHONG nuot (MENU, emoji, nut van bam duoc). */
    M._guiBegan = function (p) {
        if (!this._gui) return false;
        var gui = this._gui;
        if (gui.anim) return true;
        if (Math.abs(p.x - gui.swapP.x) <= 24 && Math.abs(p.y - gui.swapP.y) <= 24) {
            snd('meld');        // ca hang giua <-> hang sau doi cho
            var mid = gui.rows[1]; gui.rows[1] = gui.rows[2]; gui.rows[2] = mid;
            gui.sel = -1;
            var k0 = PX;
            gui.swapSp.stopAllActions();
            gui.swapSp.setScale(k0);
            gui.swapSp.runAction(cc.spawn(cc.rotateBy(0.3, 180),
                cc.sequence(cc.scaleTo(0.15, k0 * 1.25), cc.scaleTo(0.15, k0))));
            this._guiRefresh();
            return true;
        }
        var id = this._guiCardAt(p);
        if (id < 0) return false;
        var sp = gui.map[id];
        gui.drag = { id: id, p0: p, moved: false };
        sp.setLocalZOrder(500);
        sp.stopActionByTag(CardSprite.TAG_MOVE);
        return true;
    };

    /** Ve lai bang: vi tri la (co theo hang), ten bo + sao, dau dung/sai, khay sang khi hop le. */
    M._guiRefresh = function () {
        var gui = this._gui;
        if (!gui) return;
        if (gui._ppAutoSnd !== undefined && gui.autoIdx !== gui._ppAutoSnd) { gui._ppAutoSnd = undefined; snd('meld'); }
        var r, k, i;
        for (r = 0; r < 3; r++) {
            for (k = 0; k < gui.rows[r].length; k++) {
                var id = gui.rows[r][k], sp = gui.map[id];
                var p = this._guiSlot(r, k);
                sp.setLocalZOrder(10 + r * 10 + k);
                if (gui.anim) continue;
                sp.stopActionByTag(PusoyTable.TAG_ROT);
                var sa = cc.scaleTo(0.12, G.rows.S[r]);
                sa.setTag(PusoyTable.TAG_ROT);
                sp.runAction(sa);
                if (gui.sel === id) {
                    sp.moveTo(p.x, p.y + 14, 0.12);
                    sp.setColor(cc.color(255, 236, 150));
                } else {
                    sp.moveTo(p.x, p.y, 0.12);
                    sp.setColor(cc.color(255, 255, 255));
                }
            }
        }
        var set = this._guiSetting();
        var bad = PusoyState.foulWhere(set, this.rules);
        var redA = (bad === 0) ? 1 : (bad === 1 ? 0 : -1);
        var redB = (bad === 0) ? 2 : (bad === 1 ? 1 : -1);
        var L = G.label;
        for (r = 0; r < 3; r++) {
            var sc = (r === 0) ? PokerEval.score3(gui.rows[0], this.rules.frontAllowsStraight)
                               : PokerEval.score5(gui.rows[r]);
            gui.hn[r].removeAllChildren(true);
            var nm = PP.handName(sc);
            var two = nm.length > 10 && nm.indexOf(' ') > 0;
            if (two) {
                var cut = nm.lastIndexOf(' ', Math.ceil(nm.length / 2) + 1);
                if (cut < 0) cut = nm.indexOf(' ');
                var l1 = tableText(nm.slice(0, cut), L.nameSize), l2 = tableText(nm.slice(cut + 1), L.nameSize);
                l1.setPosition(0, L.name2DY[0]); l2.setPosition(0, L.name2DY[1]);
                gui.hn[r].addChild(l1); gui.hn[r].addChild(l2);
            } else {
                var l0 = tableText(nm, L.nameSize);
                l0.setPosition(0, L.nameDY);
                gui.hn[r].addChild(l0);
            }
            // hang TRUOC ten mot dong (mockup pp_valid "ONE PAIR"): ca khoi ten + sao + FRONT nhich len, dinh khoi giu cho
            var up = (r === 0 && !two) ? L.front1 : 0;
            gui.hn[r].setPositionY(L.starY[r] + up);
            gui.stars[r].setPositionY(L.starY[r] + up);
            if (gui.caps && gui.caps[r]) gui.caps[r].setPositionY(L.starY[r] + L.capDY + up);
            // Sao suc manh: phan vi cua chi so voi chi cung loai bot that nop.
            var key = ['front', 'middle', 'back'][r];
            var pct = PusoyArrange.pct(PusoyDefs.PCT[key], sc);
            var n = 1 + Math.min(4, Math.floor(pct * 5));
            gui.stars[r].removeAllChildren(true);
            for (i = 0; i < 5; i++) {
                var stp = PP.img(i < n ? 'pp_tb_star_on' : 'pp_tb_star_off');
                stp.setPosition((i - 2) * L.starStep, 0);
                gui.stars[r].addChild(stp);
            }
            var isRed = (r === redA || r === redB);
            gui.mark[r].removeAllChildren(true);
            gui.mark[r].addChild(PP.img(isRed ? 'pp_tb_bad' : 'pp_tb_ok'));
            gui.tray[r][0].setVisible(bad >= 0); gui.tray[r][1].setVisible(bad >= 0);
            gui.trayG[r][0].setVisible(bad < 0); gui.trayG[r][1].setVisible(bad < 0);
        }
        gui.btnReady.setEnabled(bad < 0);
    };

    /**
     * Dong bang xep: bai bay ve kim tu thap canh avatar minh, khay / nut tat, go bang. `apply` = lay cach xep
     * dang o bang; `force` = lay CA KHI bang dang loi (het gio - xem `_timeUp`).
     */
    M._closeArrange = function (apply, force) {
        var gui = this._gui;
        if (!gui) return;
        if (apply) {
            var s = this._guiSetting();
            if (force || !PusoyState.isFoul(s, this.rules)) {
                this.rows = [s.front.slice(), s.middle.slice(), s.back.slice()];
                for (var r0 = 0; r0 < 3; r0++) for (var k0 = 0; k0 < this.rows[r0].length; k0++) this.sp[0][r0][k0] = this.map[this.rows[r0][k0]];
            } else {
                this._toast(PusoyState.isFoul(this._setting(), this.rules) ?
                            'INVALID - HAND STILL FOULED' : 'INVALID - KEPT LAST VALID SETTING');
            }
        }
        this._gui = null;
        this._guiRing = null; this._guiRingSp = null; this._guiLb = null;
        var self = this, r, k, i, kids = gui.getChildren();
        for (i = 0; i < kids.length; i++) {
            if (kids[i] !== gui.scrim && !kids[i]._isCard) kids[i].setVisible(false);
        }
        for (r = 0; r < 3; r++) {
            for (k = 0; k < this.rows[r].length; k++) {
                var sp = gui.map[this.rows[r][k]], real = this.map[this.rows[r][k]];
                if (!sp) continue;
                var tp = this._slotPos(0, r, k);
                if (real) {
                    real.stopAllActions();
                    real.setPosition(tp.x, tp.y);
                    real.setScale(tp.S);
                    real.setRotation(0);
                    real.setLocalZOrder(10 + r * 10 + k);
                }
                sp.stopAllActions();
                sp.setColor(cc.color(255, 255, 255));
                sp.setLocalZOrder(10 + r * 10 + k);
                sp.runAction(cc.spawn(cc.moveTo(0.3, tp.x, tp.y).easing(cc.easeSineInOut()),
                                      cc.scaleTo(0.3, tp.S), cc.rotateTo(0.3, 0)));
            }
        }
        this.scheduleOnce(function () {
            for (var id in self.map) if (self.map.hasOwnProperty(id)) self.map[id].setVisible(true);
            if (gui.getParent()) gui.removeFromParent(true);
            if (self.phase === 'WAIT') self._waitUi(true);
        }, 0.32);
    };

    /** Ten 10 hang bai (PokerEval.cat 0..9) dung chu mockup. */
    PP.HAND_NAME = ['HIGH CARD', 'ONE PAIR', 'TWO PAIR', 'THREE OF A KIND', 'STRAIGHT', 'FLUSH', 'FULL HOUSE',
                    'FOUR OF A KIND', 'STRAIGHT FLUSH', 'ROYAL FLUSH'];
    /** Hang bai 0..9 (9 = thung pha sanh A cao - PokerEval.top 14) va ten mockup. */
    PP.handCat = function (sc) {
        var c = PokerEval.cat(sc);
        return (c === 8 && PokerEval.top(sc) === 14) ? 9 : c;
    };
    PP.handName = function (sc) { return PP.HAND_NAME[PP.handCat(sc)] || ''; };

    /* == am thanh bang xep (CardSnd.js) ===================================== */

    /** Cham bang xep: chon / bo chon / doi cho / keo tha mot la = tieng nhac la. */
    M._guiEnded = function (p) {
        var gui = this._gui, had = !!(gui && gui.drag);
        var ret = this._pt_guiEnded(p);
        if (had) snd('pick');
        return ret;
    };

    /** AUTO: danh dau de `_guiRefresh` keu tieng ha bo khi cach xep moi vao (ngay, hoac sau video). */
    M._guiAuto = function () {
        if (this._gui) this._gui._ppAutoSnd = this._gui.autoIdx;
        return this._pt_guiAuto();
    };

    /** Chia xong: 13 la cua minh lat ngua lan luot - moi 4 la mot tieng lat (nhip PusoyTable.FLIP_GAP). */
    M._tryArrangeMine = function () {
        var ph = this.phase, self = this;
        var ret = this._pt_tryArrangeMine();
        if (ph === 'DEAL' && this.phase === 'WAIT') {
            for (var q = 0; q < 13; q += 4) {
                (function (d) { self.scheduleOnce(function () { snd('flip'); }, d); })(0.01 + q * PusoyTable.FLIP_GAP);
            }
        }
        return ret;
    };

    PP.table = M;
})();
