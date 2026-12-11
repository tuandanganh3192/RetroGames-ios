/**
 * Klondike (Solitaire) - KlondikeGoldShop.js - CUA HANG theme KLONDIKE GOLD RUSH 1898 (mockup gen/kb_shop_tables,
 * kb_shop_backs - anh 06/11: "Them phan mua skin theme ban choi va mat sau la bai nhe"; gia BRIEF muc 6, lo install()
 * da ghi vao CardSkins).
 *
 * `KlondikeGold.shop.open(layer, o)` - sanh (KlondikeGoldLobby.openShop) goi thay CardShop. Luat shop nhieu tab
 * (QUY_TRINH_RESKIN 6.6 + 15.3 / 15.4):
 *  - MOT khung co dinh, 2 tab TABLES / CARD BACKS: doi tab CHI doi noi dung (vi, tab, nut BUY dung yen);
 *  - cham ngoai KHONG dong (chi nut X / phim back);
 *  - mo ra = FOCUS mon DANG DUNG (CardSkins.selected) ca 2 tab;
 *  - mon dang xem chi SANG KHUNG (quang vang sau o) + doi tranh xem truoc bang BAI THAT (atlas kg_*) tren NI THAT
 *    (felt/prev_*) - KHONG doi nhan thanh "SELECTED"; nhan luon la IN USE / OWNED / gia;
 *  - nut duoi: BUY n (+ xu) khi chua co / USE khi da co / IN USE (tat) khi dang dung; khong du xu -> rung + dong bao
 *    "can them n xu" + nut GET COINS xanh (diem danh / video cua DAILY) neu con luot;
 *  - mua xong: xu bay tu vi ve o mon hang + so vi DEM XUONG, o loe sao, skin AP NGAY (CardSkins.select).
 * Hinh: Codex (klondike-reskin-art/lb/lb_shop + lb_tiles, cut_lb.py). ES5 thuan.
 */
(function () {
    if (typeof KlondikeGold === 'undefined') return;
    var KG = KlondikeGold, COL = KG.COL, PX = KG.PX;

    KG.add({
        kg_sh_tile: { f: 'shop/sh_tile.webp', w: 236, h: 244 },
        kg_sh_prev: { f: 'shop/sh_prev.webp', w: 706, h: 335 },
        kg_sh_pill: { f: 'shop/sh_pill.webp', w: 128, h: 42, ins: [19, 0, 19, 0] },
        kg_sh_sw_walnut: { f: 'shop/sh_sw_walnut.webp', w: 197, h: 132 },
        kg_sh_sw_birch: { f: 'shop/sh_sw_birch.webp', w: 197, h: 132 },
        kg_sh_sw_pine: { f: 'shop/sh_sw_pine.webp', w: 197, h: 131 },
        kg_sh_sw_silver: { f: 'shop/sh_sw_silver.webp', w: 197, h: 133 },
        kg_sh_sw_gold: { f: 'shop/sh_sw_gold.webp', w: 197, h: 133 }
    });

    /** Khung o mau theo vat lieu vien tung ban (mockup kb_shop_tables). */
    var SW = { casino: 'kg_sh_sw_walnut', green: 'kg_sh_sw_birch', garden: 'kg_sh_sw_pine', carpet: 'kg_sh_sw_silver',
               ocean: 'kg_sh_sw_gold' };

    /**
     * So do (diem, goc = tam than khung 420 x 672; t = tinh tu mep TREN than). Do tren 2 mockup (tables / backs) roi gop
     * MOT bo cho ca 2 tab (luat mot khung).
     */
    var S = {
        w: 420, h: 672, dy: -20, titleSize: 40,
        walletT: 56, walletW: 176, walletH: 40, walletCoin: 38, walletSize: 24,
        tabT: 100, tabX: 97, tabW: 190, tabH: 44, tabSize: 23,
        prevT: 219, prevW: 389, prevH: 180, feltW: 360, feltH: 170, cardH: 138,
        gridT: 316, warnT: 597,
        tile: { w: 128, h: 132, x1: [-133, 0, 133], x2: [-67, 67], gap: 8, swT: 43, nameT: [91, 106.5], statT: 123 },
        back: { x: [-147, -49, 49, 147], cardH: 92, rowH: 138, nameDY: 55, pillDY: 73, pillW: 80, pillH: 21 },
        buyT: 637, buyW: 330, buyH: 58, buySize: 32
    };

    var _cur = null;

    /** Ten file theme cua ban `id` ('felt/dawson.webp' -> 'dawson'). */
    function feltName(id) {
        var v = KG.FELT[id];
        if (!v) return null;
        var f = v.f.split('/').pop();
        return f.replace(/\.webp$/, '');
    }

    /** Sprite anh `f` (duong dan trong res/KlondikeGold) co hien w x h diem, hoac null neu chua co file. */
    function fileSprite(f, w, h) {
        if (!f || !KG.hasFile(f)) return null;
        var sp = new cc.Sprite(KG.DIR + f);
        var cs = sp.getContentSize();
        if (!cs.width || !cs.height) return null;
        sp.setScale(w / cs.width, h / cs.height);
        return sp;
    }

    /** La bai THAT (mat kg_<ma> / lung kg_back_<id>) cao h diem. card = 0..51 ngua, hoac {back: id}. */
    function cardSprite(card, h) {
        var f = null;
        if (typeof card === 'number') f = CardAssets.faceFrame(card);
        else f = KG.backFrame(card.back) || CardSkins.backImgFrame(CardSkins.BACKS[0]);
        var sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var cs = sp.getContentSize();
        if (cs.height) sp.setScale(h / cs.height);
        return sp;
    }

    /** Ten 2 dong cho o ban ("DAWSON PARLOR" -> "DAWSON" / "PARLOR"). */
    function twoLines(s) {
        var i = s.indexOf(' ');
        return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)];
    }

    function open(layer, o) {
        o = o || {};
        if (_cur && !KG.gone(_cur.p.node)) return _cur;
        var me = { tab: 'felt', focus: {}, layer: layer };
        _cur = me;
        var p = KG.popup(layer, S.w, S.h, {
            title: 'SHOP', titleSize: S.titleSize, dy: S.dy,
            onClose: function () { shut(); }
        });
        me.p = p;
        var b = p.box, top = S.h / 2;
        var y = function (t) { return top - t; };
        me.focus.felt = CardSkins.selected('felt');
        me.focus.back = CardSkins.selected('back');

        // vi trong shop (xu bay ve day khi lay xu tu shop)
        var wl = KG.wallet(b, 0, y(S.walletT), { w: S.walletW, h: S.walletH, coin: S.walletCoin, size: S.walletSize, z: 6 });
        wl.worldPos = function () { return b.convertToWorldSpace(wl.coinPos()); };
        me.wallet = wl;
        layer._kgFlyWallet = wl;
        layer._kgOnCoins = function () { if (_cur === me) refresh(); };

        // 2 tab = o chon vang (dang mo) / go
        var tabs = [];
        var mkTab = function (kind, label, x) {
            var t = new cc.Node();
            t.setContentSize(S.tabW, S.tabH);
            t.setAnchorPoint(0.5, 0.5);
            t.setPosition(x, y(S.tabT));
            var vis = new cc.Node();
            vis.setPosition(S.tabW / 2, S.tabH / 2);
            t.addChild(vis);
            var gold = KG.slice9('kg_lb_tile_gold', S.tabW, S.tabH), wood = KG.slice9('kg_lb_tile_wood', S.tabW, S.tabH);
            vis.addChild(wood, 0);
            vis.addChild(gold, 0);
            var ink = KG.text(label, S.tabSize, { color: COL.ink, shadowColor: cc.color(255, 236, 168), shDY: 1.2 });
            var crm = KG.text(label, S.tabSize, { color: COL.cream, shDY: 1.5 });
            KG.fit(ink, S.tabW - 16); KG.fit(crm, S.tabW - 16);
            ink.setPosition(0, 1); crm.setPosition(0, 1);
            vis.addChild(ink, 2); vis.addChild(crm, 2);
            t.setOn = function (on) { gold.setVisible(on); ink.setVisible(on); wood.setVisible(!on); crm.setVisible(!on); };
            t.kind = kind;
            b.addChild(t, 6);
            KG.touchIn(t, vis, S.tabW, S.tabH, function () {
                if (me.tab === kind) return;
                KG.snd('click');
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
        prev.addChild(prevIn, 0);
        var pf = KG.stretch('kg_sh_prev', S.prevW, S.prevH);
        prev.addChild(pf, 5);
        me.prev = prevIn;

        // vung luoi mon hang (doi theo tab)
        var grid = new cc.Node();
        b.addChild(grid, 5);
        me.grid = grid;

        // nut BUY (vang, xu ben phai chu) + nut GET COINS (xanh, icon video) khi khong du xu
        var buy = KG.button(b, 'gold', 'BUY', S.buyW, function () { onBuy(); }, { h: S.buyH, size: S.buySize, z: 7 });
        buy.setPosition(0, y(S.buyT));
        var bc = KG.coin(34);
        buy.vis.addChild(bc, 4);
        me.buy = buy;
        me.buyCoin = bc;
        var get = KG.button(b, 'green', 'GET COINS', S.buyW, function () { onGet(); },
                            { h: S.buyH, size: 26, z: 7, icon: 'kg_ui_video_gold', iconW: 40 });   // 09/11 anh ok: icon vang (xanh chim tren nut xanh)
        get.setPosition(0, y(S.buyT));
        get.setVisible(false);
        var getTx = get.lb.getPositionX();
        me.get = get;
        var warn = KG.text('', 15, { font: 'sansB', color: cc.color(255, 150, 120), shDY: 1.2 });
        warn.setPosition(0, y(S.warnT));
        warn.setVisible(false);
        b.addChild(warn, 7);
        me.warn = warn;

        /* ---- noi dung tab ---- */

        function list() { return me.tab === 'felt' ? CardSkins.FELTS : CardSkins.BACKS; }
        function item(id) {
            var L = list();
            for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i];
            return L[0];
        }

        /** Tranh xem truoc: ni (felt dang xem o tab TABLES, ni dang dung o tab BACKS) + bai that. */
        function drawPreview(anim) {
            prevIn.removeAllChildren(true);
            var fid = (me.tab === 'felt') ? me.focus.felt : CardSkins.selected('felt');
            var nm = feltName(fid);
            var felt = fileSprite(nm ? 'felt/prev_' + nm + '.webp' : null, S.feltW, S.feltH);
            if (felt) prevIn.addChild(felt, 0);
            var H = S.cardH, cards;
            if (me.tab === 'felt') {
                // K co / lung dang dung / Q bich (mockup kb_shop_tables)
                var bid = CardSkins.selected('back');
                cards = [[38, -112, 2, -6], [{ back: bid }, 0, 0, 0], [50, 112, 2, 6]];
            } else {
                // 2 lung dang xem quat + A co (mockup kb_shop_backs)
                var b2 = me.focus.back;
                cards = [[{ back: b2 }, -62, 2, -9], [{ back: b2 }, -10, 4, -2], [26, 52, 0, 8]];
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
            if (anim) KG.fx.twinkle(prevIn, 0, 0, S.feltW * 0.8, S.feltH * 0.7, 9, 0.12, 0.7, 0.34, 0, COL.win);
        }

        /** Nhan trang thai mot mon: IN USE / OWNED / gia (khong bao gio "SELECTED"). */
        function status(it) {
            if (CardSkins.selected(me.tab) === it.id) return { s: 'IN USE', c: COL.num };
            if (CardSkins.owns(me.tab, it.id)) return { s: 'OWNED', c: COL.cream };
            return { s: '' + (it.price | 0), c: COL.num, coin: true };
        }

        function drawGrid(anim) {
            grid.removeAllChildren(true);
            me.cells = {};
            var L = list(), i, nodes = [];
            for (i = 0; i < L.length; i++) {
                var cell = (me.tab === 'felt') ? feltCell(L[i], i) : backCell(L[i], i);
                me.cells[L[i].id] = cell;
                nodes.push(cell.node);
            }
            setFocus(me.focus[me.tab], false);
            if (anim) KG.reveal(nodes, 0.02, 0.04);
        }

        function hit(cell, w, h, id) {
            KG.touchIn(cell.node, cell.vis, w, h, function () {
                KG.snd('click');
                setFocus(id, true);
            }, b);
        }

        function cellNode(x, yy, w, h) {
            var n = new cc.Node();
            n.setContentSize(w, h);
            n.setAnchorPoint(0.5, 0.5);
            n.setPosition(x, yy);
            var vis = new cc.Node();
            vis.setPosition(w / 2, h / 2);
            n.addChild(vis);
            grid.addChild(n, 1);
            var glow = KG.fx.additive(KG.stretch('kg_lb_glow', w * 1.3, h * 1.3));
            glow.setVisible(false);
            vis.addChild(glow, 0);
            return { node: n, vis: vis, glow: glow, w: w, h: h };
        }

        function feltCell(it, i) {
            var T = S.tile, row = i < 3 ? 0 : 1;
            var x = row ? T.x2[i - 3] : T.x1[i];
            var yy = y(S.gridT) - T.h / 2 - row * (T.h + T.gap);
            var c = cellNode(x, yy, T.w, T.h), v = c.vis, ht = T.h / 2;
            v.addChild(KG.stretch('kg_sh_tile', T.w, T.h), 1);
            var nm = feltName(it.id);
            var sw = fileSprite(nm ? 'felt/thumb_' + nm + '.webp' : null, 104 * 0.92, 52 * 0.92);
            if (sw) { sw.setPosition(0, ht - T.swT); v.addChild(sw, 2); }
            var fr = KG.img(SW[it.id] || 'kg_sh_sw_walnut');
            fr.setScale(fr.getScale() * 0.92);
            fr.setPosition(0, ht - T.swT);
            v.addChild(fr, 3);
            var two = twoLines(it.name);
            for (var q = 0; q < 2; q++) {
                if (!two[q]) continue;
                var t = KG.text(two[q], 15, { color: COL.cream, shDY: 1.4 });
                t.setPosition(0, ht - T.nameT[two[1] ? q : 0] - (two[1] ? 0 : 7));
                KG.fit(t, T.w - 12);
                v.addChild(t, 4);
            }
            c.stat = new cc.Node();
            c.stat.setPosition(0, ht - T.statT);
            v.addChild(c.stat, 4);
            fillStat(c, it, false);
            hit(c, T.w, T.h, it.id);
            return c;
        }

        function backCell(it, i) {
            var B = S.back, row = i < 4 ? 0 : 1;
            var x = B.x[i % 4];
            var cy = y(S.gridT) - B.cardH / 2 - row * B.rowH;
            var cw = B.cardH * 144 / 202;
            var c = cellNode(x, cy, cw + 12, B.cardH + 6);
            var sp = cardSprite({ back: it.id }, B.cardH);
            c.vis.addChild(sp, 2);
            c.glow.setScale(c.glow.getScaleX() * 1.05, c.glow.getScaleY() * 1.02);
            var t = KG.text(it.name, 14, { color: COL.cream, shDY: 1.3 });
            t.setPosition(x, cy - B.nameDY);
            KG.fit(t, 94);
            grid.addChild(t, 2);
            var pill = new cc.Node();
            pill.setPosition(x, cy - B.pillDY);
            grid.addChild(pill, 2);
            pill.addChild(KG.slice9('kg_sh_pill', B.pillW, B.pillH + 2), 0);
            c.stat = new cc.Node();
            pill.addChild(c.stat, 1);
            fillStat(c, it, true);
            hit(c, cw + 12, B.cardH + 6, it.id);
            c.extra = [t, pill];
            return c;
        }

        /** Dong trang thai trong o: xu + gia (vang) | IN USE (vang) | OWNED (kem). */
        function fillStat(c, it, small) {
            c.stat.removeAllChildren(true);
            var st = status(it), size = small ? 14.5 : 17.5;
            var t = KG.text(st.s, size, { color: st.c, shDY: 1.3 });
            if (st.coin) {
                var d = small ? 16 : 21, cn = KG.coin(d);
                var tw = t.getContentSize().width, gap = 3, wAll = d + gap + tw;
                cn.setPosition(-wAll / 2 + d / 2, 0);
                t.setPosition(-wAll / 2 + d + gap + tw / 2, 1);
                c.stat.addChild(cn, 0);
            } else t.setPosition(0, 1);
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
                bc.setPosition(-19 + lw / 2 + 23, 0);
            } else buy.lb.setPosition(0, 1);
            if (!get.isVisible()) buy.setVisible(true);
        }

        function hideWarn() {
            warn.setVisible(false);
            get.setVisible(false);
            buy.setVisible(true);
        }

        function refresh() {
            if (KG.gone(p.node)) return;
            wl.set(CardProfile.coins());
            var L = list();
            for (var i = 0; i < L.length; i++) if (me.cells[L[i].id]) fillStat(me.cells[L[i].id], L[i], me.tab === 'back');
            hideWarn();
            syncBuy();
        }

        function showTab(kind, anim) {
            me.tab = kind;
            for (var i = 0; i < tabs.length; i++) tabs[i].setOn(tabs[i].kind === kind);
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
            KG.countUp(wl.label, from, CardProfile.coins(), 0.7, null, 0.1);
            KG.flyCoins(layer, wp.x, wp.y, Math.max(5, Math.min(10, Math.round(price / 400))), tg, function () {
                celebrate(id, true);
            }, function () { if (c) KG.bump(c.vis); });
            buy.setEnabled(false);
        }

        /** Mon vua mua / vua dung: o loe sao + quang, nhan thanh IN USE, tranh xem truoc bung lai, bao sanh. */
        function celebrate(id, bought) {
            if (KG.gone(p.node)) return;
            var c = me.cells[id];
            if (c) {
                var wp = c.node.getParent().convertToWorldSpace(c.node.getPosition());
                KG.fx.stars(layer, wp.x, wp.y, (CardTable.Z_POPUP || 900) + 40, 12, 90, 0, 0.5, COL.win);
                KG.fx.burst(c.vis, 0, 0, 0, 0.35, 0, COL.win).runAction(cc.sequence(cc.delayTime(0.9), cc.removeSelf()));
                c.vis.stopAllActions();
                c.vis.setScale(0.9);
                c.vis.runAction(cc.sequence(cc.scaleTo(0.14, 1.12).easing(cc.easeSineOut()), cc.scaleTo(0.16, 1)));
            }
            KG.snd(bought ? 'fanfare' : 'flip');
            refresh();
            drawPreview(true);
            if (o.onChange) o.onChange();
        }

        /** Khong du xu: nut rung + tieng loi + dong bao + nut GET COINS (neu con diem danh / video hom nay). */
        function short(need) {
            KG.snd('lose');
            KG.fx.shake(buy, 7);
            var canGet = layer._kgGetCoins &&
                         (CardProfile.canCheckin() || (layer._adUsedToday() < layer._adMaxDay()));
            warn.setString('NEED ' + need + ' MORE COINS' + (canGet ? '' : ' - WIN DEALS TO EARN'));
            warn.setScale(1);
            KG.fit(warn, S.w - 40);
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
            if (layer._kgGetCoins) layer._kgGetCoins(gp.x, gp.y, function () { refresh(); });
        }

        function shut() {
            if (_cur === me) _cur = null;
            if (layer._kgFlyWallet === wl) layer._kgFlyWallet = null;
            layer._kgOnCoins = null;
            if (o.onClose) o.onClose();
        }

        me.close = function () { if (!KG.gone(p.node)) { p.close(); shut(); } };
        // moc cho harness / thu tay: xem mon, doi tab, bam nut duoi, lay xu
        me.focusOn = function (id) { setFocus(id, true); };
        me.showTab = function (k) { showTab(k, true); };
        me.buyNow = onBuy;
        me.getNow = onGet;

        // mo = focus mon dang dung, tab TABLES; noi dung hien lan luot
        showTab('felt', true);
        KG.reveal([wl.node].concat(tabs), 0.1, 0.06);
        return me;
    }

    KG.shop = {
        open: open,
        isOpen: function () { return !!(_cur && !KG.gone(_cur.p.node)); },
        cur: function () { return _cur; },
        close: function () { if (_cur) _cur.close(); }
    };
})();
