/**
 * TgKit.js - LOP DUNG CHUNG cua vo Tongits Go cho ba game bai: Tonk, Tongits,
 * Pusoy (anh yeu cau 11/09: "op UI va bo cuc nay cho 2 game Tongits va Pusoy").
 *
 * Nam SAU TonkUi.js (art + widget co ban) va TRUOC file cua tung game. Chua:
 *
 *   TgKit.NAMES_F/M, AV_F/M    200 ten + 22 avatar, tach theo gioi tinh
 *   TgKit.pickIdentities()     rut ten + avatar dung gioi tinh cho tung ghe
 *   TgKit.seatColor()          mau ten co dinh theo ghe (vang / hong / xanh / luc)
 *   TgKit.seat()               cum ghe: avatar tron + vong den luot + dong ho
 *                              vong + bang ten + bang chip + huy hieu so la
 *   TgKit.sheet()              CardTable.sheet khoac khung toi + nut sprite
 *   TgKit.table                cac ham tron vao ban choi (dong ho, toast, hop
 *                              hoi, hieu ung thang/thua, dong luot, nhan bo)
 *   TgLobby                    sanh khoac vo Tongits Go (CardLobby + ghi de hinh)
 *
 * TonkTable van giu cac ham cua rieng no (da test toi v41) - chi lay ten/avatar
 * tu day. Hai ban Tongits / Pusoy tron `TgKit.table` vao bang `TgKit.mix`.
 *
 * Bay JSB da dinh (giu nguyen tu TonkTable): khong DrawNode ve lai moi khung
 * (dong ho la cc.ProgressTimer), RepeatForever ngoai cung, ccui.Text opacity
 * khong tin duoc (toast dung LabelTTF + LayerColor + cascade), khong easeQuadOut.
 */

var TgKit = {

    /* == ten + avatar ===================================================== */

    /** So avatar nu / nam trong res/Tonk (av_f_XX / av_m_XX). */
    AV_F: 10,
    AV_M: 12,

    /**
     * Ten bot, tach theo gioi tinh de khop avatar (anh gop y 11/09). Toi da 9
     * ky tu: bang ten ghe rong 96 o co chu 12, 'GABRIELLA' vua khit.
     */
    NAMES_F: [
        'Ruby', 'Ivy', 'Nina', 'Maria', 'Angel', 'Joy', 'Grace', 'Rose', 'Lea', 'Mia',
        'Bea', 'Kim', 'Ana', 'Ella', 'Liza', 'Jenny', 'Nicole', 'Sofia', 'Andrea', 'Kristine',
        'Camille', 'Jasmine', 'Trisha', 'Divine', 'Princess', 'Cherry', 'Lovely', 'Honey', 'Aira', 'Althea',
        'Bianca', 'Chloe', 'Danica', 'Erika', 'Faith', 'Gwen', 'Hannah', 'Irene', 'Jade', 'Kate',
        'Lara', 'Marian', 'Nadia', 'Olivia', 'Pauline', 'Queenie', 'Rica', 'Sheila', 'Tina', 'Ulyssa',
        'Vanessa', 'Wendy', 'Xyra', 'Yza', 'Zoe', 'Amy', 'Beth', 'Cathy', 'Diane', 'Elaine',
        'Fe', 'Gina', 'Heidi', 'Isabel', 'Janice', 'Karen', 'Lyn', 'Mae', 'Nora', 'Pia',
        'Rhea', 'Sarah', 'Tess', 'Vicky', 'Yen', 'Abby', 'Carla', 'Dina', 'Eve', 'Fely',
        'Gail', 'Hazel', 'Iris', 'Joan', 'Kyla', 'Lotus', 'Mariel', 'Nikki', 'Ofelia', 'Patty',
        'Reyna', 'Shane', 'Trina', 'Ysabel', 'Zia', 'Cindy', 'Donna', 'Emma', 'Lulu', 'Rosa'
    ],
    NAMES_M: [
        'Miles', 'Sol', 'Rex', 'Jun', 'Ben', 'Mark', 'Paul', 'John', 'Jay', 'Leo',
        'Carlo', 'Dan', 'Eric', 'Ryan', 'Nico', 'Kyle', 'Jerome', 'Joshua', 'Angelo', 'Renz',
        'Marvin', 'Dennis', 'Arnel', 'Boyet', 'Bong', 'Dodong', 'Totoy', 'Jomar', 'Reynald', 'Ariel',
        'Alvin', 'Bryan', 'Cedric', 'Dexter', 'Edwin', 'Ferdie', 'Gerald', 'Harold', 'Ivan', 'Jake',
        'Kevin', 'Lester', 'Manny', 'Noel', 'Oliver', 'Patrick', 'Rafael', 'Simon', 'Tonyo', 'Ulysses',
        'Victor', 'Warren', 'Xavier', 'Yuri', 'Zack', 'Adrian', 'Brix', 'Chris', 'Dave', 'Elmer',
        'Franco', 'Gabriel', 'Hector', 'Isko', 'Jomari', 'Ken', 'Louie', 'Migs', 'Nathan', 'Omar',
        'Pepe', 'Rico', 'Sam', 'Teddy', 'Vince', 'Wilson', 'Aldo', 'Bert', 'Caloy', 'Diego',
        'Ely', 'Fidel', 'Gino', 'Hans', 'Iggy', 'Jared', 'Karl', 'Lito', 'Marco', 'Neil',
        'Oscar', 'Peter', 'Ramon', 'Steve', 'Tom', 'Val', 'Wes', 'Zeus', 'Enzo', 'Rolly'
    ],

    /**
     * Rut ten + avatar cho `n` ghe (ghe 0 = nguoi choi: 'YOU' / avatar_me).
     * Chon gioi tinh truoc roi rut mot ten va mot avatar trong bo cua gioi do,
     * khong lap trong mot ban. Tra { names, avKeys }. Ten viet HOA.
     */
    pickIdentities: function (seed, n, pool) {
        var rng = new CardRng(((seed | 0) ^ 0x3c6ef372) >>> 0);
        // 14/09: `pool` = { f: [key...], m: [key...] } - bo avatar rieng cua game
        // (Tongits dung 5 nhan vat anh ve); khong co thi dung av_f_/av_m_ chung.
        var fi = TgKit.avPoolKeys(pool, 'f'), mi = TgKit.avPoolKeys(pool, 'm');
        rng.shuffle(fi); rng.shuffle(mi);
        var nf = TgKit.NAMES_F.slice(), nm = TgKit.NAMES_M.slice();
        rng.shuffle(nf); rng.shuffle(nm);
        var out = { names: ['YOU'], avKeys: ['avatar_me'] };
        for (var i = 1; i < n; i++) {
            var wantF = (rng.int(2) === 0);
            if (wantF && !fi.length) wantF = false;
            if (!wantF && !mi.length) wantF = true;
            if (wantF) {
                out.avKeys.push(fi.pop());
                out.names.push(nf.pop().toUpperCase());
            } else {
                out.avKeys.push(mi.pop());
                out.names.push(nm.pop().toUpperCase());
            }
        }
        return out;
    },

    /** Danh sach key avatar theo gioi: tu `pool` neu co, khong thi av_f_01.. / av_m_01.. */
    avPoolKeys: function (pool, g) {
        if (pool && pool[g] && pool[g].length) return pool[g].slice();
        var pad = function (v) { return (v < 10 ? '0' : '') + v; };
        var out = [], cnt = (g === 'f') ? TgKit.AV_F : TgKit.AV_M;
        for (var q = 1; q <= cnt; q++) out.push('av_' + g + '_' + pad(q));
        return out;
    },

    /* == mau ============================================================== */

    /** Mau ten co dinh theo GHE (0 vang = nguoi choi, 1 hong, 2 xanh, 3 luc). */
    SEAT_COL: [[255, 222, 60], [255, 150, 200], [120, 225, 255], [160, 255, 140]],
    seatColor: function (i) {
        var c = TgKit.SEAT_COL[i] || TgKit.SEAT_COL[0];
        return cc.color(c[0], c[1], c[2]);
    },

    GOLD: [255, 214, 0],
    // 29/09 (anh chot): thu tu hien thi CHAT khi xep bai, mang theo suit index
    // (0 clb, 1 dia, 2 hea, 3 spa) -> vi tri trai->phai: BICH, TEP, RO, CO.
    SUIT_ORDER: [1, 2, 3, 0],
    INK: [236, 240, 236],
    INK2: [224, 238, 232],
    WIN: [120, 240, 160],
    LOSE: [244, 132, 132],
    CLOCK_OK: [120, 240, 160],
    CLOCK_LOW: [244, 92, 76],
    CLOCK_WARN_SEC: 3.0,
    CLOCK_BLINK_HZ: 4.0,
    RESULT_AUTO_SEC: 5,
    SORT_DUR: 0.28,          // la bay ve cho moi khi bam SORT

    /** Thuong coin ket TRAN (anh gop y 11/09: "diem thuong tot hon"). */
    // 18/09 (econ-sim bo D): 300/100 -> 120/40. Thuong ket tran la nguon thu
    // lon nhat (nguoi choi deu 400-500/ngay) va la thu lam vi phinh len
    // 15k-100k sau 30 ngay, shop 500/800 thanh vo nghia.
    MATCH_REWARD: { win: 120, second: 40 },

    /**
     * Mau phu cho tung BO tren tay (anh gop y 11/09, theo anh Tongits Go: bo 1
     * hong, bo 2 xanh...). Bo thu k lay MELD_COL[k % length]. Alpha ~80 de la
     * van doc duoc; doi mau o day la doi cho ca Tonk lan Tongits.
     */
    MELD_COL: [
        [255, 120, 150, 84],   // bo 1: hong
        [ 90, 170, 255, 84],   // bo 2: xanh duong
        [110, 230, 140, 84],   // bo 3: xanh la
        [255, 210,  80, 90],   // bo 4: vang
        [200, 130, 255, 84],   // bo 5: tim
        [255, 160,  80, 84]    // bo 6: cam
    ],
    meldColor: function (k) {
        var a = TgKit.MELD_COL[((k | 0) % TgKit.MELD_COL.length + TgKit.MELD_COL.length) % TgKit.MELD_COL.length];
        return cc.color(a[0], a[1], a[2], a[3]);
    },

    /**
     * 14/09 (anh chot): mau phu bo (co alpha) -> mau NHUOM (CardSprite.setShade)
     * tuong duong voi tam mau do dan len nen trang. Khong dan LayerColor nua.
     */
    shadeOf: function (col) {
        var a = ((col.a === undefined) ? 255 : col.a) / 255;
        return cc.color(Math.round(255 - (255 - col.r) * a), Math.round(255 - (255 - col.g) * a),
                        Math.round(255 - (255 - col.b) * a), 255);
    },

    /** Mang [r,g,b] / [r,g,b,a] -> cc.color. */
    c: function (a) {
        return cc.color(a[0], a[1], a[2], (a[3] === undefined) ? 255 : a[3]);
    },

    /* == ghe ============================================================== */

    /**
     * Cum ghe dung SAN (chi bat/tat visible ve sau). `o.me` = ghe nguoi choi:
     * avatar 80, dong ho 108, khong bang chip / so la.
     *
     * Tra ve sv voi: avatar, turn, clkBase, clkProg, clkNum, namePlate, name,
     * chipPlate, chipIcon, chip, cntBg, cnt, dealer, avKey; va cac ham:
     *   place(px, py, dir, s)  ghe bot: `p` la tam O GHE, avatar lech ra phia
     *                          ngoai (dir = +1 avatar ben trai quat, -1 ben phai)
     *   placeMe(x, y)          ghe nguoi choi: avatar tai (x,y), bang YOU duoi
     *   show(on) / setAvatar(key) / setName(s, col) / setChips(n) / setCount(n)
     */
    seat: function (layer, o) {
        o = o || {};
        var me = !!o.me;
        var sv = {};
        var big = me ? 108 / 84 : 1;
        sv.turn = TonkUi.icon('ring_turn', 84, 84);
        sv.avatar = me ? TonkUi.icon('avatar_me', 80, 80) : TonkUi.avatar(1, 62);
        sv.avKey = me ? 'avatar_me' : null;
        sv.clkBase = TonkUi.icon('clock_ring', 84 * big, 84 * big);
        sv.clkBase.setColor(cc.color(56, 60, 68));
        var ringSp = TonkUi.sprite('clock_arc');
        sv.clkProg = new cc.ProgressTimer(ringSp);
        sv.clkProg.setType(0);                  // radial
        sv.clkProg.setReverseDirection(true);   // voi dan theo chieu kim dong ho
        sv.clkProg.setScale(84 * big / TonkUi.IMG.clock_arc.w);
        sv.clkProg.setPercentage(100);
        sv.clkNum = TonkUi.text('', me ? 36 : 30, { color: cc.color(255, 255, 255) });
        // 16/09 (anh chot): bang ten cua GHE MINH to hon ghe bot - avatar minh
        // da to gap ruoi (80 vs 62) ma bang ten van 18/12 thi doc ra nhu bang
        // cua bot bi lac cho.
        sv.npH = me ? 24 : 18;
        sv.namePlate = TonkUi.slice('plate', 96, sv.npH);
        sv.name = TonkUi.text('', me ? 15 : 12, { color: TgKit.seatColor(0), font: o.font || TonkUi.FONT });
        sv.chipPlate = TonkUi.slice('plate', 100, 22);
        sv.chipIcon = TonkUi.icon('coin_icon', 20, 20);
        sv.chip = TonkUi.text('', 12, { color: TgKit.c(TgKit.GOLD), ax: 0, font: o.font || TonkUi.FONT });
        // 18/09 (anh soi Hearts): huy hieu diem van BOT nho lai mot bac (22 -> 20,
        // chu 12 -> 11) va ghe MINH to hon bot mot bac (24 / 13) - truoc day ghe
        // minh deo dung co cua bot nen nhin nang tay trai / tay phai.
        sv.cntBg = TonkUi.icon('count_bg', me ? 24 : 20, me ? 24 : 20);
        sv.cnt = TonkUi.text('', me ? 13 : 11, { color: TgKit.c(TgKit.INK), font: o.font || TonkUi.FONT });
        sv.dealer = TonkUi.icon('dealer', 20, 20);
        // Nhan diem cuoi van: de len avatar toi (Tonk _reveal).
        sv.pts = TonkUi.text('', 30, { color: cc.color(255, 255, 255) });

        var z = (o.z === undefined) ? 2 : o.z;
        layer.addChild(sv.turn, z - 1);
        layer.addChild(sv.avatar, z);
        layer.addChild(sv.clkBase, z + 1);
        layer.addChild(sv.clkProg, z + 2);
        layer.addChild(sv.clkNum, z + 3);
        layer.addChild(sv.namePlate, z);
        layer.addChild(sv.name, z + 3);
        layer.addChild(sv.chipPlate, z);
        layer.addChild(sv.chipIcon, z + 1);
        layer.addChild(sv.chip, z + 3);
        layer.addChild(sv.cntBg, z + 2);
        layer.addChild(sv.cnt, z + 3);
        layer.addChild(sv.dealer, z + 2);
        layer.addChild(sv.pts, z + 5);
        sv.turn.setVisible(false);
        sv.clkBase.setVisible(false);
        sv.clkProg.setVisible(false);
        sv.clkNum.setVisible(false);
        sv.dealer.setVisible(false);
        sv.pts.setVisible(false);
        sv.me = me;
        sv.dir = 1;
        sv.ax = 0; sv.ay = 0; sv.fx = 0;

        // 14/09 (anh chot, Tongits): o.align === 'avatar' -> bang ten (tren) va
        // bang tien (duoi) can THANG TAM avatar thay vi lech vao phia quat bai.
        var alignAv = (o.align === 'avatar');
        sv.place = function (px, py, dir, s) {
            s = s || 1;
            dir = (dir < 0) ? -1 : 1;
            var ax = px - dir * 47, fx = px + dir * 40;
            sv.dir = dir; sv.ax = ax; sv.ay = py; sv.fx = fx;
            if (alignAv) fx = ax;
            sv.avatar.setPosition(ax, py);
            sv.turn.setPosition(ax, py);
            sv.clkBase.setPosition(ax, py);
            sv.clkProg.setPosition(ax, py);
            sv.clkNum.setPosition(ax, py);
            sv.pts.setPosition(ax, py);
            // 15/09 (anh soi): 34 la bang de len mep avatar (ban kinh 31) -> 46.
            // Bang rong 100: ghe sat mep man (Tonk trai/phai) thi kep vao trong.
            var W0 = layer.W || cc.winSize.width;
            var cxp = Math.max(54, Math.min(W0 - 54, fx));
            sv.namePlate.setPosition(cxp, py + 46 * s);
            sv.name.setPosition(cxp, py + 46 * s + 1);
            sv.chipPlate.setPosition(cxp, py - 46 * s);
            sv.chipIcon.setPosition(cxp - 50 + 13, py - 46 * s);
            sv.chip.setPosition(cxp - 50 + 26, py - 46 * s + 1);
            sv.cntBg.setPosition(ax + dir * 24, py - 22);
            sv.cnt.setPosition(ax + dir * 24, py - 21);
            sv.dealer.setPosition(ax + dir * 24, py + 22);
        };
        sv.placeMe = function (x, y) {
            sv.ax = x; sv.ay = y; sv.fx = x;
            sv.avatar.setPosition(x, y);
            sv.turn.setPosition(x, y);
            sv.clkBase.setPosition(x, y);
            sv.clkProg.setPosition(x, y);
            sv.clkNum.setPosition(x, y);
            sv.pts.setPosition(x, y);
            // 18/09 (anh soi "goc man co icon gi do thua"): DAY la thu pham.
            // `place` (ghe bot) co dat the DEALER, con `placeMe` thi KHONG - the
            // dealer cua ghe minh nam nguyen o (0,0) cua layer, tuc goc man hinh,
            // va `_syncSeats` bat no hien moi khi MINH la nguoi chia. Van nao
            // minh khong chia thi khong thay, nen no cu an hien that thuong.
            sv.dealer.setPosition(x + 38, y + 30);
            // Ten TREN, tien DUOI - dong bo voi ghe bot (anh chot 11/09).
            // 16/09 (anh chot): keo SAT avatar hon, dung bang ho cua ghe bot.
            // Ghe bot: bang o +-46, nua bang 9/11, vanh avatar 31 => ho 6 diem.
            // Ghe minh vanh avatar 40, nua bang 12/11 => 40 + 6 + 12 = 58 va
            // 40 + 6 + 11 = 57 (truoc day la 62 / 64).
            // Bang rong 96-100: tam bang khong duoc thap hon 52 keo mep trai lot
            // ra ngoai man (ghe minh nam sat goc trai).
            var cxm = Math.max(52, x);
            sv.namePlate.setPosition(cxm, y + 58);
            sv.name.setPosition(cxm, y + 59);
            sv.chipPlate.setPosition(cxm, y - 57);
            sv.chipIcon.setPosition(cxm - 50 + 13, y - 57);
            sv.chip.setPosition(cxm - 50 + 26, y - 56);
            // 18/09 (anh chot Hearts): `o.meCount` cho ghe MINH cung deo huy
            // hieu dem nhu ghe bot - diem an trong van phai nam ngay canh avatar
            // minh, dung cho voi ba ghe kia. Avatar minh to 80 (ban kinh 40) nen
            // huy hieu ra xa hon mot chut so voi ghe bot.
            var meCnt = !!o.meCount;
            sv.cntBg.setVisible(meCnt);
            sv.cnt.setVisible(meCnt);
            if (meCnt) {
                // Vanh dong ho ghe minh rong 84 (ban kinh 42) va nam tren huy
                // hieu mot lop z - de huy hieu o 32/30 thi no chui han vao trong
                // vanh. Day ra ngoai mep vanh va keo z len tren.
                sv.cntBg.setPosition(x + 36, y - 34);
                sv.cnt.setPosition(x + 36, y - 33);
                sv.cntBg.setLocalZOrder(z + 4);
                sv.cnt.setLocalZOrder(z + 5);
            }
        };
        var showCount = (o.count !== false);
        if (!showCount) { sv.cntBg.setVisible(false); sv.cnt.setVisible(false); }
        sv.show = function (on) {
            sv.on = !!on;          // 15/09: emoji doc co nay de khong bat o ghe thua
            sv.avatar.setVisible(on);
            sv.namePlate.setVisible(on);
            sv.name.setVisible(on);
            sv.chipPlate.setVisible(on);
            sv.chipIcon.setVisible(on);
            sv.chip.setVisible(on);
            if (showCount && (!me || o.meCount)) { sv.cntBg.setVisible(on); sv.cnt.setVisible(on); }
            if (sv._info) sv.chipIcon.setVisible(false);
            if (!on) { sv.turn.setVisible(false); sv.dealer.setVisible(false); }
        };
        sv.setAvatar = function (key) {
            if (!key || sv.avKey === key) return;
            var old = sv.avatar;
            var nv = TonkUi.icon(key, me ? 80 : 62, me ? 80 : 62);
            nv.setPosition(old.getPositionX(), old.getPositionY());
            nv.setVisible(old.isVisible());
            nv.setColor(old.getColor());
            layer.addChild(nv, z);
            old.removeFromParent(true);
            sv.avatar = nv;
            sv.avKey = key;
        };
        sv.setName = function (s, col) {
            sv.name.setString(s);
            if (col) sv.name.setColor(col);
            // 14/09: bang ten VUA chu (ten ngan thi bang ngan), toi thieu 60.
            var w = Math.max(60, Math.round(sv.name.getContentSize().width) + 26);
            if (w !== sv._npW) {
                var old = sv.namePlate;
                var np = TonkUi.slice('plate', w, sv.npH || 18);
                np.setPosition(old.getPositionX(), old.getPositionY());
                np.setVisible(old.isVisible());
                layer.addChild(np, z);
                old.removeFromParent(true);
                sv.namePlate = np;
                sv._npW = w;
            }
        };
        sv.setChips = function (n) { sv.chip.setString('' + n); };
        sv.setCount = function (n) { sv.cnt.setString('' + n); };
        /**
         * Dong thong tin thay cho so chip (14/09, Hearts/Spades: diem tran / cuoc):
         * giau dong xu, chu can giua bang. `col` tuy chon.
         */
        sv.setInfo = function (s, col) {
            sv.chipIcon.setVisible(false);
            sv._info = true;
            sv.chip.setAnchorPoint(0.5, 0.5);
            sv.chip.setPosition(sv.chipPlate.getPositionX(), sv.chipPlate.getPositionY() + 1);
            sv.chip.setString('' + s);
            if (col) sv.chip.setColor(col);
        };
        /** Diem cuoi van de len avatar toi. `col` mau chu (vang = thang). */
        sv.showPts = function (v, col, noDim) {
            // `noDim`: chi treo nhan trang thai (PLAY/PASS...) chu KHONG lam toi
            // avatar - avatar toi la de danh cho nguoi da het cua trong van.
            if (!noDim) sv.avatar.setColor(cc.color(58, 60, 70));
            sv.pts.setString('' + v);
            sv.pts.setColor(col || cc.color(255, 255, 255));
            sv.pts.setVisible(true);
        };
        sv.hidePts = function () {
            sv.pts.setVisible(false);
            sv.avatar.setColor(cc.color(255, 255, 255));
        };
        return sv;
    },

    /**
     * Nen ban theo skin dang chon (CardSkins.feltSkin().bg = duong dan jpg) -
     * khong co / thieu file thi ve table_bg (bai bien) mac dinh.
     */
    tableBg: function (W, H) {
        var sk = (typeof CardSkins !== 'undefined') ? CardSkins.feltSkin() : null;
        if (sk && sk.bg && CardSkins.fileOk(sk.bg)) {
            var sp = new cc.Sprite(sk.bg);
            var a = sp.getContentSize();
            // Anh chua vao cache thi contentSize = 0: chia ra Infinity va anh
            // nen phinh vo han. Roi ve nen mac dinh con hon.
            if (a.width > 0 && a.height > 0) {
                sp.setScale(Math.max(W / a.width, H / a.height));
                sp.setPosition(W / 2, H / 2);
                return sp;
            }
        }
        return TonkUi.cover('table_bg', W, H);
    },

    /* == bang phu ========================================================= */

    /**
     * CardTable.sheet khoac vo Tongits Go: nen ve trong suot, lot khung toi
     * 9-slice ben duoi, `btn` thanh nut sprite, `text` thanh chu co bong.
     * `sh.reset()` chi don `face` nen khung lot o `inner` song qua cac trang.
     */
    sheet: function (layer, o) {
        o = o || {};
        o.fill = cc.color(0, 0, 0, 0);
        o.edge = cc.color(0, 0, 0, 0);
        var sh = CardTable.sheet(layer, o);
        var box = TonkUi.slice('box_dark', sh.w, sh.h);
        box.setPosition(sh.cx, sh.y + sh.h / 2);
        sh.inner.addChild(box, -1);
        sh.btn = function (b) {
            b.font = b.font || TonkUi.FONT_TITLE;
            // Xanh thuong, cam khi "nong" (dang chon / nut chinh): setHot doi
            // mat duoc vi hotSkin dung san.
            if (!b.skin) { b.skin = 'blue'; b.hotSkin = b.hotSkin || 'orange'; }
            var bt = TonkUi.button(sh.face, b);
            sh.hit(bt.rect, function () {
                if (!bt.enabled()) return;
                bt.bump();
                if (b.cb) b.cb(bt);
            });
            return bt;
        };
        sh.text = function (s, size, tx, ty, col, anchorX) {
            var t = TonkUi.text(s, size, {
                color: col || TgKit.c(TgKit.INK),
                ax: (anchorX === undefined) ? 0.5 : anchorX,
                font: (size >= 16) ? TonkUi.FONT_TITLE : TonkUi.FONT
            });
            t.setPosition(tx, ty);
            sh.face.addChild(t);
            return t;
        };
        return sh;
    },

    /** Hop giua man: nen mo + khung toi. Tra { node, x, y, w, h }. */
    panel: function (layer, w, h) { return TonkUi.panel(layer, w, h); },

    /** Chu giua bang (dung cho bang tong ket). */
    panelText: function (panel, s, size, dy, col, font) {
        var t = TonkUi.text(s, size, { color: col || TgKit.c(TgKit.INK2), font: font || TonkUi.FONT });
        t.setPosition(panel.x + panel.w / 2, panel.y + dy);
        panel.node.addChild(t, 2);
        return t;
    },

    /**
     * Nut cua ban: pill 9-slice tu bat cham, cung hop dong TonkTable.button
     * (layer, label, w, h, cb, parent, style{skin, ad, icon, size}).
     */
    button: function (layer, label, w, h, cb, parent, style) {
        style = style || {};
        if (!style.skin) style.skin = style.ad ? 'blue' : 'yellow';
        return TonkUi.tableButton(layer, label, w, h, cb, parent, style);
    },

    /* == tron vao ban ===================================================== */

    /** Tron `TgKit.table` vao bang khai bao lop truoc khi `.extend`. */
    mix: function (proto) {
        for (var k in TgKit.table) {
            if (proto[k] === undefined) proto[k] = TgKit.table[k];
        }
        return proto;
    },

    table: {

        /**
         * Khoac vo len HUD cua CardTable: nen la anh bai bien, bo dai den, nut X
         * va vi coin thanh sprite. Goi ngay sau `this._super(...)` trong ctor.
         */
        _tgSkin: function () {
            var self = this;
            if (this._hudBg) this._hudBg.setVisible(false);
            if (this._btnExit) this._btnExit.setVisible(false);
            if (this._coinTag) this._coinTag.setVisible(false);
            if (this._lbTitle) this._lbTitle.setVisible(false);
            // Nut MENU thay nut X (anh gop y 11/09): bam ra RULES / LEAVE GAME.
            var bx = TonkUi.iconButton(this, 'menu', 38, function () { self._tgMenu(); },
                                       CardTable.Z_HUD);
            bx.setPosition(30, this.H - 28);
            // Icon menu la net trang mo, tren nen troi sang thi mat hut: lot bang toi.
            var pl = TonkUi.slice('plate', 46, 46);
            pl.setPosition(27, 27);
            bx.addChild(pl, -1);
            this._tgClose = bx;
            // Vi coin KHONG con o goc tren phai: game dat no canh avatar bang
            // _tgCoinAt.
        },

        /**
         * Vi coin canh avatar cua minh: bang toi + dong xu + so (anh gop y
         * 11/09, thay cho vien o goc tren phai). Goi o _layout; goi lai thi chi
         * dat lai vi tri. refreshCoins cap nhat so. (x,y) = tam bang.
         */
        _tgCoinAt: function (x, y) {
            if (!this._coinLb) {
                this._coinPlate = TonkUi.slice('plate', 108, 26);
                this.addChild(this._coinPlate, 6);
                this._coinIcon = TonkUi.icon('coin_icon', 24, 24);
                this.addChild(this._coinIcon, 7);
                this._coinLb = TonkUi.text('', 14, { color: cc.color(255, 230, 90), ax: 0, font: TonkUi.FONT });
                this.addChild(this._coinLb, 7);
            }
            this._coinPlate.setPosition(x, y);
            this._coinIcon.setPosition(x - 54 + 14, y);
            this._coinLb.setPosition(x - 54 + 30, y + 1);
            this._coinLb.setString('' + CardProfile.coins());
            this._coinXY = { x: x - 54 + 14, y: y };   // dich cua xu bay (_flyCoins)
        },

        /**
         * 21/09 (anh chot): *"hien thi coin hien tai cua nguoi choi o goc tren
         * phai, update khi cong tru coin trong van"*. Tu khi bang duoi avatar
         * doi sang GOLD cua tran (Tonk / Tongits) thi so coin trong vi khong con
         * hien o dau trong ban - dua vi ve goc tren phai, doi xung voi nut MENU
         * o goc tren trai. `refreshCoins` cap nhat so (moi `_tgCoinDelta`, x2
         * qua video, thuong tran deu di qua do), xu bay ve va nay dung bang nay.
         * Goc tren phai trong o ca 8 ban: ghe bot ben phai cao nhat la Y(384),
         * ghe tren thi o giua.
         */
        _tgCoinTopRight: function () {
            this._tgCoinAt(this.W - 66, this.H - 28);
            this._coinPlate.setVisible(true);
            this._coinIcon.setVisible(true);
            this._coinLb.setVisible(true);
            this._coinBump = this._coinPlate;
            // 21/09 (anh chot): "truoc phan coin cua minh goc tren phai ghi them
            // 'Your wallet:' cho de hieu" - nhan nho, can PHAI sat mep trai
            // cua bang (bang rong 108, tam W - 66 -> mep trai W - 120).
            // 21/09 (anh chot lan 2): chu TRANG, VIEN DEN DEU (khong do bong) -
            // nen ban xanh dam, chu xam truoc do chim.
            if (!this._coinCap) {
                this._coinCap = TonkUi.text('YOUR WALLET:', 12, {
                    color: cc.color(255, 255, 255), ax: 1, font: TonkUi.FONT,
                    shadow: false, outline: cc.color(0, 0, 0) });
                this.addChild(this._coinCap, 7);
            }
            this._coinCap.setPosition(this.W - 120 - 6, this.H - 28);
            this._coinCap.setVisible(true);
        },

        /**
         * 16/09 (anh chot): ghe cua MINH da co bang tien ngay duoi avatar, cai vi
         * o cot tren la bang thu HAI cung mot so tien - bo no di. (21/09: khong
         * ban nao goi nua - vi ve goc tren phai, `_tgCoinTopRight`.) Vi van song (so
         * lieu, dich cua xu bay) nhung KHONG VE: xu bay ve dung bang tien duoi
         * avatar va nay chinh bang do. Bang tien cua BOT giu nguyen.
         */
        _tgCoinUseSeat: function (sv) {
            if (this._coinPlate) this._coinPlate.setVisible(false);
            if (this._coinIcon) this._coinIcon.setVisible(false);
            if (this._coinLb) this._coinLb.setVisible(false);
            if (sv && sv.chipPlate) {
                var p = sv.chipPlate.getPosition();
                this._coinXY = { x: p.x - 30, y: p.y };
                this._coinBump = sv.chipPlate;
            }
        },

        /**
         * Xu bay ve vi trong ban (14/09, anh chot: nhu Galaxy Wing): bung ra
         * quanh (fromX, fromY), dung 0,45 s cho mat bat kip, roi bay ve dong xu
         * cua vi (`_coinXY` do _tgCoinAt dat; khong co thi goc tren phai). Ha
         * canh xong moi goi `onLand` (thuong la refreshCoins) va nay vi.
         */
        _flyCoins: function (fromX, fromY, count, onLand) {
            var self = this, tg = this._coinXY || { x: this.W - 60, y: this.H - 30 };
            count = Math.max(1, Math.min(10, count || 6));
            var dur = 0.5, hold = 0.45, pop = 0.18, landed = false;
            var land = function () {
                if (landed) return;
                landed = true;
                if (onLand) onLand();
                var n = self._coinBump || self._coinPlate;
                if (n && n.getParent()) {
                    var s0 = n.getScale() || 1;
                    n.stopAllActions();
                    n.runAction(cc.sequence(cc.scaleTo(0.1, s0 * 1.15), cc.scaleTo(0.12, s0)));
                }
            };
            for (var i = 0; i < count; i++) {
                (function (i) {
                    var c;
                    try { c = TonkUi.icon('coin_icon', 22, 22); } catch (e) { c = null; }
                    if (!c) { if (i === 0) land(); return; }
                    var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
                    var rad = 24 + Math.random() * 16;
                    var sx = fromX + Math.cos(ang) * rad, sy = fromY + Math.sin(ang) * rad * 0.6;
                    c.setPosition(fromX, fromY);
                    self.addChild(c, CardTable.Z_POPUP + 5);
                    var s0 = c.getScale() || 1;
                    c.setScale(s0 * 0.2);
                    c.runAction(cc.sequence(
                        cc.delayTime(i * 0.05),
                        cc.spawn(cc.moveTo(pop, sx, sy).easing(cc.easeOut(2)),
                                 cc.sequence(cc.scaleTo(pop * 0.6, s0 * 1.25), cc.scaleTo(pop * 0.4, s0))),
                        cc.delayTime(hold),
                        cc.moveTo(dur, tg.x, tg.y).easing(cc.easeIn(2)),
                        cc.callFunc(function () { land(); }),
                        cc.spawn(cc.fadeOut(0.12), cc.scaleTo(0.12, s0 * 0.4)),
                        cc.removeSelf()));
                })(i);
            }
            this.scheduleOnce(function () { land(); }, (count - 1) * 0.05 + pop + hold + dur + 0.2);
        },

        /**
         * Nut x2 (CardAssets.doubleUp) + xu bay ve vi khi xem xong video (14/09).
         * Cung tham so voi doubleUp; `opts.onDone` duoc goi SAU khi xu ha canh.
         */
        _tgDoubleUp: function (parent, opts) {
            var self = this, done = opts.onDone, start = opts.onStart, fail = opts.onFail;
            // 02/10 (play test vong 2 #A): bang ket van co dem nguoc NEXT HAND
            // (`_countdownButton`, cung node `parent`). Bam x2 la GIU dem nguoc
            // toi khi video tra ket qua - khong thi video tai lau hon so giay
            // con lai la bang tu sang van moi, xem xong khong thay "+N" dau.
            var hold = function (on) {
                if (!cc.sys || !cc.sys.isObjectValid || cc.sys.isObjectValid(parent)) parent._cdHold = on;
            };
            opts.onStart = function () { hold(true); if (start) start(); };
            opts.onFail = function () { hold(false); if (fail) fail(); };
            opts.onDone = function (c) {
                hold(false);
                // doubleUp goi ca khi bang DA DONG (vi tren dinh phai doi so) -
                // ban cung da roi thi thoi.
                if (TonkUi.gone(self)) return;
                self._flyCoins(opts.x, opts.y, Math.min(10, 4 + Math.round((opts.amount || 0) / 40)),
                               function () { self.refreshCoins(); if (done) done(c); });
            };
            return CardAssets.doubleUp(parent, opts);
        },

        /**
         * MENU trong ban (anh chot 12/09, theo anh Tongits Go): bang trang tha
         * xuong ngay duoi nut menu, moi dong mot icon + chu: STORE / GAME RULES /
         * LEAVE GAME. Cham ngoai bang la dong.
         */
        _tgMenu: function () {
            var self = this, W = this.W, H = this.H;
            var root = new cc.Node();
            this.addChild(root, CardTable.Z_POPUP);
            var rows = [
                { icon: 'icon_shop', label: 'SHOP', cb: function () { self._tgStore(); } },
                { icon: 'menu',      label: 'GAME RULES', tint: cc.color(40, 110, 200), cb: function () { self._tgRules(); } }
            ];
            // Dot 12: dong CHEAT - 31/10 theo ten goi (TgKit.cheatOn): ban test luon hien, ban clone luon tat.
            if (TgKit.cheatOn()) {
                rows.push({ icon: 'menu', label: 'CHEAT', tint: cc.color(200, 60, 60), cb: function () { self._tgCheat(); } });
            }
            rows.push({ icon: 'close', label: 'LEAVE GAME', cb: function () { self.askLeave(); } });
            var pw = 250, rh = 50, ph = rows.length * rh + 24;
            var px = 10, py = H - 54 - ph;
            var panel = TonkUi.slice('card_white', pw, ph);
            panel.setPosition(px + pw / 2, py + ph / 2);
            root.addChild(panel, 1);
            var rects = [], i;
            // 14/09 (anh gop y): chu XANH khong do bong; tung dong truot vao tu
            // trai, lech nhip nhau, sau khi khung bung ra.
            for (i = 0; i < rows.length; i++) {
                var ry = py + ph - 12 - rh / 2 - i * rh;
                var row = new cc.Node();
                row.setCascadeOpacityEnabled(true);
                root.addChild(row, 2);
                var ic = TonkUi.icon(rows[i].icon, 30, 30);
                if (rows[i].tint) ic.setColor(rows[i].tint);   // icon 'menu' la net trang
                ic.setPosition(px + 30, ry);
                row.addChild(ic, 2);
                var lb = TonkUi.text(rows[i].label, 17, { color: cc.color(40, 110, 200), ax: 0, shadow: false });
                lb.setPosition(px + 54, ry);
                row.addChild(lb, 2);
                if (i < rows.length - 1) {
                    var ln = new cc.LayerColor(cc.color(210, 225, 245, 255), pw - 30, 1);
                    ln.setPosition(px + 15, ry - rh / 2);
                    row.addChild(ln, 2);
                }
                row.setOpacity(0);
                row.setPositionX(-24);
                row.runAction(cc.sequence(
                    cc.delayTime(0.10 + i * 0.05),
                    cc.spawn(cc.fadeIn(0.16), cc.moveTo(0.18, 0, 0).easing(cc.easeOut(2)))));
                rects.push(cc.rect(px, ry - rh / 2, pw, rh));
            }
            // slice() da dat scale 0.5 (k9): phai nhan theo, dat 1 la khung phinh doi.
            var k0 = panel.getScale();
            panel.setScale(k0 * 0.3);
            panel.setAnchorPoint(0.5, 1);
            panel.setPosition(px + pw / 2, py + ph);
            panel.runAction(cc.scaleTo(0.18, k0).easing(cc.easeBackOut()));
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                onTouchBegan: function () { return true; },
                onTouchEnded: function (touch) {
                    var q = touch.getLocation();
                    root.removeFromParent(true);
                    for (var k = 0; k < rects.length; k++) {
                        if (cc.rectContainsPoint(rects[k], q)) { rows[k].cb(); return; }
                    }
                }
            }), root);
            // 02/10 (anh chot #4): back cung dong menu (CardTable.backTop) - truoc
            // day back bat LEAVE GAME? de len menu va menu khong dong duoc.
            root._onBack = function () { root.removeFromParent(true); };
            return root;
        },

        /** Cua hang (mat bai / ni ban / vat pham) mo ngay trong ban. */
        _tgStore: function () {
            var self = this;
            CardShop.open(this, {
                font: TonkUi.FONT,
                coin: function (sz) { return TonkUi.icon('coin_icon', sz, sz); },
                sheet: function (o) { return TgKit.sheet(self, o); },
                closeArt: function (sz) { return TonkUi.icon('close', sz, sz); },
                onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                onClose: function () { self.refreshCoins(); }
            });
        },

        /** Bang luat: this.rulesText la mang dong ASCII. */
        _tgRules: function () {
            var lines = this.rulesText || ['No rules text.'];
            // Do chu THAT (dong dai tu xuong hang): dat rong, cao = 0 de label tu
            // do; bang cao theo chu, tran man thi thu nho chu (soi 12/09: chu de
            // len nut CLOSE).
            var lb = new cc.LabelTTF(lines.join('\n'), TonkUi.FONT, 14,
                                     cc.size(560, 0), cc.TEXT_ALIGNMENT_LEFT);
            var th = lb.getContentSize().height;
            var h = Math.min(54 + th + 80, this.H - 12);
            var avail = h - 54 - 80, k = Math.min(1, avail / Math.max(1, th));
            var panel = TgKit.panel(this, 620, h);
            var tt = TonkUi.text('RULES', 26, { color: TgKit.c(TgKit.GOLD) });
            tt.setPosition(panel.x + panel.w / 2, panel.y + panel.h - 30);
            panel.node.addChild(tt, 2);
            lb.setAnchorPoint(0.5, 1);
            lb.setScale(k);
            lb.setPosition(panel.x + panel.w / 2, panel.y + panel.h - 54);
            lb.setColor(TgKit.c(TgKit.INK));
            panel.node.addChild(lb, 2);
            var b = TgKit.button(this, 'CLOSE', 180, 44, function () {
                panel.node.removeFromParent(true);
            }, panel.node, { skin: 'orange', size: 20 });
            b.setPosition(panel.x + panel.w / 2, panel.y + 34);
            panel.node._onBack = function () { panel.node.removeFromParent(true); };   // 02/10: back = CLOSE
            return panel.node;
        },

        /**
         * So la con lai in NGAY TREN o noc (bang toi + so) nhu Tongits Go, thay
         * cho dong chu o cot trai (anh gop y 11/09). Con cua sp, khong bi bop
         * theo scale cua la.
         */
        _stockBadge: function (sp, n, key, pw, ph) {
            if (!sp) return;
            var k = sp.getScale() || 1;
            // 16/09 (anh soi "o so la rong hon la bai"): bang nay treo tren la
            // nhung tu go scale (setScale(1/k)) nen no luon ve o ty le 1:1 tren
            // MAN HINH - trong khi la bai chi rong CardSprite.W * k. La up cua
            // bot ve o k ~ 0,50 tuc chi rong ~36 diem, ma bang mac dinh 46 thi
            // hai dau bang thoi han ra ngoai la. Ep bang nam gon trong la, chua
            // le 8 diem moi ben; chu so co lai theo neu bang thap.
            var w = Math.round(Math.min(pw || 46, Math.max(22, CardSprite.W * k - 8)));
            var h = Math.round(Math.min(ph || 28, Math.max(14, CardSprite.H * k - 8)));
            if (!sp._tgBadge) {
                var node = new cc.Node();
                node.lb = TonkUi.text('', 18, { color: cc.color(255, 255, 255) });
                node.addChild(node.lb, 1);
                node.setPosition(CardSprite.W / 2, CardSprite.H / 2);
                sp.addChild(node, 20);
                sp._tgBadge = node;
            }
            var b = sp._tgBadge;
            // Slice 9 mieng khong doi co duoc sau khi dung (setContentSize con
            // phai chia lai cho cap inset) nen doi co = dung bang moi.
            if (b._bw !== w || b._bh !== h || b._bk !== (key || 'plate')) {
                if (b.plate) b.plate.removeFromParent(true);
                b.plate = TonkUi.slice(key || 'plate', w, h);
                b.addChild(b.plate, 0);
                b._bw = w; b._bh = h; b._bk = (key || 'plate');
                b.lb.setScale(Math.min(1, (h - 6) / 18));
            }
            b.setScale(1 / k);
            b.lb.setString('' + n);
            b.setVisible(n > 0);
        },

        /**
         * 2 la DUOI la tren cung cua bai thai (anh gop y 11/09): lay la tren di
         * thi ben duoi khong trong. ids la ca chong (cuoi mang = tren cung).
         * Hai la nay nam duoi la tren (z-1, z-2), lech nhe sang trai-len.
         */
        _discardUnder: function (ids, x, y, scale, z) {
            var i;
            if (!this._discUnder) this._discUnder = [];
            for (i = 0; i < 2; i++) {
                var id = (ids && ids.length >= i + 2) ? ids[ids.length - 2 - i] : -1;
                var sp = this._discUnder[i];
                if (id < 0) { if (sp) sp.setVisible(false); continue; }
                if (!sp) {
                    sp = new CardSprite(id, true);
                    this.addChild(sp, z);
                    this._discUnder[i] = sp;
                }
                if (sp.cardId !== id) sp.setCard(id, true);
                sp.setScale(scale);
                sp.setLocalZOrder(z - 1 - i);
                sp.setPosition(x, y);   // 12/09: khong lech, cung vi tri
                sp.setVisible(true);
            }
        },

        /** Nen la anh bai bien Tongits Go, khong con ni ve tay. */
        _buildFelt: function () {
            TonkUi.preload();
            this._tgBg = TgKit.tableBg(this.W, this.H);
            this.addChild(this._tgBg, 0);
        },

        /** Doi skin trong cua hang: thay nen ban + dan lai lung moi la dang up. */
        _refreshSkin: function () {
            if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
            this._tgBg = TgKit.tableBg(this.W, this.H);
            this.addChild(this._tgBg, 0);
            var ch = this.getChildren(), i;
            for (i = 0; i < ch.length; i++) {
                if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
            }
        },

        refreshCoins: function () {
            if (this._coinTag) this._coinTag.set(CardProfile.coins());
            if (this._coinPill) this._coinPill.set(CardProfile.coins());
            if (this._coinLb) this._coinLb.setString('' + CardProfile.coins());
        },

        /** Chu co bong tren nen anh. `col` la mang [r,g,b]. */
        _text: function (s, size, ax, col, font) {
            var t = TonkUi.text(s, size, {
                font: font || this._uiFont, color: TgKit.c(col || TgKit.INK), ax: ax
            });
            this.addChild(t, 5);
            return t;
        },

        /**
         * 28/09 (anh chot, ca 8 game): chu trang VIEN DEN DEU nhu 'YOUR WALLET',
         * KHONG do bong - dung cho dong huong dan duoi ban: bong lech (1,-2) tren
         * ni xanh doc kho. `col` la mang [r,g,b].
         */
        _tgOutlineText: function (s, size, ax, col) {
            var t = TonkUi.text(s, size, {
                font: this._uiFont, color: TgKit.c(col || [255, 255, 255]), ax: ax,
                shadow: false, outline: cc.color(0, 0, 0)
            });
            this.addChild(t, 5);
            return t;
        },

        /* -- dong ho vong quanh avatar --------------------------------- */

        _clockBuild: function () {
            this._clk = null;
            this._clkKey = '';
        },

        _clockStart: function (seat, dur) {
            this._clockStop();
            if (!this._seat || !this._seat[seat]) return;
            this._clk = { seat: seat, dur: dur, left: dur, t: 0 };
            var sv = this._seat[seat];
            sv.clkBase.setVisible(true);
            sv.clkProg.setVisible(true);
            sv.clkNum.setVisible(true);
            this._clockDraw(1, dur);
            // 14/09 (anh gop y): sang luot ai thi avatar nguoi do NAY len, vanh
            // luot nhap deu cho toi khi het luot.
            if (!sv._avS) sv._avS = sv.avatar.getScale() || 1;
            if (!sv._ringS) sv._ringS = sv.turn.getScale() || 1;
            sv.avatar.stopAllActions();
            sv.avatar.setScale(sv._avS);
            sv.avatar.runAction(cc.sequence(cc.scaleTo(0.12, sv._avS * 1.22).easing(cc.easeOut(2)),
                                            cc.scaleTo(0.16, sv._avS).easing(cc.easeBackOut())));
            sv.turn.stopAllActions();
            sv.turn.setScale(sv._ringS);
            sv.turn.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, sv._ringS * 1.10),
                                                           cc.scaleTo(0.55, sv._ringS))));
            // 16/09 (anh chot): them cu FOCUS - mot vanh sang lan toa ra tu
            // avatar hai lan, de mat bat duoc ngay "dang den luot ai". Vanh la
            // node roi, tu huy, khong dinh gi toi cum ghe.
            if (sv._halo && sv._halo.getParent()) sv._halo.removeFromParent(true);
            var hs = sv.me ? 116 : 92;
            var halo = TonkUi.icon('ring_turn', hs, hs);
            halo.setPosition(sv.ax, sv.ay);
            halo.setOpacity(190);
            this.addChild(halo, CardTable.Z_HUD - 2);
            sv._halo = halo;
            halo.runAction(cc.sequence(
                cc.spawn(cc.scaleTo(0.5, 1.7), cc.fadeOut(0.5)),
                cc.callFunc(function () { halo.setScale(1); halo.setOpacity(190); }),
                cc.spawn(cc.scaleTo(0.5, 1.7), cc.fadeOut(0.5)),
                cc.callFunc(function () { if (sv._halo === halo) sv._halo = null; }),
                cc.removeSelf()));
        },

        /**
         * 16/09 (anh soi "pass roi ma dong ho van dem"): goi NGAY SAU khi mot
         * nuoc di duoc ghi nhan, voi dung cai khoa ma `_step` dung. Khoa doi
         * (da sang luot khac / doi pha) thi tat vanh dem luon, khong de no chay
         * tiep tren avatar cua nguoi vua di xong trong luc cho `_step`. Khoa
         * con nguyen (bot di nhieu nuoc trong mot luot) thi de dong ho chay.
         */
        _clockSync: function (key) {
            if (key !== this._clkKey) { this._clockStop(); this._clkKey = ''; }
        },

        _clockStop: function () {
            this._clk = null;
            if (!this._seat) return;
            for (var i = 0; i < this._seat.length; i++) {
                var sv = this._seat[i];
                if (!sv) continue;
                if (sv._ringS) { sv.turn.stopAllActions(); sv.turn.setScale(sv._ringS); }
                if (sv._avS) { sv.avatar.stopAllActions(); sv.avatar.setScale(sv._avS); }
                sv.clkBase.setVisible(false);
                sv.clkProg.setVisible(false);
                sv.clkNum.setVisible(false);
            }
        },

        /** Goi tu `update(dt)` cua ban. Het gio ghe 0 -> `_autoPlay()`. */
        _clockTick: function (dt) {
            var c = this._clk;
            if (!c) return;
            // 02/10 (anh chot #9): co bang / hop dang mo (LEAVE MATCH?, MENU, luat,
            // cua hang...) thi DUNG dong ho. Play test 01/10: dang mo hop LEAVE
            // MATCH? thi het gio, may tu danh mat la 2 bich cua minh. Hoi 4 lan
            // moi giay chu khong moi khung: getChildren() moi lan dung mang moi.
            c.chk = (c.chk || 0) - dt;
            if (c.chk <= 0) { c.chk = 0.25; c.held = this._tgPopupOpen(); }
            if (c.held) return;
            c.t += dt;
            c.left -= dt;
            if (c.left <= 0) {
                var seat = c.seat;
                this._clockStop();
                if (seat === 0 && this._autoPlay) this._autoPlay();
                return;
            }
            this._clockDraw(c.left / c.dur, c.left);
        },

        _clockDraw: function (f, rem) {
            var c = this._clk;
            if (!c) return;
            if (f < 0) f = 0; else if (f > 1) f = 1;
            var lo = TgKit.CLOCK_LOW, ok = TgKit.CLOCK_OK;
            var col = cc.color(Math.round(lo[0] + (ok[0] - lo[0]) * f),
                               Math.round(lo[1] + (ok[1] - lo[1]) * f),
                               Math.round(lo[2] + (ok[2] - lo[2]) * f));
            var op = 255;
            if (rem <= TgKit.CLOCK_WARN_SEC) {
                op = (Math.sin(c.t * 2 * Math.PI * TgKit.CLOCK_BLINK_HZ) > 0) ? 255 : 70;
            }
            var sv = this._seat[c.seat];
            if (!sv) return;
            sv.clkProg.setPercentage(f * 100);
            sv.clkProg.getSprite().setColor(col);
            var secs = Math.max(0, Math.ceil(rem));
            if (sv._clkSecs !== secs) { sv._clkSecs = secs; sv.clkNum.setString('' + secs); }
            sv.clkNum.setColor((op === 255) ? cc.color(255, 255, 255) : col);
        },

        /* -- dong luot giua ban ---------------------------------------- */

        /**
         * 'NORA IS THINKING...' voi NORA to mau ghe. Can `this.lineY`; hai nhan
         * tu dung lan dau. `name` rong thi chi in `rest` can giua.
         */
        _setTurnLine: function (name, rest, col, pre) {
            var self = this;
            if (!this._lbTurn) {
                // 14/09 (anh gop y): chu TRANG cho noi tren nen xanh.
                // 28/09 (anh chot): vien den deu thay cho do bong (`_tgOutlineText`).
                this._lbTurn = this._tgOutlineText('', 14, 0.5);
                this._lbTurnName = this._tgOutlineText('', 14, 0);
            }
            // 18/09 (anh chot Hearts): `pre` = doan chu dung TRUOC ten, de ten
            // mang mau ghe nam GIUA cau ('CHOOSE 3 CARDS FOR NORA - THEN PRESS
            // PASS') chu khong bat buoc dung dau. LabelTTF cat khoang trang hai
            // dau khi do be ngang nen cac doan phai chua khoang trang, khe giua
            // do `GAP` lo.
            if (!this._lbTurnPre) this._lbTurnPre = this._tgOutlineText('', 14, 0);
            var cx = this.W / 2, y = this.lineY || this.H / 2;
            rest = rest || '';
            // '...' o duoi thi cham CHAY (0 -> 3 cham, 0,35 s mot nhip); do be ngang
            // theo chuoi day du roi neo trai de cham them vao khong lam chu xe dich.
            this._lbTurn.stopAllActions();
            var dots = /\.\.\.$/.test(rest);
            var base = dots ? rest.slice(0, -3) : rest;
            this._lbTurn.setString(rest);
            var wr = this._lbTurn.getContentSize().width;
            var wn = 0;
            if (!name) {
                this._lbTurnName.setVisible(false);
            } else {
                this._lbTurnName.setVisible(true);
                this._lbTurnName.setString(name);
                this._lbTurnName.setColor(col || TgKit.seatColor(0));
                wn = this._lbTurnName.getContentSize().width;
            }
            var GAP = 5, wp = 0;
            pre = pre || '';
            if (!pre) {
                this._lbTurnPre.setVisible(false);
            } else {
                this._lbTurnPre.setVisible(true);
                this._lbTurnPre.setString(pre);
                wp = this._lbTurnPre.getContentSize().width + GAP;
            }
            if (pre && name) wn += GAP;
            var x0 = cx - (wp + wn + wr) / 2;
            this._lbTurnPre.setAnchorPoint(0, 0.5);
            this._lbTurnPre.setPosition(x0, y);
            this._lbTurnName.setAnchorPoint(0, 0.5);
            this._lbTurnName.setPosition(x0 + wp, y);
            this._lbTurn.setAnchorPoint(0, 0.5);
            this._lbTurn.setPosition(x0 + wp + wn, y);
            if (dots) {
                var n = 0, lb = this._lbTurn;
                lb.runAction(cc.repeatForever(cc.sequence(
                    cc.callFunc(function () {
                        n = (n + 1) % 4;
                        lb.setString(base + ['', '.', '..', '...'][n]);
                    }),
                    cc.delayTime(0.35))));
            }
        },

        /** Dat `node` o (x, y) roi cho nhun len xuong mai (mui ten chi cho). */
        /**
         * Nhun NGANG (mui ten tro vao avatar ghe ben): `d` > 0 la mui ten dung
         * ben PHAI avatar nen nhun sang trai, va nguoc lai.
         */
        /**
         * Toa do cua `node` quy ve HE CUA BAN (layer nay). Nhan nam trong mot
         * panel con thi `getPosition()` cua no la toa do trong panel, dung thang
         * lam dich bay la sai cho.
         */
        _tgPosIn: function (node) {
            if (!node) return null;
            var pr = node.getParent();
            if (!pr) return null;
            var w = pr.convertToWorldSpace(cc.p(node.getPositionX(), node.getPositionY()));
            return this.convertToNodeSpace(w);
        },

        /**
         * BANG THONG TIN goc trai (anh chot 16/09: ba dong chu tran khong ra
         * dang game). Khung toi bo goc, moi hang mot cap "nhan - gia tri":
         * nhan nho mau xam can TRAI, gia tri to mau sang can PHAI. Hang co
         * `full` thi chi mot dong chu can giua (vi du HEARTS BROKEN).
         *
         * Goi lai voi cung so hang thi chi cap nhat chu; doi so hang thi dung
         * bang moi. `rows` = [{ k, v, col } | { full, col }].
         */
        _tgInfoCard: function (x, yTop, w, rows, minBot) {
            var card = this._infoCard, i, n = rows.length;
            var RH = 20, PAD = 10, h = n * RH + PAD * 2;
            // Day bang khong duoc thap hon `minBot` (thuong la mep tren bang ten
            // ghe minh) - ban 6 hang cua Spades dai hon ban 5 hang cua Hearts.
            if (minBot !== undefined && yTop - h < minBot) yTop = minBot + h;
            if (!card || card.n !== n || card.w !== w) {
                if (card && card.node && card.node.getParent()) card.node.removeFromParent(true);
                var node = new cc.Node();
                this.addChild(node, 6);
                var bg = TonkUi.slice('box_dark', w, h);
                bg.setPosition(0, 0);
                node.addChild(bg, 0);
                card = { node: node, n: n, w: w, h: h, k: [], v: [], s: [] };
                for (i = 0; i < n; i++) {
                    var ry = h / 2 - PAD - RH / 2 - i * RH;
                    var kk = TonkUi.text('', 11, { color: TgKit.c(TgKit.INK2), ax: 0, font: TonkUi.FONT });
                    kk.setPosition(-w / 2 + 12, ry);
                    node.addChild(kk, 1);
                    var vv = TonkUi.text('', 15, { color: cc.color(255, 255, 255), ax: 1 });
                    vv.setPosition(w / 2 - 12, ry);
                    node.addChild(vv, 1);
                    // 19/09 (anh, Spades: "phan us, bags 2 team co vach mo ngan
                    // cach"). Vach nam TREN hang, ve san mot cai cho MOI hang
                    // roi an di - bat/tat theo co `rule` cua hang. Ve san chu
                    // khong dung mot DrawNode moi moi lan cap nhat: bang nay
                    // duoc goi lai sau tung la bai
                    // ([[drawnode-ve-lai-moi-khung-lam-crash]]).
                    var ln = new cc.DrawNode();
                    ln.drawRect(cc.p(-w / 2 + 12, ry + RH / 2 - 1),
                                cc.p(w / 2 - 12, ry + RH / 2),
                                cc.color(255, 255, 255, 30), 0, cc.color(0, 0, 0, 0));
                    ln.setVisible(false);
                    node.addChild(ln, 1);
                    card.k.push(kk);
                    card.v.push(vv);
                    card.s.push(ln);
                }
                this._infoCard = card;
            }
            card.node.setPosition(x + w / 2, yTop - h / 2);
            // 28/09 (anh chot, ca 8 game): chu moi hang can DUNG GIUA o cua no -
            // o = khoang giua mep tren / vach mo / mep duoi. Truoc day PAD (10)
            // chi cong vao hai mep nen hang DAU nam thap hon tam o 5 px, hang
            // CUOI cao hon 5 px. Hang khong co vach ngan voi hang tren thi gom
            // thanh mot o, cac dong xep deu quanh tam o. Vach van o cho cu.
            var div = [], hh = card.h, a = 0;
            for (i = 0; i < n; i++) div.push(i > 0 && !!(rows[i] && rows[i].rule));
            while (a < n) {
                var b = a;
                while (b + 1 < n && !div[b + 1]) b++;
                var top = (a === 0) ? hh / 2 : hh / 2 - PAD - a * RH;
                var bot = (b === n - 1) ? -hh / 2 : hh / 2 - PAD - (b + 1) * RH;
                var m = b - a + 1, mid = (top + bot) / 2;
                for (i = a; i <= b; i++) {
                    var cy = mid + ((m - 1) / 2 - (i - a)) * RH;
                    card.k[i].setPositionY(cy);
                    card.v[i].setPositionY(cy);
                }
                a = b + 1;
            }
            for (i = 0; i < n; i++) {
                var r = rows[i] || {};
                if (r.full !== undefined) {
                    // Mot dong duy nhat, can giua khung.
                    card.k[i].setString('');
                    card.v[i].setAnchorPoint(0.5, 0.5);
                    card.v[i].setPositionX(0);
                    card.v[i].setString('' + r.full);
                } else {
                    card.k[i].setString(r.k || '');
                    card.v[i].setAnchorPoint(1, 0.5);
                    card.v[i].setPositionX(w / 2 - 12);
                    card.v[i].setString(r.v === undefined ? '' : ('' + r.v));
                }
                card.v[i].setColor(r.col || cc.color(255, 255, 255));
                if (card.s[i]) card.s[i].setVisible(!!r.rule && i > 0);
            }
            return card;
        },

        /**
         * BANG THONG TIN cot trai cho sau ban KHONG phai trick (anh chot 21/09:
         * *"phan thong tin ben trai trong ban choi giu nguyen nhu hien tai nhung
         * dat trong slot nen den, co gach mo - tham khao spades"*). Cung khung
         * voi Hearts/Spades (`_tgInfoCard`): moi hang mot cap nhan - gia tri,
         * giua cac hang mot vach mo.
         *
         * Ban goi lan dau trong `_layout` (gia tri con rong) de bang co san cho
         * "HAND x OF y" bay ve (`_tgHandLbl` tro vao hang `handRow`), roi goi
         * lai moi `_syncInfo`. Vi tri lay tu `_infoX` / `_infoTop` / `_infoW`
         * ban tu dat trong `_layout`.
         */
        _tgInfoLeft: function (rows, handRow) {
            for (var i = 1; i < rows.length; i++) if (rows[i].rule === undefined) rows[i].rule = true;
            var card = this._tgInfoCard(this._infoX === undefined ? 10 : this._infoX,
                                        this._infoTop === undefined ? 262 : this._infoTop,
                                        this._infoW || 190, rows, this._infoBot);
            this._tgHandLbl = card.v[handRow || 0];
            return card;
        },

        /**
         * Chu CO VIEN: dung khi khong co anh title san. Ve nhan mau nen (vien)
         * o tam huong roi dat nhan mau chinh len tren - `ccui.Text` khong co
         * outline that nen phai xep chong.
         */
        _tgOutline: function (str, size, col, edge) {
            var node = new cc.Node(), i;
            var OFF = [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]];
            for (i = 0; i < OFF.length; i++) {
                var e = TonkUi.text(str, size, { color: edge || cc.color(255, 255, 255), shadow: false });
                e.setPosition(OFF[i][0], OFF[i][1]);
                node.addChild(e, 0);
            }
            var m = TonkUi.text(str, size, { color: col || cc.color(255, 214, 0), shadow: false });
            node.addChild(m, 1);
            node.w = m.getContentSize().width;
            return node;
        },

        /**
         * BANG "CHIEN THANG DAC BIET" (anh chot 16/09).
         *
         * Nhung cu thang co ten rieng - TONGITS (het sach bai tren tay), TONK
         * (tonk ngay luc chia), GIN / BIG GIN (deadwood 0) - truoc day chi la
         * mot dong chu trong bang tong ket, troi qua khong ai kip thay. Nay
         * dung han mot bang RIENG, to va ro:
         *
         *   nen den mo toan man
         *   -> bieu tuong ten game (art goc `title_*`, khong co thi chu co vien)
         *   -> avatar nguoi thang (vanh vang)
         *   -> "<TEN mau ghe> <cau mo ta>"
         *   -> cac BO BAI cua ho, tung bo tach nhau, can giua
         *   -> phao giay roi suot thoi gian bang hien
         *
         * Bang song `TgKit.SPECIAL_HOLD` giay roi tu tat va goi `cb` - van ket
         * thuc binh thuong sau do.
         *
         * `o` = { key, fallback, seat, name, line, groups }.
         *   `groups` la MANG CAC MANG id la bai (moi bo mot mang).
         */
        _tgSpecialWin: function (o, cb) {
            var self = this, W = this.W, H = this.H, cx = W / 2, i, j;
            var root = new cc.Node();
            root.setCascadeOpacityEnabled(true);
            this.addChild(root, CardTable.Z_POPUP - 1);

            var scrim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
            root.addChild(scrim, 0);
            scrim.runAction(cc.fadeTo(0.25, 242));

            // Bat len kieu "dap vao mat": nho -> qua co -> dung co.
            var pop = function (node, delay) {
                node.setScale(0.15);
                node.runAction(cc.sequence(cc.delayTime(delay),
                                           cc.scaleTo(0.26, 1.14).easing(cc.easeBackOut()),
                                           cc.scaleTo(0.10, 1)));
            };

            /* --- 1. bieu tuong ten game ------------------------------------ */
            var tw = new cc.Node();
            var title;
            if (o.key && TonkUi.IMG[o.key]) title = TonkUi.icon(o.key, Math.min(470, W - 80), 92);
            // 17/09 (BAT DUOC KHI TEST BIG GIN): `_tgOutline` nam tren `TgKit.table`
            // chu KHONG phai tren `TgKit` - goi `TgKit._tgOutline` la nem TypeError
            // ngay giua ham, bang chuc mung dung lai o moi cai nen den va game TREO.
            // Duong nay truoc gio chua ai di vao vi moi cho goi deu co `key` hop le.
            else title = self._tgOutline(o.fallback || 'WINNER', 58);
            tw.addChild(title, 0);
            tw.setPosition(cx, H - 58);
            root.addChild(tw, 4);
            pop(tw, TgKit.SPEC_T_TITLE);

            /* --- 2. avatar nguoi thang ------------------------------------- */
            var av = new cc.Node();
            var ring = TonkUi.icon('ring_turn', 132, 132);
            ring.setColor(cc.color(255, 214, 0));
            av.addChild(ring, 0);
            var face = TonkUi.avatar(o.seat, 104);
            av.addChild(face, 1);
            av.setPosition(cx, H - 172);
            root.addChild(av, 4);
            pop(av, TgKit.SPEC_T_AVA);
            ring.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.7, 1.08), cc.scaleTo(0.7, 1))));

            /* --- 3. "<TEN> <cau mo ta>" ------------------------------------ */
            var nameLb = TonkUi.text(o.name || '', 24, { color: TgKit.seatColor(o.seat), ax: 0 });
            var restLb = TonkUi.text(o.line || '', 24, { color: cc.color(255, 255, 255), ax: 0 });
            var nw = Math.round(nameLb.getContentSize().width);
            var rw2 = Math.round(restLb.getContentSize().width);
            // 16/09 (anh soi): 258 -> 274. Avatar (tam H-172, duong kinh 104) cham
            // day o H-224; chu co 24 o H-258 thi dinh chu dam vao day avatar.
            var lineY = H - 274;
            nameLb.setPosition(cx - (nw + rw2) / 2, lineY);
            restLb.setPosition(cx - (nw + rw2) / 2 + nw, lineY);
            var lw = new cc.Node();
            lw.addChild(nameLb, 0);
            lw.addChild(restLb, 0);
            root.addChild(lw, 4);
            lw.setOpacity(0);
            lw.setCascadeOpacityEnabled(true);
            lw.runAction(cc.sequence(cc.delayTime(TgKit.SPEC_T_AVA + 0.16), cc.fadeIn(0.22)));

            /* --- 4. cac bo bai --------------------------------------------- */
            var gs = o.groups || [], G = gs.length;
            var mc = (o.meldCount === undefined) ? G : o.meldCount;
            var mf = o.meldFlags || null;
            if (G) {
                // 16/09 (anh chot): TRONG mot bo cac la HOI CHOM len nhau dung nhu
                // khi cam tren tay (STEP 0,72); GIUA hai bo van tach han ra. Nho
                // the ma ti le la keo len duoc - anh muon bai TO hon.
                var STEP = 0.72, GAP = 40;
                var need = 0;
                for (i = 0; i < G; i++) need += CardSprite.W * (1 + STEP * (gs[i].length - 1));
                var band = lineY - 30 - 18;            // day duoi bang chu
                var sc = (W - 60) / Math.max(1, need + (G - 1) * GAP);
                sc = Math.min(sc, (band - 14) / CardSprite.H, 1.90);
                sc = Math.max(sc, 0.40);
                var cw = CardSprite.W * sc, chh = CardSprite.H * sc;
                var gap = GAP * sc;
                var total = need * sc + (G - 1) * gap;
                var cy = 18 + chh / 2 + (band - 18 - chh) / 2;
                var x = cx - total / 2;

                var plate = TonkUi.slice('box_dark', Math.min(W - 24, total + 52), chh + 40);
                plate.setPosition(cx, cy);
                root.addChild(plate, 3);

                // Bai hien dang UP roi XOAY LAT, lan luot TU TRAI QUA PHAI (anh
                // chot). Lat = bop be ngang ve 0, doi mat bai, roi mo ra lai.
                var k = 0;
                for (i = 0; i < G; i++) {
                    var g = gs[i];
                    for (j = 0; j < g.length; j++) {
                        (function (id, px, zi, idx, gi) {
                            var cs = new CardSprite(id, false);
                            cs.setScale(sc);
                            cs.setPosition(px, cy);
                            root.addChild(cs, 5 + zi);
                            cs.setVisible(false);
                            cs.runAction(cc.sequence(
                                cc.delayTime(TgKit.SPEC_T_CARD + idx * TgKit.SPEC_T_GAP),
                                cc.show(),
                                cc.callFunc(function () {
                                    cs.flip(true, function () {
                                        // 17/09 (anh chot): bo thi PHU MAU nhu khi
                                        // tren tay. `meldCount` = so nhom dau tien
                                        // that su la bo (Tonk dua ca tay bai vao
                                        // mot nhom - nhom do khong phu mau).
                                        //
                                        // 17/09 (anh soi bang TONK): co game can
                                        // giu DUNG THU TU tren tay - bo nam xen
                                        // giua may la le - nen khong the dua het
                                        // bo len dau. `meldFlags[gi]` cho noi
                                        // thang nhom thu gi la bo thu may (-1 =
                                        // la le), va chinh so do la chi so mau.
                                        var mi = mf ? ((mf[gi] === undefined) ? -1 : (mf[gi] | 0))
                                                    : (gi < mc ? gi : -1);
                                        if (mi >= 0) self._tint(cs, true, mi);
                                    });
                                })));
                        })(g[j], x + cw / 2 + j * STEP * cw, j, k, i);
                        k++;
                    }
                    x += CardSprite.W * sc * (1 + STEP * (g.length - 1)) + gap;
                }
            }

            /* --- 5. phao giay roi suot ca bang ----------------------------- */
            for (i = 0; i < 40; i++) {
                var cf = TonkUi.icon('fx_conf' + (1 + i % 6), 32, 32);
                cf.setPosition(cx + (Math.random() - 0.5) * W * 0.98, H + 30);
                cf.setRotation(Math.random() * 360);
                root.addChild(cf, 6);
                cf.runAction(cc.sequence(
                    cc.delayTime(Math.random() * (TgKit.SPECIAL_HOLD - 0.3)),
                    cc.spawn(cc.moveBy(1.7 + Math.random() * 0.9, (Math.random() - 0.5) * 140,
                                       -(H + 70)).easing(cc.easeSineIn()),
                             cc.rotateBy(2.4, 240 + Math.random() * 360))));
            }

            root.runAction(cc.sequence(
                cc.delayTime(TgKit.SPECIAL_HOLD),
                cc.fadeOut(0.3),
                cc.callFunc(function () {
                    root.removeFromParent(true);
                    if (cb && self.getParent()) cb();
                })));
        },

        _bobX: function (node, x, y, d) {
            d = (d < 0) ? -1 : 1;
            node.stopAllActions();
            node.setPosition(x, y);
            node.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(0.42, -d * 9, 0).easing(cc.easeSineInOut()),
                cc.moveBy(0.42, d * 9, 0).easing(cc.easeSineInOut()))));
        },

        /**
         * Bao mot su kien giua ban roi CAT no ve cho no thuoc ve (anh chot
         * 16/09, vi du HEARTS BROKEN): chu no ra giua man tren nen toi, giu mot
         * nhip, nen toi tan di TRUOC, roi rieng chu bay ve `toNode` (thuong la
         * cai nhan nho o cot trai dang ghi dung dong do) va tat.
         */
        _tgPopNote: function (txt, col, toNode) {
            var node = new cc.Node();
            node.setCascadeOpacityEnabled(true);
            var lb = TonkUi.text(txt, 26, { color: col || cc.color(255, 90, 90) });
            var bw = Math.round(lb.getContentSize().width) + 54;
            var bg = TonkUi.slice('box_dark', bw, 56);
            node.addChild(bg, 0);
            lb.setPosition(0, 1);
            node.addChild(lb, 1);
            node.setPosition(this.W / 2, this.H / 2 + 24);
            this.addChild(node, CardTable.Z_HUD - 1);
            node.setScale(0.1);
            var fly, p = this._tgPosIn(toNode);
            if (p) {
                fly = cc.spawn(cc.moveTo(0.5, p.x, p.y).easing(cc.easeSineIn()),
                               cc.scaleTo(0.5, 0.12), cc.fadeTo(0.5, 40));
            } else {
                fly = cc.spawn(cc.fadeOut(0.3), cc.scaleTo(0.3, 0.5));
            }
            node.runAction(cc.sequence(
                cc.scaleTo(0.28, 1.15).easing(cc.easeBackOut()),
                cc.scaleTo(0.12, 1),
                cc.delayTime(0.75),
                cc.callFunc(function () { bg.runAction(cc.fadeOut(0.22)); }),
                cc.delayTime(0.26),
                fly,
                cc.removeSelf()));
            return node;
        },

        _bob: function (node, x, y) {
            node.stopAllActions();
            node.setPosition(x, y);
            node.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(0.42, 0, -9).easing(cc.easeSineInOut()),
                cc.moveBy(0.42, 0, 9).easing(cc.easeSineInOut()))));
        },

        /* -- nhan ten bo duoi tay bai ---------------------------------- */

        /**
         * Dat nhan (SET / RUN) tai cac vi tri `list` = [{cx, w, text}], y = `y`.
         * Nhan lay tu be, be khong du thi tao them; nhan thua an di.
         */
        _setTags: function (list, y) {
            var i;
            if (!this._tagPool) this._tagPool = [];
            for (i = 0; i < list.length; i++) {
                var t = this._tagPool[i];
                var w = Math.max(44, Math.round(list[i].w));
                if (!t || t._w !== w) {
                    if (t) { t.removeFromParent(true); }
                    t = new cc.Node();
                    t.plate = TonkUi.slice('tag_plate', w, 20);
                    t.addChild(t.plate, 0);
                    t.lb = TonkUi.text('', 11, { color: TgKit.c(TgKit.GOLD) });
                    t.addChild(t.lb, 1);
                    t._w = w;
                    this.addChild(t, this.tagZ || 12);
                    this._tagPool[i] = t;
                }
                t.lb.setString(list[i].text);
                t.lb.setColor(list[i].color || TgKit.c(TgKit.GOLD));
                t.setPosition(list[i].cx, (list[i].y === undefined) ? y : list[i].y);
                t.setVisible(true);
            }
            for (i = list.length; i < this._tagPool.length; i++) {
                this._tagPool[i].setVisible(false);
            }
        },

        /**
         * 16/09 (anh soi): AN HET nhan bo. Sprite tay bai bi go thang (dau van
         * moi, luc chia lai) thi `_syncHand` khong chay, nhan bo cua van truoc
         * con dinh lai duoi day man hinh trong khi tren tay khong co la nao.
         */
        _clearTags: function () {
            if (!this._tagPool) return;
            for (var i = 0; i < this._tagPool.length; i++) this._tagPool[i].setVisible(false);
        },

        /** Phu mau len la thuoc bo thu `k` (TgKit.MELD_COL); `on` sai thi go. */
        /* -- TAY BAI dung chung Tonk / Tongits (sau nay Gin) ---------------
         *
         * Ba viec giong het nhau o moi game bo-bai: (1) giu thu tu nguoi choi
         * da keo xep, (2) tim cac BO LIEN NHAU trong thu tu do de to mau + dan
         * nhan, (3) keo ngang doi cho. Luat ha bo van o State cua tung game.
         */

        /**
         * Thu tu tay hien tai. Chua co thu tu tu keo thi lay `initial` (mang
         * game de xuat, vd tu xep bo); da co thi GIU, la mat thi bo, la moi noi
         * cuoi. Ghi vao this._handOrder va tra ve mang moi.
         */
        _keepHandOrder: function (hand, initial) {
            var base = this._handOrder || initial || hand;
            var keep = [], q;
            for (q = 0; q < base.length; q++) {
                if (hand.indexOf(base[q]) >= 0 && keep.indexOf(base[q]) < 0) keep.push(base[q]);
            }
            for (q = 0; q < hand.length; q++) if (keep.indexOf(hand[q]) < 0) keep.push(hand[q]);
            this._handOrder = keep;
            return keep;
        },

        /**
         * Cac bo LIEN NHAU trong `order` (tham lam, doan dai nhat truoc):
         * [{ i, len, kind:'SET'|'RUN', cards }]. La le khong nam trong bo nao.
         */
        _adjacentMelds: function (order) {
            // 18/09 (anh soi Gin "co bo ma khong hien GIN"): ban cu THAM - o moi
            // vi tri lay doan dai nhat la bo. Tay xep [10s 10h 10d][10c Jc Qc] thi
            // no an ca bon la 10 thanh SET 4 roi bo roi Jc Qc - nguoi choi thay
            // hai bo ro rang ma may bao con hai la le. Nay quy hoach dong: chon
            // cach cat cho NHIEU LA VAO BO NHAT (tay <= 14 la, re nhu khong).
            var n = order.length, memo = {}, i, len;
            var segOk = function (a, b) {
                var seg = order.slice(a, b);
                if (GinMeld.isSet(seg)) return 'SET';
                if (GinMeld.isRun(seg)) return 'RUN';
                return '';
            };
            var best = function (i) {
                if (i >= n) return { cnt: 0, list: [] };
                if (memo[i]) return memo[i];
                var r = best(i + 1);               // bo qua la i
                var top = { cnt: r.cnt, list: r.list };
                for (len = n - i; len >= 3; len--) {
                    var kind = segOk(i, i + len);
                    if (!kind) continue;
                    var q = best(i + len);
                    if (q.cnt + len > top.cnt) {
                        top = { cnt: q.cnt + len,
                                list: [{ i: i, len: len, kind: kind, cards: order.slice(i, i + len) }].concat(q.list) };
                    }
                }
                memo[i] = top;
                return top;
            };
            return best(0).list;
        },

        /**
         * Keo ngang trong hang tay = doi cho. `centers` la tam x cac o theo thu
         * tu hien tai; la `card` nhay sang o gan ngon tay nhat. Tra true neu
         * thu tu doi (game goi _syncHand lai).
         */
        _reorderHand: function (card, px, centers) {
            if (!this._handOrder) return false;
            var idx = 0, best = 1e9, i;
            for (i = 0; i < centers.length; i++) {
                var d = Math.abs(px - centers[i]);
                if (d < best) { best = d; idx = i; }
            }
            var cur = this._handOrder.indexOf(card);
            if (cur < 0 || idx === cur) return false;
            var ord = this._handOrder.slice();
            ord.splice(cur, 1);
            ord.splice(idx, 0, card);
            this._handOrder = ord;
            return true;
        },

        /**
         * Nut SORT (anh chot 11/09): giu nguyen cac BO nguoi choi dang xep (khong
         * pha - co khi ho co y de danh la ghep bo khac), tim them bo trong phan
         * la le, dua het bo sang TRAI, la le con lai xep theo `mode`: 'suit'
         * (chat roi bac) hay 'rank' (bac roi chat). Moi lan bam doi mode.
         * Tra ve thu tu moi (game gan vao _handOrder roi _syncHand).
         */
        /**
         * NHOM tay bai lai (khong dong toi thu tu cua phan la le):
         *
         *   1. giu nguyen cac BO nguoi choi dang xep - KHONG pha ra (co khi ho co
         *      y de danh la ghep bo khac),
         *   2. tim them bo MOI trong phan la le (`GinMeld.best`),
         *   3. **16/09 (anh chot)**: la le nao GHEP DUOC vao mot bo da co thi ghep
         *      luon - truoc day buoc nay khong co nen mot la 4 cua sanh hay la thu
         *      tu cua bo ba cu nam ngoai chiu diem chet. La DIEM CAO ghep truoc vi
         *      moi la ghep duoc bot dung bang diem cua no.
         *
         * Tra ve { groups: [[id...]...], loose: [id...] } - `loose` giu DUNG thu tu
         * dang nam tren tay de ben ngoai con so sanh duoc (xem `_tgSort`).
         */
        _tgGroupHand: function (order) {
            var melds = this._adjacentMelds(order), used = {}, groups = [], i, j;
            for (i = 0; i < melds.length; i++) {
                groups.push(melds[i].cards.slice());
                for (j = 0; j < melds[i].cards.length; j++) used[melds[i].cards[j]] = 1;
            }
            var rest = [];
            for (i = 0; i < order.length; i++) if (!used[order[i]]) rest.push(order[i]);
            var more = GinMeld.best(rest).melds;
            for (i = 0; i < more.length; i++) {
                groups.push(more[i].slice());
                for (j = 0; j < more[i].length; j++) used[more[i][j]] = 1;
            }
            var pend = [];
            for (i = 0; i < rest.length; i++) if (!used[rest[i]]) pend.push(rest[i]);
            // Ghep la le vao bo: la diem cao truoc. Lap lai cho toi khi khong ghep
            // duoc nua - mot sanh dai ra co the nhan tiep la ke sau.
            var val = function (c) { var r = c % 13; return (r >= 10) ? 10 : r + 1; };
            pend.sort(function (a, b) { return val(b) - val(a); });
            var moved = true;
            while (moved && pend.length) {
                moved = false;
                for (i = 0; i < pend.length && !moved; i++) {
                    for (j = 0; j < groups.length; j++) {
                        if (!GinMeld.canExtend(groups[j], pend[i])) continue;
                        groups[j].push(pend[i]);
                        pend.splice(i, 1);
                        moved = true;
                        break;
                    }
                }
            }
            var keep = {}, loose = [];
            for (i = 0; i < pend.length; i++) keep[pend[i]] = 1;
            for (i = 0; i < order.length; i++) if (keep[order[i]]) loose.push(order[i]);
            return { groups: groups, loose: loose };
        },

        /**
         * Xep rieng phan LA LE theo `mode`: 'suit' (chat roi bac) hay 'rank' (bac
         * roi chat). Tach ra ham rieng de `_tgSort` con hoi duoc "phan la le hien
         * tai DA dung kieu nay chua".
         */
        _tgSortLoose: function (loose, mode) {
            var out = loose.slice();
            // 29/09 (anh chot, 3 game rummy nhu Hearts/Spades): thu tu CHAT trai ->
            // phai la BICH, TEP, RO, CO (`TgKit.suitKey`), khong theo chi so bo bai.
            var sk = TgKit.suitKey;
            out.sort(mode === 'rank'
                ? function (a, b) { return ((a % 13) - (b % 13)) || (sk(a) - sk(b)); }
                : function (a, b) { return (sk(a) - sk(b)) || ((a % 13) - (b % 13)); });
            // 14/09 (anh chot): xep theo BAC thi trong moi nhom cung bac, la co CHAT
            // trung voi la cuoi nhom truoc dua len dau - cac la cung chat lien nhau,
            // day sap thanh nhin ra ngay.
            if (mode === 'rank' && out.length > 2) {
                var chained = [], k = 0;
                while (k < out.length) {
                    var r0 = out[k] % 13, grp = [];
                    while (k < out.length && out[k] % 13 === r0) grp.push(out[k++]);
                    if (chained.length) {
                        var ps = (chained[chained.length - 1] / 13) | 0;
                        for (var q = 0; q < grp.length; q++) {
                            if (((grp[q] / 13) | 0) === ps) { grp.unshift(grp.splice(q, 1)[0]); break; }
                        }
                    }
                    chained = chained.concat(grp);
                }
                out = chained;
            }
            return out;
        },

        /**
         * Thu tu moi cua ca tay bai: cac BO dua het sang TRAI, la le con lai xep
         * theo `mode`. (Game gan vao `_handOrder` roi `_syncHand`.)
         */
        _sortHandOrder: function (order, mode) {
            var g = this._tgGroupHand(order), out = [], i, j;
            // 15/09 (anh soi Gin): TRONG mot bo cung phai xep lai - RUN tang dan theo
            // bac (A thap: A-2-3-4, khong phai 2-3-4-A vi A dang dung cuoi tay),
            // SET theo chat. Truoc day chi giu nguyen thu tu dang nam tren tay.
            var tidy = function (cards) {
                var c = cards.slice();
                if (GinMeld.isRun(c)) c.sort(function (a, b) { return (a % 13) - (b % 13); });
                else c.sort(function (a, b) { return TgKit.suitKey(a) - TgKit.suitKey(b); });
                return c;
            };
            for (i = 0; i < g.groups.length; i++) {
                var mi = tidy(g.groups[i]);
                for (j = 0; j < mi.length; j++) out.push(mi[j]);
            }
            return out.concat(this._tgSortLoose(g.loose, mode));
        },

        /**
         * 15/09 (anh chot): FLOW CHUNG cua ca 8 game - START! -> chia bai -> CHIA
         * XONG moi hien day nut chuc nang. Goi `_tgHandLive(false)` truoc khi chia
         * va `_tgHandLive(true)` o callback chia xong.
         *
         * An het `this._btns` (bang nut cua game) cong danh sach nut roi le do ban
         * tu khai trong `_tgBtnList()` (Tonk: _btnDrop, _btnHit...). Nut SORT va
         * huy hieu diem KHONG an - chung khong phai nuoc di.
         */
        _tgHandLive: function (on) {
            this._handLive = !!on;
            var list = [], k;
            if (this._btns) for (k in this._btns) if (this._btns.hasOwnProperty(k)) list.push(this._btns[k]);
            if (this._tgBtnList) list = list.concat(this._tgBtnList() || []);
            for (k = 0; k < list.length; k++) {
                if (list[k] && list[k].setVisible) list[k].setVisible(!!on);
            }
        },

        /**
         * Bam SORT. 16/09 (anh chot): KHONG doi kieu xep vo dieu kien nua.
         *
         * Xem phan LA LE hien dang nam the nao: neu no CHUA dung kieu dang chon
         * (`_sortMode`) thi cu nay chi xep lai cho dung, GIU nguyen kieu - vi cu
         * bam truoc do vua boc them bai hay vua ha bo, tay bai lech di, nguoi choi
         * bam SORT la de "don lai" chu khong phai de doi kieu. Chi khi phan la le
         * DA dung kieu roi (bam lan hai) thi moi DOI sang kieu kia.
         */
        _tgSort: function () {
            // 29/09 (anh soi "chua chia bai ma an SORT thi bai hien lung tung"):
            // truoc khi chia (`_handLive` false: tu luc ghep tran toi callback chia
            // xong) hay dang chia (`_dealing`) thi khong xep - `_syncHand` se dung
            // tay bai moi len truoc khi hoat canh chia toi. Gin dat `_handLive` =
            // null luc HET van de SORT van xep duoc bai con tren tay.
            if (!this.state || this._dealing || this._handLive === false) return;
            var cur = this._handOrder || this.order || (this.state && this.state.hands[0]) || [];
            var mode = (this._sortMode === 'suit') ? 'suit' : 'rank';
            var g = this._tgGroupHand(cur.slice());
            if (this._tgSortLoose(g.loose, mode).join(',') === g.loose.join(',')) {
                mode = (mode === 'suit') ? 'rank' : 'suit';
            }
            this._sortMode = mode;
            this._handOrder = this._sortHandOrder(cur.slice(), mode);
            // 17/09 (anh chot, ap dung CA 8 GAME): xep lai la doi cho het, nen moi
            // la / bo dang DANG LEN phai ha xuong - khong thi la dang nhac van con
            // nhac o cho moi, nhin khong biet dang chon cai gi.
            if (this.sel !== undefined && this.sel !== null) {
                this.sel = (typeof this.sel === 'number') ? -1 : [];
            }
            this.selSet = null;
            this._suggOn = false;
            if (this._hideArrows) this._hideArrows();
            this._syncHand(TgKit.SORT_DUR);   // 14/09: khong toast (anh chot)   // la bay ve cho moi (anh chot 12/09)
            // 15/09 (anh soi Gin): xep lai LA DOI BO, nen diem / nut phai tinh lai
            // ngay - truoc day huy hieu diem giu so cu cho toi nuoc di sau.
            if (this._syncInfo) this._syncInfo();
            if (this._syncButtons) this._syncButtons();
        },

        /**
         * Phu mau la = NHUOM mat la (CardSprite.setShade), khong dan tam mau len
         * (14/09 anh chot: tam mau lech voi la). `col` (tuy chon) thay mau bo thu k.
         */
        _tint: function (sp, on, k, col) {
            if (!sp || !sp.setShade) return;
            if (on) {
                col = col || TgKit.meldColor(k || 0);
                sp.setShade(TgKit.shadeOf(col));
            } else if (sp._shade) sp.setShade(null);
        },

        /* -- hop hoi + toast + hieu ung --------------------------------- */

        /**
         * 17/09 (anh chot): TEN NGUOI CHOI + mot dong tu DAP ra giua ban, giu mot
         * nhip roi mo di (Gin Rummy goi luc knock, Tonk goi luc drop). Ten lay dung
         * mau ten o avatar de nhin la biet ai.
         *
         * `word` phai co san dau cach dau dong ('` KNOCKS`') va nguoi goi tu lo
         * so it/so nhieu - ghe minh mang ten 'YOU' nen la 'YOU DROP', khong phai
         * 'YOU DROPS'.
         */
        _tgSlam: function (seat, word, cb, opts) {
            opts = opts || {};
            var w = new cc.Node();
            w.setCascadeOpacityEnabled(true);
            this.addChild(w, 9000);
            var nm = TonkUi.text(this.names[seat] || '', 30,
                                 { color: TgKit.seatColor(seat), ax: 0 });
            var rest = TonkUi.text(word, 30, { color: cc.color(255, 255, 255), ax: 0 });
            // `cc.fadeOut` khong an tren `TonkUi.text` neu khong bat cascade opacity.
            nm.setCascadeOpacityEnabled(true);
            rest.setCascadeOpacityEnabled(true);
            var nw = Math.round(nm.getContentSize().width);
            var rw = Math.round(rest.getContentSize().width);
            nm.setPosition(-(nw + rw) / 2, 0);
            rest.setPosition(-(nw + rw) / 2 + nw, 0);
            // 18/09 (anh chot, Gin): `opts.plate` = BANG NEN TOI sau chu (nhu HEARTS
            // BROKEN) - chu dap xuong giua ban co bang thi noi han tren ni.
            // 20/09 (anh: "text user drop cung can slot nen, check them co text
            // nao bay giua man hinh cung them slot nen"). Doi thanh MAC DINH
            // thay vi phai tu khai: chu dap giua ban luc nao cung nam de len ni
            // + noc + bai thai, khong co bang thi doc kho o moi skin. Muon bo
            // thi truyen thang `plate: false`.
            if (opts.plate !== false) {
                // Ve bang DrawNode (mot lan, khong ve lai) chu khong dung anh
                // `plate` (count_bg): anh do chi toi ~40%, tren ni xanh doc ra
                // thanh mot dai xanh dam chu khong phai bang den.
                var pw = nw + rw + 52, ph = 50;
                var plate = new cc.DrawNode();
                CardTable.roundRect(plate, -pw / 2, -ph / 2 + 2, pw, ph, 12,
                                    cc.color(0, 0, 0, 175), cc.color(255, 255, 255, 46));
                w.addChild(plate, -1);
            }
            w.addChild(nm, 0);
            w.addChild(rest, 0);
            w.setPosition(this.W / 2, this.midY);
            w.setScale(0.15);
            w.runAction(cc.sequence(
                cc.scaleTo(0.22, 1.18).easing(cc.easeBackOut()),
                cc.scaleTo(0.10, 1),
                cc.delayTime(0.75),
                cc.fadeOut(0.25),
                cc.callFunc(function () {
                    if (w.getParent()) w.removeFromParent(true);
                    if (cb) cb();
                })
            ));
            return w;
        },

        /**
         * Popup chuan Tongits Go voi nut Confirm/Cancel goc.
         *
         * Chu ky PHAI trung voi `CardTable.confirmBox` - (title, sub, onYes,
         * onNo, subCol). 20/09 em tung them `subCol` vao O THU TU cua
         * CardTable roi goi xuong day, ma o thu tu cua ban nay la `onNo`:
         * mau khong toi noi (anh thay chu van xanh), va bam CANCEL la goi mot
         * object mau nhu ham. Hai ban trung chu ky thi khong bao gio lai the.
         */
        confirmBox: function (title, sub, onYes, onNo, subCol) {
            return TonkUi.confirm(this, title, sub, onYes, onNo, subCol);
        },

        /**
         * Mau chu canh bao tren than popup TRANG cua vo Tongits Go.
         * `CardTable.leaveWarnCol` doc cai nay; ban nao khong khai thi dung do
         * nhat cua nen ni toi.
         */
        WARN_COL: cc.color(198, 36, 36),

        /** Chu vang tren o nen toi, troi len roi mo dan. Vi tri `this.toastY`. */
        /** Co bang popup (z >= CardTable.Z_POPUP) nao dang mo tren layer khong. */
        _tgPopupOpen: function () {
            var ch = this.getChildren(), i;
            for (i = 0; i < ch.length; i++) {
                if (ch[i]._tgToast || !ch[i].isVisible()) continue;
                if (ch[i].getLocalZOrder() >= CardTable.Z_POPUP) return true;
            }
            return false;
        },

        _toast: function (msg, col) {
            if (this._toastNode && this._toastNode.getParent()) this._toastNode.removeFromParent(true);
            this._toastNode = null;
            var t = new cc.Node();
            t.setCascadeOpacityEnabled(true);
            var lb = new cc.LabelTTF(msg, TonkUi.FONT_TITLE, 20);
            lb.setColor(col || TgKit.c(TgKit.GOLD));   // 28/09: `col` tuy chon (coin am -> do)
            if (lb.enableShadow) lb.enableShadow(cc.color(30, 20, 10, 255), cc.size(1, -2), 0);
            var tw = lb.getContentSize().width + 44, th = 36;
            var bg = new cc.LayerColor(cc.color(0, 0, 0, 150), tw, th);
            bg.setPosition(-tw / 2, -th / 2);
            t.addChild(bg, 0);
            lb.setPosition(0, 1);
            t.addChild(lb, 1);
            // 29/09 (anh soi Tonk: bam CANCEL DROP khi het luot video, 'ONE VIDEO
            // BONUS PER MATCH' nam DUOI bang ket van -> tuong nut chet). Toast o
            // Z_HUD - 1 (9999) con bang popup o Z_POPUP (20000). Dang co bang mo
            // thi toast len TREN bang (Z_POPUP + 1) va dat sat mep tren man de
            // khong de vao chu trong bang. Ap dung ca 8 game (ban chung).
            var top = this._tgPopupOpen();
            t._tgToast = true;
            t.setPosition(this.W / 2, top ? this.H - 76
                                          : ((this.toastY === undefined) ? this.H / 2 : this.toastY));
            this.addChild(t, top ? CardTable.Z_POPUP + 1 : CardTable.Z_HUD - 1);
            this._toastNode = t;
            var self = this;
            t.runAction(cc.sequence(
                cc.spawn(cc.moveBy(2.0, 0, 44).easing(cc.easeSineOut()),
                         cc.sequence(cc.delayTime(1.2), cc.fadeOut(0.8))),
                cc.callFunc(function () { if (self._toastNode === t) self._toastNode = null; }),
                cc.removeSelf()));
        },

        /**
         * Hieu ung ket van (art goc): dai nen ngang man, tia sang xoay, chu
         * VICTORY bung ra + hoa giay + vuong mien; thua thi DEFEAT roi xuong
         * tren dai xam. Tu don sau ~2-2,6 s roi goi `cb`.
         */
        _endFx: function (win, cb) {
            var W = this.W, H = this.H, cx = W / 2, cy = H / 2 + 24, i;
            var root = new cc.Node();
            root.setCascadeOpacityEnabled(true);
            this.addChild(root, CardTable.Z_POPUP - 1);

            var scrim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
            root.addChild(scrim, 0);
            scrim.runAction(cc.fadeTo(0.3, 150));

            var bandK = win ? 'fx_band_win' : 'fx_band_lose';
            var band = TonkUi.sprite(bandK);
            band.setPosition(cx, cy);
            band.setScaleX((W + 20) / TonkUi.IMG[bandK].w);
            band.setScaleY(0.02);
            // 15/09 (anh soi lan 2): nen vang qua sang, chu VICTORY vang chim vao no.
            // Ha do sang cua dai vang xuong, va dat mot dai TOI mong sau chu.
            band.setColor(win ? cc.color(206, 150, 40) : cc.color(150, 160, 185));
            root.addChild(band, 2);   // 15/09: ruy bang TREN tia sang (tia z 1) cho khoi choi
            band.runAction(cc.scaleTo(0.3, (W + 20) / TonkUi.IMG[bandK].w, 170 / TonkUi.IMG[bandK].h)
                           .easing(cc.easeBackOut()));

            if (win) {
                // fx_rays (fangshe-gg) la NUA chum tia toa tu day len. Ghep hai
                // nua (mot lat nguoc) chung goc thi thanh chum tron, xoay quanh
                // goc do moi dung; xoay nguyen anh quanh tam anh la sai (11/09).
                var rays = new cc.Node();
                rays.setCascadeOpacityEnabled(true);
                var rA = TonkUi.sprite('fx_rays'), rB = TonkUi.sprite('fx_rays');
                rA.setAnchorPoint(0.5, 0); rB.setAnchorPoint(0.5, 0);
                rB.setScaleY(-1);
                rays.addChild(rA); rays.addChild(rB);
                rays.setPosition(cx, cy);
                rays.setScale(0.2);
                rays.setOpacity(0);
                root.addChild(rays, 1);
                // 15/09 (anh soi): tia sang mo bot (255 -> 90) cho do choi mat.
                rays.runAction(cc.sequence(cc.delayTime(0.25),
                    cc.spawn(cc.fadeTo(0.3, 90), cc.scaleTo(0.7, 0.75).easing(cc.easeBackOut()))));
                rays.runAction(cc.repeatForever(cc.rotateBy(10, 360)));
            }

            // Dai toi mong ngay sau chu: chu vang noi han tren nen vang.
            var ink = new cc.LayerColor(cc.color(0, 0, 0, 96), W + 20, 104);
            ink.setPosition(cx - (W + 20) / 2, cy - 52);
            root.addChild(ink, 3);
            var txt = TonkUi.icon(win ? 'win_text' : 'lose_text', 420, 120);
            // Chu DEFEAT co manh vo thua ben trai anh nen tam anh lech tam chu:
            // day sang phai mot chut cho can giua (anh gop y 11/09).
            txt.setPosition(win ? cx : cx + 14, win ? cy : cy + 10);
            root.addChild(txt, 4);
            if (win) {
                txt.setScale(0.1);
                txt.runAction(cc.sequence(cc.delayTime(0.3),
                                          cc.scaleTo(0.45, 1.12).easing(cc.easeBackOut()),
                                          cc.scaleTo(0.15, 1.0)));
            } else {
                txt.setPositionY(cy + 180);
                txt.setOpacity(0);
                txt.runAction(cc.sequence(cc.delayTime(0.3),
                    cc.spawn(cc.fadeIn(0.25), cc.moveTo(0.55, cx + 14, cy + 10).easing(cc.easeBackOut()))));
            }

            if (win) {
                var crown = TonkUi.icon('fx_crown', 110, 60);
                crown.setPosition(cx, cy + 92);
                crown.setScale(0);
                root.addChild(crown, 4);
                crown.runAction(cc.sequence(cc.delayTime(0.8), cc.scaleTo(0.4, 1).easing(cc.easeBackOut())));

                for (i = 0; i < 22; i++) {
                    var c = TonkUi.icon('fx_conf' + (1 + i % 6), 28, 28);
                    c.setPosition(cx + (Math.random() - 0.5) * W * 0.95, H + 30);
                    c.setRotation(Math.random() * 360);
                    root.addChild(c, 3);
                    c.runAction(cc.sequence(
                        cc.delayTime(0.7 + Math.random() * 1.2),
                        cc.spawn(cc.moveBy(1.8 + Math.random() * 0.8, (Math.random() - 0.5) * 120,
                                           -(H * 0.6 + Math.random() * H * 0.5)).easing(cc.easeSineIn()),
                                 cc.rotateBy(2.4, 240 + Math.random() * 360))));
                }
                for (i = 0; i < 6; i++) {
                    var sp = TonkUi.icon('fx_spark', 34, 34);
                    sp.setPosition(cx + (i - 2.5) * 80 + (Math.random() - 0.5) * 30, cy + (Math.random() - 0.5) * 110);
                    sp.setScale(0);
                    root.addChild(sp, 5);
                    sp.runAction(cc.sequence(cc.delayTime(0.9 + i * 0.18),
                                             cc.scaleTo(0.22, 1.2), cc.scaleTo(0.3, 0)));
                }
            }

            root.runAction(cc.sequence(
                cc.delayTime(win ? 2.6 : 2.0),
                cc.fadeOut(0.35),
                cc.callFunc(function () { root.removeFromParent(true); if (cb) cb(); })));
        },

        /**
         * BANG KET TRAN hoanh trang (anh gop y 11/09): bang chu VICTORY/DEFEAT
         * tren dinh, vuong mien + ten nha vo dich, bang xep hang theo chip (1ST
         * vang, 2ND bac, 3RD dong), dong thuong coin to, tia lap lanh, hang nut.
         *
         * o = { names, chips, won, gain, sub, buttons: [{label, skin, ad, stay, cb}] }
         * Nut tu dong bang truoc khi goi cb - tru nut `stay: true` (01/10, x2 COINS
         * cua Tonk): bang dung yen, cb(bt, shut, alive) tu quyet; `shut()` dong
         * bang, `alive()` = bang con tren man.
         * 14/09 (Hearts/Spades): `lowWins` = diem THAP xep tren; `fmt(v)` = chuoi
         * hien thay cho so chip; `noCoin` = khong ve dong xu canh so; `avKeys`
         * = avatar tung hang (mac dinh theo ghe).
         * 02/10 (play test vong 4 #H): `seat0LastOnTie` = HOA thi ghe 0 xep DUOI moi
         * ghe hoa voi no. Game nao tinh thuong / nha vo dich theo luat do (Tonk
         * `_matchRank` + `_matchWinner`, Tongits `_matchTop`, Spades hai doi cung
         * cham day) thi PHAI bat: khong bat thi bang ghi '2ND YOU' ma thuong tinh
         * hang 3, hoac MATCH CHAMPION YOU duoi chu DEFEAT (gap that Tonk 02/10:
         * YOU -250 = GAIL -250). Khong bat = hoa thi ghe nho len truoc, dung luat
         * Poker / Pusoy / Pusoy Dos / Hearts (hoa nghieng ve ghe 0).
         */
        _matchOverPanel: function (o) {
            var n = o.names.length, i, self = this;
            var rows = [];
            for (i = 0; i < n; i++) rows.push({ seat: i, chips: o.chips[i] });
            rows.sort(function (a, b) {
                return (o.lowWins ? a.chips - b.chips : b.chips - a.chips) ||
                       (o.seat0LastOnTie ? (a.seat === 0) - (b.seat === 0) : 0) ||
                       a.seat - b.seat;
            });
            var champ = rows[0].seat;

            // 16/09: chieu cao bang cong tung KHOI mot cho de soi lai:
            //   84 - vanh tren, chu VICTORY/DEFEAT de len day (banner ha xuong
            //        de khong con sat mep man hinh),
            //   76 - "MATCH CHAMPION" + ten nha vo dich (16/09 dot 6: anh keu
            //        ha them cell nen khoi nay gian tu 65 len 76),
            //   n*48 - moi nguoi mot cell (cell cao 44, cach nhau 48 - truoc
            //        day 38/42, anh keu mong qua),
            //   40 - dong '+N COINS' / dong ghi chu,
            //   68 - hang nut.
            // Ban 4 nguoi an het 460 diem tren man 500 = dung tran H - 40.
            var ph = Math.min(this.H - 40, 84 + 76 + n * 48 + 40 + 68);
            var panel = TgKit.panel(this, 620, ph);
            var px = panel.x, py = panel.y, pw = panel.w, cx = px + pw / 2;
            var node = panel.node;

            var banner = TonkUi.icon(o.won ? 'win_text' : 'lose_text', 300, 84);
            // Tam chu nam DUOI mep tren cua bang 34 diem (truoc day loi len 16
            // nen dinh chu cham mep man hinh o ban 4 nguoi).
            banner.setPosition(cx + (o.won ? 0 : 10), py + panel.h - 34);
            node.addChild(banner, 3);
            banner.setScale(0.3);
            banner.runAction(cc.scaleTo(0.4, 1).easing(cc.easeBackOut()));
            for (i = 0; i < 5; i++) {
                var sp = TonkUi.icon('fx_spark', 30, 32);
                sp.setPosition(cx + (i - 2) * 100 + (i % 2 ? 26 : -26),
                               py + panel.h - 42 + (i % 2 ? 30 : -26));
                sp.setScale(0);
                node.addChild(sp, 4);
                sp.runAction(cc.repeatForever(cc.sequence(
                    cc.delayTime(0.3 * i), cc.scaleTo(0.35, 1.1), cc.scaleTo(0.4, 0), cc.delayTime(0.8))));
            }

            var y = py + panel.h - 84;
            var head = TonkUi.text('MATCH CHAMPION', 15, { color: TgKit.c(TgKit.INK2), font: TonkUi.FONT });
            head.setPosition(cx, y);
            node.addChild(head, 2);
            var name = TonkUi.text(o.names[champ], 28, { color: TgKit.seatColor(champ) });
            name.setPosition(cx + 24, y - 24);
            node.addChild(name, 2);
            var crown = TonkUi.icon('fx_crown', 60, 34);
            crown.setPosition(cx + 24 - name.getContentSize().width / 2 - 34, y - 22);
            node.addChild(crown, 2);
            y -= 76;

            var MEDAL = [[255, 214, 0], [200, 210, 225], [214, 150, 90], [150, 160, 170]];
            var RANK = ['1ST', '2ND', '3RD', '4TH'];
            for (i = 0; i < rows.length; i++) {
                var r = rows[i], ry = y;
                var plate = TonkUi.slice('plate', pw - 40, 44);
                plate.setPosition(cx, ry);
                node.addChild(plate, 1);
                if (r.seat === champ) {
                    // Vien vang VUONG (anh chot 12/09: box_glow keo gian bi nhon hai dau).
                    var fr = new cc.DrawNode();
                    fr.drawRect(cc.p(-(pw - 40) / 2, -22), cc.p((pw - 40) / 2, 22),
                                cc.color(255, 214, 0, 40), 2, cc.color(255, 214, 0, 255));
                    fr.setPosition(cx, ry);
                    node.addChild(fr, 2);
                }
                var rk = TonkUi.text(RANK[i] || ((i + 1) + 'TH'), 18, { color: TgKit.c(MEDAL[Math.min(i, 3)]) });
                rk.setPosition(px + 54, ry);
                node.addChild(rk, 2);
                var avKey = o.avKeys ? o.avKeys[r.seat] : null;
                var av = avKey ? TonkUi.icon(avKey, 32, 32)
                               : ((r.seat === 0) ? TonkUi.icon('avatar_me', 32, 32) : TonkUi.avatar(r.seat, 32));
                av.setPosition(px + 108, ry);
                node.addChild(av, 2);
                var col = TgKit.c(r.seat === champ ? TgKit.GOLD : TgKit.INK);
                var nm = TonkUi.text(o.names[r.seat], 18, { color: col, ax: 0, font: TonkUi.FONT });
                nm.setPosition(px + 134, ry);
                node.addChild(nm, 2);
                var ch = TonkUi.text(o.fmt ? o.fmt(r.chips) : ('' + r.chips), 18, { color: col, ax: 1, font: TonkUi.FONT });
                ch.setPosition(px + pw - 40, ry);
                node.addChild(ch, 2);
                if (!o.noCoin) {
                    var ci = TonkUi.icon('coin_icon', 20, 20);
                    ci.setPosition(px + pw - 40 - ch.getContentSize().width - 14, ry);
                    node.addChild(ci, 2);
                }
                y -= 48;
            }

            // Cach cell cuoi ~18 va cach dinh nut ~24.
            y -= 8;
            if (o.gain > 0) {
                var g = TonkUi.text('+' + o.gain + ' COINS', 26, { color: TgKit.c(TgKit.GOLD) });
                g.setPosition(cx + 16, y);
                node.addChild(g, 2);
                var gi = TonkUi.icon('coin_icon', 28, 28);
                gi.setPosition(cx + 16 - g.getContentSize().width / 2 - 20, y);
                node.addChild(gi, 2);
                g.setScale(0.2);
                g.runAction(cc.sequence(cc.delayTime(0.3),
                    cc.scaleTo(0.4, 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.12, 1)));
            } else {
                var sub = TonkUi.text(o.sub || 'BETTER LUCK NEXT TIME', 15, { color: TgKit.c(TgKit.INK2), font: TonkUi.FONT });
                sub.setPosition(cx, y);
                node.addChild(sub, 2);
            }

            var bts = o.buttons || [];
            var bw = 170, gap = 14, totalW = bts.length * bw + (bts.length - 1) * gap;
            var bx = cx - totalW / 2 + bw / 2;
            // 01/10 (anh chot): x2 COINS cua Tonk khong co video thi bang phai O
            // LAI cho bam lai, nhu nut x2 cua Pusoy - truoc do bang tu dong roi
            // sang tran moi, mat luon x2. Nut `stay` vi the khong dong bang; `gone`
            // chan dong hai lan khi video ve SAU luc da bam PLAY AGAIN / LOBBY.
            var gone = false;
            var shut = function () {
                if (gone) return;
                gone = true;
                node.removeFromParent(true);
            };
            var alive = function () {
                if (gone) return false;
                // Ca ban bi go (back cung ve sanh) thi node la xac JSB.
                try { return !!node.getParent(); } catch (e) { return false; }
            };
            var mk = function (b, x0) {
                var bt = TgKit.button(self, b.label, bw, 46, function () {
                    if (gone) return;
                    if (b.stay) { if (b.cb) b.cb(bt, shut, alive); return; }
                    shut();
                    if (b.cb) b.cb();
                }, node, { skin: b.skin || 'blue', ad: !!b.ad, size: 18 });
                bt.setPosition(x0, py + 36);
                return bt;
            };
            for (i = 0; i < bts.length; i++) mk(bts[i], bx + i * (bw + gap));
            return panel;
        },

        /**
         * Dem nguoc tren nut choi tiep cua bang tong ket: 'NEXT HAND (5)' ->
         * (0) thi tu goi `go`. Action treo tren `holder` (node bang): dong bang
         * la dem nguoc chet theo. `btn` can setLabel.
         */
        /**
         * Thong bao "HAND x OF y" giua ban TRUOC khi chia (anh chot 14/09): mot
         * thanh title_bar + chu vang no ra, giu 1 s, mo di roi goi `cb`.
         */
        _tgHandIntro: function (txt, cb) {
            var self = this, W = this.W, H = this.H;
            // 16/09 (anh chot): bao HAND 1 OF n o CA VAN DAU. Truoc day co
            // `_tgJustStarted` nuot bang nay ngay sau chu START! nen nguoi choi
            // chi thay tu van 2 tro di, tuong game quen. Co van con (cac cho
            // khac doc), chi khong con chan bang nua.
            var node = new cc.Node();
            node.setPosition(W / 2, H / 2 + 30);
            node.setCascadeOpacityEnabled(true);
            this.addChild(node, CardTable.Z_HUD - 1);
            // box_dark chu khong phai title_bar: thanh xanh nhat chim vao khan
            // xanh (soi 14/09).
            var bar = TonkUi.slice('box_dark', 360, 62);
            node.addChild(bar, 0);
            var lb = TonkUi.text(txt, 30, { color: cc.color(255, 222, 60), shadowColor: cc.color(40, 30, 90) });
            lb.setPosition(0, 1);
            node.addChild(lb, 1);
            node.setScale(0.2);
            node.setOpacity(0);
            // 16/09 (anh chot): thay vi mo tai cho, bang BAY VE cai nhan nho o
            // cot trai (`this._tgHandLbl`, moi ban tu tro toi nhan cua no) -
            // mat nguoi choi duoc dan tu giua ban ve dung cho doc so van. Ban
            // nao khong khai nhan thi van mo tai cho nhu cu.
            var lbl = this._tgHandLbl, out;
            var lp = this._tgPosIn(lbl);
            if (lp) {
                out = cc.spawn(cc.moveTo(0.45, lp.x + 46, lp.y).easing(cc.easeSineIn()),
                               cc.scaleTo(0.45, 0.10), cc.fadeTo(0.45, 40));
            } else {
                out = cc.spawn(cc.fadeOut(0.22), cc.scaleTo(0.22, 0.6));
            }
            node.runAction(cc.sequence(
                cc.spawn(cc.fadeIn(0.15), cc.scaleTo(0.32, 1).easing(cc.easeBackOut())),
                cc.delayTime(1.0),
                out,
                cc.callFunc(function () { node.removeFromParent(true); if (cb) cb(); })));
        },

        /** Nhan (TonkUi.text) noi len: 0 -> 1,25 -> 1 (anh chot 14/09). */
        _tgPopIn: function (node) {
            if (!node) return;
            // 14/09 (anh soi "bang ten bot phinh to"): slice 9 mieng co scale 0,5,
            // scaleTo(1) tuyet doi la bang ten to gap doi. Nhun THEO ty le goc.
            var k = node._popK || node.getScale() || 1;
            node._popK = k;
            node.stopAllActions();
            node.setScale(0.1 * k);
            node.runAction(cc.sequence(cc.scaleTo(0.22, 1.25 * k).easing(cc.easeSineOut()),
                                       cc.scaleTo(0.14, k)));
        },

        _countdownButton: function (holder, btn, label, go) {
            // 19/09 (anh, Spades: "bang tong ket cuoi van hien lau hon 2s").
            // Rieng tung ban chu khong sua `TgKit.RESULT_AUTO_SEC` - bang cua
            // Spades co hai cot cham diem va toi 5 dong moi cot, doc lau hon
            // han bang cua bay game kia.
            var left = this._resultAutoSec || TgKit.RESULT_AUTO_SEC;
            var tick = function () {
                // 02/10 (#A): dang xem video x2 (`_tgDoubleUp` dat `_cdHold`) -> dung dem.
                if (holder._cdHold) {
                    holder.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(tick)));
                    return;
                }
                btn.setLabel(label + ' (' + left + ')');
                if (left <= 0) { go(); return; }
                left--;
                holder.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(tick)));
            };
            tick();
        }
    }
};

/**
 * 15/09: KHOI CHU GO TUNG KY TU. `segs` = [{ t, c }] (moi doan mot mau), tu duoc
 * ngat dong theo `maxW`. Tra ve cc.Node (neo giua khoi) co them:
 *   .blockW / .blockH   kich thuoc that cua khoi chu
 *   .play(speed, done)  hien tung ky tu, moi ky tu `speed` giay
 *
 * Do be ngang bang MOT ccui.Text tam (khong dat dimensions - xem
 * [[labelttf-setdimensions-khoa-be-ngang]]), roi dat san tung TU o dung cho: go
 * chu chi doi chuoi cua nhan, khong lam chu xe dich.
 */
TgKit.typeBlock = function (parent, segs, o) {
    o = o || {};
    var font = o.font || TonkUi.FONT, size = o.size || 14;
    var maxW = o.maxW || 200, lineH = o.lineH || Math.round(size * 1.5);
    var words = [], i, j, ws;
    for (i = 0; i < segs.length; i++) {
        ws = ('' + segs[i].t).split(' ');
        for (j = 0; j < ws.length; j++) {
            if (ws[j] === '') continue;
            // 15/09: chu dau cua doan sau NOI THANG vao doan truoc neu khong co dau
            // cach (vi du "{G}!" -> "TONGITS!" chu khong phai "TONGITS !").
            var pv = (i > 0) ? ('' + segs[i - 1].t) : '';
            var glue = (j === 0 && words.length > 0 &&
                        ('' + segs[i].t).charAt(0) !== ' ' && pv.charAt(pv.length - 1) !== ' ');
            words.push({ t: ws[j], c: segs[i].c, glue: glue });
        }
    }
    var probe = new ccui.Text('', font, size);
    var measure = function (str) { probe.setString(str); return probe.getContentSize().width; };
    var spaceW = Math.max(3, measure('a a') - measure('aa'));

    var lines = [[]], lw = [0], cur = 0;
    for (i = 0; i < words.length; i++) {
        var w = measure(words[i].t);
        var gap0 = (words[i].glue ? 0 : spaceW);
        var add = (lw[cur] > 0 ? gap0 : 0) + w;
        if (lw[cur] > 0 && lw[cur] + add > maxW) { lines.push([]); lw.push(0); cur++; add = w; }
        words[i].w = w;
        lines[cur].push(words[i]);
        lw[cur] += add;
    }
    var node = new cc.Node();
    node.setCascadeOpacityEnabled(true);
    var totalH = lines.length * lineH, maxLw = 0, labels = [];
    for (i = 0; i < lines.length; i++) if (lw[i] > maxLw) maxLw = lw[i];
    for (i = 0; i < lines.length; i++) {
        var x = -lw[i] / 2, y = totalH / 2 - lineH / 2 - i * lineH;
        for (j = 0; j < lines[i].length; j++) {
            var wd = lines[i][j];
            var lb = TonkUi.text(wd.t, size, { font: font, color: wd.c, ax: 0, shadow: false });
            lb.setPosition(x, y);
            lb.setString('');
            node.addChild(lb, 1);
            labels.push({ lb: lb, t: wd.t });
            x += wd.w + ((j + 1 < lines[i].length && lines[i][j + 1].glue) ? 0 : spaceW);
        }
    }
    node.blockW = maxLw;
    node.blockH = totalH;
    node.play = function (speed, done) {
        var li = 0, ci = 0, total = 0, k;
        for (k = 0; k < labels.length; k++) total += labels[k].t.length;
        if (!total) { if (done) done(); return; }
        var step = function () {
            if (li >= labels.length) return;
            ci++;
            labels[li].lb.setString(labels[li].t.slice(0, ci));
            if (ci >= labels[li].t.length) { li++; ci = 0; }
        };
        node.runAction(cc.sequence(
            cc.repeat(cc.sequence(cc.delayTime(speed || 0.035), cc.callFunc(step)), total),
            cc.callFunc(function () { if (done) done(); })));
    };
    if (parent) parent.addChild(node, o.z || 0);
    return node;
};

/* == sanh khoac vo Tongits Go ============================================ */

/**
 * CardLobby + ghi de HINH: nen, thanh tren, nhan vat, the SETUP, nut, thanh
 * duoi, bang phu, hop roi game. Bo cuc (`_layout`), luong cham (`_initInput`),
 * dong bo (`_sync`) van cua CardLobby - moi ham ghi de dung DUNG cac truong lop
 * nen doc (`_coinTag`, `_lbChips`, `_sumRect`, `_btPlay`, `_btDaily`,
 * `L.chipSlot`, `L.sumW`), khong hon khong kem. Game con chi khai `setup()`.
 */
var TgLobby = CardLobby.extend({

    ctor: function (scene) {
        // 15/09 (anh chot): NPC chi chao o lan vao sanh DAU TIEN cua scene (tu
        // menu ngoai vao). Tu ban choi quay ra la sanh thu 2, 3... -> im, khoi spam.
        if (scene) {
            scene._tgLobbyN = (scene._tgLobbyN | 0) + 1;
            this._greetOk = (scene._tgLobbyN === 1);
        } else this._greetOk = true;
        this._super(scene);     // CardLobby doc `scene` (thieu la PLAY nem loi - soi 14/09)
        // 14/09 (anh chot): moi thu bay tu bon canh vao; NPC nhun nhe; popup DAILY
        // tu bat khi chua diem danh.
        this._entrance();
        return true;
    },

    _buildFelt: function () {
        TonkUi.lobbyArt(this.cfg.game);   // 14/09: nen + NPC rieng tung game (res/Lobby/<Game>)
        TonkUi.preload();
        this.addChild(TonkUi.cover('lobby_bg', this.W, this.H), 0);
    },

    /**
     * Hoat canh vao sanh: node o dai tren tu TREN xuong, thanh duoi tu DUOI len,
     * cot nut (x >= colX) tu PHAI, con lai (NPC) tu TRAI. Nen (z 0) dung yen.
     * Chan cham 0,6 s cho khoi bam trung nut dang bay.
     */
    _entrance: function () {
        var L = this.L, W = this.W, H = this.H, self = this;
        var kids = this.getChildren(), i, n = 0;
        var coinNode = this._coinTag ? this._coinTag.node : null;
        for (i = 0; i < kids.length; i++) {
            var c = kids[i];
            if (c.getLocalZOrder() <= 0) continue;
            var x = c.getPositionX(), y = c.getPositionY();
            var dx = 0, dy = 0;
            if (c === coinNode || (x === 0 && y === 0) || y >= H - L.topH) dy = 90;
            else if (y < L.barY + L.barH + 4) dy = -120;
            else if (x >= L.colX - 20) dx = W * 0.55;
            else dx = -W * 0.55;
            c.setPosition(x + dx, y + dy);
            c.runAction(cc.sequence(
                cc.delayTime(0.04 * (n % 4)),
                cc.moveTo(0.45, x, y).easing(cc.easeBackOut())));
            n++;
        }
        this._busy = true;
        this.scheduleOnce(function () { self._busy = false; }, 0.62);
    },

    /**
     * Thanh duoi cao 78 thay vi 62: ba icon co chu nuong san cong mot dong
     * trang thai duoi icon DAILY - 62 diem la hai dong chu de nhau.
     */
    _layout: function () {
        this._super();
        var L = this.L;
        L.barH = 88;    // 14/09: ba nut to hon
        // 14/09 (anh chot): ca cot nut (PLAY / nut phu / the SETUP) dich sang TRAI
        // them 44 diem; o nhan vat rong ra theo.
        L.colX -= 44;
        // 15/09 (anh chot): nut PLAY CAO hon (92 -> 124) cho hop pill xanh
        // (378x137, ti le 2,76) va du cho hai dong chu. Dung lai ca cot o day vi
        // CardLobby tinh no voi barH 62, con sanh nay barH 88.
        // 15/09: nut PLAY doi sang pill vang 380x163 - cao them cho gan ti le goc.
        L.playH = L.wide ? 140 : 122;
        // 18/09 lan 2: the duoi PLAY gio la thanh keo muc cuoc - hai hang + mot
        // hang so duoi moc (lan 3) - cao 78.
        L.sumH = 78;
        var midBot = L.barY + L.barH + 10, midTop = this.H - L.topH - 8;
        var stackH = L.playH + 14 + L.sumH + (L.second ? L.secH + 12 : 0);
        var stackTop = L.wide ? Math.round(midBot + (midTop - midBot + stackH) / 2)
                              : (midBot + stackH + 14);
        if (stackTop > midTop) stackTop = midTop;
        var sy = stackTop;
        L.playY = sy - L.playH; sy = L.playY - 14;
        if (L.second) { L.secY = sy - L.secH; sy = L.secY - 12; }
        L.sumY = sy - L.sumH;
        L.npcW = L.wide ? (L.colX - 16 - L.pad) : L.npcW;
        L.npcCx = L.npcX + L.npcW / 2;
        L.npcY = L.barY + L.barH + 10;
        L.npcH = Math.max(80, (this.H - L.topH - 8) - L.npcY);
        L.npcCy = L.npcY + L.npcH / 2;
    },

    /** Nen la anh, khong theo ni mua trong tu do. The SETUP cung la anh. */
    repaintFelt: function () {},
    _paintSummary: function () {},

    /**
     * 18/09 (anh chot): 8 game bai ngang KHONG con the SETUP.
     *
     * Do kho da do may tu chon (`CardProfile.autoLevel`), so nguoi choi da ghim
     * cung, nen thu duy nhat con lai de nguoi choi chinh la MUC CUOC - va no
     * dang mot thanh keo ngay duoi nut PLAY thi doc nhanh hon mot bang phu.
     * Sanh nao khai `cfg.stake` thi co thanh; khong khai thi cho do de trong.
     */
    _noSetup: true,

    /**
     * Thanh keo MUC CUOC: mang toi vien vang + ruot cam (art cua ban goc:
     * `progress_box_Light` / `progress_chengse`), cac MOC la cham tron tren
     * mang, tay cam la DONG XU - cuoc thi phai nhin ra tien ngay.
     *
     * Keo hay cham thang vao mang deu duoc; ca hai deu bat ve moc gan nhat.
     */
    _buildStakeBar: function () {
        var self = this, L = this.L, st = this.cfg.stake;
        var x = L.colX, w = L.colW, n = st.choices.length;

        var BH = 24, IN = 14, PAD = IN + 18;
        var by = L.sumY + 34;                  // tam mang (hang giua cua the)
        var tx = x + IN, tw = w - IN * 2;      // mang thut vao trong the
        var x0 = x + PAD, x1 = x + w - PAD;    // tam moc dau / moc cuoi
        this._stBar = { x0: x0, x1: x1, y: by, n: n, tx: tx };

        var track = TonkUi.slice('slider_track', tw, BH);
        track.setPosition(tx + tw / 2, by);
        this.addChild(track, 3);

        // MOT DrawNode cho ca ruot lan cac moc, ve lai CHI KHI doi moc (khong
        // bao gio ve moi khung - memory drawnode-ve-lai-moi-khung-lam-crash).
        this._stDots = new cc.DrawNode();
        this.addChild(this._stDots, 4);

        this._stKnob = TonkUi.icon('coin_icon', 30, 30);
        this.addChild(this._stKnob, 6);

        // 18/09 lan 3: SO duoi moi moc - nguoi choi thay ngay thang co nhung muc
        // nao va dang dung o dau. Moc dang chon to mau xanh o `_syncStake`.
        this._stTicks = [];
        var step = (n > 1) ? (x1 - x0) / (n - 1) : 0;
        for (var k = 0; k < n; k++) {
            var t = new ccui.Text('' + st.choices[k], this._uiFont, 11);
            t.setAnchorPoint(0.5, 0.5);
            t.setPosition(x0 + step * k, L.sumY + 12);
            this.addChild(t, 3);
            this._stTicks.push(t);
        }

        this._drags.push({
            rect: cc.rect(x, L.sumY - 4, w, by + 22 - (L.sumY - 4)),
            moved: function (p) { self._stakePick(p.x); }
        });
        this._syncStake();
    },

    /** Cham / keo toi `px` -> chon moc gan nhat, luu ngay. */
    _stakePick: function (px) {
        var b = this._stBar, st = this.cfg.stake;
        if (!b) return;
        var t = (px - b.x0) / Math.max(1, b.x1 - b.x0);
        var i = Math.round(t * (b.n - 1));
        if (i < 0) i = 0;
        if (i > b.n - 1) i = b.n - 1;
        if (i === st.get()) return;
        st.set(i);
        this._syncStake();
        this._sync();
    },

    /** Chu cua nhan theo moc `i`: game khai `text(i)` thi dung, khong thi lay label. */
    _stakeText: function (i) {
        var st = this.cfg.stake;
        return st.text ? st.text(i) : st.label;
    },

    /** Ve lai thanh theo moc dang chon. */
    _syncStake: function () {
        var b = this._stBar, st = this.cfg.stake;
        if (!b) return;
        var i = st.get(), n = b.n, k;
        if (i < 0) i = 0;
        if (i > n - 1) i = n - 1;
        var step = (n > 1) ? (b.x1 - b.x0) / (n - 1) : 0;
        var cx = b.x0 + step * i;

        this._stDots.clear();
        // Ruot cam (sac cua `progress_chengse` ben ban goc) chay tu mep trong
        // cua mang toi DUNG tam dong xu: dong xu rong 30 nen dau phai luon nam
        // duoi no, khong lo ra (anh soi 18/09 lan 2); o moc dau ruot chi dai
        // ~10 diem va cung khuat sau dong xu.
        // O moc dau KHONG ve ruot: mot pill 12 diem voi ban kinh 7 ve ra meo va
        // lo mot vet cam ben trai dong xu (anh soi 18/09 lan 3).
        // Long toi cua `slider_track` (151x48) chay tu x 10..141, y 9..37 - o ti
        // le 0,5 la thut 5 diem hai ben, cao 14,5 giua. Ruot phu DU long: bat dau
        // tx + 5, cao 16 (de len vien vang nua diem cho khoi lo mot soi den tren
        // duoi - anh soi 18/09 lan 4).
        var fx = b.tx + 5;
        if (i > 0) {
            CardTable.roundRect(this._stDots, fx, b.y - 8, cx - fx, 16, 8,
                                cc.color(247, 168, 30, 255), cc.color(247, 168, 30, 255));
        }
        for (k = 0; k < n; k++) {
            var dx = b.x0 + step * k;
            var on = (k <= i);
            this._stDots.drawDot(cc.p(dx, b.y), on ? 3.5 : 3.5,
                                 on ? cc.color(255, 246, 210, 255) : cc.color(255, 255, 255, 140));
        }
        this._stKnob.setPosition(cx, b.y);
        if (this._stLab) this._stLab.setString(this._stakeText(i));
        if (this._stTicks) {
            for (k = 0; k < this._stTicks.length; k++) {
                this._stTicks[k].setColor(k === i ? cc.color(40, 110, 220) : cc.color(150, 156, 172));
            }
        }
    },

    _buildTopBar: function () {
        var W = this.W, H = this.H, L = this.L, cy = H - L.topH / 2;

        // 15/09 (anh chot lan 4): nut back va o vi TO hon (44 -> 60, 30 -> 40).
        // 11/12 (anh): app mot game iOS -> khong ve nut back (o cham cua CardLobby._initInput cung bo theo _canLeave)
        if (this._canLeave()) {
            var back = TonkUi.icon('back', 60, 60);
            back.setPosition(40, cy);
            this.addChild(back, 2);
        }

        // 14/09 (anh chot lai): KHONG con title / ruy bang o dai tren - ten game
        // nam trong nut PLAY (hai dong hai mau, _buildPlay). cfg.titleImg/titleSlot
        // giu trong config nhung khong dung.

        // Khong co dau + (anh gop y 11/09): mua coin di qua tab Store o thanh duoi.
        this._coinTag = TonkUi.coinTag(this, W - 14, cy, 40, 2);
        this._coinXY = { x: W - 70, y: cy };      // dich cua xu bay (_flyCoins)
    },

    _coinSprite: function (sz) { return TonkUi.icon('coin_icon', sz, sz); },
    _coinTarget: function () { return this._coinXY || { x: this.W - 60, y: this.H - 30 }; },

    _buildNpc: function () {
        var L = this.L, self = this;
        CardAssets.preload();
        // Anh nhan vat bi cat ngang ong quan: dat chan KHIT mep tren thanh
        // duoi, khong chua khe ho (anh gop y 11/09).
        // 15/09 (anh chot): to them 15% va NEO DINH DAU (anchor 0,1) ngay duoi dai
        // tren - phan thua tut xuong DUOI mep man, nen doan cat ngang ong quan
        // khong con nhin thay. Chieu cao khung = khung cu x 1,15.
        var top = this.H - L.topH + 12;
        var boxH = top - (L.barY + L.barH - 78);
        var npc = TonkUi.icon('npc', L.npcW * 1.02 * 1.15, boxH * 1.15);
        npc.setAnchorPoint(0.5, 1);
        npc.setPosition(L.npcCx - 10, top);
        // z 1 = cung tang thanh duoi nhung them TRUOC -> nam DUOI thanh duoi
        // (anh chot 14/09). Nhun nhe (tho) + lac 1 do: hai RepeatForever ngoai cung.
        this.addChild(npc, 1);
        var k = npc.getScale();
        npc.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(1.7, k * 1.008, k * 1.022).easing(cc.easeSineInOut()),
            cc.scaleTo(1.7, k, k).easing(cc.easeSineInOut()))));
        npc.runAction(cc.repeatForever(cc.sequence(
            cc.rotateTo(2.3, 1.2).easing(cc.easeSineInOut()),
            cc.rotateTo(2.3, -1.2).easing(cc.easeSineInOut()))));
        this._npc = npc;
        // 15/09 (anh chot): vao sanh thi NPC noi mot cau (bong bong chat, go tung chu)
        // - chi lan dau vao tu menu ngoai (`_greetOk`, xem ctor).
        if (this._greetOk) this.scheduleOnce(function () { self._npcGreet(); }, 0.85);
    },

    /**
     * 15/09 (anh chot): NPC chao khi vao sanh. Lan DAU vao game do thi cau "moi
     * den", cac lan sau la cau "quay lai" (co nho trong ho so: data().tgSeen).
     * Moi cau HAI mệnh de, ten game in DO, chu hien ra tung ky tu.
     *
     * Font cua bo nay khong co glyph co dau (xem docs/GAMES/Tonk.md) nen moi cau
     * deu la ASCII hoa.
     */
    _npcGreet: function () {
        if (!this.getParent() || this._greet) return;
        var self = this, L = this.L, W = this.W, H = this.H;
        var game = (this.cfg.title || 'THE TABLE').toUpperCase();
        var key = this.cfg.game || 'tg';
        var d = CardProfile.data();
        if (!d.tgSeen) d.tgSeen = {};
        var first = !d.tgSeen[key];
        if (first) { d.tgSeen[key] = 1; CardProfile.touch(); CardProfile.flush(); }
        var list = first ? TgLobby.GREET_FIRST : TgLobby.GREET_BACK;
        var txt = list[Math.floor(Math.random() * list.length)];

        // Tach {G} -> doan chu thuong + ten game mau do.
        var segs = [], parts = txt.split('{G}'), i;
        for (i = 0; i < parts.length; i++) {
            if (parts[i]) segs.push({ t: parts[i], c: cc.color(46, 50, 66) });
            if (i < parts.length - 1) segs.push({ t: game, c: cc.color(214, 40, 52) });
        }

        // 15/09 (anh chot lai): bong bong DAI, nam NGAY TREN nut PLAY - khong che
        // nut, cung khong de len mat NPC. Duoi (mep trai sau khi lat) chi ve NPC.
        // 15/09 (anh soi lan 2 "hien be qua"): to len 340 -> 430, chu 13 -> 16.
        var BW = 430;
        var blk = TgKit.typeBlock(null, segs, { size: 16, maxW: BW - 60, font: TonkUi.FONT });
        var BH = Math.max(86, Math.round(blk.blockH) + 34);
        var holder = new cc.Node();
        holder.setCascadeOpacityEnabled(true);
        // 16/09 (anh soi "box chat de vao khu coin"): keo HAN ve phia NPC - lui
        // them 80 diem nua va chan phai o W - 40 - BW/2, nen mep phai bong bong
        // dung o ~W - 170, con han 170 diem trong cho vi coin o goc phai.
        var cx = Math.min(L.colX + L.colW / 2 - 150, W - 40 - BW / 2);
        if (cx - BW / 2 < 10) cx = BW / 2 + 10;
        // 16/09 (anh soi lan 2 "dang de len nut play"): DAY LEN CAO. Cot nut duoc
        // can giua khoang giua nen tren dinh nut PLAY chi con ~60 diem - bong bong
        // cao 86 nhet vao do la de len nut. Gio menh lenh la: DAY BONG BONG cua
        // no nam TREN dinh nut PLAY (cong 10 diem ho), va cho phep dau bong bong
        // an len dai tieu de (dai do trong, chi co nut back trai va vi coin phai -
        // ca hai deu ngoai be ngang bong bong), chi chan o mep man.
        var cy = L.playY + L.playH + 10 + BH / 2;
        var top = H - 8;
        if (cy + BH / 2 > top) cy = top - BH / 2;
        holder.setPosition(cx, cy);
        // 15/09 (anh chot): luc box chat hien thi NEN TOI di mot chut cho mat do
        // vao cau thoai. Mang mau khong bat cham nen nut PLAY van bam duoc.
        // 15/09 (anh chot lan 4): CHI nen toi - z 0 (them sau anh nen nen nam
        // tren nen), NPC (z 1) va cac nut (z 2-3) van sang nguyen.
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), W, H);
        dim.setPosition(0, 0);
        this.addChild(dim, 0);
        dim.runAction(cc.fadeTo(0.25, TgLobby.GREET_DIM));
        this._greetDim = dim;
        this.addChild(holder, 6);
        var a = TonkUi.IMG.chat_bubble;
        var bub = TonkUi.sprite('chat_bubble');
        bub.setScale(-BW / a.w, BH / a.h);   // am = lat ngang: duoi sang ben TRAI (ve NPC)
        holder.addChild(bub, 0);
        blk.setPosition(6, 0);
        holder.addChild(blk, 1);
        this._greet = holder;

        holder.setScale(0.2);
        holder.runAction(cc.sequence(
            cc.scaleTo(0.22, 1.06).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
            cc.callFunc(function () {
                blk.play(TgLobby.GREET_CPS, function () {
                    holder.runAction(cc.sequence(cc.delayTime(TgLobby.GREET_HOLD),
                        cc.spawn(cc.fadeOut(0.3), cc.scaleTo(0.3, 0.86)),
                        cc.callFunc(function () { self._greet = null; }),
                        cc.removeSelf()));
                    dim.runAction(cc.sequence(cc.delayTime(TgLobby.GREET_HOLD),
                        cc.fadeTo(0.3, 0),
                        cc.callFunc(function () { self._greetDim = null; }),
                        cc.removeSelf()));
                });
            })));
    },

    /**
     * 18/09 (anh chot): KHONG con the SETUP - do kho da do may tu chon
     * (`CardProfile.autoLevel`), so nguoi choi da ghim cung, nen thu duy nhat
     * con lai de chinh la MUC CUOC, va no dang mot thanh keo ngay duoi nut PLAY
     * thi doc nhanh hon mot bang phu.
     *
     * Dong tom tat van o lai (bo cai vo the trang): day la cho DUY NHAT in ra
     * so nguoi choi / muc cuoc / moc ket thuc tran.
     */
    _buildSummary: function () {
        var L = this.L, x = L.colX, st = this.cfg.stake;
        L.sumW = L.colW;
        // `_sumRect` van phai ton tai (CardLobby._initInput doc no) nhung de
        // RONG BANG 0: cho nay khong con o cham nao nua.
        this._sumRect = cc.rect(0, 0, 0, 0);

        // 18/09 lan 2 (anh soi "chu va thanh chim vao nen"): THE TRANG nhu the
        // SETUP cu - tren ni ban, mang toi + ruot cam + chu can mot nen sang de
        // noi len; dung tren nen trang thi ba thu do deu tuong phan manh.
        var card = TonkUi.slice('card_white', L.sumW, L.sumH);
        card.setPosition(x + L.sumW / 2, L.sumY + L.sumH / 2);
        this.addChild(card, 2);

        var top = L.sumY + L.sumH - 15;        // hang tren: nhan + dong tom tat
        var labW = 0;
        if (st) {
            // 18/09 lan 3 (anh soi "khong biet moc gia tri la bao nhieu"): nhan
            // noi thang GIA TRI dang chon ("ANTE 50 COINS PER HAND"), doi theo
            // moi lan keo (`_syncStake`). Do be ngang bang chuoi DAI NHAT de dong
            // tom tat ben phai khong bao gio de len no.
            var lab = TonkUi.text('', 11, { color: cc.color(40, 110, 220), ax: 0, shadow: false });
            lab.setPosition(x + 16, top);
            this.addChild(lab, 3);
            this._stLab = lab;
            for (var q = 0; q < st.choices.length; q++) {
                lab.setString(this._stakeText(q));
                labW = Math.max(labW, lab.getContentSize().width);
            }
        }

        // Dong tom tat GIU LAI (so nguoi choi / moc ket thuc / muc cuoc), can
        // PHAI, tu co chu lai cho vua phan con lai cua hang (CardLobby._sync).
        L.chipSlot = L.sumW - 32 - (labW ? labW + 14 : 0);
        this._lbChips = new ccui.Text('', this._uiFont, 13);
        this._lbChips.setAnchorPoint(1, 0.5);
        this._lbChips.setPosition(x + L.sumW - 16, top);
        this._lbChips.setColor(cc.color(40, 50, 80));
        this.addChild(this._lbChips, 3);

        if (st) this._buildStakeBar();
    },

    _buildPlay: function () {
        var L = this.L, self = this;
        // 15/09 (anh chot lan 4): chu tren nut PLAY la ART ve san (Luckiest Guy,
        // tools/make_tg_lobby_art.py): PLAY/CONTINUE do vien trang + ten game tim
        // vien trang, ghep theo dung ti le anh (TgLobby.playArt). Het chu Paytone.
        this._btPlay = this._mkBtn({
            x: L.colX, y: L.playY, w: L.colW, h: L.playH, z: 3,
            label: '', skin: 'playBig',
            sub: this.cfg.playSub ? this.cfg.playSub() : undefined,
            cb: function () { self._play(L.resume); }
        });
        TgLobby.playArt(this._btPlay, L.resume ? 'cont_word' : 'play_word', 'name_' + (this.cfg.game || ''), L.colW, L.playH);
        if (!L.second) return;
        var sec = L.second;
        this._btNew = this._mkBtn({
            x: L.colX, y: L.secY, w: L.colW, h: L.secH, z: 3,
            label: sec.label, size: 19, skin: 'second',
            cb: function () { if (sec.cb) { sec.cb(); return; } self._play(false); }
        });
    },

    /** Ba cua DAILY / SHOP / STATS la ba ICON cua sanh Tongits Go. */
    _buildBottomBar: function () {
        var L = this.L, self = this;

        var bar = TonkUi.slice('box_dark', L.barW, L.barH);
        bar.setPosition(L.barX + L.barW / 2, L.barY + L.barH / 2);
        this.addChild(bar, 1);

        // 15/09 (anh chot lan 4): NAM cua - DAILY REWARDS / FREE COINS (video) /
        // MISSIONS / SHOP / PROFILES. Icon KHONG chu nuong san, chu rieng ben duoi.
        // Video sanh tach khoi DAILY vi la tinh nang rieng (anh chot).
        //
        // 18/09 (anh chot): them cua thu SAU - GAME RULES. Luat cua tung game
        // truoc day chi doc duoc SAU khi da vao ban (MENU > GAME RULES); nguoi
        // moi can doc TRUOC khi bam PLAY.
        var inner = L.barW - 16;
        var slot  = inner / 6;
        var bw    = Math.round(Math.min(slot - 8, 176));
        var bh    = L.barH - 4;
        var by    = L.barY + 2;
        function slotX(i) {
            return Math.round(L.barX + 8 + slot * (i + 0.5) - bw / 2);
        }
        var door = function (i, icon, sub, iconH, cb, offCb) {
            return self._mkBtn({
                x: slotX(i), y: by, w: bw, h: bh, z: 3,
                icon: icon, label: '', sub: sub,
                iconH: iconH, iconDy: 11, subSize: 14, subDy: -28,
                cb: cb, offCb: offCb
            });
        };
        this._btDaily = door(0, 'icon_daily',    'DAILY REWARDS', bh - 40, function () { self._tapDaily(); });
        // 01/10: FREE COINS het luot thi xam nhung VAN nghe cham. Truoc do nut tat
        // nuot cham im lang, cau BACK TOMORROW cua _tapVideo khong bao gio hien.
        var tapVideo = function () { self._tapVideo(); };
        this._btVideo = door(1, 'icon_video',    'FREE COINS',    bh - 38, tapVideo, tapVideo);
        this._btMiss  = door(2, 'icon_missions', 'MISSIONS',      bh - 44, function () { self._openMissions(); });
        door(3, 'icon_rules',   'GAME RULES', bh - 40, function () { self._openRules(); });
        // 18/09 (anh chot): SHOP dung CUOI cung, PROFILES len truoc no.
        door(4, 'icon_profile', 'PROFILES', bh - 38, function () { self._openStats(); });
        door(5, 'icon_shop',    'SHOP',     bh - 40, function () { self.openShop(); });

        // Cham do nhap nhay: DAILY chua diem danh / MISSIONS co nhiem vu du dieu
        // kien / FREE COINS con luot. Tich xanh khi DAILY da nhan hom nay.
        var mkDot = function (bt) {
            var d = TonkUi.icon('red_dot', 18, 18);
            d.setPosition(bt.cx + 22, bt.cy + 30);
            self.addChild(d, 4);
            d.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 70), cc.fadeTo(0.9, 255))));
            return d;
        };
        this._dailyDot = mkDot(this._btDaily);
        this._videoDot = mkDot(this._btVideo);
        this._missDot  = mkDot(this._btMiss);
        this._dailyTick = TonkUi.icon('tick_daily', 30, 27);   // 15/09: anh doi tick
        this._dailyTick.setPosition(this._btDaily.cx + 22, this._btDaily.cy + 30);
        this.addChild(this._dailyTick, 4);
    },

    /**
     * Bang luat NGAY TU SANH (18/09, anh chot). Cac trang luat von duoc ban choi
     * dung nen (`this.rulesPages`), ma hai ban Pusoy / Pusoy Dos con doi so theo
     * muc cuoc cua ban - vi the tung sanh tu khai `cfg.rulesPages()` roi day
     * nguyen bang ve cua ban choi (`TgKit.table._tgRulesPages`), khong ve lai.
     */
    _openRules: function () {
        if (this._busy) return;
        var pages = this.cfg.rulesPages ? this.cfg.rulesPages() : null;
        if (!pages || !pages.length) { this.toast('NO RULES FOR THIS GAME'); return; }
        this.rulesPages = pages;
        return TgKit.table._tgRulesPages.call(this);
    },

    /**
     * KHONG goi _super: CardLobby gop diem danh + video vao MOT nut DAILY, sanh
     * nay tach lam hai cua (15/09, anh chot lan 4).
     */
    _syncDaily: function () {
        var bd = this._btDaily, bv = this._btVideo;
        if (!bd || !bv) return;
        var can = CardProfile.canCheckin();
        bd.setDot(false);
        bd.setHot(can);
        bd.setSub(can ? 'DAILY REWARDS' : 'CLAIMED TODAY');
        var left = CardLobby.AD_MAX_DAY - this._adUsedToday();
        bv.setDot(false);
        bv.setEnabled(left > 0);
        bv.setHot(left > 0);
        bv.setSub(left > 0 ? 'FREE COINS  x' + left : 'BACK TOMORROW');
        if (this._dailyDot) this._dailyDot.setVisible(can);
        if (this._dailyTick) this._dailyTick.setVisible(!can);
        if (this._videoDot) this._videoDot.setVisible(left > 0);
        if (this._missDot) this._missDot.setVisible(CardProfile.missionsClaimable() > 0);
    },

    /**
     * 15/09 (anh chot): moi thong bao o sanh dung CHUNG mot kieu - chu vang tren
     * nen toi, bay giua man (nhu trong ban) - thay cho chu tran cua CardLobby.
     */
    toast: function (msg) { TgKit.table._toast.call(this, msg); },

    /**
     * 01/10: `_toast` (tu 29/09) hoi `this._tgPopupOpen()` de noi len TREN bang
     * dang mo, ma ham do chi tron vao BAN (TgKit.mix) - sanh muon `_toast` qua
     * call() nen moi toast o sanh nem TypeError: nhan DAILY / FREE COINS / CLAIM
     * nhiem vu van duoc coin nhung xu khong bay, sanh khong `_sync`; NO VIDEO
     * RIGHT NOW, BACK TOMORROW cung khong hien. Muon luon ham do cho sanh.
     */
    _tgPopupOpen: function () { return TgKit.table._tgPopupOpen.call(this); },

    /** DAILY REWARDS: mo popup 7 the ngay; da nhan roi thi bao. */
    _tapDaily: function () {
        if (CardProfile.canCheckin()) { this._dailyPopup(); return; }
        this.toast('ALREADY CLAIMED - BACK TOMORROW');
    },

    /** FREE COINS: video sanh, +CardLobby.AD_REWARD, toi da AD_MAX_DAY luot/ngay/game. */
    _tapVideo: function () {
        var self = this;
        if (this._adUsedToday() >= CardLobby.AD_MAX_DAY) { this.toast('BACK TOMORROW'); return; }
        CardAds.reward('card_lobby', function (ok) {
            if (!ok) { self.toast('NO VIDEO RIGHT NOW'); return; }
            CardProfile.addCoins(CardLobby.AD_REWARD);
            self._noteAdUsed();
            CardProfile.flush();
            self.toast('+' + CardLobby.AD_REWARD + ' COINS');
            var b = self._btVideo;
            self._flyCoins(b ? b.cx : self.W / 2, b ? b.cy : self.H / 2, 6, function () { self._sync(); });
        });
    },

    /**
     * Popup NHIEM VU (15/09): ba nhiem vu cheo game trong ngay, tien do, nut
     * CLAIM. Thuong vao vi cua SANH NAY - do la ly do nhiem vu chung ma van
     * doc duoc trong the gioi "moi game mot vi": nguoi choi chon nhan o dau.
     */
    _openMissions: function () {
        var self = this, W = this.W, i;
        if (this._missPop) return;
        var p = TonkUi.popup(this, 640);
        this._missPop = p;
        // Dai xanh tren: ten + mot dong giai thich. Than trang: 3 hang nhiem vu,
        // chu MAU TOI (15/09 anh soi: chu trang tren nen trang chim mat).
        // Hinh popup_bg (593x373, k = w/593): dai xanh 0..~100 px anh o giua, bot
        // song xanh nhat 100..125, than trang tu ~118 (giua) / 141 (mep trai),
        // rong het co 28..563 chi tu y 180..270; hang tren cung (y 130) chi con
        // 62..542. 15/09 anh soi lan 2: hang tran ra mep trang, chu phu de len bot
        // song -> tieu de len cao, chu phu 15 px nam TRONG dai xanh, hang thu lai
        // 500 px va tut xuong duoi bot song.
        var k = p.w / 593;
        var t = TonkUi.text('DAILY MISSIONS', 30, { color: cc.color(255, 255, 255) });
        t.setPosition(W / 2, p.y + p.h - Math.round(42 * k));
        p.node.addChild(t, 2);
        var t2 = TonkUi.text('REWARD GOES TO THIS GAME  -  NEW MISSIONS EVERY DAY', 15,
                             { color: cc.color(255, 255, 255), shadowColor: cc.color(20, 60, 140) });
        t2.setPosition(W / 2, p.y + p.h - Math.round(80 * k));
        p.node.addChild(t2, 2);
        var close = function () { p.close(); self._missPop = null; self._sync(); };
        p.node._onBack = close;   // 02/10 (anh chot #3): back cung = CLOSE

        var INK = cc.color(40, 50, 80), INK2 = cc.color(120, 130, 160);
        var GOLDD = cc.color(215, 120, 0), GREEN = cc.color(30, 150, 80);
        var list = CardProfile.missions();
        var rowH = 58, rowW = 500, y0 = p.y + p.h - Math.round(160 * k);
        var lx = W / 2 - rowW / 2 + 16, px = W / 2 + 98, bx = W / 2 + rowW / 2 - 66;
        for (i = 0; i < list.length; i++) {
            (function (q, idx) {
                var ry = y0 - idx * rowH;
                // 20/09 (anh chot): bam CLAIM KHONG dong popup nua - hang tu doi
                // trang thai tai cho. Ly do rat cu the: mot ngay co ba nhiem vu,
                // xong hai ba cai cung luc la chuyen thuong; dong popup sau moi
                // lan nhan bat nguoi choi mo lai bang tu dau cho tung cai.
                //
                // Nen ca hang song trong mot node RIENG de ve lai duoc: `build()`
                // doc `q` (CardProfile.missionClaim da dat `q.claimed = true`
                // trong chinh doi tuong nay) nen goi lai la ra dung hinh moi.
                //
                // Xu bay khong bi popup che: `_flyCoins` gan xu thang vao LAYER o
                // z = Z_POPUP + 5, con popup o Z_POPUP - tuc no da nam tren san.
                var row = new cc.Node();
                // Nut trong hang dung chung so listener co dinh cua popup, de
                // p.close() van go duoc het (TonkUi.tableButton doc `_fixedLs`
                // cua CHA duoc truyen vao).
                row._fixedLs = p.node._fixedLs;
                p.node.addChild(row, 2);
                var build = function () {
                    var done = q.got >= q.need;
                    var bg = TonkUi.slice('card_white', rowW, 50);
                    bg.setColor((done && !q.claimed) ? cc.color(255, 243, 200) : cc.color(226, 236, 252));
                    bg.setPosition(W / 2, ry);
                    row.addChild(bg, 0);
                    var nm = TonkUi.text(TgLobby.missionText(q), 15,
                                         { color: q.claimed ? INK2 : INK, ax: 0, shadow: false });
                    nm.setPosition(lx, ry + 9);
                    row.addChild(nm, 1);
                    var ci = TonkUi.icon('coin_icon', 16, 16);
                    ci.setPosition(lx + 8, ry - 12);
                    row.addChild(ci, 1);
                    var rw = TonkUi.text('+' + q.reward + ' COINS', 12, { color: GOLDD, ax: 0, shadow: false });
                    rw.setPosition(lx + 20, ry - 12);
                    row.addChild(rw, 1);
                    var pr = TonkUi.text(Math.min(q.got, q.need) + ' / ' + q.need, 16,
                                         { color: done ? GREEN : INK2, ax: 1, shadow: false });
                    pr.setPosition(px, ry);
                    row.addChild(pr, 1);
                    if (q.claimed) {
                        var tk = TonkUi.icon('tick_ok', 30, 30);
                        tk.setPosition(bx, ry);
                        row.addChild(tk, 1);
                        // Dau tich nay lon len mot nhip: day la phan hoi duy nhat
                        // cho biet cu bam vua roi an - truoc kia popup dong di da
                        // la phan hoi.
                        //
                        // 20/09 (anh soi "2 nut tick xanh to dung"): nhip nhun
                        // phai tinh THEO TY LE GOC. `TonkUi.icon` da setScale de
                        // co anh nguon vua 30x30 (tick_ok nguon to nen ty le chi
                        // ~0,2), nen `scaleTo(1.15)` - von la ty le TUYET DOI -
                        // thoi dau tich len gan 6 lan. Dung cai bay da co ghi o
                        // TgKit dong 452 cho bang ten bot, em van dam vao.
                        var s0 = tk.getScale() || 1;
                        tk.setScale(s0 * 0.2);
                        tk.runAction(cc.sequence(cc.scaleTo(0.18, s0 * 1.15).easing(cc.easeBackOut()),
                                                 cc.scaleTo(0.1, s0)));
                        return;
                    }
                    var b = TgKit.button(self, 'CLAIM', 104, 38, function () {
                        var got = CardProfile.missionClaim(idx);
                        if (!got) { self.toast('NOT DONE YET'); return; }
                        self.toast('+' + got + ' COINS');
                        row.removeAllChildren(true);
                        build();
                        // Xu bay tu cho nut CLAIM ve o vi (nhu DAILY).
                        self._flyCoins(bx, ry, Math.min(10, 4 + Math.round(got / 40)),
                                       function () { self._sync(); });
                    }, row, { skin: 'orange', size: 16 });
                    b.setPosition(bx, ry);
                    if (!done) b.setEnabled(false);
                };
                build();
            })(list[i], i);
        }
        var bc = TgKit.button(this, 'CLOSE', 180, 44, close, p.node, { skin: 'blue', size: 19 });
        bc.setPosition(W / 2, p.y + 44);
    },

    _autoDaily: function () {
        var self = this;
        if (!CardProfile.canCheckin() || this._dailyPop) return;
        this.scheduleOnce(function () {
            if (!self.getParent() || !CardProfile.canCheckin() || self._dailyPop) return;
            self._dailyPopup();
        }, 0.75);
    },

    /**
     * 14/09 (anh gop y): popup theo man CONTINUOUS LOGIN cua Tongits Go - bay
     * DU 7 THE NGAY, ngay da nhan co dau tich, ngay hom nay khung hong sang,
     * ngay 7 la hop qua. Bam nhan thi xu BAY ve o vi (_flyCoins).
     */
    _dailyPopup: function () {
        var self = this, W = this.W, i;
        if (this._dailyPop) return;
        var p = TonkUi.popup(this, 640);
        this._dailyPop = p;
        var t = TonkUi.text('DAILY BONUS', 30, { color: cc.color(255, 255, 255) });
        t.setPosition(W / 2, p.y + p.h - p.bandH / 2 - 2);
        p.node.addChild(t, 2);

        var d = CardProfile.checkinInfo();
        var streak = (d.day === CardProfile.today() - 1) ? d.streak + 1 : 1;
        if (streak > 7) streak = 1;
        var reward = CardProfile.CHECKIN_REWARD[streak - 1];

        var cw = 66, chh = 118, gap = 8;
        var x0 = W / 2 - (7 * cw + 6 * gap) / 2 + cw / 2;
        var cy = p.y + p.h - p.bandH - 24 - chh / 2;
        var curX = x0, curY = cy;
        for (i = 1; i <= 7; i++) {
            var x = x0 + (i - 1) * (cw + gap);
            var cur = (i === streak), got = (i < streak);
            var fr = cur ? TonkUi.icon('daily_frame_on', cw + 10, chh + 8) : TonkUi.icon('daily_frame', cw, chh);
            fr.setPosition(x, cy);
            p.node.addChild(fr, cur ? 3 : 2);
            var dl = TonkUi.text('DAY ' + i, 11, { color: cur ? cc.color(255, 255, 255) : cc.color(90, 90, 110),
                                                    shadow: cur, shadowColor: cc.color(170, 60, 120) });
            dl.setPosition(x, cy + chh / 2 - 13);
            p.node.addChild(dl, 4);
            var ic = (i === 7) ? TonkUi.icon('daily_gift', 58, 48) : TonkUi.icon('daily_coins', 50, 36);
            ic.setPosition(x, cy + 4);
            p.node.addChild(ic, 4);
            var am = TonkUi.text('+' + CardProfile.CHECKIN_REWARD[i - 1], 13,
                                 { color: cur ? cc.color(255, 240, 120) : cc.color(120, 100, 40), shadow: cur });
            am.setPosition(x, cy - chh / 2 + 16);
            p.node.addChild(am, 4);
            if (got) {
                var dim = TonkUi.icon('daily_frame', cw, chh);
                dim.setColor(cc.color(70, 70, 70));
                dim.setOpacity(150);
                dim.setPosition(x, cy);
                p.node.addChild(dim, 5);
                var ck = TonkUi.icon('daily_check', 30, 27);
                ck.setPosition(x, cy);
                p.node.addChild(ck, 6);
            }
            if (cur) { curX = x; curY = cy; }
        }
        var sub = TonkUi.text('COME BACK EVERY DAY - DAY ' + streak + ' GIVES +' + reward, 13,
                              { color: cc.color(90, 90, 90), shadow: false });
        sub.setPosition(W / 2, p.y + 92);
        p.node.addChild(sub, 3);

        var done = function (mul) {
            if (!CardProfile.canCheckin()) return;
            var r = CardProfile.checkin();
            if (mul > 1) CardProfile.addCoins(r.reward * (mul - 1));
            CardProfile.flush();
            self.toast('DAY ' + r.streak + '  +' + (r.reward * mul));
            self._flyCoins(curX, curY, Math.min(10, 4 + Math.round(r.reward * mul / 40)), function () { self._sync(); });
        };
        var close = function () { p.close(); self._dailyPop = null; };
        // 02/10 (anh chot #3): back cung DONG popup, khong nhan - cua DAILY van
        // con cham do, vao lai sanh popup lai tu mo.
        p.node._onBack = close;
        var b1 = TgKit.button(this, 'CLAIM', 180, 48, function () {
            close(); done(1);
        }, p.node, { skin: 'blue', size: 20 });
        b1.setPosition(W / 2 - 100, p.y + 52);
        var b2 = TgKit.button(this, 'x2 VIDEO', 180, 48, function () {
            close();
            CardAds.reward('card_daily_x2', function (ok) {
                if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
                done(2);
            });
        }, p.node, { skin: 'orange', size: 20, ad: true });
        b2.setPosition(W / 2 + 100, p.y + 52);
    },

    /** PROFILES (cu: STATS): to, ro; avatar + vi + bang thanh tich. */
    _openStats: function () {
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var self = this;
        var h = 150 + rows.length * 38 + 72;
        var sh = this._makeSheet({
            w: 480, h: h, font: this._uiFont,
            onClose: function () { self._sheet = null; }
        });
        this._sheet = sh;
        sh.frame();
        sh.text('PROFILES', 30, sh.cx, sh.top - 34, TgKit.c(TgKit.GOLD));
        var av = TonkUi.icon('avatar_me', 64, 64);
        av.setPosition(sh.x + 60, sh.top - 100);
        sh.face.addChild(av, 2);
        sh.text('YOU', 20, sh.x + 106, sh.top - 88, TgKit.c(TgKit.INK), 0);
        var ci = TonkUi.icon('coin_icon', 22, 22);
        ci.setPosition(sh.x + 116, sh.top - 114);
        sh.face.addChild(ci, 2);
        sh.text('' + CardProfile.coins(), 17, sh.x + 132, sh.top - 114, TgKit.c(TgKit.GOLD), 0);
        // 20/09 (anh chot): them gach MO giua cac dong thong tin. Ten o trai,
        // so o phai, giua la mot khoang trong dai - khong co net keo mat thi
        // doc xuong de truot dong. Net dat o CHINH GIUA hai dong (y - 19) va
        // chi dai trong long bang; dong CUOI khong gach, vi gach duoi dong cuoi
        // la gach chan cho ca bang chu khong con la net ngan cach.
        var y = sh.top - 158;
        var hair = cc.color(255, 255, 255, 26);
        for (var i = 0; i < rows.length; i++) {
            sh.text(rows[i][0], 18, sh.x + 30, y, TgKit.c(TgKit.INK2), 0);
            sh.text('' + rows[i][1], 21, sh.x + sh.w - 30, y, TgKit.c(TgKit.INK), 1);
            if (i < rows.length - 1) {
                sh.dn.drawRect(cc.p(sh.x + 26, y - 19), cc.p(sh.x + sh.w - 26, y - 18),
                               hair, 0, hair);
            }
            y -= 38;
        }
        sh.btn({
            x: sh.cx - 90, y: sh.y + 16, w: 180, h: 46,
            label: 'CLOSE', size: 20, hot: true,
            cb: function () { sh.close(); }
        });
    },

    onEnter: function () {
        this._super();
        this._autoDaily();
    },


    /** Cung hop dong voi CardLobby._mkBtn (ca `offCb`), nhung nut la sprite. */
    _mkBtn: function (o) {
        o.font = o.font || TonkUi.FONT_TITLE;
        var bt = TonkUi.button(this, o);
        this._hits.push({
            rect: bt.rect,
            cb: function () {
                if (!bt.enabled()) { if (o.offCb) o.offCb(bt); return; }
                bt.bump();
                if (o.cb) o.cb(bt);
            }
        });
        return bt;
    },

    /** Popup chuan Tongits Go thay cho hop xanh cua portal. */
    _exitPopup: function () {
        // Dang mo roi thi thoi: bam back hai lan la hai hop chong nhau, Cancel
        // mot lan chi dong duoc mot (soi 12/09).
        // Co `_exitOpen` ha khi bam Cancel/Confirm (khong dua vao getParent():
        // 12/09 anh bao Cancel xong bam thoat khong an nua).
        if (this._exitOpen) return;
        var self = this;
        this._exitOpen = true;
        cc.log((this.game || 'TG').toUpperCase() + ': hop roi game (popup chuan)');
        TonkUi.confirm(this, 'LEAVE GAME?', 'Back to the game list - progress is saved',
                       function () { self._exitOpen = false; GameUtils.backToMainScene(); },
                       function () { self._exitOpen = false; });
    },

    _makeSheet: function (o) { return TgKit.sheet(this, o); },

    /** Anh nut dong cua vo Tongits Go - CardShop dung cho goc cua hang. */
    _shopCloseArt: function (sz) { return TonkUi.icon('close', sz, sz); },

    /* ══ bang SETUP (ve lai 11/09: anh che xau, kho doc) ══════════════════
     *
     * Moi muc mot HANG: ten muc ben trai + dong giai thich nho duoi ten, day
     * pill lua chon ben phai (xanh = khong chon, cam = dang chon). Muc mo trang
     * khac (HOUSE RULES) la pill 'OPEN'. Trang cong tac dung cong tac ON/OFF
     * that (toggle_on/off cua Tongits Go).
     */
    _openSetup: function () {
        var list = (this.cfg.opts ? this.cfg.opts() : []) || [];
        if (!list.length) { this.toast('NOTHING TO SET UP'); return; }
        var self = this;
        // Cao du cho trang chinh VA trang cong tac dai nhat (HOUSE RULES 7 dong).
        var h = 84 + 78, i;
        for (i = 0; i < list.length; i++) h += list[i].page ? 56 : 84;
        for (i = 0; i < list.length; i++) {
            if (list[i].page) h = Math.max(h, 84 + list[i].page.length * 40 + 78);
        }
        var sh = this._makeSheet({
            w: 640, h: Math.min(h, this.H - 12), font: this._uiFont,
            onClose: function () { self._sheet = null; self._sync(); }
        });
        this._sheet = sh;
        this._setupPage(sh, list);
    },

    _setupPage: function (sh, list) {
        sh.reset();
        sh.frame();
        sh.text('SETUP', 32, sh.cx, sh.top - 38, TgKit.c(TgKit.GOLD));
        var y = sh.top - 92;
        for (var i = 0; i < list.length; i++) {
            y -= this._setupRow(sh, list[i], y);
        }
        sh.btn({
            x: sh.cx - 100, y: sh.y + 16, w: 200, h: 50,
            label: 'DONE', size: 22, hot: true,
            cb: function () { sh.close(); }
        });
    },

    /** Mot hang; y la tam dong ten. Tra ve chieu cao da dung. */
    _setupRow: function (sh, row, y) {
        var self = this;
        var lx = sh.x + 28;

        if (row.page) {
            sh.text(row.label, 16, lx, y - 8, TgKit.c(TgKit.INK), 0);
            sh.btn({
                x: sh.x + sh.w - 28 - 120, y: y - 25, w: 120, h: 34,
                label: 'OPEN', size: 15,
                cb: function () { self._togglePage(sh, row); }
            });
            return 50;
        }

        sh.text(row.label, 21, lx, y, TgKit.c(TgKit.GOLD), 0);
        var note = row.note ? sh.text(row.note(), 13, lx, y - 26, TgKit.c(TgKit.INK2), 0) : null;
        var n = row.choices.length;
        var gap = 8, bw = Math.min(120, Math.floor((350 - gap * (n - 1)) / n));
        var x0 = sh.x + sh.w - 28 - (bw * n + gap * (n - 1));
        var bts = [];
        var pick = function (idx) {
            return function () {
                row.set(idx);
                CardProfile.flush();
                for (var k = 0; k < bts.length; k++) bts[k].setHot(k === idx);
                if (note && row.note) note.setString(row.note());
            };
        };
        var cur = row.get();
        for (var i = 0; i < n; i++) {
            bts.push(sh.btn({
                x: x0 + (bw + gap) * i, y: y - 32, w: bw, h: 46,
                label: row.choices[i], size: 17, hot: (i === cur),
                cb: pick(i)
            }));
        }
        return 84;
    },

    _togglePage: function (sh, row) {
        var self = this, list = row.page;
        sh.reset();
        sh.frame();
        sh.text(row.label, 24, sh.cx, sh.top - 32, TgKit.c(TgKit.GOLD));

        var y = sh.top - 72, i;
        var mk = function (item, ty) {
            sh.text(item.label, 14, sh.x + 28, ty, TgKit.c(TgKit.INK), 0);
            if (item.text) {
                var bt = sh.btn({
                    x: sh.x + sh.w - 28 - 110, y: ty - 16, w: 110, h: 32,
                    label: item.text(), size: 14, hot: true,
                    cb: function () { item.tap(); bt.setLabel(item.text()); CardProfile.flush(); }
                });
                return;
            }
            // Cong tac that: ray toggle_on (xanh) / toggle_off (hong) cua Tongits
            // Go chi la cai pill tron, nen ve them num trang + chu ON/OFF cho ro.
            var on = TonkUi.icon('toggle_on', 64, 30), off = TonkUi.icon('toggle_off', 64, 30);
            var tx = sh.x + sh.w - 28 - 32;
            on.setPosition(tx, ty); off.setPosition(tx, ty);
            sh.face.addChild(on); sh.face.addChild(off);
            var knob = new cc.DrawNode();
            knob.drawDot(cc.p(0, 0), 11, cc.color(255, 255, 255, 255));
            sh.face.addChild(knob, 2);
            var lbOn = sh.text('ON', 12, tx - 10, ty, cc.color(255, 255, 255));
            var lbOff = sh.text('OFF', 12, tx + 10, ty, cc.color(255, 255, 255));
            var sync = function () {
                var v = !!item.get();
                on.setVisible(v); off.setVisible(!v);
                lbOn.setVisible(v); lbOff.setVisible(!v);
                knob.setPosition(tx + (v ? 18 : -18), ty);
            };
            sync();
            sh.hit(cc.rect(tx - 44, ty - 20, 88, 40), function () {
                item.set(!item.get()); CardProfile.flush(); sync();
            });
        };
        for (i = 0; i < list.length; i++) { mk(list[i], y); y -= 40; }

        sh.btn({
            x: sh.cx - 90, y: sh.y + 14, w: 180, h: 44,
            label: 'BACK', size: 20, hot: true,
            cb: function () {
                self._setupPage(sh, (self.cfg.opts ? self.cfg.opts() : []) || []);
            }
        });
    }
});

/* ═══════════════════════════════════════════════════════════════════════════
 * DOT 12 (14/09, anh chot) - phan CHUNG cho Tonk / Tongits / Pusoy / Gin.
 *
 *   1. Co BANNER theo game (Defs.BANNER): ban tu attachBanner o _tgInit, bo cuc
 *      bop theo qua onBannerHeight/_layout(topPad) da co san.
 *   2. CHEAT (31/10: theo ten goi, TgKit.cheatOn - truoc la co Defs.CHEAT tung game): menu them dong CHEAT - sua
 *      coin, keo la trong bo 52 la vao ghe de xep bai cho VAN SAU (_tgCheat / _tgRigHook).
 *   3. Quang cao thong nhat: x2 khi nhan thuong (doubleUp o bang ket van),
 *      interstitial luc sang van theo mot nhip chung (_tgNextHand), MOT loi the
 *      nho moi tran qua video (_tgEdge).
 *   4. Bo "choi tiep": sanh chi co PLAY, roi ban la mat tien trinh.
 *   5. Luat co hinh: _tgRules doc this.rulesPages (la bai that + vai dong).
 *   6. Coin cong/tru theo tung game (_tgCoinDelta), pha san -> ve sanh
 *      (_tgBroke), sanh co popup HO TRO PHA SAN moi ngay (TgLobby._autoSupport).
 *   7. Ghep tran gia (_tgMatchmake): avatar quay kieu slot + "FINDING...",
 *      1-3 s; het tran nguoi roi / nguoi vao ngau nhien (rejoinIdentities).
 * ═══════════════════════════════════════════════════════════════════════════ */

TgKit.SUPPORT_BELOW    = 100;     // coin duoi muc nay khi vao sanh -> popup ho tro
TgKit.DEAL_GAP  = 0.075;  // 14/09: chia cham hon (0,045 -> 0,075) - anh chot
TgKit.DEAL_FLY  = 0.26;
// 18/09 (anh chot): them 1 giay - 3.4s doc chua kip het bang thi da tat.
TgKit.SPECIAL_HOLD = 4.4;   // bang chien thang dac biet song ngan nay (giay)
// Nhip HIEN RA theo thu tu (anh chot 16/09): title -> avatar + cau mo ta -> bai.
TgKit.SPEC_T_TITLE = 0.05;
TgKit.SPEC_T_AVA   = 0.42;
TgKit.SPEC_T_CARD  = 0.90;
TgKit.SPEC_T_GAP   = 0.075;   // moi la cach nhau ngan nay khi lat
TgKit.DEAL_LEAD = 0.55;   // noc no ra roi dung ngan nay moi chia
TgKit.DEAL_MAX  = 3.0;    // 28/09: tran ca vong chia (bot nay bay DU la -> Hearts/Spades 52 la)
// 05/11/2026 (anh chot 300 -> 100 khi von khoi diem con 100): = von khoi diem, du vao lai ban RE NHAT moi game (Tonk /
// Tongits / Pusoy Dos / Gin 25 ... Spades 1 diem 100); econ-sim: ngay het tien TB 1,8 % -> 4,1 % (nang nhat Poker / Spades)
TgKit.SUPPORT_COINS    = 100;     // tien ho tro (x2 qua video)
TgKit.AD_EVERY_HANDS   = 2;       // interstitial moi 2 van...
TgKit.AD_HAND_FLOOR_MS = 60000;   // ...va cach nhau it nhat 60 s
TgKit.MM_MIN = 2.2;               // ghep tran gia: quay 2,2-4 s (14/09: lau hon cho kip thay)
TgKit.MM_MAX = 4.0;
TgKit.MM_START_WAIT = 1.0;        // 28/09 (anh chot, lan 2: 0,5 -> 1,0): tim du nguoi -> nghi ngan nay -> START
TgKit.MM_PRESENT = 0.5;           // xac suat mot ghe da co nguoi san khi vao ban
TgKit.MM_STAY    = 0.5;           // xac suat mot doi thu o lai sau khi het tran
TgKit.RIG_MAX    = 13;            // toi da la xep truoc cho mot ghe

/** Mot avatar bat ky (cho hieu ung quay slot). */
TgKit.randomAvKey = function (pool) {
    var list = TgKit.avPoolKeys(pool, Math.random() < 0.5 ? 'f' : 'm');
    return list[Math.floor(Math.random() * list.length)];
};

/** Ghe bot nao phai "tim nguoi" khi moi vao ban (con lai coi nhu da ngoi san). */
TgKit.pickJoiners = function (n) {
    var out = [];
    for (var i = 1; i < n; i++) if (Math.random() >= TgKit.MM_PRESENT) out.push(i);
    return out;
};

/**
 * Het tran: moi doi thu o lai voi xac suat MM_STAY, con lai co nguoi moi vao.
 * Tra { names, avKeys, changed:[ghe moi] }. `prev` = bo cu (co the null).
 */
TgKit.rejoinIdentities = function (prev, seed, n, pool) {
    var fresh = TgKit.pickIdentities(seed, n, pool);
    if (!prev || !prev.names || prev.names.length !== n) {
        fresh.changed = [];
        for (var q = 1; q < n; q++) fresh.changed.push(q);
        return fresh;
    }
    var out = { names: ['YOU'], avKeys: ['avatar_me'], changed: [] };
    var i, j;
    for (i = 1; i < n; i++) {
        if (Math.random() < TgKit.MM_STAY) {
            out.names.push(prev.names[i]); out.avKeys.push(prev.avKeys[i]);
            continue;
        }
        var picked = false;
        for (j = 1; j < n && !picked; j++) {
            if (out.names.indexOf(fresh.names[j]) >= 0 || prev.names.indexOf(fresh.names[j]) >= 0) continue;
            // 14/09: bo avatar nho (Tongits 5 nguoi) - khong de hai ghe cung mat.
            if (out.avKeys.indexOf(fresh.avKeys[j]) >= 0 || prev.avKeys.indexOf(fresh.avKeys[j]) >= 0) continue;
            out.names.push(fresh.names[j]); out.avKeys.push(fresh.avKeys[j]);
            picked = true;
        }
        if (!picked) { out.names.push(prev.names[i]); out.avKeys.push(prev.avKeys[i]); continue; }
        out.changed.push(i);
    }
    return out;
};

/** Id la: suit 0♣ 1♦ 2♥ 3♠, rank 0=A .. 12=K (CardDefs). Dung viet trang luat. */
TgKit.card = function (suit, rank) { return suit * 13 + rank; };

/**
 * 31/10 (anh chot): dong CHEAT o menu ban luon hien o hai ban test - com.app.test (ngang) / com.app.test.portrait (doc)
 * - va luon tat o moi ban clone (Card Games...). Ten goi tu NativeUtils.getPackageNameJS, nuong cung trong JS portal
 * tung ban app, nen ban clone dung chung phan game tren CDN khong bao gio thay. Thay co Defs.CHEAT tung game (false).
 */
TgKit.CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
TgKit.cheatOn = function () {
    try {
        var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
        return TgKit.CHEAT_PKGS.indexOf(pkg) >= 0;
    } catch (e) { return false; }
};

/* -- 0. muc cuoc / don vi coin cua tung game (15/09, anh chot) ------------------
 *
 * CA TAM GAME MOT CO CHE: moi van mot khoan chenh (diem x don vi, hoac stake)
 * cong thang vao vi qua `_tgCoinDelta`, ket tran thang thi + MATCH_REWARD.win.
 * Khong co ve vao ban, khong co bang thuong thanh tich rieng. Hai ham duoi day
 * de ba game Gin / Spades / Hearts khong phai chep nhau cai hang "COINS PER
 * POINT" o sanh: mot ham doc, mot ham dung hang SETUP.
 */

/** Gia tri dang chon cua `key` trong ho so game; ngoai `choices` thi ve `def`. */
TgKit.pref = function (game, key, choices, def) {
    var v = CardProfile.pref(key, undefined, game);
    return (choices.indexOf(v) < 0) ? def : v;
};

/** Mot hang SETUP chon trong `choices` (so), luu vao ho so game duoi `key`. */
TgKit.prefRow = function (game, label, key, choices, def, note, text) {
    var names = [];
    for (var i = 0; i < choices.length; i++) names.push('' + choices[i]);
    return {
        label: label,
        choices: names,
        get: function () { return choices.indexOf(TgKit.pref(game, key, choices, def)); },
        set: function (i) { CardProfile.pref(key, choices[i], game); },
        note: note || null,
        // 18/09: nhan thanh keo muc cuoc noi thang gia tri ("5 COINS PER POINT").
        text: text || null
    };
};

/** "1 COIN" / "5 COINS" - cho nhan thanh keo. */
TgKit.coins = function (n) { return n + (n === 1 ? ' COIN' : ' COINS'); };

/**
 * GOLD cua mot ghe trong tran -> chuoi hien ra: '+150', '-400', '0'.
 *
 * Luon co dau cho so duong. Day la so CONG TRU chu khong phai mot kho tien, ma
 * '150' thi doc nhu kho tien - nguoi choi phai thay ngay minh dang an hay dang
 * thua (anh chot 20/09). 21/09: Tonk, Tongits, Pusoy, Pusoy Dos dung chung.
 */
TgKit.gold = function (v) {
    v = v | 0;
    return (v > 0 ? '+' : '') + v;
};

/* -- 1. khoi dong chung --------------------------------------------------- */

/**
 * Goi ngay sau _tgSkin() trong ctor cua ban: `defs` la bang hang so cua game
 * (TonkDefs...), `game` = ten ngan ('tonk'). Doc co BANNER tu defs (CHEAT theo ten goi: TgKit.cheatOn).
 */
TgKit.table._tgInit = function (defs, game) {
    this.tgDefs = defs || {};
    this.game = game || this.game || 'tg';
    // 15/09: mỗi game một hồ sơ — mọi CardProfile.* trong bàn đọc đúng ví này.
    CardProfile.use(this.game);
    // Bai xep truoc (cheat) song o SCENE: Pusoy dung ban moi moi van, va roi
    // ban roi vao lai van con. 17/09: nap tu may (`_tgRigLoad`) - kich ban giu
    // qua ca nhung lan mo lai app, cho toi khi bam CLEAR.
    if (this.scene && !this.scene._tgRigMap) this.scene._tgRigMap = this._tgRigLoad();
    this.edgeLeft = 1;
    this.handsSinceAd = 0;
    this.lastAdMs = 0;
    // 14/09 (anh chot): 8 game ngang deu TAT banner trong ban; co BANNER trong
    // defs chi con la ghi chu, khong attach nua. onBannerHeight/_layout van chay
    // dung voi topPad = 0.
    this._emoInit();
};

/* -- 3. quang cao --------------------------------------------------------- */

/** Sang van: interstitial theo nhip chung (moi AD_EVERY_HANDS van, cach >= 60 s). */
TgKit.table._tgNextHand = function (go) {
    var now = Date.now();
    this.handsSinceAd = (this.handsSinceAd | 0) + 1;
    CardProfile.missionNote('hand', this.game);   // nhiệm vụ chéo game (ván cuối trận: noteResult)
    if (this.handsSinceAd >= TgKit.AD_EVERY_HANDS && now - (this.lastAdMs | 0) >= TgKit.AD_HAND_FLOOR_MS) {
        this.handsSinceAd = 0;
        this.lastAdMs = now;
        CardAds.onReplayTap(go);
        return;
    }
    go();
};

/**
 * MOT loi the nho moi tran qua video (PEEK / SWAP / UNBLOCK / AUTO...). Da dung
 * roi thi bao. cb(true) khi xem xong; cb(false) khi khong co video (khong ton luot).
 */
/** Khoa xep chat cua la `c` (xem TgKit.SUIT_ORDER). */
TgKit.suitKey = function (c) { return TgKit.SUIT_ORDER[(c / 13) | 0]; };

TgKit.table._tgEdge = function (kind, cb) {
    var self = this;
    // 29/09 (anh soi Tonk: PEEK xong roi CANCEL DROP, toast van chim duoi bang):
    // nut trong bang ket van DONG bang truoc roi moi goi vao day, nen luc toast
    // bay ra chua co bang -> z thuong; cb(false) sau do DUNG LAI bang ket van
    // de len. Vay goi cb(false) TRUOC (game dung lai bang), roi moi toast -
    // `_toast` thay bang dang mo thi tu len tren (Z_POPUP + 1, sat mep tren).
    if ((this.edgeLeft | 0) <= 0) { if (cb) cb(false); this._toast('ONE VIDEO BONUS PER MATCH'); return; }
    CardAds.reward(kind, function (ok) {
        if (ok) self.edgeLeft = 0;
        if (cb) cb(!!ok);
        if (!ok) self._toast('NO VIDEO RIGHT NOW');
    });
};

/* -- 6. coin ---------------------------------------------------------------- */

/** Cong / tru coin vi sau mot van, hien toast. */
TgKit.table._tgCoinDelta = function (delta) {
    delta = delta | 0;
    if (!delta) return;
    CardProfile.addCoins(delta);
    this.refreshCoins();
    // 28/09 (anh soi Poker, ap dung ca 8 game): thua thi dong "-x COINS" bay
    // len giua ban mau DO, khong con vang nhu luc thang.
    this._toast((delta > 0 ? '+' : '') + delta + ' COINS', delta < 0 ? cc.color(255, 96, 96) : undefined);
};

/**
 * GIA cua van dang danh do: roi ban bay gio thi mat bao nhieu coin.
 *
 * 20/09 (anh soi): coin chi chay o `_tgCoinDelta` SAU khi van xong, nen
 * thoat giua chung khong mat gi - "thay bai xau, thoat luon va vao lai, cu lam
 * vay den khi co bai dep". Vong lap do bien moi van thanh mot lan quay mien
 * phi va giet sach y nghia cua muc cuoc.
 *
 * Vay nen: roi ban giua van = BO CUOC = thua ban tay do. Moi game tra ve so
 * tien "thua mot van binh thuong" cua chinh no - CHINH la con so no dang dung
 * lam nguong pha san (`_tgBroke`), vi hai cau hoi la mot: "mot van xau nhat
 * dang gia bao nhieu".
 *
 * Mac dinh 0 = khong phat, de game moi khong tu dung an tien nguoi choi vi
 * quen khai bao.
 */
TgKit.table._tgHandRisk = function () { return 0; };

/**
 * Thuc su tru tien bo cuoc. Goi tu `CardTable.doLeave` - tuc CA phim back cung,
 * CA nut LEAVE GAME trong menu ban, khong the lach duong nao.
 *
 * Ba cua chan:
 *   - `canLeaveFreely()` true (van xong roi, hoac chua chia) -> mien phi;
 *   - da tru roi (`_tgPaidForfeit`) -> khong tru lan hai;
 *   - vi it hon gia -> chi lay het vi, khong dam nguoi ta xuong am.
 *
 * Tra ve so coin da tru (0 = khong tru gi) cho test doc duoc.
 */
TgKit.table._tgForfeit = function () {
    if (this.canLeaveFreely()) return 0;
    if (this._tgPaidForfeit) return 0;
    var risk = this._tgHandRisk() | 0;
    if (risk <= 0) return 0;
    var pay = Math.min(risk, CardProfile.coins());
    if (pay <= 0) return 0;
    this._tgPaidForfeit = true;
    CardProfile.addCoins(-pay);
    return pay;
};

/**
 * 02/10 (play test vong 2 #B): het xu thi chi DUNG duong ra con mo hom nay -
 * truoc day sanh Gin / Hearts / Spades bao "PICK A CHEAPER TABLE" ca khi dang
 * o ban re nhat, con bang OUT OF COINS luon ghi "Daily support is waiting" du
 * ho tro hom nay da nhan roi. Thu tu giong sanh tu mo popup (`_autoSupport`):
 *   'daily'    diem danh hom nay chua nhan
 *   'support'  ho tro pha san chua nhan (vi < SUPPORT_BELOW)
 *   'video'    con luot FREE COINS o sanh
 *   null       het moi duong hom nay
 */
TgKit.coinWay = function () {
    if (CardProfile.canCheckin()) return 'daily';
    if (CardProfile.coins() < TgKit.SUPPORT_BELOW && !CardProfile.supportClaimed()) return 'support';
    if (CardProfile.lobbyAdUsed() < CardLobby.AD_MAX_DAY) return 'video';
    return null;
};

/** Dong phu cua bang OUT OF COINS: chi ra duong ra con mo (`coinWay`). */
TgKit.brokeLine = function () {
    var w = TgKit.coinWay();
    if (w === 'daily') return 'Daily rewards are waiting for you in the lobby.';
    if (w === 'support') return 'Daily support is waiting for you in the lobby.';
    if (w === 'video') return 'Watch FREE COINS in the lobby to keep playing.';
    return 'Come back tomorrow for more free coins.';
};

/**
 * Pha san: vi khong du `need` coin cho van tiep -> bang OUT OF COINS, nut LOBBY.
 * Tra true neu da chan (nguoi goi dung lai).
 */
TgKit.table._tgBroke = function (need) {
    if (CardProfile.coins() >= (need | 0)) return false;
    var self = this;
    if (this._brokeOpen) return true;
    this._brokeOpen = true;
    CardProfile.flush();
    var panel = TgKit.panel(this, 520, 240);
    var tt = TonkUi.text('OUT OF COINS', 30, { color: cc.color(255, 120, 120) });
    tt.setPosition(panel.x + panel.w / 2, panel.y + panel.h - 44);
    panel.node.addChild(tt, 2);
    TgKit.panelText(panel, 'You need ' + need + ' coins to keep playing.', 17, panel.h - 96);
    TgKit.panelText(panel, TgKit.brokeLine(), 15, panel.h - 124, TgKit.c(TgKit.INK2));   // 02/10 (#B)
    var b = TgKit.button(this, 'LOBBY', 200, 48, function () {
        panel.node.removeFromParent(true);
        self._brokeOpen = false;
        if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
    }, panel.node, { skin: 'orange' });
    b.setPosition(panel.x + panel.w / 2, panel.y + 46);
    return true;
};

/* -- 7. ghep tran gia ------------------------------------------------------- */

/**
 * `seats` = ghe dang "tim nguoi": avatar quay slot, ten = FINDING..., 1-3 s roi
 * dung lai o avatar/ten that (doc tu this.avKeys / this.names). Xong het goi cb.
 */
TgKit.table._tgMatchmake = function (seats, cb) {
    var self = this;
    seats = seats || [];
    var pend = seats.length;
    // 20/09 (anh soi Tonk 2 bot): thu tu BAT BUOC la bang tong ket -> DON BAN ->
    // roi moi "bot thoat ra / FINDING PLAYERS". Truoc day moi Gin lam dung (ban
    // va 17/09), bon game con lai don ban trong `_startHand` - tuc MAI SAU man
    // tim nguoi - nen chu FINDING de chong len bai cu con nam tren ban.
    //
    // Dat o DAY chu khong phai o tung game: ai viet ban moi cung khong the quen.
    // Game nao khong co gi de don thi khong khai bao `_tgWipeBoard`.
    if (this._tgWipeBoard) this._tgWipeBoard();
    // 15/09 (anh soi Tonk/Gin): dang tim nguoi ma day nut da hien. An o DAY cho
    // moi game - ban nao cung bat lai bang _tgHandLive(true) sau khi chia xong.
    if (this._tgHandLive) this._tgHandLive(false);
    if (!pend) {
        // 15/09 (anh chot): logo START o MOI dau tran cua ca 8 game, ke ca khi
        // khong phai tim ai (truoc day chi hien sau khi ghep tran).
        this._tgStartTitle(function () {
            self._tgJustStarted = true;
            self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
            if (cb) cb();
        });
        return;
    }
    // 14/09 (anh chot): du nguoi -> chu START! dap giua ban roi moi chia bai;
    // _tgHandIntro thay co _tgJustStarted thi bo qua bang HAND 1 OF n.
    var done = function () {
        if (--pend !== 0) return;
        // 28/09 (anh chot, ca 8 game): tim du nguoi roi NGHI MM_START_WAIT moi
        // dap chu START - truoc day ghe cuoi vua hien ten la START ngay, nhanh qua.
        self.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._tgStartTitle(function () {
                self._tgJustStarted = true;
                self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);   // ban khong dung intro
                if (cb) cb();
            });
        }, TgKit.MM_START_WAIT);
    };
    for (var q = 0; q < seats.length; q++) {
        (function (i) {
            var sv = self._seat ? self._seat[i] : null;
            if (!sv) { done(); return; }
            var finalKey = (self.avKeys && self.avKeys[i]) || sv.avKey;
            var finalName = (self.names && self.names[i]) || '';
            var dur = TgKit.MM_MIN + Math.random() * (TgKit.MM_MAX - TgKit.MM_MIN);
            var t = 0;
            // 15/09 (anh chot): dang tim nguoi thi AN bang ten + bang tien cua ghe
            // do (chu FINDING PLAYERS ben canh la du), tim xong tra lai nhu cu.
            // setName() DUNG LAI nhan (node cu chet) nen khong giu node, chi giu co
            // hien/an roi doc lai sv.* moi luc bat tat (soi logcat 15/09: Invalid
            // Native Object o setVisible -> ghep tran treo mai).
            var plateKeys = ['namePlate', 'name', 'chipPlate', 'chipIcon', 'chip'], vis = [], h;
            for (h = 0; h < plateKeys.length; h++) { var pn = sv[plateKeys[h]]; vis.push(!pn || pn.isVisible()); }
            var plates = function (on) {
                for (var q = 0; q < plateKeys.length; q++) {
                    var nd = sv[plateKeys[q]];
                    if (!nd) continue;
                    try { nd.setVisible(on ? vis[q] : false); } catch (e) { }
                }
            };
            sv.setName('FINDING...', cc.color(200, 200, 200));
            plates(false);
            var holder = new cc.Node();
            self.addChild(holder);
            // Chu "FINDING PLAYERS..." ben canh avatar (phia huong vao ban), dau
            // cham chay - ghe phai thi dat ben trai cho khoi lot ra ngoai man.
            var right = (sv.dir === undefined || sv.dir >= 0);
            var lb = TonkUi.text('FINDING PLAYERS', 13, { color: cc.color(255, 255, 255), ax: right ? 0 : 1 });
            lb.setPosition(sv.ax + (right ? 40 : -40), sv.ay + 6);
            self.addChild(lb, 46);
            var dots = 0;
            lb.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                dots = (dots + 1) % 4;
                lb.setString('FINDING PLAYERS' + ['', '.', '..', '...'][dots]);
            }), cc.delayTime(0.3))));
            // Goi tu ctor (ban chua vao scene): action tu tam dung roi chay tiep
            // khi ban onEnter, nen KHONG duoc goi tick() thang, cung khong hoi
            // self.getParent() (luc do con null - soi 14/09: ghe quay mai).
            var tick = function () {
                if (!holder.getParent()) return;
                t += 0.05;
                if (t >= dur) {
                    sv.setAvatar(finalKey);
                    sv.setName(finalName, TgKit.seatColor(i));
                    plates(true);
                    holder.removeFromParent(true);
                    lb.stopAllActions();
                    lb.removeFromParent(true);
                    self._tgFoundFx(sv);
                    self._emoBot(i, 'hello', 0.6);     // nguoi moi vao chao ban
                    done();
                    return;
                }
                sv.setAvatar(TgKit.randomAvKey(self.avPool));
                holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
            };
            holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
        })(seats[q]);
    }
};

/** Tim duoc nguoi: avatar nay 1 -> 1,35 -> 1, vong sang trang loe ra, bien ten noi len. */
TgKit.table._tgFoundFx = function (sv) {
    if (!sv || !sv.avatar) return;
    var s0 = sv._avS || sv.avatar.getScale() || 1;
    sv.avatar.stopAllActions();
    sv.avatar.setScale(s0);
    sv.avatar.runAction(cc.sequence(cc.scaleTo(0.14, s0 * 1.35).easing(cc.easeOut(2)),
                                    cc.scaleTo(0.22, s0).easing(cc.easeBackOut())));
    var ring = new cc.DrawNode();
    ring.drawDot(cc.p(0, 0), 34, cc.color(255, 255, 255, 170));
    ring.setPosition(sv.ax, sv.ay);
    this.addChild(ring, 47);
    ring.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, 2.0), cc.fadeOut(0.4)), cc.removeSelf()));
    if (sv.namePlate) this._tgPopIn(sv.namePlate);
    if (sv.name) this._tgPopIn(sv.name);
};

/** Chu START! (art uimatchenbegin) dap tu to xuong giua ban, giu 0,7 s roi tan. */
TgKit.table._tgStartTitle = function (cb) {
    var W = this.W, H = this.H;
    var node = new cc.Node();
    node.setCascadeOpacityEnabled(true);
    node.setPosition(W / 2, H / 2 + 30);
    this.addChild(node, CardTable.Z_HUD - 1);
    var sp = TonkUi.icon('start_title', 300, 116);
    node.addChild(sp, 0);
    node.setScale(3.2);
    node.setOpacity(0);
    node.runAction(cc.sequence(
        cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.28, 1.0).easing(cc.easeBackOut())),
        cc.rotateTo(0.06, -4), cc.rotateTo(0.10, 3), cc.rotateTo(0.08, 0),
        cc.delayTime(0.7),
        cc.spawn(cc.fadeOut(0.2), cc.scaleTo(0.2, 1.4)),
        cc.callFunc(function () { node.removeFromParent(true); if (cb) cb(); })));
};

/**
 * Chia bai (14/09, anh chot): ban goi SAU khi da _syncAll(0) (sprite that
 * nam dung cho). Ham nay tu nhat: tay minh = sprite ngua trong this.sp o
 * hang handY, bai bot = this.oppSp. Giau tat ca di, la up bay tu noc ra tung
 * ghe xoay vong, xong thi lat tay minh nhanh tu trai sang phai, roi goi cb.
 */
// Chieu cao (px) cua chong bai tam giua ban luc chia.
TgKit.DEAL_DECK_H = 14;
// 20/09 (anh chot trinh tu): nghi giua cac buoc cua man chia bai.
TgKit.DEAL_PAUSE = 0.5;   // sau khi chia xong, truoc khi lat la bai thai

/**
 * An HET cum giua ban: o nen, u bai, la bai thai (ke ca hai la lot duoi).
 *
 * 20/09 (anh soi lan ba): "gin rummy, khi ket thuc 1 van, sang van sau thay la
 * discard hien som, roi moi thay chong stock va slot nen hien". Dung - `_syncAll`
 * / `_syncPiles` chay TRUOC man chia de dung lai ca ban, ma chung dung luon la
 * bai thai. Ba ban deu phai di qua day truoc khi chao van moi.
 */
TgKit.table._tgHideCenter = function () {
    var i;
    if (this._tgPileShow) this._tgPileShow(false);
    if (this._stockSp) this._stockSp.setVisible(false);
    if (this._discSp) this._discSp.setVisible(false);          // Tonk co sprite rieng
    var st = this.state;
    if (st && st.discard && this.sp) {
        for (i = 0; i < st.discard.length; i++) {
            var q = this.sp[st.discard[i]];
            if (q && q.setVisible) q.setVisible(false);
        }
    }
    for (i = 0; i < (this._discUnder || []).length; i++) {
        if (this._discUnder[i]) this._discUnder[i].setVisible(false);
    }
};

/** Nguoc voi `_tgHideCenter`: bat lai cum giua ban sau khi ban dung xong. */
TgKit.table._tgShowCenter = function () {
    var i, st = this.state;
    if (this._stockSp && st && st.stock) this._stockSp.setVisible(st.stock.length > 0);
    if (this._discSp) this._discSp.setVisible(true);
    if (st && st.discard && this.sp) {
        for (i = 0; i < st.discard.length; i++) {
            var q = this.sp[st.discard[i]];
            if (q && q.setVisible) q.setVisible(true);
        }
    }
    for (i = 0; i < (this._discUnder || []).length; i++) {
        if (this._discUnder[i]) this._discUnder[i].setVisible(true);
    }
};

/**
 * LAT LA BAI THAI DAU VAN: nghi mot nhip, lat la tren cung cua u bai, roi dua
 * no sang chong bai thai.
 *
 * 20/09 (anh chot trinh tu day du): u bai + o nen hien -> nghi -> chia bai ->
 * nghi 0,5 s -> LAT la tren cung cua u -> dua sang chong bai thai -> vao luot.
 *
 * Truoc nhip nay la bai thai chi "co san" o cho cua no sau khi chia - nguoi choi
 * khong he thay no den tu dau. Bay gio no den tu dung cho no phai den: dinh u.
 *
 * `deck` la chong tam cua `_tgDeckStack`, dang con HAI la: la tren se lat, la
 * duoi la cho cua `_stockSp`.
 */
TgKit.table._tgFlipFirstDiscard = function (deck, cb) {
    var self = this, st = this.state;
    var up = (st && st.discard && st.discard.length)
           ? st.discard[st.discard.length - 1] : undefined;
    if (up === undefined) { if (cb) cb(); return; }
    var S = this.midS || this.sMid || 0.7;
    var x0 = (this.stockX !== undefined) ? this.stockX : this.W / 2;
    var y0 = (this.midY !== undefined) ? this.midY : this.H / 2;
    // Dinh chong: la thu hai (chi so 1) - la thu nhat la cho cua `_stockSp`.
    var top = (deck && deck.children && deck.children.length > 1) ? deck.children[1] : null;
    var dy = top ? top.getPositionY() : 0;

    var back = new CardSprite(-1, false);
    back.setScale(S);
    back.setPosition(x0, y0 + dy);
    this.addChild(back, CardTable.Z_POPUP - 1);
    var face = new CardSprite(up, true);
    face.setScale(0.02, S);
    face.setPosition(x0, y0 + dy);
    face.setVisible(false);
    this.addChild(face, CardTable.Z_POPUP - 1);
    if (top) top.setVisible(false);

    back.runAction(cc.sequence(
        cc.delayTime(TgKit.DEAL_PAUSE),
        // Lat = bop be ngang ve 0 roi mo ra bang MAT KIA. Hai sprite chu khong
        // mot: CardSprite khong doi duoc mat sau khi dung.
        cc.scaleTo(0.12, 0.02, S),
        cc.callFunc(function () {
            back.setVisible(false);
            face.setVisible(true);
            face.runAction(cc.sequence(
                cc.scaleTo(0.12, S, S),
                cc.delayTime(0.08),
                cc.moveTo(0.30, self.discX, self.midY).easing(cc.easeSineOut()),
                cc.callFunc(function () {
                    // Goi `cb` TRUOC khi bo sprite tam: ban dung la that ngay
                    // dung cho nay, nen mat khong thay mot khung trong.
                    if (cb) cb();
                    back.removeFromParent(true);
                    face.removeFromParent(true);
                })));
        })));
};

/**
 * O NEN giua ban (`_pileZone`) - bat/tat va NHO lai.
 *
 * 20/09 (anh chot): "khi vao game chua hien slot nen o giua ban, khi bo bai bat
 * dau action hien thi moi hien slot nen". O nen la cho DAT bo bai; bay no ra khi
 * chua co bo bai nao la bay mot cai khung rong giua ban trong suot man ghep tran.
 *
 * `_pileShown` phai nho lai vi `_layout` cua ca ba ban DUNG LAI `_pileZone`
 * moi lan bo cuc doi (xoay man, banner len xuong) - node moi mac dinh la hien,
 * nen khong nho thi o nen tu nhien hien lai giua man tim nguoi.
 */
TgKit.table._tgPileShow = function (on) {
    this._pileShown = !!on;
    if (this._pileZone) this._pileZone.setVisible(!!on);
};

/**
 * CHONG NOC cao dan roi voi dan trong luc chia (anh chot 20/09: "de chong bai
 * cao roi giam dan, tham khao game hearts").
 *
 * Hearts / Spades / Pusoy Dos khong co noc nen da lam the tu 16/09 - chong tam
 * giua ban voi theo nhip chia. Ba ban CO noc (Tonk / Tongits / Gin) truoc day
 * chi phong to DUNG MOT la: nhin ra mot mieng bia mong, khong ra bo bai.
 *
 * Khac mot diem voi Hearts: o day chong KHONG voi het. No dung lai o `nLeft` la,
 * va ba ban CO noc deu goi voi `nLeft = 1` - chia toi la cuoi cung thi chong
 * con dung MOT la, va la do chinh la `_stockSp` se thay cho. Nho the khong co
 * buoc nhay nao giua chong tam va la noc that, va huy hieu dem la (treo tren
 * `_stockSp`) cung chi hien tu luc chia xong.
 *
 * Tra ve node chong de nguoi goi tu huy.
 */
TgKit.table._tgDeckStack = function (nDeal, nLeft, gap, lead) {
    var i;
    var fromX = (this.stockX !== undefined) ? this.stockX : this.W / 2;
    var fromY = (this.midY !== undefined) ? this.midY : this.H / 2;
    nLeft = Math.max(0, nLeft | 0);
    var nDeck = Math.max(1, (nDeal | 0) + nLeft);
    var ds = this.midS || this.sMid || 0.7;
    // Cung tran chieu cao voi chong cua Hearts (TgKit.DEAL_DECK_H) de ca tam
    // game nhin day nhu nhau.
    var dgap = Math.min(TgKit.DEAL_DECK_H / 45, TgKit.DEAL_DECK_H / nDeck);
    var node = new cc.Node(), kids = [];
    for (i = 0; i < nDeck; i++) {
        var dc = new CardSprite(-1, false);
        dc.setScale(ds);
        dc.setPosition(0, i * dgap);
        node.addChild(dc, i);
        kids.push(dc);
    }
    node.setPosition(fromX, fromY);
    node.setScale(0.05);
    // Ngay DUOI la dinh noc, nhung tren o nen (`_pileZone` o z 1).
    var z = (this._stockSp && this._stockSp.getLocalZOrder) ?
            Math.max(2, this._stockSp.getLocalZOrder()) : 2;
    this.addChild(node, z);
    node.runAction(cc.sequence(cc.scaleTo(0.26, 1.12).easing(cc.easeSineOut()),
                               cc.scaleTo(0.1, 1)));
    // La thu i (dem tu DUOI len) bien mat khi da chia xong la thu (nDeck-1-i).
    // La duoi `nLeft` la phan noc con lai - khong bao gio bien mat.
    for (i = nLeft; i < nDeck; i++) {
        kids[i].runAction(cc.sequence(cc.delayTime(lead + gap * (nDeck - 1 - i)), cc.hide()));
    }
    return node;
};

TgKit.table._tgDealFx = function (cb) {
    var self = this, W = this.W, H = this.H, k, i;
    var fromX = (this.stockX !== undefined) ? this.stockX : W / 2;
    var fromY = (this.midY !== undefined) ? this.midY : H / 2;
    // 29/09 (anh chot Hearts/Spades "chong bai chia cho thap xuong giong Pusoy
    // Dos"): ban khai `_tgDealDY` (lech y) / `_tgDealS` (ty le chong) thi dung.
    if (this._tgDealDY) fromY += this._tgDealDY;
    var handY = (this.handY !== undefined) ? this.handY : -999;
    var mine = [];
    if (this.sp && !(this.sp instanceof Array)) {
        for (k in this.sp) {
            var q = this.sp[k];
            // 14/09: ke ca la UP (Spades hoi Blind Nil truoc khi lat) - van bay ra roi 'lat' (chi doi scale x).
            if (q && q.getParent && q.getParent() && Math.abs(q.getPositionY() - handY) < 40) mine.push(q);
        }
    }
    mine.sort(function (a, b) { return a.getPositionX() - b.getPositionX(); });
    var lists = [mine], seats = [0];
    var opp = this.oppSp || [];
    if (opp.length && !(opp[0] instanceof Array)) { lists.push(opp.slice()); seats.push(1); }
    else for (i = 0; i < opp.length; i++) if (opp[i] && opp[i].length) { lists.push(opp[i].slice()); seats.push(i); }
    // 28/09 (anh soi, ca 8 game): bot chi co MOT la up tuong trung + huy hieu so
    // la (Tongits / Gin / Pusoy Dos / Hearts / Spades) nen truoc day moi bot chi
    // thay bay MOT la. Nay bay DU so la trong tay bot: so la lay tu
    // `state.hands[ghe]` (ban co the ghi de `_tgDealNeed(ghe, soSpriteDangCo)`),
    // la thua la la TAM ("ghost") bay vao dung o cua la up roi bien mat khi
    // chia xong. Chong bai tam (`seq.length`) vi the cung dem DU so la tren ban.
    var hands = (this.state && this.state.hands) || null;
    for (i = 1; i < lists.length; i++) {
        var need = lists[i].length, seatI = seats[i];
        if (this._tgDealNeed) need = this._tgDealNeed(seatI, need);
        else if (hands && hands[seatI] && hands[seatI].length > need) need = hands[seatI].length;
        var last = lists[i][lists[i].length - 1];
        while (lists[i].length < need) {
            lists[i].push({ ghost: true, x: last.getPositionX(), y: last.getPositionY(), s: last.getScale() || 1 });
        }
    }
    var seq = [], m = 0;
    for (i = 0; i < lists.length; i++) if (lists[i].length > m) m = lists[i].length;
    for (k = 0; k < m; k++) for (i = 0; i < lists.length; i++) if (k < lists[i].length) seq.push({ sp: lists[i][k], me: i === 0, idx: k });
    if (!seq.length) { if (cb) cb(); return; }
    var GAP = TgKit.DEAL_GAP, FLY = TgKit.DEAL_FLY, temps = [], myTemps = [], deckKids = null;
    // 28/09: nhieu la hon truoc (52 la o Pusoy Dos / Hearts / Spades) thi ep khe
    // giua hai la de ca vong chia khong qua `DEAL_MAX` giay.
    if (GAP * seq.length > (TgKit.DEAL_MAX || 3.0)) GAP = (TgKit.DEAL_MAX || 3.0) / seq.length;
    // 14/09 (anh chot): bo bai (noc) NO RA giua ban truoc, dung mot nhip, roi moi
    // chia. Ban co this._stockSp (Tongits/Gin/Tonk) thi dung no; khong thi thoi.
    var lead = 0, tempDeck = null, stockBack = null;
    // 20/09: an sach cum giua ban truoc (la bai thai co the da duoc `_syncAll`
    // dung lai tu truoc man chao van), roi bat RIENG o nen len.
    this._tgHideCenter();
    this._tgPileShow(true);
    // Dieu kien la "ban CO noc", khong phai "la noc dang hien": tu 20/09 ca ba
    // ban deu an u bai tu dau van (no chi hien lai khi chia xong), nen hoi
    // `isVisible()` la luon roi nham sang nhanh cua Hearts.
    if (this._stockSp && this.state && this.state.stock) {
        // 20/09 (anh chot lan 2): "chong bai tinh toan du day de khi chia xong
        // la cuoi cung la con dung 1 la, va sau do hien so luong la".
        //
        // Nen chong voi xuong con DUNG MOT la - la do chinh la `_stockSp` se
        // thay cho. Truoc day no dung lai o do day noc that (32 la o Gin) nen
        // mat thay chong "tu nhien dung voi", doc ra gia. Huy hieu dem la treo
        // tren `_stockSp` nen no cung chi hien tu luc do.
        this._stockSp.setVisible(false);
        stockBack = this._stockSp;
        // HAI la chu khong mot: la duoi la cho cua `_stockSp`, la tren la la
        // se duoc LAT thanh bai thai (xem `_tgFlipFirstDiscard`).
        tempDeck = this._tgDeckStack(seq.length, 2, GAP, TgKit.DEAL_LEAD);
        lead = TgKit.DEAL_LEAD;
    } else {
        // 15/09 (anh chot): ban KHONG co noc (Pusoy Dos, Hearts, Spades) thi dung
        // mot chong bai TAM giua ban no ra, la bay tu do, chia xong chong thu lai.
        // Truoc day la bay ra "tu hu vo".
        // 16/09 (anh chot): chong bai co DUNG so la sap chia, moi la lech nhau
        // mot ti THEO TRUC Y (x bang nhau) cho ra cam giac day; chia toi dau
        // chong voi toi do (la tren cung bien mat dung nhip la bay ra), chia
        // xong la chong het sach.
        tempDeck = new cc.Node();
        var ds = this._tgDealS || this.midS || this.trickS || 0.7;
        // `_tgDeckN` = so la THAT trong bo (Hearts/Spades 52, Pusoy Dos 13 x so
        // nguoi). Khong khai thi lay dung so sprite se bay ra.
        var nDeck = this._tgDeckN || seq.length;
        // 17/09 (anh soi, Pusoy Dos): chong nay cao qua - ha xuong con MOT NUA
        // (28 -> 14 px, tran moi la 0,62 -> 0,31). Dung chung voi Hearts/Spades,
        // ca ba deu chia 52 la nen deu cao nhu nhau.
        var dgap = Math.min(TgKit.DEAL_DECK_H / 45, TgKit.DEAL_DECK_H / Math.max(1, nDeck));
        var deckKids = [];
        for (i = 0; i < nDeck; i++) {
            var dc = new CardSprite(-1, false);
            dc.setScale(ds);
            dc.setPosition(0, i * dgap);
            tempDeck.addChild(dc, i);
            deckKids.push(dc);
        }
        tempDeck.setPosition(fromX, fromY);
        tempDeck.setScale(0.05);
        this.addChild(tempDeck, CardTable.Z_POPUP - 2);
        tempDeck.runAction(cc.sequence(cc.scaleTo(0.26, 1.12).easing(cc.easeSineOut()), cc.scaleTo(0.1, 1)));
        lead = TgKit.DEAL_LEAD;
        // Chong VOI DAN theo nhip chia: la thu i (dem tu duoi len) bien mat khi
        // da chia toi la thu `stp` - chia het `seq.length` la thi chong sach.
        for (i = 0; i < deckKids.length; i++) {
            var stp = Math.ceil((deckKids.length - i) * seq.length / deckKids.length) - 1;
            deckKids[i].runAction(cc.sequence(cc.delayTime(lead + GAP * stp), cc.hide()));
        }
    }
    for (i = 0; i < seq.length; i++) {
        (function (d, n) {
            var real = d.sp, tx, ty, ts;
            if (real.ghost) { tx = real.x; ty = real.y; ts = real.s; }
            else {
                real.setVisible(false);
                tx = real.getPositionX(); ty = real.getPositionY(); ts = real.getScale() || 1;
            }
            var t = new CardSprite(-1, false);
            t.setScale(ts * 0.8);
            t.setRotation((tx < fromX - 1) ? -24 : (tx > fromX + 1 ? 24 : 0));
            t.setPosition(fromX, fromY);
            t.setVisible(false);
            self.addChild(t, CardTable.Z_POPUP - 1);
            temps.push(t);
            if (d.me) myTemps.push({ t: t, real: real, s: ts });
            t.runAction(cc.sequence(
                cc.delayTime(lead + GAP * n), cc.show(),
                cc.spawn(cc.moveTo(FLY, tx, ty).easing(cc.easeSineOut()),
                         cc.scaleTo(FLY, ts).easing(cc.easeSineOut()),
                         cc.rotateTo(FLY * 0.8, 0))));
        })(seq[i], i);
    }
    var wait = lead + GAP * seq.length + FLY + 0.1;
    this.scheduleOnce(function () {
        if (!self.getParent()) return;
        if (tempDeck && stockBack) {
            // Ban CO noc: chong tam O LAI cho toi khi man lat la bai thai xong
            // (`_tgFlipFirstDiscard` can la tren cung cua no). Xem cuoi ham.
        } else if (tempDeck) {
            tempDeck.runAction(cc.sequence(cc.scaleTo(0.2, 0.05).easing(cc.easeSineIn()), cc.removeSelf()));
        }
        // Bot: bo la tam, hien sprite that. Minh: lat lan luot trai -> phai.
        for (var j = 0; j < seq.length; j++) if (!seq[j].me && !seq[j].sp.ghost) { seq[j].sp.setVisible(true); }
        for (j = 0; j < temps.length; j++) {
            var isMine = false;
            for (var u = 0; u < myTemps.length; u++) if (myTemps[u].t === temps[j]) { isMine = true; break; }
            if (!isMine) temps[j].removeFromParent(true);
        }
        var FL = 0.07, STEP = 0.06;
        for (j = 0; j < myTemps.length; j++) {
            (function (e, n) {
                e.t.runAction(cc.sequence(
                    cc.delayTime(STEP * n),
                    cc.scaleTo(FL, 0.02, e.s),
                    cc.callFunc(function () {
                        e.t.removeFromParent(true);
                        e.real.setVisible(true);
                        e.real.setScale(0.02, e.s);
                        e.real.runAction(cc.scaleTo(FL, e.s, e.s));
                    })));
            })(myTemps[j], j);
        }
        self.scheduleOnce(function () {
            if (!self.getParent()) return;
            // Ban khong co noc (Hearts / Spades / Pusoy Dos): xong la xong.
            if (!tempDeck || !stockBack) { if (cb) cb(); return; }
            // Ban CO noc: nghi mot nhip, lat la tren cung cua u thanh bai thai,
            // dua no sang chong bai thai, ROI moi vao luot (anh chot 20/09).
            self._tgFlipFirstDiscard(tempDeck, function () {
                tempDeck.removeFromParent(true);
                stockBack.setVisible(true);
                if (cb) cb();
                // SAU `cb`: ban vua dung lai cum giua ban tu `state`, gio moi
                // bat no hien - khong thi la bai thai nam dung cho ma vo hinh.
                self._tgShowCenter();
            });
        }, STEP * myTemps.length + FL * 2 + 0.15);
    }, wait);
};

/* -- 2. cheat ------------------------------------------------------------------ */

/**
 * Bo bai da sap: goi NGAY TRUOC khi state chia (ctor / newHand / deal). `map`
 * = mang theo ghe, moi ghe la danh sach VI TRI trong bo bai 52 la ma ghe do se
 * nhan (theo dung cach chia cua game - moi ban tu khai _tgDealMap). Boc
 * CardRng.prototype.deck DUNG MOT LAN: lay bo bai that roi hoan vi de la da
 * chon roi vao dung vi tri. Khong co la nao duoc chon thi khong lam gi.
 */
/**
 * Bang bai xep truoc: { ghe: [id...] }.
 *
 * 17/09 (anh chot): kich ban nay **KHONG con la mot-van-roi-thoi**. No duoc GHI
 * XUONG MAY (localStorage, mot khoa moi game) va ap cho MOI van sau, cho toi khi
 * bam CLEAR. Nho the moi soi duoc mot the bai qua nhieu van lien tiep.
 */
TgKit.table._tgRigKey = function () { return 'tgrig_' + (this.game || 'tg'); };

TgKit.table._tgRig = function () {
    // Ten thuoc tinh phai KHAC ten ham: khong co scene thi `h` chinh la ban choi,
    // ma `this._tgRig` la HAM nay - kiem "chua co thi nap" se luon thay co.
    var h = this.scene || this;
    if (!h._tgRigMap) h._tgRigMap = this._tgRigLoad();
    return h._tgRigMap;
};

TgKit.table._tgRigLoad = function () {
    try {
        var raw = cc.sys.localStorage.getItem(this._tgRigKey());
        if (!raw) return {};
        var o = JSON.parse(raw), out = {}, k;
        for (k in o) {
            if (!o.hasOwnProperty(k) || !o[k] || !o[k].length) continue;
            out[k] = o[k].slice();
        }
        return out;
    } catch (e) { return {}; }
};

TgKit.table._tgRigSave = function () {
    try { cc.sys.localStorage.setItem(this._tgRigKey(), JSON.stringify(this._tgRig())); }
    catch (e) { cc.log('TG: khong ghi duoc kich ban cheat - ' + e); }
};

/**
 * 20/09 (anh chot): CLEAR o bang cheat co hai nghia tuy theo dang chon ghe nao
 * - xoa rieng ghe do, hay xoa sach ca bang. Ham nay lo nua thu nhat.
 */
TgKit.table._tgRigClearSeat = function (seat) {
    var r = this._tgRig();
    if (r && r[seat]) delete r[seat];
    this._tgRigSave();
};

TgKit.table._tgRigClear = function () {
    var r = this._tgRig();
    for (var k in r) if (r.hasOwnProperty(k)) delete r[k];
    this._tgRigSave();
};

TgKit.table._tgRigHook = function (map) {
    var rig = this._tgRig();
    var pairs = [], seat, j, k;
    for (seat in rig) {
        if (!rig.hasOwnProperty(seat) || !rig[seat] || !rig[seat].length) continue;
        var idxs = (map && map[seat | 0]) || [];
        // THUA so voi luat thi lay NHUNG LA DAU TIEN (vong lap dung o `idxs`);
        // THIEU thi phan con lai cua tay bai van do bo bai xao ra - ngau nhien.
        for (k = 0, j = 0; k < rig[seat].length && j < idxs.length; k++, j++) {
            pairs.push([rig[seat][k], idxs[j]]);
        }
    }
    // 17/09: KHONG xoa kich ban nua - giu cho ca nhung van sau.
    if (!pairs.length) return;
    if (!TgKit._rngDeck0) TgKit._rngDeck0 = CardRng.prototype.deck;
    var orig = TgKit._rngDeck0;
    CardRng.prototype.deck = function () {
        CardRng.prototype.deck = orig;
        var deck = orig.apply(this, arguments);
        for (var p = 0; p < pairs.length; p++) {
            var card = pairs[p][0], idx = pairs[p][1];
            var pos = deck.indexOf(card);
            if (pos < 0 || pos === idx || idx >= deck.length) continue;
            var v = deck[idx]; deck[idx] = card; deck[pos] = v;
        }
        return deck;
    };
    cc.log(((this.game || 'TG').toUpperCase()) + ': cheat xep ' + pairs.length + ' la cho van nay');
};

/** Bang CHEAT: sua coin + keo la vao ghe (van sau). Chi khi TgKit.cheatOn(). */
TgKit.table._tgCheat = function () {
    var self = this, W = this.W, H = this.H, i, s;
    var n = this._seat ? this._seat.length : 2;
    var pw = Math.min(W - 16, 860), ph = Math.min(H - 12, 480);
    var panel = TgKit.panel(this, pw, ph);
    var node = panel.node;
    var px = panel.x, py = panel.y;
    var tt = TonkUi.text('CHEAT', 26, { color: TgKit.c(TgKit.GOLD) });
    tt.setPosition(px + pw / 2, py + ph - 26);
    node.addChild(tt, 2);

    // Coin.
    var lbCoin = TonkUi.text('', 20, { color: TgKit.c(TgKit.GOLD), ax: 0 });
    lbCoin.setPosition(px + 24, py + ph - 62);
    node.addChild(lbCoin, 2);
    var syncCoin = function () { lbCoin.setString('COINS  ' + CardProfile.coins()); self.refreshCoins(); };
    var steps = [-500, 500, 5000], bx = px + 250;
    for (i = 0; i < steps.length; i++) {
        (function (d) {
            var b = TgKit.button(self, (d > 0 ? '+' : '') + d, 96, 34, function () {
                CardProfile.addCoins(d); CardProfile.flush(); syncCoin();
            }, node, { skin: d > 0 ? 'green' : 'purple', size: 15 });
            b.setPosition(bx, py + ph - 62);
            bx += 104;
        })(steps[i]);
    }
    syncCoin();
    // 17/09: luoi to len thi cot ghe lan sang trai, dong nay dai qua bi cat duoi -
    // rut gon cho gon trong be ngang con lai.
    var note = TonkUi.text('PICK A SEAT, TAP CARDS TO SEND. TAP A PLACED CARD TO REMOVE. SAVED AND REUSED EVERY HAND UNTIL CLEARED.', 11,
                           { color: TgKit.c(TgKit.INK2), ax: 0 });
    note.setPosition(px + 24, py + ph - 88);
    node.addChild(note, 2);

    // Luoi 52 la.
    // 17/09 (anh chot): day la cho PHAI BAM TRUNG nen keo TO han (0,34 -> 0,48);
    // cot ghe ben phai chi la cho xem lai nen thu nho lai nhuong be ngang.
    var GS = 0.48, gw = CardSprite.W * GS, gh = CardSprite.H * GS;
    var stepX = 44, stepY = 56;
    var gx0 = px + 24 + gw / 2, gy0 = py + ph - 108 - gh / 2;
    var gridHit = [], gridSp = [];
    for (s = 0; s < 4; s++) {
        for (i = 0; i < 13; i++) {
            var id = s * 13 + i;
            var sp = new CardSprite(id, true);
            sp.setScale(GS);
            var gx = gx0 + i * stepX, gy = gy0 - s * stepY;
            sp.setPosition(gx, gy);
            node.addChild(sp, 3);
            gridSp[id] = sp;
            gridHit.push({ id: id, rect: cc.rect(gx - stepX / 2, gy - gh / 2, stepX, gh) });
        }
    }

    // Ghe ben phai: avatar + ten + hang la da xep.
    // Bat dau ngay sau mep phai cua luoi (12 buoc + be ngang mot la) chu khong
    // con tinh theo 13 buoc - luoi to len thi cong thuc cu day cot ghe ra ngoai.
    var rx = px + 24 + 12 * stepX + gw + 18, rw = pw - (rx - px) - 16;
    var top = py + ph - 100, bottom = py + 60;
    var rowH = Math.floor((top - bottom) / n);
    var RS = 0.19, rcw = CardSprite.W * RS, rch = CardSprite.H * RS, rstep = 13;
    var seatHit = [], rigSprites = [], rigHit = [], seatPlate = [];
    // 20/09 (anh chot): -1 = KHONG ghe nao dang chon. Van mo bang voi ghe 0
    // dang chon nhu nep cu (17/09 "chon ghe truoc roi bam la"), nhung cham ra
    // cho trong la bo chon het.
    var selSeat = 0;
    for (s = 0; s < n; s++) {
        var ry = top - s * rowH - rowH / 2;
        var key = (s === 0) ? 'avatar_me' : ((self.avKeys && self.avKeys[s]) || (self._seat[s] && self._seat[s].avKey) || 'avatar_me');
        var av = TonkUi.icon(key, 40, 40);
        av.setPosition(rx + 22, ry + 8);
        node.addChild(av, 3);
        var nm = TonkUi.text((self.names && self.names[s]) || (s === 0 ? 'YOU' : 'SEAT ' + s), 13,
                             { color: TgKit.seatColor(s), ax: 0 });
        nm.setPosition(rx + 48, ry + 18);
        node.addChild(nm, 3);
        var plate = TonkUi.slice('plate', rw, rowH - 6);
        plate.setPosition(rx + rw / 2, ry);
        plate.setOpacity(120);
        node.addChild(plate, 2);
        seatPlate.push(plate);
        seatHit.push({ seat: s, rect: cc.rect(rx, ry - rowH / 2, rw, rowH), x0: rx + 48 + rcw / 2, y: ry - 6 });
    }
    // Khung vang quanh ghe DANG CHON (anh chot 17/09: chon ghe truoc, roi bam la).
    // `bClear` dung o day de `drawSel` doi duoc nhan nut; nut thuc su dung o duoi.
    var bClear = null;
    var selDn = new cc.DrawNode();
    node.addChild(selDn, 5);
    var drawSel = function () {
        selDn.clear();
        // Tra MOI tam ve mo TRUOC roi moi ve khung - thu tu nay quan trong: neu
        // thoat som khi selSeat = -1 (khong chon ai) thi cai tam vua bo chon van
        // con sang, nhin nhu no van dang duoc chon.
        for (var q = 0; q < seatPlate.length; q++) seatPlate[q].setOpacity(q === selSeat ? 190 : 100);
        if (bClear) bClear.setLabel(selSeat >= 0 ? 'CLEAR SEAT' : 'CLEAR ALL');
        var h2 = seatHit[selSeat];
        if (!h2) return;
        CardTable.roundRect(selDn, h2.rect.x - 2, h2.rect.y + 1, h2.rect.width + 4, h2.rect.height - 2,
                            8, cc.color(0, 0, 0, 0), cc.color(255, 214, 0, 255));
    };
    var refreshRig = function () {
        for (var q = 0; q < rigSprites.length; q++) rigSprites[q].removeFromParent(true);
        rigSprites = []; rigHit = [];
        // La da day cho mot ghe thi BIEN khoi luoi 52 la ben trai (anh chot).
        var used = {}, kk, uu;
        var rg = self._tgRig();
        for (kk in rg) {
            if (!rg.hasOwnProperty(kk) || !rg[kk]) continue;
            for (uu = 0; uu < rg[kk].length; uu++) used[rg[kk][uu]] = 1;
        }
        for (uu = 0; uu < 52; uu++) if (gridSp[uu]) gridSp[uu].setVisible(!used[uu]);
        for (uu = 0; uu < gridHit.length; uu++) gridHit[uu].off = !!used[gridHit[uu].id];
        drawSel();
        self._tgRigSave();
        for (var t = 0; t < seatHit.length; t++) {
            var list = self._tgRig()[seatHit[t].seat] || [];
            for (var k = 0; k < list.length; k++) {
                var cs = new CardSprite(list[k], true);
                cs.setScale(RS);
                var cx = seatHit[t].x0 + k * rstep, cy = seatHit[t].y;
                cs.setPosition(cx, cy);
                node.addChild(cs, 4 + k);
                rigSprites.push(cs);
                rigHit.push({ seat: seatHit[t].seat, id: list[k],
                              rect: cc.rect(cx - rstep / 2, cy - rch / 2, (k === list.length - 1) ? rcw : rstep, rch) });
            }
        }
    };
    drawSel();
    refreshRig();

    // Nut.
    // 20/09 (anh chot): dang chon mot ghe -> CHI xoa bai cua ghe do; khong chon
    // ghe nao -> xoa sach. Nhan nut doi theo (`drawSel`) chu khong de mot cai
    // nut lam hai viec ma khong noi ra.
    bClear = TgKit.button(this, 'CLEAR ALL', 150, 42, function () {
        if (selSeat >= 0) self._tgRigClearSeat(selSeat);
        else self._tgRigClear();
        refreshRig();
    }, node, { skin: 'purple', size: 17 });
    bClear.setPosition(px + pw / 2 - 90, py + 32);
    drawSel();   // nut vua ra doi sau `drawSel` dau tien - dat lai nhan cho dung
    node._onBack = function () { node.removeFromParent(true); };   // 02/10: back = CLOSE
    var bClose = TgKit.button(this, 'CLOSE', 150, 42, function () { node.removeFromParent(true); },
                              node, { skin: 'orange', size: 17 });
    bClose.setPosition(px + pw / 2 + 90, py + 32);

    // Keo tha: listener rieng tren mot node con o tren cung (nhan cham truoc
    // listener nuot cua panel).
    var layer = new cc.Node();
    node.addChild(layer, 50);
    var ghost = null, ghostId = -1;
    var hit = function (list, p) {
        for (var q = list.length - 1; q >= 0; q--) {
            if (list[q].off) continue;
            if (cc.rectContainsPoint(list[q].rect, p)) return list[q];
        }
        return null;
    };
    /** Day mot la cho ghe `seat`. Tra ve false khi ghe da day. */
    var give = function (id, seat) {
        var maxN = self.tgDefs.RIG_MAX || TgKit.RIG_MAX, rig = self._tgRig(), k2;
        for (k2 in rig) {
            if (!rig.hasOwnProperty(k2)) continue;
            var at2 = rig[k2].indexOf(id);
            if (at2 >= 0) rig[k2].splice(at2, 1);
        }
        if (!rig[seat]) rig[seat] = [];
        if (rig[seat].length >= maxN) { self._toast('SEAT FULL'); refreshRig(); return false; }
        rig[seat].push(id);
        refreshRig();
        return true;
    };
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (t) {
            var p = t.getLocation();
            var g = hit(gridHit, p);
            if (g) {
                ghostId = g.id;
                ghost = new CardSprite(g.id, true);
                ghost.setScale(GS * 1.2);
                ghost.setPosition(p.x, p.y);
                node.addChild(ghost, 60);
                return true;
            }
            var r = hit(rigHit, p);
            if (r) {
                var arr = self._tgRig()[r.seat] || [];
                var at = arr.indexOf(r.id);
                if (at >= 0) arr.splice(at, 1);
                refreshRig();
                return true;
            }
            var sh0 = hit(seatHit, p);
            if (sh0) {
                // 20/09 nhip 2 (anh chot lai): BAT/TAT ngay tren chinh o ghe -
                // cham vao ghe dang chon thi bo chon, cham ghe khac thi chuyen
                // sang ghe do.
                //
                // Nhip 1 em cho "cham ra cho trong = bo chon", anh bo: cho trong
                // trong bang nay khong phai mot vung ro rang (giua luoi 52 la,
                // duoi hang nut, quanh cot ghe deu la "cho trong"), nen no vua
                // kho tim vua de bo chon nham khi truot tay.
                selSeat = (selSeat === sh0.seat) ? -1 : sh0.seat;
                drawSel();
                return true;
            }
            return false;
        },
        onTouchMoved: function (t) {
            if (ghost) ghost.setPosition(t.getLocation().x, t.getLocation().y);
        },
        onTouchEnded: function (t) {
            if (!ghost) return;
            var p = t.getLocation();
            ghost.removeFromParent(true); ghost = null;
            // Tha dung vao mot ghe thi vao ghe do; BAM mot phat (tha ra ngoai)
            // thi vao GHE DANG CHON - duong nhanh anh chot 17/09.
            var sh = hit(seatHit, p);
            // Khong chon ghe nao ma tha ra ngoai -> khong co dich, bo qua (truoc
            // day `selSeat` luon >= 0 nen duong nay chua bao gio can nghi den).
            if (!sh && selSeat < 0) { self._toast('PICK A SEAT FIRST'); return; }
            give(ghostId, sh ? sh.seat : selSeat);
        },
        onTouchCancelled: function () { if (ghost) { ghost.removeFromParent(true); ghost = null; } }
    }), layer);
    return node;
};

/* -- 5. luat co hinh ------------------------------------------------------------ */

/**
 * `this.rulesPages` = [{ title, lines:[...], rows:[{ cards:[id...], cap:'' }] }].
 * Trai: chu; phai: hang la bai that (CardSprite) + chu thich. Co nut < > .
 */
// Mau TIEU DE MUC trong bang luat - khac han tieu de bang (vang) va chu (trang).
TgKit.RULE_H = cc.color(122, 226, 190);

TgKit.table._tgRulesPages = function () {
    var self = this, pages = this.rulesPages, W = this.W, H = this.H;
    var pw = Math.min(W - 16, 720), ph = Math.min(H - 12, 486);
    var panel = TgKit.panel(this, pw, ph);
    var node = panel.node, px = panel.x, py = panel.y;
    var page = 0, body = null;
    var tt = TonkUi.text('', 26, { color: TgKit.c(TgKit.GOLD) });
    tt.setPosition(px + pw / 2, py + ph - 28);
    node.addChild(tt, 2);
    var lbPage = TonkUi.text('', 14, { color: TgKit.c(TgKit.INK2) });
    lbPage.setPosition(px + pw / 2, py + 76);
    node.addChild(lbPage, 2);
    var CS = 0.46, cw = CardSprite.W * CS, ch = CardSprite.H * CS, cstep = 30;
    var render = function () {
        if (body) body.removeFromParent(true);
        body = new cc.Node();
        node.addChild(body, 3);
        var pg = pages[page];
        tt.setString(pg.title || 'RULES');
        lbPage.setString((page + 1) + ' / ' + pages.length);
        var rows = pg.rows || [], r, k, sp, cap;

        /* 17/09 (anh chot): kieu trang MOI - `blocks`. Mot trang la HAI COT, moi
         * cot la mot day KHOI xep tu tren xuong; bo ve tu do chieu cao tung khoi:
         *
         *   { h: 'TIEU DE' }                       tieu de muc, chu vang
         *   { t: 'mot doan chu' }                  chu thuong, tu xuong dong
         *   { lab: 'PAIR', cards: [...], note: '' } NHAN + HANG BAI THAT (+ ghi chu)
         *
         * Nho `cards` ma moi tho bai (doi, ba, sanh, thung...) deu co hinh minh
         * hoa nam ngay canh ten no. Trang nao khong khai `blocks` thi di duong cu.
         */
        if (pg.blocks || pg.head || pg.tail) {
            // Bai trong bang luat: doc duoc so o goc, chom de len nhau nhu cam tren tay.
            var RS = 0.33, rw = CardSprite.W * RS, rh = CardSprite.H * RS, rstep = rw - 6;
            var LABW = 108;
            /* 20/09 (anh: "rules 8 game ngang de size font to hon 1 chut, dam
             * bao de doc va ko de len phan button ben duoi").
             *
             * Hai ve cua cung mot yeu cau va chung CHONG NHAU: co chu to len thi
             * trang cao len, ma trang cao len thi day xuong de len hang nut.
             * Nen khong the chi sua may con so co chu - phai co cai DO.
             *
             * `FZ` la he so co chu chung. Dung bo so moi (to hon bo cu ~8-13%)
             * o FZ = 1, ve thu, roi DO day trang vua ve duoc; con tran xuong
             * duoi san thi ha FZ 6% va ve lai, toi da nam luot. Trang ngan (hau
             * het) giu nguyen co to; chi trang nao dac chu moi tu co lai - va
             * van to hon hoac bang ban cu.
             *
             * San = `py + 96`: so trang o `py + 76`, hai nut lat o duoi no.
             */
            var FZ = 1;
            var FS = function (n) { return Math.max(9, Math.round(n * FZ)); };

            /* Ve mot day khoi tu tren xuong, tra ve day cuoi cung. */
            var draw = function (list, x0, wid, yTop) {
                var yy = yTop, q;
                for (q = 0; q < (list || []).length; q++) {
                    var b = list[q];
                    if (b.gap !== undefined) { yy -= b.gap; continue; }
                    if (b.h !== undefined) {
                        // 17/09 (anh chot): tieu de muc doi MAU khac han tieu de
                        // bang (vang) va chu thuong (trang) - bat mat ngay.
                        var hl = TonkUi.text(b.h, FS(17), { color: TgKit.RULE_H, ax: 0 });
                        hl.setPosition(x0, yy - 10);
                        body.addChild(hl, 3);
                        yy -= FS(17) + 11;
                        continue;
                    }
                    if (b.h2 !== undefined) {
                        var h2 = TonkUi.text(b.h2, FS(13), { color: TgKit.c(TgKit.INK2), ax: 0 });
                        h2.setPosition(x0, yy - 8);
                        body.addChild(h2, 3);
                        yy -= FS(13) + 8;
                        continue;
                    }
                    if (b.r) {
                        /* 17/09 (anh chot): HANG CAN COT. Font trong game la font
                         * ti le nen khong the can bang dau cach - moi o phai dat
                         * o TOA DO X rieng. Moi o: { x, t, gold, coin, size }.
                         *   gold  chu vang (dung cho so tien cuoi cung)
                         *   coin  dinh icon xu ngay sau chu
                         */
                        // 17/09 (anh soi: "CARDS LEFT kho nhin voi 1 to 9 ben duoi"):
                        //   `head: true` -> ca hang la TIEU DE COT: doi mau, co chu
                        //                   nho hon, va co mot vach mong gach chan;
                        //   `ind: n`     -> ca hang lui vao trong n px, de cac dong
                        //                   du lieu thut vao so voi tieu de.
                        var rh2 = 0, c2, hdr = !!b.head, ind = b.ind || 0, maxR = 0;
                        for (c2 = 0; c2 < b.r.length; c2++) {
                            var cel = b.r[c2];
                            var fz = FS(cel.size || (hdr ? 12 : 14));
                            var ccol = cel.gold ? TgKit.c(TgKit.GOLD)
                                                : (hdr ? TgKit.RULE_H : TgKit.c(TgKit.INK));
                            var ct = TonkUi.text(cel.t, fz, { color: ccol, ax: 0 });
                            var cxx = x0 + ind + cel.x;
                            ct.setPosition(cxx, yy - fz + 1);
                            body.addChild(ct, 3);
                            var cwid = Math.round(ct.getContentSize().width);
                            if (fz + 6 > rh2) rh2 = fz + 6;
                            if (cel.coin) {
                                var ci = TonkUi.icon('coin_icon', fz + 3, fz + 3);
                                ci.setPosition(cxx + cwid + 12, yy - fz + 2);
                                body.addChild(ci, 3);
                                cwid += fz + 12;
                            }
                            if (cxx + cwid > maxR) maxR = cxx + cwid;
                        }
                        if (hdr) {
                            // Vach gach chan chay tu dau hang toi het o cuoi cung.
                            var dn2 = new cc.DrawNode();
                            body.addChild(dn2, 2);
                            CardTable.roundRect(dn2, x0 + ind, yy - rh2 + 2,
                                                Math.max(40, maxR - x0 - ind + 8), 2, 1,
                                                cc.color(TgKit.RULE_H.r, TgKit.RULE_H.g,
                                                         TgKit.RULE_H.b, 110),
                                                cc.color(0, 0, 0, 0));
                        }
                        yy -= rh2 + (hdr ? 8 : 4);
                        continue;
                    }
                    if (b.t !== undefined) {
                        var tl = new cc.LabelTTF(b.t, TonkUi.FONT, FS(14), cc.size(wid, 0),
                                                 cc.TEXT_ALIGNMENT_LEFT);
                        tl.setAnchorPoint(0, 1);
                        tl.setColor(TgKit.c(TgKit.INK));
                        tl.setPosition(x0, yy);
                        body.addChild(tl, 3);
                        yy -= Math.round(tl.getContentSize().height) + 8;
                        continue;
                    }
                    if (b.cards) {
                        // NHAN + GHI CHU gom mot cot hep ben TRAI hang bai.
                        var labW = b.lab ? ((b.labW === undefined) ? LABW : b.labW) : 0;
                        var mid = yy - rh / 2, sp2, k2;
                        if (b.lab) {
                            var ll = TonkUi.text(b.lab, FS(14), { color: TgKit.c(TgKit.GOLD), ax: 0 });
                            // 17/09 (anh soi Pusoy trang 2: "card de len text"): nhan
                            // la label MOT DONG, khong tu xuong dong - ten dai
                            // ('FOUR OF A KIND', 'STRAIGHT FLUSH') tran qua cot nhan
                            // roi chui xuong duoi hang bai. Qua kho thi thu nho lai
                            // cho vua cot (neo ax 0 nen co tu mep trai).
                            var lw = Math.round(ll.getContentSize().width);
                            if (labW > 16 && lw > labW - 10) ll.setScale((labW - 10) / lw);
                            ll.setPosition(x0, mid + (b.note ? 10 : 0));
                            body.addChild(ll, 3);
                        }
                        // 17/09 (anh soi): hang bai kieu SO SANH. La chom de len
                        // nhau thi khong the hieu la nao HON la nao - phai TACH ROI,
                        // xen dau `>` vao giua, va ghi TEN ngay duoi tung la.
                        var sepStep = b.step || 58, capH = 0;
                        var stepX = b.sep ? sepStep : rstep;
                        var xx = x0 + labW + rw / 2;
                        for (k2 = 0; k2 < b.cards.length; k2++) {
                            // 17/09 (Tongits: vi du TONGITS phai show du 12 la):
                            // la am = KHE ngan giua hai bo, khong ve la nao. Nho
                            // the mot hang dai moi doc ra duoc "bon bo", chu 12 la
                            // chom lien mot mach thi nhin nhu mot dong.
                            if (b.cards[k2] < 0) { xx += (b.gapW || 14); continue; }
                            sp2 = new CardSprite(b.cards[k2], true);
                            sp2.setScale(RS);
                            sp2.setPosition(xx, mid);
                            body.addChild(sp2, 4 + k2);
                            if (b.capt && b.capt[k2]) {
                                var cp = TonkUi.text(b.capt[k2], FS(11), { color: TgKit.c(TgKit.INK2) });
                                cp.setPosition(xx, mid - rh / 2 - 10);
                                body.addChild(cp, 3);
                                capH = 22;
                            }
                            if (b.sep && k2 < b.cards.length - 1) {
                                var sg = TonkUi.text(b.sep, 15, { color: TgKit.c(TgKit.GOLD) });
                                sg.setPosition(xx + sepStep / 2, mid);
                                body.addChild(sg, 3);
                            }
                            xx += stepX;
                        }
                        var sideH = 0;
                        if (b.note) {
                            // Ghi chu: duoi nhan neu co nhan, khong thi ben PHAI
                            // hang bai (chay het cho trong con lai cua vung).
                            var nx = b.lab ? x0 : (xx - stepX + rw / 2 + 14);
                            var nw = b.lab ? (labW - 10) : Math.max(120, x0 + wid - nx);
                            var nl = new cc.LabelTTF(b.note, TonkUi.FONT, FS(11), cc.size(nw, 0),
                                                     cc.TEXT_ALIGNMENT_LEFT);
                            nl.setAnchorPoint(0, b.lab ? 1 : 0.5);
                            nl.setColor(TgKit.c(TgKit.INK2));
                            nl.setPosition(nx, b.lab ? (mid + 3) : mid);
                            body.addChild(nl, 3);
                            // 17/09 (anh soi): ghi chu dai tran xuong de len khoi
                            // ke tiep - vi chieu cao hang truoc day chi tinh theo
                            // LA BAI. Nay lay cai NAO CAO HON giua la bai va cum
                            // nhan + ghi chu.
                            if (b.lab) sideH = 13 + Math.round(nl.getContentSize().height);
                        }
                        yy -= Math.max(rh + capH, sideH) + 8;
                    }
                }
                return yy;
            };

            // Ve CA TRANG mot lan, tra ve day thap nhat cham toi.
            var layout = function () {
                if (body) body.removeFromParent(true);
                body = new cc.Node();
                node.addChild(body, 3);
                var yA = py + ph - 50;
                if (pg.head) yA = draw(pg.head, px + 30, pw - 60, yA) - 4;
                if (pg.blocks && pg.blocks.length) {
                    var nb = pg.blocks.length, colW = (pw - 60 - 24 * (nb - 1)) / nb, bi, yMin = yA;
                    for (bi = 0; bi < nb; bi++) {
                        var yc = draw(pg.blocks[bi], px + 30 + bi * (colW + 24), colW, yA);
                        if (yc < yMin) yMin = yc;
                    }
                    yA = yMin;
                }
                // San cung: giu vung CUOI cao hon so trang (py + 76) mot khoang,
                // khong thi cot dai keo no xuong nam de len so trang.
                if (pg.tail) yA = draw(pg.tail, px + 30, pw - 60, Math.max(yA - 6, py + 118));
                return yA;
            };
            var FLOOR = py + 96;
            for (var att = 0; att < 5; att++) {
                if (layout() >= FLOOR) break;
                FZ -= 0.06;
            }
            return;
        }

        var textW = rows.length ? 320 : pw - 60;
        var lb = new cc.LabelTTF((pg.lines || []).join('\n'), TonkUi.FONT, 15, cc.size(textW, 0), cc.TEXT_ALIGNMENT_LEFT);
        lb.setAnchorPoint(0, 1);
        lb.setColor(TgKit.c(TgKit.INK));
        lb.setPosition(px + 30, py + ph - 56);
        body.addChild(lb, 2);

        var rx0 = px + 30 + 320 + 30, ry = py + ph - 60 - ch / 2;
        for (r = 0; r < rows.length; r++) {
            var cards = rows[r].cards || [];
            var x = rx0 + cw / 2;
            for (k = 0; k < cards.length; k++) {
                if (cards[k] < 0) { x += cw - cstep + 14; continue; }   // -1 = khoang cach
                sp = new CardSprite(cards[k], true);
                sp.setScale(CS);
                sp.setPosition(x, ry);
                body.addChild(sp, 3 + k);
                x += cstep;
            }
            if (rows[r].cap) {
                cap = TonkUi.text(rows[r].cap, 12, { color: TgKit.c(TgKit.INK2), ax: 0 });
                cap.setPosition(rx0, ry - ch / 2 - 10);
                body.addChild(cap, 3);
            }
            ry -= ch + 28;
        }
    };
    /**
     * Lat trang. `d` = +1 sang phai, -1 sang trai. Trang moi truot vao tu phia
     * doi dien de mat biet minh vua di huong nao.
     */
    var turn = function (d) {
        page = (page + d + pages.length) % pages.length;
        render();
        if (body) {
            body.setPosition(d > 0 ? 44 : -44, 0);
            body.runAction(cc.moveTo(0.16, 0, 0).easing(cc.easeSineOut()));
        }
    };
    /* 17/09 (anh chot): ngoai hai nut thi VUOT TAY cung lat trang, nhu pageview.
     *
     * BAY THU TU CHAM (da dinh mot lan, vuot khong an gi): trong cocos, ham dung
     * bang uu tien duyet cay theo kieu "con z < 0 -> CHA -> con z >= 0", node duoc
     * duyet SAU thi nhan cham TRUOC. Nen:
     *   - de `swipeNd` z = -1 la no bi duyet TRUOC node cha, tuc nhan cham SAU cha
     *     - ma cha (`TonkUi.panel`) co san mot listener NUOT MOI CHAM => chet ngay.
     *   - phai de z = 0 va them vao TRUOC ba nut: cung z thi ai them SAU duoc duyet
     *     sau, tuc nhan cham truoc => ba nut van an cham truoc `swipeNd`, con
     *     `swipeNd` van an truoc listener nuot cua node cha.
     */
    var swipeNd = new cc.Node();
    node.addChild(swipeNd, 0);
    var sw = { x: 0, y: 0, on: false };
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (t) {
            var q = t.getLocation();
            sw.x = q.x; sw.y = q.y; sw.on = true;
            return true;
        },
        onTouchEnded: function (t) {
            if (!sw.on) return;
            sw.on = false;
            var q = t.getLocation(), dx = q.x - sw.x, dy = q.y - sw.y;
            // Phai di ngang du xa VA ngang hon doc - tranh lat nham khi keo doc.
            if (Math.abs(dx) >= 40 && Math.abs(dx) >= Math.abs(dy) * 1.2) {
                turn(dx < 0 ? 1 : -1);
                return;
            }
            // 17/09 (anh chot): KHONG phai vuot, va cham BAT DAU o ngoai khung
            // bang => dong bang. Xet diem BAT DAU chu khong phai diem nha: keo
            // tu trong bang ra ngoai roi nha thi khong duoc tinh la "cham ngoai".
            if (sw.x < px || sw.x > px + pw || sw.y < py || sw.y > py + ph) {
                if (node.getParent()) node.removeFromParent(true);
            }
        },
        onTouchCancelled: function () { sw.on = false; }
    }), swipeNd);

    var prev = TgKit.button(this, '<', 60, 42, function () { turn(-1); },
                            node, { skin: 'blue', size: 20 });
    prev.setPosition(px + pw / 2 - 200, py + 34);
    var next = TgKit.button(this, '>', 60, 42, function () { turn(1); },
                            node, { skin: 'blue', size: 20 });
    next.setPosition(px + pw / 2 + 200, py + 34);

    node._onBack = function () { node.removeFromParent(true); };   // 02/10: back = CLOSE
    var b = TgKit.button(this, 'CLOSE', 170, 42, function () { node.removeFromParent(true); },
                         node, { skin: 'orange', size: 18 });
    b.setPosition(px + pw / 2, py + 34);
    render();
    return node;
};

(function () {
    var oldRules = TgKit.table._tgRules;
    TgKit.table._tgRules = function () {
        if (this.rulesPages && this.rulesPages.length) return this._tgRulesPages();
        return oldRules.call(this);
    };
})();

/* -- 6a. sanh: chu cua nhiem vu cheo game (15/09) --------------------------------- */

TgLobby.GAME_NAME = { tonk: 'TONK', tongits: 'TONGITS', poker: 'POKER', pusoy: 'PUSOY',
                      pusoydos: 'PUSOY DOS', spades: 'SPADES', hearts: 'HEARTS', gin: 'GIN RUMMY',
                      klondike: 'KLONDIKE', tripeaks: 'TRIPEAKS' };

/** Mot dong ASCII mo ta nhiem vu (font_helve khong co glyph co dau). */
TgLobby.missionText = function (q) {
    var g = q.game ? (TgLobby.GAME_NAME[q.game] || q.game.toUpperCase()) : null;
    switch (q.kind) {
    // 15/09 (anh chot): "CARD GAME" cho khoi nham sang game the loai khac.
    case 'hand':  return 'PLAY ' + q.need + ' HANDS' + (g ? ' OF ' + g : ' IN ANY CARD GAME');
    case 'win':   return 'WIN ' + (q.need > 1 ? q.need + ' MATCHES' : 'A MATCH') + (g ? ' OF ' + g : ' IN ANY CARD GAME');
    case 'games': return 'PLAY ' + q.need + ' DIFFERENT CARD GAMES TODAY';
    case 'video': return 'WATCH ' + q.need + ' VIDEOS';
    }
    return q.kind.toUpperCase();
};

/**
 * Ghep art chu len nut PLAY (15/09, anh chot lan 4): `wordKey` (play_word /
 * cont_word) tren, `nameKey` (name_<game>) duoi, chong len nhau OV px anh goc -
 * dung ti le da soi trong tools/make_tg_lobby_art.py. Ca cum vua 78% x 80% nut.
 */
TgLobby.playArt = function (bt, wordKey, nameKey, w, h) {
    var IM = TonkUi.IMG, a = IM[wordKey], b = IM[nameKey];
    if (!a) return;
    var OV = 28;
    var tw = b ? Math.max(a.w, b.w) : a.w, th = b ? a.h + b.h - OV : a.h;
    var k = Math.min(w * 0.78 / tw, h * 0.80 / th);
    var word = TonkUi.sprite(wordKey);
    word.setScale(k);
    // +12: mep duoi pill co bong/quang day, cum chu nhich len cho can mat (anh soi 15/09 lan 2).
    word.setPosition(0, (b ? (th / 2 - a.h / 2) * k : 0) + 12);
    bt.node.addChild(word, 3);
    if (!b) return;
    var name = TonkUi.sprite(nameKey);
    name.setScale(k);
    name.setPosition(0, -(th / 2 - b.h / 2) * k + 12);
    bt.node.addChild(name, 3);
};

/* -- 6b. sanh: ho tro pha san moi ngay ------------------------------------------- */

TgLobby.prototype._autoSupport = function () {
    var self = this;
    if (CardProfile.canCheckin()) return;                     // popup DAILY di truoc
    if (CardProfile.coins() >= TgKit.SUPPORT_BELOW) return;
    if (CardProfile.supportClaimed()) return;                 // 1 lần/ngày, THEO GAME
    this.scheduleOnce(function () {
        if (!self.getParent() || self._supportPop) return;
        self._supportPopup();
    }, 0.75);
};

TgLobby.prototype._supportPopup = function () {
    var self = this, W = this.W;
    if (this._supportPop) return;
    var p = TonkUi.popup(this, 470);
    this._supportPop = p;
    var t = TonkUi.text('BANKRUPT SUPPORT', 26, { color: cc.color(255, 255, 255) });
    t.setPosition(W / 2, p.y + p.h - p.bandH / 2 - 2);
    p.node.addChild(t, 2);
    // 14/09 (anh soi): bo cuc do tu tren xuong, khong con dong nao de nhau:
    // dai xanh (tieu de) | the cam 220x110 (OUT OF COINS? / xu +N) | dong phu | 2 nut.
    var bandBot = p.y + p.h - p.bandH;
    var cardY = bandBot - 58;
    var card = TonkUi.icon('daily_card', 200, 100);
    card.setPosition(W / 2, cardY);
    p.node.addChild(card, 2);
    var day = TonkUi.text('OUT OF COINS?', 16, { color: cc.color(255, 255, 255), shadowColor: cc.color(150, 80, 0) });
    day.setPosition(W / 2, cardY + 24);
    p.node.addChild(day, 3);
    var coin = TonkUi.icon('coin_icon', 30, 30);
    coin.setPosition(W / 2 - 34, cardY - 12);
    p.node.addChild(coin, 3);
    var amt = TonkUi.text('+' + TgKit.SUPPORT_COINS, 28, { color: cc.color(255, 240, 120), shadowColor: cc.color(150, 80, 0), ax: 0 });
    amt.setPosition(W / 2 - 14, cardY - 12);
    p.node.addChild(amt, 3);
    var sub = TonkUi.text('ONCE A DAY - GET BACK IN THE GAME', 13, { color: cc.color(90, 90, 90), shadow: false });
    sub.setPosition(W / 2, cardY - 64);
    p.node.addChild(sub, 3);
    // Vi tri the ghi lai thanh SO: popup dong (native huy) truoc khi xu bay,
    // hoi card.getPositionY() luc do la "Invalid Native Object" -> xu khong bay.
    var done = function (mul) {
        if (CardProfile.supportClaimed()) return;
        CardProfile.noteSupport();
        CardProfile.addCoins(TgKit.SUPPORT_COINS * mul);
        CardProfile.flush();
        self.toast('+' + (TgKit.SUPPORT_COINS * mul) + ' COINS');
        self._flyCoins(W / 2, cardY, Math.min(10, 6 + 2 * mul), function () { self._sync(); });
    };
    var close = function () { p.close(); self._supportPop = null; };
    p.node._onBack = close;   // 02/10: back cung dong, vao lai sanh tu mo lai
    var by = p.y + 44;
    var b1 = TgKit.button(this, 'CLAIM', 180, 48, function () { close(); done(1); },
                          p.node, { skin: 'blue', size: 20 });
    b1.setPosition(W / 2 - 100, by);
    var b2 = TgKit.button(this, 'x2 VIDEO', 180, 48, function () {
        close();
        CardAds.reward('card_support_x2', function (ok) {
            if (!ok) { self.toast('NO VIDEO RIGHT NOW'); done(1); return; }
            done(2);
        });
    }, p.node, { skin: 'orange', size: 20, ad: true });
    b2.setPosition(W / 2 + 100, by);
};

/**
 * 10/11 (anh hoi "ko du tien an PLAY chi bao ko du hoac tu hien daily", chon phuong an 1): PLAY thieu xu -> popup NOT ENOUGH
 * COINS do SKIN ve (TgLobby._noCoinPopup(o)); thanh muc cuoc o sanh GIU NGUYEN (anh bo khoa "MIN n"). Ham nay chi TINH,
 * muc dang chon lay tu cfg.stake.get() (chi so trong `choices`, giong 8 game):
 *   o.need  = cur x per (xu toi thieu cua ban dang chon), o.have = vi, o.short = need - have, o.cur / o.per
 *   o.cheaper = muc cuoc LON NHAT re hon cur ma vi vua (null: khong co), o.cheaperNeed
 *   o.way   = TgKit.coinWay() ('daily' | 'support' | 'video' | null); o.wait() = gio toi nua dem { s, txt '05:12:33' }
 *   o.line  = dong goi y 'YOU NEED 80 MORE COINS' (null khi het duong: skin goi o.waitLine() moi giay - dem nguoc)
 *   o.acts  = nut theo thu tu uu tien (acts[0] = nut chinh): { id: 'cheaper' | 'daily' | 'support' | 'video' | 'wait',
 *             label, ad, run(x, y) } - skin DONG popup truoc roi goi run (video: x, y = tam nut, xu bay tu do). Popup daily /
 *             ho tro CHI mo qua nut, khong tu bat nua (anh che "tu hien popup daily bonus").
 */
TgKit.noCoin = function (lobby, choices, per) {
    var st = lobby.cfg.stake, ci = st ? st.get() : 0, cur = choices[ci], have = CardProfile.coins(), need = cur * per;
    var cheaper = -1, i;
    for (i = 0; i < choices.length; i++) {
        if (choices[i] < cur && choices[i] * per <= have && (cheaper < 0 || choices[i] > choices[cheaper])) cheaper = i;
    }
    var way = TgKit.coinWay(), acts = [];
    if (cheaper >= 0 && st) {
        acts.push({ id: 'cheaper', label: 'PLAY ' + TgKit.commas(choices[cheaper] * per) + ' TABLE', run: function () {
            st.set(cheaper);
            lobby._syncStake();
            lobby._sync();
            lobby._play(false);
        } });
    }
    // nut doi (co nut ban re hon) -> nhan gon 'DAILY BONUS' (dai ngang 'PLAY 100 TABLE'): 'CLAIM DAILY BONUS' trong nut nua
    // khung bi ha co li ti (test 10/11); nut don van du chu
    if (way === 'daily') acts.push({ id: 'daily', label: acts.length ? 'DAILY BONUS' : 'CLAIM DAILY BONUS', run: function () { lobby._dailyPopup(); } });
    else if (way === 'support') acts.push({ id: 'support', label: 'GET FREE COINS', run: function () { lobby._supportPopup(); } });
    else if (way === 'video') {
        acts.push({ id: 'video', label: '+' + CardLobby.AD_REWARD + ' COINS', ad: true,
                    run: function (x, y) { TgKit.noCoinVideo(lobby, x, y); } });
    }
    if (!acts.length) acts.push({ id: 'wait', label: 'CLOSE', run: function () {} });
    var short = Math.max(0, need - have);
    return {
        cur: cur, per: per, need: need, have: have, short: short,
        cheaper: cheaper < 0 ? null : choices[cheaper], cheaperNeed: cheaper < 0 ? 0 : choices[cheaper] * per,
        way: way, acts: acts, wait: TgKit.untilMidnight,
        // dong goi y duoi hai dong so (chu chung 8 skin): con duong lay xu -> thieu bao nhieu; het duong -> line = null,
        // skin goi waitLine() moi giay (dem nguoc toi qua moi luc nua dem)
        line: way ? 'YOU NEED ' + TgKit.commas(short) + (short === 1 ? ' MORE COIN' : ' MORE COINS') : null,
        waitLine: function () { return 'NEW FREE COINS IN ' + TgKit.untilMidnight().txt; }
    };
};

/**
 * Nut video cua popup NOT ENOUGH COINS: nhu _tapVideo (+AD_REWARD, tinh vao AD_MAX_DAY luot sanh) nhung xu TO bay tu nut
 * (x, y) vao vi, ha canh xong PLAY lai luon - du xu thi vao ban, chua du thi popup hien lai voi so moi.
 */
TgKit.noCoinVideo = function (lobby, x, y) {
    var max = lobby._adMaxDay ? lobby._adMaxDay() : CardLobby.AD_MAX_DAY;
    if (lobby._adUsedToday() >= max) { lobby.toast('BACK TOMORROW'); return; }
    CardAds.reward('card_lobby', function (ok) {
        if (!ok) { if (!TonkUi.gone(lobby)) lobby.toast('NO VIDEO RIGHT NOW'); return; }
        CardProfile.addCoins(CardLobby.AD_REWARD);
        lobby._noteAdUsed();
        CardProfile.flush();
        if (TonkUi.gone(lobby)) return;
        lobby._flyCoins(x === undefined ? lobby.W / 2 : x, y === undefined ? lobby.H / 2 : y, 6, function () {
            lobby._sync();
            if (!TonkUi.gone(lobby)) lobby._play(false);
        });
    });
};

/** Gio con lai toi nua dem gio may (CardProfile.today doi ngay luc do): { s, txt: '05:12:33' }. */
TgKit.untilMidnight = function () {
    var d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0);
    var s = Math.max(0, Math.ceil((n.getTime() - d.getTime()) / 1000));
    var two = function (v) { return (v < 10 ? '0' : '') + v; };
    return { s: s, txt: two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) };
};

/** 1234567 -> '1,234,567'. */
TgKit.commas = function (n) {
    var s = '' + Math.round(n), neg = s.charAt(0) === '-';
    if (neg) s = s.substring(1);
    var out = '';
    while (s.length > 3) { out = ',' + s.substring(s.length - 3) + out; s = s.substring(0, s.length - 3); }
    return (neg ? '-' : '') + s + out;
};

/**
 * 02/10 (play test vong 2 #B): PLAY ma vi khong du muc ban dang chon (sanh Gin
 * / Hearts / Spades chan ngay o sanh). Ban RE NHAT con vua thi moi khuyen doi
 * ban; khong thi mo thang duong ra con lai (diem danh / ho tro pha san) hoac
 * chi cho FREE COINS / mai quay lai. Truoc day luon bao "PICK A CHEAPER TABLE"
 * ca khi dang o ban re nhat.
 * `choices` = cac muc cuoc cua sanh, `per` = so lan muc cuoc phai co trong vi.
 */
TgLobby.prototype._notEnough = function (choices, per) {
    // 10/11: skin co popup NOT ENOUGH COINS (so can / so co + nut hanh dong) thi dua het cho skin ve
    if (this._noCoinPopup && this.cfg.stake) { this._noCoinPopup(TgKit.noCoin(this, choices, per)); return; }
    var cheapest = Math.min.apply(null, choices) * per;
    if (CardProfile.coins() >= cheapest) { this.toast('NOT ENOUGH COINS - PICK A CHEAPER TABLE'); return; }
    var way = TgKit.coinWay();
    if (way === 'daily') { this._dailyPopup(); return; }
    if (way === 'support') { this._supportPopup(); return; }
    this.toast(way === 'video' ? 'NOT ENOUGH COINS - TRY FREE COINS' : 'NOT ENOUGH COINS - BACK TOMORROW');
};

(function () {
    var oldEnter = TgLobby.prototype.onEnter;
    TgLobby.prototype.onEnter = function () {
        oldEnter.call(this);
        this._autoSupport();
    };
})();

/* -- 8. emoji (14/09, anh chot bo Google Noto Emoji) --------------------------
 *
 * Nut mat cuoi canh avatar minh -> bang 20 cam xuc -> bong bong tren avatar
 * 2,6 s, nhun nhay roi mo di. Bot tu bat theo su kien: thang / thua van,
 * ngac nhien (fight, tongits), nghi lau, chao khi vao ban - boc ngau nhien
 * trong nhom, khong lap lai emoji vua dung, xac suat EMO_BOT_P moi su kien.
 * ------------------------------------------------------------------------- */

TgKit.EMO = ['happy', 'laugh', 'love', 'cool', 'party', 'money', 'smirk', 'think', 'sweat', 'eyeroll',
             'shock', 'sad', 'cry', 'angry', 'sleep', 'clap', 'thumbs', 'pray', 'wave', 'fire'];
TgKit.EMO_GROUP = {
    win:   ['party', 'money', 'cool', 'laugh', 'clap', 'fire', 'happy', 'love'],
    lose:  ['cry', 'sad', 'angry', 'eyeroll', 'sweat', 'shock'],
    think: ['think', 'sleep', 'smirk', 'eyeroll'],
    wow:   ['shock', 'wave', 'thumbs', 'clap', 'sweat'],
    hello: ['happy', 'wave', 'love', 'pray', 'cool']
};
TgKit.EMO_SEC   = 2.6;      // bong bong song bao lau
TgKit.EMO_BOT_P = 0.4;      // xac suat bot bat emoji moi su kien
TgKit.EMO_THINK_P = 0.1;    // ...khi den luot no

/** Nut mo bang emoji, canh avatar minh (mac dinh ghe 0 o (58,82)). */
TgKit.table._emoInit = function (x, y) {
    var self = this;
    if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
    this._emoBtn = TonkUi.iconButton(this, 'emo_happy', 36, function () { self._emoPick(); }, 45);
    // 16/09 (anh soi): nut BAM THEO GHE MINH (ax + 46) thay vi ghim cung 110 -
    // ghe minh da dich sang trai de tay bai 13 la (mep trai ~120) khong de len
    // nut nay nua.
    var sv0 = this._seat && this._seat[0];
    var ex = (x === undefined) ? ((sv0 && sv0.ax !== undefined) ? sv0.ax + 46 : 110) : x;
    var ey = (y === undefined) ? ((sv0 && sv0.ay !== undefined) ? sv0.ay : 82) : y;
    this._emoBtn.setPosition(ex, ey);
};

/** Bang chon: luoi 5 x 4, goc duoi trai, tren nut. Cham ngoai = dong. */
TgKit.table._emoPick = function () {
    var self = this;
    if (this._emoPanel) { this._emoPanel.removeFromParent(true); this._emoPanel = null; return; }
    var cols = 5, cell = 66, pad = 12;   // 14/09: bang to ra
    var pw = cols * cell + pad * 2, ph = Math.ceil(TgKit.EMO.length / cols) * cell + pad * 2;
    var bx = this._emoBtn ? this._emoBtn.getPositionX() : 106, by = this._emoBtn ? this._emoBtn.getPositionY() : 82;
    var px = Math.max(8, bx - 40), py = by + 26;
    var root = new cc.Node();
    this.addChild(root, CardTable.Z_POPUP);
    this._emoPanel = root;
    var panel = TonkUi.slice('card_white', pw, ph);
    panel.setPosition(px + pw / 2, py + ph / 2);
    root.addChild(panel, 0);
    var rects = [], i;
    for (i = 0; i < TgKit.EMO.length; i++) {
        var cx = px + pad + (i % cols) * cell + cell / 2;
        var cy = py + ph - pad - Math.floor(i / cols) * cell - cell / 2;
        var ic = TonkUi.icon('emo_' + TgKit.EMO[i], 54, 54);
        ic.setPosition(cx, cy);
        root.addChild(ic, 1);
        rects.push({ key: TgKit.EMO[i], rect: cc.rect(cx - cell / 2, cy - cell / 2, cell, cell) });
    }
    var k0 = panel.getScale();
    panel.setScale(k0 * 0.3);
    panel.setAnchorPoint(0, 0);
    panel.setPosition(px, py);
    panel.runAction(cc.scaleTo(0.16, k0).easing(cc.easeBackOut()));
    var ls = cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        // 01/10: root bi huy ngoai y (roi ban khi bang con mo) thi tu go, khong
        // thi listener co dinh nay nem 'Invalid Native Object' moi cu cham.
        onTouchBegan: function () {
            if (TonkUi.gone(root)) { cc.eventManager.removeListener(ls); return false; }
            return true;
        },
        onTouchEnded: function (touch) {
            var q = touch.getLocation();
            cc.eventManager.removeListener(ls);
            root.removeFromParent(true);
            self._emoPanel = null;
            for (var k = 0; k < rects.length; k++) {
                if (cc.rectContainsPoint(rects[k].rect, q)) { self._emoShow(0, rects[k].key); return; }
            }
        }
    });
    cc.eventManager.addListener(ls, -60);
    // 02/10: back cung dong bang. Listener uu tien co dinh khong tu go theo
    // node - go tay nhu nhanh cham ngoai.
    root._onBack = function () {
        cc.eventManager.removeListener(ls);
        root.removeFromParent(true);
        self._emoPanel = null;
    };
};

/** Bong bong emoji tren avatar ghe `seat`: bung ra, nhun nhay, mo di. */
TgKit.table._emoShow = function (seat, key) {
    var sv = this._seat ? this._seat[seat] : null;
    if (!sv || !TonkUi.IMG['emo_' + key]) return;
    // Ghe THUA (ban 2-3 nguoi) van nam trong `_seat` va van co toa do - chi bi
    // `show(false)`. Bong bong emoji la node rieng, khong theo co do, nen thieu
    // hang nay la emoji bat ra o mot cho khong co ai ngoi (15/09, anh soi).
    if (sv.on === false) return;
    // Bong bong cu: chi go khi con tren cay; node da tu removeSelf thi native da
    // huy, hoi getParent() la nem "Invalid Native Object" (loi bam lan 2, 14/09).
    if (sv._emo) {
        try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('TG: emoji cu da bi huy (bo qua)'); }
        sv._emo = null;
    }
    sv._emoLast = key;
    cc.log(((this.game || 'TG').toUpperCase()) + ': emoji ghe ' + seat + ' ' + key);
    var node = new cc.Node();
    node.setCascadeOpacityEnabled(true);
    var size = sv.me ? 78 : 66;      // 14/09: anh bao to ra
    var plate = TonkUi.slice('plate', size + 10, size + 10);
    plate.setOpacity(200);
    node.addChild(plate, 0);
    var ic = TonkUi.icon('emo_' + key, size, size);
    node.addChild(ic, 1);
    // 14/09 (anh soi): ghe ben phai (dir -1) bong bong lech vao TRONG man; z tren
    // moi la bai (Z_CARD cua cac ban < 10000) nhung duoi HUD/popup.
    var edir = sv.me ? 1 : ((sv.dir === undefined || sv.dir >= 0) ? 1 : -1);
    // 16/09 (anh soi lan hai): ghe TREN CUNG nam sat mep man nen bong bong dat
    // phia tren avatar bi cat mat nua tren. Thieu cho o tren thi lat XUONG DUOI
    // avatar; van thieu thi ep vao trong man. Le tinh ca cu nhun (+-6) va cu
    // bung to 1,3 lan luc xuat hien.
    var bw = size + 10, bh = size + 10;
    var mx = bw * 0.65 + 6, my = bh * 0.65 + 14;
    var nx = sv.ax + edir * (sv.me ? 36 : 30);
    var ny = sv.ay + (sv.me ? 44 : 38);
    // Lat xuong thi phai lui HAN qua avatar (ban kinh ~26) chu khong chi 38 nhu
    // khi o tren, keo bong bong dap len mat avatar + vanh dem gio.
    if (ny + my > this.H) { ny = sv.ay - (bh / 2 + 24); nx = sv.ax + edir * 56; }
    if (ny + my > this.H) ny = this.H - my;
    if (ny - my < 0) ny = my;
    if (nx + mx > this.W) nx = this.W - mx;
    if (nx - mx < 0) nx = mx;
    node.setPosition(nx, ny);
    this.addChild(node, CardTable.Z_HUD - 1);
    sv._emo = node;
    node.setScale(0.1);
    var wig = cc.sequence(
        cc.spawn(cc.rotateTo(0.12, -14), cc.moveBy(0.12, 0, 6)),
        cc.spawn(cc.rotateTo(0.22, 14), cc.moveBy(0.22, 0, -6)),
        cc.spawn(cc.rotateTo(0.22, -12), cc.moveBy(0.22, 0, 6)),
        cc.spawn(cc.rotateTo(0.22, 10), cc.moveBy(0.22, 0, -6)),
        cc.rotateTo(0.14, 0));
    node.runAction(cc.sequence(
        cc.scaleTo(0.16, 1.3).easing(cc.easeBackOut()),
        cc.scaleTo(0.10, 1.0),
        wig,
        cc.delayTime(Math.max(0.2, TgKit.EMO_SEC - 1.2)),
        cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 0.6)),
        cc.callFunc(function () { if (sv._emo === node) sv._emo = null; }),
        cc.removeSelf()));
};

/** Bot bat emoji trong nhom `group` voi xac suat `p` (mac dinh EMO_BOT_P), tre 0,2-0,9 s. */
TgKit.table._emoBot = function (seat, group, p) {
    var self = this;
    if (!(seat > 0) || !this._seat || !this._seat[seat]) return;
    if (Math.random() > ((p === undefined) ? TgKit.EMO_BOT_P : p)) return;
    var list = TgKit.EMO_GROUP[group] || TgKit.EMO, sv = this._seat[seat];
    var pool = [];
    for (var i = 0; i < list.length; i++) if (list[i] !== sv._emoLast) pool.push(list[i]);
    if (!pool.length) pool = list.slice();
    var key = pool[Math.floor(Math.random() * pool.length)];
    this.scheduleOnce(function () { if (self.getParent()) self._emoShow(seat, key); }, 0.2 + Math.random() * 0.7);
};

/** Goi o dau _botTurn: bot dang nghi thinh thoang bat emoji 'nghi'. */
TgKit.table._emoThink = function () {
    var st = this.state;
    if (!st) return;
    var seat = (st.actor !== undefined) ? st.actor : st.turn;
    this._emoBot(seat, 'think', TgKit.EMO_THINK_P);
};

/* -- 9. cham TAY BAI + ghe + hang tay dung chung 8 game (14/09, anh chot) ----
 *
 * "Sua mot cho la moi game deu doi": keo la doi cho, keo len ban de danh, cham
 * chon, ghe bot quanh ban, hang tay chom nhau - tat ca o day. Ban chi khai
 * `h` (bang xu ly) va giu dung mot bo truong:
 *   this.sp            id -> CardSprite (tay minh nam trong day)
 *   this.handHit       [{ c, rect }]  vung cham tung la (do _syncHand)
 *   this._handCenters  tam x tung o   (do _syncHand)
 *   this.handY / handS / handL / handR
 *   this._syncHand(dur), this._syncAll(dur), this._reorderHand (TgKit)
 * ------------------------------------------------------------------------- */

TgKit.SNAP = 0.12;          // ve lai tay sau khi tha / chon
/* -- cau chao cua NPC o sanh (15/09) --------------------------------------
 * {G} = ten game (in DO). Moi cau HAI mệnh de: mot cau chao + mot cau chuc /
 * moi vao ban. ASCII hoa vi font khong co glyph co dau.
 */
TgLobby.GREET_FIRST = [
    'WELCOME TO {G}! GRAB A SEAT, I WILL DEAL YOU IN.',
    'FIRST TIME AT {G}? TAKE THE LUCKY CHAIR BY THE WINDOW.',
    'SO YOU FOUND {G}. THE CARDS ARE SHUFFLED AND WAITING.',
    'NICE TO MEET YOU! {G} IS MORE FUN WITH A NEW FACE AT THE TABLE.',
    'HI THERE, WELCOME TO {G}. PLAY A FEW HANDS AND SEE HOW IT GOES.',
    'A NEW PLAYER AT {G}! TAKE IT EASY, THE FIRST HAND IS ALWAYS FREE.'
];
TgLobby.GREET_BACK = [
    'WELCOME BACK TO {G}! THE TABLE MISSED YOU.',
    'GOOD TO SEE YOU AGAIN. LET US WIN A FEW HANDS OF {G}!',
    'BACK FOR MORE {G}? I SAVED YOUR SEAT.',
    'HEY, YOU MADE IT! HAVE FUN AND GOOD LUCK AT {G}.',
    'THE CARDS ARE SHUFFLED. ENJOY YOUR {G} SESSION!',
    'READY FOR ANOTHER ROUND OF {G}? THE CHIPS ARE STACKED.',
    'THERE YOU ARE! {G} IS QUIET WITHOUT YOU.',
    'FEELING LUCKY TODAY? {G} IS WAITING FOR YOUR FIRST MOVE.'
];
TgLobby.GREET_CPS = 0.032;   // giay moi ky tu
TgLobby.GREET_DIM = 92;      // do toi cua nen luc box chat hien (0-255)
// 19/09 (anh: "box chay chu xong delay 1s la tat nhe, hien tai dang hoi lau").
// 6 giay la do 15/09 keo dai ra cho nguoi doc kip - nhung no doc kip TU LUC GO
// XONG, va cai nen toi 92 nam do suot sau giay do: sanh bi khoa mau trong luc
// nguoi ta da doc xong tu lau va dang muon bam PLAY.
TgLobby.GREET_HOLD = 2.0;    // giu bao lau sau khi go xong (20/09: 1,0 -> 2,0)

TgKit.DRAG_PX = 8;          // di qua ngan nay moi tinh la keo
// 02/10 (anh chot): CHAM DUP = hai lan cham CUNG mot la cach nhau toi da ngan nay
// (do giua hai lan NHAC TAY). 300 la so mac dinh cua Android; nhich 350 cho may
// cham / gia lap. Cham lan hai CHAM hon van la cham thuong (ha la - luat 17/09).
TgKit.DBL_TAP_MS = 350;

/** Vung cham la tren tay: quet tu PHAI (la ben phai nam tren). */
TgKit.table._hitHand = function (p) {
    if (!this.handHit) return -1;
    for (var i = this.handHit.length - 1; i >= 0; i--) {
        if (cc.rectContainsPoint(this.handHit[i].rect, p)) return this.handHit[i].c;
    }
    return -1;
};

/**
 * Bo dieu khien cham cua tay bai. Goi MOT lan trong _build.
 *   h.ok()           cham co hieu luc khong (mac dinh: co state va van chua xong)
 *   h.canDrag(card)  co duoc nhac la nay len keo khong (mac dinh co)
 *   h.reorder()      cho keo ngang doi cho khong (mac dinh co)
 *   h.hot(p, card)   dang keo: ve vung tha (ban tu clear o dau ham)
 *   h.hotClear()     tha tay: xoa vung tha
 *   h.drop(card, p)  tha sau khi keo; tra true neu DA xu ly (danh / bo la),
 *                    tra false thi TgKit tu ve lai tay (_syncAll(SNAP))
 *   h.tap(card)      cham mot la tren tay (khong keo)
 *   h.dbl(card)      (02/10) CHAM DUP: lan cham thu hai vao CUNG la trong
 *                    TgKit.DBL_TAP_MS. Tra true neu da lam (danh / bo / ha...),
 *                    false thi coi nhu cham thuong (goi h.tap nhu cu)
 *   h.tapElse(p, c)  cham ngoai tay bai; c = la duoi ngon tay luc cham xuong (-1 = khong)
 *   h.snap           thoi gian ve lai (mac dinh TgKit.SNAP)
 * Loi trong handler duoc bat va log (JSB nuot im - soi Pusoy), keo/ban duoc go.
 */
TgKit.table._tgTouchInit = function (h) {
    var self = this;
    this._tgH = h || {};
    var tag = ((h && h.tag) || this.game || 'TG').toUpperCase();
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (t) {
            try { self._tgTouchBegan(t.getLocation()); } catch (e) { cc.log(tag + ': onTouchBegan loi: ' + e); }
            return true;
        },
        onTouchMoved: function (t) {
            try { self._tgTouchMoved(t.getLocation()); } catch (e) { cc.log(tag + ': onTouchMoved loi: ' + e); }
        },
        onTouchEnded: function (t) {
            try { self._tgTouchEnded(t.getLocation()); }
            catch (e) { self.busy = false; self.drag = null; cc.log(tag + ': onTouchEnded loi: ' + e); }
        },
        onTouchCancelled: function () {
            self.drag = null;
            self._down = null;
            if (self._tgH.hotClear) self._tgH.hotClear();
            if (self.state && self._syncAll) self._syncAll(self._tgH.snap || TgKit.SNAP);
        }
    }), this);
};

TgKit.table._tgTouchOk = function () {
    var h = this._tgH;
    if (h.ok) return !!h.ok();
    return !!(this.state && !(this.state.isHandOver && this.state.isHandOver()));
};

TgKit.table._tgTouchBegan = function (p) {
    this._down = { x: p.x, y: p.y, card: -1 };
    if (!this._tgTouchOk()) return;
    var c = this._hitHand(p);
    if (c >= 0) this._down.card = c;
};

TgKit.table._tgTouchMoved = function (p) {
    var h = this._tgH;
    if (!this._down || this._down.card < 0) return;
    if (!this.drag) {
        var dx = p.x - this._down.x, dy = p.y - this._down.y;
        if (dx * dx + dy * dy < TgKit.DRAG_PX * TgKit.DRAG_PX) return;
        if (h.canDrag && !h.canDrag(this._down.card)) return;
        this.drag = { c: this._down.card, x: p.x, y: p.y };
        var sp = this.sp[this.drag.c];
        if (sp) { sp.stopAllActions(); sp.setLocalZOrder(CardSprite.Z_DRAG); sp.setScale((this.handS || 1) * 1.06); }
    }
    this.drag.x = p.x; this.drag.y = p.y;
    var s2 = this.sp[this.drag.c];
    if (s2) s2.setPosition(p.x, p.y);
    // Keo NGANG trong hang tay = doi cho.
    if (!(h.reorder && !h.reorder()) && Math.abs(p.y - this.handY) < CardSprite.H * (this.handS || 1) * 0.9) {
        if (this._reorderHand(this.drag.c, p.x, this._handCenters || [])) this._syncHand(h.snap || TgKit.SNAP);
    }
    if (h.hot) h.hot(p, this.drag.c);
};

TgKit.table._tgTouchEnded = function (p) {
    var h = this._tgH, d = this._down;
    this._down = null;
    if (h.hotClear) h.hotClear();
    if (this.drag) {
        var card = this.drag.c;
        this.drag = null;
        this._tgLastTap = null;
        if (!(h.drop && h.drop(card, p))) this._syncAll(h.snap || TgKit.SNAP);
        return;
    }
    if (!this._tgTouchOk()) return;
    var c = (d && d.card >= 0) ? d.card : this._hitHand(p);
    if (c >= 0 && h.tap) {
        // 02/10 (anh chot): CHAM DUP. Lan cham dau van la cham thuong (nhac la);
        // lan thu hai vao DUNG la do trong TgKit.DBL_TAP_MS thi hoi h.dbl - game
        // tu lam hanh dong (danh / bo / ha...). h.dbl tra false (ngoai luot, pha
        // khong co hanh dong) thi coi nhu cham thuong.
        var now = Date.now(), last = this._tgLastTap;
        if (h.dbl && last && last.c === c && now - last.t <= TgKit.DBL_TAP_MS) {
            this._tgLastTap = null;
            if (h.dbl(c)) return;
        } else {
            this._tgLastTap = { c: c, t: now };
        }
        h.tap(c);
        return;
    }
    this._tgLastTap = null;
    if (h.tapElse) h.tapElse(p, c);
};

/** Vung tha giua ban: khung vang quanh (cx, cy) co (w, h). Ve vao this._dnHot. */
TgKit.table._tgHotBox = function (cx, cy, w, h) {
    if (!this._dnHot) { this._dnHot = new cc.DrawNode(); this.addChild(this._dnHot, 3); }
    this._dnHot.clear();
    CardTable.roundRect(this._dnHot, cx - w / 2, cy - h / 2, w, h, 10,
                        cc.color(0, 0, 0, 0), cc.color(255, 226, 92, 255));
};
TgKit.table._tgHotClear = function () { if (this._dnHot) this._dnHot.clear(); };

/**
 * Hang tay chom nhau: n la trong [handL, handR], la cach nhau cw-10, chat thi
 * ep lai (>= 14). Tra { x0 (tam la dau), step, cw, chh }. Ban dat la, ghi
 * handHit / _handCenters (qua _tgHandSlot) roi this.order = order.
 */
TgKit.table._tgHandRow = function (n, minStep) {
    var S = this.handS || 1;
    var cw = CardSprite.W * S, chh = CardSprite.H * S;
    var L = (this.handL === undefined) ? 120 : this.handL;
    var R = (this.handR === undefined) ? this.W - 92 : this.handR;
    var avail = R - L;
    var step = cw - 10;
    if (n > 1 && cw + step * (n - 1) > avail) {
        step = (avail - cw) / (n - 1);
        if (step < (minStep || 14)) step = (minStep || 14);
    }
    var total = cw + step * (n - 1);
    var x0 = Math.max(L, (L + R - total) / 2) + cw / 2;
    return { x0: x0, step: step, cw: cw, chh: chh };
};

/** Ghi vung cham + tam o cho la thu i (goi trong vong _syncHand, i tu 0). */
TgKit.table._tgHandSlot = function (i, n, c, x, row) {
    if (i === 0) { this.handHit = []; this._handCenters = []; }
    this._handCenters.push(x);
    this.handHit.push({ c: c, rect: cc.rect(x - row.step / 2, this.handY - row.chh / 2,
                                            (i === n - 1) ? row.cw : row.step, row.chh) });
};

/**
 * Dung n ghe (0 = minh). o.count: hien so la o ghe bot (mac dinh khong).
 */
TgKit.table._tgSeats = function (n, o) {
    o = o || {};
    this._seat = [];
    for (var i = 0; i < n; i++) {
        // 16/09 (anh soi Hearts): cho phep truyen `align` xuong - 'avatar' la
        // bang ten / bang tien can thang TAM AVATAR nhu Tongits, khong lech ra
        // phia trong ban theo `fx`.
        this._seat.push(TgKit.seat(this, { me: (i === 0), font: o.font || TonkUi.FONT,
                                           count: !!o.count, meCount: !!o.meCount,
                                           align: o.align }));
        this._seat[i].show(true);
    }
    this._seat[0].setName('YOU', TgKit.seatColor(0));
    return this._seat;
};

/**
 * Cho ghe bot theo so nguoi (cung bo cuc PusoyDos): [x, y, dir]. `seatY` hai
 * ghe ben, `topY` ghe tren. `order` (tuy chon) = cho tung ghe 1..n-1 trong
 * 'L' | 'T' | 'R' - Hearts ghe 1 ben TRAI, Spades ghe 1 ben PHAI.
 */
TgKit.table._tgBotSpots = function (n, seatY, topY, order) {
    var W = this.W, cx = W / 2;
    // 16/09: 78 -> 100 nhu Tongits. Voi align 'avatar' thi bang ten can thang
    // TAM avatar (ax = px - 47), ma bang bi kep o x >= 54 - de px = 78 la ax = 31,
    // bang bi day ra 54 nen lech han so voi avatar (va avatar cung cham mep man).
    var P = { L: [100, seatY, 1], T: [cx - 40, topY, 1], R: [W - 100, seatY, -1] };
    var def = (n === 4) ? ['L', 'T', 'R'] : (n === 3 ? ['L', 'R'] : ['T']);
    var use = order || def, out = [];
    for (var i = 0; i < use.length; i++) out.push(P[use[i]]);
    return out;
};

/** Dat ghe bot theo `spots` (tu _tgBotSpots), scale `s`. */
TgKit.table._tgPlaceSeats = function (spots, s) {
    for (var i = 1; i < this._seat.length && i - 1 < spots.length; i++) {
        this._seat[i].place(spots[i - 1][0], spots[i - 1][1], spots[i - 1][2], s || 1);
    }
};

/**
 * Nhan dien ghe (ten + avatar ngau nhien, giu qua cac tran) roi chay ghep tran
 * gia cho ghe moi. Goi o dau moi TRAN: `n` ghe, `seed`, `cb` khi da du nguoi.
 */
TgKit.table._tgJoinSeats = function (n, seed, cb) {
    var first = !this._tgIds, i;
    var id = TgKit.rejoinIdentities(this._tgIds, seed, n, this.avPool);
    this._tgIds = id;
    this.names = id.names;
    this.avKeys = id.avKeys;
    TonkUi.setAvatars(id.avKeys);
    for (i = 1; i < n; i++) {
        this._seat[i].setAvatar(id.avKeys[i]);
        this._seat[i].setName(this.names[i], TgKit.seatColor(i));
    }
    this._tgMatchmake(first ? TgKit.pickJoiners(n) : id.changed, cb);
};
