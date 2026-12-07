// FILE: src/jsGames/SweetDash/SDKit.js
/**
 * BẢNG ART của Gummy Rush (mã nội bộ SweetDash; dữ liệu THUẦN, không cc — SDCore + harness node đọc được). Mọi ảnh / tiếng
 * / font code game dùng đều tra qua đây: khoá -> trang atlas + khung + cỡ hiển thị (đơn vị thiết kế, khung cao 500) + neo
 * + hộp va chạm. Thay art = thay trang / khung rồi sửa cỡ ở đây, code không đổi.
 * Toàn bộ hình: KIT Codex vẽ theo mockup "11 GUMMY RUSH" anh đã duyệt (tools/sd/cut_kit.py cắt, tools/sd/pack_art.py đóng
 * atlas + ghi khối GEN dưới đây), lưu theo pixel thật 1 đv = PXU (1,8) px; trừ vài hiệu ứng lấp lánh (atlas có sẵn).
 * Cỡ hiển thị lấy từ mockup ĐO bằng script (runner-work/g/measure.py -> mock_rects.json): sảnh 668 px = 500 đv (x 0,7485),
 * bàn chơi 627 px = 500 đv (x 0,7974). Bảng khoá -> tờ kit: docs/GAMES/SweetDash.md §Art.
 *
 *   SDKit.A['it.c0']   -> { p: 'game', f: 'jd_r', h: 22 }     (p = trang, f = khung, h | w = cỡ hiển thị, ax / ay neo)
 *   SDKit.HERO.run     -> { f: ['m_run1', ...], fps: 14 }      (khung nhân vật; neo chân từng khung: SDKit.anchor(f))
 *   SDKit.BOX          -> hộp va chạm (SDCore đọc)
 *   SDKit.M            -> số đo mockup (px) cho bố cục sảnh / HUD (SDLobby, SDPlay)
 */
var SDKit = (function () {
    var ROOT = 'res/SweetDash/';
    var PAGES = {
        hero: { plist: ROOT + 'art/sd_hero.plist', img: ROOT + 'art/sd_hero.webp' },
        game: { plist: ROOT + 'art/sd_game.plist', img: ROOT + 'art/sd_game.webp' },
        ground: { plist: ROOT + 'art/sd_ground.plist', img: ROOT + 'art/sd_ground.webp' },
        ui: { plist: ROOT + 'art/sd_ui.plist', img: ROOT + 'art/sd_ui.webp' },
        hud: { plist: ROOT + 'art/sd_hud.plist', img: ROOT + 'art/sd_hud.webp' },
        props: { plist: ROOT + 'art/sd_props.plist', img: ROOT + 'art/sd_props.webp' },
        // pha B (kit2 / kit3): giao diện mới (tấm tiêu đề, nút, khung, thẻ độ hiếm, thanh) + món (icon, kho báu, máy bốc)
        ui2: { plist: ROOT + 'art/sd_ui2.plist', img: ROOT + 'art/sd_ui2.webp' },
        items: { plist: ROOT + 'art/sd_items.plist', img: ROOT + 'art/sd_items.webp' },
        // ảnh thẻ lưới HEROES / PETS (dáng thật thu nhỏ từ trang skin, tools/sd/pack_cards.py; SDHeroes nạp / gỡ)
        cards: { plist: ROOT + 'cards/sd_cards.plist', img: ROOT + 'cards/sd_cards.webp' }
    };
    var FILES = { bgRun: ROOT + 'bg/sd_bg_far.webp', bgLobby: ROOT + 'bg/sd_bg_lobby.webp' };
    // font chữ vẽ bằng code: Asap ExtraBold (wght 800, OFL) — phiên chính so số trên chữ mockup 11 (bảng xếp hạng, biển tên,
    // WORLD): gần nhất trong các ứng viên (runner-work/font/match.py)
    var FONT = ROOT + 'fonts/sd_asap.ttf';

    function seq(pre, n) { var o = []; for (var i = 1; i <= n; i++) o.push(pre + i); return o; }

    // số đo khung kit (neo chân nhân vật [ax, ay]; mảnh: hộp nội dung px đã thu bx0..bx1 / by0..by1, cỡ w / h, lỗ khung...)
    // tools/sd/pack_art.py ghi lại khối này, đừng sửa tay
    /*GEN-KIT (tools/sd/pack_art.py)*/ var GEN = {"hero":{"m_apex":[0.4829,0.0661],"m_dash1":[0.6097,0.0478],"m_dash2":[0.6194,0.0503],"m_dash3":[0.5247,0.0542],"m_dive1":[0.6161,0.5],"m_dive2":[0.6117,0.4569],"m_down1":[0.4327,0.0628],"m_down2":[0.4221,0.0686],"m_down3":[0.4902,0.0733],"m_down4":[0.5558,0.0993],"m_fall":[0.4863,0.0591],"m_fly1":[0.5861,0.5],"m_fly2":[0.5785,0.5],"m_fly3":[0.591,0.5],"m_fly4":[0.6087,0.5],"m_getup":[0.4737,0.0603],"m_giant":[0.4962,0.0527],"m_happy1":[0.5062,0.0588],"m_happy2":[0.4965,0.2479],"m_hit1":[0.4958,0.0625],"m_hit2":[0.4736,0.0639],"m_hit3":[0.4281,0.0649],"m_land":[0.5063,0.0689],"m_recover":[0.4756,0.0617],"m_revive1":[0.5881,0.0703],"m_revive2":[0.4883,0.0617],"m_rise":[0.493,0.0573],"m_run1":[0.4887,0.0562],"m_run2":[0.5326,0.0609],"m_run3":[0.5099,0.0562],"m_run4":[0.4961,0.0598],"m_run5":[0.5226,0.0573],"m_run6":[0.5501,0.0606],"m_run7":[0.5249,0.0562],"m_run8":[0.4651,0.0596],"m_slide1":[0.4648,0.0761],"m_slide2":[0.4404,0.0795],"m_slidein":[0.5254,0.0682],"m_spin1":[0.4992,0.5446],"m_spin2":[0.505,0.5046],"m_spin3":[0.4973,0.5157],"m_spin4":[0.5016,0.5],"m_spin5":[0.5321,0.0614],"m_spin6":[0.5233,0.0601],"m_takeoff":[0.5658,0.0677]},"k":{"av_amy":0.4416,"av_leo":0.4444,"av_max":0.4444,"av_mia":0.4444,"av_you":0.4444,"b_back":0.452,"b_gear":0.452,"b_jump":0.5458,"b_mail":0.452,"b_pause":0.4383,"b_play":0.6064,"b_plus":0.3526,"b_slide":0.5386,"coin":0.3841,"dc_sign":0.4588,"en_fill":0.5033,"en_frame":0.535,"en_track":0.5017,"fv_off0":0.5648,"fv_off1":0.5747,"fv_off2":0.5798,"fv_off3":0.5747,"fv_off4":0.5648,"fv_on0":0.56,"fv_on1":0.5747,"fv_on2":0.5798,"fv_on3":0.5747,"fv_on4":0.5553,"gd_capL":0.8463,"gd_capR":0.8463,"gd_tile":0.8463,"hk_hook":0.6826,"ic_coin":0.3483,"ic_gem":0.3538,"ic_heart":0.4104,"ic_home":0.5236,"ic_jelly":0.3618,"ic_lifeOff":0.2595,"ic_lifeOn":0.2571,"ic_lock":0.2284,"ic_music":0.446,"ic_play":0.5284,"ic_retry":0.5097,"ic_sound":0.4755,"it_heart":0.4578,"jd_b":0.3027,"jd_g":0.3081,"jd_gold":0.2943,"jd_p":0.3,"jd_r":0.3138,"jd_y":0.3081,"k2_b_close":0.7261,"k2_b_plus":0.3921,"k2_b_round":0.6353,"k2_b_square":0.5918,"k2_boost_off":0.9209,"k2_boost_on":0.8684,"k2_card_lock":0.8663,"k2_day_big":1.0,"k2_day_done":1.0,"k2_day_on":1.0,"k2_day_today":0.9326,"k2_ic_bear":0.4,"k2_ic_bee":0.394,"k2_ic_bolt":0.3068,"k2_ic_check":0.7912,"k2_ic_chestGold":0.66,"k2_ic_chestQ":0.675,"k2_ic_chestSilver":0.7157,"k2_ic_chestWood":0.7157,"k2_ic_coin":0.4526,"k2_ic_coinPile":0.6319,"k2_ic_coins":0.8672,"k2_ic_crown":0.3871,"k2_ic_drop":0.4,"k2_ic_gem":0.72,"k2_ic_gemBag":0.6188,"k2_ic_gems":0.7615,"k2_ic_gift":0.6253,"k2_ic_giftQ":0.591,"k2_ic_heart":0.4337,"k2_ic_heartBolt":0.6789,"k2_ic_heartClock":0.96,"k2_ic_jump2":0.398,"k2_ic_lock":0.3871,"k2_ic_magnet":0.591,"k2_ic_rocket":0.5604,"k2_ic_shoe":0.495,"k2_ic_star":0.3034,"k2_ic_video":0.5854,"k2_ic_watch":0.3808,"k2_ic_wing":0.3576,"k2_mc_closed":0.9226,"k2_mc_coins":0.5934,"k2_mc_gemBag":0.4932,"k2_mc_gift":0.4932,"k2_mc_mystery":0.7847,"k2_mc_open":0.8497,"k2_pedestal":1.0,"k2_pill_level":0.6279,"k2_plate_crown":0.8955,"k2_plate_star":1.0,"k2_rg_blue":0.2959,"k2_rg_gold":0.2945,"k2_rg_grey":0.2972,"k2_rg_purple":0.2959,"k2_rg_teal":0.2972,"k2_slot":0.6569,"k2_tre_amulet":0.6894,"k2_tre_bell":0.733,"k2_tre_compass":0.6778,"k2_tre_crown":0.7788,"k2_tre_crystal":0.7105,"k2_tre_feather":0.7105,"k2_tre_hourglass":0.6722,"k2_tre_key":0.7074,"k2_tre_locket":0.6694,"k2_tre_magnet":0.757,"k2_tre_orb":0.7013,"k2_tre_shield":0.7043,"k2_tre_sprinkle":0.7074,"k2_tre_wand":0.7043,"k2_tre_watch":0.6559,"k2_tre_whisk":0.72,"k4_fx_divider":0.2182,"k4_fx_fanL":0.4431,"k4_fx_fanR":0.4386,"k4_gummy_peek":0.7412,"k4_ic_camera":0.3918,"k4_ic_dot":0.25,"k4_ic_flag":0.266,"k4_ic_restart":0.3396,"k4_ic_sparkle":0.2796,"k4_plate_ready":0.7367,"k4_podium":0.4545,"k4_tre_lock":0.5863,"logo":0.4408,"lolli":0.4571,"lt_0":0.4235,"lt_1":0.4235,"lt_2":0.4235,"lt_3":0.4235,"lt_4":0.4235,"lv_badge":0.4195,"m_apex":0.8802,"m_dash1":1.0,"m_dash2":1.0,"m_dash3":1.0,"m_dive1":0.9829,"m_dive2":0.9829,"m_down1":0.8802,"m_down2":0.8802,"m_down3":0.8802,"m_down4":0.8802,"m_fall":0.8802,"m_fly1":1.0,"m_fly2":1.0,"m_fly3":1.0,"m_fly4":1.0,"m_getup":0.8802,"m_giant":0.8802,"m_happy1":0.8802,"m_happy2":0.8802,"m_hit1":0.8802,"m_hit2":0.8802,"m_hit3":0.8802,"m_land":0.8802,"m_recover":0.8802,"m_revive1":0.8802,"m_revive2":0.8802,"m_rise":0.8802,"m_run1":0.8802,"m_run2":0.8802,"m_run3":0.8802,"m_run4":0.8802,"m_run5":0.8802,"m_run6":0.8802,"m_run7":0.8802,"m_run8":0.8802,"m_slide1":0.8802,"m_slide2":0.8802,"m_slidein":0.8802,"m_spin1":0.8802,"m_spin2":0.8802,"m_spin3":0.8802,"m_spin4":0.8802,"m_spin5":0.8802,"m_spin6":0.8802,"m_takeoff":0.8802,"mn_heroes":0.5488,"mn_missions":0.5488,"mn_pets":0.5565,"mn_shop":0.5605,"mn_treasures":0.5546,"name_plate":0.4544,"ob_beans":0.6154,"ob_crate":0.4182,"ob_donut":1.0,"pf_L":0.8463,"pf_M":0.8463,"pf_R":0.8463,"pill_coin_L":0.5591,"pill_coin_M":0.5591,"pill_coin_R":0.5591,"pill_jelly2":0.4264,"pill_lives_L":0.3896,"pill_lives_M":0.3896,"pill_lives_R":0.3896,"pole_t":0.7377,"pr_belt":0.4307,"pr_bottles":0.3586,"pr_choc":0.4298,"pr_jar":0.4167,"pr_pipes":0.4195,"pw_grow":0.468,"pw_magnet":0.4142,"pw_rocket":0.4211,"rank_panel":0.8235,"river_t":1.0,"rk_1":0.3252,"rk_2":0.3274,"rk_3":0.3318,"row_off":0.5918,"row_on":0.5918,"sc_frame2":0.507,"sl_barRing":0.4902,"sl_barTrk":0.4902,"sl_btnGreen":0.6867,"sl_btnGreenBig":0.6176,"sl_btnGrey":0.7032,"sl_btnOrange":0.6976,"sl_btnPink":0.6982,"sl_btnYellow":0.6835,"sl_btnYellowBig":0.6266,"sl_cardCommon":0.7189,"sl_cardEpic":0.7188,"sl_cardLegendary":0.7213,"sl_cardRare":0.7188,"sl_cardStarter":0.2877,"sl_fillCyan":0.3593,"sl_fillGreen":0.3655,"sl_fillPink":0.366,"sl_headBlue":0.5945,"sl_headGold":0.5952,"sl_headGreen":0.5936,"sl_headPurple":0.5889,"sl_headRed":0.5946,"sl_offer":0.7053,"sl_pillCream":0.5133,"sl_pillDark":0.5197,"sl_pillRed":0.5729,"sl_plate":0.5963,"sl_pnl":0.8648,"sl_pnlCream":0.9005,"sl_pnlS":0.7057,"sl_rhCommon":0.494,"sl_rhEpic":0.4955,"sl_rhLegendary":0.4941,"sl_rhRare":0.494,"sl_rhStarter":0.494,"sl_rowCream":1.0,"sl_rowYellow":0.9458,"sl_rpCommon":0.3754,"sl_rpEpic":0.3746,"sl_rpLegendary":0.341,"sl_rpRare":0.3739,"sl_rpStarter":0.3746,"sl_tabOff":0.6113,"sl_tabOn":0.6108,"stage2":0.4003,"tab_off":0.5045,"tab_on":0.5413,"tag_soon":0.6232,"tb_strip":0.6038,"time_pill":0.5082,"xp_fill":0.4881,"xp_frame":0.4991,"xp_track":0.4849,"xp_track_L":0.7828,"xp_track_M":0.7828,"xp_track_R":0.7828},"piece":{"av_amy":{"bx0":8.4,"bx1":79.6,"by0":8.4,"by1":80.6,"h":89,"w":88},"av_leo":{"bx0":8.4,"bx1":79.6,"by0":8.4,"by1":80.6,"h":89,"w":88},"av_max":{"bx0":8.4,"bx1":79.6,"by0":8.4,"by1":80.6,"h":89,"w":88},"av_mia":{"bx0":8.4,"bx1":79.6,"by0":8.4,"by1":80.6,"h":89,"w":88},"av_you":{"bx0":8.4,"bx1":79.2,"by0":8.4,"by1":80.6,"h":89,"w":88},"b_back":{"bx0":8.6,"bx1":90.5,"by0":8.6,"by1":92.4,"h":101,"w":99},"b_gear":{"bx0":8.6,"bx1":90.5,"by0":8.6,"by1":92.4,"h":101,"w":99},"b_jump":{"bx0":8.8,"bx1":211.7,"by0":9.3,"by1":213.3,"h":222,"w":221},"b_mail":{"bx0":8.6,"bx1":90.9,"by0":8.2,"by1":92.4,"h":101,"w":99},"b_pause":{"bx0":8.3,"bx1":108.7,"by0":8.3,"by1":111.7,"h":120,"w":117},"b_play":{"bx0":9.1,"bx1":406.9,"by0":9.1,"by1":190.9,"h":200,"w":416},"b_plus":{"bx0":8.1,"bx1":59.5,"by0":8.1,"by1":61.2,"h":69,"w":69},"b_slide":{"bx0":9.1,"bx1":211.4,"by0":9.2,"by1":210.8,"h":220,"w":220},"coin":{"bx0":8.0,"bx1":70.0,"by0":8.1,"by1":70.9,"h":79,"w":78},"dc_sign":{"bx0":8.3,"bx1":75.3,"by0":8.8,"by1":102.7,"h":111,"w":84},"en_fill":{"bx0":8.6,"bx1":326.9,"by0":8.6,"by1":43.4,"h":52,"w":336},"en_frame":{"bx0":9.1,"bx1":358.9,"by0":9.1,"by1":97.5,"h":106,"hole":[24,49,344,83],"w":368},"en_track":{"bx0":8.0,"bx1":326.5,"by0":9.1,"by1":44.4,"h":53,"w":335},"fv_off0":{"bx0":9.0,"bx1":74.5,"by0":9.1,"by1":70.9,"h":80,"w":83},"fv_off1":{"bx0":8.6,"bx1":74.4,"by0":9.2,"by1":71.8,"h":81,"w":83},"fv_off2":{"bx0":8.7,"bx1":74.3,"by0":9.3,"by1":72.7,"h":82,"w":83},"fv_off3":{"bx0":8.6,"bx1":74.4,"by0":9.1,"by1":71.4,"h":80,"w":83},"fv_off4":{"bx0":8.5,"bx1":74.4,"by0":9.0,"by1":70.5,"h":79,"w":84},"fv_on0":{"bx0":9.0,"bx1":74.6,"by0":9.0,"by1":72.0,"h":81,"w":83},"fv_on1":{"bx0":8.6,"bx1":74.4,"by0":9.2,"by1":73.8,"h":83,"w":83},"fv_on2":{"bx0":8.7,"bx1":74.3,"by0":9.3,"by1":74.3,"h":83,"w":83},"fv_on3":{"bx0":8.6,"bx1":74.4,"by0":9.2,"by1":73.4,"h":82,"w":83},"fv_on4":{"bx0":8.4,"bx1":74.1,"by0":8.9,"by1":71.1,"h":80,"w":83},"gd_capL":{"bot":238.0,"bx0":0,"bx1":183,"f":0.8469387755102041,"h":249,"padL":6.78,"padT":6.78,"surf":11.0,"w":183},"gd_capR":{"bot":238.0,"bx0":0,"bx1":207,"f":0.8469387755102041,"h":249,"padL":0.0,"padT":6.78,"surf":11.0,"w":207},"gd_tile":{"bot":238.0,"bx0":0,"bx1":236,"f":0.8469387755102041,"h":249,"padL":0.0,"padT":6.78,"surf":11.0,"w":236},"hk_hook":{"bx0":8.9,"bx1":136.4,"by0":9.5,"by1":232.5,"h":242,"w":146},"ic_coin":{"bx0":8.0,"bx1":66.7,"by0":7.6,"by1":67.0,"h":75,"w":75},"ic_gem":{"bx0":7.8,"bx1":69.2,"by0":7.8,"by1":59.6,"h":67,"w":77},"ic_heart":{"bx0":8.2,"bx1":103.8,"by0":8.6,"by1":95.8,"h":104,"w":112},"ic_home":{"bx0":8.4,"bx1":71.6,"by0":8.9,"by1":66.6,"h":75,"w":80},"ic_jelly":{"bx0":8.0,"bx1":44.0,"by0":8.0,"by1":44.4,"h":52,"w":52},"ic_lifeOff":{"bx0":7.2,"bx1":38.5,"by0":7.6,"by1":36.4,"h":44,"w":46},"ic_lifeOn":{"bx0":7.4,"bx1":38.8,"by0":7.5,"by1":36.5,"h":44,"w":46},"ic_lock":{"bx0":7.3,"bx1":34.7,"by0":7.1,"by1":37.7,"h":45,"w":42},"ic_music":{"bx0":8.5,"bx1":57.5,"by0":8.4,"by1":58.6,"h":67,"w":66},"ic_play":{"bx0":8.9,"bx1":61.1,"by0":9.0,"by1":66.5,"h":75,"w":70},"ic_retry":{"bx0":8.6,"bx1":64.9,"by0":8.1,"by1":65.4,"h":74,"w":73},"ic_sound":{"bx0":8.1,"bx1":70.4,"by0":8.6,"by1":59.4,"h":68,"w":79},"it_heart":{"bx0":8.7,"bx1":100.3,"by0":8.7,"by1":88.3,"h":97,"w":109},"jd_b":{"bx0":7.5,"bx1":41.8,"by0":7.6,"by1":41.7,"h":49,"w":49},"jd_g":{"bx0":7.8,"bx1":42.5,"by0":7.8,"by1":42.2,"h":50,"w":50},"jd_gold":{"bx0":7.4,"bx1":52.3,"by0":7.6,"by1":54.4,"h":62,"w":60},"jd_p":{"bx0":7.5,"bx1":41.8,"by0":7.9,"by1":42.4,"h":50,"w":49},"jd_r":{"bx0":7.9,"bx1":42.1,"by0":7.9,"by1":42.4,"h":50,"w":50},"jd_y":{"bx0":7.7,"bx1":41.3,"by0":7.7,"by1":41.7,"h":49,"w":49},"k2_b_close":{"bx0":10.2,"bx1":96.6,"by0":10.2,"by1":100.5,"h":110,"w":106},"k2_b_plus":{"bx0":7.8,"bx1":86.8,"by0":8.2,"by1":88.7,"h":100,"w":95},"k2_b_round":{"bx0":10.2,"bx1":140.2,"by0":9.5,"by1":139.4,"h":154,"w":151},"k2_b_square":{"bx0":8.9,"bx1":138.5,"by0":9.5,"by1":131.8,"h":146,"w":148},"k2_boost_off":{"bx0":12.0,"bx1":220.8,"by0":11.0,"by1":209.0,"h":220,"w":241},"k2_boost_on":{"bx0":19.1,"bx1":226.6,"by0":19.1,"by1":217.0,"h":237,"w":244},"k2_card_lock":{"bx0":11.3,"bx1":232.6,"by0":9.5,"by1":333.6,"h":344,"w":243},"k2_day_big":{"bx0":16.0,"bx1":413.0,"by0":7.0,"by1":186.0,"h":193,"w":420},"k2_day_done":{"bx0":9.0,"bx1":193.0,"by0":7.0,"by1":184.0,"h":191,"w":200},"k2_day_on":{"bx0":7.0,"bx1":189.0,"by0":7.0,"by1":185.0,"h":192,"w":197},"k2_day_today":{"bx0":16.8,"bx1":204.0,"by0":17.7,"by1":197.4,"h":216,"w":218},"k2_ic_bear":{"bx0":7.6,"bx1":94.0,"by0":8.0,"by1":87.6,"h":96,"w":102},"k2_ic_bee":{"bx0":8.2,"bx1":88.8,"by0":8.3,"by1":87.7,"h":96,"w":97},"k2_ic_bolt":{"bx0":8.3,"bx1":51.4,"by0":7.6,"by1":61.4,"h":69,"w":59},"k2_ic_check":{"bx0":11.1,"bx1":99.7,"by0":10.3,"by1":82.7,"h":93,"w":110},"k2_ic_chestGold":{"bx0":9.9,"bx1":159.1,"by0":9.9,"by1":129.1,"h":139,"w":169},"k2_ic_chestQ":{"bx0":8.8,"bx1":153.5,"by0":9.5,"by1":128.5,"h":138,"w":163},"k2_ic_chestSilver":{"bx0":10.0,"bx1":175.7,"by0":10.0,"by1":129.0,"h":139,"w":185},"k2_ic_chestWood":{"bx0":9.3,"bx1":166.0,"by0":10.0,"by1":129.0,"h":139,"w":176},"k2_ic_coin":{"bx0":8.1,"bx1":88.4,"by0":8.6,"by1":87.4,"h":96,"w":97},"k2_ic_coinPile":{"bx0":9.5,"bx1":165.5,"by0":9.5,"by1":128.2,"h":137,"w":175},"k2_ic_coins":{"bx0":9.5,"bx1":178.5,"by0":10.4,"by1":129.6,"h":140,"w":188},"k2_ic_crown":{"bx0":8.1,"bx1":97.3,"by0":8.1,"by1":79.9,"h":88,"w":105},"k2_ic_drop":{"bx0":8.0,"bx1":74.0,"by0":7.6,"by1":86.4,"h":94,"w":82},"k2_ic_gem":{"bx0":10.1,"bx1":151.6,"by0":10.8,"by1":129.9,"h":140,"w":161},"k2_ic_gemBag":{"bx0":9.3,"bx1":136.3,"by0":9.3,"by1":127.7,"h":137,"w":145},"k2_ic_gems":{"bx0":9.9,"bx1":183.8,"by0":9.9,"by1":128.9,"h":138,"w":193},"k2_ic_gift":{"bx0":8.8,"bx1":143.2,"by0":9.4,"by1":128.2,"h":137,"w":152},"k2_ic_giftQ":{"bx0":9.5,"bx1":137.1,"by0":8.9,"by1":127.6,"h":137,"w":146},"k2_ic_heart":{"bx0":8.2,"bx1":95.2,"by0":8.2,"by1":79.8,"h":88,"w":103},"k2_ic_heartBolt":{"bx0":8.8,"bx1":149.2,"by0":9.5,"by1":128.5,"h":138,"w":158},"k2_ic_heartClock":{"bx0":10.6,"bx1":228.4,"by0":11.5,"by1":184.4,"h":195,"w":239},"k2_ic_jump2":{"bx0":7.9,"bx1":79.7,"by0":8.4,"by1":87.6,"h":96,"w":88},"k2_ic_lock":{"bx0":8.1,"bx1":73.9,"by0":8.1,"by1":79.9,"h":88,"w":82},"k2_ic_magnet":{"bx0":9.4,"bx1":126.2,"by0":9.5,"by1":128.5,"h":138,"w":135},"k2_ic_rocket":{"bx0":8.9,"bx1":119.1,"by0":8.4,"by1":127.6,"h":136,"w":128},"k2_ic_shoe":{"bx0":8.9,"bx1":128.6,"by0":8.9,"by1":88.1,"h":97,"w":137},"k2_ic_star":{"bx0":7.3,"bx1":64.8,"by0":7.6,"by1":61.4,"h":69,"w":73},"k2_ic_video":{"bx0":8.8,"bx1":79.2,"by0":9.4,"by1":81.6,"h":91,"w":88},"k2_ic_watch":{"bx0":8.0,"bx1":77.0,"by0":8.0,"by1":87.0,"h":95,"w":85},"k2_ic_wing":{"bx0":7.9,"bx1":80.1,"by0":7.8,"by1":61.5,"h":69,"w":88},"k2_mc_closed":{"bx0":10.2,"bx1":409.8,"by0":10.1,"by1":450.9,"h":462,"w":420},"k2_mc_coins":{"bx0":9.5,"bx1":291.5,"by0":9.5,"by1":225.1,"h":234,"w":301},"k2_mc_gemBag":{"bx0":8.4,"bx1":243.1,"by0":8.9,"by1":225.1,"h":234,"w":252},"k2_mc_gift":{"bx0":8.4,"bx1":220.1,"by0":8.4,"by1":224.1,"h":233,"w":229},"k2_mc_mystery":{"bx0":10.2,"bx1":381.6,"by0":9.4,"by1":297.8,"h":308,"w":391},"k2_mc_open":{"bx0":10.2,"bx1":362.0,"by0":11.0,"by1":452.0,"h":463,"w":373},"k2_pedestal":{"bx0":7.0,"bx1":458.0,"by0":7.0,"by1":199.0,"h":206,"w":467},"k2_pill_level":{"bx0":11.9,"bx1":120.6,"by0":9.4,"by1":63.6,"h":73,"w":130},"k2_plate_crown":{"bx0":10.7,"bx1":550.4,"by0":10.7,"by1":199.3,"h":210,"w":562},"k2_plate_star":{"bx0":7.0,"bx1":437.0,"by0":7.0,"by1":183.0,"h":190,"w":444},"k2_rg_blue":{"bx0":7.4,"bx1":71.3,"by0":7.7,"by1":72.3,"h":80,"w":79},"k2_rg_gold":{"bx0":7.7,"bx1":73.3,"by0":10.3,"by1":75.3,"h":83,"w":81},"k2_rg_grey":{"bx0":7.7,"bx1":71.3,"by0":7.7,"by1":72.3,"h":80,"w":79},"k2_rg_purple":{"bx0":7.4,"bx1":71.3,"by0":7.7,"by1":72.3,"h":80,"w":79},"k2_rg_teal":{"bx0":7.5,"bx1":71.5,"by0":7.7,"by1":72.3,"h":80,"w":79},"k2_slot":{"bx0":9.9,"bx1":189.8,"by0":11.2,"by1":196.1,"h":206,"w":201},"k2_tre_amulet":{"bx0":25.5,"bx1":168.2,"by0":13.1,"by1":174.7,"h":196,"w":193},"k2_tre_bell":{"bx0":25.7,"bx1":181.4,"by0":12.4,"by1":174.1,"h":196,"w":213},"k2_tre_compass":{"bx0":26.4,"bx1":165.9,"by0":9.5,"by1":171.4,"h":185,"w":193},"k2_tre_crown":{"bx0":20.2,"bx1":225.0,"by0":21.0,"by1":183.1,"h":208,"w":246},"k2_tre_crystal":{"bx0":28.4,"bx1":172.3,"by0":13.5,"by1":175.1,"h":195,"w":200},"k2_tre_feather":{"bx0":23.4,"bx1":178.8,"by0":14.9,"by1":176.7,"h":193,"w":193},"k2_tre_hourglass":{"bx0":31.5,"bx1":145.5,"by0":12.1,"by1":174.5,"h":190,"w":179},"k2_tre_key":{"bx0":19.1,"bx1":160.5,"by0":14.2,"by1":176.4,"h":192,"w":186},"k2_tre_locket":{"bx0":23.4,"bx1":188.6,"by0":12.7,"by1":174.3,"h":189,"w":214},"k2_tre_magnet":{"bx0":30.2,"bx1":212.3,"by0":19.0,"by1":181.3,"h":201,"w":241},"k2_tre_orb":{"bx0":25.2,"bx1":178.7,"by0":16.9,"by1":179.1,"h":196,"w":206},"k2_tre_shield":{"bx0":26.8,"bx1":190.2,"by0":14.8,"by1":176.5,"h":192,"w":217},"k2_tre_sprinkle":{"bx0":31.9,"bx1":170.0,"by0":14.2,"by1":176.6,"h":195,"w":199},"k2_tre_wand":{"bx0":22.5,"bx1":166.8,"by0":12.0,"by1":173.7,"h":192,"w":190},"k2_tre_watch":{"bx0":26.9,"bx1":188.5,"by0":12.5,"by1":174.9,"h":190,"w":199},"k2_tre_whisk":{"bx0":13.7,"bx1":173.7,"by0":19.4,"by1":181.4,"h":198,"w":196},"k4_fx_divider":{"bx0":7.3,"bx1":11.7,"by0":7.2,"by1":65.0,"h":72,"w":19},"k4_fx_fanL":{"bx0":8.0,"bx1":57.0,"by0":8.4,"by1":95.0,"h":103,"w":65},"k4_fx_fanR":{"bx0":8.3,"bx1":57.1,"by0":8.3,"by1":94.7,"h":103,"w":65},"k4_gummy_peek":{"bx0":10.4,"bx1":264.6,"by0":10.4,"by1":388.6,"h":399,"w":275},"k4_ic_camera":{"bx0":8.2,"bx1":95.8,"by0":7.8,"by1":65.2,"h":73,"w":104},"k4_ic_dot":{"bx0":7.2,"bx1":59.8,"by0":7.0,"by1":60.8,"h":68,"w":67},"k4_ic_flag":{"bx0":7.2,"bx1":68.5,"by0":7.2,"by1":61.5,"h":69,"w":76},"k4_ic_restart":{"bx0":7.8,"bx1":79.5,"by0":7.5,"by1":79.5,"h":87,"w":87},"k4_ic_sparkle":{"bx0":7.5,"bx1":63.7,"by0":7.6,"by1":65.4,"h":73,"w":71},"k4_plate_ready":{"bx0":10.3,"bx1":550.4,"by0":10.3,"by1":144.7,"h":155,"w":560},"k4_podium":{"bx0":8.6,"bx1":188.4,"by0":8.7,"by1":81.3,"h":90,"w":197},"k4_tre_lock":{"bx0":9.4,"bx1":189.6,"by0":9.4,"by1":191.2,"h":200,"w":199},"logo":{"bx0":8.4,"bx1":402.1,"by0":8.4,"by1":185.6,"h":194,"w":410},"lolli":{"bx0":8.7,"bx1":97.3,"by0":8.7,"by1":123.8,"h":132,"w":106},"lt_0":{"bx0":8.4,"bx1":80.6,"by0":8.5,"by1":80.5,"h":89,"w":89},"lt_1":{"bx0":8.1,"bx1":80.5,"by0":8.5,"by1":80.5,"h":89,"w":89},"lt_2":{"bx0":8.1,"bx1":80.9,"by0":8.5,"by1":80.5,"h":89,"w":89},"lt_3":{"bx0":8.5,"bx1":80.5,"by0":8.5,"by1":80.5,"h":89,"w":89},"lt_4":{"bx0":8.5,"bx1":81.5,"by0":8.5,"by1":80.5,"h":89,"w":90},"lv_badge":{"bx0":8.0,"bx1":105.6,"by0":8.4,"by1":105.6,"h":114,"w":114},"mn_heroes":{"bx0":8.8,"bx1":166.2,"by0":8.8,"by1":166.2,"h":175,"w":175},"mn_missions":{"bx0":8.8,"bx1":166.2,"by0":8.8,"by1":166.2,"h":175,"w":175},"mn_pets":{"bx0":8.9,"bx1":166.1,"by0":8.9,"by1":168.1,"h":177,"w":175},"mn_shop":{"bx0":8.9,"bx1":166.1,"by0":9.0,"by1":170.0,"h":179,"w":175},"mn_treasures":{"bx0":9.4,"bx1":166.7,"by0":8.9,"by1":168.1,"h":177,"w":175},"name_plate":{"bx0":8.2,"bx1":298.8,"by0":8.6,"by1":70.4,"h":79,"w":307},"ob_beans":{"bx0":9.3,"bx1":159.7,"by0":9.2,"by1":81.4,"h":90,"w":169},"ob_crate":{"bx0":8.3,"bx1":101.7,"by0":8.4,"by1":91.6,"h":100,"w":110},"ob_donut":{"bx0":7.0,"bx1":247.0,"by0":7.0,"by1":272.0,"h":280,"w":253},"pf_L":{"bot":112.8,"bx0":0,"bx1":222,"f":0.8482758620689655,"h":123,"padL":6.79,"padT":6.79,"surf":11.0,"w":222},"pf_M":{"bot":112.8,"bx0":0,"bx1":155,"f":0.8482758620689655,"h":123,"padL":0.0,"padT":6.79,"surf":11.0,"w":155},"pf_R":{"bot":112.8,"bx0":0,"bx1":99,"f":0.8482758620689655,"h":123,"padL":0.0,"padT":6.79,"surf":11.0,"w":99},"pill_coin_L":{"bx0":8.9,"bx1":124,"by0":8.9,"by1":72.1,"f":0.5586206896551724,"h":81,"padL":6.14,"padT":6.14,"w":124},"pill_coin_M":{"bx0":0,"bx1":2,"by0":8.9,"by1":72.1,"f":0.5586206896551724,"h":81,"padL":0.0,"padT":6.14,"w":2},"pill_coin_R":{"bx0":0,"bx1":115.1,"by0":8.9,"by1":72.1,"f":0.5586206896551724,"h":81,"padL":0.0,"padT":6.14,"w":124},"pill_jelly2":{"bx0":8.5,"bx1":197.5,"by0":8.5,"by1":71.5,"h":80,"w":206},"pill_lives_L":{"bx0":8.2,"bx1":127,"by0":8.2,"by1":67.8,"f":0.3917525773195876,"h":76,"padL":6.27,"padT":6.27,"w":127},"pill_lives_M":{"bx0":0,"bx1":2,"by0":8.2,"by1":67.8,"f":0.3917525773195876,"h":76,"padL":0.0,"padT":6.27,"w":2},"pill_lives_R":{"bx0":0,"bx1":119.5,"by0":8.2,"by1":67.8,"f":0.3917525773195876,"h":76,"padL":0.0,"padT":6.27,"w":127},"pole_t":{"bx0":10.3,"bx1":55.1,"f":0.7349397590361446,"h":61,"padL":6.61,"padT":0.0,"w":66},"pr_belt":{"bx0":8.6,"bx1":340.2,"by0":8.2,"by1":153.8,"h":162,"w":348},"pr_bottles":{"bx0":7.9,"bx1":149.1,"by0":7.9,"by1":198.5,"h":206,"w":157},"pr_choc":{"bx0":8.2,"bx1":218.8,"by0":8.2,"by1":247.8,"h":256,"w":227},"pr_jar":{"bx0":8.3,"bx1":142.7,"by0":8.7,"by1":188.7,"h":197,"w":151},"pr_pipes":{"bx0":8.4,"bx1":179.2,"by0":8.4,"by1":231.2,"h":240,"w":188},"pw_grow":{"bx0":8.4,"bx1":108.6,"by0":8.4,"by1":101.6,"h":110,"w":117},"pw_magnet":{"bx0":8.3,"bx1":93.7,"by0":8.3,"by1":101.7,"h":110,"w":102},"pw_rocket":{"bx0":8.4,"bx1":77.6,"by0":8.4,"by1":119.6,"h":128,"w":86},"rank_panel":{"bx0":10.7,"bx1":514.3,"by0":10.7,"by1":536.5,"h":548,"w":525},"river_t":{"bx0":0,"bx1":469,"f":1.0,"h":305,"padL":0.0,"padT":2.0,"surf":7.0,"w":469},"rk_1":{"bx0":7.8,"bx1":56.2,"by0":7.8,"by1":47.2,"h":55,"w":64},"rk_2":{"bx0":7.8,"bx1":56.2,"by0":7.9,"by1":48.1,"h":56,"w":64},"rk_3":{"bx0":8.0,"bx1":57.0,"by0":7.9,"by1":48.1,"h":56,"w":65},"row_off":{"bx0":8.9,"bx1":475.5,"by0":9.5,"by1":70.5,"h":80,"w":485},"row_on":{"bx0":8.9,"bx1":475.5,"by0":9.5,"by1":72.5,"h":82,"w":485},"sc_frame2":{"bx0":8.1,"bx1":381.9,"by0":8.6,"by1":153.4,"h":162,"w":390},"stage2":{"bx0":8.0,"bx1":512.0,"by0":8.4,"by1":75.0,"h":83,"w":520},"tab_off":{"bx0":8.6,"bx1":154.4,"by0":8.6,"by1":58.4,"h":67,"w":163},"tab_on":{"bx0":9.2,"bx1":163.8,"by0":9.2,"by1":62.8,"h":72,"w":173},"tag_soon":{"bx0":9.4,"bx1":315.6,"by0":9.3,"by1":90.7,"h":100,"w":325},"tb_strip":{"bx0":0,"bx1":124,"by0":0,"by1":95,"h":95,"w":124},"time_pill":{"bx0":8.1,"bx1":276.3,"by0":8.6,"by1":54.4,"h":63,"w":285},"xp_fill":{"bx0":8.8,"bx1":234.2,"by0":8.8,"by1":48.2,"h":57,"w":243},"xp_frame":{"bx0":9.0,"bx1":259.5,"by0":8.9,"by1":64.1,"h":73,"hole":[23,21,246,51],"w":268},"xp_track":{"bx0":8.7,"bx1":233.3,"by0":8.8,"by1":50.7,"h":59,"w":242},"xp_track_L":{"bx0":10.2,"bx1":190,"by0":10.2,"by1":77.6,"f":0.7837837837837838,"h":87,"padL":6.27,"padT":6.27,"w":190},"xp_track_M":{"bx0":0,"bx1":3,"by0":10.2,"by1":77.6,"f":0.7837837837837838,"h":87,"padL":0.0,"padT":6.27,"w":3},"xp_track_R":{"bx0":0,"bx1":180.3,"by0":10.2,"by1":77.6,"f":0.7837837837837838,"h":87,"padL":0.0,"padT":6.27,"w":190}},"pxu":1.8,"seam":{"gd_tile_cut":[13.78,140,101],"gd_tile_wrap":9.2,"pf":[6.7,254,437],"pole":3.77,"rank":[10.5,301,102],"sl_btnGreenBig":[4.61,4.9],"sl_btnYellowBig":[3.1,3.6],"sl_cardCommon":[28.02,16.12,0.0,27.67],"sl_cardEpic":[17.6,9.89,0.0,19.92],"sl_cardLegendary":[19.01,11.22,0.0,19.12],"sl_cardRare":[20.01,12.7,0.0,18.23],"sl_cardStarter":[7.95,9.79,0.0,10.77],"sl_fillPink":3.02,"sl_offer":[4.17,5.76,10.54,10.13],"sl_pnl":[5.89,4.89,6.82,0.0],"sl_pnlCream":[4.98,3.8,13.82,3.96],"sl_pnlS":[6.65,5.45,11.41,0.0],"tb_strip":6.3},"slice":{"barRing":{"bx0":8.3,"bx1":267.2,"by0":9.3,"by1":52.5,"cut":[136,140],"h":61,"hole":[19,20,256,40],"k":0.4902,"m":"bar","p":"ui2","parts":{"L":["sl_barRing_L",136,61],"M":["sl_barRing_M",4,61],"R":["sl_barRing_R",136,61]},"w":276},"barTrk":{"bx0":8.3,"bx1":267.2,"by0":9.3,"by1":52.5,"cut":[136,140],"h":61,"hole":[19,20,256,40],"k":0.4902,"m":"bar","p":"ui2","parts":{"L":["sl_barTrk_L",136,61],"M":["sl_barTrk_M",4,61],"R":["sl_barTrk_R",136,61]},"w":276},"btnGreen":{"bx0":9.6,"bx1":346.1,"by0":9.6,"by1":146.3,"cut":[126,244],"h":162,"k":0.6867,"m":"s3","p":"ui2","parts":{"L":["sl_btnGreen_L",126,162],"M":["sl_btnGreen_M",4,162],"R":["sl_btnGreen_R",111,162]},"w":355},"btnGreenBig":{"bx0":9.3,"bx1":581.7,"by0":9.9,"by1":153.8,"cut":[150,197,438],"h":167,"k":0.6176,"m":"t3","p":"ui2","parts":{"L":["sl_btnGreenBig_L",150,167],"R":["sl_btnGreenBig_R",153,167],"T":["sl_btnGreenBig_T",47,167]},"w":591},"btnGrey":{"bx0":9.1,"bx1":343.9,"by0":10.5,"by1":125.9,"cut":[107,263],"h":140,"k":0.7032,"m":"s3","p":"ui2","parts":{"L":["sl_btnGrey_L",107,140],"M":["sl_btnGrey_M",4,140],"R":["sl_btnGrey_R",90,140]},"w":353},"btnOrange":{"bx0":9.8,"bx1":343.2,"by0":9.8,"by1":124.9,"cut":[96,268],"h":140,"k":0.6976,"m":"s3","p":"ui2","parts":{"L":["sl_btnOrange_L",96,140],"M":["sl_btnOrange_M",4,140],"R":["sl_btnOrange_R",85,140]},"w":353},"btnPink":{"bx0":9.8,"bx1":337.2,"by0":9.8,"by1":125.0,"cut":[98,258],"h":140,"k":0.6982,"m":"s3","p":"ui2","parts":{"L":["sl_btnPink_L",98,140],"M":["sl_btnPink_M",4,140],"R":["sl_btnPink_R",89,140]},"w":347},"btnYellow":{"bx0":8.9,"bx1":342.4,"by0":10.9,"by1":147.6,"cut":[100,259],"h":163,"k":0.6835,"m":"s3","p":"ui2","parts":{"L":["sl_btnYellow_L",100,163],"M":["sl_btnYellow_M",4,163],"R":["sl_btnYellow_R",93,163]},"w":352},"btnYellowBig":{"bx0":9.4,"bx1":589.6,"by0":10.0,"by1":154.1,"cut":[150,198,436],"h":168,"k":0.6266,"m":"t3","p":"ui2","parts":{"L":["sl_btnYellowBig_L",150,168],"R":["sl_btnYellowBig_R",163,168],"T":["sl_btnYellowBig_T",48,168]},"w":599},"cardCommon":{"bx0":10.1,"bx1":191.9,"by0":9.3,"by1":277.5,"cut":[84,122,122,88,129,211],"h":287,"k":0.7189,"m":"t9","p":"ui2","parts":{"B":["sl_cardCommon_B",38,76],"BL":["sl_cardCommon_BL",84,76],"BR":["sl_cardCommon_BR",80,76],"C":["sl_cardCommon_C",38,41],"L":["sl_cardCommon_L",84,41],"R":["sl_cardCommon_R",80,41],"T":["sl_cardCommon_T",38,88],"TL":["sl_cardCommon_TL",84,88],"TR":["sl_cardCommon_TR",80,88]},"w":202},"cardEpic":{"bx0":10.1,"bx1":196.9,"by0":10.1,"by1":279.6,"cut":[83,124,124,89,131,198],"h":290,"k":0.7188,"m":"t9","p":"ui2","parts":{"B":["sl_cardEpic_B",41,92],"BL":["sl_cardEpic_BL",83,92],"BR":["sl_cardEpic_BR",83,92],"C":["sl_cardEpic_C",41,42],"L":["sl_cardEpic_L",83,42],"R":["sl_cardEpic_R",83,42],"T":["sl_cardEpic_T",41,89],"TL":["sl_cardEpic_TL",83,89],"TR":["sl_cardEpic_TR",83,89]},"w":207},"cardLegendary":{"bx0":10.1,"bx1":195.5,"by0":10.1,"by1":280.6,"cut":[82,123,123,89,131,197],"h":291,"k":0.7213,"m":"t9","p":"ui2","parts":{"B":["sl_cardLegendary_B",41,94],"BL":["sl_cardLegendary_BL",82,94],"BR":["sl_cardLegendary_BR",84,94],"C":["sl_cardLegendary_C",41,42],"L":["sl_cardLegendary_L",82,42],"R":["sl_cardLegendary_R",84,42],"T":["sl_cardLegendary_T",41,89],"TL":["sl_cardLegendary_TL",82,89],"TR":["sl_cardLegendary_TR",84,89]},"w":207},"cardRare":{"bx0":10.1,"bx1":195.5,"by0":10.1,"by1":279.6,"cut":[82,122,122,89,131,194],"h":290,"k":0.7188,"m":"t9","p":"ui2","parts":{"B":["sl_cardRare_B",40,96],"BL":["sl_cardRare_BL",82,96],"BR":["sl_cardRare_BR",85,96],"C":["sl_cardRare_C",40,42],"L":["sl_cardRare_L",82,42],"R":["sl_cardRare_R",85,42],"T":["sl_cardRare_T",40,89],"TL":["sl_cardRare_TL",82,89],"TR":["sl_cardRare_TR",85,89]},"w":207},"cardStarter":{"bx0":7.5,"bx1":175.5,"by0":7.5,"by1":250.6,"cut":[66,105,105,71,109,169],"h":258,"k":0.2877,"m":"t9","p":"ui2","parts":{"B":["sl_cardStarter_B",39,89],"BL":["sl_cardStarter_BL",66,89],"BR":["sl_cardStarter_BR",78,89],"C":["sl_cardStarter_C",39,38],"L":["sl_cardStarter_L",66,38],"R":["sl_cardStarter_R",78,38],"T":["sl_cardStarter_T",39,71],"TL":["sl_cardStarter_TL",66,71],"TR":["sl_cardStarter_TR",78,71]},"w":183},"fillCyan":{"bx0":7.9,"bx1":257.7,"by0":7.9,"by1":33.1,"h":41,"k":0.3593,"m":"fill","p":"ui2","parts":{"F":["sl_fillCyan_F",266,41]},"w":266},"fillGreen":{"bx0":8.4,"bx1":258.0,"by0":8.0,"by1":33.3,"h":41,"k":0.3655,"m":"fill","p":"ui2","parts":{"F":["sl_fillGreen_F",266,41]},"w":266},"fillPink":{"bx0":8.1,"bx1":268.9,"by0":8.4,"by1":33.7,"h":42,"k":0.366,"m":"fill","p":"ui2","parts":{"F":["sl_fillPink_F",277,42]},"w":277},"headBlue":{"bx0":9.5,"bx1":142.1,"by0":10.1,"by1":74.9,"cut":[30,34,115,119],"h":84,"k":0.5945,"m":"s5","p":"ui2","parts":{"C":["sl_headBlue_C",81,84],"L":["sl_headBlue_L",30,84],"M1":["sl_headBlue_M1",4,84],"M2":["sl_headBlue_M2",4,84],"R":["sl_headBlue_R",32,84]},"w":151},"headGold":{"bx0":8.9,"bx1":139.3,"by0":10.1,"by1":75.0,"cut":[29,33,114,118],"h":84,"k":0.5952,"m":"s5","p":"ui2","parts":{"C":["sl_headGold_C",81,84],"L":["sl_headGold_L",29,84],"M1":["sl_headGold_M1",4,84],"M2":["sl_headGold_M2",4,84],"R":["sl_headGold_R",32,84]},"w":150},"headGreen":{"bx0":10.7,"bx1":138.3,"by0":10.1,"by1":74.8,"cut":[30,34,113,117],"h":84,"k":0.5936,"m":"s5","p":"ui2","parts":{"C":["sl_headGreen_C",79,84],"L":["sl_headGreen_L",30,84],"M1":["sl_headGreen_M1",4,84],"M2":["sl_headGreen_M2",4,84],"R":["sl_headGreen_R",32,84]},"w":149},"headPurple":{"bx0":9.4,"bx1":139.6,"by0":9.4,"by1":74.2,"cut":[30,34,114,118],"h":84,"k":0.5889,"m":"s5","p":"ui2","parts":{"C":["sl_headPurple_C",80,84],"L":["sl_headPurple_L",30,84],"M1":["sl_headPurple_M1",4,84],"M2":["sl_headPurple_M2",4,84],"R":["sl_headPurple_R",31,84]},"w":149},"headRed":{"bx0":9.5,"bx1":144.5,"by0":9.5,"by1":74.3,"cut":[32,36,117,121],"h":84,"k":0.5946,"m":"s5","p":"ui2","parts":{"C":["sl_headRed_C",81,84],"L":["sl_headRed_L",32,84],"M1":["sl_headRed_M1",4,84],"M2":["sl_headRed_M2",4,84],"R":["sl_headRed_R",33,84]},"w":154},"offer":{"bx0":9.9,"bx1":215.1,"by0":11.3,"by1":245.5,"cut":[56,103,161,70,117,166],"h":256,"k":0.7053,"m":"t9","p":"ui2","parts":{"B":["sl_offer_B",47,90],"BL":["sl_offer_BL",56,90],"BR":["sl_offer_BR",64,90],"C":["sl_offer_C",47,47],"L":["sl_offer_L",56,47],"R":["sl_offer_R",64,47],"T":["sl_offer_T",47,70],"TL":["sl_offer_TL",56,70],"TR":["sl_offer_TR",64,70]},"w":225},"pillCream":{"bx0":8.2,"bx1":242.3,"by0":9.2,"by1":70.3,"cut":[64,207],"h":80,"k":0.5133,"m":"s3","p":"ui2","parts":{"L":["sl_pillCream_L",64,80],"M":["sl_pillCream_M",4,80],"R":["sl_pillCream_R",44,80]},"w":251},"pillDark":{"bx0":8.8,"bx1":149.7,"by0":8.8,"by1":66.5,"cut":[58,117],"h":75,"k":0.5197,"m":"s3","p":"ui2","parts":{"L":["sl_pillDark_L",58,75],"M":["sl_pillDark_M",4,75],"R":["sl_pillDark_R",41,75]},"w":158},"pillRed":{"bx0":9.2,"bx1":104.8,"by0":9.2,"by1":59.6,"cut":[46,73],"h":68,"k":0.5729,"m":"s3","p":"ui2","parts":{"L":["sl_pillRed_L",46,68],"M":["sl_pillRed_M",4,68],"R":["sl_pillRed_R",41,68]},"w":114},"plate":{"bx0":9.5,"bx1":284.5,"by0":9.5,"by1":88.9,"cut":[112,178],"h":98,"k":0.5963,"m":"s3","p":"ui2","parts":{"L":["sl_plate_L",112,98],"M":["sl_plate_M",4,98],"R":["sl_plate_R",116,98]},"w":294},"pnl":{"bx0":11.2,"bx1":539.6,"by0":10.4,"by1":256.0,"cut":[78,147,426,92,151,151],"h":266,"k":0.8648,"m":"t9","p":"ui2","parts":{"B":["sl_pnl_B",69,115],"BL":["sl_pnl_BL",78,115],"BR":["sl_pnl_BR",124,115],"C":["sl_pnl_C",69,59],"L":["sl_pnl_L",78,59],"R":["sl_pnl_R",124,59],"T":["sl_pnl_T",69,92],"TL":["sl_pnl_TL",78,92],"TR":["sl_pnl_TR",124,92]},"w":550},"pnlCream":{"bx0":10.8,"bx1":722.2,"by0":10.8,"by1":398.0,"cut":[151,259,548,118,189,296],"h":409,"k":0.9005,"m":"t9","p":"ui2","parts":{"B":["sl_pnlCream_B",108,113],"BL":["sl_pnlCream_BL",151,113],"BR":["sl_pnlCream_BR",185,113],"C":["sl_pnlCream_C",108,71],"L":["sl_pnlCream_L",151,71],"R":["sl_pnlCream_R",185,71],"T":["sl_pnlCream_T",108,118],"TL":["sl_pnlCream_TL",151,118],"TR":["sl_pnlCream_TR",185,118]},"w":733},"pnlS":{"bx0":10.6,"bx1":236.4,"by0":10.6,"by1":197.6,"cut":[66,114,170,74,120,120],"h":207,"k":0.7057,"m":"t9","p":"ui2","parts":{"B":["sl_pnlS_B",48,87],"BL":["sl_pnlS_BL",66,87],"BR":["sl_pnlS_BR",77,87],"C":["sl_pnlS_C",48,46],"L":["sl_pnlS_L",66,46],"R":["sl_pnlS_R",77,46],"T":["sl_pnlS_T",48,74],"TL":["sl_pnlS_TL",66,74],"TR":["sl_pnlS_TR",77,74]},"w":247},"rhCommon":{"bx0":9.9,"bx1":156.6,"by0":8.4,"by1":73.1,"cut":[37,41,124,128],"h":82,"k":0.494,"m":"s5","p":"ui2","parts":{"C":["sl_rhCommon_C",83,82],"L":["sl_rhCommon_L",37,82],"M1":["sl_rhCommon_M1",4,82],"M2":["sl_rhCommon_M2",4,82],"R":["sl_rhCommon_R",37,82]},"w":165},"rhEpic":{"bx0":9.4,"bx1":157.1,"by0":8.9,"by1":73.8,"cut":[36,40,126,130],"h":83,"k":0.4955,"m":"s5","p":"ui2","parts":{"C":["sl_rhEpic_C",86,83],"L":["sl_rhEpic_L",36,83],"M1":["sl_rhEpic_M1",4,83],"M2":["sl_rhEpic_M2",4,83],"R":["sl_rhEpic_R",36,83]},"w":166},"rhLegendary":{"bx0":9.4,"bx1":158.1,"by0":9.4,"by1":74.1,"cut":[37,41,131,135],"h":83,"k":0.4941,"m":"s5","p":"ui2","parts":{"C":["sl_rhLegendary_C",90,83],"L":["sl_rhLegendary_L",37,83],"M1":["sl_rhLegendary_M1",4,83],"M2":["sl_rhLegendary_M2",4,83],"R":["sl_rhLegendary_R",32,83]},"w":167},"rhRare":{"bx0":9.4,"bx1":156.1,"by0":8.9,"by1":73.6,"cut":[36,40,125,129],"h":83,"k":0.494,"m":"s5","p":"ui2","parts":{"C":["sl_rhRare_C",85,83],"L":["sl_rhRare_L",36,83],"M1":["sl_rhRare_M1",4,83],"M2":["sl_rhRare_M2",4,83],"R":["sl_rhRare_R",36,83]},"w":165},"rhStarter":{"bx0":8.9,"bx1":157.1,"by0":8.4,"by1":73.1,"cut":[37,41,125,129],"h":82,"k":0.494,"m":"s5","p":"ui2","parts":{"C":["sl_rhStarter_C",84,82],"L":["sl_rhStarter_L",37,82],"M1":["sl_rhStarter_M1",4,82],"M2":["sl_rhStarter_M2",4,82],"R":["sl_rhStarter_R",37,82]},"w":166},"rowCream":{"bx0":7.0,"bx1":499.0,"by0":7.0,"by1":100.0,"cut":[63,446],"h":107,"k":1.0,"m":"s3","p":"ui2","parts":{"L":["sl_rowCream_L",63,107],"M":["sl_rowCream_M",4,107],"R":["sl_rowCream_R",60,107]},"w":506},"rowYellow":{"bx0":11.4,"bx1":477.6,"by0":11.4,"by1":105.0,"cut":[75,424],"h":116,"k":0.9458,"m":"s3","p":"ui2","parts":{"L":["sl_rowYellow_L",75,116],"M":["sl_rowYellow_M",4,116],"R":["sl_rowYellow_R",65,116]},"w":489},"rpCommon":{"bx0":9.0,"bx1":119.7,"by0":7.9,"by1":61.9,"cut":[50,92],"h":70,"k":0.3754,"m":"s3","p":"ui2","parts":{"L":["sl_rpCommon_L",50,70],"M":["sl_rpCommon_M",4,70],"R":["sl_rpCommon_R",36,70]},"w":128},"rpEpic":{"bx0":8.2,"bx1":119.1,"by0":7.9,"by1":61.8,"cut":[49,91],"h":70,"k":0.3746,"m":"s3","p":"ui2","parts":{"L":["sl_rpEpic_L",49,70],"M":["sl_rpEpic_M",4,70],"R":["sl_rpEpic_R",36,70]},"w":127},"rpLegendary":{"bx0":8.2,"bx1":110.2,"by0":11.3,"by1":65.5,"cut":[45,83],"h":73,"k":0.341,"m":"s3","p":"ui2","parts":{"L":["sl_rpLegendary_L",45,73],"M":["sl_rpLegendary_M",4,73],"R":["sl_rpLegendary_R",35,73]},"w":118},"rpRare":{"bx0":8.2,"bx1":118.1,"by0":7.9,"by1":61.7,"cut":[49,91],"h":70,"k":0.3739,"m":"s3","p":"ui2","parts":{"L":["sl_rpRare_L",49,70],"M":["sl_rpRare_M",4,70],"R":["sl_rpRare_R",35,70]},"w":126},"rpStarter":{"bx0":7.9,"bx1":119.1,"by0":7.9,"by1":61.8,"cut":[49,85],"h":70,"k":0.3746,"m":"s3","p":"ui2","parts":{"L":["sl_rpStarter_L",49,70],"M":["sl_rpStarter_M",4,70],"R":["sl_rpStarter_R",42,70]},"w":127},"tabOff":{"bx0":9.2,"bx1":229.8,"by0":9.2,"by1":81.3,"cut":[73,193],"h":90,"k":0.6113,"m":"s3","p":"ui2","parts":{"L":["sl_tabOff_L",73,90],"M":["sl_tabOff_M",4,90],"R":["sl_tabOff_R",46,90]},"w":239},"tabOn":{"bx0":9.2,"bx1":238.8,"by0":9.2,"by1":81.2,"cut":[87,177],"h":90,"k":0.6108,"m":"s3","p":"ui2","parts":{"L":["sl_tabOn_L",87,90],"M":["sl_tabOn_M",4,90],"R":["sl_tabOn_R",71,90]},"w":248}}}; /*END-GEN-KIT*/

    var PXU = GEN.pxu || 1.8;

    /** Neo [ax, ay] của khung nhân vật (chân = đáy thân; khung xoay / bay = giữa thân). */
    function anchor(f) { return (GEN.hero && GEN.hero[f]) || [0.5, 0]; }
    function piece(f) { return (GEN.piece && GEN.piece[f]) || null; }

    // nhân vật "Gummy": khung chạy cao 111 đv (mockup 139 px / 627 màn, đo khớp mẫu m_run2 / m_run6), chân ở mặt đường;
    // khung kit đã thu theo pixel thật -> k = 1 / PXU
    var HERO = {
        k: 1 / PXU,
        run: { f: seq('m_run', 8), fps: 16 },             // fps ở tốc gốc, nhanh hơn thì tăng theo tốc (gốc: 16 hình/s, 2 bước / 4 khung = 8 bước/s; 8 khung ta = 4 bước)
        takeoff: 'm_takeoff', rise: 'm_rise', apex: 'm_apex', fall: 'm_fall', land: 'm_land', recover: 'm_recover',
        spin: { f: seq('m_spin', 6), fps: 22 },           // nhảy đôi: cuộn tròn xoay 1 vòng + duỗi ra
        slideIn: 'm_slidein', slide: { f: ['m_slide1', 'm_slide2'], fps: 10 }, getup: 'm_getup',
        hit: { f: seq('m_hit', 3), fps: 12 },
        down: { f: seq('m_down', 4), fps: 8 },             // ngã (hết năng lượng)
        revive: { f: ['m_revive1', 'm_revive2'], fps: 5 },
        dash: { f: seq('m_dash', 3), fps: 14 },
        giant: 'm_giant',
        happy: { f: ['m_happy1', 'm_happy2'], fps: 6 },
        fly: { f: seq('m_fly', 4), fps: 10 },             // FEVER: bay lên
        dive: { f: ['m_dive1', 'm_dive2'], fps: 8 },      // FEVER: rơi xuống
    };

    // hộp va chạm (đv): nhân vật [rộng, cao đứng, cao trượt]; chướng ngại [rộng, cao(, khoảng hở dưới vật treo)]
    var BOX = {
        hero: [46, 84, 56],
        r: [64, 40], b: [64, 40], T: [76, 160], H: [52, 2000, 74],
        item: { c: 16, p: 17, B: 24, o: 16, h: 22, M: 24, G: 24, D: 24, L: 22 }
    };

    /** ay cho mảnh đặt ĐÁY HÌNH (by1) lên mặt đỡ. */
    function bottomAy(f) {
        var g = piece(f);
        return g ? (g.h - g.by1) / g.h : 0;
    }

    // đường băng bánh quế (tờ g5b; pack_art cắt theo tâm cột thép + bớt dải giữa cho đúng nhịp cột mockup 129 đv), bục nổi
    // 3 mảnh, sông sô-cô-la trong hố, cột kẹo + móc treo. Khung đã ở pixel thật: tỉ lệ k = 1 / PXU. surf = hàng px mặt đứng.
    var GROUND = {
        k: 1 / PXU,
        capL: 'gd_capL', tile: 'gd_tile', capR: 'gd_capR',
        pfL: 'pf_L', pfM: 'pf_M', pfR: 'pf_R',
        river: 'river_t', riverY: -12,          // mặt sông thấp hơn mặt đường 12 đv (mockup 444 / 434 px)
        pole: 'pole_t', hook: 'hk_hook',
        signBefore: 70                            // biển "!" đứng trước mép hố (đv)
    };

    var A = {
        // ---- vật phẩm (tờ g4): kẹo dẻo 5 màu (it.c0..4), kẹo vàng, kẹo mút cầu vồng, xu, tim, quyền năng, chữ F-E-V-E-R
        //      cỡ theo mockup bàn chơi (x 0,7974): kẹo 19, xu 35, kẹo mút 64, chai soda 62
        'it.c0': { p: 'game', f: 'jd_r', h: 19 }, 'it.c1': { p: 'game', f: 'jd_y', h: 19 }, 'it.c2': { p: 'game', f: 'jd_g', h: 19 },
        'it.c3': { p: 'game', f: 'jd_b', h: 19 }, 'it.c4': { p: 'game', f: 'jd_p', h: 19 },
        'it.p': { p: 'game', f: 'jd_gold', h: 26 },
        'it.B': { p: 'game', f: 'lolli', h: 64 },
        'it.o': { p: 'game', f: 'coin', h: 35 },
        'it.h': { p: 'game', f: 'it_heart', h: 44 },
        'it.M': { p: 'game', f: 'pw_magnet', h: 52 },
        'it.G': { p: 'game', f: 'pw_grow', h: 52 },
        'it.D': { p: 'game', f: 'pw_rocket', h: 62 },
        'it.L0': { p: 'game', f: 'lt_0', h: 40 }, 'it.L1': { p: 'game', f: 'lt_1', h: 40 }, 'it.L2': { p: 'game', f: 'lt_2', h: 40 },
        'it.L3': { p: 'game', f: 'lt_3', h: 40 }, 'it.L4': { p: 'game', f: 'lt_4', h: 40 },
        // ---- hiệu ứng (atlas có sẵn)
        'fx.glow': { p: 'game', f: 'fx_glow', h: 86 },
        'fx.star': { p: 'game', f: 'fx_star', h: 40 },
        'fx.flash': { p: 'game', f: 'fx_flash', h: 120 },
        'fx.glitter': { p: 'game', f: 'fx_glitter', h: 120 },
        'fx.rays': { p: 'game', f: 'fx_rays', h: 240 },
        'fx.twinkle': { p: 'game', f: 'fx_twinkle', h: 26 },
        // ---- đường băng + chướng ngại (tờ g5b): đậu dẻo 'r' (mockup 84 x 40), thùng gấu 'b', chồng donut 'T', móc kẹo 'H'
        'gd.capL': { p: 'ground', f: 'gd_capL', h: 126 }, 'gd.tile': { p: 'ground', f: 'gd_tile', h: 126 },
        'gd.capR': { p: 'ground', f: 'gd_capR', h: 126 },
        'pf.L': { p: 'ground', f: 'pf_L', h: 56 }, 'pf.M': { p: 'ground', f: 'pf_M', h: 56 }, 'pf.R': { p: 'ground', f: 'pf_R', h: 56 },
        'gd.river': { p: 'ground', f: 'river_t', h: 172 },
        'ob.pole': { p: 'ground', f: 'pole_t', w: 25 },
        'ob.H': { p: 'ground', f: 'hk_hook', h: 124 },
        'ob.r': { p: 'ground', f: 'ob_beans', h: 40 },
        'ob.b': { p: 'ground', f: 'ob_crate', h: 46 },
        'ob.T': { p: 'ground', f: 'ob_donut', h: 158 },
        'dc.sign': { p: 'ground', f: 'dc_sign', h: 52 },
        // ---- cảnh giữa nhà máy (tờ g7, thị sai 0,5), đứng sau đường băng: cỡ theo mockup
        'pr.choc': { p: 'props', f: 'pr_choc', h: 133 }, 'pr.bottles': { p: 'props', f: 'pr_bottles', h: 106 },
        'pr.pipes': { p: 'props', f: 'pr_pipes', h: 124 }, 'pr.belt': { p: 'props', f: 'pr_belt', w: 184 },
        'pr.jar': { p: 'props', f: 'pr_jar', h: 100 },
        // ---- sảnh: thanh trên (tờ g9) — cỡ theo mockup sảnh (x 0,7485)
        'ui.tb': { p: 'ui', f: 'tb_strip', h: 53 },
        'ui.badge': { p: 'ui', f: 'lv_badge', w: 54.3 },
        'ui.xpTrack': { p: 'ui', f: 'xp_track', w: 125 }, 'ui.xpFill': { p: 'ui', f: 'xp_fill', w: 125 },
        'ui.xpFrame': { p: 'ui', f: 'xp_frame', w: 139.2 },
        'ui.livesL': { p: 'ui', f: 'pill_lives_L', h: 32.9 }, 'ui.livesM': { p: 'ui', f: 'pill_lives_M', h: 32.9 },
        'ui.livesR': { p: 'ui', f: 'pill_lives_R', h: 32.9 },
        'ui.lifeOn': { p: 'ui', f: 'ic_lifeOn', h: 16 }, 'ui.lifeOff': { p: 'ui', f: 'ic_lifeOff', h: 16 },
        'ui.curL': { p: 'ui', f: 'xp_track_L', h: 37.4 }, 'ui.curM': { p: 'ui', f: 'xp_track_M', h: 37.4 },
        'ui.curR': { p: 'ui', f: 'xp_track_R', h: 37.4 },
        'ui.plus': { p: 'ui', f: 'b_plus', w: 28.6 },
        'ui.coin': { p: 'ui', f: 'ic_coin', w: 32.3 },
        'ui.gem': { p: 'ui', f: 'ic_gem', w: 34 },
        'ui.mail': { p: 'ui', f: 'b_mail', w: 45.7 }, 'ui.gear': { p: 'ui', f: 'b_gear', w: 45.7 }, 'ui.back': { p: 'ui', f: 'b_back', w: 45.7 },
        'ui.logo': { p: 'ui', f: 'logo', w: 218.7 },
        // ---- sảnh: bảng xếp hạng + bục + biển tên (tờ g10, bục: tờ g14)
        'ui.rank': { p: 'ui', f: 'rank_panel', w: 280 },
        'ui.tabOn': { p: 'ui', f: 'tab_on', w: 86 }, 'ui.tabOff': { p: 'ui', f: 'tab_off', w: 81 },
        'ui.lock': { p: 'ui', f: 'ic_lock', h: 17 },
        'ui.timePill': { p: 'ui', f: 'time_pill', w: 148.8 },
        'ui.rowOff': { p: 'ui', f: 'row_off', w: 259.4 }, 'ui.rowOn': { p: 'ui', f: 'row_on', w: 259.4 },
        'ui.rk1': { p: 'ui', f: 'rk_1', w: 27.1 }, 'ui.rk2': { p: 'ui', f: 'rk_2', w: 27.1 }, 'ui.rk3': { p: 'ui', f: 'rk_3', w: 27.1 },
        'ui.av_mia': { p: 'ui', f: 'av_mia', w: 39.5 }, 'ui.av_max': { p: 'ui', f: 'av_max', w: 39.5 },
        'ui.av_you': { p: 'ui', f: 'av_you', w: 39.5 }, 'ui.av_leo': { p: 'ui', f: 'av_leo', w: 39.5 },
        'ui.av_amy': { p: 'ui', f: 'av_amy', w: 39.5 },
        'ui.stage': { p: 'ui', f: 'stage2', w: 279.8 },
        'ui.plate': { p: 'ui', f: 'name_plate', w: 161.3 },
        // ---- sảnh: 5 nút menu + PLAY (tờ g11)
        'ui.mnHeroes': { p: 'ui', f: 'mn_heroes', w: 87.5 }, 'ui.mnPets': { p: 'ui', f: 'mn_pets', w: 87.5 },
        'ui.mnTreasures': { p: 'ui', f: 'mn_treasures', w: 87.5 }, 'ui.mnShop': { p: 'ui', f: 'mn_shop', w: 87.5 },
        'ui.mnMissions': { p: 'ui', f: 'mn_missions', w: 87.5 },
        'ui.play': { p: 'ui', f: 'b_play', w: 221 },
        // ---- HUD bàn chơi (tờ g12; khung điểm + ô đếm kẹo: tờ g14) — cỡ theo mockup bàn chơi (x 0,7974)
        'hud.heart': { p: 'hud', f: 'ic_heart', w: 52.9 },
        'hud.enTrack': { p: 'hud', f: 'en_track', w: 177 }, 'hud.enFill': { p: 'hud', f: 'en_fill', w: 177 },
        'hud.enFrame': { p: 'hud', f: 'en_frame', w: 194.4 },
        'hud.fvOff0': { p: 'hud', f: 'fv_off0', w: 36.4 }, 'hud.fvOff1': { p: 'hud', f: 'fv_off1', w: 36.4 },
        'hud.fvOff2': { p: 'hud', f: 'fv_off2', w: 36.4 }, 'hud.fvOff3': { p: 'hud', f: 'fv_off3', w: 36.4 },
        'hud.fvOff4': { p: 'hud', f: 'fv_off4', w: 36.4 },
        'hud.fvOn0': { p: 'hud', f: 'fv_on0', w: 36.4 }, 'hud.fvOn1': { p: 'hud', f: 'fv_on1', w: 36.4 },
        'hud.fvOn2': { p: 'hud', f: 'fv_on2', w: 36.4 }, 'hud.fvOn3': { p: 'hud', f: 'fv_on3', w: 36.4 },
        'hud.fvOn4': { p: 'hud', f: 'fv_on4', w: 36.4 },
        'hud.score': { p: 'hud', f: 'sc_frame2', w: 207.6 },
        'hud.pillJelly': { p: 'hud', f: 'pill_jelly2', w: 104.7 }, 'hud.jelly': { p: 'hud', f: 'ic_jelly', w: 19.9 },
        'hud.cpL': { p: 'hud', f: 'pill_coin_L', h: 35.1 }, 'hud.cpM': { p: 'hud', f: 'pill_coin_M', h: 35.1 },
        'hud.cpR': { p: 'hud', f: 'pill_coin_R', h: 35.1 },
        'hud.coin': { p: 'ui', f: 'ic_coin', w: 32.7 },
        'hud.pause': { p: 'hud', f: 'b_pause', w: 56 },
        'hud.jump': { p: 'hud', f: 'b_jump', w: 112.5 }, 'hud.slide': { p: 'hud', f: 'b_slide', w: 112.5 },
        // ---- popup (tờ g13): biểu tượng trên nút, tem COMING SOON, thẻ bộ sưu tập (khung / ruy băng / nút viên g13 bỏ ở pha B:
        //      popup theo mockup g8 dựng bằng bộ mảnh S — SDUi.Pop)
        'ic.play': { p: 'ui', f: 'ic_play', h: 32 }, 'ic.retry': { p: 'ui', f: 'ic_retry', h: 32 },
        'ic.home': { p: 'ui', f: 'ic_home', h: 32 },
        'ic.sound': { p: 'ui', f: 'ic_sound', h: 28 }, 'ic.music': { p: 'ui', f: 'ic_music', h: 28 },
        'pop.soon': { p: 'ui', f: 'tag_soon', w: 170 },          // (02/12: pop.cardOn / pop.cardOff bỏ — không màn nào dùng)
        // ================= PHA B — kit2 / kit3 (bảng khoá -> mô tả: runner-work/phaseB/U/keys.md). Cỡ = cỡ LỚN NHẤT dự kiến
        // (đo mockup mock2/g1..g8); cần to hơn thì sửa số ở đây rồi chạy lại tools/sd/pack_art.py (atlas chỉ THU, không phóng).
        // ---- k_plates: tấm tiêu đề (vương miện / sao, giữ tỉ lệ), viên cấp sọc, phủ khoá thẻ, dấu tích, nút X, icon video
        'k2.plate.crown': { p: 'ui2', f: 'k2_plate_crown', w: 300 }, 'k2.plate.star': { p: 'ui2', f: 'k2_plate_star', w: 240 },
        'k2.pill.level': { p: 'ui2', f: 'k2_pill_level', h: 30 },
        'k2.card.lock': { p: 'ui2', f: 'k2_card_lock', h: 180 },
        'k2.ic.check': { p: 'ui2', f: 'k2_ic_check', h: 40 },
        'k2.btn.close': { p: 'ui2', f: 'k2_b_close', w: 48 },
        'k2.ic.video': { p: 'ui2', f: 'k2_ic_video', h: 40 },
        // ---- k_buttons: nút tròn xanh, nút vuông vàng, nút tròn + (nút viên: bộ mảnh S.btn*)
        'k2.btn.round': { p: 'ui2', f: 'k2_b_round', w: 72 }, 'k2.btn.square': { p: 'ui2', f: 'k2_b_square', w: 72 },
        'k2.btn.plus': { p: 'ui2', f: 'k2_b_plus', w: 44 },
        // ---- k_panels: bục sọc, thẻ ngày (thường / đã nhận / hôm nay / ngày 7), thẻ boost (thường / chọn), ô kho báu (trống / khoá)
        'k2.pedestal': { p: 'ui2', f: 'k2_pedestal', w: 300 },
        'k2.day.on': { p: 'ui2', f: 'k2_day_on', h: 100 }, 'k2.day.done': { p: 'ui2', f: 'k2_day_done', h: 100 },
        'k2.day.today': { p: 'ui2', f: 'k2_day_today', h: 100 }, 'k2.day.big': { p: 'ui2', f: 'k2_day_big', h: 100 },
        'k2.boost.off': { p: 'ui2', f: 'k2_boost_off', h: 110 }, 'k2.boost.on': { p: 'ui2', f: 'k2_boost_on', h: 110 },
        'k2.slot': { p: 'ui2', f: 'k2_slot', w: 100 },          // (02/12: ô khoá = k4.tre.lock — k2.slot.lock bỏ)
        // ---- k_rarity: viên ngọc độ hiếm (khởi đầu TEAL / thường XÁM / hiếm LAM / sử thi TÍM / huyền thoại VÀNG)
        'k2.rar.gem.starter': { p: 'ui2', f: 'k2_rg_teal', h: 36 }, 'k2.rar.gem.common': { p: 'ui2', f: 'k2_rg_grey', h: 36 },
        'k2.rar.gem.rare': { p: 'ui2', f: 'k2_rg_blue', h: 36 }, 'k2.rar.gem.epic': { p: 'ui2', f: 'k2_rg_purple', h: 36 },
        'k2.rar.gem.legendary': { p: 'ui2', f: 'k2_rg_gold', h: 36 },
        // ---- k_icons (trang items): boost / nhiệm vụ / thưởng / chỉ số / lặt vặt
        'k2.ic.rocket': { p: 'items', f: 'k2_ic_rocket', h: 66 }, 'k2.ic.heartBolt': { p: 'items', f: 'k2_ic_heartBolt', h: 66 },
        'k2.ic.magnet': { p: 'items', f: 'k2_ic_magnet', h: 66 }, 'k2.ic.giftQ': { p: 'items', f: 'k2_ic_giftQ', h: 66 },
        'k2.ic.drop': { p: 'items', f: 'k2_ic_drop', h: 44 }, 'k2.ic.shoe': { p: 'items', f: 'k2_ic_shoe', h: 44 },
        'k2.ic.jump2': { p: 'items', f: 'k2_ic_jump2', h: 44 }, 'k2.ic.bee': { p: 'items', f: 'k2_ic_bee', h: 44 },
        'k2.ic.bear': { p: 'items', f: 'k2_ic_bear', h: 44 }, 'k2.ic.watch': { p: 'items', f: 'k2_ic_watch', h: 44 },
        'k2.ic.coins': { p: 'items', f: 'k2_ic_coins', h: 66 }, 'k2.ic.coinPile': { p: 'items', f: 'k2_ic_coinPile', h: 66 },
        'k2.ic.gem': { p: 'items', f: 'k2_ic_gem', h: 66 }, 'k2.ic.gems': { p: 'items', f: 'k2_ic_gems', h: 66 },
        'k2.ic.gemBag': { p: 'items', f: 'k2_ic_gemBag', h: 66 }, 'k2.ic.gift': { p: 'items', f: 'k2_ic_gift', h: 66 },
        'k2.ic.chestWood': { p: 'items', f: 'k2_ic_chestWood', h: 66 }, 'k2.ic.chestSilver': { p: 'items', f: 'k2_ic_chestSilver', h: 66 },
        'k2.ic.chestGold': { p: 'items', f: 'k2_ic_chestGold', h: 66 }, 'k2.ic.chestQ': { p: 'items', f: 'k2_ic_chestQ', h: 66 },
        'k2.ic.star': { p: 'items', f: 'k2_ic_star', h: 30 }, 'k2.ic.bolt': { p: 'items', f: 'k2_ic_bolt', h: 30 },
        'k2.ic.wing': { p: 'items', f: 'k2_ic_wing', h: 30 },
        'k2.ic.heartClock': { p: 'items', f: 'k2_ic_heartClock', h: 96 }, 'k2.ic.heart': { p: 'items', f: 'k2_ic_heart', h: 40 },
        'k2.ic.coin': { p: 'items', f: 'k2_ic_coin', h: 44 }, 'k2.ic.lock': { p: 'items', f: 'k2_ic_lock', h: 40 },
        'k2.ic.crown': { p: 'items', f: 'k2_ic_crown', h: 40 },
        // ---- k_treasures: 16 kho báu, khoá = id SDData.TREASURES (hình kit vẽ theo danh sách khác -> gán theo nghĩa gần nhất,
        //      bảng gán + tên gợi ý: keys.md). Quầng màu độ hiếm giữ (mờ dần ở ranh hai món)
        'k2.tre.sprinkle': { p: 'items', f: 'k2_tre_sprinkle', h: 90 }, 'k2.tre.spoon': { p: 'items', f: 'k2_tre_feather', h: 90 },
        'k2.tre.mitt': { p: 'items', f: 'k2_tre_key', h: 90 }, 'k2.tre.jar': { p: 'items', f: 'k2_tre_compass', h: 90 },
        'k2.tre.whisk': { p: 'items', f: 'k2_tre_whisk', h: 90 }, 'k2.tre.bell': { p: 'items', f: 'k2_tre_bell', h: 90 },
        'k2.tre.clock': { p: 'items', f: 'k2_tre_watch', h: 90 }, 'k2.tre.piggy': { p: 'items', f: 'k2_tre_amulet', h: 90 },
        'k2.tre.cape': { p: 'items', f: 'k2_tre_shield', h: 90 }, 'k2.tre.rocket': { p: 'items', f: 'k2_tre_orb', h: 90 },
        'k2.tre.crown': { p: 'items', f: 'k2_tre_crown', h: 90 }, 'k2.tre.heart': { p: 'items', f: 'k2_tre_locket', h: 90 },
        'k2.tre.hourglass': { p: 'items', f: 'k2_tre_hourglass', h: 90 }, 'k2.tre.mushroom': { p: 'items', f: 'k2_tre_crystal', h: 90 },
        'k2.tre.star': { p: 'items', f: 'k2_tre_wand', h: 90 }, 'k2.tre.goldbag': { p: 'items', f: 'k2_tre_magnet', h: 90 },
        // ---- k_machine: máy bốc kho báu (đóng / mở), rương bí ẩn qua ngày, đống xu, hộp quà, túi ngọc (cửa hàng)
        'k2.mc.closed': { p: 'items', f: 'k2_mc_closed', h: 245 }, 'k2.mc.open': { p: 'items', f: 'k2_mc_open', h: 245 },
        'k2.mc.mystery': { p: 'items', f: 'k2_mc_mystery', h: 160 }, 'k2.mc.coins': { p: 'items', f: 'k2_mc_coins', h: 120 },
        'k2.mc.gift': { p: 'items', f: 'k2_mc_gift', h: 120 }, 'k2.mc.gemBag': { p: 'items', f: 'k2_mc_gemBag', h: 120 },
        // ================= kit4 (02/12, runner-work/kit4 — Codex vẽ mảnh còn thiếu sau pha B; cắt tools/sd/cut_kit.py tiền tố k4_)
        // icon: máy quay trắng (nút xanh CONTINUE / +1 LIFE / WATCH / FREE / CLAIM x2), cờ ca-rô (hàng quãng đường GAME OVER),
        // RESTART trắng (nút vàng PAUSED), chấm đỏ viền trắng (huy hiệu nút MISSIONS sảnh), lấp lánh 4 cánh (hai đầu tấm tiêu đề popup)
        'k4.ic.camera': { p: 'items', f: 'k4_ic_camera', h: 32 }, 'k4.ic.flag': { p: 'items', f: 'k4_ic_flag', h: 30 },
        'k4.ic.restart': { p: 'items', f: 'k4_ic_restart', h: 40 }, 'k4.ic.dot': { p: 'items', f: 'k4_ic_dot', h: 30 },
        'k4.ic.sparkle': { p: 'items', f: 'k4_ic_sparkle', h: 32 },
        // chùm 3 tia vàng trái / phải (hai bên tim đồng hồ + số đếm popup g8, hai bên tấm SHOP g4), vạch ngăn cột (hàng MISSIONS g5)
        'k4.fx.fanL': { p: 'ui2', f: 'k4_fx_fanL', h: 48 }, 'k4.fx.fanR': { p: 'ui2', f: 'k4_fx_fanR', h: 48 },
        'k4.fx.divider': { p: 'ui2', f: 'k4_fx_divider', h: 32 },
        // ô khoá kho báu (ô 3 TREASURES: ổ khoá trên, chừa chữ dưới), bục xanh trắng (thẻ NEW HERO / NEW PET cửa hàng), tấm READY có
        // chữ + tia (màn READY, mockup g6), Gummy ló sau mép khung (cạnh phải thẳng = nấp sau viền khung, MISSIONS mockup g5)
        'k4.tre.lock': { p: 'ui2', f: 'k4_tre_lock', w: 100 },
        'k4.podium': { p: 'ui2', f: 'k4_podium', w: 100 },
        'k4.plate.ready': { p: 'ui2', f: 'k4_plate_ready', w: 300 },
        'k4.gummy.peek': { p: 'ui2', f: 'k4_gummy_peek', h: 210 }
    };

    // BỘ MẢNH GHÉP (pha B): tools/sd/pack_art.py cắt mảnh kit `src` thành khung 'sl_<bộ>_<phần>' (pixel thật, hiện ở tỉ lệ
    // 1 / PXU), số đo ở GEN.slice[bộ]; SDUi dựng: m = 's3' viên kéo cột giữa | 's5' tấm có bướu (kéo hai đoạn phẳng) | 't3' viên
    // viền sọc (lặp đúng chu kỳ sọc) | 't9' khung sọc / ống màu + lòng bánh quế (4 góc, cạnh + lòng LẶP) | 'bar' rãnh + viền thanh
    // 3 lớp | 'fill' ruột thanh. h = cao nội dung (đv), bw = dày viền (đv) — cỡ lớn nhất dự kiến.
    var S = {
        // tấm tiêu đề đỏ trơn (gắn mép trên khung; SDUi.titlePlate thêm sao / vương miện hai đầu), viên kem / nâu / đỏ, tab, hàng
        plate: { p: 'ui2', m: 's3', src: 'k2_plate_red', h: 44 },
        pillCream: { p: 'ui2', m: 's3', src: 'k2_pill_cream', h: 34 },
        pillDark: { p: 'ui2', m: 's3', src: 'k2_pill_dark', h: 32 },
        pillRed: { p: 'ui2', m: 's3', src: 'k2_pill_red', h: 28 },
        tabOn: { p: 'ui2', m: 's3', src: 'k2_tab_on', h: 40 }, tabOff: { p: 'ui2', m: 's3', src: 'k2_tab_off', h: 40 },
        rowCream: { p: 'ui2', m: 's3', src: 'k2_row_cream', h: 52 }, rowYellow: { p: 'ui2', m: 's3', src: 'k2_row_yellow', h: 52 },
        // nút viên (trơn: kéo; to viền sọc: lặp sọc)
        btnYellow: { p: 'ui2', m: 's3', src: 'k2_btn_yellow', h: 76 }, btnGreen: { p: 'ui2', m: 's3', src: 'k2_btn_green', h: 76 },
        btnGrey: { p: 'ui2', m: 's3', src: 'k2_btn_grey', h: 64 }, btnPink: { p: 'ui2', m: 's3', src: 'k2_btn_pink', h: 64 },
        btnOrange: { p: 'ui2', m: 's3', src: 'k2_btn_orange', h: 64 },
        btnYellowBig: { p: 'ui2', m: 't3', src: 'k2_btn_yellow_big', h: 80 },
        btnGreenBig: { p: 'ui2', m: 't3', src: 'k2_btn_green_big', h: 80 },
        // đầu thẻ cửa hàng (5 màu) + đầu thẻ ĐỘ HIẾM + viên nhãn độ hiếm (khởi đầu teal / thường xám / hiếm lam / sử thi tím / huyền thoại vàng)
        headRed: { p: 'ui2', m: 's5', src: 'k2_head_red', h: 36 }, headBlue: { p: 'ui2', m: 's5', src: 'k2_head_blue', h: 36 },
        headPurple: { p: 'ui2', m: 's5', src: 'k2_head_purple', h: 36 }, headGold: { p: 'ui2', m: 's5', src: 'k2_head_gold', h: 36 },
        headGreen: { p: 'ui2', m: 's5', src: 'k2_head_green', h: 36 },
        rhStarter: { p: 'ui2', m: 's5', src: 'k2_rh_teal', h: 36 }, rhCommon: { p: 'ui2', m: 's5', src: 'k2_rh_grey', h: 36 },
        rhRare: { p: 'ui2', m: 's5', src: 'k2_rh_blue', h: 36 }, rhEpic: { p: 'ui2', m: 's5', src: 'k2_rh_purple', h: 36 },
        rhLegendary: { p: 'ui2', m: 's5', src: 'k2_rh_gold', h: 36 },
        rpStarter: { p: 'ui2', m: 's3', src: 'k2_rp_teal', h: 30 }, rpCommon: { p: 'ui2', m: 's3', src: 'k2_rp_grey', h: 30 },
        rpRare: { p: 'ui2', m: 's3', src: 'k2_rp_blue', h: 30 }, rpEpic: { p: 'ui2', m: 's3', src: 'k2_rp_purple', h: 30 },
        rpLegendary: { p: 'ui2', m: 's3', src: 'k2_rp_gold', h: 30 },
        // khung kem viền sọc (2 cỡ viền) + thẻ ưu đãi sọc + khung thẻ độ hiếm (ống màu) — ghép 9 mảnh LẶP, không 9-slice kéo
        pnl: { p: 'ui2', m: 't9', src: 'k2_panel_big', bw: 12 }, pnlS: { p: 'ui2', m: 't9', src: 'k2_panel_small', bw: 9 },
        offer: { p: 'ui2', m: 't9', src: 'k2_offer', bw: 9 },
        cardCommon: { p: 'ui2', m: 't9', src: 'k2_card_grey', bw: 8 }, cardRare: { p: 'ui2', m: 't9', src: 'k2_card_blue', bw: 8 },
        cardEpic: { p: 'ui2', m: 't9', src: 'k2_card_purple', bw: 8 }, cardLegendary: { p: 'ui2', m: 't9', src: 'k2_card_gold', bw: 8 },
        // kit4 (02/12): khung thẻ TEAL độ hiếm khởi đầu (Gummy / Cupcake Bee — trước tạm khung xám) + khung kem bo góc lớn (nền cửa hàng)
        cardStarter: { p: 'ui2', m: 't9', src: 'k4_card_teal', bw: 8 },
        pnlCream: { p: 'ui2', m: 't9', src: 'k4_panel_cream', bw: 9 },
        // thanh 3 lớp: rãnh (bar -> barTrk) < ruột (fill*) < viền (barRing)
        bar: { p: 'ui2', m: 'bar', src: 'k2_bar_track', h: 24 },
        fillGreen: { p: 'ui2', m: 'fill', src: 'k2_bar_green', h: 14 }, fillPink: { p: 'ui2', m: 'fill', src: 'k2_bar_pink', h: 14 },
        fillCyan: { p: 'ui2', m: 'fill', src: 'k2_bar_cyan', h: 14 }
    };

    // tiếng (res/SweetDash/sound): tên gọi -> file
    var SND = {
        jump: 's_jump', djump: 's_djump', candy: 's_candy', coin: 's_coin', big: 's_big', heart: 's_heart', hit: 's_hit',
        smash: 's_smash', power: 's_power', magnet: 's_magnet', giant: 's_giant', slide: 's_slide', fall: 's_fall',
        over: 's_over', best: 's_best', button: 's_button', popup: 's_popup', revive: 's_revive', start: 's_start',
        combo: 's_combo'
    };
    var MUSIC = ROOT + 'sound/m_run.ogg';

    function snd(name) { return SND[name] ? ROOT + 'sound/' + SND[name] + '.ogg' : null; }

    /** Số đo bộ mảnh ghép (GEN.slice) — null nếu thiếu. */
    function slice(name) { return (GEN.slice && GEN.slice[name]) || null; }

    return { ROOT: ROOT, PAGES: PAGES, FILES: FILES, FONT: FONT, PXU: PXU, HERO: HERO, BOX: BOX, A: A, S: S, slice: slice, GROUND: GROUND,
             SND: SND, MUSIC: MUSIC, snd: snd, anchor: anchor, piece: piece, bottomAy: bottomAy, GEN: GEN };
})();
