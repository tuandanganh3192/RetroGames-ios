/**
 * Hearts - HeartsLinerShop.js - cua hang lung bai / ban GRAND OCEAN LINER (HeartsLiner.openShop), anh duyet mockup
 * hl_shop_backs_f + hl_shop_tables_f 04/11/2026. Port tu SpadesReunionShop.js (cung khung may, KHAC hinh), gom ban sua
 * 3a36dfdc: mo shop = xem mon DANG DUNG (ca hai tab; doi tab cung quay ve mon dang dung). Chi dung HeartsLiner.add va
 * dinh nghia ham tren HeartsLiner; KHONG sua file dung chung. Viet ES5 (SpiderMonkey JSB).
 * Mo tu sanh (HeartsLobby.openShop: cua SHOP, dau + cua vi) lan ban (dong SHOP menu ban).
 *
 * Hai tab theo hai mockup anh duyet (card-reskin-art/gen):
 *   - tab CARD BACKS  hl_shop_backs_f  (anh den roi xuong o trung bay; quat 2 lung + Q co THAT tren be go gu vien dong,
 *                                       ten to, nut IN USE xanh la / gia + BUY; luoi 4 x 2 lung)
 *   - tab TABLES      hl_shop_tables_f (ruy bang bac, ten to, tranh ban to = nen ban THAT, gia, BUY; 5 hang ban: anh nho
 *                                       = nen ban THAT, ten, huy hieu bac, vien trang thai)
 * Luat cua hang game bai (anh 03-04/11):
 *   - MOT khung (khung go gu + tam SHOP + X cua core, vi, dai tab) dung MOT lan; doi tab chi dung lai node noi dung.
 *   - Mo shop / doi tab: mon dang xem = mon DANG DUNG. Cham mon khac CHI doi vien sang hong + o trung bay; vien trang
 *     thai giu that (gia / OWNED / IN USE) - KHONG BAO GIO chu "SELECTED".
 *   - Xem truoc bang hinh THAT: lung hln_back_<id> + mat hln_<ma> cua bo bai Liner (CardSkins.backImgFrame /
 *     CardAssets.faceFrame sau HeartsLiner.install), ban = nen bg_<ban>.webp cua core (HeartsLiner.FELT) thu nho -
 *     hop rong hon 16:9 thi giu nguyen hai dau (dao cu goc) + huy hieu giua, LAP dai ni + ray giua (khong keo meo).
 *   - Cham ra NGOAI khung KHONG dong - chi nut X va phim back cung (`_onBack`).
 *   - Luat 19: khung bung vao, o / hang hien lan luot, vi dem len, gia dem len khi doi mon; luat 20: mua = xu tu vi bay
 *     ve mon + chum tia + sao + vong song, vi dem lui.
 * Khong co mockup hop xac nhan: BUY = mua + dung luon khi du tien (nhu Spades); thieu tien thi gia do + rung bang.
 *
 * Manh rieng cua shop (vi, 2 tab, be, anh den, vach, vien sang, vien trang thai, ruy bang / huy hieu bac, hang ban) cat
 * tu tam tach Codex cua chinh mockup (scratch-mh/hearts-reskin-art/shop/cut_shop.py) + kit Codex 4 ruy bang bac
 * (shop/kit), luu x1,8 px moi diem; toa do lay THANG tu mockup (px tren anh cat 1536x864, goc tren-trai) qua `_at()` -
 * bang can giua man (khoi 1111 cung dung giua). Khung / tam SHOP / X / nut BUY / USE = bo popup core (hln_ui_*).
 * Chu Merriweather Black (HeartsLiner.text {black}) - mockup shop dung chu serif o moi cho.
 *
 * Logic giu nguyen cua hang chung: CardSkins.BACKS / FELTS (id khong doi), gia CardSkins.price (lung 1.200, ban 2.400,
 * MAIDEN VOYAGE + FIRST CLASS SALON mien phi), owns / buy / select / selected, vi CardProfile. Ten: core BACK_NAME / FELT.
 */
(function () {

    var HLN = HeartsLiner;
    var MK = HLN.MK;                        // px mockup / diem thiet ke
    var KS = 1.8 / MK;                      // px anh / px mockup
    var DIM = 150;                          // nen mo sau cua hang (mockup: sanh con ~40 % sang)

    /* -- manh anh: [w, h, cx, cy] (px anh, da gom dem 3 px; tam tren mockup cat 1536x864) - shop/pieces.json -- */
    var S = {
        /*S*/
        b_inuse: [171, 56, 789, 482], b_light: [331, 295, 392, 507], b_owned: [167, 55, 1326.5, 481.5],
        b_ped: [545, 140, 390.5, 570.5], b_price: [165, 55, 970.5, 481.5], b_sel: [174, 204, 788.5, 334],
        div: [25, 521, 677, 499], f_wallet: [245, 83, 257.5, 168], l_inuse: [352, 80, 398, 719.5],
        l_price: [294, 76, 449, 642.5], rib_bronze: [294, 59, 450, 267], rib_diamond: [294, 61, 450, 267],
        rib_gold: [266, 66, 450, 267], rib_silver: [294, 59, 450, 267], t_bronze: [166, 39, 1266, 383],
        t_diamond: [262, 50, 1273, 691], t_free: [174, 39, 1266.5, 282], t_gold: [170, 39, 1264.5, 582],
        t_row: [662, 114, 1111, 293], t_rowsel: [676, 121, 1111.5, 594], t_silver: [168, 40, 1267, 480.5],
        tab_navy: [336, 96, 951.5, 197], tab_rose: [378, 95, 605.5, 197.5]
        /*/S*/
    };
    // 9-slice ngang (ins px anh): tab / nut / vien gia gian theo be ngang, hang ban gian theo be ngang + doc
    // (dau tick / dong xu nam TRONG mep trai - giu nguyen cho khi gian)
    var NINE = { tab_rose: [60, 0, 60, 0], tab_navy: [60, 0, 60, 0], l_inuse: [135, 0, 64, 0], l_price: [104, 0, 44, 0],
                 b_inuse: [62, 0, 40, 0], b_price: [64, 0, 40, 0], b_owned: [40, 0, 40, 0],
                 t_row: [36, 30, 36, 30], t_rowsel: [52, 44, 52, 44] };
    var HALF = { b_light: 1 };              // anh den mem luu nua co (s = 2)
    (function () {
        var m = {}, k;
        for (k in S) {
            m['hln_shop_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['hln_shop_' + k].ins = NINE[k];
            if (HALF[k]) m['hln_shop_' + k].s = 2;
        }
        HLN.add(m);
    })();

    /* -- thu tu bay hang (= thu tu mockup) + bac -------------------------------------------------------- */
    // lung: MAIDEN VOYAGE, COMPASS ROSE, PORTHOLE, ROPE & ANCHOR, STAINED GLASS, MAHOGANY SALON, CAPTAIN'S CREST, BLUE RIBAND
    var BACK_ORDER = ['red', 'paw', 'unicorn', 'cake', 'shield', 'xmas', 'dots', 'diamond'];
    // ban: FIRST CLASS SALON FREE, CAPTAIN'S CABIN BRONZE, PALM COURT SILVER, SUNSET DECK GOLD, CRYSTAL BALLROOM DIAMOND
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var TIER_KEY = ['free', 'bronze', 'silver', 'gold', 'diamond'];

    // 09/11 (luat anh: cam chu nau den tren nen kem): gia + ten nho tren kem = TEAL DAM (truoc 70,22,22 / 62,12,22 gan den);
    // ten nho dung NotoSans-Bold ({noto}), so gia giu serif dam (so to = font dam cung mau)
    var C_WHITE = [255, 255, 255], C_CREAM = [252, 240, 214], C_BURG = [92, 16, 30], C_INK = [23, 80, 93];
    var C_DARK = [23, 80, 93];              // ten nho o luoi / hang
    var C_NAVY = [20, 28, 51], C_RED = [214, 30, 40], C_SH = [40, 10, 16];
    var C_ROSE = [232, 72, 126];            // vien sang "dang xem" (mockup: hong)
    var C_SUN = [255, 214, 120];            // anh den vang am (sao / tia khi doi mon)
    function col(a) { return cc.color(a[0], a[1], a[2]); }

    /* -- bo cuc (px mockup cat 1536x864, goc tren-trai) -------------------------------------------------- */
    // than khung go gu (core hln_ui_frame): tam + co NHIN THAY; tam SHOP (core title): tam, rong + cao nhin thay, co chu
    var PANEL = [768, 450, 1388, 720];
    var PLAQUE = [768, 98.5, 472, 89, 40.5];
    // nut X (core hln_ui_close): tam, duong kinh nhin thay, ban kinh cham
    var CLOSE = [1362, 161, 74, 46];
    // vi: tam chu, co chu, rong toi da
    var WAL = [279.5, 167.5, 21, 124];
    // 2 tab: o CO DINH [x trai, x phai] (manh hong = tab dang mo, xanh dem = tab kia), tam y, cao nhin thay, co chu, dy chu
    var TABS = { x: [[431, 779], [798, 1104]], y: 193.5, h: 67, ts: 23.4, ty: -0.5 };
    // vach dong doc tung tab: [x, tam y, cao nhin thay]
    var DIV_B = [676, 494, 490], DIV_T = [777, 496, 510];

    /* tab CARD BACKS */
    // quat 3 la [tam x, tam y, cao la, goc (do, cocos: thuan kim), 'B'|'Q', lac (do)] - la sau truoc, Q tren cung
    var FAN_C = [395, 410];
    var FAN = [[271, 404, 241, -15, 'B', 1.2], [398, 395, 256, 1, 'B', -0.8], [517, 420, 250, 13.6, 'Q', 0.9]];
    var FACE_Q = 'QH';
    // ten to [tam x, tam y, co, rong toi da]; nut cot trai [tam x, tam y, rong, cao nhin thay, co chu]
    var NAME_B = [397, 659, 24.9, 440];
    var BTN_B = [398, 719, 317, 56, 17.5], BTN_B_TS = 22;    // co chu IN USE (mockup) / BUY - USE (nut hong)
    // mon chua co (khong co mockup): vien gia TRAI + nut BUY PHAI tren CUNG hang nut (khong du cho 2 hang truoc day khung)
    var BUY_B = { price: [306, 719, 168, 50], buy: [486, 719, 158, 56] };
    // luoi 8 o: tam x 4 cot, tam la 2 hang, cao la; ten 2 dong / vien trang thai: dy tu tam la
    // (mockup: la hang 2 thap hon hang 1 - o day CUNG co la, hang 2 sat vien gia hang 1 nhu mockup)
    var CELL_X = [787.5, 972, 1153, 1334], CELL_Y = [337, 582], CARD_H = 155, CELL_W = 160;
    var NAME_Y = [[432, 452], [667, 687]], PILL_Y = [481.5, 719.5], CELL_TS = 11;
    // vien sang b_sel: duong vien [rong, cao] quanh la mockup (129 x 165) - tam manh = tam la
    var SEL = [129, 165];

    /* tab TABLES */
    // ruy bang bac [tam x, tam y, co chu]; ten to [tam x, tam y, co, rong toi da]
    var RIB = [449, 266.5, 14.2];
    var NAME_T = [454.5, 321.5, 31.5, 480];
    // tranh ban to: tam, rong, cao nhin thay (px mockup)
    var PREV = [442, 480, 580, 246];
    // 3 la THAT tren tranh (mockup: Q co + K chuon goc tren-phai, 9 ro goc duoi-trai): [ma, dx, dy (phan nua be ngang /
    // nua be doc tu tam, xuong = duong), cao la (phan be doc), goc]
    var DECO = [['QH', 0.52, -0.36, 0.25, -8], ['KC', 0.70, -0.20, 0.26, 10], ['9D', -0.55, 0.33, 0.24, -14]];
    // vien gia [tam x, y, rong, cao nhin thay]; chu gia [dx tu tam vien, co]; nut BUY [tam x, y, rong, cao nhin thay, co chu]
    var PRICE_T = [449, 643, 262, 50];
    var PTX_T = [16, 23];
    // 09/11 (anh: "Gui shop: tab card back so tien hien thi ben trai (canh btn buy) de vao icon coin"): chu gia nam GIUA
    // khoang TRONG ben phai dong xu cua vien (do anh sh_tap: xu het o 68 px tu mep trai vien) - [le trai, le phai] px
    var PCOIN = [74, 12];
    var BTN_T = [447.5, 719, 375, 78, 30];
    // 5 hang ban CO DINH theo mockup (long kem [x trai, x phai]; moi hang [y tren, y duoi]) - vien sang chi doi hang
    var ROW_X = [800, 1421];
    var ROW_Y = [[246, 340], [346, 442], [445, 540], [547, 644], [650, 753]];
    // manh t_row / t_rowsel tran ra ngoai long kem [trai, tren, phai, duoi] (bong + vien sang)
    var ROWM = [4, 3, 4, 5], SELM = [14, 14, 14, 14];
    // anh nho trong hang [tam x, rong, cao] (tam y = tam hang); cot chu ben phai: tam x, dy (tu mep tren hang) ten / huy
    // hieu / vien trang thai, co chu ten / chu huy hieu
    // 09/11 (anh: "tab tables: phan hien thi thong tin ben phai day va sat nhau qua (ten + nhan + gia cung 1 truc doc),
    // tham khao cac game khac"): bo cuc nhu Spades - anh nho hep lai (284 -> 250, giu ti le), cot chu [L, R]: TEN canh
    // trai o tren; HUY HIEU BAC (trai) + VIEN TRANG THAI (phai) canh nhau o duoi. Huy hieu phong deu ve cao badgeH (kim
    // cuong co ngoc hai ben: toi da badgeW), chu bac / gia / IN USE nam giua MAT (khong de dong xu / dau tick).
    var THUMB = [944, 250, 74];
    var ROW_TS = 14.6, TIER_TS = 11;
    // face = phan MAT huy hieu (bo hai dau cuon / ngoc kim cuong) theo be ngang - chu bac khong de len dau
    var ROW2 = { L: 1086, R: 1410, nameDY: 29, lineDY: 66, badgeH: 34, badgeW: 156, face: [0.7, 0.7, 0.7, 0.7, 0.5] };
    // vien trang thai hang ban = manh vien o luoi lung GIAN NGANG (cung cao than vien 35 px mockup): rong nhin thay
    var ROW_PILL = [164, 0];
    // vien gia / IN USE hang ban: khoang chu = [mep trai + le trai (dong xu / dau tick), mep phai - le phai] px mockup
    var ROW_PAD = { price: [66, 10], inuse: [64, 10] };
    // vien trang thai: { co chu, dy chu, dx chu IN USE (sau dau tick), dx so (sau dong xu), co so }
    var PILL = { b: { ts: 12.6, ty: 0, inuseTX: 13, ownTX: 0, priceTX: 19, pts: 13.6 },
                 t: { ts: 14.2, ty: 0, inuseTX: 12, ownTX: 0, priceTX: 22, pts: 15.6 } };
    // mau chu tren ruy bang / huy hieu bac (mockup: nau go gu tren vang / dong, xanh dem tren bac / kim cuong)
    var TIER_INK = [[86, 40, 14], [80, 30, 14], [24, 30, 56], [86, 40, 14], [24, 34, 74]];

    // nen ban THAT (core): 1600 x 900, hai dau (dao cu goc) rong BG_CAP px giu nguyen, huy hieu giua [MID0, 1600 - MID0]
    // giu nguyen; dai ni giua hai phan do LAP lai khi hop rong hon 16:9
    var BG_W = 1600, BG_H = 900, BG_CAP = 380, BG_MID0 = 480;

    function fmt(n) { return HLN.commas(n); }

    function backRec(id) {
        for (var i = 0; i < CardSkins.BACKS.length; i++) if (CardSkins.BACKS[i].id === id) return CardSkins.BACKS[i];
        return null;
    }
    /** Ten Liner cua mon (core FELT / BACK_NAME), thieu thi ten CardSkins. */
    function itemName(kind, id) {
        var i;
        if (kind === 'felt') {
            if (HLN.FELT[id]) return HLN.FELT[id].name;
            for (i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) return CardSkins.FELTS[i].name;
            return id;
        }
        if (HLN.BACK_NAME[id]) return HLN.BACK_NAME[id];
        var bk = backRec(id);
        return bk ? CardSkins.backName(bk) : id;
    }
    /** Ten 2 dong cho o luoi (mockup: tu cuoi xuong dong 2 - MAIDEN / VOYAGE, ROPE & / ANCHOR; mot tu = 1 dong). */
    function twoLines(s) {
        var i = s.lastIndexOf(' ');
        return i > 0 ? [s.slice(0, i), s.slice(i + 1)] : [s];
    }

    /** Sprite lung `id`: khung atlas hln_back_<id> (sau install), anh Tonk, hoac khung "back" nhuom (CLASSIC). */
    function backSprite(id) {
        var bk = backRec(id), f = cc.spriteFrameCache.getSpriteFrame('hln_back_' + id), sp;
        if (!f && bk) f = CardSkins.backImgFrame(bk);
        if (f) return new cc.Sprite(f);
        f = CardAssets.backFrame();
        sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var t = bk ? CardSkins.tintOf(bk) : null;
        if (t) sp.setColor(cc.color(t[0], t[1], t[2]));
        return sp;
    }
    /** Khung la ngua `code` ('QH') cua bo bai Liner (hln_QH), thieu thi khung CardAssets. */
    function faceFrame(code) {
        var f = cc.spriteFrameCache.getSpriteFrame('hln_' + code);
        if (f) return f;
        var c = CardDefs.fromCode(code);
        return c >= 0 ? CardAssets.faceFrame(c) : null;
    }

    /* -- nen ban THAT thu nho ---------------------------------------------------------------------------- */
    /** Duong dan nen ban `id` (core FELT co file thi dung, khong thi nen CardSkins goc). */
    function bgPath(id) {
        var v = HLN.FELT[id];
        if (v && HLN.hasFile(v.bg)) return HLN.DIR + v.bg;
        for (var i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) return CardSkins.FELTS[i].bg;
        return null;
    }
    // texture nen ban shop tu nap (khong co trong cache truoc do) - dong shop thi tra lai (5 x 1600x900 ton VRAM)
    var _ownTex = {};
    function bgTex(id) {
        var p = bgPath(id);
        if (!p) return null;
        var tc = cc.textureCache;
        if (!tc.getTextureForKey(p) && !_ownTex[p]) _ownTex[p] = 1;
        return tc.addImage(p);
    }
    function dropTex() {
        var tc = cc.textureCache, sel = bgPath(CardSkins.selected('felt'));
        for (var p in _ownTex) {
            // nen ban dang dung giu lai (ban sap dung toi); sprite dang giu texture van song (cocos retain)
            if (p !== sel) { try { tc.removeTextureForKey(p); } catch (e) {} }
        }
        _ownTex = {};
    }
    /**
     * Tranh ban THAT `id` vua hop w x h (diem), tam (0, 0) cua node tra ve. Hop <= 16:9: anh nguyen co nhoi vua. Hop rong
     * hon: hai dau [0, CAP] / [W - CAP, W] + giua [MID0, W - MID0] giu nguyen ti le; khoang giua moi ben lap dai nguon
     * [CAP, MID0] SO LE lan, lat guong xen ke (thuan - lat - thuan...) nen moi duong noi lien mau / vien, khong vet doc;
     * cac dai co gian nhe cho vua khit (khong keo meo huy hieu / dao cu goc).
     */
    function tablePic(id, w, h) {
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var tex = bgTex(id);
        if (!tex) return node;
        var tw = tex.width || (tex.getPixelsWide ? tex.getPixelsWide() : BG_W), th = tex.height || (tex.getPixelsHigh ? tex.getPixelsHigh() : BG_H);
        var k = h / th, need = w / k;
        if (need <= tw + 0.5) {
            var one = new cc.Sprite(tex);
            one.setScale(w / tw, k);
            node.addChild(one, 0);
            return node;
        }
        // dai nguon [sx, sx + sw] dat tu x = dx (px nguon tinh tren be ngang `need`), rong dat dw, lat guong neu flip
        var put = function (sx, sw, dx, dw, flip) {
            var sp = new cc.Sprite(tex, cc.rect(sx, 0, sw, th));
            sp.setAnchorPoint(0, 0.5);
            if (flip) sp.setFlippedX(true);
            sp.setScale(k * dw / sw, k);
            sp.setPosition(-w / 2 + dx * k, 0);
            node.addChild(sp, 0);
        };
        var cap = Math.round(tw * BG_CAP / BG_W), m0 = Math.round(tw * BG_MID0 / BG_W), seg = m0 - cap;
        var mid = tw - 2 * m0, gap = (need - 2 * cap - mid) / 2;
        var n = Math.max(1, Math.ceil(gap / seg - 0.25));
        if (n % 2 === 0) n++;
        var tw1 = gap / n;
        put(0, cap, 0, cap, false);
        put(tw - cap, cap, need - cap, cap, false);
        put(m0, mid, cap + gap, mid, false);
        for (var i = 0; i < n; i++) {
            // trai: dai thu i tu mep dau trai; phai: doi xung (nguon [tw - m0, tw - cap]) tu mep dau phai vao
            put(cap, seg, cap + i * tw1, tw1, i % 2 === 1);
            put(tw - m0, seg, need - cap - (i + 1) * tw1, tw1, i % 2 === 1);
        }
        return node;
    }
    /** 3 la THAT tren tranh ban w x h (DECO) - gan vao `parent` tam (0, 0). */
    function decoCards(parent, w, h, z) {
        var nd = new cc.Node();
        nd.setCascadeOpacityEnabled(true);
        parent.addChild(nd, z || 2);
        for (var i = 0; i < DECO.length; i++) {
            var d = DECO[i], f = faceFrame(d[0]);
            if (!f) continue;
            var sp = new cc.Sprite(f);
            sp.setScale(d[3] * h / Math.max(1, sp.getContentSize().height));
            sp.setRotation(d[4]);
            sp.setPosition(d[1] * w / 2, -d[2] * h / 2);
            nd.addChild(sp, i);
        }
        return nd;
    }

    /** Diem thiet ke cua mot diem tren mockup (anh cat 1536x864) - bang can giua man. */
    function _at(W, H, x, y) { return cc.p(W / 2 + (x - 768) / MK, H / 2 + (432 - y) / MK); }

    /** Sprite 9-slice anh core / shop `key` rong NHIN THAY wv, cao NHIN THAY hv (diem; anh co dem 3 px). */
    function nineKey(key, wv, hv) {
        var a = HLN.IMG[key];
        if (!a) return new cc.Node();
        var hv0 = (a.h - 6) / 1.8 * ((a.s) || 1), k = hv / hv0;
        var sp = HLN.slice9(key, wv / k + 2 * HLN.PADU, a.h / 1.8);
        sp.setScale(sp.getScale() * k);
        return sp;
    }

    /** Bo dung hinh tren mot node: manh (`piece`), chu (`tx`), o cham (`hit`), deu theo toa do mockup. */
    function builder(W, H, node) {
        var b = { hits: [] };
        b.P = function (x, y) { return _at(W, H, x, y); };
        b.add = function (n, z) { node.addChild(n, z || 1); return n; };
        b.piece = function (name, z, x, y) {
            var s = S[name];
            if (!s) return null;
            var sp = HLN.img('hln_shop_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Manh 9-slice `name` tam (x, y) mockup, rong / cao NHIN THAY w / h px mockup (h bo trong = cao manh). */
        b.nine = function (name, z, x, y, w, h) {
            var s = S[name];
            if (!s) return null;
            var sp = nineKey('hln_shop_' + name, w / MK, (h || (s[1] - 6) / KS) / MK);
            sp.setPosition(b.P(x, y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Manh 9-slice HAI CHIEU `name` phu hop [x0, y0, x1, y1] mockup (manh khong ke dem 3 px). */
        b.box = function (name, z, x0, y0, x1, y1) {
            if (!S[name]) return null;
            var sp = HLN.slice9('hln_shop_' + name, (x1 - x0) / MK + 2 * HLN.PADU, (y1 - y0) / MK + 2 * HLN.PADU);
            sp.setPosition(b.P((x0 + x1) / 2, (y0 + y1) / 2));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Anh core (hln_ui_*) 9-slice tam (x, y), rong / cao NHIN THAY w / h px mockup. */
        b.core = function (key, z, x, y, w, h) {
            var sp = nineKey(key, w / MK, h / MK);
            sp.setPosition(b.P(x, y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /**
         * Chu serif Merriweather Black, (x, y) = TAM chu tren mockup (ax 0 = x la mep trai).
         * o: { c, ax, sh (false = khong bong), shc, shy, outline, ow, maxW (px mockup), z, sans, noto }
         */
        b.tx = function (s, size, x, y, o) {
            o = o || {};
            var t = HLN.text(s, size, {
                black: !o.sans && !o.noto, noto: o.noto, color: col(o.c || C_WHITE), ax: o.ax,
                shadow: o.sh !== false, shadowColor: col(o.shc || C_SH), shDY: (o.shy === undefined) ? 1.5 : o.shy,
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
    function glint(sp, mk, d0, flash, peak, per) {
        var cs = sp.getContentSize(), g = mk();
        g.setPosition(cs.width / 2, cs.height / 2);
        HLN.fx.additive(g);
        g.setOpacity(0);
        sp.addChild(g, 1);
        if (flash >= 0) {
            var f = mk();
            f.setPosition(cs.width / 2, cs.height / 2);
            HLN.fx.additive(f);
            f.setOpacity(0);
            sp.addChild(f, 2);
            f.runAction(cc.sequence(cc.delayTime(flash), cc.fadeTo(0.06, peak || 150), cc.fadeOut(0.42), cc.removeSelf()));
        }
        var rest = Math.max(0.5, (per || 4.5) - 0.62);
        g.runAction(cc.sequence(cc.delayTime(d0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.2, 70).easing(cc.easeSineOut()),
                                                     cc.fadeTo(0.42, 0).easing(cc.easeSineIn()), cc.delayTime(rest))));
        })));
    }

    /* ================================================================== *
     * BANG CUA HANG
     * ================================================================== */
    var _cur = null;

    HLN.openShop = function (layer, opts) {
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
        // bang nam trong node rieng (hoat canh bat ra quanh TAM khung, nen mo dung yen)
        var pc = _at(W, H, PANEL[0], PANEL[1]);
        var panel = new cc.Node();
        panel.setPosition(pc);
        root.addChild(panel, 1);
        var inner = new cc.Node();
        inner.setPosition(-pc.x, -pc.y);
        panel.addChild(inner);
        var frame = new cc.Node();              // khung + vi (dung mot lan)
        inner.addChild(frame, 0);
        var body = new cc.Node();               // noi dung tab (dung lai moi lan doi tab / mon)
        body.setPosition(pc);
        inner.addChild(body, 1);
        var content = new cc.Node();
        content.setPosition(-pc.x, -pc.y);
        body.addChild(content);
        var top = new cc.Node();                // dai tab + X (dung mot lan, tren noi dung)
        inner.addChild(top, 2);

        var closed = false, BF = builder(W, H, frame), BT = builder(W, H, top), B = builder(W, H, content), api = null;
        var tabs = null, wallet = null, buyBtn = null, intro = false, focusHold = null;
        var st = {
            tab: (opts.tab === 'tables') ? 'tables' : 'backs',
            // anh 04/11 ("khi vao luon focus vao ban dang dung"): mo shop = xem mon DANG DUNG ca hai tab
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
            panel.setPosition(pc);
            panel.setScale(1);
            panel.runAction(cc.sequence(cc.moveBy(0.05, 6, 0), cc.moveBy(0.05, -12, 0),
                                        cc.moveBy(0.05, 12, 0), cc.moveBy(0.05, -6, 0)));
        }

        /* ================= KHUNG CHUNG (dung mot lan) ================= */
        function buildFrame() {
            // khung go gu + long kem (core 9-slice) - than nhin thay PANEL
            var fr = HLN.slice9('hln_ui_frame', PANEL[2] / MK + 2 * HLN.PADU, PANEL[3] / MK + 2 * HLN.PADU);
            fr.setPosition(BF.P(PANEL[0], PANEL[1]));
            frame.addChild(fr, 0);
            // anh den am cua o trung bay (ben trai) - nam tren long kem, duoi moi noi dung
            var lt = BF.piece('b_light', 1);
            if (lt) breathe(lt, 205, 2.2, 255);
            // tam SHOP (core title) - co theo mockup
            var pa = HLN.IMG.hln_ui_plaque, ph = pa ? (pa.h - 6) / 1.8 : 58, kp = (PLAQUE[3] / MK) / ph;
            var tl = HLN.title(top, 'SHOP', 0, 0, { size: PLAQUE[4] / kp, w: PLAQUE[2] / MK / kp + 2 * HLN.PADU, z: 4 });
            tl.setScale(kp);
            tl.setPosition(BT.P(PLAQUE[0], PLAQUE[1]));
            BF.piece('f_wallet', 2);
            wallet = BF.tx(fmt(CardProfile.coins()), WAL[2], WAL[0], WAL[1], { c: C_CREAM, maxW: WAL[3], shy: 1.5 });
            var xb = HLN.img('hln_ui_close'), xa = HLN.IMG.hln_ui_close;
            if (xa) xb.setScale(xb.getScale() * (CLOSE[2] / MK) / ((xa.w - 6) / 1.8));
            xb.setPosition(BT.P(CLOSE[0], CLOSE[1]));
            top.addChild(xb, 5);
            var hr = CLOSE[3];
            BT.hit('close', CLOSE[0] - hr, CLOSE[1] - hr, CLOSE[0] + hr, CLOSE[1] + hr, function () { bump(xb); close(); });
            for (var i = 0; i < 2; i++) {
                (function (i) {
                    var t = TABS.x[i];
                    BT.hit(i ? 'tab_tables' : 'tab_backs', t[0], TABS.y - TABS.h / 2 - 6, t[1], TABS.y + TABS.h / 2 + 6,
                           function () { setTab(i ? 'tables' : 'backs'); });
                })(i);
            }
            tabs = new cc.Node();
            top.addChild(tabs, 2);
        }

        /**
         * Dai tab = hai O CO DINH (CARD BACKS trai, TABLES phai - be ngang theo mockup); tab dang mo = vien HONG, tab kia
         * = vien XANH DEM (ca hai mockup), chu kem serif vien toi. Doi tab chi doi vien (vien moi nay nhe).
         */
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var L = [['backs', 'CARD BACKS'], ['tables', 'TABLES']];
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], t = TABS.x[i], cx = (t[0] + t[1]) / 2;
                var BTb = builder(W, H, tabs);
                var sp = BTb.nine(on ? 'tab_rose' : 'tab_navy', 1, cx, TABS.y, t[1] - t[0], TABS.h);
                var tx = BTb.tx(L[i][1], TABS.ts, cx, TABS.y + TABS.ty,
                                { c: C_CREAM, outline: on ? [110, 16, 48] : [8, 12, 30], ow: 1.3, shy: 2, z: 4 });
                if (on && pop && sp) {
                    var s0 = sp.getScale();
                    sp.setScale(s0 * 0.94);
                    sp.runAction(cc.scaleTo(0.2, s0).easing(cc.easeBackOut()));
                    var t0 = tx.getScale();
                    tx.setScale(t0 * 0.9);
                    tx.runAction(cc.scaleTo(0.2, t0).easing(cc.easeBackOut()));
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

        /* ================= COT TRAI: nut / vien gia (theo mockup tung tab) ================= */
        /**
         * Nut hanh dong cot trai. Dang dung: nut XANH LA "IN USE" + dau tick (manh l_inuse cua mockup) cho nut. Da co:
         * nut hong USE. Chua co: vien gia (kem + dong xu, chu do khi thieu tien) + nut hong BUY - tab TABLES: vien tren,
         * nut duoi (mockup); tab CARD BACKS: vien TRAI + nut PHAI cung hang (duoi ten khong du cho 2 hang).
         */
        function buyColumn(kind, id, it, fresh) {
            var back = kind === 'back', bx = back ? BTN_B : BTN_T;
            var node = new cc.Node();               // nut = node rieng (nay khi bam / xu cham)
            var q = B.P(bx[0], bx[1]);
            node.setPosition(q);
            content.addChild(node, 5);
            var hold = new cc.Node();
            hold.setPosition(-q.x, -q.y);
            node.addChild(hold);
            var BB = builder(W, H, hold);
            buyBtn = node;
            if (it.using) {
                // tab ban: nut IN USE cao bang mockup tab lung (manh nho hon nut BUY ban - khong phong to manh cat)
                var bw = back ? bx[2] : 340, bh = back ? bx[3] : 62;
                var iu = BB.nine('l_inuse', 1, bx[0], bx[1], bw, bh);
                var lt = BB.tx('IN USE', BTN_B[4] * bh / BTN_B[3], bx[0] + 23 * bh / BTN_B[3], bx[1],
                               { c: C_WHITE, outline: [10, 70, 20], ow: 1.2, shc: [8, 50, 12], shy: 1.5, z: 7 });
                var ls = lt.getScale();
                lt.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, ls * 1.06).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(0.8, ls).easing(cc.easeSineInOut()))));
                if (iu && fresh) {
                    node.setScale(0.86);
                    node.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
                }
                return;
            }
            var label = it.owned ? 'USE' : 'BUY', bxx = bx[0], bw2 = bx[2], bh2 = bx[3], ts = back ? BTN_B_TS : bx[4];
            if (!it.owned) {
                var P = back ? BUY_B.price : PRICE_T;
                if (back) { bxx = BUY_B.buy[0]; bw2 = BUY_B.buy[2]; bh2 = BUY_B.buy[3]; }
                var pp = B.nine('l_price', 6, P[0], P[1], P[2], P[3]);
                var pk = P[3] / PRICE_T[3];
                var tx0 = P[0] - P[2] / 2 + PCOIN[0] * pk, tx1 = P[0] + P[2] / 2 - PCOIN[1] * pk;
                var pt = B.tx(fmt(it.price), PTX_T[1] * pk, (tx0 + tx1) / 2, P[1],
                              { c: it.poor ? C_RED : C_INK, sh: false, maxW: tx1 - tx0, z: 7 });
                // gia DEM LEN khi doi mon (luat 19)
                if (fresh && it.price > 0) HLN.countUp(pt, 0, it.price, 0.4, fmt, 0.08);
                if (fresh && pp) {
                    var p0 = pp.getScale();
                    pp.setScale(p0 * 0.8);
                    pp.runAction(cc.sequence(cc.delayTime(0.06), cc.scaleTo(0.26, p0).easing(cc.easeBackOut())));
                }
            }
            var key = 'hln_ui_btn_rose';
            var sp = nineKey(key, bw2 / MK, bh2 / MK);
            sp.setPosition(BB.P(bxx, bx[1]));
            hold.addChild(sp, 1);
            BB.tx(label, ts, bxx, bx[1] - 1, { c: C_WHITE, outline: [110, 16, 48], ow: 1.4, shy: 2.5, z: 7 });
            if (fresh) {
                node.setScale(0.86);
                node.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
            }
            B.hit('buy', bxx - bw2 / 2, bx[1] - bh2 / 2 - 4, bxx + bw2 / 2, bx[1] + bh2 / 2 + 4,
                  function () { bump(node); act(kind, id, info(kind, id)); });
        }

        /** Vach dong doc giua cot trai va luoi / hang (cho + cao theo mockup tung tab). */
        function divider(D) {
            var s = S.div;
            if (!s) return;
            var d = B.piece('div', 1, D[0], D[1]);
            var h0 = (s[1] - 6) / KS;
            if (d && Math.abs(D[2] - h0) > 1) d.setScaleY(d.getScaleY() * D[2] / h0);
        }

        /* ================= tab CARD BACKS ================= */
        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            divider(DIV_B);
            B.piece('b_ped', 2);
            fan(id, fresh);
            B.tx(itemName('back', id), NAME_B[2], NAME_B[0], NAME_B[1], { c: C_BURG, sh: false, maxW: NAME_B[3] });
            buyColumn('back', id, info('back', id), fresh);
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai (moi o cung co): la lung THAT, ten 2 dong, MOT vien trang thai; dang xem = vien hong sang. */
        function tile(i) {
            var r = i < 4 ? 0 : 1, id = BACK_ORDER[i], it = info('back', id), x = CELL_X[i % 4], cy = CELL_Y[r];
            var sp = backSprite(id);
            var T = cell(i, x, cy + 30, 3);
            var ch = sp.getContentSize().height, cw = sp.getContentSize().width;
            sp.setScale(CARD_H / MK / Math.max(1, ch));
            sp.setPosition(T.P(x, cy));
            T.add(sp, 3);
            if (it.pick && S.b_sel) {
                var vw = CARD_H * cw / Math.max(1, ch), sx = vw / SEL[0], sy = CARD_H / SEL[1];
                // vien sang hong: manh mockup + mot lop CONG SANG tho
                for (var gi = 0; gi < 2; gi++) {
                    var g = T.piece('b_sel', 4 + gi, x, cy), g0 = g.getScale();
                    g.setScale(g0 * sx, g0 * sy);
                    if (gi) {
                        HLN.fx.additive(g); g.setOpacity(30);
                        g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 140).easing(cc.easeSineInOut()),
                                                                 cc.fadeTo(0.9, 30).easing(cc.easeSineInOut()))));
                    }
                }
            }
            var nm = twoLines(itemName('back', id));
            for (var li = 0; li < nm.length; li++) {
                T.tx(nm[li], CELL_TS, x, nm.length === 1 ? (NAME_Y[r][0] + NAME_Y[r][1]) / 2 : NAME_Y[r][li],
                     { c: C_DARK, sh: false, noto: true, maxW: CELL_W + 10 });
            }
            pill(T, 'b', it, x, PILL_Y[r]);
            B.hit('tile' + i, x - CELL_W / 2, cy - CARD_H / 2 - 6, x + CELL_W / 2, PILL_Y[r] + 18, function () { focus('back', id); });
        }

        /**
         * MOT vien trang thai: IN USE (xanh la + dau tick, sang nhip) / OWNED (xanh dem) / gia (kem + dong xu; chu do
         * khi thieu tien). Khong bao gio "SELECTED".
         */
        function pill(BB, tab, it, x, y) {
            var P = PILL[tab];
            // luoi lung: manh nguyen co; hang ban: cung manh gian ngang (ROW_PILL)
            var pc = function (k, z) {
                return tab === 'b' ? BB.piece('b_' + k, z, x, y) : BB.nine('b_' + k, z, x, y, ROW_PILL[0], ROW_PILL[1] || 0);
            };
            // hang ban: chu nam giua khoang trong cua vien (sau dong xu / dau tick), co rong toi da = khoang do
            var rowT = (tab !== 'b'), hw = ROW_PILL[0] / 2;
            var mid = function (pad) { return x + (pad[0] - pad[1]) / 2; };
            if (it.using) {
                pc('inuse', 5);
                var pg = pc('inuse', 6);
                if (pg) { HLN.fx.additive(pg); breathe(pg, 0, 0.85, 80); }
                BB.tx('IN USE', P.ts, rowT ? mid(ROW_PAD.inuse) : x + P.inuseTX, y + P.ty,
                      { c: C_WHITE, outline: [10, 70, 20], ow: 1, sh: false, z: 7,
                        maxW: rowT ? 2 * hw - ROW_PAD.inuse[0] - ROW_PAD.inuse[1] : 0 });
            } else if (it.owned) {
                pc('owned', 5);
                BB.tx('OWNED', P.ts, x + P.ownTX, y + P.ty, { c: C_CREAM, sh: false, z: 7, maxW: rowT ? 2 * hw - 30 : 0 });
            } else {
                pc('price', 5);
                BB.tx(it.price ? fmt(it.price) : 'FREE', P.pts, rowT ? mid(ROW_PAD.price) : x + P.priceTX, y + P.ty,
                      { c: it.poor ? C_RED : C_INK, sh: false, z: 7,
                        maxW: rowT ? 2 * hw - ROW_PAD.price[0] - ROW_PAD.price[1] : 96 });
            }
        }

        /**
         * Quat 3 la tren be go gu (mockup): 2 lung `id` (khung THAT hln_back_<id>) + Q co (khung that hln_QH) truoc cung.
         * SONG: ca quat bong nhe; la lac nhe nguoc chieu; anh kim quet ngang (ban sao cong sang lech pha); sao lap lanh.
         * Doi lung: 3 la bung tu giua ra (xoe + nay), loe sang, vong song + sao bung.
         */
        function fan(id, fresh) {
            var c0 = B.P(FAN_C[0], FAN_C[1]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 3);
            focusHold = hold;
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(1.8, 0, 2.4).easing(cc.easeSineInOut()),
                                                        cc.moveBy(1.8, 0, -2.4).easing(cc.easeSineInOut()))));
            var mid = B.P(FAN[1][0], FAN[1][1]);
            for (var i = 0; i < FAN.length; i++) {
                var c = FAN[i], q = B.P(c[0], c[1]), face = c[4] === 'Q';
                var f = face ? faceFrame(FACE_Q) : null, sp = face ? mkFrame(f)() : backSprite(id);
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
                glint(sp, face ? mkFrame(f) : mkBack(id), 1.4 + 0.16 * i, fresh ? 0.3 + 0.05 * i : -1, 120, 4.6);
            }
            HLN.fx.twinkle(content, c0.x, c0.y + 10, 330 / MK, 240 / MK, 6, 0.75, 0, 0.7, 0.4, col(C_SUN));
            if (fresh) {
                HLN.fx.stars(content, c0.x, c0.y, 6, 8, 170 / MK, 0.2, 0.8, col(C_SUN));
                HLN.fx.shock(content, c0.x, c0.y - 40 / MK, 2, 2.2, 0.12, col(C_SUN));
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
            divider(DIV_T);
            var rk = S['rib_' + TIER_KEY[k]] ? 'rib_' + TIER_KEY[k] : 'rib_gold';
            var rb = B.piece(rk, 4, RIB[0], S[rk] ? S[rk][3] : RIB[1]);
            if (rb && fresh) {
                var r0 = rb.getScale();
                rb.setScale(r0 * 0.7);
                rb.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, r0).easing(cc.easeBackOut())));
            }
            B.tx(TIER[k], RIB[2], RIB[0], RIB[1], { c: TIER_INK[k], sh: false, maxW: 150, z: 7 });
            B.tx(itemName('felt', id), NAME_T[2], NAME_T[0], NAME_T[1], { c: C_BURG, sh: false, maxW: NAME_T[3] });
            preview(id, k, fresh);
            buyColumn('felt', id, info('felt', id), fresh);
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /**
         * Tranh ban to = nen ban THAT thu nho (tablePic) + 3 la THAT. SONG: bong nhe, anh kim loe qua (ban sao cong),
         * sao lap lanh. Doi ban: tranh nay ra, 3 la roi xuong (nay), sao bung.
         */
        function preview(id, k, fresh) {
            var c0 = B.P(PREV[0], PREV[1]), w = PREV[2] / MK, h = PREV[3] / MK;
            var hold = new cc.Node();
            hold.setPosition(c0);
            hold.setCascadeOpacityEnabled(true);
            content.addChild(hold, 2);
            focusHold = hold;
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(2.0, 0, 1.8).easing(cc.easeSineInOut()),
                                                        cc.moveBy(2.0, 0, -1.8).easing(cc.easeSineInOut()))));
            var pic = tablePic(id, w, h);
            hold.addChild(pic, 1);
            var dc = decoCards(hold, w, h, 3);
            if (fresh) {
                hold.setScale(0.9);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                var p = dc.getPosition();
                dc.setPosition(p.x, p.y + 20);
                dc.setScale(1.25);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.3, p.x, p.y).easing(cc.easeBounceOut()),
                                                                      cc.scaleTo(0.3, 1).easing(cc.easeBounceOut()), cc.fadeIn(0.12))));
                HLN.fx.stars(content, c0.x, c0.y, 6, 8, 230 / MK, 0.16, 0.9, col(C_SUN));
            }
            // vet sang quet ngang tranh (orb Codex cua core), lap lai
            var sw = new cc.Node();
            content.addChild(sw, 4);
            sw.runAction(cc.repeatForever(cc.sequence(cc.delayTime(fresh ? 0.5 : 1.6), cc.callFunc(function () {
                HLN.fx.sweep(sw, c0.x, c0.y, w * 0.8, h * 0.45, 0, 0, col(C_SUN));
            }), cc.delayTime(3.6))));
            HLN.fx.twinkle(content, c0.x, c0.y, w * 0.95, h * 0.9, 5, 0.85, 0, 0.6, 0.5, col(C_SUN));
        }

        /**
         * Hang ban (CO DINH cho theo mockup): long kem (dang xem = vien hong sang), anh nho = nen ban THAT + 3 la that,
         * cot chu ben phai: ten, huy hieu bac, MOT vien trang thai.
         */
        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), R = ROW_Y[i], y0 = R[0], y1 = R[1], cy = (y0 + y1) / 2;
            var x0 = ROW_X[0], x1 = ROW_X[1];
            var T = cell(i, (x0 + x1) / 2, cy, it.pick ? 2 : 1);
            var rk = it.pick ? 't_rowsel' : 't_row', M = it.pick ? SELM : ROWM;
            var rx0 = x0 - M[0], rx1 = x1 + M[2], ry0 = y0 - M[1], ry1 = y1 + M[3];
            T.box(rk, 1, rx0, ry0, rx1, ry1);
            // (khong chong ban sao cong sang len hang: long kem bi day thanh trang - vien hong cua manh da du sang)
            var tq = T.P(THUMB[0], cy), tn = new cc.Node();
            tn.setPosition(tq);
            tn.setCascadeOpacityEnabled(true);
            T.add(tn, 3);
            tn.addChild(tablePic(id, THUMB[1] / MK, THUMB[2] / MK), 0);
            decoCards(tn, THUMB[1] / MK, THUMB[2] / MK, 1);
            T.tx(itemName('felt', id), ROW_TS, ROW2.L, y0 + ROW2.nameDY, { c: C_DARK, sh: false, noto: true, ax: 0, maxW: ROW2.R - ROW2.L });
            var tk = 't_' + TIER_KEY[i], ts = S[tk], ly = y0 + ROW2.lineDY;
            var vw = (ts[0] - 6) / KS, vh = (ts[1] - 6) / KS, bk = Math.min(ROW2.badgeH / vh, ROW2.badgeW / vw), bw = vw * bk;
            var bp = T.piece(tk, 6, ROW2.L + bw / 2, ly);
            if (bp) bp.setScale(bp.getScale() * bk);
            T.tx(TIER[i], TIER_TS, ROW2.L + bw / 2, ly, { c: TIER_INK[i], sh: false, z: 7, maxW: bw * ROW2.face[i] - 6 });
            pill(T, 't', it, ROW2.R - ROW_PILL[0] / 2, ly);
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
        function focusPt(kind) {
            return kind === 'back' ? B.P(FAN_C[0], FAN_C[1]) : B.P(PREV[0], PREV[1]);
        }

        /** Chum tia xoay (fx Codex core) bung sau mon vua mua / doi, tat dan sau ~1,3 s. */
        function flare(kind) {
            var f = focusPt(kind), back = kind === 'back';
            var hp = focusHold && focusHold.getParent() ? focusHold : null;
            var n = hp ? HLN.fx.burst(hp, 0, 0, -1, back ? 2.4 : 2.6, 0, col(C_SUN))
                       : HLN.fx.burst(content, f.x, f.y, 2, back ? 2.4 : 2.6, 0, col(C_SUN));
            n.runAction(cc.sequence(cc.delayTime(1.0), cc.fadeOut(0.45), cc.removeSelf()));
            HLN.fx.stars(content, f.x, f.y, 7, 12, 230 / MK, 0, 0.9, col(C_SUN));
            HLN.fx.shock(content, f.x, f.y, 7, back ? 2.4 : 3.2, 0.04, col(C_SUN));
        }

        /**
         * Dung mon (`bought` = vua mua). Luat 20: mua xong XU TU VI BAY cong ve mon vua mua (HLN.flyCoins: bung, lat,
         * cham thi loe + tieng xu), vi DEM LUI tu so cu ve so moi; dong dau cham mon thi chum tia + sao + vong song bung.
         */
        function use(kind, id, bought, c0) {
            if (!CardSkins.select(kind, id)) return;
            rebuild(true);
            var bx = kind === 'back' ? BTN_B : BTN_T, c = B.P(bx[0], bx[1]);
            HLN.fx.stars(content, c.x, c.y, 8, 10, 200 / MK, 0, 0.8, col(C_SUN));
            if (bought) {
                HLN.fx.shock(content, c.x, c.y, 8, 2.6, 0, col(C_ROSE));
                var wp = BF.P(WAL[0] - 80, WAL[1]), f = focusPt(kind);
                HLN.countUp(wallet, c0, CardProfile.coins(), 0.75, fmt, 0.05);
                HLN.flyCoins(root, wp.x, wp.y, 8, { x: f.x, y: f.y }, function () { if (!closed) flare(kind); },
                             function () { if (!closed && buyBtn) HLN.bump(buyBtn); }, 10);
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
            body.setPosition(pc.x + (t === 'tables' ? 14 : -14), pc.y);
            body.setScale(0.985);
            body.runAction(cc.spawn(cc.moveTo(0.2, pc.x, pc.y).easing(cc.easeSineOut()), cc.scaleTo(0.2, 1).easing(cc.easeSineOut())));
        }

        /** Dung lai NOI DUNG tab dang mo (khung giu nguyen; so vi cap nhat). `fresh` = chay hoat canh doi mon. */
        function rebuild(fresh) {
            if (closed) return;
            B.hits.length = 0;
            content.removeAllChildren(true);
            buyBtn = null;
            focusHold = null;
            if (wallet) wallet.setString(fmt(CardProfile.coins()));
            if (st.tab === 'backs') buildBacks(!!fresh); else buildTables(!!fresh);
        }

        function find(p) { return BT.find(p) || B.find(p); }

        function close() {
            if (closed) return;
            closed = true;
            if (root.getParent()) root.removeFromParent(true);
            dropTex();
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
                    HLN.snd('click');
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
        HLN.countUp(wallet, 0, CardProfile.coins(), 0.7, fmt, 0.18);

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

    /** Cua hang Liner dang mo (cho harness / phim back ngoai / ban cho shop dong moi hien bang cuoc). */
    HLN.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

})();
