/**
 * Tonk - TonkHarlemShow.js - khoanh khac trong van cua ban HARLEM NIGHTS (tim nguoi, START!, HAND x OF y, chu DROP
 * dap, hop DROP?, lat bai cuoi van, CAUGHT! / TONK! / WENT OUT!, bang ket van, HUY DROP, VICTORY / DEFEAT, het xu).
 * Tron vao `TonkHarlem.table` nhu TonkHarlemTable.js: ghi de ham TonkTable / TgKit cung ten, GIU NGUYEN logic (thu tu
 * goi, coin, quang cao, dem nguoc) - chi doi hinh theo bo mockup anh duyet 03/11/2026 (tk_finding, tk_start, tk_confirm,
 * tk_reveal, tk_caught, tk_tonk, tk_result, tk_undo, tk_win, tk_lose, tk_broke, tk_titles).
 *
 * Anh: res/TonkHarlem/sh/ (tonk-reskin-art/cut/cut_show.py + cut_titles.py: tam tach Codex cua chinh mockup / to chu
 * tieu de). Toa do trong bang = diem thiet ke do tren mockup (px / 1,728), tinh tu tam khung.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {
    var TH = TonkHarlem, PX = TH.PX;
    var M = TH.table || {};
    TH.table = M;

    TH.add({
        th_sh_row_hi: { f: 'sh/row_hi.webp', w: 804, h: 75 },
        th_sh_row: { f: 'sh/row.webp', w: 795, h: 70 },
        th_sh_undo: { f: 'sh/undo.webp', w: 390, h: 100 },
        th_sh_rays: { f: 'sh/rays.webp', w: 331, h: 105, s: 2 },
        // 05/11 lan 3 (anh: "phia sau vuong mien co hinh chu nhat mo"): anh cu co lop mu alpha 30-50 phu ca o 98 x 73
        // -> Codex ve lai nen trong suot, than giu 68 px (r0511c/cut_crown.py).
        th_sh_crown: { f: 'sh/crown.webp', w: 74, h: 53 },
        th_sh_rank1: { f: 'sh/rank1.webp', w: 772, h: 114 },
        th_sh_rank2: { f: 'sh/rank2.webp', w: 760, h: 102 },
        th_sh_rank3: { f: 'sh/rank3.webp', w: 757, h: 103 },
        th_sh_coins: { f: 'sh/coins.webp', w: 179, h: 95 },
        th_sh_badge: { f: 'sh/badge.webp', w: 83, h: 82 },
        th_sh_plate_mid: { f: 'sh/plate_mid.webp', w: 843, h: 269 },
        th_sh_ring_pts: { f: 'sh/ring_pts.webp', w: 158, h: 166 },
        th_sh_pill_pts: { f: 'sh/pill_pts.webp', w: 136, h: 63 },
        th_sh_pill_red: { f: 'sh/pill_red.webp', w: 136, h: 63 },
        th_sh_banner_red: { f: 'sh/banner_red.webp', w: 862, h: 129 },
        // khung sang om tay bai luc minh thang CAUGHT: 9-slice (vien sang cach mep anh ~25 px), co theo tay bai (05/11)
        th_sh_glow_hand: { f: 'sh/glow_hand.webp', w: 450, h: 195, s: 2, ins: [70, 62, 70, 62] },
        // bang den vien vang man TONK (lay tu tam Codex tonk_plq cua mockup tk_tonk, bo hai dai xu dung im - 05/11)
        th_sh_tonk_board: { f: 'sh/tonk_board.webp', w: 784, h: 135 },
        // dong xu don Codex (bay khi thang TONK / nhan thuong - luat "xu bay to va da")
        th_fx_coin: { f: 'fx/coin.webp', w: 100, h: 101 },
        // 05/11 lan 3: dai quay FINDING = o VUONG cua chinh 24 avatar doi thu (6 x 4 o 112 px, thu tu av_f_01..12,
        // av_m_01..12; cung o cat voi av/*.webp - tonk-reskin-art/r0511c/mk_reel.py), thay hai tam disc_a / disc_b.
        th_sh_reel: { f: 'sh/reel.webp', w: 672, h: 448 },
        th_sh_hit_tag: { f: 'sh/hit_tag.webp', w: 98, h: 89 },
        th_sh_lock: { f: 'sh/lock.webp', w: 76, h: 51 },
        th_sh_card_glow: { f: 'sh/card_glow.webp', w: 176, h: 223 },
        th_sh_btn_long: { f: 'sh/btn_long.webp', w: 398, h: 79, ins: [44, 0, 44, 0] },
        th_sh_champ: { f: 'sh/champ.webp', w: 711, h: 124 },
        th_sh_lrow: { f: 'sh/lrow.webp', w: 756, h: 74 },
        th_sh_lrow_me: { f: 'sh/lrow_me.webp', w: 757, h: 73 },
        th_sh_lcrown: { f: 'sh/lcrown.webp', w: 69, h: 51 },
        th_sh_ugrid: { f: 'sh/ugrid.webp', w: 790, h: 223 },
        // chu tieu de (to tk_titles, giu 1:1 px)
        th_sh_t_start: { f: 'sh/t_start.webp', w: 654, h: 263 },
        th_sh_t_tonk: { f: 'sh/t_tonk.webp', w: 712, h: 280 },
        th_sh_t_drop: { f: 'sh/t_drop.webp', w: 577, h: 231 },
        th_sh_t_caught: { f: 'sh/t_caught.webp', w: 692, h: 219 },
        th_sh_t_victory: { f: 'sh/t_victory.webp', w: 708, h: 258 },
        th_sh_t_defeat: { f: 'sh/t_defeat.webp', w: 688, h: 242 },
        th_sh_t_wentout: { f: 'sh/t_wentout.webp', w: 678, h: 208 },
        th_sh_t_hand: { f: 'sh/t_hand.webp', w: 686, h: 215 },
        // 05/11 (anh: "drop ma thang lai hien text Drop"): chu ket van khi tay DROP thap nhat thang
        th_sh_t_lowhand: { f: 'sh/t_lowhand.webp', w: 760, h: 155 }
    });
    (function () { for (var k = 1; k <= 9; k++) TH.add((function (o) { o['th_sh_conf' + k] = { f: 'sh/conf' + k + '.webp', w: 32, h: 33 }; return o; })({})); })();

    var CREAM = cc.color(255, 240, 214), SH = cc.color(16, 6, 0), GOLD = TH.GOLD;
    var HEAD = cc.color(226, 176, 96), LOSS = cc.color(240, 100, 86), MEDAL = cc.color(84, 46, 10);

    /** Tieng chung game bai (CardSnd.js) - thieu module (ban cu / harness) thi im. */
    function snd(name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); }
    function duck(ms) { if (typeof CardSnd !== 'undefined') CardSnd.duck(ms); }

    function has(k) {
        var a = TonkUi.IMG[k];
        if (!a) return false;
        try { return jsb.fileUtils.isFileExist((a.dir || TH.DIR) + a.f); } catch (e) { return true; }
    }
    function txt(p, s, size, x, y, o) {
        o = o || {};
        if (!o.shadowColor) o.shadowColor = SH;
        if (o.shDY === undefined) o.shDY = 2;
        var t = TH.text(s, size, o);
        t.setPosition(x, y);
        p.addChild(t, o.z || 4);
        return t;
    }
    function fit(t, maxW) {
        var w = t.getContentSize().width;
        if (w > maxW) t.setScale(maxW / w);
        return t;
    }
    /** Anh tieu de rong `w` diem (anh luu 1:1 px to tk_titles). */
    function art(key, w) {
        var sp = TonkUi.sprite(key);
        sp.setScale(w / TonkUi.IMG[key].w);
        return sp;
    }
    function avOf(self, seat, d) {
        var sv = self._seat && self._seat[seat];
        var k = sv && sv.avKey;
        if (k && TonkUi.IMG[k]) return TonkUi.icon(k, d, d);
        return (seat === 0) ? TonkUi.icon('avatar_me', d, d) : TonkUi.avatar(seat, d);
    }
    function comma(n) {
        var neg = n < 0, s = '' + Math.abs(Math.round(n)), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (neg ? '-' : '') + s + out;
    }
    function signed(n) { return (n > 0 ? '+' : '') + comma(n); }

    /** Dap vao giua: nho -> qua co -> dung, giu `hold` giay, mo di roi go node + goi cb. */
    function slam(node, k, hold, cb, owner) {
        node.setCascadeOpacityEnabled(true);
        node.setScale(k * 2.6);
        node.setOpacity(0);
        node.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.26, k * 0.94).easing(cc.easeIn(2))),
            cc.scaleTo(0.12, k).easing(cc.easeBackOut()),
            cc.delayTime(hold),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, k * 1.08)),
            cc.callFunc(function () {
                node.removeFromParent(true);
                if (cb && (!owner || owner.getParent())) cb();
            })));
    }

    /** Tam ghe (vong avatar) cua `seat` tren ban Harlem: 0 = minh (duoi-trai), 1 = trai, 2 = phai (dich theo man rong). */
    function ringXY(t, seat) {
        var G = TH.G;
        if (seat === 0) return { x: G.ringMe[0], y: G.ringMe[1] };
        if (seat === 1) return { x: G.ringL[0], y: G.ringL[1] };
        return { x: G.ringR[0] + (t.W - 889), y: G.ringR[1] };
    }
    /** `n` manh giay mau Codex roi tu `top` (rong `w` quanh x), roi xa `fall` du, rai trong `span` giay, tu go. */
    function confetti(parent, x, top, w, fall, z, n, span) {
        for (var i = 0; i < n; i++) {
            var cf = TH.img('th_sh_conf' + (1 + i % 9));
            cf.setPosition(x + (Math.random() - 0.5) * w, top);
            cf.setRotation(Math.random() * 360);
            parent.addChild(cf, z);
            cf.runAction(cc.sequence(cc.delayTime(Math.random() * span),
                cc.spawn(cc.moveBy(1.8 + Math.random() * 0.8, (Math.random() - 0.5) * 120, -fall).easing(cc.easeSineIn()),
                         cc.rotateBy(2.4, 240 + Math.random() * 360)),
                cc.removeSelf()));
        }
    }
    /**
     * Mot dong xu Codex `D` diem trong node giu (lat xoay = co gian ngang sprite CON, RepeatForever ngoai cung, lech
     * pha moi dong). Tra node giu (cascade opacity) - chua gan cha.
     */
    function coinNode(D) {
        var h = new cc.Node();
        h.setCascadeOpacityEnabled(true);
        var c = TonkUi.sprite('th_fx_coin'), k = D / TonkUi.IMG.th_fx_coin.w;
        c.setScale(k);
        c.setScaleX(k * (0.2 + Math.random() * 0.8));
        h.addChild(c);
        var ph = 0.12 + Math.random() * 0.08;
        c.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, k * 0.12, k).easing(cc.easeSineIn()),
                                                 cc.scaleTo(ph, k, k).easing(cc.easeSineOut()))));
        return h;
    }

    /**
     * DONG XU tu vong avatar ghe thua `from` trao ra (bung quanh ghe, nay to), roi bay vong cung ve vong ghe thang `to`
     * nho dan; dong thu i cham dich thi goi hit(i). `n` dong, cach nhau 0,055 s, bat dau sau `delay`. Moi action tao
     * ngay luc runAction (node da gan cha).
     */
    function coinStream(parent, z, from, to, n, delay, hit) {
        for (var i = 0; i < n; i++) {
            (function (i) {
                var h = coinNode(30);
                h.setPosition(from.x, from.y);
                h.setScale(0.2);
                h.setOpacity(0);
                parent.addChild(h, z + (i % 3));
                var ang = Math.random() * Math.PI * 2, rad = 18 + Math.random() * 28;
                var bx = from.x + Math.cos(ang) * rad, by = from.y + Math.sin(ang) * rad * 0.8;
                var mx = (bx + to.x) / 2 + (Math.random() - 0.5) * 90, my = Math.max(by, to.y) + 60 + Math.random() * 70;
                var fly = 0.62 + Math.random() * 0.14;
                h.runAction(cc.sequence(
                    cc.delayTime(delay + i * 0.055),
                    cc.spawn(cc.fadeIn(0.06), cc.moveTo(0.22, bx, by).easing(cc.easeExponentialOut()),
                             cc.sequence(cc.scaleTo(0.13, 1.35).easing(cc.easeSineOut()), cc.scaleTo(0.09, 1))),
                    cc.delayTime(0.06),
                    cc.spawn(cc.bezierTo(fly, [cc.p(bx, by + 24), cc.p(mx, my), cc.p(to.x, to.y)]).easing(cc.easeSineIn()),
                             cc.scaleTo(fly, 0.6)),
                    cc.callFunc(function () { if (hit) hit(i); }),
                    cc.spawn(cc.fadeOut(0.1), cc.scaleTo(0.1, 0.3)),
                    cc.removeSelf()));
            })(i);
        }
    }

    /**
     * Xu bay ve vi "to va da" (memory xu-bay-to-va-da, mau GinVegas.flyCoins) thay chong xu 22 diem bay thang cua TgKit:
     * loe sang + sao tai cho nhan, 10..20 dong xu Codex 46 diem bung vong elip nay to, bay cong vong len roi chui ve vi
     * nho dan; moi dong cham vi: sao + vi nay + tieng 'coin'. `onLand` goi MOT lan (dong dau toi / het gio phong).
     */
    function flyCoinsH(layer, fromX, fromY, count, tg, onLand, bumpNode, z) {
        tg = tg || { x: (layer.W || cc.winSize.width) - 60, y: (layer.H || cc.winSize.height) - 30 };
        z = z || (CardTable.Z_POPUP + 5);
        var n = Math.max(10, Math.min(20, Math.round((count || 6) * 1.8))), landed = false;
        var land = function () { if (!landed) { landed = true; if (onLand) onLand(); } };
        var bump = function () {
            if (!bumpNode || TonkUi.gone(bumpNode)) return;
            var s0 = bumpNode._thBumpS || bumpNode.getScale() || 1;
            bumpNode._thBumpS = s0;
            bumpNode.stopAllActions();
            bumpNode.setScale(s0 * 1.12);
            bumpNode.runAction(cc.scaleTo(0.14, s0).easing(cc.easeBackOut()));
        };
        var gl = TH.fx.additive(TH.img('th_fx_orb'));
        var gs = 130 / TonkUi.IMG.th_fx_orb.w;
        gl.setColor(cc.color(255, 200, 90));
        gl.setPosition(fromX, fromY);
        gl.setScale(gs * 0.2);
        layer.addChild(gl, z - 1);
        gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, gs * 1.1).easing(cc.easeSineOut()), cc.fadeTo(0.22, 230)),
                                 cc.spawn(cc.scaleTo(0.35, gs * 1.4), cc.fadeOut(0.35)), cc.removeSelf()));
        TH.fx.stars(layer, fromX, fromY, z + 1, 9, 120, 0, 0.8);
        snd('coin');
        for (var i = 0; i < n; i++) {
            (function (i) {
                var h = coinNode(46);
                h.setPosition(fromX, fromY);
                h.setScale(0.25);
                layer.addChild(h, z + (i % 3));
                var ang = (i / n) * Math.PI * 2 + Math.random() * 0.6, rad = 55 + Math.random() * 60;
                var bx = fromX + Math.cos(ang) * rad, by = fromY + Math.sin(ang) * rad * 0.7;
                var pop = 0.30, hold = 0.10 + i * 0.045, fly = 0.55 + Math.random() * 0.12;
                var mx = (bx + tg.x) / 2 + (Math.random() - 0.5) * 120, my = Math.max(by, tg.y) + 70 + Math.random() * 80;
                h.runAction(cc.sequence(
                    cc.spawn(cc.moveTo(pop, bx, by).easing(cc.easeExponentialOut()),
                             cc.sequence(cc.scaleTo(pop * 0.55, 1.35).easing(cc.easeSineOut()), cc.scaleTo(pop * 0.45, 1))),
                    cc.delayTime(hold),
                    cc.spawn(cc.bezierTo(fly, [cc.p(bx, by + 30), cc.p(mx, my), cc.p(tg.x, tg.y)]).easing(cc.easeSineIn()),
                             cc.scaleTo(fly, 0.55)),
                    cc.callFunc(function () {
                        land();
                        snd('coin');
                        bump();
                        TH.fx.stars(layer, tg.x, tg.y, z + 3, 2, 26, 0, 0.5);
                    }),
                    cc.spawn(cc.fadeOut(0.10), cc.scaleTo(0.10, 0.3)),
                    cc.removeSelf()));
            })(i);
        }
        layer.scheduleOnce(function () { land(); }, 0.30 + 0.10 + (n - 1) * 0.045 + 0.67 + 0.3);
    }
    TH.flyCoins = flyCoinsH;

    /** Chum tia (TH.fx.burst lap mai) song `life` giay roi mo di + tu go. */
    function burst(parent, x, y, z, k, delay, life) {
        var n = TH.fx.burst(parent, x, y, z, k, delay);
        n.runAction(cc.sequence(cc.delayTime((delay || 0) + life), cc.fadeOut(0.3), cc.removeSelf()));
        return n;
    }

    /* == START! / HAND x OF y / chu DROP ==================================== */

    /** Chu START! (to tk_titles) dap giua ban + chum tia vang + bui ban. */
    M._tgStartTitle = function (cb) {
        if (!has('th_sh_t_start')) return TgKit.table._tgStartTitle.call(this, cb);
        var cx = this.W / 2, cy = 262;
        var root = new cc.Node();
        root.setPosition(cx, cy);
        this.addChild(root, CardTable.Z_HUD - 1);
        burst(this, cx, cy, CardTable.Z_HUD - 2, 1.5, 0.22, 0.9);
        TH.fx.stars(this, cx, cy, CardTable.Z_HUD, 10, 230, 0.3);
        root.addChild(art('th_sh_t_start', 400), 0);
        slam(root, 1, 0.7, cb, this);
    };

    /** Bang HAND x OF y (to tk_titles, long bang trong) roi bay ve hang HAND cua bang thong tin trai. */
    M._tgHandIntro = function (txtS, cb) {
        if (!has('th_sh_t_hand')) return TgKit.table._tgHandIntro.call(this, txtS, cb);
        var W = this.W;
        var node = new cc.Node();
        node.setPosition(W / 2, 290);
        node.setCascadeOpacityEnabled(true);
        this.addChild(node, CardTable.Z_HUD - 1);
        node.addChild(art('th_sh_t_hand', 340), 0);
        var lb = TH.text(txtS, 24, { color: GOLD, shadowColor: SH, shDY: 2 });
        fit(lb, 210);
        lb.setPosition(0, -9);
        node.addChild(lb, 1);
        node.setScale(0.2);
        node.setOpacity(0);
        var lp = this._tgPosIn(this._tgHandLbl), out;
        if (lp) {
            out = cc.spawn(cc.moveTo(0.45, lp.x - 30, lp.y).easing(cc.easeSineIn()),
                           cc.scaleTo(0.45, 0.10), cc.fadeTo(0.45, 40));
        } else {
            out = cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
        }
        node.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
            cc.delayTime(1.0),
            out,
            cc.callFunc(function () { node.removeFromParent(true); if (cb) cb(); })));
    };

    /** Ai DROP: chu DROP! (to tk_titles) dap giua ban, ten nguoi drop tren bang den ben duoi. */
    M._tgSlam = function (seat, word, cb, opts) {
        if (!has('th_sh_t_drop') || !/DROP/.test(word || '')) return TgKit.table._tgSlam.call(this, seat, word, cb, opts);
        var w = new cc.Node();
        w.setPosition(this.W / 2, this.midY + 8);
        this.addChild(w, 9000);
        w.addChild(art('th_sh_t_drop', 250), 1);
        var nm = (seat === 0) ? 'YOU DROP' : ((this.names[seat] || '') + ' DROPS');
        var lb = TH.text(nm, 15, { color: CREAM, shadowColor: SH });
        lb.setCascadeOpacityEnabled(true);
        var lw = Math.max(90, Math.round(lb.getContentSize().width) + 34);
        var pl = TH.slice9('th_tb_tag', lw, 27);
        pl.setPosition(0, -56);
        lb.setPosition(0, -55.5);
        w.addChild(pl, 2);
        w.addChild(lb, 3);
        TH.fx.lines(this, this.W / 2, this.midY + 8, 8999, 1.6, 0.18);
        slam(w, 1, 0.75, cb);
        return w;
    };

    /* == tim nguoi ========================================================= */

    /*
     * DAI QUAY FINDING trong vong avatar (05/11 lan 3, anh thu may v8: "o 2 ghe bot luc FINDING thay 2-3 mat avatar nam
     * ngang nhau trong khu avatar"). Goc loi (do tren harness, xem tonk-reskin-art/LOG.md): ban cu KHONG quay gi ca -
     * hai tam tinh disc_a / disc_b cat tu mockup tk_finding (3 mat mo dung CANH NHAU + thanh ten den cua mockup) lat qua
     * lai moi 0,09 s, nen tren may la 3 mat nam ngang nhay nhay; them thanh den thua duoi bang FINDING..., va dia (82 du,
     * tam thap 4,2 du) lech khoi vanh vang that cua ghe (86 du) -> hai vanh long nhau.
     * Nay: o VUONG cua chinh 24 avatar (sh/reel.webp) chay DOC trong khuon tron dung bang mat avatar (ClippingNode,
     * stencil DrawNode ve MOT lan), vanh vang that cua ghe de len tren nen khong gi tran ra ngoai; quay nhanh co vet mo,
     * ham dan, vuot qua 0,1 o roi bat ve dung o cua nguoi tim duoc, roi doi sang avatar that (cung o cat - trung tung px).
     */
    var REEL = { cols: 6, t: 112, mask: 79 / 160, spin: 9.5, tb: 0.95, tc: 0.2, over: 0.1 };

    /** So o cua avatar trong reel.webp (av_f_01..12 = 0..11, av_m_01..12 = 12..23); khong phai avatar Harlem = -1. */
    function reelIdx(key) {
        var m = /av_([fm])_(\d\d)$/.exec(key || '');
        return m ? (m[1] === 'm' ? 12 : 0) + parseInt(m[2], 10) - 1 : -1;
    }

    /**
     * Dung dai quay o ghe `sv` (tam sv.ax / sv.ay, co dung bang avatar dang hien), chay `dur` giay roi dung o o cua
     * `finalKey`, goi `onStop()` - node tu go. Tra node goc (go node = dung han, khong goi onStop).
     */
    M._thReel = function (sv, finalKey, dur, onStop) {
        var A = TonkUi.IMG.th_sh_reel;
        var d = sv.avatar.getContentSize().width * sv.avatar.getScale();   // duong kinh avatar (du)
        var tile = d, sc = d / REEL.t, n0 = REEL.cols * 4;
        var tex = cc.textureCache.addImage((A.dir || TH.DIR) + A.f);
        var root = new cc.Node();
        root.setPosition(sv.ax, sv.ay);
        // khuon: ve MOT lan, khong ve lai. 06/11 (anh: "van bi hinh vuong tho ra ngoai hinh tron"): KHONG dung drawDot - tren
        // JSB drawDot la MOT o vuong, hinh tron chi do shader to alpha 0 o goc (khong discard) nen stencil ghi CA o vuong ->
        // o avatar tho ra 4 goc (harness / trinh duyet ve tron that nen khong lo). Da giac 72 canh bang drawPoly = hinh hoc
        // tron that (nhu khung cat BattleMatch / Meowdoku dang chay tren may); mep rang cua 1 bit nam duoi vanh vang.
        var st = new cc.DrawNode(), rr = d * REEL.mask, pts = [], white = cc.color(255, 255, 255, 255);
        for (var pi = 0; pi < 72; pi++) pts.push(cc.p(rr * Math.cos(pi * Math.PI / 36), rr * Math.sin(pi * Math.PI / 36)));
        st.drawPoly(pts, white, 0, white);
        var clip = new cc.ClippingNode(st);
        root.addChild(clip, 0);
        // chuoi mat: ngau nhien, hai o canh nhau khong trung, o N = nguoi tim duoc (khong lo truoc o N - 1 / N + 1)
        var fin = reelIdx(finalKey);
        var tA = Math.max(0.3, dur - REEL.tb - REEL.tc);
        var N = Math.max(6, Math.round(REEL.spin * (tA + REEL.tb / 2) - REEL.over));
        var v = (N + REEL.over) / (tA + REEL.tb / 2);                       // o / giay luc quay deu
        var seq = [], k;
        for (k = 0; k <= N + 1; k++) {
            var f = (k === N && fin >= 0) ? fin : -1;
            while (f < 0 || (k > 0 && f === seq[k - 1]) || (k !== N && f === fin)) f = Math.floor(Math.random() * n0);
            seq.push(f);
        }
        // 3 o that + 3 o vet mo (de len, mo theo toc do); o thu k nam o y = k * tile - p
        var mk = function (op) {
            var s = new cc.Sprite(tex, cc.rect(0, 0, REEL.t, REEL.t));
            s.setScale(sc);
            s.setOpacity(op);
            s._f = -1;
            return s;
        };
        var main = [mk(255), mk(255), mk(255)], ghost = [mk(0), mk(0), mk(0)];
        for (k = 0; k < 3; k++) { clip.addChild(main[k], 0); clip.addChild(ghost[k], 1); }
        // 09/11 (rac moi khung): o anh DUNG LAI (setTextureRect JSB chep gia tri), khong cc.rect moi lan doi o
        var RR = cc.rect(0, 0, REEL.t, REEL.t);
        var face = function (s, i) {
            if (s._f === i) return;
            s._f = i;
            RR.x = (i % REEL.cols) * REEL.t;
            RR.y = Math.floor(i / REEL.cols) * REEL.t;
            s.setTextureRect(RR);
        };
        var t = 0, ended = false;
        var draw = function () {
            var u, spd;                                                     // vi tri (o) + toc do (o / giay)
            if (t <= tA) { u = v * t; spd = v; } else if (t <= tA + REEL.tb) {
                var s1 = (t - tA) / REEL.tb;
                u = v * tA + v * REEL.tb * (s1 - s1 * s1 / 2);
                spd = v * (1 - s1);
            } else {
                var s2 = Math.min(1, (t - tA - REEL.tb) / REEL.tc);
                u = N + REEL.over * (1 + Math.cos(Math.PI * s2)) / 2;
                spd = 0;
            }
            var p = u * tile, base = Math.floor(u);
            var g = Math.min(0.24, spd * 0.024) * tile, gop = Math.min(80, Math.round(spd * 8.5));
            for (var j = -1; j <= 1; j++) {
                var kk = base + j, slot = ((kk % 3) + 3) % 3;
                var fi = seq[Math.max(0, Math.min(seq.length - 1, kk))];
                face(main[slot], fi);
                main[slot].setPosition(0, kk * tile - p);
                face(ghost[slot], fi);
                ghost[slot].setPosition(0, kk * tile - p + g);
                if (ghost[slot]._op !== gop) { ghost[slot]._op = gop; ghost[slot].setOpacity(gop); }   // 09/11: chi khi doi
            }
        };
        draw();
        root.schedule(function (dt) {
            if (ended) return;
            t += dt;
            if (t >= tA + REEL.tb + REEL.tc) {
                t = tA + REEL.tb + REEL.tc;
                draw();
                ended = true;
                root.unscheduleAllCallbacks();
                root.removeFromParent(true);
                if (onStop) onStop();
                return;
            }
            draw();
        }, 0);
        return root;
    };

    /**
     * Ghep tran gia (mockup tk_finding): giua ban chu FINDING PLAYERS... vang + chong bai up; ghe dang tim giu bang
     * ten 'FINDING...' + vien coin, trong vong avatar la DAI QUAY mat that (`_thReel`), quang cam sau vanh tho nhe;
     * tim xong hien avatar that + vong song. Logic giong TgKit._tgMatchmake (don ban, tat day nut, START! sau MM_START_WAIT).
     */
    M._tgMatchmake = function (seats, cb) {
        var self = this;
        seats = seats || [];
        // cocos gia cua bo test (tools/table-run) khong co ClippingNode / DrawNode: dung hieu ung goc cua TgKit
        if (!has('th_sh_reel') || typeof cc.ClippingNode !== 'function' || typeof cc.DrawNode !== 'function') {
            return TgKit.table._tgMatchmake.call(this, seats, cb);
        }
        var pend = seats.length;
        if (this._tgWipeBoard) this._tgWipeBoard();
        if (this._tgHandLive) this._tgHandLive(false);
        for (var d = 0; d < this._seat.length; d++) this._seat[d].dealer.setVisible(false);
        // 05/11 (anh: "Finding players de len 1 dong thu tren ban tu van truoc"): `_tgWipeBoard` Harlem don sach bai /
        // bo / bang ly do / toast / emoji / khoa; man tim nguoi la ban trong nhu mockup tk_finding - hop diem + SORT an
        // toi lan chia dau cua tran moi, bang STAKE / HAND ve van 1 cua tran moi.
        this._thLive = false;
        if (this._thPts) this._thPts.setVisible(false);
        if (this._thSort) this._thSort.setVisible(false);
        if (this._tgInfoLeft && this._infoRows) this._tgInfoLeft(this._infoRows(), 1);
        if (!pend) {
            this._tgStartTitle(function () {
                self._tgJustStarted = true;
                self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
                if (cb) cb();
            });
            return;
        }
        // Giua ban: chu + chong bai.
        var mid = new cc.Node();
        mid.setPosition(this.W / 2, 0);
        this.addChild(mid, 6);
        var title = txt(mid, 'FINDING PLAYERS...', 36, 0, 305, { color: GOLD, shDY: 3 });
        title.setAnchorPoint && title.setAnchorPoint(0.5, 0.5);
        var dots = 0;
        title.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
            dots = (dots + 1) % 4;
            title.setString('FINDING PLAYERS' + ['', '.', '..', '...'][dots]);
        }))));
        for (var c = 0; c < 3; c++) {
            var bk = new CardSprite(-1, false);
            bk.setScale(0.86);
            bk.setPosition(-c * 1.6, 214 + c * 1.6);
            mid.addChild(bk, c);
        }
        var done = function () {
            if (--pend !== 0) return;
            if (mid.getParent()) mid.removeFromParent(true);
            self.scheduleOnce(function () {
                if (!self.getParent()) return;
                self._tgStartTitle(function () {
                    self._tgJustStarted = true;
                    self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
                    if (cb) cb();
                });
            }, TgKit.MM_START_WAIT);
        };
        for (var q = 0; q < seats.length; q++) {
            (function (i) {
                var sv = self._seat ? self._seat[i] : null;
                if (!sv) { done(); return; }
                var finalKey = (self.avKeys && self.avKeys[i]) || sv.avKey;
                var finalName = (self.names && self.names[i]) || '';
                var dur = TgKit.MM_MIN + Math.random() * (TgKit.MM_MAX - TgKit.MM_MIN);
                sv.setName('FINDING...');
                sv.avatar.setVisible(false);
                // quang cam sau vanh tho nhe trong luc tim (RepeatForever ngoai cung; tat + tra opacity khi xong)
                var glow = sv.turn;
                if (glow) {
                    glow.stopAllActions();
                    glow.setOpacity(70);
                    glow.setVisible(true);
                    glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 170), cc.fadeTo(0.45, 70))));
                }
                // vanh vang that cua ghe (z + 1) de len dai quay (z cua avatar) - mat quay khong tran ra ngoai vanh
                var reel = self._thReel(sv, finalKey, dur, function () {
                    if (glow) { glow.stopAllActions(); glow.setOpacity(190); glow.setVisible(false); }
                    sv.avatar.setVisible(true);
                    sv.setAvatar(finalKey);
                    sv.setName(finalName);
                    self._tgFoundFx(sv);
                    self._emoBot(i, 'hello', 0.6);
                    done();
                });
                self.addChild(reel, sv.avatar.getLocalZOrder());
            })(seats[q]);
        }
    };

    /** Tim duoc nguoi: avatar nay + vong song vang (khong ve DrawNode). */
    M._tgFoundFx = function (sv) {
        if (!sv || !sv.avatar) return;
        var s0 = sv._avS || sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(s0);
        sv.avatar.runAction(cc.sequence(cc.scaleTo(0.14, s0 * 1.25).easing(cc.easeOut(2)),
                                        cc.scaleTo(0.22, s0).easing(cc.easeBackOut())));
        TH.fx.shock(this, sv.ax, sv.ay, 47, 0.75, 0);
        if (sv.namePlate) this._tgPopIn(sv.namePlate);
        if (sv.name) this._tgPopIn(sv.name);
    };

    /* == HIT: the chi bo ghep duoc ========================================== */

    /**
     * Dang chon mot la ghep duoc: moi bo nhan duoc la do mot the HIT kem +mui ten cam nhun ngay tren bo (mockup tk_hit,
     * tam Codex th_sh_hit_tag) thay mui ten vang cua ban goc. Logic chon bo giu nguyen (legalMoves HIT cua la dang chon).
     */
    M._syncHitArrows = function (on) {
        if (!has('th_sh_hit_tag')) return this._pt_syncHitArrows(on);
        var want = [], i, a;
        if (on && this.sel >= 0) {
            var mv = this.state.legalMoves(0);
            for (i = 0; i < mv.length; i++) if (mv[i].t === 'HIT' && mv[i].c === this.sel) want.push(mv[i].sp);
        }
        if (!this._thHit) this._thHit = [];
        while (this._thHit.length < want.length) {
            a = new cc.Node();
            a.addChild(TH.img('th_sh_hit_tag'), 0);
            // 05/11 (anh: "text hit chua dat giua slot"): tam long the kem = hang 3..41 px cua anh 89 px -> cao hon tam
            // anh 12,5 diem (do tren hit_tag.webp), chu dat dung do.
            var lb = TH.text('HIT', 11, { color: cc.color(120, 40, 12), shadow: false });
            lb.setPosition(0, 12.5);
            a.addChild(lb, 1);
            a.setVisible(false);
            this.addChild(a, 7);
            this._thHit.push(a);
        }
        for (i = 0; i < this._thHit.length; i++) {
            a = this._thHit[i];
            var node = (i < want.length && this.spNodes) ? this.spNodes[want[i]] : null;
            if (!node || !node._box) {
                if (a.isVisible()) { a.stopAllActions(); a.setVisible(false); }
                a._tx = a._ty = undefined;
                continue;
            }
            var tx = node._box.x + node._box.w / 2, ty = node._box.y + node._box.h + 14;
            if (a.isVisible() && a._tx === tx && a._ty === ty) continue;
            a._tx = tx; a._ty = ty;
            a.setVisible(true);
            this._bob(a, tx, ty);
        }
    };

    /* == hop DROP? ========================================================== */

    M._onDrop = function () {
        var self = this;
        if (this.busy) return;
        var m = this._moveOf('DROP');
        if (!m) return this._pt_onDrop();       // ban goc bao ly do (vong dau / khoa / chua toi luot)
        this._thDropAsk(this.state.handPoints(0), function () {
            self.snap = self._snapshot();
            self._apply(m, 0);
        });
    };

    /**
     * Hop DROP WITH n PTS? (mockup tk_confirm): quat bai tren tay (cung tron quanh mot tam, nghieng theo ban kinh),
     * so diem vang to de len chan quat, dong IF CAUGHT YOU PAY DOUBLE, CONFIRM cam / CANCEL den.
     */
    M._thDropAsk = function (pts, onYes) {
        var self = this;
        // 05/11 (anh: "IF CAUGHT YOU PAY DOUBLE can nang cao hon 1 chut, dang sat button"): hop cao them 12, nut ha 6,
        // dong canh bao nang 7 -> cach dinh nut ~9 diem, cach chan so diem ~14.
        var p = TH.popup(this, 457.8, 263.1, { title: 'DROP WITH ' + pts + ' PTS?', titleDY: 21.1, cy: 222 });
        var b = p.box;
        p.node._onBack = function () { p.close(); };   // mockup khong co nut X: Back = CANCEL
        var hand = (this.order && this.order.length) ? this.order.slice() : this.state.hands[0].slice();
        var n = hand.length, R = 326, step = 7.5 * Math.PI / 180, cy = 34;
        for (var i = 0; i < n; i++) {
            var a = (i - (n - 1) / 2) * step;
            var cs = new CardSprite(hand[i], true);
            cs.setScale(0.79);
            cs.setPosition(R * Math.sin(a), cy + R * (Math.cos(a) - 1));
            cs.setRotation(a * 180 / Math.PI);
            b.addChild(cs, 2 + i);
        }
        txt(b, '' + pts, 60, 0, 2, { color: GOLD, shDY: 3, z: 20 });
        txt(b, 'IF CAUGHT YOU PAY DOUBLE', 15.5, 0, -44, { color: CREAM, z: 20 });
        var yes = TH.button(b, 'orange', 'CONFIRM', 175.4, function () { p.close(); if (onYes) onYes(); }, { size: 18 });
        yes.setPosition(-91.2, -85.8);
        var no = TH.button(b, 'black', 'CANCEL', 175.4, function () { p.close(); }, { size: 18 });
        no.setPosition(91.1, -85.8);
        return p;
    };

    /* == lat bai cuoi van ================================================== */

    /**
     * Cuoi van (mockup tk_reveal / tk_caught): ban goc lat bai + chay so; Harlem doi cho hien diem - bot: dia den vien
     * vang cuoi quat bai, minh: vong cam canh avatar (cho dong ho) - avatar KHONG toi di. Giua ban mot bang ly do
     * (YOU DROP / NIKKI IS CAUGHT - PAYS DOUBLE ...).
     */
    M._reveal = function () {
        var self = this, r = this.state.result;
        if (r) {
            this._tgHandLive(false);        // mockup: lat bai thi day nut an, dai ha bo thu nho len dinh
            this._thLaneTight(true);
            this._thTurnLine(false);        // bang ly do giua ban da noi thay dong nhac luot
            // vong diem cua minh nam ngay canh vanh avatar - nut emoji (goc tren-phai vanh) tam an toi khi don diem;
            // mui ten / vien sang noc - bai thai (con tu luc boc) cung tat
            if (this._emoBtn) this._emoBtn.setVisible(false);
            var ar = [this._arrStock, this._arrDisc, this._glowStock, this._glowDisc];
            for (var ai = 0; ai < ar.length; ai++) if (ar[ai]) ar[ai].setVisible(false);
        }
        this._pt_reveal();
        // lat bai hai bot: ba tieng lat lech nhau (bai bot lat cung luc tren man)
        for (var fq = 0; fq < 3; fq++) {
            (function (d) { self.scheduleOnce(function () { snd('flip'); }, d); })(0.02 + fq * 0.09);
        }
        if (!r) return;
        var i;
        this._thRev = this._thRev || [];
        for (i = 0; i < this.nPlayers; i++) {
            var sv = this._seat[i], lb = this._lbPts[i];
            sv.avatar.setColor(cc.color(255, 255, 255));
            var bg = this._thRev[i];
            if (bg && bg.getParent()) bg.removeFromParent(true);
            var x, y;
            if (i === 0) {
                bg = TH.img('th_sh_ring_pts');
                x = TH.G.ptsMe[0]; y = TH.G.ptsMe[1];
            } else {
                bg = TH.img('th_sh_badge');
                var fan = this._oppFan(this.state.hands[i].length, true);
                var dir = (this.seatPos[i].x > this.W / 2) ? -1 : 1;
                x = this.seatCardX[i] + dir * ((this.state.hands[i].length - 1) * fan.step + CardSprite.W * fan.scale / 2 + 18);
                y = this.seatPos[i].y - 30;
            }
            bg.setPosition(x, y);
            this.addChild(bg, 40);
            this._thRev[i] = bg;
            lb.setPosition(x, y);
            lb.setLocalZOrder(41);
            lb.setScale((i === 0) ? 1 : 0.72);
        }
        this._thRevPlate(r);
    };

    M._hidePts = function () {
        this._pt_hidePts();
        var i;
        if (this._thRev) for (i = 0; i < this._thRev.length; i++) {
            if (this._thRev[i] && this._thRev[i].getParent()) this._thRev[i].removeFromParent(true);
        }
        this._thRev = [];
        for (i = 0; i < this._lbPts.length; i++) this._lbPts[i].setScale(1);
        if (this._thRevNode && this._thRevNode.getParent()) this._thRevNode.removeFromParent(true);
        this._thRevNode = null;
        if (this._thGlowHand && this._thGlowHand.getParent()) this._thGlowHand.removeFromParent(true);
        this._thGlowHand = null;
        if (this._emoBtn) this._emoBtn.setVisible(true);
        this._thLaneTight(false);
        this._thTurnLine(true);
    };

    M._thTurnLine = function (on) {
        var ls = [this._lbTurn, this._lbTurnName, this._lbTurnPre];
        for (var i = 0; i < ls.length; i++) if (ls[i]) ls[i].setOpacity(on ? 255 : 0);
    };

    /** Bang ly do giua ban luc lat bai: CAUGHT = dai do (tk_caught), con lai = bang den vien vang (tk_reveal). */
    M._thRevPlate = function (r) {
        if (this._thRevNode && this._thRevNode.getParent()) this._thRevNode.removeFromParent(true);
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        this.addChild(node, 45);
        this._thRevNode = node;
        var cx = this.W / 2, nm = function (s) { return (s === 0) ? 'YOU' : (this.names[s] || ''); }.bind(this);
        var head = '', sub = '';
        if (this._thGlowHand && this._thGlowHand.getParent()) this._thGlowHand.removeFromParent(true);
        this._thGlowHand = null;
        if (r.type === 'CAUGHT') {
            node.setPosition(cx + 7, 249.4);
            node.addChild(TH.img('th_sh_banner_red'), 0);
            // Minh thang (tay thap nhat): khung sang vang om tay bai (mockup tk_caught). 05/11 (anh: "slot chu nhat to
            // rong sang border o cho bai cua minh lech lac"): truoc day anh co dinh 500 x 217 diem dat theo tay 5 la cua
            // mockup -> tay it / nhieu la la khung rong, lech, day khung chim duoi man. Nay 9-slice (goc giu nguyen,
            // chi gian khuc giua) om DUNG tay bai: tam = tam tay, vien sang cach mep la ~6 diem, duoi tay bai (z 29).
            if (r.winners.indexOf(0) >= 0 && has('th_sh_glow_hand')) {
                var hn = (this.order && this.order.length) || this.state.hands[0].length;
                var hg = this._handGeom(hn), k9 = PX * 1.4;
                var gw = hg.total + 56, gh2 = CardSprite.H * TonkTable.S_HAND + 56;
                var gh = TonkUi.slice('th_sh_glow_hand', gw, gh2, k9);
                gh.setPosition(hg.x0 + hg.total / 2, this.handY);
                gh.setOpacity(0);
                this.addChild(gh, TonkTable.Z_HAND - 1);
                gh.runAction(cc.sequence(cc.delayTime(0.15), cc.fadeIn(0.25)));
                this._thGlowHand = gh;
            }
            var lb = txt(node, nm(r.dropper) + (r.dropper === 0 ? ' ARE' : ' IS') + ' CAUGHT - PAYS DOUBLE', 19, 0, 1,
                         { color: CREAM });
            fit(lb, 400);
            // Dau CAUGHT! dong len quat bai nguoi bi bat (ghe minh: len tay bai).
            if (has('th_sh_t_caught')) {
                var sx, sy;
                if (r.dropper === 0) { sx = this.W / 2; sy = TH.G.handY + 20; }
                else {
                    var fn = this._oppFan(this.state.hands[r.dropper].length, true);
                    var dd = (this.seatPos[r.dropper].x > this.W / 2) ? -1 : 1;
                    sx = this.seatCardX[r.dropper] + dd * (this.state.hands[r.dropper].length - 1) * fn.step / 2;
                    sy = this.seatPos[r.dropper].y;
                }
                var stamp = art('th_sh_t_caught', 150);
                stamp.setPosition(sx - node.getPositionX(), sy - node.getPositionY());
                stamp.setRotation(-8);
                node.addChild(stamp, 5);
            }
        } else {
            head = (r.type === 'DROP_WIN') ? (nm(r.dropper) + (r.dropper === 0 ? ' DROP' : ' DROPS'))
                 : (r.type === 'GO_OUT') ? (nm(r.winners[0]) + ' WENT OUT')
                 : (r.type === 'TONK') ? (nm(r.winners[0]) + ' TONK!')
                 : 'STOCK EMPTY';
            sub = this._handOverLine(r) || '';
            node.setPosition(cx, 239.6);
            node.addChild(TH.img('th_sh_plate_mid'), 0);
            fit(txt(node, head, 44, 0, 14, { color: GOLD, shDY: 3 }), 340);
            fit(txt(node, sub.toUpperCase(), 17, 0, -30, { color: CREAM }), 360);
        }
        node.setScale(0.3);
        node.setOpacity(0);
        node.runAction(cc.spawn(cc.fadeIn(0.2), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
    };

    /* == chu ket van (truoc bang) ========================================== */

    /**
     * Thay hieu ung VICTORY / DEFEAT moi van cua ban goc: chu cua CHINH kieu ket van (to tk_titles) dap giua ban -
     * CAUGHT! / WENT OUT! / DROP! / TONK! - kem tia vang (thang) hoac rung (thua). Khong co chu hop thi di thang.
     */
    M._endFx = function (win, cb) {
        var r = this.state && this.state.result;
        // 05/11 (anh: "drop... neu thang lai hien lai text Drop, tim text khac on hon"): DROP thang = chu LOW HAND WINS!
        // (cam nhu DROP! - luat 17 cung trang thai drop; dung tu luat Tonk "diem thap nhat thi thang") + the ten nguoi
        // thang ben duoi; chu DROP! chi con luc bam drop (_tgSlam).
        var key = !r ? null : (r.type === 'CAUGHT') ? 'th_sh_t_caught' : (r.type === 'GO_OUT') ? 'th_sh_t_wentout'
                : (r.type === 'DROP_WIN') ? 'th_sh_t_lowhand' : null;   // TONK da co man rieng (_tgSpecialWin)
        if (r && r.type !== 'TONK') { snd(win ? 'win' : 'lose'); duck(2500); }
        if (!key || !has(key)) { if (cb) cb(); return; }
        if (this._thRevNode && this._thRevNode.getParent()) this._thRevNode.setVisible(false);
        var cx = this.W / 2, cy = 272, self = this;
        var root = new cc.Node();
        root.setPosition(cx, cy);
        this.addChild(root, CardTable.Z_POPUP - 1);
        this._thEndNode = root;
        if (r.type === 'DROP_WIN') {
            root.addChild(art(key, 420), 1);
            var ws = (r.winners && r.winners.length) ? r.winners[0] : r.dropper;
            var nm = (ws === 0) ? 'YOU WIN THE DROP' : ((this.names[ws] || '') + ' WINS THE DROP');
            var tl = TH.text(nm, 15, { color: CREAM, shadowColor: SH });
            tl.setCascadeOpacityEnabled(true);          // chu mo / hien cung cu dap (TonkUi.text khong tu bat)
            var tw = Math.max(110, Math.round(tl.getContentSize().width) + 36);
            var tp = TH.slice9('th_tb_tag', tw, 27);
            tp.setPosition(0, -58);
            tl.setPosition(0, -57.5);
            root.addChild(tp, 2);
            root.addChild(tl, 3);
        } else {
            root.addChild(art(key, 330), 1);
        }
        var done = function () { if (self._thEndNode === root) self._thEndNode = null; if (cb) cb(); };
        if (win) {
            TH.fx.flash(this, this.W, this.H, CardTable.Z_POPUP - 3, 70, 0.25);
            TH.fx.lines(this, cx, cy, CardTable.Z_POPUP - 2, 1.8, 0.25);
            TH.fx.shock(this, cx, cy, CardTable.Z_POPUP - 2, 2.2, 0.25);
            TH.fx.stars(this, cx, cy, CardTable.Z_POPUP - 2, 10, 220, 0.3);      // sao toa tu SAU chu, khong loe giua chu
        } else {
            TH.fx.shake(root, 6, 0.42);
        }
        slam(root, 1, 1.0, done);
    };

    /** Bang ket van: DROP thang cua minh doi tieu de 'DROP WINS!' -> 'LOW HAND WINS!' (cung chu man ket van). */
    M._resultLines = function (r, over, gain) {
        var out = this._pt_resultLines(r, over, gain);
        if (r && r.type === 'DROP_WIN' && out.win && !over) out.title = 'LOW HAND WINS!';
        return out;
    };

    /**
     * TONK luc chia (mockup tk_tonk): man toi, chu TONK! dap, bang den ghi ly do, bai cua nguoi tonk lat lan luot (bo
     * phu mau). Tham so / thoi luong giong TgKit._tgSpecialWin.
     * 05/11 (anh: "effect tonk co 2 dai tien nhung dung im (anh tinh)"): bo hai dai xu ve san trong anh; thay bang DONG
     * XU THAT - tu vong avatar tung ghe thua xu trao ra, lat xoay, bay cong ve ghe thang; ghe thang co quang vang nhip
     * theo tung dong cham + vong song; so "+N" (r.delta cua ghe thang) dem len theo dong xu, nay moi lan, xong thi bung.
     */
    M._tgSpecialWin = function (o, cb) {
        if (!has('th_sh_t_tonk')) return TgKit.table._tgSpecialWin.call(this, o, cb);
        var self = this, W = this.W, H = this.H, cx = W / 2, i, j;
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_POPUP - 1);
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        root.addChild(scrim, 0);
        scrim.runAction(cc.fadeTo(0.25, 110));
        var pop = function (node, delay) {
            node.setScale(0.15);
            node.runAction(cc.sequence(cc.delayTime(delay), cc.scaleTo(0.26, 1.12).easing(cc.easeBackOut()),
                                       cc.scaleTo(0.10, 1)));
        };
        // Bang den ghi ly do (tach tu tam Codex tonk_plq cua mockup, giu dung cho: tam (cx, 181,9)).
        var board = TH.img('th_sh_tonk_board');
        board.setPosition(cx + 0.3, 181.9);
        board.setOpacity(0);
        root.addChild(board, 2);
        board.runAction(cc.sequence(cc.delayTime(0.25), cc.fadeIn(0.3)));
        TH.fx.burst(root, cx, 290, 1, 1.6, 0.15);
        var tw = new cc.Node();
        tw.addChild(art('th_sh_t_tonk', 340), 0);
        tw.setPosition(cx, 272);
        root.addChild(tw, 4);
        pop(tw, TgKit.SPEC_T_TITLE);
        // Cu dap cua chu TONK! (luat 16 - khoanh khac noi bat phai hoanh trang): chop sang ca man, song + tia va dap +
        // sao bung SAU chu (khong loe giua chu), rung ca ban; lap lanh quanh chu suot man.
        var hitT = TgKit.SPEC_T_TITLE + 0.26;
        duck(TgKit.SPECIAL_HOLD * 1000);
        this.scheduleOnce(function () { snd('fanfare', 0); }, Math.max(0.01, hitT - 0.12));
        TH.fx.flash(root, W, H, 3, 110, hitT);
        TH.fx.shock(root, cx, 272, 3, 2.6, hitT);
        TH.fx.lines(root, cx, 272, 3, 2.2, hitT);
        TH.fx.stars(root, cx, 272, 3, 16, 260, hitT);
        TH.fx.shake(this, 6, hitT);
        TH.fx.twinkle(root, cx, 272, 440, 150, 3, 0.14, TgKit.SPECIAL_HOLD - 1.2, 1, hitT + 0.3);
        // Ly do hai dong tren bang den (mockup: '49 RIGHT AFTER THE DEAL' / 'EVERYONE PAYS DOUBLE').
        var line = ((o.name || '') + (o.line || '')).toUpperCase(), cut = line.indexOf(' - ');
        var lw = new cc.Node();
        lw.setCascadeOpacityEnabled(true);
        root.addChild(lw, 5);
        if (cut > 0) {
            fit(txt(lw, line.slice(0, cut), 16, cx, 186, { color: CREAM }), 330);
            fit(txt(lw, line.slice(cut + 3), 16, cx, 167, { color: GOLD }), 330);
        } else {
            fit(txt(lw, line, 16, cx, 177, { color: CREAM }), 330);
        }
        lw.setOpacity(0);
        lw.runAction(cc.sequence(cc.delayTime(TgKit.SPEC_T_AVA + 0.16), cc.fadeIn(0.22)));
        // Bai cua nguoi tonk, hang duoi.
        var gs = o.groups || [], G = gs.length, mf = o.meldFlags || null;
        // Hang bai nay nam dung cho bai tren tay -> giau tay minh trong luc phô (khoi lo 7 la chong nhau), het man tra lai.
        var hid = [];
        for (i = 0; this.order && i < this.order.length; i++) {
            var hs = this.map && this.map[this.order[i]];
            if (hs && hs.isVisible()) { hs.setVisible(false); hid.push(hs); }
        }
        if (G) {
            var STEP = 0.72, GAP = 26, need = 0;
            for (i = 0; i < G; i++) need += CardSprite.W * (1 + STEP * (gs[i].length - 1));
            var sc = Math.min(1.05, 470 / Math.max(1, need + (G - 1) * GAP));
            var cw = CardSprite.W * sc, gap = GAP * sc, total = need * sc + (G - 1) * gap;
            var x = cx - total / 2, k = 0, cyy = TH.G.handY;
            for (i = 0; i < G; i++) {
                for (j = 0; j < gs[i].length; j++) {
                    (function (id, px, zi, idx, gi) {
                        var cs = new CardSprite(id, false);
                        cs.setScale(sc);
                        cs.setPosition(px, cyy);
                        root.addChild(cs, 6 + zi);
                        cs.setVisible(false);
                        cs.runAction(cc.sequence(cc.delayTime(TgKit.SPEC_T_CARD + idx * TgKit.SPEC_T_GAP), cc.show(),
                            cc.callFunc(function () {
                                cs.flip(true, function () {
                                    var mi = mf ? ((mf[gi] === undefined) ? -1 : (mf[gi] | 0)) : -1;
                                    if (mi >= 0) self._tint(cs, true, mi);
                                });
                            })));
                    })(gs[i][j], x + cw / 2 + j * STEP * cw, k, k, i);
                    k++;
                }
                x += CardSprite.W * sc * (1 + STEP * (gs[i].length - 1)) + gap;
            }
        }
        confetti(root, cx, H + 20, W * 0.96, H + 60, 7, 26, TgKit.SPECIAL_HOLD - 0.4);
        // Moi nguoi thua tra gap doi -> DONG XU tu tung ghe thua chay ve vong avatar nguoi TONK, sau khi bai lat xong.
        var coinT = (G ? TgKit.SPEC_T_CARD + k * TgKit.SPEC_T_GAP : TgKit.SPEC_T_AVA) + 0.35, nP = this.nPlayers || 3;
        var ws = o.seat | 0, to = ringXY(this, ws), PER = 14, losers = [];
        for (i = 0; i < nP; i++) if (i !== ws) losers.push(i);
        var totalN = PER * losers.length, arrived = 0;
        var res = this.state && this.state.result;
        var total = (res && res.delta && res.delta[ws] > 0) ? res.delta[ws] : 0;
        // quang vang sau vanh ghe thang: hien khi dong xu dau toi, nay theo moi dong
        var halo = TH.fx.additive(TH.img('th_fx_orb'));
        var hs = 136 / TonkUi.IMG.th_fx_orb.w;
        halo.setColor(cc.color(255, 196, 80));
        halo.setPosition(to.x, to.y);
        halo.setScale(hs);
        halo.setOpacity(0);
        root.addChild(halo, 7);
        // so "+N" giua tren (tren chu TONK!, duoi HUD) tren bang den vien vang (noi ro tren chum tia) dem len theo dong
        // xu; bot thang thi kem ten ("DARNELL +400") cho khoi tuong la tien cua minh
        var numY = 386, num = null, numBox = null, pre = (ws === 0) ? '+' : ((this.names[ws] || '') + ' +');
        if (total > 0) {
            numBox = new cc.Node();
            numBox.setPosition(cx, numY);
            numBox.setCascadeOpacityEnabled(true);
            root.addChild(numBox, 9);
            num = TH.text(pre + comma(total), 32, { color: GOLD, shadowColor: SH, shDY: 2.5 });
            num.setCascadeOpacityEnabled(true);
            var nbw = Math.max(150, Math.round(num.getContentSize().width) + 56);
            numBox.addChild(TH.slice9('th_tb_tag', nbw, 50), 0);
            num.setString(pre + '0');
            num.setPosition(0, 1);
            numBox.addChild(num, 2);
            numBox.setScale(0.1);
            numBox.setOpacity(0);
            numBox.runAction(cc.sequence(cc.delayTime(coinT), cc.spawn(cc.fadeIn(0.12),
                                                                      cc.scaleTo(0.24, 1).easing(cc.easeBackOut()))));
        }
        var hit = function () {
            arrived++;
            snd('coin');
            if (arrived === 1) halo.runAction(cc.fadeTo(0.15, 165));
            halo.stopActionByTag(77);
            halo.setScale(hs * 1.18);
            var hb = cc.scaleTo(0.2, hs).easing(cc.easeSineOut());
            hb.setTag(77);
            halo.runAction(hb);
            TH.fx.stars(root, to.x, to.y, 11, 2, 44, 0, 0.5);
            if (arrived % 4 === 1) TH.fx.shock(root, to.x, to.y, 6, 0.55, 0);
            if (num) {
                num.setString(pre + comma(Math.round(total * arrived / totalN)));
                num.stopAllActions();
                if (arrived < totalN) {
                    num.setScale(1.16);
                    num.runAction(cc.scaleTo(0.12, 1));
                } else {
                    // xong: ca bang bung to roi dung o 1,12; sao + tia toa tu SAU bang (khong loe giua chu)
                    num.setScale(1);
                    numBox.stopAllActions();
                    numBox.setScale(1);
                    numBox.runAction(cc.sequence(cc.scaleTo(0.16, 1.35).easing(cc.easeBackOut()), cc.scaleTo(0.22, 1.12)));
                    TH.fx.stars(root, cx, numY, 8, 12, 130, 0, 0.9);
                    TH.fx.lines(root, cx, numY, 8, 1.2, 0);
                }
            }
            if (arrived === totalN) {
                TH.fx.shock(root, to.x, to.y, 6, 1.1, 0);
                halo.runAction(cc.sequence(cc.delayTime(0.25), cc.fadeTo(0.4, 90)));
            }
        };
        for (i = 0; i < losers.length; i++) coinStream(root, 12, ringXY(this, losers[i]), to, PER, coinT + 0.25 * i, hit);
        root.runAction(cc.sequence(cc.delayTime(TgKit.SPECIAL_HOLD), cc.fadeOut(0.3), cc.callFunc(function () {
            root.removeFromParent(true);
            for (var q = 0; q < hid.length; q++) if (!TonkUi.gone(hid[q])) hid[q].setVisible(true);
            if (cb && self.getParent()) cb();
        })));
    };

    /* == nut x2 coin (quang cao) =========================================== */

    /**
     * Nut x2 COINS man tim (huy hieu video nuong san) - logic y CardAssets.doubleUp + TgKit._tgDoubleUp: giu dem
     * nguoc (`holder._cdHold`) luc dang xem, xem xong cong `gain` + xu bay ve vi, khong co video thi NO VIDEO (bam lai
     * duoc), bang da dong ma video ve thi van cong tien.
     */
    M._thX2 = function (parent, holder, x, y, w, h, gain, kind, onDone) {
        var self = this, busy = false, claimed = false;
        var b = TH.button(parent, 'plum', 'x2 COINS', w, function () {
            if (busy || claimed) return;
            busy = true;
            b.setLabel('LOADING');
            holder._cdHold = true;
            CardAds.reward(kind, function (ok) {
                busy = false;
                if (TonkUi.gone(b)) {
                    if (ok) {
                        CardProfile.addCoins(gain);
                        CardProfile.flush();
                        try { if (self.getParent()) self.refreshCoins(); } catch (e) { }
                    }
                    return;
                }
                holder._cdHold = false;
                if (!ok) { b.setLabel('NO VIDEO'); return; }
                claimed = true;
                CardProfile.addCoins(gain);
                b.setLabel('+' + comma(gain));
                var at = self._tgPosIn(b) || { x: self.W / 2, y: self.H / 2 };
                self._flyCoins(at.x, at.y, Math.min(10, 4 + Math.round(gain / 40)), function () {
                    self.refreshCoins();
                    if (onDone) onDone();
                });
            });
        }, { h: h, size: 19 });
        b.setPosition(x, y);
        return b;
    };

    /* == bang ket van ====================================================== */

    /**
     * Bang ket van (mockup tk_result): bang ten (tieu de ket van), dong ly do, bang PLAYER / PTS / WIN/LOSE / COINS -
     * moi ghe mot hang co avatar, hang THANG vien cam sang; HAND x / y + so van con lai; nut x2 COINS (neu co thuong)
     * + NEXT HAND (dem nguoc). Bi bat sau khi chinh minh DROP va con luot huy: bang luoi do (tk_undo) + UNDO DROP.
     */
    M._resultPanel = function (r, gain) {
        var self = this, st = this.state;
        var over = st.isMatchOver();
        if (over) { this._matchOverBig(r, gain); return; }
        if (!has('th_sh_row')) return this._pt_resultPanel(r, gain);
        var lines = this._resultLines(r, over, gain);
        var n = this.nPlayers, i;
        var canUndo = (r.type === 'CAUGHT' && r.dropper === 0 && this.undoLeft > 0 && this.snap && !over);
        var undo = canUndo && has('th_sh_ugrid');
        var PW = undo ? 499 : 511, PH = undo ? 298.7 : 323, CY = undo ? 234.9 : 227.4;
        var p = TH.popup(this, PW, PH, { title: lines.title, titleDY: undo ? 1 : 19.2, titleSize: 31.8, cy: CY });
        if (p.title) {
            p.title.setScale(1.06);
            if (!lines.win) p.title.lb.setColor(TH.RED);
        }
        var b = p.box, reason = lines.reason || '';
        if (r.type === 'CAUGHT' && r.dropper === 0) {
            var cw = r.winners.length ? this.names[r.winners[0]] : '';
            reason = (cw ? cw + ' beat your drop' : 'Caught') + ' - you pay double';
        }
        var dy = function (y) { return y - CY; };
        var px = function (x) { return x - 444.4; };
        fit(txt(b, reason, undo ? 17 : 20.6, 0, dy(undo ? 349.8 : 332.8), { color: CREAM }), PW - 50);

        var rowY = [], k;
        if (undo) {
            // Luoi tk_undo: hang dau (minh, bi bat) nen do. Cot: PLAYER trai, PTS / WIN/LOSE / COINS giua o.
            var grid = TH.img('th_sh_ugrid');
            grid.setPosition(px(444.7), dy(254.1));
            b.addChild(grid, 1);
            // O luoi (do tren tam ip_ugrid): cot PLAYER 227,6..380,8 | PTS ..446,8 | WIN/LOSE ..567,5 | COINS ..661,6;
            // hang dau 300,5, ba hang 270,5 / 240,5 / 211.
            var HY = 300.5;
            txt(b, 'PLAYER', 15, px(304), dy(HY), { color: CREAM });
            txt(b, 'PTS', 15, px(413.8), dy(HY), { color: CREAM });
            txt(b, 'WIN/LOSE', 15, px(507), dy(HY), { color: CREAM });
            txt(b, 'COINS', 15, px(614.5), dy(HY), { color: CREAM });
            rowY = [270.5, 240.5, 211];
            for (i = 0; i < n && i < 3; i++) {
                var dr = (r.dropper === i), y0 = dy(rowY[i]);
                var c0 = dr ? LOSS : CREAM;
                fit(txt(b, (i === 0 ? 'YOU' : this.names[i]) + (dr ? ' (drop)' : ''), 17.5, px(248.8), y0,
                        { color: c0, ax: 0 }), 128);
                txt(b, '' + r.points[i], 17.5, px(413.8), y0, { color: c0 });
                txt(b, signed(r.delta[i]), 17.5, px(507), y0, { color: r.delta[i] < 0 ? LOSS : CREAM });
                txt(b, TonkTable.gold(st.gold[i]), 17.5, px(614.5), y0, { color: st.gold[i] < 0 ? LOSS : CREAM });
            }
            txt(b, lines.rows[0] || '', 21, 0, dy(186.3), { color: CREAM });
        } else {
            txt(b, 'PLAYER', 12, px(276), dy(306.5), { color: HEAD, ax: 0 });
            txt(b, 'PTS', 12, px(433.4), dy(306.5), { color: HEAD });
            txt(b, 'WIN/LOSE', 12, px(516.5), dy(306.5), { color: HEAD });
            txt(b, 'COINS', 12, px(616.6), dy(306.5), { color: HEAD });
            for (i = 0; i < n; i++) {
                var won = r.winners.indexOf(i) >= 0, ry = 277.2 - 36.7 * i;
                var plate = TH.img(won ? 'th_sh_row_hi' : 'th_sh_row');
                plate.setPosition(px(won ? 444.4 : 444.7), dy(won ? ry : ry - 1.2));
                b.addChild(plate, won ? 2 : 1);
                var av = avOf(this, i, 32);
                av.setPosition(px(259.5), dy(ry));
                b.addChild(av, 3);
                var vc = won ? GOLD : LOSS;
                fit(txt(b, (i === 0 ? 'YOU' : this.names[i]) + (r.dropper === i ? ' (drop)' : ''), 17, px(290.5), dy(ry),
                        { color: CREAM, ax: 0, z: 4 }), 118);
                txt(b, '' + r.points[i], 20, px(433), dy(ry), { color: vc, z: 4 });
                txt(b, signed(r.delta[i]), 20, px(518.2), dy(ry), { color: r.delta[i] >= 0 ? GOLD : LOSS, z: 4 });
                txt(b, TonkTable.gold(st.gold[i]), 20, px(617.5), dy(ry), { color: st.gold[i] >= 0 ? GOLD : LOSS, z: 4 });
            }
            txt(b, lines.rows[0] || '', 22.4, 0, dy(169.8), { color: CREAM });
            if (lines.rows[1]) fit(txt(b, lines.rows[1], 13.7, 0, dy(150.2), { color: CREAM, bold: true }), 420);
        }

        var label = 'NEXT HAND';
        var holder = p.node;
        var goNext = function () { p.close(); self._afterResult(over); };
        p.node._onBack = goNext;
        var by = undo ? 137 : 111.4, left = (canUndo || gain > 0);
        var nb = TH.button(b, 'orange', label, 214.7, goNext, { h: 52.7, size: 20.8 });
        nb.setPosition(left ? px(undo ? 554.8 : 557) : 0, dy(by));
        var cnt = TonkDefs.RESULT_AUTO_SEC;
        var tick = function () {
            if (!holder._cdHold) {
                nb.setLabel(label + ' (' + cnt + ')');
                if (cnt <= 0) { goNext(); return; }
                cnt--;
            }
            holder.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(tick)));
        };
        tick();
        if (canUndo) {
            var a = TonkUi.IMG.th_sh_undo;
            var un = TH.pill(b, 'th_sh_undo', 'UNDO DROP', a.w * PX, a.h * PX, function () {
                p.close();
                self._onUndoDrop();
            }, { size: 17.5, tx: 4, color: CREAM, shadowColor: SH, shDY: 2 });
            un.setPosition(px(337.1), dy(137.2));
        } else if (gain > 0) {
            this._thX2(b, holder, px(333.9), dy(111.4), 210.6, 55, gain, 'tonk_x2');
        }
    };

    /* == ket tran ========================================================== */

    /**
     * Bang ket tran (mockup tk_win / tk_lose). Cung hop dong TgKit._matchOverPanel (names, chips, won, gain, sub,
     * fmt, seat0LastOnTie, buttons[{label, ad, stay, cb(bt, shut, alive)}]): x2 COINS = nut man tim, PLAY AGAIN cam,
     * LOBBY den; X goc tren = LOBBY.
     *   VICTORY: tia vang + chu VICTORY, MOST COINS WON, ba hang huy chuong + avatar + so, dong xu + "+N COINS".
     *   DEFEAT : chu DEFEAT, MOST COINS WON + avatar nha vo dich, ba hang 1ST / 2ND / 3RD (hang cua minh nen cam).
     */
    M._matchOverPanel = function (o) {
        if (!has('th_sh_rank1') || !has('th_sh_t_victory')) return TgKit.table._matchOverPanel.call(this, o);
        var self = this, n = o.names.length, i;
        snd(o.won ? 'fanfare' : 'lose', o.won ? 1 : undefined);
        duck(3500);
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
        rows.sort(function (a, b) {
            return (o.lowWins ? a.chips - b.chips : b.chips - a.chips) ||
                   (o.seat0LastOnTie ? (a.seat === 0) - (b.seat === 0) : 0) || a.seat - b.seat;
        });
        var champ = rows[0].seat, won = !!o.won && has('th_sh_t_victory'), lose = !won && has('th_sh_lrow');
        // 05/11 lan 3 (anh: "MOST COINS WON + vuong mien de len vien khung"): khung cu thap hon mockup 36-39 du o mep
        // tren (dai vang tren cua th_ui_frame - hang anh 52..62, 29 du duoi mep anh - nam ngay dong MOST COINS WON).
        // Nay mep khung khop dai vang mockup do theo hang pixel: VICTORY dai tren y 146 / duoi 806 (anh cat 1536 x 864)
        // -> mep anh 444,4 / 29,7 du; DEFEAT dai tren (doan hai ben) y 205 / duoi 762 -> 410,3 / 55,1 du.
        var FTOP = won ? 444.4 : 410.3, FBOT = won ? 29.7 : 55.1;
        var CY = (FTOP + FBOT) / 2, PW = 551, PH = FTOP - FBOT;
        var p = TH.popup(this, PW, PH, { cy: CY });
        var b = p.box, node = p.node;
        var dy = function (y) { return y - CY; };
        var px = function (x) { return x - 444.4; };
        var fmt = function (v) { return o.fmt ? o.fmt(v) : signed(v); };
        var RANK = ['1ST', '2ND', '3RD', '4TH'];

        if (won) {
            var rays = TH.img('th_sh_rays');
            TH.fx.additive(rays);
            rays.setPosition(px(436.9), dy(448.8));
            b.addChild(rays, 0);
            rays.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 150), cc.fadeTo(0.9, 255))));
            var vt = art('th_sh_t_victory', 300);
            vt.setPosition(px(442), dy(440.1));
            b.addChild(vt, 6);
            var crown = TH.img('th_sh_crown');
            crown.setPosition(px(311.5), dy(369.2));          // than vuong mien moi can giua anh (anh cu lech 1 px)
            b.addChild(crown, 3);
            txt(b, 'MOST COINS WON', 24.4, px(460.9), dy(367.8), { color: cc.color(255, 228, 176) });
            var RY = [316.0, 258.1, 203.4];
            for (i = 0; i < rows.length && i < 3; i++) {
                var r = rows[i], ry = RY[i];
                var pl = TH.img('th_sh_rank' + (i + 1));
                pl.setPosition(px([444.2, 444.4, 444.7][i]), dy(ry));
                b.addChild(pl, 1);
                txt(b, RANK[i], 13, px(281), dy(ry), { color: MEDAL, shadow: false, z: 3 });
                var av = avOf(this, r.seat, 46);
                av.setPosition(px(345.5), dy(ry));
                b.addChild(av, 0);
                // ten dai (CLARENCE) cham vach doc 507,5 du -> toi da 104 du (05/11 lan 3)
                fit(txt(b, r.seat === 0 ? 'YOU' : o.names[r.seat], 19.5, px(392.4), dy(ry), { color: CREAM, ax: 0 }), 104);
                // 05/11 lan 3 (soat cung popup): so dai (+64000) de len dong xu cua hang (mep phai xu 556 du) -> co trong 64 du
                fit(txt(b, fmt(r.chips), 22, px(626.7), dy(ry), { color: CREAM, ax: 1 }), 64);
            }
            var subY = 168.1;
            txt(b, (o.sub && /HANDS/.test(o.sub)) ? ('COINS WON OVER ' + (this.state ? this.state.matchHands : 10) + ' HANDS')
                                                  : (o.sub || ''), 14, px(441.3), dy(subY), { color: CREAM });
            if (o.gain > 0) {
                var cp = TH.img('th_sh_coins');
                cp.setPosition(px(314.2), dy(134));
                b.addChild(cp, 2);
                var g = txt(b, '+' + comma(o.gain) + ' COINS', 38, px(498.6), dy(135.7), { color: GOLD, shDY: 3 });
                // 05/11 lan 3: '+30,000 COINS' tran mep phai khung -> co trong 255 du (giua dong xu va vien phai)
                var gk = Math.min(1, 255 / Math.max(1, g.getContentSize().width));
                g.setScale(0.2 * gk);
                g.runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.4, 1.12 * gk).easing(cc.easeBackOut()), cc.scaleTo(0.12, gk)));
            }
            TH.fx.twinkle(b, 0, dy(316), 420, 60, 5, 0.5, 0, 0.6, 0.4);
            // Thang tran (luat 16): sao bung sau chu VICTORY + mot dot giay mau roi qua ca man.
            TH.fx.stars(b, px(442), dy(440.1), 5, 14, 230, 0.25);
            confetti(b, px(444.5), dy(this.H + 20), this.W * 0.96, this.H + 60, 9, 24, 2.6);
        } else {
            var dt = art('th_sh_t_defeat', 262);
            dt.setPosition(px(444), dy(410));
            b.addChild(dt, 6);
            var lc = TH.img('th_sh_lcrown');
            lc.setPosition(px(338), dy(352.7));
            b.addChild(lc, 3);
            txt(b, 'MOST COINS WON', 19.7, px(465), dy(354.7), { color: cc.color(255, 228, 176) });
            var ch = TH.img('th_sh_champ');
            ch.setPosition(px(443.6), dy(309.3));
            b.addChild(ch, 1);
            var cav = avOf(this, champ, 56);
            cav.setPosition(px(384.5), dy(309));
            b.addChild(cav, 0);
            // 05/11 lan 3: ten dai (CLARENCE) cham vien bang - long den cua bang 418..531 du (anh champ cot 310..512) ->
            // tam 474,4, toi da 100 du
            fit(txt(b, champ === 0 ? 'YOU' : o.names[champ], 21, px(474.4), dy(307.6), { color: CREAM }), 100);
            var LY = [256.7, 218.2, 179.7];
            for (i = 0; i < rows.length && i < 3; i++) {
                var rr = rows[i], ly = LY[i], me = (rr.seat === 0);
                var lp = TH.img((me && lose) ? 'th_sh_lrow_me' : 'th_sh_lrow');
                lp.setPosition(px(444), dy(ly));
                b.addChild(lp, 1);
                txt(b, RANK[i], 19, px(289), dy(ly), { color: cc.color(255, 220, 160) });
                fit(txt(b, me ? 'YOU' : o.names[rr.seat], 19, px(450), dy(ly), { color: CREAM }), 150);
                fit(txt(b, fmt(rr.chips), 19, px(618), dy(ly), { color: CREAM, ax: 1 }), 85);
            }
            txt(b, 'COINS WON OVER ' + (this.state ? this.state.matchHands : 10) + ' HANDS', 13.6, 0, dy(149),
                { color: CREAM });
            if (o.gain > 0) {
                fit(txt(b, '+' + comma(o.gain) + ' COINS', 18, 0, dy(130), { color: GOLD }), 300);
            }
        }

        // Nut: x2 (man tim) / PLAY AGAIN (cam) / LOBBY (den).
        var bts = o.buttons || [], gone = false;
        var shut = function () { if (gone) return; gone = true; p.close(); };
        var alive = function () {
            if (gone) return false;
            try { return !!node.getParent(); } catch (e) { return false; }
        };
        var layout = won ? (bts.length >= 3 ? [[278, 154.5], [451, 172], [618, 140.6]] : [[365, 172], [535, 172]])
                         : (bts.length >= 3 ? [[278, 154.5], [451, 172], [618, 140.6]] : [[337.5, 208], [555, 204]]);
        var BY = won ? 82.2 : (bts.length >= 3 ? 100 : 106.5);
        var lobby = null;
        var mk = function (bd, slot) {
            var kind = bd.ad ? 'plum' : (/LOBBY/.test(bd.label) ? 'black' : 'orange');
            var bt = TH.button(b, kind, bd.label, slot[1], function () {
                if (gone) return;
                if (bd.stay) { if (bd.cb) bd.cb(bt, shut, alive); return; }
                shut();
                if (bd.cb) bd.cb();
            }, { h: 42.8, size: kind === 'black' ? 19.5 : 21 });
            bt.setPosition(px(slot[0]), dy(BY));
            if (/LOBBY/.test(bd.label)) lobby = bd;
            return bt;
        };
        for (i = 0; i < bts.length && i < layout.length; i++) mk(bts[i], layout[i]);
        var toLobby = function () { if (gone) return; shut(); if (lobby && lobby.cb) lobby.cb(); else self.scene.backToLobby(); };
        // Nut X goc tren phai (mockup) = ve sanh, phim Back cung vay.
        var xb = new cc.Node(), xv = new cc.Node();
        xb.setContentSize(48, 48);
        xb.setAnchorPoint(0.5, 0.5);
        xv.setPosition(24, 24);
        xb.addChild(xv);
        xv.addChild(TH.img('th_ui_close'));
        // X: VICTORY dung cho mockup; DEFEAT ha theo dai tren moi (tam dau X mockup 367,4 du, 14 du duoi dai vang)
        xb.setPosition(px(689.6), dy(won ? 389.8 : 358.7));
        b.addChild(xb, 8);
        TH.touchIn(xb, xv, 48, 48, toLobby, b);
        node._onBack = toLobby;
        return { node: node, box: b };
    };

    /* == het xu ============================================================ */

    /** Het coin cho muc cuoc (mockup tk_broke): hop vang rong, dong can bao nhieu coin, meo lay coin, nut LOBBY. */
    M._tgBroke = function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        if (!has('th_sh_btn_long')) return TgKit.table._tgBroke.call(this, need);
        var self = this;
        if (this._brokeOpen) return true;
        this._brokeOpen = true;
        CardProfile.flush();
        var CY = 217.6;
        var p = TH.popup(this, 473, 258, { title: 'OUT OF COINS', cy: CY });
        var b = p.box;
        var cs = TH.img('th_ui_case');
        cs.setPosition(0, 259 - CY);
        b.addChild(cs, 1);
        fit(txt(b, 'You need ' + need + ' coins to keep playing.', 19, 0, 209.5 - CY, { color: CREAM, bold: true }), 430);
        var tip = ('TIP: ' + TgKit.brokeLine()).toUpperCase(), cut = tip.length > 44 ? tip.lastIndexOf(' ', 44) : -1;
        if (cut > 0) {
            fit(txt(b, tip.slice(0, cut), 12.5, 0, 189.5 - CY, { color: GOLD, bold: true }), 420);
            fit(txt(b, tip.slice(cut + 1), 12.5, 0, 172 - CY, { color: GOLD, bold: true }), 420);
        } else {
            fit(txt(b, tip, 12.5, 0, 181 - CY, { color: GOLD, bold: true }), 420);
        }
        var go = function () {
            p.close();
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        };
        var lb = TH.pill(b, 'th_sh_btn_long', 'LOBBY', 218.9, 79 * PX, go,
                         { size: 21, color: GOLD, shadowColor: SH, shDY: 2 });
        lb.setPosition(0, 122.7 - CY);
        p.node._onBack = go;
        return true;
    };

    /* == am thanh (CardSnd.js - tieng chung game bai) ======================== */

    /** Moi nuoc di (ca bot) mot tieng: rut noc / an la bai = nhac la ('pick' - 05/11 anh duyet, rut noc khong con 'deal'
     *  leng keng), ha bo = xep bo, ghep / bo la / DROP = vut. */
    M._apply = function (move, seat) {
        var t = move && move.t;
        if (t === 'DRAW_STOCK' || t === 'DRAW_DISCARD') snd('pick');
        else if (t === 'SPREAD') snd('meld');
        else if (t === 'HIT' || t === 'DISCARD') snd('toss');
        else if (t === 'DROP') snd('toss', 2);
        return this._pt_apply(move, seat);
    };

    /** Dau van: tieng xao bai - keu trong luc bang "HAND x OF y" (chia bai chay SAU bang do). */
    M._startHand = function () {
        snd('shuffle');
        return this._pt_startHand.apply(this, arguments);
    };

    /**
     * Chia bai: tieng LA DAP BAN ('toss', s_toss0 / s_toss1 xen ke) dung luc la CHAM cho. 05/11 (anh duyet cho moi game
     * bai, nhu Pusoy Dos v10): truoc la 'deal' (s_deal0..2 ngau nhien - s_deal0 co not vang 9,2 kHz, s_deal1/2 xoet cao)
     * phat luc la ROI u bai, moi 0,07 s -> nghe "leng keng". TonkTable._dealAnim: la thu i roi u luc DEAL_GAP * i, bay
     * DEAL_FLY -> cham cho luc DEAL_GAP * i + DEAL_FLY. DEAL_GAP 0,07 < 0,11 s nen cu `step` la mot tieng (la cuoi luon
     * co tieng), cac tieng cach nhau >= 0,11 s.
     */
    M._dealAnim = function () {
        var st = this.state, n = 0, i;
        for (i = 0; st && i < this.nPlayers; i++) n += st.hands[i].length;
        var gap = TonkTable.DEAL_GAP, step = Math.max(1, Math.ceil(0.11 / gap - 1e-6)), k = 0;
        var host = new cc.Node(), acts = [], t = 0;
        for (i = (n - 1) % step; i < n; i += step) {
            var at = gap * i + TonkTable.DEAL_FLY;
            acts.push(cc.delayTime(Math.max(0.001, at - t)));
            acts.push(cc.callFunc((function (v) { return function () { snd('toss', v); }; })(k++ % 2)));
            t = at;
        }
        acts.push(cc.removeSelf());
        this.addChild(host);
        host.runAction(cc.sequence(acts));
        return this._pt_dealAnim.apply(this, arguments);
    };

    /** La ngua dau tien lat ra tu noc. */
    M._tgFlipFirstDiscard = function (deck, cb) {
        snd('flip');
        return TgKit.table._tgFlipFirstDiscard.call(this, deck, cb);
    };

    /** Cham chon / bo chon la tren tay: tieng nhac la nhe. */
    M._touchEnded = function () {
        var s0 = this.sel, g0 = this.selSet;
        var ret = this._pt_touchEnded.apply(this, arguments);
        if (this.sel !== s0 || this.selSet !== g0) snd('pick');
        return ret;
    };

    /** Xu bay ve vi: tieng xu luc bung ra va luc cham vi. */
    /** Xu bay ve vi trong ban: ban "to va da" (flyCoinsH) thay chong xu nho bay thang cua TgKit. */
    M._flyCoins = function (fromX, fromY, count, onLand) {
        if (!has('th_fx_coin')) {
            snd('coin');
            return TgKit.table._flyCoins.call(this, fromX, fromY, count, function () { snd('coin'); if (onLand) onLand(); });
        }
        return flyCoinsH(this, fromX, fromY, count, this._coinXY, onLand, this._coinBump || this._coinPlate);
    };

    TH.comma = comma;
})();
