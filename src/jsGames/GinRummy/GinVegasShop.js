/**
 * GinRummy - GinVegasShop.js - cua hang skin ban / lung bai (GinVegas.openShop) (reskin Vegas, 02/11).
 * Chi dung GinVegas.add / GinVegas.remap va dinh nghia ham tren GinVegas; KHONG sua file dung chung.
 * Viet ES5 (SpiderMonkey cua JSB).
 *
 * Ba man theo dung ba mockup anh duyet (card-reskin-art/gen):
 *   - tab TABLES      g9_shop_tables2  (o xem truoc to ben trai + 5 hang ban ben phai)
 *   - tab CARD BACKS  g9_shop_backs    (3 la bai tren be ben trai + luoi 8 o lung bai)
 *   - hop mua         g9_buy2          ("BUY MONTE CARLO?" + tranh ban + gia + BUY / CANCEL)
 * 03/11 chieu (anh): MOT khung cho ca hai tab (khung / vi / X / dai tab cua g9_shop_backs, dung mot lan) - doi
 * tab chi dung lai noi dung; cot trai hai tab cung khuon. Hop mua mo thi bang an di (mockup: hop mua nam thang
 * tren sanh), huy thi bang hien lai.
 *
 * Moi manh (khung, tab, hang, o, ruy bang, nut...) cat tu tam tach Codex cua chinh mockup
 * (scratch-mh/gin-reskin-art/shop/cut_shop.py), luu x1,8 px moi diem; toa do lay THANG tu
 * mockup (px tren anh cat 1536x864, goc tren-trai) qua `_at()`. Chu / so dong in bang Poppins.
 *
 * Logic giu nguyen cua hang chung: CardSkins.BACKS / FELTS (id khong doi), gia PHANG
 * CardSkins.price (lung 1.200, ban 2.400, CLASSIC + ban dau mien phi), owns/buy/select/
 * selected, vi CardProfile. Mua xong tu dung luon (nhu CardShop). Khong ban mon tieu hao
 * (GinLobby `extra: null`). Back cung: lop tren cung co `_onBack` (CardTable.backTop) -
 * hop mua = CANCEL, bang = dong.
 */
(function () {

    var PX = GinVegas.PX;
    var MK = 1.728;                         // px mockup / diem thiet ke
    var KS = 1.8 / MK;                      // px anh / px mockup
    var Z_SHOP = 20000;                     // CardTable.Z_POPUP
    var DIM = 140;                          // nen mo: mockup toi con ~45 % sanh

    /* -- manh anh: [w, h, cx, cy] (px anh; tam tren mockup cat 1536x864) --- */
    var S = {
        // g9_shop_tables2
        t_check: [38, 34, 1197, 317.5], t_coins: [48, 35, 1202, 486],
        t_decal: [183, 109, 515, 523.5], t_laurel_l: [58, 92, 284, 314],
        t_laurel_r: [58, 92, 704, 314], t_lock: [42, 42, 1242, 682], t_pill_free: [133, 48, 1073, 323],
        t_pill_owned: [123, 48, 1237, 411], t_pill_red: [138, 52, 1239, 727],
        t_rib_bronze: [149, 48, 1069.5, 420], t_rib_diamond_s: [191, 51, 1077.5, 722.5],
        t_rib_gold_s: [151, 49, 1074.5, 621.5], t_rib_silver: [258, 66, 494, 345.5],
        t_rib_silver_s: [153, 47, 1070.5, 518.5], t_row: [577, 105, 1035, 306.5], t_row_sel: [583, 114, 1036, 507.5],
        t_thumb0: [214, 101, 871.5, 309.5],
        t_thumb1: [219, 102, 871, 407], t_thumb2: [214, 102, 872.5, 508], t_thumb3: [224, 106, 873.5, 609],
        t_thumb4: [223, 108, 873, 712],
        // g9_shop_backs
        b_buy: [400, 97, 357, 789.5], b_close: [96, 94, 1395, 104], b_frame: [1506, 895, 768, 434.5],
        b_glow: [217, 330, 1136, 664.5], b_lock: [63, 65, 1401, 760], b_ped: [530, 147, 357.5, 556.5],
        b_pill_inuse: [170, 59, 744.5, 471.5], b_pill_owned: [132, 48, 1340.5, 492],
        b_pill_price: [169, 59, 940, 470.5], b_pricepill: [308, 68, 358, 712.5],
        b_rib: [292, 59, 359, 652.5], b_tab_off: [348, 82, 965, 157.5], b_tab_on: [368, 82, 626.5, 157.5],
        b_tile0: [199, 316, 742.5, 356.5], b_tile1: [198, 316, 939, 356.5], b_tile2: [201, 316, 1135.5, 356.5],
        b_tile3: [208, 316, 1337, 356.5], b_tile4: [199, 308, 742.5, 662], b_tile5: [198, 308, 939, 662],
        b_tile6: [201, 308, 1135.5, 662], b_tile7: [207, 308, 1337.5, 662], b_wallet: [354, 102, 269, 111],
        // g9_buy2
        y_buy: [356, 113, 591, 710], y_cancel: [356, 114, 943, 709.5], y_close: [80, 82, 1138.5, 221.5],
        y_coins: [117, 98, 636, 615], y_decal: [331, 184, 771, 414.5], y_frame: [888, 681, 765, 475],
        y_ring: [739, 329, 766.5, 414],
        // ban xem truoc to (kit Codex cung hinh ban MONTE CARLO cua mockup) + ruy bang to 5 bac
        prev_casino: [532, 309, 490.5, 520.5], prev_green: [532, 309, 490.5, 520.5],
        prev_garden: [532, 309, 490.5, 520.5], prev_carpet: [532, 309, 490.5, 520.5],
        prev_ocean: [532, 309, 490.5, 520.5],
        rib_free: [258, 66, 494, 345.5], rib_bronze: [258, 66, 494, 345.5], rib_gold: [258, 66, 494, 345.5],
        rib_diamond: [258, 66, 494, 345.5]
    };
    // hang ban = 9-slice (03/11: gian het o phai khung chung): ins px anh
    var NINE = { t_row: [34, 30, 34, 30], t_row_sel: [40, 36, 40, 36] };
    (function () {
        var m = {}, k;
        for (k in S) {
            m['gv_sh_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['gv_sh_' + k].ins = NINE[k];
        }
        GinVegas.add(m);
    })();

    /* -- thu tu bay hang (thang gia anh duyet) + bac ----------------------- */
    var BACK_ORDER = ['red', 'paw', 'unicorn', 'cake', 'shield', 'xmas', 'dots', 'diamond'];
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var FELT_TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var FELT_RIB_S = ['t_pill_free', 't_rib_bronze', 't_rib_silver_s', 't_rib_gold_s', 't_rib_diamond_s'];
    var FELT_RIB = ['rib_free', 'rib_bronze', 't_rib_silver', 'rib_gold', 'rib_diamond'];
    // chu tren ruy bang: mau + co bong (ruy bang sang thi chu toi, khong bong)
    var TIER_INK = [
        { c: [255, 255, 255], sh: true }, { c: [250, 242, 232], sh: true }, { c: [24, 24, 24], sh: false },
        { c: [40, 26, 6], sh: false }, { c: [26, 28, 44], sh: false }
    ];

    var C_GOLD = [255, 216, 110], C_PALE = [238, 226, 180], C_WHITE = [255, 255, 255], C_CREAM = [240, 230, 205];
    var C_BROWN = [44, 24, 6], C_RED = [255, 120, 110];

    function col(a) { return cc.color(a[0], a[1], a[2]); }

    function fmt(n) {
        var s = '' + Math.abs(n | 0), o = '';
        while (s.length > 3) { o = ',' + s.slice(-3) + o; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + o;
    }

    function backRec(id) {
        for (var i = 0; i < CardSkins.BACKS.length; i++) if (CardSkins.BACKS[i].id === id) return CardSkins.BACKS[i];
        return null;
    }
    function itemName(kind, id) {
        if (kind === 'felt') {
            var v = GinVegas.FELT[id];
            if (v) return v.name;
            for (var i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) return CardSkins.FELTS[i].name;
            return id;
        }
        var b = backRec(id);
        return b ? CardSkins.backName(b) : id;
    }
    /** Chu ruy bang cua mot mon: ban theo bac, lung bai "TIER n" (CLASSIC = FREE). */
    function tierText(kind, id) {
        if (kind === 'felt') return FELT_TIER[Math.max(0, FELT_ORDER.indexOf(id))];
        var k = BACK_ORDER.indexOf(id);
        return k <= 0 ? 'FREE' : 'TIER ' + k;
    }

    /** Diem thiet ke cua mot diem tren mockup (anh cat 1536x864) - popup can giua man. */
    function _at(W, H, x, y) { return cc.p(W / 2 + (x - 768) / MK, H / 2 + (432 - y) / MK); }

    /**
     * Bo dung hinh tren mot node: manh (`piece`), chu (`tx`), o cham (`hit`), deu theo toa do mockup.
     * Dung chung cho bang cua hang va hop mua.
     */
    function builder(W, H, node) {
        var b = { hits: [] };
        b.P = function (x, y) { return _at(W, H, x, y); };
        b.piece = function (name, z, x, y) {
            var s = S[name], sp = GinVegas.img('gv_sh_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Chu Poppins, (x, y) = TAM NET chu tren mockup. o: {c, ax, bold, sh, shc, maxW (px mockup), outline, ow, z} */
        b.tx = function (s, size, x, y, o) {
            o = o || {};
            var t = TonkUi.text(s, size, {
                font: o.bold ? GinVegas.FONT_B : GinVegas.FONT, color: col(o.c || C_WHITE), ax: o.ax,
                shadow: o.sh !== false, shadowColor: col(o.shc || [8, 22, 24]),
                outline: o.outline ? col(o.outline) : null, outlineW: o.ow || 1
            });
            var k = 1;
            if (o.maxW) {
                var w = t.getContentSize().width, mw = o.maxW / MK;
                if (w > mw) { k = mw / w; t.setScale(k); }
            }
            // nhan Poppins: tam net chu (hoa / so) lech tam hop ~0,1 em - 2 diem (do tren harness)
            var q = b.P(x, y);
            t.setPosition(q.x, q.y + (0.1 * size - 2) * k);
            node.addChild(t, o.z || 6);
            return t;
        };
        b.hit = function (name, x0, y0, x1, y1, cb) {
            var a = b.P(x0, y1), c = b.P(x1, y0);
            b.hits.push({ n: name, r: cc.rect(a.x, a.y, c.x - a.x, c.y - a.y), cb: cb });
        };
        /** O cham phu manh `name` dat tai (x, y) mockup (mac dinh tam cua no). */
        b.hitPiece = function (name, cb, pad, x, y) {
            var s = S[name], hw = s[0] / 2 / KS + (pad || 0), hh = s[1] / 2 / KS + (pad || 0);
            x = (x === undefined) ? s[2] : x; y = (y === undefined) ? s[3] : y;
            b.hit(name, x - hw, y - hh, x + hw, y + hh, cb);
        };
        b.find = function (p) {
            for (var i = 0; i < b.hits.length; i++) if (cc.rectContainsPoint(b.hits[i].r, p)) return b.hits[i];
            return null;
        };
        return b;
    }

    function bump(sp) {
        if (!sp) return;
        var k = sp.getScale();
        sp.stopAllActions();
        sp.runAction(cc.sequence(cc.scaleTo(0.06, k * 0.93), cc.scaleTo(0.08, k)));
    }

    /** Mot listener nuot sach cham cho ca lop phu; o cham do `getB()` tra (dung lai moi lan ve). */
    function swallow(node, getB, isClosed, outside) {
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !isClosed(); },
            onTouchEnded: function (touch) {
                if (isClosed()) return;
                var p = touch.getLocation(), h = getB().find(p);
                if (h) {
                    if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                    h.cb(p);
                    return;
                }
                if (outside) outside(p);
            }
        }), node);
    }

    /* ================================================================== *
     * BANG CUA HANG
     * 03/11 chieu (anh: "khi an qua lai giua cac tab thi khung gui khong thay doi (kich thuoc, title shop, tab...)
     * chi thay doi phan item ben trong"): MOT khung cho ca hai tab (khung + vi + X + dai tab cua mockup
     * g9_shop_backs) dung MOT lan; doi tab chi dung lai node NOI DUNG (truot nhe vao). Cot trai hai tab cung mot
     * khuon: tranh xem truoc -> ten -> ruy bang -> vien gia -> BUY / USE / IN USE (cung cho). Tab TABLES: 5 hang
     * ban (9-slice) gian het o phai bang luoi lung bai.
     * ================================================================== */
    var _cur = null;

    // 5 hang ban (px mockup): het o phai (mep luoi lung bai), deu nhau
    var ROW_X = [647, 1437], ROW_Y0 = 205, ROW_H = 114.6, ROW_GAP = 8;
    // cot trai chung: tam ngang, tranh ban tab TABLES
    var LEFT_X = 360, PREV_C = [360, 398];
    var TAB_X = [626.5, 965], TAB_Y = 157.5, TAB_W = 338.5;

    GinVegas.openShop = function (layer, opts) {
        opts = opts || {};
        if (_cur && _cur.alive()) _cur.close();

        var W = cc.winSize.width, H = cc.winSize.height;
        var root = new cc.Node();
        layer.addChild(root, Z_SHOP);
        var scrim = new cc.DrawNode();
        scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, DIM), 0, cc.color(0, 0, 0, DIM));
        root.addChild(scrim, 0);
        // bang nam trong node rieng (hoat canh bat ra / lac quanh TAM man, nen mo dung yen)
        var panel = new cc.Node();
        panel.setPosition(W / 2, H / 2);
        root.addChild(panel, 1);
        var inner = new cc.Node();
        inner.setPosition(-W / 2, -H / 2);
        panel.addChild(inner);
        // khung (co dinh) + noi dung (dung lai): noi dung neo tam man de phong / truot quanh tam
        var frame = new cc.Node();
        inner.addChild(frame, 0);
        var body = new cc.Node();
        body.setPosition(W / 2, H / 2);
        inner.addChild(body, 1);
        var content = new cc.Node();
        content.setPosition(-W / 2, -H / 2);
        body.addChild(content);

        var closed = false, BF = builder(W, H, frame), B = builder(W, H, content), dlg = null, api = null;
        var tabs = null, wallet = null;
        var st = {
            tab: (opts.tab === 'backs') ? 'backs' : 'tables',
            // 04/11 (anh: "khi vao luon focus vao ban dang dung"): mo shop = xem mon DANG DUNG ca hai tab
            pick: { back: CardSkins.selected('back'), felt: CardSkins.selected('felt') }
        };
        if (opts.pick) for (var pk in opts.pick) st.pick[pk] = opts.pick[pk];

        function info(kind, id) {
            var owned = CardSkins.owns(kind, id), price = CardSkins.price(kind, id);
            return {
                owned: owned, using: owned && CardSkins.selected(kind) === id, price: price,
                poor: !owned && CardProfile.coins() < price, pick: st.pick[kind] === id
            };
        }
        function shake() {
            panel.stopAllActions();
            panel.setPosition(W / 2, H / 2);
            panel.runAction(cc.sequence(cc.moveBy(0.05, 6, 0), cc.moveBy(0.05, -12, 0),
                                        cc.moveBy(0.05, 12, 0), cc.moveBy(0.05, -6, 0)));
        }

        /* ================= KHUNG CHUNG (dung mot lan) ================= */
        function buildFrame() {
            BF.piece('b_frame', 0);
            BF.piece('b_wallet', 2);
            BF.tx('YOUR WALLET', 13, 285, 88, { c: C_GOLD, sh: false });
            wallet = BF.tx(fmt(CardProfile.coins()), 27, 290, 121.5, { maxW: 140 });
            var cl = BF.piece('b_close', 3);
            BF.hitPiece('b_close', function () { bump(cl); close(); }, 8);
            BF.hit('tab_backs', TAB_X[0] - TAB_W / 2, TAB_Y - 40, TAB_X[0] + TAB_W / 2, TAB_Y + 40, function () { setTab('backs'); });
            BF.hit('tab_tables', TAB_X[1] - TAB_W / 2, TAB_Y - 40, TAB_X[1] + TAB_W / 2, TAB_Y + 40, function () { setTab('tables'); });
            tabs = new cc.Node();
            frame.addChild(tabs, 3);
        }

        /**
         * Dai tab: tab dang mo = vien vang (chu nau), tab kia = vien xanh (chu kem). HAI O TAB CO DINH rong TAB_W
         * (vien cua mockup 368 / 348 px anh - gian ngang nhe cho bang nhau, khit nhau); doi tab chi doi mau vien.
         */
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var TB = builder(W, H, tabs);
            var L = [['backs', 'CARD BACKS'], ['tables', 'TABLES']];
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], x = TAB_X[i], key = on ? 'b_tab_on' : 'b_tab_off';
                var sp = TB.piece(key, on ? 2 : 1, x, TAB_Y);
                var kx = PX * TAB_W * KS / S[key][0], ky = PX;
                sp.setScaleX(kx);
                if (on) TB.tx(L[i][1], 21.5, x + 1, 156.5, { c: C_BROWN, sh: false, maxW: TAB_W - 40, z: 4 });
                else TB.tx(L[i][1], 21.5, x + 1, 156.5, { c: C_CREAM, maxW: TAB_W - 40, z: 3 });
                if (on && pop) {
                    sp.setScale(kx * 0.94, ky * 0.94);
                    sp.runAction(cc.scaleTo(0.2, kx, ky).easing(cc.easeBackOut()));
                }
            }
        }

        /* ================= COT TRAI CHUNG: ten + ruy bang + gia + nut ================= */
        function buyColumn(kind, id, it) {
            B.tx(itemName(kind, id), 39, 363, 594, { c: C_GOLD, outline: [70, 34, 4], ow: 1.3, shc: [30, 14, 2], maxW: 330 });
            if (kind === 'felt') {
                var k = Math.max(0, FELT_ORDER.indexOf(id));
                B.piece(FELT_RIB[k], 2, LEFT_X - 1, 650);
                B.tx(FELT_TIER[k], 21, LEFT_X, 643.5, { c: TIER_INK[k].c, sh: TIER_INK[k].sh, maxW: 150 });
                B.piece('t_laurel_l', 2, LEFT_X - 208, 597);
                B.piece('t_laurel_r', 2, LEFT_X + 208, 597);
            } else {
                B.piece('b_rib', 2);
                B.tx(tierText('back', id), 20.5, 361, 644.5, { c: [55, 26, 4], sh: false });
            }
            if (it.using) { inUse(LEFT_X, 787, 1.45); return; }
            if (!it.owned) {
                B.piece('b_pricepill', 2);
                B.tx(fmt(it.price), 23, 392.5, 706.5, { c: it.poor ? C_RED : C_CREAM, maxW: 140 });
            }
            var b = B.piece('b_buy', 3);
            B.tx(it.owned ? 'USE' : 'BUY', 34, 362.5, 789.5, { shc: [10, 50, 10] });
            B.hitPiece('b_buy', function () { bump(b); act(kind, id, it); });
            B.hits[B.hits.length - 1].n = 'buy';
        }

        /** Mon dang dung: vien xanh "IN USE" (manh o lung bai) thay cho nut. */
        function inUse(x, y, k) {
            var p = B.piece('b_pill_inuse', 3, x, y);
            p.setScale(PX * k);
            B.tx('IN USE', 15 * k, x + 13 * k, y - 1, { c: C_WHITE, shc: [6, 40, 10] });
        }

        /* ================= tab TABLES ================= */
        function buildTables(fresh) {
            var id = st.pick.felt;
            if (FELT_ORDER.indexOf(id) < 0) id = FELT_ORDER[0];
            preview(id, fresh);
            buyColumn('felt', id, info('felt', id));
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /**
         * Ban xem truoc to o cot trai (03/11, anh: "phan ... hien thi to ben trai them action cho sinh dong hon"):
         * doi ban = tranh nay ra + loe sang + bai / chip roi xuong mat ban + sao bung; anh kim loe qua tranh moi ~5 s,
         * sao lap lanh tren thanh ban.
         */
        function preview(id, fresh) {
            var ref = S['prev_' + id], c0 = B.P(PREV_C[0], PREV_C[1]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 2);
            var pic = GinVegas.img('gv_sh_prev_' + id);
            hold.addChild(pic, 1);
            var dc = GinVegas.img('gv_sh_t_decal');
            var dq = [(S.t_decal[2] - ref[2]) / MK, -(S.t_decal[3] - ref[3]) / MK];
            dc.setPosition(dq[0], dq[1]);
            hold.addChild(dc, 2);
            glint(pic, mkImg('gv_sh_prev_' + id), 1.8, fresh ? 0.12 : -1, 90);
            if (fresh) {
                hold.setScale(0.9);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                dc.setPosition(dq[0], dq[1] + 16);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.22, dq[0], dq[1]).easing(cc.easeSineOut()), cc.fadeIn(0.18))));
                GinVegas.fx.stars(content, c0.x, c0.y, 6, 8, 190 / MK, 0.14, 0.9);
            }
            GinVegas.fx.twinkle(content, c0.x, c0.y, 470 / MK, 250 / MK, 5, 0.8, 0, 0.75, 0.5);
        }

        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), y0 = ROW_Y0 + i * (ROW_H + ROW_GAP);
            var x0 = ROW_X[0], x1 = ROW_X[1], cy = y0 + ROW_H / 2;
            var r9 = it.pick ? 't_row_sel' : 't_row', m = it.pick ? 4 : 0;
            var sp = TonkUi.slice('gv_sh_' + r9, (x1 - x0 + 2 * m) / MK, (ROW_H + 2 * m) / MK, PX);
            sp.setPosition(B.P((x0 + x1) / 2, cy));
            content.addChild(sp, it.pick ? 2 : 1);
            B.piece('t_thumb' + i, 3, x0 + 117, cy);
            var nx = x0 + 236;
            B.tx(itemName('felt', id), 15, nx, cy - 19, { ax: 0, maxW: x1 - 14 - nx });
            var rk = FELT_RIB_S[i], ink = TIER_INK[i], rx = nx - 4 + S[rk][0] / KS / 2;
            B.piece(rk, 3, rx, cy + 14);
            B.tx(FELT_TIER[i], 12, rx, cy + 13, { c: ink.c, sh: ink.sh, z: 7 });
            // cot trang thai: MOT dong (hang dang chon da co vien sang, khong them SELECTED)
            var sx = x1 - 80;
            if (it.using) {
                B.piece('t_check', 3, sx - 40, cy + 3);
                B.tx('IN USE', 13, sx - 22, cy + 1, { ax: 0, c: C_GOLD });
            } else if (it.owned) {
                B.piece('t_pill_owned', 3, sx, cy + 3);
                B.tx('OWNED', 11, sx + 0.5, cy + 2, { c: C_PALE });
            } else if (it.poor) {
                B.piece('t_lock', 3, sx + 5, cy - 24);
                B.piece('t_pill_red', 3, sx + 2, cy + 18);
                B.tx(fmt(it.price), 13, sx - 17, cy + 17.5, { ax: 0, maxW: 76 });
            } else {
                B.piece('t_coins', 3, sx - 34, cy + 3.5);
                B.tx(fmt(it.price), 13, sx - 11, cy + 2.5, { ax: 0, c: C_GOLD });
            }
            B.hit('row' + i, x0, y0, x1, y0 + ROW_H, function () { focus('felt', id); });
        }

        /* ================= tab CARD BACKS ================= */
        var NAME_YB = [426, 717.5];
        var PILL_YB = [471.5, 759.5];

        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            B.piece('b_ped', 2);
            fan(B, content, id, 0, 0, 1, 3, { fresh: fresh });
            buyColumn('back', id, info('back', id));
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai (anh o cua mockup): ten + MOT dong trang thai (khong chong vien gia + OWNED / SELECTED nua). */
        function tile(i) {
            var id = BACK_ORDER[i], it = info('back', id), r = (i < 4) ? 0 : 1, nm = 'b_tile' + i;
            var x = S[nm][2], y = S[nm][3];
            B.piece(nm, 2);
            B.tx(itemName('back', id), 15.5, x, NAME_YB[r], { c: C_CREAM, maxW: S[nm][0] / KS - 16 });
            var py = PILL_YB[r];
            if (it.using) {
                B.piece('b_pill_inuse', 3, x, py);
                B.tx('IN USE', 14, x + 19, py - 1, { c: C_WHITE, shc: [6, 40, 10] });
            } else if (it.owned) {
                B.piece('b_pill_owned', 3, x, py);
                B.tx('OWNED', 12, x, py - 0.5, { c: C_CREAM, shc: [6, 40, 10] });
            } else {
                var px = it.poor ? x - 15 : x;
                B.piece('b_pill_price', 3, px, py);
                B.tx(it.price ? fmt(it.price) : 'FREE', 15, px + 20, py - 1, { c: it.poor ? C_RED : C_CREAM, maxW: 92 });
                if (it.poor) B.piece('b_lock', 4, x + 63.5, py + 1);
            }
            if (it.pick) {
                // vien sang o dang chon: manh tach (mockup g9_shop_backs, o CROWN) + mot lop CONG SANG
                // de cung do ruc nhu mockup (manh tach mo hon ban goc)
                for (var gi = 0; gi < 2; gi++) {
                    var g = B.piece('b_glow', 5 + gi, x + 0.5, y + 2.5);
                    if (r === 0) g.setScaleY(PX * S[nm][1] / S.b_tile4[1]);
                    if (gi) g.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                }
            }
            var hw = S[nm][0] / 2 / KS, hh = S[nm][1] / 2 / KS;
            B.hit('tile' + i, x - hw, y - hh, x + hw, y + hh, function () { focus('back', id); });
        }

        /* -- hanh dong ------------------------------------------------------ */
        function focus(kind, id) {
            if (st.pick[kind] === id) return;
            st.pick[kind] = id;
            rebuild(true);
        }

        /** Nut duoi o xem truoc: co roi thi DUNG, chua co thi hoi mua (thieu tien thi lac). */
        function act(kind, id, it) {
            if (it.owned) { use(kind, id); return; }
            if (it.poor) { shake(); return; }
            openBuy(kind, id);
        }

        function use(kind, id) {
            if (!CardSkins.select(kind, id)) return;
            rebuild(true);
            if (opts.onChange) opts.onChange(kind, id);
        }

        function setTab(t) {
            if (st.tab === t) return;
            st.tab = t;
            // doi tab: mon dang xem quay ve mon DANG DUNG cua tab moi (anh 04/11)
            var tk = (t === 'backs') ? 'back' : 'felt';
            st.pick[tk] = CardSkins.selected(tk);
            drawTabs(true);
            rebuild(true);
            // noi dung moi truot nhe vao tu phia tab vua bam (khung dung yen)
            body.stopAllActions();
            body.setPosition(W / 2 + (t === 'tables' ? 14 : -14), H / 2);
            body.setScale(0.985);
            body.runAction(cc.spawn(cc.moveTo(0.2, W / 2, H / 2).easing(cc.easeSineOut()), cc.scaleTo(0.2, 1).easing(cc.easeSineOut())));
        }

        /** Dung lai NOI DUNG tab dang mo (khung giu nguyen; so vi cap nhat). `fresh` = chay hoat canh doi mon. */
        function rebuild(fresh) {
            if (closed) return;
            B.hits.length = 0;
            content.removeAllChildren(true);
            if (wallet) wallet.setString(fmt(CardProfile.coins()));
            if (st.tab === 'backs') buildBacks(!!fresh); else buildTables(!!fresh);
        }

        var finder = { find: function (p) { return BF.find(p) || B.find(p); } };

        /* ================= hop mua (g9_buy2) ================= */
        function openBuy(kind, id) {
            if (dlg && dlg.alive()) dlg.close();
            panel.setVisible(false);            // mockup: hop mua nam thang tren sanh
            dlg = buyDialog(layer, W, H, kind, id, {
                yes: function () {
                    panel.setVisible(true);
                    if (!CardSkins.buy(kind, id)) { rebuild(); shake(); return; }
                    use(kind, id);
                },
                no: function () { panel.setVisible(true); }
            });
        }

        function close() {
            if (closed) return;
            closed = true;
            if (dlg && dlg.alive()) dlg.close(true);
            dlg = null;
            if (root.getParent()) root.removeFromParent(true);
            if (_cur === api) _cur = null;
            if (opts.onClose) opts.onClose();
        }

        // 03/11 khuya (anh: "Gui shop ko cho touch ben ngoai thi tat"): cham ra ngoai khung KHONG dong nua -
        // chi nut X (va phim back) dong cua hang (luat `shop-nhieu-tab-mot-khung`).
        swallow(root, function () { return finder; }, function () { return closed; }, null);
        root._onBack = function () { close(); };

        buildFrame();
        drawTabs(false);
        rebuild(true);
        panel.setScale(0.9);
        panel.runAction(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));

        api = {
            node: root,
            alive: function () { return !closed && !!root.getParent(); },
            close: close,
            tab: function (t) { if (t) setTab(t); return st.tab; },
            pick: function (kind, id) { st.pick[kind] = id; rebuild(true); },
            /** Mo hop mua mon `id` (mac dinh mon dang xem o tab dang mo). */
            buy: function (kind, id) {
                kind = kind || (st.tab === 'backs' ? 'back' : 'felt');
                openBuy(kind, id || st.pick[kind]);
            },
            dialog: function () { return (dlg && dlg.alive()) ? dlg : null; },
            /** o cham: khung (b_close, tab_backs, tab_tables) + noi dung (buy, tile<i>, row<i>) */
            hits: function () { return BF.hits.concat(B.hits); }
        };
        _cur = api;
        return api;
    };

    /** Cua hang Gin dang mo (cho harness / phim back ngoai). */
    GinVegas.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

    /* -- hoat canh o xem truoc ------------------------------------------------ */
    /** Tron CONG (anh sang) theo texture co nhan san alpha hay khong (nhu GinVegas.fx). */
    function additive(sp) {
        var tx = sp.getTexture && sp.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        if (sp.setBlendFunc) sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        return sp;
    }
    function mkFrame(f) { return function () { return new cc.Sprite(f); }; }
    function mkImg(key) { return function () { var q = GinVegas.img(key); q.setScale(1); return q; }; }
    /**
     * Anh kim loe qua mot la / tranh `sp`: ban sao `mk()` (ti le 1, con cua `sp`) cong sang, chop roi tat moi ~4,5 s,
     * lech pha `d0`. `flash` >= 0: loe manh mot lan luc do (mon vua doi), dinh `peak` (mac dinh 160).
     */
    function glint(sp, mk, d0, flash, peak) {
        var cs = sp.getContentSize(), g = mk();
        g.setPosition(cs.width / 2, cs.height / 2);
        additive(g);
        g.setOpacity(0);
        sp.addChild(g, 1);
        if (flash >= 0) {
            var f = mk();
            f.setPosition(cs.width / 2, cs.height / 2);
            additive(f);
            f.setOpacity(0);
            sp.addChild(f, 2);
            f.runAction(cc.sequence(cc.delayTime(flash), cc.fadeTo(0.06, peak || 160), cc.fadeOut(0.42), cc.removeSelf()));
        }
        g.runAction(cc.sequence(cc.delayTime(d0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.22, 100).easing(cc.easeSineOut()),
                                                     cc.fadeTo(0.5, 0).easing(cc.easeSineIn()), cc.delayTime(3.8))));
        })));
    }

    /**
     * Quat 3 la tren be (mockup g9_shop_backs): 2 lung `id` + K co. (dx, dy) = doi cho, k = ti le,
     * toa do goc = vi tri mockup tab CARD BACKS. La bai lay THANG khung atlas bo bai Vegas dang nap
     * (gv_back_<id> / gv_KH, 144x202 - GinVegas.install), khong them anh rieng.
     * Ti le c[4] tinh cho la rong 180 px mockup-x1,0417 (do bang khop mau tren mockup).
     * `live` = { fresh } (chi bang cua hang, 03/11 anh: "them action cho sinh dong hon"): ca quat bong nhe, hai la
     * ngoai lac nguoc nhip, anh kim loe qua tung la + sao lap lanh; doi lung (`fresh`) = ba la XOE ra tu la giua
     * nhu tay chia bai + loe sang + sao bung.
     */
    function fan(B, node, id, dx, dy, k, z, live) {
        var bk = backRec(id), bf = bk ? CardSkins.backImgFrame(bk) : null;
        var kf = cc.spriteFrameCache.getSpriteFrame('gv_KH');
        var L = [
            [bf, 231.5, 390, -17, 1.01],
            [bf, 365, 365.5, -2, 1.06],
            [kf, 478, 380, 12, 1.12]
        ];
        var at = function (c) { return B.P(363 + (c[1] - 363) * k + dx, 362 + (c[2] - 362) * k + dy); };
        var c0 = B.P(363 + dx, 362 + dy), host = node, ox = 0, oy = 0, mid = at(L[1]);
        if (live) {
            host = new cc.Node();
            host.setPosition(c0);
            node.addChild(host, z);
            ox = c0.x; oy = c0.y;
            host.runAction(cc.repeatForever(cc.sequence(cc.moveBy(2, 0, 2.4).easing(cc.easeSineInOut()),
                                                        cc.moveBy(2, 0, -2.4).easing(cc.easeSineInOut()))));
        }
        for (var i = 0; i < L.length; i++) {
            var c = L[i];
            if (!c[0]) continue;
            var sp = new cc.Sprite(c[0]), q = at(c);
            sp.setScale(c[4] * k * 180 / (sp.getContentSize().width * MK));
            sp.setRotation(c[3]);
            sp.setPosition(q.x - ox, q.y - oy);
            host.addChild(sp, live ? i : z + i);
            if (!live) continue;
            var sway = (i === 1) ? null : (function (s, r0, a) {
                return function () {
                    s.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(2.4, r0 + a).easing(cc.easeSineInOut()),
                                                             cc.rotateTo(2.4, r0).easing(cc.easeSineInOut()))));
                };
            })(sp, c[3], i ? 1.4 : -1.4);
            if (live.fresh) {
                sp.setPosition(mid.x - ox, mid.y - oy);
                sp.setRotation(L[1][3]);
                sp.runAction(cc.sequence(cc.delayTime(0.04 + i * 0.06),
                    cc.spawn(cc.moveTo(0.34, q.x - ox, q.y - oy).easing(cc.easeBackOut()), cc.rotateTo(0.34, c[3]).easing(cc.easeBackOut())),
                    cc.callFunc(sway || function () {})));
            } else if (sway) sway();
            glint(sp, mkFrame(c[0]), 1.5 + i * 1.3, live.fresh ? 0.3 + i * 0.06 : -1);
        }
        if (live) {
            GinVegas.fx.twinkle(node, c0.x, c0.y + 10, 330 / MK, 240 / MK, z + 4, 0.75, 0, 0.8, 0.4);
            if (live.fresh) GinVegas.fx.stars(node, c0.x, c0.y, z + 4, 7, 150 / MK, 0.3, 0.8);
        }
    }

    /**
     * Hop xac nhan mua (g9_buy2): tieu de "BUY <TEN>?", tranh mon hang trong khung bac, ruy bang bac,
     * [xu] gia, BUY / CANCEL. Ban: tranh = chinh nen ban do (cat khung bo goc); lung bai: nen ban
     * dang dung + quat 3 la. `cb.yes` / `cb.no`.
     */
    function buyDialog(layer, W, H, kind, id, cb) {
        var root = new cc.Node();
        layer.addChild(root, Z_SHOP + 10);
        var box = new cc.Node();
        box.setPosition(W / 2, H / 2);
        root.addChild(box, 1);
        var inner = new cc.Node();
        inner.setPosition(-W / 2, -H / 2);
        box.addChild(inner);
        var B = builder(W, H, inner), closed = false;
        var name = itemName(kind, id), price = CardSkins.price(kind, id);

        B.piece('y_frame', 0);
        B.tx('BUY ' + name + '?', 38, 767, 204.5, { c: C_GOLD, outline: [70, 34, 4], ow: 1.2, shc: [30, 14, 2], maxW: 540 });
        var cl = B.piece('y_close', 4);
        B.hitPiece('y_close', function () { bump(cl); out(false); }, 8);

        // tranh: nen ban (Scale9 gian dai giua theo ngang nhu GinVegas.tableBg) cat trong khung bo goc
        var felt = (kind === 'felt') ? id : CardSkins.selected('felt');
        var fv = GinVegas.FELT[felt];
        var win = picture(B, fv ? GinVegas.DIR + fv.bg : null, [428, 272, 1103, 556], [423, 268, 1110, 562], 62);
        if (win) inner.addChild(win, 1);
        B.piece('y_ring', 2);
        if (kind === 'felt') B.piece('y_decal', 3);
        else fan(B, inner, id, 766.5 - 363, 418 - 375, 0.62, 3);
        // ruy bang bac (cung manh tab TABLES, x1,02) + chu bac
        var ri = (kind === 'felt') ? Math.max(0, FELT_ORDER.indexOf(id)) : 3;
        var rib = B.piece(kind === 'felt' ? FELT_RIB[ri] : 'rib_gold', 5, 766, 544);
        rib.setScale(PX * 1.02);
        var ink = TIER_INK[ri];
        B.tx(tierText(kind, id), 21, 766, 537, { c: ink.c, sh: ink.sh, z: 6 });
        B.piece('y_coins', 3);
        var poor = CardProfile.coins() < price;
        B.tx(fmt(price), 50, 822, 628.5, { c: poor ? C_RED : C_GOLD, outline: [70, 34, 4], ow: 1, shc: [30, 14, 2], maxW: 300 });
        var yb = B.piece('y_buy', 3), nb = B.piece('y_cancel', 3);
        B.tx('BUY', 36, 591, 709.5, { shc: [10, 50, 10] });
        B.tx('CANCEL', 36, 942, 708.5, { shc: [10, 30, 60] });
        B.hitPiece('y_buy', function () { bump(yb); out(true); });
        B.hitPiece('y_cancel', function () { bump(nb); out(false); });

        function out(yes) {
            if (closed) return;
            d.close(true);
            if (yes) { if (cb.yes) cb.yes(); }
            else if (cb.no) cb.no();
        }
        var d = {
            node: root,
            alive: function () { return !closed && !!root.getParent(); },
            /** quiet = khong goi cb.no (dong vi bang dong / da tra loi). */
            close: function (quiet) {
                if (closed) return;
                closed = true;
                if (root.getParent()) root.removeFromParent(true);
                if (!quiet && cb.no) cb.no();
            },
            yes: function () { out(true); },
            no: function () { out(false); },
            hits: function () { return B.hits; }
        };
        swallow(root, function () { return B; }, function () { return closed; }, null);
        root._onBack = function () { out(false); };   // back cung = CANCEL
        box.setScale(0.9);
        box.runAction(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()));
        return d;
    }

    /**
     * Tranh ban trong khung bac cua hop mua: anh nen ban 16:9 (1600x900), Scale9 chi gian dai
     * GIUA theo ngang (hai dau ban giu nguyen, nhu GinVegas.tableBg) phu vua long khung `box`
     * (mep trong vien bac), cat theo hinh chu nhat bo goc `cb` ban kinh `rad` (giua vien bac) -
     * vien bac y_ring de len mep cat; goc ban (da / go...) lo ra giua vien bac va thanh ban nhu mockup.
     */
    function picture(B, path, box, cb, rad) {
        if (!path || !CardSkins.fileOk(path)) return null;
        var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
               : ((typeof cc.Scale9Sprite !== 'undefined') ? cc.Scale9Sprite : null);
        var a = B.P(box[0], box[3]), c = B.P(box[2], box[1]);
        var w = c.x - a.x, h = c.y - a.y, r = rad / MK;
        // Ban trong mockup co thanh ban DAY hon anh nen (thanh ~18 px mockup / mot tranh cao 284):
        // 9-slice giu nguyen 4 goc (thanh + hoa van goc) o ti le KR, chi DON dai giua (ni tron) lai.
        var BW = 1600, BH = 900, CL = 230, CT = 215, KR = 0.45 / MK, sp;
        if (S9) {
            sp = new S9(path);
            sp.setCapInsets(cc.rect(CL, CT, BW - 2 * CL, BH - 2 * CT));
            sp.setContentSize(cc.size((w + 2) / KR, (h + 2) / KR));
            sp.setScale(KR);
        } else {
            sp = new cc.Sprite(path);
            sp.setScale(Math.max((w + 2) / BW, (h + 2) / BH));
        }
        sp.setPosition(a.x + w / 2, a.y + h / 2);
        if (typeof cc.ClippingNode !== 'function') return sp;
        a = B.P(cb[0], cb[3]); c = B.P(cb[2], cb[1]);
        w = c.x - a.x; h = c.y - a.y;
        // khuon cat: da giac bo goc ve MOT lan (khong ve lai moi khung)
        var st = new cc.DrawNode(), pts = [], q, i;
        var cs = [[a.x + w - r, a.y + h - r, 0], [a.x + r, a.y + h - r, 90], [a.x + r, a.y + r, 180], [a.x + w - r, a.y + r, 270]];
        for (q = 0; q < 4; q++) {
            for (i = 0; i <= 8; i++) {
                var t = (cs[q][2] + i * 90 / 8) * Math.PI / 180;
                pts.push(cc.p(cs[q][0] + Math.cos(t) * r, cs[q][1] + Math.sin(t) * r));
            }
        }
        st.drawPoly(pts, cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
        var clip = new cc.ClippingNode(st);
        clip.addChild(sp);
        return clip;
    }

})();
