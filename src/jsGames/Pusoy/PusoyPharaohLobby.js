/**
 * Pusoy - PusoyPharaohLobby.js - sanh + popup sanh + bang luat PHARAOH'S GOLD (mockup pp0_lobby / pp_bubble /
 * pp_daily / pp_missions / pp_bankrupt / pp_profiles / pp_rules, anh duyet 03/11/2026).
 * Chi dung PusoyPharaoh.add / remap va dinh nghia ham tren PusoyPharaoh; KHONG sua file dung chung. Viet ES5.
 *
 * Moi manh hinh la TAM TACH Codex tu mockup da duyet (pusoy-reskin-art/lob: mk_lob.py -> al.py -> cut_lob.py),
 * cat o x1,8 px moi diem thiet ke (res/PusoyPharaoh/lobby, res/PusoyPharaoh/pop). Chu dong (so, nhan, cau chao,
 * luat) in bang PusoyPharaoh.text - co chu + toa do do tren mockup (khung 889x500; mockup 1536x864 = x1,728 px/diem).
 *
 * `PusoyPharaoh.lobby` = bang ham GHI DE cho PusoyLobby (PusoyLobby.js tron vao TgLobby.extend). Moi toa do G.*
 * la TAM manh o khung 889 rong; man rong hon (20:9 = 1111) thi cot phai (vi, logo, PLAY, bang muc cuoc) dich theo
 * mep phai, NPC + nut back giu mep trai, thanh duoi gian ngang (9-slice, hai dau chim ung giu nguyen) + 6 cua chia deu.
 */
(function () {
    var V = PusoyPharaoh, PX = V.PX;

    V.add({
        pp_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        pp_lb_npc: { f: 'lobby/npc.webp', w: 555, h: 654 },
        pp_lb_back: { f: 'lobby/back.webp', w: 92, h: 90 },
        pp_lb_wallet: { f: 'lobby/wallet.webp', w: 272, h: 82 },
        pp_lb_logo: { f: 'lobby/logo.webp', w: 444, h: 202 },
        pp_lb_play: { f: 'lobby/play.webp', w: 649, h: 210 },
        pp_lb_panel: { f: 'lobby/panel.webp', w: 693, h: 236 },
        // ruot thanh COINS PER UNIT = manh vang TRON KHONG VIEN (Codex, cung manh thanh nhiem vu) - manh cu lobby/fill co
        // vien vang sam rieng -> nam trong ranh thanh 2 lop long nhau (anh 03/11 khuya)
        pp_lb_fill: { f: 'pop/ms_fill.webp', w: 405, h: 38, ins: [19, 0, 19, 0] },
        pp_lb_knob: { f: 'lobby/knob.webp', w: 67, h: 66 },
        pp_lb_tick: { f: 'lobby/tick.webp', w: 32, h: 32 },
        pp_lb_rail: { f: 'lobby/rail.webp', w: 1573, h: 198, ins: [170, 0, 170, 0] },
        pp_lb_d_daily: { f: 'lobby/d_daily.webp', w: 139, h: 142 },
        pp_lb_d_video: { f: 'lobby/d_video.webp', w: 141, h: 142 },
        pp_lb_d_miss: { f: 'lobby/d_miss.webp', w: 142, h: 143 },
        pp_lb_d_rules: { f: 'lobby/d_rules.webp', w: 142, h: 143 },
        pp_lb_d_prof: { f: 'lobby/d_prof.webp', w: 142, h: 143 },
        pp_lb_d_shop: { f: 'lobby/d_shop.webp', w: 141, h: 143 },
        pp_lb_bubble: { f: 'lobby/bubble.webp', w: 741, h: 399 }
    });

    /* Toa do do tren mockup pp0_lobby (tam manh, khung 889x500, y len). */
    var G = {
        npc: [240.5, 109.4],        // npc = TAM DAY (cat dung mep tren thanh duoi - luc chao NPC noi tren lop toi)
        back: [37.6, 467.0], logo: [646.4, 435.2],
        wallet: [805.3, 469.0], wNum: [807.0, 470.8], wNumMax: 92, wCoin: [754.1, 467.0],
        play: [633.4, 322.3], playHit: [633.4, 325.5, 347, 101],
        panel: [639.8, 205.2], sumTitle: [643.2, 241.7], sumChips: [643.8, 217.9],
        // fill = [MEP TRAI ranh, y, dai, be cao long ranh]; moc keo chia deu, dau / cuoi = tam hai dau tron cua ranh;
        // tick = y tam vach kim cuong (lobby/tick.webp, panel da bo 3 vach ve san - lobfix/mk_panel.py)
        // fill = LO RANH do tren lobby/panel.webp (hang toi 129..158 px, cot 101..596 px): mep trai, tam doc, dai, cao
        fill: [503.4, 190.8, 275.6, 16.7], knobY: 190.8, tick: 178.5, tickY: 163.9, tickSize: 15.5,
        rail: [443.9, 56.7, 873.8],
        doors: [[120.7, 64.2], [249.7, 64.2], [377.9, 63.9], [507.5, 63.9], [637.2, 63.9], [767.1, 63.9]],
        labX: [121.5, 250.3, 380.2, 508.1, 638.6, 768.2], labY: 23.2, labSize: 15,
        // bong bong chao (mockup pp_bubble thu nho x0,479): tam bong + doi tu tam toi 3 dong chu / TAP TO CONTINUE
        bub: [490, 395], bubL1: [4.0, 36.7], bubL2: [3.9, 4.9], bubL3: [0.6, -36.7], tap: [0.4, -113.8],
        bubSize: 21.9, bubName: 42.8, tapSize: 15.7
    };
    var W0 = 889;

    function commas(n) {
        var s = '' + Math.round(Math.abs(n)), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + out;
    }
    V.commas = commas;

    /** Sprite pp_* dat tai (x, y), them vao `parent` o z. */
    function put(parent, key, x, y, z) {
        var s = V.img(key);
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** Chu Poppins dat tai (x, y). */
    function txt(parent, s, size, x, y, o, z) {
        var t = V.text(s, size, o);
        t.setPosition(x, y);
        parent.addChild(t, z || 2);
        return t;
    }

    /** Ha co chu toi khi vua `maxW` (so vi lon). */
    function fitW(t, s, size, maxW, min) {
        t.setString(s);
        var w = t.getContentSize().width;
        t.setScale(w > maxW ? Math.max(min || 0.6, maxW / w) : 1);
    }

    var CREAM = cc.color(250, 241, 196), WHITE = cc.color(255, 255, 255), INK_SH = cc.color(8, 14, 44);

    /* ======================================================================
     * SANH - ham ghi de cho PusoyLobby (tron vao TgLobby.extend o PusoyLobby.js)
     * ====================================================================== */
    V.lobby = {

        /**
         * 05/11 (anh duyet, viec chung game bai - nhu Tongits v9 "lan dau vao da bat gui shop"): KHOA CHAM LUC SANH BAY
         * VAO thuc ra chua bao gio chay - TgLobby.ctor goi `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao cay, roi
         * CardLobby.onEnter ha `_busy` ngay. Nen 0,62 s dau, khi vi / 6 cua con dang bay vao, mot cham vao vi, o cham
         * tang hinh goc phai tren cua CardLobby hay cua SHOP la MO SHOP (o cham la hinh chu nhat CO DINH tai cho cuoi,
         * khong theo nut dang bay).
         * Sua o theme: khoa RIENG cac o cham (`_ppEntering`, V.ENTER_LOCK giay SAU onEnter - khong dung `_busy` de goi
         * `_play` tu code / table-run van chay) + listener uu tien co dinh -1 (sau scrim popup -50 / -60, truoc listener
         * cua sanh) GHI LAI cham bat dau luc dang khoa: cham do nha tay sau khi het khoa cung khong kich o nao (CardLobby
         * nhan cham ca luc khoa roi xet o luc NHA - xem boc `h.cb` trong `_entrance`). Khong sua CardLobby / TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._ppEntering = true;
            this._ppLockN = (this._ppLockN | 0) + 1;
            var my = this._ppLockN;
            this.scheduleOnce(function () { if (self._ppLockN === my) self._ppEntering = false; }, V.ENTER_LOCK);
            if (!this._ppDownL) {
                this._ppDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._ppDownLocked = !!(self._ppEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._ppDownL, -1);
            }
        },

        onExit: function () {
            if (this._ppDownL) { PusoyPharaoh.unlisten(this._ppDownL); this._ppDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            // 09/12 iOS ngang: L.sx = khe tai tho / goc bo moi ben (PusoyPharaoh.safeX, Android = 0): nut back (+ CHEAT) cong
            // sx, cot phai tru sx, hang cua gian trong [sx, W - sx]; nen + thanh duoi van phu kin man.
            L.sx = V.safeX ? V.safeX() : 0;
            L.dx = this.W - W0 - L.sx;     // man rong hon mockup: cot phai dich theo
            L.topH = 74;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /** Nen dien tho (tam tach, khong NPC, khong UI): phu kin man, can giua. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.pp_lb_bg, bg = V.img('pp_lb_bg');
            var k = Math.max(this.W / (a.w * PX), this.H / (a.h * PX));
            bg.setScale(PX * k);
            bg.setPosition(this.W / 2, this.H / 2);
            this.addChild(bg, 0);
            V.music('lobby');
        },

        _buildTopBar: function () {
            var self = this, L = this.L, dx = L.dx;
            var bx = G.back[0] + L.sx;
            // 11/12 (anh): app mot game iOS -> khong ve nut back, khong dang ky o cham (CardLobby._canLeave)
            var back = this._canLeave() ? put(this, 'pp_lb_back', bx, G.back[1], 2) : null;
            // o cham back cua CardLobby._initInput nam x 0..100: nut doi vao thi them o cham NGAY nut (dang ky truoc -> thang)
            if (back && L.sx > 0) this._hits.push({ rect: cc.rect(bx - 40, this.H - L.topH, 80, L.topH), cb: function () { self._exitPopup(); } });
            if (back) back._ppFrom = 't';
            // 03/11 khuya (anh: "Tat ca game bai them nut cheat o sanh, cheat tuan thu rule chi mo o app test"):
            // CardCheat.js chung - chi hien o goi test (TgKit.cheatOn), ben phai nut back.
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, bx + 84, G.back[1], 20) : null;
            var logo = put(this, 'pp_lb_logo', G.logo[0] + dx, G.logo[1], 2);
            logo._ppFrom = 't';

            // Vi: pill lapis (dong xu bich + nut +) + so co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._ppFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'pp_lb_wallet', 0, 0, 0);
            var num = txt(wn, '0', 18.5, G.wNum[0] - G.wallet[0], G.wNum[1] - G.wallet[1],
                          { color: CREAM, shadowColor: INK_SH });
            this._coinTag = {
                node: wn,
                set: function (n) { fitW(num, commas(n), 18.5, G.wNumMax, 0.6); },
                setVisible: function (v) { wn.setVisible(v); },
                bump: function () {
                    wn.stopAllActions();
                    wn.setScale(1);
                    wn.runAction(cc.sequence(cc.scaleTo(0.09, 1.06), cc.scaleTo(0.13, 1)));
                }
            };
            this._coinXY = { x: G.wCoin[0] + dx, y: G.wCoin[1] };
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.pp_lb_wallet.w * PX, wh = V.IMG.pp_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
        },

        /** Xu bay ve vi = dong xu bich vang cua mockup (cung manh nut keo). */
        _coinSprite: function (sz) {
            var s = V.img('pp_lb_knob');
            s.setScale(sz / V.IMG.pp_lb_knob.w * 1.15);
            return s;
        },

        /** Back o sanh: hop LEAVE GAME? Pharaoh (PusoyPharaoh.askBox - cung hop trong ban), khong phai hop chung. */
        _exitPopup: function () {
            if (!V.askBox) return this._super();
            if (this._exitOpen) return;
            var self = this;
            this._exitOpen = true;
            cc.log('PUSOY: hop roi game (Pharaoh)');
            V.askBox(this, { title: 'LEAVE GAME?', sub: 'Back to the game list. Coins are saved.', yes: 'LEAVE', no: 'STAY',
                             onYes: function () { self._exitOpen = false; GameUtils.backToMainScene(); },
                             onNo: function () { self._exitOpen = false; } });
        },

        /**
         * NPC SONG (03/11, anh: "NPC luon co frame dong, hoc theo gin"; nguon pusoy-reskin-art/npc, s1 -> s6):
         *  - than tinh (khoet vung dau) + DAU CUNG 'hdr' (dau + mu ran + tua vang) QUAY LIEN TUC quanh chan co
         *    (V.NPC.piv) theo hinh sin chu ky V.NPC.SWAY; DAI CO 'hb0..8' (co + duoi toc bob uon theo goc) HOA dan
         *    giua 2 khung ke -> khong duong ghep, khong nhay nac. Tay + quat bai + vai dung yen.
         *  - mat / mieng = manh nho (ey_* / mo_*) tren nut `face` (quay cung dau cung); khung giua do RIFE noi suy tu
         *    to bieu cam Codex (chop, nhay mat, cuoi nhe, lim dim) - nhip V.NPC.SEQ; doi manh = HOA ~0,06 s.
         *  - moi khung hinh tinh lai (hold.schedule), khong bat / tat sprite theo nhip (Gin 02/11: "npc van giat lam").
         *  - ca nguoi "tho" nhe quanh mep duoi (khuat sau thanh duoi).
         */
        _buildNpc: function () {
            var self = this, N = V.NPC, i;
            var hold = new cc.Node();
            hold.setPosition(G.npc[0], G.npc[1]);
            hold._ppFrom = 'l';
            this.addChild(hold, 1);
            var body = V.img('pp_lb_npc');
            body.setAnchorPoint(0.5, 0);
            hold.addChild(body, 0);
            // dau cung / dai co / manh mat + mieng nam chung MOT tam pp_lb_npcfx (N.R = o [x, y, w, h] px)
            var A = TonkUi.IMG.pp_lb_npcfx, tex = cc.textureCache.addImage(A.dir + A.f);
            var fx = function (parent, k, x, y, z) {
                var r = N.R[k], sp = new cc.Sprite(tex, cc.rect(r[0], r[1], r[2], r[3]));
                sp.setScale(PX);
                sp.setPosition(x, y);
                parent.addChild(sp, z || 0);
                return sp;
            };
            var bands = [];
            for (i = 0; i < N.ang.length; i++) {
                var bd = fx(hold, 'hb' + i, N.band[0], N.band[1], 1);
                bd.setVisible(false);
                bands.push(bd);
            }
            var face = new cc.Node();
            face.setPosition(N.piv[0], N.piv[1]);
            hold.addChild(face, 2);
            fx(face, 'hdr', N.head[0] - N.piv[0], N.head[1] - N.piv[1], 0);
            var parts = {};
            var mk = function (kind, list, xy) {
                for (var j = 0; j < list.length; j++) {
                    var sp = fx(face, kind + '_' + list[j], xy[0] - N.piv[0], xy[1] - N.piv[1], 1);
                    sp.setVisible(false);
                    sp._ppZ = 1;
                    parts[kind + '_' + list[j]] = sp;
                }
            };
            mk('ey', N.EYES, N.eye);
            mk('mo', N.MOUTHS, N.mouth);

            // Lac dau: chi so khung THUC k(t) (hinh sin + hoa am nho) - dai co: khung duoi hien du, khung tren mo dan
            // theo phan le; dau cung + mat quay goc noi suy lien tuc.
            var n = N.ang.length, T = N.SWAY, hA = -1, hB = -1;
            var swayK = function (t) {
                var x = 2 * Math.PI * t / T;
                var k = (n - 1) / 2 + (n - 1) / 2 * (0.8 * Math.sin(x) + 0.2 * Math.sin(2 * x + 1.1));
                return Math.max(0, Math.min(n - 1, k));
            };
            var drawHead = function (k) {
                var a = Math.floor(k), f = k - a;
                if (a >= n - 1) { a = n - 1; f = 0; }
                var b = (f > 0.004) ? a + 1 : -1;
                if (hA >= 0 && hA !== a && hA !== b) bands[hA].setVisible(false);
                if (hB >= 0 && hB !== a && hB !== b) bands[hB].setVisible(false);
                bands[a].setVisible(true);
                bands[a].setOpacity(255);
                if (b >= 0) { bands[b].setVisible(true); bands[b].setOpacity(Math.round(f * 255)); }
                hA = a; hB = b;
                face.setRotation(b >= 0 ? N.ang[a] + (N.ang[b] - N.ang[a]) * f : N.ang[a]);
            };

            // Mat / mieng theo nhip V.NPC.SEQ: [manh mat | null, manh mieng | null, giay]; null = mat goc (dau cung).
            var shown = { ey: [], mo: [] };
            var put2 = function (list, sp, op, z) {
                if (sp._ppZ !== z) { face.reorderChild(sp, z); sp._ppZ = z; }
                sp.setVisible(true);
                sp.setOpacity(Math.round(op));
                list.push(sp);
            };
            var setTrack = function (kind, cur, nxt, f) {
                var old = shown[kind], now = [], j;
                var A = cur ? parts[kind + '_' + cur] : null, B = nxt ? parts[kind + '_' + nxt] : null;
                if (nxt === cur || f <= 0.004) { if (A) put2(now, A, 255, 1); }
                else if (A && B) { put2(now, A, 255, 1); put2(now, B, f * 255, 2); }
                else if (A) put2(now, A, (1 - f) * 255, 1);
                else put2(now, B, f * 255, 2);
                for (j = 0; j < old.length; j++) if (now.indexOf(old[j]) < 0) old[j].setVisible(false);
                shown[kind] = now;
            };
            var SEQ = N.SEQ, segs = [], TE = 0, si = 0, FADE = 0.06;
            for (i = 0; i < SEQ.length; i++) { segs.push({ e: SEQ[i][0], m: SEQ[i][1], t0: TE, d: SEQ[i][2] }); TE += SEQ[i][2]; }
            var drawFace = function (t) {
                if (t < segs[si].t0) si = 0;
                while (si < segs.length - 1 && t >= segs[si].t0 + segs[si].d) si++;
                var sg = segs[si], nx = segs[(si + 1) % segs.length];
                var fd = Math.min(sg.d, FADE);
                var f = (t - (sg.t0 + sg.d - fd)) / fd;
                f = (f <= 0) ? 0 : (f >= 1 ? 1 : f * f * (3 - 2 * f));
                setTrack('ey', sg.e, nx.e, f);
                setTrack('mo', sg.m, nx.m, f);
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
                cc.scaleTo(1.9, 1.003, 1.008).easing(cc.easeSineInOut()),
                cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut()))));
            this._npc = hold;
            if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
        },

        /**
         * NPC chao (mockup pp_bubble): nen + moi nut TOI di (NPC van sang - nang NPC len tren lop toi trong luc
         * chao), bong bong kem vien vang (bo canh bo hung + hoa sen) duoi duoi chi ve nu hoang, hai dong chu toi
         * + "PUSOY?" do to, go tung chu; "TAP TO CONTINUE" duoi bong - cham dau cung dong ngay, khong thi tu tat.
         * Lan dau vao game = cau cua mockup, cac lan sau = cau "quay lai" (data().tgSeen nhu TgLobby).
         */
        _npcGreet: function () {
            if (!this.getParent() || this._greet) return;
            var self = this, L = this.L, W = this.W, H = this.H;
            // popup DAILY tu mo (0,75 s) / NOT ENOUGH COINS dang che: chao SAU khi dong, khong go chu duoi lop toi cua popup
            if (this._dailyPop || this._nePop) { this.scheduleOnce(function () { self._npcGreet(); }, 0.6); return; }
            var key = this.cfg.game || 'pusoy';
            var d = CardProfile.data();
            if (!d.tgSeen) d.tgSeen = {};
            var first = !d.tgSeen[key];
            if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
            var g = first ? V.GREET_FIRST[0] : V.GREET_BACK[Math.floor(Math.random() * V.GREET_BACK.length)];
            var name = (this.cfg.title || 'PUSOY').toUpperCase() + g[2];

            var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
            this.addChild(dim, 8);
            dim.runAction(cc.fadeTo(0.25, V.GREET_DIM));
            this._greetDim = dim;
            if (this._npc) this.reorderChild(this._npc, 9);

            var holder = new cc.Node();
            holder.setCascadeOpacityEnabled(true);
            holder.setPosition(G.bub[0] + L.dx / 2, G.bub[1]);
            this.addChild(holder, 10);
            this._greet = holder;
            put(holder, 'pp_lb_bubble', 0, 0, 0);
            var INK = cc.color(38, 30, 26), RED = cc.color(176, 18, 24);
            var mk = function (s, c, size, xy) {
                var b = TgKit.typeBlock(null, [{ t: s, c: c }], { size: size, maxW: 600, font: V.FONT });
                b.setPosition(xy[0], xy[1]);
                holder.addChild(b, 1);
                return b;
            };
            var b1 = mk(g[0], INK, G.bubSize, G.bubL1);
            var b2 = mk(g[1], INK, G.bubSize, G.bubL2);
            var b3 = mk(name, RED, G.bubName, G.bubL3);
            var tap = txt(holder, 'TAP TO CONTINUE', G.tapSize, G.tap[0], G.tap[1],
                          { color: cc.color(250, 238, 200), shadowColor: cc.color(40, 20, 4), outline: cc.color(40, 20, 4), outlineW: 1.5 }, 1);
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
            // Cham dau cung = dong bong bong (nuot cham do: khong bam nham PLAY).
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
                        b2.play(TgLobby.GREET_CPS, function () {
                            b3.play(TgLobby.GREET_CPS * 1.6, function () {
                                if (gone) return;
                                tap.setVisible(true);
                                tap.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 120), cc.fadeTo(0.6, 255))));
                                holder.runAction(cc.sequence(cc.delayTime(V.GREET_HOLD),
                                                             cc.callFunc(function () { close(false); })));
                            });
                        });
                    });
                })));
        },

        /** Bang muc cuoc: tam lapis giua hai cot ankh, chu kem vang (muc dang chon) + dong tom tat + thanh keo. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx;
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'pp_lb_panel', G.panel[0] + dx, G.panel[1], 2);
            card._ppFrom = 'r';
            var lab = txt(this, '', 15.5, G.sumTitle[0] + dx, G.sumTitle[1],
                          { color: cc.color(249, 232, 165), shadowColor: cc.color(30, 16, 4) }, 3);
            lab._ppFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', 14.3, G.sumChips[0] + dx, G.sumChips[1], { color: WHITE, shadowColor: INK_SH }, 3);
            ch._ppFrom = 'r';
            this._ppChips = ch;
            if (this.cfg.stake) this._buildStakeBar();
        },

        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx, st = this.cfg.stake, n = st.choices.length, k;
            // 03/11 chieu (anh: "thanh chon coin per unit lai dinh loi keo khong het o 2 dau giong gin"): moc CHIA DEU
            // tren ranh, dau / cuoi = TAM HAI DAU TRON cua ranh (khong lay toa do vach mockup lui vao trong) -> moc dau
            // dong xu che kin dau ranh + ruot an, moc cuoi ruot vang phu KIN ranh. Vach kim cuong + so dat theo moc.
            var fx = G.fill[0] + dx, cap = G.fill[3] / 2, xs = [];
            for (k = 0; k < n; k++) xs.push(fx + cap + (G.fill[2] - 2 * cap) * k / Math.max(1, n - 1));
            this._stBar = { xs: xs, n: n, y: G.knobY, fx: fx, cap: cap };
            // manh ruot vang Codex KHONG vien -> thu ca manh ve dung be cao LONG ranh (G.fill[3]), mot lop duy nhat
            var fa = V.IMG.pp_lb_fill, fk = G.fill[3] / (fa.h * PX);
            var fill = new cc.Node();
            fill.setPosition(this._stBar.fx, G.fill[1]);
            fill.setScale(fk);
            fill._ppFrom = 'r';
            this.addChild(fill, 3);
            var fs = TonkUi.slice('pp_lb_fill', G.fill[2] / fk, fa.h * PX, PX);
            fs.setAnchorPoint(0, 0.5);
            fill.addChild(fs);
            this._stFill = fs;
            this._stFk = fk;
            var knob = put(this, 'pp_lb_knob', xs[0], G.knobY, 5);
            knob._ppFrom = 'r';
            this._stKnob = knob;
            this._stTicks = [];
            for (k = 0; k < n; k++) {
                var tk = put(this, 'pp_lb_tick', xs[k], G.tick, 2);
                tk.setAnchorPoint(16.5 / 32, 0.5);
                tk._ppFrom = 'r';
                var t = txt(this, '' + st.choices[k], G.tickSize, xs[k], G.tickY, { color: WHITE, shadowColor: INK_SH }, 3);
                t._ppFrom = 'r';
                this._stTicks.push(t);
            }
            var pw = V.IMG.pp_lb_panel.w * PX;
            this._drags.push({
                rect: cc.rect(G.panel[0] + dx - pw / 2 + 30, G.tickY - 14, pw - 60, G.knobY + 22 - (G.tickY - 14)),
                moved: function (p) { self._stakePick(p.x); }
            });
            this._syncStake();
        },

        /** Moc gan nhat theo TOA DO THAT cua cac vach. */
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
            // Ruot vang chay tu dau ranh toi QUA tam dong xu mot nua be cao ranh (khuat sau dong xu; moc cuoi = kin
            // ranh); moc dau AN ruot (khong ep be rong toi thieu 9-slice lo manh vang sau dong xu).
            var fk = this._stFk, fa = V.IMG.pp_lb_fill;
            var w = Math.min(G.fill[2], cx - b.fx + b.cap) / fk;
            this._stFill.setVisible(i > 0);
            if (i > 0) this._stFill.setContentSize(cc.size(Math.max(2 * fa.ins[0] * PX + 1, w) / PX, fa.h));
            if (this._stLab) this._stLab.setString(this._stakeText(i));
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx;
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._ppFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'pp_lb_play', 0, 0, 0);
            var hx = G.playHit[0] + dx, hy = G.playHit[1], w = G.playHit[2], h = G.playHit[3];
            var bt = {
                node: hold, rect: cc.rect(hx - w / 2, hy - h / 2, w, h), cx: x, cy: y,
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
         * Thanh lapis vien vang hai dau chim ung (gian ngang o man rong, hai dau giu nguyen) + 6 cua tron:
         * DAILY / FREE COINS xN / MISSIONS / GAME RULES / PROFILES / SHOP. Mockup KHONG co cham do: cua co viec
         * (DAILY chua nhan, MISSIONS co nhiem vu nhan duoc) thi icon NHUN nhe; DAILY nhan roi thi dau tich xanh.
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            var rw = G.rail[2] + (this.W - W0);
            var rail = TonkUi.slice('pp_lb_rail', rw, V.IMG.pp_lb_rail.h * PX, PX);
            rail.setPosition(W / 2, G.rail[1]);
            rail._ppFrom = 'b';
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
            var x0 = G.doors[0][0] + L.sx, x5 = G.doors[5][0] + L.dx;
            this._ppDoors = [];
            for (i = 0; i < 6; i++) {
                var x = (L.dx === 0 && !L.sx) ? G.doors[i][0] : x0 + (x5 - x0) * i / 5;
                var y = G.doors[i][1];
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._ppFrom = 'b';
                this.addChild(hold, 3);
                var ico = new cc.Node();
                hold.addChild(ico, 0);
                var ic = put(ico, 'pp_lb_d_' + keys[i], 0, 0, 0);
                var lb = txt(hold, labs[i], G.labSize, G.labX[i] - G.doors[i][0], G.labY - y, { color: WHITE, shadowColor: INK_SH }, 2);
                var d = { node: hold, ico: ico, icon: ic, lb: lb, cx: x, cy: y, i: i, hot: false };
                (function (d, cb) {
                    d.bump = function () {
                        d.node.stopAllActions();
                        d.node.setScale(1);
                        d.node.runAction(cc.sequence(cc.scaleTo(0.05, 0.92), cc.scaleTo(0.08, 1)));
                    };
                    d.setHot = function (v) {
                        if (d.hot === !!v) return;
                        d.hot = !!v;
                        d.ico.stopAllActions();
                        d.ico.setScale(1);
                        if (d.hot) {
                            d.ico.runAction(cc.repeatForever(cc.sequence(
                                cc.scaleTo(0.55, 1.07).easing(cc.easeSineInOut()), cc.scaleTo(0.55, 1).easing(cc.easeSineInOut()),
                                cc.delayTime(0.9))));
                        }
                    };
                    self._hits.push({ rect: cc.rect(d.cx - 52, 6, 104, d.cy + 44 - 6), cb: function () { d.bump(); cb(); } });
                })(d, cbs[i]);
                this._ppDoors.push(d);
            }
            this._btDaily = this._ppDoors[0];
            this._btVideo = this._ppDoors[1];
            this._btMiss = this._ppDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dau tich xanh cua popup DAILY (pp_pop_dl_check, neu da cat)
            this._dailyTick = null;
            if (V.IMG.pp_pop_dl_check) {
                var tk = put(this._ppDoors[0].node, 'pp_pop_dl_check', 27, 24, 4);
                tk.setScale(PX * 0.45);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            if (this._ppChips && this.cfg.chips) this._ppChips.setString((this.cfg.chips() || []).join('  -  '));
        },

        _syncDaily: function () {
            var D = this._ppDoors;
            if (!D) return;
            var can = CardProfile.canCheckin();
            D[0].setHot(can);
            if (this._dailyTick) this._dailyTick.setVisible(!can);
            var left = CardLobby.AD_MAX_DAY - this._adUsedToday();
            D[1].lb.setString(left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW');
            D[1].icon.setColor(left > 0 ? cc.color(255, 255, 255) : cc.color(130, 130, 130));
            D[2].setHot(CardProfile.missionsClaimable() > 0);
        },

        /**
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_ppFrom` (t / b / l / r) bay tu phia do vao.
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
                        if (self._ppEntering || self._ppDownLocked) { self._ppDownLocked = false; return; }
                        if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._ppFrom;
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
     * POPUP SANH (mockup pp_daily / pp_missions / pp_bankrupt / pp_profiles) + BANG LUAT (pp_rules)
     * Khung / cartouche / nut pill / nut X = bo popup chung cua PusoyPharaoh (popup, title, button, pill).
     * ====================================================================== */
    V.add({
        pp_pop_dl_card: { f: 'pop/dl_card.webp', w: 146, h: 267 },
        pp_pop_dl_card_got: { f: 'pop/dl_card_got.webp', w: 151, h: 268 },
        // o HOM NAY: Codex ve RIENG (pusoy-reskin-art/fix4 p_today) - ban cat tu tam dl_a dinh mep 2 o ben canh (anh 03/11
        // khuya: "day 1 ben trai co gi do nhu cat thua"); co: vien vang cao bang ban cu (268 px), tam vien = tam anh
        pp_pop_dl_today: { f: 'pop/dl_today.webp', w: 183, h: 316 },
        pp_pop_dl_card7: { f: 'pop/dl_card7.webp', w: 235, h: 323 },
        pp_pop_dl_c1: { f: 'pop/dl_c1.webp', w: 129, h: 102 },
        pp_pop_dl_c2: { f: 'pop/dl_c2.webp', w: 128, h: 104 },
        pp_pop_dl_c3: { f: 'pop/dl_c3.webp', w: 128, h: 103 },
        pp_pop_dl_c4: { f: 'pop/dl_c4.webp', w: 128, h: 103 },
        pp_pop_dl_c5: { f: 'pop/dl_c5.webp', w: 126, h: 103 },
        pp_pop_dl_c6: { f: 'pop/dl_c6.webp', w: 132, h: 106 },
        pp_pop_dl_chest: { f: 'pop/dl_chest.webp', w: 260, h: 219 },
        pp_pop_dl_check: { f: 'pop/ms_done.webp', w: 103, h: 93 },
        pp_pop_ms_row0: { f: 'pop/ms_row0.webp', w: 1106, h: 130 },
        pp_pop_ms_row1: { f: 'pop/ms_row1.webp', w: 1106, h: 127 },
        pp_pop_ms_row2: { f: 'pop/ms_row2.webp', w: 1106, h: 128 },
        pp_pop_ms_i_win: { f: 'pop/ms_i_win.webp', w: 118, h: 114 },
        pp_pop_ms_i_hand: { f: 'pop/ms_i_hand.webp', w: 118, h: 111 },
        pp_pop_ms_i_video: { f: 'pop/ms_i_video.webp', w: 118, h: 110 },
        pp_pop_ms_rim: { f: 'pop/ms_rim.webp', w: 417, h: 50 },
        pp_pop_ms_track: { f: 'pop/ms_track.webp', w: 405, h: 38 },
        pp_pop_ms_fill: { f: 'pop/ms_fill.webp', w: 405, h: 38 },
        pp_pop_ms_coin: { f: 'pop/ms_coin.webp', w: 71, h: 73 },
        pp_pop_ms_claim: { f: 'pop/ms_claim.webp', w: 226, h: 113 },
        pp_pop_ms_claim_off: { f: 'pop/ms_claim_off.webp', w: 211, h: 85 },
        pp_pop_ms_done: { f: 'pop/ms_done.webp', w: 103, h: 93 },
        pp_pop_bk_chest: { f: 'pop/bk_chest.webp', w: 588, h: 302 },
        pp_pop_pf_ring: { f: 'pop/pf_ring.webp', w: 174, h: 170 },
        pp_pop_pf_stats: { f: 'pop/pf_stats.webp', w: 752, h: 271 },
        pp_pop_pf_div: { f: 'pop/pf_div.webp', w: 14, h: 98 },
        pp_pop_pf_coin: { f: 'pop/pf_coin.webp', w: 285, h: 90 },
        pp_pop_ru_wing_l: { f: 'pop/ru_wing_l.webp', w: 97, h: 47 },
        pp_pop_ru_wing_r: { f: 'pop/ru_wing_r.webp', w: 97, h: 48 },
        pp_pop_ru_plaque: { f: 'pop/ru_plaque.webp', w: 262, h: 74, ins: [60, 0, 60, 0] },
        pp_pop_ru_shelf: { f: 'pop/ru_shelf.webp', w: 703, h: 41, ins: [40, 0, 40, 0] },
        pp_pop_ru_prev: { f: 'pop/ru_prev.webp', w: 86, h: 90 },
        pp_pop_ru_next: { f: 'pop/ru_next.webp', w: 88, h: 92 }
    });

    /*
     * Khung tung popup (do tren mockup, khung 889x500): frame = [tam x, tam y, rong, cao] (mep vang ngoai),
     * title = [chu, tam x CHU, tam y CHU, co chu, tam x CARTOUCHE, tam y CARTOUCHE, dai CARTOUCHE], close = tam nut X.
     * Popup can giua theo be ngang man.
     */
    // k = [khung, cartouche, nut X]: moi mockup ve bo popup chung o ti le KHAC mockup pp_leave (do bang
    // matchTemplate goc khung / nut X / hai dau cartouche o nhieu ti le - lob/kscale.py, lob/ttl.py).
    // Co chu tieu de: chu mockup rong hon Merriweather cung chieu cao -> co = min(ti le rong, TB nhan rong-cao)
    // (lob/ttxt.py), KHONG ep/gian ngang.
    var PG = {
        daily: { frame: [445.3, 227.6, 696.2, 329.2], title: ['DAILY BONUS', 445.3, 381.7, 46.8, 444.3, 375.9, 397.7], close: [765.3, 375.9], k: [1.125, 1.231, 1.125] },
        miss: { frame: [444.5, 226.3, 672.2, 347.2], title: ['DAILY MISSIONS', 445.6, 390.6, 39.3, 444.2, 383.8, 394.7], close: [754.3, 383.4], k: [1.025, 1.106, 1.05] },
        bk: { frame: [445.4, 243.8, 472.2, 319.1], title: ['BANKRUPT SUPPORT', 444.4, 393.5, 26.3, 444.2, 388.6, 338.3], close: [650.2, 379.3], k: [1.025, 0.95, 1.025] },
        prof: { frame: [443.3, 246.0, 497.7, 343.7], title: ['PROFILES', 445.3, 407.4, 41.6, 443.6, 402.2, 300.4], close: [664.1, 397.3], k: [1.025, 1.05, 1.025] },
        rules: { frame: [445.5, 248.1, 700.6, 432.0], title: ['GAME RULES', 446.5, 454.6, 46.4, 444.4, 448.6, 398.8], close: [766.5, 445.3], k: [1.125, 1.219, 1.075] }
    };
    // 5 khuc cot cua ui/plaque.webp (558 px) - trung PLQ_CUT trong PusoyPharaoh.title(); hai khuc 1 / 3 gian HOAC CO
    // de cartouche dai dung mockup (title() chi gian theo chu, khong co - mockup PROFILES ngan hon plaque goc).
    var PLQ_CUT = [[0, 130], [130, 205], [205, 353], [353, 428], [428, 558]];

    /** Dung lai thanh cartouche cua node V.title() voi tong dai `len` (don vi trong node, truoc setScale). */
    function ttlLen(node, len) {
        var a = V.IMG.pp_ui_plaque, kids = node.getChildren(), bar = null, i;
        for (i = 0; i < kids.length; i++) if (kids[i] !== node.lb) { bar = kids[i]; break; }
        if (!bar || !a || a.w !== 558 || bar.getChildren().length !== 5) return;
        var tex = bar.getChildren()[0].getTexture();
        var ext = Math.max(-140, len / PX - a.w);
        bar.removeAllChildren(true);
        var cx = -(a.w + ext) / 2;
        for (i = 0; i < PLQ_CUT.length; i++) {
            var c = PLQ_CUT[i], w = c[1] - c[0], add = (i === 1 || i === 3) ? ext / 2 : 0;
            var sp = new cc.Sprite(tex, cc.rect(c[0], 0, w, a.h));
            sp.setAnchorPoint(0, 0.5);
            sp.setScaleX(PX * (w + add + (add ? 1 : 0)) / w);
            sp.setScaleY(PX);
            sp.setPosition((cx - (add ? 0.5 : 0)) * PX, 0);
            bar.addChild(sp, add ? 0 : 1);
            cx += w + add;
        }
    }
    var SHP = cc.color(14, 10, 30), BROWN = cc.color(56, 16, 1);
    var CREAMP = cc.color(250, 240, 196), GOLDP = cc.color(250, 226, 128);

    /**
     * Popup Pharaoh theo toa do mockup: V.popup (man toi + khung 9-slice) + cartouche V.title + nut X rieng (vi tri
     * X tung mockup khac nhau). Noi dung dat bang toa do khung 889 qua p.at(x, y) -> toa do trong p.box (goc = tam
     * khung). o: { onClose, onEnd(start, end) (cham nha - bang luat dung de vuot trang) }.
     */
    function pop(layer, cfg, o) {
        o = o || {};
        var f = cfg.frame, ox = (layer.W - W0) / 2, K = cfg.k || [1, 1, 1];
        var p = V.popup(layer, f[2], f[3], { cy: f[1], noFrame: true });
        // hop popup luon o giua man (p.cx); moi toa do do tu mockup (khung 889) quy ve tam hop that
        var bx = p.cx - ox;
        var fh = new cc.Node();
        fh.setScale(K[0]);
        fh.setPosition(f[0] - bx, 0);
        fh.addChild(V.slice9('pp_ui_frame', f[2] / K[0], f[3] / K[0]));
        p.box.addChild(fh, 0);
        var closed = false;
        var close = function () {
            if (closed) return;
            closed = true;
            p.close();
            if (o.onClose) o.onClose();
        };
        p.node._onBack = close;
        p.node.closePopup = close;
        p.close2 = close;
        p.isClosed = function () { return closed; };
        p.f = f;
        p.ox = ox;
        p.at = function (x, y) { return cc.p(x - bx, y - f[1]); };
        p.abs = function (x, y) { return cc.p(x + ox, y); };
        p.put = function (key, x, y, z) { var q = p.at(x, y); return put(p.box, key, q.x, q.y, z || 2); };
        p.txt = function (s, size, x, y, so, z) { var q = p.at(x, y); return txt(p.box, s, size, q.x, q.y, so, z || 4); };
        if (cfg.title) {
            var T = cfg.title, tq = p.at(T[4], T[5]);
            p.ttl = V.title(p.box, T[0], tq.x, tq.y, { size: T[3] / K[1], z: 5 });
            p.ttl.setScale(K[1]);
            ttlLen(p.ttl, T[6] / K[1]);
            // chu lech khoi tam cartouche nhu mockup (-0,4: tam muc chu Merriweather thap hon tam nhan)
            p.ttl.lb.setPosition((T[1] - T[4]) / K[1], (T[2] - 0.4 - T[5]) / K[1]);
        }
        if (cfg.close) {
            var a = V.IMG.pp_ui_close, cq = p.at(cfg.close[0], cfg.close[1]);
            var xb = V.pill(p.box, 'pp_ui_close', '', a.w * PX * K[2], a.h * PX * K[2], close, { z: 6 });
            xb.setPosition(cq.x, cq.y);
        }
        if (o.onEnd) {
            var t0 = null;
            var sw = cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: false,
                onTouchBegan: function (t) {
                    if (TonkUi.gone(p.node)) { PusoyPharaoh.unlisten(sw); return false; }
                    t0 = t.getLocation();
                    return true;
                },
                onTouchEnded: function (t) { if (t0) o.onEnd(t0, t.getLocation()); t0 = null; }
            });
            cc.eventManager.addListener(sw, -55);
            p.node._fixedLs.push(sw);
        }
        if (TonkUi.popupsOnTop) TonkUi.popupsOnTop(layer, CardTable.Z_POPUP);
        return p;
    }

    /**
     * Nut pill bo popup (V.button) tai toa do khung 889, rong w; `h` khac co goc thi THU CA NUT (giu ti le dau tron).
     * kind 'teal-sans' = pill teal huy hieu video + chu Montserrat (mockup x2 VIDEO).
     */
    var BTN_H0 = { red: 58.4, lapis: 59, gold: 56.1, teal: 55.6, tealp: 56.1 };
    function pbtn(p, kind, label, x, y, w, h, cb, o) {
        o = o || {};
        // 'tealp' = pill teal TRON (khong huy hieu nuong san) + chu Montserrat - huy hieu video gan rieng (popup NE)
        var sans = kind === 'teal-sans' || kind === 'tealp', k0 = kind === 'teal-sans' ? 'teal' : kind;
        var k = h ? h / BTN_H0[k0] : 1;
        var b;
        if (sans) {
            b = V.pill(p.box, 'pp_ui_btn_' + k0, label, w / k, BTN_H0[k0], cb,
                       { size: (o.size || 24) / k, color: cc.color(255, 255, 255), shadowColor: SHP, shDY: 2,
                         tx: (o.tx || 0) / k, ty: (o.ty || 0) / k });
        } else {
            b = V.button(p.box, k0, label, w / k, cb, { size: (o.size || 23) / k, tx: o.tx ? o.tx / k : undefined,
                                                       ty: (o.ty === undefined) ? undefined : o.ty / k });
        }
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        if (k !== 1) b.setScale(k);
        return b;
    }

    /** Nut anh (CLAIM nhiem vu, mui ten) tai toa do khung 889 + chu (serif). */
    function pimg(p, key, x, y, label, cb, o) {
        o = o || {};
        var a = V.IMG[key];
        var b = V.pill(p.box, key, label || '', a.w * PX, a.h * PX, cb,
                       { serif: true, size: o.size || 20, color: o.color, shadowColor: o.shadowColor || SHP,
                         shDY: o.shDY, tx: o.tx, ty: o.ty, z: o.z || 4 });
        var q = p.at(x, y);
        b.setPosition(q.x, q.y);
        return b;
    }

    /** Lam xam ca nut pill (nut CLAIMED). */
    function greyOut(b, c) {
        if (!b || !b.vis) return;
        var kids = b.vis.getChildren();
        for (var i = 0; i < kids.length; i++) if (kids[i] !== b.lb) kids[i].setColor(c || cc.color(120, 120, 120));
    }

    /* ---- "action" cho popup (03/11 khuya, anh: "gui daily, profile them action de wow hon" - luat 19) ---------- */

    /** Khung popup bung vao manh hon (V.popup chi 0,82 -> 1). */
    function bounce(p) {
        p.box.stopAllActions();
        p.box.setScale(0.6);
        p.box.runAction(cc.scaleTo(0.36, 1).easing(cc.easeBackOut()));
    }

    /** Bat cascade opacity ca cay (nut pill: chu nam trong node con cua node con). */
    function cascadeAll(n) {
        n.setCascadeOpacityEnabled(true);
        var k = n.getChildren();
        for (var i = 0; i < k.length; i++) cascadeAll(k[i]);
    }

    /** Node an + nho (`k0` lan co) roi bung ra dung co sau `d` giay; giu co / do mo luc goi. */
    function popIn(n, d, k0) {
        if (!n) return;
        var sc = n.getScale(), op = n.getOpacity();
        cascadeAll(n);
        n.setScale(sc * (k0 || 0.5));
        n.setOpacity(0);
        n.runAction(cc.sequence(cc.delayTime(d), cc.spawn(cc.fadeTo(0.16, op), cc.scaleTo(0.32, sc).easing(cc.easeBackOut()))));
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

    /** Quang vang (qua cau Codex, cong sang) w x h diem tho nhip mai mai sau `d` giay. */
    function glowAt(parent, x, y, w, h, z, d, lo, hi) {
        var ow = V.IMG.pp_fx_orb.w * PX, g = V.fx.additive(V.img('pp_fx_orb')), b = g.getScale();
        g.setPosition(x, y);
        g.setScaleX(b * w / ow);
        g.setScaleY(b * h / ow);
        g.setOpacity(0);
        parent.addChild(g, z);
        g.runAction(cc.sequence(cc.delayTime(d), cc.fadeTo(0.3, hi || 210), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, lo || 90).easing(cc.easeSineInOut()),
                                                     cc.fadeTo(0.8, hi || 210).easing(cc.easeSineInOut()))));
        })));
        return g;
    }

    /**
     * So dem len: chuoi `str` dang "[+-]so[duoi]" (vd "+27", "18 U", "12,450") chay tu 0 toi so that trong `dur` giay
     * sau `d` giay (cham dan ve cuoi); `set(chuoi)` dat chu (fitW...). Khong co so thi dat thang.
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

    /* ---- DAILY BONUS (pp_daily) ---------------------------------------- */
    var DL = {
        x: [174.6, 258.8, 342.6, 426.8, 508.9, 591.5], cardY: 252.0, card7: [695.6, 254.1],
        coin: [[174.2, 265.0], [258.4, 264.5], [342.9, 261.3], [426.2, 260.7], [509.5, 260.7], [592.3, 260.4]],
        chest: [694.4, 256.9], check: [0.7, -4.5], checkK: 0.85,
        dayY: 307.7, daySize: 16, day7: [695.0, 314.8], day7Size: 19.5,
        amtY: 220.8, amtSize: 25, amt7: [692.7, 202.0], amt7Size: 30,
        line: [445.0, 157.1], lineSize: 21.7,
        claim: [333.9, 106.8, 201.6, 68.7], claimSize: 32.4, vid: [549.6, 109.4, 213.6, 68.1], vidSize: 23.3, vidTx: 29.1
    };

    /** 03/11: bam DAILY ngoai sanh luon hien popup nay (trang thai ro tren popup, nhu Gin). */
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

    /**
     * Xu bay ve vi sanh (03/11 khuya, anh: "khi xem free coin ko thay sound tien bay ve"): PusoyPharaoh.flyCoins - dong
     * xu Codex ankh to, xoay, nhieu, bay vong + tieng 'coin' luc bung va moi lan cham vi (vi nay theo tung xu).
     */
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

    V.lobby._dailyPopup = function () {
        var self = this, i;
        if (this._dailyPop) return;
        var p = pop(this, PG.daily, { onClose: function () { self._dailyPop = null; } });
        this._dailyPop = p;
        bounce(p);
        var d = CardProfile.checkinInfo(), can = CardProfile.canCheckin();
        // Chua nhan: o sap nhan (TODAY) = chuoi + 1. DA NHAN hom nay: o TODAY = o vua nhan.
        var streak = can ? ((d.day === CardProfile.today() - 1) ? d.streak + 1 : 1) : (d.streak || 1);
        if (streak > 7) streak = 1;
        var R = CardProfile.CHECKIN_REWARD;
        var DIM = cc.color(190, 190, 190);
        var cur = { x: DL.x[0], y: DL.cardY };
        for (i = 1; i <= 7; i++) {
            var got = can ? (i < streak) : (i <= streak), today = (i === streak);
            var x = (i === 7) ? DL.card7[0] : DL.x[i - 1];
            var art, tile, ck = null, l1, l2;
            if (i === 7) {
                tile = p.put('pp_pop_dl_card7', DL.card7[0], DL.card7[1], today ? 3 : 2);
                art = p.put('pp_pop_dl_chest', DL.chest[0], DL.chest[1], 4);
            } else {
                if (today) tile = p.put('pp_pop_dl_today', x, DL.cardY, 3);
                else tile = p.put(got ? 'pp_pop_dl_card_got' : 'pp_pop_dl_card', x, DL.cardY, 2);
                art = p.put('pp_pop_dl_c' + i, DL.coin[i - 1][0], DL.coin[i - 1][1], 4);
            }
            if (got) {
                art.setColor(DIM);
                ck = p.put('pp_pop_dl_check', x + DL.check[0], ((i === 7) ? DL.chest[1] : DL.cardY) + DL.check[1], 6);
                ck.setScale(ck.getScale() * DL.checkK);
            }
            var dcol = got && !today ? cc.color(226, 194, 124) : today ? cc.color(252, 244, 196) : cc.color(250, 240, 186);
            var acol = got && !today ? cc.color(222, 182, 92) : cc.color(250, 228, 132);
            if (i === 7) {
                l1 = p.txt('DAY 7', DL.day7Size, DL.day7[0], DL.day7[1], { serif: true, color: dcol, shadowColor: SHP }, 5);
                l2 = p.txt('+' + R[6], DL.amt7Size, DL.amt7[0], DL.amt7[1], { serif: true, color: acol, shadowColor: SHP }, 5);
            } else {
                l1 = p.txt('DAY ' + i, DL.daySize, x, DL.dayY, { serif: true, color: dcol, shadowColor: SHP }, 5);
                l2 = p.txt('+' + R[i - 1], DL.amtSize, x, DL.amtY, { serif: true, color: acol, shadowColor: SHP }, 5);
            }
            if (today) cur = { x: x, y: DL.cardY };
            this._ppDayFx(p, i, tile, art, ck, l1, l2, today, got);
        }
        if (!can) {
            // DA NHAN: dong chu dem nguoc toi ngay sau + nut CLAIMED xam (bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var line = p.txt('', DL.lineSize, DL.line[0], DL.line[1], { serif: true, color: CREAMP, shadowColor: SHP });
            var tick = function () {
                if (p.isClosed()) return;
                var u = untilMidnight();
                line.setString('CLAIMED TODAY - DAY ' + nx + ' (+' + R[nx - 1] + ') IN ' + u.txt);
                if (u.s <= 0 || CardProfile.canCheckin()) {
                    p.close2();
                    if (self._syncDaily) self._syncDaily();
                    self._dailyPopup();
                }
            };
            tick();
            line.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
            var b = pbtn(p, 'gold', 'CLAIMED', DL.line[0], DL.claim[1], DL.claim[2] + 30, DL.claim[3], function () { p.close2(); },
                         { size: DL.claimSize - 2 });
            greyOut(b);
            return;
        }
        popIn(p.txt('COME BACK EVERY DAY - DAY 7 GIVES +' + R[6], DL.lineSize, DL.line[0], DL.line[1],
                    { serif: true, color: CREAMP, shadowColor: SHP }), 0.62, 0.6);
        var at = p.abs(cur.x, cur.y);
        var done = function (mul) {
            if (!CardProfile.canCheckin()) return;
            var r = CardProfile.checkin();
            if (mul > 1) CardProfile.addCoins(r.reward * (mul - 1));
            CardProfile.flush();
            self.toast('DAY ' + r.streak + '  +' + (r.reward * mul));
            self._flyCoins(at.x, at.y, Math.min(10, 4 + Math.round(r.reward * mul / 40)), function () { self._sync(); });
        };
        var cb = pbtn(p, 'gold', 'CLAIM', DL.claim[0], DL.claim[1], DL.claim[2], DL.claim[3], function () { p.close2(); done(1); },
                      { size: DL.claimSize });
        var cs = cb.getScale();
        popIn(cb, 0.75, 0.4);
        pulse(cb, cs, 1.2, 1.05, 0.65);
        var vb = pbtn(p, 'teal-sans', 'x2 VIDEO', DL.vid[0], DL.vid[1], DL.vid[2], DL.vid[3], function () {
            p.close2();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: DL.vidSize, tx: DL.vidTx });
        popIn(vb, 0.82, 0.4);
    };

    /**
     * Hieu ung mot o DAILY: o hien LAN LUOT (bung + mo), chu theo sau, dau tick DA NHAN bat ra (to -> vua + sao),
     * xu / ruong chua nhan nhun nhe, o HOM NAY: quang vang tho sau o + o nhip + vet sang quet dinh ky + sao lap lanh.
     */
    V.lobby._ppDayFx = function (p, i, tile, art, ck, l1, l2, today, got) {
        var d0 = 0.14 + (i - 1) * 0.07, ts = tile.getScale(), tp = tile.getPosition(), big = i === 7;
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
        if (big && !got) V.fx.twinkle(p.box, tp.x, tp.y + 2, 120, 110, 5, 0.45, 0, 0.6, d0 + 0.4);
        if (!today) return;
        var w = (big ? 140 : 99), h = (big ? 165 : 175);
        glowAt(p.box, tp.x, tp.y, w * 1.55, h * 1.3, 2, d0 + 0.2, 70, 200);
        pulse(tile, ts, d0 + 0.5, 1.035, 0.75);
        var host = new cc.Node();
        p.box.addChild(host, 4);
        host.runAction(cc.sequence(cc.delayTime(d0 + 0.55), cc.callFunc(function () {
            host.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                V.fx.sweep(host, tp.x, tp.y + 6, w * 0.82, h * 0.42, 0, 0);
            }), cc.delayTime(2.2))));
        })));
        V.fx.twinkle(p.box, tp.x, tp.y + 4, w * 0.95, h * 0.9, 6, 0.3, 0, 0.55, d0 + 0.4);
    };

    /* ---- DAILY MISSIONS (pp_missions) ----------------------------------- */
    var MS = {
        rows: [289.6, 218.2, 147.3], rowX: 444.4, icon: [184.3, -2.3], nameX: 241.3, nameDy: 13.6, nameW: 226, nameSize: 17,
        // 03/11 chieu (anh: "text 2 dong trong bi kich va de mep, nen de progress thap xuong"): thanh + so ha 2,6 du moi
        // hang (mockup -10,4); ten 2 dong co <= 13, cum can giua tai ry + name2, hai dong cach name2Gap x co chu
        // -> long hang (+29,7 .. -28,6 du) chia deu: ~5 du tren chu, 3,5 du chu - thanh, ~5 du duoi thanh.
        bar: [351.7, -13.0, 231.5], barT: [353.0, -13.2], barSize: 15, name2: 13.5, name2Gap: 1.0,
        // mo popup: thanh chay 0 -> tien do trong fillT s, hang dau tre fillD s, moi hang sau tre them fillStep s
        fillT: 0.75, fillD: 0.22, fillStep: 0.14,
        coin: [505.2, -2.6], amt: [528.4, 0.9], amtSize: 16.5, amtMax: 91,
        btn: [682.0, -0.2], btnOff: [682.0, -1.2], claimSize: 20.5, done: [680.3, -1.2],
        sub: [445.0, 341.7], subSize: 21.5, close: [444.4, 87.4, 179.6, 44.3], closeSize: 23.2
    };
    var MS_ICON = { win: 'pp_pop_ms_i_win', hand: 'pp_pop_ms_i_hand', games: 'pp_pop_ms_i_hand', video: 'pp_pop_ms_i_video' };

    /** Ten nhiem vu: mot dong co MS.nameSize, khong vua thi ha co (toi 13), van khong vua thi hai dong. */
    function msName(p, s, ry, col) {
        var probe = V.text('', 20, { serif: true }), k, best, i;
        p.box.addChild(probe);
        var wOf = function (t, size) { probe.setString(t); return probe.getContentSize().width * size / 20; };
        var one = [MS.nameSize, 16, 15, 14, 13];
        var out = null;
        for (k = 0; k < one.length && !out; k++) {
            if (wOf(s, one[k]) <= MS.nameW) out = p.txt(s, one[k], MS.nameX, ry + MS.nameDy, { serif: true, color: col, ax: 0, shadowColor: SHP }, 4);
        }
        if (!out) {
            var ws = s.split(' ');
            for (i = 1; i < ws.length; i++) {
                var l1 = ws.slice(0, i).join(' '), l2 = ws.slice(i).join(' ');
                var m = Math.max(wOf(l1, 1), wOf(l2, 1));
                if (!best || m < best.m) best = { m: m, a: l1, b: l2 };
            }
            var sz = 12;
            var two = [13, 12];
            for (k = 0; k < two.length; k++) if (best.m * two[k] <= MS.nameW) { sz = two[k]; break; }
            // hai dong: cum can giua khoang dinh thanh tien do (da ha) .. vien tren hang - khong cham mep nao
            var g2 = sz * MS.name2Gap / 2;
            out = p.txt(best.a, sz, MS.nameX, ry + MS.name2 + g2, { serif: true, color: col, ax: 0, shadowColor: SHP }, 4);
            var o2 = p.txt(best.b, sz, MS.nameX, ry + MS.name2 - g2, { serif: true, color: col, ax: 0, shadowColor: SHP }, 4);
            out.l2 = o2;
        }
        probe.removeFromParent(true);
        out.setGrey = function () {
            out.setColor(cc.color(176, 172, 164));
            if (out.l2) out.l2.setColor(cc.color(176, 172, 164));
        };
        return out;
    }

    /**
     * Thanh tien do CHUAN (03/11 chieu, anh: "dung progress chuan de khi o giua tien trinh van la mat cat thang dung,
     * chua bo tron"): 3 LOP Codex cung tam - ranh toi < ruot (cc.ProgressTimer kieu THANH, giua chung la mat cat doc)
     * < vien vang RONG ruot de len tren che mep ranh / ruot. (03/11 toi, may that: "phan dat duoc dang de khong khop
     * slot progress" - truoc ruot la nguyen anh thanh day co vien rieng, lech vien ranh 1-2 px.)
     */
    function msBar(parent, x, y) {
        put(parent, 'pp_pop_ms_track', x, y, 0);
        put(parent, 'pp_pop_ms_rim', x, y, 2);
        var pt = new cc.ProgressTimer(TonkUi.sprite('pp_pop_ms_fill'));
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
        p.txt('NEW MISSIONS EVERY DAY', MS.subSize, MS.sub[0], MS.sub[1], { serif: true, color: CREAMP, shadowColor: SHP });
        var list = CardProfile.missions();
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = MS.rows[idx];
                p.put('pp_pop_ms_row' + idx, MS.rowX, ry, 1);
                var ik = MS_ICON[q.kind] || 'pp_pop_ms_i_hand';
                p.put(ik, MS.icon[0], ry + MS.icon[1], 3);
                var nm = msName(p, TgLobby.missionText(q), ry, CREAMP);
                if (q.claimed) nm.setGrey();
                var row = new cc.Node();
                p.box.addChild(row, 3);
                // anim = lan MO popup (03/11 chieu, anh: "mo gui nen them action chay tien do"): thanh chay 0 -> tien do,
                // hang sau tre hon hang truoc; so "x / y" dem theo thanh (nay nhe moi lan tang), thanh DAY thi so doi sang
                // kieu "xong" (nau tren vang). Dung lai sau CLAIM = trang thai cuoi, khong chay lai.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = p.at(MS.bar[0], ry + MS.bar[1]);
                    var pt = msBar(row, bq.x, bq.y);
                    var tq = p.at(MS.barT[0], ry + MS.barT[1]);
                    var lw = txt(row, '', MS.barSize, tq.x, tq.y, { serif: true, color: cc.color(255, 255, 255), shadowColor: SHP }, 3);
                    var ld = txt(row, '', MS.barSize, tq.x, tq.y, { serif: true, color: cc.color(46, 22, 4), shadow: false }, 3);
                    var show = function (n) {
                        lw.setString(n + ' / ' + q.need);
                        ld.setString(n + ' / ' + q.need);
                        lw.setVisible(n < need);
                        ld.setVisible(n >= need);
                    };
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
                                var lb = n >= need ? ld : lw;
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
                    var cq = p.at(MS.coin[0], ry + MS.coin[1]);
                    var cn = put(row, 'pp_pop_ms_coin', cq.x, cq.y, 2);
                    var aq = p.at(MS.amt[0], ry + MS.amt[1]);
                    var am = txt(row, '+' + q.reward + ' COINS', MS.amtSize, aq.x, aq.y, { serif: true, color: GOLDP, ax: 0, shadowColor: SHP }, 3);
                    fitW(am, '+' + q.reward + ' COINS', MS.amtSize, MS.amtMax, 0.75);
                    if (q.claimed) {
                        cn.setColor(cc.color(170, 160, 140));
                        am.setColor(cc.color(200, 184, 140));
                        var dq = p.at(MS.done[0], ry + MS.done[1]);
                        var tk = put(row, 'pp_pop_ms_done', dq.x, dq.y, 3);
                        var s0 = tk.getScale();
                        tk.setScale(s0 * 0.2);
                        tk.runAction(cc.sequence(cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, s0)));
                    }
                };
                build(true);
                if (q.claimed) return;
                var on = q.got >= q.need;
                var b = pimg(p, on ? 'pp_pop_ms_claim' : 'pp_pop_ms_claim_off', MS.btn[0], ry + (on ? MS.btn[1] : MS.btnOff[1]), 'CLAIM', function () {
                    if (q.claimed) return;
                    var got = CardProfile.missionClaim(idx);
                    if (!got) { self.toast('NOT DONE YET'); return; }
                    self.toast('+' + got + ' COINS');
                    b.setVisible(false);
                    nm.setGrey();
                    build();
                    var a = p.abs(MS.btn[0], ry);
                    self._flyCoins(a.x, a.y, Math.min(10, 4 + Math.round(got / 40)), function () { self._sync(); });
                }, { size: MS.claimSize, color: on ? BROWN : cc.color(66, 66, 66),
                     shadowColor: on ? cc.color(255, 228, 150) : cc.color(220, 220, 220), shDY: -1.2, ty: 0.8 });
            })(list[i], i);
        }
        pbtn(p, 'lapis', 'CLOSE', MS.close[0], MS.close[1], MS.close[2], MS.close[3], function () { p.close2(); }, { size: MS.closeSize });
    };

    /* ---- BANKRUPT SUPPORT (pp_bankrupt) ---------------------------------- */
    var BK = {
        head: [448.8, 336.5, 35], chest: [441.0, 259.8], amt: [440.4, 210.6, 54.5], line: [445.3, 172.6, 18],
        claim: [354.2, 129.3, 166.5, 57.5, 25.3], vid: [529.7, 131.7, 176.4, 58.4, 18.9, 22.2]
    };

    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        var p = pop(this, PG.bk, { onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        p.txt('OUT OF COINS?', BK.head[2], BK.head[0], BK.head[1], { serif: true, color: cc.color(250, 228, 150), shadowColor: cc.color(30, 14, 2) }, 4);
        p.put('pp_pop_bk_chest', BK.chest[0], BK.chest[1], 2);
        p.txt('+' + TgKit.SUPPORT_COINS, BK.amt[2], BK.amt[0], BK.amt[1],
              { color: cc.color(255, 214, 84), shadowColor: cc.color(70, 30, 0), outline: cc.color(70, 30, 0), outlineW: 2 }, 5);
        p.txt('ONCE A DAY - GET BACK IN THE GAME', BK.line[2], BK.line[0], BK.line[1], { serif: true, color: CREAMP, shadowColor: SHP });
        var at = p.abs(BK.chest[0], BK.chest[1]);
        var done = function (mul) {
            if (CardProfile.supportClaimed()) return;
            CardProfile.noteSupport();
            CardProfile.addCoins(TgKit.SUPPORT_COINS * mul);
            CardProfile.flush();
            self.toast('+' + (TgKit.SUPPORT_COINS * mul) + ' COINS');
            self._flyCoins(at.x, at.y, Math.min(10, 6 + 2 * mul), function () { self._sync(); });
        };
        pbtn(p, 'gold', 'CLAIM', BK.claim[0], BK.claim[1], BK.claim[2], BK.claim[3], function () { p.close2(); done(1); }, { size: BK.claim[4] });
        pbtn(p, 'teal-sans', 'x2 VIDEO', BK.vid[0], BK.vid[1], BK.vid[2], BK.vid[3], function () {
            p.close2();
            CardAds.reward('card_support_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, { size: BK.vid[4], tx: BK.vid[5] });
    };

    /* ---- NOT ENOUGH COINS (10/11) ---------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay. Khung = BANKRUPT SUPPORT (PG.bk), ruong RONG ben trai (pp_ui_chest - chinh hinh OUT
     * OF COINS trong ban; quang + tia mem nam san trong anh), hai dong TABLE NEEDS / YOU HAVE (so dem len, so cua minh DO),
     * dong goi y (con thieu bao nhieu | het duong: dem nguoc toi qua moi) + 1-2 nut o.acts (choi ban re hon / daily / ho tro /
     * video / CLOSE). Bam nut: dong popup TRUOC roi act.run(x, y) - video thi xu bay tu nut.
     * 10/11 (anh: "ghep popup phai that khop voi demo, cac text va icon trong button phai can chinh giua"): so do tren demo
     * Codex card-reskin-art/gen/ne_demo/demo_pusoy.png (match_demo.py khop mau tung manh + cmp_sheet.py chong 50%).
     * Hai nut CUNG CO w2, doi xung quanh tam popup (demo); mot nut: rong theo chu (chu cach mep >= pad), ti le minR..maxR.
     * Nut video = pill teal TRON + huy hieu RIENG (ui/btn_teal_plain + ui/vid_badge - Codex ve lai tu ui/btn_teal: huy hieu
     * nuong san o dau trai khong cho can giua) -> nhom [huy hieu + chu] can giua mat nut. ty (theo loai nut) / tx (theo
     * nhan), moi thu [mot nut, hai nut] = lech do bang btn_center.py: tam net chu / huy hieu = tam mat nut (<= 0,5 du).
     */
    V.add({
        pp_ui_btn_tealp: { f: 'ui/btn_teal_plain.webp', w: 330, h: 101, ins: [64, 0, 64, 0] },
        pp_ui_vbadge: { f: 'ui/vid_badge.webp', w: 74, h: 51 }      // than huy hieu 68 px + le trong suot 3 px
    });
    var NE = {
        art: [327.7, 272.3], artW: 236,
        r1: 308.3, r2: 259.7, labX: 549.0, labDY: 0.5, labSize: 17.15, labW: 126, coinX: 568.3, coin: 27.2, valX: 586.5, valSize: 31, valW: 72,
        line: [445.1, 202.4], lineSize: 20.2, lineW: 420,
        // hai nut (demo): tam, rong, cao, co chu serif / sans; mot nut: tam x, cao, co chu, ti le rong minR..maxR
        two: [356.0, 533.0], w2: 174, h2: 59, size2: { serif: 17.1, sans: 16.7 },
        one: 444.6, h1: 60, size1: { serif: 19, sans: 19 }, minR: 2.6, maxR: 3.9,
        by: 130.0, pad: 18.5, badgeW: 32.5, badgeGap: 6.9, badgePx: 68, badgeDY: 0.15,
        // lech chu theo loai nut (ty) / theo nhan (tx) - [mot nut, hai nut], du
        ty: { gold: [0.1, -0.5], lapis: [-1.08, -1.1], tealp: [0.7, 0.6] },
        tx: { cheaper: [0, 0], daily: [0, 0], support: [0.58, 0.58], video: [0, -0.87], wait: [0, 0] }
    };
    var NE_GOLD = cc.color(255, 214, 84), NE_GOLD_SH = cc.color(70, 30, 0);
    var NE_RED = cc.color(255, 88, 74), NE_RED_SH = cc.color(64, 6, 4);

    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var g = {};
        for (k in PG.bk) g[k] = PG.bk[k];
        g.title = PG.bk.title.slice();
        g.title[0] = 'NOT ENOUGH COINS';
        var p = pop(this, g, { onClose: function () { self._nePop = null; } });
        this._nePop = p;
        bounce(p);
        // ruong rong (quang vang + tia mem nam san trong anh ruong, nhu demo) bung vao
        var art = p.put('pp_ui_chest', NE.art[0], NE.art[1], 2);
        art.setScale(NE.artW / V.IMG.pp_ui_chest.w);
        popIn(art, 0.12, 0.45);
        // hai dong so: nhan (phai) | dong xu | so (trai) - moi dong bung lan luot, so dem len tu 0, YOU HAVE do
        var rows = [['TABLE NEEDS', o.need, false], ['YOU HAVE', o.have, true]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, q = p.at(NE.coinX, ry);
            var gr = new cc.Node();
            gr.setPosition(q.x, q.y);
            p.box.addChild(gr, 4);
            var lb = txt(gr, '', NE.labSize, NE.labX - NE.coinX, NE.labDY, { serif: true, color: CREAMP, shadowColor: SHP }, 2);
            lb.setAnchorPoint(1, 0.5);
            fitW(lb, rows[k][0], NE.labSize, NE.labW, 0.7);
            var cn = put(gr, 'pp_ui_coin', 0, 0, 1);
            cn.setScale(NE.coin / V.IMG.pp_ui_coin.w);
            var red = rows[k][2];
            var vl = txt(gr, '0', NE.valSize, NE.valX - NE.coinX, 0, { color: red ? NE_RED : NE_GOLD, shadowColor: red ? NE_RED_SH : NE_GOLD_SH,
                                                                       outline: red ? NE_RED_SH : NE_GOLD_SH, outlineW: 1.5 }, 2);
            vl.setAnchorPoint(0, 0.5);
            popIn(gr, 0.22 + 0.12 * k, 0.6);
            (function (vl, v, d) {
                countUp(vl, commas(v), 0.5, d, function (s) { fitW(vl, s, NE.valSize, NE.valW, 0.6); });
            })(vl, rows[k][1], 0.4 + 0.12 * k);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.lineSize, NE.line[0], NE.line[1], { serif: true, color: CREAMP, shadowColor: SHP }, 4);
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
        // nut: nut dau (khong phai video) = vang + nhip; nut thu hai / CLOSE = lapis; video = pill teal tron + huy hieu
        var acts = o.acts.slice(0, 2), n = acts.length, gold = false, h = n > 1 ? NE.h2 : NE.h1, st = n > 1 ? 1 : 0;
        var sp = [], fit = true;
        for (k = 0; k < n; k++) {
            var vid = !!acts[k].ad, kind = vid ? 'tealp' : (acts[k].id === 'wait' || gold) ? 'lapis' : 'gold';
            if (kind === 'gold') gold = true;
            // be rong chu that (nhan tam, khong gan vao cay - chi doc kich thuoc ngay); fx = phan co dinh (2 le + huy hieu)
            var size = (n > 1 ? NE.size2 : NE.size1)[vid ? 'sans' : 'serif'];
            var S = { a: acts[k], kind: kind, size: size, tw: V.text(acts[k].label, size, { serif: !vid }).getContentSize().width,
                      fx: 2 * NE.pad + (vid ? NE.badgeW + NE.badgeGap : 0) };
            if (n > 1 && S.fx + S.tw > NE.w2) fit = false;
            sp.push(S);
        }
        // hai nut vua chu: cung co w2 o hai tam demo; chu dai qua (vd ban re hon + CLAIM DAILY BONUS): chia dai span theo
        // be rong chu, hai nhan cung ti le co. Mot nut: rong theo chu, ti le minR..maxR.
        var gap = NE.two[1] - NE.two[0] - NE.w2, span = NE.two[1] - NE.two[0] + NE.w2, x0 = (NE.two[0] + NE.two[1] - span) / 2;
        if (n === 1) {
            sp[0].w = Math.min(NE.maxR * h, Math.max(NE.minR * h, sp[0].fx + sp[0].tw));
            sp[0].cx = NE.one;
        } else if (fit) {
            sp[0].w = sp[1].w = NE.w2;
            sp[0].cx = NE.two[0];
            sp[1].cx = NE.two[1];
        } else {
            var f2 = (span - gap - sp[0].fx - sp[1].fx) / (sp[0].tw + sp[1].tw);
            sp[0].w = sp[0].fx + sp[0].tw * f2;
            sp[1].w = sp[1].fx + sp[1].tw * f2;
            sp[0].cx = x0 + sp[0].w / 2;
            sp[1].cx = x0 + sp[0].w + gap + sp[1].w / 2;
        }
        for (k = 0; k < n; k++) {
            var T = sp[k];
            (function (a, kind, w, cx, size, tw, f, d) {
                var at = p.abs(cx, NE.by);
                var cb = function () { p.close2(); a.run(at.x, at.y); };
                var dx = NE.tx[a.id] ? NE.tx[a.id][st] : 0;
                var bt = pbtn(p, kind, a.label, cx, NE.by, w, h, cb, { size: size, ty: NE.ty[kind][st], tx: dx });
                if (f < 1 && bt.lb) bt.lb.setScale(f);
                if (kind === 'tealp') {
                    // nhom [huy hieu + chu] rong gw can giua mat nut (toa do trong bt.vis = du / kk, kk = co nut)
                    var kk = h / BTN_H0.tealp, gw = NE.badgeW + NE.badgeGap + tw * f;
                    var bd = V.img('pp_ui_vbadge');
                    bd.setScale(NE.badgeW / kk / NE.badgePx);
                    bd.setPosition((NE.badgeW - gw) / 2 / kk, NE.badgeDY / kk);
                    bt.vis.addChild(bd, 1);
                    bt.lb.setPositionX(((gw - tw * f) / 2 + dx) / kk);
                }
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                var bs = bt.getScale();
                popIn(bt, d, 0.4);
                if (kind === 'gold') pulse(bt, bs, d + 0.45, 1.05, 0.65);
            })(T.a, T.kind, T.w, T.cx, T.size, T.tw, Math.min(1, (T.w - T.fx) / T.tw), 0.6 + 0.08 * k);
        }
    };

    /* ---- PROFILES (pp_profiles) ------------------------------------------ */
    var PF = {
        ring: [292.0, 335.4], av: 80, you: [406.2, 332.7, 43.4], div: [475.4, 331.0], coin: [568.3, 332.2],
        num: [587.4, 333.6, 25], numMax: 100,
        stats: [441.0, 213.0], labX: 336.2, valX: 621.5, rows: [267.1, 233.3, 196.8, 164.4], labSize: 21.4, valSize: 25.3, valMax: 110,
        close: [442.8, 110.8, 190.9, 51.6, 28.8]
    };

    /**
     * Bon hang that cua Pusoy (CardProfile.stats('pusoy') = { played, netUnits, bestHand, scoops }; ban ghi chi
     * cong o PusoyController.noteHand). Pusoy KHONG ghi so tran thang (noteResult chi cham diem tay nghe + nhiem
     * vu), nen khong co WON / WIN RATE that - dung bon so co that, hinh nhu mockup: VAN DA CHOI / QUET (an ca 3 chi
     * mot doi thu) / DON VI RONG / VAN LON NHAT (don vi).
     */
    V.lobby._ppStatRows = function () {
        var s = CardProfile.stats('pusoy');
        var nu = s.netUnits | 0, best = s.bestHand | 0;
        return [
            ['HANDS PLAYED', '' + (s.played | 0)],
            ['SCOOPS', '' + (s.scoops | 0)],
            ['NET UNITS', (nu > 0 ? '+' : '') + nu],
            ['BEST HAND', (best > 0 ? '+' : '') + best + ' U']
        ];
    };

    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        var rows = this._ppStatRows();
        var p = pop(this, PG.prof, { onClose: function () { self._sheet = null; } });
        // `_sheet` la co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close2(); } };
        // 03/11 khuya (anh: "gui daily, profile them action de wow hon"): khung bung vao; vong avatar SANG (quang tho +
        // tia xoay cham + sao); so xu + so lieu DEM LEN; hang thong ke truot vao lan luot; dong xu lat mot vong khi dem xong.
        // (Pusoy khong ghi so tran thang -> khong co thanh WIN RATE de chay day.)
        bounce(p);
        var q = p.at(PF.ring[0], PF.ring[1]);
        var rays = V.fx.additive(V.img('pp_fx_rays')), rs = rays.getScale() * 0.6;
        rays.setPosition(q.x, q.y);
        rays.setScale(rs * 0.5);
        rays.setOpacity(0);
        p.box.addChild(rays, 1);
        rays.runAction(cc.sequence(cc.delayTime(0.2), cc.spawn(cc.fadeTo(0.4, 110), cc.scaleTo(0.4, rs).easing(cc.easeSineOut()))));
        rays.runAction(cc.repeatForever(cc.rotateBy(26, 360)));
        glowAt(p.box, q.x, q.y, 150, 150, 1, 0.2, 80, 190);
        var av = TonkUi.icon('avatar_me', PF.av, PF.av);
        av.setPosition(q.x, q.y);
        p.box.addChild(av, 2);
        var ring = p.put('pp_pop_pf_ring', PF.ring[0], PF.ring[1], 3);
        popIn(av, 0.12, 0.4);
        popIn(ring, 0.12, 0.4);
        var rg = V.fx.additive(V.img('pp_pop_pf_ring'));
        rg.setPosition(ring.getPosition());
        rg.setOpacity(0);
        p.box.addChild(rg, 4);
        rg.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () {
            rg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 120).easing(cc.easeSineInOut()), cc.fadeTo(0.9, 0).easing(cc.easeSineInOut()),
                                                      cc.delayTime(0.6))));
        })));
        V.fx.twinkle(p.box, q.x, q.y, 120, 120, 5, 0.4, 0, 0.55, 0.5);
        popIn(p.txt('YOU', PF.you[2], PF.you[0], PF.you[1], { serif: true, color: cc.color(250, 222, 120), shadowColor: cc.color(30, 14, 2) }), 0.22, 0.5);
        popIn(p.put('pp_pop_pf_div', PF.div[0], PF.div[1], 3), 0.26, 0.5);
        var coin = p.put('pp_pop_pf_coin', PF.coin[0], PF.coin[1], 3), ck0 = coin.getScale();
        popIn(coin, 0.3, 0.3);
        var num = p.txt('', PF.num[2], PF.num[0], PF.num[1], { serif: true, color: CREAMP, shadowColor: SHP });
        countUp(num, commas(CardProfile.coins()), 0.9, 0.35, function (v) { fitW(num, v, PF.num[2], PF.numMax, 0.6); }, function () {
            if (TonkUi.gone(coin)) return;
            coin.runAction(cc.sequence(cc.scaleTo(0.12, ck0 * 0.1, ck0), cc.scaleTo(0.12, ck0, ck0), cc.scaleTo(0.12, ck0 * 0.1, ck0),
                                       cc.scaleTo(0.12, ck0, ck0), cc.scaleTo(0.1, ck0 * 1.15), cc.scaleTo(0.14, ck0)));
            var cq = coin.getPosition();
            V.fx.stars(p.box, cq.x, cq.y, 6, 6, 40, 0.5, 0.5);
        });
        p.put('pp_pop_pf_stats', PF.stats[0], PF.stats[1], 1);
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var d = 0.4 + i * 0.12;
            var lb = p.txt(rows[i][0], PF.labSize, PF.labX, PF.rows[i], { serif: true, color: CREAMP, ax: 0, shadowColor: SHP });
            lb.setCascadeOpacityEnabled(true);
            lb.setOpacity(0);
            lb.setPositionX(lb.getPositionX() - 40);
            lb.runAction(cc.sequence(cc.delayTime(d), cc.spawn(cc.fadeIn(0.2), cc.moveBy(0.32, 40, 0).easing(cc.easeBackOut()))));
            // so lieu: chu dam KHONG chan (Montserrat ExtraBold) nhu mockup; nhan: serif
            var vl = p.txt(rows[i][1], PF.valSize, PF.valX, PF.rows[i], { color: cc.color(255, 255, 255), ax: 1, shadowColor: SHP });
            (function (vl, str, d) {
                vl.setCascadeOpacityEnabled(true);
                vl.setOpacity(0);
                vl.runAction(cc.sequence(cc.delayTime(d), cc.fadeIn(0.15)));
                countUp(vl, str, 0.7, d, function (v) { fitW(vl, v, PF.valSize, PF.valMax, 0.6); }, function () {
                    if (TonkUi.gone(vl)) return;
                    var s0 = vl.getScale();
                    vl.runAction(cc.sequence(cc.scaleTo(0.08, s0 * 1.2), cc.scaleTo(0.16, s0).easing(cc.easeBackOut())));
                });
            })(vl, rows[i][1], d + 0.1);
        }
        popIn(pbtn(p, 'lapis', 'CLOSE', PF.close[0], PF.close[1], PF.close[2], PF.close[3], function () { p.close2(); }, { size: PF.close[4] }), 0.9, 0.4);
    };

    /* ---- GAME RULES (pp_rules) - dung chung SANH + BAN ------------------- *
     * Noi dung = trang luat THAT (PusoyTable.rulesPages(unit, scoopBonus): head / blocks / tail), chi doi HINH theo
     * mockup trang 1: tieu de phu vang giua hai canh, doan chu kem, moi hang bai = bien nhan (9-slice) + la bai that
     * (CardSprite, bo bai Pharaoh) dung tren ke vang + ghi chu nghieng; dong FOUL do nghieng. Trang 2 (HAND RANKS) va
     * 3 (COINS) khong co mockup rieng - dung cung bo manh, bo cuc hai cot / bang.
     */
    var RU = {
        sub: [444.2, 397.9, 28.4], wingGap: 14,
        para: [147.0, 368.8], paraW: 600, paraSize: 17.6, paraLH: 19.7,
        // la: tam la dau x0, buoc dx, mep tren `top`, ti le k (CardSprite.W 72 -> rong 53,8 / 61 du nhu mockup)
        rows3: [
            { plq: [231.5, 303.8, 136.6], shelf: [437.5, 280.4, 216.4, 0.78], cards: [374.1, 62.8], top: 331.6, k: 0.747, note: [624.4, 307.6] },
            { plq: [212.4, 242.5, 140.0], shelf: [449.4, 217.6, 337.4, 0.82], cards: [323.8, 62.05], top: 269.1, k: 0.747, note: [680.0, 246.8] },
            { plq: [199.9, 173.6, 127.9], shelf: [450.8, 138.6, 387.7, 0.82], cards: [303.6, 70.9], top: 204.0, k: 0.847, note: [701.5, 176.5] }
        ],
        plqSize: 18.2, noteSize: 16.3, noteW: 129,
        foul: [448.0, 117.5, 14.6], foulW: 630,
        // 03/11 khuya (anh: "game rule thua nut close, de chuyen trang o giua" - Gin cung tung bi): bo CLOSE (nut X la du),
        // cum < n/m > canh giua popup (PG.rules.frame x 445.5)
        prev: [381.6, 75.2], next: [509.8, 75.8], page: [445.5, 76.4, 21]
    };
    var RU_GOLD = cc.color(250, 216, 96), RU_BODY = cc.color(248, 242, 222), RU_NOTE = cc.color(246, 226, 160),
        RU_RED = cc.color(240, 104, 92);

    /** Chu nhieu dong CAN TRAI tu xuong dong theo maxW (do bang nhan tam). Tra chieu cao da dung. */
    function para(parent, s, size, maxW, x, yTop, o) {
        o = o || {};
        var lh = o.lh || size * 1.31;
        var probe = V.text('', size, { serif: o.serif !== false, bold: o.bold });
        parent.addChild(probe);
        var meas = function (t) { probe.setString(t); return probe.getContentSize().width; };
        var ws = ('' + s).split(' '), lines = [], cur = '';
        for (var i = 0; i < ws.length; i++) {
            var tryS = cur ? cur + ' ' + ws[i] : ws[i];
            if (cur && meas(tryS) > maxW) { lines.push(cur); cur = ws[i]; } else cur = tryS;
        }
        if (cur) lines.push(cur);
        probe.removeFromParent(true);
        if (o.dry) return lines.length * lh;
        for (i = 0; i < lines.length; i++) {
            var t = V.text(lines[i], size, { serif: o.serif !== false, bold: o.bold, color: o.color || RU_BODY,
                                            ax: o.center ? 0.5 : 0, shadowColor: SHP });
            t.setPosition(x, yTop - lh * (i + 0.5));
            if (o.skew) t.setSkewX(o.skew);
            parent.addChild(t, o.z || 3);
        }
        return lines.length * lh;
    }

    /** Bien nhan hang (9-slice) rong w, chu `s` vang kem, tam (x, y) trong `parent`. */
    function plaque(parent, s, x, y, w, size, k, font) {
        k = k || 1;
        var hold = new cc.Node();
        hold.setPosition(x, y);
        hold.setScale(k);
        parent.addChild(hold, 3);
        var a = V.IMG.pp_pop_ru_plaque;
        hold.addChild(TonkUi.slice('pp_pop_ru_plaque', w / k, a.h * PX, PX), 0);
        var t = V.text(s, size / k, { serif: true, font: font, color: RU_GOLD, shadowColor: SHP });
        t.setPosition(0, 0.8);
        hold.addChild(t, 1);
        fitW(t, s, size / k, (w - 22) / k, 0.7);     // chu khong tran khoi long bien (tru hai dau bien)
        return hold;
    }

    /** Ke vang 9-slice rong w tam (x, y). */
    function shelf(parent, x, y, w, k, sy) {
        k = k || 1;
        var a = V.IMG.pp_pop_ru_shelf;
        var s = TonkUi.slice('pp_pop_ru_shelf', w / k, a.h * PX, PX);
        var hold = new cc.Node();
        hold.setPosition(x, y);
        hold.setScale(k);
        if (sy) hold.setScaleY(k * sy);     // go ke mockup mong hon manh Codex (~0,8)
        hold.addChild(s);
        parent.addChild(hold, 6);
        return hold;
    }

    /**
     * Mot hang la bai dung tren ke: la that (CardSprite) ti le k, tam la dau tien x0, buoc dx, mep tren `top`; phan
     * duoi la khuat sau ke (cat bang ccui.Layout scissor tai mep duoi = giua ke) - nhu mockup, la "dung" sau go ke.
     */
    function cardRow(parent, cards, x0, dx, top, k, cutY) {
        var cw = CardSprite.W * k, ch = CardSprite.H * k, n = cards.length, i;
        var lay = new ccui.Layout();
        var lx = x0 - cw / 2 - 4, rw = (n - 1) * dx + cw + 8;
        lay.setContentSize(cc.size(rw, top + 4 - cutY));
        lay.setPosition(lx, cutY);
        lay.setClippingEnabled(true);
        parent.addChild(lay, 4);
        for (i = 0; i < n; i++) {
            if (cards[i] < 0) continue;
            var sp = new CardSprite(cards[i], true);
            sp.setScale(k);
            sp.setPosition(x0 + dx * i - lx, top - ch / 2 - cutY);
            lay.addChild(sp, i);
        }
        return lay;
    }

    /** Ke mot trang luat vao `body` (toa do khung 889 -> qua p.at). Tra ve so trang con (khong dung). */
    function ruPage(p, body, pg) {
        var A = function (x, y) { return p.at(x, y); };
        var items = [], tail = pg.tail || [], i, j, q;
        for (i = 0; pg.head && i < pg.head.length; i++) items.push(pg.head[i]);
        var paras = [], hands = [], table = [], after = [];
        for (i = 0; i < items.length; i++) {
            var b = items[i];
            if (b.h !== undefined || b.h2 !== undefined || b.gap !== undefined) continue;
            if (b.cards) hands.push(b);
            else if (b.r) table.push(b);
            else if (b.t !== undefined) (table.length ? after : paras).push(b.t);
        }
        // doan mo dau
        var yy = RU.para[1] + RU.paraLH / 2;
        for (i = 0; i < paras.length; i++) {
            q = A(RU.para[0], yy);
            yy -= para(body, paras[i], RU.paraSize, RU.paraW, q.x, q.y, { lh: RU.paraLH }) / 1;
        }
        if (hands.length && !pg.blocks) {
            // TRANG 1 (mockup): 3 hang kim tu thap
            for (i = 0; i < hands.length && i < RU.rows3.length; i++) {
                var h = hands[i], L = RU.rows3[i];
                q = A(L.plq[0], L.plq[1]);
                plaque(body, h.lab, q.x, q.y, L.plq[2], RU.plqSize);
                var c0 = A(L.cards[0], L.top), sq = A(L.shelf[0], L.shelf[1]);
                cardRow(body, h.cards, c0.x, L.cards[1], c0.y, L.k, sq.y);
                shelf(body, sq.x, sq.y, L.shelf[2], 1, L.shelf[3]);
                if (h.note) {
                    var nq = A(L.note[0], L.note[1]);
                    var nh = para(body, h.note, RU.noteSize, RU.noteW, nq.x, 0, { dry: true, lh: RU.noteSize * 1.15 });
                    para(body, h.note, RU.noteSize, RU.noteW, nq.x, nq.y + nh / 2, { center: true, lh: RU.noteSize * 1.15, color: RU_NOTE, skew: 10 });
                }
            }
            for (i = 0; i < tail.length; i++) {
                if (tail[i].t === undefined) continue;
                var fh = para(body, tail[i].t, RU.foul[2], RU.foulW, 0, 0, { dry: true, lh: RU.foul[2] * 1.2 });
                q = A(RU.foul[0], RU.foul[1] + (fh - RU.foul[2] * 1.2) / 2);
                para(body, tail[i].t, RU.foul[2], RU.foulW, q.x, q.y + RU.foul[2] * 0.6, { center: true, lh: RU.foul[2] * 1.2, color: RU_RED, skew: 10 });
            }
            return;
        }
        if (pg.blocks) {
            // TRANG 2 (khong co mockup - dung bo manh trang 1): hai cot x 5 hang. Moi o: bien nhan (chu Merriweather
            // Cond cho vua bien) + ghi chu nghieng ngay duoi bien, 5 la that dung tren ke ben phai.
            var COLX = [128, 452], ROW0 = 330, STEP = 47.5, K = 0.42, PW = 120;
            var cwid = CardSprite.W * K, step = cwid + 2.8;
            for (j = 0; j < pg.blocks.length && j < 2; j++) {
                for (i = 0; i < pg.blocks[j].length; i++) {
                    var hb = pg.blocks[j][i], cx = COLX[j], cy = ROW0 - STEP * i;
                    q = A(cx + PW / 2, cy + 7);
                    var pl = plaque(body, hb.lab, q.x, q.y, PW, 10.5, 0.62, V.TITLE);
                    var x1 = cx + PW + 10 + cwid / 2;
                    var sh = A(x1 + 2 * step, cy - 14);
                    var top = A(0, cy + 18).y;
                    cardRow(body, hb.cards, A(x1, 0).x, step, top, K, sh.y);
                    shelf(body, sh.x, sh.y, 4 * step + cwid + 12, 0.6, 0.82);
                    if (hb.note) {
                        var nn = A(cx + PW / 2, cy - 13.5);
                        var nt = txt(body, hb.note, 10, nn.x, nn.y, { serif: true, color: RU_NOTE, shadowColor: SHP }, 3);
                        fitW(nt, hb.note, 10, PW, 0.7);
                        nt.setSkewX(10);
                    }
                }
            }
            return;
        }
        if (table.length) {
            // TRANG 3: bang KET QUA | VOI MOT DOI THU tren cac bang lapis
            var TX = [176, 520], ty = yy - 14;
            // bang lapis cua bo chung (ui/row_lapis.webp) - chi ve khi file co that (ban hien tai chua co)
            var rowArt = !!V.IMG.pp_ui_row_lapis && (typeof jsb === 'undefined' || !jsb.fileUtils ||
                         jsb.fileUtils.isFileExist(V.DIR + V.IMG.pp_ui_row_lapis.f));
            for (i = 0; i < table.length; i++) {
                var row = table[i], hdr = !!row.head;
                var rq = A(445, ty);
                if (!hdr && rowArt) {
                    var bar = V.img('pp_ui_row_lapis');
                    bar.setScaleX(bar.getScaleX() * 560 / (V.IMG.pp_ui_row_lapis.w * PX));
                    bar.setScaleY(bar.getScaleY() * 24 / (V.IMG.pp_ui_row_lapis.h * PX));
                    bar.setPosition(rq.x, rq.y);
                    body.addChild(bar, 2);
                }
                for (j = 0; j < row.r.length; j++) {
                    var cel = row.r[j], tx0 = (cel.x > 0) ? TX[1] : TX[0] + (row.ind ? 6 : 0);
                    var tq2 = A(tx0, ty);
                    var lab = V.text(cel.t, hdr ? 14.5 : 15.5, { serif: true, color: hdr ? RU_GOLD : (cel.gold ? RU_GOLD : RU_BODY), ax: 0, shadowColor: SHP });
                    lab.setPosition(tq2.x + (cel.coin ? 16 : 0), tq2.y);
                    body.addChild(lab, 3);
                    if (cel.coin) {
                        var cs = V.img('pp_ui_coin');
                        cs.setScale(cs.getScale() * 16 / (V.IMG.pp_ui_coin.w * PX));
                        cs.setPosition(tq2.x + 6, tq2.y);
                        body.addChild(cs, 3);
                    }
                }
                ty -= hdr ? 26 : 27;
            }
            ty -= 4;
            for (i = 0; i < after.length; i++) {
                q = A(RU.para[0], ty);
                ty -= para(body, after[i], 15, RU.paraW, q.x, q.y, { lh: 18.5 });
            }
        }
    }

    V.openRules = function (layer) {
        if (!layer || layer._ppRules) return null;
        var pages = layer.rulesPages ||
                    (layer.cfg && layer.cfg.rulesPages ? layer.cfg.rulesPages() : null) ||
                    (typeof PusoyTable !== 'undefined' && PusoyTable.rulesPages ? PusoyTable.rulesPages(10, 3) : null);
        if (!pages || !pages.length) return null;
        var page = 0, body = null, p;
        var turn = function (d) {
            page = (page + d + pages.length) % pages.length;
            render();
            if (body) {
                var x0 = body.getPositionX();
                body.setPositionX(x0 + (d > 0 ? 44 : -44));
                body.runAction(cc.moveTo(0.16, x0, body.getPositionY()).easing(cc.easeSineOut()));
            }
        };
        p = pop(layer, PG.rules, {
            onClose: function () { layer._ppRules = null; },
            onEnd: function (a, b) {
                var dx = b.x - a.x, dy = b.y - a.y;
                if (Math.abs(dx) >= 40 && Math.abs(dx) >= Math.abs(dy) * 1.2) { turn(dx < 0 ? 1 : -1); return; }
                // cham BAT DAU ngoai khung = dong (nhu TgKit)
                if (Math.abs(a.x - (p.f[0] + p.ox)) > p.w / 2 || Math.abs(a.y - p.cy) > p.h / 2) p.close2();
            }
        });
        layer._ppRules = p;
        p.turn = function (d) { turn(d); };
        var sq = p.at(RU.sub[0], RU.sub[1]);
        var sub = txt(p.box, '', RU.sub[2], sq.x, sq.y, { serif: true, color: RU_GOLD, shadowColor: cc.color(30, 14, 2) }, 4);
        var wl = p.put('pp_pop_ru_wing_l', 0, RU.sub[1] - 1.8, 3), wr = p.put('pp_pop_ru_wing_r', 0, RU.sub[1] - 2.0, 3);
        var lbPage = p.txt('', RU.page[2], RU.page[0], RU.page[1], { serif: true, color: cc.color(250, 246, 236), shadowColor: SHP }, 5);
        pimg(p, 'pp_pop_ru_prev', RU.prev[0], RU.prev[1], '', function () { turn(-1); });
        pimg(p, 'pp_pop_ru_next', RU.next[0], RU.next[1], '', function () { turn(1); });
        var render = function () {
            var pg = pages[page];
            sub.setString(pg.title || 'RULES');
            var hw = sub.getContentSize().width / 2, wg = V.IMG.pp_pop_ru_wing_l.w * PX / 2;
            wl.setPositionX(sq.x - hw - RU.wingGap - wg);
            wr.setPositionX(sq.x + hw + RU.wingGap + wg);
            lbPage.setString((page + 1) + ' / ' + pages.length);
            if (body) body.removeFromParent(true);
            body = new cc.Node();
            p.box.addChild(body, 3);
            ruPage(p, body, pg);
        };
        render();
        return p.node;
    };

    /* ---- NPC SONG (pusoy-reskin-art/npc: s1_align -> s2_keys -> s3_head -> s4_cut -> s5_js; xem thu s6_prev) ---- */
    V.add({
        pp_lb_npcfx: { f: 'lobby/npcfx.webp', w: 529, h: 795 }
    });

    /**
     * Toa do = diem thiet ke TUONG DOI goc than (G.npc = giua mep day sprite than, y len): head = tam dau cung,
     * band = tam dai co, piv = truc quay (chan co), eye / mouth = tam manh mat / mieng. ang = goc 9 khung dai co (do,
     * + = chieu kim dong ho = setRotation +). R = o [x, y, w, h] (px) cua tung manh trong tam npcfx.webp.
     * SWAY = chu ky lac dau (giay).
     */
    V.NPC = {
        head: [7.22, 298.06], band: [7.22, 221.67], piv: [9.55, 214.64], eye: [-11.67, 288.06], mouth: [-3.89, 257.22],
        ang: [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6],
        R: {
            hdr: [0, 0, 283, 235], hb0: [0, 237, 283, 60], hb1: [0, 299, 283, 60], hb2: [0, 361, 283, 60],
            hb3: [0, 423, 283, 60], hb4: [0, 485, 283, 60], hb5: [0, 547, 283, 60], hb6: [0, 609, 283, 60],
            hb7: [0, 671, 283, 60], hb8: [0, 733, 283, 60], ey_b1: [285, 0, 121, 65], ey_k1: [285, 134, 121, 65],
            ey_b2: [408, 0, 121, 65], ey_k2: [408, 134, 121, 65], ey_w1: [285, 402, 121, 65], ey_w2: [408, 402, 121, 65],
            ey_k3: [285, 201, 121, 65], ey_g1: [285, 67, 121, 65], ey_g2: [408, 67, 121, 65], ey_k4: [408, 201, 121, 65],
            ey_l1: [408, 268, 121, 65], ey_l2: [285, 335, 121, 65], ey_l3: [408, 335, 121, 65], ey_k5: [285, 268, 121, 65],
            mo_l1: [368, 469, 81, 56], mo_l2: [285, 527, 81, 56], mo_l3: [368, 527, 81, 56], mo_k5: [285, 469, 81, 56]
        },
        SWAY: 6.2,
        EYES: ['b1', 'k1', 'b2', 'k2', 'w1', 'w2', 'k3', 'g1', 'g2', 'k4', 'l1', 'l2', 'l3', 'k5'],
        MOUTHS: ['l1', 'l2', 'l3', 'k5']
    };
    (function () {
        var blink = [['b1', null, 0.035], ['k1', null, 0.035], ['b2', null, 0.035], ['k2', null, 0.07],
                     ['b2', null, 0.035], ['k1', null, 0.035], ['b1', null, 0.035]];
        var wink = [['w1', null, 0.05], ['w2', null, 0.05], ['k3', null, 0.6], ['w2', null, 0.05], ['w1', null, 0.05]];
        var dreamy = [['b1', null, 0.07], ['k1', null, 1.0], ['b1', null, 0.07]];
        // 06/11 (anh: "tat ca cac game bo frame cuoi to lo luoi va liec nhin, trong ghe lam"): bo khung k5 (mieng ha to)
        // va nhip liec (g1 / g2 / k4) - dinh cuoi = mat cuoi l3 + mieng KHEP l1.
        var laugh = [['l1', 'l1', 0.08], ['l2', 'l1', 0.08], ['l3', 'l1', 1.1], ['l2', 'l1', 0.08], ['l1', 'l1', 0.08]];
        var idle = function (sec) { return [[null, null, sec]]; };
        /** Nhip mat (~17 s): dung - chop - nhay mat - chop doi - cuoi - lim dim - chop. */
        V.NPC.SEQ = [].concat(idle(1.8), blink, idle(2.8), wink, idle(1.4), blink, idle(0.22), blink,
                              idle(1.5), laugh, idle(1.2), dreamy, idle(1.1), blink, idle(1.9));
    })();
    /* ---- het NPC SONG ---- */

    /**
     * Cau chao (Montserrat du glyph): [dong 1, dong 2, dau sau ten game]. Ten game (cfg.title) in DO, to, dong rieng -
     * nhu mockup pp_bubble. Lan dau = dung cau cua mockup.
     */
    V.GREET_FIRST = [
        ['Welcome, my lucky one!', 'Ready to split your cards in', '?']
    ];
    V.GREET_BACK = [
        ['Welcome back, my lucky one!', 'Ready for another round of', '?'],
        ['The gods smile on you today!', 'Shall we split the cards in', '?'],
        ['There you are, my lucky one!', 'The pharaoh\'s gold awaits in', '?'],
        ['Your seat by the Nile is ready.', 'Feeling lucky tonight in', '?']
    ];
    V.GREET_DIM = 110;      // nen + nut toi con ~57 %
    V.GREET_HOLD = 2.4;     // giu sau khi go xong (cham la dong ngay)
    V.ENTER_LOCK = 0.62;    // 05/11: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai SAU CardLobby.onEnter
})();
