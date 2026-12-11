/**
 * Tongits - TongitsFiestaShop.js - cua hang FIESTA GRANDE (TongitsFiesta.openShop), anh duyet mockup 03/11/2026.
 * Chi dung TongitsFiesta.add va dinh nghia ham tren TongitsFiesta; KHONG sua file dung chung. Viet ES5 (SpiderMonkey JSB).
 *
 * Hai tab theo hai mockup anh duyet (card-reskin-art/gen):
 *   - tab CARD BACKS  tgf_shop_backs   (quat 3 la tren be go narra + ten + gia + BUY, luoi 4 x 2 lung bai)
 *   - tab TABLES      tgf_shop_tables  (ten + ruy bang bac + tranh ban to + gia + BUY, 5 hang ban)
 * MOT khung cho ca hai tab (khung nhung do + bang SHOP + day co + vi + X + dai tab cua mockup tgf_shop_backs, dung mot
 * lan) - doi tab chi dung lai noi dung (bai hoc Pusoy 03/11: "khi an qua lai giua cac tab thi khung gui khong thay
 * doi"). Cham ra ngoai khung KHONG dong (chi nut X / phim Back). Xem truoc bang bai THAT: lung that
 * (CardSkins.backImgFrame -> tf_back_<id>), Q co that (tf_QH), 2 la that tren ban (tf_QH / tf_JC ...).
 *
 * Moi manh (khung, tab, be, vien, nut, hang, anh nho ban...) cat tu tam tach Codex cua chinh mockup
 * (scratch-mh/tongits-reskin-art/shop/cut_shop.py + cut_kit.py), luu x1,8 px moi diem; toa do lay THANG tu mockup
 * (px tren anh cat 1536x864, goc tren-trai) qua `_at()` - bang can giua man (man 20:9 khung van giua).
 *
 * Logic giu nguyen cua hang chung (chep TonkHarlemShop.js): CardSkins.BACKS / FELTS (id khong doi), gia
 * CardSkins.price (lung 1.200, ban 2.400, lung + ban dau tien mien phi), owns / buy / select / selected, vi CardProfile.
 * Ten lung / ban: TongitsFiesta.BACK_NAME / FELT. Dung cho CA sanh (TongitsLobby.openShop: cua SHOP, dau + cua vi) lan
 * ban (menu SHOP): `layer` co W / H thi theo do. Back cung: goc cua hang co `_onBack` (CardTable.backTop) = dong.
 */
(function () {

    var TF = TongitsFiesta;
    if (!TF.table) TF.table = {};
    if (!TF.lobby) TF.lobby = {};
    var PX = TF.PX;
    var MK = 1.728;                         // px mockup / diem thiet ke
    var KS = 1.8 / MK;                      // px anh / px mockup
    var DIM = 178;                          // nen mo sau cua hang (mockup: sanh con ~30 % sang)

    /* -- manh anh: [w, h, cx, cy] (px anh; tam tren mockup cat 1536x864) - shop/pieces.json ------------- */
    var S = {
        // KHUNG CHUNG hai tab (mockup tgf_shop_backs)
        frame: [1439, 814, 768.5, 407.5], wallet: [209, 67, 251.5, 133],
        tab_on: [364, 84, 605.5, 167.5], tab_off: [320, 82, 937.5, 167.5],
        // tab CARD BACKS: be go narra, hai hoa van vang hai ben ten, vien gia + BUY, vach doc, quang den roi,
        // vien sang o dang xem, 3 vien trang thai
        ped: [514, 110, 393.5, 535], deco_l: [94, 47, 219, 615.5], deco_r: [95, 46, 578.5, 615],
        pricepill: [232, 61, 396.5, 653.5], divider_b: [12, 552, 676, 487],
        b_glow: [291, 257, 388.5, 441.5], sel_glow: [192, 231, 1153, 572], pill_inuse: [154, 56, 789, 451],
        pill_price: [152, 56, 976, 451], pill_owned: [153, 55, 1340.5, 450.5],
        // tab TABLES: quang den roi, ruy bang bac (GOLD = mockup, 4 bac kia = kit Codex) + 2 hoa van, tranh ban to
        // (SINULOG GOLD = mockup, 4 ban kia = kit Codex theo ban THAT), vien gia + 2 hoa van + BUY, vach doc, hang
        t_glow: [349, 273, 441.5, 459], rib_gold: [215, 68, 455, 292.5], rib_free: [223, 76, 455, 292.5],
        rib_bronze: [223, 76, 455, 292.5], rib_silver: [223, 76, 455, 292.5], rib_diamond: [223, 76, 455, 292.5],
        rsc_l: [91, 43, 308.5, 296.5],
        rsc_r: [91, 42, 601.5, 297], prev_carpet: [675, 332, 443, 482.5],
        prev_casino: [680, 327, 442.5, 487.7], prev_green: [678, 336, 442.5, 481], prev_garden: [688, 347, 442, 487.2],
        prev_ocean: [699, 342, 436.6, 487.2],
        t_pricepill: [235, 67, 443, 678],
        psc_l: [95, 44, 287.5, 682], psc_r: [95, 43, 599.5, 682.5], t_buy: [353, 86, 443.5, 751.5],
        divider_t: [17, 596, 783, 499], row: [642, 122, 1114, 268.5], row_sel: [667, 128, 1115, 607.5],
        // 5 anh nho ban TRONG (khong UI, bai that dat len bang code), 5 vien bac, 4 vien trang thai
        thumb0: [284, 121, 957.5, 273], thumb1: [282, 114, 957.5, 383.5], thumb2: [285, 116, 957, 495.5],
        thumb3: [288, 120, 957, 609.5], thumb4: [291, 121, 955.5, 726],
        tier_free: [139, 64, 1175.5, 285.5], tier_bronze: [150, 61, 1183, 397.5], tier_silver: [145, 61, 1179.5, 510.5],
        tier_gold: [149, 66, 1180.5, 623.5], tier_diamond: [157, 63, 1183.5, 741],
        t_inuse: [162, 63, 1325, 286], t_owned: [152, 61, 1336, 397.5], t_price: [160, 61, 1334, 510.5]
    };
    // 9-slice: ins px anh [l, t, r, b] (vien bac / trang thai chi gian NGANG: dau tron giu nguyen)
    var NINE = {
        tab_on: [44, 0, 44, 0], tab_off: [44, 0, 44, 0], pill_owned: [30, 0, 30, 0], t_buy: [46, 0, 46, 0],
        row: [34, 34, 34, 34],
        row_sel: [44, 44, 44, 44]
    };
    var HALF = { b_glow: 1, t_glow: 1 };    // quang sang mem luu nua co (s = 2)
    function reg() {
        var m = {}, k;
        for (k in S) {
            m['tf_sh_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['tf_sh_' + k].ins = NINE[k];
            if (HALF[k]) m['tf_sh_' + k].s = 2;
        }
        TF.add(m);
    }
    reg();
    function has(k) { return !!S[k]; }

    /* -- thu tu bay hang (nhu mockup) + bac -------------------------------------------------------------- */
    var BACK_ORDER = ['red', 'paw', 'unicorn', 'cake', 'shield', 'xmas', 'dots', 'diamond'];
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var TIER_KEY = ['free', 'bronze', 'silver', 'gold', 'diamond'];

    var C_WHITE = [255, 255, 255], C_RED = [255, 110, 96], SH_DARK = [34, 6, 6];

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
    /** Ten mon: luon ten Fiesta (TongitsFiesta.FELT / BACK_NAME) - cua hang nay chi mo trong Tongits. */
    function itemName(kind, id) {
        if (kind === 'felt') return (TF.FELT[id] && TF.FELT[id].name) || id;
        return TF.BACK_NAME[id] || ((backRec(id) && backRec(id).name) || id);
    }

    /** Khung la THAT: atlas Fiesta tf_<code> (vd 'QH'), khong co thi mat bai CardAssets. */
    function cardFrame(code) {
        var f = cc.spriteFrameCache.getSpriteFrame('tf_' + code);
        if (f) return f;
        try {
            if (typeof CardAssets !== 'undefined' && typeof CardDefs !== 'undefined') return CardAssets.faceFrame(CardDefs.fromCode(code));
        } catch (e) { }
        return null;
    }
    /** Lung THAT: atlas Fiesta tf_back_<id> (install doi CardSkins.backImgFrame), khong co thi lung CardSkins. */
    function backFrame(id) {
        var f = cc.spriteFrameCache.getSpriteFrame('tf_back_' + id);
        if (f) return f;
        var bk = backRec(id);
        f = bk ? CardSkins.backImgFrame(bk) : null;
        if (f) return f;
        try { return CardAssets.backFrame(); } catch (e) { return null; }       // chua co atlas: lung CLASSIC nhuom mau
    }
    /** Sprite lung `id` (khung tu backFrame; lung CLASSIC chua co atlas thi nhuom CardSkins.tintOf). */
    function backSprite(id, f) {
        var sp = new cc.Sprite(f);
        if (!cc.spriteFrameCache.getSpriteFrame('tf_back_' + id) && backRec(id) && !CardSkins.backImgFrame(backRec(id))) {
            var c = CardSkins.tintOf(backRec(id));
            sp.setColor(cc.color(c[0], c[1], c[2]));
        }
        return sp;
    }

    /** Diem thiet ke cua mot diem tren mockup (anh cat 1536x864) - bang can giua man. */
    function _at(W, H, x, y) { return cc.p(W / 2 + (x - 768) / MK, H / 2 + (432 - y) / MK); }

    // Montserrat: tam hop nhan cao hon tam net chu HOA ~TY x co chu (do tren harness) -> bu lai
    var TY = 0;

    /**
     * Bo dung hinh tren mot node: manh (`piece`), chu (`tx`), o cham (`hit`), deu theo toa do mockup.
     */
    function builder(W, H, node) {
        var b = { hits: [] };
        b.P = function (x, y) { return _at(W, H, x, y); };
        /** Doi node dich cua piece / tx / nine (gom manh mot o vao nhom de hien lan luot); tra node cu. */
        b.into = function (n) { var o = node; node = n; return o; };
        b.piece = function (name, z, x, y) {
            var s = S[name], sp = TF.img('tf_sh_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Manh `name` keo cho vua hop (x0, y0, x1, y1) px mockup (9-slice neu co ins). */
        b.nine = function (name, z, r) {
            var w = (r[2] - r[0]) / MK, h = (r[3] - r[1]) / MK;
            var sp = NINE[name] ? TF.slice9('tf_sh_' + name, w, h) : TF.img('tf_sh_' + name);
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
            var t = TF.text(s, size, {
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
        b.pillW = function (name, z, x, y, wm) {
            var a = S[name], sp;
            if (NINE[name] && Math.abs(wm * KS - a[0]) > 1) sp = TF.slice9('tf_sh_' + name, wm / MK, a[1] * PX);
            else sp = TF.img('tf_sh_' + name);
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
        TF.fx.additive(g);
        g.setOpacity(0);
        sp.addChild(g, 1);
        if (flash >= 0) {
            var f = mk();
            f.setPosition(cs.width / 2, cs.height / 2);
            TF.fx.additive(f);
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
    function mkImg(key) { return function () { var q = TF.img(key); q.setScale(1); return q; }; }

    /* ================================================================== *
     * BANG CUA HANG - bo cuc (px mockup cat 1536x864, do tren tgf_shop_backs / tgf_shop_tables)
     * ================================================================== */
    var _cur = null;

    // chu: co (du, Montserrat ExtraBold) + mau lay mau tren mockup
    var C_NAME = [255, 240, 214], C_INUSE = [255, 255, 255], C_BEIGE = [255, 236, 200], C_DARK = [74, 34, 4];
    var SZ = { wallet: 16.5, tab: 20, name_b: 24, name_t: 32.5, price: 19, t_price: 19.5, buy: 27,
               grid: 11, gpill: 11.6, inuse: 11.2, row: 15.6, rpill: 12, rprice: 12.8, rib: 19 };
    // khung chung: vi (tam chu), 2 o tab co dinh (tam, be ngang px mockup - o trai rong hon o phai nhu mockup), chu tab
    var WALLET_TX = [271.5, 130];
    var TAB_X = [605.5, 937.5], TAB_WM = [349.5, 307], TAB_Y = 167.5, TAB_TX = [606, 933.5], TAB_TY = 164;
    // tab CARD BACKS: luoi 4 x 2 - la (tam, cao la thay tung hang), ten, vien trang thai (tam rieng nhu mockup)
    var TILE_X = [785.5, 970.5, 1153.5, 1333], TILE_Y = [308, 572.5], TILE_H = [182, 179];
    var VIS = 0.96;                         // cao la THAY / cao khung atlas (do lai khi co atlas Fiesta)
    var GNAME_X = [789, 973, 1156.5, 1335], GNAME_Y = [414.5, 679.5];
    var GPILL_X = [789, 976, 1157.5, 1340], GPILL_Y = [451, 721], GPILL_TY = -2;
    // quat 3 la tren be: [tam x, tam y, cao la thay, goc] (lung trai, lung phai) + Q co giua [x, y, cao la thay]
    // (do mep la tren mockup: lung cao ~236 px thay, nghieng 12-14 do; Q cao 290 px)
    var FAN = [[252, 372, 236, -13], [545, 372, 236, 13]], FAN_Q = [409.5, 365, 290];
    // ten mon (tam net chu) + hoa van hai ben: [khe hoa van - mep chu (am = chom vao duoi chu), lech doc]
    var NAME_B = [400, 602.5], DECO_B = [-14.5, 0];
    var NAME_T = [456, 237.5];
    // vien gia: [tam x, tam y, lech chu x, lech chu y]; nut: [tam x, tam y, lech chu x, lech chu y]
    // nut: [tam x, tam y, lech chu x, lech chu y, be ngang px mockup]; X: [tam x, tam y, px anh] (mockup tgf_shop_backs)
    var PRICE_B = [396.5, 653.5, 29.5, -1.5], BUY_B = [397, 727, 0, -7.5, 324.5];
    var PRICE_T = [443, 678, 29, -2], BUY_T = [443.5, 751.5, -1, -6.5, 339];
    var CLOSE = [1359.5, 125, 84];
    // tab TABLES: 5 hang (vien vang: mep trai / phai, tren / duoi tung hang nhu mockup), anh nho, ten (canh trai), vien
    var ROW_X = [809, 1419], ROW_T = [216, 330, 441, 552, 671], ROW_B = [324, 435, 544, 660, 778];
    var ROW_PAD = [3, 6, 3, 3], SEL_PAD = [14, 6, 16, 9];      // le manh hang / hang sang quanh vien vang [l, t, r, b]
    // tam vien hang (vien bac o tam rieng cua no - moi bac chi o mot hang; vien trang thai: x cua manh, y theo hang);
    // chu trong vien cao hon tam vien PILL_TY, chu vien bac lech phai TIER_TX; chu trang thai lech x rieng (nhuong icon)
    var RNAME_DY = 23, RPILL_Y = [286, 397.5, 510.5, 623.5, 741], PILL_TY = -2.5, TIER_TX = 1;
    var ST_TX = { t_inuse: 14.5, t_owned: 0.5, t_price: 16.5 };
    var RNAME_X = 1120;
    // 2 la tren anh nho: tam cap la tung hang (px mockup) + cao la; tranh to: tam cap la + cao la
    var TCARD = [[891.5, 281], [894, 387], [894, 499], [894.5, 611.5], [894, 725.5]], TCARD_H = 22;
    var PREV_CARDS = [283, 500.5, 57];
    // anh nho cao ~22 px mockup: la HINH (Q, J) cua bo Fiesta thanh vet nau -> dung la so trang (A co, 7 bich) cho de doc
    var ROW_CARDS = [['AH', '7S'], ['AH', '7S'], ['AH', '7S'], ['AH', '7S'], ['AH', '7S']];
    // chu ruy bang / vien bac: FREE trang, BRONZE kem, SILVER trang bong toi, GOLD nau dam (khong bong), DIAMOND trang
    var RIB_INK = [C_WHITE, [255, 240, 214], C_WHITE, C_DARK, C_WHITE];
    var TIER_INK = [C_WHITE, [255, 240, 214], C_WHITE, C_DARK, C_WHITE];
    var TIER_SH = [SH_DARK, [60, 24, 4], [40, 44, 56], null, [40, 10, 70]];

    TF.openShop = function (layer, opts) {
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
        var tabs = null, wallet = null, wk = 1;
        var st = {
            tab: (opts.tab === 'tables') ? 'tables' : 'backs',
            // anh 04/11 (v4): mo shop LUON xem mon DANG DUNG (ca 2 tab), khong nhay sang mon chua mua dau tien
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
            wallet = BF.tx(fmt(CardProfile.coins()), SZ.wallet, WALLET_TX[0], WALLET_TX[1], { c: C_WHITE, maxW: 110 });
            wk = wallet.getScale();
            // nut X: dung nut X cua bo popup Fiesta (tf_ui_close, giong het X cua mockup shop), phong cho bang co mockup
            var cl = TF.img('tf_ui_close');
            cl.setScale(cl.getScale() * CLOSE[2] / TF.IMG.tf_ui_close.w);
            cl.setPosition(BF.P(CLOSE[0], CLOSE[1]));
            frame.addChild(cl, 3);
            var cr = CLOSE[2] / KS / 2 + 10;
            BF.hit('close', CLOSE[0] - cr, CLOSE[1] - cr, CLOSE[0] + cr, CLOSE[1] + cr, function () { bump(cl); close(); });
            BF.hit('tab_backs', TAB_X[0] - TAB_WM[0] / 2, TAB_Y - 38, TAB_X[0] + TAB_WM[0] / 2, TAB_Y + 38, function () { setTab('backs'); });
            BF.hit('tab_tables', TAB_X[1] - TAB_WM[1] / 2, TAB_Y - 38, TAB_X[1] + TAB_WM[1] / 2, TAB_Y + 38, function () { setTab('tables'); });
            tabs = new cc.Node();
            frame.addChild(tabs, 3);
        }

        /**
         * Dai tab: tab dang mo = pill do Fiesta (chu trang), tab kia = pill go narra (chu kem). HAI O TAB CO DINH cung
         * be ngang TAB_W (px mockup), chu cung cho - doi tab chi doi pill, khong xe dich.
         */
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var TB = builder(W, H, tabs);
            var L = [['backs', 'CARD BACKS'], ['tables', 'TABLES']];
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], key = on ? 'tab_on' : 'tab_off';
                var sp = TB.pillW(key, on ? 2 : 1, TAB_X[i], TAB_Y, TAB_WM[i]);
                TB.tx(L[i][1], SZ.tab, TAB_TX[i], TAB_TY, { c: on ? C_WHITE : C_BEIGE, shc: on ? [90, 6, 10] : [40, 16, 4], shy: 1.8, maxW: TAB_WM[i] - 40, z: 4 });
                if (on && pop) {
                    var k0 = sp.getScale();
                    sp.setScale(k0 * 0.94);
                    sp.runAction(cc.scaleTo(0.2, k0).easing(cc.easeBackOut()));
                }
            }
        }

        /* ================= COT TRAI: ten + gia + nut ================= */
        /** Ten mon to (kem vien toi) + (tab lung) hai hoa van vang hai ben, dat sat hai dau chu. */
        function bigName(s, size, c, d) {
            var t = B.tx(s, size, c[0], c[1], { c: C_NAME, outline: [70, 20, 10], ow: 1.2, shc: [30, 4, 4], shy: 2.4, maxW: 480 });
            if (!d) return t;
            var hw = t.getContentSize().width * t.getScaleX() * MK / 2;
            B.piece('deco_l', 2, c[0] - hw - d[0] - S.deco_l[0] / KS / 2, S.deco_l[3]);
            B.piece('deco_r', 2, c[0] + hw + d[0] + S.deco_r[0] / KS / 2, S.deco_r[3]);
            return t;
        }

        /**
         * Gia + nut duoi tranh xem truoc. Chua co: vien gia + BUY (thieu tien: gia do, bam = rung). Da co: vien gia ghi
         * OWNED + nut USE; dang dung: vien OWNED + vien IN USE xanh to thay nut.
         */
        function buyBlock(kind, id, it, pp, bp, pkey) {
            var p = B.piece(pkey, 2, pp[0], pp[1]);
            if (!it.owned) {
                B.tx(fmt(it.price), kind === 'back' ? SZ.price : SZ.t_price, pp[0] + pp[2], pp[1] + pp[3], { c: it.poor ? C_RED : C_WHITE, maxW: 150 });
            } else {
                // vien go co dong xu: che dong xu bang vien OWNED cung co (manh tab lung)
                p.setVisible(false);
                var ko = S[pkey][1] / S.pill_owned[1];
                var ow = B.pillW('pill_owned', 2, pp[0], pp[1], S[pkey][0] / KS / ko * 0.94);
                ow.setScale(ow.getScale() * ko);
                B.tx('OWNED', SZ.price * 0.9, pp[0], pp[1], { c: C_BEIGE });
            }
            if (it.using) {
                var iu = inUse(bp[0], bp[1], 1.9);
                if (justUsed) {
                    var k1 = iu.p.getScale();
                    iu.p.setScale(k1 * 0.5);
                    iu.p.runAction(cc.scaleTo(0.32, k1).easing(cc.easeBackOut()));
                    var k2 = iu.t.getScale();
                    iu.t.setScale(k2 * 0.5);
                    iu.t.runAction(cc.scaleTo(0.32, k2).easing(cc.easeBackOut()));
                }
                return;
            }
            // MOT manh nut do (t_buy, 9-slice ngang) cho ca hai tab: tab lung keo ve be ngang nut cua mockup lung
            var b = B.pillW('t_buy', 3, bp[0], bp[1], bp[4]);
            shine(bp[0], bp[1], bp[4], S.t_buy[1] / KS);
            B.tx(it.owned ? 'USE' : 'BUY', SZ.buy, bp[0] + bp[2], bp[1] + bp[3], { c: C_WHITE, shc: [90, 6, 10], shy: 2.6, outline: [120, 10, 16], ow: 1.2 });
            var hw = bp[4] / 2, hh = S.t_buy[1] / KS / 2;
            B.hit('buy', bp[0] - hw, bp[1] - hh, bp[0] + hw, bp[1] + hh, function () { bump(b); act(kind, id, it); });
        }

        /** Mon dang dung: vien xanh "IN USE" (manh vien cua mockup, phong `k`) thay cho nut. */
        function inUse(x, y, k) {
            var p = B.piece('pill_inuse', 3, x, y);
            p.setScale(p.getScale() * k);
            var t = B.tx('IN USE', SZ.inuse * k, x + INUSE_DX * k, y, { c: C_INUSE, shc: [8, 50, 8] });
            return { p: p, t: t };
        }
        var INUSE_DX = 15;

        /* ================= tab CARD BACKS ================= */
        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            var it = info('back', id);
            var gl = B.piece('b_glow', 1);
            var gl2 = B.piece('b_glow', 1);         // ban sao cong sang nhe: anh sang vang nhu mockup (lop tach nhat hon)
            TF.fx.additive(gl2);
            gl2.setOpacity(110);
            breathe(gl, 200, 1.8);
            B.piece('ped', 2);
            B.piece('divider_b', 1);
            fan(id, fresh);
            bigName(itemName('back', id), SZ.name_b, NAME_B, DECO_B);
            buyBlock('back', id, it, PRICE_B, BUY_B, 'pricepill');
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai: la lung THAT (cao TILE_H), ten, MOT vien trang thai; mon dang xem = vien sang vang. */
        function tile(i) {
            var id = BACK_ORDER[i], it = info('back', id), r = i < 4 ? 0 : 1, x = TILE_X[i % 4], y = TILE_Y[r];
            var bf = backFrame(id), th = TILE_H[r], cw = th * 0.74;
            var gp = group(x, (y - th / 2 + GPILL_Y[r]) / 2, it.pick ? 4 : 3), prev = B.into(gp.inner);
            if (bf) {
                var sp = backSprite(id, bf);
                sp.setScale(th / VIS / MK / sp.getContentSize().height);
                sp.setPosition(B.P(x, y));
                gp.inner.addChild(sp, 3);
                cw = sp.getContentSize().width * sp.getScale() * MK * VIS;
            }
            if (it.pick) {
                // vien sang vang cua mockup, keo vua la that (le quang ~ nhu mockup)
                var g = B.piece('sel_glow', 4, x, y);
                g.setScaleX(PX * (cw + SELG[0]) * KS / S.sel_glow[0]);
                g.setScaleY(PX * (th + SELG[1]) * KS / S.sel_glow[1]);
                breathe(g, 165, 1.1);
            }
            B.tx(itemName('back', id), SZ.grid, GNAME_X[i % 4], GNAME_Y[r], { c: C_WHITE, maxW: 176 });
            var px = GPILL_X[i % 4], py = GPILL_Y[r], ty = py + GPILL_TY;
            if (it.using) {
                B.piece('pill_inuse', 3, px, py);
                B.tx('IN USE', SZ.inuse, px + INUSE_DX, ty, { c: C_INUSE, shc: [8, 50, 8] });
            } else if (it.owned) {
                B.piece('pill_owned', 3, px, py);
                B.tx('OWNED', SZ.gpill, px - 1, ty, { c: C_BEIGE, maxW: 120 });
            } else {
                B.piece('pill_price', 3, px, py);
                B.tx(fmt(it.price), SZ.gpill, px + PPILL_DX, ty, { c: it.poor ? C_RED : C_WHITE, maxW: 90 });
            }
            B.into(prev);
            if (stag >= 0) popIn(gp.outer, stag + 0.06 + i * 0.045);
            B.hit('tile' + i, x - 88, y - th / 2 - 6, x + 88, py + 22, function () { focus('back', id); });
        }
        // vien sang = la + SELG px mockup; chu trong vien gia lech phai nhuong dong xu
        var SELG = [50, 43], PPILL_DX = 17.5;

        /**
         * Quat 3 la tren be: lung `id` trai / phai (khung THAT) + Q co THAT o giua. SONG: ca quat bong nhe len xuong; doi
         * lung = hai la NAY ra + Q nay len; anh kim loe qua tung la + sao lap lanh.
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
                var c = FAN[i], sp = backSprite(id, bf), q = B.P(c[0], c[1]);
                var k = c[2] / VIS / MK / sp.getContentSize().height;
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
                var Q = new cc.Sprite(qf), qq = B.P(FAN_Q[0], FAN_Q[1]), kq = FAN_Q[2] / VIS / MK / Q.getContentSize().height;
                Q.setScale(kq);
                Q.setPosition(qq.x - c0.x, qq.y - c0.y);
                hold.addChild(Q, 2);
                if (fresh) {
                    Q.setScale(kq * 0.88);
                    Q.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, kq).easing(cc.easeBackOut())));
                }
                glint(Q, mkFrame(qf), 3.0, fresh ? 0.1 : -1, 110);
            }
            TF.fx.twinkle(content, c0.x, c0.y + 6, 360 / MK, 240 / MK, 5, 0.75, 0, 0.8, 0.4);
            if (fresh) TF.fx.stars(content, c0.x, c0.y, 6, 7, 170 / MK, 0.12, 0.8);
        }

        /* ================= tab TABLES ================= */
        function buildTables(fresh) {
            var id = st.pick.felt, k = FELT_ORDER.indexOf(id);
            if (k < 0) { k = 0; id = FELT_ORDER[0]; }
            var it = info('felt', id);
            // den roi + quang quanh ban: cong sang (lop Codex tach ra nhat hon mockup), tho nhe
            var gl = B.piece('t_glow', 1);
            TF.fx.additive(gl);
            gl.setColor(cc.color(255, 178, 80));     // lop Codex tach ra nhat (vang trang) -> nhuom vang cam nhu mockup
            breathe(gl, 205, 1.9);
            B.piece('divider_t', 1);
            bigName(itemName('felt', id), SZ.name_t, NAME_T, null);
            ribbon(k);
            preview(id, fresh);
            B.piece('psc_l', 2);
            B.piece('psc_r', 2);
            buyBlock('felt', id, it, PRICE_T, BUY_T, 't_pricepill');
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /** Ruy bang bac duoi ten (GOLD = manh mockup, bac khac = kit Codex cung khuon) + hai hoa van vang hai ben. */
        function ribbon(k) {
            var key = has('rib_' + TIER_KEY[k]) ? 'rib_' + TIER_KEY[k] : 'rib_gold';
            B.piece(key, 3, S.rib_gold[2], S.rib_gold[3]);
            B.piece('rsc_l', 3);
            B.piece('rsc_r', 3);
            B.tx(TIER[k], SZ.rib, RIB_TX[0], RIB_TX[1], { c: RIB_INK[k], sh: !!TIER_SH[k], shc: TIER_SH[k] || SH_DARK, maxW: 150, z: 7 });
        }
        var RIB_TX = [455.5, 284.5];

        /**
         * Tranh ban to: tranh ban (SINULOG GOLD = manh mockup, ban khac = kit Codex cung khuon) + 2 la THAT. Doi ban =
         * tranh nay ra + bai roi xuong mat ban + sao bung; anh kim loe qua tranh moi ~5 s.
         */
        function preview(id, fresh) {
            var key = has('prev_' + id) ? 'prev_' + id : 'prev_carpet';
            var s = S[key], c0 = B.P(s[2], s[3]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 2);
            var pic = TF.img('tf_sh_' + key);
            hold.addChild(pic, 1);
            var cp = B.P(PREV_CARDS[0], PREV_CARDS[1]);
            var dc = cards2(hold, ['QH', 'JC'], cp.x - c0.x, cp.y - c0.y, PREV_CARDS[2] / MK, 2);
            glint(pic, mkImg('tf_sh_' + key), 1.6, fresh ? 0.12 : -1, 80);
            if (fresh) {
                hold.setScale(0.93);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                var p = dc.getPosition();
                dc.setPosition(p.x, p.y + 16);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.22, p.x, p.y).easing(cc.easeSineOut()), cc.fadeIn(0.18))));
                TF.fx.stars(content, c0.x, c0.y, 6, 8, 220 / MK, 0.14, 0.9);
            }
            TF.fx.twinkle(content, c0.x, c0.y + 20, 560 / MK, 230 / MK, 5, 0.8, 0, 0.75, 0.5);
        }

        /**
         * 2 la THAT cua bo bai dang choi nam tren mat ban nhu mockup: Q co nghieng trai, J chuon de len nghieng phai.
         * Tam (x, y), cao la `h` - don vi cua `parent`.
         */
        function cards2(parent, ids, x, y, h, z) {
            var nd = new cc.Node();
            nd.setPosition(x, y);
            nd.setCascadeOpacityEnabled(true);
            parent.addChild(nd, z);
            for (var i = 0; i < 2; i++) {
                var f = cardFrame(ids[i]);
                if (!f) continue;
                var sp = new cc.Sprite(f);
                sp.setScale(h / VIS / sp.getContentSize().height);
                sp.setRotation(CARD2[i][2]);
                sp.setPosition(CARD2[i][0] * h, CARD2[i][1] * h);
                nd.addChild(sp, i);
            }
            return nd;
        }
        // 2 la tren ban: [lech x, lech y (theo cao la), goc]
        var CARD2 = [[-0.29, 0.045, -14], [0.29, -0.045, 16]];

        /**
         * Hang ban: khung (dang xem = vien sang), anh nho + 2 la that, ten, vien bac + trang thai. Anh 04/11 (v4): mon
         * dang XEM chi doi khung sang + tranh xem truoc; vien trang thai giu dung gia / OWNED / IN USE (bo nhan
         * SELECTED - chua mua thi khong "chon" duoc).
         */
        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), y0 = ROW_T[i];
            var r = [ROW_X[0], y0, ROW_X[1], ROW_B[i]], pd = it.pick ? SEL_PAD : ROW_PAD;
            var gp = group((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, it.pick ? 2 : 1), prev = B.into(gp.inner);
            B.nine(it.pick ? 'row_sel' : 'row', it.pick ? 2 : 1, [r[0] - pd[0], r[1] - pd[1], r[2] + pd[2], r[3] + pd[3]]);
            var tk = 'thumb' + i, th = S[tk];
            var tp = B.piece(tk, 3);
            // con cua anh nho: toa do / cao theo px anh
            cards2(tp, ROW_CARDS[i], th[0] / 2 + (TCARD[i][0] - th[2]) * KS, th[1] / 2 - (TCARD[i][1] - th[3]) * KS, TCARD_H * KS, 1);
            B.tx(itemName('felt', id), SZ.row, RNAME_X, y0 + RNAME_DY, { ax: 0, c: C_WHITE, maxW: ROW_X[1] - 16 - RNAME_X });
            var py = RPILL_Y[i], ty = py + PILL_TY, tk2 = 'tier_' + TIER_KEY[i];
            B.piece(tk2, 3, S[tk2][2], py);
            B.tx(TIER[i], SZ.rpill, S[tk2][2] + TIER_TX, ty, { c: TIER_INK[i], sh: !!TIER_SH[i], shc: TIER_SH[i] || SH_DARK, maxW: 120, z: 7 });
            var sk = it.using ? 't_inuse' : (it.owned ? 't_owned' : 't_price'), sx = S[sk][2];
            B.piece(sk, 3, sx, py);
            if (it.using) B.tx('IN USE', SZ.rpill, sx + ST_TX[sk], ty, { c: C_INUSE, shc: [8, 50, 8] });
            else if (it.owned) B.tx('OWNED', SZ.rpill, sx + ST_TX[sk], ty, { c: C_BEIGE });
            else B.tx(fmt(it.price), SZ.rprice, sx + ST_TX[sk], ty, { c: it.poor ? C_RED : C_WHITE, maxW: 84 });
            B.into(prev);
            if (stag >= 0) slideIn(gp.outer, stag + 0.06 + i * 0.07);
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
            var c0 = CardProfile.coins();
            if (it.poor || !CardSkins.buy(kind, id)) { rebuild(); shake(); return; }
            if (typeof CardSnd !== 'undefined') CardSnd.play('coin');
            use(kind, id, c0);
        }

        /** Dung mon `id`; `c0` = so vi truoc khi mua (co thi vi dem xuong). Tranh xem truoc: sao bung + vong song. */
        function use(kind, id, c0) {
            if (!CardSkins.select(kind, id)) return;
            justUsed = true;
            rebuild();
            justUsed = false;
            var c = (kind === 'back') ? B.P(FAN_Q[0], FAN_Q[1]) : B.P(S.prev_carpet[2], S.prev_carpet[3]);
            TF.fx.shock(content, c.x, c.y, 9, kind === 'back' ? 1.6 : 2.4, 0);
            TF.fx.stars(content, c.x, c.y, 9, 12, (kind === 'back' ? 190 : 260) / MK, 0.02, 1);
            if (c0 !== undefined) walletTo(c0, CardProfile.coins());
            if (opts.onChange) opts.onChange(kind, id);
        }

        /** So vi chay tu `a` ve `b` (~0,5 s) + nhun nhe. */
        function walletTo(a, b) {
            if (!wallet) return;
            var acts = [], n = 14, k;
            for (k = 1; k <= n; k++) {
                acts.push(cc.delayTime(0.036));
                acts.push(cc.callFunc((function (v) { return function () { wallet.setString(fmt(v)); }; })(Math.round(a + (b - a) * k / n))));
            }
            wallet.stopAllActions();
            wallet.setString(fmt(a));
            wallet.setScale(wk);
            wallet.runAction(cc.sequence(acts));
            wallet.runAction(cc.sequence(cc.scaleTo(0.1, wk * 1.14), cc.scaleTo(0.3, wk).easing(cc.easeBackOut())));
        }

        function setTab(t) {
            if (st.tab === t) return;
            st.tab = t;
            if (typeof CardSnd !== 'undefined') CardSnd.play('click');
            drawTabs(true);
            rebuild(true, 0.02);
            // noi dung moi truot nhe vao tu phia tab vua bam (khung dung yen)
            body.stopAllActions();
            body.setPosition(W / 2 + (t === 'tables' ? 14 : -14), H / 2);
            body.setScale(0.985);
            body.runAction(cc.spawn(cc.moveTo(0.2, W / 2, H / 2).easing(cc.easeSineOut()), cc.scaleTo(0.2, 1).easing(cc.easeSineOut())));
        }

        /** Dung lai NOI DUNG tab dang mo (khung giu nguyen; so vi cap nhat). `fresh` = chay hoat canh doi mon. */
        function rebuild(fresh, s0) {
            if (closed) return;
            B.hits.length = 0;
            content.removeAllChildren(true);
            if (wallet) { wallet.stopAllActions(); wallet.setScale(wk); wallet.setString(fmt(CardProfile.coins())); }
            stag = (s0 === undefined) ? -1 : s0;
            if (st.tab === 'backs') buildBacks(!!fresh); else buildTables(!!fresh);
            stag = -1;
        }
        var stag = -1, justUsed = false;      // stag >= 0: o / hang hien lan luot tu giay nay (mo bang, doi tab)

        /** Nhom node cua mot o / hang: `outer` dat o tam (bung / truot quanh tam), `inner` bu lai toa do noi dung. */
        function group(cx, cy, z) {
            var q = B.P(cx, cy), outer = new cc.Node(), inner = new cc.Node();
            outer.setPosition(q);
            inner.setPosition(-q.x, -q.y);
            outer.addChild(inner);
            content.addChild(outer, z);
            return { outer: outer, inner: inner };
        }
        /** O lung: bung tu nho (back-out) sau `d` giay (truoc do an han - co 0,01). */
        function popIn(nd, d) {
            nd.setScale(0.01);
            nd.runAction(cc.sequence(cc.delayTime(d), cc.scaleTo(0.26, 1).easing(cc.easeBackOut())));
        }
        /**
         * Hang ban: an, sau `d` giay hien nho (0,6) lech phai chut roi phong + truot ve cho (nhun 1,02). Mep phai hang
         * tang dan, dinh = mep that + 1% -> khong lan qua vien khung (truot xa / back-out se de len vien vang).
         */
        function slideIn(nd, d) {
            var p = nd.getPosition();
            nd.setVisible(false);
            nd.setScale(0.6);
            nd.setPosition(p.x + 18, p.y);
            nd.runAction(cc.sequence(cc.delayTime(d), cc.show(),
                cc.spawn(cc.moveTo(0.17, p.x, p.y).easing(cc.easeSineOut()), cc.scaleTo(0.17, 1.02).easing(cc.easeSineOut())),
                cc.scaleTo(0.1, 1).easing(cc.easeSineInOut())));
        }
        /** Vet sang quet qua nut (tam x, y, rong w, cao h px mockup) moi ~3 s - nut mua luon "song". */
        /**
         * Vet sang qua nut BUY (luat 19). 04/11 (anh: vet sang "lan ra vien vang", "lam sao dep va trong ko loi"): CAT vet
         * trong LONG do cua nut bang ClippingNode - stencil = chinh anh nut t_buy thu vao cho bong cua no trung long do
         * (anh 353 x 86 px: bong alpha > 0,5 o x 5..348 / y 2..79, long do trong vien vang x 14..339 / y 7..69). Thu ngang
         * deu lam hai dau tron thanh elip DET hon -> luon nam trong long nut. Vet quet ca be ngang nut (vao / ra bi cat).
         * Khong co ClippingNode (ban cu) thi bo vet sang, khong de tran.
         */
        var BUY_SIL = { w: 343, h: 77, cy: 40.5, inW: 28, inH: 62, inCy: 38 };
        function shine(x, y, w, h) {
            if (typeof cc.ClippingNode !== 'function' || !TonkUi.IMG.tf_sh_t_buy) return;
            var q = B.P(x, y), a = TonkUi.IMG.tf_sh_t_buy, Z = BUY_SIL;
            var st = TF.img('tf_sh_t_buy');
            var ky = Z.inH / Z.h;
            st.setScaleX(PX * (w * KS - Z.inW) / Z.w);
            st.setScaleY(PX * ky);
            // tam bong sau khi thu (tinh tu tam anh, y anh huong xuong) -> dua ve tam long do
            var dy = ((a.h / 2 - Z.cy) * ky - (a.h / 2 - Z.inCy)) * PX;
            st.setPosition(q.x, q.y - dy);
            var cn = new cc.ClippingNode(st);
            cn.setAlphaThreshold(0.5);
            content.addChild(cn, 5);
            cn.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.6), cc.callFunc(function () {
                TF.fx.sweep(cn, q.x, q.y, w * 1.05 / MK, h * 0.55 / MK, 1, 0);
            }))));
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
                if (h) {
                    if (typeof CardSnd !== 'undefined' && h.n !== 'tab_backs' && h.n !== 'tab_tables') CardSnd.play('click');
                    h.cb(p);
                }
            }
        }), root);
        root._onBack = function () { close(); };

        buildFrame();
        drawTabs(false);
        rebuild(true, 0.12);
        panel.setScale(0.8);
        panel.runAction(cc.scaleTo(0.3, 1).easing(cc.easeBackOut()));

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

    /** Cua hang Fiesta dang mo (cho harness / phim back ngoai). */
    TF.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

})();
