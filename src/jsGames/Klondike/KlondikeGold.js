/**
 * Klondike (Solitaire) - KlondikeGold.js - LOI theme KLONDIKE GOLD RUSH 1898 (anh 06/11/2026 chot chu de 1: "ok 1 nhe,
 * ... trien khai lam luon"; them shop skin ban + lung bai, gia agent Fable da can - econ/gia_skin_klondike.md).
 * Quan ruou Dawson City 1898: go oc cho #8B5A2B, vang co #D4A64A (chi diem nhan ~20-25 %), ni xanh thong, chu kem #F3E6C8.
 *
 * KHONG co TonkUi / TgKit trong goi Klondike -> file nay tu co so anh (IMG, khoa `kg_*`, { f, w, h, ins?, s?, dir? },
 * w/h = px anh, mat do x1,8 px moi diem thiet ke), sprite / slice9 / text / nut / popup / fx / xu bay (chep KY THUAT tu
 * SpadesReunion.js, khong chep hinh). File khac (ban, sanh, shop) dang ky anh rieng bang KlondikeGold.add({...}) LUC NAP
 * FILE, va gan bo ham ghi de: KlondikeGold.board (KlondikeGoldBoard.js), .lobby (KlondikeGoldLobby.js), .shop...
 *
 * Do dung chung bat buoc phai doi (mat bai CardAssets.faceFrame, lung CardSkins.backImgFrame, ten + GIA + anh 8 lung /
 * 5 ban, CardAssets.bgSprite cua Klondike) thi install() luc vao scene (KlondikeController.onEnter, sau
 * CardAssets.preload) va uninstall() tra lai nguyen trang luc ra - 8 game ngang + TriPeaks khong bi anh huong.
 * KHONG sua CardKit/*, res/CardKit, CardSnd.js, res/CardSnd (CdnUpdater nap moi duong dan MOT lan moi phien).
 *
 * Man DOC: thiet ke rong 500, cao 889 (16:9) / 1111 (20:9). Mockup crop 864x1536 = 1,728 px/diem (at()).
 * ES5 thuan (SpiderMonkey JSB): khong let/const/arrow/template, khong trung khoa object literal.
 */
var KlondikeGold = (function () {

    var DIR = 'res/KlondikeGold/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (crop 864x1536) -> diem thiet ke

    // Chu: mockup ve chu serif dam (SOLITAIRE, SCORE 125, UNDO 3, OUT OF HINTS...) - so chu so voi mockup
    // (tb/fontcmp.jpg): Merriweather Black khop nhat -> mac dinh. Montserrat (ExtraBold / Bold) cho cau sans cua mockup
    // (BUY 1 HINT, WATCH AD +3) va chu nho dai.
    var FONT_S = DIR + 'font/Merriweather-Black.ttf';
    var FONT = DIR + 'font/Montserrat-ExtraBold.ttf';
    var FONT_B = DIR + 'font/Montserrat-Bold.ttf';

    /** Bang mau (luat 17: moi trang thai MOT mau - chon = vang; NO MORE MOVES / huy = do ruou; video = xanh thong). */
    var COL = {
        cream: cc.color(243, 230, 200),     // chu kem tren go
        gold: cc.color(212, 166, 74),       // vang co (vien, diem nhan)
        num: cc.color(255, 210, 60),        // so vang tren go (SCORE 125, vi)
        ink: cc.color(62, 32, 12),          // chu nau dam tren vang / giay
        wood: cc.color(139, 90, 43),        // oc cho
        wine: cc.color(128, 26, 38),        // do ruou
        pine: cc.color(30, 92, 58),         // xanh thong
        shadow: cc.color(22, 11, 4),        // bong chu tren go
        win: cc.color(255, 214, 90),        // vang sang hieu ung
        dim: cc.color(118, 112, 104)        // nhan mau nut TAT (~45 %)
    };

    var IMG = {
        // ---- bo popup (tb/tb_popkit: Codex nen trong suot, cut_tb.py) ------------------------------------------------
        kg_ui_frame: { f: 'ui/ui_frame.webp', w: 371, h: 343, ins: [54, 54, 54, 54] },
        kg_ui_cart_gold: { f: 'ui/ui_cart_gold.webp', w: 521, h: 106, ins: [66, 0, 66, 0] },
        kg_ui_cart_wine: { f: 'ui/ui_cart_wine.webp', w: 521, h: 106, ins: [66, 0, 66, 0] },
        kg_ui_close: { f: 'ui/ui_close.webp', w: 60, h: 60 },
        kg_ui_parch: { f: 'ui/ui_parch.webp', w: 520, h: 189, ins: [34, 34, 34, 34] },
        kg_ui_ribbon: { f: 'ui/ui_ribbon.webp', w: 462, h: 72, ins: [63, 0, 63, 0] },
        kg_ui_rule: { f: 'ui/ui_rule.webp', w: 546, h: 15 },
        // ---- nut 4 vai (tb/tb_btnkit) ----------------------------------------------------------------------------------
        kg_ui_btn_gold: { f: 'ui/ui_btn_gold.webp', w: 276, h: 107, ins: [32, 0, 32, 0] },
        kg_ui_btn_green: { f: 'ui/ui_btn_green.webp', w: 276, h: 107, ins: [32, 0, 32, 0] },
        kg_ui_btn_wood: { f: 'ui/ui_btn_wood.webp', w: 276, h: 107, ins: [32, 0, 32, 0] },
        kg_ui_btn_wine: { f: 'ui/ui_btn_wine.webp', w: 276, h: 107, ins: [32, 0, 32, 0] },
        kg_ui_video: { f: 'ui/ui_video.webp', w: 96, h: 68 },
        kg_ui_video_gold: { f: 'ui/ui_video_gold.webp', w: 96, h: 68 },
        kg_ui_wallet: { f: 'ui/ui_wallet.webp', w: 220, h: 73, ins: [34, 0, 34, 0] },
        // ---- hinh giua popup (tb/tb_popart): den bao (OUT OF HINTS), dong ho quay nguoc (OUT OF UNDO), bo bai + (NEW
        // DEAL?), chao dai vang (NO MORE MOVES), cua quan ruou (LEAVE GAME?), coc xu (bang thang), ngon lua (chuoi thang)
        kg_pop_lantern: { f: 'pop/pop_lantern.webp', w: 136, h: 251 },
        kg_pop_watch: { f: 'pop/pop_watch.webp', w: 186, h: 228 },
        kg_pop_deck: { f: 'pop/pop_deck.webp', w: 276, h: 242 },
        kg_pop_pan: { f: 'pop/pop_pan.webp', w: 276, h: 167 },
        kg_pop_door: { f: 'pop/pop_door.webp', w: 186, h: 230 },
        kg_pop_coins: { f: 'pop/pop_coins.webp', w: 197, h: 131 },
        kg_pop_flame: { f: 'pop/pop_flame.webp', w: 56, h: 76 },
        // ---- du phong: dong xu CardKit (khi chua co xu Codex kg_fx_coin) -----------------------------------------------
        kg_coin_ck: { f: 'coin.png', w: 48, h: 48, dir: 'res/CardKit/' },
        // ---- hieu ung + chu nghe thuat (agent ART - ASSETS_ART.md muc 4, 5; thieu file thi fx.* tu bo qua) ---------------
        kg_fx_coin: { f: 'fx/coin.webp', w: 86, h: 89 },
        kg_fx_coin50: { f: 'fx/coin50.webp', w: 86, h: 89 },
        kg_fx_coin75: { f: 'fx/coin75.webp', w: 86, h: 89 },
        kg_fx_coin90: { f: 'fx/coin90.webp', w: 86, h: 89 },
        kg_fx_star: { f: 'fx/star.webp', w: 126, h: 124 },
        kg_fx_star2: { f: 'fx/star2.webp', w: 86, h: 87 },
        kg_fx_orb: { f: 'fx/orb.webp', w: 206, h: 207 },
        kg_fx_ring: { f: 'fx/ring.webp', w: 366, h: 372 },          // 06/11 to Codex kg_fx_win2 (art/fx/cut_fx2.py)
        kg_fx_rays: { f: 'fx/rays.webp', w: 390, h: 399, s: 2 },    // luu nua co
        kg_fx_aurora: { f: 'fx/aurora.webp', w: 726, h: 254 },
        kg_fx_glitter: { f: 'fx/glitter.webp', w: 222, h: 122 },
        kg_fx_nug0: { f: 'fx/nug0.webp', w: 86, h: 66 },
        kg_fx_nug1: { f: 'fx/nug1.webp', w: 86, h: 61 },
        kg_fx_nug2: { f: 'fx/nug2.webp', w: 86, h: 87 },
        kg_fx_nug3: { f: 'fx/nug3.webp', w: 86, h: 55 },
        kg_fx_nug4: { f: 'fx/nug4.webp', w: 86, h: 67 },
        kg_fx_youwin: { f: 'word/youwin.webp', w: 672, h: 133 },
        kg_fx_youwin_orn: { f: 'word/youwin_orn.webp', w: 456, h: 140 },
        // 06/11 anh "Nho lam hieu ung win that da, that wow nhe": to Codex kg_fx_win2 + kg_pop_best (art/fx/cut_fx2.py)
        kg_fx_beam: { f: 'fx/beam.webp', w: 153, h: 406 },          // cot sang moc len tren 4 la K
        kg_fx_flare: { f: 'fx/flare.webp', w: 306, h: 311 },        // loe sang giua chu YOU WIN!
        kg_fx_conf0: { f: 'fx/conf0.webp', w: 38, h: 50 },          // hoa giay / la vang roi (8 manh)
        kg_fx_conf1: { f: 'fx/conf1.webp', w: 50, h: 50 },
        kg_fx_conf2: { f: 'fx/conf2.webp', w: 50, h: 49 },
        kg_fx_conf3: { f: 'fx/conf3.webp', w: 30, h: 50 },
        kg_fx_conf4: { f: 'fx/conf4.webp', w: 27, h: 50 },
        kg_fx_conf5: { f: 'fx/conf5.webp', w: 28, h: 50 },
        kg_fx_conf6: { f: 'fx/conf6.webp', w: 50, h: 50 },
        kg_fx_conf7: { f: 'fx/conf7.webp', w: 44, h: 50 },
        kg_pop_best: { f: 'pop/pop_best.webp', w: 182, h: 190 },    // con dau NEW BEST! dap len bang thang
        kg_word_logo: { f: 'word/logo.webp', w: 629, h: 179 },
        kg_word_logo_word: { f: 'word/logo_word.webp', w: 366, h: 82 }
    };

    /**
     * Ban (CardSkins.FELTS, GIU id - do da mua theo id) -> ban Gold Rush. Thu tu = bac gia (BRIEF muc 6).
     * `f` = anh nen trong van (agent ART, felt/), ten hien thi, gia (KlondikeDefs.SKIN_PRICE).
     */
    var FELT = {
        casino: { name: 'DAWSON PARLOR', f: 'felt/dawson.webp' },
        green: { name: 'YUKON RIVER', f: 'felt/yukon.webp' },
        garden: { name: "MINER'S CABIN", f: 'felt/cabin.webp' },
        carpet: { name: 'NORTHERN LIGHTS', f: 'felt/aurora.webp' },
        ocean: { name: 'GOLD VAULT', f: 'felt/vault.webp' }
    };
    /** Lung (CardSkins.BACKS, giu id) -> lung Gold Rush. `f` = anh rieng (deck/) khi atlas khong co khung kg_back_<id>. */
    var BACK = {
        red: { name: 'CLASSIC', f: 'deck/back_classic.webp' },
        dots: { name: 'NUGGET', f: 'deck/back_nugget.webp' },
        xmas: { name: 'TIMBER', f: 'deck/back_timber.webp' },
        unicorn: { name: 'COMPASS', f: 'deck/back_compass.webp' },
        shield: { name: 'LANTERN', f: 'deck/back_lantern.webp' },
        cake: { name: 'SNOWFLAKE', f: 'deck/back_snowflake.webp' },
        paw: { name: 'AURORA', f: 'deck/back_aurora.webp' },
        diamond: { name: 'GOLD LEAF', f: 'deck/back_goldleaf.webp' }
    };
    // Atlas mat bai rieng (agent ART): khung ten 'kg_<ma>' (kg_AS, kg_TD...) + 'kg_back_<id>' tuy chon. Ten khung PHAI
    // co tien to: spriteFrameCache la chung ca app, dung ten 'AS' la de len bo bai CardKit cua 9 game kia.
    var DECK_PLIST = 'deck/cards.plist', DECK_TEX = 'deck/cards.webp';

    var _saved = null;
    var _ok = {};

    function _path(k) { var a = IMG[k]; return (a.dir || DIR) + a.f; }
    function _fileOk(p) {
        if (_ok[p] !== undefined) return _ok[p];
        var ok = true;
        try { if (typeof jsb !== 'undefined' && jsb.fileUtils) ok = !!jsb.fileUtils.isFileExist(p); } catch (e) { ok = true; }
        _ok[p] = ok;
        return ok;
    }
    function hasFile(f) { return _fileOk(DIR + f); }
    /** Khoa anh co khai VA co file (anh agent khac chua giao thi false - cho goi tu bo qua / dung du phong). */
    function has(k) { return !!IMG[k] && _fileOk(_path(k)); }

    /**
     * Anh doi qua CDN ma GIU TEN khong an trong cung phien app (TextureCache giu texture cu theo duong dan - sổ nhớ
     * anh-cdn-khong-an-ngay-trong-phien). File JS nay nap lai moi ban CDN moi -> `_fresh` -> lan install dau go cache.
     */
    var _fresh = true;
    function purge() {
        if (!_fresh) return;
        _fresh = false;
        _ok = {};
        var tc = cc.textureCache, k;
        var drop = function (p) { try { if (tc.getTextureForKey(p)) tc.removeTextureForKey(p); } catch (e) {} };
        try {
            if (tc.getTextureForKey(DIR + DECK_TEX)) {
                cc.spriteFrameCache.removeSpriteFramesFromFile(DIR + DECK_PLIST);
                drop(DIR + DECK_TEX);
            }
            for (k in IMG) if (!IMG[k].dir) drop(_path(k));
            for (k in FELT) drop(DIR + FELT[k].f);
            for (k in BACK) drop(DIR + BACK[k].f);
        } catch (e) { cc.log('KlondikeGold: go cache anh loi ' + e); }
    }

    // ---- am thanh (CardSnd chung: deal shuffle flip toss pick meld coin click tick win lose fanfare) --------------------
    /**
     * Nhac nen rieng sanh / ban (ZPS 06/11, anh "Gen luon nhe"): sanh = phong khach khach san mo vang 1898 (banjo, fiddle,
     * piano, 100 BPM, vong 32 o), ban = cabin dem tuyet (guitar fingerpick, fiddle nhe, vong 34 o). `loop` = so mau vong /
     * 32000 (card-audio/card_sound2.py 'KlondikeGold'); file = vong + duoi 1,5 s cho CardSnd hoa cho noi. Thieu file thi IM.
     */
    var MUSIC = {
        lobby: { path: DIR + 'snd/m_lobby.ogg', loop: 2457882 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', loop: 2526627 / 32000, vol: 0.4 }
    };
    var _musicOk = {};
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
    function snd(name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); }
    function duck(ms) { if (typeof CardSnd !== 'undefined' && CardSnd.duck) CardSnd.duck(ms); }

    // ---- install / uninstall ------------------------------------------------------------------------------------------
    function _price(kind, id) {
        var t = (typeof KlondikeDefs !== 'undefined' && KlondikeDefs.SKIN_PRICE) ? KlondikeDefs.SKIN_PRICE[kind] : null;
        return (t && t[id] !== undefined) ? t[id] : null;
    }

    var _backFrames = {};
    /** SpriteFrame lung `id`: khung 'kg_back_<id>' trong atlas, hoac anh rieng BACK[id].f; null = khong co. */
    function backFrame(id) {
        var f = cc.spriteFrameCache.getSpriteFrame('kg_back_' + id);
        if (f) return f;
        var b = BACK[id];
        if (!b || !hasFile(b.f)) return null;
        if (_backFrames[id]) return _backFrames[id];
        var tex = cc.textureCache.addImage(DIR + b.f);
        if (!tex) return null;
        f = new cc.SpriteFrame(tex, cc.rect(0, 0, tex.width, tex.height));
        // JSB: SpriteFrame chi song nho cache - cat vao spriteFrameCache (cung ly do CardSkins.backImgFrame)
        cc.spriteFrameCache.addSpriteFrame(f, 'kg_backf_' + id);
        f = cc.spriteFrameCache.getSpriteFrame('kg_backf_' + id) || f;
        _backFrames[id] = f;
        return f;
    }

    /** Duong dan anh nen ban `id` (felt/...), null neu chua co file. */
    function feltPath(id) {
        var v = FELT[id];
        return (v && hasFile(v.f)) ? DIR + v.f : null;
    }

    function install() {
        if (_saved) return;
        purge();
        if (typeof CardSnd !== 'undefined') CardSnd.init();
        var i;
        _saved = {
            faceFrame: CardAssets.faceFrame,
            backImgFrame: CardSkins.backImgFrame,
            bgSprite: CardAssets.bgSprite,
            srcW: CardAssets.SRC_W,
            srcH: CardAssets.SRC_H,
            felts: [],
            backs: []
        };
        // mat bai rieng (atlas kg_<ma>) - khung PHAI cung co 144x202 nhu CardKit; khac co thi doi SRC_W/H theo atlas
        var deck = hasFile(DECK_PLIST) && hasFile(DECK_TEX);
        if (deck) {
            cc.spriteFrameCache.addSpriteFrames(DIR + DECK_PLIST, DIR + DECK_TEX);
            var f0 = cc.spriteFrameCache.getSpriteFrame('kg_AS');
            if (f0) {
                var r0 = f0.getOriginalSize ? f0.getOriginalSize() : f0.getRect();
                if (r0 && r0.width > 0 && Math.abs(r0.width - CardAssets.SRC_W) > 1) {
                    CardAssets.SRC_W = r0.width;
                    CardAssets.SRC_H = r0.height;
                }
            } else deck = false;
        }
        if (deck) {
            CardAssets.faceFrame = function (card) {
                if (card >= 0 && card <= 51) {
                    var f = cc.spriteFrameCache.getSpriteFrame('kg_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
        }
        CardSkins.backImgFrame = function (sk) {
            sk = sk || CardSkins.back();
            return backFrame(sk.id) || _saved.backImgFrame.call(CardSkins, sk);
        };
        // nen ban theo ban dang chon (sanh / bang xem truoc dung bgSprite): Klondike -> anh ban Gold Rush
        CardAssets.bgSprite = function (w, h, game) {
            var g = game || CardProfile.cur();
            var p = (g === 'klondike') ? feltPath(CardSkins.selected('felt')) : null;
            if (!p) return _saved.bgSprite.call(CardAssets, w, h, game);
            var s = new cc.Sprite(p);
            var sz = s.getContentSize();
            if (!sz.width || !sz.height) return _saved.bgSprite.call(CardAssets, w, h, game);
            s.setAnchorPoint(0.5, 0.5);
            s.setPosition(w / 2, h / 2);
            s.setScale(Math.max(w / sz.width, h / sz.height));
            return s;
        };
        for (i = 0; i < CardSkins.FELTS.length; i++) {
            var fe = CardSkins.FELTS[i], v = FELT[fe.id], pf = _price('felt', fe.id);
            _saved.felts.push({ o: fe, bg: fe.bg, name: fe.name, price: fe.price });
            if (v) fe.name = v.name;
            if (v && hasFile(v.f)) fe.bg = DIR + v.f;
            if (pf !== null) fe.price = pf;
        }
        for (i = 0; i < CardSkins.BACKS.length; i++) {
            var bk = CardSkins.BACKS[i], pb = _price('back', bk.id);
            _saved.backs.push({ o: bk, name: bk.name, price: bk.price });
            if (BACK[bk.id]) bk.name = BACK[bk.id].name;
            if (pb !== null) bk.price = pb;
        }
    }

    function uninstall() {
        if (!_saved) return;
        CardAssets.faceFrame = _saved.faceFrame;
        CardSkins.backImgFrame = _saved.backImgFrame;
        CardAssets.bgSprite = _saved.bgSprite;
        CardAssets.SRC_W = _saved.srcW;
        CardAssets.SRC_H = _saved.srcH;
        var i, s;
        for (i = 0; i < _saved.felts.length; i++) {
            s = _saved.felts[i];
            s.o.bg = s.bg; s.o.name = s.name; s.o.price = s.price;
        }
        for (i = 0; i < _saved.backs.length; i++) {
            s = _saved.backs[i];
            s.o.name = s.name; s.o.price = s.price;
        }
        _saved = null;
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Solitaire: tat nhac ngay
    }

    // ---- ve co ban ----------------------------------------------------------------------------------------------------
    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : ((typeof cc.Scale9Sprite !== 'undefined') ? cc.Scale9Sprite : null);

    /** cc.Sprite nguyen co anh (px). Thieu khoa / file -> sprite RONG (khong null), co co `_kgMissing`. */
    function sprite(k) {
        if (!has(k)) { var e = new cc.Sprite(); e._kgMissing = true; return e; }
        return new cc.Sprite(_path(k));
    }

    /** Sprite anh kg_* o co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = sprite(k);
        var a = IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    /** Khung 9-slice dung w x h (diem). Anh khong khai `ins` thi keo gian ca hinh. Thieu file -> node rong. */
    function slice9(k, w, h) {
        var a = IMG[k];
        if (!a || !has(k)) return new cc.Node();
        var k9 = PX * (a.s || 1);
        if (_S9) {
            var sp = new _S9(_path(k));
            var ins = a.ins || [0, 0, 0, 0];
            if (sp.setCapInsets) sp.setCapInsets(cc.rect(ins[0], ins[1], a.w - ins[0] - ins[2], a.h - ins[1] - ins[3]));
            sp.setContentSize(cc.size(w / k9, h / k9));
            sp.setScale(k9);
            return sp;
        }
        var fb = sprite(k);
        fb.setScaleX(w / a.w);
        fb.setScaleY(h / a.h);
        return fb;
    }

    /** Sprite kg_* keo dung w x h diem (khong 9-slice - cho anh ve dung ti le, setColor tin duoc). */
    function stretch(k, w, h) {
        var a = IMG[k], sp = sprite(k);
        if (a && !sp._kgMissing) { sp.setScaleX(w / a.w); sp.setScaleY(h / a.h); }
        return sp;
    }

    /**
     * 08/12 iOS (anh: "bo slot nen topbar, de kich sat tran"): thanh tren da ha ST (vung an toan) -> keo NEN thanh len kin
     * tran ma KHONG keo dan anh. `sp` = sprite thanh da dat (anh nguyen, khong atlas). Go tren cua anh (hang [rTop, r0))
     * dat lai sat tran `yTop`; khe giua go va than thanh LAP dai than tron hang [r0, r1) cua CHINH anh, lat doc xen ke
     * (noi guong lien mep, giu ti le, moi tam chom 1 hang len tam sau cho khong ho chi). Them vao cung cha, cung z, sau
     * `sp` -> ve tren than cu. Chu / nut (z cao hon) van tren. Chi goi khi ST > 0.
     */
    function capUp(sp, rTop, r0, r1, yTop) {
        var host = sp && sp.getParent(), tex = sp && !sp._kgMissing && sp.getTexture ? sp.getTexture() : null;
        if (!host || !tex) return false;
        var cs = sp.getContentSize(), sx = sp.getScaleX(), sy = sp.getScaleY() || 1;
        var ap = sp.getAnchorPoint(), x = sp.getPositionX(), z = sp.getLocalZOrder();
        var y = sp.getPositionY() + (1 - ap.y) * cs.height * sy - r0 * sy;    // mep tren hang r0 (cho noi voi than)
        var yEnd = yTop - (r0 - rTop) * sy;                                  // day go tren (sat tran)
        var tile = function (ry, rh, flip, py, ay) {
            var t = new cc.Sprite(tex, cc.rect(0, ry, cs.width, rh));
            t.setFlippedY(flip);
            t.setScale(sx, sy);
            t.setAnchorPoint(ap.x, ay);
            t.setPosition(x, py);
            host.addChild(t, z);
        };
        var L = r1 - r0, i = 0, rows, n;
        while (yEnd - y > 0.01 && L > 2) {
            rows = Math.min(L - 1, (yEnd - y) / sy);
            n = Math.min(L, rows + 1);
            if (i % 2 === 0) tile(r0, n, true, y, 0);      // lat: hang r0 nam duoi (guong voi than ngay duoi)
            else tile(r1 - n, n, false, y, 0);            // xuoi: hang r1 - 1 nam duoi (guong voi tam truoc)
            y += rows * sy;
            i++;
        }
        tile(rTop, r0 - rTop, false, yTop, 1);
        return true;
    }

    /** Be ngang co thiet ke (diem) cua anh `k` (px x 1/1,8 x s); 0 neu chua khai. */
    function _dw(k) { var a = IMG[k]; return a ? a.w * PX * (a.s || 1) : 0; }

    /** Anh kg_* dat vao `parent` tai (x, y), z. */
    function put(parent, k, x, y, z) {
        var sp = img(k);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 0);
        return sp;
    }

    /**
     * Toa do mockup -> diem thiet ke. `x`, `y` = px tren ban CAT 864x1536 (goc tren-trai), tra cc.p (y len) tinh tu
     * DINH man (H = chieu cao man). Thu bam day thi tu tinh tu day (khong dung ham nay).
     */
    function at(x, y, H) { return cc.p(x / MK, (H || 889) - y / MK); }

    /**
     * Engine ve chu TTF o dung co chu (x CSF = 1) roi man phong theo khung thiet ke -> may 1080 px phong x2,16 = mo
     * (sổ nhớ chu-ttf-mo-ve-co-x-q). Ve o co x Q (Q = ti le man / diem thiet ke, 1..3) roi thu 1/Q tren tung nhan con.
     */
    function textQ() {
        var q = 1;
        try { if (cc.view && cc.view.getScaleY) q = cc.view.getScaleY(); } catch (e) { q = 1; }
        if (!(q > 1)) return 1;
        return Math.min(3, Math.ceil(q * 4) / 4);
    }

    function _font(o) {
        if (o.font === 'sans') return FONT;
        if (o.font === 'sansB') return FONT_B;
        if (o.font && o.font !== 'serif') return o.font;
        return FONT_S;
    }

    /**
     * Chu co bong do (va vien tuy chon). Tra cc.Node co .lb (chu chinh) + setString / getString / setColor /
     * setFontSize / getContentSize (theo DIEM thiet ke) / setAnchorPoint - goi nhu mot ccui.Text.
     * o: { font: 'serif' (mac dinh Merriweather Black) | 'sans' (Montserrat EB) | 'sansB' | duong dan, color, ax, ay,
     *      shadow (mac dinh true), shadowColor, shDY (mac dinh 2), outline (cc.color), outlineW }
     */
    function text(s, size, o) {
        o = o || {};
        var q = textQ();
        var fs = size * q;
        var node = new cc.Node();
        var font = _font(o);
        var col = o.color || COL.cream;
        var ax = (o.ax === undefined) ? 0.5 : o.ax, ay = (o.ay === undefined) ? 0.5 : o.ay;
        var sh = null, i, edges = [];
        var mk = function (c) {
            var t = new ccui.Text('' + s, font, fs);
            t.setAnchorPoint(ax, ay);
            t.setColor(c);
            if (q > 1) t.setScale(1 / q);
            return t;
        };
        if (o.shadow !== false) {
            sh = mk(o.shadowColor || COL.shadow);
            sh.setPosition(o.shDX || 0, -((o.shDY === undefined) ? 2 : o.shDY));
            node.addChild(sh, 0);
        }
        if (o.outline) {
            var ow = o.outlineW || 1;
            var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
            for (i = 0; i < dirs.length; i++) {
                var e = mk(o.outline);
                e.setPosition(dirs[i][0] * ow, dirs[i][1] * ow);
                node.addChild(e, 0);
                edges.push(e);
            }
        }
        var lb = mk(col);
        node.addChild(lb, 1);
        node.lb = lb;
        node.edges = edges;
        node.setString = function (v) {
            v = '' + v;
            lb.setString(v); if (sh) sh.setString(v);
            for (var k = 0; k < edges.length; k++) edges[k].setString(v);
        };
        node.getString = function () { return lb.getString(); };
        node.setColor = function (c) { lb.setColor(c); };
        node.setFontSize = function (v) {
            lb.setFontSize(v * q); if (sh) sh.setFontSize(v * q);
            for (var k = 0; k < edges.length; k++) edges[k].setFontSize(v * q);
        };
        node.getContentSize = function () {
            var c = lb.getContentSize();
            return cc.size(c.width / q, c.height / q);
        };
        node.setAnchorPoint = function (x, y) {
            if (typeof x === 'object') { y = x.y; x = x.x; }
            lb.setAnchorPoint(x, y); if (sh) sh.setAnchorPoint(x, y);
            for (var k = 0; k < edges.length; k++) edges[k].setAnchorPoint(x, y);
        };
        node._kgQ = q;
        return node;
    }

    /** Thu nho chu `t` cho vua `maxW` diem (thu CA HAI chieu - cam ep ngang). */
    function fit(t, maxW) {
        var w = t.getContentSize().width;
        if (w > maxW && w > 0) t.setScale(maxW / w);
        return t;
    }

    /** Chu dat vao `parent` tai (x, y). o nhu text() + { z, maxW }. */
    function putText(parent, s, size, x, y, o) {
        var t = text(s, size, o);
        t.setPosition(x, y);
        if (o && o.maxW) fit(t, o.maxW);
        parent.addChild(t, (o && o.z) || 3);
        return t;
    }

    /** Node da roi cay HOAC da bi huy (JSB nem 'Invalid Native Object' thay vi null - hoi isObjectValid truoc). */
    function gone(node) {
        if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(node)) return true;
        try { return !node.getParent(); } catch (e) { return true; }
    }

    /**
     * Go listener AN TOAN, MOT lan. 09/11 (anh thu may: "vao shop > click vai o ban > treo ko tat dc"; "popup you win sau
     * khi xem video x2 thi ko click dc ca 2 button new deal va lobby"): JSB go listener = engine release -> refcount 0 ->
     * HUY, proxy JS chet theo; goi `cc.eventManager.removeListener` LAN NUA voi object do = JSB_PRECONDITION2 nem
     * "Invalid Native Object" (jsb_cocos2dx_auto.cpp removeEventListener). Listener nut popup tu go khi nut da bi huy
     * (x2 bien mat sau video, o luoi shop dung lai khi doi tab) nhung VAN nam trong `_fixedLs` -> popup.close() lap qua
     * mang, nem o listener chet -> close() dung giua chung: popup khong go, cb sau close() (NEW DEAL / LOBBY / onClose)
     * khong chay - cham nao cung nem lai. Harness cu (go listener da go = im lang) khong bat duoc; harness shots_kfix.js
     * dung vong doi listener nhu JSB thi tai hien y may.
     */
    function unlisten(ls) {
        if (!ls || ls._kgOff) return;
        ls._kgOff = true;
        try { cc.eventManager.removeListener(ls); } catch (e) { cc.log('KlondikeGold: go listener loi ' + e); }
    }

    /** Bo `ls` khoi danh sach listener popup `list` (de close() khong dung lai object da chet). */
    function _dropFixed(list, ls) {
        if (!list) return;
        var i = list.indexOf(ls);
        if (i >= 0) list.splice(i, 1);
    }

    /**
     * Bat cham cho nut: `parent._fixedLs` (popup - uu tien co dinh) thi dang ky -60 va tu go khi nut da roi cay (go
     * KHOI `_fixedLs` luon - xem unlisten); khong thi listener theo cay node. Cham an -> tieng 'click' roi cb.
     */
    function touchIn(node, vis, w, h, cb, parent) {
        var rect = cc.rect(0, 0, w, h);
        var fixed = !!(parent && parent._fixedLs);
        var list = fixed ? parent._fixedLs : null;
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (fixed && gone(node)) { _dropFixed(list, ls); unlisten(ls); return false; }
                for (var p = node; p; p = p.getParent()) if (!p.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, node.convertToNodeSpace(touch.getLocation()))) return false;
                vis.setScale(0.93);
                return true;
            },
            onTouchEnded: function (touch) {
                // nut bi huy giua 2 pha (popup dong bang phim back...) -> khong cham node chet
                if (gone(node)) return;
                vis.setScale(1);
                if (cc.rectContainsPoint(rect, node.convertToNodeSpace(touch.getLocation())) && cb) cb();
            },
            onTouchCancelled: function () { if (!gone(node)) vis.setScale(1); }
        });
        if (fixed) { cc.eventManager.addListener(ls, -60); list.push(ls); }
        else cc.eventManager.addListener(ls, node);
        return ls;
    }

    // ---- nut 4 vai ----------------------------------------------------------------------------------------------------
    var KIND = { gold: 'gold', positive: 'gold', green: 'green', video: 'green', wood: 'wood', neutral: 'wood',
                 wine: 'wine', cancel: 'wine' };

    /**
     * Nut pill 4 vai (BRIEF muc 5): 'gold' (dong y / chinh - chu NAU), 'green' (xem video, chu kem), 'wood' (trung tinh,
     * chu kem), 'wine' (huy, chu kem). Bi danh: positive / video / neutral / cancel. Rong `w`, cao o.h (mac dinh 54).
     * o: { h, size, font, color, icon (khoa anh dat TRAI), iconW (diem, mac dinh 0,62 h), iconX (tam icon tu mep trai),
     *      tx / ty (lech chu), maxW, z, sound (false = khong 'click') }
     * Tra node (neo giua) co .lb / .vis / .icon / setLabel / setEnabled (tat = toi ~45 %, khong goi cb) / isEnabled.
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        kind = KIND[kind] || 'wood';
        var h = o.h || 54;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        var vis = new cc.Node();
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var face = slice9('kg_ui_btn_' + kind, w, h);
        vis.addChild(face, 0);
        var ic = null, left = 0;
        if (o.icon && has(o.icon)) {
            ic = img(o.icon);
            var iw = o.iconW || h * 0.62, a = IMG[o.icon];
            ic.setScale(iw / a.w);
            var ix = (o.iconX === undefined) ? (16 + iw / 2) : o.iconX;
            ic.setPosition(-w / 2 + ix, 0);
            vis.addChild(ic, 2);
            left = ix + iw / 2;
        }
        var dark = (kind === 'gold');
        var t = text(label, o.size || Math.round(h * 0.42), {
            font: o.font, color: o.color || (dark ? COL.ink : COL.cream),
            shadow: dark ? false : undefined, shDY: 2
        });
        var tx = (o.tx !== undefined) ? o.tx : (left ? left / 2 : 0);
        t.setPosition(tx, (o.ty === undefined) ? 1 : o.ty);
        var maxW = o.maxW || (w - 28 - left);
        fit(t, maxW);
        vis.addChild(t, 3);
        node.lb = t;
        node.vis = vis;
        node.face = face;
        node.icon = ic;
        var en = true;
        node.setLabel = function (s) { t.setString(s); t.setScale(1); fit(t, maxW); };
        node.setEnabled = function (v) {
            en = !!v;
            var c = en ? cc.color(255, 255, 255) : COL.dim;
            face.setColor(c);
            if (ic) ic.setColor(c);
            t.lb.setColor(en ? (o.color || (dark ? COL.ink : COL.cream)) : COL.dim);
        };
        node.isEnabled = function () { return en; };
        touchIn(node, vis, w, h, function () {
            if (!en) return;
            if (o.sound !== false) snd('click');
            if (cb) cb();
        }, parent);
        parent.addChild(node, o.z || 3);
        return node;
    }

    // ---- hieu ung (anh Codex nen trong suot; thieu anh thi bo qua im lang) -------------------------------------------
    function additive(sp) {
        var tx = sp.getTexture && sp.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        if (sp.setBlendFunc) sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        return sp;
    }
    var fx = {
        additive: additive,
        /** Chum tia XOAY (2 lop nguoc chieu) + nhip tho, no ra sau `delay`; `k` = co so anh goc. Tra node. */
        burst: function (parent, x, y, z, k, delay, col) {
            var node = new cc.Node();
            node.setCascadeOpacityEnabled(true);
            node.setPosition(x, y);
            parent.addChild(node, z);
            if (!has('kg_fx_rays')) return node;
            var a = additive(img('kg_fx_rays')), b = additive(img('kg_fx_rays'));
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
        /** Quang tron mem (orb) tho nhe sau mot vat - `k` lan co anh, `op` do sang. Tra sprite (null neu thieu anh). */
        glow: function (parent, x, y, z, k, op, col, pulse) {
            if (!has('kg_fx_orb')) return null;
            var g = additive(img('kg_fx_orb'));
            g.setColor(col || COL.win);
            g.setScale(g.getScale() * k);
            g.setPosition(x, y);
            g.setOpacity(0);
            parent.addChild(g, z);
            g.runAction(cc.fadeTo(0.3, op || 170));
            if (pulse) {
                var s0 = g.getScale();
                g.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, s0 * 1.08).easing(cc.easeSineInOut()),
                                                         cc.scaleTo(0.9, s0).easing(cc.easeSineInOut()))));
            }
            return g;
        },
        /** Vong song xung kich no tu (x, y) ra `k` lan anh goc. */
        shock: function (parent, x, y, z, k, delay, col) {
            if (!has('kg_fx_ring')) return;
            var r = additive(img('kg_fx_ring'));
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
        /** `n` sao lap lanh bung toa ra tu (x, y), bay xa toi `dist` diem. */
        stars: function (parent, x, y, z, n, dist, delay, k, col) {
            if (!has('kg_fx_star')) return;
            for (var i = 0; i < n; i++) {
                var sp = additive(img('kg_fx_star'));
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
        /** Sao nhay ngau nhien trong khung w x h quanh (x, y): moi `every` giay mot sao, suot `sec` giay (0 = mai). */
        twinkle: function (parent, x, y, w, h, z, every, sec, k, delay, col) {
            var host = new cc.Node();
            parent.addChild(host, z);
            if (!has('kg_fx_star')) return host;
            var one = function () {
                var sp = additive(img('kg_fx_star'));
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
            acts.push(cc.delayTime(0.5));
            acts.push(cc.removeSelf());
            host.runAction(cc.sequence(acts));
            return host;
        },
        /**
         * Vet sang THAT qua anh `key` dat tai (0, 0) cua `parent` (co anh x o.k - sổ nhớ vet-sang-nut-trong-hinh-nut):
         * dai xien `o.deg` do, rong `o.bw` diem = `o.n` hang x 7 cot MANH cua chinh anh nut (setTextureRect, additive
         * nhuom `o.col`) -> chi sang tren phan anh, khong loe ra ngoai vien. Tu go. Tra thoi gian quet.
         */
        shine: function (parent, key, z, o) {
            o = o || {};
            if (!has(key)) return 0;
            var probe = img(key), cs = probe.getContentSize();
            var TW = cs.width, TH = cs.height, s0 = probe.getScale() * (o.k || 1);
            if (!(TW > 0 && TH > 0)) return 0;
            var W = TW * s0, H = TH * s0;
            var N = o.n || 20, bw = o.bw || 34, sl = Math.tan((o.deg === undefined ? 24 : o.deg) * Math.PI / 180);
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
            var place = function (e) {
                var bx = x0 + dx * e, n = 0;
                for (var r = 0; r < N; r++) {
                    var yb = -H / 2 + r * sh, xs = bx + (r + 0.5) * sh * sl;
                    for (var qq = 0; qq < C; qq++, n++) {
                        var cp = cells[n], xl = Math.max(-W / 2, xs + (qq - C / 2) * cw), xr = Math.min(W / 2, xs + (qq + 1 - C / 2) * cw);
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
                place((1 - Math.cos(Math.PI * u)) / 2);
                if (u >= 1) {
                    done = true;
                    host.unscheduleAllCallbacks();
                    host.runAction(cc.sequence(cc.delayTime(0.02), cc.removeSelf()));
                }
            }, 0);
            return t;
        },
        /** Vang com (nugget) bung tung toe tu (x, y) roi roi theo trong luc - `n` manh. */
        nuggets: function (parent, x, y, z, n, spread, delay, k) {
            var keys = [], j;
            for (j = 0; j < 5; j++) if (has('kg_fx_nug' + j)) keys.push('kg_fx_nug' + j);
            if (!keys.length && has('kg_fx_coin')) keys.push('kg_fx_coin');
            if (!keys.length) return;
            for (var i = 0; i < n; i++) {
                var c = img(keys[i % keys.length]), s0 = c.getScale() * (k || 1) * (0.45 + Math.random() * 0.6);
                var ang = Math.PI * (0.15 + 0.7 * Math.random()), v = spread * (0.5 + Math.random() * 0.7);
                var t = 0.9 + Math.random() * 0.6;
                var ex = x + Math.cos(ang) * v * (Math.random() < 0.5 ? -1 : 1), peak = y + Math.sin(ang) * v * 0.9;
                c.setPosition(x, y);
                c.setScale(0.01);
                c.setRotation(Math.random() * 360);
                parent.addChild(c, z);
                c.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.08),
                    cc.spawn(cc.bezierTo(t, [cc.p(x + (ex - x) * 0.3, peak + 40), cc.p(ex, peak), cc.p(ex + (ex - x) * 0.15, y - spread * 1.4)]),
                             cc.sequence(cc.scaleTo(0.12, s0), cc.delayTime(t * 0.65), cc.fadeOut(t * 0.35 - 0.12)),
                             cc.rotateBy(t, (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 300))),
                    cc.removeSelf()));
            }
        },
        /** Chop sang ca man luc `delay`. */
        flash: function (parent, Wd, Hd, z, peak, delay, col) {
            var c = col || cc.color(255, 240, 200);
            var f = new cc.LayerColor(cc.color(c.r, c.g, c.b, 0), Wd, Hd);
            parent.addChild(f, z);
            f.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.05, peak || 160), cc.fadeOut(0.4), cc.removeSelf()));
        },
        /** Rung `node` quanh cho dang dung, bien do `amp` diem tat dan (~0,3 s). */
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

    /** Khoa anh dong xu (Codex kg_fx_coin, du phong dong xu CardKit). */
    function coinKey() { return has('kg_fx_coin') ? 'kg_fx_coin' : 'kg_coin_ck'; }
    /** Sprite dong xu co duong kinh `d` diem. */
    function coin(d) {
        var k = coinKey(), sp = sprite(k), a = IMG[k];
        sp.setScale(d / Math.max(a.w, a.h));
        return sp;
    }

    /**
     * Xu bay (luat 20 - "gold bay to hon va bay feeling da hon", co tieng xu): 10..20 dong xu ~46 diem BUNG ra vong
     * elip tu (fromX, fromY), nay to roi ve co, xoay lat lien tuc, lan luot bay CONG ve vi `tg` {x, y}; moi dong cham
     * vi: sao loe + `bump()` + tieng 'coin'. `onLand` goi MOT lan khi dong dau cham vi. ~0,9 s / dong.
     */
    function flyCoins(layer, fromX, fromY, count, tg, onLand, bump, z) {
        tg = tg || { x: (layer.W || cc.winSize.width) - 60, y: (layer.H || cc.winSize.height) - 30 };
        z = z || (((typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 900) + 50);
        var n = Math.max(10, Math.min(20, Math.round((count || 6) * 1.8)));
        var key = coinKey(), a = IMG[key], D = 46, k = D / Math.max(a.w, a.h), landed = false;
        var land = function () { if (!landed) { landed = true; if (onLand) onLand(); } };
        var gl = fx.glow(layer, fromX, fromY, z - 1, 2.2, 230, COL.win);
        if (gl) {
            var gs = gl.getScale();
            gl.setScale(gs * 0.2);
            gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, gs * 1.1).easing(cc.easeSineOut()), cc.fadeTo(0.22, 230)),
                                     cc.spawn(cc.scaleTo(0.35, gs * 1.4), cc.fadeOut(0.35)), cc.removeSelf()));
        }
        fx.stars(layer, fromX, fromY, z + 1, 9, 120, 0, 0.5, COL.win);
        snd('coin');
        for (var i = 0; i < n; i++) {
            (function (i) {
                var holder = new cc.Node();
                holder.setPosition(fromX, fromY);
                holder.setScale(0.25);
                layer.addChild(holder, z + (i % 3));
                var c = sprite(key);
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
                        if (has('kg_fx_star')) {
                            var st = additive(img('kg_fx_star'));
                            st.setColor(COL.win);
                            var s0 = st.getScale() * 0.5;
                            st.setPosition(tg.x, tg.y);
                            st.setScale(s0 * 0.3);
                            st.setRotation(Math.random() * 90);
                            layer.addChild(st, z + 3);
                            st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.12, s0), cc.rotateBy(0.3, 90),
                                                              cc.sequence(cc.delayTime(0.12), cc.fadeOut(0.18))),
                                                     cc.removeSelf()));
                        }
                    }),
                    cc.scaleTo(0.10, 0.3),
                    cc.removeSelf()));
            })(i);
        }
        // node bi go giua chung (doi man): van goi onLand mot lan
        layer.scheduleOnce(function () { land(); }, 0.30 + 0.10 + (n - 1) * 0.045 + 0.67 + 0.3);
        return 0.30 + 0.10 + (n - 1) * 0.045 + 0.67;
    }

    /** Nay node (vi / bang tien) moi lan xu cham: x1,12 roi ve co goc. */
    function bump(n) {
        if (!n || gone(n)) return;
        if (n._kgS0 === undefined) n._kgS0 = n.getScale() || 1;
        n.stopActionByTag(4711);
        n.setScale(n._kgS0);
        var a = cc.sequence(cc.scaleTo(0.07, n._kgS0 * 1.12), cc.scaleTo(0.10, n._kgS0));
        a.setTag(4711);
        n.runAction(a);
    }

    /** So co dau phay hang nghin (12,450). */
    function commas(v) {
        var s = '' + Math.abs(v | 0), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return ((v | 0) < 0 ? '-' : '') + s + out;
    }

    /**
     * So DEM LEN tren nhan `lb` (text() / ccui.Text) tu `from` toi `to` trong `dur` giay, `fmt(v)` ra chuoi (mac dinh
     * so tron). Xong thi nay pop x1,2. Chay bang action tren chinh nhan. `onStep` (tuy chon) goi moi nhip.
     */
    function countUp(lb, from, to, dur, fmt, delay, onStep) {
        fmt = fmt || function (v) { return '' + v; };
        var steps = Math.max(1, Math.min(30, Math.round((dur || 0.6) / 0.03))), i = 0;
        lb.setString(fmt(from));
        var s0 = lb.getScale ? lb.getScale() : 1;
        lb.runAction(cc.sequence(cc.delayTime(delay || 0),
            cc.repeat(cc.sequence(cc.callFunc(function () {
                i++;
                var v = Math.round(from + (to - from) * Math.min(1, i / steps));
                lb.setString(fmt(v));
                if (onStep) onStep(v);
            }), cc.delayTime((dur || 0.6) / steps)), steps),
            cc.callFunc(function () { lb.setString(fmt(to)); }),
            cc.scaleTo(0.08, s0 * 1.2), cc.scaleTo(0.12, s0)));
    }

    /**
     * Hien LAN LUOT (luat 19: o / hang hien lan luot): moi node an, toi luot thi hien + nay tu 0,7 len 1 (back-out) va
     * troi len 8 diem. Khong dua vao setOpacity (Scale9 / ccui.Text khong tin duoc). Tra thoi gian xong.
     */
    function reveal(nodes, t0, dt) {
        var i;
        for (i = 0; i < nodes.length; i++) {
            (function (n, d) {
                if (!n) return;
                var s0 = n.getScale(), p = n.getPosition();
                n.setVisible(false);
                n.runAction(cc.sequence(cc.delayTime(d), cc.callFunc(function () {
                    n.setVisible(true);
                    n.setScale(s0 * 0.7);
                    n.setPosition(p.x, p.y - 8);
                }), cc.spawn(cc.scaleTo(0.26, s0).easing(cc.easeBackOut()), cc.moveTo(0.22, p).easing(cc.easeSineOut()))));
            })(nodes[i], (t0 || 0) + i * (dt || 0.09));
        }
        return (t0 || 0) + nodes.length * (dt || 0.09) + 0.26;
    }

    // ---- vi tien dung chung (top bar ban + sanh) --------------------------------------------------------------------
    /**
     * Vi "[xu] 12450" (mockup kb_table: pill toi vien vang 121,5 x 36,5 diem, dong xu ~33 diem chom mep trai, so vang
     * serif 21). Tam (x, y) trong `parent`. o: { w, h, size, z }. Tra { node, label, icon, set(n), coinPos() (toa do
     * dong xu trong `parent` - dich xu bay), bump() }.
     */
    function wallet(parent, x, y, o) {
        o = o || {};
        var w = o.w || 121.5, h = o.h || 36.5;
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        node.addChild(slice9('kg_ui_wallet', w, h), 0);
        var d = o.coin || 33;
        var ic = coin(d);
        ic.setPosition(-w / 2 + d / 2 + 1, 0);
        node.addChild(ic, 2);
        var lb = text('0', o.size || 21, { color: COL.num, shDY: 1.5 });
        lb.setPosition(-w / 2 + d + (w - d) / 2 - 2, 1);
        node.addChild(lb, 3);
        var maxW = w - d - 12;
        var out = {
            node: node, label: lb, icon: ic,
            set: function (n) { lb.setString('' + n); lb.setScale(1); fit(lb, maxW); },
            coinPos: function () { return cc.p(x + ic.x, y + ic.y); },
            bump: function () { bump(ic); }
        };
        out.set(CardProfile.coins());
        return out;
    }

    // ---- bo popup -----------------------------------------------------------------------------------------------------
    // So do (mockup kb_offer, diem): tam tieu de THAP hon mep tren than khung 11; cartouche cao 57; nut X tam cach mep
    // phai 24,6 / mep tren 29; khung co vien vang + goc vang (kg_ui_frame 9-slice).
    var POP = { titleDY: 11, titleH: 57, titleW: 286, titleSize: 30, closeDX: 24.6, closeDY: 29, closeD: 30 };
    var DIM = 150;

    /**
     * Tam tieu de (cartouche vang chu NAU | do ruou chu KEM), tam (x, y) trong `parent`. 9-slice ngang: chu dai thi
     * gian ra. o: { kind 'gold'|'wine', size, w, h, z, maxW }. Tra node co .lb / .setString.
     */
    function title(parent, s, x, y, o) {
        o = o || {};
        var wine = (o.kind === 'wine');
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || POP.titleSize, { color: wine ? COL.cream : COL.ink, shadow: wine, shDY: 2 });
        t.setPosition(0, 1);
        node.addChild(t, 1);
        var key = wine ? 'kg_ui_cart_wine' : 'kg_ui_cart_gold';
        var h = o.h || POP.titleH;
        var build = function () {
            bar.removeAllChildren(true);
            var w = Math.max(o.w || POP.titleW, t.getContentSize().width * t.getScaleX() + 2 * 46);
            bar.addChild(slice9(key, w, h), 0);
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
     * Popup Gold Rush: man toi + khung go oc cho vien vang goc vang (9-slice) THAN w x h diem, tam (W/2, o.cy | H/2 +
     * o.dy), cartouche tieu de `o.title` (o.kind 'gold' | 'wine') de len mep tren, nut X dong goc tren-phai khi co
     * `o.onClose`. Action (luat 19): man toi mo dan, khung BUNG (0,82 -> 1 back-out), cartouche roi xuong + sao lap lanh.
     * Cham: listener UU TIEN CO DINH (-50 man toi, -60 nut qua box._fixedLs); close() go het. Phim back (CardTable.backTop)
     * = o.onBack | o.onClose. Moi thu dat trong `box` (goc = tam than khung).
     * Tra { node, box, w, h, cx, cy, W, H, close, title }. o: { title, kind, titleSize, titleW, onClose, onBack, z, cy, dy,
     * dim, k (co ca khung), noFrame, noAnim }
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
                if (gone(node)) { _dropFixed(node._fixedLs, scrimL); unlisten(scrimL); return false; }
                return true;
            }
        });
        cc.eventManager.addListener(scrimL, -50);
        node._fixedLs.push(scrimL);
        var cy = (o.cy === undefined) ? H / 2 + (o.dy || 0) : o.cy;
        var box = new cc.Node();
        box.setPosition(W / 2 + (o.dx || 0), cy);
        box._fixedLs = node._fixedLs;
        node.addChild(box, 1);
        if (!o.noFrame) box.addChild(slice9('kg_ui_frame', w, h), 0);
        var p = { node: node, box: box, w: w, h: h, cx: W / 2 + (o.dx || 0), cy: cy, W: W, H: H };
        p.close = function () {
            // 09/11: chep mang + xoa TRUOC, roi go tung cai qua unlisten (listener da tu go / da chet bo qua, khong nem)
            // -> close() luon chay toi removeFromParent va cb phia sau (NEW DEAL / LOBBY / onClose) luon chay.
            var a = node._fixedLs.slice();
            node._fixedLs.length = 0;
            for (var i = 0; i < a.length; i++) unlisten(a[i]);
            if (!gone(node)) node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) {
            var ty = h / 2 - ((o.titleDY === undefined) ? POP.titleDY : o.titleDY);
            p.title = title(box, o.title, 0, ty, { kind: o.kind, size: o.titleSize, w: o.titleW, h: o.titleH, maxW: w - 60,
                                                  z: 8 });
            if (!o.noAnim) {
                p.title.setPosition(0, ty + 26);
                p.title.setScale(0.6);
                p.title.runAction(cc.sequence(cc.delayTime(0.08), cc.spawn(cc.moveTo(0.28, 0, ty).easing(cc.easeBackOut()),
                                                                           cc.scaleTo(0.28, 1).easing(cc.easeBackOut()))));
                fx.twinkle(box, 0, ty, (o.titleW || POP.titleW) + 20, POP.titleH, 9, 0.22, 1.6, 0.34, 0.35, COL.win);
            }
        }
        if (o.onClose) {
            var D = POP.closeD + 14;
            var xb = new cc.Node(), xv = new cc.Node();
            xb.setContentSize(D, D);
            xb.setAnchorPoint(0.5, 0.5);
            xv.setPosition(D / 2, D / 2);
            xb.addChild(xv);
            var xi = img('kg_ui_close');
            if (IMG.kg_ui_close) xi.setScale(POP.closeD / IMG.kg_ui_close.w * 1.0);
            xv.addChild(xi);
            xb.setPosition(w / 2 - POP.closeDX, h / 2 - POP.closeDY);
            box.addChild(xb, 9);
            touchIn(xb, xv, D, D, function () { snd('click'); p.close(); o.onClose(); }, box);
            p.closeBtn = xb;
        }
        var back = o.onBack || o.onClose;
        if (back) node._onBack = function () { p.close(); back(); };
        var bk = o.k || 1;
        if (o.noAnim) box.setScale(bk);
        else {
            box.setScale(0.82 * bk);
            box.runAction(cc.scaleTo(0.24, bk).easing(cc.easeBackOut()));
        }
        return p;
    }

    /**
     * Hinh giua popup co "action" (luat 19): quang vang tho + tia xoay mo + sao lap lanh SAU hinh, hinh nay vao (back-out)
     * roi nhun nhe mai. `key` anh kg_*; `wd` = be ngang hien (diem). Tra sprite (hoac null neu thieu anh).
     */
    function heroArt(box, key, x, y, wd, o) {
        o = o || {};
        if (!has(key)) return null;
        var col = o.col || COL.win;
        var gl = fx.glow(box, x, y, 1, (wd * 1.9) / (_dw('kg_fx_orb') || 70), o.glowOp || 150, col, true);
        if (o.rays !== false) {
            var r = fx.burst(box, x, y, 1, (wd * 1.5) / (_dw('kg_fx_rays') || 280), 0.1, col);
            r.runAction(cc.fadeTo(0.6, o.raysOp || 110));
        }
        fx.twinkle(box, x, y, wd * 1.3, wd * 0.9, 3, 0.28, 0, 0.3, 0.3, col);
        var a = IMG[key], sp = img(key), s0 = wd / a.w;
        sp.setScale(s0 * 0.4);
        sp.setPosition(x, y);
        box.addChild(sp, 2);
        sp.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.32, s0).easing(cc.easeBackOut()), cc.callFunc(function () {
            sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, s0 * 1.04).easing(cc.easeSineInOut()),
                                                      cc.scaleTo(1.1, s0).easing(cc.easeSineInOut()))));
        })));
        sp._kgGlow = gl;
        return sp;
    }

    // So do hop hoi (mockup kb_confirm, diem): than 345 x 235; hinh +41 tu tam; cau phu -16; nut +-78 / -70, 138 x 53.
    var ASK = { w: 345, h: 235, artY: 41, artW: 150, subY: -16, subSize: 20, btnY: -70, btnX: 78, btnW: 138, btnH: 53,
                btnSize: 30 };

    /**
     * Hop hoi Gold Rush (mockup kb_confirm NEW DEAL? / kb_leave LEAVE GAME?): cartouche tieu de, hinh giua co action
     * (`o.art` khoa kg_*, null = khong hinh), cau phu kem, nut YES (o.yesKind, mac dinh 'gold') trai / NO (o.noKind, mac
     * dinh 'wood') phai. Phim back = NO. o: { title, kind, sub, warn, yes, no, yesKind, noKind, art, artW, onYes, onNo,
     * w, h, dy, cy, g: { artY, subY, btnY, btnX, btnW, btnH } }. Tra p (popup) + .yes / .no.
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        var g = o.g || {};
        var w = o.w || ASK.w, h = o.h || ASK.h;
        var p = popup(layer, w, h, { title: o.title, kind: o.kind, onBack: no, onClose: o.close ? no : null,
                                     dy: o.dy, cy: o.cy, titleW: o.titleW });
        var b = p.box;
        var artY = (g.artY === undefined) ? ASK.artY : g.artY;
        if (o.art) p.art = heroArt(b, o.art, 0, artY, o.artW || ASK.artW, { col: o.artCol });
        var subY = (g.subY === undefined) ? ASK.subY : g.subY;
        if (o.sub) p.sub = putText(b, o.sub, o.subSize || ASK.subSize, 0, subY, { maxW: w - 40, shDY: 1.5 });
        if (o.warn) p.warn = putText(b, o.warn, 15, 0, subY - 22, { font: 'sansB', color: cc.color(255, 140, 120), maxW: w - 40 });
        var bw = g.btnW || ASK.btnW, bh = g.btnH || ASK.btnH, bx = g.btnX || ASK.btnX;
        var by = (g.btnY === undefined) ? ASK.btnY : g.btnY;
        var yes = button(b, o.yesKind || 'gold', o.yes || 'YES', bw, function () { p.close(); if (o.onYes) o.onYes(); },
                         { h: bh, size: ASK.btnSize, z: 6, sound: true });
        yes.setPosition(-bx, by);
        var nb = button(b, o.noKind || 'wood', o.no || 'NO', bw, function () { p.close(); no(); },
                        { h: bh, size: ASK.btnSize, z: 6 });
        nb.setPosition(bx, by);
        p.yes = yes;
        p.no = nb;
        reveal([p.sub, yes, nb], 0.16, 0.07);
        return p;
    }

    return {
        DIR: DIR,
        PX: PX,
        MK: MK,
        COL: COL,
        IMG: IMG,
        FELT: FELT,
        BACK: BACK,
        FONT: FONT,
        FONT_B: FONT_B,
        FONT_S: FONT_S,
        POP: POP,
        ASK: ASK,
        MUSIC: MUSIC,
        install: install,
        uninstall: uninstall,
        purge: purge,
        /** Dang o theme (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Dang ky them anh kg_* (ban, sanh, shop, fx...). Goi LUC NAP FILE. */
        add: function (map) { for (var k in map) IMG[k] = map[k]; _ok = {}; },
        has: has,
        hasFile: hasFile,
        feltPath: feltPath,
        backFrame: backFrame,
        music: music,
        snd: snd,
        duck: duck,
        sprite: sprite,
        img: img,
        slice9: slice9,
        stretch: stretch,
        capUp: capUp,
        dw: _dw,
        put: put,
        at: at,
        text: text,
        putText: putText,
        fit: fit,
        gone: gone,
        unlisten: unlisten,
        touchIn: touchIn,
        button: button,
        fx: fx,
        coinKey: coinKey,
        coin: coin,
        flyCoins: flyCoins,
        bump: bump,
        commas: commas,
        countUp: countUp,
        reveal: reveal,
        wallet: wallet,
        title: title,
        popup: popup,
        heroArt: heroArt,
        askBox: askBox,
        // gan boi file khac luc nap: board (KlondikeGoldBoard.js), lobby (KlondikeGoldLobby.js), shop (KlondikeGoldShop.js)
        board: null,
        lobby: null,
        shop: null
    };
})();
