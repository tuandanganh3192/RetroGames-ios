/**
 * Spades - SpadesReunionShow.js - khoanh khac + bang ket FAMILY REUNION (mockup sp_start / sp_hand_f / sp_nil /
 * sp_blindnil / sp_set_f / sp_bags / sp_result / sp_result_set / sp_win / sp_lose / sp_broke, anh duyet 04/11/2026).
 *
 * Them vao `SpadesReunion.table` (bang ghi de SpadesTable):
 *   - START! (chu Codex) dap giua ban; HAND n tren dai ruy bang xanh roi bay ve o HAND cua bang thong tin;
 *   - cuoi van, TRUOC bang ket: NIL MADE / BLIND NIL MADE (tim), SET! (do), 10 BAGS PENALTY (cam) - luat 16, moi
 *     khoanh khac xep lop: chum tia mau + vong song + chu Codex dap vao + dai chu nho ben duoi + sao / hoa giay / xu;
 *   - bang ket van hai cot US / THEM (luat 19: hang vao lan luot, so dem len), x2 COIN (video), NEXT HAND dem nguoc;
 *   - VICTORY / DEFEAT cuoi tran (huy chuong 1ST / 2ND, vuong mien, xu bay ve vi - luat 20);
 *   - OUT OF COINS (gio picnic).
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var SDR = SpadesReunion, PX = SDR.PX, COL = SDR.COL, fx = SDR.fx;

    SDR.add({
        // chu Codex (kit/k_words1..4, cut/man_words.json)
        sdr_w_nil: { f: 'word/nil_made.webp', w: 758, h: 274 },
        sdr_w_blind: { f: 'word/blind_made.webp', w: 694, h: 396 },
        sdr_w_set: { f: 'word/set.webp', w: 709, h: 260 },
        sdr_w_bags: { f: 'word/bags10.webp', w: 565, h: 353 },
        sdr_w_victory: { f: 'word/victory.webp', w: 496, h: 238 },
        sdr_w_defeat: { f: 'word/defeat.webp', w: 550, h: 215 },
        sdr_w_start: { f: 'word/start.webp', w: 589, h: 346 },
        sdr_w_yourbid: { f: 'word/yourbid.webp', w: 496, h: 300 },
        sdr_w_ribbon: { f: 'word/ribbon.webp', w: 548, h: 186 },
        // bang ket (Codex ip_result / ip_win)
        sdr_res_hdr_us: { f: 'show/hdr_us.webp', w: 300, h: 50, ins: [30, 0, 30, 0] },
        sdr_res_hdr_them: { f: 'show/hdr_them.webp', w: 300, h: 50, ins: [30, 0, 30, 0] },
        // the cot ket van CO SAN bang ten doi o dinh (Codex ip_result)
        sdr_res_card_us: { f: 'show/card_us.webp', w: 455, h: 425 },
        sdr_res_card_them: { f: 'show/card_them.webp', w: 454, h: 426 },
        sdr_res_coins: { f: 'show/coins.webp', w: 114, h: 102 },
        // hang VICTORY / DEFEAT. 09/11 (anh: "Popup defeat: 2 hang bi cheo ..., huy hieu hang 2 bi de ben duoi"): anh cu
        // (row_gold / row_silver cat tu mockup ip_win) VE NGHIENG (mep tren tut 25 px tren 600 px), huy chuong 2ND bi cat
        // dinh (o mockup no nam duoi day ruy bang 1ST), row_gold dinh manh vien bac hang duoi. Ve lai Codex rs0911/rankkit:
        // bang hang THANG (vien vang / bac, vach chia navy o `div` px) 9-slice ngang + huy chuong 1ST / 2ND RIENG (z tren hang)
        sdr_mo_plate_gold: { f: 'show/rank_gold.webp', w: 735, h: 107, ins: [56, 0, 56, 0], div: 537 },
        sdr_mo_plate_silver: { f: 'show/rank_silver.webp', w: 736, h: 107, ins: [56, 0, 56, 0], div: 537.5 },
        sdr_mo_r1: { f: 'show/medal_1.webp', w: 100, h: 128 },
        sdr_mo_r2: { f: 'show/medal_2.webp', w: 101, h: 128 },
        sdr_mo_crown: { f: 'show/crown.webp', w: 63, h: 53 },
        // Codex k_misc: dai cam bong (chu "-100" duoi 10 BAGS PENALTY - sp_bags), mui ten tim GIVE (sp_give)
        sdr_tag_pill_orange: { f: 'tag/pill_orange.webp', w: 482, h: 134, ins: [70, 0, 70, 0] },
        sdr_fx_give_arrow: { f: 'fx/give_arrow.webp', w: 582, h: 113 },
        sdr_mo_pile: { f: 'show/pile.webp', w: 139, h: 109 },
        sdr_ui_basket: { f: 'ui/basket.webp', w: 371, h: 179 },
        sdr_ui_gauge: { f: 'ui/gauge.webp', w: 258, h: 164 }
    });

    var WHITE = cc.color(255, 255, 255), SH = cc.color(8, 12, 30), NAVY = COL.navy;
    var GREEN_T = cc.color(28, 160, 72), RED_T = cc.color(222, 40, 40), ORANGE_T = cc.color(236, 128, 20);
    var PURPLE_T = cc.color(128, 70, 230);

    function has(k) { var a = TonkUi.IMG[k]; return !!(a && SDR.hasFile(a.f)); }
    function snd(name, i) { SDR.snd(name, i); }
    // 09/11: node chu (TonkUi.text = cc.Node + cac nhan con) mac dinh KHONG cascade do mo -> chu khong mo / hien theo hang
    // cha (rowIn, ten doi vo dich, "+120 COINS", sub) va setOpacity(0) + fadeIn tren chinh no vo tac dung: mo VICTORY /
    // DEFEAT thi ten + "0 PTS" hien NGAY, lo lung tren cho trong 0,45 s truoc khi bang hang truot vao; dong luat bang ket
    // van hien cung luc thay vi lan luot (luat 19). Bat cascade cho moi chu cua file nay.
    function T(s, size, o) { var t = SDR.text(s, size, o); t.setCascadeOpacityEnabled(true); return t; }
    function img(k, s) { var sp = SDR.img(k); if (s && s !== 1) sp.setScale(sp.getScale() * s); return sp; }
    function G0() { return SDR.G_TABLE; }

    /** Chu "keo" khi chua co anh Codex: Fredoka Bold + vien day. */
    function bigText(s, size, col, edge) {
        return T(s, size, { color: col, outline: edge || cc.color(14, 20, 60), outlineW: 2.4,
                            shadowColor: cc.color(0, 0, 0), shDY: 3 });
    }

    var M = SDR.table = SDR.table || {};

    /** Lop hieu ung tren ban (duoi popup): tao lan dau, don khi doi van. */
    M._sdrFxLayer = function () {
        if (!this._sdrFx || !this._sdrFx.getParent()) {
            this._sdrFx = new cc.Node();
            this.addChild(this._sdrFx, CardTable.Z_HUD - 1);
        }
        return this._sdrFx;
    };

    /** Chu lon dap vao (x, y): to x2,4 -> 1 (nay), lac nhe, giu `hold` s roi tan. Tra thoi gian toi luc tan xong. */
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

    /**
     * 09/11 vong 5 (khoanh khac cuoi van): chu BUNG ra tu x0,3 (vuot dich easeBackOut toi ~1,07), lac nhe, giu `hold` s roi tan
     * (to them 5 %). Thay slam (x2,4 -> 1, tan x1,25) cho khoanh khac: luc dap / luc tan chu to hon ban 1,25 - 2,4 lan, de
     * bang ten / avatar / the BID-WON 4 ghe. Tra thoi gian toi luc tan xong.
     */
    function pop(parent, node, x, y, z, hold, delay) {
        var host = new cc.Node();
        host.setCascadeOpacityEnabled(true);
        host.setPosition(x, y);
        parent.addChild(host, z);
        host.addChild(node);
        host.setScale(0.3);
        host.setOpacity(0);
        // 09/11 vong 6: giu lau hon (MO.hold) -> chu "tho" nhe 1 -> 1,03 -> 1 trong luc giu cho khoi dung hinh
        host.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())),
            cc.rotateTo(0.05, -3), cc.rotateTo(0.09, 2.5), cc.rotateTo(0.07, 0),
            cc.scaleTo(hold * 0.5, 1.03).easing(cc.easeSineInOut()), cc.scaleTo(hold * 0.5, 1).easing(cc.easeSineInOut()),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 1.05)),
            cc.removeSelf()));
        return (delay || 0) + 0.3 + 0.21 + hold + 0.25;
    }

    /* == START! + HAND n ===================================================== */

    /** START! (chu xanh Codex) dap giua ban tren chum tia vang + vong song + sao. */
    M._tgStartTitle = function (cb) {
        var self = this, L = this._sdrFxLayer(), x = this._sdrX(G0().emblem[0]), y = G0().emblem[1];
        if (!has('sdr_w_start')) return TgKit.table._tgStartTitle.call(this, cb);
        var b = fx.burst(L, x, y, 0, 1.25, 0.05, COL.win);
        fx.shock(L, x, y, 1, 1.5, 0.1, COL.us);
        fx.stars(L, x, y, 3, 10, 170, 0.12, 0.45, COL.win);
        snd('meld');
        var t = slam(L, img('sdr_w_start'), x, y, 4, 0.7, 0);
        b.runAction(cc.sequence(cc.delayTime(t - 0.3), cc.fadeOut(0.3), cc.removeSelf()));
        this.scheduleOnce(function () { if (cb) cb(); }, t);
    };

    /**
     * HAND n (mockup sp_hand_f): dai ruy bang xanh vien vang (Codex) + chu trang no ra giua ban, giu 1 s, roi BAY ve o
     * HAND cua bang thong tin cot trai (nhu TgKit._tgHandIntro). Xao bai trong luc nay (chia chay sau).
     */
    M._tgHandIntro = function (txt, cb) {
        var self = this;
        if (!has('sdr_w_ribbon')) return TgKit.table._tgHandIntro.call(this, txt, cb);
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        // mockup sp_hand_f: tam dai (445, 267), rong ~284 du nhin thay
        node.setPosition(this._sdrX(G0().emblem[0]), 267);
        this.addChild(node, CardTable.Z_HUD - 1);
        var rib = img('sdr_w_ribbon');
        rib.setScale(rib.getScale() * 0.95);
        node.addChild(rib, 0);
        var lb = T(('' + txt).replace(/ OF \d+$/, ''), 40, { color: WHITE, outline: cc.color(16, 24, 50), outlineW: 2,
                                                             shadowColor: SH, shDY: 3 });
        // 06/11 (anh: "Text hand x dau moi hand bi lech chua vao giua slot"): mat dai giua hai chi vang = y 255..303 (tam 279,
        // do tren anh) - chu cu tam 273 thap 6 du -> +12. 06/11 lan 4 (anh: "sua roi nhung van hoi thap 1 chut chut"): do
        // lai tren harness - mat dai giua hai chi vang (cot +-90 px) tam 62,5 px, chu hoa tam 65,5 px -> thap 1,7 du -> +13,5
        lb.setPosition(0, 13.5);
        SDR.fit(lb, 220);
        node.addChild(lb, 1);
        // 06/11: vet sang tren chinh dai ruy bang (fx.shine) thay qua cau loe ra ngoai
        var shn = new cc.Node();
        node.addChild(shn, 2);
        shn.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () {
            fx.shine(shn, 'sdr_w_ribbon', 0, { k: 0.95, n: 9, bw: 30, t: 0.8, op: 120 });
        })));
        node.setScale(0.2);
        node.setOpacity(0);
        var lp = this._tgPosIn(this._tgHandLbl), out;
        if (lp) out = cc.spawn(cc.moveTo(0.45, lp.x - 20, lp.y).easing(cc.easeSineIn()), cc.scaleTo(0.45, 0.12), cc.fadeTo(0.45, 40));
        else out = cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
        snd('shuffle');
        if (this._emblem) this._emblem.setVisible(false);
        node.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
            cc.delayTime(1.0), out,
            cc.callFunc(function () { node.removeFromParent(true); if (cb) cb(); })));
    };

    /* == khoanh khac cuoi van (luat 16) ======================================= */

    /**
     * Danh sach khoanh khac cua van vua xong, doi minh truoc: NIL MADE / BLIND NIL MADE, SET!, 10 BAGS PENALTY.
     * Moi muc { word, cap, col, kind }.
     */
    M._sdrMoments = function () {
        var det = this.state && this.state.lastHand, out = [], t, j;
        if (!det || !det.rows) return out;
        for (t = 0; t < 2; t++) {
            var rows = det.rows[t] || [];
            for (j = 0; j < rows.length; j++) {
                var r = rows[j];
                if (r.k === 'nil') out.push({ kind: r.blind ? 'blind' : 'nil', word: r.blind ? 'sdr_w_blind' : 'sdr_w_nil',
                                              cap: this._rowText(r), col: COL.nil, txt: r.blind ? 'BLIND NIL MADE' : 'NIL MADE',
                                              seat: r.seat, v: r.v });
                else if (r.k === 'set') out.push({ kind: 'set', word: 'sdr_w_set', cap: this._rowText(r), col: COL.set, txt: 'SET!' });
                else if (r.k === 'bagPenalty') out.push({ kind: 'bags', word: 'sdr_w_bags', cap: '-' + SpadesState.BAG_PENALTY,
                                                          col: COL.bags, txt: '10 BAGS PENALTY', team: t });
            }
        }
        return out.slice(0, 2);
    };

    // tam chu lon `wy` (co anh x `k`), dai chu nho tam `cy` cao `ch` co chu `cs`, rong toi thieu `cw` (mockup sp_nil / sp_blindnil
    // / sp_set_f / sp_bags). 09/11 vong 5 (coordinator, anh "ok" de xuat "thu nho chu hoac ha vao giua ban"): chu Codex rong
    // 391-417 du dap tu x2,4 + tan x1,25 + nam tren hang o la (y 230..330) -> de ten YOU / TERRENCE cua hang o, bang thong tin,
    // vong avatar, the BID-WON dong doi (do tung khung: harness shots_mo0911 + mo_check.py). Nay: hang o lui het luc het van
    // (_endFx), chu BUNG (pop, toi da x1,07 + lac 3 do + rung 7 du o SET!) trong vung trong giua ban o 889: x 229..662 (bang
    // thong tin <= 209, diem ghe phai >= 671), y <= 350 (the BID-WON dong doi tu 364); 1111 rong hon.
    // 09/11 vong 6 (anh: "Ket van hien Set, win blind nill,.. nen delay them, gio hoi nhanh"): `hold` (chu lon + dai chu phu +
    // pill canh ghe + quang / tia / sao cung keo theo) 1,15 -> 2,15 s; moi khoanh khac 1,96 -> 2,96 s, hai khoanh khac lien
    // nhau cong 2 s truoc bang ket.
    var MO = { nil: { k: 0.94, wy: 268, cy: 169, ch: 43, cs: 30, cw: 313 }, blind: { k: 0.8, wy: 255, cy: 142, ch: 40, cs: 24, cw: 296 },
               set: { k: 0.96, wy: 270, cy: 168, ch: 52, cs: 32, cw: 348 }, bags: { k: 0.84, wy: 262, cy: 145, ch: 60, cs: 44, cw: 203 },
               capMax: 360, hold: 2.15 };
    // pill +100 / +200 (NIL) va -100 (10 BAGS) canh ghe: lech tu TAM vong avatar theo phia ghe (seat 0 minh / 1 phai / 2 tren /
    // 3 trai). Cu: tren-trai vong (de vong 14 du) / duoi bang ten (de the BID-WON 5 du). Nay ngoai vong, tranh dia D, nut emoji,
    // bang ten va pill diem van (G.ptsOff); `meBags` = -100 cua minh ngang the BID-WON (ben phai).
    var MOPT = { side: ['me', 'right', 'top', 'left'], me: [110, 34], right: [-96, 20], top: [-101, 0], left: [99, 20],
                 meBags: [110, -54] };

    /** Vi tri pill canh ghe `seat` (bags: -100 cua minh dat ngang the BID-WON). */
    M._sdrMoPillXY = function (seat, bags) {
        var sv = this._seat[seat], k = MOPT.side[seat] || 'me', o = (bags && k === 'me') ? MOPT.meBags : MOPT[k];
        return cc.p(sv.ax + o[0], sv.ay + o[1]);
    };

    /** Mot khoanh khac giua ban; tra so giay. */
    M._sdrMoment = function (m, delay) {
        var mo = MO[m.kind] || MO.nil;
        var L = this._sdrFxLayer(), x = this._sdrX(G0().emblem[0]), y = mo.wy, self = this;
        var hold = MO.hold, z = 4;
        var host = new cc.Node();
        L.addChild(host, z);
        host.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () {
            // quang mau trum giua ban (mockup sp_nil / sp_set_f / sp_bags: ca ban nhuom mau khoanh khac)
            // tron THUONG (khong cong): cong mau tim / cam len ni xanh thanh quang trang nhat (soi 04/11 tren nen that)
            var orb = (m.kind === 'set') ? fx.additive(img('sdr_fx_orb')) : img('sdr_fx_orb');
            // SET! (mockup sp_set_f): ban VAN xanh, chi tia vang + hoa giay - quang am vang nhe, khong nhuom do ca ban
            orb.setColor(m.kind === 'set' ? COL.win : m.col);
            orb.setPosition(x, y);
            var os = 520 / TonkUi.IMG.sdr_fx_orb.w;
            orb.setScale(os * 0.3);
            orb.setOpacity(0);
            host.addChild(orb, -1);
            orb.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.2, m.kind === 'set' ? 120 : 190), cc.scaleTo(0.3, os).easing(cc.easeSineOut())),
                                      cc.delayTime(hold + 0.2), cc.fadeOut(0.35), cc.removeSelf()));
            var b = fx.burst(host, x, y, 0, m.kind === 'set' ? 1.4 : 1.6, 0, m.kind === 'set' ? COL.win : m.col);
            // chum tia SANG ro tren ni xanh (mockup: tia loe sau chu) - tron cong
            var bk = b.getChildren();
            for (var bi = 0; bi < bk.length; bi++) fx.additive(bk[bi]);
            // diem thuong canh avatar nguoi giu NIL (mockup sp_nil "+100" tim)
            if (m.seat !== undefined && self._seat && self._seat[m.seat] && m.v) {
                var sv = self._seat[m.seat], pl = new cc.Node();
                pl.setCascadeOpacityEnabled(true);
                var pt = T((m.v > 0 ? '+' : '') + m.v, 22, { color: WHITE, shadowColor: cc.color(30, 0, 60) });
                if (has('sdr_tag_pt_purple')) pl.addChild(SDR.slice9k('sdr_tag_pt_purple', pt.getContentSize().width + 30, 30), 0);
                pl.addChild(pt, 1);
                pl.setPosition(self._sdrMoPillXY(m.seat, false));
                pl.setScale(0.2);
                host.addChild(pl, 7);
                pl.runAction(cc.sequence(cc.delayTime(0.4), cc.scaleTo(0.2, 1).easing(cc.easeBackOut()), cc.delayTime(hold + 0.4),
                                         cc.fadeOut(0.3), cc.removeSelf()));
            }
            b.runAction(cc.sequence(cc.delayTime(hold + 0.35), cc.fadeOut(0.3), cc.removeSelf()));
            fx.shock(host, x, y, 1, 1.8, 0.05, m.col);
            fx.stars(host, x, y, 3, 12, 220, 0.12, 0.5, m.kind === 'set' ? WHITE : m.col);
            fx.twinkle(host, x, y, 420, 200, 3, 0.12, hold + 0.3, 0.5, 0.2, WHITE);
            if (m.kind === 'set') {
                fx.flash(host, self.W, self.H, 0, 70, 0.1, cc.color(255, 120, 90));
                fx.shake(self._sdrFxLayer(), 7, 0.2);
                fx.confetti(host, x, self.H + 10, 2, 18, 520, self.H, 0.15);
                if (!SDR.sfx('set')) snd('lose');
            } else if (m.kind === 'bags') {
                fx.coins(host, x, y + 30, x, y - 160, 5, 10, 0.05, 0.25, null, 0.55);
                // mockup sp_bags: "-100" do duoi bang ten hai ghe cua doi bi phat
                if (m.team !== undefined && self._seat) {
                    for (var si = 0; si < 4; si++) {
                        if ((si & 1) !== m.team || !self._seat[si] || !self._seat[si].g) continue;
                        var bp = new cc.Node(), bt = T(m.cap, 18, { color: WHITE, shadowColor: cc.color(60, 0, 0) });
                        bp.setCascadeOpacityEnabled(true);
                        if (has('sdr_tag_pt_red')) bp.addChild(SDR.slice9k('sdr_tag_pt_red', Math.max(60, bt.getContentSize().width + 26), 28), 0);
                        bp.addChild(bt, 1);
                        bp.setPosition(self._sdrMoPillXY(si, true));
                        bp.setScale(0.2);
                        host.addChild(bp, 7);
                        bp.runAction(cc.sequence(cc.delayTime(0.35), cc.scaleTo(0.2, 1).easing(cc.easeBackOut()), cc.delayTime(hold + 0.4),
                                                 cc.fadeOut(0.3), cc.removeSelf()));
                    }
                }
                if (!SDR.sfx('bags')) snd('lose');
            } else {
                fx.confetti(host, x, self.H + 10, 2, 22, 520, self.H, 0.1);
                // mockup sp_blindnil: hai dong xu vang cuon cung hai ben chu
                if (m.kind === 'blind') {
                    fx.coins(host, x - 40, y + 60, x - 245, y - 80, 3, 8, 0.12, 0.15, null, 0.5);
                    fx.coins(host, x + 40, y + 60, x + 245, y - 80, 3, 8, 0.12, 0.2, null, 0.5);
                }
                if (!SDR.sfx('nil')) snd('fanfare');
            }
            var word = has(m.word) ? img(m.word) : bigText(m.txt, 60, m.col, WHITE);
            word.setScale(word.getScale() * (mo.k || 1));
            pop(host, word, x, y, 5, hold, 0);
            // dai chu nho ben duoi (mockup: "NIL MADE (GLORIA)" / "SET! BID 6, TOOK 4" / "-100")
            var capK = (m.kind === 'set') ? 'sdr_tag_pt_red' : (m.kind === 'bags' ? 'sdr_tag_pill_orange' : 'sdr_tag_pt_purple');
            var cap = new cc.Node();
            cap.setCascadeOpacityEnabled(true);
            var ct = T(m.cap, mo.cs, { color: WHITE, shadowColor: cc.color(0, 0, 0) });
            SDR.fit(ct, MO.capMax);
            var cw = Math.max(mo.cw, ct.getContentSize().width * ct.getScaleX() + 48);
            // dai cam co quang ~4 du moi phia trong anh -> cao them cho than dai dung mo.ch; dau bo dung ti le (slice9k)
            if (has(capK)) cap.addChild(SDR.slice9k(capK, cw + (m.kind === 'bags' ? 8 : 0), mo.ch + (m.kind === 'bags' ? 8 : 0)), 0);
            ct.setPositionY(1);
            cap.addChild(ct, 1);
            cap.setPosition(x, mo.cy);
            cap.setScale(0.2);
            cap.setOpacity(0);
            host.addChild(cap, 6);
            cap.runAction(cc.sequence(cc.delayTime(0.3), cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.22, 1).easing(cc.easeBackOut())),
                                      cc.delayTime(hold - 0.1), cc.fadeOut(0.25), cc.removeSelf()));
        }), cc.delayTime(hold + 1.2), cc.removeSelf()));
        return 0.3 + 0.21 + hold + 0.3;
    };

    /**
     * 09/11 vong 5: het van - hang o la (trong, vong cuoi da gom) mo dan 0,2 s roi an, nhuong giua ban cho khoanh khac (cu: chu
     * khoanh khac de ten YOU / TERRENCE cua hang o). Goi ngay luc het van (_handEnd), xong truoc khi khoanh khac dau tien bung
     * (_endFx sau 0,8 s); chia xong van sau _tgHandLive(true) tra do mo + bat lai.
     */
    M._sdrSlotsOut = function () {
        var sn = this._sdrSlotN;
        if (!sn || !sn.isVisible() || sn._sdrOut) return;
        sn._sdrOut = true;
        sn.stopAllActions();
        sn.runAction(cc.sequence(cc.fadeOut(0.2), cc.hide(), cc.callFunc(function () { sn._sdrOut = false; })));
    };
    M._handEnd = function () {
        if (!this._resultOpen && this.state && this.state.lastHand) this._sdrSlotsOut();
        return this._pt_handEnd();
    };

    /**
     * Cuoi van (SpadesTable._handEnd -> _endFx): khoanh khac (neu co) roi bang ket. Khong co khoanh khac thi nhip ngan
     * thang / thua nhu TgKit.
     */
    M._endFx = function (win, cb) {
        var ms = this._sdrMoments(), t = 0, i, self = this;
        // mockup sp_nil / sp_set_f / sp_bags: het van tay trong -> an GIVE / PLAY / HINT (PEEK, SORT giu); chia van sau hien lai
        // (09/11 vong 2: co `_sdrRowEnd` -> _sdrBtnRow giu ca hang an toi khi chia xong van sau, _syncButtons khong bat lai)
        this._sdrRowEnd = true;
        if (this._sdrBtnRow) this._sdrBtnRow();
        else if (this._btns) {
            var bk = ['give', 'play', 'hint'];
            for (i = 0; i < bk.length; i++) if (this._btns[bk[i]]) this._btns[bk[i]].setVisible(false);
        }
        // dong chu duoi huy hieu cung lui (mockup khong co) - _setTurnLine lan sau bat lai
        if (this._lbTurn) this._lbTurn.setVisible(false);
        if (this._lbTurnName) this._lbTurnName.setVisible(false);
        this._sdrSlotsOut();
        if (!ms.length) return TgKit.table._endFx.call(this, win, cb);
        for (i = 0; i < ms.length; i++) t += this._sdrMoment(ms[i], t);
        this.scheduleOnce(function () { if (self.getParent() && cb) cb(); }, t + 0.1);
    };

    /* == bang ket van (mockup sp_result / sp_result_set) ======================= */

    // do tren mockup (diem, so voi tam THAN khung 444,5 / 234,8): than 540 x 444; hai the cot tam x -/+131, rong 255;
    // bang ten doi y +158,7; avatar y +115,9 (d 50); dong luat y +66,1, buoc 26,6; diem doi y 0,2 (to 46); TOTAL y -36,8;
    // xu y -81,5; x2 COIN y -126; NEXT HAND y -175,8
    // 09/11 (anh: "Bang tong ket cuoi van 1 so thanh phan bi de len nhau, chinh lai cho hop li (dac biet truong hop blind nil)"):
    // colX 126 -> 129 (hai the cham vien nhau 0,8 du); TOTAL -36,8 -> -40; xu -81,5 -> -83,5 co 0,76 (xu to 54 du de len
    // day the 5 du + sat nut x2). Vung dong luat + so diem: xem RL / resLayout.
    var RES = { w: 540, h: 444, dy: -15.2, colX: 129, cardY: 56.4, cardW: 249.4, cardH: 232.6, hdr: 160.2, av: 115.9, avD: 50,
                avDX: 31, tot: -40, coin: -83.5, coinK: 0.76, x2: -126, next: -175.8 };
    // Dong luat MOI doi toi 6 (MADE / SET, BAGS, NIL / BLIND NIL tung nguoi, 10 BAGS PENALTY). Bo cuc cu CO DINH 3 dong
    // (66,1 buoc 23,6; so diem to tam 0,2): dong 3 (BLIND NIL MADE ...) nam duoi so diem, dong 5+ bi bo (j < 4). Nay chia
    // vung tu duoi vong avatar (`top`) toi tren dong TOTAL (`bot`) theo so dong NHIEU NHAT cua hai cot (hai cot cung hang):
    // RL.n[n] = [co chu dong, buoc dong, co so diem]; khe con lai chia 1/4 tren - 1/2 giua - 1/4 duoi. 5+ dong: avatar 42.
    // Do (harness shots_rs0911 + rs_check.py): moi dong cach so diem >= 5 du, khong dong nao bi bo.
    var RL = { top: 84.5, bot: -29.8, cap: 0.644,
               n: [null, [16, 23.6, 46], [16, 23.6, 46], [16, 22, 42], [15, 19.5, 36], [14, 17.5, 32], [13, 16, 30]] };

    /** Bo cuc cot ket van cho `n` dong: { size, step, dsize, y0 (tam dong dau), dy (tam so diem), avD, avY }. */
    function resLayout(n) {
        n = Math.max(1, Math.min(6, n));
        var k = RL.n[n], avD = RES.avD, avY = RES.av, top = RL.top;
        if (n >= 5) { avD = 42; avY = RES.av + 4; top = avY - avD * 1.13 / 2 - 3.5; }
        var hr = RL.cap * k[0], capD = RL.cap * k[2] + 4;
        var free = Math.max(0, top - RL.bot - ((n - 1) * k[1] + hr) - capD);
        return { size: k[0], step: k[1], dsize: k[2], y0: top - free * 0.25 - hr / 2, dy: RL.bot + free * 0.25 + capD / 2,
                 avD: avD, avY: avY };
    }

    /** Hang node truot tu duoi len vao `y` sau `delay` s (cascade opacity). */
    function rowIn(parent, x, y, delay) {
        var row = new cc.Node();
        row.setCascadeOpacityEnabled(true);
        row.setPosition(x, y - 18);
        row.setOpacity(0);
        parent.addChild(row, 4);
        row.runAction(cc.sequence(cc.delayTime(delay), cc.spawn(cc.fadeIn(0.18), cc.moveTo(0.24, x, y).easing(cc.easeSineOut()))));
        return row;
    }

    /** Nut nay vao (0,2 -> 1) sau `delay` s. */
    function popIn(node, delay) {
        var s0 = node.getScale();
        node.setScale(s0 * 0.2);
        // 09/11: AN toi luc nay (truoc: nut / dong xu nam san o co 0,2 = cham nho lo giua popup trong luc cho)
        node.setVisible(false);
        node.runAction(cc.sequence(cc.delayTime(delay), cc.show(), cc.scaleTo(0.26, s0).easing(cc.easeBackOut())));
        return node;
    }

    /** Vong avatar (anh vong ghe) om avatar duong kinh `d` du. */
    function ringAt(team, x, y, d) {
        var key = 'sdr_tb_ring_' + team;
        if (!has(key)) return new cc.Node();
        var rg = img(key);
        rg.setScale(rg.getScale() * d * 1.13 / TonkUi.IMG[key].ringV);
        rg.setPosition(x, y);
        return rg;
    }

    /** Mau dong luat (luat 17): MADE xanh la, SET / NIL FAILED do, BAGS cam, NIL MADE tim. */
    function rowCol(r) {
        if (r.k === 'made') return GREEN_T;
        if (r.k === 'set' || r.k === 'nilFail') return RED_T;
        if (r.k === 'bag' || r.k === 'bagPenalty') return ORANGE_T;
        if (r.k === 'nil') return PURPLE_T;
        return NAVY;
    }

    M._resultPanel = function (det, coins) {
        var self = this, st = this.state, i, j;
        var over = (st.phase === 'MATCH_END');
        var closed = false, p;
        var goNext = function () {
            if (closed) return;
            closed = true;
            if (!TonkUi.gone(p.node)) p.close();
            self._resultOpen = false;
            if (st.phase === 'MATCH_END') { self._matchEnd(); return; }
            self._tgNextHand(function () { self._newHand(); });
        };
        p = SDR.popup(this, RES.w, RES.h, { dy: RES.dy, onBack: goNext, dim: 120,
                                            title: 'HAND ' + st.handNo, titleSize: 38 });
        var b = p.box;
        var heads = ['US - YOU & ' + this.names[2], 'THEM - ' + this.names[1] + ' & ' + this.names[3]];
        var teams = ['us', 'them'];
        var seatsOf = [[0, 2], [1, 3]];
        var RLy = resLayout(Math.max((det.rows[0] || []).length, (det.rows[1] || []).length));
        for (i = 0; i < 2; i++) {
            var cx = (i ? 1 : -1) * RES.colX, dl0 = 0.2 + i * 0.12;
            var card = rowIn(b, cx, 0, dl0);
            if (has('sdr_res_card_' + teams[i])) {
                var cs = img('sdr_res_card_' + teams[i]), ca = TonkUi.IMG['sdr_res_card_' + teams[i]];
                cs.setScaleX(cs.getScaleX() * RES.cardW / ((ca.w - 6) * PX));
                cs.setScaleY(cs.getScaleY() * RES.cardH / ((ca.h - 6) * PX));
                cs.setPosition(0, RES.cardY);
                card.addChild(cs, 0);
            }
            // bang ten doi (xanh / vang - luat 17)
            var hk = 'sdr_res_hdr_' + teams[i];
            var ht = T(heads[i], 15, { color: i ? NAVY : WHITE, shadow: !i, shadowColor: SH });
            SDR.fit(ht, RES.cardW - 30);
            var hw = Math.min(RES.cardW - 6, ht.getContentSize().width * ht.getScaleX() + 30);
            if (has('sdr_res_card_' + teams[i])) { hk = null; }
            else if (has('sdr_tag_' + teams[i])) { var hp2 = SDR.slice9('sdr_tag_' + teams[i], hw, 24); hp2.setPosition(0, RES.hdr); card.addChild(hp2, 1); }
            ht.setPosition(0, RES.hdr + 0.5);
            card.addChild(ht, 2);
            // hai avatar doi
            for (j = 0; j < 2; j++) {
                var s = seatsOf[i][j], ax = (j ? 1 : -1) * RES.avDX;
                var av = TonkUi.icon(this._seat[s].avKey || 'avatar_me', RLy.avD, RLy.avD);
                av.setPosition(ax, RLy.avY);
                card.addChild(av, 2);
                card.addChild(ringAt(teams[i], ax, RLy.avY, RLy.avD), 3);
            }
            // dong luat (mau theo luat 17) - DU moi dong (toi 6), co / buoc theo resLayout
            var rows = det.rows[i] || [];
            for (j = 0; j < rows.length && j < 6; j++) {
                var rt = T(this._rowText(rows[j]), RLy.size, { color: rowCol(rows[j]), shadow: false });
                rt.setPosition(0, RLy.y0 - j * RLy.step);
                SDR.fit(rt, RES.cardW - 24);
                rt.setOpacity(0);
                card.addChild(rt, 2);
                rt.runAction(cc.sequence(cc.delayTime(dl0 + 0.25 + j * 0.12), cc.fadeIn(0.15)));
            }
            // diem van: dem len, to, xanh la / do
            var d = det.delta[i];
            var fmt = function (v) { return (v > 0 ? '+' : '') + v; };
            var dt = T(fmt(0), RLy.dsize, { color: d >= 0 ? GREEN_T : RED_T, outline: WHITE, outlineW: 2, shadowColor: cc.color(0, 0, 0, 120) });
            dt.setPosition(0, RLy.dy);
            card.addChild(dt, 3);
            SDR.countUp(dt, 0, d, 0.6, fmt, dl0 + 0.5);
            if (d > 0) fx.twinkle(card, 0, RLy.dy, 120, 40, 4, 0.25, 0, 0.3, dl0 + 0.7, GREEN_T);
            // TOTAL / BAGS (bags cam khi sap toi han)
            var tt = T('TOTAL ' + st.teamScore[i], 16, { color: NAVY, shadow: false, ax: 1 });
            tt.setPosition(-6, RES.tot);
            card.addChild(tt, 2);
            var hot = st.teamBags[i] >= SpadesDefs.BAG_WARN;
            var bg = T('BAGS ' + st.teamBags[i], 16, { color: hot ? ORANGE_T : NAVY, shadow: false, ax: 0 });
            bg.setPosition(10, RES.tot);
            card.addChild(bg, 2);
        }
        // xu van (+150 COINS vang / -132 COINS do) + dong xu
        var tB = 0.2 + 0.24 + 0.7;
        if (coins) {
            var cn = new cc.Node();
            cn.setCascadeOpacityEnabled(true);
            b.addChild(cn, 5);
            var ctx = T((coins > 0 ? '+' : '') + SDR.commas(coins) + ' COINS', 34,
                        { color: coins > 0 ? cc.color(255, 196, 30) : RED_T, outline: coins > 0 ? cc.color(150, 80, 0) : WHITE,
                          outlineW: 1.8, shadowColor: cc.color(0, 0, 0, 120) });
            var cw = ctx.getContentSize().width;
            // chong xu Codex (ip_result) truoc chu, nhu mockup
            var coinK = has('sdr_res_coins') ? 'sdr_res_coins' : 'sdr_fx_coin';
            var coinD = has('sdr_res_coins') ? (TonkUi.IMG.sdr_res_coins.w - 6) * PX * RES.coinK : 34, cx0 = -(cw + coinD + 8) / 2;
            if (has(coinK)) {
                var co = img(coinK);
                if (coinK === 'sdr_fx_coin') co.setScale(coinD / TonkUi.IMG.sdr_fx_coin.w);
                else co.setScale(co.getScale() * RES.coinK);
                co.setPosition(cx0 + coinD / 2, 0);
                cn.addChild(co, 1);
            }
            ctx.setPosition(cx0 + coinD + 8 + cw / 2, 0);
            cn.addChild(ctx, 1);
            cn.setPosition(0, coins > 0 ? RES.coin : RES.coin - 14);
            popIn(cn, tB);
            if (coins > 0) fx.sweep(cn, 0, 0, cw + 60, 46, 2, tB + 0.3, COL.win);
        }
        var label = over ? 'RESULTS' : 'NEXT HAND';
        var next = SDR.button(b, 'blue', label, 300, goNext, { size: 30, h: 50 });
        next.setPosition(0, coins > 0 ? RES.next : RES.next + 22);
        popIn(next, tB + 0.15);
        this._countdownButton(p.node, next, label, goNext);
        if (coins > 0) popIn(this._sdrX2(p, b, coins), tB + 0.08);
    };

    /**
     * x2 COIN (nut trang co huy hieu video, mockup sp_result): bam = xem video (dung dem nguoc NEXT HAND), xong thi cong
     * them dung so vua thang, xu bay ve vi va vi dem len, nut tan.
     */
    M._sdrX2 = function (p, b, amount) {
        var self = this, busy = false, done = false, holder = p.node;
        var bt = SDR.button(b, 'video', 'x2 COIN', 232, function () {
            if (busy || done) return;
            busy = true;
            holder._cdHold = true;
            bt.setLabel('LOADING');
            CardAds.reward('spades_x2', function (ok) {
                busy = false;
                if (TonkUi.gone(bt)) return;
                holder._cdHold = false;
                if (!ok) { bt.setLabel('NO VIDEO'); return; }
                done = true;
                var before = CardProfile.coins();
                CardProfile.addCoins(amount);
                self._sdrHoldWallet(true);
                bt.setLabel('+' + SDR.commas(amount));
                var wp = bt.getParent().convertToWorldSpace(bt.getPosition());
                var lp = self.convertToNodeSpace(wp);
                self._flyCoins(lp.x, lp.y, Math.min(10, 4 + Math.round(amount / 40)), function () {
                    self._sdrWalletUp(before, before + amount);
                    self._sdrHoldWallet(false);
                });
                bt.runAction(cc.sequence(cc.delayTime(0.6), cc.spawn(cc.scaleTo(0.18, 1.2), cc.fadeOut(0.18)), cc.removeSelf()));
            });
        }, { size: 22, h: 38 });
        bt.setPosition(0, RES.x2);
        bt.vis.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.4), cc.scaleTo(0.12, 1.06), cc.scaleTo(0.14, 1))));
        return bt;
    };

    /* == VICTORY / DEFEAT cuoi tran (mockup sp_win / sp_lose) ================= */

    // do tren mockup (diem, so voi tam THAN khung): VICTORY than 533 x 359 tam (444,5 / 204,7); DEFEAT 533 x 334 tam
    // (444,5 / 213,7). Hang: huy chuong 1ST / 2ND, avatar doi minh / doi ban, ten doi, diem PTS ben phai.
    // 09/11 (anh: "Popup defeat: 2 hang bi cheo, huy hieu hang 2 bi de ben duoi, 2 button bi keo dan meo 2 dau va de len
    // nhau"; "check ca popup victory"): hang = bang Codex THANG cao 56,1 du (rowH), buoc 72 -> day ruy bang huy chuong 1ST
    // (tam vong = hang + 2, d 52,2, day ruy bang -39,1 so voi tam hang) cach huy chuong 2ND 5,5 du; huy chuong RIENG z 8
    // tren moi hang (medDY = tam anh so voi tam hang: vong tron cao hon tam anh 7,8 du). Ten tu cName toi vach chia - 12,
    // diem tu vach + 8 toi cVal (vach do tren anh, plateDivX). Nut: cu 217 / 220 rong tai +-106,7 = DE NHAU 8,5 du, cao 40
    // ep tu anh 74 -> nay 200 x 46, +-110 (khe 20), dau bo dung ti le (button keepCaps). VICTORY: xu + chu can giua cum,
    // chong xu x0,72 (cu 74 x 57 du de len hang 2 va nut).
    var WIN = { w: 533, h: 359, dy: -45.3, word: 217.2, champ: 128.1, champTxt: 98, row0: 44, rowD: 72, rowW: 480, rowH: 53,
                cRank: -211, medDY: -5.8, cAv: -150, avD: 40, cName: -120, cVal: 228, coinY: -88, pileK: 0.72,
                sub: [0, -88], btnY: -140, btnX: [-110, 110], btnW: [200, 200], btnH: 46 };
    var LOSE = { w: 533, h: 334, dy: -36.3, word: 188.3, champ: 117.3, champTxt: 89, row0: 40, rowD: 72, rowW: 480, rowH: 50,
                 cRank: -211, medDY: -5.8, cAv: -150, avD: 38, cName: -120, cVal: 228, sub: [0, -80], btnY: -120,
                 btnX: [-110, 110], btnW: [200, 200], btnH: 46 };

    /** x (du, so voi tam hang) cua vach chia tren bang hang `key` 9-slice ngang toi `w` du nhin thay. */
    function plateDivX(key, w) {
        var a = TonkUi.IMG[key], c = a.ins[0], wd = w + 2 * SDR.PADU, wc = wd / PX;
        return (c + (a.div - c) * (wc - 2 * c) / (a.w - 2 * c)) * PX - wd / 2;
    }

    M._matchOverPanel = function (o) {
        var self = this, n = o.names.length, i;
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ team: i, chips: o.chips[i] });
        rows.sort(function (a, b) {
            return (b.chips - a.chips) || (o.seat0LastOnTie ? (a.team === 0) - (b.team === 0) : 0) || a.team - b.team;
        });
        var champ = rows[0].team, won = !!o.won, G = won ? WIN : LOSE;
        if (won && o.gain) {
            this._sdrHoldWallet(true);
            if (this._coinLb) this._coinLb.setString('' + (CardProfile.coins() - o.gain));
        }
        var p = SDR.popup(this, G.w, G.h, { dy: G.dy, dim: 150 });
        var b = p.box;
        if (won) {
            fx.burst(b, 0, G.word - 10, -1, 1.7, 0.1, COL.win);
            fx.confetti(p.node, this.W / 2, this.H + 10, 3, 26, this.W * 0.9, this.H, 0.25);
            fx.twinkle(b, 0, G.word, 360, 90, 8, 0.12, 0, 0.5, 0.4, COL.win);
            snd('fanfare');
        } else {
            fx.sweep(b, 0, G.word, 300, 70, 10, 0.5, cc.color(200, 210, 255));
            snd('lose');
        }
        var wk = won ? 'sdr_w_victory' : 'sdr_w_defeat';
        var word = has(wk) ? img(wk) : bigText(won ? 'VICTORY' : 'DEFEAT', 56, won ? COL.win : cc.color(170, 180, 200));
        slam(b, word, 0, G.word, 9, 1e6, 0.1);
        // MATCH CHAMPION + ten doi vo dich (+ vuong mien khi doi minh thang)
        var ch = new cc.Node();
        ch.setCascadeOpacityEnabled(true);
        ch.setOpacity(0);
        b.addChild(ch, 7);
        ch.runAction(cc.sequence(cc.delayTime(0.35), cc.fadeIn(0.2)));
        var ct = T('MATCH CHAMPION', 17, { color: NAVY, shadow: false });
        ct.setPosition(0, G.champ);
        ch.addChild(ct, 1);
        // 09/11 vong 5 (anh "co": ten doi vo dich dam hon): ban DAM cua chinh mau doi tren nen kem (243,231,216) -
        // doi minh xanh navy (30,70,160) 7,07:1 (cu COL.us 2,44:1), doi kia cam chay (172,62,8) 5,00:1 (cu (232,150,10) 1,96:1)
        var cn = T(o.names[champ], 34, { color: champ === 0 ? cc.color(30, 70, 160) : cc.color(172, 62, 8), shadow: false });
        SDR.fit(cn, 380);
        var crown = has('sdr_mo_crown');
        var cw = cn.getContentSize().width * cn.getScale(), crW = crown ? (TonkUi.IMG.sdr_mo_crown.w - 6) * PX : 0;
        cn.setPosition(0, G.champTxt);
        ch.addChild(cn, 1);
        if (crown) {
            var cr = SDR.put(ch, 'sdr_mo_crown', cw / 2 + crW / 2 + 4, G.champTxt + 10, 1);
            cr.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.6, -7).easing(cc.easeSineInOut()),
                                                      cc.rotateTo(0.6, 7).easing(cc.easeSineInOut()))));
        }
        var fmt = o.fmt || function (v) { return SDR.commas(v); };
        var avTeam = [['avatar_me', this.avKeys && this.avKeys[2]], [this.avKeys && this.avKeys[1], this.avKeys && this.avKeys[3]]];
        for (i = 0; i < n; i++) {
            var rw = rows[i], y = G.row0 - i * G.rowD, dl0 = 0.45 + i * 0.1;
            var row = rowIn(b, 0, y, dl0);
            var rk = (i === 0) ? 'sdr_mo_plate_gold' : 'sdr_mo_plate_silver', divX = 115;
            if (has(rk)) {
                row.addChild(SDR.slice9(rk, G.rowW + 2 * SDR.PADU, TonkUi.IMG[rk].h * PX), 0);
                divX = plateDivX(rk, G.rowW);
            } else row.addChild(SDR.slice9(i === 0 ? 'sdr_tag_them' : 'sdr_tag_dash', G.rowW, G.rowH - 6), 0);
            // huy chuong 1ST / 2ND: con cua popup (z 8, tren MOI hang - khong hang nao de len), nay vao sau khi hang truot vao
            var mk = 'sdr_mo_r' + (i + 1);
            if (i < 2 && has(mk)) {
                var md = SDR.put(b, mk, G.cRank, y + G.medDY, 8), ms = md.getScale();
                md.setScale(ms * 0.2);
                md.setOpacity(0);
                md.runAction(cc.sequence(cc.delayTime(dl0 + 0.18),
                    cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.3, ms).easing(cc.easeBackOut()))));
                if (i === 0) fx.twinkle(b, G.cRank, y + 2, 60, 50, 9, 0.3, 0, 0.3, dl0 + 0.5, COL.win);
            }
            // avatar dai dien doi (nguoi dau doi)
            var ak = avTeam[rw.team][0] || 'avatar_me';
            var av = TonkUi.icon(ak, G.avD, G.avD);
            av.setPosition(G.cAv, 0);
            row.addChild(av, 1);
            row.addChild(ringAt(rw.team ? 'them' : 'us', G.cAv, 0, G.avD), 2);
            var nm = T(o.names[rw.team], 21, { color: NAVY, shadow: false, ax: 0 });
            nm.setPosition(G.cName, 0);
            SDR.fit(nm, divX - 12 - G.cName);
            row.addChild(nm, 3);
            // diem: fit theo chuoi CUOI (rong nhat - dem tu 0 len) -> so am lon / 4 chu so khong tran qua vach chia
            var vmax = G.cVal - divX - 8;
            var vl = T(fmt(rw.chips), 22, { color: NAVY, shadow: false, ax: 1 });
            vl.setPosition(G.cVal, 0);
            row.addChild(vl, 3);
            SDR.fit(vl, vmax);
            SDR.countUp(vl, 0, rw.chips, 0.6, fmt, dl0 + 0.2);
            if (i === 0) fx.twinkle(row, 0, 0, 420, 30, 4, 0.22, 0, 0.3, dl0 + 0.3, COL.win);
        }
        var tEnd = 0.45 + n * 0.1 + 0.45;
        if (won && o.gain) {
            var gn = new cc.Node();
            gn.setCascadeOpacityEnabled(true);
            b.addChild(gn, 6);
            var gt = T('+' + SDR.commas(o.gain) + ' COINS', 36, { color: cc.color(255, 196, 30), outline: cc.color(150, 80, 0),
                                                                outlineW: 1.8, shadowColor: cc.color(0, 0, 0, 120) });
            SDR.fit(gt, 300);
            // cum [chong xu][khe 10][chu] can giua popup
            var pw = has('sdr_mo_pile') ? (TonkUi.IMG.sdr_mo_pile.w - 6) * PX * G.pileK : 0;
            var gw = gt.getContentSize().width * gt.getScale(), gx0 = -(pw + (pw ? 10 : 0) + gw) / 2;
            var pileX = gx0 + pw / 2;
            if (pw) {
                var pl = SDR.put(gn, 'sdr_mo_pile', pileX, G.coinY, 0);
                pl.setScale(pl.getScale() * G.pileK);
            }
            gt.setPosition(gx0 + pw + (pw ? 10 : 0) + gw / 2, G.coinY);
            gn.addChild(gt, 1);
            gn.setScale(0.2);
            gn.setOpacity(0);
            gn.runAction(cc.sequence(cc.delayTime(tEnd),
                cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
                cc.callFunc(function () {
                    if (TonkUi.gone(b)) return;
                    var wp = b.convertToWorldSpace(cc.p(pileX, G.coinY));
                    var lp = self.convertToNodeSpace(wp);
                    var to = CardProfile.coins();
                    self._flyCoins(lp.x, lp.y, 8, function () {
                        self._sdrWalletUp(to - o.gain, to);
                        self._sdrHoldWallet(false);
                    });
                })));
            fx.twinkle(b, pileX, G.coinY, 80, 40, 7, 0.25, 0, 0.35, tEnd + 0.3, COL.win);
        } else {
            var sub = T(o.sub || '', 15, { color: NAVY, shadow: false });
            sub.setPosition(G.sub[0], G.sub[1]);
            sub.setOpacity(0);
            b.addChild(sub, 6);
            sub.runAction(cc.sequence(cc.delayTime(tEnd + 0.1), cc.fadeIn(0.2)));
        }
        var bts = o.buttons || [];
        for (i = 0; i < bts.length && i < 2; i++) {
            (function (bt, k) {
                var nb = SDR.button(b, k === 0 ? 'blue' : 'sky', bt.label, G.btnW[k], function () { p.close(); if (bt.cb) bt.cb(); },
                                    { size: 26, h: G.btnH });
                nb.setPosition(G.btnX[k], G.btnY);
                popIn(nb, tEnd + 0.15 + k * 0.08);
            })(bts[i], i);
        }
        p.node._onBack = function () { p.close(); if (bts[1] && bts[1].cb) bts[1].cb(); };
        return p.node;
    };

    /* == OUT OF COINS (mockup sp_broke) ======================================= */

    M._tgBroke = function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        var self = this;
        if (this._brokeOpen) return true;
        this._brokeOpen = true;
        CardProfile.flush();
        var p = SDR.popup(this, 486, 236, { title: 'OUT OF COINS', dy: -6, titleSize: 34 });
        if (p.title && p.title.lb) p.title.lb.setColor(cc.color(255, 70, 70));
        var b = p.box, art = has('sdr_ui_basket');
        if (art) {
            fx.burst(b, 0, 48, 2, 0.7, 0.15, COL.win);
            var cs = SDR.put(b, 'sdr_ui_basket', 0, 48, 3);
            cs.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.3), cc.rotateTo(0.08, -4), cc.rotateTo(0.12, 4),
                                                      cc.rotateTo(0.08, 0))));
            fx.twinkle(b, 0, 48, 160, 80, 4, 0.35, 0, 0.3, 0.3, COL.win);
        }
        var l1 = T('You need ' + need + ' coins to keep playing.', 24, { color: NAVY, shadow: false });
        l1.setPosition(0, art ? -12 : 20);
        SDR.fit(l1, 450);
        b.addChild(l1, 4);
        var l2 = T(TgKit.brokeLine(), 17, { bold: true, color: NAVY, shadow: false });
        l2.setPosition(0, art ? -36 : -6);
        SDR.fit(l2, 450);
        b.addChild(l2, 4);
        var go = function () {
            p.close();
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        };
        var bt = SDR.button(b, 'sky', 'LOBBY', 200, go, { size: 26, h: 44 });
        bt.setPosition(0, -86);
        popIn(bt, 0.3);
        p.node._onBack = go;
        return true;
    };
})();
