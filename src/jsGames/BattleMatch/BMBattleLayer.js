// FILE: src/jsGames/BattleMatch/BMBattleLayer.js
/**
 * BMBattleLayer — màn trận (MatchScene gốc của Battle Match 3): dựng scene từ BMLayoutData['MatchScene'], tạo BMMatch (logic)
 * và vẽ mọi sự kiện của nó theo đúng thời lượng gốc (decompiled/_global/*.c, dẫn Lớp.Hàm + RVA). Bàn cờ ở BMBattleBoard,
 * tween / toạ độ / đạn / thông báo ở BMBattleFx. BMController.startBattle: new BMBattleLayer(scene, levelIndex, opts).
 *
 * opts (đều tuỳ chọn; hook nhận (dữ liệu, layer)). BMController.startBattle lấy hook popup mặc định (onPause, onItem,
 * onEnd, giftReady, giftAd) từ BMBattlePopups.opts — hook đã truyền giữ nguyên:
 *   onPause({text}, layer)  nút pause / back cứng. MatchSceneInit.OnPauseBtnClicked 0x384614: isPause = true (chỉ dừng máy
 *                           trạng thái — tween, hạt, đếm số vẫn chạy) rồi mở TourPausePopup tầng 2 với chữ
 *                           "<size=70%>City {chapter}</size>\nArea {level}". Không có hook thì không dừng.
 *   onItem({meteor, freezer}, layer)   bấm thanh item (UseItemBar.OnItemBarClicked 0x293154 -> UseItemPopup tầng 1);
 *                           số item đang có.
 *   onEnd({win, stars, turns, canRevive, levelIndex}, layer)   hết trận (TournamentGameoverPopup). Không có hook thì về
 *                           sảnh (scene.showLobby).
 *   onEvent(e, layer)       mọi sự kiện BMMatch, gọi sau khi màn đã vẽ.
 *   onTut(e, layer)         sự kiện 'tut' của BMMatch (MatchState0_Tutorial: start / move / more / close / done), gọi sau khi
 *                           màn đã vẽ (thanh giờ đầy, mũi tên / cover của bàn, cờ 12 / 13 đã ghi BMProfile): popup tutorial
 *                           (BMBattlePopups.opts lấy BMTutorial.battle). Trận tutorial cần hook này: không ai bấm qua bước 5 / 8
 *                           thì đồng hồ (x0,05, kẹp ngưỡng 70%) không bao giờ hết lượt.
 *   giftReady(levelIndex)   rương quà: video thưởng đã tải + luật 4 phút (MeetShowGiftCondition 0x37F688; mốc "LIngameG" =
 *                           BMProfile.giftTime). Không có hook = như chưa tải video: rương không hiện.
 *   giftAd(done)            xem video của rương: done(true) xem xong -> chuỗi bomb, done(false) bỏ dở -> HideGift.
 *   team, expLv, items, rng, tutorial   ghi đè đầu vào BMMatch (test); mặc định BMProfile, Math.random, tutorial false
 *                           (BMBattlePopups.opts: tutorial = cờ 13 chưa bật; BMMatch chỉ vào tutorial ở levelIndex 0).
 * API: layer.match; pauseMatch() / resumeMatch() (isPause: chỉ dừng máy trạng thái — chuỗi Meteor / Freezer đang chạy là
 *   coroutine gốc nên vẫn chạy tới hết); useItem('meteor' | 'freezer') (trừ BMProfile như
 *   ItemInUseItemPopup.OnUseButtonClicked 0x47044C); revive(frac) (FULL trừ item revive); refreshItems() (GameEvent 21);
 *   canUseItem(); leave() (LoadStartSceneCmd = scene.showLobby); listen(fn) nghe sự kiện BMMatch như onEvent (popup dùng
 *   item chờ 'itemEnd'), trả hàm gỡ; timerPos() / arrowPos() toạ độ stage của timerPos (MatchState0_Tutorial ctor:
 *   countdown + (extendedScreenWidth - 2,2 m, 0)) và của mũi tên gợi ý (focus của popup tutorial). Host của popup trận:
 *   stage, input, scope, hy, hx, tw, popups, pushPopup(p), onBack(). tutorialDone(): xong Tut2 -> gắn banner.
 *
 * Banner (spec đã duyệt: "Thêm banner neo đáy trong trận sau tutorial như Monster Catch"; ShowBanner của bản gốc rỗng), theo
 * lớp trận của Monster Catch: onEnter CasualAds.runStarted() rồi attachBanner(layer, 'BattleMatch', _onBanner,
 * MyGameAds.BannerAnchor.Bottom) — trận tutorial (màn 0 khi cờ 13 chưa bật: BMMatch vào MatchState0) thì chưa gắn, tới khi
 * xong Tut2 (sự kiện 'tut' phase 'done' = bấm qua bước 8, cờ 13) mới gắn giữa trận; onExit detachBanner + hideBanner. Mọi lời
 * gọi CasualAds / MyGameAds kiểm typeof (test, bản không quảng cáo). Bố cục khi banner hiện: xem _onBanner.
 *
 * Dựng (MatchSceneInit.Start 0x382E7C): nền background0 cố định (không đổi theo màn), FullLayoutScaler + layout. Ba neo camera
 * và GiftOffer chuyển ra gốc scene theo z THẾ GIỚI (Unity vẽ theo khoảng cách camera: thanh item z -1, nút pause -5 nằm SAU
 * redCover -5,9; GiftOffer -10 phủ cả bàn -7). Hai vòng sàn "circle" / "circle (1)" xoay 70,27° quanh trục X (level2) mà bố
 * cục không giữ: dẹt y = cos 70,27°, con Sprite8 (z 0,1) lệch -0,1 sin 70,27° m.
 * Hiệu ứng thế giới (ObjectPool.Spawn không cha) vào node chứa ở gốc scene theo z thế giới lúc sinh (fxLayer).
 *
 * Đội (MatchTeamManager.Init 0x3831F8 / MatchMemberManager): member 0 = TeamMonster của scene, còn lại nhân bản; x =
 *   screenWidth / 5 x (k - (n - 1) / 2), y giữ. Init(id) 0x380E2C: sprite PokemonCollection/id, quái ở floor + (0, bán kính
 *   theo tier D 0,95 / C 1,05 / B 1,45 / A+ 1,7 m — DatabaseCenter tierInfoDictionary), màu hệ (elementBgColor) lên vòng,
 *   chữ power, highlight (alpha x 0,7); sao StarListManager (cách 0,25 m, trắng); effectPos = quái - (0, 0, 1) chốt lúc Init.
 *   StackPower 0x3817DC: highlight, chữ chạy số 0,7 s (Update 0x382188: RoundToInt(Lerp), chỉ ghi khi chữ đổi), punch chữ
 *   (0,2, 0,2) 0,4 s. SetCombo 0x382388: chữ "1.1x" + punch 0,175 s, chữ power về chỗ + DOLocalJump 0,5 m 0,175 s, nhảy
 *   thẳng số K (không chạy — nhưng lượt chạy số còn dở vẫn ghi đè như gốc), matchComboEffect ở effectPos, sfx_click_positive.
 *   Attack 0x381A94: tắt highlight + chữ, punch quái (-0,1, 0,1) 0,3 s, FireProjectile 0,4 s tới quái địch - (0, 0, 1).
 *   SetHpBar 0x38F300: "HP {0}/{1}", thanh đỏ tức thì, thanh trắng chờ 0,5 s rồi DOScaleX 0,3 s (không kill tween cũ).
 *   AddRecovery 0x38DED0: matchComboEffect ở chữ HP, không tiếng. CC: Confuse 0x37D498 confuseEffect ở quái + (0, r, -1),
 *   quái màu lockedColor; hết (0x3938C0) trắng lại + sfx_click_positive + SkillBtnRecoverEffect; AtkDown 0x37DAE8
 *   AttackDownEffect cùng chỗ.
 * Địch (MatchEnemyTeamManager / MatchEnemyManager): 4 ô (EnemyMonster + 3 nhân bản); SetupWave 0x37E1C4 x = screenWidth /
 *   (n + 1) cách đều; Init 0x3794EC (lần đầu sinh OpenPokeball / ClosePokeball tắt sẵn); SummonFromOutside 0x37E960 lùi
 *   x + extendedScreenWidth rồi DOMoveX 0,8 s; SetDelayTurn 0x37A27C; SetAttackAction 0x37A5E8 (nhún wrapper -1 / -1,3 m,
 *   chữ "!"); OnCastAttack 0x37A934 đạn 0,4 s từ quái - (0, 0, 7,5) (Grass + 1,2 r) tới block / member - (0, 0, 1), Light
 *   sfx_skill_ready; AddDamage 0x37B740 / SetSuperEffective 0x37B9E0; DealDam 0x37BD6C (chữ bay + mờ 1 s, thanh tức thì,
 *   chết: xu nhảy + punch 0,6 s -> CatchInPokeball 0x37C2B8); HealEnemy 0x37B420 HealEffect; CollectBallAndItem 0x37C77C.
 * HUD: thanh giờ MatchState2 (đầy đầu lượt, OnUpdate 0x386C44 = cd / moveDuration sau match đầu), BurningFx (bật ở match
 *   đầu, tắt khi hết giờ: hạt 2D_Fire_01_Loop đi theo đầu thanh), UseItemBar (ShowItems 0x2930B8), waveText (MatchState1
 *   0x383FD0), TourNotificationCenter (MatchState6: "x{n}\n<size=30%>MATCHES"), pauseBtn.
 * Rương (MatchInGameGiftManager): hiện ở MatchState2 (DOLocalMoveY 0,25 s + rung), HideGift 0x37FC64 ở match đầu / Later /
 *   video dở / cuối chuỗi bomb (nắp về, rương tụt 3 m rồi tắt, ghi mốc), GiftOffer 0x37FEE8, chuỗi bomb 0x3803E8 (nắp bật
 *   0,15 s, đạn Light 0,5 s từ nắp - (0, 0,7, 3)).
 * Item: Meteor 0x294050 (sfx_item_meteor, meteorEffectWrapper ở (0, 5, -10) tới 2,9 s), Freezer 0x29385C (sfx_item_freezer,
 *   snowStormEffect (0, 0, -10), iceEffect ở wrapper - (0, 0, 1) mỗi địch sống, 1,5 s iceBreak ngược thứ tự).
 *
 * Lỗi gốc đã sửa (hình):
 *  1. DealDam DOFade chữ sát thương về alpha 0 mà AddDamage / Init không trả lại: sau lần trừ máu đầu, số sát thương của ô
 *     địch đó (cả quái các wave sau dùng lại ô) vô hình đến hết trận. Ở đây AddDamage trả alpha 1 (FIX_DMG_ALPHA).
 *  (Đá vỡ vẽ lại đúng màu: BMBattleBoard. AtkDown gộp với AtkDown thay vì Confuse: BMMatch lỗi 1 — hình theo logic đã sửa.)
 */
var BMBattleLayer = (function () {
    var L = BMLayout, FX = BMBattleFx;
    var MAX_ENEMY = 4;                       // MatchEnemyTeamManager.Init: EnemyMonster + 3 bản sao
    var MAX_MEMBER = 5;                      // GameTools.maxNumOfTeamMember
    var RADIUS = [0.95, 1.05, 1.45, 1.7, 1.7, 1.7, 1.7];   // TierGeneralInfo.radius D C B A A+ S S+ (DatabaseCenter)
    var TIER_A_R = 1.7;                      // floorLPos = vị trí quái gốc - (0, 1,7) (mẫu dựng cho tier A)
    // reskin bắt thú (mockup bm_m_battle anh duyệt 02/11, đo theo bề ngang): quái đội ~2,3 / quái địch ~2,5 lần bản
    // gốc; địch giãn x1,1 (3 con: 270 -> ~296) như mockup (bước / cỡ đội: đợt 2, KQ0..ROWS4 dưới)
    var MON_K_TEAM = 2.3, MON_K_ENEMY = 2.5, MON_RE = /^PokemonCollection\/\d+$/;
    var ENEMY_SPK = 1.1;
    // anh 03/11 ("đủ 5 slot thì monster đè lên nhau, chân không thẳng hàng cùng đứng trên cỏ"): quái đội đặt theo PHẦN
    // HÌNH THẬT (BMArt.monPlace) — chân (đáy hình thật) đứng trên tâm vòng sàn "circle" + FEET_DY; gốc node quái = tâm
    // hình thật (hiệu ứng trúng / chữ sức đánh bám thân như cũ)
    var FEET_DY = 10;
    // đợt 2 (anh 06/11 "thú xịn hiển thị bé hơn thú lởm", PLAN fb0611b B4): cỡ theo ĐỘ XỊN thay cho bậc tiến hoá —
    // kQ = min(KQ_MAX, KQ0 + KQ_T x (sao tier - 1) + KQ_S x (sao - 1)) (sao tier = BMRules.tierStar, sao = sao hiện tại; cấp
    // không tính); "khối" hình thật sqrt(rộng x cao) = BASE x kQ (thú bè / thú cao nặng ngang nhau), kẹp rộng <= capW của
    // ô, cao <= CAP_H. <= 3 con một hàng (BASE1, bước STEP3 / STEP2); 4-5 con hai hàng so le (BASE2): hàng sau lùi
    // BACK_DY, nhỏ BACK_K (node TeamMonster), vẽ sau hàng trước. 5 con [trước, sau, trước, sau, trước] bước STEP5; 4 con
    // [sau, trước, sau, trước] bước STEP4 (góc trên-phải trống cho đũa quà B2). Vòng sàn theo bề ngang quái.
    var KQ0 = 0.8, KQ_T = 0.08, KQ_S = 0.035, KQ_MAX = 1.25;
    var BASE1 = 225, BASE2 = 205, BACK_K = 0.88, BACK_DY = 95, CAP_H_FRONT = 265, CAP_H_BACK = 245;
    var STEP5 = 190, STEP4 = 210, STEP3 = 300, STEP2 = 330, CAP_W1 = 380, SLOT_PAD = 16, RING_K = 1.05, RING_MAX = 280;
    var ROWS5 = [0, 1, 0, 1, 0], ROWS4 = [1, 0, 1, 0];
    // banner 16:9 nâng cụm đáy (_onBanner): đỉnh quái không lấn thanh HP địch (mép dưới 379,4 -> TEAM_TOP); chân hàng trước
    // ở FEET_Y (stage) khi chưa nâng. fb0911 (anh 09/11 "banner hiện thì cả đội thú bị thu nhỏ lại" — thú xịn phải to): KHÔNG
    // co đội nữa, lấy lại chiều cao ở chỗ khác, theo thứ tự (chỉ khi có banner; không banner bố cục y như cũ):
    //   1. bàn nhường BOARD_GIVE px: khe đáy bàn - mép banner 24 -> 14 (khe đáy bàn - mép màn 16:9 vẫn 24 khi không banner);
    //   2. đội chỉ nâng (nâng cụm - TEAM_SINK): đội lún vào khe dải sao - cụm HP (16:9: đáy dải sao -42, đỉnh tim -112,8;
    //      còn ~9 px);
    //   3. đỉnh thật vẫn quá TEAM_TOP (đội 4-5 con, hàng sau thú cao): hàng sau thu khoảng so le BACK_DY -> >= BACK_DY_MIN
    //      (dải sao hai hàng vẫn không chồng);
    //   4. còn thiếu mới co đều cả đội kB >= KB_MIN 0,92 (đội 5 con thú 5 sao cao nhất, banner 150 px ở 16:9: ~0,93).
    var TEAM_TOP = 371, FEET_Y = 19, KB_MIN = 0.92, BOARD_GIVE = 10, TEAM_SINK = 62, BACK_DY_MIN = 50;
    // B5 (anh 06/11 "sao có nền trắng, đè lên nhau"): sao bt_star (Codex, không quầng) cạnh = 0,12 x bề ngang quái kẹp
    // STAR_MIN..STAR_MAX, cách nhau cạnh + STAR_GAP; dải ở chân + STAR_DY trên lớp phủ Team/starTop (hàng sau không bị che)
    // đợt 3 (anh 06/11 "dải sao dưới thú bé", mockup m3_battle): sao to hơn (0,17 x bề ngang quái, 34..42) trên viên navy
    // starPill (bm_layout.py RESKIN_ADD, 9-slice bt_starpill) dài theo số sao + STAR_PAD mỗi đầu, cao sao + STAR_PH
    var STAR_FRAME = 'OfficialSpriteCollection2/bt_star', STAR_K = 0.17, STAR_MIN = 34, STAR_MAX = 42, STAR_GAP = 3;
    var STAR_PAD = 12, STAR_PH = 12;
    var STAR_DY = -34, STAR_TOP_Z = 900;
    // fb0611d: vùng thanh giờ cho lỗ sáng tutorial (cục bộ lowerPanel/countdown): đồng hồ (x 50, ~60 px) + rãnh 48..1052
    var TIMER_X0 = 14, TIMER_X1 = 1056, TIMER_H = 64, TIMER_PAD = 50;
    // "circle" / "circle (1)": localRotation (0,5755, 0, 0, 0,8178) = 70,27° quanh X
    var CQX = 0.5755049, CQW = 0.8177984, CIRCLE_COS = CQW * CQW - CQX * CQX, CIRCLE_SIN = 2 * CQX * CQW;
    // z thế giới (m) — Unity: nhỏ hơn = gần camera = vẽ sau
    var BG_Z = 0;                            // background0/layout/Sprite: nền đục phủ màn
    var DOCK_Z = -6.8;                       // lowerPanelBg (dock) che vùng bàn
    var MON_Z = -2.1;                        // sprite quái: Team / Enemies -2, monsterWrapper -0,1
    var HP_TEXT_Z = -8;                      // lowerPanel -6,9 + hpBar -1,1
    var BURN_Z = -8.2;                       // ... countdown -1,1 + 2D_Fire_01_Loop -0,2
    var GIFT_FX_Z = -8.95;                   // GiftPanel -5 + 2D_Recovery_01 -3,95
    var GIFT_PROJ_Z = -8.1;                  // nắp rương (-5,1) - 3
    var ITEM_FX_Z = -10;                     // Meteor / Freezer: (0, y, -10)
    var FIX_DMG_ALPHA = true;                // lỗi gốc 1
    var BURN_FX = 'MatchScene/lowerPanel/countdown/countdownbarWrapper/countdownBar/BurningFx/2D_Fire_01_Loop';
    var GIFT_FX = 'MatchScene/GiftPanel/2D_Recovery_01';
    var GIFT_ELE = 6;                        // MatchInGameGiftManager.Init: elementProjectileDatas[6] (Light)
    // đợt 2 (B2): đũa quà lắc ±WAND_ROT°, quầng ngọn sao WAND_GLOW px thở mờ WAND_GLOW_OP
    var WAND_TAG = 7395, WAND_ROT = 12, WAND_GLOW = 96, WAND_GLOW_OP = [120, 220];
    // fb0611d (anh: "icon xem video để biến đổi ô nên làm lại giống có cảm giác bấm vào được hơn"): nút tròn 3D (giftBase,
    // Codex kit_gift) + đũa trong lòng + huy hiệu ▶ góc + viên FREE; mời bấm = nhún GIFT_BOB [px, s] + vệt sáng quét lòng
    // nút + 3 lấp lánh GIFT_SPARK quanh vành; nhấn co GIFT_DOWN
    var GIFT_BOB = [6, 1.6], GIFT_DOWN = 0.9, GIFT_SPARK = 'OfficialSpriteCollection2/bt_gift_spark';
    var GIFT_SPARKS = [[-72, 50, 40, 0], [76, -14, 32, 0.7], [-62, -52, 28, 1.3]];
    // đợt 2 (B3, anh 06/11 "quái đánh mình chưa thấy đau"): đòn địch chạm thú sau HURT_MELEE (cận chiến) / HURT_SHOT (đạn)
    // giây; đòn mạnh = mất >= HURT_STRONG x máu tối đa, boss hoặc hết máu; chữ HP chớp HURT_RED; số "-N" HURT_DMG (tỉ lệ
    // HURT_DMG_K x 1,4 lúc nghỉ); viền đỏ fx_hurt_vig ở z thế giới HURT_VIG_Z (trên HUD, dưới popup trận)
    var HURT_MELEE = 0.12, HURT_SHOT = 0.26, HURT_STRONG = 0.12, HURT_RED = '#ff4a4aff', HURT_DMG = '#ff3b30ff';
    var HURT_DMG_K = 0.85, HURT_VIG_Z = -11, HURT_VIG_PAD = 1.06;
    var POWER_DUR = 0.7;                     // MatchMemberManager.incPwDur
    var BANNER_PLACE = 'BattleMatch';        // placement banner (CasualAds.attachBanner)
    var DESIGN_HY = 960;                     // MatchScene dựng theo khung 1080 x 1920: nửa cao 16:9
    var BANNER_PAD = 14;                     // nút popup né banner: cách mép trên banner (px thiết kế, bannerLift)
    // cụm đáy nâng lên khi banner che (con trực tiếp của gốc scene): bàn + thanh HP / giờ, đội, rương quà cạnh đội, thông báo
    var LOW_NODES = ['lowerPanel', 'Team', 'GiftPanel', 'NotificationCenter'];
    // reskin 04/11 — cảnh đánh (anh xem 4 hướng gen/bm_atk_opts: "thú thì bắn (như B), thú thì lao lên cận chiến (như A),
    // kết liễu thì như C. Chọn A hay B thì bạn quyết định"; trước đó: "hơi chậm, quái đánh không cảm xúc, không wow").
    // Quái có tay chân / sừng / móng / thân nặng (thú, võ sĩ, khủng long, rồng đất...) lao lên chém; quái phép / chim / tiên /
    // ma / máy / thuỷ quái bắn đạn hệ (tờ Codex kit_atk_proj). Chỉ là hình: lúc trúng (hit) và trừ máu vẫn theo BMMatch.
    var MELEE = {};
    [1, 2, 3, 4, 5, 10, 13, 15, 17, 20, 21, 22, 25, 29, 30, 38, 39, 40, 52, 64, 66, 67, 68, 69, 70, 74, 75, 85]
        .forEach(function (id) { MELEE[id] = true; });
    var FX2 = 'OfficialSpriteCollection2/', D2R = Math.PI / 180;
    // cận chiến: nhún lấy đà / lao / dừng sau cú chém / nhảy về — chém ở 0,34 s (hit của BMMatch 0,4 s), về chỗ 0,66 s
    var DASH_PRE = 0.14, DASH = 0.2, DASH_HOLD = 0.08, DASH_BACK = 0.24, DASH_STOP = 95;
    var FX_Z = MON_Z - 0.8;                  // hiệu ứng trúng đè lên quái địch, dưới dock
    var DASH_Z = MON_Z - 0.6;                // bản sao quái đang lao: trên hàng địch
    // kết liễu: băng cắt cảnh trên cả HUD (-10), 1,1 s nằm gọn trong 1,85 s chết của state 8 (không đổi nhịp)
    var CUT_Z = -30, CUT_DUR = 1.1;

    // ------------------------------------------------------------------ tiện ích
    /** GameTools.GetNumberToKString 0x34B7FC: < 1000 -> số; còn lại "{n / 1000}.{(n / 100) % 10}K" (cắt nguyên). */
    function kStr(n) {
        n = Math.floor(n);
        if (n < 1000) return String(n);
        return Math.floor(n / 1000) + '.' + (Math.floor(n / 100) % 10) + 'K';
    }
    function hex(c) { return BMArt.hex(c); }
    /** Màu tk2d (nhân màu đỉnh) lên sprite; am = nhân alpha (highlight member: a x 0,7). */
    function tint(s, c, am) {
        var v = typeof c === 'string' ? hex(c) : c;
        if (!s || !v) return;
        s.setColor(cc.color(v[0], v[1], v[2]));
        s.setOpacity(am === undefined ? v[3] : Math.floor(v[3] * am));
    }
    /** Alpha chữ TMP (color.a): node bố cục có ._txt (BMArt.text giữ _alpha qua các lần dựng lại). */
    function txtAlpha(n, a) {
        var t = n && n._txt;
        if (!t) return;
        t._alpha = a;
        t.setOpacity(a);
    }
    function getAlpha(n) {
        var t = n && n._txt;
        if (!t) return 255;
        return t._alpha !== undefined ? t._alpha : t.getOpacity();
    }
    /** DOFade(TextMeshPro) — bước tween alpha chữ. */
    function txtFade(n, d, a) {
        var a0 = 255;
        return { d: d, begin: function () { a0 = getAlpha(n); },
                 at: function (k) { txtAlpha(n, Math.round(a0 + (a - a0) * k)); } };
    }
    // ---- reskin: đồ nghề cảnh đánh
    function outBack(u) { var s = 1.70158; u -= 1; return u * u * ((s + 1) * u + s) + 1; }
    function inQuad(u) { return u * u; }
    /** Bước tween tự do: f(k) mỗi khung (k đã qua ease, mặc định OutQuad). */
    function stepF(d, f, ease) { return { d: d, ease: ease, at: f }; }
    function rmStep(n) { return { call: function () { n.removeFromParent(true); } }; }
    /** Sprite tờ Codex (khung fx_*) trong vỏ mờ dây chuyền: vỏ mang vị trí / tỉ lệ / xoay / độ mờ, sprite giữ tỉ lệ meta. */
    function fxNode(par, name, x, y, z) {
        var n = new cc.Node(), s = BMArt.sprite(FX2 + name);
        n.setCascadeOpacityEnabled(true);
        n.addChild(s, 0);
        n._vis = s;
        n.setPosition(x, y);
        par.addChild(n, z || 0);
        return n;
    }
    /** Màu hệ pha trắng (k = phần màu hệ): tô hiệu ứng trắng của tờ Codex. */
    function eleCol(ele, k) {
        var c = hex(BMData.design.eleBg[ele]) || [255, 255, 255];
        return cc.color(Math.round(255 - (255 - c[0]) * k), Math.round(255 - (255 - c[1]) * k),
                        Math.round(255 - (255 - c[2]) * k));
    }
    /** Bản sao sprite quái s (con của node mon) lên par (toạ độ stage): cùng neo, cùng cỡ đang hiện trên màn. */
    function monCopy(par, mon, s, name, z) {
        var x = s.getPositionX(), y = s.getPositionY(), p = FX.toStage(mon, x, y), q = FX.toStage(mon, x + 100, y);
        var k = Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y)) / 100 || 1;
        var n = new cc.Node(), c = BMArt.sprite(name), an = s.getAnchorPoint ? s.getAnchorPoint() : null;
        if (an) c.setAnchorPoint(an.x, an.y);
        c.setScale(s.getScaleX() * k, s.getScaleY() * k);
        n.setCascadeOpacityEnabled(true);
        n.addChild(c, 0);
        n._vis = c;
        n.setPosition(p.x, p.y);
        par.addChild(n, z || 0);
        return n;
    }
    /** tk2dBaseSprite.SetSprite: tên không có trong bộ thì giữ hình cũ; màu tk2d của sprite giữ nguyên. */
    function setSprite(node, name, k) {
        if (!node || !BMArt.has(name)) return;
        var d = node._def || {}, old = node._vis, col = old ? old.getColor() : null, op = old ? old.getOpacity() : 255;
        if (old) old.removeFromParent(true);
        var s = BMArt.sprite(name, d.ss);
        var m = k && MON_RE.test(name) && BMArt.axes ? BMArt.meta(name) : null;
        if (m) {
            // quái to k lần, đáy sprite (chân) giữ chỗ cũ: neo ~giữa nên phóng quanh tâm sẽ lún xuống vòng sàn
            var ax = BMArt.axes(name), ss = d.ss || [1, 1];
            s.setScale(ax[0] * ss[0] * k, ax[1] * ss[1] * k);
            s.setPositionY(m[1] * m[4] * ax[1] * ss[1] * (k - 1));
        }
        if (col) s.setColor(col);
        s.setOpacity(op);
        node.addChild(s, 0);
        node._vis = s;
        L.restamp(s);
    }
    /**
     * reskin (mockup bm_m_battle): thanh HP / trắng / giờ là viên thuốc 9-slice (bm_layout RESKIN_NODE). Wrapper giữ tỉ lệ
     * thật 1 (kéo ngang làm méo đầu tròn); "scaleX" logic (SetBar = SW / 100 x p, DOScaleX) đổi thành bề dài 9-slice =
     * p x dim gốc (thanh đầy) — getScaleX / setScaleX của riêng wrapper này trả / nhận giá trị logic như cũ; BurningFx
     * theo đầu thanh. Dựng 9-slice một lần, mỗi khung chỉ đổi contentSize (không tạo node native mới). Chip "Wave"
     * (itemBarBg, ShowItems DOScaleX 1 / 0,53) cũng vậy: viên thuốc co bề dài, đầu tròn không bị bóp.
     */
    function pill(w, b, k) {         // w: node mang scaleX logic, b: node 9-slice, k: bề dài / 1 đơn vị scaleX logic
        if (!w || !b || !b._def || !b._def.sl) return;
        var fire = L.find(b, 'BurningFx'), bx = w.getScaleX();
        w.setScaleX(1);
        w.getScaleX = function () { return bx; };
        w.setScaleX = function (v) {
            bx = v;
            pillW(b, Math.max(0, v * k));
            if (fire) fire.setPositionX(v * k);
        };
        w.setScaleX(bx);
    }
    function pillW(b, w) {
        var s = b._vis, d = b._def, m = BMArt.meta(d.sl);
        if (!s || !m) return;
        s.setVisible(w > 0.5);
        if (!(w > 0.5)) return;
        var sc = m[2], t = m[6] || sc, cap = (d.bd[0] + d.bd[1]) * m[3] * sc / t;
        if (s.setCapInsets) {
            var cw = Math.max(w, cap);
            s.setContentSize(cc.size(cw * t / sc, s.getContentSize().height));
            s.setScaleX(sc * w / cw);
        } else s.setScaleX(w * t / m[3]);
    }
    function tierOf(id) {
        var m = BMData.monsters[id];
        return m ? m.tier : 0;
    }
    function radius(id) { return RADIUS[tierOf(id)] || TIER_A_R; }

    // ================================================================== lớp
    return cc.Layer.extend({
        ctor: function (scene, levelIndex, opts) {
            this._super();
            var self = this, o = opts || {};
            this.scene = scene;
            this.levelIndex = levelIndex | 0;
            this.opts = o;
            this.popups = [];
            this._ready = false;
            this._q = [];
            this._fxc = {};
            this._ices = [];
            this._meteor = null;
            this._burnFx = null;
            this._ended = false;
            this.tw = new FX.Tweens();
            this.stage = L.stage(this, 0, 'MatchScene');
            this.stage._bmStage = true;
            this.hy = this.stage.hy;
            this.hx = this.stage.hx;
            this.SW = FX.screen(this.hx, this.hy).w;       // GameTools.screenWidth (px)
            this.input = new L.Input(this);
            this.scope = this.input.push(new L.Scope('match'));
            this.scope.modal = true;
            this._buildScene();
            this.match = new BMMatch(this._matchOpts(o));
            this.board = new BMBattleBoard(this, L.find(this.root, 'lowerPanel/MatchTable'));
            this._buildHud();
            this._buildTeam();
            this._buildEnemies();
            this._buildGift();
            // banner: trận có Tut2 (MatchState1 -> 0 khi màn 0 và cờ 13 chưa bật) chờ xong bài; cụm đáy để nâng (_onBanner)
            this._tutBattle = this.levelIndex === 0 && !!this.match.tutorial;
            this._banner = false;
            this.floorPx = 0;
            this.bannerPx = 0;          // cao banner đang hiện (px stage), 0 = không có
            this._lifts = [];           // nhóm nút popup né banner (bannerLift)
            this._low = [];
            for (var li = 0; li < LOW_NODES.length; li++) {
                var ln = L.find(this.root, LOW_NODES[li]);
                if (ln) this._low.push(ln);
            }
            // sự kiện phát lúc dựng BMMatch (state 1, wave 1) chờ tới khi đủ hình
            this._ready = true;
            var q = this._q;
            this._q = [];
            for (var i = 0; i < q.length; i++) this._dispatch(q[i]);
            // chạm không trúng nút: bàn cờ (MatchBlockManager.OnTouchStart / OnTouchEnd)
            this.scope.drag = {
                began: function (pt) {
                    var s = self.stage.convertToNodeSpace(pt);
                    self.board.began(s.x, s.y, pt.x, pt.y);
                    return true;
                },
                moved: function () {},
                ended: function (pt, cancel) { self.board.ended(pt.x, pt.y, 0.02 * cc.winSize.height, cancel); }
            };
            cc.eventManager.addListener(cc.EventListener.create({
                event: cc.EventListener.KEYBOARD,
                onKeyReleased: function (code, ev) {
                    if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                    self.onBack();
                }
            }), this);
            if (typeof BMPopups !== 'undefined' && BMPopups.on) {
                // GameEvent 21 (ItemQuantityChange): UseItemBar.OnItemQuantityChanged — mua item trong trận
                BMPopups.on(BMPopups.EV.ITEM, function () { self.refreshItems(); }, this);
            }
            this.scheduleUpdate();
        },
        onEnter: function () {
            this._super();
            // soundConnections: MatchScene -> 'Casual Title PIANO LOOP' (crossfade 1 s)
            if (typeof BMSound !== 'undefined') BMSound.crossTo('MatchScene');
            if (typeof CasualAds !== 'undefined' && CasualAds.runStarted) CasualAds.runStarted();
            if (!this._tutBattle) this._bannerOn();
        },
        onExit: function () {
            if (this._banner) {
                this._banner = false;
                if (typeof CasualAds !== 'undefined' && CasualAds.detachBanner) CasualAds.detachBanner(this);
                try { MyGameAds.getInstance().hideBanner(); } catch (e) {}
            }
            if (this.input) this.input.release();
            if (typeof BMPopups !== 'undefined' && BMPopups.offOwner) BMPopups.offOwner(this);
            this._super();
        },
        /** Gắn banner neo đáy (một lần; thiếu CasualAds / MyGameAds thì thôi). */
        _bannerOn: function () {
            if (this._banner || typeof CasualAds === 'undefined' || typeof MyGameAds === 'undefined' ||
                !CasualAds.attachBanner || !MyGameAds.BannerAnchor) return;
            this._banner = true;
            CasualAds.attachBanner(this, BANNER_PLACE, this._onBanner.bind(this), MyGameAds.BannerAnchor.Bottom);
        },
        /** Xong Tut2 (cờ 13): giờ mới hiện banner, như tutorial trận của Monster Catch báo xong lúc EndTutorial. */
        tutorialDone: function () {
            if (!this._tutBattle) return;
            this._tutBattle = false;
            this._bannerOn();
        },
        /**
         * Banner đáy cao h (đơn vị thiết kế màn, CasualAds): Monster Catch nâng neo dưới (dock, nút) + sân của đội đúng chiều cao
         * banner vì neo đó bám mép màn. MatchScene thì đặt cố định theo khung 1080 x 1920, không neo mép: ở 16:9 hàng block
         * dưới cùng (ô 82 px x 1,4, tâm -878,3) cách mép dưới ~24 px, máy dài hơn có thêm hy - 960 px trống dưới bàn. Nâng
         * need = h - (hy - 960) px (giữ khoảng bàn - mép banner bằng khoảng bàn - mép màn ở 16:9; <= 0 thì không nâng) cho cả
         * cụm đáy LOW_NODES (bàn, thanh HP / giờ, đội đứng ngay trên thanh HP, rương quà cạnh đội, thông báo); địch + thanh trên
         * đứng yên (như Monster Catch: trời giữ, khoảng giữa hai bên hẹp lại). Chỉ NÂNG: banner tắt giữa trận (no-fill lúc
         * refresh) thì giữ nguyên. Chỗ chốt toạ độ stage của cụm đáy dời theo: effectPos của member (chốt lúc Init),
         * 2D_Recovery_01 của rương đang chạy.
         */
        _onBanner: function (h) {
            this.bannerPx = Math.max(0, (h || 0) / this.stage.K);
            this._liftAll();
            // fb0911: bàn nhường BOARD_GIVE px (khe đáy bàn - mép banner 14 thay 24) — xem hằng TEAM_TOP
            var need = (h || 0) / this.stage.K - (this.hy - DESIGN_HY) - BOARD_GIVE, cur = this.floorPx || 0, i;
            if (!(need > cur + 0.5)) return;
            var d = need - cur, team = this._teamNode;
            this.floorPx = need;
            // effectPos (toạ độ stage chốt lúc Init) của thú: giữ theo toạ độ cục bộ node thú, đặt lại sau khi đội dời / xếp
            var lps = [];
            for (i = 0; i < this.members.length; i++) {
                var v = this.members[i], e = v.effectPos;
                lps.push(e ? FX.fromStage(v.node, e.x, e.y) : null);
            }
            for (i = 0; i < this._low.length; i++) {
                if (this._low[i] !== team) this._low[i].setPositionY(this._low[i].getPositionY() + d);
            }
            // đội chỉ nâng phần vượt TEAM_SINK (lún vào khe dải sao - cụm HP)
            var tl = Math.max(0, need - TEAM_SINK), dt = tl - (this._teamLift || 0);
            this._teamLift = tl;
            if (team && dt) team.setPositionY(team.getPositionY() + dt);
            this._teamScale();          // fb0911: thu so le hàng sau / co nhẹ (>= KB_MIN) chỉ khi đỉnh thật còn vượt
            for (i = 0; i < this.members.length; i++) {
                if (lps[i]) this.members[i].effectPos = FX.toStage(this.members[i].node, lps[i].x, lps[i].y);
            }
            var g = this.giftV;
            if (g && g.fx && g.fx.setPos && g.rec) {
                var p = FX.toStage(g.rec, 0, 0);
                g.fx.setPos(p.x, p.y);
            }
        },
        /**
         * Nút popup sát đáy né banner (anh 06/11: "có button bị banner đè lên"; rà harness bm-reskin-art/harness/banner_scan.js:
         * COLLECT của XpLevelupPopup neo đáy màn 99 px — mọi tỉ lệ màn đều nằm trong banner; CONTINUE popup thưởng sau VICTORY
         * mép dưới -850 ở 16:9 — banner 320 x 50 dp thật cao ~131-150 px thiết kế -> mép trên -829..-810). Popup mở trên trận
         * đăng ký nhóm node (nodes: cùng nâng một khoảng, tính theo mép dưới HÌNH thấp nhất của nhóm): banner hiện (hoặc cao
         * thêm) thì cả nhóm nâng tới mép dưới = mép trên banner + BANNER_PAD; không có banner thì không đổi gì; chỉ NÂNG như
         * cụm đáy (banner tắt giữa chừng thì giữ). Popup đóng (node chết / gỡ) thì nhóm tự bỏ. ref = {n, y}: khối cha đang
         * rơi vào (Popup effect: content dời lên 2 x hy rồi moveTo y) — đo theo chỗ đích y của nó.
         */
        bannerLift: function (nodes, ref) {
            var g = { n: [], d: 0, ref: ref || null }, i;
            for (i = 0; i < (nodes || []).length; i++) if (nodes[i]) g.n.push(nodes[i]);
            if (!g.n.length) return;
            this._lifts.push(g);
            this._liftOne(g);
        },
        _liftAll: function () {
            for (var i = this._lifts.length - 1; i >= 0; i--) if (!this._liftOne(this._lifts[i])) this._lifts.splice(i, 1);
        },
        /** Nâng nhóm g nếu cần; false = node đã chết / không còn nằm dưới stage (popup đóng: bỏ nhóm). */
        _liftOne: function (g) {
            var st = this.stage, low = null, i, n, b, w, up;
            for (i = 0; i < g.n.length; i++) {
                n = g.n[i];
                if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(n)) return false;
                for (up = n.getParent(); up && up !== st; up = up.getParent()) {}
                if (!up) return false;
                b = n._vis && n._vis.getBoundingBox ? n._vis.getBoundingBox() : null;
                if (!b && n._hit) b = { x: n._hit[0] - n._hit[2] / 2, y: n._hit[1] - n._hit[3] / 2 };
                if (!b) b = { x: 0, y: 0 };
                // tỉ lệ CUỐI của node (đang bung / chờ lượt bung thì scale tạm nhỏ hơn): node layout là cc.Node rỗng không quay
                var sy = n._fxOn && n._fxS ? n._fxS[1] : n.getScaleY();
                w = st.convertToNodeSpace(n.getParent().convertToWorldSpace(cc.p(n.getPositionX(),
                                                                                 n.getPositionY() + b.y * sy))).y;
                if (low === null || w < low) low = w;
            }
            if (!(this.bannerPx > 0) || low === null) return true;
            if (g.ref && g.ref.n && g.ref.n.getParent()) {
                var rp = g.ref.n.getParent();
                low += st.convertToNodeSpace(rp.convertToWorldSpace(cc.p(0, g.ref.y))).y -
                       st.convertToNodeSpace(rp.convertToWorldSpace(cc.p(0, g.ref.n.getPositionY()))).y;
            }
            var need = -this.hy + this.bannerPx + BANNER_PAD - low;
            if (!(need > 0.5)) return true;
            for (i = 0; i < g.n.length; i++) {
                n = g.n[i];
                var par = n.getParent(), a = par.convertToNodeSpace(st.convertToWorldSpace(cc.p(0, 0)));
                var c = par.convertToNodeSpace(st.convertToWorldSpace(cc.p(0, need)));
                n.setPositionY(n.getPositionY() + (c.y - a.y));
            }
            g.d += need;
            return true;
        },

        /** Đầu vào BMMatch: đội 5 ô của hồ sơ (cấp / sao), EXP level, item 33 / 34 / 35. */
        _matchOpts: function (o) {
            var self = this, P = BMProfile, team = o.team;
            if (!team) {
                team = [];
                var ids = P.team();
                for (var i = 0; i < ids.length; i++) {
                    var id = ids[i];
                    team.push(id > 0 ? { id: id, lv: P.level(id), star: P.star(id) } : { id: 0 });
                }
            }
            return {
                levelIndex: this.levelIndex, team: team, expLv: o.expLv || P.xpLevel(), rng: o.rng || Math.random,
                tutorial: !!o.tutorial,
                items: o.items || { meteor: P.item(P.METEOR), freezer: P.item(P.FREEZER), revive: P.item(P.REVIVE) },
                on: function (e) { self._onEvent(e); }
            };
        },

        // ============================================================== dựng scene
        _buildScene: function () {
            var root = L.build('MatchScene', { hy: this.hy, hx: this.hx }), i;
            root.setVisible(true);
            this.stage.addChild(root, 0);
            this.root = root;
            L.cover(root, this.hy);
            L.fitLayouts(root, this.hy, this.hx);
            // neo camera ra gốc theo z thế giới (camera ở (0, 0), tỉ lệ 1: vị trí giữ nguyên)
            var cam = L.find(root, 'tk2dCamera'), camZ = cam && cam._def ? cam._def.z || 0 : 0;
            var kids = cam ? cam.getChildren().slice() : [];
            for (i = 0; i < kids.length; i++) this._reparent(kids[i], root, camZ + (kids[i]._def ? kids[i]._def.z || 0 : 0));
            // GiftOffer (z -5 trong GiftPanel -5 = -10): phủ cả bàn và HUD
            var gp = L.find(root, 'GiftPanel'), offer = L.find(gp, 'GiftOffer');
            if (offer) this._reparent(offer, root, (gp._def.z || 0) + (offer._def.z || 0));
        },
        _reparent: function (n, to, zw) {
            if (n.retain) n.retain();
            n.removeFromParent(false);
            to.addChild(n, Math.round(-zw * 1000));
            if (n.release) n.release();
        },
        /** Vòng sàn xoay 70,27° quanh X (xem đầu file). */
        _flatCircle: function (n) {
            if (!n || n._bmFlat) return;
            n._bmFlat = true;
            n.setScaleY(n.getScaleY() * CIRCLE_COS);
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) {
                var d = ch[i]._def;
                if (d && d.z) ch[i].setPositionY(ch[i].getPositionY() - d.z * 100 * CIRCLE_SIN / CIRCLE_COS);
            }
        },
        /** Node chứa hiệu ứng thế giới ở z thế giới zw (m): con của gốc scene, toạ độ = stage. */
        fxLayer: function (zw) {
            var k = Math.round(-zw * 1000), n = this._fxc[k];
            if (!n || !n.getParent()) {
                n = new cc.Node();
                this.root.addChild(n, k);
                this._fxc[k] = n;
            }
            return n;
        },
        _fxAt: function (name, x, y, zw, bg) {
            return FX.play(name, this.fxLayer(zw), x, y, { zw: zw, bg: bg === undefined ? BG_Z : bg });
        },

        // ============================================================== HUD
        _buildHud: function () {
            var R = this.root, self = this, T = BMMatch.T;
            this.hpText = L.find(R, 'lowerPanel/hpBar/hp_text');
            this.hpBar = L.find(R, 'lowerPanel/hpBar/healthbarWrapper (1)');
            this.whiteBar = L.find(R, 'lowerPanel/hpBar/whiteHpBar');
            // đợt 2 (B3): thanh HP rung + tim nảy lúc đòn địch chạm
            this.hpNode = L.find(R, 'lowerPanel/hpBar');
            this.heart = L.find(R, 'lowerPanel/hpBar/heart');
            this._heartS = this.heart ? this.heart.getScaleX() : 1;
            this.timeBar = L.find(R, 'lowerPanel/countdown/countdownbarWrapper');
            this.burn = L.find(this.timeBar, 'countdownBar/BurningFx');
            this.itemBar = L.find(R, 'Anchor (UpperLeft)/itemBar');
            this.waveText = L.find(this.itemBar, 'waveText');
            this.itemBg = L.find(this.itemBar, 'itemBarBg');
            this.items = L.find(this.itemBar, 'Items');
            this.itemQty = [L.find(this.items, 'item/itemQuantity'), L.find(this.items, 'item (2)/itemQuantity')];
            this.pauseBtn = L.find(R, 'Anchor (UpperRight)/pauseBtn');
            var u = this.SW / 100, cb = function (w) { return L.find(w, 'countdownBar'); };
            if (cb(this.hpBar)) pill(this.hpBar, cb(this.hpBar), cb(this.hpBar)._def.dim[0] / u);
            if (cb(this.whiteBar)) pill(this.whiteBar, cb(this.whiteBar), cb(this.whiteBar)._def.dim[0] / u);
            if (cb(this.timeBar)) pill(this.timeBar, cb(this.timeBar), cb(this.timeBar)._def.dim[0] / u);
            if (this.itemBg && this.itemBg._def && this.itemBg._def.sl) pill(this.itemBg, this.itemBg, this.itemBg._def.dim[0]);
            // TourNotificationCenter.Start 0x277734: showX = extendedLowerLeft.x, hideX = showX - screenWidth x 0,5
            var noti = L.find(R, 'NotificationCenter/LowerNotification');
            this.noti = new FX.Noti(this.tw, noti, L.find(noti, 'notiText'), -this.hx, -this.hx - this.SW * 0.5,
                                    T.notiMove, T.notiStay);
            this.scope.on(this.pauseBtn, function () { self._pauseBtn(); });
            this.scope.on(this.items, function () {
                var P = BMProfile;
                if (self.opts.onItem) self.opts.onItem({ meteor: P.item(P.METEOR), freezer: P.item(P.FREEZER) }, self);
            });
            // MatchTeamManager.Init: SetBar(hpBar, 1), SetBar(timeBar, 1), SetHpBar(false)
            var tm = this.match.team;
            this._bar(this.hpBar, 1);
            this._bar(this.timeBar, 1);
            this._hpBar(false, tm.hp, tm.maxHp);
            // UseItemBar.Init 0x292E48 -> OnItemQuantityChanged
            this._itemTexts();
        },
        /** MatchTeamManager.SetBar 0x38F234: localScale.x = maxBarScale (screenWidth, m) x p. */
        _bar: function (n, p) { if (n) n.setScaleX(this.SW / 100 * p); },
        /** SetHpBar(white) 0x38F300. */
        _hpBar: function (white, hp, maxHp) {
            var p = maxHp > 0 ? hp / maxHp : 0, wb = this.whiteBar;
            L.setText(this.hpText, 'HP ' + hp + '/' + maxHp);
            this._bar(this.hpBar, p);
            if (!white) { this._bar(wb, p); return; }
            // Sequence: AppendInterval(0,5) + whiteHpBar.DOScaleX(p x maxBarScale, 0,3); tween cũ không bị kill
            if (wb) this.tw.seq(wb, [{ d: 0.5 }, FX.scale(wb, 0.3, this.SW / 100 * p, null)], 'white');
        },
        /** UseItemBar.OnItemQuantityChanged 0x292F78: số item 0 (Meteor) / 1 (Freezer), không "x". */
        _itemTexts: function () {
            var P = BMProfile;
            L.setText(this.itemQty[0], String(P.item(P.METEOR)));
            L.setText(this.itemQty[1], String(P.item(P.FREEZER)));
        },
        /** UseItemBar.ShowItems 0x2930B8: itemBarBg DOScaleX(1 | 0,53, 0,3), Items bật / tắt ngay. */
        _showItems: function (on) {
            if (this.itemBg) this.tw.one(this.itemBg, FX.scale(this.itemBg, 0.3, on ? 1 : 0.53, null), 'itemBg');
            if (this.items) this.items.setVisible(on);
        },
        /** burnFxObj.SetActive: hạt 2D_Fire_01_Loop (lặp, prewarm) chạy lại mỗi lần bật, bám đầu thanh giờ. */
        _burnOn: function (on) {
            if (this.burn) this.burn.setVisible(on);
            if (this._burnFx) { this._burnFx.stop(); this._burnFx = null; }
            if (!on || !this.burn) return;
            var p = FX.toStage(this.burn, 0, 0);
            this._burnFx = this._fxAt(BURN_FX, p.x, p.y, BURN_Z, DOCK_Z);
        },
        _burnTick: function () {
            var f = this._burnFx;
            if (!f) return;
            if (f.dead) { this._burnFx = null; return; }
            var p = FX.toStage(this.burn, 0, 0);
            f.setPos(p.x, p.y);
        },
        /** MatchState2.OnUpdate 0x386C44 (tutorial tương tự): sau match đầu, thanh = max(cd / moveDuration, 0) mỗi khung. */
        _timeTick: function () {
            var m = this.match;
            if (m.result || m.paused || !m.madeMatch || (m.state !== 2 && m.state !== 0)) return;
            this._bar(this.timeBar, Math.max(m.countdown / m.moveDuration, 0));
        },
        _pauseBtn: function () {
            var o = this.opts;
            if (!o.onPause || this.match.result) return;
            var lv = BMData.levels[this.levelIndex] || {};
            this.pauseMatch();
            o.onPause({ text: '<size=70%>Route ' + lv.ch + '</size>\nArea ' + lv.lv }, this);
        },

        // ============================================================== đội
        _buildTeam: function () {
            var team = L.find(this.root, 'Team'), sample = L.find(team, 'TeamMonster');
            var def = L.def('MatchScene', 'Team/TeamMonster'), ms = this.match.team.members, n = ms.length, k;
            this.members = [];
            this._teamNode = team;
            if (!n || !sample) return;
            var nodes = [sample];
            // Spawn<MatchMemberManager>(sample, sample.parent) cho member 1..n-1 TRƯỚC mọi Init: bản sao của mẫu chưa đụng
            for (k = 1; k < n && k < MAX_MEMBER; k++) {
                var c = L.build(def);
                c.setVisible(true);
                team.addChild(c, L.zOrder(def));
                nodes.push(c);
            }
            // đợt 2 (B5): lớp phủ dải sao của cả đội, trên mọi quái (sao hàng sau không bị hàng trước che)
            this._starTop = new cc.Node();
            this._starTop.setName('starTop');
            team.addChild(this._starTop, STAR_TOP_Z);
            var y = sample.getPositionY(), slots = this._teamSlots(nodes.length);
            this._teamN = nodes.length;
            this._teamBase = nodes.length > 3 ? BASE2 : BASE1;
            this._teamZ = L.zOrder(def);
            for (k = 0; k < nodes.length; k++) {
                var sl = slots[k];
                nodes[k].setPosition(sl.x, y);
                this.members.push(this._memberInit(nodes[k], ms[k], { x: sl.x, y: y, row: sl.row, capW: sl.capW }));
            }
        },
        /**
         * Ô đứng của đội n con (B4): x, hàng (0 trước / 1 sau), capW = bề ngang tối đa của quái (px stage): một hàng
         * min(bước - SLOT_PAD, 2 x (nửa màn - |x|) - SLOT_PAD) (1 con: CAP_W1); hai hàng thì hàng kia nhường chỗ nên bước x 2.
         */
        _teamSlots: function (n) {
            var rows = n >= 5 ? ROWS5 : (n === 4 ? ROWS4 : null), st = n >= 5 ? STEP5 : (n === 4 ? STEP4 : (n === 3 ? STEP3 : STEP2));
            var hx = this.hx || 540, out = [], k;
            for (k = 0; k < n; k++) {
                var x = n === 1 ? 0 : st * (k - (n - 1) / 2), edge = 2 * (hx - Math.abs(x)) - SLOT_PAD;
                out.push({ x: x, row: rows ? rows[k] : 0,
                           capW: n === 1 ? Math.min(CAP_W1, edge) : Math.min((rows ? 2 * st : st) - SLOT_PAD, edge) });
            }
            return out;
        },
        /** MatchMemberManager.Init(id) 0x380E2C. slot = {x, y, row, capW} (_teamSlots). */
        _memberInit: function (node, m, slot) {
            var wrap = L.find(node, 'monsterWrapper'), mon = L.find(wrap, 'monster');
            slot = slot || { x: node.getPositionX(), y: node.getPositionY(), row: 0, capW: CAP_W1 };
            var v = {
                node: node, wrap: wrap, mon: mon, m: m, hl: L.find(mon, 'highlight'), pw: L.find(mon, 'atkPowerText'),
                combo: L.find(node, 'comboMulText'), circle: L.find(node, 'circle'), fx: {},
                target: 0, cur: 0, old: 0, cd: 0, pwStr: '',
                x: slot.x, y0: slot.y, row: slot.row, capW: slot.capW, slm: L.find(node, 'StarListManager')
            };
            v.z0 = (this._teamZ || 0) - (v.row ? 1 : 0);
            node.setLocalZOrder(v.z0);
            v.pwPos = [v.pw.getPositionX(), v.pw.getPositionY()];
            this._flatCircle(v.circle);
            // chân (toạ độ TeamMonster): tâm vòng + FEET_DY
            v.feetL = (v.circle ? v.circle.getPositionY() : -97) + FEET_DY;
            setSprite(mon, 'PokemonCollection/' + m.id, MON_K_TEAM);
            v.r = radius(m.id);
            // floorLPos = originalMonsterLPos - (0, 1,7); localPosition = floor + (0, monsterRadius)
            var p0 = mon._def && mon._def.p ? mon._def.p : [0, 0];
            mon.setPosition(p0[0], p0[1] - TIER_A_R * 100 + v.r * 100);
            var wh = this._teamFit(v, m);
            v.monP = [mon.getPositionX(), mon.getPositionY()];
            v.wh = wh;
            this._ringFit(v.circle, wh ? wh[0] : 0, v.capW / (v.row ? BACK_K : 1));
            var col = BMData.design.eleBg[m.ele];
            if (v.circle) tint(v.circle._vis, col);
            if (v.pw && v.pw._txt) v.pw._txt.setTextColor(col);
            if (v.hl) tint(v.hl._vis, col, 0.7);
            L.setText(v.pw, '');
            L.setText(v.combo, '');
            if (v.hl) v.hl.setVisible(false);
            if (v.slm && this._starTop) this._reparent(v.slm, this._starTop, 0);
            this._stars(v.slm, m.star, wh ? wh[0] : 0);
            this._teamPlace(v);
            // effectPos = monsterSprite.position - (0, 0, 1), chốt lúc Init
            v.effectPos = FX.toStage(mon, 0, 0);
            return v;
        },
        /**
         * Đặt node TeamMonster theo hàng + hệ số banner kB (B4): tỉ lệ k = (hàng sau ? BACK_K : 1) x kB quanh CHÂN (chân hàng
         * trước luôn ở FEET_Y + phần nâng của đội, hàng sau thêm so le _backDy x kB — BACK_DY, banner thu tới BACK_DY_MIN);
         * dải sao (lớp starTop) theo cùng chỗ / tỉ lệ.
         */
        _teamPlace: function (v) {
            var kB = this._kB || 1, k = (v.row ? BACK_K : 1) * kB, fl = v.feetL || 0;
            var dy = this._backDy === undefined ? BACK_DY : this._backDy;
            v.node.setScale(k);
            v.node.setPosition(v.x, v.y0 + fl * (1 - k) + (v.row ? dy * kB : 0));
            if (v.slm && v.slm.getParent() && v.slm.getParent() !== v.node) {
                v.slm.setScale(k);
                v.slm.setPosition(v.x, v.node.getPositionY() + (fl + STAR_DY) * k);
            }
        },
        /**
         * Đội sau khi nâng _teamLift (banner): đỉnh THẬT cao nhất trên chân hàng trước (hàng trước wh cao; hàng sau so le +
         * wh cao x BACK_K; thiếu wh thì lấy trần CAP_H) phải <= TEAM_TOP - FEET_Y - nâng. Vượt thì (1) thu so le hàng sau tới
         * BACK_DY_MIN, (2) còn vượt mới co đều kB >= KB_MIN. Không banner (nâng 0): đỉnh tối đa 19 + 95 + 245 = 359 < 371 nên
         * giữ nguyên BACK_DY, kB 1. effectPos do _onBanner đặt lại.
         */
        _teamScale: function () {
            if (!this.members || !this.members.length) return;
            var avail = TEAM_TOP - FEET_Y - (this._teamLift || 0), fr = 0, bk = 0, i, v;
            for (i = 0; i < this.members.length; i++) {
                v = this.members[i];
                if (v.row) bk = Math.max(bk, v.wh ? v.wh[1] * BACK_K : CAP_H_BACK);
                else fr = Math.max(fr, v.wh ? v.wh[1] : CAP_H_FRONT);
            }
            var dy = BACK_DY, kB = 1;
            if (bk > 0 && dy + bk > avail) dy = Math.max(BACK_DY_MIN, avail - bk);
            var top = Math.max(fr, bk > 0 ? dy + bk : 0);
            if (top > avail) kB = Math.max(KB_MIN, avail / top);
            var dy0 = this._backDy === undefined ? BACK_DY : this._backDy;
            if (Math.abs(kB - (this._kB || 1)) < 0.001 && Math.abs(dy - dy0) < 0.01) return;
            this._kB = kB;
            this._backDy = dy;
            for (i = 0; i < this.members.length; i++) this._teamPlace(this.members[i]);
        },
        /** Vòng sàn theo bề ngang quái w (x RING_K, <= capW cục bộ, <= RING_MAX), giữ tỉ lệ dẹt của _flatCircle. */
        _ringFit: function (c, w, capW) {
            if (!c || !c._vis || !(w > 0)) return;
            var cw = c._vis.getContentSize().width * Math.abs(c._vis.getScaleX()) * Math.abs(c.getScaleX());
            var want = Math.min(w * RING_K, capW || w * RING_K, RING_MAX);
            if (!(cw > 0)) return;
            c.setScaleX(c.getScaleX() * want / cw);
            c.setScaleY(c.getScaleY() * want / cw);
        },
        /** kQ (B4): hệ số cỡ theo độ xịn — sao tier (BMRules.tierStar) và sao hiện tại của thú. */
        _kQ: function (id, star) {
            var mo = BMData.monsters[id], ts = BMRules.tierStar(mo ? mo.tier : 0);
            return Math.min(KQ_MAX, KQ0 + KQ_T * (ts - 1) + KQ_S * (Math.max(1, star || 1) - 1));
        },
        /**
         * Quái đội theo PHẦN HÌNH THẬT (B4): sqrt(rộng x cao) = BASE x kQ, kẹp rộng <= capW / cao <= CAP_H (đơn vị cục bộ
         * node TeamMonster: chia tỉ lệ hàng), chân trên tâm vòng sàn + FEET_DY. Trả [rộng, cao] cục bộ (null: giữ cách cũ).
         */
        _teamFit: function (v, m) {
            var id = m.id, s = v.mon && v.mon._vis, name = 'PokemonCollection/' + id;
            if (!s || !v.circle || !v.wrap || !BMArt.monPlace || !BMArt.meta) return null;
            var me = BMArt.meta(name), vb = BMArt.vis(name), a = BMArt.axes(name);
            if (!me || !a) return null;
            var vw = (vb[2] - vb[0]) * me[3] * a[0], vh = (vb[3] - vb[1]) * me[4] * a[1];
            if (!(vw > 0 && vh > 0)) return null;
            var rk = v.row ? BACK_K : 1, capW = v.capW / rk, capH = (v.row ? CAP_H_BACK : CAP_H_FRONT) / rk;
            var f = Math.min((this._teamBase || BASE1) * this._kQ(id, m.star) / Math.sqrt(vw * vh), capW / vw, capH / vh);
            var wh = BMArt.monPlace(s, name, Math.max(vw, vh) * f, 0.5, capW);
            if (!wh) return null;
            s.setPosition(0, 0);
            // toạ độ TeamMonster: chân = tâm vòng + FEET_DY; node quái là con monsterWrapper (tỉ lệ 1 lúc Init)
            v.mon.setPosition(v.mon.getPositionX(), v.feetL - v.wrap.getPositionY() + wh[1] / 2);
            return wh;
        },
        /**
         * StarListManager.Init(star) 0x41E0FC + StarManager.SetStar(true) 0x41E47C: trắng, cách 0,25 m. Đợt 2 (B5): khung
         * bt_star không quầng, cạnh theo bề ngang quái w (STAR_K, kẹp STAR_MIN..STAR_MAX), cách nhau cạnh + STAR_GAP.
         */
        _stars: function (slm, n, w) {
            if (!slm) return;
            var def = L.def('MatchScene', 'Team/TeamMonster/StarListManager/StarManager'), list = [], ch = slm.getChildren(), i;
            for (i = 0; i < ch.length; i++) if (ch[i].getName() === 'StarManager') list.push(ch[i]);
            for (i = list.length; i < n; i++) {
                var c = L.build(def);
                slm.addChild(c, L.zOrder(def));
                list.push(c);
            }
            var y = list.length ? list[0].getPositionY() : 0, sz = BMArt.size(STAR_FRAME), ax = BMArt.axes(STAR_FRAME);
            var sw = Math.max(STAR_MIN, Math.min(STAR_MAX, Math.round(STAR_K * (w || 200)))), step = sw + STAR_GAP;
            for (i = 0; i < list.length; i++) {
                var on = i < n;
                list[i].setVisible(on);
                if (!on) continue;
                list[i].setPosition((i - (n - 1) / 2) * step, y);
                var s = L.find(list[i], 'Sprite0');
                if (s) {
                    setSprite(s, STAR_FRAME);
                    if (s._vis) {
                        s._vis.setColor(cc.color(255, 255, 255));
                        s._vis.setOpacity(255);
                        var sm = Math.abs(list[i].getScaleX() * s.getScaleX()) || 1;
                        if (sz.w > 0 && ax) s._vis.setScale(sw * ax[0] / (sz.w * sm), sw * ax[1] / (sz.w * sm));
                    }
                }
            }
            var pill = L.find(slm, 'starPill');
            if (pill) {
                pill.setVisible(n > 0);
                pill.setPosition(0, y);
                if (n > 0) L.sliceSize(pill, n * step - STAR_GAP + STAR_PAD * 2, sw + STAR_PH);
            }
            slm._starW = sw;
            slm._starStep = step;
        },
        /** Sprite quái member j (toạ độ stage): đích matchBlockProjEffect. */
        memberPos: function (j) {
            var v = this.members[j];
            return v ? FX.toStage(v.mon, 0, 0) : { x: 0, y: 0 };
        },
        /** Chữ HP của đội: đích matchBlockProjEffect của block Heal, chỗ matchComboEffect của AddRecovery. */
        hpTextPos: function () { return FX.toStage(this.hpText, 0, 0); },
        /** MatchState0_Tutorial ctor: timerPos = timeObject (lowerPanel/countdown) + (extendedScreenWidth - 2,2 m, 0, 0). */
        timerPos: function () {
            var p = FX.toStage(L.find(this.root, 'lowerPanel/countdown'), 0, 0);
            return { x: p.x + 2 * this.hx - 220, y: p.y };
        },
        /**
         * fb0611d: vùng thanh giờ THẬT (toạ độ stage): đồng hồ + rãnh thanh (track: lowerPanel/countdown + (TIMER_X0 ..
         * TIMER_X1, 0), bm_layout.py _pill('pill_track', _TML) lệch 48) -> {x, y tâm, w, h} cho lỗ sáng tutorial (đọc lúc bước
         * bắt đầu: theo cả cụm đáy nâng banner).
         */
        timerRect: function () {
            var c = L.find(this.root, 'lowerPanel/countdown');
            var a = FX.toStage(c, TIMER_X0, 0), b = FX.toStage(c, TIMER_X1, 0), t = FX.toStage(c, TIMER_X0, TIMER_H / 2);
            var h = Math.abs(t.y - a.y) * 2;
            return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: Math.abs(b.x - a.x) + TIMER_PAD, h: h + TIMER_PAD };
        },
        /** suggestionArrow.transform.position (toạ độ stage). */
        arrowPos: function () { return FX.toStage(this.board.arrow, 0, 0); },
        _pwText: function (v, s) {
            if (s === v.pwStr) return;
            v.pwStr = s;
            L.setText(v.pw, s);
        },
        /** MatchMemberManager.Update 0x382188: chạy số power (RoundToInt(Lerp(old, target, 1 - cd / 0,7))). */
        _memberTick: function (dt) {
            for (var i = 0; i < this.members.length; i++) {
                var v = this.members[i];
                if (!(v.cd > 0)) continue;
                v.cd -= dt;
                var cur;
                if (v.cd <= 0) { v.cd = 0; cur = v.target; }
                else cur = BMRules.roundUnity(v.old + (v.target - v.old) * (1 - v.cd / POWER_DUR));
                v.cur = cur;
                this._pwText(v, kStr(cur));
            }
        },

        // ============================================================== địch
        _buildEnemies: function () {
            var par = L.find(this.root, 'Enemies'), sample = L.find(par, 'EnemyMonster');
            var def = L.def('MatchScene', 'Enemies/EnemyMonster');
            this.enemyRoot = par;
            this.enemies = [];
            if (!sample) return;
            for (var i = 0; i < MAX_ENEMY; i++) {
                var n = sample;
                if (i > 0) {
                    n = L.build(def);
                    par.addChild(n, L.zOrder(def));
                }
                n.setPosition(0, 0);
                n.setVisible(true);
                this.enemies.push(this._enemyView(n));
            }
        },
        _enemyView: function (n) {
            var wrap = L.find(n, 'monsterWrapper'), mon = L.find(wrap, 'monster');
            var v = {
                node: n, wrap: wrap, mon: mon, dmg: L.find(mon, 'atkPowerText (1)'), delay: L.find(mon, 'turnDelay'),
                eff: L.find(mon, 'EffectiveText'), hp: L.find(wrap, 'hpBar'), hpBar: L.find(wrap, 'hpBar/healthBarWrapper'),
                circle: L.find(n, 'circle (1)'), drop: L.find(n, 'dropItem'), active: false, data: null, r: TIER_A_R, x: 0
            };
            v.icon = L.find(v.delay, 'delayIcon');
            v.wrapY = wrap.getPositionY();
            v.monP = [mon.getPositionX(), mon.getPositionY()];
            v.floorY = v.monP[1] - TIER_A_R * 100;
            v.monY = v.monP[1];
            v.dmgPos = [v.dmg.getPositionX(), v.dmg.getPositionY()];
            v.effPos = [v.eff.getPositionX(), v.eff.getPositionY()];
            v.dropPos = [v.drop.getPositionX(), v.drop.getPositionY()];
            this._flatCircle(v.circle);
            // Init lần đầu: OpenPokeball con R ở cục bộ 0, ClosePokeball con wrapper tới chỗ bóng mở; cả hai tắt
            v.open = this._ball(n, 'OpenPokeball', -1.1);
            v.close = this._ball(wrap, 'ClosePokeball', -1);
            var p = FX.fromStage(wrap, FX.toStage(v.open, 0, 0).x, FX.toStage(v.open, 0, 0).y);
            v.close.setPosition(p.x, p.y);
            return v;
        },
        /** Bóng (prefab chỉ một tk2dSprite: BMFxData[tên][0].sp) làm node con, z tương đối dz trong nhóm globalZ của ô. */
        _ball: function (par, name, dz) {
            var b = new cc.Node(), d = BMFxData[name] && BMFxData[name][0] && BMFxData[name][0].sp;
            if (d) {
                var s = BMArt.sprite(d.n, d.ss);
                b.addChild(s, 0);
                b._vis = s;
            }
            b.setVisible(false);
            par.addChild(b, Math.round(-dz * 1000));
            L.restamp(b, dz);
            return b;
        },
        /** Sprite quái địch (toạ độ stage). */
        _enemyPos: function (v) { return FX.toStage(v.mon, 0, 0); },
        /** MatchEnemyManager.Init 0x3794EC (mỗi wave). */
        _enemyInit: function (v, e) {
            v.data = e;
            v.active = true;
            v.node.setVisible(true);
            setSprite(v.mon, 'PokemonCollection/' + (e.id % 1000), MON_K_ENEMY);
            v.r = radius(e.id % 1000);
            v.monY = v.floorY + v.r * 100;
            v.mon.setPosition(v.monP[0], v.monY);
            if (v.circle) tint(v.circle._vis, BMData.design.eleBg[e.ele]);
            v.drop.setVisible(false);
            v.eff.setVisible(false);
            v.open.setVisible(false);
            v.close.setVisible(false);
            this._delayText(v, e.delay);
            v.hp.setVisible(true);
            v.mon.setScale(1);
            L.setText(v.dmg, '');
            v.hpBar.setScaleX(1);
        },
        /** SetDelayTurn 0x37A27C: khác 0 -> đồng hồ + số, 0 -> tắt đồng hồ, chữ rỗng. Tức thì. */
        _delayText: function (v, d) {
            if (v.icon) v.icon.setVisible(d !== 0);
            L.setText(v.delay, d !== 0 ? String(d) : '');
        },
        /** AddDamage 0x37B740 / lambda đạn member 0x382320: chữ về chỗ, tỉ lệ 1, chữ = K(stack), punch (0,2, 0,2) 0,3 s. */
        _addDamage: function (v, stack) {
            var d = v.dmg;
            d.setPosition(v.dmgPos[0], v.dmgPos[1]);
            d.setScale(1);
            if (FIX_DMG_ALPHA) txtAlpha(d, 255);
            L.setText(d, kStr(stack));
            this.tw.seq(d, FX.punchScale(d, 0.45, 0.45, 0.35, 10, 1), 'punch');   // reskin: nảy mạnh hơn gốc 0,2
        },
        /**
         * SetSuperEffective 0x37B9E0: bật, DOKill(transform) (DOFade đang chạy trên TMP không bị kill), màu hệ đánh (alpha 1),
         * về chỗ, tỉ lệ 1, DOPunchScale((0,3, 0,3), 0,7) -> xong DOFade(0, 0,1); cùng lúc DOLocalMoveY(+1,2 m, 1,5).
         */
        _superEffective: function (v, ele) {
            var t = v.eff, self = this, col = BMData.design.eleBg[ele];
            t.setVisible(true);
            this.tw.kill(t, 'effT');
            if (col && t._txt) t._txt.setTextColor(col);
            txtAlpha(t, 255);
            t.setPosition(v.effPos[0], v.effPos[1]);
            t.setScale(1);
            var steps = FX.punchScale(t, 0.3, 0.3, 0.7, 10, 1);
            steps.push({ call: function () { self.tw.one(t, txtFade(t, 0.1, 0), 'effF'); } });
            this.tw.seq(t, steps, 'effT');
            this.tw.one(t, FX.move(t, 1.5, null, v.effPos[1] + 120), 'effT');
        },
        /** CatchInPokeball 0x37C2B8 (punch của DealDam xong mà hết máu). */
        _catch: function (v) {
            var self = this, mp = this._enemyPos(v), o = FX.fromStage(v.node, mp.x, mp.y);
            v.open.setPosition(o.x, o.y);
            v.open.setVisible(true);
            var c = FX.fromStage(v.wrap, mp.x, mp.y);
            v.close.setPosition(c.x, c.y);
            v.close.setVisible(false);
            var mon = v.mon;
            this.tw.seq(mon, [
                // m__4: takebackMonsterEffect ở sprite - (0, 0, 0,2)
                { call: function () { self._fxAt(BMFxRef.ldd.takebackMonsterEffectSample, mp.x, mp.y, MON_Z - 0.2); } },
                FX.scale(mon, BMData.design.nums.GetIntoPkballDuration, 0, 0),
                // m__5: tắt bóng mở, sfx_getin_ball, bật bóng đóng, tắt thanh HP, delay 0
                { call: function () {
                    v.open.setVisible(false);
                    FX.sound('sfx_getin_ball');
                    v.close.setVisible(true);
                    v.hp.setVisible(false);
                    self._delayText(v, 0);
                } },
                { d: 0.3 },
                // ClosePokeball DOLocalMove(floorLPos + (0, 0,4), 0,2)
                FX.move(v.close, 0.2, 0, v.floorY + 40)
            ], 'catch');
        },

        // ============================================================== reskin: cảnh đánh (bm_atk_opts A / B / C)
        _isMelee: function (id) { return !!MELEE[id]; },
        /**
         * Cận chiến (A): sprite quái ẩn, bản sao trên hàng địch nhún lấy đà DASH_PRE, lao DASH tới trước địch (bóng mờ màu
         * hệ phía sau), chém ở DASH_PRE + DASH (_impact), dừng DASH_HOLD rồi nhảy về DASH_BACK, hiện lại sprite. Thiếu sprite
         * thì trả false (bắn như gốc).
         */
        _melee: function (v, en, e) {
            var s = v.mon && v.mon._vis, name = 'PokemonCollection/' + v.m.id, self = this, tw = this.tw;
            if (!s || !BMArt.has(name)) return false;
            var par = this.fxLayer(DASH_Z), c = monCopy(par, v.mon, s, name, 1), x0 = c.getPositionX(), y0 = c.getPositionY();
            var end = this._enemyPos(en), dx = end.x - x0, dy = end.y - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
            var ux = dx / len, uy = dy / len, xa = x0 - ux * 26, ya = y0 - uy * 26;
            var x1 = end.x - ux * DASH_STOP, y1 = end.y - uy * DASH_STOP;
            s.setVisible(false);
            // vệt bóng lúc tới nơi: 3 bản mờ dần đều dọc đường lao (soi máy v34: bóng tô màu hệ đặt theo nhịp thời gian
            // dồn cả về chỗ xuất phát, trên cỏ thành vệt bẩn)
            function trail() {
                for (var i = 1; i <= 3; i++) {
                    var f = i / 4, g = new cc.Node(), gs = BMArt.sprite(name);
                    var an = c._vis.getAnchorPoint ? c._vis.getAnchorPoint() : null;
                    if (an) gs.setAnchorPoint(an.x, an.y);
                    gs.setScale(c._vis.getScaleX() * c.getScaleX(), c._vis.getScaleY() * c.getScaleY());
                    g.setCascadeOpacityEnabled(true);
                    g.addChild(gs, 0);
                    g.setPosition(xa + (x1 - xa) * f, ya + (y1 - ya) * f);
                    g.setOpacity(40 + 40 * i);
                    par.addChild(g, 0);
                    tw.seq(g, [FX.fade(g, 0.12 + 0.04 * i, 0), rmStep(g)], 'fx');
                }
            }
            tw.seq(c, [
                stepF(DASH_PRE, function (k) {
                    c.setScale(1 + 0.16 * k, 1 - 0.14 * k);
                    c.setPosition(x0 + (xa - x0) * k, y0 + (ya - y0) * k);
                }),
                { call: function () { FX.sound('skill_melee1'); } },
                stepF(DASH, function (k) {
                    c.setScale(1.16 - 0.26 * k, 0.86 + 0.28 * k);
                    c.setPosition(xa + (x1 - xa) * k, ya + (y1 - ya) * k);
                }, inQuad),
                { call: function () { trail(); self._impact(en, e, ux, uy, true); } },
                stepF(DASH_HOLD, function (k) { c.setScale(0.9 + 0.1 * k, 1.14 - 0.14 * k); }, outBack),
                FX.jump(c, DASH_BACK, x0, y0, 70, 1),
                { call: function () {
                    s.setVisible(true);
                    c.removeFromParent(true);
                    tw.seq(v.mon, FX.punchScale(v.mon, 0.12, -0.12, 0.25, 8, 1), 'punch');
                } }
            ], 'melee');
            return true;
        },
        /**
         * Bắn (B): đạn hệ tờ Codex bay cùng đạn hạt gốc (cùng đường, cùng OutQuad, e.dur), xoay theo hướng bay, phóng to lúc
         * rời nòng; quái giật lùi; tới nơi _impact.
         */
        _shot: function (v, en, e) {
            var tw = this.tw, self = this, p0 = v.effectPos, end = this._enemyPos(en), dx = end.x - p0.x, dy = end.y - p0.y;
            var len = Math.sqrt(dx * dx + dy * dy) || 1, ele = e.ele >= 0 && e.ele <= 8 ? e.ele : 0;
            var pj = fxNode(this.fxLayer(MON_Z - 1.05), 'fx_pj' + ele, p0.x, p0.y, 0);
            pj.setRotation(-Math.atan2(dy, dx) / D2R);
            pj.setScale(0.3);
            tw.seq(pj, [stepF(e.dur, function (k) {
                var q = k * (2 - k);
                pj.setPosition(p0.x + dx * q, p0.y + dy * q);
                pj.setScale(0.3 + 0.7 * Math.min(1, k * 4));
            }, FX.lin), { call: function () { self._impact(en, e, dx / len, dy / len, false); } }, rmStep(pj)], 'fx');
            tw.seq(v.mon, FX.punchPos(v.mon, -dx / len * 24, -dy / len * 24, 0.25, 8, 1), 'recoil');
        },
        /**
         * Chỗ trúng: sao nổ + quầng màu hệ; địch loé trắng 0,08 s, bẹp + giật lùi theo hướng đòn (ux, uy). Cận chiến thêm vệt
         * chém + sóng tròn + sao chóng mặt + rung hàng địch; bắn thêm dấu giận; khắc hệ thêm giọt mồ hôi.
         */
        _impact: function (en, e, ux, uy, melee) {
            if (!en.active) return;
            var tw = this.tw, p = this._enemyPos(en), par = this.fxLayer(FX_Z), col = eleCol(e.ele, 0.6);
            var st = fxNode(par, 'fx_star', p.x - ux * 40, p.y - uy * 40, 2);
            st.setRotation(Math.random() * 90);
            st.setScale(0.2);
            tw.seq(st, [stepF(0.08, function (k) { st.setScale(0.2 + 0.8 * k); }),
                        stepF(0.16, function (k) { st.setScale(1 + 0.25 * k); st.setOpacity(Math.round(255 * (1 - k))); }),
                        rmStep(st)], 'fx');
            var gl = fxNode(par, 'fx_glow', p.x, p.y, 0);
            gl._vis.setColor(col);
            tw.seq(gl, [stepF(0.28, function (k) { gl.setScale(0.6 + 1.4 * k); gl.setOpacity(Math.round(230 * (1 - k))); }),
                        rmStep(gl)], 'fx');
            if (melee) {
                var sl = fxNode(par, 'fx_slash', p.x, p.y, 1), flip = Math.random() < 0.5 ? -1 : 1;
                // soi máy v36 so mockup A: vệt pha trắng 0,45 + cỡ 1,05 nhạt / nhỏ -> màu hệ đậm, to 1,35
                sl._vis.setColor(eleCol(e.ele, 0.9));
                sl.setRotation(Math.random() * 60 - 30);
                tw.seq(sl, [stepF(0.1, function (k) { sl.setScale(flip * (0.75 + 0.6 * k), 0.75 + 0.6 * k); }), { d: 0.06 },
                            stepF(0.15, function (k) { sl.setOpacity(Math.round(255 * (1 - k))); }), rmStep(sl)], 'fx');
                var rg = fxNode(par, 'fx_ring', p.x, p.y, -1);
                rg._vis.setColor(col);
                tw.seq(rg, [stepF(0.3, function (k) { rg.setScale(0.3 + k); rg.setOpacity(Math.round(255 * (1 - k * k))); }),
                            rmStep(rg)], 'fx');
                this._dizzy(en);
                this._shake(this.enemyRoot, 14, 0.25);
                FX.sound('SFX_PunchAttack_01');
            } else this._anger(en);
            if (e.effective) this._sweat(en);
            var es = en.mon._vis;
            if (es && BMArt.white) {
                BMArt.white(es, true);
                tw.after(0.08, function () { BMArt.white(es, false); }, null, 'fx');
            }
            var m = en.mon, mx = en.monP[0], my = en.monY, kx = ux * (melee ? 34 : 18), ky = uy * (melee ? 34 : 18);
            tw.kill(m, 'knock');
            m.setPosition(mx, my);
            tw.seq(m, [stepF(0.06, function (k) { m.setScale(1 + 0.2 * k, 1 - 0.16 * k); m.setPosition(mx + kx * k, my + ky * k); }),
                       stepF(0.3, function (k) {
                           m.setScale(1.2 - 0.2 * k, 0.84 + 0.16 * k);
                           m.setPosition(mx + kx * (1 - k), my + ky * (1 - k));
                       }, outBack),
                       { call: function () { m.setScale(1); m.setPosition(mx, my); } }], 'knock');
        },
        /** Đỉnh đầu quái địch (stage): mép trên phần hình thật (BMArt.vis) của sprite. */
        _headPos: function (en) {
            var p = this._enemyPos(en), s = en.mon._vis;
            if (!s || !s.getBoundingBox || !en.data) return { x: p.x, y: p.y + en.r * 100 };
            var bb = s.getBoundingBox(), v = BMArt.vis ? BMArt.vis('PokemonCollection/' + (en.data.id % 1000)) : [0, 0, 1, 1];
            return FX.toStage(en.mon, bb.x + bb.width * (v[0] + v[2]) / 2, bb.y + bb.height * v[3]);
        },
        /**
         * Dấu fx_* nảy ra trên đầu địch (một cái mỗi loại mỗi địch: cái cũ còn thì gỡ), giữ hold giây rồi mờ.
         * Soát máy v60: dấu cũ mờ xong tự gỡ (rmStep) là JSB nhả node -> en[key] trỏ node chết, old.getParent() báo
         * "Invalid Native Object" và JSB bỏ ngang cả _impact (lần trúng đòn sau mất dấu, chớp trắng, giật lùi): xoá tham
         * chiếu trước khi gỡ + kiểm isObjectValid.
         */
        _headMark: function (en, key, name, dx, dy, hold, wobble) {
            var tw = this.tw, h = this._headPos(en), old = en[key], n;
            if (old && !(cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(old)) && old.getParent()) {
                tw.kill(old);
                old.removeFromParent(true);
            }
            n = en[key] = fxNode(this.fxLayer(FX_Z), name, h.x + dx, h.y + dy, 3);
            n.setScale(0);
            tw.seq(n, [stepF(0.14, function (k) { n.setScale(k); }, outBack),
                       stepF(hold, function (k) {
                           if (wobble) { n.setRotation(Math.sin(k * Math.PI * 4) * 9); n.setScale(1 + 0.06 * Math.sin(k * Math.PI * 6)); }
                           else n.setPositionY(h.y + dy - 20 * k);
                       }, FX.lin),
                       stepF(0.16, function (k) { n.setOpacity(Math.round(255 * (1 - k))); }),
                       { call: function () { if (en[key] === n) en[key] = null; } }, rmStep(n)], 'fx');
        },
        _dizzy: function (en) { this._headMark(en, '_dizzy', 'fx_dizzy', 0, 6, 0.7, true); },
        _anger: function (en) { this._headMark(en, '_anger', 'fx_anger', 70, -20, 0.35, true); },
        _sweat: function (en) { this._headMark(en, '_sweat', 'fx_sweat', -80, -10, 0.45, false); },
        /** Rung node n (punch vị trí, biên amp px gốc, d giây), về đúng chỗ cũ. */
        _shake: function (n, amp, d) {
            if (!n) return;
            var p0 = n._shakeP || (n._shakeP = [n.getPositionX(), n.getPositionY()]), steps;
            this.tw.kill(n, 'shake');
            n.setPosition(p0[0], p0[1]);
            steps = FX.punchPos(n, amp, amp * 0.6, d, 14, 1);
            steps.push({ call: function () { n.setPosition(p0[0], p0[1]); } });
            this.tw.seq(n, steps, 'shake');
        },
        /** State 8 trừ máu lần lượt từng địch trong cùng khung: wave sạch khi mọi địch đã hết máu hoặc sắp bị trừ hết. */
        _waveCleared: function () {
            var es = this.match.enemies || [];
            for (var i = 0; i < es.length; i++) if (es[i].hp - (es[i].stack || 0) >= 1) return false;
            return es.length > 0;
        },
        /**
         * Kết liễu (C): loé trắng, tia tập trung, băng chéo xanh mở ra, quái đánh cuối (member mi) trượt vào to, chữ
         * "FINISH!" đập xuống + rung; CUT_DUR giây rồi mờ. Chỉ phủ hình (CUT_Z), không đổi nhịp BMMatch.
         */
        _finisher: function (mi) {
            var v = this.members[mi] || this.members[0];
            if (!v) return;
            var self = this, tw = this.tw, hx = this.hx, ey = 0, n = 0, i;
            for (i = 0; i < this.enemies.length; i++) {
                if (this.enemies[i].active) { ey += this._enemyPos(this.enemies[i]).y; n++; }
            }
            var ci = this._cut = new cc.Node();
            ci.setCascadeOpacityEnabled(true);
            ci.setPosition(0, n ? (ey / n + v.effectPos.y) / 2 : v.effectPos.y + 250);
            this.fxLayer(CUT_Z).addChild(ci, 0);
            FX.sound('sfx_startAttack');
            var fl = fxNode(ci, 'fx_glow', 0, 0, 5);
            fl.setScale(9);
            fl.setOpacity(0);
            tw.seq(fl, [stepF(0.05, function (k) { fl.setOpacity(Math.round(240 * k)); }, FX.lin),
                        stepF(0.22, function (k) { fl.setOpacity(Math.round(240 * (1 - k))); }), rmStep(fl)], 'cut');
            var fo = fxNode(ci, 'fx_focus', 0, 0, 0);
            fo.setOpacity(0);
            tw.seq(fo, [stepF(CUT_DUR, function (k) {
                fo.setScale(3.4 + 0.25 * Math.sin(k * 60));
                fo.setRotation(k * 25);
                fo.setOpacity(Math.round(210 * Math.min(1, k * 8)));
            }, FX.lin)], 'cut');
            var band = new cc.Node();
            band.setCascadeOpacityEnabled(true);
            band.setRotation(-10);
            ci.addChild(band, 1);
            var bn = fxNode(band, 'fx_banner', 0, 0, 0), bw = BMArt.size(FX2 + 'fx_banner').w || 1400, bsx = hx * 2.6 / bw;
            bn.setScale(bsx, 0);
            tw.seq(bn, [stepF(0.12, function (k) { bn.setScaleY(1.1 * k); }, outBack),
                        stepF(CUT_DUR - 0.12, function (k) { bn.setPositionX(60 - 120 * k); }, FX.lin)], 'cut');
            var name = 'PokemonCollection/' + v.m.id, mn = new cc.Node(), ms = BMArt.sprite(name), mx = -hx * 0.42;
            mn.setCascadeOpacityEnabled(true);
            mn.addChild(ms, 0);
            if (BMArt.monPlace) BMArt.monPlace(ms, name, 580, 0.5, 640);   // mockup C: quái chiếm ~nửa băng
            mn.setPosition(-hx - 300, 20);
            ci.addChild(mn, 2);
            tw.seq(mn, [stepF(0.16, function (k) { mn.setPositionX(-hx - 300 + (mx + hx + 300) * k); }, outBack),
                        stepF(CUT_DUR - 0.36, function (k) { mn.setPositionX(mx + 40 * k); }, FX.lin),
                        stepF(0.2, function (k) { mn.setPositionX(mx + 40 + (hx + 400) * k); }, inQuad)], 'cut');
            var fw = fxNode(ci, 'fx_finish', hx * 0.2, -95, 3);
            fw.setRotation(-8);
            fw.setScale(0);
            tw.seq(fw, [{ d: 0.12 }, { call: function () { FX.sound('skill_boom'); } },
                        stepF(0.12, function (k) { fw.setScale(2.4 - 1.4 * k); }, inQuad),
                        { call: function () { self._shake(ci, 18, 0.3); } }]
                       .concat(FX.punchScale(fw, 0.12, 0.12, 0.3, 8, 1)), 'cut');
            tw.seq(ci, [{ d: CUT_DUR - 0.15 }, FX.fade(ci, 0.15, 0), rmStep(ci)], 'cutEnd');
        },

        // ============================================================== rương quà
        _buildGift: function () {
            var R = this.root, self = this, gp = L.find(R, 'GiftPanel'), offer = L.find(R, 'GiftOffer');
            var g = this.giftV = {
                panel: gp, chest: L.find(gp, 'chest'), body: L.find(gp, 'chest/chestBody'),
                lid: L.find(gp, 'chest/chestBody/chestTop'), rec: L.find(gp, '2D_Recovery_01'), offer: offer,
                active: false, fx: null, scope: new L.Scope('giftOffer')
            };
            if (!gp || !g.chest) return;
            // Init 0x37F4B0: nhớ vị trí rương
            g.chestY = g.chest.getPositionY();
            // đợt 2 (anh 06/11 "thay icon rương quà", PLAN B2): đũa phép bt_gift_wand (chestBody) + huy hiệu video (giftAd);
            // ngọn sao = node chestTop (gốc đạn bomb), quầng vàng cộng màu ở ngọn + 2 lấp lánh quanh đũa
            if (g.body) {
                var gl = g.glow = fxNode(g.body, 'fx_glow', g.lid ? g.lid.getPositionX() : 0, g.lid ? g.lid.getPositionY() : 0, 50);
                var gz = BMArt.size(FX2 + 'fx_glow');
                if (gz.w > 0) gl.setScale(WAND_GLOW / gz.w);
                gl._vis.setColor(cc.color(255, 226, 138));
                if (gl._vis.setBlendFunc && cc.SRC_ALPHA !== undefined) gl._vis.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
                gl.setOpacity(WAND_GLOW_OP[0]);
                gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, WAND_GLOW_OP[1]), cc.fadeTo(0.6, WAND_GLOW_OP[0]))));
                for (var k = 0; k < GIFT_SPARKS.length; k++) {
                    var sk = GIFT_SPARKS[k];
                    L.fx.twinkle(g.chest, sk[0], sk[1], 60, { s: sk[2], delay: sk[3], frame: GIFT_SPARK });
                }
            }
            g.base = L.find(gp, 'chest/giftBase');
            if (g.base) L.fx.shine(g.base, { delay: 1.2, op: 150 });
            this.scope.on(g.chest, function () { self._giftChest(); }, { down: GIFT_DOWN });
            if (offer) {
                g.scope.modal = true;
                g.scope.bind(offer, {
                    OnBackgroundClicked: function () {},             // tk2dUIItem gửi tới GiftOffer: không script nào nhận
                    OnWatchAdsBtnClicked: function () { self._giftWatch(); },
                    OnCancelGiftBtnClicked: function () { self._giftOffer(false); self._giftHide(); }
                });
            }
        },
        _giftPanel: function (on) {
            var g = this.giftV;
            if (!g.panel || g.panel.isVisible() === on) return;
            g.panel.setVisible(on);
            if (g.fx) { g.fx.stop(); g.fx = null; }
            // 2D_Recovery_01 (không nằm dưới rương): chạy lại mỗi lần GiftPanel bật
            if (on && g.rec) { var p = FX.toStage(g.rec, 0, 0); g.fx = this._fxAt(GIFT_FX, p.x, p.y, GIFT_FX_Z); }
            if (!on) this._giftOffer(false);
        },
        /**
         * Đũa lắc nhẹ (đợt 2 thay rung ±30° của rương): nghiêng ±WAND_ROT° trong 0,6 s rồi nghỉ 0,8 s, lặp (RepeatForever
         * ngoài cùng, tag WAND_TAG); on false = dừng, về thẳng.
         */
        _giftWand: function (on) {
            var b = this.giftV.body;
            if (!b) return;
            if (on && b.getActionByTag && b.getActionByTag(WAND_TAG)) return;
            b.stopActionByTag(WAND_TAG);
            b.setRotation(0);
            if (!on) return;
            var a = cc.repeatForever(cc.sequence(cc.rotateTo(0.15, -WAND_ROT), cc.rotateTo(0.3, WAND_ROT), cc.rotateTo(0.15, 0),
                                                 cc.delayTime(0.8)));
            a.setTag(WAND_TAG);
            b.runAction(a);
        },
        /** MatchState2 ctor: MeetShowGiftCondition sai -> tắt; đúng (video đã tải) -> bật (đợt 2: đũa bung ra 0,3 s), lắc. */
        _giftTurn: function (e) {
            var g = this.giftV, o = this.opts;
            if (!g.panel) return;
            if (!e.gift || !(o.giftReady && o.giftReady(this.levelIndex))) { this._giftPanel(false); return; }
            var was = g.panel.isVisible() && g.active;
            g.active = true;
            this._giftPanel(true);
            this.tw.kill(g.chest, 'pos');
            g.chest.setPositionY(g.chestY);
            L.fx.bob(g.chest, was ? 0 : 0.3, GIFT_BOB[0], GIFT_BOB[1]);
            if (!was) {
                g.chest.setScale(0.01);
                this.tw.one(g.chest, FX.scale(g.chest, 0.3, 1, 1, outBack), 'pos');
            } else g.chest.setScale(1);
            this._giftWand(true);
        },
        /** HideGift 0x37FC64: thôi lắc; đợt 2: đũa thu nhỏ 0,25 s (thay rương tụt 3 m qua hàng đội) rồi tắt GiftPanel; ghi mốc. */
        _giftHide: function () {
            var g = this.giftV, self = this;
            if (!g.panel) return;
            g.active = false;
            this._giftWand(false);
            this.tw.seq(g.chest, [FX.scale(g.chest, 0.25, 0.01, 0.01, inQuad),
                                  { call: function () { self._giftPanel(false); g.chest.setScale(1); } }], 'pos');
            if (BMProfile.setGiftTime) BMProfile.setGiftTime();
        },
        /** OnGiftChestClicked 0x37FEE8: isGiftActive -> GiftOffer bật (không tween, không tiếng, không dừng). */
        _giftChest: function () { if (this.giftV.active) this._giftOffer(true); },
        _giftOffer: function (on) {
            var g = this.giftV;
            if (!g.offer || g.offer.isVisible() === on) return;
            g.offer.setVisible(on);           // tắt: 2 nút tween OnDisable kêu sfx_click (BMLayout)
            if (on) this.input.push(g.scope, 0);
            else this.input.pop(g.scope);
        },
        /** OnWatchAdsBtnClicked 0x37FF24: đóng GiftOffer, blackCover bật, chờ video (OnCompleted 0x38017C / Incompleted 0x38029C). */
        _giftWatch: function () {
            var self = this, done = false;
            this._giftOffer(false);
            this.board.showBlack(true);
            var cb = function (ok) {
                if (done) return;
                done = true;
                if (ok) {
                    if (!self.match.giftBombs()) self._giftHide();
                } else self._giftHide();
                self.board.showBlack(false);
            };
            if (this.opts.giftAd) this.opts.giftAd(cb);
            else cb(false);
        },

        // ============================================================== sự kiện
        _onEvent: function (e) {
            if (!this._ready) { this._q.push(e); return; }
            this._dispatch(e);
        },
        _dispatch: function (e) {
            try {
                this.board.onEvent(e);
                var f = this['_ev_' + e.t];
                if (f) f.call(this, e);
            } catch (err) {
                cc.log('BMBattleLayer ' + e.t + ': ' + err + (err && err.stack ? '\n' + err.stack : ''));
            }
            if (this.opts.onEvent) this.opts.onEvent(e, this);
            var ls = this._ls;
            if (ls && ls.length) {
                ls = ls.slice();
                for (var i = 0; i < ls.length; i++) {
                    try { ls[i](e, this); } catch (err) {
                        cc.log('BMBattleLayer listen ' + e.t + ': ' + err + (err && err.stack ? '\n' + err.stack : ''));
                    }
                }
            }
        },
        /** MatchState1 0x383FD0: waveText, SetupWave 0x37E1C4 + Init từng địch, SummonFromOutside(0,8) 0x37E960. */
        _ev_wave: function (e) {
            L.setText(this.waveText, e.text);
            var n = Math.min(e.enemies.length, this.enemies.length), sp = this.SW / (n + 1) * ENEMY_SPK, x0 = -(n - 1) * sp / 2, i;
            for (i = 0; i < this.enemies.length; i++) {
                var v = this.enemies[i];
                if (i >= n) { v.active = false; v.node.setVisible(false); continue; }
                v.x = x0 + i * sp;
                v.node.setPosition(v.x, 0);
                this._enemyInit(v, e.enemies[i]);
            }
            // mọi địch lùi sang phải extendedScreenWidth rồi DOMoveX về chỗ cùng lúc
            for (i = 0; i < n; i++) {
                var w = this.enemies[i];
                w.node.setPositionX(w.x + this.hx * 2);
                this.tw.one(w.node, FX.move(w.node, e.dur, w.x, null), 'pos');
            }
        },
        /** MatchState2 ctor 0x3862AC: thanh giờ đầy, ShowItems(true), rương. */
        _ev_turn: function (e) {
            this._bar(this.timeBar, 1);
            if (e.items) this._showItems(true);
            this._giftTurn(e);
        },
        /**
         * MatchState0_Tutorial: ctor 0x3847C0 SetBar(timeBar, 1) (comboCount 0 ở BMMatch; mũi tên / blackCover / inviCover tắt
         * ở BMBattleBoard); GameTools.SetGameEventFlag 12 (ctor) / 13 (<OnMoveBlock>m__3) ghi hồ sơ; rồi popup qua opts.onTut.
         */
        _ev_tut: function (e) {
            if (e.phase === 'start') this._bar(this.timeBar, 1);
            if (e.setFlag) BMProfile.setFlag(e.setFlag, true);
            if (this.opts.onTut) this.opts.onTut(e, this);
            if (e.phase === 'done') this.tutorialDone();
        },
        /** OnMoveBlock 0x386EB4: match đầu của lượt -> HideGift nếu đang hiện, burnFx bật, thanh item thu (tutorial: chỉ burn). */
        _ev_matched: function (e) {
            if (!e.first) return;
            if (this.match.state === 2) {
                if (this.giftV.active) this._giftHide();
                this._showItems(false);
            }
            this._burnOn(true);
        },
        /** Hết giờ: thanh lần cuối + burnFx tắt. */
        _ev_timer: function (e) {
            if (e.why !== 'end') return;
            this._bar(this.timeBar, Math.max(e.countdown / e.dur, 0));
            this._burnOn(false);
        },
        /** StackPower 0x3817DC. */
        _ev_power: function (e) {
            var v = this.members[e.i];
            if (!v) return;
            if (v.hl) v.hl.setVisible(true);
            // đợt 2 (B4 hai hàng): thú đang tụ lực vẽ trên hàng kia cho chữ sức đánh / combo không bị che (Attack trả lại)
            if (v.node && v.z0 !== undefined) v.node.setLocalZOrder(10);
            v.cd = POWER_DUR;
            v.target = e.power;
            v.old = v.cur;
            v.pw.setScale(1);
            this.tw.seq(v.pw, FX.punchScale(v.pw, 0.2, 0.2, 0.4, 10, 1), 'punch');
        },
        /** AddRecovery 0x38DED0: matchComboEffect ở chữ HP, SetHpBar(false). */
        _ev_heal: function (e) {
            var p = this.hpTextPos();
            this._fxAt(BMFxRef.ldd.matchComboEffect, p.x, p.y, HP_TEXT_Z, DOCK_Z);
            this._hpBar(false, e.hp, e.maxHp);
        },
        /** MatchState6: TourNotificationCenter.SetNoti. */
        _ev_combo: function (e) { this.noti.set(e.text); },
        /** SetCombo bước i (MoveNext 0x382388). */
        _ev_comboStep: function (e) {
            var v = this.members[e.i];
            if (!v) return;
            L.setText(v.combo, e.text);
            v.combo.setScale(1);
            v.pw.setPosition(v.pwPos[0], v.pwPos[1]);
            v.target = e.power;
            this._pwText(v, kStr(e.power));
            this.tw.one(v.pw, FX.jump(v.pw, e.dur * 0.5, v.pwPos[0], v.pwPos[1], 50, 1), 'jump');
            this.tw.seq(v.combo, FX.punchScale(v.combo, 0.2, 0.2, e.dur * 0.5, 10, 1), 'punch');
            this._fxAt(BMFxRef.ldd.matchComboEffect, v.effectPos.x, v.effectPos.y, MON_Z - 1);
            FX.sound('sfx_click_positive');
        },
        /** MatchMemberManager.Attack 0x381A94 + FireProjectile 0,4 s tới sprite địch - (0, 0, 1). */
        _ev_attack: function (e) {
            var v = this.members[e.i], en = this.enemies[e.target];
            if (!v || !en) return;
            v.cd = 0;
            v.target = 0;
            v.cur = 0;
            if (v.hl) v.hl.setVisible(false);
            if (v.node && v.z0 !== undefined) v.node.setLocalZOrder(v.z0);
            this._pwText(v, '');
            L.setText(v.combo, '');
            v.mon.setScale(1);
            // reskin: quái cận chiến lao lên chém (bm_atk_opts A), còn lại bắn (B)
            if (this._isMelee(v.m.id) && this._melee(v, en, e)) return;
            this.tw.seq(v.mon, FX.punchScale(v.mon, -0.1, 0.1, 0.3, 10, 1), 'punch');
            var end = this._enemyPos(en), zw = MON_Z - 1;
            FX.fire(this.tw, this.fxLayer(zw), e.ele, v.effectPos.x, v.effectPos.y, end.x, end.y, e.dur, null,
                    { zw: zw, bg: BG_Z });
            this._shot(v, en, e);
        },
        /** Đạn member tới nơi (0x382320) / Meteor 1,1 s: AddDamage; x2 -> SetSuperEffective(hệ đánh). */
        _ev_hit: function (e) {
            var v = this.enemies[e.target];
            if (!v) return;
            if (e.effective && e.i >= 0) this._superEffective(v, this.match.team.members[e.i].ele);
            if (e.i >= 0) this._lastBy = e.i;
            this._addDamage(v, e.stack);
        },
        /** DealDam 0x37BD6C. */
        _ev_damage: function (e) {
            var v = this.enemies[e.target], self = this;
            if (!v) return;
            var d = v.dmg, mon = v.mon;
            d.setPosition(v.dmgPos[0], v.dmgPos[1]);
            // reskin: số trừ máu to, nảy (anh 04/11: "quái đánh không cảm xúc, không wow")
            d.setScale(2.1);
            this.tw.one(d, FX.scale(d, 0.3, 1.4, 1.4, outBack), 'dmgPop');
            this.tw.one(d, FX.move(d, 1.0, null, v.dmgPos[1] + 120), 'dmgMove');
            this.tw.one(d, txtFade(d, 1.0, 0), 'dmgFade');
            v.hpBar.setScaleX(e.maxHp > 0 ? e.hp / e.maxHp : 0);
            if (e.died) {
                // xu: ở sprite - (0, 0, 0,5), tỉ lệ (0, 0, 1), bật; DOScale(1, 0,3) + DOLocalJump(chỗ gốc, 1,5 m, 1, 0,5)
                var mp = this._enemyPos(v), dp = FX.fromStage(v.node, mp.x, mp.y), dr = v.drop;
                dr.setPosition(dp.x, dp.y);
                dr.setScale(0);
                dr.setVisible(true);
                this.tw.one(dr, FX.scale(dr, 0.3, 1, 1), 'scale');
                this.tw.one(dr, FX.jump(dr, 0.5, v.dropPos[0], v.dropPos[1], 150, 1), 'pos');
            }
            // DOPunchPosition((0,2, 0,2), 0,6, 10, 1) -> m__3 0x37CA10: về floor + (0, r); hết máu -> CatchInPokeball
            var steps = FX.punchPos(mon, 20, 20, e.punch, 10, 1);
            steps.push({ call: function () {
                mon.setPosition(v.monP[0], v.monY);
                if (e.died) self._catch(v);
            } });
            this.tw.seq(mon, steps, 'punch');
            // reskin: lượt trừ máu sạch wave -> băng kết liễu (bm_atk_opts C) với quái đánh cuối, một lần mỗi wave
            if (e.died && this._finWave !== this.match.wave && this._waveCleared()) {
                this._finWave = this.match.wave;
                this._finisher(this._lastBy);
            }
        },
        /** MatchState9: CollectBallAndItem 0x37C77C — bóng đóng + xu DOMove 0,6 s ra ngoài góc trên trái. */
        _ev_waveClear: function (e) {
            var tx = -this.hx - 200, ty = this.hy + 200;
            for (var i = 0; i < this.enemies.length; i++) {
                var v = this.enemies[i];
                if (!v.active) continue;
                var c = FX.fromStage(v.wrap, tx, ty), d = FX.fromStage(v.node, tx, ty);
                this.tw.one(v.close, FX.move(v.close, e.collect, c.x, c.y), 'pos');
                this.tw.one(v.drop, FX.move(v.drop, e.collect, d.x, d.y), 'pos');
            }
        },
        /** SetAttackAction 0x37A5E8: wrapper -1 m (0,5) / chờ 0,15 / -1,3 m (0,15) / [0,8 OnCastAttack] / -1 m (0,15) / chờ / chữ rỗng / về (0,5). */
        _ev_enemyAttack: function (e) {
            var v = this.enemies[e.i];
            if (!v) return;
            var w = v.wrap, y0 = v.wrapY;
            if (v.icon) v.icon.setVisible(false);
            L.setText(v.delay, '!');
            this.tw.seq(w, [
                FX.move(w, 0.5, null, y0 - 100), { d: 0.15 }, FX.move(w, 0.15, null, y0 - 130),
                FX.move(w, 0.15, null, y0 - 100), { d: 0.15 },
                { call: function () { L.setText(v.delay, ''); } },
                FX.move(w, 0.5, null, y0)
            ], 'atk');
        },
        /** OnCastAttack 0x37A934 (useElementSkill): đạn hệ địch 0,4 s; Light: sfx_skill_ready (HealEnemy ở enemyHeal). */
        _ev_skill: function (e) {
            var v = this.enemies[e.i];
            if (!v || !e.kind) return;
            if (e.kind === 'heal') { FX.sound('sfx_skill_ready'); return; }
            // start = sprite - (0, 0, 7,5); Grass + (0, monsterRadius x 1,2)
            var s = this._enemyPos(v), x0 = s.x, y0 = s.y, z0 = MON_Z - 7.5, end, ze;
            if (e.target && e.target.member !== undefined) {
                if (e.ele === 4) y0 += v.r * 1.2 * 100;
                var mv = this.members[e.target.member];
                if (!mv) return;
                // đợt 2 (B3): teamHit ngay sau đây — thú trúng đòn là thú bị đạn skill nhắm, chạm lúc đạn tới
                this._hitMember = { i: e.target.member, d: e.dur };
                end = FX.toStage(mv.node, 0, 0);     // member.transform.position - (0, 0, 1)
                ze = -2 - 1;
            } else {
                var bv = this.board.view(e.target.id);
                if (!bv) return;
                end = FX.toStage(bv.node, 0, 0);     // block.transform.position - (0, 0, 1)
                ze = -7.1 - 1;
            }
            FX.fire(this.tw, this.fxLayer(z0), e.ele, x0, y0, end.x, end.y, e.dur, null,
                    { zw: z0, bg: BG_Z, endPar: this.fxLayer(ze), endZw: ze });
        },
        /**
         * Đuôi OnCastAttack: HP đội trừ ngay lúc phóng, SetHpBar(true) (UnderAttackEffect ở BMBattleBoard). Đợt 2 (anh 06/11
         * "quái đánh mình chưa có cảm giác bị đau", PLAN B3): thanh HP tụt LÚC ĐÒN CHẠM thú (_teamHurt), không đổi luật / nhịp.
         */
        _ev_teamHit: function (e) { this._teamHurt(e); },
        /**
         * Đòn địch chạm đội (chỉ hình): thú trúng (thú bị skill nhắm, không thì thú gần địch nhất) — địch cận chiến (MELEE)
         * chạm sau HURT_MELEE s (vết cào), địch bắn bay đạn hệ fx_pj tới thú HURT_SHOT s, skill nhắm thú chạm khi đạn skill tới.
         * Lúc chạm: thanh HP tụt + rung, tim nảy, chữ HP chớp đỏ; CHỈ thú trúng loé trắng -> đỏ, giật lùi + bẹp (fb0911);
         * nổ bụp màu hệ + mảnh văng (+ vòng nứt đòn mạnh); số "-N" đỏ bay lên; rung màn, viền đỏ; tiếng trúng theo hệ.
         */
        _teamHurt: function (e) {
            var self = this, tw = this.tw, md = (this.match.enemies || [])[e.i] || {}, en = this.enemies[e.i];
            var hm = this._hitMember, ms = this.members || [], vi = -1, i;
            this._hitMember = null;
            if (!ms.length) { this._hpBar(true, e.hp, e.maxHp); return; }
            var from = en && en.active ? this._enemyPos(en) : { x: 0, y: 600 };
            if (hm && ms[hm.i]) vi = hm.i;
            else {
                var best = 1e9;
                for (i = 0; i < ms.length; i++) {
                    var dx = Math.abs(FX.toStage(ms[i].mon, 0, 0).x - from.x);
                    if (dx < best) { best = dx; vi = i; }
                }
            }
            var v = ms[vi], to = FX.toStage(v.mon, 0, 0), melee = !hm && !!MELEE[(md.id || 0) % 1000];
            var ele = md.ele >= 0 && md.ele <= 8 ? md.ele : 0, delay = hm ? (hm.d || HURT_SHOT) : (melee ? HURT_MELEE : HURT_SHOT);
            if (!hm && !melee) {
                // đạn hệ của địch bay tới thú (như _shot của đội, chiều ngược lại)
                var ddx = to.x - from.x, ddy = to.y - from.y;
                var pj = fxNode(this.fxLayer(FX_Z), 'fx_pj' + ele, from.x, from.y, 0);
                pj.setRotation(-Math.atan2(ddy, ddx) / D2R);
                pj.setScale(0.5);
                tw.seq(pj, [stepF(delay, function (k) {
                    pj.setPosition(from.x + ddx * k, from.y + ddy * k);
                    pj.setScale(0.5 + 0.6 * k);
                }, FX.lin), rmStep(pj)], 'fx');
            }
            tw.after(delay, function () {
                if (!self.root || (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(self.root))) return;
                self._hurtHit(e, md, v, vi, ele, melee);
            }, null, 'hurt');
        },
        /** Khoảnh khắc chạm của _teamHurt. */
        _hurtHit: function (e, md, v, vi, ele, melee) {
            var self = this, tw = this.tw, i;
            var strong = e.amount >= HURT_STRONG * e.maxHp || !!md.boss || e.hp === 0;
            // thanh HP + chữ HP + tim
            this._hpBar(true, e.hp, e.maxHp);
            this._shake(this.hpNode, 8, 0.3);
            if (this.heart) {
                this.heart.setScale(this._heartS || 1);
                tw.seq(this.heart, FX.punchScale(this.heart, 0.3, 0.3, 0.3, 8, 1), 'punch');
            }
            var ht = this.hpText && this.hpText._txt;
            if (ht && ht.setTextColor) {
                if (this._hpCol === undefined) this._hpCol = ht._spec ? ht._spec.c : '#ffffffff';
                ht.setTextColor(HURT_RED);
                tw.after(0.25, function () { if (ht._spec) ht.setTextColor(self._hpCol); }, null, 'hpcol');
            }
            // thú trúng: loé trắng -> đỏ -> màu cũ; giật lùi khỏi hướng địch + bẹp
            var s = v.mon._vis, m = v.mon, p0 = v.monP || [m.getPositionX(), m.getPositionY()];
            var dir = v.x >= 0 ? 1 : -1, kx = dir * 18, ky = -16;
            if (s && BMArt.white) {
                var c0 = s.getColor();
                BMArt.white(s, true);
                tw.after(0.07, function () {
                    BMArt.white(s, false);
                    s.setColor(cc.color(255, 105, 105));
                }, null, 'fx');
                tw.after(0.27, function () { s.setColor(c0); }, null, 'fx');
            }
            tw.kill(m, 'hurt');
            tw.kill(m, 'punch');
            m.setPosition(p0[0], p0[1]);
            tw.seq(m, [stepF(0.07, function (k) {
                           m.setScale(1 + 0.14 * k, 1 - 0.16 * k);
                           m.setPosition(p0[0] + kx * k, p0[1] + ky * k);
                       }),
                       stepF(0.3, function (k) {
                           m.setScale(1.14 - 0.14 * k, 0.84 + 0.16 * k);
                           m.setPosition(p0[0] + kx * (1 - k), p0[1] + ky * (1 - k));
                       }, outBack),
                       { call: function () { m.setScale(1); m.setPosition(p0[0], p0[1]); } }], 'hurt');
            // fb0911 (anh 09/11 "1 con trúng đòn thì cả đội nháy trắng"): bỏ vòng "thú khác nháy trắng + nảy" của đợt 2 — chỉ
            // thú trúng loé / giật. Luật không có đòn đánh cả đội (BMMatch._cast: mỗi đòn một teamHit, CC nhắm 1 thú) nên
            // không còn nhánh nháy cả đội; rung màn (_shake root) + viền đỏ giữ nguyên.
            // nổ ở thú trúng
            var at = FX.toStage(m, 0, 0), par = this.fxLayer(FX_Z);
            var bu = fxNode(par, 'fx_hurt_burst', at.x, at.y, 2);
            bu._vis.setColor(eleCol(ele, 0.55));
            bu.setRotation(Math.random() * 360);
            bu.setScale(0.35);
            tw.seq(bu, [stepF(0.1, function (k) { bu.setScale(0.35 + 0.7 * k); }, outBack), { d: 0.05 },
                        stepF(0.18, function (k) { bu.setOpacity(Math.round(255 * (1 - k))); }), rmStep(bu)], 'fx');
            if (melee) {
                var cl = fxNode(par, 'fx_hurt_claw', at.x, at.y, 3);
                cl._vis.setColor(eleCol(ele, 0.35));
                cl.setRotation(Math.random() * 30 - 15);
                cl.setScale(0.7);
                tw.seq(cl, [stepF(0.12, function (k) { cl.setScale(0.7 + 0.45 * k); }, outBack), { d: 0.08 },
                            stepF(0.2, function (k) { cl.setOpacity(Math.round(255 * (1 - k))); }), rmStep(cl)], 'fx');
            }
            for (i = 0; i < 6; i++) (function (k) {
                var ang = (k / 6 + Math.random() * 0.1) * Math.PI * 2, dist = 70 + Math.random() * 80;
                var sh = fxNode(par, 'fx_hurt_shard', at.x, at.y, 1);
                sh._vis.setColor(eleCol(ele, 0.4));
                sh.setRotation(-ang / D2R);
                sh.setScale(0.8);
                tw.seq(sh, [stepF(0.32, function (q) {
                    sh.setPosition(at.x + Math.cos(ang) * dist * q, at.y + Math.sin(ang) * dist * q);
                    sh.setOpacity(Math.round(255 * (1 - q * q)));
                }), rmStep(sh)], 'fx');
            })(i);
            if (strong) {
                var cr = fxNode(par, 'fx_hurt_crack', at.x, at.y, 0);
                cr._vis.setColor(eleCol(ele, 0.3));
                cr.setScale(0.4);
                tw.seq(cr, [stepF(0.35, function (k) {
                    cr.setScale(0.4 + 1.05 * k);
                    cr.setOpacity(Math.round(255 * (1 - k)));
                }), rmStep(cr)], 'fx');
            }
            // số sát thương đỏ trên đầu thú
            var dd = L.def('MatchScene', 'Enemies/EnemyMonster/monsterWrapper/monster/atkPowerText (1)');
            if (dd) {
                var lb = L.build(dd), hy = at.y + (v.wh ? v.wh[1] * v.node.getScaleY() / 2 : 100) + 20;
                lb.setVisible(true);
                L.setText(lb, '-' + kStr(e.amount));
                if (lb._txt && lb._txt.setTextColor) lb._txt.setTextColor(HURT_DMG);
                lb.setPosition(at.x, hy);
                lb.setCascadeOpacityEnabled(true);
                this.fxLayer(FX_Z - 0.1).addChild(lb, 0);
                var s1 = strong ? 2.8 : 2.3, s2 = strong ? 1.7 : 1.4;
                lb.setScale(s1 / 2.3 * HURT_DMG_K);
                tw.seq(lb, [stepF(0.28, function (k) { lb.setScale((s1 + (s2 - s1) * k) / 2.3 * HURT_DMG_K); }, outBack),
                            stepF(0.62, function (k) {
                                lb.setPositionY(hy + 110 * k);
                                if (k > 0.2) txtAlpha(lb, Math.round(255 * (1 - (k - 0.2) / 0.8)));
                            }, FX.lin), rmStep(lb)], 'fx');
            }
            // màn: rung + viền đỏ
            this._shake(this.root, strong ? 14 : 7, strong ? 0.42 : 0.28);
            var vg = fxNode(this.fxLayer(HURT_VIG_Z), 'fx_hurt_vig', 0, 0, 0), vz = BMArt.size(FX2 + 'fx_hurt_vig');
            if (vz.w > 0) vg.setScale(2 * this.hx * HURT_VIG_PAD / vz.w, 2 * this.hy * HURT_VIG_PAD / vz.h);
            vg.setOpacity(0);
            var va = strong ? 200 : 110;
            tw.seq(vg, [stepF(0.06, function (k) { vg.setOpacity(Math.round(va * k)); }, FX.lin),
                        stepF(0.4, function (k) { vg.setOpacity(Math.round(va * (1 - k))); }), rmStep(vg)], 'fx');
            // tiếng
            FX.sound(melee ? 'SFX_PunchAttack_01' : (ele === 1 ? 'SFX_FireHit_01' : (ele === 8 ? 'SFX_DarkHit_01' : 'SFX_Hit_09')), true);
            if (strong) FX.sound('skill_boom', true);
        },
        /** HealEnemy 0x37B420: HealEffect con sprite ở (0, 0, -2) (đặt ở chỗ sprite lúc hồi), thanh tức thì. */
        _ev_enemyHeal: function (e) {
            var v = this.enemies[e.target];
            if (!v) return;
            var p = this._enemyPos(v);
            this._fxAt(BMFxRef.ldd.healEffect, p.x, p.y, MON_Z - 2);
            v.hpBar.setScaleX(e.maxHp > 0 ? e.hp / e.maxHp : 0);
        },
        _ev_delay: function (e) {
            var v = this.enemies[e.target];
            if (v) this._delayText(v, e.delay);
        },
        /** CC của member (MemberCCConfuse / MemberCCAtkDown); CC block ở BMBattleBoard. */
        _ev_cc: function (e) {
            if (e.target !== 'member') return;
            var v = this.members[e.i];
            if (!v) return;
            var ldd = BMFxRef.ldd, zw = MON_Z - 1, p;
            if (e.on) {
                if (e.merged) return;              // gộp vào CC cùng loại đang bật: không sinh hình mới
                p = FX.toStage(v.mon, 0, 0);
                if (v.fx[e.kind]) v.fx[e.kind].stop();
                v.fx[e.kind] = this._fxAt(e.kind === 'confuse' ? ldd.confuseEffect : ldd.attackDownEffect,
                                          p.x, p.y + v.r * 100, zw);
                // Confuse lúc stunCount = 0: sprite lockedColor
                if (e.kind === 'confuse' && v.mon._vis) tint(v.mon._vis, BMData.design.colors.lockedColor);
                return;
            }
            if (v.fx[e.kind]) { v.fx[e.kind].stop(); v.fx[e.kind] = null; }
            var m = this.match.team.members[e.i];
            if (e.kind === 'confuse' && m && m.stun === 0) {
                if (v.mon._vis) tint(v.mon._vis, '#ffffffff');
                FX.sound('sfx_click_positive');
                p = FX.toStage(v.mon, 0, 0);
                this._fxAt(ldd.SkillButtonRecoverEffect, p.x, p.y, MON_Z - 2);
            }
        },
        /** ItemInUseItemPopup: Meteor (MeteorSkillSequence 0x294050) / Freezer (FreezerSkillSequence 0x29385C). */
        _ev_item: function (e) {
            var sk = BMFxRef.ldd.itemSkillDatas, i;
            L.setText(this.itemQty[e.kind === 'meteor' ? 0 : 1], String(e.left));
            if (e.kind === 'meteor') {
                FX.sound('sfx_item_meteor');
                if (this._meteor) this._meteor.stop();
                this._meteor = this._fxAt(sk[0].effects[0], 0, 500, ITEM_FX_Z);
                return;
            }
            FX.sound('sfx_item_freezer');
            var ef = sk[1].effects;
            this._fxAt(ef[0], 0, 0, ITEM_FX_Z);
            this._ices = [];
            for (i = 0; i < this.enemies.length; i++) {
                var v = this.enemies[i], d = this.match.enemies[i];
                if (!v.active || !d || !(d.hp > 0)) continue;
                var p = FX.toStage(v.wrap, 0, 0);
                this._ices.push({ x: p.x, y: p.y, fx: this._fxAt(ef[1], p.x, p.y, MON_Z - 1) });
            }
        },
        _ev_itemEnd: function (e) {
            if (e.kind === 'meteor') {
                if (this._meteor) this._meteor.stop();
                this._meteor = null;
                return;
            }
            var ef = BMFxRef.ldd.itemSkillDatas[1].effects;
            for (var i = this._ices.length - 1; i >= 0; i--) {
                var c = this._ices[i];
                this._fxAt(ef[2], c.x, c.y, MON_Z - 1);
                if (c.fx) c.fx.stop();
            }
            this._ices = [];
        },
        /** TurnBlockIntoSpecialBlockSequence (MoveNext 0x3803E8). */
        _ev_gift: function (e) {
            var g = this.giftV, i;
            if (e.phase === 'open') {
                // gốc: nắp rương bật 0,15 s; đợt 2: vung đũa (nghiêng -25° 0,1 s, về thẳng nảy 0,2 s) + ngọn sao loé
                g.active = false;
                this._giftWand(false);
                var b = g.body, gl = g.glow;
                var back = cc.rotateTo(0.2, 0);
                if (cc.easeBackOut) back = back.easing(cc.easeBackOut());
                if (b) b.runAction(cc.sequence(cc.rotateTo(0.1, -25), back));
                if (gl) {
                    var s0 = gl.getScaleX();
                    gl.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.1, s0 * 1.8), cc.fadeTo(0.1, 255)),
                                             cc.spawn(cc.scaleTo(0.25, s0), cc.fadeTo(0.25, WAND_GLOW_OP[0]))));
                }
            } else if (e.phase === 'fire') {
                var s = FX.toStage(g.lid || g.body, 0, 0);     // ngọn sao của đũa
                for (i = 0; i < e.targets.length; i++) {
                    var bv = this.board.view(e.targets[i].id);
                    if (!bv) continue;
                    var p = FX.toStage(bv.node, 0, 0);
                    FX.fire(this.tw, this.fxLayer(GIFT_PROJ_Z), GIFT_ELE, s.x, s.y, p.x, p.y, e.dur, null,
                            { zw: GIFT_PROJ_Z, bg: BG_Z });
                }
            } else if (e.phase === 'hide') this._giftHide();
        },
        /** Revive 0x38F504: HP = maxHp x p, chữ + hai thanh tức thì. */
        _ev_revive: function (e) { this._hpBar(false, e.hp, e.maxHp); },
        _ev_win: function (e) { this._end(true, e); },
        _ev_lose: function (e) { this._end(false, e); },
        _end: function (win, e) {
            var r = { win: win, stars: win ? e.stars : 0, turns: e.turns, canRevive: !win && !!e.canRevive,
                      levelIndex: this.levelIndex };
            if (this.opts.onEnd) { this.opts.onEnd(r, this); return; }
            if (this._ended) return;
            this._ended = true;
            this.leave();
        },

        // ============================================================== khung + API
        update: function (dt) {
            var m = this.match;
            if (!m) return;
            dt = Math.min(dt, 1 / 3);            // Time.deltaTime kẹp maximumDeltaTime
            try {
                // isPause gốc chỉ chặn OnUpdate của máy trạng thái: MeteorSkillSequence / FreezerSkillSequence là coroutine,
                // vẫn chạy khi dừng (pause giữa 1,1 - 2,9 s Meteor). Trước match đầu của lượt (lúc duy nhất dùng được item)
                // việc hẹn giờ còn chờ đều là coroutine / DOTween gốc (item, xáo bàn, rương) nên chạy cả loạt, không chạy state.
                if (m.paused && m.itemRunning() && !m.result) m.tickTimers(dt);
                else m.update(dt);
            } catch (err) {
                cc.log('BMBattleLayer match: ' + err + (err && err.stack ? '\n' + err.stack : ''));
            }
            this.tw.update(dt);
            this.board.update(dt);
            this._memberTick(dt);
            this._timeTick();
            this._burnTick();
        },
        /** MatchSceneInit.isPause = true (popup pause / dùng item ...): chỉ dừng máy trạng thái. */
        pauseMatch: function () { this.match.paused = true; },
        resumeMatch: function () { if (!this.match.result) this.match.paused = false; },
        canUseItem: function () { return this.match.canUseItem(); },
        /** ItemInUseItemPopup.OnUseButtonClicked 0x47044C: còn hàng -> AddItemQuantity(i, -1), GameEvent 21, chạy chuỗi item. */
        useItem: function (kind) {
            var P = BMProfile, id = kind === 'meteor' ? P.METEOR : P.FREEZER;
            if (!this.match.useItem(kind)) return false;
            P.addItem(id, -1);
            this._itemTexts();
            return true;
        },
        /**
         * Hồi sinh: frac 1 = FULL (trừ item revive, OnReviveBtnClicked 0x2799DC), khác = HALF sau video (Revive(0,25)).
         * free: FULL qua video khi hết item (việc 19) — không trừ item.
         */
        revive: function (frac, free) {
            var full = frac >= 1;
            if (!this.match.revive(frac, free)) return false;
            if (full && !free) BMProfile.addItem(BMProfile.REVIVE, -1);
            return true;
        },
        /** GameEvent 21: số trên thanh + số BMMatch dùng theo hồ sơ (mua item trong trận). */
        refreshItems: function () {
            var P = BMProfile, it = this.match.items;
            it.meteor = P.item(P.METEOR);
            it.freezer = P.item(P.FREEZER);
            it.revive = P.item(P.REVIVE);
            this._itemTexts();
        },
        /** LoadStartSceneCmd: rời trận về sảnh. */
        leave: function () { if (this.scene && this.scene.showLobby) this.scene.showLobby(); },
        /** Nghe sự kiện BMMatch ngoài opts.onEvent: fn(e, layer) sau khi màn đã vẽ sự kiện. Trả hàm gỡ. */
        listen: function (fn) {
            var ls = this._ls || (this._ls = []);
            ls.push(fn);
            return function () { var k = ls.indexOf(fn); if (k >= 0) ls.splice(k, 1); };
        },
        /** Host popup trận: ghi sổ popup đang mở. */
        pushPopup: function (p) {
            var self = this, prev = p.onClose;
            this.popups.push(p);
            p.onClose = function () {
                var k = self.popups.indexOf(p);
                if (k >= 0) self.popups.splice(k, 1);
                if (prev) prev();
            };
            return p;
        },
        /** Back cứng: popup trên cùng (onBack hoặc đóng), không thì như nút pause. */
        onBack: function () {
            var top = null;
            for (var i = 0; i < this.popups.length; i++) if (!top || this.popups[i].z >= top.z) top = this.popups[i];
            if (top) { if (top.onBack) top.onBack(); else top.close(); return; }
            this._pauseBtn();
        }
    });
})();
