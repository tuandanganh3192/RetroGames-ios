/**
 * Pusoy Dos - PusoyDosSkyline.js - bo ao MANILA SKYLINE NIGHTS cua Pusoy Dos (anh duyet bo 46 mockup 03/11/2026:
 * "Ok het nhe" - sanh A, hostess chu de 5, bang mau trang thai, LAST CARD! / DOS! / the x2 x3, YOU WIN! moi van,
 * VICTORY / DEFEAT cuoi tran, HINT bac, ten trang, lung MAYON SUNRISE).
 *
 * Moi anh nam o res/PusoyDosSkyline/ (WebP, x1,8 px moi diem thiet ke), key `pds_*` dang ky them vao TonkUi.IMG -
 * key MOI, khong de key nao cua 7 game bai kia.
 *
 * Nhung cho BAT BUOC phai doi do dung chung (mat bai CardAssets, lung bai CardSkins, nen 5 ban, ten 8 lung / 5 ban,
 * avatar 'avatar_me', emoji) thi `install()` luc vao scene Pusoy Dos va `uninstall()` tra lai nguyen trang luc ra.
 * KHONG sua file dung chung (CardKit/, Tonk/): CdnUpdater chi nap moi duong dan MOT lan moi phien, game nao vao
 * truoc thi ban cua game do thang.
 *
 * File khac (sanh, cua hang, ban, khoanh khac) dang ky anh rieng bang PusoyDosSkyline.add({...}) / remap({...}) LUC
 * NAP FILE (truoc khi scene chay) - install() moi nap tat ca vao TonkUi.
 *
 * Mockup 1536x1024 co hai dai den; man game = cat (0, 80, 1536, 944) = 1536x864, 1,728 px moi diem.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
var PusoyDosSkyline = (function () {
    /**
     * 09/11: go listener DUNG MOT LAN (co `_tuGone` chung voi TonkUi.dropLs) + try/catch. Nut / man toi popup tu go khi node
     * da huy nhung van nam trong `_fixedLs`; popup.close() go lan 2 -> JSB nem 'Invalid Native Object', close() dung giua:
     * popup ket, X / back chet (loi anh bat o shop Klondike / TriPeaks 09/11).
     */
    function unlisten(ls) {
        if (!ls || ls._tuGone) return;
        ls._tuGone = true;
        try { cc.eventManager.removeListener(ls); } catch (e) {}
    }


    var DIR = 'res/PusoyDosSkyline/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (ban cat 1536x864) -> diem thiet ke

    var IMG = {
        // bo anh sang (Codex fx_kit nen trong suot, cut/cut_fx.py): manh sang luu XAM (setColor nhuom mau nao cung
        // dung), dong xu / hoa giay giu mau
        pds_fx_burst: { f: 'fx/burst.webp', w: 246, h: 245 },
        pds_fx_ring: { f: 'fx/ring.webp', w: 264, h: 268 },
        pds_fx_star: { f: 'fx/star.webp', w: 170, h: 181 },
        pds_fx_orb: { f: 'fx/orb.webp', w: 111, h: 113 },
        // 05/11: vet sang MANH mep mem (Codex r0511/streak, trang - nhuom bang setColor) cho fx.shine
        pds_fx_streak: { f: 'fx/streak.webp', w: 114, h: 276 },
        pds_fx_cardglow: { f: 'fx/cardglow.webp', w: 217, h: 287 },
        pds_fx_bolt: { f: 'fx/bolt.webp', w: 224, h: 254 },
        pds_fx_confetti: { f: 'fx/confetti.webp', w: 232, h: 183 },
        pds_fx_coin: { f: 'fx/coin.webp', w: 106, h: 98 }
    };

    /**
     * Bang MAU TRANG THAI (luat 17, anh duyet chu giai pd_legend 03/11): MOT trang thai = MOT mau o moi cho - nut,
     * mang ghe, chu, the, bang ket. Ten luon TRANG (bo mau ghe TgKit.SEAT_COL).
     */
    var COL = {
        play: cc.color(141, 198, 63),      // PLAY - xanh chanh #8DC63F
        pass: cc.color(155, 123, 224),     // PASS - tim #9B7BE0
        lead: cc.color(47, 211, 240),      // DI DAU / duoc dan lai - xanh ngoc #2FD3F0
        turn: cc.color(226, 232, 240),     // DEN LUOT ("...", IS THINKING, song loe tim duoc nguoi) - trang bac; 09/11 vong
                                           // dong ho + vanh den luot theo luat chung ringCol (xanh la -> vang -> do)
        last: cc.color(255, 138, 31),      // LAST CARD - cam #FF8A1F
        dos: cc.color(255, 79, 163),       // 2 RO tren ban - hong #FF4FA3
        win: cc.color(255, 210, 63),       // THANG VAN / HET BAI - vang #FFD23F
        pay: cc.color(255, 64, 64),        // TRA TIEN (-N, 2 x STAKE) - do #FF4040
        x3: cc.color(200, 16, 46),         // 3 x STAKE - do tham (+ lua)
        name: cc.color(255, 255, 255),
        ink: cc.color(18, 22, 30)
    };

    // 24 avatar tron (res/PusoyDosSkyline/av, nguoi Philippines - research 16.3) - ten di theo mat. Ba mat cua
    // mockup: av_f_01 AIRA, av_m_01 LITO, av_f_02 MARIA.
    var AV_NAME = {
        av_f_01: 'AIRA', av_f_02: 'MARIA', av_f_03: 'JOY', av_f_04: 'KRISTINE', av_f_05: 'BEA', av_f_06: 'CHERRY',
        av_f_07: 'LIZA', av_f_08: 'NIKKA', av_f_09: 'RIZA', av_f_10: 'GRACE', av_f_11: 'ANGEL', av_f_12: 'TESS',
        av_m_01: 'LITO', av_m_02: 'JUN', av_m_03: 'PAOLO', av_m_04: 'RAMON', av_m_05: 'JOMAR', av_m_06: 'BONG',
        av_m_07: 'MARCO', av_m_08: 'RENZ', av_m_09: 'DANTE', av_m_10: 'CARLO', av_m_11: 'EDGAR', av_m_12: 'NONOY'
    };
    var AV_POOL = { f: [], m: [] };
    // Avatar cua minh: chang trai tre cua mockup (o YOU).
    var AV_ME = 'pds_av_me';
    IMG.pds_av_me = { f: 'av/av_me.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['pds_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('pds_' + k);
        }
    })();

    // id ni trong CardSkins.FELTS -> ban Skyline (giu id: do da mua van con). Thu tu = bac FREE..DIAMOND.
    var FELT = {
        casino: { bg: 'bg_skyline.webp', name: 'SKYLINE NIGHTS' },
        green: { bg: 'bg_makati.webp', name: 'MAKATI SUNSET' },
        garden: { bg: 'bg_bay.webp', name: 'MANILA BAY MOON' },
        carpet: { bg: 'bg_penthouse.webp', name: 'PENTHOUSE GOLD' },
        ocean: { bg: 'bg_pearl.webp', name: 'PEARL OF THE ORIENT' }
    };
    // id lung trong CardSkins.BACKS -> ten lung Skyline (thu tu bay hang cua cua hang = thu tu to pd_backs).
    var BACK_NAME = {
        red: 'SKYLINE', paw: 'NEON LIME', unicorn: 'SAMPAGUITA', cake: 'MANILA BAY',
        shield: 'JEEPNEY CHROME', xmas: 'GOLDEN PEARL', dots: 'MAYON SUNRISE', diamond: 'DIAMOND DOS'
    };
    var BG_W = 1600, BG_H = 900, BG_CAP = 430;     // nen 16:9; man rong hon chi gian dai giua

    /**
     * Key TonkUi.IMG DUNG CHUNG bi DOI ANH khi dang o Pusoy Dos (install luu ban goc, uninstall tra lai).
     * Gia tri = { f, w, h, ins? } trong res/PusoyDosSkyline/, hoac chuoi = muon nguyen ban ghi cua key pds_* khac.
     * File khac them bang PusoyDosSkyline.remap({...}) luc nap file.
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
     * lai moi ban CDN moi -> `_fresh` = true -> lan install dau tien go sach anh Skyline khoi cache mot lan.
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
        } catch (e) { cc.log('PusoyDosSkyline: go cache anh loi ' + e); }
    }

    /**
     * Nhac nen Skyline: sanh / ban hai bai rieng (anh 03/11: "background music lobby/in game khac nhau va hop
     * theme"). Bai do phien chinh lam (ZPS, cho anh duyet credit) - CHUA co file thi music() IM (khong loi).
     * `loop` = so mau vong / 32000 (card_sound.py in "vong ... mau"); file = vong + 1,5 s duoi. Co file roi thi
     * sua `loop` cho dung so card_sound.py in ra.
     */
    var MUSIC = {
        // 05/11 ZPS: sanh electro-pop / future funk dem Manila 118 BPM x 40 o; ban city-pop lo-fi 88 BPM x 28 o
        lobby: { path: DIR + 'snd/m_lobby.ogg', f: 'snd/m_lobby.ogg', loop: 2603395 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', f: 'snd/m_table.ogg', loop: 2443600 / 32000, vol: 0.45 }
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
     * Tieng RIENG ao Skyline (ZPS 04/11): res/PusoyDosSkyline/snd/s_<ten>.ogg. CardSnd.play chi phat 21 tieng chung nen
     * tieng rieng phat o day, cung kieu CardSnd: theo cong tac SFX (CardSnd.isOn), chi native, nap san (preloadEffect)
     * luc install, chan lap trong `SFX[ten]` ms, thieu file thi im. Tra true neu da phat.
     *   lastcard: ping canh bao - khoanh khac LAST CARD! (PusoyDosSkylineShow._pdsMoment), moi ghe moi van mot lan.
     *   power: dien xet - FOUR OF A KIND / STRAIGHT FLUSH (05/11, thay 'fanfare' chung; thieu file thi ve fanfare).
     */
    var SFX = { lastcard: 120, power: 300 };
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
                    var f = cc.spriteFrameCache.getSpriteFrame('pds_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
            CardSkins.backImgFrame = function (sk) {
                sk = sk || CardSkins.back();
                return cc.spriteFrameCache.getSpriteFrame('pds_back_' + sk.id) || _saved.backImgFrame.call(CardSkins, sk);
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
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Pusoy Dos: tat nhac ngay
    }

    /** Sprite anh pds_* dung co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    // Chu cua mockup Skyline (fonts/cmpfont.py 03/11: ti le rong / cao chu hoa "LEAVE GAME?" 10,1 / "GAME RULES" 8,81
    // tren mockup - Inter Black opsz 32 cho 9,85 / 8,89, Montserrat EB 10,8 / 9,9 rong qua): Inter (ban tinh, bo GPOS).
    // Tieu de / nut / menu = Black; HUD = ExtraBold; cau dai = Bold.
    var FONT = DIR + 'Inter-ExtraBold.ttf', FONT_B = DIR + 'Inter-Bold.ttf', FONT_K = DIR + 'Inter-Black.ttf';

    /**
     * Chu co bong mo. Mac dinh Inter ExtraBold; `bold` = Inter Bold; `black` = Inter Black; `font` = duong dan rieng.
     * o: { color, ax, ay, shadow, shadowColor, outline, outlineW, shDY, font, bold, black }
     */
    function text(s, size, o) {
        o = o || {};
        var node = TonkUi.text(s, size, {
            font: o.font || (o.black ? FONT_K : (o.bold ? FONT_B : FONT)),
            color: o.color || cc.color(255, 255, 255),
            ax: o.ax, ay: o.ay,
            shadow: (o.shadow === undefined) ? true : o.shadow,
            shadowColor: o.shadowColor || cc.color(8, 10, 24),
            outline: o.outline, outlineW: o.outlineW
        });
        if (o.shDY !== undefined) {
            var sh = node.getChildren()[0];
            if (sh) sh.setPosition(0, -o.shDY);
        }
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
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_skyline.webp');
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

    /** Khung 9-slice cho anh pds_* ve o x1,8 (ins tinh theo px anh). */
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
     * Bat cham cho nut: `parent._fixedLs` (hop hoi uu tien co dinh, nhu TonkUi.popup) thi dang ky -60 va tu go
     * khi nut da roi cay; khong thi listener theo cay node.
     */
    function _touchIn(node, vis, w, h, cb, parent) {
        var rect = cc.rect(0, 0, w, h);
        var fixed = !!(parent && parent._fixedLs);
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (fixed && TonkUi.gone(node)) { unlisten(ls); return false; }
                for (var p = node; p; p = p.getParent()) if (!p.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, node.convertToNodeSpace(touch.getLocation()))) return false;
                vis.setScale(0.93);
                return true;
            },
            onTouchEnded: function (touch) {
                vis.setScale(1);
                if (cc.rectContainsPoint(rect, node.convertToNodeSpace(touch.getLocation())) && cb) {
                    snd('click');
                    cb();
                }
            },
            onTouchCancelled: function () { vis.setScale(1); }
        });
        if (fixed) { cc.eventManager.addListener(ls, -60); parent._fixedLs.push(ls); }
        else cc.eventManager.addListener(ls, node);
    }

    /**
     * Nut anh pds_* (pill 9-slice khi co `ins`, khong thi anh nguyen co) + chu. Tra node (neo giua) co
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

    /** Anh pds_* dat vao `parent` tai (x, y), z. */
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
            var a = img('pds_fx_burst'), b = img('pds_fx_burst');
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
            var r = additive(img('pds_fx_ring'));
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
                var sp = additive(img('pds_fx_star'));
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
                var sp = additive(img('pds_fx_star'));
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
        /** Vet sang (qua cau dep doc) quet ngang qua dai rong `w`, cao `h`, tam (x, y). */
        sweep: function (parent, x, y, w, h, z, delay, col) {
            var o = additive(img('pds_fx_orb')), ow = IMG.pds_fx_orb.w * PX, bs = o.getScale();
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
        /**
         * 05/11 (anh: "gui daily bonus: anh sang quet qua hoi to va tho, cho vua slot va nhe nhang hon"): VET SANG MANH
         * (Codex fx/streak, mep mem) quet ngang qua LONG o - cat trong khung bo tron w x h goc `r` tam (x, y) bang
         * ClippingNode + stencil DrawNode ve MOT lan (khong ve lai moi khung). `every` > 0 = lap moi `every` giay tu
         * `delay`; o: { col, peak (do sang dinh), dur (giay qua o), len (cao vet / h), wk (he so be ngang vet) }.
         */
        shine: function (parent, x, y, w, h, r, z, delay, every, o) {
            o = o || {};
            var st = new cc.DrawNode(), pts = [], seg = 5, i, k;
            var cs = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]];
            for (i = 0; i < 4; i++) {
                for (k = 0; k <= seg; k++) {
                    var an = (cs[i][2] + 90 * k / seg) * Math.PI / 180;
                    pts.push(cc.p(cs[i][0] + Math.cos(an) * r, cs[i][1] + Math.sin(an) * r));
                }
            }
            st.drawPoly(pts, cc.color(255, 255, 255, 255), 0, cc.color(0, 0, 0, 0));
            var clip = new cc.ClippingNode(st);
            clip.setPosition(x, y);
            parent.addChild(clip, z);
            var dur = o.dur || 0.9, peak = (o.peak === undefined) ? 150 : o.peak;
            var one = function () {
                var s = additive(img('pds_fx_streak')), b = s.getScale();
                var kk = h * (o.len || 1.2) / (IMG.pds_fx_streak.h * PX);
                s.setScaleX(b * kk * (o.wk || 1));
                s.setScaleY(b * kk);
                s.setColor(o.col || cc.color(255, 255, 255));
                var sw = IMG.pds_fx_streak.w * PX * kk * (o.wk || 1);
                s.setPosition(-w / 2 - sw / 2, 0);
                s.setOpacity(0);
                clip.addChild(s, 0);
                s.runAction(cc.sequence(cc.spawn(cc.moveBy(dur, w + sw, 0).easing(cc.easeSineInOut()),
                                                 cc.sequence(cc.fadeTo(dur * 0.3, peak), cc.delayTime(dur * 0.35), cc.fadeOut(dur * 0.35))),
                                        cc.removeSelf()));
            };
            clip.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
                if (!every) { one(); return; }
                clip.runAction(cc.repeatForever(cc.sequence(cc.callFunc(one), cc.delayTime(every))));
            })));
            return clip;
        },
        /** Tia set (bolt) loe tai (x, y) xoay `rot` do, dai `k` lan anh goc, chop 2 nhip roi tat. */
        bolt: function (parent, x, y, z, k, rot, delay, col) {
            var l = additive(img('pds_fx_bolt')), s0 = l.getScale() * k;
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
                var c = img('pds_fx_confetti'), s0 = c.getScale() * (0.35 + Math.random() * 0.3);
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
                var c = img('pds_fx_coin'), s0 = c.getScale() * (k || 0.5);
                c.setPosition(x0 + (Math.random() - 0.5) * 14, y0 + (Math.random() - 0.5) * 14);
                c.setScale(s0 * 0.6);
                c.setOpacity(0);
                parent.addChild(c, z);
                var side = (i % 2) ? 1 : -1, bb = bend * (0.6 + Math.random() * 0.5);
                var cfg = [cc.p(x0 + dx * 0.3 + nx * bb * side, y0 + dy * 0.3 + ny * bb * side + 40),
                           cc.p(x0 + dx * 0.7 + nx * bb * side * 0.5, y0 + dy * 0.7 + ny * bb * side * 0.5 + 30),
                           cc.p(x1, y1)];
                var tw = cc.sequence(cc.scaleTo(0.12, s0 * 1.1), cc.scaleTo(t - 0.12, s0 * 0.8));
                var gl = additive(img('pds_fx_orb'));
                gl.setColor(COL.win);
                gl.setOpacity(150);
                gl.setPosition(IMG.pds_fx_coin.w / 2, IMG.pds_fx_coin.h / 2);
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
            var g = additive(img('pds_fx_cardglow'));
            g.setColor(col || COL.play);
            var cs = card.getContentSize();
            var gw = (w || cs.width) * 1.22, gh = (h || cs.height) * 1.16;
            g.setScaleX(gw / IMG.pds_fx_cardglow.w);
            g.setScaleY(gh / IMG.pds_fx_cardglow.h);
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
     * Xu bay Skyline (luat 20 - anh 03/11: "gold bay to hon va bay feeling da hon", co tieng xu): thay TgKit `_flyCoins`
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
        var D = 46, k = D / IMG.pds_fx_coin.w, landed = false;
        var land = function () { if (!landed) { landed = true; if (onLand) onLand(); } };
        var gl = additive(img('pds_fx_orb'));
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
                var c = img('pds_fx_coin');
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
                        var st = additive(img('pds_fx_star'));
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
        if (n._pdsS0 === undefined) n._pdsS0 = n.getScale() || 1;
        n.stopAllActions();
        n.setScale(n._pdsS0);
        n.runAction(cc.sequence(cc.scaleTo(0.07, n._pdsS0 * 1.12), cc.scaleTo(0.10, n._pdsS0)));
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

    // ---- bo popup (cut/cut_pop.py tu tam tach Codex ip_frame / ip_parts (pd_leave), ip_daily (pd_daily)) ----------
    // Khung = vien chrome bac + vach neon chanh + long kinh tim mo den thanh pho (9-slice: hang den nam trong goc tren
    // nen ins tren lon - popup cao hon thi chi gian dai toi phia duoi, den khong bi keo meo). Tieu de = tam chrome bac
    // (gach chanh duoi chu). Nut pill: lime (dong y), lime_l (ban to cua CLAIM), blue (video + huy hieu do), dark
    // (trung tinh, kinh khoi chu bac). Moi anh co dem 3 px trong suot quanh (PADU diem).
    var PADU = 3 / 1.8;
    var UI = {
        pds_ui_frame: { f: 'ui/frame.webp', w: 681, h: 344, ins: [215, 215, 235, 62] },
        pds_ui_plaque: { f: 'ui/plaque.webp', w: 432, h: 94, ins: [72, 0, 72, 0] },
        pds_ui_door: { f: 'ui/door.webp', w: 140, h: 115 },
        pds_ui_close: { f: 'ui/close.webp', w: 105, h: 103 },
        pds_ui_btn_lime: { f: 'ui/btn_lime.webp', w: 266, h: 88, ins: [50, 0, 50, 0] },
        pds_ui_btn_lime_l: { f: 'ui/btn_lime_l.webp', w: 381, h: 109, ins: [60, 0, 60, 0] },
        pds_ui_btn_dark: { f: 'ui/btn_dark.webp', w: 266, h: 87, ins: [50, 0, 50, 0] },
        pds_ui_btn_blue: { f: 'ui/btn_blue.webp', w: 402, h: 109, ins: [132, 0, 60, 0] }      // huy hieu video do ben trai
    };
    (function () { for (var k in UI) IMG[k] = UI[k]; })();
    // So do do tren mockup pd_leave / pd_daily (diem thiet ke, tinh tu VIEN CHROME, khong tinh dem trong suot)
    var POP = {
        titleDY: 8.1,       // tam tam tieu de duoi mep tren khung
        titleSize: 25,
        plqTY: 5.2,         // chu tieu de cao hon tam tam (gach chanh nam duoi)
        plqPad: 30,         // chu + 2 x plqPad > be ngang tam goc thi tam gian ra
        closeDX: 28.9, closeDY: 9.8     // tam nut X tinh tu goc tren-phai khung (vao trong / xuong duoi)
    };
    // cao NHIN THAY cua nut (khong tinh dem)
    var BTN_H = { lime: 45.7, lime_l: 57.3, blue: 57.3, dark: 45.1 };
    var DIM = 170;              // man toi sau popup (mockup pd_leave: ban con ~33 % sang)
    var RED = cc.color(255, 72, 72), SH_POP = cc.color(8, 8, 26);

    /**
     * Tam tieu de chrome bac (pds_ui_plaque), tam (x, y) trong `parent`. Ghep 5 manh cat tu MOT anh: hai dau +
     * giua giu nguyen, hai khuc than gian ra khi chu dai hon long. Tra node co .lb (chu) / .setString(s).
     */
    function title(parent, s, x, y, o) {
        o = o || {};
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || POP.titleSize, { black: true, color: cc.color(255, 255, 255), outline: cc.color(20, 22, 34),
                                                  outlineW: 1.6, shadowColor: cc.color(10, 10, 20), shDY: 2 });
        t.setPosition(0, (o.ty === undefined) ? POP.plqTY : o.ty);
        node.addChild(t, 1);
        var a = IMG.pds_ui_plaque;
        var build = function () {
            bar.removeAllChildren(true);
            var w0 = a.w * PX, w = Math.max(w0, t.getContentSize().width + 2 * POP.plqPad);
            bar.addChild(slice9('pds_ui_plaque', w, a.h * PX), 0);
        };
        build();
        node.lb = t;
        node.setString = function (v) { t.setString(v); build(); };
        return node;
    }

    function _winSize(layer) {
        var ws = cc.winSize;
        return { W: layer.W || ws.width, H: layer.H || ws.height };
    }

    /**
     * Popup Skyline: man toi + khung chrome neon (9-slice pds_ui_frame) w x h du tam (W/2, o.cy | H/2), tam tieu
     * de `o.title` de len mep tren, nut X goc tren-phai khi co `o.onClose`. Cham nhu TonkUi.popup: listener UU TIEN
     * CO DINH (-50 man toi, -60 nut qua box._fixedLs), close() go het. Moi thu dat trong `box` (goc = tam khung).
     * Tra { node, box, w, h, cx, cy, close, title, onBack }.
     * o: { title, titleSize, titleDY, onClose, onBack, z, cy | dy (lech tu tam man), dx, dim, noFrame, k (co ca khung) }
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
                if (TonkUi.gone(node)) { unlisten(scrimL); return false; }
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
        if (!o.noFrame) box.addChild(slice9('pds_ui_frame', w + 2 * PADU, h + 2 * PADU), 0);
        var p = { node: node, box: box, w: w, h: h, cx: W / 2, cy: cy, W: W, H: H };
        p.close = function () {
            for (var i = 0; i < node._fixedLs.length; i++) unlisten(node._fixedLs[i]);
            node._fixedLs.length = 0;
            node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) p.title = title(box, o.title, 0, h / 2 - ((o.titleDY === undefined) ? POP.titleDY : o.titleDY),
                                     { size: o.titleSize });
        if (o.onClose) {
            var xb = new cc.Node(), xv = new cc.Node();
            xb.setContentSize(54, 54);
            xb.setAnchorPoint(0.5, 0.5);
            xv.setPosition(27, 27);
            xb.addChild(xv);
            xv.addChild(img('pds_ui_close'));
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
     * Nut popup (pill bong 9-slice: 'lime' dong y | 'lime_l' (to, CLAIM) | 'blue' video (huy hieu do ben trai) |
     * 'dark' trung tinh) rong `w` du NHIN THAY (khong tinh dem), cao theo anh (o.h doi duoc). Chu trang vien toi
     * (mockup CONFIRM / CLAIM); dark = chu trang bac. Tra node nhu pill().
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        var hv = o.h || BTN_H[kind] || 45.7;
        var q = { size: o.size || 22, z: o.z, maxW: w - (kind === 'blue' ? 64 : 26), black: true,
                  color: o.color || (kind === 'dark' ? cc.color(236, 238, 246) : cc.color(255, 255, 255)),
                  outline: (o.outline === undefined) ? (kind === 'dark' ? null : cc.color(16, 22, 30)) : o.outline,
                  outlineW: 1.2,
                  shadowColor: SH_POP, shDY: 2,
                  tx: o.tx || (kind === 'blue' ? 18 : 0), ty: (o.ty === undefined) ? 1 : o.ty };
        return pill(parent, 'pds_ui_btn_' + kind, label, w + 2 * PADU, hv + 2 * PADU, cb, q);
    }

    /**
     * Hop hoi Skyline (mockup pd_leave): tam tieu de, hinh giua (`o.art` key pds_ui_*, mac dinh cua thoat;
     * null = khong hinh), dong phu, dong canh bao do, nut LIME (yes) trai / DARK (no) phai, X = no.
     * o: { title, sub, warn, yes, no, art, onYes, onNo, yesKind, noKind }. Tra p (popup).
     */
    // mockup pd_leave: khung 375 x 187,5; cua tam +30,4; chu do -10,7; nut +-80,2 / -49,9 rong 144,7
    var ASK = { dy: -15.9, w: 375, h: 187.5, artY: 30.4, subY: -10.7, warnY: -10.7, warnSize: 21.5, btnY: -49.9, yesX: -80.2,
                noX: 80.2, btnW: 144.7 };
    /**
     * Hop hoi Skyline (mockup pd_leave): tam tieu de, hinh giua (`o.art` key pds_*, mac dinh cua thoat; null = khong
     * hinh), dong phu trang, dong canh bao do, nut LIME (yes) trai / DARK (no) phai. Mockup khong co nut X: phim back = no.
     * o: { title, sub, warn, yes, no, art, onYes, onNo, yesKind, noKind, w, h, close }. Tra p (popup).
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        var w = o.w || ASK.w, h = o.h || ASK.h;
        // o.g: so do rieng cua popup (vd TRY AN EASIER TABLE? to hon LEAVE): { titleDY, artY, btnY, btnX, btnW, btnSize }
        var g = o.g || {};
        var artY = (g.artY === undefined) ? ASK.artY : g.artY, btnY = (g.btnY === undefined) ? ASK.btnY : g.btnY;
        var btnX = g.btnX || ASK.noX, btnW = g.btnW || ASK.btnW;
        var p = popup(layer, w, h, { title: o.title, titleDY: g.titleDY, onBack: no, onClose: o.close ? no : null,
                                     dy: (o.dy === undefined) ? ASK.dy : o.dy });
        var b = p.box;
        if (o.art !== null) {
            // hinh giua co "action" (luat 19): quang tho + sao lap lanh SAU hinh, hinh nay vao; cua thoat lac nhe
            var ak = o.art || 'pds_ui_door', door = (ak === 'pds_ui_door');
            var col = door ? cc.color(255, 214, 120) : COL.play;
            var gl = fx.burst(b, 0, artY, 1, door ? 0.62 : 0.72, 0.12, col);
            gl.runAction(cc.fadeTo(0.6, 170));
            fx.twinkle(b, 0, artY + 4, door ? 150 : 200, 80, 1, 0.26, 0, 0.32, 0.25, col);
            var art = put(b, ak, 0, artY, 2), s0 = art.getScale();
            art.setScale(s0 * 0.4);
            art.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.3, s0).easing(cc.easeBackOut())));
            if (door) art.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.6), cc.rotateTo(0.07, -3),
                                                                 cc.rotateTo(0.1, 3), cc.rotateTo(0.07, 0))));
        }
        if (o.sub) putText(b, o.sub, 17, 0, o.warn ? ASK.subY + 22 : ASK.subY, { bold: true, maxW: w - 50 });
        if (o.warn) putText(b, o.warn, ASK.warnSize, 0, ASK.warnY, { black: true, color: RED, maxW: w - 40, shadowColor: SH_POP });
        var yes = button(b, o.yesKind || 'lime', o.yes || 'CONFIRM', btnW, function () { p.close(); if (o.onYes) o.onYes(); },
                         { size: g.btnSize });
        yes.setPosition(-btnX, btnY);
        var nb = button(b, o.noKind || 'dark', o.no || 'CANCEL', btnW, function () { p.close(); no(); }, { size: g.btnSize });
        nb.setPosition(btnX, btnY);
        p.yes = yes;
        p.no = nb;
        return p;
    }

    return {
        unlisten: unlisten,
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
        install: install,
        uninstall: uninstall,
        purge: purge,
        MUSIC: MUSIC,
        music: music,
        snd: snd,
        SFX: SFX,
        sfx: sfx,
        duck: duck,
        hasFile: _hasFile,
        /** Dang dung ao Skyline (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Them key IMG dung chung can doi anh khi o Pusoy Dos (xem REMAP). Goi luc nap file. */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Dang ky them anh pds_* rieng (sanh, popup, shop, ban...). Goi luc nap file. */
        add: function (map) { for (var k in map) IMG[k] = map[k]; },
        img: img,
        fit: fit,
        slice9: slice9,
        at: at,
        /**
         * 09/12 iOS ngang (anh: "10 game bai ngang van chua co safezone"): tai tho / Dynamic Island + goc bo o canh trai /
         * phai -> UI bam mep doi vao S diem thiet ke moi ben (GameUtils.safeSideDesign cua portal, dung chung hai ben).
         * Android / portal cu chua co ham / man doc = 0 -> moi bo cuc y nguyen tung diem. Nen van phu kin man.
         */
        safeX: function () {
            var s = 0;
            try { s = (typeof GameUtils !== 'undefined' && GameUtils.safeSideDesign) ? +GameUtils.safeSideDesign() : 0; } catch (e) { s = 0; }
            return (s > 0 && cc.winSize.width > cc.winSize.height) ? Math.round(s) : 0;
        },
        pill: pill,
        put: put,
        putText: putText,
        text: text,
        tableBg: tableBg,
        touchIn: _touchIn,
        /** Ten theo mat avatar ('pds_av_m_08' -> 'RENZ'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^pds_/, '')] || ''; },
        /** Bo avatar Skyline CO FILE that (bo 24 mat dang ve dan) - gioi nao rong thi TgKit dung bo chung. */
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
