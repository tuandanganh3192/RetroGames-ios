/**
 * Pusoy Dos - PusoyDosSkylineShow.js - KHOANH KHAC + bang ket MANILA SKYLINE NIGHTS (mockup pd_outme / pd_result /
 * pd_win_f / pd_lose_f / pd_words / pd_words2 / pd_broke, anh duyet 03/11/2026).
 *
 * Them vao `PusoyDosSkyline.table` (PusoyDosSkylineTable.js tao bang): START!, HAND n OF 4, DOS! (bo co 2 ro),
 * LAST CARD! (con 1 la), FOUR OF A KIND / STRAIGHT FLUSH (chu Codex + chum tia + tia set + rung), YOU WIN! / <TEN>
 * WINS moi van (dong xu bay tu tung nguoi thua ve nguoi thang, vi +/- va the 2 x / 3 x STAKE tren ghe), bang ket van,
 * VICTORY / DEFEAT cuoi tran, OUT OF COINS. Anh duyet 3a: YOU WIN! moi van, VICTORY / DEFEAT chi cuoi tran.
 *
 * Hieu ung xep lop tu bo anh sang Codex (fx/: burst ring star orb cardglow bolt confetti coin, PusoyDosSkyline.fx).
 * Anh chua co file (tam tach Codex dang lam) thi bo qua lop do, khong loi.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var PDS = PusoyDosSkyline, PX = PDS.PX, COL = PDS.COL, fx = PDS.fx;

    PDS.add({
        // chu Codex (ip_words / ip_words2), luu dung co hien
        pds_w_start: { f: 'word/start.webp', w: 546, h: 225 },
        pds_w_youwin: { f: 'word/youwin.webp', w: 782, h: 271 },
        pds_w_victory: { f: 'word/victory.webp', w: 602, h: 203 },
        pds_w_defeat: { f: 'word/defeat.webp', w: 566, h: 165 },
        pds_w_fourkind: { f: 'word/fourkind.webp', w: 650, h: 206 },
        pds_w_sflush: { f: 'word/sflush.webp', w: 639, h: 238 },
        pds_w_handplate: { f: 'word/handplate.webp', w: 428, h: 150 },
        pds_w_last: { f: 'word/last.webp', w: 395, h: 255 },
        pds_w_dos: { f: 'word/dos.webp', w: 390, h: 332 },
        pds_w_x2: { f: 'word/x2.webp', w: 224, h: 113 },
        pds_w_x3: { f: 'word/x3.webp', w: 283, h: 143 },
        // ket van tren ban (ip_outme): vong vang nguoi thang, vi vang (+), vi do (-)
        pds_om_ring: { f: 'show/ring_gold.webp', w: 265, h: 265 },
        pds_om_gain: { f: 'show/pill_gain.webp', w: 231, h: 77 },
        pds_om_pay: { f: 'show/pill_pay.webp', w: 179, h: 134 },
        // bang ket van (ip_result)
        pds_res_title: { f: 'res/title.webp', w: 633, h: 152 },
        pds_res_row_hi: { f: 'res/row_hi.webp', w: 926, h: 95 },
        pds_res_row: { f: 'res/row.webp', w: 916, h: 82 },
        pds_res_x2: { f: 'res/x2.webp', w: 151, h: 60 },
        pds_res_x3: { f: 'res/x3.webp', w: 154, h: 56 },
        pds_res_btn_x2: { f: 'res/btn_x2.webp', w: 469, h: 101 },
        pds_res_btn_next: { f: 'res/btn_next.webp', w: 552, h: 113 },
        // VICTORY / DEFEAT (ip_win / ip_lose)
        pds_mo_champ: { f: 'show/champ.webp', w: 381, h: 62 },
        pds_mo_crown: { f: 'show/crown.webp', w: 85, h: 64 },
        pds_mo_r3: { f: 'show/rank3.webp', w: 120, h: 65 },
        pds_mo_r4: { f: 'show/rank4.webp', w: 129, h: 73 },
        pds_mo_row_gold: { f: 'show/row_gold.webp', w: 685, h: 84 },
        pds_mo_row: { f: 'show/row.webp', w: 672, h: 79 },
        pds_mo_row_plain: { f: 'show/row_plain.webp', w: 672, h: 79 },
        pds_mo_lrow_gold: { f: 'show/lrow_gold.webp', w: 714, h: 71 },
        pds_mo_lrow_white: { f: 'show/lrow_white.webp', w: 715, h: 65 },
        pds_mo_lrow: { f: 'show/lrow.webp', w: 709, h: 62 },
        pds_mo_pile: { f: 'show/coin_pile.webp', w: 162, h: 107 },
        pds_mo_plus: { f: 'show/plus120.webp', w: 438, h: 80 },
        // hinh giua popup (ip_easier / ip_broke)
        pds_ui_gauge: { f: 'ui/gauge.webp', w: 331, h: 175 },
        pds_ui_case: { f: 'ui/case.webp', w: 261, h: 225 }
    });

    var WHITE = cc.color(255, 255, 255), SH = cc.color(8, 8, 26), INK = cc.color(18, 22, 30);
    var GREY = cc.color(196, 202, 220);
    var DOS_CARD = 14;

    function has(k) { var a = TonkUi.IMG[k]; return !!(a && PDS.hasFile(a.f)); }
    function snd(name, i) { PDS.snd(name, i); }
    function T(s, size, o) { return PDS.text(s, size, o); }
    function img(k, s) { var sp = PDS.img(k); if (s && s !== 1) sp.setScale(sp.getScale() * s); return sp; }

    /** Chu "keo" khi chua co anh Codex: Inter Black + vien toi day (VD "<TEN> WINS", fallback LAST CARD! / DOS!). */
    function bigText(s, size, col, edge) {
        return T(s, size, { black: true, color: col, outline: edge || cc.color(20, 14, 4), outlineW: 2.2,
                            shadowColor: cc.color(0, 0, 0), shDY: 3 });
    }

    var M = PDS.table = PDS.table || {};

    /** Lop hieu ung tren ban (duoi popup): tao lan dau, don khi doi van. */
    M._pdsFxLayer = function () {
        if (!this._pdsFx || !this._pdsFx.getParent()) {
            this._pdsFx = new cc.Node();
            this.addChild(this._pdsFx, CardTable.Z_HUD - 1);
        }
        return this._pdsFx;
    };

    /**
     * Chu lon dap vao giua (x, y): to x2,4 -> 1 (nay), lac nhe, giu `hold` s roi tan. `node` = sprite/nhan da tao.
     * Tra thoi gian toi luc tan xong.
     */
    function slam(parent, node, x, y, z, hold, delay) {
        var host = new cc.Node();
        host.setCascadeOpacityEnabled(true);
        host.setPosition(x, y);
        parent.addChild(host, z);
        host.addChild(node);
        host.setScale(2.4);
        host.setOpacity(0);
        host.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.26, 1).easing(cc.easeBackOut())),
            cc.rotateTo(0.05, -3), cc.rotateTo(0.09, 2.5), cc.rotateTo(0.07, 0),
            cc.delayTime(hold),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 1.25)),
            cc.removeSelf()));
        return (delay || 0) + 0.26 + 0.21 + hold + 0.25;
    }

    /* == START! + HAND n OF 4 ================================================ */

    /** START! (chu chanh Codex) dap giua ban tren chum tia chanh + tia set + vong song. */
    M._tgStartTitle = function (cb) {
        // tam vung choi (giua hai tam chu tren / duoi), cung tam voi chong bai chia (luat 22)
        var self = this, L = this._pdsFxLayer(), x = this._pdsX(G0().zone[0]), y = (G0().head[1] + G0().foot[1]) / 2;
        if (!has('pds_w_start')) return TgKit.table._tgStartTitle.call(this, cb);
        var b = fx.burst(L, x, y, 0, 1.25, 0.05, COL.play);
        fx.shock(L, x, y, 1, 1.5, 0.1, COL.play);
        fx.bolt(L, x - 150, y + 10, 2, 0.55, -30, 0.18, COL.play);
        fx.bolt(L, x + 150, y - 6, 2, 0.55, 150, 0.24, COL.play);
        fx.stars(L, x, y, 3, 10, 170, 0.12, 0.45, COL.play);
        snd('meld');
        var t = slam(L, img('pds_w_start'), x, y, 4, 0.7, 0);
        b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
        this.scheduleOnce(function () { if (cb) cb(); }, t);
    };

    /**
     * HAND n OF 4: tam chrome gach chanh (Codex handplate) + chu trang no ra giua ban, giu 1 s, roi BAY ve chu
     * "n OF 4" cua bang thong tin cot trai (nhu TgKit._tgHandIntro).
     */
    M._tgHandIntro = function (txt, cb) {
        var self = this;
        if (!has('pds_w_handplate')) return TgKit.table._tgHandIntro.call(this, txt, cb);
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(this._pdsX(G0().zone[0]), (G0().head[1] + G0().foot[1]) / 2);   // tam vung choi nhu START!
        this.addChild(node, CardTable.Z_HUD - 1);
        node.addChild(img('pds_w_handplate'), 0);
        var lb = T(txt, 25, { black: true, color: WHITE, shadowColor: SH, shDY: 2 });
        lb.setPosition(0, 6);
        PDS.fit(lb, 200);
        node.addChild(lb, 1);
        fx.sweep(node, 0, 4, 220, 50, 2, 0.35, COL.play);
        node.setScale(0.2);
        node.setOpacity(0);
        var lp = this._tgPosIn(this._tgHandLbl), out;
        if (lp) out = cc.spawn(cc.moveTo(0.45, lp.x - 20, lp.y).easing(cc.easeSineIn()), cc.scaleTo(0.45, 0.12), cc.fadeTo(0.45, 40));
        else out = cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
        snd('shuffle');     // xao bai trong luc bang HAND n OF 4 (~1,8 s) - chia chay SAU bang, khong chong tieng chia
        node.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
            cc.delayTime(1.0), out,
            cc.callFunc(function () { node.removeFromParent(true); if (cb) cb(); })));
    };

    /* == khoanh khac trong van =============================================== */

    /**
     * Sau moi bo danh ra (PusoyDosSkylineTable._apply): STRAIGHT FLUSH / FOUR OF A KIND (chu chanh + set + chop
     * sang + rung + fanfare), DOS! (bo co 2 ro: chu hong + kim cuong lap lanh), LAST CARD! (con dung 1 la: chu cam).
     * Tra so giay can giu them truoc luot sau.
     */
    M._pdsMoment = function (ev, seat) {
        var st = this.state, L = this._pdsFxLayer(), x = this.W / 2, y = G0().mid.y, t = 0, name = ev.combo.name;
        var self = this;
        if (name === 'STRAIGHT FLUSH' || name === 'FOUR OF A KIND') {
            var key = (name === 'STRAIGHT FLUSH') ? 'pds_w_sflush' : 'pds_w_fourkind';
            var big = name === 'STRAIGHT FLUSH';
            fx.flash(L, this.W, this.H, 0, big ? 90 : 60, 0.1, cc.color(220, 255, 170));
            var b = fx.burst(L, x, y + 10, 1, big ? 1.6 : 1.3, 0.1, COL.play);
            fx.shock(L, x, y, 2, big ? 2.2 : 1.8, 0.12, COL.play);
            fx.shock(L, x, y, 2, big ? 1.4 : 1.1, 0.3, WHITE);
            for (var i = 0; i < (big ? 4 : 3); i++) {
                fx.bolt(L, x + (i % 2 ? 1 : -1) * (120 + i * 30), y + (i < 2 ? 40 : -40), 3, 0.5 + 0.1 * (i % 2),
                        (i % 2 ? 160 : -20) + i * 12, 0.15 + i * 0.08, COL.play);
            }
            fx.stars(L, x, y, 3, big ? 16 : 12, 230, 0.15, 0.55, COL.play);
            fx.shake(this._zone, 4, 0.14);
            if (!PDS.sfx('power')) snd('fanfare');
            t = has(key) ? slam(L, img(key), x, y + 6, 5, 0.85, 0.08)
                         : slam(L, bigText(name, 40, COL.play), x, y + 6, 5, 0.85, 0.08);
            b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
            t -= 0.6;
        } else if (ev.combo.cards.indexOf(DOS_CARD) >= 0) {
            fx.burst(L, x, y, 1, 0.9, 0.05, COL.dos).runAction(cc.sequence(cc.delayTime(1.3), cc.fadeOut(0.3), cc.removeSelf()));
            fx.stars(L, x, y, 3, 10, 150, 0.1, 0.45, COL.dos);
            fx.twinkle(L, x, y, 220, 90, 3, 0.09, 1.2, 0.35, 0.1, COL.dos);
            snd('meld');
            t = has('pds_w_dos') ? slam(L, img('pds_w_dos'), x, y + 4, 5, 0.6, 0.05)
                                 : slam(L, bigText('DOS!', 46, COL.dos, cc.color(70, 0, 40)), x, y + 4, 5, 0.6, 0.05);
            t -= 0.7;
        }
        // LAST CARD!: con dung 1 la sau bo nay (chua het bai)
        if (!ev.out && st.hands[seat].length === 1) {
            var d = Math.max(0, t + 0.1);
            var sv = this._seat[seat];
            var lx = (seat === 0) ? x : (sv.mx !== undefined ? sv.mx : sv.ax), ly = (seat === 0) ? y : sv.my;
            // chu cam giua vung (to), la dem so cua bot da nhip cam (setLast)
            fx.shock(L, lx, ly, 2, 0.9, d, COL.last);
            fx.stars(L, x, y, 3, 8, 140, d + 0.05, 0.4, COL.last);
            // 04/11: tieng rieng s_lastcard (ping canh bao ZPS) dung luc chu dap - MOI GHE MOI VAN MOT LAN (khoa theo
            // handNo); thieu file / tat SFX thi ve tieng 'flip' chung nhu truoc.
            var lc = this._pdsLcSnd;
            if (!lc || lc.hand !== st.handNo) lc = this._pdsLcSnd = { hand: st.handNo };
            var lcFirst = !lc[seat];
            lc[seat] = true;
            this.scheduleOnce(function () { if (!(lcFirst && PDS.sfx('lastcard'))) snd('flip'); }, d + 0.01);
            var tl = has('pds_w_last') ? slam(L, img('pds_w_last'), x, y + 2, 5, 0.55, d)
                                       : slam(L, bigText('LAST CARD!', 34, COL.last, cc.color(70, 30, 0)), x, y + 2, 5, 0.55, d);
            t = Math.max(t, tl - 0.7);
        }
        return Math.max(0, t);
    };

    function G0() { return PDS.G_TABLE; }

    /* == ket van ============================================================= */

    /** He so tra tien cua ghe theo so la con (luat that cua PusoyDosState._finish: >= 13 x3, >= 10 x2). */
    M._pdsMult = function (left) {
        var R = this.rules || PusoyDosDefs.RULES;
        if (left >= (R.tripleAt || 13)) return 3;
        if (left >= (R.doubleAt || 10)) return 2;
        return 1;
    };

    /**
     * Vi +/- cuoi van tren ghe (mockup pd_outme): nguoi thang = vi den vien vang + dong xu de len vi xu cua ho,
     * vong avatar sang vang; nguoi thua = vi do "-80" canh vi xu (phia trong ban) + the 2 x / 3 x STAKE ke ben.
     */
    M._pdsPay = function (s, delta, mult) {
        var sv = this._seat[s], nd = sv.pay;
        nd.removeAllChildren(true);
        nd.setVisible(true);
        nd.setPosition(0, 0);
        var g = sv.g, X = this._pdsX(g.pill[0], g.ax);
        if (delta > 0) {
            var gp = has('pds_om_gain') ? img('pds_om_gain') : PDS.slice9('pds_ui_btn_dark', 92, 30);
            gp.setPosition(X, g.pill[1]);
            nd.addChild(gp, 0);
            var t = T('+' + PDS.commas(delta), 15.5, { black: true, color: COL.win, shadowColor: cc.color(0, 0, 0) });
            t.setPosition(X + 9, g.pill[1] + 0.5);
            PDS.fit(t, 62);
            nd.addChild(t, 1);
            // dem len theo dong xu bay toi (luat 20)
            PDS.countUp(t, 0, delta, 0.9, function (v) { return '+' + PDS.commas(v); }, 0.55);
            var ring = has('pds_om_ring') ? img('pds_om_ring') : fx.additive(img('pds_fx_ring'));
            if (!has('pds_om_ring')) { ring.setColor(COL.win); ring.setScale((TonkUi.IMG['pds_tb_ring_' + g.k].w - 6) * PX * 1.04 / 0.88 / TonkUi.IMG.pds_fx_ring.w); }
            else ring.setScale(ring.getScale() * (TonkUi.IMG['pds_tb_ring_' + g.k].w / 161));
            ring.setPosition(sv.ax, sv.ay);
            nd.addChild(ring, 2);
            ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 150), cc.fadeTo(0.5, 255))));
        } else if (delta < 0) {
            var pp = has('pds_om_pay') ? img('pds_om_pay') : PDS.slice9('pds_ui_btn_dark', 66, 30);
            pp.setPosition(sv.payX, sv.payY);
            nd.addChild(pp, 0);
            var tn = T('' + delta, 15.5, { black: true, color: WHITE, shadowColor: cc.color(60, 0, 0) });
            tn.setPosition(sv.payX, sv.payY + 0.5);
            PDS.fit(tn, 54);
            nd.addChild(tn, 1);
            PDS.countUp(tn, 0, delta, 0.5, function (v) { return v < 0 ? PDS.commas(v) : '0'; }, 0.35);
            if (mult > 1 && has('pds_tag_x' + mult)) {
                var tg = img('pds_tag_x' + mult, 0.86);
                var dir = (sv.side === 'right') ? -1 : 1;
                tg.setPosition(sv.payX + dir * 80, sv.payY + (mult === 3 ? 6 : 0));
                nd.addChild(tg, 2);
                // chu lon "2xSTAKE" / "3xSTAKE" (Codex pd_words2) dap vao giua ghe roi tan ve the
                if (has('pds_w_x' + mult)) {
                    var L = this._pdsFxLayer(), wx = sv.mx !== undefined ? sv.mx : sv.ax, wy = sv.my !== undefined ? sv.my : sv.ay;
                    slam(L, img('pds_w_x' + mult), wx, wy, 6, 0.55, 0.25 + 0.15 * s);
                    if (mult === 3) fx.stars(L, wx, wy, 6, 8, 90, 0.35 + 0.15 * s, 0.4, COL.x3);
                    snd('meld');
                }
            }
        }
        nd.setScale(1);
        nd.setOpacity(0);
        nd.runAction(cc.fadeIn(0.2));
    };

    M._endHand = function () {
        var self = this, st = this.state, r = st.result, s;
        if (!r || this._resultOpen) return;
        this._resultOpen = true;
        cc.log('PUSOYDOS: ket van, thang=' + r.winner + ' con=' + r.left.join('/') + ' coin=' + r.delta.join('/'));
        for (var ei = 1; ei < this.n; ei++) this._emoBot(ei, ei === r.winner ? 'win' : 'lose');
        for (s = 0; s < this.n; s++) this.net[s] += r.delta[s];
        var stt = CardProfile.stats('pusoydos');
        stt.played = (stt.played | 0) + 1;
        if (r.winner === 0) stt.won = (stt.won | 0) + 1;
        stt.net = (stt.net | 0) + r.delta[0];
        CardProfile.touch();
        // vi: cong / tru ngay (nhu _tgCoinDelta), so tren vi GIU nguyen toi khi xu bay toi roi moi dem (_pdsWinFx)
        if (r.delta[0]) {
            CardProfile.addCoins(r.delta[0]);
            this._pdsHoldWallet(true);
        }

        // lo bai con lai cua bot
        var show = {};
        for (s = 1; s < this.n; s++) if (st.hands[s].length) show[s] = st.hands[s].slice();
        this.oppShow = show;
        this._syncOpp();
        for (s = 0; s < this.n; s++) {
            this._seat[s].setTag(null);
            this._seat[s]._ptsKind = 'end';
            this._pdsPay(s, r.delta[s], this._pdsMult(r.left[s]));
        }
        this._syncSeats();
        this._pdsWinFx(r, function () {
            self.refreshCoins();
            self.scheduleOnce(function () {
                for (var k = 0; k < self.n; k++) self._seat[k].hidePts();
                self._resultPanel(r);
            }, 0.6);
        });
    };

    /**
     * YOU WIN! (chu vang Codex tren chum tia vang) / <TEN> WINS (chu vang Inter Black) giua vung + dong xu vang bay
     * theo cung cong tu vi cua TUNG nguoi thua ve vong avatar nguoi thang (mockup pd_outme). Xong goi `cb`.
     */
    M._pdsWinFx = function (r, cb) {
        var self = this, L = this._pdsFxLayer(), x = this.W / 2, y = 262, w = r.winner, i;
        var me = (w === 0), sw = this._seat[w];
        var after = CardProfile.coins(), before = after - (r.delta[0] | 0);
        var b = fx.burst(L, x, y, 1, me ? 1.5 : 1.15, 0.05, COL.win);
        fx.shock(L, x, y, 2, 1.8, 0.1, COL.win);
        fx.stars(L, x, y, 3, me ? 14 : 9, 220, 0.12, 0.5, COL.win);
        if (me) fx.confetti(L, x, this.H + 10, 3, 18, this.W * 0.8, this.H * 0.9, 0.2);
        snd(me ? 'win' : 'lose');
        var word = me ? (has('pds_w_youwin') ? img('pds_w_youwin', 0.92) : bigText('YOU WIN!', 52, COL.win))
                      : bigText(this.names[w] + ' WINS', 44, COL.win);
        if (!me) PDS.fit(word, 420);
        var t = slam(L, word, x, y + 8, 4, 1.9, 0.05);
        b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
        // dong xu: moi nguoi thua mot dong, so xu theo so tien (4..10)
        var last = 0.5, landed = false;
        for (i = 0; i < this.n; i++) {
            if (i === w || !(r.delta[i] < 0)) continue;
            var sv = this._seat[i];
            var n = Math.max(4, Math.min(10, Math.round(-r.delta[i] / Math.max(1, this.unit) / 2) + 3));
            var d0 = 0.45 + i * 0.12;
            var end = fx.coins(L, sv.payX, sv.payY, sw.ax, sw.ay, 3, n, 0.07, d0, function () {
                snd('coin');
                if (!landed) { landed = true; if (sw.avatar) fx.shake(sw.avatar, 2, 0); }
            }, 0.42);
            if (end > last) last = end;
            // minh thua: so vi dem LUI khi dong xu cua minh bat dau bay di
            if (i === 0) {
                this.scheduleOnce(function () {
                    if (!self.getParent()) return;
                    self._pdsWalletUp(before, after);
                    self._pdsHoldWallet(false);
                }, d0 + 0.1);
            }
        }
        if (me && r.delta[0] > 0) {
            // xu cua MINH bay ve vi goc tren phai, cham vi thi vi nay + so dem len
            this.scheduleOnce(function () {
                if (!self.getParent()) return;
                self._flyCoins(sw.ax, sw.ay, Math.min(10, 4 + Math.round(r.delta[0] / 60)), function () {
                    self._pdsWalletUp(before, after);
                    self._pdsHoldWallet(false);
                });
            }, Math.max(last, 1.2));
        }
        this.scheduleOnce(function () { if (self.getParent() && cb) cb(); }, Math.max(t, last + 0.4));
    };

    /* == bang ket van (mockup pd_result) ===================================== */

    // do tren pd_result (diem, so voi tam khung 443,3 / 243,6)
    var RES = { w: 555.6, h: 390, dy: -6.4, title: 182.3, hdr: 125.6, row0: 86.6, rowD: 43.3,
                cAv: -214.3, cName: -186.3, cLeft: -35.9, cLeftTag: -64.8, cTag: -3.3, cDelta: 96.1, cTot: 210.7,
                btnX2: -95.2, btnNext: -151.3, avD: 30 };

    /** Nut anh ket van (btn_x2 xanh co huy hieu video / btn_next chanh): chu tren anh, setLabel doi chu. */
    function resBtn(parent, key, label, x, y, cb, o) {
        o = o || {};
        var a = TonkUi.IMG[key], w = a.w * PX, h = a.h * PX;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        vis.addChild(img(key), 0);
        var lb = T(label, o.size || 24, { black: true, color: WHITE, outline: cc.color(16, 22, 30), outlineW: 1.3,
                                          shadowColor: SH, shDY: 2 });
        lb.setPosition(o.tx || 0, 1);
        vis.addChild(lb, 2);
        var mw = w - (o.pad || 40);
        node.setLabel = function (s) { lb.setString(s); lb.setScale(1); PDS.fit(lb, mw); };
        node.setLabel(label);
        node.lb = lb;
        node.vis = vis;
        PDS.touchIn(node, vis, w, h, cb, parent);
        node.setPosition(x, y);
        parent.addChild(node, 5);
        return node;
    }

    M._resultPanel = function (r) {
        var self = this, n = this.n, i;
        var over = (this.handInMatch >= PusoyDosDefs.HANDS_PER_MATCH);
        var closed = false, p;
        var goNext = function () {
            if (closed) return;
            closed = true;
            if (!TonkUi.gone(p.node)) p.close();
            self._resultOpen = false;
            if (over) { self._matchOverBig(); return; }
            self._nextHandWithAd();
        };
        p = PDS.popup(this, RES.w, RES.h, { dy: RES.dy, onBack: goNext, dim: 120 });
        var b = p.box;
        // tam tieu de chrome + YOU WIN! (chu Codex) / <TEN> WINS: nay vao ngay sau khung (luat 19)
        var hd = new cc.Node();
        hd.setPosition(0, RES.title);
        b.addChild(hd, 6);
        if (has('pds_res_title')) hd.addChild(img('pds_res_title'), 0);
        var head;
        if (r.winner === 0 && has('pds_w_youwin')) head = img('pds_w_youwin', 0.58);
        else {
            head = bigText(r.winner === 0 ? 'YOU WIN!' : this.names[r.winner] + ' WINS', 32, COL.win);
            PDS.fit(head, 300);
        }
        head.setPosition(0, 6);
        hd.addChild(head, 1);
        hd.setScale(0.3);
        hd.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
        if (r.winner === 0) fx.sweep(hd, 0, 6, 300, 60, 2, 0.5, COL.win);
        // tieu de cot
        var hdr = function (x, s) {
            var t = T(s, 13.5, { color: GREY, shadowColor: SH });
            t.setPosition(x, RES.hdr);
            b.addChild(t, 3);
        };
        hdr(RES.cName + 40, 'PLAYER'); hdr(RES.cLeft, 'CARDS LEFT'); hdr(RES.cDelta, 'WIN/LOSE'); hdr(RES.cTot, 'MATCH');
        var money = function (v) { return (v > 0 ? '+' : '') + PDS.commas(v); };
        var moneyCol = function (v) { return v > 0 ? COL.win : (v < 0 ? COL.pay : WHITE); };
        for (i = 0; i < n; i++) {
            var y = RES.row0 - i * RES.rowD;
            // moi hang mot node: truot vao tu trai lan luot, so tien dem len (luat 19)
            var row = rowIn(b, y, 0.25 + i * 0.09);
            var dl0 = 0.25 + i * 0.09;
            var hi = (i === r.winner);
            var rk = hi ? 'pds_res_row_hi' : 'pds_res_row';
            if (has(rk)) row.addChild(img(rk), 0);
            var av = TonkUi.icon(this._seat[i].avKey || 'avatar_me', RES.avD, RES.avD);
            av.setPosition(RES.cAv, 0);
            row.addChild(av, 1);
            row.addChild(ringAt(RES.cAv, 0, RES.avD + 6), 2);
            var nm = T(this.names[i], 16, { color: WHITE, shadowColor: SH, ax: 0 });
            nm.setPosition(RES.cName, 0);
            PDS.fit(nm, 120);
            row.addChild(nm, 2);
            var mult = this._pdsMult(r.left[i]);
            var tagged = (i !== r.winner && mult > 1 && has('pds_res_x' + mult));
            var cl = T('' + r.left[i], 19, { black: true, color: WHITE, shadowColor: SH });
            cl.setPosition(tagged ? RES.cLeftTag : RES.cLeft, 0);
            row.addChild(cl, 2);
            if (tagged) {
                // the 2 x / 3 x STAKE dap vao sau khi hang toi
                var tg = img('pds_res_x' + mult), ts = tg.getScale();
                tg.setPosition(RES.cTag, 0);
                tg.setScale(ts * 2.2);
                tg.setOpacity(0);
                row.addChild(tg, 2);
                tg.runAction(cc.sequence(cc.delayTime(dl0 + 0.28),
                    cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.22, ts).easing(cc.easeBackOut()))));
            }
            var dl = T(money(0), 19, { black: true, color: moneyCol(r.delta[i]), shadowColor: SH });
            dl.setPosition(RES.cDelta, 0);
            row.addChild(dl, 2);
            PDS.countUp(dl, 0, r.delta[i], 0.55, money, dl0 + 0.2);
            var prev = this.net[i] - r.delta[i];
            var tt = T(money(prev), 19, { black: true, color: moneyCol(this.net[i]), shadowColor: SH });
            tt.setPosition(RES.cTot, 0);
            row.addChild(tt, 2);
            PDS.countUp(tt, prev, this.net[i], 0.55, money, dl0 + 0.45);
            if (hi) fx.twinkle(row, 0, 0, 480, 30, 3, 0.25, 0, 0.3, dl0 + 0.4, COL.win);
        }
        var label = over ? 'RESULTS' : 'NEXT HAND';
        var hasX2 = r.delta[0] > 0;
        var tB = 0.25 + n * 0.09 + 0.2;
        var next = resBtn(b, 'pds_res_btn_next', label, 0, hasX2 ? RES.btnNext : (RES.btnNext + RES.btnX2) / 2, goNext,
                          { size: 25, pad: 60 });
        popIn(next, tB + 0.08);
        this._countdownButton(p.node, next, label, goNext);
        if (hasX2) popIn(this._pdsX2(p, b, r.delta[0]), tB);
    };

    /** Hang bang: node trong suot truot tu trai vao `y` sau `delay` s (cascade opacity). */
    function rowIn(parent, y, delay) {
        var row = new cc.Node();
        row.setCascadeOpacityEnabled(true);
        row.setPosition(-40, y);
        row.setOpacity(0);
        parent.addChild(row, 2);
        row.runAction(cc.sequence(cc.delayTime(delay), cc.spawn(cc.fadeIn(0.18), cc.moveTo(0.24, 0, y).easing(cc.easeSineOut()))));
        return row;
    }

    /** Nut nay vao (0,2 -> 1) sau `delay` s. */
    function popIn(node, delay) {
        var s0 = node.getScale();
        node.setScale(s0 * 0.2);
        node.runAction(cc.sequence(cc.delayTime(delay), cc.scaleTo(0.26, s0).easing(cc.easeBackOut())));
        return node;
    }

    /** Vong chrome nho (anh vong ghe tren) om avatar duong kinh `d` du. */
    function ringAt(x, y, d) {
        var rg = img('pds_tb_ring_t');
        rg.setScale(rg.getScale() * d / ((TonkUi.IMG.pds_tb_ring_t.w - 6) * PX * 0.82));
        rg.setPosition(x, y);
        return rg;
    }

    /**
     * x2 COIN (nut xanh co huy hieu video, mockup): giong CardAssets.doubleUp - bam = xem video (dung dem nguoc NEXT
     * HAND), xong thi cong them dung so vua thang, xu bay ve vi (PusoyDosSkyline.flyCoins) va vi dem len, nut tan.
     */
    M._pdsX2 = function (p, b, amount) {
        var self = this, busy = false, done = false, holder = p.node;
        var bt = resBtn(b, 'pds_res_btn_x2', 'x2 COIN', 0, RES.btnX2, function () {
            if (busy || done) return;
            busy = true;
            holder._cdHold = true;
            bt.setLabel('LOADING');
            CardAds.reward('pusoydos_x2', function (ok) {
                busy = false;
                if (TonkUi.gone(bt)) return;
                holder._cdHold = false;
                if (!ok) { bt.setLabel('NO VIDEO'); return; }
                done = true;
                var before = CardProfile.coins();
                CardProfile.addCoins(amount);
                self._pdsHoldWallet(true);
                bt.setLabel('+' + PDS.commas(amount));
                var wp = bt.getParent().convertToWorldSpace(bt.getPosition());
                var lp = self.convertToNodeSpace(wp);
                self._flyCoins(lp.x, lp.y, Math.min(10, 4 + Math.round(amount / 40)), function () {
                    self._pdsWalletUp(before, before + amount);
                    self._pdsHoldWallet(false);
                });
                bt.runAction(cc.sequence(cc.delayTime(0.6), cc.spawn(cc.scaleTo(0.18, 1.2), cc.fadeOut(0.18)), cc.removeSelf()));
            });
        }, { size: 24, tx: -22, pad: 110 });
        // nhip moi bam (video) - tren lop vis, khong dung toi scale cua nut (popIn)
        bt.vis.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.4), cc.scaleTo(0.12, 1.06), cc.scaleTo(0.14, 1))));
        return bt;
    };

    /* == VICTORY / DEFEAT cuoi tran (mockup pd_win_f / pd_lose_f) ============ */

    // Do tren mockup, so voi tam khung. VICTORY: khung 509 x 380 tam (443,3 / 226,8); DEFEAT: 549 x 309 tam (445,5 /
    // 237,8). Hang thang (Codex ip_win): hang 1 vien vang co huy hieu 1ST ve san; hang 2 = anh hang co huy hieu 2ND +
    // vong avatar ve san; hang 3 / 4 = cung anh do da xoa huy hieu (row_plain) + huy hieu 3RD / 4TH dat len.
    var WIN = { w: 509, h: 380, dy: -23.2, word: 203.2, champ: 139.5, champTxt: 110.2, row0: 72.7, rowD: 40.4,
                cRank: -140.0, cAv: -80.1, cName: -44.3, cVal: 167.7, plus: [44.3, -85.9], pile: [-122.1, -96.9],
                sub: [41.7, -111.1], btnY: -150.7, btnX: [-100.7, 109.7], btnW: [203.7, 185], avD: 29 };
    var LOSE = { w: 549, h: 309, dy: -12.2, word: 154.6, champ: 109.6, champName: 83.0, row0: 45.2, rowD: 32.2,
                 cRank: -161.9, cName: -1.1, cVal: 164.5, sub: -76.3, btnY: -114.5, btnX: [-108.7, 110.1], btnW: [200, 193] };

    M._matchOverPanel = function (o) {
        var self = this, n = o.names.length, i;
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
        rows.sort(function (a, b) {
            return (b.chips - a.chips) || (o.seat0LastOnTie ? (a.seat === 0) - (b.seat === 0) : 0) || a.seat - b.seat;
        });
        var champ = rows[0].seat, won = !!o.won, G = won ? WIN : LOSE;
        if (won && o.gain) {
            // _matchOverBig da cong thuong + refreshCoins: tra so vi ve truoc thuong, dem len khi xu bay toi
            this._pdsHoldWallet(true);
            if (this._coinLb) this._coinLb.setString('' + (CardProfile.coins() - o.gain));
        }
        var p = PDS.popup(this, G.w, G.h, { dy: G.dy, dim: 150 });
        var b = p.box;
        var RANK = ['1ST', '2ND', '3RD', '4TH'];
        if (won) {
            fx.burst(b, 0, G.word - 10, -1, 1.7, 0.1, COL.win);
            fx.confetti(p.node, this.W / 2, this.H + 10, 3, 26, this.W * 0.9, this.H, 0.25);
            fx.twinkle(b, 0, G.word, 360, 90, 8, 0.12, 0, 0.5, 0.4, COL.win);
            snd('fanfare');
        } else {
            // thua: vet sang bac quet qua chu DEFEAT, khong phao hoa
            fx.sweep(b, 0, G.word, 300, 70, 10, 0.5, cc.color(200, 210, 255));
            snd('lose');
        }
        var word = has(won ? 'pds_w_victory' : 'pds_w_defeat') ? img(won ? 'pds_w_victory' : 'pds_w_defeat')
                                                                : bigText(won ? 'VICTORY' : 'DEFEAT', 48, won ? COL.win : GREY);
        slam(b, word, 0, G.word, 9, 1e6, 0.1);
        // MATCH CHAMPION + ten nha vo dich (hien sau chu lon)
        var ch = new cc.Node();
        ch.setCascadeOpacityEnabled(true);
        ch.setOpacity(0);
        b.addChild(ch, 7);
        ch.runAction(cc.sequence(cc.delayTime(0.35), cc.fadeIn(0.2)));
        if (won) {
            if (has('pds_mo_champ')) PDS.put(ch, 'pds_mo_champ', 0, G.champ, 0);
            else {
                var ct = T('MATCH CHAMPION', 14, { black: true, color: WHITE, shadowColor: SH });
                ct.setPosition(0, G.champ);
                ch.addChild(ct, 1);
            }
            var crown = has('pds_mo_crown');
            var cn = T(o.names[champ], 26, { black: true, color: WHITE, shadowColor: SH, shDY: 2 });
            PDS.fit(cn, 260);
            var cw = cn.getContentSize().width * cn.getScale(), crW = crown ? TonkUi.IMG.pds_mo_crown.w * PX : 0;
            // vuong mien + ten can giua chung (mockup: vuong mien ngay truoc chu)
            var gap = crown ? 6 : 0, x0 = -(crW + gap + cw) / 2;
            cn.setPosition(x0 + crW + gap + cw / 2, G.champTxt);
            ch.addChild(cn, 1);
            if (crown) {
                var cr = PDS.put(ch, 'pds_mo_crown', x0 + crW / 2, G.champTxt + 1, 1);
                cr.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.6, -7).easing(cc.easeSineInOut()),
                                                          cc.rotateTo(0.6, 7).easing(cc.easeSineInOut()))));
            }
        } else {
            var ct2 = T('MATCH CHAMPION', 15, { black: true, color: WHITE, shadowColor: SH });
            ct2.setPosition(0, G.champ);
            ch.addChild(ct2, 1);
            var cn2 = T(o.names[champ], 28, { black: true, color: WHITE, shadowColor: SH, shDY: 2 });
            cn2.setPosition(0, G.champName);
            PDS.fit(cn2, 300);
            ch.addChild(cn2, 1);
        }
        var money = function (v) { return (v > 0 ? '+' : '') + PDS.commas(v); };
        for (i = 0; i < n; i++) {
            var rw = rows[i], y = G.row0 - i * G.rowD, s = rw.seat, dl0 = 0.45 + i * 0.1;
            var row = rowIn(b, y, dl0);
            var rk = won ? (i === 0 ? 'pds_mo_row_gold' : (i === 1 ? 'pds_mo_row' : 'pds_mo_row_plain'))
                         : (i === 0 ? 'pds_mo_lrow_gold' : (s === 0 ? 'pds_mo_lrow_white' : 'pds_mo_lrow'));
            var rowArt = has(rk);
            if (rowArt) row.addChild(img(rk), 0);
            else row.addChild(PDS.slice9('pds_ui_btn_dark', won ? 362 : 388, G.rowD - 6), 0);
            var rowCol = (i === 0) ? COL.win : WHITE;
            if (won) {
                // huy hieu: 1ST / 2ND ve san tren anh hang; 3RD / 4TH dat len hang row_plain
                var bk = 'pds_mo_r' + (i + 1);
                if (i >= 2 && has(bk)) PDS.put(row, bk, G.cRank, 0, 3);
                else if (!rowArt) {
                    var rt = T(RANK[i], 15.5, { black: true, color: rowCol, shadowColor: SH });
                    rt.setPosition(G.cRank, 0);
                    row.addChild(rt, 3);
                }
                var av = TonkUi.icon(this._seat[s].avKey || 'avatar_me', G.avD, G.avD);
                av.setPosition(G.cAv, 0);
                row.addChild(av, 1);
                // hang 2..4 co vong ve san tren anh; hang vang (1) va hang du phong can vong rieng
                if (i === 0 || !rowArt) row.addChild(ringAt(G.cAv, 0, G.avD + 4), 2);
            } else {
                var rt2 = T(RANK[i], 15.5, { black: true, color: rowCol, shadowColor: SH, ax: 0 });
                rt2.setPosition(G.cRank, 0);
                row.addChild(rt2, 3);
            }
            var nm = T(o.names[s], 16, { black: true, color: rowCol, shadowColor: SH, ax: won ? 0 : 0.5 });
            nm.setPosition(G.cName, 0);
            PDS.fit(nm, 130);
            row.addChild(nm, 3);
            var vl = T(money(0), 17, { black: true, color: rw.chips > 0 ? COL.win : WHITE, shadowColor: SH, ax: 1 });
            vl.setPosition(G.cVal, 0);
            row.addChild(vl, 3);
            PDS.countUp(vl, 0, rw.chips, 0.6, money, dl0 + 0.2);
            if (i === 0) fx.twinkle(row, 0, 0, won ? 340 : 380, 24, 4, 0.22, 0, 0.3, dl0 + 0.3, COL.win);
        }
        var tEnd = 0.45 + n * 0.1 + 0.45;
        if (won && o.gain) {
            // dong xu + "+120 COINS" nay ra sau hang cuoi, roi xu bay tu dong xu ve vi va vi dem len (luat 20)
            var gn = new cc.Node();
            gn.setCascadeOpacityEnabled(true);
            b.addChild(gn, 6);
            if (has('pds_mo_pile')) PDS.put(gn, 'pds_mo_pile', G.pile[0], G.pile[1], 0);
            if (has('pds_mo_plus') && o.gain === 120) PDS.put(gn, 'pds_mo_plus', G.plus[0], G.plus[1], 1);
            else {
                var gt = bigText('+' + PDS.commas(o.gain) + ' COINS', 30, COL.win);
                gt.setPosition(G.plus[0], G.plus[1]);
                PDS.fit(gt, 250);
                gn.addChild(gt, 1);
            }
            gn.setScale(0.2);
            gn.setOpacity(0);
            gn.runAction(cc.sequence(cc.delayTime(tEnd),
                cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
                cc.callFunc(function () {
                    if (TonkUi.gone(b)) return;
                    var wp = b.convertToWorldSpace(cc.p(G.pile[0], G.pile[1]));
                    var lp = self.convertToNodeSpace(wp);
                    var to = CardProfile.coins();
                    self._flyCoins(lp.x, lp.y, 8, function () {
                        self._pdsWalletUp(to - o.gain, to);
                        self._pdsHoldWallet(false);
                    });
                })));
            fx.twinkle(b, G.pile[0], G.pile[1], 80, 40, 7, 0.25, 0, 0.35, tEnd + 0.3, COL.win);
        }
        var sub = T(o.sub || '', won ? 13 : 12.5, { bold: true, color: GREY, shadowColor: SH });
        sub.setPosition(won ? G.sub[0] : 0, won ? G.sub[1] : G.sub);
        sub.setOpacity(0);
        b.addChild(sub, 6);
        sub.runAction(cc.sequence(cc.delayTime(tEnd + 0.1), cc.fadeIn(0.2)));
        var bts = o.buttons || [];
        for (i = 0; i < bts.length && i < 2; i++) {
            (function (bt, k) {
                var kind = (k === 0) ? 'lime' : 'dark';
                var nb = PDS.button(b, kind, bt.label, G.btnW[k], function () { p.close(); if (bt.cb) bt.cb(); }, { size: 22 });
                nb.setPosition(G.btnX[k], G.btnY);
                popIn(nb, tEnd + 0.15 + k * 0.08);
            })(bts[i], i);
        }
        p.node._onBack = function () { p.close(); if (bts[1] && bts[1].cb) bts[1].cb(); };
        return p.node;
    };

    /* == OUT OF COINS (mockup pd_broke) ====================================== */

    M._tgBroke = function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        var self = this;
        if (this._brokeOpen) return true;
        this._brokeOpen = true;
        CardProfile.flush();
        // do tren mockup pd_broke (vien neon 488 x 245 du, tam 444,4 / 242,5 -> khung 508 x 274)
        var p = PDS.popup(this, 508, 274, { title: 'OUT OF COINS', dy: -3.7, titleDY: -1.1, titleSize: 33 });
        if (p.title && p.title.lb) p.title.lb.setColor(cc.color(255, 96, 110));
        var b = p.box, art = has('pds_ui_case');
        if (art) {
            // vali rong: quang chanh tho sau vali + sao lap lanh, vali lac nhe (luat 19)
            var g = fx.burst(b, 0, 51, 2, 0.7, 0.15, COL.play);
            var cs = PDS.put(b, 'pds_ui_case', 0, 51, 3);
            cs.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.3), cc.rotateTo(0.08, -4), cc.rotateTo(0.12, 4),
                                                      cc.rotateTo(0.08, 0))));
            fx.twinkle(b, 0, 51, 160, 80, 4, 0.35, 0, 0.3, 0.3, COL.play);
        }
        var l1 = T('You need ' + need + ' coins to keep playing.', 25.5, { black: true, color: WHITE, shadowColor: SH });
        l1.setPosition(0, art ? -20 : 20);
        PDS.fit(l1, 470);
        b.addChild(l1, 4);
        var l2 = T(TgKit.brokeLine(), 18.8, { bold: true, color: GREY, shadowColor: SH });
        l2.setPosition(0, art ? -45.7 : -6);
        PDS.fit(l2, 470);
        b.addChild(l2, 4);
        var go = function () {
            p.close();
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        };
        var bt = PDS.button(b, 'dark', 'LOBBY', 219, go, { size: 28 });
        bt.setPosition(0, -89);
        popIn(bt, 0.3);
        p.node._onBack = go;
        return true;
    };
})();
