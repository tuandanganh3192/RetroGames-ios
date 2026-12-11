/**
 * Klondike (Solitaire) - KlondikeGoldLobby.js - SANH theme KLONDIKE GOLD RUSH 1898 (mockup gen/kb_lobby, kb_leave, kb_stats -
 * anh duyet 06/11; anh: "sua lai cho setup duoi nut play sao cho dep va de dung hon").
 *
 * `KlondikeGold.lobby` = bo ham GHI DE cung ten cua CardLobby (tron o `extend(...)` cua KlondikeLobby.js; ham cua chinh
 * KlondikeLobby bi de thi giu ten `_kg<ten>`). KHONG ghi de ctor / onEnter / onExit. CardLobby.ctor goi lan luot
 * _layout -> _buildFelt -> _buildTopBar -> _buildNpc -> _buildSummary -> _buildPlay -> _buildBottomBar -> _initInput ->
 * _sync; onEnter goi _sync + _intro - file nay thay tung khuc, giu nguyen _initInput (cham BACK / vi o thanh tren, phim
 * back) va _play / _tapDaily (luong DAILY 3 trang thai) cua CardLobby.
 *
 * Bo cuc DOC 500 x 889 | 1111 (diem, do tren mockup crop 864x1536 / 1,728): thanh tren + logo bam DINH; PLAY + cum
 * GAME SETUP + thanh duoi bam DAY; nen phong + hostess phu kieu cover neo giua (kho 1111: phong + hostess to x1,25).
 * Cum GAME SETUP MOI (thay the SETUP + bang SETUP): 2 hang o chon ngay [FLIP 1 | FLIP 3], [EASY | NORMAL | HARD] - cham
 * la doi + luu ho so, o chon vang + quang, dong ghi chu doi theo lua chon.
 * Moi hinh tu Codex (klondike-reskin-art/lb: lb_frames / lb_tiles / lb_icons / lb_door, cut_lb.py); chu dong ve bang
 * code (KlondikeGold.text: Merriweather Black / Montserrat). ES5 thuan, khong trung khoa object literal.
 */
(function () {
    if (typeof KlondikeGold === 'undefined') return;
    var KG = KlondikeGold, COL = KG.COL, PX = KG.PX;

    KG.add({
        // nen phong + hostess + logo: agent ART (ASSETS_ART.md muc 3, 4)
        kg_lb_bg: { f: 'lb/bg.webp', w: 864, h: 1536 },
        kg_lb_logo: { f: 'word/logo.webp', w: 629, h: 179 },
        kg_npc: { f: 'npc/npc.webp', w: 867, h: 506 },
        kg_npcb: { f: 'npc/npcb.webp', w: 867, h: 689 },
        kg_npcfx: { f: 'npc/npcfx.webp', w: 615, h: 679 },
        // lb/lb_frames (Codex nen trong suot)
        kg_lb_top: { f: 'lb/lb_top.webp', w: 910, h: 101 },
        kg_lb_play: { f: 'lb/lb_play.webp', w: 775, h: 166 },
        kg_lb_panel: { f: 'lb/lb_panel.webp', w: 805, h: 346 },
        kg_lb_bar: { f: 'lb/lb_bar.webp', w: 883, h: 159 },
        // lb/lb_tiles
        kg_lb_tile_gold: { f: 'lb/lb_tile_gold.webp', w: 240, h: 89, ins: [20, 20, 20, 20] },
        kg_lb_tile_wood: { f: 'lb/lb_tile_wood.webp', w: 240, h: 89, ins: [20, 20, 20, 20] },
        kg_lb_glow: { f: 'lb/lb_glow.webp', w: 360, h: 204 },
        kg_lb_nugget: { f: 'lb/lb_nugget.webp', w: 42, h: 30 },
        kg_lb_card1: { f: 'lb/lb_card1.webp', w: 60, h: 82 },
        kg_lb_card3: { f: 'lb/lb_card3.webp', w: 128, h: 82 },
        // lb/lb_icons
        kg_lb_ic_daily: { f: 'lb/lb_ic_daily.webp', w: 92, h: 97 },
        kg_lb_ic_shop: { f: 'lb/lb_ic_shop.webp', w: 154, h: 120 },
        kg_lb_ic_stats: { f: 'lb/lb_ic_stats.webp', w: 92, h: 94 },
        kg_lb_dot: { f: 'lb/lb_dot.webp', w: 38, h: 39 },
        kg_lb_check: { f: 'lb/lb_check.webp', w: 42, h: 43 },
        kg_lb_trophy: { f: 'lb/lb_trophy.webp', w: 136, h: 138 },
        kg_lb_bubble: { f: 'lb/lb_bubble.webp', w: 456, h: 212, ins: [100, 48, 50, 52] },   // trai / duoi: o goc chua ca duoi
        // lb/lb_door (mockup kb_leave: cua vom he mo, den tuong, chau hoa)
        kg_lb_door: { f: 'lb/lb_door.webp', w: 375, h: 278 }
    });

    /**
     * So do (diem). `T` = tinh tu DINH man, `B` = tinh tu DAY man (giu nguyen o ca 889 lan 1111). Do tren mockup kb_lobby
     * (crop 864x1536 / 1,728) + co chu khop be ngang chu mockup bang chinh font (lb/tools/fsize.py).
     */
    var G = {
        topH: 53, backX: 14.5, backT: 26.5, backSize: 22,
        walletX: 421, walletT: 26.5, walletW: 127, walletH: 36.5, walletCoin: 35, walletSize: 21,
        logoX: 251.7, logoT: 112.3, logoW: 348,
        playX: 250, playB: 342.5, playW: 427, playSize: 62,
        panelB: 199.5, panelW: 444, panelH: 189,
        hd: [280, 203], hdSize: 17, ruleW: 98, hdGap: 9,
        r0: { b: 242, h: 48, x: [149.5, 350], w: [193, 194], size: 25.5, lx: [26.5, 42], ix: [-50.5, -46], iw: [31.5, 71],
              icon: ['kg_lb_card1', 'kg_lb_card3'] },
        r1: { b: 163, h: 52, x: [112, 250, 388.5], w: [132, 134, 133], size: 19, ly: 9, ny: -12, nugW: 25, nugGap: 24 },
        noteB: 122, noteSize: 13.7,
        barB: 51.5, barW: 487, barH: 85,
        door: { x: [93, 250, 407], iconB: 64, labelB: 28, size: 17.5, w: 150, h: 82, vidW: 25, vidGap: 4,
                iconW: [45, 78, 46], icon: ['kg_lb_ic_daily', 'kg_lb_ic_shop', 'kg_lb_ic_stats'],
                label: ['DAILY', 'SHOP', 'STATS'] },
        cheatX: 465, cheatT: 76
    };

    // Cau ghi chu cua cum SETUP (mockup kb_lobby; giu y cau cu cua sanh - BRIEF muc 3)
    /**
     * Bong bong chao (lb_bubble 456x212, 9-slice): k = diem / px anh (goc bo tron ~16 diem, duoi ~12 diem); body = mep than
     * trong anh (px tu mep anh: trai, tren, phai, duoi); tip = dinh duoi (cach mep TRAI anh goc 32 px - lat ngang thanh
     * mep phai - va cach DAY 5 px); top = mep tren than tinh tu dinh man = logoT + 45 (logo thap nhat 152 o x <= 210);
     * h = cao than; gap* = cach mep toc (dau lac +-1,5 do quanh chan co = ~4-5 diem o mep toc).
     */
    var BUB = { k: 0.4, body: [3, 3, 4, 34], tip: [32, 5], top: 45, h: 54, left: 6, maxW: 200, gapHair: 8, gapTip: 9,
                ink: cc.color(23, 80, 93) };
    // mep TRAI toc hostess [y, x] (diem tuong doi goc NPC, k = 1; mat na kf_mask_npc 889, hang y 160..240 tu dinh)
    var HAIR_L = [[728.9, -19.7], [718.9, -32.4], [708.9, -44.0], [698.9, -52.1], [688.9, -60.2], [678.9, -62.5],
                  [668.9, -68.3], [658.9, -72.9], [648.9, -73.5]];

    var NOTE_DRAW = ['Flips ONE card - every card reachable', 'Flips THREE, play the top one'];

    // Loi chao cua hostess (lan dau vao sanh / cac lan sau) - [dong 1, dong 2]. 09/11: bong bong doi len goc tren-trai
    // (cho trong 889 chi ~180 diem ngang) -> cau dau bo chu 'Solitaire' (giu ca cau thi phai thu chu con ~9 diem).
    var GREET_FIRST = [['Howdy, partner!', 'Welcome to Dawson City!']];
    var GREET_BACK = [['Welcome back!', 'Ready for a fresh deal?'], ['Howdy again!', 'The cards are shuffled.'],
                      ['Good to see you!', 'Strike gold this round!'], ['Back for more?', 'Lady Luck is waiting.']];

    /* ---- NPC SONG (agent ART: art/npc/npc_block.js.txt - chep nguyen khuon Spades, doi helper sang KlondikeGold) ----
     * Toa do = diem thiet ke TUONG DOI goc NPC (N.at = giua mep DUOI than = mep duoi man 889, y len): body / bodyB = tam
     * than tren / duoi, head = tam dau cung, band = tam dai co, piv = truc quay (chan co), eye / mouth = tam manh mat /
     * mieng. ang = goc 9 khung dai co (do). R = o [x, y, w, h] (px) cua tung manh trong tam npcfx.webp. SWAY = chu ky lac
     * dau (giay). */
    var NPC = {
        at: [252.31, 0.11], body: [0.00, 523.33], bodyB: [0.00, 191.39],
        head: [22.22, 663.61], band: [22.22, 580.56], piv: [18.53, 571.58], eye: [-1.67, 644.72], mouth: [7.22, 610.28],
        ang: [-1.5, -1.125, -0.75, -0.375, 0, 0.375, 0.75, 1.125, 1.5],
        R: {
            hdr: [0, 0, 357, 279], hb0: [0, 283, 357, 40], hb1: [0, 327, 357, 40], hb2: [0, 371, 357, 40],
            hb3: [0, 415, 357, 40], hb4: [0, 459, 357, 40], hb5: [0, 503, 357, 40], hb6: [0, 547, 357, 40],
            hb7: [0, 591, 357, 40], hb8: [0, 635, 357, 40], ey_b1: [361, 0, 125, 71], ey_k1: [361, 150, 125, 71],
            ey_b2: [490, 0, 125, 71], ey_k2: [490, 150, 125, 71], ey_w1: [361, 450, 125, 71], ey_w2: [490, 450, 125, 71],
            ey_k3: [361, 225, 125, 71], ey_g1: [361, 75, 125, 71], ey_g2: [490, 75, 125, 71], ey_k4: [490, 225, 125, 71],
            ey_l1: [490, 300, 125, 71], ey_l2: [361, 375, 125, 71], ey_l3: [490, 375, 125, 71], ey_k5: [361, 300, 125, 71],
            mo_l1: [470, 525, 105, 73], mo_l2: [361, 602, 105, 73], mo_l3: [470, 602, 105, 73], mo_k5: [361, 525, 105, 73]
        },
        SWAY: 6.4,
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
        NPC.SEQ = [].concat(idle(1.8), blink, idle(2.8), wink, idle(1.4), blink, idle(0.22), blink,
                            idle(1.5), laugh, idle(1.2), dreamy, idle(1.1), blink, idle(1.9));
        /** Luc chao: cuoi ngay (mieng + mat cuoi) roi ve nhip thuong. */
        NPC.GREET = [].concat(laugh, idle(0.4), wink);
    })();

    /** Chu nau dam tren vang (mockup: nau socola dam, net, khong bong). */
    var INK = cc.color(52, 26, 9);

    var Z = { bg: -2, npc: 1, bar: 4, top: 6, logo: 6, panel: 5, tile: 6, play: 7, greet: 9, cheat: 8 };

    /** Ty le phong + hostess: cover 864x1536 (889 = 1, 1111 = 1,25). */
    function roomK(W, H) { return Math.max(W / 864, H / 1536) * KG.MK; }

    /** Node cham duoc co hinh `vis` ben trong (nhun khi bam) - tam (x, y), co w x h. */
    function hitNode(parent, x, y, w, h, z) {
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setPosition(x, y);
        var vis = new cc.Node();
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        node.vis = vis;
        parent.addChild(node, z || 0);
        return node;
    }

    /** So dang hien tren nhan (bo dau phay). */
    function shownNum(lb) { return parseInt(('' + lb.getString()).replace(/[^0-9]/g, ''), 10) || 0; }

    var lobby = {

        /* ---- bo cuc ---------------------------------------------------------------------------------------------- */

        _layout: function () {
            var W = this.W, H = this.H;
            // _initInput cua CardLobby doc L.topH (o cham "< BACK" + vi); `_noSetup` = khong dang ky o cham the SETUP cu.
            this.L = { topH: G.topH, pad: 12, wide: false, barY: 8, barH: 88, k: roomK(W, H) };
            this._noSetup = true;
            this._sumRect = cc.rect(0, 0, 0, 0);
            this._kgNote = 0;
        },

        /** Nen phong khach san Dawson (agent ART, tam Codex bo hostess + UI) phu cover neo giua. */
        _buildFelt: function () {
            var W = this.W, H = this.H;
            var bg = KG.sprite('kg_lb_bg');
            if (!bg._kgMissing) {
                bg.setScale(Math.max(W / 864, H / 1536));
                bg.setPosition(W / 2, H / 2);
            }
            this.addChild(bg, Z.bg);
            this._bgImg = bg;
        },
        _paintFelt: function () {},
        _paintTopBar: function () {},
        repaintFelt: function () {},

        /* ---- thanh tren + logo ----------------------------------------------------------------------------------- */

        _buildTopBar: function () {
            // 08/12 iOS: thanh tren + vi + logo + CHEAT do tu day vung an toan tren (ST, chi iOS doc > 0); nen phong giu nguyen.
            var self = this, W = this.W, H = this.H - (this.ST || 0);
            var top = new cc.Node();
            this.addChild(top, Z.top);
            this._kgTop = top;
            var bar = KG.stretch('kg_lb_top', W + 4, G.topH);
            bar.setPosition(W / 2, H - G.topH / 2);
            top.addChild(bar, 0);
            // 09/12 iOS (anh "bo HAN slot nen o topbar"): ST > 0 thi BO dai nen thanh tren, < BACK / vi nam thang tren nen
            // phong, van duoi ST. ST = 0: y nhu cu.
            if (this.ST > 0) bar.setVisible(false);
            // 11/12 (anh): app mot game iOS -> khong ve "< BACK" (o cham cua CardLobby._initInput cung bo theo _canLeave)
            if (this._canLeave()) {
                var back = KG.text('< BACK', G.backSize, { ax: 0, color: COL.cream });
                back.setPosition(G.backX, H - G.backT);
                top.addChild(back, 2);
                this._kgBack = back;
            }
            var wl = KG.wallet(top, G.walletX, H - G.walletT,
                               { w: G.walletW, h: G.walletH, coin: G.walletCoin, size: G.walletSize, z: 3 });
            // vi toa do the gioi = toa do sanh (top o goc 0,0)
            wl.worldPos = function () { return wl.coinPos(); };
            this._wallet = wl;
            // CardLobby._sync / _tapDaily cu goi _coinTag.set / bump
            this._coinTag = { set: function (n) { wl.set(n); }, bump: function () { wl.bump(); } };

            var logo = KG.img('kg_lb_logo');
            if (!logo._kgMissing) logo.setScale(G.logoW / KG.IMG.kg_lb_logo.w);
            logo.setPosition(G.logoX, H - G.logoT);
            this.addChild(logo, Z.logo);
            this._kgLogo = logo;

            if (CardLobby.CHEAT) {
                var cb = hitNode(this, G.cheatX, H - G.cheatT, 66, 24, Z.cheat);
                cb.vis.addChild(KG.slice9('kg_sh_pill', 66, 24), 0);
                var ct = KG.text('CHEAT', 12, { font: 'sans', color: cc.color(255, 140, 120), shDY: 1 });
                ct.setPosition(0, 1);
                cb.vis.addChild(ct, 1);
                KG.touchIn(cb, cb.vis, 66, 24, function () { KG.snd('click'); self._kgCheat(); });
                this._kgCheatBtn = cb;
            }
        },

        /* ---- hostess song ---------------------------------------------------------------------------------------- */

        /**
         * NPC SONG (luat 15 - khuon Spades): than tinh (npc tren + npcb vay duoi) + DAU CUNG quay lien tuc quanh chan co
         * (+-1,5 do, chu ky SWAY) + 9 dai co HOA dan giua 2 khung ke + manh mat / mieng Codex (RIFE noi suy) theo nhip
         * SEQ; moi khung hinh tinh lai (schedule), doi manh = hoa ~0,06 s. Ca nguoi "tho" nhe. Kho 1111: x1,25 cung nen.
         */
        _buildNpc: function () {
            if (!KG.has('kg_npc') || !KG.has('kg_npcfx')) return;
            var self = this, N = NPC, i, W = this.W, H = this.H, k = this.L.k;
            var root = new cc.Node();
            // 08/12 iOS: hostess ha theo logo (ST) cho logo khong de len toc; chan van khuat sau PLAY / thanh duoi.
            root.setPosition(W / 2 + (N.at[0] - 250) * k, H / 2 + (N.at[1] - 444.5) * k - (this.ST || 0));
            root.setScale(k);
            root.setCascadeOpacityEnabled(true);
            this.addChild(root, Z.npc);
            var mkHold = function () {
                var h = new cc.Node();
                h.setCascadeOpacityEnabled(true);
                root.addChild(h, 0);
                h.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(1.9, 1.002, 1.004).easing(cc.easeSineInOut()),
                    cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut()))));
                return h;
            };
            var low = mkHold(), hold = mkHold();
            KG.put(low, 'kg_npcb', N.bodyB[0], N.bodyB[1], 0);
            KG.put(hold, 'kg_npc', N.body[0], N.body[1], 0);
            var A = KG.IMG.kg_npcfx, tex = cc.textureCache.addImage(KG.DIR + A.f);
            var piece = function (parent, key, x, y, z) {
                var r = N.R[key], sp = new cc.Sprite(tex, cc.rect(r[0], r[1], r[2], r[3]));
                sp.setScale(PX);
                sp.setPosition(x, y);
                parent.addChild(sp, z || 0);
                return sp;
            };
            var bands = [];
            for (i = 0; i < N.ang.length; i++) {
                var bd = piece(hold, 'hb' + i, N.band[0], N.band[1], 1);
                bd.setVisible(false);
                bands.push(bd);
            }
            var face = new cc.Node();
            face.setCascadeOpacityEnabled(true);
            face.setPosition(N.piv[0], N.piv[1]);
            hold.addChild(face, 2);
            piece(face, 'hdr', N.head[0] - N.piv[0], N.head[1] - N.piv[1], 0);
            var parts = {};
            var mk = function (kind, list, xy) {
                for (var j = 0; j < list.length; j++) {
                    if (!N.R[kind + '_' + list[j]]) continue;
                    var sp = piece(face, kind + '_' + list[j], xy[0] - N.piv[0], xy[1] - N.piv[1], 1);
                    sp.setVisible(false);
                    sp._kgZ = 1;
                    parts[kind + '_' + list[j]] = sp;
                }
            };
            mk('ey', N.EYES, N.eye);
            mk('mo', N.MOUTHS, N.mouth);

            var n = N.ang.length, T = N.SWAY, hA = -1, hB = -1;
            var swayK = function (t) {
                var x = 2 * Math.PI * t / T;
                var kk = (n - 1) / 2 + (n - 1) / 2 * (0.8 * Math.sin(x) + 0.2 * Math.sin(2 * x + 1.1));
                return Math.max(0, Math.min(n - 1, kk));
            };
            var drawHead = function (kk) {
                var a = Math.floor(kk), f = kk - a;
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
            var shown = { ey: [], mo: [] };
            var put2 = function (list, sp, op, z) {
                if (sp._kgZ !== z) { face.reorderChild(sp, z); sp._kgZ = z; }
                sp.setVisible(true);
                sp.setOpacity(Math.round(op));
                list.push(sp);
            };
            var setTrack = function (kind, cur, nxt, f) {
                var old = shown[kind], now = [], j;
                var P = cur ? parts[kind + '_' + cur] : null, Q = nxt ? parts[kind + '_' + nxt] : null;
                if (nxt === cur || f <= 0.004) { if (P) put2(now, P, 255, 1); }
                else if (P && Q) { put2(now, P, 255, 1); put2(now, Q, f * 255, 2); }
                else if (P) put2(now, P, (1 - f) * 255, 1);
                else if (Q) put2(now, Q, f * 255, 2);
                for (j = 0; j < old.length; j++) if (now.indexOf(old[j]) < 0) old[j].setVisible(false);
                shown[kind] = now;
            };
            var mkSegs = function (SEQ) {
                var out = [], t0 = 0;
                for (var q = 0; q < SEQ.length; q++) { out.push({ e: SEQ[q][0], m: SEQ[q][1], t0: t0, d: SEQ[q][2] }); t0 += SEQ[q][2]; }
                out.TE = t0;
                return out;
            };
            var segs = mkSegs(N.SEQ), si = 0, FADE = 0.06;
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
                te = (te + dt) % segs.TE;
                drawHead(swayK(ts));
                drawFace(te);
            }, 0);
            // chao: chay nhip GREET (cuoi + nhay mat) mot lan roi ve nhip thuong
            root.kgGreet = function () {
                var g = mkSegs(N.GREET);
                g.TE += 0.001;
                segs = g;
                si = 0;
                te = 0;
                hold.scheduleOnce(function () { segs = mkSegs(N.SEQ); si = 0; te = 0; }, g.TE);
            };
            this._npc = root;
        },

        /* ---- cum GAME SETUP (thay the SETUP + bang SETUP) ----------------------------------------------------------- */

        _buildSummary: function () {
            var self = this, W = this.W;
            var list = (this.cfg.opts ? this.cfg.opts() : []) || [];
            var panel = new cc.Node();
            panel.setPosition(W / 2, G.panelB);
            this.addChild(panel, Z.panel);
            this._kgPanel = panel;
            panel.addChild(KG.stretch('kg_lb_panel', G.panelW, G.panelH), 0);
            var oy = -G.panelB;     // con cua panel: y (tu day) -> y trong panel

            // tieu de hang + 2 gach vang hai ben
            var heads = ['CARDS PER DRAW', 'DIFFICULTY'], i;
            this._kgHeads = [];
            for (i = 0; i < 2; i++) {
                var hy = G.hd[i] + oy;
                var ht = KG.text(list[i] ? list[i].label : heads[i], G.hdSize, { color: COL.cream, shDY: 1.5 });
                ht.setPosition(0, hy);
                panel.addChild(ht, 3);
                var hw = ht.getContentSize().width;
                for (var s = -1; s <= 1; s += 2) {
                    var ru = KG.stretch('kg_ui_rule', G.ruleW, 4.5);
                    ru.setPosition(s * (hw / 2 + G.hdGap + G.ruleW / 2), hy - 1);
                    panel.addChild(ru, 2);
                }
                this._kgHeads.push(ht);
            }

            // hang 0: FLIP 1 | FLIP 3 (icon 1 la / 3 la quat)
            this._kgRows = [];
            var r0 = G.r0, r1 = G.r1, row0 = [], row1 = [];
            var ch0 = (list[0] && list[0].choices) || ['FLIP 1', 'FLIP 3'];
            for (i = 0; i < 2; i++) {
                var t0 = this._kgTile(panel, r0.x[i] - W / 2, r0.b + oy, r0.w[i], r0.h, ch0[i], r0.size, r0.lx[i], 0);
                var ic = KG.img(r0.icon[i]);
                if (!ic._kgMissing) ic.setScale(r0.iw[i] / KG.IMG[r0.icon[i]].w);
                ic.setPosition(r0.ix[i], 0);
                t0.vis.addChild(ic, 4);
                row0.push(t0);
            }
            // hang 1: EASY | NORMAL | HARD (1 / 2 / 3 cuc vang)
            var ch1 = (list[1] && list[1].choices) || ['EASY', 'NORMAL', 'HARD'];
            for (i = 0; i < 3; i++) {
                var t1 = this._kgTile(panel, r1.x[i] - W / 2, r1.b + oy, r1.w[i], r1.h, ch1[i], r1.size, 0, r1.ly);
                for (var q = 0; q <= i; q++) {
                    var ng = KG.img('kg_lb_nugget');
                    if (!ng._kgMissing) ng.setScale(r1.nugW / KG.IMG.kg_lb_nugget.w);
                    ng.setPosition((q - i / 2) * r1.nugGap, r1.ny);
                    t1.vis.addChild(ng, 4);
                }
                row1.push(t1);
            }
            this._kgRows = [row0, row1];
            for (var r = 0; r < 2; r++) {
                for (i = 0; i < this._kgRows[r].length; i++) {
                    (function (rr, ii, tile) {
                        KG.touchIn(tile, tile.vis, tile.w, tile.h, function () { self._kgPick(rr, ii); });
                    })(r, i, this._kgRows[r][i]);
                }
            }

            var note = KG.text('', G.noteSize, { font: 'sansB', color: COL.cream, shDY: 1.2 });
            note.setPosition(0, G.noteB + oy);
            panel.addChild(note, 3);
            this._kgNoteLb = note;
            this._kgSyncSetup(false);
        },

        /**
         * Mot o chon (vang = dang chon + quang, go = khong chon). Tam (x, y) trong `parent`, co w x h; nhan `label` lech
         * (lx, ly) so tam. Hai mat va hai mau chu dung san, doi bang setVisible (khong dung lai node).
         */
        _kgTile: function (parent, x, y, w, h, label, size, lx, ly) {
            var t = hitNode(parent, x, y, w, h, 4);
            t.w = w; t.h = h;
            var GX = 1.1, GY = 1.5;
            var glow = KG.stretch('kg_lb_glow', w * GX, h * GY);
            glow.setVisible(false);
            t.vis.addChild(glow, 0);
            var gold = KG.slice9('kg_lb_tile_gold', w, h), wood = KG.slice9('kg_lb_tile_wood', w, h);
            t.vis.addChild(wood, 1);
            t.vis.addChild(gold, 1);
            var ink = KG.text(label, size, { color: INK, shadow: false });
            var crm = KG.text(label, size, { color: COL.cream, shDY: 1.6 });
            var maxW = w - 16 - Math.abs(lx) * 2;
            KG.fit(ink, maxW); KG.fit(crm, maxW);
            ink.setPosition(lx, ly);
            crm.setPosition(lx, ly);
            t.vis.addChild(ink, 5);
            t.vis.addChild(crm, 5);
            t.kgSel = null;
            t.setSel = function (on, anim) {
                on = !!on;
                if (t.kgSel === on && !anim) return;
                t.kgSel = on;
                gold.setVisible(on); ink.setVisible(on);
                wood.setVisible(!on); crm.setVisible(!on);
                glow.stopAllActions();
                glow.setVisible(on);
                if (on) {
                    glow.setScale(w * GX / KG.IMG.kg_lb_glow.w, h * GY / KG.IMG.kg_lb_glow.h);
                    glow.setOpacity(170);
                    glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 105).easing(cc.easeSineInOut()),
                                                                cc.fadeTo(0.9, 185).easing(cc.easeSineInOut()))));
                }
            };
            return t;
        },

        /** Cham o chon: doi NGAY + luu ho so + o moi bung + sao, dong ghi chu doi theo. */
        _kgPick: function (r, i) {
            if (this._busy) return;
            var list = (this.cfg.opts ? this.cfg.opts() : []) || [];
            var row = list[r];
            if (!row) return;
            KG.snd('click');
            var was = row.get();
            if (was !== i) {
                row.set(i);
                CardProfile.flush();
            }
            this._kgNote = r;
            this._kgSyncSetup(true, r, i);
        },

        /** Dong bo cum SETUP voi ho so. anim = bung o vua chon (r, i). */
        _kgSyncSetup: function (anim, ar, ai) {
            var list = (this.cfg.opts ? this.cfg.opts() : []) || [];
            if (!this._kgRows) return;
            for (var r = 0; r < this._kgRows.length; r++) {
                var cur = list[r] ? list[r].get() : 0;
                for (var i = 0; i < this._kgRows[r].length; i++) {
                    var t = this._kgRows[r][i];
                    t.setSel(i === cur, anim && r === ar && i === ai);
                    if (anim && r === ar && i === ai) {
                        t.vis.stopAllActions();
                        t.vis.setScale(0.9);
                        t.vis.runAction(cc.sequence(cc.scaleTo(0.12, 1.07).easing(cc.easeSineOut()),
                                                    cc.scaleTo(0.14, 1).easing(cc.easeSineInOut())));
                        var wp = t.getParent().convertToWorldSpace(t.getPosition());
                        KG.fx.stars(this, wp.x, wp.y, Z.tile + 3, 7, Math.max(60, t.w * 0.55), 0, 0.42, COL.win);
                    }
                }
            }
            var note = this._kgNoteLb;
            if (!note) return;
            var s;
            if (this._kgNote === 1 && list[1] && list[1].note) s = list[1].note();
            else s = NOTE_DRAW[(list[0] && list[0].get()) ? 1 : 0];
            note.setString(s);
            note.setScale(1);
            KG.fit(note, G.panelW - 40);
            if (anim) {
                var s0 = note.getScale();
                note.stopAllActions();
                note.setScale(s0 * 0.85);
                note.runAction(cc.scaleTo(0.2, s0).easing(cc.easeBackOut()));
            }
        },

        /* ---- nut PLAY -------------------------------------------------------------------------------------------- */

        _buildPlay: function () {
            var self = this, W = this.W;
            var A = KG.IMG.kg_lb_play, k = G.playW / (A.w * PX);
            var h = A.h * PX * k;
            var bt = hitNode(this, G.playX, G.playB, G.playW, h, Z.play);
            var pulse = new cc.Node();
            bt.vis.addChild(pulse, 1);
            var face = KG.img('kg_lb_play');
            face.setScale(face.getScale() * k);
            pulse.addChild(face, 0);
            var lb = KG.text(this._kgPlayLabel ? this._kgPlayLabel() : 'PLAY', G.playSize,
                             { color: INK, shadowColor: cc.color(255, 228, 140), shDY: 1.4 });
            lb.setPosition(0, 1);
            KG.fit(lb, G.playW * 0.62);
            pulse.addChild(lb, 3);
            bt.pulse = pulse;
            bt.k = k;
            this._btPlay = { setSub: function () {}, node: bt };
            this._kgPlay = bt;
            KG.touchIn(bt, bt.vis, G.playW, h, function () {
                if (self._busy) return;
                KG.snd('click');
                self._play(false);
            });
        },

        /** Vet sang quet qua nut PLAY (luat "vet sang trong hinh nut") + lap lai moi ~3,4 s; nut tho nhe. */
        _kgPlayFx: function (delay) {
            var bt = this._kgPlay;
            if (!bt) return;
            bt.pulse.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.0, 1.025).easing(cc.easeSineInOut()),
                                                            cc.scaleTo(1.0, 1).easing(cc.easeSineInOut()))));
            var sweep = function () {
                if (KG.gone(bt)) return;
                KG.fx.shine(bt.pulse, 'kg_lb_play', 2, { k: bt.k, deg: 22, bw: 70, t: 0.95, op: 170 });
            };
            bt.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(sweep)));
            bt.runAction(cc.sequence(cc.delayTime((delay || 0) + 0.2), cc.callFunc(function () {
                bt.runAction(cc.repeatForever(cc.sequence(cc.delayTime(3.4), cc.callFunc(sweep))));
            })));
            KG.fx.twinkle(this, G.playX, G.playB, G.playW * 0.9, 70, Z.play + 1, 0.55, 0, 0.36, (delay || 0) + 0.4, COL.win);
        },

        /* ---- thanh duoi: DAILY / SHOP / STATS --------------------------------------------------------------------- */

        _buildBottomBar: function () {
            var self = this, W = this.W, D = G.door, i;
            var bar = new cc.Node();
            bar.setPosition(0, 0);
            this.addChild(bar, Z.bar);
            this._kgBar = bar;
            var bg = KG.stretch('kg_lb_bar', G.barW, G.barH);
            bg.setPosition(W / 2, G.barB);
            bar.addChild(bg, 0);
            var cbs = [function () { self._tapDaily(); }, function () { self.openShop(); },
                       function () { self._openStats(); }];
            this._kgDoors = [];
            for (i = 0; i < 3; i++) {
                var dx = W / 2 + (D.x[i] - 250);
                var d = hitNode(bar, dx, G.barB, D.w, D.h, 2);
                var ic = KG.img(D.icon[i]);
                if (!ic._kgMissing) ic.setScale(D.iconW[i] / KG.IMG[D.icon[i]].w);
                ic.setPosition(0, D.iconB - G.barB);
                d.vis.addChild(ic, 2);
                var lb = KG.text(D.label[i], D.size, { color: COL.cream, shDY: 1.6 });
                lb.setPosition(0, D.labelB - G.barB);
                d.vis.addChild(lb, 3);
                d.icon = ic;
                d.lb = lb;
                (function (cb) {
                    KG.touchIn(d, d.vis, D.w, D.h, function () { if (self._busy) return; KG.snd('click'); cb(); });
                })(cbs[i]);
                this._kgDoors.push(d);
            }
            var dd = this._kgDoors[0];
            // quang sang nhip sau icon DAILY khi con qua (luat 19: o hom nay sang nhip)
            var glow = KG.fx.glow(dd.vis, 0, D.iconB - G.barB, 1, 0.62, 150, COL.win, true);
            this._kgDailyGlow = glow;
            var dot = KG.img('kg_lb_dot');
            if (!dot._kgMissing) dot.setScale(17 / KG.IMG.kg_lb_dot.w);
            dot.setPosition(23, D.iconB - G.barB + 15);
            dd.vis.addChild(dot, 5);
            dot.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, dot.getScale() * 1.18).easing(cc.easeSineInOut()),
                                                       cc.scaleTo(0.45, dot.getScale()).easing(cc.easeSineInOut()))));
            var chk = KG.img('kg_lb_check');
            if (!chk._kgMissing) chk.setScale(19 / KG.IMG.kg_lb_check.w);
            chk.setPosition(-23, D.iconB - G.barB + 15);
            dd.vis.addChild(chk, 5);
            this._kgDot = dot;
            this._kgChk = chk;
            // 09/11 (anh: "sau khi nhan gold free daily, neu nhan gold can xem video thi phai co icon video ben canh cho de
            // hieu"): icon video kem (kg_ui_video - cung bo voi nut WATCH / x2 COIN / GET COINS) dung TRAI nhan
            // 'FREE COINS n'; _syncDaily bat / tat va can ca cap icon + chu vao giua cua.
            var vid = KG.img('kg_ui_video');
            if (!vid._kgMissing) vid.setScale(D.vidW / (KG.IMG.kg_ui_video.w - 6));
            vid.setPosition(0, D.labelB - G.barB + 0.5);
            vid.setVisible(false);
            dd.vis.addChild(vid, 3);
            dd.vid = vid;
            // _tapDaily cua CardLobby lay tam cua DAILY lam diem bung xu
            this._btDaily = { cx: dd.x, cy: G.barB + (D.iconB - G.barB), setSub: function () {}, setEnabled: function () {} };
        },

        /**
         * Cua DAILY BA trang thai (giu nguyen y CardLobby): con diem danh -> 'DAILY' + cham do; da diem danh, con video ->
         * 'FREE COINS n' + cham do + ICON VIDEO truoc chu (09/11); het ca hai -> 'BACK TOMORROW' + dau tich, icon toi (van
         * nghe cham, bao BACK TOMORROW).
         */
        _syncDaily: function () {
            var d = this._kgDoors && this._kgDoors[0];
            if (!d) return;
            var can = CardProfile.canCheckin(), left = this._adMaxDay() - this._adUsedToday();
            var video = !can && left > 0, D = G.door;
            var s = can ? 'DAILY' : (left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW');   // 09/11 anh: 'x' cho de hieu, nhu 8 game bai kia
            d.lb.setString(s);
            d.lb.setScale(1);
            var iw = (video && d.vid && !d.vid._kgMissing) ? D.vidW + D.vidGap : 0;
            KG.fit(d.lb, D.w - 6 - iw);
            var lw = d.lb.getContentSize().width * d.lb.getScale();
            d.lb.setPositionX(iw / 2);
            if (d.vid) {
                d.vid.setVisible(iw > 0);
                d.vid.setPositionX(-(lw + iw) / 2 + D.vidW / 2);
            }
            var on = can || left > 0;
            if (this._kgDot) this._kgDot.setVisible(on);
            if (this._kgChk) this._kgChk.setVisible(!on);
            if (this._kgDailyGlow) this._kgDailyGlow.setVisible(on);
            d.icon.setColor(on ? cc.color(255, 255, 255) : cc.color(150, 140, 128));
            d.lb.setColor(on ? COL.cream : cc.color(190, 178, 160));
        },

        /** Dong bo moi thu doc tu ho so (vi, DAILY, cum SETUP). Vi dang dem len (xu bay) thi khong ghi de. */
        _sync: function () {
            if (this._wallet && !this._kgCounting) this._wallet.set(CardProfile.coins());
            this._syncDaily();
            if (this._kgRows) this._kgSyncSetup(false);
        },

        /* ---- xu bay / DAILY -------------------------------------------------------------------------------------- */

        _coinTarget: function () {
            var w = this._kgFlyWallet || this._wallet;
            return (w && w.worldPos) ? w.worldPos() : { x: this.W - 60, y: this.H - 30 };
        },

        /**
         * Xu bay to + tieng xu (luat 20): KlondikeGold.flyCoins ve vi (vi trong shop neu shop dang mo - `_kgFlyWallet`),
         * dong dau cham vi thi so DEM LEN tu so dang hien toi so that.
         */
        _flyCoins: function (fromX, fromY, count, onLand) {
            var self = this, w = this._kgFlyWallet || this._wallet;
            if (!w) { if (onLand) onLand(); return; }
            var from = shownNum(w.label);
            this._kgCounting = true;
            KG.flyCoins(this, fromX, fromY, count, this._coinTarget(), function () {
                if (onLand) onLand();
                var to = CardProfile.coins();
                // vi trong shop co the da dong giua chung (nut X / back) -> khong cham node da go (JSB: Invalid Native Object)
                if (!KG.gone(w.node)) KG.countUp(w.label, from, to, 0.8, null, 0);
                self.scheduleOnce(function () {
                    self._kgCounting = false;
                    if (self._wallet) self._wallet.set(CardProfile.coins());
                    if (w !== self._wallet && !KG.gone(w.node)) w.set(CardProfile.coins());
                    if (self._kgOnCoins) self._kgOnCoins();
                }, 0.95);
            }, function () { if (!KG.gone(w.node)) w.bump(); });
        },

        /**
         * Lay xu mien phi tu (x, y): diem danh -> video +AD_REWARD -> BACK TOMORROW (y het CardLobby._tapDaily, chi khac
         * diem bung xu - shop goi tu nut GET COINS). Tra false khi het luot (da bao BACK TOMORROW).
         */
        _kgGetCoins: function (x, y, done) {
            var self = this;
            if (CardProfile.canCheckin()) {
                // 09/11 (anh: "tooltips nho cong coin bay giua man hinh ... tooltips cu, bo o game nay va cac game bai khac"):
                // bo toast DAY n +N / +N - chi con xu bay ve vi
                CardProfile.checkin();
                this._flyCoins(x, y, 6, function () { self._sync(); if (done) done(); });
                return true;
            }
            if (this._adUsedToday() >= this._adMaxDay()) { this.toast('BACK TOMORROW'); return false; }
            CardAds.reward('card_lobby', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); return; }
                CardProfile.addCoins(CardLobby.AD_REWARD);
                self._noteAdUsed();
                CardProfile.flush();
                self._flyCoins(x, y, 5, function () { self._sync(); if (done) done(); });
            });
            return true;
        },

        _tapDaily: function () {
            var b = this._btDaily;
            this._kgGetCoins(b ? b.cx : this.W / 2, b ? b.cy : 60);
        },

        /** Dong bao ngan: vien vi go + chu vang, bung ra roi troi len (khong dung opacity cho Scale9 / chu). */
        toast: function (msg) {
            var old = this._toastLb;
            this._toastLb = null;
            if (old && !KG.gone(old)) old.removeFromParent(true);
            var node = new cc.Node();
            node.setPosition(this.W / 2, G.barB + G.barH / 2 + 34);
            var zp = (typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 900;
            this.addChild(node, zp + 60);
            var t = KG.text(msg, 19, { color: COL.num, shDY: 1.5 });
            var tw = Math.max(110, t.getContentSize().width + 44);
            node.addChild(KG.slice9('kg_ui_wallet', tw, 40.5), 0);
            t.setPosition(0, 1);
            node.addChild(t, 1);
            this._toastLb = node;
            var self = this;
            node.setScale(0.5);
            node.runAction(cc.sequence(cc.scaleTo(0.2, 1).easing(cc.easeBackOut()), cc.moveBy(1.0, 0, 16),
                cc.scaleTo(0.14, 0.01), cc.callFunc(function () { if (self._toastLb === node) self._toastLb = null; }),
                cc.removeSelf()));
        },

        /* ---- shop / stats / roi game / cheat ---------------------------------------------------------------------- */

        openShop: function () {
            var self = this;
            if (KG.shop && KG.shop.open) {
                KG.shop.open(this, {
                    onChange: function () { self._sync(); },
                    onClose: function () { self._kgFlyWallet = null; self._kgOnCoins = null; self._sync(); }
                });
                return;
            }
            CardLobby.prototype.openShop.call(this);
        },

        /**
         * STATS (mockup kb_stats): khung go cartouche STATS + X, cup sang (quang + tia + sao) bung vao, 4-5 dong hien LAN
         * LUOT voi so DEM LEN (Played / Won / Win rate / Best time / Win streak khi >= 2), dong che do choi o day.
         */
        _openStats: function () {
            var self = this;
            if (this._sheet) return;
            var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
            var n = rows.length, STEP = 36.7;
            var h = 316 - (5 - n) * STEP;
            var p = KG.popup(this, 356, h, { title: 'STATS', titleSize: 36, titleDY: 19, dy: -15,
                                             onClose: function () { self._sheet = null; } });
            this._sheet = { alive: function () { return !KG.gone(p.node); }, close: function () { p.close(); self._sheet = null; } };
            var b = p.box, top = h / 2, i;
            KG.heroArt(b, 'kg_lb_trophy', 0, top - 73.7, 67, { raysOp: 120 });
            var nodes = [];
            for (i = 0; i < n; i++) {
                var y = top - 114 - STEP * i;
                var row = new cc.Node();
                row.setPosition(0, y);
                b.addChild(row, 4);
                var lb = KG.text(rows[i][0], 24, { font: 'sans', color: COL.cream, ax: 0, shDY: 1.6 });
                lb.setPosition(-143.5, 0);
                row.addChild(lb, 1);
                var v = '' + rows[i][1];
                var val = KG.text(v, 24, { font: 'sans', color: cc.color(240, 192, 96), ax: 1, shDY: 1.6 });
                val.setPosition(145, 0);
                row.addChild(val, 1);
                var ru = KG.stretch('kg_ui_rule', 305, 4);
                ru.setPosition(0, -18.5);
                row.addChild(ru, 0);
                nodes.push(row);
                this._kgCount(val, v, 0.28 + i * 0.1);
            }
            var chips = this.cfg.chips ? this.cfg.chips() : null;
            if (chips) {
                var st = (this.store && this.store().drawCount === 3) ? 'FLIP 3' : 'FLIP 1';
                var ft = KG.text(st + ' - ' + chips[0], 14.9, { font: 'sans', color: COL.cream, shDY: 1.2 });
                ft.setPosition(0, top - 114 - STEP * n + 4);
                b.addChild(ft, 4);
                nodes.push(ft);
            }
            KG.reveal(nodes, 0.2, 0.1);
        },

        /** Gia tri STATS dem len: so nguyen, 'n%', 'XmYs'; chuoi khac ('-') de nguyen. */
        _kgCount: function (lb, v, delay) {
            var m;
            if (/^\d+$/.test(v)) { KG.countUp(lb, 0, parseInt(v, 10), 0.7, null, delay); return; }
            if ((m = /^(\d+)%$/.exec(v))) {
                KG.countUp(lb, 0, parseInt(m[1], 10), 0.7, function (x) { return x + '%'; }, delay);
                return;
            }
            if ((m = /^(\d+)m(\d+)s$/.exec(v))) {
                var sec = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
                KG.countUp(lb, 0, sec, 0.8, function (x) { return Math.floor(x / 60) + 'm' + (x % 60) + 's'; }, delay);
            }
        },

        /**
         * LEAVE GAME? (mockup kb_leave): cartouche to, cua vom he mo - anh sang LAP LANH SAU cua (quang + tia + sao sau
         * hinh, bui vang lap lanh trong khe cua), cau BACK TO THE GAME LIST, YES do ruou (roi) / NO vang (o lai).
         */
        _exitPopup: function () {
            var self = this;
            if (this._exitBox && !KG.gone(this._exitBox)) return;
            var w = 367, h = 318;
            var close = function () { self._exitBox = null; };
            var p = KG.popup(this, w, h, { title: 'LEAVE GAME?', titleSize: 36, titleDY: 38, titleW: 300, dy: -19.5,
                                           onBack: close });
            this._exitBox = p.node;
            var b = p.box, top = h / 2;
            this._kgDoorArt(b, 0, top - 137);
            var sub = KG.text('BACK TO THE GAME LIST', 23, { color: COL.cream, shDY: 1.6 });
            sub.setPosition(0, top - 229);
            KG.fit(sub, w - 44);
            b.addChild(sub, 5);
            var yes = KG.button(b, 'wine', 'YES', 153, function () {
                p.close();
                close();
                if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
            }, { h: 52, size: 34, z: 6 });
            yes.setPosition(-82.5, top - 279);
            var no = KG.button(b, 'gold', 'NO', 153, function () { p.close(); close(); }, { h: 52, size: 34, z: 6 });
            no.setPosition(82.5, top - 279);
            KG.reveal([sub, yes, no], 0.18, 0.07);
        },

        /**
         * Hinh cua vom (mockup kb_leave) co action: cua bung vao roi nhun nhe; ANH SANG SAU CUA - tia vang mo xoay cham sau
         * vom + quang vang nhip o khe cua dang he mo + bui vang lap lanh bay trong khe va quanh vom (luat 19).
         * Khe cua: tam (+23, -21) so tam hinh, 21 x 97 diem (do tren to Codex lb_door).
         */
        _kgDoorArt: function (b, x, y) {
            var key = KG.has('kg_lb_door') ? 'kg_lb_door' : 'kg_pop_door';
            var wd = (key === 'kg_lb_door') ? 205 : 103, a = KG.IMG[key];
            var gx = x + ((key === 'kg_lb_door') ? 23 : 0), gy = y + ((key === 'kg_lb_door') ? -21 : 0);
            var r = KG.fx.burst(b, gx, y + 8, 1, 0.42, 0.12, COL.win);
            r.runAction(cc.fadeTo(0.6, 75));
            var sp = KG.img(key), s0 = wd / a.w;
            sp.setScale(s0 * 0.4);
            sp.setPosition(x, y);
            b.addChild(sp, 2);
            sp.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.32, s0).easing(cc.easeBackOut()), cc.callFunc(function () {
                sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.2, s0 * 1.025).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(1.2, s0).easing(cc.easeSineInOut()))));
            })));
            if (KG.has('kg_fx_orb')) {
                var g = KG.fx.additive(KG.img('kg_fx_orb'));
                var ow = KG.IMG.kg_fx_orb.w * PX;
                g.setColor(COL.win);
                g.setScale(48 / ow, 120 / ow);
                g.setPosition(gx, gy);
                g.setOpacity(0);
                b.addChild(g, 3);
                g.runAction(cc.sequence(cc.delayTime(0.35), cc.fadeTo(0.3, 150), cc.callFunc(function () {
                    g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 90).easing(cc.easeSineInOut()),
                                                             cc.fadeTo(0.8, 170).easing(cc.easeSineInOut()))));
                })));
            }
            KG.fx.twinkle(b, gx, gy, 20, 92, 4, 0.11, 0, 0.24, 0.45, COL.win);
            KG.fx.twinkle(b, x, y + 30, wd * 0.62, 70, 4, 0.45, 0, 0.3, 0.8, COL.win);
            return sp;
        },

        /** Bang CHEAT nho (chi app test - CardLobby.CHEAT): xu +500 / +5000 / = 0, DAILY nhan lai hom nay, FREE COINS lai. */
        _kgCheat: function () {
            var self = this;
            var p = KG.popup(this, 340, 318, { title: 'CHEAT', kind: 'wine', titleSize: 30, onClose: function () {} });
            var b = p.box;
            var act = function (fn, msg, fly) {
                return function () {
                    fn();
                    CardProfile.touch();
                    CardProfile.flush();
                    p.close();
                    if (fly) self._flyCoins(self.W / 2, self.H / 2, 8, function () { self._sync(); });
                    else self._sync();
                    self.toast(msg);
                };
            };
            var add = function (n) { return function () { CardProfile.addCoins(n); }; };
            var L = [
                ['COINS +500', act(add(500), '+500', true)],
                ['COINS +5000', act(add(5000), '+5000', true)],
                ['COINS = 0', act(function () { CardProfile.addCoins(-CardProfile.coins()); }, 'COINS 0', false)],
                ['DAILY AGAIN', act(function () {
                    var ci = CardProfile.checkinInfo();
                    if (!CardProfile.canCheckin() && ci) { ci.day -= 1; ci.streak = Math.max(0, (ci.streak | 0) - 1); }
                }, 'DAILY READY', false)],
                ['FREE COINS', act(function () { var d = CardProfile.data(); d.lobbyAdCount = 0; }, 'VIDEO RESET', false)]
            ];
            var nodes = [];
            for (var i = 0; i < L.length; i++) {
                var col = i % 2, rr = Math.floor(i / 2);
                var bt = KG.button(b, i < 2 ? 'gold' : 'wood', L[i][0], 150, L[i][1], { h: 56, size: 19, z: 6 });
                bt.setPosition(L.length - 1 === i && i % 2 === 0 ? 0 : (col ? 80 : -80), 159 - 92 - rr * 66);
                nodes.push(bt);
            }
            KG.reveal(nodes, 0.15, 0.05);
        },

        /* ---- loi chao + hieu ung vao sanh ---------------------------------------------------------------------------- */

        /**
         * Hostess chao: dong 1 + dong 2 GO TUNG CHU; lan dau vao game cau chao rieng, cac lan sau cau "quay lai". Tu tat sau
         * ~2,2 s sau chu cuoi; cham bong bong = tat ngay (khong nuot cham ngoai bong bong).
         *
         * 09/11 (anh: "box chat npc sanh nen dat o phia tren trai, huong cua npc thi hop li hon, chu y ko bi de vao npc
         * hoac bi tran ra ngoai man hinh"): bong bong o TREN-TRAI dau hostess (ba nghieng dau + vay tay ve ben trai) - duoi
         * logo, tren ban tay vay, trai mep toc; duoi (lat ngang -> goc DUOI-PHAI) chi xuong ve phia mat ba. Rong theo cho
         * trong THAT o man nay (mep toc tinh tu HAIR_L x k, nen 889 lan 1111 deu khong de). Bong bong 9-slice: than kem
         * phang + vien vang deu, duoi nam tron trong o goc nen keo rong / cao khong meo. Bong bong no ra TU DINH DUOI (neo
         * o dinh duoi) - cu nay qua da 6 % thi phinh ve phia trong man, khong lan vao ba. Chu teal dam + Montserrat Bold
         * (luat: khong nau den tren nen kem).
         */
        _kgGreet: function () {
            if (KG.gone(this) || this._kgGreetNode || !KG.has('kg_lb_bubble') || !this._npc) return;
            var self = this, k = this.L.k, np = this._npc.getPosition(), H = this.H - (this.ST || 0);   // 08/12 iOS: duoi logo
            var d = CardProfile.data();
            var first = !d.kgSeen;
            if (first) { d.kgSeen = 1; CardProfile.touch(); CardProfile.flush(); }
            var list = first ? GREET_FIRST : GREET_BACK;
            var g = list[Math.floor(Math.random() * list.length)];
            if (this._npc.kgGreet) this._npc.kgGreet();

            var bk = BUB.k, bd = BUB.body;
            var hair = function (y) {           // mep trai toc hostess o hang y (toa do man)
                var ry = (y - np.y) / k, a = HAIR_L, i;
                if (ry >= a[0][0]) return np.x + a[0][1] * k;
                for (i = 1; i < a.length; i++) {
                    if (ry >= a[i][0]) {
                        var f = (ry - a[i][0]) / (a[i - 1][0] - a[i][0]);
                        return np.x + (a[i][1] + (a[i - 1][1] - a[i][1]) * f) * k;
                    }
                }
                return np.x + a[a.length - 1][1] * k;
            };
            var bodyTop = H - (G.logoT + BUB.top), bodyBot = bodyTop - BUB.h;
            var nodeH = BUB.h + (bd[1] + bd[3]) * bk, nodeB = bodyBot - bd[3] * bk;
            var tipY = nodeB + BUB.tip[1] * bk;
            var L0 = BUB.left;
            var BW = Math.min(BUB.maxW,
                              hair(bodyBot) - BUB.gapHair - L0 + bd[2] * bk,       // than (mep phai) truoc mep toc
                              hair(tipY) - BUB.gapTip - L0 + BUB.tip[0] * bk);     // dinh duoi truoc mep toc
            var tipX = L0 + BW - BUB.tip[0] * bk;
            var node = hitNode(this, L0 + BW / 2, nodeB + nodeH / 2, BW, nodeH, Z.greet);
            node.setAnchorPoint((BW - BUB.tip[0] * bk) / BW, BUB.tip[1] * bk / nodeH);
            node.setPosition(tipX, tipY);
            var f9 = bk / PX, bub = KG.slice9('kg_lb_bubble', BW / f9, nodeH / f9);
            bub.setScaleX(-bub.getScaleX() * f9);   // lat NGANG: duoi sang goc duoi-phai
            bub.setScaleY(bub.getScaleY() * f9);
            node.vis.addChild(bub, 0);
            // tam than trong vis (vis o giua anh; anh lat ngang -> le trai 4 px, phai 3 px)
            var bx = (bd[2] - bd[0]) * bk / 2, by = (bd[3] - bd[1]) * bk / 2, tw = BW - (bd[0] + bd[2]) * bk - 26;
            var t1 = KG.text('', 16, { font: 'sansB', color: BUB.ink, shadow: false });
            t1.setPosition(bx, by + 9.5);
            node.vis.addChild(t1, 2);
            var t2 = KG.text('', 12.5, { font: 'sansB', color: BUB.ink, shadow: false });
            t2.setPosition(bx, by - 10);
            node.vis.addChild(t2, 2);
            var probe1 = KG.text(g[0], 16, { font: 'sansB', shadow: false }), probe2 = KG.text(g[1], 12.5, { font: 'sansB', shadow: false });
            t1.setScale(Math.min(1, tw / Math.max(1, probe1.getContentSize().width)));
            t2.setScale(Math.min(1, tw / Math.max(1, probe2.getContentSize().width)));
            this._kgGreetNode = node;
            var gone = false;
            var close = function () {
                if (gone) return;
                gone = true;
                node.stopAllActions();
                node.runAction(cc.sequence(cc.scaleTo(0.16, 0.01).easing(cc.easeSineIn()), cc.callFunc(function () {
                    self._kgGreetNode = null;
                }), cc.removeSelf()));
            };
            KG.touchIn(node, node.vis, BW, nodeH, close);
            node.setScale(0.2);
            var c1 = 0, c2 = 0, full1 = g[0], full2 = g[1];
            var type = function () {
                if (gone) return;
                if (c1 < full1.length) { c1++; t1.setString(full1.slice(0, c1)); }
                else if (c2 < full2.length) { c2++; t2.setString(full2.slice(0, c2)); }
                else { node.runAction(cc.sequence(cc.delayTime(2.2), cc.callFunc(close))); return; }
                node.runAction(cc.sequence(cc.delayTime(0.032), cc.callFunc(type)));
            };
            node.runAction(cc.sequence(cc.scaleTo(0.22, 1.06).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1), cc.callFunc(type)));
            KG.snd('pick');
        },

        /**
         * Hieu ung vao sanh (luat 19, "sanh casual phai wow"): thanh tren truot xuong, LOGO bung + sao lap lanh, thanh
         * duoi truot len, bang SETUP noi len roi tung o hien LAN LUOT, PLAY bung (back-out) + vet sang, hostess hien dan
         * va chao. Khoa cham ~0,9 s. Chi doi vi tri / scale / hien (khong dung opacity cho Scale9 / chu).
         */
        _intro: function () {
            var self = this, H = this.H - (this.ST || 0), i;     // 08/12 iOS: sao quanh logo (logo da ha ST)
            KG.music('lobby');
            var slide = function (node, dy, delay, dur) {
                if (!node) return;
                var p = node.getPosition();
                node.stopAllActions();
                node.setPosition(p.x, p.y + dy);
                node.runAction(cc.sequence(cc.delayTime(delay), cc.moveTo(dur, p).easing(cc.easeCubicActionOut())));
            };
            var pop = function (node, delay, from, dur) {
                if (!node) return;
                var s0 = node.getScale();
                node.setScale(s0 * from);
                node.setVisible(false);
                node.runAction(cc.sequence(cc.delayTime(delay), cc.show(), cc.scaleTo(dur, s0).easing(cc.easeBackOut())));
            };
            slide(this._kgTop, 70, 0, 0.36);
            slide(this._kgCheatBtn, 90, 0.05, 0.36);
            slide(this._kgBar, -120, 0.08, 0.4);
            slide(this._kgPanel, -330, 0.16, 0.44);
            if (this._kgLogo) {
                pop(this._kgLogo, 0.12, 0.35, 0.5);
                KG.fx.stars(this, G.logoX, H - G.logoT, Z.logo + 1, 10, 150, 0.4, 0.5, COL.win);
                KG.fx.twinkle(this, G.logoX, H - G.logoT, 300, 70, Z.logo + 1, 0.7, 0, 0.32, 0.9, COL.win);
                var lg = this._kgLogo;
                var logoShine = function () {
                    if (KG.gone(lg)) return;
                    var hostL = new cc.Node();
                    hostL.setPosition(lg.getPosition());
                    self.addChild(hostL, Z.logo + 1);
                    KG.fx.shine(hostL, 'kg_lb_logo', 0, { k: G.logoW / (KG.IMG.kg_lb_logo.w * PX), deg: 20, bw: 46, t: 1.1, op: 140 });
                    hostL.runAction(cc.sequence(cc.delayTime(1.3), cc.removeSelf()));
                };
                this.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(logoShine)));
                this.runAction(cc.sequence(cc.delayTime(1.4), cc.callFunc(function () {
                    self.runAction(cc.repeatForever(cc.sequence(cc.delayTime(5.2), cc.callFunc(logoShine))));
                })));
            }
            var tiles = [];
            if (this._kgRows) for (i = 0; i < this._kgRows.length; i++) tiles = tiles.concat(this._kgRows[i]);
            KG.reveal(tiles, 0.45, 0.06);
            if (this._kgPlay) {
                pop(this._kgPlay, 0.32, 0.3, 0.5);
                this._kgPlayFx(0.95);
            }
            if (this._kgDoors) {
                for (i = 0; i < this._kgDoors.length; i++) pop(this._kgDoors[i].vis, 0.3 + i * 0.08, 0.4, 0.34);
            }
            if (this._npc) {
                var np = this._npc, p0 = np.getPosition();
                np.setOpacity(0);
                np.setPosition(p0.x, p0.y - 14);
                np.runAction(cc.sequence(cc.delayTime(0.42), cc.spawn(cc.fadeIn(0.4),
                    cc.moveTo(0.45, p0).easing(cc.easeCubicActionOut()))));
            }
            this._busy = true;
            this.scheduleOnce(function () { self._busy = false; }, 0.9);
            this.scheduleOnce(function () { self._kgGreet(); }, 1.15);
        }
    };

    KG.lobby = lobby;
})();
