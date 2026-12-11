/**
 * TriPeaks - TriPeaksJazz.js - LOI theme JAZZ AGE SKYLINE 1929 (anh 06/11/2026 chot chu de 3 "nhung npc cho sexy hon
 * 1 chut", duyet bo 15 mockup B "ok lam di, lam theo de xuat nhe").
 * Lounge san thuong Art Deco Manhattan 1929: onyx son mai den, vang champagne #D8B76A (net, so), tim #7B4FD6 chi la diem
 * nhan ~20-25 % (nut chinh, quang, streak), chu nga #F4EBD9.
 *
 * KHONG co TonkUi / TgKit trong goi TriPeaks -> file nay tu co so anh (IMG, khoa `tj_*`, { f, w, h, ins?, s?, dir? },
 * w/h = px anh, mat do x1,8 px moi diem thiet ke), sprite / slice9 / text / nut / popup / fx / xu bay - CUNG API voi
 * KlondikeGold.js (chep KY THUAT, khong chep hinh). File khac dang ky anh rieng bang TriPeaksJazz.add({...}) LUC NAP FILE,
 * va gan bo ham ghi de: TriPeaksJazz.board (TriPeaksJazzBoard.js), .map (TriPeaksJazzMap.js), .lobby
 * (TriPeaksJazzLobby.js), .shop (TriPeaksJazzShop.js).
 *
 * Do dung chung bat buoc phai doi (mat bai CardAssets.faceFrame, lung CardSkins.backImgFrame, ten + GIA 8 lung / 5 ban,
 * nen trong van CardAssets.bgSprite + CardSkins.feltSkin cua TriPeaks - ban live khoa FIXED_FELT NIGHTFALL) thi install()
 * luc vao scene (TriPeaksController.onEnter, sau CardAssets.preload) va uninstall() tra lai nguyen trang luc ra - 8 game
 * ngang + Klondike khong bi anh huong. KHONG sua CardKit/*, res/CardKit, CardSnd.js, res/CardSnd.
 *
 * Man DOC: thiet ke rong 500, cao 889 (16:9) / 1111 (20:9). Mockup crop 864x1536 = 1,728 px/diem (at()).
 * ES5 thuan (SpiderMonkey JSB): khong let/const/arrow/template, khong trung khoa object literal.
 */
var TriPeaksJazz = (function () {

    var DIR = 'res/TriPeaksJazz/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (crop 864x1536) -> diem thiet ke

    // Chu: mockup ve chu SERIF dam gan nhu moi cho (LEVEL 12, SCORE: 1250, RESTART LEVEL?, STREAK x5, BUY 1, nhan nut)
    // -> Merriweather Black (do ti le rong / cao chu hoa: LEVEL 12 mockup 5,84 - Merriweather 6,19, Montserrat 6,6) mac
    // dinh. Montserrat (ExtraBold / Bold) cho cau sans dai cua mockup (PICK ANY CARD ON THE TABLE TO CLEAR IT).
    var FONT_S = DIR + 'font/Merriweather-Black.ttf';
    var FONT = DIR + 'font/Montserrat-ExtraBold.ttf';
    var FONT_B = DIR + 'font/Montserrat-Bold.ttf';

    /** Bang mau (luat 17: moi trang thai MOT mau - chinh = tim, video = luc bao, huy / that bai = ruby, trung tinh = onyx). */
    var COL = {
        ivory: cc.color(246, 236, 217),     // chu nga tren onyx / tim (mockup do 246,236,217)
        cream: cc.color(246, 236, 217),     // bi danh (code chep tu KlondikeGold dung `cream`)
        gold: cc.color(216, 183, 106),      // vang champagne (net, vien)
        num: cc.color(247, 205, 70),        // so vang (SCORE 1250, vi 12450, x5) - mockup do 247,205,70
        ink: cc.color(22, 14, 20),          // chu onyx tren cartouche vang
        violet: cc.color(123, 79, 214),     // tim diem nhan
        lilac: cc.color(196, 168, 255),     // tim sang (quang)
        ruby: cc.color(150, 22, 40),
        emerald: cc.color(22, 112, 64),
        shadow: cc.color(8, 4, 12),         // bong chu
        win: cc.color(255, 222, 120),       // vang sang hieu ung
        warn: cc.color(255, 130, 120),
        dim: cc.color(112, 104, 118)        // nhan mau nut TAT (~45 %)
    };

    var IMG = {
        // ---- bo popup (ban/tj_popkit: Codex nen trong suot, ban/cut_tj.py) ----------------------------------------------
        tj_ui_frame: { f: 'ui/ui_frame.webp', w: 716, h: 602, ins: [83, 83, 83, 83] },
        tj_ui_cart_gold: { f: 'ui/ui_cart_gold.webp', w: 479, h: 96, ins: [51, 0, 51, 0] },
        tj_ui_cart_ruby: { f: 'ui/ui_cart_ruby.webp', w: 479, h: 97, ins: [51, 0, 51, 0] },
        tj_ui_close: { f: 'ui/ui_close.webp', w: 78, h: 81 },
        tj_ui_fan_top: { f: 'ui/ui_fan_top.webp', w: 168, h: 76 },
        tj_ui_fan_bot: { f: 'ui/ui_fan_bot.webp', w: 114, h: 51 },
        tj_ui_rule: { f: 'ui/ui_rule.webp', w: 636, h: 54 },
        // ---- nut 4 vai (ban/tj_btnkit) ---------------------------------------------------------------------------------
        tj_ui_btn_violet: { f: 'ui/ui_btn_violet.webp', w: 186, h: 83, ins: [37, 27, 37, 27] },
        tj_ui_btn_emerald: { f: 'ui/ui_btn_emerald.webp', w: 186, h: 83, ins: [36, 25, 36, 25] },
        tj_ui_btn_onyx: { f: 'ui/ui_btn_onyx.webp', w: 186, h: 83, ins: [37, 27, 37, 27] },
        tj_ui_btn_ruby: { f: 'ui/ui_btn_ruby.webp', w: 186, h: 83, ins: [35, 25, 35, 25] },
        tj_ui_video: { f: 'ui/ui_video.webp', w: 92, h: 63 },
        tj_ui_video_gold: { f: 'ui/ui_video_gold.webp', w: 92, h: 62 },
        tj_ui_badge: { f: 'ui/ui_badge.webp', w: 85, h: 54 },
        tj_ui_pill: { f: 'ui/ui_pill.webp', w: 114, h: 71, ins: [34, 0, 34, 0] },
        // ---- hinh giua popup (ban/tj_popart): la WILD / HINT / UNDO / SHUFFLE, huy hieu choi lai, cua thang may (LEAVE
        // GAME?), coc xu, sao vang / sao rong
        tj_pop_wild: { f: 'pop/pop_wild.webp', w: 186, h: 254 },
        tj_pop_hint: { f: 'pop/pop_hint.webp', w: 186, h: 257 },
        tj_pop_undo: { f: 'pop/pop_undo.webp', w: 186, h: 259 },
        tj_pop_shuffle: { f: 'pop/pop_shuffle.webp', w: 186, h: 260 },
        tj_pop_restart: { f: 'pop/pop_restart.webp', w: 150, h: 155 },
        tj_pop_door: { f: 'pop/pop_door.webp', w: 472, h: 356 },
        tj_pop_coins: { f: 'pop/pop_coins.webp', w: 150, h: 110 },
        tj_pop_star: { f: 'pop/pop_star.webp', w: 150, h: 147 },
        tj_pop_star0: { f: 'pop/pop_star0.webp', w: 150, h: 143 },
        // ---- du phong: dong xu CardKit (khi chua co xu Codex tj_fx_coin) -----------------------------------------------
        tj_coin_ck: { f: 'coin.png', w: 48, h: 48, dir: 'res/CardKit/' },
        // ---- hieu ung + chu nghe thuat (agent ART - ASSETS_ART.md; thieu file thi fx.* tu bo qua) -------------------------
        tj_fx_coin: { f: 'fx/coin.webp', w: 88, h: 89 },
        tj_fx_coin50: { f: 'fx/coin50.webp', w: 88, h: 89 },
        tj_fx_coin75: { f: 'fx/coin75.webp', w: 88, h: 89 },
        tj_fx_coin90: { f: 'fx/coin90.webp', w: 88, h: 89 },
        tj_fx_star: { f: 'fx/star.webp', w: 126, h: 129 },
        tj_fx_star2: { f: 'fx/star2.webp', w: 86, h: 84 },
        tj_fx_orb: { f: 'fx/orb.webp', w: 206, h: 201 },
        tj_fx_ring: { f: 'fx/ring.webp', w: 366, h: 366 },
        tj_fx_rays: { f: 'fx/rays.webp', w: 390, h: 406, s: 2 },
        tj_fx_beam: { f: 'fx/beam.webp', w: 229, h: 606 },          // den pha / cot sang (dinh thap, khoanh khac thang)
        tj_fx_flare: { f: 'fx/flare.webp', w: 306, h: 300 },
        tj_fx_glitter: { f: 'fx/glitter.webp', w: 222, h: 150 },
        tj_fx_firework: { f: 'fx/firework.webp', w: 306, h: 290 },  // phao hoa vang (no)
        tj_fx_firework2: { f: 'fx/firework2.webp', w: 306, h: 284 }, // phao hoa tim
        tj_fx_bubble: { f: 'fx/bubble.webp', w: 46, h: 48 },        // bot champagne
        tj_fx_conf0: { f: 'fx/conf0.webp', w: 31, h: 50 },          // hoa giay (8 manh)
        tj_fx_conf1: { f: 'fx/conf1.webp', w: 35, h: 50 },
        tj_fx_conf2: { f: 'fx/conf2.webp', w: 34, h: 50 },
        tj_fx_conf3: { f: 'fx/conf3.webp', w: 33, h: 50 },
        tj_fx_conf4: { f: 'fx/conf4.webp', w: 49, h: 50 },
        tj_fx_conf5: { f: 'fx/conf5.webp', w: 49, h: 50 },
        tj_fx_conf6: { f: 'fx/conf6.webp', w: 48, h: 50 },
        tj_fx_conf7: { f: 'fx/conf7.webp', w: 50, h: 50 },
        tj_word_logo: { f: 'word/logo.webp', w: 533, h: 292 },
        tj_word_clear: { f: 'word/clear.webp', w: 798, h: 146 },   // chu LEVEL CLEAR! (khoanh khac don 3 dinh)
        tj_word_clearorn: { f: 'word/clear_orn.webp', w: 564, h: 66 },   // vach hoa tiet duoi LEVEL CLEAR!
        tj_word_peak: { f: 'word/peak.webp', w: 371, h: 62 },            // chu PEAK +500 (khoanh khac don dinh)
        tj_fx_beam_v: { f: 'fx/beam_v.webp', w: 251, h: 606 },          // den pha tim-trang (khoanh khac thang)
        tj_fx_star5: { f: 'fx/star5.webp', w: 136, h: 130 },
        tj_fx_bubbles: { f: 'fx/bubbles.webp', w: 186, h: 173 },
        tj_fx_cardglow: { f: 'fx/cardglow.webp', w: 211, h: 271 },      // quang vien la: con CardSprite tai (72,101) scale 1
        // ---- mat ban: KHUNG Art Deco (lop rieng tren ni, 9-slice DOC) + skyline roi (ASSETS_ART muc 2) ------------------
        tj_felt_rim_gold: { f: 'felt/rim_gold.webp', w: 900, h: 376, ins: [300, 242, 300, 110] },
        tj_felt_rim_silver: { f: 'felt/rim_silver.webp', w: 900, h: 376, ins: [300, 242, 300, 110] },
        tj_felt_sky: { f: 'felt/skyline.webp', w: 488, h: 185 }
    };

    /**
     * Ban (CardSkins.FELTS, GIU id - do da mua theo id) -> 5 ban Jazz Age (BRIEF muc 6). `f` = anh nen trong van (agent
     * ART, felt/), ten hien thi; gia o TriPeaksDefs.SKIN_PRICE.
     */
    var FELT = {
        casino: { name: 'NIGHTFALL', f: 'felt/nightfall.webp' },
        green: { name: 'CHAMPAGNE ROOM', f: 'felt/champagne.webp' },
        garden: { name: 'EMERALD CLUB', f: 'felt/emerald.webp' },
        carpet: { name: 'RUBY LOUNGE', f: 'felt/ruby.webp' },
        ocean: { name: 'MIDNIGHT BLUE', f: 'felt/midnight.webp' }
    };
    /** Lung (CardSkins.BACKS, giu id) -> 8 lung Jazz Age. `f` = anh rieng (deck/) khi atlas khong co khung tj_back_<id>. */
    var BACK = {
        red: { name: 'CLASSIC', f: 'deck/back_classic.webp' },
        dots: { name: 'CHAMPAGNE', f: 'deck/back_champagne.webp' },
        xmas: { name: 'PEARL', f: 'deck/back_pearl.webp' },
        unicorn: { name: 'SAXOPHONE', f: 'deck/back_saxophone.webp' },
        shield: { name: 'PEACOCK FAN', f: 'deck/back_peacock.webp' },
        cake: { name: 'SPIRE', f: 'deck/back_spire.webp' },
        paw: { name: 'RUBY DECO', f: 'deck/back_ruby.webp' },
        diamond: { name: 'MOONLIGHT', f: 'deck/back_moonlight.webp' }
    };
    // Atlas mat bai rieng (agent ART): khung ten 'tj_<ma>' (tj_AS, tj_TD...) + 'tj_back_<id>' tuy chon. Ten khung PHAI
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
     * Anh doi qua CDN ma GIU TEN khong an trong cung phien app (TextureCache giu texture cu theo duong dan - so nho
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
        } catch (e) { cc.log('TriPeaksJazz: go cache anh loi ' + e); }
    }

    // ---- am thanh (CardSnd chung: deal shuffle flip toss pick meld coin click tick win lose fanfare) --------------------
    /**
     * Nhac nen rieng sanh / ban (ZPS 09/11, anh "Ok lam di"; nguon scratch-mh/card-audio, card_sound2.py muc TriPeaksJazz):
     * sanh hot jazz Charleston 116 BPM vong 36 o = 74,48 s, ban foxtrot 92 BPM vong 30 o = 78,26 s; file = vong + 1,5 s duoi.
     * `loop` = do dai vong (giay, so mau / 32000). Thieu file thi IM.
     */
    var MUSIC = {
        lobby: { path: DIR + 'snd/m_lobby.ogg', loop: 2383328 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', loop: 2504343 / 32000, vol: 0.4 }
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
        var t = (typeof TriPeaksDefs !== 'undefined' && TriPeaksDefs.SKIN_PRICE) ? TriPeaksDefs.SKIN_PRICE[kind] : null;
        return (t && t[id] !== undefined) ? t[id] : null;
    }

    var _backFrames = {};
    /** SpriteFrame lung `id`: khung 'tj_back_<id>' trong atlas, hoac anh rieng BACK[id].f; null = khong co. */
    function backFrame(id) {
        var f = cc.spriteFrameCache.getSpriteFrame('tj_back_' + id);
        if (f) return f;
        var b = BACK[id];
        if (!b || !hasFile(b.f)) return null;
        if (_backFrames[id]) return _backFrames[id];
        var tex = cc.textureCache.addImage(DIR + b.f);
        if (!tex) return null;
        f = new cc.SpriteFrame(tex, cc.rect(0, 0, tex.width, tex.height));
        // JSB: SpriteFrame chi song nho cache - cat vao spriteFrameCache (cung ly do CardSkins.backImgFrame)
        cc.spriteFrameCache.addSpriteFrame(f, 'tj_backf_' + id);
        f = cc.spriteFrameCache.getSpriteFrame('tj_backf_' + id) || f;
        _backFrames[id] = f;
        return f;
    }

    /** Duong dan anh nen ban `id` (felt/...), null neu chua co file. */
    function feltPath(id) {
        var v = FELT[id];
        return (v && hasFile(v.f)) ? DIR + v.f : null;
    }

    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : ((typeof cc.Scale9Sprite !== 'undefined') ? cc.Scale9Sprite : null);

    /**
     * Nen ban `id` phu kin `w x h` diem. ART giao ni 900x2000 DUC, KHONG khung (ASSETS_ART muc 2): thu theo BE NGANG va
     * NEO DINH (skyline NIGHTFALL nuong san o tam 172,5 diem tu dinh luon nam ngay duoi mep tren khung ban); kho 889 cat
     * phan DUOI (chi la ni tron). Anh ngan hon man (khong xay ra voi 2000 px) thi phong them theo chieu cao. Khung Art
     * Deco la LOP RIENG (tj_felt_rim_gold / _silver, ban dat - hang 4 nut doi theo banner). Tra node NEO GIUA dat san tai
     * (w/2, h/2) (noi goi chi addChild); null neu chua co anh.
     */
    function feltSprite(id, w, h) {
        var p = feltPath(id);
        if (!p) return null;
        var sp = new cc.Sprite(p);
        var sz = sp.getContentSize();
        if (!sz.width || !sz.height) return null;
        var k = Math.max(w / sz.width, h / sz.height);
        var host = new cc.Node();
        host.setContentSize(w, h);
        host.setAnchorPoint(0.5, 0.5);
        host.setPosition(w / 2, h / 2);
        sp.setAnchorPoint(0.5, 1);
        sp.setPosition(w / 2, h);
        sp.setScale(k);
        host.addChild(sp);
        return host;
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
            feltSkin: CardSkins.feltSkin,
            srcW: CardAssets.SRC_W,
            srcH: CardAssets.SRC_H,
            felts: [],
            backs: []
        };
        // mat bai rieng (atlas tj_<ma>) - khung PHAI cung co 144x202 nhu CardKit; khac co thi doi SRC_W/H theo atlas
        var deck = hasFile(DECK_PLIST) && hasFile(DECK_TEX);
        if (deck) {
            cc.spriteFrameCache.addSpriteFrames(DIR + DECK_PLIST, DIR + DECK_TEX);
            var f0 = cc.spriteFrameCache.getSpriteFrame('tj_AS');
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
                    var f = cc.spriteFrameCache.getSpriteFrame('tj_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
        }
        CardSkins.backImgFrame = function (sk) {
            sk = sk || CardSkins.back();
            return backFrame(sk.id) || _saved.backImgFrame.call(CardSkins, sk);
        };
        // TriPeaks ban live khoa FIXED_FELT NIGHTFALL (khong doc tu do). Theme: ban DANG CHON trong shop (BRIEF muc 6) -
        // giu bo mau nut / panel NIGHTFALL (CardShop / CardTable doc), doi id / ten / bg theo ban dang chon.
        var _fsCache = {};
        CardSkins.feltSkin = function () {
            var base = _saved.feltSkin.call(CardSkins);
            if (CardProfile.cur() !== 'tripeaks') return base;
            var id = CardSkins.selected('felt'), sel = null, j;
            for (j = 0; j < CardSkins.FELTS.length; j++) if (CardSkins.FELTS[j].id === id) sel = CardSkins.FELTS[j];
            if (!sel) return base;
            var c = _fsCache[id];
            if (!c) {
                c = {};
                for (var q in base) c[q] = base[q];
                _fsCache[id] = c;
            }
            c.id = sel.id;
            c.name = sel.name;
            c.price = sel.price;
            c.bg = feltPath(sel.id) || base.bg;
            return c;
        };
        // nen theo ban dang chon (ban choi / bang xem truoc dung bgSprite): TriPeaks -> anh ban Jazz Age (sanh tu ghi de
        // nen rieng cua no trong TriPeaksJazzLobby.js)
        CardAssets.bgSprite = function (w, h, game) {
            var g = game || CardProfile.cur();
            var s = (g === 'tripeaks') ? feltSprite(CardSkins.selected('felt'), w, h) : null;
            return s || _saved.bgSprite.call(CardAssets, w, h, game);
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
        CardSkins.feltSkin = _saved.feltSkin;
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
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi TriPeaks: tat nhac ngay
    }

    // ---- ve co ban ----------------------------------------------------------------------------------------------------

    /** cc.Sprite nguyen co anh (px). Thieu khoa / file -> sprite RONG (khong null), co co `_tjMissing`. */
    function sprite(k) {
        if (!has(k)) { var e = new cc.Sprite(); e._tjMissing = true; return e; }
        return new cc.Sprite(_path(k));
    }

    /** Sprite anh tj_* o co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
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

    /** Sprite tj_* keo dung w x h diem (khong 9-slice - cho anh ve dung ti le, setColor tin duoc). */
    function stretch(k, w, h) {
        var a = IMG[k], sp = sprite(k);
        if (a && !sp._tjMissing) { sp.setScaleX(w / a.w); sp.setScaleY(h / a.h); }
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
        var host = sp && sp.getParent(), tex = sp && !sp._tjMissing && sp.getTexture ? sp.getTexture() : null;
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
    /** Chieu cao co thiet ke (diem) cua anh `k`. */
    function _dh(k) { var a = IMG[k]; return a ? a.h * PX * (a.s || 1) : 0; }

    /** Sprite anh `k` co BE NGANG hien `w` diem (giu ti le). */
    function imgW(k, w) {
        var sp = sprite(k), a = IMG[k];
        if (a) sp.setScale(w / a.w);
        return sp;
    }

    /** Anh tj_* dat vao `parent` tai (x, y), z. */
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
     * (so nho chu-ttf-mo-ve-co-x-q). Ve o co x Q (Q = ti le man / diem thiet ke, 1..3) roi thu 1/Q tren tung nhan con.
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
     *      shadow (mac dinh true), shadowColor, shDX, shDY (mac dinh 2), outline (cc.color), outlineW }
     */
    function text(s, size, o) {
        o = o || {};
        var q = textQ();
        var fs = size * q;
        var node = new cc.Node();
        var font = _font(o);
        var col = o.color || COL.ivory;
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
        node._tjQ = q;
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
        if (!node) return true;
        if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(node)) return true;
        try { return !node.getParent(); } catch (e) { return true; }
    }

    /**
     * Go listener AN TOAN, MOT lan (09/11, anh: "Trepeaks van bi loi bam chon xem vai tables trong shop la ko tat dc gui" -
     * cung goc Klondike 87faa9a5): JSB go listener = engine HUY no; goi `cc.eventManager.removeListener` LAN NUA voi object
     * do nem "Invalid Native Object". Nut popup tu go khi nut da huy (o luoi shop dung lai khi doi mon / doi tab) nhung VAN
     * nam trong `_fixedLs` -> popup.close() nem o listener chet -> dung giua: popup khong go, X / back chet.
     */
    function unlisten(ls) {
        if (!ls || ls._tjOff) return;
        ls._tjOff = true;
        try { cc.eventManager.removeListener(ls); } catch (e) { cc.log('TriPeaksJazz: go listener loi ' + e); }
    }

    /** Bo `ls` khoi danh sach listener popup `list` (de close() khong dung lai object da chet). */
    function _dropFixed(list, ls) {
        if (!list) return;
        var i = list.indexOf(ls);
        if (i >= 0) list.splice(i, 1);
    }

    /**
     * Bat cham cho nut: `parent._fixedLs` (popup - uu tien co dinh) thi dang ky -60 va tu go khi nut da roi cay (go KHOI
     * `_fixedLs` luon - xem unlisten); khong thi listener theo cay node. Cham an -> cb (nut tu phat 'click').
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
    // Vai (BRIEF muc 5): POSITIVE tim vien vang (STAY, BUY 1, NEXT, NO cua LEAVE) · VIDEO luc bao + icon video · NEUTRAL
    // onyx vien vang (RESTART, LATER, MAP, RETRY) · CANCEL ruby (GIVE UP, YES cua LEAVE). Bi danh cua KlondikeGold
    // (gold/green/wood/wine) de code chep sang van chay.
    var KIND = { violet: 'violet', positive: 'violet', gold: 'violet',
                 emerald: 'emerald', video: 'emerald', green: 'emerald',
                 onyx: 'onyx', neutral: 'onyx', wood: 'onyx',
                 ruby: 'ruby', cancel: 'ruby', wine: 'ruby' };

    /**
     * Nut 4 vai, chu NGA serif (mockup). Rong `w`, cao o.h (mac dinh 54).
     * o: { h, size, font, color, icon (khoa anh dat TRAI), iconW (diem, mac dinh 0,62 h), iconX (tam icon tu mep trai),
     *      tx / ty (lech chu), maxW, z, sound (false = khong 'click') }
     * Tra node (neo giua) co .lb / .vis / .face / .icon / setLabel / setEnabled (tat = toi ~45 %, khong goi cb) / isEnabled.
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        kind = KIND[kind] || 'onyx';
        var h = o.h || 54;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        var vis = new cc.Node();
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var face = slice9('tj_ui_btn_' + kind, w, h);
        vis.addChild(face, 0);
        var ic = null, left = 0;
        if (o.icon && has(o.icon)) {
            ic = img(o.icon);
            var iw = o.iconW || h * 0.62, a = IMG[o.icon];
            ic.setScale(iw / a.w);
            var ix = (o.iconX === undefined) ? (18 + iw / 2) : o.iconX;
            ic.setPosition(-w / 2 + ix, 0);
            vis.addChild(ic, 2);
            left = ix + iw / 2;
        }
        var col = o.color || COL.ivory;
        var t = text(label, o.size || Math.round(h * 0.44), { font: o.font, color: col, shDY: 2 });
        var tx = (o.tx !== undefined) ? o.tx : (left ? left / 2 : 0);
        t.setPosition(tx, (o.ty === undefined) ? 1 : o.ty);
        var maxW = o.maxW || (w - 30 - left);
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
            t.lb.setColor(en ? col : COL.dim);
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

    var _confKeys = null;
    function confKeys() {
        if (_confKeys === null || !_confKeys.length) {
            _confKeys = [];
            for (var j = 0; j < 8; j++) if (has('tj_fx_conf' + j)) _confKeys.push('tj_fx_conf' + j);
        }
        return _confKeys;
    }

    var fx = {
        additive: additive,
        /** Chum tia XOAY (2 lop nguoc chieu) + nhip tho, no ra sau `delay`; `k` = co so anh goc. Tra node. */
        burst: function (parent, x, y, z, k, delay, col) {
            var node = new cc.Node();
            node.setCascadeOpacityEnabled(true);
            node.setPosition(x, y);
            parent.addChild(node, z);
            if (!has('tj_fx_rays')) return node;
            var a = additive(img('tj_fx_rays')), b = additive(img('tj_fx_rays'));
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
            if (!has('tj_fx_orb')) return null;
            var g = additive(img('tj_fx_orb'));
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
            if (!has('tj_fx_ring')) return;
            var r = additive(img('tj_fx_ring'));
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
            if (!has('tj_fx_star')) return;
            for (var i = 0; i < n; i++) {
                var sp = additive(img('tj_fx_star'));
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
            if (!has('tj_fx_star')) return host;
            var one = function () {
                var sp = additive(img('tj_fx_star'));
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
         * Vet sang THAT qua anh `key` dat tai (0, 0) cua `parent` (co anh x o.k - so nho vet-sang-nut-trong-hinh-nut):
         * dai xien `o.deg` do, rong `o.bw` diem = `o.n` hang x 7 cot MANH cua chinh anh (setTextureRect, additive nhuom
         * `o.col`) -> chi sang tren phan anh, khong loe ra ngoai vien. Tu go. Tra thoi gian quet.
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
        },
        /** Mot manh hoa giay (Codex tj_fx_conf0..7) roi tu tren `H` xuong qua day: lac ngang, xoay, lat ngang. */
        conf: function (parent, W, H) {
            var ks = confKeys();
            if (!ks.length) return;
            var holder = new cc.Node(), sp = img(ks[Math.floor(Math.random() * ks.length)]);
            var s0 = sp.getScale() * (0.7 + Math.random() * 0.55);
            sp.setScale(s0);
            holder.addChild(sp);
            var x0 = 10 + Math.random() * (W - 20), y0 = H + 30, t = 2.6 + Math.random() * 1.5;
            var sw = (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 46);
            holder.setPosition(x0, y0);
            holder.setRotation(Math.random() * 360);
            parent.addChild(holder);
            holder.runAction(cc.sequence(cc.spawn(
                cc.bezierTo(t, [cc.p(x0 + sw, y0 - H * 0.35), cc.p(x0 - sw, y0 - H * 0.7), cc.p(x0 + sw * 0.4, -40)]),
                cc.rotateBy(t, (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 280))), cc.removeSelf()));
            // lat ngang (RepeatForever o NGOAI cung - bay JSB)
            var ph = 0.16 + Math.random() * 0.2;
            sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, s0 * 0.12, s0).easing(cc.easeSineInOut()),
                                                      cc.scaleTo(ph, s0, s0).easing(cc.easeSineInOut()))));
        },
        /** Hoa giay BUNG tu (x, y) toa len roi roi (cho khoanh khac don dinh): `n` manh, toa `spread` diem. */
        confBurst: function (parent, x, y, z, n, spread, delay) {
            var ks = confKeys();
            if (!ks.length) return;
            for (var i = 0; i < n; i++) {
                var holder = new cc.Node(), sp = img(ks[i % ks.length]);
                var s0 = sp.getScale() * (0.55 + Math.random() * 0.5);
                sp.setScale(s0);
                holder.addChild(sp);
                var ang = Math.PI * (0.2 + 0.6 * Math.random()), v = spread * (0.5 + Math.random() * 0.7);
                var ex = x + Math.cos(ang) * v * (Math.random() < 0.5 ? -1.2 : 1.2), peak = y + Math.sin(ang) * v;
                var t = 1.3 + Math.random() * 0.7;
                holder.setPosition(x, y);
                holder.setScale(0.2);
                holder.setRotation(Math.random() * 360);
                parent.addChild(holder, z);
                holder.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.1), cc.spawn(
                    cc.bezierTo(t, [cc.p(x + (ex - x) * 0.4, peak + 30), cc.p(ex, peak), cc.p(ex + (ex - x) * 0.2, y - spread)]),
                    cc.sequence(cc.scaleTo(0.15, 1), cc.delayTime(t * 0.6), cc.fadeOut(t * 0.4 - 0.15)),
                    cc.rotateBy(t, (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 300))), cc.removeSelf()));
                var ph = 0.14 + Math.random() * 0.16;
                sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, s0 * 0.12, s0).easing(cc.easeSineInOut()),
                                                          cc.scaleTo(ph, s0, s0).easing(cc.easeSineInOut()))));
            }
        },
        /** Bot champagne (tj_fx_bubble) noi len tu (x, y) trong dai rong `w`: `n` bot, lac nhe, mo dan. */
        bubbles: function (parent, x, y, w, z, n, rise, delay) {
            if (!has('tj_fx_bubble')) return;
            for (var i = 0; i < n; i++) {
                var b = additive(img('tj_fx_bubble'));
                var s0 = b.getScale() * (0.35 + Math.random() * 0.75);
                var bx = x + (Math.random() - 0.5) * w, t = 1.2 + Math.random() * 1.2;
                b.setPosition(bx, y);
                b.setScale(0.01);
                b.setOpacity(220);
                parent.addChild(b, z);
                b.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.8), cc.spawn(
                    cc.bezierTo(t, [cc.p(bx + 14, y + rise * 0.3), cc.p(bx - 14, y + rise * 0.65), cc.p(bx + 6, y + rise)]),
                    cc.scaleTo(0.25, s0), cc.sequence(cc.delayTime(t * 0.6), cc.fadeOut(t * 0.4))), cc.removeSelf()));
            }
        },
        /**
         * Phao hoa (tj_fx_firework / tj_fx_firework2) no tai (x, y): bung tu 0,2 len `k`, sang roi mo, kem sao toe.
         * Thieu anh thi dung sao + quang thay (van co nhip no).
         */
        firework: function (parent, x, y, z, k, delay, alt) {
            var key = alt ? 'tj_fx_firework2' : 'tj_fx_firework';
            var host = new cc.Node();
            host.setPosition(x, y);
            parent.addChild(host, z);
            host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
                if (has(key)) {
                    var f = additive(img(key)), s0 = f.getScale() * (k || 1);
                    f.setScale(s0 * 0.2);
                    f.setRotation(Math.random() * 360);
                    host.addChild(f, 1);
                    f.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.5, s0).easing(cc.easeExponentialOut()), cc.rotateBy(1.2, 20),
                                                     cc.sequence(cc.delayTime(0.55), cc.fadeOut(0.65))), cc.removeSelf()));
                } else {
                    fx.glow(host, 0, 0, 0, 0.9 * (k || 1), 220, alt ? COL.lilac : COL.win, false);
                }
                fx.stars(host, 0, 0, 2, 7, 70 * (k || 1), 0, 0.4, alt ? COL.lilac : COL.win);
            }), cc.delayTime(1.4), cc.removeSelf()));
            return host;
        }
    };

    /**
     * Goi `fn(host, W, H)` moi `every` giay trong `sec` giay (sau `delay`); `sec` 0 = mai mai. Tra node chu (z trong
     * parent) - go node la dung.
     */
    function spawner(parent, z, fn, W, H, every, sec, delay) {
        var host = new cc.Node();
        parent.addChild(host, z);
        var one = function () { fn(host, W, H); };
        if (!sec) {
            host.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
                host.runAction(cc.repeatForever(cc.sequence(cc.callFunc(one), cc.delayTime(every))));
            })));
            return host;
        }
        var acts = [cc.delayTime(delay || 0)], n = Math.max(1, Math.round(sec / every)), i;
        for (i = 0; i < n; i++) { acts.push(cc.callFunc(one)); acts.push(cc.delayTime(every)); }
        host.runAction(cc.sequence(acts));
        return host;
    }

    /** Khoa anh dong xu (Codex tj_fx_coin, du phong dong xu CardKit). */
    function coinKey() { return has('tj_fx_coin') ? 'tj_fx_coin' : 'tj_coin_ck'; }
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
                        if (has('tj_fx_star')) {
                            var st = additive(img('tj_fx_star'));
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
        if (n._tjS0 === undefined) n._tjS0 = n.getScale() || 1;
        n.stopActionByTag(4711);
        n.setScale(n._tjS0);
        var a = cc.sequence(cc.scaleTo(0.07, n._tjS0 * 1.12), cc.scaleTo(0.10, n._tjS0));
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

    // ---- vi tien dung chung (thanh tren ban + sanh) ------------------------------------------------------------------
    /**
     * Vi "[xu] 12450" (mockup tb_table: KHONG co pill - dong xu ~26 diem + so vang serif tren thanh onyx; tb_lobby: pill
     * onyx vien vang). Tam (x, y) trong `parent`. o: { w, h, size, coin, pill (true = ve pill tj_ui_pill phia sau),
     * z }. Tra { node, label, icon, set(n), coinPos() (toa do dong xu trong `parent` - dich xu bay), bump() }.
     */
    function wallet(parent, x, y, o) {
        o = o || {};
        var w = o.w || 121.5, h = o.h || 36.5;
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        if (o.pill) node.addChild(slice9('tj_ui_pill', w, h), 0);
        var d = o.coin || 26;
        var ic = coin(d);
        ic.setPosition(-w / 2 + d / 2 + (o.pill ? 4 : 0), 0);
        node.addChild(ic, 2);
        var lb = text('0', o.size || 21, { color: COL.num, shDY: 1.5 });
        lb.setPosition(-w / 2 + d + (o.pill ? 4 : 0) + (w - d - (o.pill ? 4 : 0)) / 2 - 1, 1);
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
    // So do (mockup tb_restart / tb_offer, diem): tam tieu de THAP hon mep tren than khung `titleDY`; cartouche cao
    // `titleH`; quat vang tren dinh cartouche, quat nho giua mep duoi; nut X tam cach mep phai / mep tren (closeDX/DY).
    var POP = { titleDY: 6, titleH: 50, titleW: 290, titleSize: 27, closeDX: 3, closeDY: 4, closeD: 30,
                fanTopW: 82, fanTopDY: 22, fanBotW: 54, fanBotDY: 2 };
    var DIM = 150;

    /**
     * Tam tieu de (cartouche vang chu ONYX | ruby chu NGA), tam (x, y) trong `parent`. 9-slice ngang: chu dai thi gian
     * ra. o: { kind 'gold'|'ruby' (bi danh 'wine'), size, w, h, z, maxW }. Tra node co .lb / .setString.
     */
    function title(parent, s, x, y, o) {
        o = o || {};
        var ruby = (o.kind === 'ruby' || o.kind === 'wine');
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || POP.titleSize, { color: ruby ? COL.ivory : COL.ink, shadow: ruby, shDY: 2 });
        t.setPosition(0, 1);
        node.addChild(t, 1);
        var key = ruby ? 'tj_ui_cart_ruby' : 'tj_ui_cart_gold';
        var h = o.h || POP.titleH;
        var build = function () {
            bar.removeAllChildren(true);
            var w = Math.max(o.w || POP.titleW, t.getContentSize().width * t.getScaleX() + 2 * 50);
            bar.addChild(slice9(key, w, h), 0);
            node._w = w;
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
     * Popup Jazz Age: man toi + khung onyx son mai vien vang doi goc bac thang (9-slice) THAN w x h diem, tam (W/2, o.cy |
     * H/2 + o.dy), quat vang Art Deco giua mep tren (sau cartouche) + giua mep duoi, cartouche tieu de `o.title` (o.kind
     * 'gold' | 'ruby') de len mep tren, nut X tron onyx goc tren-phai khi co `o.onClose`. Action (luat 19): man toi mo dan,
     * khung BUNG (0,82 -> 1 back-out), cartouche roi xuong + sao lap lanh, quat mo ra.
     * Cham: listener UU TIEN CO DINH (-50 man toi, -60 nut qua box._fixedLs); close() go het. Phim back (CardTable.backTop)
     * = o.onBack | o.onClose. Moi thu dat trong `box` (goc = tam than khung).
     * Tra { node, box, w, h, cx, cy, W, H, close, title, closeBtn }. o: { title, kind, titleSize, titleW, titleH, titleDY,
     * onClose, onBack, z, cy, dy, dx, dim, k (co ca khung), noFrame, noAnim, noFans }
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
        if (!o.noFrame) {
            box.addChild(slice9('tj_ui_frame', w, h), 0);
            if (!o.noFans) {
                var fb = imgW('tj_ui_fan_bot', POP.fanBotW);
                fb.setPosition(0, -h / 2 - POP.fanBotDY);
                box.addChild(fb, 1);
            }
        }
        var p = { node: node, box: box, w: w, h: h, cx: W / 2 + (o.dx || 0), cy: cy, W: W, H: H };
        p.close = function () {
            // 09/11: chep mang + xoa TRUOC, roi go tung cai qua unlisten (listener da tu go / da chet bo qua, khong nem)
            // -> close() luon chay toi removeFromParent va cb phia sau luon chay.
            var a = node._fixedLs.slice();
            node._fixedLs.length = 0;
            for (var i = 0; i < a.length; i++) unlisten(a[i]);
            if (!gone(node)) node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) {
            var ty = h / 2 - ((o.titleDY === undefined) ? POP.titleDY : o.titleDY);
            var th = o.titleH || POP.titleH;
            if (!o.noFrame && !o.noFans) {
                // quat vang Art Deco nhu sau cartouche (mockup tb_restart / tb_offer: quat chom tren dinh tieu de)
                var ft = imgW('tj_ui_fan_top', POP.fanTopW);
                ft.setPosition(0, ty + th / 2 + POP.fanTopDY - _dh('tj_ui_fan_top') * (POP.fanTopW / (_dw('tj_ui_fan_top') || 1)) / 2);
                box.addChild(ft, 7);
                if (!o.noAnim) {
                    var fs0 = ft.getScale();
                    ft.setScale(fs0 * 0.2, fs0 * 0.05);
                    ft.runAction(cc.sequence(cc.delayTime(0.16), cc.scaleTo(0.26, fs0).easing(cc.easeBackOut())));
                }
                p.fanTop = ft;
            }
            p.title = title(box, o.title, 0, ty, { kind: o.kind, size: o.titleSize, w: o.titleW, h: th, maxW: w - 70, z: 8 });
            if (!o.noAnim) {
                p.title.setPosition(0, ty + 26);
                p.title.setScale(0.6);
                p.title.runAction(cc.sequence(cc.delayTime(0.08), cc.spawn(cc.moveTo(0.28, 0, ty).easing(cc.easeBackOut()),
                                                                           cc.scaleTo(0.28, 1).easing(cc.easeBackOut()))));
                fx.twinkle(box, 0, ty, (o.titleW || POP.titleW) + 20, th, 9, 0.22, 1.6, 0.34, 0.35, COL.win);
            }
        }
        if (o.onClose) {
            var D = POP.closeD + 14;
            var xb = new cc.Node(), xv = new cc.Node();
            xb.setContentSize(D, D);
            xb.setAnchorPoint(0.5, 0.5);
            xv.setPosition(D / 2, D / 2);
            xb.addChild(xv);
            var xi = imgW('tj_ui_close', POP.closeD);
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
     * roi nhun nhe mai. `key` anh tj_*; `wd` = be ngang hien (diem). Tra sprite (hoac null neu thieu anh).
     */
    function heroArt(box, key, x, y, wd, o) {
        o = o || {};
        if (!has(key)) return null;
        var col = o.col || COL.win;
        var gl = fx.glow(box, x, y, 1, (wd * 1.9) / (_dw('tj_fx_orb') || 70), o.glowOp || 150, col, true);
        if (o.rays !== false) {
            var r = fx.burst(box, x, y, 1, (wd * 1.5) / (_dw('tj_fx_rays') || 280), 0.1, col);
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
        sp._tjGlow = gl;
        return sp;
    }

    // So do hop hoi (mockup tb_restart, diem): than 370 x 222; hinh +38 tu tam; cau phu -14 (2 dong); nut +-88 / -66,
    // 162 x 48 (trai = huy / trung tinh, phai = chinh - mockup: RESTART onyx trai, STAY tim phai).
    var ASK = { w: 370, h: 222, artY: 38, artW: 66, subY: -14, subSize: 19, btnY: -66, btnX: 88, btnW: 162, btnH: 48,
                btnSize: 22 };

    /**
     * Hop hoi Jazz Age (mockup tb_restart RESTART LEVEL? / tb_leave LEAVE GAME?): cartouche tieu de, hinh giua co action
     * (`o.art` khoa tj_*, null = khong hinh), cau phu nga, nut YES (o.yesKind, mac dinh 'violet') TRAI / NO (o.noKind, mac
     * dinh 'onyx') PHAI. Phim back = NO. o: { title, kind, sub, warn, yes, no, yesKind, noKind, art, artW, onYes, onNo, w,
     * h, dy, cy, titleW, g: { artY, subY, btnY, btnX, btnW, btnH, btnSize, subSize } }. Tra p (popup) + .yes / .no.
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        var g = o.g || {};
        var w = o.w || ASK.w, h = o.h || ASK.h;
        var p = popup(layer, w, h, { title: o.title, kind: o.kind, onBack: no, onClose: o.close ? no : null,
                                     dy: o.dy, cy: o.cy, titleW: o.titleW });
        var b = p.box;
        var artY = (g.artY === undefined) ? ASK.artY : g.artY;
        if (o.art) p.art = heroArt(b, o.art, 0, artY, o.artW || ASK.artW, { col: o.artCol, rays: o.artRays });
        var subY = (g.subY === undefined) ? ASK.subY : g.subY;
        if (o.sub) p.sub = putText(b, o.sub, g.subSize || o.subSize || ASK.subSize, 0, subY, { maxW: w - 40, shDY: 1.5 });
        if (o.warn) p.warn = putText(b, o.warn, 15, 0, subY - 22, { font: 'sansB', color: COL.warn, maxW: w - 40 });
        var bw = g.btnW || ASK.btnW, bh = g.btnH || ASK.btnH, bx = g.btnX || ASK.btnX;
        var by = (g.btnY === undefined) ? ASK.btnY : g.btnY;
        var bs = g.btnSize || ASK.btnSize;
        var yes = button(b, o.yesKind || 'violet', o.yes || 'YES', bw, function () { p.close(); if (o.onYes) o.onYes(); },
                         { h: bh, size: bs, z: 6 });
        yes.setPosition(-bx, by);
        var nb = button(b, o.noKind || 'onyx', o.no || 'NO', bw, function () { p.close(); no(); },
                        { h: bh, size: bs, z: 6 });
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
        /** Dang ky them anh tj_* (ban, sanh, shop, fx...). Goi LUC NAP FILE. */
        add: function (map) { for (var k in map) IMG[k] = map[k]; _ok = {}; _confKeys = null; },
        has: has,
        hasFile: hasFile,
        feltPath: feltPath,
        feltSprite: feltSprite,
        backFrame: backFrame,
        music: music,
        snd: snd,
        duck: duck,
        sprite: sprite,
        img: img,
        imgW: imgW,
        slice9: slice9,
        stretch: stretch,
        capUp: capUp,
        dw: _dw,
        dh: _dh,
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
        spawner: spawner,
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
        // gan boi file khac luc nap: board (TriPeaksJazzBoard.js), map (TriPeaksJazzMap.js), lobby (TriPeaksJazzLobby.js),
        // shop (TriPeaksJazzShop.js)
        board: null,
        map: null,
        lobby: null,
        shop: null
    };
})();
