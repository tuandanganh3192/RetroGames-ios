/**
 * Tongits - TongitsFiestaLobby.js - sanh FIESTA GRANDE (mockup tg1_fiesta_lobby anh duyet 03/11/2026 "Ok nhe": hostess
 * Filipina ao terno do tay bom + vuong mien vang hoa sampaguita, cam quat bai J Q K A; cong tre ket hoa + den capiz; nha
 * tho da, day co banderitas, phao hoa) + popup sanh (DAILY, MISSIONS, BANKRUPT, PROFILES, RULES, loi chao MABUHAY!).
 *
 * `TongitsFiesta.lobby` = object cac ham tron vao TongitsLobby (khoa TongitsLobby chua khai) - ham TgLobby / CardLobby
 * cung ten bi thay, `this._super()` van goi len lop cha. `TongitsFiesta.openRules(layer)` dung chung sanh + ban.
 *
 * Chep KY THUAT cua TonkHarlemLobby.js (khong chep HINH). Moi manh hinh la TAM TACH Codex tu mockup da duyet
 * (tongits-reskin-art/lob: mk_lob.py -> al.py -> cut_lob.py / cut_bg.py; popup: mk_pop.py -> cut_pop.py), chinh mau ve
 * mockup (colorfit), cat o x1,8 px moi diem thiet ke (res/TongitsFiesta/lobby, .../pop). Nen sanh = chinh mockup o cho
 * khong co manh nao de len, nen Codex o duoi hostess / UI / long thanh duoi. Khung popup = bo kit chung tf_ui_*.
 * Chu dong (so, nhan, cau chao, luat) in bang TongitsFiesta.text - co chu + toa do do tren mockup (khung 889x500;
 * mockup 1536x864 = x1,728 px/diem). Chu sanh: Poppins Bold (do ti le rong / cao chu mockup: DAILY REWARDS +5 %, GAME
 * RULES -6 %, STAKE 50 COINS PER HAND -1 %, so vi -1 %); bong bong chao: Nunito Black (res/fonts, chu tron dam).
 * Man rong hon (20:9 = 1111): cot phai (vi, logo, PLAY, bang muc cuoc, ban gio bai) dich theo mep phai, hostess + nut
 * back giu mep trai, thanh duoi gian ngang (9-slice, hai dau tre giu nguyen) + 6 cua gian deu theo.
 * Viet ES5 (SpiderMonkey cua JSB), khong trung khoa trong mot object literal.
 */
(function () {
    var V = TongitsFiesta, PX = V.PX;
    if (!V.table) V.table = {};
    V.lobby = V.lobby || {};

    V.add({
        tf_lb_bg: { f: 'lobby/bg.webp', w: 1600, h: 900 },
        tf_lb_npc: { f: 'lobby/npc.webp', w: 584, h: 876 },
        tf_lb_back: { f: 'lobby/back.webp', w: 94, h: 94 },
        tf_lb_wallet: { f: 'lobby/wallet.webp', w: 283, h: 82 },
        tf_lb_logo: { f: 'lobby/logo.webp', w: 402, h: 222 },
        tf_lb_play: { f: 'lobby/play.webp', w: 639, h: 206 },
        tf_lb_panel: { f: 'lobby/panel.webp', w: 709, h: 242 },
        tf_lb_fill: { f: 'lobby/fill.webp', w: 527, h: 34, ins: [22, 0, 22, 0] },
        tf_lb_knob: { f: 'lobby/knob.webp', w: 59, h: 58 },
        tf_lb_dot: { f: 'lobby/dot.webp', w: 26, h: 25 },
        tf_lb_tick: { f: 'lobby/tick.webp', w: 88, h: 41 },
        // anh 05/11 (muc 17): tren gio KHONG con la bai / chu FIGHT - den parol, chau sampaguita, quat abaniko (Codex sua anh
        // cu, r3/cut_deco3.py; truoc 04/11 v4 da bo 2 quat bai hai ben)
        tf_lb_deco: { f: 'lobby/deco.webp', w: 980, h: 300 },
        tf_lb_rail: { f: 'lobby/rail.webp', w: 1589, h: 182, ins: [140, 0, 140, 0] },
        tf_lb_d_daily: { f: 'lobby/d_daily.webp', w: 139, h: 134 },
        tf_lb_d_video: { f: 'lobby/d_video.webp', w: 140, h: 136 },
        tf_lb_d_miss: { f: 'lobby/d_miss.webp', w: 136, h: 135 },
        tf_lb_d_rules: { f: 'lobby/d_rules.webp', w: 138, h: 136 },
        tf_lb_d_prof: { f: 'lobby/d_prof.webp', w: 138, h: 135 },
        tf_lb_d_shop: { f: 'lobby/d_shop.webp', w: 136, h: 136 },
        tf_lb_bubble: { f: 'lobby/bubble.webp', w: 595, h: 224 }
    });

    var W0 = 889, MKP = 1.728;
    /** px mockup (anh 1536x1024 day du) -> diem thiet ke khung 889 (y len). */
    function mx(x) { return x / MKP; }
    function my(y) { return 500 - (y - 80) / MKP; }

    /*
     * Toa do do tren mockup tg1_fiesta_lobby (tam manh, khung 889x500, y len) - manifest lob/man.json; chu: TAM CHU HOA
     * (Poppins: tam chu hoa = tam node). Co chu = chieu cao chu hoa mockup / 1,728 / 0,7 (fm2.py).
     */
    var G = {
        npc: [239.9, 0],            // giua mep DAY than hostess (keo xuong tan day man: thay vay qua long thanh duoi)
        back: [42.2, 468.8], logo: [612.3, 440.1],
        wallet: [800.9, 470.2], wNum: [804.1, 470.5], wNumSize: 21.3, wNumMax: 78, wCoin: [741.3, 470.5],
        play: [638.0, 325.8], playHit: [638.0, 325.8, 340, 108],
        panel: [640.9, 215.9],
        // bang muc cuoc: dong 1 "STAKE 50 COINS PER HAND" do tham, dong 2 "3 PLAYERS - 6 HANDS" nau den [x, y, co, rong max]
        sumStake: [646.7, 246.5, 18.5, 300], sumChips: [642.9, 228.9, 14.1, 260],
        // ranh thanh keo trong manh panel (vien ngoai px tam 862..1350, tam y 595; long 867,5..1345,8 cao 26,6):
        // [mep trai ngoai, tam y, dai ngoai, cao ngoai] du. Moc chia deu tu TAM HAI DAU TRON (thanh-keo-moc-het-hai-dau).
        track: [498.8, 202.0, 282.4, 20.3], fillX: 500.3,
        tickY: 178.5, tickSize: 14.05, tickPillY: 179.1,
        deco: [620.1, 81.0],        // ban gio + do le hoi (parol / sampaguita / quat, 05/11) + hoa dam but + khan ban keo xuong day man (theo cot phai)
        rail: [443.6, 47.7, 882.8],
        doors: [[96.9, 56.4], [237.8, 55.8], [374.1, 56.1], [512.2, 55.8], [651.6, 56.1], [789.1, 55.8]],
        labX: [97.8, 239.9, 375.3, 513.6, 654.5, 789.4], labY: 19.3, labSize: 15.9
    };
    var POPF = V.DIR + 'Poppins-Bold.ttf';
    var NUN = 'res/fonts/font_nunito.ttf';       // Nunito Black (portal) - chu tron dam cua bong bong MABUHAY!
    V.FONT_POP = POPF;

    var WHITE = cc.color(255, 255, 255), INK_SH = cc.color(26, 4, 6);
    var STK_RED = cc.color(150, 14, 24), STK_INK = cc.color(52, 16, 12), TICK_INK = cc.color(88, 22, 12);

    function commas(n) {
        var s = '' + Math.round(Math.abs(n)), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + out;
    }
    V.commas = V.commas || commas;

    /** Sprite tf_* dat tai (x, y), them vao `parent` o z. */
    function put(parent, key, x, y, z) {
        var s = V.img(key);
        s.setPosition(x, y);
        parent.addChild(s, z || 0);
        return s;
    }

    /** Bat truyen MAU cho ca cay con (nhuom toi thanh nut day luc hostess chao - v9). */
    function cascadeColor(node) {
        node.setCascadeColorEnabled(true);
        var ch = node.getChildren(), i;
        for (i = 0; i < ch.length; i++) cascadeColor(ch[i]);
        return node;
    }

    /** Chu dat tai (x, y). Mac dinh Poppins Bold. */
    function txt(parent, s, size, x, y, o, z) {
        o = o || {};
        if (!o.font) o.font = POPF;
        var t = V.text(s, size, o);
        t.setCascadeOpacityEnabled(true);          // nut cha mo dan (hang nhiem vu, popup) thi chu mo theo
        t.setPosition(x, y);
        parent.addChild(t, z || 2);
        return t;
    }

    /** Ha co chu toi khi vua `maxW`. */
    function fitW(t, s, size, maxW, min) {
        t.setString(s);
        var w = t.getContentSize().width;
        t.setScale(w > maxW ? Math.max(min || 0.6, maxW / w) : 1);
    }

    /* ======================================================================
     * SANH - ham ghi de cho TongitsLobby (tron vao TgLobby.extend o TongitsLobby.js)
     * ====================================================================== */
    var LB = {

        /**
         * v9 (anh 05/11: "lan dau vao da bat gui shop"): KHOA CHAM LUC SANH BAY VAO thuc ra chua bao gio chay -
         * TgLobby.ctor goi `_entrance` (dat `_busy` 0,62 s) TRUOC khi sanh vao cay, roi CardLobby.onEnter ha `_busy`
         * ngay ("quay lai sanh phai ha khoa PLAY"). Nen 0,62 s dau, khi vi / 6 cua con dang bay vao (popup DAILY chua kip
         * che o 0,75 s), mot cham vao goc phai tren (vi + o cham goc cua CardLobby) hay cua SHOP la MO SHOP - o cham la
         * hinh chu nhat CO DINH tai cho cuoi, khong theo nut dang bay. Lan dau vao (quay may doc -> ngang, ham tai CDN,
         * cham ô game hai lan) la luc de cham nham nhat.
         * Sua o theme: khoa RIENG cac o cham (`_tfEntering`, V.ENTER_LOCK giay sau onEnter - khong dung `_busy` de goi
         * `_play` tu code / bo test van chay), va mot listener uu tien co dinh -1 (sau scrim popup -50 / -60, truoc listener
         * cua sanh) GHI LAI cham bat dau luc dang khoa: cham do nha tay sau khi het khoa cung khong kich o nao (CardLobby
         * nhan cham ca luc khoa roi xet o luc NHA). Khong sua CardLobby / TgKit.
         */
        onEnter: function () {
            this._super();
            var self = this;
            this._tfEntering = true;
            this._tfLockN = (this._tfLockN | 0) + 1;
            var my = this._tfLockN;
            this.scheduleOnce(function () { if (self._tfLockN === my) self._tfEntering = false; }, V.ENTER_LOCK);
            if (!this._tfDownL) {
                this._tfDownL = cc.EventListener.create({
                    event: cc.EventListener.TOUCH_ONE_BY_ONE,
                    swallowTouches: false,
                    onTouchBegan: function () {
                        if (TonkUi.gone(self)) return false;
                        self._tfDownLocked = !!(self._tfEntering || self._busy);
                        return false;
                    }
                });
                cc.eventManager.addListener(this._tfDownL, -1);
            }
        },

        onExit: function () {
            if (this._tfDownL) { TongitsFiesta.unlisten(this._tfDownL); this._tfDownL = null; }
            this._super();
        },

        _layout: function () {
            this._super();
            var L = this.L;
            // 09/12 iOS ngang: L.sx = khe tai tho / goc bo moi ben (TongitsFiesta.safeX, Android = 0): nut back (+ CHEAT) cong
            // sx, cot phai tru sx, hang cua gian trong [sx, W - sx]; nen + thanh duoi van phu kin man.
            L.sx = V.safeX ? V.safeX() : 0;
            L.dx = this.W - W0 - L.sx;     // man rong hon mockup: cot phai dich theo
            L.topH = 66;                   // o cham back / vi (CardLobby._initInput) phu het nut
        },

        /** Nen le hoi (mockup + nen Codex duoi hostess / UI): phu kin man, can giua. */
        _buildFelt: function () {
            TonkUi.preload();
            var a = V.IMG.tf_lb_bg, bg = V.img('tf_lb_bg');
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
            var back = this._canLeave() ? put(this, 'tf_lb_back', bx, G.back[1], 2) : null;
            // o cham back cua CardLobby._initInput nam x 0..100: nut doi vao thi them o cham NGAY nut (dang ky truoc -> thang)
            if (back && L.sx > 0) this._hits.push({ rect: cc.rect(bx - 40, this.H - L.topH, 80, L.topH), cb: function () { self._exitPopup(); } });
            if (back) back._tfFrom = 't';
            // luat 21: nut CHEAT chung (CardCheat.js) - chi hien o goi test (TgKit.cheatOn), ben phai nut back
            if (this._cheatBtn && this._cheatBtn.getParent()) this._cheatBtn.removeFromParent(true);
            this._cheatBtn = (typeof CardCheat !== 'undefined') ? CardCheat.lobbyButton(this, bx + 84, G.back[1], 20) : null;
            var logo = put(this, 'tf_lb_logo', G.logo[0] + dx, G.logo[1], 2);
            logo._tfFrom = 't';

            // Vi: pill do tham vien vang (dong xu bich + nut + do) + so co dau phay.
            var wx = G.wallet[0] + dx, wy = G.wallet[1];
            var wn = new cc.Node();
            wn.setPosition(wx, wy);
            wn._tfFrom = 't';
            this.addChild(wn, 2);
            put(wn, 'tf_lb_wallet', 0, 0, 0);
            var num = txt(wn, '0', G.wNumSize, G.wNum[0] - G.wallet[0], G.wNum[1] - G.wallet[1],
                          { color: WHITE, shadowColor: INK_SH });
            this._coinTag = {
                node: wn,
                set: function (n) { fitW(num, commas(n), G.wNumSize, G.wNumMax, 0.6); },
                setVisible: function (v) { wn.setVisible(v); },
                bump: function () {
                    wn.stopAllActions();
                    wn.setScale(1);
                    wn.runAction(cc.sequence(cc.scaleTo(0.09, 1.06), cc.scaleTo(0.13, 1)));
                }
            };
            this._coinXY = { x: G.wCoin[0] + dx, y: G.wCoin[1] };
            // Cham ca pill (ca nut +) = mo cua hang - dang ky TRUOC o cham goc phai cua CardLobby.
            var ww = V.IMG.tf_lb_wallet.w * PX, wh = V.IMG.tf_lb_wallet.h * PX;
            this._hits.push({ rect: cc.rect(wx - ww / 2, wy - wh / 2, ww, wh), cb: function () { self.openShop(); } });
        },

        /** Xu bay ve vi = dong xu bich vang cua mockup (cung manh nut keo). */
        _coinSprite: function (sz) {
            var s = V.img('tf_lb_knob');
            s.setScale(sz / V.IMG.tf_lb_knob.w * 1.15);
            return s;
        },

        /** Back o sanh: hop LEAVE GAME? Fiesta (TongitsFiesta.askBox - cung hop trong ban), khong phai hop chung. */
        _exitPopup: function () {
            if (!V.askBox || !V.IMG.tf_ui_frame) return this._super();
            if (this._exitOpen) return;
            var self = this;
            this._exitOpen = true;
            cc.log('TONGITS: hop roi game (Fiesta)');
            // luat 19: quang sang + sao nhay SAU cua go do chinh V.askBox ve (TongitsFiesta.js) - sanh khong them gi
            V.askBox(this, { title: 'LEAVE GAME?', sub: 'Back to the game list - coins are saved.', yes: 'LEAVE', no: 'STAY',
                             onYes: function () { self._exitOpen = false; GameUtils.backToMainScene(); },
                             onNo: function () { self._exitOpen = false; } });
        },

        /** Hostess (than tinh + dau / mat / mieng song - xem _npcLive). */
        _buildNpc: function () {
            var self = this;
            var hold = new cc.Node();
            hold.setPosition(G.npc[0], G.npc[1]);
            hold._tfFrom = 'l';
            this.addChild(hold, 1);
            var body = V.img('tf_lb_npc');
            body.setAnchorPoint(0.5, 0);
            hold.addChild(body, 0);
            this._npcBody = body;
            if (this._npcLive) this._npcLive(hold);
            // tho nhe quanh mep duoi
            hold.runAction(cc.repeatForever(cc.sequence(
                cc.scaleTo(1.9, 1.003, 1.008).easing(cc.easeSineInOut()),
                cc.scaleTo(1.9, 1, 1).easing(cc.easeSineInOut()))));
            this._npc = hold;
            if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
        },

        /**
         * NPC chao (mockup tgf_bubble): nen + moi nut TOI di (hostess sang - nang len tren lop toi trong luc chao), bong
         * bong kem vien vang + day co banderitas, duoi chi xuong-trai vao hostess; dong "MABUHAY!" do to + hai dong than
         * den, go tung chu; "TAP TO CONTINUE" duoi bong - cham dau cung dong ngay, khong thi tu tat.
         * Lan dau vao game = cau cua mockup, cac lan sau = cau "quay lai" (data().tgSeen nhu TgLobby).
         */
        _npcGreet: function () {
            if (!this.getParent() || this._greet) return;
            var self = this, W = this.W, H = this.H;
            // popup DAILY tu mo (0,75 s) / ho tro / NOT ENOUGH COINS dang che: chao SAU khi dong, khong go chu duoi lop toi
            if (this._dailyPop || this._supportPop || this._nePop) { this.scheduleOnce(function () { self._npcGreet(); }, 0.6); return; }
            if (!V.IMG.tf_lb_bubble) return;
            var key = this.cfg.game || 'tongits';
            var d = CardProfile.data();
            if (!d.tgSeen) d.tgSeen = {};
            var first = !d.tgSeen[key];
            if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
            var g = first ? V.GREET_FIRST[0] : V.GREET_BACK[Math.floor(Math.random() * V.GREET_BACK.length)];
            var game = (this.cfg.title || 'TONGITS').toUpperCase();
            var B = V.BUB;

            var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
            this.addChild(dim, 8);
            dim.runAction(cc.fadeTo(0.25, V.GREET_DIM));
            this._greetDim = dim;
            if (this._npc) this.reorderChild(this._npc, 9);
            // v9 (anh 05/11: "npc khi noi thi day len layer cao hon de len bottom bar"): hostess van sang tren lop toi
            // nhung thanh nut day (khung tre + 6 cua) nang len TREN ca hostess lan bong bong, nhuom toi bang lop toi
            this._tfBarUp(true, 0.25);

            // v8: bong dich phai; man hep ma bong de len khung PLAY -> thu + nang len tren dinh khung (V.BUB)
            var k = B.k, ay = B.at[1], tapX = B.tap[0];
            var pa = V.IMG.tf_lb_play, ba = V.IMG.tf_lb_bubble, dx = (this.L && this.L.dx) || 0;
            var playL = G.play[0] + dx - pa.w * PX / 2, playT = G.play[1] + pa.h * PX / 2;
            if (pa && ba && B.at[0] + ba.w * PX * B.k / 2 + B.gap > playL) {
                var floor = playT + B.gap, bh = ba.h * PX;
                k = Math.min(B.k, (H - B.topM - floor) / bh);
                ay = floor + bh * k / 2 - (B.img ? B.img[1] : 0) * k;
                // TAP TO CONTINUE duoi bong: dat ben TRAI khung PLAY (mep phai chu cach khung `gap`)
                tapX = Math.min(B.tap[0] * k, playL - B.gap - 66 - B.at[0]) / k;
            }
            var holder = new cc.Node();
            holder.setCascadeOpacityEnabled(true);
            holder.setPosition(B.at[0], ay);
            this.addChild(holder, 10);
            this._greet = holder;
            var bs = put(holder, 'tf_lb_bubble', (B.img ? B.img[0] : 0) * k, (B.img ? B.img[1] : 0) * k, 0);
            bs.setScale(bs.getScale() * k);
            var RED = cc.color(196, 3, 5), INK = cc.color(33, 32, 32);     // do mau mockup tgf_bubble (trung vi)
            var mk = function (s, c, size, xy) {
                var b = TgKit.typeBlock(null, [{ t: s.replace('{G}', game), c: c }], { size: size * k, maxW: 900, font: NUN });
                // cau dai nhat ("The fiesta is just getting started.") cham vanh phai bong bong -> thu nho DEU cho vua long
                if (B.maxW && b.blockW > B.maxW * k) b.setScale(B.maxW * k / b.blockW);
                b.setPosition(xy[0] * k, xy[1] * k);
                holder.addChild(b, 1);
                return b;
            };
            var b1 = mk(g[0], RED, B.s1, B.l1);
            var b2 = mk(g[1], INK, B.s2, B.l2);
            var b3 = mk(g[2], INK, B.s3, B.l3);
            var tap = txt(holder, 'TAP TO CONTINUE', B.tapSize, tapX * k, B.tap[1] * k,
                          { font: NUN, color: cc.color(255, 244, 222), shadowColor: cc.color(40, 20, 12),
                            outline: cc.color(40, 20, 12), outlineW: 1.6 }, 1);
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
                self._tfBarUp(false, t);
                dim.runAction(cc.sequence(cc.fadeTo(t, 0), cc.callFunc(function () {
                    self._greetDim = null;
                    if (self._npc && self._npc.getParent()) self.reorderChild(self._npc, 1);
                    self._tfBarZ();
                }), cc.removeSelf()));
            };
            // Cham dau cung = dong bong bong (nuot cham do: khong bam nham PLAY).
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                // v9: dang tat (`gone`) van NUOT cham - cham nhanh lan hai khong lot xuong o cham cua sanh
                onTouchBegan: function () { if (!gone) close(true); return true; }
            }), holder);

            holder.setScale(0.2);
            holder.runAction(cc.sequence(
                cc.scaleTo(0.22, 1.06).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
                cc.callFunc(function () {
                    b1.play(TgLobby.GREET_CPS * 1.4, function () {
                        b2.play(TgLobby.GREET_CPS, function () {
                            b3.play(TgLobby.GREET_CPS, function () {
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

        /**
         * v9: thanh nut day (`_tfFrom` 'b': khung tre z 2 + 6 cua z 3) luon nam TREN hostess (z 1, luc chao z 9) va bong
         * bong (z 10). Luc chao: nang thanh len z 11 / 12 (giu thu tu khung < cua) va nhuom mau = lop toi GREET_DIM
         * (255 - 110 = 145) de van toi nhu phan sanh con lai; het chao (`on` false) nhuom tra 255, roi `_tfBarZ` tra z goc
         * khi lop toi da mo xong (hostess ve z 1 cung luc). Action tao luc runAction.
         */
        _tfBarUp: function (on, t) {
            var ch = this.getChildren(), i, c = on ? Math.round(255 - V.GREET_DIM) : 255;
            for (i = 0; i < ch.length; i++) {
                var n = ch[i];
                if (n._tfFrom !== 'b') continue;
                if (on) {
                    if (n._tfBarZ0 === undefined) n._tfBarZ0 = n.getLocalZOrder();
                    this.reorderChild(n, V.BAR_UP + n._tfBarZ0);
                    cascadeColor(n);
                }
                n.stopActionByTag(V.BAR_TAG);
                var a = cc.tintTo(t || 0.01, c, c, c);
                a.setTag(V.BAR_TAG);
                n.runAction(a);
            }
        },
        _tfBarZ: function () {
            var ch = this.getChildren(), i;
            for (i = 0; i < ch.length; i++) {
                var n = ch[i];
                if (n._tfFrom !== 'b' || n._tfBarZ0 === undefined) continue;
                this.reorderChild(n, n._tfBarZ0);
                n._tfBarZ0 = undefined;
            }
        },

        /** Bang muc cuoc: khung tre + long kem + den capiz hai ben; hang 1 = muc dang chon (do), hang 2 = so nguoi - so van. */
        _buildSummary: function () {
            var L = this.L, dx = L.dx;
            this._sumRect = cc.rect(0, 0, 0, 0);
            L.sumW = L.colW;
            var card = put(this, 'tf_lb_panel', G.panel[0] + dx, G.panel[1], 2);
            card._tfFrom = 'r';
            var lab = txt(this, '', G.sumStake[2], G.sumStake[0] + dx, G.sumStake[1], { color: STK_RED, shadow: false }, 3);
            lab._tfFrom = 'r';
            this._stLab = lab;
            var ch = txt(this, '', G.sumChips[2], G.sumChips[0] + dx, G.sumChips[1], { color: STK_INK, shadow: false }, 3);
            ch._tfFrom = 'r';
            this._tfChips = ch;
            // ban gio bai (3 bo bai + bien FIGHT + hoa) duoi bang muc cuoc - di theo cot phai, nam DUOI thanh duoi
            var deco = put(this, 'tf_lb_deco', G.deco[0] + dx, G.deco[1], 1);
            deco._tfFrom = 'r';
            if (this.cfg.stake) this._buildStakeBar();
        },

        _buildStakeBar: function () {
            var self = this, L = this.L, dx = L.dx, st = this.cfg.stake, n = st.choices.length, k;
            // Moc CHIA DEU tren ranh, dau / cuoi = TAM HAI DAU TRON cua ranh (khong lay toa do cham mockup lui vao trong)
            // -> moc dau dong xu che kin dau ranh + ruot an, moc cuoi ruot do phu KIN ranh. Cham + so dat theo moc.
            var fx = G.track[0] + dx, cap = G.track[3] / 2, xs = [];
            for (k = 0; k < n; k++) xs.push(fx + cap + (G.track[2] - 2 * cap) * k / Math.max(1, n - 1));
            this._stBar = { xs: xs, n: n, y: G.track[1], fx: fx, cap: cap };
            var fa = V.IMG.tf_lb_fill;
            var fs = TonkUi.slice('tf_lb_fill', fa.w * PX, fa.h * PX, PX);
            fs.setAnchorPoint(0, 0.5);
            fs.setPosition(G.fillX + dx, G.track[1]);
            fs._tfFrom = 'r';
            this.addChild(fs, 3);
            this._stFill = fs;
            this._stDots = [];
            for (k = 0; k < n; k++) {
                var dt = put(this, 'tf_lb_dot', xs[k], G.track[1], 4);
                dt._tfFrom = 'r';
                this._stDots.push(dt);
            }
            var knob = put(this, 'tf_lb_knob', xs[0], G.track[1], 5);
            knob._tfFrom = 'r';
            this._stKnob = knob;
            var pill = put(this, 'tf_lb_tick', xs[0], G.tickPillY, 3);
            pill._tfFrom = 'r';
            this._stPill = pill;
            this._stTicks = [];
            for (k = 0; k < n; k++) {
                var t = txt(this, '' + st.choices[k], G.tickSize, xs[k], G.tickY, { color: TICK_INK, shadow: false }, 4);
                t._tfFrom = 'r';
                this._stTicks.push(t);
            }
            var pw = V.IMG.tf_lb_panel.w * PX;
            this._drags.push({
                rect: cc.rect(G.panel[0] + dx - pw / 2 + 24, G.tickY - 14, pw - 48, G.track[1] + 22 - (G.tickY - 14)),
                moved: function (p) { self._stakePick(p.x); }
            });
            this._syncStake();
        },

        /** Moc gan nhat theo TOA DO THAT cua cac moc. */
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
            var cx = b.xs[i], k;
            this._stKnob.setPosition(cx, b.y);
            // Ruot do chay tu dau ranh toi QUA tam dong xu mot nua be cao ranh (khuat sau dong xu; moc cuoi = kin
            // ranh); moc dau AN ruot (khong ep be rong toi thieu 9-slice lo manh do sau dong xu).
            var fa = V.IMG.tf_lb_fill, full = (b.fx + G.track[2]) - (G.fillX + this.L.dx) + 1.2;
            var w = Math.min(full, cx - (G.fillX + this.L.dx) + b.cap);
            this._stFill.setVisible(i > 0);
            if (i > 0) this._stFill.setContentSize(cc.size(Math.max(2 * fa.ins[0] * PX + 1, w) / PX, fa.h));
            for (k = 0; k < this._stDots.length; k++) this._stDots[k].setVisible(k !== i);
            if (this._stPill) this._stPill.setPositionX(cx);
            for (k = 0; this._stTicks && k < this._stTicks.length; k++) {
                this._stTicks[k].setColor(k === i ? WHITE : TICK_INK);
                this._stTicks[k].setLocalZOrder(4);
            }
            if (this._stLab) fitW(this._stLab, this._stakeText(i), G.sumStake[2], G.sumStake[3], 0.75);
        },

        _buildPlay: function () {
            var self = this, L = this.L, dx = L.dx;
            var x = G.play[0] + dx, y = G.play[1];
            var hold = new cc.Node();
            hold.setPosition(x, y);
            hold._tfFrom = 'r';
            this.addChild(hold, 3);
            put(hold, 'tf_lb_play', 0, 0, 0);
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
         * Thanh duoi: khung tre hai dau bo tron + may dan goc, long la lop do toi mo (thay vay hostess + khan ban qua) -
         * 6 cua tron: DAILY REWARDS / FREE COINS xN / MISSIONS / GAME RULES / PROFILES / SHOP. Mockup KHONG co cham do:
         * cua co viec (DAILY chua nhan, MISSIONS co nhiem vu nhan duoc) thi icon NHUN nhe; DAILY nhan roi thi dau tich.
         */
        _buildBottomBar: function () {
            var self = this, L = this.L, W = this.W, i;
            var rw = G.rail[2] + (this.W - W0);
            var rail = TonkUi.slice('tf_lb_rail', rw, V.IMG.tf_lb_rail.h * PX, PX);
            rail.setPosition(W / 2 + (G.rail[0] - W0 / 2), G.rail[1]);
            rail._tfFrom = 'b';
            this.addChild(rail, 2);
            var keys = ['daily', 'video', 'miss', 'rules', 'prof', 'shop'];
            var labs = ['DAILY REWARDS', 'FREE COINS', 'MISSIONS', 'GAME RULES', 'PROFILES', 'SHOP'];
            var cbs = [
                function () { self._tapDaily(); },
                function () { self._tapVideo(); },
                function () { self._openMissions(); },
                function () { self._openRules(); },
                function () { self._openStats(); },
                function () { self.openShop(); }
            ];
            // man rong: 6 cua gian deu theo thanh (cua dau giu cho, cua cuoi dich them dx)
            var x0 = G.doors[0][0], x5 = G.doors[5][0], kx = (x5 - x0 + L.dx - L.sx) / (x5 - x0), sx = L.sx;
            this._tfDoors = [];
            for (i = 0; i < 6; i++) {
                var x = x0 + sx + (G.doors[i][0] - x0) * kx, y = G.doors[i][1];
                var lx = x0 + sx + (G.labX[i] - x0) * kx;
                var hold = new cc.Node();
                hold.setPosition(x, y);
                hold._tfFrom = 'b';
                this.addChild(hold, 3);
                var ico = new cc.Node();
                hold.addChild(ico, 0);
                var ic = put(ico, 'tf_lb_d_' + keys[i], 0, 0, 0);
                var lb = txt(hold, labs[i], G.labSize, lx - x, G.labY - y, { color: WHITE, shadowColor: INK_SH }, 2);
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
                    self._hits.push({ rect: cc.rect(d.cx - 62, 4, 124, d.cy + 44 - 4), cb: function () { d.bump(); cb(); } });
                })(d, cbs[i]);
                this._tfDoors.push(d);
            }
            this._btDaily = this._tfDoors[0];
            this._btVideo = this._tfDoors[1];
            this._btMiss = this._tfDoors[2];
            // dau tich "da nhan hom nay" cua DAILY: dau tich xanh cua popup DAILY (tf_pop_dl_check, neu da cat)
            this._dailyTick = null;
            if (V.IMG.tf_pop_dl_check) {
                var tk = put(this._tfDoors[0].node, 'tf_pop_dl_check', 27, 22, 4);
                tk.setScale(PX * 0.55);
                this._dailyTick = tk;
            }
        },

        _sync: function () {
            this._super();
            if (this._tfChips && this.cfg.chips) fitW(this._tfChips, (this.cfg.chips() || []).join('  -  '), G.sumChips[2], G.sumChips[3], 0.75);
        },

        _syncDaily: function () {
            var D = this._tfDoors;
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
         * Hoat canh vao sanh (nhu TgLobby): moi node co `_tfFrom` (t / b / l / r) bay tu phia do vao.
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
                        // v9: cham BAT DAU luc sanh con khoa (dang bay vao) - nha tay sau khoa cung khong kich o
                        if (self._tfEntering || self._tfDownLocked) { self._tfDownLocked = false; return; }
                        if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                        return cb.apply(this, arguments);
                    };
                })(h, h.cb);
            }
            for (i = 0; i < kids.length; i++) {
                var c = kids[i], fr = c._tfFrom;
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
    for (var lk in LB) V.lobby[lk] = LB[lk];

    /* ======================================================================
     * POPUP SANH (mockup tgf_daily / tgf_missions / tgf_bankrupt / tgf_profiles_f / tgf_rules_f) - khung, bang ten, day
     * co, nut X, nut pill = BO KIT tf_ui_* (TongitsFiesta.popup ...); NOI DUNG = manh tach Codex (lob/cut_pop.py ->
     * res/TongitsFiesta/pop). Moi toa do = px mockup DAY DU 1536x1024 (y xuong, crop 0,80 -> khung 889x500) qua p.at().
     * Kich co khung / bang ten / X / day co cua tung popup do tren mockup (lob/kitfind.py + zoom): popup sanh ve TO hon
     * hop LEAVE GAME? cua kit (daily ~x1,2) -> khung kit 9-slice ve o co k (vien day hon), noi dung trong p.c (ti le 1).
     * ====================================================================== */
    V.add({
        tf_pop_dl_got: { f: 'pop/dl_got.webp', w: 155, h: 242 },
        tf_pop_dl_today: { f: 'pop/dl_today.webp', w: 181, h: 270 },
        tf_pop_dl_card: { f: 'pop/dl_card.webp', w: 152, h: 242 },
        tf_pop_dl_card7: { f: 'pop/dl_card7.webp', w: 249, h: 286 },
        tf_pop_dl_coin: { f: 'pop/dl_coin.webp', w: 86, h: 84 },
        tf_pop_dl_chest: { f: 'pop/dl_chest.webp', w: 240, h: 178 },
        tf_pop_dl_check: { f: 'pop/dl_check.webp', w: 41, h: 36 },
        tf_pop_dl_ribbon: { f: 'pop/dl_ribbon.webp', w: 162, h: 64 },
        tf_pop_ms_row: { f: 'pop/ms_row.webp', w: 995, h: 121 },
        tf_pop_ms_i_win: { f: 'pop/ms_i_win.webp', w: 115, h: 116 },
        tf_pop_ms_i_hand: { f: 'pop/ms_i_hand.webp', w: 115, h: 114 },
        tf_pop_ms_i_video: { f: 'pop/ms_i_video.webp', w: 115, h: 117 },
        tf_pop_ms_coin: { f: 'pop/ms_coin.webp', w: 55, h: 56 },
        tf_pop_ms_claim: { f: 'pop/ms_claim.webp', w: 184, h: 74 },
        tf_pop_ms_claim_off: { f: 'pop/ms_claim_off.webp', w: 185, h: 75 },
        tf_pop_ms_done: { f: 'pop/ms_done.webp', w: 86, h: 86 },
        tf_pop_ms_rim: { f: 'pop/ms_rim.webp', w: 387, h: 44 },
        tf_pop_ms_track: { f: 'pop/ms_track.webp', w: 387, h: 44 },
        tf_pop_ms_fill: { f: 'pop/ms_fill.webp', w: 387, h: 44 }
    });

    /** Co chu Poppins Bold (diem) tu chieu cao chu HOA do tren mockup (px). */
    function capSz(px) { return px / MKP / 0.7; }

    // f = hop ngoai khung [x0, y0, x1, y1]; k = co ca VIEN khung kit; plq = bang ten [tam x, tam y, rong px (ca 2 dau
    // cuon), co doc]; t = chu tieu de [tam x, tam y, cao chu HOA px]; bu = day co [x, y, co]; x = nut X [x, y, co].
    var PG = {
        daily: { f: [165, 240, 1357, 822], k: 1.0, plq: [767.5, 237.5, 715, 1.17], t: [769, 239.5, 47],
                 bu: [759.5, 324, 1.28], x: [1321.5, 254.5, 1.16] },
        miss: { f: [245, 262, 1290, 850], k: 1.0, plq: [772.5, 242.5, 685, 0.96], t: [772.5, 245.5, 41],
                bu: [763, 318, 1.0], x: [1227, 287, 1.02] },
        bk: { f: [395, 266, 1130, 818], k: 1.0, plq: [769, 263, 582, 0.87], t: [769, 267, 30],
              bu: [759, 331.5, 1.1], x: [1110.5, 282.5, 0.92] },
        prof: { f: [355, 207, 1147, 848], k: 1.0, plq: [780, 198, 560, 1.05], t: [769, 203, 42],
                bu: [760, 274, 1.08], x: [1128, 224, 1.1] },
        rules: { f: [137, 205, 1400, 885], k: 1.0, plq: [765, 198.5, 630, 1.05], t: [768.5, 198.5, 43],
                 bu: [767.5, 260, 0.83], x: [1294, 281, 1.1] }
    };
    var TTL = cc.color(253, 244, 222), SHP = cc.color(42, 8, 2);
    var CRM = cc.color(252, 246, 218), DIMT = cc.color(207, 192, 163), GREY = cc.color(160, 155, 152);
    var GOLDT = cc.color(255, 210, 92);

    /** Bang ten kit (tf_ui_plaque) RONG `w` du, co doc `ky`: hai dau cuon + giua giu nguyen, hai khuc gian (POP.plqCut). */
    function plaque(parent, cx, cy, w, ky, z) {
        var a = V.IMG.tf_ui_plaque, cut = V.POP.plqCut, node = new cc.Node(), i;
        node.setPosition(cx, cy);
        parent.addChild(node, z || 5);
        if (!a) return node;
        var tex = cc.textureCache.addImage((a.dir || V.DIR) + a.f);
        var s = PX * ky, ext = Math.max(0, w / s - a.w), x = -(a.w + ext) / 2;
        for (i = 0; i < cut.length; i++) {
            var c = cut[i], cw = c[1] - c[0], add = (i === 1 || i === 3) ? ext / 2 : 0;
            var sp = new cc.Sprite(tex, cc.rect(c[0], 0, cw, a.h));
            sp.setAnchorPoint(0, 0.5);
            sp.setScaleX(s * (cw + add + (add ? 1 : 0)) / cw);      // khuc gian chom 1 px: khong ho duong noi
            sp.setScaleY(s);
            sp.setPosition((x - (add ? 0.5 : 0)) * s, 0);
            node.addChild(sp, add ? 0 : 1);
            x += cw + add;
        }
        return node;
    }

    /**
     * Popup Fiesta sanh: TongitsFiesta.popup (man toi, khung kit 9-slice o co cfg.k, cham uu tien co dinh) + bang ten
     * rong theo mockup + chu tieu de Poppins + day co + nut X. Noi dung dat vao p.c (ti le 1, goc = tam khung) qua
     * p.at(x, y) (px mockup day du) / p.abs(x, y) (toa do man - xu bay). o: { title, onClose, onEnd(t0, t1) }.
     */
    function pop(layer, cfg, o) {
        o = o || {};
        var f = cfg.f, k = cfg.k || 1;
        var fcx = (f[0] + f[2]) / 2, fcy = (f[1] + f[3]) / 2, fw = (f[2] - f[0]) / MKP, fh = (f[3] - f[1]) / MKP;
        var p = V.popup(layer, fw / k, fh / k, { cy: my(fcy), dx: mx(fcx) - W0 / 2, k: k });
        var c = new cc.Node();
        c.setScale(1 / k);
        c.setCascadeOpacityEnabled(true);
        c._fixedLs = p.node._fixedLs;
        p.box.addChild(c, 3);
        p.c = c;
        var ox = (p.W - W0) / 2;
        p.at = function (x, y) { return cc.p(mx(x) - mx(fcx), my(y) - my(fcy)); };
        p.abs = function (x, y) { return cc.p(mx(x) + ox, my(y)); };
        p.put = function (key, x, y, z, s) {
            var q = p.at(x, y), sp = put(c, key, q.x, q.y, z || 2);
            if (s) sp.setScale(sp.getScale() * s);
            return sp;
        };
        /** Chu Poppins cao chu HOA `cap` px mockup, tam (x, y). */
        p.txt = function (s, cap, x, y, so, z) {
            var q = p.at(x, y);
            so = so || {};
            if (!so.shadowColor) so.shadowColor = SHP;
            return txt(c, s, capSz(cap), q.x, q.y, so, z || 4);
        };
        var q = cfg.plq, pq = p.at(q[0], q[1]);
        plaque(c, pq.x, pq.y, q[2] / MKP, q[3], 5);
        if (o.title) {
            var T = cfg.t;
            p.ttl = p.txt(o.title, T[2], T[0], T[1], { color: TTL, shDY: 2 }, 6);
            fitW(p.ttl, o.title, capSz(T[2]), (q[2] - 120 * q[3]) / MKP, 0.6);
        }
        if (V.IMG.tf_ui_bunting) p.put('tf_ui_bunting', cfg.bu[0], cfg.bu[1], 4, cfg.bu[2]);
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
        var a = V.IMG.tf_ui_close, xq = p.at(cfg.x[0], cfg.x[1]);
        if (a) {
            var xb = V.pill(c, 'tf_ui_close', '', a.w * PX * cfg.x[2], a.h * PX * cfg.x[2], close, { z: 7 });
            xb.setPosition(xq.x, xq.y);
            p.xb = xb;
        }
        if (o.onEnd) {
            var t0 = null;
            var sw = cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: false,
                onTouchBegan: function (t) {
                    if (TonkUi.gone(p.node)) { TongitsFiesta.unlisten(sw); return false; }
                    t0 = t.getLocation();
                    return true;
                },
                onTouchEnded: function (t) { if (t0) o.onEnd(t0, t.getLocation()); t0 = null; }
            });
            cc.eventManager.addListener(sw, -55);
            p.node._fixedLs.push(sw);
        }
        p.fx = mx(fcx) + ox;
        p.fy = my(fcy);
        p.fw = fw;
        p.fh = fh;
        if (TonkUi.popupsOnTop && typeof CardTable !== 'undefined') TonkUi.popupsOnTop(layer, CardTable.Z_POPUP);
        return p;
    }

    /**
     * Nut pill kit (V.button 'red' / 'purple' / 'wood' / 'char') tam (B[0], B[1]) px mockup, rong B[2] px, co B[3] (so
     * voi cao kit); chu Poppins (kit dung Montserrat - mockup do ra Poppins) tam (B[4], B[5]) cao chu HOA B[6] px.
     * o: { z, color, shadow, pad (le chu moi ben, du - mac dinh 20) }
     */
    function pbtn(p, kind, label, B, cb, o) {
        o = o || {};
        var k = B[3], b = V.button(p.c, kind, '', B[2] / MKP, cb, { h: V.POP.btnH[kind] * k, z: o.z || 5 });
        var q = p.at(B[0], B[1]);
        b.setPosition(q.x, q.y);
        if (b.lb) b.lb.setVisible(false);
        var tq = p.at(B[4], B[5]);
        var col = o.color || (kind === 'wood' ? cc.color(255, 236, 200) : WHITE);
        var t = txt(b.vis, label, capSz(B[6]) / k, (tq.x - q.x) / k, (tq.y - q.y) / k,
                    { color: col, shadowColor: o.shadow || SHP, shDY: 2 }, 3);
        // nut video: chu + huy hieu canh giua thanh mot cum (V.vidLay) - be ngang chu tru cho huy hieu
        var pad = (o.pad === undefined) ? 20 : o.pad;
        var mw = (B[2] / MKP - 2 * pad) / k - (b.tfVid ? V.IMG.tf_ui_vid.w * PX + V.POP.vidGap : 0);
        fitW(t, label, capSz(B[6]) / k, mw, 0.6);
        if (b.tfVid) V.vidLay(b, t);
        b.lb2 = t;
        b.setLabel = function (s) { fitW(t, s, capSz(B[6]) / k, mw, 0.6); if (b.tfVid) V.vidLay(b, t); };
        return b;
    }

    /** Lam xam ca nut pill (CLAIMED). */
    function greyOut(b, c) {
        if (!b || !b.vis) return;
        var kids = b.vis.getChildren();
        for (var i = 0; i < kids.length; i++) if (kids[i] !== b.lb && kids[i] !== b.lb2) kids[i].setColor(c || cc.color(120, 120, 120));
    }

    /** Gio con lai toi nua dem GIO MAY (CardProfile.today doi ngay luc do) - "05:12:33". */
    function untilMidnight() {
        var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
        var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
        var two = function (v) { return (v < 10 ? '0' : '') + v; };
        return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
    }

    /**
     * Chu `t` dem tu 0 len `to` (ease-out bac 3) sau `delay` giay, trong `dur` giay; fmt(n) -> chuoi. Lich tren chinh
     * node chu (dong popup = go node = het lich).
     */
    function countUp(t, to, fmt, delay, dur) {
        var e = 0, D = dur || 0.6, d0 = delay || 0, last = 0;
        t.setString(fmt(0));
        // 09/11 (rac moi khung): chi tao chuoi + setString khi SO doi (truoc: moi khung, ca luc cho `delay`)
        t.schedule(function (dt) {
            e += dt;
            var f = Math.max(0, Math.min(1, (e - d0) / D)), v = Math.round(to * (1 - Math.pow(1 - f, 3)));
            if (v !== last) { last = v; t.setString(fmt(v)); }
            if (f >= 1) t.unscheduleAllCallbacks();
        }, 0);
    }

    /** Bat ra (scale 0,2 -> 1,15 -> 1) sau `delay`: dau tich da nhan, so tien. */
    function popIn(n, delay) {
        var s0 = n.getScale();
        n.setScale(s0 * 0.2);
        n.setVisible(false);
        n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.show(),
                                cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, s0)));
    }

    /** Nhun len xuong nhe mai mai (xu thuong), lech pha `ph` giay. */
    function bob(n, amp, ph) {
        var x = n.getPositionX(), y = n.getPositionY();
        n.runAction(cc.sequence(cc.delayTime(ph || 0), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.8, x, y + amp).easing(cc.easeSineInOut()),
                                                     cc.moveTo(0.8, x, y).easing(cc.easeSineInOut()))));
        })));
    }

    /* ---- DAILY REWARDS (tgf_daily) --------------------------------------- */
    // o ngay 1..6: tam x (khop vien o tren mockup), tam y; ngay 7: the to. Chu: cao chu HOA px mockup.
    var DL = {
        x: [307.5, 450.5, 595.5, 741.5, 881.5, 1021.5], y: 489.5, today: [0.5, 0], card7: [1195.4, 485.4],
        coin: [1, -16], chest: [1199, 471.6], day: [-1, 403, 21], amt: [0, 531, 27], day7: [1196, 390.5, 24],
        amt7: [1197, 566.5, 35], check: [-55, 82.5], claimed: [14.5, 83, 15], ribbon: [0.5, 85.1], todayT: [1, 82.5, 18],
        line: [763, 646, 26], lineW: 900,
        claim: [562, 729.5, 368, 1.08, 563.5, 725.5, 35], vid: [957.5, 729.5, 367, 1.08, 1012, 724, 29]
    };
    var DAYC = cc.color(253, 249, 230), AMTC = cc.color(253, 248, 222), AMTD = cc.color(202, 188, 158);

    /** Dat anh tf_* vao node o `tn` (tam tq) theo px mockup. */
    function dlPut(p, tn, tq) {
        return function (key, x, y, z, s) {
            var q = p.at(x, y), sp = put(tn, key, q.x - tq.x, q.y - tq.y, z || 2);
            if (s) sp.setScale(sp.getScale() * s);
            return sp;
        };
    }
    /** Chu Poppins vao node o `tn` (tam tq) - cao chu HOA px mockup. */
    function dlTxt(p, tn, tq) {
        return function (s, cap, x, y, so, z) {
            var q = p.at(x, y);
            so = so || {};
            if (!so.shadowColor) so.shadowColor = SHP;
            return txt(tn, s, capSz(cap), q.x - tq.x, q.y - tq.y, so, z || 5);
        };
    }
    function dlAmt(n) { return '+' + n; }
    /** O HOM NAY (luat 19): tho sang (o nhip to nho) + vet sang quet ngang lap lai + sao lap lanh quanh xu. */
    /**
     * Node cat theo HINH mot anh da dat (`ref`, cung khoa `key`): stencil = chinh anh do (nguong alpha 0,5), cung vi tri / co.
     * Vet sang (fx.sweep) gan vao day thi khong loang ra ngoai mieng ghep. Khong co ClippingNode thi tra `parent`.
     */
    function clipTo(parent, ref, key, z) {
        if (typeof cc.ClippingNode !== 'function') return parent;
        var st = V.img(key);
        st.setPosition(ref.getPosition());
        st.setScale(ref.getScale());
        var cn = new cc.ClippingNode(st);
        cn.setAlphaThreshold(0.5);
        parent.addChild(cn, z);
        return cn;
    }

    function dlToday(tile, tn, FX, key) {
        var s1 = tile.getScale(), w = tile.getContentSize().width * s1, h = tile.getContentSize().height * s1;
        tile.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () {
            tile.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, s1 * 1.045).easing(cc.easeSineInOut()),
                                                        cc.scaleTo(0.7, s1).easing(cc.easeSineInOut()))));
        })));
        if (FX && FX.sweep) {
            // vet sang CAT theo hinh o - khong loang sang o ben canh (soat 03/11)
            var host = clipTo(tn, tile, key, 8);
            tn.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () {
                tn.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                    FX.sweep(host, tile.getPositionX(), tile.getPositionY(), w * 0.8, h * 0.62, 8, 0);
                }), cc.delayTime(2.2))));
            })));
        }
        if (FX && FX.twinkle) FX.twinkle(tn, 0, h * 0.06, w * 0.8, h * 0.55, 9, 0.32, 0, 0.55, 0.7);
    }

    /**
     * Xu bay "da" (luat 20): TongitsFiesta.flyCoins (xu Codex to, lat xoay, bung roi bay cong ve vi, tieng 'coin') -
     * mau GinVegasLobby._flyCoins. Core chua co ham thi ve kieu cu (CardLobby._flyCoins).
     */
    V.lobby._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        if (!V.flyCoins) return this._super(fromX, fromY, count, onLand);
        V.flyCoins(this, fromX, fromY, count, this._coinXY, onLand, function () {
            if (self._coinTag && self._coinTag.bump) self._coinTag.bump();
        });
    };

    /** Bam DAILY o sanh LUON mo popup (da nhan hom nay thi popup bao dem nguoc - nhu Gin / Pusoy / Tonk reskin). */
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

    V.lobby._dailyPopup = function () {
        var self = this, i;
        if (this._dailyPop) return;
        var p = pop(this, PG.daily, { title: 'DAILY REWARDS', onClose: function () { self._dailyPop = null; } });
        this._dailyPop = p;
        var d = CardProfile.checkinInfo(), can = CardProfile.canCheckin();
        // Chua nhan: o TODAY = chuoi + 1 (TgLobby). DA NHAN hom nay: o TODAY = o vua nhan.
        var streak = can ? ((d.day === CardProfile.today() - 1) ? d.streak + 1 : 1) : (d.streak || 1);
        if (streak > 7) streak = 1;
        var R = CardProfile.CHECKIN_REWARD;
        var cur = { x: DL.x[0], y: DL.y };
        var FX = V.fx;
        for (i = 1; i <= 7; i++) {
            var got = can ? (i < streak) : (i <= streak), today = (i === streak);
            // moi o = mot node (tam o) -> o hien LAN LUOT (bung + mo dan), cac manh dat tuong doi tam o
            var tx = (i === 7) ? DL.card7[0] : DL.x[i - 1], ty = (i === 7) ? DL.card7[1] : DL.y;
            var tq = p.at(tx, ty), tn = new cc.Node();
            tn.setPosition(tq.x, tq.y);
            tn.setCascadeOpacityEnabled(true);
            p.c.addChild(tn, today ? 3 : 2);
            var tput = dlPut(p, tn, tq), ttxt = dlTxt(p, tn, tq);
            var tile, art, amt, d0 = 0.16 + 0.07 * (i - 1);
            if (i === 7) {
                tile = tput('tf_pop_dl_card7', DL.card7[0], DL.card7[1], 2);
                art = tput('tf_pop_dl_chest', DL.chest[0], DL.chest[1], 3);
                if (got) art.setColor(cc.color(170, 160, 140));
                ttxt('DAY 7', DL.day7[2], DL.day7[0], DL.day7[1], { color: got ? DIMT : DAYC });
                amt = ttxt('', DL.amt7[2], DL.amt7[0], DL.amt7[1], { color: got ? AMTD : AMTC });
                if (got) popIn(tput('tf_pop_dl_check', DL.card7[0], DL.card7[1] + 20, 6, 1.6), d0 + 0.3);
                if (today) cur = { x: DL.chest[0], y: DL.chest[1] };
            } else {
                var x = DL.x[i - 1];
                if (today && can) tile = tput('tf_pop_dl_today', x + DL.today[0], DL.y + DL.today[1], 3);
                else tile = tput(got ? 'tf_pop_dl_got' : 'tf_pop_dl_card', x, DL.y, 2);
                art = tput('tf_pop_dl_coin', x + DL.coin[0], DL.y + DL.coin[1], 4);
                if (got) art.setColor(cc.color(200, 190, 170));
                ttxt('DAY ' + i, DL.day[2], x + DL.day[0], DL.day[1], { color: got ? DIMT : DAYC });
                amt = ttxt('', DL.amt[2], x + DL.amt[0], DL.amt[1] - ((got || (today && can)) ? 2 : 0),
                           { color: got ? AMTD : AMTC });
                if (got) {
                    popIn(tput('tf_pop_dl_check', x + DL.check[0], DL.y + DL.check[1], 6), d0 + 0.3);
                    ttxt('CLAIMED', DL.claimed[2], x + DL.claimed[0], DL.y + DL.claimed[1], { color: GREY });
                } else if (today && can) {
                    tput('tf_pop_dl_ribbon', x + DL.ribbon[0], DL.y + DL.ribbon[1], 6);
                    ttxt('TODAY', DL.todayT[2], x + DL.todayT[0], DL.y + DL.todayT[1],
                         { color: WHITE, shadowColor: cc.color(105, 3, 4) }, 7);
                }
                if (today) cur = { x: x, y: DL.y };
            }
            // so thuong dem len khi o hien
            countUp(amt, R[i - 1], dlAmt, d0 + 0.1, 0.45);
            tn.setScale(0.55);
            tn.setOpacity(0);
            tn.runAction(cc.sequence(cc.delayTime(d0), cc.spawn(cc.fadeIn(0.18), cc.scaleTo(0.3, 1).easing(cc.easeBackOut()))));
            // xu / ruong chua nhan: nhun nhe lech pha
            if (!got) bob(art, 2.2, 0.6 + 0.13 * i);
            if (today && can) dlToday(tile, tn, FX, i === 7 ? 'tf_pop_dl_card7' : 'tf_pop_dl_today');
        }
        var line = p.txt('', DL.line[2], DL.line[0], DL.line[1], { color: CRM });
        var setLine = function (s) { fitW(line, s, capSz(DL.line[2]), DL.lineW / MKP, 0.6); };
        if (!can) {
            // DA NHAN: dem nguoc toi ngay sau + nut CLAIMED xam (bam = dong). Qua nua dem: mo lai popup.
            var nx = streak >= 7 ? 1 : streak + 1;
            var tick = function () {
                if (p.isClosed()) return;
                var u = untilMidnight();
                setLine('CLAIMED TODAY - DAY ' + nx + ' (+' + R[nx - 1] + ') IN ' + u.txt);
                if (u.s <= 0 || CardProfile.canCheckin()) {
                    p.close2();
                    if (self._syncDaily) self._syncDaily();
                    self._dailyPopup();
                }
            };
            tick();
            line.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
            var cb = DL.claim;
            var b = pbtn(p, 'red', 'CLAIMED', [DL.line[0], cb[1], cb[2] + 40, cb[3], DL.line[0], cb[5], cb[6]],
                         function () { p.close2(); });
            greyOut(b);
            return;
        }
        setLine('COME BACK EVERY DAY - DAY ' + streak + ' GIVES +' + R[streak - 1]);
        var at = p.abs(cur.x, cur.y);
        var done = function (mul) {
            if (!CardProfile.canCheckin()) return;
            var r = CardProfile.checkin();
            if (mul > 1) CardProfile.addCoins(r.reward * (mul - 1));
            CardProfile.flush();
            self.toast('DAY ' + r.streak + '  +' + (r.reward * mul));
            self._flyCoins(at.x, at.y, Math.min(10, 4 + Math.round(r.reward * mul / 40)), function () { self._sync(); });
        };
        pbtn(p, 'red', 'CLAIM', DL.claim, function () { p.close2(); done(1); });
        pbtn(p, 'purple', 'x2 VIDEO', DL.vid, function () {
            p.close2();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        });
    };

    /* ---- DAILY MISSIONS (tgf_missions) ------------------------------------ */
    // hang: tam y 3 hang (px mockup day du); cac muc con lai: do lech so voi tam hang.
    var MS = {
        rows: [456, 577, 697], rowX: 768.5, icon: [365, 0.5], name: [434, -25.5, 21], nameW: 360,
        bar: [615.5, 17], barT: [617, 16.5, 17],
        fillT: 0.75, fillD: 0.22, fillStep: 0.14,       // mo popup: thanh chay 0 -> tien do
        coin: [855.5, 0], amt: [889, -2.5, 21], amtW: 140,
        btn: [1140.5, 1.5], claim: [1143, -2, 22], done: [1139.6, 1.6],
        sub: [767.5, 362, 24], close: [767, 800, 280, 0.84, 768, 799, 30]
    };
    var MS_DONE = cc.color(226, 216, 200);      // hang da nhan: chu dim nhe (mockup hang WATCH 2 VIDEOS)
    var MS_ICON = { win: 'tf_pop_ms_i_win', hand: 'tf_pop_ms_i_hand', games: 'tf_pop_ms_i_hand', video: 'tf_pop_ms_i_video' };

    /** Thanh tien do CHUAN 3 lop Codex cung tam: ranh toi < ruot do (ProgressTimer kieu THANH) < vien vang rong ruot. */
    function msBar(parent, x, y) {
        put(parent, 'tf_pop_ms_track', x, y, 0);
        put(parent, 'tf_pop_ms_rim', x, y, 2);
        var pt = new cc.ProgressTimer(TonkUi.sprite('tf_pop_ms_fill'));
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
        var p = pop(this, PG.miss, { title: 'DAILY MISSIONS', onClose: function () { self._missPop = null; self._sync(); } });
        this._missPop = p;
        p.txt('NEW MISSIONS EVERY DAY', MS.sub[2], MS.sub[0], MS.sub[1], { color: CRM });
        var list = CardProfile.missions();
        for (i = 0; i < list.length && i < MS.rows.length; i++) {
            (function (q, idx) {
                var ry = MS.rows[idx];
                var rowS = p.put('tf_pop_ms_row', MS.rowX, ry, 1);
                var ic = p.put(MS_ICON[q.kind] || 'tf_pop_ms_i_hand', MS.icon[0], ry + MS.icon[1], 3);
                var s = TgLobby.missionText(q);
                var nm = p.txt(s, MS.name[2], MS.name[0], ry + MS.name[1], { color: q.claimed ? MS_DONE : WHITE, ax: 0 });
                fitW(nm, s, capSz(MS.name[2]), MS.nameW / MKP, 0.7);
                var row = new cc.Node();
                row._fixedLs = p.c._fixedLs;
                p.c.addChild(row, 3);
                // vao: hang truot tu phai + mo dan, hang sau tre hon
                nm.setCascadeOpacityEnabled(true);
                row.setCascadeOpacityEnabled(true);
                var ents = [rowS, ic, nm, row];
                for (var e = 0; e < ents.length; e++) {
                    var nd = ents[e], x0 = nd.getPositionX();
                    nd.setPositionX(x0 + 40);
                    nd.setOpacity(0);
                    nd.runAction(cc.sequence(cc.delayTime(0.08 + idx * 0.09),
                                             cc.spawn(cc.moveTo(0.26, x0, nd.getPositionY()).easing(cc.easeSineOut()), cc.fadeIn(0.22))));
                }
                // anim = lan MO popup: thanh chay 0 -> tien do, hang sau tre hon; so "x / y" dem theo thanh.
                var build = function (anim) {
                    row.removeAllChildren(true);
                    var need = Math.max(1, q.need), got = Math.min(q.got, need), pct = got / need * 100;
                    var bq = p.at(MS.bar[0], ry + MS.bar[1]);
                    var pt = msBar(row, bq.x, bq.y);
                    var lq = p.at(MS.barT[0], ry + MS.barT[1]);
                    var lb = txt(row, '', capSz(MS.barT[2]), lq.x, lq.y, { color: WHITE, shadowColor: SHP }, 3);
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
                        // lich dat tren chinh ProgressTimer -> CLAIM giua chung (removeAllChildren) huy luon
                        pt.schedule(tick, 0);
                        pt.runAction(cc.sequence(cc.delayTime(MS.fillD + idx * MS.fillStep),
                                                 cc.progressFromTo(MS.fillT, 0, pct).easing(cc.easeSineOut())));
                    }
                    var cq = p.at(MS.coin[0], ry + MS.coin[1]);
                    var cn = put(row, 'tf_pop_ms_coin', cq.x, cq.y, 2);
                    var aq = p.at(MS.amt[0], ry + MS.amt[1]);
                    var as = '+' + q.reward + ' COINS';
                    var am = txt(row, '', capSz(MS.amt[2]), aq.x, aq.y, { color: CRM, ax: 0, shadowColor: SHP }, 3);
                    fitW(am, as, capSz(MS.amt[2]), MS.amtW / MKP, 0.7);
                    if (q.claimed) {
                        am.setColor(MS_DONE);
                        var dq = p.at(MS.done[0], ry + MS.done[1]);
                        var tk = put(row, 'tf_pop_ms_done', dq.x, dq.y, 3);
                        var s0 = tk.getScale();
                        tk.setScale(s0 * 0.2);
                        tk.runAction(cc.sequence(cc.delayTime(anim ? 0.3 + idx * 0.09 : 0),
                                                 cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, s0)));
                    }
                };
                build(true);
                if (q.claimed) return;
                var on = q.got >= q.need, key = on ? 'tf_pop_ms_claim' : 'tf_pop_ms_claim_off', a = V.IMG[key];
                var claim = function () {
                    if (q.claimed) return;
                    var gotC = CardProfile.missionClaim(idx);
                    if (!gotC) { self.toast('NOT DONE YET'); return; }
                    self.toast('+' + gotC + ' COINS');
                    b.setVisible(false);
                    nm.setColor(MS_DONE);
                    build();
                    var ab = p.abs(MS.btn[0], ry);
                    self._flyCoins(ab.x, ab.y, Math.min(10, 4 + Math.round(gotC / 40)), function () { self._sync(); });
                };
                var b = V.pill(row, key, '', a.w * PX, a.h * PX, claim, { z: 4 });
                var bq2 = p.at(MS.btn[0], ry + MS.btn[1]);
                b.setPosition(bq2.x, bq2.y);
                var tq = p.at(MS.claim[0], ry + MS.claim[1]);
                txt(b.vis, 'CLAIM', capSz(MS.claim[2]), tq.x - bq2.x, tq.y - bq2.y,
                    { color: on ? WHITE : cc.color(196, 196, 196), shadowColor: on ? cc.color(90, 6, 10) : cc.color(30, 30, 30), shDY: 1.5 }, 3);
                b._tfClaim = claim;
                if (on && V.fx && V.fx.twinkle) {
                    // luat 19: nut nhan duoc co sao lap lanh quanh (dung node hang -> CLAIM xong la tat theo)
                    V.fx.twinkle(row, bq2.x, bq2.y, a.w * PX * 0.9, a.h * PX * 0.8, 5, 0.4, 0, 0.5, 0.6 + idx * 0.1);
                }
                if (on) {
                    // nut nhan duoc: nhip sang nhe goi bam
                    b.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.1 + idx * 0.2),
                        cc.scaleTo(0.16, 1.06).easing(cc.easeSineOut()), cc.scaleTo(0.2, 1).easing(cc.easeSineIn()))));
                }
            })(list[i], i);
        }
        pbtn(p, 'wood', 'CLOSE', MS.close, function () { p.close2(); });
    };

    /* ---- BANKRUPT SUPPORT (tgf_bankrupt) ---------------------------------- */
    V.add({
        tf_pop_bk_plq: { f: 'pop/bk_plq.webp', w: 605, h: 126 },
        tf_pop_bk_case: { f: 'pop/bk_case.webp', w: 626, h: 231 },
        tf_pop_pf_ring: { f: 'pop/pf_ring.webp', w: 186, h: 183 },
        tf_pop_pf_card: { f: 'pop/pf_card.webp', w: 680, h: 279 },
        tf_pop_pf_pill: { f: 'pop/pf_pill.webp', w: 315, h: 83 },
        tf_pop_ru_wing_l: { f: 'pop/ru_wing_l.webp', w: 113, h: 18 },
        tf_pop_ru_wing_r: { f: 'pop/ru_wing_r.webp', w: 113, h: 18 },
        tf_pop_ru_head: { f: 'pop/ru_head.webp', w: 406, h: 66, ins: [34, 0, 34, 0] },
        tf_pop_ru_lab: { f: 'pop/ru_lab.webp', w: 222, h: 65, ins: [34, 0, 34, 0] },
        tf_pop_ru_bar: { f: 'pop/ru_bar.webp', w: 16, h: 54 },
        tf_pop_ru_prev: { f: 'pop/ru_prev.webp', w: 83, h: 83 },
        tf_pop_ru_next: { f: 'pop/ru_next.webp', w: 83, h: 83 }
    });
    var BK = {
        plq: [756.5, 394.5], head: [768.5, 387, 32], case_: [758.5, 536], amt: [760, 601.5, 66], line: [762.5, 664, 22],
        claim: [609, 732, 280, 0.94, 611.5, 728.5, 33], vid: [925, 732, 310, 0.94, 984, 729, 24]
    };

    V.lobby._supportPopup = function () {
        var self = this;
        if (this._supportPop) return;
        var p = pop(this, PG.bk, { title: 'BANKRUPT SUPPORT', onClose: function () { self._supportPop = null; } });
        this._supportPop = p;
        var plq = p.put('tf_pop_bk_plq', BK.plq[0], BK.plq[1], 2);
        p.txt('OUT OF COINS?', BK.head[2], BK.head[0], BK.head[1], { color: cc.color(252, 246, 232) }, 4);
        p.put('tf_pop_bk_case', BK.case_[0], BK.case_[1], 2);
        var amt = p.txt('+' + TgKit.SUPPORT_COINS, BK.amt[2], BK.amt[0], BK.amt[1],
                        { color: cc.color(255, 236, 104), shadowColor: cc.color(60, 14, 0), outline: cc.color(110, 40, 0), outlineW: 2.5, shDY: 3 }, 5);
        // vao: so tien phong ra (ruong + bang OUT OF COINS? la hai manh lien mep quang - dung yen cho khong ho mep)
        amt.setCascadeOpacityEnabled(true);
        amt.setScale(0.4);
        amt.setOpacity(0);
        amt.runAction(cc.sequence(cc.delayTime(0.22), cc.spawn(cc.scaleTo(0.24, 1).easing(cc.easeBackOut()), cc.fadeIn(0.18))));
        countUp(amt, TgKit.SUPPORT_COINS, function (n) { return '+' + n; }, 0.3, 0.6);
        // luat 19: sao lap lanh tren dong xu + vet sang quet ngang bang OUT OF COINS? lap lai
        if (V.fx) {
            var cq = p.at(BK.case_[0], BK.case_[1] - 10), hq = p.at(768.5, BK.head[1]);
            if (V.fx.twinkle) V.fx.twinkle(p.c, cq.x, cq.y, 300, 90, 6, 0.22, 0, 0.8, 0.5);
            if (V.fx.sweep) {
                // cat theo hinh bang (khong loang ra go) va nam DUOI chu OUT OF COINS? (z 3 < chu 4)
                var plqClip = clipTo(p.c, plq, 'tf_pop_bk_plq', 3);
                plq.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
                    plq.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                        V.fx.sweep(plqClip, hq.x, hq.y, 230, 26, 5, 0);
                    }), cc.delayTime(2.6))));
                })));
            }
        }
        p.txt('ONCE A DAY - GET BACK IN THE GAME', BK.line[2], BK.line[0], BK.line[1], { color: CRM });
        var at = p.abs(BK.case_[0], BK.case_[1]);
        var done = function (mul) {
            if (CardProfile.supportClaimed()) return;
            CardProfile.noteSupport();
            CardProfile.addCoins(TgKit.SUPPORT_COINS * mul);
            CardProfile.flush();
            self.toast('+' + (TgKit.SUPPORT_COINS * mul) + ' COINS');
            self._flyCoins(at.x, at.y, Math.min(10, 6 + 2 * mul), function () { self._sync(); });
        };
        pbtn(p, 'red', 'CLAIM', BK.claim, function () { p.close2(); done(1); });
        // nut video: huy hieu + chu x2 VIDEO canh giua lam mot cum (anh 04/11 v4, V.vidLay)
        pbtn(p, 'purple', 'x2 VIDEO', BK.vid, function () {
            p.close2();
            CardAds.reward('card_support_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        });
    };

    /* ---- NOT ENOUGH COINS (10/11) ----------------------------------------- */
    /*
     * Anh chon phuong an 1 ("ko du tien an PLAY chi bao ko du hoac tu hien popup daily"): PLAY thieu xu -> TgLobby._notEnough
     * -> TgKit.noCoin(o) -> popup nay. Khung = BANKRUPT SUPPORT (PG.bk), ruong go RONG (tf_ui_case - nhu OUT OF COINS trong
     * ban) ben trai co quang vang am mem sau, hai dong TABLE NEEDS / YOU HAVE: nhan kem | vien coin go
     * (tf_pop_pf_pill - vien so xu cua PROFILES: dong xu + so tren go toi, so DO doc ro; tren nen damask do so do khong
     * doc duoc), so dem len; dong goi y (con thieu bao nhieu | het duong: dem nguoc toi qua moi) + 1-2 nut o.acts (choi
     * ban re hon / daily / ho tro / video / CLOSE). Bam nut: dong popup TRUOC roi act.run(x, y) - video thi xu bay tu
     * nut. Daily / ho tro chi mo qua nut, khong tu bat nua. Toa do = px mockup trong khung PG.bk (395..1130 x 266..818).
     */
    /*
     * 10/11 (anh: "ghep popup phai that khop voi demo, text va icon trong button can chinh giua"): so do tren demo Codex
     * gen/ne_demo/demo_tongits.png (khop mau tung manh + chong 50 %). Demo: quang vang am MEM sau ruong (khong chum tia,
     * khong sao), hang so / vien coin go cao hon 1-2 px, so lui phai 3 px, chu kem sang hon; nut tim cao bang nut do (mat
     * 80 px: co 0,94 -> 1,065, huy hieu to theo), nut do thap hon chut (co 0,912). Chu / huy hieu nam DUNG tam mat nut.
     */
    var NE = {
        // quang: tam lech tam ruong (du), rong x cao orb (du) - demo: anh sang GON boc len tu mieng ruong (elip det dat o mep nap,
        // nap che nua duoi -> vom hep dan len tren)
        art: [578, 512], artK: 1.04, glow: [2, 46], glowW: [135, 79], rays: 220,     // rays = duong kinh chum tia mo (du)
        // hang: nhan canh phai tai labX (cao chu HOA px); vien coin go tam pill[0] (co pill[1] so voi anh, dong xu ve san o
        // dau trai vien toi ~x 82 / 315 px anh); so canh trai tai valX (sau dong xu), rong toi da valW px
        r1: 469, r2: 554.5, labX: 870, labCap: 19, labW: 165, pill: [986, 0.70], valX: 947.5, valCap: 26, valW: 130,
        line: [765, 642, 21.4], lineW: 600,
        // nut [tam x, rong px]; theo loai: tam y px, co (so voi cao kit), cao chu HOA px, le chu moi ben (du), ty = tam chu
        // lech tam nut (px, + = xuong; do btn_center.py: chu nam dung tam doc MAT nut); nut video: icDY = huy hieu lech them
        // so voi chu (du, + = len), gx = ca cum [huy hieu + chu] dich ngang (du) - muc ve lech tam hop chu / anh huy hieu
        one: [762.5, 400], two: [[601, 300], [923.25, 305]],
        by: { red: 733.25, wood: 733.25, purple: 731.25 }, bk: { red: 0.912, wood: 0.912, purple: 1.065 },
        cap: { red: 27, wood: 27, purple: 25 }, pad: { red: 20, wood: 20, purple: 17 },
        ty: { red: 1, wood: 0, purple: -1.64 }, icDY: 0.3, gx: -0.7
    };
    var NE_RED = cc.color(255, 84, 72), NE_INK = cc.color(254, 252, 234), NE_GLOW = cc.color(170, 255, 30);

    /** Nut chinh tho nhe (sau khi bat ra xong): scale goc `s0` (lay TRUOC popIn). RepeatForever ngoai cung, tao luc chay. */
    function neBreathe(n, s0, delay) {
        n.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, s0 * 1.04).easing(cc.easeSineInOut()),
                                                     cc.scaleTo(0.55, s0).easing(cc.easeSineInOut()), cc.delayTime(0.45))));
        })));
    }

    V.lobby._noCoinPopup = function (o) {
        var self = this, k;
        if (this._nePop) return;
        var p = pop(this, PG.bk, { title: 'NOT ENOUGH COINS', onClose: function () { self._nePop = null; } });
        this._nePop = p;
        // ruong go rong bat vao; sau ruong quang vang am MEM (orb cong sang, sang len roi tho nhe) + chum tia vang MO xoay cham
        // (demo: tia sang loe len tu mieng ruong - nua duoi bi ruong che)
        if (V.IMG.tf_ui_case) {
            var cq = p.at(NE.art[0], NE.art[1]);
            if (V.fx && V.IMG.tf_fx_orb) {
                var gl = V.fx.additive(V.img('tf_fx_orb'));
                gl.setColor(NE_GLOW);
                gl.setPosition(cq.x + NE.glow[0], cq.y + NE.glow[1]);
                var gs = gl.getScale() / (V.IMG.tf_fx_orb.w * PX);
                gl.setScaleX(gs * NE.glowW[0]);
                gl.setScaleY(gs * NE.glowW[1]);
                gl.setOpacity(0);
                p.c.addChild(gl, 1);
                if (V.IMG.tf_fx_burst) {
                    var ry = V.fx.additive(V.img('tf_fx_burst')), rs = ry.getScale() * NE.rays / (V.IMG.tf_fx_burst.w * (V.IMG.tf_fx_burst.s || 1) * PX);
                    ry.setColor(NE_GLOW);
                    ry.setPosition(cq.x + NE.glow[0], cq.y + NE.glow[1]);
                    ry.setScale(rs * 0.6);
                    ry.setOpacity(0);
                    p.c.addChild(ry, 0);
                    ry.runAction(cc.sequence(cc.delayTime(0.15), cc.spawn(cc.fadeTo(0.45, 60), cc.scaleTo(0.45, rs).easing(cc.easeSineOut()))));
                    ry.runAction(cc.repeatForever(cc.rotateBy(30, 360)));
                }
                gl.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeTo(0.4, 200), cc.callFunc(function () {
                    gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 150).easing(cc.easeSineInOut()),
                                                              cc.fadeTo(0.9, 200).easing(cc.easeSineInOut()))));
                })));
            }
            var art = p.put('tf_ui_case', NE.art[0], NE.art[1], 2, NE.artK);
            popIn(art, 0.12);
        }
        // hai dong: nhan (canh phai) | vien coin go (dong xu + so canh trai) - so dem len, YOU HAVE do
        var rows = [['TABLE NEEDS', o.need, WHITE], ['YOU HAVE', o.have, NE_RED]];
        for (k = 0; k < rows.length; k++) {
            var ry = k ? NE.r2 : NE.r1, gq = p.at(NE.labX, ry), gr = new cc.Node();
            gr.setPosition(gq.x, gq.y);
            gr.setCascadeOpacityEnabled(true);
            p.c.addChild(gr, 4);
            var lb = txt(gr, '', capSz(NE.labCap), 0, 0, { color: NE_INK, shadowColor: SHP, shDY: 2, ax: 1 }, 2);
            fitW(lb, rows[k][0], capSz(NE.labCap), NE.labW / MKP, 0.7);
            if (V.IMG.tf_pop_pf_pill) {
                var pl = put(gr, 'tf_pop_pf_pill', (NE.pill[0] - NE.labX) / MKP, 0, 1);
                pl.setScale(pl.getScale() * NE.pill[1]);
            }
            var vl = txt(gr, '', capSz(NE.valCap), (NE.valX - NE.labX) / MKP, 0, { color: rows[k][2], shadowColor: SHP, shDY: 2, ax: 0 }, 2);
            fitW(vl, commas(rows[k][1]), capSz(NE.valCap), NE.valW / MKP, 0.6);
            popIn(gr, 0.22 + 0.12 * k);
            countUp(vl, rows[k][1], commas, 0.4 + 0.12 * k, 0.5);
        }
        // dong goi y: con thieu bao nhieu; het moi duong lay xu -> dem nguoc toi qua moi (nua dem)
        var ln = p.txt('', NE.line[2], NE.line[0], NE.line[1], { color: NE_INK, shDY: 2 }, 4);
        if (o.line) {
            fitW(ln, o.line, capSz(NE.line[2]), NE.lineW / MKP, 0.7);
        } else {
            var tick = function () {
                if (p.isClosed()) return;
                fitW(ln, o.waitLine(), capSz(NE.line[2]), NE.lineW / MKP, 0.7);
            };
            tick();
            ln.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(tick))));
        }
        popIn(ln, 0.5);
        // nut: nut dau (khong phai video) = do tho; nut thu hai / CLOSE = go; video = tim (huy hieu + chu mot cum)
        var acts = o.acts.slice(0, 2), big = false;
        for (k = 0; k < acts.length; k++) {
            (function (a, X, d) {
                var kind = a.ad ? 'purple' : (a.id === 'wait' || big) ? 'wood' : 'red';
                if (kind === 'red') big = true;
                var y = NE.by[kind], B = [X[0], y, X[1], NE.bk[kind], X[0], y + NE.ty[kind], NE.cap[kind]];
                var at = p.abs(B[0], B[1]);
                var cb = function () { p.close2(); a.run(at.x, at.y); };
                var bt = pbtn(p, kind, a.label, B, cb, { pad: NE.pad[kind] });
                if (bt.tfVid) {
                    var bk = bt.getScale();
                    bt.tfVid.setPosition(bt.tfVid.getPositionX() + NE.gx / bk, bt.tfVid.getPositionY() + NE.icDY / bk);
                    bt.lb2.setPositionX(bt.lb2.getPositionX() + NE.gx / bk);
                }
                bt._neAct = a.id;     // harness (shots_ne1011.js) bam nut theo id
                bt._neTap = cb;
                var s0 = bt.getScale();
                popIn(bt, d);
                if (kind === 'red') neBreathe(bt, s0, d + 0.32);
            })(acts[k], acts.length === 1 ? NE.one : NE.two[k], 0.6 + 0.08 * k);
        }
    };

    /* ---- PROFILES (tgf_profiles_f) ---------------------------------------- */
    var PF = {
        ring: [591.5, 366.0], av: 86, you: [709, 331, 36], pill: [849, 401.9], num: [873, 399, 30], numW: 140,
        card: [751.5, 588.0], labX: 569, valX: 1008, rows: [493.5, 555.5, 616.5, 676.5], labCap: 23, valCap: 30,
        labW: 290, valW: 150, close: [752, 768, 320, 0.96, 758, 768, 32]
    };

    V.lobby._openStats = function () {
        var self = this, i;
        if (this._sheet) return;
        // so lieu THAT: TongitsLobby cfg.rows() (Played / Won / Win rate / Most coins - CardProfile.stats('tongits'))
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var p = pop(this, PG.prof, { title: 'PROFILES', onClose: function () { self._sheet = null; } });
        // `_sheet` = co "bang dang mo" cua CardLobby (phim back dong no truoc)
        this._sheet = { alive: function () { return !p.isClosed(); }, close: function () { p.close2(); } };
        var q = p.at(PF.ring[0], PF.ring[1]);
        var av = V.img(V.AV_ME || 'tf_av_me');
        av.setScale(PF.av / (V.IMG[V.AV_ME || 'tf_av_me'].w));
        av.setPosition(q.x, q.y);
        p.c.addChild(av, 2);
        p.put('tf_pop_pf_ring', PF.ring[0], PF.ring[1], 3);
        // luat 19: vong avatar SANG (qua cau vang cong sang sau vong, tho nhip) + sao lap lanh quanh vong
        if (V.fx && V.IMG.tf_fx_orb) {
            var orb = V.fx.additive(V.img('tf_fx_orb'));
            var os = (PF.av * 1.75) / (V.IMG.tf_fx_orb.w * PX) * orb.getScale();
            orb.setScale(os);
            orb.setPosition(q.x, q.y);
            orb.setOpacity(0);
            p.c.addChild(orb, 1);
            orb.runAction(cc.sequence(cc.delayTime(0.25), cc.fadeTo(0.3, 200), cc.callFunc(function () {
                orb.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 110).easing(cc.easeSineInOut()),
                                                           cc.fadeTo(0.9, 210).easing(cc.easeSineInOut()))));
            })));
            if (V.fx.twinkle) V.fx.twinkle(p.c, q.x, q.y, PF.av * 1.25, PF.av * 1.25, 4, 0.45, 0, 0.55, 0.5);
        }
        p.txt('YOU', PF.you[2], PF.you[0], PF.you[1], { color: cc.color(252, 248, 236), ax: 0 });
        p.put('tf_pop_pf_pill', PF.pill[0], PF.pill[1], 2);
        var num = p.txt('', PF.num[2], PF.num[0], PF.num[1], { color: cc.color(251, 246, 232) });
        fitW(num, commas(CardProfile.coins()), capSz(PF.num[2]), PF.numW / MKP, 0.6);
        countUp(num, CardProfile.coins(), commas, 0.15, 0.7);
        p.put('tf_pop_pf_card', PF.card[0], PF.card[1], 1);
        for (i = 0; i < rows.length && i < PF.rows.length; i++) {
            var ls = ('' + rows[i][0]).toUpperCase(), vs = (typeof rows[i][1] === 'number') ? commas(rows[i][1]) : '' + rows[i][1];
            var lb = p.txt('', PF.labCap, PF.labX, PF.rows[i], { color: cc.color(251, 248, 232), ax: 0 });
            fitW(lb, ls, capSz(PF.labCap), PF.labW / MKP, 0.7);
            var vl = p.txt('', PF.valCap, PF.valX, PF.rows[i], { color: WHITE, ax: 1 });
            fitW(vl, vs, capSz(PF.valCap), PF.valW / MKP, 0.6);
            // vao: so dem len tu 0 (so nguyen) - nhan + so truot nhe tu duoi
            (function (vl, v, idx) {
                if (typeof v !== 'number' || v <= 0) return;
                var t = 0, D = 0.55, d0 = 0.18 + idx * 0.07, last = 0;
                vl.setString('0');
                vl.schedule(function (dt) {          // 09/11: chi setString khi SO doi (truoc: moi khung)
                    t += dt;
                    var f = Math.max(0, Math.min(1, (t - d0) / D)), n = Math.round(v * (1 - Math.pow(1 - f, 3)));
                    if (n !== last) { last = n; vl.setString(commas(n)); }
                    if (f >= 1) vl.unscheduleAllCallbacks();
                }, 0);
            })(vl, rows[i][1], i);
        }
        pbtn(p, 'wood', 'CLOSE', PF.close, function () { p.close2(); });
    };

    /* ---- GAME RULES (tgf_rules_f) - dung chung SANH + BAN ---------------- *
     * Luat 18: KHONG co nut CLOSE - chi nut X (va cham ngoai khung); < n/m > giua day khung.
     * Ve MOI trang cua TongitsTable.RULES_PAGES (head / blocks hai cot / tail; muc: { h } tieu de cam vien vang chu vang,
     * { t } doan chu kem, { lab, cards (-1 = khe), note } nhan cam + la THAT + ghi chu nghieng vach vang, { head, r } /
     * { ind, r } bang ai-tra-ai, { gap }). Do tren mockup trang 2 (TONGITS & FIGHT): tieu de cam cao 44 px, nhan 45 px,
     * la cao 68 px buoc 50 / khe bo 38, doan chu cao chu 16 px dong 24 px, ghi chu 13 px dong 22 px. Trang nao dai qua
     * san (tren hang < 2 / 3 >) thi thu ca trang (co chu + la + khoang) toi khi vua - toi da 6 luot.
     */
    var RU = {
        sub: [768.5, 298, 30], wingGap: 16, x0: 205, x1: 1318, top: 318, floor: 784, paraDX: 12,
        headH: 44, headPad: 33, headCap: 25, labH: 45, labW: 166, labPad: 22, labCap: 20,
        cardH: 64, cardStep: 49, groupGap: 38, cardsDX: 28,
        paraCap: 17.5, paraLH: 24, noteCap: 15, noteLH: 22, noteGap: 24, noteCol: 1193, noteTX: 22, noteX1: 1350,
        rowCap: 15, rowLH: 27, colGap: 40,
        // luat 18 (anh 03/11): chi nut X dong, cum < n/m > GIUA day khung (tam khung x 768,5; mockup lech trai 13 px vi
        // con nut CLOSE). Tam ANH nut (manifest) lech tam HINH tron (+4, +8) / (+2, +8) px vi bong do duoi.
        // anh 04/11 v4: "btn trai/phai va so o giua hoi thap, de vao vien duoi" -> ca cum len 16 px (day nut tron cach chi
        // vang vien duoi ~9 px), day noi dung (floor) len theo.
        prev: [676.7, 805.0], next: [866.5, 805.0], page: [768.5, 798.5, 27]
    };
    var RU_SUB = cc.color(250, 226, 112), RU_HEAD = cc.color(251, 236, 160), RU_LAB = cc.color(253, 248, 221),
        RU_BODY = cc.color(254, 248, 215), RU_NOTE = cc.color(253, 247, 214);
    // khoang cach doc (px mockup) giua hai muc lien nhau: [muc truoc][muc sau]
    var RU_GAP = {
        h: { h: 6, row: 11, t: 5, r: 8 }, row: { h: 8, row: 8, t: 8, r: 8 }, t: { h: 5, row: 7, t: 4, r: 6 },
        r: { h: 8, row: 8, t: 8, r: 0 }, '': { h: 0, row: 0, t: 0, r: 0 }
    };

    /** Chu nhieu dong CANH TRAI tu xuong dong theo maxW px; dong dau tam tai yTop + lh/2. Tra so dong. */
    function ruWrap(probe, s, maxW) {
        var meas = function (t) { probe.setString(t); return probe.getContentSize().width * MKP; };
        var ws = ('' + s).split(' '), lines = [], cur = '', i;
        for (i = 0; i < ws.length; i++) {
            var tryS = cur ? cur + ' ' + ws[i] : ws[i];
            if (cur && meas(tryS) > maxW) { lines.push(cur); cur = ws[i]; } else cur = tryS;
        }
        if (cur) lines.push(cur);
        return lines;
    }

    /**
     * Ve mot trang luat vao `body` (toa do p.at), thu theo Z (1 = co mockup). Tra day thap nhat (px mockup).
     */
    function ruRender(p, body, pg, Z) {
        var probe = V.text('', capSz(RU.paraCap) * Z, { font: POPF });
        body.addChild(probe);
        probe.setVisible(false);
        var sz = function (cap) { return capSz(cap) * Z; };
        var put2 = function (s, cap, x, y, col, ax, z, o) {
            var q = p.at(x, y), so = o || {};
            so.color = col;
            so.ax = ax;
            so.shadowColor = so.shadowColor || SHP;
            return txt(body, s, sz(cap), q.x, q.y, so, z || 4);
        };
        var para = function (s, cap, lh, x, y, w, col, italic) {
            probe.setFontSize(sz(cap));
            var lines = ruWrap(probe, s, w), i;
            for (i = 0; i < lines.length; i++) {
                var t = put2(lines[i], cap, x, y + lh * Z * (i + 0.5), col, 0, 4);
                if (italic) t.setSkewX(9);
            }
            return lines.length;
        };
        // nen cam vien vang (9-slice ngang): x = mep trai PHAN THAY, w = rong phan thay, h = cao phan thay (px mockup);
        // anh co le quang / bong quanh vien -> cong le hai ben (anh da o dung co mockup, chi thu theo Z)
        var pill = function (key, x, cy, w, h) {
            var a = V.IMG[key], ih = a.h / 1.8 * MKP, m = (ih - h) / 2;
            var sp = TonkUi.slice(key, (w / Z + 2 * m) / MKP, a.h * PX, PX);
            sp.setScale(sp.getScale() * Z);
            var q = p.at(x + w / 2, cy);
            sp.setPosition(q.x, q.y);
            body.addChild(sp, 3);
            return sp;
        };
        var cardsRow = function (cards, x, cy) {
            var k = (RU.cardH * Z / MKP) / CardSprite.H, cx = x, i, w = CardSprite.W * k * MKP;
            for (i = 0; i < cards.length; i++) {
                if (cards[i] < 0) { cx += RU.groupGap * Z - (RU.cardStep * Z - w); continue; }
                var sp = new CardSprite(cards[i], true);
                sp.setScale(k);
                var q = p.at(cx + w / 2, cy);
                sp.setPosition(q.x, q.y);
                body.addChild(sp, 5 + i);
                cx += RU.cardStep * Z;
            }
            return cx - (RU.cardStep * Z - w);       // mep phai la cuoi
        };
        var hasGap = function (cards) { for (var i = 0; i < cards.length; i++) if (cards[i] < 0) return true; return false; };

        var draw = function (list, x0, x1, y, prev) {
            var i, j;
            for (i = 0; i < (list || []).length; i++) {
                var b = list[i];
                if (b.gap !== undefined) { y += b.gap * MKP * Z; continue; }
                var kind = (b.h !== undefined) ? 'h' : (b.cards ? 'row' : (b.r ? 'r' : 't'));
                y += (RU_GAP[prev] || RU_GAP[''])[kind] * Z;
                if (kind === 'h') {
                    var ht = put2(b.h, RU.headCap, x0 + RU.headPad * Z, y + RU.headH * Z / 2, RU_HEAD, 0, 5,
                                  { shadowColor: cc.color(70, 4, 6) });
                    var hw = ht.getContentSize().width * MKP;
                    pill('tf_pop_ru_head', x0, y + RU.headH * Z / 2, hw + 2 * RU.headPad * Z, RU.headH);
                    y += RU.headH * Z;
                } else if (kind === 't') {
                    var n = para(b.t, RU.paraCap, RU.paraLH, x0 + RU.paraDX * Z, y, x1 - x0 - RU.paraDX * Z, RU_BODY);
                    y += n * RU.paraLH * Z;
                } else if (kind === 'row') {
                    var rh = RU.cardH * Z, cy = y + rh / 2, cx0 = x0;
                    if (b.lab) {
                        var lt = put2(b.lab, RU.labCap, 0, cy, RU_LAB, 0.5, 5, { shadowColor: cc.color(70, 4, 6) });
                        var lw = Math.max(RU.labW * Z * 0.62, lt.getContentSize().width * MKP + 2 * RU.labPad * Z);
                        lw = Math.min(lw, RU.labW * Z * 1.25);
                        var lq = p.at(x0 + lw / 2, cy);
                        lt.setPosition(lq.x, lq.y);
                        pill('tf_pop_ru_lab', x0, cy, lw, RU.labH);
                        cx0 = x0 + Math.max(lw, (b.labW ? b.labW * MKP * 0.95 : RU.labW) * Z) + RU.cardsDX * Z;
                    }
                    var end = cardsRow(b.cards, cx0, cy);
                    if (b.note) {
                        // ghi chu: cot phai (hang nhieu bo bai) hoac ngay sau la; khong du cho -> xuong duoi hang la
                        var nx = (hasGap(b.cards) && end < RU.noteCol - 20) ? RU.noteCol : end + RU.noteGap * Z;
                        var nx1 = (x1 >= RU.x1) ? RU.noteX1 : x1, nw = nx1 - nx - RU.noteTX * Z;
                        probe.setFontSize(sz(RU.noteCap));
                        var nl = ruWrap(probe, b.note, nw);
                        var under = (nw < 90 || nl.length * RU.noteLH * Z > rh + 4);
                        if (under) {
                            nx = cx0;
                            nw = x1 - nx - RU.noteTX * Z;
                            nl = ruWrap(probe, b.note, nw);
                        }
                        var nh = nl.length * RU.noteLH * Z, ny = under ? y + rh + 4 * Z : cy - nh / 2;
                        var bq = p.at(nx, ny + nh / 2);
                        var bar = put(body, 'tf_pop_ru_bar', bq.x, bq.y, 3);
                        bar.setScaleY(bar.getScaleY() * Math.max(0.5, (nh - 4) / (V.IMG.tf_pop_ru_bar.h / 1.8 * MKP)));
                        for (j = 0; j < nl.length; j++) {
                            var nt = put2(nl[j], RU.noteCap, nx + RU.noteTX * Z, ny + RU.noteLH * Z * (j + 0.5), RU_NOTE, 0, 4);
                            nt.setSkewX(9);
                        }
                        if (under) y += nh + 4 * Z;
                    }
                    y += rh;
                } else if (kind === 'r') {
                    var ind = ((b.ind || 0) * MKP + RU.paraDX) * Z, rcy = y + RU.rowLH * Z / 2;
                    for (j = 0; j < b.r.length; j++) {
                        var cel = b.r[j];
                        put2(cel.t, RU.rowCap, x0 + ind + cel.x * MKP * Z, rcy, b.head ? RU_HEAD : RU_BODY, 0, 4);
                    }
                    y += RU.rowLH * Z;
                }
                prev = kind;
            }
            return { y: y, prev: prev };
        };
        var st = { y: RU.top, prev: '' };
        if (pg.head) st = draw(pg.head, RU.x0, RU.x1, st.y, st.prev);
        if (pg.blocks && pg.blocks.length) {
            var nb = pg.blocks.length, cw = (RU.x1 - RU.x0 - RU.colGap * (nb - 1)) / nb, bi, yMax = st.y, last = st.prev;
            for (bi = 0; bi < nb; bi++) {
                var x0 = RU.x0 + bi * (cw + RU.colGap);
                var r2 = draw(pg.blocks[bi], x0, x0 + cw, st.y, st.prev);
                if (r2.y > yMax) { yMax = r2.y; last = r2.prev; }
            }
            st = { y: yMax, prev: last };
        }
        if (pg.tail) st = draw(pg.tail, RU.x0, RU.x1, st.y, st.prev);
        probe.removeFromParent(true);
        return st.y;
    }

    /**
     * Bang luat Fiesta (sanh + ban: TongitsLobby._openRules / TongitsFiestaTable._tgRules): moi trang
     * TongitsTable.RULES_PAGES (layer.rulesPages neu co). Vuot ngang / < > = lat trang (vong tron), cham ngoai khung =
     * dong. Dat `layer._tfRules` = p (p.turn(d)). Tra p.node (back cung = dong).
     */
    V.openRules = function (layer) {
        if (!layer || layer._tfRules) return null;
        var pages = (typeof TongitsTable !== 'undefined' && TongitsTable.RULES_PAGES) || layer.rulesPages || [];
        if (!pages.length) return null;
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
            title: 'GAME RULES',
            onClose: function () { layer._tfRules = null; },
            onEnd: function (a, b) {
                var dx = b.x - a.x, dy = b.y - a.y;
                if (Math.abs(dx) >= 40 && Math.abs(dx) >= Math.abs(dy) * 1.2) { turn(dx < 0 ? 1 : -1); return; }
                if (Math.abs(a.x - p.fx) > p.fw / 2 || Math.abs(a.y - p.fy) > p.fh / 2) p.close2();
            }
        });
        layer._tfRules = p;
        p.turn = function (d) { turn(d); };
        var sub = p.txt('', RU.sub[2], RU.sub[0], RU.sub[1], { color: RU_SUB }, 4);
        var sq = p.at(RU.sub[0], RU.sub[1]);
        var wl = p.put('tf_pop_ru_wing_l', 0, RU.sub[1], 3), wr = p.put('tf_pop_ru_wing_r', 0, RU.sub[1], 3);
        var lbPage = p.txt('', RU.page[2], RU.page[0], RU.page[1], { color: WHITE }, 5);
        var a1 = V.IMG.tf_pop_ru_prev, a2 = V.IMG.tf_pop_ru_next;
        var bp = V.pill(p.c, 'tf_pop_ru_prev', '', a1.w * PX, a1.h * PX, function () { turn(-1); }, { z: 5 });
        var bn = V.pill(p.c, 'tf_pop_ru_next', '', a2.w * PX, a2.h * PX, function () { turn(1); }, { z: 5 });
        var q1 = p.at(RU.prev[0], RU.prev[1]), q2 = p.at(RU.next[0], RU.next[1]);
        bp.setPosition(q1.x, q1.y);
        bn.setPosition(q2.x, q2.y);
        var render = function () {
            var pg = pages[page], Z = 1, att;
            sub.setString(pg.title || 'RULES');
            var hw = sub.getContentSize().width / 2, g = RU.wingGap / MKP;
            wl.setPositionX(sq.x - hw - g - V.IMG.tf_pop_ru_wing_l.w * PX / 2);
            wr.setPositionX(sq.x + hw + g + V.IMG.tf_pop_ru_wing_r.w * PX / 2);
            lbPage.setString((page + 1) + ' / ' + pages.length);
            for (att = 0; att < 6; att++) {
                if (body) body.removeFromParent(true);
                body = new cc.Node();
                body.setCascadeOpacityEnabled(true);
                p.c.addChild(body, 3);
                if (ruRender(p, body, pg, Z) <= RU.floor) break;
                Z *= 0.94;
            }
        };
        render();
        return p.node;
    };
    V.lobby._openRules = function () {
        if (this._busy) return;
        return V.openRules(this);
    };

    /* ---- loi chao (mockup tgf_bubble, to trong suot 1536x1024) ------------------------------------------------- *
     * Bong bong tf_lb_bubble (Codex xoa chu) thu B.k, tam B.at (du, khung 889); duoi chi xuong-trai vao mat hostess.
     * Dong chu (tam, du tuong doi tam bong) + co chu Nunito Black do tren to mockup x B.k.
     */
    // to tgf_bubble: hop bong (52,190)-(1474,874) px, tam (763, 532); hien rong 300 du -> 0,2119 du/px. Tam chu hoa:
    // MABUHAY! (770, 384) cao 112 | dong 2 (775, 530) cao 70 | dong 3 (775, 636) cao 64 | TAP (768, 890) cao 47.
    // Anh 04/11 v4 ("box chat cua NPC dat de vao NPC"): bong moi (Codex, r2/cut_bub.py) duoi o CANH TRAI chi trai-xuong;
    // than 285,6 x 120,6 du nhu cu, holder = TAM THAN (anh lech `img`), chu do theo tam than. Dau duoi (-179,5, -56,5)
    // tu tam than dat sat ma phai hostess (300, 360) -> than nam ben PHAI dau (mep trai than ~337 du > mep toc ~335),
    // khong che mat / nguoi.
    // Anh 05/11 v8 ("box chat npc ngoai sanh dat dich sang phai 1 chut"): +24 du (tam 479,5 -> 503,5), KHONG cham khung
    // PLAY / thanh cuoc. Man rong (1111: khung PLAY tu x 683) bong giu co / cho cu. Man hep (889: khung PLAY tu x 460,5,
    // dinh 383) bong cu DA de len goc trai-tren khung PLAY ~24 du -> `_npcGreet` thu bong (k = (man - le tren - dinh
    // khung - khe) / cao bong ~0,88) va nang day bong len tren dinh khung `gap` du; "TAP TO CONTINUE" ra ben trai khung.
    // Duoi van chi ngang sang trai vao mieng hostess (272, 357).
    V.BUB = { at: [503.5, 416.5], img: [-16.0, -0.2], k: 1, s1: 32.7, s2: 20.5, s3: 18.7,
              l1: [1.5, 22.5], l2: [2.5, -8.5], l3: [2.6, -30.9], tap: [1.1, -84.6], tapSize: 13.7, maxW: 262,
              gap: 4, topM: 3 };   // maxW: chu dong dai nhat <= long than tru vanh (285,6 - 2 x ~12)
    /* ---- NPC SONG (tongits-reskin-art/lob/npc: s0_static -> s1_align -> s2_keys -> s3_head -> s4_cut -> s5_js; xem s6_prev) ---- */
    V.add({
        tf_lb_npcfx: { f: 'lobby/npcfx.webp', w: 784, h: 1057 }
    });

    /**
     * Toa do = diem thiet ke TUONG DOI goc than (G.npc = giua mep day sprite than, y len): head = tam dau cung, band =
     * tam dai co, piv = truc quay (chan co), eye / mouth = tam manh mat / mieng, st = tam manh TINH quat bai J Q K A + ban tay
     * (ve de len dau - toc trai nghieng chui duoi la bai). ang = goc 9 khung dai co (do, + = chieu kim dong ho = setRotation +).
     * R = o [x, y, w, h] (px) cua tung manh trong tam npcfx.webp. SWAY = chu ky lac dau (giay).
     */
    V.NPC = {
        head: [-8.89, 408.61], band: [-8.89, 312.78], piv: [21.69, 296.28], eye: [40.83, 388.33], mouth: [32.22, 356.67],
        st: [-111.39, 323.61],
        ang: [-1.6, -1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2, 1.6],
        R: {
            hdr: [0, 0, 546, 281], st: [548, 612, 167, 123], hb0: [0, 283, 546, 84], hb1: [0, 369, 546, 84],
            hb2: [0, 455, 546, 84], hb3: [0, 541, 546, 84], hb4: [0, 627, 546, 84], hb5: [0, 713, 546, 84],
            hb6: [0, 799, 546, 84], hb7: [0, 885, 546, 84], hb8: [0, 971, 546, 84], ey_b1: [548, 0, 117, 66],
            ey_k1: [548, 136, 117, 66], ey_b2: [667, 0, 117, 66], ey_k2: [667, 136, 117, 66], ey_w1: [548, 408, 117, 66],
            ey_w2: [667, 408, 117, 66], ey_k3: [548, 204, 117, 66], ey_g1: [548, 68, 117, 66], ey_g2: [667, 68, 117, 66],
            ey_k4: [667, 204, 117, 66], ey_l1: [667, 272, 117, 66], ey_l2: [548, 340, 117, 66], ey_l3: [667, 340, 117, 66],
            ey_k5: [548, 272, 117, 66], mo_l1: [644, 476, 94, 66], mo_l2: [548, 544, 94, 66], mo_l3: [644, 544, 94, 66],
            mo_k5: [548, 476, 94, 66]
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

    /**
     * NPC SONG (anh 03/11: "NPC luon co frame dong, nhu Gin / Pusoy"): goi tu _buildNpc voi `hold` (than tinh da gan).
     *  - DAU CUNG 'hdr' (dau + toc tren cam + vuong mien + hoa + bong tai) QUAY LIEN TUC quanh chan co (V.NPC.piv) theo hinh
     *    sin chu ky V.NPC.SWAY; DAI CO 'hb0..8' (co + toc duoi cam uon theo goc; tay ao phong dung yen) HOA dan giua 2 khung ke.
     *  - mat / mieng = manh nho (ey_* / mo_*) tren nut `face` (quay cung dau cung); khung giua do RIFE noi suy tu to
     *    bieu cam Codex - nhip V.NPC.SEQ; doi manh = HOA ~0,06 s. Moi khung hinh tinh lai (hold.schedule), khong bat /
     *    tat sprite theo nhip.
     *  - 'st' (quat bai + ban tay) dung yen, DE LEN dau cung.
     */
    V.lobby._npcLive = function (hold) {
        var N = V.NPC, i;
        if (!N || !N.R) return;
        var A = TonkUi.IMG.tf_lb_npcfx || V.IMG.tf_lb_npcfx;
        var tex = cc.textureCache.addImage((A.dir || V.DIR) + A.f);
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
        fx(hold, 'st', N.st[0], N.st[1], 3);
        var parts = {};
        var mk = function (kind, list, xy) {
            for (var j = 0; j < list.length; j++) {
                var sp = fx(face, kind + '_' + list[j], xy[0] - N.piv[0], xy[1] - N.piv[1], 1);
                sp.setVisible(false);
                sp._tfZ = 1;
                parts[kind + '_' + list[j]] = sp;
            }
        };
        mk('ey', N.EYES, N.eye);
        mk('mo', N.MOUTHS, N.mouth);

        // Lac dau: chi so khung THUC k(t) (hinh sin + hoa am nho) - dai co: khung duoi hien du, khung tren mo dan theo
        // phan le; dau cung + mat quay goc noi suy lien tuc.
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
            if (hA >= 0 && hA !== a && hA !== b) vis(bands[hA], false);
            if (hB >= 0 && hB !== a && hB !== b) vis(bands[hB], false);
            vis(bands[a], true);
            opa(bands[a], 255);
            if (b >= 0) { vis(bands[b], true); opa(bands[b], Math.round(f * 255)); }
            hA = a; hB = b;
            var r = b >= 0 ? N.ang[a] + (N.ang[b] - N.ang[a]) * f : N.ang[a];
            if (r !== rotK) { rotK = r; face.setRotation(r); }
        };

        // Mat / mieng theo nhip V.NPC.SEQ: [manh mat | null, manh mieng | null, giay]; null = mat goc (dau cung).
        // 09/11: khong cap phat moi khung - sprite manh tra SAN vao tung doan (segs[i].ep / mp, thay ghep khoa kind + '_' + cur
        // moi khung), moi ray (mat / mieng) nho 2 o dang hien { a, b } thay mang `now` moi khung; z / an hien / do mo chi khi doi.
        // Thu tu reorderChild giu nhu cu (manh hien du truoc, manh dang hien dan sau).
        var trE = { a: null, b: null }, trM = { a: null, b: null };
        var put2 = function (sp, op, z) {
            if (sp._tfZ !== z) { face.reorderChild(sp, z); sp._tfZ = z; }
            vis(sp, true);
            opa(sp, Math.round(op));
        };
        var setTrack = function (tr, P1, P2, same, f) {
            var na = null, nb = null, oa = 255, ob = 0;
            if (same || f <= 0.004) na = P1;
            else if (P1 && P2) { na = P1; nb = P2; ob = f * 255; }
            else if (P1) { na = P1; oa = (1 - f) * 255; }
            else { nb = P2; ob = f * 255; }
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
        hold._tfNpc = { k: function () { return swayK(ts); }, t: function () { return te; } };
        hold.schedule(function (dt) {
            if (dt > 0.1) dt = 0.1;
            ts = (ts + dt) % T;
            te = (te + dt) % TE;
            drawHead(swayK(ts));
            drawFace(te);
        }, 0);
    };
    /* ---- het NPC SONG ---- */

    /**
     * Cau chao (ASCII - font Nunito du glyph): [dong do to, dong 1, dong 2] - {G} = ten game. Lan dau = dung cau cua mockup
     * tgf_bubble; cac lan sau boc ngau nhien.
     */
    V.GREET_FIRST = [
        ['MABUHAY!', 'Welcome to {G}!', 'Grab a seat, I will deal you in.']
    ];
    V.GREET_BACK = [
        ['MABUHAY!', 'Welcome back to {G}!', 'Your seat is still warm.'],
        ['KUMUSTA!', 'Back for more {G}?', 'The fiesta is just getting started.'],
        ['MABUHAY!', 'The cards are shuffled.', 'Ready for another round of {G}?'],
        ['TARA NA!', 'Let us play some {G}!', 'Luck is on your side tonight.']
    ];
    V.GREET_DIM = 110;      // nen + nut toi con ~57 %
    V.ENTER_LOCK = 0.62;    // v9: khoa cham luc sanh bay vao (nhu TgLobby._entrance) - dat lai sau CardLobby.onEnter
    V.BAR_UP = 9;           // luc chao: thanh nut day z 2 / 3 -> 11 / 12 (tren hostess 9 + bong bong 10)
    V.BAR_TAG = 0x7b1;      // tag action nhuom thanh nut day
    V.GREET_HOLD = 2.4;     // giu sau khi go xong (cham la dong ngay)
})();
