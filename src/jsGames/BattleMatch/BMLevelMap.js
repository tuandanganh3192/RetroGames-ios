// FILE: src/jsGames/BattleMatch/BMLevelMap.js
/**
 * BMLevelMap — bản đồ màn của một City (LevelMapPopup gốc, prefab levelmappopup) của Battle Match (bản sao Battle Match 3),
 * dựng từ prefab gốc (BMLayoutData) theo mã gốc decompiled/_global (LevelMapPopupManager, LevelMapIslandBehavior; dẫn
 * Lớp.Hàm + RVA). Nạp sau BMRewardPopup (ô UniversalItem dùng BMRewardPopup.uitem, sao đảo dùng BMParks.util.StarList);
 * BMEconomy, BMProfile, BMShopPopups, BMSound đọc lúc gọi.
 *
 *   open(host, chapter, layer)  SafariIslandBehavior.OnSafariZoneClicked 0x3AB8C4 -> LevelMapPopupData(cityIndex + 1, tầng 2)
 *                               -> LevelMapPopupManager.Init 0x36CAB0. host = sảnh (BMLobby). Trả popup (p.lm: trạng thái).
 *   rng                         nguồn ngẫu nhiên [0, 1) của Quick Loot (GetLevelRewardList: rơi chìa); test thay hàm cố định.
 *
 * Init 0x36CAB0: EssentialInit(false) (hiện / gỡ tức thì, không hiệu ứng); quickLootText "QUICK LOOT! 5 <sprite=2>"
 *   (heartcost, itemToText[Heart 21]); InitNumOfLevel 0x36D47C (startIndex / endIndex = màn đầu / cuối của chapter);
 *   maxUnlocked = GetMaxUnlockedMatchLevelIndex (kẹp màn cuối), chapter < chapter của nó thì = endIndex; đảo k (màn start + k)
 *   ở (0, -3 m x (n - 1 - k)) — màn đầu dưới cùng; LevelMapIslandBehavior.Init(màn, khoá = màn > maxUnlocked);
 *   ContentLength = (n - 1) x 3 m; curChapterText "City {chapter}"; SetFocusIsland(maxUnlocked, ngay); nghe sự kiện 14;
 *   UpdateData + chữ tim.
 * LevelMapIslandBehavior.Init 0x36C5F4: levelText = level; InitMainReward 0x36C788 (khoá -> ITEM 30 LOCK; token[0] -> quái;
 *   orb -> ITEM itemappearorder[orb - 1] + 21; multiplegold > 0 -> GOLD 20; doubleexp > 0 -> EXP 19; không có gì -> LOCK);
 *   ô UniversalItem trong smallDialog; StarListManager.Init(sao màn, 3, không nháy).
 * SetFocusIsland 0x36D64C: container = gốc + (0, 3 m x (n - 1 - k)) (ngay, hoặc DOLocalMove 0,15 s); smallDialog đảo đó tắt,
 *   rewardDialog bật; SetRewardDialog 0x36DC18 (ô 0 = thưởng chính của đảo; màn đã mở: mỗi park KHÁC NHAU trong
 *   levelData.item (tối đa 3) một ô QUEST quái park; ô thừa tắt); nút PLAY "LOCKED" / "PLAY! 5 <sprite=2>"; đang làm mới
 *   (IsRefreshingLevel) -> chỉ nút REFRESH (đồng hồ tính lại ở khung sau), không thì PLAY + Quick Loot nếu đảo 3 sao.
 * Update 0x36E4B0: tim chưa đầy -> countdown tới tim kế (hết thì đọc lại tim, nạp 480 s), chữ "{mm:D2}:{ss:D2}" mỗi 1 s;
 *   đang làm mới -> mỗi 10 s "REFRESH IN {Hours}H{Minutes}M" (REFRETIME + 4 giờ - bây giờ; Ghidra ghi Days / Milliseconds /
 *   AddTicks nhưng là Hours / Minutes / AddHours), hết giờ thì SetFocusIsland lại (nút PLAY quay về).
 * UpdateData 0x36EA60: max / cur tim, chữ đếm ngược chỉ hiện khi chưa đầy, countdown = 480 - fmodf(giây từ LHEART_UPDATE,
 *   480) + 5 (TotalSeconds như HeartBar). Sự kiện 14 (OnHeartQuantityChanged 0x36DBFC) và app quay lại
 *   (OnApplicationFocus 0x36E488, 'game_on_show'): UpdateData + chữ "{cur}/{max}".
 * Kéo (tk2dUIScrollableArea của allislandsScrollArea, không có mã decompile): chạm trong hộp va chạm của vùng cuộn, kéo quá
 *   0,02 m -> OnStartScrolling 0x36ED04 (smallDialog đảo đang chọn bật lại, rewardDialog tắt); nhả -> OnStopScrolling
 *   0x36EDF8: FindNearestIslandLevelIndex 0x36E1F8 (đảo có y thế giới gần crossSword nhất, bằng nhau giữ đảo trước) ->
 *   SetFocusIsland(đảo đó, DOLocalMove 0,15 s).
 * Nút: PLAY (OnBattleBtnClicked 0x36F2E0): màn > maxUnlocked -> thoại tầng + 1 "Complete all lower levels to unlock this
 *   one." / OK; đủ 5 tim -> BMEconomy.startLevel (trừ 5 tim) + scene.startBattle(màn) (LoadMatchScene); thiếu tim ->
 *   AddHeartPopup(dòng hết tim, tầng + 1) qua BMPopups.addHeart. Quick Loot (OnQuickLootBtnClicked 0x36EE4C): thiếu tim ->
 *   AddHeartPopup; đủ -> BMEconomy.quickLoot (-5 tim, SetStartRefreshLevel, GetLevelRewardList), sự kiện 14,
 *   UniversalRewardPopup(nguồn 5, không bonus, tầng max(3, tầng + 1), "<size=55%>AREA {level} - CITY {chapter}</size>\nREWARDS");
 *   đóng nó (<OnQuickLootBtnClicked>m__0 0x36F970) -> SetFocusIsland lại + interstitial (IsInterstitialLoaded &&
 *   Range(0, 100) < GetPercentageBasedOnUser(30, 0, 95)). REFRESH (OnRefreshBtnClicked 0x36F5F8): thoại tầng + 1 "Skip
 *   refresh?" / "<sprite=0>10" / "Cancel" mood 2; đồng ý (m__0 0x36FBFC): đủ 10 gem -> trừ, sự kiện 6, StopRefreshLevel,
 *   SetFocusIsland lại, sfx_skill_ready; thiếu -> OutOfGemPopup tầng + 1 (BMShopPopups.outOfGem). Đóng (OnCloseBtnClicked
 *   0x36F8C4 / ClosePopup 0x36F8D4): thôi nghe 14, sự kiện 3, gỡ ngay. Phím back (gốc không bắt): đóng như nút đóng.
 *
 * Lỗi bản gốc đã SỬA (đánh số chung với BMRewardPopup / BMHomeTab):
 *   1. Popup lấy từ ObjectPool: mở lại cùng City trong một lần vào sảnh thì Init chỉ SetFocusIsland — không đăng ký lại sự
 *      kiện 14 (ClosePopup đã gỡ), không UpdateData / chữ tim, không Init lại các đảo, nên số tim / đồng hồ trên bản đồ đứng
 *      số cũ (mua tim, tim hồi không đổi). Clone dựng mới mỗi lần mở: luôn Init đủ.
 * Giữ y gốc: Quick Loot / PLAY không chặn bấm liền; SetFocusIsland đặt container cả ngoài dải cuộn của tk2d (đảo đầu / cuối);
 * gốc tính sao Quick Loot theo sao đảo lúc Init (không đọc lại).
 * Phỏng đoán (tk2d không có mã): dải kéo [0, ContentLength - 5,15 m], quá đầu co giãn x0,4 (BMLayout.VScroll); thả tay là
 * hút về đảo gần nhất, không trôi quán tính.
 */
var BMLevelMap = (function () {
    var L = BMLayout, B = BMPopups, EV = BMPopups.EV;
    var KEY = 'levelmappopup';
    // reskin (mockup bm_m_map, tools/bm_layout.py _MAP): đảo cách 245 (gốc islandHeight 3 m), sao cách 53 (gốc disBtwStar
    // 0,42 m); đảo đang chọn: bệ quầng vàng (islandSel) thay bệ thường, số x1,31, cả cụm hạ 28 như mockup
    var ISLAND_H = 245;
    var FOCUS_DROP = 28, FOCUS_NUM = 1.31;
    var VIS_LEN = 515;              // allislandsScrollArea (tk2dUIScrollableArea): visibleAreaLength 5,15 m
    var FOCUS_DUR = 0.15;           // SetFocusIsland: moveDur mặc định
    var STAR_GAP = 53;
    var SKIP_PRICE = 10;            // <OnRefreshBtnClicked>c__AnonStorey0.skipPrice
    var REFRESH_TICK = 10;          // Update: refreshCountdown nạp 10 s
    var RECO = 480;                 // UpdateData: heartRecoInSec 0x1e0
    var LOOT_SOURCE = 5;            // RewardSource của popup thưởng Quick Loot
    var DRAG_START = 2;             // tk2d SWIPE_SCROLLING_FIRST_SCROLL_THRESHOLD 0,02 m
    var FOCUS_TAG = 7393;
    var HOUR = 3600000, MIN = 60000;
    // UniversalItemType + id ItemTextEnum dùng ở InitMainReward / SetRewardDialog
    var T = { MONSTER: 0, ITEM: 1, GOLD: 3, EXP: 5, QUEST: 7 };
    var LOCK_ID = 30, ORB_BASE = 21, GOLD_ID = 20, EXP_ID = 19;
    var HEART_TEXT = B.ITEM_TEXT[21], GEM_TEXT = B.ITEM_TEXT[0];
    var REWARD_SLOTS = ['rewardDialog/UniversalItem', 'rewardDialog/UniversalItem (1)', 'rewardDialog/UniversalItem (2)',
                        'rewardDialog/UniversalItem (3)'];
    // bóng REWARD mockup: các ô đang hiện căn giữa thân bóng, cách 128, 3-4 ô thì co. Đợt 2 (PLAN R4, khung cao map_reward2):
    // lòng kem x -158,7..+184 quanh tâm khung -> tâm +12,7, rộng dùng 330, ô item rộng ~100 (lồng scaleWrapper 1,15)
    var SLOT_CX = 12.7, SLOT_GAP = 128, SLOT_W = 330, SLOT_ITEM = 100;
    // tâm MẶT kem của bóng map_reward3 (600 x 410 x 2/3, lòng kem dưới ruy băng y 90..387 ảnh) trong toạ độ rewardDialog;
    // cụm token (mảnh ghép + dải sao) lệch xuống 27,2 px so với gốc ô (đo harness fb0611d)
    var SLOT_FACE_Y = -22.3, SLOT_TOKEN_DY = 27.2;

    var api = { KEY: KEY, ISLAND_H: ISLAND_H, VIS_LEN: VIS_LEN, STAR_GAP: STAR_GAP, SKIP_PRICE: SKIP_PRICE, T: T,
                FOCUS_DROP: FOCUS_DROP, FOCUS_NUM: FOCUS_NUM };
    api.rng = Math.random;

    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }   // ease mặc định DOTween (OutQuad)
    function show(node, on) { if (node) node.setVisible(!!on); }
    function sound(n) { if (typeof BMSound !== 'undefined' && BMSound.play) BMSound.play(n); }
    function d2(n) { n = Math.floor(n); return n < 10 ? '0' + n : String(n); }
    /** UniversalItem.Init qua BMRewardPopup.uitem (nạp trước), không có thì ô item thường. */
    function uitem(node, type, id) {
        if (typeof BMRewardPopup !== 'undefined' && BMRewardPopup.uitem) return BMRewardPopup.uitem(node, type, id);
        return B.item(node, id);
    }
    function worldY(node) { return node.convertToWorldSpace(cc.p(0, 0)).y; }

    // ------------------------------------------------------------------ LevelMapIslandBehavior
    function Island(node) {
        this.node = node;
        this.text = L.find(node, 'levelText');
        this.small = L.find(node, 'smallDialog');
        this.item = L.find(node, 'smallDialog/UniversalItem (1)');
        this.disc = L.find(node, 'island');
        this.sel = L.find(node, 'islandSel');
        this.halo = L.find(node, 'islandHalo');
        var sl = L.find(node, 'StarListManager');
        this.stars = sl && typeof BMParks !== 'undefined' && BMParks.util ? new BMParks.util.StarList(sl, STAR_GAP) : null;
        // cụm hạ khi chọn: bệ, bệ quầng, số, sao (y gốc)
        this.drop = [this.disc, this.sel, this.halo, this.text, sl].filter(function (n) { return !!n; });
        this.dropY = this.drop.map(function (n) { return n.getPositionY(); });
        this.li = 0; this.locked = true; this.type = T.ITEM; this.id = LOCK_ID; this.star = 0; this.focused = false;
    }
    Island.prototype = {
        /** Reskin: đảo đang chọn = bệ viền vàng + quầng mềm, số to, cụm hạ FOCUS_DROP; đảo khác: bóng khoá chỉ khi khoá. */
        setFocused: function (on) {
            this.focused = !!on;
            show(this.disc, !on);
            show(this.sel, on);
            show(this.halo, on);
            if (this.text) this.text.setScale(on ? FOCUS_NUM : 1);
            for (var i = 0; i < this.drop.length; i++) this.drop[i].setPositionY(this.dropY[i] - (on ? FOCUS_DROP : 0));
            show(this.small, !on && this.locked);
        },
        /** Init 0x36C5F4. */
        init: function (li, locked) {
            var D = BMData.levels[li], C = BMData.mc, t = T.ITEM, id = LOCK_ID, tk = D.token || [];
            this.li = li;
            this.locked = locked;
            L.setText(this.text, String(D.lv));
            // InitMainReward 0x36C788 (token rỗng của BMData = token[0] 0)
            if (!locked) {
                if (tk[0]) { t = T.MONSTER; id = tk[0]; }
                else if (D.orb) { t = T.ITEM; id = C.itemappearorder[D.orb - 1] + ORB_BASE; }
                else if (D.gold > 0) { t = T.GOLD; id = GOLD_ID; }
                else if (D.exp > 0) { t = T.EXP; id = EXP_ID; }
            }
            this.type = t;
            this.id = id;
            uitem(this.item, t, id);
            show(this.item, false);           // reskin: ổ khoá vẽ sẵn trong bóng khoá, đảo đã mở không có bóng
            show(this.small, locked);
            this.star = BMProfile.levelStar(li);
            if (this.stars) this.stars.init3(this.star, 3, false);
        }
    };
    api.Island = Island;

    // ------------------------------------------------------------------ LevelMapPopupManager
    function open(host, chapter, layer) {
        layer = layer === undefined ? 2 : layer;
        var P = BMProfile, D = BMData, levels = D.levels, i;
        var p = B.open(host, KEY, { layer: layer, effect: false });
        L.fitLayouts(p.node, host.hy, host.hx);
        L.cover(p.node, host.hy, (host.hx || L.hx()) * 2);
        var f = function (s) { return p.find(s); };
        var st = {
            host: host, chapter: chapter, layer: layer, start: 0, end: 0, n: 0, maxUnlocked: 0, cur: -1, islands: [],
            area: f('allislandsScrollArea'), cont: f('allislandsScrollArea/container'), anchor: f('crossSword'),
            dialog: f('rewardDialog'), slots: REWARD_SLOTS.map(f),
            battleBtn: f('gradient and btns/btn battle'), lootBtn: f('gradient and btns/Quick loot btn'),
            refreshBtn: f('gradient and btns/refresh btn'),
            battleText: f('gradient and btns/btn battle/battleBtnText'),
            lootText: f('gradient and btns/Quick loot btn/quicklootBtnText'),
            refreshText: f('gradient and btns/refresh btn/refreshBtnText'),
            chapterText: f('Layout/chapterText'), hdr: f('Layout/hdrBar'),
            heartText: f('Layout/upperBg (1)/heart bar/heartQuantity'),
            cdText: f('Layout/upperBg (1)/heart bar/heartRecocountdown'),
            maxHeart: 0, curHeart: 0, reco: RECO, cd: 0, textCd: 0, refreshing: false, refreshCd: 0, refreshT: 0,
            dragging: false, vs: null
        };
        p.lm = st;
        st.y0 = st.cont ? st.cont.getPositionY() : 0;          // originalContentLPos
        L.setText(st.lootText, 'QUICK LOOT! ' + D.mc.heartcost + ' ' + HEART_TEXT);
        // InitNumOfLevel 0x36D47C
        for (i = 0; i < levels.length; i++) if (levels[i].ch === chapter) { st.start = i; break; }
        for (i = levels.length - 1; i >= 0; i--) if (levels[i].ch === chapter) { st.end = i; break; }
        st.n = st.end + 1 - st.start;
        st.maxUnlocked = Math.min(P.maxLevelIndex(), levels.length - 1);
        if (chapter < levels[st.maxUnlocked].ch) st.maxUnlocked = st.end;
        // đảo: mẫu islandWrapper + bản sao cùng cha (ObjectPool.Spawn), đảo k ở (0, -3 m x (n - 1 - k))
        var sample = f('allislandsScrollArea/container/islandWrapper');
        if (sample) {
            st.islands.push(new Island(sample));
            while (st.islands.length < st.n) {
                var k = L.build(sample._def, {});
                st.cont.addChild(k, L.zOrder(sample._def));
                L.restamp(k);
                st.islands.push(new Island(k));
            }
            for (i = 0; i < st.n; i++) {
                st.islands[i].node.setPosition(0, -ISLAND_H * (st.n - 1 - i));
                st.islands[i].init(st.start + i, st.maxUnlocked < st.start + i);
            }
        }
        L.setText(st.chapterText, 'Route ' + levels[st.start].ch);
        // City chưa mở không tới được đây (Safari chặn bằng thoại); kẹp cho chắc
        focus(p, Math.max(st.start, Math.min(st.end, st.maxUnlocked)), true);
        B.on(EV.HEART, function () { if (!p.closed) { updateData(st); heartText(st); } }, p);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_show',
            callback: function () { if (!p.closed) { updateData(st); heartText(st); } }
        }), p.node);
        updateData(st);
        heartText(st);
        // kéo (tk2dUIScrollableArea): BMLayout.VScroll trên container, dải [0, ContentLength - visibleAreaLength] tính từ
        // chỗ gốc của container (originalContentLPos), không phải chỗ SetFocusIsland vừa đặt
        var len = ISLAND_H * (st.n - 1);
        if (st.cont) {
            st.vs = new L.VScroll(st.cont, function () { return len - VIS_LEN; }, (host.stage && host.stage.K) || 1);
            st.vs.y0 = st.y0;
        }
        // fb0911 việc 18 (anh 09/11 "route cho kéo ở cả màn hình thay vì chỉ trong vùng level"): gốc chỉ nhận chạm trong hộp
        // allislandsScrollArea (fb0611d còn chặn trên thanh đầu hdrBar) -> nhận MỌI chỗ (HUD trên / dưới, ngoài khung đảo,
        // nền). scrollOver: chạm trúng nút (PLAY, QUICK LOOT, REFRESH, đóng) kéo quá 18 px (BMLayout) thì thành cuộn, nhả
        // không bấm; chạm nhanh vẫn là bấm. Ngưỡng DRAG_START / quán tính / giới hạn VScroll giữ nguyên.
        p.scope.drag = {
            scrollOver: true,
            began: function (pt) {
                if (!st.vs || !(len > VIS_LEN)) return false;
                st.press = pt;
                st.dragging = false;
                return st.vs.began(pt);
            },
            moved: function (pt) {
                if (!st.dragging) {
                    if (Math.abs(pt.y - st.press.y) / st.vs.K <= DRAG_START) return;
                    st.dragging = true;
                    startScrolling(st);
                }
                st.vs.moved(pt);
            },
            ended: function () {
                st.vs.ended();
                if (!st.dragging || p.closed) return;
                st.dragging = false;
                focus(p, nearest(st), false);
            }
        };
        p.node.schedule(function (dt) { if (!p.closed) update(p, st, dt); }, 0);
        wow(p, st);
        p.bind({
            OnCloseBtnClicked: function () { p.close(); },
            OnBattleBtnClicked: function () { battle(p, st); },
            OnQuickLootBtnClicked: function () { quickLoot(p, st); },
            OnRefreshBtnClicked: function () { refresh(p, st); }
        });
        p.onBack = function () { p.close(); };
        return p;
    }
    api.open = open;
    /**
     * Wow 05/11 (popup mở tức thì như gốc — chỉ thêm chuyển động, chỗ cuối giữ nguyên): thanh tim + tên Route trượt xuống,
     * dải nút PLAY trồi lên, chân dung + bảng REWARD bung, bệ quanh màn đang chọn bung lan ra hai phía, PLAY thở + vệt sáng
     * quét, QUICK LOOT thở nhẹ.
     */
    function wow(p, st) {
        var F = L.fx, cur = st.cur - st.start, i;
        F.slide(p.find('Layout/upperBg (1)'), 0, 220, 0);
        F.slide(st.hdr, 0, 220, 0);
        F.slide(st.chapterText, 0, 220, 0.04);
        F.slide(p.find('gradient and btns'), 0, -380, 0.04);
        F.popup(p, { t0: 0.1, items: [p.find('picFrame (1)'), st.dialog, p.find('Layout/close')] });
        for (i = Math.max(0, cur - 2); i <= Math.min(st.n - 1, cur + 3); i++) {
            if (st.islands[i]) F.pop(st.islands[i].node, 0.06 + Math.abs(i - cur) * BM_FX.STEP, { from: 0.4 });
        }
        F.breathe(st.battleBtn, 0.6);
        F.shine(st.battleBtn, { delay: 0.9 });
        F.breathe(st.lootBtn, 0.8, 1.03, 1.6);
    }

    /** SetFocusIsland 0x36D64C. */
    function focus(p, li, now, dur) {
        var st = p.lm, k = li - st.start, isl = st.islands[k], c = st.cont;
        if (!isl) return;
        if (c) {
            var y = st.y0 + ISLAND_H * (st.n - 1 - k);
            c.stopActionByTag(FOCUS_TAG);
            if (now) c.setPositionY(y);
            else {
                var a = oq(cc.moveTo(dur || FOCUS_DUR, c.getPositionX(), y));
                a.setTag(FOCUS_TAG);
                c.runAction(a);
            }
        }
        st.cur = li;
        for (var i = 0; i < st.islands.length; i++) st.islands[i].setFocused(st.islands[i] === isl);
        show(st.dialog, true);
        rewardDialog(st, li);
        L.setText(st.battleText, st.maxUnlocked < li ? 'LOCKED' : 'PLAY! ' + BMData.mc.heartcost + ' ' + HEART_TEXT);
        st.refreshing = BMProfile.isRefreshing(li);
        if (st.refreshing) {
            st.refreshCd = 0;
            st.refreshT = BMProfile.refreshTime();
        }
        show(st.refreshBtn, st.refreshing);
        show(st.battleBtn, !st.refreshing);
        show(st.lootBtn, !st.refreshing && isl.star === 3);
    }
    api.focus = focus;

    /** SetRewardDialog 0x36DC18. */
    function rewardDialog(st, li) {
        var isl = st.islands[li - st.start], slots = st.slots, idx = 1, bits = 0, i;
        uitem(slots[0], isl.type, isl.id);
        if (li <= st.maxUnlocked) {
            var list = BMData.levels[li].item || [];
            for (i = 0; i < list.length; i++) {
                var v = list[i];
                if (bits & (1 << v)) continue;
                if (idx < slots.length) {
                    bits |= 1 << v;
                    show(slots[idx], true);
                    uitem(slots[idx], T.QUEST, BMData.parks[v - 1].mon);
                    idx++;
                }
            }
        }
        for (var n = idx; n < slots.length; n++) show(slots[n], false);
        // reskin: idx ô đang hiện căn giữa thân bóng
        var gap = idx > 1 ? Math.min(SLOT_GAP, (SLOT_W - SLOT_ITEM) / (idx - 1)) : 0, k = idx > 2 ? Math.min(1, gap / 120) : 1;
        for (i = 0; i < idx; i++) {
            if (!slots[i]) continue;
            slots[i].setPositionX(SLOT_CX + (i - (idx - 1) / 2) * gap);
            slots[i].setScale(k);
            // fb0611d (anh: "các reward đang để cao, ko vào giữa popup"): tâm cụm hình của ô vào giữa MẶT kem dưới ruy băng;
            // token (mảnh ghép + dải sao bên dưới) có tâm cụm thấp hơn gốc ô SLOT_TOKEN_DY x tỉ lệ ô
            var tk = L.find(slots[i], 'scaleWrapper/tokenItem');
            slots[i].setPositionY(SLOT_FACE_Y + (tk && tk.isVisible() ? SLOT_TOKEN_DY * k : 0));
        }
    }

    /** UpdateData 0x36EA60. */
    function updateData(st) {
        var P = BMProfile;
        st.maxHeart = P.maxHeart();
        st.curHeart = P.heart();
        show(st.cdText, st.curHeart < st.maxHeart);
        st.reco = RECO;
        if (st.curHeart < st.maxHeart) st.cd = st.reco - P.heartSecs() % st.reco + 5;
    }
    /** SetHeartText 0x36E94C. */
    function heartText(st) { L.setText(st.heartText, st.curHeart + '/' + st.maxHeart); }

    /** Update 0x36E4B0. */
    function update(p, st, dt) {
        if (st.curHeart < st.maxHeart) {
            st.cd -= dt;
            if (st.cd <= 0) {
                st.curHeart = BMProfile.heart();
                heartText(st);
                st.cd = st.reco;
                show(st.cdText, st.curHeart < st.maxHeart);
            }
            st.textCd -= dt;
            if (st.textCd <= 0) {
                var c = Math.max(0, Math.floor(st.cd));
                L.setText(st.cdText, d2(c / 60) + ':' + d2(c % 60));
                st.textCd = 1;
            }
        }
        if (!st.refreshing) return;
        st.refreshCd -= dt;
        if (st.refreshCd > 0) return;
        st.refreshCd = REFRESH_TICK;
        var left = st.refreshT + BMData.mc.levelrefreshdelayhour * HOUR - BMProfile.now();
        if (left / MIN >= 0) {
            L.setText(st.refreshText, 'REFRESH IN ' + Math.floor(left / HOUR) % 24 + 'H' + Math.floor(left / MIN) % 60 + 'M');
        } else focus(p, st.cur, true);
    }

    /** OnStartScrolling 0x36ED04. */
    function startScrolling(st) {
        if (st.start <= st.cur && st.cur <= st.end) {
            var isl = st.islands[st.cur - st.start];
            show(isl.small, isl.locked);
        }
        show(st.dialog, false);
    }
    /** FindNearestIslandLevelIndex 0x36E1F8. */
    function nearest(st) {
        var ay = worldY(st.anchor), best = 0, bd = Math.abs(ay - worldY(st.islands[0].node)), i, d;
        for (i = 1; i < st.n; i++) {
            d = Math.abs(ay - worldY(st.islands[i].node));
            if (d < bd) { bd = d; best = i; }
        }
        return st.start + best;
    }
    api.nearest = nearest;

    // ------------------------------------------------------------------ nút
    /** OnBattleBtnClicked 0x36F2E0. */
    function battle(p, st) {
        var host = st.host;
        if (st.cur <= st.maxUnlocked) {
            var r = typeof BMEconomy !== 'undefined' ? BMEconomy.startLevel(st.cur) : 'ok';
            if (r === 'ok') {
                if (host.scene && host.scene.startBattle) host.scene.startBattle(st.cur);
                return;
            }
            if (r === 'heart') { B.addHeart(host, true, st.layer + 1); return; }
        }
        B.dialog(host, { text: 'Complete all lower levels to unlock this one.', ok: 'OK', mood: 1, layer: st.layer + 1 });
    }
    /** OnQuickLootBtnClicked 0x36EE4C. */
    function quickLoot(p, st) {
        var host = st.host, li = st.cur, lv = BMData.levels[li];
        st.curHeart = BMProfile.heart();
        if (st.curHeart < BMData.mc.heartcost) {
            B.addHeart(host, true, st.layer + 1);
            return;
        }
        if (typeof BMEconomy === 'undefined') { cc.log('BMLevelMap: chua co BMEconomy'); return; }
        var list = BMEconomy.quickLoot(li, api.rng);
        if (!list) return;
        B.trigger(EV.HEART);
        var o = {
            rewards: list, source: LOOT_SOURCE, bonus: false, layer: Math.max(3, st.layer + 1),
            title: 'REWARDS\n<size=40%>AREA ' + lv.lv + ' - ROUTE ' + lv.ch,
            onClose: function () { lootClosed(p, st); }
        };
        if (typeof BMShopPopups !== 'undefined' && BMShopPopups.reward) BMShopPopups.reward(host, o);
        else if (typeof BMRewardPopup !== 'undefined') BMRewardPopup.open(host, o);
    }
    /** <OnQuickLootBtnClicked>m__0 0x36F970: popup thưởng đóng. */
    function lootClosed(p, st) {
        if (!p.closed) focus(p, st.cur, true);
        var ads = typeof BMRewardPopup !== 'undefined' ? BMRewardPopup.ads : null;
        if (!ads) return;
        cc.log('____receive level reward, is interstitial loaded: ' + (ads.interReady() ? 'True' : 'False'));
        ads.inter(BMProfile.adPercent(30, 0, 95));
    }
    /** OnRefreshBtnClicked 0x36F5F8. */
    function refresh(p, st) {
        var host = st.host;
        B.dialog(host, {
            text: 'Skip refresh?', ok: GEM_TEXT + SKIP_PRICE, cancel: 'Cancel', mood: 2, layer: st.layer + 1,
            onOk: function () {
                // <OnRefreshBtnClicked>c__AnonStorey0.<>m__0 0x36FBFC
                if (typeof BMEconomy !== 'undefined' && BMEconomy.skipRefresh(st.cur)) {
                    B.trigger(EV.GEM);
                    if (!p.closed) focus(p, st.cur, true);
                    sound('sfx_skill_ready');
                    return;
                }
                if (typeof BMShopPopups !== 'undefined' && BMShopPopups.outOfGem) BMShopPopups.outOfGem(host, st.layer + 1);
            }
        });
    }

    return api;
})();
