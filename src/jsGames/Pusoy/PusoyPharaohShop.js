/**
 * Pusoy - PusoyPharaohShop.js - cua hang lung bai / ban PHARAOH'S GOLD (PusoyPharaoh.openShop), anh duyet mockup 03/11/2026.
 * Chi dung PusoyPharaoh.add va dinh nghia ham tren PusoyPharaoh; KHONG sua file dung chung. Viet ES5 (SpiderMonkey JSB).
 *
 * Hai tab theo hai mockup anh duyet (card-reskin-art/gen):
 *   - tab CARD BACKS  pp_shop_backs   (vi, 2 tab, 3 la tren be + ten + ruy bang bac + gia + BUY, luoi 8 o lung bai)
 *   - tab TABLES      pp_shop_tables  (tranh ban to + ten + ruy bang bac + gia + BUY, 5 hang ban)
 * 03/11 chieu (anh): MOT khung cho ca hai tab (khung / vi / X / dai tab cua pp_shop_backs, dung mot lan) - doi tab
 * chi dung lai noi dung; cot trai hai tab cung khuon; o lung bai = o rong + la lung that + MOT vien trang thai.
 * Khong co mockup hop xac nhan: BUY = mua + dung luon khi du tien; thieu tien thi gia do + rung bang, khong lam gi.
 *
 * Moi manh (khung, tab, hang, o, ruy bang, vien, nut...) cat tu tam tach Codex cua chinh mockup
 * (scratch-mh/pusoy-reskin-art/shop/cut_shop.py + cut_kit_shop.py), luu x1,8 px moi diem; toa do lay THANG tu mockup
 * (px tren anh cat 1536x864, goc tren-trai) qua `_at()` - bang can giua man. Chu / so in bang Merriweather Black.
 *
 * Logic giu nguyen cua hang chung: CardSkins.BACKS / FELTS (id khong doi), gia CardSkins.price (lung 1.200, ban 2.400,
 * CLASSIC + CASINO mien phi - mockup ghi 600..19.200 nhung gia THAT la cua CardSkins), owns/buy/select/selected,
 * vi CardProfile. Ten lung / ban lay tu CardSkins (PusoyPharaoh.install doi ten). Back cung: goc cua hang co `_onBack`
 * (CardTable.backTop) = dong.
 */
(function () {

    var PP = PusoyPharaoh;
    var PX = PP.PX;
    var MK = 1.728;                         // px mockup / diem thiet ke
    var KS = 1.8 / MK;                      // px anh / px mockup
    var DIM = 182;                          // nen mo: mockup sanh sau cua hang con ~29 % sang

    /* -- manh anh: [w, h, cx, cy] (px anh; tam tren mockup cat 1536x864) - shop/pieces.json ------------- */
    var S = {
        // KHUNG CHUNG hai tab (khung + vi + X + tab cua mockup pp_shop_backs)
        b_close: [110, 109, 1429, 107.5], b_frame: [1495, 866, 767.5, 431.5], b_wallet: [274, 92, 289.5, 144],
        b_tab_off: [359, 94, 1025.5, 176], b_tab_on: [397, 94, 662.5, 176],
        // cot trai chung (ten + ruy bang + gia + BUY) + be / quat 3 la tab CARD BACKS
        b_buy: [338, 89, 376, 787.5], b_halo: [310, 230, 373.5, 401.5], b_glow: [206, 325, 1147, 645],
        b_lock: [145, 48, 1334.5, 768], b_ped: [572, 142, 371.5, 553], b_pill_inuse: [168, 58, 767.5, 456],
        b_pill_owned: [150, 42, 1339, 471], b_pill_price: [166, 58, 957.5, 456], b_pricepill: [255, 51, 374.5, 720.5],
        b_q: [225, 316, 378, 384.5], b_rib: [270, 43, 373.5, 675.5],
        // o lung bai RONG (Codex shop/kit2/sh_k_tile, 9-slice) - la lung that dat len tren
        b_tile: [188, 274, 0, 0],
        // ruy bang canh 4 bac (kit Codex, co ve hop ruy bang vang mockup)
        rib_b_bronze: [270, 43, 373.5, 675.5], rib_b_diamond: [270, 43, 373.5, 675.5], rib_b_free: [270, 43, 373.5, 675.5],
        rib_b_silver: [270, 43, 373.5, 675.5],
        // tranh ban to (VALLEY = mockup; 4 ban kia = kit Codex cung khung, co ve thanh ban VALLEY)
        prev_carpet: [730, 385, 455.5, 511], prev_casino: [722, 367, 460.5, 500.9], prev_garden: [748, 402, 461.7, 505.9],
        prev_green: [786, 357, 466.8, 506.7], prev_ocean: [692, 364, 459.8, 507.7],
        // tab TABLES (mockup pp_shop_tables): hang ban + vien bac / trang thai
        t_halo: [397, 245, 445, 515.5],
        t_pill_bronze: [160, 57, 1181, 403.5], t_pill_diamond: [171, 86, 1182, 753.5], t_pill_free: [155, 57, 1179.5, 290.5],
        t_pill_gold: [160, 57, 1182, 619.5], t_pill_inuse: [160, 60, 1344, 292], t_pill_owned: [157, 57, 1343.5, 403.5],
        t_pill_price: [165, 59, 1342, 511.5], t_pill_red: [169, 78, 1343, 747.5], t_pill_silver: [161, 57, 1181.5, 511.5],
        t_row: [649, 118, 1127.5, 389.5], t_row_sel: [661, 139, 1127.5, 614.5],
        t_thumb0: [261, 110, 965.5, 278], t_thumb1: [264, 114, 966.5, 389.5], t_thumb2: [262, 115, 966, 498],
        t_thumb3: [271, 124, 969, 615.5], t_thumb4: [282, 136, 964.5, 741.5]
    };
    // 9-slice: ins px anh
    var NINE = { t_row: [44, 34, 44, 34], t_row_sel: [56, 46, 56, 46], b_tile: [26, 26, 26, 26] };
    var HALF = { b_halo: 1, t_halo: 1 };    // quang sang mem luu nua co (s = 2)
    // 3 la tren ban (03/11 toi, anh: "o tab ban 3 la bai ko phai loai bai dang choi"): manh in san bai thuong A K Q da
    // bo (anh nho t_thumb* lap ni, tranh lon het manh t_decal) -> dat 3 la THAT cua bo Pharaoh dung cho cu.
    // tranh lon: tam hop 3 la tren mockup (px mockup) + cao la (px anh 1,8 / diem, truoc khi thu PREV_K)
    var DECAL = [466, 514, 85];
    // anh nho t_thumb<i>: [tam x, tam y (tu tren), cao la] px anh - shop/clean_thumbs.py (BOXES)
    var THUMB_CARDS = [[132.5, 55, 32.6], [134, 56.5, 31.7], [133, 56.5, 33.4], [135, 59, 32.6], [145, 67.5, 29.9]];
    (function () {
        var m = {}, k;
        for (k in S) {
            m['pp_sh_' + k] = { f: 'shop/' + k + '.webp', w: S[k][0], h: S[k][1] };
            if (NINE[k]) m['pp_sh_' + k].ins = NINE[k];
            if (HALF[k]) m['pp_sh_' + k].s = 2;
        }
        PP.add(m);
    })();

    /* -- thu tu bay hang (thang gia mockup) + bac -------------------------------------------------------- */
    var BACK_ORDER = ['red', 'paw', 'unicorn', 'cake', 'shield', 'xmas', 'dots', 'diamond'];
    var BACK_TIER = [0, 1, 1, 2, 2, 3, 3, 4];               // PHARAOH FREE ... CLEOPATRA GOLD, DIAMOND SPHINX DIAMOND
    var FELT_ORDER = ['casino', 'green', 'garden', 'carpet', 'ocean'];
    var TIER = ['FREE', 'BRONZE', 'SILVER', 'GOLD', 'DIAMOND'];
    var TIER_KEY = ['free', 'bronze', 'silver', null, 'diamond'];    // null = ruy bang vang cua mockup
    var TIER_PILL = ['t_pill_free', 't_pill_bronze', 't_pill_silver', 't_pill_gold', 't_pill_diamond'];
    // chu tren ruy bang / vien bac: mau, bong (sh: [mau, dy]); ruy bang sang thi chu toi
    var TIER_INK = [
        { c: [24, 30, 82], sh: [[255, 236, 170], -1] }, { c: [255, 236, 196], sh: [[70, 30, 6], 1.4] },
        { c: [22, 26, 62], sh: [[255, 255, 255], -1] }, { c: [56, 16, 1], sh: [[255, 228, 150], -1.2] },
        { c: [22, 26, 70], sh: [[255, 255, 255], -1] }
    ];
    // ruy bang LON (tranh ben trai): FREE la lam nen chu kem
    var RIB_INK = [{ c: [255, 236, 190], sh: [[10, 14, 50], 1.4] }, TIER_INK[1], TIER_INK[2], TIER_INK[3], TIER_INK[4]];

    var TIER_SZ = [14, 12.7, 13, 14.6, 12.3];       // co chu tren vien bac tung hang (do theo be rong chu mockup)
    /**
     * Co chu tieu de to (Merriweather Black ban hep - chu cao nhu mockup): co sao cho chu MAU cua mockup `s`
     * rong dung `w` px mockup (do mot lan); ten khac cung co do, dai qua thi maxW thu lai.
     */
    var _tsz = {};
    function TITLE_SZ(s, w) {
        if (!_tsz[s]) {
            var t = PP.text(s, 20, { font: PP.TITLE, shadow: false });
            var cw = t.getContentSize().width;
            _tsz[s] = cw > 0 ? 20 * (w / MK) / cw : 28;
        }
        return _tsz[s];
    }

    var C_CREAM = [252, 236, 198], C_WHITE = [255, 255, 255], C_INK = [56, 16, 1], C_GOLD = [255, 222, 140];
    var C_SEL = [250, 200, 72], C_RED = [255, 112, 100], SH_DARK = [8, 10, 34];

    function col(a) { return cc.color(a[0], a[1], a[2]); }

    function fmt(n) {
        if (PP.commas) return PP.commas(n);
        var s = '' + Math.abs(n | 0), o = '';
        while (s.length > 3) { o = ',' + s.slice(-3) + o; s = s.slice(0, -3); }
        return (n < 0 ? '-' : '') + s + o;
    }

    function backRec(id) {
        for (var i = 0; i < CardSkins.BACKS.length; i++) if (CardSkins.BACKS[i].id === id) return CardSkins.BACKS[i];
        return null;
    }
    function itemName(kind, id) {
        var i;
        if (kind === 'felt') {
            for (i = 0; i < CardSkins.FELTS.length; i++) if (CardSkins.FELTS[i].id === id) {
                var nm = CardSkins.FELTS[i].name;
                // ngoai Pusoy (chua install) ten van la CASINO... - dung ten Pharaoh
                return (PP.FELT[id] && !PP.on()) ? PP.FELT[id].name : nm;
            }
            return id;
        }
        var b = backRec(id);
        if (!b) return id;
        return (!PP.on() && PP.BACK_NAME[id]) ? PP.BACK_NAME[id] : CardSkins.backName(b);
    }
    function tierOf(kind, id) {
        if (kind === 'felt') return Math.max(0, FELT_ORDER.indexOf(id));
        return BACK_TIER[Math.max(0, BACK_ORDER.indexOf(id))];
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
            var s = S[name], sp = PP.img('pp_sh_' + name);
            sp.setPosition(b.P(x === undefined ? s[2] : x, y === undefined ? s[3] : y));
            node.addChild(sp, z || 1);
            return sp;
        };
        /** Hang 9-slice `name` phu hop chu nhat (x0, y0, x1, y1) mockup; `m` = le manh quanh hop [l, t, r, b] px mockup. */
        b.nine = function (name, z, r, m) {
            var w = (r[2] - r[0] + m[0] + m[2]) / MK, h = (r[3] - r[1] + m[1] + m[3]) / MK;
            var sp = PP.slice9('pp_sh_' + name, w, h);
            sp.setPosition(b.P((r[0] - m[0] + r[2] + m[2]) / 2, (r[1] - m[1] + r[3] + m[3]) / 2));
            node.addChild(sp, z || 1);
            return sp;
        };
        /**
         * Chu Merriweather Black, (x, y) = TAM NET chu tren mockup (ax 0 = x la mep trai).
         * o: { c, ax, sh (false = khong bong), shc, shy, outline, ow, maxW (px mockup), z, skew, font }
         */
        b.tx = function (s, size, x, y, o) {
            o = o || {};
            var t = PP.text(s, size, {
                font: o.font || PP.SERIF, color: col(o.c || C_WHITE), ax: o.ax,
                shadow: o.sh !== false, shadowColor: col(o.shc || SH_DARK), shDY: (o.shy === undefined) ? 1.5 : o.shy,
                outline: o.outline ? col(o.outline) : null, outlineW: o.ow || 1
            });
            var k = 1;
            if (o.maxW) {
                var w = t.getContentSize().width, mw = o.maxW / MK;
                if (w > mw) { k = mw / w; t.setScale(k); }
            }
            if (o.skew) t.setSkewX(o.skew);
            var q = b.P(x, y);
            t.setPosition(q.x, q.y);       // Merriweather: tam net chu HOA trung tam hop nhan (do tren harness)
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

    /* ================================================================== *
     * BANG CUA HANG
     * 03/11 chieu (anh: "khi an qua lai giua cac tab thi khung gui khong thay doi ... chi thay doi phan item ben
     * trong"): MOT khung cho ca hai tab (khung + vi + X + dai tab cua mockup pp_shop_backs) dung MOT lan; doi tab
     * chi dung lai node NOI DUNG (truot nhe vao). Cot trai hai tab cung mot khuon: tranh xem truoc -> ten -> ruy
     * bang bac -> vien gia -> BUY / USE / IN USE (cung cho). Tab TABLES: tranh ban thu nho vua o trai (vach doc
     * cua khung), 5 hang ban gian rong het o phai (bang luoi lung bai).
     * ================================================================== */
    var _cur = null;

    // luoi 8 o lung bai (px mockup): o rong cung co, la lung that thu nho, ten, MOT vien trang thai
    var TILE_X = [765.5, 957, 1146, 1338], TILE_Y = [362, 657], TILE_W = 180, TILE_H = 278;
    var CARD_H = 140;                       // cao la lung trong o (o cu ve san la ~180)
    // 5 hang ban (px mockup): het o phai, deu nhau
    var ROW_X = [669, 1436], ROW_Y0 = 223, ROW_H = 109.8, ROW_GAP = 6;
    // cot trai chung + tranh ban (VALLEY = prev_carpet dat tam PREV_C, thu PREV_K)
    var LEFT_X = 376, PREV_C = [375, 425], PREV_K = 0.77;

    PP.openShop = function (layer, opts) {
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
            BF.piece('b_frame', 0);
            BF.piece('b_wallet', 2);
            wallet = BF.tx(fmt(CardProfile.coins()), 23.4, 252, 138.5, { ax: 0, c: C_CREAM, maxW: 150 });
            var cl = BF.piece('b_close', 3);
            BF.hitPiece('b_close', function () { bump(cl); close(); }, 6);
            // o cham hai tab co dinh (hop vien tab tat, rong hon chut)
            BF.hit('tab_backs', 662.5 - TAB_W / 2, 176 - 47, 662.5 + TAB_W / 2, 176 + 47, function () { setTab('backs'); });
            BF.hit('tab_tables', 1025.5 - TAB_W / 2, 176 - 47, 1025.5 + TAB_W / 2, 176 + 47, function () { setTab('tables'); });
            tabs = new cc.Node();
            frame.addChild(tabs, 3);
        }

        /**
         * Dai tab: tab dang mo = vien vang (chu toi), tab kia = vien lapis (chu kem). HAI O TAB CO DINH: moi tab rong
         * dung TAB_W (vien vang / lapis cua mockup rong 397 / 359 px anh - gian ngang nhe cho bang nhau, khit nhau),
         * chu cung cho - doi tab chi doi mau vien, khong xe dich.
         */
        var TAB_W = 363;
        function drawTabs(pop) {
            tabs.removeAllChildren(true);
            var TB = builder(W, H, tabs);
            var L = [['backs', 'CARD BACKS', 662.5], ['tables', 'TABLES', 1025.5]];
            for (var i = 0; i < L.length; i++) {
                var on = st.tab === L[i][0], x = L[i][2], key = on ? 'b_tab_on' : 'b_tab_off';
                var sp = TB.piece(key, on ? 2 : 1, x, 176);
                var kx = PX * TAB_W * KS / S[key][0], ky = PX;
                sp.setScaleX(kx);
                if (on) TB.tx(L[i][1], 23.6, x + 8.5, 175, { c: C_INK, shc: [255, 232, 160], shy: -1.2, maxW: 300, z: 4 });
                else TB.tx(L[i][1], 21.1, x + 8.5, 175.5, { c: C_CREAM, maxW: 290, z: 3 });
                if (on && pop) {
                    sp.setScale(kx * 0.94, ky * 0.94);
                    sp.runAction(cc.scaleTo(0.2, kx, ky).easing(cc.easeBackOut()));
                }
            }
        }

        /* ================= COT TRAI CHUNG: ten + ruy bang + gia + nut ================= */
        function buyColumn(kind, id, it, tr) {
            B.tx(itemName(kind, id), TITLE_SZ('CLEOPATRA', 307), 379.5, 633, { font: PP.TITLE, c: C_GOLD, outline: [62, 30, 4], ow: 1.2, shc: [22, 10, 2], shy: 2, maxW: 530 });
            B.piece(TIER_KEY[tr] ? 'rib_b_' + TIER_KEY[tr] : 'b_rib', 2, S.b_rib[2], S.b_rib[3]);
            B.tx(TIER[tr], 16.1, 375, 678.5, { c: RIB_INK[tr].c, shc: RIB_INK[tr].sh[0], shy: RIB_INK[tr].sh[1], maxW: 150 });
            if (it.using) { inUse(LEFT_X, 756, 1.6); return; }
            if (!it.owned) {
                B.piece('b_pricepill', 2);
                B.tx(fmt(it.price), 18.5, 408, 720, { c: it.poor ? C_RED : C_CREAM, maxW: 150 });
            }
            var by = it.owned ? 760 : S.b_buy[3];
            var b = B.piece('b_buy', 3, S.b_buy[2], by);
            B.tx(it.owned ? 'USE' : 'BUY', 32.5, 382, by - 3.5, { c: C_INK, shc: [255, 232, 160], shy: -1.4 });
            B.hitPiece('b_buy', function () { bump(b); act(kind, id, it); }, 0, S.b_buy[2], by);
            B.hits[B.hits.length - 1].n = 'buy';
        }

        /** Mon dang dung: vien xanh "IN USE" (manh vien cua mockup, phong `k`) thay cho nut. */
        function inUse(x, y, k) {
            var p = B.piece('b_pill_inuse', 3, x, y);
            p.setScale(PX * k);
            B.tx('IN USE', 12 * k, x + 19.5 * k, y, { c: C_WHITE, shc: [6, 40, 10] });
        }

        /* ================= tab CARD BACKS ================= */
        function buildBacks(fresh) {
            var id = st.pick.back;
            if (BACK_ORDER.indexOf(id) < 0) id = BACK_ORDER[0];
            var it = info('back', id);
            B.piece('b_ped', 2);
            fan(id, fresh);
            buyColumn('back', id, it, tierOf('back', id));
            for (var i = 0; i < BACK_ORDER.length; i++) tile(i);
        }

        /** O lung bai: o rong 9-slice, la lung that (thu nho, can tren), ten (1-2 dong), MOT vien trang thai duoi. */
        function tile(i) {
            var id = BACK_ORDER[i], it = info('back', id), x = TILE_X[i % 4], y = TILE_Y[i < 4 ? 0 : 1];
            var top = y - TILE_H / 2;
            B.nine('b_tile', 2, [x - TILE_W / 2, top, x + TILE_W / 2, y + TILE_H / 2], [0, 0, 0, 0]);
            var bk = backRec(id), bf = bk ? CardSkins.backImgFrame(bk) : null, cy = top + 12 + CARD_H / 2;
            if (bf) {
                var sp = new cc.Sprite(bf);
                sp.setScale(CARD_H / MK / sp.getContentSize().height);
                sp.setPosition(B.P(x, cy));
                content.addChild(sp, 3);
            }
            if (it.poor) {
                // khong du tien: khoa do de len mep duoi la (vien gia van ghi gia do)
                var lk = B.piece('b_lock', 4, x, cy + CARD_H / 2 - 4);
                lk.setScale(lk.getScale() * 0.62);
            }
            var name = itemName('back', id), ny = top + 12 + CARD_H + 29;
            var lines = twoLines(name, 13.2, 160);
            if (lines.length > 1) {
                B.tx(lines[0], 12.6, x, ny - 11, { c: C_WHITE, maxW: TILE_W - 16 });
                B.tx(lines[1], 12.6, x, ny + 11, { c: C_WHITE, maxW: TILE_W - 16 });
            } else B.tx(name, 13.2, x, ny, { c: C_WHITE, maxW: TILE_W - 16 });
            var py = y + TILE_H / 2 - 40;
            if (it.using) {
                B.piece('b_pill_inuse', 3, x, py);
                B.tx('IN USE', 12, x + 19.5, py, { c: C_WHITE, shc: [6, 40, 10] });
            } else if (it.owned) {
                B.piece('b_pill_owned', 3, x, py);
                B.tx('OWNED', 11.5, x, py + 1.5, { c: C_WHITE });
            } else {
                B.piece('b_pill_price', 3, x, py);
                B.tx(it.price ? fmt(it.price) : 'FREE', 13.8, x + 22, py, { c: it.poor ? C_RED : C_CREAM, maxW: 92 });
            }
            if (it.pick) {
                // vien sang o dang chon: manh tach + mot lop CONG SANG (manh tach mo hon mockup), phu vua o
                for (var gi = 0; gi < 2; gi++) {
                    var g = B.piece('b_glow', 5 + gi, x, y);
                    g.setScaleX(PX * (TILE_W * KS + 5) / S.b_glow[0]);
                    g.setScaleY(PX * (TILE_H * KS + 11) / S.b_glow[1]);
                    if (gi) { PP.fx.additive(g); g.setOpacity(150); }
                }
            }
            B.hit('tile' + i, x - TILE_W / 2, top, x + TILE_W / 2, y + TILE_H / 2, function () { focus('back', id); });
        }

        /** Ten dai qua `maxW` px mockup o co `size` thi tach doi o dau cach giua nhat (DIAMOND / SPHINX). */
        function twoLines(s, size, maxW) {
            var t = PP.text(s, size, { font: PP.SERIF });
            var w = t.getContentSize().width * MK;
            if (w <= maxW || s.indexOf(' ') < 0) return [s];
            var mid = s.length / 2, best = -1;
            for (var i = 0; i < s.length; i++) if (s.charAt(i) === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
            return [s.slice(0, best), s.slice(best + 1)];
        }

        /**
         * Quat 3 la tren be (mockup): lung `id` trai / phai (khung atlas bo bai Pharaoh pp_back_<id>, 144x202, co ve
         * cao la mockup) + Q co giua (manh tach thang tu mockup, b_q). Hinh hoc do tren tam tach sh_b_side / sh_b_fan.
         * SONG (03/11 chieu, anh: "phan card hien thi to ben trai them action cho sinh dong hon"): ca quat bong nhe len
         * xuong; doi lung = hai la NAY ra + Q nay len; anh kim loe qua tung la (ban sao cong sang chop tat) + sao lap lanh.
         * Quang sang be (b_halo, cat tu mockup nen CO LO HINH LA) nam TRONG `hold` va hai lung KHONG lac rieng: 03/11 toi
         * anh thay "la bai thua mau xanh" sau mep trai la trai - la lac / bong lech khoi lo -> nen xanh lo qua lo.
         */
        function fan(id, fresh) {
            var bk = backRec(id), bf = bk ? CardSkins.backImgFrame(bk) : null;
            var c0 = B.P(378, 400);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 3);
            hold.runAction(cc.repeatForever(cc.sequence(cc.moveBy(1.8, 0, 2.4).easing(cc.easeSineInOut()),
                                                        cc.moveBy(1.8, 0, -2.4).easing(cc.easeSineInOut()))));
            // 03/11 khuya (anh: "phan card ben trai van thay dang sau card trai co bong 1 la bai"): quang b_halo cat tu
            // mockup CO SAN 3 bong la (lo hinh la + bong toi) -> lung trai nghieng khac bong lo ra "la thua". Thay bang
            // quang sang fx Codex (qua cau mo, KHONG hinh la): quang vang tho sau quat + vet sang nam tren mat be.
            var hq = B.P(S.b_halo[2], S.b_halo[3]), ow = PP.IMG.pp_fx_orb.w * PX;
            var halo = PP.fx.additive(PP.img('pp_fx_orb')), hb = halo.getScale();
            halo.setScaleX(hb * 330 / ow);
            halo.setScaleY(hb * 250 / ow);
            halo.setColor(cc.color(255, 206, 120));
            halo.setPosition(hq.x - c0.x, hq.y - c0.y + 6);
            hold.addChild(halo, -1);                        // duoi 3 la
            breathe(halo, 150, 1.7);
            var floor = PP.fx.additive(PP.img('pp_fx_orb'));
            floor.setScaleX(hb * 300 / ow);
            floor.setScaleY(hb * 34 / ow);
            floor.setPosition(hq.x - c0.x, hq.y - c0.y - 80);
            hold.addChild(floor, -1);
            breathe(floor, 140, 1.3);
            var L = [[236.3, 399.5, 267.9, -12.6, -1], [520.3, 407.4, 266.4, 17.8, 1]];
            for (var i = 0; bf && i < L.length; i++) {
                var c = L[i], sp = new cc.Sprite(bf), q = B.P(c[0], c[1]);
                var k = c[2] / MK / sp.getContentSize().height;
                sp.setScale(k);
                sp.setRotation(c[3]);
                sp.setPosition(q.x - c0.x, q.y - c0.y);
                hold.addChild(sp, i ? 1 : 0);
                // doi lung: la moi NAY ra (to -> vua, khong nho hon vua: quang sang be co lo hinh la ben duoi) + loe sang
                if (fresh) {
                    sp.setScale(k * 1.13);
                    sp.runAction(cc.sequence(cc.delayTime(0.03 + i * 0.09), cc.scaleTo(0.26, k).easing(cc.easeSineOut())));
                }
                glint(sp, mkBack(bf), 1.4 + i * 1.7, fresh ? 0.03 + i * 0.09 : -1);
            }
            var qq = B.P(S.b_q[2], S.b_q[3]), Q = PP.img('pp_sh_b_q'), kq = Q.getScale();
            Q.setPosition(qq.x - c0.x, qq.y - c0.y);
            hold.addChild(Q, 2);
            if (fresh) {
                Q.setScale(kq * 0.86);
                Q.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.3, kq).easing(cc.easeBackOut())));
            }
            glint(Q, mkImg('pp_sh_b_q'), 3.0, fresh ? 0.1 : -1);
            PP.fx.twinkle(content, c0.x, c0.y + 6, 300 / MK, 250 / MK, 5, 0.75, 0, 0.8, 0.4);
            if (fresh) PP.fx.stars(content, c0.x, c0.y, 6, 7, 150 / MK, 0.12, 0.8);
        }

        /**
         * Anh kim loe qua mot la: ban sao `g` (cung khung) cong sang, chop sang roi tat moi ~4,5 s, lech pha `d0`.
         * `flash` >= 0: loe manh mot lan luc do (mon vua doi), dinh `peak` (mac dinh 170). `mk()` tao ban sao (ti le 1, dat lam con cua `sp`).
         */
        function mkBack(bf) { return function () { return new cc.Sprite(bf); }; }
        function mkImg(key) { return function () { var q = PP.img(key); q.setScale(1); return q; }; }
        function glint(sp, mk, d0, flash, peak) {
            var cs = sp.getContentSize(), g = mk();
            g.setPosition(cs.width / 2, cs.height / 2);
            PP.fx.additive(g);
            g.setOpacity(0);
            sp.addChild(g, 1);
            if (flash >= 0) {
                var f = mk();
                f.setPosition(cs.width / 2, cs.height / 2);
                PP.fx.additive(f);
                f.setOpacity(0);
                sp.addChild(f, 2);
                f.runAction(cc.sequence(cc.delayTime(flash), cc.fadeTo(0.06, peak || 170), cc.fadeOut(0.42), cc.removeSelf()));
            }
            g.runAction(cc.sequence(cc.delayTime(d0), cc.callFunc(function () {
                g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.22, 105).easing(cc.easeSineOut()),
                                                         cc.fadeTo(0.5, 0).easing(cc.easeSineIn()), cc.delayTime(3.8))));
            })));
        }

        /** Quang sang tho: opacity 255 <-> `lo` chu ky 2 x `t` giay. */
        function breathe(sp, lo, t) {
            sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(t, lo).easing(cc.easeSineInOut()),
                                                      cc.fadeTo(t, 255).easing(cc.easeSineInOut()))));
        }

        /* ================= tab TABLES ================= */
        function buildTables(fresh) {
            var id = st.pick.felt, k = FELT_ORDER.indexOf(id);
            if (k < 0) { k = 0; id = FELT_ORDER[0]; }
            preview(id, fresh);
            buyColumn('felt', id, info('felt', id), k);
            for (var i = 0; i < FELT_ORDER.length; i++) row(i);
        }

        /**
         * Tranh ban to o trai (thu PREV_K cho lot giua vach doc cua khung): quang sang tho sau tranh, doi ban = tranh
         * nay ra + bai roi xuong mat ban + sao bung; anh kim loe qua tranh moi ~5 s, sao lap lanh tren thanh ban.
         */
        function preview(id, fresh) {
            var ref = S.prev_carpet, c0 = B.P(PREV_C[0], PREV_C[1]);
            var hold = new cc.Node();
            hold.setPosition(c0);
            content.addChild(hold, 2);
            var at = function (name) {
                var s = S[name], sp = PP.img('pp_sh_' + name);
                sp.setPosition((s[2] - ref[2]) * PREV_K / MK, -(s[3] - ref[3]) * PREV_K / MK);
                sp.setScale(sp.getScale() * PREV_K);
                return sp;
            };
            var halo = at('t_halo');
            hold.addChild(halo, 0);
            breathe(halo, 165, 1.9);
            var pic = at('prev_' + id);
            hold.addChild(pic, 1);
            var dc = cards3(hold, (DECAL[0] - ref[2]) * PREV_K / MK, -(DECAL[1] - ref[3]) * PREV_K / MK, DECAL[2] * PX * PREV_K, 2);
            glint(pic, mkImg('pp_sh_prev_' + id), 1.6, fresh ? 0.12 : -1, 100);
            if (fresh) {
                hold.setScale(0.9);
                hold.runAction(cc.scaleTo(0.32, 1).easing(cc.easeBackOut()));
                var p = dc.getPosition();
                dc.setPosition(p.x, p.y + 16);
                dc.setOpacity(0);
                dc.runAction(cc.sequence(cc.delayTime(0.16), cc.spawn(cc.moveTo(0.22, p.x, p.y).easing(cc.easeSineOut()), cc.fadeIn(0.18))));
                PP.fx.stars(content, c0.x, c0.y, 6, 8, 200 / MK, 0.14, 0.9);
            }
            PP.fx.twinkle(content, c0.x, c0.y, 520 / MK, 260 / MK, 5, 0.8, 0, 0.75, 0.5);
        }

        /**
         * 3 la THAT cua bo bai dang choi (khung atlas pp_AS / pp_KH / pp_QD) xoe nhu manh in san cu: A nghieng trai, K dung
         * nho len, Q nghieng phai, la sau de len la truoc. Tam (x, y), cao la `h` - don vi cua `parent`.
         */
        function cards3(parent, x, y, h, z) {
            var nd = new cc.Node(), ids = ['AS', 'KH', 'QD'];
            nd.setPosition(x, y);
            nd.setCascadeOpacityEnabled(true);
            parent.addChild(nd, z);
            for (var i = 0; i < 3; i++) {
                var f = cc.spriteFrameCache.getSpriteFrame('pp_' + ids[i]);
                if (!f) continue;
                var sp = new cc.Sprite(f);
                sp.setScale(h / sp.getContentSize().height);
                sp.setRotation((i - 1) * 10);
                sp.setPosition((i - 1) * h * 0.56, i === 1 ? h * 0.04 : -h * 0.03);
                nd.addChild(sp, i);
            }
            return nd;
        }

        function row(i) {
            var id = FELT_ORDER[i], it = info('felt', id), y0 = ROW_Y0 + i * (ROW_H + ROW_GAP);
            var r = [ROW_X[0], y0, ROW_X[1], y0 + ROW_H], cy = y0 + ROW_H / 2, x0 = r[0], x1 = r[2];
            if (it.pick) B.nine('t_row_sel', 2, r, [10, 9, 10, 10]);
            else B.nine('t_row', 1, r, [4, 2, 4, 3]);
            // anh nho: cung khung 250 x 96 px mockup (anh DIAMOND co tuong cao hon)
            var th = S['t_thumb' + i], tk = Math.min(1, 96 * KS / th[1], 250 * KS / th[0]);
            var tp = B.piece('t_thumb' + i, 3, x0 + 139, cy);
            tp.setScale(tp.getScale() * tk);
            var tc = THUMB_CARDS[i];
            cards3(tp, tc[0], th[1] - tc[1], tc[2], 1);     // con cua anh nho: toa do / cao theo px anh
            var nx = x0 + 284;
            B.tx(itemName('felt', id), 15.6, nx, cy - 25, { ax: 0, c: C_GOLD, maxW: x1 - 14 - nx });
            var pill = TIER_PILL[i], ink = TIER_INK[i], px = nx + 77, py = cy + 18;
            B.piece(pill, 3, px, py + (i === 4 ? 2 : 0));
            B.tx(TIER[i], TIER_SZ[i], px, py, { c: ink.c, shc: ink.sh[0], shy: ink.sh[1], z: 7, skew: i === 0 ? 12 : 0 });
            // cot trang thai: MOT vien (hang dang chon da co vien sang, khong them SELECTED)
            var sx = x1 - 94;
            if (it.using) {
                B.piece('t_pill_inuse', 3, sx + 2, py + 1.5);
                B.tx('IN USE', 13.3, sx + 3, py + 1.5, { c: C_WHITE, shc: [6, 40, 10] });
            } else if (it.owned) {
                B.piece('t_pill_owned', 3, sx + 1.5, py);
                B.tx('OWNED', 13.1, sx + 3, py, { c: C_WHITE, shc: [30, 30, 36] });
            } else if (it.poor) {
                B.piece('t_pill_red', 3, sx + 1, py - 3);
                B.tx(fmt(it.price), 15.8, sx + 15.5, py, { c: C_CREAM, shc: [60, 6, 6], maxW: 96 });
            } else {
                B.piece('t_pill_price', 3, sx, py);
                B.tx(fmt(it.price), 15.6, sx + 17, py, { c: C_GOLD, maxW: 92 });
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
                // cham ra NGOAI khung KHONG dong (03/11 toi, anh: "gui shop touch ra ngoai ko tat gui"): chi nut X / Back
                var p = touch.getLocation(), h = find(p);
                if (h) {
                    if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                    h.cb(p);
                }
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
            /** o cham: khung (X, tab_backs, tab_tables) + noi dung (buy, tile<i>, row<i>) */
            hits: function () { return BF.hits.concat(B.hits); }
        };
        _cur = api;
        return api;
    };

    /** Cua hang Pharaoh dang mo (cho harness / phim back ngoai). */
    PP.shopOpen = function () { return _cur && _cur.alive() ? _cur : null; };

})();
