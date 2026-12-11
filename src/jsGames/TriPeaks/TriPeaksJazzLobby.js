/**
 * TriPeaks - TriPeaksJazzLobby.js - SANH theme JAZZ AGE SKYLINE 1929 (mockup gen/tb_lobby, tb_stats, tb_leave - anh duyet
 * 06/11 "ok lam di, lam theo de xuat nhe": giu hostess nhu to so 1, them tab TABLES vao shop).
 *
 * `TriPeaksJazz.lobby` = bo ham GHI DE cung ten cua CardLobby (tron o `extend(...)` cua TriPeaksLobby.js; ham cua chinh
 * TriPeaksLobby bi de thi giu ten `_tj<ten>`). KHONG ghi de ctor / onEnter / onExit / setup. CardLobby.ctor goi lan luot
 * _layout -> _buildFelt -> _buildTopBar -> _buildNpc -> _buildSummary -> _buildPlay -> _buildBottomBar -> _initInput ->
 * _sync; onEnter goi _sync + _intro - file nay thay tung khuc, giu nguyen _initInput (cham "< BACK" / vi o thanh tren,
 * phim back: shop -> popup tren cung -> LEAVE GAME?) va _play (khoa bam 2 lan) cua CardLobby.
 *
 * Bo cuc DOC 500 x 889 | 1111 (diem, do tren mockup crop 864x1536 / 1,728): thanh tren + logo bam DINH; PLAY (+ LEVEL n),
 * LEVELS, dai "n/600 STARS | BEST n", thanh duoi DAILY / SHOP / STATS bam DAY; nen lounge + hostess phu kieu cover neo
 * giua (kho 1111: x1,25). Chu TriPeaksLobby.setup() (playSub / chips / rows / second) giu nguyen, chi doi cach ve.
 * Moi hinh tu Codex (tripeaks-reskin-art/sanh: lb_frames / lb_icons / lb_door, cut_sanh.py; nen + hostess + logo: agent
 * ART). Chu dong ve bang code (TriPeaksJazz.text: Merriweather Black / Montserrat ExtraBold). ES5 thuan, khong trung
 * khoa object literal.
 */
(function () {
    if (typeof TriPeaksJazz === 'undefined') return;
    var TJ = TriPeaksJazz, COL = TJ.COL, PX = TJ.PX;

    TJ.add({
        // nen lounge + hostess: agent ART (ASSETS_ART.md)
        tj_bg_lobby: { f: 'bg/lobby.webp', w: 864, h: 1536 },
        tj_npc: { f: 'npc/npc.webp', w: 623, h: 526 },
        tj_npcb: { f: 'npc/npcb.webp', w: 623, h: 662 },
        tj_npcfx: { f: 'npc/npcfx.webp', w: 525, h: 722 },
        // sanh/lb_frames (Codex nen trong suot)
        tj_lb_top: { f: 'lb/lb_top.webp', w: 902, h: 115 },
        tj_lb_play: { f: 'lb/lb_play.webp', w: 748, h: 263 },
        tj_lb_levels: { f: 'lb/lb_levels.webp', w: 742, h: 148 },
        tj_lb_strip: { f: 'lb/lb_strip.webp', w: 738, h: 101 },
        tj_lb_bar: { f: 'lb/lb_bar.webp', w: 883, h: 203 },
        // sanh/lb_icons
        tj_lb_ic_daily: { f: 'lb/lb_ic_daily.webp', w: 85, h: 82 },
        tj_lb_ic_shop: { f: 'lb/lb_ic_shop.webp', w: 118, h: 88 },
        tj_lb_ic_stats: { f: 'lb/lb_ic_stats.webp', w: 94, h: 94 },
        tj_lb_dot: { f: 'lb/lb_dot.webp', w: 32, h: 33 },
        tj_lb_check: { f: 'lb/lb_check.webp', w: 40, h: 40 },
        tj_lb_star: { f: 'lb/lb_star.webp', w: 54, h: 52 },
        tj_lb_div: { f: 'lb/lb_div.webp', w: 12, h: 70 },
        tj_lb_trophy: { f: 'lb/lb_trophy.webp', w: 232, h: 169 },
        tj_lb_bubble: { f: 'lb/lb_bubble.webp', w: 362, h: 119 },
        // sanh/lb_door (du phong khi chua co tj_pop_door cua agent BAN)
        tj_lb_door: { f: 'lb/lb_door.webp', w: 430, h: 286 },
        // shop/sh_kit (vien onyx vien vang - dung lam nen vi sanh)
        tj_sh_pill: { f: 'shop/sh_pill.webp', w: 144, h: 55, ins: [28, 0, 28, 0] }
    });

    /**
     * So do (diem). `T` = tinh tu DINH man, `B` = tinh tu DAY man (giu nguyen o ca 889 lan 1111). Do tren mockup tb_lobby
     * (crop 864x1536 / 1,728) + co chu khop be ngang chu mockup bang chinh font (sanh/tools/fsize.py).
     * Anh Codex co bong do mem quanh than: `k*` = (ca anh) / (than dac) de THAN khop dung co mockup.
     */
    var G = {
        topH: 50, backX: 15, backT: 25, backSize: 19.6,
        walletX: 422.7, walletT: 25.2, walletW: 136, walletH: 36.5, walletCoin: 31, walletSize: 22,
        logoX: 249, logoT: 85, logoW: 309,
        play: { x: 251, b: 308, w: 408, h: 111, k: [1.011, 1.040], size: 66, dy: 13, sub: 24.3, subDy: -29.6 },
        levels: { x: 250, b: 209.3, w: 403, h: 62, k: [1.011, 1.057], size: 36.8, dy: 3 },
        strip: { x: 249.5, b: 145.4, w: 401, h: 46, k: [1.011, 1.086], size: 18.8, starX: 104, starW: 27,
                 t1X: 130.8, divX: 284.7, divH: 25, t2X: 303.8 },
        bar: { x: 249.7, b: 56.2, w: 479, h: 91.5, k: [1.010, 1.052] },
        door: { x: [97, 248, 402], iconB: 68, labelB: 32, size: 17.6, w: 140, h: 86,
                iconW: [44, 62.5, 47], icon: ['tj_lb_ic_daily', 'tj_lb_ic_shop', 'tj_lb_ic_stats'],
                label: ['DAILY', 'SHOP', 'STATS'], dotX: 24.5, dotY: 14.3, dotW: 15, chkW: 18,
                // 09/11 icon video trai nhan 'FREE COINS xN' (than icon rong vidW), ca cap rong toi da pairW (trong long
                // thanh duoi 22..478: cua 0 tam 97 -> +-73, chua le 2)
                vidW: 24, vidGap: 4, pairW: 146 }
    };

    // Loi chao cua hostess (lan dau vao sanh / cac lan sau) - [dong 1 serif, dong 2 sans]
    var GREET_FIRST = [['Welcome to the Skyline!', 'Three towers, one perfect night.']];
    var GREET_BACK = [['Welcome back, darling!', 'The band is playing your song.'],
                      ['Good evening!', 'Ready to light up the towers?'],
                      ['Back for more?', 'The skyline is waiting.'],
                      ['How marvelous!', 'Let us clear some peaks.']];

    /* ---- NPC SONG - bang toa do + nhip mat chep nguyen tu agent ART (art/npc/npc_block.js.txt, 06/11). Toa do = diem
     * thiet ke TUONG DOI goc NPC (at = giua mep DUOI than = mep duoi man 889, y len); R = o [x, y, w, h] px trong
     * npcfx.webp; SWAY = chu ky lac dau (giay); SEQ = nhip mat thuong, GREET = luc chao. ---- */
    var NPC = {
        at: [273.73, 0.11], body: [0.00, 513.89], bodyB: [0.00, 183.89],
        head: [-3.33, 678.61], band: [-3.33, 607.50], piv: [-8.68, 596.49], eye: [-38.61, 671.39], mouth: [-32.22, 642.50],
        ang: [-1.5, -1.125, -0.75, -0.375, 0, 0.375, 0.75, 1.125, 1.5],
        R: {
            hdr: [0, 0, 305, 223], hb0: [0, 227, 305, 51], hb1: [0, 282, 305, 51], hb2: [0, 337, 305, 51],
            hb3: [0, 392, 305, 51], hb4: [0, 447, 305, 51], hb5: [0, 502, 305, 51], hb6: [0, 557, 305, 51],
            hb7: [0, 612, 305, 51], hb8: [0, 667, 305, 51], ey_b1: [309, 0, 106, 73], ey_k1: [309, 154, 106, 73],
            ey_b2: [419, 0, 106, 73], ey_k2: [419, 154, 106, 73], ey_w1: [309, 462, 106, 73], ey_w2: [419, 462, 106, 73],
            ey_k3: [309, 231, 106, 73], ey_g1: [309, 77, 106, 73], ey_g2: [419, 77, 106, 73], ey_k4: [419, 231, 106, 73],
            ey_l1: [419, 308, 106, 73], ey_l2: [309, 385, 106, 73], ey_l3: [419, 385, 106, 73], ey_k5: [309, 308, 106, 73],
            mo_l1: [400, 539, 87, 67], mo_l2: [309, 610, 87, 67], mo_l3: [400, 610, 87, 67], mo_k5: [309, 539, 87, 67]
        },
        SWAY: 6.4,
        EYES: ['b1', 'k1', 'b2', 'k2', 'w1', 'w2', 'k3', 'g1', 'g2', 'k4', 'l1', 'l2', 'l3'],
        MOUTHS: ['l1', 'l2', 'l3']
    };
    (function () {
        var blink = [['b1', null, 0.035], ['k1', null, 0.035], ['b2', null, 0.035], ['k2', null, 0.07],
                     ['b2', null, 0.035], ['k1', null, 0.035], ['b1', null, 0.035]];
        var wink = [['w1', null, 0.05], ['w2', null, 0.05], ['k3', null, 0.6], ['w2', null, 0.05], ['w1', null, 0.05]];
        var dreamy = [['b1', null, 0.07], ['k1', null, 1.0], ['b1', null, 0.07]];
        // luat anh 06/11 (moi NPC): KHONG khung cuoi to ha mieng (k5), KHONG nhip liec (g1 / g2 / k4) - dinh cuoi = mat l3
        // + mieng khep l1
        var laugh = [['l1', 'l1', 0.08], ['l2', 'l1', 0.08], ['l3', 'l1', 1.1], ['l2', 'l1', 0.08], ['l1', 'l1', 0.08]];
        var idle = function (sec) { return [[null, null, sec]]; };
        /** Nhip mat (~17 s): dung - chop - nhay mat - chop doi - cuoi - lim dim - chop. */
        NPC.SEQ = [].concat(idle(1.8), blink, idle(2.8), wink, idle(1.4), blink, idle(0.22), blink,
                            idle(1.5), laugh, idle(1.2), dreamy, idle(1.1), blink, idle(1.9));
        /** Luc chao: cuoi ngay (mieng + mat cuoi) roi ve nhip thuong. */
        NPC.GREET = [].concat(laugh, idle(0.4), wink);
    })();

    var IVORY = COL.ivory, NUM = COL.num, WIN = COL.win;
    var Z = { bg: -2, npc: 1, bar: 4, top: 6, logo: 6, strip: 5, play: 7, greet: 9 };

    /** Ty le phong + hostess: cover 864x1536 (889 = 1, 1111 = 1,25). */
    function roomK(W, H) { return Math.max(W / 864, H / 1536) * TJ.MK; }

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

    /** Anh khung Codex co bong: THAN w x h diem (k = ca anh / than). */
    function plate(key, w, h, k) { return TJ.stretch(key, w * k[0], h * k[1]); }

    /** So dang hien tren nhan (bo dau phay). */
    function shownNum(lb) { return parseInt(('' + lb.getString()).replace(/[^0-9]/g, ''), 10) || 0; }

    var lobby = {

        /* ---- bo cuc --------------------------------------------------------------------------------------------- */

        _layout: function () {
            // _initInput cua CardLobby doc L.topH (o cham "< BACK" + vi); `_noSetup` = khong dang ky o cham the SETUP cu.
            this.L = { topH: G.topH, pad: 12, wide: false, barY: 8, barH: 88, k: roomK(this.W, this.H) };
            this._noSetup = true;
            this._sumRect = cc.rect(0, 0, 0, 0);
        },

        /** Nen lounge san thuong (agent ART, tam Codex bo hostess + UI) phu cover neo giua; chua co anh -> nen goc. */
        _buildFelt: function () {
            var W = this.W, H = this.H;
            if (!TJ.has('tj_bg_lobby')) { CardLobby.prototype._buildFelt.call(this); return; }
            var bg = TJ.sprite('tj_bg_lobby'), cs = bg.getContentSize();
            if (cs.width && cs.height) bg.setScale(Math.max(W / cs.width, H / cs.height));
            bg.setPosition(W / 2, H / 2);
            this.addChild(bg, Z.bg);
            this._bgImg = bg;
        },
        _paintFelt: function () { if (!this._bgImg) CardLobby.prototype._paintFelt.call(this); },
        _paintTopBar: function () {},
        repaintFelt: function () {},

        /* ---- thanh tren + logo ---------------------------------------------------------------------------------- */

        _buildTopBar: function () {
            // 08/12 iOS: thanh tren + vi + logo do tu day vung an toan tren (ST, chi iOS doc > 0); nen lounge giu nguyen.
            var W = this.W, H = this.H - (this.ST || 0);
            var top = new cc.Node();
            this.addChild(top, Z.top);
            this._tjTop = top;
            var bar = TJ.stretch('tj_lb_top', W + 4, (G.topH + 2) * 1.085);
            bar.setPosition(W / 2, H - (G.topH + 2) / 2 + 1);
            top.addChild(bar, 0);
            // 09/12 iOS (anh "bo HAN slot nen o topbar"): ST > 0 thi BO dai nen thanh tren, < BACK / vi nam thang tren nen
            // sanh, van duoi ST. ST = 0: y nhu cu.
            if (this.ST > 0) bar.setVisible(false);
            // 11/12 (anh): app mot game iOS -> khong ve "< BACK" (o cham cua CardLobby._initInput cung bo theo _canLeave)
            if (this._canLeave()) {
                var back = TJ.text('< BACK', G.backSize, { font: 'sans', ax: 0, color: IVORY, shDY: 1.5 });
                back.setPosition(G.backX, H - G.backT);
                top.addChild(back, 2);
                this._tjBack = back;
            }
            // vi mockup tb_lobby: vien ONYX vien vang (khong phai vien tim tj_ui_pill) -> pill shop/sh_pill lot sau
            var wp = TJ.slice9('tj_sh_pill', G.walletW * 1.091, G.walletH * 1.41);
            wp.setPosition(G.walletX, H - G.walletT - 1);
            top.addChild(wp, 2);
            var wl = TJ.wallet(top, G.walletX + 3, H - G.walletT, { w: G.walletW - 6, h: G.walletH, coin: G.walletCoin,
                                                                   size: G.walletSize, z: 3 });
            wl.worldPos = function () { return wl.coinPos(); };
            this._wallet = wl;
            // CardLobby._sync / _tapDaily cu goi _coinTag.set / bump
            this._coinTag = { set: function (n) { wl.set(n); }, bump: function () { wl.bump(); } };

            // co theo BE NGANG THAT cua anh (logo ART 533x292 - bang IMG cua loi co the con ghi co cu); chu TRIPEAKS
            // rong ~300 diem nhu mockup, chop thap giua van nam trong man
            var logo = TJ.sprite('tj_word_logo'), lw = logo.getContentSize().width;
            if (lw > 0) logo.setScale(G.logoW / lw);
            this._tjLogoK = lw > 0 ? G.logoW / (lw * PX) : 1;
            logo.setPosition(G.logoX, H - G.logoT);
            this.addChild(logo, Z.logo);
            this._tjLogo = logo;
        },

        /* ---- hostess song --------------------------------------------------------------------------------------- */

        /**
         * NPC SONG (luat 15 - khuon Spades / Klondike): than tinh (npc tren + npcb duoi) + DAU CUNG quay lien tuc quanh chan
         * co + 9 dai co HOA dan + manh mat / mieng Codex (RIFE noi suy) theo nhip SEQ; moi khung hinh tinh lai. Bang toa do
         * NPC do agent ART giao (art/npc/npc_block.js.txt). Thieu tam mat npcfx -> than tinh van tho nhe.
         */
        _buildNpc: function () {
            if (!TJ.has('tj_npc')) return;
            var W = this.W, H = this.H, k = this.L.k;
            var N = NPC;
            var root = new cc.Node();
            var at = N.at;
            // 08/12 iOS: hostess ha theo logo (ST) cho logo khong de len dau; chan van khuat sau PLAY / thanh duoi.
            root.setPosition(W / 2 + (at[0] - 250) * k, H / 2 + (at[1] - 444.5) * k - (this.ST || 0));
            root.setScale(k);
            root.setCascadeOpacityEnabled(true);
            this.addChild(root, Z.npc);
            this._npc = root;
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
            if (TJ.has('tj_npcb')) TJ.put(low, 'tj_npcb', N.bodyB[0], N.bodyB[1], 0);
            TJ.put(hold, 'tj_npc', N.body[0], N.body[1], 0);
            if (!TJ.has('tj_npcfx')) return;
            this._tjNpcLive(root, hold, N);
        },

        /** Phan dong cua NPC (dau lac + mat / mieng) - chep nguyen khuon KlondikeGoldLobby._buildNpc. */
        _tjNpcLive: function (root, hold, N) {
            var i, A = TJ.IMG.tj_npcfx, tex = cc.textureCache.addImage(TJ.DIR + A.f);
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
                    sp._tjZ = 1;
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
                if (sp._tjZ !== z) { face.reorderChild(sp, z); sp._tjZ = z; }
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
            root.tjGreet = function () {
                if (!N.GREET) return;
                var g = mkSegs(N.GREET);
                g.TE += 0.001;
                segs = g;
                si = 0;
                te = 0;
                hold.scheduleOnce(function () { segs = mkSegs(N.SEQ); si = 0; te = 0; }, g.TE);
            };
        },

        /* ---- dai "n/600 STARS | BEST n" (thay the tom tat chips cu) ---------------------------------------------- */

        _buildSummary: function () {
            var W = this.W, S = G.strip;
            var node = new cc.Node();
            node.setPosition(W / 2 + (S.x - 250), S.b);
            this.addChild(node, Z.strip);
            this._tjStrip = node;
            node.addChild(plate('tj_lb_strip', S.w, S.h, S.k), 0);
            var ox = -S.x;          // con cua node: x mockup -> x trong node
            var st = TJ.imgW('tj_lb_star', S.starW);
            st.setPosition(S.starX + ox, 1);
            node.addChild(st, 2);
            this._tjStripStar = st;
            var t1 = TJ.text('', S.size, { font: 'sans', color: NUM, ax: 0, shDY: 1.5 });
            t1.setPosition(S.t1X + ox, 1);
            node.addChild(t1, 2);
            var dv = TJ.img('tj_lb_div');
            if (TJ.has('tj_lb_div')) dv.setScale(S.divH / TJ.dh('tj_lb_div') * dv.getScale());
            dv.setPosition(S.divX + ox, 1);
            node.addChild(dv, 2);
            var t2 = TJ.text('', S.size, { font: 'sans', color: NUM, ax: 0, shDY: 1.5 });
            t2.setPosition(S.t2X + ox, 1);
            node.addChild(t2, 2);
            this._tjChips = [t1, t2];
            this._tjSyncChips();
        },

        /** Hai chu cua dai (cfg.chips): giu cho cu cua mockup; dai thi thu cho vua khoang toi vach / mep phai. */
        _tjSyncChips: function () {
            var c = this._tjChips;
            if (!c) return;
            var s = (this.cfg.chips ? this.cfg.chips() : []) || [];
            var S = G.strip, room = [S.divX - 10 - S.t1X, S.x + S.w / 2 - 16 - S.t2X];
            for (var i = 0; i < 2; i++) {
                c[i].setString(s[i] || '');
                c[i].setScale(1);
                TJ.fit(c[i], room[i]);
            }
        },

        /* ---- nut PLAY (+ LEVEL n) va LEVELS --------------------------------------------------------------------- */

        _buildPlay: function () {
            var self = this, W = this.W, P = G.play, Lv = G.levels;
            var bt = hitNode(this, W / 2 + (P.x - 250), P.b, P.w, P.h, Z.play);
            var pulse = new cc.Node();
            bt.vis.addChild(pulse, 1);
            pulse.addChild(plate('tj_lb_play', P.w, P.h, P.k), 0);
            var lb = TJ.text('PLAY', P.size, { color: IVORY, shDY: 2.4 });
            lb.setPosition(0, P.dy);
            TJ.fit(lb, P.w * 0.6);
            pulse.addChild(lb, 3);
            var sub = TJ.text(this.cfg.playSub ? this.cfg.playSub() : '', P.sub, { font: 'sans', color: NUM, shDY: 1.6 });
            sub.setPosition(0, P.subDy);
            TJ.fit(sub, P.w * 0.6);
            pulse.addChild(sub, 3);
            bt.pulse = pulse;
            this._tjPlay = bt;
            this._tjPlaySub = sub;
            this._btPlay = { setSub: function (s) { sub.setString(s); sub.setScale(1); TJ.fit(sub, P.w * 0.6); }, node: bt };
            TJ.touchIn(bt, bt.vis, P.w, P.h, function () {
                if (self._busy) return;
                TJ.snd('click');
                self._play(false);
            });

            // LEVELS -> ban do man (cfg.second.cb)
            var sec = this.cfg.second;
            var lv = hitNode(this, W / 2 + (Lv.x - 250), Lv.b, Lv.w, Lv.h, Z.play);
            lv.vis.addChild(plate('tj_lb_levels', Lv.w, Lv.h, Lv.k), 0);
            var lt = TJ.text(sec ? sec.label : 'LEVELS', Lv.size, { color: IVORY, shDY: 2 });
            lt.setPosition(0, Lv.dy);
            TJ.fit(lt, Lv.w * 0.7);
            lv.vis.addChild(lt, 2);
            this._tjLevels = lv;
            this._btNew = { node: lv };
            TJ.touchIn(lv, lv.vis, Lv.w, Lv.h, function () {
                if (self._busy) return;
                TJ.snd('click');
                if (sec && sec.cb) { sec.cb(); return; }
                self._play(false);
            });
        },

        /** Vet sang quet qua nut PLAY (luat "vet sang trong hinh nut") lap moi ~3,4 s + nut tho nhe + sao lap lanh. */
        _tjPlayFx: function (delay) {
            var bt = this._tjPlay, P = G.play;
            if (!bt) return;
            bt.pulse.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.0, 1.025).easing(cc.easeSineInOut()),
                                                            cc.scaleTo(1.0, 1).easing(cc.easeSineInOut()))));
            var kk = P.w * P.k[0] / TJ.dw('tj_lb_play');
            var sweep = function () {
                if (TJ.gone(bt)) return;
                TJ.fx.shine(bt.pulse, 'tj_lb_play', 2, { k: kk, deg: 22, bw: 70, t: 0.95, op: 150 });
            };
            bt.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(sweep)));
            bt.runAction(cc.sequence(cc.delayTime((delay || 0) + 0.2), cc.callFunc(function () {
                bt.runAction(cc.repeatForever(cc.sequence(cc.delayTime(3.4), cc.callFunc(sweep))));
            })));
            TJ.fx.twinkle(this, bt.getPositionX(), P.b, P.w * 0.9, P.h * 0.7, Z.play + 1, 0.55, 0, 0.36, (delay || 0) + 0.4,
                          WIN);
        },

        /* ---- thanh duoi: DAILY / SHOP / STATS ------------------------------------------------------------------- */

        _buildBottomBar: function () {
            var self = this, W = this.W, D = G.door, B = G.bar, i;
            var bar = new cc.Node();
            this.addChild(bar, Z.bar);
            this._tjBar = bar;
            var bg = plate('tj_lb_bar', B.w, B.h, B.k);
            bg.setPosition(W / 2 + (B.x - 250), B.b);
            bar.addChild(bg, 0);
            var cbs = [function () { self._tapDaily(); }, function () { self.openShop(); },
                       function () { self._openStats(); }];
            this._tjDoors = [];
            for (i = 0; i < 3; i++) {
                var dx = W / 2 + (D.x[i] - 250);
                var cy = (D.iconB + D.labelB) / 2;
                var d = hitNode(bar, dx, cy, D.w, D.h, 2);
                var ic = TJ.imgW(D.icon[i], D.iconW[i]);
                ic.setPosition(0, D.iconB - cy);
                d.vis.addChild(ic, 2);
                var lb = TJ.text(D.label[i], D.size, { font: 'sans', color: IVORY, shDY: 1.6 });
                lb.setPosition(0, D.labelB - cy);
                d.vis.addChild(lb, 3);
                d.icon = ic;
                d.lb = lb;
                d.cy = cy;
                (function (cb) {
                    TJ.touchIn(d, d.vis, D.w, D.h, function () { if (self._busy) return; TJ.snd('click'); cb(); });
                })(cbs[i]);
                this._tjDoors.push(d);
            }
            var dd = this._tjDoors[0], iy = D.iconB - dd.cy;
            // quang sang nhip sau icon DAILY khi con qua (luat 19: o hom nay sang nhip)
            this._tjDailyGlow = TJ.fx.glow(dd.vis, 0, iy, 1, 0.55, 150, WIN, true);
            var dot = TJ.imgW('tj_lb_dot', D.dotW);
            dot.setPosition(D.dotX, iy + D.dotY);
            dd.vis.addChild(dot, 5);
            var ds = dot.getScale();
            dot.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, ds * 1.18).easing(cc.easeSineInOut()),
                                                       cc.scaleTo(0.45, ds).easing(cc.easeSineInOut()))));
            var chk = TJ.imgW('tj_lb_check', D.chkW);
            chk.setPosition(-D.dotX, iy + D.dotY);
            dd.vis.addChild(chk, 5);
            this._tjDot = dot;
            this._tjChk = chk;
            // 09/11 (anh: "Btn free coin them icon xem video nhu solitaire"): icon video nga (tj_ui_video - cung bo voi nut
            // WATCH / x2 COIN / GET COINS) dung TRAI nhan 'FREE COINS xN'; _syncDaily bat / tat va can ca cap vao giua cua.
            var va = TJ.IMG.tj_ui_video;
            var vid = TJ.imgW('tj_ui_video', D.vidW * va.w / (va.w - 3));    // than anh 89 / 92 px
            vid.setPosition(0, D.labelB - dd.cy + 0.5);
            vid.setVisible(false);
            dd.vis.addChild(vid, 3);
            dd.vid = vid;
            // _tapDaily lay tam icon DAILY lam diem bung xu
            this._btDaily = { cx: dd.getPositionX(), cy: D.iconB, setSub: function () {}, setEnabled: function () {} };
        },

        /**
         * Cua DAILY BA trang thai (giu y CardLobby, so tay 03/10 "MOT icon moi luc"): con diem danh -> 'DAILY' + cham do;
         * da diem danh, con video -> ICON VIDEO + 'FREE COINS xN' + cham do (09/11, nhu Solitaire); het ca hai ->
         * 'BACK TOMORROW' + dau tich, icon toi (van nghe cham, bao BACK TOMORROW).
         */
        _syncDaily: function () {
            var d = this._tjDoors && this._tjDoors[0];
            if (!d) return;
            var can = CardProfile.canCheckin(), left = this._adMaxDay() - this._adUsedToday();
            var s = can ? 'DAILY' : (left > 0 ? 'FREE COINS x' + left : 'BACK TOMORROW');   // 09/11 anh: 'x' cho de hieu, nhu 8 game bai kia
            var D = G.door, video = !can && left > 0;
            var iw = (video && d.vid && !d.vid._tjMissing) ? D.vidW + D.vidGap : 0;
            d.lb.setString(s);
            d.lb.setScale(1);
            TJ.fit(d.lb, iw ? D.pairW - iw : D.w - 4);
            var lw = d.lb.getContentSize().width * d.lb.getScaleX();
            d.lb.setPositionX(iw / 2);
            if (d.vid) {
                d.vid.setVisible(iw > 0);
                d.vid.setPositionX(-(lw + iw) / 2 + D.vidW / 2);
            }
            var on = can || left > 0;
            if (this._tjDot) this._tjDot.setVisible(on);
            if (this._tjChk) this._tjChk.setVisible(!on);
            if (this._tjDailyGlow) this._tjDailyGlow.setVisible(on);
            d.icon.setColor(on ? cc.color(255, 255, 255) : cc.color(140, 132, 140));
            d.lb.setColor(on ? IVORY : cc.color(176, 168, 176));
        },

        /** Dong bo moi thu doc tu ho so (vi, DAILY, LEVEL n, dai sao). Vi dang dem len (xu bay) thi khong ghi de. */
        _sync: function () {
            if (this._wallet && !this._tjCounting) this._wallet.set(CardProfile.coins());
            this._syncDaily();
            if (this._btPlay && this.cfg.playSub) this._btPlay.setSub(this.cfg.playSub());
            this._tjSyncChips();
        },

        /* ---- xu bay / DAILY ------------------------------------------------------------------------------------- */

        _coinTarget: function () {
            var w = this._tjFlyWallet || this._wallet;
            return (w && w.worldPos) ? w.worldPos() : { x: this.W - 60, y: this.H - 30 };
        },

        /**
         * Xu bay to + tieng xu (luat 20): TriPeaksJazz.flyCoins ve vi (vi trong shop neu shop dang mo - `_tjFlyWallet`),
         * dong dau cham vi thi so DEM LEN tu so dang hien toi so that.
         */
        _flyCoins: function (fromX, fromY, count, onLand) {
            var self = this, w = this._tjFlyWallet || this._wallet;
            if (!w) { if (onLand) onLand(); return; }
            var from = shownNum(w.label);
            this._tjCounting = true;
            TJ.flyCoins(this, fromX, fromY, count, this._coinTarget(), function () {
                if (onLand) onLand();
                var to = CardProfile.coins();
                // vi trong shop co the da dong giua chung (nut X / back) -> khong cham node da go (JSB: Invalid Native Object)
                if (!TJ.gone(w.node)) TJ.countUp(w.label, from, to, 0.8, null, 0);
                self.scheduleOnce(function () {
                    self._tjCounting = false;
                    if (self._wallet) self._wallet.set(CardProfile.coins());
                    if (w !== self._wallet && !TJ.gone(w.node)) w.set(CardProfile.coins());
                    if (self._tjOnCoins) self._tjOnCoins();
                }, 0.95);
            }, function () { if (!TJ.gone(w.node)) w.bump(); });
        },

        /**
         * Lay xu mien phi tu (x, y): diem danh -> video +AD_REWARD -> BACK TOMORROW (y het CardLobby._tapDaily, chi khac
         * diem bung xu - shop goi tu nut GET COINS). Tra false khi het luot (da bao BACK TOMORROW).
         */
        _tjGetCoins: function (x, y, done) {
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
            this._tjGetCoins(b ? b.cx : this.W / 2, b ? b.cy : 60);
        },

        /** Dong bao ngan: dai onyx vien vang + chu vang, bung ra roi troi len (khong dung opacity cho chu). */
        toast: function (msg) {
            var old = this._toastLb;
            this._toastLb = null;
            if (old && !TJ.gone(old)) old.removeFromParent(true);
            var node = new cc.Node();
            node.setPosition(this.W / 2, G.bar.b + G.bar.h / 2 + 34);
            var zp = (typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 900;
            this.addChild(node, zp + 60);
            var t = TJ.text(msg, 19, { font: 'sans', color: NUM, shDY: 1.5 });
            var tw = Math.max(120, t.getContentSize().width + 48);
            node.addChild(plate('tj_lb_strip', tw, 40, G.strip.k), 0);
            t.setPosition(0, 1);
            node.addChild(t, 1);
            this._toastLb = node;
            var self = this;
            node.setScale(0.5);
            node.runAction(cc.sequence(cc.scaleTo(0.2, 1).easing(cc.easeBackOut()), cc.moveBy(1.0, 0, 16),
                cc.scaleTo(0.14, 0.01), cc.callFunc(function () { if (self._toastLb === node) self._toastLb = null; }),
                cc.removeSelf()));
        },

        /* ---- shop / stats / roi game ---------------------------------------------------------------------------- */

        openShop: function () {
            var self = this;
            if (TJ.shop && TJ.shop.open) {
                TJ.shop.open(this, {
                    onChange: function () { self._sync(); },
                    onClose: function () { self._tjFlyWallet = null; self._tjOnCoins = null; self._sync(); }
                });
                return;
            }
            CardLobby.prototype.openShop.call(this);
        },

        /**
         * STATS (mockup tb_stats): khung onyx cartouche STATS + X, cup vang co quat (quang + tia + sao) bung vao, 4 dong
         * (cfg.rows) hien LAN LUOT voi so DEM LEN, gach vang mo giua cac dong. App test (CardLobby.CHEAT) them dong CHEAT
         * +100000 (giu nguyen chuc nang ban live).
         */
        _openStats: function () {
            var self = this;
            if (this._sheet && this._sheet.alive && this._sheet.alive()) return;
            var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
            var cheat = !!CardLobby.CHEAT;
            // do tren mockup tb_stats: vien ngoai khung 62,5..436,3 x 310..581 diem (khung BAN lui vao ~5,5 / 11 diem)
            var n = rows.length, STEP = 40.3, W0 = 385;
            var h = 283 - (4 - n) * STEP + (cheat ? 54 : 0);
            var p = TJ.popup(this, W0, h, { title: 'STATS', titleSize: 40, titleW: 210, titleH: 55, dy: -1,
                                            onClose: function () { self._sheet = null; } });
            this._sheet = { alive: function () { return !TJ.gone(p.node); }, close: function () { p.close(); self._sheet = null; } };
            var b = p.box, top = h / 2, i;
            // mockup: cup + quat vang KHONG quang / tia -> chi quang rat nhe cho "song"
            TJ.heroArt(b, 'tj_lb_trophy', 0, top - 60, 112, { rays: false, glowOp: 55 });
            var nodes = [];
            var lines = new cc.DrawNode();
            b.addChild(lines, 3);
            var lc = cc.color(216, 183, 106, 170);
            for (i = 0; i < n; i++) {
                var y = top - 109.5 - STEP * i;
                var row = new cc.Node();
                row.setPosition(0, y);
                b.addChild(row, 4);
                var lb = TJ.text(rows[i][0], 25.2, { font: 'sans', color: IVORY, ax: 0, shDY: 1.6 });
                lb.setPosition(-152, 0);
                row.addChild(lb, 1);
                var v = '' + rows[i][1];
                var val = TJ.text(v, 25.2, { font: 'sans', color: NUM, ax: 1, shDY: 1.6 });
                val.setPosition(153, 0);
                TJ.fit(val, 150);
                row.addChild(val, 1);
                if (i < n - 1) lines.drawSegment(cc.p(-162, y - STEP / 2), cc.p(162, y - STEP / 2), 0.75, lc);
                nodes.push(row);
                this._tjCount(val, v, 0.3 + i * 0.1);
            }
            if (cheat) {
                var cb = TJ.button(b, 'ruby', 'CHEAT +' + CardLobby.CHEAT_COINS, 230, function () {
                    CardProfile.addCoins(CardLobby.CHEAT_COINS);
                    CardProfile.flush();
                    p.close();
                    self._sheet = null;
                    self._flyCoins(self.W / 2, self.H / 2, 8, function () { self._sync(); });
                    self.toast('+' + CardLobby.CHEAT_COINS);
                }, { h: 40, size: 18, font: 'sans', z: 6 });
                cb.setPosition(0, -h / 2 + 36);
                nodes.push(cb);
            }
            TJ.reveal(nodes, 0.2, 0.1);
        },

        /** Gia tri STATS dem len: '12', '17 / 600', '200  (v3)' (dem so dau, giu phan sau); chuoi khac de nguyen. */
        _tjCount: function (lb, v, delay) {
            var m = /^(\d+)(.*)$/.exec(v);
            if (!m) return;
            var tail = m[2];
            TJ.countUp(lb, 0, parseInt(m[1], 10), 0.7, function (x) { return x + tail; }, delay);
        },

        /**
         * LEAVE GAME? (mockup tb_leave) = hop hoi chung cua theme (TJ.askBox - CUNG hop voi hop roi van cua ban choi):
         * cartouche, cua thang may vang (tj_pop_door cua BAN, du phong tj_lb_door) bung vao co quang + tia + sao, them
         * anh sang LAP LANH SAU cua (luat 19), cau BACK TO THE GAME LIST, YES ruby (roi) / NO tim (o lai). Back = NO.
         */
        _exitPopup: function () {
            var self = this;
            if (this._exitBox && !TJ.gone(this._exitBox)) return;
            var art = TJ.has('tj_pop_door') ? 'tj_pop_door' : 'tj_lb_door';
            var p = TJ.askBox(this, {
                // do tren mockup tb_leave: vien ngoai khung 56..444 x 330..619 diem
                title: 'LEAVE GAME?', titleW: 267, art: art, artW: 205, artRays: false, sub: 'BACK TO THE GAME LIST',
                yes: 'YES', no: 'NO', yesKind: 'ruby', noKind: 'violet', w: 398, h: 303, dy: -30,
                g: { artY: 54, subY: -36, btnY: -91, btnX: 86, btnW: 157, btnH: 50, btnSize: 35, subSize: 25.8 },
                onYes: function () {
                    self._exitBox = null;
                    if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
                },
                onNo: function () { self._exitBox = null; }
            });
            this._exitBox = p.node;
            // anh sang lap lanh SAU cua: sao vang nhay quanh khung cua + quang vang nhip o khe cua
            var b = p.box;
            TJ.fx.twinkle(b, 0, 54, 230, 120, 1, 0.16, 0, 0.3, 0.5, WIN);
            var g = TJ.fx.glow(b, 0, 46, 1, 0.55, 110, WIN, true);
            if (g) g.setScale(g.getScale() * 0.6, g.getScale() * 1.25);
        },

        /* ---- loi chao + hieu ung vao sanh ----------------------------------------------------------------------- */

        /**
         * Hostess chao (bong bong nga vien vang, duoi chi ve mieng): dong 1 serif + dong 2 sans GO TUNG CHU; lan dau vao
         * game cau chao rieng, cac lan sau cau "quay lai". Tu tat sau ~2,6 s; cham bong bong = tat ngay.
         */
        _tjGreet: function () {
            if (TJ.gone(this) || this._tjGreetNode || !TJ.has('tj_lb_bubble') || !this._npc) return;
            var self = this, k = this.L.k, np = this._npc.getPosition();
            var d = CardProfile.data();
            var first = !d.tjSeen;
            if (first) { d.tjSeen = 1; CardProfile.touch(); CardProfile.flush(); }
            var list = first ? GREET_FIRST : GREET_BACK;
            var g = list[Math.floor(Math.random() * list.length)];
            if (this._npc.tjGreet) this._npc.tjGreet();
            var mouth = NPC.mouth;
            var mx = np.x + mouth[0] * k, my = np.y + mouth[1] * k;
            var A = TJ.IMG.tj_lb_bubble, BW = 186, s = BW / (A.w * PX);
            var bh = A.h * PX * s;
            // duoi bong bong o goc DUOI-TRAI anh (mui chi xuong trai) -> dat bong bong sat mep PHAI, day ngang mieng
            // (cao hon thi de len long vu / mat hostess)
            var cx = Math.min(this.W - 8 - BW / 2, mx + 60 + BW / 2), cy = my + 2 + bh / 2;
            var capY = this.H - (this.ST || 0) - G.topH - 70;      // 08/12 iOS: tran duoi thanh tren da ha ST
            if (cy + bh / 2 > capY) cy = capY - bh / 2;
            var node = hitNode(this, cx, cy, BW, bh, Z.greet);
            var bub = TJ.img('tj_lb_bubble');
            bub.setScale(PX * s);
            node.vis.addChild(bub, 0);
            var bodyY = 4;
            var t1 = TJ.text('', 17, { color: cc.color(46, 22, 70), shadow: false });
            t1.setPosition(0, bodyY + 10);
            node.vis.addChild(t1, 2);
            var t2 = TJ.text('', 12.5, { font: 'sansB', color: cc.color(86, 48, 120), shadow: false });
            t2.setPosition(0, bodyY - 11);
            node.vis.addChild(t2, 2);
            var probe1 = TJ.text(g[0], 17, { shadow: false }), probe2 = TJ.text(g[1], 12.5, { font: 'sansB', shadow: false });
            t1.setScale(Math.min(1, (BW - 30) / Math.max(1, probe1.getContentSize().width)));
            t2.setScale(Math.min(1, (BW - 26) / Math.max(1, probe2.getContentSize().width)));
            this._tjGreetNode = node;
            var gone = false;
            var close = function () {
                if (gone) return;
                gone = true;
                node.stopAllActions();
                node.runAction(cc.sequence(cc.scaleTo(0.16, 0.01).easing(cc.easeSineIn()), cc.callFunc(function () {
                    self._tjGreetNode = null;
                }), cc.removeSelf()));
            };
            TJ.touchIn(node, node.vis, BW, bh, close);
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
            TJ.snd('pick');
        },

        /**
         * Hieu ung vao sanh (luat 19, "sanh casual phai wow"): thanh tren truot xuong, LOGO bung + sao lap lanh + vet
         * sang, thanh duoi truot len, dai sao truot vao + so DEM LEN, LEVELS truot vao, PLAY bung (back-out) + vet sang,
         * 3 cua hien lan luot, hostess hien dan roi chao. Khoa cham ~0,9 s. Chi doi vi tri / scale / hien.
         */
        _intro: function () {
            var self = this, H = this.H - (this.ST || 0), W = this.W, i;     // 08/12 iOS: H chi dung cho sao quanh logo
            TJ.music('lobby');
            var slide = function (node, dx, dy, delay, dur) {
                if (!node) return;
                if (node.__tjP === undefined) node.__tjP = node.getPosition();
                var p = node.__tjP;
                node.stopAllActions();
                node.setPosition(p.x + dx, p.y + dy);
                node.runAction(cc.sequence(cc.delayTime(delay), cc.moveTo(dur, p).easing(cc.easeCubicActionOut())));
            };
            var pop = function (node, delay, from, dur) {
                if (!node) return;
                if (node.__tjS === undefined) node.__tjS = node.getScale();
                var s0 = node.__tjS;
                node.setScale(s0 * from);
                node.setVisible(false);
                node.runAction(cc.sequence(cc.delayTime(delay), cc.show(), cc.scaleTo(dur, s0).easing(cc.easeBackOut())));
            };
            slide(this._tjTop, 0, 70, 0, 0.36);
            slide(this._tjBar, 0, -120, 0.06, 0.4);
            slide(this._tjStrip, -W, 0, 0.14, 0.42);
            slide(this._tjLevels, W, 0, 0.2, 0.42);
            if (this._tjChips) {
                // so trong dai DEM LEN: '17/600 STARS' (so dau) va 'BEST 4820' (so cuoi)
                var s = (this.cfg.chips ? this.cfg.chips() : []) || [];
                for (i = 0; i < 2; i++) {
                    var lbc = this._tjChips[i], str = s[i] || '', m1 = /^(\d+)(.*)$/.exec(str), m2 = /^(.*\D)(\d+)$/.exec(str);
                    if (m1) {
                        (function (lb, tail, v, d) {
                            TJ.countUp(lb, 0, v, 0.8, function (x) { return x + tail; }, d);
                        })(lbc, m1[2], parseInt(m1[1], 10), 0.5 + i * 0.08);
                    } else if (m2) {
                        (function (lb, head, v, d) {
                            TJ.countUp(lb, 0, v, 0.8, function (x) { return head + x; }, d);
                        })(lbc, m2[1], parseInt(m2[2], 10), 0.5 + i * 0.08);
                    }
                }
                if (this._tjStripStar) {
                    var st = this._tjStripStar;
                    this.runAction(cc.sequence(cc.delayTime(1.35), cc.callFunc(function () {
                        if (TJ.gone(st)) return;
                        var p = st.getParent().convertToWorldSpace(st.getPosition());
                        TJ.fx.stars(self, p.x, p.y, Z.strip + 2, 8, 44, 0, 0.3, WIN);
                        TJ.bump(st);
                    })));
                }
            }
            if (this._tjLogo) {
                pop(this._tjLogo, 0.12, 0.35, 0.5);
                TJ.fx.stars(this, G.logoX, H - G.logoT, Z.logo + 1, 10, 150, 0.4, 0.5, WIN);
                TJ.fx.twinkle(this, G.logoX, H - G.logoT, 300, 80, Z.logo + 1, 0.7, 0, 0.32, 0.9, WIN);
                var lg = this._tjLogo;
                var logoShine = function () {
                    if (TJ.gone(lg)) return;
                    var hostL = new cc.Node();
                    hostL.setPosition(lg.getPosition());
                    self.addChild(hostL, Z.logo + 1);
                    TJ.fx.shine(hostL, 'tj_word_logo', 0, { k: self._tjLogoK, deg: 20, bw: 46, t: 1.1, op: 140 });
                    hostL.runAction(cc.sequence(cc.delayTime(1.3), cc.removeSelf()));
                };
                this.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(logoShine)));
                this.runAction(cc.sequence(cc.delayTime(1.4), cc.callFunc(function () {
                    self.runAction(cc.repeatForever(cc.sequence(cc.delayTime(5.2), cc.callFunc(logoShine))));
                })));
            }
            if (this._tjPlay) {
                pop(this._tjPlay, 0.3, 0.3, 0.5);
                this._tjPlayFx(0.95);
            }
            if (this._tjDoors) {
                for (i = 0; i < this._tjDoors.length; i++) pop(this._tjDoors[i].vis, 0.3 + i * 0.08, 0.4, 0.34);
            }
            if (this._npc) {
                var np = this._npc;
                if (np.__tjP === undefined) np.__tjP = np.getPosition();
                var p0 = np.__tjP;
                np.stopAllActions();
                np.setOpacity(0);
                np.setPosition(p0.x, p0.y - 14);
                np.runAction(cc.sequence(cc.delayTime(0.42), cc.spawn(cc.fadeIn(0.4),
                    cc.moveTo(0.45, p0).easing(cc.easeCubicActionOut()))));
            }
            this._busy = true;
            this.scheduleOnce(function () { self._busy = false; }, 0.9);
            this.scheduleOnce(function () { self._tjGreet(); }, 1.15);
        }
    };

    TJ.lobby = lobby;
    TJ.LOBBY_G = G;
})();
