/**
 * GinRummy - GinVegasLobby.js - sanh + popup sanh + bang luat (GinVegas.openRules) (reskin Vegas, 02/11).
 * Chi dung GinVegas.add / GinVegas.remap va dinh nghia ham tren GinVegas; KHONG sua file dung chung.
 * Viet ES5 (SpiderMonkey cua JSB).
 *
 * Moi manh hinh la TAM TACH Codex tu mockup da duyet (g9_lobby / g9_greet / g9_daily / g9_missions /
 * g9_bankrupt / g9_profiles / g9_rules), cat o x1,8 px moi diem thiet ke (res/GinVegas/lobby, res/GinVegas/pop).
 * Chu dong (so, nhan, cau chao, luat) in bang GinVegas.text (Poppins) - co chu va toa do do tren mockup
 * (khung 889x500; mockup 1536x864 = x1,728 px/diem).
 *
 * `GinVegas.lobby` = bang ham GHI DE cho GinLobby (GinLobby.js tron vao TgLobby.extend). Moi toa do G.* la
 * TAM manh o khung 889 rong; man rong hon (20:9 = 1111) thi cot phai (vi, PLAY, the cuoc) dich theo mep
 * phai, logo dich nua duong, NPC + nut back giu mep trai, thanh duoi gian ngang + 6 cua chia deu.
 */
(function () {
    var V = GinVegas, PX = V.PX;

    V.add({
        gv_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        gv_lb_npc: { f: 'lobby/npc.webp', w: 667, h: 683 },
        gv_lb_hd0: { f: 'lobby/hd0.webp', w: 481, h: 508 },
        gv_lb_hd1: { f: 'lobby/hd1.webp', w: 481, h: 508 },
        gv_lb_hd2: { f: 'lobby/hd2.webp', w: 481, h: 508 },
        gv_lb_hd3: { f: 'lobby/hd3.webp', w: 481, h: 508 },
        gv_lb_hd4: { f: 'lobby/hd4.webp', w: 481, h: 508 },
        gv_lb_hd5: { f: 'lobby/hd5.webp', w: 481, h: 508 },
        gv_lb_hd6: { f: 'lobby/hd6.webp', w: 481, h: 508 },
        gv_lb_hd7: { f: 'lobby/hd7.webp', w: 481, h: 508 },
        gv_lb_hd8: { f: 'lobby/hd8.webp', w: 481, h: 508 },
        gv_lb_ey_b1: { f: 'lobby/ey_b1.webp', w: 198, h: 105 },
        gv_lb_ey_k1: { f: 'lobby/ey_k1.webp', w: 198, h: 105 },
        gv_lb_ey_b2: { f: 'lobby/ey_b2.webp', w: 198, h: 105 },
        gv_lb_ey_k2: { f: 'lobby/ey_k2.webp', w: 198, h: 105 },
        gv_lb_ey_w1: { f: 'lobby/ey_w1.webp', w: 198, h: 105 },
        gv_lb_ey_w2: { f: 'lobby/ey_w2.webp', w: 198, h: 105 },
        gv_lb_ey_k3: { f: 'lobby/ey_k3.webp', w: 198, h: 105 },
        gv_lb_ey_l1: { f: 'lobby/ey_l1.webp', w: 198, h: 105 },
        gv_lb_ey_l2: { f: 'lobby/ey_l2.webp', w: 198, h: 105 },
        gv_lb_ey_l3: { f: 'lobby/ey_l3.webp', w: 198, h: 105 },
        gv_lb_ey_k5: { f: 'lobby/ey_k5.webp', w: 198, h: 105 },
        gv_lb_mo_l1: { f: 'lobby/mo_l1.webp', w: 189, h: 167 },
        gv_lb_mo_l2: { f: 'lobby/mo_l2.webp', w: 189, h: 167 },
        gv_lb_mo_l3: { f: 'lobby/mo_l3.webp', w: 189, h: 167 },
        gv_lb_mo_k5: { f: 'lobby/mo_k5.webp', w: 189, h: 167 },
        gv_lb_back: { f: 'lobby/back.webp', w: 121, h: 125 },
        gv_lb_logo: { f: 'lobby/logo.webp', w: 410, h: 201 },     // 02/11 khuya: Codex ve lai nguyen khoi (kit/lb_logo2)
        gv_lb_wallet: { f: 'lobby/wallet.webp', w: 427, h: 132 },
        gv_lb_play: { f: 'lobby/play.webp', w: 660, h: 283 },     // 02/11 khuya: nut teal #0E97A8 (kit/lb_play2)
        gv_lb_sum: { f: 'lobby/sum.webp', w: 708, h: 217 },      // 02/11 khuya: Codex ve lai KHONG vach (kit/lb_sum2)
        gv_lb_fill: { f: 'lobby/fill.webp', w: 572, h: 45, ins: [22, 0, 22, 0] },
        gv_lb_knob: { f: 'lobby/knob.webp', w: 71, h: 69 },
        gv_lb_tick: { f: 'lobby/tick.webp', w: 43, h: 64 },        // 03/11: vach moc hoa tiet (Codex kit/stake_tick)
        gv_lb_tick_on: { f: 'lobby/tick_on.webp', w: 43, h: 64 },
        gv_lb_dot: { f: 'lobby/dot.webp', w: 45, h: 46 },
        gv_lb_rail: { f: 'lobby/rail.webp', w: 1600, h: 228, ins: [140, 0, 140, 0] },
        gv_lb_d_daily: { f: 'lobby/d_daily.webp', w: 180, h: 175 },
        gv_lb_d_video: { f: 'lobby/d_video.webp', w: 178, h: 175 },
        gv_lb_d_miss: { f: 'lobby/d_miss.webp', w: 180, h: 175 },
        gv_lb_d_rules: { f: 'lobby/d_rules.webp', w: 190, h: 182 },
        gv_lb_d_prof: { f: 'lobby/d_prof.webp', w: 188, h: 182 },
        gv_lb_d_shop: { f: 'lobby/d_shop.webp', w: 176, h: 181 },
        gv_lb_bubble: { f: 'lobby/bubble.webp', w: 754, h: 346 }
    });

    /* Toa do do tren mockup g9_lobby (tam manh, khung 889x500, y len). */
    var G = {
        npc: [229.72, 120.74],      // npc = TAM DAY (mep vang thanh duoi)
        back: [38.8, 463.5], logo: [452.8, 443.5],
        wallet: [761.6, 463.3], wCap: [12.1, 15.0], wNum: [12.7, -6.7], wCoin: [-73, -3],
        play: [653.4, 333.3], playHit: [368, 134],
        sum: [655.1, 189.2], sumTitle: [658.9, 226.9], sumChips: [661.5, 203.1],
        fill: [655.7, 173.7, 317.7, 24.9], knobY: 174.0, ticks: [528.1, 654.2, 785.6], tickY: 146.6, tickSize: 17,
        mark: [166.7, 30],          // vach moc: [tam y, cao ca khung anh] - vien kim cuong nam GIUA ranh, than vach treo xuong toi so
        rail: [444.4, 63.4],
        doors: [[106.8, 77.0], [246.2, 77.0], [384.5, 77.0], [522.6, 79.0], [653.9, 79.0], [790.8, 79.3]],
        doorLab: [2.3, 1.2, 0.3, 0.0, 6.7, 0.9], labY: 23.4,
        dots: [[28.3, 34.7], null, [31.0, 30.3]],
        bub: [625.0, 381.9], bubL1: [625.9, 432.4], bubL2: [626.2, 400.5], bubName: [625.0, 359.4], tap: [625.3, 278.1]
    };
    var W0 = 889;
    // 10/11: do "thieu xu" - so YOU HAVE cua popup NOT ENOUGH COINS (nen toi)
    var NE_RED = cc.color(255, 92, 78);

    function commas(n) {
        var s = '' + Math.round(Math.abs(n)), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + out;
    }
    V.commas = commas;

    /** Sprite gv_* dat tai (x, y), them vao `parent` o z. */
    function put(parent, key, x, y, z) {
        var s = V.img(key);
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** 05/11: dat chu cho nhan TonkUi.text (node.setString doi ca bong + vien). */
    function setT(lb, v) { lb.setString(v); }

    /** Chu Poppins dat tai (x, y). */
    function txt(parent, s, size, x, y, o, z) {
        var t = V.text(s, size, o);
        t.setPosition(x, y);
        parent.addChild(t, z || 2);
        return t;
    }

    /* ======================================================================
     * SANH - ham ghi de cho GinLobby (tron vao TgLobby.extend o GinLobby.js)
     * ====================================================================== */
    V.lobby = {

        /**
         * 05/11 (anh duyet, viec chung game bai - nhu Tongits v9 "lan dau vao da bat gui shop"): KHOA CHAM LUC SANH BAY
         * VAO thuc ra chua bao gio chay - TgLobby.ctor goi `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao cay, roi
         * CardLobby.onEnter ha `_busy` ngay. Nen 0,62 s dau, khi vi / 6 cua con dang bay vao, mot cham vao vi, o cham
         * tang hinh goc phai tren cua CardLobby hay cua SHOP la MO SHOP (o cham la hinh chu nhat CO DINH tai cho cuoi,
         * khong theo nut dang bay).
         * Sua o theme: khoa RIENG cac o cham (`_gvEntering`, V.ENTER_LOCK giay SAU onEnter - khong dung `_busy` de goi
         * `_play` tu code / table-run van chay) + listener uu tien co dinh -1 (sau scrim popup -50 / -60, truoc listener
         * cua sanh) GHI LAI cham bat dau luc dang khoa: cham do nha tay sau khi het khoa cung khong kich o nao (CardLobby
         * nhan cham ca luc khoa roi xet o luc NHA - xem boc `h.cb` trong `_entrance`). Khong sua CardLobby / TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._gvEntering = true;
            this._gvLockN = (this._gvLockN | 0) + 1;
            var my = this._gvLockN;
            this.scheduleOnce(function () { if (self._gvLockN === my) self._gvEntering = false; }, V.ENTER_LOCK);
            if (!this._gvDownL) {
                this._gvDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._gvDownLocked = !!(self._gvEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._gvDownL, -1);
            }
        },

        onExit: function () {
            if (this._gvDownL) { GinVegas.unlisten(this._gvDownL); this._gvDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            // 09/12 iOS ngang: le an toan hai ben (GinVegas.safeX, Android = 0) - cot phai lui vao sx, back / cua trai tien sx.
            L.sx = this._gvSX = V.safeX();
            L.dx = this.W - W0 - L.sx;     // man rong hon mockup: cot phai dich theo
            L.topH = 74;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /**
         * 09/12 iOS ngang: o cham "< BACK" cua CardLobby._initInput (x 0..100) theo nut back da tien sx - noi rong them sx
         * (sx = 0: khong doi gi). O cham vi goc phai cua CardLobby giu nguyen (vi Vegas tu dang ky o cham dung khung vi).
         */
        _initInput: function () {
            var n0 = this._hits.length;
            this._super();
            var sx = (this.L && this.L.sx) || 0, h = this._hits[n0];
            if (sx > 0 && h && h.rect && h.rect.x === 0) h.rect.width += sx;
        },

        /** Nen casino (tam tach, khong NPC, khong UI): phu kin man, can giua. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.gv_lb_bg, bg = V.img('gv_lb_bg');
            var k = Math.max(this.W / (a.w * PX), this.H / (a.h * PX));
            bg.setScale(PX * k);
            bg.setPosition(this.W / 2, this.H / 2);
            this.addChild(bg, 0);
            V.music('lobby');
        },

        _buildTopBar: function () {
            var self = this, L = this.L, dx = L.dx, sx = L.sx || 0;
            // 11/12 (anh): app mot game iOS -> khong ve nut back, khong dang ky o cham (CardLobby._canLeave)
            var back = this._canLeave() ? put(this, 'gv_lb_back', G.back[0] + sx, G.back[1], 2) : null;
            if (back) back._gvFrom = 't';
            // 03/11 khuya (anh: "Tat ca game bai them nut cheat o sanh, cheat tuan thu rule chi mo o app test"):
            // CardCheat.js chung - chi hien o goi test (TgKit.cheatOn), ben phai nut back.
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, G.back[0] + 84 + sx, G.back[1], 20) : null;
            var logo = put(this, 'gv_lb_logo', G.logo[0] + (dx + sx) / 2, G.logo[1], 2);
            logo._gvFrom = 't';

            // Vi: tam pill (chong xu + nut +) + "YOUR WALLET" + so co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._gvFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'gv_lb_wallet', 0, 0, 0);
            txt(wn, 'YOUR WALLET', 13.8, G.wCap[0], G.wCap[1], { bold: true, color: cc.color(246, 228, 150) });
            var num = txt(wn, '0', 28, G.wNum[0], G.wNum[1], { color: cc.color(255, 255, 255) });
            // 05/11 (anh: Daily "nhu cac game khac" - nhan thuong thi vi DEM LEN): tien TANG luc vi dang hien thi chay so
            // 0,8 s (cham dan cuoi) tu so dang hien toi so moi; giam / lan dau / node chua chay thi dat thang.
            var wShown = null, wGoal = null;
            this._coinTag = {
                node: wn,
                set: function (n) {
                    n = Math.round(n || 0);
                    if (n === wGoal) return;
                    num.stopActionByTag(4711);
                    if (wShown === null || n < wShown || !wn.isRunning()) {
                        wShown = wGoal = n;
                        setT(num, commas(n));
                        return;
                    }
                    var from = wShown, steps = 20, acts = [], k;
                    wGoal = n;
                    for (k = 1; k <= steps; k++) {
                        (function (t) {
                            acts.push(cc.delayTime(0.04));
                            acts.push(cc.callFunc(function () {
                                wShown = (t >= 1) ? n : Math.round(from + (n - from) * (1 - (1 - t) * (1 - t)));
                                setT(num, commas(wShown));
                            }));
                        })(k / steps);
                    }
                    var seq = cc.sequence(acts);
                    seq.setTag(4711);
                    num.runAction(seq);
                },
                setVisible: function (v) { wn.setVisible(v); },
                bump: function () {
                    wn.stopAllActions();
                    wn.setScale(1);
                    wn.runAction(cc.sequence(cc.scaleTo(0.09, 1.06), cc.scaleTo(0.13, 1)));
                }
            };
            this._coinXY = { x: wx + G.wCoin[0], y: wy + G.wCoin[1] };
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.gv_lb_wallet.w * PX, wh = V.IMG.gv_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
        },

        /** Back o sanh: hop LEAVE GAME? Vegas (cung hop trong ban - GinVegas.askBox), khong phai hop chung. */
        _exitPopup: function () {
            if (this._exitOpen) return;
            var self = this;
            this._exitOpen = true;
            cc.log('GIN: hop roi game (Vegas)');
            V.askBox(this, 'LEAVE GAME?', 'Your coins and progress are saved.',
                     function () { self._exitOpen = false; GameUtils.backToMainScene(); },
                     function () { self._exitOpen = false; }, null, 'Back to the game list.');
        },

        /**
         * NPC SONG (02/11 toi, anh: "xoay co trong rat lo, can anim muot hon, nhieu frame hon, that hon"):
         *  - than tinh (khoet vung dau) + 9 khung LAC DAU (hd0..8) = cung mot anh uon theo truong trong so: dau quay
         *    CUNG quanh chan co (V.NPC.piv), co + tuoc toc uon mem, tay + quat bai dung yen -> khong co duong ghep.
         *    Doi khung theo hinh sin chu ky V.NPC.SWAY (khong dong nhip voi mat -> trong tu nhien).
         *  - mat / mieng = manh nho (ey_* / mo_*) tren nut `face` quay cung goc khung dau dang hien; khung giua do RIFE
         *    noi suy tu khung Codex (chop 7 buoc, nhay mat, lim dim, cuoi to) - nhip V.NPC.SEQ.
         *  - ca nguoi "tho" nhe quanh mep duoi (khuat sau thanh duoi). Doi khung = bat/tat sprite, khong setSpriteFrame.
         */
        _buildNpc: function () {
            var self = this, N = V.NPC, i;
            var hold = new cc.Node();
            hold.setPosition(G.npc[0] + ((this.L && this.L.sx) || 0), G.npc[1]);     // 09/12 iOS ngang: NPC tien theo le an toan
            hold._gvFrom = 'l';
            this.addChild(hold, 1);
            var body = V.img('gv_lb_npc');
            body.setAnchorPoint(0.5, 0);
            hold.addChild(body, 0);
            var heads = [];
            for (i = 0; i < N.ang.length; i++) {
                var h = put(hold, 'gv_lb_hd' + i, N.head[0] - G.npc[0], N.head[1] - G.npc[1], 1);
                h.setVisible(false);
                heads.push(h);
            }
            var face = new cc.Node();
            face.setPosition(N.piv[0] - G.npc[0], N.piv[1] - G.npc[1]);
            hold.addChild(face, 2);
            var parts = {};
            var mk = function (kind, list, xy) {
                for (var j = 0; j < list.length; j++) {
                    var sp = put(face, 'gv_lb_' + kind + '_' + list[j], xy[0] - N.piv[0], xy[1] - N.piv[1], 0);
                    sp.setVisible(false);
                    parts[kind + '_' + list[j]] = sp;
                }
            };
            mk('ey', N.EYES, N.eye);
            mk('mo', N.MOUTHS, N.mouth);

            // 02/11 khuya (anh: "npc van giat lam"): KHONG doi khung bang bat / tat nua (9 khung, lac nhanh nhat
            // cung chi ~4 lan doi / giay -> nhay tung nac). Moi khung hinh: chi so khung THUC k(t) - khung duoi
            // hien du, khung tren (dat sau nen ve sau) mo dan theo phan le, goc xoay mat noi suy lien tuc;
            // mat / mieng cung HOA dan sang manh ke (~0,06 s) thay vi bat tat.
            var n = N.ang.length, T = N.SWAY, hA = -1, hB = -1;
            var swayK = function (t) {
                var x = 2 * Math.PI * t / T;
                var k = (n - 1) / 2 + (n - 1) / 2 * (0.8 * Math.sin(x) + 0.2 * Math.sin(2 * x + 1.1));
                return Math.max(0, Math.min(n - 1, k));
            };
            // 09/11 (crash Spades = rac / goi engine MOI KHUNG; ham nay chay moi khung suot luc o sanh): setVisible / setOpacity /
            // setRotation CHI KHI doi - nho tren tung sprite (_npV / _npO; lan dau undefined -> luon day), goc nho o rotK.
            var vis = function (sp, v) { if (sp._npV !== v) { sp._npV = v; sp.setVisible(v); } };
            var opa = function (sp, o) { if (sp._npO !== o) { sp._npO = o; sp.setOpacity(o); } };
            var rotK = NaN;
            var drawHead = function (k) {
                var a = Math.floor(k), f = k - a;
                if (a >= n - 1) { a = n - 1; f = 0; }
                var b = (f > 0.004) ? a + 1 : -1;
                if (hA >= 0 && hA !== a && hA !== b) vis(heads[hA], false);
                if (hB >= 0 && hB !== a && hB !== b) vis(heads[hB], false);
                vis(heads[a], true);
                opa(heads[a], 255);
                if (b >= 0) { vis(heads[b], true); opa(heads[b], Math.round(f * 255)); }
                hA = a; hB = b;
                var r = b >= 0 ? N.ang[a] + (N.ang[b] - N.ang[a]) * f : N.ang[a];
                if (r !== rotK) { rotK = r; face.setRotation(r); }
            };

            // Mat / mieng theo nhip V.NPC.SEQ: [manh mat | null, manh mieng | null, giay]; null = mat goc cua khung dau.
            // 09/11: khong cap phat moi khung - sprite manh tra SAN vao tung doan (segs[i].ep / mp, thay ghep khoa kind + '_' + cur
            // moi khung), moi ray (mat / mieng) nho 2 o dang hien { a, b } thay mang `now` moi khung; z / an hien / do mo chi khi doi.
            // Thu tu reorderChild giu nhu cu (manh hien du truoc, manh dang hien dan sau).
            var trE = { a: null, b: null }, trM = { a: null, b: null };
            var put2 = function (sp, op, z) {
                if (sp._gvZ !== z) { face.reorderChild(sp, z); sp._gvZ = z; }
                vis(sp, true);
                opa(sp, Math.round(op));
            };
            var setTrack = function (tr, A, B, same, f) {
                var na = null, nb = null, oa = 255, ob = 0;
                if (same || f <= 0.004) na = A;
                else if (A && B) { na = A; nb = B; ob = f * 255; }
                else if (A) { na = A; oa = (1 - f) * 255; }
                else { nb = B; ob = f * 255; }
                if (tr.a && tr.a !== na && tr.a !== nb) vis(tr.a, false);
                if (tr.b && tr.b !== na && tr.b !== nb) vis(tr.b, false);
                if (na) put2(na, oa, 1);
                if (nb) put2(nb, ob, 2);
                tr.a = na; tr.b = nb;
            };
            var SEQ = N.SEQ, segs = [], TE = 0, si = 0, FADE = 0.06;
            for (i = 0; i < SEQ.length; i++) {
                segs.push({ e: SEQ[i][0], m: SEQ[i][1], t0: TE, d: SEQ[i][2],
                            ep: SEQ[i][0] ? (parts['ey_' + SEQ[i][0]] || null) : null,
                            mp: SEQ[i][1] ? (parts['mo_' + SEQ[i][1]] || null) : null });
                TE += SEQ[i][2];
            }
            var drawFace = function (t) {
                if (t < segs[si].t0) si = 0;
                while (si < segs.length - 1 && t >= segs[si].t0 + segs[si].d) si++;
                var sg = segs[si], nx = segs[(si + 1) % segs.length];
                var fd = Math.min(sg.d, FADE);
                var f = (t - (sg.t0 + sg.d - fd)) / fd;
                f = (f <= 0) ? 0 : (f >= 1 ? 1 : f * f * (3 - 2 * f));
                setTrack(trE, sg.ep, nx.ep, nx.e === sg.e, f);
                setTrack(trM, sg.mp, nx.mp, nx.m === sg.m, f);
            };
            var ts = 0, te = 0;
            drawHead(swayK(0));
            drawFace(0);
            hold.schedule(function (dt) {
                if (dt > 0.1) dt = 0.1;
                ts = (ts + dt) % T;
                te = (te + dt) % TE;
                drawHead(swayK(ts));
                drawFace(te);
            }, 0);
            hold.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(1.8, 1.004, 1.012).easing(cc.easeSineInOut()),
                cc.scaleTo(1.8, 1, 1).easing(cc.easeSineInOut()))));
            this._npc = hold;
            if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
        },

        /**
         * NPC chao (mockup g9_greet): nen + moi nut TOI di (NPC van sang - nang NPC len tren lop toi trong
         * luc chao), bong bong trang vien vang chi ve NPC, hai dong chu toi + TEN GAME do to, go tung chu;
         * "TAP TO CONTINUE" duoi bong bong - cham dau cung dong ngay, khong thi tu tat sau GREET_HOLD.
         * Lan dau vao game = cau "moi den", cac lan sau = cau "quay lai" (data().tgSeen nhu TgLobby).
         */
        _npcGreet: function () {
            if (!this.getParent() || this._greet) return;
            var self = this, L = this.L, W = this.W, H = this.H;
            var key = this.cfg.game || 'gin';
            var d = CardProfile.data();
            if (!d.tgSeen) d.tgSeen = {};
            var first = !d.tgSeen[key];
            if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
            // Lan dau: dung cau cua mockup (cau "moi den" chi nghe mot lan); quay lai: rut ngau nhien.
            var g = first ? V.GREET_FIRST[0] : V.GREET_BACK[Math.floor(Math.random() * V.GREET_BACK.length)];
            var name = (this.cfg.title || 'GIN RUMMY').toUpperCase() + g[1];

            var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
            this.addChild(dim, 8);
            dim.runAction(cc.fadeTo(0.25, V.GREET_DIM));
            this._greetDim = dim;
            if (this._npc) this.reorderChild(this._npc, 9);

            var holder = new cc.Node();
            holder.setCascadeOpacityEnabled(true);
            holder.setPosition(G.bub[0] + (L.dx + (L.sx || 0)) / 2, G.bub[1]);
            this.addChild(holder, 10);
            this._greet = holder;
            put(holder, 'gv_lb_bubble', 0, 0, 0);
            var INK = cc.color(41, 35, 32), RED = cc.color(204, 12, 18);
            var b1 = TgKit.typeBlock(null, [{ t: g[0], c: INK }], { size: 23.5, maxW: 372, lineH: 31.9, font: V.FONT });
            b1.setPosition(0, (G.bubL1[1] + G.bubL2[1]) / 2 - G.bub[1]);
            holder.addChild(b1, 1);
            var b2 = TgKit.typeBlock(null, [{ t: name, c: RED }], { size: 46, maxW: 400, font: V.FONT });
            b2.setPosition(0, G.bubName[1] - G.bub[1]);
            holder.addChild(b2, 1);
            var tap = txt(holder, 'TAP TO CONTINUE', 18.5, G.tap[0] - G.bub[0], G.tap[1] - G.bub[1],
                          { color: cc.color(250, 245, 234) }, 1);
            tap.setVisible(false);

            var gone = false;
            var close = function (fast) {
                if (gone) return;
                gone = true;
                var t = fast ? 0.18 : 0.3;
                holder.stopAllActions();
                holder.runAction(cc.sequence(cc.spawn(cc.fadeOut(t), cc.scaleTo(t, 0.86)),
                    cc.callFunc(function () { self._greet = null; }), cc.removeSelf()));
                dim.stopAllActions();
                dim.runAction(cc.sequence(cc.fadeTo(t, 0), cc.callFunc(function () {
                    self._greetDim = null;
                    if (self._npc && self._npc.getParent()) self.reorderChild(self._npc, 1);
                }), cc.removeSelf()));
            };
            // Cham dau cung = dong bong bong (nuot cham do: "TAP TO CONTINUE", khong bam nham PLAY).
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                // 05/11 (viec chung game bai, nhu Tongits v9): dang tat (`gone`) van NUOT cham - cham nhanh lan hai khong
                // lot xuong o cham cua sanh (cua SHOP / vi)
                onTouchBegan: function () { if (!gone) close(true); return true; }
            }), holder);

            holder.setScale(0.2);
            holder.runAction(cc.sequence(
                cc.scaleTo(0.22, 1.06).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
                cc.callFunc(function () {
                    b1.play(TgLobby.GREET_CPS, function () {
                        b2.play(TgLobby.GREET_CPS * 1.6, function () {
                            if (gone) return;
                            tap.setVisible(true);
                            holder.runAction(cc.sequence(cc.delayTime(V.GREET_HOLD),
                                                         cc.callFunc(function () { close(false); })));
                        });
                    });
                })));
        },

        /** The cuoc: chu cyan (muc dang chon) + dong tom tat + thanh keo 1 / 2 / 5. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx;
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'gv_lb_sum', G.sum[0] + dx, G.sum[1], 2);
            card._gvFrom = 'r';
            var lab = txt(this, '', 21.5, G.sumTitle[0] + dx, G.sumTitle[1], { color: cc.color(118, 230, 239) }, 3);   // 02/11 khuya: 23,5 -> 21,5 (gach vang khung moi dai hon)
            lab._gvFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', 19, G.sumChips[0] + dx, G.sumChips[1], { color: cc.color(255, 255, 255) }, 3);
            ch._gvFrom = 'r';
            this._gvChips = ch;
            if (this.cfg.stake) this._buildStakeBar();
        },

        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx, st = this.cfg.stake, n = st.choices.length, k;
            // 02/11 khuya (anh: "keo moc max thanh van chua full ma ho ra ... lam kieu 0, 50, 100%"): cac moc CHIA DEU
            // tren ranh, dau / cuoi = tam hai dau tron cua ranh -> moc cuoi ruot cam phu KIN ranh, moc dau khong lo cam.
            var fx = G.fill[0] + dx - G.fill[2] / 2, cap = G.fill[3] / 2, xs = [];
            for (k = 0; k < n; k++) xs.push(fx + cap + (G.fill[2] - 2 * cap) * k / Math.max(1, n - 1));
            this._stBar = { xs: xs, x0: xs[0], x1: xs[n - 1], n: n, y: G.knobY, fx: fx, cap: cap };
            var fill = TonkUi.slice('gv_lb_fill', G.fill[2], G.fill[3], PX);
            fill.setAnchorPoint(0, 0.5);
            fill.setPosition(this._stBar.fx, G.fill[1]);
            fill._gvFrom = 'r';
            this.addChild(fill, 3);
            this._stFill = fill;
            var knob = put(this, 'gv_lb_knob', xs[0], G.knobY, 5);
            knob._gvFrom = 'r';
            this._stKnob = knob;
            this._stTicks = [];
            // 03/11 (anh: "thanh chon muc cuoc ... hoi tron, cac moc len them vach hoa tiet"): moi moc 1 vach vang
            // hoa tiet (Codex) treo duoi ranh, ban SANG (kim cuong cam) khi ruot cam da qua moc.
            this._stMarks = [];
            var mk = G.mark[1] / V.IMG.gv_lb_tick.h;
            for (k = 0; k < n; k++) {
                var m0 = put(this, 'gv_lb_tick', xs[k], G.mark[0], 4), m1 = put(this, 'gv_lb_tick_on', xs[k], G.mark[0], 4);
                m0.setScale(mk);
                m1.setScale(mk);
                m0._gvFrom = m1._gvFrom = 'r';
                this._stMarks.push([m0, m1]);
            }
            for (k = 0; k < n; k++) {
                var t = txt(this, '' + st.choices[k], G.tickSize, xs[k], G.tickY, { color: cc.color(255, 255, 255) }, 3);
                t._gvFrom = 'r';
                this._stTicks.push(t);
            }
            var sw = V.IMG.gv_lb_sum.w * PX, sh = V.IMG.gv_lb_sum.h * PX;
            this._drags.push({
                rect: cc.rect(G.sum[0] + dx - sw / 2, G.tickY - 16, sw, G.knobY + 22 - (G.tickY - 16)),
                moved: function (p) { self._stakePick(p.x); }
            });
            this._syncStake();
        },

        /** Moc gan nhat theo TOA DO THAT cua 3 vach (mockup khong chia deu). */
        _stakePick: function (px) {
            var b = this._stBar, st = this.cfg.stake;
            if (!b) return;
            var best = 0, k;
            for (k = 1; k < b.n; k++) if (Math.abs(px - b.xs[k]) < Math.abs(px - b.xs[best])) best = k;
            if (best === st.get()) return;
            st.set(best);
            this._syncStake();
            this._sync();
        },

        _syncStake: function () {
            var b = this._stBar, st = this.cfg.stake;
            if (!b) return;
            var i = Math.max(0, Math.min(b.n - 1, st.get()));
            var cx = b.xs[i];
            this._stKnob.setPosition(cx, b.y);
            // Ruot cam chay tu dau ranh toi QUA tam dong xu mot nua be cao ranh (moc cuoi = kin ranh); moc dau an.
            var w = Math.min(G.fill[2], cx - b.fx + b.cap);
            this._stFill.setVisible(i > 0);
            for (var k = 0; k < this._stMarks.length; k++) {
                this._stMarks[k][0].setVisible(k > i);
                this._stMarks[k][1].setVisible(k <= i);
            }
            if (i > 0) this._stFill.setContentSize(cc.size(w / PX, G.fill[3] / PX));
            if (this._stLab) this._stLab.setString(this._stakeText(i));
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx;
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._gvFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'gv_lb_play', 0, 0, 0);
            var w = G.playHit[0], h = G.playHit[1];
            var bt = {
                node: hold, rect: cc.rect(x - w / 2, y - h / 2, w, h), cx: x, cy: y,
                enabled: function () { return true; },
                setSub: function () {}, setEnabled: function () {}, setHot: function () {}, setDot: function () {},
                bump: function () {
                    hold.stopAllActions();
                    hold.setScale(1);
                    hold.runAction(cc.sequence(cc.scaleTo(0.05, 0.95), cc.scaleTo(0.08, 1)));
                }
            };
            this._btPlay = bt;
            this._hits.push({ rect: bt.rect, cb: function () { bt.bump(); self._play(L.resume); } });
        },

        /**
         * Thanh go do vien vang (gian ngang o man rong, hai dau cong giu nguyen) + 6 cua tron:
         * DAILY / FREE COINS xN / MISSIONS / GAME RULES / PROFILES / SHOP. Cham do nhap nhay o DAILY
         * (chua diem danh) va MISSIONS (co nhiem vu nhan duoc); DAILY nhan roi thi dau tich.
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            var rail = TonkUi.slice('gv_lb_rail', W, V.IMG.gv_lb_rail.h * PX, PX);
            rail.setPosition(W / 2, G.rail[1]);
            rail._gvFrom = 'b';
            this.addChild(rail, 2);
            var keys = ['daily', 'video', 'miss', 'rules', 'prof', 'shop'];
            var labs = ['DAILY', 'FREE COINS', 'MISSIONS', 'GAME RULES', 'PROFILES', 'SHOP'];
            var cbs = [
                function () { self._tapDaily(); },
                function () { self._tapVideo(); },
                function () { self._openMissions(); },
                function () { self._openRules(); },
                function () { self._openStats(); },
                function () { self.openShop(); }
            ];
            var sx = L.sx || 0, x0 = G.doors[0][0] + sx, x5 = G.doors[5][0] + L.dx;
            this._gvDoors = [];
            for (i = 0; i < 6; i++) {
                var x = (L.dx === 0 && !sx) ? G.doors[i][0] : x0 + (x5 - x0) * i / 5;
                var y = G.doors[i][1];
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._gvFrom = 'b';
                this.addChild(hold, 3);
                var ic = put(hold, 'gv_lb_d_' + keys[i], 0, 0, 0);
                var lb = txt(hold, labs[i], 19.5, G.doorLab[i], G.labY - y, { color: cc.color(255, 255, 255) }, 2);
                var d = { node: hold, icon: ic, lb: lb, cx: x, cy: y, i: i };
                var dot = null;
                if (G.dots[i]) {
                    dot = put(hold, 'gv_lb_dot', G.dots[i][0], G.dots[i][1], 4);
                    dot.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 90), cc.fadeTo(0.9, 255))));
                }
                d.dot = dot;
                (function (d, cb) {
                    d.bump = function () {
                        d.node.stopAllActions();
                        d.node.setScale(1);
                        d.node.runAction(cc.sequence(cc.scaleTo(0.05, 0.92), cc.scaleTo(0.08, 1)));
                    };
                    self._hits.push({ rect: cc.rect(d.cx - 50, 8, 100, d.cy + 48 - 8), cb: function () { d.bump(); cb(); } });
                })(d, cbs[i]);
                this._gvDoors.push(d);
            }
            this._btDaily = this._gvDoors[0];
            this._btVideo = this._gvDoors[1];
            this._btMiss = this._gvDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dung lai dau tich xanh cua popup DAILY (neu co)
            this._dailyTick = null;
            if (V.IMG.gv_pop_dl_check) {
                var tk = put(this._gvDoors[0].node, 'gv_pop_dl_check', G.dots[0][0], G.dots[0][1], 4);
                tk.setScale(PX * 0.62);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            // 02/11 khuya (anh: "thu xem co nen sua text la dat 100 d dau tien de danh chien thang"): rieng ban Vegas.
            if (this._gvChips) this._gvChips.setString(V.CHIPS_LINE);
        },

        _syncDaily: function () {
            var D = this._gvDoors;
            if (!D) return;
            var can = CardProfile.canCheckin();
            if (D[0].dot) D[0].dot.setVisible(can);
            if (this._dailyTick) this._dailyTick.setVisible(!can);
            var left = CardLobby.AD_MAX_DAY - this._adUsedToday();
            D[1].lb.setString(left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW');
            D[1].icon.setColor(left > 0 ? cc.color(255, 255, 255) : cc.color(130, 130, 130));
            if (D[2].dot) D[2].dot.setVisible(CardProfile.missionsClaimable() > 0);
        },

        /**
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_gvFrom` (t / b / l / r) bay tu phia do vao.
         * Nen (z 0) dung yen. Chan cham 0,62 s.
         */
        _entrance: function () {
            var W = this.W, self = this, kids = this.getChildren(), i, n = 0;
            // moi o cham cua sanh (CardLobby._hits: PLAY, 6 cua, vi, back...) keu tieng click chung game bai
            for (i = 0; this._hits && i < this._hits.length; i++) {
                var h = this._hits[i];
                if (h._snd || typeof h.cb !== 'function') continue;
                h._snd = true;
                (function (h, cb) {
                    h.cb = function () {
                        // 05/11: cham BAT DAU luc sanh con khoa (dang bay vao) - nha tay sau khoa cung khong kich o
                        if (self._gvEntering || self._gvDownLocked) { self._gvDownLocked = false; return; }
                        if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._gvFrom;
                if (!fr) continue;
                var x = c.getPositionX(), y = c.getPositionY();
                var ddx = (fr === 'l') ? -W * 0.55 : (fr === 'r') ? W * 0.55 : 0;
                var ddy = (fr === 't') ? 110 : (fr === 'b') ? -150 : 0;
                c.setPosition(x + ddx, y + ddy);
                c.runAction(cc.sequence(cc.delayTime(0.04 * (n % 4)), cc.moveTo(0.45, x, y).easing(cc.easeBackOut())));
                n++;
            }
            this._busy = true;
            this.scheduleOnce(function () { self._busy = false; }, 0.62);
        }
    };

    /* ======================================================================
     * POPUP SANH (mockup g9_daily / g9_missions / g9_bankrupt / g9_profiles) + BANG LUAT (g9_rules)
     * ====================================================================== */
    V.add({
        gv_pop_frame: { f: 'pop/frame.webp', w: 1177, h: 622, ins: [92, 92, 92, 92] },
        gv_pop_close: { f: 'pop/close.webp', w: 88, h: 90 },
        gv_pop_coins: { f: 'pop/coins.webp', w: 101, h: 91 },
        gv_pop_dl_title: { f: 'pop/dl_title.webp', w: 704, h: 143 },
        gv_pop_dl_card: { f: 'pop/dl_card.webp', w: 150, h: 259 },
        gv_pop_dl_today: { f: 'pop/dl_today.webp', w: 147, h: 306 },
        gv_pop_dl_card7: { f: 'pop/dl_card7.webp', w: 214, h: 312 },
        gv_pop_dl_c2: { f: 'pop/dl_c2.webp', w: 105, h: 93 },
        gv_pop_dl_c3: { f: 'pop/dl_c3.webp', w: 111, h: 79 },
        gv_pop_dl_c4: { f: 'pop/dl_c4.webp', w: 109, h: 92 },
        gv_pop_dl_c5: { f: 'pop/dl_c5.webp', w: 110, h: 99 },
        gv_pop_dl_c6: { f: 'pop/dl_c6.webp', w: 113, h: 105 },
        gv_pop_dl_chest: { f: 'pop/dl_chest.webp', w: 209, h: 169 },
        gv_pop_dl_check: { f: 'pop/dl_check.webp', w: 90, h: 88 },
        gv_pop_ms_title: { f: 'pop/ms_title.webp', w: 710, h: 116 },
        gv_pop_ms_row: { f: 'pop/ms_row.webp', w: 1069, h: 148 },
        gv_pop_ms_i_win: { f: 'pop/ms_i_win.webp', w: 144, h: 141 },
        gv_pop_ms_i_fan: { f: 'pop/ms_i_fan.webp', w: 145, h: 140 },
        gv_pop_ms_i_two: { f: 'pop/ms_i_two.webp', w: 144, h: 139 },
        gv_pop_ms_rim: { f: 'pop/ms_rim.webp', w: 350, h: 57 },
        gv_pop_ms_track: { f: 'pop/ms_track.webp', w: 338, h: 45 },
        gv_pop_ms_fill: { f: 'pop/ms_fill.webp', w: 338, h: 45 },
        gv_pop_ms_coins: { f: 'pop/ms_coins.webp', w: 102, h: 100 },
        gv_pop_ms_claim: { f: 'pop/ms_claim.webp', w: 241, h: 119 },
        gv_pop_ms_claim_off: { f: 'pop/ms_claim_off.webp', w: 225, h: 92 },
        gv_pop_ms_done: { f: 'pop/ms_done.webp', w: 124, h: 126 },
        gv_pop_bk_title: { f: 'pop/bk_title.webp', w: 660, h: 108 },
        gv_pop_bk_panel: { f: 'pop/bk_panel.webp', w: 642, h: 338 },
        gv_pop_pf_title: { f: 'pop/pf_title.webp', w: 521, h: 106 },
        gv_pop_pf_ring: { f: 'pop/pf_ring.webp', w: 166, h: 166 },
        gv_pop_pf_stats: { f: 'pop/pf_stats.webp', w: 771, h: 293 },
        gv_pop_ru_title: { f: 'pop/ru_title.webp', w: 641, h: 149 },
        gv_pop_ru_line_l: { f: 'pop/ru_line_l.webp', w: 205, h: 17 },
        gv_pop_ru_line_r: { f: 'pop/ru_line_r.webp', w: 211, h: 16 },
        gv_pop_ru_div: { f: 'pop/ru_div.webp', w: 11, h: 383 },
        gv_pop_ru_prev: { f: 'pop/ru_prev.webp', w: 89, h: 86 },
        gv_pop_ru_next: { f: 'pop/ru_next.webp', w: 89, h: 85 },
        gv_pop_ru_page: { f: 'pop/ru_page.webp', w: 186, h: 72 },
        // 10/11: quang vang om dang vi (NOT ENOUGH COINS) - Codex nen trong suot, nua co px vi goc (1 px = 2 px anh vi)
        gv_pop_ne_glow: { f: 'pop/ne_glow.webp', w: 185, h: 142 }
    });

    /*
     * Toa do popup (do tren mockup, khung 889x500): frame = [tam x, tam y, rong, cao] cua khung da 9-slice,
     * title / close = tam tam bien tieu de (chu nuong san) / nut X. Popup can giua theo be ngang man.
     */
    var PG = {
        daily: { frame: [444.2, 227.7, 652.2, 345.5], title: ['gv_pop_dl_title', 443.9, 383.4], close: [736.1, 375.0], dim: 175 },
        miss: { frame: [444.4, 225.1, 646.4, 372.7], title: ['gv_pop_ms_title', 450.2, 403.1], close: [735.5, 395.0], dim: 190 },
        bk: { frame: [444.3, 230.0, 506.4, 345.5], title: ['gv_pop_bk_title', 444.4, 389.5], close: [663.2, 376.2], dim: 178 },
        prof: { frame: [444.2, 225.1, 493.6, 363.4], title: ['gv_pop_pf_title', 442.7, 398.1], close: [657.4, 382.5], dim: 172 },
        rules: { frame: [444.0, 234.9, 671.9, 359.2], title: ['gv_pop_ru_title', 444.7, 405.4], close: [738.7, 392.9], dim: 175 }
    };
    var CREAM = cc.color(247, 234, 204), WHITE = cc.color(255, 255, 255), GOLDT = cc.color(248, 228, 150);
    var SH_DARK = cc.color(10, 24, 22);

    /**
     * Khung popup: man toi (nuot cham, uu tien co dinh -50 nhu TonkUi.popup - o sanh listener cua layer
     * thang listener theo cay cua con), khung da + ni (9-slice), bien tieu de, nut X. Noi dung dat bang
     * toa do khung 889 qua p.at(x, y) -> toa do trong `p.box` (box o TAM khung, bat ra 0,9 -> 1).
     * `o.onEnd(start, end)`: cham nha tren man toi (khong trung nut nao) - bang luat dung de vuot trang.
     */
    function pop(layer, cfg, o) {
        o = o || {};
        var W = layer.W, H = layer.H, ox = (W - W0) / 2;
        var f = cfg.frame, fcx = f[0] + ox, fcy = f[1];
        var node = new cc.Node();
        layer.addChild(node, CardTable.Z_POPUP);
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, cfg.dim), W, H);
        node.addChild(scrim, 0);
        var box = new cc.Node();
        box.setPosition(fcx, fcy);
        node.addChild(box, 1);
        var fr = TonkUi.slice('gv_pop_frame', f[2], f[3], PX);
        box.addChild(fr, 0);
        var p = { node: node, box: box, ox: ox, W: W, H: H, layer: layer, cx: fcx, cy: fcy, fw: f[2], fh: f[3] };
        p.at = function (x, y) { return cc.p(x - f[0], y - f[1]); };
        p.abs = function (x, y) { return cc.p(x + ox, y); };
        p.put = function (key, x, y, z) { var q = p.at(x, y); return put(box, key, q.x, q.y, z || 2); };
        p.txt = function (s, size, x, y, so, z) { var q = p.at(x, y); return txt(box, s, size, q.x, q.y, so, z || 4); };
        if (cfg.title) p.put(cfg.title[0], cfg.title[1], cfg.title[2], 5);
        node._fixedLs = [];
        var t0 = null;
        var scrimL = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                if (TonkUi.gone(node)) { GinVegas.unlisten(scrimL); return false; }
                t0 = t.getLocation();
                return true;
            },
            onTouchEnded: function (t) { if (o.onEnd && t0) o.onEnd(t0, t.getLocation()); t0 = null; }
        });
        cc.eventManager.addListener(scrimL, -50);
        node._fixedLs.push(scrimL);
        var closed = false;
        p.close = function () {
            if (closed) return;
            closed = true;
            for (var i = 0; i < node._fixedLs.length; i++) GinVegas.unlisten(node._fixedLs[i]);
            node._fixedLs = [];
            node.removeFromParent(true);
            if (o.onClose) o.onClose();
        };
        p.isClosed = function () { return closed; };
        node.closePopup = p.close;
        node._onBack = function () { p.close(); };
        if (cfg.close) btn(p, { img: 'gv_pop_close', x: cfg.close[0], y: cfg.close[1], z: 6, cb: function () { p.close(); } });
        box.setScale(0.9);
        box.runAction(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()));
        if (TonkUi.popupsOnTop) TonkUi.popupsOnTop(layer, CardTable.Z_POPUP);
        return p;
    }

    /**
     * Nut trong popup (toa do khung 889): `img` = mot anh (nut X, mui ten, CLAIM nhiem vu) hoac `skin` = pill
     * 9-slice gv_ui_btn_* rong w x h, `label` chu Poppins, `ad` = huy hieu video do (gv_ui_video) ben phai chu.
     * Listener uu tien co dinh -60 (thang man toi -50), go cung popup. Tra node co setEnabled/setLabel.
     */
    function btn(p, o) {
        var q = p.at(o.x, o.y);
        var node = new cc.Node();
        node.setPosition(q.x, q.y);
        p.box.addChild(node, o.z || 4);
        var vis = new cc.Node();
        node.addChild(vis);
        var w, h, face;
        if (o.img) {
            face = V.img(o.img);
            w = V.IMG[o.img].w * PX; h = V.IMG[o.img].h * PX;
        } else {
            w = o.w; h = o.h;
            face = TonkUi.slice(o.skin, w, h, PX);
        }
        vis.addChild(face, 0);
        var lb = null;
        if (o.label) {
            lb = V.text(o.label, o.size || 24, { color: o.col || WHITE, shadowColor: o.shCol || SH_DARK });
            lb.setPosition(o.lx || 0, o.ly || 0);
            vis.addChild(lb, 2);
        }
        if (o.ad) put(vis, 'gv_ui_video', o.ad[0], o.ad[1], 3);
        var en = true;
        var lst = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                if (TonkUi.gone(node)) { GinVegas.unlisten(lst); return false; }
                for (var pa = node; pa; pa = pa.getParent()) if (!pa.isVisible()) return false;
                var l = node.convertToNodeSpace(t.getLocation());
                if (Math.abs(l.x) > w / 2 || Math.abs(l.y) > h / 2) return false;
                vis.setScale(0.93);
                return true;
            },
            onTouchEnded: function (t) {
                vis.setScale(1);
                var l = node.convertToNodeSpace(t.getLocation());
                if (Math.abs(l.x) <= w / 2 && Math.abs(l.y) <= h / 2 && o.cb) {
                    if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                    o.cb(en);
                }
            },
            onTouchCancelled: function () { vis.setScale(1); }
        });
        cc.eventManager.addListener(lst, -60);
        p.node._fixedLs.push(lst);
        node.setEnabled = function (v) { en = !!v; };
        node.setLabel = function (s) { if (lb) lb.setString(s); };
        node.face = face;
        node.lb = lb;
        return node;
    }

    /**
     * Chu nhieu mau, CAN TRAI, tu xuong dong theo maxW (do bang mot ccui.Text tam nhu TgKit.typeBlock).
     * segs = [{ t, c }]. Moi dong mot nhan cho moi doan cung mau. Tra ve chieu cao da dung.
     */
    function rich(parent, segs, size, maxW, x, yTop, o) {
        o = o || {};
        var font = o.bold ? V.FONT_B : V.FONT, lineH = size * (o.lh || 1.28);
        var probe = new ccui.Text('', font, size);
        var meas = function (s) { probe.setString(s); return probe.getContentSize().width; };
        var sp = Math.max(size * 0.27, meas('a a') - meas('aa'));   // contentSize lam tron -> dau cach hut
        var words = [], i, j;
        for (i = 0; i < segs.length; i++) {
            var ws = ('' + segs[i].t).split(' ');
            for (j = 0; j < ws.length; j++) {
                if (ws[j] === '') continue;
                var glue = (j === 0 && words.length > 0 && ('' + segs[i].t).charAt(0) !== ' ' &&
                            ('' + segs[i - 1].t).slice(-1) !== ' ');
                words.push({ t: ws[j], c: segs[i].c, w: meas(ws[j]), glue: glue });
            }
        }
        var lines = [[]], lw = 0;
        for (i = 0; i < words.length; i++) {
            var add = (lines[lines.length - 1].length && !words[i].glue ? sp : 0) + words[i].w;
            if (lw > 0 && lw + add > maxW && !words[i].glue) { lines.push([]); lw = 0; add = words[i].w; }
            lines[lines.length - 1].push(words[i]);
            lw += add;
        }
        if (o.dry) return lines.length * lineH;        // chi DO (xep trang luat), khong tao chu
        for (i = 0; i < lines.length; i++) {
            var ln = lines[i], cx = x, run = '', rc = null, rx = x;
            var flush = function () {
                if (!run) return;
                var t = V.text(run, size, { color: rc, bold: o.bold, ax: 0, shadowColor: o.shCol || SH_DARK });
                t.setPosition(rx, yTop - lineH * (i + 0.5));
                parent.addChild(t, o.z || 3);
                run = '';
            };
            for (j = 0; j < ln.length; j++) {
                var wd = ln[j], gap = (j > 0 && !wd.glue) ? sp : 0;
                if (run && (wd.c.r !== rc.r || wd.c.g !== rc.g || wd.c.b !== rc.b)) flush();
                if (!run) { rx = cx + gap; rc = wd.c; run = wd.t; }
                else run += (gap ? ' ' : '') + wd.t;
                cx += gap + wd.w;
            }
            flush();
        }
        return lines.length * lineH;
    }

    /* ---- "action" cho popup (05/11, anh: "Profile dien action nhu cac game khac", "Daily bonus chua dien action nhu
     * cac game khac" - luat 19, mau Pusoy PHARAOH / Poker FINAL TABLE): khung bung, o / hang hien LAN LUOT, so DEM LEN,
     * vet sang, o hom nay nhap sang. Moi action TAO + runAction cung khung (bay JSB action tao san roi hoan). ---------- */

    /** Khung popup bung vao manh hon (pop() chi 0,9 -> 1). */
    function bounce(p) {
        p.box.stopAllActions();
        p.box.setScale(0.6);
        p.box.runAction(cc.scaleTo(0.36, 1).easing(cc.easeBackOut()));
    }

    /** Bat cascade opacity ca cay (chu TonkUi.text = node + ccui.Text con; nut = node > vis > mat + chu). */
    function cascadeAll(n) {
        n.setCascadeOpacityEnabled(true);
        var k = n.getChildren();
        for (var i = 0; i < k.length; i++) cascadeAll(k[i]);
    }

    /** Node an + nho (`k0` lan co) roi bung ra dung co sau `d` giay; giu co / do mo luc goi. */
    function popIn(n, d, k0) {
        if (!n) return n;
        var sc = n.getScale(), op = n.getOpacity();
        cascadeAll(n);
        n.setScale(sc * (k0 || 0.5));
        n.setOpacity(0);
        n.runAction(cc.sequence(cc.delayTime(d), cc.spawn(cc.fadeTo(0.16, op), cc.scaleTo(0.32, sc).easing(cc.easeBackOut()))));
        return n;
    }

    /** Nhun len xuong mai mai (bien do `a` diem), bat dau sau `d` giay. */
    function bob(n, d, a) {
        if (!n) return;
        n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.9, 0, a || 2.2).easing(cc.easeSineInOut()),
                                                     cc.moveBy(0.9, 0, -(a || 2.2)).easing(cc.easeSineInOut()))));
        })));
    }

    /** Phong to / thu nho nhe quanh co goc `sc` mai mai (nut can bam, o hom nay), bat dau sau `d` giay. */
    function pulse(n, sc, d, k, t) {
        if (!n) return;
        n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(t || 0.7, sc * (k || 1.05)).easing(cc.easeSineInOut()),
                                                     cc.scaleTo(t || 0.7, sc).easing(cc.easeSineInOut()))));
        })));
    }

    /** Quang vang (qua cau Codex fx/orb, cong sang) w x h diem tho nhip mai mai sau `d` giay. */
    function glowAt(parent, x, y, w, h, z, d, lo, hi) {
        var ow = V.IMG.gv_fx_orb.w * PX, g = V.fx.additive(V.img('gv_fx_orb')), b = g.getScale();
        g.setPosition(x, y);
        g.setScaleX(b * w / ow);
        g.setScaleY(b * h / ow);
        g.setColor(cc.color(255, 214, 120));
        g.setOpacity(0);
        parent.addChild(g, z);
        g.runAction(cc.sequence(cc.delayTime(d), cc.fadeTo(0.3, hi || 210), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, lo || 90).easing(cc.easeSineInOut()),
                                                     cc.fadeTo(0.8, hi || 210).easing(cc.easeSineInOut()))));
        })));
        return g;
    }

    /** Ban sao CONG SANG cua sprite gv_* `key` tai (x, y) nhap nhay lo..hi - "o hom nay nhap sang", "vong sang". */
    function glowCopy(parent, key, x, y, z, lo, hi, sec, delay) {
        var g = V.fx.additive(V.img(key));
        g.setPosition(x, y);
        g.setOpacity(0);
        parent.addChild(g, z);
        g.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(sec, hi).easing(cc.easeSineInOut()),
                                                     cc.fadeTo(sec, lo).easing(cc.easeSineInOut()))));
        })));
        return g;
    }

    /**
     * So dem len: chuoi `str` dang "[+-]so[duoi]" (vd "+27", "56%", "12,450") chay tu 0 toi so that trong `dur` giay
     * sau `d` giay (cham dan ve cuoi); `set(chuoi)` dat chu. Khong co so thi dat thang.
     */
    function countUp(host, str, dur, d, set, done) {
        var m = /^([+-]?)([\d,]+)(.*)$/.exec(str || '');
        if (!m) { set(str); if (done) done(); return; }
        var to = parseInt(m[2].replace(/,/g, ''), 10) || 0, n = 22, acts = [cc.delayTime(d)], i;
        var fmt = function (v) { return (v === 0 && m[1] === '+' ? '' : m[1]) + (m[2].indexOf(',') >= 0 || to >= 1000 ? commas(v) : v) + m[3]; };
        set(fmt(0));
        for (i = 1; i <= n; i++) {
            (function (t) {
                acts.push(cc.callFunc(function () { set(t >= 1 ? str : fmt(Math.round(to * (1 - (1 - t) * (1 - t))))); }));
                acts.push(cc.delayTime(dur / n));
            })(i / n);
        }
        acts.push(cc.callFunc(function () { set(str); if (done) done(); }));
        host.runAction(cc.sequence(acts));
    }

    /* ---- DAILY BONUS (g9_daily) ---------------------------------------- */
    var DL = {
        x1: 185.2, step: 81.0, cardY: 259.0, todayDy: 2.0, x7: 690.1, y7: 259.8,
        coin: [null, ['gv_pop_dl_c2', -0.8, -5.8], ['gv_pop_dl_c2', -1.4, -5.8], ['gv_pop_dl_c3', -0.8, -10.2],
               ['gv_pop_dl_c4', -1.4, -5.5], ['gv_pop_dl_c5', 0.6, -4.7], ['gv_pop_dl_c6', 0.1, -1.2]],
        chest: [688.9, 265.6], check: [4.6, -6.7],
        dayY: 311.9, dayTodayY: 314.8, day7Y: 318.0, amtY: 213.8, amt7Y: 210.4,
        line: [444.2, 163.8], claim: [326.1, 116.9, 200, 45], claimT: [0.6, 0.7],
        vid: [557.0, 116.9, 217, 45], vidT: [-18.9, 0.4], vidB: [64.1, -4.5],
        done: [444.2, 116.9, 250, 45], doneT: [0, 0.7], gotSize: 14.5
    };

    /** 03/11 (anh: "sua logic bam btn daily ngoai sanh luon hien gui nay, co trang thai ro rang tren gui"). */
    V.lobby._tapDaily = function () { this._dailyPopup(); };
    /**
     * 09/11 (anh: "khi xem video nhan free coin o sanh, thay co tooltips nho cong coin bay giua man hinh, day la tooltips cu,
     * bo o game nay va cac game bai khac"): FREE COINS = TgLobby._tapVideo (TgKit chung) BO dong toast '+N COINS' - chi con
     * xu bay to ve vi + tieng coin. Bao loi (BACK TOMORROW / NO VIDEO RIGHT NOW) giu nguyen.
     */
    V.lobby._tapVideo = function () {
        var self = this;
        if (this._adUsedToday() >= CardLobby.AD_MAX_DAY) { this.toast('BACK TOMORROW'); return; }
        CardAds.reward('card_lobby', function (ok) {
            if (!ok) { self.toast('NO VIDEO RIGHT NOW'); return; }
            CardProfile.addCoins(CardLobby.AD_REWARD);
            self._noteAdUsed();
            CardProfile.flush();
            var b = self._btVideo;
            self._flyCoins(b ? b.cx : self.W / 2, b ? b.cy : self.H / 2, 6, function () { self._sync(); });
        });
    };

    /** 03/11 khuya: xu bay Vegas (to, bung + bay cong, vi nay moi dong) - xem GinVegas.flyCoins. */
    V.lobby._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        V.flyCoins(this, fromX, fromY, count, this._coinXY, onLand, function () {
            if (self._coinTag && self._coinTag.bump) self._coinTag.bump();
        });
    };

    /** Gio con lai toi nua dem GIO MAY (CardProfile.today doi ngay luc do) - "05:12:33". */
    function untilMidnight() {
        var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
        var two = function (v) { return (v < 10 ? '0' : '') + v; };
        return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
    }

    /*
     * 05/11 (anh: "Daily bonus chua dien action nhu cac game khac"): khung bung; 7 o hien LAN LUOT (o -> xu -> chu); dau
     * tich DA NHAN bat ra + sao; xu chua nhan nhun nhe; o HOM NAY: quang vang tho sau o + ban sao cong sang cua o NHAP
     * SANG + o nhip + vet sang MANH quet trong long o (fx.shine, cat theo khung - bai hoc Pusoy Dos) + sao lap lanh;
     * CLAIM bung vao, nhip + vet sang chay qua mat nut; nhan thuong: xu Vegas bay to ve vi, vi DEM LEN (_coinTag.set).
     * Long o (do tren anh): o thuong / TODAY 72 x 130 diem, o 7: 104 x 134; nut 200 x 45 -> long 192 x 37.
     */
    var DLX = { t0: 0.14, step: 0.07, today: [70, 128, 6], day7: [104, 134, 7], claimIn: [192, 37] };

    V.lobby._gvDayFx = function (p, i, tile, art, ck, l1, l2, today, got) {
        var d0 = DLX.t0 + (i - 1) * DLX.step, big = (i === 7), ts = tile.getScale(), tp = tile.getPosition();
        popIn(tile, d0, 0.55);
        popIn(art, d0 + 0.05, 0.3);
        popIn(l1, d0 + 0.07, 0.5);
        popIn(l2, d0 + 0.09, 0.5);
        if (ck) {
            popIn(ck, d0 + 0.34, 0.15);
            var cq = ck.getPosition();
            V.fx.stars(p.box, cq.x, cq.y, 7, 5, 34, d0 + 0.36, 0.45);
        }
        if (!got) bob(art, d0 + 0.45 + (i % 3) * 0.2, big ? 2.6 : 2);
        if (big && !got && !today) V.fx.twinkle(p.box, tp.x, tp.y + 2, 110, 110, 6, 0.55, 0, 0.5, d0 + 0.4);
        if (!today) return;
        var c = big ? DLX.day7 : DLX.today;
        glowAt(p.box, tp.x, tp.y, c[0] * 1.7, c[1] * 1.35, 1, d0 + 0.2, 60, 170);
        glowCopy(p.box, big ? 'gv_pop_dl_card7' : 'gv_pop_dl_today', tp.x, tp.y, 3, 0, 120, 0.7, d0 + 0.35);
        pulse(tile, ts, d0 + 0.5, 1.03, 0.75);
        V.fx.shine(p.box, tp.x, tp.y, c[0], c[1], c[2], 4, d0 + 0.6, 2.8, { peak: 130, dur: 0.95, wk: 0.8 });
        V.fx.twinkle(p.box, tp.x, tp.y + 4, c[0] * 1.1, c[1] * 0.95, 6, 0.32, 0, 0.5, d0 + 0.4);
    };

    V.lobby._dailyPopup = function () {
        var self = this, i;
        if (this._dailyPop) return;
        var close = function () { self._dailyPop = null; };
        var p = pop(this, PG.daily, { onClose: close });
        this._dailyPop = p;
        bounce(p);
        var d = CardProfile.checkinInfo(), can = CardProfile.canCheckin();
        // Chua nhan: o sap nhan (TODAY) = chuoi + 1. DA NHAN hom nay: o TODAY = o vua nhan (danh dau CLAIMED).
        var streak = can ? ((d.day === CardProfile.today() - 1) ? d.streak + 1 : 1) : (d.streak || 1);
        if (streak > 7) streak = 1;
        var R = CardProfile.CHECKIN_REWARD;
        var DIM = cc.color(150, 150, 150);
        var cur = { x: DL.x1, y: DL.cardY };
        for (i = 1; i <= 7; i++) {
            var got = can ? (i < streak) : (i <= streak), today = (i === streak);
            var x = (i === 7) ? DL.x7 : DL.x1 + DL.step * (i - 1);
            var card, ck = null;
            if (i === 7) card = p.put('gv_pop_dl_card7', DL.x7, DL.y7, today ? 3 : 2);
            else if (today) card = p.put('gv_pop_dl_today', x - 0.3, DL.cardY + DL.todayDy, 3);
            else card = p.put('gv_pop_dl_card', x, DL.cardY, 2);
            var art;
            if (i === 7) art = p.put('gv_pop_dl_chest', DL.chest[0], DL.chest[1], 4);
            else art = p.put(DL.coin[i][0], x + DL.coin[i][1], DL.cardY + DL.coin[i][2], 4);
            if (got) {
                art.setColor(DIM);
                if (!today) card.setColor(DIM);       // o hom nay da nhan: giu khung TODAY sang, chi mo xu
                ck = p.put('gv_pop_dl_check', x + DL.check[0], DL.cardY + DL.check[1], 6);
            }
            var dcol = today ? cc.color(252, 246, 228) : got ? cc.color(219, 192, 156) : cc.color(247, 235, 205);
            var acol = today ? cc.color(255, 246, 205) : got ? cc.color(196, 174, 138) : cc.color(250, 236, 180);
            var dy = (i === 7) ? DL.day7Y : today ? DL.dayTodayY : DL.dayY;
            var l1 = p.txt('DAY ' + i, (i === 7) ? 19 : 16, x, dy, { color: dcol }, 5), l2;
            if (today && got) l2 = p.txt('CLAIMED', DL.gotSize, x, (i === 7) ? DL.amt7Y : DL.amtY, { color: cc.color(150, 238, 140) }, 5);
            else l2 = p.txt('+' + R[i - 1], (i === 7) ? 25 : 20.5, x, (i === 7) ? DL.amt7Y : DL.amtY, { color: acol }, 5);
            if (today) cur = { x: x, y: DL.cardY };
            this._gvDayFx(p, i, card, art, ck, l1, l2, today, got);
        }
        if (!can) {
            // DA NHAN: dong chu dem nguoc toi ngay sau + mot nut CLAIMED mo (bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var line = p.txt('', 21, DL.line[0], DL.line[1], { color: cc.color(247, 232, 199) });
            var tick = function () {
                if (p.isClosed()) return;
                var u = untilMidnight();
                line.setString('CLAIMED TODAY - DAY ' + nx + ' (+' + R[nx - 1] + ') IN ' + u.txt);
                if (u.s <= 0 || CardProfile.canCheckin()) {
                    p.close();
                    if (self._syncDaily) self._syncDaily();
                    self._dailyPopup();
                }
            };
            tick();
            line.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
            popIn(line, 0.62, 0.6);
            var b = btn(p, { skin: 'gv_ui_btn_green', x: DL.done[0], y: DL.done[1], w: DL.done[2], h: DL.done[3],
                             label: 'CLAIMED', size: 29, lx: DL.doneT[0], ly: DL.doneT[1], shCol: cc.color(30, 30, 30),
                             cb: function () { p.close(); } });
            b.face.setColor(cc.color(120, 120, 120));
            popIn(b, 0.75, 0.4);
            return;
        }
        popIn(p.txt('COME BACK EVERY DAY - DAY 7 GIVES +' + R[6], 21, DL.line[0], DL.line[1], { color: cc.color(247, 232, 199) }), 0.62, 0.6);
        var at = p.abs(cur.x, cur.y);
        var done = function (mul) {
            if (!CardProfile.canCheckin()) return;
            var r = CardProfile.checkin();
            if (mul > 1) CardProfile.addCoins(r.reward * (mul - 1));
            CardProfile.flush();
            self.toast('DAY ' + r.streak + '  +' + (r.reward * mul));
            if (self._syncDaily) self._syncDaily();
            self._flyCoins(at.x, at.y, Math.min(10, 4 + Math.round(r.reward * mul / 40)), function () { self._sync(); });
        };
        var cb = btn(p, { skin: 'gv_ui_btn_green', x: DL.claim[0], y: DL.claim[1], w: DL.claim[2], h: DL.claim[3],
                          label: 'CLAIM', size: 31, lx: DL.claimT[0], ly: DL.claimT[1], shCol: cc.color(10, 60, 16),
                          cb: function () { p._claim(); } });
        p._claim = function () { p.close(); done(1); };     // (harness bam CLAIM qua day)
        // vet sang chay qua MAT nut (giua mat nut z 0 va chu z 2), cat trong long vien nut
        V.fx.shine(cb.face.getParent(), 0, 0, DLX.claimIn[0], DLX.claimIn[1], DLX.claimIn[1] / 2, 1, 1.25, 2.6,
                   { peak: 170, dur: 0.8, len: 1.5, wk: 0.7 });
        var cs = cb.getScale();       // co goc TRUOC popIn (popIn dat co nho ngay)
        popIn(cb, 0.75, 0.4);
        pulse(cb, cs, 1.2, 1.05, 0.65);
        var vb = btn(p, { skin: 'gv_ui_btn_orange', x: DL.vid[0], y: DL.vid[1], w: DL.vid[2], h: DL.vid[3],
                          label: 'x2 VIDEO', size: 27.5, lx: DL.vidT[0], ly: DL.vidT[1], ad: DL.vidB, shCol: cc.color(90, 40, 0),
                          cb: function () {
                              p.close();
                              CardAds.reward('card_daily_x2', function (ok) {
                                  if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                                  done(2);
                              });
                          } });
        popIn(vb, 0.82, 0.4);
    };

    /* ---- DAILY MISSIONS (g9_missions) ----------------------------------- */
    var MS = {
        // 03/11 chieu (anh, man Pusoy: "text 2 dong trong bi kich va de mep, nen de progress thap xuong" - lam ca Gin):
        // thanh + so ha 4,1 du (mockup -12,4); ten 2 dong co <= 15, cum can giua tai ry + name2, hai dong cach
        // name2Gap x co -> long hang (+35 .. -34,4 du) chia deu ~6 du tren chu / duoi thanh; ten 1 dong nameDy.
        rows: [301.5, 219.9, 138.6], rowX: 446.2, icon: [206.0, -2.0], nameX: 261.6, nameDy: 17.4, nameW: 192,
        name2: 15.4, name2Gap: 1.0,
        bar: [353.6, -16.5, 194.4], barT: [353.9, -15.7], coins: [492.5, -0.6],
        // mo popup: thanh chay 0 -> tien do trong fillT s, hang dau tre fillD s, moi hang sau tre them fillStep s
        fillT: 0.75, fillD: 0.22, fillStep: 0.14,
        amt: [555.6, 12.7], amtC: [558.2, -10.4], btnX: 671.5, claimT: [673.3, 1.2],
        sub: [447.6, 359.7], close: [444.0, 69.2, 205, 48], closeT: [0.4, 3.1]
    };
    var MS_ICON = { win: 'gv_pop_ms_i_win', hand: 'gv_pop_ms_i_two', games: 'gv_pop_ms_i_fan', video: 'gv_lb_d_video' };

    /**
     * Ten nhiem vu trong o chu tren thanh tien do (MS.nameW). Ten mau mockup ngan ("WIN 2 HANDS") nhung
     * ten that dai ("PLAY 3 DIFFERENT CARD GAMES TODAY"): mot dong co 21 -> 17, khong vua thi HAI dong
     * can bang co 15 -> 14 (giua cum = MS.name2) - doi co chu that, khong ep ngang. Tra ve dong 1, dong 2 = .l2.
     */
    function msName(p, s, ry, col) {
        var probe = new ccui.Text('', V.FONT, 20), sz, k, best, i;
        var wOf = function (t, size) { probe.setString(t); return probe.getContentSize().width * size / 20; };
        var one = [21, 19, 17];
        for (k = 0; k < one.length; k++) {
            if (wOf(s, one[k]) <= MS.nameW) return p.txt(s, one[k], MS.nameX, ry + MS.nameDy, { color: col, ax: 0 }, 4);
        }
        var ws = s.split(' ');
        for (i = 1; i < ws.length; i++) {
            var l1 = ws.slice(0, i).join(' '), l2 = ws.slice(i).join(' ');
            var m = Math.max(wOf(l1, 1), wOf(l2, 1));
            if (!best || m < best.m) best = { m: m, a: l1, b: l2 };
        }
        if (!best) best = { m: wOf(s, 1), a: s, b: '' };
        sz = 14;
        var two = [15, 14];
        for (k = 0; k < two.length; k++) if (best.m * two[k] <= MS.nameW) { sz = two[k]; break; }
        var g2 = sz * MS.name2Gap / 2;
        var t1 = p.txt(best.a, sz, MS.nameX, ry + MS.name2 + g2, { color: col, ax: 0 }, 4);
        if (best.b) t1.l2 = p.txt(best.b, sz, MS.nameX, ry + MS.name2 - g2, { color: col, ax: 0 }, 4);
        return t1;
    }

    /**
     * Thanh tien do CHUAN (03/11 chieu, anh: "dung progress chuan de khi o giua tien trinh van la mat cat thang dung,
     * chua bo tron"): 3 LOP Codex cung tam - ranh toi < ruot xanh (cc.ProgressTimer kieu THANH, giua chung la mat cat
     * doc) < vien vang RONG ruot de len tren che mep ranh / ruot. (03/11 toi: truoc ruot la nguyen anh thanh day co vien
     * rieng, lech vien ranh 1-2 px - "phan dat duoc dang de khong khop slot progress".)
     */
    function msBar(parent, x, y) {
        put(parent, 'gv_pop_ms_track', x, y, 0);
        put(parent, 'gv_pop_ms_rim', x, y, 2);
        var pt = new cc.ProgressTimer(TonkUi.sprite('gv_pop_ms_fill'));
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setScale(PX);
        pt.setPosition(x, y);
        pt.setPercentage(0);
        parent.addChild(pt, 1);
        return pt;
    }

    V.lobby._openMissions = function () {
        var self = this, i;
        if (this._missPop) return;
        var p = pop(this, PG.miss, { onClose: function () { self._missPop = null; self._sync(); } });
        this._missPop = p;
        p.txt('REWARD GOES TO THIS GAME - NEW MISSIONS EVERY DAY.', 17.5, MS.sub[0], MS.sub[1], { color: cc.color(246, 236, 208) });
        var list = CardProfile.missions();
        var GOLDC = cc.color(248, 231, 155);
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = MS.rows[idx];
                p.put('gv_pop_ms_row', MS.rowX, ry, 1);
                var ik = MS_ICON[q.kind] || 'gv_pop_ms_i_two';
                var ic = p.put(ik, MS.icon[0], ry + MS.icon[1], 3);
                if (ik === 'gv_lb_d_video') ic.setScale(PX * 0.8);
                var nm = msName(p, TgLobby.missionText(q), ry, q.claimed ? cc.color(199, 195, 189) : cc.color(247, 243, 238));
                var row = new cc.Node();
                p.box.addChild(row, 3);
                // anim = lan MO popup (03/11 chieu, anh: "mo gui nen them action chay tien do ... lam cho gin"): thanh chay
                // 0 -> tien do, hang sau tre hon hang truoc; so "x / y" dem theo thanh (nay nhe moi lan tang). Dung lai
                // sau CLAIM = trang thai cuoi, khong chay lai.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = p.at(MS.bar[0], ry + MS.bar[1]);
                    var pt = msBar(row, bq.x, bq.y);
                    var tq = p.at(MS.barT[0], ry + MS.barT[1]);
                    var lb = txt(row, '', 18.5, tq.x, tq.y, { color: WHITE }, 3);
                    var show = function (n) { lb.setString(n + ' / ' + q.need); };
                    if (!anim || got <= 0) {
                        pt.setPercentage(pct);
                        show(got);
                    } else {
                        show(0);
                        var shown = 0;
                        var tick = function () {
                            var n = Math.min(got, Math.floor(pt.getPercentage() / 100 * need + 1e-4));
                            if (n !== shown) {
                                shown = n;
                                show(n);
                                lb.stopAllActions();
                                lb.setScale(1);
                                lb.runAction(cc.sequence(cc.scaleTo(0.07, 1.2), cc.scaleTo(0.13, 1)));
                            }
                            if (n >= got) pt.unschedule(tick);
                        };
                        // lich dat tren chinh ProgressTimer -> CLAIM giua chung (removeAllChildren) huy luon, khong goi node chet
                        pt.schedule(tick, 0);
                        pt.runAction(cc.sequence(cc.delayTime(MS.fillD + idx * MS.fillStep),
                                                 cc.progressFromTo(MS.fillT, 0, pct).easing(cc.easeSineOut())));
                    }
                    var cq = p.at(MS.coins[0], ry + MS.coins[1]);
                    put(row, 'gv_pop_ms_coins', cq.x, cq.y, 2);
                    var aq = p.at(MS.amt[0], ry + MS.amt[1]);
                    txt(row, '+' + q.reward, 24, aq.x, aq.y, { color: GOLDC }, 3);
                    aq = p.at(MS.amtC[0], ry + MS.amtC[1]);
                    txt(row, 'COINS', 19.5, aq.x, aq.y, { color: GOLDC }, 3);
                    if (q.claimed) {
                        var dq = p.at(MS.btnX, ry - 0.6);
                        var tk = put(row, 'gv_pop_ms_done', dq.x, dq.y, 3);
                        var s0 = tk.getScale();
                        tk.setScale(s0 * 0.2);
                        tk.runAction(cc.sequence(cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, s0)));
                    }
                };
                build(true);
                if (q.claimed) return;
                var b = btn(p, { img: q.got >= q.need ? 'gv_pop_ms_claim' : 'gv_pop_ms_claim_off', x: MS.btnX, y: ry - 1.2,
                                 label: 'CLAIM', size: 23.5, lx: MS.claimT[0] - MS.btnX, ly: MS.claimT[1] + 1.2,
                                 col: q.got >= q.need ? WHITE : cc.color(206, 206, 206),
                                 shCol: q.got >= q.need ? cc.color(10, 60, 16) : cc.color(40, 40, 40),
                                 cb: function () {
                                     if (q.claimed) return;
                                     var got = CardProfile.missionClaim(idx);
                                     if (!got) { self.toast('NOT DONE YET'); return; }
                                     self.toast('+' + got + ' COINS');
                                     b.setVisible(false);
                                     // (truoc 03/11 `nm` chua khai bao -> ReferenceError giua CLAIM: mat build + bay xu)
                                     nm.setColor(cc.color(199, 195, 189));
                                     if (nm.l2) nm.l2.setColor(cc.color(199, 195, 189));
                                     build();
                                     var a = p.abs(MS.btnX, ry);
                                     self._flyCoins(a.x, a.y, Math.min(10, 4 + Math.round(got / 40)), function () { self._sync(); });
                                 } });
            })(list[i], i);
        }
        btn(p, { skin: 'gv_ui_btn_blue', x: MS.close[0], y: MS.close[1], w: MS.close[2], h: MS.close[3],
                 label: 'CLOSE', size: 27, lx: MS.closeT[0], ly: MS.closeT[1], shCol: cc.color(8, 22, 60),
                 cb: function () { p.close(); } });
    };

    /* ---- BANKRUPT SUPPORT (g9_bankrupt) ---------------------------------- */
    var BK = {
        panel: [443.9, 264.5], amt: [444.4, 215.9], line: [444.4, 157.4],
        claim: [334.5, 113.1, 197, 49], claimT: [1.1, 1.2], vid: [549.8, 113.1, 208, 49], vidT: [-19.1, 1.5], vidB: [65.1, 0.3]
    };

    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        var p = pop(this, PG.bk, { onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        p.put('gv_pop_bk_panel', BK.panel[0], BK.panel[1], 1);
        p.txt('+' + TgKit.SUPPORT_COINS, 44, BK.amt[0], BK.amt[1], { color: cc.color(255, 222, 110), shadowColor: cc.color(90, 46, 0) }, 4);
        p.txt('ONCE A DAY - GET BACK IN THE GAME', 20.5, BK.line[0], BK.line[1], { color: cc.color(247, 232, 199) });
        var at = p.abs(BK.panel[0], BK.panel[1]);
        var done = function (mul) {
            if (CardProfile.supportClaimed()) return;
            CardProfile.noteSupport();
            CardProfile.addCoins(TgKit.SUPPORT_COINS * mul);
            CardProfile.flush();
            self.toast('+' + (TgKit.SUPPORT_COINS * mul) + ' COINS');
            self._flyCoins(at.x, at.y, Math.min(10, 6 + 2 * mul), function () { self._sync(); });
        };
        btn(p, { skin: 'gv_ui_btn_green', x: BK.claim[0], y: BK.claim[1], w: BK.claim[2], h: BK.claim[3],
                 label: 'CLAIM', size: 30, lx: BK.claimT[0], ly: BK.claimT[1], shCol: cc.color(10, 60, 16),
                 cb: function () { p.close(); done(1); } });
        btn(p, { skin: 'gv_ui_btn_orange', x: BK.vid[0], y: BK.vid[1], w: BK.vid[2], h: BK.vid[3],
                 label: 'x2 VIDEO', size: 26.5, lx: BK.vidT[0], ly: BK.vidT[1], ad: BK.vidB, shCol: cc.color(90, 40, 0),
                 cb: function () {
                     p.close();
                     CardAds.reward('card_support_x2', function (ok) {
                         if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                         done(2);
                     });
                 } });
    };

    /* ---- NOT ENOUGH COINS (10/11) --------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay. Khung = BANKRUPT SUPPORT (PG.bk), bang ten = plaque OUT OF COINS trong ban
     * (gv_ig_plaque_broke, trong) + chu Poppins vang 'NOT ENOUGH COINS'; ben trai vi RONG (gv_ig_purse - nhu OUT OF COINS trong ban) tren
     * chum tia xoay + quang vang, bung vao roi lac nhe; hai dong TABLE NEEDS / YOU HAVE (so dem len, so cua minh DO), dong
     * goi y (con thieu bao nhieu | het duong: dem nguoc toi qua moi) + 1-2 nut o.acts (choi ban re hon / daily / ho tro /
     * video / CLOSE). Bam nut: dong popup TRUOC roi act.run(x, y) - video thi xu bay tu nut.
     */
    // 10/11 (anh: "ghep popup phai that khop voi demo"): toa do / co do tren demo Codex (gen/ne_demo/demo_gin.png) bang khop mau;
    // nut doi xung quanh tam khung; ty = do chu so voi TAM MAT nut (btn_center.py ~0); video = [chu + huy hieu] mot cum can giua
    var NE = {
        title: [444.4, 389.5], titleW: 367, titleSize: 29, titleTY: -2.5, titlePad: 84,
        // art = TAM PHAN NHIN THAY cua vi (anh 448 x 235 px, vi chiem cot 50..344 -> tam anh lech phai artDX du o co artW)
        // glow = tam anh quang so voi tam anh vi, px anh vi goc (y len); anh quang = nua co px vi; halo = quang loang rong (orb)
        art: [317.8, 270.0], artW: 241.5, artDX: 14.6, artCut: 4, glow: [-26.5, 16.0], glowK: 1.07, halo: [236, 186],
        r1: 303.4, r2: 252.6, labX: 544.0, labSize: 21.5, labW: 140, coinX: 569.5, coin: 29.7, valX: 596.5, valSize: 37, valW: 90,
        line: [444.3, 184.2], lineSize: 26, lineW: 440,
        one: [443.7, 123.6, 250], two: [[336.8, 123.6, 198], [552.4, 123.6, 198]], btnH: 61, btnSize: 26, btnPad: 18,
        // ty o co 21; chu to hon thi muc chu cao dan (lam tron advance / asc) -> tru tyK moi don vi co
        ty: { pos: -0.2, neu: -0.15, vid: -0.4 }, tyK: 0.12,
        // huy hieu video gv_ui_video: phan nhin thay 33,9 du (tam lech trai 0,28 du) o co 1 -> phong vidK; khe chu - huy hieu vidGap;
        // hop chu rong hon net chu ~vidPad x co moi ben (side bearing)
        vidK: 1.1, vidVis: 33.9, vidOff: -0.28, vidGap: 6, vidBY: 0, vidPad: 0.05
    };
    var NE_GOLD = cc.color(255, 222, 110), NE_TITLE = cc.color(255, 206, 84);
    var NE_KIND = {
        pos: { skin: 'gv_ui_btn_green', sh: cc.color(10, 60, 16) },
        neu: { skin: 'gv_ui_btn_blue', sh: cc.color(8, 22, 60) },
        vid: { skin: 'gv_ui_btn_orange', sh: cc.color(90, 40, 0) }
    };

    /** Dat chu `s` co `size`; rong qua maxW thi ha co (toi size x minK), van qua nua thi thu nho ca nhan. */
    function fitW(lb, s, size, maxW, minK) {
        setT(lb, s);
        lb.setFontSize(size);
        var w = lb.getContentSize().width;
        if (w <= maxW) return lb;
        lb.setFontSize(Math.max(size * (minK || 0.6), Math.floor(size * maxW / w * 2) / 2));
        w = lb.getContentSize().width;
        if (w > maxW) lb.setScale(maxW / w);
        return lb;
    }

    /** Co chu Poppins ExtraBold de `s` vua maxW (do bang ccui.Text tam nhu msName), toi da `size`. */
    function fitSize(s, size, maxW) {
        var probe = new ccui.Text(s, V.FONT, 20), w = probe.getContentSize().width;
        return (w * size / 20 <= maxW) ? size : Math.max(size * 0.6, Math.floor(20 * maxW / w * 2) / 2);
    }

    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var p = pop(this, { frame: PG.bk.frame, close: PG.bk.close, dim: PG.bk.dim }, { onClose: function () { self._nePop = null; } });
        this._nePop = p;
        bounce(p);
        // bang ten: plaque OUT OF COINS trong ban (trong) + chu vang - rong them neu chu dai
        var tq = p.at(NE.title[0], NE.title[1]);
        var tso = { ty: NE.titleTY, shadowColor: cc.color(40, 20, 0) };
        var plq = V.plaque('gv_ig_plaque_broke', NE.titleW, 'NOT ENOUGH COINS', NE.titleSize, NE_TITLE, tso);
        var tw = plq.lb.getContentSize().width + NE.titlePad;
        if (tw > NE.titleW) plq = V.plaque('gv_ig_plaque_broke', tw, 'NOT ENOUGH COINS', NE.titleSize, NE_TITLE, tso);
        plq.setPosition(tq.x, tq.y);
        p.box.addChild(plq, 5);
        // vi rong: quang VANG AM om sat dang vi (anh Codex gv_pop_ne_glow, pha thuong - cong tren ni xanh thanh xanh nhat),
        // tho nhe; vi bung vao roi lac nhe (rong tui)
        if (TonkUi.IMG.gv_ig_purse) {
            var q = p.at(NE.art[0], NE.art[1]), ak = NE.artW / V.IMG.gv_ig_purse.w;
            var ac = cc.p(q.x + NE.artDX, q.y - NE.artCut * ak / 2);
            var hl = V.img('gv_fx_orb'), hb = hl.getScale(), ow = V.IMG.gv_fx_orb.w * PX;
            hl.setPosition(q.x, q.y + 4);
            hl.setScaleX(hb * NE.halo[0] / ow);
            hl.setScaleY(hb * NE.halo[1] / ow);
            hl.setColor(cc.color(255, 206, 70));
            hl.setOpacity(0);
            p.box.addChild(hl, 1);
            hl.runAction(cc.sequence(cc.delayTime(0.15), cc.fadeTo(0.35, 175)));
            var art = V.img('gv_ig_purse'), aw = V.IMG.gv_ig_purse.w, ah = V.IMG.gv_ig_purse.h;
            // 4 hang px tren cung cua anh la vet quang bi cat cham mep -> bo qua (setTextureRect, khong ve lai)
            art.setTextureRect(cc.rect(0, NE.artCut, aw, ah - NE.artCut));
            art.setScale(ak);
            art.setPosition(ac.x, ac.y);
            p.box.addChild(art, 2);
            // quang om dang vi = CON cua vi (z -1, ve truoc vi) -> bung / lac cung vi; 1 px quang = 2 px vi, phong glowK cho quang loang ra
            var gl = V.img('gv_pop_ne_glow');
            gl.setScale(2 * NE.glowK);
            gl.setPosition(aw / 2 + NE.glow[0], (ah - NE.artCut) / 2 + NE.glow[1]);
            gl.setOpacity(0);
            art.addChild(gl, -1);
            gl.runAction(cc.sequence(cc.delayTime(0.15), cc.fadeTo(0.3, 255), cc.callFunc(function () {
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 200).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.9, 255).easing(cc.easeSineInOut()))));
            })));
            popIn(art, 0.12, 0.45);
            art.runAction(cc.sequence(cc.delayTime(0.62), cc.rotateTo(0.09, -6), cc.rotateTo(0.12, 5), cc.rotateTo(0.1, -3),
                                      cc.rotateTo(0.08, 1.5), cc.rotateTo(0.07, 0)));
            V.fx.twinkle(p.box, q.x, q.y + 8, 184, 119, 3, 0.5, 0, 0.45, 0.7);
        }
        // hai dong so: nhan (phai) | dong xu | so (trai) - so dem len, YOU HAVE do
        var rows = [['TABLE NEEDS', o.need, NE_GOLD, cc.color(90, 46, 0)], ['YOU HAVE', o.have, NE_RED, cc.color(50, 6, 4)]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, gq = p.at(NE.coinX, ry);
            var gr = new cc.Node();
            gr.setPosition(gq.x, gq.y);
            p.box.addChild(gr, 3);
            var lb = txt(gr, '', NE.labSize, NE.labX - NE.coinX, 0, { color: WHITE, ax: 1 }, 2);
            fitW(lb, rows[k][0], NE.labSize, NE.labW, 0.7);
            var cn = put(gr, 'gv_fx_coin', 0, 0, 1);
            cn.setScale(NE.coin / V.IMG.gv_fx_coin.w);
            var vl = txt(gr, '0', NE.valSize, NE.valX - NE.coinX, 0, { color: rows[k][2], ax: 0, shadowColor: rows[k][3] }, 2);
            popIn(gr, 0.22 + 0.12 * k, 0.6);
            (function (vl, str, d) {
                countUp(vl, str, 0.5, d, function (v) { fitW(vl, v, NE.valSize, NE.valW, 0.7); });
            })(vl, commas(rows[k][1]), 0.4 + 0.12 * k);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.lineSize, NE.line[0], NE.line[1], { color: WHITE }, 4);
        if (o.line) {
            fitW(ln, o.line, NE.lineSize, NE.lineW, 0.7);
        } else {
            var tick = function () {
                if (p.isClosed()) return;
                fitW(ln, o.waitLine(), NE.lineSize, NE.lineW, 0.7);
            };
            tick();
            ln.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
        }
        popIn(ln, 0.5, 0.9);
        // nut: nut dau (khong phai video) = xanh la tho + vet sang; nut thu hai / CLOSE = xanh duong; video = cam + huy hieu
        var acts = o.acts.slice(0, 2), big = false;
        for (k = 0; k < acts.length; k++) {
            (function (a, B, d) {
                var kind = a.ad ? 'vid' : (a.id === 'wait' || big) ? 'neu' : 'pos';
                if (kind === 'pos') big = true;
                var K = NE_KIND[kind], w = B[2], h = NE.btnH, vid = (kind === 'vid'), bw = NE.vidVis * NE.vidK;
                var room = w - 2 * NE.btnPad - (vid ? bw + NE.vidGap : 0);
                var at = p.abs(B[0], B[1]);
                var cb = function () {
                    if (p.isClosed()) return;
                    p.close();
                    a.run(at.x, at.y);
                };
                var sz = fitSize(a.label, NE.btnSize, room);
                var bt = btn(p, { skin: K.skin, x: B[0], y: B[1], w: w, h: h, label: a.label, size: sz,
                                  ly: NE.ty[kind] - NE.tyK * (sz - 21), shCol: K.sh, cb: cb });
                if (vid) {
                    // [chu | huy hieu] = MOT cum can giua mat nut
                    var bd = put(bt.face.getParent(), 'gv_ui_video', 0, NE.vidBY, 3);
                    bd.setScale(bd.getScale() * NE.vidK);
                    var tw = bt.lb.getContentSize().width * bt.lb.getScaleX(), pd = NE.vidPad * sz, gw = tw - 2 * pd + NE.vidGap + bw;
                    bt.lb.setPositionX(tw / 2 - pd - gw / 2);
                    bd.setPositionX((gw - bw) / 2 - NE.vidOff * NE.vidK);
                }
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                var cs = bt.getScale();
                popIn(bt, d, 0.4);
                if (kind === 'pos') {
                    V.fx.shine(bt.face.getParent(), 0, 0, w - 8, h - 9, (h - 9) / 2, 1, d + 0.5, 2.6,
                               { peak: 170, dur: 0.8, len: 1.5, wk: 0.7 });
                    pulse(bt, cs, d + 0.45, 1.05, 0.65);
                }
            })(acts[k], acts.length === 1 ? NE.one : NE.two[k], 0.62 + 0.08 * k);
        }
    };

    /* ---- PROFILES (g9_profiles) ------------------------------------------ */
    var PF = {
        ring: [285.6, 327.3], av: 80, you: [341.4, 333.0], coins: [496.2, 331.9], amt: [534.7, 331.6],
        stats: [444.4, 202.8], labX: 329.3, valX: 621.0, rows: [263.0, 225.1, 187.5, 149.3],
        close: [442.6, 94.0, 202, 45], closeT: [0.4, 1.0]
    };

    /*
     * 05/11 (anh: "Profile dien action nhu cac game khac" - mau Pusoy PHARAOH): khung bung; vong avatar SANG (quang
     * vang tho + chum tia Codex xoay cham sau vong + ban sao cong sang cua vong nhap + sao); YOU / xu bung ra lan luot;
     * so xu DEM LEN roi dong xu lat mot vong + sao; bang thong ke bung, 4 hang truot vao lan luot, so lieu DEM LEN +
     * nay khi xong; CLOSE bung vao cuoi.
     */
    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var p = pop(this, PG.prof, { onClose: function () { self._sheet = null; } });
        // `_sheet` la co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close(); } };
        bounce(p);
        var q = p.at(PF.ring[0], PF.ring[1]);
        // chum tia Codex (fx/burst 512 px) phu ~150 diem sau vong avatar
        var rays = V.fx.additive(V.img('gv_fx_burst')), rs = rays.getScale() * 150 / (V.IMG.gv_fx_burst.w * PX);
        rays.setPosition(q.x, q.y);
        rays.setScale(rs * 0.5);
        rays.setOpacity(0);
        p.box.addChild(rays, 1);
        rays.runAction(cc.sequence(cc.delayTime(0.2), cc.spawn(cc.fadeTo(0.4, 95), cc.scaleTo(0.4, rs).easing(cc.easeSineOut()))));
        rays.runAction(cc.repeatForever(cc.rotateBy(26, 360)));
        glowAt(p.box, q.x, q.y, 140, 140, 1, 0.2, 70, 170);
        var av = TonkUi.icon('avatar_me', PF.av, PF.av);
        av.setPosition(q.x, q.y);
        p.box.addChild(av, 2);
        var ring = p.put('gv_pop_pf_ring', PF.ring[0], PF.ring[1], 3);
        popIn(av, 0.12, 0.4);
        popIn(ring, 0.12, 0.4);
        glowCopy(p.box, 'gv_pop_pf_ring', ring.getPositionX(), ring.getPositionY(), 4, 0, 130, 0.9, 0.6);
        V.fx.twinkle(p.box, q.x, q.y, 110, 110, 5, 0.4, 0, 0.5, 0.5);
        popIn(p.txt('YOU', 43, PF.you[0], PF.you[1], { color: cc.color(252, 236, 190), ax: 0, shadowColor: cc.color(40, 24, 6) }), 0.22, 0.5);
        var coin = p.put('gv_pop_coins', PF.coins[0], PF.coins[1], 3), ck0 = coin.getScale();
        popIn(coin, 0.3, 0.3);
        var num = popIn(p.txt('0', 35, PF.amt[0], PF.amt[1], { color: WHITE, ax: 0 }), 0.32, 0.5);
        countUp(num, commas(CardProfile.coins()), 0.9, 0.35, function (v) { setT(num, v); }, function () {
            if (TonkUi.gone(coin)) return;
            coin.runAction(cc.sequence(cc.scaleTo(0.12, ck0 * 0.1, ck0), cc.scaleTo(0.12, ck0, ck0), cc.scaleTo(0.12, ck0 * 0.1, ck0),
                                       cc.scaleTo(0.12, ck0, ck0), cc.scaleTo(0.1, ck0 * 1.15), cc.scaleTo(0.14, ck0)));
            var cq = coin.getPosition();
            V.fx.stars(p.box, cq.x, cq.y, 6, 6, 40, 0.5, 0.5);
        });
        popIn(p.put('gv_pop_pf_stats', PF.stats[0], PF.stats[1], 1), 0.3, 0.85);
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var dl = 0.45 + i * 0.12;
            var lb = p.txt(('' + rows[i][0]).toUpperCase(), 23.5, PF.labX, PF.rows[i], { color: cc.color(249, 241, 220), ax: 0 });
            cascadeAll(lb);
            lb.setOpacity(0);
            lb.setPositionX(lb.getPositionX() - 40);
            lb.runAction(cc.sequence(cc.delayTime(dl), cc.spawn(cc.fadeIn(0.2), cc.moveBy(0.32, 40, 0).easing(cc.easeBackOut()))));
            var vl = p.txt('0', 27, PF.valX, PF.rows[i], { color: cc.color(248, 248, 248), ax: 1 });
            (function (vl, str, d) {
                cascadeAll(vl);
                vl.setOpacity(0);
                vl.runAction(cc.sequence(cc.delayTime(d), cc.fadeIn(0.15)));
                countUp(vl, str, 0.7, d, function (v) { setT(vl, v); }, function () {
                    if (TonkUi.gone(vl)) return;
                    var s0 = vl.getScale();
                    vl.runAction(cc.sequence(cc.scaleTo(0.08, s0 * 1.2), cc.scaleTo(0.16, s0).easing(cc.easeBackOut())));
                });
            })(vl, '' + rows[i][1], dl + 0.1);
        }
        popIn(btn(p, { skin: 'gv_ui_btn_blue', x: PF.close[0], y: PF.close[1], w: PF.close[2], h: PF.close[3],
                       label: 'CLOSE', size: 27, lx: PF.closeT[0], ly: PF.closeT[1], shCol: cc.color(8, 22, 60),
                       cb: function () { p.close(); } }), 0.95, 0.4);
    };

    /* ---- GAME RULES (g9_rules) - dung chung SANH + BAN ------------------- *
     * Noi dung la trang luat THAT cua game (GinTable.RULES_PAGES: head / blocks / tail - xem TgKit
     * _tgRulesPages), chi doi HINH theo mockup: tieu de trang vang giua hai vach, trang co `tail` chia HAI
     * COT (vach doc giua), trang khong `tail` mot cot rong. Moi hang bai: NHAN vang + ghi chu ben trai, la
     * bai that ben phai (khong du cho thi bai xuong duoi chu).
     *
     * Khung mockup chi cao ~220 diem cho noi dung ma chu luat that dai gap doi chu mau, nen XEP TRANG bang
     * cach DO truoc (ve kho - khong tao node): moi trang nguon thu co chu FZ 1 -> 0,8; uu tien chia dung
     * muc (trai = head + blocks, phai = tail) nhu mockup, khong vua thi do chay trai -> phai. Van khong vua
     * o FZ 0,8 thi TACH sang trang noi tiep (cung tieu de) - chu khong bao gio nho hon ~12,5 diem.
     */
    var RU = {
        lineL: [245.1, 358.2], lineR: [645.5, 358.5], title: [445.0, 357.9], div: [464.4, 234.4],
        colL: [144.1, 452.0], colR: [487.8, 744.0], colFull: [144.1, 744.0], top: 345.5, floor: 126,
        // 02/11 toi (anh): cum lat trang ra GIUA bang (tam 445), bo nut CLOSE xanh - dong bang nut X / cham ngoai.
        prev: [364.6, 101.0], next: [525.5, 100.7], page: [445.0, 101.0], pageT: [445.9, 101.3],
        fz: [1, 0.95, 0.9, 0.85, 0.8]
    };
    RU.av = RU.top - RU.floor;
    var MINT = cc.color(160, 246, 163), GOLDL = cc.color(248, 208, 87), BODY = cc.color(249, 244, 231);

    /** Mot khoi luat dat DINH o yy; tra ve chieu cao da dung. dry = chi do. */
    function ruItem(body, b, x0, wid, yy, FZ, dry) {
        var fs = function (n) { return Math.max(9, Math.round(n * FZ * 2) / 2); };
        var k;
        if (b.gap !== undefined) return b.gap * FZ;
        if (b.grp) {                       // ca BANG (cac hang `r` lien nhau) - khong tach giua trang
            var gh = 0;
            for (k = 0; k < b.grp.length; k++) gh += ruItem(body, b.grp[k], x0, wid, yy - gh, FZ, dry);
            return gh;
        }
        if (b.h !== undefined || b.h2 !== undefined) {
            var big = b.h !== undefined, hs = fs(big ? 23 : 17);
            if (!dry) {
                var hl = V.text(big ? b.h : b.h2, hs, { color: big ? MINT : CREAM, ax: 0 });
                hl.setPosition(x0, yy - hs * 0.62);
                body.addChild(hl, 3);
            }
            return hs * 1.3;
        }
        if (b.r) {
            var hdr = !!b.head, rs = fs(hdr ? 14 : 15), ind = (b.ind || 0) * FZ, kx = Math.min(1, (wid - 150) / 330);
            for (k = 0; !dry && k < b.r.length; k++) {
                var cel = b.r[k];
                var ct = V.text(cel.t, cel.size ? fs(cel.size) : rs,
                                { color: cel.gold ? GOLDL : (hdr ? MINT : BODY), ax: 0, bold: !hdr });
                ct.setPosition(x0 + ind + cel.x * kx, yy - rs * 0.7);
                body.addChild(ct, 3);
            }
            return rs * 1.45 + (hdr ? 3 * FZ : 0);
        }
        if (b.t !== undefined) {
            return rich(body, [{ t: b.t, c: BODY }], fs(15.5), wid, x0, yy, { bold: true, lh: 1.25, dry: dry }) + 6 * FZ;
        }
        if (b.cards) {
            // la bai co mockup (34 x 47 diem) o FZ 1, nho theo chu
            var CS = 0.47 * (0.55 + 0.45 * FZ), cw = CardSprite.W * CS, ch = CardSprite.H * CS, cg = 3, n = 0;
            for (k = 0; k < b.cards.length; k++) if (b.cards[k] >= 0) n++;
            var cardsW = n * cw + (n - 1) * cg, tw = wid - cardsW - 12;
            if (wid > 400) tw = Math.min(tw, 330);    // cot rong: bai dung ngay sau chu (thang cot POINTS), khong dat sat mep phai
            var segs = [];
            if (b.lab) segs.push({ t: b.lab + ':', c: GOLDL });
            if (b.note) segs.push({ t: ' ' + b.note, c: BODY });
            var under = tw < 120;            // nhieu la (GIN 6 la) -> chu tren, bai xuong dong duoi
            var tnode = dry ? null : new cc.Node();
            if (tnode) body.addChild(tnode, 3);
            var th = rich(tnode, segs, fs(16), under ? wid : tw, x0, 0, { bold: true, lh: 1.2, dry: dry });
            var rowH = under ? th + 4 + ch : Math.max(ch, th);
            if (!dry) {
                var cy, xx;
                if (under) { tnode.setPosition(0, yy); cy = yy - th - 4 - ch / 2; xx = x0 + cw / 2; }
                else { tnode.setPosition(0, yy - (rowH - th) / 2); cy = yy - rowH / 2; xx = x0 + Math.min(wid - cardsW, tw + 12) + cw / 2; }
                for (k = 0; k < b.cards.length; k++) {
                    if (b.cards[k] < 0) { xx += 10; continue; }
                    var sp = new CardSprite(b.cards[k], true);
                    sp.setScale(CS);
                    sp.setPosition(xx, cy);
                    body.addChild(sp, 4 + k);
                    xx += cw + cg;
                }
            }
            return rowH + 9 * FZ;
        }
        return 0;
    }

    function ruColH(list, wid, FZ) {
        var h = 0;
        for (var i = 0; i < list.length; i++) h += ruItem(null, list[i], 0, wid, 0, FZ, true);
        return h;
    }

    /** Do chay `items` qua cac cot (widths) cua tung trang; tra ve [trang][cot][khoi]. */
    function ruFlow(items, widths, FZ) {
        var out = [], cols = null, ci = 0, used = 0, i;
        var hOf = function (b) { return ruItem(null, b, 0, widths[ci], 0, FZ, true); };
        var next = function () {
            var last = cols ? cols[ci] : null;
            while (last && last.length && last[last.length - 1].gap !== undefined) last.pop();
            ci++;
            used = 0;
            if (!cols || ci >= widths.length) {
                cols = [];
                for (var c = 0; c < widths.length; c++) cols.push([]);
                out.push(cols);
                ci = 0;
            }
        };
        next();
        for (i = 0; i < items.length; i++) {
            var b = items[i];
            if (b.gap !== undefined) {
                if (used > 0 && used + b.gap * FZ < RU.av) { cols[ci].push(b); used += b.gap * FZ; }
                continue;
            }
            var h = hOf(b), need = h;
            // tieu de / dau bang khong dung cuoi cot - di cung khoi ngay sau
            if ((b.h !== undefined || b.h2 !== undefined) && items[i + 1] && items[i + 1].gap === undefined) {
                need += hOf(items[i + 1]);
            }
            if (used > 0 && used + need > RU.av) { next(); h = hOf(b); }
            cols[ci].push(b);
            used += h;
        }
        return out;
    }

    /** Trang nguon -> mot hay vai trang hien: { two, cols, FZ }. */
    function ruPlan(pg) {
        var left = (pg.head || []).slice(), tail = pg.tail || [], i, j;
        for (i = 0; pg.blocks && i < pg.blocks.length; i++) {
            for (j = 0; j < pg.blocks[i].length; j++) left.push(pg.blocks[i][j]);
        }
        if (!left.length && !tail.length && pg.lines) {
            for (i = 0; i < pg.lines.length; i++) if (pg.lines[i]) left.push({ t: pg.lines[i] });
        }
        var grp = function (list) {        // gom cac hang bang `r` lien nhau thanh MOT khoi
            var o = [], cur = null;
            for (var q = 0; q < list.length; q++) {
                if (list[q].r) { if (!cur) { cur = { grp: [] }; o.push(cur); } cur.grp.push(list[q]); }
                else { cur = null; o.push(list[q]); }
            }
            return o;
        };
        left = grp(left);
        tail = grp(tail);
        var two = tail.length > 0, all = left.concat(tail);
        var wL = RU.colL[1] - RU.colL[0], wR = RU.colR[1] - RU.colR[0], wF = RU.colFull[1] - RU.colFull[0];
        var widths = two ? [wL, wR] : [wF], best = null, out = [];
        for (i = 0; i < RU.fz.length; i++) {
            var f = RU.fz[i];
            if (two && ruColH(left, wL, f) <= RU.av && ruColH(tail, wR, f) <= RU.av) {
                return [{ two: true, cols: [left, tail], FZ: f }];
            }
            var fl = ruFlow(all, widths, f);
            if (fl.length === 1) return [{ two: two, cols: fl[0], FZ: f }];
            if (!best || fl.length < best.fl.length) best = { fl: fl, FZ: f };
        }
        for (i = 0; i < best.fl.length; i++) out.push({ two: two, cols: best.fl[i], FZ: best.FZ });
        return out;
    }

    V.openRules = function (layer) {
        if (!layer || layer._gvRules) return null;
        var pages = layer.rulesPages ||
                    (layer.cfg && layer.cfg.rulesPages ? layer.cfg.rulesPages() : null) ||
                    (typeof GinTable !== 'undefined' ? GinTable.RULES_PAGES : null);
        if (!pages || !pages.length) return null;
        var page = 0, body = null, p, plan = [], pi, qi;
        for (pi = 0; pi < pages.length; pi++) {
            var vps = ruPlan(pages[pi]);
            for (qi = 0; qi < vps.length; qi++) { vps[qi].title = pages[pi].title || 'RULES'; plan.push(vps[qi]); }
        }
        var turn = function (d) {
            page = (page + d + plan.length) % plan.length;
            render();
            if (body) {
                var x0 = body.getPositionX();
                body.setPositionX(x0 + (d > 0 ? 44 : -44));
                body.runAction(cc.moveTo(0.16, x0, body.getPositionY()).easing(cc.easeSineOut()));
            }
        };
        p = pop(layer, PG.rules, {
            onClose: function () { layer._gvRules = null; },
            onEnd: function (a, b) {
                var dx = b.x - a.x, dy = b.y - a.y;
                if (Math.abs(dx) >= 40 && Math.abs(dx) >= Math.abs(dy) * 1.2) { turn(dx < 0 ? 1 : -1); return; }
                // cham BAT DAU ngoai khung = dong (nhu TgKit)
                if (Math.abs(a.x - p.cx) > p.fw / 2 || Math.abs(a.y - p.cy) > p.fh / 2) p.close();
            }
        });
        layer._gvRules = p;
        p.turn = function (d) { turn(d); };
        p.put('gv_pop_ru_line_l', RU.lineL[0], RU.lineL[1], 2);
        p.put('gv_pop_ru_line_r', RU.lineR[0], RU.lineR[1], 2);
        var title = p.txt('', 31, RU.title[0], RU.title[1], { color: cc.color(250, 204, 70), shadowColor: cc.color(60, 30, 0) });
        var div = p.put('gv_pop_ru_div', RU.div[0], RU.div[1], 2);
        p.put('gv_pop_ru_page', RU.page[0], RU.page[1], 4);
        var lbPage = p.txt('', 22, RU.pageT[0], RU.pageT[1], { color: cc.color(250, 246, 236) }, 5);
        btn(p, { img: 'gv_pop_ru_prev', x: RU.prev[0], y: RU.prev[1], cb: function () { turn(-1); } });
        btn(p, { img: 'gv_pop_ru_next', x: RU.next[0], y: RU.next[1], cb: function () { turn(1); } });
        var render = function () {
            var vp = plan[page], c, k;
            title.setString(vp.title);
            lbPage.setString((page + 1) + ' / ' + plan.length);
            div.setVisible(vp.two);
            if (body) body.removeFromParent(true);
            body = new cc.Node();
            var o = p.at(0, 0);
            body.setPosition(o.x, o.y);
            p.box.addChild(body, 3);
            var xs = vp.two ? [RU.colL, RU.colR] : [RU.colFull];
            for (c = 0; c < vp.cols.length; c++) {
                var yy = RU.top, list = vp.cols[c];
                for (k = 0; k < list.length; k++) {
                    if (list[k].gap !== undefined && yy === RU.top) continue;
                    yy -= ruItem(body, list[k], xs[c][0], xs[c][1] - xs[c][0], yy, vp.FZ, false);
                }
            }
        };
        render();
        return p.node;
    };

    /**
     * Cau chao Vegas (chu thuong co dau cach - Poppins du glyph): [hai dong chu toi, dau sau ten game].
     * Ten game (cfg.title) in DO, to, dong rieng - nhu mockup g9_greet.
     */
    V.GREET_FIRST = [
        ['Welcome to the table, darling! Ready for a round of', '?']
    ];
    V.GREET_BACK = [
        ['Welcome back, darling! Ready for another round of', '?'],
        ['There you are! I saved your seat. Shall we play', '?'],
        ['Good to see you again! Feeling lucky tonight at', '?'],
        ['The cards missed you, darling. Back for more', '?']
    ];
    V.GREET_DIM = 110;      // mockup g9_greet: nen + nut toi con ~57 %
    V.GREET_HOLD = 2.4;     // giu sau khi go xong (cham la dong ngay)
    V.ENTER_LOCK = 0.62;    // 05/11: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai SAU CardLobby.onEnter

    /**
     * NPC song (gin-reskin-art/npc2/s4_cut.py in ra toa do): tam khung dau, truc quay (chan co), tam manh mat /
     * mieng - diem thiet ke khung 889x500, y len. ang = goc 9 khung dau (do, chieu kim dong ho = setRotation +).
     */
    V.CHIPS_LINE = 'FIRST TO 100 POINTS WINS';
    V.NPC = {
        head: [177.50, 359.07], piv: [228.59, 288.77], eye: [223.89, 411.57], mouth: [245.28, 352.13],
        ang: [-1, -0.625, -0.25, 0.125, 0.5, 0.875, 1.25, 1.625, 2],
        SWAY: 5.8,
        EYES: ['b1', 'k1', 'b2', 'k2', 'w1', 'w2', 'k3', 'l1', 'l2', 'l3', 'k5'],
        MOUTHS: ['l1', 'l2', 'l3', 'k5']
    };
    (function () {
        var blink = [['b1', null, 0.035], ['k1', null, 0.035], ['b2', null, 0.035], ['k2', null, 0.07],
                     ['b2', null, 0.035], ['k1', null, 0.035], ['b1', null, 0.035]];
        var wink = [['w1', null, 0.05], ['w2', null, 0.05], ['k3', null, 0.6], ['w2', null, 0.05], ['w1', null, 0.05]];
        var dreamy = [['b1', null, 0.07], ['k1', null, 1.1], ['b1', null, 0.07]];
        // 06/11 (anh: "tat ca cac game bo frame cuoi to lo luoi va liec nhin, trong ghe lam"): bo khung k5 (mieng ha to)
        // va nhip liec (g1 / g2 / k4) - dinh cuoi = mat cuoi l3 + mieng KHEP l1.
        var laugh = [['l1', 'l1', 0.08], ['l2', 'l1', 0.08], ['l3', 'l1', 1.1], ['l2', 'l1', 0.08], ['l1', 'l1', 0.08]];
        var idle = function (sec) { return [[null, null, sec]]; };
        /** Nhip mat (~15 s): dung - chop - nhay mat - chop doi - cuoi nhe - lim dim - chop. */
        V.NPC.SEQ = [].concat(idle(1.8), blink, idle(1.6), wink, idle(1.4), blink, idle(0.22), blink, idle(1.6),
                              laugh, idle(1.3), dreamy, idle(1.1), blink, idle(2.0));
    })();
})();
