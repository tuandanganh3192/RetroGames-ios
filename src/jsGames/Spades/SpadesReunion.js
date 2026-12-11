/**
 * Spades - SpadesReunion.js - bo ao FAMILY REUNION cua Spades (anh chot chu de 2 + duyet bo 48 mockup 04/11/2026:
 * "Ok duyet ca 2 ... Lam di" - kem MOT thay doi: bai tren tay minh xep THANG nhu cac game khac, khong quat).
 * Tiec gia dinh ngoai troi: ban ni xanh hoang gia #2F5BD3, khung go, hoa huong duong, khan picnic, day den.
 *
 * Moi anh nam o res/SpadesReunion/ (WebP, x1,8 px moi diem thiet ke), key `sdr_*` dang ky them vao TonkUi.IMG -
 * key MOI, khong de key nao cua 7 game bai kia.
 *
 * Nhung cho BAT BUOC phai doi do dung chung (mat bai CardAssets, lung bai CardSkins, nen 5 ban, ten 8 lung / 5 ban,
 * avatar 'avatar_me', emoji) thi `install()` luc vao scene Spades va `uninstall()` tra lai nguyen trang luc ra.
 * KHONG sua file dung chung (CardKit/, Tonk/, TrickKit/ - Hearts dung chung TrickTable): CdnUpdater chi nap moi
 * duong dan MOT lan moi phien, game nao vao truoc thi ban cua game do thang.
 *
 * File khac (sanh, cua hang, ban, khoanh khac) dang ky anh rieng bang SpadesReunion.add({...}) / remap({...}) LUC
 * NAP FILE (truoc khi scene chay) - install() moi nap tat ca vao TonkUi.
 *
 * Khung may tu PusoyDosSkyline.js (cung vo TgKit). Mockup 1536x1024 co hai dai den; man game = cat (0, 80, 1536,
 * 944) = 1536x864, 1,728 px moi diem. Viet ES5 (SpiderMonkey cua JSB).
 */
var SpadesReunion = (function () {

    var DIR = 'res/SpadesReunion/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (ban cat 1536x864) -> diem thiet ke

    var IMG = {
        // bo anh sang (Codex fx_kit nen trong suot, cut/cut_fx.py): manh sang luu XAM (setColor nhuom mau nao cung
        // dung), dong xu / hoa giay giu mau
        sdr_fx_burst: { f: 'fx/burst.webp', w: 246, h: 245 },
        sdr_fx_ring: { f: 'fx/ring.webp', w: 264, h: 268 },
        sdr_fx_star: { f: 'fx/star.webp', w: 170, h: 181 },
        sdr_fx_orb: { f: 'fx/orb.webp', w: 111, h: 113 },
        sdr_fx_cardglow: { f: 'fx/cardglow.webp', w: 217, h: 287 },
        sdr_fx_bolt: { f: 'fx/bolt.webp', w: 224, h: 254 },
        sdr_fx_confetti: { f: 'fx/confetti.webp', w: 232, h: 183 },
        sdr_fx_coin: { f: 'fx/coin.webp', w: 106, h: 98 }
    };

    /**
     * Bang MAU TRANG THAI (luat 17, anh duyet chu giai sp_legend 04/11): MOT trang thai = MOT mau o moi cho - nut,
     * the ghe, chu, bang ket. Ten luon TRANG tren bang ten.
     */
    var COL = {
        // 05/11 NAVY & BRASS (anh chot phuong an 1): xanh hoang gia -> xanh thep sang (doc duoc tren ni navy lan nen kem),
        // vang huong duong -> dong thau
        us: cc.color(104, 150, 226),       // DOI MINH (YOU + ban ngoi tren) - xanh thep #6896E2
        them: cc.color(228, 180, 78),      // DOI BAN (trai + phai) - dong thau #E4B44E (chu navy tren the)
        turn: cc.color(255, 255, 255),     // DEN LUOT: vong trang sang ~70 %, bong "..." trang
        warn: cc.color(255, 176, 32),      // vong dem nguoc sap het (ho phach) -> do giay cuoi
        nil: cc.color(155, 107, 255),      // NIL / BLIND NIL - tim #9B6BFF
        made: cc.color(46, 204, 113),      // DAT / cong diem - xanh la #2ECC71
        set: cc.color(255, 77, 77),        // SET / THUA / tru diem / NIL an vong - do #FF4D4D
        bags: cc.color(255, 154, 46),      // BAGS - cam #FF9A2E
        win: cc.color(236, 190, 84),       // xu vang / thang
        navy: cc.color(20, 30, 62),        // chu navy dem tren the dong / nen kem
        sky: cc.color(176, 200, 232),      // nut trung tinh xanh thep nhat
        name: cc.color(255, 255, 255),
        ink: cc.color(22, 30, 58)
    };
    COL.play = COL.us;                     // ten cu (khung may PusoyDosSkyline): nut / vien sang mac dinh
    COL.pay = COL.set;

    // 24 avatar tron (res/SpadesReunion/av, gia dinh My goc Phi - research 16.2) - ten di theo mat. Ba mat ngoi ban
    // cua mockup: av_f_01 GLORIA (ban ngoi tren), av_m_01 MALIK, av_f_02 JASMINE.
    var AV_NAME = {
        av_f_01: 'GLORIA', av_f_02: 'JASMINE', av_f_03: 'KEISHA', av_f_04: 'IMANI', av_f_05: 'MONIQUE', av_f_06: 'TASHA',
        av_f_07: 'AALIYAH', av_f_08: 'NIA', av_f_09: 'DENISE', av_f_10: 'BRENDA', av_f_11: 'KIARA', av_f_12: 'ZORA',
        av_m_01: 'MALIK', av_m_02: 'ANDRE', av_m_03: 'DARNELL', av_m_04: 'JAMAL', av_m_05: 'TERRENCE', av_m_06: 'CEDRIC',
        av_m_07: 'REGGIE', av_m_08: 'XAVIER', av_m_09: 'ISAIAH', av_m_10: 'OMARI', av_m_11: 'JALEN', av_m_12: 'BYRON'
    };
    var AV_POOL = { f: [], m: [] };
    // Avatar cua minh: TRUNG TINH. 09/11 (anh: "avatar cua minh doi nhan vat trung tinh phu hop ca nam va nu"): Codex
    // a0911/avme - mu bucket xanh hoang gia che het toc, quat 5 la bich che nua duoi mat (chi thay mat cuoi), ao navy vien
    // dong, khong rau / trang diem / trang suc; nen vuon xanh mo nhu 24 mat bot; mat na tron cua av_f_01. Ten file moi
    // (av_me2) cho anh doi an ngay qua CDN.
    var AV_ME = 'sdr_av_me';
    IMG.sdr_av_me = { f: 'av/av_me2.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['sdr_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('sdr_' + k);
        }
    })();

    // id ni trong CardSkins.FELTS -> ban Reunion (giu id: do da mua van con). Thu tu = bac FREE..DIAMOND.
    var FELT = {
        casino: { bg: 'bg_reunion.webp', name: 'REUNION NIGHT' },      // 05/11 NAVY & BRASS: ni navy, bich dap chim
        green: { bg: 'bg_bluffs.webp', name: 'OAK BLUFFS' },
        garden: { bg: 'bg_blues.webp', name: 'DRESS BLUES' },
        carpet: { bg: 'bg_homecoming.webp', name: 'HOMECOMING' },
        ocean: { bg: 'bg_velvet.webp', name: 'BLUE VELVET' }
    };
    // id lung trong CardSkins.BACKS -> ten lung Reunion (thu tu bay hang cua cua hang = thu tu to sp_backs).
    // 05/11 NAVY & BRASS: lung mac dinh (red) = STRING LIGHTS navy; REUNION (hoa huong duong) thanh lung mua (cake)
    // 09/11 (anh: "La bai mac dinh doi sang option khac don gian va noi tren ban hon"): lung MAC DINH (id red, mien phi) =
    // PICNIC (ca-ro xanh trang + huy hieu bich - don gian, noi tren ni navy); STRING LIGHTS (navy, chim vao ni) doi sang o
    // 'unicorn' (van mua duoc). Doi ANH theo id qua BACK_ART (khung atlas giu ten cu).
    var BACK_NAME = {
        red: 'PICNIC', paw: 'SUNFLOWER', unicorn: 'STRING LIGHTS', cake: 'REUNION',
        shield: 'DOMINO', xmas: 'FAMILY TREE', dots: 'THE DEUCE', diamond: 'ACE OF SPADES'
    };
    var BACK_ART = { red: 'unicorn', unicorn: 'red' };
    function backFrameName(id) { return 'sdr_back_' + (BACK_ART[id] || id); }
    var BG_W = 1600, BG_H = 900, BG_CAP = 430;     // nen 16:9; man rong hon chi gian dai giua

    /**
     * Key TonkUi.IMG DUNG CHUNG bi DOI ANH khi dang o Spades (install luu ban goc, uninstall tra lai).
     * Gia tri = { f, w, h, ins? } trong res/SpadesReunion/, hoac chuoi = muon nguyen ban ghi cua key sdr_* khac.
     * File khac them bang SpadesReunion.remap({...}) luc nap file.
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
     * lai moi ban CDN moi -> `_fresh` = true -> lan install dau tien go sach anh Reunion khoi cache mot lan.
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
        } catch (e) { cc.log('SpadesReunion: go cache anh loi ' + e); }
    }

    /**
     * Nhac nen Reunion: sanh / ban hai bai rieng (anh 03/11: "background music lobby/in game khac nhau va hop
     * theme"). 04/11: TAM dung hai bai co san trong scratch-mh/card-audio (chua co bai rieng Spades, khong ZPS) -
     * phien chinh thay bai rieng thi chi doi file snd/ + `loop`. Chua co file thi music() IM (khong loi).
     * `loop` = so mau vong / 32000 (card_sound.py in "vong ... mau"); file = vong + 1,5 s duoi. Co file roi thi
     * sua `loop` cho dung so card_sound.py in ra.
     */
    var MUSIC = {
        // 05/11 ZPS bai rieng: sanh funk/soul cookout 112 BPM x 36 o; ban neo-soul R&B 86 BPM x 28 o
        lobby: { path: DIR + 'snd/m_lobby.ogg', f: 'snd/m_lobby.ogg', loop: 2468825 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', f: 'snd/m_table.ogg', loop: 2500301 / 32000, vol: 0.45 }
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

    /**
     * Tieng RIENG ao Reunion (ZPS 05/11): res/SpadesReunion/snd/s_<ten>.ogg. CardSnd.play chi phat 21 tieng chung nen
     * tieng rieng phat o day (cung kieu PusoyDosSkyline.sfx): theo cong tac SFX (CardSnd.isOn), chi native, nap san
     * (preloadEffect) luc install, chan lap trong `SFX[ten]` ms, thieu file thi im. Tra true neu da phat.
     *   nil: lap lanh phep - NIL MADE / BLIND NIL MADE; set: ken tut giong - SET!; bags: xu do + thud - 10 BAGS PENALTY
     *   (SpadesReunionShow._sdrMoment; thieu file thi ve tieng chung fanfare / lose nhu truoc).
     */
    var SFX = { nil: 300, set: 300, bags: 300 };
    var _sfxOk = {}, _sfxLast = {};
    function _sfxPath(name) { return DIR + 'snd/s_' + name + '.ogg'; }
    function _sfxLoad(name) {
        if (_sfxOk[name] === undefined) {
            var ok = false;
            try { ok = !!jsb.fileUtils.isFileExist(_sfxPath(name)); } catch (e) { ok = false; }
            _sfxOk[name] = ok;
            if (ok) { try { cc.audioEngine.preloadEffect(_sfxPath(name)); } catch (e) {} }
        }
        return _sfxOk[name];
    }
    function sfxInit() {
        if (!(cc.sys && cc.sys.isNative)) return;
        for (var n in SFX) if (SFX.hasOwnProperty(n)) _sfxLoad(n);
    }
    function sfx(name) {
        if (!SFX.hasOwnProperty(name) || !(cc.sys && cc.sys.isNative)) return false;
        if (typeof CardSnd === 'undefined' || !CardSnd.isOn('sfx')) return false;
        var now = Date.now();
        if (_sfxLast[name] && now - _sfxLast[name] < SFX[name]) return false;
        if (!_sfxLoad(name)) return false;
        _sfxLast[name] = now;
        try { cc.audioEngine.playEffect(_sfxPath(name), false); } catch (e) { return false; }
        return true;
    }

    function install() {
        if (_saved) return;
        purge();
        if (typeof CardSnd !== 'undefined') CardSnd.init();
        sfxInit();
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
                    var f = cc.spriteFrameCache.getSpriteFrame('sdr_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
            CardSkins.backImgFrame = function (sk) {
                sk = sk || CardSkins.back();
                return cc.spriteFrameCache.getSpriteFrame(backFrameName(sk.id)) || _saved.backImgFrame.call(CardSkins, sk);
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
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Spades: tat nhac ngay
    }

    /** Sprite anh sdr_* dung co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    // 06/11 (anh: "Toi chua ung font chu nay, tim font chu dep hon"): Fredoka (tron, mum mim) -> Montserrat ExtraBold (tieu de,
    // nut, menu, HUD) + Bold (cau dai) - sac, sang, doc ro o co nho, hop navy + dong (to so u0611/font_cmp.jpg: Fredoka /
    // Montserrat / Poppins / Patua One / Nunito). Montserrat rong hon Fredoka ~17 % cung co (cao chu hoa bang nhau) -> moi
    // co chu nhan FONT_K_SIZE de bo cuc cu khong tran.
    var FONT = DIR + 'Montserrat-ExtraBold.ttf', FONT_B = DIR + 'Montserrat-Bold.ttf', FONT_K = DIR + 'Montserrat-ExtraBold.ttf';
    var FONT_K_SIZE = 0.92;

    /**
     * 06/11 (anh: "Nhieu text bi mo nhu la do scale ... tim het va sua"): engine ve chu TTF o dung co chu (x CSF = 1) roi
     * man phong theo khung thiet ke 500 cao -> may 1080 px phong x2,16 = mo, chu con bi setScale > 1 (DEALING x2,6) nhoe han.
     * Ve nhan o co x Q (Q = ti le man / diem thiet ke, 1..3) roi thu 1/Q ngay tren tung nhan con -> net dung pixel man.
     * Node tra ve giu nguyen giao keo (co / getContentSize / setString / setFontSize theo diem thiet ke).
     */
    function textQ() {
        var q = 1;
        try { if (cc.view && cc.view.getScaleY) q = cc.view.getScaleY(); } catch (e) { q = 1; }
        if (!(q > 1)) return 1;
        return Math.min(3, Math.ceil(q * 4) / 4);
    }

    /**
     * Chu co bong mo. Mac dinh Montserrat ExtraBold; `bold` = Montserrat Bold; `black` = ExtraBold; `font` = duong dan rieng.
     * o: { color, ax, ay, shadow, shadowColor, outline, outlineW, shDY, font, bold, black }
     */
    function text(s, size, o) {
        o = o || {};
        size *= FONT_K_SIZE;
        var q = textQ();
        var node = TonkUi.text(s, size * q, {
            font: o.font || (o.black ? FONT_K : (o.bold ? FONT_B : FONT)),
            color: o.color || cc.color(255, 255, 255),
            ax: o.ax, ay: o.ay,
            shadow: (o.shadow === undefined) ? true : o.shadow,
            shadowColor: o.shadowColor || cc.color(8, 10, 24),
            outline: o.outline, outlineW: o.outlineW
        });
        if (o.shDY !== undefined && o.shadow !== false) {
            var sh = node.getChildren()[0];
            if (sh) sh.setPosition(0, -o.shDY);
        }
        if (q > 1) {
            // bong / vien lech theo diem thiet ke (vi tri giu nguyen), chi thu co nhan con
            var ch = node.getChildren();
            for (var i = 0; i < ch.length; i++) ch[i].setScale(1 / q);
            var lb = node.lb, fsz = node.setFontSize;
            node.getContentSize = function () {
                var c = lb.getContentSize();
                return cc.size(c.width / q, c.height / q);
            };
            node.setFontSize = function (v) { fsz(v * FONT_K_SIZE * q); };
        } else {
            var fs1 = node.setFontSize;
            node.setFontSize = function (v) { fs1(v * FONT_K_SIZE); };
        }
        node._sdrQ = q;
        return node;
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
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_reunion.webp');
        var k = H / BG_H;
        var S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
               : ((typeof cc.Scale9Sprite !== 'undefined') ? cc.Scale9Sprite : null);
        var sp;
        if (W / k <= BG_W + 1 || !S9) {
            sp = new cc.Sprite(f);
            sp.setScale(Math.max(W / BG_W, H / BG_H));
        } else {
            sp = new S9(f);
            sp.setCapInsets(cc.rect(BG_CAP, 0, BG_W - 2 * BG_CAP, BG_H));
            sp.setContentSize(cc.size(W / k, BG_H));
            sp.setScale(k);
        }
        sp.setPosition(W / 2, H / 2);
        return sp;
    }

    /** Khung 9-slice cho anh sdr_* ve o x1,8 (ins tinh theo px anh). */
    function slice9(k, w, h) { return TonkUi.slice(k, w, h, PX); }

    /**
     * 09/11: pill 9-slice NGANG (cap doc 0) ma cao `h` khac cao goc cua anh -> chi chieu doc co / gian, hai dau tron giu be
     * ngang = dau bau duc meo. Ban nay dung 9-slice o CAO GOC roi thu ca khoi deu hai chieu -> dau bo tron dung ti le.
     */
    function slice9k(k, w, h) {
        var a = TonkUi.IMG[k], nh = a ? a.h * PX : h, ks = h / nh;
        if (!a || !a.ins || Math.abs(ks - 1) <= 0.01) return slice9(k, w, h);
        var sl = slice9(k, w / ks, nh);
        sl.setScale(sl.getScale() * ks);
        return sl;
    }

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
     * Go listener AN TOAN, MOT lan. 09/11 (tin agent Klondike, tai hien o Spades: harness shots_a0911 `l_miss`): JSB go
     * listener ngoai luc phat cham = engine release -> refcount 0 -> HUY, proxy JS chet; goi removeListener LAN NUA voi
     * object do = "Invalid Native Object" (NEM). Nut popup tu go listener khi nut da bi huy (nut CLAIM nhiem vu tu xoa
     * trong cb, o shop dung lai...) nhung VAN nam trong `_fixedLs` -> close() go lan hai -> nem giua chung: popup khong
     * go, onClose khong chay, man toi (da go) + cac nut con lai -> sanh "ket". Co `_sdrOff` + isObjectValid + try/catch.
     */
    function unlisten(ls) {
        if (!ls || ls._sdrOff) return;
        ls._sdrOff = true;
        if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(ls)) return;
        try { cc.eventManager.removeListener(ls); } catch (e) { cc.log('SpadesReunion: go listener loi ' + e); }
    }

    /** Rut `ls` khoi danh sach listener popup (de close() khong dung lai object da chet). */
    function dropFixed(list, ls) {
        if (!list) return;
        var i = list.indexOf(ls);
        if (i >= 0) list.splice(i, 1);
    }

    /**
     * 09/11 vong 2 (anh: "Popup Leave game bi thap hon popup dat bid"): `n` nam trong mot LOP PHU (to tien xa nhat co z >=
     * Z_POPUP) ma dang co lop phu KHAC VE DE LEN no -> true. Listener popup deu uu tien co dinh (-60 nut / -50 man toi):
     * cung muc thi cai DANG KY TRUOC an cham, nen popup cu nam DUOI cuop cham cua popup moi tren no (nut khuat van bam trung).
     * Lop phu = anh em dang hien, z >= Z_POPUP, khong phai toast, co `_onBack` hoac `_fixedLs` (popup / MENU / shop / bang
     * emoji - xu bay, toast thi khong). "De len" = z cao hon, hoac cung z ma vao sau. Chi goi LUC CHAM, khong moi khung
     * (getChildren() moi lan dung mang moi - rac moi khung la ho crash SpiderMonkey arm64).
     */
    function covered(n) {
        var zp = (typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 900;
        var top = null, p, par;
        for (p = n; p && (par = p.getParent()); p = par) if (p.getLocalZOrder() >= zp) top = p;
        if (!top) return false;
        var ch = top.getParent().getChildren(), zt = top.getLocalZOrder(), seen = false, i;
        for (i = 0; i < ch.length; i++) {
            var c = ch[i];
            if (c === top) { seen = true; continue; }
            if (c._tgToast || !c.isVisible()) continue;
            var z = c.getLocalZOrder();
            if (z < zp || !(typeof c._onBack === 'function' || (c._fixedLs && c._fixedLs.length))) continue;
            if (z > zt || (z === zt && seen)) return true;
        }
        return false;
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
                if (fixed && TonkUi.gone(node)) { dropFixed(list, ls); unlisten(ls); return false; }
                // `_sdrOff` tren mot node cha = tam khoa (vd bang cuoc dang bi MENU / SHOP de len)
                for (var p = node; p; p = p.getParent()) if (!p.isVisible() || p._sdrOff) return false;
                if (!cc.rectContainsPoint(rect, node.convertToNodeSpace(touch.getLocation()))) return false;
                // 09/11 vong 2: popup nay dang bi popup khac de len -> nhuong cham cho popup tren (LEAVE tren bang cuoc...)
                if (fixed && covered(node)) return false;
                vis.setScale(0.93);
                return true;
            },
            onTouchEnded: function (touch) {
                // nut bi huy giua 2 pha (popup dong bang phim back...) -> khong cham node chet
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
     * Nut anh sdr_* (pill 9-slice khi co `ins`, khong thi anh nguyen co) + chu. Tra node (neo giua) co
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
            if (aa && aa.ins) {
                // 09/11 (anh: "2 button thi bi keo dan meo 2 dau va de len nhau" - popup DEFEAT): nut pill chi 9-slice NGANG
                // (cap doc 0) - ep thap hon anh goc (h 40 / 50 / 38 tren anh cao 74) thi chi chieu doc co lai, hai dau tron
                // giu nguyen be ngang 36,7 du = dau bau duc meo. o.keepCaps: dung 9-slice o CAO GOC roi thu CA khoi deu hai
                // chieu -> dau bo tron dung ti le o moi co.
                return o.keepCaps ? slice9k(k, w, h) : slice9(k, w, h);
            }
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

    /** Anh sdr_* dat vao `parent` tai (x, y), z. */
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
            var a = img('sdr_fx_burst'), b = img('sdr_fx_burst');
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
            var r = additive(img('sdr_fx_ring'));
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
                var sp = additive(img('sdr_fx_star'));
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
                var sp = additive(img('sdr_fx_star'));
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
         * 06/11 (anh: "Anh sang luot qua btn play trong rat gia, sua lai can than vi nut nay quan trong"): vet sang THAT qua
         * anh `key` dat tai (0, 0) cua `parent` (co anh x `o.k`). Dai sang xien `o.deg` do, rong `o.bw` du = `o.n` hang x 7 cot
         * MANH cua chinh anh nut (setTextureRect - ban sao cong sang additive nhuom `o.col`) -> chi sang len PHAN NUT (alpha
         * anh), khong loe ra ngoai vien; 7 cot mo theo chuong (0,12 .. 1 .. 0,12) -> mep dai mem; moi khung chi doi khung cat
         * + vi tri (cung mot texture, cung blend -> mot lan ve; khong DrawNode). Truoc do: qua cau orb (loe ra ngoai, "gia"),
         * roi ccui.Layout scissor (bac thang lam tam). `o.glint` = [x, y]: sao loe o do khi dai sang di qua. Tu go.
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
            host._sdrShine = put;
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
                var g = additive(img('sdr_fx_star')), gs = g.getScale() * (o.glintK || 0.42);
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
            var o = additive(img('sdr_fx_orb')), ow = IMG.sdr_fx_orb.w * PX, bs = o.getScale();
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
            var l = additive(img('sdr_fx_bolt')), s0 = l.getScale() * k;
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
                var c = img('sdr_fx_confetti'), s0 = c.getScale() * (0.35 + Math.random() * 0.3);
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
                var c = img('sdr_fx_coin'), s0 = c.getScale() * (k || 0.5);
                c.setPosition(x0 + (Math.random() - 0.5) * 14, y0 + (Math.random() - 0.5) * 14);
                c.setScale(s0 * 0.6);
                c.setOpacity(0);
                parent.addChild(c, z);
                var side = (i % 2) ? 1 : -1, bb = bend * (0.6 + Math.random() * 0.5);
                var cfg = [cc.p(x0 + dx * 0.3 + nx * bb * side, y0 + dy * 0.3 + ny * bb * side + 40),
                           cc.p(x0 + dx * 0.7 + nx * bb * side * 0.5, y0 + dy * 0.7 + ny * bb * side * 0.5 + 30),
                           cc.p(x1, y1)];
                var tw = cc.sequence(cc.scaleTo(0.12, s0 * 1.1), cc.scaleTo(t - 0.12, s0 * 0.8));
                var gl = additive(img('sdr_fx_orb'));
                gl.setColor(COL.win);
                gl.setOpacity(150);
                gl.setPosition(IMG.sdr_fx_coin.w / 2, IMG.sdr_fx_coin.h / 2);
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
            var g = additive(img('sdr_fx_cardglow'));
            g.setColor(col || COL.play);
            var cs = card.getContentSize();
            var gw = (w || cs.width) * 1.22, gh = (h || cs.height) * 1.16;
            g.setScaleX(gw / IMG.sdr_fx_cardglow.w);
            g.setScaleY(gh / IMG.sdr_fx_cardglow.h);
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
     * Xu bay Reunion (luat 20 - anh 03/11: "gold bay to hon va bay feeling da hon", co tieng xu): thay TgKit `_flyCoins`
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
        var D = 46, k = D / IMG.sdr_fx_coin.w, landed = false;
        var land = function () { if (!landed) { landed = true; if (onLand) onLand(); } };
        var gl = additive(img('sdr_fx_orb'));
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
                var c = img('sdr_fx_coin');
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
                        var st = additive(img('sdr_fx_star'));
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
        if (n._sdrS0 === undefined) n._sdrS0 = n.getScale() || 1;
        n.stopAllActions();
        n.setScale(n._sdrS0);
        n.runAction(cc.sequence(cc.scaleTo(0.07, n._sdrS0 * 1.12), cc.scaleTo(0.10, n._sdrS0)));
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

    // ---- bo popup (cut/man_pop.json tu tam tach Codex ip_frame / ip_parts (sp_confirm), ip_dx (sp_daily)) ------------
    // Khung = vien xanh hoang gia bong day + chi vang huong duong ben trong + long vai lanh trang; HAI bong huong duong
    // dinh hai goc tren (nho len tren vien FRAME.over diem). 9-slice: ins tren lon (bong hoa + vien) - popup cao hon chi
    // gian phan long, hoa khong bi keo meo. Tieu de = tam xanh bo tron (chu trang). Nut pill: blue (dong y, chu trang),
    // sky (trung tinh, chu xanh than), video (trang + huy hieu video do), blue_l (to - CLAIM). Moi anh co dem 3 px trong suot.
    var PADU = 3 / 1.8;
    var UI = {
        sdr_ui_frame: { f: 'ui/frame.webp', w: 882, h: 526, ins: [215, 175, 215, 60] },
        sdr_ui_plaque: { f: 'ui/plaque.webp', w: 611, h: 109, ins: [70, 0, 70, 0] },
        sdr_ui_gate: { f: 'ui/gate.webp', w: 327, h: 144 },
        sdr_ui_close: { f: 'ui/close.webp', w: 94, h: 95 },
        sdr_ui_btn_blue: { f: 'ui/btn_blue.webp', w: 362, h: 133, ins: [66, 0, 66, 0] },
        sdr_ui_btn_sky: { f: 'ui/btn_sky.webp', w: 358, h: 132, ins: [66, 0, 66, 0] },
        sdr_ui_btn_claim: { f: 'ui/btn_claim.webp', w: 395, h: 124, ins: [62, 0, 62, 0] },
        // 06/11 lan 4 (anh: "text x2 video tren gui daily van lech"): nut video = pill kem TRON + huy hieu RIENG (Codex
        // u0611d vidkit) -> ca cum chu + huy hieu can giua mat nut bang code (huy hieu dinh trong anh cu cao hon mat 5 px)
        sdr_ui_btn_vplain: { f: 'ui/btn_vplain.webp', w: 463, h: 125, ins: [62, 0, 62, 0] },
        sdr_ui_vbadge: { f: 'ui/vbadge.webp', w: 64, h: 52 },
        // popup SANH (mockup sp_daily / sp_missions / sp_bankrupt / sp_profiles / sp_rules): khung KHONG hoa + hoa dinh
        // hai dau tam tieu de (helper sanh, lob/kitf: Codex EDIT khung tren -> cut_kitf.py) - popup(o.flowers 'plaque')
        sdr_ui_frame_nf: { f: 'ui/frame_nf.webp', w: 885, h: 475, ins: [70, 70, 70, 70] }
        // 05/11 NAVY & BRASS: bo hoa huong duong (sdr_ui_flower) - khong khai bao thi popup / sanh khong dat hoa
    };
    (function () { for (var k in UI) IMG[k] = UI[k]; })();
    // So do do tren mockup sp_confirm (diem thiet ke): w / h = THAN khung (vien xanh, khong tinh hoa nho len `over`)
    var FRAME = { over: 27.8 };
    var POP = {
        titleDY: 8.5,       // tam tam tieu de duoi mep tren THAN khung
        titleSize: 36,
        plqTY: 1.5,
        plqPad: 34,         // chu + 2 x plqPad > be ngang tam goc thi tam gian ra
        closeDX: 6, closeDY: 4          // tam nut X tinh tu goc tren-phai than khung (vao trong / xuong duoi)
    };
    // cao NHIN THAY cua nut (khong tinh dem) - mockup sp_confirm: 70,6 diem
    // (sp_daily: CLAIM / x2 VIDEO cao 65,4 / 66)
    var BTN_H = { blue: 70.6, blue_l: 65.4, sky: 70.0, video: 66.0, red: 70.6 };
    var BTN_IMG = { blue: 'blue', blue_l: 'claim', sky: 'sky', video: 'vplain', red: 'blue' };
    // nut video: huy hieu cao 25,6 du o nut cao 66; khe chu - huy hieu; le trong vien vang moi ben
    var VBTN = { h: 66, gap: 9, rim: 26 };
    var DIM = 150;              // man toi sau popup (mockup sp_confirm: ban con ~40 % sang)
    var RED = cc.color(196, 40, 44), SH_POP = cc.color(10, 14, 32), NAVY = COL.navy;

    /**
     * Tam tieu de xanh (sdr_ui_plaque), tam (x, y) trong `parent`: 9-slice ngang, gian ra khi chu dai hon long.
     * Tra node co .lb (chu) / .setString(s). o: { size, ty, z, key, w, maxW }
     */
    function title(parent, s, x, y, o) {
        o = o || {};
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || POP.titleSize, { color: cc.color(255, 255, 255), outline: cc.color(16, 24, 50),
                                                  outlineW: 1.6, shadowColor: SH_POP, shDY: 2 });
        t.setPosition(0, (o.ty === undefined) ? POP.plqTY : o.ty);
        node.addChild(t, 1);
        var key = o.key || 'sdr_ui_plaque', a = IMG[key];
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
     * Popup Reunion: man toi + khung xanh vien vang hai bong huong duong (9-slice sdr_ui_frame) THAN w x h du tam
     * (W/2, o.cy | H/2), tam tieu de `o.title` de len mep tren, nut X goc tren-phai khi co `o.onClose`. Cham nhu
     * TonkUi.popup: listener UU TIEN CO DINH (-50 man toi, -60 nut qua box._fixedLs), close() go het. Moi thu dat
     * trong `box` (goc = tam than khung). Tra { node, box, w, h, cx, cy, close, title }.
     * o: { title, titleSize, titleDY, onClose, onBack, z, cy | dy (lech tu tam man), dx, dim, noFrame, k (co ca khung),
     *      pass (touch -> true: man toi KHONG nuot cham do),
     *      flowers ('plaque' = khung khong hoa sdr_ui_frame_nf, hai bong hoa con cua tam tieu de - mockup popup sanh),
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
            onTouchBegan: function (touch) {
                if (TonkUi.gone(node)) { dropFixed(node._fixedLs, scrimL); unlisten(scrimL); return false; }
                // o.pass(touch) true = cho cham lot xuong (vd nut MENU luc bang cuoc mo)
                if (o.pass && o.pass(touch)) return false;
                // 09/11 vong 2: co popup khac de len -> man toi cua no lo (man toi popup tren cung -50, dang ky sau)
                if (covered(node)) return false;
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
            box.addChild(slice9('sdr_ui_frame_nf', w + 2 * PADU, h + 2 * PADU), 0);
        } else if (!o.noFrame) {
            var fr = slice9('sdr_ui_frame', w + 2 * PADU, h + FRAME.over + 2 * PADU);
            fr.setPosition(0, FRAME.over / 2);
            box.addChild(fr, 0);
        }
        var p = { node: node, box: box, w: w, h: h, cx: W / 2, cy: cy, W: W, H: H };
        var closed = false;
        p.close = function () {
            // 09/11: dong MOT lan - lan hai (bam dup, het gio + bam X...) goi removeFromParent len node JSB da xoa = NEM
            if (closed) return;
            closed = true;
            // 09/11: chep mang + xoa TRUOC (giu nguyen mang - box._fixedLs dung chung), roi go tung cai qua unlisten
            // (listener da tu go / da chet bo qua, khong nem) -> close() luon chay toi removeFromParent va onClose
            var a = node._fixedLs.slice();
            node._fixedLs.length = 0;
            for (var i = 0; i < a.length; i++) unlisten(a[i]);
            if (!TonkUi.gone(node)) node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) p.title = title(box, o.title, 0, h / 2 - ((o.titleDY === undefined) ? POP.titleDY : o.titleDY),
                                     { size: o.titleSize, maxW: w - 150 });
        if (nf && p.title && IMG.sdr_ui_flower) {
            // hai bong hoa NGOAI hai dau tam (con cua tam tieu de: co / dich tam thi hoa theo); phai = guong trai
            var lb = p.title.lb, pa = IMG.sdr_ui_plaque;
            var pw = Math.max(pa.w * PX, lb.getContentSize().width * lb.getScaleX() + 2 * POP.plqPad) - 2 * PADU;
            var fdx = pw / 2 + ((o.flowerDX === undefined) ? 36 : o.flowerDX), fdy = (o.flowerDY === undefined) ? 4 : o.flowerDY;
            for (var fi = 0; fi < 2; fi++) {
                var fl = img('sdr_ui_flower'), fs = fl.getScale() * (o.flowerK || 1);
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
            xv.addChild(img('sdr_ui_close'));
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
     * Nut popup (pill bong 9-slice: 'blue' dong y | 'blue_l' to (CLAIM) | 'sky' trung tinh | 'video' kem + huy hieu
     * video do ngay sau chu, ca cum giua nut) rong `w` du NHIN THAY (khong tinh dem), cao theo anh (o.h doi duoc). Chu trang vien xanh than
     * (blue / blue_l), chu xanh than (sky / video). Tra node nhu pill().
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        var hv = o.h || BTN_H[kind] || 70.6;
        var dark = (kind === 'sky' || kind === 'video');
        var vk = hv / VBTN.h, vbw = (TonkUi.IMG.sdr_ui_vbadge.w - 6) * PX * vk;
        var q = { size: o.size || Math.round(hv * 0.45), z: o.z,
                  maxW: w - (kind === 'video' ? 2 * VBTN.rim * vk + vbw + VBTN.gap * vk : 30),
                  color: o.color || (dark ? NAVY : cc.color(255, 255, 255)),
                  outline: (o.outline === undefined) ? (dark ? null : cc.color(16, 24, 50)) : o.outline,
                  outlineW: o.outlineW || 1.4,
                  shadow: dark ? false : undefined,
                  shadowColor: SH_POP, shDY: 2,
                  tx: o.tx || 0,
                  ty: (o.ty === undefined) ? 1 : o.ty,
                  keepCaps: true };
        var nd = pill(parent, 'sdr_ui_btn_' + (BTN_IMG[kind] || kind), label, w + 2 * PADU, hv + 2 * PADU, cb, q);
        if (kind === 'video') {
            // 06/11 lan 4 (anh: "text x2 video tren gui daily van lech"): pill kem TRON + huy hieu rieng; CA CUM [chu][khe]
            // [huy hieu] can giua mat nut, chu cung do cao chu nut CLAIM (ty 1), huy hieu cung tam doc voi chu
            var bd = img('sdr_ui_vbadge');
            bd.setScale(bd.getScale() * vk);
            nd.vis.addChild(bd, 2);
            // 10/11: o.tx doi CA cum ngang, o.bdy doi rieng huy hieu doc (popup NOT ENOUGH COINS can net dung tam mat nut)
            var place = function () {
                var lb = nd.lb, tw = lb.getContentSize().width * lb.getScale(), gap = VBTN.gap * vk;
                var x0 = -(tw + gap + vbw) / 2 + (o.tx || 0), y = (o.ty === undefined) ? 1 : o.ty;
                lb.setPosition(x0 + tw / 2, y);
                bd.setPosition(x0 + tw + gap + vbw / 2, y + (o.bdy || 0));
            };
            nd.icon = bd;
            place();
            var setL = nd.setLabel;
            nd.setLabel = function (v) { setL(v); place(); };
        }
        return nd;
    }

    // mockup sp_confirm: than khung 486 x 260 (tam -17,6 so voi tam man); cong +48,3; chu do -9,3 (Fredoka 31);
    // nut +-103 / -67,9 rong 197,9 (chu 32)
    var ASK = { dy: -17.6, w: 486, h: 260, artY: 48.3, subY: -9.3, warnY: -9.3, warnSize: 31, btnY: -67.9, yesX: -103,
                noX: 103, btnW: 197.9, btnSize: 32 };
    /**
     * Hop hoi Reunion (mockup sp_confirm): tam tieu de, hinh giua (`o.art` key sdr_*, mac dinh cong vuon; null =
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
            var ak = o.art || 'sdr_ui_gate', gate = (ak === 'sdr_ui_gate');
            var col = gate ? cc.color(255, 214, 90) : (o.artCol || COL.us);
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
                           { bold: true, color: NAVY, shadow: false, maxW: w - 50 });
        if (o.warn) putText(b, o.warn, ASK.warnSize, 0, ASK.warnY, { color: RED, maxW: w - 40, shadow: false });
        var yes = button(b, o.yesKind || 'blue', o.yes || 'CONFIRM', btnW, function () { p.close(); if (o.onYes) o.onYes(); },
                         { size: g.btnSize || ASK.btnSize });
        yes.setPosition(-btnX, btnY);
        var nb = button(b, o.noKind || 'sky', o.no || 'CANCEL', btnW, function () { p.close(); no(); },
                        { size: g.btnSize || ASK.btnSize });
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
        unlisten: unlisten,
        dropFixed: dropFixed,
        covered: covered,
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
        AV_NAME: AV_NAME,
        AV_POOL: AV_POOL,
        AV_ME: AV_ME,
        FELT: FELT,
        BACK_NAME: BACK_NAME,
        backFrameName: backFrameName,
        install: install,
        uninstall: uninstall,
        purge: purge,
        MUSIC: MUSIC,
        music: music,
        snd: snd,
        sfx: sfx,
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
        /** Dang dung ao Reunion (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Them key IMG dung chung can doi anh khi o Spades (xem REMAP). Goi luc nap file. */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Dang ky them anh sdr_* rieng (sanh, popup, shop, ban...). Goi luc nap file. */
        add: function (map) { for (var k in map) IMG[k] = map[k]; },
        img: img,
        fit: fit,
        slice9: slice9,
        slice9k: slice9k,
        at: at,
        pill: pill,
        put: put,
        putText: putText,
        text: text,
        tableBg: tableBg,
        touchIn: _touchIn,
        /** Ten theo mat avatar ('sdr_av_m_01' -> 'MALIK'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^sdr_/, '')] || ''; },
        /** Bo avatar Reunion CO FILE that (bo 24 mat dang ve dan) - gioi nao rong thi TgKit dung bo chung. */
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
