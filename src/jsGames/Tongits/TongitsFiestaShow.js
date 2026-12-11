/**
 * Tongits - TongitsFiestaShow.js - khoanh khac trong van cua ao FIESTA GRANDE (anh duyet bo mockup 03/11/2026 "Ok nhe"):
 * START! moi dau tran, HAND x OF y + DEALING..., TONGITS! / BISAKLAT! (_tgSpecialWin), FIGHT WON! / CAUGHT! / STOCK OUT
 * (_endFx, sau khi lat bai tung ghe), bang HAND OVER (_resultPanel, the trang thai sau FIGHT), VICTORY / DEFEAT
 * (_matchOverPanel), va GIAO DIEN man FIGHT (mang 4 mau, chu art, nut theo mau trang thai, bong "..." nghi) qua cac moc
 * cua TongitsFightPanel (LOOK / btnMaker / thinkMaker / DIM_ANSWERED).
 *
 * Tron vao `TongitsFiesta.table` (TongitsTable.js tron luc extend): ghi de ham cung ten, GIU NGUYEN logic (thu tu goi,
 * coin, quang cao, dem nguoc) - chi doi hinh theo mockup tgf_start / tgf_deal / tgf_tongits / tgf_bisaklat /
 * tgf_stockout / tgf_fightwon_f / tgf_caught / tgf_result_f / tgv_d1..d4 / tgf_win_f / tgf_lose_f / tgv_a1..c2.
 * Mau FIGHT (anh chot 03/11, MOT mau moi trang thai o MOI noi): FIGHT!! vang | CHALLENGE do tham vien vang |
 * FOLD xanh hoang gia | BURNED than vet nut than hong | nghi = bong kem "...".
 *
 * Anh: res/TongitsFiesta/sh/ (tongits-reskin-art/show: cut_titles.py = to chu Codex trong suot; cut_show.py = tam tach
 * Codex cua chinh mockup + to kit mang FIGHT). Toa do = diem thiet ke do tren mockup (px cat / 1,728).
 * Viet ES5 (SpiderMonkey cua JSB): khong let/const/arrow, KHONG trung khoa trong mot object literal.
 */
(function () {
    var TF = TongitsFiesta, PX = TF.PX;
    var M = TF.table || {};
    TF.table = M;
    if (!TF.lobby) TF.lobby = {};

    /* == anh ================================================================ */

    TF.add({
        // chu tieu de (to tgf_titles / tgf_titles2 / tgv_words, giu 1:1 px - hien bang art(key, rong du))
        tf_sh_t_start: { f: 'sh/t_start.webp', w: 607, h: 228 },
        tf_sh_t_tongits: { f: 'sh/t_tongits.webp', w: 610, h: 247 },
        tf_sh_t_bisaklat: { f: 'sh/t_bisaklat.webp', w: 597, h: 237 },
        tf_sh_t_victory: { f: 'sh/t_victory.webp', w: 631, h: 241 },
        tf_sh_t_defeat: { f: 'sh/t_defeat.webp', w: 596, h: 192 },
        tf_sh_t_stockout: { f: 'sh/t_stockout.webp', w: 626, h: 222 },
        tf_sh_t_caught: { f: 'sh/t_caught.webp', w: 437, h: 186 },
        tf_sh_t_fightwon: { f: 'sh/t_fightwon.webp', w: 677, h: 296 },
        tf_sh_w_fight: { f: 'sh/w_fight.webp', w: 556, h: 313 },
        tf_sh_w_challenge: { f: 'sh/w_challenge.webp', w: 694, h: 333 },
        tf_sh_w_fold: { f: 'sh/w_fold.webp', w: 450, h: 211 },
        tf_sh_w_burned: { f: 'sh/w_burned.webp', w: 514, h: 188 },
        // the trang thai (to tgv_btns, chu in san - dung chu cua code: FIGHT!! / CHALLENGE / FOLD / BURNED x2)
        tf_sh_tag_fight: { f: 'sh/tag_fight.webp', w: 279, h: 86 },
        tf_sh_tag_take: { f: 'sh/tag_take.webp', w: 280, h: 86 },
        tf_sh_tag_fold: { f: 'sh/tag_fold.webp', w: 279, h: 87 },
        tf_sh_tag_burned: { f: 'sh/tag_burned.webp', w: 284, h: 86 },
        tf_sh_think: { f: 'sh/think.webp', w: 219, h: 148 },
        // bang HAND trong (Codex xoa chu tren to tgf_titles) - chu HAND x OF y do code in
        tf_sh_t_hand: { f: 'sh/t_hand.webp', w: 635, h: 223 }
    });
    TF.add(S_IMG());

    /**
     * Anh FIGHT dung chung cua Tongits (res/Tongits, TongitsTable.ART) DOI sang ao Fiesta khi o Tongits (install luu
     * ban goc, uninstall tra lai): mang ben / mang duoi 4 mau + 4 chu art.
     */
    TF.remap({
        fight_side_win: 'tf_sh_side_gold', fight_band_win: 'tf_sh_down_gold',
        fight_side_blue: 'tf_sh_side_red', fight_band_blue: 'tf_sh_down_red',
        fight_side: 'tf_sh_side_blue', fight_band: 'tf_sh_down_blue',
        fight_side_dark: 'tf_sh_side_char', fight_band_dark: 'tf_sh_down_char',
        fight_title: 'tf_sh_w_fight', challenge_word: 'tf_sh_w_challenge',
        fold_word: 'tf_sh_w_fold', burned_word: 'tf_sh_w_burned'
    });

    var CREAM = cc.color(255, 240, 214), SH = cc.color(26, 6, 4), GOLD = cc.color(255, 214, 96);
    var HEAD = cc.color(240, 206, 140), LOSS = cc.color(255, 120, 112), WHITE = cc.color(255, 255, 255);
    var EMBER = cc.color(255, 140, 40), REDL = cc.color(255, 72, 64);

    /** Tieng chung game bai (CardSnd.js) - thieu module (ban cu / harness) thi im. */
    function snd(name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); }
    function duck(ms) { if (typeof CardSnd !== 'undefined') CardSnd.duck(ms); }

    function has(k) {
        var a = TonkUi.IMG[k];
        if (!a) return false;
        try { return jsb.fileUtils.isFileExist((a.dir || TF.DIR) + a.f); } catch (e) { return true; }
    }
    function txt(p, s, size, x, y, o) {
        o = o || {};
        if (!o.shadowColor) o.shadowColor = SH;
        if (o.shDY === undefined) o.shDY = 2;
        var t = TF.text(s, size, o);
        t.setCascadeOpacityEnabled(true);      // chu (nhan + bong) mo theo node cha (ruy bang / hang dang hien dan)
        t.setPosition(x, y);
        p.addChild(t, o.z || 4);
        return t;
    }
    function fit(t, maxW) {
        var w = t.getContentSize().width;
        if (w > maxW) t.setScale(maxW / w);
        return t;
    }
    /**
     * Dong chu trong MAT ruy bang / bang (anh 04/11 v4 muc 15: "text 'You went tongits...' tran ra ngoai slot"): thu lan
     * luot cac cau `alts` (dai -> ngan) o co `size`; cau dau tien vua `maxW` (be ngang mat ruy bang da tru le hai dau) -
     * hoac vua khi thu nho DEU toi LINE_K - thi dung. Khong cau nao vua: cau cuoi (ngan nhat) thu nho cho vua. Ruy bang chi
     * cao mot dong nen rut gon cau thay vi xuong dong; khong bao gio ep ngang.
     */
    var LINE_K = 0.86;
    function fitAlt(p, alts, size, x, y, o, maxW) {
        var t = null, k = 1, i;
        for (i = 0; i < alts.length; i++) {
            if (!alts[i]) continue;
            if (t) t.removeFromParent(true);
            t = txt(p, alts[i], size, x, y, o);
            k = maxW / Math.max(1, t.getContentSize().width);
            if (k >= LINE_K) break;
        }
        if (t && k < 1) t.setScale(k);
        return t;
    }
    /** Anh tf_sh_* rong `w` diem (anh luu 1:1 px cua to Codex). */
    function art(key, w) {
        var sp = TonkUi.sprite(key);
        sp.setScale(w / TonkUi.IMG[key].w);
        return sp;
    }
    /** Anh tf_sh_* dat vao parent tai (x, y), z (co x1,8 nhu TF.img). */
    function put(parent, key, x, y, z) {
        var sp = TF.img(key);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 0);
        return sp;
    }
    function avKey(self, seat) {
        if (seat === 0) return 'avatar_me';
        return (self.avKeys && self.avKeys[seat]) || TonkUi.avatarKey(seat);
    }
    function avOf(self, seat, d) {
        var k = avKey(self, seat);
        if (TonkUi.IMG[k]) return TonkUi.icon(k, d, d);
        return TonkUi.avatar(seat, d);
    }
    function comma(n) {
        var neg = n < 0, s = '' + Math.abs(Math.round(n)), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (neg ? '-' : '') + s + out;
    }
    function signed(n) { return (n > 0 ? '+' : '') + comma(n); }
    function nameOf(self, s) { return (s === 0) ? 'YOU' : (self.names[s] || ''); }

    /** Tam vong avatar cua ghe `seat` tren ban (doc TgKit seat; ban Fiesta tu dat cho). */
    function seatXY(t, seat) {
        var sv = t._seat && t._seat[seat];
        if (sv && (sv.ax || sv.ay)) return { x: sv.ax, y: sv.ay };
        if (seat === 0) return { x: 50, y: 82 };
        return { x: seat === 1 ? 52 : t.W - 52, y: 390 };
    }

    /** Bat ra: nho -> qua co -> dung (back-out). */
    function pop(node, delay, k, t) {
        k = k || 1;
        node.setScale(0.15 * k);
        node.runAction(cc.sequence(cc.delayTime(delay || 0), cc.scaleTo(t || 0.26, 1.12 * k).easing(cc.easeBackOut()),
                                   cc.scaleTo(0.1, k)));
    }
    /** Bat truyen do mo cho ca cay con (nut pill / la bai co node con rieng - khong thi chu / mat bai hien truoc nen). */
    function cascadeAll(node) {
        node.setCascadeOpacityEnabled(true);
        var ch = node.getChildren(), i;
        for (i = 0; i < ch.length; i++) cascadeAll(ch[i]);
        return node;
    }
    /** Hien dan + bat nhe tai cho (cho bang / ruy bang / nut). */
    function rise(node, delay, k) {
        k = k || 1;
        cascadeAll(node);
        node.setOpacity(0);
        node.setScale(0.6 * k);
        node.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.16), cc.scaleTo(0.3, k).easing(cc.easeBackOut()))));
    }
    /** Dap vao giua: to -> nho qua -> dung, giu `hold` giay, mo di roi go node + goi cb. */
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
    /** Chum tia (TF.fx.burst lap mai) song `life` giay roi mo di + tu go. */
    function burst(parent, x, y, z, k, delay, life) {
        var n = TF.fx.burst(parent, x, y, z, k, delay);
        n.runAction(cc.sequence(cc.delayTime((delay || 0) + life), cc.fadeOut(0.3), cc.removeSelf()));
        return n;
    }
    /** Phao hoa (manh Codex) no tai (x, y): bung to dan + mo, `k` = co. Tu go. */
    function firework(parent, key, x, y, z, k, delay) {
        if (!has(key)) return;
        var f = TF.fx.additive(TF.img(key)), s0 = f.getScale() * (k || 1);
        f.setPosition(x, y);
        f.setScale(s0 * 0.25);
        f.setOpacity(0);
        parent.addChild(f, z);
        f.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.05, 255),
            cc.spawn(cc.scaleTo(0.55, s0).easing(cc.easeExponentialOut()),
                     cc.sequence(cc.delayTime(0.5), cc.fadeOut(0.6))),
            cc.removeSelf()));
    }
    /** Phao hoa lap lai quanh (x, y) moi `every` giay trong `sec` giay (vi tri xe dich ngau nhien). */
    function fireworks(parent, keys, pts, z, k, delay, sec, every) {
        var n = Math.max(1, Math.floor(sec / every)), i;
        for (i = 0; i < n; i++) {
            var p = pts[i % pts.length];
            firework(parent, keys[i % keys.length], p[0] + (Math.random() - 0.5) * 30, p[1] + (Math.random() - 0.5) * 20,
                     z, k * (0.8 + Math.random() * 0.35), delay + i * every);
        }
    }
    /** `n` manh giay mau (manh Codex) roi tu `top` (rong `w` quanh x), roi xa `fall` du, rai trong `span` giay. */
    function confetti(parent, x, top, w, fall, z, n, span) {
        var ks = [], i;
        for (i = 1; i <= 12; i++) if (has('tf_sh_conf' + i)) ks.push('tf_sh_conf' + i);
        for (i = 1; i <= 9; i++) if (has('tf_sh_ca_cf' + i)) ks.push('tf_sh_ca_cf' + i);
        if (!ks.length) return;
        for (i = 0; i < n; i++) {
            var cf = TF.img(ks[i % ks.length]);
            cf.setScale(cf.getScale() * (0.75 + Math.random() * 0.4));
            cf.setPosition(x + (Math.random() - 0.5) * w, top);
            cf.setRotation(Math.random() * 360);
            parent.addChild(cf, z);
            cf.runAction(cc.sequence(cc.delayTime(Math.random() * span),
                cc.spawn(cc.moveBy(1.8 + Math.random() * 0.8, (Math.random() - 0.5) * 120, -fall).easing(cc.easeSineIn()),
                         cc.rotateBy(2.4, 240 + Math.random() * 360)),
                cc.removeSelf()));
        }
    }
    /** Mot dong xu vang (manh Codex; chua co thi xu chung coin_icon) duong kinh d. */
    function coin(d) {
        if (has('tf_fx_coin')) return TonkUi.icon('tf_fx_coin', d, d);
        if (has('tf_sh_coin')) return TonkUi.icon('tf_sh_coin', d, d);
        return TonkUi.icon('coin_icon', d, d);
    }
    /**
     * Xu bay vong cung tu `from` ve `to` (n dong, lan luot) kem vet sao; dong dau cham dich thi tieng xu + vong song
     * + sao bung tai do.
     */
    function coinsTo(t, parent, z, from, to, n, delay, d) {
        var cx = t.W / 2, my = (from.y + to.y) / 2, mx = (from.x + to.x) / 2;
        var ctl = cc.p(mx + (cx - mx) * 0.4, my + 70 + (t.H / 2 - my) * 0.25);
        for (var q = 0; q < n; q++) {
            (function (q) {
                var c = coin(d || 26), s0 = c.getScale();
                c.setPosition(from.x, from.y);
                c.setScale(s0 * 0.3);
                c.setOpacity(0);
                parent.addChild(c, z);
                var k = cc.p(ctl.x + (Math.random() - 0.5) * 60, ctl.y + (Math.random() - 0.5) * 36);
                c.runAction(cc.sequence(cc.delayTime(delay + q * 0.07),
                    cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.12, s0 * 1.15)),
                    cc.callFunc(function () { if (q % 2 === 0) TF.fx.stars(parent, c.getPositionX(), c.getPositionY(), z - 1, 2, 26, 0, 0.45); }),
                    cc.spawn(cc.bezierTo(0.62, [k, k, cc.p(to.x, to.y)]).easing(cc.easeSineIn()), cc.rotateBy(0.62, 360)),
                    cc.callFunc(function () {
                        if (q !== 0) return;
                        snd('coin');
                        TF.fx.shock(parent, to.x, to.y, z - 1, 0.7, 0);
                        TF.fx.stars(parent, to.x, to.y, z - 1, 7, 70, 0, 0.8);
                    }),
                    cc.spawn(cc.fadeOut(0.1), cc.scaleTo(0.1, s0 * 0.4)),
                    cc.removeSelf()));
            })(q);
        }
    }
    /** Lop toi phu ca man (mo dan toi `a`). */
    function veil(parent, W, H, a, z) {
        var v = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        parent.addChild(v, z || 0);
        v.runAction(cc.fadeTo(0.25, a));
        return v;
    }
    /** Vien sang (tia Codex) song lap lai sau tieu de: hien dan, nhip tho, het `life` thi mo. */
    function glow(parent, key, x, y, z, k, delay, life) {
        if (!has(key)) return null;
        var g = TF.fx.additive(TF.img(key)), s0 = g.getScale() * (k || 1);
        g.setPosition(x, y);
        g.setScale(s0 * 0.7);
        g.setOpacity(0);
        parent.addChild(g, z);
        g.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.3), cc.scaleTo(0.45, s0).easing(cc.easeBackOut())),
            cc.callFunc(function () {
                g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 170), cc.fadeTo(0.8, 255))));
            })));
        if (life) g.runAction(cc.sequence(cc.delayTime((delay || 0) + life), cc.fadeOut(0.3), cc.removeSelf()));
        return g;
    }
    /** Chu tren bang / ruy bang: trang dam bong toi, co theo be ngang `maxW`. */
    function label(p, s, size, x, y, maxW, o) {
        o = o || {};
        var t = txt(p, s, size, x, y, { color: o.color || WHITE, shadowColor: o.shadowColor || SH, shDY: o.shDY || 2,
                                         z: o.z || 6, bold: o.bold });
        if (maxW) fit(t, maxW);
        return t;
    }

    /* == hinh hoc (diem thiet ke, do tren mockup) ============================== */

    var S = {
        // START! (tgf_start): tam chu (444,5 + lech, 264), rong 444 du
        start: { y: 268, w: 444, dx: 0 },
        // HAND 1 OF 6 (tgf_deal): bang go tam (444,5, 424), rong 182 du; chu vang 22; DEALING... (444,5, 190) 19
        hand: { y: 424, w: 186, ty: 0, size: 25, dealY: 190, dealSize: 22 },
        // FIGHT: mang ben (tgv_a2/b1) 385 x 133 du, tam y 268, mep ngoai sat mep man; avatar 80 + vong 88 cach mep 57;
        // bang ten 84 x 25 duoi avatar 50; chu art lech vao trong 40, rong theo chu.
        side: { bw: 385, bh: 133, y: 268, edge: -2, avX: 57, avY: 7, avD: 78, ring: 88, nmY: -50, nmW: 84, nmH: 25,
                nmSize: 14.5, wx: 40, wy: 6, subY: -36, subSize: 15, burnDY: 9,
                w: { tf_sh_w_fight: 231, tf_sh_w_challenge: 249, tf_sh_w_fold: 213, tf_sh_w_burned: 235 } },
        // mang duoi cua minh (tgv_a1/b2): 693 x 115 du giua man, tam y 62; avatar lech trai 242
        down: { bw: 693, bh: 115, y: 62, avX: -242, avY: 6.5, avD: 78, ring: 88, nmY: -36, nmW: 84, nmH: 25,
                nmSize: 15, wx: 40, wy: 10, subY: -31, subSize: 16.5, burnDY: 9,
                w: { tf_sh_w_fight: 292, tf_sh_w_challenge: 365, tf_sh_w_fold: 236, tf_sh_w_burned: 270 } },
        // nut chon (tgv_b1 / c1 / b5 / b4a): hai nut tam W/2 -+ 115, y 46, rong 218 x cao 66; mot nut y 30 rong 262
        btn: { y: 47, y1: 42, dx: 114, w: 212, w1: 242, h: 71, whyDY: 84, size: 26, whySize: 18 },
        // bong nghi (tgv_a1): canh avatar bot 120 du phia trong, rong 67
        think: { dx: 121, dy: -4, w: 67 }
    };
    TF.S = S;

    /* == FIGHT: giao dien man FIGHT (moc TongitsFightPanel) ==================== */

    var BAND_KEY = {
        caller: ['tf_sh_side_gold', 'tf_sh_down_gold'], take: ['tf_sh_side_red', 'tf_sh_down_red'],
        fold: ['tf_sh_side_blue', 'tf_sh_down_blue'], burned: ['tf_sh_side_char', 'tf_sh_down_char']
    };
    function bandsReady() { return has('tf_sh_side_gold') && has('tf_sh_down_gold') && TF.on(); }

    TongitsFightPanel.LOOK = {
        dim: 178,           // mockup tgv_a1..c2: ni con ~30 % do sang
        band: function (table, seat, kind, W, H) {
            if (!bandsReady()) return null;
            if (seat === 0) {
                var d = S.down;
                return { bw: d.bw, bh: d.bh, x: W / 2, y: d.y, x0: W / 2, y0: d.y - H * 0.5, flip: false,
                         avX: d.avX, avY: d.avY, avD: d.avD, geo: d, bottom: true };
            }
            // 09/12 iOS ngang: mang ben doi vao khe tai tho / goc bo (table._safeX, Android = 0 -> sat mep nhu cu)
            var s = S.side, left = (seat === 1), sx = table._safeX || 0;
            var x = left ? s.edge + sx + s.bw / 2 : W - s.edge - sx - s.bw / 2;
            return { bw: s.bw, bh: s.bh, x: x, y: s.y, x0: x + (left ? -W * 0.6 : W * 0.6), y0: s.y, flip: !left,
                     avX: (left ? 1 : -1) * (s.avX - s.bw / 2), avY: s.avY, avD: s.avD, geo: s, bottom: false };
        },
        dress: function (table, seat, holder, g, name) {
            var d = g.geo;
            if (has('tf_sh_ring')) {
                var r = TonkUi.icon('tf_sh_ring', d.ring, d.ring);
                r.setPosition(g.avX, g.avY);
                holder.addChild(r, 2);
            }
            var lb = TF.text(seat === 0 ? 'YOU' : name, d.nmSize, { color: CREAM, shadowColor: SH, shDY: 1.5 });
            var w = Math.max(d.nmW, Math.round(lb.getContentSize().width) + 28);
            var y = g.avY + d.nmY;
            if (has('tf_sh_name')) {
                var pl = TF.slice9('tf_sh_name', w, d.nmH);
                pl.setPosition(g.avX, y);
                holder.addChild(pl, 3);
            }
            lb.setPosition(g.avX, y + 1);
            holder.addChild(lb, 4);
        },
        word: function (key, sd) {
            var g = sd.g;
            if (!g) return null;
            var d = g.geo, a = TonkUi.IMG[key], k0 = null, kk;
            // khoa REMAP (fight_title...) tro ve ban ghi tf_sh_w_*: do co theo ten file
            for (kk in d.w) if (TonkUi.IMG[kk] && TonkUi.IMG[kk].f === a.f) k0 = kk;
            var w = d.w[k0] || 230, h = w * a.h / a.w;
            var x = g.bottom ? d.wx : (g.flip ? -1 : 1) * d.wx;
            // BURNED co dong ly do NO MELD - PAYS DOUBLE ngay duoi (mockup tgv_b4b): day chu art len cho dong do tho
            return { x: x, y: d.wy + ((k0 === 'tf_sh_w_burned') ? (d.burnDY || 0) : 0), w: w, h: h };
        },
        sub: function (table, s, sd) {
            var d = sd.g ? sd.g.geo : S.side;
            var t = TF.text(s, d.subSize, { color: cc.color(255, 96, 80), shadowColor: cc.color(30, 4, 2), shDY: 1.5,
                                            outline: cc.color(40, 6, 4), outlineW: 1.2 });
            t.setPosition(sd.ax, d.subY);
            return t;
        },
        subZ: 4,            // dong ly do TREN chu art (quang chu BURNED khong de len)
        btn: S.btn,
        why: function (table, s) {
            return TF.text(s, S.btn.whySize, { color: REDL, shadowColor: cc.color(30, 2, 2), shDY: 1.5,
                                              outline: cc.color(50, 6, 6), outlineW: 1.2 });
        }
    };
    TongitsFightPanel.DIM_ANSWERED = false;

    /**
     * Tieng s_fight (trong lon + vut, ZPS 04/11) dung luc chu art DAP XUONG: FIGHT!! cua nguoi ho (chu bung o 0,35 s,
     * scaleTo 0,35 easeBackOut cham co that ~0,48 s, rung man 0,65 s) va moi CHALLENGE (chu bung 0,3 s, cham ~0,40 s).
     * Phat som ~0,06 s cho do tre SoundPool. Boc TongitsFightPanel.show (file ban goc khong sua); `_tfShowRaw` giu ham
     * goc de nap lai file nay khong boc chong. Action tao ngay luc runAction tren root panel: panel dong thi im theo.
     */
    var FIGHT_HIT = 0.42, CHALLENGE_HIT = 0.34;
    if (!TongitsFightPanel._tfShowRaw) TongitsFightPanel._tfShowRaw = TongitsFightPanel.show;
    TongitsFightPanel.show = function (table, o) {
        var st = TongitsFightPanel._tfShowRaw.apply(this, arguments);
        if (!st || !st.root || !TF.on()) return st;
        st.root.runAction(cc.sequence(cc.delayTime(FIGHT_HIT), cc.callFunc(function () { TF.sfx('fight'); })));
        var answer0 = st.answer;
        st.answer = function (seat, isTake, mode) {
            var fresh = (st.answers[seat] === undefined);
            answer0.apply(this, arguments);
            if (fresh && isTake && st.root && st.root.getParent()) {
                st.root.runAction(cc.sequence(cc.delayTime(CHALLENGE_HIT), cc.callFunc(function () { TF.sfx('fight'); })));
            }
        };
        return st;
    };

    /** Nut chon FIGHT theo mau trang thai: CHALLENGE do tham | FOLD (n) xanh | BURNED (n) than chu than hong. */
    TongitsFightPanel.btnMaker = function (table, kind, label, w, h, cb, root) {
        var key = 'tf_sh_btn_' + kind;
        if (!has(key) || !TF.on()) return TgKit.button(table, label, w, 54, cb, root,
                                                       { skin: kind === 'take' || kind === 'burned' ? 'orange' : 'blue', size: 21 });
        // anh = long nut dac + quang `pad` px moi ben: `w` x `h` la co LONG DAC (vien vang) nhu mockup.
        var a = TonkUi.IMG[key], pd = (a.pad || 0) * PX, hh = a.h * PX, k = h / (hh - 2 * pd);
        var n = TF.pill(root, key, label, w / k + 2 * pd, hh, cb, {
            size: S.btn.size / k, z: 5, ty: 1.5 / k, shDY: 2.5,
            color: kind === 'burned' ? EMBER : WHITE, shadowColor: kind === 'burned' ? cc.color(20, 6, 2) : SH });
        rise(n, 0.05, k);
        n._tap = cb;            // harness bam thu
        return n;
    };

    /** Bong "..." kem canh avatar bot dang nghi (tgv_a1): bat ra + nhip tho, panel tu go khi bot tra loi. */
    TongitsFightPanel.thinkMaker = function (table, seat, root) {
        if (!has('tf_sh_think') || !TF.on()) return null;
        var p = seatXY(table, seat), dir = (p.x < table.W / 2) ? 1 : -1;
        var n = new cc.Node();
        n.setPosition(p.x + dir * S.think.dx, p.y + S.think.dy);
        root.addChild(n, 6);
        var b = art('tf_sh_think', S.think.w);
        if (dir < 0) b.setScaleX(-b.getScaleX());
        n.addChild(b);
        n.setScale(0.2);
        n.runAction(cc.sequence(cc.scaleTo(0.22, 1.08).easing(cc.easeBackOut()), cc.scaleTo(0.08, 1),
            cc.callFunc(function () {
                n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, 1.05).easing(cc.easeSineInOut()),
                                                         cc.scaleTo(0.45, 1).easing(cc.easeSineInOut()))));
            })));
        return n;
    };

    /* == START! / HAND x OF y / DEALING... ==================================== */

    /** START! (to tgf_titles) dap giua ban + tia vang xoay sau chu + sao + giay mau; tan HET roi moi goi cb. */
    M._tgStartTitle = function (cb) {
        if (!has('tf_sh_t_start')) return TgKit.table._tgStartTitle.call(this, cb);
        var cx = this.W / 2 + S.start.dx, cy = S.start.y;
        var root = new cc.Node();
        root.setPosition(cx, cy);
        this.addChild(root, CardTable.Z_HUD - 1);
        burst(this, cx, cy - 6, CardTable.Z_HUD - 2, 1.7, 0.2, 1.0);
        TF.fx.stars(this, cx, cy, CardTable.Z_HUD - 2, 12, 260, 0.32);
        confetti(this, cx, cy + 60, 380, 260, CardTable.Z_HUD - 2, 14, 0.6);
        root.addChild(art('tf_sh_t_start', S.start.w), 0);
        this._tfStartOn = true;
        this._tfStartN = (this._tfStartN | 0) + 1;      // dem lan START (harness soi PLAY AGAIN / vao lai)
        TF.fx.twinkle(root, 0, 0, S.start.w * 0.9, 150, 1, 0.12, 1.0, 0.8, 0.35);
        // 04/11 (anh, Pusoy Dos): tieng xao bai CHI o bang HAND x OF y (ngay truoc khi chia) - START! dap chu = tieng dap la
        snd('toss', 2);
        slam(root, 1, 0.8, cb, this);
    };

    /**
     * HAND x OF y (tgf_deal): bang go vien vang bat ra o dinh ban va O LAI trong luc chia (chu DEALING... duoi chong
     * bai), chia xong (ban vao luot) moi bay ve hang HAND cua bang STAKE/HAND. cb (chia bai) goi sau 0,9 s.
     */
    M._tgHandIntro = function (txtS, cb) {
        if (!has('tf_sh_t_hand')) return TgKit.table._tgHandIntro.call(this, txtS, cb);
        var self = this, W = this.W;
        // anh 04/11 v4 ("text Bisaklat bi la bai de vao va hien mai"): dong luot giua ban con giu cau ket van truoc
        // (BISAKLAT! / ... WENT TONGITS / FIGHT ...) suot man chao + chia bai - chong bai chia giua man de len no.
        // Van moi = xoa dong do + go khoanh khac con sot (neu co).
        this._tfMuteLine = true;
        if (this._setTurnLine) this._setTurnLine('', '');
        this._tfKillMoments();
        snd('shuffle');
        var node = new cc.Node();
        node.setPosition(W / 2, S.hand.y);
        node.setCascadeOpacityEnabled(true);
        this._tfHandOn = true;
        this.addChild(node, CardTable.Z_HUD - 1);
        node.addChild(art('tf_sh_t_hand', S.hand.w), 0);
        var lb = TF.text(txtS, S.hand.size, { color: GOLD, shadowColor: cc.color(50, 18, 4), shDY: 2,
                                              outline: cc.color(60, 24, 6), outlineW: 1 });
        fit(lb, S.hand.w * 0.78);
        lb.setPosition(0, S.hand.ty);
        node.addChild(lb, 1);
        node.setScale(0.2);
        node.setOpacity(0);
        node.runAction(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())));
        TF.fx.sweep(node, 0, 0, S.hand.w, 40, 2, 0.35);
        var deal = new cc.Node();
        deal.setCascadeOpacityEnabled(true);
        deal.setPosition(W / 2, S.hand.dealY);
        this.addChild(deal, CardTable.Z_HUD - 1);
        var dl = TF.text('DEALING...', S.hand.dealSize, { color: CREAM, shadowColor: SH, shDY: 2 });
        deal.addChild(dl);
        deal.setVisible(false);
        var gone = false;
        var finish = function () {
            if (gone) return;
            gone = true;
            if (!TonkUi.gone(deal)) deal.removeFromParent(true);
            if (TonkUi.gone(node)) return;
            var lp = self._tgPosIn(self._tgHandLbl), out;   // v6: so HAND can giua (bang giua mep tren)
            out = lp ? cc.spawn(cc.moveTo(0.45, lp.x, lp.y).easing(cc.easeSineIn()), cc.scaleTo(0.45, 0.12),
                                cc.fadeTo(0.45, 40))
                     : cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
            node.runAction(cc.sequence(out, cc.removeSelf()));
        };
        var dots = 0, t = 0;
        node.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () {
            if (!self.getParent()) return;
            deal.setVisible(true);
            if (cb) cb();
            // Cho toi khi ban vao luot (_afterDeal bat _handLive) - toi da 7 s - roi tha bang.
            node.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
                t += 0.3;
                dots = (dots + 1) % 4;
                if (!TonkUi.gone(dl)) dl.setString('DEALING' + ['', '.', '..', '...'][dots]);
                // BISAKLAT: van ket ngay sau chia (_handLive khong bao gio bat) -> tha bang ngay khi khoanh khac mo
                if (self._handLive || t > 7 || self._tfSpecOn) { node.stopAllActions(); finish(); }
            }))));
        })));
    };

    /**
     * Luat 22 + mockup tgf_deal: luc CHIA, chong bai nam GIUA man (x = W/2, dinh chong ~ y 282, chu DEALING... ngay
     * duoi) va CHUA co khay go; chia xong khay hien dan, chong truot ve o noc (trai khay) roi moi lat la bai thai /
     * vao luot. Logic chia giu nguyen TgKit._tgDealFx: chi doi tam chong trong luc ham chay (stockX / midY tra lai
     * ngay sau do, nen la bay ve dung cho va man lat la bai thai chay o o noc that).
     */
    var DEAL_C = { y: 268, glide: 0.35 };
    M._tgDealFx = function (cb) {
        var base = TgKit.table._tgDealFx;
        if (!this._tfTray || this.stockX === undefined || this.midY === undefined) return base.call(this, cb);
        var self = this, sx = this.stockX, my = this.midY, sync = false;
        var c = { x: sx, y: my };
        this._tfDealC = c;
        var done = function () {
            sync = true;
            // ban khong qua man lat la bai thai (khong co noc / khong co la nao): bat khay lai o day
            if (self._tfDealC === c) { self._tfDealC = null; self._tgPileShow(true); }
            if (cb) cb();
        };
        this.stockX = this.W / 2;
        this.midY = DEAL_C.y;
        try { base.call(this, done); } finally { this.stockX = sx; this.midY = my; }
        if (!sync && this._tfDealC === c) this._tgPileShow(false);
        if (!sync) this._tfDealSnd();
    };

    /**
     * Tieng chia (04/11, anh bat o Pusoy Dos: "tieng chia bai lao xao ko giong tieng bai"): mot tieng DUNG LUC la cham
     * cho (TgKit._tgDealFx: la thu i cham luc LEAD + GAP*i + FLY), nhung khong day hon mot tieng moi 0,11 s (37 la x
     * 0,075 s = 13 tieng/giay la lao xao) -> 37 la = 19 tieng moi 0,15 s (0,81-3,51 s), moi tieng trung mot la that.
     * Xao bai da keu o bang HAND x OF y tu truoc 1,75 s nen hai tieng khong chong nhau.
     * v9 (anh duyet 05/11, nhu Pusoy Dos v10): tieng la DAP `toss` thay `deal` - s_deal0 co not vang 9,2 kHz ("leng
     * keng"), s_deal1/2 xoet cao; s_toss0 / s_toss1 XEN KE (khong boc ngau nhien: hai tieng canh nhau khong trung ban).
     */
    var DEAL_TOSS = [function () { snd('toss', 0); }, function () { snd('toss', 1); }];
    M._tfDealSnd = function () {
        var st = this.state, n = 0, i;
        for (i = 0; st && st.hands && i < st.hands.length; i++) n += (st.hands[i] || []).length;
        if (!n) return;
        var gap = TgKit.DEAL_GAP;
        if (gap * n > (TgKit.DEAL_MAX || 3.0)) gap = (TgKit.DEAL_MAX || 3.0) / n;
        var t0 = (TgKit.DEAL_LEAD || 0) + (TgKit.DEAL_FLY || 0), acts = [], last = -1, prev = 0, MIN = 0.11, k = 0;
        for (i = 0; i < n; i++) {
            var t = t0 + gap * i;
            if (last >= 0 && t - last < MIN - 1e-6) continue;
            acts.push(cc.delayTime(Math.max(0, t - prev)));
            acts.push(cc.callFunc(DEAL_TOSS[k % 2]));
            k++;
            last = t;
            prev = t;
        }
        acts.push(cc.removeSelf());
        var host = new cc.Node();
        this.addChild(host);
        host.runAction(cc.sequence(acts));
    };

    /** Chia xong: khay hien dan + chong truot tu giua man ve o noc, ROI moi lat la bai thai (TgKit). */
    M._tgFlipFirstDiscard = function (deck, cb) {
        var base = TgKit.table._tgFlipFirstDiscard, self = this, c = this._tfDealC;
        if (!c) return base.call(this, deck, cb);
        this._tfDealC = null;
        this._tgPileShow(true);
        if (this._tfTray) {
            this._tfTray.setOpacity(0);
            this._tfTray.runAction(cc.fadeIn(DEAL_C.glide));
        }
        if (!deck || TonkUi.gone(deck)) return base.call(this, deck, cb);
        deck.runAction(cc.sequence(cc.moveTo(DEAL_C.glide, c.x, c.y).easing(cc.easeSineInOut()), cc.callFunc(function () {
            if (!self.getParent()) return;
            base.call(self, deck, cb);
        })));
    };

    /* == x2 COINS (quang cao) ================================================ */

    /**
     * Nut x2 COINS tim (huy hieu video) - logic y CardAssets.doubleUp + TgKit._tgDoubleUp: giu dem nguoc
     * (`holder._cdHold`) luc dang xem, xem xong cong `gain` + xu bay ve vi, khong co video thi NO VIDEO (bam lai
     * duoc), bang da dong ma video ve thi van cong tien.
     */
    M._tfX2 = function (parent, holder, x, y, w, h, gain, kind, onDone) {
        var self = this, busy = false, claimed = false;
        var b = TF.button(parent, 'purple', 'x2 COINS', w, function () {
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
                        try { if (self.getParent()) { self.refreshCoins(); self._tgGoldSync(); } } catch (e) { }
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
                    self._tgGoldSync();
                    if (onDone) onDone();
                });
            });
        }, { h: h, size: S.res.btnSize });
        b.setPosition(x, y);
        return b;
    };

    /* == bang HAND OVER ======================================================= */

    // mockup tgf_result_f / tgv_d1..d4: khung 508 x 367 du tam y 234,7; bang ten (tieu de van); dong ai an pot y 346;
    // luoi hang (dau bang 313,4, hang 278,1 / 240,5 / 202,9); cot avatar 261, ten 285, the 376, PTS 448, WIN/LOSE 526,
    // COINS 616; x2 COINS tim (rong 240, y 155) + NEXT HAND do (rong 276, y 101).
    // anh 04/11 v4 ("gui stock out, button next hand sat va cham vien ben duoi, nang len"): khung keo dai XUONG 14 du
    // (mep tren giu 418,2; h 367 -> 381, tam 234,7 -> 227,7) - NEXT HAND giu y 101, cach chi vang vien duoi ~20 du
    S.res = { w: 508, h: 381, cy: 227.7, titleSize: 31, subY: 346, subSize: 25, gridY: 254.1, headY: 312.5,
              rowY: [278.1, 240.5, 202.9], hiDY: 0, avX: 261, avD: 31, ringD: 36.5, nameX: 285, tagX: 376, tagW: 76,
              cols: [448, 526.5, 616], headSize: 13.5, nameSize: 17.5, numSize: 21,
              x2Y: 155, x2W: 240, nextY: 101, nextW: 276, btnH: 46, btnSize: 23,
              // muc 15 (anh 04/11 v4): chu tieu de toi da titleW (bang ten gian theo chu: <= ~420, trong khung 508); ten +
              // the trang thai phai dung truoc nameR (so PTS 2 chu so bat dau ~435); khong vua mot dong thi ten len stkNY,
              // the nho stkTW xuong stkTY (trong bang hang +-18,8)
              titleW: 330, nameR: 430, tagWMin: 64, stkNY: 8.5, stkTY: -9.6, stkTW: 56 };

    /** Tieu de bang ket van + mau (anh chot 03/11: sau FIGHT - FIGHT WON vang / CALLER CAUGHT do / ten nguoi thang). */
    M._tfResultHead = function (r) {
        var me = (r.winner === 0), nm = this.names[r.winner] || '';
        // alts: cau dai -> ngan (muc 15) - ten bot dai thi bang ten khong gian qua khung
        if (r.type === 'TONGITS') return me ? { s: 'TONGITS!', c: GOLD } : { s: nm + ' GOES OUT', alts: ['TONGITS!'], c: LOSS };
        if (r.type === 'BISAKLAT') return me ? { s: 'BISAKLAT!', c: GOLD } : { s: nm + ' - BISAKLAT', alts: ['BISAKLAT!'], c: LOSS };
        if (r.type === 'STOCK_OUT') return { s: 'STOCK OUT', c: GOLD };
        if (r.type === 'FIGHT') {
            if (r.caught) return { s: 'FIGHT - CALLER CAUGHT', alts: ['CALLER CAUGHT'], c: cc.color(236, 40, 44) };
            if (me && r.caller === 0) return { s: 'FIGHT WON', c: GOLD };
            return { s: this._handOverLine(r), alts: [me ? 'YOU WIN' : nm + ' WINS', 'FIGHT OVER'], c: me ? GOLD : LOSS };
        }
        return { s: 'HAND OVER', c: GOLD };
    };
    /** Cau dau tien trong [s].concat(alts) co be ngang <= maxW o co `size` (do bang nhan tam, khong gan vao cay). */
    function pickLine(s, alts, size, maxW) {
        var all = [s].concat(alts || []), i;
        for (i = 0; i < all.length; i++) {
            var t = TF.text(all[i], size, {});
            if (t.getContentSize().width <= maxW) return all[i];
        }
        return all[all.length - 1];
    }

    /** The trang thai FIGHT cua ghe `s` (r.caller / takers / folders / burned) -> key anh the, hoac null. */
    function fightTag(r, s) {
        if (r.type !== 'FIGHT') return (r.burned && r.burned[s]) ? 'tf_sh_tag_burned' : null;
        if (s === r.caller) return 'tf_sh_tag_fight';
        if (r.takers && r.takers.indexOf(s) >= 0) return 'tf_sh_tag_take';
        if (r.burned && r.burned[s]) return 'tf_sh_tag_burned';
        if (r.folders && r.folders.indexOf(s) >= 0) return 'tf_sh_tag_fold';
        return null;
    }

    /** So dem dan tu 0 toi `v` trong `t` giay (fmt dinh dang) - nhan TF.text. */
    function countTo(lb, v, fmt, delay, t) {
        var n = 12, acts = [cc.delayTime(delay)], i;
        lb.setString(fmt(0));
        for (i = 1; i <= n; i++) {
            (function (i) {
                acts.push(cc.callFunc(function () { lb.setString(fmt(Math.round(v * i / n))); }));
                acts.push(cc.delayTime(t / n));
            })(i);
        }
        lb.runAction(cc.sequence(acts));
    }

    /**
     * Bang HAND OVER (mockup tgf_result_f, tgv_d1..d4): khung nhung do + bang ten tieu de, dong ai an pot, luoi hang
     * go: moi ghe mot hang (avatar vong vang, ten + THE TRANG THAI sau FIGHT, PTS, WIN/LOSE, COINS), hang thang khung
     * vang sang; HANG VAO LAN LUOT, so dem dan. x2 COINS chi khi delta[0] > 0; NEXT HAND (5) dem nguoc nhu ban goc.
     */
    M._resultPanel = function (r) {
        var self = this, st = this.state;
        var over = st.isMatchOver();
        if (over) { this._matchOverBig(r); return; }
        if (!has('tf_sh_res_grid') || !TonkUi.IMG.tf_ui_frame) return this._pt_resultPanel(r);
        var R = S.res, n = st.n, i;
        var hd = this._tfResultHead(r);
        var p = TF.popup(this, R.w, R.h, { title: pickLine(hd.s, hd.alts, R.titleSize, R.titleW), titleSize: R.titleSize,
                                           cy: R.cy });
        if (p.title) p.title.lb.setColor(hd.c);
        var b = p.box;
        var dy = function (y) { return y - R.cy; };
        var px = function (x) { return x - 444.5; };
        var pw = winners(r);
        fitAlt(b, [this._potLine(r), (pw.length > 1) ? ('POT SPLIT ' + pw.length + ' WAYS') : ''], R.subSize, 0, dy(R.subY),
               { color: CREAM, z: 5 }, R.w - 80);
        put(b, 'tf_sh_res_grid', px(445), dy(R.gridY), 1);
        var HD = [['PLAYER', R.nameX + 17], ['PTS', R.cols[0]], ['WIN/LOSE', R.cols[1]], ['COINS', R.cols[2]]];
        for (i = 0; i < HD.length; i++) txt(b, HD[i][0], R.headSize, px(HD[i][1]), dy(R.headY), { color: HEAD, z: 5, shDY: 1.5 });
        for (i = 0; i < n && i < 3; i++) {
            (function (i) {
                var won = (r.type === 'STOCK_OUT' && r.winners) ? (r.winners.indexOf(i) >= 0) : (i === r.winner);
                var y = dy(R.rowY[i]);
                var row = new cc.Node();
                row.setCascadeOpacityEnabled(true);
                b.addChild(row, won ? 3 : 2);
                if (won && has('tf_sh_res_hi')) put(row, 'tf_sh_res_hi', px(445), y + R.hiDY, 0);
                var av = avOf(self, i, R.avD);
                av.setPosition(px(R.avX), y);
                row.addChild(av, 1);
                if (has('tf_sh_ring')) {
                    var rg = TonkUi.icon('tf_sh_ring', R.ringD, R.ringD);
                    rg.setPosition(px(R.avX), y);
                    row.addChild(rg, 2);
                }
                var nm = fit(txt(row, nameOf(self, i), R.nameSize, px(R.nameX), y + 0.5, { color: WHITE, ax: 0, z: 3 }), 96);
                var tk = fightTag(r, i);
                if (tk && has(tk)) {
                    // the ngay sau ten (mockup); ten dai lam the de len cot PTS -> ten len nua tren, the nho xuong duoi ten
                    var nw = nm.getContentSize().width, nwk = nw * nm.getScaleX();
                    var tx = Math.max(R.tagX, R.nameX + nwk + 6 + R.tagW / 2), tx2 = R.nameX + nwk + 5 + R.tagWMin / 2;
                    var tg;
                    if (tx + R.tagW / 2 <= R.nameR) {
                        tg = art(tk, R.tagW);
                        tg.setPosition(px(tx), y);
                    } else if (tx2 + R.tagWMin / 2 <= R.nameR) {
                        tg = art(tk, R.tagWMin);          // ten vua dai: the nho lai mot chut, van mot dong
                        tg.setPosition(px(tx2), y);
                    } else {
                        nm.setScale(Math.min(1, (R.nameR - R.nameX) / Math.max(1, nw)));
                        nm.setPositionY(y + R.stkNY);
                        tg = art(tk, R.stkTW);
                        tg.setPosition(px(R.nameX + R.stkTW / 2), y + R.stkTY);
                    }
                    row.addChild(tg, 3);
                }
                var vc = won ? GOLD : LOSS;
                var c1 = txt(row, '0', R.numSize, px(R.cols[0]), y, { color: vc, z: 3 });
                var c2 = txt(row, '0', R.numSize, px(R.cols[1]), y, { color: r.delta[i] >= 0 ? GOLD : LOSS, z: 3 });
                var c3 = txt(row, '0', R.numSize, px(R.cols[2]), y, { color: st.gold[i] >= 0 ? GOLD : LOSS, z: 3 });
                var d0 = 0.3 + i * 0.22;
                row.setOpacity(0);
                row.setPositionX(-40);
                row.runAction(cc.sequence(cc.delayTime(d0), cc.spawn(cc.fadeIn(0.18),
                                                                     cc.moveTo(0.3, 0, 0).easing(cc.easeBackOut()))));
                countTo(c1, r.points[i], function (v) { return '' + v; }, d0 + 0.1, 0.4);
                countTo(c2, r.delta[i], signed, d0 + 0.15, 0.5);
                // cot COINS cung dinh dang cot WIN/LOSE (dau + dau phay nghin) - TgKit.gold in '+3000' khong phay (muc 15, xu lon)
                countTo(c3, st.gold[i], signed, d0 + 0.2, 0.5);
                if (won) {
                    row.runAction(cc.sequence(cc.delayTime(d0 + 0.35), cc.callFunc(function () {
                        TF.fx.sweep(row, px(445), y, 420, 34, 4, 0);
                        TF.fx.stars(row, px(R.cols[1]), y, 4, 6, 50, 0, 0.6);
                    })));
                }
            })(i);
        }
        var holder = p.node, gone = false;
        var goNext = function () {
            if (gone) return;
            gone = true;
            p.close();
            self._resultOpen = false;
            self._nextHandWithAd();
        };
        p.node._onBack = goNext;
        var nb = TF.button(b, 'red', 'NEXT HAND', R.nextW, goNext, { h: R.btnH, size: R.btnSize });
        nb.setPosition(0, dy(R.nextY));
        rise(nb, 0.3 + n * 0.22, 1);
        this._countdownButton(holder, nb, 'NEXT HAND', goNext);
        if (r.delta && r.delta[0] > 0) {
            var xb = this._tfX2(b, holder, 0, dy(R.x2Y), R.x2W, R.btnH, r.delta[0], 'tongits_x2');
            rise(xb, 0.3 + n * 0.22 - 0.1, 1);
        }
        return p;
    };

    /* == khoanh khac noi bat (luat 16): TONGITS / BISAKLAT / CAUGHT / FIGHT WON / STOCK OUT ================ */

    /** x tren mockup (man 889) -> x that: giu khoang cach toi GIUA man (man 20:9 rong 1111 thi day deu hai ben). */
    function mx(t, x) { return t.W / 2 + (x - 444.5); }
    /** Manh tf_sh_* tai (x, y) (manh luu nho: IMG `s` lo co), `mul` = phong them. Khong co file thi null. */
    function piece(parent, key, x, y, z, mul) {
        if (!has(key)) return null;
        var sp = put(parent, key, x, y, z);
        if (mul) sp.setScale(sp.getScale() * mul);
        return sp;
    }
    /** +1 ghe ben TRAI man (LIZA, va ghe minh), -1 ghe ben phai (JUN). */
    function side(t, s) { return (s === 0 || seatXY(t, s).x < t.W / 2) ? 1 : -1; }
    /** Diem lech (dx, dy) tu tam avatar ghe `s`; dx lat guong cho ghe ben phai. */
    function off(t, s, dx, dy) { var p = seatXY(t, s); return { x: p.x + side(t, s) * dx, y: p.y + dy }; }
    /** So tien vang vien nau dam (vien +N / -N, bang thuong). */
    function amount(parent, v, size, x, y, col) {
        return txt(parent, signed(v), size, x, y, { color: col || GOLD, shDY: 2.5, z: 8,
                                                    outline: cc.color(50, 16, 4), outlineW: 1.5 });
    }
    /** Vien tien (anh `key`) ghi `v` tai (x, y): bat ra sau `delay`, `count` = so dem tu 0, `tx` = chu lech ngang. */
    function moneyPill(parent, key, x, y, z, v, size, col, delay, count, tx, countT) {
        var n = new cc.Node();
        n.setPosition(x, y);
        n.setCascadeOpacityEnabled(true);
        parent.addChild(n, z);
        var sp = piece(n, key, 0, 0, 0);
        // so nam GIUA LONG GO cua vien (anh 04/11 v4: "so tien cong ben trong slot bi lech"): tam go lech tam anh
        // PILL_C[key] px anh (st_gain: quang + tia ve ben TREN nen long go thap hon tam anh 27 px)
        var oy = (PILL_C[key] || 0) * (sp ? sp.getScaleY() : PX);
        var lb = amount(n, count ? 0 : v, size, tx || 0, 1 + oy, col);
        n.setVisible(false);
        n.runAction(cc.sequence(cc.delayTime(delay), cc.show()));
        pop(n, delay);
        if (count) countTo(lb, v, signed, delay + 0.15, countT || 0.6);
        return n;
    }
    // lech tam long go so voi tam anh (px anh, duong = len) - do bang mau go (tongits-reskin-art r2)
    var PILL_C = { tf_sh_st_gain: -27, tf_sh_st_pill: -2 };
    /**
     * Dong tien "da" (luat 20): sau `delay` giay, xu Codex 46 diem BUNG ra o `from` roi bay cong ve `to`
     * (TongitsFiesta.flyCoins, ve TRONG root o z `z` - nam duoi ruy bang / khay, mo theo root), moi dong cham thi `bumpN`
     * nay. Thieu anh xu chung thi xu bay nho cu (coinsTo).
     */
    function stream(t, root, from, to, n, delay, z, bumpN, slow) {
        if (TF.flyCoins && has('tf_fx_coin')) {
            root.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () {
                TF.flyCoins(root, from.x, from.y, n, { x: to.x, y: to.y }, null,
                            bumpN ? function () { if (TF.bumpNode) TF.bumpNode(bumpN); } : null, z, slow);
            })));
        } else coinsTo(t, root, z, from, to, Math.max(6, n), delay, 34);
    }
    /** Ghe thua (delta < 0). */
    function losers(r, n) {
        var out = [], i;
        for (i = 0; i < n; i++) if (r && r.delta && r.delta[i] < 0) out.push(i);
        return out;
    }
    /** Ghe thang (STOCK OUT hoa = nhieu nguoi). */
    function winners(r) { return (r.winners && r.winners.length) ? r.winners : [r.winner]; }
    /** Giau bai tren tay minh (khay bai khoanh khac nam de len) - tra ham tra lai. */
    function hideHand(t) {
        var hid = [], h = (t.state && t.state.hands && t.state.hands[0]) || [], i;
        for (i = 0; i < h.length; i++) {
            var q = t.sp && t.sp[h[i]];
            if (q && q.isVisible()) { q.setVisible(false); hid.push(q); }
        }
        return function () { for (var j = 0; j < hid.length; j++) if (!TonkUi.gone(hid[j])) hid[j].setVisible(true); };
    }
    /** Ten trong cau: 'YOU' / 'LIZA'. */
    function who(t, s) { return s === 0 ? 'YOU' : (t.names[s] || ''); }
    /** Dap dau (CAUGHT! / BURNED): to -> nho qua -> dung `k`, giu nguyen. */
    function stamp(node, k, delay) {
        cascadeAll(node);
        node.setScale(k * 2.4);
        node.setOpacity(0);
        node.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.22, k * 0.94).easing(cc.easeIn(2))),
            cc.scaleTo(0.1, k).easing(cc.easeBackOut())));
    }
    /**
     * Huy chuong avatar: mat ghe `s` lot DUOI vong vang `key` (anh Codex kb_medal: lo = `holeK`, vong ngoai = `ringK`
     * be ngang anh), vong ngoai `ring` du. Thieu anh thi vong avatar chung tf_sh_ring.
     */
    function medal(t, parent, s, x, y, z, key, holeK, ringK, ring) {
        var m = new cc.Node();
        m.setPosition(x, y);
        m.setCascadeOpacityEnabled(true);
        parent.addChild(m, z);
        if (has(key)) {
            var w = ring / ringK;
            m.addChild(avOf(t, s, w * holeK + 4), 0);
            m.addChild(art(key, w), 1);
        } else {
            m.addChild(avOf(t, s, ring - 12), 0);
            if (has('tf_sh_ring')) m.addChild(TonkUi.icon('tf_sh_ring', ring, ring), 1);
        }
        return m;
    }
    /** Chum tia kit (TF.fx.burst) nhuom vang am + diu bot: tren man toi khoanh khac ban goc trang loa. */
    function warmBurst(parent, x, y, z, k, delay, life) {
        var n = burst(parent, x, y, z, k, delay, life);
        n.setCascadeColorEnabled(true);
        n.setColor(cc.color(255, 186, 92));
        n.setCascadeOpacityEnabled(true);
        n.setOpacity(200);
        return n;
    }
    /** Phao hoa (manh Codex) tai cac diem mockup `fw` = [[x, y], ...] no lan luot trong `sec` giay. */
    function sky(t, root, keys, fw, z, delay, sec, every) {
        var pts = [], i;
        for (i = 0; i < fw.length; i++) pts.push([mx(t, fw[i][0]), fw[i][1]]);
        fireworks(root, keys, pts, z, 1, delay, sec, every);
    }
    /** Cac bo bai tren khay kem vien vang (9-slice `trayKey`), bai lat lan luot (to mau bo neu co `mf`). */
    function trays(t, root, gs, mf, y, cardH, step, gapDu, trayKey, maxW, z) {
        // mockup: long kem rong hon bo bai 6,5 du moi ben, quang vang them ~6 du, hai khay cach nhau ~4 du
        var G = gs.length, i, j, k = 0, need = 0, self = t, PADX = 13;
        if (!G) return 0;
        for (i = 0; i < G; i++) need += CardSprite.W * (1 + step * (gs[i].length - 1));
        var sc = Math.min(cardH / CardSprite.H, (maxW - (G - 1) * gapDu - G * PADX) / Math.max(1, need));
        var cw = CardSprite.W * sc, ch = CardSprite.H * sc, total = need * sc + (G - 1) * gapDu + G * PADX;
        var x = t.W / 2 - total / 2 + PADX / 2;
        for (i = 0; i < G; i++) {
            var gw = cw * (1 + step * (gs[i].length - 1));
            if (has(trayKey)) {
                var tr = TF.slice9(trayKey, gw + PADX + 12, ch + 22);
                tr.setPosition(x + gw / 2, y);
                tr.setOpacity(0);
                root.addChild(tr, z);
                tr.runAction(cc.sequence(cc.delayTime(TgKit.SPEC_T_CARD - 0.3 + 0.08 * i), cc.fadeIn(0.2)));
            }
            for (j = 0; j < gs[i].length; j++) {
                (function (id, px, zi, idx, gi) {
                    var cs = new CardSprite(id, false);
                    cs.setScale(sc);
                    cs.setPosition(px, y);
                    root.addChild(cs, z + 1 + zi);
                    cs.setVisible(false);
                    cs.runAction(cc.sequence(cc.delayTime(TgKit.SPEC_T_CARD + idx * TgKit.SPEC_T_GAP), cc.show(),
                        cc.callFunc(function () {
                            if (idx % 3 === 0) snd('flip');
                            cs.flip(true, function () {
                                var mi = mf ? ((mf[gi] === undefined) ? -1 : (mf[gi] | 0)) : -1;
                                if (mi >= 0) self._tint(cs, true, mi);
                            });
                        })));
                })(gs[i][j], x + cw / 2 + j * step * cw, k, k, i);
                k++;
            }
            x += gw + PADX + gapDu;
        }
        return k;
    }

    // Hinh hoc khoanh khac (du, do tren mockup bang find_art.py / manifest_*.json; x tinh tu GIUA man qua mx()).
    var SW = {
        // tgf_tongits: chu (444,8, 406,3) rong 400; huy chuong (434, 267,4) vong 161; vien +N (547,5, 247,4), chu lech
        // +14; ruy bang (443,9, 184,6), chu 197,8; dong xu chay tu vien -N cua LIZA / JUN (+166,6 / -179,6, -77,2 tu
        // avatar); vien -N canh avatar (+67,4, -26,8); khay bai y 93,8, bai cao 84.
        ton: { a: 170, titleX: 444.8, titleY: 406.3, titleW: 400, medX: 434, medY: 267.4, ring: 161,
               gainX: 547.5, gainY: 247.4, gainTX: 14, gainSize: 32, ribX: 443.9, ribY: 184.6, ribTY: 197.8, ribSize: 24,
               ribW: 392, streamDX: 166.6, streamRDX: 179.6, streamDY: -77.2, pillDX: 67.4, pillDY: -26.8, pillSize: 21,
               meDX: 100, meDY: 30, trayY: 93.8, cardH: 90, step: 0.58, gap: 4,
               fw: [[279.8, 431.7], [359.1, 430.8], [450.5, 436.3], [558.2, 433.4]], fwr: [[100.1, 225.7], [789, 233]] },
        // tgf_bisaklat: chu (444,5, 325) rong 500, tia + dong xu (442,4, 373,3) x2; ruy bang (446,8, 236,4) chu 237,8;
        // khay y 144,4 bai cao 100; vien -N (+66,8, -3) canh avatar bot; +N cua minh (+58,7, -38,9); dong xu doc hai mep
        // (+49,1 / -51,7 tu avatar bot, y 242,2).
        bis: { a: 175, titleY: 325, titleW: 500, burstX: 442.4, burstY: 373.3, ribX: 446.8, ribY: 236.4, ribTY: 237.8,
               ribSize: 21, ribW: 440, trayY: 144.4, cardH: 100, step: 0.5, gap: 4, pillDX: 66.8, pillDY: -3, pillSize: 21,
               gainDX: 58.7, gainDY: -38.9, gainTX: 14, gainSize: 30, botGainDX: 70, botGainDY: -60,
               streamDX: 49.1, streamRDX: 51.7, streamY: 242.2, meDX: 100, meDY: 30,
               fw: [[231.5, 427.7], [654.8, 420.1], [335.6, 43.4], [575.5, 43.1]] }
    };
    S.special = SW;

    /**
     * TONGITS! / BISAKLAT! (mockup tgf_tongits / tgf_bisaklat): man toi, chu art dap + chop / song / tia / sao / rung,
     * phao hoa no lan luot; TONGITS: huy chuong avatar nguoi thang giua chum tia, vien +N (so dem) ben canh; BISAKLAT:
     * tia vang + dong xu bung sau chu, vien +N canh avatar nguoi thang. Ruy bang do ghi ly do, xu cua tung ghe thua bay
     * ve (dong xu ve tu vien -N), cac bo bai lat lan luot tren khay kem vien vang, giay mau roi.
     * Cung tham so / thoi luong TgKit._tgSpecialWin (o = { key, seat, name, line, groups, meldFlags }).
     */
    M._tgSpecialWin = function (o, cb) {
        var bis = (o.key === 'title_bisaklat');
        var tKey = bis ? 'tf_sh_t_bisaklat' : 'tf_sh_t_tongits';
        if (!TF.on() || !has(tKey) || !has('tf_sh_to_ribbon')) return TgKit.table._tgSpecialWin.call(this, o, cb);
        var self = this, W = this.W, H = this.H, cx = W / 2, i;
        var L = bis ? SW.bis : SW.ton, seat = o.seat | 0, r = (this.state && this.state.result) || null;
        var HOLD = TgKit.SPECIAL_HOLD, n = this.nPlayers || 3;
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_POPUP - 1);
        veil(root, W, H, L.a, 0);
        var showHand = hideHand(this);
        // 1. chu art + cu dap (luat 16)
        var tx = bis ? cx : mx(this, L.titleX), ty = L.titleY;
        var hitT = TgKit.SPEC_T_TITLE + 0.26;
        if (bis) {
            var bu = piece(root, 'tf_sh_bi_burst', mx(this, L.burstX), L.burstY, 2);
            if (bu) {
                var b0 = bu.getScale();
                bu.setOpacity(0);
                bu.setScale(b0 * 0.4);
                bu.runAction(cc.sequence(cc.delayTime(hitT - 0.05),
                    cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.45, b0).easing(cc.easeBackOut()))));
            }
        }
        var tw = new cc.Node();
        tw.addChild(art(tKey, L.titleW), 0);
        tw.setPosition(tx, ty);
        // chu art TREN moi la bai cua khoanh khac (khay bai z 8 + 1 + chi so la ~ <= 22) - anh 04/11 v4
        root.addChild(tw, 30);
        pop(tw, TgKit.SPEC_T_TITLE);
        duck(HOLD * 1000);
        this.scheduleOnce(function () { snd('fanfare', 0); }, Math.max(0.01, hitT - 0.12));
        TF.fx.flash(root, W, H, 3, 110, hitT);
        TF.fx.shock(root, tx, ty, 3, 2.6, hitT);
        TF.fx.lines(root, tx, ty, 3, 2.2, hitT);
        TF.fx.stars(root, tx, ty, 3, 16, 260, hitT);
        TF.fx.shake(this, 6, hitT);
        TF.fx.twinkle(root, tx, ty, 460, 140, 7, 0.14, HOLD - 1.2, 1, hitT + 0.3);
        // 2. phao hoa
        sky(this, root, bis ? ['tf_sh_bi_fw1', 'tf_sh_bi_fw2', 'tf_sh_bi_fw3', 'tf_sh_bi_fw4']
                            : ['tf_sh_to_fw1', 'tf_sh_to_fw2', 'tf_sh_to_fw3', 'tf_sh_to_fw4'], L.fw, 2, 0.15, HOLD - 0.6, 0.3);
        if (L.fwr) sky(this, root, ['tf_sh_to_fwr', 'tf_sh_ca_fw2'], L.fwr, 2, 0.5, HOLD - 0.9, 0.5);
        // 3. nguoi thang: huy chuong giua (TONGITS) / vien +N canh avatar (BISAKLAT)
        var gv = (r && r.delta) ? r.delta[seat] : 0, gp;
        if (!bis) {
            var mxx = mx(this, L.medX);
            warmBurst(root, mxx, L.medY + 6, 3, 1.35, 0.3, HOLD - 0.6);
            var med = medal(this, root, seat, mxx, L.medY, 5, 'tf_sh_md_tongits', 0.617, 0.851, L.ring);
            pop(med, 0.32);
            gp = { x: mx(this, L.gainX), y: L.gainY, key: 'tf_sh_to_gain', tx: L.gainTX };
        } else {
            var g0 = (seat === 0) ? off(this, 0, L.gainDX, L.gainDY) : off(this, seat, L.botGainDX, L.botGainDY);
            gp = { x: g0.x, y: g0.y, key: has('tf_sh_bi_gain') ? 'tf_sh_bi_gain' : 'tf_sh_to_gain', tx: L.gainTX };
        }
        var gainN = moneyPill(root, gp.key, gp.x, gp.y, 7, gv, L.gainSize, GOLD, 1.05, true, gp.tx);
        // 4. ruy bang do + ly do
        var nCards = 0;
        for (i = 0; o.groups && i < o.groups.length; i++) nCards += o.groups[i].length;
        var rib = new cc.Node();
        rib.setPosition(mx(this, L.ribX), L.ribY);
        root.addChild(rib, bis ? 31 : 5);      // BISAKLAT: chu art (z 30) co dong xu duoi chan -> ruy bang de len
        piece(rib, bis ? 'tf_sh_bi_ribbon' : 'tf_sh_to_ribbon', 0, 0, 0);
        // cau dai -> ngan (muc 15): ten bot dai nhat (CHARMAINE) van nam gon trong mat ruy bang
        var wn = (seat === 0) ? 'YOU' : (o.name || who(this, seat)).toUpperCase(), all = 'ALL ' + nCards + ' CARDS IN MELDS';
        var lines = bis ? ((seat === 0) ? ['INSTANT WIN - ' + all + ' FROM THE DEAL', 'INSTANT WIN - ' + all, all + '!']
                                        : ['INSTANT WIN - ' + wn + ': ' + all + ' FROM THE DEAL', wn + ': ' + all + ' FROM THE DEAL',
                                           wn + ': ' + all, wn + ' WINS INSTANTLY!'])
                        : [(wn + (o.line || '')).toUpperCase(), wn + ' WENT TONGITS!'];
        fitAlt(rib, lines, L.ribSize, (444.5 - L.ribX), L.ribTY - L.ribY, { color: CREAM, z: 2, shDY: 2 }, L.ribW);
        rise(rib, TgKit.SPEC_T_AVA + 0.1);
        // 5. tien: dong xu ve tu ghe thua + xu bay + vien -N
        var ls = losers(r, n);
        for (i = 0; i < ls.length; i++) {
            var s = ls[i], sd = side(this, s);
            if (s !== 0) {
                var sk = bis ? (sd > 0 ? 'tf_sh_bi_stream_l' : 'tf_sh_bi_stream_r')
                             : (sd > 0 ? 'tf_sh_to_stream_l' : 'tf_sh_to_stream_r');
                var sp0 = bis ? { x: seatXY(this, s).x + sd * (sd > 0 ? L.streamDX : L.streamRDX), y: L.streamY }
                              : off(this, s, sd > 0 ? L.streamDX : L.streamRDX, L.streamDY);
                var st0 = piece(root, sk, sp0.x, sp0.y, 3);
                if (st0) {
                    st0.setOpacity(0);
                    st0.runAction(cc.sequence(cc.delayTime(0.7 + 0.15 * i), cc.fadeIn(0.3), cc.delayTime(HOLD - 1.8),
                                              cc.fadeTo(0.4, 90)));
                }
            }
            stream(this, root, seatXY(this, s), { x: gp.x, y: gp.y }, 6, 0.85 + 0.3 * i, 4, gainN);
            var pp = (s === 0) ? off(this, 0, L.meDX, L.meDY) : off(this, s, L.pillDX, L.pillDY);
            moneyPill(root, bis ? 'tf_sh_bi_pill' : 'tf_sh_to_pill_neg', pp.x, pp.y, 7, r.delta[s], L.pillSize, WHITE,
                      0.8 + 0.2 * i, false);
        }
        // 6. cac bo bai tren khay
        trays(this, root, o.groups || [], o.meldFlags || null, L.trayY, L.cardH, L.step, L.gap,
              bis ? 'tf_sh_bi_tray' : 'tf_sh_to_tray', W - 80, 8);
        confetti(root, cx, H + 20, W * 0.96, H + 60, 9, 30, HOLD - 0.5);
        var done = function () {
            if (self._tfSpec === root) { self._tfSpec = null; self._tfSpecOn = false; }
            root.removeFromParent(true);
            showHand();
            // BISAKLAT: dong luot bi tat tu luc chao van - dien xong moi hien cau ket van
            if (self._tfMuteLine) { self._tfMuteLine = false; if (self._syncInfo) self._syncInfo(); }
            if (cb && self.getParent()) cb();
        };
        if (bis) {
            // muc 16: het HOLD - bo bai bay THANG tu khay popup xuong o bo tren ban, man mo cung luc; bay xong moi xong man
            root.runAction(cc.sequence(cc.delayTime(HOLD), cc.callFunc(function () {
                var fly = self._tfBisDown(root);
                root.runAction(cc.sequence(cc.fadeOut(0.3), cc.delayTime(Math.max(0, fly - 0.3) + 0.12), cc.callFunc(done)));
            })));
        } else {
            root.runAction(cc.sequence(cc.delayTime(HOLD), cc.fadeOut(0.3), cc.callFunc(done)));
        }
        this._tfSpec = root;
        this._tfSpecOn = true;
    };

    /**
     * BISAKLAT (muc 16): ha bai nguoi thang tu khay popup xuong ban. Bai nguoi thang (r.groups - dung cach tach bo tren
     * khay) roi tay vao `state.melds` nhu _revealAll van lam, sprite la tren ban dat DUNG cho + co la tren khay roi bay
     * (theo tung bo, cach nhau BIS_FLY.step) toi o bo, thu nho ve co la bo; trong luc bay la nam TREN man toi popup. La
     * tren khay an ngay khi ban sao bat dau bay. Tra so giay toi khi la cuoi cham ban (0 = khong ha gi).
     */
    var BIS_FLY = { dur: 0.5, step: 0.1 };
    M._tfBisDown = function (root) {
        var st = this.state, r = st && st.result, self = this, i, j;
        if (!st || !r || r.type !== 'BISAKLAT' || this._tfBisHand === st.handNo) return 0;
        var w = r.winner, h = st.hands[w] || [], gs = r.groups || [];
        if (!gs.length) return 0;
        this._tfBisHand = st.handNo;
        // la tren khay popup (CardSprite con truc tiep cua root)
        var pos = {}, kids = root.getChildren();
        for (i = 0; i < kids.length; i++) {
            var k = kids[i];
            if (k && k.cardId !== undefined) pos[k.cardId] = { x: k.getPositionX(), y: k.getPositionY(), s: k.getScale(), sp: k };
        }
        // bai roi tay -> bo tren ban (nhu TongitsTable._revealAll)
        var grp = [];
        for (i = 0; i < gs.length; i++) {
            var cs = gs[i].slice().sort(function (a, b) { return a - b; });
            for (j = 0; j < cs.length; j++) {
                var q = h.indexOf(cs[j]);
                if (q >= 0) h.splice(q, 1);
            }
            st.melds.push({ owner: w, cards: cs, kind: GinMeld.isSet(cs) ? 'set' : 'run', late: true });
            grp.push(cs);
        }
        // dat het ve dich (sprite moi tao ngay dich), nho dich roi keo ve cho la tren khay
        this._syncAll(0);
        var end = 0;
        for (i = 0; i < grp.length; i++) {
            for (j = 0; j < grp[i].length; j++) {
                var id = grp[i][j], sp = this.sp[id], p = pos[id];
                if (!sp) continue;
                if (!p) continue;
                var tx = sp.getPositionX(), ty = sp.getPositionY(), ts = sp.getScale(), tz = sp.getLocalZOrder();
                if (p.sp) p.sp.setVisible(false);
                sp.stopActionByTag(CardSprite.TAG_MOVE);
                sp.setVisible(true);
                if (!sp.faceUp) sp.flip(true);
                sp.setPosition(p.x, p.y);
                sp.setScale(p.s);
                sp.setLocalZOrder(CardTable.Z_POPUP + 1 + j + 20 * i);
                var d = BIS_FLY.step * i;
                var a = cc.sequence(cc.delayTime(d),
                    cc.spawn(cc.moveTo(BIS_FLY.dur, tx, ty).easing(cc.easeSineOut()), cc.scaleTo(BIS_FLY.dur, ts)),
                    cc.callFunc((function (q, z) { return function () { q.setLocalZOrder(z); }; })(sp, tz)));
                a.setTag(CardSprite.TAG_MOVE);
                sp.runAction(a);
                end = Math.max(end, d + BIS_FLY.dur);
            }
            (function (d) { self.scheduleOnce(function () { snd('meld', 1); }, d); })(BIS_FLY.step * i + BIS_FLY.dur - 0.05);
        }
        snd('toss', 0);         // v9 (anh duyet 05/11): bo 'deal' (s_deal0 vang 9,2 kHz) - tieng la dap luc bo bat dau bay
        return end;
    };

    /**
     * Dong luot giua ban (TgKit._setTurnLine): TAT tu luc chao van moi (_tgHandIntro) toi khi chia xong / khoanh khac
     * BISAKLAT dien xong - van BISAKLAT da OVER ngay trong newHand nen _syncInfo in cau ket van duoi chong bai dang chia.
     */
    M._setTurnLine = function (name, rest, col, pre) {
        if (this._tfMuteLine) { name = ''; rest = ''; pre = ''; }
        return TgKit.table._setTurnLine.call(this, name, rest, col, pre);
    };
    /** Chia xong: van song thi bat lai dong luot (BISAKLAT = van da xong -> cho khoanh khac). */
    M._afterDeal = function () {
        if (!(this.state && this.state.isHandOver && this.state.isHandOver())) this._tfMuteLine = false;
        return this._pt_afterDeal();
    };

    /**
     * Go moi khoanh khac con song (TONGITS / BISAKLAT / CAUGHT / FIGHT WON / STOCK OUT) - goi khi van moi bat dau
     * hoac don ban (luc do cb cua khoanh khac da chay xong tu lau). Node bi go thi action / lich tren no het theo.
     */
    M._tfKillMoments = function () {
        var ks = ['_tfSpec', '_tfMoment'], i;
        for (i = 0; i < ks.length; i++) {
            var r = this[ks[i]];
            this[ks[i]] = null;
            if (r && !TonkUi.gone(r)) r.removeFromParent(true);
        }
        this._tfSpecOn = false;
    };

    /**
     * Sau lat bai tung ghe (_revealAll), truoc bang HAND OVER - khoanh khac cua kieu ket van: FIGHT bi bat = CAUGHT!,
     * FIGHT thang = FIGHT WON!, STOCK OUT = bang STOCK OUT. TONGITS / BISAKLAT da co man rieng (_tgSpecialWin) nen
     * chi tieng thang / thua. So lay tu ket qua that (r.delta / r.points / r.burned). Khong mac ao Fiesta = ban goc.
     */
    M._endFx = function (win, cb) {
        var r = this.state && this.state.result;
        if (!TF.on() || !has('tf_sh_t_tongits')) return TgKit.table._endFx.call(this, win, cb);
        if (r && r.type === 'FIGHT' && r.caught && has('tf_sh_ca_ribbon')) return this._tfCaught(r, cb);
        if (r && r.type === 'FIGHT' && !r.caught && has('tf_sh_t_fightwon')) return this._tfFightWon(r, cb);
        if (r && r.type === 'STOCK_OUT' && has('tf_sh_st_plaque')) return this._tfStockOut(r, cb);
        snd(win ? 'win' : 'lose');
        duck(2500);
        if (cb) cb();
    };

    /** Nen chung cho 3 khoanh khac sau lat bai: man toi `a` + root; het `life` giay thi mo, goi cb. */
    function moment(t, a, life, cb) {
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        t.addChild(root, CardTable.Z_POPUP - 1);
        veil(root, t.W, t.H, a, 0);
        root.runAction(cc.sequence(cc.delayTime(life), cc.fadeOut(0.3), cc.callFunc(function () {
            if (t._tfMoment === root) t._tfMoment = null;
            root.removeFromParent(true);
            if (cb && t.getParent()) cb();
        })));
        t._tfMoment = root;
        return root;
    }

    // tgf_caught: ruy bang (441,3, 417,2) chu 426,2 co 26; dau CAUGHT! (+172,2, -77,6) tu avatar nguoi ho, rong 229,
    // nghieng -4,7 (lat guong ben phai); BURNED (-136,7, -75) rong 176; vien -N 51 du duoi dau; dong xu (444,4, 220,8);
    // bang +N (438,1, 142,4) so (444,4, 140) co 46; vong sang o avatar nguoi thang.
    S.caught = { a: 170, life: 3.2, ribX: 441.3, ribY: 417.2, ribTY: 426.2, ribSize: 26, ribW: 436,
                 stampDX: 172.2, stampDY: -77.6, stampW: 229, stampRot: -4.7, burnDX: 136.7, burnDY: -75, burnW: 176,
                 meDX: 175, meDY: 85, pillDY: -51, pillSize: 22, pileX: 444.4, pileY: 220.8, plqX: 438.1, plqY: 142.4,
                 numX: 444.4, numY: 140, plqSize: 46, fw: [[592.6, 348.1], [54.1, 256.9], [221.4, 149.0], [790.5, 205.4]] };

    /** CAUGHT! (mockup tgf_caught): nguoi ho bi bat - dau CAUGHT! dap len cho nguoi ho, BURNED len ghe chay. */
    M._tfCaught = function (r, cb) {
        var self = this, C = S.caught, W = this.W, cx = W / 2, i, n = this.nPlayers || 3;
        var root = moment(this, C.a, C.life, cb);
        snd(r.winner === 0 ? 'win' : 'lose');
        duck(C.life * 1000);
        var rib = new cc.Node();
        rib.setPosition(mx(this, C.ribX), C.ribY);
        root.addChild(rib, 6);
        piece(rib, 'tf_sh_ca_ribbon', 0, 0, 0);
        var cw = who(this, r.caller) + (r.caller === 0 ? ' ARE' : ' IS') + ' CAUGHT', ww = who(this, r.winner) +
                 (r.winner === 0 ? ' WIN' : ' WINS');
        fitAlt(rib, [cw + ' - ' + ww + ' THE HAND', cw + ' - ' + ww, ww + ' THE HAND'], C.ribSize, 444.5 - C.ribX,
               C.ribTY - C.ribY, { color: cc.color(255, 236, 170), z: 2 }, C.ribW);
        rise(rib, 0.05);
        // dau CAUGHT! / BURNED + vien -N cua tung ghe thua
        var ls = losers(r, n);
        for (i = 0; i < ls.length; i++) {
            (function (s, q) {
                var caller = (s === r.caller), p;
                if (s === 0) p = off(self, 0, C.meDX, C.meDY);
                else p = caller ? off(self, s, C.stampDX, C.stampDY) : off(self, s, C.burnDX, C.burnDY);
                var key = caller ? 'tf_sh_t_caught' : ((r.burned && r.burned[s]) ? 'tf_sh_w_burned' : null);
                var d0 = 0.35 + 0.35 * q;
                if (key && has(key)) {
                    var stn = new cc.Node();
                    stn.setPosition(p.x, p.y);
                    root.addChild(stn, 7);
                    stn.addChild(art(key, caller ? C.stampW : C.burnW));
                    if (caller) stn.setRotation(C.stampRot * side(self, s));
                    stamp(stn, 1, d0);
                    stn.runAction(cc.sequence(cc.delayTime(d0 + 0.22), cc.callFunc(function () {
                        TF.fx.lines(root, p.x, p.y, 6, 1.4, 0);
                        if (caller) TF.fx.shake(self, 5, 0);
                        snd('toss', 2);
                    })));
                }
                moneyPill(root, 'tf_sh_ca_pill', p.x, p.y + C.pillDY, 7, r.delta[s], C.pillSize, cc.color(255, 236, 200),
                          d0 + 0.25, false);
            })(ls[i], i);
        }
        // dong xu + bang +N giua ban; xu tu ghe thua vao dong, roi ve nguoi thang
        var wp = seatXY(this, r.winner);
        var pile = piece(root, 'tf_sh_ca_pile', mx(this, C.pileX), C.pileY, 4);
        if (pile) { pile.setOpacity(0); pile.runAction(cc.sequence(cc.delayTime(0.55), cc.fadeIn(0.3))); }
        warmBurst(root, cx, C.pileY + 18, 3, 0.95, 0.5, C.life - 0.8);
        var plq = new cc.Node();
        plq.setPosition(mx(this, C.plqX), C.plqY);
        root.addChild(plq, 6);
        piece(plq, 'tf_sh_ca_plaque', 0, 0, 0);
        var pl = amount(plq, 0, C.plqSize, C.numX - C.plqX, C.numY - C.plqY, GOLD);
        pop(plq, 0.75);
        countTo(pl, r.delta[r.winner], signed, 0.9, 0.6);
        for (i = 0; i < ls.length; i++) stream(this, root, seatXY(this, ls[i]), { x: cx, y: C.pileY }, 5, 0.6 + 0.25 * i, 5, plq);
        stream(this, root, { x: cx, y: C.pileY }, wp, 7, 1.6, 8, null);
        sky(this, root, ['tf_sh_ca_fw1', 'tf_sh_ca_fw2', 'tf_sh_ca_fw3', 'tf_sh_ca_fw4'], C.fw, 3, 0.3, C.life - 0.6, 0.3);
        confetti(root, cx, this.H + 20, W * 0.96, this.H + 60, 9, 22, C.life - 0.6);
    };

    /**
     * Chu UON THEO ruy bang cong (anh 05/11 v8 muc 3e: "text nay cung ko uon cong theo dai lua ben duoi"): moi ky tu
     * mot nhan dat tren cung tron ban kinh `R` - dinh cung (giua cau) tai (x, y) cua `p`, tam cung o duoi - va xoay theo
     * tiep tuyen. Chon cau nhu fitAlt: thu lan luot `alts` (dai -> ngan), cau dau tien vua `maxW` (hoac vua khi thu DEU
     * toi LINE_K) thi dung; khong cau nao vua thi cau cuoi (ngan nhat) thu nho cho vua. Khong ep ngang. Tra mang nhan.
     */
    var SPACE_K = 0.3;      // be ngang dau cach / co chu (Montserrat ExtraBold ~0,28 em)
    function arcText(p, alts, size, x, y, R, o, maxW) {
        var pick = null, k = 1, i, j, s, ws, tot, lb;
        for (i = 0; i < alts.length; i++) {
            if (!alts[i]) continue;
            if (pick) for (j = 0; j < pick.lbs.length; j++) if (pick.lbs[j]) pick.lbs[j].removeFromParent(true);
            s = alts[i]; ws = []; tot = 0;
            var lbs = [];
            for (j = 0; j < s.length; j++) {
                lb = null;
                var w = size * SPACE_K;
                if (s.charAt(j) !== ' ') { lb = txt(p, s.charAt(j), size, x, y, o); w = lb.getContentSize().width; }
                lbs.push(lb); ws.push(w); tot += w;
            }
            pick = { lbs: lbs, ws: ws, tot: tot };
            k = maxW / Math.max(1, tot);
            if (k >= LINE_K) break;
        }
        if (!pick) return [];
        k = Math.min(1, k);
        var out = [], acc = -pick.tot * k / 2;
        for (j = 0; j < pick.lbs.length; j++) {
            var cw = pick.ws[j] * k, a = (acc + cw / 2) / R;
            acc += cw;
            lb = pick.lbs[j];
            if (!lb) continue;
            lb.setPosition(x + R * Math.sin(a), y - R + R * Math.cos(a));
            lb.setRotation(a * 180 / Math.PI);
            if (k < 1) lb.setScale(k);
            out.push(lb);
        }
        return out;
    }

    // v8 (anh 05/11 muc 3: "cup cao qua bi vuot tran, card de len va che diem so, slot cua minh co border vang cat loi,
    // avatar de len text, text khong uon theo dai lua - ve lai gui nay"): dung lai theo mockup Codex r5/fwmock.png + bo kit
    // nen trong suot r5/fwkit.png (sh/fw_*.webp, cut_fw.py). Doc tu tren xuong (du, man cao 500 - 889 lan 1111 nhu nhau):
    // chu + cup rong 270 dinh 494 (trong man); huy chuong vong 84 sat duoi chan ruby (dinh vong 378); ruy bang cong rong 400
    // (dinh dai lua giua 298 - vanh huy chuong lot duoi dai 4 du, KHONG cham chu), chu uon theo cung ban kinh 1106 du
    // (do tam dai lua tren kit: vong cung ~3880 px kit / 1403 px kit rong); duoi duoi ruy bang 235 > vien hang dau 231.
    // Ba hang cung cot co dinh (tinh tu tam hang, than rong 396): ten -136 (rong toi da 100), bai tu -80 toi +46 (buoc
    // tu thu cho vua - bai KHONG BAO GIO de len o diem), o diem tron +68 (36), the +142 (84). Hang thang co vien vang
    // tron ven (anh Codex fw_row_hi, khong cat) + 2 nhanh nguyet que hai ben ten. Hien lau hon v7 1,8 s (life 3,3 -> 5,1),
    // diem dem tu 0 khi o diem bat ra.
    S.won = { a: 205, life: 5.1, titleY: 435, titleW: 270, medY: 336, ring: 84,
              ribY: 267.2, ribW: 400, ribR: 1106, ribTY: 11.1, ribSize: 23, ribMax: 268,
              rows: [206, 157.7, 115.1], rowW: 396, body: { tf_sh_fw_row_hi: 729, tf_sh_fw_row: 728, tf_sh_fw_row_red: 728 },
              nameX: -136, nameW: 100, nameSize: 18, laurel: 17, laurelGap: 2, laurelK: 0.8,
              cardX: -80, cardR: 46, cardH: 36, cardStep: 30, sockX: 68, sock: 36, ptsSize: 19, tagX: 142, tagW: 84,
              t: { title: 0.05, medal: 0.3, rib: 0.45, letters: 0.62, letterStep: 0.028, rows: 0.9, rowStep: 0.24, sock: 0.3,
                   count: 0.45, sweep: 1.7, coins: 1.3, coinStep: 0.3, gain: 1.7 },
              gainDX: 107.6, gainDY: -10.5, botGainDX: 60, botGainDY: -75, gainSize: 34,
              fw: [[199.9, 446.8], [717.0, 379.9], [102.4, 195.9], [721.6, 210.1]] };

    /** FIGHT WON! (v8 mockup r5/fwmock): nguoi ho thang - chu + cup, huy chuong, ruy bang chu uon, bang 3 hang bai con lai. */
    M._tfFightWon = function (r, cb) {
        var self = this, F = S.won, T = F.t, W = this.W, cx = W / 2, i, n = this.nPlayers || 3, st = this.state;
        var root = moment(this, F.a, F.life, cb);
        duck(F.life * 1000);
        this.scheduleOnce(function () { if (r.winner === 0) snd('fanfare', 1); else snd('lose'); }, 0.08);
        warmBurst(root, cx, F.medY, 2, 1.15, 0.2, F.life - 0.6);
        var tw = new cc.Node();
        tw.setPosition(cx, F.titleY);
        root.addChild(tw, 7);
        tw.addChild(art('tf_sh_t_fightwon', F.titleW));
        pop(tw, T.title);
        TF.fx.flash(root, W, this.H, 3, 90, 0.3);
        TF.fx.shock(root, cx, F.titleY - 14, 3, 2.2, 0.3);
        TF.fx.stars(root, cx, F.titleY - 14, 3, 12, 220, 0.32);
        TF.fx.twinkle(root, cx, F.titleY - 10, 360, 80, 3, 0.16, F.life - 1, 1, 0.5);
        var med = medal(this, root, r.winner, cx, F.medY, 5, 'tf_sh_md_fight', 0.539, 0.654, F.ring);
        pop(med, T.medal);
        // ruy bang cong + chu uon theo cung: tung chu bat ra lan luot tu trai sang
        var rib = new cc.Node();
        rib.setPosition(cx, F.ribY);
        root.addChild(rib, 6);
        rib.addChild(art('tf_sh_fw_ribbon', F.ribW), 0);
        var me = (r.winner === 0), nm = who(this, r.winner);
        var lts = arcText(rib, [this._handOverLine(r), nm + (me ? ' WIN!' : ' WINS!')], F.ribSize, 0, F.ribTY, F.ribR,
                          { color: WHITE, z: 2 }, F.ribMax);
        for (i = 0; i < lts.length; i++) {
            var lk = lts[i].getScale();
            lts[i].setScale(0.01);
            lts[i].runAction(cc.sequence(cc.delayTime(T.letters + T.letterStep * i),
                cc.scaleTo(0.16, lk * 1.25).easing(cc.easeOut(2)), cc.scaleTo(0.1, lk).easing(cc.easeBackOut())));
        }
        rise(rib, T.rib);
        // bang 3 hang: nguoi thang tren cung, roi theo ghe; nguoi CHALLENGE (thua) hang vien do + o diem do
        var order = [r.winner];
        for (i = 0; i < n; i++) if (i !== r.winner) order.push(i);
        for (i = 0; i < order.length && i < 3; i++) {
            (function (s, q) {
                var won = (q === 0), red = !won && r.takers && r.takers.indexOf(s) >= 0;
                var key = won ? 'tf_sh_fw_row_hi' : (red ? 'tf_sh_fw_row_red' : 'tf_sh_fw_row');
                var t0 = T.rows + T.rowStep * q;
                var row = new cc.Node();
                row.setCascadeOpacityEnabled(true);
                root.addChild(row, 6);
                row.addChild(art(key, F.rowW * TonkUi.IMG[key].w / F.body[key]), 0);
                // ten (+ 2 nhanh nguyet que o hang thang), vua cot ten; ten dai (CHARMAINE) ma kep nguyet que phai thu
                // duoi LAUREL_K thi bo nguyet que, ten dung ca cot (vien vang + quang van danh dau nguoi thang)
                var nl = txt(row, who(self, s), F.nameSize, F.nameX, 0.5, { color: WHITE, z: 3 });
                var nw = nl.getContentSize().width, lw = F.laurel + F.laurelGap;
                var lau = won && (F.nameW - 2 * lw) / Math.max(1, nw) >= F.laurelK;
                fit(nl, F.nameW - (lau ? 2 * lw : 0));
                if (lau) {
                    var hw = nl.getContentSize().width * nl.getScaleX() / 2 + F.laurelGap + F.laurel / 2;
                    for (var sd = -1; sd <= 1; sd += 2) {
                        var la = art('tf_sh_fw_laurel', F.laurel);
                        if (sd < 0) la.setScaleX(-la.getScaleX());
                        la.setPosition(F.nameX + sd * hw, 0.5);
                        row.addChild(la, 3);
                    }
                }
                // bai con lai: tu cardX, buoc thu cho mep phai la cuoi <= cardR (truoc o diem)
                var hand = (st.hands && st.hands[s]) || [], sc = F.cardH / CardSprite.H, cw = CardSprite.W * sc, j;
                var step = hand.length > 1 ? Math.min(F.cardStep, (F.cardR - F.cardX - cw) / (hand.length - 1)) : 0;
                for (j = 0; j < hand.length; j++) {
                    var cs = new CardSprite(hand[j], true);
                    cs.setScale(sc);
                    cs.setPosition(F.cardX + cw / 2 + j * step, 0);
                    row.addChild(cs, 2 + j);
                }
                // o diem (vang: nguoi thang / kem / do: CHALLENGE thua) + diem dem tu 0
                var sk = won ? 'tf_sh_fw_sock_gold' : (red ? 'tf_sh_fw_sock_red' : 'tf_sh_fw_sock_cream');
                var so = new cc.Node();
                so.setPosition(F.sockX, 0);
                row.addChild(so, 40);
                so.addChild(art(sk, F.sock), 0);
                var pts = (r.points && r.points[s]) | 0;
                var pl = txt(so, '0', F.ptsSize, 0, 0.5, { color: red ? WHITE : cc.color(92, 40, 4), z: 2, shDY: red ? 2 : 1,
                                                         shadowColor: red ? SH : cc.color(255, 240, 190) });
                countTo(pl, pts, function (v) { return '' + v; }, t0 + T.sock + 0.1, T.count);
                var tk = won ? null : fightTag(r, s);
                if (tk && has(tk)) { var tg = art(tk, F.tagW); tg.setPosition(F.tagX, 0); row.addChild(tg, 40); }
                var y = F.rows[q];
                row.setPosition(cx - 60, y);
                cascadeAll(row);
                row.setOpacity(0);
                row.runAction(cc.sequence(cc.delayTime(t0),
                    cc.spawn(cc.fadeIn(0.22), cc.moveTo(0.36, cx, y).easing(cc.easeBackOut()))));
                pop(so, t0 + T.sock);
                if (won) row.runAction(cc.sequence(cc.delayTime(T.sweep), cc.callFunc(function () {
                    TF.fx.sweep(row, 0, 0, 380, 44, 5, 0);
                })));
            })(order[i], i);
        }
        // vien +N canh avatar nguoi thang + xu bay ve
        var ls = losers(r, n);
        var g = me ? off(this, 0, F.gainDX, F.gainDY) : off(this, r.winner, F.botGainDX, F.botGainDY);
        var gainN = moneyPill(root, 'tf_sh_fi_gain', g.x, g.y, 7, r.delta[r.winner], F.gainSize, GOLD, T.gain, true);
        for (i = 0; i < ls.length; i++) stream(this, root, seatXY(this, ls[i]), { x: g.x, y: g.y }, 6, T.coins + T.coinStep * i, 8, gainN);
        sky(this, root, ['tf_sh_fi_fw1', 'tf_sh_fi_fw2', 'tf_sh_fi_fw3', 'tf_sh_fi_fw4'], F.fw, 3, 0.35, F.life - 0.6, 0.3);
        confetti(root, cx, this.H + 20, W * 0.96, this.H + 60, 9, 22, F.life - 0.6);
    };

    // tgf_stockout: bang + ruy bang + co (438,4, 376,7), chu ruy bang (437,3, 331,1) co 21; vien -N bot (+120, -44,4) /
    // ghe chay: the BURNED (+122,4, -43, nghieng 8) + vien (+88,9, -72,9); nguoi thang: vuong mien (+2, +33,5), bang +N
    // (+184, -56,8) co 34, dong xu (+142,1, +62,7) x1/0,7.
    // anh 04/11 v4 ("dien hoi nhanh"): cham ~1,7 lan - `t`: vien -N (+buoc), xu tu ghe thua bay (+buoc, bay cham `slow`),
    // vuong mien, dong xu, bang +N + dem so (`count` giay), giu bang den het `life` cho doc kip
    // anh 05/11 (muc 19: "effect stock out nen o giua man hinh va bo soi day dai vang di"): bang + ruy bang dat CHINH GIUA
    // man (tam 444,5 / 250 - ca 889 lan 1111 qua mx), ruy bang giu lech cu so voi bang (-1,1 / -45,6); BO anh dai xu +
    // soi sang vang in san (`sh/st_coins.webp`) canh ghe minh - xu that van bay tu ghe thua ve (luat 20). Nhip v4 giu nguyen.
    S.stock = { a: 150, life: 5.2, t: { pill: 0.8, pillStep: 0.3, stream: 1.4, streamStep: 0.45, slow: 1.6, crown: 1.8,
                                       gain: 2.0, count: 1.2 }, plqX: 444.5, plqY: 250, ribX: 443.4, ribY: 204.4, ribSize: 21, ribW: 328,
                pillDX: 120, pillDY: -44.4, burnDX: 122.4, burnDY: -43, burnW: 90.6, burnPillDX: 88.9, burnPillDY: -72.9,
                pillSize: 20, meDX: 184, meDY: -56.8, crownDX: 2, crownDY: 33.5, gainDX: 184, gainDY: -56.8,
                botGainDX: 150, botGainDY: -62, gainSize: 34,
                fw: [[250, 420], [640, 425], [170, 250], [720, 270]] };      // phao hoa quanh bang (05/11: bang ve giua man)

    /** STOCK OUT (mockup tgf_stockout): het noc - bang STOCK OUT + ruy bang ai thap nhat, tien chay ve nguoi thang. */
    M._tfStockOut = function (r, cb) {
        var O = S.stock, W = this.W, cx = W / 2, i, n = this.nPlayers || 3;
        var root = moment(this, O.a, O.life, cb);
        var ws = winners(r), win = ws.indexOf(0) >= 0;
        snd(win ? 'win' : 'lose');
        duck(O.life * 1000);
        warmBurst(root, mx(this, O.plqX), O.plqY + 10, 2, 1.2, 0.2, O.life - 0.6);
        var top = new cc.Node();
        top.setPosition(mx(this, O.plqX), O.plqY);
        root.addChild(top, 6);
        piece(top, 'tf_sh_st_plaque', 0, 0, 0);
        // bang da ghi STOCK OUT -> rut gon thi bo tien to, roi chi con ai an pot
        var hl = this._handOverLine(r), tie = ws.length > 1;
        fitAlt(top, [hl, hl.replace(/^STOCK OUT - /, ''),
                     tie ? 'TIE FOR LOWEST - POT SPLIT' : (who(this, ws[0]) + (ws[0] === 0 ? ' WIN THE POT' : ' WINS THE POT'))],
               O.ribSize, O.ribX - O.plqX, O.ribY - O.plqY, { color: WHITE, z: 2 }, O.ribW);
        pop(top, 0.05);
        TF.fx.stars(root, mx(this, O.plqX), O.plqY + 20, 3, 12, 220, 0.3);
        // ghe thua: vien -N (+ the BURNED neu chay)
        var ls = losers(r, n);
        for (i = 0; i < ls.length; i++) {
            var s = ls[i], burned = !!(r.burned && r.burned[s]), p;
            if (s === 0) p = off(this, 0, O.meDX, O.meDY);
            else p = burned ? off(this, s, O.burnPillDX, O.burnPillDY) : off(this, s, O.pillDX, O.pillDY);
            if (burned && s !== 0 && has('tf_sh_tag_burned')) {
                var bp = off(this, s, O.burnDX, O.burnDY), bt = new cc.Node();
                bt.setPosition(bp.x, bp.y);
                bt.addChild(art('tf_sh_tag_burned', O.burnW));
                bt.setRotation(8 * side(this, s));
                root.addChild(bt, 7);
                stamp(bt, 1, 0.4 + 0.2 * i);
            }
            moneyPill(root, 'tf_sh_st_pill', p.x, p.y, 7, r.delta[s], O.pillSize, cc.color(255, 236, 200),
                      O.t.pill + O.t.pillStep * i, false);
        }
        // nguoi thang: vuong mien tren avatar + bang +N (minh: dong xu bay vao bang)
        for (i = 0; i < ws.length; i++) {
            var q = ws[i], cp = off(this, q, O.crownDX, O.crownDY);
            var crown = piece(root, 'tf_sh_st_crown', cp.x, cp.y, 8);
            if (crown) {
                var k0 = crown.getScale();
                crown.setVisible(false);
                crown.runAction(cc.sequence(cc.delayTime(O.t.crown), cc.show()));
                pop(crown, O.t.crown, k0);
            }
            var gp = (q === 0) ? off(this, 0, O.gainDX, O.gainDY) : off(this, q, O.botGainDX, O.botGainDY);
            var gainN = moneyPill(root, 'tf_sh_st_gain', gp.x, gp.y, 7, r.delta[q], O.gainSize, GOLD, O.t.gain, true, 0,
                                  O.t.count);
            for (var w = 0; w < ls.length; w++) {
                stream(this, root, seatXY(this, ls[w]), gp, 5, O.t.stream + O.t.streamStep * w, 8, gainN, O.t.slow);
            }
        }
        sky(this, root, ['tf_sh_st_fw1', 'tf_sh_st_fw2', 'tf_sh_st_fw3', 'tf_sh_st_fw4'], O.fw, 3, 0.3, O.life - 0.6, 0.3);
        confetti(root, cx, this.H + 20, W * 0.96, this.H + 60, 9, 18, O.life - 0.6);
    };

    /* == ket tran: VICTORY / DEFEAT =============================================================== */

    // tgf_win_f: khung 516 x 378 tam y 231,1; tia (433,7, 350,4) x2 sau khung; chu VICTORY (445,6, 436,8) rong 310;
    // vuong mien (313,1, 360,8) + MATCH CHAMPION trai 340,4 (tam 462,2, 360,4); hang (438,7, 315,1 / 259,5 / 206,6): avatar 344,9
    // (44), ten trai 389,3, so trai 558; dong phu (448,9, 171,1); +N COINS (435,6, 140) + dong xu (290,2 / 585,4, 138,9);
    // nut PLAY AGAIN do (332,4, 89,3) rong 200, LOBBY go (547,6) rong 188, cao 47.
    S.vic = { w: 516, h: 378, cy: 231.1, rays: [433.7, 350.4], title: [445.6, 436.8, 310], crown: [313.1, 360.8],
              champ: [340.4, 360.4, 26, 244], rowY: [315.1, 259.5, 206.6], rowX: 438.7, avX: 344.9, avD: 44,
              nameX: 389.3, nameSize: 25, valX: 558, valSize: 27, sub: [448.9, 171.1, 16.5], gain: [437, 140, 34],
              coinsL: [290.2, 138.9], coinsR: [585.4, 138.9], btnY: 89.3, btn: [[332.4, 200], [547.6, 188]], btnH: 47,
              fw: [[256.9, 467.0], [631.4, 466.7], [120, 300], [770, 300]] };
    // tgf_lose_f: khung 556 x 369 tam y 231,1; chu DEFEAT (442,6, 433,1) rong 262; vuong mien (337,4, 368,6) + MATCH
    // CHAMPION trai 362,7 (tam 466,7, 366,7); bang nha vo dich (444,4, 322,6): avatar (366,2, 319,6) 58, ten (480, 321,3); hang
    // (444,3, 267,1 / 229,7 / 191,6): hang 256 trai, ten 360 trai, so 635,6 phai; dong phu (448,9, 161,3); xu (370,1,
    // 133,7) + +N COINS (462, 135,6); nut (344 / 545, 91,1) rong 191 / 180 cao 46.
    S.def = { w: 556, h: 369, cy: 231.1, title: [442.6, 433.1, 262], crown: [337.4, 368.6], champ: [362.7, 366.7, 25, 208],
              plate: [444.4, 322.6], plAv: [366.2, 319.6, 58], plName: [480, 321.3, 27, 150],
              rowY: [267.1, 229.7, 191.6], rowX: 444.3, rankX: 256, nameX: 360, valX: 635.6, rowSize: 24,
              sub: [448.9, 161.3, 16], coin: [370.1, 133.7], gain: [389, 135.6, 29, 0], btnY: 91.1,
              btn: [[344, 191], [545, 180]], btnH: 46 };

    /**
     * Bang ket tran (mockup tgf_win_f / tgf_lose_f), hop dong TgKit._matchOverPanel (o = { names, chips, won, gain, fmt,
     * sub, buttons, seat0LastOnTie, lowWins }). VICTORY: tia vang + phao hoa sau khung, chu VICTORY dap, MATCH CHAMPION,
     * 3 hang huy chuong 1ST/2ND/3RD truot vao lan luot, +N COINS dem, nut PLAY AGAIN / LOBBY. DEFEAT: chu roi xuong,
     * bang nha vo dich, 3 hang (hang cua minh do), cung nhip vao. Vua man 500 cao.
     */
    M._matchOverPanel = function (o) {
        var won = !!o.won;
        if (!TF.on() || !TonkUi.IMG.tf_ui_frame || !has(won ? 'tf_sh_wi_row1' : 'tf_sh_lo_row') ||
            !has(won ? 'tf_sh_t_victory' : 'tf_sh_t_defeat')) return TgKit.table._matchOverPanel.call(this, o);
        var self = this, n = o.names.length, i, V = won ? S.vic : S.def;
        snd(won ? 'fanfare' : 'lose', won ? 1 : undefined);
        duck(3500);
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
        rows.sort(function (a, b) {
            return (o.lowWins ? a.chips - b.chips : b.chips - a.chips) ||
                   (o.seat0LastOnTie ? (a.seat === 0) - (b.seat === 0) : 0) || a.seat - b.seat;
        });
        var champ = rows[0].seat;
        var fmt = function (v) { return o.fmt ? o.fmt(v) : signed(v); };
        var p = TF.popup(this, V.w, V.h, { cy: V.cy });
        var b = p.box, node = p.node;
        var dy = function (y) { return y - V.cy; };
        var px = function (x) { return x - 444.5; };
        var RANK = ['1ST', '2ND', '3RD', '4TH'];
        if (TonkUi.IMG.tf_ui_bunting) put(b, 'tf_ui_bunting', 0, V.h / 2 - 42, 4);   // 42 = POP.buntDY cua TF.popup
        // chu VICTORY / DEFEAT
        var tw = new cc.Node();
        tw.setCascadeOpacityEnabled(true);
        tw.addChild(art(won ? 'tf_sh_t_victory' : 'tf_sh_t_defeat', V.title[2]));
        tw.setPosition(px(V.title[0]), dy(V.title[1]));
        b.addChild(tw, 8);
        if (won) {
            var rays = piece(node, 'tf_sh_wi_rays', this.W / 2 + px(V.rays[0]), V.rays[1], 0);
            if (rays) {
                rays.setOpacity(0);
                rays.runAction(cc.sequence(cc.delayTime(0.15), cc.fadeIn(0.4), cc.callFunc(function () {
                    rays.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.0, 170), cc.fadeTo(1.0, 255))));
                })));
            }
            pop(tw, 0.15);
            TF.fx.flash(node, this.W, this.H, 2, 80, 0.4);
            TF.fx.shock(b, px(V.title[0]), dy(V.title[1]) - 10, 7, 2.2, 0.4);
            TF.fx.stars(b, px(V.title[0]), dy(V.title[1]) - 10, 7, 14, 230, 0.42);
            TF.fx.twinkle(b, px(V.title[0]), dy(V.title[1]), 340, 70, 9, 0.2, 3.5, 1, 0.6);
            var fwp = [];
            for (i = 0; i < V.fw.length; i++) fwp.push([this.W / 2 + px(V.fw[i][0]), V.fw[i][1]]);
            fireworks(node, ['tf_sh_wi_fw1', 'tf_sh_wi_fw2', 'tf_sh_st_fw1', 'tf_sh_ca_fw2'], fwp, 0, 1, 0.3, 3.2, 0.32);
            confetti(node, this.W / 2, this.H + 20, this.W * 0.96, this.H + 60, 3, 26, 2.8);
        } else {
            var ty = dy(V.title[1]);
            tw.setOpacity(0);
            tw.setPositionY(ty + 150);
            tw.runAction(cc.sequence(cc.delayTime(0.2), cc.spawn(cc.fadeIn(0.2),
                cc.moveTo(0.5, px(V.title[0]), ty).easing(cc.easeBackOut())),
                cc.callFunc(function () { TF.fx.dust(b, px(V.title[0]), ty - 40, 7, 260, 0); })));
        }
        // MATCH CHAMPION
        var crown = piece(b, won ? 'tf_sh_wi_crown' : 'tf_sh_lo_crown', px(V.crown[0]), dy(V.crown[1]), 5);
        var ct = fit(txt(b, 'MATCH CHAMPION', V.champ[2], px(V.champ[0]), dy(V.champ[1]),
                         { color: cc.color(255, 228, 176), z: 5, ax: 0 }), V.champ[3]);
        var cd = won ? 0.5 : 0.6;
        if (crown) pop(crown, cd, crown.getScale());
        ct.setOpacity(0);
        ct.runAction(cc.sequence(cc.delayTime(cd), cc.fadeIn(0.25)));
        if (!won) {
            var pl = new cc.Node();
            pl.setCascadeOpacityEnabled(true);
            b.addChild(pl, 4);
            var av0 = avOf(this, champ, V.plAv[2]);
            av0.setPosition(px(V.plAv[0]), dy(V.plAv[1]));
            pl.addChild(av0, 0);
            piece(pl, 'tf_sh_lo_champ', px(V.plate[0]), dy(V.plate[1]), 1);
            fit(txt(pl, nameOf(this, champ), V.plName[2], px(V.plName[0]), dy(V.plName[1]), { color: CREAM, z: 3 }),
                V.plName[3]);
            pl.setOpacity(0);
            pl.runAction(cc.sequence(cc.delayTime(0.7), cc.fadeIn(0.25)));
        }
        // hang xep hang: truot vao lan luot
        var t0 = won ? 0.7 : 0.9;
        for (i = 0; i < rows.length && i < 3; i++) {
            (function (rr, q) {
                var me = (rr.seat === 0), y = dy(V.rowY[q]);
                var row = new cc.Node();
                row.setCascadeOpacityEnabled(true);
                b.addChild(row, 3);
                if (won) {
                    var av = avOf(self, rr.seat, V.avD);
                    av.setPosition(px(V.avX), y);
                    row.addChild(av, 0);
                    piece(row, 'tf_sh_wi_row' + (q + 1), px(V.rowX), y, 1);
                    fit(txt(row, me ? 'YOU' : o.names[rr.seat], V.nameSize, px(V.nameX), y + 0.5,
                            { color: CREAM, ax: 0, z: 3 }), 140);
                    txt(row, fmt(rr.chips), V.valSize, px(V.valX), y + 0.5, { color: CREAM, ax: 0, z: 3 });
                } else {
                    piece(row, me ? 'tf_sh_lo_row_me' : (q === 2 ? 'tf_sh_lo_row3' : 'tf_sh_lo_row'), px(V.rowX), y, 1);
                    txt(row, RANK[q], V.rowSize, px(V.rankX), y + 0.5, { color: cc.color(255, 220, 160), ax: 0, z: 3 });
                    fit(txt(row, me ? 'YOU' : o.names[rr.seat], V.rowSize, px(V.nameX), y + 0.5,
                            { color: CREAM, ax: 0, z: 3 }), 150);
                    txt(row, fmt(rr.chips), V.rowSize, px(V.valX), y + 0.5, { color: CREAM, ax: 1, z: 3 });
                }
                var d0 = t0 + 0.2 * q;
                cascadeAll(row);
                row.setOpacity(0);
                row.setPositionX(-50);
                row.runAction(cc.sequence(cc.delayTime(d0), cc.spawn(cc.fadeIn(0.18),
                                                                     cc.moveTo(0.3, 0, 0).easing(cc.easeBackOut()))));
                if (won && q === 0) row.runAction(cc.sequence(cc.delayTime(d0 + 0.35), cc.callFunc(function () {
                    TF.fx.sweep(row, px(V.rowX), y, 440, 44, 5, 0);
                    TF.fx.stars(row, px(V.avX), y, 5, 7, 60, 0, 0.6);
                })));
            })(rows[i], i);
        }
        // dong phu + thuong tran
        var tSub = t0 + 0.2 * Math.min(3, rows.length) + 0.1;
        var sl = fit(txt(b, (o.sub || '').toUpperCase(), V.sub[2], px(V.sub[0]), dy(V.sub[1]), { color: CREAM, z: 5 }),
                     V.w - 90);
        sl.setOpacity(0);
        sl.runAction(cc.sequence(cc.delayTime(tSub), cc.fadeIn(0.25)));
        if (o.gain > 0) {
            var gn = new cc.Node();
            gn.setCascadeOpacityEnabled(true);
            b.addChild(gn, 5);
            if (won) {
                piece(gn, 'tf_sh_wi_coins_l', px(V.coinsL[0]), dy(V.coinsL[1]), 0);
                piece(gn, 'tf_sh_wi_coins_r', px(V.coinsR[0]), dy(V.coinsR[1]), 0);
            } else piece(gn, 'tf_sh_lo_coin', px(V.coin[0]), dy(V.coin[1]), 0);
            var gl = txt(gn, '+0 COINS', V.gain[2], px(V.gain[0]), dy(V.gain[1]), { color: GOLD, z: 2, shDY: 3,
                         outline: cc.color(70, 24, 4), outlineW: 1.5, ax: (V.gain[3] === 0) ? 0 : 0.5 });
            gn.setOpacity(0);
            gn.runAction(cc.sequence(cc.delayTime(tSub + 0.15), cc.fadeIn(0.2)));
            countTo(gl, o.gain, function (v) { return '+' + comma(v) + ' COINS'; }, tSub + 0.2, 0.6);
            if (won) gn.runAction(cc.sequence(cc.delayTime(tSub + 0.85), cc.callFunc(function () {
                TF.fx.stars(b, px(V.gain[0]), dy(V.gain[1]), 6, 10, 120, 0, 0.8);
            })));
            // luat 20: thuong tran (da cong vao vi o _matchOverBig) bay "da" tu dong +N COINS ve vi
            gn.runAction(cc.sequence(cc.delayTime(tSub + 0.9), cc.callFunc(function () {
                if (!TF.flyCoins || !self.getParent()) return;
                var at = { x: self.W / 2 + px(V.gain[0]), y: V.gain[1] };
                TF.flyCoins(self, at.x, at.y, Math.min(10, 4 + Math.round(o.gain / 40)), self._coinXY, null,
                            function () { if (TF.bumpNode && self._coinLb) TF.bumpNode(self._coinLb); });
            })));
        }
        // nut: PLAY AGAIN (do) / LOBBY (go); nut quang cao (ad) = tim; 'stay' = bang tu quyet (x2 cua Tonk)
        var bts = o.buttons || [], gone = false, lobby = null;
        var shut = function () { if (gone) return; gone = true; p.close(); };
        var alive = function () { if (gone) return false; try { return !!node.getParent(); } catch (e) { return false; } };
        var mk = function (bd, slot, q) {
            var kind = bd.ad ? 'purple' : (/LOBBY/.test(bd.label) ? 'wood' : 'red');
            var bt = TF.button(b, kind, bd.label, slot[1], function () {
                if (gone) return;
                if (bd.stay) { if (bd.cb) bd.cb(bt, shut, alive); return; }
                shut();
                if (bd.cb) bd.cb();
            }, { h: V.btnH, size: 24 });
            bt.setPosition(px(slot[0]), dy(V.btnY));
            rise(bt, tSub + 0.45 + 0.1 * q, bt.getScale());
            if (/LOBBY/.test(bd.label)) lobby = bd;
            return bt;
        };
        for (i = 0; i < bts.length && i < V.btn.length; i++) mk(bts[i], V.btn[i], i);
        node._onBack = function () {
            if (gone) return;
            shut();
            if (lobby && lobby.cb) lobby.cb(); else self.scene.backToLobby();
        };
        return { node: node, box: b };
    };

    /** Lat bai cuoi van (giu y ban goc): them tieng lat + ha bo theo nhip tung ghe. */
    M._revealAll = function (cb) {
        var self = this, order = [1, 2, 0], q, st = this.state, r = st && st.result;
        // muc 16: BISAKLAT - bai nguoi thang da bay tu popup xuong ban (_tfBisDown) -> diem hien ngay, chi DOI THU lat lan luot
        var bis = !!(r && r.type === 'BISAKLAT' && this._tfBisHand === st.handNo);
        if (bis) {
            order = [];
            for (q = 1; q < TongitsDefs.PLAYERS; q++) if (q !== r.winner) order.push(q);
            if (r.winner !== 0) order.push(0);
        }
        for (q = 0; q < order.length; q++) {
            (function (d) { self.scheduleOnce(function () { snd('flip'); snd('meld', 1); }, d); })(0.02 + q * TongitsTable.REVEAL_STEP);
        }
        if (!bis) return this._pt_revealAll(cb);
        var k = 0;
        this._showSeat = {};
        this._showSeat[r.winner] = true;
        if (r.points) {
            this._seat[r.winner].showPts(r.points[r.winner], cc.color(255, 225, 80));
            this._tgPopIn(this._seat[r.winner].pts);
        }
        var one = function () {
            if (!self.state || !self.getParent()) return;
            if (k >= order.length) {
                self.scheduleOnce(function () { self._showSeat = {}; cb(); }, TongitsTable.REVEAL_END);
                return;
            }
            var s = order[k++], i, j, best = GinMeld.best(st.hands[s]);
            for (i = 0; i < best.melds.length; i++) {
                var cs = best.melds[i].slice().sort(function (a, b) { return a - b; });
                for (j = 0; j < cs.length; j++) {
                    var p = st.hands[s].indexOf(cs[j]);
                    if (p >= 0) st.hands[s].splice(p, 1);
                }
                if (s !== 0) self._spawnFrom(s, { t: 'meld', cards: cs });
                st.melds.push({ owner: s, cards: cs, kind: GinMeld.isSet(cs) ? 'set' : 'run', late: true });
            }
            self._showSeat[s] = true;
            self._syncAll(TongitsTable.FLY);
            if (r.points) {
                self._seat[s].showPts(r.points[s], null);
                self._tgPopIn(self._seat[s].pts);
            }
            self.scheduleOnce(one, TongitsTable.REVEAL_STEP);
        };
        one();
    };

    /* == phan con lai: bang ket van, ket tran, khoanh khac (them o duoi) ======= */

    TF.show = { S: S, has: has, art: art, put: put, txt: txt, fit: fit, label: label, snd: snd, duck: duck, pop: pop,
                rise: rise, slam: slam, burst: burst, firework: firework, fireworks: fireworks, confetti: confetti,
                coin: coin, coinsTo: coinsTo, veil: veil, glow: glow, avOf: avOf, avKey: avKey, comma: comma,
                signed: signed, nameOf: nameOf, seatXY: seatXY };

    /** Bang anh tf_sh_* cua cac manh tach tu mockup (cut_show.py in ra). */
    function S_IMG() {
        return {
            // mang FIGHT (to kit Codex kb_side / kb_down, ve dung co hien: mang ben 385 x 133 du, mang duoi 708 x 112)
            tf_sh_side_gold: { f: 'sh/side_gold.webp', w: 697, h: 243 },
            tf_sh_side_red: { f: 'sh/side_red.webp', w: 697, h: 243 },
            tf_sh_side_blue: { f: 'sh/side_blue.webp', w: 697, h: 243 },
            tf_sh_side_char: { f: 'sh/side_char.webp', w: 697, h: 243 },
            tf_sh_down_gold: { f: 'sh/down_gold.webp', w: 1278, h: 206 },
            tf_sh_down_red: { f: 'sh/down_red.webp', w: 1278, h: 206 },
            tf_sh_down_blue: { f: 'sh/down_blue.webp', w: 1278, h: 206 },
            tf_sh_down_char: { f: 'sh/down_char.webp', w: 1278, h: 206 },
            tf_sh_ring: { f: 'sh/ring.webp', w: 162, h: 162 },
            tf_sh_name: { f: 'sh/name.webp', w: 161, h: 49, ins: [26, 0, 26, 0] },
            // nut chon FIGHT trong (tam tach ip_btns cua tgv_btns): long dac cao 71 du + quang `pad` px
            tf_sh_btn_take: { f: 'sh/btn_take.webp', w: 373, h: 157, ins: [78, 0, 78, 0], pad: 15 },
            tf_sh_btn_fold: { f: 'sh/btn_fold.webp', w: 375, h: 157, ins: [78, 0, 78, 0], pad: 15 },
            tf_sh_btn_burned: { f: 'sh/btn_burned.webp', w: 388, h: 157, ins: [78, 0, 78, 0], pad: 15 },
            // bang HAND OVER (tam tach ip_result cua tgv_d2): luoi go tron + khung vang hang thang
            tf_sh_res_grid: { f: 'sh/res_grid.webp', w: 802, h: 273 },
            tf_sh_res_hi: { f: 'sh/res_hi.webp', w: 802, h: 84 },
            // TONGITS! (tam tach ip_tongits cua tgf_tongits; cut_show.py tongits)
            tf_sh_to_fw1: { f: 'sh/to_fw1.webp', w: 134, h: 127 },
            tf_sh_to_fw2: { f: 'sh/to_fw2.webp', w: 174, h: 163 },
            tf_sh_to_fw3: { f: 'sh/to_fw3.webp', w: 197, h: 183 },
            tf_sh_to_fw4: { f: 'sh/to_fw4.webp', w: 155, h: 139 },
            tf_sh_to_fwr: { f: 'sh/to_fwr.webp', w: 121, h: 121 },
            tf_sh_to_pill_neg: { f: 'sh/to_pill_neg.webp', w: 131, h: 63 },
            tf_sh_to_stream_l: { f: 'sh/to_stream_l.webp', w: 314, h: 152 },
            tf_sh_to_stream_r: { f: 'sh/to_stream_r.webp', w: 309, h: 152 },
            tf_sh_to_gain: { f: 'sh/to_gain.webp', w: 258, h: 95 },
            tf_sh_to_ribbon: { f: 'sh/to_ribbon.webp', w: 908, h: 127 },
            tf_sh_to_tray: { f: 'sh/to_tray.webp', w: 274, h: 198, ins: [44, 44, 44, 44] },
            // CAUGHT! (ip_caught / tgf_caught)
            tf_sh_ca_ribbon: { f: 'sh/ca_ribbon.webp', w: 977, h: 173 },
            tf_sh_ca_pill: { f: 'sh/ca_pill.webp', w: 163, h: 75 },
            tf_sh_ca_pile: { f: 'sh/ca_pile.webp', w: 656, h: 141, s: 1.333 },
            tf_sh_ca_plaque: { f: 'sh/ca_plaque.webp', w: 581, h: 145 },
            tf_sh_ca_fw1: { f: 'sh/ca_fw1.webp', w: 125, h: 113 },
            tf_sh_ca_fw2: { f: 'sh/ca_fw2.webp', w: 155, h: 152 },
            tf_sh_ca_fw3: { f: 'sh/ca_fw3.webp', w: 136, h: 122 },
            tf_sh_ca_fw4: { f: 'sh/ca_fw4.webp', w: 181, h: 154 },
            tf_sh_ca_cf1: { f: 'sh/ca_cf1.webp', w: 52, h: 36 },
            tf_sh_ca_cf2: { f: 'sh/ca_cf2.webp', w: 61, h: 53 },
            tf_sh_ca_cf3: { f: 'sh/ca_cf3.webp', w: 33, h: 69 },
            tf_sh_ca_cf4: { f: 'sh/ca_cf4.webp', w: 29, h: 49 },
            tf_sh_ca_cf5: { f: 'sh/ca_cf5.webp', w: 50, h: 28 },
            tf_sh_ca_cf6: { f: 'sh/ca_cf6.webp', w: 73, h: 61 },
            tf_sh_ca_cf7: { f: 'sh/ca_cf7.webp', w: 47, h: 28 },
            tf_sh_ca_cf8: { f: 'sh/ca_cf8.webp', w: 57, h: 31 },
            tf_sh_ca_cf9: { f: 'sh/ca_cf9.webp', w: 35, h: 24 },
            // FIGHT WON! (ip_fightwon / tgf_fightwon_f)
            // v8 (05/11): bo kit Codex nen trong suot r5/fwkit.png - hang go vien vang tron ven / vien mong / vien do,
            // ruy bang cong, 3 o diem, nhanh nguyet que (cut_fw.py; than hang 405 du = 729 px)
            tf_sh_fw_ribbon: { f: 'sh/fw_ribbon.webp', w: 720, h: 115 },
            tf_sh_fw_row_hi: { f: 'sh/fw_row_hi.webp', w: 744, h: 108 },
            tf_sh_fw_row: { f: 'sh/fw_row.webp', w: 734, h: 76 },
            tf_sh_fw_row_red: { f: 'sh/fw_row_red.webp', w: 734, h: 78 },
            tf_sh_fw_sock_gold: { f: 'sh/fw_sock_gold.webp', w: 72, h: 72 },
            tf_sh_fw_sock_cream: { f: 'sh/fw_sock_cream.webp', w: 72, h: 72 },
            tf_sh_fw_sock_red: { f: 'sh/fw_sock_red.webp', w: 72, h: 71 },
            tf_sh_fw_laurel: { f: 'sh/fw_laurel.webp', w: 40, h: 40 },
            tf_sh_fi_gain: { f: 'sh/fi_gain.webp', w: 257, h: 98 },
            tf_sh_fi_fw1: { f: 'sh/fi_fw1.webp', w: 107, h: 92 },
            tf_sh_fi_fw2: { f: 'sh/fi_fw2.webp', w: 135, h: 120 },
            tf_sh_fi_fw3: { f: 'sh/fi_fw3.webp', w: 106, h: 99 },
            tf_sh_fi_fw4: { f: 'sh/fi_fw4.webp', w: 129, h: 125 },
            // VICTORY (ip_win / tgf_win_f; manh luu nho co `s` = he so phong lai)
            tf_sh_wi_rays: { f: 'sh/wi_rays.webp', w: 607, h: 271, s: 2 },
            tf_sh_wi_fw1: { f: 'sh/wi_fw1.webp', w: 150, h: 123 },
            tf_sh_wi_fw2: { f: 'sh/wi_fw2.webp', w: 152, h: 122 },
            tf_sh_wi_crown: { f: 'sh/wi_crown.webp', w: 98, h: 76 },
            tf_sh_wi_row1: { f: 'sh/wi_row1.webp', w: 744, h: 105 },
            tf_sh_wi_row2: { f: 'sh/wi_row2.webp', w: 731, h: 97 },
            tf_sh_wi_row3: { f: 'sh/wi_row3.webp', w: 731, h: 98 },
            tf_sh_wi_coins_l: { f: 'sh/wi_coins_l.webp', w: 151, h: 77 },
            tf_sh_wi_coins_r: { f: 'sh/wi_coins_r.webp', w: 157, h: 77 },
            // DEFEAT (ip_lose / tgf_lose_f)
            tf_sh_lo_crown: { f: 'sh/lo_crown.webp', w: 73, h: 58 },
            tf_sh_lo_champ: { f: 'sh/lo_champ.webp', w: 419, h: 132 },
            tf_sh_lo_row: { f: 'sh/lo_row.webp', w: 777, h: 70 },
            tf_sh_lo_row_me: { f: 'sh/lo_row_me.webp', w: 774, h: 69 },
            tf_sh_lo_row3: { f: 'sh/lo_row3.webp', w: 774, h: 73 },
            tf_sh_lo_coin: { f: 'sh/lo_coin.webp', w: 63, h: 62 },
            // BISAKLAT! (ip_bisaklat / tgf_bisaklat; bi_burst luu x0,5)
            tf_sh_bi_burst: { f: 'sh/bi_burst.webp', w: 290, h: 213, s: 2 },
            tf_sh_bi_pill: { f: 'sh/bi_pill.webp', w: 126, h: 67 },
            tf_sh_bi_stream_l: { f: 'sh/bi_stream_l.webp', w: 187, h: 350, s: 1.333 },
            tf_sh_bi_stream_r: { f: 'sh/bi_stream_r.webp', w: 166, h: 350, s: 1.333 },
            tf_sh_bi_ribbon: { f: 'sh/bi_ribbon.webp', w: 1037, h: 126 },
            tf_sh_bi_tray: { f: 'sh/bi_tray.webp', w: 280, h: 213, ins: [44, 44, 44, 44] },
            tf_sh_bi_gain: { f: 'sh/bi_gain.webp', w: 229, h: 92 },
            tf_sh_bi_fw1: { f: 'sh/bi_fw1.webp', w: 177, h: 148 },
            tf_sh_bi_fw2: { f: 'sh/bi_fw2.webp', w: 184, h: 152 },
            tf_sh_bi_fw3: { f: 'sh/bi_fw3.webp', w: 158, h: 123 },
            tf_sh_bi_fw4: { f: 'sh/bi_fw4.webp', w: 157, h: 124 },
            // STOCK OUT (ip_stockout / tgf_stockout; anh dai xu st_coins da go 05/11 - FIGHT WON v8 cung bo)
            tf_sh_st_plaque: { f: 'sh/st_plaque.webp', w: 818, h: 383 },
            tf_sh_st_pill: { f: 'sh/st_pill.webp', w: 153, h: 61 },
            tf_sh_st_gain: { f: 'sh/st_gain.webp', w: 297, h: 156 },
            tf_sh_st_crown: { f: 'sh/st_crown.webp', w: 87, h: 52 },
            tf_sh_st_fw1: { f: 'sh/st_fw1.webp', w: 148, h: 128 },
            tf_sh_st_fw2: { f: 'sh/st_fw2.webp', w: 125, h: 107 },
            tf_sh_st_fw3: { f: 'sh/st_fw3.webp', w: 113, h: 105 },
            tf_sh_st_fw4: { f: 'sh/st_fw4.webp', w: 158, h: 138 },
            // huy chuong avatar sach (to Codex kb_medal, cut_medal.py): lo / vong ngoai = 0,617 / 0,851 (TONGITS), 0,539 / 0,654 (FIGHT)
            tf_sh_md_tongits: { f: 'sh/md_tongits.webp', w: 345, h: 296 },
            tf_sh_md_fight: { f: 'sh/md_fight.webp', w: 290, h: 193 }
        };
    }
})();
