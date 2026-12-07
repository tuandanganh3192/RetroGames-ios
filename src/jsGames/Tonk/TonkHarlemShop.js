/**
 * Tonk - TonkHarlemShop.js - cua hang HARLEM NIGHTS (TonkHarlem.openShop), anh duyet mockup 03/11/2026.
 * Chi dung TonkHarlem.add va dinh nghia ham tren TonkHarlem; KHONG sua file dung chung. Viet ES5 (SpiderMonkey JSB).
 *
 * Hai tab theo hai mockup anh duyet (card-reskin-art/gen):
 *   - tab CARD BACKS  tk_shop_backs   (quat 3 la tren be + ten + gia + BUY, luoi 4 x 2 lung bai)
 *   - tab TABLES      tk_shop_tables  (ten + ruy bang bac + tranh ban to + gia + BUY, 5 hang ban)
 * MOT khung cho ca hai tab (khung + bang SHOP + vi + X + dai tab cua mockup tk_shop_backs, dung mot lan) - doi tab chi
 * dung lai noi dung (bai hoc Pusoy 03/11: "khi an qua lai giua cac tab thi khung gui khong thay doi"). Cham ra ngoai
 * khung KHONG dong (chi nut X / phim Back). Xem truoc bang bai THAT: lung that (CardSkins.backImgFrame -> th_back_<id>),
 * Q co that (th_QH), 3 la that tren ban (th_QS / th_AH / th_TD ...).
 *
 * Moi manh (khung, tab, be, vien, nut, hang, anh nho ban...) cat tu tam tach Codex cua chinh mockup
 * (scratch-mh/tonk-reskin-art/shop/cut_shop.py + cut_kit.py), luu x1,8 px moi diem; toa do lay THANG tu mockup
 * (px tren anh cat 1536x864, goc tren-trai) qua `_at()` - bang can giua man (man 20:9 khung van giua).
 *
 * Logic giu nguyen cua hang chung: CardSkins.BACKS / FELTS (id khong doi), gia CardSkins.price (lung 1.200, ban 2.400,
 * lung + ban dau tien mien phi), owns / buy / select / selected, vi CardProfile. Ten lung / ban lay tu CardSkins
 * (TonkHarlem.install doi ten), ngoai Tonk thi TonkHarlem.BACK_NAME / FELT. Dung cho CA sanh (TonkLobby.openShop) lan
 * ban (menu SHOP): `layer` co W / H thi theo do. Back cung: goc cua hang co `_onBack` (CardTable.backTop) = dong.
 */
(function () {

    var TH = TonkHarlem;
    var PX = TH.PX;
    var MK = 1.728;                         // px mockup / diem thiet ke
    var KS = 1.8 / MK;                      // px anh / px mockup
    var DIM = 178;                          // nen mo sau cua hang (mockup: sanh con ~30 % sang)

    /* -- manh anh: [w, h, cx, cy] (px anh; tam tren mockup cat 1536x864) - shop/pieces.json ------------- */
    var S = {
        // KHUNG CHUNG hai tab (mockup tk_shop_backs)
        frame: [1586, 811, 766.5, 472.5], wallet: [257, 80, 231.5, 179.5], close: [89, 86, 1380.5, 182.5],
        tab_on: [392, 73, 588, 206], tab_off: [375, 71, 956, 206],
        // tab CARD BACKS: be, quang den roi, tia vang hai ben ten, vien gia + BUY, vien sang o dang xem, 3 vien trang thai
        ped: [530, 86, 368.5, 564.5], b_glow: [304, 224, 380.5, 435], deco_l: [82, 41, 175.5, 626.5],
        deco_r: [80, 41, 582.5, 626.5], pricepill: [294, 57, 379, 670.5], buy: [366, 90, 380.5, 741],
        sel_glow: [191, 213, 1155.5, 601], pill_inuse: [157, 56, 774.5, 479], pill_owned: [171, 56, 1349, 479],
        pill_price: [168, 56, 965.5, 479],
        // tab TABLES (mockup tk_shop_tables): quang den roi, ruy bang bac (GOLD = mockup, 4 bac kia = kit Codex), tranh ban to
        // (GOLDEN SWING = mockup, 4 ban kia = kit Codex theo ban THAT), vien gia + BUY, vach doc, hang (thuong / dang xem)
        t_glow: [361, 202, 455.5, 489], rib_gold: [214, 50, 458.5, 325], rib_free: [214, 50, 458.5, 325],
        rib_bronze: [214, 50, 458.5, 325], rib_silver: [214, 50, 458.5, 325], rib_diamond: [214, 50, 458.5, 325],
        prev_carpet: [680, 347, 456.5, 515.5], prev_casino: [681, 343, 457, 511.6],
        prev_green: [683, 350, 457, 509.2], prev_garden: [684, 353, 457, 509.3], prev_ocean: [681, 358, 457, 509.6],
        t_buy: [386, 83, 457.5, 744], divider: [16, 544, 814.5, 511], row: [652, 106, 1143, 404],
        row_sel: [669, 122, 1143, 610.5],
        // 5 anh nho ban (SPEAKEASY / DIAMOND JAZZ doi mau ni theo ban THAT), 5 vien bac, 3 vien trang thai
        thumb0: [267, 105, 966, 302.5], thumb1: [265, 104, 967, 403], thumb2: [265, 106, 967, 507],
        thumb3: [265, 107, 967, 611.5], thumb4: [265, 103, 968, 719.5], tier_free: [136, 52, 1175.5, 314],
        tier_bronze: [153, 48, 1183.5, 420], tier_silver: [146, 51, 1181, 520.5], tier_gold: [103, 46, 1160.5, 623],
        tier_diamond: [151, 50, 1183.5, 735], t_inuse: [149, 52, 1337.5, 314], t_owned: [147, 50, 1350.5, 419],
        t_price: [155, 53, 1345.5, 520.5]
    };
    // 9-slice: ins px anh [l, t, r, b] (vien bac / trang thai chi gian NGANG: dau tron giu nguyen)
    var NINE = {
        row: [34, 34, 34, 34], row_sel: [44, 44, 44, 44],
        tier_free: [26, 0, 26, 0], tier_bronze: [26, 0, 26, 0], tier_silver: [26, 0, 26, 0], tier_gold: [24, 0, 24, 0],
        tier_diamond: [26, 0, 26, 0], t_price: [56, 0, 26, 0], t_owned: [26, 0, 26, 0],
        pill_owned: [28, 0, 28, 0]
    };
    var HALF = { b_glow: 1, t_glow: 1 };    // quang sang mem luu nua co (s = 2)
    function reg() {
        var m = {}, k;
        for (k in S) {
            m['th_sh_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['th_sh_' + k].ins = NINE[k];
            if (HALF[k]) m['th_sh_' + k].s = 2;
        }
        TH.add(m);
    }
    reg();
    function has(k) { return !!S[k]; }

    /* -- thu tu bay hang (nhu mockup) + bac -------------------------------------------------------------- */
    var BACK_ORDER = ['red', 'paw', 'unicorn', 'cake', 'shield', 'xmas', 'dots', 'diamond'];
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var TIER_KEY = ['free', 'bronze', 'silver', 'gold', 'diamond'];

    var C_WHITE = [255, 255, 255], C_RED = [255, 96, 80], SH_DARK = [14, 6, 0];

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
            for (var i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) {
                // ngoai Tonk (chua install) ten van la CASINO... - dung ten Harlem
                return (TH.FELT[id] && !TH.on()) ? TH.FELT[id].name : CardSkins.FELTS[i].name;
            }
            return id;
        }
        var b = backRec(id);
        if (!b) return id;
        return (!TH.on() && TH.BACK_NAME[id]) ? TH.BACK_NAME[id] : CardSkins.backName(b);
    }

    /** Khung la THAT: atlas Harlem th_<code> (vd 'QH'), khong co thi mat bai CardAssets. */
    function cardFrame(code) {
        var f = cc.spriteFrameCache.getSpriteFrame('th_' + code);
        if (f) return f;
        try {
            if (typeof CardAssets !== 'undefined' && typeof CardDefs !== 'undefined') return CardAssets.faceFrame(CardDefs.fromCode(code));
        } catch (e) { }
        return null;
    }
    function backFrame(id) {
        var bk = backRec(id);
        return bk ? CardSkins.backImgFrame(bk) : null;
    }

    /** Diem thiet ke cua mot diem tren mockup (anh cat 1536x864) - bang can giua man. */
    function _at(W, H, x, y) { return cc.p(W / 2 + (x - 768) / MK, H / 2 + (432 - y) / MK); }

    /**
     * Bo dung hinh tren mot node: manh (`piece`), chu (`tx`), o cham (`hit`), deu theo toa do mockup.
     */
    function builder(W, H, node) {
        var b = { hits: [] };
        b.P = function (x, y) { return _at(W, H, x, y); };
        b.piece = function (name, z, x, y) {
            var s = S[name], sp = TH.img('th_sh_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Manh `name` keo cho vua hop (x0, y0, x1, y1) px mockup (9-slice neu co ins). */
        b.nine = function (name, z, r) {
            var w = (r[2] - r[0]) / MK, h = (r[3] - r[1]) / MK;
            var sp = NINE[name] ? TH.slice9('th_sh_' + name, w, h) : TH.img('th_sh_' + name);
            if (!NINE[name]) {
                sp.setScaleX(PX * (r[2] - r[0]) * KS / S[name][0]);
                sp.setScaleY(PX * (r[3] - r[1]) * KS / S[name][1]);
            }
            sp.setPosition(b.P((r[0] + r[2]) / 2, (r[1] + r[3]) / 2));
            node.addChild(sp, z || 1);
            return sp;
        };
        /**
         * Chu Montserrat ExtraBold, (x, y) = TAM NET chu HOA tren mockup (ax 0 = x la mep trai).
         * o: { c, ax, sh (false = khong bong), shc, shy, outline, ow, maxW (px mockup), z, bold }
         */
        b.tx = function (s, size, x, y, o) {
            o = o || {};
            var t = TH.text(s, size, {
                bold: o.bold, color: col(o.c || C_WHITE), ax: o.ax,
                shadow: o.sh !== false, shadowColor: col(o.shc || SH_DARK), shDY: (o.shy === undefined) ? 1.5 : o.shy,
                outline: o.outline ? col(o.outline) : null, outlineW: o.ow || 1
            });
            if (o.maxW) {
                var w = t.getContentSize().width, mw = o.maxW / MK;
                if (w > mw) t.setScale(mw / w);
            }
            var q = b.P(x, y);
            t.setPosition(q.x, q.y + TY * size);
            node.addChild(t, o.z || 6);
            return t;
        };
        /** Vien `name` (9-slice ngang) rong `wm` px mockup, cao nguyen anh, tam (x, y) mockup. */
        b.pillW = function (name, z, x, y, wm, k) {
            var a = S[name], sp;
            k = k || 1;
            if (NINE[name] && Math.abs(wm * KS / k - a[0]) > 1) sp = TH.slice9('th_sh_' + name, wm / MK / k, a[1] * PX);
            else sp = TH.img('th_sh_' + name);
            if (k !== 1) sp.setScale(sp.getScale() * k);
            sp.setPosition(b.P(x, y));
            node.addChild(sp, z || 3);
            return sp;
        };
        b.hit = function (name, x0, y0, x1, y1, cb) {
            var a = b.P(x0, y1), c = b.P(x1, y0);
            b.hits.push({ n: name, r: cc.rect(a.x, a.y, c.x - a.x, c.y - a.y), cb: cb });
        };
        /** O cham phu manh `name` dat tai (x, y) mockup (mac dinh tam cua no). */
        b.hitPiece = function (hname, name, cb, pad, x, y) {
            var s = S[name], hw = s[0] / 2 / KS + (pad || 0), hh = s[1] / 2 / KS + (pad || 0);
            x = (x === undefined) ? s[2] : x; y = (y === undefined) ? s[3] : y;
            b.hit(hname, x - hw, y - hh, x + hw, y + hh, cb);
        };
        b.find = function (p) {
            for (var i = 0; i < b.hits.length; i++) if (cc.rectContainsPoint(b.hits[i].r, p)) return b.hits[i];
            return null;
        };
        return b;
    }
    // Montserrat: tam hop nhan cao hon tam net chu HOA ~TY x co chu (do tren harness) -> bu lai
    var TY = 0;

    function bump(sp) {
        if (!sp) return;
        var k = sp.getScale();
        sp.stopAllActions();
        sp.runAction(cc.sequence(cc.scaleTo(0.06, k * 0.93), cc.scaleTo(0.08, k)));
    }

    /** Quang sang tho: opacity 255 <-> `lo` chu ky 2 x `t` giay. */
    function breathe(sp, lo, t) {
        sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(t, lo).easing(cc.easeSineInOut()),
                                                  cc.fadeTo(t, 255).easing(cc.easeSineInOut()))));
    }

    /**
     * Anh kim loe qua mot la / tranh: ban sao `g` (cung khung) cong sang, chop sang roi tat moi ~4,5 s, lech pha `d0`.
     * `flash` >= 0: loe manh mot lan luc do (mon vua doi), dinh `peak`. `mk()` tao ban sao (ti le 1, con cua `sp`).
     */
    function glint(sp, mk, d0, flash, peak) {
        var cs = sp.getContentSize(), g = mk();
        g.setPosition(cs.width / 2, cs.height / 2);
        TH.fx.additive(g);
        g.setOpacity(0);
        sp.addChild(g, 1);
        if (flash >= 0) {
            var f = mk();
            f.setPosition(cs.width / 2, cs.height / 2);
            TH.fx.additive(f);
            f.setOpacity(0);
            sp.addChild(f, 2);
            f.runAction(cc.sequence(cc.delayTime(flash), cc.fadeTo(0.06, peak || 150), cc.fadeOut(0.42), cc.removeSelf()));
        }
        g.runAction(cc.sequence(cc.delayTime(d0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.22, 95).easing(cc.easeSineOut()),
                                                     cc.fadeTo(0.5, 0).easing(cc.easeSineIn()), cc.delayTime(3.8))));
        })));
    }
    function mkFrame(f) { return function () { return new cc.Sprite(f); }; }
    function mkImg(key) { return function () { var q = TH.img(key); q.setScale(1); return q; }; }

    /* ================================================================== *
     * BANG CUA HANG - bo cuc (px mockup cat 1536x864, do tren tk_shop_backs / tk_shop_tables)
     * ================================================================== */
    var _cur = null;

    // chu: co (du, Montserrat ExtraBold) + mau lay mau tren mockup
    var C_NAME = [250, 226, 156], C_INUSE = [150, 228, 62], C_FREE = [224, 246, 149], C_BEIGE = [250, 240, 178];
    var SZ = { wallet: 18, tab: 19.8, name_b: 25.3, name_t: 30.8, price: 19.5, t_price: 19.5, buy: 28,
               grid: 12.4, gpill: 13.6, gpill_s: 12.2, inuse: 11.8, row: 14.6, rpill: 11.6, rib: 15 };
    // khung chung
    var WALLET_TX = [242.5, 178.5], TAB_W = 368, TAB_X = [588, 956], TAB_TX = [593.5, 954], TAB_TY = 202.5;
    // tab CARD BACKS: luoi 4 x 2 (tam la lung, cao la, tam ten, tam vien) - hai hang mockup lech nhau chut
    var TILE_X = [774, 965.5, 1156, 1349], TILE_Y = [341, 599], TILE_H = 172;
    // khung atlas la Harlem 144 x 202 px, la thay duoc cao 194 px (le bong) -> cao la THAY = 0,96 cao khung
    var VIS = 0.96;
    var GNAME_Y = [443, 703], GPILL_Y = [477, 742];
    // quat 3 la tren be: [tam x, tam y, cao KHUNG la, goc] (lung trai, lung phai) + Q co giua [x, y, cao khung]
    // (do mep la tren mockup: lung cao ~218 px thay, nghieng 11-12 do; Q cao 260 px thay)
    var FAN = [[226, 424, 239, -12], [528, 424, 239, 12]], FAN_Q = [377.5, 408, 271];
    // ten mon (tam net chu) + tia vang hai ben (le ngang, lech doc so voi tam chu)
    var NAME_B = [380, 617], DECO_B = [13, 9.5], NAME_T = [460.5, 274.5], DECO_T = [15, 3.5];
    // vien gia: [tam x, tam y, lech chu x, lech chu y, ti le]; nut: [tam x, tam y, lech chu y]. Tab ban dung LAI vien
    // gia tab lung x1,065 (cung kieu; manh cat tu mockup ban dinh chan ban)
    var PRICE_B = [379, 670.5, 27.5, 1.5, 1], BUY_B = [380.5, 741, -5];
    var PRICE_T = [456.5, 678.5, 33, 1, 1.065], BUY_T = [457.5, 744, -4];
    // tab TABLES: 5 hang (mep tren / cao / tam ten / tam vien tung hang nhu mockup), anh nho, ten, vien
    var ROW_X = [834, 1453], ROW_T = [251, 356, 457, 562, 670], ROW_H = [100, 96, 95, 100, 100];
    var RNAME_Y = [273.5, 378, 478.5, 583, 692], RPILL_Y = [314, 419.5, 520.5, 623.5, 735];
    var THUMB_X = 967, RNAME_X = 1112.5;
    // 2 vien: bac (tam x, rong, k) + trang thai (tam x). Bo kieu 3 vien SELECTED cua hang 4 mockup (anh 04/11).
    var TIER2 = [1181, 140, 1];
    var ST2 = { inuse: 1337.5, owned: 1350.5, price: 1345.5 };
    // 3 la tren anh nho: lech tam cum la so voi tam anh (px mockup) + cao la; tranh to: tam cum + cao la
    var THUMB_CARDS = [3, -3.5, 35], PREV_CARDS = [460, 494, 72];
    var ROW_CARDS = [['QS', 'AH', 'TD'], ['KS', 'AH', '7D'], ['JS', 'KH', '9D'], ['QS', 'AH', 'TD'], ['QS', 'AH', 'KD']];
    var RIB_INK = [C_FREE, [255, 240, 214], [20, 18, 26], [32, 9, 0], [255, 255, 255]];
    var RIB_SH = [SH_DARK, [60, 24, 4], null, null, [40, 20, 70]];       // ruy bang toi: chu sang co bong
    var TIER_INK = [C_FREE, [251, 238, 210], C_WHITE, [32, 9, 0], C_WHITE];
    var TIER_SH = [SH_DARK, SH_DARK, [20, 20, 30], [255, 230, 150], [40, 20, 70]];

    TH.openShop = function (layer, opts) {
        opts = opts || {};
        if (_cur && _cur.alive()) _cur.close();

        var W = layer.W || cc.winSize.width, H = layer.H || cc.winSize.height;
        var zs = (typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 20000;
        var root = new cc.Node();
        layer.addChild(root, zs);
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, 255), W, H);
        scrim.setOpacity(0);
        root.addChild(scrim, 0);
        scrim.runAction(cc.fadeTo(0.15, DIM));
        // bang nam trong node rieng (hoat canh bat ra quanh TAM man, nen mo dung yen)
        var panel = new cc.Node();
        panel.setPosition(W / 2, H / 2);
        root.addChild(panel, 1);
        var inner = new cc.Node();
        inner.setPosition(-W / 2, -H / 2);
        panel.addChild(inner);
        // khung (co dinh) + noi dung (dung lai): noi dung neo tam man de truot nhe quanh tam
        var frame = new cc.Node();
        inner.addChild(frame, 0);
        var body = new cc.Node();
        body.setPosition(W / 2, H / 2);
        inner.addChild(body, 1);
        var content = new cc.Node();
        content.setPosition(-W / 2, -H / 2);
        body.addChild(content);

        var closed = false, BF = builder(W, H, frame), B = builder(W, H, content), api = null;
        var tabs = null, wallet = null;
        var st = {
            tab: (opts.tab === 'tables') ? 'tables' : 'backs',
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
            BF.piece('frame', 0);
            BF.piece('wallet', 2);
            wallet = BF.tx(fmt(CardProfile.coins()), SZ.wallet, WALLET_TX[0], WALLET_TX[1], { c: C_BEIGE, maxW: 150 });
            var cl = BF.piece('close', 3);
            BF.hitPiece('close', 'close', function () { bump(cl); close(); }, 10);
            BF.hit('tab_backs', TAB_X[0] - TAB_W / 2, 206 - 36, TAB_X[0] + TAB_W / 2, 206 + 36, function () { setTab('backs'); });
            BF.hit('tab_tables', TAB_X[1] - TAB_W / 2, 206 - 36, TAB_X[1] + TAB_W / 2, 206 + 36, function () { setTab('tables'); });
            tabs = new cc.Node();
            frame.addChild(tabs, 3);
        }

        /**
         * Dai tab: tab dang mo = pill cam bong (chu trang), tab kia = pill den (chu kem). HAI O TAB CO DINH cung be ngang
         * TAB_W (px mockup), chu cung cho - doi tab chi doi mau pill, khong xe dich.
         */
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var TB = builder(W, H, tabs);
            var L = [['backs', 'CARD BACKS'], ['tables', 'TABLES']];
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], x = TAB_X[i], key = on ? 'tab_on' : 'tab_off';
                var sp = TB.piece(key, on ? 2 : 1, x, 206);
                var kx = PX * TAB_W * KS / S[key][0], ky = PX;
                sp.setScaleX(kx);
                TB.tx(L[i][1], SZ.tab, TAB_TX[i], TAB_TY, { c: on ? C_WHITE : C_BEIGE, shc: on ? [96, 30, 0] : SH_DARK, shy: 1.8, maxW: TAB_W - 40, z: 4 });
                if (on && pop) {
                    sp.setScale(kx * 0.94, ky * 0.94);
                    sp.runAction(cc.scaleTo(0.2, kx, ky).easing(cc.easeBackOut()));
                }
            }
        }

        /* ================= COT TRAI: ten + gia + nut ================= */
        /** Ten mon to (vang kem vien toi) + hai chum tia vang hai ben, dat sat hai dau chu. */
        function bigName(s, size, c, d) {
            var t = B.tx(s, size, c[0], c[1], { c: C_NAME, outline: [64, 30, 4], ow: 1.2, shc: [10, 4, 0], shy: 2.4, maxW: 440 });
            var hw = t.getContentSize().width * t.getScaleX() * MK / 2;
            var gl = B.piece('deco_l', 2, c[0] - hw - d[0] - S.deco_l[0] / KS / 2, c[1] + d[1]);
            var gr = B.piece('deco_r', 2, c[0] + hw + d[0] + S.deco_r[0] / KS / 2, c[1] + d[1]);
            if (d === DECO_T) { gl.setScale(gl.getScale() * 0.92); gr.setScale(gr.getScale() * 0.92); }
            return t;
        }

        /**
         * Gia + nut duoi tranh xem truoc. Chua co: vien gia + BUY (thieu tien: gia do, bam = rung). Da co: vien gia doi
         * thanh vien OWNED cung co (che kin chan de tranh ban) + nut USE; dang dung: OWNED + vien IN USE xanh to thay nut.
         */
        function buyBlock(kind, id, it, pp, bp, pkey, bkey) {
            if (!it.owned) {
                var pp0 = B.piece(pkey, 2, pp[0], pp[1]);
                if (pp[4] !== 1) pp0.setScale(pp0.getScale() * pp[4]);
                B.tx(fmt(it.price), kind === 'back' ? SZ.price : SZ.t_price, pp[0] + pp[2], pp[1] + pp[3], { c: it.poor ? C_RED : C_WHITE, maxW: 170 });
            } else {
                B.pillW('pill_owned', 2, pp[0], pp[1], 232 * pp[4], 1.08 * pp[4]);
                B.tx('OWNED', SZ.price * 0.92, pp[0], pp[1] + 1, { c: C_BEIGE });
            }
            if (it.using) {
                inUse(bp[0], bp[1], 1.75);
                return;
            }
            var b = B.piece(bkey, 3, bp[0], bp[1]);
            B.tx(it.owned ? 'USE' : 'BUY', SZ.buy, bp[0], bp[1] + bp[2], { c: C_WHITE, shc: [40, 10, 0], shy: 2.6, outline: [70, 22, 0], ow: 1.4 });
            B.hitPiece('buy', bkey, function () { bump(b); act(kind, id, it); }, 0, bp[0], bp[1]);
        }

        /** Mon dang dung: vien xanh "IN USE" (manh vien cua mockup, phong `k`) thay cho nut. */
        function inUse(x, y, k) {
            var p = B.piece('pill_inuse', 3, x, y);
            p.setScale(PX * k);
            B.tx('IN USE', SZ.inuse * k, x + 18.5 * k, y + 0.5, { c: C_INUSE, shc: [8, 30, 4] });
        }

        /* ================= tab CARD BACKS ================= */
        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            var it = info('back', id);
            var gl = B.piece('b_glow', 1);
            breathe(gl, 200, 1.8);
            B.piece('ped', 2);
            fan(id, fresh);
            bigName(itemName('back', id), SZ.name_b, NAME_B, DECO_B);
            buyBlock('back', id, it, PRICE_B, BUY_B, 'pricepill', 'buy');
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai: la lung THAT (cao TILE_H), ten, MOT vien trang thai (IN USE / OWNED / gia); mon dang xem = vien sang. */
        function tile(i) {
            var id = BACK_ORDER[i], it = info('back', id), r = i < 4 ? 0 : 1, x = TILE_X[i % 4], y = TILE_Y[r];
            var bf = backFrame(id), cw = TILE_H * 0.714;
            if (bf) {
                var sp = new cc.Sprite(bf);
                sp.setScale(TILE_H / VIS / MK / sp.getContentSize().height);
                sp.setPosition(B.P(x, y));
                content.addChild(sp, 3);
                cw = sp.getContentSize().width * sp.getScale() * MK * (136 / 144);
            }
            if (it.pick) {
                // vien sang cam-vang cua mockup, keo vua la that (le quang ~ nhu mockup)
                var g = B.piece('sel_glow', 4, x, y);
                g.setScaleX(PX * (cw + 30) * KS / S.sel_glow[0]);
                g.setScaleY(PX * (TILE_H + 32) * KS / S.sel_glow[1]);
                breathe(g, 165, 1.1);
            }
            B.tx(itemName('back', id), SZ.grid, x, GNAME_Y[r], { c: C_WHITE, maxW: 182 });
            var py = GPILL_Y[r];
            // vien trang thai luon dung ban chat (anh 04/11: "chon ban khac thi khong doi nhan thanh selected - da mua
            // dau ma chon"): mon dang xem chi them vien sang + doi tranh, khong con vien SELECTED
            if (it.using) {
                B.piece('pill_inuse', 3, x, py);
                B.tx('IN USE', SZ.inuse, x + 18.5, py, { c: C_INUSE, shc: [8, 30, 4] });
            } else if (it.owned) {
                B.piece('pill_owned', 3, x, py);
                B.tx('OWNED', SZ.gpill_s, x, py, { c: C_BEIGE, maxW: 140 });
            } else {
                B.piece('pill_price', 3, x, py);
                B.tx(fmt(it.price), SZ.gpill, x + 20, py, { c: it.poor ? C_RED : C_WHITE, maxW: 100 });
            }
            B.hit('tile' + i, x - 92, y - TILE_H / 2 - 6, x + 92, py + 22, function () { focus('back', id); });
        }

        /**
         * Quat 3 la tren be: lung `id` trai / phai (khung THAT CardSkins.backImgFrame) + Q co THAT o giua. SONG: ca quat bong
         * nhe len xuong; doi lung = hai la NAY ra + Q nay len; anh kim loe qua tung la + sao lap lanh.
         */
        function fan(id, fresh) {
            var bf = backFrame(id);
            var c0 = B.P(FAN_Q[0], FAN_Q[1] + 10);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 3);
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(1.8, 0, 2.4).easing(cc.easeSineInOut()),
                                                        cc.moveBy(1.8, 0, -2.4).easing(cc.easeSineInOut()))));
            for (var i = 0; bf && i < FAN.length; i++) {
                var c = FAN[i], sp = new cc.Sprite(bf), q = B.P(c[0], c[1]);
                var k = c[2] / MK / sp.getContentSize().height;
                sp.setScale(k);
                sp.setRotation(c[3]);
                sp.setPosition(q.x - c0.x, q.y - c0.y);
                hold.addChild(sp, i);
                if (fresh) {
                    sp.setScale(k * 1.12);
                    sp.runAction(cc.sequence(cc.delayTime(0.03 + i * 0.09), cc.scaleTo(0.26, k).easing(cc.easeSineOut())));
                }
                glint(sp, mkFrame(bf), 1.4 + i * 1.7, fresh ? 0.03 + i * 0.09 : -1);
            }
            var qf = cardFrame('QH');
            if (qf) {
                var Q = new cc.Sprite(qf), qq = B.P(FAN_Q[0], FAN_Q[1]), kq = FAN_Q[2] / MK / Q.getContentSize().height;
                Q.setScale(kq);
                Q.setPosition(qq.x - c0.x, qq.y - c0.y);
                hold.addChild(Q, 2);
                if (fresh) {
                    Q.setScale(kq * 0.88);
                    Q.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, kq).easing(cc.easeBackOut())));
                }
                glint(Q, mkFrame(qf), 3.0, fresh ? 0.1 : -1, 110);
            }
            TH.fx.twinkle(content, c0.x, c0.y + 6, 330 / MK, 230 / MK, 5, 0.75, 0, 0.8, 0.4);
            if (fresh) TH.fx.stars(content, c0.x, c0.y, 6, 7, 160 / MK, 0.12, 0.8);
        }

        /* ================= tab TABLES ================= */
        function buildTables(fresh) {
            var id = st.pick.felt, k = FELT_ORDER.indexOf(id);
            if (k < 0) { k = 0; id = FELT_ORDER[0]; }
            var it = info('felt', id);
            // den roi + quang quanh ban: cong sang, nhuom cam (lop Codex tach ra nhat mau hon mockup)
            var gl = B.piece('t_glow', 1);
            TH.fx.additive(gl);
            gl.setColor(cc.color(255, 182, 96));
            breathe(gl, 205, 1.9);
            B.piece('divider', 1);
            bigName(itemName('felt', id), SZ.name_t, NAME_T, DECO_T);
            ribbon(k);
            preview(id, fresh);
            buyBlock('felt', id, it, PRICE_T, BUY_T, 'pricepill', 't_buy');
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /** Ruy bang bac duoi ten (GOLD = manh mockup, bac khac = kit Codex cung khuon). */
        function ribbon(k) {
            var key = has('rib_' + TIER_KEY[k]) ? 'rib_' + TIER_KEY[k] : 'rib_gold';
            B.piece(key, 3, S.rib_gold[2], S.rib_gold[3]);
            B.tx(TIER[k], SZ.rib, 459, 323.5, { c: RIB_INK[k], sh: !!RIB_SH[k], shc: RIB_SH[k] || SH_DARK, maxW: 150, z: 7 });
        }

        /**
         * Tranh ban to: tranh ban (GOLDEN SWING = manh mockup, ban khac = kit Codex cung khuon) + 3 la THAT. Doi ban =
         * tranh nay ra + bai roi xuong mat ban + sao bung; anh kim loe qua tranh moi ~5 s.
         */
        function preview(id, fresh) {
            var key = has('prev_' + id) ? 'prev_' + id : 'prev_carpet';
            var s = S[key], c0 = B.P(s[2], s[3]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 2);
            var pic = TH.img('th_sh_' + key);
            hold.addChild(pic, 1);
            var cp = B.P(PREV_CARDS[0], PREV_CARDS[1]);
            var dc = cards3(hold, ['QS', 'AH', 'TD'], cp.x - c0.x, cp.y - c0.y, PREV_CARDS[2] / MK, 2);
            glint(pic, mkImg('th_sh_' + key), 1.6, fresh ? 0.12 : -1, 80);
            if (fresh) {
                hold.setScale(0.93);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                var p = dc.getPosition();
                dc.setPosition(p.x, p.y + 16);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.22, p.x, p.y).easing(cc.easeSineOut()), cc.fadeIn(0.18))));
                TH.fx.stars(content, c0.x, c0.y, 6, 8, 220 / MK, 0.14, 0.9);
            }
            TH.fx.twinkle(content, c0.x, c0.y + 20, 560 / MK, 230 / MK, 5, 0.8, 0, 0.75, 0.5);
        }

        /**
         * 3 la THAT cua bo bai dang choi xoe nhu mockup: la trai nghieng trai, giua dung nho len, la phai nghieng phai,
         * la sau de len la truoc. Tam (x, y), cao la `h` - don vi cua `parent`.
         */
        function cards3(parent, ids, x, y, h, z) {
            var nd = new cc.Node();
            nd.setPosition(x, y);
            nd.setCascadeOpacityEnabled(true);
            parent.addChild(nd, z);
            for (var i = 0; i < 3; i++) {
                var f = cardFrame(ids[i]);
                if (!f) continue;
                var sp = new cc.Sprite(f);
                sp.setScale(h / sp.getContentSize().height);
                sp.setRotation((i - 1) * 9);
                sp.setPosition((i - 1) * h * 0.64, i === 1 ? h * 0.04 : -h * 0.03);
                nd.addChild(sp, i);
            }
            return nd;
        }

        /** Hang ban: khung (dang xem = vien sang), anh nho + 3 la that, ten, vien bac + vien trang thai. */
        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), y0 = ROW_T[i];
            var r = [ROW_X[0], y0, ROW_X[1], y0 + ROW_H[i]], cy = y0 + ROW_H[i] / 2;
            if (it.pick) B.nine('row_sel', 2, [r[0] - 12, r[1] - 10, r[2] + 11, r[3] + 7]);
            else B.nine('row', 1, [r[0] - 4, r[1] - 3, r[2] + 3, r[3] + 3]);
            var tk = 'thumb' + i, th = S[tk];
            var tp = B.piece(tk, 3, THUMB_X, cy);
            // con cua anh nho: toa do / cao theo px anh
            cards3(tp, ROW_CARDS[i], th[0] / 2 + THUMB_CARDS[0] * KS, th[1] / 2 - THUMB_CARDS[1] * KS, THUMB_CARDS[2] * KS, 1);
            B.tx(itemName('felt', id), SZ.row, RNAME_X, RNAME_Y[i], { ax: 0, c: [250, 246, 230], maxW: ROW_X[1] - 16 - RNAME_X });
            // 2 vien moi hang (bac + trang thai that: IN USE / OWNED / gia) - hang dang xem chi them vien sang, khong
            // con vien SELECTED thu ba (anh 04/11: "da mua dau ma chon")
            var py = RPILL_Y[i];
            B.pillW('tier_' + TIER_KEY[i], 3, TIER2[0], py, TIER2[1], TIER2[2]);
            B.tx(TIER[i], SZ.rpill, TIER2[0], py, { c: TIER_INK[i], shc: TIER_SH[i], shy: i === 3 ? -1 : 1.4, maxW: TIER2[1] - 22, z: 7 });
            if (it.using) {
                B.piece('t_inuse', 3, ST2.inuse, py);
                B.tx('IN USE', SZ.rpill, ST2.inuse + 17.5, py, { c: C_INUSE, shc: [8, 30, 4] });
            } else if (it.owned) {
                B.pillW('t_owned', 3, ST2.owned, py, 141, 1);
                B.tx('OWNED', SZ.rpill, ST2.owned, py, { c: C_BEIGE });
            } else {
                B.pillW('t_price', 3, ST2.price, py, 149, 1);
                B.tx(fmt(it.price), SZ.rpill + 1.6, ST2.price + 18, py, { c: it.poor ? C_RED : C_WHITE, maxW: 80 });
            }
            B.hit('row' + i, r[0], r[1], r[2], r[3], function () { focus('felt', id); });
        }

        /* -- hanh dong ------------------------------------------------------ */
        function focus(kind, id) {
            if (st.pick[kind] === id) return;
            st.pick[kind] = id;
            rebuild(true);
        }

        /** Nut duoi tranh: co roi thi DUNG; chua co: du tien = mua + dung luon, thieu = rung (gia da do). */
        function act(kind, id, it) {
            if (it.owned) { use(kind, id); return; }
            if (it.poor || !CardSkins.buy(kind, id)) { rebuild(); shake(); return; }
            use(kind, id);
        }

        function use(kind, id) {
            if (!CardSkins.select(kind, id)) return;
            rebuild();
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

        function find(p) { return BF.find(p) || B.find(p); }

        function close() {
            if (closed) return;
            closed = true;
            if (root.getParent()) root.removeFromParent(true);
            if (_cur === api) _cur = null;
            if (opts.onClose) opts.onClose();
        }

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !closed; },
            onTouchEnded: function (touch) {
                if (closed) return;
                // cham ra NGOAI khung KHONG dong (anh 03/11, Pusoy: "gui shop touch ra ngoai ko tat gui"): chi X / Back
                var p = touch.getLocation(), h = find(p);
                if (h) h.cb(p);
            }
        }), root);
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
            /** Bam nut BUY / USE duoi tranh cua mon `id` (mac dinh mon dang xem o tab dang mo). */
            buy: function (kind, id) {
                kind = kind || (st.tab === 'backs' ? 'back' : 'felt');
                id = id || st.pick[kind];
                act(kind, id, info(kind, id));
            },
            /** o cham: khung (close, tab_backs, tab_tables) + noi dung (buy, tile<i>, row<i>) */
            hits: function () { return BF.hits.concat(B.hits); }
        };
        _cur = api;
        return api;
    };

    /** Cua hang Harlem dang mo (cho harness / phim back ngoai). */
    TH.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

})();
