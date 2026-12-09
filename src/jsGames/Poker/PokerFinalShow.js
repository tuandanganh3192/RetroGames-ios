/**
 * Poker - PokerFinalShow.js - KHOANH KHAC + bang ket CHAMPIONSHIP FINAL TABLE (mockup pk_start / pk_hand / pk_showdown /
 * pk_allin / pk_bighand / pk_winpot / pk_botwin / pk_split / pk_result / pk_result_lose / pk_victory / pk_defeat /
 * pk_broke, anh duyet 04/11/2026).
 *
 * Them vao `PokerFinal.table` (PokerFinalTable.js tao bang; PokerTable.js tron vao luc dinh nghia lop, ban goc giu
 * ten `_pt<ten>`): START!, HAND n OF 6, ALL IN!, bo lon cua MINH (FLUSH / FULL HOUSE / FOUR OF A KIND / STRAIGHT
 * FLUSH), SHOWDOWN, YOU WIN! + dong chip tu POT ve nguoi thang (dealer gat tay), bot an pot (nhe hon), SPLIT POT,
 * bang ket van (thang / thua), VICTORY / DEFEAT cuoi tran, OUT OF COINS.
 *
 * Hieu ung xep lop tu bo anh sang Codex (fx/: burst ring star orb cardglow bolt confetti coin - PokerFinal.fx).
 * Anh chua co file thi bo qua lop do / dung chu thuong, khong loi. Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var PF = PokerFinal, PX = PF.PX, COL = PF.COL, fx = PF.fx;

    PF.add({
        // chu Codex (to pk_words / pk_words2), luu o x1,8; `m` = le quang
        pkf_w_start: { f: 'word/start.webp', w: 720, h: 316 },
        pkf_w_youwin: { f: 'word/youwin.webp', w: 686, h: 232 },
        pkf_w_victory: { f: 'word/victory.webp', w: 473, h: 156 },
        pkf_w_defeat: { f: 'word/defeat.webp', w: 539, h: 133 },
        pkf_w_allin: { f: 'word/allin.webp', w: 461, h: 168 },
        pkf_w_showdown: { f: 'word/showdown.webp', w: 432, h: 161 },
        pkf_w_flush: { f: 'word/flush.webp', w: 347, h: 252 },
        pkf_w_fullhouse: { f: 'word/fullhouse.webp', w: 386, h: 239 },
        pkf_w_fourkind: { f: 'word/fourkind.webp', w: 378, h: 236 },
        pkf_w_sflush: { f: 'word/sflush.webp', w: 390, h: 253 },
        pkf_w_splitpot: { f: 'word/splitpot.webp', w: 374, h: 98 },
        // bang ket van / VICTORY (Codex ip_result / ip_win)
        pkf_res_row: { f: 'res/row.webp', w: 832, h: 69, ins: [60, 0, 60, 0], m: [5, 3, 5, 3] },
        pkf_res_row_hi: { f: 'res/row_hi.webp', w: 834, h: 82, ins: [64, 0, 64, 0], m: [5, 4, 4, 3] },
        pkf_res_btn_x2: { f: 'res/btn_x2.webp', w: 389, h: 84, m: [4, 5, 4, 4] },
        pkf_res_rank1: { f: 'res/rank1.webp', w: 115, h: 70 },
        pkf_res_rank2: { f: 'res/rank2.webp', w: 113, h: 67 },
        pkf_res_rank3: { f: 'res/rank3.webp', w: 113, h: 67 },
        pkf_res_rank4: { f: 'res/rank4.webp', w: 112, h: 67 },
        pkf_res_coin: { f: 'res/coin_s.webp', w: 56, h: 54 },
        pkf_res_crown: { f: 'res/crown.webp', w: 60, h: 38 },
        pkf_res_pile: { f: 'res/pile.webp', w: 137, h: 97 }
    });

    var WHITE = cc.color(255, 255, 255), SH = cc.color(4, 10, 6), GOLD = COL.win;
    var HDR = cc.color(240, 214, 140);           // tieu de cot bang ket van (vang nhat)
    var LOSE = COL.lose;
    var BOLT = cc.color(255, 160, 40);          // tia set vang: cong cam hon vi cong sang (additive) tren ni xanh nga luc
    // bo lon cua MINH -> chu Codex (PokerEval.cat: 5 FLUSH, 6 FULL HOUSE, 7 QUADS, 8 STRAIGHT FLUSH)
    var BIG = { 5: 'pkf_w_flush', 6: 'pkf_w_fullhouse', 7: 'pkf_w_fourkind', 8: 'pkf_w_sflush' };
    var BIG_NAME = { 5: 'FLUSH', 6: 'FULL HOUSE', 7: 'FOUR OF A KIND', 8: 'STRAIGHT FLUSH' };

    function has(k) { var a = TonkUi.IMG[k] || PF.IMG[k]; return !!(a && PF.hasFile(a.f)); }
    function snd(name, i) { PF.snd(name, i); }
    function T(s, size, o) { return PF.text(s, size, o); }
    function img(k, s) { var sp = PF.img(k); if (s && s !== 1) sp.setScale(sp.getScale() * s); return sp; }
    function G0() { return PF.G_TABLE; }

    /** Chu "keo" khi chua co anh Codex: Inter Black + vien toi day. */
    function bigText(s, size, col, edge) {
        return T(s, size, { black: true, color: col, outline: edge || cc.color(30, 18, 0), outlineW: 2.2,
                            shadowColor: cc.color(0, 0, 0), shDY: 3 });
    }

    var M = PF.table = PF.table || {};

    /** Lop hieu ung tren ban (duoi popup): tao lan dau, don khi doi van. */
    M._pkFxLayer = function () {
        if (!this._pkFx || !this._pkFx.getParent()) {
            this._pkFx = new cc.Node();
            this.addChild(this._pkFx, CardTable.Z_HUD - 1);
        }
        return this._pkFx;
    };

    /**
     * Chu lon dap vao giua (x, y): to x2,4 -> 1 (nay), lac nhe, giu `hold` s roi tan. Tra thoi gian toi luc tan xong.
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

    // Vi tri khoanh khac (du, man 889; x theo giua man): START / HAND giua vung bai chung (pk_start / pk_hand), chu
    // trong van (SHOWDOWN, ALL IN!, bo lon, YOU WIN!, SPLIT POT) giua POT va hang bai chung (pk_showdown / pk_allin).
    var MO = { start: [444.5, 245.0], startK: 1.09, hand: [438.8, 228.0], handK: 1.35, handSize: 33,
               word: [441.3, 300.0], showK: 0.96, allinK: 0.94, bigK: 1.0, winK: 1.05, splitK: 1.0 };

    /* == START! + HAND n OF 6 ================================================ */

    /** START! (chu xanh ngoc Codex) dap giua ban tren chum tia vang + vong song + sao. */
    M._tgStartTitle = function (cb) {
        if (!has('pkf_w_start')) return TgKit.table._tgStartTitle.call(this, cb);
        var L = this._pkFxLayer(), x = this._pkX(MO.start[0]), y = MO.start[1];
        var b = fx.burst(L, x, y, 0, 1.3, 0.05, GOLD);
        fx.shock(L, x, y, 1, 1.6, 0.1, cc.color(120, 255, 170));
        fx.stars(L, x, y, 3, 12, 190, 0.12, 0.5, GOLD);
        fx.twinkle(L, x, y, 380, 140, 3, 0.12, 1.2, 0.35, 0.2, GOLD);
        snd('meld');
        if (this._dealer && this._dealer.react) this._dealer.react('smile');
        var t = slam(L, img('pkf_w_start', MO.startK), x, y, 4, 0.7, 0);
        b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
        this.scheduleOnce(function () { if (cb) cb(); }, t);
    };

    /**
     * HAND n OF 6: tam kinh den vien vang (anh tieu de popup, phong 1,35) + chu trang to no ra giua ban, giu 1 s, roi
     * BAY ve chu "n OF 6" cua bang HAND / BLINDS / ROUND goc trai duoi (nhu TgKit._tgHandIntro).
     */
    M._tgHandIntro = function (txt, cb) {
        // 05/11 (anh: "Slot Hand x of y trong chua dep, gen lai"): bien rieng Codex (kinh den vien vang, 2 dau bich - k_hud),
        // chu can GIUA long bien (giua 2 dau bich); thieu anh thi tam tieu de popup nhu cu
        var ban = has('pkf_tb_handban'), key = ban ? 'pkf_tb_handban' : 'pkf_ui_plaque';
        if (!has(key)) return TgKit.table._tgHandIntro.call(this, txt, cb);
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(this._pkX(MO.hand[0]), MO.hand[1]);
        this.addChild(node, CardTable.Z_HUD - 1);
        var vs = PF.visSize(key), K = ban ? 1 : MO.handK;
        var cap = ban ? PF.IMG.pkf_tb_handban.ins[0] * PX * PF.IMG.pkf_tb_handban.s : 35;   // be ngang 1 dau bich (du)
        var lb = T(txt, MO.handSize, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), shDY: 2 });
        PF.fit(lb, 300);
        var tw = lb.getContentSize().width * lb.getScaleX();
        var pw = Math.max(vs.w * K, tw + 2 * cap + 16);
        node.addChild(PF.frameSp(key, pw, vs.h * K), 0);
        lb.setPosition(0, ban ? 1.5 : 4.5);
        node.addChild(lb, 1);
        fx.sweep(node, 0, ban ? 1 : 4, pw - 2 * cap, ban ? 40 : 46, 2, 0.35, GOLD);
        node.setScale(0.2);
        node.setOpacity(0);
        var lp = this._tgPosIn ? this._tgPosIn(this._tgHandLbl) : null, out;
        if (lp) out = cc.spawn(cc.moveTo(0.45, lp.x + 10, lp.y).easing(cc.easeSineIn()), cc.scaleTo(0.45, 0.1), cc.fadeTo(0.45, 40));
        else out = cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
        snd('shuffle');
        node.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
            cc.delayTime(1.0), out,
            cc.callFunc(function () { node.removeFromParent(true); if (cb) cb(); })));
    };

    /* == khoanh khac trong van ================================================ */

    /**
     * ALL IN! (chu tim dien Codex + tia set tim hai ben + chop sang + rung POT), mot lan moi ghe moi van. Goi tu
     * PokerFinalTable._actTag khi the ghi "ALL IN".
     */
    M._pkAllIn = function (seat) {
        if (!this._pkAllInSeen) this._pkAllInSeen = {};
        if (this._pkAllInSeen[seat]) return;
        this._pkAllInSeen[seat] = true;
        var L = this._pkFxLayer(), x = this._pkX(MO.word[0]), y = MO.word[1], i;
        var P = COL.allin;
        fx.flash(L, this.W, this.H, 0, 70, 0.05, cc.color(200, 150, 255));
        var b = fx.burst(L, x, y, 1, 1.15, 0.05, P);
        fx.shock(L, x, y, 2, 1.7, 0.08, P);
        for (i = 0; i < 4; i++) {
            fx.bolt(L, x + (i % 2 ? 1 : -1) * (120 + (i >> 1) * 40), y + (i < 2 ? 18 : -14), 3, 0.5 + 0.08 * (i % 2),
                    (i % 2 ? 160 : -20) + i * 9, 0.1 + i * 0.07, P);
        }
        fx.stars(L, x, y, 3, 12, 200, 0.12, 0.5, P);
        // vong tim quanh avatar nguoi all-in (pk_allin: vong neon tim)
        var sv = this._seat[seat];
        if (sv) fx.shock(L, sv.ax, sv.ay, 2, 0.75, 0.15, P);
        if (this._potNode) fx.shake(this._potNode, 3, 0.2);
        // 04/11: tieng rieng s_allin (day ca chong chip + tieng dong tram ~0,95 s) thay fanfare; thieu file thi fanfare
        if (!PF.sfx('allin')) snd('fanfare');
        var t = has('pkf_w_allin') ? slam(L, img('pkf_w_allin', MO.allinK), x, y, 5, 0.75, 0.05)
                                   : slam(L, bigText('ALL IN!', 46, P, cc.color(40, 0, 70)), x, y, 5, 0.75, 0.05);
        b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
    };

    /**
     * Bo lon cua MINH vua thanh (lat flop / turn / river): FLUSH / FULL HOUSE / FOUR OF A KIND / STRAIGHT FLUSH - chu
     * vang Codex + chum tia + tia set vang + rung + fanfare (pk_bighand). Moi hang chi mot lan moi van (len hang moi thi
     * dap tiep).
     */
    M._pkBigCheck = function () {
        var st = this.state;
        if (!st || !st.hole || !st.hole[0] || st.folded[0] || (st.shown | 0) < 3) return;
        if (st.isHandOver && st.isHandOver()) return;
        var cat = PokerEval.cat(PokerState.best(st.hole[0].concat(st.board.slice(0, st.shown))));
        if (cat < 5 || cat <= (this._pkBigCat | 0)) return;
        this._pkBigCat = cat;
        var L = this._pkFxLayer(), x = this._pkX(MO.word[0]), y = MO.word[1], big = cat >= 7, i;
        fx.flash(L, this.W, this.H, 0, big ? 90 : 60, 0.1, cc.color(255, 236, 170));
        var b = fx.burst(L, x, y, 1, big ? 1.5 : 1.25, 0.1, GOLD);
        fx.shock(L, x, y, 2, big ? 2.1 : 1.7, 0.12, GOLD);
        fx.shock(L, x, y, 2, big ? 1.3 : 1.0, 0.3, WHITE);
        for (i = 0; i < (big ? 4 : 2); i++) {
            fx.bolt(L, x + (i % 2 ? 1 : -1) * (130 + (i >> 1) * 36), y + (i < 2 ? 30 : -30), 3, 0.5 + 0.1 * (i % 2),
                    (i % 2 ? 160 : -20) + i * 12, 0.15 + i * 0.08, BOLT);
        }
        fx.stars(L, x, y, 3, big ? 16 : 11, 230, 0.15, 0.55, GOLD);
        if (this._potNode) fx.shake(this._potNode, big ? 4 : 2.5, 0.14);
        snd('fanfare');
        var key = BIG[cat];
        var t = has(key) ? slam(L, img(key, MO.bigK), x, y, 5, 0.9, 0.08)
                         : slam(L, bigText(BIG_NAME[cat], 38, GOLD), x, y, 5, 0.9, 0.08);
        b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
    };

    // bo lon: kiem moi lan ve lai tay bai minh (la chung moi lat)
    var _syncHand0 = M._syncHand;
    M._syncHand = function (dur) {
        _syncHand0.call(this, dur);
        this._pkBigCheck();
    };

    // van moi: quen ALL IN da dap / hang bo lon da bao
    var _wipe0 = M._tgWipeBoard;
    M._tgWipeBoard = function () {
        this._pkAllInSeen = null;
        this._pkBigCat = 0;
        if (this._pkFx && this._pkFx.getParent()) this._pkFx.removeAllChildren(true);
        for (var i = 0; this._seat && i < this._seat.length; i++) { this._seat[i].setWinner(false); this._seat[i].setPay(0); }
        _wipe0.call(this);
    };

    /**
     * SHOWDOWN (chu Codex + chum tia trang vang) dap giua ban roi moi lat bai tung nguoi (ban goc). Khong ai lat
     * (moi nguoi kia bo) thi bo qua chu.
     */
    M._showdownFx = function (r, cb) {
        var self = this, any = false, s;
        if (r.showdown && r.shows) for (s = 0; s < this.n; s++) if (r.shows[s]) any = true;
        if (!any) { this._pt_showdownFx(r, cb); return; }
        var L = this._pkFxLayer(), x = this._pkX(MO.word[0]), y = MO.word[1];
        var b = fx.burst(L, x, y, 1, 1.05, 0.05, cc.color(255, 236, 190));
        fx.shock(L, x, y, 2, 1.5, 0.08, GOLD);
        fx.stars(L, x, y, 3, 9, 190, 0.1, 0.45, GOLD);
        snd('meld');
        if (this._dealer && this._dealer.react) this._dealer.react('wink');
        var t = has('pkf_w_showdown') ? slam(L, img('pkf_w_showdown', MO.showK), x, y, 5, 0.6, 0.05)
                                      : slam(L, bigText('SHOWDOWN', 40, WHITE), x, y, 5, 0.6, 0.05);
        b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
        this.scheduleOnce(function () {
            if (!self.state || !self.getParent()) return;
            self._pt_showdownFx(r, cb);
        }, t - 0.35);
    };

    /* == ket van ============================================================== */

    M._endHand = function () {
        var self = this, st = this.state, r = st.result, s;
        if (!r || this._resultOpen) return;
        this._resultOpen = true;
        cc.log('POKER: ket van, thang=' + r.winners.join('+') + ' coin=' + r.delta.join('/'));
        for (s = 0; s < this.n; s++) this.net[s] += r.delta[s];
        var stt = CardProfile.stats('poker');
        stt.played = (stt.played | 0) + 1;
        if (r.delta[0] > 0) stt.won = (stt.won | 0) + 1;
        stt.net = (stt.net | 0) + r.delta[0];
        if (r.delta[0] > (stt.bestPot | 0)) stt.bestPot = r.delta[0];
        CardProfile.touch();
        this._tgHandLive(false);
        // vi: cong / tru ngay, so tren vi GIU toi khi xu bay toi (_pkWinFx) roi moi dem (luat 20)
        if (r.delta[0]) {
            CardProfile.addCoins(r.delta[0]);
            this._pkHoldWallet(true);
            if (this._coinLb) this._coinLb.setString('' + (CardProfile.coins() - r.delta[0]));
        }
        this._showdownFx(r, function () {
            for (var ei = 1; ei < self.n; ei++) {
                if (r.delta[ei] > 0) self._emoBot(ei, 'win');
                else if (!st.folded[ei]) self._emoBot(ei, 'lose');
            }
            self._pkWinFx(r, function () {
                self._syncSeats();
                self.refreshCoins();
                self.scheduleOnce(function () {
                    if (!self.getParent()) return;
                    for (var k = 0; k < self.n; k++) { self._seat[k].hidePts(); self._seat[k].setWinner(false); }
                    self._resultPanel(r);
                }, 0.7);
            });
        });
    };

    /**
     * Tien ve tay nguoi thang (pk_winpot / pk_botwin / pk_split): dealer gat tay, DONG chip vang tu POT chay ve vong
     * avatar tung nguoi an (chia pot = nhieu dong), vong vang + ruy bang WINNER, vi +/- tren moi ghe co tien ra vao.
     * Minh an: YOU WIN! (chu Codex) + hoa giay + xu bay tiep ve vi; bot an: chi chum tia nho. Xong goi `cb`.
     */
    M._pkWinFx = function (r, cb) {
        var self = this, L = this._pkFxLayer(), i;
        var me = r.delta[0] > 0, split = r.winners.length > 1;
        var after = CardProfile.coins(), before = after - (r.delta[0] | 0);
        var p0 = this._potPile ? this._potPile.getPosition() : cc.p(this._pkX(G0().pile[0]), G0().pile[1]);
        if (this._dealer && this._dealer.pushPose) this._dealer.pushPose();
        // 04/11: dealer day POT -> s_chips_sweep MOT lan luc gat tay (chip do vao ~0,8 s trong file = luc dong chip dau
        // toi avatar 0,35 + 0,42..0,5 s); tieng 'coin' luc tung chip cham avatar giu nhu cu.
        PF.sfx('chips_sweep');
        var x = this._pkX(MO.word[0]), y = MO.word[1], t = 0.4, last = 0.4;
        if (split && has('pkf_w_splitpot')) {
            fx.burst(L, x, y, 1, 0.9, 0.05, GOLD).runAction(cc.sequence(cc.delayTime(1.6), cc.fadeOut(0.3), cc.removeSelf()));
            fx.stars(L, x, y, 3, 10, 180, 0.1, 0.45, GOLD);
            t = slam(L, img('pkf_w_splitpot', MO.splitK), x, y, 5, 1.1, 0.05);
            snd('meld');
        } else if (me) {
            var b = fx.burst(L, x, y, 1, 1.5, 0.05, GOLD);
            fx.shock(L, x, y, 2, 1.9, 0.1, GOLD);
            fx.stars(L, x, y, 3, 14, 230, 0.12, 0.55, GOLD);
            fx.confetti(L, this.W / 2, this.H + 10, 3, 22, this.W * 0.85, this.H * 0.95, 0.2);
            fx.twinkle(L, x, y, 420, 120, 3, 0.1, 1.8, 0.4, 0.2, GOLD);
            snd('win');
            var word = has('pkf_w_youwin') ? img('pkf_w_youwin', MO.winK) : bigText('YOU WIN!', 52, GOLD);
            t = slam(L, word, x, y, 4, 1.7, 0.05);
            b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
        } else {
            snd('lose');
        }
        // dong chip: pot -> tung nguoi an (so dong theo phan an)
        var potTotal = 0;
        for (i = 0; i < this.n; i++) potTotal += (r.won[i] | 0);
        for (i = 0; i < this.n; i++) {
            if (!(r.won[i] > 0)) continue;
            var sv = this._seat[i], isMe = (i === 0);
            var n = Math.max(6, Math.min(16, Math.round(6 + 10 * r.won[i] / Math.max(1, potTotal))));
            var d0 = 0.35 + (split ? i * 0.12 : 0);
            (function (svi, meRow) {
                var hit = false;
                var end = fx.coins(L, p0.x, p0.y, svi.ax, svi.ay, 3, n, 0.06, d0, function () {
                    snd('coin');
                    if (!hit) { hit = true; if (svi.avatar) fx.shake(svi.avatar, 2, 0); svi.setWinner(true); }
                }, meRow ? 0.5 : 0.42);
                if (end > last) last = end;
            })(sv, isMe);
            if (!split) {
                var gx = (sv.ax + p0.x) / 2, gy = (sv.ay + p0.y) / 2;
                if (!me) fx.burst(L, sv.ax, sv.ay, 0, 0.55, 0.5, GOLD).runAction(cc.sequence(cc.delayTime(1.6), cc.fadeOut(0.3), cc.removeSelf()));
                fx.twinkle(L, gx, gy, 140, 90, 3, 0.12, 1.0, 0.3, 0.4, GOLD);
            }
        }
        // POT can dan theo dong chip
        if (this._potPile) this._potPile.runAction(cc.sequence(cc.delayTime(0.5), cc.fadeOut(0.5)));
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._potShow(false);
            if (self._potPile) self._potPile.setOpacity(255);
        }, 1.1);
        // vi +/- tren ghe: nguoi an khi dong chip toi, nguoi mat ngay luc gat (tien do)
        for (i = 0; i < this.n; i++) {
            var dl = r.delta[i] | 0;
            if (!dl) continue;
            this._seat[i].setPay(dl, dl > 0 ? Math.max(0.6, last - 0.3) : 0.15);
        }
        // vi cua minh: thua thi dem LUI ngay khi vi do hien; an thi xu bay tu avatar len vi roi dem len
        if (r.delta[0] < 0) {
            this.scheduleOnce(function () {
                if (!self.getParent()) return;
                self._pkWalletUp(before, after);
                self._pkHoldWallet(false);
            }, 0.4);
        } else if (r.delta[0] > 0) {
            var sm = this._seat[0];
            this.scheduleOnce(function () {
                if (!self.getParent()) return;
                self._flyCoins(sm.ax, sm.ay, Math.min(10, 4 + Math.round(r.delta[0] / 60)), function () {
                    self._pkWalletUp(before, after);
                    self._pkHoldWallet(false);
                });
            }, Math.max(last + 0.1, 1.2));
        }
        this.scheduleOnce(function () { if (self.getParent() && cb) cb(); }, Math.max(t, last + 0.9));
    };

    /* == bang ket van (mockup pk_result thang / pk_result_lose thua) ============ */

    // Do tren mockup (du, so voi tam khung). Thang: tieu de vang, chi hang minh co vien (row_hi), x2 COIN + NEXT HAND.
    // Thua: tieu de "<TEN>" vang + " WINS THE POT" trang, MOI hang co vien mong (row), hang nguoi an row_hi.
    var RES = {
        win: { w: 529.3, h: 326, dy: -17.6, titleDY: -3.2, titleSize: 33, hdr: 117.5, hx: [-148.2, -31.2, 79.9, 183.3],
               rows: [79.5, 41.0, 6.3, -28.4], rowX: 1.5, rowW: 456, rowH: 35, frameAll: false,
               av: -191.1, avD: 30.6, name: -156.4, x2: [-0.9, -75.6], next: [-0.8, -124.2], nextW: 290.7, nextH: 49.8 },
        lose: { w: 543.2, h: 315.2, dy: -23.1, titleDY: 0.8, titleSize: 33, hdr: 104.9, hx: [-155.7, -25.8, 98.4, 198.5],
                rows: [68.4, 22.5, -21.2, -65.1], rowX: 0, rowW: 482, rowH: 38, frameAll: true,
                av: -203.7, avD: 34, name: -170.4, x2: [0, -82], next: [0.3, -117.2], nextW: 280.7, nextH: 48 }
    };

    /** Vong vang mong quanh avatar `d` du (fx ring nhuom vang, tinh). */
    function ringAt(x, y, d) {
        var rg = fx.additive(img('pkf_fx_ring'));
        rg.setColor(GOLD);
        rg.setScale(rg.getScale() * (d + 8) / (TonkUi.IMG.pkf_fx_ring.w * PX * 0.88));
        rg.setPosition(x, y);
        return rg;
    }

    /** Hang bang: node truot tu trai vao `y` sau `delay` s (cascade opacity). */
    function rowIn(parent, x, y, delay) {
        var row = new cc.Node();
        row.setCascadeOpacityEnabled(true);
        row.setPosition(x - 40, y);
        row.setOpacity(0);
        parent.addChild(row, 2);
        row.runAction(cc.sequence(cc.delayTime(delay), cc.spawn(cc.fadeIn(0.18), cc.moveTo(0.24, x, y).easing(cc.easeSineOut()))));
        return row;
    }

    /** Nut nay vao (0,2 -> 1) sau `delay` s. */
    function popIn(node, delay) {
        var s0 = node.getScale();
        node.setScale(s0 * 0.2);
        node.runAction(cc.sequence(cc.delayTime(delay), cc.scaleTo(0.26, s0).easing(cc.easeBackOut())));
        return node;
    }

    M._resultPanel = function (r) {
        var self = this, st = this.state, n = this.n, i;
        var over = (this.handInMatch >= PokerDefs.HANDS_PER_MATCH);
        var meWin = r.delta[0] > 0, G = meWin ? RES.win : RES.lose;
        var closed = false, p;
        var goNext = function () {
            if (closed) return;
            closed = true;
            if (!TonkUi.gone(p.node)) p.close();
            self._resultOpen = false;
            if (over) { self._matchOverBig(); return; }
            self._nextHandWithAd();
        };
        var w = r.winners, solo = (w.length === 1);
        var head = solo ? (w[0] === 0 ? 'YOU WIN THE POT' : this.names[w[0]] + ' WINS THE POT') : this._potSplitWord(r);
        p = PF.popup(this, G.w, G.h, { dy: G.dy, onBack: goNext, title: head, titleDY: G.titleDY, titleSize: G.titleSize });
        var b = p.box;
        if (p.title && p.title.lb) {
            if (meWin || !solo) p.title.lb.setColor(GOLD);
            else {
                // "<TEN>" vang + " WINS THE POT" trang (pk_result_lose): hai nhan ghep giua tam
                // 05/11 (anh: "<ten bot> win the POT thi ten va chu win dang bi sat vao nhau"): label TTF tren may bo khoang
                // trang cuoi khi do rong -> khong dua vao dau cach; ten va "WINS THE POT" cach nhau gap = 0,28 co chu (~1 dau cach)
                var tl = p.title.lb, nm = this.names[w[0]], gap = G.titleSize * 0.28;
                tl.setString(nm);
                tl.setColor(GOLD);
                var t2 = T('WINS THE POT', G.titleSize, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), shDY: 2 });
                p.title.addChild(t2, 1);
                p.title.setString(nm + ' WINS THE POT');     // tam tieu de dung co cho ca dong
                tl.setString(nm);
                var wa = tl.getContentSize().width, wb = t2.getContentSize().width, tot = wa + gap + wb;
                tl.setPosition(-tot / 2 + wa / 2, tl.getPositionY());
                t2.setPosition(tot / 2 - wb / 2, tl.getPositionY());
            }
            var hd = p.title, s0 = hd.getScale();
            hd.setScale(s0 * 0.3);
            hd.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, s0).easing(cc.easeBackOut())));
            if (meWin) fx.sweep(hd, 0, 4, 300, 60, 3, 0.5, GOLD);
        }
        var hdr = function (x, s) {
            var t = T(s, 13, { black: true, color: meWin ? HDR : WHITE, shadowColor: SH });
            t.setPosition(x, G.hdr);
            b.addChild(t, 3);
        };
        hdr(G.hx[0], 'PLAYER'); hdr(G.hx[1], 'HAND'); hdr(G.hx[2], 'WIN/LOSE'); hdr(G.hx[3], 'MATCH');
        var money = function (v) { return (v > 0 ? '+' : '') + PF.commas(v); };
        var moneyCol = function (v) { return v > 0 ? GOLD : (v < 0 ? LOSE : WHITE); };
        for (i = 0; i < n; i++) {
            var y = G.rows[i], dl0 = 0.25 + i * 0.09;
            var row = rowIn(b, G.rowX, y, dl0);
            var hi = meWin ? (i === 0) : (solo ? i === w[0] : r.won[i] > 0);
            if (hi && has('pkf_res_row_hi')) row.addChild(PF.frameSp('pkf_res_row_hi', G.rowW + 4, G.rowH + 4), 0);
            else if (G.frameAll && has('pkf_res_row')) row.addChild(PF.frameSp('pkf_res_row', G.rowW, G.rowH), 0);
            var ax = G.av - G.rowX;
            var av = TonkUi.icon(this._seat[i].avKey || 'avatar_me', G.avD, G.avD);
            av.setPosition(ax, 0);
            if (st.folded[i] && !(r.won[i] > 0)) av.setColor(cc.color(150, 152, 158));
            row.addChild(av, 1);
            row.addChild(ringAt(ax, 0, G.avD), 2);
            var nm2 = T(this.names[i], 17, { black: true, color: WHITE, shadowColor: SH, ax: 0 });
            nm2.setPosition(G.name - G.rowX, 0);
            PF.fit(nm2, 90);
            row.addChild(nm2, 2);
            var hand = st.folded[i] ? 'FOLDED' : (r.shows && r.shows[i] ? r.shows[i].name : 'NOT SHOWN');
            var hn = T(hand, 15.5, { black: true, color: WHITE, shadowColor: SH });
            hn.setPosition(G.hx[1] - G.rowX, 0);
            PF.fit(hn, 120);
            row.addChild(hn, 2);
            var dlt = T(money(0), 20, { black: true, color: moneyCol(r.delta[i]), shadowColor: SH });
            dlt.setPosition(G.hx[2] - G.rowX, 0);
            row.addChild(dlt, 2);
            PF.countUp(dlt, 0, r.delta[i], 0.55, money, dl0 + 0.2);
            var prev = this.net[i] - r.delta[i];
            var tt = T(money(prev), 20, { black: true, color: moneyCol(this.net[i]), shadowColor: SH });
            tt.setPosition(G.hx[3] - G.rowX, 0);
            row.addChild(tt, 2);
            PF.countUp(tt, prev, this.net[i], 0.55, money, dl0 + 0.45);
            if (hi) fx.twinkle(row, 0, 0, G.rowW, 26, 3, 0.25, 0, 0.3, dl0 + 0.4, GOLD);
        }
        var label = over ? 'RESULTS' : 'NEXT HAND';
        var tB = 0.25 + n * 0.09 + 0.2;
        var next = PF.button(b, 'green_l', label, G.nextW, goNext, { h: G.nextH, size: 27 });
        next.setPosition(G.next[0], G.next[1]);
        popIn(next, tB + 0.08);
        this._countdownButton(p.node, next, label, goNext);
        if (meWin) popIn(this._pkX2(p, b, r.delta[0], G), tB);
    };

    /**
     * x2 COIN (nut xanh co huy hieu video, pk_result): bam = xem video (dung dem nguoc NEXT HAND), xong cong them dung
     * so vua an, xu bay ve vi, vi dem len, nut tan.
     */
    M._pkX2 = function (p, b, amount, G) {
        var self = this, busy = false, done = false, holder = p.node;
        var vs = PF.visSize('pkf_res_btn_x2'), k = 0.92;
        var bt = PF.pill(b, has('pkf_res_btn_x2') ? 'pkf_res_btn_x2' : 'pkf_ui_btn_blue', 'x2 COIN', vs.w * k, vs.h * k, function () {
            if (busy || done) return;
            busy = true;
            holder._cdHold = true;
            bt.setLabel('LOADING');
            CardAds.reward('poker_x2', function (ok) {
                busy = false;
                if (TonkUi.gone(bt)) return;
                holder._cdHold = false;
                if (!ok) { bt.setLabel('NO VIDEO'); return; }
                done = true;
                var before = CardProfile.coins();
                CardProfile.addCoins(amount);
                self._pkHoldWallet(true);
                bt.setLabel('+' + PF.commas(amount));
                var wp = bt.getParent().convertToWorldSpace(bt.getPosition());
                var lp = self.convertToNodeSpace(wp);
                self._flyCoins(lp.x, lp.y, Math.min(10, 4 + Math.round(amount / 40)), function () {
                    self._pkWalletUp(before, before + amount);
                    self._pkHoldWallet(false);
                });
                bt.runAction(cc.sequence(cc.delayTime(0.6), cc.spawn(cc.scaleTo(0.18, 1.2), cc.fadeOut(0.18)), cc.removeSelf()));
            });
        }, { size: 21, black: true, color: WHITE, shadowColor: cc.color(0, 10, 40), tx: 18, maxW: vs.w * k - 90, z: 5 });
        bt.setPosition(G.x2[0], G.x2[1]);
        bt.vis.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.4), cc.scaleTo(0.12, 1.06), cc.scaleTo(0.14, 1))));
        return bt;
    };

    /* == VICTORY / DEFEAT cuoi tran (mockup pk_victory / pk_defeat) ============== */

    // Do tren mockup (du, so voi tam khung).
    var WIN = { w: 534.5, h: 377, dy: -12.7, word: [-3.4, 210.0], wordK: 1.22, champ: 158.9, champSize: 15.5,
                crown: [-0.3, 141.3], champName: 120.2, champNameSize: 37,
                rows: [80.7, 40.2, 1.4, -36.8], rowX: -0.9, rowW: 415, rowH: 33.9,
                medal: -156.8, medalK: 0.9, av: -86.3, avD: 36, name: -44.0, coin: 106.8, coinK: 0.88, val: 128.9,
                plus: [42.1, -77.5], plusSize: 30, pile: [-116.6, -87.7], sub: [37.2, -102.9], subSize: 11.5,
                btnY: -141.7, btnX: [-92.3, 103.5], btnW: [192.7, 170.7], btnH: 42.2 };
    var DEF = { w: 506.1, h: 326, dy: -12.4, plaque: [-0.4, 163.4], plaqueW: 304, plaqueH: 74, wordK: 0.91,
                champ: 105.2, champSize: 17.5, champName: 76.9, champNameSize: 29,
                rows: [41.6, 11.2, -19.8, -50.1], rowX: -0.4, rowW: 381, rowH: 28,
                rank: -159.1, name: -60.3, val: 161.9, sub: -78.3, subSize: 12.5,
                btnY: -118.8, btnX: [-99.1, 104.8], btnW: [194.5, 182], btnH: 45.9 };

    M._matchOverPanel = function (o) {
        var self = this, n = o.names.length, i;
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
        rows.sort(function (a, b) {
            return (b.chips - a.chips) || (o.seat0LastOnTie ? (a.seat === 0) - (b.seat === 0) : 0) || a.seat - b.seat;
        });
        var champ = rows[0].seat, won = !!o.won, G = won ? WIN : DEF;
        if (won && o.gain) {
            // _matchOverBig da cong thuong + refreshCoins: giu so vi truoc thuong, dem len khi xu bay toi
            this._pkHoldWallet(true);
            if (this._coinLb) this._coinLb.setString('' + (CardProfile.coins() - o.gain));
        }
        var p = PF.popup(this, G.w, G.h, { dy: G.dy, dim: 160 });
        var b = p.box;
        var RANK = ['1ST', '2ND', '3RD', '4TH'];
        if (this._dealer && this._dealer.react) this._dealer.react(won ? 'smile' : 'nod');
        if (won) {
            fx.burst(b, G.word[0], G.word[1] - 10, -1, 1.7, 0.1, GOLD);
            fx.confetti(p.node, this.W / 2, this.H + 10, 3, 28, this.W * 0.9, this.H, 0.25);
            fx.twinkle(b, G.word[0], G.word[1], 380, 90, 8, 0.12, 0, 0.5, 0.4, GOLD);
            snd('fanfare');
            var word = has('pkf_w_victory') ? img('pkf_w_victory', G.wordK) : bigText('VICTORY', 48, GOLD);
            slam(b, word, G.word[0], G.word[1], 9, 1e6, 0.1);
        } else {
            // DEFEAT bac tren tam kinh den vien vang (pk_defeat), vet sang bac quet qua, khong phao hoa
            var pq = new cc.Node();
            pq.setPosition(G.plaque[0], G.plaque[1]);
            b.addChild(pq, 8);
            if (has('pkf_ui_plaque')) pq.addChild(PF.frameSp('pkf_ui_plaque', G.plaqueW, G.plaqueH), 0);
            var dw = has('pkf_w_defeat') ? img('pkf_w_defeat', G.wordK) : bigText('DEFEAT', 44, cc.color(210, 214, 224));
            slam(pq, dw, 0, 3, 1, 1e6, 0.1);
            fx.sweep(pq, 0, 3, 260, 60, 3, 0.55, cc.color(210, 220, 255));
            pq.setScale(0.4);
            pq.runAction(cc.scaleTo(0.3, 1).easing(cc.easeBackOut()));
            snd('lose');
        }
        // MATCH CHAMPION + ten nha vo dich (hien sau chu lon)
        var ch = new cc.Node();
        ch.setCascadeOpacityEnabled(true);
        ch.setOpacity(0);
        b.addChild(ch, 7);
        ch.runAction(cc.sequence(cc.delayTime(0.35), cc.fadeIn(0.2)));
        var ct = T('MATCH CHAMPION', G.champSize, { black: true, color: GOLD, shadowColor: SH });
        ct.setPosition(0, G.champ);
        ch.addChild(ct, 1);
        if (won && has('pkf_res_crown')) {
            var cr = PF.put(ch, 'pkf_res_crown', G.crown[0], G.crown[1], 1);
            cr.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.6, -7).easing(cc.easeSineInOut()),
                                                      cc.rotateTo(0.6, 7).easing(cc.easeSineInOut()))));
        }
        var cn = T(o.names[champ], G.champNameSize, { black: true, color: WHITE, shadowColor: SH, shDY: 2 });
        cn.setPosition(0, G.champName);
        PF.fit(cn, 300);
        ch.addChild(cn, 1);
        var money = function (v) { return (v > 0 ? '+' : '') + PF.commas(v); };
        for (i = 0; i < n; i++) {
            var rw = rows[i], y = G.rows[i], s = rw.seat, dl0 = 0.45 + i * 0.1;
            var row = rowIn(b, G.rowX, y, dl0);
            var top = (i === 0), mine = (s === 0);
            var rk = top ? 'pkf_res_row_hi' : 'pkf_res_row';
            if (has(rk)) {
                var rs = PF.frameSp(rk, G.rowW + (top ? 6 : 0), G.rowH + (top ? 4 : 0));
                if (!won && !top && !mine) rs.setOpacity(150);      // pk_defeat: hang 3 / 4 vien toi hon
                row.addChild(rs, 0);
            }
            var rowCol = (!won && top) ? GOLD : WHITE;
            if (won) {
                var mk = 'pkf_res_rank' + (i + 1);
                if (has(mk)) { var md = PF.put(row, mk, G.medal - G.rowX, 0, 3); md.setScale(md.getScale() * G.medalK); }
                else {
                    var rt = T(RANK[i], 15.5, { black: true, color: GOLD, shadowColor: SH });
                    rt.setPosition(G.medal - G.rowX, 0);
                    row.addChild(rt, 3);
                }
                var av = TonkUi.icon(this._seat[s].avKey || 'avatar_me', G.avD, G.avD);
                av.setPosition(G.av - G.rowX, 0);
                row.addChild(av, 1);
                row.addChild(ringAt(G.av - G.rowX, 0, G.avD), 2);
                var nm = T(o.names[s], 18, { black: true, color: rowCol, shadowColor: SH, ax: 0 });
                nm.setPosition(G.name - G.rowX, 0);
                PF.fit(nm, 120);
                row.addChild(nm, 3);
                if (has('pkf_res_coin')) { var ci = PF.put(row, 'pkf_res_coin', G.coin - G.rowX, 0, 3); ci.setScale(ci.getScale() * G.coinK); }
                var vl = T(money(0), 20, { black: true, color: GOLD, shadowColor: SH, ax: 0 });
                vl.setPosition(G.val - G.rowX, 0);
                row.addChild(vl, 3);
                PF.countUp(vl, 0, rw.chips, 0.6, money, dl0 + 0.2);
            } else {
                var rt2 = T(RANK[i], 16, { black: true, color: rowCol, shadowColor: SH, ax: 0 });
                rt2.setPosition(G.rank - G.rowX, 0);
                row.addChild(rt2, 3);
                var nm3 = T(o.names[s], 16, { black: true, color: rowCol, shadowColor: SH, ax: 0 });
                nm3.setPosition(G.name - G.rowX, 0);
                PF.fit(nm3, 130);
                row.addChild(nm3, 3);
                var vl2 = T(money(0), 16, { black: true, color: rw.chips > 0 ? GOLD : WHITE, shadowColor: SH, ax: 1 });
                vl2.setPosition(G.val - G.rowX, 0);
                row.addChild(vl2, 3);
                PF.countUp(vl2, 0, rw.chips, 0.6, money, dl0 + 0.2);
            }
            if (top) fx.twinkle(row, 0, 0, G.rowW - 20, 24, 4, 0.22, 0, 0.3, dl0 + 0.3, GOLD);
        }
        var tEnd = 0.45 + n * 0.1 + 0.45;
        if (won && o.gain) {
            // dong xu + "+120 COINS" nay ra sau hang cuoi, roi xu bay tu dong xu ve vi va vi dem len (luat 20)
            var gn = new cc.Node();
            gn.setCascadeOpacityEnabled(true);
            b.addChild(gn, 6);
            if (has('pkf_res_pile')) PF.put(gn, 'pkf_res_pile', G.pile[0], G.pile[1], 0);
            var gt = T('+' + PF.commas(o.gain) + ' COINS', G.plusSize, { black: true, color: GOLD,
                                                                        outline: cc.color(60, 30, 0), outlineW: 1.6,
                                                                        shadowColor: cc.color(0, 0, 0), shDY: 2 });
            gt.setPosition(G.plus[0], G.plus[1]);
            PF.fit(gt, 250);
            gn.addChild(gt, 1);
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
                        self._pkWalletUp(to - o.gain, to);
                        self._pkHoldWallet(false);
                    });
                })));
            fx.twinkle(b, G.pile[0], G.pile[1], 80, 40, 7, 0.25, 0, 0.35, tEnd + 0.3, GOLD);
        }
        var sub = T(o.sub || '', G.subSize, { black: true, color: GOLD, shadowColor: SH });
        sub.setPosition(won ? G.sub[0] : 0, won ? G.sub[1] : G.sub);
        sub.setOpacity(0);
        b.addChild(sub, 6);
        sub.runAction(cc.sequence(cc.delayTime(tEnd + 0.1), cc.fadeIn(0.2)));
        var bts = o.buttons || [];
        for (i = 0; i < bts.length && i < 2; i++) {
            (function (bt, k) {
                var nb = PF.button(b, k === 0 ? 'green' : 'dark', bt.label, G.btnW[k], function () { p.close(); if (bt.cb) bt.cb(); },
                                   { h: G.btnH, size: 23 });
                nb.setPosition(G.btnX[k], G.btnY);
                popIn(nb, tEnd + 0.15 + k * 0.08);
            })(bts[i], i);
        }
        p.node._onBack = function () { p.close(); if (bts[1] && bts[1].cb) bts[1].cb(); };
        return p.node;
    };

    /* == OUT OF COINS (mockup pk_broke) ======================================== */

    var BRK = { w: 459.3, h: 244, dy: -22.3, case: [-0.5, 40.2], l1: -20.9, l1Size: 20, l2: -45.3, l2Size: 17,
                btn: [-0.3, -83.9], btnW: 184.5, btnSize: 27 };

    M._tgBroke = function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        var self = this;
        if (this._brokeOpen) return true;
        this._brokeOpen = true;
        CardProfile.flush();
        var go = function () {
            p.close();
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        };
        var p = PF.popup(this, BRK.w, BRK.h, { title: 'OUT OF COINS', dy: BRK.dy });
        if (p.title && p.title.lb) p.title.lb.setColor(cc.color(255, 88, 100));
        var b = p.box, art = has('pkf_ui_case');
        if (art) {
            // va li rong: quang xanh tho sau va li + sao lap lanh, va li lac nhe (luat 19)
            fx.burst(b, BRK.case[0], BRK.case[1], 2, 0.7, 0.15, cc.color(120, 255, 170));
            var cs = PF.put(b, 'pkf_ui_case', BRK.case[0], BRK.case[1], 3), s0 = cs.getScale();
            cs.setScale(s0 * 0.4);
            cs.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.3, s0).easing(cc.easeBackOut()), cc.callFunc(function () {
                cs.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.3), cc.rotateTo(0.08, -4), cc.rotateTo(0.12, 4),
                                                          cc.rotateTo(0.08, 0))));
            })));
            fx.twinkle(b, BRK.case[0], BRK.case[1], 180, 80, 4, 0.35, 0, 0.3, 0.3, cc.color(160, 255, 190));
        }
        var l1 = T('You need ' + need + ' coins to keep playing.', BRK.l1Size, { black: true, color: WHITE, shadowColor: SH });
        l1.setPosition(0, art ? BRK.l1 : 20);
        PF.fit(l1, BRK.w - 70);
        b.addChild(l1, 4);
        var l2 = T(TgKit.brokeLine(), BRK.l2Size, { black: true, color: GOLD, shadowColor: SH });
        l2.setPosition(0, art ? BRK.l2 : -6);
        PF.fit(l2, BRK.w - 90);
        b.addChild(l2, 4);
        var bt = PF.button(b, 'dark', 'LOBBY', BRK.btnW, go, { size: BRK.btnSize });
        bt.setPosition(BRK.btn[0], BRK.btn[1]);
        popIn(bt, 0.3);
        p.node._onBack = go;
        return true;
    };
})();
