// FILE: src/jsGames/BattleMatch/BMRewardPopup.js
/**
 * BMRewardPopup — popup thưởng dùng chung của Battle Match (bản sao Battle Match 3): UniversalRewardPopup (prefab
 * universalrewardpopup: rương bật nắp, thẻ UniversalItemCard bay ra từng thẻ, nút CONTINUE / "Bonus +1" xem video) và
 * XpLevelupPopup (prefab xpleveluppopup: lên cấp người chơi), dựng từ prefab gốc (BMLayoutData) theo mã gốc
 * decompiled/_global (dẫn Lớp.Hàm + RVA). Nạp sau BMPopups / BMShopPopups / BMParks (ô UniversalItem dùng BMShopPopups.item
 * + BMParks.util.questItem); BMEconomy, BMProfile, BMParticle, BMSound, MyGameAds, CasualAds đọc lúc gọi, có kiểm typeof.
 *
 *   open(host, o)        SignalManager.OpenUniversalRewardPopup -> UniversalRewardPopup.Init 0x28CF44. host = sảnh (BMLobby)
 *                        hoặc màn trận (BMBattleLayer): cần stage, input, hy, hx (+ pushPopup); refreshTop / topZ / barPos có
 *                        thì dùng, không có thì bỏ qua. o = UniversalRewardPopupData:
 *                          rewards   [{type, id, qty}] (UniversalItemCardData: UniversalItemType, id, quantity)
 *                          source    rewardSource 0..5 (hình rương, SetRewardSource 0x28D360)
 *                          title     chữ TMP của TitleText; null / '' = ẩn TitleText
 *                          bonus     bonusCardOption: hết chuỗi mở thì hiện nút "Bonus +1" nếu video thưởng đã tải
 *                          layer     popupUILayer (mặc định 0)
 *                          onClose   onCloseCallback: chạy khi popup đóng (mọi đường đóng), TRƯỚC sự kiện 3 như ClosePopup gốc
 *                          autoClose closeWhenFinish: hết chuỗi mở thì tự đóng (gốc truyền false ở mọi chỗ gọi)
 *                        Cộng hàng NGAY LÚC MỞ, đúng một lần. Trả popup (p.rw: trạng thái — thẻ, cờ lên cấp...).
 *   xpLevelup(host, cb, layer)   XpLevelupPopup (gắn BMPopups.hooks.xpLevelup lúc nạp): lên MỘT cấp, cb() sau khi đóng.
 *   uitem(node, type, id)        UniversalItem.Init 0x289610 cho mọi UniversalItemType.
 *   ads                          quảng cáo dùng chung của tab Home / bản đồ màn (cùng cách làm BMBattlePopups):
 *                                rewardedReady(), rewarded(cb(ok, shown)), interReady(), inter(pct) — xem từng hàm.
 *   rng                          nguồn ngẫu nhiên [0, 1) (token thưởng video); test thay bằng hàm cố định.
 *
 * UniversalRewardPopup.Init 0x28CF44: EssentialInit(true) (nội dung rơi xuống + punch) -> UpdateDatabase 0x28D1DC -> SetRewardSource
 *   -> UniversalItemCardScroll.Init (thẻ i ở x = i x cardWidth 2,55 m, ContentLength = 2,55 m x số thẻ) -> continueBtn /
 *   bonusTokenBtn tắt -> TitleText (rỗng thì tắt) -> ShowBanner (clone chưa có banner) -> UnboxSequence.
 * UpdateDatabase(thẻ) 0x28D6F4 (BMEconomy.applyReward) + sự kiện theo loại: MONSTER -> chưa cờ đổi đội và quái chưa bắt thì bật
 *   cờ, sự kiện 5001 (id); KEY -> 22; GOLD -> 12; GEM -> 6; EXP -> 13 và xpLevelupFlag = mốc <= EXP; HEART -> 14; ITEM / STONE /
 *   QUEST không sự kiện. Hết danh sách: cờ đổi đội -> sự kiện 1; luôn sự kiện 15. Clone gọi thêm host.refreshTop() (có thì gọi).
 * SetRewardSource: chest_part2 về chỗ gốc; nguồn 0 / 1 / 5 -> chest_01, nắp hạ 0,12 m, chest_02; 2 -> chest_11 / 12; 3 -> 21 /
 *   22; 4 -> 31 / 32 (bộ OfficialBackgroundCollection2).
 * UnboxSequence (MoveNext 0x28EE54): closePopupEffect = false (mở có hiệu ứng, đóng tức thì); mọi thẻ Hide (ô item + cardObject
 *   tắt); 0,7 s; nắp DOLocalMoveY(gốc + 1 m, 0,3 s); 0,7 s; spawnPos = vị trí rương; thẻ i = n - 1 về 0: SetFocusCard(i, 0,15 s),
 *   chestWrapper tỉ lệ 1 + DOPunchScale((0,3, -0,3), 0,5, 10, 1), SpawnEffect(spawnPos), 1,2 s; xong: nắp DOLocalMoveY(hiện tại
 *   - 1 m, 0,15 s), nút bonus = bonusCardOption && video đã tải, CONTINUE bật, SetFocusCard((n - 1) / 2, 0,15 s).
 * UniversalItemCard.SpawnEffect 0x28BC5C: ô item ở spawnPos, tỉ lệ 0, bật, sfx_openPkb; DOScale(1,2, 0,4) chạy riêng; chuỗi
 *   DOLocalMove(gốc + 1,2 m, 0,4) -> 0,4 s -> [DOScale(1, 0,3) + DOLocalMove(gốc, 0,3)] -> 0,3 s -> [cardObject bật +
 *   matchComboEffect làm con ô item] -> thanh (nếu BarObject đang bật: thanh tỉ lệ (0, 1) ngay lúc gọi) DOScaleX(cur / req, 0,3).
 * Nút: CONTINUE (OnContinueBtnClicked 0x28E4A0): không lên cấp -> đóng; có -> XpLevelupPopup tầng + 1, đóng nó thì đóng popup
 *   thưởng. Bonus (OnBonusTokenBtnClicked 0x28DF10): video chưa tải -> chỉ log "Reward based video ad is not ready yet"; xem xong
 *   (OnFinishWatchingRewardAds 0x28E0DC) -> token thưởng (BMEconomy.bonusToken) -> UnboxOneMore; bỏ dở (OnIncompleteRewardAds
 *   0x28E3A8) -> tắt nút bonus.
 * UnboxOneMore (MoveNext 0x28E6DC): UpdateDatabase(token) (chỉ sự kiện của loại đó); CONTINUE + bonus tắt; InsertFirst (thẻ mới
 *   đứng đầu, xếp lại cả hàng; ContentLength KHÔNG cập nhật); thẻ 0 Hide; SetFocusCard(1, 0,25 s); nắp lên (0,3 s); 0,7 s;
 *   SetFocusCard(0, 0,15 s), punch, SpawnEffect; 1,0 s; nắp xuống (0,15 s), CONTINUE bật.
 * XpLevelupPopup (Init 0x2993C0, LevelupEffectSequence MoveNext 0x2995DC, OnCollectBtnClicked 0x299484, ClosePopup 0x299570):
 *   EssentialInit(false); EXP + mốc ghi lại TRƯỚC khi lên cấp, BMProfile.xpLevelUp (cấp +1, EXP - mốc, tim đầy, +1 chìa, +20 gem),
 *   sự kiện 14, 13, 6 (+ 22: SỬA 3); "<size=30%>LEVEL</size>\n{cấp}", "{EXP cũ}/{mốc}"; 4 vật (levelBg, 3 dòng upgradeReward) +
 *   nút COLLECT tắt; xpBar tỉ lệ (0, 1) DOScaleX(1, 0,5); 0,5 s; mỗi vật: bật, tỉ lệ 1,1, DOScale(1, 0,4), 0,4 s, matchComboEffect
 *   ở vật; hết thì COLLECT bật + sfx_victory. COLLECT: sfx_catch, đóng; callback chạy SAU khi đóng.
 *
 * Phím back (bản gốc không bắt back): popup thưởng = CONTINUE khi nút đang hiện (đang mở rương thì không làm gì); popup lên cấp =
 * COLLECT khi nút đang hiện.
 * Cuộn thẻ (tk2dUIScrollableArea không có mã decompile): kéo ngang trong hộp va chạm của vùng cuộn khi ContentLength > vùng
 * nhìn (4,57 m), dải [0, 2,55 m x n - 4,57 m] (BMLayout.VScroll trên trục ngang: quá đầu co giãn x0,4, thả thì trôi + bật về);
 * SetFocusCard đặt thẳng vị trí như gốc (có thể ngoài dải cuộn — gốc cũng vậy), kéo tay thì cuộn tiếp từ chỗ đang đứng.
 *
 * Lỗi bản gốc đã SỬA (đánh số chung với BMLevelMap / BMHomeTab):
 *   3. Lên cấp cộng +1 chìa (mItem17) nhưng không bắn sự kiện 22 nên đảo rương chìa tab Home và thẻ chìa tab Shop đứng số cũ tới
 *      lần nạp scene sau: XpLevelupPopup bắn thêm sự kiện 22 (KEY).
 * Giữ y gốc: nguồn 0 / 1 / 5 nắp kết thúc ở chỗ prefab (lên tới gốc + 1 m tuyệt đối rồi trừ 1 m); thẻ token thưởng video không
 * bắn sự kiện 1 / 15; thẻ QUEST không sự kiện; popup đóng bằng ChangeTabView 1001 lúc đang chờ thì bỏ luôn XpLevelupPopup.
 * Không làm: banner (ShowBanner / HideBanner), tắt tiếng trong lúc xem video (SoundManager.Mute).
 */
var BMRewardPopup = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV;
    var KEY = 'universalrewardpopup', XP_KEY = 'xpleveluppopup';
    // UniversalItemType (ENUMS)
    var T = { MONSTER: 0, ITEM: 1, KEY: 2, GOLD: 3, GEM: 4, EXP: 5, HEART: 6, QUEST: 7, STONE: 8 };
    var WHITE = '#ffffffff';
    var CARD_W = 255;                // UniversalItemCardScroll.cardWidth 2,55 m (giá trị serialize, ctor mặc định 2,5)
    // fb0911 3a (soát máy v51 "hàng thẻ thưởng tràn mép màn, lệch phải") + việc 15 SỬA LẠI (anh 09/11 "giữ như bản cũ là
    // tableview, chỉ 1 hàng thôi" — bỏ lưới nhiều hàng): MỘT hàng thẻ cỡ thật cách CARD_W như gốc. Gốc lệch vì cuối chuỗi đưa
    // thẻ (n - 1) / 2 vào tâm + không cắt vùng nhìn 4,57 m. Nay: hàng vừa bề ngang màn (trừ lề EDGE_PAD) -> CĂN GIỮA, không
    // cuộn; tràn -> thẻ 1 sát lề TRÁI, kéo ngang được cả bề ngang màn (dải hàng thẻ), mở thẻ trái -> phải, mỗi thẻ mới cuộn vừa
    // đủ cho thấy trọn (focusCard); Bonus +1 thêm thẻ vào CUỐI hàng.
    var CARD_VIS = 215, EDGE_PAD = 36;
    // fb0911 việc 20 (1) (máy v57: hàng cuộn theo thẻ mới rồi DỪNG Ở CUỐI -> thẻ 1 bị cắt ở mép trái màn): (a) <= FIT_MAX thẻ
    // tràn màn -> co cả hàng vừa bề ngang (5 thẻ x 0,816), căn giữa, không cuộn; (b) nhiều hơn -> cuộn như cũ nhưng XONG lượt
    // hiện cuộn về đầu hàng (thẻ 1 trọn, lề trái EDGE_PAD) và container nằm trong khung cắt rộng 2 x (hx - EDGE_PAD) (thẻ thò
    // ra mép có lề, không bị cắt cụt ở mép màn; dọc CLIP_H không giới hạn để quà bay từ rương lên thẻ); thêm Bonus vào hàng đã
    // co thì giữ tỉ lệ (hàng chuyển sang cuộn ở tỉ lệ đó).
    var FIT_MAX = 5, CLIP_H = 4000;
    // fb0911 việc 21 (soát máy v62, anh 10/11): hàng >= 6 thẻ về đầu thì 4 thẻ trọn, thẻ 5 KHUẤT HẲN sau lề cắt -> không biết còn
    // quà bên phải. Hàng cuộn co K_SCROLL 0,9: 4 thẻ trọn + thẻ 5 ló 46 % ở mép phải (3 x 229,5 + 193,5 + 36 + 90 = 1008), thẻ 1
    // vẫn sát lề trái 36; mũi tên trắng (sprite mũi tên hai bên đảo sảnh Journey icon_notice_slide_arrow_white 123 x 48: quay 90,
    // lật Y = chiều) nhấp nháy nhẹ NGOÀI khung cắt, giữa lề 36 (x = ±(lim + ARROW_OUT) = ±518, cỡ 36 x 62 -> không đè thẻ): '›'
    // phải khi chưa cuộn hết, '‹' trái khi đầu hàng khuất. <= 5 thẻ giữ nguyên (không cuộn, không mũi tên).
    var K_SCROLL = 0.9;
    var ARROW_FR = 'OfficialSpriteCollection/icon_notice_slide_arrow_white', ARROW_S = [0.5, 0.75], ARROW_ROT = 90, ARROW_OUT = 14;
    var ARROW_BLINK = [0.45, 110];     // mỗi chiều 0,45 s, mờ tới alpha 110
    // việc 15 (anh "gui daily rewards: title cho cao hơn"): tiêu đề (DAILY REWARD n + dòng phụ / REWARDS) cách mép trên màn
    // TITLE_TOP (ruy băng còn ~115 px tới mép = vùng an toàn tai thỏ); máy thấp hơn 16:9 giữ chỗ prefab (+681,2)
    var TITLE_TOP = 205;
    var VIS_LEN = 457;               // tk2dUIScrollableArea của UniversalScrollArea (1): visibleAreaLength 4,57 m
    var KEY_REQ = 3;                 // MatchConstants.keyreqperchest
    var TOKEN_REQ = 3;               // MatchConstants.tokenreqperlv (quái đã bắt)
    var FOCUS_TAG = 7391;
    var SRC_DIR = 'OfficialBackgroundCollection2/';
    // SetRewardSource: rewardSource -> [rương, nắp]; 0 / 1 / 5 dùng chest_01 / chest_02 và hạ nắp 0,12 m
    var SOURCE = { 0: ['chest_01', 'chest_02', -12], 1: ['chest_01', 'chest_02', -12], 5: ['chest_01', 'chest_02', -12],
                   2: ['chest_11', 'chest_12', 0], 3: ['chest_21', 'chest_22', 0], 4: ['chest_31', 'chest_32', 0] };
    var FX_PICK = 'universalrewardpopup/UniversalRewardPopup/content/chestWrapper/2D_PickItem_01';
    var FX_COMBO = 'matchComboEffect';               // LevelDesignData.matchComboEffect
    // Reskin (mockup bm_m_daily, anh 03/11 "rương mở nắp rất fake", "chưa có hiệu ứng quà bay ra từ rương"): mở nắp = thân rương
    // đổi sang ảnh rương MỞ (nắp ngả ra sau bản lề, '<thân>_open', tâm = tâm thân) + ẩn nắp rời + chùm sáng dlRays toả từ
    // miệng rương; đóng = trả lại. Quà bay ra từ MIỆNG rương (tâm thân + MOUTH) theo đường vồng cung (jumpTo cao ARC) rồi
    // mới về thẻ, kèm tia lấp lánh ở miệng rương mỗi món.
    var MOUTH = 150, ARC = 170;
    // anh 04/11 "quà phải bay từ TRONG rương ra": món quà mọc lên từ LÒNG rương — khung cắt (chestWrapper) chỉ chừa phần trên vành
    // trước (RIM = tâm thân + MOUTH - RIM_DROP), quà bắt đầu khuất dưới vành, trồi lên EMERGE_T giây tới trên miệng EMERGE_UP
    // rồi mới về lại thẻ và bay vồng cung như cũ
    var RIM_DROP = 25, EMERGE_T = 0.3, EMERGE_UP = 70;
    // XpLevelupPopupManager.spawnObjs (serialize): levelBg rồi ba dòng upgradeReward
    var XP_SPAWN = ['Content/levelBg', 'Content/upgradeReward', 'Content/upgradeReward (1)', 'Content/upgradeReward (2)'];
    var FLAG_NO_ADS = 19;            // GameEventFlag.RemoveAds
    var INTER_GAP = 3;               // GameAds.IsInterstitialLoaded: > 3 phút từ LAST_INTER_TIME
    var COLORS = BMData.design.colors, ELE_BG = BMData.design.eleBg;

    var api = { T: T, CARD_W: CARD_W, CARD_VIS: CARD_VIS, EDGE_PAD: EDGE_PAD, TITLE_TOP: TITLE_TOP, VIS_LEN: VIS_LEN, SOURCE: SOURCE, FX_PICK: FX_PICK, FX_COMBO: FX_COMBO, XP_SPAWN: XP_SPAWN };
    api.rng = Math.random;

    // ------------------------------------------------------------------ tiện ích
    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }   // ease mặc định DOTween (OutQuad)
    function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    function sound(n) { if (typeof BMSound !== 'undefined' && BMSound.play) BMSound.play(n); }
    function hex(c) {
        return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16),
                c.length >= 9 ? parseInt(c.substr(7, 2), 16) : 255];
    }
    /** tk2dBaseSprite.color = c ('#rrggbbaa'): màu + alpha lên hình của node (giữ lại ở node._col). */
    function paint(node, c) {
        if (!node) return;
        node._col = c;
        var v = node._vis, k = hex(c);
        if (!v) return;
        v.setColor(cc.color(k[0], k[1], k[2]));
        v.setOpacity(k[3]);
    }
    /** TMP_Text.color. */
    function tcol(node, c) { if (node && node._txt && node._txt.setTextColor) node._txt.setTextColor(c); }
    function show(node, on) { if (node) node.setVisible(!!on); }
    /** Gốc toạ độ của node trên host.stage. */
    function stagePos(host, node) { return host.stage.convertToNodeSpace(node.convertToWorldSpace(cc.p(0, 0))); }
    function fx(name, parent, x, y, z) {
        if (typeof BMParticle === 'undefined' || !parent) return null;
        try { return BMParticle.play(name, parent, x, y, { z: z }); } catch (e) { cc.log('BMRewardPopup fx: ' + e); return null; }
    }
    /** Điểm màn pt nằm trong hộp va chạm gốc (_hit) của node. */
    /** fb0911 việc 15: dải hàng thẻ (cao theo vùng chạm của khung cuộn, ngang = cả màn) — kéo cuộn ở mọi chỗ trên hàng. */
    function inRow(node, pt) {
        var h = node && node._hit;
        if (!h || !L.shown(node)) return false;
        return Math.abs(node.convertToNodeSpace(pt).y - h[1]) <= h[3] / 2;
    }

    // ------------------------------------------------------------------ quảng cáo (cùng cách BMBattlePopups)
    function ads() {
        try { return typeof MyGameAds !== 'undefined' ? MyGameAds.getInstance() : null; } catch (e) { return null; }
    }
    api.ads = {
        /** GameAds.IsRewardBasedVideoLoaded 0x33A870. */
        rewardedReady: function () {
            var a = ads();
            try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
        },
        /**
         * Xem video thưởng: cb(true, true) có thưởng, cb(false, true) bỏ dở, cb(false, false) không mở được. Luôn gọi cb đúng
         * một lần; video đã chiếu thì về qua CasualAds.afterAd (chờ GL dựng lại surface).
         */
        rewarded: function (cb) {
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
        },
        /** GameAds.IsInterstitialLoaded 0x33D22C: chưa mua remove_ads (cờ 19), > 3 phút từ LAST_INTER_TIME, có hàng. */
        interReady: function () {
            var P = BMProfile, a;
            if (P.flag(FLAG_NO_ADS) || !(P.minutesSince(P.interTime()) > INTER_GAP)) return false;
            a = ads();
            try { return !!(a && a.isGameAdsReady()); } catch (e) { return false; }
        },
        /**
         * IsInterstitialLoaded && Random.Range(0, 100) < pct -> ShowInterstitial (qua CasualAds.roundEnded như hết ván, ghi
         * LAST_INTER_TIME — lỗi 2 của BMBattlePopups). Trả true nếu đã xin chiếu.
         */
        inter: function (pct) {
            if (!api.ads.interReady() || !(api.rng() * 100 < pct) || typeof CasualAds === 'undefined' || !CasualAds.roundEnded) {
                return false;
            }
            BMProfile.setInterTime();
            CasualAds.roundEnded(function () {});
            return true;
        }
    };

    // ------------------------------------------------------------------ UniversalItem
    /**
     * UniversalItem.Init 0x289610: tắt itemSprite / tokenItem / lồng; MONSTER -> tokenItem "PokemonCollection/p{id}" + sao
     * (BMShopPopups.item); QUEST -> lồng + quái park theo tier (BMParks.util.questItem); còn lại -> itemSprite itemToSpriteName[id].
     */
    function uitem(node, type, id) {
        if (!node) return node;
        if (type === T.QUEST) {
            if (typeof BMParks !== 'undefined' && BMParks.util) return BMParks.util.questItem(node, id);
            L.quiet(function () {
                ['itemSprite', 'tokenItem', 'monsterQuestCage'].forEach(function (k) { show(L.find(node, 'scaleWrapper/' + k), false); });
            });
            return node;
        }
        if (typeof BMShopPopups !== 'undefined' && BMShopPopups.item) return BMShopPopups.item(node, type, id);
        if (type !== T.MONSTER) return B.item(node, id);
        var sw = L.find(node, 'scaleWrapper'), tk = L.find(sw, 'tokenItem');
        show(L.find(sw, 'itemSprite'), false);
        show(L.find(sw, 'monsterQuestCage'), false);
        if (tk) { tk.setVisible(true); B.setSprite(tk, 'PokemonCollection/p' + id); paint(tk, WHITE); }
        return node;
    }
    api.uitem = uitem;

    // ------------------------------------------------------------------ UniversalItemCard
    function Card(node) {
        var f = function (s) { return L.find(node, s); };
        this.node = node;
        this.item = f('UniversalItem');
        this.obj = f('cardObject');
        this.upper = f('cardObject/upperText');
        this.middle = f('cardObject/middleText');
        this.lower = f('cardObject/lowerText');
        this.big = f('cardObject/bigText');
        this.mul = f('cardObject/mulText');
        this.bar = f('cardObject/BarObject');
        this.wrap = f('cardObject/BarObject/healthBarWrapper');
        this.barSpr = f('cardObject/BarObject/healthBarWrapper/healthBar');
        this.hl = f('cardObject/BarObject/barHighlight');
        // isInited: originalItemLPos
        this.ix = this.item ? this.item.getPositionX() : 0;
        this.iy = this.item ? this.item.getPositionY() : 0;
        // việc 20 (2): hàng lowerText (-214,6) là hàng hai đinh vàng góc dưới thẻ dl_card -> "OWNED: n" (ITEM / STONE, không
        // có thanh) lên dòng tên (y middleText); thẻ có thanh giữ chỗ gốc
        this.ly = this.lower ? this.lower.getPositionY() : 0;
        this.my = this.middle ? this.middle.getPositionY() : this.ly;
        this.cur = 0; this.req = 0; this.r = null;
    }
    Card.prototype = {
        /** UniversalItemCard.Init 0x28A0C8. */
        init: function (r) {
            var it = this.item, D = BMData, P = BMProfile, q = r.qty, c, req;
            this.r = r;
            uitem(it, r.type, r.id);
            if (it) {
                it.stopAllActions();
                it.setScale(1, 1);
                it.setPosition(this.ix, this.iy);
                it.setVisible(true);
            }
            show(this.obj, true);
            show(this.mul, false); show(this.middle, false); show(this.lower, false); show(this.big, false);
            show(this.bar, false); show(this.hl, false);
            if (this.lower) this.lower.setPositionY(this.ly);
            switch (r.type) {
                case T.MONSTER:
                    // GetElementColor: elementBgColor theo hệ của quái (thanh token); việc 20 (3): tên quái KHÔNG tô màu hệ nữa
                    // (xanh / tím / xanh lá trên thẻ xanh đậm khó đọc) — trắng viền tối dày (bm_layout.py), hệ còn ở thanh
                    c = D.match[r.id] ? ELE_BG[D.match[r.id].ele] || WHITE : WHITE;
                    tcol(this.upper, WHITE);
                    L.setText(this.upper, 'TOKEN');
                    show(this.middle, true);
                    L.setText(this.middle, D.monsters[r.id] ? D.monsters[r.id].name : '');
                    tcol(this.middle, WHITE);
                    show(this.bar, true);
                    show(this.lower, true);
                    req = P.isCaught(r.id) ? TOKEN_REQ : (typeof BMEconomy !== 'undefined' ? BMEconomy.unlockTokens(r.id) : TOKEN_REQ);
                    this.bars(c, P.tokens(r.id), req);
                    this.mulText(q);
                    break;
                case T.ITEM:
                    // GetCorespondingEnumAToB(22, id, 1): đồ trang trí 22..29 -> hệ 1..8 (gốc tô nhãn màu hệ ELE_BG[id - 21];
                    // việc 20 (2): trắng — vàng / xanh lá trên thẻ xanh đậm khó đọc, hệ còn thấy ở hình đồ trang trí)
                    tcol(this.upper, WHITE);
                    L.setText(this.upper, 'RANCH DECO');
                    this.owned(P.item(r.id));
                    this.mulText(q);
                    break;
                case T.KEY:
                    tcol(this.upper, COLORS.goldColor);
                    L.setText(this.upper, 'KEY');
                    show(this.bar, true);
                    show(this.lower, true);
                    this.bars(COLORS.goldColor, P.item(P.KEY_ITEM), KEY_REQ);
                    this.mulText(q);
                    break;
                case T.GOLD: this.bigText('GOLD', COLORS.goldColor, String(q)); break;
                case T.GEM: this.bigText('GEM', COLORS.gemColor, String(q)); break;
                case T.EXP: this.bigText('EXP', COLORS.expColor, String(q)); break;
                case T.HEART: this.bigText('HEART', COLORS.expColor, '+' + q); break;
                case T.QUEST: this.bigText('RANCH QUEST', WHITE, '+' + q); break;
                case T.STONE:
                    tcol(this.upper, WHITE);
                    L.setText(this.upper, 'ENHANCE STONE');
                    this.owned(P.item(r.id));
                    this.mulText(q);
                    break;
            }
        },
        /** "OWNED: n" (ITEM / STONE): việc 20 (2) — dòng tên (y middleText), không đè hai đinh vàng hàng dưới. */
        owned: function (n) {
            show(this.lower, true);
            if (this.lower) this.lower.setPositionY(this.my);
            L.setText(this.lower, 'OWNED: ' + n);
        },
        bars: function (c, cur, req) {
            this.cur = cur; this.req = req;
            paint(this.barSpr, c);
            if (this.wrap) this.wrap.setScale(clamp01(cur / req), 1);
            L.setText(this.lower, cur + '/' + req);
            show(this.hl, req <= cur);
        },
        bigText: function (up, c, s) {
            tcol(this.upper, WHITE);
            L.setText(this.upper, up);
            show(this.big, true);
            tcol(this.big, c);
            L.setText(this.big, s);
        },
        mulText: function (q) {
            if (q < 2) return;
            show(this.mul, true);
            L.setText(this.mul, 'x' + q);
        },
        /** Hide 0x28BBE4. */
        hide: function () { show(this.item, false); show(this.obj, false); },
        /** SpawnEffect 0x28BC5C: wp = spawnPos (điểm màn); st (có chestWrapper) = trồi từ lòng rương trước (_emerge). */
        spawn: function (wp, st) {
            var it = this.item, self = this, acts;
            if (!it) return;
            if (st && st.wrap && !this._emerging) { this._emerge(wp, st); return; }
            var lp = this.node.convertToNodeSpace(wp);
            it.stopAllActions();
            if (!this._emerging) {
                it.setPosition(lp.x, lp.y + MOUTH);
                it.setScale(0.35, 0.35);
                sound('sfx_openPkb');
            }
            var em = !!this._emerging;     // đã trồi (mất EMERGE_T): nghỉ trên thẻ ngắn lại, tổng vẫn 1,2 s như gốc
            this._emerging = false;
            it.setVisible(true);
            it.runAction(oq(cc.scaleTo(0.45, 1.2, 1.2)));
            acts = [cc.jumpTo(0.45, cc.p(this.ix, this.iy + 120), ARC, 1), cc.delayTime(em ? 0.35 - EMERGE_T + 0.1 : 0.35), cc.callFunc(function () {
                it.runAction(oq(cc.scaleTo(0.3, 1, 1)));
                it.runAction(oq(cc.moveTo(0.3, self.ix, self.iy)));
            }), cc.delayTime(0.3), cc.callFunc(function () {
                show(self.obj, true);
                fx(FX_COMBO, it, 0, 0, 1000);
            })];
            if (this.bar && this.bar.isVisible() && this.wrap) {
                this.wrap.setScale(0, 1);
                acts.push(cc.callFunc(function () { self.wrap.runAction(oq(cc.scaleTo(0.3, clamp01(self.cur / self.req), 1))); }));
            }
            it.runAction(cc.sequence(acts));
        },
        /**
         * Quà trồi từ lòng rương: vật chuyển tạm vào khung cắt của chestWrapper (trước thân rương, sau nắp rời), đặt dưới vành
         * trước, lên EMERGE_T giây; xong trả về thẻ đúng chỗ đang đứng trên màn rồi spawn tiếp (vồng cung về thẻ).
         */
        _emerge: function (wp, st) {
            var it = this.item, self = this, home = this.node, z0 = it.getLocalZOrder(), rim = MOUTH - RIM_DROP;
            var cn = st.emergeClip;
            if (!cn) cn = st.emergeClip = L.clip(st.wrap, -450, rim, 900, 1400, 100);
            it.stopAllActions();
            it.retain();
            it.removeFromParent(false);
            cn.addChild(it, 0);
            it.release();
            it.setPosition(0, rim - 110);
            it.setScale(0.6, 0.6);
            it.setVisible(true);
            sound('sfx_openPkb');
            it.runAction(oq(cc.scaleTo(EMERGE_T, 0.85, 0.85)));
            it.runAction(cc.sequence(oq(cc.moveTo(EMERGE_T, 0, MOUTH + EMERGE_UP)),
                cc.callFunc(function () {
                    var w = it.getParent().convertToWorldSpace(it.getPosition()), s = it.getScaleX();
                    it.retain();
                    it.removeFromParent(false);
                    home.addChild(it, z0);
                    it.release();
                    it.setPosition(home.convertToNodeSpace(w));
                    it.setScale(s, s);
                    self._emerging = true;
                    self.spawn(wp);
                })));
        }
    };
    api.Card = Card;

    // ------------------------------------------------------------------ UniversalRewardPopup
    /** UpdateDatabase(thẻ) 0x28D6F4: áp một thẻ + sự kiện của loại đó. */
    function creditOne(st, r) {
        var up = typeof BMEconomy !== 'undefined' ? BMEconomy.applyReward(r) : false;
        switch (r.type) {
            case T.MONSTER:
                if (!st.team && !BMProfile.isCaught(r.id)) st.team = true;
                B.trigger(EV.TEAM_INFO, r.id);
                break;
            case T.KEY: B.trigger(EV.KEY); break;
            case T.GOLD: B.trigger(EV.GOLD); break;
            case T.GEM: B.trigger(EV.GEM); break;
            case T.EXP: st.xp = !!up; B.trigger(EV.EXP); break;
            case T.HEART: B.trigger(EV.HEART); break;
        }
    }
    /** UpdateDatabase() 0x28D1DC: cả danh sách, rồi sự kiện 1 (có quái chưa bắt) và 15. */
    function credit(st, list) {
        st.team = false;
        for (var i = 0; i < list.length; i++) creditOne(st, list[i]);
        if (st.team) B.trigger(EV.CHANGE_TEAM);
        B.trigger(EV.UPDATE_PARK);
        if (st.host.refreshTop) st.host.refreshTop();
    }
    /** SetRewardSource 0x28D360. */
    function setSource(st, src) {
        var p2 = st.part2, s = SOURCE[src];
        if (p2) p2.setPosition(st.p2x, st.p2y);
        st.src = s;
        if (!s) return;
        if (st.chest) B.setSprite(st.chest, SRC_DIR + s[0]);
        if (p2) {
            p2.setPositionY(p2.getPositionY() + s[2]);
            B.setSprite(p2, SRC_DIR + s[1]);
        }
    }
    /**
     * UniversalItemCardScroll.SetFocusCard 0x28CDA0 (gốc: container = gốc - i x cardWidth = thẻ i vào tâm). fb0911 việc 15:
     * hàng tràn màn thì cuộn ÍT NHẤT cho thẻ i thấy trọn trong lề, kẹp trong [st.xe, st.xs]; hàng căn giữa thì đứng yên.
     */
    function focusCard(st, i, dur) {
        var c = st.cont;
        if (!c || !(st.max > 0) || !st.row) return;
        st.vsOn = false;
        c.stopActionByTag(FOCUS_TAG);
        var x = c.getPositionX(), cx = i * (st.pitch || CARD_W);
        x = Math.max(st.row[0] - cx, Math.min(st.row[1] - cx, x));
        x = Math.max(st.xe, Math.min(st.xs, x));
        if (!(dur > 0)) { c.setPositionX(x); arrowsTick(st); return; }
        var a = oq(cc.moveTo(dur, x, c.getPositionY()));
        a.setTag(FOCUS_TAG);
        c.runAction(a);
    }
    /** Thẻ mới dựng từ thẻ mẫu, cùng cha (ObjectPool.Spawn(cardPrefab, container)). */
    function addCard(st) {
        var s = st.sample, k = L.build(s._def, {});
        st.cont.addChild(k, L.zOrder(s._def));
        return new Card(k);
    }
    /** UniversalItemCardScroll.Init 0x28C56C. */
    function initCards(st, list) {
        var i;
        while (st.all.length < list.length) st.all.push(addCard(st));
        for (i = list.length; i < st.all.length; i++) show(st.all[i].node, false);
        st.cards = st.all.slice(0, list.length);
        for (i = 0; i < st.cards.length; i++) {
            show(st.cards[i].node, true);
            st.cards[i].node.setPosition(i * CARD_W, 0);
            st.cards[i].init(list[i]);
        }
        layoutRow(st, false);
    }
    /**
     * fb0911 việc 15: một hàng (xem CARD_VIS). Thẻ i ở x = i x CARD_W trong container; st.xs = x container lúc đầu (căn giữa,
     * hoặc thẻ 1 sát lề trái), st.xe = x khi cuộn hết (thẻ cuối sát lề phải), st.max = độ dài cuộn (0 = không cuộn), st.row =
     * khoảng x tâm thẻ thấy trọn. keep: giữ chỗ cuộn hiện tại (kẹp lại) — thêm thẻ Bonus khi đang xem.
     */
    function layoutRow(st, keep) {
        var n = st.cards.length, i, c = st.cont;
        if (!n || !c) return;
        var hx = (st.host && st.host.hx) || L.hx(), lim = hx - EDGE_PAD, room = 2 * lim;
        var wc1 = (n - 1) * CARD_W + CARD_VIS;
        // việc 20 (1): <= FIT_MAX thẻ tràn màn -> co cả hàng cho vừa; đã co thì giữ tỉ lệ khi thêm thẻ Bonus (keep);
        // việc 21: hàng cuộn (> FIT_MAX) co K_SCROLL để thẻ 5 ló ở mép phải
        var k = keep && st.k ? st.k : (n <= FIT_MAX ? (wc1 > room ? room / wc1 : 1) : K_SCROLL);
        st.k = k;
        st.pitch = CARD_W * k;
        var half = CARD_VIS * k / 2, wc = wc1 * k;
        for (i = 0; i < n; i++) {
            st.cards[i].node.setScale(k);
            st.cards[i].node.setPosition(i * st.pitch, 0);
        }
        c.stopActionByTag(FOCUS_TAG);
        st.row = [-lim + half, lim - half];
        if (wc <= room + 0.5) {
            st.xs = st.xe = -(n - 1) * st.pitch / 2;
            st.max = 0;
        } else {
            st.xs = -lim + half;
            st.xe = st.xs - (wc - room);
            st.max = wc - room;
        }
        c.setPositionX(keep && st.max > 0 ? Math.max(st.xe, Math.min(st.xs, c.getPositionX())) : st.xs);
        st.vsOn = false;
        rowClip(st, lim);
        rowArrows(st, lim);
        arrowsTick(st);
    }
    /**
     * việc 21: hai mũi tên trắng ngoài hai mép khung cắt (con của vùng cuộn, trong lề 36, trên thẻ), dựng một lần khi hàng bắt đầu
     * cuộn; nhấp nháy nhẹ (fade). Chiều như mũi tên đảo Journey: cùng khung, quay ARROW_ROT, lật Y (ss âm) cho '›' — quay + lật đặt
     * ngay trên sprite (không node bọc).
     */
    function rowArrows(st, lim) {
        var a = st.area, c = st.cont;
        if (!a || !c || !(st.max > 0) || st.arrows) return;
        var z = (c._def ? L.zOrder(c._def) : 0) + 1, y = c.getPositionY();
        function one(dir, x) {
            var sp = BMArt.sprite(ARROW_FR, [ARROW_S[0], ARROW_S[1] * dir]);
            sp.setRotation(ARROW_ROT);
            sp.setPosition(x, y);
            sp.setVisible(false);
            a.addChild(sp, z);
            sp.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(ARROW_BLINK[0], ARROW_BLINK[1]), cc.fadeTo(ARROW_BLINK[0], 255))));
            return sp;
        }
        st.arrows = { l: one(1, -lim - ARROW_OUT), r: one(-1, lim + ARROW_OUT) };
    }
    /** '›' hiện khi chưa cuộn tới cuối (x > xe), '‹' khi đầu hàng khuất (x < xs); hàng không cuộn thì ẩn cả hai. */
    function arrowsTick(st) {
        var a = st.arrows, c = st.cont;
        if (!a || !c) return;
        var x = c.getPositionX(), on = st.max > 0;
        a.r.setVisible(on && x > st.xe + 2);
        a.l.setVisible(on && x < st.xs - 2);
    }
    /**
     * việc 20 (1): hàng cuộn nằm trong khung cắt rộng 2 x lim (lề EDGE_PAD hai bên) — thẻ thò ra mép có lề, không cắt cụt ở mép
     * màn; dọc CLIP_H không giới hạn (quà bay từ rương dưới lên). Dựng một lần khi hàng bắt đầu cuộn, container chuyển vào.
     */
    function rowClip(st, lim) {
        var c = st.cont, a = st.area;
        if (!c || !a || !(st.max > 0) || st.clip) return;
        var cn = L.clip(a, -lim, -CLIP_H / 2, 2 * lim, CLIP_H, c._def ? L.zOrder(c._def) : 0);
        c.retain();
        c.removeFromParent(false);
        cn.addChild(c, 0);
        c.release();
        st.clip = cn;
    }
    /** chestWrapper về tỉ lệ 1 + DOPunchScale((0,3, -0,3), 0,5, 10, 1). */
    function punchChest(st) {
        if (!st.wrap) return;
        // punch đang chạy dở thì BMLayout.punchScale tự trả về tỉ lệ gốc (= 1) trước
        if (!st.wrap._pb) st.wrap.setScale(1, 1);
        L.punchScale(st.wrap, 0.3, -0.3, 0.5, 10, 1);
    }
    function spawnPos(st) { return st.chest ? st.chest.convertToWorldSpace(cc.p(0, 0)) : cc.p(0, 0); }
    /** Chùm sáng sau rương: hiện dần + nhịp phóng nhẹ (RepeatForever ngoài cùng, chạy riêng trên node), tắt thì mờ rồi ẩn. */
    function rays(st, on) {
        var r = st.rays, v = r && (r._vis || r);
        if (!r) return;
        r.stopAllActions();
        v.stopAllActions();
        if (on) {
            r.setVisible(true);
            r.setScale(1, 1);
            v.setOpacity(0);
            v.runAction(cc.fadeTo(0.25, 255));
            r.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.8, 1.06, 1.06), cc.scaleTo(0.8, 1, 1))));
        } else {
            v.runAction(cc.sequence(cc.fadeTo(0.15, 0), cc.callFunc(function () { r.setVisible(false); })));
        }
    }
    /** Mở nắp (gốc: nắp DOLocalMoveY lên 1 m trong dur): thân -> ảnh rương mở, nắp rời ẩn, chùm sáng hiện. */
    function lidUp(st) {
        if (st.src && st.chest) B.setSprite(st.chest, SRC_DIR + st.src[0] + '_open');
        show(st.part2, false);
        rays(st, true);
    }
    /** Đóng nắp (gốc: nắp xuống 1 m trong 0,15 s): trả thân + nắp rời, tắt chùm sáng. */
    function lidDown(st) {
        if (st.src && st.chest) B.setSprite(st.chest, SRC_DIR + st.src[0]);
        show(st.part2, true);
        rays(st, false);
    }
    function mouthFx(st) { if (st.wrap) fx(FX_COMBO, st.wrap, 0, MOUTH, 50); }
    /** UnboxSequence (MoveNext 0x28EE54). */
    function unbox(p, st) {
        var n = st.cards.length, steps = [cc.delayTime(0.7), cc.callFunc(function () { lidUp(st, 0.3); }), cc.delayTime(0.7)], i;
        p.fx = false;                     // closePopupEffect = false: mở có hiệu ứng, đóng tức thì
        for (i = 0; i < n; i++) st.cards[i].hide();
        steps.push(cc.callFunc(function () { st.spawn = spawnPos(st); }));
        // fb0911 việc 15: mở thẻ TRÁI -> PHẢI (gốc chạy từ thẻ cuối về thẻ 0 = hàng hiện từ phải sang)
        st.shown = [];
        for (i = 0; i < n; i++) (function (k) {
            steps.push(cc.callFunc(function () {
                focusCard(st, k, 0.15);
                punchChest(st);
                mouthFx(st);
                st.shown.push(k);
                st.cards[k].spawn(st.spawn, st);
            }), cc.delayTime(1.2));
        })(i);
        steps.push(cc.callFunc(function () {
            lidDown(st);
            if (st.o.autoClose) { p.close(); return; }
            show(st.bonusBtn, !!st.o.bonus && api.ads.rewardedReady());
            show(st.contBtn, true);
            wowBtns(st);
            // việc 20 (1): xong lượt hiện cuộn về ĐẦU hàng (thẻ 1 trọn, lề trái) — gốc focusCard((n - 1) / 2) = thẻ giữa vào
            // tâm (hàng ít thẻ lệch phải), việc 15 đứng ở cuối (thẻ 1 bị cắt mép trái)
            focusCard(st, 0, 0.35);
            st.opened = true;
        }));
        p.node.runAction(cc.sequence(steps));
    }
    /** UnboxOneMore (MoveNext 0x28E6DC). */
    function oneMore(p, st, r) {
        creditOne(st, r);
        if (st.host.refreshTop) st.host.refreshTop();
        show(st.contBtn, false);
        show(st.bonusBtn, false);
        // UniversalItemCardScroll.InsertFirst 0x28CB34 (gốc: thẻ mới đứng ĐẦU hàng). fb0911 việc 15: thứ tự trái -> phải nên thẻ
        // Bonus vào CUỐI hàng, cuộn tới nó
        var c = addCard(st), last = st.cards.length;
        st.all.splice(last, 0, c);
        st.cards.push(c);
        show(c.node, true);
        c.init(r);
        layoutRow(st, true);
        c.hide();
        focusCard(st, last, 0.25);
        lidUp(st, 0.3);
        p.node.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () {
            var wp = spawnPos(st);
            focusCard(st, last, 0.15);
            if (st.shown) st.shown.push(last);
            punchChest(st);
            mouthFx(st);
            c.spawn(wp, st);
        }), cc.delayTime(1.0), cc.callFunc(function () {
            lidDown(st);
            show(st.contBtn, true);
            wowBtns(st);
        })));
    }
    /**
     * Wow 05/11: CONTINUE / Bonus +1 vừa hiện thì bung (so le), CONTINUE thở + vệt sáng quét, Bonus thở nhẹ hơn. Vệt sáng
     * dựng một lần (UnboxOneMore hiện lại nút).
     */
    function wowBtns(st) {
        var F = L.fx;
        F.pop(st.contBtn, 0);
        F.breathe(st.contBtn, 0.35);
        if (!st.shine) st.shine = F.shine(st.contBtn, { delay: 0.6 }) || true;
        if (st.bonusBtn && st.bonusBtn.isVisible()) {
            F.pop(st.bonusBtn, BM_FX.STEP);
            F.breathe(st.bonusBtn, 0.6, 1.03, 1.6);
        }
    }

    function open(host, o) {
        o = o || {};
        var list = (o.rewards || []).slice(), layer = o.layer === undefined ? 0 : o.layer;
        var p = B.open(host, KEY, { layer: layer, effect: true });
        var f = function (s) { return p.find(s); };
        var st = {
            host: host, o: o, layer: layer, list: list, xp: false, team: false, opened: false, xpOpen: false, busy: false,
            wrap: f('content/chestWrapper'), chest: f('content/chestWrapper/chest'), part2: f('content/chestWrapper/chest_part2'),
            area: f('content/UniversalScrollArea (1)'), cont: f('content/UniversalScrollArea (1)/container'),
            sample: f('content/UniversalScrollArea (1)/container/UniversalItemCard (1)'),
            contBtn: f('content/continueBtn'), bonusBtn: f('content/BonusCardBtn'), title: f('content/TitleText'),
            rays: f('content/chestWrapper/dlRays'), src: null,
            all: [], cards: [], max: 0, vsOn: false, spawn: null, pick: null
        };
        p.rw = st;
        // nền BG_daily (FullLayoutScaler) phủ kín máy dài hơn 16:9
        L.cover(p.node, host.hy, (host.hx || L.hx()) * 2);
        st.p2x = st.part2 ? st.part2.getPositionX() : 0;
        st.p2y = st.part2 ? st.part2.getPositionY() : 0;
        st.x0 = st.cont ? st.cont.getPositionX() : 0;
        if (st.sample) st.all.push(new Card(st.sample));
        credit(st, list);
        setSource(st, o.source);
        if (st.cont && st.sample) initCards(st, list);
        show(st.contBtn, false);
        show(st.bonusBtn, false);
        // mở trên trận (banner đáy đang gắn): CONTINUE / Bonus / rương né banner cùng một khoảng (BMBattleLayer.bannerLift)
        if (host.bannerLift) host.bannerLift([st.contBtn, st.bonusBtn, st.wrap], p.content && p._cy !== undefined ? { n: p.content, y: p._cy } : null);
        if (o.title) { show(st.title, true); L.setText(st.title, o.title); } else show(st.title, false);
        // việc 15: tiêu đề cách mép trên TITLE_TOP (máy dài theo mép trên; không thấp hơn chỗ prefab)
        if (st.title && st.title._def && st.title._def.p) st.title.setPositionY(Math.max(st.title._def.p[1], (host.hy || 960) - L.safeTop() - TITLE_TOP));   // iOS: thêm tai thỏ
        // wow 05/11: tiêu đề (DAILY REWARD / REWARDS) bung + loé + chùm lấp lánh khi khung rơi xong
        if (o.title) L.fx.head(st.title, BM_FX.LAND, { s: 640, r: 300 });
        // hạt 2D_PickItem_01 đặt sẵn trong prefab (playOnAwake): BMLayout không tự chạy hạt
        var pk = f('content/chestWrapper/2D_PickItem_01');
        if (pk) st.pick = fx(FX_PICK, st.wrap, pk.getPositionX(), pk.getPositionY(), L.zOrder(pk._def));
        // cuộn ngang các thẻ: BMLayout.VScroll trên trục x (proxy: y của proxy = -x của container)
        // fb0911 việc 15: vị trí cuộn = st.xs - x container (0 = thẻ 1 sát lề trái, st.max = thẻ cuối sát lề phải)
        var cont = st.cont, proxy = {
            getPositionY: function () { return cont ? (st.xs || 0) - cont.getPositionX() : 0; },
            setPositionY: function (v) { if (cont) cont.setPositionX((st.xs || 0) - v); },
            getPositionX: function () { return 0; },
            stopAllActions: function () { if (cont) cont.stopAllActions(); },
            runAction: function () {}
        };
        var vs = st.vs = new L.VScroll(proxy, function () { return st.max; }, (host.stage && host.stage.K) || 1);
        p.scope.drag = {
            began: function (pt) {
                if (!(st.max > 0) || !inRow(st.area, pt)) return false;
                st.vsOn = true;
                return vs.began({ x: 0, y: -pt.x });
            },
            moved: function (pt) { vs.moved({ x: 0, y: -pt.x }); },
            ended: function () { vs.ended(); }
        };
        p.node.schedule(function (dt) {
            arrowsTick(st);                                   // việc 21: mũi tên theo vị trí cuộn (kéo tay / focusCard)
            if (!st.vsOn) return;
            vs.update(dt);
            var s = vs.pos();
            if (!vs.held && !vs.v && s >= 0 && s <= Math.max(0, st.max)) st.vsOn = false;
        }, 0);
        function onContinue() {
            if (p.closed || st.xpOpen || !L.shown(st.contBtn)) return;
            if (!st.xp) { p.close(); return; }
            st.xpOpen = true;
            api.xpLevelup(host, function () { p.close(); }, layer + 1);
        }
        function onBonus() {
            if (p.closed || st.busy || !L.shown(st.bonusBtn)) return;
            if (!api.ads.rewardedReady()) { cc.log('Reward based video ad is not ready yet'); return; }
            st.busy = true;
            api.ads.rewarded(function (ok, shown) {
                st.busy = false;
                if (p.closed) return;
                if (ok) {
                    var r = typeof BMEconomy !== 'undefined' ? BMEconomy.bonusToken(api.rng) : null;
                    if (r) oneMore(p, st, r);
                } else if (shown) show(st.bonusBtn, false);
            });
        }
        p.bind({ OnContinueBtnClicked: onContinue, OnBonusTokenBtnClicked: onBonus });
        p.onBack = onContinue;
        // onCloseCallback chạy trước phần sổ sách của host (ClosePopup gốc: callback rồi mới sự kiện 3)
        var hostClose = p.onClose;
        p.onClose = function () {
            // popup đóng tức thì (fx false): cây node đã gỡ TRƯỚC onClose — hiệu ứng nhặt thẻ dừng an toàn, lỗi gì cũng không
            // được chặn onCloseCallback (về sảnh sau popup thưởng màn)
            var pk = st.pick;
            st.pick = null;
            if (pk && pk.stop) { try { pk.stop(); } catch (err) { cc.log('BMRewardPopup pick: ' + err); } }
            if (o.onClose) o.onClose();
            if (hostClose) hostClose();
        };
        unbox(p, st);
        return p;
    }
    api.open = open;

    // ------------------------------------------------------------------ XpLevelupPopup
    function xpLevelup(host, cb, layer) {
        var P = BMProfile, i;
        layer = layer === undefined ? 3 : layer;
        var p = B.open(host, XP_KEY, { layer: layer, effect: false });
        L.fitLayouts(p.node, host.hy, host.hx);
        L.cover(p.node, host.hy, (host.hx || L.hx()) * 2);
        var cur = P.exp(), target = P.targetExp(), lv = P.xpLevelUp();
        B.trigger(EV.HEART);
        B.trigger(EV.EXP);
        B.trigger(EV.GEM);
        B.trigger(EV.KEY);                // SỬA 3: +1 chìa
        if (host.refreshTop) host.refreshTop();
        p.text('Content/levelBg/level text', '<size=30%>LEVEL</size>\n' + lv);
        p.text('Content/xpBarContainer/xp text', cur + '/' + target);
        var objs = XP_SPAWN.map(function (s) { return p.find(s); }), btn = p.find('Layout/continueBtn');
        var bar = p.find('Content/xpBarContainer/xpBar');
        // COLLECT neo đáy màn (99 px) nằm trọn trong banner đáy khi popup mở trên trận (lên cấp sau popup thưởng màn) -> nâng
        if (host.bannerLift) host.bannerLift([btn]);
        for (i = 0; i < objs.length; i++) show(objs[i], false);
        show(btn, false);
        if (bar) { bar.setScale(0, 1); bar.runAction(oq(cc.scaleTo(0.5, 1, 1))); }
        var steps = [cc.delayTime(0.5)];
        objs.forEach(function (n) {
            steps.push(cc.callFunc(function () {
                if (!n) return;
                n.setVisible(true);
                n.setScale(1.1, 1.1);
                n.runAction(oq(cc.scaleTo(0.4, 1, 1)));
            }), cc.delayTime(0.4), cc.callFunc(function () {
                if (!n) return;
                var q = stagePos(host, n);
                fx(FX_COMBO, host.stage, q.x, q.y, p.z + 1);
            }));
        });
        steps.push(cc.callFunc(function () {
            show(btn, true);
            sound('sfx_victory');
            // wow 05/11: COLLECT bung, thở + vệt sáng; chùm lấp lánh quanh huy hiệu cấp
            var F = L.fx, lb = p.find('Content/levelBg');
            F.pop(btn, 0);
            F.breathe(btn, 0.3);
            F.shine(btn, { delay: 0.5 });
            if (lb) F.burst(lb.getParent(), lb.getPositionX(), lb.getPositionY() + 40, lb.getLocalZOrder() + 1, { n: 9, r: 260, s: 50 });
        }));
        p.node.runAction(cc.sequence(steps));
        function collect() {
            if (p.closed || !L.shown(btn)) return;
            sound('sfx_catch');
            p.close();
        }
        p.bind({ OnCollectBtnClicked: collect });
        p.onBack = collect;
        p.level = lv;
        if (cb) B.whenClosed(p, cb);
        return p;
    }
    api.xpLevelup = xpLevelup;

    B.hooks.xpLevelup = function (host, cb, layer) { return xpLevelup(host, cb, layer); };
    return api;
})();
