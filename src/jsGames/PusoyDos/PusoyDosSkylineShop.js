/**
 * Pusoy Dos - PusoyDosSkylineShop.js - cua hang lung bai / ban MANILA SKYLINE NIGHTS (PusoyDosSkyline.openShop),
 * anh duyet mockup 03/11/2026. Chi dung PusoyDosSkyline.add va dinh nghia ham tren PusoyDosSkyline; KHONG sua file
 * dung chung. Viet ES5 (SpiderMonkey JSB). Mo duoc tren ca sanh (PusoyDosLobby.openShop) lan ban (dong SHOP menu).
 *
 * Hai tab theo hai mockup anh duyet (card-reskin-art/gen):
 *   - tab CARD BACKS  pd_shop_backs   (2 lung + Q co tren be kinh + quang chanh, ten, gia, BUY; luoi 8 lung)
 *   - tab TABLES      pd_shop_tables  (ten + ruy bang bac, tranh ban to + quang den, gia, BUY; 5 hang ban)
 * Luat cua hang game bai (anh 03/11):
 *   - MOT khung (khung + tam SHOP, vi, X, dai tab, o luoi ben phai - cua mockup pd_shop_backs) dung MOT lan; doi tab
 *     chi dung lai node noi dung. Hai tab rong bang nhau. Vien gia + nut BUY / USE dung YEN mot cho o ca hai tab
 *     (cot trai chung) - tab TABLES vi vay thu tranh ban vua cot trai, 5 hang ban nam trong o luoi ben phai.
 *   - Moi o lung cung co: la lung THAT (pds_back_<id>) + ten (1-2 dong) + MOT vien trang thai; "dang chon" chi bang
 *     vien chanh sang (hang ban cung vay - bo vien SELECTED cua mockup).
 *   - La bai tren tranh ban / anh nho = khung THAT cua bo bai (pds_<ma>), la in san trong mockup da xoa (clean_thumbs).
 *   - Cham ra NGOAI khung KHONG dong - chi nut X va phim back cung (`_onBack`).
 * Khong co mockup hop xac nhan: BUY = mua + dung luon khi du tien; thieu tien thi gia do + rung bang, khong lam gi.
 *
 * Manh cat tu tam tach Codex cua chinh mockup (scratch-mh/pusoydos-reskin-art/shop/cut_shop.py), luu x1,8 px moi diem;
 * toa do lay THANG tu mockup (px tren anh cat 1536x864, goc tren-trai) qua `_at()` - bang can giua man. Nut X / BUY /
 * tab / IN USE = kit popup cua core (pds_ui_close, pds_ui_btn_lime(_l) / dark) - cung manh voi mockup. Tranh ban to
 * cua 4 ban kia + ruy bang 4 bac kia = kit Codex cung khuon (shop/cut_kit.py). Chu Inter (PusoyDosSkyline.text).
 *
 * Logic giu nguyen cua hang chung: CardSkins.BACKS / FELTS (id khong doi), gia CardSkins.price (lung 1.200, ban 2.400,
 * SKYLINE + SKYLINE NIGHTS mien phi), owns / buy / select / selected, vi CardProfile. Ten lung / ban lay tu CardSkins
 * (PusoyDosSkyline.install doi ten; ngoai Pusoy Dos thi lay BACK_NAME / FELT cua core).
 */
(function () {

    var PD = PusoyDosSkyline;
    var PX = PD.PX;
    var MK = PD.MK;                         // px mockup / diem thiet ke
    var KS = 1.8 / MK;                      // px anh / px mockup
    var DIM = 165;                          // nen mo sau cua hang (mockup: sanh con ~35 % sang)

    /* -- manh anh: [w, h, cx, cy] (px anh, da gom dem 3 px; tam tren mockup cat 1536x864) - shop/pieces.json -- */
    var S = {
        /*S*/
        b_halo: [308, 255, 374.5, 418], b_inuse: [175, 65, 781, 490.5], b_owned: [175, 65, 1336, 490.5],
        b_ped: [535, 137, 372, 571], b_price: [178, 66, 1150.5, 490], b_sel: [196, 227, 965, 618],
        f_frame: [1534, 851, 768.5, 438.5], f_inset: [865, 605, 1052.5, 534.5], f_wallet: [271, 102, 213, 176],
        l_price: [428, 64, 372.5, 690], prev_carpet: [721, 381, 423, 572], prev_casino: [721, 381, 423, 572],
        prev_garden: [721, 381, 423, 572], prev_green: [721, 381, 423, 572], prev_ocean: [721, 381, 423, 572],
        rib_bronze: [296, 83, 437, 353], rib_diamond: [328, 115, 437, 353], rib_free: [296, 83, 437, 353],
        rib_gold: [296, 83, 437, 353], rib_silver: [296, 83, 437, 353], t_bronze: [167, 63, 1144.5, 436.5],
        t_diamond: [222, 69, 1167.5, 772], t_free: [163, 63, 1141.5, 329.5], t_gold: [142, 64, 1131.5, 656],
        t_halo: [397, 227, 422, 522.5], t_inuse: [163, 63, 1369.5, 329.5], t_owned: [164, 63, 1372, 436.5],
        t_price: [181, 65, 1368, 543.5], t_row: [710, 124, 1124, 310.5], t_rowsel: [728, 148, 1124.5, 640],
        t_silver: [167, 65, 1144.5, 543.5], t_thumb0: [283, 116, 927.5, 318], t_thumb1: [283, 116, 928, 423.5],
        t_thumb2: [283, 116, 928.5, 530.5], t_thumb3: [283, 116, 929.5, 641], t_thumb4: [283, 116, 928, 757]
        /*/S*/
    };
    var NINE = { t_row: [60, 0, 60, 0], t_rowsel: [80, 0, 80, 0] };     // 9-slice ngang (ins px anh)
    var HALF = { b_halo: 1, t_halo: 1 };    // quang sang mem luu nua co (s = 2)
    (function () {
        var m = {}, k;
        for (k in S) {
            m['pds_sh_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['pds_sh_' + k].ins = NINE[k];
            if (HALF[k]) m['pds_sh_' + k].s = 2;
        }
        PD.add(m);
    })();

    /* -- thu tu bay hang (= thu tu mockup) + bac -------------------------------------------------------- */
    // lung: SKYLINE, NEON LIME, SAMPAGUITA, MANILA BAY, JEEPNEY CHROME, GOLDEN PEARL, MAYON SUNRISE, DIAMOND DOS
    var BACK_ORDER = ['red', 'paw', 'unicorn', 'cake', 'shield', 'xmas', 'dots', 'diamond'];
    // ban: SKYLINE NIGHTS FREE, MAKATI SUNSET BRONZE, MANILA BAY MOON SILVER, PENTHOUSE GOLD GOLD, PEARL OF THE ORIENT DIAMOND
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var TIER_KEY = ['free', 'bronze', 'silver', 'gold', 'diamond'];
    // 2 la that tren moi ban (mockup: K-chuon A-co, Q-co K-bich, A-chuon 2-ro, K-chuon A-co, Q-chuon A-ro)
    var TABLE_CARDS = [['KC', 'AH'], ['QH', 'KS'], ['AC', '2D'], ['KC', 'AH'], ['QC', 'AD']];

    var C_WHITE = [255, 255, 255], C_INK = [14, 16, 34], C_RED = [255, 84, 84], C_LIME = [141, 198, 63];
    function col(a) { return cc.color(a[0], a[1], a[2]); }

    /* -- bo cuc (px mockup cat 1536x864) ---------------------------------------------------------------- */
    // khung chung: vi [chu trai x, tam y, co], X [tam x, y, ti le kit, ban kinh cham], 2 tab [tam x], tam y, rong / cao NHIN THAY
    var WAL = [182, 175, 20.8];
    var CLOSE = [1409.5, 178, 0.94, 36];
    var TAB_X = [585, 949], TAB_Y = 200.5, TAB_W = 362, TAB_H = 76, TAB_TS = 22.2, TAB_TX = 0, TAB_TY = 0;   // chu GIUA tab (do harness, luat 22)
    // cot trai chung: tam x, vien gia [x, y, co chu, dx chu], nut [x, y, rong du, cao du, co chu, kit, dy chu]
    var LEFT_X = 372.5;
    var PRICE = [372.5, 690, 19.1, 28.5, 3];
    // + dx chu: mockup ve chu BUY lech phai ~8 px - luat 22 (thang hang do bang harness) -> chu GIUA nut
    var BUY = [372.5, 770, 225.6, 55.6, 36, 'lime_l', -1.7, 0];
    // tab CARD BACKS: ten mon [x, y, co]; quat 3 la: tam giu + [x, y, cao la, goc, 'B'|'Q', lac (do)]
    // luat 22: ten va quat CANH GIUA cot (mockup lech phai 5 / 11,4 px; do hop quat tren dump harness: shop/align.py)
    var NAME_B = [LEFT_X, 650.5, 29.1];
    var FAN_C = [368.6, 405];
    var FAN = [[259.4, 419, 252, -15.2, 'B', 1.6], [357.6, 386, 252.5, -6.9, 'B', 0], [481.6, 415, 268, 13.3, 'Q', -1.6]];   // shop/fan_fit.py - 11,4
    // luoi 8 o: tam x 4 cot, dinh la 2 hang, cao la, rong o, ten / vien duoi dinh la
    var CELL_X = [777, 965.5, 1150, 1333], CELL_TOP = [257, 521], CARD_H = 182, CELL_W = 182, NAME_DY = 202, PILL_DY = 233;
    var CELL_TS = 12.4;
    // vien chanh b_sel: duong neon [rong, cao] quanh la mockup 139 x 175, le [ngang, doc] ngoai la, tam manh lech duoi duong neon
    var SEL = [149, 184, 10, 9, 4];
    // vien trang thai (moi tab mot bo manh): co chu, dy chu, dx chu IN USE (sau dau tick), dx so (sau dong xu)
    var PILL = { b: { ts: 12.8, ty: 0, inuseTX: 20, ownTX: 2, priceTX: 12 }, t: { ts: 12.6, ty: 0, inuseTX: 1, ownTX: 0, priceTX: 11 } };
    // tab TABLES: ten [x, y, co], ruy bang [x, y, co chu, dy chu]; tranh to = manh prev_<id> (tam mockup PREV_M) thu
    // PREV_K cho lot cot trai, tam dat o PREV_C; 2 la that [x, y, cao la] (mockup, quanh tranh goc)
    var NAME_T = [LEFT_X, 291, 33.2];
    var RIB = [LEFT_X, 353, 24, -5.5];
    // dy chu theo TUNG ruy bang = tam mat ruy bang (vang co nep duoi nen mat cao hon tam anh) - do tren anh
    var RIB_TY = [-0.5, -0.5, -0.5, -5.5, 1.0];
    var PREV_M = [423.5, 572], PREV_C = [LEFT_X, 556.4], PREV_K = 0.87, DECAL = [432, 521, 76];
    // 5 hang ban trong o luoi (mep long hang = mockup x 793..1457): x hai mep, dinh hang dau, cao, buoc
    var ROW_X = [661, 1443], ROW_Y0 = 258, ROW_H = 107, ROW_GAP = 4;
    var ROWM = [7, 4, 5, 1], SELM = [15, 16, 14, 11];  // manh t_row / t_rowsel tran ra ngoai long hang [l, t, r, b]
    // tu mep trai hang: anh nho, ten (trai); tam vien bac tung bac; tu mep phai: tam vien trang thai; dy tu dinh hang
    var THUMB_DX = 134.5, THUMB_DY = 54.5, NAME_DX = 279, ROW_NY = 27, ROW_TS = 14.8;
    // tam vien bac tung bac: MEP TRAI cac vien cung mot x (do harness)
    var TIER_DX = [349.5, 351.5, 351.5, 339.5, 378.0], TIER_TX = [0, 0, 0, 0, -4], ROW_PY = 67, STAT_DX = 87.5;
    var TIER_TS = 12.6;
    // chu tren ruy bang / vien bac: mau chu, mau bong, dy bong
    var TIER_INK = [
        { c: [22, 22, 30], sh: [255, 255, 255], dy: -1 }, { c: [40, 18, 6], sh: [255, 214, 170], dy: -1 },
        { c: [22, 24, 34], sh: [255, 255, 255], dy: -1 }, { c: [48, 26, 4], sh: [255, 236, 160], dy: -1 },
        { c: [30, 18, 70], sh: [255, 240, 255], dy: -1 }
    ];
    var RIB_INK = TIER_INK;
    // quang den tranh ban nhuom theo bac (null = giu vang cua mockup)
    var HALO_TINT = [[190, 255, 110], [255, 168, 96], [205, 222, 255], [255, 205, 90], [228, 196, 255]];
    // anh nho t_thumb<i> (bo kit Codex, ban KHONG be, 5 anh cung hop): [tam x, tam y (tu tren), cao la] px anh = giua ni
    var THUMB_CARDS = [[141.5, 57.5, 34], [141.5, 57.5, 34], [141.5, 57.5, 34], [141.5, 57.5, 34], [141.5, 57.5, 34]];

    function fmt(n) {
        var s = '' + Math.abs(n | 0), o = '';
        while (s.length > 3) { o = ',' + s.slice(-3) + o; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + o;
    }

    function backRec(id) {
        for (var i = 0; i < CardSkins.BACKS.length; i++) if (CardSkins.BACKS[i].id === id) return CardSkins.BACKS[i];
        return null;
    }
    /** Ten Skyline cua mon (core FELT / BACK_NAME - install chi doi ten ban khi da co anh nen), thieu thi ten CardSkins. */
    function itemName(kind, id) {
        var i;
        if (kind === 'felt') {
            if (PD.FELT[id]) return PD.FELT[id].name;
            for (i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) return CardSkins.FELTS[i].name;
            return id;
        }
        if (PD.BACK_NAME[id]) return PD.BACK_NAME[id];
        var bk = backRec(id);
        return bk ? CardSkins.backName(bk) : id;
    }

    /** Sprite lung `id`: khung atlas pds_back_<id> (sau install), anh Tonk, hoac khung "back" nhuom (CLASSIC). */
    function backSprite(id) {
        var bk = backRec(id), f = bk ? CardSkins.backImgFrame(bk) : null, sp;
        if (f) return new cc.Sprite(f);
        f = CardAssets.backFrame();
        sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var t = bk ? CardSkins.tintOf(bk) : null;
        if (t) sp.setColor(cc.color(t[0], t[1], t[2]));
        return sp;
    }
    /** Khung la ngua `code` ('QH') cua bo bai Skyline (pds_QH), thieu thi khung CardAssets. */
    function faceFrame(code) {
        var f = cc.spriteFrameCache.getSpriteFrame('pds_' + code);
        if (f) return f;
        var R = 'A23456789TJQK', SU = 'CDHS';
        if (typeof TgKit === 'undefined' || !TgKit.card) return null;
        return CardAssets.faceFrame(TgKit.card(SU.indexOf(code.charAt(1)), R.indexOf(code.charAt(0))));
    }

    /** Diem thiet ke cua mot diem tren mockup (anh cat 1536x864) - bang can giua man. */
    function _at(W, H, x, y) { return cc.p(W / 2 + (x - 768) / MK, H / 2 + (432 - y) / MK); }

    /** Bo dung hinh tren mot node: manh (`piece`), chu (`tx`), o cham (`hit`), deu theo toa do mockup. */
    function builder(W, H, node) {
        var b = { hits: [] };
        b.P = function (x, y) { return _at(W, H, x, y); };
        b.add = function (n, z) { node.addChild(n, z || 1); return n; };
        b.piece = function (name, z, x, y) {
            var s = S[name];
            if (!s) return null;
            var sp = PD.img('pds_sh_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Manh 9-slice `name` phu hop chu nhat (x0, y0, x1, y1) mockup. */
        b.nine = function (name, z, r) {
            if (!S[name]) return null;
            var sp = PD.slice9('pds_sh_' + name, (r[2] - r[0]) / MK, (r[3] - r[1]) / MK);
            sp.setPosition(b.P((r[0] + r[2]) / 2, (r[1] + r[3]) / 2));
            node.addChild(sp, z || 1);
            return sp;
        };
        /**
         * Chu Inter, (x, y) = TAM chu tren mockup (ax 0 = x la mep trai).
         * o: { c, ax, sh (false = khong bong), shc, shy, outline, ow, maxW (px mockup), z, bold, black }
         */
        b.tx = function (s, size, x, y, o) {
            o = o || {};
            var t = PD.text(s, size, {
                bold: o.bold, black: o.black, color: col(o.c || C_WHITE), ax: o.ax,
                shadow: o.sh !== false, shadowColor: col(o.shc || [6, 8, 22]), shDY: (o.shy === undefined) ? 1.5 : o.shy,
                outline: o.outline ? col(o.outline) : null, outlineW: o.ow || 1
            });
            t.setCascadeOpacityEnabled(true);       // o / hang hien dan (fade) thi chu mo theo
            if (o.maxW) {
                var w = t.getContentSize().width, mw = o.maxW / MK;
                if (w > mw) t.setScale(mw / w);
            }
            t.setPosition(b.P(x, y));
            node.addChild(t, o.z || 6);
            return t;
        };
        b.hit = function (name, x0, y0, x1, y1, cb) {
            var a = b.P(x0, y1), c = b.P(x1, y0);
            b.hits.push({ n: name, r: cc.rect(a.x, a.y, c.x - a.x, c.y - a.y), cb: cb });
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

    /** Quang sang tho: opacity `hi` (mac dinh 255) <-> `lo` chu ky 2 x `t` giay. */
    function breathe(sp, lo, t, hi) {
        if (!sp) return;
        hi = hi || 255;
        sp.setOpacity(hi);
        sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(t, lo).easing(cc.easeSineInOut()),
                                                  cc.fadeTo(t, hi).easing(cc.easeSineInOut()))));
    }

    /**
     * Anh kim quet qua `sp`: ban sao CONG SANG (con cua sp, cung khung) loe len roi tat, lap moi `per` giay, lech pha
     * `d0` - cac la xep lech pha deu nhau nen vet sang chay ngang qua ca quat. `flash` >= 0: loe manh mot lan luc do.
     */
    function mkFrame(f) { return function () { return f ? new cc.Sprite(f) : new cc.Sprite(); }; }
    function mkImg(key) { return function () { var q = PD.img(key); q.setScale(1); return q; }; }
    function glint(sp, mk, d0, flash, peak, per) {
        var cs = sp.getContentSize(), g = mk();
        g.setPosition(cs.width / 2, cs.height / 2);
        PD.fx.additive(g);
        g.setOpacity(0);
        sp.addChild(g, 1);
        if (flash >= 0) {
            var f = mk();
            f.setPosition(cs.width / 2, cs.height / 2);
            PD.fx.additive(f);
            f.setOpacity(0);
            sp.addChild(f, 2);
            f.runAction(cc.sequence(cc.delayTime(flash), cc.fadeTo(0.06, peak || 170), cc.fadeOut(0.42), cc.removeSelf()));
        }
        var rest = Math.max(0.5, (per || 4.5) - 0.62);
        g.runAction(cc.sequence(cc.delayTime(d0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.2, 110).easing(cc.easeSineOut()),
                                                     cc.fadeTo(0.42, 0).easing(cc.easeSineIn()), cc.delayTime(rest))));
        })));
    }

    /* ================================================================== *
     * BANG CUA HANG
     * ================================================================== */
    var _cur = null;

    PD.openShop = function (layer, opts) {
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
        var frame = new cc.Node();              // khung + vi + o luoi (dung mot lan)
        inner.addChild(frame, 0);
        var body = new cc.Node();               // noi dung tab (dung lai moi lan doi tab / mon)
        body.setPosition(W / 2, H / 2);
        inner.addChild(body, 1);
        var content = new cc.Node();
        content.setPosition(-W / 2, -H / 2);
        body.addChild(content);
        var top = new cc.Node();                // dai tab + X (dung mot lan, tren noi dung)
        inner.addChild(top, 2);

        var closed = false, BF = builder(W, H, frame), BT = builder(W, H, top), B = builder(W, H, content), api = null;
        var tabs = null, wallet = null, buyBtn = null, intro = false, focusHold = null;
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
            BF.piece('f_frame', 0);
            BF.piece('f_inset', 1);
            BF.piece('f_wallet', 2);
            wallet = BF.tx(fmt(CardProfile.coins()), WAL[2], WAL[0], WAL[1], { ax: 0, maxW: 140, shy: 2 });
            // nut X = kit popup (pds_ui_close), co / cho cua X mockup
            var xb = PD.img('pds_ui_close');
            xb.setScale(xb.getScale() * CLOSE[2]);
            xb.setPosition(BT.P(CLOSE[0], CLOSE[1]));
            top.addChild(xb, 3);
            var hr = CLOSE[3];
            BT.hit('close', CLOSE[0] - hr, CLOSE[1] - hr, CLOSE[0] + hr, CLOSE[1] + hr, function () { bump(xb); close(); });
            BT.hit('tab_backs', TAB_X[0] - TAB_W / 2, TAB_Y - TAB_H / 2, TAB_X[0] + TAB_W / 2, TAB_Y + TAB_H / 2,
                   function () { setTab('backs'); });
            BT.hit('tab_tables', TAB_X[1] - TAB_W / 2, TAB_Y - TAB_H / 2, TAB_X[1] + TAB_W / 2, TAB_Y + TAB_H / 2,
                   function () { setTab('tables'); });
            tabs = new cc.Node();
            top.addChild(tabs, 2);
        }

        /**
         * Dai tab = hai vien kit (pds_ui_btn_lime dang mo / pds_ui_btn_dark tab kia - cung manh voi tab mockup), HAI O
         * CO DINH cung be ngang TAB_W, chu cung cho; doi tab chi doi vien (vien moi nay nhe).
         */
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var L = [['backs', 'CARD BACKS'], ['tables', 'TABLES']];
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], q = BT.P(TAB_X[i], TAB_Y);
                var sp = PD.slice9(on ? 'pds_ui_btn_lime' : 'pds_ui_btn_dark', TAB_W / MK + 2 * 3 / 1.8, TAB_H / MK + 2 * 3 / 1.8);
                sp.setPosition(q);
                tabs.addChild(sp, on ? 2 : 1);
                var t = PD.text(L[i][1], TAB_TS, { black: true, outline: on ? col(C_INK) : null, outlineW: 1.2,
                                                   shadowColor: col([6, 8, 22]), shDY: 2 });
                t.setPosition(q.x + TAB_TX / MK, q.y - TAB_TY / MK);
                tabs.addChild(t, 4);
                if (on && pop) {
                    var s0 = sp.getScale();
                    sp.setScale(s0 * 0.94);
                    sp.runAction(cc.scaleTo(0.2, s0).easing(cc.easeBackOut()));
                }
            }
        }

        /**
         * O / hang hien LAN LUOT (luat 19): node rieng dat o tam (x, y) mockup, luc `intro` (mo bang / doi tab) bung tu
         * 0,6 + mo dan, tre theo thu tu `i`. Tra builder ve vao node do (o cham van ghi vao B).
         */
        function cell(i, x, y, z) {
            var q = B.P(x, y), n = new cc.Node(), m = new cc.Node();
            n.setPosition(q);
            m.setPosition(-q.x, -q.y);
            n.addChild(m);
            content.addChild(n, z);
            if (intro) {
                n.setCascadeOpacityEnabled(true);
                m.setCascadeOpacityEnabled(true);
                n.setScale(0.6);
                n.setOpacity(0);
                n.runAction(cc.sequence(cc.delayTime(0.12 + 0.055 * i),
                                        cc.spawn(cc.fadeIn(0.16), cc.scaleTo(0.32, 1).easing(cc.easeBackOut()))));
            }
            return builder(W, H, m);
        }

        /* ================= COT TRAI CHUNG: vien gia + nut (DUNG YEN o ca hai tab) ================= */
        function buyColumn(kind, id, it, fresh) {
            var q = B.P(BUY[0], BUY[1]), b;
            if (it.using) {
                // mon dang dung: vien kinh khoi (kit 'dark') chu chanh "IN USE" thay nut, cung cho; chu sang nhip
                b = PD.button(content, 'dark', 'IN USE', BUY[2], null, { h: BUY[3], size: BUY[4] - 3, color: col(C_LIME), z: 5 });
                b.setPosition(q);
                var ls = b.lb.getScale();
                b.lb.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, ls * 1.07).easing(cc.easeSineInOut()),
                                                            cc.scaleTo(0.8, ls).easing(cc.easeSineInOut()))));
                buyBtn = b;
                return;
            }
            if (!it.owned) {
                B.piece('l_price', 3, PRICE[0], PRICE[1]);
                var pt = B.tx(fmt(it.price), PRICE[2], PRICE[0] + PRICE[3], PRICE[1] + PRICE[4],
                              { black: true, c: it.poor ? C_RED : C_WHITE, maxW: 160, shy: 2 });
                // gia DEM LEN khi doi mon (luat 19)
                if (fresh && it.price > 0) PD.countUp(pt, 0, it.price, 0.4, fmt, 0.08);
            }
            b = PD.button(content, BUY[5], it.owned ? 'USE' : 'BUY', BUY[2], null, { h: BUY[3], size: BUY[4], z: 5, ty: BUY[6], tx: BUY[7] });
            b.setPosition(q);
            if (fresh) {
                b.vis.setScale(0.86);
                b.vis.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
            }
            buyBtn = b;
            var hw = BUY[2] * MK / 2, hh = BUY[3] * MK / 2;
            B.hit('buy', BUY[0] - hw, BUY[1] - hh, BUY[0] + hw, BUY[1] + hh, function () { bump(b.vis); act(kind, id, info(kind, id)); });
        }

        /* ================= tab CARD BACKS ================= */
        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            B.piece('b_ped', 2);
            fan(id, fresh);
            B.tx(itemName('back', id), NAME_B[2], NAME_B[0], NAME_B[1], { outline: C_INK, ow: 1.4, shy: 3, maxW: 540 });
            buyColumn('back', id, info('back', id), fresh);
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai (moi o cung co): la lung THAT, ten (1-2 dong), MOT vien trang thai; dang chon = vien chanh sang. */
        function tile(i) {
            var id = BACK_ORDER[i], it = info('back', id), x = CELL_X[i % 4], t0 = CELL_TOP[i < 4 ? 0 : 1];
            var cy = t0 + CARD_H / 2, sp = backSprite(id);
            var T = cell(i, x, t0 + PILL_DY / 2 + 10, 3);
            sp.setScale(CARD_H / MK / Math.max(1, sp.getContentSize().height));
            sp.setPosition(T.P(x, cy));
            T.add(sp, 3);
            if (it.pick && S.b_sel) {
                var cw = CARD_H * sp.getContentSize().width / Math.max(1, sp.getContentSize().height);
                var sx = (cw + SEL[2]) / SEL[0], sy = (CARD_H + SEL[3]) / SEL[1];
                // vien neon chanh: manh mockup + mot lop CONG SANG tho (neon nhap nhay nhe)
                for (var gi = 0; gi < 2; gi++) {
                    var g = T.piece('b_sel', 4 + gi, x, cy + SEL[4] * sy), g0 = g.getScale();
                    g.setScale(g0 * sx, g0 * sy);
                    if (gi) { PD.fx.additive(g); g.setOpacity(60); g.runAction(cc.repeatForever(cc.sequence(
                        cc.fadeTo(0.9, 170).easing(cc.easeSineInOut()), cc.fadeTo(0.9, 60).easing(cc.easeSineInOut())))); }
                }
            }
            // ten 1 dong (thu vua o), dai qua 1,3 lan o thi tach 2 dong
            var name = itemName('back', id), ny = t0 + NAME_DY, lines = twoLines(name, CELL_TS, CELL_W * 1.3);
            if (lines.length > 1) {
                T.tx(lines[0], CELL_TS - 1, x, ny - 7, { maxW: CELL_W, shy: 1.5 });
                T.tx(lines[1], CELL_TS - 1, x, ny + 9, { maxW: CELL_W, shy: 1.5 });
            } else T.tx(name, CELL_TS, x, ny, { maxW: CELL_W, shy: 1.5 });
            pill(T, 'b', it, x, t0 + PILL_DY);
            B.hit('tile' + i, x - CELL_W / 2, t0 - 6, x + CELL_W / 2, t0 + PILL_DY + 20, function () { focus('back', id); });
        }

        /** MOT vien trang thai: IN USE (chanh) / OWNED (xanh toi vien chanh) / gia (kinh toi + dong xu; do khi thieu tien). */
        function pill(BB, tab, it, x, y) {
            var P = PILL[tab];
            if (it.using) {
                BB.piece(tab + '_inuse', 5, x, y);
                // vien dang dung SANG NHIP (luat 19): ban sao cong sang tho
                var pg = BB.piece(tab + '_inuse', 6, x, y);
                if (pg) { PD.fx.additive(pg); breathe(pg, 0, 0.85, 120); }
                BB.tx('IN USE', P.ts, x + P.inuseTX, y + P.ty, { black: true, outline: [34, 70, 8], ow: 1, shy: 1.5, z: 7 });
            } else if (it.owned) {
                BB.piece(tab + '_owned', 5, x, y);
                BB.tx('OWNED', P.ts, x + P.ownTX, y + P.ty, { black: true, shy: 1.5, z: 7 });
            } else {
                BB.piece(tab + '_price', 5, x, y);
                BB.tx(it.price ? fmt(it.price) : 'FREE', P.ts, x + P.priceTX, y + P.ty,
                      { black: true, c: it.poor ? C_RED : C_WHITE, maxW: 90, shy: 1.5, z: 7 });
            }
        }

        /** Ten dai qua `maxW` px mockup o co `size` thi tach doi o dau cach giua nhat. */
        function twoLines(s, size, maxW) {
            var t = PD.text(s, size, { shadow: false });
            var w = t.getContentSize().width * MK;
            if (w <= maxW || s.indexOf(' ') < 0) return [s];
            var mid = s.length / 2, best = -1;
            for (var i = 0; i < s.length; i++) if (s.charAt(i) === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
            return [s.slice(0, best), s.slice(best + 1)];
        }

        /**
         * Quat 3 la tren be kinh (mockup): 2 lung `id` (khung THAT pds_back_<id>) + Q co (khung that pds_QH); hinh hoc do
         * tren lo hinh la cua tam quang. Quang chanh (fill_halo.py da lap lo) nam TRONG `hold` cung 3 la.
         * SONG: ca quat bong nhe; hai la ngoai lac nguoc chieu nhau; anh kim quet ngang qua 3 la (ban sao cong sang
         * lech pha); sao lap lanh. Doi lung: 3 la bung tu giua ra (xoe + nay), loe sang, vong song + sao bung.
         */
        function fan(id, fresh) {
            var c0 = B.P(FAN_C[0], FAN_C[1]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 3);
            focusHold = hold;
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(1.8, 0, 2.4).easing(cc.easeSineInOut()),
                                                        cc.moveBy(1.8, 0, -2.4).easing(cc.easeSineInOut()))));
            var halo = null;
            if (S.b_halo) {
                var hq = B.P(S.b_halo[2], S.b_halo[3]);
                halo = PD.img('pds_sh_b_halo');
                halo.setPosition(hq.x - c0.x, hq.y - c0.y);
                hold.addChild(halo, -1);
                // tam tach Codex dam hon quang mockup -> ha do; doi lung: quang TAT roi sang lai khi 3 la da xoe xong
                // (luc la con chum giua, lo hinh la cua quang - da lap mo dan - khong lo ra)
                if (fresh) {
                    halo.setOpacity(0);
                    halo.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.3, 185),
                                               cc.callFunc(function () { breathe(halo, 110, 1.7, 185); })));
                } else breathe(halo, 110, 1.7, 185);
            }
            var mid = B.P(FAN[1][0], FAN[1][1]);
            for (var i = 0; i < FAN.length; i++) {
                var c = FAN[i], q = B.P(c[0], c[1]), face = c[4] === 'Q';
                var f = face ? faceFrame('QH') : null, sp = face ? mkFrame(f)() : backSprite(id);
                var k = c[2] / MK / Math.max(1, sp.getContentSize().height);
                var px = q.x - c0.x, py = q.y - c0.y;
                sp.setScale(k);
                sp.setRotation(c[3]);
                sp.setPosition(px, py);
                hold.addChild(sp, i);
                if (fresh) {
                    // bung tu giua quat ra cho cu (xoe + nay), la sau truoc
                    sp.setPosition(mid.x - c0.x, mid.y - c0.y - 8);
                    sp.setRotation(0);
                    sp.setScale(k * 0.88);
                    sp.runAction(cc.sequence(cc.delayTime(0.05 * i),
                        cc.spawn(cc.moveTo(0.36, px, py).easing(cc.easeBackOut()), cc.rotateTo(0.36, c[3]).easing(cc.easeBackOut()),
                                 cc.scaleTo(0.36, k).easing(cc.easeBackOut())),
                        sway(sp, c[3], c[5])));
                } else sp.runAction(sway(sp, c[3], c[5]));
                glint(sp, face ? mkFrame(f) : mkBack(id), 1.4 + 0.16 * i, fresh ? 0.3 + 0.05 * i : -1, 150, 4.6);
            }
            PD.fx.twinkle(content, c0.x, c0.y + 8, 330 / MK, 250 / MK, 6, 0.7, 0, 0.8, 0.4);
            if (fresh) {
                if (halo) {
                    var hs = halo.getScale();
                    halo.setScale(hs * 1.12);
                    halo.runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.4, hs).easing(cc.easeSineOut())));
                }
                PD.fx.stars(content, c0.x, c0.y, 6, 8, 170 / MK, 0.2, 0.85, col(C_LIME));
                PD.fx.shock(content, c0.x, c0.y - 40 / MK, 2, 2.2, 0.12, col(C_LIME));
            }
        }
        function mkBack(id) { return function () { return backSprite(id); }; }
        /** La `n` lac nhe quanh goc `a` (bien do `d` do, 0 = dung yen) - RepeatForever chay rieng (ngoai cung). */
        function sway(n, a, d) {
            if (!d) return cc.delayTime(0);
            return cc.callFunc(function () {
                n.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(2.3, a + d).easing(cc.easeSineInOut()),
                                                         cc.rotateTo(2.3, a - d).easing(cc.easeSineInOut()))));
            });
        }

        /* ================= tab TABLES ================= */
        function buildTables(fresh) {
            var id = st.pick.felt, k = FELT_ORDER.indexOf(id);
            if (k < 0) { k = 0; id = FELT_ORDER[0]; }
            B.tx(itemName('felt', id), NAME_T[2], NAME_T[0], NAME_T[1], { outline: C_INK, ow: 1.4, shy: 3, maxW: 560 });
            B.piece('rib_' + TIER_KEY[k], 4, RIB[0], RIB[1]);
            var ink = RIB_INK[k];
            B.tx(TIER[k], RIB[2], RIB[0], RIB[1] + RIB_TY[k], { black: true, c: ink.c, shc: ink.sh, shy: ink.dy, maxW: 170, z: 7 });
            preview(id, k, fresh);
            buyColumn('felt', id, info('felt', id), fresh);
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /**
         * Tranh ban to (thu PREV_K cho lot cot trai) + quang den nhuom theo bac + 2 la THAT tren ni. SONG: bong nhe, anh kim
         * loe qua vanh ban, sao lap lanh. Doi ban: tranh nay ra, 2 la roi xuong ni (nay), loe + sao bung.
         */
        function preview(id, k, fresh) {
            var ref = S.prev_carpet;
            if (!ref) return;
            var c0 = B.P(PREV_C[0], PREV_C[1]);     // tam tranh = PREV_M cua mockup
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 2);
            focusHold = hold;
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(2.0, 0, 1.8).easing(cc.easeSineInOut()),
                                                        cc.moveBy(2.0, 0, -1.8).easing(cc.easeSineInOut()))));
            // manh dat theo vi tri TUONG DOI voi tranh PENTHOUSE GOLD tren mockup, thu PREV_K quanh tam tranh
            var at = function (name) {
                var s = S[name], sp = PD.img('pds_sh_' + name);
                sp.setPosition((s[2] - PREV_M[0]) * PREV_K / MK, -(s[3] - PREV_M[1]) * PREV_K / MK);
                sp.setScale(sp.getScale() * PREV_K);
                return sp;
            };
            var hc = HALO_TINT[k], halo = null;
            if (S.t_halo) {
                halo = at('t_halo');                // anh trang xam (fill_halo_t.py) - nhuom theo bac ban
                halo.setColor(col(hc));
                hold.addChild(halo, 0);
                breathe(halo, 160, 1.9);
            }
            var pic = at(S['prev_' + id] ? 'prev_' + id : 'prev_carpet');
            hold.addChild(pic, 1);
            var dc = cards2(hold, (DECAL[0] - PREV_M[0]) * PREV_K / MK, -(DECAL[1] - PREV_M[1]) * PREV_K / MK,
                            DECAL[2] * PREV_K / MK, 3, TABLE_CARDS[k]);
            glint(pic, mkImg('pds_sh_' + (S['prev_' + id] ? 'prev_' + id : 'prev_carpet')), 1.6, fresh ? 0.14 : -1, 110, 5);
            if (fresh) {
                hold.setScale(0.9);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                var p = dc.getPosition();
                dc.setPosition(p.x, p.y + 22);
                dc.setScale(1.3);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.3, p.x, p.y).easing(cc.easeBounceOut()),
                                                                      cc.scaleTo(0.3, 1).easing(cc.easeBounceOut()), cc.fadeIn(0.12))));
                PD.fx.stars(content, c0.x, c0.y, 6, 8, 230 / MK, 0.16, 0.9, col(hc));
            }
            PD.fx.twinkle(content, c0.x, c0.y, 500 / MK, 230 / MK, 5, 0.8, 0, 0.75, 0.5);
        }

        /** 2 la THAT cua bo bai Skyline xoe nhe (la sau nghieng trai, la truoc nghieng phai). Tam (x, y), cao la `h`. */
        function cards2(parent, x, y, h, z, ids) {
            var nd = new cc.Node();
            nd.setPosition(x, y);
            nd.setCascadeOpacityEnabled(true);
            parent.addChild(nd, z);
            for (var i = 0; i < 2; i++) {
                var f = faceFrame(ids[i]);
                if (!f) continue;
                var sp = new cc.Sprite(f);
                sp.setScale(h / sp.getContentSize().height);
                sp.setRotation(i ? 9 : -9);
                sp.setPosition((i ? 0.34 : -0.34) * h, i ? h * 0.04 : -h * 0.02);
                nd.addChild(sp, i);
            }
            return nd;
        }

        /** Hang ban: long hang (dang chon = long hang co vien chanh sang), anh nho + 2 la that, ten, vien bac, MOT vien trang thai. */
        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), y0 = ROW_Y0 + i * (ROW_H + ROW_GAP), y1 = y0 + ROW_H;
            var x0 = ROW_X[0], x1 = ROW_X[1], M = it.pick ? SELM : ROWM;
            var T = cell(i, (x0 + x1) / 2, (y0 + y1) / 2, 1);
            var rp = T.nine(it.pick ? 't_rowsel' : 't_row', 1, [x0 - M[0], y0 - M[1], x1 + M[2], y1 + M[3]]);
            if (it.pick && rp) {
                var ra = T.nine('t_rowsel', 2, [x0 - M[0], y0 - M[1], x1 + M[2], y1 + M[3]]);
                PD.fx.additive(ra);
                ra.setOpacity(40);
                ra.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 120).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.9, 40).easing(cc.easeSineInOut()))));
            }
            var th = S['t_thumb' + i], tp = T.piece('t_thumb' + i, 3, x0 + THUMB_DX, y0 + THUMB_DY);
            var tc = THUMB_CARDS[i];
            if (tp && tc) { tp.setCascadeOpacityEnabled(true); cards2(tp, tc[0], th[1] - tc[1], tc[2], 1, TABLE_CARDS[i]); }
            var nx = x0 + NAME_DX;
            T.tx(itemName('felt', id), ROW_TS, nx, y0 + ROW_NY, { ax: 0, maxW: x1 - 16 - nx, shy: 2 });
            var px = x0 + TIER_DX[i], py = y0 + ROW_PY, ti = TIER_INK[i];
            T.piece('t_' + TIER_KEY[i], 4, px, py);
            T.tx(TIER[i], TIER_TS, px + TIER_TX[i], py + PILL.t.ty, { black: true, c: ti.c, shc: ti.sh, shy: ti.dy, z: 7, maxW: 130 });
            pill(T, 't', it, x1 - STAT_DX, py);
            B.hit('row' + i, x0, y0, x1, y1, function () { focus('felt', id); });
        }

        /* -- hanh dong ------------------------------------------------------ */
        function focus(kind, id) {
            if (st.pick[kind] === id) return;
            st.pick[kind] = id;
            rebuild(true);
        }

        /** Nut cot trai: co roi thi DUNG; chua co: du tien = mua + dung luon, thieu = rung (gia da do). */
        function act(kind, id, it) {
            if (it.using) return;
            if (it.owned) { use(kind, id, false); return; }
            var c0 = CardProfile.coins();
            if (it.poor || !CardSkins.buy(kind, id)) { rebuild(); shake(); return; }
            use(kind, id, true, c0);
        }

        /** Tam mon dang xem (quat lung / tranh ban): dich xu bay + cho bung sang. */
        function focusPt(kind) { return kind === 'back' ? B.P(FAN_C[0], FAN_C[1]) : B.P(PREV_C[0], PREV_C[1]); }

        /** Chum tia xoay (fx Codex) bung sau mon vua mua / doi, tat dan sau ~1,3 s. */
        function flare(kind) {
            var f = focusPt(kind), back = kind === 'back';
            var hc = back ? [214, 255, 150] : HALO_TINT[Math.max(0, FELT_ORDER.indexOf(st.pick.felt))];
            // chum tia nam TRONG node mon: tren quang (z -1 / 0, them sau), duoi la / tranh ban
            var hp = focusHold && focusHold.getParent() ? focusHold : null;
            // to hon quat / tranh (~330 du) cho tia lo ra ngoai mep la
            var n = hp ? PD.fx.burst(hp, 0, back ? 6 : 0, back ? -1 : 0, back ? 2.4 : 2.6, 0, col(hc))
                       : PD.fx.burst(content, f.x, f.y, 2, back ? 2.4 : 2.6, 0, col(hc));
            n.runAction(cc.sequence(cc.delayTime(1.0), cc.fadeOut(0.45), cc.removeSelf()));
            PD.fx.stars(content, f.x, f.y, 7, 12, 230 / MK, 0, 0.9, col(C_LIME));
            PD.fx.shock(content, f.x, f.y, 7, back ? 2.4 : 3.2, 0.04, col(C_LIME));
        }

        /**
         * Dung mon (`bought` = vua mua). Luat 20: mua xong XU TU VI BAY cong ve mon vua mua (PD.flyCoins: bung, lat,
         * cham thi loe + tieng xu), vi DEM LUI tu so cu ve so moi; dong dau cham mon thi chum tia + sao + vong song bung.
         */
        function use(kind, id, bought, c0) {
            if (!CardSkins.select(kind, id)) return;
            rebuild(true);
            var c = B.P(BUY[0], BUY[1]);
            PD.fx.stars(content, c.x, c.y, 8, 10, 200 / MK, 0, 0.8, col(C_LIME));
            if (bought) {
                PD.fx.shock(content, c.x, c.y, 8, 2.6, 0, col(C_LIME));
                var wp = BF.P(WAL[0] + 36, WAL[1]), f = focusPt(kind);
                PD.countUp(wallet, c0, CardProfile.coins(), 0.75, fmt, 0.05);
                PD.flyCoins(root, wp.x, wp.y, 8, { x: f.x, y: f.y }, function () { if (!closed) flare(kind); },
                            function () { if (!closed && buyBtn) PD.bump(buyBtn); }, 10);
            } else flare(kind);
            if (opts.onChange) opts.onChange(kind, id);
        }

        function setTab(t) {
            if (st.tab === t) return;
            st.tab = t;
            // doi tab: mon dang xem quay ve mon DANG DUNG cua tab moi (anh 04/11)
            var tk = (t === 'backs') ? 'back' : 'felt';
            st.pick[tk] = CardSkins.selected(tk);
            drawTabs(true);
            intro = true;
            rebuild(true);
            intro = false;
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

        function find(p) { return BT.find(p) || B.find(p); }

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
                // cham ra NGOAI khung KHONG dong (luat anh 03/11): chi nut X / phim back
                var p = touch.getLocation(), h = find(p);
                if (h) {
                    PD.snd('click');
                    h.cb(p);
                }
            }
        }), root);
        root._onBack = function () { close(); };

        buildFrame();
        drawTabs(false);
        intro = true;
        rebuild(true);
        intro = false;
        // luat 19: khung BUNG vao (0,72 -> 1, nay qua), o / hang hien lan luot (cell), vi DEM LEN tu 0
        panel.setScale(0.72);
        panel.runAction(cc.scaleTo(0.34, 1).easing(cc.easeBackOut()));
        PD.countUp(wallet, 0, CardProfile.coins(), 0.7, fmt, 0.18);

        api = {
            node: root,
            alive: function () { return !closed && !!root.getParent(); },
            close: close,
            tab: function (t) { if (t) setTab(t); return st.tab; },
            pick: function (kind, id) { st.pick[kind] = id; rebuild(true); },
            /** Bam nut BUY / USE cua mon `id` (mac dinh mon dang xem o tab dang mo). */
            buy: function (kind, id) {
                kind = kind || (st.tab === 'backs' ? 'back' : 'felt');
                id = id || st.pick[kind];
                act(kind, id, info(kind, id));
            },
            /** o cham: khung (close, tab_backs, tab_tables) + noi dung (buy, tile<i>, row<i>) */
            hits: function () { return BT.hits.concat(B.hits); },
            /** cham tai diem `p` (toa do man) nhu nguoi bam (harness). */
            tapAt: function (p) { var h = find(p); if (h) h.cb(p); return !!h; }
        };
        _cur = api;
        return api;
    };

    /** Cua hang Skyline dang mo (cho harness / phim back ngoai). */
    PD.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

})();
