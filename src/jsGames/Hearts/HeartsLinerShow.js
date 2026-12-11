/**
 * Hearts - HeartsLinerShow.js - khoanh khac + bang ket GRAND OCEAN LINER (mockup hl_start / hl_hand / hl_hb /
 * hl_queen / hl_moon_me_f / hl_moon_bot_f / hl_result_f / hl_result_moon_f / hl_redo_f / hl_win / hl_lose, anh duyet
 * 04/11/2026 cung 6 de xuat: so 3 khoanh khac hoanh trang, so 4 o MOON trong bang ket, so 6 hop REDO dong do).
 *
 * Them vao `HeartsLiner.table` (bang ghi de HeartsTable - HeartsLinerTable.js nap TRUOC file nay):
 *   - START! (chu Codex) dap giua ban tren chum tia vang; HAND n tren tam burgundy roi bay ve o HAND cua bang thong
 *     tin (START! xong moi toi HAND n - hai cai khong bao gio cung luc);
 *   - HEARTS BROKEN: la vua lam vo co to len vien vang rung lac, tim ruby nut doi + manh vo + vong song do, chu do bay
 *     ve dong HEARTS cua bang thong tin;
 *   - AN Q BICH (+13): Q bich phong to nghieng trong quang do, chu "+13" Codex, chong bai bay ve nguoi an keo vet do,
 *     vong avatar loe do, huy hieu nay;
 *   - SHOOT THE MOON (minh / bot, ca bien the +52): ban toi, trang bac moc len, tia tim, chu tim bac, bang "EVERYONE
 *     ELSE +26", quat 13 la co + Q bich tren ghe minh, huy hieu nguoi ban chuyen TIM, xu chay ve minh;
 *   - bang ket van (hang vao lan luot, so dem len, hang thap nhat vang, CLEAN xanh, +n do, o MOON tim), x2 COIN,
 *     NEXT HAND dem nguoc; hop REDO TRICK; VICTORY / DEFEAT cuoi tran.
 * Moi man dac biet nam TREN moi la bai va tu go het node / action khi xong (luat 16).
 * Viet ES5 (SpiderMonkey cua JSB). Toa do: thiet ke 889 x 500 (man 20:9 rong hon thi lech giua - sx()).
 */
(function () {
    var M = HeartsLiner.table = HeartsLiner.table || {};

    var HLN = HeartsLiner, PX = HLN.PX, COL = HLN.COL, fx = HLN.fx;

    /* ---- anh (Codex: show/k_words, k_hb, k_moon, k_moonw, k_rays + tam tach iso_res / iso_win / iso_lose) ---- */
    HLN.add({
        // chu nghe thuat (word/)
        hln_w_start: { f: 'word/start.webp', w: 479, h: 178 },
        hln_w_hand: { f: 'word/hand_plaque.webp', w: 434, h: 141 },
        hln_w_hb: { f: 'word/hb.webp', w: 298, h: 145 },
        hln_w_hb_l: { f: 'word/hb_l.webp', w: 85, h: 128 },
        hln_w_hb_r: { f: 'word/hb_r.webp', w: 85, h: 130 },
        hln_w_13: { f: 'word/plus13.webp', w: 268, h: 164 },
        hln_w_victory: { f: 'word/victory.webp', w: 370, h: 237 },
        hln_w_defeat: { f: 'word/defeat.webp', w: 589, h: 187 },
        hln_w_m_you: { f: 'word/m_you.webp', w: 280, h: 116 },
        hln_w_m_shot: { f: 'word/m_shot.webp', w: 329, h: 117 },
        hln_w_m_themoon: { f: 'word/m_themoon.webp', w: 658, h: 121 },
        // khoanh khac (show/)
        hln_sh_rays: { f: 'show/rays.webp', w: 507, h: 531 },
        hln_sh_flare: { f: 'show/flare.webp', w: 389, h: 113 },
        hln_sh_moon: { f: 'show/moon.webp', w: 450, h: 446 },
        hln_sh_cloud: { f: 'show/cloud.webp', w: 547, h: 201 },
        hln_sh_plate: { f: 'show/plate_moon.webp', w: 322, h: 80, ins: [48, 0, 48, 0] },
        hln_sh_crescent: { f: 'show/crescent.webp', w: 118, h: 132 },
        hln_sh_heart_moon: { f: 'show/heart_moon.webp', w: 66, h: 56 },
        hln_sh_pill_moon: { f: 'show/pill_moon.webp', w: 135, h: 48, ins: [24, 0, 24, 0] },
        // bang ket van (iso_res)
        hln_sh_hdr: { f: 'show/hdr.webp', w: 294, h: 47, ins: [24, 0, 24, 0] },
        hln_sh_row: { f: 'show/row.webp', w: 900, h: 72 },
        hln_sh_ring: { f: 'show/ring.webp', w: 91, h: 91, ringD: 85 },
        hln_sh_qs: { f: 'show/qs.webp', w: 49, h: 62 },
        hln_sh_coin: { f: 'show/coin.webp', w: 83, h: 81 },
        hln_sh_spark: { f: 'show/spark.webp', w: 39, h: 46 },
        // bang ket van MOON (iso_resm)
        hln_sh_cell: { f: 'show/cell.webp', w: 152, h: 61, ins: [22, 0, 22, 0] },
        hln_sh_cell_you: { f: 'show/cell_you.webp', w: 259, h: 65, ins: [26, 0, 26, 0] },
        hln_sh_line: { f: 'show/line.webp', w: 176, h: 11 },
        hln_sh_coin_l: { f: 'show/coin_l.webp', w: 102, h: 76 },
        // VICTORY / DEFEAT (iso_win / iso_lose)
        hln_sh_wrow_gold: { f: 'show/wrow_gold.webp', w: 781, h: 81 },
        hln_sh_wrow: { f: 'show/wrow.webp', w: 773, h: 71 },
        hln_sh_lrow_gold: { f: 'show/lrow_gold.webp', w: 875, h: 103 },
        hln_sh_lrow: { f: 'show/lrow.webp', w: 870, h: 86 },
        hln_sh_medal1: { f: 'show/medal1.webp', w: 90, h: 90 },
        hln_sh_medal2: { f: 'show/medal2.webp', w: 86, h: 84 },
        hln_sh_medal3: { f: 'show/medal3.webp', w: 88, h: 74 },
        hln_sh_medal4: { f: 'show/medal4.webp', w: 81, h: 72 },
        hln_sh_crown: { f: 'show/crown.webp', w: 58, h: 38 },
        hln_sh_crown_l: { f: 'show/crown_l.webp', w: 86, h: 63 },
        hln_sh_div: { f: 'show/div.webp', w: 148, h: 26 },
        hln_sh_pile: { f: 'show/pile.webp', w: 136, h: 80 }
    });
    // manh vo ruby (k_hb) + hoa giay bac (k_moon)
    (function () {
        var m = {}, i;
        var SH = [[54, 31], [37, 25], [52, 43], [37, 25], [59, 35], [41, 26]];
        var CF = [[53, 60], [28, 26], [27, 30], [29, 28], [29, 28], [27, 32], [69, 52]];
        for (i = 0; i < SH.length; i++) m['hln_w_shard' + i] = { f: 'word/shard' + i + '.webp', w: SH[i][0], h: SH[i][1] };
        for (i = 0; i < CF.length; i++) m['hln_sh_conf' + i] = { f: 'show/conf' + i + '.webp', w: CF[i][0], h: CF[i][1] };
        HLN.add(m);
    })();

    var WHITE = cc.color(255, 255, 255), CREAM = COL.cream, BURG = cc.color(96, 18, 30), INK = cc.color(70, 24, 20);
    var GOLD = cc.color(255, 200, 61), GOLD_EDGE = cc.color(110, 56, 8), PTS = COL.pts, CLEAN = COL.clean;
    var MOON = COL.moon, MOON_INK = cc.color(70, 32, 120), RED_T = cc.color(196, 22, 40);
    // 09/11 (luat anh: cam chu nau den tren nen kem): chu tren kem = teal dam + NotoSans-Bold (flat {noto})
    var TEAL = COL.teal;

    function has(k) { var a = TonkUi.IMG[k]; return !!(a && HLN.hasFile(a.f)); }
    function A(k) { return TonkUi.IMG[k]; }
    function snd(name, i) { HLN.snd(name, i); }
    function T(s, size, o) { return HLN.text(s, size, o); }
    function img(k, s) { var sp = HLN.img(k); if (s && s !== 1) sp.setScale(sp.getScale() * s); return sp; }
    /** Co NHIN THAY cua anh k (diem, tru dem 3 px). */
    function vw(k) { return (A(k).w - 6) * PX * ((A(k).s) || 1); }
    function vh(k) { return (A(k).h - 6) * PX * ((A(k).s) || 1); }
    /** Anh k co gian cho be ngang nhin thay = w diem. */
    function imgW(k, w) { var sp = img(k); sp.setScale(sp.getScale() * w / vw(k)); return sp; }
    /** x tren man 889 -> x that (man rong lech giua, ax = neo ngang). */
    function sx(t, x, ax) { return x + ((t.W || 889) - 889) * ((ax === undefined) ? 0.5 : ax); }
    function holdWallet(t, on) { if (t._hlnHoldWallet) t._hlnHoldWallet(on); }
    function walletUp(t, from, to) { if (t._hlnWalletUp) t._hlnWalletUp(from, to); else if (t.refreshCoins) t.refreshCoins(); }
    function nodeAt(parent, x, y, z) {
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setPosition(x, y);
        parent.addChild(n, z || 0);
        return n;
    }
    /** Chu serif lon (Merriweather Black) co vien + bong. */
    function serif(s, size, col, edge, ew) {
        return T(s, size, { black: true, color: col, outline: edge, outlineW: ew || 1.6, shadowColor: cc.color(20, 6, 8), shDY: 2 });
    }
    function flat(s, size, col, o) {
        o = o || {};
        return T(s, size, { black: o.black, bold: o.bold, noto: o.noto, color: col, shadow: false, ax: o.ax });
    }

    /** Lop hieu ung tren ban (tren moi la bai, duoi popup): tao lan dau. */
    M._hlnFxLayer = function () {
        if (!this._hlnFx || TonkUi.gone(this._hlnFx)) {
            this._hlnFx = new cc.Node();
            this.addChild(this._hlnFx, CardTable.Z_HUD - 1);
        }
        return this._hlnFx;
    };

    /** Chu lon dap vao (x, y): to x2,4 -> 1 (nay), lac nhe, giu `hold` s roi tan. Tra thoi gian toi luc tan xong. */
    function slam(parent, node, x, y, z, hold, delay, keep) {
        var host = nodeAt(parent, x, y, z);
        host.addChild(node);
        host.setScale(2.4);
        host.setOpacity(0);
        var acts = [cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.26, 1).easing(cc.easeBackOut())),
            cc.rotateTo(0.05, -3), cc.rotateTo(0.09, 2.5), cc.rotateTo(0.07, 0)];
        if (!keep) {
            acts.push(cc.delayTime(hold));
            acts.push(cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 1.2)));
            acts.push(cc.removeSelf());
        }
        host.runAction(cc.sequence(acts));
        host._t = (delay || 0) + 0.26 + 0.21 + hold + 0.25;
        return host;
    }

    /** Chum tia Codex (k_rays) cong mau `col`, xoay cham, no ra sau `delay`; thieu anh thi fx.burst. Tra node. */
    function rays(parent, x, y, z, d, col, delay, op) {
        if (!has('hln_sh_rays')) {
            var b = fx.burst(parent, x, y, z, d / 140, delay, col);
            var bk = b.getChildren();
            for (var i = 0; i < bk.length; i++) fx.additive(bk[i]);
            return b;
        }
        var n = nodeAt(parent, x, y, z);
        var r = fx.additive(img('hln_sh_rays'));
        r.setColor(col);
        r.setScale(r.getScale() * d / vw('hln_sh_rays'));
        n.addChild(r);
        r.runAction(cc.repeatForever(cc.rotateBy(30, 360)));
        n.setScale(0.3);
        n.setOpacity(0);
        n.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeTo(0.25, op || 255), cc.scaleTo(0.5, 1).easing(cc.easeBackOut()))));
        return n;
    }

    /** Vet loe ngang (k_rays flare) qua (x, y), dai w diem, chop sang roi tat. */
    function flare(parent, x, y, z, w, col, delay) {
        if (!has('hln_sh_flare')) return;
        var f = fx.additive(img('hln_sh_flare'));
        f.setColor(col);
        var s0 = f.getScale();
        f.setPosition(x, y);
        f.setScaleX(0.01);
        f.setScaleY(s0);
        f.setOpacity(0);
        parent.addChild(f, z);
        f.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.3, s0 * w / vw('hln_sh_flare'), s0).easing(cc.easeSineOut())),
            cc.delayTime(0.5), cc.fadeOut(0.5), cc.removeSelf()));
    }

    /** Quang mem (orb Codex) mau col, duong kinh d, sang toi op. */
    function glow(parent, x, y, z, d, col, op, delay) {
        var o = fx.additive(img('hln_fx_orb'));
        o.setColor(col);
        var s = o.getScale() * d / (HLN.IMG.hln_fx_orb.w * PX);
        o.setPosition(x, y);
        o.setScale(s * 0.3);
        o.setOpacity(0);
        parent.addChild(o, z);
        o.runAction(cc.sequence(cc.delayTime(delay || 0), cc.spawn(cc.fadeTo(0.25, op), cc.scaleTo(0.35, s).easing(cc.easeSineOut()))));
        return o;
    }

    /** Vet hat sang theo `node` dang bay: moi `every` s tha mot hat (orb mau col) tai cho node, tat dan. */
    function trail(parent, node, z, col, dur, every, size) {
        var host = new cc.Node();
        parent.addChild(host, z);
        var n = Math.max(1, Math.round(dur / every));
        host.runAction(cc.sequence(cc.repeat(cc.sequence(cc.callFunc(function () {
            if (TonkUi.gone(node)) return;
            var p = node.getPosition();
            var o = fx.additive(img('hln_fx_orb'));
            o.setColor(col);
            var s = o.getScale() * (size || 14) / (HLN.IMG.hln_fx_orb.w * PX);
            o.setScale(s);
            o.setPosition(p.x, p.y);
            host.addChild(o);
            o.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.45), cc.scaleTo(0.45, s * 0.3)), cc.removeSelf()));
        }), cc.delayTime(every)), n), cc.delayTime(0.5), cc.removeSelf()));
    }

    /** Hoa giay BAC (k_moon G) roi tu tren; thieu anh thi hoa giay chung. */
    function silverConfetti(parent, x, y, z, n, w, fall, delay) {
        var keys = [], i;
        for (i = 0; i < 8; i++) if (has('hln_sh_conf' + i)) keys.push('hln_sh_conf' + i);
        if (!keys.length) { fx.confetti(parent, x, y, z, n, w, fall, delay); return; }
        for (i = 0; i < n; i++) {
            var c = img(keys[i % keys.length]), s0 = c.getScale() * (0.7 + Math.random() * 0.5);
            var t = 1.5 + Math.random() * 1.0;
            c.setPosition(x + (Math.random() - 0.5) * w, y + Math.random() * 40);
            c.setScale(s0);
            c.setRotation(Math.random() * 360);
            c.setOpacity(0);
            parent.addChild(c, z);
            c.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.7), cc.fadeIn(0.1),
                cc.spawn(cc.moveBy(t, (Math.random() - 0.5) * 80, -fall).easing(cc.easeSineIn()),
                         cc.rotateBy(t, (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 220)),
                         cc.sequence(cc.delayTime(t * 0.7), cc.fadeOut(t * 0.3))),
                cc.removeSelf()));
        }
    }

    /** Hoa giay vang + hong BUNG tu (x, y) toa ra roi roi xuong (VICTORY) - anh hln_fx_confetti nhuom mau. */
    function burstConfetti(parent, x, y, z, n, spread, delay) {
        if (!has('hln_fx_confetti')) return;
        var cols = [cc.color(255, 214, 110), cc.color(255, 150, 170), cc.color(255, 236, 170), cc.color(235, 90, 120)];
        for (var i = 0; i < n; i++) {
            var c = img('hln_fx_confetti'), s0 = c.getScale() * (0.35 + Math.random() * 0.3);
            var a = Math.PI * (0.05 + Math.random() * 0.9), r = spread * (0.45 + Math.random() * 0.55);
            var t = 0.45 + Math.random() * 0.25, tf = 1.2 + Math.random() * 0.8;
            c.setColor(cols[i % cols.length]);
            c.setPosition(x, y);
            c.setScale(s0 * 0.3);
            c.setRotation(Math.random() * 360);
            c.setOpacity(0);
            parent.addChild(c, z);
            c.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.12), cc.fadeIn(0.05),
                cc.spawn(cc.moveBy(t, Math.cos(a) * r, Math.sin(a) * r * 0.55).easing(cc.easeOut(2.5)), cc.scaleTo(t, s0)),
                cc.spawn(cc.moveBy(tf, (Math.random() - 0.5) * 70, -(180 + Math.random() * 160)).easing(cc.easeSineIn()),
                         cc.rotateBy(tf, (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 200)),
                         cc.sequence(cc.delayTime(tf * 0.6), cc.fadeOut(tf * 0.4))),
                cc.removeSelf()));
        }
    }

    /**
     * fx.coins (core) + bat cascade opacity cho tung dong xu moi: quang orb con cua dong xu khong an theo dong xu nen
     * dung sang tai diem xuat phat suot luc cho delay (dom vang tren mat avatar).
     */
    function coinStream(parent, x0, y0, x1, y1, z, n, gap, delay, onEach, k) {
        var old = parent.getChildren().slice();          // thu tu con co the da xep theo z -> so sanh tap hop
        var t = fx.coins(parent, x0, y0, x1, y1, z, n, gap, delay, onEach, k);
        var ch = parent.getChildren();
        for (var i = 0; i < ch.length; i++) {
            if (old.indexOf(ch[i]) < 0 && ch[i].setCascadeOpacityEnabled) ch[i].setCascadeOpacityEnabled(true);
        }
        return t;
    }

    /** Node nay vao (0,2 -> co goc) sau `delay` s. */
    function popIn(node, delay, from) {
        var s0 = node.getScale();
        node.setScale(s0 * (from || 0.2));
        node.runAction(cc.sequence(cc.delayTime(delay), cc.scaleTo(0.26, s0).easing(cc.easeBackOut())));
        return node;
    }
    /** Hang node truot tu duoi len vao `y` sau `delay` s (cascade opacity). */
    function rowIn(parent, x, y, delay, z) {
        var row = nodeAt(parent, x, y - 16, z || 4);
        row.setOpacity(0);
        row.runAction(cc.sequence(cc.delayTime(delay), cc.spawn(cc.fadeIn(0.18), cc.moveTo(0.24, x, y).easing(cc.easeSineOut()))));
        return row;
    }
    /** Chu hien dan sau `delay`. */
    function fadeInAt(node, delay) {
        node.setOpacity(0);
        node.runAction(cc.sequence(cc.delayTime(delay), cc.fadeIn(0.2)));
        return node;
    }

    /** Avatar tron + vong dong (iso_res ring) duong kinh d, tam (x, y). */
    function avatarAt(parent, key, x, y, d, z) {
        var av = TonkUi.icon(key || 'avatar_me', d * 0.86, d * 0.86);
        av.setPosition(x, y);
        parent.addChild(av, z || 2);
        if (has('hln_sh_ring')) {
            var rg = img('hln_sh_ring'), a = A('hln_sh_ring');
            rg.setScale(rg.getScale() * d / ((a.ringD || (a.w - 6)) * PX));
            rg.setPosition(x, y);
            parent.addChild(rg, (z || 2) + 1);
        }
        return av;
    }

    function avKeyOf(t, s) { return s === 0 ? 'avatar_me' : ((t.avKeys && t.avKeys[s]) || 'avatar_me'); }

    /* =====================================================================
     * START! + HAND n (mockup hl_start / hl_hand)
     * ===================================================================== */

    // do tren mockup (diem): START! tam (444,5 / 262,7) rong chu 257; tam HAND tam (442,7 / 286,7) rong 237 cao 73,5,
    // chu "HAND 2" Merriweather Black cao chu hoa 60 px mockup (co 45)
    var S = { start: [444.5, 262.7], hand: [442.7, 286.7], handW: 237, handH: 73.5, handSize: 45 };

    /** START! (mockup hl_start): chum tia vang + loe ngang + vong song kem + sao, chu Codex dap vao, ~1,6 s. */
    M._tgStartTitle = function (cb) {
        var self = this;
        if (!has('hln_w_start')) return TgKit.table._tgStartTitle.call(this, cb);
        var L = this._hlnFxLayer(), x = sx(this, S.start[0]), y = S.start[1];
        var host = nodeAt(L, 0, 0, 5);
        var warm = cc.color(255, 214, 140);
        // mockup: quang cam am sau chu, tia mo nhe (khong loa trang), vet loe ngang mong
        glow(host, x, y + 10, 0, 320, cc.color(255, 160, 70), 150, 0.05);
        var r = rays(host, x, y + 14, 1, 430, cc.color(255, 176, 90), 0.05, 120);
        flare(host, x, y + 2, 2, 520, cc.color(255, 230, 180), 0.2);
        fx.shock(host, x, y, 2, 1.7, 0.12, cc.color(255, 236, 200));
        fx.stars(host, x, y, 3, 12, 230, 0.15, 0.45, GOLD);
        fx.twinkle(host, x, y, 480, 230, 3, 0.11, 1.3, 0.42, 0.3, cc.color(255, 240, 210));
        snd('meld');
        var w = slam(host, img('hln_w_start'), x, y, 6, 0.75, 0);
        r.runAction(cc.sequence(cc.delayTime(w._t - 0.35), cc.fadeOut(0.35)));
        host.runAction(cc.sequence(cc.delayTime(w._t + 0.1), cc.removeSelf()));
        this.scheduleOnce(function () { if (cb) cb(); }, w._t);
    };

    /**
     * HAND n (mockup hl_hand): tam burgundy dau dong (Codex, chu "HAND n" bang code) no ra giua ban, quang am + vet
     * sang quet, giu 1 s roi BAY ve o HAND cua bang thong tin keo vet hat vang. Xao bai trong luc nay.
     */
    M._tgHandIntro = function (txt, cb) {
        var self = this;
        var key = has('hln_w_hand') ? 'hln_w_hand' : (has('hln_ui_plaque') ? 'hln_ui_plaque' : null);
        if (!key) return TgKit.table._tgHandIntro.call(this, txt, cb);
        var L = this._hlnFxLayer();
        var node = nodeAt(L, sx(this, S.hand[0]), S.hand[1], 6);
        var plq = (key === 'hln_w_hand') ? imgW(key, S.handW) : HLN.slice9(key, S.handW, A(key).h * PX);
        node.addChild(plq, 1);
        glow(node, 0, 0, 0, 190, cc.color(255, 190, 110), 140, 0.05);
        var lb = serif(('' + txt).replace(/ OF \d+$/, ''), S.handSize, CREAM, cc.color(60, 10, 18), 1.8);
        lb.setPosition(0, 1);
        HLN.fit(lb, S.handW - 70);
        node.addChild(lb, 2);
        fx.sweep(node, 0, 2, S.handW - 40, 50, 3, 0.4, cc.color(255, 236, 200));
        node.setScale(0.2);
        node.setOpacity(0);
        var lp = this._tgHandLbl ? this._tgPosIn(this._tgHandLbl) : null, out;
        if (lp) {
            out = cc.spawn(cc.moveTo(0.5, lp.x, lp.y).easing(cc.easeSineIn()), cc.scaleTo(0.5, 0.14), cc.fadeTo(0.5, 60));
        } else out = cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
        snd('shuffle');
        node.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
            cc.delayTime(1.0),
            cc.callFunc(function () { if (lp) trail(L, node, 5, GOLD, 0.5, 0.025, 12); }),
            out,
            cc.callFunc(function () {
                if (lp) {
                    var st = fx.additive(img('hln_fx_star'));
                    st.setColor(GOLD);
                    st.setPosition(lp.x, lp.y);
                    st.setScale(0.05);
                    L.addChild(st, 7);
                    st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.15, 0.3), cc.rotateBy(0.35, 90)), cc.fadeOut(0.2), cc.removeSelf()));
                }
                node.removeFromParent(true);
                if (cb) cb();
            })));
    };

    /* =====================================================================
     * HEARTS BROKEN (mockup hl_hb)
     * ===================================================================== */

    // tam chu (448,5 / 300,3) rong 162; tim ruby tam (448,5 / 354) rong 87
    // tim: anh nua tim co le duoi -> dat thap hon tam do 7 diem cho tam NHIN THAY = 354 (so harness 05/11)
    var HB = { word: [448.5, 300.3], wordW: 162, heart: [448.5, 347], heartW: 98, split: 7 };

    /** Node chu dong HEARTS cua bang thong tin (TABLE dat `_hlnHbLbl`; khong co thi o TgKit). */
    M._hlnHbTarget = function () {
        if (this._hlnInfoHB && !TonkUi.gone(this._hlnInfoHB)) return this._hlnInfoHB;
        if (this._hlnHbLbl && !TonkUi.gone(this._hlnHbLbl)) return this._hlnHbLbl;
        return (this._infoCard && this._infoCard.v) ? this._infoCard.v[2] : null;
    };

    /**
     * Ba nhip (ke tu luc la ha canh): la vua lam vo co to len 1,25 vien vang rung lac -> tim ruby nut doi, manh vo
     * bay, vong song + tia do, chu HEARTS BROKEN dap ra -> chu bay ve dong HEARTS cua bang thong tin keo vet cham do.
     * Tron trong HeartsTable.HB_ALL (2,75 s) - `_trickPreFx` cho moc nay.
     */
    M._hbStage = function () {
        var self = this;
        if (!has('hln_w_hb')) { if (this._pt_hbStage) return this._pt_hbStage(); return; }
        var n = this.trickSp ? this.trickSp.length : 0;
        var sp = n ? this.trickSp[n - 1].sp : null;
        this._hbT = Date.now();
        var lead = TrickTable.FLY + 0.05, wait = 0;
        if (sp) {
            this.scheduleOnce(function () {
                if (TonkUi.gone(sp)) return;
                // BAN SAO la tren lop fx (tren tia do, duoi chu): la that nam duoi lop fx se bi tia cong sang nhuom do;
                // het nhip giu thi tra la that, bo ban sao
                var L = self._hlnFxLayer();
                var p0 = L.convertToNodeSpace(sp.getParent().convertToWorldSpace(sp.getPosition()));
                var real = sp;
                sp = new CardSprite(real.cardId, true);
                sp.setCascadeOpacityEnabled(true);
                sp.setPosition(p0.x, p0.y);
                sp.setScale(real.getScale() || 1);
                sp.setRotation(real.getRotation());
                L.addChild(sp, 3);                       // tren nen tia (z 2), duoi chu (z 4) cua _hbFx
                real.setVisible(false);
                sp.runAction(cc.sequence(cc.delayTime(1.85), cc.callFunc(function () {
                    if (!TonkUi.gone(real)) real.setVisible(true);
                }), cc.removeSelf()));
                var k = sp.getScale() || 1;
                // vien vang day (2 lop cong sang) giu toi luc chu HEARTS BROKEN bay di
                for (var g = 0; g < 2; g++) {
                    var gl = fx.cardGlow(sp, GOLD, CardSprite.W * (1 + g * 0.06), CardSprite.H * (1 + g * 0.05), false);
                    gl.setOpacity(0);
                    gl.runAction(cc.sequence(cc.fadeIn(0.1), cc.delayTime(1.5), cc.fadeOut(0.3), cc.removeSelf()));
                }
                sp.runAction(cc.sequence(
                    cc.scaleTo(0.10, k * 1.25).easing(cc.easeBackOut()),
                    cc.rotateTo(0.06, -10), cc.rotateTo(0.08, 10), cc.rotateTo(0.08, -8), cc.rotateTo(0.08, 8),
                    cc.rotateTo(0.07, -5), cc.rotateTo(0.07, 0),
                    cc.delayTime(1.0),
                    cc.scaleTo(0.15, k)));
            }, lead);
            wait = lead + 0.22;
        }
        this.scheduleOnce(function () { self._hbFx(self._hlnHbTarget()); }, wait);
    };

    M._hbFx = function (tgt) {
        var self = this;
        if (!has('hln_w_hb')) return this._pt_hbFx ? this._pt_hbFx(tgt) : null;
        var L = this._hlnFxLayer();
        var x = sx(this, HB.word[0]), y = HB.word[1], hy = HB.heart[1];
        var host = nodeAt(L, 0, 0, 4);
        var bg = nodeAt(L, 0, 0, 2);                 // nen rieng DUOI la ban sao cua _hbStage (z 3)
        var split = has('hln_w_hb_l') && has('hln_w_hb_r');
        // nen: quang do + chum tia do + vong song + chop do nhe
        glow(bg, x, (y + hy) / 2, 0, 330, PTS, 150, 0);
        var r = rays(bg, x, (y + hy) / 2, 1, 470, PTS, 0, 230);
        fx.shock(host, x, hy, 2, 1.5, 0.12, PTS);
        fx.flash(bg, this.W, this.H, -1, 26, 0.05, cc.color(255, 80, 90));
        fx.stars(host, x, hy, 3, 10, 200, 0.15, 0.4, cc.color(255, 120, 110));
        snd('lose');
        // tim ruby nut doi (2 nua tach ra, nghieng) + manh vo bay
        if (split) {
            var hk = HB.heartW / (vw('hln_w_hb_l') + vw('hln_w_hb_r'));
            var mk = function (key, side) {
                var h = nodeAt(host, x + side * vw(key) * hk / 2, hy, 5);
                h.addChild(img(key, hk));
                h.setScale(0.1);
                h.runAction(cc.sequence(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()),
                    cc.spawn(cc.moveBy(0.22, side * HB.split, -2).easing(cc.easeBackOut()), cc.rotateBy(0.22, side * 12)),
                    cc.delayTime(0.85), cc.spawn(cc.fadeOut(0.3), cc.moveBy(0.3, side * 6, -10))));
            };
            mk('hln_w_hb_l', -1);
            mk('hln_w_hb_r', 1);
            for (var i = 0; i < 6; i++) {
                if (!has('hln_w_shard' + i)) continue;
                var ang = (i / 6) * Math.PI * 2 + 0.4, d = 70 + (i % 3) * 30;
                var sh = img('hln_w_shard' + i, 0.8);
                sh.setPosition(x, hy);
                sh.setOpacity(0);
                host.addChild(sh, 4);
                sh.runAction(cc.sequence(cc.delayTime(0.2), cc.fadeIn(0.05),
                    cc.spawn(cc.moveBy(0.55, Math.cos(ang) * d * 1.6, Math.sin(ang) * d).easing(cc.easeExponentialOut()),
                             cc.rotateBy(0.55, (i % 2 ? 1 : -1) * 160)),
                    cc.delayTime(0.5), cc.fadeOut(0.3), cc.removeSelf()));
            }
        }
        // chu dap
        var word = nodeAt(host, x, split ? y : (y + hy) / 2, 6);
        word.addChild(img('hln_w_hb'));
        word.setScale(2.4);
        word.setOpacity(0);
        var tp = tgt ? this._tgPosIn(tgt) : null;
        var acts = [cc.delayTime(0.08), cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.26, 1).easing(cc.easeBackOut())),
                    cc.rotateTo(0.05, -3), cc.rotateTo(0.09, 2.5), cc.rotateTo(0.07, 0), cc.delayTime(0.75)];
        if (tp) {
            // co dich = be ngang chu dich / be ngang chu do (do tren node, khong doan theo co chu)
            var k = Math.max(0.12, (tgt.getContentSize().width * tgt.getScale()) / vw('hln_w_hb'));
            acts.push(cc.callFunc(function () { trail(L, word, 3, cc.color(255, 70, 80), 0.45, 0.03, 10); }));
            acts.push(cc.spawn(cc.moveTo(0.45, tp.x, tp.y).easing(cc.easeSineInOut()), cc.scaleTo(0.45, k)));
            acts.push(cc.scaleTo(0.09, k * 1.3).easing(cc.easeSineOut()));
            acts.push(cc.scaleTo(0.11, k).easing(cc.easeSineIn()));
            acts.push(cc.fadeOut(0.15));
        } else {
            acts.push(cc.spawn(cc.fadeOut(0.3), cc.scaleTo(0.3, 0.6)));
        }
        acts.push(cc.removeSelf());
        word.runAction(cc.sequence(acts));
        r.runAction(cc.sequence(cc.delayTime(1.2), cc.fadeOut(0.3)));
        host.runAction(cc.sequence(cc.delayTime(2.25), cc.removeSelf()));
        bg.runAction(cc.sequence(cc.delayTime(2.25), cc.removeSelf()));
        return word;
    };

    /* =====================================================================
     * AN Q BICH +13 (mockup hl_queen)
     * ===================================================================== */

    // Q bich phong to tam (390,6 / 303,2) co 1,4 la goc nghieng -8; "+13" tam (535,3 / 326,4) rong 145
    // ba la con lai xoe duoi-phai Q bich (mockup: 9 / 5 / J ro) tam (394 / 218), (447 / 226), (489 / 214), nghieng -10 / 0 / 10
    var QN = { card: [390.6, 303.2], k: 1.4, rot: -8, num: [535.3, 326.4], numW: 145,
               fan: [[394, 218, -10], [447, 226, 0], [489, 214, 10]], fanK: 1.0 };
    var _ptsPrev = M._ptsFx;      // ban cua HeartsLinerTable (nap truoc) neu co

    /** Giu ca 4 la cua vong (HeartsTable._trickPreFx chi dua `_ptsFx` cac la CO diem) cho man +13. */
    var _prePrev = M._trickPreFx;
    M._trickPreFx = function (old, res) {
        this._hlnTrickOld = old;
        if (_prePrev) return _prePrev.call(this, old, res);
        return this._pt_trickPreFx(old, res);
    };

    /**
     * Vong co Q bich: man +13 (luat 16). Vong khac: ban TABLE / ban goc. Nhip theo TrickTable._collectRun (bat dau
     * o PTS_ALL): 0 Q bich bat len nghieng trong quang do, "+13" dap; PTS_ALL la thang rung; +0,85 bon la don giua;
     * +0,5 chong bai + chu "+13" bay ve nguoi an keo vet do; cham: vong avatar loe do, huy hieu nay.
     */
    M._ptsFx = function (items, tot, res) {
        var self = this, q = null, i;
        for (i = 0; i < items.length; i++) if (items[i].sp && items[i].sp.cardId === HeartsState.QUEEN_SPADES) q = items[i];
        if (!q || !has('hln_w_13')) {
            if (_ptsPrev) return _ptsPrev.call(this, items, tot, res);
            return this._pt_ptsFx(items, tot, res);
        }
        var L = this._hlnFxLayer(), sv = this._seat[res.winner];
        var host = nodeAt(L, 0, 0, 3);
        var sp = q.sp, qx = sx(this, QN.card[0]), qy = QN.card[1];
        // BAN SAO Q bich tren lop fx (DE LEN tia do - la that nam duoi lop fx nen tia cong sang se nhuom do mat la);
        // la that an di, van chay _collectRun cung 3 la kia (don giua roi bay) nhu cu
        var p0 = L.convertToNodeSpace(sp.getParent().convertToWorldSpace(sp.getPosition()));
        var qn = nodeAt(host, p0.x, p0.y, 5);
        qn.setScale(sp.getScale() || 1);
        qn.setRotation(sp.getRotation());
        qn.setCascadeOpacityEnabled(true);
        sp.setVisible(false);
        var au = fx.additive(img('hln_fx_orb'));
        au.setColor(PTS);
        au.setScale(au.getScale() * 230 / (HLN.IMG.hln_fx_orb.w * PX) / QN.k);
        au.setOpacity(0);
        qn.addChild(au, -3);
        au.runAction(cc.sequence(cc.fadeTo(0.25, 220), cc.delayTime(2.4), cc.fadeOut(0.3), cc.removeSelf()));
        var cp = new CardSprite(sp.cardId, true);
        cp.setCascadeOpacityEnabled(true);
        qn.addChild(cp, 1);
        var cg = fx.cardGlow(cp, PTS, CardSprite.W, CardSprite.H, true);
        cg.runAction(cc.sequence(cc.delayTime(2.9), cc.removeSelf()));
        qn.runAction(cc.spawn(cc.moveTo(0.3, qx, qy).easing(cc.easeBackOut()), cc.scaleTo(0.3, QN.k).easing(cc.easeBackOut()),
                              cc.rotateTo(0.3, QN.rot)));
        // ba la con lai: ban sao tren lop fx (la that an), luc don giua xoe duoi Q bich nhu mockup
        var old = this._hlnTrickOld || [], others = [], GA = HeartsTable.PTS_ALL + TrickTable.WIN_HILITE;
        this._hlnTrickOld = null;
        for (i = 0; i < old.length; i++) {
            var os = old[i].sp;
            if (!os || os === sp || TonkUi.gone(os)) continue;
            var po = L.convertToNodeSpace(os.getParent().convertToWorldSpace(os.getPosition()));
            var oc = new CardSprite(os.cardId, true);
            oc.setCascadeOpacityEnabled(true);
            oc.setPosition(po.x, po.y);
            oc.setScale(os.getScale() || 1);
            oc.setRotation(os.getRotation());
            host.addChild(oc, 6);                         // mockup: quat de len mep duoi Q bich
            os.setVisible(false);
            var f = QN.fan[Math.min(others.length, QN.fan.length - 1)];
            oc.runAction(cc.sequence(cc.delayTime(GA), cc.spawn(cc.moveTo(0.20, sx(this, f[0]), f[1]).easing(cc.easeSineInOut()),
                                                               cc.rotateTo(0.20, f[2]), cc.scaleTo(0.20, QN.fanK))));
            others.push(oc);
        }
        // tia + vong song + tia lua do
        var r = rays(host, qx + 30, qy, 0, 520, PTS, 0.05, 210);
        fx.shock(host, qx + 30, qy, 1, 1.9, 0.12, PTS);
        fx.shock(host, qx + 30, qy, 1, 1.3, 0.3, cc.color(255, 120, 120));
        fx.stars(host, qx + 40, qy, 2, 12, 260, 0.15, 0.4, cc.color(255, 110, 100));
        fx.twinkle(host, qx + 60, qy, 420, 260, 2, 0.1, 1.6, 0.35, 0.2, cc.color(255, 90, 80));
        fx.shake(L, 6, 0.15);
        snd('lose');
        // la co trong vong: "+1" nho do
        for (i = 0; i < items.length; i++) {
            if (items[i] === q) continue;
            var it = items[i], lb = T('+' + it.pts, 24, { color: cc.color(255, 90, 96), outline: cc.color(70, 0, 10), outlineW: 2 });
            lb.setPosition(it.sp.getPositionX(), it.sp.getPositionY() + 30);
            lb.setScale(0.1);
            host.addChild(lb, 5);
            lb.runAction(cc.sequence(cc.delayTime(0.3 + i * 0.05), cc.scaleTo(0.22, 1).easing(cc.easeBackOut()),
                                     cc.delayTime(0.8), cc.fadeOut(0.25), cc.removeSelf()));
        }
        // "+13" Codex dap ben phai Q bich
        var nx = sx(this, QN.num[0]), ny = QN.num[1];
        var num = slam(host, imgW('hln_w_13', QN.numW), nx, ny, 7, 0, 0.18, true);
        // moc bay (khop _collectRun): PTS_ALL + WIN_HILITE + 0,20 don + TRICK_PAUSE
        var tFly = HeartsTable.PTS_ALL + TrickTable.WIN_HILITE + 0.20 + HeartsTable.TRICK_PAUSE, FLY = 0.30;
        r.runAction(cc.sequence(cc.delayTime(tFly - 0.3), cc.fadeOut(0.3)));
        this.scheduleOnce(function () {
            if (TonkUi.gone(host)) return;
            // vet do theo chong bai (dau vet di cung duong cua _collectRun)
            var head = nodeAt(host, others.length ? sx(self, QN.fan[1][0]) : self.W / 2, others.length ? QN.fan[1][1] : self.midY, 1);
            for (var j = 0; j < others.length; j++) {
                if (TonkUi.gone(others[j])) continue;
                others[j].stopAllActions();
                others[j].runAction(cc.sequence(cc.delayTime(j * 0.03), cc.spawn(cc.moveTo(FLY, sv.ax, sv.ay).easing(cc.easeSineIn()),
                    cc.scaleTo(FLY, 0.3), cc.rotateTo(FLY, 0), cc.fadeOut(FLY)), cc.removeSelf()));
            }
            head.runAction(cc.sequence(cc.moveTo(FLY, sv.ax, sv.ay).easing(cc.easeSineIn()), cc.removeSelf()));
            trail(host, head, 2, PTS, FLY + 0.04, 0.018, 24);
            if (!TonkUi.gone(qn)) {
                qn.stopAllActions();
                qn.runAction(cc.sequence(cc.spawn(cc.moveTo(FLY + 0.04, sv.ax, sv.ay).easing(cc.easeSineIn()),
                                                  cc.scaleTo(FLY + 0.04, 0.35), cc.rotateTo(FLY + 0.04, 0),
                                                  cc.fadeTo(FLY + 0.04, 60)), cc.removeSelf()));
            }
            if (!TonkUi.gone(num)) {
                num.stopAllActions();
                num.runAction(cc.sequence(cc.spawn(cc.moveTo(FLY, sv.ax, sv.ay).easing(cc.easeSineIn()),
                                                   cc.scaleTo(FLY, 0.3), cc.fadeTo(FLY, 90)), cc.removeSelf()));
            }
        }, tFly);
        this.scheduleOnce(function () {
            // cham dat: diem that sang diem hien, huy hieu nay, vong avatar loe DO
            self._ptsShownSet();
            self._syncSeats();
            self._zoomCount(res.winner);
            if (TonkUi.gone(host)) return;
            var d = sv.d || (sv.g && sv.g.d) || 64;
            glow(host, sv.ax, sv.ay, 3, d * 1.9, PTS, 230, 0).runAction(cc.sequence(cc.delayTime(0.35), cc.fadeOut(0.4), cc.removeSelf()));
            fx.shock(host, sv.ax, sv.ay, 4, d * 1.6 / (HLN.IMG.hln_fx_ring.w * PX), 0, PTS);
            fx.stars(host, sv.ax, sv.ay, 4, 8, 90, 0, 0.35, cc.color(255, 120, 110));
            // mockup: nguoi an Q bich soc, mot bot khac (ben trai nguoi an, khong phai minh) cuoi
            if (self._emoShow) {
                if (res.winner > 0) self._emoShow(res.winner, 'shock');
                var lg = res.winner === 1 ? 3 : 1;
                if (lg !== res.winner && self._seat[lg]) self._emoShow(lg, 'laugh');
            }
            host.runAction(cc.sequence(cc.delayTime(1.0), cc.removeSelf()));
        }, tFly + FLY);
    };

    /* =====================================================================
     * SHOOT THE MOON (mockup hl_moon_me_f / hl_moon_bot_f) - goi tu _endFx
     * ===================================================================== */

    // minh: trang tam (445 / 268,5) d 213; chu hai dong tam y 268 / 208,3 rong 343; bang tim (438 / 132,5) 312 x 40
    // (chu co 24); may (445 / 248) rong 420. Bot: trang sau avatar nguoi ban d 174; chu y 293 / 231 rong 396; bang
    // (443 / 133) 322. Quat 13 co + Q bich tren ghe minh: tam quay (avatar + 142 / avatar - 286), R 290, -15..+31 do.
    var MN = { moon: [445, 268.5], moonD: 213, l1: 268, l2: 208.3, textW: 343, plate: [438, 132.5], plateW: 312,
               plateH: 40, plateSize: 24, cloud: [445, 262], cloudW: 470, star: 175,
               botMoonD: 174, botL1: 293, botL2: 231, botTextW: 396, botPlate: [443, 133], botPlateW: 322,
               botCloud: [444.5, 262], botCloudW: 460,
               fan: { dx: 142, dy: -286, r: 290, a0: -15, a1: 31, k: 0.82 } };

    /**
     * Chu "NAME SHOT / THE MOON!" (Codex k_moonw: YOU / SHOT / THE MOON! + ten bot neu co anh, khong thi chu code cung
     * kieu) - tra node tam giua, hai dong cach nhau `gap`; `oneLine` = mot dong (bang ket, kem trang khuyet).
     */
    function moonTitle(name, isMe, oneLine, gap) {
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var pieces = has('hln_w_m_shot') && has('hln_w_m_themoon');
        var nameNode, k, codeName = false;
        if (pieces) {
            if (isMe && has('hln_w_m_you')) nameNode = img('hln_w_m_you');
            else if (has('hln_w_mn_' + name)) nameNode = img('hln_w_mn_' + name);
            else {
                nameNode = serif(name, vh('hln_w_m_shot') * 0.92, cc.color(238, 230, 255), cc.color(74, 40, 140), 3);
                codeName = true;
                // 09/11: chu ten ve bang code - nguoi goi phong ca cum > 1 thi HLN.crisp ve lai o co that (khong mo)
                node.codeText = nameNode;
                node.codeSize = vh('hln_w_m_shot') * 0.92;
            }
            var shot = img('hln_w_m_shot'), moon = img('hln_w_m_themoon');
            var nw = isNaN(nameNode.getContentSize().width) ? 0 : nameNode.getContentSize().width * nameNode.getScale();
            var sw = vw('hln_w_m_shot'), mw = vw('hln_w_m_themoon'), sp = 14;
            if (oneLine) {
                var cw = has('hln_sh_crescent') ? vw('hln_sh_crescent') * 0.85 : 0;
                var tot = cw + (cw ? 6 : 0) + nw + sp + sw + sp + mw, x = -tot / 2;
                if (cw) {
                    var cr = img('hln_sh_crescent', 0.85);
                    cr.setPosition(x + cw / 2, 2);
                    node.addChild(cr, 1);
                    x += cw + 6;
                }
                nameNode.setPosition(x + nw / 2, 0); node.addChild(nameNode, 2); x += nw + sp;
                shot.setPosition(x + sw / 2, 0); node.addChild(shot, 2); x += sw + sp;
                moon.setPosition(x + mw / 2, 0); node.addChild(moon, 2);
                node.tw = tot;
            } else {
                // hai dong: chu sat nhu mockup (anh cat co le trong); ten bang chu code khong co le -> chua khe
                sp = codeName ? 12 : -2;
                var w1 = nw + sp + sw;
                nameNode.setPosition(-w1 / 2 + nw / 2, gap / 2); node.addChild(nameNode, 2);
                shot.setPosition(w1 / 2 - sw / 2, gap / 2); node.addChild(shot, 2);
                moon.setPosition(0, -gap / 2); node.addChild(moon, 2);
                node.tw = Math.max(w1, mw);
            }
            return node;
        }
        if (isMe && !oneLine && has('hln_w_moon_you')) {
            var w = img('hln_w_moon_you');
            node.addChild(w);
            node.tw = vw('hln_w_moon_you');
            return node;
        }
        var o1 = serif(oneLine ? (name + ' SHOT THE MOON!') : (name + ' SHOT'), 46, cc.color(238, 230, 255), cc.color(74, 40, 140), 3);
        node.addChild(o1);
        node.tw = o1.getContentSize().width;
        if (!oneLine) {
            o1.setPositionY(gap / 2);
            var o2 = serif('THE MOON!', 46, cc.color(238, 230, 255), cc.color(74, 40, 140), 3);
            o2.setPositionY(-gap / 2);
            node.addChild(o2);
            node.tw = Math.max(node.tw, o2.getContentSize().width);
        }
        return node;
    }

    /** Bang tim "EVERYONE ELSE +26" (Codex k_moon C, 9-slice) rong w cao h, chu code. */
    function moonPlate(txt, w, h, size) {
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        if (has('hln_sh_plate')) {
            var a = A('hln_sh_plate'), pk = h / vh('hln_sh_plate');
            var pl = HLN.slice9('hln_sh_plate', (w + 2 * HLN.PADU) / pk, a.h * PX);
            pl.setScale(pl.getScale() * pk);      // slice9 da co san scale PX - nhan, khong ghi de
            n.addChild(pl, 0);
        }
        var t = T(txt, size, { color: cc.color(46, 24, 84), shadow: false });
        t.setPosition(0, 1);
        HLN.fit(t, w - 40);
        n.addChild(t, 1);
        return n;
    }

    /**
     * Man SHOOT THE MOON ~3,3 s roi `cb`. det = state.lastHand (moon = ghe ban, sun >= 0 = an tron 13 vong).
     */
    M._hlnMoonFx = function (det, cb) {
        var self = this, s0 = det.moon, me = (s0 === 0), sun = det.sun >= 0;
        var pen = sun ? HeartsState.SUN_POINTS || 52 : HeartsState.HAND_POINTS;
        var W = this.W, H = this.H, i;
        var back = nodeAt(this, 0, 0, 35);          // duoi ghe: man toi + trang + tia + may
        var L = this._hlnFxLayer();
        var host = nodeAt(L, 0, 0, 4);              // tren ghe: chu, bang, quat bai, hoa giay, xu
        var dim = new cc.LayerColor(cc.color(4, 4, 18), W, H);
        dim.setOpacity(0);
        back.addChild(dim, 0);
        dim.runAction(cc.fadeTo(0.35, 125));
        var sv = this._seat[s0];
        var mx, my, md;
        if (me) { mx = sx(this, MN.moon[0]); my = MN.moon[1]; md = MN.moonD; }
        else {
            md = MN.botMoonD;
            mx = Math.max(md / 2 + 6, Math.min(W - md / 2 - 6, sv.ax));
            my = Math.min(H - md / 2 + 6, sv.ay);
        }
        // tia tim + quang + trang moc len
        // mockup: tia tim mo + quang mem (khong loa trang chu)
        var rr = rays(back, me ? mx : sx(this, 444.5), me ? my : 262, 1, me ? 700 : 640, MOON, 0.1, 125);
        glow(back, mx, my, 2, md * 1.7, MOON, 140, 0.05);
        if (has('hln_sh_moon')) {
            var mo = nodeAt(back, mx, my - 70, 3);
            mo.addChild(imgW('hln_sh_moon', md * (me ? 1.28 : 1.12)));   // anh co quang le: dia nhin thay ~ md
            mo.setScale(0.55);
            mo.setOpacity(0);
            mo.runAction(cc.sequence(cc.delayTime(0.05),
                cc.spawn(cc.fadeIn(0.35), cc.moveTo(0.75, mx, my).easing(cc.easeSineOut()), cc.scaleTo(0.75, 1).easing(cc.easeBackOut()))));
        }
        if (has('hln_sh_cloud')) {
            // may tim hai ben chu (mockup) - ca hai man dat may ngay sau dong chu tren
            var cy = me ? MN.cloud[1] : MN.botCloud[1], cw = me ? MN.cloudW : MN.botCloudW;
            var cl = nodeAt(back, sx(this, me ? MN.cloud[0] : MN.botCloud[0]), cy - 20, 4);
            var cli = imgW('hln_sh_cloud', cw);
            cli.setColor(cc.color(205, 180, 255));
            cl.addChild(cli);
            cl.setOpacity(0);
            cl.runAction(cc.sequence(cc.delayTime(0.3), cc.spawn(cc.fadeTo(0.4, 235), cc.moveBy(0.6, 0, 20).easing(cc.easeSineOut()))));
        }
        fx.twinkle(back, me ? mx : sx(this, 444.5), me ? my : 262, 620, 330, 5, 0.09, 2.6, 0.4, 0.3, cc.color(235, 225, 255));
        // chu tim bac dap giua ban
        var tx = sx(this, 444.5), l1 = me ? MN.l1 : MN.botL1, l2 = me ? MN.l2 : MN.botL2;
        var name = me ? 'YOU' : (this.names ? this.names[s0] : '');
        var title = moonTitle(name, me, false, l1 - l2);
        var tw = me ? MN.textW : MN.botTextW;
        var tk = title.tw ? Math.min(tw / title.tw, 1.4) : 1;
        if (!has('hln_w_m_shot') && me && has('hln_w_moon_you')) tk = tw / vw('hln_w_moon_you');
        title.setScale(tk);
        // 09/11 (anh: "Nhieu text bi mo co the do scale"): ten bot ngan (BEN x1,31) -> chu ten ve lai o co x tk
        if (title.codeText) HLN.crisp(title.codeText, title.codeSize, tk);
        var tnode = slam(host, title, tx, (l1 + l2) / 2, 6, 2.2, 0.35);
        fx.shock(host, tx, (l1 + l2) / 2, 4, 2.2, 0.45, MOON);
        fx.stars(host, tx, (l1 + l2) / 2, 5, 14, 300, 0.45, 0.5, cc.color(235, 225, 255));
        // ngoi sao + vet loe duoi chu
        flare(host, tx, me ? MN.star : 184, 5, 300, cc.color(230, 215, 255), 0.7);
        // bang EVERYONE ELSE +26 (+52 khi an tron 13 vong)
        var pt = sun ? ('ALL 13 TRICKS  -  EVERYONE ELSE +' + pen) : ('EVERYONE ELSE +' + pen);
        var pw = (me ? MN.plateW : MN.botPlateW) + (sun ? 120 : 0);
        var pl = moonPlate(pt, pw, MN.plateH, MN.plateSize);
        pl.setPosition(sx(this, me ? MN.plate[0] : MN.botPlate[0]), me ? MN.plate[1] : MN.botPlate[1]);
        host.addChild(pl, 6);
        pl.setOpacity(0);
        pl.setScale(0.3);
        pl.runAction(cc.sequence(cc.delayTime(0.75), cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.28, 1).easing(cc.easeBackOut()))));
        fx.sweep(pl, 0, 0, pw - 30, 44, 3, 1.15, WHITE);
        // hoa giay bac roi
        silverConfetti(host, W / 2, H + 10, 2, 22, W * 0.9, H, 0.4);
        silverConfetti(host, W / 2, H + 10, 2, 18, W * 0.9, H, 1.5);
        // vong tim quanh avatar nguoi ban + huy hieu 26 chuyen TIM
        var d = sv.d || (sv.g && sv.g.d) || 64;
        var halo = fx.additive(img('hln_fx_ring'));
        halo.setColor(MOON);
        var hs = halo.getScale() * d * 1.32 / (HLN.IMG.hln_fx_ring.w * PX);
        halo.setScale(hs * 0.6);
        halo.setPosition(sv.ax, sv.ay);
        halo.setOpacity(0);
        host.addChild(halo, 1);
        halo.runAction(cc.sequence(cc.delayTime(0.5), cc.spawn(cc.fadeIn(0.2), cc.scaleTo(0.3, hs).easing(cc.easeBackOut()))));
        glow(back, sv.ax, sv.ay, 5, d * 1.7, MOON, 170, 0.5);   // duoi ghe: khong phu trang mat avatar
        var badge = sv.cntBg || sv.cnt;
        if (badge && has('hln_sh_heart_moon')) {
            var bp = this._tgPosIn(badge);
            if (bp) {
                var bn = nodeAt(host, bp.x, bp.y, 8);
                var bw = (badge.getContentSize().width * badge.getScale()) || 24;
                if (!(bw > 4)) bw = 24;
                bn.addChild(imgW('hln_sh_heart_moon', Math.max(22, bw * 1.04)), 0);
                var bt = T('' + HeartsState.HAND_POINTS, Math.max(12, bw * 0.48), { color: WHITE, outline: MOON_INK, outlineW: 1.4 });
                bt.setPosition(0, 1);
                bn.addChild(bt, 1);
                bn.setScale(0.1);
                bn.runAction(cc.sequence(cc.delayTime(0.85), cc.scaleTo(0.18, 1.5).easing(cc.easeSineOut()),
                                         cc.scaleTo(0.16, 1).easing(cc.easeBackOut())));
                fx.stars(host, bp.x, bp.y, 9, 6, 50, 0.95, 0.3, MOON);
            }
        }
        if (me) {
            // quat 13 la co + Q bich toa tren ghe minh, vien do-hong
            var cards = [], c;
            for (c = 0; c < 13; c++) cards.push(HeartsState.SUIT_HEART * 13 + c);
            cards.push(HeartsState.QUEEN_SPADES);
            var F = MN.fan, px = sv.ax + F.dx, py = sv.ay + F.dy;
            glow(host, px + Math.sin(8 * Math.PI / 180) * F.r, py + F.r * 0.97, 1, 170, PTS, 80, 0.6);
            for (i = 0; i < cards.length; i++) {
                var ang = F.a0 + (F.a1 - F.a0) * i / (cards.length - 1), rad = ang * Math.PI / 180;
                var cs2 = new CardSprite(cards[i], true);
                cs2.setPosition(sv.ax, sv.ay);
                cs2.setScale(0.15);
                cs2.setOpacity(0);
                host.addChild(cs2, 3 + i);
                cs2.runAction(cc.sequence(cc.delayTime(0.55 + i * 0.05),
                    cc.spawn(cc.fadeIn(0.1), cc.moveTo(0.32, px + Math.sin(rad) * F.r, py + Math.cos(rad) * F.r).easing(cc.easeBackOut()),
                             cc.scaleTo(0.32, F.k), cc.rotateTo(0.32, ang))));
                if (cards[i] === HeartsState.QUEEN_SPADES) {
                    var qg = fx.cardGlow(cs2, PTS, null, null, true);
                    qg.setOpacity(200);
                }
            }
            // xu chay tu ba ghe kia ve minh (luat 20)
            for (var s = 1; s < 4; s++) {
                var o = this._seat[s];
                if (!o) continue;
                coinStream(host, o.ax, o.ay, sv.ax + 10, sv.ay + 6, 7, 10, 0.11, 0.9 + (s - 1) * 0.15,
                           s === 1 ? function (j) { if (j % 2 === 0) snd('coin'); } : null, 0.45);
            }
        } else {
            fx.twinkle(host, sv.ax, sv.ay, d * 2.2, d * 1.6, 2, 0.15, 2.2, 0.35, 0.6, MOON);
        }
        snd('fanfare');
        var T0 = 3.3;
        rr.runAction(cc.sequence(cc.delayTime(T0 - 0.4), cc.fadeOut(0.35)));
        back.runAction(cc.sequence(cc.delayTime(T0 - 0.35), cc.fadeOut(0.35), cc.removeSelf()));
        host.runAction(cc.sequence(cc.delayTime(T0 - 0.35), cc.fadeOut(0.35), cc.removeSelf()));
        host.setCascadeOpacityEnabled(true);
        back.setCascadeOpacityEnabled(true);
        this.scheduleOnce(function () { if (cb) cb(); }, T0);
        return tnode;
    };

    /**
     * Cuoi van (HeartsTable._handEnd -> _endFx): co nguoi ban trang thi man SHOOT THE MOON roi bang ket; van thuong
     * khong co bang ket VICTORY / DEFEAT moi van nua (art TgKit cu) - nghi ngan roi bang ket (mockup hl_result_f).
     */
    M._endFx = function (win, cb) {
        var self = this, det = this.state && this.state.lastHand;
        if (this._btns) {
            var bk = ['pass', 'play', 'hint'];
            for (var i = 0; i < bk.length; i++) if (this._btns[bk[i]]) this._btns[bk[i]].setVisible(false);
        }
        if (det && det.moon >= 0) { this._hlnMoonFx(det, cb); return; }
        this.scheduleOnce(function () { if (self.getParent() && cb) cb(); }, 0.35);
    };

    /**
     * Xu van (HeartsTable._awardCoins -> _tgCoinDelta): cong vao vi nhung GIU so vi (TABLE `_hlnHoldWallet`) va
     * KHONG bat toast - bang ket van hien "+33 COINS" roi xu bay ve vi, vi dem len (luat 20).
     */
    M._tgCoinDelta = function (delta) {
        delta = delta | 0;
        if (!delta) return;
        var from = CardProfile.coins();
        if (this._hlnHoldWallet) {
            this._hlnHoldWallet(true);
            if (this._coinLb && this._coinLb.setString) this._coinLb.setString('' + from);
        }
        CardProfile.addCoins(delta);
        this._hlnCoinFx = { from: from, to: from + delta };
        if (!this._hlnHoldWallet) this.refreshCoins();
    };

    /* =====================================================================
     * BANG KET VAN (mockup hl_result_f / hl_result_moon_f)
     * ===================================================================== */

    // do tren mockup (diem, so voi tam THAN khung). Van thuong: than 561 x 399 (tam y -27,8 so voi tam man), tam
    // tieu de duoi mep tren 14,5 rong 301 (chu 38); dau cot y +149,3 cao 20; hang y +116,9 buoc 35,3 rong 492; avatar x
    // -217 d 40; ten x -185 (trai); CARDS TAKEN x -10; THIS HAND x +114; MATCH x +203; dong luat y -16,8; xu y -40,5
    // (dong xu x -103 d 36, chu trai -72); x2 y -81 rong 208; NEXT HAND y -125 rong 310.
    var RES = { w: 561, h: 399, dy: -27.8, tDY: 14.5, tW: 301, tSize: 38,
                hdrY: 149.3, hdrH: 20, hdrSize: 12,
                cols: [[-244.8, -88.5], [-85.1, 64.8], [70.6, 158], [163.8, 241.9]],
                row0: 116.9, rowD: 35.3, rowW: 492, rowH: 32, avX: -217, avD: 40, nameX: -185, nameSize: 18,
                tookX: -10.2, tookSize: 17, handX: 114.3, matchX: 202.8, numSize: 22,
                lowY: -16.8, lowSize: 14, coinY: -40.5, coinX: -103, coinD: 36, coinTxtX: -78, coinSize: 35,
                sparkX: [-137, 118], x2Y: -81, x2W: 208, x2H: 42, x2Size: 20, nextY: -125, nextW: 310, nextH: 51,
                nextSize: 27 };
    // MOON: than 573 x 431 (tam y -26,3); tieu de duoi mep 11,5; dong tim y +153,6 rong 379; EVERYONE ELSE y +118,3
    // (chu 20); dau cot y +94,3; hang y +66,8 buoc 31,8 cao o 26,6; avatar x -209,5 d 38; o ten MINH (burgundy)
    // -191..-87; ten bot trai -173,6; o MOON tam -10 rong 103 cao 22; dong luat y -57,6 (gach hai ben); xu y -82,5;
    // nut hang ngang y -125,9: x2 tam -126,6 rong 176, NEXT tam +93,8 rong 232.
    var RESM = { w: 573, h: 431, dy: -26.3, tDY: 11.5, tW: 301, tSize: 38, moonY: 153.6, moonW: 430,
                 subY: 118.3, subSize: 20,
                 hdrY: 94.3, hdrH: 20, hdrSize: 12,
                 cols: [[-234, -85], [-80.4, 55], [59.6, 152], [155.7, 233]],
                 row0: 66.8, rowD: 31.8, cellH: 27, avX: -209.5, avD: 38, youCell: [-191, -87], nameX: -173.6,
                 nameSize: 18, tookX: -11, pillW: 103, pillWMe: 132, pillH: 22, pillSize: 15, handX: 107,
                 matchX: 195.6, numSize: 22,
                 lowY: -57.6, lowSize: 14, divL: [-234, -121.5], divR: [121.5, 237], coinY: -82.5, coinX: -100,
                 coinD: 38, coinTxtX: -70, coinSize: 35, sparkX: [-138, 135],
                 btnY: -125.9, x2X: -126.6, x2W: 176, nextX: 93.8, nextW: 232, btnH: 46, x2Size: 20, nextSize: 24 };

    function tookLabel(det, k) {
        var hn = det.hearts ? det.hearts[k] : 0, q = det.queen ? !!det.queen[k] : false;
        if (!hn && !q) return { s: 'CLEAN', q: false };
        if (!hn) return { s: 'QUEEN', q: true };
        return { s: hn + (hn === 1 ? ' HEART' : ' HEARTS') + (q ? ' +Q' : ''), q: q };
    }

    M._resultPanel = function (det, coins) {
        var self = this, st = this.state, i;
        var moon = det.moon >= 0, G = moon ? RESM : RES;
        var closed = false, p;
        var goNext = function () {
            if (closed) return;
            closed = true;
            if (!TonkUi.gone(p.node)) p.close();
            self._resultOpen = false;
            if (st.phase === 'MATCH_END') { self._matchEnd(); return; }
            self._tgNextHand(function () { self._newHand(); });
        };
        p = HLN.popup(this, G.w, G.h, { dy: G.dy, onBack: goNext, dim: 120 });
        var b = p.box;
        HLN.title(b, 'HAND ' + det.handNo, 0, G.h / 2 - G.tDY, { size: G.tSize, w: G.tW });
        var lo = Math.min(det.delta[0], det.delta[1], det.delta[2], det.delta[3]);
        var t0 = 0.25;
        // dong tim "YOU SHOT THE MOON!" + EVERYONE ELSE +26 (de xuat 4)
        if (moon) {
            var nm = det.moon === 0 ? 'YOU' : this.names[det.moon];
            var mt = moonTitle(nm, det.moon === 0, true, 0);
            var mk = mt.tw ? Math.min(G.moonW / mt.tw, 0.75) : 1;
            mt.setScale(mk);
            mt.setPosition(0, G.moonY);
            b.addChild(mt, 6);
            popIn(mt, 0.15, 0.3);
            fx.twinkle(b, 0, G.moonY, G.moonW, 40, 7, 0.2, 2.0, 0.3, 0.4, MOON);
            var pen = det.sun >= 0 ? (HeartsState.SUN_POINTS || 52) : HeartsState.HAND_POINTS;
            var sub = flat(det.sun >= 0 ? ('ALL 13 TRICKS  -  EVERYONE ELSE +' + pen) : ('EVERYONE ELSE +' + pen),
                       G.subSize, BURG, { black: true });
            sub.setPosition(0, G.subY);
            HLN.fit(sub, G.w - 80);
            b.addChild(sub, 6);
            fadeInAt(sub, 0.35);
            t0 = 0.45;
        }
        // dau cot
        var heads = ['PLAYER', 'CARDS TAKEN', 'THIS HAND', 'MATCH'];
        for (i = 0; i < 4; i++) {
            var c = G.cols[i], hx = (c[0] + c[1]) / 2, hw = c[1] - c[0];
            var hd = nodeAt(b, hx, G.hdrY, 3);
            if (has('hln_sh_hdr')) hd.addChild(HLN.slice9('hln_sh_hdr', hw + 2 * HLN.PADU, G.hdrH + 2 * HLN.PADU), 0);
            var ht = flat(heads[i], G.hdrSize, TEAL, { noto: true });
            HLN.fit(ht, hw - 10);
            hd.addChild(ht, 1);
            fadeInAt(hd, t0 - 0.1);
        }
        // hang tung nguoi (luat 19: vao lan luot, so dem len)
        for (i = 0; i < 4; i++) {
            var y = G.row0 - i * G.rowD, dl = t0 + i * 0.14, d = det.delta[i], low = (d === lo);
            var row = rowIn(b, 0, y, dl, 4);
            var tl = tookLabel(det, i);
            if (!moon) {
                if (has('hln_sh_row')) row.addChild(imgW('hln_sh_row', G.rowW), 0);
            } else {
                for (var ci = 0; ci < 4; ci++) {
                    var cc0 = G.cols[ci];
                    if (ci === 0 && i === det.moon) {
                        // o ten nguoi ban: o nen + o burgundy ten
                        if (has('hln_sh_cell')) {
                            var e0 = HLN.slice9('hln_sh_cell', cc0[1] - cc0[0] + 2 * HLN.PADU, G.cellH + 2 * HLN.PADU);
                            e0.setPosition((cc0[0] + cc0[1]) / 2, 0);
                            row.addChild(e0, 0);
                        }
                        if (has('hln_sh_cell_you')) {
                            var yc = G.youCell, e1 = HLN.slice9('hln_sh_cell_you', yc[1] - yc[0] + 2 * HLN.PADU, G.cellH - 4);
                            e1.setPosition((yc[0] + yc[1]) / 2, 0);
                            row.addChild(e1, 1);
                        }
                        continue;
                    }
                    if (has('hln_sh_cell')) {
                        var e = HLN.slice9('hln_sh_cell', cc0[1] - cc0[0] + 2 * HLN.PADU, G.cellH + 2 * HLN.PADU);
                        e.setPosition((cc0[0] + cc0[1]) / 2, 0);
                        row.addChild(e, 0);
                    }
                }
            }
            avatarAt(row, avKeyOf(this, i), G.avX, 0, G.avD, 3);
            // ten: thap nhat vang (minh), bot kem; bang MOON chu burgundy tren o kem
            var nmCol = moon ? (i === det.moon ? GOLD : BURG) : (low ? GOLD : CREAM), nt;
            if (moon && i === det.moon) {
                nt = serif(this.names[i], G.nameSize, GOLD, cc.color(60, 8, 14), 1.4);
                nt.setPosition((G.youCell[0] + G.youCell[1]) / 2, 1);
                HLN.fit(nt, G.youCell[1] - G.youCell[0] - 12);
            } else {
                if (moon) nt = flat(this.names[i], G.nameSize, BURG, { black: true, ax: 0 });
                else nt = T(this.names[i], G.nameSize, { black: true, color: nmCol, ax: 0, shadowColor: cc.color(20, 4, 8), shDY: 1.5 });
                nt.setPosition(G.nameX, 1);
                HLN.fit(nt, G.cols[0][1] - G.nameX - 6);
            }
            row.addChild(nt, 4);
            // CARDS TAKEN
            if (moon) {
                var mine = (i === det.moon);
                var pw = mine ? G.pillWMe : G.pillW;
                var pn = nodeAt(row, G.tookX, 0, 4);
                if (has('hln_sh_pill_moon')) pn.addChild(HLN.slice9('hln_sh_pill_moon', pw + 2 * HLN.PADU, G.pillH + 2 * HLN.PADU), 0);
                var ptx = flat(mine ? tl.s : 'MOON', G.pillSize, cc.color(56, 22, 86), { black: true });
                ptx.setPosition(0, 1);
                HLN.fit(ptx, pw - 14);
                pn.addChild(ptx, 1);
                popIn(pn, dl + 0.2);
            } else {
                var tcol = tl.s === 'CLEAN' ? CLEAN : cc.color(240, 66, 78);
                var tt = T(tl.s, G.tookSize, { black: true, color: tcol, shadowColor: cc.color(20, 4, 8), shDY: 1.5 });
                var tw0 = tt.getContentSize().width, qw = (tl.q && has('hln_sh_qs')) ? vw('hln_sh_qs') + 6 : 0;
                tt.setPosition(G.tookX - qw / 2, 1);
                row.addChild(tt, 4);
                if (qw) {
                    var qi = img('hln_sh_qs');
                    qi.setPosition(G.tookX - qw / 2 + tw0 / 2 + qw / 2 + 2, 0);
                    row.addChild(qi, 4);
                }
            }
            // THIS HAND (dem len) + MATCH
            var fmt = function (v) { return (v > 0 ? '+' : '') + v; };
            var hcol = d === 0 ? (moon ? cc.color(30, 140, 60) : CLEAN) : (moon ? RED_T : cc.color(240, 66, 78));
            var dt = moon ? flat(fmt(0), G.numSize, hcol, { black: true })
                          : T(fmt(0), G.numSize, { black: true, color: hcol, shadowColor: cc.color(20, 4, 8), shDY: 1.5 });
            dt.setPosition(G.handX, 1);
            row.addChild(dt, 4);
            HLN.countUp(dt, 0, d, 0.5, fmt, dl + 0.25);
            var mcol = low ? GOLD : (moon ? BURG : CREAM);
            var mtx = moon ? (low ? serif('' + st.score[i], G.numSize, GOLD, cc.color(110, 56, 8), 1.2)
                                  : flat('' + st.score[i], G.numSize, mcol, { black: true }))
                           : T('' + st.score[i], G.numSize, { black: true, color: mcol, shadowColor: cc.color(20, 4, 8), shDY: 1.5 });
            mtx.setPosition(G.matchX, 1);
            row.addChild(mtx, 4);
            if (low) fx.twinkle(row, 0, 0, G.rowW || 460, 24, 6, 0.3, 1.5, 0.25, dl + 0.4, GOLD);
        }
        var tB = t0 + 4 * 0.14 + 0.35;
        // LOWEST SCORE WINS AT 50
        var lw = flat('LOWEST SCORE WINS AT ' + st.target, G.lowSize, TEAL, { noto: true });
        lw.setPosition(0, G.lowY);
        b.addChild(lw, 5);
        fadeInAt(lw, tB - 0.1);
        if (moon && has('hln_sh_line')) {
            for (i = 0; i < 2; i++) {
                var dv = img('hln_sh_line'), dr = i ? G.divR : G.divL, dk = (dr[1] - dr[0]) / vw('hln_sh_line');
                dv.setScale(dv.getScale() * dk * (i ? -1 : 1), dv.getScale());
                dv.setPosition((dr[0] + dr[1]) / 2, G.lowY);
                b.addChild(dv, 5);
                fadeInAt(dv, tB - 0.1);
            }
        }
        // xu van: dong xu + "+33 COINS" vang, sao hai ben, xu bay ve vi (luat 20)
        var pend = this._hlnCoinFx;
        this._hlnCoinFx = null;
        if (coins) {
            var cn = nodeAt(b, 0, G.coinY, 6);
            var ctx = serif((coins > 0 ? '+' : '') + HLN.commas(coins) + ' COINS', G.coinSize,
                            coins > 0 ? GOLD : cc.color(230, 60, 70), coins > 0 ? GOLD_EDGE : cc.color(70, 0, 10), 2);
            var cwid = ctx.getContentSize().width;
            if (coins > 0) {
                ctx.setPosition(G.coinTxtX + cwid / 2, 0);
                var ck = (moon && has('hln_sh_coin_l')) ? 'hln_sh_coin_l' : 'hln_sh_coin';
                if (has(ck)) {
                    var co = img(ck);
                    co.setPosition(G.coinX, 0);
                    cn.addChild(co, 1);
                }
                for (i = 0; i < 2; i++) {
                    if (!has('hln_sh_spark')) break;
                    var spk = img('hln_sh_spark');
                    spk.setPosition(i ? G.coinTxtX + cwid + 18 : G.coinX - G.coinD / 2 - 16, 0);
                    cn.addChild(spk, 1);
                    spk.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, spk.getScale() * 1.25), cc.scaleTo(0.5, spk.getScale()))));
                }
            } else ctx.setPosition(0, 0);
            cn.addChild(ctx, 2);
            popIn(cn, tB);
            if (coins > 0) {
                fx.sweep(cn, G.coinTxtX + cwid / 2, 0, cwid + 40, 40, 3, tB + 0.3, GOLD);
                cn.runAction(cc.sequence(cc.delayTime(tB + 0.3), cc.callFunc(function () {
                    if (TonkUi.gone(b)) return;
                    var wp = b.convertToWorldSpace(cc.p(G.coinX, G.coinY));
                    var lp = self.convertToNodeSpace(wp);
                    self._flyCoins(lp.x, lp.y, Math.min(10, 4 + Math.round(coins / 20)), function () {
                        if (pend) walletUp(self, pend.from, pend.to);
                        holdWallet(self, false);
                    });
                })));
            } else {
                cn.runAction(cc.sequence(cc.delayTime(tB + 0.3), cc.callFunc(function () {
                    if (pend) walletUp(self, pend.from, pend.to);
                    holdWallet(self, false);
                })));
            }
        } else holdWallet(this, false);
        // nut
        var over = (st.phase === 'MATCH_END');
        var label = over ? 'RESULTS' : 'NEXT HAND';
        var next, x2 = null;
        if (moon) {
            next = HLN.button(b, 'rose', label, G.nextW, goNext, { h: G.btnH, size: G.nextSize });
            next.setPosition(coins > 0 ? G.nextX : 0, G.btnY);
            if (coins > 0) {
                x2 = this._hlnX2(p, b, coins, G.x2W, G.btnH, G.x2Size);
                x2.setPosition(G.x2X, G.btnY);
            }
        } else {
            next = HLN.button(b, 'rose', label, G.nextW, goNext, { h: G.nextH, size: G.nextSize });
            next.setPosition(0, G.nextY);
            if (coins > 0) {
                x2 = this._hlnX2(p, b, coins, G.x2W, G.x2H, G.x2Size);
                x2.setPosition(0, G.x2Y);
            }
        }
        popIn(next, tB + 0.2);
        if (x2) popIn(x2, tB + 0.12);
        this._countdownButton(p.node, next, label, goNext);
        return p;
    };

    /**
     * x2 COIN (nut kem huy hieu video): bam = xem video (dung dem nguoc NEXT HAND), xong cong them dung so vua thang,
     * xu bay ve vi, vi dem len, nut tan.
     */
    M._hlnX2 = function (p, b, amount, w, h, size) {
        var self = this, busy = false, done = false, holder = p.node;
        var bt = HLN.button(b, 'video', 'x2 COIN', w, function () {
            if (busy || done) return;
            busy = true;
            holder._cdHold = true;
            bt.setLabel('LOADING');
            CardAds.reward('hearts_x2', function (ok) {
                busy = false;
                if (TonkUi.gone(bt)) return;
                holder._cdHold = false;
                if (!ok) { bt.setLabel('NO VIDEO'); return; }
                done = true;
                var before = CardProfile.coins();
                CardProfile.addCoins(amount);
                holdWallet(self, true);
                bt.setLabel('+' + HLN.commas(amount));
                var wp = bt.getParent().convertToWorldSpace(bt.getPosition());
                var lp = self.convertToNodeSpace(wp);
                self._flyCoins(lp.x, lp.y, Math.min(10, 4 + Math.round(amount / 40)), function () {
                    walletUp(self, before, before + amount);
                    holdWallet(self, false);
                });
                bt.runAction(cc.sequence(cc.delayTime(0.6), cc.spawn(cc.scaleTo(0.18, 1.2), cc.fadeOut(0.18)), cc.removeSelf()));
            });
        }, { h: h, size: size, iconRight: true });     // mockup hl_result_f: icon video BEN PHAI chu
        bt.vis.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.4), cc.scaleTo(0.12, 1.06), cc.scaleTo(0.14, 1))));
        return bt;
    };

    /* =====================================================================
     * REDO TRICK (de xuat 6, mockup hl_redo_f): khong tam ruy-bang, dong do la tieu de
     * ===================================================================== */

    // than 488 x 242 (tam y -11); dong do y +56,7 (Merriweather 26, rong 399); dong 2 y +16,8 (18); dong 3 y -5,2 (12);
    // nut y -57,3: REDO x -102,7 rong 185, KEEP IT x +101,3 rong 189
    var RD = { w: 488, h: 242, dy: -11, tY: 56.7, tSize: 30, l2Y: 16.8, l2Size: 20, l3Y: -5.2, l3Size: 13,
               btnY: -57.3, redoX: -102.7, redoW: 185, keepX: 101.3, keepW: 189, btnH: 58, keepH: 58, btnSize: 26 };

    M._offerRedo = function (res) {
        var self = this;
        if (this.replayLeft <= 0 || res.winner !== 0) return false;
        if (res.points < HeartsDefs.REPLAY_MIN_PTS || !this._snapTrick) return false;
        this.mode = 'WAIT';
        this.busy = true;
        var keep = function () { self._stepTurn(); };
        var p = HLN.popup(this, RD.w, RD.h, { dy: RD.dy, onBack: keep });
        var b = p.box;
        var tt = T('THAT TRICK COST YOU ' + res.points, RD.tSize, { black: true, color: cc.color(146, 16, 32), shadow: false });
        tt.setPosition(0, RD.tY);
        HLN.fit(tt, RD.w - 60);
        b.addChild(tt, 4);
        popIn(tt, 0.12, 0.4);
        var l2 = flat('WATCH A VIDEO TO PLAY IT AGAIN', RD.l2Size, TEAL, { noto: true });
        l2.setPosition(0, RD.l2Y);
        HLN.fit(l2, RD.w - 60);
        b.addChild(l2, 4);
        fadeInAt(l2, 0.3);
        var l3 = flat('ONCE PER MATCH  -  BOTS WILL REPLY DIFFERENTLY', RD.l3Size, cc.color(150, 28, 40), { bold: true });
        l3.setPosition(0, RD.l3Y);
        HLN.fit(l3, RD.w - 60);
        b.addChild(l3, 4);
        fadeInAt(l3, 0.42);
        var redo = HLN.button(b, 'video', 'REDO TRICK', RD.redoW, function () {
            p.close();
            CardAds.reward('hearts_redo', function (ok) {
                if (ok) self._doRedo();
                else { self._toast('NO VIDEO RIGHT NOW'); self._stepTurn(); }
            });
        }, { h: RD.btnH, size: RD.btnSize });
        redo.setPosition(RD.redoX, RD.btnY);
        popIn(redo, 0.5);
        redo.vis.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.3), cc.scaleTo(0.12, 1.06), cc.scaleTo(0.14, 1))));
        var kb = HLN.button(b, 'navy', 'KEEP IT', RD.keepW, function () { p.close(); keep(); }, { h: RD.keepH, size: RD.btnSize + 4 });
        kb.setPosition(RD.keepX, RD.btnY);
        popIn(kb, 0.58);
        // dong do dap nhe nhu nhip tim (action luat 19) + vet sang quet qua nut REDO
        tt.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
            if (TonkUi.gone(tt)) return;
            var k = tt.getScale();
            tt.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.12, k * 1.05), cc.scaleTo(0.16, k), cc.delayTime(1.3))));
        })));
        return true;
    };

    /* =====================================================================
     * VICTORY / DEFEAT cuoi tran (mockup hl_win / hl_lose)
     * ===================================================================== */

    // VICTORY: than 511 x 405 (tam y -33,6); chu tam +221,6; MATCH CHAMPION +150,5 (15); vuong mien +140; ten +114
    // (42, vang); gach hai ben -129..-60 / +70..+137; dong phu +85 (14); hang +50,3 buoc 36,3 (vang 425 x 40,5, kem
    // 424 x 33,6); hang: chu hang x -172,7, huy chuong -116 (34), avatar -57,6 (39), ten -17,6 (trai), PTS +186 (phai)
    // co 17; xu y -99,5 (dong xu -109, chu tam +36,7 co 30); nut y -147,6: NEW -101,9 rong 194, LOBBY +103 rong 189
    var WIN = { w: 511, h: 405, dy: -33.6, word: 221.6, wordW: 198, champ: 150.5, champSize: 15, crown: [0, 140],
                name: 114, nameSize: 42, divL: [-129.4, -60], divR: [70, 137], sub: 85, subSize: 13,
                row0: 50.3, rowD: 36.3, gold: [425, 40.5], cream: [424, 33.6], rankX: -172.7, medalX: -116, medalD: 34,
                avX: -57.6, avD: 40, nameX: -17.6, ptsX: 186, rowSize: 19,
                coinY: -99.5, pileX: -109, coinTxt: 36.7, coinSize: 30,
                btnY: -147.6, btnX: [-101.9, 103], btnW: [194, 189], btnH: 47, btnSize: 25 };
    // DEFEAT: than 568 x 405 (tam y -20,8); bang ruy-bang +194,4 rong 321; MATCH CHAMPION +148; ten +120,4 (38) co
    // vuong mien BEN TRAI; dong phu +92,6; hang +53,8 buoc 47,3 (vang 476 x 47,5, kem 476 x 40,5); hang x -195,
    // huy chuong -128,5 (44), avatar -68,3 (51), ten -28,4, PTS +215,9 co 23; nut y -150,5: NEW -112,8 rong 209,5,
    // LOBBY +108,8 rong 208 cao 49
    var LOSE = { w: 568, h: 405, dy: -20.8, word: 194.4, wordW: 321, champ: 148, champSize: 15, name: 120.4,
                 nameSize: 38, sub: 92.6, subSize: 13,
                 row0: 53.8, rowD: 47.3, gold: [476, 47.5], cream: [476, 40.5], rankX: -195, medalX: -128.5, medalD: 44,
                 avX: -68.3, avD: 51, nameX: -28.4, ptsX: 215.9, rowSize: 23,
                 btnY: -148.5, btnX: [-112.8, 108.8], btnW: [209.5, 208], btnH: 52, btnSize: 27 };
    var RANK = ['1ST', '2ND', '3RD', '4TH'];

    M._matchOverPanel = function (o) {
        var self = this, n = o.names.length, i;
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
        rows.sort(function (a, b) {
            return (o.lowWins ? a.chips - b.chips : b.chips - a.chips) ||
                   (o.seat0LastOnTie ? (a.seat === 0) - (b.seat === 0) : 0) || a.seat - b.seat;
        });
        var champ = rows[0].seat, won = !!o.won, G = won ? WIN : LOSE;
        if (won && o.gain) {
            holdWallet(this, true);
            if (this._hlnHoldWallet && this._coinLb && this._coinLb.setString) this._coinLb.setString('' + (CardProfile.coins() - o.gain));
        }
        var p = HLN.popup(this, G.w, G.h, { dy: G.dy, dim: 150 });
        var b = p.box;
        // chu VICTORY / DEFEAT tren mep (tia vang + hoa giay vang hong; thua: lang, vet sang lanh)
        var wk = won ? 'hln_w_victory' : 'hln_w_defeat';
        if (won) {
            rays(b, 0, G.word - 20, -1, 620, GOLD, 0.1, 200);
            glow(b, 0, G.word, -1, 300, cc.color(255, 200, 110), 170, 0.1);
            // hoa giay: bung tu chu VICTORY (2 dot) + mua roi tu dinh man 3 dot (luon co hoa giay tren man)
            burstConfetti(b, 0, G.word, 8, 26, 330, 0.18);
            burstConfetti(b, 0, G.word, 8, 18, 280, 1.4);
            for (var cw = 0; cw < 3; cw++) fx.confetti(p.node, this.W / 2, this.H + 10, 3, 18, this.W * 0.95, this.H, 0.1 + cw * 1.3);
            fx.twinkle(b, 0, G.word, 380, 120, 8, 0.12, 0, 0.5, 0.4, GOLD);
            snd('fanfare');
        } else {
            snd('lose');
        }
        var word = has(wk) ? imgW(wk, G.wordW) : serif(won ? 'VICTORY' : 'DEFEAT', 56, won ? GOLD : cc.color(170, 180, 200), cc.color(20, 20, 40), 3);
        var wn = slam(b, word, 0, G.word, 9, 0, 0.1, true);
        if (!won) fx.sweep(wn, 0, 0, G.wordW - 40, 70, 5, 0.8, cc.color(200, 215, 255));
        // MATCH CHAMPION + ten
        var ch = nodeAt(b, 0, 0, 7);
        fadeInAt(ch, 0.35);
        var ct = T('MATCH CHAMPION', G.champSize, { black: true, color: BURG, shadow: false });
        ct.setPosition(0, G.champ);
        ch.addChild(ct, 1);
        var cname = o.names[champ];
        var cn = serif(cname, G.nameSize, GOLD, GOLD_EDGE, 2.2);
        HLN.fit(cn, 300);
        cn.setPosition(0, G.name);
        ch.addChild(cn, 2);
        var cwid = cn.getContentSize().width * cn.getScale();
        if (won) {
            if (has('hln_sh_crown')) {
                var cr = HLN.put(ch, 'hln_sh_crown', G.crown[0], G.crown[1], 3);
                cr.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.6, -6).easing(cc.easeSineInOut()),
                                                          cc.rotateTo(0.6, 6).easing(cc.easeSineInOut()))));
            }
            if (has('hln_sh_div')) {
                for (i = 0; i < 2; i++) {
                    var dr = i ? G.divR : G.divL, dv = img('hln_sh_div'), dk = (dr[1] - dr[0]) / vw('hln_sh_div');
                    dv.setScale(dv.getScale() * dk * (i ? -1 : 1), dv.getScale() * dk);
                    dv.setPosition((dr[0] + dr[1]) / 2, G.name);
                    ch.addChild(dv, 1);
                }
            }
        } else if (has('hln_sh_crown_l') || has('hln_sh_crown')) {
            var ck = has('hln_sh_crown_l') ? 'hln_sh_crown_l' : 'hln_sh_crown';
            var cr2 = HLN.put(ch, ck, -cwid / 2 - vw(ck) / 2 - 8, G.name, 3);
            cr2.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.5), cc.rotateTo(0.1, -8), cc.rotateTo(0.12, 6), cc.rotateTo(0.1, 0))));
        }
        var sub = T(o.sub || '', G.subSize, { color: cc.color(120, 22, 34), shadow: false });
        sub.setPosition(0, G.sub);
        HLN.fit(sub, G.w - 60);
        ch.addChild(sub, 1);
        // hang xep hang
        var fmt = o.fmt || function (v) { return HLN.commas(v); };
        for (i = 0; i < n; i++) {
            var rw = rows[i], y = G.row0 - i * G.rowD, dl0 = 0.5 + i * 0.14;
            var row = rowIn(b, 0, y, dl0, 4);
            var gold = (i === 0);
            var rk = won ? (gold ? 'hln_sh_wrow_gold' : 'hln_sh_wrow') : (gold ? 'hln_sh_lrow_gold' : 'hln_sh_lrow');
            var sz = gold ? G.gold : G.cream;
            if (has(rk)) {
                var ri = img(rk);
                ri.setScale(ri.getScale() * sz[0] / vw(rk), ri.getScale() * sz[1] / vh(rk));
                row.addChild(ri, 0);
            }
            var rt = T(RANK[i] || ((i + 1) + 'TH'), G.rowSize, { black: true, color: BURG, shadow: false });
            rt.setPosition(G.rankX, 0);
            row.addChild(rt, 3);
            var mk = 'hln_sh_medal' + (i + 1);
            if (has(mk) && (i < 3 || !won)) {
                var md = imgW(mk, G.medalD);
                md.setPosition(G.medalX, 0);
                row.addChild(md, 3);
                popIn(md, dl0 + 0.2, 0.3);
            }
            avatarAt(row, (o.avKeys && o.avKeys[rw.seat]) || avKeyOf(this, rw.seat), G.avX, 0, G.avD, 3);
            var nm = T(o.names[rw.seat], G.rowSize, { black: true, color: BURG, shadow: false, ax: 0 });
            nm.setPosition(G.nameX, 0);
            HLN.fit(nm, (won ? 160 : 130));
            row.addChild(nm, 3);
            var vl = T(fmt(0), G.rowSize, { black: true, color: BURG, shadow: false, ax: 1 });
            vl.setPosition(G.ptsX, 0);
            row.addChild(vl, 3);
            HLN.countUp(vl, 0, rw.chips, 0.6, fmt, dl0 + 0.2);
            if (gold) {
                fx.twinkle(row, 0, 0, sz[0], 24, 5, 0.25, 0, 0.3, dl0 + 0.4, GOLD);
                fx.sweep(row, 0, 0, sz[0] - 20, sz[1] + 10, 5, dl0 + 0.35, cc.color(255, 240, 200));
            }
        }
        var tEnd = 0.5 + n * 0.14 + 0.4;
        if (won && o.gain) {
            var gn = nodeAt(b, 0, G.coinY, 6);
            if (has('hln_sh_pile')) HLN.put(gn, 'hln_sh_pile', G.pileX, 0, 0);
            var gt = serif('+' + HLN.commas(o.gain) + ' COINS', G.coinSize, GOLD, GOLD_EDGE, 2.2);
            gt.setPosition(G.coinTxt, 0);
            HLN.fit(gt, 280);
            gn.addChild(gt, 1);
            gn.setScale(0.2);
            gn.setOpacity(0);
            gn.runAction(cc.sequence(cc.delayTime(tEnd),
                cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
                cc.callFunc(function () {
                    if (TonkUi.gone(b)) return;
                    var wp = b.convertToWorldSpace(cc.p(G.pileX, G.coinY));
                    var lp = self.convertToNodeSpace(wp);
                    var to = CardProfile.coins();
                    self._flyCoins(lp.x, lp.y, 8, function () {
                        walletUp(self, to - o.gain, to);
                        holdWallet(self, false);
                    });
                })));
            fx.sweep(gn, G.coinTxt, 0, 260, 44, 3, tEnd + 0.35, GOLD);
            fx.twinkle(b, G.pileX, G.coinY, 80, 40, 7, 0.25, 0, 0.35, tEnd + 0.3, GOLD);
        }
        var bts = o.buttons || [];
        for (i = 0; i < bts.length && i < 2; i++) {
            (function (bt, k) {
                var nb = HLN.button(b, k === 0 ? 'rose' : 'navy', bt.label, G.btnW[k], function () { p.close(); if (bt.cb) bt.cb(); },
                                    { size: G.btnSize, h: G.btnH });
                nb.setPosition(G.btnX[k], G.btnY);
                popIn(nb, tEnd + 0.15 + k * 0.08);
            })(bts[i], i);
        }
        p.node._onBack = function () { p.close(); if (bts[1] && bts[1].cb) bts[1].cb(); };
        return p.node;
    };
})();
