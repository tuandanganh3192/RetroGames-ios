/**
 * Poker - PokerFinalShop.js - cua hang lung bai / ban CHAMPIONSHIP FINAL TABLE (PokerFinal.openShop), anh duyet mockup
 * 04/11/2026. Chi dung PokerFinal.add va dinh nghia ham tren PokerFinal; KHONG sua file dung chung. Viet ES5
 * (SpiderMonkey JSB). Mo duoc tren ca sanh (PokerLobby.openShop) lan ban (dong SHOP menu ban).
 *
 * Hai tab theo hai mockup anh duyet (card-reskin-art/gen, ban ve lai 04/11 ~09:30 theo sanh moi):
 *   - tab CARD BACKS  pk_shop_backs   (quat lung - K bich - lung tren be kinh duoi den vang, bien ten co nguyet que,
 *                                      gia, BUY; luoi 4 x 2 lung)
 *   - tab TABLES      pk_shop_tables  (o trai: ten + nguyet que, vien bac, tranh san khau den spotlight + ban, gia, BUY;
 *                                      5 hang ban ben phai)
 * Luat cua hang game bai (anh 03/11):
 *   - MOT khung (khung + tam SHOP, vi, X, dai tab) dung MOT lan; doi tab chi dung lai node noi dung. Hai tab rong bang
 *     nhau (mockup ve cung khung cho ca hai tab).
 *   - Moi o lung cung co: la lung THAT (CardSkins.backImgFrame -> pkf_back_<id>) + ten (1-2 dong) + MOT vien trang thai
 *     (IN USE / OWNED / gia); "dang chon" chi bang vien vang sang (bo vien SELECTED cua mockup). Hang ban cung vay.
 *   - Hinh xem truoc SONG: bong nhe, anh kim quet, sao lap lanh; doi mon thi la xoe / nay. La bai = bo bai THAT cua game
 *     (CardAssets.faceFrame sau PokerFinal.install), ca tren ban to lan anh nho hang ban (la in san trong mockup da xoa).
 *   - Cham ra NGOAI khung KHONG dong - chi nut X va phim back cung (`_onBack`).
 *   - Mua: hop hoi (PokerFinal.askBox) nhu CardShop - back khi hop dang mo = CANCEL (hop them sau, cung z, backTop chon no);
 *     thieu tien thi gia do + rung bang. Mua xong = dung luon (nhu CardShop), xu tu vi bay ve mon, vi dem lui.
 *
 * Manh cat tu tam tach Codex cua chinh mockup (scratch-mh/poker-reskin-art/shop/cut.py), luu x1,8 px moi diem; toa do
 * lay THANG tu mockup (px tren anh cat 1536x864, goc tren-trai) qua `_at()` - bang can giua man. Khung chung KHONG co
 * vach doc (tam tach rieng) - vach giua cua tab lung (b_div) va vien o trai tab ban (t_inset) thuoc noi dung tab. Tranh
 * ban to cua 4 ban kia + vien bac to 4 bac kia = kit Codex cung khuon. Chu Inter (PokerFinal.text).
 *
 * Logic giu nguyen cua hang chung: CardSkins.BACKS / FELTS (id khong doi), gia CardSkins.price (lung 1.200, ban 2.400,
 * FINAL TABLE mien phi), owns / buy / select / selected, vi CardProfile. Ten lung / ban: BACK_NAME / FELT cua core.
 */
(function () {

    var PF = PokerFinal;
    var MK = PF.MK;                         // px mockup / diem thiet ke
    var DIM = 150;                          // nen mo sau cua hang (mockup: sanh con ~40 % sang)

    /* -- manh anh: [w, h, cx, cy] (px anh, da gom dem 3 px; tam tren mockup cat 1536x864) - shop/pieces.json -- */
    var S = {
        /*S*/
        b_div: [20, 587, 660.5, 493], b_glow: [293, 238, 385, 417.5], b_inuse: [170, 59, 766.5, 465.5],
        b_name: [446, 77, 384, 608], b_owned: [167, 58, 1138.5, 466], b_ped: [532, 90, 380.5, 548.5],
        b_price: [170, 58, 952.5, 466], b_sel: [209, 233, 1327.5, 328], f_close: [88, 84, 1379.5, 160.5],
        f_frame: [1512, 824, 765, 426.5], f_wallet: [253, 84, 237.5, 161.5], l_buy: [382, 90, 384.5, 731.5],
        l_price: [220, 62, 385.5, 666], prev_carpet: [725, 578, 444, 492.5], prev_casino: [725, 578, 444, 492.5],
        prev_garden: [725, 578, 444, 492.5], prev_green: [725, 578, 444, 492.5], prev_ocean: [725, 578, 444, 492.5],
        t_bronze: [168, 60, 1159, 405], t_diamond: [185, 61, 1164, 733.5], t_free: [167, 60, 1158.5, 298],
        t_gold: [177, 62, 1163, 618], t_inset: [735, 588, 444, 492.5], t_inuse: [154, 65, 1348, 288.5],
        t_lau_l: [75, 87, 207, 278], t_lau_r: [74, 87, 695.5, 278], t_owned: [153, 65, 1348.5, 393.5],
        t_price: [159, 67, 1350.5, 500.5], t_row: [671, 120, 1116, 286.5], t_rowsel: [700, 131, 1109, 605],
        t_silver: [170, 61, 1160.5, 512.5], t_tb_bronze: [262, 58, 450, 320.5], t_tb_diamond: [262, 60, 450, 320.5],
        t_tb_free: [262, 59, 450, 320.5], t_tb_gold: [273, 67, 450, 320.5], t_tb_silver: [262, 58, 450, 320.5],
        t_thumb0: [283, 116, 930, 287], t_thumb1: [283, 114, 930, 393], t_thumb2: [283, 120, 930, 499.5],
        t_thumb3: [283, 115, 930, 606.5], t_thumb4: [283, 115, 930, 713], tab_off: [347, 87, 951.5, 190],
        tab_on: [380, 89, 607.5, 190]
        /*/S*/
    };
    // 9-slice NGANG (ins px anh): nut BUY (tab ban rong hon tab lung); 2 tab (manh xanh / den dat vao o cua tab kia)
    var NINE = { l_buy: [70, 0, 70, 0], l_price: [64, 0, 40, 0], tab_on: [50, 0, 50, 0], tab_off: [50, 0, 50, 0] };
    var HALF = { b_glow: 1 };               // quang sang mem luu nua co (s = 2)
    (function () {
        var m = {}, k;
        for (k in S) {
            m['pkf_sh_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['pkf_sh_' + k].ins = NINE[k];
            if (HALF[k]) m['pkf_sh_' + k].s = 2;
        }
        PF.add(m);
    })();

    /* -- thu tu bay hang (= thu tu mockup) + bac -------------------------------------------------------- */
    // lung: FINAL TABLE, SPOTLIGHT, HIGH STAKES, GOLD BRACELET, ACES HIGH, CHIP STACK, ROYAL FLUSH, DIAMOND CHAMPION
    var BACK_ORDER = ['red', 'dots', 'xmas', 'unicorn', 'shield', 'cake', 'paw', 'diamond'];
    // ban: FINAL TABLE FREE, VIP ROOM BRONZE, SAPPHIRE SERIES SILVER, PLATINUM STAGE GOLD, DIAMOND CHAMPIONSHIP DIAMOND
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var TIER_KEY = ['free', 'bronze', 'silver', 'gold', 'diamond'];
    // 2 la that tren moi ban (mockup: A bich + A co tren ca 5 ban)
    var TABLE_CARDS = ['AS', 'AH'];
    // quat tab CARD BACKS: 2 lung + K bich (mockup)
    var FAN_FACE = 'KS';

    // khung la atlas 144 x 202 co dem trong suot: phan DUC 136 x 194 -> cao NHIN THAY = cao khung / VIS_H; rong / cao duc
    var VIS_H = 202 / 194, VIS_W = 136 / 194;
    var C_WHITE = [255, 255, 255], C_INK = [12, 14, 18], C_RED = [255, 72, 72], C_GOLD = [255, 214, 110];
    var C_EMER = [64, 232, 120];
    function col(a) { return cc.color(a[0], a[1], a[2]); }

    /* -- bo cuc (px mockup cat 1536x864) ---------------------------------------------------------------- */
    // vi: [chu trai x, tam y, co]; X: [ban kinh cham]; tab: [tam x 2 tab], tam y, rong / cao cham, co chu
    var WAL = [215, 164, 18.9];
    var CLOSE_R = 34;
    var TAB_TS = 20.4, TAB_TX = 3, TAB_TY = -2.5;
    // tab CARD BACKS - cot trai: ten tren bien b_name [tam x, tam y, co, rong toi da px mockup]
    var NAME_B = [386, 608, 24.9, 330];
    var NAME_INK_B = { c: [255, 222, 140], o: [40, 22, 4] };
    // px mockup tu mep hop chu toi mep manh nguyet que (am = de vao: ngon la chom vao dau chu nhu mockup)
    var LAUREL_GAP = -22;
    // cot trai moi tab: vien gia [x, y, ti le], dx / co so; nut [x, y, ti le ngang (9-slice), ti le doc], co chu nut
    var LB = { price: [385.5, 666, 1], ptx: 21.5, pts: 16.7, buy: [384.5, 731.5, 1, 1], bts: 24.5 };
    // quat 3 la (mockup moi: lung trai, lung phai, K bich giua DE LEN): tam giu (= tam K, la bung tu day) + [x, y, cao
    // la, goc, 'B'|'F', lac (do)]. La that hep hon la mockup (0,70 / 0,81) -> 2 lung dich ra ngoai ~11 px cho mep ngoai
    // trung mockup
    var FAN_C = [386, 396];
    var BLOOM = [386, 400, 470, 360];      // quang vang sau quat: tam, rong, cao (px mockup)
    var FAN = [[230, 411, 217, -6, 'B', 1.2], [542, 411, 217, 6, 'B', -1.2], [386, 395.5, 255, 0, 'F', 0]];
    // luoi 8 o: tam x 4 cot, tam la 2 hang, cao la, rong o, tam ten / vien
    var CELL_X = [766.5, 950, 1135.5, 1321], CELL_CY = [327, 585], CARD_H = 170, CELL_W = 176;
    var NAME_Y = [428.5, 685.5], PILL_Y = [466, 726], CELL_TS = 10.1;
    // vien vang b_sel quanh la mockup [rong, cao] cua la trong mockup (135 x 170)
    var SEL_CARD = [138, 170];
    // vien trang thai: co chu gia / IN USE / OWNED (do be ngang chu mockup), dx chu IN USE (sau dau tick), dx so (sau
    // dong xu), rong vien (px mockup)
    var PILL = { b: { pts: 13.3, its: 12.0, ots: 11.1, inuseTX: 16.5, priceTX: 19, w: 150 },
                 t: { pts: 12.9, its: 13.6, ots: 13.4, inuseTX: 0, priceTX: 22.5, w: 140 } };
    var C_OWNED = [255, 255, 255];          // chu OWNED trang nhu mockup
    // tab TABLES - o trai: ten [x, y, co, khe nguyet que, dy nguyet que, rong toi da] (nguyet que dung NGOAI chu),
    // vien bac to, 2 la that tren ni [x, y, cao la], cot gia + nut LT
    var NAME_T = [453, 267.3, 31.1, -6, 0, 470];
    var NAME_INK_T = { c: [244, 246, 250], o: [24, 28, 34] };   // mockup: ten ban trang bac (PLATINUM STAGE)
    var RIB = [450, 320.5, 21.7, -2.7];        // vien bac to duoi ten: tam, co chu, dy chu
    var DECAL = [535, 534, 46];
    var LT = { price: [450, 666.5, 1.21], ptx: 27.5, pts: 20, buy: [442.5, 729.5, 1.1, 1], bts: 24.5 };
    // 5 hang ban CUNG CO (luat o cung co): dinh hang 1, cao hang (= hang 1 mockup), khe; ten [mep trai x, dy 1 dong,
    // dy 2 dong]; vien bac [mep trai x, dy (1 dong / 2 dong)]; vien trang thai [tam x]; anh nho [mep trai x, cao toi da]
    var ROW_T = 236, ROW_H = 101, ROW_GAP = 5.5;
    var ROW_NX = 1079, ROW_NY = -27.8, ROW_NY2 = [-34.3, -16.8], ROW_TS = 13.3;
    // vien bac giua cot ten [tam x], dy (ten 1 dong / 2 dong), co chu; vien trang thai [tam x, dy]
    var TIER_CX = 1160, TIER_DY = [9.3, 19.2], TIER_TS = 12.7;
    var STAT_X = 1349.5, STAT_DY = 1;
    // 2 la that tren anh nho: [tam x, tam y (tu DUOI), cao la] theo ti le be ngang / cao anh nho
    var THUMB_CARDS = [0.58, 0.34, 0.19];
    // chu tren vien bac: mau chu, mau vien
    var TIER_INK = [
        { c: [255, 255, 255], o: [10, 60, 30] }, { c: [255, 255, 255], o: [70, 30, 8] },
        { c: [255, 255, 255], o: [40, 44, 52] }, { c: [70, 36, 4], o: [255, 232, 160] },
        { c: [255, 255, 255], o: [44, 40, 140] }
    ];
    // quang den tranh ban / sao theo bac
    var HALO_TINT = [[120, 255, 160], [255, 170, 110], [150, 200, 255], [235, 240, 255], [150, 255, 240]];

    function fmt(n) { return PF.commas(n); }
    /** Anh fx Codex cua core da co file chua (kit fx ve dan). */
    function hasFx(k) { var a = TonkUi.IMG[k]; return !!(a && PF.hasFile(a.f)); }

    function backRec(id) {
        for (var i = 0; i < CardSkins.BACKS.length; i++) if (CardSkins.BACKS[i].id === id) return CardSkins.BACKS[i];
        return null;
    }
    /** Ten FINAL TABLE cua mon (core FELT / BACK_NAME), thieu thi ten CardSkins. */
    function itemName(kind, id) {
        var i;
        if (kind === 'felt') {
            if (PF.FELT[id]) return PF.FELT[id].name;
            for (i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) return CardSkins.FELTS[i].name;
            return id;
        }
        if (PF.BACK_NAME[id]) return PF.BACK_NAME[id];
        var bk = backRec(id);
        return bk ? CardSkins.backName(bk) : id;
    }

    /** Sprite lung `id`: khung atlas pkf_back_<id> (sau install), anh Tonk, hoac khung "back" nhuom (CLASSIC). */
    function backSprite(id) {
        var bk = backRec(id), f = bk ? CardSkins.backImgFrame(bk) : null, sp;
        if (f) return new cc.Sprite(f);
        f = CardAssets.backFrame();
        sp = f ? new cc.Sprite(f) : new cc.Sprite();
        var t = bk ? CardSkins.tintOf(bk) : null;
        if (t) sp.setColor(cc.color(t[0], t[1], t[2]));
        return sp;
    }
    /** Khung la ngua `code` ('KS') cua bo bai FINAL TABLE (pkf_KS), thieu thi khung CardAssets. */
    function faceFrame(code) {
        var f = cc.spriteFrameCache.getSpriteFrame('pkf_' + code);
        if (f) return f;
        var id = CardDefs.fromCode(code);
        return id < 0 ? null : CardAssets.faceFrame(id);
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
            var sp = PF.img('pkf_sh_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /**
         * Chu Inter, (x, y) = TAM chu tren mockup (ax 0 = x la mep trai).
         * o: { c, ax, sh (false = khong bong), shc, shy, outline, ow, maxW (px mockup), z, bold, black }
         */
        b.tx = function (s, size, x, y, o) {
            o = o || {};
            var t = PF.text(s, size, {
                bold: o.bold, black: o.black, color: col(o.c || C_WHITE), ax: o.ax,
                shadow: o.sh !== false, shadowColor: col(o.shc || [4, 8, 6]), shDY: (o.shy === undefined) ? 1.5 : o.shy,
                outline: o.outline ? col(o.outline) : null, outlineW: o.ow || 1
            });
            t.setCascadeOpacityEnabled(true);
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
     * Moi action tao NGAY trong frame chay no (bay JSB: action tao som chay muon chet cam).
     */
    function mkFrame(f) { return function () { return f ? new cc.Sprite(f) : new cc.Sprite(); }; }
    function mkImg(key) { return function () { var q = PF.img(key); q.setScale(1); return q; }; }
    function glint(sp, mk, d0, flash, peak, per) {
        var cs = sp.getContentSize(), g = mk();
        g.setPosition(cs.width / 2, cs.height / 2);
        PF.fx.additive(g);
        g.setOpacity(0);
        sp.addChild(g, 1);
        if (flash >= 0) {
            var f = mk();
            f.setPosition(cs.width / 2, cs.height / 2);
            PF.fx.additive(f);
            f.setOpacity(0);
            sp.addChild(f, 2);
            f.runAction(cc.sequence(cc.delayTime(flash), cc.fadeTo(0.06, peak || 170), cc.fadeOut(0.42), cc.removeSelf()));
        }
        var rest = Math.max(0.5, (per || 4.5) - 0.62);
        g.runAction(cc.sequence(cc.delayTime(d0), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.2, 100).easing(cc.easeSineOut()),
                                                     cc.fadeTo(0.42, 0).easing(cc.easeSineIn()), cc.delayTime(rest))));
        })));
    }

    /** Ten dai qua `maxW` px mockup o co `size` thi tach doi o dau cach giua nhat. */
    function twoLines(s, size, maxW, black) {
        var t = PF.text(s, size, { shadow: false, black: black });
        var w = t.getContentSize().width * MK;
        if (w <= maxW || s.indexOf(' ') < 0) return [s];
        var mid = s.length / 2, best = -1;
        for (var i = 0; i < s.length; i++) if (s.charAt(i) === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
        return [s.slice(0, best), s.slice(best + 1)];
    }

    /* ================================================================== *
     * BANG CUA HANG
     * ================================================================== */
    var _cur = null;

    PF.openShop = function (layer, opts) {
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
        var tabs = null, wallet = null, buyBtn = null, priceLb = null, intro = false, focusHold = null, ask = null;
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
            panel.setScale(1);
            panel.runAction(cc.sequence(cc.moveBy(0.05, 6, 0), cc.moveBy(0.05, -12, 0),
                                        cc.moveBy(0.05, 12, 0), cc.moveBy(0.05, -6, 0)));
        }

        /* ================= KHUNG CHUNG (dung mot lan) ================= */
        function buildFrame() {
            BF.piece('f_frame', 0);
            BF.piece('f_wallet', 2);
            wallet = BF.tx(fmt(CardProfile.coins()), WAL[2], WAL[0], WAL[1], { ax: 0, maxW: 130, shy: 2, black: true });
            var xb = BT.piece('f_close', 3);
            var c = S.f_close;
            if (c) BT.hit('close', c[2] - CLOSE_R, c[3] - CLOSE_R, c[2] + CLOSE_R, c[3] + CLOSE_R, function () { bump(xb); close(); });
            var a = S.tab_on;
            if (a) {
                var hw = a[0] * MK / 1.8 / 2 - 4, hh = a[1] * MK / 1.8 / 2 - 4, t2 = tabX(1);
                BT.hit('tab_backs', tabX(0) - hw, a[3] - hh, tabX(0) + hw, a[3] + hh, function () { setTab('backs'); });
                BT.hit('tab_tables', t2 - hw, a[3] - hh, t2 + hw, a[3] + hh, function () { setTab('tables'); });
            }
            tabs = new cc.Node();
            top.addChild(tabs, 2);
        }
        /** Tam x tab i (0 CARD BACKS, 1 TABLES) = cho cua tab sang / toi tren mockup CARD BACKS. */
        function tabX(i) { return i === 0 ? (S.tab_on ? S.tab_on[2] : 614) : (S.tab_off ? S.tab_off[2] : 924); }

        /**
         * Dai tab = hai manh mockup (tab_on xanh ngoc dang mo / tab_off kinh den tab kia), HAI O CO DINH cung be ngang,
         * chu cung cho; doi tab chi doi manh (manh moi nay nhe).
         */
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var L = [['backs', 'CARD BACKS'], ['tables', 'TABLES']];
            var y = S.tab_on ? S.tab_on[3] : 196;
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], x = tabX(i), key = on ? 'tab_on' : 'tab_off', sp = null;
                // o tab i co be ngang co dinh = manh mockup cua o do (tab_on = o CARD BACKS, tab_off = o TABLES); manh
                // cua o kia thi gian / thu 9-slice NGANG cho vua o (2 dau tron giu nguyen)
                var slot = S[i === 0 ? 'tab_on' : 'tab_off'];
                if (S[key]) {
                    sp = ((i === 0) === on) ? PF.img('pkf_sh_' + key) : PF.slice9('pkf_sh_' + key, slot[0] / 1.8, S[key][1] / 1.8);
                    sp.setPosition(BT.P(x, S[key][3]));
                    tabs.addChild(sp, on ? 2 : 1);
                }
                var t = PF.text(L[i][1], TAB_TS, { black: true, shadowColor: col([2, 6, 4]), shDY: 2 });
                var q = BT.P(x + TAB_TX, y + TAB_TY);
                t.setPosition(q);
                tabs.addChild(t, 4);
                if (on && pop && sp) {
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
                n.runAction(cc.sequence(cc.delayTime(0.12 + 0.05 * i),
                                        cc.spawn(cc.fadeIn(0.16), cc.scaleTo(0.32, 1).easing(cc.easeBackOut()))));
            }
            return builder(W, H, m);
        }

        /**
         * Ten mon to + nguyet que hai ben bam theo be ngang chu (manh `lk`_l / `lk`_r, do cao tuong doi theo tam chu
         * mockup `ref`). `ink` = { c, o } mau chu / vien.
         */
        function bigName(s, x, y, size, maxW, k, gap, ldy, lk, ref, ink) {
            var t = B.tx(s, size, x, y, { black: true, c: ink.c, outline: ink.o, ow: 1.4, shy: 2.5, shc: [8, 6, 2], maxW: maxW });
            var hw = t.getContentSize().width * t.getScale() * MK / 2;
            var L = S[lk + '_l'], R = S[lk + '_r'];
            if (L && R) {
                var lw = L[0] / (1.8 / MK) / 2 * k, rw = R[0] / (1.8 / MK) / 2 * k;
                var ly = y + (L[3] - ref) * k + ldy, ry = y + (R[3] - ref) * k + ldy;
                var a = B.piece(lk + '_l', 5, x - hw - gap * k - lw, ly);
                var b = B.piece(lk + '_r', 5, x + hw + gap * k + rw, ry);
                a.setScale(a.getScale() * k);
                b.setScale(b.getScale() * k);
            }
            return t;
        }

        /* ================= COT TRAI: vien gia + nut ================= */
        /**
         * Vien gia (manh l_price co dong xu, ti le L.price[2]) + nut BUY / USE (manh l_buy mockup, 9-slice ngang ti le
         * L.buy[2], doc L.buy[3]). Mon dang dung: nut kinh den 'dark' (kit popup) chu xanh ngoc "IN USE" cung cho.
         */
        function buyColumn(kind, id, it, fresh, L) {
            var BU = L.buy, q = B.P(BU[0], BU[1]), b;
            priceLb = null;
            var kb = S.l_buy, k = 1.8 / MK;
            // co NHIN THAY cua nut (px mockup): manh tru dem 3 px moi ben
            var vw = kb ? (kb[0] - 6) / k * BU[2] : 345, vh = kb ? (kb[1] - 6) / k * BU[3] : 84;
            var kitDark = !!(TonkUi.IMG.pkf_ui_btn_dark && PF.hasFile(TonkUi.IMG.pkf_ui_btn_dark.f));
            if (it.using) {
                if (kitDark) {
                    b = PF.button(content, 'dark', 'IN USE', vw * 0.86 / MK, null, { size: L.bts - 5, color: col(C_EMER), z: 5,
                                                                                     h: vh * 0.82 / MK });
                    b.setPosition(q);
                } else {
                    b = new cc.Node();
                    b.setPosition(q);
                    content.addChild(b, 5);
                    var lb0 = PF.text('IN USE', L.bts - 5, { black: true, color: col(C_EMER), outline: col(C_INK), outlineW: 1.2 });
                    b.addChild(lb0);
                    b.lb = lb0;
                }
                var ls = b.lb.getScale();
                b.lb.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, ls * 1.07).easing(cc.easeSineInOut()),
                                                            cc.scaleTo(0.8, ls).easing(cc.easeSineInOut()))));
                buyBtn = b;
                return;
            }
            if (!it.owned) {
                // vien gia: manh mockup tab lung; tab ban vien dai hon -> 9-slice NGANG (dong xu + 2 dau tron giu nguyen)
                var PR = L.price, kp = S.l_price;
                if (kp && PR[2] !== 1) {
                    var ps9 = PF.slice9('pkf_sh_l_price', ((kp[0] - 6) * PR[2] + 6) / 1.8, kp[1] / 1.8);
                    ps9.setPosition(B.P(PR[0], PR[1]));
                    content.addChild(ps9, 3);
                } else B.piece('l_price', 3, PR[0], PR[1]);
                // so canh giua phan long vien sau dong xu
                priceLb = B.tx(fmt(it.price), L.pts, PR[0] + L.ptx, PR[1], { black: true, c: it.poor ? C_RED : C_WHITE, maxW: 150, shy: 2 });
                if (fresh && it.price > 0) PF.countUp(priceLb, 0, it.price, 0.4, fmt, 0.08);
            }
            // nut BUY / USE = manh nut mockup (l_buy) + chu Inter Black vien toi
            var node = new cc.Node();
            node.setPosition(q);
            content.addChild(node, 5);
            var vis = new cc.Node();
            node.addChild(vis);
            if (kb) {
                var bs = PF.slice9('pkf_sh_l_buy', ((kb[0] - 6) * BU[2] + 6) / 1.8, kb[1] / 1.8);
                bs.setScaleY(bs.getScaleY() * BU[3]);
                vis.addChild(bs, 0);
            }
            var lb = PF.text(it.owned ? 'USE' : 'BUY', L.bts, { black: true, outline: col([8, 40, 18]), outlineW: 1.6,
                                                                shadowColor: col([2, 16, 6]), shDY: 2.5 });
            lb.setPosition(0.5, 2.3);
            vis.addChild(lb, 2);
            node.vis = vis;
            node.lb = lb;
            if (fresh) {
                vis.setScale(0.86);
                vis.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, 1).easing(cc.easeBackOut())));
            }
            // vet sang quet qua nut moi ~3,5 s (luat 19: nut chinh song)
            if (kb && TonkUi.IMG.pkf_fx_orb && PF.hasFile(TonkUi.IMG.pkf_fx_orb.f)) {
                var hold = new cc.Node();
                vis.addChild(hold, 1);
                hold.runAction(cc.repeatForever(cc.sequence(cc.delayTime(3.2), cc.callFunc(function () {
                    PF.fx.sweep(hold, 0, 0, vw * 0.8 / MK, vh * 0.7 / MK, 0, 0, cc.color(220, 255, 220));
                }))));
            }
            B.hit('buy', BU[0] - vw / 2, BU[1] - vh / 2, BU[0] + vw / 2, BU[1] + vh / 2, function () { bump(vis); act(kind, id); });
            buyBtn = node;
        }

        /* ================= tab CARD BACKS ================= */
        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            B.piece('b_div', 1);
            B.piece('b_ped', 2);
            fan(id, fresh);
            // ten lung = bien ten kinh den vien vang co nguyet que hai dau (manh b_name), chu vang can giua bien
            var bn = B.piece('b_name', 4), nm = itemName('back', id);
            if (bn) B.tx(nm, NAME_B[2], NAME_B[0], NAME_B[1], { black: true, c: NAME_INK_B.c, outline: NAME_INK_B.o, ow: 1.4,
                                                                 shy: 2.5, shc: [8, 6, 2], maxW: NAME_B[3] });
            else bigName(nm, NAME_B[0], NAME_B[1], NAME_B[2], NAME_B[3], 1, LAUREL_GAP, 0, 'b_lau', NAME_B[1], NAME_INK_B);
            buyColumn('back', id, info('back', id), fresh, LB);
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai (moi o cung co): la lung THAT, ten (1-2 dong), MOT vien trang thai; dang chon = vien vang sang. */
        function tile(i) {
            var id = BACK_ORDER[i], it = info('back', id), x = CELL_X[i % 4], r = i < 4 ? 0 : 1, cy = CELL_CY[r];
            var sp = backSprite(id);
            var T = cell(i, x, (cy - CARD_H / 2 + PILL_Y[r] + 14) / 2, 3);
            sp.setScale(CARD_H * VIS_H / MK / Math.max(1, sp.getContentSize().height));
            sp.setPosition(T.P(x, cy));
            T.add(sp, 3);
            if (it.pick && S.b_sel) {
                var cw = CARD_H * VIS_W;
                var sx = cw / SEL_CARD[0], sy = CARD_H / SEL_CARD[1];
                // vien vang: manh mockup + mot lop CONG SANG tho (den nhap nhay nhe)
                for (var gi = 0; gi < 2; gi++) {
                    var g = T.piece('b_sel', 4 + gi, x, cy), g0 = g.getScale();
                    g.setScale(g0 * sx, g0 * sy);
                    if (gi) {
                        PF.fx.additive(g);
                        g.setOpacity(50);
                        g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 150).easing(cc.easeSineInOut()),
                                                                 cc.fadeTo(0.9, 50).easing(cc.easeSineInOut()))));
                    }
                }
            }
            // ten 1 dong (thu vua o), dai qua 1,25 lan o thi tach 2 dong
            var name = itemName('back', id), ny = NAME_Y[r], lines = twoLines(name, CELL_TS, CELL_W * 1.25, true);
            if (lines.length > 1) {
                T.tx(lines[0], CELL_TS - 1, x, ny - 7, { black: true, maxW: CELL_W, shy: 1.5 });
                T.tx(lines[1], CELL_TS - 1, x, ny + 8, { black: true, maxW: CELL_W, shy: 1.5 });
            } else T.tx(name, CELL_TS, x, ny, { black: true, maxW: CELL_W, shy: 1.5 });
            pill(T, 'b', it, x, PILL_Y[r]);
            B.hit('tile' + i, x - CELL_W / 2, cy - CARD_H / 2 - 6, x + CELL_W / 2, PILL_Y[r] + 18, function () { focus('back', id); });
        }

        /** MOT vien trang thai: IN USE (xanh ngoc co tick) / OWNED (xanh toi) / gia (kinh den + dong xu; do khi thieu tien). */
        function pill(BB, tab, it, x, y) {
            // manh co tu nhien (sprite, KHONG 9-slice: opacity / blend cua Scale9 tren JSB khong tin duoc) - ba vien cua
            // moi tab cat tu cung mockup, rong chenh nhau <= 6 px
            var P = PILL[tab];
            if (it.using) {
                BB.piece(tab + '_inuse', 5, x, y);
                // vien dang dung SANG NHIP (luat 19): ban sao cong sang tho
                var pg = BB.piece(tab + '_inuse', 6, x, y);
                if (pg) { PF.fx.additive(pg); breathe(pg, 0, 0.85, 110); }
                BB.tx('IN USE', P.its, x + P.inuseTX, y, { black: true, outline: [6, 40, 16], ow: 1, shy: 1.5, z: 7 });
            } else if (it.owned) {
                BB.piece(tab + '_owned', 5, x, y);
                BB.tx('OWNED', P.ots, x, y, { black: true, c: C_OWNED, shy: 1.5, z: 7 });
            } else {
                BB.piece(tab + '_price', 5, x, y);
                BB.tx(it.price ? fmt(it.price) : 'FREE', P.pts, x + P.priceTX, y,
                      { black: true, c: it.poor ? C_RED : C_WHITE, maxW: P.w - 50, shy: 1.5, z: 7 });
            }
        }

        /**
         * Quat 3 la tren be kinh (mockup): 2 lung `id` (khung THAT pkf_back_<id>) + K bich (khung that pkf_KS). Den vang
         * (b_glow: non den + quang quanh la) nam TRONG `hold` sau 3 la.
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
            if (S.b_glow) {
                // den vang dung YEN (khong bong theo la) - non den tu dai vang tren xuong be
                halo = B.piece('b_glow', 1);
                // mockup: den vang SANG ruc quanh quat - them ban sao cong sang (tho nguoc nhip)
                var h2 = B.piece('b_glow', 1);
                PF.fx.additive(h2);
                breathe(h2, 20, 1.3, 90);
                if (fresh) {
                    halo.setOpacity(0);
                    halo.runAction(cc.sequence(cc.delayTime(0.25), cc.fadeTo(0.3, 255),
                                               cc.callFunc(function () { breathe(halo, 175, 1.7, 255); })));
                } else breathe(halo, 175, 1.7, 255);
            }
            // quang vang ruc SAU quat (mockup): qua cau sang fx Codex (orb) nhuom vang, cong sang, tho cham
            if (hasFx('pkf_fx_orb')) {
                var bl = PF.fx.additive(PF.img('pkf_fx_orb'));
                bl.setColor(cc.color(255, 190, 70));
                bl.setScale(BLOOM[2] / MK / bl.getContentSize().width, BLOOM[3] / MK / bl.getContentSize().height);
                // SAU be kinh (content z1, be z2 che nua duoi) - khong phu mo mat be
                bl.setPosition(B.P(BLOOM[0], BLOOM[1]));
                content.addChild(bl, 1);
                breathe(bl, 90, 1.6, 170);
            }
            var mid = c0;
            for (var i = 0; i < FAN.length; i++) {
                var c = FAN[i], q = B.P(c[0], c[1]), face = c[4] === 'F';
                var f = face ? faceFrame(FAN_FACE) : null, sp = face ? mkFrame(f)() : backSprite(id);
                var k = c[2] * VIS_H / MK / Math.max(1, sp.getContentSize().height);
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
                // vien sang vang quanh tung la (fx cardglow) nhu quang mockup
                if (hasFx('pkf_fx_cardglow')) {
                    var cg = PF.fx.cardGlow(sp, cc.color(255, 196, 80), sp.getContentSize().width * 0.96, sp.getContentSize().height * 0.97, false);
                    cg.setOpacity(150);
                }
            }
            PF.fx.twinkle(content, c0.x, c0.y + 10, 340 / MK, 260 / MK, 6, 0.7, 0, 0.8, 0.4, col([255, 226, 140]));
            if (fresh) {
                PF.fx.stars(content, c0.x, c0.y, 6, 8, 170 / MK, 0.2, 0.85, col(C_GOLD));
                PF.fx.shock(content, c0.x, c0.y - 40 / MK, 2, 2.2, 0.12, col(C_GOLD));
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
            // den vang duoi dai vang tren o trai (mockup) = CUNG ngon den cua tab lung bai, non den khuat sau o trai
            B.piece('t_inset', 1);
            preview(id, k, fresh);
            bigName(itemName('felt', id), NAME_T[0], NAME_T[1], NAME_T[2], NAME_T[5], 1, NAME_T[3], NAME_T[4], 't_lau', NAME_T[1],
                    NAME_INK_T);
            // vien bac to (mockup: vien vang GOLD duoi ten) - kit 5 bac t_tb_<bac>, thieu thi vien GOLD mockup
            var rk = 't_tb_' + TIER_KEY[k];
            if (!S[rk]) rk = 't_tb_gold';
            var rb = B.piece(rk, 4, RIB[0], RIB[1]);
            if (rb && fresh) {
                var r0 = rb.getScale();
                rb.setScale(r0 * 0.6);
                rb.runAction(cc.sequence(cc.delayTime(0.12), cc.scaleTo(0.3, r0).easing(cc.easeBackOut())));
            }
            var ri = TIER_INK[k];
            B.tx(TIER[k], RIB[2], RIB[0], RIB[1] + RIB[3], { black: true, c: ri.c, outline: ri.o, ow: 1.3, shy: 1.5,
                                                            maxW: 150, z: 7 });
            buyColumn('felt', id, info('felt', id), fresh, LT);
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /**
         * Tranh san khau + ban (manh prev_<id>) + 2 la THAT tren ni. SONG: bong nhe, anh kim loe qua tranh, sao lap
         * lanh. Doi ban: tranh nay ra, 2 la roi xuong ni (nay), sao bung.
         */
        function preview(id, k, fresh) {
            var key = S['prev_' + id] ? 'prev_' + id : (S.prev_carpet ? 'prev_carpet' : null);
            if (!key) return;
            var s = S[key], c0 = B.P(s[2], s[3]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 2);
            focusHold = hold;
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(2.0, 0, 1.6).easing(cc.easeSineInOut()),
                                                        cc.moveBy(2.0, 0, -1.6).easing(cc.easeSineInOut()))));
            var pic = PF.img('pkf_sh_' + key);
            hold.addChild(pic, 1);
            var d = B.P(DECAL[0], DECAL[1]);
            var dc = cards2(hold, d.x - c0.x, d.y - c0.y, DECAL[2] / MK, 3);
            glint(pic, mkImg('pkf_sh_' + key), 1.6, fresh ? 0.14 : -1, 90, 5);
            var hc = HALO_TINT[k];
            if (fresh) {
                hold.setScale(0.92);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                var p = dc.getPosition();
                dc.setPosition(p.x, p.y + 22);
                dc.setScale(1.3);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.3, p.x, p.y).easing(cc.easeBounceOut()),
                                                                      cc.scaleTo(0.3, 1).easing(cc.easeBounceOut()), cc.fadeIn(0.12))));
                PF.fx.stars(content, d.x, d.y, 6, 8, 200 / MK, 0.16, 0.9, col(hc));
            }
            PF.fx.twinkle(content, c0.x, c0.y, 520 / MK, 260 / MK, 5, 0.8, 0, 0.75, 0.5, col(hc));
        }

        /** 2 la THAT cua bo bai FINAL TABLE xoe nhe (la sau nghieng trai, la truoc nghieng phai). Tam (x, y), cao la `h`. */
        function cards2(parent, x, y, h, z) {
            var nd = new cc.Node();
            nd.setPosition(x, y);
            nd.setCascadeOpacityEnabled(true);
            parent.addChild(nd, z);
            for (var i = 0; i < 2; i++) {
                var f = faceFrame(TABLE_CARDS[i]);
                if (!f) continue;
                var sp = new cc.Sprite(f);
                sp.setScale(h * VIS_H / sp.getContentSize().height);
                sp.setRotation(i ? 8 : -8);
                sp.setPosition((i ? 0.3 : -0.3) * h, i ? h * 0.03 : -h * 0.02);
                nd.addChild(sp, i);
            }
            return nd;
        }

        /** Tam y (mockup) hang ban i - 5 hang CUNG CO, cach deu. */
        function rowY(i) { return ROW_T + ROW_H / 2 + i * (ROW_H + ROW_GAP); }

        /** Hang ban: long hang (dang chon = vien vang sang), anh nho + 2 la that, ten, vien bac, MOT vien trang thai. */
        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), y = rowY(i);
            var rs = S.t_row, x = rs ? rs[2] : 1093.5;
            var T = cell(i, x, y, 1);
            // manh hang mockup: t_row = hang 1 (tam = tam hang), t_rowsel = hang 4 co vien vang (tam lech nhu mockup)
            var dsel = S.t_rowsel ? S.t_rowsel[3] - rowY(3) : 0;
            var rp = it.pick && S.t_rowsel ? T.piece('t_rowsel', 1, S.t_rowsel[2], y + dsel) : T.piece('t_row', 1, x, y);
            if (it.pick && S.t_rowsel && rp) {
                var ra = T.piece('t_rowsel', 2, S.t_rowsel[2], y + dsel);
                PF.fx.additive(ra);
                ra.setOpacity(30);
                ra.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 110).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.9, 30).easing(cc.easeSineInOut()))));
            }
            var th = S['t_thumb' + i];
            if (th) {
                // anh nho = manh mockup cua chinh hang do, dat dung cho (lech y so voi tam hang giu nhu mockup)
                var tp = T.piece('t_thumb' + i, 3, th[2], y + (th[3] - rowY(i)));
                tp.setCascadeOpacityEnabled(true);
                var tc = THUMB_CARDS;
                cards2(tp, th[0] * tc[0], th[1] * tc[1], th[1] * tc[2], 1);
            }
            var lines = twoLines(itemName('felt', id), ROW_TS, 240, true), two = lines.length > 1;
            if (two) {
                T.tx(lines[0], ROW_TS, ROW_NX, y + ROW_NY2[0], { ax: 0, black: true, shy: 2 });
                T.tx(lines[1], ROW_TS, ROW_NX, y + ROW_NY2[1], { ax: 0, black: true, shy: 2 });
            } else T.tx(lines[0], ROW_TS, ROW_NX, y + ROW_NY, { ax: 0, black: true, shy: 2 });
            var ti = TIER_INK[i], py = y + TIER_DY[two ? 1 : 0];
            T.piece('t_' + TIER_KEY[i], 4, TIER_CX, py);
            T.tx(TIER[i], TIER_TS, TIER_CX, py, { black: true, c: ti.c, outline: ti.o, ow: 1, shy: 1.2, z: 7, maxW: 110 });
            pill(T, 't', it, STAT_X, y + STAT_DY);
            var hw = rs ? (rs[0] - 6) / (1.8 / MK) / 2 - 4 : 310, hh = ROW_H / 2 - 2;
            B.hit('row' + i, x - hw, y - hh, x + hw, y + hh, function () { focus('felt', id); });
        }

        /* -- hanh dong ------------------------------------------------------ */
        function focus(kind, id) {
            if (st.pick[kind] === id) return;
            st.pick[kind] = id;
            rebuild(true);
        }

        /**
         * Nut cot trai (nhu CardShop): co roi thi DUNG; chua co: thieu tien = rung (gia da do), du tien = hop hoi "BUY?"
         * -> mua + dung luon.
         */
        function act(kind, id) {
            var it = info(kind, id);
            if (it.using) return;
            if (it.owned) { use(kind, id, false); return; }
            if (it.poor) {
                if (priceLb) { priceLb.setColor(col(C_RED)); bump(priceLb); }
                shake();
                return;
            }
            confirm(kind, id, it.price);
        }

        /** Hop hoi mua (kit popup FINAL TABLE): hinh mon + ten + gia, BUY / CANCEL. Back = CANCEL. */
        function confirm(kind, id, price) {
            if (ask) return;
            var k = FELT_ORDER.indexOf(id);
            var yes = function () {
                ask = null;
                if (closed) return;
                var c0 = CardProfile.coins();
                if (!CardSkins.buy(kind, id)) { rebuild(); shake(); return; }
                use(kind, id, true, c0);
            };
            ask = PF.askBox(layer, {
                title: 'BUY ITEM?', art: null, yes: 'BUY', no: 'CANCEL', w: 400, h: 262,
                g: { btnY: -95, btnX: 84, btnW: 150 },
                onYes: yes,
                onNo: function () { ask = null; }
            });
            // harness: bam BUY trong hop
            ask.yesCb = function () { ask.close(); yes(); };
            var bx = ask.box;
            // hinh mon: la lung that / anh nho ban + 2 la that
            if (kind === 'back') {
                var sp = backSprite(id);
                sp.setScale(78 * VIS_H / Math.max(1, sp.getContentSize().height));
                sp.setPosition(0, 36);
                bx.addChild(sp, 3);
                PF.fx.cardGlow(sp, PF.COL.win, null, null, true);
            } else if (S['t_thumb' + k]) {
                var tp = PF.img('pkf_sh_t_thumb' + k), th = S['t_thumb' + k];
                tp.setScale(tp.getScale() * 1.05);
                tp.setPosition(0, 36);
                bx.addChild(tp, 3);
                cards2(tp, th[0] * THUMB_CARDS[0], th[1] * (1 - THUMB_CARDS[1]), th[1] * THUMB_CARDS[2], 1);
            }
            PF.fx.twinkle(bx, 0, 36, 180, 70, 2, 0.3, 0, 0.32, 0.2, col(C_GOLD));
            PF.putText(bx, itemName(kind, id), 18, 0, -18, { black: true, color: col(C_GOLD), outline: col([40, 22, 4]),
                                                             outlineW: 1.2, maxW: 340, z: 4 });
            if (S.l_price) {
                var pp = PF.img('pkf_sh_l_price');
                pp.setScale(pp.getScale() * 0.82);
                pp.setPosition(0, -50);
                bx.addChild(pp, 3);
            }
            PF.putText(bx, fmt(price), 17, 11, -50, { black: true, maxW: 100, z: 4 });
        }

        /** Tam mon dang xem (quat lung / tranh ban): dich xu bay + cho bung sang. */
        function focusPt(kind) {
            if (kind === 'back') return B.P(FAN_C[0], FAN_C[1]);
            return B.P(DECAL[0], DECAL[1]);
        }

        /** Chum tia xoay (fx Codex) bung sau mon vua mua / doi, tat dan sau ~1,3 s. */
        function flare(kind) {
            var f = focusPt(kind), back = kind === 'back';
            var hc = back ? [255, 222, 130] : HALO_TINT[Math.max(0, FELT_ORDER.indexOf(st.pick.felt))];
            var hp = focusHold && focusHold.getParent() ? focusHold : null;
            var n = hp ? PF.fx.burst(hp, 0, back ? 6 : 0, back ? -1 : 0, back ? 2.4 : 2.6, 0, col(hc))
                       : PF.fx.burst(content, f.x, f.y, 2, back ? 2.4 : 2.6, 0, col(hc));
            n.runAction(cc.sequence(cc.delayTime(1.0), cc.fadeOut(0.45), cc.removeSelf()));
            PF.fx.stars(content, f.x, f.y, 7, 12, 230 / MK, 0, 0.9, col(C_GOLD));
            PF.fx.shock(content, f.x, f.y, 7, back ? 2.4 : 3.2, 0.04, col(C_GOLD));
        }

        /**
         * Dung mon (`bought` = vua mua). Luat 20: mua xong XU TU VI BAY cong ve mon vua mua (PF.flyCoins: bung, lat,
         * cham thi loe + tieng xu), vi DEM LUI tu so cu ve so moi; dong dau cham mon thi chum tia + sao + vong song bung.
         */
        function use(kind, id, bought, c0) {
            if (!CardSkins.select(kind, id)) return;
            rebuild(true);
            var bu = (kind === 'back' ? LB : LT).buy, c = B.P(bu[0], bu[1]);
            PF.fx.stars(content, c.x, c.y, 8, 10, 200 / MK, 0, 0.8, col(C_EMER));
            PF.snd(bought ? 'win' : 'pick');
            if (bought) {
                PF.fx.shock(content, c.x, c.y, 8, 2.6, 0, col(C_EMER));
                var wp = BF.P(WAL[0] - 34, WAL[1]), f = focusPt(kind);
                PF.countUp(wallet, c0, CardProfile.coins(), 0.75, fmt, 0.05);
                PF.flyCoins(root, wp.x, wp.y, 8, { x: f.x, y: f.y }, function () { if (!closed) flare(kind); },
                            function () { if (!closed && buyBtn) PF.bump(buyBtn); }, 10);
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
            focusHold = null;
            buyBtn = null;
            content.removeAllChildren(true);
            if (wallet) wallet.setString(fmt(CardProfile.coins()));
            if (st.tab === 'backs') buildBacks(!!fresh); else buildTables(!!fresh);
        }

        function find(p) { return BT.find(p) || B.find(p); }

        function close() {
            if (closed) return;
            closed = true;
            if (ask && ask.node && ask.node.getParent()) ask.close();
            ask = null;
            if (root.getParent()) root.removeFromParent(true);
            if (_cur === api) _cur = null;
            if (opts.onClose) opts.onClose();
        }

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return !closed; },
            onTouchEnded: function (touch) {
                if (closed || ask) return;
                // cham ra NGOAI khung KHONG dong (luat anh 03/11): chi nut X / phim back
                var p = touch.getLocation(), h = find(p);
                if (h) {
                    PF.snd('click');
                    h.cb(p);
                }
            }
        }), root);
        // phim back: hop hoi dang mo -> CANCEL (hop them sau cung z nen backTop goi no truoc; day la du phong)
        root._onBack = function () {
            if (ask && ask.node && ask.node.getParent() && ask.node._onBack) { ask.node._onBack(); ask = null; return; }
            close();
        };

        buildFrame();
        drawTabs(false);
        intro = true;
        rebuild(true);
        intro = false;
        // luat 19: khung BUNG vao (0,72 -> 1, nay qua), o / hang hien lan luot (cell), vi DEM LEN tu 0
        panel.setScale(0.72);
        panel.runAction(cc.scaleTo(0.34, 1).easing(cc.easeBackOut()));
        PF.countUp(wallet, 0, CardProfile.coins(), 0.7, fmt, 0.18);

        api = {
            node: root,
            alive: function () { return !closed && !!root.getParent(); },
            close: close,
            back: function () { root._onBack(); },
            tab: function (t) { if (t) setTab(t); return st.tab; },
            pick: function (kind, id) { st.pick[kind] = id; rebuild(true); },
            /** Bam nut BUY / USE cua mon `id` (mac dinh mon dang xem o tab dang mo). */
            buy: function (kind, id) {
                kind = kind || (st.tab === 'backs' ? 'back' : 'felt');
                id = id || st.pick[kind];
                act(kind, id);
            },
            /** Hop hoi mua dang mo (hoac null). */
            asking: function () { return ask; },
            /** o cham: khung (close, tab_backs, tab_tables) + noi dung (buy, tile<i>, row<i>) */
            hits: function () { return BT.hits.concat(B.hits); },
            /** cham tai diem `p` (toa do man) nhu nguoi bam (harness). */
            tapAt: function (p) { var h = find(p); if (h) h.cb(p); return !!h; }
        };
        _cur = api;
        return api;
    };

    /** Cua hang FINAL TABLE dang mo (cho harness / phim back ngoai). */
    PF.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

})();
