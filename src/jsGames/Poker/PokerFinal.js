/**
 * Poker - PokerFinal.js - bo ao CHAMPIONSHIP FINAL TABLE cua Poker (anh duyet bo 48 mockup 04/11/2026: "Ok duyet ca
 * 2 ... Lam di"): bo cuc ban chuan co DEALER (hostess sanh trong do chia bai) giua tren, POT duoi dealer, 5 la chung o
 * tam, 3 bot REX tren-trai / NAOMI tren-phai / LEO trai, minh giua day, cot dieu khien phai (PEEK + khung RAISE thanh
 * keo DOC), FOLD / CALL / RAISE goc duoi-phai, bang HAND / BLINDS / ROUND goc duoi-trai.
 *
 * Moi anh nam o res/PokerFinal/ (WebP, x1,8 px moi diem thiet ke), key `pkf_*` dang ky them vao TonkUi.IMG -
 * key MOI, khong de key nao cua 7 game bai kia.
 *
 * Nhung cho BAT BUOC phai doi do dung chung (mat bai CardAssets, lung bai CardSkins, nen 5 ban, ten 8 lung / 5 ban,
 * avatar 'avatar_me', emoji) thi `install()` luc vao scene Poker va `uninstall()` tra lai nguyen trang luc ra.
 * KHONG sua file dung chung (CardKit/, Tonk/): CdnUpdater chi nap moi duong dan MOT lan moi phien, game nao vao
 * truoc thi ban cua game do thang.
 *
 * File khac (sanh, cua hang, ban, khoanh khac, NPC) dang ky anh rieng bang PokerFinal.add({...}) / remap({...}) LUC
 * NAP FILE (truoc khi scene chay) - install() moi nap tat ca vao TonkUi.
 *
 * Mockup 1536x1024 co hai dai den; man game = cat (0, 80, 1536, 944) = 1536x864, 1,728 px moi diem.
 * Kien truc chep tu PusoyDosSkyline.js (Pusoy Dos MANILA SKYLINE, 03/11) - chep KY THUAT, khong chep HINH.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
var PokerFinal = (function () {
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


    var DIR = 'res/PokerFinal/';
    var PX = 1 / 1.8;          // px anh -> diem thiet ke
    var MK = 1.728;            // px mockup (ban cat 1536x864) -> diem thiet ke

    var IMG = {
        // bo anh sang (Codex fx_kit nen trong suot): manh sang luu XAM (setColor nhuom mau nao cung dung), dong xu /
        // hoa giay giu mau. Kich thuoc ghi lai khi cat xong (cut/cut_fx.py).
        pkf_fx_burst: { f: 'fx/burst.webp', w: 246, h: 245 },
        pkf_fx_ring: { f: 'fx/ring.webp', w: 264, h: 268 },
        pkf_fx_star: { f: 'fx/star.webp', w: 170, h: 181 },
        pkf_fx_orb: { f: 'fx/orb.webp', w: 111, h: 113 },
        pkf_fx_cardglow: { f: 'fx/cardglow.webp', w: 217, h: 287 },
        pkf_fx_bolt: { f: 'fx/bolt.webp', w: 224, h: 254 },
        pkf_fx_confetti: { f: 'fx/confetti.webp', w: 232, h: 183 },
        pkf_fx_coin: { f: 'fx/coin.webp', w: 107, h: 108 }
    };

    /**
     * Bang MAU TRANG THAI (luat 17, doc 16.4, anh duyet to chu giai pk_legend 04/11): MOT trang thai = MOT mau o moi
     * cho - nut, the ghe, chu art, hang bang ket van. Ten nguoi choi luon TRANG.
     */
    var COL = {
        blind: cc.color(61, 123, 255),     // SMALL / BIG BLIND - xanh hoang gia #3D7BFF
        check: cc.color(221, 227, 234),    // CHECK - trang bac #DDE3EA (chu TOI tren nen nay)
        call: cc.color(54, 212, 110),      // CALL - xanh luc sang #36D46E
        raise: cc.color(255, 138, 31),     // BET / RAISE - cam #FF8A1F
        allin: cc.color(168, 85, 255),     // ALL IN - tim dien #A855FF
        fold: cc.color(226, 59, 59),       // FOLD - do #E23B3B (+ man xam tren avatar)
        turn: cc.color(53, 215, 255),      // DEN LUOT - vong cyan #35D7FF quanh avatar (cuoi gio ho phach -> do)
        amber: cc.color(255, 176, 32),     // vong gio sap het
        win: cc.color(255, 210, 63),       // THANG POT / bo bai thang - vang #FFD23F
        lose: cc.color(255, 72, 72),       // MAT XU - so do
        name: cc.color(255, 255, 255),
        ink: cc.color(18, 22, 30)
    };

    // 24 avatar tron (res/PokerFinal/av; poker xa hoi toan cau, nghieng My / Au, da dang - research 16.4) - ten di theo
    // mat. Ba mat cua mockup: av_m_01 REX (tren-trai), av_f_01 NAOMI (tren-phai), av_m_02 LEO (trai).
    var AV_NAME = {
        av_f_01: 'NAOMI', av_f_02: 'SOFIA', av_f_03: 'CHLOE', av_f_04: 'ELENA', av_f_05: 'MAYA', av_f_06: 'ZOE',
        av_f_07: 'IVY', av_f_08: 'LUCIA', av_f_09: 'HANNAH', av_f_10: 'AMARA', av_f_11: 'MEI', av_f_12: 'NINA',
        av_m_01: 'REX', av_m_02: 'LEO', av_m_03: 'ANGELO', av_m_04: 'MARCO', av_m_05: 'VICTOR', av_m_06: 'JAMES',
        av_m_07: 'DANTE', av_m_08: 'HUGO', av_m_09: 'KAI', av_m_10: 'OMAR', av_m_11: 'FELIX', av_m_12: 'ETHAN'
    };
    var AV_POOL = { f: [], m: [] };
    // Avatar cua minh: TRUNG TINH (mu fedora + kinh ram, mat khuat - hop ca nam lan nu) nhu o YOU cua mockup.
    var AV_ME = 'pkf_av_me';
    IMG.pkf_av_me = { f: 'av/av_me.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['pkf_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('pkf_' + k);
        }
    })();

    // id ni trong CardSkins.FELTS -> ban FINAL TABLE (giu id: do da mua van con). Thu tu = bac FREE..DIAMOND 2.400.
    var FELT = {
        casino: { bg: 'bg_final.webp', name: 'FINAL TABLE' },
        green: { bg: 'bg_vip.webp', name: 'VIP ROOM' },
        garden: { bg: 'bg_sapphire.webp', name: 'SAPPHIRE SERIES' },
        carpet: { bg: 'bg_platinum.webp', name: 'PLATINUM STAGE' },
        ocean: { bg: 'bg_diamond.webp', name: 'DIAMOND CHAMPIONSHIP' }
    };
    // id lung trong CardSkins.BACKS -> ten lung FINAL TABLE (to pk_backs: FINAL TABLE, SPOTLIGHT, HIGH STAKES, GOLD
    // BRACELET / ACES HIGH, CHIP STACK, ROYAL FLUSH, DIAMOND CHAMPION). Helper deck/shop doi khop thu tu bay hang that.
    var BACK_NAME = {
        red: 'FINAL TABLE', dots: 'SPOTLIGHT', xmas: 'HIGH STAKES', unicorn: 'GOLD BRACELET',
        shield: 'ACES HIGH', cake: 'CHIP STACK', paw: 'ROYAL FLUSH', diamond: 'DIAMOND CHAMPION'
    };
    var BG_W = 1600, BG_H = 900, BG_CAP = 430;     // nen 16:9; man rong hon chi gian dai giua

    /**
     * Key TonkUi.IMG DUNG CHUNG bi DOI ANH khi dang o Poker (install luu ban goc, uninstall tra lai).
     * Gia tri = { f, w, h, ins? } trong res/PokerFinal/, hoac chuoi = muon nguyen ban ghi cua key pkf_* khac.
     * File khac them bang PokerFinal.remap({...}) luc nap file.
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
     * lai moi ban CDN moi -> `_fresh` = true -> lan install dau tien go sach anh FINAL TABLE khoi cache mot lan.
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
            for (k in FELT) { drop(_path(FELT[k].bg)); drop(_path(_crest(FELT[k].bg))); }
            drop(_path(_crest('bg_final.webp')));
        } catch (e) { cc.log('PokerFinal: go cache anh loi ' + e); }
    }

    /**
     * Nhac nen FINAL TABLE: sanh / ban hai bai rieng (anh 03/11: "background music lobby/in game khac nhau va hop
     * theme"). 04/11: TAM dung cap nhac casino cua Gin VEGAS (card-audio/out/GinVegas, vong 80 s) - chua co bai rieng
     * cho Poker (lam bai rieng phai hoi anh truoc). `loop` = so mau vong / 32000 (card_sound.py).
     */
    var MUSIC = {
        // 05/11 ZPS bai rieng: sanh anthem chung ket 110 BPM x 38 o; ban electronic + noir jazz 92 BPM x 30 o
        lobby: { path: DIR + 'snd/m_lobby.ogg', f: 'snd/m_lobby.ogg', loop: 2653443 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', f: 'snd/m_table.ogg', loop: 2504256 / 32000, vol: 0.45 }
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
     * Tieng RIENG ao FINAL TABLE (ZPS 04/11): res/PokerFinal/snd/s_<ten>.ogg. CardSnd.play chi phat 21 tieng chung nen
     * tieng rieng phat o day, cung kieu CardSnd: theo cong tac SFX (CardSnd.isOn), chi native, nap san (preloadEffect)
     * luc install, thieu file thi im. Tra true neu da phat. So = cua so chan lap (ms): nhieu nguoi di nhanh khong re.
     *   chips_bet: chip cham ni khi dat cuoc (mu / call / raise / all in) - PokerFinalTable._flyBet.
     *   chips_sweep: gom cuoc ve POT cuoi vong (_sweepBets) + dealer day POT ve nguoi thang (PokerFinalShow._pkWinFx).
     *   allin: khoanh khac ALL IN! (PokerFinalShow._pkAllIn).   check: go ban khi CHECK (PokerFinalTable._apply).
     */
    var SFX = { chips_bet: 120, chips_sweep: 120, allin: 120, check: 120 };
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
                    var f = cc.spriteFrameCache.getSpriteFrame('pkf_' + CardDefs.code(card));
                    if (f) return f;
                }
                return _saved.faceFrame.call(CardAssets, card);
            };
            CardSkins.backImgFrame = function (sk) {
                sk = sk || CardSkins.back();
                return cc.spriteFrameCache.getSpriteFrame('pkf_back_' + sk.id) || _saved.backImgFrame.call(CardSkins, sk);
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
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Poker: tat nhac ngay
    }

    /** Sprite anh pkf_* dung co thiet ke (px / 1,8; `s` = anh luu nho hon `s` lan). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    // Chu cua mockup FINAL TABLE (poker-reskin-art/fonts/cmp.py 04/11: "- CALL 5, RAISE OR FOLD" cung cao chu hoa -
    // Inter ExtraBold rong 1,02 lan mockup, Montserrat EB 1,19, Poppins 1,07): Inter (ban tinh, bo GPOS, chep Pusoy Dos).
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
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_final.webp');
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
        // 04/11 (deck): huy hieu vuong mien + bich giua vien tren nam trong dai giua 9-slice -> man 20:9 bi keo ngang.
        // Tach thanh tem rieng (bgc_<ni>.webp 430x170, mo mep) dat giua, giu nguyen co.
        var st = _crest(f.substr(DIR.length));
        if (_hasFile(st)) {
            var c = new cc.Sprite(_path(st));
            c.setAnchorPoint(0.5, 1);
            c.setPosition(sp.getContentSize().width / 2, BG_H - 530);
            sp.addChild(c, 1);
        }
        return sp;
    }

    /** bg_final.webp -> bgc_final.webp (tem huy hieu cua nen). */
    function _crest(bg) { return 'bgc_' + ('' + bg).replace(/^.*\//, '').substr(3); }

    /**
     * Khung 9-slice cho anh pkf_* ve o x1,8 (ins tinh theo px anh). Anh ve DAY HON (Codex ve lai to, `s` < 1 = anh luu
     * 1/s lan x1,8) thi goc 9-slice van ra dung co thiet ke.
     */
    function _s(k) { var a = TonkUi.IMG[k] || IMG[k]; return (a && a.s) || 1; }
    function slice9(k, w, h) { return TonkUi.slice(k, w, h, PX * _s(k)); }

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
        return rect;
    }

    /**
     * Le trong suot / quang cua anh pkf_* (`m` = [trai, tren, phai, duoi] px anh): tra { w, h, ox, oy } = co anh (du)
     * de VIEN NHIN THAY rong vw x vh, va lech tam anh so voi tam vien. Anh khong co `m` thi vw x vh la co ca anh.
     */
    function _frameFit(key, vw, vh) {
        var a = TonkUi.IMG[key] || IMG[key], m = a && a.m, q = PX * ((a && a.s) || 1);
        if (!m) return { w: vw, h: vh, ox: 0, oy: 0 };
        return { w: vw + (m[0] + m[2]) * q, h: vh + (m[1] + m[3]) * q,
                 ox: (m[2] - m[0]) * q / 2, oy: (m[1] - m[3]) * q / 2 };
    }

    /** Co VIEN NHIN THAY tu nhien cua anh pkf_* (du; tru le `m`). */
    function visSize(key) {
        var a = TonkUi.IMG[key] || IMG[key];
        if (!a) return { w: 0, h: 0 };
        var m = a.m || [0, 0, 0, 0], q = PX * (a.s || 1);
        return { w: (a.w - m[0] - m[2]) * q, h: (a.h - m[1] - m[3]) * q };
    }

    /** Anh pkf_* ve sao cho VIEN NHIN THAY = vw x vh, tam vien tai (0,0) (9-slice khi co `ins`). */
    function frameSp(key, vw, vh) {
        var a = TonkUi.IMG[key] || IMG[key], f = _frameFit(key, vw, vh), sp;
        if (a && a.ins) sp = slice9(key, f.w, f.h);
        else {
            sp = img(key);
            if (a) {
                var q = PX * (a.s || 1);
                sp.setScaleX(sp.getScaleX() * f.w / (a.w * q)); sp.setScaleY(sp.getScaleY() * f.h / (a.h * q));
            }
        }
        sp.setPosition(f.ox, f.oy);
        return sp;
    }

    /**
     * Nut anh pkf_* (pill 9-slice khi co `ins`, khong thi anh nguyen co) + chu. Anh co `m` (le quang) thi w x h la
     * VIEN NHIN THAY (vung cham cung vay), anh tu lech cho vien nam giua. Tra node (neo giua) co
     * setLabel / setEnabled / isEnabled / setKey / .lb (chu) / .vis (node hinh - gan them icon vao day).
     * o: { size, bold, black, color, shadowColor, outline, outlineW, tx, ty, z, off (key anh luc tat), offColor, maxW }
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
            if (aa && (aa.ins || aa.m)) return frameSp(k, w, h);
            var sp = img(k);
            if (aa) sp.setScale(sp.getScale() * w / (aa.w * PX * (aa.s || 1)));
            return sp;
        };
        var offKey = o.off || null;
        var on = mk(key), off = offKey ? mk(offKey) : null;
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
        /** Doi anh nen (vd CALL <-> CHECK) giu nguyen co; off = key anh tat moi (tuy chon). */
        node.setKey = function (k, offK) {
            if (k !== key) {
                key = k;
                on.removeFromParent(true);
                on = mk(k);
                vis.addChild(on, 0);
            }
            if (offK) {
                if (off) off.removeFromParent(true);
                offKey = offK;
                off = mk(offK);
                vis.addChild(off, 0);
            }
            if (off) { on.setVisible(en); off.setVisible(!en); }
        };
        node.setAd = function () {};
        node.isAd = function () { return false; };
        var rect = _touchIn(node, vis, w, h, function () { if (en && cb) cb(); }, parent);
        /** Doi co VIEN (du) giu nguyen anh / chu / vung cham (mockup pk_raise: nut muc rong hon khi da nap so). */
        node.setSize = function (nw, nh) {
            if (nw === w && nh === h) return;
            w = nw; h = nh;
            node.setContentSize(w, h);
            vis.setPosition(w / 2, h / 2);
            on.removeFromParent(true);
            on = mk(key);
            vis.addChild(on, 0);
            if (off) { off.removeFromParent(true); off = mk(offKey); vis.addChild(off, 0); on.setVisible(en); off.setVisible(!en); }
            rect.width = w; rect.height = h;
            if (hp) node.setHit(hp[0], hp[1]);
        };
        /** 05/11 (anh: "khu Raise lam to ra de de keo, de chon"): noi VUNG CHAM ra moi phia (du) ma khong doi hinh. */
        var hp = null;
        node.setHit = function (px, py) {
            hp = [px || 0, py || 0];
            rect.x = -hp[0]; rect.y = -hp[1]; rect.width = w + 2 * hp[0]; rect.height = h + 2 * hp[1];
        };
        parent.addChild(node, o.z || 3);
        return node;
    }

    /** Anh pkf_* dat vao `parent` tai (x, y), z. */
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
            var a = img('pkf_fx_burst'), b = img('pkf_fx_burst');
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
            var r = additive(img('pkf_fx_ring'));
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
                var sp = additive(img('pkf_fx_star'));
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
                var sp = additive(img('pkf_fx_star'));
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
            var o = additive(img('pkf_fx_orb')), ow = IMG.pkf_fx_orb.w * PX, bs = o.getScale();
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
            var l = additive(img('pkf_fx_bolt')), s0 = l.getScale() * k;
            l.setColor(col || COL.allin);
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
                var c = img('pkf_fx_confetti'), s0 = c.getScale() * (0.35 + Math.random() * 0.3);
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
                var c = img('pkf_fx_coin'), s0 = c.getScale() * (k || 0.5);
                c.setPosition(x0 + (Math.random() - 0.5) * 14, y0 + (Math.random() - 0.5) * 14);
                c.setScale(s0 * 0.6);
                c.setOpacity(0);
                parent.addChild(c, z);
                var side = (i % 2) ? 1 : -1, bb = bend * (0.6 + Math.random() * 0.5);
                var cfg = [cc.p(x0 + dx * 0.3 + nx * bb * side, y0 + dy * 0.3 + ny * bb * side + 40),
                           cc.p(x0 + dx * 0.7 + nx * bb * side * 0.5, y0 + dy * 0.7 + ny * bb * side * 0.5 + 30),
                           cc.p(x1, y1)];
                var tw = cc.sequence(cc.scaleTo(0.12, s0 * 1.1), cc.scaleTo(t - 0.12, s0 * 0.8));
                var gl = additive(img('pkf_fx_orb'));
                gl.setColor(COL.win);
                gl.setOpacity(150);
                gl.setPosition(IMG.pkf_fx_coin.w / 2, IMG.pkf_fx_coin.h / 2);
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
            var g = additive(img('pkf_fx_cardglow'));
            g.setColor(col || COL.win);
            var cs = card.getContentSize();
            var gw = (w || cs.width) * 1.22, gh = (h || cs.height) * 1.16;
            g.setScaleX(gw / IMG.pkf_fx_cardglow.w);
            g.setScaleY(gh / IMG.pkf_fx_cardglow.h);
            g.setPosition(cs.width / 2, cs.height / 2);
            card.addChild(g, -1);
            if (pulse) g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 140), cc.fadeTo(0.6, 255))));
            return g;
        },
        /** Chop sang ca man luc `delay` (mac dinh trang vang nhat). */
        flash: function (parent, Wd, Hd, z, peak, delay, col) {
            var c = col || cc.color(255, 246, 214);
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
     * Xu bay FINAL TABLE (luat 20 - anh 03/11: "gold bay to hon va bay feeling da hon", co tieng xu): thay TgKit `_flyCoins`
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
        var D = 46, k = D / IMG.pkf_fx_coin.w, landed = false;
        var land = function () { if (!landed) { landed = true; if (onLand) onLand(); } };
        var gl = additive(img('pkf_fx_orb'));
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
                var c = img('pkf_fx_coin');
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
                        var st = additive(img('pkf_fx_star'));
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
        if (n._pkfS0 === undefined) n._pkfS0 = n.getScale() || 1;
        n.stopAllActions();
        n.setScale(n._pkfS0);
        n.runAction(cc.sequence(cc.scaleTo(0.07, n._pkfS0 * 1.12), cc.scaleTo(0.10, n._pkfS0)));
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

    // ---- bo popup (cut/cut_kit.py tu tam tach Codex ip_frame / ip_parts (pk_leave), ip_btns (pk_btns), ip_daily) ---------
    // Khung = vien vang bong + kinh den-luc bao (quang xanh), 9-slice. Tieu de = tam kinh den vien vang + gach luc
    // phat sang duoi chu. Nut pill vien vang: green (dong y), green_l (CLAIM to), blue (video, huy hieu do goc tren-
    // phai), dark (trung tinh, chu VANG), red (pha / roi). `m` = le quang/trong suot quanh VIEN (px anh) - moi so do
    // (w, h popup / nut) la VIEN NHIN THAY, khong tinh quang.
    var UI = {
        pkf_ui_frame: { f: 'ui/frame.webp', w: 764, h: 433, ins: [126, 106, 126, 112], m: [26, 26, 26, 32] },
        pkf_ui_plaque: { f: 'ui/plaque.webp', w: 448, h: 111, ins: [86, 0, 87, 0], m: [8, 9, 9, 14] },
        pkf_ui_door: { f: 'ui/door.webp', w: 429, h: 177 },
        pkf_ui_close: { f: 'ui/close.webp', w: 89, h: 88, m: [4, 5, 4, 4] },     // X vang tren dia xanh den (Codex ip_close tu pk_missions moi)
        pkf_ui_btn_green: { f: 'ui/btn_green.webp', w: 279, h: 104, ins: [52, 0, 51, 0], m: [10, 13, 9, 15] },
        pkf_ui_btn_green_l: { f: 'ui/btn_green_l.webp', w: 360, h: 112, ins: [62, 0, 62, 0], m: [5, 6, 5, 7] },
        pkf_ui_btn_dark: { f: 'ui/btn_dark.webp', w: 278, h: 104, ins: [50, 0, 52, 0], m: [8, 13, 10, 15] },
        pkf_ui_btn_blue: { f: 'ui/btn_blue.webp', w: 376, h: 110, ins: [56, 0, 116, 0], m: [5, 4, 4, 8] },
        pkf_ui_btn_red: { f: 'ui/btn_red.webp', w: 150, h: 90, ins: [46, 0, 44, 0], m: [6, 6, 4, 8] }
    };
    (function () { for (var k in UI) IMG[k] = UI[k]; })();
    // So do do tren mockup pk_leave (du, tinh tu VIEN NHIN THAY): khung 395,6 x 208,3; tam tieu de (tam anh) 4,55 duoi
    // mep tren, chu cao hon tam anh 4,3, chu Inter Black 27; X (pk_daily) tinh tu goc tren-phai vien.
    var POP = {
        titleDY: 4.55,
        titleSize: 27,
        plqTY: 4.3,
        plqPad: 26,         // chu + 2 x plqPad > be ngang vien tam thi tam gian ra
        closeDX: -33, closeDY: -1  // tam nut X so voi goc tren-phai vien (mockup pk_daily: X tren mep tren, 33 du vao trong)
    };
    // cao NHIN THAY cua nut (du, theo anh)
    var BTN_H = { green: 42.2, green_l: 55.0, blue: 54.4, dark: 42.2, red: 42.2 };
    var DIM = 165;              // man toi sau popup (mockup pk_leave: ban con ~1/3 sang)
    var RED = cc.color(255, 72, 72), SH_POP = cc.color(4, 14, 8);
    var GOLD_T = cc.color(255, 206, 84);      // chu vang cua nut dark (CANCEL / LOBBY)

    /**
     * Tam tieu de (pkf_ui_plaque) tam ANH tai (x, y) trong `parent`; gian ngang khi chu dai. Tra node co .lb (chu) /
     * .setString(s). o: { size, z, ty, color }.
     */
    function title(parent, s, x, y, o) {
        o = o || {};
        var node = new cc.Node();
        node.setPosition(x, y);
        parent.addChild(node, o.z || 5);
        var bar = new cc.Node();
        node.addChild(bar, 0);
        var t = text(s, o.size || POP.titleSize, { black: true, color: o.color || cc.color(255, 255, 255),
                                                  shadowColor: cc.color(0, 0, 0), shDY: 2 });
        t.setPosition(0, (o.ty === undefined) ? POP.plqTY : o.ty);
        node.addChild(t, 1);
        var vs = visSize('pkf_ui_plaque'), f0 = _frameFit('pkf_ui_plaque', vs.w, vs.h);
        var build = function () {
            bar.removeAllChildren(true);
            var vw = Math.max(vs.w, t.getContentSize().width * t.getScaleX() + 2 * POP.plqPad);
            var sp = frameSp('pkf_ui_plaque', vw, vs.h);
            sp.setPosition(sp.getPositionX(), sp.getPositionY() - f0.oy);     // (x, y) = tam ANH nhu mockup
            bar.addChild(sp, 0);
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

    /** Nut X tron (pkf_ui_close) tam (x, y) trong `parent`; cham -> cb. */
    function closeBtn(parent, x, y, cb, z) {
        var vs = visSize('pkf_ui_close'), sz = Math.max(vs.w, 36);
        var xb = new cc.Node(), xv = new cc.Node();
        xb.setContentSize(sz + 8, sz + 8);
        xb.setAnchorPoint(0.5, 0.5);
        xv.setPosition((sz + 8) / 2, (sz + 8) / 2);
        xb.addChild(xv);
        if (_hasFile(IMG.pkf_ui_close.f)) xv.addChild(frameSp('pkf_ui_close', vs.w, vs.h));
        else xv.addChild(text('X', 24, { black: true }));
        xb.setPosition(x, y);
        parent.addChild(xb, z || 6);
        _touchIn(xb, xv, sz + 8, sz + 8, cb, parent);
        return xb;
    }

    /**
     * Popup FINAL TABLE: man toi + khung vang (9-slice pkf_ui_frame) VIEN w x h du tam (W/2, o.cy | H/2 + o.dy), tam
     * tieu de `o.title` de len mep tren, nut X goc tren-phai khi co `o.onClose`. Cham nhu TonkUi.popup: listener UU
     * TIEN CO DINH (-50 man toi, -60 nut qua box._fixedLs), close() go het. Moi thu dat trong `box` (goc = tam vien).
     * Tra { node, box, w, h, cx, cy, close, title, x }.
     * o: { title, titleSize, titleDY, onClose, onBack, z, cy | dy, dx, dim, noFrame, k (co ca khung), closeDX, closeDY }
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
        if (!o.noFrame) box.addChild(frameSp('pkf_ui_frame', w, h), 0);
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
            p.x = closeBtn(box, w / 2 + ((o.closeDX === undefined) ? POP.closeDX : o.closeDX),
                           h / 2 + ((o.closeDY === undefined) ? POP.closeDY : o.closeDY),
                           function () { p.close(); o.onClose(); });
        }
        var back = o.onBack || o.onClose;
        if (back) node._onBack = function () { p.close(); back(); };
        var bk = o.k || 1;
        box.setScale(0.82 * bk);
        box.runAction(cc.scaleTo(0.24, bk).easing(cc.easeBackOut()));
        return p;
    }

    /**
     * Nut popup: 'green' dong y | 'green_l' (to, CLAIM) | 'blue' video (huy hieu do goc tren-phai) | 'dark' trung tinh
     * (chu VANG) | 'red' roi / pha. `w` = rong VIEN NHIN THAY (du), cao theo anh (o.h doi duoc). Tra node nhu pill().
     */
    function button(parent, kind, label, w, cb, o) {
        o = o || {};
        var hv = o.h || BTN_H[kind] || 42.2;
        var big = (kind === 'green_l' || kind === 'blue');
        var q = { size: o.size || (big ? 26 : 22), z: o.z, maxW: w - (kind === 'blue' ? 70 : 24), black: true,
                  color: o.color || (kind === 'dark' ? GOLD_T : cc.color(255, 255, 255)),
                  outline: o.outline || null, outlineW: 1.2,
                  shadowColor: SH_POP, shDY: 2,
                  tx: o.tx || (kind === 'blue' ? -16 : 0), ty: (o.ty === undefined) ? 1 : o.ty };
        return pill(parent, 'pkf_ui_btn_' + kind, label, w, hv, cb, q);
    }

    // mockup pk_leave (du, so voi tam vien khung): vien 395,6 x 208,3, tam -10,7 duoi tam man; cua +26,3; chu do -24,3
    // (Inter Black 24); nut +-81,2 / -66,3 rong 144.
    var ASK = { dy: -10.7, w: 395.6, h: 208.3, artY: 26.3, subY: -24.3, warnY: -24.3, warnSize: 24, subSize: 18,
                btnY: -66.3, yesX: -81.2, noX: 81.2, btnW: 144 };
    /**
     * Hop hoi FINAL TABLE (mockup pk_leave): tam tieu de, hinh giua (`o.art` key pkf_*, mac dinh cua; null = khong
     * hinh), dong phu trang, dong canh bao do, nut GREEN (yes) trai / DARK (no) phai. Phim back = no.
     * o: { title, sub, warn, yes, no, art, onYes, onNo, yesKind, noKind, w, h, close, dy, g }. Tra p (popup).
     */
    function askBox(layer, o) {
        var no = function () { if (o.onNo) o.onNo(); };
        var w = o.w || ASK.w, h = o.h || ASK.h;
        // o.g: so do rieng (vd TRY AN EASIER TABLE?): { titleDY, artX, artY, btnY, btnX, btnW, btnH, btnSize, subY, warnY }
        var g = o.g || {};
        var artY = (g.artY === undefined) ? ASK.artY : g.artY, btnY = (g.btnY === undefined) ? ASK.btnY : g.btnY;
        var btnX = g.btnX || ASK.noX, btnW = g.btnW || ASK.btnW;
        var p = popup(layer, w, h, { title: o.title, titleDY: g.titleDY, onBack: no, onClose: o.close ? no : null,
                                     dy: (o.dy === undefined) ? ASK.dy : o.dy });
        var b = p.box;
        if (o.art !== null) {
            // hinh giua co "action" (luat 19): quang + sao lap lanh SAU hinh, hinh nay vao; cua thoat dap nhe
            var ak = o.art || 'pkf_ui_door', door = (ak === 'pkf_ui_door'), artX = g.artX || 0;
            // cua / dong ho / va li deu co quang XANH ve san (mockup) -> quang + sao xanh; con lai vang
            var greenGlow = door || ak === 'pkf_ui_gauge' || ak === 'pkf_ui_case';
            var col = greenGlow ? cc.color(120, 255, 170) : COL.win;
            var gl = fx.burst(b, artX, artY, 1, door ? 0.5 : 0.72, 0.12, col);
            gl.runAction(cc.fadeTo(0.6, 150));
            fx.twinkle(b, artX, artY + 4, door ? 150 : 200, 70, 1, 0.26, 0, 0.32, 0.25, col);
            var art = put(b, ak, artX, artY, 2), s0 = art.getScale();
            art.setScale(s0 * 0.4);
            art.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.3, s0).easing(cc.easeBackOut())));
            if (door) art.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1.6), cc.scaleTo(0.12, s0 * 1.04),
                                                                 cc.scaleTo(0.18, s0))));
        }
        var subY = (g.subY === undefined) ? ASK.subY : g.subY, warnY = (g.warnY === undefined) ? ASK.warnY : g.warnY;
        if (o.sub) putText(b, o.sub, ASK.subSize, 0, o.warn ? subY + 20 : subY, { bold: true, maxW: w - 50 });
        if (o.warn) putText(b, o.warn, ASK.warnSize, 0, warnY, { black: true, color: RED, maxW: w - 40, shadowColor: SH_POP });
        var yes = button(b, o.yesKind || 'green', o.yes || 'CONFIRM', btnW, function () { p.close(); if (o.onYes) o.onYes(); },
                         { size: g.btnSize, h: g.btnH });
        yes.setPosition(-btnX, btnY);
        var nb = button(b, o.noKind || 'dark', o.no || 'CANCEL', btnW, function () { p.close(); no(); },
                        { size: g.btnSize, h: g.btnH });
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
        closeBtn: closeBtn,
        frameSp: frameSp,
        visSize: visSize,
        GOLD_T: GOLD_T,
        POP: POP,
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
        /**
         * 09/12/2026 (anh: "10 game bai ngang van chua co safezone"): le an toan HAI BEN (tai tho / Dynamic Island + goc bo)
         * theo diem thiet ke cc.winSize - GameUtils.safeSideDesign() cua portal, chi iOS ngang > 0. Android / portal cu
         * chua co ham -> 0: bo cuc y nguyen tung diem. HUD / ghe bam mep trai / phai dich vao trong dung chung so nay.
         */
        safeX: function () {
            if (typeof GameUtils === 'undefined' || !GameUtils.safeSideDesign) return 0;
            var v = 0;
            try { v = +GameUtils.safeSideDesign(); } catch (e) { v = 0; }
            return (v > 0) ? v : 0;
        },
        /** Dang dung ao FINAL TABLE (giua install va uninstall). */
        on: function () { return !!_saved; },
        /** Them key IMG dung chung can doi anh khi o Poker (xem REMAP). Goi luc nap file. */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Dang ky them anh pkf_* rieng (sanh, popup, shop, ban...). Goi luc nap file. */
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
        /** Ten theo mat avatar ('pkf_av_m_08' -> 'RENZ'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^pkf_/, '')] || ''; },
        /** Bo avatar FINAL TABLE CO FILE that (bo 24 mat dang ve dan) - gioi nao rong thi TgKit dung bo chung. */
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
