/**
 * Tongits - TongitsFiesta.js - bo ao FIESTA GRANDE cua Tongits (anh duyet bo mockup 03/11/2026: "Ok nhe" - 39 tam
 * FIESTA GRANDE + 21 tam FIGHT v2 "mot mau moi trang thai").
 *
 * Tap nguoi choi Tongits: nguoi Philippines (research 03/11, docs/QUY_TRINH_RESKIN_GAME_BAI.md muc 16.3) - hostess, doi
 * thu, avatar deu nguoi Philippines; boi canh le hoi fiesta: ni do FIESTA RED #D7263D + go narra cham + vang + day co
 * banderitas. Mau trang thai FIGHT (anh chot 03/11): FIGHT!! vang | CHALLENGE do tham | FOLD xanh | BURNED than | nghi kem.
 *
 * Moi anh nam o res/TongitsFiesta/ (WebP, x1,8 px moi diem thiet ke), key `tf_*` dang ky them vao TonkUi.IMG - key MOI,
 * khong de key nao cua 7 game bai kia.
 *
 * KHONG sua do dung chung TgKit.js / TonkUi.js / CardKit / res/Tonk: CdnUpdater chi nap moi duong dan MOT lan moi phien,
 * game nao vao truoc thi ban cua game do thang. Cho BAT BUOC phai doi do dung chung (mat bai CardAssets, lung bai
 * CardSkins, nen 5 ban, ten 8 lung / 5 ban, avatar 'avatar_me', anh FIGHT fight_*) thi `install()` luc vao scene Tongits
 * va `uninstall()` tra lai nguyen trang luc ra.
 *
 * File khac (sanh, cua hang, ban) dang ky anh rieng bang TongitsFiesta.add({...}) / remap({...}) LUC NAP FILE (truoc khi
 * scene chay) - install() moi nap tat ca vao TonkUi. Khung chep tu TonkHarlem.js (chep KY THUAT, khong chep HINH).
 *
 * Mockup 1536x1024 co hai dai den; man game = cat (0, 80, 1536, 944) = 1536x864, 1,728 px moi diem.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
var TongitsFiesta = (function () {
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


    var DIR = 'res/TongitsFiesta/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (ban cat 1536x864) -> diem thiet ke

    var IMG = {
        // hieu ung anh sang trung tinh (bo Codex dung chung tu Gin Vegas / Pusoy / Tonk: tia, vong song, sao, qua cau, bui, khoi)
        tf_fx_burst: { f: 'fx/burst.webp', w: 256, h: 256, s: 2 },
        tf_fx_ring: { f: 'fx/ring.webp', w: 256, h: 256 },
        tf_fx_star: { f: 'fx/star.webp', w: 128, h: 128 },
        tf_fx_orb: { f: 'fx/orb.webp', w: 128, h: 128 },
        tf_fx_dust: { f: 'fx/dust.webp', w: 840, h: 189 },
        tf_fx_lines: { f: 'fx/lines.webp', w: 200, h: 200, s: 2 },
        tf_fx_puff0: { f: 'fx/puff0.webp', w: 120, h: 108 },
        tf_fx_puff1: { f: 'fx/puff1.webp', w: 120, h: 103 },
        tf_fx_puff2: { f: 'fx/puff2.webp', w: 120, h: 104 },
        // dong xu Fiesta don (Codex 03/11, hoa sampaguita noi) - xu bay ve vi (luat 20)
        tf_fx_coin: { f: 'fx/coin.webp', w: 96, h: 96 }
    };

    // 24 avatar tron nguoi Philippines (res/TongitsFiesta/av, Codex) - ten di theo mat. LIZA / JUN la ten cua mockup.
    var AV_NAME = {
        av_f_01: 'LIZA', av_f_02: 'MARICEL', av_f_03: 'JOY', av_f_04: 'KRISTINE', av_f_05: 'ANGELICA', av_f_06: 'RIZA',
        av_f_07: 'CHARMAINE', av_f_08: 'LOVELY', av_f_09: 'JASMIN', av_f_10: 'DIANNE', av_f_11: 'BEA', av_f_12: 'CAMILLE',
        av_m_01: 'JUN', av_m_02: 'PAOLO', av_m_03: 'RICO', av_m_04: 'JOMAR', av_m_05: 'DANILO', av_m_06: 'BONG',
        av_m_07: 'MARVIN', av_m_08: 'JOEL', av_m_09: 'ARNEL', av_m_10: 'RODEL', av_m_11: 'CARLO', av_m_12: 'NONOY'
    };
    var AV_POOL = { f: [], m: [] };
    // Avatar cua minh: chang trai Philippines nhu mockup (bai hoc Gin: avatar minh phai co hinh nguoi, cat tron).
    var AV_ME = 'tf_av_me';
    IMG.tf_av_me = { f: 'av/av_me.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['tf_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('tf_' + k);
        }
    })();

    // id ni trong CardSkins.FELTS -> ban Fiesta (giu id: do da mua van con). Thu tu = bac FREE..DIAMOND (mockup shop).
    var FELT = {
        casino: { bg: 'bg_fiesta.webp', name: 'FIESTA GRANDE' },
        green: { bg: 'bg_intramuros.webp', name: 'INTRAMUROS' },
        garden: { bg: 'bg_pasko.webp', name: 'PASKO NIGHTS' },
        carpet: { bg: 'bg_sinulog.webp', name: 'SINULOG GOLD' },
        ocean: { bg: 'bg_singkil.webp', name: 'SINGKIL ROYAL' }
    };
    // id lung trong CardSkins.BACKS -> ten lung Fiesta (thu tu bay hang nhu Gin / Pusoy / Tonk: red, paw, unicorn...).
    var BACK_NAME = {
        red: 'FIESTA', paw: 'SAMPAGUITA', unicorn: 'BANIG', cake: 'CAPIZ',
        shield: 'PAROL', xmas: 'SARIMANOK', dots: 'MARIA CLARA', diamond: 'GOLDEN PEARL'
    };
    var BG_W = 1600, BG_H = 900, BG_CAP = 430;
    // tem hoa tiet giua vien moi nen: [file, y mep tren tinh tu mep tren anh nen (px)] (deck/cut_bg.py)
    var CREST = {
        'bg_fiesta.webp': [['bgc_fiesta_t.webp', 0], ['bgc_fiesta_b.webp', 871]],
        'bg_intramuros.webp': [['bgc_intramuros_t.webp', 0]],
        'bg_pasko.webp': [['bgc_pasko_t.webp', 0], ['bgc_pasko_b.webp', 863]],
        'bg_sinulog.webp': [['bgc_sinulog_t.webp', 0], ['bgc_sinulog_b.webp', 861]],
        'bg_singkil.webp': [['bgc_singkil_t.webp', 0], ['bgc_singkil_b.webp', 866]]
    };     // nen 16:9; man rong hon chi gian dai giua

    /**
     * Key TonkUi.IMG DUNG CHUNG bi DOI ANH khi dang o Tongits Fiesta (install luu ban goc, uninstall tra lai).
     * Gia tri = { f, w, h, ins? } trong res/TongitsFiesta/, hoac chuoi = muon nguyen ban ghi cua key tf_* khac.
     * File khac them bang TongitsFiesta.remap({...}) luc nap file.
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
     * lai moi ban CDN moi -> `_fresh` = true -> lan install dau tien go sach anh Fiesta khoi cache mot lan.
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
            for (k in CREST) for (var j = 0; j < CREST[k].length; j++) drop(_path(CREST[k][j][0]));
        } catch (e) { cc.log('TongitsFiesta: go cache anh loi ' + e); }
    }

    // Atlas bai Fiesta (res/TongitsFiesta/cards.plist) co hay chua - ban dau dev co the chua co bo bai.
    function _hasFile(f) {
        try { return jsb.fileUtils.isFileExist(_path(f)); } catch (e) { return true; }
    }

    /**
     * Nhac nen Fiesta: sanh / ban (ZPS 04/11, card-audio/card_sound2.py): sanh = le hoi rondalla 124 BPM x 40 o, ban =
     * toi nhiet doi 90 BPM x 29 o. File = vong `loop` giay + 1,5 s duoi; `loop` = so mau vong / 32000. Thieu file thi
     * `music()` IM LANG, khong bao loi.
     */
    var MUSIC = {
        lobby: { path: DIR + 'snd/m_lobby.ogg', loop: 2477376 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', loop: 2474547 / 32000, vol: 0.45 }
    };
    /** Phat nhac `where` ('lobby' | 'table'); thieu CardSnd (ban cu) hoac CHUA CO file nhac thi im (khong loi). */
    function music(where) {
        var t = MUSIC[where];
        if (!t || !t.loop || typeof CardSnd === 'undefined') return;
        if (!_hasFile(t.path.substr(DIR.length))) return;
        CardSnd.music(t, t.vol);
    }

    /**
     * Tieng RIENG ao Fiesta (ZPS 04/11): res/TongitsFiesta/snd/s_<ten>.ogg. CardSnd.play chi phat 21 tieng chung nen
     * tieng rieng phat o day, cung kieu CardSnd: theo cong tac SFX (CardSnd.isOn), chi native, nap san (preloadEffect)
     * luc install, chan lap trong `SFX[ten]` ms, thieu file thi im. Tra true neu da phat.
     *   fight: trong lon + vut - khoanh khac FIGHT!! / CHALLENGE (TongitsFiestaShow.js, moc TongitsFightPanel.show).
     */
    var SFX = { fight: 120 };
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
                    var f = cc.spriteFrameCache.getSpriteFrame('tf_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
            CardSkins.backImgFrame = function (sk) {
                sk = sk || CardSkins.back();
                return cc.spriteFrameCache.getSpriteFrame('tf_back_' + sk.id) || _saved.backImgFrame.call(CardSkins, sk);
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
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Tongits: tat nhac ngay
    }

    /** Sprite anh tf_* dung co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    // Chu cua mockup Fiesta (ban, HUD, popup, nut: "MELD", "STAKE", "YOUR WALLET:") la sans dam hinh hoc rong ->
    // Montserrat ExtraBold; chu thuong = Montserrat Bold. `serif` giu cho code chep tu Pusoy / Tonk: = ExtraBold.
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
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_fiesta.webp');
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
        // 03/11 (deck): hoa tiet GIUA vien (huy hieu, co, hoa...) tach thanh tem rieng dat giua, giu nguyen co - man rong
        // gian dai giua nen tron (chi ni + vien tron) ma hoa tiet khong meo.
        var cr = CREST[f.substr(DIR.length)] || [], cw = sp.getContentSize().width;
        for (var i = 0; i < cr.length; i++) {
            if (!_hasFile(cr[i][0])) continue;
            var c = new cc.Sprite(_path(cr[i][0]));
            c.setAnchorPoint(0.5, 1);
            c.setPosition(cw / 2, BG_H - cr[i][1]);
            sp.addChild(c, 1);
        }
        return sp;
    }

    /** Khung 9-slice cho anh tf_* ve o x1,8 (ins tinh theo px anh). */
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
     * Nut anh tf_* (pill 9-slice khi co `ins`, khong thi anh nguyen co) + chu. Tra node (neo giua) co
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

    /** Anh tf_* dat vao `parent` tai (x, y), z. */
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
            var a = img('tf_fx_burst'), b = img('tf_fx_burst');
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
            var r = additive(img('tf_fx_ring'));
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
                var sp = additive(img('tf_fx_star'));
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
                var sp = additive(img('tf_fx_star'));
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
            var o = additive(img('tf_fx_orb')), ow = IMG.tf_fx_orb.w * PX, bs = o.getScale();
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
            var d = img('tf_fx_dust'), s0 = d.getScale() * w / (IMG.tf_fx_dust.w * PX);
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
            var l = additive(img('tf_fx_lines')), s0 = l.getScale() * k;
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
                var p = img('tf_fx_puff' + (i % 3)), s0 = p.getScale() * (k || 1) * (0.7 + Math.random() * 0.5);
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

    // ---- bo popup (tongits-reskin-art/cut: tam Codex tach tu mockup tgf_leave_f / tgf_confirm / tgf_result_f ...) ----
    // Kich thuoc / ins dien sau khi cat (ui/*.webp). File khac dung TongitsFiesta.popup / title / button / askBox.
    // Khung: nhung do Fiesta + vien go narra cham + chi vang + hoa sampaguita 4 goc + day co banderitas mep tren.
    // Nut theo vai (mockup POPUP): 'red' tich cuc (CONFIRM, CLAIM, BUY, PLAY AGAIN, NEXT HAND) | 'purple' video (x2) |
    // 'wood' trung tinh (CANCEL, CLOSE, LOBBY, STAY - chu kem) | 'char' huy (LEAVE - than den, chu do nhat).
    var UI = {
        tf_ui_frame: { f: 'ui/frame.webp', w: 801, h: 497, ins: [120, 110, 120, 110] },   // 442,7 x 273,7 du o mockup
        tf_ui_plaque: { f: 'ui/plaque.webp', w: 522, h: 100 },
        tf_ui_bunting: { f: 'ui/bunting.webp', w: 419, h: 54 },     // day co duoi bang ten
        tf_ui_close: { f: 'ui/close.webp', w: 80, h: 80 },
        tf_ui_btn_red: { f: 'ui/btn_red.webp', w: 309, h: 101, ins: [54, 0, 54, 0] },
        tf_ui_btn_wood: { f: 'ui/btn_wood.webp', w: 309, h: 101, ins: [54, 0, 54, 0] },
        tf_ui_btn_char: { f: 'ui/btn_char.webp', w: 289, h: 97, ins: [52, 0, 52, 0] },
        // anh 04/11 v4 ("text btn x2 video chua vao giua"): than tim KHONG huy hieu (Codex xoa) + huy hieu video RIENG
        // (tf_ui_vid) - huy hieu + chu canh giua lam MOT cum trong long nut (vidLay); r2/cut_plum.py
        tf_ui_btn_purple: { f: 'ui/btn_purple.webp', w: 461, h: 101, ins: [54, 0, 54, 0] },
        tf_ui_vid: { f: 'ui/vid.webp', w: 65, h: 49 },
        tf_ui_door: { f: 'ui/door.webp', w: 194, h: 174 },          // cua go cham (LEAVE GAME?)
        tf_ui_menu4: { f: 'ui/menu4.webp', w: 375, h: 437 },        // menu 4 dong, chi icon (mockup tgv_e1)
        tf_ui_sw_on: { f: 'ui/sw_on.webp', w: 194, h: 113 },        // cong tac (to tgv_sw) - co nho theo hang menu
        tf_ui_sw_off: { f: 'ui/sw_off.webp', w: 194, h: 113 },
        tf_ui_case: { f: 'ui/case.webp', w: 231, h: 195 },          // ruong go rong (OUT OF COINS)
        tf_ui_star_on: { f: 'ui/star_on.webp', w: 81, h: 78 },      // sao do kho (TRY AN EASIER TABLE?)
        tf_ui_star_off: { f: 'ui/star_off.webp', w: 82, h: 78 }
    };
    (function () { for (var k in UI) IMG[k] = UI[k]; })();
    var INK = cc.color(255, 240, 214), RED = cc.color(255, 120, 110), SH_POP = cc.color(40, 6, 8);
    var FRED = cc.color(215, 38, 61), GOLD = cc.color(255, 212, 92), CREAM = cc.color(255, 236, 200);
    var ORANGE = FRED;          // ten cu cua code chep tu Tonk
    var DIM = 153;              // man toi sau popup ~60 % (mockup POPUP: "dimmed by a ~60% dark veil")
    // Hinh hoc bo popup (du), do tren mockup tgf_leave_f (khung 442,7 x 273,7 du): tam bang ten 4,1 du duoi mep tren
    // khung (bang ten ngoi DE LEN vien tren), day co tam 42 du duoi mep tren; nut X tam cach mep phai 35,6 / mep tren 9.
    var POP = {
        titleDY: 4.1, closeDX: 35.6, closeDY: 9.0, plqIn: 200, plqTY: 1.5, buntDY: 42,
        plqCut: [[0, 64], [64, 200], [200, 322], [322, 458], [458, 522]],   // px anh: dau / gian / giua / gian / dau
        btnH: { red: 56.1, purple: 56.1, wood: 56.1, char: 53.9 },
        vidGap: 6               // khe huy hieu video - chu (du, trong nut co goc)
    };

    function title(parent, s, x, y, o) {
        o = o || {};
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || 27, { color: o.color || INK, shadowColor: SH_POP, shDY: 2 });
        t.setPosition(0, (o.ty === undefined) ? POP.plqTY : o.ty);
        node.addChild(t, 1);
        var a = IMG.tf_ui_plaque;
        var build = function () {
            bar.removeAllChildren(true);
            if (!a) return;
            var cut = POP.plqCut;
            if (!cut) { var sp0 = img('tf_ui_plaque'); bar.addChild(sp0); return; }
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
     * Popup Fiesta: man toi + khung nhung do vien go narra cham (9-slice tf_ui_frame) w x h du tam (W/2, o.cy | H/2),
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
        if (!o.noFrame && IMG.tf_ui_frame) box.addChild(slice9('tf_ui_frame', w, h), 0);
        var p = { node: node, box: box, w: w, h: h, cx: W / 2, cy: cy, W: W, H: H };
        p.close = function () {
            for (var i = 0; i < node._fixedLs.length; i++) unlisten(node._fixedLs[i]);
            node._fixedLs.length = 0;
            node.removeFromParent(true);
        };
        node.closePopup = p.close;
        if (o.title) {
            p.title = title(box, o.title, 0, h / 2 - ((o.titleDY === undefined) ? POP.titleDY : o.titleDY),
                            { size: o.titleSize });
            // day co banderitas treo duoi bang ten (mockup POPUP) - o.noBunting de tat
            if (!o.noBunting && IMG.tf_ui_bunting) put(box, 'tf_ui_bunting', 0, h / 2 - POP.buntDY, 4);
        }
        if (o.onClose && IMG.tf_ui_close) {
            var xb = new cc.Node(), xv = new cc.Node();
            xb.setContentSize(54, 54);
            xb.setAnchorPoint(0.5, 0.5);
            xv.setPosition(27, 27);
            xb.addChild(xv);
            xv.addChild(img('tf_ui_close'));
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
     * Nut popup (pill bong 9-slice: 'red' tich cuc | 'purple' video | 'wood' trung tinh | 'char' huy) rong w du,
     * cao theo anh. Chu trang bong toi; 'wood' chu kem (CANCEL / STAY / LOBBY), 'char' chu do nhat (LEAVE).
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        var q = { size: o.size || 22, z: o.z,
                  color: o.color || (kind === 'wood' ? CREAM : (kind === 'char' ? RED : cc.color(255, 255, 255))),
                  shadowColor: SH_POP, shDY: 2,
                  tx: o.tx || 0, ty: (o.ty === undefined) ? 1.2 : o.ty };
        // Nut ve dung CAO anh (9-slice chi gian ngang); can cao khac thi co CA nut (khong ep doc vien vang).
        var h0 = POP.btnH[kind] || 46.7, k = o.h ? o.h / h0 : 1;
        var n = pill(parent, 'tf_ui_btn_' + kind, label, w / k, h0, cb, q);
        if (k !== 1) n.setScale(k);
        if (kind === 'purple' && IMG.tf_ui_vid) {
            n.tfVid = img('tf_ui_vid');
            n.vis.addChild(n.tfVid, 1);
            var set0 = n.setLabel;
            n.setLabel = function (s) { set0(s); vidLay(n, n.lb); };
            vidLay(n, n.lb);
        }
        return n;
    }

    /**
     * Nut video: huy hieu `n.tfVid` + nhan `lb` (cung trong n.vis) canh giua thanh MOT cum o tam long nut (anh 04/11 v4).
     * Nhan co the da bi co (setScale) - do theo be ngang hien thi.
     */
    function vidLay(n, lb) {
        if (!n || !n.tfVid || !lb) return;
        var bw = IMG.tf_ui_vid.w * PX, tw = lb.getContentSize().width * lb.getScaleX(), g = POP.vidGap;
        var x0 = -(bw + g + tw) / 2;
        n.tfVid.setPosition(x0 + bw / 2, lb.getPositionY() - 0.4);
        lb.setPositionX(x0 + bw + g + tw / 2);
    }

    /**
     * Hop hoi Fiesta (mockup tgf_leave_f): bang ten tieu de, hinh giua (`o.art` key tf_ui_*, mac dinh cua go; null =
     * khong hinh), dong phu trang, dong canh bao do, nut THAN (yes, LEAVE) trai / GO (no, STAY) phai, X = no.
     * o: { title, sub, warn, yes, no, art, onYes, onNo, yesKind, noKind }. Tra p (popup).
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        // mockup tgf_leave_f: khung 442,7 x 273,7 du, tam thap hon giua man 2,6 du; cua tam +37,6; dong canh bao -36,2;
        // hai nut rong 158,6 tam (-86,5 / +85,3, -78,8).
        var ws0 = _winSize(layer);
        var p = popup(layer, 442.7, 273.7, { title: o.title, onClose: no, cy: ws0.H / 2 - 2.6 });
        var b = p.box;
        if (o.art !== null && IMG[o.art || 'tf_ui_door']) {
            // luat 19 (anh 03/11: "gui leave game them hieu ung anh sang lap lanh sau cong"): quang am tho + sao nhay SAU cua
            var glow = additive(img('tf_fx_orb'));
            var g0 = glow.getScale() * 2.3;           // quang to hon cua (108 du) de ho sang quanh vien cua
            glow.setPosition(0, 37.6);
            glow.setScale(g0 * 0.6);
            glow.setOpacity(0);
            glow.setColor(cc.color(255, 214, 120));
            b.addChild(glow, 1);
            glow.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.35, 200), cc.scaleTo(0.35, g0)), cc.callFunc(function () {
                glow.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(1.1, g0 * 1.12), cc.fadeTo(1.1, 150)),
                                                            cc.spawn(cc.scaleTo(1.1, g0), cc.fadeTo(1.1, 210)))));
            })));
            fx.twinkle(b, 0, 40, 150, 110, 1, 0.22, 0, 0.8, 0.3);
            put(b, o.art || 'tf_ui_door', 0, 37.6, 2);
        }
        var subY = o.warn ? -20 : -36.2;
        if (o.sub) {
            var s = text(o.sub, 17.5, { bold: true, shadowColor: SH_POP });
            if (s.getContentSize().width > 390) s.setScale(390 / s.getContentSize().width);
            s.setPosition(0, subY);
            b.addChild(s, 3);
        }
        if (o.warn) {
            var wt = text(o.warn, 19, { color: RED, shadowColor: SH_POP });
            if (wt.getContentSize().width > 390) wt.setScale(390 / wt.getContentSize().width);
            wt.setPosition(0, -36.2);
            b.addChild(wt, 3);
        }
        var yes = button(b, o.yesKind || 'char', o.yes || 'LEAVE', 158.6, function () { p.close(); if (o.onYes) o.onYes(); });
        yes.setPosition(-86.5, -78.7);
        var nb = button(b, o.noKind || 'wood', o.no || 'STAY', 158.6, function () { p.close(); no(); });
        nb.setPosition(85.3, -79.0);
        p.yes = yes;
        p.no = nb;
        return p;
    }

    /**
     * Luat 20 (anh 03/11 khuya: "Gold bay ... hoi nho, cho to hon va bay feeling da hon"; "khi xem free coin, ko thay
     * sound tien bay ve"): xu bay Fiesta thay TgKit `_flyCoins` (chong xu 22 diem, bay thang) - chep GinVegas.flyCoins.
     *   1. loe sang + sao bung tai cho nhan;
     *   2. tung dong xu 46 diem (`n` ~1,8 lan so cu, 10..20) BUNG ra vong elip, nay to roi ve co, xoay lat lien tuc;
     *   3. lan luot bay CONG (bezier vong len) ve `tg`, nho dan; moi dong cham dich: sao + `bump()` + tieng xu.
     * `onLand` goi MOT lan khi dong dau cham dich. Thieu anh xu (ban cu) thi goi onLand ngay.
     */
    // `slow` (>= 1, tuy chon): keo dai bung / cho / bay (STOCK OUT anh 04/11 v4 "dien hoi nhanh")
    function flyCoins(layer, fromX, fromY, count, tg, onLand, bump, z, slow) {
        var SL = (slow && slow > 1) ? slow : 1;
        tg = tg || { x: (layer.W || cc.winSize.width) - 60, y: (layer.H || cc.winSize.height) - 30 };
        z = z || ((typeof CardTable !== 'undefined' && CardTable.Z_POPUP) ? CardTable.Z_POPUP + 5 : 905);
        var landed = false;
        var land = function () {
            if (!landed) { landed = true; if (onLand) onLand(); }
        };
        if (!IMG.tf_fx_coin || !_hasFile(IMG.tf_fx_coin.f)) { land(); return; }
        var n = Math.max(10, Math.min(20, Math.round((count || 6) * 1.8)));
        var D = 46, k = D / (IMG.tf_fx_coin.w * PX);
        var snd = function () { if (typeof CardSnd !== 'undefined') CardSnd.play('coin'); };
        var gl = additive(img('tf_fx_orb'));
        var gs = gl.getScale() * 1.6;
        gl.setColor(cc.color(255, 214, 110));
        gl.setPosition(fromX, fromY);
        gl.setScale(gs * 0.2);
        layer.addChild(gl, z - 1);
        gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, gs * 1.1).easing(cc.easeSineOut()), cc.fadeTo(0.22, 230)),
                                 cc.spawn(cc.scaleTo(0.35, gs * 1.4), cc.fadeOut(0.35)), cc.removeSelf()));
        fx.stars(layer, fromX, fromY, z + 1, 9, 120, 0, 0.8);
        snd();
        for (var i = 0; i < n; i++) {
            (function (i) {
                var holder = new cc.Node();
                holder.setCascadeOpacityEnabled(true);
                holder.setPosition(fromX, fromY);
                holder.setScale(0.25);
                layer.addChild(holder, z + (i % 3));
                var c = img('tf_fx_coin');
                var kk = c.getScale() * k;
                c.setScale(kk);
                holder.addChild(c);
                // xoay lat: chi co gian ngang, lech pha moi dong (RepeatForever o NGOAI cung - bay JSB)
                var ph = 0.14 + Math.random() * 0.08;
                c.setScaleX(kk * (0.2 + Math.random() * 0.8));
                c.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, kk * 0.12, kk).easing(cc.easeSineIn()),
                                                         cc.scaleTo(ph, kk, kk).easing(cc.easeSineOut()))));
                var ang = (i / n) * Math.PI * 2 + Math.random() * 0.6;
                var rad = 55 + Math.random() * 60;
                var bx = fromX + Math.cos(ang) * rad, by = fromY + Math.sin(ang) * rad * 0.7;
                var pop = 0.30 * SL, hold = (0.10 + i * 0.045) * SL, fly = (0.55 + Math.random() * 0.12) * SL;
                var mx = (bx + tg.x) / 2 + (Math.random() - 0.5) * 120, my = Math.max(by, tg.y) + 70 + Math.random() * 80;
                holder.runAction(cc.sequence(
                    cc.spawn(cc.moveTo(pop, bx, by).easing(cc.easeExponentialOut()),
                             cc.sequence(cc.scaleTo(pop * 0.55, 1.35).easing(cc.easeSineOut()), cc.scaleTo(pop * 0.45, 1))),
                    cc.delayTime(hold),
                    cc.spawn(cc.bezierTo(fly, [cc.p(bx, by + 30), cc.p(mx, my), cc.p(tg.x, tg.y)]).easing(cc.easeSineIn()),
                             cc.scaleTo(fly, 0.55)),
                    cc.callFunc(function () {
                        land();
                        snd();
                        if (bump) bump();
                        var st = additive(img('tf_fx_star'));
                        var s0 = st.getScale() * 0.55;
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
        // phong khi node bi go giua chung (doi man): van goi onLand mot lan
        layer.scheduleOnce(function () { land(); }, (0.30 + 0.10 + (n - 1) * 0.045 + 0.67) * SL + 0.3);
    }

    /** Nay mot node (vi tien) moi lan xu cham - dung cho `bump` cua flyCoins. */
    function bumpNode(n) {
        if (!n || !n.getParent()) return;
        if (n._tfS0 === undefined) n._tfS0 = n.getScale() || 1;
        n.stopActionByTag(7701);
        n.setScale(n._tfS0);
        var a = cc.sequence(cc.scaleTo(0.07, n._tfS0 * 1.12), cc.scaleTo(0.10, n._tfS0));
        a.setTag(7701);
        n.runAction(a);
    }

    return {
        unlisten: unlisten,
        flyCoins: flyCoins,
        bumpNode: bumpNode,
        DIR: DIR,
        PX: PX,
        MK: MK,
        INK: INK,
        RED: RED,
        ORANGE: ORANGE,
        FRED: FRED,
        CREAM: CREAM,
        GOLD: GOLD,
        SH_POP: SH_POP,
        POP: POP,
        fx: fx,
        title: title,
        popup: popup,
        button: button,
        vidLay: vidLay,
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
        SFX: SFX,
        sfx: sfx,
        /** Dang dung ao Fiesta (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Them key IMG dung chung can doi anh khi o Tongits (xem REMAP). Goi luc nap file. */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Dang ky them anh tf_* rieng (sanh, popup, shop, ban...). Goi luc nap file. */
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
        /** Ten theo mat avatar ('tf_av_m_01' -> 'JUN'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^tf_/, '')] || ''; }
    };
})();

/**
 * Luat 20 (anh 03/11 khuya): xu bay Fiesta cho BAN CHOI (x2 COINS, thuong...) thay TgKit `_flyCoins` - vi nay moi
 * dong xu cham. Dat o core (nap truoc TongitsFiestaTable/Show) de khong chung file voi phan ban / show.
 */
(function () {
    var TF = TongitsFiesta;
    if (!TF.table) TF.table = {};
    TF.table._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        TF.flyCoins(this, fromX, fromY, count, this._coinXY, onLand, function () {
            TF.bumpNode(self._coinBump || self._coinPlate);
        });
    };
})();
