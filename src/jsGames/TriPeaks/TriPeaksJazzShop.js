/**
 * TriPeaks - TriPeaksJazzShop.js - CUA HANG theme JAZZ AGE SKYLINE 1929 (mockup gen/tb_shop_tables, tb_shop_backs - anh
 * 06/11 "lam theo de xuat": them tab TABLES 5 ban, gia BRIEF muc 6 - lo install() da ghi vao CardSkins).
 *
 * `TriPeaksJazz.shop.open(layer, o)` - sanh (TriPeaksJazzLobby.openShop) goi thay CardShop. Luat shop nhieu tab
 * (QUY_TRINH_RESKIN 6.6 + 15.3 / 15.4):
 *  - MOT khung co dinh, 2 tab TABLES / CARD BACKS: doi tab CHI doi noi dung (vi, tab, nut BUY dung yen);
 *  - cham ngoai KHONG dong (chi nut X / phim back);
 *  - mo ra = FOCUS mon DANG DUNG (CardSkins.selected) ca 2 tab;
 *  - mon dang xem chi SANG KHUNG (quang vang sau o) + doi tranh xem truoc bang BAI THAT (atlas tj_*) tren NI THAT
 *    (anh ban felt/) - KHONG doi nhan thanh "SELECTED"; nhan luon la IN USE / OWNED / gia;
 *  - nut duoi: BUY n (+ xu) khi chua co / USE khi da co / IN USE (tat) khi dang dung; khong du xu -> rung + dong bao
 *    "can them n xu" + nut GET COINS luc bao (diem danh / video cua DAILY) neu con luot;
 *  - mua xong: xu bay tu vi ve o mon hang + so vi DEM XUONG, o loe sao, skin AP NGAY (CardSkins.select) - nen trong van
 *    doi theo ban da chon (TriPeaksJazz.install ghi de CardSkins.feltSkin / CardAssets.bgSprite).
 * Hinh: Codex (tripeaks-reskin-art/sanh/sh_kit, cut_sanh.py); ni + lung: agent ART. ES5 thuan.
 */
(function () {
    if (typeof TriPeaksJazz === 'undefined') return;
    var TJ = TriPeaksJazz, COL = TJ.COL, PX = TJ.PX;

    TJ.add({
        tj_sh_tab_on: { f: 'shop/sh_tab_on.webp', w: 328, h: 106, ins: [44, 0, 44, 0] },
        tj_sh_tab_off: { f: 'shop/sh_tab_off.webp', w: 334, h: 106, ins: [44, 0, 44, 0] },
        tj_sh_prev: { f: 'shop/sh_prev.webp', w: 757, h: 407 },
        tj_sh_pill: { f: 'shop/sh_pill.webp', w: 144, h: 55, ins: [28, 0, 28, 0] },
        tj_sh_sw_gold: { f: 'shop/sh_sw_gold.webp', w: 182, h: 124, ins: [46, 0, 46, 0] },
        tj_sh_sw_silver: { f: 'shop/sh_sw_silver.webp', w: 182, h: 124, ins: [46, 0, 46, 0] },
        tj_sh_sw_onyx: { f: 'shop/sh_sw_onyx.webp', w: 182, h: 124, ins: [46, 0, 46, 0] },
        tj_sh_glow: { f: 'shop/sh_glow.webp', w: 200, h: 162 }
    });

    /** Khung o mau theo vat lieu vien tung ban (mockup tb_shop_tables: MIDNIGHT BLUE khung bac, con lai vang). */
    var SW = { casino: 'tj_sh_sw_gold', green: 'tj_sh_sw_gold', garden: 'tj_sh_sw_onyx', carpet: 'tj_sh_sw_gold',
               ocean: 'tj_sh_sw_silver' };

    /**
     * So do (diem, goc = tam than khung 436 x 707; t = tinh tu mep TREN than). Do tren 2 mockup (backs: khung cao hon,
     * tables: luoi 3 + 2) roi gop MOT bo cho ca 2 tab (luat mot khung). Kho 889: than T 78..785.
     */
    var S = {
        w: 436, h: 707, dy: 13, titleSize: 34.9, titleW: 230, titleDY: 10,
        walletT: 55, walletW: 148, walletH: 35, walletCoin: 30, walletSize: 21,
        tabT: 98.6, tabX: 103, tabW: 200, tabH: 42, tabSize: 23.4, tabK: [1.055, 1.413], tabDY: -2.6,
        prevT: 221, prevDY: -3.9, feltW: 372, feltH: 160, openDY: 3.3, cardH: 122,
        rowT: [373, 540.5],
        tile: { x1: [-126, 0, 126], x2: [-79, 79], swW: 107, swH: 60, swK: [1.096, 1.148], thW: 96, thH: 50,
                nameDY: [42.5, 58], name1DY: 49, nameSize: 15, statDY: 79.5, statSize: 15 },
        back: { x: [-150, -50, 50, 150], cardH: 92, nameDY: 59, nameSize: 13, pillDY: 81, pillW: 78, pillH: 21.5,
                pillK: [1.091, 1.410], statSize: 13.5 },
        buyT: 663, buyW: 348, buyH: 55, buySize: 36, warnT: 625,
        // 09/11 (anh: "Tab shop tables nen cho hang 2 va btn buy len cao hon, can chinh de nhin hop li"): tab TABLES co
        // so do RIENG cho luoi + nut duoi (khung, vi, tab, tranh xem truoc giu nguyen; tab CARD BACKS giu nguyen). Ban cu
        // dung chung hang 373 / 540,5 + BUY 663 cua tab lung (o lung cao 92, o ni chi 60): hang 2 tut xuong sat BUY (khe
        // 8), giua 2 hang ho 49, dong NEED n MORE COINS de len gia hang 2. Nay chia khe tu day tranh (than o 314,6) toi vien
        // duoi khung (~706): 24 | hang 1 (o +-30, gia toi +88,5) | 24 | hang 2 | 30 (cho dong bao) | BUY (than 51) | ~25.
        tab: { rowT: [368.5, 511], buyT: 655.5, warnT: 614.5 },
        // tab CARD BACKS khong con cho trong giua hang 2 va BUY (khe 4): dong bao dat tren VIEN DUOI tranh xem truoc
        // (vien onyx vien vang, khong de len o / gia nao)
        backWarnT: 304, warnH: 22, warnSize: 15
    };

    var IVORY = COL.ivory, NUM = COL.num, WIN = COL.win;
    var _cur = null;

    /** Ten file theme cua ban `id` ('felt/nightfall.webp' -> 'nightfall'). */
    function feltName(id) {
        var v = TJ.FELT[id];
        if (!v) return null;
        return v.f.split('/').pop().replace(/\.webp$/, '');
    }

    /** Sprite anh `f` (duong dan trong res/TriPeaksJazz) hien w x h diem, hoac null neu chua co file. */
    function fileSprite(f, w, h) {
        if (!f || !TJ.hasFile(f)) return null;
        var sp = new cc.Sprite(TJ.DIR + f);
        var cs = sp.getContentSize();
        if (!cs.width || !cs.height) return null;
        sp.setScale(w / cs.width, h / cs.height);
        return sp;
    }

    /**
     * Mieng ni `id` hien w x h diem: anh xem truoc rieng cua ART (felt/<pre>_<ten>.webp) neu co, khong thi CAT vung giua
     * anh ban that (setTextureRect - dung ti le w:h, khong ClippingNode). null neu chua co anh nao.
     */
    function feltPiece(id, pre, w, h) {
        var nm = feltName(id);
        var sp = nm ? fileSprite('felt/' + pre + '_' + nm + '.webp', w, h) : null;
        if (sp) return sp;
        var p = TJ.feltPath(id);
        if (!p) return null;
        sp = new cc.Sprite(p);
        var cs = sp.getContentSize();
        if (!cs.width || !cs.height) return null;
        // vung giua (bo khung / skyline cua anh ban): rong 70 % anh, cao theo ti le w:h, tam o 55 % chieu cao
        var rw = cs.width * 0.70, rh = rw * h / w;
        if (rh > cs.height * 0.5) { rh = cs.height * 0.5; rw = rh * w / h; }
        sp.setTextureRect(cc.rect((cs.width - rw) / 2, cs.height * 0.55 - rh / 2, rw, rh));
        sp.setScale(w / rw, h / rh);
        return sp;
    }

    /** La bai THAT (mat tj_<ma> / lung tj_back_<id>) cao h diem. card = 0..51 ngua, hoac {back: id}. */
    function cardSprite(card, h) {
        var sp = null;
        if (typeof card === 'number') {
            var f = CardAssets.faceFrame(card);
            sp = f ? new cc.Sprite(f) : new cc.Sprite();
        } else {
            var sk = null, i;
            for (i = 0; i < CardSkins.BACKS.length; i++) if (CardSkins.BACKS[i].id === card.back) sk = CardSkins.BACKS[i];
            var bf = TJ.backFrame(card.back) || (sk ? CardSkins.backImgFrame(sk) : null);
            if (bf) sp = new cc.Sprite(bf);
            else {
                // du phong (chua co lung ART): khung "back" CardKit nhuom mau skin + vien
                var f0 = CardAssets.backFrame();
                sp = f0 ? new cc.Sprite(f0) : new cc.Sprite();
                var rgb = CardSkins.tintOf(sk || CardSkins.BACKS[0]);
                sp.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
                var e = CardAssets.edgeFrame();
                if (e) {
                    var edge = new cc.Sprite(e);
                    edge.setPosition(CardAssets.SRC_W / 2, CardAssets.SRC_H / 2);
                    sp.addChild(edge);
                }
            }
        }
        var cs = sp.getContentSize();
        if (cs.height) sp.setScale(h / cs.height);
        return sp;
    }

    /** Ten 2 dong cho o ban ("CHAMPAGNE ROOM" -> "CHAMPAGNE" / "ROOM"); ten 1 tu giu 1 dong. */
    function twoLines(s) {
        var i = s.indexOf(' ');
        return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)];
    }

    function open(layer, o) {
        o = o || {};
        if (_cur && !TJ.gone(_cur.p.node)) return _cur;
        var me = { tab: 'felt', focus: {}, layer: layer };
        _cur = me;
        var p = TJ.popup(layer, S.w, S.h, {
            title: 'SHOP', titleSize: S.titleSize, titleW: S.titleW, titleDY: S.titleDY, dy: S.dy,
            onClose: function () { shut(); }
        });
        me.p = p;
        var b = p.box, top = S.h / 2;
        var y = function (t) { return top - t; };
        me.focus.felt = CardSkins.selected('felt');
        me.focus.back = CardSkins.selected('back');

        // vi trong shop (xu bay ve day khi lay xu tu shop)
        // vien ONYX vien vang nhu vi sanh (khong dung vien tim tj_ui_pill)
        var wp = TJ.slice9('tj_sh_pill', S.walletW * 1.091, S.walletH * 1.41);
        wp.setPosition(0, y(S.walletT) - 1);
        b.addChild(wp, 5);
        var wl = TJ.wallet(b, 3, y(S.walletT), { w: S.walletW - 6, h: S.walletH, coin: S.walletCoin, size: S.walletSize,
                                                 z: 6 });
        wl.worldPos = function () { return b.convertToWorldSpace(wl.coinPos()); };
        me.wallet = wl;
        layer._tjFlyWallet = wl;
        layer._tjOnCoins = function () { if (_cur === me) refresh(); };

        // 2 tab = vien tim (dang mo) / onyx
        var tabs = [];
        var mkTab = function (kind, label, x) {
            var t = new cc.Node();
            t.setContentSize(S.tabW, S.tabH);
            t.setAnchorPoint(0.5, 0.5);
            t.setPosition(x, y(S.tabT));
            var vis = new cc.Node();
            vis.setPosition(S.tabW / 2, S.tabH / 2);
            t.addChild(vis);
            var on = TJ.slice9('tj_sh_tab_on', S.tabW * S.tabK[0], S.tabH * S.tabK[1]);
            var off = TJ.slice9('tj_sh_tab_off', S.tabW * S.tabK[0], S.tabH * S.tabK[1]);
            on.setPositionY(S.tabDY);
            off.setPositionY(S.tabDY);
            vis.addChild(off, 0);
            vis.addChild(on, 0);
            var lb = TJ.text(label, S.tabSize, { color: IVORY, shDY: 1.6 });
            TJ.fit(lb, S.tabW - 24);
            lb.setPosition(0, 1);
            vis.addChild(lb, 2);
            t.setOn = function (v) { on.setVisible(v); off.setVisible(!v); };
            t.kind = kind;
            b.addChild(t, 6);
            TJ.touchIn(t, vis, S.tabW, S.tabH, function () {
                if (me.tab === kind) return;
                TJ.snd('click');
                showTab(kind, true);
            }, b);
            tabs.push(t);
        };
        mkTab('felt', 'TABLES', -S.tabX);
        mkTab('back', 'CARD BACKS', S.tabX);

        // khung xem truoc (ni that + bai that ben trong, khung vang de len tren)
        var prev = new cc.Node();
        prev.setPosition(0, y(S.prevT));
        b.addChild(prev, 4);
        var prevIn = new cc.Node();
        prevIn.setPosition(0, S.openDY + S.prevDY);
        prev.addChild(prevIn, 0);
        var pf = TJ.img('tj_sh_prev');
        pf.setPosition(0, S.prevDY);
        prev.addChild(pf, 5);
        me.prev = prevIn;

        // vung luoi mon hang (doi theo tab)
        var grid = new cc.Node();
        b.addChild(grid, 5);
        me.grid = grid;

        // nut BUY (tim, xu ben phai chu) + nut GET COINS (luc bao, icon video) khi khong du xu
        var buy = TJ.button(b, 'violet', 'BUY', S.buyW, function () { onBuy(); }, { h: S.buyH, size: S.buySize, z: 7 });
        buy.setPosition(0, y(S.buyT));
        var bc = TJ.coin(32);
        buy.vis.addChild(bc, 4);
        me.buy = buy;
        me.buyCoin = bc;
        var get = TJ.button(b, 'emerald', 'GET COINS', S.buyW, function () { onGet(); },
                            { h: S.buyH, size: 26, z: 7, icon: 'tj_ui_video', iconW: 40 });
        get.setPosition(0, y(S.buyT));
        get.setVisible(false);
        var getTx = get.lb.getPositionX();
        me.get = get;
        // dong bao khong du xu: chu do san ho tren vien ONYX vien vang (tj_sh_pill nhu vien gia lung) - vi tri theo tab
        var warn = new cc.Node();
        warn.setVisible(false);
        b.addChild(warn, 8);
        var warnBg = new cc.Node();
        warn.addChild(warnBg, 0);
        var warnTx = TJ.text('', S.warnSize, { font: 'sansB', color: COL.warn, shDY: 1.2 });
        warnTx.setPosition(0, 0.5);
        warn.addChild(warnTx, 1);
        warn.setString = function (v) {
            warnTx.setString(v);
            warnTx.setScale(1);
            TJ.fit(warnTx, S.w - 70);
            warnBg.removeAllChildren(true);
            var pa = TJ.IMG.tj_sh_pill;     // than vien = 40 / 55 chieu cao anh
            var ww = warnTx.getContentSize().width * warnTx.getScaleX() + 34;
            warnBg.addChild(TJ.slice9('tj_sh_pill', ww * pa.w / (pa.w - 10), S.warnH * pa.h / 40), 0);
        };
        me.warn = warn;

        /** Nut BUY / GET COINS + dong bao: hang so tab TABLES (cao hon) | CARD BACKS; doi tab thi truot nhe toi cho. */
        function placeBottom(anim) {
            var felt = me.tab === 'felt';
            anim = anim && me.placed;       // luc mo shop: dat thang, khong truot
            me.placed = true;
            var by = y(felt ? S.tab.buyT : S.buyT);
            var nodes = [buy, get];
            for (var i = 0; i < nodes.length; i++) {
                var n = nodes[i];
                n.stopActionByTag(77);
                if (anim && Math.abs(n.getPositionY() - by) > 0.5) {
                    var mv = cc.moveTo(0.2, 0, by).easing(cc.easeSineOut());
                    mv.setTag(77);
                    n.runAction(mv);
                } else n.setPosition(0, by);
            }
            warn.setPosition(0, y(felt ? S.tab.warnT : S.backWarnT));
        }

        /* ---- noi dung tab ---- */

        function list() { return me.tab === 'felt' ? CardSkins.FELTS : CardSkins.BACKS; }
        function item(id) {
            var L = list();
            for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
            return L[0];
        }

        /** Tranh xem truoc: ni (ban dang xem o tab TABLES, ban dang dung o tab BACKS) + bai that. */
        function drawPreview(anim) {
            prevIn.removeAllChildren(true);
            var fid = (me.tab === 'felt') ? me.focus.felt : CardSkins.selected('felt');
            var felt = feltPiece(fid, 'prev', S.feltW, S.feltH);
            if (felt) prevIn.addChild(felt, 0);
            var H = S.cardH, cards;
            if (me.tab === 'felt') {
                // K co / Q bich / lung dang dung (mockup tb_shop_tables)
                var bid = CardSkins.selected('back');
                cards = [[38, -106, 0, -4], [50, 0, 2, 0], [{ back: bid }, 106, 0, 4]];
            } else {
                // 2 lung dang xem quat + A co (mockup tb_shop_backs)
                var b2 = me.focus.back;
                cards = [[{ back: b2 }, -84, 2, -9], [{ back: b2 }, -16, 6, -2], [26, 62, 0, 8]];
            }
            for (var i = 0; i < cards.length; i++) {
                var c = cards[i], sp = cardSprite(c[0], H);
                sp.setPosition(c[1], c[2]);
                sp.setRotation(c[3]);
                prevIn.addChild(sp, 2 + i);
                if (anim) {
                    var s0 = sp.getScale();
                    sp.setScale(s0 * 0.82);
                    sp.runAction(cc.sequence(cc.delayTime(i * 0.05), cc.scaleTo(0.24, s0).easing(cc.easeBackOut())));
                }
            }
            if (anim) TJ.fx.twinkle(prevIn, 0, 0, S.feltW * 0.8, S.feltH * 0.7, 9, 0.12, 0.7, 0.34, 0, WIN);
        }

        /** Nhan trang thai mot mon: IN USE / OWNED / gia (khong bao gio "SELECTED"). */
        function status(it) {
            if (CardSkins.selected(me.tab) === it.id) return { s: 'IN USE', c: NUM };
            if (CardSkins.owns(me.tab, it.id)) return { s: 'OWNED', c: IVORY };
            return { s: '' + (it.price | 0), c: NUM, coin: true };
        }

        function drawGrid(anim) {
            grid.removeAllChildren(true);
            me.cells = {};
            var L = list(), i, nodes = [];
            for (i = 0; i < L.length; i++) {
                var cell = (me.tab === 'felt') ? feltCell(L[i], i) : backCell(L[i], i);
                me.cells[L[i].id] = cell;
                nodes.push(cell.node);
                if (cell.extra) nodes = nodes.concat(cell.extra);
            }
            setFocus(me.focus[me.tab], false);
            if (anim) TJ.reveal(nodes, 0.02, 0.025);
        }

        function hit(cell, w, h, id) {
            TJ.touchIn(cell.node, cell.vis, w, h, function () {
                TJ.snd('click');
                setFocus(id, true);
            }, b);
        }

        function cellNode(x, yy, w, h, gk) {
            var n = new cc.Node();
            n.setContentSize(w, h);
            n.setAnchorPoint(0.5, 0.5);
            n.setPosition(x, yy);
            var vis = new cc.Node();
            vis.setPosition(w / 2, h / 2);
            n.addChild(vis);
            grid.addChild(n, 1);
            var glow = TJ.fx.additive(TJ.stretch('tj_sh_glow', w * gk, h * gk));
            glow.setVisible(false);
            vis.addChild(glow, 0);
            return { node: n, vis: vis, glow: glow, w: w, h: h };
        }

        function feltCell(it, i) {
            var T = S.tile, row = i < 3 ? 0 : 1;
            var x = row ? T.x2[i - 3] : T.x1[i];
            var cy = y(S.tab.rowT[row]);
            var c = cellNode(x, cy, T.swW + 8, T.swH + 8, 1.42), v = c.vis;
            var th = feltPiece(it.id, 'thumb', T.thW, T.thH);
            if (th) v.addChild(th, 2);
            var fr = TJ.slice9(SW[it.id] || 'tj_sh_sw_gold', T.swW * T.swK[0], T.swH * T.swK[1]);
            v.addChild(fr, 3);
            var two = twoLines(it.name), extra = [];
            for (var q = 0; q < 2; q++) {
                if (!two[q]) continue;
                var t = TJ.text(two[q], T.nameSize, { color: IVORY, shDY: 1.4 });
                t.setPosition(x, cy - (two[1] ? T.nameDY[q] : T.name1DY));
                TJ.fit(t, 116);
                grid.addChild(t, 2);
                extra.push(t);
            }
            c.stat = new cc.Node();
            c.stat.setPosition(x, cy - T.statDY);
            grid.addChild(c.stat, 2);
            extra.push(c.stat);
            c.extra = extra;
            fillStat(c, it, false);
            hit(c, T.swW + 8, T.swH + 8, it.id);
            return c;
        }

        function backCell(it, i) {
            var B = S.back, row = i < 4 ? 0 : 1;
            var x = B.x[i % 4];
            var cy = y(S.rowT[row]);
            var cw = B.cardH * 144 / 202;
            var c = cellNode(x, cy, cw + 12, B.cardH + 6, 1.32);
            var sp = cardSprite({ back: it.id }, B.cardH);
            c.vis.addChild(sp, 2);
            var t = TJ.text(it.name, B.nameSize, { font: 'sans', color: IVORY, shDY: 1.3 });
            t.setPosition(x, cy - B.nameDY);
            TJ.fit(t, 94);
            grid.addChild(t, 2);
            var pill = new cc.Node();
            pill.setPosition(x, cy - B.pillDY);
            grid.addChild(pill, 2);
            pill.addChild(TJ.slice9('tj_sh_pill', B.pillW * B.pillK[0], B.pillH * B.pillK[1]), 0);
            c.stat = new cc.Node();
            c.stat.setPosition(0, 0.5);
            pill.addChild(c.stat, 1);
            fillStat(c, it, true);
            hit(c, cw + 12, B.cardH + 6, it.id);
            c.extra = [t, pill];
            return c;
        }

        /** Dong trang thai: xu + gia (vang) | IN USE (vang) | OWNED (nga). */
        function fillStat(c, it, small) {
            c.stat.removeAllChildren(true);
            var st = status(it), size = small ? S.back.statSize : S.tile.statSize;
            var t = TJ.text(st.s, size, { font: small ? 'sans' : undefined, color: st.c, shDY: 1.3 });
            if (st.coin) {
                var d = small ? 15 : 18, cn = TJ.coin(d);
                var tw = t.getContentSize().width, gap = 3, wAll = d + gap + tw;
                cn.setPosition(-wAll / 2 + d / 2, 0);
                t.setPosition(-wAll / 2 + d + gap + tw / 2, 0.5);
                c.stat.addChild(cn, 0);
            } else t.setPosition(0, 0.5);
            c.stat.addChild(t, 1);
        }

        /** Mon dang xem: quang vang sau o + o nay len; tranh xem truoc doi theo. Nhan KHONG doi. */
        function setFocus(id, anim) {
            me.focus[me.tab] = id;
            for (var k in me.cells) {
                var c = me.cells[k], on = (k === id);
                c.glow.stopAllActions();
                c.glow.setVisible(on);
                if (on) {
                    c.glow.setOpacity(230);
                    c.glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, 150).easing(cc.easeSineInOut()),
                                                                  cc.fadeTo(0.8, 240).easing(cc.easeSineInOut()))));
                    if (anim) {
                        c.vis.stopAllActions();
                        c.vis.setScale(0.92);
                        c.vis.runAction(cc.sequence(cc.scaleTo(0.12, 1.06), cc.scaleTo(0.12, 1)));
                    }
                }
            }
            hideWarn();
            if (anim) drawPreview(true);
            syncBuy();
        }

        function syncBuy() {
            var it = item(me.focus[me.tab]);
            var inUse = CardSkins.selected(me.tab) === it.id, own = CardSkins.owns(me.tab, it.id);
            var label = inUse ? 'IN USE' : (own ? 'USE' : 'BUY ' + (it.price | 0));
            buy.setLabel(label);
            buy.setEnabled(!inUse);
            var withCoin = !inUse && !own;
            bc.setVisible(withCoin);
            var lw = buy.lb.getContentSize().width * buy.lb.getScaleX();
            if (withCoin) {
                buy.lb.setPosition(-19, 1);
                bc.setPosition(-19 + lw / 2 + 22, 0);
            } else buy.lb.setPosition(0, 1);
            if (!get.isVisible()) buy.setVisible(true);
        }

        function hideWarn() {
            warn.setVisible(false);
            get.setVisible(false);
            buy.setVisible(true);
        }

        function refresh() {
            if (TJ.gone(p.node)) return;
            wl.set(CardProfile.coins());
            var L = list();
            for (var i = 0; i < L.length; i++) if (me.cells[L[i].id]) fillStat(me.cells[L[i].id], L[i], me.tab === 'back');
            hideWarn();
            syncBuy();
        }

        function showTab(kind, anim) {
            me.tab = kind;
            for (var i = 0; i < tabs.length; i++) tabs[i].setOn(tabs[i].kind === kind);
            placeBottom(anim);
            drawGrid(anim);
            drawPreview(anim);
        }

        /* ---- mua / dung ---- */

        function onBuy() {
            var kind = me.tab, it = item(me.focus[kind]), id = it.id;
            if (CardSkins.selected(kind) === id) return;
            if (CardSkins.owns(kind, id)) {
                CardSkins.select(kind, id);
                celebrate(id, false);
                return;
            }
            var price = it.price | 0, have = CardProfile.coins();
            if (have < price) { short(price - have); return; }
            var from = have;
            if (!CardSkins.buy(kind, id)) { short(price - CardProfile.coins()); return; }
            CardSkins.select(kind, id);
            // xu bay tu vi ve o mon hang, so vi dem xuong
            var c = me.cells[id];
            var tg = c ? c.node.getParent().convertToWorldSpace(c.node.getPosition()) : p.box.convertToWorldSpace(cc.p(0, 0));
            var wp = wl.worldPos();
            TJ.countUp(wl.label, from, CardProfile.coins(), 0.7, null, 0.1);
            TJ.flyCoins(layer, wp.x, wp.y, Math.max(5, Math.min(10, Math.round(price / 400))), tg, function () {
                celebrate(id, true);
            }, function () { if (c && !TJ.gone(c.vis)) TJ.bump(c.vis); });
            buy.setEnabled(false);
        }

        /** Mon vua mua / vua dung: o loe sao + tia, nhan thanh IN USE, tranh xem truoc bung lai, bao sanh. */
        function celebrate(id, bought) {
            if (TJ.gone(p.node)) return;
            var c = me.cells[id];
            if (c) {
                var wp = c.node.getParent().convertToWorldSpace(c.node.getPosition());
                TJ.fx.stars(layer, wp.x, wp.y, (CardTable.Z_POPUP || 900) + 40, 12, 90, 0, 0.5, WIN);
                TJ.fx.burst(c.vis, 0, 0, 0, 0.35, 0, WIN).runAction(cc.sequence(cc.delayTime(0.9), cc.removeSelf()));
                c.vis.stopAllActions();
                c.vis.setScale(0.9);
                c.vis.runAction(cc.sequence(cc.scaleTo(0.14, 1.12).easing(cc.easeSineOut()), cc.scaleTo(0.16, 1)));
            }
            TJ.snd(bought ? 'fanfare' : 'flip');
            refresh();
            drawPreview(true);
            if (o.onChange) o.onChange();
        }

        /** Khong du xu: nut rung + tieng loi + dong bao + nut GET COINS (neu con diem danh / video hom nay). */
        function short(need) {
            TJ.snd('lose');
            TJ.fx.shake(buy, 7);
            var canGet = layer._tjGetCoins &&
                         (CardProfile.canCheckin() || (layer._adUsedToday() < layer._adMaxDay()));
            warn.setString('NEED ' + need + ' MORE COINS' + (canGet ? '' : ' - CLEAR LEVELS TO EARN'));
            warn.setVisible(true);
            if (canGet) {
                // diem danh = qua ngay (khong video); het diem danh moi la video -> chi luc do mang icon video (luat #183)
                var video = !CardProfile.canCheckin();
                get.setLabel(video ? 'FREE COINS +' + CardLobby.AD_REWARD : 'DAILY GIFT');
                if (get.icon) get.icon.setVisible(video);
                get.lb.setPosition(video ? getTx : 0, 1);
                buy.setVisible(false);
                get.setVisible(true);
                get.setScale(0.6);
                get.runAction(cc.scaleTo(0.22, 1).easing(cc.easeBackOut()));
            }
        }

        function onGet() {
            var gp = get.getParent().convertToWorldSpace(get.getPosition());
            hideWarn();
            if (layer._tjGetCoins) layer._tjGetCoins(gp.x, gp.y, function () { refresh(); });
        }

        function shut() {
            if (_cur === me) _cur = null;
            if (layer._tjFlyWallet === wl) layer._tjFlyWallet = null;
            layer._tjOnCoins = null;
            if (o.onClose) o.onClose();
        }

        me.close = function () { if (!TJ.gone(p.node)) { p.close(); shut(); } };
        // moc cho harness / thu tay: xem mon, doi tab, bam nut duoi, lay xu
        me.focusOn = function (id) { setFocus(id, true); };
        me.showTab = function (k) { showTab(k, true); };
        me.buyNow = onBuy;
        me.getNow = onGet;

        // mo = focus mon dang dung, tab TABLES; noi dung hien lan luot
        showTab('felt', true);
        TJ.reveal([wl.node].concat(tabs), 0.1, 0.06);
        return me;
    }

    TJ.shop = {
        open: open,
        isOpen: function () { return !!(_cur && !TJ.gone(_cur.p.node)); },
        cur: function () { return _cur; },
        close: function () { if (_cur) _cur.close(); }
    };
})();
