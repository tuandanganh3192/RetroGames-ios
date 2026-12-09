/**
 * Spades - SpadesReunionShop.js - cua hang lung bai / ban FAMILY REUNION (SpadesReunion.openShop), anh duyet mockup
 * sp_shop_backs + sp_shop_tables 04/11/2026. Port tu PusoyDosSkylineShop.js (cung khung may, KHAC hinh). Chi dung
 * SpadesReunion.add va dinh nghia ham tren SpadesReunion; KHONG sua file dung chung. Viet ES5 (SpiderMonkey JSB).
 * Mo duoc tren ca sanh (SpadesLobby.openShop) lan ban (dong SHOP menu - SpadesReunion.table._tgStore cua phien chinh).
 *
 * Hai tab theo hai mockup anh duyet (card-reskin-art/gen):
 *   - tab CARD BACKS  sp_shop_backs   (quat lung - Q co - lung tren be trang vien vang + tia nang vang, ten, gia, BUY;
 *                                      luoi 4 x 2 lung)
 *   - tab TABLES      sp_shop_tables  (ten + ruy bang bac co canh nguyet que, tranh ban to tren be + tia nang, gia, BUY;
 *                                      5 hang ban)
 * Luat cua hang game bai (anh 03/11, Pusoy):
 *   - MOT khung (khung xanh hoang gia + tam SHOP + 2 hoa huong duong, vi, X, dai tab) dung MOT lan; doi tab chi dung lai
 *     node noi dung. Noi dung moi tab dat DUNG cho cua mockup tab do (vach vang doc, cot trai, luoi / hang).
 *   - Moi o lung: la lung THAT (sdr_back_<id> cua bo bai Reunion) + ten + MOT vien trang thai; "dang xem" = vien xanh
 *     sang (hang ban cung vay).
 *   - La bai tren tranh ban / anh nho = khung THAT cua bo bai (sdr_<ma>), la in san trong mockup da xoa (tam tach).
 *   - Cham ra NGOAI khung KHONG dong - chi nut X va phim back cung (`_onBack`).
 * Khong co mockup hop xac nhan: BUY = mua + dung luon khi du tien; thieu tien thi gia do + rung bang, khong lam gi.
 *
 * Manh cat tu tam tach Codex cua chinh mockup (scratch-mh/spades-reskin-art/shop/cut_shop.py), luu x1,8 px moi diem;
 * toa do lay THANG tu mockup (px tren anh cat 1536x864, goc tren-trai) qua `_at()` - bang can giua man. Tranh ban to
 * cua 4 ban kia + ruy bang 4 bac kia + nut IN USE to = kit Codex cung khuon (shop/mk_kit_shop.py). Chu Fredoka
 * (SpadesReunion.text).
 *
 * Logic giu nguyen cua hang chung: CardSkins.BACKS / FELTS (id khong doi), gia CardSkins.price (lung 1.200, ban 2.400,
 * REUNION + FAMILY REUNION mien phi), owns / buy / select / selected, vi CardProfile. Ten lung / ban lay tu
 * SpadesReunion.BACK_NAME / FELT (thieu thi CardSkins).
 */
(function () {

    var SDR = SpadesReunion;
    var MK = SDR.MK;                        // px mockup / diem thiet ke
    var KS = 1.8 / MK;                      // px anh / px mockup
    var DIM = 150;                          // nen mo sau cua hang (mockup: sanh con ~40 % sang)

    /* -- manh anh: [w, h, cx, cy] (px anh, da gom dem 3 px; tam tren mockup cat 1536x864) - shop/pieces.json -- */
    var S = {
        /*S*/
        b_halo: [364, 286, 408.5, 329.5], b_inuse: [162, 61, 743, 455.5], b_owned: [155, 61, 1192.5, 455.5],
        b_ped: [440, 116, 429.5, 522], b_price: [154, 62, 894, 715], b_sel: [177, 214, 1044, 578],
        div: [23, 568, 652, 496], f_close: [111, 113, 1222.5, 88.5], f_frame: [1187, 864, 742, 418],
        f_wallet: [244, 91, 340, 148], l_buy: [361, 109, 434.5, 731.5], l_inuse: [347, 101, 434, 727.5],
        l_price: [233, 71, 434, 651], prev_carpet: [506, 373, 452, 520], prev_casino: [536, 351, 448.5, 518.2],
        prev_garden: [493, 344, 451, 521.9], prev_green: [503, 364, 451, 512.1],
        prev_ocean: [507, 359, 453.8, 514.6], rib_bronze: [254, 66, 456, 318], rib_diamond: [254, 66, 456, 318],
        rib_free: [254, 67, 456, 318], rib_gold: [268, 79, 456, 318], rib_silver: [254, 66, 456, 318],
        t_bronze: [154, 60, 1037, 398], t_diamond: [171, 65, 1043, 731.5], t_free: [140, 58, 1033.5, 293],
        t_gold: [154, 60, 1038, 613], t_halo: [294, 258, 449.5, 454.5], t_inuse: [159, 64, 1186.5, 296],
        t_owned: [153, 62, 1189.5, 399], t_price: [154, 63, 1190, 501.5], t_row: [597, 120, 988.5, 282.5],
        t_rowsel: [606, 139, 990, 602], t_silver: [155, 61, 1037.5, 500.5], t_thumb0: [263, 121, 838.5, 283],
        t_thumb1: [266, 114, 837, 386], t_thumb2: [266, 117, 839, 488.5], t_thumb3: [264, 124, 840, 599.5],
        t_thumb4: [270, 132, 838.5, 717.5], tab_off: [339, 108, 996, 180], tab_on: [387, 108, 653, 180]
        /*/S*/
    };
    // 9-slice ngang (ins px anh): tab / nut gian theo be ngang, hang ban gian theo be ngang hang
    var NINE = { tab_on: [64, 0, 64, 0], tab_off: [64, 0, 64, 0], l_buy: [64, 0, 64, 0], l_inuse: [64, 0, 64, 0],
                 t_row: [50, 0, 50, 0], t_rowsel: [60, 0, 60, 0] };
    var HALF = { b_halo: 1, t_halo: 1 };    // quang sang mem luu nua co (s = 2)
    (function () {
        var m = {}, k;
        for (k in S) {
            m['sdr_sh_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['sdr_sh_' + k].ins = NINE[k];
            if (HALF[k]) m['sdr_sh_' + k].s = 2;
        }
        SDR.add(m);
    })();

    /* -- thu tu bay hang (= thu tu mockup) + bac -------------------------------------------------------- */
    // lung: REUNION, SUNFLOWER, PICNIC, STRING LIGHTS, DOMINO, FAMILY TREE, THE DEUCE, ACE OF SPADES
    var BACK_ORDER = ['red', 'paw', 'unicorn', 'cake', 'shield', 'xmas', 'dots', 'diamond'];
    // ban: FAMILY REUNION FREE, OAK BLUFFS BRONZE, DRESS BLUES SILVER, HOMECOMING GOLD, BLUE VELVET DIAMOND
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var TIER_KEY = ['free', 'bronze', 'silver', 'gold', 'diamond'];
    // 2 la that tren moi ban (mockup: A bich + K co tren ca 5 anh nho lan tranh to)
    var TABLE_CARDS = ['AS', 'KH'];

    var C_CREAM = [242, 230, 204];
    var C_WHITE = [255, 255, 255], C_NAVY = [16, 24, 52], C_RED = [255, 77, 77], C_SH = [8, 14, 48];
    var C_GLOW = [120, 200, 255];           // xanh sang cua vien "dang xem" (mockup)
    var C_SUN = [255, 214, 90];             // nang vang (sao / tia khi doi mon)
    function col(a) { return cc.color(a[0], a[1], a[2]); }

    /* -- bo cuc (px mockup cat 1536x864, goc tren-trai) -------------------------------------------------- */
    // khung chung: vi [chu trai x, tam y, co], X [tam x, y, ban kinh cham]
    var WAL = [312, 145, 22.8];
    var CLOSE = [1222.5, 88, 46];
    // 2 tab: o [x trai, x phai] (cham nhau), tam y, cao NHIN THAY tab dang mo / tab kia, co chu, dy chu
    var TABS = { x: [[477, 836], [836, 1149]], y: 179.5, hOn: 83, hOff: 73, tsOn: 24.3, tsOff: 23.4, ty: -2.5 };
    // cot trai tung tab: tam vien gia, chu gia [dx, dy, co]; nut [tam HOP manh l_buy x, y, rong hop, cao hop (khac cao
    // manh thi ca nut thu deu), co chu, tam chu x, y]; ten [x, y, co]; vach doc [x, y, ti le cao]
    var COL_B = { price: [434, 651], ptx: [27, 1, 22.4], buy: [434.5, 731.5, 341, 99, 39, 434, 725.5],
                  name: [434.5, 594, 30.8], div: [651.5, 496, 1] };
    // tab TABLES: nut thap hon (75 / 88 du) - mockup sp_shop_tables
    var COL_T = { price: [457, 679], ptx: [27, 1, 22.4], buy: [456.4, 750.8, 337, 82.7, 35.5, 456, 744],
                  name: [460.5, 259, 30.8], div: [700, 505.5, 1.036] };
    // tab CARD BACKS: quat 3 la [tam x, tam y, cao la, goc, 'B'|'Q', lac (do)] - la sau truoc, Q giua tren cung
    // (do tren lo hinh la cua tam tach tia nang sb_halo: lung nghieng 15,7 do, cao 211; Q dung, cao 246)
    var FAN_C = [433, 392];
    var FAN = [[319, 386, 211, -15.7, 'B', 1.4], [539, 386, 211, 15.7, 'B', -1.4], [433, 378.6, 246, 0, 'Q', 0]];
    // luoi 8 o: tam x 4 cot, tam la 2 hang, cao la, rong o, ten / vien duoi tam la
    var CELL_X = [748, 897.5, 1043.5, 1189], CELL_Y = [320, 578], CARD_H = 160, CELL_W = 140, NAME_DY = 96.5, PILL_DY = 135.5;
    var CELL_TS = 12.1;
    // vien sang b_sel: duong vien [rong, cao] quanh la mockup 128 x 160 (tam manh = tam la)
    var SEL = [128, 160];
    // vien trang thai (moi tab mot bo manh): co chu, dy chu, dx chu IN USE (sau dau tick), dx so (sau dong xu), co so, dy so
    var PILL = { b: { ts: 12.3, ty: -4.5, inuseTX: 13, ownTX: 3, priceTX: 16, pts: 14.6, pty: -2.5 },
                 t: { ts: 13.6, ty: -2.5, inuseTX: 15, ownTX: 0, priceTX: 18, pts: 14.8, pty: -2.5 } };
    // tab TABLES: chu tren ruy bang [tam x, y, co] + dy rieng tung ruy bang; tranh to = manh prev_<id> (tam mockup), quang t_halo
    var RIB = [457, 312, 17.8];
    var RIB_TY = [0, 0, 0, 0, 0];
    var DECAL = [574, 541, 53];             // 2 la that tren ni tranh to [tam x, y, cao la] (mockup: A bich + K co)
    // 5 hang ban CO DINH theo mockup (chi vien sang "dang xem" doi hang): long trang [x trai, x phai]; moi hang
    // { y: tam long trang, h: cao long trang, ny: tam chu ten, py: tam vien bac / vien trang thai }
    var ROW_X = [717, 1258];
    var ROWS = [{ y: 283, h: 94, ny: 254, py: 294 }, { y: 386.5, h: 93, ny: 357.5, py: 398.5 },
                { y: 489, h: 94, ny: 459, py: 501 }, { y: 600.5, h: 94, ny: 570, py: 613 },
                { y: 719.5, h: 107, ny: 686, py: 731.5 }];
    // manh t_row / t_rowsel tran ra ngoai long trang [trai, tren, phai, duoi] (bong + vien sang)
    var ROWM = [12, 8, 14, 7], SELM = [15, 15.5, 20, 18.5];
    // chu ten (trai) x, co chu ten / chu vien bac. Vien bac / vien trang thai dat o tam manh cua mockup (mep trai vien bac
    // thang hang, mep phai vien trang thai thang hang), y = py tung hang
    var NAME_X = 975, ROW_TS = 14.3, TIER_TS = 13;
    // chu tren ruy bang / vien bac: mau chu, mau bong (mockup: chu xanh than tren moi bac)
    var TIER_INK = [
        { c: [16, 22, 72], sh: [255, 244, 190] }, { c: [16, 22, 72], sh: [255, 214, 180] },
        { c: [16, 22, 72], sh: [255, 255, 255] }, { c: [16, 22, 72], sh: [255, 240, 170] },
        { c: [16, 22, 72], sh: [255, 255, 255] }
    ];
    // tia nang sau tranh ban nhuom theo bac (null = giu vang cua mockup)
    var HALO_TINT = [null, null, null, null, null];     // tia nang vang (nang chieu ngoai troi) o ca 5 ban
    // 2 la that tren anh nho t_thumb<i>: [lech x, lech y (xuong) tu tam anh, cao la] px anh (mockup: goc duoi-phai ni)
    var THUMB_CARDS = [52.6, 19.8, 30.2];

    function fmt(n) {
        var s = '' + Math.abs(n | 0), o = '';
        while (s.length > 3) { o = ',' + s.slice(-3) + o; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + o;
    }

    function backRec(id) {
        for (var i = 0; i < CardSkins.BACKS.length; i++) if (CardSkins.BACKS[i].id === id) return CardSkins.BACKS[i];
        return null;
    }
    /** Ten Reunion cua mon (core FELT / BACK_NAME), thieu thi ten CardSkins. */
    function itemName(kind, id) {
        var i;
        if (kind === 'felt') {
            if (SDR.FELT[id]) return SDR.FELT[id].name;
            for (i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) return CardSkins.FELTS[i].name;
            return id;
        }
        if (SDR.BACK_NAME[id]) return SDR.BACK_NAME[id];
        var bk = backRec(id);
        return bk ? CardSkins.backName(bk) : id;
    }

    /** Sprite lung `id`: khung atlas sdr_back_<id> (sau install), anh Tonk, hoac khung "back" nhuom (CLASSIC). */
    function backSprite(id) {
        var bk = backRec(id), f = cc.spriteFrameCache.getSpriteFrame(SDR.backFrameName ? SDR.backFrameName(id) : 'sdr_back_' + id), sp;
        if (!f && bk) f = CardSkins.backImgFrame(bk);
        if (f) return new cc.Sprite(f);
        f = CardAssets.backFrame();
        sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var t = bk ? CardSkins.tintOf(bk) : null;
        if (t) sp.setColor(cc.color(t[0], t[1], t[2]));
        return sp;
    }
    /** Khung la ngua `code` ('QH') cua bo bai Reunion (sdr_QH), thieu thi khung CardAssets. */
    function faceFrame(code) {
        var f = cc.spriteFrameCache.getSpriteFrame('sdr_' + code);
        if (f) return f;
        var c = CardDefs.fromCode(code);
        return c >= 0 ? CardAssets.faceFrame(c) : null;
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
            var sp = SDR.img('sdr_sh_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /**
         * Manh 9-slice ngang `name` tam (x, y) mockup, rong NHIN THAY `w` px mockup; `h` (tuy chon) = cao NHIN THAY:
         * khac cao anh thi ca manh thu DEU (dau tron giu tron) roi moi gian ngang.
         */
        b.nine = function (name, z, x, y, w, h) {
            var s = S[name];
            if (!s) return null;
            var k = h ? h / ((s[1] - 6) / KS) : 1;
            var sp = SDR.slice9('sdr_sh_' + name, (w * KS / k + 6) / 1.8, s[1] / 1.8);
            sp.setScale(sp.getScale() * k);
            sp.setPosition(b.P(x, y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /**
         * Chu Fredoka, (x, y) = TAM chu tren mockup (ax 0 = x la mep trai).
         * o: { c, ax, sh (false = khong bong), shc, shy, outline, ow, maxW (px mockup), z, semi }
         */
        b.tx = function (s, size, x, y, o) {
            o = o || {};
            var t = SDR.text(s, size, {
                bold: o.semi, color: col(o.c || C_WHITE), ax: o.ax,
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
    function mkImg(key) { return function () { var q = SDR.img(key); q.setScale(1); return q; }; }
    function glint(sp, mk, d0, flash, peak, per) {
        var cs = sp.getContentSize(), g = mk();
        g.setPosition(cs.width / 2, cs.height / 2);
        SDR.fx.additive(g);
        g.setOpacity(0);
        sp.addChild(g, 1);
        if (flash >= 0) {
            var f = mk();
            f.setPosition(cs.width / 2, cs.height / 2);
            SDR.fx.additive(f);
            f.setOpacity(0);
            sp.addChild(f, 2);
            f.runAction(cc.sequence(cc.delayTime(flash), cc.fadeTo(0.06, peak || 150), cc.fadeOut(0.42), cc.removeSelf()));
        }
        var rest = Math.max(0.5, (per || 4.5) - 0.62);
        g.runAction(cc.sequence(cc.delayTime(d0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.2, 80).easing(cc.easeSineOut()),
                                                     cc.fadeTo(0.42, 0).easing(cc.easeSineIn()), cc.delayTime(rest))));
        })));
    }

    /* ================================================================== *
     * BANG CUA HANG
     * ================================================================== */
    var _cur = null;

    SDR.openShop = function (layer, opts) {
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
        var frame = new cc.Node();              // khung + vi (dung mot lan)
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
            BF.piece('f_wallet', 2);
            wallet = BF.tx(fmt(CardProfile.coins()), WAL[2], WAL[0], WAL[1], { ax: 0, maxW: 128, shy: 1.5 });
            var xb = BT.piece('f_close', 3);
            var hr = CLOSE[2];
            BT.hit('close', CLOSE[0] - hr, CLOSE[1] - hr, CLOSE[0] + hr, CLOSE[1] + hr, function () { bump(xb); close(); });
            for (var i = 0; i < 2; i++) {
                (function (i) {
                    var t = TABS.x[i];
                    BT.hit(i ? 'tab_tables' : 'tab_backs', t[0], TABS.y - TABS.hOn / 2, t[1], TABS.y + TABS.hOn / 2,
                           function () { setTab(i ? 'tables' : 'backs'); });
                })(i);
            }
            tabs = new cc.Node();
            top.addChild(tabs, 2);
        }

        /**
         * Dai tab = hai vien (tab_on xanh hoang gia dang mo / tab_off xanh troi tab kia - cung manh voi tab mockup), HAI O
         * CO DINH cham nhau; tab dang mo cao hon (nhu mockup), chu cung cho; doi tab chi doi vien (vien moi nay nhe).
         */
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var L = [['backs', 'CARD BACKS'], ['tables', 'TABLES']];
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], t = TABS.x[i], cx = (t[0] + t[1]) / 2;
                var BTb = builder(W, H, tabs);
                var sp = BTb.nine(on ? 'tab_on' : 'tab_off', on ? 2 : 1, cx, TABS.y, t[1] - t[0], on ? TABS.hOn : TABS.hOff);
                var tx = BTb.tx(L[i][1], on ? TABS.tsOn : TABS.tsOff, cx, TABS.y + TABS.ty, on ? { outline: C_NAVY, ow: 1.4, shy: 2, z: 4 }
                                                                          : { c: C_NAVY, sh: false, z: 4 });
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

        /* ================= COT TRAI: vien gia + nut (cho theo mockup tung tab) ================= */
        function buyColumn(kind, id, it, fresh, C) {
            var bx = C.buy, q = B.P(bx[0], bx[1]);
            var hw = bx[2] / 2, hh = bx[3] / 2;
            var node = new cc.Node();               // nut = node rieng (nay khi bam / xu cham)
            node.setPosition(q);
            content.addChild(node, 5);
            var hold = new cc.Node();
            hold.setPosition(-q.x, -q.y);
            node.addChild(hold);
            var BB = builder(W, H, hold);
            if (it.using) {
                // mon dang dung: nut xanh la "IN USE" (kit Codex, cung ho vien IN USE nho) thay nut, cung cho; chu sang nhip
                // l_inuse khong co bong: hop manh = phan NHIN THAY cua nut BUY (326 x 91 trong hop 341 x 99, tam cao hon 4)
                var kk = bx[3] / 99;
                var iu = S.l_inuse ? BB.nine('l_inuse', 1, bx[0] - 0.5 * kk, bx[1] - 4 * kk, bx[2] * 326 / 341, bx[3] * 91 / 99)
                                   : BB.nine('l_buy', 1, bx[0], bx[1], bx[2], bx[3]);
                if (iu && !S.l_inuse) iu.setColor(cc.color(150, 220, 120));
                var lt = BB.tx('IN USE', bx[4] - 5, bx[5] + 30 * kk, bx[6], { c: [12, 84, 20], sh: false, z: 7 });
                var ls = lt.getScale();
                lt.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, ls * 1.07).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(0.8, ls).easing(cc.easeSineInOut()))));
                buyBtn = node;
                return;
            }
            if (!it.owned) {
                B.piece('l_price', 6, C.price[0], C.price[1]);       // tren nut: day vien gia de len mep tren nut (mockup)
                var pt = B.tx(fmt(it.price), C.ptx[2], C.price[0] + C.ptx[0], C.price[1] + C.ptx[1],
                              { c: it.poor ? C_RED : C_WHITE, maxW: 140, shy: 1.5, z: 7 });
                // gia DEM LEN khi doi mon (luat 19)
                if (fresh && it.price > 0) SDR.countUp(pt, 0, it.price, 0.4, fmt, 0.08);
            }
            var sp = BB.nine('l_buy', 1, bx[0], bx[1], bx[2], bx[3]);
            BB.tx(it.owned ? 'USE' : 'BUY', bx[4], bx[5], bx[6], { outline: C_NAVY, ow: 1.8, shy: 2.5, z: 7 });
            if (fresh) {
                node.setScale(0.86);
                node.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
            }
            buyBtn = node;
            B.hit('buy', bx[0] - hw, bx[1] - hh - 4, bx[0] + hw, bx[1] + hh - 4, function () { bump(node); act(kind, id, info(kind, id)); });
            return sp;
        }

        /** Vach vang doc giua cot trai va luoi / hang (cho + cao theo mockup tung tab). */
        function divider(C) {
            var d = B.piece('div', 1, C.div[0], C.div[1]);
            if (d && C.div[2] !== 1) d.setScaleY(d.getScaleY() * C.div[2]);
        }

        /* ================= tab CARD BACKS ================= */
        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            divider(COL_B);
            B.piece('b_ped', 2);
            fan(id, fresh);
            B.tx(itemName('back', id), COL_B.name[2], COL_B.name[0], COL_B.name[1], { c: C_NAVY, sh: false, maxW: 420 });
            buyColumn('back', id, info('back', id), fresh, COL_B);
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai (moi o cung co): la lung THAT, ten, MOT vien trang thai; dang xem = vien xanh sang. */
        function tile(i) {
            var id = BACK_ORDER[i], it = info('back', id), x = CELL_X[i % 4], cy = CELL_Y[i < 4 ? 0 : 1];
            var sp = backSprite(id);
            var T = cell(i, x, cy + 30, 3);
            sp.setScale(CARD_H / MK / Math.max(1, sp.getContentSize().height));
            sp.setPosition(T.P(x, cy));
            T.add(sp, 3);
            if (it.pick && S.b_sel) {
                var cw = CARD_H * sp.getContentSize().width / Math.max(1, sp.getContentSize().height);
                var sx = cw / SEL[0], sy = 1;
                // vien sang xanh: manh mockup + mot lop CONG SANG tho (neon nhap nhay nhe)
                for (var gi = 0; gi < 2; gi++) {
                    var g = T.piece('b_sel', 4 + gi, x, cy), g0 = g.getScale();
                    g.setScale(g0 * sx, g0 * sy);
                    if (gi) {
                        SDR.fx.additive(g); g.setOpacity(40);
                        g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 150).easing(cc.easeSineInOut()),
                                                                 cc.fadeTo(0.9, 40).easing(cc.easeSineInOut()))));
                    }
                }
            }
            T.tx(itemName('back', id), CELL_TS, x, cy + NAME_DY, { c: C_NAVY, sh: false, maxW: CELL_W + 8 });
            pill(T, 'b', it, x, cy + PILL_DY);
            B.hit('tile' + i, x - CELL_W / 2, cy - CARD_H / 2 - 6, x + CELL_W / 2, cy + PILL_DY + 22, function () { focus('back', id); });
        }

        /** MOT vien trang thai: IN USE (xanh la + dau tick) / OWNED (xanh troi) / gia (xanh hoang gia + dong xu; do khi thieu tien). */
        function pill(BB, tab, it, x, y) {
            var P = PILL[tab];
            if (it.using) {
                BB.piece(tab + '_inuse', 5, x, y);
                // vien dang dung SANG NHIP (luat 19): ban sao cong sang tho
                var pg = BB.piece(tab + '_inuse', 6, x, y);
                if (pg) { SDR.fx.additive(pg); breathe(pg, 0, 0.85, 90); }
                BB.tx('IN USE', P.ts, x + P.inuseTX, y + P.ty, { c: [16, 70, 20], sh: false, z: 7 });
            } else if (it.owned) {
                BB.piece(tab + '_owned', 5, x, y);
                BB.tx('OWNED', P.ts, x + P.ownTX, y + P.ty, { c: C_CREAM, sh: false, z: 7 });   // 05/11 NAVY: nhan thep dam -> chu kem
            } else {
                BB.piece(tab + '_price', 5, x, y);
                BB.tx(it.price ? fmt(it.price) : 'FREE', P.pts, x + P.priceTX, y + P.pty,
                      { c: it.poor ? C_RED : C_WHITE, maxW: 90, shy: 1.2, z: 7 });
            }
        }

        /**
         * Quat 3 la tren be trang (mockup): 2 lung `id` (khung THAT sdr_back_<id>) hai ben + Q co giua (khung that sdr_QH)
         * de len tren. Tia nang vang (b_halo, tam tach) nam TRONG `hold` sau 3 la.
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
                halo = SDR.img('sdr_sh_b_halo');
                halo.setPosition(hq.x - c0.x, hq.y - c0.y);
                hold.addChild(halo, -1);
                if (fresh) {
                    halo.setOpacity(0);
                    halo.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeTo(0.3, 255),
                                               cc.callFunc(function () { breathe(halo, 170, 1.7, 255); })));
                } else breathe(halo, 170, 1.7, 255);
            }
            var mid = B.P(FAN[2][0], FAN[2][1]);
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
                glint(sp, face ? mkFrame(f) : mkBack(id), 1.4 + 0.16 * i, fresh ? 0.3 + 0.05 * i : -1, 130, 4.6);
            }
            SDR.fx.twinkle(content, c0.x, c0.y + 8, 330 / MK, 250 / MK, 6, 0.7, 0, 0.8, 0.4, col(C_SUN));
            if (fresh) {
                if (halo) {
                    var hs = halo.getScale();
                    halo.setScale(hs * 1.12);
                    halo.runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.4, hs).easing(cc.easeSineOut())));
                }
                SDR.fx.stars(content, c0.x, c0.y, 6, 8, 170 / MK, 0.2, 0.85, col(C_SUN));
                SDR.fx.shock(content, c0.x, c0.y - 40 / MK, 2, 2.2, 0.12, col(C_GLOW));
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
            divider(COL_T);
            B.tx(itemName('felt', id), COL_T.name[2], COL_T.name[0], COL_T.name[1], { c: C_NAVY, sh: false, maxW: 440 });
            var rb = B.piece('rib_' + TIER_KEY[k], 4);
            if (rb && fresh) {
                var r0 = rb.getScale();
                rb.setScale(r0 * 0.7);
                rb.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, r0).easing(cc.easeBackOut())));
            }
            var ink = TIER_INK[k];
            B.tx(TIER[k], RIB[2], RIB[0], RIB[1] + RIB_TY[k], { c: ink.c, shc: ink.sh, shy: -1, maxW: 150, z: 7 });
            preview(id, k, fresh);
            buyColumn('felt', id, info('felt', id), fresh, COL_T);
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /**
         * Tranh ban to (manh prev_<id>, gom ca be trang) + tia nang vang (t_halo) + 2 la THAT tren ni. SONG: bong nhe,
         * anh kim loe qua vanh ban, sao lap lanh. Doi ban: tranh nay ra, 2 la roi xuong ni (nay), loe + sao bung.
         */
        function preview(id, k, fresh) {
            var key = S['prev_' + id] ? 'prev_' + id : 'prev_carpet', ref = S[key];
            if (!ref) return;
            var c0 = B.P(ref[2], ref[3]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 2);
            focusHold = hold;
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(2.0, 0, 1.8).easing(cc.easeSineInOut()),
                                                        cc.moveBy(2.0, 0, -1.8).easing(cc.easeSineInOut()))));
            var at = function (name) {
                var s = S[name], sp = SDR.img('sdr_sh_' + name);
                sp.setPosition((s[2] - ref[2]) / MK, -(s[3] - ref[3]) / MK);
                return sp;
            };
            var hc = HALO_TINT[k], halo = null;
            if (S.t_halo) {
                halo = at('t_halo');
                if (hc) halo.setColor(col(hc));
                hold.addChild(halo, 0);
                breathe(halo, 170, 1.9);
            }
            var pic = at(key);
            hold.addChild(pic, 1);
            var dc = cards2(hold, (DECAL[0] - ref[2]) / MK, -(DECAL[1] - ref[3]) / MK, DECAL[2] / MK, 3);
            glint(pic, mkImg('sdr_sh_' + key), 1.6, fresh ? 0.14 : -1, 90, 5);
            if (fresh) {
                hold.setScale(0.9);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                var p = dc.getPosition();
                dc.setPosition(p.x, p.y + 22);
                dc.setScale(1.3);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.3, p.x, p.y).easing(cc.easeBounceOut()),
                                                                      cc.scaleTo(0.3, 1).easing(cc.easeBounceOut()), cc.fadeIn(0.12))));
                SDR.fx.stars(content, c0.x, c0.y, 6, 8, 230 / MK, 0.16, 0.9, col(hc || C_SUN));
            }
            SDR.fx.twinkle(content, c0.x, c0.y, 440 / MK, 230 / MK, 5, 0.8, 0, 0.75, 0.5, col(C_SUN));
        }

        /** 2 la THAT cua bo bai Reunion (A bich sau nghieng trai, K co truoc nghieng phai). Tam (x, y), cao la `h`. */
        function cards2(parent, x, y, h, z) {
            var nd = new cc.Node();
            nd.setPosition(x, y);
            nd.setCascadeOpacityEnabled(true);
            parent.addChild(nd, z);
            for (var i = 0; i < 2; i++) {
                var f = faceFrame(TABLE_CARDS[i]);
                if (!f) continue;
                var sp = new cc.Sprite(f);
                sp.setScale(h / sp.getContentSize().height);
                // mockup: A bich trai cao hon nghieng trai, K co phai thap hon nghieng phai, de len A
                sp.setRotation(i ? 15 : -13);
                sp.setPosition((i ? 0.3 : -0.3) * h, i ? -h * 0.11 : h * 0.1);
                nd.addChild(sp, i);
            }
            return nd;
        }

        /**
         * Hang ban (CO DINH cho theo mockup): long trang (dang xem = vien xanh sang), anh nho + 2 la that, ten, vien bac,
         * MOT vien trang thai (mep phai thang hang).
         */
        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), R = ROWS[i], cy = R.y, y0 = cy - R.h / 2, y1 = cy + R.h / 2;
            var x0 = ROW_X[0], x1 = ROW_X[1], M = it.pick ? SELM : ROWM;
            var T = cell(i, (x0 + x1) / 2, cy, it.pick ? 2 : 1);
            var rk = it.pick ? 't_rowsel' : 't_row';
            var rx0 = x0 - M[0], rx1 = x1 + M[2], ry0 = y0 - M[1], ry1 = y1 + M[3];
            var rp = T.nine(rk, 1, (rx0 + rx1) / 2, (ry0 + ry1) / 2, rx1 - rx0, ry1 - ry0);
            if (it.pick && rp) {
                var ra = T.nine('t_rowsel', 2, (rx0 + rx1) / 2, (ry0 + ry1) / 2, rx1 - rx0, ry1 - ry0);
                SDR.fx.additive(ra);
                ra.setOpacity(30);
                ra.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 110).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.9, 30).easing(cc.easeSineInOut()))));
            }
            var th = S['t_thumb' + i], tp = T.piece('t_thumb' + i, 3);
            if (tp && th) {
                tp.setCascadeOpacityEnabled(true);
                cards2(tp, th[0] / 2 + THUMB_CARDS[0], th[1] / 2 - THUMB_CARDS[1], THUMB_CARDS[2], 1);
            }
            T.tx(itemName('felt', id), ROW_TS, NAME_X, R.ny, { ax: 0, c: C_NAVY, sh: false, maxW: x1 - 16 - NAME_X });
            var tk = 't_' + TIER_KEY[i], ti = TIER_INK[i], px = S[tk] ? S[tk][2] : 1037;
            T.piece(tk, 4, px, R.py);
            // DIAMOND: chu lech phai nhuong cho vien kim cuong ben trai
            T.tx(TIER[i], TIER_TS, px + (i === 4 ? 17 : 0), R.py + PILL.t.ty + 2.5, { c: ti.c, shc: ti.sh, shy: -1, z: 7, maxW: 100 });
            var sk = it.using ? 't_inuse' : (it.owned ? 't_owned' : 't_price');
            pill(T, 't', it, S[sk] ? S[sk][2] : 1189, R.py);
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
            if (kind === 'back') return B.P(FAN_C[0], FAN_C[1]);
            var key = S['prev_' + st.pick.felt] ? 'prev_' + st.pick.felt : 'prev_carpet';
            return S[key] ? B.P(S[key][2], S[key][3]) : B.P(COL_T.name[0], 480);
        }

        /** Chum tia xoay (fx Codex) bung sau mon vua mua / doi, tat dan sau ~1,3 s. */
        function flare(kind) {
            var f = focusPt(kind), back = kind === 'back';
            var hp = focusHold && focusHold.getParent() ? focusHold : null;
            var n = hp ? SDR.fx.burst(hp, 0, back ? 6 : 0, back ? -1 : 0, back ? 2.4 : 2.6, 0, col(C_SUN))
                       : SDR.fx.burst(content, f.x, f.y, 2, back ? 2.4 : 2.6, 0, col(C_SUN));
            n.runAction(cc.sequence(cc.delayTime(1.0), cc.fadeOut(0.45), cc.removeSelf()));
            SDR.fx.stars(content, f.x, f.y, 7, 12, 230 / MK, 0, 0.9, col(C_SUN));
            SDR.fx.shock(content, f.x, f.y, 7, back ? 2.4 : 3.2, 0.04, col(C_GLOW));
        }

        /**
         * Dung mon (`bought` = vua mua). Luat 20: mua xong XU TU VI BAY cong ve mon vua mua (SDR.flyCoins: bung, lat,
         * cham thi loe + tieng xu), vi DEM LUI tu so cu ve so moi; dong dau cham mon thi chum tia + sao + vong song bung.
         */
        function use(kind, id, bought, c0) {
            if (!CardSkins.select(kind, id)) return;
            rebuild(true);
            var C = kind === 'back' ? COL_B : COL_T, c = B.P(C.buy[0], C.buy[1]);
            SDR.fx.stars(content, c.x, c.y, 8, 10, 200 / MK, 0, 0.8, col(C_SUN));
            if (bought) {
                SDR.fx.shock(content, c.x, c.y, 8, 2.6, 0, col(C_GLOW));
                var wp = BF.P(WAL[0] - 34, WAL[1]), f = focusPt(kind);
                SDR.countUp(wallet, c0, CardProfile.coins(), 0.75, fmt, 0.05);
                SDR.flyCoins(root, wp.x, wp.y, 8, { x: f.x, y: f.y }, function () { if (!closed) flare(kind); },
                             function () { if (!closed && buyBtn) SDR.bump(buyBtn); }, 10);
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
                    SDR.snd('click');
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
        SDR.countUp(wallet, 0, CardProfile.coins(), 0.7, fmt, 0.18);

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

    /** Cua hang Reunion dang mo (cho harness / phim back ngoai / ban cho shop dong moi hien bang cuoc). */
    SDR.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

})();
