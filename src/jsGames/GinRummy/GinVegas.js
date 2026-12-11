/**
 * GinRummy — GinVegas.js — bộ áo VEGAS của Gin Rummy (anh duyệt mockup 02/11).
 *
 * Mọi ảnh nằm ở res/GinVegas/ (WebP, ×1,8 px mỗi điểm thiết kế), key `gv_*` đăng ký
 * thêm vào TonkUi.IMG - key MỚI, không đè key nào của 7 game bài kia.
 *
 * Những chỗ BẮT BUỘC phải đổi đồ dùng chung (mặt bài CardAssets, lưng bài
 * CardSkins, nền 5 bàn, avatar 'avatar_me') thì `install()` lúc vào scene Gin
 * và `uninstall()` trả lại nguyên trạng lúc ra. Không sửa file dùng chung:
 * CdnUpdater chỉ nạp mỗi đường dẫn MỘT lần mỗi phiên, game nào vào trước thì
 * bản của game đó thắng.
 *
 * Viết ES5 (SpiderMonkey của JSB).
 */
var GinVegas = (function () {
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


    var DIR = 'res/GinVegas/';
    var PX = 1 / 1.8;          // px ảnh -> điểm thiết kế

    var IMG = {
        gv_boost_peek: { f: 'boost_peek.webp', w: 227, h: 99 },
        gv_boost_peek_used: { f: 'boost_peek_used.webp', w: 220, h: 92 },
        gv_boost_swap: { f: 'boost_swap.webp', w: 226, h: 100 },
        gv_boost_swap_used: { f: 'boost_swap_used.webp', w: 222, h: 92 },
        gv_btn_discard: { f: 'btn_discard.webp', w: 239, h: 87 },
        gv_btn_discard_off: { f: 'btn_discard_off.webp', w: 232, h: 75 },
        gv_btn_knock: { f: 'btn_knock.webp', w: 236, h: 87 },
        gv_btn_knock_off: { f: 'btn_knock_off.webp', w: 231, h: 74 },
        gv_btn_pass: { f: 'btn_pass.webp', w: 237, h: 88 },
        gv_btn_pass_off: { f: 'btn_pass_off.webp', w: 230, h: 75 },
        gv_btn_take: { f: 'btn_take.webp', w: 235, h: 88 },
        gv_btn_take_off: { f: 'btn_take_off.webp', w: 230, h: 75 },
        gv_dw: { f: 'dw.webp', w: 124, h: 126 },
        gv_emo_btn: { f: 'emo_btn.webp', w: 59, h: 61 },
        gv_medal: { f: 'medal.webp', w: 77, h: 77 },
        gv_menu: { f: 'menu.webp', w: 77, h: 74 },
        gv_pile: { f: 'pile.webp', w: 365, h: 200 },
        gv_plate_opp: { f: 'plate_opp.webp', w: 175, h: 52 },
        gv_ring_me: { f: 'ring_me.webp', w: 172, h: 209 },
        gv_ring_opp: { f: 'ring_opp.webp', w: 139, h: 141 },
        gv_score: { f: 'score.webp', w: 807, h: 141 },
        // 05/11 (anh: "la co tren diem 100 trong ban choi cho dung dua nhe"): co tach khoi huy chuong (Codex r0511/flag,
        // nen trong suot) - score.webp gio la huy chuong TRON (mat vang Codex medal_noflag ghep dung vung co cu)
        gv_flag: { f: 'flag.webp', w: 44, h: 43 },
        gv_sort: { f: 'sort.webp', w: 136, h: 74 },
        gv_tag_run: { f: 'tag_run.webp', w: 85, h: 38 },
        gv_tag_set: { f: 'tag_set.webp', w: 88, h: 39 },
        gv_wallet: { f: 'wallet.webp', w: 229, h: 82 },
        gv_fill_me_full: { f: 'fill_me_full.webp', w: 185, h: 26 },     // ca ranh (102,8 x 14,5 diem), ProgressTimer
        gv_fill_opp_full: { f: 'fill_opp_full.webp', w: 185, h: 26 },
        // 02/11 toi (anh: vong gio xau, chua ro; vien sang la noc to + nhoe): bo Codex kit tk_timer.
        // 09/11 (luat chung vong dem: "luon la vong xanh la cay, chuyen dan ve do"): 3 vong teal / ho phach / do -> MOT vong
        // neon TRANG Codex (gin-reskin-art/ring0911: p_tm_white -> cut_tmw.py, cung tam / dinh dai sang r 79,3 / 63,8 px
        // nhu vong cu) - GinTable._clockDraw nhuom GinTable.ringCol(f).
        gv_tm_track_me: { f: 'timer2/track_me.webp', w: 213, h: 213 },
        gv_tm_white_me: { f: 'timer2/white_me.webp', w: 211, h: 211 },
        gv_tm_track_opp: { f: 'timer2/track_opp.webp', w: 173, h: 173 },
        gv_tm_white_opp: { f: 'timer2/white_opp.webp', w: 171, h: 171 },
        gv_pile_hl: { f: 'timer2/pile_hl.webp', w: 120, h: 161 },
        // 03/11: them dong SOUND (anh: "ok nhe, them di") - Codex ve lai bang 4 dong (loa) + cong tac bat / tat
        // (gin-reskin-art/kit/snd: p_menu4 / p_sw -> cut_snd.py)
        gv_menu4: { f: 'menu4.webp', w: 403, h: 408 },
        gv_sw_on: { f: 'sw_on.webp', w: 154, h: 66 },
        gv_sw_off: { f: 'sw_off.webp', w: 154, h: 66 },
        gv_emo_panel: { f: 'emo_panel.webp', w: 547, h: 456 },     // 02/11: co 20 o tron toi (kit/iso_emoji2)
        gv_emo_bubble: { f: 'emo_bubble.webp', w: 242, h: 151 },
        // chu tieu de + hieu ung anh sang (g9_titles / g9_fx, cut/cut_titles.py)
        gv_fx_t_gin: { f: 'fx/t_gin.webp', w: 497, h: 201 },
        gv_fx_t_biggin: { f: 'fx/t_biggin.webp', w: 661, h: 351 },     // 02/11 khuya: Codex ve lai tron ven (du vuong mien)
        gv_fx_t_undercut: { f: 'fx/t_undercut.webp', w: 650, h: 277 },   // 02/11 khuya: Codex ve lai tron ven
        gv_fx_t_victory: { f: 'fx/t_victory.webp', w: 740, h: 313 },     // 02/11 khuya: Codex ve lai tron ven (het cut la / dai bang)
        gv_fx_t_defeat: { f: 'fx/t_defeat.webp', w: 649, h: 202 },
        gv_fx_glow: { f: 'fx/glow.webp', w: 307, h: 300 },
        gv_fx_sparkles: { f: 'fx/sparkles.webp', w: 307, h: 281 },
        // 02/11 khuya: bo hieu ung anh sang Codex kit/fx_wow (cut/cut_fxwow.py) - xem GinVegas.fx
        gv_fx_burst: { f: 'fx/burst.webp', w: 512, h: 512 },
        gv_fx_ring: { f: 'fx/ring.webp', w: 256, h: 256 },
        gv_fx_star: { f: 'fx/star.webp', w: 128, h: 128 },
        gv_fx_orb: { f: 'fx/orb.webp', w: 128, h: 128 },
        gv_fx_streak: { f: 'fx/streak.webp', w: 114, h: 276 },     // 05/11: vet sang manh mep mem (Codex, trang - nhuom bang setColor)
        gv_fx_coin: { f: 'fx/coin.webp', w: 96, h: 96 },     // 03/11 khuya: dong xu bay (Codex kit/coin1, mat ngoi sao)
        // 03/11: KNOCK dap ban - bui doc mat ban, tia va dap, khoi (Codex kit/knock_fx -> cut/cut_knock.py)
        gv_fx_dust: { f: 'fx/dust.webp', w: 840, h: 189 },
        gv_fx_lines: { f: 'fx/lines.webp', w: 400, h: 400 },
        gv_fx_puff0: { f: 'fx/puff0.webp', w: 120, h: 108 },
        gv_fx_puff1: { f: 'fx/puff1.webp', w: 120, h: 103 },
        gv_fx_puff2: { f: 'fx/puff2.webp', w: 120, h: 104 },
        // bo kit popup (Codex, kit/uikit.png -> cut/cut_uikit.py)
        gv_ui_frame: { f: 'ui/frame.webp', w: 564, h: 354, ins: [56, 56, 56, 56] },
        gv_ui_plaque: { f: 'ui/plaque.webp', w: 438, h: 90, ins: [45, 0, 45, 0] },
        gv_ui_close: { f: 'ui/close.webp', w: 70, h: 68 },
        gv_ui_row: { f: 'ui/row.webp', w: 411, h: 52, ins: [26, 0, 26, 0] },
        gv_ui_video: { f: 'ui/video.webp', w: 64, h: 44 },
        gv_ui_coins: { f: 'ui/coins.webp', w: 79, h: 77 },
        gv_ui_btn_green: { f: 'ui/btn_green.webp', w: 253, h: 85, ins: [43, 0, 43, 0] },
        gv_ui_btn_blue: { f: 'ui/btn_blue.webp', w: 253, h: 85, ins: [43, 0, 43, 0] },
        gv_ui_btn_red: { f: 'ui/btn_red.webp', w: 253, h: 85, ins: [43, 0, 43, 0] },
        gv_ui_btn_orange: { f: 'ui/btn_orange.webp', w: 254, h: 85, ins: [43, 0, 43, 0] },
        // 02/11: man TRONG VAN (mockup g9_*): tam tach Codex kit/ig_*.png -> cut/cut_ig.py. `s: 2` = anh luu
        // NUA do phan giai (quang sang mo), img() phong x2.
        gv_ig_btn_gold: { f: 'ig/btn_gold.webp', w: 683, h: 127, ins: [70, 0, 70, 0] },
        gv_ig_btn_next: { f: 'ig/btn_next.webp', w: 690, h: 125, ins: [70, 0, 70, 0] },
        gv_ig_champ_line: { f: 'ig/champ_line.webp', w: 104, h: 18 },
        gv_ig_champ_ring: { f: 'ig/champ_ring.webp', w: 128, h: 128 },
        gv_ig_coinpile: { f: 'ig/coinpile.webp', w: 206, h: 102 },
        gv_ig_coins: { f: 'ig/coins.webp', w: 138, h: 101 },
        gv_ig_crown_lose: { f: 'ig/crown_lose.webp', w: 125, h: 66 },
        gv_ig_crown_win: { f: 'ig/crown_win.webp', w: 83, h: 60 },
        gv_ig_door: { f: 'ig/door.webp', w: 234, h: 175 },
        gv_ig_finding: { f: 'ig/finding.webp', w: 277, h: 115 },
        // 02/11: khung go popup trong van (mockup g9_leave/broke/result/win/lose: vien go day bo goc tron,
        // chi vang trong) - 9-slice; phao giay GIN!/VICTORY (mot lop ca man, tam tach g9_gin)
        gv_ig_frame: { f: 'ig/frame.webp', w: 865, h: 525, ins: [100, 100, 100, 100] },
        gv_ig_confetti: { f: 'ig/confetti.webp', w: 1361, h: 546 },
        gv_ig_vid_badge: { f: 'ig/vid_badge.webp', w: 97, h: 81 },
        gv_ig_gin_panel: { f: 'ig/gin_panel.webp', w: 1144, h: 269, ins: [90, 0, 90, 0] },
        gv_ig_gin_ring: { f: 'ig/gin_ring.webp', w: 246, h: 234 },
        gv_ig_knock_banner: { f: 'ig/knock_banner.webp', w: 770, h: 281, ins: [170, 0, 170, 0] },
        // 03/11 khuya lan 2 (anh: "mui ten cat loi", "o net dut phai to bang 1 la", "ko ro border ma chi co anh
        // sang loe dang sau"): ve lai Codex nen trong suot, chua le - khong con cat tu mockup.
        gv_ig_lay_arrow: { f: 'ig/lay_arrow2.webp', w: 157, h: 138 },
        gv_ig_lay_glow: { f: 'ig/lay_glow.webp', w: 200, h: 287 },
        gv_ig_lay_slot: { f: 'ig/lay_slot2.webp', w: 158, h: 219 },
        gv_ig_medal1_lose: { f: 'ig/medal1_lose.webp', w: 106, h: 93 },
        gv_ig_medal1_win: { f: 'ig/medal1_win.webp', w: 113, h: 122 },
        gv_ig_medal2_lose: { f: 'ig/medal2_lose.webp', w: 106, h: 95 },
        gv_ig_medal2_win: { f: 'ig/medal2_win.webp', w: 97, h: 78 },
        gv_ig_name_pill: { f: 'ig/name_pill.webp', w: 315, h: 81, ins: [60, 0, 60, 0] },
        gv_ig_peek_glow: { f: 'ig/peek_glow.webp', w: 221, h: 87, s: 2 },
        gv_ig_pile_arrow: { f: 'ig/pile_arrow.webp', w: 73, h: 82 },     // 02/11 khuya: Codex ve lai (kit/ig_fix)
        gv_ig_plaque_broke: { f: 'ig/plaque_broke.webp', w: 652, h: 122, ins: [80, 0, 80, 0] },
        gv_ig_plaque_leave: { f: 'ig/plaque_leave.webp', w: 532, h: 120, ins: [80, 0, 80, 0] },
        gv_ig_plaque_peek: { f: 'ig/plaque_peek.webp', w: 638, h: 104, ins: [70, 0, 70, 0] },
        gv_ig_plaque_result: { f: 'ig/plaque_result.webp', w: 695, h: 148, ins: [80, 0, 80, 0] },
        gv_ig_plaque_start: { f: 'ig/plaque_start.webp', w: 659, h: 125, ins: [63, 0, 63, 0] },   // 02/11 khuya: Codex ve lai
        gv_ig_purse: { f: 'ig/purse.webp', w: 448, h: 235 },
        gv_ig_row1: { f: 'ig/row1.webp', w: 786, h: 110, ins: [70, 0, 70, 0] },
        gv_ig_row2: { f: 'ig/row2.webp', w: 747, h: 83, ins: [60, 0, 60, 0] },
        gv_ig_score_panel: { f: 'ig/score_panel.webp', w: 772, h: 356, ins: [90, 90, 90, 90] },
        gv_ig_start_rays: { f: 'ig/start_rays.webp', w: 488, h: 203, s: 2 },
        gv_ig_start_title: { f: 'ig/start_title.webp', w: 891, h: 278 },
        gv_boost_peek_off: { f: 'ig/boost_peek_off.webp', w: 222, h: 93 },
        gv_boost_swap_off: { f: 'ig/boost_swap_off.webp', w: 222, h: 92 }
    };

    // 24 avatar tròn (res/GinVegas/av) - tên đi theo mặt, không rút ngẫu nhiên riêng.
    var AV_NAME = {
        av_f_01: 'JESSICA', av_f_02: 'LINDA', av_f_03: 'MOLLY', av_f_04: 'TIANA', av_f_05: 'ROSA', av_f_06: 'HELEN',
        av_f_07: 'CLAIRE', av_f_08: 'DIANE', av_f_09: 'MAYA', av_f_10: 'SIENNA', av_f_11: 'ELENA', av_f_12: 'MARTHA',
        av_m_01: 'JAKE', av_m_02: 'WALTER', av_m_03: 'MARCUS', av_m_04: 'DIEGO', av_m_05: 'GREG', av_m_06: 'WYATT',
        av_m_07: 'RYAN', av_m_08: 'OSCAR', av_m_09: 'CALVIN', av_m_10: 'CARLOS', av_m_11: 'LOGAN', av_m_12: 'NICK'
    };
    var AV_POOL = { f: [], m: [] };
    // 02/11 khuya (anh: "avatar cua minh dung 1 anh khac, phu hop ca nam lan nu"): bich vang tren nhung teal (Codex kit/av_me2).
    var AV_ME = 'gv_av_me';
    IMG.gv_av_me = { f: 'av/av_me.webp', w: 160, h: 160 };
    (function () {
        for (var k in AV_NAME) {
            IMG['gv_' + k] = { f: 'av/' + k + '.webp', w: 160, h: 160 };
            AV_POOL[k.charAt(3)].push('gv_' + k);
        }
    })();

    // id nỉ trong CardSkins.FELTS -> bàn Vegas (giữ id: đồ đã mua vẫn còn).
    var FELT = {
        casino: { bg: 'bg_vegas.webp', name: 'VEGAS CLASSIC' },
        green: { bg: 'bg_riverboat.webp', name: 'RIVERBOAT' },
        garden: { bg: 'bg_montecarlo.webp', name: 'MONTE CARLO' },
        carpet: { bg: 'bg_palace.webp', name: 'GOLDEN PALACE' },
        ocean: { bg: 'bg_diamond.webp', name: 'DIAMOND SKY' }
    };
    var BG_W = 1600, BG_H = 900, BG_CAP = 430;     // nền 16:9; màn rộng hơn chỉ giãn dải giữa

    /**
     * Key TonkUi.IMG DÙNG CHUNG bị ĐỔI ẢNH khi đang ở Gin (install lưu bản gốc,
     * uninstall trả lại). Giá trị = { f, w, h, ins? } trong res/GinVegas/, hoặc
     * chuỗi = mượn nguyên bản ghi của key gv_* khác. File khác (sảnh, popup) thêm
     * bằng GinVegas.remap({...}) lúc nạp file, trước khi scene Gin chạy.
     */
    // ring_turn = quang loang ra luc vao luot (TgKit._clockStart): vong neon trang (09/11, GinTable._clockStart nhuom xanh
    // ringCol(1) cho cung mau vong dem).
    // box_dark / close / btn_* = khung + nut cua MOI popup TgKit (panel, sheet, confirm) -> bo kit Vegas.
    var REMAP = {
        avatar_me: AV_ME, ring_turn: 'gv_tm_white_me',
        box_dark: 'gv_ui_frame', close: 'gv_ui_close',
        btn_green: 'gv_ui_btn_green', btn_blue: 'gv_ui_btn_blue', btn_orange: 'gv_ui_btn_orange',
        btn_yellow: 'gv_ui_btn_orange', btn_big_yellow: 'gv_ui_btn_orange', btn_big_blue: 'gv_ui_btn_blue',
        coin_icon: 'gv_ui_coins'
    };
    (function () {
        var E = ['happy', 'laugh', 'love', 'cool', 'party', 'money', 'smirk', 'think', 'sweat', 'eyeroll',
                 'shock', 'sad', 'cry', 'angry', 'sleep', 'clap', 'thumbs', 'pray', 'wave', 'fire'];
        for (var i = 0; i < E.length; i++) REMAP['emo_' + E[i]] = { f: 'emoji/' + E[i] + '.webp', w: 128, h: 128 };
    })();

    var _saved = null;

    function _path(f) { return DIR + f; }

    /**
     * 02/11 toi: anh doi qua CDN ma GIU TEN (cards.webp, logo, score...) KHONG an trong cung phien app -
     * TextureCache giu texture cu theo duong dan, addSpriteFrames bo qua plist da nap (memory
     * anh-cdn-khong-an-ngay-trong-phien). File JS nay duoc nap lai moi ban CDN moi -> `_fresh` = true ->
     * lan install dau tien go sach anh Gin Vegas khoi cache mot lan (cac lan sau trong phien thi giu).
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
        } catch (e) { cc.log('GinVegas: go cache anh loi ' + e); }
    }

    /**
     * Nhac nen Vegas (scratch-mh/card-audio/card_sound.py): sanh = big band casino (120 BPM), ban = lounge jazz piano
     * trio (96 BPM). `loop` = so mau vong / 32000 (card_sound.py in "vong ... mau"); file = vong + 1,5 s duoi.
     */
    var MUSIC = {
        lobby: { path: DIR + 'snd/m_lobby.ogg', loop: 2559840 / 32000, vol: 0.4 },
        table: { path: DIR + 'snd/m_table.ogg', loop: 2559945 / 32000, vol: 0.45 }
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
            felts: []
        };
        CardAssets.faceFrame = function (card) {
            if (card >= 0 && card <= 51) {
                var f = cc.spriteFrameCache.getSpriteFrame('gv_' + CardDefs.code(card));
                if (f) return f;
            }
            return _saved.faceFrame.call(CardAssets, card);
        };
        CardSkins.backImgFrame = function (sk) {
            sk = sk || CardSkins.back();
            return cc.spriteFrameCache.getSpriteFrame('gv_back_' + sk.id) || _saved.backImgFrame.call(CardSkins, sk);
        };
        for (i = 0; i < CardSkins.FELTS.length; i++) {
            var fe = CardSkins.FELTS[i], v = FELT[fe.id];
            _saved.felts.push({ o: fe, bg: fe.bg, name: fe.name });
            if (v) { fe.bg = _path(v.bg); fe.name = v.name; }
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
        for (var i = 0; i < _saved.felts.length; i++) {
            var s = _saved.felts[i];
            s.o.bg = s.bg; s.o.name = s.name;
        }
        for (var k in _saved.img) {
            if (_saved.img[k]) TonkUi.IMG[k] = _saved.img[k];
            else delete TonkUi.IMG[k];
        }
        _saved = null;
        if (typeof CardSnd !== 'undefined') CardSnd.stopAll();      // roi Gin: tat nhac ngay
    }

    /** Sprite ảnh gv_* đúng cỡ thiết kế (px / 1,8). */
    function img(k) {
        var sp = TonkUi.sprite(k);
        var a = TonkUi.IMG[k];
        sp.setScale(PX * ((a && a.s) || 1));
        return sp;
    }

    /** Chữ Poppins có bóng mờ (như mockup). `bold` = Poppins Bold, mặc định ExtraBold. */
    function text(s, size, o) {
        o = o || {};
        return TonkUi.text(s, size, {
            font: o.bold ? FONT_B : FONT,
            color: o.color || cc.color(255, 255, 255),
            ax: o.ax, ay: o.ay,
            shadow: (o.shadow === undefined) ? true : o.shadow,
            shadowColor: o.shadowColor || cc.color(8, 22, 24)
        });
    }
    var FONT = DIR + 'Poppins-ExtraBold.ttf', FONT_B = DIR + 'Poppins-Bold.ttf';

    /**
     * 02/11 khuya (anh: "text huong dan giua ban chua giong demo va kho doc"): dong chu giua ban nhu mockup -
     * Poppins BOLD (khong ExtraBold), kem, vien toi manh deu quanh chu + bong do THANG xuong (khong lech cheo).
     */
    function lineText(s, size, o) {
        o = o || {};
        var node = TonkUi.text(s, size, {
            font: o.xbold ? FONT : FONT_B, color: o.color || cc.color(255, 245, 224), ax: o.ax, ay: o.ay,
            shadow: true, shadowColor: o.shadowColor || cc.color(2, 20, 20),
            outline: o.outline || cc.color(5, 36, 34), outlineW: o.outlineW || 0.5
        });
        var sh = node.getChildren()[0];
        if (sh) sh.setPosition(0, -(o.shDY || 1.9));
        return node;
    }

    /**
     * Nền bàn theo nỉ đang chọn. Màn 16:9 phủ vừa khít; màn rộng hơn (20:9...)
     * KHÔNG phóng cả ảnh (mất viền gỗ trên/dưới) mà giãn dải giữa theo ngang,
     * hai đầu bàn (góc bo + đồ trang trí) giữ nguyên.
     */
    function tableBg(W, H) {
        var sk = CardSkins.feltSkin();
        var f = (sk && sk.bg && sk.bg.indexOf(DIR) === 0) ? sk.bg : _path('bg_vegas.webp');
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

    /**
     * Nút chức năng 2 trạng thái (PASS xanh thép / TAKE lục / KNOCK hổ phách /
     * DISCARD đỏ). Cùng giao diện với TonkUi.tableButton: setEnabled, setLabel,
     * isEnabled, setAd (không dùng), isAd. Bấm lúc tắt vẫn gọi `cb` như bản cũ -
     * nơi gọi tự kiểm luật.
     */
    function button(layer, kind, label, cb, z) {
        var node = new cc.Node();
        var w = IMG['gv_btn_' + kind + '_off'].w * PX, h = IMG['gv_btn_' + kind + '_off'].h * PX;
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        var vis = new cc.Node();
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = img('gv_btn_' + kind), off = img('gv_btn_' + kind + '_off');
        vis.addChild(on, 0);
        vis.addChild(off, 0);
        var t = text(label, 17, { shadowColor: cc.color(40, 16, 6) });
        t.setPosition(0, 1);
        vis.addChild(t, 2);
        var en = true;
        var redraw = function () {
            on.setVisible(en);
            off.setVisible(!en);
            t.setColor(en ? cc.color(255, 255, 255) : OFF_INK[kind]);
        };
        redraw();
        node.setEnabled = function (v) { v = !!v; if (v === en) return; en = v; redraw(); };
        node.setLabel = function (s) { t.setString(s); };
        node.isEnabled = function () { return en; };
        node.setAd = function () {};
        node.isAd = function () { return false; };
        _touch(node, vis, w, h, cb);
        layer.addChild(node, z || 8);
        return node;
    }
    var OFF_INK = {
        pass: cc.color(150, 160, 172), take: cc.color(140, 175, 150),
        knock: cc.color(196, 170, 110), discard: cc.color(196, 136, 130)
    };

    /**
     * Nút BOOSTER tím viền vàng (PEEK / SWAP): đĩa icon bên trái, huy hiệu video
     * đỏ khi phải xem quảng cáo, dấu tích vàng khi đã dùng trong ván.
     */
    function booster(layer, kind, label, cb, z) {
        var node = new cc.Node();
        var a = IMG['gv_boost_' + kind];
        var w = a.w * PX, h = a.h * PX;
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        var vis = new cc.Node();
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = img('gv_boost_' + kind), used = img('gv_boost_' + kind + '_used');
        vis.addChild(on, 0);
        vis.addChild(used, 0);
        // 02/11 (mockup g9_knock): TAT ma CHUA dung (khong phai luot minh) = pill xam,
        // huy hieu video xam; DA dung trong van = dau tich vang (anh _used).
        var off = IMG['gv_boost_' + kind + '_off'] ? img('gv_boost_' + kind + '_off') : null;
        if (off) vis.addChild(off, 0);
        var t = text(label, 16, { shadowColor: cc.color(30, 8, 50) });
        t.setPosition(w * 0.14, -1);
        vis.addChild(t, 2);
        var en = true, usedOn = !off;
        var redraw = function () {
            on.setVisible(en);
            used.setVisible(!en && usedOn);
            if (off) off.setVisible(!en && !usedOn);
            t.setColor(en ? cc.color(255, 255, 255) : (usedOn ? cc.color(190, 170, 210) : cc.color(150, 156, 164)));
        };
        redraw();
        node.setEnabled = function (v) { v = !!v; if (v === en) return; en = v; redraw(); };
        /** Da dung luot booster trong van (dau tich) hay chi dang tat. */
        node.setUsed = function (v) { v = !!v || !off; if (v === usedOn) return; usedOn = v; redraw(); };
        node.setLabel = function (s) { t.setString(s); };
        node.isEnabled = function () { return en; };
        node.setAd = function () {};
        node.isAd = function () { return true; };
        _touch(node, vis, w, h, cb);
        layer.addChild(node, z || 8);
        return node;
    }

    /* -- 02/11: bo dung popup / nut cho cac man TRONG VAN (g9_*) ------------- */

    /** Khung 9-slice cho anh gv_* ve o x1,8 (ins tinh theo px anh). */
    function slice9(k, w, h) { return TonkUi.slice(k, w, h, PX); }

    /**
     * Bat cham cho nut trong popup: `parent._fixedLs` (hop hoi uu tien co dinh,
     * nhu TonkUi.popup) thi dang ky -60 va tu go khi nut da roi cay; khong thi
     * listener theo cay node.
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
     * Nut pill vien vang (gv_ui_btn_green / blue / red / orange, gv_ig_btn_gold...)
     * chu Poppins dam. Tra node (neo giua) co setLabel / setEnabled / isEnabled /
     * .lb (chu) / .vis (node hinh - gan them icon vao day).
     * o: { size, color, shadowColor, tx, ty, z }
     */
    function igPill(parent, key, label, w, h, cb, o) {
        o = o || {};
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        vis.addChild(slice9(key, w, h), 0);
        var t = text(label, o.size || 20, { color: o.color, shadowColor: o.shadowColor || cc.color(40, 16, 6) });
        t.setPosition(o.tx || 0, (o.ty === undefined) ? 1 : o.ty);
        vis.addChild(t, 2);
        node.lb = t;
        node.vis = vis;
        var en = true;
        node.setLabel = function (s) { t.setString(s); };
        node.setEnabled = function (v) { en = !!v; };
        node.isEnabled = function () { return en; };
        node.setAd = function () {};
        node.isAd = function () { return false; };
        _touchIn(node, vis, w, h, function () { if (en && cb) cb(); }, parent);
        parent.addChild(node, o.z || 3);
        return node;
    }

    /**
     * Hop popup Vegas giua man: nen toi + khung go vien vang (gv_ui_frame,
     * 9-slice). o: { fixed (bat cham uu tien co dinh nhu hop hoi TonkUi.popup),
     * dim, dx, dy, frame (khoa anh khung khac, vd gv_ig_frame) }. Tra { node, x, y, w, h, cx, cy, close }.
     */
    function igPopup(layer, w, h, o) {
        o = o || {};
        var W = layer.W || cc.winSize.width, H = layer.H || cc.winSize.height;
        var node = new cc.Node();
        layer.addChild(node, CardTable.Z_POPUP);
        var dim = (o.dim === undefined) ? 150 : o.dim;
        var scrim = new cc.DrawNode();
        scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, dim), 0, cc.color(0, 0, 0, dim));
        node.addChild(scrim, 0);
        var cx = W / 2 + (o.dx || 0), cy = H / 2 + (o.dy || 0);
        var box = slice9(o.frame || 'gv_ui_frame', w, h);
        box.setPosition(cx, cy);
        node.addChild(box, 1);
        var p = { node: node, x: cx - w / 2, y: cy - h / 2, w: w, h: h, cx: cx, cy: cy, box: box };
        var sl = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (o.fixed && TonkUi.gone(node)) { unlisten(sl); return false; }
                return true;
            }
        });
        if (o.fixed) {
            node._fixedLs = [sl];
            cc.eventManager.addListener(sl, -50);
            p.close = function () {
                for (var i = 0; i < node._fixedLs.length; i++) unlisten(node._fixedLs[i]);
                node._fixedLs = [];
                node.removeFromParent(true);
            };
        } else {
            cc.eventManager.addListener(sl, node);
            p.close = function () { node.removeFromParent(true); };
        }
        node.closePopup = p.close;
        TonkUi.popupsOnTop(layer, CardTable.Z_POPUP);
        return p;
    }

    /** Anh gv_* dat vao `parent` tai (x, y), z. */
    function igPut(parent, k, x, y, z) {
        var sp = img(k);
        sp.setPosition(x, y);
        parent.addChild(sp, z || 0);
        return sp;
    }

    /** Chu Poppins dat vao `parent` tai (x, y). o nhu text() + { z }. */
    function igText(parent, s, size, x, y, o) {
        var t = text(s, size, o);
        t.setPosition(x, y);
        parent.addChild(t, (o && o.z) || 3);
        return t;
    }

    /** Bang ten 9-slice (key) rong w + chu giua. o: { tx, ty, shadowColor }. Tra node (.lb .bg .w). */
    function plaque(key, w, txt, size, col, o) {
        o = o || {};
        var a = TonkUi.IMG[key];
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var h = a.h * PX;
        var bg = slice9(key, w, h);
        node.addChild(bg, 0);
        var lb = text(txt, size, { color: col || cc.color(255, 255, 255),
                                   shadowColor: o.shadowColor || cc.color(10, 24, 22) });
        lb.setPosition(o.tx || 0, (o.ty === undefined) ? 0 : o.ty);
        node.addChild(lb, 1);
        node.lb = lb;
        node.bg = bg;
        node.w = w;
        return node;
    }

    /**
     * Hop hoi Vegas (mockup g9_leave) - CUNG chu ky CardTable.confirmBox / TonkUi.confirm
     * (title, sub, onYes, onNo, subCol) + `line1` (dong trang duoi cua; mac dinh cau trong ban).
     * Ban (GinTable.confirmBox) va sanh (_exitPopup) dung chung - mot cau hoi, mot cai hop.
     * 'LEAVE ...' co cua + LEAVE do / STAY xanh; hop khac YES xanh / NO do, khong cua. Back = onNo.
     */
    function askBox(layer, title, sub, onYes, onNo, subCol, line1) {
        var G = GinTable.GV, V = G.leave;
        var leave = /^LEAVE/.test(title || '');
        var p = igPopup(layer, V.w, leave ? V.h : V.h2, { fixed: true, dx: V.dx, dy: V.dy, frame: 'gv_ig_frame' });
        var node = p.node, cx = p.cx, top = p.y + p.h;
        var plq = plaque('gv_ig_plaque_leave', TonkUi.IMG.gv_ig_plaque_leave.w * PX, title,
                         V.titleSize, G.gold, { tx: leave ? V.titleTX : 0, ty: V.titleTY, shadowColor: cc.color(40, 20, 0) });
        var probe = plq.lb.getContentSize().width;
        if (probe + 50 > plq.w) {
            plq = plaque('gv_ig_plaque_leave', probe + 50, title, V.titleSize, G.gold,
                         { tx: leave ? V.titleTX : 0, ty: V.titleTY, shadowColor: cc.color(40, 20, 0) });
        }
        plq.setPosition(cx + V.titleDX, top + V.titleDY);
        node.addChild(plq, 4);
        var close = function () { p.close(); };
        var no = function () { close(); if (onNo) onNo(); };
        var xb = igPill(node, 'gv_ui_close', '', V.closeD, V.closeD * 68 / 70, no, { z: 6 });
        xb.setPosition(p.x + p.w + V.closeDX, top + V.closeDY);
        var y = top;
        if (leave) {
            igPut(node, 'gv_ig_door', cx + V.doorDX, top + V.doorDY, 3);
            igText(node, line1 || 'Back to the lobby - this match ends.', V.l1Size, cx + V.l1DX, top + V.l1DY,
                   { color: cc.color(255, 255, 255), bold: true, shadowColor: cc.color(8, 22, 20), z: 4 });
            y = top + V.l2DY;
        } else y = top + V.l2DY2;
        if (sub) {
            var sb = igText(node, sub, V.l2Size, cx + V.l2DX, y,
                            { color: subCol ? G.red : G.cream, shadowColor: cc.color(30, 8, 6), z: 4 });
            var mw = p.w - 60, sw = sb.getContentSize().width;
            if (sw > mw) sb.setScale(mw / sw);
        }
        var by = p.y + (leave ? V.btnDY : V.btnDY2);
        var yes = igPill(node, leave ? 'gv_ui_btn_red' : 'gv_ui_btn_green', leave ? 'LEAVE' : 'YES',
                         V.btnW, V.btnH, function () { close(); if (onYes) onYes(); },
                         { size: V.btnSize[0], color: G.cream, shadowColor: cc.color(40, 6, 4), z: 5 });
        yes.setPosition(cx - V.btnDX, by);
        var nob = igPill(node, leave ? 'gv_ui_btn_green' : 'gv_ui_btn_red', leave ? 'STAY' : 'NO',
                         V.btnW, V.btnH, no,
                         { size: V.btnSize[1], color: G.cream, shadowColor: cc.color(6, 30, 8), z: 5 });
        nob.setPosition(cx + V.btnDX2, by);
        node._onBack = no;
        return node;
    }

    function _touch(node, vis, w, h, cb) {
        var rect = cc.rect(0, 0, w, h);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                var tg = event.getCurrentTarget();
                for (var p = tg; p; p = p.getParent()) if (!p.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation()))) return false;
                vis.setScale(0.93);
                return true;
            },
            onTouchEnded: function (touch, event) {
                var tg = event.getCurrentTarget();
                vis.setScale(1);
                if (cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation())) && cb) {
                    if (typeof CardSnd !== 'undefined') CardSnd.play('click');
                    cb();
                }
            },
            onTouchCancelled: function () { vis.setScale(1); }
        }), node);
    }

    /**
     * 02/11 khuya (anh: "khi duoc gin / big gin thi gui can lam effect that dep that wow"; "victory anh sang ko chuyen
     * dong, lai con ro vet cat ngang"): bo hieu ung anh sang Vegas - anh Codex nen trong suot, tia / qua cau mo dan
     * TRON nen xoay, phong to bao nhieu cung khong lo mep. Moi ham tu gan node vao `parent` ngay (JSB nha node chua gan).
     */
    /** Tron CONG (anh sang) - theo texture co nhan san alpha hay khong (nhu ALArt.additive). */
    function additive(sp) {
        var tx = sp.getTexture && sp.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
        if (sp.setBlendFunc) sp.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
        return sp;
    }
    var fx = {
        /** Chum tia vang XOAY (2 lop nguoc chieu) + nhip tho, no ra sau `delay`. Tra node (cascade opacity). */
        burst: function (parent, x, y, z, k, delay) {
            var node = new cc.Node();
            node.setCascadeOpacityEnabled(true);
            node.setPosition(x, y);
            parent.addChild(node, z);
            var a = img('gv_fx_burst'), b = img('gv_fx_burst');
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
            var r = additive(img('gv_fx_ring'));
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
                var sp = additive(img('gv_fx_star'));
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
        /** Sao nhay lap lanh ngau nhien trong khung w x h quanh (x, y): moi `every` giay mot sao, suot `sec` giay. */
        twinkle: function (parent, x, y, w, h, z, every, sec, k, delay) {
            var host = new cc.Node();
            parent.addChild(host, z);
            var one = function () {
                var sp = additive(img('gv_fx_star'));
                var s0 = sp.getScale() * (k || 1) * (0.3 + Math.random() * 0.45);
                sp.setPosition(x + (Math.random() - 0.5) * w, y + (Math.random() - 0.5) * h);
                sp.setScale(0.01);
                host.addChild(sp, 0);
                sp.runAction(cc.sequence(cc.spawn(cc.sequence(cc.scaleTo(0.16, s0).easing(cc.easeSineOut()),
                                                              cc.scaleTo(0.3, 0.01).easing(cc.easeSineIn())),
                                                  cc.rotateBy(0.46, 90)),
                                         cc.removeSelf()));
            };
            if (!sec) {      // sec = 0: nhay mai (bang dung yen cho nguoi bam)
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
            var o = additive(img('gv_fx_orb')), ow = IMG.gv_fx_orb.w * PX, bs = o.getScale();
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
        /** 03/11 (KNOCK dap ban): bui bung ra doc mat ban tai (x, y), no het rong `w` du roi tan. */
        dust: function (parent, x, y, z, w, delay) {
            var d = img('gv_fx_dust'), s0 = d.getScale() * w / (IMG.gv_fx_dust.w * PX);
            d.setPosition(x, y);
            d.setScale(s0 * 0.3);
            d.setOpacity(0);
            parent.addChild(d, z);
            d.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.04, 255),
                cc.spawn(cc.scaleTo(0.6, s0).easing(cc.easeExponentialOut()), cc.sequence(cc.delayTime(0.18), cc.fadeOut(0.5))),
                cc.removeSelf()));
        },
        /** 03/11: tia va dap (net toa tron, tam rong) loe ra tu (x, y) toi `k` lan anh goc roi tat nhanh. */
        lines: function (parent, x, y, z, k, delay) {
            var l = additive(img('gv_fx_lines')), s0 = l.getScale() * k;
            l.setPosition(x, y);
            l.setScale(s0 * 0.55);
            l.setRotation(Math.random() * 30);
            l.setOpacity(0);
            parent.addChild(l, z);
            l.runAction(cc.sequence(cc.delayTime(delay || 0), cc.fadeTo(0.03, 255),
                cc.spawn(cc.scaleTo(0.32, s0).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(0.1), cc.fadeOut(0.24))),
                cc.removeSelf()));
        },
        /** 03/11: `n` cum khoi tua ra HAI BEN tu (x, y) (le trai / chan phai), troi xa `dist` du. */
        puffs: function (parent, x, y, z, n, dist, delay, k) {
            for (var i = 0; i < n; i++) {
                var p = img('gv_fx_puff' + (i % 3)), s0 = p.getScale() * (k || 1) * (0.7 + Math.random() * 0.5);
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
        /**
         * 05/11 (luat popup co action; anh bat o Pusoy Dos: "anh sang quet qua hoi to va tho, cho vua slot va nhe nhang
         * hon"): VET SANG MANH (Codex fx/streak, mep mem) quet ngang qua LONG o - cat trong khung bo tron w x h goc `r`
         * tam (x, y) bang ClippingNode + stencil DrawNode ve MOT lan (khong ve lai moi khung). `every` > 0 = lap moi
         * `every` giay tu `delay`; o: { col, peak (do sang dinh, mac dinh 150), dur (giay qua o), len (cao vet / h),
         * wk (he so be ngang vet) }. Tra ve ClippingNode.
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
                var s = additive(img('gv_fx_streak')), b = s.getScale();
                var kk = h * (o.len || 1.2) / (IMG.gv_fx_streak.h * PX);
                s.setScaleX(b * kk * (o.wk || 1));
                s.setScaleY(b * kk);
                s.setColor(o.col || cc.color(255, 246, 222));
                var sw = IMG.gv_fx_streak.w * PX * kk * (o.wk || 1);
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
        /** Tron CONG sang cho sprite (dung o file khac: popup sanh). */
        additive: function (sp) { return additive(sp); },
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

    /**
     * 03/11 khuya (anh: "Gold bay (vi du khi nhan daily, free coin) hoi nho, cho to hon va bay feeling da hon"):
     * xu bay Vegas thay TgKit `_flyCoins` (chong xu 22 diem, bay thang). Nhip:
     *   1. loe sang + sao bung tai cho nhan;
     *   2. tung dong xu 46 diem (cu 22; `n` gap ~1,8 lan cu, 10..20) BUNG ra vong elip quanh do, nay to roi ve co, xoay lat lien tuc;
     *   3. lan luot bay CONG (bezier vong len) ve vi, nho dan; moi dong cham vi: tia sao + vi nay + tieng xu.
     * `onLand` goi MOT lan khi dong dau cham vi (nhu ban cu: thuong la _sync vi). `bump()` goi moi lan cham.
     */
    function flyCoins(layer, fromX, fromY, count, tg, onLand, bump, z) {
        tg = tg || { x: (layer.W || cc.winSize.width) - 60, y: (layer.H || cc.winSize.height) - 30 };
        z = z || (CardTable.Z_POPUP + 5);
        var n = Math.max(10, Math.min(20, Math.round((count || 6) * 1.8)));
        var D = 46, k = D / IMG.gv_fx_coin.w, landed = false;
        var land = function () {
            if (!landed) { landed = true; if (onLand) onLand(); }
        };
        var snd = function () { if (typeof CardSnd !== 'undefined') CardSnd.play('coin'); };
        // 1. loe sang + sao tai cho nhan
        var gl = additive(img('gv_fx_glow'));
        var gs = gl.getScale();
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
                var c = img('gv_fx_coin');
                c.setScale(k);
                holder.addChild(c);
                // xoay lat: chi co gian ngang, lech pha moi dong (RepeatForever o NGOAI cung - bay JSB)
                var ph = 0.14 + Math.random() * 0.08;
                c.setScaleX(k * (0.2 + Math.random() * 0.8));
                c.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(ph, k * 0.12, k).easing(cc.easeSineIn()),
                                                         cc.scaleTo(ph, k, k).easing(cc.easeSineOut()))));
                var ang = (i / n) * Math.PI * 2 + Math.random() * 0.6;
                var rad = 55 + Math.random() * 60;
                var bx = fromX + Math.cos(ang) * rad, by = fromY + Math.sin(ang) * rad * 0.7;
                var pop = 0.30, hold = 0.10 + i * 0.045, fly = 0.55 + Math.random() * 0.12;
                // cong vong LEN roi chui xuong vi: diem kiem soat lech ve phia tren duong noi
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
                        var st = additive(img('gv_fx_star'));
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
        layer.scheduleOnce(function () { land(); }, 0.30 + 0.10 + (n - 1) * 0.045 + 0.67 + 0.3);
    }

    /**
     * 09/12/2026 (iOS NGANG, anh: "10 game bai ngang van chua co safezone"): le an toan HAI BEN (tai tho / Dynamic Island
     * + goc bo) theo diem thiet ke cc.winSize = GameUtils.safeSideDesign() (max trai / phai, doi xung). Chi iOS ngang > 0;
     * Android / portal cu chua co ham = 0 -> bo cuc y nguyen tung diem. Nen van phu kin, chi UI bam mep doi vao S.
     */
    function safeX() {
        if (typeof GameUtils === 'undefined' || !GameUtils.safeSideDesign) return 0;
        var v = 0;
        try { v = +GameUtils.safeSideDesign(); } catch (e) { v = 0; }
        return (v > 0) ? Math.round(v) : 0;
    }

    return {
        unlisten: unlisten,
        safeX: safeX,
        DIR: DIR,
        PX: PX,
        fx: fx,
        flyCoins: flyCoins,
        IMG: IMG,
        FONT: FONT,
        FONT_B: FONT_B,
        lineText: lineText,
        AV_NAME: AV_NAME,
        AV_POOL: AV_POOL,
        AV_ME: AV_ME,
        FELT: FELT,
        install: install,
        MUSIC: MUSIC,
        music: music,
        /** Thêm key IMG dùng chung cần đổi ảnh khi ở Gin (xem REMAP). */
        remap: function (map) { for (var k in map) REMAP[k] = map[k]; },
        /** Đăng ký thêm ảnh gv_* riêng của Gin (sảnh, popup...). Gọi lúc nạp file. */
        add: function (map) { for (var k in map) IMG[k] = map[k]; },
        uninstall: uninstall,
        img: img,
        slice9: slice9,
        igPill: igPill,
        igPopup: igPopup,
        igPut: igPut,
        igText: igText,
        plaque: plaque,
        askBox: askBox,
        text: text,
        tableBg: tableBg,
        button: button,
        booster: booster,
        /** Tên theo mặt avatar ('gv_av_m_08' -> 'OSCAR'). */
        avName: function (key) { return AV_NAME[('' + key).replace(/^gv_/, '')] || ''; },
        /** Màu nhuộm mặt bài theo bộ (mockup: bộ 1 lục nhạt, 2 lam nhạt, 3 tím nhạt). */
        // 02/11 khuya (anh: "mau card khi ghep thanh bo hoi nhat va kho nhin"): dam hon ban mockup (luc / lam / tim / vang /
        // hong / cam), van la nen nhat de chu + chat tren la ro.
        MELD_SHADE: [[196, 238, 186], [192, 208, 252], [226, 196, 248], [250, 230, 160], [250, 200, 214], [250, 214, 172]]
    };
})();
