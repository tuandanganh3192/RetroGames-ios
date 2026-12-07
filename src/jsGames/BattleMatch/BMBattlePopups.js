// FILE: src/jsGames/BattleMatch/BMBattlePopups.js
/**
 * BMBattlePopups — popup trong trận của Battle Match (MatchScene gốc của Battle Match 3), dựng từ prefab gốc (BMLayoutData)
 * theo mã gốc decompiled/_global (dẫn Lớp.Hàm + RVA). Host = BMBattleLayer (stage, input, hy, hx, popups / pushPopup, tw,
 * match, levelIndex, pauseMatch / resumeMatch, useItem, revive, listen, leave). Nạp sau BMBattleLayer, trước BMController;
 * BMEconomy / BMRewardPopup / BMTutorial / MyGameAds / CasualAds / NativeUtils chỉ đọc lúc gọi, có kiểm typeof.
 *
 *   opts(o)            BMController.startBattle: điền hook mặc định của BMBattleLayer — onPause, onItem, onEnd, giftReady,
 *                      giftAd, và tutorial (BMTutorial.battleWanted: cờ 13 tắt) + onTut (BMTutorial.battle: popup Tut2) —
 *                      vào o; giá trị người gọi đã truyền (kể cả null / false) giữ nguyên. Trả chính o.
 *   pause(layer, d)    TourPausePopup tầng 2: chữ d.text, RESUME, nút nhạc, QUIT (thoại xác nhận tầng 3).
 *   items(layer)       UseItemPopup tầng 1: Meteor / Freezer "x{n}", mô tả, USE (layer.useItem) / BUY (BuyItemPopup tầng 2).
 *   buyItem(layer, lv) BuyItemPopup tầng lv. VIỆC 19 (anh 09/11/2026, bỏ IAP -> video thưởng): 4 thẻ video một hàng
 *                      (BMShopPopups.adCard: +1 Meteor / Freezer / Revive, LUCKY BOX = +1 ngẫu nhiên; chung lượt 'item0..3' của
 *                      BMAdShop với tab Shop: 2 lượt / ngày mỗi thẻ, hồi 2 phút chung; chip n/N TODAY, tem DAILY LIMIT), số item
 *                      trận cập nhật qua GameEvent 21 (BMBattleLayer nghe -> refreshItems). Không còn toast / "$" / cờ 6.
 *   gameOver(layer, r) TournamentGameoverPopup tầng 1: thắng (VICTORY, thanh sao, REWARD -> popup thưởng -> gợi ý token ->
 *                      về sảnh) / thua lần đầu (CONTINUE?: HALF REVIVE, FULL REVIVE, GIVE UP) / thua sau hồi sinh (DEFEAT!,
 *                      TIPS, CONTINUE). VIỆC 19: FULL REVIVE hết item -> video thưởng hồi 100 % (1 lần mỗi trận,
 *                      layer._bpFullAd; nút đổi icon item -> icon video, không mờ khi video đã tải); đã dùng lượt -> BuyItemPopup.
 *   rewarded(cb)       video thưởng: cb(ok, shown) đúng một lần (MyGameAds.showRewardedForReward rồi về qua CasualAds.afterAd).
 *   giftReady(li)      rương quà trong trận: MeetShowGiftCondition 0x37F688 (BMEconomy.ingameGiftDue) + video thưởng đã tải.
 *   returnHome(layer)  ReturnHome 0x278E70: tung xác suất interstitial rồi layer.leave().
 *
 * Phím back (theo popup trận của Monster Catch): pause = RESUME; thoại QUIT = RESUME (chỉ đóng thoại, pause vẫn mở);
 * UseItemPopup = đóng (đang chạy item thì popup đã ẩn: như bấm nút pause); BuyItemPopup = đóng; popup kết trận = không làm
 * gì; thoại một nút ("No video available." / "Rewarded video incomplete.") = đóng.
 *
 * Lỗi gốc đã sửa:
 *  1. Hồi sinh (OnReviveBtnClicked 0x2799DC / OnCompleteRewardedVideo 0x27A0A8) không đổi lại nhạc: endgameMusic phát lúc mở
 *     popup (SoundManager.Play) lặp tới hết trận, trường battleMusic không ai đọc. Ở đây hồi sinh thì crossfade về nhạc
 *     MatchScene (BMSound.crossTo, 1 s).
 *  2. GameAds.IsInterstitialLoaded 0x33D22C đòi > 3 phút từ LAST_INTER_TIME nhưng gốc không chỗ nào ghi khoá này (đọc mặc
 *     định bây giờ - 1 ngày: khoảng cách không bao giờ có tác dụng). Ở đây mỗi lần chiếu đều ghi BMProfile.setInterTime().
 *  3. UseItemPopup: nền bg không có BoxCollider nên chạm xuyên popup xuống bàn cờ / nút pause / thanh item (đổi khối sau lớp
 *     tối rồi mới bấm USE). Ở đây popup chặn chạm như mọi popup; lúc chạy item (popup đã ẩn) thì nhả chạm như gốc.
 */
var BMBattlePopups = (function () {
    var L = BMLayout, B = BMPopups;
    var PAUSE_LAYER = 2;            // MatchSceneInit.OnPauseBtnClicked: TourPausePopupData(..., 2)
    var ITEM_LAYER = 1;             // UseItemBar.OnItemBarClicked 0x293154: UseItemPopupData(1)
    var OVER_LAYER = 1;             // MatchState1_Start / MatchState10_EnemyAttack: TournamentGameoverPopupData(win, 1)
    var FLAG_TOKEN_HINT = 15;       // GameEventFlag 15: gợi ý token sau màn 1-3 thôi hiện (người bật: TutorialGiveFourthMember)
    var FLAG_NO_ADS = 19;           // GameEventFlag 19: đã mua remove_ads
    var INTER_GAP = 3;              // GameAds.IsInterstitialLoaded: > 3 phút từ LAST_INTER_TIME
    var AD_PCT = [35, 10, 90];      // ReturnHome: GetPercentageBasedOnUser(35, 10, 90)
    var REWARD_SOURCE = 5;          // OnRewardBtnClicked 0x279300: UniversalRewardPopupData.rewardSource
    var FILL_TIME = 2;              // TournamentGameoverPopupManager.fillTime (.ctor 0x277F20, không serialize)
    var STAR_WAIT = 0.7;            // IncreaseStarSequence: WaitForSeconds(0.7) trước khi chạy thanh
    var HALF = 0.25;                // OnCompleteRewardedVideo: MatchTeamManager.Revive(0.25)
    var REVIVE_DIM = 128;           // SetupReviveContent 0x2789FC: hết item revive (và hết lượt video) -> alpha nút FULL x 0,5
    var CARD_X = [-330, -110, 110, 330], CARD_S = 0.85;   // việc 19: 4 thẻ video một hàng (= BMShopPopups.CARD_X / CARD_S)
    var FULL_ICON = [-163, 8];        // Sprite10 của nút FULL (item_2); icon video thay khi hết item đặt cùng chỗ
    // việc 21 (anh 10/11): icon video của FULL = CHÍNH khung icon clapper của nút HALF (half reviveBtn/Sprite10: icon_video ss 2,
    // đọc từ def lúc chạy) — trước là dl_video (dải phim) nên hai nút sát nhau hai icon video khác nhau. Dự phòng khi thiếu def:
    var HALF_VIDEO = ['OfficialSpriteCollection/icon_video', [2, 2]];
    var BUY_TITLE = 'Watch a video to get items!';         // việc 19 thay "Let's buy some items!"
    var AD_TICK = 1;                                        // chip / đồng hồ hồi của thẻ video vẽ lại mỗi 1 s
    var WHITE = '#ffffffff';
    var LOCKED = BMData.design.colors.lockedColor;  // LevelDesignData.lockedColor: icon item hết hàng
    var QUIT_TEXT = 'All unsaved progress will be lost. Are you sure you want to quit?';
    // UseItemPopup.itemList: chỉ số i -> GetItemQuantity(i) (0 = mItem33 Meteor, 1 = mItem34 Freezer); mô tả là I2 Localize
    // (LocalizeOnAwake) ITEM_DESC_0 / ITEM_DESC_2 đè chữ prefab ("Reduce 50 max HP..." / "Freeze all enemies for 3 more turns")
    var ROWS = [{ node: 'item', kind: 'meteor', id: 'METEOR', desc: 'ITEM_DESC_0' },
                { node: 'item (2)', kind: 'freezer', id: 'FREEZER', desc: 'ITEM_DESC_2' }];

    // ------------------------------------------------------------------ tiện ích
    function sfx(n) { if (typeof BMSound !== 'undefined' && BMSound.play) BMSound.play(n); }
    /** tk2dBaseSprite.color = trắng alpha a (0..255): chỉ sprite của node (_vis), chữ / icon con giữ nguyên. */
    function spriteAlpha(n, a) {
        var v = n && n._vis;
        if (!v) return;
        v.setColor(cc.color(255, 255, 255));
        v.setOpacity(a);
    }
    /** StarManager.SetStar 0x41E47C: starSprite (Sprite0) tô TRẮNG (bỏ màu vàng prefab), icon_star / icon_starempty. */
    function setStar(star, on) {
        var s = L.find(star, 'Sprite0');
        if (!s) return;
        B.setSprite(s, 'OfficialSpriteCollection2/' + (on ? 'icon_star' : 'icon_starempty'));
        if (s._vis) BMArt.tint(s._vis, WHITE);
    }
    /** Rời trận một lần (QUIT / về sảnh): bấm chồng hay callback quảng cáo tới muộn không gọi lại. */
    function leave(layer) {
        if (layer._bpHome) return false;
        layer._bpHome = true;
        layer.leave();
        return true;
    }

    // ------------------------------------------------------------------ quảng cáo
    function ads() {
        try { return typeof MyGameAds !== 'undefined' ? MyGameAds.getInstance() : null; } catch (e) { return null; }
    }
    /** GameAds.IsRewardBasedVideoLoaded 0x33A870 (Battle Match 3 không giới hạn lượt video trong ngày). */
    function rewardedReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }
    /**
     * Xem video thưởng: cb(true, true) có thưởng, cb(false, true) bỏ dở, cb(false, false) không mở được. Luôn gọi cb đúng
     * một lần; video đã chiếu thì về qua CasualAds.afterAd (chờ GL dựng lại surface rồi mới chạy tiếp).
     */
    function rewarded(cb) {
        var a = ads();
        if (!a) { cb(false, false); return; }
        var got = false, done = false, shown = false;
        var settle = function () {
            if (done) return;
            done = true;
            var fn = function () { cb(got, true); };
            if (typeof CasualAds !== 'undefined' && CasualAds.afterAd) CasualAds.afterAd(fn); else fn();
        };
        try { shown = a.showRewardedForReward(function () { got = true; }, settle); } catch (e) { shown = false; }
        if (!shown && !done) { done = true; cb(false, false); }
    }
    /**
     * GameAds.IsInterstitialLoaded 0x33D22C: chưa mua remove_ads (cờ 19), có hàng, và đã > 3 phút từ LAST_INTER_TIME
     * (TotalMinutes, mặc định bây giờ - 1 ngày).
     */
    function interReady() {
        var P = BMProfile, a;
        if (P.flag(FLAG_NO_ADS) || !(P.minutesSince(P.interTime()) > INTER_GAP)) return false;
        a = ads();
        try { return !!(a && a.isGameAdsReady()); } catch (e) { return false; }
    }
    /**
     * ReturnHome 0x278E70 (OnFinishReceivingReward 0x279620, OnGiveupBtnClicked, OnHomeBtnClicked viết lại y vậy):
     * IsInterstitialLoaded và Random.Range(0, 100) < GetPercentageBasedOnUser(35, 10, 90) (BMProfile.adPercent: 0 trước khi
     * mở màn thứ 5) -> chiếu interstitial, đóng (sự kiện 17, OnCloseInterstitialAds 0x279218) mới LoadStartScene; không thì về
     * ngay. Chiếu qua CasualAds.roundEnded như hết ván Monster Catch (van tần suất bên Java vẫn có thể chặn); mỗi lần chiếu
     * ghi LAST_INTER_TIME (lỗi 2).
     */
    function returnHome(layer) {
        if (layer._bpHome) return;
        layer._bpHome = true;
        var go = function () { layer.leave(); };
        if (interReady() && Math.random() * 100 < BMProfile.adPercent(AD_PCT[0], AD_PCT[1], AD_PCT[2]) &&
            typeof CasualAds !== 'undefined' && CasualAds.roundEnded) {
            BMProfile.setInterTime();
            CasualAds.roundEnded(go);
            return;
        }
        go();
    }

    // ------------------------------------------------------------------ TourPausePopup
    /**
     * MatchSceneInit.OnPauseBtnClicked 0x384614 -> TourPausePopupManager.Init 0x277898: EssentialInit(true) — prefab không
     * có contentObject nên mở không hiệu ứng, đóng trượt lên 1,1 màn 0,4 s; UpdateMusicButton; isPause = true; levelInfoText =
     * "<size=70%>City {chapter}</size>\nArea {level}" (d.text, BMBattleLayer dựng).
     *   RESUME (0x277A44): isPause = false, đóng.
     *   Nút nhạc (OnMusicButtonClicked 0x277CDC): SoundManager.Mute đảo tắt tiếng cả nhạc lẫn tiếng, SetMute(IS_MUTE), sprite
     *     btn_sound_on / btn_sound_off — như nút Sound tab Settings (BMSettingTab.onSound).
     *   QUIT (0x277AD8): thoại tầng Max(2, tầng + 1) = 3, nội dung QUIT_TEXT, mood 1, xác nhận "RESUME" không callback (chỉ
     *     đóng thoại, trận vẫn dừng), huỷ "QUIT" = <OnQuitButtonClicked>m__0 0x277DB4 (exitPlayScene + loadStartScene: về sảnh
     *     KHÔNG qua interstitial; tim đã trừ lúc vào trận); chạm nền = closeMethod = QUIT như gốc.
     */
    function pause(layer, d) {
        var p = B.open(layer, 'tourpausepopup', { layer: PAUSE_LAYER });
        var c = p.find('frame/pauseContent'), music = L.find(c, 'musicOnBtn'), info = L.find(c, 'levelInfoText');
        layer.pauseMatch();
        if (d && d.text !== undefined) L.setText(info, pauseLine(info, d.text));
        pausePin(info, L.find(c, 'psPin'));
        // reskin (mockup bm_m_caught): nút loa tròn kem — tiền tố khung ở def 'snd' (bm_layout.py), không có thì khung gốc
        var snd = (music && music._def && music._def.snd) || 'OfficialSpriteCollection/btn_sound_';
        function musicLook() {
            B.setSprite(music, snd + (BMProfile.muted() ? 'off' : 'on'));
        }
        function resume() {
            if (p.closed) return;
            layer.resumeMatch();
            p.close();
        }
        musicLook();
        p.bind({
            OnResumeButtonClicked: resume,
            OnQuitButtonClicked: function () {
                if (p.closed) return;
                B.dialog(layer, { text: QUIT_TEXT, ok: 'RESUME', cancel: 'QUIT', mood: 1, back: 'ok', wow: 'leave',
                                  layer: Math.max(2, PAUSE_LAYER + 1), onCancel: function () { leave(layer); } });
            },
            OnMusicButtonClicked: function () {
                var mute = !BMProfile.muted();
                BMProfile.setMute(mute);
                if (typeof BMSound !== 'undefined') {
                    if (mute) { BMSound.stopMusic(); BMSound.stopEffects(); } else BMSound.refreshMusic();
                }
                musicLook();
            }
        });
        p.onBack = resume;
        // wow 05/11: prefab không có contentObject nên gốc mở không hiệu ứng -> khung bung cả khối, linh vật PAUSE bung + loé,
        // chữ / QUIT / loa so le, RESUME thở + vệt sáng (trận chỉ dừng máy trạng thái: action vẫn chạy)
        L.fx.popup(p, { box: p.find('frame'), items: [L.find(c, 'psPlate'), info, L.find(c, 'psPin'), L.find(c, 'endgameBtn'),
                                                      music, L.find(c, 'soundText')],
                        main: L.find(c, 'resumeBtn') });
        L.fx.head(L.find(c, 'topIcon'), 0.1, { dy: -40 });
        return p;
    }
    /**
     * fb0911 (mockup m_pause): bảng teal một dòng — def 'one' (bm_layout.py) thì "<size=70%>Route 1</size>\nArea 2" ->
     * "ROUTE 1  -  AREA 2" (bỏ thẻ, xuống dòng thành gạch); không có thì giữ chữ gốc.
     */
    function pauseLine(info, t) {
        t = String(t);
        if (!info || !info._def || !info._def.one) return t;
        return t.replace(/<[^>]*>/g, '').replace(/\s*\n\s*/g, '  -  ').toUpperCase();
    }
    /** Ghim trái chữ, cách PIN_GAP: cụm ghim + chữ giữa bảng (chữ canh giữa ở x cố định, ghim theo bề ngang chữ). */
    var PIN_GAP = 14;
    function pausePin(info, pin) {
        if (!info || !pin || !info._txt || !info._def || !info._def.tx || typeof BMArt === 'undefined' || !BMArt.tmpWidth) return;
        var tx = info._def.tx, w = 0;
        try { w = BMArt.tmpWidth(info._txt.getText(), tx.f, tx.fs); } catch (e) { w = 0; }   // môi trường không có font
        if (!(w > 0)) return;
        var pw = pin._vis && pin._vis.getContentSize ? pin._vis.getContentSize().width * Math.abs(pin._vis.getScaleX()) : 49;
        pin.setPositionX(info.getPositionX() - w / 2 - PIN_GAP - pw / 2);
    }

    // ------------------------------------------------------------------ UseItemPopup
    /**
     * UseItemBar.OnItemBarClicked 0x293154 -> OpenUseItemPopupCmd.Execute 0x2EAB5C: UseItemPopupFlag đang bật thì thôi (một
     * popup); EssentialInit(false) (hiện / tắt tức thì), popupObj bật, sfx_skill_ready, UpdateItems, nghe GameEvent 21. Trận
     * KHÔNG dừng (chưa match đầu thì thanh giờ chưa chạy).
     * ItemInUseItemPopup.Init 0x4700D8 mỗi hàng: "x" + số, BouncingEffect của nút bật khi còn hàng, chữ USE / BUY, icon trắng /
     * lockedColor.
     * OnUseButtonClicked 0x47044C: còn hàng -> AddItemQuantity(i, -1) + GameEvent 21, popupObj.SetActive(false), chạy
     * Meteor / Freezer SkillSequence — cuối chuỗi ClosePopup (= sự kiện 'itemEnd' của BMMatch); hết hàng -> BuyItemPopup tầng
     * + 1 (effectOnly false). closeBtn = ClosePopup (không tween).
     */
    function items(layer) {
        var cur = layer._bpItems;
        if (cur && !cur.closed) return cur;
        var p = B.open(layer, 'useitempopup', { layer: ITEM_LAYER, effect: false });
        layer._bpItems = p;
        var obj = p.find('popup'), c = L.find(obj, 'frame/Content'), P = BMProfile, rows = [], running = false, off = null;
        var i, it;
        // popupObj.SetActive(true): instance lấy lại từ pool còn tắt popupObj nếu lần trước đóng ở cuối chuỗi item
        obj.setVisible(true);
        sfx('sfx_skill_ready');
        for (i = 0; i < ROWS.length; i++) {
            it = L.find(c, ROWS[i].node);
            rows.push({ def: ROWS[i], icon: it, qty: L.find(it, 'itemQuantity'), btn: L.find(it, 'useButton'),
                        act: L.find(it, 'useButton/useBtnActive'), txt: L.find(it, 'useButton/useBtnActive/useText') });
            L.setText(L.find(it, 'desc'), BMData.loc[ROWS[i].desc]);
        }
        function update() {
            for (var k = 0; k < rows.length; k++) {
                var w = rows[k], q = P.item(P[w.def.id]);
                L.setText(w.qty, 'x' + q);
                L.bounce(w.act, q > 0);
                L.setText(w.txt, q < 1 ? 'BUY' : 'USE');
                if (w.icon && w.icon._vis) BMArt.tint(w.icon._vis, q < 1 ? LOCKED : WHITE);
            }
        }
        function use(w) {
            if (running || p.closed) return;
            if (P.item(P[w.def.id]) < 1) { buyItem(layer, ITEM_LAYER + 1); return; }
            // thanh item chỉ hiện lúc dùng được (state 2 trước match đầu) và popup chặn chạm: không dùng được là lỗi lạ
            if (!layer.useItem(w.def.kind)) { p.close(); return; }
            running = true;
            B.trigger(B.EV.ITEM);
            obj.setVisible(false);
            // popupObj tắt: gốc không còn collider nào của popup, nút pause / rương bấm được trong lúc chạy item
            layer.input.pop(p.scope);
            off = layer.listen(function (e) { if (e.t === 'itemEnd') p.close(); });
        }
        update();
        // wow 05/11 (mở tức thì như gốc): khung bung cả khối, hai hàng item so le (nút USE vẫn nảy theo gốc)
        L.fx.popup(p, { box: L.find(obj, 'frame'), items: rows.map(function (w) { return w.icon; }) });
        B.on(B.EV.ITEM, function () { if (!p.closed && !running) update(); }, layer);
        p.bind({ ClosePopup: function () { p.close(); } });
        for (i = 0; i < rows.length; i++) (function (w) { p.on(w.btn, function () { use(w); }); })(rows[i]);
        p.onBack = function () {
            if (running) { if (layer._pauseBtn) layer._pauseBtn(); } else p.close();
        };
        B.whenClosed(p, function () {
            if (off) { off(); off = null; }
            if (layer._bpItems === p) layer._bpItems = null;
        });
        return p;
    }

    // ------------------------------------------------------------------ BuyItemPopup
    function shopPopups() {
        return typeof BMShopPopups !== 'undefined' && BMShopPopups && BMShopPopups.adCard &&
               typeof BMAdShop !== 'undefined' && BMAdShop ? BMShopPopups : null;
    }
    /**
     * OpenBuyItemPopupCmd 0x2E912C -> BuyItemPopupManager.Init 0x2C5F3C: EssentialInit(true) (rơi + punch); ItemSection bật.
     * VIỆC 19: 6 thẻ IAP (ItemShopItemManager "$" + defaultprice) -> 4 thẻ video một hàng x -330 / -110 / 110 / 330 thu 0,85 (thẻ 4,
     * 5 off, thẻ 3 = LUCKY BOX ở bm_layout; BMShopPopups.adCard như tab Shop, lượt chung BMAdShop 'item0..3'). Nhận item:
     * BMProfile.addItem + GameEvent 21 + item bay lên mép trên (CollectEffect). Nền (BoxCollider phủ màn) = ClosePopup. Thiếu
     * BMShopPopups / BMAdShop (test trận nạp riêng) thì thẻ chỉ bày, không bấm được. Trả popup (p.cards = 4 node thẻ).
     */
    function buyItem(layer, lv) {
        var p = B.open(layer, 'buyitempopup', { layer: lv }), sp = shopPopups();
        var sec = p.find('content/ItemSection (1)/bg'), title = p.find('content/Title (3)'), ox = 0, y0 = null, n, i;
        var X = sp ? sp.CARD_X : CARD_X, S = sp ? sp.CARD_S : CARD_S, its = [title];
        // nền đăng ký TRƯỚC: thẻ đăng ký sau được ưu tiên khi chạm trùng
        p.bind({ ClosePopup: function () { p.close(); } });
        for (n = sec; n && n !== p.node; n = n.getParent()) ox += n.getPositionX();
        L.setText(title, BUY_TITLE);
        p.cards = [];
        function refreshAll() { for (var j = 0; j < p.cards.length; j++) if (p.cards[j].ad) p.cards[j].ad.refresh(); }
        for (i = 0; i < 4; i++) (function (k) {
            var card = L.find(sec, k ? 'itemShopItem (' + k + ')' : 'itemShopItem');
            if (!card) return;
            if (y0 === null) y0 = card.getPositionY();
            card.setPosition(X[k] - ox, y0);
            card.setScale(S, S);
            card._twK = S;   // tween nhấn thẻ giữ 0,85 (BMLayout.twUpScale)
            // hồi CHUNG cả 4 thẻ: xong / bỏ ngang một thẻ thì vẽ lại cả hàng ngay
            if (sp) card.ad = sp.adCard(layer, card, p, k, { layer: lv, z: 10, onGot: refreshAll, onEnd: refreshAll });
            p.cards.push(card);
            its.push(card);
        })(i);
        p.onBack = function () { p.close(); };
        // chip n/N + đồng hồ hồi vẽ lại mỗi giây (popup sống suốt lúc mở; lượt có thể đổi ở thẻ khác)
        var acc = 0;
        p.node.schedule(function (dt) {
            if (p.closed) return;
            acc += dt || 0;
            if (acc < AD_TICK) return;
            acc = 0;
            refreshAll();
        }, 0);
        // wow 05/11: tiêu đề + 4 thẻ bung so le khi khung rơi xong (vị trí thẻ đã xếp xong ở trên)
        L.fx.popup(p, { items: its });
        return p;
    }

    // ------------------------------------------------------------------ TournamentGameoverPopup
    /**
     * TournamentGameoverPopupManager.TurnOnStar 0x278B04: bigStars[i] + smallStars[i] SetStar(on); bật thì matchComboEffect
     * sinh làm CON của sao lớn ở (0, 0, -1) và DOPunchScale((0,1, 0,1), 0,3 s, 10, 1) cả hai sao.
     */
    function turnOn(layer, big, small, on) {
        setStar(big, on);
        setStar(small, on);
        if (!on) return;
        try { BMParticle.play('matchComboEffect', big, 0, 0, { z: 10 }); } catch (e) { cc.log('BMBattlePopups fx: ' + e); }
        layer.tw.seq(big, BMBattleFx.punchScale(big, 0.1, 0.1, 0.3, 10, 1), 'bpPunch');
        layer.tw.seq(small, BMBattleFx.punchScale(small, 0.1, 0.1, 0.3, 10, 1), 'bpPunch');
    }
    /**
     * Thắng (Init 0x277F30 nhánh isWinning): sao / mở màn / mở city / làm mới màn = BMEconomy.winLevel (IncreaseStarSequence
     * SetMatchLevelStar + SetMaxUnlockedMatchLevelIndex, Init SetStartRefreshLevel + SetMaxUnlockedArea).
     * IncreaseStarSequence (MoveNext 0x27A6A8, chạy trên layer.tw — thời gian theo khung trận):
     *   ngay: 3 cặp sao tắt, rewardBtn tắt, completeText "", BAR localScale (0, 1, 1); barLength[i] = thresObj[i].x - BAR.x (m),
     *         duration[i] = fillTime 2 x barLength[i] / barLength[2]; thresText = Star2, thresTExt = Star3;
     *   + 0,7 s: BAR DOScaleX(barLength[sao - 1], duration[sao - 1]) (OutQuad); sao i bật ở duration[i] tính từ lúc đó;
     *   lúc sao cuối bật: rewardBtn bật, completeText "Level Completed In:\n<size=120%>{turnCount} TURNS".
     * REWARD (0x279300, một lần): GetLevelRewardList -> UniversalRewardPopup tầng + 1 (rewardSource 5, closeWhenFinish false,
     *   không nút bonus, tiêu đề "<size=55%>AREA {Level} - CITY {Chapter}</size>\nREWARDS") — popup thưởng cộng hàng LÚC MỞ
     *   (BMRewardPopup); đóng -> OnFinishReceivingReward.
     */
    function win(layer, p, C, r) {
        var li = layer.levelIndex, lv = BMData.levels[li] || {}, i;
        var stars = typeof BMEconomy !== 'undefined' ? BMEconomy.winLevel(li, r.turns) : r.stars;
        stars = Math.max(1, Math.min(3, stars | 0));
        var bar = L.find(C, 'starBar/BAR'), done = L.find(C, 'starBar/completeText'), btn = L.find(C, 'rewardBtn');
        var thr = [], big = [], small = [], len = [], dur = [];
        for (i = 0; i < 3; i++) {
            thr.push(L.find(C, 'starBar/threshold' + (i ? ' (' + i + ')' : '')));
            big.push(L.find(C, 'mainStar/StarManager' + (i ? ' (' + i + ')' : '')));
            small.push(L.find(thr[i], 'StarManager (3)'));
            turnOn(layer, big[i], small[i], false);
        }
        btn.setVisible(false);
        L.setText(done, '');
        bar.setScaleX(0);
        var x0 = bar.getPositionX(), full = (thr[2].getPositionX() - x0) / 100;
        for (i = 0; i < 3; i++) {
            len.push((thr[i].getPositionX() - x0) / 100);
            dur.push(FILL_TIME * len[i] / full);
        }
        L.setText(L.find(thr[1], 'thresText'), String(lv.star2));
        L.setText(L.find(thr[2], 'thresTExt'), String(lv.star3));
        var steps = [{ d: STAR_WAIT }, { call: function () {
            layer.tw.one(bar, BMBattleFx.scale(bar, dur[stars - 1], len[stars - 1], null), 'bpBar');
        } }];
        for (i = 0; i < stars; i++) (function (k) {
            steps.push({ d: dur[k] - (k ? dur[k - 1] : 0) }, { call: function () { turnOn(layer, big[k], small[k], true); } });
        })(i);
        steps.push({ call: function () {
            btn.setVisible(true);
            L.setText(done, 'Level Completed In:\n<size=120%>' + r.turns + ' TURNS');
            // wow 05/11: REWARD bung, thở + vệt sáng; dòng số lượt bung
            if (p.closed) return;
            L.fx.pop(done, 0);
            L.fx.popup(p, { t0: 0.05, main: btn });
        } });
        layer.tw.seq(p.node, steps, 'bpStars');
        var claimed = false;
        p.bind({ OnRewardBtnClicked: function () {
            if (claimed || p.closed) return;
            claimed = true;
            claim(layer, li, lv);
        } });
    }
    /** OnRewardBtnClicked: danh sách thưởng tính MỘT lần, cộng hàng đúng một lần (popup thưởng cộng lúc mở; chưa có thì ở đây). */
    function claim(layer, li, lv) {
        var list = typeof BMEconomy !== 'undefined' ? BMEconomy.levelRewardList(li, Math.random) : [];
        var next = function () { finishReward(layer); };
        if (typeof BMRewardPopup !== 'undefined' && BMRewardPopup && BMRewardPopup.open) {
            BMRewardPopup.open(layer, { rewards: list, source: REWARD_SOURCE, bonus: false, layer: OVER_LAYER + 1,
                                        title: 'REWARDS\n<size=40%>AREA ' + lv.lv + ' - ROUTE ' + lv.ch, onClose: next });
            return;
        }
        cc.log('BMBattlePopups: chua co BMRewardPopup, ap thuong thang');
        if (typeof BMEconomy !== 'undefined') BMEconomy.applyRewards(list);
        next();
    }
    /**
     * OnFinishReceivingReward 0x279620: GetMaxUnlockedMatchLevelIndex() == 3 và cờ 15 tắt -> UniversalTutorialPopup tầng + 2
     * ("Hey, you got some monster tokens" / "These are used to upgrade your team's monsters", lời cuối bấm = ReturnHome; gốc
     * KHÔNG bật cờ 15 ở đây) — phần tutorial thuộc BMTutorial.tokenHint(done, layer), chưa có thì về thẳng; còn lại ReturnHome.
     */
    function finishReward(layer) {
        var P = BMProfile;
        if (P.maxLevelIndex() === 3 && !P.flag(FLAG_TOKEN_HINT) &&
            typeof BMTutorial !== 'undefined' && BMTutorial && BMTutorial.tokenHint) {
            BMTutorial.tokenHint(function () { returnHome(layer); }, layer);
            return;
        }
        returnHome(layer);
    }
    /**
     * Thua (Init nhánh thua): lose_reviveObj bật nếu chưa hồi sinh (MatchSceneInit.usedRevive), không thì lose_defeatObj.
     * CONTINUE? (chưa hồi sinh): SetupReviveContent 0x2789FC (nút FULL mờ x 0,5 khi hết item revive), nghe GameEvent 21.
     *   HALF REVIVE 0x279D64: chưa tải video -> thoại tầng + 1 "No video available." một nút "OK" (mood 1); có -> video:
     *     xong (OnCompleteRewardedVideo 0x27A0A8) Revive(0,25), usedRevive, isPause = false, UpdateTurnDelay, MatchState2,
     *     đóng popup; bỏ dở (OnIncompleteRewardedVideo 0x27A2A0) -> thoại "Rewarded video incomplete." nút "Retry", popup ở lại.
     *   FULL REVIVE 0x2799DC: còn item 35 -> Revive(1), trừ 1, như trên; hết -> BuyItemPopup tầng + 1.
     *   GIVE UP (0x27A4A4): tắt revive, bật defeat, ReturnHome.
     * DEFEAT! (đã hồi sinh): CONTINUE (OnHomeBtnClicked 0x27A578) = ReturnHome.
     * tk2dUITweenItem của hai nút revive bị tắt trong prefab: không co khi nhấn (press false).
     */
    function lose(layer, p, C, r) {
        var P = BMProfile, rev = L.find(C, 'Revive'), dft = L.find(C, 'Defeat');
        var full = L.find(rev, 'FULL reviveBtn (1)'), half = L.find(rev, 'half reviveBtn');
        var revive = !!r.canRevive, waiting = false, fullItem = L.find(full, 'Sprite10'), fullVideo = null;
        rev.setVisible(revive);
        dft.setVisible(!revive);
        /** Nút FULL còn dùng được qua video (việc 19): chưa dùng lượt của trận này và video đã tải. */
        function fullAd() { return !layer._bpFullAd && rewardedReady(); }
        /**
         * SetupReviveContent 0x2789FC. Việc 19: hết item mà còn lượt video thì nút vẫn sáng và icon item_2 đổi thành icon video
         * (việc 21: cùng khung + cỡ icon clapper của nút HALF, cùng chỗ Sprite10); hết cả hai mới mờ 50 %.
         */
        function setup() {
            var hasItem = P.item(P.REVIVE) > 0, ad = !hasItem && fullAd();
            spriteAlpha(full, hasItem || ad ? 255 : REVIVE_DIM);
            if (fullItem) fullItem.setVisible(hasItem || !ad);
            if (ad && !fullVideo && full) {
                var hi = L.find(half, 'Sprite10'), hd = hi && hi._def;
                fullVideo = BMArt.sprite(hd && hd.sp ? hd.sp : HALF_VIDEO[0], hd && hd.ss ? hd.ss : HALF_VIDEO[1]);
                fullVideo.setPosition(FULL_ICON[0], FULL_ICON[1]);
                full.addChild(fullVideo, 5);
            }
            if (fullVideo) fullVideo.setVisible(ad);
        }
        function revived() {
            // lỗi gốc 1: nhạc trận trở lại
            if (typeof BMSound !== 'undefined' && BMSound.crossTo) BMSound.crossTo('MatchScene');
            p.close();
        }
        function info(text, ok) { B.dialog(layer, { text: text, ok: ok, mood: 1, layer: OVER_LAYER + 1 }); }
        if (revive) {
            setup();
            B.on(B.EV.ITEM, function () { if (!p.closed) setup(); }, layer);
        }
        p.bind({
            OnGiveupBtnClicked: function () {
                if (p.closed || layer._bpHome) return;
                rev.setVisible(false);
                dft.setVisible(true);
                returnHome(layer);
            },
            OnHomeBtnClicked: function () { if (!p.closed) returnHome(layer); }
        });
        p.on(half, function () {
            if (p.closed || waiting || layer._bpHome) return;
            if (!rewardedReady()) { info('No video available.', 'OK'); return; }
            waiting = true;
            rewarded(function (ok, shown) {
                waiting = false;
                if (p.closed || layer._bpHome) return;
                if (ok) { if (layer.revive(HALF)) revived(); return; }
                if (shown) info('Rewarded video incomplete.', 'Retry');
                else info('No video available.', 'OK');
            });
        }, { press: false });
        p.on(full, function () {
            if (p.closed || waiting || layer._bpHome) return;
            if (P.item(P.REVIVE) > 0) { if (layer.revive(1)) revived(); return; }
            // việc 19: hết item -> video thưởng hồi 100 %, một lần mỗi trận; đã dùng -> BuyItemPopup (4 thẻ video) như gốc
            if (layer._bpFullAd) { buyItem(layer, OVER_LAYER + 1); return; }
            if (!rewardedReady()) { info('No video available.', 'OK'); return; }
            waiting = true;
            rewarded(function (ok, shown) {
                waiting = false;
                if (p.closed || layer._bpHome) return;
                if (ok) { layer._bpFullAd = true; if (layer.revive(1, true)) revived(); return; }
                setup();
                if (shown) info('Rewarded video incomplete.', 'Retry');
                else info('No video available.', 'OK');
            });
        }, { press: false });
    }
    /**
     * Wow 05/11 popup kết trận (khung rơi + punch như gốc): linh vật đầu (VICTORY / CONTINUE? / DEFEAT!) bung + loé + chùm
     * lấp lánh khi khung chạm đích, nội dung so le, nút chính thở + vệt sáng (FULL REVIVE / CONTINUE; REWARD thì lúc nút
     * hiện ở cuối chuỗi sao). Hồi sinh gắn video thưởng: BM không dùng cc.director.pause nên hoạt cảnh chạy bình thường.
     */
    function gameOverWow(p, WC, LC, r) {
        var F = L.fx, T0 = BM_FX.LAND, rev = L.find(LC, 'Revive'), dft = L.find(LC, 'Defeat');
        if (r.win) {
            F.head(L.find(WC, 'winIcon'), T0, { dy: -60, s: 640 });
            F.popup(p, { t0: T0 + 0.12, items: [L.find(WC, 'starBar')] });
        } else if (r.canRevive) {
            F.head(L.find(rev, 'loseIcon'), T0, { dy: -60 });
            F.popup(p, { t0: T0 + 0.12, items: [L.find(rev, 'tipsText'), L.find(rev, 'half reviveBtn'), L.find(rev, 'giveUpBtn')],
                         main: L.find(rev, 'FULL reviveBtn (1)') });
        } else {
            F.head(L.find(dft, 'loseIcon'), T0, { dy: -60 });
            F.popup(p, { t0: T0 + 0.12, items: [L.find(dft, 'tipIcon'), L.find(dft, 'tipsText')], main: L.find(dft, 'continueBtn') });
        }
    }
    /**
     * OpenTournamentGameoverPopupCmd.Execute 0x2EA77C -> Init 0x277F30: EssentialInit(true) (rơi + punch), isPause = true,
     * winContent / loseContent theo kết quả, SoundManager.Play(endgameMusic = playSceneMusic, loop) (hiện dần 1 s), sfx_win2 /
     * sfx_lose. Banner (ShowBanner / HideBanner) không thuộc phần này. r = {win, stars, turns, canRevive, levelIndex}.
     */
    function gameOver(layer, r) {
        var p = B.open(layer, 'tournamentgameoverpopup', { layer: OVER_LAYER });
        var C = p.find('frame (1)/Content'), WC = L.find(C, 'WinContent'), LC = L.find(C, 'LoseContent');
        layer.pauseMatch();
        WC.setVisible(!!r.win);
        LC.setVisible(!r.win);
        if (typeof BMSound !== 'undefined' && BMSound.fadeInMusic) BMSound.fadeInMusic('endgame', BMSound.volume());
        p.onBack = function () {};
        if (r.win) {
            sfx('sfx_win2');
            win(layer, p, WC, r);
        } else {
            sfx('sfx_lose');
            lose(layer, p, LC, r);
        }
        gameOverWow(p, WC, LC, r);
        return p;
    }

    // ------------------------------------------------------------------ hook của BMBattleLayer
    /** MatchInGameGiftManager.MeetShowGiftCondition 0x37F688: màn > 0, > 4 phút từ LIngameG, video thưởng đã tải. */
    function giftReady(li) {
        return typeof BMEconomy !== 'undefined' && !!BMEconomy.ingameGiftDue(li) && rewardedReady();
    }
    function opts(o) {
        o = o || {};
        if (o.onPause === undefined) o.onPause = function (d, layer) { pause(layer, d); };
        if (o.onItem === undefined) o.onItem = function (d, layer) { items(layer); };
        if (o.onEnd === undefined) o.onEnd = function (r, layer) { gameOver(layer, r); };
        if (o.giftReady === undefined) o.giftReady = function (li) { return giftReady(li); };
        if (o.giftAd === undefined) o.giftAd = function (done) { rewarded(function (ok) { done(!!ok); }); };
        // MatchState1_Start: curLevelIndex == 0 và cờ 13 tắt -> MatchState0_Tutorial; popup tutorial do BMTutorial dựng
        if (typeof BMTutorial !== 'undefined' && BMTutorial) {
            if (o.tutorial === undefined && BMTutorial.battleWanted) o.tutorial = BMTutorial.battleWanted();
            if (o.onTut === undefined && BMTutorial.battle) o.onTut = function (e, layer) { BMTutorial.battle(e, layer); };
        }
        return o;
    }

    return {
        opts: opts, pause: pause, items: items, buyItem: buyItem, gameOver: gameOver, rewarded: rewarded,
        rewardedReady: rewardedReady, giftReady: giftReady, interReady: interReady, returnHome: returnHome
    };
})();
