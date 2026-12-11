/**
 * Klondike - KlondikeGoldBoard.js - BAN CHOI theme KLONDIKE GOLD RUSH 1898 (mockup gen/kb_table, kb_offer, kb_confirm,
 * kb_stuck, kb_win_moment, kb_win_panel - anh duyet 06/11).
 *
 * `KlondikeGold.board` = bo ham GHI DE cung ten cua KlondikeBoard (ban goc giu ten `_kg<ten>`) va cua CardTable
 * (_buildFelt, _buildHud, confirmBox - ban goc goi CardTable.prototype.<ten>). Tron o `extend(...)` dau KlondikeBoard.js.
 * KHONG ghi de ctor / onEnter / onExit (ba ham goc goi this._super - doi ten la gay _super).
 *
 * Bo cuc doc (diem thiet ke, do tren mockup crop 864x1536 / 1,728): thu bam DINH (thanh tren, dai SCORE, hang noc +
 * nen, dinh cot) tinh tu dinh; thanh nut + thanh go duoi tinh tu DAY (cong bannerPad); kho 1111 du cao thi cot bai dai
 * them (tabBottom bam thanh duoi). ES5 thuan.
 */
(function () {
    if (typeof KlondikeGold === 'undefined') return;
    var KG = KlondikeGold, COL = KG.COL, PX = KG.PX;

    KG.add({
        // tb/tb_hudkit + tb_barkit + tb_slotkit (Codex nen trong suot, tb/cut_tb.py)
        kg_tb_top: { f: 'tb/tb_top.webp', w: 906, h: 109 },
        kg_tb_stats: { f: 'tb/tb_stats.webp', w: 877, h: 148 },
        kg_tb_bottom: { f: 'tb/tb_bottom.webp', w: 906, h: 166 },
        kg_tb_tool_wood: { f: 'tb/tb_tool_wood.webp', w: 205, h: 136 },
        kg_tb_tool_gold: { f: 'tb/tb_tool_gold.webp', w: 204, h: 136 },
        kg_tb_badge: { f: 'tb/tb_badge.webp', w: 82, h: 66 },
        kg_tb_ic_undo: { f: 'tb/tb_ic_undo.webp', w: 67, h: 78 },
        kg_tb_ic_hint: { f: 'tb/tb_ic_hint.webp', w: 89, h: 86 },
        kg_tb_ic_auto: { f: 'tb/tb_ic_auto.webp', w: 65, h: 71 },
        kg_tb_ic_new_dk: { f: 'tb/tb_ic_new_dk.webp', w: 78, h: 83 },
        kg_tb_slot: { f: 'tb/tb_slot.webp', w: 118, h: 154, ins: [16, 16, 16, 16] },
        kg_tb_halo: { f: 'tb/tb_halo.webp', w: 226, h: 278 },
        kg_tb_spark: { f: 'tb/tb_spark.webp', w: 61, h: 65 },
        kg_tb_reset: { f: 'tb/tb_reset.webp', w: 67, h: 66 }
    });

    /**
     * So do ban (diem, mockup kb_table 889 cao). Doi so nao ghi ngay + loi anh.
     */
    var G = {
        HUD_H: 58,                  // thanh go tren (mockup 100 px)
        xX: 36.5, xY: 30.7, xSize: 36,
        cheatX: 106, cheatW: 66, cheatH: 24,     // nut CHEAT (chi app test) giua X va SOLITAIRE, cung hang X
        titleY: 29.8, titleSize: 36, titleW: 199,
        walX: 429, walY: 32.4, walW: 121.5, walH: 36.5,
        statsY: 103.3, statsW: 484,          // tam dai SCORE / TIME / MOVES tu dinh
        labY: 85, labSize: 18.5, numY: 115.7, numSize: 40, colX: [93.5, 250, 411.6],
        topY: 215.3,                // tam hang noc / bai / 4 nen tu dinh
        tabGap: 25,                 // mep duoi hang tren -> mep tren la dau moi cot (mockup 288 tu dinh)
        barH: 100.2,                // thanh go duoi (mep vang tren) tu day
        btnY: 48.4, btnH: 72.3, btnW: 115.5, btnGap: 6.6,     // nut cong cu UNDO / HINT / AUTO / NEW
        icY: 63.5, icH: { UNDO: 30, HINT: 40, AUTO: 31, NEW: 37 }, tLabY: 31.4, tLabSize: 20.5,   // icon / nhan nut (tu day)
        badgeW: 40                  // huy hieu so la noc
    };

    var D = function () { return KlondikeDefs; };
    var Z_FX = 140;                 // man + cuc quang khoanh khac thang (tren ni, duoi bai dang bay)

    var M = {};

    /* ================================================================================================================
     * BO CUC
     * ============================================================================================================== */

    M._computeLayout = function () {
        var d = D(), W = this.W, H = this.H;
        // 08/12 iOS: moi thu bam DINH (thanh tren, dai SCORE, hang noc + nen, dinh cot) do tu T = H - ST (vung an toan
        // tren, chi iOS doc > 0); cot bai bam day giu nguyen -> cot ngan lai dung ST (cach tinh OFF_DOWN tu co theo cho).
        var T = H - (this.ST || 0);
        this.colX = [];
        for (var i = 0; i < d.COLS; i++) this.colX.push(d.MARGIN_X + i * (d.CARD_W + d.COL_GAP) + d.CARD_W / 2);
        this.statY = T - G.statsY;
        this.topY = T - G.topY;
        this.tabTop = this.topY - d.CARD_H / 2 - G.tabGap;
        var base = this.bannerPad;
        this.btnY = base + G.btnY;
        this.tabBottom = base + G.barH + 6;
    };

    /** Nen ban = anh ban dang chon (shop doi -> trong van doi theo, BRIEF muc 6), phu kin man, KHONG man den. */
    M._buildFelt = function () {
        var id = CardSkins.selected('felt');
        var p = KG.feltPath(id) || KG.feltPath('casino');
        if (!p) { CardTable.prototype._buildFelt.call(this); return; }
        var bg = new cc.Sprite(p);
        var sz = bg.getContentSize();
        if (!sz.width || !sz.height) { CardTable.prototype._buildFelt.call(this); return; }
        bg.setAnchorPoint(0.5, 0.5);
        bg.setPosition(this.W / 2, this.H / 2);
        bg.setScale(Math.max(this.W / sz.width, this.H / sz.height));
        this.addChild(bg, -2);
        this._bgImg = bg;
        KG.music('table');          // nhac ban rieng (ZPS 06/11, res/KlondikeGold/snd/m_table.ogg)
        // CardTable._buildHud doc `_felt` / `_bgImg`; ban ghi de _buildHud nen chi giu cho dung
        this._felt = new cc.Node();
        this.addChild(this._felt, 0);
    };

    /** Thanh go tren (mockup kb_table): X kem, SOLITAIRE serif kem, vi (pill toi + xu + so vang). */
    M._buildHud = function () {
        var W = this.W, self = this;
        // 08/12 iOS: ca thanh go + X / CHEAT / SOLITAIRE / vi ha xuong vung an toan (ST); nen ban (_buildFelt) van phu kin.
        var H = this.H - (this.ST || 0);
        var hud = new cc.Node();
        this.addChild(hud, CardTable.Z_HUD);
        this._hud = hud;
        var a = KG.IMG.kg_tb_top;
        var bar = KG.sprite('kg_tb_top');
        var k = (W + 2) / ((a.w - 6) * PX);
        bar.setScale(PX * k);
        bar.setAnchorPoint(0.5, 1);
        bar.setPosition(W / 2, H + 3 * PX * k);
        hud.addChild(bar, 0);
        this._hudBg = bar;
        // 09/12 iOS (anh "bo HAN slot nen o topbar"): ST > 0 thi BO nen thanh go, X / CHEAT / SOLITAIRE / vi nam thang tren
        // nen ban, van duoi ST. (08/12 lam nham thanh keo nen kin len tran - KG.capUp, anh khong muon.) ST = 0: y nhu cu.
        if (this.ST > 0) bar.setVisible(false);

        // X (mockup chu X kem tam (36,5; 30,7)) - o cham 56 x 56 nhu CardTable._iconButton
        var S = 56, xb = new cc.Node(), xv = new cc.Node();
        xb.setContentSize(S, S);
        xb.setAnchorPoint(0.5, 0.5);
        xb.setPosition(G.xX, H - G.xY);
        xv.setPosition(S / 2, S / 2);
        xb.addChild(xv);
        xv.addChild(KG.text('X', G.xSize, { color: COL.cream, shDY: 2 }));
        hud.addChild(xb, 2);
        KG.touchIn(xb, xv, S, S, function () { KG.snd('click'); self.askLeave(); });
        this._btnExit = xb;

        // CHEAT (anh 06/11 "them cheat tien, cheat win ... chi hien app test"): chi khi CardLobby.CHEAT - cung luat + cung
        // kieu pill do nhu nut CHEAT sanh. Nam tren THANH GO (19/09 anh go nut WIN vi no lac giua cac cot bai).
        if (typeof CardLobby !== 'undefined' && CardLobby.CHEAT) {
            var cw = G.cheatW, chh = G.cheatH, cbn = new cc.Node(), cbv = new cc.Node();
            cbn.setContentSize(cw, chh);
            cbn.setAnchorPoint(0.5, 0.5);
            cbn.setPosition(G.cheatX, H - G.xY);
            cbv.setPosition(cw / 2, chh / 2);
            cbn.addChild(cbv);
            cbv.addChild(KG.slice9('kg_sh_pill', cw, chh), 0);
            var ctl = KG.text('CHEAT', 12, { font: 'sans', color: cc.color(255, 140, 120), shDY: 1 });
            ctl.setPosition(0, 1);
            cbv.addChild(ctl, 1);
            hud.addChild(cbn, 2);
            KG.touchIn(cbn, cbv, cw, chh, function () { KG.snd('click'); self._kgCheat(); });
            this._kgCheatBtn = cbn;
        }

        // mockup kb_table: SOLITAIRE serif KEM tren thanh go (KHONG dung word/logo_word vang cua ART - lech mockup)
        if (this._opts.title) {
            this._lbTitle = KG.putText(hud, this._opts.title, G.titleSize, W / 2, H - G.titleY,
                                       { color: COL.cream, shDY: 2.5, maxW: G.titleW });
        }
        if (this._opts.showCoins !== false) {
            var wl = KG.wallet(hud, G.walX, H - G.walY, { w: G.walW, h: G.walH, size: 23, z: 3 });
            this._wallet = wl;
            this._coinTag = {
                node: wl.node, label: wl.label, icon: wl.icon,
                set: function (n) { wl.set(n); },
                bump: function () { wl.bump(); },
                setVisible: function (v) { wl.node.setVisible(v); }
            };
        }
    };

    /**
     * Bang CHEAT trong ban (chi app test - CardLobby.CHEAT; kieu giong bang CHEAT sanh): WIN NOW = `_cheatWin` (52 la ve
     * nen roi chay DUNG duong thang that: khoanh khac + bang thuong + xu that), COINS +500 / +5000 (xu bay ve vi) / = 0.
     */
    M._kgCheat = function () {
        if (this._winFly || this._kgCheatOpen) return;
        var self = this, W = this.W, H = this.H;
        this._kgCheatOpen = true;
        var p = KG.popup(this, 340, 270, { title: 'CHEAT', kind: 'wine', titleSize: 30,
                                           onClose: function () { self._kgCheatOpen = false; } });
        var b = p.box;
        var shut = function () { self._kgCheatOpen = false; p.close(); };
        var coins = function (n) {
            return function () {
                shut();
                var w0 = CardProfile.coins();
                CardProfile.addCoins(n);
                CardProfile.touch();
                CardProfile.flush();
                self._kgPayout(self, W / 2, H / 2, n, w0);
            };
        };
        var L = [
            ['WIN NOW', function () {
                shut();
                if (self._over || self._busy) { self._flash(self._over ? 'DEAL IS OVER' : 'WAIT A MOMENT'); return; }
                self._cheatWin();
            }, 'gold', 300, 0, 52],
            ['COINS +500', coins(500), 'gold', 150, -80, -14],
            ['COINS +5000', coins(5000), 'gold', 150, 80, -14],
            ['COINS = 0', function () {
                shut();
                CardProfile.addCoins(-CardProfile.coins());
                CardProfile.touch();
                CardProfile.flush();
                self.refreshCoins();
            }, 'wood', 150, 0, -80]
        ];
        var nodes = [];
        for (var i = 0; i < L.length; i++) {
            var bt = KG.button(b, L[i][2], L[i][0], L[i][3], L[i][1], { h: 56, size: 19, z: 6 });
            bt.setPosition(L[i][4], L[i][5]);
            nodes.push(bt);
        }
        KG.reveal(nodes, 0.15, 0.05);
    };

    /** Dai SCORE / TIME / MOVES (tam dai 103,3 tu dinh, nhan kem 18,5, so vang 40). */
    M._buildStats = function () {
        var W = this.W, H = this.H - (this.ST || 0);     // 08/12 iOS: dai SCORE do tu day vung an toan tren
        var node = new cc.Node();
        this.addChild(node, 200);
        this._statNode = node;
        this._statY0 = this.statY;
        var a = KG.IMG.kg_tb_stats;
        var pan = KG.sprite('kg_tb_stats');
        pan.setScale(G.statsW / (a.w - 6));
        pan.setPosition(W / 2, this.statY);
        node.addChild(pan, 0);
        var self = this;
        var mk = function (i, cap) {
            KG.putText(node, cap, G.labSize, G.colX[i], H - G.labY, { color: COL.cream, shDY: 1.5, z: 2 });
            return KG.putText(node, '0', G.numSize, G.colX[i], H - G.numY, { color: COL.num, shDY: 2.5, z: 2, maxW: 150 });
        };
        this._lbScore = mk(0, this.state.vegas ? 'VEGAS $' : 'SCORE');
        this._lbTime = mk(1, 'TIME');
        this._lbMoves = mk(2, 'MOVES');
        self._buildStockTag();
    };

    M._syncStats = function () {
        if (!this._lbScore) return;
        var st = this.state;
        this._lbScore.setString(st.vegas ? ('$' + st.score) : ('' + st.score));
        this._lbScore.setColor(st.vegas && st.score < 0 ? cc.color(255, 120, 110) : COL.num);
        this._lbMoves.setString('' + st.moves);
        this._syncTime();
    };

    /** Huy hieu so la con lai tren o noc (mockup: bau duc nau vien vang giua lung bai) + icon vong lai khi noc rong. */
    M._buildStockTag = function () {
        var d = D(), sx = this._slotX(d.LOC_STOCK), sy = this.topY;
        var node = new cc.Node();
        this.addChild(node, 205);
        this._stockNode = node;
        var plate = KG.img('kg_tb_badge');
        if (KG.IMG.kg_tb_badge) plate.setScale(G.badgeW / ((KG.IMG.kg_tb_badge.w - 6) * PX) * PX);
        plate.setPosition(sx, sy - 2);
        node.addChild(plate, 0);
        this._stockPlate = plate;
        this._lbStock = KG.putText(node, '0', 19, sx, sy - 1, { color: COL.cream, shDY: 1.5, z: 2 });
        var rs;
        if (KG.has('kg_tb_reset')) {
            rs = KG.img('kg_tb_reset');
            rs.setScale(34 / KG.IMG.kg_tb_reset.w);
            rs.setPosition(sx, sy);
        } else {
            rs = new cc.DrawNode();
            KlondikeBoard.recycleIcon(rs, sx, sy, 17, KlondikeBoard.c(d.C.slotEdge));
        }
        rs.setVisible(false);
        this.addChild(rs, 2);
        this._stockLoop = rs;
    };

    /** O rong (noc, bai, 4 nen, 7 cot): khung Codex kg_tb_slot + At mo trong 4 o nen (mockup). */
    M._buildSlots = function () {
        if (!KG.has('kg_tb_slot')) { this._kg_buildSlots(); return; }
        var d = D(), i, self = this;
        var host = new cc.Node();
        this.addChild(host, 1);
        var box = function (cx, cy, w, op) {
            var s = KG.slice9('kg_tb_slot', w || d.CARD_W, d.CARD_H);
            s.setPosition(cx + ((w || d.CARD_W) - d.CARD_W) / 2, cy);
            if (op !== undefined && s.setOpacity) s.setOpacity(op);
            host.addChild(s);
            return s;
        };
        box(this._slotX(d.LOC_STOCK), this.topY);
        box(this._slotX(d.LOC_WASTE), this.topY,
            this.state.drawCount === 3 ? d.CARD_W + KlondikeBoard.WASTE_FAN * 2 : d.CARD_W);
        for (i = 0; i < 4; i++) box(this._slotX(d.LOC_FOUNDATION + i), this.topY);
        for (i = 0; i < d.COLS; i++) box(this.colX[i], this.tabTop - d.CARD_H / 2);
        // At mo trong 4 o nen: la At that cua bo bai (mockup: At chuon / ro mo, vien sang)
        for (i = 0; i < 4; i++) {
            var ace = new CardSprite(i * 13, true);
            ace.setScale(d.CARD_SCALE);
            ace.setCascadeOpacityEnabled(true);
            ace.setOpacity(64);
            ace.setPosition(self._slotX(d.LOC_FOUNDATION + i), self.topY);
            this.addChild(ace, 2);
        }
    };

    /** Thanh go duoi + 4 nut cong cu UNDO n / HINT n / AUTO / NEW (icon vang; NEW = nut vang icon nau). */
    M._buildButtons = function () {
        var self = this, W = this.W;
        var node = new cc.Node();
        node.setPosition(0, 0);
        this.addChild(node, 200);
        this._btnNode = node;
        this._btnY0 = this.btnY;
        var a = KG.IMG.kg_tb_bottom;
        if (KG.has('kg_tb_bottom')) {
            var sx = (W + 4) / ((a.w - 6) * PX), hv = G.barH + 8, sy = hv / ((a.h - 6) * PX);
            var bar = KG.sprite('kg_tb_bottom');
            bar.setScaleX(PX * sx);
            bar.setScaleY(PX * sy);
            bar.setAnchorPoint(0.5, 1);
            bar.setPosition(W / 2, this.bannerPad + G.barH + 3 * PX * sy);
            node.addChild(bar, 0);
            this._kgBar = bar;
        }
        var bw = G.btnW, x0 = (W - (4 * bw + 3 * G.btnGap)) / 2 + bw / 2;
        this._btnUndo = this._kgTool('UNDO', 'kg_tb_ic_undo', false, function () { self._onUndo(); });
        this._btnHint = this._kgTool('HINT', 'kg_tb_ic_hint', false, function () { self._onHint(); });
        this._btnAuto = this._kgTool('AUTO', 'kg_tb_ic_auto', false, function () { self._onAuto(); });
        this._btnNew = this._kgTool('NEW', 'kg_tb_ic_new_dk', true, function () { self._onNew(); });
        var bs = [this._btnUndo, this._btnHint, this._btnAuto, this._btnNew];
        for (var i = 0; i < bs.length; i++) {
            bs[i].setPosition(x0 + i * (bw + G.btnGap), this.btnY);
            node.addChild(bs[i], 8);
        }
        this._syncButtons();
    };

    /**
     * Mot nut cong cu (khung go / vang Codex, icon tren, nhan duoi). Sprite thuong (setColor tin duoc - Scale9 thi khong)
     * -> tat = nhuom toi ~45 % ca khung + icon + chu (luat: nut 2 trang thai sang / toi phan biet ro). Tra node co
     * setLabel / setEnabled / isEnabled (KlondikeBoard._syncButtons goi).
     */
    M._kgTool = function (label, icon, gold, cb) {
        var w = G.btnW, h = G.btnH;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        var vis = new cc.Node();
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var fk = gold ? 'kg_tb_tool_gold' : 'kg_tb_tool_wood', fa = KG.IMG[fk];
        var fr = KG.sprite(fk);
        if (fa) { fr.setScaleX(w / ((fa.w - 6) * PX) * PX); fr.setScaleY(h / ((fa.h - 6) * PX) * PX); }
        vis.addChild(fr, 0);
        var ic = KG.img(icon), ia = KG.IMG[icon];
        if (ia) ic.setScale((G.icH[label] || 30) / ((ia.h - 6) * PX) * PX);
        ic.setPosition(0, G.icY - G.btnY);
        vis.addChild(ic, 1);
        var col = gold ? COL.ink : COL.cream;
        var t = KG.text(label, G.tLabSize, { color: col, shadow: !gold, shDY: 1.5 });
        t.setPosition(0, G.tLabY - G.btnY);
        vis.addChild(t, 2);
        var en = true;
        node.setLabel = function (s) { t.setString(s); t.setScale(1); KG.fit(t, w - 14); };
        node.setEnabled = function (v) {
            v = !!v;
            if (v === en) return;
            en = v;
            var c = en ? cc.color(255, 255, 255) : COL.dim;
            fr.setColor(c);
            ic.setColor(c);
            t.setColor(en ? col : cc.color(Math.round(col.r * 0.45), Math.round(col.g * 0.45), Math.round(col.b * 0.45)));
        };
        node.isEnabled = function () { return en; };
        // nut tat van NUOT cham nhung khong goi cb (nhu KlondikeBoard.button)
        KG.touchIn(node, vis, w, h, function () { if (!en) return; KG.snd('click'); if (cb) cb(); });
        return node;
    };

    /* ================================================================================================================
     * AM THANH (CardSnd - BRIEF muc 8): chia = toss, lat = flip, rut / dat la = pick, len nen = toss, loi = lose
     * ============================================================================================================== */

    M._dealIntro = function () {
        var st = this.state;
        var fresh = !st.moves;
        this._kg_dealIntro();
        if (!fresh || !this._dealing) return;
        var self = this, tok = this._dealTok, n = 0, i;
        for (i = 0; i < st.tableau.length; i++) n += st.tableau[i].down.length + st.tableau[i].up.length;
        var STEP = 0.075, j;
        for (j = 0; j < n; j++) {
            (function (dt) {
                self.scheduleOnce(function () { if (self._dealTok === tok) KG.snd('toss'); }, dt);
            })(j * STEP + 0.05);
        }
        var landed = n * STEP + 0.24 + 0.35;
        for (j = 0; j < st.tableau.length; j++) {
            (function (dt) {
                self.scheduleOnce(function () { if (self._dealTok === tok) KG.snd('flip'); }, dt);
            })(landed + j * 0.16);
        }
    };

    M._drawStock = function () {
        var st = this.state, had = st.stock.length, w = st.waste.length;
        this._kg_drawStock();
        if (had) KG.snd('flip');
        else if (w) KG.snd('shuffle');
    };

    M._onDown = function (p) {
        var r = this._kg_onDown(p);
        if (r && this._drag) KG.snd('pick');
        return r;
    };

    /** So la UP trong cac cot (doi = vua lat mot la). */
    var downCount = function (st) {
        var n = 0;
        for (var i = 0; i < st.tableau.length; i++) n += st.tableau[i].down.length;
        return n;
    };

    M._doMove = function (mv) {
        var st = this.state, h0 = st.history.length, d0 = downCount(st);
        this._kg_doMove(mv);
        if (st.history.length === h0) return;
        var d = D();
        if (mv.from === d.LOC_STOCK || (mv.from === d.LOC_WASTE && mv.to === d.LOC_STOCK)) return;
        KG.snd(mv.to >= d.LOC_FOUNDATION ? 'toss' : 'pick');
        if (downCount(st) < d0) {
            this.scheduleOnce(function () { KG.snd('flip'); }, 0.12);
        }
    };

    M._undo = function () {
        var h0 = this.state.history.length;
        this._kg_undo();
        if (this.state.history.length < h0) KG.snd('pick');
    };

    M._autoStep = function () {
        var h0 = this.state.history.length;
        this._kg_autoStep();
        if (this.state.history.length > h0) KG.snd('toss');
    };

    M._shake = function (card) {
        this._kg_shake(card);
        KG.snd('lose');
    };

    /* ================================================================================================================
     * GOI Y (09/11, anh: "hint la bai chua du noi nen kho nhin"): QUANG VANG Codex om khit than la (kg_tb_halo, net
     * loi vang day + quang mem ra ngoai) thay vien mong cu, CO NHIP: quang tho sang-toi, mot VONG SONG cung hinh no ra
     * tu mep la roi tat (cong sang, hien ro tren ni), va SAO lap lanh o goc la dau chong moi hai nhip. Nhip 0,86 s =
     * dung mot cu lac la cua ban goc (0,09 + 0,18 + 0,09 + 0,5). Ban goc _hintOn / _clearHint dung sp._kh[0..1].
     * ============================================================================================================== */

    var HALO = { hole: [134, 190], off: [1, 1], ping: 14 };   // tb_halo 226x278: lo (mep trong net vang, alpha < 100)
                                                              // 134x190, tam lo lech (1, 1) px; vong song no them 14 diem
    var SPARK = 34;                                           // sao (tb_spark 61x65) rong 34 diem khi no to nhat
    var BEAT = 0.86;

    /**
     * Quang om dung khung than la bw x bh (diem) tam (x, y). Quang chinh (`ping` false) co them mot ban CONG SANG
     * chong len (con, tho theo cha) cho net vang chay sang ca tren ni toi lan tren lung la nau; vong song thi blend
     * thuong de no hien ca khi luot qua mat la trang ben canh.
     */
    function halo(x, y, bw, bh, ping) {
        var g = KG.sprite('kg_tb_halo');
        if (!ping) {
            var a = KG.IMG.kg_tb_halo, hot = KG.fx.additive(KG.sprite('kg_tb_halo'));
            hot.setPosition(a.w / 2, a.h / 2);
            g.addChild(hot, 1);
            g.setCascadeOpacityEnabled(true);
        }
        var sx = bw / HALO.hole[0], sy = bh / HALO.hole[1];
        g._kgS = [sx, sy];
        g._kgGrow = [(bw + HALO.ping * 2) / HALO.hole[0], (bh + HALO.ping * 2) / HALO.hole[1]];
        g._kgHalo = true;
        g.setScaleX(sx);
        g.setScaleY(sy);
        g.setPosition(x - HALO.off[0] * sx, y + HALO.off[1] * sy);
        return g;
    }

    function spark() {
        var s = KG.sprite('kg_tb_spark');           // blend thuong: sao nam ca tren mat la trang van thay
        s._kgS = SPARK / KG.IMG.kg_tb_spark.w;
        s.setVisible(false);
        return s;
    }

    /** Nhip: `g` tho 255 <-> 150, `p` (vong song) no tu mep la ra HALO.ping diem roi tat, lap moi BEAT giay. */
    function beat(g, p) {
        g.stopAllActions();
        p.stopAllActions();
        g.setVisible(true);
        p.setVisible(true);
        g.setOpacity(255);
        p.setOpacity(0);
        // RepeatForever NGOAI CUNG (memory cc-repeatforever-ngoai-cung)
        g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(BEAT / 2, 150).easing(cc.easeSineInOut()),
                                                 cc.fadeTo(BEAT / 2, 255).easing(cc.easeSineInOut()))));
        var s = p._kgS, w = p._kgGrow;
        p.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(function () { p.setScaleX(s[0]); p.setScaleY(s[1]); p.setOpacity(235); }),
            cc.spawn(cc.scaleTo(BEAT * 0.7, w[0], w[1]).easing(cc.easeSineOut()), cc.fadeTo(BEAT * 0.7, 0)),
            cc.delayTime(BEAT * 0.3))));
    }

    function twinkle(st) {
        st.stopAllActions();
        st.setVisible(true);
        st.setScale(0.01);
        st.setRotation(0);
        st.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.sequence(cc.scaleTo(0.16, st._kgS).easing(cc.easeSineOut()),
                                 cc.scaleTo(0.34, 0.01).easing(cc.easeSineIn())),
                     cc.rotateBy(0.5, 90)),
            cc.delayTime(BEAT * 2 - 0.5))));
    }

    function hideFx(n) {
        if (!n || KG.gone(n)) return;
        n.stopAllActions();
        n.setVisible(false);
    }

    M._hintOn = function (sp) {
        if (!sp) return;
        var W = CardSprite.W, H = CardSprite.H;
        if (!sp._kh && KG.has('kg_tb_halo')) {
            // than la (2, 3) rong W-4 cao H-4 (do alpha cards.png, xem ban goc) -> lo quang om dung than la
            var cx = W / 2, cy = 3 + (H - 4) / 2;
            sp._kh = [halo(cx, cy, W - 4, H - 4, false), halo(cx, cy, W - 4, H - 4, true)];
            sp.addChild(sp._kh[1], 20);
            sp.addChild(sp._kh[0], 21);
            if (KG.has('kg_tb_spark')) {
                sp._kgSpark = spark();
                sp._kgSpark.setPosition(W - 3, H - 2);      // dung GOC tren-phai than la, nua sao lo ra ni
                sp.addChild(sp._kgSpark, 22);
            }
        }
        this._kg_hintOn(sp);            // ban goc: hien + cu lac la (TAG_HINT); nhip mo-to cua no thay ngay duoi day
        if (sp._kh && sp._kh[0]._kgHalo) {
            beat(sp._kh[0], sp._kh[1]);
            // sao chi o la DAU chong (_showHint gan _hintRun truoc khi goi _hintOn): ca chong ma sao nao cung nhay thi roi
            var run = this._hintRun;
            if (sp._kgSpark) {
                if (run && run.length && this._sp[run[0]] === sp) twinkle(sp._kgSpark);
                else hideFx(sp._kgSpark);
            }
        }
    };

    M._hintStock = function () {
        var d = D(), x = this._slotX(d.LOC_STOCK), y = this.topY;
        if (!this._stockRing && KG.has('kg_tb_halo')) {
            // o noc: la up nguyen o CARD_W x CARD_H -> lo om ca o, tru 2 diem moi ben (nhu vien cu)
            this._stockRing = halo(0, 0, d.CARD_W - 4, d.CARD_H - 4, false);
            this._stockRing.setVisible(false);
            this.addChild(this._stockRing, 207);
            var p = halo(0, 0, d.CARD_W - 4, d.CARD_H - 4, true);
            p.setVisible(false);
            this.addChild(p, 206);
            var st = KG.has('kg_tb_spark') ? spark() : null;
            if (st) this.addChild(st, 208);
            this._kgStockFx = [p, st];
        }
        this._kg_hintStock();
        var r = this._stockRing, fx = this._kgStockFx;
        if (r && r._kgHalo && fx) {
            var s = r._kgS;
            r.setPosition(x - HALO.off[0] * s[0], y + HALO.off[1] * s[1]);
            fx[0].setPosition(r.getPosition());
            beat(r, fx[0]);
            if (fx[1]) {
                fx[1].setPosition(x + d.CARD_W / 2 - 2, y + d.CARD_H / 2 - 2);
                twinkle(fx[1]);
            }
        }
    };

    M._clearHint = function () {
        var run = this._hintRun;
        if (run) {
            for (var i = 0; i < run.length; i++) {
                var sp = this._sp[run[i]];
                if (sp) hideFx(sp._kgSpark);
            }
        }
        if (this._kgStockFx) { hideFx(this._kgStockFx[0]); hideFx(this._kgStockFx[1]); }
        this._kg_clearHint();
    };

    /* ================================================================================================================
     * CHU BAO NHANH (toast): pill toi vien vang + chu vang, bung len roi troi, thu nho bien mat (khong dung opacity)
     * ============================================================================================================== */

    M._flash = function (msg) {
        if (this._flashNode && !KG.gone(this._flashNode)) this._flashNode.removeFromParent(true);
        var t = new cc.Node();
        var lb = KG.text(msg, 19, { color: COL.num, shDY: 1.5 });
        var tw = lb.getContentSize().width + 50, th = 42;
        t.addChild(KG.slice9('kg_ui_wallet', Math.max(140, tw), th), 0);
        lb.setPosition(0, 1);
        t.addChild(lb, 1);
        t.setPosition(this.W / 2, this.H * 0.42);
        this.addChild(t, CardTable.Z_POPUP + 10);
        this._flashNode = t;
        t.setScale(0.6);
        t.runAction(cc.sequence(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()),
                                cc.moveBy(1.1, 0, 30).easing(cc.easeSineOut()),
                                cc.scaleTo(0.16, 0.05), cc.removeSelf()));
    };

    /* ================================================================================================================
     * HOP HOI (CardTable.confirmBox): NEW DEAL? (mockup kb_confirm: bo bai +, YES vang / NO go) | LEAVE GAME? (giong hop
     * sanh kb_leave: cua quan ruou, YES do ruou / NO vang)
     * ============================================================================================================== */

    M.confirmBox = function (title, sub, onYes, onNo, subCol) {
        var nd = /NEW DEAL/.test(title);
        var p = KG.askBox(this, {
            title: title, sub: sub, art: nd ? 'kg_pop_deck' : 'kg_pop_door', artW: nd ? 88 : 64,
            yesKind: nd ? 'gold' : 'wine', noKind: nd ? 'wood' : 'gold',
            onYes: onYes, onNo: onNo, cy: this._kgCy(552), titleW: nd ? 243 : 260
        });
        if (p.sub && subCol) p.sub.setColor(subCol);
        return p.node;
    };

    /* ================================================================================================================
     * HET LUOT (mockup kb_offer): OUT OF HINTS (den bao) / OUT OF UNDO (dong ho quay nguoc) - mua 1 luot bang xu hoac
     * xem video +3, LATER. Logic giu nguyen ban goc (_offer: tru dung MOT luot roi chay viec; nhanh video that bai co
     * duong ra).
     * ============================================================================================================== */

    var OFF = { w: 393.5, h: 426, cyTop: 497.7, titleW: 293, titleH: 55, subY: 143.5, subSize: 22, artY: 63.7, artH: 127,
                bw: 335.6, bh: 59.6, buyY: -38.5, adY: -110.5, laterY: -175.9, laterW: 199.6, laterH: 44,
                buyLX: -56.5, divX: 49, coinX: 81, coinD: 36, priceX: 124, optSize: 27,
                vidX: -111, vidW: 51, adLX: 37, laterSize: 24 };

    M._offer = function (title, sub, price, kind, onGranted) {
        var self = this, d = D();
        var take = function () {
            if (kind === 'undo') { if (self._undoLeft > 0) self._undoLeft--; }
            else { if (self._hintLeft > 0) self._hintLeft--; }
            self._syncButtons();
            onGranted();
        };
        var p = KG.popup(this, OFF.w, OFF.h, { title: title, kind: 'gold', titleW: OFF.titleW, titleH: OFF.titleH,
                                               cy: this._kgCy(OFF.cyTop), onClose: function () {} });
        var b = p.box;
        var close = function () { p.close(); };
        var subT = KG.putText(b, sub, OFF.subSize, 0, OFF.subY, { color: COL.cream, shDY: 1.5, maxW: OFF.w - 40 });
        var ak = (kind === 'undo') ? 'kg_pop_watch' : 'kg_pop_lantern', aa = KG.IMG[ak];
        if (aa) KG.heroArt(b, ak, 0, OFF.artY, OFF.artH * aa.w / aa.h, { col: COL.win, raysOp: 80 });
        var bonus = d.AD_UNDO_BONUS;
        var word = (kind === 'undo') ? 'UNDO' : 'HINT';

        // MUA: nut vang - "BUY 1 HINT | (xu) 45" (chu sans nau nhu mockup)
        var bBuy = KG.button(b, 'gold', '', OFF.bw, function () {
            if (!CardProfile.spend(price)) { self._flash('NOT ENOUGH COINS'); return; }
            CardProfile.flush();
            self._syncHud();
            if (kind === 'undo') self._undoLeft += 1;
            else self._hintLeft += 1;
            close();
            take();
        }, { h: OFF.bh, z: 6 });
        bBuy.setPosition(0, OFF.buyY);
        var v = bBuy.vis;
        KG.putText(v, 'BUY 1 ' + word, OFF.optSize, OFF.buyLX, 1, { font: 'sans', color: COL.ink, shadow: false, z: 3, maxW: 190 });
        var dv = KG.img('kg_ui_rule');
        if (KG.IMG.kg_ui_rule) { dv.setScaleX(38 / KG.IMG.kg_ui_rule.w); dv.setScaleY(PX * 0.45); }
        dv.setRotation(90);
        dv.setColor(cc.color(90, 52, 18));
        dv.setPosition(OFF.divX, 0);
        v.addChild(dv, 3);
        var cn = KG.coin(OFF.coinD);
        cn.setPosition(OFF.coinX, 0);
        v.addChild(cn, 3);
        KG.putText(v, '' + price, OFF.optSize, OFF.priceX, 1, { font: 'sans', color: COL.ink, shadow: false, z: 3 });

        // XEM VIDEO: nut xanh thong - icon video kem + "WATCH AD +3" (luat #183: nut quang cao mang huy hieu video)
        var bAd = KG.button(b, 'green', '', OFF.bw, function () {
            close();
            CardAds.reward('card_' + kind, function (ok) {
                if (!ok) { self._flash('NO VIDEO RIGHT NOW'); return; }
                if (kind === 'undo') self._undoLeft += bonus;
                else self._hintLeft += bonus;
                take();
            });
        }, { h: OFF.bh, z: 6 });
        bAd.setPosition(0, OFF.adY);
        var vi = KG.img('kg_ui_video');
        if (KG.IMG.kg_ui_video) vi.setScale(OFF.vidW / ((KG.IMG.kg_ui_video.w - 6) * PX) * PX);
        vi.setPosition(OFF.vidX, 0);
        bAd.vis.addChild(vi, 3);
        KG.putText(bAd.vis, 'WATCH AD  +' + bonus, OFF.optSize, OFF.adLX, 1, { font: 'sans', color: COL.cream, shDY: 1.5, z: 3,
                                                                              maxW: 220 });

        var bNo = KG.button(b, 'wood', 'LATER', OFF.laterW, close, { h: OFF.laterH, size: OFF.laterSize, z: 6 });
        bNo.setPosition(0, OFF.laterY);
        p.node._onBack = close;       // 02/10: phim back = LATER (CardTable.backTop)
        KG.reveal([subT, bBuy, bAd, bNo], 0.14, 0.08);
        return p;
    };

    /* ================================================================================================================
     * BANG KET VAN: NO MORE MOVES (kb_stuck, cartouche do ruou, chao dai vang) | YOU WIN (kb_win_panel)
     * ============================================================================================================== */

    var STK = { w: 377, h: 311.5, cyTop: 490, titleW: 321, titleH: 49, titleDY: 5.7, artY: 76, artW: 152, subY: 20.7,
                subSize: 22, rowY: [-19.3, -58.6], ruleY: -41.2, ruleW: 285, labX: -80.4, valX: 81.7, labSize: 22,
                valSize: 34, btnY: -112.7, btnX: 85.3, btnW: 161, btnH: 54, btnSize: 24 };

    var WIN = { w: 388, h: 447, cyTop: 507, titleW: 272, titleH: 64, titleDY: 14.4, titleSize: 42,
                parY: 109.1, parW: 333, parH: 119, rowY: [145.3, 107.7, 73], lineY: [126.8, 90.3], lineW: 303,
                labX: -134.8, valX: 79.4, divX: -9.8, labSize: 22, valSize: 33,
                pileX: -92.4, pileY: 3.5, pileW: 107, bigX: 54.2, bigY: 13.6, bigSize: 64, fastY: -25.4, fastSize: 21,
                ribY: -60.1, ribW: 333, ribH: 40.5, flameX: -123.8, rdivX: -97, ribTX: 27.3, ribSize: 21,
                x2Y: -119.6, x2W: 333, x2H: 61, vidX: -102.4, vidW: 55, x2divX: -58.5, x2LX: 21.4, x2CX: 112.9, x2Size: 28,
                btnY: -186, nbX: -88.5, nbW: 176, lbX: 92.4, lbW: 165, btnH: 49, btnSize: 23,
                // 06/11 wow: con dau NEW BEST! o GOC tren-phai khung (canh cartouche, chom ra ngoai mep - khong che so
                // hang SCORE / TIME); luc hien cac cum (giay)
                bestX: 184, bestY: 180, bestW: 92, bestRot: -12, tBest: 2.0, tFast: 1.5, tRib: 1.7, tX2: 2.3 };

    /**
     * Tam y popup giua ban: mockup (889) dat tam o `yTop` tu dinh -> kho cao hon (1111) giu DO LECH so voi GIUA man (cot bai
     * bam dinh, phan duoi la ni trong - popup nam giua man, khong treo len nua tren). Bang thang thi bam dinh (duoi hang nen).
     */
    M._kgCy = function (yTop) { return this.H / 2 - (yTop - 889 / 2); };

    M._endPanel = function (title, o, titleCol) {
        if (title === 'YOU WIN') { this._kgWinPanel(o || {}); return; }
        this._kgStuckPanel(title, o || {});
    };

    M._kgStuckPanel = function (title, o) {
        var self = this, S = STK;
        var notes = o.notes || [], stats = o.stats || [];
        var extra = notes.length > 1 ? 24 : 0;
        var p = KG.popup(this, S.w, S.h + extra, { title: title, kind: 'wine', titleW: S.titleW, titleH: S.titleH,
                                                   titleDY: S.titleDY, cy: this._kgCy(S.cyTop) - extra / 2 });
        var b = p.box, sh = extra / 2;
        KG.snd('lose');
        KG.heroArt(b, 'kg_pop_pan', 0, S.artY + sh, S.artW, { col: COL.win, rays: false, glowOp: 120 });
        var nodes = [];
        nodes.push(KG.putText(b, notes[0] || 'NO LEGAL MOVES LEFT', S.subSize, 0, S.subY + sh,
                              { color: COL.cream, shDY: 1.5, maxW: S.w - 40 }));
        if (extra) nodes.push(KG.putText(b, notes[1], 15, 0, S.subY + sh - 24, { font: 'sansB', color: COL.num, shDY: 1.2,
                                                                                maxW: S.w - 40 }));
        var i;
        for (i = 0; i < stats.length && i < 2; i++) {
            var y = S.rowY[i] + sh - extra;
            var row = new cc.Node();
            row.setPosition(0, y);
            b.addChild(row, 3);
            KG.putText(row, stats[i][0], S.labSize, S.labX, 0, { color: COL.cream, shDY: 1.5 });
            var val = KG.putText(row, '0', S.valSize, S.valX, 1, { color: COL.num, shDY: 2 });
            var tv = stats[i][1];
            if (typeof tv === 'number') KG.countUp(val, 0, tv, 0.5, null, 0.3 + i * 0.1);
            else val.setString('' + tv);
            nodes.push(row);
        }
        var rl = KG.img('kg_ui_rule');
        if (KG.IMG.kg_ui_rule) { rl.setScaleX(S.ruleW / ((KG.IMG.kg_ui_rule.w - 6) * PX) * PX); rl.setScaleY(PX * 0.5); }
        rl.setPosition(0, S.ruleY + sh - extra);
        b.addChild(rl, 2);
        var nb = KG.button(b, 'gold', 'NEW DEAL', S.btnW, function () { p.close(); self._newDeal(); },
                           { h: S.btnH, size: S.btnSize, z: 6 });
        nb.setPosition(-S.btnX, S.btnY - sh);
        var lb = KG.button(b, 'wood', 'LOBBY', S.btnW, function () { p.close(); self.doLeave(); },
                           { h: S.btnH, size: S.btnSize, z: 6 });
        lb.setPosition(S.btnX, S.btnY - sh);
        nodes.push(nb, lb);
        KG.reveal(nodes, 0.16, 0.09);
        this._kgEnd = p;
    };

    /**
     * Bang thang (kb_win_panel): cartouche YOU WIN! (vang, tia hai ben), o giay SCORE / TIME / MOVES (so dem len), coc xu
     * + "+75" dem len + FAST +25, bang ron WIN STREAK n +x (chi khi chuoi >= 2), nut xanh x2 COIN (video -> nhan doi, so
     * bung + xu bay, nut bien mat - anh chot 19/09), NEW DEAL (vang) / LOBBY (go). Xu bay tu coc ve vi, vi dem len.
     */
    /** "Dap con dau": node hien to x`k0` roi dap xuong co goc (nhanh, nay nhe) luc `delay`, cham thi goi `cb`. */
    function stamp(n, delay, cb, k0) {
        var s0 = n.getScale();
        n.setVisible(false);
        n.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () {
            n.setVisible(true);
            n.setScale(s0 * (k0 || 2.2));
        }), cc.scaleTo(0.15, s0 * 0.9).easing(cc.easeQuadraticActionIn()), cc.callFunc(function () { if (cb) cb(); }),
            cc.scaleTo(0.1, s0).easing(cc.easeSineOut())));
    }

    M._kgWinPanel = function (o) {
        var self = this, S = WIN, st = this.state;
        var stats = o.stats || [], rw = o.reward || { total: 0, parts: [] };
        var coin = rw.total | 0, parts = rw.parts || [];
        var fast = 0, streak = 0, sbonus = 0, i;
        for (i = 0; i < parts.length; i++) {
            if (parts[i][0] === 'FAST') fast = parts[i][1];
            else if (/^STREAK/.test(parts[i][0])) sbonus = parts[i][1];
        }
        var sk = CardProfile.stats('klondike');
        streak = sk.streak | 0;
        var rib = streak >= 2;
        var cut = rib ? 0 : 48;            // khong co bang ron chuoi -> khung ngan lai
        var h = S.h - cut, sh = cut / 2;
        var p = KG.popup(this, S.w, h, { title: 'YOU WIN!', kind: 'gold', titleW: S.titleW, titleH: S.titleH,
                                         titleDY: S.titleDY, titleSize: S.titleSize,
                                         cy: this.H - (this.ST || 0) - S.cyTop + sh });     // 08/12 iOS: theo hang nen
        var b = p.box;
        KG.snd('win');
        // SAU khung (tren man toi): chum tia lon xoay cham + hoa giay / la vang roi (day 2,5 s dau, roi thua dan mai mai)
        var bigR = KG.fx.burst(p.node, p.cx, p.cy + h * 0.16, 0, 1.75, 0.05, COL.win);
        bigR.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.5, 90)));
        spawner(p.node, 0, confOne, p.W, p.H, 0.07, 2.5, 0.1);
        spawner(p.node, 0, confOne, p.W, p.H, 0.5, 0, 2.6);
        // tia sang hai ben cartouche (mockup: vach vang toa ra hai ben)
        var ty = h / 2 - S.titleDY;
        var rays = KG.fx.burst(b, 0, ty, 1, 0.7, 0.05, COL.win);
        rays.runAction(cc.fadeTo(0.5, 90));
        KG.fx.twinkle(b, 0, ty, S.titleW + 80, S.titleH + 30, 9, 0.2, 0, 0.4, 0.3, COL.win);

        // khong bang ron: khung ngan 48 o GIUA (mep tren dung yen) -> phan tren (giay, coc xu, +N) ha y - sh, phan duoi
        // (x2, nut) y + sh
        var Y = function (y) { return y - sh; }, YB = function (y) { return y + sh; };
        var par = KG.slice9('kg_ui_parch', S.parW, S.parH);
        par.setPosition(0, Y(S.parY));
        b.addChild(par, 2);
        var tbl = new cc.Node();
        b.addChild(tbl, 3);
        var vr = KG.img('kg_ui_rule');
        if (KG.IMG.kg_ui_rule) { vr.setScaleX((S.parH - 22) / ((KG.IMG.kg_ui_rule.w - 6) * PX) * PX); vr.setScaleY(PX * 0.4); }
        vr.setRotation(90);
        vr.setColor(cc.color(150, 112, 60));
        vr.setPosition(S.divX, Y(S.parY));
        tbl.addChild(vr, 1);
        for (i = 0; i < 2; i++) {
            var hl = KG.img('kg_ui_rule');
            if (KG.IMG.kg_ui_rule) { hl.setScaleX(S.lineW / ((KG.IMG.kg_ui_rule.w - 6) * PX) * PX); hl.setScaleY(PX * 0.4); }
            hl.setColor(cc.color(150, 112, 60));
            hl.setPosition(0, Y(S.lineY[i]));
            tbl.addChild(hl, 1);
        }
        var rows = [], vals = [];
        for (i = 0; i < stats.length && i < 3; i++) {
            var row = new cc.Node();
            row.setPosition(0, Y(S.rowY[i]));
            tbl.addChild(row, 2);
            KG.putText(row, stats[i][0], S.labSize, S.labX, 0, { color: COL.ink, shadow: false, ax: 0 });
            var vl = KG.putText(row, '0', S.valSize, S.valX, 1, { color: COL.ink, shadow: false, maxW: 150 });
            if (typeof stats[i][1] === 'number') KG.countUp(vl, 0, stats[i][1], 0.55, null, 0.35 + i * 0.12);
            else vl.setString('' + stats[i][1]);
            rows.push(row);
            vals.push(vl);
        }

        var pile = KG.img('kg_pop_coins');
        var pa = KG.IMG.kg_pop_coins;
        if (pa) pile.setScale(S.pileW / ((pa.w - 6) * PX) * PX);
        pile.setPosition(S.pileX, Y(S.pileY));
        b.addChild(pile, 4);
        var gl = KG.fx.glow(b, S.pileX, Y(S.pileY), 3, 2.0, 140, COL.win, true);
        if (gl) gl.setVisible(false);
        var big = KG.putText(b, '+0', S.bigSize, S.bigX, Y(S.bigY), { color: COL.win, outline: cc.color(70, 36, 8),
                                                                     outlineW: 1.6, shDY: 3, z: 5 });
        var fastT = fast ? KG.putText(b, 'FAST +' + fast, S.fastSize, S.bigX, Y(S.fastY), { color: COL.cream, shDY: 1.5, z: 5 })
                         : null;

        var ribN = null;
        if (rib) {
            ribN = new cc.Node();
            ribN.setPosition(0, Y(S.ribY));
            b.addChild(ribN, 4);
            ribN.addChild(KG.slice9('kg_ui_ribbon', S.ribW, S.ribH), 0);
            var fl = KG.img('kg_pop_flame'), fla = KG.IMG.kg_pop_flame;
            if (fla) fl.setScale(28 / ((fla.w - 6) * PX) * PX);
            fl.setPosition(S.flameX, 1);
            ribN.addChild(fl, 1);
            var fls = fl.getScale();
            fl.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.16, fls * 1.1, fls * 0.93), cc.scaleTo(0.2, fls * 0.96, fls * 1.07),
                                                      cc.scaleTo(0.18, fls, fls))));
            var rd = KG.img('kg_ui_rule');
            if (KG.IMG.kg_ui_rule) { rd.setScaleX(24 / KG.IMG.kg_ui_rule.w); rd.setScaleY(PX * 0.4); }
            rd.setRotation(90);
            rd.setPosition(S.rdivX, 0);
            ribN.addChild(rd, 1);
            KG.putText(ribN, 'WIN STREAK ' + streak + (sbonus ? '  +' + sbonus : ''), S.ribSize, S.ribTX, 1,
                       { color: COL.num, shDY: 1.5, maxW: 230, z: 2 });
        }

        // x2 COIN (video) - logic nhu CardAssets.doubleUp (vanish): xem het -> cong them dung `coin`, so +N bung, xu bay
        var x2 = null, claimed = false, busy = false, x2tw = null;
        var x2Y = YB(S.x2Y);
        if (coin > 0) {
            x2 = KG.button(b, 'green', '', S.x2W, function () {
                if (claimed || busy) return;
                busy = true;
                x2lb.setString('LOADING');
                var amount = coin;
                CardAds.reward('klondike_x2', function (ok) {
                    busy = false;
                    if (KG.gone(p.node)) {
                        // bang da dong trong luc xem: van cong xu, vi tren dinh doi so
                        if (ok) { CardProfile.addCoins(amount); CardProfile.flush(); try { self._syncHud(); } catch (e) {} }
                        return;
                    }
                    if (!ok) { x2lb.setString('NO VIDEO'); return; }
                    claimed = true;
                    var w0 = CardProfile.coins();
                    CardProfile.addCoins(amount);
                    CardProfile.flush();
                    big.setString('+' + (coin + amount));
                    big.setScale(1);
                    big.runAction(cc.sequence(cc.scaleTo(0.14, 1.4).easing(cc.easeSineOut()), cc.scaleTo(0.16, 1)));
                    KG.fx.stars(b, S.bigX, Y(S.bigY), 7, 10, 90, 0, 0.5, COL.win);
                    KG.fx.shock(b, S.bigX, Y(S.bigY), 6, 0.8, 0, COL.win);
                    if (x2tw && !KG.gone(x2tw)) x2tw.removeFromParent(true);
                    x2.stopAllActions();
                    x2.setScale(1);
                    x2.runAction(cc.sequence(cc.scaleTo(0.18, 1.2), cc.scaleTo(0.12, 0.01), cc.removeSelf()));
                    self._kgPayout(b, S.pileX, Y(S.pileY), amount, w0);
                });
            }, { h: S.x2H, z: 6 });
            x2.setPosition(0, x2Y);
            var xv = x2.vis;
            var vi = KG.img('kg_ui_video');
            if (KG.IMG.kg_ui_video) vi.setScale(S.vidW / ((KG.IMG.kg_ui_video.w - 6) * PX) * PX);
            vi.setPosition(S.vidX, 0);
            xv.addChild(vi, 3);
            var xd = KG.img('kg_ui_rule');
            if (KG.IMG.kg_ui_rule) { xd.setScaleX(38 / KG.IMG.kg_ui_rule.w); xd.setScaleY(PX * 0.45); }
            xd.setRotation(90);
            xd.setPosition(S.x2divX, 0);
            xv.addChild(xd, 3);
            var x2lb = KG.putText(xv, 'x2 COIN', S.x2Size, S.x2LX, 1, { color: COL.cream, shDY: 1.5, z: 3 });
            var xc = KG.coin(36);
            xc.setPosition(S.x2CX, 0);
            xv.addChild(xc, 3);
        }

        var by = YB(S.btnY);
        if (!coin) by += 40;
        var nb = KG.button(b, 'gold', 'NEW DEAL', S.nbW, function () { p.close(); self._newDeal(); },
                           { h: S.btnH, size: S.btnSize, z: 6 });
        nb.setPosition(S.nbX, by);
        var lb = KG.button(b, 'wood', 'LOBBY', S.lbW, function () { p.close(); self.doLeave(); },
                           { h: S.btnH, size: S.btnSize, z: 6 });
        lb.setPosition(S.lbX, by);

        // nhip hien (luat 19 + anh 06/11 "that da, that wow"): hang lan luot + so dem; coc xu DAP xuong (vong song, vang
        // com toe, khung rung); +N dem len co tieng tach roi bung sao; FAST dap dau; bang ron chuoi truot vao; con dau
        // NEW BEST! dap len mep khung (ky luc thoi gian / so nuoc); xu bay ve vi; nut x2 tho + lap lanh
        var t1 = KG.reveal([par, tbl], 0.12, 0.06);
        var ps0 = pile.getScale(), pp = pile.getPosition();
        pile.setVisible(false);
        pile.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
            pile.setVisible(true);
            pile.setScale(ps0 * 1.5);
            pile.setPosition(pp.x, pp.y + 70);
        }), cc.spawn(cc.moveTo(0.2, pp).easing(cc.easeQuadraticActionIn()), cc.scaleTo(0.2, ps0).easing(cc.easeQuadraticActionIn())),
            cc.callFunc(function () {
                KG.snd('coin');
                if (gl) gl.setVisible(true);
                KG.fx.shock(b, pp.x, pp.y, 5, 0.9, 0, COL.win);
                KG.fx.nuggets(b, pp.x, pp.y + 6, 5, 7, 60, 0, 0.6);
                KG.fx.stars(b, pp.x, pp.y, 5, 6, 70, 0, 0.45, COL.win);
                KG.fx.shake(p.box, 4);
            }), cc.scaleTo(0.08, ps0 * 1.08, ps0 * 0.92), cc.scaleTo(0.12, ps0)));
        KG.reveal([big], 0.62, 0);
        KG.countUp(big, 0, coin, 0.6, function (v) { return '+' + v; }, 0.75, function () { KG.snd('tick'); });
        if (coin > 0) {
            b.runAction(cc.sequence(cc.delayTime(1.37), cc.callFunc(function () {
                KG.fx.stars(b, S.bigX, Y(S.bigY), 6, 8, 85, 0, 0.5, COL.win);
                KG.fx.shock(b, S.bigX, Y(S.bigY), 6, 0.75, 0, COL.win);
            })));
        }
        if (fastT) stamp(fastT, S.tFast, function () { KG.snd('pick'); KG.fx.shake(p.box, 3); });
        if (ribN) {
            var rp = ribN.getPosition();
            ribN.setVisible(false);
            ribN.runAction(cc.sequence(cc.delayTime(S.tRib), cc.callFunc(function () {
                ribN.setVisible(true);
                ribN.setPosition(rp.x - p.W, rp.y);
                KG.snd('toss');
            }), cc.moveTo(0.32, rp).easing(cc.easeBackOut()), cc.callFunc(function () {
                KG.fx.stars(ribN, S.flameX, 0, 3, 5, 40, 0, 0.35, COL.win);
            })));
        }
        var best = this._kgBest || {};
        this._kgBest = null;
        if ((best.time || best.moves) && KG.has('kg_pop_best')) {
            var bh = new cc.Node(), bd = KG.img('kg_pop_best'), bf = S.bestW / KG.dw('kg_pop_best');
            bd.setScale(bd.getScale() * bf);
            bh.addChild(bd, 1);
            bh.setPosition(S.bestX, Y(S.bestY));
            bh.setRotation(S.bestRot);
            b.addChild(bh, 7);
            stamp(bh, S.tBest, function () {
                KG.snd('meld');
                KG.fx.shake(p.box, 5);
                KG.fx.shock(b, S.bestX, Y(S.bestY), 6, 0.7, 0, COL.win);
                KG.fx.stars(b, S.bestX, Y(S.bestY), 8, 8, 75, 0, 0.45, COL.win);
                // hang vua lap ky luc: quang vang sau so + so nay
                var ri = [];
                if (best.time) ri.push(1);
                if (best.moves) ri.push(2);
                for (var q = 0; q < ri.length; q++) {
                    if (!vals[ri[q]]) continue;
                    KG.fx.glow(tbl, S.valX, Y(S.rowY[ri[q]]), 0, 0.8, 120, COL.win, true);
                    var v0 = vals[ri[q]].getScale();
                    vals[ri[q]].runAction(cc.sequence(cc.scaleTo(0.1, v0 * 1.3), cc.scaleTo(0.16, v0)));
                }
            }, 2.6);
            // vet sang quet qua con dau moi ~2,3 s
            bh.runAction(cc.sequence(cc.delayTime(S.tBest + 0.5), cc.callFunc(function () {
                bh.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                    KG.fx.shine(bh, 'kg_pop_best', 2, { k: bf, t: 0.7 });
                }), cc.delayTime(2.3))));
            })));
        }
        var rest = [];
        if (x2) rest.push(x2);
        rest.push(nb, lb);
        KG.reveal(rest, 1.1, 0.1);
        if (x2) {
            x2.runAction(cc.sequence(cc.delayTime(S.tX2), cc.callFunc(function () {
                if (claimed) return;
                x2tw = KG.fx.twinkle(b, 0, x2Y, S.x2W - 20, S.x2H - 10, 7, 0.45, 0, 0.3, 0, COL.win);
                x2.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.75, 1.05).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(0.75, 1).easing(cc.easeSineInOut()))));
            })));
        }
        // xu ve vi: vi dang hien so CU (_onWin -> w0), xu bay toi thi dem len
        var w0 = (this._kgW0 === undefined) ? CardProfile.coins() - coin : this._kgW0;
        this._kgW0 = undefined;
        if (coin > 0) {
            this.runAction(cc.sequence(cc.delayTime(1.25), cc.callFunc(function () {
                if (KG.gone(p.node)) { self.refreshCoins(); return; }
                self._kgPayout(b, S.pileX, Y(S.pileY), coin, w0);
            })));
        } else this.refreshCoins();
        this._kgEnd = p;
    };

    /**
     * Xu bay tu (x, y) trong `box` ve vi tren thanh tren, vi dem tu `w0` len so hien tai (luat 20). `count` = so xu.
     */
    M._kgPayout = function (box, x, y, count, w0) {
        var self = this, wl = this._wallet;
        var wp = box.convertToWorldSpace(cc.p(x, y));
        var lp = this.convertToNodeSpace(wp);
        var tg = wl ? this._hud.convertToWorldSpace(wl.coinPos()) : cc.p(this.W - 60, this.H - 30);
        tg = this.convertToNodeSpace(tg);
        var w1 = CardProfile.coins(), started = false;
        KG.flyCoins(this, lp.x, lp.y, Math.min(12, 4 + Math.round(count / 20)), { x: tg.x, y: tg.y }, function () {
            if (started || !wl) return;
            started = true;
            KG.countUp(wl.label, w0, w1, 0.7, null, 0);
        }, function () { if (wl) wl.bump(); }, CardTable.Z_POPUP + 60);
        if (!wl) this.refreshCoins();
    };

    /** Thang: giu so vi CU tren thanh tren cho toi luc xu bay ve (ban goc cong xu + refreshCoins ngay trong _onWin). */
    M._onWin = function () {
        if (this._over) return;
        var w0 = CardProfile.coins();
        var sk = CardProfile.stats('klondike'), bt0 = sk.bestTimeMs | 0, bm0 = sk.bestMoves | 0;
        var secs = this.state.elapsed | 0, mv = this.state.moves | 0;
        this._kgBest = { time: bt0 > 0 && secs > 0 && secs * 1000 < bt0, moves: bm0 > 0 && mv > 0 && mv < bm0 };
        this._kg_onWin();
        this._kgW0 = w0;
        if (this._coinTag) this._coinTag.set(w0);
    };

    /* ================================================================================================================
     * KHOANH KHAC THANG (kb_win_moment - luat 16 "hoanh trang, wow"; anh 06/11 "Nho lam hieu ung win that da, that wow
     * nhe"): ~4,4 s, cham man sau 1,4 s thi bo qua toi bang thuong
     *   0      man toi + cuc quang xanh-vang (ART kg_fx_aurora) tho nhe; nhac ha xuong cho fanfare + bang thuong;
     *   0-0,6  VUONG MIEN: 4 la K tren coc nen sang LAN LUOT trai -> phai (nay to + quang + cot sang moc len + sao), moi
     *          la mot tieng "tach" - dan nhip truoc cao trao;
     *   0,66   CAO TRAO: chop sang + rung man + 2 vong song; loe sang roi chu YOU WIN! (ART) DAP xuong giua sau chum tia
     *          xoay, hoa tiet duoi chu, bui vang, xu + vang com no tung toe; fanfare;
     *          BAI THAC DO NAY (K bay truoc, lan luot): roi theo trong luc, nay tren thanh go duoi (moi lan nay toe sao),
     *          de lai VET DAY (bong la mo dan - kieu Windows 1990 nguoi choi nho; pool sprite dung lai, khong DrawNode);
     *   0,9-3,3 MUA XU vang lat lien tuc + HOA GIAY / la vang (Codex kg_fx_conf*) lac lu roi ca man;
     *   4,4    tat dan (vet + chu mo), 52 la ve lai 4 coc nen (K tren cung - nhu kb_win_panel) roi moi hien bang thuong.
     * ============================================================================================================== */

    var MOMENT = { dur: 4.4, lead: 0.66, skipAfter: 1.4, launch: 0.032, g: 1500, bounce: 0.68,
                   trailEvery: 0.045, trailLife: 0.7, pool: 520, trailOp: 150, sparkEvery: 0.07,
                   crown0: 0.06, crownDT: 0.11, rainEvery: 0.12, rainFrom: 0.9, rainSec: 2.4, confEvery: 0.055, confSec: 3.0,
                   textY: 470, auroraY: 230, wordW: 0.66, ornW: 0.44, ornDY: 54 };

    var _confKeys = null;
    /** Mot manh hoa giay / la vang (Codex kg_fx_conf0..7) roi tu tren `H` xuong qua day: lac ngang, xoay, lat ngang. */
    function confOne(parent, W, H) {
        if (_confKeys === null) {
            _confKeys = [];
            for (var j = 0; j < 8; j++) if (KG.has('kg_fx_conf' + j)) _confKeys.push('kg_fx_conf' + j);
        }
        if (!_confKeys.length) return;
        var holder = new cc.Node(), sp = KG.img(_confKeys[Math.floor(Math.random() * _confKeys.length)]);
        var s0 = sp.getScale() * (0.7 + Math.random() * 0.55);
        sp.setScale(s0);
        holder.addChild(sp);
        var x0 = 10 + Math.random() * (W - 20), y0 = H + 30, t = 2.6 + Math.random() * 1.5;
        var sw = (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 46);
        holder.setPosition(x0, y0);
        holder.setRotation(Math.random() * 360);
        parent.addChild(holder);
        holder.runAction(cc.sequence(cc.spawn(
            cc.bezierTo(t, [cc.p(x0 + sw, y0 - H * 0.35), cc.p(x0 - sw, y0 - H * 0.7), cc.p(x0 + sw * 0.4, -40)]),
            cc.rotateBy(t, (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 280))), cc.removeSelf()));
        // lat ngang (RepeatForever o NGOAI cung - bay JSB)
        var ph = 0.16 + Math.random() * 0.2;
        sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, s0 * 0.12, s0).easing(cc.easeSineInOut()),
                                                  cc.scaleTo(ph, s0, s0).easing(cc.easeSineInOut()))));
    }

    /** Mot dong xu vang roi tu tren xuong qua day: lat lien tuc, xoay nhe, roi nhanh dan. */
    function coinDrop(parent, W, H) {
        var holder = new cc.Node(), c = KG.coin(28 + Math.random() * 16), k = c.getScale();
        holder.addChild(c);
        var x0 = 16 + Math.random() * (W - 32), t = 1.25 + Math.random() * 0.6;
        holder.setPosition(x0, H + 30);
        holder.setRotation((Math.random() - 0.5) * 50);
        parent.addChild(holder);
        holder.runAction(cc.sequence(cc.spawn(
            cc.moveTo(t, x0 + (Math.random() - 0.5) * 70, -40).easing(cc.easeQuadraticActionIn()),
            cc.rotateBy(t, (Math.random() - 0.5) * 120)), cc.removeSelf()));
        var ph = 0.12 + Math.random() * 0.08;
        c.setScaleX(k * (0.2 + Math.random() * 0.8));
        c.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, k * 0.12, k).easing(cc.easeSineIn()),
                                                 cc.scaleTo(ph, k, k).easing(cc.easeSineOut()))));
    }

    /** Goi `fn(host, W, H)` moi `every` giay trong `sec` giay (sau `delay`); `sec` 0 = mai mai. Tra node chu (z trong parent). */
    function spawner(parent, z, fn, W, H, every, sec, delay) {
        var host = new cc.Node();
        parent.addChild(host, z);
        var one = function () { fn(host, W, H); };
        if (!sec) {
            host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
                host.runAction(cc.repeatForever(cc.sequence(cc.callFunc(one), cc.delayTime(every))));
            })));
            return host;
        }
        var acts = [cc.delayTime(delay || 0)], n = Math.max(1, Math.round(sec / every)), i;
        for (i = 0; i < n; i++) { acts.push(cc.callFunc(one)); acts.push(cc.delayTime(every)); }
        host.runAction(cc.sequence(acts));
        return host;
    }

    M._winFlight = function (cb) {
        var d = D(), st = this.state, self = this, W = this.W, H = this.H;
        var list = [], f, k;
        for (k = 12; k >= 0; k--) for (f = 0; f < 4; f++) if (st.foundation[f].length > k) list.push(st.foundation[f][k]);
        if (!list.length) { cb(); return; }
        this._busy = true;
        this._winFly = true;
        this._flying = null;
        this._flyTok = (this._flyTok || 0) + 1;
        this._clearHint();
        KG.duck(7500);                     // nhac ha cho fanfare + bang thuong noi len

        var layer = new cc.Node();
        this.addChild(layer, Z_FX);
        this._kgMoment = layer;
        var top = new cc.Node();           // chu + tia + vang com + mua xu / hoa giay: tren bai dang bay
        top.setCascadeOpacityEnabled(true);
        this.addChild(top, CardSprite.Z_DRAG + 200);

        // 1. man toi + cuc quang
        var veil = new cc.LayerColor(cc.color(0, 12, 6, 0), W, H);
        layer.addChild(veil, 0);
        veil.runAction(cc.fadeTo(0.35, 110));
        if (KG.has('kg_fx_aurora')) {
            // hai dai cuc quang (ban thu hai lat X, lech pha) troi ngang +-20 diem, nhip sang (ASSETS_ART muc 5)
            var aw = KG.dw('kg_fx_aurora'), ah = new cc.Node();
            ah.setPosition(W / 2, H - MOMENT.auroraY);
            layer.addChild(ah, 1);
            for (var ai = 0; ai < 2; ai++) {
                var au = KG.fx.additive(KG.img('kg_fx_aurora'));
                var s0 = (W * (ai ? 1.05 : 1.2)) / aw * au.getScale();
                au.setScale(s0);
                if (ai) au.setScaleX(-s0);
                au.setPosition(ai ? 18 : -14, ai ? -26 : 0);
                au.setOpacity(0);
                ah.addChild(au, ai);
                au.runAction(cc.fadeTo(0.6, ai ? 170 : 235));
                au.runAction(cc.repeatForever(cc.sequence(
                    cc.moveBy(1.5, ai ? -36 : 34, 0).easing(cc.easeSineInOut()),
                    cc.moveBy(1.5, ai ? 36 : -34, 0).easing(cc.easeSineInOut()))));
            }
            this._kgAurora = ah;
        }
        KG.fx.twinkle(layer, W / 2, H - 260, W - 40, 220, 2, 0.12, MOMENT.dur - 0.4, 0.45, 0.2, COL.win);

        // 2. VUONG MIEN: la tren cung 4 coc nen (K) sang lan luot trai -> phai: nay to, quang + cot sang moc len, sao, "tach"
        var crown = [];
        for (f = 0; f < 4; f++) if (st.foundation[f].length) crown.push(st.foundation[f][st.foundation[f].length - 1]);
        for (var ci = 0; ci < crown.length; ci++) {
            (function (id, i) {
                var sp = self._sp[id];
                if (!sp) return;
                sp.setLocalZOrder(CardSprite.Z_DRAG + 60 + i);
                var s0 = sp.getScale();
                sp._kgS0 = s0;
                sp.runAction(cc.sequence(cc.delayTime(MOMENT.crown0 + i * MOMENT.crownDT), cc.callFunc(function () {
                    KG.snd('flip', i % 2);
                    var gl = KG.fx.glow(layer, sp.x, sp.y, 3, 1.25, 230, COL.win, false);
                    if (gl) gl.runAction(cc.sequence(cc.delayTime(0.45), cc.fadeOut(0.5), cc.removeSelf()));
                    if (KG.has('kg_fx_beam')) {
                        var bm = KG.fx.additive(KG.img('kg_fx_beam')), bs = bm.getScale() * 0.62;
                        bm.setAnchorPoint(0.5, 0.06);
                        bm.setPosition(sp.x, sp.y - d.CARD_H * 0.3);
                        bm.setScale(bs * 0.8, 0.01);
                        layer.addChild(bm, 2);
                        bm.runAction(cc.sequence(cc.scaleTo(0.2, bs, bs).easing(cc.easeSineOut()), cc.delayTime(0.35),
                                                 cc.fadeOut(0.45), cc.removeSelf()));
                    }
                    KG.fx.stars(top, sp.x, sp.y, 0, 5, 50, 0, 0.4, COL.win);
                }), cc.scaleTo(0.09, s0 * 1.2).easing(cc.easeSineOut()), cc.scaleTo(0.14, s0).easing(cc.easeBackOut())));
            })(crown[ci], ci);
        }

        // 3. CAO TRAO: chop sang + rung + vong song + loe sang + chu YOU WIN! + tia + vang com / xu no
        var ty = H / 2 - (MOMENT.textY - 889 / 2);      // giu do lech so voi giua man (kho 1111)
        top.runAction(cc.sequence(cc.delayTime(MOMENT.lead), cc.callFunc(function () {
            KG.snd('fanfare');
            KG.fx.flash(self, W, H, CardSprite.Z_DRAG + 190, 90, 0, cc.color(255, 236, 170));
            KG.fx.shake(self, 4);
            var rays = KG.fx.burst(top, W / 2, ty, 0, 1.0, 0, COL.win);
            rays.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.3, 150),
                                       cc.delayTime(MOMENT.dur - MOMENT.lead - 1.3), cc.fadeOut(0.4)));
            KG.fx.shock(top, W / 2, ty, 1, 2.4, 0.02, COL.win);
            KG.fx.shock(top, W / 2, ty, 1, 1.5, 0.18, COL.win);
            // loe sang: bung to tren chu roi thu nho tat han (khong che chu lau)
            if (KG.has('kg_fx_flare')) {
                var fl = KG.fx.additive(KG.img('kg_fx_flare')), fs = fl.getScale() * 1.5;
                fl.setPosition(W / 2, ty);
                fl.setScale(fs * 0.2);
                top.addChild(fl, 4);
                fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.16, fs * 1.6).easing(cc.easeSineOut()), cc.rotateBy(0.16, 20)),
                                         cc.spawn(cc.scaleTo(0.45, fs * 0.5), cc.fadeOut(0.45), cc.rotateBy(0.45, 30)),
                                         cc.removeSelf()));
            }
            // chu = node bao (scale nay / tho) chua anh ART (hoac chu serif du phong); vet sang quet tren chinh anh
            var word = new cc.Node(), wk = KG.has('kg_fx_youwin') ? 'kg_fx_youwin' : null, wf = 1;
            if (wk) {
                var wi = KG.img(wk);
                wf = (W * MOMENT.wordW) / (KG.IMG[wk].w * PX * (KG.IMG[wk].s || 1));
                wi.setScale(wi.getScale() * wf);
                word.addChild(wi, 0);
            } else {
                word.addChild(KG.text('YOU WIN!', 62, { color: COL.win, outline: cc.color(70, 36, 8), outlineW: 2.2,
                                                        shDY: 4 }), 0);
            }
            word.setPosition(W / 2, ty);
            word.setScale(2.2);
            top.addChild(word, 3);
            // DAP tu to xuong (nhu con dau), nay nhe roi tho
            word.runAction(cc.sequence(cc.scaleTo(0.16, 0.92).easing(cc.easeQuadraticActionIn()), cc.scaleTo(0.12, 1.04),
                cc.scaleTo(0.1, 1),
                cc.callFunc(function () {
                    if (wk) KG.fx.shine(word, wk, 2, { k: wf, t: 0.8 });
                    word.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, 1.04).easing(cc.easeSineInOut()),
                                                                cc.scaleTo(0.7, 1).easing(cc.easeSineInOut()))));
                })));
            // hoa tiet duoi chu (cuon + cuoc cheo + vang com) bat sau chu 0,15 s
            if (KG.has('kg_fx_youwin_orn')) {
                var orn = KG.img('kg_fx_youwin_orn'), of = (W * MOMENT.ornW) / KG.dw('kg_fx_youwin_orn');
                var os = orn.getScale() * of;
                orn.setPosition(W / 2, ty - MOMENT.ornDY);
                orn.setScale(0.01);
                top.addChild(orn, 2);
                orn.runAction(cc.sequence(cc.delayTime(0.15), cc.scaleTo(0.3, os).easing(cc.easeBackOut())));
            }
            // bui vang lap lanh quanh chu
            if (KG.has('kg_fx_glitter')) {
                for (var gq = 0; gq < 3; gq++) {
                    var gt = KG.fx.additive(KG.img('kg_fx_glitter')), gs = gt.getScale() * (1.1 - gq * 0.2);
                    gt.setPosition(W / 2 + (gq - 1) * 150, ty + (gq === 1 ? 52 : -8));
                    gt.setScale(gs);
                    gt.setOpacity(0);
                    top.addChild(gt, 1);
                    gt.runAction(cc.sequence(cc.delayTime(0.1 + gq * 0.12), cc.fadeTo(0.2, 230), cc.callFunc((function (n) {
                        return function () {
                            n.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.35, 90), cc.fadeTo(0.35, 230))));
                        };
                    })(gt))));
                }
            }
            KG.fx.stars(top, W / 2, ty, 4, 16, 210, 0.05, 0.6, COL.win);
            KG.fx.nuggets(top, W / 2, ty - 10, 2, 22, 180, 0.04, 0.9);
            KG.fx.nuggets(top, W / 2, self.bannerPad + G.barH + 30, 2, 16, 150, 0.45, 0.85);
            // xu no tung toe tu chu: bay cong, lat lien tuc, roi qua day
            if (KG.has('kg_fx_coin')) {
                for (var q = 0; q < 12; q++) {
                    var hc = new cc.Node(), c = KG.coin(34 + Math.random() * 14), ck = c.getScale();
                    hc.addChild(c);
                    var sx = (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 190);
                    hc.setPosition(W / 2, ty);
                    hc.setScale(0.2);
                    top.addChild(hc, 1);
                    hc.runAction(cc.sequence(cc.delayTime(Math.random() * 0.12), cc.spawn(
                        cc.bezierTo(1.4 + Math.random() * 0.5, [cc.p(W / 2 + sx * 0.4, ty + 130 + Math.random() * 90),
                                                               cc.p(W / 2 + sx, ty + 60), cc.p(W / 2 + sx * 1.3, ty - 460)]),
                        cc.scaleTo(0.2, 1), cc.rotateBy(1.6, (Math.random() < 0.5 ? -1 : 1) * 300)), cc.removeSelf()));
                    var ph = 0.11 + Math.random() * 0.08;
                    c.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, ck * 0.12, ck).easing(cc.easeSineIn()),
                                                             cc.scaleTo(ph, ck, ck).easing(cc.easeSineOut()))));
                }
            }
        })));

        // 4. mua xu + hoa giay ca man (sau chu, tren bai)
        spawner(top, 0, coinDrop, W, H, MOMENT.rainEvery, MOMENT.rainSec, MOMENT.rainFrom);
        spawner(top, 0, confOne, W, H, MOMENT.confEvery, MOMENT.confSec, MOMENT.lead);

        // 5. bai thac do nay de lai vet day
        var floorY = this.bannerPad + G.barH + d.CARD_H / 2;      // nay tren mep vang thanh go duoi
        var pool = new cc.Node();
        pool.setCascadeOpacityEnabled(true);
        this.addChild(pool, CardSprite.Z_DRAG - 10);
        var trails = [], ti = 0;
        var tsc = d.CARD_SCALE * CardSprite.W / CardAssets.SRC_W;
        var trail = function (card, x, y, rot) {
            var tsp;
            if (trails.length < MOMENT.pool) {
                tsp = new cc.Sprite();
                pool.addChild(tsp);
                trails.push(tsp);
            } else {
                tsp = trails[ti % MOMENT.pool];
                ti++;
                tsp.stopAllActions();
            }
            var fr = CardAssets.faceFrame(card);
            if (fr) tsp.setSpriteFrame(fr);
            tsp.setScale(tsc);
            tsp.setPosition(x, y);
            tsp.setRotation(rot);
            tsp.setOpacity(MOMENT.trailOp);
            tsp.setVisible(true);
            tsp.runAction(cc.sequence(cc.fadeOut(MOMENT.trailLife), cc.hide()));
        };
        var fly = [], t = 0, tr = 0, nextL = MOMENT.lead, li = 0, lastSpark = -1, skip = false, ended = false, end = null;
        var launch = function (id, idx) {
            var sp = self._sp[id];
            if (!sp) return;
            sp.stopAllActions();
            if (sp._kgS0) { sp.setScale(sp._kgS0); sp._kgS0 = undefined; }
            sp.setLocalZOrder(CardSprite.Z_DRAG + idx);
            var dir = (idx % 2) ? -1 : 1;
            if (sp.x < W * 0.3) dir = 1;
            else if (sp.x > W * 0.85) dir = -1;
            fly.push({ sp: sp, id: id, vx: dir * (150 + Math.random() * 170), vy: 80 + Math.random() * 260,
                       vr: dir * (60 + Math.random() * 160), acc: 0, on: true });
        };
        var tick = function (dt) {
            tr += dt;                       // gio that (het gio / bo qua); `t` kep 0,05 moi khung cho vat ly
            if (tr >= MOMENT.dur || skip) { end(); return; }
            if (dt > 0.05) dt = 0.05;
            t += dt;
            while (li < list.length && t >= nextL) { launch(list[li], li); li++; nextL += MOMENT.launch; }
            for (var i = 0; i < fly.length; i++) {
                var c = fly[i];
                if (!c.on) continue;
                c.vy -= MOMENT.g * dt;
                var nx = c.sp.x + c.vx * dt, ny = c.sp.y + c.vy * dt;
                if (ny < floorY) {
                    ny = floorY;
                    c.vy = -c.vy * MOMENT.bounce;
                    if (c.vy < 160) c.vy = 160 + Math.random() * 60;
                    if (t - lastSpark >= MOMENT.sparkEvery) {
                        lastSpark = t;
                        KG.fx.stars(top, nx, floorY - d.CARD_H * 0.45, 1, 3, 36, 0, 0.3, COL.win);
                    }
                }
                c.sp.setPosition(nx, ny);
                c.sp.setRotation(c.sp.getRotation() + c.vr * dt);
                c.acc += dt;
                if (c.acc >= MOMENT.trailEvery) { c.acc = 0; trail(c.id, nx, ny, c.sp.getRotation()); }
                if (nx < -60 || nx > W + 60) { c.on = false; c.sp.setVisible(false); }
            }
        };
        // cham man sau skipAfter giay: bo qua toi bang thuong (listener uu tien co dinh; go khi xong / khi ban da roi)
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (ended || KG.gone(top)) { KG.unlisten(ls); return false; }
                if (tr >= MOMENT.skipAfter) skip = true;
                return true;
            }
        });
        cc.eventManager.addListener(ls, -45);

        // 6. ket thuc: tat dan (chu + vet mo), bai ve 4 coc nen, roi bang thuong
        end = function () {
            if (ended) return;
            ended = true;
            KG.unlisten(ls);           // 09/11: go MOT lan (da tu go o tren thi lan 2 = Invalid Native Object, end() dung)
            self.unschedule(tick);
            top.stopAllActions();
            top.runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf()));
            pool.runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf()));
            veil.runAction(cc.fadeTo(0.3, 60));
            if (self._kgAurora && !KG.gone(self._kgAurora)) {
                self._kgAurora.stopAllActions();
                self._kgAurora.runAction(cc.sequence(cc.fadeOut(0.35), cc.removeSelf()));
                self._kgAurora = null;
            }
            self._winFly = false;
            self._busy = false;
            for (var i = 0; i < list.length; i++) {
                var sp = self._sp[list[i]];
                if (!sp) continue;
                sp.stopAllActions();
                if (sp._kgS0) { sp.setScale(sp._kgS0); sp._kgS0 = undefined; }
                sp.setRotation(0);
                sp.setVisible(true);
            }
            self._relayout(false);
            cb();
        };
        this.schedule(tick, 0);
    };

    KG.board = M;
    KG.G = G;
})();
