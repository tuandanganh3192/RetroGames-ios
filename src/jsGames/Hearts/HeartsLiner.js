/**
 * Hearts - HeartsLiner.js - bo ao GRAND OCEAN LINER (1910s) cua Hearts (anh chot huong 6 + duyet bo 52 mockup va 6 de
 * xuat 04/11/2026: "Ok"). Salon hang nhat tau vuot dai duong: ni xanh dem, vien go gu + day thung dong, kem nga, do
 * burgundy; Rose Pink #E8487E CHI la diem nhan (~20 %, nut PLAY / tim / vien sang).
 *
 * Moi anh nam o res/HeartsLiner/ (WebP, x1,8 px moi diem thiet ke), key `hln_*` dang ky them vao TonkUi.IMG -
 * key MOI, khong de key nao cua 7 game bai kia.
 *
 * Nhung cho BAT BUOC phai doi do dung chung (mat bai CardAssets, lung bai CardSkins, nen 5 ban, ten 8 lung / 5 ban,
 * avatar 'avatar_me', emoji) thi `install()` luc vao scene Hearts va `uninstall()` tra lai nguyen trang luc ra.
 * KHONG sua file dung chung (CardKit/, Tonk/, TrickKit/ - Spades dung chung TrickTable): CdnUpdater chi nap moi
 * duong dan MOT lan moi phien, game nao vao truoc thi ban cua game do thang.
 *
 * File khac (sanh, cua hang, ban, khoanh khac) dang ky anh rieng bang HeartsLiner.add({...}) / remap({...}) LUC
 * NAP FILE (truoc khi scene chay) - install() moi nap tat ca vao TonkUi.
 *
 * Khung may tu SpadesReunion.js (cung vo TgKit + TrickTable). Mockup 1536x1024 co hai dai den; man game = cat
 * (0, 80, 1536, 944) = 1536x864, 1,728 px moi diem. Viet ES5 (SpiderMonkey cua JSB).
 */
var HeartsLiner = (function () {

    var DIR = 'res/HeartsLiner/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (ban cat 1536x864) -> diem thiet ke

    var IMG = {
        // bo anh sang (Codex fx_kit nen trong suot, cut/cut_fx.py): manh sang luu XAM (setColor nhuom mau nao cung
        // dung), dong xu / hoa giay giu mau
        hln_fx_burst: { f: 'fx/burst.webp', w: 246, h: 245 },
        hln_fx_ring: { f: 'fx/ring.webp', w: 264, h: 268, vc: [132.61, 133.95] },     // vc: tam vong nhin thay (09/11 HR3)
        hln_fx_star: { f: 'fx/star.webp', w: 170, h: 181 },
        hln_fx_orb: { f: 'fx/orb.webp', w: 111, h: 113 },
        hln_fx_cardglow: { f: 'fx/cardglow.webp', w: 217, h: 287 },
        hln_fx_bolt: { f: 'fx/bolt.webp', w: 224, h: 254 },
        hln_fx_confetti: { f: 'fx/confetti.webp', w: 245, h: 246 },     // kit/k_confetti (vang / rose / nga)
        hln_fx_coin: { f: 'fx/coin.webp', w: 106, h: 98 }
    };

    /**
     * Bang MAU TRANG THAI (luat 17, anh duyet chu giai hl_legend 04/11): MOT trang thai = MOT mau o moi cho - nut,
     * the ghe, chu, bang ket. Ten luon TRANG tren bang ten.
     */
    var COL = {
        turn: cc.color(255, 255, 255),     // DEN LUOT: vong trang dem nguoc (bat dau 12 gio, voi theo chieu kim), bong "..."
        warn: cc.color(255, 176, 32),      // vong dem nguoc sap het (ho phach) -> do giay cuoi
        pass: cc.color(139, 92, 246),      // PASS (doi 3 la): nut PASS, mui ten lon, bien PASS LEFT..., 3 la chon / nhan - tim #8B5CF6
        pts: cc.color(224, 42, 60),        // DIEM PHAT: moi la co, Q bich, huy hieu tim, +1 / +13, HEARTS BROKEN - do co #E02A3C
        clean: cc.color(46, 204, 113),     // VAN SACH (0 diem): CLEAN / 0 - xanh la #2ECC71
        moon: cc.color(201, 167, 255),     // SHOOT THE MOON - tim trang #C9A7FF (+ bac)
        win: cc.color(255, 200, 61),       // THANG / thap nhat van / VICTORY / xu - vang #FFC83D
        rose: cc.color(232, 72, 126),      // nut PLAY + diem nhan chu de - Rose Pink #E8487E (CHI diem nhan ~20 %)
        hint: cc.color(255, 176, 32),      // nut HINT - ho phach
        navy: cc.color(20, 28, 51),        // xanh dem (nut trung tinh, chu tren the kem)
        cream: cc.color(250, 238, 214),    // kem nga (long popup, bang ten)
        brown: cc.color(74, 38, 22),       // chu nau go gu tren nen kem
        brass: cc.color(214, 168, 86),     // dong thau
        burgundy: cc.color(122, 22, 40),   // do burgundy (tam tieu de)
        name: cc.color(255, 255, 255),
        // 09/11 (luat anh, nhac nhieu lan: "cam chu nau den tren nen kem"): chu cau / nhan tren nen kem = TEAL DAM #17505d
        // + NotoSans-Bold (`noto`), so to moi dung font dam cung mau (nhu Battle Match)
        teal: cc.color(23, 80, 93),
        ink: cc.color(40, 22, 14)
    };
    // ten cu cua khung may SpadesReunion (code chep sang con goi): tro ve mau Hearts tuong ung
    COL.play = COL.rose;
    COL.pay = COL.pts;
    COL.us = COL.rose;
    COL.them = COL.win;
    COL.nil = COL.pass;
    COL.made = COL.clean;
    COL.set = COL.pts;
    COL.bags = COL.hint;
    COL.sky = cc.color(150, 170, 220);

    // 24 avatar tron (res/HeartsLiner/av, nguoi lon My / Canada / Anh / Uc, trang phuc da tiec 1910s - research 16.5)
    // - ten di theo mat (bot lay NGAU NHIEN trong bo 24, mat nao ten nay). Ba mat mockup: av_f_01 PAULINE (trai),
    // av_m_01 BEN (tren), av_f_02 MICHELE (phai).
    var AV_NAME = {
        av_f_01: 'PAULINE', av_f_02: 'MICHELE', av_f_03: 'CAROL', av_f_04: 'SUSAN', av_f_05: 'BARBARA', av_f_06: 'NANCY',
        av_f_07: 'JUDY', av_f_08: 'DEBBIE', av_f_09: 'JOANNE', av_f_10: 'LORRAINE', av_f_11: 'GWEN', av_f_12: 'MAUREEN',
        av_m_01: 'BEN', av_m_02: 'FRANK', av_m_03: 'GARY', av_m_04: 'DOUG', av_m_05: 'PHIL', av_m_06: 'RAY',
        av_m_07: 'TED', av_m_08: 'BARRY', av_m_09: 'NIGEL', av_m_10: 'COLIN', av_m_11: 'ROGER', av_m_12: 'MITCH'
    };
    var AV_POOL = { f: [], m: [] };
    // Avatar cua minh: TRUNG TINH (mu newsboy xanh dem + kinh tron den + ao co lo kem) - mockup o YOU.
    var AV_ME = 'hln_av_me';
    IMG.hln_av_me = { f: 'av/av_me.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['hln_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('hln_' + k);
        }
    })();

    // id ni trong CardSkins.FELTS -> ban Liner (giu id: do da mua van con). Thu tu = bac FREE..DIAMOND (mockup hl_table,
    // hl_skin1_cabin .. hl_skin4_ballroom, ten anh duyet 04/11 - de xuat 5).
    var FELT = {
        casino: { bg: 'bg_salon.webp', name: 'FIRST CLASS SALON' },
        green: { bg: 'bg_cabin.webp', name: "CAPTAIN'S CABIN" },
        garden: { bg: 'bg_palm.webp', name: 'PALM COURT' },
        carpet: { bg: 'bg_deck.webp', name: 'SUNSET DECK' },
        ocean: { bg: 'bg_ballroom.webp', name: 'CRYSTAL BALLROOM' }
    };
    // id lung trong CardSkins.BACKS -> ten lung Liner (thu tu bay hang cua cua hang = thu tu to hl_backs).
    var BACK_NAME = {
        red: 'MAIDEN VOYAGE', paw: 'COMPASS ROSE', unicorn: 'PORTHOLE', cake: 'ROPE & ANCHOR',
        shield: 'STAINED GLASS', xmas: 'MAHOGANY SALON', dots: "CAPTAIN'S CREST", diamond: 'BLUE RIBAND'
    };
    var BG_W = 1600, BG_H = 900;
    // nen 16:9; man rong hon: gian 2 dai ni hai ben huy hieu (px nen), 3 doan con lai (goc + huy hieu) giu nguyen
    var BG_STR = [[300, 500], [1100, 1300]];

    /**
     * Key TonkUi.IMG DUNG CHUNG bi DOI ANH khi dang o Hearts (install luu ban goc, uninstall tra lai).
     * Gia tri = { f, w, h, ins? } trong res/HeartsLiner/, hoac chuoi = muon nguyen ban ghi cua key hln_* khac.
     * File khac them bang HeartsLiner.remap({...}) luc nap file.
     */
    var REMAP = { avatar_me: AV_ME };

    var _saved = null;

    function _path(f) { return DIR + f; }
    function _hasFile(f) {
        try { return jsb.fileUtils.isFileExist(_path(f)); } catch (e) { return true; }
    }

    /**
     * Anh doi qua CDN ma GIU TEN khong an trong cung phien app (TextureCache giu texture cu theo duong dan,
     * addSpriteFrames bo qua plist da nap - memory anh-cdn-khong-an-ngay-trong-phien). File JS nay duoc nap
     * lai moi ban CDN moi -> `_fresh` = true -> lan install dau tien go sach anh Liner khoi cache mot lan.
     */
    var _fresh = true;
    function purge() {
        if (!_fresh) return;
        _fresh = false;
        var tc = cc.textureCache, k, r;
        var drop = function (p) { if (tc.getTextureForKey(p)) tc.removeTextureForKey(p); };
        try {
            if (tc.getTextureForKey(_path('cards.webp'))) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(_path('cards.plist'));
                tc.removeTextureForKey(_path('cards.webp'));
            }
            for (k in IMG) drop(_path(IMG[k].f));
            for (k in REMAP) { r = REMAP[k]; if (r && typeof r === 'object' && r.f) drop(_path(r.f)); }
            for (k in FELT) drop(_path(FELT[k].bg));
        } catch (e) { cc.log('HeartsLiner: go cache anh loi ' + e); }
    }

    /**
     * Nhac nen Liner: sanh / ban hai bai rieng (anh 03/11: "background music lobby/in game khac nhau va hop
     * theme"). 04/11: TAM dung hai bai co san trong scratch-mh/card-audio (chua co bai rieng Hearts, khong ZPS) -
     * phien chinh thay bai rieng thi chi doi file snd/ + `loop`. Chua co file thi music() IM (khong loi).
     * `loop` = so mau vong / 32000 (card_sound.py in "vong ... mau"); file = vong + 1,5 s duoi. Co file roi thi
     * sua `loop` cho dung so card_sound.py in ra.
     */
    var MUSIC = {
        // 05/11 ZPS bai rieng: sanh ragtime salon tau 1910s (vong 70,38 s), ban piano salon em (vong 76,50 s).
        // Moi file = vong + 1,5 s duoi (card-audio/out/HeartsLiner), 32 kHz.
        lobby: { path: DIR + 'snd/m_lobby.ogg', f: 'snd/m_lobby.ogg', loop: 2252211 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', f: 'snd/m_table.ogg', loop: 2447949 / 32000, vol: 0.45 }
    };
    var _musicOk = {};
    /** Phat nhac `where` ('lobby' | 'table'); thieu CardSnd (ban cu) hoac thieu file thi im. */
    function music(where) {
        var t = MUSIC[where];
        if (!t || typeof CardSnd === 'undefined') return;
        if (_musicOk[where] === undefined) {
            var ok = false;
            try { ok = !!(typeof jsb !== 'undefined' && jsb.fileUtils && jsb.fileUtils.isFileExist(t.path)); } catch (e) {}
            _musicOk[where] = ok;
        }
        if (_musicOk[where]) CardSnd.music(t, t.vol);
    }
    /** Tieng chung game bai (CardSnd: deal shuffle flip toss pick meld coin click tick win lose fanfare). */
    function snd(name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); }
    /** Ha nhac `ms` mili giay cho tieng ket noi len. */
    function duck(ms) { if (typeof CardSnd !== 'undefined') CardSnd.duck(ms); }

    function install() {
        if (_saved) return;
        purge();
        if (typeof CardSnd !== 'undefined') CardSnd.init();
        TonkUi.addImages(DIR, IMG);
        var deck = _hasFile('cards.plist');
        if (deck) cc.spriteFrameCache.addSpriteFrames(_path('cards.plist'), _path('cards.webp'));
        var IMGS = TonkUi.IMG, i;
        _saved = {
            faceFrame: CardAssets.faceFrame,
            backImgFrame: CardSkins.backImgFrame,
            img: {},
            felts: [],
            backs: []
        };
        if (deck) {
            CardAssets.faceFrame = function (card) {
                if (card >= 0 && card <= 51) {
                    var f = cc.spriteFrameCache.getSpriteFrame('hln_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
            CardSkins.backImgFrame = function (sk) {
                sk = sk || CardSkins.back();
                return cc.spriteFrameCache.getSpriteFrame('hln_back_' + sk.id) || _saved.backImgFrame.call(CardSkins, sk);
            };
        }
        for (i = 0; i < CardSkins.FELTS.length; i++) {
            var fe = CardSkins.FELTS[i], v = FELT[fe.id];
            _saved.felts.push({ o: fe, bg: fe.bg, name: fe.name });
            if (v && _hasFile(v.bg)) { fe.bg = _path(v.bg); fe.name = v.name; }
        }
        for (i = 0; i < CardSkins.BACKS.length; i++) {
            var bk = CardSkins.BACKS[i];
            _saved.backs.push({ o: bk, name: bk.name });
            if (BACK_NAME[bk.id]) bk.name = BACK_NAME[bk.id];
        }
        for (var k in REMAP) {
            var r = REMAP[k];
            if (typeof r === 'string') {
                if (!IMGS[r] || !_hasFile(IMGS[r].f)) continue;
                _saved.img[k] = IMGS[k];
                IMGS[k] = IMGS[r];
            } else {
                if (!_hasFile(r.f)) continue;
                _saved.img[k] = IMGS[k];
                IMGS[k] = { f: r.f, w: r.w, h: r.h, ins: r.ins, band: r.band, dir: DIR };
            }
        }
    }

    function uninstall() {
        if (!_saved) return;
        CardAssets.faceFrame = _saved.faceFrame;
        CardSkins.backImgFrame = _saved.backImgFrame;
        var i;
        for (i = 0; i < _saved.felts.length; i++) {
            var s = _saved.felts[i];
            s.o.bg = s.bg; s.o.name = s.name;
        }
        for (i = 0; i < _saved.backs.length; i++) _saved.backs[i].o.name = _saved.backs[i].name;
        for (var k in _saved.img) {
            if (_saved.img[k]) TonkUi.IMG[k] = _saved.img[k];
            else delete TonkUi.IMG[k];
        }
        _saved = null;
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Hearts: tat nhac ngay
    }

    /** Sprite anh hln_* dung co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    // Chu cua mockup Liner (kit/fontcmp.py 04/11: CONFIRM / 75 COINS WILL BE LOST dau net tron, LEAVE MATCH? serif
    // chan dam): nut / HUD / ten = Nunito Black (FONT), cau dai = Nunito ExtraBold (FONT_B),
    // tieu de tam burgundy + chu luat = serif dam (FONT_K - `black`). Thieu file thi TonkUi.text tu ve font he thong.
    var FONT = DIR + 'Nunito-Black.ttf', FONT_B = DIR + 'Nunito-ExtraBold.ttf', FONT_K = DIR + 'Merriweather-Black.ttf';
    // 09/11: chu manh tren nen kem (luat anh: teal dam + NotoSans-Bold; ban subset Latin cua Battle Match, du ASCII)
    var FONT_N = DIR + 'NotoSans-Bold.ttf';

    /**
     * 09/11 (anh: "Nhieu text bi mo co the do scale, vi du text dealing..."; luat chung chu-ttf-mo-ve-co-x-q, mau Spades
     * textQ): engine ve glyph TTF o CO CHU x CSF (CSF = 1) ma khung game bai cao 500 diem -> may 1080 px phong moi chu ~2,16
     * lan -> nhoe. Ve nhan o co x Q (Q = cc.view.getScaleY, 1..3, lam tron 0,25) roi thu 1/Q TREN TUNG NHAN CON -> net dung
     * pixel man. Node tra ve giu nguyen giao keo (getContentSize / setFontSize theo diem thiet ke).
     */
    function textQ() {
        var q = 1;
        try { if (cc.view && cc.view.getScaleY) q = cc.view.getScaleY(); } catch (e) { q = 1; }
        if (!(q > 1)) return 1;
        return Math.min(3, Math.ceil(q * 4) / 4);
    }

    /**
     * Chu co bong mo. Mac dinh sans dam; `bold` = sans vua; `black` = serif dam (tieu de); `noto` = NotoSans-Bold (chu
     * cau / nhan tren nen kem, 09/11); `font` = duong dan rieng.
     * o: { color, ax, ay, shadow, shadowColor, outline, outlineW, shDY, font, bold, black, noto }
     * KHONG setScale > 1 len chu (nhoe) - chu to thi doi CO.
     */
    function text(s, size, o) {
        o = o || {};
        var q = textQ();
        var node = TonkUi.text(s, size * q, {
            font: o.font || (o.noto ? FONT_N : (o.black ? FONT_K : (o.bold ? FONT_B : FONT))),
            color: o.color || cc.color(255, 255, 255),
            ax: o.ax, ay: o.ay,
            shadow: (o.shadow === undefined) ? true : o.shadow,
            shadowColor: o.shadowColor || cc.color(8, 10, 24),
            outline: o.outline, outlineW: o.outlineW
        });
        // bay: shadow false thi con dau CHINH LA chu - khong dich
        if (o.shDY !== undefined && o.shadow !== false) {
            var sh = node.getChildren()[0];
            if (sh) sh.setPosition(0, -o.shDY);
        }
        if (q > 1) {
            var ch = node.getChildren();
            for (var i = 0; i < ch.length; i++) ch[i].setScale(1 / q);
            var lb = node.lb, fsz = node.setFontSize;
            node.getContentSize = function () {
                var c = lb.getContentSize();
                return cc.size(c.width / q, c.height / q);
            };
            node.setFontSize = function (v) { fsz(v * q); };
        }
        node._hlnQ = q;
        return node;
    }

    /**
     * 09/11 (anh: "Nhieu text bi mo co the do scale"): chu `t` (HLN.text co `size`) nam trong node bi PHONG k > 1 (vd tam
     * tieu de popup sanh phong theo cao mockup) -> ve lai o co size x k roi thu 1/k: co tren man giu nguyen, texture chu
     * khong bi phong (net). Giu he so fit (< 1) da co.
     */
    function crisp(t, size, k) {
        if (!t || !(k > 1.001) || !t.setFontSize) return t;
        var sc = t.getScaleX();
        t.setFontSize(size * k);
        t.setScale(sc / k);
        return t;
    }

    /** Thu nho chu `t` cho vua `maxW` du (khong ep ngang - thu ca hai chieu). */
    function fit(t, maxW) {
        var w = t.getContentSize().width;
        if (w > maxW && w > 0) t.setScale(maxW / w);
        return t;
    }

    /**
     * Nen ban theo ni dang chon. Man 16:9 phu vua khit; man rong hon (20:9...) KHONG phong ca anh
     * (mat vien tren/duoi) ma gian dai giua theo ngang, hai dau ban giu nguyen.
     */
    function tableBg(W, H) {
        var sk = CardSkins.feltSkin();
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_salon.webp');
        var k = H / BG_H, sp;
        if (W / k <= BG_W + 1) {
            sp = new cc.Sprite(f);
            sp.setScale(Math.max(W / BG_W, H / BG_H));
            sp.setPosition(W / 2, H / 2);
            return sp;
        }
        // 5 manh cung texture: doan giu nguyen ve truoc, 2 dai gian ve SAU va de len hang xom 1 px moi ben (anh
        // lien mach nen cho chong khong lo, khong ho khe do lam tron)
        var root = new cc.Node(), extra = (W / k - BG_W) / 2, x = 0, i, a, b, cut = [0];
        root.setContentSize(cc.size(W / k, BG_H));
        root.setAnchorPoint(0.5, 0.5);
        for (i = 0; i < BG_STR.length; i++) cut.push(BG_STR[i][0], BG_STR[i][1]);
        cut.push(BG_W);
        var strips = [];
        for (i = 0; i + 1 < cut.length; i++) {
            a = cut[i]; b = cut[i + 1];
            var str = (i % 2 === 1), w = (b - a) + (str ? extra : 0);
            if (str) strips.push([a, b, x, w]);
            else {
                sp = new cc.Sprite(f, cc.rect(a, 0, b - a, BG_H));
                sp.setAnchorPoint(0, 0);
                sp.setPosition(x, 0);
                root.addChild(sp, 0);
            }
            x += w;
        }
        for (i = 0; i < strips.length; i++) {
            var q = strips[i];
            sp = new cc.Sprite(f, cc.rect(q[0] - 1, 0, q[1] - q[0] + 2, BG_H));
            sp.setAnchorPoint(0, 0);
            sp.setScaleX((q[3] + 2) / (q[1] - q[0] + 2));
            sp.setPosition(q[2] - 1, 0);
            root.addChild(sp, 1);
        }
        root.setScale(k);
        root.setPosition(W / 2, H / 2);
        return root;
    }

    /** Khung 9-slice cho anh hln_* ve o x1,8 (ins tinh theo px anh). */
    function slice9(k, w, h) { return TonkUi.slice(k, w, h, PX); }

    /**
     * Toa do mockup -> diem thiet ke. `x`, `y` = px tren ban cat 1536x864 (goc tren-trai), tra cc.p
     * (y len). `ax` = neo ngang: 0 = canh trai man, 0.5 = canh giua man (mac dinh), 1 = canh phai -
     * man 20:9 rong hon 889 thi do lech them (W - 889) * ax.
     */
    function at(x, y, W, ax) {
        var w = W || 889;
        return cc.p(x / MK + (w - 889) * ((ax === undefined) ? 0.5 : ax), 500 - y / MK);
    }

    /**
     * Go listener AN TOAN, DUNG MOT LAN. 09/11 (dau moi agent Klondike, tai hien o Hearts: harness shots_r0911.js
     * r_lsn_miss): JSB go listener = engine release -> huy -> proxy JS chet; `cc.eventManager.removeListener` LAN NUA voi
     * object do = JSB_PRECONDITION2 nem "Invalid Native Object" (jsb_cocos2dx_auto.cpp
     * js_cocos2dx_EventDispatcher_removeEventListener). Nut popup tu go listener khi nut da bi huy (CLAIM nhiem vu tu
     * removeFromParent trong cb, luoi shop dung lai khi doi tab...) nhung VAN nam trong `_fixedLs` -> popup.close() nem
     * o listener chet -> close() dung giua chung: popup khong go, onClose khong chay (_missPop ket -> khong mo lai duoc),
     * man toi nuot moi cham = KET. Co `_hlnOff` + try/catch: go lai / go listener ma file chung (TonkUi) da tu go -> bo qua.
     */
    function unlisten(ls) {
        if (!ls || ls._hlnOff) return;
        ls._hlnOff = true;
        try { cc.eventManager.removeListener(ls); } catch (e) { cc.log('HeartsLiner: go listener loi ' + e); }
    }
    /** Rut `ls` khoi danh sach listener popup (de close() khong dung lai object da chet). */
    function dropLs(list, ls) {
        if (!list) return;
        var i = list.indexOf(ls);
        if (i >= 0) list.splice(i, 1);
    }

    /**
     * Bat cham cho nut: `parent._fixedLs` (hop hoi uu tien co dinh, nhu TonkUi.popup) thi dang ky -60 va tu go
     * khi nut da roi cay (rut KHOI `_fixedLs` luon - xem unlisten); khong thi listener theo cay node.
     */
    function _touchIn(node, vis, w, h, cb, parent) {
        var rect = cc.rect(0, 0, w, h);
        var fixed = !!(parent && parent._fixedLs);
        var list = fixed ? parent._fixedLs : null;
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (fixed && TonkUi.gone(node)) { dropLs(list, ls); unlisten(ls); return false; }
                for (var p = node; p; p = p.getParent()) if (!p.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, node.convertToNodeSpace(touch.getLocation()))) return false;
                vis.setScale(0.93);
                return true;
            },
            onTouchEnded: function (touch) {
                // nut bi huy giua hai pha (popup dong bang phim back / het gio...) -> khong cham node chet
                if (TonkUi.gone(node)) return;
                vis.setScale(1);
                if (cc.rectContainsPoint(rect, node.convertToNodeSpace(touch.getLocation())) && cb) {
                    snd('click');
                    cb();
                }
            },
            onTouchCancelled: function () { if (!TonkUi.gone(node)) vis.setScale(1); }
        });
        if (fixed) { cc.eventManager.addListener(ls, -60); list.push(ls); }
        else cc.eventManager.addListener(ls, node);
    }

    /**
     * Nut anh hln_* (pill 9-slice khi co `ins`, khong thi anh nguyen co) + chu. Tra node (neo giua) co
     * setLabel / setEnabled / isEnabled / .lb (chu) / .vis (node hinh - gan them icon vao day).
     * o: { size, bold, color, shadowColor, outline, outlineW, tx, ty, z, off (key anh luc tat), offColor, maxW }
     */
    function pill(parent, key, label, w, h, cb, o) {
        o = o || {};
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var mk = function (k) {
            var aa = TonkUi.IMG[k];
            if (aa && aa.ins) return slice9(k, w, h);
            var sp = img(k);
            if (aa) sp.setScale(sp.getScale() * w / (aa.w * PX));
            return sp;
        };
        var on = mk(key), off = o.off ? mk(o.off) : null;
        vis.addChild(on, 0);
        if (off) { vis.addChild(off, 0); off.setVisible(false); }
        var t = text(label, o.size || 20, { bold: o.bold, black: o.black, color: o.color, outline: o.outline, outlineW: o.outlineW,
                                            shadowColor: o.shadowColor || cc.color(10, 14, 30), shDY: o.shDY,
                                            shadow: o.shadow });
        t.setPosition(o.tx || 0, (o.ty === undefined) ? 1 : o.ty);
        if (o.maxW) fit(t, o.maxW);
        vis.addChild(t, 2);
        node.lb = t;
        node.vis = vis;
        var en = true;
        node.setLabel = function (s) { t.setString(s); if (o.maxW) { t.setScale(1); fit(t, o.maxW); } };
        node.setEnabled = function (v) {
            en = !!v;
            if (off) { on.setVisible(en); off.setVisible(!en); }
            if (o.offColor) t.setColor(en ? (o.color || cc.color(255, 255, 255)) : o.offColor);
        };
        node.isEnabled = function () { return en; };
        node.setAd = function () {};
        node.isAd = function () { return false; };
        _touchIn(node, vis, w, h, function () { if (en && cb) cb(); }, parent);
        parent.addChild(node, o.z || 3);
        return node;
    }

    /** Anh hln_* dat vao `parent` tai (x, y), z. */
    function put(parent, k, x, y, z) {
        var sp = img(k);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 0);
        return sp;
    }

    /** Chu dat vao `parent` tai (x, y). o nhu text() + { z, maxW }. */
    function putText(parent, s, size, x, y, o) {
        var t = text(s, size, o);
        t.setPosition(x, y);
        if (o && o.maxW) fit(t, o.maxW);
        parent.addChild(t, (o && o.z) || 3);
        return t;
    }

    /**
     * Hieu ung anh sang - anh Codex nen trong suot, tia / qua cau mo dan TRON nen xoay, phong to bao nhieu cung
     * khong lo mep. Moi ham tu gan node vao `parent` ngay (JSB nha node chua gan). `col` (tuy chon) nhuom mau.
     */
    function additive(sp) {
        var tx = sp.getTexture && sp.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        if (sp.setBlendFunc) sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        return sp;
    }
    var fx = {
        additive: additive,
        /** Chum tia XOAY (2 lop nguoc chieu) + nhip tho, no ra sau `delay`. Tra node (cascade opacity). */
        burst: function (parent, x, y, z, k, delay, col) {
            var node = new cc.Node();
            node.setCascadeOpacityEnabled(true);
            node.setPosition(x, y);
            parent.addChild(node, z);
            var a = img('hln_fx_burst'), b = img('hln_fx_burst');
            if (col) { a.setColor(col); b.setColor(col); }
            var s0 = a.getScale() * k;
            a.setScale(s0);
            b.setScale(s0 * 0.8);
            b.setOpacity(150);
            b.setRotation(10);
            node.addChild(b, 0);
            node.addChild(a, 1);
            a.runAction(cc.repeatForever(cc.rotateBy(16, 360)));
            b.runAction(cc.repeatForever(cc.rotateBy(11, -360)));
            node.setScale(0.3);
            node.setOpacity(0);
            node.runAction(cc.sequence(cc.delayTime(delay || 0),
                cc.spawn(cc.fadeIn(0.22), cc.scaleTo(0.5, 1).easing(cc.easeBackOut())),
                cc.callFunc(function () {
                    node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, 1.07).easing(cc.easeSineInOut()),
                                                                cc.scaleTo(0.9, 1).easing(cc.easeSineInOut()))));
                })));
            return node;
        },
        /** Vong song xung kich no tu (x, y) ra duong kinh `k` lan anh goc (256 px). */
        shock: function (parent, x, y, z, k, delay, col) {
            var r = additive(img('hln_fx_ring'));
            if (col) r.setColor(col);
            var s0 = r.getScale() * k;
            r.setPosition(x, y);
            r.setScale(s0 * 0.2);
            r.setOpacity(0);
            parent.addChild(r, z);
            r.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.03, 255),
                cc.spawn(cc.scaleTo(0.6, s0).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(0.18), cc.fadeOut(0.42))),
                cc.removeSelf()));
        },
        /** `n` sao lap lanh bung toa ra tu (x, y), bay xa toi `dist` (du). */
        stars: function (parent, x, y, z, n, dist, delay, k, col) {
            for (var i = 0; i < n; i++) {
                var sp = additive(img('hln_fx_star'));
                if (col) sp.setColor(col);
                var s0 = sp.getScale() * (k || 1) * (0.4 + Math.random() * 0.6);
                var ang = (i / n) * 2 * Math.PI + Math.random() * 0.5, d = dist * (0.45 + Math.random() * 0.55);
                var t = 0.55 + Math.random() * 0.4;
                sp.setPosition(x, y);
                sp.setScale(0.01);
                sp.setRotation(Math.random() * 90);
                parent.addChild(sp, z);
                sp.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.06),
                    cc.spawn(cc.moveBy(t, Math.cos(ang) * d, Math.sin(ang) * d).easing(cc.easeExponentialOut()),
                             cc.sequence(cc.scaleTo(t * 0.2, s0), cc.delayTime(t * 0.4), cc.scaleTo(t * 0.4, 0.01)),
                             cc.rotateBy(t, 140)),
                    cc.removeSelf()));
            }
        },
        /** Sao nhay lap lanh ngau nhien trong khung w x h quanh (x, y): moi `every` giay mot sao, suot `sec` giay (0 = mai). */
        twinkle: function (parent, x, y, w, h, z, every, sec, k, delay, col) {
            var host = new cc.Node();
            parent.addChild(host, z);
            var one = function () {
                var sp = additive(img('hln_fx_star'));
                if (col) sp.setColor(col);
                var s0 = sp.getScale() * (k || 1) * (0.3 + Math.random() * 0.45);
                sp.setPosition(x + (Math.random() - 0.5) * w, y + (Math.random() - 0.5) * h);
                sp.setScale(0.01);
                host.addChild(sp, 0);
                sp.runAction(cc.sequence(cc.spawn(cc.sequence(cc.scaleTo(0.16, s0).easing(cc.easeSineOut()),
                                                              cc.scaleTo(0.3, 0.01).easing(cc.easeSineIn())),
                                                  cc.rotateBy(0.46, 90)),
                                         cc.removeSelf()));
            };
            if (!sec) {
                host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
                    host.runAction(cc.repeatForever(cc.sequence(cc.callFunc(one), cc.delayTime(every))));
                })));
                return host;
            }
            var acts = [cc.delayTime(delay || 0)], n = Math.max(1, Math.floor(sec / every)), i;
            for (i = 0; i < n; i++) { acts.push(cc.callFunc(one)); acts.push(cc.delayTime(every)); }
            host.runAction(cc.sequence(acts));
            return host;
        },
        /**
         * 09/11 (anh: "anh sang luot gui daily bonus, anh sang luot btn play to va trong rat gia, sua lai 2 cho nay cho that
         * khop, that dep"; chep cach Spades 06/11 - SpadesReunion.fx.shine): vet sang THAT qua anh `key` dat tai (0, 0) cua
         * `parent` (co anh x `o.k`). Dai sang xien `o.deg` do, rong `o.bw` du = `o.n` hang x 7 cot MANH cua chinh anh
         * (setTextureRect - ban sao cong sang additive nhuom `o.col`) -> chi sang tren PHAN ANH (theo alpha anh), KHONG loe
         * ra ngoai vien nhu qua cau orb cu; 7 cot mo theo chuong (0,12 .. 1 .. 0,12) -> mep dai mem; moi khung chi doi khung
         * cat + vi tri (cung texture, cung blend; khong DrawNode). `o.glint` = [x, y]: sao loe o do khi dai sang di qua. Tu go.
         */
        shine: function (parent, key, z, o) {
            o = o || {};
            if (!IMG[key]) return 0;
            var probe = img(key), cs = probe.getContentSize();
            var TW = cs.width, TH = cs.height, s0 = probe.getScale() * (o.k || 1);
            if (!(TW > 0 && TH > 0)) return 0;
            var W = TW * s0, H = TH * s0;
            var N = o.n || 24, bw = o.bw || 38, sl = Math.tan((o.deg === undefined ? 24 : o.deg) * Math.PI / 180);
            var t = o.t || 0.9, op = o.op || 150, col = o.col || cc.color(255, 246, 222);
            var PROF = [0.12, 0.35, 0.7, 1, 0.7, 0.35, 0.12], C = PROF.length, cw = bw / C;
            var sh = H / N, th = TH / N, x0 = -W / 2 - bw / 2 - H * sl, dx = W + bw + H * sl, i, c;
            var host = new cc.Node();
            parent.addChild(host, z);
            var cells = [];
            for (i = 0; i < N; i++) {
                for (c = 0; c < C; c++) {
                    var sp = additive(img(key));
                    sp.setScale(s0);
                    sp.setColor(col);
                    sp.setOpacity(Math.round(op * PROF[c]));
                    sp.setVisible(false);
                    host.addChild(sp);
                    cells.push(sp);
                }
            }
            var put = function (e) {
                var bx = x0 + dx * e, n = 0;
                for (var r = 0; r < N; r++) {
                    var yb = -H / 2 + r * sh, xs = bx + (r + 0.5) * sh * sl;
                    for (var q = 0; q < C; q++, n++) {
                        var cp = cells[n], xl = Math.max(-W / 2, xs + (q - C / 2) * cw), xr = Math.min(W / 2, xs + (q + 1 - C / 2) * cw);
                        if (xr - xl < 0.05) { cp.setVisible(false); continue; }
                        cp.setTextureRect(cc.rect((xl + W / 2) / s0, TH - (r + 1) * th, (xr - xl) / s0, th));
                        cp.setPosition((xl + xr) / 2, yb + sh / 2);
                        cp.setVisible(true);
                    }
                }
            };
            var tt = 0, done = false;
            host.schedule(function (dt) {
                if (done) return;
                tt += dt;
                var u = Math.min(1, tt / t);
                put((1 - Math.cos(Math.PI * u)) / 2);
                if (u >= 1) {
                    done = true;
                    host.unscheduleAllCallbacks();
                    host.runAction(cc.sequence(cc.delayTime(0.02), cc.removeSelf()));
                }
            }, 0);
            if (o.glint) {
                var g = additive(img('hln_fx_star')), gs = g.getScale() * (o.glintK || 0.42);
                g.setColor(col);
                g.setPosition(o.glint[0], o.glint[1]);
                g.setScale(0.01);
                parent.addChild(g, z + 1);
                // sao loe dung luc loi dai sang di qua cho do (easing sin nguoc)
                var u0 = Math.max(0, Math.min(1, (o.glint[0] - x0 - (o.glint[1] + H / 2) * sl) / dx));
                var tg = t * Math.acos(1 - 2 * u0) / Math.PI;
                g.runAction(cc.sequence(cc.delayTime(tg), cc.spawn(cc.sequence(cc.scaleTo(0.14, gs).easing(cc.easeSineOut()),
                                                                               cc.scaleTo(0.32, 0.01).easing(cc.easeSineIn())),
                                                                   cc.rotateBy(0.46, 75)), cc.removeSelf()));
            }
            return t;
        },
        /** Vet sang (qua cau dep doc) quet ngang qua dai rong `w`, cao `h`, tam (x, y). */
        sweep: function (parent, x, y, w, h, z, delay, col) {
            var o = additive(img('hln_fx_orb')), ow = IMG.hln_fx_orb.w * PX, bs = o.getScale();
            if (col) o.setColor(col);
            o.setScaleX(bs * h * 0.75 / ow);
            o.setScaleY(bs * h * 1.6 / ow);
            o.setPosition(x - w / 2, y);
            o.setOpacity(0);
            parent.addChild(o, z);
            o.runAction(cc.sequence(cc.delayTime(delay || 0),
                cc.spawn(cc.moveBy(0.75, w, 0).easing(cc.easeSineInOut()),
                         cc.sequence(cc.fadeTo(0.18, 230), cc.delayTime(0.37), cc.fadeOut(0.2))),
                cc.removeSelf()));
        },
        /** Tia set (bolt) loe tai (x, y) xoay `rot` do, dai `k` lan anh goc, chop 2 nhip roi tat. */
        bolt: function (parent, x, y, z, k, rot, delay, col) {
            var l = additive(img('hln_fx_bolt')), s0 = l.getScale() * k;
            l.setColor(col || COL.play);
            l.setPosition(x, y);
            l.setScale(s0);
            l.setRotation(rot || 0);
            l.setOpacity(0);
            parent.addChild(l, z);
            l.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.03, 255), cc.delayTime(0.06), cc.fadeTo(0.05, 60),
                cc.fadeTo(0.04, 230), cc.delayTime(0.08), cc.fadeOut(0.22), cc.removeSelf()));
        },
        /** `n` manh hoa giay roi tu tren khung rong `w` quanh x, tu do cao y xuong `fall` du. */
        confetti: function (parent, x, y, z, n, w, fall, delay) {
            for (var i = 0; i < n; i++) {
                var c = img('hln_fx_confetti'), s0 = c.getScale() * (0.35 + Math.random() * 0.3);
                var t = 1.4 + Math.random() * 0.9;
                c.setPosition(x + (Math.random() - 0.5) * w, y + Math.random() * 30);
                c.setScale(s0);
                c.setRotation(Math.random() * 360);
                c.setOpacity(0);
                parent.addChild(c, z);
                c.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.5), cc.fadeIn(0.1),
                    cc.spawn(cc.moveBy(t, (Math.random() - 0.5) * 60, -fall).easing(cc.easeSineIn()),
                             cc.rotateBy(t, (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 200)),
                             cc.sequence(cc.delayTime(t * 0.7), cc.fadeOut(t * 0.3))),
                    cc.removeSelf()));
            }
        },
        /**
         * Dong xu vang bay thanh DONG tu (x0, y0) toi (x1, y1) theo cung cong (bezier), `n` dong cach nhau `gap` s.
         * `onEach(i)` goi khi tung dong toi dich (tieng coin / nhay vi). Tra thoi gian toi dong cuoi.
         */
        coins: function (parent, x0, y0, x1, y1, z, n, gap, delay, onEach, k) {
            var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
            var nx = -dy / len, ny = dx / len, bend = Math.min(140, len * 0.35);
            var t = 0.55 + Math.min(0.35, len / 1600);
            var mk = function (i) {
                var c = img('hln_fx_coin'), s0 = c.getScale() * (k || 0.5);
                c.setPosition(x0 + (Math.random() - 0.5) * 14, y0 + (Math.random() - 0.5) * 14);
                c.setScale(s0 * 0.6);
                c.setCascadeOpacityEnabled(true);      // quang orb con an theo dong xu luc cho delay (show helper 05/11)
                c.setOpacity(0);
                parent.addChild(c, z);
                var side = (i % 2) ? 1 : -1, bb = bend * (0.6 + Math.random() * 0.5);
                var cfg = [cc.p(x0 + dx * 0.3 + nx * bb * side, y0 + dy * 0.3 + ny * bb * side + 40),
                           cc.p(x0 + dx * 0.7 + nx * bb * side * 0.5, y0 + dy * 0.7 + ny * bb * side * 0.5 + 30),
                           cc.p(x1, y1)];
                var tw = cc.sequence(cc.scaleTo(0.12, s0 * 1.1), cc.scaleTo(t - 0.12, s0 * 0.8));
                var gl = additive(img('hln_fx_orb'));
                gl.setColor(COL.win);
                gl.setOpacity(150);
                gl.setPosition(IMG.hln_fx_coin.w / 2, IMG.hln_fx_coin.h / 2);
                c.addChild(gl, -1);
                gl.setScale(1.3);
                c.runAction(cc.sequence(cc.delayTime((delay || 0) + i * gap), cc.fadeIn(0.06),
                    cc.spawn(cc.bezierTo(t, cfg).easing(cc.easeSineInOut()), tw, cc.rotateBy(t, side * 220)),
                    cc.callFunc(function () { if (onEach) onEach(i); }),
                    cc.spawn(cc.scaleTo(0.12, s0 * 1.4), cc.fadeOut(0.12)), cc.removeSelf()));
            };
            for (var i = 0; i < n; i++) mk(i);
            return (delay || 0) + (n - 1) * gap + t;
        },
        /** Vien sang quanh LA BAI (anh cardglow nhuom `col`) gan vao `card` (CardSprite), nhip tho. Tra sprite. */
        cardGlow: function (card, col, w, h, pulse) {
            var g = additive(img('hln_fx_cardglow'));
            g.setColor(col || COL.play);
            var cs = card.getContentSize();
            var gw = (w || cs.width) * 1.22, gh = (h || cs.height) * 1.16;
            g.setScaleX(gw / IMG.hln_fx_cardglow.w);
            g.setScaleY(gh / IMG.hln_fx_cardglow.h);
            g.setPosition(cs.width / 2, cs.height / 2);
            card.addChild(g, -1);
            if (pulse) g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 140), cc.fadeTo(0.6, 255))));
            return g;
        },
        /** Chop sang ca man luc `delay` (mac dinh trang chanh nhat). */
        flash: function (parent, Wd, Hd, z, peak, delay, col) {
            var c = col || cc.color(236, 255, 214);
            var f = new cc.LayerColor(cc.color(c.r, c.g, c.b, 0), Wd, Hd);
            parent.addChild(f, z);
            f.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.05, peak || 180), cc.fadeOut(0.4), cc.removeSelf()));
        },
        /** Rung `node` quanh cho dang dung, bien do `amp` du tat dan (~0,3 s), tra ve dung cho cu. */
        shake: function (node, amp, delay) {
            var p = node.getPosition(), acts = [cc.delayTime(delay || 0)], n = 8, i;
            for (i = 0; i < n; i++) {
                var a = amp * (1 - i / n);
                acts.push(cc.moveTo(0.035, p.x + (i % 2 ? -1 : 1) * a * (0.6 + Math.random() * 0.4),
                                    p.y + (Math.random() - 0.5) * a));
            }
            acts.push(cc.moveTo(0.035, p.x, p.y));
            node.runAction(cc.sequence(acts));
        }
    };

    /**
     * Xu bay Liner (luat 20 - anh 03/11: "gold bay to hon va bay feeling da hon", co tieng xu): thay TgKit `_flyCoins`
     * ca sanh lan ban. Nhip (mau GinVegas.flyCoins):
     *   1. loe sang vang + sao bung tai cho nhan, tieng 'coin';
     *   2. 10..20 dong xu Codex 46 diem BUNG ra vong elip, nay to roi ve co, xoay lat lien tuc;
     *   3. lan luot bay CONG (bezier vong len) ve vi `tg`, nho dan; moi dong cham vi: sao loe + `bump()` + tieng xu.
     * `onLand` goi MOT lan khi dong dau cham vi.
     */
    function flyCoins(layer, fromX, fromY, count, tg, onLand, bump, z) {
        tg = tg || { x: (layer.W || cc.winSize.width) - 60, y: (layer.H || cc.winSize.height) - 30 };
        z = z || (((typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 900) + 5);
        var n = Math.max(10, Math.min(20, Math.round((count || 6) * 1.8)));
        var D = 46, k = D / IMG.hln_fx_coin.w, landed = false;
        var land = function () { if (!landed) { landed = true; if (onLand) onLand(); } };
        var gl = additive(img('hln_fx_orb'));
        gl.setColor(COL.win);
        var gs = gl.getScale() * 2.2;
        gl.setPosition(fromX, fromY);
        gl.setScale(gs * 0.2);
        layer.addChild(gl, z - 1);
        gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, gs * 1.1).easing(cc.easeSineOut()), cc.fadeTo(0.22, 230)),
                                 cc.spawn(cc.scaleTo(0.35, gs * 1.4), cc.fadeOut(0.35)), cc.removeSelf()));
        fx.stars(layer, fromX, fromY, z + 1, 9, 120, 0, 0.5, COL.win);
        snd('coin');
        for (var i = 0; i < n; i++) {
            (function (i) {
                var holder = new cc.Node();
                holder.setCascadeOpacityEnabled(true);
                holder.setPosition(fromX, fromY);
                holder.setScale(0.25);
                layer.addChild(holder, z + (i % 3));
                var c = img('hln_fx_coin');
                c.setScale(k);
                holder.addChild(c);
                // xoay lat: co gian ngang lech pha moi dong (RepeatForever o NGOAI cung - bay JSB)
                var ph = 0.14 + Math.random() * 0.08;
                c.setScaleX(k * (0.2 + Math.random() * 0.8));
                c.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, k * 0.12, k).easing(cc.easeSineIn()),
                                                         cc.scaleTo(ph, k, k).easing(cc.easeSineOut()))));
                var ang = (i / n) * Math.PI * 2 + Math.random() * 0.6;
                var rad = 55 + Math.random() * 60;
                var bx = fromX + Math.cos(ang) * rad, by = fromY + Math.sin(ang) * rad * 0.7;
                var pop = 0.30, hold = 0.10 + i * 0.045, fly = 0.55 + Math.random() * 0.12;
                var mx = (bx + tg.x) / 2 + (Math.random() - 0.5) * 120, my = Math.max(by, tg.y) + 70 + Math.random() * 80;
                holder.runAction(cc.sequence(
                    cc.spawn(cc.moveTo(pop, bx, by).easing(cc.easeExponentialOut()),
                             cc.sequence(cc.scaleTo(pop * 0.55, 1.35).easing(cc.easeSineOut()), cc.scaleTo(pop * 0.45, 1))),
                    cc.delayTime(hold),
                    cc.spawn(cc.bezierTo(fly, [cc.p(bx, by + 30), cc.p(mx, my), cc.p(tg.x, tg.y)]).easing(cc.easeSineIn()),
                             cc.scaleTo(fly, 0.55)),
                    cc.callFunc(function () {
                        land();
                        snd('coin');
                        if (bump) bump();
                        var st = additive(img('hln_fx_star'));
                        st.setColor(COL.win);
                        var s0 = st.getScale() * 0.5;
                        st.setPosition(tg.x, tg.y);
                        st.setScale(s0 * 0.3);
                        st.setRotation(Math.random() * 90);
                        layer.addChild(st, z + 3);
                        st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.12, s0), cc.rotateBy(0.3, 90),
                                                          cc.sequence(cc.delayTime(0.12), cc.fadeOut(0.18))),
                                                 cc.removeSelf()));
                    }),
                    cc.spawn(cc.fadeOut(0.10), cc.scaleTo(0.10, 0.3)),
                    cc.removeSelf()));
            })(i);
        }
        // node bi go giua chung (doi man): van goi onLand mot lan
        layer.scheduleOnce(function () { land(); }, 0.30 + 0.10 + (n - 1) * 0.045 + 0.67 + 0.3);
    }

    /** Nay node (vi / bang tien) moi lan xu cham: x1,12 roi ve co goc (nho co goc lan dau). */
    function bump(n) {
        if (!n || !n.getParent()) return;
        if (n._hlnS0 === undefined) n._hlnS0 = n.getScale() || 1;
        n.stopAllActions();
        n.setScale(n._hlnS0);
        n.runAction(cc.sequence(cc.scaleTo(0.07, n._hlnS0 * 1.12), cc.scaleTo(0.10, n._hlnS0)));
    }

    /**
     * So DEM LEN tren nhan `lb` (TonkUi.text / ccui.Text co setString) tu `from` toi `to` trong `dur` giay, `fmt(v)` ra
     * chuoi (mac dinh commas co dau +). Xong thi nay pop x1,25. Chay bang action tren chinh nhan (khong scheduler).
     */
    function countUp(lb, from, to, dur, fmt, delay) {
        fmt = fmt || function (v) { return (v > 0 ? '+' : '') + commas(v); };
        var steps = Math.max(1, Math.min(30, Math.round((dur || 0.6) / 0.03))), i = 0;
        lb.setString(fmt(from));
        var host = lb.lb || lb;
        var s0 = lb.getScale ? lb.getScale() : 1;
        lb.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.repeat(cc.sequence(cc.callFunc(function () {
                i++;
                var v = Math.round(from + (to - from) * Math.min(1, i / steps));
                lb.setString(fmt(v));
            }), cc.delayTime((dur || 0.6) / steps)), steps),
            cc.callFunc(function () { lb.setString(fmt(to)); }),
            cc.scaleTo(0.08, s0 * 1.25), cc.scaleTo(0.12, s0)));
        return host;
    }

    /** So co dau phay hang nghin (12,450). */
    function commas(v) {
        var s = '' + Math.abs(v | 0), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return ((v | 0) < 0 ? '-' : '') + s + out;
    }

    // ---- bo popup (Codex tach tu mockup hl_confirm / hl_daily, cut/ trong hearts-reskin-art) -------------------------
    // Khung = long KEM NGA (giay thu tau hang nhat) + vien GO GU bong day bo tron + chi DONG mong ben trong + 4 phu kien
    // dong o goc. 9-slice ins theo px anh. Tieu de = tam ruy-bang BURGUNDY hai dau dong (chu kem serif). Nut pill vien
    // dong: rose (dong y - CONFIRM / CLAIM / BUY / NEXT HAND / NEW MATCH, chu trang), rose_l (to - CLAIM), navy (trung
    // tinh - CANCEL / LOBBY / KEEP IT, chu kem), video (kem + huy hieu video do, chu burgundy), red (pha huy). Moi anh co
    // dem 3 px trong suot. Kieu cu cua khung may (blue / blue_l / sky) la BI DANH (xem BTN_IMG).
    var PADU = 3 / 1.8;
    var UI = {
        // kit/k_pop (Codex nen trong suot, cut/cut_kit.py man_pop.json): vien go gu day 37 px anh = 36,5 px mockup
        hln_ui_frame: { f: 'ui/frame.webp', w: 497, h: 313, ins: [68, 68, 68, 74] },
        hln_ui_plaque: { f: 'ui/plaque.webp', w: 480, h: 106, ins: [72, 0, 72, 0] },
        hln_ui_gate: { f: 'ui/gate.webp', w: 240, h: 172 },
        hln_ui_close: { f: 'ui/close.webp', w: 73, h: 74 },
        // kit/k_btns (pill trong, cut man_btn.json k 0.64): CONFIRM mockup ca vien vang 97 px = 56 diem
        hln_ui_btn_rose: { f: 'ui/btn_rose.webp', w: 307, h: 112, ins: [58, 0, 58, 0] },
        hln_ui_btn_navy: { f: 'ui/btn_navy.webp', w: 307, h: 112, ins: [58, 0, 58, 0] },
        hln_ui_btn_claim: { f: 'ui/btn_claim.webp', w: 348, h: 114, ins: [58, 0, 58, 0] },
        // nut video = pill KEM tron (kit/k_vid) + icon video do BEN TRONG trai (mockup hl_daily_f "x2 VIDEO")
        hln_ui_btn_video: { f: 'ui/btn_cream.webp', w: 337, h: 112, ins: [58, 0, 58, 0] },
        hln_ui_ic_video: { f: 'ui/ic_video.webp', w: 65, h: 49 },
        hln_ui_btn_red: { f: 'ui/btn_red.webp', w: 307, h: 114, ins: [58, 0, 58, 0] }
    };
    UI.hln_ui_frame_nf = UI.hln_ui_frame;      // mockup Liner: popup sanh cung MOT khung (khong hoa)
    (function () { for (var k in UI) IMG[k] = UI[k]; })();
    // So do do tren mockup hl_confirm (diem thiet ke): w / h = THAN khung (vien go gu). Khung Liner khong co gi nho
    // len tren vien (khac hoa huong duong cua Spades): over = 0.
    var FRAME = { over: 0 };
    var POP = {
        titleDY: 4.6,       // tam tam tieu de 8 px mockup DUOI mep tren than khung (ruy-bang de len vien tren)
        titleSize: 28,      // "LEAVE MATCH?" mockup rong 410 px, cao chu hoa 37 px (Merriweather Black 28)
        plqTY: 2,
        plqPad: 46,         // chu + 2 x plqPad > be ngang tam goc thi tam gian ra (dau dong hai ben)
        closeDX: 10, closeDY: 10        // tam nut X tinh tu goc tren-phai than khung (vao trong / xuong duoi)
    };
    // cao anh nut tru dem (diem) - nut CONFIRM mockup ca vien vang 56 diem; video cung co (icon nam BEN TRONG)
    var BTN_H = { rose: 59, rose_l: 60.3, navy: 59, video: 59, red: 59.6, blue: 59, blue_l: 60.3, sky: 59 };
    var BTN_IMG = { rose: 'rose', rose_l: 'claim', navy: 'navy', video: 'video', red: 'red',
                    blue: 'rose', blue_l: 'claim', sky: 'navy', purple: 'rose' };
    var DARK_TXT = { video: true };            // chu toi (burgundy) tren nut kem
    var DIM = 150;              // man toi sau popup (mockup: ~60 % toi)
    var RED = cc.color(160, 14, 28), SH_POP = cc.color(40, 10, 16), NAVY = COL.navy;

    /**
     * Tam tieu de xanh (hln_ui_plaque), tam (x, y) trong `parent`: 9-slice ngang, gian ra khi chu dai hon long.
     * Tra node co .lb (chu) / .setString(s). o: { size, ty, z, key, w, maxW }
     */
    function title(parent, s, x, y, o) {
        o = o || {};
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || POP.titleSize, { black: true, color: COL.cream, outline: cc.color(60, 8, 18),
                                                  outlineW: 1.4, shadowColor: SH_POP, shDY: 2 });
        t.setPosition(0, (o.ty === undefined) ? POP.plqTY : o.ty);
        node.addChild(t, 1);
        var key = o.key || 'hln_ui_plaque', a = IMG[key];
        var build = function () {
            bar.removeAllChildren(true);
            var w0 = (o.w || a.w * PX), w = Math.max(w0, t.getContentSize().width * t.getScaleX() + 2 * POP.plqPad);
            bar.addChild(slice9(key, w, a.h * PX), 0);
        };
        if (o.maxW) fit(t, o.maxW);
        build();
        node.lb = t;
        node.setString = function (v) { t.setString(v); t.setScale(1); if (o.maxW) fit(t, o.maxW); build(); };
        return node;
    }

    function _winSize(layer) {
        var ws = cc.winSize;
        return { W: layer.W || ws.width, H: layer.H || ws.height };
    }

    /**
     * Popup Liner: man toi + khung xanh vien vang hai bong huong duong (9-slice hln_ui_frame) THAN w x h du tam
     * (W/2, o.cy | H/2), tam tieu de `o.title` de len mep tren, nut X goc tren-phai khi co `o.onClose`. Cham nhu
     * TonkUi.popup: listener UU TIEN CO DINH (-50 man toi, -60 nut qua box._fixedLs), close() go het. Moi thu dat
     * trong `box` (goc = tam than khung). Tra { node, box, w, h, cx, cy, close, title }.
     * o: { title, titleSize, titleDY, onClose, onBack, z, cy | dy (lech tu tam man), dx, dim, noFrame, k (co ca khung),
     *      flowers ('plaque' = khung khong hoa hln_ui_frame_nf, hai bong hoa con cua tam tieu de - mockup popup sanh),
     *      flowerK (co hoa, mac dinh 1), flowerDX (tam hoa ngoai dau tam, mac dinh 36), flowerDY (mac dinh 4) }
     */
    function popup(layer, w, h, o) {
        o = o || {};
        var ws = _winSize(layer), W = ws.W, H = ws.H;
        var zp = o.z || ((typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 900);
        var node = new cc.Node();
        layer.addChild(node, zp);
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, 255), W, H);
        scrim.setOpacity(0);
        node.addChild(scrim, 0);
        scrim.runAction(cc.fadeTo(0.15, (o.dim === undefined) ? DIM : o.dim));
        node._fixedLs = [];
        var scrimL = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (TonkUi.gone(node)) { dropLs(node._fixedLs, scrimL); unlisten(scrimL); return false; }
                return true;
            }
        });
        cc.eventManager.addListener(scrimL, -50);
        node._fixedLs.push(scrimL);
        var cy = (o.cy === undefined) ? H / 2 + (o.dy || 0) : o.cy;
        var box = new cc.Node();
        box.setPosition(W / 2 + (o.dx || 0), cy);
        box._fixedLs = node._fixedLs;
        box.setCascadeOpacityEnabled(true);
        node.addChild(box, 1);
        var nf = (o.flowers === 'plaque');
        if (!o.noFrame && nf) {
            box.addChild(slice9('hln_ui_frame_nf', w + 2 * PADU, h + 2 * PADU), 0);
        } else if (!o.noFrame) {
            var fr = slice9('hln_ui_frame', w + 2 * PADU, h + FRAME.over + 2 * PADU);
            fr.setPosition(0, FRAME.over / 2);
            box.addChild(fr, 0);
        }
        var p = { node: node, box: box, w: w, h: h, cx: W / 2, cy: cy, W: W, H: H };
        p.close = function () {
            // 09/11: chep mang + xoa TRUOC, roi go tung cai qua unlisten (listener da tu go / da chet bo qua, khong nem)
            // -> close() luon chay toi removeFromParent, onClose phia sau luon chay. Dong lan 2 (node da huy) -> bo qua.
            var a = node._fixedLs.slice();
            node._fixedLs.length = 0;
            for (var i = 0; i < a.length; i++) unlisten(a[i]);
            if (!TonkUi.gone(node)) node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) p.title = title(box, o.title, 0, h / 2 - ((o.titleDY === undefined) ? POP.titleDY : o.titleDY),
                                     { size: o.titleSize, maxW: w - 150 });
        if (nf && p.title && IMG.hln_ui_flower) {
            // hai bong hoa NGOAI hai dau tam (con cua tam tieu de: co / dich tam thi hoa theo); phai = guong trai
            var lb = p.title.lb, pa = IMG.hln_ui_plaque;
            var pw = Math.max(pa.w * PX, lb.getContentSize().width * lb.getScaleX() + 2 * POP.plqPad) - 2 * PADU;
            var fdx = pw / 2 + ((o.flowerDX === undefined) ? 36 : o.flowerDX), fdy = (o.flowerDY === undefined) ? 4 : o.flowerDY;
            for (var fi = 0; fi < 2; fi++) {
                var fl = img('hln_ui_flower'), fs = fl.getScale() * (o.flowerK || 1);
                fl.setScale(fs);
                if (fi) fl.setScaleX(-fs);
                fl.setPosition(fi ? fdx : -fdx, fdy);
                p.title.addChild(fl, 0);
            }
        }
        if (o.onClose) {
            var xb = new cc.Node(), xv = new cc.Node();
            xb.setContentSize(54, 54);
            xb.setAnchorPoint(0.5, 0.5);
            xv.setPosition(27, 27);
            xb.addChild(xv);
            xv.addChild(img('hln_ui_close'));
            xb.setPosition(w / 2 - POP.closeDX, h / 2 - POP.closeDY);
            box.addChild(xb, 6);
            _touchIn(xb, xv, 54, 54, function () { p.close(); o.onClose(); }, box);
        }
        var back = o.onBack || o.onClose;
        if (back) node._onBack = function () { p.close(); back(); };
        var bk = o.k || 1;
        box.setScale(0.82 * bk);
        box.runAction(cc.scaleTo(0.24, bk).easing(cc.easeBackOut()));
        return p;
    }

    /**
     * Nut popup (pill bong 9-slice: 'rose' dong y | 'rose_l' to (CLAIM) | 'navy' trung tinh | 'video' kem + icon video
     * do BEN TRONG trai, cum icon + chu can giua) rong `w` du NHIN THAY (khong tinh dem), cao theo anh (o.h doi duoc).
     * Chu trang vien toi (rose / red), chu kem (navy), chu burgundy (video). o.iconRight: icon video ben PHAI chu
     * (mockup hl_result_f "x2 COIN"). Tra node nhu pill().
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        var hv = o.h || BTN_H[kind] || 70.6;
        var dark = !!DARK_TXT[kind], isNavy = (BTN_IMG[kind] === 'navy');
        var vid = (kind === 'video'), ia = IMG.hln_ui_ic_video, iw = ia.w * PX - 2 * PADU, gap = 7;
        var q = { size: o.size || Math.round(hv * 0.42), z: o.z, maxW: w - (vid ? iw + gap + 40 : 34),
                  color: o.color || (dark ? cc.color(96, 20, 26) : (isNavy ? COL.cream : cc.color(255, 255, 255))),
                  outline: (o.outline === undefined) ? (dark ? null : cc.color(40, 10, 16)) : o.outline,
                  outlineW: 1.4,
                  shadow: dark ? false : undefined,
                  shadowColor: SH_POP, shDY: 2,
                  off: o.off,
                  tx: o.tx || 0, ty: (o.ty === undefined) ? 1.5 : o.ty };
        var nd = pill(parent, 'hln_ui_btn_' + (BTN_IMG[kind] || kind), label, w + 2 * PADU, hv + 2 * PADU, cb, q);
        if (vid) {
            var ic = img('hln_ui_ic_video');
            nd.vis.addChild(ic, 3);
            nd.icon = ic;
            var lay = function () {
                var t = nd.lb, tw = t.getContentSize().width * Math.abs(t.getScaleX());
                var x0 = -(iw + gap + tw) / 2 + (o.tx || 0);
                if (o.iconRight) {
                    t.setPositionX(x0 + tw / 2);
                    ic.setPosition(x0 + tw + gap + iw / 2, 1);
                } else {
                    ic.setPosition(x0 + iw / 2, 1);
                    t.setPositionX(x0 + iw + gap + tw / 2);
                }
            };
            lay();
            var setLb = nd.setLabel;
            nd.setLabel = function (s) { setLb(s); lay(); };
        }
        return nd;
    }

    // mockup hl_confirm_f (do pixel 04/11, so lan 2 voi harness core_ask): than khung 448 x 254 (tam -15 so voi tam
    // man); cua gangway +48; chu do -12,7 (cao chu 38 px mockup -> Nunito Black 28); nut +-91 / -62 rong 174 (chu 26)
    // 09/11 (anh: "Text leave va stay trong popup leave hoi cao so voi tam button"): do pixel (harness lb_leave) mat nut
    // rose / navy tam 565 px = dung tam node; chu (ty mac dinh 1,5 + chu hoa Nunito lech len 1,2) cao hon 2,7 diem ->
    // nut hop hoi dat ty = btnTY de chu nam GIUA MAT nut.
    var ASK = { dy: -15, w: 448, h: 254, artY: 48, subY: -12.7, warnY: -12.7, warnSize: 28, btnY: -62, yesX: -91,
                noX: 91, btnW: 174, btnSize: 26, btnTY: -1.2 };
    /**
     * Hop hoi Liner (mockup sp_confirm): tam tieu de, hinh giua (`o.art` key hln_*, mac dinh cong vuon; null =
     * khong hinh), dong phu, dong canh bao do, nut BLUE (yes) trai / SKY (no) phai. Mockup khong co nut X: phim back = no.
     * o: { title, sub, warn, yes, no, art, artCol, onYes, onNo, yesKind, noKind, w, h, close, g, subSize }. Tra p (popup).
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        var w = o.w || ASK.w, h = o.h || ASK.h;
        // o.g: so do rieng cua popup (vd TRY AN EASIER TABLE?): { titleDY, artY, btnY, btnX, btnW, btnSize }
        var g = o.g || {};
        var artY = (g.artY === undefined) ? ASK.artY : g.artY, btnY = (g.btnY === undefined) ? ASK.btnY : g.btnY;
        var btnX = g.btnX || ASK.noX, btnW = g.btnW || ASK.btnW;
        var p = popup(layer, w, h, { title: o.title, titleDY: g.titleDY, onBack: no, onClose: o.close ? no : null,
                                     dy: (o.dy === undefined) ? ASK.dy : o.dy });
        var b = p.box;
        if (o.art !== null) {
            // hinh giua co "action" (luat 19): quang vang tho + sao lap lanh SAU hinh, hinh nay vao; cong vuon lac nhe
            var ak = o.art || 'hln_ui_gate', gate = (ak === 'hln_ui_gate');
            var col = gate ? cc.color(255, 214, 120) : (o.artCol || COL.rose);
            var gl = fx.burst(b, 0, artY, 1, gate ? 0.62 : 0.72, 0.12, col);
            gl.runAction(cc.fadeTo(0.6, 150));
            fx.twinkle(b, 0, artY + 4, gate ? 170 : 200, 80, 1, 0.26, 0, 0.32, 0.25, col);
            var art = put(b, ak, 0, artY, 2), s0 = art.getScale();
            art.setScale(s0 * 0.4);
            art.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.3, s0).easing(cc.easeBackOut())));
            if (gate) art.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.6), cc.rotateTo(0.07, -2.5),
                                                                 cc.rotateTo(0.1, 2.5), cc.rotateTo(0.07, 0))));
        }
        if (o.sub) putText(b, o.sub, o.subSize || 24, 0, o.warn ? ASK.subY + 26 : ASK.subY,
                           { noto: true, color: COL.teal, shadow: false, maxW: w - 50 });
        if (o.warn) putText(b, o.warn, ASK.warnSize, 0, ASK.warnY, { color: RED, maxW: w - 40, shadow: false });
        var yes = button(b, o.yesKind || 'rose', o.yes || 'CONFIRM', btnW, function () { p.close(); if (o.onYes) o.onYes(); },
                         { size: g.btnSize || ASK.btnSize, ty: ASK.btnTY });
        yes.setPosition(-btnX, btnY);
        var nb = button(b, o.noKind || 'navy', o.no || 'CANCEL', btnW, function () { p.close(); no(); },
                        { size: g.btnSize || ASK.btnSize, ty: ASK.btnTY });
        nb.setPosition(btnX, btnY);
        p.yes = yes;
        p.no = nb;
        return p;
    }

    return {
        DIR: DIR,
        PX: PX,
        MK: MK,
        COL: COL,
        RED: RED,
        fx: fx,
        flyCoins: flyCoins,
        bump: bump,
        countUp: countUp,
        commas: commas,
        title: title,
        popup: popup,
        button: button,
        askBox: askBox,
        POP: POP,
        FRAME: FRAME,
        NAVY: NAVY,
        PADU: PADU,
        ASK: ASK,
        BTN_H: BTN_H,
        IMG: IMG,
        UI: UI,
        FONT: FONT,
        FONT_B: FONT_B,
        FONT_K: FONT_K,
        FONT_N: FONT_N,
        AV_NAME: AV_NAME,
        AV_POOL: AV_POOL,
        AV_ME: AV_ME,
        FELT: FELT,
        BACK_NAME: BACK_NAME,
        install: install,
        uninstall: uninstall,
        purge: purge,
        MUSIC: MUSIC,
        music: music,
        snd: snd,
        duck: duck,
        hasFile: _hasFile,
        /**
         * 09/12 (anh: "10 game bai ngang van chua co safezone"): le an toan HAI BEN (tai tho / Dynamic Island / goc bo) theo
         * diem thiet ke - chi iOS man ngang > 0 (GameUtils.safeSideDesign cua portal moi); Android / portal cu = 0 -> bo cuc
         * y nguyen tung diem. UI bam mep trai / phai dich vao trong ngan nay, nen van phu kin.
         */
        safeX: function () {
            var v = 0;
            try { v = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? +GameUtils.safeSideDesign() : 0; } catch (e) { v = 0; }
            return (v > 0) ? Math.round(v) : 0;
        },
        /** Dang dung ao Liner (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Them key IMG dung chung can doi anh khi o Hearts (xem REMAP). Goi luc nap file. */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Dang ky them anh hln_* rieng (sanh, popup, shop, ban...). Goi luc nap file. */
        add: function (map) { for (var k in map) IMG[k] = map[k]; },
        img: img,
        fit: fit,
        slice9: slice9,
        at: at,
        pill: pill,
        put: put,
        putText: putText,
        text: text,
        tableBg: tableBg,
        touchIn: _touchIn,
        crisp: crisp,
        unlisten: unlisten,
        dropLs: dropLs,
        /** Ten theo mat avatar ('hln_av_m_01' -> 'MALIK'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^hln_/, '')] || ''; },
        /** Bo avatar Liner CO FILE that (bo 24 mat dang ve dan) - gioi nao rong thi TgKit dung bo chung. */
        avPool: function () {
            var out = { f: [], m: [] }, g, i;
            for (g in out) {
                for (i = 0; i < AV_POOL[g].length; i++) {
                    var a = IMG[AV_POOL[g][i]];
                    if (a && _hasFile(a.f)) out[g].push(AV_POOL[g][i]);
                }
            }
            return out;
        }
    };
})();
