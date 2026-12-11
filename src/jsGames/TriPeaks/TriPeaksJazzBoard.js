/**
 * TriPeaks - TriPeaksJazzBoard.js - BAN CHOI theme JAZZ AGE SKYLINE 1929 (mockup gen/tb_table, tb_wild, tb_peak,
 * tb_win_moment, tb_restart, tb_offer, tb_nomoves, tb_clear, tb_fail, tb_leave - anh duyet 06/11).
 *
 * `TriPeaksJazz.board` = bo ham GHI DE cung ten cua TriPeaksBoard (ban goc giu ten `_tj<ten>`) va cua CardTable
 * (_buildFelt, _buildHud, confirmBox). Tron o `extend(...)` dau TriPeaksBoard.js. KHONG ghi de ctor / onEnter / onExit.
 * MOI LUAT van nam o TriPeaksState: file nay chi VE + hoat canh + am thanh, khong tu quyet la nao choi duoc.
 *
 * Bo cuc doc (diem thiet ke, do tren mockup crop 864x1536 / 1,728, kho 889): thanh tren + dai SCORE bam DINH; hang 4 o
 * vat pham, khung ban, noc / bai + thuoc STREAK bam DAY (cong bannerPad); thap bai nam giua (lan chia cho trong theo ty le
 * mockup, kho 1111 du cao thi phan lon cho trong vao khe thap - thuoc). ES5 thuan.
 */
(function () {
    if (typeof TriPeaksJazz === 'undefined') return;
    var TJ = TriPeaksJazz, COL = TJ.COL, PX = TJ.PX;

    TJ.add({
        // ban/tj_hudkit + tj_itemkit + tj_cardfx (Codex nen trong suot, ban/cut_tj.py)
        tj_tb_top: { f: 'tb/tb_top.webp', w: 910, h: 103 },
        tj_tb_meter: { f: 'tb/tb_meter.webp', w: 760, h: 75 },
        tj_tb_tip: { f: 'tb/tb_tip.webp', w: 582, h: 51, ins: [29, 0, 29, 0] },
        tj_tb_restart: { f: 'tb/tb_restart.webp', w: 295, h: 67, ins: [33, 0, 33, 0] },
        tj_tb_ic_restart: { f: 'tb/tb_ic_restart.webp', w: 53, h: 54 },
        tj_tb_disc: { f: 'tb/tb_disc.webp', w: 85, h: 85 },
        tj_tb_dia_on: { f: 'tb/tb_dia_on.webp', w: 62, h: 67 },
        tj_tb_dia_off: { f: 'tb/tb_dia_off.webp', w: 48, h: 54 },
        tj_tb_lamp_on: { f: 'tb/tb_lamp_on.webp', w: 65, h: 51 },
        tj_tb_lamp_off: { f: 'tb/tb_lamp_off.webp', w: 57, h: 38 },
        tj_tb_tile: { f: 'tb/tb_tile.webp', w: 217, h: 156 },
        tj_tb_tile_on: { f: 'tb/tb_tile_on.webp', w: 217, h: 155 },
        tj_tb_cnt: { f: 'tb/tb_cnt.webp', w: 89, h: 39 },
        tj_tb_ic_hint: { f: 'tb/tb_ic_hint.webp', w: 67, h: 66 },
        tj_tb_ic_undo: { f: 'tb/tb_ic_undo.webp', w: 67, h: 47 },
        tj_tb_ic_wild: { f: 'tb/tb_ic_wild.webp', w: 67, h: 62 },
        tj_tb_ic_shuffle: { f: 'tb/tb_ic_shuffle.webp', w: 67, h: 54 },
        tj_tb_wildcard: { f: 'tb/tb_wildcard.webp', w: 155, h: 201 },
        tj_tb_glow: { f: 'tb/tb_glow.webp', w: 220, h: 277 },
        tj_tb_glow_violet: { f: 'tb/tb_glow_violet.webp', w: 225, h: 281 },
        tj_tb_lock: { f: 'tb/tb_lock.webp', w: 78, h: 90 },
        // 09/11 goi y nhu Solitaire (chep res/KlondikeGold/tb, Codex nen trong suot - vang hop Jazz Age)
        tj_tb_halo: { f: 'tb/tb_halo.webp', w: 226, h: 278 },
        tj_tb_spark: { f: 'tb/tb_spark.webp', w: 61, h: 65 }
    });

    /** So do ban (diem, mockup tb_table 889 cao). Doi so nao ghi ngay + loi anh. */
    var G = {
        lineY: 51.5, topLinePx: 92.5,                   // vach vang day thanh tren (tu dinh) / vi tri vach trong anh tb_top
        xX: 30.4, xY: 25.2, xSize: 31,
        titleY: 23.7, titleSize: 28, titleW: 210,
        walR: 486.7, walY: 23.1, walSize: 22.5, coinD: 25.5, coinY: 24.3, coinGap: 12.8,
        scX: 16.8, scY: 76.4, scSize: 24, scGap: 10.4, scvY: 75.8, scvSize: 25.5,
        rsX: 400.8, rsY: 77.3, rsW: 185, rsH: 34, rsIcX: 333.6, rsIcY: 75.5, rsIcW: 24, rsTX: 417.5, rsTY: 76.4, rsTSize: 15,
        playTop: 96,                                    // tran vung choi (tu dinh) = HUD 52 + dai SCORE 44 nhu ban goc
        rimTop: 103, rimTopPad: 22, rimBot: 111, rimBotPad: 5.8,  // vach ngoai khung: tren (tu dinh) / duoi (tu day)
        pileCY: 252.7, pileK: 1.15, pileMax: 0.95, pileDist: 1.85,
        meterGap: 34, meterH: 36.5, meterW: 419,      // 09/11: 23,3 -> 34 cho bang chi dan WILD (cao 25) nam lot giua
        stkX: -177.7, stkSize: 20.5, xGap: 10.4, stkXSize: 21.5, diaX0: -25.2, diaDX: 22.1, diaOn: 0.47, diaOff: 0.42,
        // 09/11: stkXSize doi ten tu xSize (trung khoa xSize cua nut X -> X bi thu con 21,5)
        band0: 115.8, band1: 46.2, minB0: 34, minB1: 20, extraTop: 0.3,
        lampDY: 11.9, lampW: 24,
        tipH: 25, tipSize: 13.5,
        tileCY: 51, tileW: 118.1, tileH: 81, tileX0: 8.1, tileGap: 4,
        icY: 20, icW: 27.3, nameY: -2, nameSize: 15.5, cntY: -23.7, cntW: 46.6, cntSize: 13,
        discD: 41.6, numSize: 22,
        skyX: 249.4, skyY: 172.5                        // skyline nuong san trong ni NIGHTFALL (tam, tu dinh)
    };

    var D = function () { return TriPeaksDefs; };
    var Z_FX = 130;                 // lop hieu ung khoanh khac (tren bai + thuoc, duoi HUD)
    var BTN_PW = 4.4, BTN_PH = 3.3; // dem trong suot quanh 4 nut (anh 186x83, dac 178x77) -> co hien = co nhin + dem
    var FR_P = 7.8;                 // dem quanh khung popup (anh 716x602, dac 703x587) -> 2 x 3,9 diem

    var M = {};

    /** Doi mau [r,g,b] cua Defs sang mau theme (chu noi / thong bao). */
    function tone(col) {
        var d = D();
        if (col === d.C_BAD) return COL.warn;
        if (col === d.C_DIM || col === d.C_INK) return cc.color(232, 222, 204);
        return COL.num;
    }

    /** Tam y popup: mockup (889) dat tam o `yTop` tu dinh -> kho 1111 giu DO LECH so voi giua man. */
    M._tjCy = function (yTop) { return this.H / 2 - (yTop - 889 / 2); };

    /* ================================================================================================================
     * NEN + THANH TREN
     * ============================================================================================================== */

    /** Ni ban DANG CHON (shop doi -> trong van doi theo), neo dinh, KHONG man den. Khung Art Deco dat o _relayout. */
    M._buildFelt = function () {
        var id = CardSkins.selected('felt');
        var bg = TJ.feltSprite(id, this.W, this.H) || TJ.feltSprite('casino', this.W, this.H);
        if (!bg) { CardTable.prototype._buildFelt.call(this); return; }
        this.addChild(bg, -2);
        this._bgImg = bg;
        if (this.ST > 0) this._tjFeltDown(bg, this.ST);
        var rk = (id === 'ocean') ? 'tj_felt_rim_silver' : 'tj_felt_rim_gold';
        this._tjRimKey = TJ.has(rk) ? rk : 'tj_felt_rim_gold';
        TJ.music('table');
        // CardTable doc `_felt`; ban ghi de _buildHud nen chi giu cho dung
        this._felt = new cc.Node();
        this.addChild(this._felt, 0);
    };

    /**
     * 08/12 iOS (vung an toan tren ST > 0): ni neo DINH de hoa tiet (skyline NIGHTFALL) nam dung trong khung Art Deco - khung
     * ha ST thi ni ha theo ST, khe [H - ST, H] lap bang chinh dai tren cung cua ni LAT DOC (noi lien mep, khong dai den).
     * Ni cao >= man (cover) nen ha ST van phu kin day. ST = 0 (Android / portal cu): khong goi.
     */
    M._tjFeltDown = function (host, st) {
        var sp = host.getChildren()[0];
        host.setPositionY(host.getPositionY() - st);
        if (!sp || !sp.getTexture || !sp.getTexture()) return;
        var cs = sp.getContentSize(), k = sp.getScaleY() || 1;
        var cap = new cc.Sprite(sp.getTexture(), cc.rect(0, 0, cs.width, Math.min(cs.height, st / k + 2)));
        cap.setFlippedY(true);
        cap.setScale(sp.getScaleX(), k);
        cap.setAnchorPoint(0.5, 0);
        cap.setPosition(sp.getPositionX(), sp.getPositionY() - 1);
        host.addChild(cap);
    };

    /** Khung Art Deco (lop rieng): vach tren 103 diem tu dinh, vach duoi 111 diem tren hang 4 o (doi theo banner). */
    M._tjPlaceRim = function () {
        var k = this._tjRimKey;
        if (!k || !TJ.has(k)) return;
        var yTop = this.H - (this.ST || 0) - G.rimTop + G.rimTopPad;     // 08/12 iOS: khung ha theo HUD (vung an toan ST)
        var yBot = this.bannerPad + G.rimBot - G.rimBotPad;
        var h = Math.max(200, yTop - yBot);
        if (this._tjRim && this._tjRimH === h) return;
        if (this._tjRim && !TJ.gone(this._tjRim)) this._tjRim.removeFromParent(true);
        var r = TJ.slice9(k, this.W, h);
        r.setPosition(this.W / 2, yTop - h / 2);
        this.addChild(r, -1);
        this._tjRim = r;
        this._tjRimH = h;
    };

    /** Thanh tren onyx (mockup tb_table): X nga, LEVEL n serif nga, vi = xu + so vang can phai (khong pill). */
    M._buildHud = function () {
        // 08/12 iOS: thanh onyx + X / LEVEL n / vi ha xuong vung an toan tren (ST, chi iOS doc > 0); ni ban van phu kin.
        var W = this.W, H = this.H - (this.ST || 0), self = this;
        var hud = new cc.Node();
        this.addChild(hud, CardTable.Z_HUD);
        this._hud = hud;
        var a = TJ.IMG.tj_tb_top, bar = TJ.sprite('tj_tb_top');
        var k = (W + 2) / ((a.w - 10) || 1);
        bar.setScale(k);
        bar.setAnchorPoint(0.5, 1);
        bar.setPosition(W / 2, H - G.lineY + G.topLinePx * k);
        hud.addChild(bar, 0);
        this._hudBg = bar;
        // 09/12 iOS (anh "bo HAN slot nen o topbar"): ST > 0 thi BO nen thanh onyx, X / LEVEL / vi nam thang tren nen ban,
        // van duoi ST. ST = 0: y nhu cu.
        if (this.ST > 0) bar.setVisible(false);

        var S = 56, xb = new cc.Node(), xv = new cc.Node();
        xb.setContentSize(S, S);
        xb.setAnchorPoint(0.5, 0.5);
        xb.setPosition(G.xX, H - G.xY);
        xv.setPosition(S / 2, S / 2);
        xb.addChild(xv);
        xv.addChild(TJ.text('X', G.xSize, { color: COL.ivory, shDY: 2 }));
        hud.addChild(xb, 2);
        TJ.touchIn(xb, xv, S, S, function () { TJ.snd('click'); self.askLeave(); });
        this._btnExit = xb;

        if (this._opts.title) {
            this._lbTitle = TJ.putText(hud, this._opts.title, G.titleSize, W / 2, H - G.titleY,
                                       { color: COL.ivory, shDY: 2, maxW: G.titleW });
        }
        if (this._opts.showCoins !== false) {
            var wn = new cc.Node();
            hud.addChild(wn, 3);
            var lb = TJ.text('0', G.walSize, { color: COL.num, shDY: 1.5, ax: 1 });
            lb.setPosition(G.walR, H - G.walY);
            wn.addChild(lb, 2);
            var ic = TJ.coin(G.coinD);
            wn.addChild(ic, 1);
            var place = function () {
                var tw = lb.getContentSize().width * lb.getScale();
                ic.setPosition(G.walR - tw - G.coinGap - G.coinD / 2, H - G.coinY);
            };
            // so dem len (countUp) goi setString -> dong xu bam theo be ngang so
            var ss = lb.setString;
            lb.setString = function (v) { ss(v); place(); };
            var wl = {
                node: wn, label: lb, icon: ic,
                set: function (n) { lb.setString('' + n); },
                coinPos: function () { return cc.p(ic.x, ic.y); },
                bump: function () { TJ.bump(ic); }
            };
            wl.set(CardProfile.coins());
            this._wallet = wl;
            this._coinTag = {
                node: wn, label: lb, icon: ic,
                set: function (n) { wl.set(n); },
                bump: function () { wl.bump(); },
                setVisible: function (v) { wn.setVisible(v); }
            };
        }
    };

    /** Dai SCORE (nga + so vang) + vien RESTART LEVEL tim vien vang (bam DINH). */
    M._buildStatBar = function () {
        var H = this.H - (this.ST || 0);     // 08/12 iOS: dai SCORE / RESTART do tu day vung an toan tren
        var bar = new cc.Node();
        this.addChild(bar, 60);
        this._statBar = bar;
        var cap = TJ.putText(bar, 'SCORE:', G.scSize, G.scX, H - G.scY, { color: COL.ivory, ax: 0, shDY: 2 });
        var cw = cap.getContentSize().width;
        this._lbScore = TJ.putText(bar, '0', G.scvSize, G.scX + cw + G.scGap, H - G.scvY,
                                   { color: COL.num, ax: 0, shDY: 2 });
        this._lbStreak = null;

        var rb = new cc.Node();
        rb.setPosition(G.rsX, H - G.rsY);
        bar.addChild(rb, 2);
        var rv = new cc.Node();
        rb.addChild(rv);
        var ra = TJ.IMG.tj_tb_restart;
        rv.addChild(TJ.slice9('tj_tb_restart', G.rsW + 5, G.rsH * ra.h / (ra.h - 9)), 0);
        var ic = TJ.imgW('tj_tb_ic_restart', G.rsIcW * 53 / 48);
        ic.setPosition(G.rsIcX - G.rsX, G.rsY - G.rsIcY);
        rv.addChild(ic, 1);
        TJ.putText(rv, 'RESTART LEVEL', G.rsTSize, G.rsTX - G.rsX, G.rsY - G.rsTY,
                   { color: COL.ivory, shDY: 1.5, maxW: 128 });
        this._btReplay = rb;
        this._tjReplayVis = rv;
    };

    /* ================================================================================================================
     * HINH HOC
     * ============================================================================================================== */

    /**
     * Ti le la + moi moc doc. Ba rang buoc nhu ban goc (tran 0,80; be ngang; chieu cao) - chieu cao nay tinh cho bo cuc
     * mockup: noc / bai (la to hon thap x1,15, tam 252,7 diem tu day) + thuoc STREAK ngay tren + thap bai. Cho trong
     * chia nhu mockup (115,8 tren thap / 46,2 thap -> thuoc); du them (kho 1111) thi 30 % len tren thap, 70 % vao khe
     * thap -> thuoc. Goi lai moi khi banner doi chieu cao.
     */
    M._measure = function () {
        var L = this.st.L, W = this.W, H = this.H, bp = this.bannerPad;
        var top = H - (this.ST || 0) - G.playTop;     // 08/12 iOS: tran vung choi duoi HUD da ha ST -> thap tu co theo cho
        var pileTop0 = bp + G.pileCY;                               // + pch/2 duoi day
        var kTab = 1 + (L.tiers - 1) * TP_STEP_MAX;
        var room = top - pileTop0 - G.meterGap - G.meterH - G.minB0 - G.minB1;
        var sV = room / (CardSprite.H * (kTab + G.pileK / 2));
        var sW = (W - TP_MARGIN * 2) / (CardSprite.W * ((L.cols - 1) * TP_PITCH + 1));
        var s = Math.min(TP_MAX_SCALE, sW, sV);
        if (s < 0.30) s = 0.30;
        this._s = s;
        this._cw = CardSprite.W * s;
        this._ch = CardSprite.H * s;
        this._px = this._cw * TP_PITCH;
        var ps = Math.min(G.pileMax, s * G.pileK);
        this._ps = ps;
        this._pcw = CardSprite.W * ps;
        this._pch = CardSprite.H * ps;

        this._pileCY = bp + G.pileCY;
        this._meterCY = this._pileCY + this._pch / 2 + G.meterGap + G.meterH / 2;
        var meterTop = this._meterCY + G.meterH / 2;

        var roomTab = top - meterTop - G.minB0 - G.minB1;
        var kMax = (L.tiers > 1) ? (roomTab / this._ch - 1) / (L.tiers - 1) : TP_STEP;
        this._step = this._ch * Math.max(TP_STEP, Math.min(TP_STEP_MAX, kMax));
        var tabH = this._ch + this._step * (L.tiers - 1);
        var free = Math.max(0, top - meterTop - tabH);
        var base = G.band0 + G.band1, b0;
        if (free <= base) b0 = free * G.band0 / base;
        else b0 = G.band0 + (free - base) * G.extraTop;

        this._gapTop = top;
        this._tabTop = top - b0;
        this._boostCY = bp + G.tileCY;
        this._originX = (W - ((L.cols - 1) * this._px + this._cw)) / 2;
        var i, p;
        for (i = 0; i < L.size; i++) {
            this._slotPos[i] = cc.p(
                this._originX + L.GX[i] * this._px + this._cw / 2,
                this._tabTop - L.ROW[i] * this._step - this._ch / 2);
        }
        // den thap: tren la DINH moi ngon (hang thap nhat trong PEAKS[p]; nhieu la cung hang -> giua chung)
        this._tjLampPos = [];
        for (p = 0; p < L.PEAKS.length; p++) {
            var pk = L.PEAKS[p], r0 = 1e9, sx = 0, n = 0;
            for (i = 0; i < pk.length; i++) r0 = Math.min(r0, L.ROW[pk[i]] | 0);
            for (i = 0; i < pk.length; i++) if ((L.ROW[pk[i]] | 0) === r0) { sx += this._slotPos[pk[i]].x; n++; }
            this._tjLampPos.push(cc.p(sx / Math.max(1, n), this._tabTop - r0 * this._step + G.lampDY));
        }
    };

    /* ================================================================================================================
     * DUNG
     * ============================================================================================================== */

    /** O khoa: o khoa vang Art Deco (Codex tj_tb_lock) gan vao CHINH la (he toa do 72x101 cua CardSprite). */
    M._addLockBadge = function (sp) {
        if (!TJ.has('tj_tb_lock')) { this._tj_addLockBadge(sp); return; }
        var lk = TJ.sprite('tj_tb_lock');
        lk.setScale(34 / TJ.IMG.tj_tb_lock.w);
        lk.setPosition(CardSprite.W / 2, CardSprite.H / 2 - 2);
        sp.addChild(lk, 20);
        sp.__lock = lk;
    };

    /** Noc + bai cua ban goc, roi: dia so la noc (onyx vien vang), vong WILD tim, la WILD vang, thuoc STREAK, den thap. */
    M._buildPiles = function () {
        this._tj_buildPiles();
        var self = this;
        if (this._lbStock) this._lbStock.setVisible(false);
        if (this._wildRing && !TJ.gone(this._wildRing)) this._wildRing.removeFromParent(true);

        // dia so la noc: tam la tren cung chong noc
        var tag = new cc.Node();
        this._pileRoot.addChild(tag, 3);
        var da = TJ.IMG.tj_tb_disc;
        tag.addChild(TJ.imgW('tj_tb_disc', G.discD * da.w / 78), 0);
        this._tjStockNum = TJ.putText(tag, '0', G.numSize, 0, 1, { color: COL.ivory, shDY: 1.5, z: 1, maxW: 34 });
        this._tjStockTag = tag;

        // WILD tren bai: la WILD vang (Codex) + chu WILD + vong tim nhip (thay DrawNode vong vang cu)
        var W0 = CardSprite.W, H0 = CardSprite.H;
        var wild = new cc.Node();
        wild.setPosition(W0 / 2, H0 / 2);
        wild.setVisible(false);
        this._waste.addChild(wild, 19);
        if (TJ.has('tj_tb_wildcard')) {
            var wc = TJ.sprite('tj_tb_wildcard');
            wc.setScale(W0 / 145, H0 / 196);
            wild.addChild(wc, 0);
        }
        TJ.putText(wild, 'WILD', 17, 0, -H0 / 2 + 22, { color: cc.color(84, 44, 150), shadow: false, z: 2 });
        this._tjWild = wild;
        var g = TJ.has('tj_tb_glow_violet') ? TJ.fx.additive(TJ.sprite('tj_tb_glow_violet')) : new cc.Node();
        g.setPosition(W0 / 2, H0 / 2);
        if (TJ.has('tj_tb_glow_violet')) g.setScale((W0 + 4) / 160, (H0 + 4) / 216);
        g.setVisible(false);
        this._waste.addChild(g, 18);
        this._wildRing = g;

        this._tjBuildMeter();
        this._tjBuildLamps();
        self._tjStreak0 = 0;
    };

    /** Thuoc STREAK (mockup: khung onyx vien vang mui ten 2 dau, "STREAK x5", 10 den kim cuong). */
    M._tjBuildMeter = function () {
        var m = new cc.Node();
        this.addChild(m, 12);
        this._tjMeter = m;
        var ma = TJ.IMG.tj_tb_meter;
        m.addChild(TJ.imgW('tj_tb_meter', G.meterW * ma.w / 749), 0);
        var cap = TJ.putText(m, 'STREAK', G.stkSize, G.stkX, 0, { color: COL.ivory, ax: 0, shDY: 1.5 });
        this._tjStkN = TJ.putText(m, 'x0', G.stkXSize, G.stkX + cap.getContentSize().width + G.xGap, 0,
                                  { color: COL.num, ax: 0, shDY: 1.5 });
        this._tjDia = [];
        for (var i = 0; i < 10; i++) {
            var x = G.diaX0 + i * G.diaDX;
            var off = TJ.sprite('tj_tb_dia_off');
            off.setScale(G.diaOff);
            off.setPosition(x, 0);
            m.addChild(off, 1);
            var on = TJ.sprite('tj_tb_dia_on');
            on.setScale(G.diaOn);
            on.setPosition(x, 0);
            on.setVisible(false);
            m.addChild(on, 2);
            this._tjDia.push({ on: on, off: off, x: x });
        }
    };

    /** Den thap nho tren moi ngon (sang han khi ngon don xong - peakGot). */
    M._tjBuildLamps = function () {
        var L = this.st.L;
        this._tjLamps = [];
        var k = G.lampW / (TJ.IMG.tj_tb_lamp_off.w || 57);
        for (var p = 0; p < L.PEAKS.length; p++) {
            var n = new cc.Node();
            this.addChild(n, 9);
            var off = TJ.sprite('tj_tb_lamp_off');
            off.setScale(k);
            n.addChild(off, 1);
            var on = TJ.sprite('tj_tb_lamp_on');
            on.setScale(k);
            on.setVisible(false);
            n.addChild(on, 2);
            this._tjLamps.push({ node: n, on: on, off: off, k: k, lit: false });
        }
    };

    /** Bon o vat pham (mockup: khung tim vien vang, icon vang, ten nga, vien so tim "x1"; het luot -> xu + gia). */
    M._buildBoosters = function () {
        var self = this, d = D();
        this._boostRoot = new cc.Node();
        this.addChild(this._boostRoot, 60);
        var defs = [
            { key: 'hint', name: 'HINT', price: d.PRICE_HINT, cb: function () { self._useHint(); } },
            { key: 'undo', name: 'UNDO', price: d.PRICE_UNDO, cb: function () { self._useUndo(); } },
            { key: 'wild', name: 'WILD', price: d.PRICE_WILD, cb: function () { self._useWild(); } },
            { key: 'shuffle', name: 'SHUFFLE', price: d.PRICE_SHUFFLE, cb: function () { self._useShuffle(); } }
        ];
        var ta = TJ.IMG.tj_tb_tile, ca = TJ.IMG.tj_tb_cnt;
        var TWt = G.tileW * ta.w / 210, THt = G.tileH * ta.h / 150;
        this._boosts = [];
        for (var i = 0; i < defs.length; i++) {
            var host = new cc.Node(), vis = new cc.Node();
            host.addChild(vis);
            vis.addChild(TJ.stretch('tj_tb_tile', TWt, THt), 0);
            var on = TJ.stretch('tj_tb_tile_on', TWt, THt);
            on.setVisible(false);
            vis.addChild(on, 1);
            var ic = TJ.sprite('tj_tb_ic_' + defs[i].key);
            ic.setScale(G.icW / 67);
            ic.setPosition(0, G.icY);
            vis.addChild(ic, 2);
            var nm = TJ.putText(vis, defs[i].name, G.nameSize, 0, G.nameY, { color: COL.ivory, shDY: 1.5, maxW: G.tileW - 14 });
            var pill = TJ.imgW('tj_tb_cnt', G.cntW * ca.w / 85);
            pill.setPosition(0, G.cntY);
            vis.addChild(pill, 2);
            var cnt = TJ.putText(vis, 'x1', G.cntSize, 0, G.cntY + 0.5, { color: COL.ivory, shDY: 1, z: 4 });
            var cn = TJ.coin(12);
            cn.setVisible(false);
            vis.addChild(cn, 4);
            this._boostRoot.addChild(host, 1);
            this._boosts.push({ node: host, vis: vis, on: on, name: nm, cost: cnt, coin: cn,
                                cb: defs[i].cb, key: defs[i].key, price: defs[i].price });
        }
    };

    /** Bang chu WILD: vien den bo tron vien vang + chu sans nga. Dung MOT LAN, sau do chi bat / tat + doi cho. */
    M._buildWildTip = function () {
        var t = new cc.Node();
        t.setVisible(false);
        this.addChild(t, 70);
        var lb = TJ.text('PICK ANY CARD ON THE TABLE TO CLEAR IT', G.tipSize, { font: 'sans', color: COL.ivory, shDY: 1 });
        var w = Math.min(this.W - 30, lb.getContentSize().width + 44);
        TJ.fit(lb, w - 30);
        var a = TJ.IMG.tj_tb_tip;
        t.addChild(TJ.slice9('tj_tb_tip', w + 4.4, G.tipH * a.h / (a.h - 8)), 0);
        lb.setPosition(0, 0.5);
        t.addChild(lb, 1);
        this._wildTip = t;
    };

    /* ================================================================================================================
     * BO TRI (chay lai khi banner doi)
     * ============================================================================================================== */

    M._relayout = function () {
        var W = this.W, i;
        this._tjPlaceRim();
        if (!this._dealing) {
            for (i = 0; i < this.st.L.size; i++) {
                var sp = this._slotNode[i];
                if (!sp) continue;
                sp.setScale(this._s);
                sp.setPosition(this._slotPos[i]);
            }
        }
        // noc trai, bai phai: tam cach nhau 1,85 be ngang la (mockup), doi xung quanh giua man
        var dist = this._pcw * G.pileDist;
        var sx = W / 2 - dist / 2, wx = W / 2 + dist / 2, cy = this._pileCY, ps = this._ps;
        this._stockShadow.setScale(ps);
        this._stockShadow.setPosition(sx - 2 * ps, cy - 4 * ps);
        this._stockTop.setScale(ps);
        this._stockTop.setPosition(sx, cy);
        if (this._tjStockTag) this._tjStockTag.setPosition(sx, cy);
        this._waste.setScale(ps);
        this._waste.setPosition(wx, cy);
        this._stockPos = cc.p(sx, cy);
        this._wastePos = cc.p(wx, cy);

        if (this._tjMeter) this._tjMeter.setPosition(W / 2, this._meterCY);
        if (this._tjLamps) {
            for (i = 0; i < this._tjLamps.length; i++) this._tjLamps[i].node.setPosition(this._tjLampPos[i]);
        }

        var n = this._boosts.length;
        for (i = 0; i < n; i++) {
            var b = this._boosts[i];
            var bx = G.tileX0 + i * (G.tileW + G.tileGap);
            b.node.setPosition(bx + G.tileW / 2, this._boostCY);
            b.x = bx; b.y = this._boostCY - G.tileH / 2; b.w = G.tileW; b.h = G.tileH;
        }
        this._refreshBoosters();
        this._syncWildTip();
    };

    /* ================================================================================================================
     * DONG BO HINH THEO TRANG THAI
     * ============================================================================================================== */

    M._refreshHud = function () {
        var st = this.st;
        this._lbScore.setString('' + st.score);
        this._tjSyncMeter();
        var left = st.stockLeft();
        if (this._tjStockNum) {
            this._tjStockNum.setString('' + left);
            this._tjStockNum.setScale(1);
            TJ.fit(this._tjStockNum, 34);
        }
        this._stockTop.setVisible(left > 0);
        this._stockShadow.setVisible(left > 1);
        this._waste.setCard(st.top() === D().WILD ? st.waste[st.waste.length - 1] : st.top(), true);
        if (this._tjWild) this._tjWild.setVisible(st.wildOn);
        var g = this._wildRing;
        if (g) {
            var was = g.isVisible();
            g.setVisible(st.wildOn);
            if (st.wildOn && !was) {
                g.stopAllActions();
                g.setOpacity(255);
                g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 110), cc.fadeTo(0.45, 255))));
            } else if (!st.wildOn) g.stopAllActions();
        }
        this._tjSyncLamps();
        this.refreshCoins();
        this._refreshBoosters();
        this._syncWildTip();
    };

    /** Thuoc STREAK = `st.streak` co san (khong them thuong): min(streak, 10) den sang + "x<streak>"; den moi sang nay. */
    M._tjSyncMeter = function () {
        if (!this._tjDia) return;
        var n = this.st.streak | 0, lit = Math.min(10, n), i;
        this._tjStkN.setString('x' + n);
        for (i = 0; i < this._tjDia.length; i++) {
            var dd = this._tjDia[i];
            dd.on.setVisible(i < lit);
            dd.off.setVisible(i >= lit);
        }
        var p0 = this._tjStreak0 | 0;
        if (n > p0 && lit > 0 && !this._dealing) {
            var d = this._tjDia[lit - 1], s0 = G.diaOn;
            d.on.stopAllActions();
            d.on.setScale(s0 * 1.7);
            d.on.runAction(cc.scaleTo(0.22, s0).easing(cc.easeBackOut()));
            TJ.fx.stars(this._tjMeter, d.x, 0, 4, 4, 22, 0, 0.3, COL.win);
            if (n >= 3) {
                var t = this._tjStkN, ts = t.getScale();
                t.stopAllActions();
                t.runAction(cc.sequence(cc.scaleTo(0.09, ts * 1.25), cc.scaleTo(0.14, ts)));
            }
        }
        this._tjStreak0 = n;
    };

    /** Den thap: sang khi ngon da tra thuong (peakGot) - undo lui thi tat lai. */
    M._tjSyncLamps = function () {
        if (!this._tjLamps) return;
        var got = this.st.peakGot | 0;
        for (var p = 0; p < this._tjLamps.length; p++) {
            var lp = this._tjLamps[p], on = ((got >>> p) & 1) === 1;
            lp.on.setVisible(on);
            lp.off.setVisible(!on);
            if (!on && lp.glow && !TJ.gone(lp.glow)) { lp.glow.removeFromParent(true); lp.glow = null; }
            lp.lit = on;
        }
    };

    M._refreshBoosters = function () {
        if (!this._boosts) return;
        var wildOn = !!(this.st && this.st.wildOn);
        for (var i = 0; i < this._boosts.length; i++) {
            var b = this._boosts[i], k = this._itemLeft(b.key);
            // con luot thi in SO LUOT, het thi in GIA (xu + so) - mot o chi noi mot dieu
            if (k > 0) {
                b.cost.setString('x' + k);
                b.cost.setPositionX(0);
                b.coin.setVisible(false);
            } else {
                b.cost.setString('' + b.price);
                var tw = b.cost.getContentSize().width, gw = 12 + 3 + tw;
                b.coin.setPosition(-gw / 2 + 6, G.cntY);
                b.cost.setPositionX(-gw / 2 + 15 + tw / 2);
                b.coin.setVisible(true);
            }
            if (b.on) b.on.setVisible(b.key === 'wild' && wildOn);
        }
    };

    /**
     * Bang chu WILD: van "sat thap bai" (19/09 - chay theo la THAP NHAT con lai), khong de len thuoc STREAK. Kem quang
     * vang tren moi la lay duoc khi WILD dang bat (tb_wild).
     */
    M._syncWildTip = function () {
        var t = this._wildTip;
        this._tjWildGlows();
        if (!t) return;
        if (!this.st.wildOn || this._ended) { t.setVisible(false); return; }
        var low = null;
        for (var i = 0; i < this.st.L.size; i++) {
            if (!this._slotNode[i]) continue;
            var yb = this._slotPos[i].y - this._ch / 2;
            if (low === null || yb < low) low = yb;
        }
        if (low === null) { t.setVisible(false); return; }
        // 09/11 (session chinh, so mockup tb_wild): bang chi dan nam GIUA thuoc STREAK va coc stock / waste ("floats just
        // above the stock and waste") - truoc dat sat duoi hang la cuoi, cham mep la.
        var y = this._pileCY + this._pch / 2 + G.meterGap / 2;
        t.setPosition(this.W / 2, y);
        t.setVisible(true);
    };

    /** Quang vien vang (ART fx/cardglow, con cua `_img` CardSprite tai (72,101) scale 1) nhip alpha. */
    function cardGlow(sp, col) {
        var img = sp._img || sp;
        var k = TJ.has('tj_fx_cardglow') ? 'tj_fx_cardglow' : 'tj_tb_glow';
        if (!TJ.has(k)) return null;
        var g = TJ.fx.additive(TJ.sprite(k));
        if (k === 'tj_fx_cardglow') g.setPosition(72, 101);
        else {
            g.setPosition(72, 101);
            g.setScale(148 / 159, 206 / 216);
        }
        if (col) g.setColor(col);
        img.addChild(g, 30);
        g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.4, 130), cc.fadeTo(0.4, 255))));
        return g;
    }

    M._tjWildGlows = function () {
        var on = !!(this.st && this.st.wildOn) && !this._ended;
        for (var i = 0; i < this.st.L.size; i++) {
            var sp = this._slotNode[i];
            if (!sp) continue;
            var want = on && this.st.canPlay(i);
            if (want && !sp._tjWG) sp._tjWG = cardGlow(sp, null);
            else if (!want && sp._tjWG) {
                if (!TJ.gone(sp._tjWG)) sp._tjWG.removeFromParent(true);
                sp._tjWG = null;
            }
        }
    };

    /* ================================================================================================================
     * CHAM
     * ============================================================================================================== */

    /** Nhu ban goc (o vat pham -> RESTART -> noc -> ban duyet NGUOC) voi o cham theo bo cuc theme + tieng + nhun. */
    M._tapAt = function (p) {
        if (this._ended) return;
        if (this._dealing) { this._dealDone(); return; }
        if (this._busy) return;
        var i;
        for (i = 0; i < this._boosts.length; i++) {
            var b = this._boosts[i];
            if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
                TJ.snd('click');
                if (b.vis) {
                    b.vis.stopAllActions();
                    b.vis.setScale(0.92);
                    b.vis.runAction(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()));
                }
                b.cb();
                return;
            }
        }
        var rq = this._btReplay.getPosition();
        if (Math.abs(p.x - rq.x) <= G.rsW / 2 + 6 && Math.abs(p.y - rq.y) <= G.rsH / 2 + 6) {
            TJ.snd('click');
            var rv = this._tjReplayVis;
            if (rv) {
                rv.stopAllActions();
                rv.setScale(0.92);
                rv.runAction(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()));
            }
            this._tapReplay();
            return;
        }
        if (Math.abs(p.x - this._stockPos.x) <= this._pcw / 2 + 6 &&
            Math.abs(p.y - this._stockPos.y) <= this._pch / 2 + 6) {
            this._doDraw();
            return;
        }
        for (i = this.st.L.size - 1; i >= 0; i--) {
            var sp = this._slotNode[i];
            if (!sp) continue;
            var q = this._slotPos[i];
            if (Math.abs(p.x - q.x) > this._cw / 2) continue;
            if (Math.abs(p.y - q.y) > this._ch / 2) continue;
            this._doPlay(i);
            return;
        }
    };

    /* ================================================================================================================
     * CHIA + NUOC DI (logic y ban goc; them tieng, co la noc / bai, khoanh khac don dinh)
     * ============================================================================================================== */

    M._dealIntro = function () {
        var self = this, L = this.st.L, i;
        var from = this._stockPos || cc.p(this.W / 2, this._pileCY);
        var tiers = [];
        for (i = 0; i < L.size; i++) {
            var sp = this._slotNode[i];
            if (!sp) continue;
            var row = L.ROW[i] | 0;
            if (!tiers[row]) tiers[row] = [];
            tiers[row].push({ sp: sp, i: i });
            // xuat phat TRUNG KHIT la tren cung chong noc (cung tam, cung co - noc to hon thap)
            sp.setPosition(from.x, from.y);
            sp.setScale(this._ps);
            sp.setRotation(0);
            sp.setVisible(false);
        }
        this._busy = true;
        this._dealing = true;
        var tok = (this._dealTok = (this._dealTok || 0) + 1);
        var last = 0, nCard = 0;
        TJ.snd('shuffle');
        for (i = 0; i < tiers.length; i++) {
            if (!tiers[i]) continue;
            (function (row, delay) {
                for (var j = 0; j < row.length; j++) {
                    (function (c, d2, k) {
                        self.scheduleOnce(function () {
                            if (self._dealTok !== tok) return;
                            var f = self._stockPos;
                            if (f) c.sp.setPosition(f.x, f.y);
                            c.sp.setScale(self._ps);
                            c.sp.setVisible(true);
                            c.sp.stopActionByTag(CardSprite.TAG_MOVE);
                            var a = cc.spawn(
                                cc.moveTo(0.26, self._slotPos[c.i]).easing(cc.easeQuadraticActionOut()),
                                cc.scaleTo(0.26, self._s));
                            a.setTag(CardSprite.TAG_MOVE);
                            c.sp.runAction(a);
                            TJ.snd('deal', k % 3);
                        }, d2);
                    })(row[j], delay + j * 0.06, nCard++);
                }
            })(tiers[i], i * TP_DEAL_STEP);
            last = i * TP_DEAL_STEP + tiers[i].length * 0.06;
        }
        this.scheduleOnce(function () {
            if (self._dealTok !== tok) return;
            self._dealDone();
        }, last + 0.3);
    };

    M._doPlay = function (i) {
        var sp = this._slotNode[i];
        if (!sp) return;
        var pg0 = this.st.peakGot | 0;
        var r = this.st.play(i);
        if (!r) {
            sp.stopAllActions();
            sp.setPosition(this._slotPos[i]);
            sp.runAction(cc.sequence(
                cc.moveBy(0.05, cc.p(6, 0)), cc.moveBy(0.05, cc.p(-12, 0)),
                cc.moveBy(0.05, cc.p(10, 0)), cc.moveBy(0.05, cc.p(-4, 0))));
            return;
        }
        this._busy = true;
        this._slotNode[i] = null;
        this._tjHintOff();
        if (sp._tjWG && !TJ.gone(sp._tjWG)) { sp._tjWG.removeFromParent(true); sp._tjWG = null; }
        var self = this;
        sp.setLocalZOrder(CardSprite.Z_DRAG);
        TJ.snd('toss', i % 3);
        sp.runAction(cc.scaleTo(TP_MOVE_DUR, this._ps));
        sp.moveTo(this._wastePos.x, this._wastePos.y, TP_MOVE_DUR, function () {
            sp.removeFromParent(true);
            self._afterMove(r);
        });
        this._float('+' + r.gain, this._slotPos[i].x, this._slotPos[i].y, D().C_STREAK);
        var nb = (this.st.peakGot | 0) & ~pg0;
        if (r.peaks > 0) {
            var first = true;
            for (var p = 0; p < 31; p++) {
                if (!((nb >>> p) & 1)) continue;
                this._tjPeakMoment(p, first ? r.peaks : 0);
                first = false;
            }
            if (first) this._tjPeakMoment(-1, r.peaks);
        }
        if (r.streak >= 3) this._popStreak(r.streak);
    };

    M._doDraw = function () {
        if (this.st.stockLeft() <= 0) return;
        var r = this.st.draw();
        if (!r) return;
        this._tjHintOff();
        this._busy = true;
        var self = this;
        var fly = new CardSprite(r.card, true);
        fly.setScale(this._ps);
        fly.setPosition(this._stockPos);
        this.addChild(fly, CardSprite.Z_DRAG);
        TJ.snd('flip', 0);
        fly.moveTo(this._wastePos.x, this._wastePos.y, TP_MOVE_DUR, function () {
            fly.removeFromParent(true);
            self._afterMove(null);
        });
        this._float('' + D().SC_DRAW, this._stockPos.x, this._stockPos.y + this._pch / 2, D().C_BAD);
    };

    M._afterMove = function (r) {
        this._busy = false;
        if (r && r.opened && r.opened.length) {
            TJ.snd('flip', 1);
            for (var k = 0; k < r.opened.length; k++) {
                var sp = this._slotNode[r.opened[k]];
                if (sp) sp.flip(true);
            }
        }
        this._refreshFaces();
        this._refreshHud();
        if (this.st.isWon()) { this._win(); return; }
        if (this.st.isLost()) { this._lose(); return; }
    };

    M._doUndo = function () {
        this._tjHintOff();
        var u = this.st.undo();
        TJ.snd('pick', 0);
        if (u && u.kind === 'play') {
            var self = this, slot = u.slot;
            var z = this.st.L.ROW[slot] + 1;
            var sp = new CardSprite(this.st.slotCard[slot], true);
            sp.setScale(this._ps);
            sp.setCascadeOpacityEnabled(true);
            this._slotNode[slot] = sp;
            sp.setPosition(this._wastePos);
            this._tabRoot.addChild(sp, 999);
            this._busy = true;
            sp.runAction(cc.sequence(
                cc.spawn(cc.moveTo(TP_MOVE_DUR + 0.08, this._slotPos[slot]).easing(cc.easeQuadraticActionOut()),
                         cc.scaleTo(TP_MOVE_DUR + 0.08, this._s)),
                cc.callFunc(function () {
                    sp.setLocalZOrder(z);
                    self._busy = false;
                    if (self.st.isLocked(slot)) self._addLockBadge(sp);
                    self._refreshFaces();
                    self._syncWildTip();
                })));
        }
        this._refreshFaces();
        this._refreshHud();
    };

    M._doWild = function () {
        this._tjHintOff();
        this.st.useWild();
        TJ.snd('pick', 1);
        this._refreshHud();
        var w = this._tjWild;
        if (w) {
            w.stopAllActions();
            w.setScale(0.3);
            w.runAction(cc.scaleTo(0.3, 1).easing(cc.easeBackOut()));
        }
        TJ.fx.stars(this, this._wastePos.x, this._wastePos.y, 120, 8, 70, 0.05, 0.45, COL.lilac);
        TJ.fx.shock(this, this._wastePos.x, this._wastePos.y, 119, 0.6, 0, COL.lilac);
    };

    M._shuffleAnim = function (cb) {
        this._tjHintOff();
        var self = this, n = 4, done = 0;
        var sx = this._stockPos.x, sy = this._stockPos.y;
        this._busy = true;
        TJ.snd('shuffle', 1);
        for (var k = 0; k < n; k++) {
            (function (k) {
                var sp = new CardSprite(0, false);
                sp.setScale(self._ps);
                sp.setPosition(sx, sy);
                self.addChild(sp, 800 + k);
                var dir = (k % 2) ? 1 : -1;
                var dx = dir * self._pcw * (0.85 + 0.3 * k);
                var dy = 8 + k * 7;
                sp.runAction(cc.sequence(
                    cc.delayTime(k * 0.05),
                    cc.spawn(cc.moveTo(0.20, cc.p(sx + dx, sy + dy)).easing(cc.easeQuadraticActionOut()),
                             cc.rotateTo(0.20, dir * 15)),
                    cc.spawn(cc.moveTo(0.24, cc.p(sx, sy)).easing(cc.easeQuadraticActionIn()),
                             cc.rotateTo(0.24, 0)),
                    cc.callFunc(function () {
                        sp.removeFromParent(true);
                        if (++done === n) { self._busy = false; cb(); }
                    })));
            })(k);
        }
    };

    /* ================================================================================================================
     * GOI Y (09/11, anh: "Hint sua lai de nhin hon nhu solitaire") - chep ky thuat Solitaire 87faa9a5: QUANG VANG Codex
     * (tj_tb_halo) om khit THAN la (net loi vang + quang mem ra ngoai, ban cong sang chong len), tho 255 <-> 150; VONG SONG
     * cung hinh no tu mep la ra 14 don vi roi tat moi nhip 0,86 s; SAO lap lanh (tj_tb_spark) o goc tren la moi hai nhip.
     * La tren thap: ca cum la CON cua la (lá ben phai / tang duoi ve de len thi che dung nhu bai that; la bay di / bi go
     * la cum di theo). Khong co nuoc danh -> cum o la tren cung CHONG RUT + chu noi 'NO MOVE - DRAW' nhu cu.
     * Song HINT_T (3 nhip = 2,58 s, ban goc 2 s, Solitaire 2,4 s) roi mo dan tu go (cc.removeSelf) - khong hen gio, khong
     * giu node: `_tjHintBox` chi de tat SOM khi co nuoc moi (danh / rut / undo / WILD / tron), kiem TJ.gone truoc.
     * Moi action tao luc runAction, RepeatForever ngoai cung, khong ham chay moi khung.
     * ============================================================================================================== */

    var HALO = { hole: [134, 190], off: [1, 1], ping: 14 };  // tb_halo 226x278: lo (mep trong net vang) 134x190, tam lo
                                                             // lech (1, 1) px; vong song no them 14 don vi la
    var SPARK = 34;                                          // sao (tb_spark 61x65) rong 34 don vi la khi no to nhat
    var BEAT = 0.86, HINT_T = BEAT * 3;
    var TAG_WIG = 7149;                                      // cu lac la (nhu Solitaire _hintOn): -2,2 / +2,2 do moi nhip
    // than la Jazz trong khung CardSprite 72 x 101 (do alpha deck/out: x 4..140, y 2..196 / 144x202 px, nua co)
    var BODY = { x: 2, y: 3, w: 68, h: 97 };

    /** Quang om than la bw x bh tam (x, y) (don vi la). `ping` = vong song (blend thuong, khong ban cong sang). */
    function hintHalo(x, y, bw, bh, ping) {
        var g = TJ.sprite('tj_tb_halo');
        if (!ping) {
            var a = TJ.IMG.tj_tb_halo, hot = TJ.fx.additive(TJ.sprite('tj_tb_halo'));
            hot.setPosition(a.w / 2, a.h / 2);
            g.addChild(hot, 1);
            g.setCascadeOpacityEnabled(true);
        }
        var sx = bw / HALO.hole[0], sy = bh / HALO.hole[1];
        g._tjS = [sx, sy];
        g._tjGrow = [(bw + HALO.ping * 2) / HALO.hole[0], (bh + HALO.ping * 2) / HALO.hole[1]];
        g.setScaleX(sx);
        g.setScaleY(sy);
        g.setPosition(x - HALO.off[0] * sx, y + HALO.off[1] * sy);
        return g;
    }

    /** Nhip: `g` tho 255 <-> 150, `p` no tu mep la ra HALO.ping roi tat, lap moi BEAT giay. */
    function hintBeat(g, p) {
        g.setOpacity(255);
        p.setOpacity(0);
        // RepeatForever NGOAI CUNG (memory cc-repeatforever-ngoai-cung); mang s / w tao MOT lan o day
        g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(BEAT / 2, 150).easing(cc.easeSineInOut()),
                                                 cc.fadeTo(BEAT / 2, 255).easing(cc.easeSineInOut()))));
        var s = p._tjS, w = p._tjGrow;
        p.runAction(cc.repeatForever(cc.sequence(
            cc.callFunc(function () { p.setScaleX(s[0]); p.setScaleY(s[1]); p.setOpacity(235); }),
            cc.spawn(cc.scaleTo(BEAT * 0.7, w[0], w[1]).easing(cc.easeSineOut()), cc.fadeTo(BEAT * 0.7, 0)),
            cc.delayTime(BEAT * 0.3))));
    }

    /** Sao lap lanh: bung 0,16 s + thu 0,34 s, xoay 90 do, nghi toi het hai nhip. */
    function hintSpark(parent, x, y) {
        if (!TJ.has('tj_tb_spark')) return;
        var st = TJ.sprite('tj_tb_spark'), k = SPARK / TJ.IMG.tj_tb_spark.w;
        st.setPosition(x, y);
        st.setScale(0.01);
        parent.addChild(st, 3);
        st.runAction(cc.repeatForever(cc.sequence(
            cc.spawn(cc.sequence(cc.scaleTo(0.16, k).easing(cc.easeSineOut()), cc.scaleTo(0.34, 0.01).easing(cc.easeSineIn())),
                     cc.rotateBy(0.5, 90)),
            cc.delayTime(BEAT * 2 - 0.5))));
    }

    /**
     * Dung cum goi y len la `sp` (CardSprite, don vi la 72 x 101): quang + vong song + sao o goc `sparkX` (don vi la);
     * `wiggle` = la lac nhe theo nhip (la tren thap - nhu Solitaire; chong rut thi khong). Cum tu mo + tu go sau HINT_T,
     * cu lac dung + la ve 0 do cung luc. Tra cum (cc.Node).
     */
    M._tjHintFx = function (sp, sparkX, wiggle) {
        this._tjHintOff();
        var self = this, box = new cc.Node();
        box.setCascadeOpacityEnabled(true);
        sp.addChild(box, 20);
        var cx = BODY.x + BODY.w / 2, cy = BODY.y + BODY.h / 2;
        var p = hintHalo(cx, cy, BODY.w, BODY.h, true), g = hintHalo(cx, cy, BODY.w, BODY.h, false);
        box.addChild(p, 1);
        box.addChild(g, 2);
        hintBeat(g, p);
        hintSpark(box, sparkX, BODY.y + BODY.h - 1);
        if (wiggle) {
            sp.stopActionByTag(TAG_WIG);
            sp.setRotation(0);
            var wg = cc.repeatForever(cc.sequence(cc.rotateTo(0.09, -2.2), cc.rotateTo(0.18, 2.2), cc.rotateTo(0.09, 0),
                                                  cc.delayTime(BEAT - 0.36)));
            wg.setTag(TAG_WIG);
            sp.runAction(wg);
        }
        box.runAction(cc.sequence(cc.delayTime(HINT_T), cc.callFunc(function () {
            if (self._tjHintBox === box) self._tjHintBox = null;
            hintStill(box);
        }), cc.fadeOut(0.25), cc.removeSelf()));
        this._tjHintBox = box;
        return box;
    };

    /** Dung cu lac cua la mang cum `box` (cha cua cum), tra la ve 0 do. */
    function hintStill(box) {
        var sp = box.getParent();
        if (!sp) return;
        sp.stopActionByTag(TAG_WIG);
        sp.setRotation(0);
    }

    /** Tat goi y dang hien (co nuoc moi). Cum da tu go -> bo qua. */
    M._tjHintOff = function () {
        var box = this._tjHintBox;
        this._tjHintBox = null;
        if (box && !TJ.gone(box)) {
            hintStill(box);
            box.stopAllActions();
            box.removeFromParent(true);
        }
    };

    /** Goc tren-phai la `i` co bi la khac VE DE LEN (cung hang ben phai / tang duoi) khong -> sao sang goc tren-trai. */
    M._tjCornerHidden = function (i) {
        var L = this.st.L, q = this._slotPos[i];
        if (!q) return false;
        var x = q.x + this._cw / 2 - 2, y = q.y + this._ch / 2 - 2;
        for (var j = 0; j < L.size; j++) {
            if (j === i || !this._slotNode[j]) continue;
            if (!(L.ROW[j] > L.ROW[i] || (L.ROW[j] === L.ROW[i] && j > i))) continue;
            var r = this._slotPos[j];
            if (Math.abs(x - r.x) < this._cw / 2 && Math.abs(y - r.y) < this._ch / 2) return true;
        }
        return false;
    };

    M._doHint = function () {
        var i = this.st.hint();
        if (i < 0) {
            this._float('NO MOVE - DRAW', this._stockPos.x, this._stockPos.y + this._pch, D().C_DIM);
            if (TJ.has('tj_tb_halo') && this._stockTop && !TJ.gone(this._stockTop) && this._stockTop.isVisible()) {
                this._tjHintFx(this._stockTop, BODY.x + BODY.w - 1, false);
            }
            return;
        }
        var sp = this._slotNode[i];
        if (!sp) return;
        if (!TJ.has('tj_tb_halo')) { this._tj_doHint(); return; }
        this._tjHintFx(sp, this._tjCornerHidden(i) ? BODY.x + 1 : BODY.x + BODY.w - 1, true);
    };

    /* ================================================================================================================
     * CHU NOI (vien den bo tron vien vang + chu serif) - cung nhip ban goc: bay 34 diem / 0,5 s, dung, tan luc 1,2 s
     * ============================================================================================================== */

    M._float = function (s, x, y, col, size) {
        if (!s) return;
        var t = TJ.text(s, (size || 22) * 0.95, { color: tone(col), shDY: 1.5 });
        var tw = t.getContentSize().width, th = t.getContentSize().height;
        var pw = Math.round(tw + 30), ph = Math.round(Math.max(th, 20) + 12);
        var host = new cc.Node();
        host.setPosition(x, y);
        this.addChild(host, 900);
        var a = TJ.IMG.tj_tb_tip;
        host.addChild(TJ.slice9('tj_tb_tip', pw, ph * a.h / (a.h - 8)), 0);
        t.setPosition(0, 0.5);
        host.addChild(t, 1);
        host.setScale(0.7);
        host.runAction(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));
        host.runAction(cc.sequence(
            cc.moveBy(0.5, cc.p(0, 34)).easing(cc.easeQuadraticActionOut()),
            cc.delayTime(0.7),
            cc.scaleTo(0.3, 0.05).easing(cc.easeSineIn()),
            cc.removeSelf()));
        return host;
    };

    /* ================================================================================================================
     * KHOANH KHAC DON 1 NGON (tb_peak): den thap bung, den pha quet len troi, hoa giay + sao, chu PEAK +500, skyline sang
     * ============================================================================================================== */

    M._tjPeakMoment = function (p, nPeaks) {
        var self = this, W = this.W, H = this.H;
        var lp = (p >= 0 && this._tjLamps) ? this._tjLamps[p] : null;
        var pos = lp ? lp.node.getPosition() : cc.p(W / 2, this._tabTop + G.lampDY);
        TJ.snd('meld', p >= 0 ? (p % 2) : 0);
        if (lp) {
            lp.on.setVisible(true);
            lp.off.setVisible(false);
            lp.on.stopAllActions();
            lp.on.setScale(lp.k * 0.3);
            lp.on.runAction(cc.sequence(cc.scaleTo(0.18, lp.k * 1.5).easing(cc.easeSineOut()),
                                        cc.scaleTo(0.2, lp.k).easing(cc.easeBackOut())));
            if (!lp.glow || TJ.gone(lp.glow)) lp.glow = TJ.fx.glow(lp.node, 0, -2, 0, 0.42, 200, COL.win, true);
        }
        var fxl = new cc.Node();
        this.addChild(fxl, Z_FX);
        fxl.runAction(cc.sequence(cc.delayTime(2.6), cc.removeSelf()));
        // den pha quet len troi tu den thap (neo day, xoay quanh day)
        if (TJ.has('tj_fx_beam')) {
            var bm = TJ.fx.additive(TJ.img('tj_fx_beam')), bs = bm.getScale() * 0.62;
            bm.setAnchorPoint(0.5, 0.02);
            bm.setPosition(pos.x, pos.y - 4);
            bm.setScale(bs * 0.6, 0.01);
            bm.setRotation(-22);
            fxl.addChild(bm, 1);
            bm.runAction(cc.sequence(cc.scaleTo(0.25, bs, bs).easing(cc.easeSineOut()),
                                     cc.rotateTo(0.9, 18).easing(cc.easeSineInOut()),
                                     cc.spawn(cc.rotateTo(0.5, 0), cc.fadeOut(0.5)), cc.removeSelf()));
        }
        TJ.fx.shock(fxl, pos.x, pos.y, 3, 0.45, 0, COL.win);
        TJ.fx.stars(fxl, pos.x, pos.y, 4, 9, 70, 0.02, 0.45, COL.win);
        TJ.fx.confBurst(fxl, pos.x, pos.y, 3, 14, 90, 0.05);
        this._tjSkyFlash(0.55);
        // chu PEAK +500 (ART word/peak) noi len tren skyline roi tan; 2 ngon mot luc -> chu serif du phong
        if (nPeaks > 0) {
            var y = H - (this.ST || 0) - 146, word = new cc.Node();     // 08/12 iOS: tren skyline (ni da ha ST)
            word.setPosition(W / 2 + 5, y);
            fxl.addChild(word, 5);
            if (nPeaks === 1 && TJ.has('tj_word_peak')) word.addChild(TJ.img('tj_word_peak'), 1);
            else {
                word.addChild(TJ.text('PEAK +' + (nPeaks * D().SC_PEAK), 34,
                                      { color: COL.win, outline: cc.color(70, 40, 8), outlineW: 1.5, shDY: 3 }), 1);
            }
            if (TJ.has('tj_fx_glitter')) {
                for (var q = 0; q < 2; q++) {
                    var gt = TJ.fx.additive(TJ.img('tj_fx_glitter'));
                    gt.setPosition((q ? 1 : -1) * 120, 0);
                    gt.setScale(gt.getScale() * 0.6);
                    word.addChild(gt, 0);
                }
            }
            word.setScale(0.4);
            word.runAction(cc.sequence(
                cc.scaleTo(0.22, 1.08).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
                cc.moveBy(1.1, cc.p(0, 18)).easing(cc.easeSineOut()),
                cc.scaleTo(0.25, 0.05).easing(cc.easeSineIn()), cc.removeSelf()));
            TJ.fx.stars(fxl, W / 2, y, 6, 7, 110, 0.12, 0.4, COL.win);
        }
        self._tjPeakT = Date.now();
    };

    /** Skyline (ART felt/skyline) chong cong mau: thanh pho "bung den" `peak` (0..1) roi tat. */
    M._tjSkyFlash = function (peak, hold) {
        if (!TJ.has('tj_felt_sky')) return;
        var sk = TJ.fx.additive(TJ.img('tj_felt_sky'));
        sk.setPosition(G.skyX, this.H - (this.ST || 0) - G.skyY);     // 08/12 iOS: ni (skyline nuong san) da ha ST
        sk.setOpacity(0);
        this.addChild(sk, -1);
        sk.runAction(cc.sequence(cc.fadeTo(0.25, Math.round(255 * peak)), cc.delayTime(hold || 0.5), cc.fadeOut(0.6),
                                 cc.removeSelf()));
        return sk;
    };

    /* ================================================================================================================
     * HOP HOI: RESTART LEVEL? (tb_restart) | LEAVE GAME? (tb_leave - CardTable.confirmBox)
     * ============================================================================================================== */

    var RS = { w: 355.4, h: 221.4, cyTop: 471.7, titleY: 113.6, titleW: 285, titleH: 39.3, titleSize: 27.5,
               artY: 52.5, artW: 66, l1: 7.1, l2: -17.7, subSize: 22, btnY: -67.1, btnX: 76.4, btnW: 142.6, btnH: 47.6,
               btnSize: 25 };

    M._tapReplay = function () {
        if (this._ended || this._busy) return;
        if (!this.st.moved) { this._scene.startLevel(this._n); return; }
        var self = this;
        var p = TJ.askBox(this, {
            title: 'RESTART LEVEL?', kind: 'gold', art: 'tj_pop_restart', artW: RS.artW * 150 / 141,
            yes: 'RESTART', no: 'STAY', yesKind: 'onyx', noKind: 'violet',
            w: RS.w + FR_P, h: RS.h + FR_P, cy: this._tjCy(RS.cyTop), titleW: RS.titleW + 5,
            g: { artY: RS.artY, btnY: RS.btnY, btnX: RS.btnX, btnW: RS.btnW + BTN_PW, btnH: RS.btnH + BTN_PH,
                 btnSize: RS.btnSize },
            onYes: function () {
                // 19/09: RESTART -> interstitial qua `_leave` (giu san 45 giay chung)
                self._leave(function () { self._scene.startLevel(self._n); });
            },
            onNo: function () {}
        });
        this._tjTitleFix(p, RS);
        var b = p.box;
        var l1 = TJ.putText(b, 'THIS DEAL AND ITS', RS.subSize, 0, RS.l1, { shDY: 1.5, maxW: RS.w - 40 });
        var l2 = TJ.putText(b, 'SCORE ARE LOST', RS.subSize, 0, RS.l2, { shDY: 1.5, maxW: RS.w - 40 });
        TJ.reveal([l1, l2], 0.14, 0.05);
        return p;
    };

    /** Dat lai cartouche theo so do rieng tung hop (titleY = tam tieu de tu tam khung; titleH / titleSize). */
    M._tjTitleFix = function (p, S) {
        if (!p.title) return;
        var ty = S.titleY;
        p.title.stopAllActions();
        p.title.setScale(0.6);
        p.title.setPosition(0, ty + 26);
        p.title.runAction(cc.sequence(cc.delayTime(0.08), cc.spawn(cc.moveTo(0.28, 0, ty).easing(cc.easeBackOut()),
                                                                   cc.scaleTo(0.28, 1).easing(cc.easeBackOut()))));
        if (p.fanTop) {
            var ft = p.fanTop, fa = TJ.IMG.tj_ui_fan_top, fh = fa ? fa.h * ft.getScaleY() : 0;
            ft.setPosition(0, ty + (S.titleH || 40) / 2 + fh / 2 - 6);
        }
    };

    /*
     * 09/11 (anh: "Popup Leave game trong ban choi: xau, cac UI de vao nhau"): ban truoc ve cua thang may rong 327 diem
     * (cao 247) trong than cao 320 -> cua tran ca khung, de len cartouche, cau phu va hai nut. Nay so do cung khuon hop
     * sanh tb_leave / LEAVE GAME? cua Solitaire, chia khoang ro rang tu tren xuong (diem, goc = tam than, khung nhin thay
     * 388 x 296 -> mep +-148): cartouche (mac dinh popup, day ~121) | khe 10 | cua 172 x 130 tam +46 (110,9 .. -18,9; nhun
     * 1,04 van con khe) | khe 12 | cau phu tam -43 | khe 21 | 2 nut 157 x 50 tam -99 (-76 .. -122) | le duoi 26.
     */
    var LV = { w: 388, h: 296, cyTop: 470, titleW: 267, artY: 46, artW: 172, subY: -43, subSize: 21, btnY: -99,
               btnX: 86, btnW: 157, btnH: 50, btnSize: 30 };

    /** LEAVE GAME? (giong hop sanh tb_leave: cua thang may vang; YES ruby trai / NO tim phai; back = NO). */
    M.confirmBox = function (title, sub, onYes, onNo, subCol) {
        var p = TJ.askBox(this, {
            title: title, kind: 'gold', sub: sub, art: 'tj_pop_door', artW: LV.artW, artRays: false,
            yes: 'YES', no: 'NO', yesKind: 'ruby', noKind: 'violet',
            w: LV.w + FR_P, h: LV.h + FR_P, cy: this._tjCy(LV.cyTop), titleW: LV.titleW,
            g: { artY: LV.artY, subY: LV.subY, subSize: LV.subSize, btnY: LV.btnY, btnX: LV.btnX,
                 btnW: LV.btnW, btnH: LV.btnH, btnSize: LV.btnSize },
            onYes: onYes, onNo: onNo
        });
        // anh sang SAU cua nhu hop sanh: sao vang nhay quanh khung cua + quang nhip o khe cua
        var b = p.box;
        TJ.fx.twinkle(b, 0, LV.artY, LV.artW * 1.1, LV.artW * 0.6, 1, 0.16, 0, 0.3, 0.5, COL.win);
        var g = TJ.fx.glow(b, 0, LV.artY - 6, 1, 0.46, 110, COL.win, true);
        if (g) g.setScale(g.getScale() * 0.6, g.getScale() * 1.25);
        if (p.sub && subCol) p.sub.setColor(subCol);
        return p.node;
    };

    /* ================================================================================================================
     * HET LUOT (tb_offer): OUT OF <ITEM> - BUY 1 n (tim) / WATCH AD +2 (luc bao + icon video) / LATER (onyx); nut X
     * goc = LATER; back = LATER. Logic y ban goc (_offerItem: tru dung MOT luot qua _buyItem).
     * ============================================================================================================== */

    var OF = { w: 376, h: 390.5, cyTop: 441, titleY: 184.4, titleW: 256, titleH: 51.2, titleSize: 29.5,
               xX: 168.4, xY: 190.8, xD: 34.7, subY: 136.4, subSize: 21.4, artY: 50.3, artW: 95.7,
               bw: 288.5, bh: 47.7, buyY: -49, adY: -104.6, laterY: -155.2, laterW: 208.4, laterH: 37.4,
               optSize: 27, buyLX: -38, priceX: 41.4, coinX: 79.7, coinD: 26.7,
               vidX: -96, vidW: 32.5, adLX: -1, plusX: 98.5, laterSize: 24 };

    M._offerItem = function (key, onOk) {
        var self = this, d = D(), S = OF;
        var price = this._priceOf(key);
        var bonus = d.AD_ITEM_BONUS;
        var word = { hint: 'HINT', undo: 'UNDO', wild: 'WILD', shuffle: 'SHUFFLE' }[key] || key;
        var p = TJ.popup(this, S.w + FR_P, S.h + FR_P, { title: 'OUT OF ' + word, kind: 'gold', titleW: S.titleW + 5,
                                                         titleH: S.titleH * 96 / 81, titleSize: S.titleSize,
                                                         cy: this._tjCy(S.cyTop), onClose: function () {} });
        this._tjTitleFix(p, { titleY: S.titleY, titleH: S.titleH });
        if (p.closeBtn) {
            p.closeBtn.setPosition(S.xX, S.xY);
            p.closeBtn.setScale(S.xD / TJ.POP.closeD);
        }
        var b = p.box;
        var close = function () { p.close(); };
        var subT = TJ.putText(b, 'GET MORE TO KEEP GOING', S.subSize, 0, S.subY, { shDY: 1.5, maxW: S.w - 40 });
        var ak = 'tj_pop_' + key, art = null;
        if (TJ.has(ak)) {
            art = TJ.heroArt(b, ak, 0, S.artY, S.artW * TJ.IMG[ak].w / 170, { col: COL.win, raysOp: 90 });
            if (art && key === 'wild') {
                TJ.putText(art, 'WILD', 34, TJ.IMG[ak].w / 2, 38, { color: cc.color(84, 44, 150), shadow: false, z: 3 });
            }
        }

        var bBuy = TJ.button(b, 'violet', '', S.bw + BTN_PW, function () {
            if (!CardProfile.spend(price)) {
                TJ.snd('lose');
                self._float('NEED ' + price + ' COINS', self.W / 2, self.H * 0.45, d.C_BAD);
                return;
            }
            CardProfile.flush();
            self.refreshCoins();
            TJ.snd('coin');
            close();
            self._buyItem(key, 1, onOk);
        }, { h: S.bh + BTN_PH, z: 6 });
        bBuy.setPosition(0, S.buyY);
        var v = bBuy.vis;
        TJ.putText(v, 'BUY 1', S.optSize, S.buyLX, 1, { shDY: 1.5, z: 3 });
        TJ.putText(v, '' + price, S.optSize, S.priceX, 1, { color: COL.num, shDY: 1.5, z: 3 });
        var cn = TJ.coin(S.coinD);
        cn.setPosition(S.coinX, 0);
        v.addChild(cn, 3);

        var bAd = TJ.button(b, 'emerald', '', S.bw + BTN_PW, function () {
            close();
            CardAds.reward('card_' + key, function (ok) {
                if (!ok) {
                    TJ.snd('lose');
                    self._float('NO VIDEO RIGHT NOW', self.W / 2, self.H * 0.45, d.C_DIM);
                    return;
                }
                self._buyItem(key, bonus, onOk);
            });
        }, { h: S.bh + BTN_PH, z: 6 });
        bAd.setPosition(0, S.adY);
        var vi = TJ.imgW('tj_ui_video', S.vidW * 92 / 83);
        vi.setPosition(S.vidX, 0);
        bAd.vis.addChild(vi, 3);
        TJ.putText(bAd.vis, 'WATCH AD', S.optSize * 0.88, S.adLX, 1, { shDY: 1.5, z: 3 });
        TJ.putText(bAd.vis, '+' + bonus, S.optSize * 0.88, S.plusX, 1, { color: COL.num, shDY: 1.5, z: 3 });

        var bNo = TJ.button(b, 'onyx', 'LATER', S.laterW + BTN_PW, close, { h: S.laterH + BTN_PH, size: S.laterSize, z: 6 });
        bNo.setPosition(0, S.laterY);
        p.node._onBack = close;       // 02/10: phim back = LATER (CardTable.backTop)
        TJ.reveal([subT, bBuy, bAd, bNo], 0.14, 0.08);
        return p;
    };

    /* ================================================================================================================
     * HET NUOC (tb_nomoves): cartouche ruby NO MOVES LEFT, lung bai + huy hieu +5, WATCH (luc bao + video) / GIVE UP
     * (ruby). Khong dong bang back (ban goc). Hoi sinh MOT lan (logic y ban goc).
     * ============================================================================================================== */

    var NM = { w: 394, h: 231, cyTop: 575, titleY: 105, titleW: 303.6, titleH: 42.7, titleSize: 28, artY: 36.4, artH: 74.8,
               badgeX: 23.7, badgeY: 12.8, badgeW: 33.8, subY: -19.7, subSize: 22, btnY: -68.3, btnX: 90.1, btnW: 168,
               btnH: 48, btnSize: 24 };

    M._lose = function () {
        if (this._ended) return;
        if (this._revived) { this._giveUp(); return; }
        var self = this, d = D(), S = NM;
        TJ.snd('lose');
        var p = TJ.popup(this, S.w + FR_P, S.h + FR_P, { title: 'NO MOVES LEFT', kind: 'ruby', titleW: S.titleW + 5,
                                                         titleH: S.titleH * 97 / 81, titleSize: S.titleSize,
                                                         cy: this._tjCy(S.cyTop) });
        this._tjTitleFix(p, { titleY: S.titleY, titleH: S.titleH });
        var b = p.box;
        // lung bai THAT (lung dang dung) + huy hieu vang +5
        var art = new cc.Node();
        art.setPosition(0, S.artY);
        b.addChild(art, 3);
        TJ.fx.glow(art, 0, 0, 0, 1.0, 120, COL.win, true);
        var cs = new CardSprite(-1, false);
        cs.setAnchorPoint(0.5, 0.5);
        cs.setScale(S.artH / CardSprite.H);
        art.addChild(cs, 1);
        var bd = new cc.Node();
        bd.setPosition(S.badgeX, S.badgeY - S.artY + S.artY - 36.4 + 0);
        bd.setPosition(S.badgeX, S.badgeY - S.artY);
        art.addChild(bd, 2);
        bd.addChild(TJ.imgW('tj_ui_badge', S.badgeW * 85 / 78), 0);
        TJ.putText(bd, '+' + d.EXTRA_CARDS, 16, 0, 1, { color: COL.ink, shadow: false, z: 1 });
        art.setScale(0.4);
        art.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.3, 1).easing(cc.easeBackOut()), cc.callFunc(function () {
            art.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, 1.04).easing(cc.easeSineInOut()),
                                                       cc.scaleTo(1.1, 1).easing(cc.easeSineInOut()))));
        })));
        var subT = TJ.putText(b, 'WATCH AN AD FOR +' + d.EXTRA_CARDS + ' CARDS', S.subSize, 0, S.subY,
                              { shDY: 1.5, maxW: S.w - 50 });
        var bw = TJ.button(b, 'emerald', 'WATCH', S.btnW + BTN_PW, function () {
            p.close();
            CardAds.reward('tripeaks_revive', function (ok) {
                if (!ok) {
                    self._float('NO VIDEO RIGHT NOW', self.W / 2, self.H * 0.45, d.C_DIM);
                    self._lose();
                    return;
                }
                // hoi sinh MOT LAN moi man (ban goc)
                self._revived = true;
                if (self._addStock(d.EXTRA_CARDS) <= 0) self._giveUp();
                else TJ.snd('shuffle');
            });
        }, { h: S.btnH + BTN_PH, size: S.btnSize, z: 6, icon: 'tj_ui_video', iconW: 30, iconX: 22 });
        bw.setPosition(-S.btnX, S.btnY);
        var bg = TJ.button(b, 'ruby', 'GIVE UP', S.btnW + BTN_PW, function () { p.close(); self._giveUp(); },
                           { h: S.btnH + BTN_PH, size: S.btnSize, z: 6 });
        bg.setPosition(S.btnX, S.btnY);
        TJ.reveal([subT, bw, bg], 0.16, 0.08);
        this._tjEnd = p;
    };

    /* ================================================================================================================
     * THANG: khoanh khac WOW (tb_win_moment) roi bang LEVEL CLEAR (tb_clear)
     * ============================================================================================================== */

    M._win = function () {
        if (this._ended) return;
        this._ended = true;
        var w0 = CardProfile.coins();
        var left = this.st.stockLeft();
        var sc0 = this.st.score;
        var bonus = this.st.finish();
        var stars = TriPeaksState.stars(this.st.score, this._lv);
        var coin = this._award(stars);
        this._refreshHud();
        // vi giu so CU toi luc xu bay ve; diem dem len trong khoanh khac
        if (this._coinTag) this._coinTag.set(w0);
        this._tjW0 = w0;
        this._lbScore.setString('' + sc0);
        cc.log('TP: THANG man ' + this._n + ' diem=' + this.st.score + ' (thuong ' + bonus + ') sao=' + stars +
               ' coin=' + coin);
        var self = this;
        this._tjWinMoment(stars, left, sc0, function () { self._summary(true, stars, coin); });
    };

    var MOM = { dur: 3.6, skipAfter: 1.2, starY: 260, starX: [150, 249.5, 349], starW: [62, 80, 62], wordY: 342,
                ornY: 380, beamY: 211, beamX: [130, 250, 370], fwork: [[95, 150, 0], [405, 140, 1], [70, 230, 1],
                [425, 245, 0], [250, 120, 0]] };

    /**
     * Khoanh khac don 3 ngon (~3,6 s, cham man sau 1,2 s thi bo qua): man toi nhe, skyline bung den, 3 den pha cheo quet
     * sau skyline, phao hoa vang / tim 2 goc tren, 3 sao bat (sao kiem duoc = vang, con lai = rong), chu LEVEL CLEAR!
     * dap xuong + chum tia + loe sang + vach hoa tiet, la con trong noc bay vong thanh xu ve diem (diem dem len = thuong
     * la thua), hoa giay roi + bot champagne noi; fanfare.
     */
    M._tjWinMoment = function (stars, left, sc0, cb) {
        var self = this, W = this.W, H = this.H, i;
        var T = H - (this.ST || 0);     // 08/12 iOS: moc tinh tu DINH (den pha / sao / chu / phao hoa) theo ni + khung da ha ST
        TJ.duck(6500);
        var layer = new cc.Node();
        this.addChild(layer, Z_FX);
        var top = new cc.Node();
        this.addChild(top, CardSprite.Z_DRAG + 200);
        var veil = new cc.LayerColor(cc.color(8, 4, 12, 0), W, H);
        this.addChild(veil, 5);
        veil.runAction(cc.fadeTo(0.35, 110));
        var sky = this._tjSkyFlash(0.85, MOM.dur - 0.6);

        // 1. den pha cheo sau skyline (tim-trang giua, vang 2 ben) quet qua lai
        for (i = 0; i < 3; i++) {
            var key = (i === 1 && TJ.has('tj_fx_beam_v')) ? 'tj_fx_beam_v' : 'tj_fx_beam';
            if (!TJ.has(key)) continue;
            (function (k, i) {
                var bm = TJ.fx.additive(TJ.img(k)), bs = bm.getScale() * 0.85;
                bm.setAnchorPoint(0.5, 0.02);
                bm.setPosition(MOM.beamX[i], T - MOM.beamY);
                var a0 = (i - 1) * 24 + (i === 1 ? -14 : 0);
                bm.setRotation(a0);
                bm.setScale(bs * 0.6, 0.01);
                layer.addChild(bm, 1);
                bm.runAction(cc.sequence(cc.delayTime(0.1 + i * 0.08), cc.scaleTo(0.3, bs, bs).easing(cc.easeSineOut()),
                    cc.callFunc(function () {
                        bm.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(1.1, a0 + 26).easing(cc.easeSineInOut()),
                                                                  cc.rotateTo(1.1, a0 - 10).easing(cc.easeSineInOut()))));
                    })));
            })(key, i);
        }
        // 2. phao hoa vang / tim (no lan luot, lap lai)
        for (i = 0; i < MOM.fwork.length * 2; i++) {
            var f = MOM.fwork[i % MOM.fwork.length];
            TJ.fx.firework(layer, f[0] + (Math.random() - 0.5) * 30, T - f[1] - (Math.random() - 0.5) * 30, 2,
                           0.55 + Math.random() * 0.25, 0.15 + i * 0.32, f[2] === 1);
        }
        // 3. ba sao bat (vang = da kiem; rong = chua)
        var sy = T - MOM.starY;
        for (i = 0; i < 3; i++) {
            (function (k) {
                var on = k < stars, sk = on ? 'tj_pop_star' : 'tj_pop_star0';
                if (!TJ.has(sk)) return;
                var sp = TJ.imgW(sk, MOM.starW[k] * 150 / 142), s0 = sp.getScale();
                sp.setPosition(MOM.starX[k], sy + (k === 1 ? 14 : 0));
                sp.setVisible(false);
                top.addChild(sp, 4);
                sp.runAction(cc.sequence(cc.delayTime(0.62 + k * 0.2), cc.callFunc(function () {
                    sp.setVisible(true);
                    sp.setScale(s0 * 2.3);
                    if (on) TJ.snd('pick', k % 2);
                }), cc.scaleTo(0.16, s0 * 0.88).easing(cc.easeQuadraticActionIn()), cc.callFunc(function () {
                    if (!on) return;
                    TJ.fx.stars(top, sp.x, sp.y, 3, 7, 60, 0, 0.4, COL.win);
                    TJ.fx.shock(top, sp.x, sp.y, 2, 0.4, 0, COL.win);
                }), cc.scaleTo(0.1, s0)));
            })(i);
        }
        // 4. CAO TRAO: LEVEL CLEAR! dap xuong + tia + loe sang + vach hoa tiet
        var wy = T - MOM.wordY;
        top.runAction(cc.sequence(cc.delayTime(0.45), cc.callFunc(function () {
            TJ.snd('fanfare');
            TJ.fx.flash(self, W, H, CardSprite.Z_DRAG + 190, 80, 0, cc.color(255, 236, 190));
            var rays = TJ.fx.burst(top, W / 2, wy, 0, 1.0, 0, COL.win);
            rays.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.3, 150), cc.delayTime(MOM.dur - 1.6), cc.fadeOut(0.4)));
            TJ.fx.shock(top, W / 2, wy, 1, 2.2, 0.02, COL.win);
            if (TJ.has('tj_fx_flare')) {
                var fl = TJ.fx.additive(TJ.img('tj_fx_flare')), fs = fl.getScale() * 1.5;
                fl.setPosition(W / 2, wy);
                fl.setScale(fs * 0.2);
                top.addChild(fl, 5);
                fl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.16, fs * 1.6).easing(cc.easeSineOut()), cc.rotateBy(0.16, 20)),
                                         cc.spawn(cc.scaleTo(0.45, fs * 0.5), cc.fadeOut(0.45), cc.rotateBy(0.45, 30)),
                                         cc.removeSelf()));
            }
            var word = new cc.Node(), wk = TJ.has('tj_word_clear') ? 'tj_word_clear' : null;
            if (wk) word.addChild(TJ.img(wk), 0);
            else word.addChild(TJ.text('LEVEL CLEAR!', 54, { color: COL.win, outline: cc.color(70, 40, 8), outlineW: 2,
                                                              shDY: 4 }), 0);
            word.setPosition(W / 2, wy);
            word.setScale(2.2);
            top.addChild(word, 6);
            word.runAction(cc.sequence(cc.scaleTo(0.16, 0.92).easing(cc.easeQuadraticActionIn()), cc.scaleTo(0.12, 1.15),
                cc.scaleTo(0.1, 1),
                cc.callFunc(function () {
                    if (wk) TJ.fx.shine(word, wk, 2, { t: 0.8 });
                    word.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, 1.04).easing(cc.easeSineInOut()),
                                                                cc.scaleTo(0.7, 1).easing(cc.easeSineInOut()))));
                })));
            TJ.fx.shake(self, 4);
            if (TJ.has('tj_word_clearorn')) {
                var orn = TJ.img('tj_word_clearorn'), os = orn.getScale();
                orn.setPosition(W / 2, T - MOM.ornY);
                orn.setScale(0.01);
                top.addChild(orn, 5);
                orn.runAction(cc.sequence(cc.delayTime(0.15), cc.scaleTo(0.3, os).easing(cc.easeBackOut())));
            }
            TJ.fx.stars(top, W / 2, wy, 4, 16, 210, 0.05, 0.6, COL.win);
            TJ.fx.twinkle(top, W / 2, wy, W - 60, 120, 3, 0.12, MOM.dur - 1, 0.45, 0.2, COL.win);
        })));
        // 5. la con trong noc bay vong -> lat thanh xu -> bay vao SCORE (diem dem len = thuong la thua)
        var nFly = Math.min(10, left), sc1 = this.st.score;
        var tgt = this._lbScore.getPosition();
        var tx = tgt.x + 30, ty = tgt.y;
        if (nFly > 0) {
            for (i = 0; i < nFly; i++) {
                (function (k) {
                    var c = new CardSprite(-1, false), s0 = self._ps;
                    c.setScale(s0);
                    c.setPosition(self._stockPos);
                    c.setVisible(false);
                    top.addChild(c, 2);
                    var p0 = self._stockPos, mid = cc.p(W * 0.42 + k * 6, H * 0.52 + k * 4);
                    var p1 = cc.p(W * 0.70 - k * 3, T - 400 + k * 6);
                    c.runAction(cc.sequence(cc.delayTime(0.9 + k * 0.12), cc.callFunc(function () {
                        c.setVisible(true);
                        TJ.snd('flip', k % 2);
                    }), cc.spawn(cc.bezierTo(0.55, [cc.p(p0.x - 40, p0.y + 80), mid, p1]).easing(cc.easeSineOut()),
                                 cc.rotateBy(0.55, 200), cc.scaleTo(0.55, s0 * 0.7)),
                    cc.scaleTo(0.08, 0.01, s0 * 0.7), cc.callFunc(function () {
                        var cn = TJ.coin(34);
                        cn.setPosition(p1);
                        top.addChild(cn, 3);
                        TJ.fx.stars(top, p1.x, p1.y, 4, 4, 30, 0, 0.3, COL.win);
                        cn.runAction(cc.sequence(cc.scaleTo(0.08, cn.getScale() * 1.3),
                            cc.spawn(cc.bezierTo(0.5, [cc.p(p1.x, p1.y + 60), cc.p((p1.x + tx) / 2, ty + 40), cc.p(tx, ty)])
                                       .easing(cc.easeSineIn()), cc.scaleTo(0.5, cn.getScale() * 0.6)),
                            cc.callFunc(function () { TJ.snd('coin'); TJ.bump(self._lbScore); }), cc.removeSelf()));
                    }), cc.removeSelf()));
                })(i);
            }
        }
        TJ.countUp(this._lbScore, sc0, sc1, 0.9 + nFly * 0.12, null, nFly > 0 ? 1.5 : 0.6);
        // 6. hoa giay roi ca man + bot champagne noi tu day
        TJ.spawner(top, 0, TJ.fx.conf, W, H, 0.06, MOM.dur - 0.6, 0.45);
        for (i = 0; i < 4; i++) TJ.fx.bubbles(layer, W / 2, this.bannerPad + 140, W - 80, 3, 6, 260, 0.5 + i * 0.6);
        TJ.fx.twinkle(layer, W / 2, T - 230, W - 40, 200, 2, 0.14, MOM.dur - 0.4, 0.4, 0.2, COL.win);

        // cham man sau skipAfter giay: bo qua toi bang thuong
        var t0 = Date.now(), ended = false, end;
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (ended || TJ.gone(top)) { TJ.unlisten(ls); return false; }   // 09/11: go MOT lan (end() da go)
                if (Date.now() - t0 >= MOM.skipAfter * 1000) end();
                return true;
            }
        });
        cc.eventManager.addListener(ls, -45);
        end = function () {
            if (ended) return;
            ended = true;
            TJ.unlisten(ls);
            self.unschedule(tick);
            self._lbScore.stopAllActions();
            self._lbScore.setScale(1);
            self._lbScore.setString('' + sc1);
            top.stopAllActions();
            top.setCascadeOpacityEnabled(true);
            top.runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf()));
            layer.runAction(cc.sequence(cc.delayTime(0.3), cc.removeSelf()));
            veil.runAction(cc.sequence(cc.fadeTo(0.3, 0), cc.removeSelf()));
            if (sky && !TJ.gone(sky)) { sky.stopAllActions(); sky.runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf())); }
            cb();
        };
        var tick = function () { if (Date.now() - t0 >= MOM.dur * 1000) end(); };
        this.schedule(tick, 0.1);
    };

    /* ================================================================================================================
     * BANG KET (tb_clear LEVEL CLEAR / tb_fail OUT OF MOVES): sao dap vao tung o (20/09), SCORE dem len, BEST cua NGUOI
     * CHOI (02/10), PEAKS n/3, coc xu dap + "+n COINS" dem len + xu bay ve vi, x2 COIN video (bang da dong van cong -
     * 02/10), MAP / RETRY / NEXT qua `_leave` (interstitial san 45 s). Back: khong dong (ban goc).
     * ============================================================================================================== */

    var CL = { w: 393, h: 425.5, cyTop: 462.5, titleY: 209.2, titleW: 284.5, titleH: 39.5, titleSize: 29,
               starY: 135.5, starDX: 92.5, starW: 72, rowY: 69.9, labX: -65, valX: 81.5, rowSize: 37,
               subY: 35.2, subLX: -73.1, subRX: 71.5, subSize: 19.3, ruleY: 8.7, ruleW: 289,
               coinY: -29.2, pileX: -104, pileW: 72.3, cTX: 46, cSize: 32,
               x2Y: -90.2, x2W: 305, x2H: 53, vidX: -86, vidW: 38, x2CX: -38, x2CD: 29, x2TX: 49, x2Size: 28,
               btnY: -159.4, btnW: 109.4, btnH: 49.7, btnSize: 22.5, btnX: [-119.1, 0, 118.6], noCoinCut: 116.1 };
    var FL = { w: 366, h: 258, cyTop: 530, titleY: 125.5, titleW: 305, titleH: 46.8, titleSize: 29.5,
               starY: 62, starDX: 83.3, starW: 62.3, rowY: 4.2, labX: -62, valX: 81, rowSize: 36.8,
               subY: -32.8, subLX: -79.8, subRX: 80.7, subSize: 21, btnY: -83.3, btnX: 85, btnW: 159, btnH: 47.6,
               btnSize: 25.5 };

    /** Cum "NHAN  gia tri" (nhan nga + so vang) can giua tai x. */
    function pair(parent, lab, val, size, x, y) {
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, 3);
        var a = TJ.text(lab, size, { color: COL.ivory, ax: 0, shDY: 1.5 });
        var b = TJ.text(val, size, { color: COL.num, ax: 0, shDY: 1.5 });
        var gap = size * 0.5, wa = a.getContentSize().width, wb = b.getContentSize().width;
        a.setPosition(-(wa + gap + wb) / 2, 0);
        b.setPosition(-(wa + gap + wb) / 2 + wa + gap, 0);
        node.addChild(a, 1);
        node.addChild(b, 1);
        return node;
    }

    M._summary = function (won, stars, coin) {
        var self = this, d = D();
        var next = won && this._n < d.MAX_LEVEL;
        var S = won ? CL : FL;
        var cut = (won && coin <= 0) ? CL.noCoinCut : 0, sh = cut / 2;
        var Y = function (y) { return y - sh; };
        var h = S.h - cut;
        var p = TJ.popup(this, S.w + FR_P, h + FR_P, { title: won ? 'LEVEL CLEAR' : 'OUT OF MOVES', kind: won ? 'gold' : 'ruby',
                                                       titleW: S.titleW + 5, titleH: S.titleH * 96 / 81,
                                                       titleSize: S.titleSize, cy: this._tjCy(S.cyTop) });
        this._tjTitleFix(p, { titleY: Y(S.titleY), titleH: S.titleH });
        var b = p.box;
        if (!won) TJ.snd('lose');
        else {
            var rays = TJ.fx.burst(p.node, p.cx, p.cy + Y(S.titleY) + 20, 0, 1.4, 0.05, COL.win);
            rays.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.5, 80)));
            TJ.spawner(p.node, 0, TJ.fx.conf, p.W, p.H, 0.12, 2.0, 0.1);
        }

        // ba o sao rong hien ngay; sao vang DAP vao tung cai (20/09: 0,30 + k x 0,22 s)
        var k, sx;
        for (k = 0; k < 3; k++) {
            sx = (k - 1) * S.starDX;
            var e = TJ.imgW('tj_pop_star0', S.starW * 150 / 143);
            e.setPosition(sx, Y(S.starY));
            b.addChild(e, 3);
            if (k >= stars) continue;
            (function (k, sx) {
                var g = TJ.imgW('tj_pop_star', S.starW * 150 / 142), s0 = g.getScale();
                g.setPosition(sx, Y(S.starY));
                g.setVisible(false);
                b.addChild(g, 4);
                g.runAction(cc.sequence(cc.delayTime(0.30 + k * 0.22), cc.callFunc(function () {
                    g.setVisible(true);
                    g.setScale(s0 * 2.4);
                }), cc.scaleTo(0.14, s0 * 0.86).easing(cc.easeQuadraticActionOut()), cc.callFunc(function () {
                    TJ.snd('pick', k % 2);
                    TJ.fx.stars(b, sx, Y(S.starY), 5, 7, 60, 0, 0.4, COL.win);
                }), cc.scaleTo(0.08, s0)));
                if (k === stars - 1 && stars === 3) TJ.fx.twinkle(b, sx, Y(S.starY), 90, 80, 5, 0.25, 0, 0.3, 1.0, COL.win);
            })(k, sx);
        }

        // SCORE (dem len) + BEST / PEAKS
        var row = new cc.Node();
        row.setPosition(0, Y(S.rowY));
        b.addChild(row, 3);
        TJ.putText(row, 'SCORE', S.rowSize, S.labX, 0, { color: COL.ivory, shDY: 2 });
        var val = TJ.putText(row, '0', S.rowSize, S.valX, 0, { color: COL.num, shDY: 2 });
        TJ.countUp(val, 0, this.st.score, 0.6, null, 0.35);
        var best = this._levelBest();
        var r1 = pair(b, 'BEST', '' + best, S.subSize, S.subLX, Y(S.subY));
        var r2 = pair(b, 'PEAKS', this.st.peaksCleared() + '/' + this.st.L.PEAKS.length, S.subSize, S.subRX, Y(S.subY));
        var nodes = [row, r1, r2];

        if (won) {
            var rl = TJ.imgW('tj_ui_rule', CL.ruleW * 636 / 625);
            rl.setPosition(0, Y(CL.ruleY));
            b.addChild(rl, 2);
            nodes.push(rl);
        }

        // coc xu + "+n COINS" + x2 COIN (chi khi co xu)
        var pile = null, big = null, x2 = null, x2lb = null, claimed = false, busy = false, x2tw = null;
        if (won && coin > 0) {
            pile = TJ.imgW('tj_pop_coins', CL.pileW * 150 / 144);
            pile.setPosition(CL.pileX, Y(CL.coinY));
            b.addChild(pile, 4);
            big = TJ.putText(b, '+0 COINS', CL.cSize, CL.cTX, Y(CL.coinY), { color: COL.num, shDY: 2, z: 5, maxW: 200 });
            x2 = TJ.button(b, 'emerald', '', CL.x2W + BTN_PW, function () {
                if (claimed || busy) return;
                busy = true;
                x2lb.setString('LOADING');
                var amount = coin;
                CardAds.reward('tripeaks_x2', function (ok) {
                    busy = false;
                    if (TJ.gone(p.node)) {
                        // bang da dong trong luc xem (02/10): van cong xu, vi tren dinh doi so
                        if (ok) {
                            CardProfile.addCoins(amount);
                            CardProfile.flush();
                            try { self.refreshCoins(); } catch (er) { cc.log('TP: x2 bang da dong: ' + er); }
                        }
                        return;
                    }
                    if (!ok) { x2lb.setString('NO VIDEO'); return; }
                    claimed = true;
                    var w0 = CardProfile.coins();
                    CardProfile.addCoins(amount);
                    CardProfile.flush();
                    big.setString('+' + (coin + amount) + ' COINS');
                    big.runAction(cc.sequence(cc.scaleTo(0.14, 1.3).easing(cc.easeSineOut()), cc.scaleTo(0.16, 1)));
                    TJ.fx.stars(b, CL.cTX, Y(CL.coinY), 7, 10, 90, 0, 0.5, COL.win);
                    TJ.fx.shock(b, CL.cTX, Y(CL.coinY), 6, 0.8, 0, COL.win);
                    if (x2tw && !TJ.gone(x2tw)) x2tw.removeFromParent(true);
                    x2.stopAllActions();
                    x2.setScale(1);
                    x2.runAction(cc.sequence(cc.scaleTo(0.18, 1.2), cc.scaleTo(0.12, 0.01), cc.removeSelf()));
                    self._tjPayout(b, CL.pileX, Y(CL.coinY), amount, w0);
                });
            }, { h: CL.x2H + BTN_PH, z: 6 });
            x2.setPosition(0, Y(CL.x2Y));
            var xv = x2.vis;
            var vi = TJ.imgW('tj_ui_video', CL.vidW * 92 / 83);
            vi.setPosition(CL.vidX, 0);
            xv.addChild(vi, 3);
            var xc = TJ.coin(CL.x2CD);
            xc.setPosition(CL.x2CX, 0);
            xv.addChild(xc, 3);
            x2lb = TJ.putText(xv, 'x2 COIN', CL.x2Size, CL.x2TX, 1, { shDY: 1.5, z: 3, maxW: 150 });
        }

        // nut: thang MAP / RETRY / NEXT (onyx / onyx / tim); thua hoac man cuoi MAP (onyx) / RETRY (tim)
        var go = function (fn) { return function () { p.close(); self._leave(fn); }; };
        var bts = [];
        var mk = function (kind, label, x, y, w, hh, size, fn) {
            var bt = TJ.button(b, kind, label, w + BTN_PW, go(fn), { h: hh + BTN_PH, size: size, z: 6 });
            bt.setPosition(x, y);
            bts.push(bt);
            return bt;
        };
        var fMap = function () { self._scene.showMap(); };
        var fRetry = function () { self._scene.startLevel(self._n); };
        if (won && next) {
            var by = Y(CL.btnY) + (cut ? (CL.btnY - (CL.ruleY - 52)) * -1 + 0 : 0);
            if (cut) by = Y(CL.ruleY - 52);
            mk('onyx', 'MAP', CL.btnX[0], by, CL.btnW, CL.btnH, CL.btnSize, fMap);
            mk('onyx', 'RETRY', CL.btnX[1], by, CL.btnW, CL.btnH, CL.btnSize, fRetry);
            mk('violet', 'NEXT', CL.btnX[2], by, CL.btnW, CL.btnH, CL.btnSize, function () {
                self._scene.startLevel(self._n + 1);
            });
        } else {
            var by2 = won ? (cut ? Y(CL.ruleY - 52) : Y(CL.btnY)) : FL.btnY;
            mk('onyx', 'MAP', -FL.btnX, by2, FL.btnW, won ? CL.btnH : FL.btnH, won ? CL.btnSize : FL.btnSize, fMap);
            mk('violet', 'RETRY', FL.btnX, by2, FL.btnW, won ? CL.btnH : FL.btnH, won ? CL.btnSize : FL.btnSize, fRetry);
        }

        // nhip hien: hang lan luot; coc xu DAP xuong + "+n" dem len (tieng tach) roi xu bay ve vi; x2 tho + lap lanh
        TJ.reveal(nodes, 0.5, 0.08);
        if (pile) {
            var ps0 = pile.getScale(), pp = pile.getPosition();
            pile.setVisible(false);
            pile.runAction(cc.sequence(cc.delayTime(0.75), cc.callFunc(function () {
                pile.setVisible(true);
                pile.setScale(ps0 * 1.5);
                pile.setPosition(pp.x, pp.y + 60);
            }), cc.spawn(cc.moveTo(0.2, pp).easing(cc.easeQuadraticActionIn()),
                         cc.scaleTo(0.2, ps0).easing(cc.easeQuadraticActionIn())),
                cc.callFunc(function () {
                    TJ.snd('coin');
                    TJ.fx.glow(b, pp.x, pp.y, 3, 1.3, 140, COL.win, true);
                    TJ.fx.shock(b, pp.x, pp.y, 5, 0.8, 0, COL.win);
                    TJ.fx.stars(b, pp.x, pp.y, 5, 6, 70, 0, 0.45, COL.win);
                    TJ.fx.shake(p.box, 3);
                }), cc.scaleTo(0.08, ps0 * 1.08, ps0 * 0.92), cc.scaleTo(0.12, ps0)));
            TJ.reveal([big], 0.85, 0);
            TJ.countUp(big, 0, coin, 0.6, function (v) { return '+' + v + ' COINS'; }, 1.0, function () { TJ.snd('tick'); });
            TJ.reveal([x2].concat(bts), 1.3, 0.1);
            x2.runAction(cc.sequence(cc.delayTime(2.2), cc.callFunc(function () {
                if (claimed) return;
                x2tw = TJ.fx.twinkle(b, 0, Y(CL.x2Y), CL.x2W - 20, CL.x2H - 10, 7, 0.45, 0, 0.3, 0, COL.win);
                x2.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.75, 1.05).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(0.75, 1).easing(cc.easeSineInOut()))));
            })));
            var w0 = (this._tjW0 === undefined) ? CardProfile.coins() - coin : this._tjW0;
            this._tjW0 = undefined;
            this.runAction(cc.sequence(cc.delayTime(1.6), cc.callFunc(function () {
                if (TJ.gone(p.node)) { self.refreshCoins(); return; }
                self._tjPayout(b, CL.pileX, Y(CL.coinY), coin, w0);
            })));
        } else {
            TJ.reveal(bts, 0.9, 0.1);
            this._tjW0 = undefined;
            this.refreshCoins();
        }
        this._tjEnd = p;
    };

    /** Xu bay tu (x, y) trong `box` ve vi thanh tren, vi dem tu `w0` len so hien tai (luat 20). */
    M._tjPayout = function (box, x, y, count, w0) {
        var self = this, wl = this._wallet;
        var lp = this.convertToNodeSpace(box.convertToWorldSpace(cc.p(x, y)));
        var tg = wl ? this.convertToNodeSpace(this._hud.convertToWorldSpace(wl.coinPos())) : cc.p(this.W - 60, this.H - 30);
        var w1 = CardProfile.coins(), started = false;
        TJ.flyCoins(this, lp.x, lp.y, Math.min(12, 4 + Math.round(count / 20)), { x: tg.x, y: tg.y }, function () {
            if (started || !wl) return;
            started = true;
            TJ.countUp(wl.label, w0, w1, 0.7, null, 0);
        }, function () { if (wl) wl.bump(); }, CardTable.Z_POPUP + 60);
        if (!wl) this.refreshCoins();
    };

    TJ.board = M;
    TJ.G_BOARD = G;
})();
