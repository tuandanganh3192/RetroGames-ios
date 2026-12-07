/**
 * Pusoy - PusoyPharaohShow.js - ban PHARAOH'S GOLD phan 2: tim nguoi / START / chia bai / lat bai / CRACK / SCOOP /
 * bang ket van "HAND n OF 4" / ket tran VICTORY - DEFEAT / het xu (bo mockup anh duyet 03/11/2026).
 *
 * Them ham vao `PusoyPharaoh.table` (PusoyPharaohTable.js da tao) TRUOC khi PusoyTable.js nap - cung co che ghi de:
 * ham cung ten cua PusoyTable con giu duoi ten `_pt<ten>`. Luat, bot, chia diem, nhip lat bai KHONG doi.
 *
 * Toa do = diem thiet ke do THANG tren mockup (ban cat 1536x864 / 1,728) - cut/cut_end.py, cut/cut_fx.py in ra.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var PP = PusoyPharaoh, PX = PP.PX, M = PP.table;

    /** Tieng chung game bai (CardSnd.js) - thieu module (ban cu / harness) thi im. */
    function snd(name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); }
    function duck(ms) { if (typeof CardSnd !== 'undefined') CardSnd.duck(ms); }

    PP.add({
        // lat bai (pp_showdown): dia diem vang / do, bang ten hang giua ban
        pp_ui_disc_gold: { f: 'ui/disc_gold.webp', w: 93, h: 86 },
        pp_ui_disc_red: { f: 'ui/disc_red.webp', w: 84, h: 82 },
        // SCOOP (pp_scoop): bang ten doi thu, dia to, quang sang sau ba hang
        pp_ui_scoop_banner: { f: 'ui/scoop_banner.webp', w: 827, h: 115 },
        // 03/11 toi (anh: "slot tien nhan nhin xau nhu loi", "slot tien va ben trai bo bai co vet doc, nghi cat loi"):
        // o tien + quang sang ve lai bang Codex nen trong suot (fix3/), mep anh alpha 0 - het vet thang
        pp_ui_win_pill: { f: 'ui/win_pill.webp', w: 300, h: 187 },
        pp_ui_scoop_glow: { f: 'ui/scoop_glow.webp', w: 313, h: 217, s: 2 },     // quang mem luu nua co
        // CRACK (pp_crack)
        pp_ui_crack_pill: { f: 'ui/crack_pill.webp', w: 83, h: 50 },
        pp_ui_crack_foul: { f: 'ui/crack_foul.webp', w: 247, h: 79 },
        pp_ui_crack_title: { f: 'ui/crack_title.webp', w: 701, h: 205 },
        // tim nguoi / chia bai (pp_finding / pp_deal)
        pp_ui_find_ring: { f: 'ui/find_ring.webp', w: 161, h: 151 },
        pp_ui_find_text: { f: 'ui/find_text.webp', w: 985, h: 107 },
        pp_ui_deal_text: { f: 'ui/deal_text.webp', w: 281, h: 51 },     // Codex ve lai 03/11 toi (vet ngang mep tren)
        pp_ui_deal_trail: { f: 'ui/deal_trail.webp', w: 185, h: 125 },
        // bang ket van (pp_result): 4 hang - hang 1 vang = minh; lo avatar [dx, dy, duong kinh] so voi tam anh
        pp_ui_res_row1: { f: 'ui/res_row1.webp', w: 641, h: 95, hole: [-132.7, 0.7, 34.7] },
        pp_ui_res_row2: { f: 'ui/res_row2.webp', w: 615, h: 88, hole: [-132.9, 0.0, 33.0] },
        pp_ui_res_row3: { f: 'ui/res_row3.webp', w: 615, h: 88, hole: [-132.9, 0.2, 33.0] },
        pp_ui_res_row4: { f: 'ui/res_row4.webp', w: 616, h: 86, hole: [-132.6, -0.1, 33.0] },
        // ket tran thang (pp_win): 4 hang huy chuong 1ST..4TH, bang MATCH CHAMPION, chong xu
        pp_ui_win_row1: { f: 'ui/win_row1.webp', w: 882, h: 129, hole: [-111.7, 0.1, 52.7] },
        pp_ui_win_row2: { f: 'ui/win_row2.webp', w: 865, h: 115, hole: [-111.2, -0.5, 45.1] },
        pp_ui_win_row3: { f: 'ui/win_row3.webp', w: 865, h: 109, hole: [-111.6, 0.3, 43.4] },
        pp_ui_win_row4: { f: 'ui/win_row4.webp', w: 865, h: 107, hole: [-111.8, -0.3, 43.4] },
        pp_ui_win_champ: { f: 'ui/win_champ.webp', w: 649, h: 77 },
        pp_ui_win_stack: { f: 'ui/win_stack.webp', w: 291, h: 96 },
        // ket tran thua (pp_lose): hang vien vang (nhat), hang toi, hang sang (minh), vuong mien, vong nha vo dich
        pp_ui_lose_row1: { f: 'ui/lose_row1.webp', w: 881, h: 80 },
        pp_ui_lose_row2: { f: 'ui/lose_row2.webp', w: 864, h: 68 },
        pp_ui_lose_row3: { f: 'ui/lose_row3.webp', w: 866, h: 70 },
        pp_ui_lose_crown: { f: 'ui/lose_crown.webp', w: 70, h: 56 },
        pp_ui_lose_ring: { f: 'ui/lose_ring.webp', w: 109, h: 118, hole: [-0.5, 0.4, 45.7] },
        // huy hieu 10 bo (pp_badges): lam = HIGH CARD..TWO PAIR, ngoc = 3 / STRAIGHT / FLUSH, do = FULL..SF, vang = ROYAL
        pp_bd_0: { f: 'badge/high.webp', w: 302, h: 66 },
        pp_bd_1: { f: 'badge/one.webp', w: 308, h: 67 },
        pp_bd_2: { f: 'badge/two.webp', w: 301, h: 68 },
        pp_bd_3: { f: 'badge/three.webp', w: 309, h: 72 },
        pp_bd_4: { f: 'badge/straight.webp', w: 302, h: 73 },
        pp_bd_5: { f: 'badge/flush.webp', w: 308, h: 79 },
        pp_bd_6: { f: 'badge/full.webp', w: 303, h: 76 },
        pp_bd_7: { f: 'badge/four.webp', w: 311, h: 80 },
        pp_bd_8: { f: 'badge/sflush.webp', w: 309, h: 86 },
        pp_bd_9: { f: 'badge/royal.webp', w: 315, h: 87 },
        // chu tieu de LON (Codex ve lai to tu to pp_titles - cut/cut_big.py), luu dung co hien thi x1,8
        pp_t_start: { f: 'title/t_start.webp', w: 756, h: 467 },
        pp_t_scoop: { f: 'title/t_scoop.webp', w: 612, h: 216 },
        pp_t_victory: { f: 'title/t_victory.webp', w: 540, h: 208 },
        // DEFEAT nam san trong bang vang bo tron (cat nguyen cum tu tam ip_lose - mockup pp_lose)
        pp_t_defeat: { f: 'title/t_defeat_cap.webp', w: 557, h: 169 },
        pp_t_youwon: { f: 'title/t_youwon.webp', w: 648, h: 255 },
        pp_t_royal: { f: 'title/t_royal.webp', w: 684, h: 263 },
        pp_hand_1: { f: 'title/hand_1.webp', w: 747, h: 243 },
        pp_hand_2: { f: 'title/hand_2.webp', w: 747, h: 244 },
        pp_hand_3: { f: 'title/hand_3.webp', w: 747, h: 244 },
        pp_hand_4: { f: 'title/hand_4.webp', w: 747, h: 244 }
    });

    var WHITE = cc.color(255, 255, 255), INK = cc.color(46, 26, 4), SH_BLUE = cc.color(8, 14, 48);
    var GOLD_TXT = cc.color(255, 208, 74), CREAM = cc.color(255, 230, 160), SALMON = cc.color(245, 104, 92);

    /**
     * Hinh hoc (diem thiet ke, man 889) - mockup pp_showdown / pp_scoop / pp_crack / pp_finding / pp_deal / pp_start /
     * pp_result / pp_win / pp_lose / pp_broke.
     */
    var S = {
        // lat bai: tam hang GIUA tung cum, co la, buoc la, hang truoc / sau lech, huy hieu cao hon hang giua
        show: {
            // 03/11 toi (anh: "user phia tren va minh: tag bo de len so day tren cung"): canh duoi huy hieu de len chi so
            // hang truoc -> minh nang huy hieu, ghe tren ha ca cum (sat mep tren man) giu cho huy hieu
            // 03/11 toi (anh: "nhan ready ... cua minh cho xuong duoi"): cum nang 108,5 -> 118,5 de bang READY! nam duoi cum
            // ma khong de len vien ban
            me: { x: 449.4, y: 118.5, ax: 0.5, S: 0.59, step: 41.9, dyF: 44, dyB: -48.8, bdy: 97 },
            left: { x: 224.1, y: 243.1, ax: 0, S: 0.534, step: 38.1, dyF: 40, dyB: -44, bdy: 85 },
            top: { x: 512, y: 381.0, ax: 0.5, S: 0.50, step: 35.6, dyF: 38, dyB: -41, bdy: 82 },
            right: { x: 673.6, y: 243.1, ax: 1, S: 0.534, step: 38.1, dyF: 40, dyB: -44, bdy: 83 }
        },
        badgeH: 36,
        label: [444.7, 278.1, 19],
        // dia +/- canh avatar (so voi tam avatar). 03/11 chieu (anh: "khu minh bi de vao emoj, ben phai bi de vao nhan
        // bo"): minh ha xuong (nut emoji len cheo tren), trai / phai nang len tren mep nhan bo, ghe tren sang TRAI avatar.
        disc: { me: [66, -10], left: [66, 20], top: [-66, -2], right: [-66, 20] }, discD: 47, discTxt: 17,
        // hang KHONG so (03/11 toi, anh: "khi so bai, hang ko so cho toi hon"): truoc 206 - nhat qua
        dim: cc.color(138, 132, 124),
        // SCOOP: ba hang cua minh to giua ban, dau dung cuoi hang, quang sang, bang ten, dia to, chu SCOOP!
        // 03/11 toi (anh: "text you win all... dat cao"): bang ten de len day huy hieu SCOOP -> chu SCOOP nho + nang chut,
        // bang co 0,92 ha xuong: cach day huy hieu ~9, cach dinh hang truoc ~6. O tien: pill Codex, chu giua than xanh.
        scoop: { x: 445.5, y: [176.6, 119.3, 48.7], S: [0.76, 0.78, 0.87], step: [57, 55.9, 61.3], ok: 27, okD: 32,
                 // bannerTxt 03/11 toi (anh: "text you win all... van dang cao so voi slot nen"): long xanh bang (px 36..92 / 115)
                 // thap hon tam anh; do tren anh chup chu cao hon tam long 7,5 px -> ha 252,6 -> 247,9
                 glow: [442.7, 116.6], banner: [439.8, 251], bannerK: 0.92, bannerTxt: [439.8, 247.9, 17], title: [437, 346, 320],
                 disc: [179.7, 68.9], discTxt: [179.2, 68.1, 30], discW: 92, coinT: 0.9 },
        // CRACK: so voi tam chong bai (g.bx, g.by) / so voi tam avatar (pill)
        // CRACK: chu / bang do so voi tam hang giua cum (lat bai), vien "-xx" so voi tam avatar
        // CRACK (pp_crack): chu so voi tam chong bai (g.bx, g.by), bang FOUL so voi chu, vien "-xx" so voi avatar;
        // man lat: chu theo cum (tam hang giua + show)
        crack: { at: [40.5, -13.7], title: [0, 6, 145], foulO: [8.4, -54.7], show: [0, 8], pill: [53.8, -41.1], pillTxt: 13,
                 mine: [0, 0, 120] },
        // tim nguoi / chia bai
        // 03/11 khuya (anh: "vao dau game, icon start va bo bai co ve ko thang nhau"): do harness t_start - chong bai
        // 437,5 (lech TRAI 7), START! 448,5 (lech PHAI 4) so voi tam man 444,5 (anh t_start can doi) -> ca hai ve 444,5
        find: { text: [448.5, 272.3], deck: [444.5, 172.7], ring: [-2, -7.2] },
        // 05/11 (anh: "Bo bai de tren ban dau van hoi be, cho to ra hon"): chong bai co S 0,59 (= cum lat bai cua minh)
        // -> pileS 0,84 (gan la tren tay luc chia - quat 0,86); day chong pileH diem / la
        deal: { deck: [444.5, 274.9], text: [448.5, 206.6], trail: [309.6, 318.3], pileS: 0.84, pileH: 0.2 },
        // START! + bang HAND n OF 4 (pp_start); bang to bay ve nhan HAND ben trai
        start: { title: [444.5, 270, 330], hold: 0.75, handOnly: [444.5, 262, 411] },
        // bang ket van: tam khung, co, cartouche lech xuong tu mep tren, hang, chu, nut
        res: { cx: 443.9, cy: 245.1, w: 498.3, h: 323.5, titleDY: 13.6, titleSize: 36, coin: [-172.2, 98.4], won: [-93.8, 98.4, 26.5],
               rows: [51.5, 10.1, -27.5, -66.0], rowX: 0.6, name: -94.4, nameSize: 19.9, val: 151.6, valSize: 23,
               teal: [-99.6, -116.6, 182.9], gold: [93.7, -118.7, 195.6], one: [0, -118.7, 220],
               x2Tx: 28, x2W: 96, x2Size: 20, rowD: 0.22, rowStep: 0.16 },
        broke: { cx: 444.2, cy: 237.5, w: 527.8, h: 290.5, titleDY: 7.65, titleSize: 38, chest: [-1.7, 40.9], l1: [0, -22.2, 24.6],
                 l2: [0, -50.0, 13.3], btn: [0, -96.7, 213, 27.9, 54] }
    };
    PP.G_SHOW = S;

    function T(s, size, o) { return PP.text(s, size, o); }
    function put(parent, k, x, y, z) { return PP.put(parent, k, x, y, z); }

    /** Sprite pp_* co theo be NGANG `w` diem. */
    function putW(parent, k, x, y, w, z) {
        var sp = PP.img(k), a = TonkUi.IMG[k];
        sp.setScale(sp.getScale() * w / (a.w * PX));
        sp.setPosition(x, y);
        parent.addChild(sp, z || 0);
        return sp;
    }

    /** Avatar tron (anh 160 px) duong kinh d diem. */
    function avatar(parent, key, x, y, d, z) {
        var sp = TonkUi.icon(key || PP.AV_ME, d, d);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 0);
        return sp;
    }

    M._ppAvKey = function (s) {
        if (s === 0) return PP.AV_ME;
        var sv = this._seat && this._seat[s];
        if (sv && sv.avKey) return sv.avKey;
        var id = this.scene && this.scene.identities;
        return (id && id.avKeys && id.avKeys[s]) || PP.AV_ME;
    };

    M._ppSide = function (s) { return PusoyTable.SIDES[this.nP][s]; };

    /* == tim nguoi / START / HAND n OF 4 / chia ============================ */

    /**
     * Ghep tran (mockup pp_finding): chu "FINDING PLAYERS..." vang + chong bai giua ban, ghe dang tim = vong sang quanh
     * avatar, bang ten "FINDING...", mat quay nhanh; tim xong mat dung lai, song anh sang loe. Cung luong TgKit.
     */
    M._tgMatchmake = function (seats, cb) {
        var self = this;
        seats = seats || [];
        if (this._tgWipeBoard) this._tgWipeBoard();
        if (this._tgHandLive) this._tgHandLive(false);
        this._ppHandPill(false);
        var start = function () {
            self._tgStartTitle(function () {
                self._tgJustStarted = true;
                self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
                if (cb) cb();
            });
        };
        // dau tran khong can tim ai (PLAY AGAIN sau ket tran): START! luon, khong loe chu FINDING PLAYERS
        if (!seats.length) { start(); return; }
        var ox = this._ppX(0), host = new cc.Node();
        this.addChild(host, 44);
        this._ppFind = host;
        var tx = put(host, 'pp_ui_find_text', S.find.text[0] + ox, S.find.text[1], 2);
        tx.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 170), cc.fadeTo(0.6, 255))));
        var pend = seats.length;
        var finish = function () {
            host.runAction(cc.sequence(cc.fadeOut(0.25), cc.removeSelf()));
            self._ppFind = null;
            start();
        };
        var done = function () {
            if (--pend !== 0) return;
            self.scheduleOnce(function () { if (self.getParent()) finish(); }, TgKit.MM_START_WAIT);
        };
        for (var q = 0; q < seats.length; q++) {
            (function (i) {
                var sv = self._seat ? self._seat[i] : null;
                if (!sv) { done(); return; }
                var finalKey = (self.avKeys && self.avKeys[i]) || sv.avKey;
                var finalName = (self.names && self.names[i]) || '';
                var dur = TgKit.MM_MIN + Math.random() * (TgKit.MM_MAX - TgKit.MM_MIN), t = 0;
                sv.setName('FINDING...');
                sv.setChips('0');
                var ring = put(host, 'pp_ui_find_ring', sv.ax + S.find.ring[0], sv.ay + S.find.ring[1], 3);
                ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.35, 140), cc.fadeTo(0.35, 255))));
                var pool = PP.AV_POOL.f.concat(PP.AV_POOL.m), n = 0;
                var holder = new cc.Node();
                self.addChild(holder);
                var tick = function () {
                    if (!holder.getParent()) return;
                    t += 0.06;
                    if (t >= dur) {
                        sv.setAvatar(finalKey);
                        sv.avatar.setOpacity(255);
                        sv.setName(finalName);
                        holder.removeFromParent(true);
                        ring.stopAllActions();
                        ring.runAction(cc.sequence(cc.fadeOut(0.3), cc.removeSelf()));
                        PP.fx.shock(self._fx, sv.ax, sv.ay, 3, 0.55);
                        PP.fx.stars(self._fx, sv.ax, sv.ay, 4, 7, 46, 0, 0.55);
                        if (sv.avatar) self._ppPop(sv.avatar);
                        self._emoBot(i, 'hello', 0.6);
                        done();
                        return;
                    }
                    // mat quay nhu vong slot: doi mat + nay doc, hoi mo (mockup: mat nhoe)
                    sv.setAvatar(pool[(n++ * 7 + i * 5) % pool.length]);
                    sv.avatar.setOpacity(150);
                    holder.runAction(cc.sequence(cc.delayTime(0.06), cc.callFunc(tick)));
                };
                holder.runAction(cc.sequence(cc.delayTime(0.06), cc.callFunc(tick)));
            })(seats[q]);
        }
    };

    /** Bang "HAND n OF 4" Codex (t_hands) - n ngoai 1..4 thi bang chu tren cartouche. */
    M._ppHandPlaque = function (parent, txt, x, y, w) {
        var m = /HAND\s+(\d)\s+OF\s+4/.exec(txt || '');
        if (m && TonkUi.IMG['pp_hand_' + m[1]]) return putW(parent, 'pp_hand_' + m[1], x, y, w, 2);
        var t = PP.title(parent, txt, x, y);
        return t;
    };

    /** The "HAND n OF 4" ben trai (pill + chu): an luc bang to dang bay / luc lat bai (mockup pp_showdown). */
    M._ppHandPill = function (on) {
        if (this._tgHandLbl) this._tgHandLbl.setVisible(on);
    };

    /** Bang to bay ve nhan "HAND n OF 4" cot trai roi tan. */
    M._ppFlyToHand = function (node, cb) {
        var lb = this._tgHandLbl, self = this;
        var lp = (lb && this._tgPosIn) ? this._tgPosIn(lb) : null;
        var out = lp ? cc.spawn(cc.moveTo(0.45, lp.x, lp.y).easing(cc.easeSineIn()), cc.scaleTo(0.45, 0.3), cc.fadeTo(0.45, 60))
                     : cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
        node.runAction(cc.sequence(out, cc.callFunc(function () {
            node.removeFromParent(true);
            self._ppHandPill(true);
            if (lb) self._tgPopIn(lb);
            if (cb) cb();
        })));
    };

    /**
     * START! (mockup pp_start): mat troi + chu START! dap xuong giua, tia vang xoay sau, bang "HAND 1 OF 4" to ben duoi;
     * giu ~1 s roi chu tan, bang bay ve nhan trai.
     */
    M._tgStartTitle = function (cb) {
        var self = this, ox = this._ppX(0), st = S.start;
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_HUD - 1);
        var bx = st.title[0] + ox, by = st.title[1];
        var rays = PP.fx.burst(root, bx, by + 20, 0, 1.0, 0.1);
        var title = putW(root, TonkUi.IMG.pp_t_start ? 'pp_t_start' : 'pp_ui_crack_title', bx, by, st.title[2], 2);
        var k0 = title.getScale();
        title.setScale(k0 * 1.8);
        title.setOpacity(0);
        // 03/11 toi (anh: "icon start rat to dau van ... hien ca start ca hand 1/4"): START! nho lai (420 -> st.title[2]),
        // dap xuong, giu st.hold s roi phong nhe + tan; XONG moi toi bang "HAND 1 OF 4" giong van 2..4 (_tgHandIntro)
        title.runAction(cc.sequence(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.3, k0).easing(cc.easeBackOut())),
                                    cc.delayTime(st.hold), cc.scaleTo(0.25, k0 * 1.15)));
        PP.fx.shock(root, bx, by, 3, 1.8, 0.26);
        PP.fx.stars(root, bx, by, 4, 10, 170, 0.26, 1);
        var row = this._infoRows()[0];
        this._ppHandPill(false);
        root.runAction(cc.sequence(cc.delayTime(0.3 + st.hold), cc.fadeOut(0.25), cc.removeSelf()));
        rays.runAction(cc.sequence(cc.delayTime(0.2 + st.hold), cc.fadeOut(0.3)));
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._tgHandIntro(row.k + ' ' + row.v, cb);
        }, 0.45 + st.hold);
    };

    /** Van 2..4: chi bang "HAND n OF 4" to giua ban roi bay ve nhan trai. */
    M._tgHandIntro = function (txt, cb) {
        var ox = this._ppX(0), st = S.start;
        snd('shuffle');     // xao bai trong luc bang "HAND n OF 4" (chia chay SAU bang do)
        this._ppHandPill(false);
        var plate = new cc.Node();
        plate.setCascadeOpacityEnabled(true);
        plate.setPosition(st.handOnly[0] + ox, st.handOnly[1]);
        this.addChild(plate, CardTable.Z_HUD - 1);
        this._ppHandPlaque(plate, txt, 0, 0, st.handOnly[2]);
        PP.fx.sweep(plate, 0, 0, st.handOnly[2] * 0.8, 60, 5, 0.35);
        plate.setScale(0.2);
        plate.setOpacity(0);
        var self = this;
        plate.runAction(cc.sequence(cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
            cc.delayTime(1.0), cc.callFunc(function () { if (self.getParent()) self._ppFlyToHand(plate, cb); })));
    };

    /** Thu tu chia cua la (s, r, k) - giong vong lap cua _deal (hang -> la -> ghe). */
    M._ppDealIdx = function (s, r, k) {
        return ((r === 0) ? k : (r === 1 ? 3 + k : 8 + k)) * this.nP + s;
    };

    /**
     * Chong bai that: moi la up tai `where` ('find' | 'deal'), la thu i nho len S.deal.pileH diem (do day chong), z cao
     * cho la chia truoc nam tren (la i = 0 chia dau tien = DINH chong). `dur` > 0 = truot toi. Co la = S.deal.pileS.
     */
    M._ppPile = function (where, dur) {
        var c = (where === 'find') ? S.find.deck : S.deal.deck, x0 = this._ppX(c[0]), y0 = c[1] - 4;
        var total = 13 * this.nP, s, r, k;
        this._ppPileAt = where;
        if (!this.sp) return;
        for (s = 0; s < this.nP; s++) {
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = this.sp[s] && this.sp[s][r][k];
                    if (!sp) continue;
                    var i = this._ppDealIdx(s, r, k), h = (total - 1 - i) * S.deal.pileH;
                    sp.setVisible(true);
                    sp.setRotation(0);
                    sp.setScale(S.deal.pileS);
                    sp.setLocalZOrder(100 + total - i);
                    if (dur > 0) sp.moveTo(x0 + ((i & 1) ? 0.25 : -0.25), y0 + h, dur);
                    else sp.setPosition(x0 + ((i & 1) ? 0.25 : -0.25), y0 + h);
                }
            }
        }
    };

    /** Chia (mockup pp_deal): chong bai giua ban + "DEALING...", vet sang theo la bay. Tat khi chia xong. */
    M._ppDealFx = function (on) {
        if (this._ppDealNode) { this._ppDealNode.removeFromParent(true); this._ppDealNode = null; }
        if (!on) return;
        var ox = this._ppX(0), host = new cc.Node();
        host.setCascadeOpacityEnabled(true);
        this.addChild(host, 9);
        this._ppDealNode = host;
        var tx = put(host, 'pp_ui_deal_text', S.deal.text[0] + ox, S.deal.text[1], 2);
        tx.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 150), cc.fadeTo(0.5, 255))));
        var tr = put(host, 'pp_ui_deal_trail', S.deal.trail[0] + ox, S.deal.trail[1], 0);
        tr.setOpacity(0);
        tr.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.12, 220), cc.fadeOut(0.3), cc.delayTime(0.25))));
        var self = this;
        host.runAction(cc.sequence(cc.delayTime(13 * this.nP * 0.045 + 0.3), cc.callFunc(function () {
            if (self._ppDealNode === host) self._ppDealNode = null;
            host.runAction(cc.sequence(cc.fadeOut(0.25), cc.removeSelf()));
        })));
    };

    /* == lat bai =========================================================== */

    /** Vi tri la luc lat bai ('show') / tong ket SCOOP ('sum'). */
    M._ppShowPos = function (s, r, k) {
        var side = this._ppSide(s), cap = PusoyTable.CAP[r], p;
        if (this._ppMode === 'sum') {
            if (s === 0) {
                var sc = S.scoop;
                p = cc.p(this._ppX(sc.x) + (k - (cap - 1) / 2) * sc.step[r], sc.y[r]);
                p.rot = 0; p.S = sc.S[r];
                return p;
            }
            // doi thu ve lai chong kim tu thap canh avatar, ngua mat (mockup pp_scoop)
            var g = this.geo[s];
            var w = g.cardW + (cap - 1) * g.step;
            p = cc.p(g.bx - w / 2 + g.cardW / 2 + k * g.step, g.by + (1 - r) * g.rowH);
            p.rot = 0; p.S = g.S;
            return p;
        }
        var c = S.show[side];
        var dy = (r === 0) ? c.dyF : (r === 2 ? c.dyB : 0);
        p = cc.p(this._ppX(c.x, c.ax) + (k - (cap - 1) / 2) * c.step, c.y + dy);
        p.rot = 0; p.S = c.S;
        return p;
    };

    M._ppSprite = function (s, r, k) {
        return (s === 0) ? this.map[this.rows[r][k]] : this.sp[s][r][k];
    };

    /** Mo man lat: moi cum bay ra cho lat va NGUA ca 3 hang, dong ho / nut man cho an, nhan giua ban. */
    M._ppEnterShow = function () {
        var s, r, k, self = this;
        this._ppMode = 'show';
        for (var fq = 0; fq < 3; fq++) {
            (function (d) { self.scheduleOnce(function () { snd('flip'); }, d); })(0.2 + fq * 0.1);
        }
        // HAND n OF 4 goc tren trai (03/11 chieu) khong dung cum bai nao -> giu khi lat bai
        if (this._waitUi) this._waitUi(false);
        if (this._mkSp) for (r = 0; r < this._mkSp.length; r++) this._mkSp[r].setVisible(false);
        for (s = 0; s < (this._ppReady || []).length; s++) if (this._ppReady[s]) this._ppReady[s].setVisible(false);
        for (s = 0; s < this.nP; s++) {
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = this._ppSprite(s, r, k);
                    if (!sp) continue;
                    sp.setLocalZOrder(10 + r * 10 + k);
                    this._flyTo(sp, this._ppShowPos(s, r, k), 0.35);
                }
            }
        }
        // mockup pp_showdown: ca 3 hang cua bot NGUA ngay khi bay ra cum (nhan giua ban + huy hieu van theo tung hang);
        // ghe xep loi da ngua tu CRACK
        var KEY = ['front', 'middle', 'back'];
        for (s = 1; s < this.nP; s++) {
            var set = this.state.setting && this.state.setting[s];
            if (!set || (this.state.fouled && this.state.fouled[s])) continue;
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    if (!this.sp[s][r][k]) continue;
                    (function (c, id, d) {
                        c.setCard(id, false);
                        c.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () { c.flip(true); })));
                    })(this.sp[s][r][k], set[KEY[r]][k], 0.2 + r * 0.1 + k * 0.03);
                }
            }
        }
    };

    /**
     * Lat bai. Co bot XEP LOI thi truoc het CRACK ngay tai chong bai canh avatar (mockup pp_crack: bai ngua xam, chu
     * CRACK!, bang FOUL, vien "-xx"), nghi ~1,7 s roi moi bay ra man lat (chu CRACK di theo cum).
     */
    M._reveal = function () {
        if (this.phase === 'REVEAL' || this._gone || this._ppCrackWait) return;
        var self = this, s, foul = [];
        for (s = 1; s < this.nP; s++) if (this.state.fouled && this.state.fouled[s]) foul.push(s);
        if (foul.length && !this._ppCrackDone) {
            this._ppCrackDone = true;
            this._ppCrackWait = true;
            this._ppCrackAt(foul);
            this.scheduleOnce(function () {
                self._ppCrackWait = false;
                if (!self.getParent()) return;
                self._ppEnterShow();
                self._pt_reveal();
            }, 1.7);
            return;
        }
        this._ppEnterShow();
        this._pt_reveal();
    };

    /** CRACK tai chong bai canh avatar cua tung ghe xep loi (truoc man lat). */
    M._ppCrackAt = function (seats) {
        var KEY = ['front', 'middle', 'back'], i, r, k, C = S.crack, net = null;
        snd('lose');
        duck(1700);
        this._ppCrack = [];
        if (!this._ppPills) this._ppPills = [];
        for (i = 0; i < (this._ppReady || []).length; i++) if (this._ppReady[i]) this._ppReady[i].setVisible(false);
        for (i = 0; i < (this._stamps || []).length; i++) if (this._stamps[i].getParent()) this._stamps[i].setVisible(false);
        // tien that cua van (chua co this.res) - scoreHand chi doc setting, goi truoc khong doi ket qua
        try { net = this.state.scoreHand().net; } catch (e) { net = null; }
        for (i = 0; i < seats.length; i++) {
            var s = seats[i], set = this.state.setting[s], g = this.geo[s];
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = this.sp[s][r][k];
                    if (!sp) continue;
                    sp.setCard(set[KEY[r]][k], false);
                    sp.flip(true);
                    if (sp.setShade) sp.setShade(PusoyTable.FOUL_SHADE);
                }
            }
            var side = this._ppSide(s), mir = (side === 'right') ? -1 : (side === 'top' ? 0 : 1);
            var nd = new cc.Node();
            nd.setCascadeOpacityEnabled(true);
            nd.setPosition(g.bx + C.at[0] * mir, g.by + C.at[1]);
            this._fx.addChild(nd, 30);
            putW(nd, 'pp_ui_crack_title', 0, 0, C.title[2], 2);
            putW(nd, 'pp_ui_crack_foul', C.foulO[0] * (mir || 1), C.foulO[1], 137.2, 1);
            this._ppPop(nd, 1);
            PP.fx.lines(this._fx, nd.getPositionX(), nd.getPositionY(), 31, 1.2, 0.05);
            PP.fx.puffs(this._fx, nd.getPositionX(), nd.getPositionY(), 31, 6, 60, 0.05, 0.8);
            PP.fx.shake(nd, 6, 0.3);
            this._ppCrack[s] = nd;
            var sv = this._seat[s];
            var loss = net ? net[s] * this.unit : -(this.nP - 1) * this.unit;
            var pl = new cc.Node();
            pl.setCascadeOpacityEnabled(true);
            pl.setPosition(sv.ax + C.pill[0] * (mir || 1), sv.ay + C.pill[1]);
            this.addChild(pl, 49);
            put(pl, 'pp_ui_crack_pill', 0, 0, 0);
            var pt = T('' + loss, C.pillTxt, { color: WHITE, shadowColor: cc.color(90, 10, 10) });
            pt.setPosition(0, 0.5);
            pl.addChild(pt, 1);
            this._ppPop(pl, 1);
            this._ppPills.push(pl);
        }
    };

    /**
     * Nhan hang dang so giua ban. 03/11 chieu (anh: "Tag front, middle, back giua ban luc so bai thiet ke khac vi slot
     * dang trong giong slot bo"): cuon giay coi + kim tu thap 3 bac sang dung bac dang so (Codex row_tag, chu ve san),
     * khong con bang lapis dau sen nhu huy hieu ten bo.
     */
    M._ppTierLabel = function (c) {
        var KEY = ['pp_tb_row_front', 'pp_tb_row_middle', 'pp_tb_row_back'];
        if (!this._ppLbl) {
            var nd = new cc.Node();
            nd.setCascadeOpacityEnabled(true);
            nd.setPosition(this._ppX(S.label[0]), S.label[1]);
            this.addChild(nd, 48);
            this._ppLbl = nd;
        }
        if (c < 0) { this._ppLbl.setVisible(false); return; }
        this._ppLbl.removeAllChildren(true);
        put(this._ppLbl, KEY[c], 0, 0, 0);
        this._ppLbl.tier = c;
        this._ppLbl.setVisible(true);
        this._ppPop(this._ppLbl, 1);
    };

    /** Hang `c` SANG (cac hang kia xam nhat nhu mockup), hang dang so de len tren; c < 0 = tra lai. */
    M._dimTier = function (c) {
        var s, r, k;
        this._ppTierLabel(c);
        for (s = 0; s < this.nP; s++) {
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = this._ppSprite(s, r, k);
                    if (!sp || !sp.setShade) continue;
                    if (this.res && this.res.fouled[s]) { sp.setShade(PusoyTable.FOUL_SHADE); continue; }
                    sp.setShade((c >= 0 && r !== c) ? S.dim : null);
                    sp.setLocalZOrder((c >= 0 && r === c) ? 40 + k : 10 + r * 10 + k);
                }
            }
        }
    };

    /** Lat bai Pharaoh: khong nang hang (mockup) - chi dua la ve dung o lat / tong ket. */
    M._liftTier = function (s) {
        var r, k;
        for (r = 0; r < 3; r++) {
            for (k = 0; k < PusoyTable.CAP[r]; k++) {
                var sp = this._ppSprite(s, r, k);
                if (sp) this._flyTo(sp, this._slotPos(s, r, k), 0.2);
            }
        }
    };

    /** Lat tang `c` cua MOT ghe: bot lat la, huy hieu ten bo tren cum (mockup), ROYAL FLUSH! thi bung chu to. */
    M._revealSeatTier = function (s, c) {
        var self = this, KEY = ['front', 'middle', 'back'];
        if (this.res.fouled[s]) { this._running[s] += -(this.nP - 1) * this.unit; return; }
        var row = this.state.setting[s][KEY[c]];   // bai bot da ngua tu _ppEnterShow
        var sc = (c === 0) ? PokerEval.score3(row, this.rules.frontAllowsStraight) : PokerEval.score5(row);
        var cat = PP.handCat(sc);
        if (this._hnSp[s]) this._hnSp[s].runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        var side = this._ppSide(s), cs = S.show[side];
        var bd = PP.img('pp_bd_' + cat), a = TonkUi.IMG['pp_bd_' + cat];
        var k0 = bd.getScale() * S.badgeH / (a.h * PX);
        bd.setPosition(this._ppX(cs.x, cs.ax), Math.min(cs.y + cs.bdy, this.H - 20));
        this._fx.addChild(bd, 10 + c);
        this._hnSp[s] = bd;
        bd.setScale(k0 * 2.4);
        bd.setOpacity(0);
        bd.runAction(cc.sequence(cc.delayTime(0.3), cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.3, k0).easing(cc.easeBackOut()))));
        this.scheduleOnce(function () { snd('flip'); }, 0.3);
        if (cat >= 6) PP.fx.stars(this._fx, bd.getPositionX(), bd.getPositionY(), 12, 8, 70, 0.45, 0.6);
        if (cat === 9 && !this._ppRoyal) {
            this._ppRoyal = true;
            duck(2300);
            this.scheduleOnce(function () { snd('fanfare', 0); }, 0.6);
            this.scheduleOnce(function () { if (self.getParent()) self._ppSplash('pp_t_royal', 380, null); }, 0.5);
        }
        var units = this.res.chi[c][s];
        this._running[s] += units * this.unit;
    };

    /** Chu to giua ban (ROYAL FLUSH! / YOU WON!) + tia xoay + sao, giu ~1,2 s roi tan, goi cb. */
    M._ppSplash = function (key, w, cb) {
        var root = new cc.Node(), cx = this.W / 2, cy = this.H / 2 + 20;
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_POPUP - 2);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), this.W, this.H);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.2, 120));
        root.addChild(dim, 0);
        PP.fx.burst(root, cx, cy, 1, 1.3, 0);
        var t = putW(root, TonkUi.IMG[key] ? key : 'pp_ui_crack_title', cx, cy, w, 3);
        var k0 = t.getScale();
        t.setScale(k0 * 2.6);
        t.setOpacity(0);
        t.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.34, k0).easing(cc.easeBackOut())));
        PP.fx.shock(root, cx, cy, 2, 2.4, 0.3);
        PP.fx.stars(root, cx, cy, 4, 14, 240, 0.3, 1.1);
        PP.fx.twinkle(root, cx, cy, w, 120, 4, 0.12, 1.3, 0.8, 0.4);
        root.runAction(cc.sequence(cc.delayTime(1.5), cc.fadeOut(0.3), cc.callFunc(function () {
            root.removeFromParent(true);
            if (cb) cb();
        })));
    };

    M._hideHandNames = function () {
        for (var s = 0; s < (this._hnSp || []).length; s++) {
            var hn = this._hnSp[s];
            if (!hn) continue;
            this._hnSp[s] = null;
            if (hn.getParent()) hn.runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        }
    };

    /** Dia diem +/- canh avatar (vang = duong / hoa, do = am), dap vao nhu mockup. */
    M._showTotal = function (s, total) {
        if (!this._ppDisc) this._ppDisc = [];
        if (this._ppDisc[s]) { this._ppDisc[s].removeFromParent(true); this._ppDisc[s] = null; }
        var sv = this._seat[s], side = this._ppSide(s), o = S.disc[side];
        var neg = total < 0, nd = new cc.Node();
        nd.setCascadeOpacityEnabled(true);
        nd.setPosition(sv.ax + o[0], sv.ay + o[1]);
        this.addChild(nd, 49);
        var dk = neg ? 'pp_ui_disc_red' : 'pp_ui_disc_gold';
        putW(nd, dk, 0, 0, S.discD, 0);
        var t = T((total > 0 ? '+' : '') + total, S.discTxt, neg ? { color: WHITE, shadowColor: cc.color(90, 10, 10) }
                                                                  : { color: INK, shadow: false });
        var tw = t.getContentSize().width;
        if (tw > S.discD - 8) t.setScale((S.discD - 8) / tw);
        t.setPosition(0, 1);
        nd.addChild(t, 1);
        this._ppDisc[s] = nd;
        nd.setScale(2.6);
        nd.runAction(cc.sequence(cc.scaleTo(0.16, 0.88).easing(cc.easeIn(2.4)), cc.scaleTo(0.09, 1.12), cc.scaleTo(0.08, 1)));
        if (sv._avS === undefined) sv._avS = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(sv._avS);
        sv.avatar.runAction(cc.sequence(cc.delayTime(0.16), cc.scaleTo(0.07, sv._avS * 1.12), cc.scaleTo(0.12, sv._avS)));
    };

    M._hideTotals = function () {
        for (var s = 0; s < (this._ppDisc || []).length; s++) {
            var d = this._ppDisc[s];
            if (d && d.getParent()) d.runAction(cc.sequence(cc.fadeOut(0.15), cc.removeSelf()));
            this._ppDisc[s] = null;
        }
    };

    /**
     * Ghe XEP LOI (mockup pp_crack): bai ngua toi xam ngay tai chong bai, chu CRACK! nut vo de len, bang do "FOUL - ROWS
     * IN THE WRONG ORDER" ben duoi, vien do "-xx" canh avatar.
     */
    M._foulShow = function () {
        var s, r, k;
        this._foulTag = [];
        for (s = 0; s < this.nP; s++) {
            if (!this.res.fouled[s]) continue;
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = this._ppSprite(s, r, k);
                    if (sp && sp.setShade) sp.setShade(PusoyTable.FOUL_SHADE);
                }
            }
            if (s === 0) { this._foulTag[s] = true; continue; }
            var nd = this._ppCrack && this._ppCrack[s];
            if (!nd) continue;
            var cs = S.show[this._ppSide(s)];
            nd.runAction(cc.moveTo(0.35, this._ppX(cs.x, cs.ax) + S.crack.show[0], cs.y + S.crack.show[1]).easing(cc.easeSineInOut()));
            this._foulTag[s] = nd;
        }
        var pills = this._ppPills || [];
        for (var q = 0; q < pills.length; q++) {
            if (pills[q].getParent()) pills[q].runAction(cc.sequence(cc.delayTime(1.2), cc.fadeOut(0.3), cc.removeSelf()));
        }
    };

    /** Bai minh XEP LOI luc het gio / bam READY (man cho): toi xam + CRACK! + bang do ngay tren kim tu thap nho. */
    M._stampFoul = function (s) {
        var g = this.geo[s], r, k;
        snd('lose');
        duck(2000);
        for (r = 0; r < 3; r++) {
            for (k = 0; k < PusoyTable.CAP[r]; k++) {
                var sp = this._ppSprite(s, r, k);
                if (sp && sp.setShade) sp.setShade(PusoyTable.FOUL_SHADE);
            }
        }
        var nd = new cc.Node();
        nd.setCascadeOpacityEnabled(true);
        nd.setPosition(g.bx, g.by);
        this._fx.addChild(nd, 6);
        putW(nd, 'pp_ui_crack_title', 0, 4, S.crack.mine[2], 2);
        putW(nd, 'pp_ui_crack_foul', 0, -44, 120, 1);
        this._ppPop(nd, 1);
        PP.fx.puffs(this._fx, g.bx, g.by, 7, 6, 50, 0.05, 0.7);
        this._foulEarly = true;
    };

    /* == ket van =========================================================== */

    M._finish = function () {
        if (this._done) return;
        this._done = true;
        var self = this, s;
        this.refreshCoins();
        this._hideHandNames();
        this._ppTierLabel(-1);
        this._ppHandPill(true);
        for (s = 0; s < this.nP; s++) this._seat[s].setChips(TgKit.gold(this._matchGold(s)));
        var open = function () {
            if (!self.getParent()) return;
            if (self.scene.session.hands % PusoyDefs.HANDS_PER_MATCH === 0) { self._onNext(); return; }
            self._ppResult();
        };
        var net = this.res.net[0];
        if (!this.res.fouled[0] && this.res.scoop[0] > 0) this._ppScoop(open);
        else if (net > 0 && !this.res.fouled[0]) this._endFx(true, open);
        else this._endFx(false, open);
    };

    /** Thang van (khong scoop): chu YOU WON! + tia; thua / hoa: nghi mot nhip. */
    M._endFx = function (win, cb) {
        var self = this;
        // thang van: tieng thang; thua (am xu hoac xep loi): tieng thua; hoa: im
        if (win) { snd('win'); duck(2500); }
        else if (this.res && (this.res.fouled[0] || this.res.net[0] < 0)) { snd('lose'); duck(2500); }
        if (win) { this._ppSplash('pp_t_youwon', 360, cb); return; }
        this.scheduleOnce(function () { if (self.getParent() && cb) cb(); }, 0.5);
    };

    /**
     * SCOOP (mockup pp_scoop): ba hang cua minh to ra giua ban tren quang sang + dau dung, chu SCOOP! canh vang, bang ten
     * "YOU WIN ALL THREE ROWS VS ...", xu vang bay tu doi thu bi quet vao dia to canh avatar minh.
     */
    M._ppScoop = function (cb) {
        var self = this, r, k, s, sc = S.scoop, ox = this._ppX(0);
        duck(3500);
        this.scheduleOnce(function () { snd('fanfare', 0); }, 0.2);     // dung nhip chu SCOOP! dap xuong
        this._hideTotals();
        this._dimTier(-1);
        this._ppMode = 'sum';
        this._ppHandPill(true);
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, 47);
        this._ppSum = root;
        var glow = put(root, 'pp_ui_scoop_glow', sc.glow[0] + ox, sc.glow[1], 0);
        glow.setOpacity(0);
        glow.runAction(cc.fadeIn(0.4));
        for (s = 0; s < this.nP; s++) {
            for (r = 0; r < 3; r++) {
                for (k = 0; k < PusoyTable.CAP[r]; k++) {
                    var sp = this._ppSprite(s, r, k);
                    if (!sp) continue;
                    sp.setLocalZOrder(s === 0 ? 60 + r * 10 + k : 10 + r * 10 + k);
                    this._flyTo(sp, this._ppShowPos(s, r, k), 0.4);
                }
            }
        }
        // dau dung cuoi moi hang
        for (r = 0; r < 3; r++) {
            var cap = PusoyTable.CAP[r];
            var rx = sc.x + ((cap - 1) / 2) * sc.step[r] + sc.ok + 80 * sc.S[r] / 2;
            var ok = PP.img('pp_tb_ok');
            ok.setScale(ok.getScale() * sc.okD / 38.8);
            ok.setPosition(rx + ox, sc.y[r]);
            this.addChild(ok, 70);
            ok.setVisible(false);
            (function (o, d) {
                o.runAction(cc.sequence(cc.delayTime(d), cc.show()));
                self.scheduleOnce(function () { if (o.getParent()) self._ppPop(o); }, d);
            })(ok, 0.5 + r * 0.12);
            if (!this._ppSumNodes) this._ppSumNodes = [];
            this._ppSumNodes.push(ok);
        }
        // chu SCOOP! + bang ten doi thu bi quet
        var vs = [];
        for (var d = 0; d < this.res.detail.length; d++) {
            var de = this.res.detail[d];
            if (de.a === 0 && de.rows[0] > 0 && de.rows[1] > 0 && de.rows[2] > 0) vs.push(de.b);
        }
        var title = putW(root, TonkUi.IMG.pp_t_scoop ? 'pp_t_scoop' : 'pp_ui_crack_title', sc.title[0] + ox, sc.title[1], sc.title[2], 5);
        var k0 = title.getScale();
        title.setScale(k0 * 2.6);
        title.setOpacity(0);
        title.runAction(cc.sequence(cc.delayTime(0.25), cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.34, k0).easing(cc.easeBackOut()))));
        PP.fx.burst(root, sc.title[0] + ox, sc.title[1], 1, 1.1, 0.3);
        PP.fx.stars(root, sc.title[0] + ox, sc.title[1], 6, 12, 200, 0.55, 1);
        var who = (vs.length >= this.nP - 1 && this.nP > 2) ? 'EVERYONE' : vs.map(function (q) { return self.names[q]; }).join(' & ');
        var bn = new cc.Node();
        bn.setCascadeOpacityEnabled(true);
        bn.setPosition(sc.banner[0] + ox, sc.banner[1]);
        root.addChild(bn, 4);
        put(bn, 'pp_ui_scoop_banner', 0, 0, 0);
        var bt = T('YOU WIN ALL THREE ROWS VS ' + who, sc.bannerTxt[2], { color: GOLD_TXT, shadowColor: SH_BLUE });
        var bw = bt.getContentSize().width;
        if (bw > 400) bt.setScale(400 / bw);
        bt.setPosition(sc.bannerTxt[0] - sc.banner[0], sc.bannerTxt[1] - sc.banner[1]);
        bn.addChild(bt, 1);
        bn.setScale(0.2);
        bn.setOpacity(0);
        bn.runAction(cc.sequence(cc.delayTime(0.55), cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.28, sc.bannerK).easing(cc.easeBackOut()))));
        // dia to canh avatar minh + xu bay tu doi thu
        var won = this.res.net[0] * this.unit;
        var dn = new cc.Node();
        dn.setCascadeOpacityEnabled(true);
        dn.setPosition(sc.disc[0] + ox, sc.disc[1]);
        root.addChild(dn, 6);
        put(dn, 'pp_ui_win_pill', 0, 0, 0);
        var dt = T((won > 0 ? '+' : '') + won, sc.discTxt[2], { color: GOLD_TXT, shadowColor: cc.color(30, 16, 0), outline: cc.color(60, 30, 0), outlineW: 1.6 });
        dt.setPosition(sc.discTxt[0] - sc.disc[0], sc.discTxt[1] - sc.disc[1]);
        var dw = dt.getContentSize().width;
        if (dw > sc.discW) dt.setScale(sc.discW / dw);
        dn.addChild(dt, 1);
        dn.setScale(0.2);
        dn.setOpacity(0);
        dn.runAction(cc.sequence(cc.delayTime(1.0), cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.3, 1).easing(cc.easeBackOut()))));
        for (var v = 0; v < vs.length; v++) this._ppCoinTrail(this._seat[vs[v]], sc.disc[0] + ox, sc.disc[1], 0.6 + v * 0.2, this._ppSide(vs[v]));
        this._ppScoopCount(root, dn, dt, won, sc.disc[0] + ox, sc.disc[1]);
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            if (cb) cb();
        }, 3.0);
    };

    /**
     * SCOOP: so tien tren dia DEM LEN tu +0 khi dong xu dau toi dia (0,6 + coinT) - moi nhip nay dia + tieng xu; dem xong
     * dia BUNG (to -> vua) + vong song + sao + quang vang tho sau dia + tia xoay (03/11 khuya, anh: "phan nhan tien scoops:
     * dong tien chay vao cung hieu ung tien tang len cho wow hon").
     */
    M._ppScoopCount = function (root, dn, dt, won, x, y) {
        var sc = S.scoop, t0 = 0.6 + sc.coinT, dur = 1.2, n = 24, acts = [], i;
        var set = function (v) {
            dt.setString((v > 0 ? '+' : '') + v);
            var w = dt.getContentSize().width;
            dt.setScale(w > sc.discW ? sc.discW / w : 1);
        };
        if (won <= 0) return;
        set(0);
        var gl = PP.fx.additive(PP.img('pp_fx_orb')), gb = gl.getScale() * 150 / (PP.IMG.pp_fx_orb.w * PX);
        gl.setPosition(x, y);
        gl.setScale(gb * 0.3);
        gl.setOpacity(0);
        root.addChild(gl, 5);
        gl.runAction(cc.sequence(cc.delayTime(t0), cc.spawn(cc.fadeTo(0.25, 200), cc.scaleTo(0.3, gb).easing(cc.easeSineOut())),
            cc.callFunc(function () {
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 110).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.5, 220).easing(cc.easeSineInOut()))));
            })));
        acts.push(cc.delayTime(t0));
        for (i = 1; i <= n; i++) {
            (function (j) {
                var t = j / n;
                acts.push(cc.callFunc(function () {
                    set(j === n ? won : Math.round(won * (1 - (1 - t) * (1 - t))));
                    if (j % 3 === 0) {
                        snd('coin');
                        dn.runAction(cc.sequence(cc.scaleTo(0.05, 1.07), cc.scaleTo(0.08, 1)));
                    }
                }));
                acts.push(cc.delayTime(dur / n));
            })(i);
        }
        acts.push(cc.callFunc(function () {
            set(won);
            snd('coin');
            dn.stopAllActions();
            dn.setScale(1);
            dn.runAction(cc.sequence(cc.scaleTo(0.1, 1.28).easing(cc.easeSineOut()), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
            PP.fx.shock(root, x, y, 7, 0.75, 0);
            PP.fx.stars(root, x, y, 7, 12, 95, 0, 0.8);
            PP.fx.burst(root, x, y, 4, 0.5, 0);
        }));
        dt.runAction(cc.sequence(acts));
    };

    /**
     * Dong xu vang (ankh) CHAY LIEN TUC theo duong cong chu S tu doi thu bi quet toi dia to canh avatar minh, sao lap
     * lanh doc duong (mockup pp_scoop) - con chay toi khi bang ket van mo.
     */
    /** Sao nho loe roi tat tai `p` (xu cua dong tien cham dia). */
    function spark(host, p) {
        var st = PP.fx.additive(PP.img('pp_fx_star')), s0 = st.getScale() * (0.35 + Math.random() * 0.25);
        st.setPosition(p.x + (Math.random() - 0.5) * 30, p.y + (Math.random() - 0.5) * 16);
        st.setScale(s0 * 0.3);
        st.setRotation(Math.random() * 90);
        host.addChild(st, 2);
        st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.1, s0), cc.rotateBy(0.28, 80), cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.18))),
                                 cc.removeSelf()));
    }

    M._ppCoinTrail = function (sv, x, y, delay, side) {
        // 03/11 toi (anh: "effect tien bay ve hoi cham"): 1,5 s / dong xu -> S.scoop.coinT
        var host = new cc.Node(), n = 14, i, T0 = S.scoop.coinT;
        this.scheduleOnce(function () { snd('coin'); }, Math.max(0.01, delay));
        this.scheduleOnce(function () { snd('coin'); }, delay + T0);
        host.setCascadeOpacityEnabled(true);
        this._ppSum.addChild(host, 3);
        if (!this._ppStreams) this._ppStreams = [];
        this._ppStreams.push(host);
        var p0 = cc.p(sv.ax, sv.ay - (side === 'top' ? 50 : 60)), p3 = cc.p(x, y);
        var p1 = cc.p(p0.x + 0.2 * (p3.x - p0.x), p0.y - 120), p2 = cc.p(p3.x + 0.32 * (p0.x - p3.x), p3.y + 165);
        if (side === 'right') {
            // mockup pp_scoop (fit bezier theo dong xu ve): cung nong luot sau hang bai giua roi vong xuong dia ben trai
            p1 = cc.p(p0.x + 0.241 * (p3.x - p0.x), p0.y - 193);
            p2 = cc.p(p3.x + 0.035 * (p0.x - p3.x), p3.y + 260);
        }
        for (i = 0; i < n; i++) {
            (function (c, d, j) {
                var s0 = c.getScale() * (0.36 + (j % 3) * 0.08);
                c.setScale(s0);
                c.setPosition(p0);
                c.setOpacity(0);
                host.addChild(c, 1);
                c.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
                    c.setOpacity(255);
                    // 03/11 khuya (anh: "dong tien chay vao ... cho wow hon"): xu cham dia thi loe sao nho (xu chan).
                    // 04/11 (anh thu v11: "thay so chay nhung ko thay dong tien bay vao nhu truoc nua"): action vong lap
                    // phai TAO NGAY luc runAction - tao san tu dau roi hoan `d` giay moi chay thi JSB da nha native
                    // (memory jsb-node-chua-gan-qua-khung-bi-nha), xu dung im / vo hinh, khong bao loi; harness khong bat.
                    var loop = [cc.place(p0), cc.spawn(cc.bezierTo(T0, [p1, p2, p3]), cc.rotateBy(T0, 300))];
                    if (j % 2 === 0) loop.push(cc.callFunc(function () { spark(host, p3); }));
                    c.runAction(cc.repeatForever(cc.sequence(loop)));
                })));
            })(PP.img('pp_ui_coin'), delay + i * T0 / n, i);
        }
        var mid = cc.p((p0.x + p3.x) / 2, (p0.y + p3.y) / 2 + 40);
        PP.fx.twinkle(host, mid.x, mid.y, Math.abs(p0.x - p3.x) + 40, Math.abs(p0.y - p3.y) + 80, 2, 0.09, 0, 0.7, delay);
    };

    /** Don lop tong ket SCOOP / dia / CRACK truoc van moi. */
    M._ppClearEnd = function () {
        var i;
        if (this._ppSum) { this._ppSum.removeFromParent(true); this._ppSum = null; }
        for (i = 0; i < (this._ppSumNodes || []).length; i++) if (this._ppSumNodes[i].getParent()) this._ppSumNodes[i].removeFromParent(true);
        this._ppSumNodes = [];
        for (i = 0; i < (this._ppPills || []).length; i++) if (this._ppPills[i].getParent()) this._ppPills[i].removeFromParent(true);
        this._ppPills = [];
        this._hideTotals();
        if (this._ppLbl) this._ppLbl.setVisible(false);
        if (this._ppRes) { this._ppRes.close(); this._ppRes = null; }
        this._ppRoyal = false;
    };

    M._hideEndScrim = function () {
        if (this._ppRes) { this._ppRes.close(); this._ppRes = null; }
        this._pt_hideEndScrim();
    };

    M._newHand = (function (base) {
        return function (seed) {
            this._ppClearEnd();
            var out = base.call(this, seed);
            // 03/11 chieu (anh: "bo bai chia dau game to va xau"): bo anh chong bai ve san (to, lung khac lung dang
            // dung) - CHINH 52 la that (up, dung lung da chon) xep thanh chong nho giua ban, la chia truoc nam tren;
            // tim nguoi thi chong o cho mockup pp_finding, _deal truot ve giua roi chia, chong thap dan.
            this._ppPile(this._ppFind ? 'find' : 'deal', 0);
            return out;
        };
    })(M._newHand);

    /**
     * Bang ket van (mockup pp_result): cartouche "HAND n OF 4", xu ankh + "YOU WON +x COINS", 4 hang (minh vang tren cung,
     * doi thu theo diem), x2 COINS ngoc (video) + NEXT HAND (n) vang; thua / hoa thi chi NEXT HAND giua.
     */
    M._ppResult = function () {
        var self = this, R = S.res, i;
        for (i = 0; i < (this._ppStreams || []).length; i++) {
            var st = this._ppStreams[i];
            if (st.getParent()) st.runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
        }
        this._ppStreams = [];
        var row = this._infoRows()[0];
        var p = PP.popup(this, R.w, R.h, { cy: R.cy, title: row.k + ' ' + row.v, titleDY: R.titleDY, titleSize: R.titleSize });
        this._ppRes = p;
        var b = p.box;
        var won = this.res.net[0] * this.unit;
        var note, col;
        if (won > 0) { note = 'YOU WON  +' + won + ' COINS'; col = GOLD_TXT; }
        else if (won < 0) { note = 'YOU LOST  ' + won + ' COINS'; col = SALMON; }
        else { note = 'NO COINS CHANGED HANDS'; col = WHITE; }
        var nt = T(note, R.won[2], { serif: true, color: col, shadowColor: cc.color(20, 10, 0), ax: 0 });
        var nw = nt.getContentSize().width, maxW = R.w / 2 - R.won[0] - 30;
        if (nw > maxW) nt.setScale(maxW / nw);
        nt.setPosition(R.won[0], R.won[1]);
        b.addChild(nt, 3);
        putW(b, 'pp_ui_coin', R.coin[0], R.coin[1], 58.4, 3);
        // hang: minh tren cung, doi thu theo diem van giam dan
        var order = [];
        for (i = 1; i < this.nP; i++) order.push(i);
        var net = this.res.net;
        order.sort(function (a, c) { return (net[c] - net[a]) || (a - c); });
        order.unshift(0);
        // HIEN TUNG NGUOI (03/11 toi, anh: "them action hien tung nguoi de feeling tot hon"): moi hang mot node, truot vao
        // tu trai lan luot cach R.rowStep s, so diem dem tu 0 len. Khong fade (avatar TonkUi.icon cat tron).
        for (i = 0; i < order.length && i < 4; i++) {
            var s = order[i], ry = R.rows[i], key = 'pp_ui_res_row' + (i + 1), a = TonkUi.IMG[key];
            var rn = new cc.Node();
            b.addChild(rn, 1 + i);
            put(rn, key, R.rowX, 0, 1);
            var h = a.hole;
            avatar(rn, this._ppAvKey(s), R.rowX + h[0], h[1], h[2] + 2, 0);
            var nmc = (s === 0) ? CREAM : WHITE;
            var nm = T(s === 0 ? 'YOU' : (this.names[s] || ''), R.nameSize, { serif: true, color: nmc, shadowColor: cc.color(10, 8, 20), ax: 0 });
            nm.setPosition(R.name, 0.5);
            rn.addChild(nm, 10);
            var v = net[s] * this.unit;
            var vc = (v < 0) ? SALMON : (s === 0 ? CREAM : WHITE);
            var vt = T((v > 0 ? '+' : '') + v, R.valSize, { serif: true, color: vc, shadowColor: cc.color(10, 8, 20), ax: 1 });
            vt.setPosition(R.val, 0.5);
            rn.addChild(vt, 10);
            this._ppResRowIn(rn, vt, v, ry, R.rowD + i * R.rowStep);
        }
        // nut
        if (won > 0) {
            this._btnX2 = this._ppX2(b, R.teal[0], R.teal[1], R.teal[2], won);
            this._btnNext = PP.button(b, 'gold', 'NEXT HAND', R.gold[2], function () { self._onNext(); }, { size: 18.7 });
            this._btnNext.setPosition(R.gold[0], R.gold[1]);
        } else {
            this._btnNext = PP.button(b, 'gold', 'NEXT HAND', R.one[2], function () { self._onNext(); }, { size: 18.7 });
            this._btnNext.setPosition(R.one[0], R.one[1]);
        }
        this._endCountdown('NEXT HAND');
    };

    /** Mot hang bang ket van truot vao sau `d` giay (tu trai, nay nhe), so `vt` dem 0 -> v trong 0,4 s. */
    M._ppResRowIn = function (rn, vt, v, ry, d) {
        rn.setPosition(-46, ry);
        rn.setVisible(false);
        rn.runAction(cc.sequence(cc.delayTime(d), cc.show(),
                                 cc.spawn(cc.moveTo(0.26, 0, ry).easing(cc.easeBackOut()),
                                          cc.sequence(cc.scaleTo(0.13, 1.04), cc.scaleTo(0.13, 1)))));
        if (!v) return;
        var t = -d - 0.08;
        vt.setString('0');
        var tick = function (dt) {
            t += dt;
            var q = Math.max(0, Math.min(1, t / 0.4)), n = Math.round(v * q);
            vt.setString((n > 0 ? '+' : '') + n);
            if (q >= 1) rn.unschedule(tick);
        };
        rn.schedule(tick, 0);
    };

    /** Nut x2 COINS (ngoc + huy hieu video) - cung luong PusoyTable._endX2. */
    M._ppX2 = function (parent, x, y, w, amount) {
        var self = this, claimed = false, busy = false, R2 = S.res;
        var btn = PP.button(parent, 'teal', 'x2 COINS', w, function () {
            if (claimed || busy || self._left2) return;
            busy = true;
            self._x2Busy = true;
            fitX2('LOADING');
            CardAds.reward('pusoy_x2', function (ok) {
                busy = false;
                if (!self.getParent()) {
                    if (ok) { CardProfile.addCoins(amount); CardProfile.flush(); }
                    return;
                }
                if (!ok) { self._x2Busy = false; fitX2('NO VIDEO'); return; }
                claimed = true;
                CardProfile.addCoins(amount);
                fitX2('+' + amount);
                btn.setEnabled(false);
                var wp = btn.getParent().convertToWorldSpace(btn.getPosition());
                var lp = self.convertToNodeSpace(wp);
                self._flyCoins(lp.x, lp.y, Math.min(10, 4 + Math.round(amount / 40)), function () { self.refreshCoins(); });
                self._x2Busy = false;
                self.toastY = PusoyTable.X2_NOTE_Y;
                self._toast('x2 SUCCESS  +' + amount + ' COINS');
                self.scheduleOnce(function () { if (self.getParent()) self._onNext(); }, PusoyTable.X2_NOTE_HOLD);
            });
        }, { size: R2.x2Size, tx: R2.x2Tx });
        // 03/11 toi (anh: "icon video bi de vao text"): huy hieu video chiem ~65 diem trai nut -> chu dat giua PHAN CON LAI
        // (tx), dai qua R2.x2W thi thu nho
        var fitX2 = function (str) {
            btn.setLabel(str);
            var lw = btn.lb.getContentSize().width;
            btn.lb.setScale(lw > R2.x2W ? R2.x2W / lw : 1);
        };
        fitX2('x2 COINS');
        btn.setPosition(x, y);
        return btn;
    };

    /**
     * Xu bay ve vi trong ban (x2 COINS...): PusoyPharaoh.flyCoins (03/11 khuya: xu Codex to, xoay, nhieu, bay vong; tieng
     * 'coin' luc bung + moi lan cham vi) - vi (_coinBump) nay theo tung xu.
     */
    M._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        PP.flyCoins(this, fromX, fromY, count, this._coinXY, onLand, function () {
            var n = self._coinBump || self._coinPlate;
            if (!n || !n.getParent()) return;
            if (n._ppS0 === undefined) n._ppS0 = n.getScale();
            var s0 = n._ppS0;
            n.stopAllActions();
            n.setScale(s0);
            n.runAction(cc.sequence(cc.scaleTo(0.07, s0 * 1.12), cc.scaleTo(0.10, s0)));
        });
    };

    /* == ket tran ========================================================== */

    /**
     * Bang ket tran (mockup pp_win / pp_lose). Thang: tia vang + VICTORY, bang MATCH CHAMPION mat na, 4 hang huy chuong
     * 1ST..4TH (minh hang 1 vang), "COINS WON OVER 4 HANDS", chong xu + "+x COINS", PLAY AGAIN / LOBBY. Thua: DEFEAT,
     * vuong mien + nha vo dich, 4 hang (nhat vien vang, minh sang), PLAY AGAIN / LOBBY.
     */
    M._matchOverPanel = function (o) {
        var n = o.names.length, i, self = this;
        var rows = [];
        for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
        rows.sort(function (a, b) {
            return (b.chips - a.chips) || (o.seat0LastOnTie ? (a.seat === 0) - (b.seat === 0) : 0) || a.seat - b.seat;
        });
        var won = !!o.won && rows[0].seat === 0;
        snd(won ? 'fanfare' : 'lose', won ? 1 : undefined);
        duck(3500);
        var L = won ? S.win : S.lose, K = L.k || 1, A = S.over;
        var bts = o.buttons || [], gone = false;
        // nut X goc phai (mockup) = LOBBY
        var p = PP.popup(this, L.w, L.h, { cy: L.cy, dx: L.dx, k: K, z: CardTable.Z_POPUP + 10, onClose: function () {
            if (gone) return;
            gone = true;
            var lb = bts[bts.length - 1];
            if (lb && lb.cb && !lb.stay) lb.cb();
        } });
        var b = p.box;
        var shut = function () { if (gone) return; gone = true; p.close(); };
        if (won) {
            // tia dai toa toi mep man (mockup pp_win), xoay cham + quang sang nho sau chu; khung co K -> nhan theo
            var rx = p.cx + L.rays[0] * K, rY = p.cy + L.rays[1] * K;
            var ry = PP.img('pp_fx_rays');
            ry.setPosition(rx, rY);
            ry.setScale(ry.getScale() * L.rays[2] * K);
            ry.setOpacity(0);
            p.node.addChild(ry, 0);
            ry.runAction(cc.fadeTo(0.5, L.rays[3]));
            ry.runAction(cc.repeatForever(cc.rotateBy(48, 360)));
            PP.fx.burst(p.node, rx, rY, 0, L.rays[4] * K, 0);
            PP.fx.twinkle(p.node, rx, rY - 60 * K, 560 * K, 220 * K, 0, 0.18, 0, 0.9, 0.3);
            this._ppStarRain(p);
        }
        var tKey = won ? 'pp_t_victory' : 'pp_t_defeat';
        var title = putW(b, tKey, L.title[0], L.title[1], L.title[2], 8);
        if (!TonkUi.IMG[tKey]) title.setVisible(false);
        this._ppOverTitle(b, title, L, won);
        var RK = ['1ST', '2ND', '3RD', '4TH'], d;
        if (won) {
            var chw = this._ppOverLine(b, L.champ[1], 6, A.champD);
            put(chw, 'pp_ui_win_champ', L.champ[0], 0, 0);
            var ct = T('MATCH CHAMPION', L.champTxt[2], { serif: true, color: INK, shadow: false });
            ct.setPosition(L.champTxt[0], L.champTxt[1] - L.champ[1]);
            chw.addChild(ct, 1);
            for (i = 0; i < rows.length && i < 4; i++) {
                var r = rows[i], ry2 = L.rows[i], key = 'pp_ui_win_row' + (i + 1), a = TonkUi.IMG[key];
                var rn = new cc.Node();
                b.addChild(rn, 2 + i);
                put(rn, key, L.rowX, 0, 2);
                avatar(rn, this._ppAvKey(r.seat), L.rowX + a.hole[0], a.hole[1], a.hole[2] + 2, 1);
                var nm = T(r.seat === 0 ? 'YOU' : o.names[r.seat], L.nameSize, { serif: true, color: WHITE, shadowColor: cc.color(10, 8, 20), ax: 0 });
                nm.setPosition(L.name, 0.5);
                rn.addChild(nm, 10);
                var vv = r.chips;
                var vt = T((vv > 0 ? '+' : '') + vv, L.valSize, { serif: true, color: WHITE, shadowColor: cc.color(10, 8, 20), ax: 1 });
                vt.setPosition(L.val, 0.5);
                rn.addChild(vt, 10);
                this._ppResRowIn(rn, vt, vv, ry2, A.rowD + i * A.rowStep);
            }
            // hang 1 (minh): huy chuong loe sao + vet sang quet ca hang khi hang da vao
            d = A.rowD + 0.3;
            PP.fx.sweep(b, L.rowX, L.rows[0], L.rowW, 64, 9, d);
            PP.fx.stars(b, L.rowX + L.medalX, L.rows[0], 9, 7, 58, d, 0.7);
            this._ppOverShow(this._ppOverLine(b, 0, 4, 0), A.subD, function (nd) { self._ppSubLine(nd, o.sub || 'COINS WON OVER 4 HANDS', L.sub); });
            if (o.gain > 0) {
                var stk = put(b, 'pp_ui_win_stack', L.stack[0], L.stack[1], 3), sk = stk.getScale();
                stk.setScale(0.01);
                stk.runAction(cc.sequence(cc.delayTime(A.gainD), cc.scaleTo(0.3, sk).easing(cc.easeBackOut()), cc.callFunc(function () {
                    PP.fx.stars(b, L.stack[0], L.stack[1] + 6, 9, 8, 70, 0, 0.7);
                })));
                var gt = T('+' + o.gain + ' COINS', L.gain[2], { serif: true, color: GOLD_TXT, shadowColor: cc.color(30, 16, 0), ax: 0 });
                gt.setPosition(L.gain[0], L.gain[1]);
                b.addChild(gt, 4);
                gt.setScale(0.2);
                gt.setVisible(false);
                gt.runAction(cc.sequence(cc.delayTime(A.gainD + 0.1), cc.show(), cc.scaleTo(0.3, 1.12).easing(cc.easeBackOut()), cc.scaleTo(0.12, 1)));
                // dem xu tang dan 0 -> gain trong 0,6 s
                var gv = o.gain, gtT = -(A.gainD + 0.1);
                gt.setString('+0 COINS');
                var gtick = function (dt) {
                    gtT += dt;
                    var q = Math.max(0, Math.min(1, gtT / 0.6));
                    gt.setString('+' + Math.round(gv * q) + ' COINS');
                    if (q >= 1) gt.unschedule(gtick);
                };
                gt.schedule(gtick, 0);
            }
        } else {
            var champ = rows[0].seat;
            var chl = this._ppOverLine(b, L.champTxt[1], 3, A.champD), cy0 = L.champTxt[1];
            put(chl, 'pp_ui_lose_crown', L.crown[0], L.crown[1] - cy0, 3);
            var ch = T('MATCH CHAMPION -', L.champTxt[2], { serif: true, color: GOLD_TXT, shadowColor: cc.color(10, 8, 20), ax: 0 });
            ch.setPosition(L.champTxt[0], 0);
            chl.addChild(ch, 3);
            var rg = TonkUi.IMG.pp_ui_lose_ring;
            avatar(chl, this._ppAvKey(champ), L.ring[0] + rg.hole[0], L.ring[1] - cy0 + rg.hole[1], rg.hole[2] + 2, 2);
            put(chl, 'pp_ui_lose_ring', L.ring[0], L.ring[1] - cy0, 3);
            var cn = T(champ === 0 ? 'YOU' : o.names[champ], L.champName[2], { serif: true, color: GOLD_TXT, shadowColor: cc.color(10, 8, 20), ax: 0 });
            cn.setPosition(L.champName[0], L.champName[1] - cy0);
            chl.addChild(cn, 3);
            for (i = 0; i < L.lines.length; i++) {
                var gl = new cc.LayerColor(cc.color(214, 168, 64, 220), L.lines[i][1] - L.lines[i][0], 1.2);
                gl.setPosition(L.lines[i][0], -0.6);
                chl.addChild(gl, 3);
            }
            // nha vo dich loe sao quanh vong avatar khi dong hien xong
            PP.fx.stars(b, L.ring[0], L.ring[1], 9, 6, 52, A.champD + 0.25, 0.6);
            for (i = 0; i < rows.length && i < 4; i++) {
                var rr = rows[i], y2 = L.rows[i];
                var rk = (rr.seat === 0) ? 'pp_ui_lose_row3' : (i === 0 ? 'pp_ui_lose_row1' : 'pp_ui_lose_row2');
                var rn2 = new cc.Node();
                b.addChild(rn2, 2);
                put(rn2, rk, L.rowX, 0, 2);
                var rt = T(RK[i], L.rankSize, { serif: true, color: GOLD_TXT, shadowColor: cc.color(10, 8, 20), ax: 0 });
                rt.setPosition(L.rank, 0.5);
                rn2.addChild(rt, 10);
                var nn = T(rr.seat === 0 ? 'YOU' : o.names[rr.seat], L.nameSize, { serif: true, color: GOLD_TXT, shadowColor: cc.color(10, 8, 20), ax: 0 });
                nn.setPosition(L.name, 0.5);
                rn2.addChild(nn, 10);
                var v2 = rr.chips;
                var vt2 = T((v2 > 0 ? '+' : '') + v2, L.valSize, { serif: true, color: v2 < 0 ? SALMON : WHITE, shadowColor: cc.color(10, 8, 20), ax: 1 });
                vt2.setPosition(L.val, 0.5);
                rn2.addChild(vt2, 10);
                this._ppResRowIn(rn2, vt2, v2, y2, A.rowD + i * A.rowStep);
            }
            this._ppOverShow(this._ppOverLine(b, 0, 4, 0), A.subD, function (nd) { self._ppSubLine(nd, o.sub || 'COINS WON OVER 4 HANDS', L.sub); });
        }
        for (i = 0; i < bts.length && i < 2; i++) {
            (function (bt, j) {
                var spec = L.btn[j];
                var node = PP.button(b, j === 0 ? 'gold' : 'lapis', bt.label, spec[2], function () {
                    if (gone) return;
                    if (bt.stay) { if (bt.cb) bt.cb(node, shut, function () { return !gone; }); return; }
                    shut();
                    if (bt.cb) bt.cb();
                }, { size: spec[3], h: spec[4] });
                node.setPosition(spec[0], spec[1]);
                // nut nay vao sau cung; PLAY AGAIN tho nhe mai (moi choi tiep)
                node.setScale(0.01);
                node.runAction(cc.sequence(cc.delayTime(A.btnD + j * 0.08), cc.scaleTo(0.3, 1).easing(cc.easeBackOut()),
                    cc.callFunc(function () {
                        if (j !== 0) return;
                        node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.75, 1.05).easing(cc.easeSineInOut()),
                                                                    cc.scaleTo(0.75, 1).easing(cc.easeSineInOut()))));
                    })));
            })(bts[i], i);
        }
        return { node: p.node, x: p.cx - L.w / 2, y: p.cy - L.h / 2, w: L.w, h: L.h };
    };

    /**
     * Chu VICTORY / DEFEAT roi xuong (03/11 toi, anh: "lam action cho sinh dong, soi ca gui thua"): THANG = roi nhanh
     * + nay (easeBackOut), song sang + sao bung, vet sang quet ngang roi tho nhe mai; THUA = roi nang nay dat
     * (easeBounceOut), lan cham dau tung bui + khung giat.
     */
    M._ppOverTitle = function (b, title, L, won) {
        var tk = title.getScale(), x = L.title[0], y = L.title[1], A = S.over;
        title.setPosition(x, y + A.titleDrop);
        title.setScale(tk * (won ? 1.45 : 1.08));
        title.setOpacity(0);
        if (won) {
            title.runAction(cc.sequence(cc.delayTime(A.titleD), cc.spawn(cc.fadeIn(0.12),
                cc.moveTo(0.34, x, y).easing(cc.easeBackOut()), cc.scaleTo(0.34, tk).easing(cc.easeBackOut())),
                cc.callFunc(function () {
                    PP.fx.shock(b, x, y, 9, 2.0, 0);
                    PP.fx.stars(b, x, y, 9, 10, 190, 0, 1);
                    PP.fx.sweep(b, x, y, L.title[2] * 0.85, 70, 9, 0.12);
                    title.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, tk * 1.035).easing(cc.easeSineInOut()),
                                                                 cc.scaleTo(1.1, tk).easing(cc.easeSineInOut()))));
                })));
            return;
        }
        title.runAction(cc.sequence(cc.delayTime(A.titleD), cc.spawn(cc.fadeIn(0.1),
            cc.moveTo(0.6, x, y).easing(cc.easeBounceOut()), cc.scaleTo(0.3, tk))));
        // easeBounceOut cham dat lan dau o ~36 % thoi gian
        b.runAction(cc.sequence(cc.delayTime(A.titleD + 0.22), cc.callFunc(function () {
            PP.fx.dust(b, x, y - 34, 7, L.title[2] * 1.15, 0);
        }), cc.moveBy(0.05, 0, -6), cc.moveBy(0.08, 0, 8), cc.moveBy(0.07, 0, -3), cc.moveBy(0.05, 0, 1)));
    };

    /** Node ngang trong khung tai do cao y (con dat y tuong doi): d > 0 thi an roi lat doc ra (scaleY 0 -> 1) sau d s. */
    M._ppOverLine = function (b, y, z, d) {
        var nd = new cc.Node();
        nd.setPosition(0, y);
        b.addChild(nd, z);
        if (!d) return nd;
        nd.setScaleY(0.05);
        nd.setVisible(false);
        nd.runAction(cc.sequence(cc.delayTime(d), cc.show(), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
        return nd;
    };

    /** Dung noi dung (fill(nd)) roi hien sau d s, nay nhe. */
    M._ppOverShow = function (nd, d, fill) {
        fill(nd);
        nd.setVisible(false);
        nd.runAction(cc.sequence(cc.delayTime(d), cc.show(), cc.scaleTo(0.12, 1.04), cc.scaleTo(0.12, 1)));
    };

    /** Mua sao vang roi cham khap man sau bang THANG (sao Codex pp_fx_star), moi 0,14 s mot hat, mai toi khi dong. */
    M._ppStarRain = function (p) {
        var host = new cc.Node();
        p.node.addChild(host, 0);
        var drop = function () {
            var sp = PP.fx.additive(PP.img('pp_fx_star'));
            var s0 = sp.getScale() * (0.25 + Math.random() * 0.35), t = 2.2 + Math.random() * 1.4;
            sp.setPosition(Math.random() * p.W, p.H + 10);
            sp.setScale(s0);
            sp.setOpacity(0);
            sp.setRotation(Math.random() * 90);
            host.addChild(sp, 0);
            sp.runAction(cc.sequence(cc.spawn(cc.moveBy(t, (Math.random() - 0.5) * 60, -(170 + Math.random() * 170)),
                                              cc.rotateBy(t, 180),
                                              cc.sequence(cc.fadeTo(0.3, 230), cc.delayTime(t - 1.0), cc.fadeOut(0.7))),
                                     cc.removeSelf()));
        };
        host.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () {
            host.runAction(cc.repeatForever(cc.sequence(cc.callFunc(drop), cc.delayTime(0.14))));
        })));
    };

    /** Dong "COINS WON OVER 4 HANDS" + hai gach vang hai ben. */
    M._ppSubLine = function (b, s, o) {
        var t = T(s, o[2], { serif: true, color: cc.color(232, 226, 210), shadowColor: cc.color(10, 8, 20) });
        t.setPosition(o[0], o[1]);
        b.addChild(t, 4);
        var w = t.getContentSize().width / 2 + 10, len = o[3] || 70;
        for (var sd = -1; sd <= 1; sd += 2) {
            var ln = new cc.LayerColor(cc.color(214, 168, 64, 220), len, 1.2);
            ln.setPosition(o[0] + (sd < 0 ? -w - len : w), o[1] - 0.6);
            b.addChild(ln, 4);
        }
    };

    /** Het xu (mockup pp_broke): cartouche OUT OF COINS, ruong vang, hai dong, nut LOBBY lam. */
    M._tgBroke = function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        var self = this, B = S.broke;
        if (this._brokeOpen) return true;
        this._brokeOpen = true;
        CardProfile.flush();
        var p = PP.popup(this, B.w, B.h, { cy: B.cy, title: 'OUT OF COINS', titleDY: B.titleDY, titleSize: B.titleSize });
        var b = p.box;
        put(b, 'pp_ui_chest', B.chest[0], B.chest[1], 2);
        var l1 = T('You need ' + need + ' coins to keep playing.', B.l1[2], { serif: true, color: WHITE, shadowColor: SH_BLUE });
        l1.setPosition(B.l1[0], B.l1[1]);
        b.addChild(l1, 3);
        // dong goi y (mockup: chu IN HOA vang, sans) - noi dung van theo TgKit.brokeLine (duong ra con mo hom nay)
        var l2 = T(('TIP: ' + TgKit.brokeLine()).toUpperCase(), B.l2[2], { color: GOLD_TXT, shadowColor: SH_BLUE });
        if (l2.getContentSize().width > B.w - 70) l2.setScale((B.w - 70) / l2.getContentSize().width);
        l2.setPosition(B.l2[0], B.l2[1]);
        b.addChild(l2, 3);
        var bt = PP.button(b, 'lapis', 'LOBBY', B.btn[2], function () {
            p.close();
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        }, { size: B.btn[3], h: B.btn[4] });
        bt.setPosition(B.btn[0], B.btn[1]);
        return true;
    };

    // bang ket tran: khung / tieu de / hang / chu / nut (diem so voi tam khung) - do tren pp_win / pp_lose
    // 03/11 toi (anh: "gui victory title hoi bi chom qua tran"): mockup pp_win cao 592 diem, man 500 -> chu VICTORY
    // (dinh +322,8 tren tam) vuot mep tren ~38 diem. Co ca khung k 0,9 + ha tam 215,6 -> 199: dinh chu ~489, day khung ~12
    S.win = { cy: 199, k: 0.9, w: 583, h: 416, rays: [4, 236, 3.6, 180, 1.5], title: [4, 253.4, 360], champ: [-3.5, 173.4], champTxt: [17, 173.4, 25],
              rows: [114.9, 59.4, 8.0, -40.6], rowX: 1.4, rowW: 470, medalX: -208, name: -60, nameSize: 26, val: 234, valSize: 30,
              sub: [0, -76.7, 16.9, 52], stack: [-110.5, -108], gain: [-58, -111.6, 38.6],
              btn: [[-104, -165.5, 222, 28.4, 65], [116, -165.5, 201, 29.8, 65]] };
    S.lose = { cy: 232.1, dx: -4, w: 576, h: 377.4, title: [-1.6, 177.0, 309.4], crown: [-179, 108.9], champTxt: [-153, 108.9, 18.4],
               ring: [94.5, 108.9], champName: [140.6, 108.9, 21.9], lines: [[-232, -190], [213, 254]], rows: [58.9, 18.6, -18.9, -56.4],
               rowX: 0.6, rank: -204, rankSize: 26, name: -90, nameSize: 23.4, val: 199, valSize: 29, sub: [0, -88.4, 15.1, 90],
               btn: [[-104, -136.8, 222, 26.6, 57.5], [118, -136.8, 193, 27.9, 57.5]] };
    // nhip hien bang ket tran (s): chu roi / dong vo dich / hang 1..4 / dong phu / chong xu / nut
    S.over = { titleD: 0.1, titleDrop: 70, champD: 0.35, rowD: 0.5, rowStep: 0.14, subD: 1.1, gainD: 1.15, btnD: 1.4 };
})();
