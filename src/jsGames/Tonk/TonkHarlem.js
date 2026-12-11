/**
 * Tonk - TonkHarlem.js - bo ao HARLEM NIGHTS cua Tonk (anh duyet bo mockup 03/11/2026: "1b, chot lam luon di nhe").
 *
 * Tap nguoi choi Tonk: nguoi My goc Phi (research 03/11, docs/QUY_TRINH_RESKIN_GAME_BAI.md muc 16.1) - hostess, doi thu,
 * avatar deu nguoi My goc Phi; boi canh cau lac bo jazz Harlem 1930: son mai den + vang Art Deco + cam bourbon #E8772E.
 *
 * Moi anh nam o res/TonkHarlem/ (WebP, x1,8 px moi diem thiet ke), key `th_*` dang ky them vao TonkUi.IMG - key MOI,
 * khong de key nao cua 7 game bai kia.
 *
 * Tonk la CHU NHA cua TgKit.js / TonkUi.js / res/Tonk (vo Tongits Go dung chung 8 game) - van KHONG sua cac file do:
 * CdnUpdater chi nap moi duong dan MOT lan moi phien, game nao vao truoc thi ban cua game do thang. Nhung cho BAT BUOC
 * phai doi do dung chung (mat bai CardAssets, lung bai CardSkins, nen 5 ban, ten 8 lung / 5 ban, avatar 'avatar_me',
 * emoji) thi `install()` luc vao scene Tonk va `uninstall()` tra lai nguyen trang luc ra.
 *
 * File khac (sanh, cua hang, ban) dang ky anh rieng bang TonkHarlem.add({...}) / remap({...}) LUC NAP FILE (truoc khi
 * scene chay) - install() moi nap tat ca vao TonkUi. Khung giong PusoyPharaoh.js (chep KY THUAT, khong chep HINH).
 *
 * Mockup 1536x1024 co hai dai den; man game = cat (0, 80, 1536, 944) = 1536x864, 1,728 px moi diem.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
var TonkHarlem = (function () {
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


    var DIR = 'res/TonkHarlem/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (ban cat 1536x864) -> diem thiet ke

    var IMG = {
        // hieu ung anh sang trung tinh (bo Codex dung chung tu Gin Vegas / Pusoy: tia, vong song, sao, qua cau, bui, khoi)
        th_fx_burst: { f: 'fx/burst.webp', w: 256, h: 256, s: 2 },
        th_fx_ring: { f: 'fx/ring.webp', w: 256, h: 256 },
        th_fx_star: { f: 'fx/star.webp', w: 128, h: 128 },
        th_fx_orb: { f: 'fx/orb.webp', w: 128, h: 128 },
        th_fx_dust: { f: 'fx/dust.webp', w: 840, h: 189 },
        th_fx_lines: { f: 'fx/lines.webp', w: 200, h: 200, s: 2 },
        th_fx_puff0: { f: 'fx/puff0.webp', w: 120, h: 108 },
        th_fx_puff1: { f: 'fx/puff1.webp', w: 120, h: 103 },
        th_fx_puff2: { f: 'fx/puff2.webp', w: 120, h: 104 }
    };

    // 24 avatar tron nguoi My goc Phi (res/TonkHarlem/av, Codex) - ten di theo mat. WILSON / NIKKI / MARCUS la ten cua mockup.
    var AV_NAME = {
        av_f_01: 'NIKKI', av_f_02: 'KEISHA', av_f_03: 'MONIQUE', av_f_04: 'JASMINE', av_f_05: 'TASHA', av_f_06: 'IMANI',
        av_f_07: 'BRENDA', av_f_08: 'CHANTEL', av_f_09: 'DIANE', av_f_10: 'GLORIA', av_f_11: 'TIARA', av_f_12: 'VIVIAN',
        av_m_01: 'WILSON', av_m_02: 'MARCUS', av_m_03: 'ANDRE', av_m_04: 'DARNELL', av_m_05: 'REGGIE', av_m_06: 'CLARENCE',
        av_m_07: 'JAMAL', av_m_08: 'OTIS', av_m_09: 'LAMAR', av_m_10: 'CALVIN', av_m_11: 'TERRENCE', av_m_12: 'VERNON'
    };
    var AV_POOL = { f: [], m: [] };
    // Avatar cua minh: nguoi My goc Phi nhu mockup (bai hoc Gin: avatar minh phai co hinh nguoi, cat tron).
    var AV_ME = 'th_av_me';
    IMG.th_av_me = { f: 'av/av_me.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['th_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('th_' + k);
        }
    })();

    // id ni trong CardSkins.FELTS -> ban Harlem (giu id: do da mua van con). Thu tu = bac FREE..DIAMOND.
    var FELT = {
        casino: { bg: 'bg_harlem.webp', name: 'HARLEM NIGHTS' },
        green: { bg: 'bg_speakeasy.webp', name: 'SPEAKEASY' },
        garden: { bg: 'bg_blues.webp', name: 'MIDNIGHT BLUES' },
        carpet: { bg: 'bg_swing.webp', name: 'GOLDEN SWING' },
        ocean: { bg: 'bg_diamond.webp', name: 'DIAMOND JAZZ' }
    };
    // id lung trong CardSkins.BACKS -> ten lung Harlem (thu tu bay hang nhu Gin / Pusoy: red, paw, unicorn, cake...).
    var BACK_NAME = {
        red: 'HARLEM', paw: 'TRUMPET', unicorn: 'SAXOPHONE', cake: 'PIANO KEYS',
        shield: 'VINYL', xmas: 'SPOTLIGHT', dots: 'JAZZ QUEEN', diamond: 'DIAMOND DIVA'
    };
    var BG_W = 1600, BG_H = 900, BG_CAP = 430;     // nen 16:9; man rong hon chi gian dai giua

    /**
     * Key TonkUi.IMG DUNG CHUNG bi DOI ANH khi dang o Tonk Harlem (install luu ban goc, uninstall tra lai).
     * Gia tri = { f, w, h, ins? } trong res/TonkHarlem/, hoac chuoi = muon nguyen ban ghi cua key th_* khac.
     * File khac them bang TonkHarlem.remap({...}) luc nap file.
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
     * lai moi ban CDN moi -> `_fresh` = true -> lan install dau tien go sach anh Harlem khoi cache mot lan.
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
        } catch (e) { cc.log('TonkHarlem: go cache anh loi ' + e); }
    }

    // Atlas bai Harlem (res/TonkHarlem/cards.plist) co hay chua - ban dau dev co the chua co bo bai.
    function _hasFile(f) {
        try { return jsb.fileUtils.isFileExist(_path(f)); } catch (e) { return true; }
    }

    /**
     * Nhac nen Harlem (scratch-mh/card-audio/card_sound.py): sanh = swing big band 1930 (144 BPM), ban = jazz club dem
     * (84 BPM). `loop` = so mau vong / 32000 (card_sound.py in "vong ... mau"); file = vong + 1,5 s duoi.
     */
    var MUSIC = {
        lobby: { path: DIR + 'snd/m_lobby.ogg', loop: 2559923 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', loop: 2559635 / 32000, vol: 0.45 }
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
                    var f = cc.spriteFrameCache.getSpriteFrame('th_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
            CardSkins.backImgFrame = function (sk) {
                sk = sk || CardSkins.back();
                return cc.spriteFrameCache.getSpriteFrame('th_back_' + sk.id) || _saved.backImgFrame.call(CardSkins, sk);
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
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Tonk: tat nhac ngay
    }

    /** Sprite anh th_* dung co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    // Chu cua mockup Harlem (ban, HUD, popup, nut) la sans dam hinh hoc rong -> Montserrat ExtraBold; chu thuong trong
    // popup ("Back to the lobby - this match ends.") = Montserrat Bold. `serif` giu cho code chep tu Pusoy: = ExtraBold.
    var FONT = DIR + 'Montserrat-ExtraBold.ttf', FONT_B = DIR + 'Montserrat-Bold.ttf', SERIF = FONT, TITLE = FONT;

    /**
     * Chu co bong mo. Mac dinh Montserrat ExtraBold; `bold` = Montserrat Bold; `font` = duong dan rieng.
     * o: { color, ax, ay, shadow, shadowColor, outline, outlineW, shDY, font, serif }
     */
    function text(s, size, o) {
        o = o || {};
        var node = TonkUi.text(s, size, {
            font: o.font || (o.serif ? SERIF : (o.bold ? FONT_B : FONT)),
            color: o.color || cc.color(255, 255, 255),
            ax: o.ax, ay: o.ay,
            shadow: (o.shadow === undefined) ? true : o.shadow,
            shadowColor: o.shadowColor || cc.color(20, 8, 2),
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
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_harlem.webp');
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

    /** Khung 9-slice cho anh th_* ve o x1,8 (ins tinh theo px anh). */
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
     * Nut anh th_* (pill 9-slice khi co `ins`, khong thi anh nguyen co) + chu. Tra node (neo giua) co
     * setLabel / setEnabled / isEnabled / .lb (chu) / .vis (node hinh - gan them icon vao day).
     * o: { size, serif, bold, color, shadowColor, tx, ty, z, off (key anh luc tat), offColor, shDY }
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
                                            shadowColor: o.shadowColor || cc.color(30, 10, 2), shDY: o.shDY });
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

    /** Anh th_* dat vao `parent` tai (x, y), z. */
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
     * Hieu ung anh sang - anh Codex nen trong suot, tia / qua cau mo dan TRON nen xoay, phong to bao nhieu cung khong
     * lo mep. Moi ham tu gan node vao `parent` ngay (JSB nha node chua gan).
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
            var a = img('th_fx_burst'), b = img('th_fx_burst');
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
            var r = additive(img('th_fx_ring'));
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
                var sp = additive(img('th_fx_star'));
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
                var sp = additive(img('th_fx_star'));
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
            var o = additive(img('th_fx_orb')), ow = IMG.th_fx_orb.w * PX, bs = o.getScale();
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
            var d = img('th_fx_dust'), s0 = d.getScale() * w / (IMG.th_fx_dust.w * PX);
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
            var l = additive(img('th_fx_lines')), s0 = l.getScale() * k;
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
                var p = img('th_fx_puff' + (i % 3)), s0 = p.getScale() * (k || 1) * (0.7 + Math.random() * 0.5);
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
        /** Chop sang ca man (kem cam) luc `delay`. */
        flash: function (parent, Wd, Hd, z, peak, delay) {
            var f = new cc.LayerColor(cc.color(255, 236, 206, 0), Wd, Hd);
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

    // ---- bo popup (tonk-reskin-art/cut: tam Codex ip_leave / ip_confirm / ip_result / ip_broke / ip_menu cua mockup) ----
    // UI dien vao sau khi cat (ui/*.webp) - xem _UI duoi; file khac dung TonkHarlem.popup / title / button / askBox.
    // ins = px anh: khung giu nguyen 4 goc (quat Art Deco tren, hoa van cheo hai ben); nut chi gian khuc giua theo ngang.
    // Moi anh co 2 px le trong suot (cut_pop.py) - so do duoi da tinh le.
    var UI = {
        th_ui_frame: { f: 'ui/frame.webp', w: 835, h: 452, ins: [220, 130, 220, 80] },
        th_ui_plaque: { f: 'ui/plaque.webp', w: 595, h: 88 },
        th_ui_close: { f: 'ui/close.webp', w: 74, h: 74 },
        th_ui_btn_red: { f: 'ui/btn_red.webp', w: 316, h: 84, ins: [46, 0, 46, 0] },
        th_ui_btn_black: { f: 'ui/btn_black.webp', w: 316, h: 84, ins: [46, 0, 46, 0] },
        th_ui_btn_orange: { f: 'ui/btn_orange.webp', w: 320, h: 84, ins: [46, 0, 46, 0] },
        th_ui_btn_plum: { f: 'ui/btn_plum.webp', w: 383, h: 99, ins: [46, 0, 120, 0] },   // huy hieu video ben phai
        // 10/11 (popup NOT ENOUGH COINS khop demo): Codex tach btn_plum thanh pill man TRON + huy hieu rieng -> [chu + huy hieu]
        // xep thanh MOT cum can giua mat nut (huy hieu ve san o dau phai thi khe chu - huy hieu qua rong)
        th_ui_btn_plumv: { f: 'ui/btn_plum_plain.webp', w: 386, h: 99, ins: [46, 0, 46, 0] },
        th_ui_vid_badge: { f: 'ui/vid_badge.webp', w: 60, h: 50 },     // phan nhin thay 54 x 44 px (le 3 px)
        th_ui_door: { f: 'ui/door.webp', w: 424, h: 239 },          // cua club (LEAVE GAME?)
        // 03/11: them dong SOUND (anh: "ok nhe, them di") - Codex ve lai bang 4 dong (loa) + cong tac bat / tat
        th_ui_menu4: { f: 'ui/menu4.webp', w: 415, h: 464 },
        th_ui_sw_on: { f: 'ui/sw_on.webp', w: 154, h: 89 },
        th_ui_sw_off: { f: 'ui/sw_off.webp', w: 154, h: 88 },
        // hop vang rong (OUT OF COINS). 10/11 Codex ve lai cung hop, cung co: quang + tia nam tron trong anh, nen trong suot
        // (truoc: quang bi chat o mep anh -> lo hinh chu nhat toi quanh hop)
        th_ui_case: { f: 'ui/case.webp', w: 469, h: 302 }
    };
    (function () { for (var k in UI) IMG[k] = UI[k]; })();
    var INK = cc.color(255, 236, 196), RED = cc.color(255, 92, 72), SH_POP = cc.color(16, 6, 0);
    var ORANGE = cc.color(232, 119, 46), GOLD = cc.color(246, 196, 92);
    var DIM = 178;              // man toi sau popup (~30 % sang con lai, nhu mockup tk_leave)
    // Hinh hoc bo popup (du), do tren mockup tk_leave (khung 462 x 249 du + le): tam bang ten 18,7 du duoi mep tren khung
    // (tinh ca quat), chu tieu de cao hon tam anh bang ten 3,4 du (long den cua bang ten lech len); nut X tam cach mep
    // phai 33,2 / mep tren 40,7 (nam tren goc panel duoi quat, khong de len quat).
    var POP = {
        titleDY: 18.7, closeDX: 33.2, closeDY: 40.7, plqIn: 250, plqTY: 3.4,
        plqCut: [[0, 72], [72, 150], [150, 445], [445, 523], [523, 595]],   // px anh: dau / gian / giua / gian / dau
        btnH: { orange: 46.7, plum: 55, plumv: 55, black: 46.7, red: 46.7 },
        plumTX: -20             // chu nut man lech trai nhuong cho huy hieu video
    };

    function title(parent, s, x, y, o) {
        o = o || {};
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || 22.5, { color: o.color || INK, shadowColor: SH_POP, shDY: 2 });
        t.setPosition(0, (o.ty === undefined) ? POP.plqTY : o.ty);
        node.addChild(t, 1);
        var a = IMG.th_ui_plaque;
        var build = function () {
            bar.removeAllChildren(true);
            if (!a) return;
            var cut = POP.plqCut;
            if (!cut) { var sp0 = img('th_ui_plaque'); bar.addChild(sp0); return; }
            var tex = cc.textureCache.addImage(_path(a.f));
            var ext = Math.max(0, t.getContentSize().width - POP.plqIn) / PX, i;
            var tot = a.w + ext, cx = -tot / 2;
            for (i = 0; i < cut.length; i++) {
                var c = cut[i], w = c[1] - c[0], add = (i === 1 || i === 3) ? ext / 2 : 0;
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
     * Popup Harlem: man toi + khung son mai den vien vang Art Deco (9-slice th_ui_frame) w x h du tam (W/2, o.cy | H/2),
     * bang ten `o.title` de len mep tren, nut X goc tren-phai khi co `o.onClose`.
     * Cham nhu TonkUi.popup: listener UU TIEN CO DINH (-50 man toi, -60 nut qua box._fixedLs), close() go het.
     * Moi thu dat trong `box` (goc = tam khung). Tra { node, box, w, h, cx, cy, close, title, onBack }.
     * o: { title, titleSize, titleDY, onClose, onBack, z, cy, dx, dim, noFrame, k (co ca khung) }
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
        if (!o.noFrame && IMG.th_ui_frame) box.addChild(slice9('th_ui_frame', w, h), 0);
        var p = { node: node, box: box, w: w, h: h, cx: W / 2, cy: cy, W: W, H: H };
        p.close = function () {
            for (var i = 0; i < node._fixedLs.length; i++) unlisten(node._fixedLs[i]);
            node._fixedLs.length = 0;
            node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) p.title = title(box, o.title, 0, h / 2 - ((o.titleDY === undefined) ? POP.titleDY : o.titleDY),
                                     { size: o.titleSize });
        if (o.onClose && IMG.th_ui_close) {
            var xb = new cc.Node(), xv = new cc.Node();
            xb.setContentSize(54, 54);
            xb.setAnchorPoint(0.5, 0.5);
            xv.setPosition(27, 27);
            xb.addChild(xv);
            xv.addChild(img('th_ui_close'));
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
     * Nut popup (pill bong 9-slice: 'orange' tich cuc | 'plum' video | 'black' trung tinh | 'red' huy) rong w du,
     * cao theo anh. Chu trang bong toi; 'black' chu vang kem (mockup CANCEL / STAY / LOBBY). Tra node nhu pill().
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        var q = { size: o.size || 22, z: o.z,
                  color: o.color || (kind === 'black' ? GOLD : cc.color(255, 255, 255)),
                  shadowColor: SH_POP, shDY: 2,
                  tx: o.tx || (kind === 'plum' ? POP.plumTX : 0), ty: (o.ty === undefined) ? 1.2 : o.ty };
        // Nut ve dung CAO anh (9-slice chi gian ngang); can cao khac thi co CA nut (khong ep doc vien vang).
        var h0 = POP.btnH[kind] || 46.7, k = o.h ? o.h / h0 : 1;
        var n = pill(parent, 'th_ui_btn_' + kind, label, w / k, h0, cb, q);
        if (k !== 1) n.setScale(k);
        return n;
    }

    /**
     * Hop hoi Harlem (mockup tk_leave): bang ten tieu de, hinh giua (`o.art` key th_ui_*, mac dinh cua club; null =
     * khong hinh), dong phu trang, dong canh bao do, nut DO (yes) trai / DEN (no) phai, X = no.
     * o: { title, sub, warn, yes, no, art, onYes, onNo, yesKind, noKind }. Tra p (popup).
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        // mockup tk_leave: khung 464 x 251 du, tam thap hon giua man 27 du; cua tam +36; chu phu -21,4, canh bao -42,5;
        // hai nut rong 175,6 tam (-90,8 / +90,3, -80).
        // 05/11 (anh soat hop confirm: chu canh bao sat nut): khung cao them 12 (moi mep 6), nut ha 6, cua + hai dong chu
        // nang 2,5 -> canh bao cach dinh nut ~11 diem.
        var ws0 = _winSize(layer);
        var p = popup(layer, 463.9, 263.1, { title: o.title, onClose: no, cy: ws0.H / 2 - 27.2 });
        var b = p.box;
        if (o.art !== null && IMG[o.art || 'th_ui_door']) put(b, o.art || 'th_ui_door', 0, 38.5, 2);
        var subY = o.warn ? -18.9 : -30.5;
        if (o.sub) {
            var s = text(o.sub, 17.5, { bold: true, shadowColor: SH_POP });
            if (s.getContentSize().width > 400) s.setScale(400 / s.getContentSize().width);
            s.setPosition(0, subY);
            b.addChild(s, 3);
        }
        if (o.warn) {
            var wt = text(o.warn, 19, { color: RED, shadowColor: SH_POP });
            if (wt.getContentSize().width > 400) wt.setScale(400 / wt.getContentSize().width);
            wt.setPosition(0, -40);
            b.addChild(wt, 3);
        }
        var yes = button(b, o.yesKind || 'red', o.yes || 'LEAVE', 175.6, function () { p.close(); if (o.onYes) o.onYes(); });
        yes.setPosition(-90.8, -85.6);
        var nb = button(b, o.noKind || 'black', o.no || 'STAY', 175.6, function () { p.close(); no(); });
        nb.setPosition(90.3, -86.1);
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
        ORANGE: ORANGE,
        GOLD: GOLD,
        SH_POP: SH_POP,
        POP: POP,
        fx: fx,
        title: title,
        popup: popup,
        button: button,
        askBox: askBox,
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
        /** Dang dung ao Harlem (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Them key IMG dung chung can doi anh khi o Tonk (xem REMAP). Goi luc nap file. */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Dang ky them anh th_* rieng (sanh, popup, shop, ban...). Goi luc nap file. */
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
        /** Ten theo mat avatar ('th_av_m_01' -> 'WILSON'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^th_/, '')] || ''; }
    };
})();
