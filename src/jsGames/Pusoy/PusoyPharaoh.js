/**
 * Pusoy - PusoyPharaoh.js - bo ao PHARAOH'S GOLD cua Pusoy (anh duyet bo mockup 03/11/2026).
 *
 * Moi anh nam o res/PusoyPharaoh/ (WebP, x1,8 px moi diem thiet ke), key `pp_*` dang ky them vao
 * TonkUi.IMG - key MOI, khong de key nao cua 7 game bai kia.
 *
 * Nhung cho BAT BUOC phai doi do dung chung (mat bai CardAssets, lung bai CardSkins, nen 5 ban,
 * ten 8 lung / 5 ban, avatar 'avatar_me', khung + nut popup TgKit) thi `install()` luc vao scene
 * Pusoy va `uninstall()` tra lai nguyen trang luc ra. KHONG sua file dung chung (CardKit/, Tonk/):
 * CdnUpdater chi nap moi duong dan MOT lan moi phien, game nao vao truoc thi ban cua game do thang.
 *
 * File khac (sanh, cua hang, ban) dang ky anh rieng bang PusoyPharaoh.add({...}) / remap({...}) LUC
 * NAP FILE (truoc khi scene chay) - install() moi nap tat ca vao TonkUi.
 *
 * Mockup 1536x1024 co hai dai den; man game = cat (0, 80, 1536, 944) = 1536x864, 1,728 px moi diem.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
var PusoyPharaoh = (function () {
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


    var DIR = 'res/PusoyPharaoh/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (ban cat 1536x864) -> diem thiet ke

    var IMG = {
        // hieu ung anh sang trung tinh (dung lai bo Codex cua Gin Vegas: tia, vong song, sao, qua cau, bui, khoi)
        pp_fx_burst: { f: 'fx/burst.webp', w: 512, h: 512 },
        pp_fx_rays: { f: 'fx/rays.webp', w: 512, h: 512 },     // tia dai sau VICTORY (mo dan toi mep)
        pp_fx_ring: { f: 'fx/ring.webp', w: 256, h: 256 },
        pp_fx_star: { f: 'fx/star.webp', w: 128, h: 128 },
        pp_fx_orb: { f: 'fx/orb.webp', w: 128, h: 128 },
        pp_fx_dust: { f: 'fx/dust.webp', w: 840, h: 189 },
        pp_fx_lines: { f: 'fx/lines.webp', w: 400, h: 400 },
        pp_fx_puff0: { f: 'fx/puff0.webp', w: 120, h: 108 },
        pp_fx_puff1: { f: 'fx/puff1.webp', w: 120, h: 103 },
        pp_fx_puff2: { f: 'fx/puff2.webp', w: 120, h: 104 },
        // 03/11 khuya: dong xu bay ve vi (Codex pusoy-reskin-art/fix4 p_coin: mat truoc, ankh noi, nen trong suot)
        pp_fx_coin: { f: 'fx/coin.webp', w: 96, h: 96 }
    };

    // 24 avatar tron (res/PusoyPharaoh/av, cung bo mat voi Gin Vegas) - ten di theo mat.
    var AV_NAME = {
        av_f_01: 'JESSICA', av_f_02: 'LINDA', av_f_03: 'MOLLY', av_f_04: 'TIANA', av_f_05: 'ROSA', av_f_06: 'HELEN',
        av_f_07: 'CLAIRE', av_f_08: 'DIANE', av_f_09: 'MAYA', av_f_10: 'SIENNA', av_f_11: 'ELENA', av_f_12: 'MARTHA',
        av_m_01: 'JAKE', av_m_02: 'WALTER', av_m_03: 'MARCUS', av_m_04: 'DIEGO', av_m_05: 'GREG', av_m_06: 'WYATT',
        av_m_07: 'RYAN', av_m_08: 'OSCAR', av_m_09: 'CALVIN', av_m_10: 'CARLOS', av_m_11: 'LOGAN', av_m_12: 'NICK'
    };
    var AV_POOL = { f: [], m: [] };
    // Avatar cua minh: hinh trung tinh (khong mat nguoi - anh chot o Gin: "phu hop ca nam lan nu").
    var AV_ME = 'pp_av_me';
    IMG.pp_av_me = { f: 'av/av_me.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['pp_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('pp_' + k);
        }
    })();

    // id ni trong CardSkins.FELTS -> ban Pharaoh (giu id: do da mua van con). Thu tu = bac FREE..DIAMOND.
    var FELT = {
        casino: { bg: 'bg_pharaoh.webp', name: "PHARAOH'S GOLD" },
        green: { bg: 'bg_nile.webp', name: 'NILE SUNSET' },
        garden: { bg: 'bg_oasis.webp', name: 'DESERT OASIS' },
        carpet: { bg: 'bg_valley.webp', name: 'VALLEY OF THE KINGS' },
        ocean: { bg: 'bg_sphinx.webp', name: 'DIAMOND SPHINX' }
    };
    // id lung trong CardSkins.BACKS -> ten lung Pharaoh (thu tu bay hang nhu Gin: red, paw, unicorn, cake...).
    var BACK_NAME = {
        red: 'PHARAOH', paw: 'PAPYRUS', unicorn: 'LOTUS', cake: 'SCARAB',
        shield: 'SUN DISK', xmas: 'ANKH', dots: 'CLEOPATRA', diamond: 'DIAMOND SPHINX'
    };
    var BG_W = 1600, BG_H = 900, BG_CAP = 430;     // nen 16:9; man rong hon chi gian dai giua

    /**
     * Key TonkUi.IMG DUNG CHUNG bi DOI ANH khi dang o Pusoy (install luu ban goc, uninstall tra lai).
     * Gia tri = { f, w, h, ins? } trong res/PusoyPharaoh/, hoac chuoi = muon nguyen ban ghi cua key pp_* khac.
     * File khac them bang PusoyPharaoh.remap({...}) luc nap file.
     */
    var REMAP = { avatar_me: AV_ME };
    (function () {
        var E = ['happy', 'laugh', 'love', 'cool', 'party', 'money', 'smirk', 'think', 'sweat', 'eyeroll',
                 'shock', 'sad', 'cry', 'angry', 'sleep', 'clap', 'thumbs', 'pray', 'wave', 'fire'];
        for (var i = 0; i < E.length; i++) REMAP['emo_' + E[i]] = { f: 'emoji/' + E[i] + '.webp', w: 128, h: 128 };
    })();

    var _saved = null;

    function _path(f) { return DIR + f; }

    /**
     * Anh doi qua CDN ma GIU TEN khong an trong cung phien app (TextureCache giu texture cu theo duong dan,
     * addSpriteFrames bo qua plist da nap - memory anh-cdn-khong-an-ngay-trong-phien). File JS nay duoc nap
     * lai moi ban CDN moi -> `_fresh` = true -> lan install dau tien go sach anh Pharaoh khoi cache mot lan.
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
        } catch (e) { cc.log('PusoyPharaoh: go cache anh loi ' + e); }
    }

    /**
     * Nhac nen Pharaoh (scratch-mh/card-audio/card_sound.py): sanh = dan nhac Ai Cap hung trang (oud, ney, trong
     * khung, 96 BPM), ban = dem sa mac huyen bi (oud, darbuka, 84 BPM). `loop` = so mau vong / 32000 (card_sound.py
     * in "vong ... mau"); file = vong + 1,5 s duoi.
     */
    var MUSIC = {
        lobby: { path: DIR + 'snd/m_lobby.ogg', loop: 2559792 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', loop: 2560259 / 32000, vol: 0.45 }
    };
    /** Phat nhac `where` ('lobby' | 'table'); thieu CardSnd (ban cu) thi im. */
    function music(where) {
        var t = MUSIC[where];
        if (t && typeof CardSnd !== 'undefined') CardSnd.music(t, t.vol);
    }

    function install() {
        if (_saved) return;
        purge();
        if (typeof CardSnd !== 'undefined') CardSnd.init();
        TonkUi.addImages(DIR, IMG);
        cc.spriteFrameCache.addSpriteFrames(_path('cards.plist'), _path('cards.webp'));
        var IMGS = TonkUi.IMG, i;
        _saved = {
            faceFrame: CardAssets.faceFrame,
            backImgFrame: CardSkins.backImgFrame,
            img: {},
            felts: [],
            backs: []
        };
        CardAssets.faceFrame = function (card) {
            if (card >= 0 && card <= 51) {
                var f = cc.spriteFrameCache.getSpriteFrame('pp_' + CardDefs.code(card));
                if (f) return f;
            }
            return _saved.faceFrame.call(CardAssets, card);
        };
        CardSkins.backImgFrame = function (sk) {
            sk = sk || CardSkins.back();
            return cc.spriteFrameCache.getSpriteFrame('pp_back_' + sk.id) || _saved.backImgFrame.call(CardSkins, sk);
        };
        for (i = 0; i < CardSkins.FELTS.length; i++) {
            var fe = CardSkins.FELTS[i], v = FELT[fe.id];
            _saved.felts.push({ o: fe, bg: fe.bg, name: fe.name });
            if (v) { fe.bg = _path(v.bg); fe.name = v.name; }
        }
        for (i = 0; i < CardSkins.BACKS.length; i++) {
            var bk = CardSkins.BACKS[i];
            _saved.backs.push({ o: bk, name: bk.name });
            if (BACK_NAME[bk.id]) bk.name = BACK_NAME[bk.id];
        }
        for (var k in REMAP) {
            var r = REMAP[k];
            _saved.img[k] = IMGS[k];
            if (typeof r === 'string') IMGS[k] = IMGS[r];
            else IMGS[k] = { f: r.f, w: r.w, h: r.h, ins: r.ins, band: r.band, dir: DIR };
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
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Pusoy: tat nhac ngay
    }

    /** Sprite anh pp_* dung co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    // 03/11: chu ban / sanh cua mockup Pharaoh rong hon Poppins - do ti le rong/cao tung chu (HAND 1 OF 4, TAP TWO
    // CARDS TO SWAP, FRONT...) thi Montserrat ExtraBold khop nhat (9,15 vs mockup 9,11). Popup = Merriweather Black.
    var FONT = DIR + 'Montserrat-ExtraBold.ttf', FONT_B = DIR + 'Montserrat-Bold.ttf', SERIF = DIR + 'Merriweather-Black.ttf';
    // tieu de cartouche: Merriweather Black ban HEP (wdth 87, opsz 48 - fonts/inst) - ti le rong/cao 8,30 vs mockup 8,27
    var TITLE = DIR + 'MerriweatherCond-Black.ttf';

    /**
     * Chu co bong mo. Mac dinh Montserrat ExtraBold (chu tren ban: ten ghe, vi, HAND 1 OF 4...);
     * `bold` = Montserrat Bold; `serif` = Merriweather Black (chu popup / nut popup cua mockup); `font` = duong dan rieng.
     * o: { color, ax, ay, shadow, shadowColor, outline, outlineW, shDY, font }
     */
    function text(s, size, o) {
        o = o || {};
        var node = TonkUi.text(s, size, {
            font: o.font || (o.serif ? SERIF : (o.bold ? FONT_B : FONT)),
            color: o.color || cc.color(255, 255, 255),
            ax: o.ax, ay: o.ay,
            shadow: (o.shadow === undefined) ? true : o.shadow,
            shadowColor: o.shadowColor || cc.color(10, 16, 40),
            outline: o.outline, outlineW: o.outlineW
        });
        if (o.shDY !== undefined) {
            var sh = node.getChildren()[0];
            if (sh) sh.setPosition(0, -o.shDY);
        }
        return node;
    }

    /**
     * Nen ban theo ni dang chon. Man 16:9 phu vua khit; man rong hon (20:9...) KHONG phong ca anh
     * (mat vien tren/duoi) ma gian dai giua theo ngang, hai dau ban giu nguyen.
     */
    function tableBg(W, H) {
        var sk = CardSkins.feltSkin();
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_pharaoh.webp');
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

    /** Khung 9-slice cho anh pp_* ve o x1,8 (ins tinh theo px anh). */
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
                    if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                    cb();
                }
            },
            onTouchCancelled: function () { vis.setScale(1); }
        });
        if (fixed) { cc.eventManager.addListener(ls, -60); parent._fixedLs.push(ls); }
        else cc.eventManager.addListener(ls, node);
    }

    /**
     * Nut anh pp_* (pill 9-slice khi co `ins`, khong thi anh nguyen co) + chu. Tra node (neo giua) co
     * setLabel / setEnabled / isEnabled / .lb (chu) / .vis (node hinh - gan them icon vao day).
     * o: { size, serif, bold, color, shadowColor, tx, ty, z, off (key anh luc tat) }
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
        var t = text(label, o.size || 20, { serif: o.serif, bold: o.bold, color: o.color,
                                            shadowColor: o.shadowColor || cc.color(40, 16, 6), shDY: o.shDY });
        t.setPosition(o.tx || 0, (o.ty === undefined) ? 1 : o.ty);
        vis.addChild(t, 2);
        node.lb = t;
        node.vis = vis;
        var en = true;
        node.setLabel = function (s) { t.setString(s); };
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

    /** Anh pp_* dat vao `parent` tai (x, y), z. */
    function put(parent, k, x, y, z) {
        var sp = img(k);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 0);
        return sp;
    }

    /** Chu dat vao `parent` tai (x, y). o nhu text() + { z }. */
    function putText(parent, s, size, x, y, o) {
        var t = text(s, size, o);
        t.setPosition(x, y);
        parent.addChild(t, (o && o.z) || 3);
        return t;
    }

    /**
     * 03/11 (mockup Pharaoh): hieu ung anh sang - anh Codex nen trong suot, tia / qua cau mo dan TRON nen xoay,
     * phong to bao nhieu cung khong lo mep. Moi ham tu gan node vao `parent` ngay (JSB nha node chua gan).
     */
    function additive(sp) {
        var tx = sp.getTexture && sp.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        if (sp.setBlendFunc) sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        return sp;
    }
    var fx = {
        additive: additive,
        /** Chum tia vang XOAY (2 lop nguoc chieu) + nhip tho, no ra sau `delay`. Tra node (cascade opacity). */
        burst: function (parent, x, y, z, k, delay) {
            var node = new cc.Node();
            node.setCascadeOpacityEnabled(true);
            node.setPosition(x, y);
            parent.addChild(node, z);
            var a = img('pp_fx_burst'), b = img('pp_fx_burst');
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
        shock: function (parent, x, y, z, k, delay) {
            var r = additive(img('pp_fx_ring'));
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
        stars: function (parent, x, y, z, n, dist, delay, k) {
            for (var i = 0; i < n; i++) {
                var sp = additive(img('pp_fx_star'));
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
        twinkle: function (parent, x, y, w, h, z, every, sec, k, delay) {
            var host = new cc.Node();
            parent.addChild(host, z);
            var one = function () {
                var sp = additive(img('pp_fx_star'));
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
        sweep: function (parent, x, y, w, h, z, delay) {
            var o = additive(img('pp_fx_orb')), ow = IMG.pp_fx_orb.w * PX, bs = o.getScale();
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
        /** Bui bung ra doc mat ban tai (x, y), no het rong `w` du roi tan. */
        dust: function (parent, x, y, z, w, delay) {
            var d = img('pp_fx_dust'), s0 = d.getScale() * w / (IMG.pp_fx_dust.w * PX);
            d.setPosition(x, y);
            d.setScale(s0 * 0.3);
            d.setOpacity(0);
            parent.addChild(d, z);
            d.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.04, 255),
                cc.spawn(cc.scaleTo(0.6, s0).easing(cc.easeExponentialOut()), cc.sequence(cc.delayTime(0.18), cc.fadeOut(0.5))),
                cc.removeSelf()));
        },
        /** Tia va dap (net toa tron, tam rong) loe ra tu (x, y) toi `k` lan anh goc roi tat nhanh. */
        lines: function (parent, x, y, z, k, delay) {
            var l = additive(img('pp_fx_lines')), s0 = l.getScale() * k;
            l.setPosition(x, y);
            l.setScale(s0 * 0.55);
            l.setRotation(Math.random() * 30);
            l.setOpacity(0);
            parent.addChild(l, z);
            l.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.03, 255),
                cc.spawn(cc.scaleTo(0.32, s0).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.24))),
                cc.removeSelf()));
        },
        /** `n` cum khoi tua ra HAI BEN tu (x, y), troi xa `dist` du. */
        puffs: function (parent, x, y, z, n, dist, delay, k) {
            for (var i = 0; i < n; i++) {
                var p = img('pp_fx_puff' + (i % 3)), s0 = p.getScale() * (k || 1) * (0.7 + Math.random() * 0.5);
                var side = i % 2 ? 1 : -1, d = dist * (0.45 + Math.random() * 0.55), t = 0.6 + Math.random() * 0.35;
                p.setPosition(x + side * Math.random() * 16, y + (Math.random() - 0.5) * 10);
                p.setScale(s0 * 0.3);
                p.setRotation(Math.random() * 360);
                p.setOpacity(0);
                parent.addChild(p, z);
                p.runAction(cc.sequence(cc.delayTime((delay || 0) + Math.random() * 0.05), cc.fadeTo(0.05, 230),
                    cc.spawn(cc.moveBy(t, side * d, 4 + Math.random() * 20).easing(cc.easeExponentialOut()),
                             cc.scaleTo(t, s0).easing(cc.easeSineOut()), cc.rotateBy(t, side * 40),
                             cc.sequence(cc.delayTime(t * 0.3), cc.fadeOut(t * 0.7))),
                    cc.removeSelf()));
            }
        },
        /** Chop sang ca man (kem vang) luc `delay`. */
        flash: function (parent, Wd, Hd, z, peak, delay) {
            var f = new cc.LayerColor(cc.color(255, 244, 214, 0), Wd, Hd);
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

    // ---- bo popup (cut/cut_pop.py: tam Codex ip_frame / ip_parts / ip_result / ip_broke / ip_menu cua mockup) ----
    // ins = px anh: khung giu nguyen 4 goc (sen tren, bo hung duoi); nut / hang chi gian khuc giua theo ngang.
    var UI = {
        pp_ui_frame: { f: 'ui/frame.webp', w: 861, h: 501, ins: [165, 112, 165, 142] },
        pp_ui_plaque: { f: 'ui/plaque.webp', w: 558, h: 122 },
        pp_ui_close: { f: 'ui/close.webp', w: 86, h: 88 },
        pp_ui_btn_red: { f: 'ui/btn_red.webp', w: 286, h: 105, ins: [64, 0, 64, 0] },
        pp_ui_btn_lapis: { f: 'ui/btn_lapis.webp', w: 285, h: 106, ins: [64, 0, 64, 0] },
        pp_ui_btn_teal: { f: 'ui/btn_teal.webp', w: 329, h: 100, ins: [118, 0, 64, 0] },   // huy hieu video ben trai
        pp_ui_btn_gold: { f: 'ui/btn_gold.webp', w: 352, h: 101, ins: [64, 0, 64, 0] },
        pp_ui_door: { f: 'ui/door.webp', w: 379, h: 185 },
        pp_ui_coin: { f: 'ui/coin.webp', w: 105, h: 91 },
        // 10/11: Codex ve lai cho quang + tia KHONG bi cat mep (ne_demo/pusoy_chest/cut_chest.py) - than ruong cung co / tam
        pp_ui_chest: { f: 'ui/chest.webp', w: 449, h: 344 },
        // 03/11: them dong SOUND (anh: "ok nhe, them di") - Codex ve lai bang 4 dong (loa) + cong tac bat / tat
        // (pusoy-reskin-art/kit/snd: p_menu4b / p_sw -> cut_snd.py)
        pp_ui_menu4: { f: 'ui/menu4.webp', w: 390, h: 458 },
        pp_ui_sw_on: { f: 'ui/sw_on.webp', w: 154, h: 65 },
        pp_ui_sw_off: { f: 'ui/sw_off.webp', w: 154, h: 65 }
    };
    (function () { for (var k in UI) IMG[k] = UI[k]; })();
    var INK = cc.color(56, 16, 1), RED = cc.color(245, 83, 77), SH_POP = cc.color(14, 10, 30);
    var DIM = 178;              // man toi sau popup: mockup pp_leave nen ban con ~30 % sang

    /**
     * Cartouche tieu de vang canh xanh (plaque.webp), tam (x, y) trong `parent`. Ghep 5 manh cat tu MOT anh:
     * canh trai / ngoc giua / canh phai giu nguyen, hai khuc than vang [130,205) va [353,428) gian ra khi chu
     * dai hon long cartouche (~225 du). Tra node co .lb (chu) / .setString(s).
     */
    var PLQ_CUT = [[0, 130], [130, 205], [205, 353], [353, 428], [428, 558]], PLQ_IN = 225, PLQ_TY = 4.4;
    function title(parent, s, x, y, o) {
        o = o || {};
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || 35, { font: TITLE, color: INK, shadowColor: cc.color(255, 226, 140), shDY: -1.4 });
        // 03/11 toi (anh: chu tieu de "dang thap hon" long khung): long vang cua cartouche (px 16..88 / 122) cao hon tam
        // anh ~5 diem; chu dat theo tam anh nen chan chu gan cham vien duoi -> dua chu len giua long
        t.setPosition(0, (o.ty === undefined) ? PLQ_TY : o.ty);
        node.addChild(t, 1);
        var a = IMG.pp_ui_plaque;
        var build = function () {
            bar.removeAllChildren(true);
            var tex = cc.textureCache.addImage(_path(a.f));
            var ext = Math.max(0, t.getContentSize().width - PLQ_IN) / PX, i;
            var tot = a.w + ext, cx = -tot / 2;
            for (i = 0; i < PLQ_CUT.length; i++) {
                var c = PLQ_CUT[i], w = c[1] - c[0], add = (i === 1 || i === 3) ? ext / 2 : 0;
                var sp = new cc.Sprite(tex, cc.rect(c[0], 0, w, a.h));
                sp.setAnchorPoint(0, 0.5);
                sp.setScaleX(PX * (w + add + (add ? 1 : 0)) / w);     // khuc gian chom 1 px: khong ho duong noi
                sp.setScaleY(PX);
                sp.setPosition((cx - (add ? 0.5 : 0)) * PX, 0);
                bar.addChild(sp, add ? 0 : 1);
                cx += w + add;
            }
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
     * Popup Pharaoh: man toi + khung lapis vien vang (9-slice frame.webp) w x h du tam (W/2, o.cy | H/2),
     * cartouche `o.title` de len mep tren (16,5 du duoi mep), nut X goc tren-phai khi co `o.onClose`.
     * Cham nhu TonkUi.popup: listener UU TIEN CO DINH (-50 man toi, -60 nut qua box._fixedLs), close() go het.
     * Moi thu dat trong `box` (goc = tam khung) - toa do con tinh tu tam. Tra
     * { node, box, w, h, cx, cy, close, title, onBack }.
     * o: { title, titleSize, titleDY (tam cartouche duoi mep tren, mac dinh 16,5), onClose, onBack, z, cy, dx, dim, noFrame,
     *      k (co ca khung - mac dinh 1) }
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
        var cy = (o.cy === undefined) ? H / 2 : o.cy;
        var box = new cc.Node();
        box.setPosition(W / 2 + (o.dx || 0), cy);
        box._fixedLs = node._fixedLs;
        box.setCascadeOpacityEnabled(true);
        node.addChild(box, 1);
        if (!o.noFrame) box.addChild(slice9('pp_ui_frame', w, h), 0);
        var p = { node: node, box: box, w: w, h: h, cx: W / 2, cy: cy, W: W, H: H };
        p.close = function () {
            for (var i = 0; i < node._fixedLs.length; i++) unlisten(node._fixedLs[i]);
            node._fixedLs.length = 0;
            node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) p.title = title(box, o.title, 0, h / 2 - ((o.titleDY === undefined) ? 16.5 : o.titleDY), { size: o.titleSize });
        if (o.onClose) {
            var xb = new cc.Node(), xv = new cc.Node();
            xb.setContentSize(54, 54);
            xb.setAnchorPoint(0.5, 0.5);
            xv.setPosition(27, 27);
            xb.addChild(xv);
            xv.addChild(img('pp_ui_close'));
            xb.setPosition(w / 2 - 30.4, h / 2 - 21.5);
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
     * Nut popup (pill bong 9-slice: 'red' | 'lapis' | 'gold' | 'teal') rong w du, cao theo anh, chu serif.
     * Vang = chu nau dam (mockup NEXT HAND / PLAY AGAIN); con lai chu trang bong toi. Tra node nhu pill().
     */
    var BTN_H = { red: 58.4, lapis: 59, gold: 56.1, teal: 55.6 };
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        var gold = kind === 'gold';
        var q = { serif: true, size: o.size || 23, z: o.z,
                  color: o.color || (gold ? INK : cc.color(255, 255, 255)),
                  shadowColor: gold ? cc.color(255, 228, 150) : SH_POP, shDY: gold ? -1.2 : 2,
                  tx: o.tx || (kind === 'teal' ? 16 : 0), ty: (o.ty === undefined) ? 1.2 : o.ty };
        return pill(parent, 'pp_ui_btn_' + kind, label, w, o.h || BTN_H[kind], cb, q);
    }

    /**
     * Xu bay ve vi kieu Pharaoh (03/11 khuya, anh: "khi xem free coin ko thay sound tien bay ve" - xu TgKit 22 diem bay
     * thang, khong tieng): loe sang + sao bung tai diem nhan, ~1,8 lan so xu (10..20) dong xu Codex ankh ~46 diem XOAY
     * (scaleX), bung elip roi bay vong bezier ve vi; moi xu cham vi: nay vi (`bump`) + sao + tieng 'coin'.
     * `tg` = dich (mac dinh goc tren phai), `onLand` goi MOT lan khi xu dau cham vi (cap nhat so), z mac dinh tren popup.
     */
    function flyCoins(layer, fromX, fromY, count, tg, onLand, bump, z) {
        var ws = _winSize(layer);
        tg = tg || { x: ws.W - 60, y: ws.H - 30 };
        z = z || (((typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP : 900) + 5);
        var n = Math.max(10, Math.min(20, Math.round((count || 6) * 1.8)));
        var D = 46, k = D / IMG.pp_fx_coin.w, landed = false;
        var land = function () { if (!landed) { landed = true; if (onLand) onLand(); } };
        var ding = function () { if (typeof CardSnd !== 'undefined') CardSnd.play('coin'); };
        var gl = additive(img('pp_fx_orb')), gs = gl.getScale() * 1.6;
        gl.setPosition(fromX, fromY);
        gl.setScale(gs * 0.2);
        gl.setOpacity(0);
        layer.addChild(gl, z - 1);
        gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, gs * 1.1).easing(cc.easeSineOut()), cc.fadeTo(0.22, 230)),
                                 cc.spawn(cc.scaleTo(0.35, gs * 1.4), cc.fadeOut(0.35)), cc.removeSelf()));
        fx.stars(layer, fromX, fromY, z + 1, 9, 120, 0, 0.8);
        ding();
        for (var i = 0; i < n; i++) {
            (function (i) {
                var holder = new cc.Node();
                holder.setCascadeOpacityEnabled(true);
                holder.setPosition(fromX, fromY);
                holder.setScale(0.25);
                layer.addChild(holder, z + (i % 3));
                var c = img('pp_fx_coin');
                c.setScale(k);
                holder.addChild(c);
                // xoay: lat mat xu theo scaleX (lop ngoai cung la repeatForever), lech pha tung xu
                var ph = 0.14 + Math.random() * 0.08;
                c.setScaleX(k * (0.2 + Math.random() * 0.8));
                c.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, k * 0.12, k).easing(cc.easeSineIn()),
                                                         cc.scaleTo(ph, k, k).easing(cc.easeSineOut()))));
                var ang = (i / n) * Math.PI * 2 + Math.random() * 0.6, rad = 55 + Math.random() * 60;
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
                        ding();
                        if (bump) bump();
                        var st = additive(img('pp_fx_star')), s0 = st.getScale() * 0.55;
                        st.setPosition(tg.x, tg.y);
                        st.setScale(s0 * 0.3);
                        st.setRotation(Math.random() * 90);
                        layer.addChild(st, z + 3);
                        st.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.12, s0), cc.rotateBy(0.3, 90),
                                                          cc.sequence(cc.delayTime(0.12), cc.fadeOut(0.18))), cc.removeSelf()));
                    }),
                    cc.spawn(cc.fadeOut(0.10), cc.scaleTo(0.10, 0.3)),
                    cc.removeSelf()));
            })(i);
        }
        // phong ho: xu bi go som van cap nhat so
        layer.scheduleOnce(function () { land(); }, 0.30 + 0.10 + (n - 1) * 0.045 + 0.67 + 0.3);
    }

    /**
     * Anh sang lap lanh SAU cong den (03/11 khuya, anh: "gui leave game them hieu ung anh sang lap lanh sau cong"):
     * chum tia vang xoay cham + quang am tho nhe sau khung cong + sao nhay quanh cong - tat ca z DUOI cong (fx Codex).
     */
    function doorGlow(parent, x, y, z) {
        var r = additive(img('pp_fx_rays')), rs = r.getScale() * 0.9;
        r.setPosition(x, y);
        r.setScale(rs * 0.6);
        r.setOpacity(0);
        parent.addChild(r, z);
        r.runAction(cc.spawn(cc.fadeTo(0.5, 120), cc.scaleTo(0.5, rs).easing(cc.easeSineOut())));
        r.runAction(cc.repeatForever(cc.rotateBy(30, 360)));
        var ow = IMG.pp_fx_orb.w * PX;
        var g = additive(img('pp_fx_orb')), gx = g.getScale() * 250 / ow, gy = g.getScale() * 150 / ow;
        g.setPosition(x, y - 2);
        g.setScaleX(gx);
        g.setScaleY(gy);
        g.setOpacity(0);
        parent.addChild(g, z);
        g.runAction(cc.sequence(cc.fadeTo(0.35, 200), cc.callFunc(function () {
            g.runAction(cc.repeatForever(cc.sequence(
                cc.spawn(cc.fadeTo(1.1, 110).easing(cc.easeSineInOut()), cc.scaleTo(1.1, gx * 0.92, gy * 0.9).easing(cc.easeSineInOut())),
                cc.spawn(cc.fadeTo(1.1, 215).easing(cc.easeSineInOut()), cc.scaleTo(1.1, gx, gy).easing(cc.easeSineInOut())))));
        })));
        fx.twinkle(parent, x, y + 4, 270, 128, z, 0.2, 0, 0.7, 0.2);
    }

    /**
     * Hop hoi Pharaoh (mockup pp_leave): cartouche tieu de, hinh giua (`o.art` key pp_ui_*, mac dinh cua den;
     * null = khong hinh), dong phu trang serif, dong canh bao do, nut DO (yes) trai / LAM (no) phai, X = no.
     * o: { title, sub, warn, yes, no, art, onYes, onNo }. Tra p (popup).
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        var p = popup(layer, 478.6, 278.4, { title: o.title, onClose: no });
        var b = p.box;
        if (o.art !== null) {
            if (!o.art || o.art === 'pp_ui_door') doorGlow(b, 0.3, 36.7, 1);
            put(b, o.art || 'pp_ui_door', 0.3, 36.7, 2);
        }
        var subY = o.warn ? -25.2 : -37.5;
        if (o.sub) {
            var s = text(o.sub, 18.3, { serif: true, shadowColor: SH_POP });
            if (s.getContentSize().width > 420) s.setScale(420 / s.getContentSize().width);
            s.setPosition(0.6, subY);
            b.addChild(s, 3);
        }
        if (o.warn) {
            var wt = text(o.warn, 22.5, { serif: true, color: RED, shadowColor: SH_POP });
            if (wt.getContentSize().width > 420) wt.setScale(420 / wt.getContentSize().width);
            wt.setPosition(0.8, -49.8);
            b.addChild(wt, 3);
        }
        var yes = button(b, 'red', o.yes || 'LEAVE', 159.1, function () { p.close(); if (o.onYes) o.onYes(); });
        yes.setPosition(-88.6, -97.2);
        var nb = button(b, 'lapis', o.no || 'STAY', 158.6, function () { p.close(); no(); }, { size: 22.5 });
        nb.setPosition(90, -97);
        p.yes = yes;
        p.no = nb;
        return p;
    }

    return {
        unlisten: unlisten,
        DIR: DIR,
        PX: PX,
        MK: MK,
        INK: INK,
        RED: RED,
        fx: fx,
        title: title,
        popup: popup,
        button: button,
        askBox: askBox,
        flyCoins: flyCoins,
        IMG: IMG,
        FONT: FONT,
        FONT_B: FONT_B,
        SERIF: SERIF,
        TITLE: TITLE,
        AV_NAME: AV_NAME,
        AV_POOL: AV_POOL,
        AV_ME: AV_ME,
        FELT: FELT,
        BACK_NAME: BACK_NAME,
        install: install,
        uninstall: uninstall,
        MUSIC: MUSIC,
        music: music,
        /** Dang dung ao Pharaoh (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Them key IMG dung chung can doi anh khi o Pusoy (xem REMAP). Goi luc nap file. */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Dang ky them anh pp_* rieng (sanh, popup, shop, ban...). Goi luc nap file. */
        add: function (map) { for (var k in map) IMG[k] = map[k]; },
        img: img,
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
        /** Ten theo mat avatar ('pp_av_m_08' -> 'OSCAR'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^pp_/, '')] || ''; }
    };
})();
