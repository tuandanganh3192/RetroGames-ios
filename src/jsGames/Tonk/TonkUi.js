/**
 * Tonk - TonkUi.js - lop ve bang ART (Tongits Go), thay cho DrawNode.
 *
 * Moi thu trong file nay deu la sprite doc tu res/Tonk/ (xem
 * tools/extract_tonk_art.py: nguon la ban unpack Tongits Go, ART_MAP.md tra
 * nguoc duoc tung file ve prefab goc). Khong co mot nut/khung nao ve tay o day
 * nua - luat resource goc cua du an.
 *
 * -- VI SAO LA MOT SINGLETON RIENG, KHONG NHET VAO CardKit ------------------
 *
 * res/Tonk chi khai o phan CDN cua Tonk. CardTable/CardLobby van la lop dung
 * chung cua tam game bai va van ve bang DrawNode; Tonk GHI DE tung ham dung
 * (`_buildFelt`, `_buildTopBar`, `TonkTable.button`...) de goi sang day. Nen
 * file nay phai tu dung duoc mot minh: chi phu thuoc cc/ccui va TonkDefs.
 *
 * -- 9-SLICE O TY LE 0,5 ------------------------------------------------------
 *
 * Art goc ve cho man 1920x1080, tuc ~2,2 lan khung 800x500 cua ta. Keo mot
 * Scale9Sprite thang ve co thiet ke thi phan VIEN (cap) van giu nguyen co goc:
 * nut PLAY 355x92 ma cap tren 54 + duoi 59 = 113 > 92 la hai cap de len nhau,
 * ve rach. Nen moi slice dung o he toa do NGUON (contentSize = w/0,5) roi
 * setScale(0,5): vien co ve dung nua, phan giua keo vua co.
 *
 * -- OPACITY ------------------------------------------------------------------
 *
 * setOpacity tren Scale9Sprite / ccui.Text KHONG tin duoc trong JSB (bai hoc
 * BlockBlast/Lines7). O day chi mo/nhay bang opacity tren cc.Sprite thuan
 * (vong dem gio), con "nut toi" thi doi HAN sang sprite xam chu khong lam mo.
 */

var TonkUi = (function () {

    var DIR = 'res/Tonk/';

    // Kich thuoc NGUON ghi cung, khong hoi getContentSize: duong roi ve
    // cc.Sprite (khi engine thieu Scale9Sprite) can so nay TRUOC khi texture
    // kip nap, va ghi cung thi thieu file cung khong chia cho 0.
    // ins = [trai, tren, phai, duoi] tinh bang pixel nguon.
    var IMG = {
        table_bg:   { f: 'table_bg.jpg', w: 1600, h: 800 },
        // lobby_bg + npc: MOI GAME MOT BO o res/Lobby/<Game>/, dang ky bang lobbyArt() (14/09).

        avatar_1:   { f: 'avatar_1.png', w: 157, h: 159 },
        avatar_me:  { f: 'avatar_me.png', w: 128, h: 128 },
        clock_ring: { f: 'clock_ring.png', w: 144, h: 144 },
        clock_arc:  { f: 'clock_arc.png',  w: 144, h: 144 },
        btn_sort:   { f: 'btn_sort.png',  w: 59,  h: 67 },
        btn_drop:   { f: 'btn_drop.png',  w: 172, h: 92, ins: [50, 0, 50, 0] },
        btn_fight:  { f: 'btn_fight.png', w: 171, h: 92, ins: [50, 0, 50, 0] },
        btn_group:  { f: 'btn_group.png', w: 171, h: 92, ins: [50, 0, 50, 0] },
        btn_dump:   { f: 'btn_dump.png',  w: 172, h: 92, ins: [50, 0, 50, 0] },
        btn_mask:   { f: 'btn_mask.png',  w: 162, h: 80, ins: [44, 0, 44, 0] },
        popup_bg:   { f: 'popup_bg.png',  w: 593, h: 373 },
        btn_confirm:{ f: 'btn_confirm.png', w: 290, h: 71 },
        btn_cancel: { f: 'btn_cancel.png',  w: 291, h: 71 },
        icon_eye:   { f: 'icon_eye.png',  w: 42,  h: 38 },
        fx_rays:    { f: 'fx_rays.png',   w: 958, h: 250 },
        fx_band_win:{ f: 'fx_band_win.png', w: 840, h: 308 },
        fx_band_lose:{ f: 'fx_band_lose.png', w: 840, h: 219 },
        fx_spark:   { f: 'fx_spark.png',  w: 53,  h: 56 },
        fx_conf1:   { f: 'fx_conf1.png',  w: 81,  h: 73 },
        fx_conf2:   { f: 'fx_conf2.png',  w: 32,  h: 34 },
        fx_conf3:   { f: 'fx_conf3.png',  w: 23,  h: 25 },
        fx_conf4:   { f: 'fx_conf4.png',  w: 21,  h: 22 },
        fx_conf5:   { f: 'fx_conf5.png',  w: 73,  h: 38 },
        fx_conf6:   { f: 'fx_conf6.png',  w: 27,  h: 22 },
        fx_crown:   { f: 'fx_crown.png',  w: 197, h: 106 },
        pts_badge:  { f: 'pts_badge.png', w: 70,  h: 59 },
        arrow_down: { f: 'arrow_down.png', w: 35, h: 41 },
        tag_plate:  { f: 'tag_plate.png', w: 162, h: 33, ins: [16, 0, 16, 0] },
        // Bo avatar bot (nhan vat 3D trong bo the suu tap Tongits Go), nu / nam.
        av_f_01: { f: 'av_f_01.png', w: 128, h: 128 }, av_f_02: { f: 'av_f_02.png', w: 128, h: 128 },
        av_f_03: { f: 'av_f_03.png', w: 128, h: 128 }, av_f_04: { f: 'av_f_04.png', w: 128, h: 128 },
        av_f_05: { f: 'av_f_05.png', w: 128, h: 128 }, av_f_06: { f: 'av_f_06.png', w: 128, h: 128 },
        av_f_07: { f: 'av_f_07.png', w: 128, h: 128 }, av_f_08: { f: 'av_f_08.png', w: 128, h: 128 },
        av_f_09: { f: 'av_f_09.png', w: 128, h: 128 }, av_f_10: { f: 'av_f_10.png', w: 128, h: 128 },
        av_m_01: { f: 'av_m_01.png', w: 128, h: 128 }, av_m_02: { f: 'av_m_02.png', w: 128, h: 128 },
        av_m_03: { f: 'av_m_03.png', w: 128, h: 128 }, av_m_04: { f: 'av_m_04.png', w: 128, h: 128 },
        av_m_05: { f: 'av_m_05.png', w: 128, h: 128 }, av_m_06: { f: 'av_m_06.png', w: 128, h: 128 },
        av_m_07: { f: 'av_m_07.png', w: 128, h: 128 }, av_m_08: { f: 'av_m_08.png', w: 128, h: 128 },
        av_m_09: { f: 'av_m_09.png', w: 128, h: 128 }, av_m_10: { f: 'av_m_10.png', w: 128, h: 128 },
        av_m_11: { f: 'av_m_11.png', w: 128, h: 128 }, av_m_12: { f: 'av_m_12.png', w: 128, h: 128 },
        avatar_2:   { f: 'avatar_2.png', w: 157, h: 159 },
        avatar_3:   { f: 'avatar_3.png', w: 157, h: 159 },
        ring_ok:    { f: 'ring_ok.png',   w: 109, h: 109 },
        ring_warn:  { f: 'ring_warn.png', w: 109, h: 109 },
        ring_low:   { f: 'ring_low.png',  w: 109, h: 109 },
        ring_turn:  { f: 'ring_turn.png', w: 173, h: 173 },
        dealer:     { f: 'dealer.png',    w: 32,  h: 32 },
        // Mot o toi bo goc (dikuang2) dung cho ca ba: bang ten, bang chip, huy
        // hieu so la - cung mot anh, ba co khac nhau qua 9-slice.
        plate:      { f: 'count_bg.png',  w: 36,  h: 36, ins: [12, 12, 12, 12] },
        count_bg:   { f: 'count_bg.png',  w: 36,  h: 36 },
        slot_card:  { f: 'slot_card.png', w: 81,  h: 108 },
        pile_zone:  { f: 'pile_zone.png', w: 229, h: 120, ins: [40, 40, 40, 40] },
        pile_glow:  { f: 'pile_glow.png', w: 96,  h: 119 },
        box_dark:   { f: 'box_dark.png',  w: 167, h: 167, ins: [79, 72, 60, 71] },
        box_glow:   { f: 'box_glow.png',  w: 210, h: 120, ins: [60, 44, 60, 44] },

        // 11/09: bon pill lay khuon sach Common_btn_L2* (cung khuon nut xam), het rang cua.
        btn_orange: { f: 'btn_orange.png', w: 246, h: 101, ins: [50, 0, 50, 0] },
        btn_green:  { f: 'btn_green.png',  w: 246, h: 101, ins: [50, 0, 50, 0] },
        btn_purple: { f: 'btn_purple.png', w: 247, h: 102, ins: [50, 0, 50, 0] },
        btn_yellow: { f: 'btn_yellow.png', w: 246, h: 101, ins: [50, 0, 50, 0] },
        btn_blue:   { f: 'btn_blue.png',   w: 247, h: 102, ins: [50, 0, 50, 0] },
        btn_grey:   { f: 'btn_grey.png',   w: 246, h: 101, ins: [50, 0, 50, 0] },
        btn_big_yellow: { f: 'btn_big_yellow.png', w: 248, h: 85, ins: [50, 0, 50, 0] },
        btn_big_blue:   { f: 'btn_big_blue.png',   w: 248, h: 85, ins: [50, 0, 50, 0] },
        btn_play:   { f: 'btn_play.png',   w: 131, h: 121, ins: [58, 54, 58, 59] },
        // 14/09: nut PLAY TO o sanh (pill xanh vien vang + quang, vien glow ~14 px
        // moi ben nen cap 72 de hai dau tron khong bi keo).
        btn_play_big: { f: 'btn_play_big.png', w: 380, h: 163, ins: [86, 0, 86, 0] },
        btn_second: { f: 'btn_second.png', w: 148, h: 121, ins: [51, 0, 51, 0] },

        close:      { f: 'close.png',     w: 77,  h: 77 },
        menu:       { f: 'menu.png',      w: 136, h: 138 },
        back:       { f: 'back.png',      w: 110, h: 92 },
        coin_bg:    { f: 'coin_bg.png',   w: 227, h: 51, ins: [31, 0, 36, 0] },
        coin_icon:  { f: 'coin_icon.png', w: 72,  h: 73 },
        coin_plus:  { f: 'coin_plus.png', w: 34,  h: 35 },
        win_text:   { f: 'win_text.png',  w: 403, h: 113 },
        lose_text:  { f: 'lose_text.png', w: 311, h: 69 },
        title_bar:  { f: 'title_bar.png', w: 536, h: 69, ins: [40, 0, 40, 0] },
        // 14/09 (anh chot): title sanh ve san bang font Luckiest Guy (tools/make_tg_titles.py).
        // 14/09 (anh chot): moi game mot ruy bang / bang khac nhau (tools/make_tg_slots.py);
        // `band` = khoang trong phang [x0, y0, x1, y1] (ti le, y tu TREN xuong) de dat chu.
        slot_ribbon_purple: { f: 'slot_ribbon_purple.png', w: 412, h: 94, band: [0.12, 0.1, 0.88, 0.7] },
        slot_ribbon_red: { f: 'slot_ribbon_red.png', w: 512, h: 128, band: [0.12, 0.12, 0.88, 0.67], txt: 1.18 },   // txt: chu to hon band
        slot_ribbon_blue: { f: 'slot_ribbon_blue.png', w: 374, h: 125, band: [0.19, 0.1, 0.81, 0.64] },
        slot_burst_yellow: { f: 'slot_burst_yellow.png', w: 512, h: 128, band: [0.15, 0.02, 0.85, 0.48] },
        slot_plate_green: { f: 'slot_plate_green.png', w: 305, h: 64, band: [0.14, 0.12, 0.86, 0.88] },
        slot_bar_gold: { f: 'slot_bar_gold.png', w: 808, h: 139, band: [0.15, 0.12, 0.85, 0.88] },
        // 14/09 (Hearts / Spades): the treo cam mong (khung rong hon, chu to hon the), khung xanh nhat.
        slot_tab_orange: { f: 'slot_tab_orange.png', w: 657, h: 66, band: [0.17, 0.1, 0.83, 0.8], fit: [430, 74], txt: 1.35 },
        slot_plate_blue: { f: 'slot_plate_blue.png', w: 666, h: 122, band: [0.13, 0.12, 0.87, 0.86] },
        title_tonk:     { f: 'title_tonk.png',     w: 274, h: 120 },
        title_tongits:  { f: 'title_tongits.png',  w: 393, h: 120 },
        title_pusoy:    { f: 'title_pusoy.png',    w: 318, h: 120 },
        title_gin:      { f: 'title_gin.png',      w: 512, h: 120 },
        title_pusoydos: { f: 'title_pusoydos.png', w: 482, h: 120 },
        title_poker:    { f: 'title_poker.png',    w: 309, h: 120 },
        title_hearts:   { f: 'title_hearts.png',   w: 352, h: 120 },
        title_spades:   { f: 'title_spades.png',   w: 348, h: 120 },
        bubble:     { f: 'bubble.png',    w: 302, h: 156 },
        // 15/09: bong bong chat DAI cua NPC o sanh (nam tren nut PLAY; duoi o mep
        // PHAI anh goc, ve xong lat ngang de duoi chi ve phia nhan vat).
        chat_bubble: { f: 'chat_bubble.png', w: 340, h: 68 },
        // 15/09 (anh chot lan 4): icon thanh duoi KHONG chu nuong san, chu rieng ben duoi
        // (tools/make_tg_lobby_art.py). DAILY = glyph lich-tick, VIDEO = xu + nut play,
        // MISSIONS = sao co canh, PROFILES = avatar cua minh trong vong.
        icon_daily: { f: 'icon_daily.png', w: 100, h: 66 },
        icon_video: { f: 'icon_video.png', w: 342, h: 254 },
        icon_missions: { f: 'icon_missions.png', w: 92, h: 62 },
        icon_shop:  { f: 'icon_shop.png',  w: 94,  h: 76 },        // 14/09: cat bo chu 'Store' nuong san
        icon_stats: { f: 'icon_stats.png', w: 122, h: 114 },
        icon_profile: { f: 'icon_profile.png', w: 181, h: 182 },
        // 18/09 (anh chot): cua GAME RULES o thanh duoi sanh - cuon sach mo cua
        // ban goc (`common/cardgroup1atlas/Icon_Rules.png`).
        icon_rules: { f: 'icon_rules.png', w: 96, h: 88 },
        // 18/09: mang cua thanh keo muc cuoc (ruot cam ve bang DrawNode).
        slider_track: { f: 'slider_track.png', w: 151, h: 48, ins: [24, 22, 24, 22] },
        // 15/09 (anh chot lan 4): chu PLAY / CONTINUE + ten game la ART (Luckiest Guy,
        // tools/make_tg_lobby_art.py) ghep tren pill vang - het chu Paytone ghep tay.
        play_word: { f: 'play_word.png', w: 457, h: 219 },
        cont_word: { f: 'cont_word.png', w: 786, h: 219 },
        name_tonk: { f: 'name_tonk.png', w: 302, h: 138 },
        name_tongits: { f: 'name_tongits.png', w: 426, h: 137 },
        name_pusoy: { f: 'name_pusoy.png', w: 349, h: 138 },
        name_gin: { f: 'name_gin.png', w: 556, h: 138 },
        name_pusoydos: { f: 'name_pusoydos.png', w: 524, h: 138 },
        name_poker: { f: 'name_poker.png', w: 339, h: 138 },
        name_hearts: { f: 'name_hearts.png', w: 383, h: 137 },
        name_spades: { f: 'name_spades.png', w: 377, h: 136 },
        // Popup DAILY BONUS theo everydaylogin cua Tongits Go: 7 the ngay.
        daily_frame:    { f: 'daily_frame.png',    w: 137, h: 256 },
        daily_frame_on: { f: 'daily_frame_on.png', w: 160, h: 268 },
        daily_check:    { f: 'daily_check.png',    w: 71,  h: 63 },
        daily_coins:    { f: 'daily_coins.png',    w: 110, h: 79 },
        daily_gift:     { f: 'daily_gift.png',     w: 219, h: 181 },
        start_title:    { f: 'start_title.png',    w: 443, h: 169 },   // chu START! (uimatchenbegin)
        // Emoji ban choi (14/09, anh chot bo Google Noto Emoji, Apache 2.0): 20 cam xuc.
        emo_happy:    { f: 'emoji/happy.png', w: 128, h: 128 },
        emo_laugh:    { f: 'emoji/laugh.png', w: 128, h: 128 },
        emo_love:     { f: 'emoji/love.png', w: 128, h: 128 },
        emo_cool:     { f: 'emoji/cool.png', w: 128, h: 128 },
        emo_party:    { f: 'emoji/party.png', w: 128, h: 128 },
        emo_money:    { f: 'emoji/money.png', w: 128, h: 128 },
        emo_smirk:    { f: 'emoji/smirk.png', w: 128, h: 128 },
        emo_think:    { f: 'emoji/think.png', w: 128, h: 128 },
        emo_sweat:    { f: 'emoji/sweat.png', w: 128, h: 128 },
        emo_eyeroll:  { f: 'emoji/eyeroll.png', w: 128, h: 128 },
        emo_shock:    { f: 'emoji/shock.png', w: 128, h: 128 },
        emo_sad:      { f: 'emoji/sad.png', w: 128, h: 128 },
        emo_cry:      { f: 'emoji/cry.png', w: 128, h: 128 },
        emo_angry:    { f: 'emoji/angry.png', w: 128, h: 128 },
        emo_sleep:    { f: 'emoji/sleep.png', w: 128, h: 128 },
        emo_clap:     { f: 'emoji/clap.png', w: 128, h: 128 },
        emo_thumbs:   { f: 'emoji/thumbs.png', w: 128, h: 128 },
        emo_pray:     { f: 'emoji/pray.png', w: 128, h: 128 },
        emo_wave:     { f: 'emoji/wave.png', w: 128, h: 128 },
        emo_fire:     { f: 'emoji/fire.png', w: 128, h: 128 },
        daily_card: { f: 'daily_card.png', w: 512, h: 256 },      // the qua cam (everydaylogin)
        tick_ok:    { f: 'tick_ok.png',    w: 90,  h: 90 },       // dau tich xanh (Pusoy mark_ok)
        tick_daily: { f: 'tick_daily.png', w: 64,  h: 57 },       // 15/09: tich xanh vien trang (battlepass gou) - DAILY da nhan
        red_dot:    { f: 'red_dot.png',    w: 21,  h: 21 },
        card_white: { f: 'card_white.png', w: 367, h: 121, ins: [30, 30, 30, 30] },
        toggle_on:  { f: 'toggle_on.png',  w: 104, h: 46 },
        toggle_off: { f: 'toggle_off.png', w: 104, h: 46 }
    };

    // Lop 9-slice cua engine. Ban JSB bind o native nen khong grep ra duoc; do
    // luc chay, y het GalaxyWingUi. Khong co thi roi ve cc.Sprite keo gian -
    // vien hoi meo nhung van HIEN, khong nem loi lam trong ca ban.
    var _S9 = (typeof ccui !== 'undefined' && ccui.Scale9Sprite) ? ccui.Scale9Sprite
            : (typeof cc !== 'undefined' && cc.Scale9Sprite) ? cc.Scale9Sprite
            : null;

    var _ready = false;
    var _avKeys = [];       // avatar tung ghe cua ban hien tai (TonkTable dat)

    function _path(k) { return (IMG[k].dir || DIR) + IMG[k].f; }

    // Bo sanh tung game (cfg.game -> thu muc res/Lobby/<dir>, be ngang npc.png).
    // NPC anh giao 14/09: Tongits = npc8, Tonk = npc5 (anh chot), con lai em chia.
    //
    // `npcW` PHAI bang be ngang THAT cua npc.png - `icon()` tinh ti le bang
    // `min(maxW / a.w, maxH / a.h)`, khai sai la co anh sai. Ba muc pusoy /
    // pusoydos / hearts tung khai lech han so that (278/325/259 trong khi file
    // la 324/259/374) - khong lo ra vi rang buoc CHIEU CAO luon cat truoc,
    // nhung do la mot cai bay nam san.
    //
    // 19/09: dung lai het theo bo anh cao 1000 (xem NPC_H ben duoi).
    var LOBBY = {
        tongits:  { dir: 'Tongits',  npcW: 738 },
        tonk:     { dir: 'Tonk',     npcW: 698 },
        pusoy:    { dir: 'Pusoy',    npcW: 625 },
        gin:      { dir: 'GinRummy', npcW: 722 },
        pusoydos: { dir: 'PusoyDos', npcW: 499 },
        poker:    { dir: 'Poker',    npcW: 585 },
        hearts:   { dir: 'Hearts',   npcW: 720 },
        spades:   { dir: 'Spades',   npcW: 546 }
    };

    /**
     * Chieu cao THAT cua moi npc.png - moc chung cua ca tam bo.
     *
     * 19/09 (anh: "npc lobby chat luong thap... xem trong game chat luong thap
     * hon han cac btn"): 520 -> 1000. Sanh ngang ve npc o chieu cao thiet ke
     * ~504 diem, ma khung thiet ke cao 500 con may that cao 900 - he so 1,8,
     * tuc anh 520 bi keo len ~907 diem that. Phong 1,74 lan canh mot hang nut
     * la art nguyen co thi thay ngay.
     *
     * Doi so nay thi phai chay lai `tools/make_lobbynpc.py` cho CA TAM game
     * (H trong do phai bang so nay).
     */
    var NPC_H = 1000;

    /** cc.Sprite nguyen co goc. Tra sprite RONG (khong null) neu thieu file. */
    function sprite(k) {
        if (!IMG[k]) { cc.log('TonkUi: khong co anh ' + k); return new cc.Sprite(); }
        return new cc.Sprite(_path(k));
    }

    /** Sprite co VUA khung maxW x maxH (giu ti le). Bo trong mot chieu thi chi ep chieu kia. */
    function icon(k, maxW, maxH) {
        var a = IMG[k], sp = sprite(k);
        var s = 1e9;
        if (maxW) s = Math.min(s, maxW / a.w);
        if (maxH) s = Math.min(s, maxH / a.h);
        if (s < 1e9) sp.setScale(s);
        return sp;
    }

    /**
     * Khung 9-slice co dung w x h (don vi thiet ke).
     *
     * `k9` la ti le nguon->thiet ke (mac dinh 0,5, xem dau file). Anh khong khai
     * `ins` thi keo gian ca hinh (dung cho pill hai dau tron: cap = 0 theo chieu
     * doc la ca hinh co deu theo chieu doc, khong rach).
     */
    function slice(k, w, h, k9) {
        var a = IMG[k];
        k9 = k9 || 0.5;
        if (!a) return new cc.Node();
        if (_S9) {
            var sp = new _S9(_path(k));
            var ins = a.ins || [0, 0, 0, 0];
            if (sp.setCapInsets) {
                sp.setCapInsets(cc.rect(ins[0], ins[1],
                                        a.w - ins[0] - ins[2], a.h - ins[1] - ins[3]));
            }
            sp.setContentSize(cc.size(w / k9, h / k9));
            sp.setScale(k9);
            return sp;
        }
        var fb = sprite(k);
        fb.setScaleX(w / a.w);
        fb.setScaleY(h / a.h);
        return fb;
    }

    /** Anh nen phu kin man: scale theo chieu lon hon, tam man. */
    function cover(k, W, H) {
        var a = IMG[k], sp = sprite(k);
        sp.setScale(Math.max(W / a.w, H / a.h));
        sp.setPosition(W / 2, H / 2);
        return sp;
    }

    /**
     * Chu co BONG do (Paytone One mac dinh). Tra ve cc.Node co .lb (chu chinh)
     * va .setString / .setColor / .getContentSize uy quyen xuong chu chinh, nen
     * cho goi dung y nhu mot ccui.Text.
     *
     * Bong la mot ccui.Text thu hai lech (1, -2): hai label rieng chu khong
     * enableShadow - API do trong JSB cua ban cocos nay khong on dinh giua cac
     * may (cung ho voi loi opacity).
     */
    function text(s, size, o) {
        o = o || {};
        var node = new cc.Node();
        var font = o.font || TonkUi.FONT_TITLE;
        var col = o.color || cc.color(255, 255, 255);
        var ax = (o.ax === undefined) ? 0.5 : o.ax, ay = (o.ay === undefined) ? 0.5 : o.ay;
        var sh = null, i;
        if (o.shadow !== false) {
            sh = new ccui.Text(s, font, size);
            sh.setAnchorPoint(ax, ay);
            sh.setPosition(1, -2);
            sh.setColor(o.shadowColor || cc.color(30, 20, 10));
            node.addChild(sh, 0);
        }
        // 21/09 (anh chot, chu YOUR WALLET): `outline` = VIEN DEU quanh chu -
        // tam nhan phu cung mau lech 1 px tam huong, cung cach lam voi bong
        // (enableOutline cua JSB ban nay cung khong tin duoc giua cac may).
        // Day 1 px cho co chu nho; `outlineW` doi duoc.
        var edges = [];
        if (o.outline) {
            var ow = o.outlineW || 1;
            var dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
            for (i = 0; i < dirs.length; i++) {
                var e = new ccui.Text(s, font, size);
                e.setAnchorPoint(ax, ay);
                e.setPosition(dirs[i][0] * ow, dirs[i][1] * ow);
                e.setColor(o.outline);
                node.addChild(e, 0);
                edges.push(e);
            }
        }
        var lb = new ccui.Text(s, font, size);
        lb.setAnchorPoint(ax, ay);
        lb.setPosition(0, 0);
        lb.setColor(col);
        node.addChild(lb, 1);
        node.lb = lb;
        node.edges = edges;
        node.setString = function (v) {
            lb.setString(v); if (sh) sh.setString(v);
            for (var k = 0; k < edges.length; k++) edges[k].setString(v);
        };
        node.getString = function () { return lb.getString(); };
        node.setColor = function (c) { lb.setColor(c); };
        node.setFontSize = function (v) {
            lb.setFontSize(v); if (sh) sh.setFontSize(v);
            for (var k = 0; k < edges.length; k++) edges[k].setFontSize(v);
        };
        node.getContentSize = function () { return lb.getContentSize(); };
        // Neo cua node rong khong co tac dung; chuyen xuong cac nhan ben trong.
        node.setAnchorPoint = function (x, y) {
            if (typeof x === 'object') { y = x.y; x = x.x; }
            lb.setAnchorPoint(x, y); if (sh) sh.setAnchorPoint(x, y);
            for (var k = 0; k < edges.length; k++) edges[k].setAnchorPoint(x, y);
        };
        return node;
    }

    /** Ten skin -> anh. 'grey' la trang thai TOI dung chung cho moi skin. */
    var SKIN = {
        orange: 'btn_orange', green: 'btn_green', purple: 'btn_purple',
        yellow: 'btn_yellow', blue: 'btn_blue', grey: 'btn_grey',
        play: 'btn_play', playBig: 'btn_play_big', second: 'btn_second',
        drop: 'btn_drop', fight: 'btn_fight', group: 'btn_group', dump: 'btn_dump',
        mask: 'btn_mask',
        bigYellow: 'btn_big_yellow', bigBlue: 'btn_big_blue'
    };

    /**
     * Nut cho SANH va bang phu - cung hop dong voi CardTable.button: KHONG tu
     * bat cham, tra ve rect de nguoi goi noi vao listener duy nhat cua minh.
     *
     * Them so voi CardTable.button:
     *   skin      'play' | 'second' | 'orange' | ... (mac dinh: hot ? play : second)
     *   icon      ten anh icon (icon_daily...) - nut DANG ICON, khong co pill;
     *             chu baked san trong anh nen `label` chi con la dong trang thai
     *             nho ben duoi (xem _status).
     *   iconName  gia tri `label` duoc coi la "khong co gi de noi" o nut icon
     *             (CardLobby dat lai 'DAILY' moi lan dong bo).
     */
    function button(parent, o) {
        var x = o.x, y = o.y, w = o.w, h = o.h;
        var cx = x + w / 2, cy = y + h / 2;
        var z = o.z || 0;

        var holder = new cc.Node();
        holder.setPosition(cx, cy);
        parent.addChild(holder, z);
        var inner = new cc.Node();
        inner.setPosition(-cx, -cy);
        holder.addChild(inner);

        var st = {
            on: (o.enabled !== false), hot: !!o.hot, badge: !!o.badge, dot: !!o.dot,
            label: o.label || '', sub: o.sub || ''
        };
        var skin = o.skin || (st.hot ? 'play' : 'second');

        // Ba mat: thuong / nong (hotSkin) / toi. Doi trang thai la bat tat
        // visible, khong nhuom mau, khong opacity (xem dau file).
        var face = null, faceOff = null, faceHot = null, ic = null;
        if (o.icon) {
            // Icon neo phia TREN o, chua 20 diem duoi cho dong trang thai -
            // chu nuong trong icon nam o phan duoi anh, de dong trang thai
            // len la hai dong chu dam nhau.
            // 14/09: iconH / iconDy cho sanh dat icon to, can giua theo truc y.
            ic = icon(o.icon, w - 4, o.iconH || (h - 22));
            ic.setPosition(cx, cy + ((o.iconDy === undefined) ? 9 : o.iconDy));
            inner.addChild(ic, 0);
        } else {
            face = slice(SKIN[skin] || skin, w, h);
            face.setPosition(cx, cy);
            inner.addChild(face, 0);
            faceOff = slice('btn_grey', w, h);
            faceOff.setPosition(cx, cy);
            inner.addChild(faceOff, 0);
            if (o.hotSkin) {
                faceHot = slice(SKIN[o.hotSkin] || o.hotSkin, w, h);
                faceHot.setPosition(cx, cy);
                inner.addChild(faceHot, 0);
            }
        }

        var hasSub = !!o.sub;
        var lb = text(st.label, o.size || 22, { font: o.font, color: o.textCol });
        inner.addChild(lb, 2);
        // 14/09: dong thu hai (ten game trong nut PLAY o sanh), mau rieng `col2`.
        var lb2 = null;
        if (o.label2) {
            lb2 = text(o.label2, o.size2 || o.size || 22, { font: o.font, color: o.col2 || cc.color(255, 255, 255) });
            inner.addChild(lb2, 2);
        }
        var sub = null;
        if (hasSub || o.icon) {
            sub = text(st.sub, o.subSize || 11, { font: o.font || TonkUi.FONT,
                                                   ax: (o.subDx === undefined) ? 0.5 : 0 });
            inner.addChild(sub, 2);
        }

        var dn = new cc.DrawNode();
        inner.addChild(dn, 3);
        var dot = sprite('red_dot');
        dot.setScale(0.7);
        dot.setPosition(x + w - 9, y + h - 9);
        inner.addChild(dot, 4);

        var _status = function () {
            // Nut icon: mot dong duy nhat duoi icon, gop label + sub. 'DAILY'
            // la ten nut chu khong phai tin, bo qua.
            var l = (st.label && st.label !== o.iconName) ? st.label : '';
            return (l + ' ' + st.sub).replace(/^\s+|\s+$/g, '');
        };

        var redraw = function () {
            if (face) {
                face.setVisible(st.on && !(faceHot && st.hot));
                faceOff.setVisible(!st.on);
                if (faceHot) faceHot.setVisible(st.on && st.hot);
            }
            var ink = st.on ? (o.textCol || cc.color(255, 255, 255)) : cc.color(200, 205, 210);
            lb.setColor(ink);
            dn.clear();
            if (o.icon) {
                lb.setVisible(false);
                sub.setString(_status());
                sub.setColor(st.on ? (st.hot ? cc.color(255, 230, 90) : cc.color(255, 255, 255))
                                   : cc.color(190, 195, 200));
                // subDx/subDy: dong trang thai dat lech khoi tam (sanh 14/09: ben
                // phai icon, khong de len chu nuong trong icon).
                var sx = (o.subDx === undefined) ? cx : cx + o.subDx;
                var sy = (o.subDy === undefined) ? y + 9 : cy + o.subDy;
                sub.setPosition(sx, sy);
                if (st.badge) {
                    if (o.subDx === undefined) {
                        var sw = sub.getContentSize().width;
                        sub.setPosition(cx + 9, sy);
                        CardTable.playBadge(dn, cx + 9 - sw / 2 - 12, sy,
                                            cc.color(255, 230, 90), cc.color(40, 40, 60), 18);
                    } else {
                        sub.setPosition(sx + 22, sy);
                        CardTable.playBadge(dn, sx + 9, sy,
                                            cc.color(255, 230, 90), cc.color(40, 40, 60), 18);
                    }
                }
            } else {
                var ly = hasSub ? y + h * 0.62 : cy;
                if (lb2) {
                    // 14/09: nut pill co quang ~10 % chieu cao moi mep - hai dong
                    // phai nam trong long pill, khong cham vien.
                    ly = cy + h * 0.17;
                    lb2.setPosition(cx, cy - h * 0.16);
                    lb2.setColor(st.on ? (o.col2 || cc.color(255, 255, 255)) : cc.color(200, 205, 210));
                }
                if (st.badge) {
                    var lw = lb.getContentSize().width;
                    lb.setPosition(cx + CardTable.AD_SHIFT, ly);
                    CardTable.playBadge(dn, cx + CardTable.AD_SHIFT - lw / 2 - 15, ly,
                                        cc.color(255, 255, 255), cc.color(40, 40, 60), 22);
                } else {
                    lb.setPosition(cx, ly);
                }
                if (sub) {
                    sub.setPosition(cx, y + h * 0.28);
                    sub.setColor(st.on ? cc.color(255, 245, 200) : cc.color(190, 195, 200));
                }
            }
            dot.setVisible(st.dot);
        };
        redraw();

        return {
            node: holder,
            rect: cc.rect(x, y, w, h),
            x: x, y: y, w: w, h: h, cx: cx, cy: cy,
            cb: o.cb,
            enabled: function () { return st.on; },
            setEnabled: function (v) { if (st.on !== !!v) { st.on = !!v; redraw(); } },
            setHot:     function (v) { if (st.hot !== !!v) { st.hot = !!v; redraw(); } },
            setBadge:   function (v) { if (st.badge !== !!v) { st.badge = !!v; redraw(); } },
            setDot:     function (v) { if (st.dot !== !!v) { st.dot = !!v; redraw(); } },
            setLabel:   function (s) { st.label = s || ''; lb.setString(st.label); redraw(); },
            setSub:     function (s) { st.sub = s || ''; if (sub) sub.setString(st.sub); redraw(); },
            setVisible: function (v) { holder.setVisible(!!v); },
            bump: function () {
                holder.stopAllActions();
                holder.setScale(1);
                holder.runAction(cc.sequence(cc.scaleTo(0.05, 0.94), cc.scaleTo(0.07, 1)));
            }
        };
    }

    /**
     * Nut cho BAN CHOI - hop dong cua TonkTable.button cu: tu bat cham, node
     * co contentSize w x h, anchor giua, setPosition la TAM nut.
     *
     * Hai tang node: tang ngoai do cham va KHONG bao gio scale, tang trong co
     * lai luc nhan. NUT TOI VAN NUOT CHAM VA VAN GOI CALLBACK - co y (game noi
     * duoc ly do "PHAI HA MOT BO TRUOC DA"), nen moi callback tu chan `busy`.
     *
     * `style`: { skin, ad, size }. `ad: true` ve huy hieu video ben trai va day
     * chu sang phai (luat #183).
     */
    /**
     * Node da roi cay HOAC da bi huy. 01/10 (play test may that): nut CLAIM
     * trong popup NHIEM VU bi `row.removeAllChildren(true)` huy ngay trong cb
     * cua chinh no, con listener uu tien co dinh cua no van dang ky - cham ke
     * tiep goi `getParent()` len doi tuong C++ da giai phong va JSB NEM
     * 'Invalid Native Object' (khong tra null), nen dong `removeListener`
     * khong bao gio chay va moi cu cham sau do lai nem. Hoi `isObjectValid`
     * truoc thi JSB khong in loi; ban cocos gia (tools/cc-stub.js) khong co
     * ham do thi roi ve getParent trong try.
     */
    function gone(node) {
        if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(node)) return true;
        try { return !node.getParent(); } catch (e) { return true; }
    }

    /**
     * 09/11: go listener UU TIEN CO DINH dung MOT lan. Nut trong popup tu go listener khi node da roi cay (gone), nhung
     * listener van nam trong `_fixedLs`; p.close() go lai lan 2 -> JSB nem 'Invalid Native Object' va close() dung giua:
     * popup khong dong, moi nut chet, phim back cung khong an (Klondike: shop doi tab / YOU WIN sau x2; Hearts: MISSIONS).
     * Danh dau `_tuGone` + try/catch; close() chep danh sach roi moi go.
     */
    function dropLs(lst) {
        if (!lst || lst._tuGone) return;
        lst._tuGone = true;
        try { cc.eventManager.removeListener(lst); } catch (e) {}
    }

    function tableButton(layer, label, w, h, cb, parent, style) {
        style = style || {};
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);

        var visual = new cc.Node();
        visual.setPosition(w / 2, h / 2);
        node.addChild(visual);

        var face = slice(SKIN[style.skin || 'blue'], w, h);
        visual.addChild(face, 0);
        var faceOff = slice(SKIN[style.offSkin || 'grey'], w, h);
        visual.addChild(faceOff, 0);

        var dn = new cc.DrawNode();
        visual.addChild(dn, 1);

        // 20/09 - nhip 3, va lan nay sua CACH TINH chu khong chinh con so.
        //
        // Ba nhip truoc em deu chinh hai hang so: cho dat icon va do lech cua
        // chu. Khe THAT giua chung la
        //
        //     khe = (doLechChu - beNgangChu/2) - mepPhaiIcon
        //
        // tuc no PHU THUOC DO DAI CHU. Nen hai hang so khong bao gio can duoc
        // cho ca 'PEEK' (4 ky tu) lan 'UNBLOCK' (7 ky tu): chinh vua mat o nut
        // nay la lech o nut kia, va anh phai nhac lai ba lan. Day la loi cua
        // cach tinh, khong phai cua con so.
        //
        // Gio chi con MOT so dieu khien no - `GAP` - va bo doi icon+chu duoc can
        // giua theo CUM:
        //
        //     |<-- ICO -->|<- GAP ->|<-- chu -->|      ca cum can giua nut
        //
        // Doi nhan hay doi qua lai icon/huy hieu deu goi `lay()` lai, nen khe
        // luon dung bat ke chu gi.
        //
        // Duong di cua con so nay (anh phai nhac bon lan, ghi lai cho du):
        //
        //     nep cu   (17 / -w/2+22)  khe ~14   "hoi sat"   <- nhung xem ghi chu
        //     nhip 1   (23 / -w/2+20)  khe ~21   "hoi xa"
        //     nhip 2   (21 / -w/2+21)  khe ~19   "van hoi xa"
        //     nhip 3   GAP = 16                  "van chua duoc, gan hon"
        //     nhip 4   GAP = 11                  <- dang o day
        //
        // Ghi chu quan trong cho ai doc sau: ba moc dau do bang cong thuc CU, ma
        // cong thuc cu con phu thuoc be ngang chu - nen "14" o hang dau KHONG so
        // sanh truc tiep duoc voi GAP bay gio. Dung lay no lam san.
        //
        // GAP la diem KHUNG THIET KE, nhan 1,8 moi ra pixel that
        // ([[art-ve-theo-pixel-that]]): 11 diem o day la ~20 pixel tren may.
        var GAP = 11;
        // Nhac chu len khi ben canh la HUY HIEU VIDEO (anh: "text unblock cho
        // cao hon chut").
        //
        // Vi sao chi nut quang cao moi can: `ccui.Text` neo 0,5 la can giua O
        // CHU, ma chu toan CHU HOA thi net muc nam o nua TREN cua o - khoang
        // trong cho duoi (phan duoi cua g, y, p) bo khong. Net muc vi the thap
        // hon tam thuc khoang 0,1 co chu.
        //
        // Canh icon (mot tam anh, ban than no cung co le) thi khong ai thay.
        // Nhung `playBadge` VE hinh tron bang toa do - tron tuyet doi dung tam -
        // nen dat canh no, cai lech 0,1 do lo ra ngay. Bu lai dung bang do.
        //
        // Tinh TRONG `lay()` chu khong phai mot lan luc tao: `setAd()` lat qua
        // lai giua icon va huy hieu ngay luc chay (nut PEEK het hang thi deo
        // huy hieu), nen do nhac phai doi theo.
        var SZ = style.size || Math.round(h * 0.42);
        // 17/09 (anh soi list RAISE ben Poker lan 2): `shadow: false` tat bong chu.
        // Tren mat nut SANG (vang) cai bong nau lam net chu day len, doc rat moi;
        // bo bong di thi chu sac han.
        var t = text(label, SZ, { shadow: style.shadow });
        visual.addChild(t, 2);
        // Icon ben trai nhan (PEEK deo con mat). Khi nut thanh nut quang cao thi
        // huy hieu video thay cho icon o cung cho.
        // 20/09 (anh soi nut PEEK): "disable thi icon mat mau xanh (ko hop),
        // enable thi icon mat chim".
        //
        // Ca hai deu la MOT nguyen nhan: `icon_eye.png` la mot hinh XANH DAC
        // (#2080E0), ma nut PEEK lai deo da `blue`. Nut BAT: xanh tren xanh ->
        // chim. Nut TAT: mat nut thanh xam, con icon van xanh nguyen -> no la
        // thu duy nhat con mau, nhin nhu quen tat.
        //
        // Khong sua duoc bang `setColor`: to mau la phep NHAN, chi lam toi di
        // chu khong lam sang len - to trang thi van xanh y cu.
        //
        // Nen: icon ngoi tren mot cai DIA SANG, dung cach `playBadge` lam cho
        // nut quang cao. Icon xanh tren dia trang thi noi han; va dia doi mau
        // theo trang thai (trang khi bat, xam khi tat) nen nut tat khong con
        // dom mau nao. Hai nut PEEK / UNBLOCK vi the cung mot hinh dang.
        var DISC = h - 14;         // duong kinh dia sang (song sinh voi BADGE)
        var ICO = h - 18;          // icon nho hon dia de nam gon ben trong
        var BADGE = 24;            // duong kinh huy hieu video (xem redraw)
        var ico = null;
        if (style.icon) {
            ico = icon(style.icon, ICO, ICO);
            visual.addChild(ico, 2);
        }
        var badgeX = -w / 2 + 21;  // `lay()` tinh lai; day chi la gia tri dau

        /** Dat lai icon/huy hieu va chu. Goi moi khi nhan hoac che do ad doi. */
        var lay = function () {
            if (!style.ad && !style.icon) {
                t.setPosition(0, 0);
                if (ico) ico.setPosition(-w / 2 + ICO / 2 + 8, 0);
                return;
            }
            var ly = style.ad ? Math.round(SZ * 0.1) : 0;
            var gw = style.ad ? BADGE : DISC;
            // Be ngang chu THAT: `text()` boc nhan trong mot cc.Node khong co
            // contentSize, nen phai hoi chinh cai nhan ben trong (`t.lb`).
            var tw = (t.lb && t.lb.getContentSize) ? t.lb.getContentSize().width : 0;
            var total = gw + GAP + tw;
            var left = -total / 2;
            // Cum dai hon long nut thi ep ve sat mep trai, tha cho chu tran sang
            // phai con hon de icon thut ra ngoai vien.
            if (left < -w / 2 + 6) left = -w / 2 + 6;
            badgeX = left + gw / 2;
            if (ico) ico.setPosition(badgeX, 0);
            t.setPosition(left + gw + GAP + tw / 2, ly);
        };
        lay();

        // 17/09 (anh soi list RAISE ben Poker): chu TRANG tren mat nut VANG gan nhu
        // khong doc duoc. `style.textColor` cho nguoi goi chon mau chu khi nut
        // dang bat; nut tat van xam nhu cu.
        var COL_ON = style.textColor || cc.color(255, 255, 255);
        var on = true;
        var redraw = function () {
            face.setVisible(on);
            faceOff.setVisible(!on);
            t.setColor(on ? COL_ON : cc.color(200, 205, 210));
            dn.clear();
            if (ico) {
                ico.setVisible(!style.ad);
                // Icon mo di khi nut tat, y nhu chu - de cu nut chi con MOT
                // muc tuong phan chu khong phai hai.
                ico.setOpacity(on ? 255 : 130);
            }
            if (ico && !style.ad) {
                dn.drawDot(cc.p(badgeX, 0), DISC / 2,
                           on ? cc.color(255, 255, 255, 255)
                              : cc.color(200, 205, 210, 255));
            }
            if (style.ad) {
                CardTable.playBadge(dn, badgeX, 0,
                                    on ? cc.color(255, 255, 255) : cc.color(200, 205, 210),
                                    cc.color(40, 40, 60), BADGE);
            }
        };
        redraw();

        node.setEnabled = function (v) { v = !!v; if (v === on) return; on = v; redraw(); };
        node.setLabel = function (s) { t.setString(s); lay(); redraw(); };
        node.isEnabled = function () { return on; };
        node.isAd = function () { return !!style.ad; };
        node.setAd = function (v) {
            v = !!v;
            if (v === !!style.ad) return;
            style.ad = v;
            lay();       // huy hieu va icon khong cung be ngang -> phai dat lai
            redraw();
        };

        var rect = cc.rect(0, 0, w, h);
        // Trong popup() (parent co _fixedLs): uu tien co dinh -60 nhu imgButton,
        // khong thi scrim -50 nuot cham truoc (14/09: popup DAILY o sanh).
        var fixed = !!(parent && parent._fixedLs);
        var lst = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                var tg = fixed ? node : event.getCurrentTarget();
                if (fixed && gone(node)) { dropLs(lst); return false; }
                if (!tg.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation())))
                    return false;
                visual.setScale(0.93);
                return true;
            },
            onTouchEnded: function (touch, event) {
                var tg = fixed ? node : event.getCurrentTarget();
                var inside = cc.rectContainsPoint(
                    rect, tg.convertToNodeSpace(touch.getLocation()));
                visual.setScale(1);
                if (inside && cb) cb();
            },
            onTouchCancelled: function () { visual.setScale(1); }
        });
        if (fixed) { cc.eventManager.addListener(lst, -60); parent._fixedLs.push(lst); }
        else cc.eventManager.addListener(lst, node);

        (parent || layer).addChild(node, parent ? 3 : 8);
        return node;
    }

    /**
     * Nut icon tron tu bat cham (X dong, mui ten back). `size` la be ngang.
     * Tra ve node co setPosition la TAM.
     */
    function iconButton(layer, k, size, cb, z) {
        var node = new cc.Node();
        node.setContentSize(size + 16, size + 16);
        node.setAnchorPoint(0.5, 0.5);
        var visual = icon(k, size, size);
        visual.setPosition((size + 16) / 2, (size + 16) / 2);
        node.addChild(visual);
        var rect = cc.rect(0, 0, size + 16, size + 16);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                var tg = event.getCurrentTarget();
                if (!tg.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation())))
                    return false;
                visual.setScale(visual.getScale() * 0.88);
                return true;
            },
            onTouchEnded: function (touch, event) {
                var tg = event.getCurrentTarget();
                var inside = cc.rectContainsPoint(
                    rect, tg.convertToNodeSpace(touch.getLocation()));
                visual.setScale(visual.getScale() / 0.88);
                if (inside && cb) cb();
            },
            onTouchCancelled: function () { visual.setScale(visual.getScale() / 0.88); }
        }), node);
        layer.addChild(node, z || 0);
        return node;
    }

    /**
     * Hop giua man: nen mo nuot cham + khung toi 9-slice. Tra { node, x, y, w, h }
     * - dung hop dong cua TonkTable.panel cu.
     */
    function panel(layer, w, h) {
        var W = layer.W, H = layer.H;
        var node = new cc.Node();
        layer.addChild(node, CardTable.Z_POPUP);

        var scrim = new cc.DrawNode();
        scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 165), 0, cc.color(0, 0, 0, 165));
        node.addChild(scrim);

        var x = (W - w) / 2, y = (H - h) / 2;
        var box = slice('box_dark', w, h);
        box.setPosition(W / 2, H / 2);
        node.addChild(box);

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return true; }
        }), node);

        popupsOnTop(layer, CardTable.Z_POPUP);
        return { node: node, x: x, y: y, w: w, h: h };
    }

    /**
     * 03/10 (play test vong 5, anh chot): popup chuan (`popup()` - hop LEAVE GAME?,
     * TRY AN EASIER TABLE?...) bat cham bang listener UU TIEN CO DINH (-50 / -60), nen
     * lop nao de len SAU no (bang ket van / ket tran, bang FIGHT...) van KHONG nhan
     * duoc cham. Thay tren may: hop LEAVE mo luc van ket thuc -> bang ket tran che hop
     * ma PLAY AGAIN / LOBBY bam khong an, phai BACK; nut Confirm / Cancel khuat van bam
     * trung. Hinh phai khop voi cham: popup dang mo duoc dua len TREN lop moi (z it
     * nhat `z`; `reorderChild` cap thu tu den moi - `setLocalZOrder` cung z thi engine
     * bo qua). Nguoi choi tra loi hop truoc, roi moi toi bang.
     */
    function popupsOnTop(layer, z) {
        if (!layer || !layer.reorderChild) return;
        var ch = layer.getChildren().slice(), i;
        for (i = 0; i < ch.length; i++) {
            var c = ch[i];
            if (!c._fixedLs || !c._fixedLs.length) continue;
            layer.reorderChild(c, Math.max(c.getLocalZOrder(), z | 0));
        }
    }

    /**
     * Popup CHUAN cua Tongits Go (tanchuang-bg-commond): khung xanh, than may
     * trang. Anh giu nguyen ti le (khong 9-slice: mep may tren than se meo),
     * chi scale theo be ngang `w`. Tra ve { node, x, y, w, h, bandH }:
     * `bandH` la chieu cao dai xanh tren cung - cho de tieu de.
     */
    function popup(layer, w) {
        var W = layer.W, H = layer.H;
        var a = IMG.popup_bg, k = w / a.w, h = Math.round(a.h * k);
        var node = new cc.Node();
        layer.addChild(node, CardTable.Z_POPUP);
        var scrim = new cc.DrawNode();
        scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 150), 0, cc.color(0, 0, 0, 150));
        node.addChild(scrim);
        var bg = sprite('popup_bg');
        bg.setScale(k);
        bg.setPosition(W / 2, H / 2);
        node.addChild(bg, 1);
        // Listener UU TIEN CO DINH (fixed priority), khong theo cay node: o sanh
        // (CardLobby) hop nay khong nhan cham vi listener cua sanh thang listener
        // theo cay cua con (soi 12/09). Fixed priority am duoc phat TRUOC moi
        // listener theo cay. Phai tu go khi dong hop: p.close() / imgButton tu go
        // khi node da roi cay.
        node._fixedLs = [];
        var scrimL = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (gone(node)) { dropLs(scrimL); return false; }
                return true;
            }
        });
        cc.eventManager.addListener(scrimL, -50);
        node._fixedLs.push(scrimL);
        var p = { node: node, x: (W - w) / 2, y: (H - h) / 2, w: w, h: h, bandH: Math.round(118 * k) };
        p.close = function () {
            var ls = node._fixedLs.slice();
            node._fixedLs = [];
            for (var i = 0; i < ls.length; i++) dropLs(ls[i]);
            node.removeFromParent(true);
        };
        node.closePopup = p.close;
        return p;
    }

    /** Nut la MOT ANH (chu nuong san, vd Confirm/Cancel), rong `w`, tu bat cham. */
    function imgButton(layer, k, w, cb, parent, z) {
        var a = IMG[k];
        var node = new cc.Node();
        var h = Math.round(a.h * w / a.w);
        node.setContentSize(w + 12, h + 12);
        node.setAnchorPoint(0.5, 0.5);
        var visual = icon(k, w, h);
        visual.setPosition((w + 12) / 2, (h + 12) / 2);
        node.addChild(visual);
        var rect = cc.rect(0, 0, w + 12, h + 12);
        // Trong popup (parent co _fixedLs): dang ky UU TIEN CO DINH cao hon scrim
        // (-60 < -50) de thang moi listener theo cay; xem ghi chu o popup().
        var fixed = !!(parent && parent._fixedLs);
        var lst = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                var tg = fixed ? node : event.getCurrentTarget();
                if (fixed && gone(node)) { dropLs(lst); return false; }
                if (!tg.isVisible()) return false;
                if (!cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation()))) return false;
                visual.setScale(visual.getScale() * 0.92);
                return true;
            },
            onTouchEnded: function (touch, event) {
                var tg = fixed ? node : event.getCurrentTarget();
                var inside = cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation()));
                visual.setScale(visual.getScale() / 0.92);
                if (inside && cb) cb();
            },
            onTouchCancelled: function () { visual.setScale(visual.getScale() / 0.92); }
        });
        if (fixed) { cc.eventManager.addListener(lst, -60); parent._fixedLs.push(lst); }
        else cc.eventManager.addListener(lst, node);
        (parent || layer).addChild(node, z || 3);
        return node;
    }

    /**
     * Hop hoi CO/KHONG tren popup chuan: tieu de tren dai xanh, dong phu trong
     * than trang, hai nut Confirm/Cancel goc. Dung chung cho ban choi va sanh.
     */
    function confirm(layer, title, sub, onYes, onNo, subCol) {
        var W = layer.W;
        // 11/09: to len (anh gop y): khung 460, tieu de 30, dong phu 19, nut 190.
        var p = popup(layer, 460);
        var t = text(title, 30, { color: cc.color(255, 255, 255) });
        t.setPosition(W / 2, p.y + p.h - p.bandH / 2 - 2);
        p.node.addChild(t, 2);
        if (sub) {
            // 20/09 (anh: "toi van thay dong x coin will be lost mau xanh"). Dong
            // phu mac dinh la xanh xam - no chi giai thich. Khi no bao MAT TIEN
            // thi no la canh bao va phai doc ra do; `subCol` do ben goi dua
            // xuong (CardTable.leaveWarnCol).
            //
            // Than popup nay la nen TRANG, khong phai nen ni toi cua
            // CardTable.confirmBox - nen do o day phai la do DAM, do nhat 255,120,120
            // tren nen trang doc nhu chu bi mo.
            var sb = text(sub, 19, { color: subCol || cc.color(70, 90, 125),
                                     shadow: false, font: TonkUi.FONT });
            // 14/09: dong phu dai hon than trang thi tu xuong dong (Blind Nil cua Spades).
            if (sb.getContentSize().width > p.w - 56) {
                sb.setDimensions(cc.size(p.w - 56, 0));
                sb.setHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
            }
            sb.setPosition(W / 2, p.y + p.h - p.bandH - 52);
            p.node.addChild(sb, 2);
        }
        var close = function () { p.close(); };
        var yes = imgButton(layer, 'btn_confirm', 190, function () { close(); if (onYes) onYes(); }, p.node);
        yes.setPosition(W / 2 - 104, p.y + 58);
        var no = imgButton(layer, 'btn_cancel', 190, function () { close(); if (onNo) onNo(); }, p.node);
        no.setPosition(W / 2 + 104, p.y + 58);
        // 02/10 (anh chot #3/#4): phim back cung = bam Cancel (CardTable.backTop).
        // Khong co dong nay thi back luc hop dang mo la bat them mot hop LEAVE.
        p.node._onBack = function () { close(); if (onNo) onNo(); };
        return p.node;
    }

    /**
     * Cum vi "[xu] 1240" tren nen pill toi, MEP PHAI cham `x`. Cung API voi
     * CardAssets.coinTag: { node, set(n), setVisible(v) }.
     *
     * Pill co lai theo so chu so - 90 xu va 12400 xu lech gan ba ky tu, ghim
     * be ngang cung thi luc thua mot khoang trong to, luc so thoc ra ngoai.
     */
    function coinTag(parent, x, y, h, z, o) {
        o = o || {};
        var node = new cc.Node();
        parent.addChild(node, z || 0);
        var lb = text('0', Math.round(h * 0.56), { color: cc.color(255, 230, 90), ax: 1, shadow: false,
                                                  font: TonkUi.FONT });
        var ic = icon('coin_icon', h * 1.1, h * 1.1);
        var plus = o.plus ? icon('coin_plus', h * 0.62, h * 0.62) : null;
        var bg = null;
        var out = {
            node: node,
            set: function (n) {
                lb.setString('' + n);
                var lw = lb.getContentSize().width;
                var padR = plus ? h * 0.75 : 10;
                var w = h * 0.6 + 8 + lw + padR + 4;
                if (bg) bg.removeFromParent(true);
                bg = slice('coin_bg', w, h);
                bg.setPosition(x - w / 2, y);
                node.addChild(bg, 0);
                lb.setPosition(x - padR, y);
                ic.setPosition(x - w + h * 0.1, y);
                if (plus) plus.setPosition(x - h * 0.38, y);
            },
            setVisible: function (v) { node.setVisible(v); },
            /**
             * 15/09 (anh soi "xu bay ve vi scale lo"): con cua coinTag dat theo toa do
             * TUYET DOI, nen setScale ca node la ca cai vi nhay ve goc man. Nay chi
             * nay DONG XU - no co neo giua nen phong tai cho.
             */
            bump: function () {
                var s0 = ic._bumpS || ic.getScale() || 1;
                ic._bumpS = s0;
                ic.stopAllActions();
                ic.setScale(s0);
                ic.runAction(cc.sequence(cc.scaleTo(0.09, s0 * 1.18), cc.scaleTo(0.13, s0)));
            }
        };
        node.addChild(lb, 2);
        node.addChild(ic, 3);
        if (plus) node.addChild(plus, 3);
        out.set(0);
        return out;
    }

    return {
        DIR: DIR,
        IMG: IMG,
        FONT_TITLE: DIR + 'PaytoneOne.ttf',
        FONT: DIR + 'HindMadurai-Bold.ttf',

        /** Nap het anh mot luot. Goi o onEnter cua scene, nhieu lan cung vo hai. */
        /**
         * Art RIENG cua mot game (vd res/Tongits/): dang ky truoc preload().
         * `map` cung dang IMG ({ f, w, h, ins }); `dir` co dau '/' cuoi. Moi phan
         * game tai rieng tren cloud nen thu muc cung rieng (anh chot 11/09).
         */
        addImages: function (dir, map) {
            for (var k in map) { map[k].dir = dir; IMG[k] = map[k]; }
        },

        /**
         * 14/09 (anh giao): sanh moi game mot nen + mot NPC rieng, nam o
         * res/Lobby/<Game>/ (lobby_bg.jpg 1280x720 ~80 KB, npc.png cao 1000
         * RGBA ~550-880 KB) de blob game nao chi chua bo cua game do.
         * Goi truoc khi dung 'lobby_bg'/'npc'; `game` la cfg.game cua sanh.
         */
        lobbyArt: function (game) {
            var a = LOBBY[game];
            if (!a) { cc.log('TonkUi.lobbyArt: khong co bo sanh cho ' + game); return; }
            IMG.lobby_bg = { f: 'lobby_bg.jpg', w: 1280, h: 720, dir: 'res/Lobby/' + a.dir + '/' };
            IMG.npc = { f: 'npc.png', w: a.npcW, h: NPC_H, dir: 'res/Lobby/' + a.dir + '/' };
        },

        preload: function () {
            if (_ready) return;
            // 10/11: goi _dev bo ~100 anh giao dien cu skin moi khong ve (khoa `exclude` trong cdn-parts.json) -
            // file khong co trong goi thi bo qua, khong nap hu (cocos log loi tung file).
            var fu = (typeof jsb !== 'undefined' && jsb.fileUtils) ? jsb.fileUtils : null;
            for (var k in IMG) {
                var p = _path(k);
                if (fu && fu.isFileExist && !fu.isFileExist(p)) continue;
                cc.textureCache.addImage(p);
            }
            _ready = true;
        },
        ready: function () { return _ready; },
        /** Go het khoi VRAM: hai nen 1600x800 la 10 MB. Goi o onExit cua scene. */
        unload: function () {
            if (!_ready) return;
            for (var k in IMG) cc.textureCache.removeTextureForKey(_path(k));
            _ready = false;
        },

        sprite: sprite,
        icon: icon,
        slice: slice,
        cover: cover,
        text: text,
        button: button,
        tableButton: tableButton,
        gone: gone,
        iconButton: iconButton,
        imgButton: imgButton,
        popup: popup,
        confirm: confirm,
        panel: panel,
        popupsOnTop: popupsOnTop,
        coinTag: coinTag,

        /** Ban dat avatar tung ghe (mang key IMG, ghe 0 = nguoi choi). */
        setAvatars: function (keys) { _avKeys = keys || []; },
        avatarKey: function (seat) {
            return _avKeys[seat] || ('avatar_' + (((seat - 1) % 3 + 3) % 3 + 1));
        },
        /** Avatar tron cua ghe bot, duong kinh `d`. */
        avatar: function (seat, d) {
            return icon(TonkUi.avatarKey(seat), d, d);
        }
    };
})();
